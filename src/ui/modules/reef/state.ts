/**
 * Reef model tab (Module 4 UI): the tab's state and its pure logic. No React, no DOM.
 *
 * The state holds only what the user chose: a preset (src/models/reef/presets.ts), the mode, the switches, the
 * parameter edits relative to that preset, the named fixed-ψ override, the box area fraction and the Monte Carlo
 * settings. `buildScenario` turns it into the ReefScenario that the science core runs; nothing here computes a result.
 *
 * Persistence: localStorage 'wcs.reef.v1' and a JSON scenario file. JSON has no Infinity (a closed box has
 * τ_res = ∞), so numbers are encoded: ±Infinity → "Infinity" / "-Infinity". Everything read back is validated
 * (unknown ids, invalid distributions, distributions reaching outside a parameter's limits and out-of-range values are
 * dropped with a warning).
 */
import {
  ALLOMETRIES,
  PSI_OVERRIDES,
  REEF_PRESET_IDS,
  getParam,
  medianOf,
  quantileOf,
  reefPresets,
  samplingProblems,
  validateDist,
  withOverrides,
  type Dist,
  type ReefMode,
  type ReefParam,
  type ReefScenario,
  type ReefSwitches,
} from '../../../models/reef';
import { GAS_TRANSFER_METHODS, type GasTransferMethod } from '../../../processes';
import { isRecord } from '../../lib/storage';

export const STORAGE_KEY = 'wcs.reef.v1';
export const FILE_FORMAT = 'wcs.reef.scenario';
export const FILE_VERSION = 1;

export type PsiOverrideId = 'none' | 'fodrie' | 'pernet';
export type UnitId = 'mol' | 'gC' | 'tCO2';
export type BasisId = 'footprint' | 'structure';

/** One parameter edit relative to the preset: a new deterministic value and/or a new Monte Carlo distribution. */
export interface ParamEdit {
  value?: number;
  dist?: Dist;
}

export interface ReefUiState {
  presetId: string;
  mode: ReefMode;
  switches: ReefSwitches;
  edits: Record<string, ParamEdit>;
  psiOverride: PsiOverrideId;
  /** reef footprint ÷ receiving-box area for L2 and the box-model run; null = the preset's value */
  boxAreaFraction: number | null;
  mc: { draws: number; seed: number };
  display: { unit: UnitId; basis: BasisId };
}

/** Parameters for which ∞ is a meaningful value (closed box, no subduction, unbounded horizon). */
export const INFINITE_OK: ReadonlySet<string> = new Set(['tau_res', 't_surface', 'horizon']);

export const MC_DRAWS_MIN = 10;
export const MC_DRAWS_MAX = 50000;
export const SEED_MAX = Number.MAX_SAFE_INTEGER;

// ---------------------------------------------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------------------------------------------

let presetCache: Map<string, ReefScenario> | null = null;

/** Every preset, built once (never mutated here: scenarios are rebuilt from them with copies). */
export function presetList(): ReefScenario[] {
  if (!presetCache) presetCache = new Map(reefPresets().map((s) => [s.id, s]));
  return [...presetCache.values()];
}

export function presetById(id: string): ReefScenario | undefined {
  if (!presetCache) presetList();
  return presetCache!.get(id);
}

export const DEFAULT_PRESET_ID: string = REEF_PRESET_IDS[0];

/** Synthesis section and source family of each preset (labels for the picker). */
export function presetFamily(id: string): { group: string; section: string } {
  if (id.startsWith('tomasetti2023')) return { group: 'Tomasetti et al. 2023 · Shinnecock Bay', section: 'Synthesis D1' };
  if (id.startsWith('fodrie2017')) return { group: 'Fodrie et al. 2017 · North Carolina, by setting', section: 'Synthesis D2' };
  if (id === 'team-template') return { group: 'Team-site template', section: 'Synthesis D12' };
  if (id.startsWith('chen2025')) return { group: 'Chen et al. 2025 · Bohai Bay mesocosms', section: 'Synthesis D3' };
  return { group: 'Other', section: '' };
}

/** The state of a freshly loaded preset (no edits). */
export function presetState(id: string, keep?: Pick<ReefUiState, 'mc' | 'display'>): ReefUiState {
  const p = presetById(id) ?? presetById(DEFAULT_PRESET_ID)!;
  return {
    presetId: p.id,
    mode: p.mode,
    switches: cloneSwitches(p.switches),
    edits: {},
    psiOverride: 'none',
    boxAreaFraction: null,
    mc: keep ? { ...keep.mc } : { draws: 2000, seed: 1 },
    display: keep ? { ...keep.display } : { unit: 'mol', basis: 'footprint' },
  };
}

export function defaultState(): ReefUiState {
  return presetState(DEFAULT_PRESET_ID);
}

function cloneSwitches(s: ReefSwitches): ReefSwitches {
  return { ...s, gasTransfer: s.gasTransfer.mode === 'k600' ? { mode: 'k600' } : { mode: 'wind', method: s.gasTransfer.method } };
}

/** Value of the named fixed-ψ override, or null. */
export function psiOverrideValue(id: PsiOverrideId): number | null {
  if (id === 'none') return null;
  const o = PSI_OVERRIDES.find((x) => x.id === id);
  return o ? o.value : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Building the scenario
// ---------------------------------------------------------------------------------------------------------------

export interface BuildProblem {
  id: string;
  message: string;
}

export interface BuiltScenario {
  scenario: ReefScenario;
  /** edits that could not be applied, or inconsistencies that stop the Monte Carlo */
  problems: BuildProblem[];
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function editToOverride(edit: ParamEdit): Partial<ReefParam> {
  const o: Partial<ReefParam> = {};
  if (edit.dist) o.dist = edit.dist;
  if (edit.value !== undefined) o.value = edit.value;
  return o;
}

/**
 * The scenario the science core runs: preset + mode + switches + parameter edits + box area fraction.
 *
 * An edit whose central value or Monte Carlo distribution leaves the parameter's limits [min, max] (valueProblem,
 * distBoundsProblem) is NOT applied: it is reported as a problem under the parameter, the preset's value and
 * distribution stay in use and the Monte Carlo is blocked until it is fixed. Inconsistencies that stop the sampler
 * (samplingProblems: fixed shares of a group summing to more than 1, joint empirical groups with different lengths or
 * resample n) are reported the same way.
 */
export function buildScenario(state: ReefUiState): BuiltScenario {
  const base = presetById(state.presetId) ?? presetById(DEFAULT_PRESET_ID)!;
  const problems: BuildProblem[] = [];
  let params = base.params;
  for (const [id, edit] of Object.entries(state.edits)) {
    try {
      const next = withOverrides(params, { [id]: editToOverride(edit) });
      const np = getParam(next, id);
      const presetValue = base.params.find((p) => p.id === id)?.value ?? Number.NaN;
      // the distribution first: an out-of-range central value of a MISSING parameter is usually the median of that range
      const vp = Number.isNaN(np.value) && Number.isNaN(presetValue) ? null : valueProblem(np, np.value);
      const msg = distBoundsProblem(np, np.dist) ?? (vp ? `Central value ${formatParamValue(np.value)}: ${vp}` : null);
      if (msg) problems.push({ id, message: `${np.label} (${np.symbol}): ${msg} The edit is not used; the preset’s value and distribution stay in use.` });
      else params = next;
    } catch (e) {
      problems.push({ id, message: errorMessage(e) });
    }
  }
  const box =
    state.boxAreaFraction !== null
      ? { areaFraction: state.boxAreaFraction, note: `User-set reef footprint ÷ receiving-box area (the preset's value: ${base.box.areaFraction}). ${base.box.note}` }
      : base.box;
  const scenario: ReefScenario = { ...base, mode: state.mode, switches: cloneSwitches(state.switches), params, box };
  // the sampler's own consistency checks (active parameters of this mode): shares, joint empirical groups
  for (const sp of samplingProblems(scenario)) problems.push({ id: sp.id, message: sp.message });
  return { scenario, problems };
}

// ---------------------------------------------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------------------------------------------

function sameNumber(a: number | undefined, b: number | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

export function sameDist(a: Dist, b: Dist): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function presetParam(state: ReefUiState, id: string): ReefParam | undefined {
  return presetById(state.presetId)?.params.find((p) => p.id === id);
}

/** Drop the parts of an edit that equal the preset (and the edit itself when nothing is left). */
function normalizeEdits(state: ReefUiState, id: string, edit: ParamEdit): Record<string, ParamEdit> {
  const p = presetParam(state, id);
  const next = { ...state.edits };
  if (!p) {
    delete next[id];
    return next;
  }
  const e: ParamEdit = {};
  if (edit.dist && !sameDist(edit.dist, p.dist)) e.dist = edit.dist;
  if (edit.value !== undefined && (e.dist || !sameNumber(edit.value, p.value))) e.value = edit.value;
  if (e.dist === undefined && e.value === undefined) delete next[id];
  else next[id] = e;
  return next;
}

/** Set the deterministic (central) value of a parameter. */
export function setParamValue(state: ReefUiState, id: string, value: number): ReefUiState {
  const edit = { ...(state.edits[id] ?? {}), value };
  return { ...state, edits: normalizeEdits(state, id, edit) };
}

/**
 * Set the Monte Carlo distribution of a parameter. The central value follows the conventions of the registry unless
 * the user set it: a MISSING (MA) parameter's value is the median of its range, an empirical parameter's value is the
 * mean of its values; other parameters keep their sourced value.
 */
export function setParamDist(state: ReefUiState, id: string, dist: Dist, current: ReefParam): ReefUiState {
  const prev = state.edits[id] ?? {};
  const edit: ParamEdit = { dist };
  const meanOf = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  // an empirical parameter whose value is the mean of its values follows its values (registry convention)
  const autoMean =
    current.dist.kind === 'empirical' && Math.abs(current.value - meanOf(current.dist.values)) <= 1e-12 * Math.max(1, Math.abs(current.value));
  if (dist.kind === 'empirical' && (prev.value === undefined || autoMean)) edit.value = meanOf(dist.values);
  else if (prev.value !== undefined) edit.value = prev.value;
  else if (current.status === 'MA' && dist.kind !== 'fixed' && dist.kind !== 'dirichlet' && dist.kind !== 'empirical') {
    // MISSING parameter: the central value is the median of the new range (withOverrides computes it)
  } else edit.value = current.value;
  return { ...state, edits: normalizeEdits(state, id, edit) };
}

export function resetParam(state: ReefUiState, id: string): ReefUiState {
  if (!(id in state.edits)) return state;
  const edits = { ...state.edits };
  delete edits[id];
  return { ...state, edits };
}

// ---------------------------------------------------------------------------------------------------------------
// Number text (central-value fields)
// ---------------------------------------------------------------------------------------------------------------

/** Parse a typed value; ∞ / inf / infinity are accepted only where `allowInfinite`. Returns NaN when invalid. */
export function parseParamText(text: string, allowInfinite: boolean): number {
  const s = text.trim().replace(/−/g, '-');
  if (s === '') return Number.NaN;
  const lower = s.toLowerCase();
  if (allowInfinite && (lower === '∞' || lower === 'inf' || lower === 'infinity' || lower === '+∞' || lower === '+inf')) return Infinity;
  const v = Number(s);
  return Number.isFinite(v) ? v : Number.NaN;
}

/** Text for a central-value field (7 significant digits; the stored value keeps full precision). */
export function formatParamValue(x: number): string {
  if (x === Infinity) return '∞';
  if (x === -Infinity) return '−∞';
  if (!Number.isFinite(x)) return '';
  if (x === 0) return '0';
  const a = Math.abs(x);
  const s = a >= 1e7 || a < 1e-4 ? x.toExponential(6) : String(Number(x.toPrecision(7)));
  return s.replace(/^-/, '−');
}

/** Problem with a typed central value, or null. */
export function valueProblem(p: ReefParam, v: number): string | null {
  if (Number.isNaN(v)) return INFINITE_OK.has(p.id) ? 'Enter a number (or ∞).' : 'Enter a number.';
  if (!Number.isFinite(v) && !INFINITE_OK.has(p.id)) return 'Enter a finite number.';
  if (p.min !== undefined && v < p.min) return `Must be ≥ ${formatParamValue(p.min)}.`;
  if (p.max !== undefined && v > p.max) return `Must be ≤ ${formatParamValue(p.max)}.`;
  return null;
}

/** Number of standard deviations at which an unbounded tail is cut for the bounds test (distBoundsProblem). */
export const TAIL_SDS = 4;

/**
 * Range a distribution's draws can take, used to test it against a parameter's limits: [min, max] for uniform,
 * log-uniform and triangular; [min ?? 0, max ?? 1] for beta; the smallest and largest value for empirical (also the
 * range of a mean of n of them); the truncation limits of a normal, or mean ∓ 4 SD on an untruncated side; (0,
 * exp(μ + 4σ)) for a lognormal, whose lower end 0 is approached but never reached (`loOpen`). Null for fixed (the
 * central value is tested) and Dirichlet shares (shares of 1).
 */
export function distSupport(d: Dist): { lo: number; hi: number; tail: { lo: boolean; hi: boolean }; loOpen: boolean } | null {
  switch (d.kind) {
    case 'fixed':
    case 'dirichlet':
      return null;
    case 'uniform':
    case 'loguniform':
    case 'triangular':
      return { lo: d.min, hi: d.max, tail: { lo: false, hi: false }, loOpen: false };
    case 'beta':
      return { lo: d.min ?? 0, hi: d.max ?? 1, tail: { lo: false, hi: false }, loOpen: false };
    case 'empirical': {
      let lo = Infinity;
      let hi = -Infinity;
      for (const x of d.values) {
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      return { lo, hi, tail: { lo: false, hi: false }, loOpen: false };
    }
    case 'normal': {
      let lo = d.min ?? d.mean - TAIL_SDS * d.sd;
      let hi = d.max ?? d.mean + TAIL_SDS * d.sd;
      // one-sided truncation beyond the cut tail: the draws sit at the truncation limit
      if (d.min !== undefined && d.max === undefined) hi = Math.max(hi, d.min);
      if (d.max !== undefined && d.min === undefined) lo = Math.min(lo, d.max);
      return { lo, hi, tail: { lo: d.min === undefined, hi: d.max === undefined }, loOpen: false };
    }
    case 'lognormal': {
      const s2 = Math.log(1 + (d.sd * d.sd) / (d.mean * d.mean));
      const mu = Math.log(d.mean) - 0.5 * s2;
      return { lo: 0, hi: Math.exp(mu + TAIL_SDS * Math.sqrt(s2)), tail: { lo: false, hi: true }, loOpen: true };
    }
  }
}

/**
 * Limits a Monte Carlo distribution is tested against: a parameter's [min, max], or, with `minExclusive`, values that
 * must be greater than `min` (an input such as a current speed or a depth that must be > 0).
 */
export interface DistBounds {
  min?: number;
  max?: number;
  /** the lower limit itself is not allowed: every value must be > min */
  minExclusive?: boolean;
}

/** Text of a parameter's limits: "0 to 1", "−∞ to 10", or "> 0" when the lower limit is exclusive. */
export function boundsText(p: DistBounds): string {
  if (p.minExclusive && p.min !== undefined) return `> ${formatParamValue(p.min)}${p.max === undefined ? '' : ` and ≤ ${formatParamValue(p.max)}`}`;
  return `${p.min === undefined ? '−∞' : formatParamValue(p.min)} to ${p.max === undefined ? '∞' : formatParamValue(p.max)}`;
}

/** True when a value lies inside the limits (exclusive lower limit when `minExclusive`). */
export function withinBounds(p: DistBounds, v: number): boolean {
  if (!Number.isFinite(v)) return false;
  if (p.min !== undefined && (p.minExclusive ? !(v > p.min) : v < p.min)) return false;
  return !(p.max !== undefined && v > p.max);
}

/**
 * Problem when a Monte Carlo distribution reaches outside the parameter's limits [p.min, p.max] (the range tested is
 * distSupport), or null. Without it, a range typed in % for a 0–1 fraction (uniform 0–100) would be accepted, its
 * median would become the central value of a MISSING parameter and every draw would leave the limits. With an
 * exclusive lower limit (`minExclusive`), a range that reaches the limit itself is outside too; a lognormal, which only
 * approaches 0, stays inside "> 0".
 */
export function distBoundsProblem(p: DistBounds, d: Dist): string | null {
  const s = distSupport(d);
  if (!s) return null;
  const tolLo = p.min === undefined ? 0 : 1e-12 * Math.max(1, Math.abs(p.min));
  const tolHi = p.max === undefined ? 0 : 1e-12 * Math.max(1, Math.abs(p.max));
  const belowMin = p.min !== undefined && (p.minExclusive ? s.lo < p.min || (s.lo === p.min && !s.loOpen) : s.lo < p.min - tolLo);
  const aboveMax = p.max !== undefined && s.hi > p.max + tolHi;
  if (!belowMin && !aboveMax) return null;
  const reach = `${formatParamValue(s.lo)} to ${formatParamValue(s.hi)}`;
  const notes: string[] = [];
  if (d.kind === 'lognormal') notes.push(`A lognormal reaches from 0 up to (tested at) exp(μ + ${TAIL_SDS}σ): use a bounded distribution.`);
  else if (d.kind === 'normal' && ((belowMin && s.tail.lo) || (aboveMax && s.tail.hi))) {
    notes.push(`An untruncated normal is tested at mean ± ${TAIL_SDS} SD: truncate it ${p.minExclusive && belowMin ? `above ${formatParamValue(p.min!)}` : 'at the limits'}.`);
  } else if (p.minExclusive && belowMin && s.lo === p.min) notes.push(`The range must start above ${formatParamValue(p.min!)}, not at it.`);
  if (aboveMax && p.min === 0 && p.max === 1) notes.push('Fractions are entered from 0 to 1, not in %.');
  return `The distribution reaches ${reach}, outside this parameter’s limits (${boundsText(p)}).${notes.length ? ` ${notes.join(' ')}` : ''}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Distribution text and forms
// ---------------------------------------------------------------------------------------------------------------

const f = (x: number | undefined) => (x === undefined ? '' : formatParamValue(x));

export const DIST_LABEL: Record<Dist['kind'], string> = {
  fixed: 'Fixed (central value)',
  uniform: 'Uniform',
  loguniform: 'Log-uniform',
  normal: 'Normal (optionally truncated)',
  lognormal: 'Lognormal (arithmetic mean, SD)',
  triangular: 'Triangular',
  beta: 'Beta on [min, max]',
  empirical: 'Empirical (bootstrap of listed values)',
  dirichlet: 'Dirichlet share of a group',
};

/** One-line summary of a distribution. */
export function distSummary(d: Dist): string {
  switch (d.kind) {
    case 'fixed':
      return 'fixed';
    case 'uniform':
      return `uniform ${f(d.min)} – ${f(d.max)}`;
    case 'loguniform':
      return `log-uniform ${f(d.min)} – ${f(d.max)}`;
    case 'normal': {
      const t = d.min !== undefined || d.max !== undefined ? ` on [${d.min === undefined ? '−∞' : f(d.min)}, ${d.max === undefined ? '∞' : f(d.max)}]` : '';
      return `normal μ ${f(d.mean)}, σ ${f(d.sd)}${t}`;
    }
    case 'lognormal':
      return `lognormal mean ${f(d.mean)}, SD ${f(d.sd)}`;
    case 'triangular':
      return `triangular ${f(d.min)} / ${f(d.mode)} / ${f(d.max)}`;
    case 'beta':
      return `beta(${f(d.alpha)}, ${f(d.beta)}) on [${f(d.min ?? 0)}, ${f(d.max ?? 1)}]`;
    case 'empirical':
      return `empirical, ${d.values.length} values${d.group ? ` (joint group “${d.group}”)` : ''}${d.resample && d.resample > 1 ? `, mean of ${d.resample}` : ''}`;
    case 'dirichlet':
      return `Dirichlet share, weight ${f(d.weight)} (group “${d.group}”)`;
  }
}

/** 2.5th, 50th and 97.5th percentiles of a parameter's marginal distribution (science core quantile function). */
export function paramRange(p: ReefParam, params: readonly ReefParam[]): { lo: number; mid: number; hi: number } | null {
  if (p.dist.kind === 'fixed') return null;
  try {
    return { lo: quantileOf(p, 0.025, params), mid: medianOf(p, params), hi: quantileOf(p, 0.975, params) };
  } catch {
    return null;
  }
}

/**
 * True when a central value lies outside the support of its own distribution (e.g. 5 with uniform 0–1): the
 * deterministic run and the Monte Carlo would then describe different inputs. Empirical and Dirichlet are skipped
 * (their central values follow other conventions).
 */
export function valueOutsideSupport(p: ReefParam, params: readonly ReefParam[]): boolean {
  if (!Number.isFinite(p.value) || p.dist.kind === 'fixed' || p.dist.kind === 'empirical' || p.dist.kind === 'dirichlet') return false;
  try {
    const lo = quantileOf(p, 0, params);
    const hi = quantileOf(p, 1, params);
    const tol = 1e-9 * Math.max(1, Math.abs(p.value));
    return (Number.isFinite(lo) && p.value < lo - tol) || (Number.isFinite(hi) && p.value > hi + tol);
  } catch {
    return false;
  }
}

/** Text form of a distribution (fields kept as typed). */
export interface DistForm {
  kind: Dist['kind'];
  a: string; // min | mean | alpha
  b: string; // max | sd | beta
  c: string; // mode (triangular) | truncation min (normal) | range min (beta)
  d: string; // truncation max (normal) | range max (beta)
  values: string; // empirical
  resample: string; // empirical
  weight: string; // dirichlet
  group: string; // empirical / dirichlet (kept from the original)
}

const EMPTY_FORM: DistForm = { kind: 'fixed', a: '', b: '', c: '', d: '', values: '', resample: '', weight: '', group: '' };

/** Full-precision text (shortest round-trip form) so an untouched field never changes the distribution. */
const full = (x: number | undefined) => (x === undefined ? '' : String(x).replace(/^-/, '−'));

export function distToForm(d: Dist): DistForm {
  switch (d.kind) {
    case 'fixed':
      return { ...EMPTY_FORM, kind: 'fixed' };
    case 'uniform':
    case 'loguniform':
      return { ...EMPTY_FORM, kind: d.kind, a: full(d.min), b: full(d.max) };
    case 'normal':
      return { ...EMPTY_FORM, kind: 'normal', a: full(d.mean), b: full(d.sd), c: full(d.min), d: full(d.max) };
    case 'lognormal':
      return { ...EMPTY_FORM, kind: 'lognormal', a: full(d.mean), b: full(d.sd) };
    case 'triangular':
      return { ...EMPTY_FORM, kind: 'triangular', a: full(d.min), b: full(d.max), c: full(d.mode) };
    case 'beta':
      return { ...EMPTY_FORM, kind: 'beta', a: full(d.alpha), b: full(d.beta), c: full(d.min ?? 0), d: full(d.max ?? 1) };
    case 'empirical':
      return { ...EMPTY_FORM, kind: 'empirical', values: d.values.map(full).join(', '), resample: String(d.resample ?? 1), group: d.group ?? '' };
    case 'dirichlet':
      return { ...EMPTY_FORM, kind: 'dirichlet', weight: full(d.weight), group: d.group };
  }
}

/** Field names and labels used by each kind (for the editor). */
export const FORM_FIELDS: Record<Dist['kind'], { key: 'a' | 'b' | 'c' | 'd'; label: string; optional?: boolean }[]> = {
  fixed: [],
  uniform: [
    { key: 'a', label: 'Minimum' },
    { key: 'b', label: 'Maximum' },
  ],
  loguniform: [
    { key: 'a', label: 'Minimum (> 0)' },
    { key: 'b', label: 'Maximum' },
  ],
  normal: [
    { key: 'a', label: 'Mean μ' },
    { key: 'b', label: 'SD σ' },
    { key: 'c', label: 'Truncate below', optional: true },
    { key: 'd', label: 'Truncate above', optional: true },
  ],
  lognormal: [
    { key: 'a', label: 'Mean (arithmetic)' },
    { key: 'b', label: 'SD (arithmetic)' },
  ],
  triangular: [
    { key: 'a', label: 'Minimum' },
    { key: 'c', label: 'Mode' },
    { key: 'b', label: 'Maximum' },
  ],
  beta: [
    { key: 'a', label: 'α' },
    { key: 'b', label: 'β' },
    { key: 'c', label: 'Range minimum' },
    { key: 'd', label: 'Range maximum' },
  ],
  empirical: [],
  dirichlet: [],
};

/**
 * True when a list looks like it uses decimal commas: a comma between two digits ("0,6") in a list that also uses
 * another separator (semicolon, space, tab or new line), e.g. "0,6; 0,7" or a pasted spreadsheet column "0,6\n0,7".
 * Read with commas as separators, such a list would silently become [0, 6, 0, 7]. "1,2,3" (commas only) is a list.
 */
export function decimalCommaSuspect(text: string): boolean {
  const t = text.trim();
  return /\d,\d/.test(t) && /[;\s]/.test(t);
}

/**
 * Parse a list of numbers separated by commas, semicolons, spaces or new lines (a point is the decimal mark). Null when
 * a token is not a finite number, or when the list looks like it uses decimal commas (decimalCommaSuspect).
 */
export function parseNumberList(text: string): number[] | null {
  const t = text.replace(/−/g, '-').trim();
  if (decimalCommaSuspect(t)) return null;
  const parts = t.split(/[\s,;]+/).filter((x) => x !== '');
  if (parts.length === 0) return null;
  const xs = parts.map(Number);
  return xs.every(Number.isFinite) ? xs : null;
}

/**
 * Turn a distribution form into a validated Dist, or an error message. With `bounds` (the parameter's limits), a
 * distribution that reaches outside them is rejected too (distBoundsProblem).
 */
export function formToDist(form: DistForm, name = 'parameter', bounds?: DistBounds): { dist: Dist; error: null } | { dist: null; error: string } {
  const num = (s: string, label: string, optional = false): number | undefined | string => {
    const t = s.trim();
    if (t === '') return optional ? undefined : `${label}: enter a number.`;
    const v = parseParamText(t, false);
    return Number.isFinite(v) ? v : `${label}: "${t}" is not a finite number.`;
  };
  let d: Dist;
  try {
    const fields = FORM_FIELDS[form.kind];
    const vals: Partial<Record<'a' | 'b' | 'c' | 'd', number>> = {};
    for (const fld of fields) {
      const r = num(form[fld.key], fld.label, fld.optional);
      if (typeof r === 'string') return { dist: null, error: r };
      if (r !== undefined) vals[fld.key] = r;
    }
    switch (form.kind) {
      case 'fixed':
        d = { kind: 'fixed' };
        break;
      case 'uniform':
      case 'loguniform':
        d = { kind: form.kind, min: vals.a!, max: vals.b! };
        break;
      case 'normal':
        d = { kind: 'normal', mean: vals.a!, sd: vals.b!, ...(vals.c !== undefined ? { min: vals.c } : {}), ...(vals.d !== undefined ? { max: vals.d } : {}) };
        break;
      case 'lognormal':
        d = { kind: 'lognormal', mean: vals.a!, sd: vals.b! };
        break;
      case 'triangular':
        d = { kind: 'triangular', min: vals.a!, mode: vals.c!, max: vals.b! };
        break;
      case 'beta':
        d = { kind: 'beta', alpha: vals.a!, beta: vals.b!, min: vals.c!, max: vals.d! };
        break;
      case 'empirical': {
        const xs = parseNumberList(form.values);
        if (!xs) {
          return {
            dist: null,
            error: decimalCommaSuspect(form.values)
              ? 'Values: a comma between digits (e.g. "0,6") next to other separators looks like a decimal comma. Use a point as the decimal mark (0.6) and separate the values with commas, semicolons, spaces or new lines.'
              : 'Values: enter one or more finite numbers with a point as the decimal mark (0.6, not 0,6), separated by commas, semicolons, spaces or new lines.',
          };
        }
        const n = Number(form.resample.trim() || '1');
        if (!(Number.isInteger(n) && n >= 1)) return { dist: null, error: 'Resample: enter a whole number ≥ 1.' };
        d = { kind: 'empirical', values: xs, ...(form.group ? { group: form.group } : {}), ...(n > 1 ? { resample: n } : {}) };
        break;
      }
      case 'dirichlet': {
        const w = num(form.weight, 'Weight');
        if (typeof w === 'string' || w === undefined) return { dist: null, error: typeof w === 'string' ? w : 'Weight: enter a number.' };
        if (!form.group) return { dist: null, error: 'A Dirichlet share needs its group.' };
        d = { kind: 'dirichlet', group: form.group, weight: w };
        break;
      }
    }
    validateDist(d, name);
    if (bounds) {
      const msg = distBoundsProblem(bounds, d);
      if (msg) return { dist: null, error: msg };
    }
    return { dist: d, error: null };
  } catch (e) {
    return { dist: null, error: errorMessage(e).replace(/^Parameter [^:]+: /, '') };
  }
}

/** Kinds offered for a parameter (Dirichlet members stay in their group or become fixed). */
export function kindsFor(p: ReefParam, original: ReefParam | undefined): Dist['kind'][] {
  const base = original?.dist.kind ?? p.dist.kind;
  if (base === 'dirichlet') return ['dirichlet', 'fixed'];
  const scalar: Dist['kind'][] = ['fixed', 'uniform', 'loguniform', 'normal', 'lognormal', 'triangular', 'beta'];
  return base === 'empirical' ? [...scalar, 'empirical'] : scalar;
}

/**
 * A starting form when the user switches a parameter to another kind: prefilled from its current marginal, or ±10%
 * around its central value when it is fixed. A fixed parameter without a central value starts from the original's
 * range (never from a range around 0). The seeded range stays inside `bounds` (default: the parameter's own limits;
 * with an exclusive lower limit it starts above it, and a seeded normal is truncated only where its 4-SD tail would
 * reach the limit).
 */
export function seedForm(kind: Dist['kind'], p: ReefParam, params: readonly ReefParam[], original: ReefParam | undefined, bounds: DistBounds = p): DistForm {
  if (kind === p.dist.kind) return distToForm(p.dist);
  if (kind === original?.dist.kind) return distToForm(original.dist);
  const basis = p.dist.kind === 'fixed' && !Number.isFinite(p.value) && original && original.dist.kind !== 'fixed' ? original : p;
  const r = paramRange(basis, params);
  const mid = r && Number.isFinite(r.mid) ? r.mid : Number.isFinite(basis.value) ? basis.value : 0;
  let lo = r && Number.isFinite(r.lo) ? r.lo : mid;
  let hi = r && Number.isFinite(r.hi) ? r.hi : mid;
  if (!(hi > lo)) {
    // a fixed or degenerate parameter: start from ±10% (or ±1) around the central value
    const spread = Math.abs(mid) * 0.1 || 1;
    lo = mid - spread;
    hi = mid + spread;
  }
  const { min, max, minExclusive } = bounds;
  if (min !== undefined && (minExclusive ? !(lo > min) : lo < min)) lo = minExclusive ? min + (hi > min ? (hi - min) / 100 : 1) : min;
  if (max !== undefined && hi > max) hi = max;
  if (!(hi > lo)) hi = lo + 1;
  const sd = Math.abs(hi - lo) / 3.92 || Math.abs(mid) * 0.1 || 1;
  const n = (x: number) => (Number.isFinite(x) ? full(Number(x.toPrecision(6))) : '');
  // truncation below for a seeded normal: at an inclusive limit; above an exclusive one only where the tail reaches it
  const normalLo = (): string => {
    if (min === undefined) return '';
    if (!minExclusive) return n(min);
    return parseParamText(n(mid), false) - TAIL_SDS * parseParamText(n(sd), false) > min ? '' : n(lo);
  };
  switch (kind) {
    case 'fixed':
      return { ...EMPTY_FORM, kind };
    case 'uniform':
      return { ...EMPTY_FORM, kind, a: n(lo), b: n(hi) };
    case 'loguniform':
      return { ...EMPTY_FORM, kind, a: n(lo > 0 ? lo : hi > 0 ? hi / 100 : 1e-3), b: n(hi > 0 ? hi : 1) };
    case 'normal':
      return { ...EMPTY_FORM, kind, a: n(mid), b: n(sd), c: normalLo(), d: max !== undefined ? n(max) : '' };
    case 'lognormal':
      return { ...EMPTY_FORM, kind, a: n(mid > 0 ? mid : hi > 0 ? hi / 2 : 1), b: n(sd) };
    case 'triangular':
      return { ...EMPTY_FORM, kind, a: n(lo), c: n(Math.min(hi, Math.max(lo, mid))), b: n(hi) };
    case 'beta':
      return { ...EMPTY_FORM, kind, a: '2', b: '2', c: n(lo), d: n(hi) };
    case 'empirical':
      return {
        ...EMPTY_FORM,
        kind,
        values: original?.dist.kind === 'empirical' ? original.dist.values.map(full).join(', ') : n(mid),
        resample: '1',
        group: original?.dist.kind === 'empirical' ? (original.dist.group ?? '') : '',
      };
    case 'dirichlet':
      return original?.dist.kind === 'dirichlet' ? distToForm(original.dist) : { ...EMPTY_FORM, kind, weight: '1' };
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Encoding and validation (localStorage and scenario files)
// ---------------------------------------------------------------------------------------------------------------

export function encodeNumber(x: number): number | string {
  if (x === Infinity) return 'Infinity';
  if (x === -Infinity) return '-Infinity';
  if (Number.isNaN(x)) return 'NaN';
  return x;
}

export function decodeNumber(x: unknown): number | undefined {
  if (typeof x === 'number') return x;
  if (typeof x !== 'string') return undefined;
  const t = x.trim().toLowerCase();
  if (t === 'infinity' || t === '∞' || t === '+infinity') return Infinity;
  if (t === '-infinity' || t === '−∞' || t === '-∞') return -Infinity;
  if (t === 'nan') return Number.NaN;
  return undefined;
}

function finite(x: unknown): number | undefined {
  return typeof x === 'number' && Number.isFinite(x) ? x : undefined;
}

/** Decode and validate a distribution read from JSON (throws with a clear message). */
export function decodeDist(raw: unknown, name: string): Dist {
  if (!isRecord(raw) || typeof raw.kind !== 'string') throw new Error(`${name}: the distribution has no kind.`);
  const need = (k: string): number => {
    const v = finite(raw[k]);
    if (v === undefined) throw new Error(`${name}: "${k}" must be a finite number.`);
    return v;
  };
  const opt = (k: string): number | undefined => {
    if (raw[k] === undefined || raw[k] === null) return undefined;
    return need(k);
  };
  let d: Dist;
  switch (raw.kind) {
    case 'fixed':
      d = { kind: 'fixed' };
      break;
    case 'uniform':
    case 'loguniform':
      d = { kind: raw.kind, min: need('min'), max: need('max') };
      break;
    case 'normal': {
      const lo = opt('min');
      const hi = opt('max');
      d = { kind: 'normal', mean: need('mean'), sd: need('sd'), ...(lo !== undefined ? { min: lo } : {}), ...(hi !== undefined ? { max: hi } : {}) };
      break;
    }
    case 'lognormal':
      d = { kind: 'lognormal', mean: need('mean'), sd: need('sd') };
      break;
    case 'triangular':
      d = { kind: 'triangular', min: need('min'), mode: need('mode'), max: need('max') };
      break;
    case 'beta': {
      const lo = opt('min');
      const hi = opt('max');
      d = { kind: 'beta', alpha: need('alpha'), beta: need('beta'), ...(lo !== undefined ? { min: lo } : {}), ...(hi !== undefined ? { max: hi } : {}) };
      break;
    }
    case 'empirical': {
      if (!Array.isArray(raw.values) || raw.values.length === 0 || !raw.values.every((v) => finite(v) !== undefined)) {
        throw new Error(`${name}: empirical values must be a non-empty list of finite numbers.`);
      }
      const resample = opt('resample');
      d = {
        kind: 'empirical',
        values: raw.values as number[],
        ...(typeof raw.group === 'string' && raw.group ? { group: raw.group } : {}),
        ...(resample !== undefined ? { resample } : {}),
      };
      break;
    }
    case 'dirichlet':
      if (typeof raw.group !== 'string' || !raw.group) throw new Error(`${name}: a Dirichlet share needs a group.`);
      d = { kind: 'dirichlet', group: raw.group, weight: need('weight') };
      break;
    default:
      throw new Error(`${name}: unknown distribution "${String(raw.kind)}".`);
  }
  validateDist(d, name);
  return d;
}

const WIND_METHODS = (Object.keys(GAS_TRANSFER_METHODS) as GasTransferMethod[]).filter((m) => m !== 'fixed');

/** Wind-speed parameterisations offered for the reef box (the fixed-k option is the k₆₀₀ mode). */
export function windMethods(): GasTransferMethod[] {
  return [...WIND_METHODS];
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function sanitizeSwitches(raw: unknown, fallback: ReefSwitches, warnings: string[]): ReefSwitches {
  if (!isRecord(raw)) return cloneSwitches(fallback);
  const g = isRecord(raw.gasTransfer) ? raw.gasTransfer : {};
  let gasTransfer: ReefSwitches['gasTransfer'] = cloneSwitches(fallback).gasTransfer;
  if (g.mode === 'k600') gasTransfer = { mode: 'k600' };
  else if (g.mode === 'wind') {
    if (typeof g.method === 'string' && (WIND_METHODS as string[]).includes(g.method)) gasTransfer = { mode: 'wind', method: g.method as GasTransferMethod };
    else warnings.push(`Unknown gas-transfer parameterisation "${String(g.method)}": the preset's choice is used.`);
  }
  return {
    calcificationInput: pick(raw.calcificationInput, ['direct', 'allometry'] as const, fallback.calcificationInput),
    allometry: pick(raw.allometry, Object.keys(ALLOMETRIES) as (keyof typeof ALLOMETRIES)[], fallback.allometry),
    gasTransfer,
    cultchProvenance: pick(raw.cultchProvenance, ['imported', 'reef-formed'] as const, fallback.cultchProvenance),
    teamAlgorithm: typeof raw.teamAlgorithm === 'boolean' ? raw.teamAlgorithm : fallback.teamAlgorithm,
    teamProvenance: pick(raw.teamProvenance, ['reef-formed', 'imported', 'avoided-calcination', 'authigenic'] as const, fallback.teamProvenance),
    psiFodrie: pick(raw.psiFodrie, ['fixed', 'computed'] as const, fallback.psiFodrie),
    coreOrganicVector: pick(raw.coreOrganicVector, ['aerobic', 'carbohydrate'] as const, fallback.coreOrganicVector),
    shellToC: pick(raw.shellToC, ['fodrie', 'whole-shell', 'stoichiometric'] as const, fallback.shellToC),
  };
}

function sanitizeEdit(p: ReefParam, raw: unknown, warnings: string[]): ParamEdit | null {
  if (!isRecord(raw)) {
    warnings.push(`Edit of ${p.label} (${p.id}) is not an object: ignored.`);
    return null;
  }
  const e: ParamEdit = {};
  if (raw.value !== undefined && raw.value !== null) {
    const v = decodeNumber(raw.value);
    if (v !== undefined && Number.isNaN(v) && Number.isNaN(p.value)) {
      // not applicable in this preset (no value), as saved
    } else {
      const problem = v === undefined ? 'not a number' : valueProblem(p, v);
      if (v === undefined || problem) warnings.push(`Value of ${p.label} (${p.id}) ${v === undefined ? 'is not a number' : `rejected: ${problem}`}; the preset value is used.`);
      else e.value = v;
    }
  }
  if (raw.dist !== undefined && raw.dist !== null) {
    try {
      const d = decodeDist(raw.dist, `${p.label} (${p.id})`);
      const outside = distBoundsProblem(p, d);
      if (outside) warnings.push(`${p.label} (${p.id}): ${outside} The preset distribution is used.`);
      else e.dist = d;
    } catch (err) {
      warnings.push(`${errorMessage(err)} The preset distribution is used.`);
    }
  }
  return e.value === undefined && e.dist === undefined ? null : e;
}

/** Validate a stored or imported state. Anything invalid falls back to the preset, with a warning. */
export function sanitizeState(raw: unknown): { state: ReefUiState; warnings: string[] } {
  const warnings: string[] = [];
  if (!isRecord(raw)) return { state: defaultState(), warnings: ['No scenario found: the default preset is used.'] };
  let presetId = typeof raw.presetId === 'string' ? raw.presetId : DEFAULT_PRESET_ID;
  if (!presetById(presetId)) {
    warnings.push(`Unknown preset "${presetId}": the default preset is used.`);
    presetId = DEFAULT_PRESET_ID;
  }
  const preset = presetById(presetId)!;
  const state = presetState(presetId);
  state.mode = pick(raw.mode, ['mechanistic', 'core'] as const, preset.mode);
  state.switches = sanitizeSwitches(raw.switches, preset.switches, warnings);
  if (isRecord(raw.edits)) {
    for (const [id, e] of Object.entries(raw.edits)) {
      const p = preset.params.find((x) => x.id === id);
      if (!p) {
        warnings.push(`Unknown parameter "${id}" ignored.`);
        continue;
      }
      const edit = sanitizeEdit(p, e, warnings);
      if (edit) state.edits = normalizeEdits(state, id, edit);
    }
  }
  state.psiOverride = pick(raw.psiOverride, ['none', 'fodrie', 'pernet'] as const, 'none');
  const frac = raw.boxAreaFraction;
  if (frac !== null && frac !== undefined) {
    if (typeof frac === 'number' && frac > 0 && frac <= 1) state.boxAreaFraction = frac;
    else warnings.push('Box area fraction must lie in (0, 1]: the preset value is used.');
  }
  if (isRecord(raw.mc)) {
    const d = raw.mc.draws;
    const s = raw.mc.seed;
    if (typeof d === 'number' && Number.isInteger(d) && d >= MC_DRAWS_MIN && d <= MC_DRAWS_MAX) state.mc.draws = d;
    else if (d !== undefined) warnings.push(`Monte Carlo draws must be a whole number from ${MC_DRAWS_MIN} to ${MC_DRAWS_MAX}: 2000 is used.`);
    if (typeof s === 'number' && Number.isInteger(s) && s >= 0 && s <= SEED_MAX) state.mc.seed = s;
    else if (s !== undefined) warnings.push('The random seed must be a whole number ≥ 0: 1 is used.');
  }
  if (isRecord(raw.display)) {
    state.display = {
      unit: pick(raw.display.unit, ['mol', 'gC', 'tCO2'] as const, 'mol'),
      basis: pick(raw.display.basis, ['footprint', 'structure'] as const, 'footprint'),
    };
  }
  return { state, warnings };
}

/**
 * The stored session (localStorage) read back: the sanitised state and what the sanitiser dropped or replaced, to be
 * shown to the user. Nothing stored (null / undefined) gives no warnings (the default preset, nothing was lost).
 */
export function restoreState(raw: unknown): { state: ReefUiState; warnings: string[] } {
  const r = sanitizeState(raw);
  return { state: r.state, warnings: raw == null ? [] : r.warnings };
}

function encodeEdit(e: ParamEdit): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (e.value !== undefined) out.value = encodeNumber(e.value);
  if (e.dist) out.dist = e.dist;
  return out;
}

/** JSON-safe form of the state (localStorage). */
export function toStorable(state: ReefUiState): Record<string, unknown> {
  return {
    version: 1,
    presetId: state.presetId,
    mode: state.mode,
    switches: state.switches,
    edits: Object.fromEntries(Object.entries(state.edits).map(([id, e]) => [id, encodeEdit(e)])),
    psiOverride: state.psiOverride,
    boxAreaFraction: state.boxAreaFraction,
    mc: state.mc,
    display: state.display,
  };
}

/** Scenario file: the state plus the full resolved parameter list (documentation, and re-applied exactly on import). */
export function serializeScenarioFile(state: ReefUiState, scenario: ReefScenario, settings: unknown, savedAt = new Date(), extra?: { anomalyTools?: unknown }): string {
  const file = {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    savedAt: savedAt.toISOString(),
    note: 'Water Chemistry Simulator, Reef model tab. Atmospheric numbers: + = CO₂ removed from the atmosphere. The string "Infinity" encodes an infinite value (e.g. a closed box). The engine constants and atmosphere below are the ones active when the file was saved (for reference).',
    preset: { id: scenario.id, label: scenario.label },
    ...toStorable(state),
    parameters: scenario.params.map((p) => ({
      id: p.id,
      label: p.label,
      unit: p.unit,
      status: p.status,
      value: encodeNumber(p.value),
      dist: p.dist,
      source: p.source,
    })),
    settings,
    ...(extra?.anomalyTools !== undefined ? { anomalyTools: extra.anomalyTools } : {}),
  };
  return JSON.stringify(file, null, 2);
}

export interface ImportedFile {
  state: ReefUiState;
  warnings: string[];
  /** engine options and atmosphere saved with the file (not applied automatically) */
  settings: unknown;
  savedAt: string | null;
  /** inputs of the anomaly tools saved with the file (validated by the caller), or null */
  anomalyTools: unknown;
}

/** Read a scenario file. The full parameter list, when present, is re-applied exactly (as edits of the preset). */
export function parseScenarioFile(text: string): ImportedFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`The file is not valid JSON (${errorMessage(e)}).`);
  }
  if (!isRecord(raw)) throw new Error('The file does not contain a scenario object.');
  if (raw.format !== FILE_FORMAT) throw new Error(`Not a reef scenario file (format "${String(raw.format)}", expected "${FILE_FORMAT}").`);
  if (typeof raw.version !== 'number' || raw.version > FILE_VERSION) throw new Error(`Unsupported scenario file version ${String(raw.version)}.`);
  const pre = sanitizeState(raw);
  const warnings = [...pre.warnings];
  let state = pre.state;
  if (Array.isArray(raw.parameters)) {
    const preset = presetById(state.presetId)!;
    const seen = new Set<string>();
    for (const entry of raw.parameters) {
      if (!isRecord(entry) || typeof entry.id !== 'string') continue;
      const p = preset.params.find((x) => x.id === entry.id);
      if (!p) {
        warnings.push(`Unknown parameter "${entry.id}" in the file ignored.`);
        continue;
      }
      seen.add(p.id);
      const edit = sanitizeEdit(p, { value: entry.value, dist: entry.dist }, warnings);
      if (!edit) continue;
      state = { ...state, edits: normalizeEdits(state, p.id, { value: edit.value, dist: edit.dist }) };
    }
    const missing = preset.params.filter((p) => !seen.has(p.id));
    if (missing.length > 0) warnings.push(`${missing.length} parameter(s) not in the file keep the preset values: ${missing.map((p) => p.id).join(', ')}.`);
  }
  return { state, warnings, settings: raw.settings ?? null, savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null, anomalyTools: raw.anomalyTools ?? null };
}
