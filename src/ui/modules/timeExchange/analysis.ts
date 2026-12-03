/**
 * Read-outs derived from a box-model run (src/models/box.ts): the attributable atmospheric-CO₂ ledger over time, the
 * key performance indicators (with the linear expectation for a background at air equilibrium and as it is in situ,
 * synthesis B4), the ledger at Halloran's horizons (output times of the run, so exact), the stored-carbon ledger, the
 * bookkeeping closure (holds by construction), a CaCO₃ consistency check that can fail, and a detector for changes of
 * the engine's K1/K2 status during a run. Pure TS, run in the worker after runBox.
 *
 * Nothing here re-implements the box physics: every quantity is a value returned by runBox, a difference or ratio of
 * such values, or an engine/process-library evaluation (air pCO₂, warnings, process vectors).
 *
 * Sign convention (docs/ARCHITECTURE.md): + = CO₂ into the water (removal from the atmosphere), − = release to the
 * atmosphere. All ledger quantities are run − counterfactual twin ("attributable"), mol C m⁻².
 *
 * Ledger partition at each output time t (synthesis B6 rows L3–L6):
 *   committed(t) = local(t) + exported(t) + inBox(t)              (box: attributable.potentialBudget)
 *   exported(t)  = downstream(t) + deferred(t)
 * local = realised at the box's air–sea interface; exported = carried out with the outflow before equilibrating
 * (the CO₂ it would exchange if it re-equilibrated with the air); downstream = realised in the receiving water;
 * deferred = exported but not realised by t (still equilibrating downstream, or carried below the surface layer);
 * inBox = what the box water would still exchange if it equilibrated now.
 */
import { isocapnicSlope, resolveOptions, validityWarnings, type EngineOptions } from '../../../engine';
import { carbonUnits, type BoxResult, type CarbonUnits } from '../../../models/box';
import {
  airCO2,
  chemistry,
  engineConditions,
  engineNutrients,
  equilibriumDIC,
  getProcess,
  type CarbonPool,
  type WaterState,
} from '../../../processes';

// ---------------------------------------------------------------------------------------------------------------
// Ledger
// ---------------------------------------------------------------------------------------------------------------

export interface LedgerSeries {
  local: number[];
  exported: number[];
  /** null without a receiving water (closed box or none set) */
  downstream: number[] | null;
  deferred: number[] | null;
  inBox: number[];
  committed: number[];
}

export function ledgerSeries(r: BoxResult): LedgerSeries {
  const a = r.attributable;
  const downstream = a.downstreamRealized ? [...a.downstreamRealized] : null;
  return {
    local: [...a.cumulativeCO2Flux],
    exported: [...a.cumulativeExportPotential],
    downstream,
    deferred: downstream ? a.cumulativeExportPotential.map((e, i) => e - downstream[i]) : null,
    inBox: [...a.boxPotential],
    committed: [...a.potentialBudget],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Fractions
// ---------------------------------------------------------------------------------------------------------------

export interface FractionSummary {
  /** null when undefined (no attributable exchange yet) */
  value: number | null;
  /** the parts have opposite signs: the ratio is not a share of a whole */
  mixedSigns: boolean;
  reason: string | null;
}

/** Relative size below which a committed total is treated as zero. */
const TINY = 1e-12;

/** part / (part + others), with guards for an empty or sign-mixed whole. */
export function shareOf(part: number, others: number[]): FractionSummary {
  const parts = [part, ...others];
  const whole = parts.reduce((s, x) => s + x, 0);
  const scale = parts.reduce((s, x) => s + Math.abs(x), 0);
  if (!(scale > TINY)) return { value: null, mixedSigns: false, reason: 'No attributable exchange (yet).' };
  // opposite signs that both matter (round-off of a part that is ~0 does not count)
  const pos = parts.reduce((s, x) => s + Math.max(0, x), 0);
  const neg = parts.reduce((s, x) => s + Math.max(0, -x), 0);
  const mixed = Math.min(pos, neg) > 1e-6 * scale;
  if (Math.abs(whole) <= 1e-9 * scale) {
    return { value: null, mixedSigns: mixed, reason: 'The parts cancel: the net committed exchange is about zero.' };
  }
  return { value: part / whole, mixedSigns: mixed, reason: mixed ? 'Parts of opposite sign: the ratio is not a share.' : null };
}

/**
 * Linear expectation of the locally realised share for a well-mixed box: τ_res/(τ_res + τ_eq) (synthesis B5). It
 * assumes the background (twin) water is at air equilibrium; otherwise multiply by basisFactor (ψ_in/ψ_eq).
 */
export function linearRealizedFraction(residenceTime: number, tauEq: number): number {
  if (!(tauEq > 0)) return Number.NaN;
  if (!Number.isFinite(tauEq)) return 0; // no gas exchange: nothing is realised in the box, closed or not
  if (!Number.isFinite(residenceTime)) return 1; // closed: everything is eventually realised in the box
  return residenceTime / (residenceTime + tauEq);
}

/**
 * (β_in·ΔTA − ΔDIC)/(β_eq·ΔTA − ΔDIC) for the processes' realised TA and DIC changes, with β = (∂DIC/∂TA) at constant
 * pCO₂ of the twin water at t = 0 in situ (β_in) and brought to air equilibrium (β_eq). The local air–sea flux scales
 * with the in-situ potential while exports and the committed exchange are booked at air equilibrium (synthesis B4), so
 * in the linear limit realised ÷ (realised + exported) = basisFactor·τ_res/(τ_res + τ_eq). ψ_in/ψ_eq for CaCO₃ alone,
 * 1 for DIC-only processes and for a background at air equilibrium; NaN when undefined (no net change).
 */
export function basisFactor(r: BoxResult): number {
  const cfg = r.config.processes ?? [];
  let dTA = 0;
  let dDIC = 0;
  r.processes.forEach((p, i) => {
    const v = getProcess(p.processId).vector(cfg[i]?.params);
    dTA += v.alkalinity * p.realized;
    dDIC += v.dic * p.realized;
  });
  if (dTA === 0) return Math.abs(dDIC) > 0 ? 1 : Number.NaN;
  const w = r.counterfactual.states[0];
  const options = r.config.options;
  try {
    const cond = engineConditions(w);
    const nut = engineNutrients(w, options);
    const betaIn = isocapnicSlope(w.alkalinity, w.dic, cond, nut, options);
    const dicEq = equilibriumDIC(w, { xCO2: r.environment.xCO2[0], pressureAtm: r.environment.pressureAtm[0] }, options);
    const betaEq = isocapnicSlope(w.alkalinity, dicEq, cond, nut, options);
    const den = betaEq * dTA - dDIC;
    if (!(Math.abs(den) > 1e-9 * (Math.abs(betaEq * dTA) + Math.abs(dDIC)))) return Number.NaN;
    return (betaIn * dTA - dDIC) / den;
  } catch {
    return Number.NaN;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Equilibration time
// ---------------------------------------------------------------------------------------------------------------

export interface TauSummary {
  /** 1 / time-mean of 1/τ_eq of the counterfactual water (rate-averaged), days */
  mean: number;
  min: number;
  max: number;
  twinStart: number;
  runStart: number;
  runEnd: number;
}

/** Rate-averaged τ: 1 / (time-mean of 1/τ), trapezoidal in time; τ = ∞ contributes rate 0. */
export function rateAveragedTau(times: number[], tau: number[]): number {
  const rate = (x: number) => (x === Infinity ? 0 : 1 / x);
  let integral = 0;
  let span = 0;
  for (let i = 1; i < times.length; i++) {
    const a = rate(tau[i - 1]);
    const b = rate(tau[i]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    const dt = times[i] - times[i - 1];
    integral += 0.5 * (a + b) * dt;
    span += dt;
  }
  if (span === 0) {
    const r0 = rate(tau[0]);
    return r0 > 0 ? 1 / r0 : r0 === 0 ? Infinity : Number.NaN;
  }
  const mean = integral / span;
  return mean > 0 ? 1 / mean : mean === 0 ? Infinity : Number.NaN;
}

function finiteExtent(xs: number[]): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const x of xs) {
    if (Number.isNaN(x)) continue;
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
  return lo <= hi ? [lo, hi] : [Number.NaN, Number.NaN];
}

export function tauSummary(r: BoxResult): TauSummary {
  const tw = r.counterfactual.equilibrationTime;
  const run = r.run.equilibrationTime;
  const [min, max] = finiteExtent(tw);
  return {
    mean: rateAveragedTau(r.times, tw),
    min,
    max,
    twinStart: tw[0],
    runStart: run[0],
    runEnd: run[run.length - 1],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Halloran horizons
// ---------------------------------------------------------------------------------------------------------------

export type HorizonClass = 'days–weeks' | 'months' | 'years';

/** Halloran et al. (2025) p.7: what dominates at each horizon (paraphrased; synthesis B6 rule 2). */
export const HORIZON_CLASS_TEXT: Record<HorizonClass, string> = {
  'days–weeks': 'local ocean and atmosphere dynamics dominate',
  months: 'vertical movement of water matters',
  years: 'surface water can reasonably be assumed to have equilibrated',
};

export const HORIZONS: { days: number; label: string; klass: HorizonClass }[] = [
  { days: 1, label: '1 day', klass: 'days–weeks' },
  { days: 7, label: '1 week', klass: 'days–weeks' },
  { days: 30, label: '30 days', klass: 'months' },
  { days: 91.3125, label: '3 months', klass: 'months' },
  { days: 365.25, label: '1 year', klass: 'years' },
];

export interface HorizonRow {
  label: string;
  klass: HorizonClass | 'end';
  t: number;
  local: number;
  downstream: number | null;
  deferred: number | null;
  exported: number;
  inBox: number;
  committed: number;
  /** (local + downstream) / committed: share of the committed exchange the atmosphere has seen by t */
  seenByAir: FractionSummary;
}

/** Linear interpolation of an output series at time t (t within the run). */
export function valueAt(times: number[], ys: number[], t: number): number {
  const n = times.length;
  if (n === 0) return Number.NaN;
  if (t <= times[0]) return ys[0];
  if (t >= times[n - 1]) return ys[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const f = (t - times[lo]) / (times[hi] - times[lo]);
  return ys[lo] + f * (ys[hi] - ys[lo]);
}

export function horizonRows(times: number[], ledger: LedgerSeries): HorizonRow[] {
  const end = times[times.length - 1];
  const row = (t: number, label: string, klass: HorizonRow['klass']): HorizonRow => {
    const local = valueAt(times, ledger.local, t);
    const downstream = ledger.downstream ? valueAt(times, ledger.downstream, t) : null;
    const exported = valueAt(times, ledger.exported, t);
    const inBox = valueAt(times, ledger.inBox, t);
    const committed = valueAt(times, ledger.committed, t);
    const seen = local + (downstream ?? 0);
    return {
      label,
      klass,
      t,
      local,
      downstream,
      deferred: ledger.deferred ? valueAt(times, ledger.deferred, t) : null,
      exported,
      inBox,
      committed,
      seenByAir: shareOf(seen, [committed - seen]),
    };
  };
  const rows = HORIZONS.filter((h) => h.days < end - 1e-9).map((h) => row(h.days, h.label, h.klass));
  rows.push(row(end, 'End of run', 'end'));
  return rows;
}

// ---------------------------------------------------------------------------------------------------------------
// Stored-carbon ledger (synthesis B6 row L1): stocks, never atmospheric removals
// ---------------------------------------------------------------------------------------------------------------

export const POOL_LABEL: Record<Exclude<CarbonPool, 'none'>, string> = {
  caco3: 'CaCO₃ (shell or mineral)',
  organic: 'Organic carbon (biomass, tissue, detritus)',
  captured: 'Captured CO₂ gas (engineered storage)',
  atmosphere: 'CO₂ gas added by a process (e.g. bubbling; not the air–sea exchange)',
};

export interface StoredCarbonRow {
  pool: Exclude<CarbonPool, 'none'>;
  label: string;
  /** carbon moved from the water into the pool (+) or from the pool into the water (−), mol C m⁻² */
  molC: number;
  units: CarbonUnits;
  /** whole box, mol C */
  boxMol: number;
  processes: string[];
}

export function storedCarbon(r: BoxResult): StoredCarbonRow[] {
  const byPool = new Map<Exclude<CarbonPool, 'none'>, { molC: number; processes: string[] }>();
  const cfgProcs = r.config.processes ?? [];
  r.processes.forEach((p, i) => {
    const def = getProcess(p.processId);
    if (def.carbonPool === 'none') return;
    const v = def.vector(cfgProcs[i]?.params);
    const dC = -v.dic * p.realized; // pool change = −ΔDIC × extent
    if (v.dic === 0) return;
    const e = byPool.get(def.carbonPool) ?? { molC: 0, processes: [] };
    e.molC += dC;
    e.processes.push(p.label);
    byPool.set(def.carbonPool, e);
  });
  return [...byPool.entries()].map(([pool, e]) => ({
    pool,
    label: POOL_LABEL[pool],
    molC: e.molC,
    units: carbonUnits(e.molC),
    boxMol: e.molC * r.area,
    processes: e.processes,
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// Closure
// ---------------------------------------------------------------------------------------------------------------

export interface ClosureRow {
  run: 'run' | 'counterfactual';
  quantity: 'carbon' | 'alkalinity';
  residual: number;
  relative: number;
  terms: Record<string, number>;
}

export function closureRows(r: BoxResult): ClosureRow[] {
  const rows: ClosureRow[] = [];
  for (const run of ['run', 'counterfactual'] as const) {
    for (const quantity of ['carbon', 'alkalinity'] as const) {
      const c = r.closure[run][quantity];
      rows.push({ run, quantity, residual: c.residual, relative: c.relative, terms: { ...c.terms } });
    }
  }
  return rows;
}

/**
 * Bookkeeping closure. The model integrates every source term alongside the state, so explicit Runge–Kutta steps
 * close these budgets to round-off for any right-hand side: they confirm the bookkeeping, not the physics (a wrong
 * sign or unit in a flux would still close). See caco3Check for a check that can fail.
 */
export interface ClosureSummary {
  rows: ClosureRow[];
  /** largest relative residual of the four budgets */
  maxRelative: number;
  /**
   * |exported − (downstream committed realised + unrealised)|, mol m⁻² (null without a receiving water). Zero by
   * algebra (the partition sums the same increments); kept for compatibility, not displayed.
   */
  downstreamResidual: number | null;
}

export function closureSummary(r: BoxResult): ClosureSummary {
  const rows = closureRows(r);
  const maxRelative = Math.max(...rows.map((x) => x.relative));
  const d = r.totals.downstream;
  const downstreamResidual = d
    ? Math.abs(r.totals.exportedPotential.attributable - (d.committedRealized + d.committedUnrealized))
    : null;
  return { rows, maxRelative, downstreamResidual };
}

// ---------------------------------------------------------------------------------------------------------------
// Constant-set changes during a run
//
// The engine's automatic options (e.g. seacarb's default k1k2 = "x", kf = "x") pick a formulation from T and S, so
// the constants can switch during a run with a temperature or salinity cycle. Switches are detected with the
// engine's resolveOptions() (which formulation is evaluated at each output) and explained with the engine's own
// state notes; K1/K2 validity-range messages (constants extrapolated for part of the run) are tracked from the
// engine's warnings.
// ---------------------------------------------------------------------------------------------------------------

/** Engine warnings about the carbonic-acid constants (K1, K2). */
export function isK1K2Message(message: string): boolean {
  return /\bK1\b|\bK2\b|K1K2|k1k2/i.test(message);
}

/** Engine notes about the HF constant (KF). */
export function isKFMessage(message: string): boolean {
  return /\bKF\b/.test(message);
}

/** Validity-range message (the constants are extrapolated), as opposed to a change of formulation. */
export function isValidityMessage(message: string): boolean {
  return /outside the published range/i.test(message);
}

/** Message with every number replaced by "#", so the same status at different T or S compares equal. */
export function normalizeMessage(message: string): string {
  return message.replace(/[−-]?\d+(?:[.,]\d+)?(?:e[−-]?\d+)?/gi, '#').replace(/\s+/g, ' ').trim();
}

export interface K1K2Segment {
  start: number;
  end: number;
  /** K1/K2 messages in force (as reported at the segment's first output) */
  messages: string[];
}

export interface K1K2Report {
  segments: K1K2Segment[];
  /** the K1/K2 status differs between parts of the run */
  changed: boolean;
  /** at least one change is not just a validity-range message: the formulation itself appears to switch */
  formulationChange: boolean;
  /** the K1/K2 option selects its formulation automatically from T and S */
  automaticOption: boolean;
  /** outputs at which the engine could not be evaluated (skipped) */
  failures: number;
}

/**
 * Group consecutive output times with the same set of K1/K2 messages. `messagesAt(i)` returns the engine's state
 * warnings at output i (or null when the state could not be evaluated).
 */
export function detectK1K2Changes(
  times: number[],
  messagesAt: (i: number) => string[] | null,
  automaticOption: boolean,
): K1K2Report {
  const segments: K1K2Segment[] = [];
  const signatures: Set<string>[] = [];
  let failures = 0;
  let current: { key: string; sig: Set<string>; seg: K1K2Segment } | null = null;
  for (let i = 0; i < times.length; i++) {
    const msgs = messagesAt(i);
    if (msgs === null) {
      failures++;
      if (current) current.seg.end = times[i];
      continue;
    }
    const k = msgs.filter(isK1K2Message);
    const sig = new Set(k.map(normalizeMessage));
    const key = [...sig].sort().join('\n');
    if (current && current.key === key) {
      current.seg.end = times[i];
    } else {
      const seg: K1K2Segment = { start: times[i], end: times[i], messages: k };
      segments.push(seg);
      signatures.push(sig);
      current = { key, sig, seg };
    }
  }
  let formulationChange = false;
  for (let s = 1; s < signatures.length; s++) {
    const a = signatures[s - 1];
    const b = signatures[s];
    for (const m of [...a, ...b]) {
      if (a.has(m) !== b.has(m) && !isValidityMessage(m)) formulationChange = true;
    }
  }
  return { segments, changed: segments.length > 1, formulationChange, automaticOption, failures };
}

/** Engine validity warnings at each output time (conditions of the counterfactual water; cached by T, S, P). */
export function engineValidityAt(states: WaterState[], options: EngineOptions): (i: number) => string[] | null {
  const cache = new Map<string, string[] | null>();
  return (i: number) => {
    const w = states[i];
    const key = `${w.temperature}|${w.salinity}|${w.pressure}`;
    if (cache.has(key)) return cache.get(key)!;
    let out: string[] | null;
    try {
      out = validityWarnings({ temperature: w.temperature, salinity: w.salinity, pressure: w.pressure }, options);
    } catch {
      out = null;
    }
    cache.set(key, out);
    return out;
  };
}

const OPTION_KEYS = ['k1k2', 'kso4', 'kf', 'totalBoron', 'pHScale'] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

export interface ConstantSegment {
  start: number;
  end: number;
  /** the formulations the engine evaluates in this part of the run (engine resolveOptions) */
  resolved: EngineOptions;
  /** the engine's state notes about K1, K2 and KF at the segment's first output */
  notes: string[];
}

export interface ConstantReport {
  segments: ConstantSegment[];
  /** option keys whose formulation switches during the run */
  switched: OptionKey[];
  /** the chosen options include an automatic (T- and S-dependent) choice */
  automatic: boolean;
  /** K1/K2 validity-range messages appear or disappear during the run (from the engine's warnings) */
  validity: K1K2Report;
  /** outputs at which resolveOptions failed (skipped) */
  failures: number;
}

/**
 * Which formulations the engine evaluates over the run (from the counterfactual water's T, S, P at each output),
 * with the engine's notes at the start of each segment and the K1/K2 validity messages over the run.
 */
export function constantReport(times: number[], states: WaterState[], options: EngineOptions): ConstantReport {
  const segments: ConstantSegment[] = [];
  const firstIndex: number[] = [];
  let failures = 0;
  let lastKey = '';
  for (let i = 0; i < times.length; i++) {
    const w = states[i];
    let resolved: EngineOptions;
    try {
      resolved = resolveOptions({ temperature: w.temperature, salinity: w.salinity, pressure: w.pressure }, options);
    } catch {
      failures++;
      continue;
    }
    const key = OPTION_KEYS.map((k) => resolved[k]).join('|');
    const cur = segments[segments.length - 1];
    if (cur && key === lastKey) {
      cur.end = times[i];
    } else {
      segments.push({ start: times[i], end: times[i], resolved, notes: [] });
      firstIndex.push(i);
    }
    lastKey = key;
  }
  const switched = new Set<OptionKey>();
  for (let s = 1; s < segments.length; s++) {
    for (const k of OPTION_KEYS) if (segments[s].resolved[k] !== segments[s - 1].resolved[k]) switched.add(k);
  }
  segments.forEach((seg, s) => {
    try {
      seg.notes = chemistry(states[firstIndex[s]], options).warnings.filter((m) => isK1K2Message(m) || isKFMessage(m));
    } catch {
      seg.notes = [];
    }
  });
  const automatic = OPTION_KEYS.some((k) => /auto/i.test(String(options[k])));
  const validityMessages = engineValidityAt(states, options);
  const validity = detectK1K2Changes(
    times,
    (i) => {
      const m = validityMessages(i);
      return m === null ? null : m.filter(isValidityMessage);
    },
    automatic,
  );
  return { segments, switched: OPTION_KEYS.filter((k) => switched.has(k)), automatic, validity, failures };
}

// ---------------------------------------------------------------------------------------------------------------
// Everything for one run
// ---------------------------------------------------------------------------------------------------------------

export interface RunKpis {
  tauEq: TauSummary;
  residenceTime: number;
  /** local / (local + exported) at the end: the split of the exchange that has left the box's pending state */
  resolvedSplit: FractionSummary;
  /** local / committed at the end */
  realizedOfCommitted: FractionSummary;
  /** τ_res/(τ_res + τ̄_eq), 1 for a closed box, 0 without air–sea CO₂ exchange: assumes a background at air equilibrium */
  linearExpectation: number;
  /** ψ_in/ψ_eq-type factor of the background water at t = 0 (see basisFactor); NaN when undefined */
  basisFactor: number;
  /** basisFactor·τ_res/(τ_res + τ̄_eq): the linear expectation for the background water as it is (same as linearExpectation when closed) */
  linearExpectationInSitu: number;
  totals: {
    local: number;
    exported: number;
    inBox: number;
    committed: number;
    downstreamRealizedByEnd: number | null;
    downstreamCommittedRealized: number | null;
    downstreamUnrealized: number | null;
  };
  /** ψ of the box water in situ (engine buffers at the actual state) */
  psi: { runStart: number; twinStart: number; twinEnd: number };
  /**
   * ψ of the counterfactual water brought to equilibrium with the air (DIC_eq at its TA, T, S): the ψ that applies
   * to atmospheric accounting (synthesis B4: "at (TA, pCO₂,atm, T_eq, S)"), at the start and the end of the run
   */
  psiEquilibrium: { start: number; end: number };
  /** −committed ÷ net CaCO₃ precipitated, when CaCO₃ precipitation/dissolution are the only processes */
  committedPerCaCO3: number | null;
  /** consistency check that can fail: committed per mol CaCO₃ against ψ at air equilibrium over the run (null unless CaCO₃ alone) */
  caco3Check: CaCO3Check | null;
  /** largest |pCO₂,run − pCO₂,twin| / pCO₂,twin over the run: how far the anomaly is from the linear regime */
  maxPCO2Departure: number;
}

/**
 * For CaCO₃ alone the committed exchange per mol is ψ at air equilibrium, up to the finite-step and temperature
 * effects of a few percent (synthesis A2, B4). A sign or unit error in the export or the air–sea flux breaks it.
 */
export interface CaCO3Check {
  committedPerCaCO3: number;
  /** lowest and highest ψ of the twin water brought to air equilibrium, over the run (start, end, temperature extremes, ~24 times) */
  psiRange: [number, number];
  /** relative distance of committedPerCaCO3 outside psiRange (0 inside) */
  deviation: number;
  /** deviation > CACO3_CHECK_TOLERANCE */
  flagged: boolean;
}

/** Relative tolerance of the CaCO₃ consistency check. */
export const CACO3_CHECK_TOLERANCE = 0.05;

/** ψ at air equilibrium of the twin water at the start, the end, its temperature extremes and ~24 evenly spaced outputs. */
export function psiEquilibriumRange(r: BoxResult): [number, number] {
  const n = r.times.length;
  const idx = new Set<number>([0, n - 1]);
  const T = r.environment.temperature;
  let iMin = 0;
  let iMax = 0;
  for (let i = 1; i < n; i++) {
    if (T[i] < T[iMin]) iMin = i;
    if (T[i] > T[iMax]) iMax = i;
  }
  idx.add(iMin).add(iMax);
  const every = Math.max(1, Math.floor(n / 24));
  for (let i = 0; i < n; i += every) idx.add(i);
  let lo = Infinity;
  let hi = -Infinity;
  for (const i of idx) {
    const psi = psiAtEquilibrium(r.counterfactual.states[i], { xCO2: r.environment.xCO2[i], pressureAtm: r.environment.pressureAtm[i] }, r.config.options);
    if (!Number.isFinite(psi)) continue;
    lo = Math.min(lo, psi);
    hi = Math.max(hi, psi);
  }
  return lo <= hi ? [lo, hi] : [Number.NaN, Number.NaN];
}

export function caco3Check(r: BoxResult, perCaCO3: number | null): CaCO3Check | null {
  if (perCaCO3 === null || !Number.isFinite(perCaCO3)) return null;
  const [lo, hi] = psiEquilibriumRange(r);
  if (!Number.isFinite(lo)) return null;
  const deviation = perCaCO3 < lo ? (lo - perCaCO3) / lo : perCaCO3 > hi ? (perCaCO3 - hi) / hi : 0;
  return { committedPerCaCO3: perCaCO3, psiRange: [lo, hi], deviation, flagged: deviation > CACO3_CHECK_TOLERANCE };
}

/** ψ of a water brought to equilibrium with the given air at constant TA, T and S (engine), or NaN. */
export function psiAtEquilibrium(w: WaterState, air: { xCO2: number; pressureAtm: number }, options: EngineOptions): number {
  try {
    return chemistry({ ...w, dic: equilibriumDIC(w, air, options) }, options).buffers.psi;
  } catch {
    return Number.NaN;
  }
}

/** −committed / net CaCO₃ when only CaCO₃ precipitation and dissolution act (else null). */
export function committedPerCaCO3(r: BoxResult, committed: number): number | null {
  const ids = r.processes.map((p) => p.processId);
  if (ids.length === 0 || !ids.every((id) => id === 'caco3_precipitation' || id === 'caco3_dissolution')) return null;
  const net = r.processes.reduce((s, p) => s + (p.processId === 'caco3_precipitation' ? p.realized : -p.realized), 0);
  if (!(Math.abs(net) > 1e-15)) return null;
  return -committed / net;
}

export interface RunAnalysis {
  ledger: LedgerSeries;
  /** pCO₂ of water in equilibrium with the air at each output (fCO₂,air / fugacity factor), µatm */
  airPCO2: number[];
  /** local / (local + exported) over time */
  splitSeries: number[];
  /** local / committed over time */
  realizedSeries: number[];
  kpis: RunKpis;
  horizons: HorizonRow[];
  stored: StoredCarbonRow[];
  closure: ClosureSummary;
  constants: ConstantReport;
}

export function analyzeRun(r: BoxResult): RunAnalysis {
  const options = r.config.options;
  const ledger = ledgerSeries(r);
  const n = r.times.length;
  const last = n - 1;
  const cfStates = r.counterfactual.states;
  const airPCO2 = r.times.map((_t, i) => {
    try {
      return airCO2({ xCO2: r.environment.xCO2[i], pressureAtm: r.environment.pressureAtm[i] }, cfStates[i], options).pCO2Equilibrium;
    } catch {
      return Number.NaN;
    }
  });
  const fraction = (f: FractionSummary) => (f.value === null || f.mixedSigns ? Number.NaN : f.value);
  const splitSeries = ledger.local.map((l, i) => fraction(shareOf(l, [ledger.exported[i]])));
  const realizedSeries = ledger.local.map((l, i) => fraction(shareOf(l, [ledger.exported[i], ledger.inBox[i]])));
  const tau = tauSummary(r);
  const tres = r.config.residenceTime;
  const d = r.totals.downstream;
  const linear = linearRealizedFraction(tres, tau.mean);
  const basis = basisFactor(r);
  const perCaCO3 = committedPerCaCO3(r, ledger.committed[last]);
  const kpis: RunKpis = {
    tauEq: tau,
    residenceTime: tres,
    resolvedSplit: shareOf(ledger.local[last], [ledger.exported[last]]),
    realizedOfCommitted: shareOf(ledger.local[last], [ledger.exported[last], ledger.inBox[last]]),
    linearExpectation: linear,
    basisFactor: basis,
    linearExpectationInSitu: Number.isFinite(tres) && linear > 0 ? basis * linear : linear,
    totals: {
      local: ledger.local[last],
      exported: ledger.exported[last],
      inBox: ledger.inBox[last],
      committed: ledger.committed[last],
      downstreamRealizedByEnd: d ? d.realizedByEnd : null,
      downstreamCommittedRealized: d ? d.committedRealized : null,
      downstreamUnrealized: d ? d.committedUnrealized : null,
    },
    psi: { runStart: r.run.psi[0], twinStart: r.counterfactual.psi[0], twinEnd: r.counterfactual.psi[last] },
    psiEquilibrium: {
      start: psiAtEquilibrium(cfStates[0], { xCO2: r.environment.xCO2[0], pressureAtm: r.environment.pressureAtm[0] }, options),
      end: psiAtEquilibrium(cfStates[last], { xCO2: r.environment.xCO2[last], pressureAtm: r.environment.pressureAtm[last] }, options),
    },
    committedPerCaCO3: perCaCO3,
    caco3Check: caco3Check(r, perCaCO3),
    maxPCO2Departure: r.run.pCO2.reduce((m, p, i) => {
      const d = Math.abs(p - r.counterfactual.pCO2[i]) / r.counterfactual.pCO2[i];
      return Number.isFinite(d) && d > m ? d : m;
    }, 0),
  };
  return {
    ledger,
    airPCO2,
    splitSeries,
    realizedSeries,
    kpis,
    horizons: horizonRows(r.times, ledger),
    stored: storedCarbon(r),
    closure: closureSummary(r),
    constants: constantReport(r.times, cfStates, options),
  };
}
