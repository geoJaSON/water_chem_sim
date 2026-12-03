/**
 * Module 4 reef box model: deterministic LINEAR LEDGER (docs/REEF_MODEL.md §2–4). Pure TS; the chemistry engine is
 * used only through src/engine/index.ts and every stoichiometric vector comes from the process registry
 * (src/processes): nothing here re-derives a reaction.
 *
 * Per m² of reef FOOTPRINT, 12 monthly steps (calendar months, February 28.25 d, year 365.25 d):
 *
 *  1. Process extents (mol m⁻² month⁻¹) from the parameters (mechanistic mode) or from cored accumulation
 *     (core-accounting mode), each attached to a registry process; reef and counterfactual (control) processes are
 *     kept separately for the box-model run and combined into signed INCREMENTAL ledger terms (reef − control).
 *  2. Equilibration state of month m: ambient TA, S and nutrients at T_eq = T(t_m + lag), pCO₂ = atmospheric pCO₂
 *     (engine: xCO₂·(P − pH₂O), fugacity-consistent, src/processes/airsea airCO2). β_m = (∂DIC/∂TA) at constant pCO₂
 *     there (engine isocapnicSlope) and ψ_m = 2β_m − 1 (Frankignoulle et al. 1994; synthesis A2, B4).
 *  3. Committed outgassing of each term: F_out = ΔDIC − β_m·ΔTA; the ledger books removal = −F_out
 *     (POSITIVE = CO₂ REMOVED FROM THE ATMOSPHERE, the app-wide convention).
 *  4. Realisation (synthesis B5, linear well-mixed box): τ_eq,m = h·DIC/(k_m·RF·[CO₂*]) at the in-situ ambient state
 *     (src/processes/airsea equilibrationTimescale, engine RF and CO₂*), local fraction τ_res/(τ_res + τ_eq,m),
 *     exported τ_eq/(τ_res + τ_eq); downstream realised within the horizon: exported × (1 − exp(−t/τ_eq,down)) with
 *     t = min(t_surface, horizon) and τ_eq,down = h_down·B/k_down (B = DIC/(RF·CO₂*) of the same water); deferred =
 *     the rest. Limits: a closed box (τ_res = ∞) realises everything locally; with no gas transfer (k = 0, τ_eq = ∞) a
 *     flushed box exports everything; a closed box with no gas transfer neither equilibrates nor exports, so the
 *     committed flux of such a month is HELD in the box (never realised; 0 in every other case).
 *
 *     Simplification: the receiving (downstream) water is the ambient water (same TA, S, T_eq), so the exported part
 *     is valued with the same β_m; mixing does not change committed totals (synthesis B6 rule 1), but a receiving water
 *     of different T, S or TA would change β (enter it as a different scenario if known).
 *
 * Ledgers (synthesis B6): L1 stocks (never called removal); L2 box anomaly (linear, per kg); L3 realised locally;
 * L4 committed; L5 exported; L5b realised downstream; L6 deferred; L7 durable (L4 with buried organic C × permanence);
 * L8 = the incremental (reef − control twin) framing of all of them; Lheld = held in a closed box with no gas transfer.
 * Identities: L3 + L5 + Lheld = L4, L5b + L6 = L5.
 */
import { fromTADIC, isocapnicSlope, seawaterDensity, validityWarnings, dicAtPCO2, type EngineOptions } from '../../engine';
import {
  airCO2,
  CONCENTRATION_FIELDS,
  engineConditions,
  engineNutrients,
  equilibrationTimescale,
  fastChemistry,
  gasTransferVelocity,
  gasTransferWarnings,
  getProcess,
  makeWaterState,
  zeroDeltas,
  type Atmosphere,
  type CarbonPool,
  type Deltas,
  type GasTransferOptions,
  type ParamValues,
  type ProcessId,
  type WaterState,
} from '../../processes';
import { accountingViews, type AccountingViews } from './accounting';
import { ALLOMETRIES, M_C, M_CACO3, MOL_C_PER_M2_PER_MG_C_PER_HA, getParam, paramValues } from './params';
import type { ReefMode, ReefScenario } from './scenario';

// ---------------------------------------------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------------------------------------------

/** Month lengths, d (February 28.25 so the year is 365.25 d). */
export const MONTH_DAYS: readonly number[] = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const MONTH_LABELS: readonly string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const YEAR_DAYS = 365.25;
/** Start of each month, days since 1 Jan 00:00. */
export const MONTH_START: readonly number[] = MONTH_DAYS.map((_, i) => MONTH_DAYS.slice(0, i).reduce((s, d) => s + d, 0));

export type ReefValues = Record<string, number>;

/** Time t mapped into the series' base year [days[0], days[0] + 365.25). */
function wrapToSeries(days: readonly number[], t: number): number {
  const t0 = days[0];
  return t0 + ((((t - t0) % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS);
}

/**
 * Linear interpolation of an annual (365.25 d) series at time t. Between the last sample and the first sample of the
 * next year: 'periodic' (default) interpolates across the gap; 'hold' keeps the last measured value (SeriesSpec.outside).
 */
export function periodicInterpolate(days: readonly number[], values: readonly number[], t: number, outside: 'periodic' | 'hold' = 'periodic'): number {
  const n = days.length;
  if (n === 0 || n !== values.length) throw new Error('A periodic series needs equal-length, non-empty days and values.');
  if (n === 1) return values[0];
  const t0 = days[0];
  let x = wrapToSeries(days, t);
  for (let i = 0; i < n - 1; i++) {
    if (x >= days[i] && x <= days[i + 1]) return values[i] + ((values[i + 1] - values[i]) * (x - days[i])) / (days[i + 1] - days[i]);
  }
  if (outside === 'hold') return values[n - 1];
  // wrap segment: from the last point to the first point of the next period
  const tl = days[n - 1];
  if (x < tl) x += YEAR_DAYS;
  return values[n - 1] + ((values[0] - values[n - 1]) * (x - tl)) / (t0 + YEAR_DAYS - tl);
}

/** True when time t (mapped into the series' year) lies outside the sampled span [first, last day]: not measured. */
export function outsideSeriesSpan(days: readonly number[], t: number): boolean {
  if (days.length === 0) return true;
  const x = wrapToSeries(days, t);
  return x > days[days.length - 1] + 1e-9;
}

function validateSeries(days: readonly number[], values: readonly number[], name: string): void {
  if (days.length === 0 || days.length !== values.length) throw new Error(`${name}: series needs equal-length, non-empty days and values.`);
  for (let i = 0; i < days.length; i++) {
    if (!Number.isFinite(days[i]) || !Number.isFinite(values[i])) throw new Error(`${name}: series point ${i} is not finite.`);
    if (i > 0 && !(days[i] > days[i - 1])) throw new Error(`${name}: series days must be strictly increasing.`);
  }
  if (days[days.length - 1] - days[0] >= YEAR_DAYS) throw new Error(`${name}: series must span less than one year.`);
}

/** Water temperature (°C) at time t (days since 1 Jan). */
export function temperatureAt(s: ReefScenario, v: ReefValues, t: number): number {
  const w = s.water.temperature;
  if (w.kind === 'cosine') {
    if (v.T_winter > v.T_summer) {
      throw new Error(`Seasonal minimum temperature (${v.T_winter} °C) exceeds the maximum (${v.T_summer} °C).`);
    }
    const mean = 0.5 * (v.T_summer + v.T_winter);
    const amp = 0.5 * (v.T_summer - v.T_winter);
    return mean + amp * Math.cos((2 * Math.PI * (t - v.t_peak)) / YEAR_DAYS);
  }
  return periodicInterpolate(w.days, w.values, t, w.outside);
}

/** Salinity at time t. */
export function salinityAt(s: ReefScenario, v: ReefValues, t: number): number {
  const w = s.water.salinity;
  return w.kind === 'param' ? v.S : periodicInterpolate(w.days, w.values, t, w.outside);
}

// ---------------------------------------------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------------------------------------------

export type TermId =
  | 'calcification'
  | 'shellDissolution'
  | 'cultchDissolution'
  | 'respiration'
  | 'biodepositBurial'
  | 'anaerobicPathways'
  | 'macroalgae'
  | 'otherBenthic'
  | 'netInorganic'
  | 'organicBurial';

export const TERM_INFO: Readonly<Record<TermId, { label: string; description: string }>> = {
  calcification: {
    label: 'Calcification (gross)',
    description: 'G = N·f_live·G_ind/M(CaCO₃) with seasonal weights; registry caco3_precipitation (−2 TA, −1 DIC per mol; P1).',
  },
  shellDissolution: {
    label: 'Live-shell dissolution',
    description:
      'f_diss·k_diss·S_live (reef-formed shell; k_diss = fraction of the standing stock lost per year); registry caco3_dissolution (P2). The rest of the loss is physical export (no vector).',
  },
  cultchDissolution: {
    label: 'Cultch (planted shell) dissolution',
    description:
      'f_diss·k_cultch·C_cultch; registry caco3_dissolution (P2). Imported cultch: minus its counterfactual dissolution f_cf,shell (shell that would have dissolved without the project earns no credit; booked in the control). Its provenance decides the cycle view.',
  },
  respiration: {
    label: 'Respiration + NH₄⁺ excretion attributed to oysters (additional)',
    description:
      'f_resp·max(0, R_C − (1 − ε_bur)·B_dep) by month, R_C = N·f_live·R_ind·Q10^((T−T_ref)/10)·RQ. R_ind is the reef-community dark O₂ flux per oyster (eddy covariance: oysters, associated fauna and sediment, including biodeposit remineralisation); the on-reef biodeposit remineralisation is booked in its own terms and subtracted, so the rest is an upper bound on the oysters’ own respiration. Registry bivalve_respiration (atomic O:N), excreted NH₄⁺ nitrified with f_nit (P9).',
  },
  biodepositBurial: {
    label: 'Biodeposit burial (incremental)',
    description: 'Additional burial ε_bur(1 − f_cf)·B_dep: avoided aerobic remineralisation (registry respiration_ammonium at C:N_dep, nitrified with f_nit).',
  },
  anaerobicPathways: {
    label: 'Anaerobic remineralisation (vs aerobic)',
    description: '(1 − ε_bur)·B_dep through denitrification (P10) and sulfate reduction with FeS₂/FeS burial (P15/P16) or re-oxidation (P13 + P14), minus aerobic remineralisation of the same C.',
  },
  macroalgae: {
    label: 'Macroalgal production buried (incremental)',
    description: 'P_mac·f_bur,mac through registry photosynthesis on nitrate / ammonium at the macroalgal C:N:P (P27).',
  },
  otherBenthic: {
    label: 'Other benthic flux (user-specified)',
    description: 'User ΔTA and ΔDIC (registry naoh_addition / acid_addition and airsea_co2 unit vectors). User-specified, not from the literature.',
  },
  netInorganic: {
    label: 'Inorganic C: new shell and shell loss (core)',
    description:
      'New shell retained in the cores, G_core = B_inorg + L_core (≥ max(0, B_inorg)), as calcification (P1); the shell lost, L_core, dissolved for the fraction f_diss (P2), the rest physical export. The cores cannot tell which shell was lost: it is booked as planted cultch (FOD p.6), so imported cultch subtracts its counterfactual dissolution f_cf,shell. f_diss = 1 and f_cf,shell = 0 give Fodrie’s netting ψ·B_inorg.',
  },
  organicBurial: {
    label: 'Organic C accumulation, credited (core)',
    description: 'B_org·(1 − f_cf): avoided aerobic remineralisation (registry respiration_ammonium at C:N_dep with f_nit, or CH₂O).',
  },
};

/** One registry process inside a ledger term or a box. Extents in mol m⁻² of footprint per month. */
export interface TermProcess {
  processId: ProcessId;
  params?: Partial<ParamValues>;
  label: string;
  extent: number[];
  /** carbon pool of the registry process ('external' = user-specified DIC) */
  pool: CarbonPool | 'external';
}

export interface LedgerSeries {
  alkalinity: number[];
  dic: number[];
  committed: number[];
  realizedLocal: number[];
  exported: number[];
  realizedDownstream: number[];
  deferred: number[];
  /** held in a closed box with no gas transfer: neither equilibrated nor exported, never realised (0 otherwise) */
  held: number[];
}

export interface LedgerTerm {
  id: TermId;
  label: string;
  description: string;
  processes: TermProcess[];
  /** mol m⁻² per month: water ΔTA, ΔDIC, and the atmospheric split (+ = removal) */
  monthly: LedgerSeries;
  /** annual water changes of every tracked species, mol m⁻² yr⁻¹ */
  deltas: Deltas;
  /**
   * annual totals, mol m⁻² yr⁻¹ (+ = removal for the atmospheric fields); committed = realizedLocal + exported + held,
   * exported = realizedDownstream + deferred
   */
  annual: {
    alkalinity: number;
    dic: number;
    committed: number;
    realizedLocal: number;
    exported: number;
    realizedDownstream: number;
    deferred: number;
    held: number;
    durable: number;
  };
  /** fraction of the term that persists over the horizon (L7) */
  durability: number;
}

export interface ReefMonth {
  index: number;
  label: string;
  days: number;
  midDay: number;
  temperature: number;
  salinity: number;
  /** temperature at which the anomaly equilibrates, T(t + lag) */
  temperatureEq: number;
  alkalinity: number;
  /** in-situ ambient water (τ_eq is evaluated here) */
  dicAmbient: number;
  pCO2Ambient: number;
  /** pCO₂ of water in equilibrium with the air at T_eq (engine convention), µatm */
  pCO2Equilibrium: number;
  dicEquilibrium: number;
  /** (∂DIC/∂TA) at constant pCO₂ at the equilibration state */
  beta: number;
  /** ψ = 2β − 1 at the equilibration state (used for accounting) */
  psi: number;
  /** ψ of the ambient water at its in-situ pCO₂ (shown for contrast only; synthesis H8) */
  psiInSitu: number;
  kCmPerHour: number;
  tauEq: number;
  revelleFactor: number;
  co2Ambient: number;
  /** B = DIC/(RF·[CO₂*]): slow-down of CO₂ equilibration relative to an inert gas */
  bufferSlowdown: number;
  kDownCmPerHour: number;
  tauDown: number;
  /**
   * Split of the month's committed flux; fractionLocal + fractionExported + fractionHeld = 1. Realised in the box
   * τ_res/(τ_res + τ_eq) (1 in a closed box); flushed out unequilibrated τ_eq/(τ_res + τ_eq) (1 with no gas transfer);
   * held (never realised) 1 only in a closed box with no gas transfer (τ_res = τ_eq = ∞), 0 otherwise.
   */
  fractionLocal: number;
  fractionExported: number;
  fractionHeld: number;
  /** share of the EXPORTED part realised downstream within min(t_surface, horizon): 1 − exp(−t/τ_eq,down) */
  fractionDownstream: number;
  /** share of the year's calcification / production in this month (Σ = 1) */
  seasonalWeight: number;
  /**
   * The time lies outside the sampled span of a temperature / salinity SERIES (not measured: held or interpolated
   * across the gap, SeriesSpec.outside): temperature at mid-month, temperatureEq at mid-month + lag, salinity at
   * mid-month. Always false for parameterised water (cosine temperature, constant S).
   */
  outsideData: { temperature: boolean; temperatureEq: boolean; salinity: boolean };
}

/** L1: stocks (mol C or mol S/N per m² of footprint per year). Storage, never removal. */
export interface StockLedger {
  /** CaCO₃ formed (mechanistic: N·f_live·G_ind; core: the new shell retained in the cores, G_core = B_inorg + L_core) */
  grossCalcification: number;
  /** CaCO₃ dissolved on the reef (live shell + cultch; core: f_diss × the shell lost, L_core) */
  dissolved: number;
  netCalcification: number;
  shellLoss: number;
  shellExported: number;
  shellStockChange: number;
  /**
   * CaCO₃ of imported cultch that would have dissolved without the project (dissolved on the reef × f_cf,shell), booked
   * in the control (counterfactual); 0 for reef-formed cultch
   */
  dissolvedCounterfactual: number;
  organicBuried: number;
  organicBuriedIncremental: number;
  /** reef-community dark respiration from R_ind (R_ind·RQ), mol C (mechanistic; NaN in core mode) */
  communityRespiration: number;
  /** the part attributed to the oysters: community respiration − on-reef biodeposit remineralisation, ≥ 0 by month */
  oysterRespiration: number;
  /** f_resp × oyster respiration */
  respiredAdditional: number;
  biodeposition: number;
  macroalgalNPP: number;
  macroalgalBuried: number;
  macroalgalExported: number;
  sulfurBuried: number;
  nitrogenRemovedN2: number;
  /** standing live shell, kg shell m⁻² */
  liveShellStock: number;
  /** planted cultch inventory, mol C m⁻² */
  cultchInventory: number;
}

/**
 * L2: linear box anomaly (reef fluxes diluted by the box area fraction), month-end values. A flushed box reports its
 * periodic state (the annual cycle it settles into, about 3·τ_res after the reef starts); a closed box (τ_res = ∞), whose
 * TA anomaly has no periodic state, reports its first year from zero (the reef starts on 1 January).
 */
export interface AnomalyLedger {
  areaFraction: number;
  /** τ_res = ∞: the first year from zero instead of the periodic state */
  closed: boolean;
  /** µmol kg⁻¹ */
  alkalinity: number[];
  dic: number[];
  /** potential uptake of the anomaly (µmol kg⁻¹, + = will take up CO₂) */
  potentialUptake: number[];
  pH: number[];
  pCO2: number[];
  omegaCalcite: number[];
  maxAbsAlkalinity: number;
}

export interface AtmosphericLedger {
  /** mol C m⁻² yr⁻¹ of footprint, incremental reef − control, POSITIVE = REMOVAL FROM THE ATMOSPHERE */
  L3: number;
  L4: number;
  L5: number;
  L5b: number;
  L6: number;
  L7: number;
  /**
   * Part of L4 held in a closed box with no gas transfer (τ_res = ∞ and k = 0 in that month): it neither equilibrates
   * nor leaves, so it is never realised. Exactly 0 in every other case. L3 + L5 + Lheld = L4.
   */
  Lheld: number;
  monthly: { L3: number[]; L4: number[]; L5: number[]; L5b: number[]; L6: number[]; L7: number[]; Lheld: number[] };
}

export interface ReefModelInput {
  scenario: ReefScenario;
  options: EngineOptions;
  atmosphere: Atmosphere;
  /** parameter values overriding the scenario's deterministic values (a Monte Carlo draw) */
  values?: ReefValues;
  /** named fixed-ψ override: adds a second ledger with β = (1 + ψ)/2 in every month (the computed one is kept) */
  psiOverride?: number | null;
  /** compute L2 and display-only diagnostics (default true; Monte Carlo passes false) */
  detail?: boolean;
}

export interface ReefModelResult {
  scenarioId: string;
  label: string;
  mode: ReefMode;
  values: ReefValues;
  options: EngineOptions;
  atmosphere: Atmosphere;
  months: ReefMonth[];
  terms: LedgerTerm[];
  L1: StockLedger;
  L2?: AnomalyLedger;
  atmospheric: AtmosphericLedger;
  /** L8: all atmospheric terms are incremental (reef − control twin); this restates the two headline numbers */
  L8: { committed: number; realizedLocal: number; description: string };
  psiOverride?: { value: number; atmospheric: AtmosphericLedger; committedByTerm: Record<string, number> };
  accounting: AccountingViews;
  summary: {
    /** ψ and β weighted by the month distribution of the carbonate term */
    psiWeighted: number;
    betaWeighted: number;
    psiInSituWeighted: number;
    tauEqMean: number;
    tauDownMean: number;
    /** committed-flux-weighted local fraction (L3/L4 when L4 ≠ 0) */
    fractionLocal: number;
    /** seasonal weights of the carbonate term used for the weighted ψ */
    carbonateWeights: number[];
  };
  units: {
    /** multiply per-footprint values by this to get per m² of live-oyster structure (1/f_live) */
    perStructureFactor: number;
    /** multiply per-m² values by this to get per reef (A_reef) */
    perReefFactor: number;
    molCPerM2PerMgCPerHa: number;
  };
  /** reef-box and control-box processes (positive extents) for the Module 3 box run */
  boxProcesses: { reef: TermProcess[]; control: TermProcess[] };
  checks: {
    /**
     * ΣΔDIC + incremental CaCO₃ (net calcification + the counterfactual dissolution booked in the control) + net
     * organic C stored − user DIC (mol C m⁻² yr⁻¹): 0 to round-off
     */
    carbonResidual: number;
    /** ΔTA − (2ΔCa + ΔNH₄ − ΔNO₃ − ΔPO₄ − 2ΔSO₄) − user TA (Wolf-Gladrow et al. 2007): 0 to round-off */
    alkalinityResidual: number;
    /** max |L3 + L5 + Lheld − L4|, |L5b + L6 − L5| */
    splitResidual: number;
    /** max |Σ terms − (reef box − control box)| over all species */
    decompositionResidual: number;
  };
  warnings: string[];
  /** MISSING (MA) parameters in use with their values, plus the scenario flags */
  flags: string[];
}

// ---------------------------------------------------------------------------------------------------------------
// Active parameters
// ---------------------------------------------------------------------------------------------------------------

/** Ids of the parameters that affect this scenario's per-m² outputs (sampled in the Monte Carlo). */
export function activeParamIds(s: ReefScenario): string[] {
  const sw = s.switches;
  const ids = new Set<string>();
  const add = (...xs: string[]) => xs.forEach((x) => ids.add(x));
  // site & water
  add('h', 'tau_res', 'TA_amb', 'T_eq_lag', 'NH4_amb', 'PO4_amb', 'Si_amb');
  add(sw.gasTransfer.mode === 'k600' ? 'k600' : 'U10');
  if (s.water.temperature.kind === 'cosine') add('T_summer', 'T_winter', 't_peak');
  if (s.water.salinity.kind === 'param') add('S');
  if (s.water.carbonate.kind === 'pco2Offset') add('dpCO2_amb');
  // policy, downstream, accounting views
  add('horizon', 'h_down', 'k600_down', 't_surface', 'f_team', 'f_shell_cf_diss', 'avoidedEmission', 'other_dTA', 'other_dDIC');
  add('f_diss', 'f_cf', 'p_OC');
  if (s.mode === 'core') {
    add('B_inorg', 'B_org', 'L_core');
    if (sw.coreOrganicVector === 'aerobic') add('CN_dep', 'f_nit');
    if (s.season.kind === 'temperature') add('T_calc_min');
  } else {
    add('f_live', 'N', 'H', 'allomFactor', 'f_CaCO3');
    if (sw.calcificationInput === 'direct') add('G_ind');
    else add('dHdt');
    if (s.season.kind === 'temperature') add('T_calc_min');
    add('R_ind', 'Q10', 'T_ref', 'RQ', 'ON', 'b_dep', 'CN_dep', 'eps_bur', 'w_aer', 'w_den', 'w_SR', 'f_pyr', 'f_FeS2', 'f_nit');
    add('k_diss', 'C_cultch', 'k_cultch', 'P_mac', 'CN_mac', 'CP_mac', 'f_NO3_mac', 'mac_resp', 'mac_exp', 'mac_bur', 'f_resp');
  }
  for (const id of s.inactive ?? []) ids.delete(id);
  for (const c of s.correlations) if (ids.has(c.a) && ids.has(c.b)) ids.add(c.rho);
  return s.params.filter((p) => ids.has(p.id)).map((p) => p.id);
}

/**
 * Ids of parameters that change DISPLAYED results without entering the per-m² ledger (not sampled in the Monte
 * Carlo): A_reef (per-reef totals) and, in mechanistic mode, NO3_amb (inflow nitrate of the box-model run, which feeds
 * denitrification there). Their MISSING (MA) values are flagged like those of the active parameters.
 */
export function displayParamIds(s: ReefScenario): string[] {
  const ids = ['A_reef', ...(s.mode === 'mechanistic' ? ['NO3_amb'] : [])];
  const inactive = new Set(s.inactive ?? []);
  const active = new Set(activeParamIds(s));
  return ids.filter((id) => !inactive.has(id) && !active.has(id) && s.params.some((p) => p.id === id));
}

/** Fraction of each month with oysters present (scenario.presence, default 1). */
function presenceOf(s: ReefScenario): number[] {
  const p = s.presence;
  if (!p) return new Array<number>(12).fill(1);
  if (p.length !== 12 || !p.every((x) => Number.isFinite(x) && x >= 0 && x <= 1)) {
    throw new Error('Oyster presence needs 12 monthly fractions in [0, 1].');
  }
  return [...p];
}

// ---------------------------------------------------------------------------------------------------------------
// Months
// ---------------------------------------------------------------------------------------------------------------

function ambientBase(v: ReefValues): Partial<WaterState> {
  return { nitrate: v.NO3_amb, ammonium: v.NH4_amb, phosphate: v.PO4_amb, silicate: v.Si_amb };
}

function gasTransferFor(s: ReefScenario, v: ReefValues): { options: GasTransferOptions; wind: number } {
  const g = s.switches.gasTransfer;
  if (g.mode === 'k600') return { options: { method: 'fixed', k600: v.k600 }, wind: 0 };
  return { options: { method: g.method, depth: v.h }, wind: v.U10 };
}

function computeMonths(s: ReefScenario, v: ReefValues, input: ReefModelInput, warnings: string[]): ReefMonth[] {
  const opts = input.options;
  const atm = input.atmosphere;
  const gt = gasTransferFor(s, v);
  const gtDown: GasTransferOptions = { method: 'fixed', k600: v.k600_down };
  const tauRes = v.tau_res;
  const tEff = Math.min(v.t_surface, v.horizon * YEAR_DAYS);
  const TA = v.TA_amb;
  if (!(TA > 0)) throw new Error(`Ambient TA must be > 0 µmol/kg (got ${TA}).`);
  if (!(v.h > 0)) throw new Error(`Water depth must be > 0 m (got ${v.h}).`);
  if (!(tauRes > 0)) throw new Error(`Residence time must be > 0 d or Infinity (got ${tauRes}).`);
  const tSeries = s.water.temperature.kind === 'series' ? s.water.temperature.days : null;
  const sSeries = s.water.salinity.kind === 'series' ? s.water.salinity.days : null;
  const months: ReefMonth[] = [];
  for (let m = 0; m < 12; m++) {
    const days = MONTH_DAYS[m];
    const mid = MONTH_START[m] + days / 2;
    const T = temperatureAt(s, v, mid);
    const Teq = temperatureAt(s, v, mid + v.T_eq_lag);
    const S = salinityAt(s, v, mid);
    const outsideData = {
      temperature: tSeries ? outsideSeriesSpan(tSeries, mid) : false,
      temperatureEq: tSeries ? outsideSeriesSpan(tSeries, mid + v.T_eq_lag) : false,
      salinity: sSeries ? outsideSeriesSpan(sSeries, mid) : false,
    };
    const base = { ...ambientBase(v), salinity: S, alkalinity: TA };
    // equilibration state: ambient TA at T_eq in equilibrium with the air
    const wEq = makeWaterState({ ...base, temperature: Teq, dic: 0 });
    const condEq = engineConditions(wEq);
    const nutEq = engineNutrients(wEq, opts);
    const airEq = airCO2(atm, wEq, opts);
    const dicEq = dicAtPCO2(TA, airEq.pCO2Equilibrium, condEq, nutEq, opts);
    const beta = isocapnicSlope(TA, dicEq, condEq, nutEq, opts);
    // in-situ ambient state
    const wAmb0 = makeWaterState({ ...base, temperature: T, dic: 0 });
    let dicAmb: number;
    let pCO2Amb: number;
    const carb = s.water.carbonate;
    if (carb.kind === 'pco2Offset') {
      const air = T === Teq ? airEq : airCO2(atm, wAmb0, opts);
      pCO2Amb = air.pCO2Equilibrium + v.dpCO2_amb;
      if (!(pCO2Amb > 0)) throw new Error(`Ambient pCO₂ must be > 0 µatm (got ${pCO2Amb} in ${MONTH_LABELS[m]}).`);
      dicAmb = dicAtPCO2(TA, pCO2Amb, engineConditions(wAmb0), engineNutrients(wAmb0, opts), opts);
    } else {
      dicAmb = carb.dic;
      pCO2Amb = NaN;
    }
    const wAmb: WaterState = { ...wAmb0, dic: dicAmb };
    if (Number.isNaN(pCO2Amb)) pCO2Amb = fastChemistry(wAmb, opts).pCO2;
    const k = gasTransferVelocity(gt.wind, T, S, gt.options);
    const eq = equilibrationTimescale(wAmb, k.kMPerDay, v.h, opts);
    const kd = gasTransferVelocity(0, T, S, gtDown);
    const tauDown = kd.kMPerDay > 0 ? (v.h_down * eq.slowdownVsInertGas) / kd.kMPerDay : Infinity;
    const tauEq = eq.tau;
    // split of the committed flux: realised in the box, flushed out unequilibrated, or (closed box with no gas
    // transfer: nothing equilibrates and nothing leaves) held in the box, never realised
    let fLocal: number;
    let fHeld = 0;
    if (Number.isFinite(tauEq)) fLocal = Number.isFinite(tauRes) ? tauRes / (tauRes + tauEq) : 1;
    else {
      fLocal = 0;
      if (!Number.isFinite(tauRes)) fHeld = 1;
    }
    const fExported = 1 - fLocal - fHeld;
    let fDown: number;
    if (tEff === Infinity) fDown = Number.isFinite(tauDown) ? 1 : 0;
    else fDown = tEff > 0 && Number.isFinite(tauDown) ? -Math.expm1(-tEff / tauDown) : 0;
    months.push({
      index: m,
      label: MONTH_LABELS[m],
      days,
      midDay: mid,
      temperature: T,
      salinity: S,
      temperatureEq: Teq,
      alkalinity: TA,
      dicAmbient: dicAmb,
      pCO2Ambient: pCO2Amb,
      pCO2Equilibrium: airEq.pCO2Equilibrium,
      dicEquilibrium: dicEq,
      beta,
      psi: 2 * beta - 1,
      psiInSitu: eq.psi,
      kCmPerHour: k.kCmPerHour,
      tauEq,
      revelleFactor: eq.revelleFactor,
      co2Ambient: eq.co2,
      bufferSlowdown: eq.slowdownVsInertGas,
      kDownCmPerHour: kd.kCmPerHour,
      tauDown,
      fractionLocal: fLocal,
      fractionExported: fExported,
      fractionHeld: fHeld,
      fractionDownstream: fDown,
      seasonalWeight: 0,
      outsideData,
    });
  }
  const noTransfer = months.filter((mo) => !Number.isFinite(mo.tauEq)).map((mo) => mo.label);
  if (noTransfer.length > 0) {
    const which = noTransfer.length === 12 ? 'every month' : noTransfer.join(', ');
    warnings.push(
      Number.isFinite(tauRes)
        ? `Gas-transfer velocity is 0 in ${which}: nothing equilibrates in the box there, so the committed flux of those months is flushed out unequilibrated (exported, L5).`
        : `Closed box (τ_res = ∞) with a gas-transfer velocity of 0 in ${which}: the committed flux of those months neither equilibrates nor leaves the box, so it is never realised (held in the box; not in L3, L5 or L5b).`,
    );
  }
  return months;
}

function seasonalWeights(s: ReefScenario, v: ReefValues, months: ReefMonth[], warnings: string[]): number[] {
  let raw: number[];
  if (s.season.kind === 'weights') {
    const w = s.season.weights;
    if (w.length !== 12 || !w.every((x) => Number.isFinite(x) && x >= 0)) throw new Error('Seasonal weights need 12 finite values ≥ 0.');
    raw = [...w];
  } else {
    raw = months.map((mo) => mo.days * Math.max(0, mo.temperature - v.T_calc_min));
  }
  const total = raw.reduce((a, b) => a + b, 0);
  if (!(total > 0)) {
    warnings.push(
      s.season.kind === 'temperature'
        ? `Temperature never exceeds the calcification threshold (${v.T_calc_min} °C): calcification and macroalgal production are spread uniformly over the year.`
        : 'Seasonal weights are all zero: spread uniformly over the year.',
    );
    return months.map((mo) => mo.days / YEAR_DAYS);
  }
  return raw.map((x) => x / total);
}

// ---------------------------------------------------------------------------------------------------------------
// Process extents and ledger terms
// ---------------------------------------------------------------------------------------------------------------

const zeros12 = () => new Array<number>(12).fill(0);

function proc(processId: ProcessId, label: string, extent: number[], params?: Partial<ParamValues>, pool?: TermProcess['pool']): TermProcess {
  return { processId, label, extent, params, pool: pool ?? getProcess(processId).carbonPool };
}

/** extent(month) = a × b(month). */
function scaled(xs: readonly number[], f: number): number[] {
  return xs.map((x) => x * f);
}

interface Built {
  terms: { id: TermId; durability: number; processes: TermProcess[] }[];
  reef: TermProcess[];
  control: TermProcess[];
  L1: StockLedger;
  /** month distribution of the carbonate term (weights for ψ̄) */
  carbonateWeights: number[];
}

function omParams(v: ReefValues): Partial<ParamValues> {
  // biodeposit-like organic matter: C:N from the parameter, N:P Redfield (16), carbohydrate oxidation state
  return { C: v.CN_dep, N: 1, P: 1 / 16, zC: 0 };
}

const CH2O: Partial<ParamValues> = { C: 1, N: 0, P: 0, zC: 0 };

function userTerm(v: ReefValues): { processes: TermProcess[]; reef: TermProcess[] } {
  const ta = MONTH_DAYS.map((d) => (v.other_dTA * d) / YEAR_DAYS);
  const dic = MONTH_DAYS.map((d) => (v.other_dDIC * d) / YEAR_DAYS);
  const list: TermProcess[] = [];
  if (v.other_dTA > 0) list.push(proc('naoh_addition', 'User TA flux (+)', ta));
  else if (v.other_dTA < 0) list.push(proc('acid_addition', 'User TA flux (−)', scaled(ta, -1)));
  if (v.other_dDIC !== 0) list.push(proc('airsea_co2', 'User DIC flux', dic, undefined, 'external'));
  return { processes: list, reef: list };
}

/**
 * Shares of one share group (params.ts shareGroup) as used by the ledger, summing to 1. When the values do not sum to
 * 1 (deterministic run after an edit; a Monte Carlo draw always sums to 1), the rule of the sampler and of the
 * medians applies: members with a Dirichlet distribution fill the remainder left by the other members (fixed, or
 * drawn on their own), which keep their values. Without such a split, or when the other members alone exceed 1, all
 * shares are scaled proportionally. Either way a warning says so. `what` names the group in messages.
 */
function groupShares(s: ReefScenario, v: ReefValues, ids: readonly string[], what: string, warnings: string[]): number[] {
  const xs = ids.map((id) => v[id]);
  const total = xs.reduce((a, b) => a + b, 0);
  if (!(total > 0) || xs.some((x) => !(x >= 0))) throw new Error(`${what} must be ≥ 0 with a positive sum.`);
  if (Math.abs(total - 1) <= 1e-6) return xs;
  const drawn = ids.map((id) => s.params.find((p) => p.id === id)?.dist.kind === 'dirichlet');
  const heldSum = xs.reduce((a, x, i) => (drawn[i] ? a : a + x), 0);
  const drawnSum = xs.reduce((a, x, i) => (drawn[i] ? a + x : a), 0);
  if (drawn.some((d) => d) && drawn.some((d) => !d) && heldSum <= 1 + 1e-12 && drawnSum > 0) {
    const f = Math.max(0, 1 - heldSum) / drawnSum;
    const held = ids.filter((_, i) => !drawn[i]).map((id) => `${getParam(s.params, id).symbol} = ${formatValue(v[id])}`);
    warnings.push(
      `${what} sum to ${total.toPrecision(6)}; ${held.join(', ')} kept ${held.length > 1 ? 'their values' : 'its value'} and the other shares were scaled to fill the remainder ${formatValue(Math.max(0, 1 - heldSum))} (as in the Monte Carlo).`,
    );
    return xs.map((x, i) => (drawn[i] ? x * f : x));
  }
  warnings.push(`${what} sum to ${total.toPrecision(6)}; they were normalised to 1.`);
  return xs.map((x) => x / total);
}

/** Macroalgal fate shares (respired, exported, buried): one partition of the production, summing to 1. */
function macroalgalFates(s: ReefScenario, v: ReefValues, nppAnnual: number, warnings: string[]): { respired: number; exported: number; buried: number } {
  if (nppAnnual === 0) return { respired: v.mac_resp, exported: v.mac_exp, buried: v.mac_bur }; // no production: the shares carry nothing
  const [respired, exported, buried] = groupShares(s, v, ['mac_resp', 'mac_exp', 'mac_bur'], 'Macroalgal fate shares (respired, exported, buried)', warnings);
  return { respired, exported, buried };
}

function buildMechanistic(s: ReefScenario, v: ReefValues, months: ReefMonth[], w: number[], warnings: string[]): Built {
  const allom = ALLOMETRIES[s.switches.allometry];
  if (!allom) throw new Error(`Unknown allometry "${String(s.switches.allometry)}".`);
  const nEff = v.N * v.f_live;
  // an inactive H (shell height not given, e.g. Chen) is no height, whatever value the base registry carries
  const heightKnown = Number.isFinite(v.H) && !(s.inactive ?? []).includes('H');
  const shellPerOyster = heightKnown ? v.allomFactor * allom.a * Math.pow(Math.max(0, v.H), allom.b) : NaN; // g shell
  let gInd: number;
  if (s.switches.calcificationInput === 'direct') gInd = v.G_ind;
  else {
    if (!heightKnown) throw new Error('The allometric calcification input needs a shell height H.');
    const h0 = Math.max(0, v.H - v.dHdt);
    gInd = v.f_CaCO3 * v.allomFactor * allom.a * (Math.pow(Math.max(0, v.H), allom.b) - Math.pow(h0, allom.b));
  }
  if (heightKnown && s.switches.allometry === 'tomasetti2023' && v.H < 60) {
    warnings.push(`Shell height ${v.H.toFixed(1)} mm is below the ≈60 mm lower end of the Tomasetti et al. (2023) allometry fit (synthesis C2).`);
  }
  const presence = presenceOf(s);
  const gAnnual = (nEff * gInd) / M_CACO3; // mol CaCO3 m⁻² yr⁻¹
  const liveShellCaCO3 = heightKnown ? (nEff * shellPerOyster * v.f_CaCO3) / M_CACO3 : 0; // mol m⁻²
  if (!heightKnown && v.k_diss > 0) warnings.push('Shell height is not given: the live-shell stock and its loss (k_diss) are not modelled.');
  const cultch = v.C_cultch * MOL_C_PER_M2_PER_MG_C_PER_HA; // mol C m⁻²
  const yearFrac = MONTH_DAYS.map((d) => d / YEAR_DAYS);

  // shell: gross calcification; losses are fractions of the standing stocks per year (stocks held constant over the year)
  const calc = w.map((x) => gAnnual * x);
  const liveLoss = yearFrac.map((f, m) => v.k_diss * liveShellCaCO3 * f * presence[m]);
  const cultchLoss = yearFrac.map((f) => v.k_cultch * cultch * f);
  const dissLive = scaled(liveLoss, v.f_diss);
  const dissCultch = scaled(cultchLoss, v.f_diss);
  // imported cultch: the fraction f_cf,shell would have dissolved without the project, so its dissolution here earns
  // no uptake credit; that counterfactual dissolution is booked in the control (REEF_MODEL.md §3)
  const importedCultch = s.switches.cultchProvenance === 'imported';
  const cfCultch = importedCultch ? scaled(dissCultch, v.f_shell_cf_diss) : zeros12();

  // biodeposition first (Q10 from T_ref): its on-reef remineralisation is part of the reef dark O₂ flux R_ind
  const tFac = months.map((mo) => Math.pow(v.Q10, (mo.temperature - v.T_ref) / 10));
  const B = months.map((mo, m) => (nEff * v.b_dep * tFac[m] * mo.days * presence[m] * 1e-3) / M_C); // mol C deposited
  const rRm = scaled(B, 1 - v.eps_bur); // remineralised on the reef

  // respiration: R_ind is the slope of the reef-community dark O₂ flux on oyster density (oysters, associated fauna and
  // sediment, including the on-reef biodeposit remineralisation booked in its own terms below). The respiration
  // attributed to the oysters is the rest, ≥ 0 by month (an upper bound on their own respiration); f_resp applies to it.
  const rC = months.map((mo, m) => nEff * v.R_ind * tFac[m] * mo.days * presence[m] * 1e-3 * v.RQ); // mol C, community
  const rCoy = rC.map((x, m) => Math.max(0, x - rRm[m]));
  const clipped = MONTH_LABELS.filter((_, m) => rC[m] - rRm[m] < 0);
  if (clipped.length > 0) {
    warnings.push(
      `The on-reef remineralisation of biodeposits, (1 − ε_bur)·B_dep, exceeds the reef dark O₂ flux × RQ (R_ind, a community flux that already contains it) in ${clipped.join(', ')}: the respiration attributed to oysters is set to 0 there (R_ind and b_dep are inconsistent).`,
    );
  }
  const respExt = scaled(rCoy, v.f_resp);
  const respParams = { RQ: v.RQ, ON: v.ON };
  const nExPerC = getProcess('bivalve_respiration').vector(respParams).ammonium;
  const resNit = scaled(respExt, nExPerC * v.f_nit);

  // pathway split (a fixed member keeps its value, as in the Monte Carlo)
  const [wa, wd, ws] = groupShares(s, v, ['w_aer', 'w_den', 'w_SR'], 'Remineralisation pathway shares', warnings);
  const om = omParams(v);
  const nPerC = getProcess('respiration_ammonium').vector(om).ammonium; // N released per C
  const dB = scaled(B, v.eps_bur * (1 - v.f_cf)); // additional burial
  const rCf = scaled(B, 1 - v.eps_bur * v.f_cf); // remineralised in the counterfactual

  const aerReef = scaled(rRm, wa);
  const den = scaled(rRm, wd);
  const srPyr = scaled(rRm, ws * v.f_pyr * v.f_FeS2);
  const srFeS = scaled(rRm, ws * v.f_pyr * (1 - v.f_FeS2));
  const srReox = scaled(rRm, ws * (1 - v.f_pyr));
  const sulfidePerC = getProcess('sulfate_reduction').vector(om).sulfide;
  const reox = scaled(srReox, sulfidePerC);
  const nitReef = scaled(rRm, v.f_nit * nPerC);
  const nitCf = scaled(rCf, v.f_nit * nPerC);
  const denParams = { ...om, fN2: 0 };
  if (wd > 0 && v.NO3_amb <= 0 && v.eps_bur < 1 && B.some((x) => x > 0)) {
    warnings.push('Denitrification needs nitrate from outside the boundary (synthesis P10–P11), but the ambient nitrate is 0: the linear ledger still books it; the box run will be nitrate-limited.');
  }

  // macroalgae (buried fraction only has a net vector; the fate shares are normalised to sum 1)
  const nppAnnual = v.P_mac * YEAR_DAYS;
  const npp = w.map((x) => nppAnnual * x);
  const fates = macroalgalFates(s, v, nppAnnual, warnings);
  const macBur = scaled(npp, fates.buried);
  const macParams = { C: v.CP_mac, N: v.CP_mac / v.CN_mac, P: 1, zC: 0 };
  const macNO3 = scaled(macBur, v.f_NO3_mac);
  const macNH4 = scaled(macBur, 1 - v.f_NO3_mac);

  const user = userTerm(v);

  // reef box: every reef process with its own (positive) extent
  const P = {
    calc: proc('caco3_precipitation', 'Calcification', calc),
    dissLive: proc('caco3_dissolution', 'Live-shell dissolution', dissLive),
    dissCultch: proc('caco3_dissolution', 'Cultch dissolution', dissCultch),
    resp: proc('bivalve_respiration', 'Oyster respiration + NH₄⁺ excretion', respExt, respParams),
    respNit: proc('nitrification', 'Nitrification of excreted NH₄⁺', resNit),
    aerReef: proc('respiration_ammonium', 'Aerobic remineralisation (reef)', aerReef, om),
    den: proc('denitrification', 'Denitrification (external NO₃⁻)', den, denParams),
    srPyr: proc('sulfate_reduction_pyrite', 'Sulfate reduction, FeS₂ buried', srPyr, om),
    srFeS: proc('sulfate_reduction_fes', 'Sulfate reduction, FeS buried', srFeS, om),
    srReox: proc('sulfate_reduction', 'Sulfate reduction, sulfide re-oxidised', srReox, om),
    reox: proc('sulfide_oxidation', 'Sulfide re-oxidation', reox),
    nitReef: proc('nitrification', 'Nitrification of remineralised NH₄⁺ (reef)', nitReef),
    macNO3: proc('photosynthesis_nitrate', 'Macroalgal production on NO₃⁻ (buried part)', macNO3, macParams),
    macNH4: proc('photosynthesis_ammonium', 'Macroalgal production on NH₄⁺ (buried part)', macNH4, macParams),
  };
  // In the box run, sulfate reduction with complete re-oxidation is applied as its exact registry equivalent,
  // aerobic respiration of the same matter (P13 + P14 = P5; synthesis A1, A3 rule 1): the box's substrate guard would
  // otherwise starve the re-oxidation of sulfide that is produced and consumed at the same rate.
  const srReoxBox = proc('respiration_ammonium', 'Sulfate reduction with complete re-oxidation (≡ aerobic, P13 + P14)', srReox, om);
  const reef = [P.calc, P.dissLive, P.dissCultch, P.resp, P.respNit, P.aerReef, P.den, P.srPyr, P.srFeS, srReoxBox, P.nitReef, P.macNO3, P.macNH4, ...user.reef];
  const control = [
    proc('respiration_ammonium', 'Aerobic remineralisation (counterfactual)', rCf, om),
    proc('nitrification', 'Nitrification of remineralised NH₄⁺ (counterfactual)', nitCf),
  ];
  const cultchTerm = [P.dissCultch];
  if (importedCultch) {
    control.push(proc('caco3_dissolution', 'Counterfactual dissolution of the imported cultch (f_cf,shell)', cfCultch));
    cultchTerm.push(proc('caco3_dissolution', 'Minus counterfactual dissolution of the same shell (f_cf,shell)', scaled(cfCultch, -1)));
  }

  // incremental ledger terms (signed composites of the same registry processes)
  const anaerobicAer = scaled(rRm, -(wd + ws));
  const terms: Built['terms'] = [
    { id: 'calcification', durability: 1, processes: [P.calc] },
    { id: 'shellDissolution', durability: 1, processes: [P.dissLive] },
    { id: 'cultchDissolution', durability: 1, processes: cultchTerm },
    { id: 'respiration', durability: 1, processes: [P.resp, P.respNit] },
    {
      id: 'biodepositBurial',
      durability: v.p_OC,
      processes: [
        proc('respiration_ammonium', 'Avoided aerobic remineralisation of the additional burial', scaled(dB, -1), om),
        proc('nitrification', 'Avoided nitrification of its NH₄⁺', scaled(dB, -v.f_nit * nPerC)),
      ],
    },
    {
      id: 'anaerobicPathways',
      durability: 1,
      processes: [P.den, P.srPyr, P.srFeS, P.srReox, P.reox, proc('respiration_ammonium', 'Minus aerobic remineralisation of the same C', anaerobicAer, om)],
    },
    { id: 'macroalgae', durability: v.p_OC, processes: [P.macNO3, P.macNH4] },
  ];
  if (user.processes.length > 0) terms.push({ id: 'otherBenthic', durability: 1, processes: user.processes });

  // stocks
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const sulfurBuried = sumSulfurBuried([P.srPyr, P.srFeS]);
  const L1: StockLedger = {
    grossCalcification: sum(calc),
    dissolved: sum(dissLive) + sum(dissCultch),
    netCalcification: sum(calc) - sum(dissLive) - sum(dissCultch),
    shellLoss: sum(liveLoss) + sum(cultchLoss),
    shellExported: (1 - v.f_diss) * (sum(liveLoss) + sum(cultchLoss)),
    shellStockChange: sum(calc) - sum(liveLoss) - sum(cultchLoss),
    dissolvedCounterfactual: sum(cfCultch),
    organicBuried: v.eps_bur * sum(B) + sum(macBur),
    organicBuriedIncremental: sum(dB) + sum(macBur),
    communityRespiration: sum(rC),
    oysterRespiration: sum(rCoy),
    respiredAdditional: sum(respExt),
    biodeposition: sum(B),
    macroalgalNPP: sum(npp),
    macroalgalBuried: sum(macBur),
    macroalgalExported: sum(npp) * fates.exported,
    sulfurBuried,
    nitrogenRemovedN2: sum(den) * -getProcess('denitrification').vector(denParams).nitrate,
    liveShellStock: heightKnown ? (nEff * shellPerOyster) / 1000 : NaN,
    cultchInventory: cultch,
  };
  return { terms, reef, control, L1, carbonateWeights: w };
}

/** mol S buried = −(ΔSO₄ + ΔH₂S) of the burial processes (registry vectors). */
function sumSulfurBuried(list: TermProcess[]): number {
  let s = 0;
  for (const p of list) {
    const vec = getProcess(p.processId).vector(p.params);
    const perExtent = -(vec.sulfateExcess + vec.sulfide);
    for (const x of p.extent) s += x * perExtent;
  }
  return s;
}

/**
 * Shell-to-carbon factors, g C per g of carbonate (synthesis H6). 'fodrie' is the basis of the cored values: the
 * authors' Dryad workbook takes 0.11 of the CaCO₃ mass of each core section (and of the planted cultch), although FOD
 * p.3 prints 0.95 × 0.111 = 0.1055. The other options rescale the cored inorganic C from 0.11: 'whole-shell' 0.111
 * (FOD p.3: shell is ≈11.1% inorganic C) and 'stoichiometric' 0.95 × 12.011/100.086 = 0.114 (shell 95% CaCO₃).
 */
export function shellToCFactor(id: ReefScenario['switches']['shellToC']): number {
  switch (id) {
    case 'fodrie':
      return 0.11;
    case 'whole-shell':
      return 0.111;
    case 'stoichiometric':
      return 0.95 * (M_C / M_CACO3);
  }
}

/**
 * Core accounting (REEF_MODEL.md §2). A core records only the net change B_inorg = new shell retained (G_core) − shell
 * lost (L_core, an input ≥ max(0, −B_inorg)). The chemistry needs both: new shell is calcification (P1, a release); the
 * shell lost dissolves for the fraction f_diss (P2, an uptake) and the rest is exported with no local vector. Timing:
 * new shell follows the seasonal weights; the turnover part (G_core − max(0, B_inorg)) is lost in the same months, so
 * that at f_diss = 1 it cancels month by month and the ledger is Fodrie's netting ψ·B_inorg; a net loss (−B_inorg > 0)
 * is spread over the year. The cores cannot tell which shell was lost: it is booked as planted cultch (FOD p.6), so
 * with imported cultch the fraction f_cf,shell of its dissolution is counterfactual (booked in the control, no credit).
 */
function buildCore(s: ReefScenario, v: ReefValues, months: ReefMonth[], w: number[], warnings: string[]): Built {
  const corr = shellToCFactor(s.switches.shellToC) / shellToCFactor('fodrie');
  const toMol = corr * MOL_C_PER_M2_PER_MG_C_PER_HA; // Mg C ha⁻¹ (the cores' 0.11 shell-to-C basis) → mol C m⁻²
  const bInorg = v.B_inorg * toMol; // mol C m⁻² yr⁻¹
  const bOrg = v.B_org * MOL_C_PER_M2_PER_MG_C_PER_HA;
  const yearFrac = months.map((mo) => mo.days / YEAR_DAYS);
  const gMin = Math.max(0, bInorg);
  const netLoss = Math.max(0, -bInorg);
  // L_core not given (inactive or NaN): no turnover, the net change alone
  const given = !(s.inactive ?? []).includes('L_core') && !Number.isNaN(v.L_core);
  if (given && !Number.isFinite(v.L_core)) throw new Error(`Shell lost behind the net change (L_core) must be finite (got ${v.L_core}).`);
  let loss = given ? v.L_core * toMol : netLoss; // shell lost, mol C m⁻² yr⁻¹
  if (loss < netLoss) {
    warnings.push(
      `Shell lost behind the net change (L_core = ${formatValue(v.L_core)} Mg C ha⁻¹ yr⁻¹) is below max(0, −B_inorg) = ${formatValue(netLoss / toMol)}: raised to it (the shell lost can be neither negative nor less than the net loss; no new shell is then retained).`,
    );
    loss = netLoss;
  }
  const gross = bInorg + loss; // new shell retained in the cores, G_core ≥ max(0, B_inorg)
  const turnover = gross - gMin; // formed and lost within the period
  const dissolvedM = months.map((_, m) => v.f_diss * (turnover * w[m] + netLoss * yearFrac[m]));
  const dissolved = dissolvedM.reduce((a, b) => a + b, 0);
  const importedCultch = s.switches.cultchProvenance === 'imported';
  const cfM = importedCultch ? scaled(dissolvedM, v.f_shell_cf_diss) : zeros12();
  const carbonateWeights = bInorg >= 0 ? w : yearFrac;
  const inorgProcs: TermProcess[] = [
    proc('caco3_precipitation', 'New shell retained in the cores (G_core = B_inorg + L_core)', w.map((x) => gross * x)),
    proc('caco3_dissolution', 'Shell lost (L_core), dissolved part (core)', dissolvedM),
  ];
  if (importedCultch) inorgProcs.push(proc('caco3_dissolution', 'Minus counterfactual dissolution of the planted (imported) shell (f_cf,shell)', scaled(cfM, -1)));
  const credited = bOrg * (1 - v.f_cf);
  const om = s.switches.coreOrganicVector === 'aerobic' ? omParams(v) : CH2O;
  const nPerC = getProcess('respiration_ammonium').vector(om).ammonium;
  const credit = yearFrac.map((f) => credited * f);
  const orgTerm = [proc('respiration_ammonium', 'Avoided aerobic remineralisation of the credited organic C', scaled(credit, -1), om)];
  const control = [proc('respiration_ammonium', 'Aerobic remineralisation of the credited organic C (counterfactual)', credit, om)];
  if (nPerC > 0 && v.f_nit > 0) {
    orgTerm.push(proc('nitrification', 'Avoided nitrification of its NH₄⁺', scaled(credit, -v.f_nit * nPerC)));
    control.push(proc('nitrification', 'Nitrification of its NH₄⁺ (counterfactual)', scaled(credit, v.f_nit * nPerC)));
  }
  if (importedCultch) control.push(proc('caco3_dissolution', 'Counterfactual dissolution of the planted (imported) shell (f_cf,shell)', cfM));
  const user = userTerm(v);
  const terms: Built['terms'] = [
    { id: 'netInorganic', durability: 1, processes: inorgProcs },
    { id: 'organicBurial', durability: v.p_OC, processes: orgTerm },
  ];
  if (user.processes.length > 0) terms.push({ id: 'otherBenthic', durability: 1, processes: user.processes });
  const L1: StockLedger = {
    grossCalcification: gross,
    dissolved,
    netCalcification: gross - dissolved,
    shellLoss: loss,
    shellExported: (1 - v.f_diss) * loss,
    shellStockChange: bInorg,
    dissolvedCounterfactual: cfM.reduce((a, b) => a + b, 0),
    organicBuried: bOrg,
    organicBuriedIncremental: credited,
    communityRespiration: NaN,
    oysterRespiration: NaN,
    respiredAdditional: 0,
    biodeposition: NaN,
    macroalgalNPP: 0,
    macroalgalBuried: 0,
    macroalgalExported: 0,
    sulfurBuried: 0,
    nitrogenRemovedN2: 0,
    liveShellStock: NaN,
    cultchInventory: NaN,
  };
  return { terms, reef: [inorgProcs[0], inorgProcs[1], ...user.reef], control, L1, carbonateWeights };
}

// ---------------------------------------------------------------------------------------------------------------
// Ledger evaluation
// ---------------------------------------------------------------------------------------------------------------

function termDeltas(processes: TermProcess[]): { monthly: Deltas[]; annual: Deltas } {
  const monthly = Array.from({ length: 12 }, () => zeroDeltas());
  const annual = zeroDeltas();
  for (const p of processes) {
    const vec = getProcess(p.processId).vector(p.params);
    for (let m = 0; m < 12; m++) {
      const x = p.extent[m];
      if (x === 0) continue;
      for (const f of CONCENTRATION_FIELDS) {
        const d = x * vec[f];
        monthly[m][f] += d;
        annual[f] += d;
      }
    }
  }
  return { monthly, annual };
}

function evaluateTerm(
  id: TermId,
  durability: number,
  processes: TermProcess[],
  months: ReefMonth[],
  betaOf: (m: number) => number,
): LedgerTerm {
  const { monthly, annual } = termDeltas(processes);
  const series: LedgerSeries = {
    alkalinity: zeros12(),
    dic: zeros12(),
    committed: zeros12(),
    realizedLocal: zeros12(),
    exported: zeros12(),
    realizedDownstream: zeros12(),
    deferred: zeros12(),
    held: zeros12(),
  };
  const a = { alkalinity: 0, dic: 0, committed: 0, realizedLocal: 0, exported: 0, realizedDownstream: 0, deferred: 0, held: 0, durable: 0 };
  for (let m = 0; m < 12; m++) {
    const mo = months[m];
    const dTA = monthly[m].alkalinity;
    const dDIC = monthly[m].dic;
    const committed = betaOf(m) * dTA - dDIC; // = −F_out, + = removal
    const local = committed * mo.fractionLocal;
    // closed box with no gas transfer: held, never realised (exactly 0 otherwise, so exported = committed − local)
    const held = mo.fractionHeld === 0 ? 0 : committed * mo.fractionHeld;
    const exported = committed - local - held;
    const down = exported * mo.fractionDownstream;
    series.alkalinity[m] = dTA;
    series.dic[m] = dDIC;
    series.committed[m] = committed;
    series.realizedLocal[m] = local;
    series.exported[m] = exported;
    series.realizedDownstream[m] = down;
    series.deferred[m] = exported - down;
    series.held[m] = held;
    a.alkalinity += dTA;
    a.dic += dDIC;
    a.committed += committed;
    a.realizedLocal += local;
    a.exported += exported;
    a.realizedDownstream += down;
    a.deferred += exported - down;
    a.held += held;
  }
  a.durable = a.committed * durability;
  return { id, label: TERM_INFO[id].label, description: TERM_INFO[id].description, processes, monthly: series, deltas: annual, annual: a, durability };
}

function atmosphericOf(terms: LedgerTerm[]): AtmosphericLedger {
  const mo = { L3: zeros12(), L4: zeros12(), L5: zeros12(), L5b: zeros12(), L6: zeros12(), L7: zeros12(), Lheld: zeros12() };
  let L3 = 0;
  let L4 = 0;
  let L5 = 0;
  let L5b = 0;
  let L6 = 0;
  let L7 = 0;
  let Lheld = 0;
  for (const t of terms) {
    L3 += t.annual.realizedLocal;
    L4 += t.annual.committed;
    L5 += t.annual.exported;
    L5b += t.annual.realizedDownstream;
    L6 += t.annual.deferred;
    L7 += t.annual.durable;
    Lheld += t.annual.held;
    for (let m = 0; m < 12; m++) {
      mo.L3[m] += t.monthly.realizedLocal[m];
      mo.L4[m] += t.monthly.committed[m];
      mo.L5[m] += t.monthly.exported[m];
      mo.L5b[m] += t.monthly.realizedDownstream[m];
      mo.L6[m] += t.monthly.deferred[m];
      mo.L7[m] += t.monthly.committed[m] * t.durability;
      mo.Lheld[m] += t.monthly.held[m];
    }
  }
  return { L3, L4, L5, L5b, L6, L7, Lheld, monthly: mo };
}

function sumDeltas(list: Deltas[]): Deltas {
  const out = zeroDeltas();
  for (const d of list) for (const f of CONCENTRATION_FIELDS) out[f] += d[f];
  return out;
}

/** One month of dx/dt = s − λ·x from x, exactly (piecewise-constant source s and rate λ ≥ 0 over d days). */
function relaxStep(x: number, s: number, lam: number, d: number): number {
  return lam > 0 ? x * Math.exp(-lam * d) + (s / lam) * -Math.expm1(-lam * d) : x + s * d;
}

/**
 * Start of the year in the periodic state of the monthly map x ← relaxStep(x, s_m, λ_m, d_m). The map is linear, so one
 * pass from 0 gives the end-of-December value B and the periodic start is x₀ = B/(1 − e^(−Λ)), Λ = Σ λ_m·d_m (exact).
 * Λ = 0 (nothing relaxes) has no periodic state: 0, i.e. the first year from zero.
 */
function periodicStart(s: readonly number[], lam: readonly number[], d: readonly number[]): number {
  let b = 0;
  let total = 0;
  for (let m = 0; m < s.length; m++) {
    b = relaxStep(b, s[m], lam[m], d[m]);
    total += lam[m] * d[m];
  }
  const den = -Math.expm1(-total);
  return den > 0 ? b / den : 0;
}

/**
 * L2: linear box anomaly with exact piecewise-constant integration, month-end values. TA relaxes with λ = 1/τ_res,
 * the potential uptake with λ_m = 1/τ_eq,m + 1/τ_res. A flushed box reports the periodic state (closed-form start of
 * the year, periodicStart); a closed box (τ_res = ∞) has no periodic TA state, so both start from zero on 1 January
 * (its first year).
 */
function anomalyLedger(s: ReefScenario, v: ReefValues, months: ReefMonth[], atmospheric: AtmosphericLedger, terms: LedgerTerm[], input: ReefModelInput): AnomalyLedger {
  const frac = s.box.areaFraction;
  const tauRes = v.tau_res;
  const closed = !Number.isFinite(tauRes);
  const out: AnomalyLedger = {
    areaFraction: frac,
    closed,
    alkalinity: zeros12(),
    dic: zeros12(),
    potentialUptake: zeros12(),
    pH: zeros12(),
    pCO2: zeros12(),
    omegaCalcite: zeros12(),
    maxAbsAlkalinity: 0,
  };
  const dTAm = zeros12();
  for (const t of terms) for (let m = 0; m < 12; m++) dTAm[m] += t.monthly.alkalinity[m];
  const d = months.map((mo) => mo.days);
  const sTA = zeros12(); // µmol kg⁻¹ d⁻¹
  const sP = zeros12();
  const lamTA = new Array<number>(12).fill(closed ? 0 : 1 / tauRes);
  const lamP = zeros12();
  for (let m = 0; m < 12; m++) {
    const mo = months[m];
    const M = seawaterDensity(mo.temperature, mo.salinity) * v.h; // kg m⁻²
    sTA[m] = ((dTAm[m] * frac) / M / d[m]) * 1e6;
    sP[m] = ((atmospheric.monthly.L4[m] * frac) / M / d[m]) * 1e6;
    lamP[m] = (Number.isFinite(mo.tauEq) ? 1 / mo.tauEq : 0) + lamTA[m];
  }
  let ta = closed ? 0 : periodicStart(sTA, lamTA, d);
  let pot = closed ? 0 : periodicStart(sP, lamP, d);
  for (let m = 0; m < 12; m++) {
    const mo = months[m];
    ta = relaxStep(ta, sTA[m], lamTA[m], d[m]);
    pot = relaxStep(pot, sP[m], lamP[m], d[m]);
    // δP = β·δTA − δDIC at the box's own equilibration state (T_m)
    const wEq = makeWaterState({ ...ambientBase(v), temperature: mo.temperature, salinity: mo.salinity, alkalinity: mo.alkalinity, dic: 0 });
    const air = airCO2(input.atmosphere, wEq, input.options);
    const cond = engineConditions(wEq);
    const nut = engineNutrients(wEq, input.options);
    const dicEqBox = dicAtPCO2(mo.alkalinity, air.pCO2Equilibrium, cond, nut, input.options);
    const betaBox = isocapnicSlope(mo.alkalinity, dicEqBox, cond, nut, input.options);
    const dic = betaBox * ta - pot;
    const base = fromTADIC(mo.alkalinity, mo.dicAmbient, cond, nut, input.options);
    let pert = base;
    try {
      pert = fromTADIC(mo.alkalinity + ta, mo.dicAmbient + dic, cond, nut, input.options);
    } catch {
      pert = { ...base, pH: NaN, pCO2: NaN, saturationCalcite: NaN };
    }
    out.alkalinity[m] = ta;
    out.dic[m] = dic;
    out.potentialUptake[m] = pot;
    out.pH[m] = pert.pH - base.pH;
    out.pCO2[m] = pert.pCO2 - base.pCO2;
    out.omegaCalcite[m] = pert.saturationCalcite - base.saturationCalcite;
    out.maxAbsAlkalinity = Math.max(out.maxAbsAlkalinity, Math.abs(ta));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------------------------------------------

/** Resolve parameter values: scenario values overlaid with `values`. Validates finiteness of active parameters. */
export function resolveValues(s: ReefScenario, values?: ReefValues): ReefValues {
  const v = { ...paramValues(s.params), ...(values ?? {}) };
  for (const id of activeParamIds(s)) {
    const x = v[id];
    if (typeof x !== 'number' || Number.isNaN(x)) throw new Error(`Parameter ${getParam(s.params, id).label} (${id}) has no numeric value.`);
  }
  return v;
}

/** Run the deterministic linear ledger for one set of parameter values. */
export function runReefModel(input: ReefModelInput): ReefModelResult {
  const s = input.scenario;
  const warnings: string[] = [];
  if (s.water.temperature.kind === 'series') validateSeries(s.water.temperature.days, s.water.temperature.values, 'Temperature');
  if (s.water.salinity.kind === 'series') validateSeries(s.water.salinity.days, s.water.salinity.values, 'Salinity');
  const v = resolveValues(s, input.values);
  const months = computeMonths(s, v, input, warnings);
  const w = seasonalWeights(s, v, months, warnings);
  months.forEach((mo, m) => (mo.seasonalWeight = w[m]));
  const tw = s.water.temperature;
  if (tw.kind === 'series') {
    const eqOutside = months.filter((mo) => mo.seasonalWeight > 0 && mo.outsideData.temperatureEq).map((mo) => mo.label);
    if (eqOutside.length > 0) {
      warnings.push(
        `The equilibration temperature T(t + ${formatValue(v.T_eq_lag)} d) of ${eqOutside.join(', ')} lies outside the measured temperature series: ${tw.outside === 'hold' ? 'the last measured value is held' : 'the series is interpolated across the gap to the next year'} (assumption).`,
      );
    }
  }
  const built = s.mode === 'core' ? buildCore(s, v, months, w, warnings) : buildMechanistic(s, v, months, w, warnings);

  const terms = built.terms.map((t) => evaluateTerm(t.id, t.durability, t.processes, months, (m) => months[m].beta));
  const atmospheric = atmosphericOf(terms);

  // fixed-ψ override, shown next to the computed result
  let psiOverride: ReefModelResult['psiOverride'];
  if (input.psiOverride !== undefined && input.psiOverride !== null) {
    const psi = input.psiOverride;
    if (!(psi > -1 && psi < 1)) throw new Error(`A fixed ψ must lie between −1 and 1 (got ${psi}).`);
    const beta = (1 + psi) / 2;
    const oTerms = built.terms.map((t) => evaluateTerm(t.id, t.durability, t.processes, months, () => beta));
    psiOverride = {
      value: psi,
      atmospheric: atmosphericOf(oTerms),
      committedByTerm: Object.fromEntries(oTerms.map((t) => [t.id, t.annual.committed])),
    };
  }

  // checks
  const total = sumDeltas(terms.map((t) => t.deltas));
  const L1 = built.L1;
  // incremental CaCO₃ kept: reef net calcification − control's (the counterfactual dissolution is a control loss)
  const caco3Gain = L1.netCalcification + L1.dissolvedCounterfactual;
  const organicGain = L1.organicBuriedIncremental - L1.respiredAdditional;
  const carbonResidual = total.dic + caco3Gain + organicGain - v.other_dDIC;
  const explicitTA = 2 * total.calciumExcess + total.ammonium - total.nitrate - total.phosphate - 2 * total.sulfateExcess;
  const alkalinityResidual = total.alkalinity - explicitTA - v.other_dTA;
  const reefD = termDeltas(built.reef).annual;
  const ctrlD = termDeltas(built.control).annual;
  let decompositionResidual = 0;
  for (const f of CONCENTRATION_FIELDS) decompositionResidual = Math.max(decompositionResidual, Math.abs(total[f] - (reefD[f] - ctrlD[f])));
  const splitResidual = Math.max(
    Math.abs(atmospheric.L3 + atmospheric.L5 + atmospheric.Lheld - atmospheric.L4),
    Math.abs(atmospheric.L5b + atmospheric.L6 - atmospheric.L5),
  );

  // summary
  const cw = built.carbonateWeights;
  const wsum = cw.reduce((a, b) => a + b, 0) || 1;
  const psiWeighted = months.reduce((acc, mo, m) => acc + (mo.psi * cw[m]) / wsum, 0);
  const betaWeighted = months.reduce((acc, mo, m) => acc + (mo.beta * cw[m]) / wsum, 0);
  const psiInSituWeighted = months.reduce((acc, mo, m) => acc + (mo.psiInSitu * cw[m]) / wsum, 0);
  const tauEqMean = months.reduce((acc, mo) => acc + (mo.tauEq * mo.days) / YEAR_DAYS, 0);
  const tauDownMean = months.reduce((acc, mo) => acc + (mo.tauDown * mo.days) / YEAR_DAYS, 0);

  const detail = input.detail ?? true;
  const L2 = detail ? anomalyLedger(s, v, months, atmospheric, terms, input) : undefined;
  if (L2 && L2.maxAbsAlkalinity > 100) {
    warnings.push(
      `The linear box anomaly reaches ${L2.maxAbsAlkalinity.toFixed(0)} µmol/kg TA (> 100): the linear β-form may be inaccurate (synthesis A2); compare with the box-model run.`,
    );
  }
  if (detail) {
    const tMin = Math.min(...months.map((m) => Math.min(m.temperature, m.temperatureEq)));
    const tMax = Math.max(...months.map((m) => Math.max(m.temperature, m.temperatureEq)));
    const sMin = Math.min(...months.map((m) => m.salinity));
    const sMax = Math.max(...months.map((m) => m.salinity));
    const seen = new Set(warnings);
    for (const msg of [
      ...validityWarnings({ temperature: tMin, salinity: sMin }, input.options),
      ...validityWarnings({ temperature: tMax, salinity: sMax }, input.options),
      ...gasTransferWarnings(tMin, sMax),
      ...gasTransferWarnings(tMax, sMax),
    ]) {
      if (!seen.has(msg)) {
        seen.add(msg);
        warnings.push(msg);
      }
    }
    if (v.t_surface > v.horizon * YEAR_DAYS) {
      warnings.push(`The time at the surface (${v.t_surface.toFixed(0)} d) exceeds the accounting horizon; the horizon caps it.`);
    }
  }

  const flags = [...s.flags];
  if (detail) {
    // active parameters and those that only change displayed numbers (per-reef totals, box-run nitrate)
    const used = new Set([...activeParamIds(s), ...displayParamIds(s)]);
    for (const p of s.params) {
      if (p.status === 'MA' && used.has(p.id)) flags.push(`MISSING input assumed: ${p.label} = ${formatValue(v[p.id])} ${p.unit === '–' ? '' : p.unit}`.trim());
    }
  }

  const result: ReefModelResult = {
    scenarioId: s.id,
    label: s.label,
    mode: s.mode,
    values: v,
    options: input.options,
    atmosphere: input.atmosphere,
    months,
    terms,
    L1,
    L2,
    atmospheric,
    L8: {
      committed: atmospheric.L4,
      realizedLocal: atmospheric.L3,
      description:
        'Every atmospheric ledger term is incremental: reef − control (counterfactual twin) under the same water and forcing (synthesis B6 L8; Halloran et al. 2025).',
    },
    psiOverride,
    accounting: undefined as unknown as AccountingViews,
    summary: { psiWeighted, betaWeighted, psiInSituWeighted, tauEqMean, tauDownMean, fractionLocal: atmospheric.L4 !== 0 ? atmospheric.L3 / atmospheric.L4 : NaN, carbonateWeights: cw },
    units: {
      perStructureFactor: s.mode === 'mechanistic' && v.f_live > 0 ? 1 / v.f_live : NaN,
      perReefFactor: v.A_reef,
      molCPerM2PerMgCPerHa: MOL_C_PER_M2_PER_MG_C_PER_HA,
    },
    boxProcesses: { reef: built.reef, control: built.control },
    checks: { carbonResidual, alkalinityResidual, splitResidual, decompositionResidual },
    warnings,
    flags,
  };
  result.accounting = accountingViews(result, s);
  return result;
}

function formatValue(x: number): string {
  if (!Number.isFinite(x)) return String(x);
  const a = Math.abs(x);
  return a !== 0 && (a < 1e-3 || a >= 1e5) ? x.toExponential(3) : Number(x.toPrecision(4)).toString();
}
