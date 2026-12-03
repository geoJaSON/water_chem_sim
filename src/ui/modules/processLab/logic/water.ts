/**
 * Starting water and atmosphere of the process lab: text forms (kept as text while editing), their parsing, and the
 * construction of a WaterState with the engine. Pure TS (no DOM).
 *
 * - The carbonate system is given by any engine input pair (TA, DIC, pH, pCO₂, fCO₂); pairs other than TA + DIC are
 *   solved with engine.solve at the water's T, S and nutrients (pH on the scale chosen in Settings).
 * - "Start at air equilibrium" keeps TA and replaces DIC by the DIC in equilibrium with the lab atmosphere
 *   (processes.equilibriumDIC → engine.dicAtPCO2).
 * - O₂ is either a value or air saturation (Garcia & Gordon 1992, processes.oxygenSaturation): an explicit, labelled
 *   assumption when the source gives no O₂.
 * - Total calcium is optional: blank = proportional to salinity (Riley & Tongudai 1967, the engine default), which
 *   gives river water no calcium at S 0; a value sets the calcium excess (total − salinity-derived).
 * - The water is a surface water (hydrostatic pressure 0 dbar), so that air–sea equilibration is meaningful.
 */
import { atmosphericPCO2, solve, type EngineOptions, type ParamType } from '../../../../engine';
import {
  equilibriumDIC,
  makeWaterState,
  oxygenSaturation,
  salinityDerivedTotals,
  stateProblems,
  type Atmosphere,
  type WaterState,
} from '../../../../processes';
import { numText, parseNum } from './util';
import { describeError } from '../../../lib/errors';
import { isRecord } from '../../../lib/storage';
import { CUSTOM_PRESET_ID, findWaterPreset, type WaterPreset, type WaterPresetValues } from './presets';

export const PAIR_TYPES: ParamType[] = ['alkalinity', 'dic', 'pH', 'pCO2', 'fCO2'];

export const PAIR_LABEL: Record<ParamType, string> = {
  alkalinity: 'TA',
  dic: 'DIC',
  pH: 'pH',
  pCO2: 'pCO₂',
  fCO2: 'fCO₂',
};

export function pairAllowed(a: ParamType, b: ParamType): boolean {
  if (a === b) return false;
  return !((a === 'pCO2' && b === 'fCO2') || (a === 'fCO2' && b === 'pCO2'));
}

export type NutrientKey = 'nitrate' | 'ammonium' | 'phosphate' | 'silicate' | 'sulfide';
export const NUTRIENT_KEYS: NutrientKey[] = ['nitrate', 'ammonium', 'phosphate', 'silicate', 'sulfide'];
export const NUTRIENT_LABEL: Record<NutrientKey, string> = {
  nitrate: 'Nitrate NO₃⁻',
  ammonium: 'Ammonium NH₄⁺ + NH₃',
  phosphate: 'Phosphate',
  silicate: 'Silicate',
  sulfide: 'Sulfide H₂S + HS⁻',
};

export interface WaterForm {
  /** WATER_PRESETS id or 'custom' */
  presetId: string;
  pair: [ParamType, ParamType];
  values: Record<ParamType, string>;
  temperature: string;
  salinity: string;
  nitrate: string;
  ammonium: string;
  phosphate: string;
  silicate: string;
  sulfide: string;
  oxygenMode: 'saturation' | 'value';
  oxygen: string;
  /** total calcium, µmol/kg; blank = proportional to salinity (Riley & Tongudai 1967) */
  calcium: string;
  /** replace DIC by the DIC in equilibrium with the lab atmosphere (TA kept) */
  atEquilibrium: boolean;
}

const num = numText;

/** Below this salinity a calcium proportional to S is flagged as an assumption (it misses river-borne calcium). */
export const CALCIUM_ASSUMED_BELOW_S = 20;

export const CALCIUM_ASSUMED_TEXT =
  'Total Ca assumed proportional to salinity (Riley & Tongudai 1967), so a low-salinity or river water gets little or no calcium; river water carries its own Ca (≈TA/2 for Ca–HCO₃ waters). Enter total Ca if it is known: it changes Ω and how much CaCO₃ can form, not TA or DIC.';

/**
 * Total calcium (µmol/kg) → calcium excess over the salinity-derived total of the engine (Riley & Tongudai 1967 ∝ S;
 * zero for the freshwater constants), so that the excess mixes linearly like every other concentration.
 */
export function calciumExcessFor(state: WaterState, totalCalcium: number, options: EngineOptions): number {
  return totalCalcium - salinityDerivedTotals(state, options).calcium;
}

/** Form filled from a preset (TA + DIC pair, nutrients as given or 0, O₂ as given or air saturation). */
export function formFromPreset(preset: WaterPreset, atEquilibrium = false): WaterForm {
  const v: WaterPresetValues = preset.values;
  return {
    presetId: preset.id,
    pair: ['alkalinity', 'dic'],
    values: { alkalinity: num(v.alkalinity), dic: num(v.dic), pH: '8.05', pCO2: '400', fCO2: '400' },
    temperature: num(v.temperature),
    salinity: num(v.salinity),
    nitrate: num(v.nitrate ?? 0),
    ammonium: num(v.ammonium ?? 0),
    phosphate: num(v.phosphate ?? 0),
    silicate: num(v.silicate ?? 0),
    sulfide: num(v.sulfide ?? 0),
    oxygenMode: v.oxygen == null ? 'saturation' : 'value',
    oxygen: v.oxygen == null ? '' : num(v.oxygen),
    calcium: v.calcium == null ? '' : num(v.calcium),
    atEquilibrium,
  };
}

export const DEFAULT_START_PRESET = 'shinnecock_sc_mean';

export function defaultWaterForm(): WaterForm {
  const p = findWaterPreset(DEFAULT_START_PRESET);
  if (!p) throw new Error('Missing default water preset.');
  return formFromPreset(p, true);
}

/** True when the form still holds exactly the values of its preset (equilibrium option and O₂ mode aside). */
export function formMatchesPreset(form: WaterForm): boolean {
  if (form.presetId === CUSTOM_PRESET_ID) return false;
  const p = findWaterPreset(form.presetId);
  if (!p) return false;
  const ref = formFromPreset(p, form.atEquilibrium);
  if (form.pair[0] !== 'alkalinity' || form.pair[1] !== 'dic') return false;
  const same = (a: string, b: string) => parseNum(a) === parseNum(b);
  return (
    same(form.values.alkalinity, ref.values.alkalinity) &&
    same(form.values.dic, ref.values.dic) &&
    same(form.temperature, ref.temperature) &&
    same(form.salinity, ref.salinity) &&
    same(form.nitrate, ref.nitrate) &&
    same(form.ammonium, ref.ammonium) &&
    same(form.phosphate, ref.phosphate) &&
    same(form.silicate, ref.silicate) &&
    same(form.sulfide, ref.sulfide) &&
    (p.values.calcium == null ? (form.calcium ?? '').trim() === '' : same(form.calcium, ref.calcium)) &&
    (p.values.oxygen == null ? form.oxygenMode === 'saturation' : form.oxygenMode === 'value' && same(form.oxygen, ref.oxygen))
  );
}

const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.length < 64 ? v : fallback);

export function sanitizeWaterForm(raw: unknown, fallback: WaterForm = defaultWaterForm()): WaterForm {
  if (!isRecord(raw)) return fallback;
  const d = fallback;
  const pairRaw = Array.isArray(raw.pair) ? raw.pair : [];
  const p0 = PAIR_TYPES.includes(pairRaw[0] as ParamType) ? (pairRaw[0] as ParamType) : d.pair[0];
  const p1 = PAIR_TYPES.includes(pairRaw[1] as ParamType) ? (pairRaw[1] as ParamType) : d.pair[1];
  const vals = isRecord(raw.values) ? raw.values : {};
  const presetId =
    typeof raw.presetId === 'string' && (raw.presetId === CUSTOM_PRESET_ID || findWaterPreset(raw.presetId))
      ? raw.presetId
      : d.presetId;
  return {
    presetId,
    pair: pairAllowed(p0, p1) ? [p0, p1] : d.pair,
    values: {
      alkalinity: str(vals.alkalinity, d.values.alkalinity),
      dic: str(vals.dic, d.values.dic),
      pH: str(vals.pH, d.values.pH),
      pCO2: str(vals.pCO2, d.values.pCO2),
      fCO2: str(vals.fCO2, d.values.fCO2),
    },
    temperature: str(raw.temperature, d.temperature),
    salinity: str(raw.salinity, d.salinity),
    nitrate: str(raw.nitrate, d.nitrate),
    ammonium: str(raw.ammonium, d.ammonium),
    phosphate: str(raw.phosphate, d.phosphate),
    silicate: str(raw.silicate, d.silicate),
    sulfide: str(raw.sulfide, d.sulfide),
    oxygenMode: raw.oxygenMode === 'value' || raw.oxygenMode === 'saturation' ? raw.oxygenMode : d.oxygenMode,
    oxygen: str(raw.oxygen, d.oxygen),
    // files from before the calcium field have none: blank (proportional to S) is what they used
    calcium: str(raw.calcium, ''),
    atEquilibrium: typeof raw.atEquilibrium === 'boolean' ? raw.atEquilibrium : d.atEquilibrium,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Atmosphere of the lab
// ---------------------------------------------------------------------------------------------------------------

/**
 * 'settings': the global atmosphere (Settings drawer). 'xco2': a lab-only dry-air mole fraction and pressure.
 * 'pco2': a lab-only air pCO₂ (µatm, moist air at 1 atm) at the STARTING water's T and S, converted to the xCO₂
 * that gives it: xCO₂ = pCO₂ / (1 − pH₂O(T, S)) (engine.atmosphericPCO2, Weiss & Price 1980). The xCO₂ is then held
 * fixed, so the air pCO₂ follows the water vapour pressure if the temperature changes later.
 */
export type AtmosphereMode = 'settings' | 'xco2' | 'pco2';

export interface AtmosphereForm {
  mode: AtmosphereMode;
  xCO2: string;
  pressureAtm: string;
  pCO2: string;
}

export function defaultAtmosphereForm(): AtmosphereForm {
  return { mode: 'settings', xCO2: '425', pressureAtm: '1', pCO2: '420' };
}

export function sanitizeAtmosphereForm(raw: unknown): AtmosphereForm {
  const d = defaultAtmosphereForm();
  if (!isRecord(raw)) return d;
  return {
    mode: raw.mode === 'xco2' || raw.mode === 'pco2' || raw.mode === 'settings' ? raw.mode : d.mode,
    xCO2: str(raw.xCO2, d.xCO2),
    pressureAtm: str(raw.pressureAtm, d.pressureAtm),
    pCO2: str(raw.pCO2, d.pCO2),
  };
}

/**
 * The lab's own xCO₂ mode set to a given atmosphere (e.g. the Settings atmosphere a scenario was saved with): the lab
 * then computes with it whatever Settings hold, and Settings are not changed. String(n) round-trips every number.
 */
export function ownAtmosphereForm(form: AtmosphereForm, atmosphere: Atmosphere): AtmosphereForm {
  return { ...form, mode: 'xco2', xCO2: String(atmosphere.xCO2), pressureAtm: String(atmosphere.pressureAtm) };
}

export interface ResolvedAtmosphere {
  atmosphere: Atmosphere;
  /** human-readable description of where the numbers come from */
  description: string;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function resolveAtmosphere(
  form: AtmosphereForm,
  settings: Atmosphere,
  startTemperature: number,
  startSalinity: number,
): Parsed<ResolvedAtmosphere> {
  if (form.mode === 'settings') {
    return {
      ok: true,
      value: {
        atmosphere: { xCO2: settings.xCO2, pressureAtm: settings.pressureAtm },
        description: `Settings: xCO₂ ${settings.xCO2} ppm (dry air), ${settings.pressureAtm} atm`,
      },
    };
  }
  if (form.mode === 'xco2') {
    const x = parseNum(form.xCO2);
    const p = parseNum(form.pressureAtm);
    if (!(x >= 0)) return { ok: false, error: 'xCO₂ must be a number ≥ 0 ppm.' };
    // the range Settings accepts (0.05–10 atm, inclusive), so a Settings atmosphere can always be used here
    if (!(p >= 0.05 && p <= 10)) return { ok: false, error: 'Barometric pressure must be between 0.05 and 10 atm.' };
    return { ok: true, value: { atmosphere: { xCO2: x, pressureAtm: p }, description: `Lab: xCO₂ ${x} ppm (dry air), ${p} atm` } };
  }
  const pCO2 = parseNum(form.pCO2);
  if (!(pCO2 >= 0)) return { ok: false, error: 'Air pCO₂ must be a number ≥ 0 µatm.' };
  if (!Number.isFinite(startTemperature) || !(startSalinity >= 0)) {
    return { ok: false, error: 'The starting water needs a valid temperature and salinity to convert pCO₂ to xCO₂.' };
  }
  try {
    const dryFraction = atmosphericPCO2(1, startTemperature, startSalinity, 1); // = 1 − pH2O (atm)
    const xCO2 = pCO2 / dryFraction;
    return {
      ok: true,
      value: {
        atmosphere: { xCO2, pressureAtm: 1 },
        description: `Lab: air pCO₂ ${pCO2} µatm at ${Number(startTemperature.toPrecision(6))} °C, S ${Number(
          startSalinity.toPrecision(6),
        )} (≡ xCO₂ ${Number(xCO2.toPrecision(6))} ppm dry air, 1 atm)`,
      },
    };
  } catch (e) {
    return { ok: false, error: describeError(e) };
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Building the starting water
// ---------------------------------------------------------------------------------------------------------------

export type WaterField = ParamType | 'temperature' | 'salinity' | NutrientKey | 'oxygen' | 'calcium';

export interface BuiltWater {
  water: WaterState;
  /** DIC before replacing it by the air-equilibrium value (when atEquilibrium) */
  dicBeforeEquilibration?: number;
  oxygenFromSaturation: boolean;
  /** true when total Ca is the salinity-derived value (no Ca entered) */
  calciumFromSalinity: boolean;
}

export interface WaterBuildResult {
  result: Parsed<BuiltWater> | null;
  errors: Partial<Record<WaterField, string>>;
  /** temperature and salinity when they parse (needed for the pCO₂ atmosphere mode before the water exists) */
  temperature: number;
  salinity: number;
}

/** Parse the conditions only (T, S): used to resolve a pCO₂-mode atmosphere before the water is built. */
export function parseConditions(form: WaterForm): { temperature: number; salinity: number } {
  return { temperature: parseNum(form.temperature), salinity: parseNum(form.salinity) };
}

export function buildWater(form: WaterForm, options: EngineOptions, atmosphere: Atmosphere | null): WaterBuildResult {
  const errors: Partial<Record<WaterField, string>> = {};
  const read = (key: WaterField, text: string, opts: { required?: boolean; min?: number; minExclusive?: number } = {}) => {
    const t = text.trim();
    if (t === '') {
      if (opts.required) errors[key] = 'Required.';
      return opts.required ? Number.NaN : 0;
    }
    const v = parseNum(t);
    if (!Number.isFinite(v)) {
      errors[key] = 'Enter a number.';
      return Number.NaN;
    }
    if (opts.min != null && v < opts.min) errors[key] = `Must be at least ${opts.min}.`;
    if (opts.minExclusive != null && v <= opts.minExclusive) errors[key] = `Must be above ${opts.minExclusive}.`;
    return v;
  };
  const temperature = read('temperature', form.temperature, { required: true, min: -2 });
  if (!errors.temperature && temperature > 45) errors.temperature = 'Must be 45 °C or less.';
  const salinity = read('salinity', form.salinity, { required: true, min: 0 });
  if (!errors.salinity && salinity > 50) errors.salinity = 'Must be 50 or less.';
  const nutrients: Record<NutrientKey, number> = {
    nitrate: read('nitrate', form.nitrate, { min: 0 }),
    ammonium: read('ammonium', form.ammonium, { min: 0 }),
    phosphate: read('phosphate', form.phosphate, { min: 0 }),
    silicate: read('silicate', form.silicate, { min: 0 }),
    sulfide: read('sulfide', form.sulfide, { min: 0 }),
  };
  const [t1, t2] = form.pair;
  const v1 = read(t1, form.values[t1], { required: true });
  const v2 = read(t2, form.values[t2], { required: true });
  for (const [t, v] of [
    [t1, v1],
    [t2, v2],
  ] as const) {
    if (errors[t]) continue;
    if (t === 'dic' && !(v > 0)) errors[t] = 'DIC must be greater than 0.';
    if ((t === 'pCO2' || t === 'fCO2') && !(v > 0)) errors[t] = 'Must be greater than 0.';
  }
  let oxygen = Number.NaN;
  if (form.oxygenMode === 'value') oxygen = read('oxygen', form.oxygen, { required: true, min: 0 });
  const calciumText = (form.calcium ?? '').trim();
  const calcium = calciumText === '' ? undefined : read('calcium', calciumText, { min: 0 });

  const base = { errors, temperature, salinity };
  if (Object.keys(errors).length > 0) return { ...base, result: null };

  try {
    let alkalinity: number;
    let dic: number;
    if (t1 === 'alkalinity' && t2 === 'dic') {
      alkalinity = v1;
      dic = v2;
    } else if (t1 === 'dic' && t2 === 'alkalinity') {
      alkalinity = v2;
      dic = v1;
    } else {
      const solved = solve(
        {
          temperature,
          salinity,
          pressure: 0,
          totalPhosphate: nutrients.phosphate,
          totalSilicate: nutrients.silicate,
          totalAmmonia: nutrients.ammonium,
          totalSulfide: nutrients.sulfide,
          par1: { type: t1, value: v1 },
          par2: { type: t2, value: v2 },
        },
        options,
      ).input;
      alkalinity = solved.alkalinity;
      dic = solved.dic;
    }
    const oxygenFromSaturation = form.oxygenMode === 'saturation';
    if (oxygenFromSaturation) oxygen = oxygenSaturation(temperature, salinity, atmosphere?.pressureAtm ?? 1);
    let water = makeWaterState({ temperature, salinity, pressure: 0, alkalinity, dic, oxygen, ...nutrients });
    if (calcium !== undefined) water = { ...water, calciumExcess: calciumExcessFor(water, calcium, options) };
    let dicBeforeEquilibration: number | undefined;
    if (form.atEquilibrium) {
      if (!atmosphere) return { ...base, result: { ok: false, error: 'Air equilibrium needs a valid atmosphere.' } };
      dicBeforeEquilibration = water.dic;
      water = { ...water, dic: equilibriumDIC(water, atmosphere, options) };
    }
    const problems = stateProblems(water, options);
    if (problems.length > 0) return { ...base, result: { ok: false, error: problems.join(' ') } };
    return {
      ...base,
      result: { ok: true, value: { water, dicBeforeEquilibration, oxygenFromSaturation, calciumFromSalinity: calcium === undefined } },
    };
  } catch (e) {
    return { ...base, result: { ok: false, error: describeError(e) } };
  }
}

/**
 * A WaterState from fixed numbers (end-members, field samples): T, S, TA, DIC, optional nutrients, O₂ and total Ca
 * (absent = proportional to salinity).
 */
export function waterFromValues(
  v: WaterPresetValues,
  options: EngineOptions,
  atmosphere: Atmosphere | null,
  atEquilibrium: boolean,
): WaterState {
  const oxygen = v.oxygen ?? oxygenSaturation(v.temperature, v.salinity, atmosphere?.pressureAtm ?? 1);
  let w = makeWaterState({
    temperature: v.temperature,
    salinity: v.salinity,
    pressure: 0,
    alkalinity: v.alkalinity,
    dic: v.dic,
    nitrate: v.nitrate ?? 0,
    ammonium: v.ammonium ?? 0,
    phosphate: v.phosphate ?? 0,
    silicate: v.silicate ?? 0,
    sulfide: v.sulfide ?? 0,
    oxygen,
  });
  if (v.calcium != null) w = { ...w, calciumExcess: calciumExcessFor(w, v.calcium, options) };
  if (atEquilibrium) {
    if (!atmosphere) throw new Error('Air equilibrium needs a valid atmosphere.');
    w = { ...w, dic: equilibriumDIC(w, atmosphere, options) };
  }
  const problems = stateProblems(w, options);
  if (problems.length > 0) throw new Error(problems.join(' '));
  return w;
}
