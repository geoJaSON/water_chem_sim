/**
 * Deterministic time course of the reef model with the Module 3 box model (src/models/box.ts runBox): a REEF box
 * (the reef's processes) and a CONTROL box (the counterfactual processes) under the same water, flushing, wind,
 * temperature and atmosphere. Each runBox call also integrates its own no-process twin; the two twins are identical,
 * so reef − control is the incremental effect (synthesis B6 L8, the "digital twin").
 *
 * Process rates are the linear ledger's monthly extents (model.ts boxProcesses: registry processes with positive
 * extents), applied as monthly step forcings in mmol m⁻² d⁻¹ and diluted by the box area fraction (reef footprint ÷
 * box area), so per-m²-of-reef results are box totals ÷ fraction. The run starts from the ambient water, spins up for
 * `spinUpYears` and reports the following year. Default (autoSpinUpYears): a flushed box runs the fewest whole years
 * (at least 1) after which less than 0.1% of the start-up transient is left, e^(−years·365.25/τ_res) < 10⁻³ (TA, which
 * only flushing removes, is the slowest part), at most MAX_AUTO_SPIN_UP_YEARS, with a warning when capped; a closed
 * box has no periodic state and reports its first year (0). The reported year is compared with the linear ledger:
 *   L3_box = local air–sea flux (reef − control); L5_box = potential exported with the outflow; L4_box = L3 + L5 + the
 *   change of the potential held in the box (compared with the linear Lheld, the part held in a closed box with no gas
 *   transfer); L5b_box = Σ exported increments × (1 − exp(−t/τ_down)) with runBox's receiving-water τ. The differences
 *   (box − linear) measure the linearisation and the monthly quasi-steady split.
 */
import { oxygenSaturation, type WaterState } from '../../processes';
import { runBox, type BoxConfig, type BoxProcess, type BoxResult } from '../box';
import type { Forcing } from '../forcing';
import { MONTH_DAYS, MONTH_START, YEAR_DAYS, runReefModel, type ReefModelInput, type ReefModelResult, type TermProcess } from './model';

/** Largest share of the start-up transient the automatic spin-up leaves in the reported year. */
export const SPIN_UP_TRANSIENT = 1e-3;
/** Longest automatic spin-up, years (a longer τ_res then leaves more of the transient, with a warning). */
export const MAX_AUTO_SPIN_UP_YEARS = 20;

/**
 * Share of the start-up transient left after `years` of spin-up in a flushed box: e^(−years·365.25/τ_res), the decay
 * of its slowest part (TA, which only flushing removes; DIC also relaxes by gas exchange). NaN for a closed box, which
 * has no periodic state.
 */
export function spinUpTransient(years: number, tauRes: number): number {
  return Number.isFinite(tauRes) ? Math.exp((-years * YEAR_DAYS) / tauRes) : NaN;
}

/**
 * Whole years of spin-up (at least 1) after which less than SPIN_UP_TRANSIENT of the start-up transient is left in a
 * flushed box, not capped; 0 for a closed box (τ_res = ∞).
 */
export function spinUpYearsNeeded(tauRes: number): number {
  if (!Number.isFinite(tauRes)) return 0;
  return Math.max(1, Math.ceil((Math.log(1 / SPIN_UP_TRANSIENT) * tauRes) / YEAR_DAYS));
}

/** Automatic spin-up, years: spinUpYearsNeeded, at most MAX_AUTO_SPIN_UP_YEARS (0 for a closed box). */
export function autoSpinUpYears(tauRes: number): number {
  return Math.min(MAX_AUTO_SPIN_UP_YEARS, spinUpYearsNeeded(tauRes));
}

const percent = (x: number) => `${Number((100 * x).toPrecision(2))}%`;

export interface ReefBoxOptions {
  /** years of spin-up before the reported year (default autoSpinUpYears(τ_res): from τ_res when flushed, 0 when closed) */
  spinUpYears?: number;
  /** output points per year (default 73, ≈5-day steps) */
  outputsPerYear?: number;
  /** override the scenario's box area fraction (reef footprint ÷ box area) */
  areaFraction?: number;
  /** integrator relative tolerance (default runBox's 1e-8) */
  rtol?: number;
}

export interface ReefBoxLedger {
  /** mol C m⁻² of reef footprint over the reported year, + = removal */
  L3: number;
  L4: number;
  L5: number;
  L5b: number;
  L6: number;
  /** change of the incremental potential held in the box over the year (compared with the linear Lheld) */
  boxPotentialChange: number;
}

export interface ReefBoxResult {
  model: ReefModelResult;
  reef: BoxResult;
  control: BoxResult;
  areaFraction: number;
  spinUpYears: number;
  /** the spin-up is the default (autoSpinUpYears), not a requested number of years */
  spinUpAuto: boolean;
  /** share of the start-up transient left in the reported year, e^(−spin-up·365.25/τ_res) (NaN for a closed box) */
  spinUpTransient: number;
  /** output indices bounding the reported year */
  yearStart: number;
  yearEnd: number;
  box: ReefBoxLedger;
  linear: { L3: number; L4: number; L5: number; L5b: number; L6: number; Lheld: number };
  /**
   * box − linear, absolute (mol C m⁻² yr⁻¹) and relative to |linear L4|; Lheld: the box's change of the potential held
   * in it minus the linear Lheld
   */
  difference: {
    L3: number;
    L4: number;
    L5: number;
    L5b: number;
    Lheld: number;
    relativeToL4: { L3: number; L4: number; L5: number; L5b: number; Lheld: number };
  };
  /** reef − control time series (whole run): concentrations per kg of BOX water, fluxes per m² of REEF */
  incremental: {
    times: number[];
    alkalinity: number[];
    dic: number[];
    pH: number[];
    pCO2: number[];
    omegaCalcite: number[];
    /** mmol m⁻² d⁻¹ per m² of reef, + into the water */
    co2Flux: number[];
    /** mol m⁻² of reef since t = 0, + into the water */
    cumulativeCO2Flux: number[];
  };
  warnings: string[];
}

function stepForcing(extent: readonly number[], fraction: number): Forcing {
  // mol m⁻² month⁻¹ → mmol m⁻² d⁻¹ of BOX, step-wise by calendar month, periodic over the year
  return {
    kind: 'series',
    times: [...MONTH_START],
    values: extent.map((x, m) => ((x / MONTH_DAYS[m]) * 1000 * fraction)),
    interpolation: 'step',
    outside: 'periodic',
    period: YEAR_DAYS,
  };
}

function boxProcesses(list: TermProcess[], fraction: number): BoxProcess[] {
  return list
    .filter((p) => p.extent.some((x) => x !== 0))
    .map((p) => ({ label: p.label, processId: p.processId, params: p.params, rate: stepForcing(p.extent, fraction), unit: 'mmol/m2/d' as const }));
}

/** Run the reef and control boxes and compare the reported year with the linear ledger. */
export function runReefBoxes(input: ReefModelInput, opts: ReefBoxOptions = {}): ReefBoxResult {
  const model = runReefModel({ ...input, detail: true });
  const s = input.scenario;
  const v = model.values;
  const fraction = opts.areaFraction ?? s.box.areaFraction;
  if (!(fraction > 0 && fraction <= 1)) throw new Error(`Box area fraction must be in (0, 1] (got ${fraction}).`);
  const flushed = Number.isFinite(v.tau_res);
  const spinUpAuto = opts.spinUpYears === undefined;
  const spinUpYears = opts.spinUpYears ?? autoSpinUpYears(v.tau_res);
  if (!(Number.isInteger(spinUpYears) && spinUpYears >= 0)) throw new Error('spinUpYears must be an integer ≥ 0.');
  const perYear = opts.outputsPerYear ?? 73;
  if (!(Number.isInteger(perYear) && perYear >= 12)) throw new Error('outputsPerYear must be an integer ≥ 12.');
  const warnings: string[] = [];
  const transient = spinUpTransient(spinUpYears, v.tau_res);
  const needed = spinUpYearsNeeded(v.tau_res);
  if (flushed && spinUpYears < needed) {
    const tau = Number(v.tau_res.toPrecision(4));
    const years = `${spinUpYears} year${spinUpYears === 1 ? '' : 's'}`;
    const left = `about ${percent(transient)} of the start-up transient (e^(−years·365.25/τ_res)) is left in the reported year`;
    warnings.push(
      spinUpAuto
        ? `The automatic spin-up is capped at ${years}: with τ_res = ${tau} d ${left}, so it is not yet the periodic state (less than ${percent(SPIN_UP_TRANSIENT)} would need ${needed} years).`
        : `With τ_res = ${tau} d, a spin-up of ${years} leaves about ${percent(transient)} of the start-up transient (e^(−years·365.25/τ_res)) in the reported year; less than ${percent(SPIN_UP_TRANSIENT)} needs ${needed} year${needed === 1 ? '' : 's'}.`,
    );
  }

  // ambient water: annual-mean salinity and DIC of the months (the box keeps one inflow end-member)
  const months = model.months;
  const meanOf = (f: (m: (typeof months)[number]) => number) => months.reduce((a, m) => a + (f(m) * m.days) / YEAR_DAYS, 0);
  const S = meanOf((m) => m.salinity);
  const T0 = months[0].temperature;
  const dicAmbient = meanOf((m) => m.dicAmbient);
  if (months.some((m) => Math.abs(m.salinity - S) > 1e-9)) {
    warnings.push(`Salinity varies by month in the ledger; the box run uses its annual mean (${S.toFixed(2)}).`);
  }
  if (s.water.carbonate.kind === 'pco2Offset' && months.some((m) => Math.abs(m.dicAmbient - dicAmbient) > 1e-6)) {
    warnings.push('The box inflow carries one ambient DIC (annual mean of the monthly ambient states); the box pCO₂ then follows temperature and gas exchange.');
  }
  if (v.T_eq_lag !== 0) {
    warnings.push(`The linear ledger equilibrates at T(t + ${v.T_eq_lag.toFixed(0)} d); the box equilibrates at its own temperature, which adds to the difference.`);
  }
  const ambient: WaterState = {
    temperature: T0,
    salinity: S,
    pressure: 0,
    alkalinity: v.TA_amb,
    dic: dicAmbient,
    nitrate: v.NO3_amb,
    ammonium: v.NH4_amb,
    phosphate: v.PO4_amb,
    silicate: v.Si_amb,
    sulfide: 0,
    oxygen: oxygenSaturation(T0, S, input.atmosphere.pressureAtm),
    calciumExcess: 0,
    sulfateExcess: 0,
  };
  const temperature: Forcing = {
    kind: 'series',
    times: months.map((m) => m.midDay),
    values: months.map((m) => m.temperature),
    interpolation: 'linear',
    outside: 'periodic',
    period: YEAR_DAYS,
  };
  const g = s.switches.gasTransfer;
  const gasTransfer = g.mode === 'k600' ? { method: 'fixed' as const, k600: v.k600 } : { method: g.method, depth: v.h };
  const wind = g.mode === 'k600' ? 0 : v.U10;
  const tEff = Math.min(v.t_surface, v.horizon * YEAR_DAYS);
  const duration = (spinUpYears + 1) * YEAR_DAYS;
  const base: Omit<BoxConfig, 'processes'> = {
    options: input.options,
    initial: ambient,
    inflow: ambient,
    depth: v.h,
    residenceTime: v.tau_res,
    atmosphere: { xCO2: input.atmosphere.xCO2, pressureAtm: input.atmosphere.pressureAtm },
    wind,
    gasTransfer,
    temperature,
    duration,
    outputStep: YEAR_DAYS / perYear,
    receiving: flushed ? { depth: v.h_down, windSpeed: 0, timeAtSurface: tEff, gasTransfer: { method: 'fixed', k600: v.k600_down } } : undefined,
    integrator: opts.rtol ? { rtol: opts.rtol } : undefined,
  };
  const reef = runBox({ ...base, processes: boxProcesses(model.boxProcesses.reef, fraction) });
  const control = runBox({ ...base, processes: boxProcesses(model.boxProcesses.control, fraction) });

  const n = reef.times.length;
  const yearEnd = n - 1;
  const yearStart = spinUpYears * perYear;
  if (Math.abs(reef.times[yearStart] - spinUpYears * YEAR_DAYS) > 1e-6) throw new Error('Box output times do not align with the reported year.');

  const diff = (a: number[], b: number[]) => a.map((x, i) => x - b[i]);
  const cum = diff(reef.run.cumulativeCO2Flux, control.run.cumulativeCO2Flux);
  const exp = diff(reef.run.cumulativeExportPotential, control.run.cumulativeExportPotential);
  const M = reef.massPerArea;
  const pot = reef.run.potentialUptake.map((p, i) => (M * (p - control.run.potentialUptake[i])) / 1e6);
  const L3 = (cum[yearEnd] - cum[yearStart]) / fraction;
  const L5 = (exp[yearEnd] - exp[yearStart]) / fraction;
  const boxPotentialChange = (pot[yearEnd] - pot[yearStart]) / fraction;
  let L5b = 0;
  if (flushed && reef.receiving) {
    const tau = reef.receiving.tau;
    for (let i = yearStart; i < yearEnd; i++) {
      const dE = exp[i + 1] - exp[i];
      const tauBar = 0.5 * (tau[i] + tau[i + 1]);
      const phi = tEff === Infinity ? (Number.isFinite(tauBar) ? 1 : 0) : tEff > 0 && Number.isFinite(tauBar) ? -Math.expm1(-tEff / tauBar) : 0;
      L5b += (dE * phi) / fraction;
    }
  }
  const boxLedger: ReefBoxLedger = { L3, L4: L3 + L5 + boxPotentialChange, L5, L5b, L6: L5 - L5b, boxPotentialChange };
  const lin = model.atmospheric;
  const linear = { L3: lin.L3, L4: lin.L4, L5: lin.L5, L5b: lin.L5b, L6: lin.L6, Lheld: lin.Lheld };
  const scale = Math.abs(lin.L4) > 0 ? Math.abs(lin.L4) : NaN;
  const d = {
    L3: boxLedger.L3 - lin.L3,
    L4: boxLedger.L4 - lin.L4,
    L5: boxLedger.L5 - lin.L5,
    L5b: boxLedger.L5b - lin.L5b,
    Lheld: boxLedger.boxPotentialChange - lin.Lheld,
  };

  const incremental = {
    times: reef.times,
    alkalinity: reef.run.states.map((st, i) => st.alkalinity - control.run.states[i].alkalinity),
    dic: reef.run.states.map((st, i) => st.dic - control.run.states[i].dic),
    pH: diff(reef.run.pH, control.run.pH),
    pCO2: diff(reef.run.pCO2, control.run.pCO2),
    omegaCalcite: diff(reef.run.omegaCalcite, control.run.omegaCalcite),
    co2Flux: diff(reef.run.co2Flux, control.run.co2Flux).map((x) => x / fraction),
    cumulativeCO2Flux: cum.map((x) => x / fraction),
  };
  const seen = new Set<string>();
  for (const w of [...warnings, ...reef.warnings, ...control.warnings]) seen.add(w);
  return {
    model,
    reef,
    control,
    areaFraction: fraction,
    spinUpYears,
    spinUpAuto,
    spinUpTransient: transient,
    yearStart,
    yearEnd,
    box: boxLedger,
    linear,
    difference: { ...d, relativeToL4: { L3: d.L3 / scale, L4: d.L4 / scale, L5: d.L5 / scale, L5b: d.L5b / scale, Lheld: d.Lheld / scale } },
    incremental,
    warnings: [...seen],
  };
}
