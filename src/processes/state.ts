/**
 * Water state for the process lab (Module 2) and box models (Modules 3–4).
 *
 * All concentrations are µmol per kg of seawater, so that every tracked quantity mixes linearly by mass. Calcium and
 * sulfate are carried as EXCESSES relative to their salinity-derived totals — Riley & Tongudai (1967, Chem. Geol.
 * 2:263–269) for Ca and Morris & Riley (1966, Deep-Sea Res. 13:699–705) for SO₄, both proportional to salinity — so
 * that the excesses also mix linearly and processes (calcification, sulfate reduction) change only the excess.
 * The salinity-derived totals are obtained from the engine (getConstants(...).totals), never re-implemented here.
 *
 * The chemistry engine is used only through src/engine/index.ts.
 */
import {
  fromTADIC,
  getConstants,
  stateFromTADIC,
  type CarbonateState,
  type Conditions,
  type EngineOptions,
  type FastState,
  type Nutrients,
} from '../engine';

export interface WaterState {
  /** °C */
  temperature: number;
  /** practical salinity */
  salinity: number;
  /** hydrostatic pressure, dbar (0 at the surface) */
  pressure: number;
  /** total alkalinity, µmol/kg */
  alkalinity: number;
  /** dissolved inorganic carbon, µmol/kg */
  dic: number;
  /** nitrate, µmol/kg */
  nitrate: number;
  /** total ammonia (NH₄⁺ + NH₃), µmol/kg */
  ammonium: number;
  /** total phosphate, µmol/kg */
  phosphate: number;
  /** total silicate, µmol/kg */
  silicate: number;
  /** total sulfide (H₂S + HS⁻), µmol/kg */
  sulfide: number;
  /** dissolved oxygen, µmol/kg */
  oxygen: number;
  /** total Ca minus the Riley & Tongudai (1967) salinity-derived value, µmol/kg (may be negative) */
  calciumExcess: number;
  /** total SO₄ minus the Morris & Riley (1966) salinity-derived value, µmol/kg (may be negative) */
  sulfateExcess: number;
}

/** Concentration fields changed by processes and mixed linearly (everything except T, S, P). */
export const CONCENTRATION_FIELDS = [
  'alkalinity',
  'dic',
  'nitrate',
  'ammonium',
  'phosphate',
  'silicate',
  'sulfide',
  'oxygen',
  'calciumExcess',
  'sulfateExcess',
] as const;

export type ConcentrationField = (typeof CONCENTRATION_FIELDS)[number];

/** Change of each concentration field, µmol/kg (per µmol/kg of reaction extent for process vectors). */
export type Deltas = Record<ConcentrationField, number>;

export const FIELD_INFO: Readonly<Record<ConcentrationField, { label: string; symbol: string; unit: string }>> = {
  alkalinity: { label: 'Total alkalinity', symbol: 'TA', unit: 'µmol/kg' },
  dic: { label: 'Dissolved inorganic carbon', symbol: 'DIC', unit: 'µmol/kg' },
  nitrate: { label: 'Nitrate', symbol: 'NO₃⁻', unit: 'µmol/kg' },
  ammonium: { label: 'Total ammonia', symbol: 'NH₄⁺+NH₃', unit: 'µmol/kg' },
  phosphate: { label: 'Total phosphate', symbol: 'PO₄', unit: 'µmol/kg' },
  silicate: { label: 'Total silicate', symbol: 'Si(OH)₄', unit: 'µmol/kg' },
  sulfide: { label: 'Total sulfide', symbol: 'H₂S+HS⁻', unit: 'µmol/kg' },
  oxygen: { label: 'Dissolved oxygen', symbol: 'O₂', unit: 'µmol/kg' },
  calciumExcess: { label: 'Calcium excess', symbol: 'ΔCa²⁺', unit: 'µmol/kg' },
  sulfateExcess: { label: 'Sulfate excess', symbol: 'ΔSO₄²⁻', unit: 'µmol/kg' },
};

export function zeroDeltas(): Deltas {
  return {
    alkalinity: 0,
    dic: 0,
    nitrate: 0,
    ammonium: 0,
    phosphate: 0,
    silicate: 0,
    sulfide: 0,
    oxygen: 0,
    calciumExcess: 0,
    sulfateExcess: 0,
  };
}

/** A full WaterState from a partial one (missing nutrients, excesses and pressure default to 0). */
export function makeWaterState(
  s: Pick<WaterState, 'temperature' | 'salinity' | 'alkalinity' | 'dic'> & Partial<WaterState>,
): WaterState {
  return {
    temperature: s.temperature,
    salinity: s.salinity,
    pressure: s.pressure ?? 0,
    alkalinity: s.alkalinity,
    dic: s.dic,
    nitrate: s.nitrate ?? 0,
    ammonium: s.ammonium ?? 0,
    phosphate: s.phosphate ?? 0,
    silicate: s.silicate ?? 0,
    sulfide: s.sulfide ?? 0,
    oxygen: s.oxygen ?? 0,
    calciumExcess: s.calciumExcess ?? 0,
    sulfateExcess: s.sulfateExcess ?? 0,
  };
}

/** state + extent × vector (closed system). Does not validate. */
export function addDeltas(state: WaterState, deltas: Deltas, extent = 1): WaterState {
  const out = { ...state };
  for (const f of CONCENTRATION_FIELDS) out[f] = state[f] + extent * deltas[f];
  return out;
}

export function engineConditions(state: WaterState): Conditions {
  return { temperature: state.temperature, salinity: state.salinity, pressure: state.pressure };
}

/**
 * Salinity-derived totals of calcium and sulfate (µmol/kg) as the engine computes them at this salinity:
 * Riley & Tongudai (1967) and Morris & Riley (1966). They are zero for the Millero (1979) freshwater option, for
 * which the engine sets salinity to 0 (then calciumExcess is the whole calcium concentration).
 */
export function salinityDerivedTotals(state: WaterState, options: EngineOptions): { calcium: number; sulfate: number } {
  const t = getConstants(engineConditions(state), options).totals; // mol/kg
  return { calcium: t.calcium * 1e6, sulfate: t.sulfate * 1e6 };
}

/** Total calcium and total sulfate, µmol/kg. */
export function totalCalciumSulfate(state: WaterState, options: EngineOptions): { calcium: number; sulfate: number } {
  const d = salinityDerivedTotals(state, options);
  return { calcium: d.calcium + state.calciumExcess, sulfate: d.sulfate + state.sulfateExcess };
}

/**
 * Engine nutrient input for this water. Total Ca and total SO₄ are passed as overrides only when an excess is
 * non-zero (so a water without excesses reproduces the engine defaults bit for bit).
 * Throws if a total that must be ≥ 0 is negative.
 */
export function engineNutrients(state: WaterState, options: EngineOptions): Nutrients {
  const n: Nutrients = {
    totalPhosphate: state.phosphate,
    totalSilicate: state.silicate,
    totalAmmonia: state.ammonium,
    totalSulfide: state.sulfide,
  };
  if (state.calciumExcess !== 0 || state.sulfateExcess !== 0) {
    const d = salinityDerivedTotals(state, options);
    if (state.calciumExcess !== 0) n.totalCalcium = d.calcium + state.calciumExcess;
    if (state.sulfateExcess !== 0) n.totalSulfate = d.sulfate + state.sulfateExcess;
  }
  for (const key of Object.keys(n) as (keyof Nutrients)[]) {
    const v = n[key] as number;
    // round-off from consuming a pool exactly (e.g. −1e-13) is treated as zero
    if (v < 0 && v > -1e-9) n[key] = 0;
    else if (!(v >= 0)) throw new Error(`Water state gives a negative or invalid ${key} (${v} µmol/kg).`);
  }
  return n;
}

/** Full carbonate-system solution (all CO2SYS outputs, buffer factors, Ω) for this water. */
export function chemistry(state: WaterState, options: EngineOptions): CarbonateState {
  return stateFromTADIC(state.alkalinity, state.dic, engineConditions(state), engineNutrients(state, options), options);
}

/** Fast speciation (pH, pCO₂, fCO₂, CO₂*, HCO₃⁻, CO₃²⁻, Ω) for hot loops. */
export function fastChemistry(state: WaterState, options: EngineOptions): FastState {
  return fromTADIC(state.alkalinity, state.dic, engineConditions(state), engineNutrients(state, options), options);
}

/** Problems that make a state physically impossible (negative concentrations of non-negative quantities). */
export function stateProblems(state: WaterState, options: EngineOptions, tolerance = 1e-9): string[] {
  const issues: string[] = [];
  const finite: (keyof WaterState)[] = ['temperature', 'salinity', 'pressure', ...CONCENTRATION_FIELDS];
  for (const k of finite) {
    if (!Number.isFinite(state[k])) issues.push(`${k} is not a finite number (${state[k]}).`);
  }
  if (issues.length > 0) return issues;
  const nonNegative: ConcentrationField[] = ['dic', 'nitrate', 'ammonium', 'phosphate', 'silicate', 'sulfide', 'oxygen'];
  for (const f of nonNegative) {
    if (state[f] < -tolerance) issues.push(`${FIELD_INFO[f].label} would be negative (${state[f].toPrecision(6)} µmol/kg).`);
  }
  if (state.salinity < 0) issues.push(`Salinity cannot be negative (${state.salinity}).`);
  const tot = totalCalciumSulfate(state, options);
  if (tot.calcium < -tolerance) issues.push(`Total calcium would be negative (${tot.calcium.toPrecision(6)} µmol/kg).`);
  if (tot.sulfate < -tolerance) issues.push(`Total sulfate would be negative (${tot.sulfate.toPrecision(6)} µmol/kg).`);
  return issues;
}
