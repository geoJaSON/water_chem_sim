/**
 * Public API of the carbonate-system engine. Everything outside src/engine imports from here only.
 *
 * A CO2SYS-equivalent implementation (Lewis & Wallace 1998; van Heuven et al. 2011; Orr et al. 2018) written from
 * the primary literature and matching the conventions of PyCO2SYS 1.8.3.4 (Humphreys et al. 2022, GMD 15:15–43):
 * constants in ./constants (one file per family, each citing its source), solvers in ./solve.ts, exact buffer
 * factors in ./buffers.ts, uncertainty propagation in ./uncertainty.ts, EOS-80 density in ./density.ts.
 */
import { isocapnicSlopeAt } from './buffers';
import { getKSet, resolveSeacarbOptions, type KSet } from './constants';
import { vapourPressureWeissPrice1980 } from './constants/gas';
import { KELVIN_OFFSET } from './constants/common';
import { eos80Density } from './density';
import {
  dicFromPHfCO2,
  pHFromTADIC,
  pHFromTAfCO2,
  solveCore,
  solveCoreTADIC,
  type NutrientTotals,
} from './solve';
import {
  buildState,
  CONDITION_LIMITS,
  kSetFor,
  nutrientTotals,
  publicConstants,
  stateWarnings,
  validateConditions,
  validateNutrients,
  validateOptions,
} from './state';
import type {
  CarbonateState,
  Conditions,
  Constants,
  EngineOptions,
  Nutrients,
  SystemInput,
  SystemResult,
  UncertaintyResult,
  UncertaintySpec,
} from './types';
import { propagate, type DerivativeScheme } from './uncertainty';
import { computeValidityWarnings } from './validity';

export * from './types';
export { UNCERTAINTY_OUTPUTS, type DerivativeScheme } from './uncertainty';
export { K1K2_VALIDITY } from './validity';
export { K1K2_PYCO2SYS_NUMBER } from './constants/carbonic';
export { PH_TOLERANCE } from './solve';
export { CONDITION_LIMITS, CONSTANT_CHOICE_NOTE_PREFIXES, isConstantChoiceNote } from './state';

/** Minimal state for hot loops (box models, isoline grids). Concentrations µmol/kg, pCO2/fCO2 µatm. */
export interface FastState {
  /** [H+] on options.pHScale, mol/kg */
  H: number;
  pH: number;
  pCO2: number;
  fCO2: number;
  CO2: number;
  HCO3: number;
  CO3: number;
  saturationCalcite: number;
  saturationAragonite: number;
}

/** All equilibrium constants and salinity-derived totals at the given conditions. */
export function getConstants(conditions: Conditions, options: EngineOptions, nutrients?: Nutrients): Constants {
  validateOptions(options);
  const c = validateConditions(conditions);
  const nut = validateNutrients(nutrients);
  const K = kSetFor(c, options, nut);
  return publicConstants(K, nutrientTotals(nut, K.freshwater));
}

/**
 * Full CO2SYS-style solution from any two of TA, DIC, pH, pCO2/fCO2, optionally at output conditions.
 * Output conditions conserve TA, DIC and every total; their salinity must equal the input salinity, and an
 * omitted output pressure means 0 dbar (as for any Conditions; flagged in the output warnings).
 * Throws an Error with a clear message for invalid or physically impossible inputs.
 */
export function solve(input: SystemInput, options: EngineOptions): SystemResult {
  validateOptions(options);
  if (!input || !input.par1 || !input.par2) throw new Error('solve() needs par1 and par2.');
  const cIn = validateConditions(input, 'input');
  const nut = validateNutrients(input);
  const K = kSetFor(cIn, options, nut);
  const n = nutrientTotals(nut, K.freshwater);
  const { par1, par2 } = input;
  const core = solveCore(par1.type, par1.value, par2.type, par2.value, K, n);
  const exact = {
    alkalinity: par1.type === 'alkalinity' ? par1.value : par2.type === 'alkalinity' ? par2.value : undefined,
    dic: par1.type === 'dic' ? par1.value : par2.type === 'dic' ? par2.value : undefined,
  };
  const inputState = buildState(core, K, n, cIn, options, stateWarnings(cIn, options, nut, K), exact);
  if (!input.output) return { input: inputState };

  const cOut = validateConditions(input.output, 'output');
  if (cOut.salinity !== cIn.salinity) {
    throw new Error(
      `Output salinity (${cOut.salinity}) must equal input salinity (${cIn.salinity}): TA, DIC and all totals are ` +
        'conserved between input and output conditions.',
    );
  }
  const Ko = kSetFor(cOut, options, nut);
  const coreOut = solveCoreTADIC(core.TA, core.DIC, Ko, n);
  const outWarnings = stateWarnings(cOut, options, nut, Ko);
  if (input.output.pressure === undefined && cIn.pressure > 0) {
    outWarnings.push(
      `Output pressure not given: 0 dbar assumed (input pressure is ${cIn.pressure} dbar; PyCO2SYS would instead ` +
        'keep the input pressure).',
    );
  }
  const outputState = buildState(coreOut, Ko, n, cOut, options, outWarnings, {
    alkalinity: inputState.alkalinity,
    dic: inputState.dic,
  });
  return { input: inputState, output: outputState };
}

// ---------------------------------------------------------------------------------------------------------------
// Fast paths: no buffers, no warnings, constants cached by exact (T, S, P, options, overrides), nutrient totals
// converted into a reused scratch object. Conditions and the eight optional totals are validated like solve() (a
// few comparisons; the full validators run only to throw their precise message).
// ---------------------------------------------------------------------------------------------------------------
const scratchN: NutrientTotals = { TP: 0, TSi: 0, TNH4: 0, TH2S: 0 };
const NO_NUTRIENTS: Nutrients = {};

/** True when an optional total is present but not a finite number ≥ 0 (null/undefined = not given). */
function badTotal(v: number | undefined): boolean {
  return v != null && !(v >= 0 && v < Infinity);
}

/** µmol/kg override → mol/kg, null/undefined = derive from salinity (as validateNutrients treats them). */
function override(v: number | undefined): number | undefined {
  return v == null ? undefined : v * 1e-6;
}

function fastSetup(conditions: Conditions, nutrientsIn: Nutrients, options: EngineOptions): KSet {
  const T = conditions.temperature;
  const S = conditions.salinity;
  const P = conditions.pressure ?? 0;
  const L = CONDITION_LIMITS;
  if (
    !(T > L.temperatureMin && T <= L.temperatureMax) ||
    !(S >= L.salinityMin && S <= L.salinityMax) ||
    !(P >= 0 && P < Infinity)
  ) {
    validateConditions(conditions); // throws with the precise message
  }
  const nutrients = nutrientsIn ?? NO_NUTRIENTS;
  if (
    badTotal(nutrients.totalPhosphate) ||
    badTotal(nutrients.totalSilicate) ||
    badTotal(nutrients.totalAmmonia) ||
    badTotal(nutrients.totalSulfide) ||
    badTotal(nutrients.totalCalcium) ||
    badTotal(nutrients.totalBorate) ||
    badTotal(nutrients.totalFluoride) ||
    badTotal(nutrients.totalSulfate)
  ) {
    validateNutrients(nutrients); // throws with the precise message
  }
  const K = getKSet(
    T,
    S,
    P,
    options,
    override(nutrients.totalBorate),
    override(nutrients.totalFluoride),
    override(nutrients.totalSulfate),
    override(nutrients.totalCalcium),
  );
  if (K.freshwater) {
    scratchN.TP = 0;
    scratchN.TSi = 0;
    scratchN.TNH4 = 0;
    scratchN.TH2S = 0;
  } else {
    scratchN.TP = (nutrients.totalPhosphate ?? 0) * 1e-6;
    scratchN.TSi = (nutrients.totalSilicate ?? 0) * 1e-6;
    scratchN.TNH4 = (nutrients.totalAmmonia ?? 0) * 1e-6;
    scratchN.TH2S = (nutrients.totalSulfide ?? 0) * 1e-6;
  }
  return K;
}

function checkTADIC(alkalinity: number, dic: number): void {
  if (!Number.isFinite(alkalinity) || !Number.isFinite(dic)) {
    throw new Error(`TA and DIC must be finite numbers (got TA = ${alkalinity}, DIC = ${dic}).`);
  }
  if (dic < 0) throw new Error(`DIC cannot be negative (got ${dic} µmol/kg).`);
}

/** Fast TA + DIC → speciation (no buffers, no warnings). */
export function fromTADIC(
  alkalinity: number,
  dic: number,
  conditions: Conditions,
  nutrients: Nutrients,
  options: EngineOptions,
): FastState {
  checkTADIC(alkalinity, dic);
  const K = fastSetup(conditions, nutrients, options);
  const DIC = dic * 1e-6;
  const pH = pHFromTADIC(alkalinity * 1e-6, DIC, K, scratchN);
  const h = Math.pow(10, -pH);
  const K1 = K.K1;
  const K2 = K.K2;
  const D = h * h + K1 * h + K1 * K2;
  const CO2 = (DIC * h * h) / D;
  const CO3 = (DIC * K1 * K2) / D;
  const fCO2 = CO2 / K.K0;
  return {
    H: h,
    pH,
    pCO2: (fCO2 / K.fugFac) * 1e6,
    fCO2: fCO2 * 1e6,
    CO2: CO2 * 1e6,
    HCO3: ((DIC * K1 * h) / D) * 1e6,
    CO3: CO3 * 1e6,
    saturationCalcite: (CO3 * K.TCa) / K.KspCa,
    saturationAragonite: (CO3 * K.TCa) / K.KspAr,
  };
}

/** DIC (µmol/kg) of water with the given TA that is in equilibrium with pCO2 (µatm). */
export function dicAtPCO2(
  alkalinity: number,
  pCO2: number,
  conditions: Conditions,
  nutrients: Nutrients,
  options: EngineOptions,
): number {
  if (!Number.isFinite(alkalinity) || !Number.isFinite(pCO2) || pCO2 < 0) {
    throw new Error(`TA must be finite and pCO2 finite and ≥ 0 (got TA = ${alkalinity}, pCO2 = ${pCO2}).`);
  }
  const K = fastSetup(conditions, nutrients, options);
  const fCO2 = pCO2 * 1e-6 * K.fugFac;
  const pH = pHFromTAfCO2(alkalinity * 1e-6, fCO2, K, scratchN);
  return dicFromPHfCO2(pH, fCO2, K) * 1e6;
}

/** (∂DIC/∂TA) at constant pCO2 for the given state; psi = 2·slope − 1. */
export function isocapnicSlope(
  alkalinity: number,
  dic: number,
  conditions: Conditions,
  nutrients: Nutrients,
  options: EngineOptions,
): number {
  checkTADIC(alkalinity, dic);
  const K = fastSetup(conditions, nutrients, options);
  const DIC = dic * 1e-6;
  const pH = pHFromTADIC(alkalinity * 1e-6, DIC, K, scratchN);
  return isocapnicSlopeAt(Math.pow(10, -pH), DIC, K, scratchN);
}

/** Full state from TA and DIC (convenience wrapper around solve). */
export function stateFromTADIC(
  alkalinity: number,
  dic: number,
  conditions: Conditions,
  nutrients: Nutrients,
  options: EngineOptions,
): CarbonateState {
  return solve(
    {
      ...nutrients,
      temperature: conditions.temperature,
      salinity: conditions.salinity,
      pressure: conditions.pressure,
      par1: { type: 'alkalinity', value: alkalinity },
      par2: { type: 'dic', value: dic },
    },
    options,
  ).input;
}

/**
 * pCO2 (µatm) of air in equilibrium with water at the given temperature/salinity, from the dry-air mole fraction
 * xCO2 (ppm) and barometric pressure (atm): pCO2 = xCO2 · (P_atm − pH2O) (Weiss & Price 1980 vapour pressure).
 * T and S must be inside CONDITION_LIMITS, and pH2O must be below P_atm (otherwise there is no dry air).
 */
export function atmosphericPCO2(xCO2: number, temperature: number, salinity: number, pressureAtm = 1): number {
  if (![xCO2, temperature, salinity, pressureAtm].every(Number.isFinite)) {
    throw new Error('atmosphericPCO2: all arguments must be finite numbers.');
  }
  if (xCO2 < 0) throw new Error(`atmosphericPCO2: xCO2 cannot be negative (got ${xCO2} ppm).`);
  if (salinity < 0 || pressureAtm <= 0) throw new Error('atmosphericPCO2: salinity must be ≥ 0 and pressure > 0.');
  validateConditions({ temperature, salinity }, 'atmosphericPCO2');
  const pH2O = vapourPressureWeissPrice1980(temperature + KELVIN_OFFSET, salinity);
  if (!(pH2O < pressureAtm)) {
    throw new Error(
      `atmosphericPCO2: the water vapour pressure (${pH2O.toPrecision(4)} atm at ${temperature} °C, S ${salinity}) is ` +
        `not below the barometric pressure (${pressureAtm} atm), so the air has no dry fraction.`,
    );
  }
  return xCO2 * (pressureAtm - pH2O);
}

/**
 * The options with the seacarb automatic choices resolved at these conditions, i.e. the formulations the engine
 * actually evaluates there: k1k2 'seacarb_auto' → 'lueker2000' or 'waters2014_seacarb' (seacarb 3.4.3 k1k2 = "x"),
 * kf 'seacarb_auto' → 'perez_fraga1987' or 'dickson_riley1979' (kf = "x"). Every other option is returned unchanged.
 * Throws for invalid options or conditions.
 */
export function resolveOptions(conditions: Conditions, options: EngineOptions): EngineOptions {
  validateOptions(options);
  const c = validateConditions(conditions);
  const S = options.k1k2 === 'millero1979_freshwater' ? 0 : c.salinity;
  return resolveSeacarbOptions(options, c.temperature, S);
}

/**
 * First-order (Gaussian) uncertainty propagation, Orr et al. (2018) method.
 * Result keys are UNCERTAINTY_OUTPUTS (plus `<name>_out` when input.output is given); each entry holds the value,
 * the combined standard uncertainty and one component per source given in `spec` (same units as the value).
 * `scheme` (optional) selects how derivatives are estimated: 'central' (default, ≈ exact) or 'pyco2sys-forward'
 * (PyCO2SYS 1.8.3.4 forward differences, to reproduce its numbers exactly).
 */
export function propagateUncertainty(
  input: SystemInput,
  options: EngineOptions,
  spec: UncertaintySpec,
  scheme: DerivativeScheme = 'central',
): UncertaintyResult {
  return propagate(input, options, spec, scheme);
}

/**
 * Human-readable warnings when T/S/P fall outside the published validity range of the chosen constants (the
 * seacarb automatic options are checked as resolved at these conditions). With `nutrients`, the phosphate,
 * silicate, ammonia and sulfide constants are also checked where that total is > 0. Solved states carry these
 * warnings plus option-specific notes (fH, Ω in fresh water, which formulation a seacarb option uses).
 */
export function validityWarnings(conditions: Conditions, options: EngineOptions, nutrients?: Nutrients): string[] {
  validateOptions(options);
  const c = validateConditions(conditions);
  return computeValidityWarnings(c, options, nutrients === undefined ? undefined : validateNutrients(nutrients));
}

/** Seawater density, kg/m³, EOS-80 (Millero & Poisson 1981) at 1 atm. */
export function seawaterDensity(temperature: number, salinity: number): number {
  if (!Number.isFinite(temperature) || !Number.isFinite(salinity) || salinity < 0) {
    throw new Error('seawaterDensity: temperature and salinity must be finite, salinity ≥ 0.');
  }
  return eos80Density(temperature, salinity);
}
