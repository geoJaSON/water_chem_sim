/**
 * Reference waters of the Science tab (synthesis B3–B4 and the presets D1, D3–D5, D8): definitions with their source,
 * the constants each source used (or that reproduce its printed values), the inputs the source does NOT give
 * (MISSING flags), and their evaluation with the engine. Nothing here is a stored result: every number shown is
 * recomputed from these inputs. Pure TS (no DOM).
 */
import {
  isConstantChoiceNote,
  dicAtPCO2,
  fromTADIC,
  isocapnicSlope,
  solve,
  stateFromTADIC,
  type Conditions,
  type EngineOptions,
} from '../../../engine';
import { findPreset } from '../../../engine/presets';
import { TOMASETTI_TABLE5 } from '../../../data/tomasetti2023';
import { airCO2, makeWaterState } from '../../../processes';
import { describeError } from '../../lib/errors';
import { mean } from './stats';

// ---------------------------------------------------------------------------------------------------------------
// Constant sets documented by the sources
// ---------------------------------------------------------------------------------------------------------------

export interface DocumentedConstants {
  id: string;
  label: string;
  options: EngineOptions;
  /** why this set: what the source states, or what reproduces its printed values */
  basis: string;
}

export const SEACARB_DEFAULTS: DocumentedConstants = {
  id: 'seacarb-defaults',
  label: 'Lueker et al. (2000) with Perez & Fraga (1987): the seacarb defaults at these T and S',
  options: { k1k2: 'lueker2000', kso4: 'dickson1990', kf: 'perez_fraga1987', totalBoron: 'uppstrom1974', pHScale: 'total' },
  basis:
    'Lueker et al. (2000) K1 K2, Dickson (1990) KSO4, Perez & Fraga (1987) KF, Uppström (1974) boron, total scale: what seacarb’s defaults resolve to for 10–33 °C and S 19–40, which covers every water using this set. The source states no constants; this set reproduces its printed values (synthesis G1, E5, E7).',
};

export const T23_CONSTANTS: DocumentedConstants = {
  id: 't23-co2sys-m10',
  label: 'As Tomasetti et al. (2023): Millero (2010), CO2SYS form',
  options: { k1k2: 'millero2010', kso4: 'dickson1990', kf: 'dickson_riley1979', totalBoron: 'lee2010', pHScale: 'total' },
  basis:
    'Millero (2010) K1 K2 as implemented in CO2SYS/PyCO2SYS, Dickson (1990) KSO4, Lee et al. (2010) boron (T23 p.4); KF not stated, Dickson & Riley (1979) inferred (synthesis G2 preset 1, E1).',
};

export const ESTUARINE_GRID_CONSTANTS: DocumentedConstants = {
  id: 'millero2010-grid',
  label: 'Millero (2010) for the whole grid',
  options: { k1k2: 'millero2010', kso4: 'dickson1990', kf: 'dickson_riley1979', totalBoron: 'uppstrom1974', pHScale: 'total' },
  basis:
    'One constant set whose published K1 K2 range (S 1–50, T 0–50 °C) covers every grid cell: Millero (2010) K1 K2, Dickson (1990) KSO4, Dickson & Riley (1979) KF, Uppström (1974) boron.',
};

/** Label of the global preset with exactly these options, if any. */
export function presetLabelFor(options: EngineOptions): string | undefined {
  return findPreset(options)?.label;
}

// ---------------------------------------------------------------------------------------------------------------
// Reference waters
// ---------------------------------------------------------------------------------------------------------------

export type StateSpec =
  | { kind: 'ta_dic'; alkalinity: number; dic: number }
  /** TA given; DIC from equilibrium with the air pCO₂ chosen in this tab */
  | { kind: 'ta_air'; alkalinity: number }
  | { kind: 'ta_pco2'; alkalinity: number; pCO2: number }
  /** DIC and pH on the total scale */
  | { kind: 'dic_ph'; dic: number; pHTotal: number };

export interface RefState {
  /** unique across all waters: `${waterId}:${local id}` */
  id: string;
  label: string;
  temperature: number;
  salinity: number;
  spec: StateSpec;
  note?: string;
}

export interface ReferenceWater {
  id: string;
  name: string;
  /** synthesis section(s) and the paper with page */
  source: { synthesis: string; paper: string };
  constants: DocumentedConstants;
  /** inputs the source does not give (shown as MISSING flags) and what is assumed instead */
  missing: string[];
  /** values printed by the source that the computed numbers can be compared with */
  printed: string[];
  states: RefState[];
}

/** Mean of the nine shared-control (SC) samples of Tomasetti et al. (2023) Table 5. */
export function shinnecockControlMean(): { alkalinity: number; dic: number; salinity: number; temperature: number; n: number } {
  const sc = TOMASETTI_TABLE5.filter((s) => s.site === 'SC');
  return {
    alkalinity: mean(sc.map((s) => s.alkalinity)),
    dic: mean(sc.map((s) => s.dic)),
    salinity: mean(sc.map((s) => s.salinity)),
    temperature: mean(sc.map((s) => s.temperature)),
    n: sc.length,
  };
}

function buildWaters(): ReferenceWater[] {
  const sc = shinnecockControlMean();
  return [
    {
      id: 'shinnecock',
      name: 'Shinnecock Bay shared control (SC), summer 2021 mean',
      source: {
        synthesis: 'Synthesis D1, B4 (mean of the 9 SC rows of E1)',
        paper: 'Tomasetti et al. 2023, Table 5, p.11 (6582)',
      },
      constants: T23_CONSTANTS,
      missing: [
        'Nutrients (NH₄⁺, NO₃⁻, PO₄, Si) were not measured: 0 assumed.',
        'KF and Ksp were not stated by the authors: Dickson & Riley (1979) and Mucci (1983) inferred.',
        'No winter or spring chemistry: the 5–20 °C states are hypothetical equilibration temperatures, not measurements.',
      ],
      printed: ['SC samples: pCO₂ 445–2403 µatm, all above 440 µatm (T23 Table 5).'],
      states: [
        {
          id: 'shinnecock:insitu',
          label: `TA and S of the SC mean, at the air pCO₂, mean T`,
          temperature: sc.temperature,
          salinity: sc.salinity,
          spec: { kind: 'ta_air', alkalinity: sc.alkalinity },
        },
        { id: 'shinnecock:20', label: 'Same water at the air pCO₂, 20 °C', temperature: 20, salinity: sc.salinity, spec: { kind: 'ta_air', alkalinity: sc.alkalinity } },
        { id: 'shinnecock:15', label: 'Same water at the air pCO₂, 15 °C', temperature: 15, salinity: sc.salinity, spec: { kind: 'ta_air', alkalinity: sc.alkalinity } },
        { id: 'shinnecock:5', label: 'Same water at the air pCO₂, 5 °C', temperature: 5, salinity: sc.salinity, spec: { kind: 'ta_air', alkalinity: sc.alkalinity } },
        {
          id: 'shinnecock:mean',
          label: 'SC mean TA and DIC as sampled (in-situ pCO₂)',
          temperature: sc.temperature,
          salinity: sc.salinity,
          spec: { kind: 'ta_dic', alkalinity: sc.alkalinity, dic: sc.dic },
          note: 'Mean of samples biased to night and early morning (6 of 9 events between 02:30 and 08:30 EDT; T23; synthesis D1 caveats).',
        },
      ],
    },
    {
      id: 'pernet',
      name: 'Pernet et al. (2025) Appendix A open-ocean water',
      source: { synthesis: 'Synthesis D4, B4, E5', paper: 'Pernet et al. 2025, App. A and Table A1, p.12' },
      constants: SEACARB_DEFAULTS,
      missing: [
        'Constants not stated (seacarb 3.3.3 cited): seacarb defaults assumed.',
        'Nutrients not given: 0 assumed.',
      ],
      printed: ['ψ = 0.71 for a 100 µmol kg⁻¹ step at 397 µatm (PER p.12) [P].'],
      states: [{ id: 'pernet:initial', label: 'Initial water (TA 2300, DIC 2080)', temperature: 15, salinity: 35, spec: { kind: 'ta_dic', alkalinity: 2300, dic: 2080 } }],
    },
    {
      id: 'hooper',
      name: 'Western Channel L4 annual mean (Hooper et al. 2025)',
      source: { synthesis: 'Synthesis D5, B4, E7', paper: 'Hooper et al. 2025, Table 1, p.4' },
      constants: SEACARB_DEFAULTS,
      missing: ['Constants not stated (seacarb 3.3.0 cited): seacarb defaults assumed.', 'Nutrients not given: 0 assumed.'],
      printed: ['pH 8.1, HCO₃⁻ 1917.65, CO₃²⁻ 164.14 µmol kg⁻¹, "pCO₂" 346.01 µatm (an fCO₂; HOO p.4 Table 1) [P].'],
      states: [{ id: 'hooper:l4', label: 'L4 inflow (TA 2325.17, DIC 2095.78)', temperature: 12.53, salinity: 35.03, spec: { kind: 'ta_dic', alkalinity: 2325.17, dic: 2095.78 } }],
    },
    {
      id: 'zeebe',
      name: 'Zeebe (2012) reference states',
      source: { synthesis: 'Synthesis D8, B4, E12', paper: 'Zeebe 2012, Fig. 1 p.145 [5]; p.146 [6]' },
      constants: SEACARB_DEFAULTS,
      missing: [
        'Constants not stated: Lueker et al. (2000) reproduces the worked examples best (synthesis H28).',
        'Nutrients not given: 0 assumed.',
      ],
      printed: ['Closed-system rise ≈ 0.03 µmol CO₂ per µmol CaCO₃ precipitated at DIC 2000, pH_T 8.2 (ZEE p.146) [P].'],
      states: [
        { id: 'zeebe:fig1', label: 'Fig. 1 origin (TA 2350, DIC 2050)', temperature: 15, salinity: 35, spec: { kind: 'ta_dic', alkalinity: 2350, dic: 2050 } },
        { id: 'zeebe:p146', label: 'p.146 worked state (DIC 2000, pH_T 8.2)', temperature: 15, salinity: 35, spec: { kind: 'dic_ph', dic: 2000, pHTotal: 8.2 } },
      ],
    },
    {
      id: 'chen',
      name: 'Chen et al. (2025) Bohai Bay mesocosm water',
      source: { synthesis: 'Synthesis D3, B4, E26', paper: 'Chen et al. 2025, p.2 (initial water), Fig. 1A [F] (T, S)' },
      constants: SEACARB_DEFAULTS,
      missing: [
        'No carbonate constants reported: seacarb defaults assumed.',
        'Nutrients not given (NH₄Cl and KH₂PO₄ were added after each sampling, CHEN p.6): 0 assumed.',
        'Measured pH is on an NBS-type electrode scale and cannot be compared with pH_T directly (E26).',
        'S varied 29.0–30.7 over the season (Fig. 1A [F]); S 29.0 used throughout.',
      ],
      printed: ['Initial TA 2750 ± 27, DIC 2455 ± 19 µmol kg⁻¹ (CHEN p.2) [P].'],
      states: [
        { id: 'chen:initial', label: 'Initial water (TA 2750, DIC 2455), 25.9 °C', temperature: 25.9, salinity: 29, spec: { kind: 'ta_dic', alkalinity: 2750, dic: 2455 } },
        { id: 'chen:20.6', label: 'TA 2750 at the air pCO₂, 20.6 °C', temperature: 20.6, salinity: 29, spec: { kind: 'ta_air', alkalinity: 2750 } },
        { id: 'chen:25.9', label: 'TA 2750 at the air pCO₂, 25.9 °C', temperature: 25.9, salinity: 29, spec: { kind: 'ta_air', alkalinity: 2750 } },
        { id: 'chen:29.2', label: 'TA 2750 at the air pCO₂, 29.2 °C', temperature: 29.2, salinity: 29, spec: { kind: 'ta_air', alkalinity: 2750 } },
      ],
    },
    {
      id: 'generic',
      name: 'Illustrative estuarine water (not from a paper)',
      source: { synthesis: 'Synthesis B3, B4, E24 [A]', paper: 'none: an illustration chosen in the synthesis' },
      constants: SEACARB_DEFAULTS,
      missing: ['Not a measured water: TA 2100, S 29, 25 °C chosen for illustration [A]. Nutrients 0.'],
      printed: [],
      states: [
        { id: 'generic:280', label: 'pCO₂ 280 µatm (pre-industrial air)', temperature: 25, salinity: 29, spec: { kind: 'ta_pco2', alkalinity: 2100, pCO2: 280 } },
        { id: 'generic:400', label: 'pCO₂ 400 µatm', temperature: 25, salinity: 29, spec: { kind: 'ta_pco2', alkalinity: 2100, pCO2: 400 } },
        { id: 'generic:air', label: 'At the air pCO₂', temperature: 25, salinity: 29, spec: { kind: 'ta_air', alkalinity: 2100 } },
        { id: 'generic:1000', label: 'pCO₂ 1000 µatm', temperature: 25, salinity: 29, spec: { kind: 'ta_pco2', alkalinity: 2100, pCO2: 1000 } },
        { id: 'generic:2000', label: 'pCO₂ 2000 µatm', temperature: 25, salinity: 29, spec: { kind: 'ta_pco2', alkalinity: 2100, pCO2: 2000 } },
      ],
    },
  ];
}

export const REFERENCE_WATERS: readonly ReferenceWater[] = buildWaters();

export const REFERENCE_STATE_IDS: readonly string[] = REFERENCE_WATERS.flatMap((w) => w.states.map((s) => s.id));

export function findState(id: string): { water: ReferenceWater; state: RefState } | undefined {
  for (const water of REFERENCE_WATERS) {
    const state = water.states.find((s) => s.id === id);
    if (state) return { water, state };
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------------------------
// Air and constants context
// ---------------------------------------------------------------------------------------------------------------

export type AirSpec = { mode: 'fixed'; pCO2: number } | { mode: 'settings'; xCO2: number; pressureAtm: number };

/**
 * pCO₂ (engine convention, µatm) of water in equilibrium with the air: the fixed value, or from xCO₂ (dry air), the
 * barometric pressure and the water vapour pressure at T and S (processes.airCO2; Weiss & Price 1980).
 */
export function airPCO2(air: AirSpec, temperature: number, salinity: number, options: EngineOptions): number {
  if (air.mode === 'fixed') return air.pCO2;
  return airCO2(
    { xCO2: air.xCO2, pressureAtm: air.pressureAtm },
    makeWaterState({ temperature, salinity, alkalinity: 0, dic: 0 }),
    options,
  ).pCO2Equilibrium;
}

export interface EvalContext {
  mode: 'documented' | 'settings';
  settingsOptions: EngineOptions;
  air: AirSpec;
}

export function optionsFor(water: ReferenceWater, ctx: EvalContext): EngineOptions {
  return ctx.mode === 'documented' ? water.constants.options : ctx.settingsOptions;
}

// ---------------------------------------------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------------------------------------------

/**
 * ψ for a finite step: precipitate `step` µmol kg⁻¹ CaCO₃ (TA −2·step, DIC −step) and re-equilibrate at the
 * starting pCO₂ (synthesis B4: Pernet's 0.71 is such a 100 µmol kg⁻¹ step).
 */
export function finiteStepPsi(alkalinity: number, dic: number, cond: Conditions, options: EngineOptions, step: number): number {
  const p0 = fromTADIC(alkalinity, dic, cond, {}, options).pCO2;
  const dicEq = dicAtPCO2(alkalinity - 2 * step, p0, cond, {}, options);
  return (dic - step - dicEq) / step;
}

/**
 * Closed-system rise in [CO₂*] per mol CaCO₃ precipitated (no gas exchange), d[CO₂*]/dn along (−2, −1), by a central
 * difference of ±0.05 µmol kg⁻¹ (Zeebe 2012 p.146: "≈0.03"; synthesis E12).
 */
export function closedSystemCO2Rise(alkalinity: number, dic: number, cond: Conditions, options: EngineOptions): number {
  const h = 0.05;
  const after = fromTADIC(alkalinity - 2 * h, dic - h, cond, {}, options).CO2;
  const before = fromTADIC(alkalinity + 2 * h, dic + h, cond, {}, options).CO2;
  return (after - before) / (2 * h);
}

export interface RefResult {
  waterId: string;
  stateId: string;
  label: string;
  options: EngineOptions;
  temperature: number;
  salinity: number;
  alkalinity: number;
  dic: number;
  pCO2: number;
  pHTotal: number;
  co2: number;
  revelle: number;
  /** isocapnic quotient Q = (∂TA/∂DIC) at constant pCO₂ = slope s of the pCO₂ isoline */
  q: number;
  /** β = (∂DIC/∂TA) at constant pCO₂ = 1/Q */
  beta: number;
  psi: number;
  psiFinite100: number;
  co2RiseClosed: number;
  omegaAragonite: number;
  omegaCalcite: number;
  /** DIC/(RF·[CO₂*]): how much slower CO₂ equilibrates than a non-reacting gas */
  slowdown: number;
  egleston: { gammaDIC: number; betaDIC: number; omegaDIC: number; gammaAlk: number; betaAlk: number; omegaAlk: number };
  warnings: string[];
  error?: string;
}

const NAN = Number.NaN;

function emptyResult(water: ReferenceWater, state: RefState, options: EngineOptions, error: string): RefResult {
  return {
    waterId: water.id,
    stateId: state.id,
    label: state.label,
    options,
    temperature: state.temperature,
    salinity: state.salinity,
    alkalinity: NAN,
    dic: NAN,
    pCO2: NAN,
    pHTotal: NAN,
    co2: NAN,
    revelle: NAN,
    q: NAN,
    beta: NAN,
    psi: NAN,
    psiFinite100: NAN,
    co2RiseClosed: NAN,
    omegaAragonite: NAN,
    omegaCalcite: NAN,
    slowdown: NAN,
    egleston: { gammaDIC: NAN, betaDIC: NAN, omegaDIC: NAN, gammaAlk: NAN, betaAlk: NAN, omegaAlk: NAN },
    warnings: [],
    error,
  };
}

/** TA and DIC of a reference state under the given constants and air. Throws on impossible inputs. */
export function resolveTADIC(state: RefState, options: EngineOptions, air: AirSpec): { alkalinity: number; dic: number } {
  const cond: Conditions = { temperature: state.temperature, salinity: state.salinity, pressure: 0 };
  const spec = state.spec;
  switch (spec.kind) {
    case 'ta_dic':
      return { alkalinity: spec.alkalinity, dic: spec.dic };
    case 'ta_air':
      return { alkalinity: spec.alkalinity, dic: dicAtPCO2(spec.alkalinity, airPCO2(air, state.temperature, state.salinity, options), cond, {}, options) };
    case 'ta_pco2':
      return { alkalinity: spec.alkalinity, dic: dicAtPCO2(spec.alkalinity, spec.pCO2, cond, {}, options) };
    case 'dic_ph': {
      // the pH is on the total scale whatever scale the constants are reported on
      const r = solve(
        { ...cond, par1: { type: 'dic', value: spec.dic }, par2: { type: 'pH', value: spec.pHTotal } },
        { ...options, pHScale: 'total' },
      );
      return { alkalinity: r.input.alkalinity, dic: spec.dic };
    }
  }
}

export function evaluateState(water: ReferenceWater, state: RefState, ctx: EvalContext): RefResult {
  const options = optionsFor(water, ctx);
  try {
    const cond: Conditions = { temperature: state.temperature, salinity: state.salinity, pressure: 0 };
    const { alkalinity, dic } = resolveTADIC(state, options, ctx.air);
    const s = stateFromTADIC(alkalinity, dic, cond, {}, options);
    const b = s.buffers;
    return {
      waterId: water.id,
      stateId: state.id,
      label: state.label,
      options,
      temperature: state.temperature,
      salinity: state.salinity,
      alkalinity,
      dic,
      pCO2: s.pCO2,
      pHTotal: s.pHTotal,
      co2: s.CO2,
      revelle: b.revelleFactor,
      q: b.isocapnicQuotient,
      beta: b.dDICdTA_isocapnic,
      psi: b.psi,
      psiFinite100: finiteStepPsi(alkalinity, dic, cond, options, 100),
      co2RiseClosed: closedSystemCO2Rise(alkalinity, dic, cond, options),
      omegaAragonite: s.saturationAragonite,
      omegaCalcite: s.saturationCalcite,
      slowdown: dic / (b.revelleFactor * s.CO2),
      egleston: {
        gammaDIC: b.gammaDIC,
        betaDIC: b.betaDIC,
        omegaDIC: b.omegaDIC,
        gammaAlk: b.gammaAlk,
        betaAlk: b.betaAlk,
        omegaAlk: b.omegaAlk,
      },
      // validity warnings only; notes on which formulation a seacarb option uses are not warnings
      warnings: Array.from(new Set(s.warnings.filter((w) => !isConstantChoiceNote(w)))),
    };
  } catch (e) {
    return emptyResult(water, state, options, describeError(e));
  }
}

export function evaluateAll(ctx: EvalContext): RefResult[] {
  return REFERENCE_WATERS.flatMap((w) => w.states.map((s) => evaluateState(w, s, ctx)));
}

/**
 * The equilibration state of a reference water: its TA, T and S in equilibrium with the air (β must be evaluated
 * where the water re-equilibrates, synthesis A2 and B4).
 */
export interface EquilibrationState {
  stateId: string;
  label: string;
  waterName: string;
  options: EngineOptions;
  temperature: number;
  salinity: number;
  alkalinity: number;
  pCO2: number;
  dic: number;
  beta: number;
  psi: number;
  /** slope of the pCO₂ isoline, ΔTA/ΔDIC = 1/β */
  s: number;
  revelle: number;
  co2: number;
  slowdown: number;
  co2RiseClosed: number;
  error?: string;
}

export function equilibrationState(stateId: string, ctx: EvalContext): EquilibrationState {
  const found = findState(stateId) ?? findState(REFERENCE_STATE_IDS[0])!;
  const { water, state } = found;
  const options = optionsFor(water, ctx);
  const base = {
    stateId: state.id,
    label: state.label,
    waterName: water.name,
    options,
    temperature: state.temperature,
    salinity: state.salinity,
  };
  try {
    const cond: Conditions = { temperature: state.temperature, salinity: state.salinity, pressure: 0 };
    const { alkalinity } = resolveTADIC(state, options, ctx.air);
    const pCO2 = airPCO2(ctx.air, state.temperature, state.salinity, options);
    const dic = dicAtPCO2(alkalinity, pCO2, cond, {}, options);
    const s = stateFromTADIC(alkalinity, dic, cond, {}, options);
    const beta = isocapnicSlope(alkalinity, dic, cond, {}, options);
    return {
      ...base,
      alkalinity,
      pCO2,
      dic,
      beta,
      psi: 2 * beta - 1,
      s: 1 / beta,
      revelle: s.buffers.revelleFactor,
      co2: s.CO2,
      slowdown: dic / (s.buffers.revelleFactor * s.CO2),
      co2RiseClosed: closedSystemCO2Rise(alkalinity, dic, cond, options),
    };
  } catch (e) {
    return {
      ...base,
      alkalinity: NAN,
      pCO2: NAN,
      dic: NAN,
      beta: NAN,
      psi: NAN,
      s: NAN,
      revelle: NAN,
      co2: NAN,
      slowdown: NAN,
      co2RiseClosed: NAN,
      error: describeError(e),
    };
  }
}

/** States offered as equilibration states (one per water and temperature). */
export const EQUILIBRATION_CHOICES: readonly { id: string; label: string }[] = [
  { id: 'shinnecock:insitu', label: 'Shinnecock SC mean, mean summer T' },
  { id: 'shinnecock:20', label: 'Shinnecock SC mean, 20 °C' },
  { id: 'shinnecock:15', label: 'Shinnecock SC mean, 15 °C' },
  { id: 'shinnecock:5', label: 'Shinnecock SC mean, 5 °C' },
  { id: 'pernet:initial', label: 'Pernet App. A water, 15 °C' },
  { id: 'hooper:l4', label: 'Hooper L4 water, 12.53 °C' },
  { id: 'zeebe:fig1', label: 'Zeebe Fig. 1 water, 15 °C' },
  { id: 'chen:25.9', label: 'Chen mesocosm water, 25.9 °C' },
  { id: 'generic:air', label: 'Illustrative TA 2100, S 29, 25 °C' },
];
