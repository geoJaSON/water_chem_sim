/**
 * Module 3 — time and exchange: a well-mixed surface box with flushing, wind-driven gas exchange and biogeochemical
 * processes, always run together with a COUNTERFACTUAL twin (identical forcing, processes off) so that effects are
 * attributable (synthesis B6 ledger row L8; Halloran et al. 2025 "digital twin").
 *
 * Equations (per kg of box water; c = any WaterState concentration, µmol/kg; t in days):
 *   dc/dt = (c_in − c)/τ_res                                 flushing (τ_res = Infinity: closed box)
 *         + Σ_p r_p(t)·L_p·v_p                               processes (run only); v_p from the registry
 *         + δ_DIC · k·ρ·(K₀·fCO₂,air − [CO₂*])/M             air–sea CO₂ (bulk formula, Wanninkhof 2014)
 *         + δ_O₂ · k_O₂·ρ·([O₂]_sat − [O₂])/M                air–sea O₂ (Garcia & Gordon 1992 saturation)
 *         + c·(dS/dt)/S                                       only when salinity is prescribed (virtual dilution)
 *   dS/dt = (S_in − S)/τ_res, or the prescribed dS/dt
 * where M = ρ(T₀, S₀)·h is the (fixed) water mass per unit area, k is the CO₂ transfer velocity from the selected
 * parameterisation at the water's Schmidt number, and L_p ∈ [0, 1] is a smooth substrate guard
 * L = Π(1 − exp(−x/ε)), ε = 0.01 µmol/kg, over the quantities the process consumes (it is 1 unless a reactant is
 * nearly exhausted; realised and requested extents are both reported). Temperature is prescribed (a forcing) and
 * changes only the chemistry. Areal process rates (mmol m⁻² d⁻¹) are converted with 1 mmol m⁻² = 1000/M µmol kg⁻¹.
 *
 * Bookkeeping (all integrated as ODE components, so the closure is exact to round-off for any explicit RK method; it
 * confirms the bookkeeping, not the physics):
 *   - local air–sea CO₂ flux and its time integral, run and counterfactual; attributable = run − counterfactual;
 *   - potential exported with the outflow, (M/τ_res)·P per day: the CO₂ the outflowing water would take up (+) or
 *     release (−) once it has re-equilibrated with the air. The twin's P = DIC_eq − DIC at its own state. The run's
 *     anomaly is valued at the receiving water's final state (synthesis B6 row L5 and rule 1: β at the final mixed
 *     state): diluted into the background (twin) water, which then re-equilibrates with the air,
 *       P_run = DIC_eq,cf + β_cf·(TA − TA_cf) + Σ_n (∂DIC_eq/∂n)_TA·(n − n_cf) − DIC,
 *     with β_cf = (∂DIC/∂TA) at constant pCO₂ of the twin brought to air equilibrium (engine isocapnicSlope) and the
 *     n-terms the non-carbonate alkalinity contributors (phosphate, silicate, ammonia, sulfide, sulfate; one-sided
 *     difference of the engine's DIC_eq). The potential still in the box stays at the box water's own finite step.
 *     attributable = run − counterfactual;
 *   - downstream realisation of the attributable export in a receiving parcel of depth h_r, wind U_r and time at the
 *     surface T_s before subduction: each exported increment relaxes as exp(−t/τ_r) with
 *     τ_r = h_r·DIC/(k_r·RF·[CO₂*]) of the receiving water at the time of export (synthesis B3), so a fraction
 *     φ = 1 − exp(−T_s/τ_r) is realised and 1 − φ is carried below the surface layer unrealised (synthesis B6 rows
 *     L5–L6; Halloran et al. 2025). This linear treatment is accurate when the exported anomaly is diluted into a
 *     larger receiving volume. The receiving water is the twin water in situ (default), the twin water brought to
 *     air equilibrium, or a fixed water. The convolution runs on its own grid (every integration stop plus kernel
 *     stops every Δk = min(output step, T_s/20, τ_r(0)/20)); each interval's export is placed by its integrated
 *     first time-moment (an ODE component), so the result does not depend on the output step.
 *   - carbon and alkalinity budgets: c(t) − c(0) = inflow − outflow + air–sea + processes + dilution.
 *
 * Checks of the run water (BoxResult.checks, with warnings): TA below zero, and CaCO₃ precipitation continuing while
 * Ω_aragonite < 1 (process rates are prescribed and do not respond to the chemistry).
 *
 * The chemistry engine is used only through src/engine/index.ts.
 */
import { dicAtPCO2, getConstants, isocapnicSlope, seawaterDensity, validityWarnings, type EngineOptions } from '../engine';
import {
  airCO2At,
  CONCENTRATION_FIELDS,
  engineConditions,
  engineNutrients,
  equilibrationTimescale,
  fastChemistry,
  gasTransferVelocity,
  gasTransferWarnings,
  getProcess,
  oxygenSaturation,
  oxygenTransferVelocity,
  resolveParams,
  salinityDerivedTotals,
  stateProblems,
  CM_PER_HOUR_TO_M_PER_DAY,
  type ConcentrationField,
  type GasTransferOptions,
  type ParamValues,
  type ProcessId,
  type WaterState,
} from '../processes';
import { breakpoints, derivative, evaluate, hasDiel, isContinuous, validateForcing, type Forcing } from './forcing';
import { integrate, type OdeStats, type Stop } from './integrate';

export type RateUnit = 'umol/kg/d' | 'mmol/m2/d';

export interface BoxProcess {
  /** label for outputs (default: the process name) */
  label?: string;
  processId: ProcessId;
  params?: Partial<ParamValues>;
  /** rate of reaction extent (negative = reverse reaction), in `unit` */
  rate: Forcing;
  unit: RateUnit;
}

export interface ReceivingParcel {
  /** mixed-layer depth of the receiving water, m */
  depth: number;
  /** U₁₀ over the receiving water, m s⁻¹ (constant) */
  windSpeed: number;
  /** time the water stays in contact with the air before subduction, days (Infinity allowed) */
  timeAtSurface: number;
  /** gas transfer for the receiving water (default: the box's; Borges et al. 2004 uses the receiving depth) */
  gasTransfer?: GasTransferOptions;
  /** fixed background receiving water (default: the counterfactual box water at the time of export, see `background`) */
  water?: WaterState;
  /**
   * Without a fixed `water`: the counterfactual (twin) water at the time of export in situ, at its own pCO₂ (default),
   * or brought to equilibrium with the air at its TA, T and S. Sets the receiving water's τ_eq only; exports are
   * always valued at the background's air-equilibrium state.
   */
  background?: ReceivingBackground;
}

export type ReceivingBackground = 'inSitu' | 'airEquilibrium';

export interface BoxConfig {
  options: EngineOptions;
  /** initial water (its salinity must equal a prescribed salinity at t = 0) */
  initial: WaterState;
  /** m */
  depth: number;
  /** m² (only scales whole-box totals; default 1) */
  area?: number;
  /** flushing (residence) time, days; Infinity = closed box */
  residenceTime: number;
  /** inflowing end-member (default: the initial water); its temperature is not used */
  inflow?: WaterState;
  atmosphere: { xCO2: Forcing; pressureAtm?: Forcing };
  /** U₁₀, m s⁻¹ */
  wind: Forcing;
  gasTransfer: GasTransferOptions;
  /** air–sea CO₂ exchange on (default true) */
  co2Exchange?: boolean;
  /** air–sea O₂ exchange on (default true) */
  oxygenExchange?: boolean;
  processes?: BoxProcess[];
  /** box temperature, °C (default: constant initial temperature) */
  temperature?: Forcing;
  /** prescribed salinity (applied as evaporation/precipitation: all concentrations scale with S); default: S evolves by flushing */
  salinity?: Forcing;
  /** days */
  duration: number;
  /** output interval, days */
  outputStep: number;
  /** extra output times (days), merged into the regular grid (e.g. reporting horizons); times outside (0, duration) are ignored */
  extraOutputTimes?: number[];
  receiving?: ReceivingParcel;
  integrator?: { rtol?: number; atolConcentration?: number; maxStep?: number; initialStep?: number; maxSteps?: number };
  /** compute the equilibration timescale and Revelle factor at every output (one full solve per run; default true) */
  equilibrationDiagnostics?: boolean;
}

/** Time series of one run (with processes, or the counterfactual) at the output times. */
export interface BoxRunSeries {
  states: WaterState[];
  pH: number[];
  pCO2: number[];
  fCO2: number[];
  co2: number[];
  omegaAragonite: number[];
  omegaCalcite: number[];
  /** air–sea CO₂ flux, mmol m⁻² d⁻¹, + into the water */
  co2Flux: number[];
  /** cumulative air–sea CO₂ flux, mol m⁻², + into the water */
  cumulativeCO2Flux: number[];
  /** air–sea O₂ flux, mmol m⁻² d⁻¹, + into the water */
  o2Flux: number[];
  /** DIC_eq − DIC, µmol/kg (+ = would take up CO₂ if equilibrated now): the box water's own finite step */
  potentialUptake: number[];
  /**
   * potential uptake exported with the outflow, mmol m⁻² d⁻¹: the twin at its own state; the run's anomaly valued
   * in the background (twin) water brought to air equilibrium (see the header)
   */
  exportPotentialRate: number[];
  /** cumulative exported potential, mol m⁻² */
  cumulativeExportPotential: number[];
  /** linearised CO₂ equilibration time of the box, days (NaN when diagnostics are off) */
  equilibrationTime: number[];
  revelleFactor: number[];
  /** ψ of the box water at its in-situ state (engine; NaN when diagnostics are off) */
  psi: number[];
}

export interface CarbonUnits {
  molCPerM2: number;
  gCPerM2: number;
  tCO2PerHa: number;
}

export interface BudgetClosure {
  /** c(end) − c(0) − Σ budget terms, µmol/kg */
  residual: number;
  /** residual / largest magnitude involved */
  relative: number;
  /** budget terms, µmol/kg (per kg of box water) */
  terms: Record<string, number>;
}

export interface BoxResult {
  config: BoxConfig;
  /** output times, days */
  times: number[];
  /** kg m⁻² of box water (ρ₀·h) */
  massPerArea: number;
  area: number;
  /** forcing and gas-exchange environment at the output times (shared by both runs) */
  environment: {
    temperature: number[];
    salinity: number[];
    windSpeed: number[];
    xCO2: number[];
    pressureAtm: number[];
    /** CO₂ transfer velocity at the water's Schmidt number, cm h⁻¹ */
    kCO2: number[];
    /** fCO₂ of the air at the sea surface, µatm */
    fCO2Air: number[];
  };
  run: BoxRunSeries;
  counterfactual: BoxRunSeries;
  /** run − counterfactual */
  attributable: {
    co2Flux: number[];
    cumulativeCO2Flux: number[];
    exportPotentialRate: number[];
    cumulativeExportPotential: number[];
    /** attributable potential still in the box (would be exchanged if it equilibrated now), mol m⁻² */
    boxPotential: number[];
    /**
     * local realised + exported potential + potential still in the box, mol m⁻²: the attributable exchange the air
     * would eventually see if all affected water equilibrated (no subduction losses); ≈ ψ·G for a calcification pulse
     */
    potentialBudget: number[];
    /** attributable export realised downstream by each output time, mol m⁻² (undefined without a receiving parcel) */
    downstreamRealized?: number[];
  };
  /** receiving-water equilibration time and realised fraction at each output time (when a receiving parcel is set) */
  receiving?: {
    tau: number[];
    fraction: number[];
    /** receiving water used for τ_r: the twin in situ, the twin at air equilibrium, or a fixed water */
    background: ReceivingBackground | 'fixed';
    /** spacing of the downstream kernel grid, days (every integration stop is also on it) */
    kernelStep: number;
  };
  totals: {
    duration: number;
    /** time-integrated air–sea CO₂ flux in the box, mol m⁻² (+ = uptake) */
    localAirSea: { run: number; counterfactual: number; attributable: number };
    /** time-integrated potential exported with the outflow, mol m⁻² */
    exportedPotential: { run: number; counterfactual: number; attributable: number };
    /** partition of the attributable export (mol m⁻²) */
    downstream?: { committedRealized: number; committedUnrealized: number; realizedByEnd: number };
    /** attributable potential remaining in the box at the end, mol m⁻² */
    remainingInBox: number;
    /** attributable exchange with the air committed so far: local + downstream committed realised, mol m⁻² */
    attributableCommitted: number;
    /** per-year rates of the attributable local flux and committed exchange (carbon units) */
    annualized: { localAttributable: CarbonUnits; committedAttributable: CarbonUnits };
  };
  processes: {
    label: string;
    processId: ProcessId;
    /** time-integrated extent requested by the rate forcing and actually realised, mol m⁻² */
    requested: number;
    realized: number;
  }[];
  closure: { run: { carbon: BudgetClosure; alkalinity: BudgetClosure }; counterfactual: { carbon: BudgetClosure; alkalinity: BudgetClosure } };
  /** checks of the run water at every integration stop (process rates are prescribed and do not respond to them) */
  checks: BoxChecks;
  warnings: string[];
  stats: OdeStats & { elapsedMs: number };
}

export interface BoxChecks {
  /** lowest TA of the run water, µmol/kg, and when (days) */
  minAlkalinity: { value: number; t: number };
  /** the run water's TA went below zero */
  alkalinityBelowZero: boolean;
  /** lowest Ω_aragonite (with Ω_calcite at that time) while a CaCO₃-precipitating process is active; null when none is */
  omegaWhilePrecipitating: { aragonite: number; calcite: number; t: number } | null;
  /** CaCO₃ precipitation continued at its prescribed rate while Ω_aragonite < 1 */
  precipitationUndersaturated: boolean;
}

// ---------------------------------------------------------------------------------------------------------------
// State-vector layout
// ---------------------------------------------------------------------------------------------------------------
const NF = CONCENTRATION_FIELDS.length;
const F_TA = CONCENTRATION_FIELDS.indexOf('alkalinity');
const F_DIC = CONCENTRATION_FIELDS.indexOf('dic');
const F_O2 = CONCENTRATION_FIELDS.indexOf('oxygen');
const F_CA = CONCENTRATION_FIELDS.indexOf('calciumExcess');
const F_SO4 = CONCENTRATION_FIELDS.indexOf('sulfateExcess');
const I_S = NF;
const I_AIR = NF + 1;
const I_O2AIR = NF + 2;
const I_DIC_IN = NF + 3;
const I_DIC_OUT = NF + 4;
const I_DIC_PROC = NF + 5;
const I_DIC_DIL = NF + 6;
const I_TA_IN = NF + 7;
const I_TA_OUT = NF + 8;
const I_TA_PROC = NF + 9;
const I_TA_DIL = NF + 10;
const I_EXPORT = NF + 11;
/** ∫ t·(export rate) dt: first time-moment of the export, places each downstream kernel increment within its interval */
const I_EXPORT_T = NF + 12;
const RUN_SIZE = NF + 13;

/** Non-carbonate alkalinity contributors that change DIC_eq at fixed TA (engine nutrients; Ca does not). */
const ALKALINITY_NUTRIENTS: readonly ConcentrationField[] = ['phosphate', 'silicate', 'ammonium', 'sulfide', 'sulfateExcess'];

/** Processes that precipitate CaCO₃ when their rate has this sign (checked against Ω). */
const PRECIPITATING: Partial<Record<ProcessId, 1 | -1>> = {
  caco3_precipitation: 1,
  base_assisted_precipitation: 1,
  caco3_dissolution: -1,
};

/** Upper limit on downstream kernel stops (the kernel spacing grows beyond it). */
const MAX_KERNEL_STOPS = 20000;

/** Quantities that cannot be negative and can limit a process (TA is excluded: it may be negative). */
const CONSUMABLE: readonly ConcentrationField[] = [
  'dic',
  'nitrate',
  'ammonium',
  'phosphate',
  'silicate',
  'sulfide',
  'oxygen',
  'calciumExcess',
  'sulfateExcess',
];
const CONSUMABLE_IDX = CONSUMABLE.map((f) => CONCENTRATION_FIELDS.indexOf(f));
const NONNEG_IDX = ['dic', 'nitrate', 'ammonium', 'phosphate', 'silicate', 'sulfide', 'oxygen'].map((f) =>
  CONCENTRATION_FIELDS.indexOf(f as ConcentrationField),
);

/** Substrate guard length scale, µmol/kg. */
export const SUBSTRATE_GUARD = 0.01;

/** Molar masses (g/mol), IUPAC conventional atomic weights: C 12.011, O 15.999. */
const M_C = 12.011;
const M_CO2 = 12.011 + 2 * 15.999;

/** mol C m⁻² → mol C m⁻², g C m⁻² and t CO₂ ha⁻¹ (1 ha = 10⁴ m², 1 t = 10⁶ g). */
export function carbonUnits(molPerM2: number): CarbonUnits {
  return { molCPerM2: molPerM2, gCPerM2: molPerM2 * M_C, tCO2PerHa: (molPerM2 * M_CO2 * 1e4) / 1e6 };
}

/** Per-year rate (365.25 d) of a total accumulated over `durationDays`. */
export function annualize(molPerM2: number, durationDays: number): CarbonUnits {
  return carbonUnits((molPerM2 * 365.25) / durationDays);
}

function emptySeries(): BoxRunSeries {
  return {
    states: [],
    pH: [],
    pCO2: [],
    fCO2: [],
    co2: [],
    omegaAragonite: [],
    omegaCalcite: [],
    co2Flux: [],
    cumulativeCO2Flux: [],
    o2Flux: [],
    potentialUptake: [],
    exportPotentialRate: [],
    cumulativeExportPotential: [],
    equilibrationTime: [],
    revelleFactor: [],
    psi: [],
  };
}

interface Environment {
  T: number;
  S: number;
  dSdt: number;
  wind: number;
  kCO2: number; // m/d
  kCO2cmh: number;
  kO2: number; // m/d
  rho: number;
  K0: number;
  fCO2Air: number;
  pCO2Eq: number;
  o2Sat: number;
  xCO2: number;
  pressureAtm: number;
}

/** Run the box model and its counterfactual. Throws a clear Error for invalid configurations. */
export function runBox(config: BoxConfig): BoxResult {
  const started = Date.now();
  const cfg = config;
  const options = cfg.options;
  const warnings: string[] = [];

  // ---- validation ----------------------------------------------------------------------------------------------
  const { depth, duration, outputStep, residenceTime } = cfg;
  const area = cfg.area ?? 1;
  if (!(depth > 0) || !Number.isFinite(depth)) throw new Error(`Box depth must be > 0 m (got ${depth}).`);
  if (!(area > 0)) throw new Error(`Box area must be > 0 m² (got ${area}).`);
  if (!(residenceTime > 0)) throw new Error(`Residence time must be > 0 days or Infinity (got ${residenceTime}).`);
  if (!(duration > 0) || !Number.isFinite(duration)) throw new Error(`Run duration must be > 0 days (got ${duration}).`);
  if (!(outputStep > 0) || outputStep > duration) {
    throw new Error(`Output step must be > 0 and ≤ the run duration (got ${outputStep} d).`);
  }
  if (duration / outputStep > 2e6) throw new Error('Too many output times (more than 2 million).');
  const extraTimes = cfg.extraOutputTimes ?? [];
  if (!Array.isArray(extraTimes) || extraTimes.length > 10000 || !extraTimes.every((x) => typeof x === 'number' && Number.isFinite(x))) {
    throw new Error('Extra output times must be a list of at most 10000 finite numbers (days).');
  }
  const flushed = Number.isFinite(residenceTime);
  const initialProblems = stateProblems(cfg.initial, options);
  if (initialProblems.length > 0) throw new Error(`Initial water: ${initialProblems.join(' ')}`);
  const inflow = cfg.inflow ?? cfg.initial;
  if (flushed) {
    const p = stateProblems(inflow, options);
    if (p.length > 0) throw new Error(`Inflow water: ${p.join(' ')}`);
  }
  const temperatureF: Forcing = cfg.temperature ?? cfg.initial.temperature;
  validateForcing(temperatureF, 'Temperature');
  validateForcing(cfg.wind, 'Wind speed');
  validateForcing(cfg.atmosphere.xCO2, 'Atmospheric xCO₂');
  const pressureF: Forcing = cfg.atmosphere.pressureAtm ?? 1;
  validateForcing(pressureF, 'Atmospheric pressure');
  const salinityF = cfg.salinity;
  if (salinityF !== undefined) {
    validateForcing(salinityF, 'Salinity');
    if (!isContinuous(salinityF)) {
      throw new Error('A prescribed salinity must be continuous in time (no pulses or step series): concentrations follow it by dilution/evaporation.');
    }
    const s0 = evaluate(salinityF, 0, 1e-9);
    if (Math.abs(s0 - cfg.initial.salinity) > 1e-9 * Math.max(1, s0)) {
      throw new Error(`The initial salinity (${cfg.initial.salinity}) must equal the prescribed salinity at t = 0 (${s0}).`);
    }
    if (!(s0 > 0)) throw new Error('A prescribed salinity must be > 0.');
    if (flushed) {
      warnings.push(
        'Salinity is prescribed while the box is also flushed: salinity follows the prescription (applied as evaporation/precipitation) and the inflow salinity is not used.',
      );
    }
  }
  const co2On = cfg.co2Exchange ?? true;
  const o2On = cfg.oxygenExchange ?? true;
  const gt: GasTransferOptions = { ...cfg.gasTransfer };
  if (gt.method === 'borges2004') {
    if (gt.depth === undefined) gt.depth = depth;
    if (gt.currentSpeed === undefined) {
      warnings.push('Borges et al. (2004) gas transfer without a current speed: the current term is set to 0 (wind only).');
    }
  }
  const procs = (cfg.processes ?? []).map((p, i) => {
    const def = getProcess(p.processId);
    const params = resolveParams(def, p.params);
    validateForcing(p.rate, `Rate of process ${i + 1} (${def.name})`);
    if (p.unit !== 'umol/kg/d' && p.unit !== 'mmol/m2/d') throw new Error(`Unknown rate unit "${String(p.unit)}".`);
    const v = def.vector(params);
    return {
      label: p.label ?? def.name,
      processId: def.id,
      rate: p.rate,
      unit: p.unit,
      vec: Float64Array.from(CONCENTRATION_FIELDS, (f) => v[f]),
      /** sign of the rate at which this process precipitates CaCO₃ (0: never) */
      precipitates: PRECIPITATING[def.id] ?? 0,
    };
  });
  const P = procs.length;
  const anyPrecipitating = procs.some((p) => p.precipitates !== 0);
  if (cfg.initial.oxygen < 1 && procs.some((p) => p.vec[F_O2] !== 0)) {
    warnings.push(
      'The initial dissolved O₂ is about 0 while a process exchanges O₂: aerobic processes are limited until O₂ invades from the air. Set the initial O₂ (e.g. saturation) if that is not intended.',
    );
  }

  // ---- constants of the run --------------------------------------------------------------------------------------
  const T0 = evaluate(temperatureF, 0, 1e-9);
  const S0 = cfg.initial.salinity;
  const rho0 = seawaterDensity(T0, S0);
  const M = rho0 * depth; // kg m⁻²
  const areal = 1000 / M; // µmol kg⁻¹ per mmol m⁻²
  const pressure = cfg.initial.pressure;
  // salinity-derived Ca and SO4 are proportional to S (zero for the freshwater option)
  const per35 = salinityDerivedTotals({ ...cfg.initial, salinity: 35, temperature: T0 }, options);
  const caPerS = per35.calcium / 35;
  const so4PerS = per35.sulfate / 35;
  const inflowVec = Float64Array.from(CONCENTRATION_FIELDS, (f) => inflow[f]);
  const procConv = procs.map((p) => (p.unit === 'mmol/m2/d' ? areal : 1));

  const allForcings: Forcing[] = [temperatureF, cfg.wind, cfg.atmosphere.xCO2, pressureF, ...procs.map((p) => p.rate)];
  if (salinityF !== undefined) allForcings.push(salinityF);
  const anyDiel = allForcings.some(hasDiel);
  const maxStep = cfg.integrator?.maxStep ?? (anyDiel ? 0.05 : 1);

  // ---- state vector ----------------------------------------------------------------------------------------------
  const N = 2 * RUN_SIZE + 2 * P;
  const y = new Float64Array(N);
  for (let r = 0; r < 2; r++) {
    const b = r * RUN_SIZE;
    CONCENTRATION_FIELDS.forEach((f, i) => (y[b + i] = cfg.initial[f]));
    y[b + I_S] = S0;
  }
  const y0 = Float64Array.from(y);
  const atolC = cfg.integrator?.atolConcentration ?? 1e-6;
  const atol = new Float64Array(N).fill(atolC);
  for (let r = 0; r < 2; r++) atol[r * RUN_SIZE + I_S] = 1e-9;

  // ---- environment (shared by both runs) ------------------------------------------------------------------------
  const env: Environment = {
    T: 0,
    S: 0,
    dSdt: 0,
    wind: 0,
    kCO2: 0,
    kCO2cmh: 0,
    kO2: 0,
    rho: 0,
    K0: 0,
    fCO2Air: 0,
    pCO2Eq: 0,
    o2Sat: 0,
    xCO2: 0,
    pressureAtm: 1,
  };
  const environment = (t: number, ref: number, S: number) => {
    const T = evaluate(temperatureF, t, ref);
    let s = S;
    let dSdt = 0;
    if (salinityF !== undefined) {
      s = evaluate(salinityF, t, ref);
      dSdt = derivative(salinityF, t, ref);
      if (!(s > 0)) throw new Error(`Prescribed salinity must stay > 0 (got ${s} at t = ${t} d).`);
    }
    if (!(s >= 0)) throw new Error(`Salinity became negative (${s}) at t = ${t} d.`);
    const wind = Math.max(0, evaluate(cfg.wind, t, ref));
    const xCO2 = evaluate(cfg.atmosphere.xCO2, t, ref);
    const pAtm = evaluate(pressureF, t, ref);
    if (!(xCO2 >= 0)) throw new Error(`Atmospheric xCO₂ must be ≥ 0 ppm (got ${xCO2} at t = ${t} d).`);
    if (!(pAtm > 0)) throw new Error(`Atmospheric pressure must be > 0 atm (got ${pAtm} at t = ${t} d).`);
    const g = gasTransferVelocity(wind, T, s, gt);
    const cond = { temperature: T, salinity: s, pressure };
    const consts = getConstants(cond, options);
    // fCO₂ of the air at pressure pAtm and the pCO₂ of water in equilibrium with it (processes.airCO2At, shared with
    // the Process lab and the Carbonate system tab).
    const air = airCO2At({ xCO2, pressureAtm: pAtm }, cond, options, consts);
    env.T = T;
    env.S = s;
    env.dSdt = dSdt;
    env.wind = wind;
    env.kCO2 = g.kMPerDay;
    env.kCO2cmh = g.kCmPerHour;
    env.kO2 = o2On ? oxygenTransferVelocity(g.kCmPerHour, T, g.exponent) * CM_PER_HOUR_TO_M_PER_DAY : 0;
    env.rho = seawaterDensity(T, s);
    env.K0 = consts.K0;
    env.fCO2Air = air.fCO2Air;
    env.pCO2Eq = air.pCO2Equilibrium;
    env.o2Sat = o2On ? oxygenSaturation(T, s, pAtm) : 0;
    env.xCO2 = xCO2;
    env.pressureAtm = pAtm;
  };

  /** WaterState of run r from the state vector, clamped to valid chemistry inputs. */
  const waterOf = (yy: Float64Array, r: number): WaterState => {
    const b = r * RUN_SIZE;
    const w = {
      temperature: env.T,
      salinity: env.S,
      pressure,
    } as WaterState;
    CONCENTRATION_FIELDS.forEach((f, i) => (w[f] = yy[b + i]));
    for (const i of NONNEG_IDX) {
      const f = CONCENTRATION_FIELDS[i];
      if (w[f] < 0) w[f] = 0;
    }
    const caMin = -caPerS * env.S;
    if (w.calciumExcess < caMin) w.calciumExcess = caMin;
    const so4Min = -so4PerS * env.S;
    if (w.sulfateExcess < so4Min) w.sulfateExcess = so4Min;
    return w;
  };

  const guard = (x: number) => (x <= 0 ? 0 : -Math.expm1(-x / SUBSTRATE_GUARD));

  /**
   * Export potentials (µmol/kg) for the current env: the twin's DIC_eq − DIC at its own state; the run's anomaly valued
   * at the receiving water's final state, i.e. diluted into the twin water brought to air equilibrium (linear in the
   * anomaly: β_cf·ΔTA plus the shift of DIC_eq from the non-carbonate alkalinity contributors at fixed TA). Equal to the
   * twin's value, bit for bit, when the run water equals the twin water.
   */
  const exported = { run: 0, cf: 0 };
  const exportPotentials = (wRun: WaterState, wCf: WaterState) => {
    const condCf = engineConditions(wCf);
    const nutCf = engineNutrients(wCf, options);
    const dicEqCf = dicAtPCO2(wCf.alkalinity, env.pCO2Eq, condCf, nutCf, options);
    let shift = 0;
    const dTA = wRun.alkalinity - wCf.alkalinity;
    if (dTA !== 0) shift += isocapnicSlope(wCf.alkalinity, dicEqCf, condCf, nutCf, options) * dTA;
    let maxDn = 0;
    for (const f of ALKALINITY_NUTRIENTS) maxDn = Math.max(maxDn, Math.abs(wRun[f] - wCf[f]));
    if (maxDn > 0) {
      // (∂DIC_eq/∂n)_TA·Δn by a one-sided difference along the anomaly, step ≤ 1 µmol/kg (the engine solves pH to 1e-12)
      const eps = Math.min(1, 1 / maxDn);
      const wp: WaterState = { ...wCf };
      for (const f of ALKALINITY_NUTRIENTS) wp[f] = wCf[f] + eps * (wRun[f] - wCf[f]);
      shift += (dicAtPCO2(wCf.alkalinity, env.pCO2Eq, engineConditions(wp), engineNutrients(wp, options), options) - dicEqCf) / eps;
    }
    exported.cf = dicEqCf - wCf.dic;
    exported.run = dicEqCf + shift - wRun.dic;
  };

  const rhs = (t: number, yy: Float64Array, dy: Float64Array, ref: number) => {
    dy.fill(0);
    environment(t, ref, yy[RUN_SIZE + I_S]);
    const wRun = waterOf(yy, 0);
    const wCf = waterOf(yy, 1);
    if (flushed) exportPotentials(wRun, wCf);
    for (let r = 0; r < 2; r++) {
      const b = r * RUN_SIZE;
      const w = r === 0 ? wRun : wCf;
      // air–sea CO2 and O2
      if (co2On) {
        const fast = fastChemistry(w, options);
        const term = (env.kCO2 * env.rho * (env.K0 * env.fCO2Air - fast.CO2)) / M;
        dy[b + F_DIC] += term;
        dy[b + I_AIR] = term;
      }
      if (o2On) {
        const term = (env.kO2 * env.rho * (env.o2Sat - yy[b + F_O2])) / M;
        dy[b + F_O2] += term;
        dy[b + I_O2AIR] = term;
      }
      // flushing
      if (flushed) {
        for (let i = 0; i < NF; i++) dy[b + i] += (inflowVec[i] - yy[b + i]) / residenceTime;
        dy[b + I_DIC_IN] = inflowVec[F_DIC] / residenceTime;
        dy[b + I_DIC_OUT] = yy[b + F_DIC] / residenceTime;
        dy[b + I_TA_IN] = inflowVec[F_TA] / residenceTime;
        dy[b + I_TA_OUT] = yy[b + F_TA] / residenceTime;
        if (salinityF === undefined) dy[b + I_S] = (inflow.salinity - yy[b + I_S]) / residenceTime;
        // potential exported with the outflow (per kg of box water per day) and its first time-moment
        dy[b + I_EXPORT] = (r === 0 ? exported.run : exported.cf) / residenceTime;
        dy[b + I_EXPORT_T] = t * dy[b + I_EXPORT];
      }
      // prescribed salinity: evaporation/precipitation scales every concentration
      if (salinityF !== undefined) {
        const g = env.dSdt / env.S;
        for (let i = 0; i < NF; i++) dy[b + i] += yy[b + i] * g;
        dy[b + I_S] = env.dSdt;
        dy[b + I_DIC_DIL] = yy[b + F_DIC] * g;
        dy[b + I_TA_DIL] = yy[b + F_TA] * g;
      }
      // processes (run only)
      if (r === 0) {
        for (let p = 0; p < P; p++) {
          const rate = evaluate(procs[p].rate, t, ref) * procConv[p];
          if (rate === 0) continue;
          const v = procs[p].vec;
          const sign = rate > 0 ? 1 : -1;
          let L = 1;
          for (let j = 0; j < CONSUMABLE_IDX.length; j++) {
            const i = CONSUMABLE_IDX[j];
            if (sign * v[i] >= 0) continue;
            let amount = yy[b + i];
            if (i === F_CA) amount += caPerS * env.S;
            else if (i === F_SO4) amount += so4PerS * env.S;
            L *= guard(amount);
          }
          const eff = rate * L;
          for (let i = 0; i < NF; i++) dy[b + i] += eff * v[i];
          dy[b + I_DIC_PROC] += eff * v[F_DIC];
          dy[b + I_TA_PROC] += eff * v[F_TA];
          dy[2 * RUN_SIZE + 2 * p] = eff;
          dy[2 * RUN_SIZE + 2 * p + 1] = rate;
        }
      }
    }
  };

  /** Times closer than this are one stop. */
  const tolT = 1e-9 * Math.max(1, duration);
  /** Reference time for one-sided forcing values at a stop: the piece after it (before it at the end of the run). */
  const refAt = (t: number) => Math.max(0, t === duration ? t - 1e-9 * Math.max(1, duration) : t + 1e-12 * Math.max(1, duration));

  // ---- receiving water (validated before the stops: its τ at t = 0 sets the downstream kernel spacing) -------------
  const rc = cfg.receiving;
  let receiving: {
    timeAtSurface: number;
    background: ReceivingBackground | 'fixed';
    /** τ_r (days) for the current env and twin water */
    tauFor: (wCf: WaterState) => number;
    phiOf: (tauR: number) => number;
    kernelStep: number;
  } | null = null;
  if (rc && flushed) {
    if (!(rc.depth > 0)) throw new Error(`Receiving water depth must be > 0 m (got ${rc.depth}).`);
    if (!(rc.windSpeed >= 0)) throw new Error(`Receiving wind speed must be ≥ 0 m/s (got ${rc.windSpeed}).`);
    if (!(rc.timeAtSurface >= 0)) throw new Error(`Time at the surface must be ≥ 0 days (got ${rc.timeAtSurface}).`);
    const background: ReceivingBackground | 'fixed' = rc.water ? 'fixed' : (rc.background ?? 'inSitu');
    if (background !== 'fixed' && background !== 'inSitu' && background !== 'airEquilibrium') {
      throw new Error(`Unknown receiving-water background "${String(background)}".`);
    }
    const gtR: GasTransferOptions = { ...(rc.gasTransfer ?? cfg.gasTransfer) };
    if (gtR.method === 'borges2004' && gtR.depth === undefined) gtR.depth = rc.depth;
    const tauOf = (w: WaterState) => {
      const k = gasTransferVelocity(rc.windSpeed, w.temperature, w.salinity, gtR).kMPerDay;
      return equilibrationTimescale(w, k, rc.depth, options).tau;
    };
    const fixedTau = rc.water ? tauOf(rc.water) : Number.NaN;
    const tauFor = (wCf: WaterState) => {
      if (background === 'fixed') return fixedTau;
      if (background === 'inSitu') return tauOf(wCf);
      const dicEq = dicAtPCO2(wCf.alkalinity, env.pCO2Eq, engineConditions(wCf), engineNutrients(wCf, options), options);
      return tauOf({ ...wCf, dic: dicEq });
    };
    const Ts = rc.timeAtSurface;
    const phiOf = (tauR: number) => (Ts === 0 || !Number.isFinite(tauR) ? 0 : Ts === Infinity ? 1 : -Math.expm1(-Ts / tauR));
    environment(0, refAt(0), S0);
    const tau0 = tauFor(waterOf(y, 1));
    // kernel spacing: resolves τ_r and the cut-off at T_s independently of the output step (synthesis B6 L5b)
    let dk = outputStep;
    if (Ts > 0 && Number.isFinite(tau0) && tau0 > 0) {
      if (Number.isFinite(Ts)) dk = Math.min(dk, Ts / 20);
      dk = Math.max(Math.min(dk, tau0 / 20), duration / MAX_KERNEL_STOPS);
    }
    receiving = { timeAtSurface: Ts, background, tauFor, phiOf, kernelStep: dk };
  }

  // ---- stops: outputs, forcing discontinuities and downstream kernel points --------------------------------------
  let outTimes: number[] = [];
  const nOut = Math.floor(duration / outputStep + 1e-9);
  for (let j = 0; j <= nOut; j++) outTimes.push(Math.min(j * outputStep, duration));
  if (duration - outTimes[outTimes.length - 1] > 1e-9 * duration) outTimes.push(duration);
  // extra output times (e.g. reporting horizons), unless a regular output is already within the merge tolerance
  const extra = [...new Set(extraTimes)].filter((x) => x > tolT && x < duration - tolT).sort((a, b) => a - b);
  if (extra.length > 0) {
    const merged: number[] = [];
    let i = 0;
    for (const x of extra) {
      while (i < outTimes.length && outTimes[i] < x - tolT) merged.push(outTimes[i++]);
      if (i < outTimes.length && Math.abs(outTimes[i] - x) <= tolT) continue;
      if (merged.length > 0 && x - merged[merged.length - 1] <= tolT) continue;
      merged.push(x);
    }
    while (i < outTimes.length) merged.push(outTimes[i++]);
    outTimes = merged;
  }
  interface StopPoint extends Stop {
    output: boolean;
    /** 0 output, 1 discontinuity, 2 kernel point: a merged stop keeps the time of the lowest rank */
    rank: number;
  }
  const cands: StopPoint[] = outTimes.map((t) => ({ t, discontinuity: false, output: true, rank: 0 }));
  const breaks = new Set<number>();
  for (const f of allForcings) for (const x of breakpoints(f, 0, duration)) breaks.add(x);
  for (const t of breaks) cands.push({ t, discontinuity: true, output: false, rank: 1 });
  if (receiving && receiving.kernelStep < outputStep) {
    const dk = receiving.kernelStep;
    for (let j = 1; j * dk < duration - tolT; j++) cands.push({ t: j * dk, discontinuity: false, output: false, rank: 2 });
  }
  cands.sort((a, b) => a.t - b.t || a.rank - b.rank);
  const stops: StopPoint[] = [];
  for (const c of cands) {
    const last = stops[stops.length - 1];
    if (last && c.t - last.t <= tolT) {
      if (c.rank < last.rank) {
        last.t = c.t;
        last.rank = c.rank;
      }
      last.output ||= c.output;
      last.discontinuity ||= c.discontinuity;
    } else {
      stops.push({ ...c });
    }
  }

  // ---- outputs ---------------------------------------------------------------------------------------------------
  const run = emptySeries();
  const cf = emptySeries();
  const times: number[] = [];
  const envOut: BoxResult['environment'] = {
    temperature: [],
    salinity: [],
    windSpeed: [],
    xCO2: [],
    pressureAtm: [],
    kCO2: [],
    fCO2Air: [],
  };
  const diagnostics = cfg.equilibrationDiagnostics ?? true;
  let tMin = Infinity;
  let tMax = -Infinity;
  let sMin = Infinity;
  let sMax = -Infinity;
  let negativeWarned = false;

  // ---- checks of the run water (every stop) -------------------------------------------------------------------------
  const check = {
    minTA: { value: Infinity, t: 0 },
    /** first stop with TA < 0 */
    firstNegativeTA: Number.NaN,
    omega: null as { aragonite: number; calcite: number; t: number } | null,
  };
  const oneSided = 1e-12 * Math.max(1, duration);
  /** a CaCO₃-precipitating process is active on either side of t */
  const precipitatingAt = (t: number) => {
    for (const p of procs) {
      if (p.precipitates === 0) continue;
      if (t > 0 && p.precipitates * evaluate(p.rate, t, t - oneSided) > 0) return true;
      if (t < duration && p.precipitates * evaluate(p.rate, t, t + oneSided) > 0) return true;
    }
    return false;
  };
  const checkRun = (t: number, yy: Float64Array) => {
    const ta = yy[F_TA];
    if (ta < check.minTA.value) check.minTA = { value: ta, t };
    if (ta < 0 && Number.isNaN(check.firstNegativeTA)) check.firstNegativeTA = t;
    if (anyPrecipitating && precipitatingAt(t)) {
      let fast: ReturnType<typeof fastChemistry> | null = null;
      try {
        fast = fastChemistry(waterOf(yy, 0), options);
      } catch {
        fast = null; // an unsolvable state is reported by the TA check or by the outputs
      }
      if (fast && (check.omega === null || fast.saturationAragonite < check.omega.aragonite)) {
        check.omega = { aragonite: fast.saturationAragonite, calcite: fast.saturationCalcite, t };
      }
    }
  };

  // ---- downstream kernel points (every stop): attributable export, its first time-moment, τ_r -----------------------
  const kT: number[] = [];
  const kE: number[] = [];
  const kMo: number[] = [];
  const kTau: number[] = [];
  /** τ_r at the output times */
  const tauOut: number[] = [];
  const storeKernel = (t: number, yy: Float64Array, output: boolean) => {
    if (!receiving) return;
    const tau = receiving.tauFor(waterOf(yy, 1));
    kT.push(t);
    kE.push((yy[I_EXPORT] - yy[RUN_SIZE + I_EXPORT]) * M * 1e-6);
    kMo.push((yy[I_EXPORT_T] - yy[RUN_SIZE + I_EXPORT_T]) * M * 1e-6);
    kTau.push(tau);
    if (output) tauOut.push(tau);
  };

  /** Outputs at time t (env already set for t). */
  const record = (t: number, yy: Float64Array) => {
    times.push(t);
    envOut.temperature.push(env.T);
    envOut.salinity.push(env.S);
    envOut.windSpeed.push(env.wind);
    envOut.xCO2.push(env.xCO2);
    envOut.pressureAtm.push(env.pressureAtm);
    envOut.kCO2.push(env.kCO2cmh);
    envOut.fCO2Air.push(env.fCO2Air);
    tMin = Math.min(tMin, env.T);
    tMax = Math.max(tMax, env.T);
    sMin = Math.min(sMin, env.S);
    sMax = Math.max(sMax, env.S);
    const wRun = waterOf(yy, 0);
    const wCf = waterOf(yy, 1);
    if (flushed) exportPotentials(wRun, wCf);
    for (let r = 0; r < 2; r++) {
      const series = r === 0 ? run : cf;
      const b = r * RUN_SIZE;
      const raw = { temperature: env.T, salinity: env.S, pressure } as WaterState;
      CONCENTRATION_FIELDS.forEach((f, i) => (raw[f] = yy[b + i]));
      if (!negativeWarned) {
        for (const i of NONNEG_IDX) {
          if (yy[b + i] < -1e-6) {
            negativeWarned = true;
            warnings.push(
              `${CONCENTRATION_FIELDS[i]} went below zero (${yy[b + i].toPrecision(4)} µmol/kg at t = ${t.toFixed(3)} d): a process consumed more than was available.`,
            );
            break;
          }
        }
      }
      const w = r === 0 ? wRun : wCf;
      const fast = fastChemistry(w, options);
      const flux = co2On ? env.kCO2 * env.rho * (env.K0 * env.fCO2Air - fast.CO2) * 1e-3 : 0;
      const o2 = o2On ? env.kO2 * env.rho * (env.o2Sat - yy[b + F_O2]) * 1e-3 : 0;
      // potential still in the box: the box water's own finite step
      const dicEq = dicAtPCO2(w.alkalinity, env.pCO2Eq, engineConditions(w), engineNutrients(w, options), options);
      const pot = dicEq - w.dic;
      series.states.push(raw);
      series.pH.push(fast.pH);
      series.pCO2.push(fast.pCO2);
      series.fCO2.push(fast.fCO2);
      series.co2.push(fast.CO2);
      series.omegaAragonite.push(fast.saturationAragonite);
      series.omegaCalcite.push(fast.saturationCalcite);
      series.co2Flux.push(flux);
      series.cumulativeCO2Flux.push(yy[b + I_AIR] * M * 1e-6);
      series.o2Flux.push(o2);
      series.potentialUptake.push(pot);
      series.exportPotentialRate.push(flushed ? (M / residenceTime) * (r === 0 ? exported.run : exported.cf) * 1e-3 : 0);
      series.cumulativeExportPotential.push(yy[b + I_EXPORT] * M * 1e-6);
      if (diagnostics) {
        // without air–sea CO₂ exchange the box does not equilibrate: τ_eq = ∞
        const eq = equilibrationTimescale(w, co2On ? env.kCO2 : 0, depth, options);
        series.equilibrationTime.push(eq.tau);
        series.revelleFactor.push(eq.revelleFactor);
        series.psi.push(eq.psi);
      } else {
        series.equilibrationTime.push(NaN);
        series.revelleFactor.push(NaN);
        series.psi.push(NaN);
      }
    }
  };

  const stats = integrate(
    rhs,
    y,
    stops,
    {
      rtol: cfg.integrator?.rtol ?? 1e-8,
      atol,
      maxStep,
      initialStep: cfg.integrator?.initialStep,
      maxSteps: cfg.integrator?.maxSteps ?? 2_000_000,
    },
    (i, t, yy) => {
      environment(t, refAt(t), yy[RUN_SIZE + I_S]);
      checkRun(t, yy);
      storeKernel(t, yy, stops[i].output);
      if (stops[i].output) record(t, yy);
    },
  );

  // ---- attributable series ---------------------------------------------------------------------------------------
  const nT = times.length;
  const diff = (a: number[], b: number[]) => a.map((x, i) => x - b[i]);
  const cumAttr = diff(run.cumulativeCO2Flux, cf.cumulativeCO2Flux);
  const expAttr = diff(run.cumulativeExportPotential, cf.cumulativeExportPotential);
  const boxPot = run.potentialUptake.map((p, i) => M * (p - cf.potentialUptake[i]) * 1e-6);
  const attributable: BoxResult['attributable'] = {
    co2Flux: diff(run.co2Flux, cf.co2Flux),
    cumulativeCO2Flux: cumAttr,
    exportPotentialRate: diff(run.exportPotentialRate, cf.exportPotentialRate),
    cumulativeExportPotential: expAttr,
    boxPotential: boxPot,
    potentialBudget: cumAttr.map((c, i) => c + expAttr[i] + boxPot[i]),
  };

  // ---- downstream realisation of the attributable export ---------------------------------------------------------
  let downstream: BoxResult['totals']['downstream'];
  let receivingOut: BoxResult['receiving'];
  if (receiving) {
    const { phiOf, timeAtSurface: Ts } = receiving;
    let committedRealized = 0;
    let committedUnrealized = 0;
    // realised(t_j) = Σ_k ΔE_k·(1 − exp(−min(t_j − s̄_k, T_s)/τ̄_k)) over the kernel intervals k that end by t_j: the
    // export of interval k relaxes with the interval-mean τ̄_k from its centroid s̄_k (first time-moment ÷ ΔE, kept
    // inside the interval); once its age reaches min(T_s, 40 τ̄_k) it contributes its committed share ΔE_k·φ_k for good
    const realized = new Array<number>(nT).fill(0);
    const constantFrom = new Array<number>(nT + 1).fill(0);
    let j0 = 0;
    for (let k = 0; k < kT.length - 1; k++) {
      const t0 = kT[k];
      const t1 = kT[k + 1];
      while (j0 < nT && times[j0] < t1) j0++;
      const dE = kE[k + 1] - kE[k];
      if (dE === 0) continue;
      const tauBar = 0.5 * (kTau[k] + kTau[k + 1]);
      const phi = phiOf(tauBar);
      committedRealized += dE * phi;
      committedUnrealized += dE * (1 - phi);
      if (!Number.isFinite(tauBar) || phi === 0) continue;
      const centroid = (kMo[k + 1] - kMo[k]) / dE;
      const s = Number.isFinite(centroid) ? Math.min(t1, Math.max(t0, centroid)) : 0.5 * (t0 + t1);
      const cutoff = Math.min(Ts, 40 * tauBar);
      let j = j0;
      for (; j < nT && times[j] - s < cutoff; j++) realized[j] += dE * -Math.expm1(-(times[j] - s) / tauBar);
      if (j < nT) constantFrom[j] += dE * phi;
    }
    let carry = 0;
    for (let j = 0; j < nT; j++) {
      carry += constantFrom[j];
      realized[j] += carry;
    }
    attributable.downstreamRealized = realized;
    downstream = { committedRealized, committedUnrealized, realizedByEnd: realized[nT - 1] };
    receivingOut = { tau: tauOut, fraction: tauOut.map(phiOf), background: receiving.background, kernelStep: receiving.kernelStep };
  } else if (rc && !flushed) {
    warnings.push('The box is closed (infinite residence time): nothing is exported, so the receiving parcel is not used.');
  } else if (flushed) {
    warnings.push('No receiving parcel was given: the exported potential is reported but not partitioned downstream.');
  }

  // ---- totals ------------------------------------------------------------------------------------------------------
  const lastI = nT - 1;
  const localRun = run.cumulativeCO2Flux[lastI];
  const localCf = cf.cumulativeCO2Flux[lastI];
  const expRun = run.cumulativeExportPotential[lastI];
  const expCf = cf.cumulativeExportPotential[lastI];
  const localAttr = localRun - localCf;
  const committed = localAttr + (downstream?.committedRealized ?? 0);

  // ---- process summary -------------------------------------------------------------------------------------------
  const processes = procs.map((p, i) => {
    const realized = y[2 * RUN_SIZE + 2 * i] * M * 1e-6;
    const requested = y[2 * RUN_SIZE + 2 * i + 1] * M * 1e-6;
    if (Math.abs(requested - realized) > 1e-3 * Math.abs(requested) + 1e-12) {
      warnings.push(
        `${p.label}: only ${(100 * (realized / requested)).toFixed(2)}% of the requested extent was realised because a reactant was exhausted.`,
      );
    }
    return { label: p.label, processId: p.processId, requested, realized };
  });

  // ---- closure ---------------------------------------------------------------------------------------------------
  const closureOf = (r: number) => {
    const b = r * RUN_SIZE;
    const dic: BudgetClosure['terms'] = {
      inflow: y[b + I_DIC_IN],
      outflow: -y[b + I_DIC_OUT],
      airSea: y[b + I_AIR],
      processes: y[b + I_DIC_PROC],
      evaporationDilution: y[b + I_DIC_DIL],
    };
    const ta: BudgetClosure['terms'] = {
      inflow: y[b + I_TA_IN],
      outflow: -y[b + I_TA_OUT],
      processes: y[b + I_TA_PROC],
      evaporationDilution: y[b + I_TA_DIL],
    };
    const mk = (now: number, start: number, terms: Record<string, number>): BudgetClosure => {
      const sum = Object.values(terms).reduce((s, v) => s + v, 0);
      const residual = now - start - sum;
      const scale = Math.max(Math.abs(now), Math.abs(start), ...Object.values(terms).map(Math.abs));
      return { residual, relative: scale > 0 ? Math.abs(residual) / scale : 0, terms };
    };
    return { carbon: mk(y[b + F_DIC], y0[b + F_DIC], dic), alkalinity: mk(y[b + F_TA], y0[b + F_TA], ta) };
  };

  // ---- warnings ----------------------------------------------------------------------------------------------------
  const seen = new Set(warnings);
  const addWarnings = (list: string[]) => {
    for (const w of list) {
      if (!seen.has(w)) {
        seen.add(w);
        warnings.push(w);
      }
    }
  };
  addWarnings(validityWarnings({ temperature: tMin, salinity: sMin, pressure }, options));
  addWarnings(validityWarnings({ temperature: tMax, salinity: sMax, pressure }, options));
  addWarnings(gasTransferWarnings(tMin, sMax));
  addWarnings(gasTransferWarnings(tMax, sMax));
  if (pressure !== 0) {
    addWarnings([`The box water is at ${pressure} dbar; air–sea exchange is computed as if it were at the surface.`]);
  }
  const checks: BoxChecks = {
    minAlkalinity: { ...check.minTA },
    alkalinityBelowZero: check.minTA.value < 0,
    omegaWhilePrecipitating: check.omega,
    precipitationUndersaturated: check.omega !== null && check.omega.aragonite < 1,
  };
  if (checks.alkalinityBelowZero) {
    addWarnings([
      `TA went below zero at t = ${check.firstNegativeTA.toFixed(3)} d (lowest ${check.minTA.value.toPrecision(4)} µmol/kg at t = ${check.minTA.t.toFixed(3)} d): the prescribed processes removed more alkalinity than the water and its inflow supplied. Process rates do not slow as the water acidifies, so for biological processes such as calcification the chemistry after this time is not physically meaningful.`,
    ]);
  }
  if (checks.precipitationUndersaturated && check.omega) {
    addWarnings([
      `CaCO₃ precipitation runs at its prescribed rate while Ω_aragonite = ${check.omega.aragonite.toPrecision(3)} (Ω_calcite ${check.omega.calcite.toPrecision(3)}) at t = ${check.omega.t.toFixed(3)} d: the model does not slow calcification as Ω falls.`,
    ]);
  }

  return {
    config: cfg,
    times,
    massPerArea: M,
    area,
    environment: envOut,
    run,
    counterfactual: cf,
    attributable,
    receiving: receivingOut,
    totals: {
      duration,
      localAirSea: { run: localRun, counterfactual: localCf, attributable: localAttr },
      exportedPotential: { run: expRun, counterfactual: expCf, attributable: expRun - expCf },
      downstream,
      remainingInBox: attributable.boxPotential[lastI],
      attributableCommitted: committed,
      annualized: { localAttributable: annualize(localAttr, duration), committedAttributable: annualize(committed, duration) },
    },
    processes,
    closure: { run: closureOf(0), counterfactual: closureOf(1) },
    checks,
    warnings,
    stats: { ...stats, elapsedMs: Date.now() - started },
  };
}

/**
 * Closed-system gas exchange over time for the process lab: a closed box of the given depth, wind and atmosphere,
 * no processes. Returns the water after `days` and the CO₂ taken up (µmol/kg, + into the water).
 */
export function exchangeOverTime(
  water: WaterState,
  cfg: {
    days: number;
    depth: number;
    windSpeed: number;
    gasTransfer: GasTransferOptions;
    atmosphere: { xCO2: number; pressureAtm: number };
    options: EngineOptions;
    outputStep?: number;
    oxygenExchange?: boolean;
  },
): { state: WaterState; uptake: number; result: BoxResult } {
  const result = runBox({
    options: cfg.options,
    initial: water,
    depth: cfg.depth,
    residenceTime: Infinity,
    atmosphere: { xCO2: cfg.atmosphere.xCO2, pressureAtm: cfg.atmosphere.pressureAtm },
    wind: cfg.windSpeed,
    gasTransfer: cfg.gasTransfer,
    oxygenExchange: cfg.oxygenExchange ?? false,
    duration: cfg.days,
    outputStep: cfg.outputStep ?? cfg.days,
    equilibrationDiagnostics: false,
  });
  const last = result.run.states[result.run.states.length - 1];
  return { state: { ...last }, uptake: last.dic - water.dic, result };
}
