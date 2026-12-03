/**
 * Editable water description for the box (initial and inflow water): any engine pair (TA, DIC, pH, pCO₂, fCO₂) at a
 * stated temperature and salinity, nutrients, O₂, and an option to start at equilibrium with the air.
 *
 * The pair is converted to TA and DIC with the engine (`solve`, at the stated T and S, with the nutrients as
 * acid–base totals). "Start at air equilibrium" replaces DIC by the DIC in equilibrium with the air at the box's
 * starting temperature and salinity (TA, which is conserved, is kept) using the process library's
 * `equilibriumDIC` — the same function the box model uses for the potential exchange — so the run starts with no
 * air–sea disequilibrium.
 *
 * Named waters come from the synthesis presets (docs/SCIENCE_SYNTHESIS.md D1, D3, D4, D5, D8) and from Tomasetti et
 * al. (2023) Table 5 (src/data/tomasetti2023.ts); their values are inputs as printed (or a mean of printed values).
 */
import { solve, type EngineOptions, type ParamType } from '../../../engine';
import { TOMASETTI_TABLE5 } from '../../../data/tomasetti2023';
import {
  equilibriumDIC,
  fastChemistry,
  makeWaterState,
  oxygenSaturation,
  stateProblems,
  type Atmosphere,
  type WaterState,
} from '../../../processes';
import { parseInputNumber } from '../../components/NumberField';
import { describeError } from '../../lib/errors';
import { isRecord } from '../../lib/storage';
import { describeValue, joinPath, recordAt, reportNotRecord, reportReplaced, textValue } from './sanitize';

export const PARAM_TYPES: readonly ParamType[] = ['alkalinity', 'dic', 'pH', 'pCO2', 'fCO2'];

export const PARAM_LABEL: Record<ParamType, { short: string; long: string; unit: string; step: number }> = {
  alkalinity: { short: 'TA', long: 'Total alkalinity', unit: 'µmol/kg', step: 1 },
  dic: { short: 'DIC', long: 'Dissolved inorganic carbon', unit: 'µmol/kg', step: 1 },
  pH: { short: 'pH', long: 'pH', unit: '', step: 0.001 },
  pCO2: { short: 'pCO₂', long: 'pCO₂', unit: 'µatm', step: 1 },
  fCO2: { short: 'fCO₂', long: 'fCO₂', unit: 'µatm', step: 1 },
};

/** Any two different parameters except pCO₂ with fCO₂ (one follows from the other). */
export function pairAllowed(a: ParamType, b: ParamType): boolean {
  if (a === b) return false;
  return !((a === 'pCO2' && b === 'fCO2') || (a === 'fCO2' && b === 'pCO2'));
}

/** Picking a third parameter replaces the older choice (or its incompatible partner). */
export function nextPair(pair: [ParamType, ParamType], pick: ParamType): [ParamType, ParamType] {
  if (pair.includes(pick)) return pair;
  const [older, newer] = pair;
  if (!pairAllowed(newer, pick)) return [older, pick];
  return [newer, pick];
}

export interface WaterForm {
  pair: [ParamType, ParamType];
  values: Record<ParamType, string>;
  /** temperature at which the pair was measured, °C */
  temperature: string;
  salinity: string;
  nitrate: string;
  ammonium: string;
  phosphate: string;
  silicate: string;
  sulfide: string;
  oxygenMode: 'saturation' | 'value';
  oxygen: string;
  /** replace DIC by the DIC in equilibrium with the air at the box's starting T and S */
  equilibrate: boolean;
  /** id of the named water last applied (display only; edits keep it) */
  presetId: string | null;
}

export const DEFAULT_WATER: WaterForm = {
  pair: ['alkalinity', 'dic'],
  values: { alkalinity: '2300', dic: '2080', pH: '8.05', pCO2: '400', fCO2: '400' },
  temperature: '15',
  salinity: '35',
  nitrate: '0',
  ammonium: '0',
  phosphate: '0',
  silicate: '0',
  sulfide: '0',
  oxygenMode: 'saturation',
  oxygen: '250',
  equilibrate: false,
  presetId: 'pernet2025',
};

export type WaterField = ParamType | 'temperature' | 'salinity' | 'nitrate' | 'ammonium' | 'phosphate' | 'silicate' | 'sulfide' | 'oxygen';

// ---------------------------------------------------------------------------------------------------------------
// Named waters
// ---------------------------------------------------------------------------------------------------------------

export interface WaterPreset {
  id: string;
  label: string;
  /** TA, DIC µmol/kg; T °C; S */
  alkalinity: number;
  dic: number;
  temperature: number;
  salinity: number;
  /** provenance: synthesis section and paper page */
  source: string;
  /** synthesis tag: P printed, D derived, F read from a figure */
  tag: 'P' | 'D' | 'F' | 'P/F';
  /** recommended constant set (src/engine/presets.ts id) */
  constantsPresetId: string;
  note?: string;
}

function mean(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

const SC_ROWS = TOMASETTI_TABLE5.filter((r) => r.site === 'SC');

export const WATER_PRESETS: WaterPreset[] = [
  {
    id: 'pernet2025',
    label: 'Pernet et al. (2025) App. A reference water',
    alkalinity: 2300,
    dic: 2080,
    temperature: 15,
    salinity: 35,
    source: 'Pernet et al. 2025, Rev. Aquaculture 17:e12954, App. A (PER p.12); synthesis D4',
    tag: 'P',
    constantsPresetId: 'seacarb_default',
    note: 'pCO₂ ≈ 397 µatm with seacarb defaults (synthesis E5).',
  },
  {
    id: 't23_sc_mean',
    label: 'Shinnecock Bay control (SC), summer 2021 mean',
    alkalinity: mean(SC_ROWS.map((r) => r.alkalinity)),
    dic: mean(SC_ROWS.map((r) => r.dic)),
    temperature: mean(SC_ROWS.map((r) => r.temperature)),
    salinity: mean(SC_ROWS.map((r) => r.salinity)),
    source: `Mean of the ${SC_ROWS.length} SC samples of Tomasetti et al. 2023, Table 5 (T23 p.11); synthesis D1 (ext:tomasetti A3.5)`,
    tag: 'D',
    constantsPresetId: 'tomasetti2023',
    note: 'Biased to night/dawn and summer sampling (synthesis D1 caveats); every SC sample had pCO₂ ≥ 445 µatm.',
  },
  {
    id: 'chen2025',
    label: 'Chen et al. (2025) mesocosm initial water',
    alkalinity: 2750,
    dic: 2455,
    temperature: 25.9,
    salinity: 29.0,
    source: 'Chen et al. 2025, PNAS 122:e2504004122: TA, DIC (CHEN p.2); T and S read from Fig. 1A [F]; synthesis D3',
    tag: 'P/F',
    constantsPresetId: 'seacarb_default',
    note: 'Fertilised, closed mesocosms; pCO₂ ≈ 519 µatm with seacarb defaults (synthesis E26).',
  },
  {
    id: 'hooper_l4',
    label: 'Western Channel L4 annual mean (Hooper et al. 2025)',
    alkalinity: 2325.17,
    dic: 2095.78,
    temperature: 12.53,
    salinity: 35.03,
    source: 'Hooper et al. 2025, Frontiers in Climate 7:1528951, Table 1 (HOO p.4); synthesis D5',
    tag: 'P',
    constantsPresetId: 'seacarb_default',
  },
  {
    id: 'zeebe_interglacial',
    label: 'Zeebe (2012) interglacial surface water',
    alkalinity: 2284,
    dic: 2000,
    temperature: 15,
    salinity: 35,
    source: 'Zeebe 2012, Annu. Rev. Earth Planet. Sci. 40, p.152 [12]; synthesis D8',
    tag: 'P',
    constantsPresetId: 'seacarb_default',
  },
  {
    id: 'zeebe_glacial',
    label: 'Zeebe (2012) glacial surface water',
    alkalinity: 2353,
    dic: 2006,
    temperature: 12,
    salinity: 36,
    source: 'Zeebe 2012, Annu. Rev. Earth Planet. Sci. 40, p.152 [12]; synthesis D8',
    tag: 'P',
    constantsPresetId: 'seacarb_default',
  },
  ...TOMASETTI_TABLE5.map(
    (r, i): WaterPreset => ({
      id: `t23_${i}`,
      label: `Tomasetti 2023 Table 5: ${r.site}, ${r.event} EDT`,
      alkalinity: r.alkalinity,
      dic: r.dic,
      temperature: r.temperature,
      salinity: r.salinity,
      source: 'Tomasetti et al. 2023, Global Change Biology 29:6572–6590, Table 5 (T23 p.11)',
      tag: 'P',
      constantsPresetId: 'tomasetti2023',
    }),
  ),
];

export function findWaterPreset(id: string | null | undefined): WaterPreset | undefined {
  return id ? WATER_PRESETS.find((p) => p.id === id) : undefined;
}

/** Number as an input string with up to 10 significant digits (no float noise). */
export function inputNumber(x: number): string {
  if (!Number.isFinite(x)) return String(x);
  return String(Number(x.toPrecision(10)));
}

/** Water form filled from a named water (TA–DIC pair); nutrients and O₂ settings are kept from `base`. */
export function waterFromPreset(preset: WaterPreset, base: WaterForm = DEFAULT_WATER): WaterForm {
  return {
    ...base,
    pair: ['alkalinity', 'dic'],
    values: { ...base.values, alkalinity: inputNumber(preset.alkalinity), dic: inputNumber(preset.dic) },
    temperature: inputNumber(preset.temperature),
    salinity: inputNumber(preset.salinity),
    presetId: preset.id,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------------------------------------------

export interface WaterContext {
  options: EngineOptions;
  /** air at the start of the run (for "start at air equilibrium" and O₂ saturation) */
  atmosphere: Atmosphere;
  /** box temperature at t = 0 (equilibrium and O₂ saturation are evaluated there; default: the water's T) */
  boxTemperature?: number;
  /** salinity imposed on the water (a prescribed salinity at t = 0); default: the water's S */
  salinityOverride?: number;
}

export interface WaterInfo {
  alkalinity: number;
  dic: number;
  /** DIC from the pair before "start at air equilibrium" replaced it */
  dicFromPair: number;
  temperature: number;
  salinity: number;
  pH: number;
  pCO2: number;
  oxygen: number;
}

export interface ParsedWater {
  water: WaterState | null;
  errors: Partial<Record<WaterField, string>>;
  /** engine failure (inconsistent pair etc.) */
  error: string | null;
  info: WaterInfo | null;
}

function field(
  text: string,
  key: WaterField,
  label: string,
  errors: Partial<Record<WaterField, string>>,
  check?: (v: number) => string | null,
): number {
  const v = parseInputNumber(text);
  if (!Number.isFinite(v)) {
    errors[key] = `${label}: enter a number.`;
    return v;
  }
  const msg = check?.(v);
  if (msg) errors[key] = msg;
  return v;
}

const nonNegative = (label: string) => (v: number) => (v < 0 ? `${label} cannot be negative.` : null);

/**
 * Convert a water form to a WaterState (µmol/kg). The state is at the box's starting temperature (TA, DIC and all
 * totals are conserved; the pair is solved at the water's stated temperature).
 */
export function parseWater(form: WaterForm, ctx: WaterContext): ParsedWater {
  const errors: Partial<Record<WaterField, string>> = {};
  // Only physical impossibilities are rejected here; the engine reports values outside the constants' ranges.
  const T = field(form.temperature, 'temperature', 'Temperature', errors);
  const S =
    ctx.salinityOverride !== undefined
      ? ctx.salinityOverride
      : field(form.salinity, 'salinity', 'Salinity', errors, nonNegative('Salinity'));
  const nitrate = field(form.nitrate, 'nitrate', 'Nitrate', errors, nonNegative('Nitrate'));
  const ammonium = field(form.ammonium, 'ammonium', 'Ammonium', errors, nonNegative('Ammonium'));
  const phosphate = field(form.phosphate, 'phosphate', 'Phosphate', errors, nonNegative('Phosphate'));
  const silicate = field(form.silicate, 'silicate', 'Silicate', errors, nonNegative('Silicate'));
  const sulfide = field(form.sulfide, 'sulfide', 'Sulfide', errors, nonNegative('Sulfide'));
  const [p1, p2] = form.pair;
  const checkPar = (t: ParamType) => (v: number) => {
    if ((t === 'dic' || t === 'pCO2' || t === 'fCO2') && v < 0) return `${PARAM_LABEL[t].short} cannot be negative.`;
    if (t === 'pH' && (v < 0 || v > 14)) return 'pH must be between 0 and 14.';
    return null;
  };
  const v1 = field(form.values[p1], p1, PARAM_LABEL[p1].short, errors, checkPar(p1));
  const v2 = field(form.values[p2], p2, PARAM_LABEL[p2].short, errors, checkPar(p2));
  let O2 = Number.NaN;
  if (form.oxygenMode === 'value') O2 = field(form.oxygen, 'oxygen', 'Oxygen', errors, nonNegative('Oxygen'));
  if (!pairAllowed(p1, p2)) errors[p2] = 'pCO₂ and fCO₂ cannot form a pair.';
  if (Object.keys(errors).length > 0) return { water: null, errors, error: null, info: null };

  const Tbox = ctx.boxTemperature ?? T;
  try {
    let ta: number;
    let dic: number;
    const nut = { totalPhosphate: phosphate, totalSilicate: silicate, totalAmmonia: ammonium, totalSulfide: sulfide };
    if ((p1 === 'alkalinity' && p2 === 'dic') || (p1 === 'dic' && p2 === 'alkalinity')) {
      ta = p1 === 'alkalinity' ? v1 : v2;
      dic = p1 === 'dic' ? v1 : v2;
    } else {
      const s = solve({ temperature: T, salinity: S, pressure: 0, ...nut, par1: { type: p1, value: v1 }, par2: { type: p2, value: v2 } }, ctx.options).input;
      ta = s.alkalinity;
      dic = s.dic;
    }
    const water = makeWaterState({
      temperature: Tbox,
      salinity: S,
      pressure: 0,
      alkalinity: ta,
      dic,
      nitrate,
      ammonium,
      phosphate,
      silicate,
      sulfide,
      oxygen: 0,
    });
    const dicFromPair = dic;
    if (form.equilibrate) water.dic = equilibriumDIC(water, ctx.atmosphere, ctx.options);
    water.oxygen = form.oxygenMode === 'saturation' ? oxygenSaturation(Tbox, S, ctx.atmosphere.pressureAtm) : O2;
    const problems = stateProblems(water, ctx.options);
    if (problems.length > 0) return { water: null, errors, error: problems.join(' '), info: null };
    const fast = fastChemistry(water, ctx.options);
    return {
      water,
      errors,
      error: null,
      info: { alkalinity: water.alkalinity, dic: water.dic, dicFromPair, temperature: Tbox, salinity: S, pH: fast.pH, pCO2: fast.pCO2, oxygen: water.oxygen },
    };
  } catch (e) {
    return { water: null, errors, error: describeError(e), info: null };
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Storage / import
// ---------------------------------------------------------------------------------------------------------------

/**
 * Accept a stored/imported water form. A field present but unusable falls back to `fallback` and is listed in
 * `warnings` under `path` (e.g. "initial.values.dic"); absent fields take the fallback silently.
 */
export function sanitizeWater(raw: unknown, fallback: WaterForm = DEFAULT_WATER, warnings?: string[], path = ''): WaterForm {
  if (!isRecord(raw)) {
    reportNotRecord(raw, path, warnings);
    return { ...fallback, values: { ...fallback.values } };
  }
  const pr = Array.isArray(raw.pair) ? raw.pair : [];
  const a = PARAM_TYPES.includes(pr[0] as ParamType) ? (pr[0] as ParamType) : fallback.pair[0];
  const b = PARAM_TYPES.includes(pr[1] as ParamType) ? (pr[1] as ParamType) : fallback.pair[1];
  const vals = recordAt(raw, 'values', path, warnings);
  const out: WaterForm = {
    pair: pairAllowed(a, b) ? [a, b] : [...fallback.pair],
    values: {
      alkalinity: textValue(vals.alkalinity, fallback.values.alkalinity),
      dic: textValue(vals.dic, fallback.values.dic),
      pH: textValue(vals.pH, fallback.values.pH),
      pCO2: textValue(vals.pCO2, fallback.values.pCO2),
      fCO2: textValue(vals.fCO2, fallback.values.fCO2),
    },
    temperature: textValue(raw.temperature, fallback.temperature),
    salinity: textValue(raw.salinity, fallback.salinity),
    nitrate: textValue(raw.nitrate, fallback.nitrate),
    ammonium: textValue(raw.ammonium, fallback.ammonium),
    phosphate: textValue(raw.phosphate, fallback.phosphate),
    silicate: textValue(raw.silicate, fallback.silicate),
    sulfide: textValue(raw.sulfide, fallback.sulfide),
    oxygenMode: raw.oxygenMode === 'value' || raw.oxygenMode === 'saturation' ? raw.oxygenMode : fallback.oxygenMode,
    oxygen: textValue(raw.oxygen, fallback.oxygen),
    equilibrate: typeof raw.equilibrate === 'boolean' ? raw.equilibrate : fallback.equilibrate,
    presetId: typeof raw.presetId === 'string' && raw.presetId.length <= 64 ? raw.presetId : null,
  };
  if (warnings) {
    const pairPath = joinPath(path, 'pair');
    if (raw.pair !== undefined && !(Array.isArray(raw.pair) && raw.pair.length === 2 && raw.pair[0] === out.pair[0] && raw.pair[1] === out.pair[1])) {
      const shown = Array.isArray(raw.pair) ? raw.pair.map((p) => describeValue(p)).join(', ') : describeValue(raw.pair);
      warnings.push(`${pairPath}: ${shown} is not a valid pair of parameters; ${out.pair.map((p) => describeValue(p)).join(', ')} was used instead.`);
    }
    reportReplaced(vals, out.values, joinPath(path, 'values'), warnings);
    reportReplaced(raw, out, path, warnings);
  }
  return out;
}
