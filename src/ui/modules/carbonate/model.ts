/**
 * Module 1 form model: which pair of carbonate parameters is known, their values, conditions, nutrients and optional
 * output conditions. Values are kept as text while editing; `parseSample` turns them into an engine SystemInput and
 * reports field errors. Only physical impossibilities are rejected here (e.g. negative concentrations); everything
 * else is left to the engine, which reports impossible combinations and validity-range warnings itself.
 */
import type { Conditions, Nutrients, ParamType, PHScale, SystemInput } from '../../../engine';
import { parseInputNumber } from '../../components/NumberField';
import { isRecord } from '../../lib/storage';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';

export const PARAM_ORDER: ParamType[] = ['alkalinity', 'dic', 'pH', 'pCO2', 'fCO2'];

export interface ParamInfo {
  short: string;
  long: string;
  /** ASCII name for CSV headers */
  csv: string;
  step: number;
  example: string;
}

export const PARAM_INFO: Record<ParamType, ParamInfo> = {
  alkalinity: { short: 'TA', long: 'Total alkalinity', csv: 'TA_umol_kg', step: 1, example: '2300' },
  dic: { short: 'DIC', long: 'Dissolved inorganic carbon', csv: 'DIC_umol_kg', step: 1, example: '2000' },
  pH: { short: 'pH', long: 'pH', csv: 'pH', step: 0.001, example: '8.05' },
  pCO2: { short: 'pCO₂', long: 'Partial pressure of CO₂', csv: 'pCO2_uatm', step: 1, example: '400' },
  fCO2: { short: 'fCO₂', long: 'Fugacity of CO₂', csv: 'fCO2_uatm', step: 1, example: '400' },
};

export function paramUnit(type: ParamType, scale: PHScale): string {
  if (type === 'alkalinity' || type === 'dic') return 'µmol/kg';
  if (type === 'pH') return PH_SCALE_LABEL[scale];
  return 'µatm';
}

/** Any two different parameters, except pCO2 with fCO2 (they are not independent: fCO2 = pCO2 × fugacity factor). */
export function pairAllowed(a: ParamType, b: ParamType): boolean {
  if (a === b) return false;
  return !((a === 'pCO2' && b === 'fCO2') || (a === 'fCO2' && b === 'pCO2'));
}

export interface SampleForm {
  pair: [ParamType, ParamType];
  values: Record<ParamType, string>;
  temperature: string;
  salinity: string;
  pressure: string;
  phosphate: string;
  silicate: string;
  ammonia: string;
  sulfide: string;
  calciumOverride: boolean;
  calcium: string;
  outputEnabled: boolean;
  outputTemperature: string;
  outputPressure: string;
}

/** Starting values for a new session (an example surface seawater sample; edit freely). */
export const DEFAULT_FORM: SampleForm = {
  pair: ['alkalinity', 'dic'],
  values: { alkalinity: '2300', dic: '2000', pH: '8.05', pCO2: '400', fCO2: '400' },
  temperature: '25',
  salinity: '35',
  pressure: '0',
  phosphate: '0',
  silicate: '0',
  ammonia: '0',
  sulfide: '0',
  calciumOverride: false,
  calcium: '',
  outputEnabled: false,
  outputTemperature: '25',
  outputPressure: '0',
};

export const FORM_STORAGE_KEY = 'wcs.carbonate.form.v1';

const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.length < 64 ? v : fallback);

export function sanitizeForm(raw: unknown): SampleForm {
  const d = DEFAULT_FORM;
  if (!isRecord(raw)) return d;
  const pairRaw = Array.isArray(raw.pair) ? raw.pair : [];
  const p0 = PARAM_ORDER.includes(pairRaw[0] as ParamType) ? (pairRaw[0] as ParamType) : d.pair[0];
  const p1 = PARAM_ORDER.includes(pairRaw[1] as ParamType) ? (pairRaw[1] as ParamType) : d.pair[1];
  const pair: [ParamType, ParamType] = pairAllowed(p0, p1) ? [p0, p1] : d.pair;
  const vals = isRecord(raw.values) ? raw.values : {};
  return {
    pair,
    values: {
      alkalinity: str(vals.alkalinity, d.values.alkalinity),
      dic: str(vals.dic, d.values.dic),
      pH: str(vals.pH, d.values.pH),
      pCO2: str(vals.pCO2, d.values.pCO2),
      fCO2: str(vals.fCO2, d.values.fCO2),
    },
    temperature: str(raw.temperature, d.temperature),
    salinity: str(raw.salinity, d.salinity),
    pressure: str(raw.pressure, d.pressure),
    phosphate: str(raw.phosphate, d.phosphate),
    silicate: str(raw.silicate, d.silicate),
    ammonia: str(raw.ammonia, d.ammonia),
    sulfide: str(raw.sulfide, d.sulfide),
    calciumOverride: raw.calciumOverride === true,
    calcium: str(raw.calcium, d.calcium),
    outputEnabled: raw.outputEnabled === true,
    outputTemperature: str(raw.outputTemperature, d.outputTemperature),
    outputPressure: str(raw.outputPressure, d.outputPressure),
  };
}

export type FieldKey =
  | ParamType
  | 'temperature'
  | 'salinity'
  | 'pressure'
  | 'phosphate'
  | 'silicate'
  | 'ammonia'
  | 'sulfide'
  | 'calcium'
  | 'outputTemperature'
  | 'outputPressure';

export interface ParsedSample {
  input: SystemInput | null;
  nutrients: Nutrients;
  conditions: Required<Conditions> | null;
  errors: Partial<Record<FieldKey, string>>;
}

/** Physical limits only. */
export function checkParam(type: ParamType, v: number): string | null {
  if (!Number.isFinite(v)) return 'Enter a number.';
  if (type === 'dic' && v <= 0) return 'DIC must be greater than 0.';
  if ((type === 'pCO2' || type === 'fCO2') && v <= 0) return 'Must be greater than 0.';
  return null;
}

export function parseSample(f: SampleForm): ParsedSample {
  const errors: ParsedSample['errors'] = {};
  const num = (key: FieldKey, text: string, opts: { required?: boolean; min?: number; minExclusive?: number } = {}) => {
    const t = text.trim();
    if (t === '') {
      if (opts.required) errors[key] = 'Required.';
      return opts.required ? Number.NaN : 0;
    }
    const v = parseInputNumber(t);
    if (!Number.isFinite(v)) {
      errors[key] = 'Enter a number.';
      return Number.NaN;
    }
    if (opts.min != null && v < opts.min) errors[key] = `Must be at least ${opts.min}.`;
    if (opts.minExclusive != null && v <= opts.minExclusive) errors[key] = `Must be above ${opts.minExclusive}.`;
    return v;
  };

  const [t1, t2] = f.pair;
  const v1 = num(t1, f.values[t1], { required: true });
  const v2 = num(t2, f.values[t2], { required: true });
  for (const [t, v] of [
    [t1, v1],
    [t2, v2],
  ] as const) {
    if (!errors[t]) {
      const msg = checkParam(t, v);
      if (msg) errors[t] = msg;
    }
  }
  const temperature = num('temperature', f.temperature, { required: true, minExclusive: -273.15 });
  const salinity = num('salinity', f.salinity, { required: true, min: 0 });
  const pressure = num('pressure', f.pressure, { min: 0 });
  const nutrients: Nutrients = {
    totalPhosphate: num('phosphate', f.phosphate, { min: 0 }),
    totalSilicate: num('silicate', f.silicate, { min: 0 }),
    totalAmmonia: num('ammonia', f.ammonia, { min: 0 }),
    totalSulfide: num('sulfide', f.sulfide, { min: 0 }),
  };
  if (f.calciumOverride) nutrients.totalCalcium = num('calcium', f.calcium, { required: true, minExclusive: 0 });

  let output: Conditions | undefined;
  if (f.outputEnabled) {
    const tOut = num('outputTemperature', f.outputTemperature, { required: true, minExclusive: -273.15 });
    const pOut = num('outputPressure', f.outputPressure, { min: 0 });
    // Salinity is conserved between input and output conditions (as in CO2SYS).
    output = { temperature: tOut, salinity, pressure: pOut };
  }

  const conditions = [temperature, salinity, pressure].every(Number.isFinite) ? { temperature, salinity, pressure } : null;
  if (Object.keys(errors).length > 0 || !conditions) return { input: null, nutrients, conditions, errors };
  const input: SystemInput = {
    par1: { type: t1, value: v1 },
    par2: { type: t2, value: v2 },
    temperature,
    salinity,
    pressure,
    ...nutrients,
    ...(output ? { output } : {}),
  };
  return { input, nutrients, conditions, errors };
}
