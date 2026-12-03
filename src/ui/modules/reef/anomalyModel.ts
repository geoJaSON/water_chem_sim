/**
 * Anomaly tools of the Reef model tab (docs/REEF_MODEL.md §7; synthesis E16, F16): form handling and the selection of
 * science-core results for display. Every number comes from src/models/reef/anomaly.ts, the engine, or the bundled
 * Tomasetti et al. (2023) Table 5 (src/data/tomasetti2023.ts). Anomalies are reef − control.
 */
import type { EngineOptions } from '../../../engine';
import {
  defaultTransitSpec,
  psiAtPCO2,
  residenceForAnomaly,
  summarizeAnomalies,
  tomasettiAnomalies,
  tomasettiSiteStatistics,
  transitTimeDistribution,
  transitTimeKernel,
  type AnomalySummary,
  type Dist,
  type PairAnomaly,
  type ReefParam,
  type TransitDistributionSpec,
  type TransitKernelInput,
  type TransitKernelResult,
} from '../../../models/reef';
import { airCO2, makeWaterState, type Atmosphere } from '../../../processes';
import { isRecord } from '../../lib/storage';
import { decodeDist, parseParamText } from './state';

// ---------------------------------------------------------------------------------------------------------------
// Kernel inputs
// ---------------------------------------------------------------------------------------------------------------

export type KernelField = 'G' | 'multiplier' | 'depth' | 'pathLength' | 'current' | 'TA' | 'DIC' | 'T' | 'S';
export type KernelForm = Record<KernelField, string>;

export interface KernelFieldInfo {
  label: string;
  unit: string;
  source: string;
  min?: number;
  positive?: boolean;
}

export const KERNEL_FIELDS: Record<KernelField, KernelFieldInfo> = {
  G: { label: 'Areal gross calcification G', unit: 'kg CaCO₃ m⁻² yr⁻¹', source: 'T23 p.6: SR1 22.2 ± 10.8 kg m⁻² yr⁻¹ (gross, of the area the parcel crosses)', min: 0 },
  multiplier: { label: 'Summer ÷ annual-mean multiplier m_s', unit: '–', source: 'CRIT G4-3: 2 (an assumption in the critique; range 1–3, MA)', positive: true },
  depth: { label: 'Water depth h', unit: 'm', source: 'T23 p.3: ≈2 m (critique sensitivity 1.5–2.5)', positive: true },
  pathLength: { label: 'Path length across the reef L', unit: 'm', source: 'CRIT L155: 5–10 m', positive: true },
  current: { label: 'Current speed u', unit: 'cm s⁻¹', source: 'CRIT G4-1: 0.2–6 (2-D models), 2–20 (scenario range); not validated against current meters', positive: true },
  TA: { label: 'Base (control) TA', unit: 'µmol kg⁻¹', source: 'T23 Table 5: SC mean (computed from the bundled data)', positive: true },
  DIC: { label: 'Base (control) DIC', unit: 'µmol kg⁻¹', source: 'T23 Table 5: SC mean (computed from the bundled data)', positive: true },
  T: { label: 'Temperature', unit: '°C', source: 'T23 Table 5: SC mean (computed from the bundled data)' },
  S: { label: 'Salinity', unit: '–', source: 'T23 Table 5: SC mean (computed from the bundled data)', positive: true },
};

export const KERNEL_ORDER: KernelField[] = ['G', 'multiplier', 'depth', 'pathLength', 'current'];
export const BASE_ORDER: KernelField[] = ['TA', 'DIC', 'T', 'S'];

/** Shinnecock control (SC) means of Table 5, computed from the bundled data. */
export function scBase() {
  const sc = tomasettiSiteStatistics('SC');
  return { alkalinity: sc.alkalinity.mean, dic: sc.dic.mean, temperature: sc.temperature.mean, salinity: sc.salinity.mean };
}

export function defaultKernelForm(): KernelForm {
  const b = scBase();
  // full precision: the computed means are used exactly (as the presets use them)
  const n = (x: number) => String(x);
  return { G: '22.2', multiplier: '2', depth: '2', pathLength: '5', current: '2', TA: n(b.alkalinity), DIC: n(b.dic), T: n(b.temperature), S: n(b.salinity) };
}

export function parseKernelForm(form: KernelForm): { input: Omit<TransitKernelInput, 'options'> | null; errors: Partial<Record<KernelField, string>> } {
  const errors: Partial<Record<KernelField, string>> = {};
  const v: Partial<Record<KernelField, number>> = {};
  for (const k of [...KERNEL_ORDER, ...BASE_ORDER]) {
    const x = parseParamText(form[k] ?? '', false);
    const info = KERNEL_FIELDS[k];
    if (!Number.isFinite(x)) errors[k] = 'Enter a number.';
    else if (info.positive && !(x > 0)) errors[k] = 'Must be > 0.';
    else if (info.min !== undefined && x < info.min) errors[k] = `Must be ≥ ${info.min}.`;
    else v[k] = x;
  }
  if (Object.keys(errors).length > 0) return { input: null, errors };
  return {
    input: {
      G: v.G!,
      multiplier: v.multiplier!,
      depth: v.depth!,
      pathLength: v.pathLength!,
      currentCmPerS: v.current!,
      base: { alkalinity: v.TA!, dic: v.DIC!, temperature: v.T!, salinity: v.S! },
    },
    errors,
  };
}

export function kernelAt(input: Omit<TransitKernelInput, 'options'>, options: EngineOptions): TransitKernelResult {
  return transitTimeKernel({ ...input, options });
}

/** Kernel over log-spaced current speeds (everything else fixed). */
export function currentSweep(input: Omit<TransitKernelInput, 'options'>, options: EngineOptions, uMin = 0.2, uMax = 20, n = 61) {
  const u: number[] = [];
  const out = { dTA: [] as number[], dDIC: [] as number[], dpH: [] as number[], dOmega: [] as number[], dpCO2: [] as number[], hours: [] as number[] };
  for (let i = 0; i < n; i++) {
    const x = Math.exp(Math.log(uMin) + ((Math.log(uMax) - Math.log(uMin)) * i) / (n - 1));
    const r = transitTimeKernel({ ...input, currentCmPerS: x, options });
    u.push(x);
    out.dTA.push(r.dTA);
    out.dDIC.push(r.dDIC);
    out.dpH.push(r.dpH);
    out.dOmega.push(r.dOmegaCalcite);
    out.dpCO2.push(r.dpCO2);
    out.hours.push(r.residenceHours);
  }
  return { u, ...out };
}

// ---------------------------------------------------------------------------------------------------------------
// Kernel distributions
// ---------------------------------------------------------------------------------------------------------------

export type KernelDistKey = 'G' | 'multiplier' | 'depth' | 'pathLength' | 'currentCmPerS';
export const KERNEL_DIST_ORDER: KernelDistKey[] = ['currentCmPerS', 'depth', 'pathLength', 'multiplier', 'G'];

const DIST_META: Record<KernelDistKey, { label: string; symbol: string; unit: string; source: string; status: ReefParam['status'] }> = {
  G: { label: 'Areal gross calcification', symbol: 'G', unit: 'kg CaCO₃ m⁻² yr⁻¹', source: 'T23 p.6: SR1 22.2 ± 10.8 (lognormal)', status: 'SS' },
  multiplier: { label: 'Summer ÷ annual-mean multiplier', symbol: 'm_s', unit: '–', source: 'CRIT G4-3 (assumption), uniform 1–3', status: 'MA' },
  depth: { label: 'Water depth', symbol: 'h', unit: 'm', source: 'T23 p.3; CRIT sensitivity, uniform 1.5–2.5', status: 'SS' },
  pathLength: { label: 'Path length', symbol: 'L', unit: 'm', source: 'CRIT L155, uniform 5–10', status: 'SS' },
  currentCmPerS: { label: 'Current speed', symbol: 'u', unit: 'cm s⁻¹', source: 'CRIT G4-1 scenario range, log-uniform 0.2–20', status: 'SS' },
};

export type KernelDists = Record<KernelDistKey, Dist>;

export function defaultKernelDists(options: EngineOptions): KernelDists {
  const spec = defaultTransitSpec(scBase(), options);
  return { G: spec.G, multiplier: spec.multiplier, depth: spec.depth, pathLength: spec.pathLength, currentCmPerS: spec.currentCmPerS };
}

/** Pseudo-parameters so the shared distribution editor can edit the kernel distributions. */
export function kernelDistParams(dists: KernelDists, defaults: KernelDists): { params: ReefParam[]; originals: ReefParam[] } {
  const make = (k: KernelDistKey, dist: Dist): ReefParam => ({
    id: `kernel_${k}`,
    label: DIST_META[k].label,
    symbol: DIST_META[k].symbol,
    unit: DIST_META[k].unit,
    group: 'site',
    value: Number.NaN,
    dist,
    source: DIST_META[k].source,
    status: DIST_META[k].status,
    note: '',
    min: k === 'G' ? 0 : undefined,
  });
  return { params: KERNEL_DIST_ORDER.map((k) => make(k, dists[k])), originals: KERNEL_DIST_ORDER.map((k) => make(k, defaults[k])) };
}

export function kernelSpec(dists: KernelDists, base: TransitKernelInput['base'], options: EngineOptions): TransitDistributionSpec {
  return { ...dists, base, options };
}

/** Kernel Monte Carlo plus the share of draws that reach an observed anomaly (ΔTA ≤ threshold). */
export function kernelDistribution(spec: TransitDistributionSpec, n: number, seed: number, thresholds: { label: string; dTA: number }[]) {
  const d = transitTimeDistribution(spec, n, seed);
  const reach = thresholds.map((t) => {
    let k = 0;
    for (let i = 0; i < d.dTA.length; i++) if (d.dTA[i] <= t.dTA) k++;
    return { ...t, share: k / d.dTA.length };
  });
  return { ...d, reach };
}

// ---------------------------------------------------------------------------------------------------------------
// Observed pairs
// ---------------------------------------------------------------------------------------------------------------

export function pairKey(p: Pick<PairAnomaly, 'event' | 'reef'>): string {
  return `${p.event} ${p.reef}`;
}

export interface ObservedSet {
  pairs: PairAnomaly[];
  summary: AnomalySummary;
  /** reference anomalies for the kernel: median and most negative ΔTA of the pairs */
  references: { label: string; dTA: number }[];
}

export function observed(options: EngineOptions): ObservedSet {
  const pairs = tomasettiAnomalies(options);
  const summary = summarizeAnomalies(pairs);
  const most = pairs.reduce((m, p) => (p.dTA < m.dTA ? p : m), pairs[0]);
  return {
    pairs,
    summary,
    references: [
      { label: `median of the ${pairs.length} pairs`, dTA: summary.medianDTA },
      { label: `most negative (${pairKey(most)})`, dTA: most.dTA },
    ],
  };
}

/** Contact time over the reef that a TA drawdown rate needs to produce each reference anomaly (hours). */
export function contactTimes(rate: number, refs: { label: string; dTA: number }[]) {
  return refs.map((r) => ({ ...r, hours: residenceForAnomaly(r.dTA, rate) }));
}

/** Points of a straight line y = a + b·x over [x0, x1] (n points, so chart tooltips can read it anywhere). */
export function linePoints(intercept: number, slope: number, x0: number, x1: number, n = 41): { x: number[]; y: number[] } {
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i < n; i++) {
    const xi = x0 + ((x1 - x0) * i) / (n - 1);
    x.push(xi);
    y.push(intercept + slope * xi);
  }
  return { x, y };
}

/**
 * A line y = a + b·x drawn only where it stays inside a y window (so reference lines do not stretch a chart beyond its
 * data); null when it never enters the window over [x0, x1].
 */
export function clippedLine(intercept: number, slope: number, x0: number, x1: number, y0: number, y1: number, n = 41): { x: number[]; y: number[] } | null {
  let lo = x0;
  let hi = x1;
  if (slope !== 0) {
    const xa = (y0 - intercept) / slope;
    const xb = (y1 - intercept) / slope;
    lo = Math.max(x0, Math.min(xa, xb));
    hi = Math.min(x1, Math.max(xa, xb));
  } else if (intercept < y0 || intercept > y1) return null;
  return hi > lo ? linePoints(intercept, slope, lo, hi, n) : null;
}

/**
 * pCO₂-neutral slope s = 1/β (ΔTA per ΔDIC that leaves pCO₂ unchanged) of a water in equilibrium with the atmosphere,
 * from ψ = 2β − 1 computed by the engine (synthesis A2, B4).
 */
export function isocapnicReference(base: { alkalinity: number; temperature: number; salinity: number }, atmosphere: Atmosphere, options: EngineOptions) {
  const w = makeWaterState({ temperature: base.temperature, salinity: base.salinity, alkalinity: base.alkalinity, dic: 0 });
  const air = airCO2(atmosphere, w, options);
  const psi = psiAtPCO2(base.alkalinity, air.pCO2Equilibrium, base.temperature, base.salinity, options);
  const beta = (1 + psi) / 2;
  return { pCO2: air.pCO2Equilibrium, psi, beta, slope: 1 / beta };
}

/** E16 (f): ΔAOU for the 7/27 02:30 SR1 pair is the critique's value (Table 5 has no oxygen). */
export const AOU_DEFAULTS: Record<string, { value: string; source: string }> = {
  '7/27 02:30 SR1': { value: '6.7', source: 'CRIT G5b-2, E19 (synthesis E16 f): ΔAOU +6.7 µmol kg⁻¹ for this pair' },
};

// ---------------------------------------------------------------------------------------------------------------
// Persistence of the anomaly-tool inputs
// ---------------------------------------------------------------------------------------------------------------

export interface AnomalyToolsState {
  kernel: KernelForm;
  dists: KernelDists | null;
  n: string;
  seed: string;
  pair: string;
  aou: string;
  rq: string;
  salinitySlope: string;
  slack: { L: string; U0: string };
  prism: { area: string; range: string; width: string; depth: string };
}

export function defaultAnomalyState(): AnomalyToolsState {
  return {
    kernel: defaultKernelForm(),
    dists: null,
    n: '2000',
    seed: '1',
    pair: '7/27 02:30 SR1',
    aou: AOU_DEFAULTS['7/27 02:30 SR1'].value,
    rq: '1',
    salinitySlope: '46.6',
    slack: { L: '5', U0: '5' },
    prism: { area: '5', range: '1', width: '2000', depth: '2' },
  };
}

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback;
}

export function sanitizeAnomalyState(raw: unknown): AnomalyToolsState {
  const d = defaultAnomalyState();
  if (!isRecord(raw)) return d;
  const k = isRecord(raw.kernel) ? raw.kernel : {};
  const kernel = { ...d.kernel };
  for (const f of [...KERNEL_ORDER, ...BASE_ORDER]) kernel[f] = str(k[f], d.kernel[f]);
  let dists: KernelDists | null = null;
  if (isRecord(raw.dists)) {
    try {
      const rd = raw.dists;
      dists = {
        G: decodeDist(rd.G, 'G'),
        multiplier: decodeDist(rd.multiplier, 'm_s'),
        depth: decodeDist(rd.depth, 'h'),
        pathLength: decodeDist(rd.pathLength, 'L'),
        currentCmPerS: decodeDist(rd.currentCmPerS, 'u'),
      };
      for (const dd of Object.values(dists)) if (dd.kind === 'empirical' || dd.kind === 'dirichlet') throw new Error('unsupported');
    } catch {
      dists = null;
    }
  }
  const s = isRecord(raw.slack) ? raw.slack : {};
  const p = isRecord(raw.prism) ? raw.prism : {};
  return {
    kernel,
    dists,
    n: str(raw.n, d.n),
    seed: str(raw.seed, d.seed),
    pair: str(raw.pair, d.pair),
    aou: str(raw.aou, d.aou),
    rq: str(raw.rq, d.rq),
    salinitySlope: str(raw.salinitySlope, d.salinitySlope),
    slack: { L: str(s.L, d.slack.L), U0: str(s.U0, d.slack.U0) },
    prism: { area: str(p.area, d.prism.area), range: str(p.range, d.prism.range), width: str(p.width, d.prism.width), depth: str(p.depth, d.prism.depth) },
  };
}
