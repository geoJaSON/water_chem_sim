/**
 * Anomaly tools of the Reef model tab (docs/REEF_MODEL.md §7; synthesis E16, F16): form handling and the selection of
 * science-core results for display. Every number comes from src/models/reef/anomaly.ts, the engine, or the bundled
 * Tomasetti et al. (2023) Table 5 (src/data/tomasetti2023.ts). Anomalies are reef − control.
 */
import type { EngineOptions } from '../../../engine';
import { TOMASETTI_AOU_CITATION, tomasettiFigureDeltaAou, tomasettiPairs } from '../../../data/tomasetti2023';
import {
  TRANSIT_INPUT_LIMITS,
  defaultTransitDists,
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
import { restoreEventBudgetSettings, type EventBudgetSettings } from './eventBudgetSettings';
import type { ImportedEventOxygen } from './eventOxygenCsv';
import { DIST_LABEL, decodeDist, distBoundsProblem, distSummary, parseParamText, sameDist, withinBounds, type DistBounds } from './state';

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

/** One kernel field read from its text: the value, or the reason it cannot be used. */
function parseKernelField(k: KernelField, text: string | undefined): { value: number; error: null } | { value: null; error: string } {
  const x = parseParamText(text ?? '', false);
  const info = KERNEL_FIELDS[k];
  if (!Number.isFinite(x)) return { value: null, error: 'Enter a number.' };
  if (info.positive && !(x > 0)) return { value: null, error: 'Must be > 0.' };
  if (info.min !== undefined && x < info.min) return { value: null, error: `Must be ≥ ${info.min}.` };
  return { value: x, error: null };
}

export function parseKernelForm(form: KernelForm): { input: Omit<TransitKernelInput, 'options'> | null; errors: Partial<Record<KernelField, string>> } {
  const errors: Partial<Record<KernelField, string>> = {};
  const v: Partial<Record<KernelField, number>> = {};
  for (const k of [...KERNEL_ORDER, ...BASE_ORDER]) {
    const r = parseKernelField(k, form[k]);
    if (r.error !== null) errors[k] = r.error;
    else v[k] = r.value;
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

/** Values of the distributed inputs (e.g. the point kernel's), by distribution key. */
export type KernelValues = Partial<Record<KernelDistKey, number>>;

/** The point-kernel field of each distributed input. */
const FIELD_OF: Record<KernelDistKey, KernelField> = { G: 'G', multiplier: 'multiplier', depth: 'depth', pathLength: 'pathLength', currentCmPerS: 'current' };

/**
 * Physical limits of each input's distribution: those of the point kernel and the science core (TRANSIT_INPUT_LIMITS):
 * u, h, L and m_s > 0 (the limit 0 itself excluded), G ≥ 0.
 */
export const KERNEL_DIST_BOUNDS: Record<KernelDistKey, DistBounds> = {
  G: kernelBounds('G'),
  multiplier: kernelBounds('multiplier'),
  depth: kernelBounds('depth'),
  pathLength: kernelBounds('pathLength'),
  currentCmPerS: kernelBounds('currentCmPerS'),
};

function kernelBounds(k: KernelDistKey): DistBounds {
  const l = TRANSIT_INPUT_LIMITS[k];
  return l.minExclusive ? { min: l.min, minExclusive: true } : { min: l.min };
}

/** One line for the editor: the limits every distribution must respect. */
export const KERNEL_LIMITS_NOTE =
  'Each distribution must stay inside its input’s physical limits: u, h, L and m_s > 0, G ≥ 0. A negative u, L, m_s or G would reverse the sign of the anomaly; u or h near 0 makes it diverge.';

/** Name of a distributed input in messages, e.g. "Current speed u". */
export function kernelDistName(k: KernelDistKey): string {
  return `${DIST_META[k].label} ${DIST_META[k].symbol}`;
}

/** Default distributions of the five inputs (defaultTransitDists: synthesis C1–C2, CRIT G4-1); they do not depend on the constants. */
export function defaultKernelDists(_options?: EngineOptions): KernelDists {
  const d = defaultTransitDists();
  return { G: d.G, multiplier: d.multiplier, depth: d.depth, pathLength: d.pathLength, currentCmPerS: d.currentCmPerS };
}

/** The point kernel's values of the five distributed inputs, for those fields that are valid numbers inside their limits. */
export function kernelCentralValues(form: KernelForm): KernelValues {
  const out: KernelValues = {};
  for (const k of KERNEL_DIST_ORDER) {
    const r = parseKernelField(FIELD_OF[k], form[FIELD_OF[k]]);
    if (r.error === null && withinBounds(KERNEL_DIST_BOUNDS[k], r.value)) out[k] = r.value;
  }
  return out;
}

/**
 * The values a Monte Carlo of these distributions uses from the point kernel: the input's point value for every input
 * whose distribution is 'fixed' (the others do not depend on the point kernel). Part of the run's identity.
 */
export function fixedKernelValues(dists: KernelDists, input: Omit<TransitKernelInput, 'options'>): KernelValues {
  const out: KernelValues = {};
  for (const k of KERNEL_DIST_ORDER) if (dists[k].kind === 'fixed') out[k] = input[k];
  return out;
}

/**
 * Problem with a distribution of a kernel input (stored, imported or edited), or null: empirical and Dirichlet
 * distributions are not offered; "Fixed" takes the input's value in the point kernel (`central`), which must be a
 * valid number; any other distribution must stay inside the input's limits (KERNEL_DIST_BOUNDS).
 */
export function kernelDistProblem(k: KernelDistKey, d: Dist, central: number | undefined): string | null {
  if (d.kind === 'empirical' || d.kind === 'dirichlet') return `${DIST_LABEL[d.kind]} is not available for the kernel inputs.`;
  if (d.kind === 'fixed') {
    return central !== undefined && withinBounds(KERNEL_DIST_BOUNDS[k], central)
      ? null
      : '“Fixed” uses this input’s value in the transit-time kernel, which is not a valid number.';
  }
  return distBoundsProblem(KERNEL_DIST_BOUNDS[k], d);
}

/**
 * Pseudo-parameters so the shared distribution editor can edit the kernel distributions. Their central value is the
 * point kernel's value of the input (`central`; NaN when that field is invalid): "Fixed (central value)" uses it, and
 * a new range is seeded around it.
 */
export function kernelDistParams(dists: KernelDists, defaults: KernelDists, central: KernelValues = {}): { params: ReefParam[]; originals: ReefParam[] } {
  const make = (k: KernelDistKey, dist: Dist): ReefParam => ({
    id: `kernel_${k}`,
    label: DIST_META[k].label,
    symbol: DIST_META[k].symbol,
    unit: DIST_META[k].unit,
    group: 'site',
    value: central[k] ?? Number.NaN,
    dist,
    source: DIST_META[k].source,
    status: DIST_META[k].status,
    note: '',
    min: KERNEL_DIST_BOUNDS[k].min,
  });
  return { params: KERNEL_DIST_ORDER.map((k) => make(k, dists[k])), originals: KERNEL_DIST_ORDER.map((k) => make(k, defaults[k])) };
}

/** The science core's request: the distributions, the value of each fixed input, the base water and the constants. */
export function kernelSpec(dists: KernelDists, base: TransitKernelInput['base'], options: EngineOptions, values: KernelValues = {}): TransitDistributionSpec {
  return { ...dists, values, base, options };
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

const EVENT_PAIRS = tomasettiPairs().map(({ event, reef }) => pairKey({ event, reef: reef.site }));
const DEFAULT_PAIR = '7/27 02:30 SR1';

/** A display estimate from the published figure. Raw local observations can supersede it. */
export function figureOxygen(pair: Pick<PairAnomaly, 'event' | 'reef'>) {
  const aou = tomasettiFigureDeltaAou(pair.event, pair.reef);
  return aou === null ? null : { value: String(aou), source: TOMASETTI_AOU_CITATION };
}

export interface EventOxygenFile {
  name: string;
  pairs: Record<string, ImportedEventOxygen>;
}

// ---------------------------------------------------------------------------------------------------------------
// Persistence of the anomaly-tool inputs
// ---------------------------------------------------------------------------------------------------------------

export interface AnomalyToolsState {
  kernel: KernelForm;
  dists: KernelDists | null;
  n: string;
  seed: string;
  pair: string;
  /** User-entered oxygen and budgets belong only to the reef/control pair where they were entered. */
  aouByPair: Record<string, string>;
  eventBudgets: Record<string, EventBudgetSettings>;
  oxygenFile: EventOxygenFile | null;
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
    pair: DEFAULT_PAIR,
    aouByPair: {},
    eventBudgets: {},
    oxygenFile: null,
    rq: '1',
    salinitySlope: '46.6',
    slack: { L: '5', U0: '5' },
    prism: { area: '5', range: '1', width: '2000', depth: '2' },
  };
}

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback;
}

/**
 * Validate stored or imported anomaly-tool inputs (localStorage 'wcs.reef.v1', a scenario file's anomalyTools). Each
 * input distribution that cannot be used falls back to its default with a warning naming the input and the cause:
 * an invalid or unknown distribution, empirical or Dirichlet, a range outside the input's limits (KERNEL_DIST_BOUNDS),
 * or "Fixed" while the saved kernel value of that input is not a valid number. Nothing saved (null / undefined) gives
 * the defaults and no warning.
 */
export function restoreAnomalyState(raw: unknown): { state: AnomalyToolsState; warnings: string[] } {
  const d = defaultAnomalyState();
  if (raw == null) return { state: d, warnings: [] };
  if (!isRecord(raw)) return { state: d, warnings: ['Anomaly tools: the saved inputs could not be read; the defaults are used.'] };
  const warnings: string[] = [];
  const k = isRecord(raw.kernel) ? raw.kernel : {};
  const kernel = { ...d.kernel };
  for (const f of [...KERNEL_ORDER, ...BASE_ORDER]) kernel[f] = str(k[f], d.kernel[f]);
  let dists: KernelDists | null = null;
  if (raw.dists != null) {
    if (!isRecord(raw.dists)) warnings.push('Anomaly tools: the saved input distributions could not be read; the default distributions are used.');
    else {
      const defaults = defaultKernelDists();
      const central = kernelCentralValues(kernel);
      const out: KernelDists = { ...defaults };
      for (const key of KERNEL_DIST_ORDER) {
        const name = kernelDistName(key);
        const where = `Anomaly tools, ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
        const fallback = `The default distribution (${distSummary(defaults[key])}) is used.`;
        let dist: Dist;
        try {
          dist = decodeDist(raw.dists[key], name);
        } catch (e) {
          const msg = (e instanceof Error ? e.message : String(e)).replace(/^Parameter /, '').replace(`${name}: `, '');
          warnings.push(`${where}: ${msg} ${fallback}`);
          continue;
        }
        const problem = kernelDistProblem(key, dist, central[key]);
        if (problem) warnings.push(`${where}: ${problem} ${fallback}`);
        else out[key] = dist;
      }
      dists = KERNEL_DIST_ORDER.some((key) => !sameDist(out[key], defaults[key])) ? out : null;
    }
  }
  const s = isRecord(raw.slack) ? raw.slack : {};
  const p = isRecord(raw.prism) ? raw.prism : {};
  const pair = typeof raw.pair === 'string' && EVENT_PAIRS.includes(raw.pair) ? raw.pair : d.pair;
  const aouByPair: Record<string, string> = {};
  const eventBudgets: Record<string, EventBudgetSettings> = {};
  const filePairs: Record<string, ImportedEventOxygen> = {};
  const file = isRecord(raw.oxygenFile) ? raw.oxygenFile : null;
  for (const key of EVENT_PAIRS) {
    if (isRecord(raw.aouByPair) && typeof raw.aouByPair[key] === 'string') aouByPair[key] = raw.aouByPair[key];
    if (isRecord(raw.eventBudgets) && isRecord(raw.eventBudgets[key])) eventBudgets[key] = restoreEventBudgetSettings(raw.eventBudgets[key]);
    const oxygen = file && isRecord(file.pairs) ? file.pairs[key] : null;
    if (isRecord(oxygen) && typeof oxygen.deltaAOU === 'number' && Number.isFinite(oxygen.deltaAOU)) {
      const control = oxygen.controlOxygen;
      filePairs[key] = { deltaAOU: oxygen.deltaAOU, controlOxygen: typeof control === 'number' && Number.isFinite(control) && control >= 0 ? control : null };
    }
  }
  // Older saves carried one editable AOU and prefilled only the July 27 SR1 critique estimate.
  if (raw.aouByPair === undefined && pair === raw.pair && typeof raw.aou === 'string' && raw.aou.trim() !== '' &&
      !(pair === DEFAULT_PAIR && raw.aou === '6.7')) {
    aouByPair[pair] = raw.aou;
  }
  const state: AnomalyToolsState = {
    kernel,
    dists,
    n: str(raw.n, d.n),
    seed: str(raw.seed, d.seed),
    pair,
    aouByPair,
    eventBudgets,
    oxygenFile: file && typeof file.name === 'string' && Object.keys(filePairs).length ? { name: file.name, pairs: filePairs } : null,
    rq: str(raw.rq, d.rq),
    salinitySlope: str(raw.salinitySlope, d.salinitySlope),
    slack: { L: str(s.L, d.slack.L), U0: str(s.U0, d.slack.U0) },
    prism: { area: str(p.area, d.prism.area), range: str(p.range, d.prism.range), width: str(p.width, d.prism.width), depth: str(p.depth, d.prism.depth) },
  };
  return { state, warnings };
}

/** The validated anomaly-tool inputs (restoreAnomalyState without its warnings). */
export function sanitizeAnomalyState(raw: unknown): AnomalyToolsState {
  return restoreAnomalyState(raw).state;
}
