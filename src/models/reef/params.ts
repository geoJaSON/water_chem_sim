/**
 * Reef-model parameter registry (Module 4): typed parameter objects, distributions and their quantile/sampling
 * functions, and the base registry with every value and range from docs/SCIENCE_SYNTHESIS.md section C (source =
 * document key + page, as in the synthesis; [D] = derived, [F] = read from a figure, [R] = raw data archived by the
 * authors, e.g. Fodrie's Dryad workbook).
 *
 * Status: WS = well supported, SS = single study / secondary / analogue, MA = MISSING in the corpus (an explicit,
 * wide, user-set range; the deterministic value of an MA parameter is the median of that range unless a source gives
 * a value). ψ is never a parameter: it is computed from the water state in every run (synthesis B4, C7).
 */
import { FODRIE_CONSTANTS } from '../../data/fodrie2017';
import { ORGANIC_MATTER_PRESETS } from '../../processes';
import { betaQuantile, gammaQuantile, normalCdf, normalQuantile, quantileSorted } from './stats';

export type ParamStatus = 'WS' | 'SS' | 'MA';

export type ParamGroup =
  | 'site'
  | 'oysters'
  | 'metabolism'
  | 'sediment'
  | 'shell'
  | 'macroalgae'
  | 'counterfactual'
  | 'downstream';

export const PARAM_GROUPS: readonly { id: ParamGroup; label: string }[] = [
  { id: 'site', label: 'Site & water' },
  { id: 'oysters', label: 'Oysters' },
  { id: 'metabolism', label: 'Metabolism & filtration' },
  { id: 'sediment', label: 'Sediment & burial' },
  { id: 'shell', label: 'Shell & cultch' },
  { id: 'macroalgae', label: 'Macroalgae' },
  { id: 'counterfactual', label: 'Counterfactual & policy' },
  { id: 'downstream', label: 'Downstream & horizon' },
];

/**
 * Parameter distributions (all JSON-serialisable).
 *  - normal: optional truncation [min, max] (inversion on the truncated range);
 *  - lognormal: `mean` and `sd` are the arithmetic mean and SD of the variable itself;
 *  - beta: on [min, max] (default [0, 1]);
 *  - empirical: values sampled with equal probability (bootstrap). Parameters sharing `group` are drawn with a shared
 *    index (joint pairs, e.g. one Fodrie reef's B_inorg and B_org). `resample` > 1 draws that many indices and
 *    averages (bootstrap distribution of the mean of `resample` reefs);
 *  - dirichlet: one component of a Dirichlet vector; the parameters sharing `group` form the vector, each with its
 *    `weight` (concentration). Marginal of a component: Beta(w, Σw − w).
 */
export type Dist =
  | { kind: 'fixed' }
  | { kind: 'uniform'; min: number; max: number }
  | { kind: 'loguniform'; min: number; max: number }
  | { kind: 'normal'; mean: number; sd: number; min?: number; max?: number }
  | { kind: 'lognormal'; mean: number; sd: number }
  | { kind: 'triangular'; min: number; mode: number; max: number }
  | { kind: 'beta'; alpha: number; beta: number; min?: number; max?: number }
  | { kind: 'empirical'; values: number[]; group?: string; resample?: number }
  | { kind: 'dirichlet'; group: string; weight: number };

export type Direction = 'towardSink' | 'towardSource' | 'mixed';

export interface ReefParam {
  id: string;
  label: string;
  /** symbol used in docs/REEF_MODEL.md and the synthesis (e.g. "f_cf") */
  symbol: string;
  unit: string;
  group: ParamGroup;
  /** deterministic value (used by the single run; overridden per Monte Carlo draw) */
  value: number;
  dist: Dist;
  /** document key + page (synthesis section C conventions) */
  source: string;
  status: ParamStatus;
  note: string;
  /**
   * For counterfactual/policy assumptions: the documented direction in which INCREASING the parameter moves the net
   * atmospheric result of the chemistry ledger (tests check it). 'mixed' = depends on other inputs.
   */
  direction?: Direction;
  /** which ledger the direction refers to (default 'L4') */
  directionLedger?: 'L4' | 'L7' | 'team';
  /** hard input limits for user edits */
  min?: number;
  max?: number;
  /**
   * Share group (shares of one whole, Σ = 1): 'pathways' (w_aer, w_den, w_SR) and 'macFate' (mac_resp, mac_exp,
   * mac_bur). Static, so a member set to 'fixed' stays in its group: a fixed member keeps its value and the Dirichlet
   * members are drawn to fill the remainder (1 − Σ fixed). Defaults to the Dirichlet group of the distribution.
   */
  shareGroup?: string;
}

/** Share group of a parameter: its static `shareGroup`, else the group of its Dirichlet distribution. */
export function shareGroupOf(p: ReefParam): string | undefined {
  return p.shareGroup ?? (p.dist.kind === 'dirichlet' ? p.dist.group : undefined);
}

// ---------------------------------------------------------------------------------------------------------------
// Distribution functions
// ---------------------------------------------------------------------------------------------------------------

function lognormalParams(mean: number, sd: number): { mu: number; sigma: number } {
  const sigma2 = Math.log(1 + (sd * sd) / (mean * mean));
  return { mu: Math.log(mean) - 0.5 * sigma2, sigma: Math.sqrt(sigma2) };
}

/** Throws a clear error for an invalid distribution. */
export function validateDist(d: Dist, name: string): void {
  const bad = (m: string): never => {
    throw new Error(`Parameter ${name}: ${m}`);
  };
  switch (d.kind) {
    case 'fixed':
      return;
    case 'uniform':
      if (!(Number.isFinite(d.min) && Number.isFinite(d.max) && d.max > d.min)) bad('uniform needs finite min < max.');
      return;
    case 'loguniform':
      if (!(d.min > 0 && Number.isFinite(d.max) && d.max > d.min)) bad('log-uniform needs 0 < min < max.');
      return;
    case 'normal':
      if (!(Number.isFinite(d.mean) && d.sd > 0)) bad('normal needs a finite mean and sd > 0.');
      if (d.min !== undefined && d.max !== undefined && !(d.max > d.min)) bad('normal truncation needs min < max.');
      return;
    case 'lognormal':
      if (!(d.mean > 0 && d.sd > 0)) bad('lognormal needs mean > 0 and sd > 0.');
      return;
    case 'triangular':
      if (!(d.min <= d.mode && d.mode <= d.max && d.max > d.min)) bad('triangular needs min ≤ mode ≤ max, min < max.');
      return;
    case 'beta':
      if (!(d.alpha > 0 && d.beta > 0)) bad('beta needs α, β > 0.');
      if ((d.min ?? 0) >= (d.max ?? 1)) bad('beta needs min < max.');
      return;
    case 'empirical':
      if (!Array.isArray(d.values) || d.values.length === 0 || !d.values.every(Number.isFinite)) {
        bad('empirical needs a non-empty list of finite values.');
      }
      if (d.resample !== undefined && !(Number.isInteger(d.resample) && d.resample >= 1)) bad('resample must be an integer ≥ 1.');
      return;
    case 'dirichlet':
      if (!(d.weight > 0) || !d.group) bad('dirichlet component needs a group and weight > 0.');
      return;
    default:
      bad(`unknown distribution "${String((d as { kind?: string }).kind)}".`);
  }
}

/** Sum of the Dirichlet weights of a group (needed for marginals). */
export function dirichletTotal(params: readonly ReefParam[], group: string): number {
  let s = 0;
  for (const p of params) if (p.dist.kind === 'dirichlet' && p.dist.group === group) s += p.dist.weight;
  return s;
}

/**
 * Quantile function of a parameter's MARGINAL distribution at probability p ∈ [0, 1] (used for medians, the tornado
 * p10/p90 and quintiles). Empirical: type-7 sample quantile (with resample n > 1: normal approximation of the
 * bootstrap mean, mean ± z·SD/√n). Dirichlet component: Beta(w, W − w) marginal (`params` gives W).
 */
export function quantileOf(param: ReefParam, p: number, params?: readonly ReefParam[]): number {
  const d = param.dist;
  switch (d.kind) {
    case 'fixed':
      return param.value;
    case 'uniform':
      return d.min + p * (d.max - d.min);
    case 'loguniform':
      return Math.exp(Math.log(d.min) + p * (Math.log(d.max) - Math.log(d.min)));
    case 'normal': {
      const a = d.min === undefined ? 0 : normalCdf((d.min - d.mean) / d.sd);
      const b = d.max === undefined ? 1 : normalCdf((d.max - d.mean) / d.sd);
      return d.mean + d.sd * normalQuantile(a + p * (b - a));
    }
    case 'lognormal': {
      const { mu, sigma } = lognormalParams(d.mean, d.sd);
      return Math.exp(mu + sigma * normalQuantile(p));
    }
    case 'triangular': {
      const { min: a, mode: c, max: b } = d;
      const fc = (c - a) / (b - a);
      return p < fc ? a + Math.sqrt(p * (b - a) * (c - a)) : b - Math.sqrt((1 - p) * (b - a) * (b - c));
    }
    case 'beta': {
      const lo = d.min ?? 0;
      const hi = d.max ?? 1;
      return lo + (hi - lo) * betaQuantile(p, d.alpha, d.beta);
    }
    case 'empirical': {
      const sorted = [...d.values].sort((x, y) => x - y);
      const n = d.resample ?? 1;
      if (n <= 1) return quantileSorted(sorted, p);
      const m = sorted.reduce((s, v) => s + v, 0) / sorted.length;
      const sd = Math.sqrt(sorted.reduce((s, v) => s + (v - m) * (v - m), 0) / Math.max(1, sorted.length - 1));
      return m + (normalQuantile(p) * sd) / Math.sqrt(n);
    }
    case 'dirichlet': {
      const W = params ? dirichletTotal(params, d.group) : NaN;
      if (!(W > d.weight)) return p < 0.5 ? 0 : 1;
      return betaQuantile(p, d.weight, W - d.weight);
    }
  }
}

/** Median of the marginal distribution. */
export function medianOf(param: ReefParam, params?: readonly ReefParam[]): number {
  return quantileOf(param, 0.5, params);
}

/** Gamma(w) quantile used to build Dirichlet draws by inversion (one uniform per component). */
export function dirichletComponentGamma(weight: number, u: number): number {
  return gammaQuantile(u, weight);
}

// ---------------------------------------------------------------------------------------------------------------
// Constants shared by the registry and the model
// ---------------------------------------------------------------------------------------------------------------

/** IUPAC conventional atomic weights (g mol⁻¹): C 12.011, O 15.999, Ca 40.078. */
export const M_C = 12.011;
export const M_CO2 = 12.011 + 2 * 15.999;
export const M_CACO3 = 40.078 + 12.011 + 3 * 15.999;
/** 1 Mg C ha⁻¹ = 100 g C m⁻² = 100/12.011 mol C m⁻². */
export const MOL_C_PER_M2_PER_MG_C_PER_HA = 100 / M_C;

/** Shell mass–height allometries M = a·H^b (g, mm). The categorical choice of synthesis C2 / H1. */
export const ALLOMETRIES = {
  tomasetti2023: {
    label: 'Tomasetti et al. 2023: M = 0.0007·H^2.4 (Sedge oysters)',
    a: 0.0007,
    b: 2.4,
    source: 'T23 p.3; T23-SI p.3 (R² 0.74, n = 90; fit spans ≈60–220 mm [F], warn below 60 mm)',
  },
  waldbusser2013: {
    label: 'Waldbusser et al. 2013: SM = 0.00041·L^2.70 (Chesapeake, long axis)',
    a: 0.00041,
    b: 2.7,
    source: 'WAL p.899 [6]; gives 2.0–2.6× heavier shells at 60–150 mm than T23 [C] (synthesis H1)',
  },
} as const;
export type AllometryId = keyof typeof ALLOMETRIES;

/** Half-life of shell in the taphonomically active zone, yr (WAL p.896 [3]: 3–10 yr). */
export const WAL_SHELL_HALF_LIFE_YEARS = { min: 3, max: 10 } as const;

/**
 * Average loss rate (Mg C ha⁻¹ yr⁻¹) of planted cultch that decays with a shell half-life t½ over a reef age t [D]
 * (ext:reef_carbon D3, "cultch turnover"): C₀·(1 − 0.5^(t/t½))/t, C₀ = 102.8 Mg inorg-C ha⁻¹ (FOD p.6).
 */
export function plantedCultchLossRate(halfLifeYears: number, ageYears: number, cultch: number = FODRIE_CONSTANTS.cultchMgCPerHa): number {
  return (cultch * (1 - Math.pow(0.5, ageYears / halfLifeYears))) / ageYears;
}

/**
 * Upper end of the shell loss a core can hide behind its net change (L_core, core mode) [D]: planted cultch decaying at
 * WAL's shortest shell half-life (3 yr, WAL p.896) over the oldest reef age, 14 yr → 7.05 Mg C ha⁻¹ yr⁻¹. The per-reef
 * ages of the Dryad workbook [R] are 14 yr (5 reefs), 13 (5), 11 (8) and 10 (1); the same decay gives 7.52, 8.61 and
 * 9.26 over the younger ages, so 7.05 is the smallest per-reef cap and 0–7.05 stays inside every reef's. At 14 yr even
 * losing all 102.8 Mg C ha⁻¹ is only 7.34 per year; the slowest case (t½ 10 yr over 14 yr) is 4.56. Per-reef caps
 * would raise the bound for the younger reefs (docs/literature/reef_carbon.md D3); the range is kept at 0–7.05 for every
 * reef pending the team's review.
 */
export const CULTCH_LOSS_RATE_MAX = plantedCultchLossRate(WAL_SHELL_HALF_LIFE_YEARS.min, FODRIE_CONSTANTS.reefAgeYears.max);

/** Named fixed-ψ overrides (always shown next to the computed ψ; never the default). */
export const PSI_OVERRIDES = [
  { id: 'fodrie', label: 'Fodrie 0.6 (Ware et al. 1992)', value: 0.6, source: 'FOD p.3 (ψ = 0.6 from Ware et al. 1992, coral reefs); HE24 p.2' },
  { id: 'pernet', label: 'Pernet 0.71 (15 °C, S 35)', value: 0.71, source: 'PER p.12 (finite 100 µmol kg⁻¹ step at 15 °C, S 35, 397 µatm)' },
] as const;

// ---------------------------------------------------------------------------------------------------------------
// Base registry
// ---------------------------------------------------------------------------------------------------------------

type P = Omit<ReefParam, 'value'> & { value?: number };

/** Fill `value` with the median of the distribution when it is not given (MA convention). */
function make(p: P): ReefParam {
  const full = { ...p, value: p.value ?? NaN } as ReefParam;
  if (p.value === undefined) {
    if (p.dist.kind === 'fixed') throw new Error(`Parameter ${p.id}: a fixed distribution needs a value.`);
    full.value = quantileOf(full, 0.5);
  }
  validateDist(full.dist, p.id);
  return full;
}

const MAC = ORGANIC_MATTER_PRESETS.find((o) => o.id === 'macroalgae');

/**
 * The base registry: Shinnecock-style site defaults where the synthesis gives them (presets override), every MISSING
 * quantity as a flagged user-set range. Presets (presets.ts) replace values for their site.
 */
export function baseParams(): ReefParam[] {
  if (!MAC) throw new Error('Macroalgal organic-matter preset missing from the process registry.');
  const list: P[] = [
    // ---- Site & water ------------------------------------------------------------------------------------------
    {
      id: 'A_reef', symbol: 'A_reef', label: 'Reef footprint area', unit: 'm²', group: 'site', value: 50, dist: { kind: 'fixed' },
      status: 'WS', source: 'T23 p.3 (6574): 5 × 10 m pilot reefs; FOD p.2 (5 × 3 m mounds), p.7 (natural fringing reef 20 × 60 m)',
      note: 'Design input; only scales per-reef totals. Results are per m² of footprint (and per m² of live structure = ÷ f_live).', min: 1e-6,
    },
    {
      id: 'f_live', symbol: 'f_live', label: 'Fraction of footprint with live-oyster structure', unit: '–', group: 'site',
      dist: { kind: 'uniform', min: 0, max: 1 }, status: 'MA',
      source: 'T23 p.4 Table 1 (density area basis undefined); CRIT G4-5 (bag 57 × 24 cm = 0.1368 m²)',
      note: '1.0 is an upper bound: densities may be per bag area, not per footprint (synthesis C1, H10). Value = median of the user-set range.', min: 0, max: 1,
    },
    {
      id: 'h', symbol: 'h', label: 'Water depth (receiving box)', unit: 'm', group: 'site', value: 2, dist: { kind: 'uniform', min: 1.5, max: 2.5 },
      status: 'SS', source: 'T23 p.3, p.13; CRIT G1-1 (L389), L151',
      note: '≈2 m regional depth; reef water columns are 1.5–2.3× (SR1) and 1.2–1.6× (SR2) shallower than the control at sampling times.', min: 0.01,
    },
    {
      id: 'tau_res', symbol: 'τ_res', label: 'Bay flushing / residence time', unit: 'd', group: 'site',
      dist: { kind: 'loguniform', min: 8.45, max: 280 }, status: 'MA',
      source: 'CHEN p.6 (Zhangzidao flushing 8.45 d; Sanggou Bay half-exchange 33 d); WAL p.899 [6] Fig. 3 (Chesapeake TA flushing ≈280 d [D], ext:reef_carbon B3c)',
      note: 'MISSING for Shinnecock (T23 reports none, p.9). Log-uniform across analogues, for illustration only. Sets the realised vs exported split (synthesis B5). Infinity = closed box.', min: 1e-6,
    },
    {
      id: 'k600', symbol: 'k₆₀₀', label: 'Gas-transfer velocity k₆₀₀ (box)', unit: 'cm h⁻¹', group: 'site',
      dist: { kind: 'loguniform', min: 2, max: 5 }, status: 'MA',
      source: 'CRIT G5b-5 (L584): 2–5 cm h⁻¹ assumed for a 2 m column; HE24 p.2–3 (Wanninkhof 2014 named; site wind in the unavailable SI)',
      note: 'Placeholder range (synthesis C1). Used as k normalised to Sc = 600 and corrected to the water’s Schmidt number each month (gas transfer = "k600").', min: 0,
    },
    {
      id: 'U10', symbol: 'U₁₀', label: 'Wind speed at 10 m (box)', unit: 'm s⁻¹', group: 'site', dist: { kind: 'uniform', min: 2, max: 8 }, status: 'MA',
      source: 'No corpus value (HE24 measured wind but values are in the unavailable SI; synthesis C1)',
      note: 'User-set wide range; used only when gas transfer = "wind" (parameterisation from src/processes/airsea).', min: 0,
    },
    {
      id: 'T_summer', symbol: 'T_max', label: 'Seasonal maximum temperature', unit: '°C', group: 'site', value: 25.31, dist: { kind: 'uniform', min: 25.31, max: 27.9 },
      status: 'SS',
      source: 'T23 p.11 Table 5 (16 Jul–10 Sep 2021): lower bound = SC summer mean 25.31 °C [D] of night/dawn-biased samples (synthesis D1; the seasonal maximum of the daily-mean cycle cannot be lower); upper = warmest discrete sample, 27.88 °C',
      note: 'Maximum of the seasonal temperature cosine. Summer-only data (synthesis C1). The deterministic value is the lower bound of the range (the SC summer mean).',
    },
    {
      id: 'T_winter', symbol: 'T_min', label: 'Seasonal minimum temperature', unit: '°C', group: 'site', dist: { kind: 'uniform', min: -1, max: 10 }, status: 'MA',
      source: 'No winter or spring data in the corpus (synthesis C1: MA for the annual cycle)', note: 'User-set wide range; minimum of the seasonal cosine.',
    },
    {
      id: 't_peak', symbol: 't_peak', label: 'Day of year of the temperature maximum', unit: 'd', group: 'site', dist: { kind: 'uniform', min: 196, max: 227 }, status: 'MA',
      source: 'T23 Table 5 (warmest samples late July–August); annual cycle MISSING', note: 'User-set range (15 Jul – 15 Aug).', min: 0, max: 365.25,
    },
    {
      id: 'S', symbol: 'S', label: 'Salinity', unit: '–', group: 'site', value: 28.8, dist: { kind: 'uniform', min: 27.27, max: 29.68 },
      status: 'SS', source: 'T23 Table 5: SC mean 28.80 [D] (synthesis D1); Shinnecock range 27.27–29.68', note: 'Constant over the year unless a preset gives a series.', min: 0,
    },
    {
      id: 'TA_amb', symbol: 'TA', label: 'Ambient total alkalinity', unit: 'µmol kg⁻¹', group: 'site', value: 2098.2, dist: { kind: 'uniform', min: 1998.7, max: 2161.3 },
      status: 'SS', source: 'T23 Table 5: SC mean 2098.2 µmol kg⁻¹ [D] (synthesis D1); SC range 1998.7–2161.3', note: 'Ambient (control) water TA; the TA at which β and ψ are evaluated.', min: 0,
    },
    {
      id: 'dpCO2_amb', symbol: 'ΔpCO₂_amb', label: 'Ambient pCO₂ minus atmospheric pCO₂', unit: 'µatm', group: 'site', dist: { kind: 'uniform', min: 0, max: 1000 },
      status: 'MA', source: 'T23 Table 5 (every SC sample ≥ 445 µatm; 445–2403, night/dawn- and summer-biased); annual mean MISSING',
      note: 'Sets the in-situ state used for τ_eq (RF, CO₂*). The committed flux always uses β at the equilibration state (atmospheric pCO₂).',
    },
    {
      id: 'T_eq_lag', symbol: 'lag', label: 'Delay before equilibration (sets T_eq)', unit: 'd', group: 'site', dist: { kind: 'uniform', min: 0, max: 90 },
      status: 'MA', source: 'synthesis B4–B5 (water that calcified in summer may equilibrate in autumn), H-C3',
      note: 'T_eq = T(t + lag). 0 = the anomaly equilibrates at the temperature of the month it is made.', direction: 'mixed', min: 0,
    },
    {
      id: 'NO3_amb', symbol: 'NO₃⁻', label: 'Ambient nitrate', unit: 'µmol kg⁻¹', group: 'site', dist: { kind: 'uniform', min: 0, max: 20 }, status: 'MA',
      source: 'Not measured by T23 (synthesis C1)', note: 'Supplies external nitrate for denitrification in the box run (P10–P11).', min: 0,
    },
    {
      id: 'NH4_amb', symbol: 'NH₄⁺', label: 'Ambient ammonium', unit: 'µmol kg⁻¹', group: 'site', dist: { kind: 'uniform', min: 0, max: 10 }, status: 'MA',
      source: 'Not measured by T23 (synthesis C1)', note: 'Enters the engine’s acid–base totals (NH₃ alkalinity).', min: 0,
    },
    {
      id: 'PO4_amb', symbol: 'PO₄', label: 'Ambient phosphate', unit: 'µmol kg⁻¹', group: 'site', dist: { kind: 'uniform', min: 0, max: 2 }, status: 'MA',
      source: 'Not measured by T23; CRIT G5a-12 sensitivity (Si 20 + PO₄ 2 → ΔpH −0.0071, ΔΩ −0.031)', note: 'Enters the engine’s acid–base totals.', min: 0,
    },
    {
      id: 'Si_amb', symbol: 'Si', label: 'Ambient silicate', unit: 'µmol kg⁻¹', group: 'site', dist: { kind: 'uniform', min: 0, max: 30 }, status: 'MA',
      source: 'Not measured by T23; CRIT G5a-12 sensitivity', note: 'Enters the engine’s acid–base totals.', min: 0,
    },
    // ---- Oysters ----------------------------------------------------------------------------------------------
    {
      id: 'N', symbol: 'N', label: 'Live-oyster density', unit: 'ind m⁻²', group: 'oysters', value: 1028, dist: { kind: 'lognormal', mean: 1028, sd: 176 },
      status: 'WS', source: 'T23 p.4 Table 1 (SR1 1028 ± 176 SD)', note: 'Area basis undefined (bag vs footprint; synthesis H10).', min: 0,
    },
    {
      id: 'G_ind', symbol: 'G_ind', label: 'Per-oyster gross calcification', unit: 'g CaCO₃ ind⁻¹ yr⁻¹', group: 'oysters', value: 21.3,
      dist: { kind: 'lognormal', mean: 21.3, sd: 8.7 }, status: 'SS',
      source: 'T23 p.6 §3.1 (SR1 21.3 ± 8.7 g, bag-level SD); CRIT G8-17 (21.25 g from Fig. 1 heights)',
      note: 'Used when the calcification input is "direct". One study of young, fast-growing reefs (T23 p.13).', min: 0,
    },
    {
      id: 'rho_NG', symbol: 'ρ_NG', label: 'Density–growth correlation (Gaussian copula)', unit: '–', group: 'oysters', dist: { kind: 'uniform', min: 0, max: 0.8 },
      status: 'MA', source: 'CRIT G4-7 (L509): ≈0.20 (SR1) and ≈0.82 (SR2, judged implausible) would reproduce the reported areal means',
      note: 'Normal-scores correlation between N and G_ind (Gaussian copula); for lognormal marginals the Pearson correlation is slightly lower.', min: -0.99, max: 0.99,
    },
    {
      id: 'H', symbol: 'H', label: 'Mean shell height', unit: 'mm', group: 'oysters', value: 116.8, dist: { kind: 'normal', mean: 116.8, sd: 8.4, min: 0 },
      status: 'SS', source: 'T23 p.4 Table 1 (SR1 116.8 ± 8.4 SD)', note: 'Sets the standing live-shell stock with the allometry (and G_ind when the input is "allometry").', min: 0,
    },
    {
      id: 'dHdt', symbol: 'dH/dt', label: 'Shell-height growth', unit: 'mm yr⁻¹', group: 'oysters', value: 19.1, dist: { kind: 'normal', mean: 19.1, sd: 7.2, min: 0 },
      status: 'SS', source: 'T23 p.6 Table 2 (SR1 2021: 19.1 ± 7.2)', note: 'Declines with age; 40–56% of the "2021" increment was laid down in autumn 2020 (CRIT G8-14).', min: 0,
    },
    {
      id: 'allomFactor', symbol: 'f_allom', label: 'Allometry multiplier (shell mass)', unit: '–', group: 'oysters', value: 1, dist: { kind: 'uniform', min: 0.95, max: 1.05 },
      status: 'SS', source: 'CRIT G8-21 (L792): realistic ≈ ±5% with a and b correlated; +10% retransformation bias if fitted log–log',
      note: 'Multiplies a·H^b. The allometry itself (T23 vs WAL) is a categorical switch (synthesis H1).', min: 0,
    },
    {
      id: 'f_CaCO3', symbol: 'f_CaCO₃', label: 'CaCO₃ mass fraction of shell', unit: 'g g⁻¹', group: 'oysters', value: 0.95, dist: { kind: 'uniform', min: 0.95, max: 0.99 },
      status: 'WS', source: 'T23 p.3 (citing FOD); FOD p.3 (Galtsoff 1967); MOO p.9; MAR p.16 [j.1113]', note: 'Organic matrix 1–5 wt% in molluscs.', min: 0, max: 1,
    },
    {
      id: 'T_calc_min', symbol: 'T_c', label: 'Calcification threshold temperature', unit: '°C', group: 'oysters', value: 10, dist: { kind: 'fixed' },
      status: 'MA', source: 'REEF_MODEL.md §3 default; T23 p.13 (calcification mostly in summer and fall); WAL p.898 [5] (6-month growing season)',
      note: 'Seasonal weights ∝ days × max(0, T − T_c) (assumption). Also shapes macroalgal production and core-mode net calcification.',
    },
    // ---- Metabolism & filtration --------------------------------------------------------------------------------
    {
      id: 'R_ind', symbol: 'R_ind', label: 'Reef dark O₂ flux per oyster at T_ref (eddy covariance, community)', unit: 'mmol O₂ ind⁻¹ d⁻¹', group: 'metabolism', value: 2.05,
      dist: { kind: 'uniform', min: 1.8, max: 2.3 }, status: 'SS',
      source: 'CRIT G4-2 (L494) and G4-10 (L518), citing Volaric et al. 2018 (summer), via web search; ext:critique 3E ("dark O₂ flux per oyster")',
      note:
        'Slope of whole-reef dark O₂ uptake on oyster density (Volaric et al. 2018 via CRIT G4-2 L494/L518). Includes oysters, associated fauna and sediment respiration, including remineralisation of oyster biodeposits. An upper bound on the oysters’ own respiration. The model converts it to C with RQ and subtracts the on-reef biodeposit remineralisation, (1 − ε_bur)·B_dep, which is booked in its own terms; f_resp applies to the rest. Secondary; verify in the primary source. Scaled to other temperatures with Q10.',
      min: 0,
    },
    {
      id: 'Q10', symbol: 'Q₁₀', label: 'Temperature coefficient of respiration and feeding', unit: '–', group: 'metabolism', dist: { kind: 'uniform', min: 1, max: 3 },
      status: 'MA', source: 'Not in the corpus (REEF_MODEL.md §3 asks for Q10 scaling)', note: 'User-set wide range; scales R_ind (reef dark O₂ flux per oyster) and b_dep.', min: 0.1,
    },
    {
      id: 'T_ref', symbol: 'T_ref', label: 'Reference temperature of R_ind and b_dep', unit: '°C', group: 'metabolism', value: 25, dist: { kind: 'fixed' },
      status: 'MA', source: 'Volaric et al. 2018 summer measurements (via CRIT G4-2): temperature not in the corpus', note: 'Assumption.',
    },
    {
      id: 'RQ', symbol: 'RQ', label: 'Respiratory quotient', unit: 'mol CO₂ (mol O₂)⁻¹', group: 'metabolism', value: 0.85, dist: { kind: 'uniform', min: 0.7, max: 1 },
      status: 'SS', source: 'CRIT G4-2 (L494); G5b-5 (RQ < 1 for oysters)', note: 'Sets R_C = R_O₂·RQ and the substrate oxidation state in bivalve_respiration.', min: 0.5, max: 1.5,
    },
    {
      id: 'ON', symbol: 'O:N', label: 'Excretion O:N (atomic O consumed per N excreted)', unit: 'mol mol⁻¹', group: 'metabolism',
      dist: { kind: 'loguniform', min: 5, max: 100 }, status: 'MA', source: 'synthesis C3 and A1 P17: NH₄⁺ excretion rate and O:N MISSING',
      note: 'Atomic convention: E_N = 2·R_O₂/(O:N) (REEF_MODEL.md §3), applied to the respiration attributed to the oysters. Lower O:N = more NH₄⁺ (+1 TA) per C respired.', min: 1, max: 1000,
    },
    {
      id: 'b_dep', symbol: 'b_dep', label: 'Biodeposition (organic C) at T_ref', unit: 'mg C ind⁻¹ d⁻¹', group: 'metabolism', dist: { kind: 'uniform', min: 0, max: 30 },
      status: 'MA', source: 'MISSING for C. virginica reefs; analogue C. gigas mesocosm extra trap SOC 24.3–29.1 mg C ind⁻¹ d⁻¹ (CHEN p.5 Table 1 [D]; ext:bivalve_debate C3)',
      note: 'Traps measure gross deposition, not burial (CHEN p.4–5). Dense reefs are probably food-limited: constrain with site data. Scaled with Q10. Its on-reef remineralisation is part of the reef dark O₂ flux R_ind and is subtracted from it.', min: 0,
    },
    {
      id: 'CN_dep', symbol: 'C:N_dep', label: 'Biodeposit C:N', unit: 'mol mol⁻¹', group: 'metabolism', value: 8.5, dist: { kind: 'uniform', min: 7, max: 10 },
      status: 'SS', source: 'DIAS p.5–6 (estuarine POM 8.6–9.8; marine phytoplankton ≈7; terrestrial > 10); HES p.1187 [9] (Redfield 6.625)',
      note: 'N:P taken as Redfield 16 (assumption, synthesis A0). Sets the organic-matter vectors of remineralisation and of the core-mode burial credit.', min: 1,
    },
    // ---- Sediment & burial ------------------------------------------------------------------------------------
    {
      id: 'eps_bur', symbol: 'ε_bur', label: 'Burial efficiency of biodeposit organic C', unit: '–', group: 'sediment', dist: { kind: 'beta', alpha: 1, beta: 1 },
      status: 'MA', source: 'PER p.7 ("only a small fraction … may ultimately be sequestered"; qualitative); synthesis C4 (user, bounded Beta)',
      note: 'Beta(1, 1) = uniform: no information in the corpus. FOD organic rates are whole-core accumulation including the TAZ, not burial.', direction: 'mixed', min: 0, max: 1,
    },
    {
      id: 'w_aer', symbol: 'f_aer', label: 'Remineralisation share: aerobic', unit: '–', group: 'sediment', value: 1 / 3, dist: { kind: 'dirichlet', group: 'pathways', weight: 1 },
      status: 'MA', source: 'none in the corpus (synthesis C4)',
      note: 'Dirichlet(1, 1, 1) over aerobic / denitrification / sulfate reduction (uniform on the simplex). A member set to fixed keeps its value; the others are drawn to fill the remainder.',
      min: 0, max: 1, shareGroup: 'pathways',
    },
    {
      id: 'w_den', symbol: 'f_den', label: 'Remineralisation share: denitrification', unit: '–', group: 'sediment', value: 1 / 3, dist: { kind: 'dirichlet', group: 'pathways', weight: 1 },
      status: 'MA', source: 'PL03 p.299 [3] (service listed); PER p.7 (must be verified locally); rates MISSING (synthesis C4)',
      note: 'Uses nitrate from outside the boundary (P10). Coupled nitrification–denitrification of ammonified N nets 0 TA (P11).', min: 0, max: 1, shareGroup: 'pathways',
    },
    {
      id: 'w_SR', symbol: 'f_SR', label: 'Remineralisation share: sulfate reduction', unit: '–', group: 'sediment', value: 1 / 3, dist: { kind: 'dirichlet', group: 'pathways', weight: 1 },
      status: 'MA', source: 'rates MISSING (synthesis C4); UNZ reports only assimilatory sulfate reduction (ext:biomineralization B4)',
      note: 'Sulfide is either buried (f_pyr: FeS₂ or FeS) or re-oxidised (P14; then the pathway equals aerobic respiration).', min: 0, max: 1, shareGroup: 'pathways',
    },
    {
      id: 'f_pyr', symbol: 'f_pyr', label: 'Reduced S permanently buried', unit: '–', group: 'sediment', dist: { kind: 'uniform', min: 0, max: 1 },
      status: 'MA', source: 'synthesis C4 (MISSING)', note: 'Fraction of the sulfate-reduction carbon whose sulfide is buried as FeS₂ or FeS; the rest is re-oxidised.', min: 0, max: 1,
    },
    {
      id: 'f_FeS2', symbol: 'f_FeS₂', label: 'Pyrite share of buried sulfide', unit: '–', group: 'sediment', dist: { kind: 'uniform', min: 0, max: 1 },
      status: 'MA', source: 'synthesis A1 P15 (pyrite) and P16 (FeS); rates MISSING', note: 'Remaining buried sulfide is FeS (P16).', min: 0, max: 1,
    },
    {
      id: 'f_nit', symbol: 'f_nit', label: 'Fraction of released NH₄⁺ nitrified', unit: '–', group: 'sediment', dist: { kind: 'uniform', min: 0, max: 1 },
      status: 'MA', source: 'REEF_MODEL.md §3 (f_nit, P9); rates MISSING',
      note: 'Applied to every NH₄⁺ release (reef and counterfactual remineralisation, oyster excretion): −2 TA per N nitrified (P9).', min: 0, max: 1,
    },
    {
      id: 'B_inorg', symbol: 'B_inorg', label: 'Net inorganic C accumulation (core)', unit: 'Mg C ha⁻¹ yr⁻¹', group: 'sediment', value: 0, dist: { kind: 'fixed' },
      status: 'SS', source: 'FOD Fig. 3b data: per-reef values of the Dryad workbook doi:10.5061/dryad.7nd95 [R] (ext:reef_carbon A3b)',
      note: 'Core-accounting mode only. Net change = new shell retained (G_core) − shell lost (L_core); the shell lost dissolves for the fraction f_diss. With f_diss = 1 and f_cf,shell = 0 the ledger is Fodrie’s netting ψ·B_inorg (> 0: a release; < 0: an uptake credit).',
    },
    {
      id: 'B_org', symbol: 'B_org', label: 'Organic C accumulation (core)', unit: 'Mg C ha⁻¹ yr⁻¹', group: 'sediment', value: 0, dist: { kind: 'fixed' },
      status: 'SS', source: 'FOD Fig. 3b data: per-reef values of the Dryad workbook doi:10.5061/dryad.7nd95 [R] (ext:reef_carbon A3b)',
      note: 'Core-accounting mode only. Credited × (1 − f_cf) in L4 and × permanence in L7 (Fodrie implicitly uses f_cf = 0, permanence 1).',
    },
    {
      id: 'L_core', symbol: 'L_core', label: 'Shell lost behind the net change (core)', unit: 'Mg C ha⁻¹ yr⁻¹', group: 'sediment',
      dist: { kind: 'uniform', min: 0, max: CULTCH_LOSS_RATE_MAX }, status: 'MA',
      source:
        'MISSING: FOD reports only the net change between construction (cultch) and coring (new growth + cultch) (FOD p.3, p.6: cultch dissolution "slightly outpaced shell production and burial"). Range [D]: 0 (cultch that does not decay) to the average loss of the 102.8 Mg C ha⁻¹ of planted cultch at WAL’s 3-yr shell half-life over 14 yr, the oldest reef age, 7.05 Mg C ha⁻¹ yr⁻¹ (over the younger per-reef ages of the Dryad workbook, 13, 11 and 10 yr [R], the same decay gives 7.52, 8.61 and 9.26; at 14 yr losing all of it is 7.34) (FOD p.2, p.6; WAL p.896 [3]; Dryad doi:10.5061/dryad.7nd95; ext:reef_carbon D3)',
      note:
        'Core-accounting mode only. Shell lost between construction and coring (planted cultch, plus any new shell lost), in the units and shell-to-C basis of B_inorg. The new shell retained in the cores is G_core = B_inorg + L_core, booked as calcification (a release); the shell lost dissolves for the fraction f_diss (an uptake) and the rest is physical export. Values below max(0, −B_inorg) are raised to it with a warning (a reef that lost net inorganic C lost at least that much). If the gross new shell is known (e.g. from oyster growth), enter L_core = G_core − B_inorg. No effect at f_diss = 1 with f_cf,shell = 0 (Fodrie’s netting).',
      min: 0,
    },
    {
      id: 'other_dTA', symbol: 'ΔTA_other', label: 'Other benthic flux: TA (user-specified)', unit: 'mol m⁻² yr⁻¹', group: 'sediment', value: 0, dist: { kind: 'fixed' },
      status: 'MA', source: 'User-specified (REEF_MODEL.md §3)', note: 'Positive = TA added to the water. Labelled as user-specified in every output.',
    },
    {
      id: 'other_dDIC', symbol: 'ΔDIC_other', label: 'Other benthic flux: DIC (user-specified)', unit: 'mol m⁻² yr⁻¹', group: 'sediment', value: 0, dist: { kind: 'fixed' },
      status: 'MA', source: 'User-specified (REEF_MODEL.md §3)', note: 'Positive = DIC added to the water.',
    },
    // ---- Shell & cultch ---------------------------------------------------------------------------------------
    {
      id: 'k_diss', symbol: 'k_diss', label: 'Shell loss rate (fraction of the live-shell stock per year)', unit: 'yr⁻¹', group: 'shell', value: 0.1,
      dist: { kind: 'loguniform', min: 0.069, max: 0.3 }, status: 'SS',
      source: 'WAL p.896 [3] (half-life 3–10 yr), p.898 [5] (30% yr⁻¹, Mann et al. 2009a), p.899–900 [6–7] (10% yr⁻¹ of live shell, "integrated and conservative"); ext:reef_carbon B3c [D]',
      note:
        'Fraction of the standing live-shell stock lost per year, applied as WAL p.899–900 do (0.10 × stock; the stock is held constant over the year); 0.30 = 30% yr⁻¹ (Mann et al. 2009a via WAL p.898); 0.069 = ln2/10 yr (the half-life rates ln2/t½ are rates on a standing stock). Constant rate: dissolution kinetics vs Ω are MISSING (no law is invented, no trigger at Ω = 1).',
      min: 0,
    },
    {
      id: 'f_diss', symbol: 'f_diss', label: 'Dissolved fraction of shell loss', unit: '–', group: 'shell', dist: { kind: 'uniform', min: 0, max: 1 }, status: 'MA',
      source: 'ext:reef_carbon A7.3, B6 (cores cannot separate dissolution from physical export)',
      note:
        'Only the dissolved part carries the P2 vector (+ψ uptake credit per mol in this app’s convention); the rest is physical export, booked with no chemistry, i.e. as if it stays intact (e.g. buried elsewhere) over the horizon. Shell carried away that dissolves elsewhere can be counted here (valued at this water’s ψ). Mechanistic mode: live-shell and cultch loss; core mode: the shell lost behind the net change, L_core. Fodrie implicitly uses 1.',
      direction: 'towardSink', min: 0, max: 1,
    },
    {
      id: 'C_cultch', symbol: 'C_cultch', label: 'Planted shell (cultch) inventory', unit: 'Mg inorg-C ha⁻¹', group: 'shell', dist: { kind: 'uniform', min: 0, max: 171 },
      status: 'MA', source: 'Shinnecock base layer 0.2–0.25 m thick, mass not reported (T23 p.3); FOD p.6: 102.8 Mg C ha⁻¹ in 15 cm (≈685 Mg C ha⁻¹ m⁻¹ [D])',
      note: 'Range 0 to the FOD packing applied to a 0.25 m layer [D]: an assumption, not a measurement.', min: 0,
    },
    {
      id: 'k_cultch', symbol: 'k_cultch', label: 'Cultch loss rate (fraction of the inventory per year)', unit: 'yr⁻¹', group: 'shell', dist: { kind: 'loguniform', min: 0.005, max: 0.3 }, status: 'MA',
      source: 'No planted-shell rates in the corpus (WAL p.900–901: dredged shell may resist degradation; fresh shell dissolves faster at first)',
      note: 'User-set wide range from ≈0.5% yr⁻¹ to the 30% yr⁻¹ shell-loss rate (WAL p.898), applied as a fraction of the cultch inventory per year (inventory held constant over the year).', min: 0,
    },
    // ---- Macroalgae -------------------------------------------------------------------------------------------
    {
      id: 'P_mac', symbol: 'P_mac', label: 'Incremental macroalgal NPP (reef − control)', unit: 'mol C m⁻² d⁻¹', group: 'macroalgae', dist: { kind: 'uniform', min: 0, max: 0.1 },
      status: 'MA', source: 'MISSING (synthesis C5); T23-SI p.9 Table S3: cover +21.3 (SR1) and +42.0 (SR2) % points; cover is a poor proxy for biomass (CRIT G9-10)',
      note: 'Annual-mean daily rate, seasonal shape from the temperature weights. Only the buried fraction has a net vector.', min: 0,
    },
    {
      id: 'CN_mac', symbol: 'C:N_mac', label: 'Macroalgal C:N', unit: 'mol mol⁻¹', group: 'macroalgae', value: MAC.values.C / MAC.values.N,
      dist: { kind: 'uniform', min: 10, max: 30 }, status: 'MA',
      source: 'MISSING in the corpus (T23 p.5 cites Atkinson & Smith 1983 without values); value = the registry preset (Atkinson & Smith 1983 median 550:30:1)',
      note: 'User-set wide range around the median of benthic plants.', min: 1,
    },
    {
      id: 'CP_mac', symbol: 'C:P_mac', label: 'Macroalgal C:P', unit: 'mol mol⁻¹', group: 'macroalgae', value: MAC.values.C / MAC.values.P, dist: { kind: 'fixed' },
      status: 'MA', source: 'Registry preset: Atkinson & Smith 1983 median 550:30:1 (not in the corpus)', note: 'Phosphate uptake adds +1 TA per P (P27).', min: 1,
    },
    {
      id: 'f_NO3_mac', symbol: 'f_NO₃', label: 'Nitrate share of macroalgal N uptake', unit: '–', group: 'macroalgae', dist: { kind: 'uniform', min: 0, max: 1 }, status: 'MA',
      source: 'synthesis A1 P27 (TA sign depends on the N source); MISSING', note: 'Rest is ammonium (P4-type vector).', min: 0, max: 1,
    },
    {
      id: 'mac_resp', symbol: 'f_resp,mac', label: 'Macroalgal production respired within the horizon', unit: '–', group: 'macroalgae', value: 1 / 3,
      dist: { kind: 'dirichlet', group: 'macFate', weight: 1 }, status: 'MA', source: 'REEF_MODEL.md §3; synthesis C5 (MISSING)',
      note: 'No net vector. The three fate shares sum to 1 (the model normalises them, with a warning, if they do not).', min: 0, max: 1, shareGroup: 'macFate',
    },
    {
      id: 'mac_exp', symbol: 'f_exp,mac', label: 'Macroalgal production exported', unit: '–', group: 'macroalgae', value: 1 / 3,
      dist: { kind: 'dirichlet', group: 'macFate', weight: 1 }, status: 'MA', source: 'REEF_MODEL.md §3; synthesis C5 (MISSING)',
      note: 'No net vector here (its fate elsewhere is unknown).', min: 0, max: 1, shareGroup: 'macFate',
    },
    {
      id: 'mac_bur', symbol: 'f_bur,mac', label: 'Macroalgal production buried', unit: '–', group: 'macroalgae', value: 1 / 3,
      dist: { kind: 'dirichlet', group: 'macFate', weight: 1 }, status: 'MA', source: 'REEF_MODEL.md §3; synthesis C5 (MISSING)',
      note: 'Only this part carries a net vector (production × buried); permanence p_OC applies in L7.', min: 0, max: 1, shareGroup: 'macFate',
    },
    // ---- Counterfactual & policy ------------------------------------------------------------------------------
    {
      id: 'f_cf', symbol: 'f_cf', label: 'Counterfactual burial fraction', unit: '–', group: 'counterfactual', dist: { kind: 'uniform', min: 0, max: 1 }, status: 'MA',
      source: 'FOD p.2 (asserted; implicitly 0); ext:reef_carbon A6; synthesis C4',
      note: 'Fraction of the reef-buried organic C that would have been buried elsewhere anyway.', direction: 'towardSource', min: 0, max: 1,
    },
    {
      id: 'f_resp', symbol: 'f_resp', label: 'Additional (counterfactual) respiration fraction', unit: '–', group: 'counterfactual', dist: { kind: 'uniform', min: 0, max: 1 },
      status: 'MA', source: 'MOO p.9–10 (respiration "irrelevant": f → 0); PER p.7–8 (net emission: f → 1); HES p.1180 [2]; synthesis C7, F10',
      note:
        'Fraction of the respiration attributed to the oysters (reef dark O₂ flux per oyster × RQ, minus the on-reef biodeposit remineralisation booked in its own terms) and of its NH₄⁺ excretion that would not have happened within the horizon without the reef. Report results for each choice.',
      direction: 'towardSource', min: 0, max: 1,
    },
    {
      id: 'p_OC', symbol: 'p_OC', label: 'Permanence of buried organic C over the horizon', unit: '–', group: 'counterfactual', dist: { kind: 'uniform', min: 0, max: 1 },
      status: 'MA', source: 'FOD p.7–8 (decadal accumulation includes the TAZ; rates should attenuate); synthesis H-C2 (decay below the TAZ MISSING)',
      note: 'Applies to L7 (durable). Fodrie implicitly uses 1.', direction: 'towardSink', directionLedger: 'L7', min: 0, max: 1,
    },
    {
      id: 'horizon', symbol: 'H', label: 'Accounting horizon', unit: 'yr', group: 'counterfactual', value: 100, dist: { kind: 'fixed' }, status: 'SS',
      source: 'HAL p.2, p.7 (days–weeks / months / years; "permanent" = centuries); PER p.7 (≥100 yr for climate relevance)',
      note: 'Policy input: caps the downstream time at the surface.', min: 0,
    },
    {
      id: 'f_team', symbol: 'f_team', label: 'Team algorithm: credited fraction of elevated inorganic C', unit: '–', group: 'counterfactual',
      dist: { kind: 'uniform', min: 0, max: 1 }, status: 'MA', source: 'TW2 opening ("part of the elevated inorganic carbon"); synthesis D12, F21',
      note: 'Used only by the stock-based team-algorithm view; never by the chemistry ledger.', min: 0, max: 1,
    },
    {
      id: 'f_shell_cf_diss', symbol: 'f_cf,shell', label: 'Counterfactual dissolution of imported shell', unit: '–', group: 'counterfactual',
      dist: { kind: 'uniform', min: 0, max: 1 }, status: 'MA', source: 'synthesis F21(b) (burial vs dissolution counterfactual), H-C open question 6; PER p.7 (shell fate options)',
      note:
        'Fraction of imported shell that would have dissolved without the project (landfill → 0; returned to the sea → 1); applied to imported cultch dissolving on the reef (L4: its uptake credit is reduced by this fraction, the counterfactual dissolution is booked in the control) and to buried imported shell (team view). Fodrie implicitly uses 0.',
      direction: 'towardSource', min: 0, max: 1,
    },
    {
      id: 'avoidedEmission', symbol: 'E_avoided', label: 'Avoided calcination/incineration emission', unit: 'mol CO₂ (mol shell C)⁻¹', group: 'counterfactual',
      value: 0, dist: { kind: 'fixed' }, status: 'MA', source: 'PER p.7 (calcination/incineration releases CO₂; unquantified in the corpus); synthesis F21(c)',
      note: 'User input; 0 until documented. Quantify separately from removal.', min: 0,
    },
    // ---- Downstream & horizon ---------------------------------------------------------------------------------
    {
      id: 'h_down', symbol: 'h_down', label: 'Receiving-water mixed-layer depth', unit: 'm', group: 'downstream', dist: { kind: 'uniform', min: 2, max: 30 }, status: 'MA',
      source: 'No corpus value (CHEN p.6 farm analogues imply ≈15 m [D])', note: 'Sets τ_eq,down = h_down·B/k_down.', min: 0.01,
    },
    {
      id: 'k600_down', symbol: 'k₆₀₀,down', label: 'Receiving-water k₆₀₀', unit: 'cm h⁻¹', group: 'downstream', dist: { kind: 'loguniform', min: 2, max: 10 },
      status: 'MA', source: 'No corpus value; Wanninkhof (2014) at U₁₀ 3–6 m s⁻¹ gives ≈2–9 cm h⁻¹ (src/processes/airsea)', note: 'User-set wide range.', min: 0,
    },
    {
      id: 't_surface', symbol: 't_s', label: 'Time at the surface before subduction', unit: 'd', group: 'downstream', dist: { kind: 'loguniform', min: 30, max: 36525 },
      status: 'MA', source: 'HAL p.5 ("in some situations … hundreds of years"); synthesis B6 L6 (deferred default 0 for shallow estuaries)',
      note: 'Effective time = min(t_s, horizon). Downstream realised = exported × (1 − exp(−t/τ_eq,down)).', min: 0,
    },
  ];
  return list.map(make);
}

/** Look up a parameter by id (throws if missing). */
export function getParam(params: readonly ReefParam[], id: string): ReefParam {
  const p = params.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown reef parameter "${id}".`);
  return p;
}

/** Replace fields of parameters by id (used by presets and the UI). Returns a new list. */
export function withOverrides(params: readonly ReefParam[], overrides: Record<string, Partial<ReefParam>>): ReefParam[] {
  const known = new Set(params.map((p) => p.id));
  for (const id of Object.keys(overrides)) if (!known.has(id)) throw new Error(`Override for unknown reef parameter "${id}".`);
  return params.map((p) => {
    const o = overrides[p.id];
    if (!o) return p;
    const next: ReefParam = { ...p, ...o };
    if (o.dist && o.value === undefined && next.dist.kind !== 'fixed' && next.dist.kind !== 'dirichlet' && next.dist.kind !== 'empirical') {
      next.value = quantileOf(next, 0.5);
    }
    validateDist(next.dist, next.id);
    return next;
  });
}

/** Deterministic values of all parameters (id → value). */
export function paramValues(params: readonly ReefParam[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of params) out[p.id] = p.value;
  return out;
}
