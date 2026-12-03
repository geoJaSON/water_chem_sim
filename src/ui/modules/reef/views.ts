/**
 * Reef model tab: pure builders that turn science-core results into rows for tables, charts and CSV files. They only
 * select, label, convert units (units.ts) and sort; every number comes from src/models/reef.
 *
 * Sign convention: atmospheric values are + = CO₂ removed from the atmosphere (incremental, reef − control); Fodrie's
 * F keeps his sign (+ = source) and is labelled; stocks are stored carbon, never removal.
 */
import {
  OUTPUTS,
  YEAR_DAYS,
  runReefModel,
  type MonteCarloResult,
  type OutputDef,
  type OutputSummary,
  type ReefModelInput,
  type ReefModelResult,
  type ReefMonth,
  type ReefParam,
  type ReefScenario,
  type SignFlipRow,
  type SpearmanRow,
  type StockLedger,
  type TermId,
  type TornadoResult,
} from '../../../models/reef';
import type { Cell } from '../../lib/csv';
import { formatParamValue } from './state';

// ---------------------------------------------------------------------------------------------------------------
// Atmospheric ledgers (L3–L7)
// ---------------------------------------------------------------------------------------------------------------

export type AtmosphericKey = 'L3' | 'L4' | 'L5' | 'L5b' | 'L6' | 'Lheld' | 'L7';

export interface LedgerRow {
  id: AtmosphericKey | 'L4fixed';
  /** short name, e.g. "L4 committed" */
  name: string;
  description: string;
  /** mol C m⁻² yr⁻¹ of footprint, + = removal */
  value: number;
}

const LEDGER_NAMES: Record<AtmosphericKey, string> = {
  L4: 'L4 Committed',
  L3: 'L3 Realised locally',
  L5: 'L5 Exported unequilibrated',
  L5b: 'L5b Realised downstream',
  L6: 'L6 Deferred',
  Lheld: 'Lheld Held in the box (never realised)',
  L7: 'L7 Durable',
};

export const LEDGER_ORDER: AtmosphericKey[] = ['L4', 'L3', 'L5', 'L5b', 'L6', 'Lheld', 'L7'];

export function outputDef(key: string): OutputDef | undefined {
  return OUTPUTS.find((o) => o.key === key);
}

/**
 * The chemistry-based atmospheric ledger of a deterministic run, in display order. Lheld (held in a closed box with no
 * gas transfer) is listed only when it is not 0, unless `allRows` (the CSV keeps every row).
 */
export function chemistryRows(r: ReefModelResult, allRows = false): LedgerRow[] {
  const a = r.atmospheric;
  const keys = LEDGER_ORDER.filter((k) => allRows || k !== 'Lheld' || a.Lheld !== 0);
  const rows: LedgerRow[] = keys.map((k) => ({ id: k, name: LEDGER_NAMES[k], description: outputDef(k)?.description ?? '', value: a[k] }));
  if (r.psiOverride) {
    rows.splice(1, 0, {
      id: 'L4fixed',
      name: `L4 with fixed ψ = ${r.psiOverride.value}`,
      description: 'Named override shown next to the computed ψ: β = (1 + ψ)/2 in every month. Not a replacement for the computed ledger.',
      value: r.psiOverride.atmospheric.L4,
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------------------------
// Stocks (L1)
// ---------------------------------------------------------------------------------------------------------------

export interface StockRow {
  key: keyof StockLedger;
  label: string;
  value: number;
  /** 'carbon' rows convert with the carbon unit selector; the others carry their own unit */
  kind: 'carbon' | 'other';
  unit: string;
  note?: string;
}

const STOCK_DEFS: { key: keyof StockLedger; label: string; coreLabel?: string; kind: 'carbon' | 'other'; unit?: string; note?: string }[] = [
  {
    key: 'grossCalcification',
    label: 'Gross CaCO₃ produced (shell growth)',
    coreLabel: 'Gross CaCO₃ produced (core mode: new shell retained in the cores, G_core = B_inorg + L_core)',
    kind: 'carbon',
  },
  { key: 'dissolved', label: 'CaCO₃ dissolved (live shell + cultch)', coreLabel: 'CaCO₃ dissolved (f_diss × the shell lost, L_core)', kind: 'carbon' },
  { key: 'netCalcification', label: 'Net CaCO₃ precipitated (gross − dissolved)', kind: 'carbon' },
  {
    key: 'shellLoss',
    label: 'Shell and cultch loss (dissolved + carried away)',
    coreLabel: 'Shell lost behind the net change (L_core: dissolved + carried away)',
    kind: 'carbon',
  },
  { key: 'shellExported', label: 'Shell loss carried away physically', kind: 'carbon', note: 'No chemistry is booked for it: treated as staying intact (e.g. buried elsewhere); shell that dissolves elsewhere belongs in f_diss.' },
  { key: 'shellStockChange', label: 'Shell stock change (core-measurable)', coreLabel: 'Shell stock change (B_inorg, as cored)', kind: 'carbon' },
  {
    key: 'dissolvedCounterfactual',
    label: 'Imported cultch that would have dissolved anyway (f_cf,shell; booked in the control)',
    kind: 'carbon',
    note: 'Its dissolution on the reef earns no credit; 0 for reef-formed cultch.',
  },
  { key: 'organicBuried', label: 'Organic C buried under the reef', kind: 'carbon' },
  { key: 'organicBuriedIncremental', label: 'Organic C buried, incremental (× (1 − f_cf))', kind: 'carbon' },
  {
    key: 'communityRespiration',
    label: 'Reef-community dark respiration (R_ind × RQ)',
    kind: 'carbon',
    note: 'R_ind is a whole-reef eddy-covariance flux per oyster: oysters, associated fauna and sediment.',
  },
  {
    key: 'oysterRespiration',
    label: 'Respiration attributed to oysters (community minus on-reef biodeposit remineralisation)',
    kind: 'carbon',
    note: 'An upper bound on the oysters’ own respiration (other fauna remain in it).',
  },
  { key: 'respiredAdditional', label: 'Additional organic C respired (f_resp × respiration attributed to oysters)', kind: 'carbon' },
  { key: 'biodeposition', label: 'Biodeposit organic C deposited', kind: 'carbon' },
  { key: 'macroalgalNPP', label: 'Incremental macroalgal production', kind: 'carbon' },
  { key: 'macroalgalBuried', label: 'Macroalgal production buried', kind: 'carbon' },
  { key: 'macroalgalExported', label: 'Macroalgal production exported', kind: 'carbon' },
  { key: 'sulfurBuried', label: 'Reduced sulfur buried (FeS₂ + FeS)', kind: 'other', unit: 'mol S m⁻² yr⁻¹' },
  { key: 'nitrogenRemovedN2', label: 'External nitrate denitrified to N₂', kind: 'other', unit: 'mol N m⁻² yr⁻¹' },
  { key: 'liveShellStock', label: 'Standing live-shell stock', kind: 'other', unit: 'kg shell m⁻²', note: 'A stock, not a rate.' },
  { key: 'cultchInventory', label: 'Planted cultch inventory', kind: 'other', unit: 'mol C m⁻²', note: 'A stock, not a rate.' },
];

/** The L1 rows of a result (labels follow the mode: core mode books the new shell in the cores as calcification). */
export function stockRows(r: ReefModelResult): StockRow[] {
  return STOCK_DEFS.map((d) => ({
    key: d.key,
    label: r.mode === 'core' && d.coreLabel ? d.coreLabel : d.label,
    value: r.L1[d.key],
    kind: d.kind,
    unit: d.unit ?? 'mol C m⁻² yr⁻¹',
    note: d.note,
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// Months outside the sampled water series (REEF-6)
// ---------------------------------------------------------------------------------------------------------------

/** Water inputs of a month that lie outside a sampled series (not measured), e.g. ['T', 'T_eq']; [] otherwise. */
export function notMeasured(m: ReefMonth): string[] {
  const out: string[] = [];
  if (m.outsideData.temperature) out.push('T');
  if (m.outsideData.temperatureEq) out.push('T_eq');
  if (m.outsideData.salinity) out.push('S');
  return out;
}

/** How the scenario's water series are extended outside their sampled span (SeriesSpec.outside), for labels. */
export function outsideRule(s: ReefScenario | undefined): string {
  const w = s?.water;
  const rules = new Set<string>();
  if (w?.temperature.kind === 'series') rules.add(w.temperature.outside ?? 'periodic');
  if (w?.salinity.kind === 'series') rules.add(w.salinity.outside ?? 'periodic');
  if (rules.size === 1 && rules.has('hold')) return 'the last measured value is held';
  if (rules.size === 1 && rules.has('periodic')) return 'the series is interpolated across the gap to the next year’s first sample';
  return 'the series is held at its last value or interpolated across the gap (see the scenario flags)';
}

// ---------------------------------------------------------------------------------------------------------------
// Ledger terms (process breakdown of L4)
// ---------------------------------------------------------------------------------------------------------------

export interface TermRow {
  id: TermId;
  label: string;
  description: string;
  /** mol m⁻² yr⁻¹ of footprint */
  dTA: number;
  dDIC: number;
  committed: number;
  realizedLocal: number;
  exported: number;
  realizedDownstream: number;
  deferred: number;
  /** held in a closed box with no gas transfer, never realised (0 otherwise) */
  held: number;
  durable: number;
  durability: number;
  processes: { processId: string; label: string; total: number }[];
}

export function termRows(r: ReefModelResult): TermRow[] {
  return r.terms.map((t) => ({
    id: t.id,
    label: t.label,
    description: t.description,
    dTA: t.annual.alkalinity,
    dDIC: t.annual.dic,
    committed: t.annual.committed,
    realizedLocal: t.annual.realizedLocal,
    exported: t.annual.exported,
    realizedDownstream: t.annual.realizedDownstream,
    deferred: t.annual.deferred,
    held: t.annual.held,
    durable: t.annual.durable,
    durability: t.durability,
    processes: t.processes.map((p) => ({ processId: p.processId, label: p.label, total: p.extent.reduce((a, b) => a + b, 0) })),
  }));
}

export interface BreakdownBar {
  id: TermId;
  label: string;
  value: number;
  lower?: number;
  upper?: number;
  note?: string;
}

/**
 * Bars of the committed effect (L4) by term, scaled by `scale` (unit conversion × basis). When a fresh Monte Carlo
 * summary is given, whiskers show its 2.5–97.5 percentiles of the same term.
 */
export function breakdownBars(r: ReefModelResult, scale: (x: number) => number, summary?: Record<string, OutputSummary> | null): BreakdownBar[] {
  return r.terms.map((t) => {
    const s = summary?.[`L4.${t.id}`];
    const bar: BreakdownBar = { id: t.id, label: t.label, value: scale(t.annual.committed) };
    if (s && s.n > 0 && Number.isFinite(s.p2_5) && Number.isFinite(s.p97_5)) {
      bar.lower = scale(s.p2_5);
      bar.upper = scale(s.p97_5);
    }
    bar.note = t.annual.committed > 0 ? 'Removal from the atmosphere' : t.annual.committed < 0 ? 'Release to the atmosphere' : 'No net exchange';
    return bar;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Monte Carlo summaries
// ---------------------------------------------------------------------------------------------------------------

export interface PercentileRow {
  def: OutputDef;
  summary: OutputSummary;
  /** deterministic run with the scenario values */
  deterministic: number;
}

/**
 * Every Monte Carlo output that applies to this run (terms absent in the mode, all-NaN outputs and an Lheld that is 0
 * in every draw are omitted).
 */
export function percentileRows(mc: MonteCarloResult): { rows: PercentileRow[]; omitted: string[] } {
  const rows: PercentileRow[] = [];
  const omitted: string[] = [];
  for (const def of OUTPUTS) {
    const s = mc.summary[def.key];
    const xs = mc.outputs[def.key];
    if (!s || !xs) continue;
    if (def.key === 'L4.fixedPsi' && mc.psiOverride === null) continue;
    let allZero = true;
    for (let i = 0; i < xs.length; i++) {
      if (xs[i] !== 0 && !Number.isNaN(xs[i])) {
        allZero = false;
        break;
      }
    }
    if (s.n === 0 || ((def.ledger === 'term' || def.key === 'Lheld') && allZero)) {
      omitted.push(def.key);
      continue;
    }
    rows.push({ def, summary: s, deterministic: mc.deterministic[def.key] });
  }
  return { rows, omitted };
}

/** Histogram outputs offered for the "net atmospheric effect" (ids present in this result). */
export function histogramOutputs(mc: MonteCarloResult): OutputDef[] {
  const keys = ['L4', 'L3', 'L5b', 'L7', 'L4.fixedPsi', 'provenance.cycle', 'team.chemistryValue'];
  return keys
    .map((k) => outputDef(k))
    .filter((d): d is OutputDef => !!d && !!mc.summary[d.key] && mc.summary[d.key].n > 0 && !(d.key === 'L4.fixedPsi' && mc.psiOverride === null));
}

/**
 * All draws as one table: sampled parameters then outputs (full precision), and the scenario the draws were made for
 * (the result's own id, so a file stays labelled even when the tab has since moved to another preset).
 */
export function drawsCsv(mc: MonteCarloResult): Cell[][] {
  const header: Cell[] = ['draw', ...mc.paramIds.map((id) => `in:${id}`), ...mc.outputKeys.map((k) => `out:${k}`), 'scenario'];
  const rows: Cell[][] = [header];
  for (let i = 0; i < mc.draws; i++) {
    const r: Cell[] = [i + 1];
    for (const id of mc.paramIds) r.push(mc.inputs[id][i]);
    for (const k of mc.outputKeys) r.push(mc.outputs[k][i]);
    r.push(mc.scenarioId);
    rows.push(r);
  }
  return rows;
}

/** Percentiles of every output, with the seed, the number of draws and the scenario the draws were made for. */
export function percentileCsv(rows: PercentileRow[], mc: MonteCarloResult): Cell[][] {
  return [
    ['output', 'label', 'unit', 'removal_sign', 'n', 'mean', 'sd', 'min', 'p2_5', 'p25', 'p50', 'p75', 'p97_5', 'max', 'P_removal_gt_0', 'deterministic', 'seed', 'draws', 'scenario'],
    ...rows.map((r) => [
      r.def.key,
      r.def.label,
      r.def.unit,
      r.def.removalSign === null ? 'not an atmospheric flux' : r.def.removalSign === 1 ? 'positive = removal' : 'positive = source (Fodrie)',
      r.summary.n,
      r.summary.mean,
      r.summary.sd,
      r.summary.min,
      r.summary.p2_5,
      r.summary.p25,
      r.summary.p50,
      r.summary.p75,
      r.summary.p97_5,
      r.summary.max,
      r.summary.pRemoval,
      r.deterministic,
      mc.seed,
      mc.draws,
      mc.scenarioId,
    ]),
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Sensitivity
// ---------------------------------------------------------------------------------------------------------------

function paramOf(s: ReefScenario, id: string): ReefParam | undefined {
  return s.params.find((p) => p.id === id);
}

export interface SignFlipView extends SignFlipRow {
  symbol: string;
  status: ReefParam['status'] | '';
  missing: boolean;
  /** a MISSING (MA) parameter that flips the median sign: highlighted */
  missingFlip: boolean;
}

export function signFlipView(rows: SignFlipRow[], s: ReefScenario): SignFlipView[] {
  return rows.map((r) => {
    const p = paramOf(s, r.paramId);
    const missing = p?.status === 'MA';
    return { ...r, symbol: p?.symbol ?? r.paramId, status: p?.status ?? '', missing, missingFlip: missing && r.flips };
  });
}

export interface TornadoView {
  label: string;
  low: number;
  high: number;
  lowInput: string;
  highInput: string;
  paramId: string;
  missing: boolean;
  signChange: boolean;
}

/** Tornado rows with labels that name MISSING parameters, scaled for display. */
export function tornadoView(t: TornadoResult, s: ReefScenario, scale: (x: number) => number): { base: number; rows: TornadoView[] } {
  const rows = t.rows
    .filter((r) => Number.isFinite(r.lowOutput) && Number.isFinite(r.highOutput))
    .map((r) => {
      const p = paramOf(s, r.paramId);
      const missing = p?.status === 'MA';
      const unit = r.unit === '–' ? '' : ` ${r.unit}`;
      return {
        label: `${p?.symbol ?? r.paramId}${missing ? ' (MISSING)' : ''}`,
        low: scale(r.lowOutput),
        high: scale(r.highOutput),
        lowInput: `${formatParamValue(r.lowValue)}${unit}`,
        highInput: `${formatParamValue(r.highValue)}${unit}`,
        paramId: r.paramId,
        missing,
        signChange: r.signChange,
      };
    });
  return { base: scale(t.base), rows };
}

export interface SpearmanView extends SpearmanRow {
  symbol: string;
  missing: boolean;
}

export function spearmanView(rows: SpearmanRow[], s: ReefScenario): SpearmanView[] {
  return rows.map((r) => {
    const p = paramOf(s, r.paramId);
    return { ...r, symbol: p?.symbol ?? r.paramId, missing: p?.status === 'MA' };
  });
}

/** Which inputs matter most for a target (for the "How to read this" note): largest tornado swings and MISSING sign flips. */
export function influenceSummary(t: TornadoResult | undefined, flips: SignFlipRow[] | undefined, s: ReefScenario, top = 5) {
  const label = (id: string) => {
    const p = paramOf(s, id);
    return p ? `${p.label} (${p.symbol})${p.status === 'MA' ? ', MISSING' : ''}` : id;
  };
  const largest = (t?.rows ?? []).filter((r) => Number.isFinite(r.swing)).slice(0, top).map((r) => label(r.paramId));
  const missingFlips = signFlipView(flips ?? [], s)
    .filter((r) => r.missingFlip)
    .map((r) => label(r.paramId));
  return { largest, missingFlips };
}

// ---------------------------------------------------------------------------------------------------------------
// Realisation by horizon
// ---------------------------------------------------------------------------------------------------------------

export interface HorizonDef {
  id: string;
  label: string;
  days: number;
  /** Halloran et al. (2025) p.7 reporting horizon this falls in */
  band: string;
}

export const HORIZONS: HorizonDef[] = [
  { id: '1w', label: '1 week', days: 7, band: 'days–weeks' },
  { id: '1m', label: '1 month', days: YEAR_DAYS / 12, band: 'months' },
  { id: '3m', label: '3 months', days: YEAR_DAYS / 4, band: 'months' },
  { id: '1y', label: '1 year', days: YEAR_DAYS, band: 'years' },
  { id: '10y', label: '10 years', days: 10 * YEAR_DAYS, band: 'years' },
  { id: '100y', label: '100 years', days: 100 * YEAR_DAYS, band: 'years (≥ 100 yr: PER p.7)' },
  { id: '1000y', label: '1000 years', days: 1000 * YEAR_DAYS, band: 'centuries ("permanent", HAL p.2)' },
];

export interface HorizonRow extends HorizonDef {
  /** the ledger's L3 (steady monthly split τ_res/(τ_res + τ_eq): every local exchange, whenever it happens) */
  L3: number;
  L4: number;
  L5: number;
  /** the ledger's L5b with the horizon parameter at this value (the export is treated as immediate) */
  L5b: number;
  L6: number;
  /** the ledger's part of L4 held in a closed box with no gas transfer: never realised, at any horizon (0 otherwise) */
  Lheld: number;
  /** local exchange realised within the horizon after each monthly change: Σ_m L4_m·f_local,m·(1 − e^(−λ_m·t)) */
  localWithin: number;
  /** downstream exchange realised within the horizon: export convolved with downstream equilibration, ≤ t_surface at the surface */
  downstreamWithin: number;
  /** localWithin + downstreamWithin: realised in the air within the horizon of each change */
  realized: number;
  /** realized / L4 */
  fraction: number;
  /** L4 − realized: committed but not realised within the horizon (pending locally, downstream, or subducted) */
  notRealized: number;
}

/** (1 − e^(−x))/x for x ≥ 0 (1 at x = 0), without cancellation. */
function phi(x: number): number {
  return x === 0 ? 1 : -Math.expm1(-x) / x;
}

/** ∫₀ᵗ e^(−a·s − b·(t − s)) ds = (e^(−at) − e^(−bt))/(b − a) for finite rates a, b > 0 and finite t; stable when a ≈ b. */
function crossIntegral(a: number, b: number, t: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return t * Math.exp(-lo * t) * phi((hi - lo) * t);
}

/**
 * ∫₀ᵗ e^(−λs)·g(t − s) ds with g(u) = 1 − e^(−μ·min(u, t_s)): by time t, the downstream equilibration of an export
 * whose rate decays as e^(−λs) (multiply by the flushing rate 1/τ_res), each parcel equilibrating with rate
 * μ = 1/τ_eq,down for at most t_s days at the surface. λ > 0 finite; μ > 0 (∞ = instantaneous); t_s > 0 and t ≥ 0 may
 * be ∞.
 */
function downstreamIntegral(t: number, lam: number, mu: number, ts: number): number {
  const I1 = (u: number): number => {
    // ∫₀ᵘ e^(−λs)(1 − e^(−μ(u − s))) ds = (1 − e^(−λu))/λ − ∫₀ᵘ e^(−λs − μ(u − s)) ds
    const E = u === Infinity ? 1 : -Math.expm1(-lam * u);
    const K = mu === Infinity || u === Infinity ? 0 : crossIntegral(lam, mu, u);
    return E / lam - K;
  };
  if (t <= ts) return I1(t);
  // t > t_s (finite): parcels that left before t − t_s had their full t_s at the surface
  const gS = mu === Infinity ? 1 : -Math.expm1(-mu * ts);
  const early = t === Infinity ? 1 / lam : -Math.expm1(-lam * (t - ts)) / lam;
  const late = t === Infinity ? 0 : Math.exp(-lam * (t - ts)) * I1(ts);
  return gS * early + late;
}

/**
 * Share of a unit committed change realised in the air within `t` days of the change, in the linear well-mixed box of
 * the ledger (REEF-10). The anomaly decays with λ = 1/τ_eq + 1/τ_res (1/τ_res = 0 in a closed box): locally
 * f_local·(1 − e^(−λt)), f_local = τ_res/(τ_res + τ_eq) as in the ledger; the part flushed out (f_exported, 1 − f_local
 * when λ > 0) equilibrates downstream with 1/τ_eq,down for at most t_s at the surface, so downstream =
 * f_exported·λ·∫₀ᵗ e^(−λs)·g(t − s) ds. As t → ∞ these tend to the ledger's f_local and
 * f_exported·(1 − e^(−t_s/τ_eq,down)). A closed box with no gas transfer (λ = 0) realises nothing: the ledger books
 * that month as held in the box (f_held = 1), so the limits still match its L3 and L5b.
 */
export function realisedShareWithin(
  t: number,
  month: Pick<ReefMonth, 'tauEq' | 'tauDown' | 'fractionLocal'> & Partial<Pick<ReefMonth, 'fractionExported'>>,
  tauRes: number,
  tSurface: number,
): { local: number; downstream: number } {
  if (!(t > 0)) return { local: 0, downstream: 0 };
  const rEq = month.tauEq === Infinity ? 0 : month.tauEq > 0 ? 1 / month.tauEq : Infinity;
  const rRes = tauRes === Infinity ? 0 : 1 / tauRes;
  const lam = rEq + rRes;
  if (lam === 0) return { local: 0, downstream: 0 };
  const fLocal = month.fractionLocal;
  if (lam === Infinity) return { local: fLocal, downstream: 0 };
  const local = fLocal * (t === Infinity ? 1 : -Math.expm1(-lam * t));
  const mu = month.tauDown === Infinity ? 0 : month.tauDown > 0 ? 1 / month.tauDown : Infinity;
  const fExport = month.fractionExported ?? 1 - fLocal;
  const downstream = fExport > 0 && mu > 0 && tSurface > 0 ? fExport * lam * downstreamIntegral(t, lam, mu, tSurface) : 0;
  return { local, downstream };
}

/** Local and downstream exchange realised within `t` days of each monthly change (Σ over months of L4_m × share). */
export function realisedWithin(r: ReefModelResult, t: number): { local: number; downstream: number } {
  let local = 0;
  let downstream = 0;
  for (const m of r.months) {
    const c = r.atmospheric.monthly.L4[m.index];
    if (c === 0) continue;
    const s = realisedShareWithin(t, m, r.values.tau_res, r.values.t_surface);
    local += c * s.local;
    downstream += c * s.downstream;
  }
  return { local, downstream };
}

/**
 * Realisation of the committed effect by accounting horizon. For each horizon t: the exchange realised within t of each
 * monthly change (localWithin + downstreamWithin, realisedWithin), and the ledger's own L3 and L5b from the same
 * deterministic ledger re-run with the horizon parameter at t (L3 is the steady split, independent of the horizon; L5b
 * treats the export as immediate and caps the downstream time at min(t_surface, horizon)). Lheld (closed box with no
 * gas transfer) is never realised, so it stays in notRealized at every horizon.
 */
export function horizonSweep(input: Omit<ReefModelInput, 'values' | 'detail'>, values: Record<string, number>): HorizonRow[] {
  return HORIZONS.map((h) => {
    const r = runReefModel({ ...input, values: { ...values, horizon: h.days / YEAR_DAYS }, detail: false });
    const a = r.atmospheric;
    const w = realisedWithin(r, h.days);
    const realized = w.local + w.downstream;
    const pending = a.L4 - realized;
    return {
      ...h,
      L3: a.L3,
      L4: a.L4,
      L5: a.L5,
      L5b: a.L5b,
      L6: a.L6,
      Lheld: a.Lheld,
      localWithin: w.local,
      downstreamWithin: w.downstream,
      realized,
      fraction: a.L4 !== 0 ? realized / a.L4 : Number.NaN,
      // round-off of a complete realisation shows as 0, not as ±1e−17
      notRealized: Math.abs(pending) <= 1e-12 * Math.abs(a.L4) ? 0 : pending,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Deterministic export
// ---------------------------------------------------------------------------------------------------------------

/** Long-format CSV of a deterministic run: parameters, months, terms, ledgers, stocks, accounting views, checks. */
export function deterministicCsv(r: ReefModelResult, s: ReefScenario, meta: { constants: string; atmosphere: string; psiOverride: string }): Cell[][] {
  const rows: Cell[][] = [['section', 'item', 'value', 'unit', 'note']];
  const push = (section: string, item: string, value: Cell, unit = '', note = '') => rows.push([section, item, value, unit, note]);
  push('meta', 'scenario', s.label, '', s.id);
  push('meta', 'mode', s.mode);
  push('meta', 'constants', meta.constants);
  push('meta', 'atmosphere', meta.atmosphere);
  push('meta', 'fixed psi override', meta.psiOverride);
  push('meta', 'sign convention', 'atmospheric values: + = CO2 removed from the atmosphere (incremental, reef - control); Fodrie F: + = source');
  for (const p of s.params) push('parameter', p.id, r.values[p.id], p.unit === '–' ? '' : p.unit, `${p.status}; ${p.source}`);
  const gap = `not measured: outside the sampled series, where ${outsideRule(s)} (assumption)`;
  for (const m of r.months) {
    const k = `month ${m.index + 1} (${m.label})`;
    push('month', `${k} temperature`, m.temperature, '°C', m.outsideData.temperature ? gap : '');
    push('month', `${k} temperature at equilibration`, m.temperatureEq, '°C', m.outsideData.temperatureEq ? gap : '');
    push('month', `${k} salinity`, m.salinity, '', m.outsideData.salinity ? gap : '');
    push('month', `${k} psi`, m.psi, 'mol/mol', 'at the equilibration state');
    push('month', `${k} psi in situ`, m.psiInSitu, 'mol/mol', 'contrast only');
    push('month', `${k} tau_eq`, m.tauEq, 'd');
    push('month', `${k} fraction local`, m.fractionLocal, '', 'share of the committed flux realised in the box');
    push('month', `${k} fraction exported`, m.fractionExported, '', 'share of the committed flux flushed out unequilibrated');
    push('month', `${k} fraction downstream`, m.fractionDownstream, '', 'share of the exported part realised downstream within min(t_surface, horizon)');
    push('month', `${k} seasonal weight`, m.seasonalWeight);
    push('month', `${k} L4`, r.atmospheric.monthly.L4[m.index], 'mol C m-2 month-1', 'positive = removal');
  }
  const heldNote = 'positive = removal; held in a closed box with no gas transfer, never realised (0 otherwise)';
  for (const t of r.terms) {
    push('term', `${t.id} dTA`, t.annual.alkalinity, 'mol m-2 yr-1');
    push('term', `${t.id} dDIC`, t.annual.dic, 'mol m-2 yr-1');
    push('term', `${t.id} committed`, t.annual.committed, 'mol C m-2 yr-1', 'positive = removal');
    push('term', `${t.id} realised locally`, t.annual.realizedLocal, 'mol C m-2 yr-1', 'positive = removal');
    push('term', `${t.id} exported`, t.annual.exported, 'mol C m-2 yr-1', 'positive = removal');
    push('term', `${t.id} held in the box`, t.annual.held, 'mol C m-2 yr-1', heldNote);
    push('term', `${t.id} durable`, t.annual.durable, 'mol C m-2 yr-1', 'positive = removal');
  }
  for (const row of chemistryRows(r, true)) {
    push('atmospheric ledger', row.name, row.value, 'mol C m-2 yr-1', `${row.id === 'Lheld' ? heldNote : 'positive = removal'}; per m2 of reef footprint`);
  }
  for (const row of stockRows(r)) push('stock ledger (L1)', row.label, row.value, row.unit, 'L1 stock or gross rate; stored carbon is not removal');
  const acc = r.accounting;
  push('stock-based view', 'organic stored', acc.stock.organicStored, 'mol C m-2 yr-1', 'storage');
  push('stock-based view', 'inorganic stored', acc.stock.inorganicStored, 'mol C m-2 yr-1', 'storage');
  push('stock-based view', 'all stored credit', acc.stock.allStoredCredit, 'mol C m-2 yr-1', 'storage');
  push('stock-based view', 'team credit', acc.stock.teamCredit, 'mol C m-2 yr-1', 'storage');
  push('stock-based view', 'selected credit', acc.stock.selected, 'mol C m-2 yr-1', 'storage');
  push('team algorithm', 'credited inorganic', acc.team.creditedInorganic, 'mol C m-2 yr-1', 'storage');
  push('team algorithm', `chemistry value (${acc.team.provenance})`, acc.team.chemistryValue, 'mol C m-2 yr-1', 'positive = removal');
  push(
    'team algorithm',
    'credit minus atmospheric value',
    acc.team.overstatement,
    'mol C m-2 yr-1',
    'credited inorganic C (storage) minus its atmospheric value (the chemistry value above, + = removal)',
  );
  push('Fodrie', 'B_inorg', acc.fodrie.bInorg, 'Mg C ha-1 yr-1');
  push('Fodrie', 'B_org', acc.fodrie.bOrg, 'Mg C ha-1 yr-1');
  push('Fodrie', 'F (psi fixed 0.6)', acc.fodrie.FFixed, 'Mg C ha-1 yr-1', "Fodrie's sign: + = source");
  push('Fodrie', 'F (psi computed)', acc.fodrie.FComputed, 'Mg C ha-1 yr-1', "Fodrie's sign: + = source");
  const sp = acc.shellProvenance;
  push('shell provenance', 'cultch provenance', sp.cultchProvenance);
  push('shell provenance', 'in-system L4', sp.inSystem, 'mol C m-2 yr-1', 'positive = removal; every dissolution in this water');
  push(
    'shell provenance',
    'cycle-view L4',
    sp.cycle,
    'mol C m-2 yr-1',
    'positive = removal; no credit for dissolving reef-formed cultch (formed outside this ledger); live-shell dissolution stays netted against calcification',
  );
  push('shell provenance', 'live-shell dissolution', sp.liveShellCredit, 'mol C m-2 yr-1', 'positive = removal; formation booked in the calcification term');
  push('shell provenance', 'reef-formed cultch dissolution', sp.reefFormedCultchCredit, 'mol C m-2 yr-1', 'positive = removal; dropped in the cycle view');
  push(
    'shell provenance',
    'imported cultch dissolution, net of counterfactual dissolution',
    sp.newAlkalinityCredit,
    'mol C m-2 yr-1',
    'positive = removal; new alkalinity',
  );
  push('checks', 'carbon residual', r.checks.carbonResidual, 'mol C m-2 yr-1');
  push('checks', 'alkalinity residual', r.checks.alkalinityResidual, 'mol m-2 yr-1');
  push('checks', 'split residual', r.checks.splitResidual, 'mol C m-2 yr-1', 'max of |L3 + L5 + Lheld - L4| and |L5b + L6 - L5|');
  push('checks', 'decomposition residual', r.checks.decompositionResidual, 'mol m-2 yr-1');
  for (const w of r.warnings) push('warning', w, null);
  for (const fl of r.flags) push('flag', fl, null);
  return rows;
}
