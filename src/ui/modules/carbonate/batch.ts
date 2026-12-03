/**
 * Batch mode logic: map columns of a pasted/uploaded table to engine inputs, build one SystemInput per row, and
 * collect results. A bad row never stops the batch: it gets an error message and the rest continue.
 *
 * A finished computation is kept as a BatchRun: the results together with the constants, columns, data rows and file
 * name they were computed from. The table and the CSV are built from the run, never from the current inputs or
 * Settings, and batchInputKey() tells the view when the current inputs no longer match the run (stale results).
 */
import { solve, type EngineOptions, type ParamType, type PHScale, type SystemInput, type SystemResult } from '../../../engine';
import type { Cell, Delimiter } from '../../lib/csv';
import { parseNumberCell, type NumberParseOptions } from '../../lib/csv';
import { describeError } from '../../lib/errors';
import { parseInputNumber } from '../../components/NumberField';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { checkParam, PARAM_INFO, PARAM_ORDER, pairAllowed } from './model';
import { ALKALINITY_ROWS, BUFFER_ROWS, CARBONATE_ROWS, SATURATION_ROWS, type QuantityRow } from './quantities';

export type BatchField =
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

export type MapChoice = { kind: 'none' } | { kind: 'column'; index: number } | { kind: 'constant'; value: string };

export type Mapping = Record<BatchField, MapChoice>;

export interface FieldInfo {
  label: string;
  unit: string;
  /** default used when the field is not mapped (undefined: no default) */
  fallback?: number;
}

export const FIELD_INFO: Record<Exclude<BatchField, ParamType>, FieldInfo> = {
  temperature: { label: 'Temperature', unit: '°C' },
  salinity: { label: 'Salinity', unit: '' },
  pressure: { label: 'Pressure', unit: 'dbar', fallback: 0 },
  phosphate: { label: 'Phosphate', unit: 'µmol/kg', fallback: 0 },
  silicate: { label: 'Silicate', unit: 'µmol/kg', fallback: 0 },
  ammonia: { label: 'Ammonia', unit: 'µmol/kg', fallback: 0 },
  sulfide: { label: 'Sulfide', unit: 'µmol/kg', fallback: 0 },
  calcium: { label: 'Calcium (override)', unit: 'µmol/kg' },
  outputTemperature: { label: 'Output temperature', unit: '°C' },
  outputPressure: { label: 'Output pressure', unit: 'dbar', fallback: 0 },
};

export const CONDITION_FIELDS: Exclude<BatchField, ParamType>[] = [
  'temperature',
  'salinity',
  'pressure',
  'phosphate',
  'silicate',
  'ammonia',
  'sulfide',
  'calcium',
  'outputTemperature',
  'outputPressure',
];

export const ALL_FIELDS: BatchField[] = [...PARAM_ORDER, ...CONDITION_FIELDS];

export function emptyMapping(): Mapping {
  const m = {} as Mapping;
  for (const f of ALL_FIELDS) m[f] = { kind: 'none' };
  return m;
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Guess a field from a column header. Output fields are tested before input ones (e.g. "TEMPOUT"). */
export function guessField(header: string): BatchField | null {
  const n = norm(header);
  if (!n) return null;
  if (n.startsWith('tempout') || n === 'tout' || n.startsWith('toutput')) return 'outputTemperature';
  if (n.startsWith('presout') || n === 'pout' || n.startsWith('poutput')) return 'outputPressure';
  if (n.startsWith('pco2')) return 'pCO2';
  if (n.startsWith('fco2')) return 'fCO2';
  if (n === 'ta' || n === 'at' || n.startsWith('alk') || n.startsWith('talk') || n.startsWith('totalalk') || n.startsWith('taumol')) return 'alkalinity';
  if (n === 'dic' || n === 'ct' || n.startsWith('dicumol') || n.startsWith('tco2') || n.startsWith('totalco2') || n.startsWith('dic')) return 'dic';
  if (n.startsWith('ph') && !n.startsWith('phos') && !n.startsWith('phyto')) return 'pH';
  // "TC" is not guessed: it can mean temperature in °C or total carbon (DIC); the user maps it explicitly.
  if (n === 't' || n.startsWith('temp') || n === 'sst' || n.startsWith('tdeg') || n === 'wtemp') return 'temperature';
  if (n === 's' || n.startsWith('sal') || n === 'sss' || n === 'psu') return 'salinity';
  if (n === 'p' || n.startsWith('pres') || n === 'pdbar') return 'pressure';
  if (n.startsWith('po4') || n.startsWith('phosphate') || n.startsWith('srp')) return 'phosphate';
  if (n.startsWith('sio') || n.startsWith('silic') || n === 'si' || n.startsWith('dsi')) return 'silicate';
  if (n.startsWith('nh4') || n.startsWith('nh3') || n.startsWith('ammon')) return 'ammonia';
  if (n.startsWith('h2s') || n.startsWith('sulfide') || n.startsWith('sulphide') || n === 'hs') return 'sulfide';
  if (n === 'ca' || n.startsWith('calcium') || n.startsWith('ca2')) return 'calcium';
  return null;
}

export function guessMapping(headers: string[]): Mapping {
  const m = emptyMapping();
  headers.forEach((h, i) => {
    const f = guessField(h);
    if (f && m[f].kind === 'none') m[f] = { kind: 'column', index: i };
  });
  return m;
}

const PAIR_PREFERENCE: [ParamType, ParamType][] = [
  ['alkalinity', 'dic'],
  ['alkalinity', 'pH'],
  ['dic', 'pH'],
  ['alkalinity', 'pCO2'],
  ['dic', 'pCO2'],
  ['pH', 'pCO2'],
  ['alkalinity', 'fCO2'],
  ['dic', 'fCO2'],
  ['pH', 'fCO2'],
];

export function guessPair(m: Mapping, fallback: [ParamType, ParamType]): [ParamType, ParamType] {
  for (const p of PAIR_PREFERENCE) if (m[p[0]].kind !== 'none' && m[p[1]].kind !== 'none') return p;
  return fallback;
}

/** A table "has a header" when its first row contains any non-numeric, non-empty cell. */
export function detectHeader(rows: string[][]): boolean {
  if (rows.length === 0) return false;
  return rows[0].some((c) => {
    const t = c.trim();
    return t !== '' && parseNumberCell(t).kind === 'invalid';
  });
}

export function columnNames(rows: string[][], hasHeader: boolean): string[] {
  const width = rows.reduce((w, r) => Math.max(w, r.length), 0);
  return Array.from({ length: width }, (_, i) => {
    const h = hasHeader ? rows[0]?.[i]?.trim() : '';
    return h || `Column ${i + 1}`;
  });
}

export function fieldLabel(f: BatchField): string {
  return f in FIELD_INFO ? FIELD_INFO[f as Exclude<BatchField, ParamType>].label : PARAM_INFO[f as ParamType].long;
}

export interface RowOutcome {
  /** 1-based line number in the source text */
  line: number;
  input?: SystemInput;
  result?: SystemResult;
  error?: string;
}

/** Build the engine input for one data row, or explain what is wrong with it. */
export function buildRowInput(
  row: string[],
  mapping: Mapping,
  pair: [ParamType, ParamType],
  columns: string[],
  parse: NumberParseOptions,
): { input: SystemInput } | { error: string } {
  if (!pairAllowed(pair[0], pair[1])) return { error: 'The chosen pair is not allowed (pCO₂ with fCO₂).' };
  const read = (f: BatchField): { ok: true; value: number | undefined } | { ok: false; error: string } => {
    const choice = mapping[f];
    if (choice.kind === 'none') return { ok: true, value: undefined };
    if (choice.kind === 'constant') {
      const v = parseInputNumber(choice.value);
      return Number.isFinite(v) ? { ok: true, value: v } : { ok: false, error: `${fieldLabel(f)}: the constant value is not a number.` };
    }
    const cell = parseNumberCell(row[choice.index], parse);
    if (cell.kind === 'missing') return { ok: true, value: undefined };
    if (cell.kind === 'invalid') return { ok: false, error: `${fieldLabel(f)}: "${cell.text}" in column “${columns[choice.index]}” is not a number.` };
    return { ok: true, value: cell.value };
  };

  const values: Partial<Record<BatchField, number>> = {};
  for (const f of ALL_FIELDS) {
    const r = read(f);
    if (!r.ok) return { error: r.error };
    if (r.value !== undefined) values[f] = r.value;
  }

  for (const p of pair) {
    const v = values[p];
    if (v === undefined) return { error: `Missing ${PARAM_INFO[p].short}.` };
    const msg = checkParam(p, v);
    if (msg) return { error: `${PARAM_INFO[p].short}: ${msg}` };
  }
  const T = values.temperature;
  const S = values.salinity;
  if (T === undefined) return { error: 'Missing temperature.' };
  if (S === undefined) return { error: 'Missing salinity.' };
  if (!(T > -273.15)) return { error: 'Temperature must be above −273.15 °C.' };
  if (S < 0) return { error: 'Salinity cannot be negative.' };
  const P = values.pressure ?? 0;
  if (P < 0) return { error: 'Pressure cannot be negative (hydrostatic, dbar).' };
  for (const f of ['phosphate', 'silicate', 'ammonia', 'sulfide'] as const) {
    if ((values[f] ?? 0) < 0) return { error: `${FIELD_INFO[f].label} cannot be negative.` };
  }
  if (values.calcium !== undefined && values.calcium <= 0) return { error: 'Calcium must be positive.' };

  const outputMapped = mapping.outputTemperature.kind !== 'none' || mapping.outputPressure.kind !== 'none';
  let output: SystemInput['output'];
  if (outputMapped) {
    const tOut = values.outputTemperature;
    if (tOut === undefined) return { error: 'Missing output temperature.' };
    if (!(tOut > -273.15)) return { error: 'Output temperature must be above −273.15 °C.' };
    const pOut = values.outputPressure ?? 0;
    if (pOut < 0) return { error: 'Output pressure cannot be negative.' };
    output = { temperature: tOut, salinity: S, pressure: pOut };
  }

  const input: SystemInput = {
    par1: { type: pair[0], value: values[pair[0]]! },
    par2: { type: pair[1], value: values[pair[1]]! },
    temperature: T,
    salinity: S,
    pressure: P,
    totalPhosphate: values.phosphate ?? 0,
    totalSilicate: values.silicate ?? 0,
    totalAmmonia: values.ammonia ?? 0,
    totalSulfide: values.sulfide ?? 0,
    ...(values.calcium !== undefined ? { totalCalcium: values.calcium } : {}),
    ...(output ? { output } : {}),
  };
  return { input };
}

export function solveRow(input: SystemInput, options: EngineOptions): { result: SystemResult } | { error: string } {
  try {
    return { result: solve(input, options) };
  } catch (e) {
    return { error: describeError(e) };
  }
}

/**
 * pH scale named in a column header ("pH_NBS", "pH (free)", "pH SWS", "pH_total", "pHT"), or null when the header
 * names none. The header is compared in lower case without spaces or punctuation.
 */
export function headerPHScale(header: string): PHScale | null {
  const n = norm(header);
  if (/nbs/.test(n)) return 'nbs';
  if (/free/.test(n)) return 'free';
  if (/sws|seawater/.test(n)) return 'seawater';
  if (/total|^pht$/.test(n)) return 'total';
  return null;
}

/**
 * Unit sanity hints from column medians (never converts anything). With the column names and the pH scale of the
 * Settings, a pH column whose header names another scale (e.g. "pH_NBS" while pH is read on the total scale) is
 * flagged too: batch pH is always read on the Settings scale.
 */
export function unitHints(rows: string[][], mapping: Mapping, parse: NumberParseOptions, columns: readonly string[] = [], pHScale?: PHScale): string[] {
  const median = (f: BatchField): number | null => {
    const c = mapping[f];
    if (c.kind !== 'column') return null;
    const vals: number[] = [];
    for (const r of rows) {
      const cell = parseNumberCell(r[c.index], parse);
      if (cell.kind === 'number') vals.push(cell.value);
    }
    if (vals.length === 0) return null;
    vals.sort((a, b) => a - b);
    return vals[Math.floor(vals.length / 2)];
  };
  const hints: string[] = [];
  const ta = median('alkalinity');
  const dic = median('dic');
  if (ta != null && Math.abs(ta) < 10) hints.push('TA values look like mmol/kg or meq/L; this tool expects µmol/kg.');
  if (dic != null && dic < 10) hints.push('DIC values look like mmol/kg; this tool expects µmol/kg.');
  const pco2 = median('pCO2');
  if (pco2 != null && pco2 < 1) hints.push('pCO₂ values look like atm; this tool expects µatm.');
  const fco2 = median('fCO2');
  if (fco2 != null && fco2 < 1) hints.push('fCO₂ values look like atm; this tool expects µatm.');
  const t = median('temperature');
  if (t != null && t > 60) hints.push('Temperatures look like kelvin or °F; this tool expects °C.');
  const ph = median('pH');
  if (ph != null && (ph < 2 || ph > 12)) hints.push('pH values are outside 2–12; check the pH column.');
  const phChoice = mapping.pH;
  if (pHScale && phChoice.kind === 'column') {
    const header = columns[phChoice.index];
    const detected = header ? headerPHScale(header) : null;
    if (detected && detected !== pHScale) {
      hints.push(`Column "${header}" looks like ${PH_SCALE_LABEL[detected]} pH; this batch reads pH on the ${PH_SCALE_LABEL[pHScale]} (Settings).`);
    }
  }
  const p = median('pressure');
  if (p != null && p > 12000) hints.push('Pressures look like Pa or kPa; this tool expects hydrostatic pressure in dbar.');
  return hints;
}

/**
 * Cheap fingerprint of the pasted or loaded text: its length and 32-bit FNV-1a hash over the UTF-16 code units.
 * Enough to notice that the data changed (an edited cell, another file with the same header row).
 */
export function textFingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${text.length}:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

/** Everything a batch result depends on (see batchInputKey). */
export interface BatchKeyInputs {
  /** textFingerprint() of the pasted or loaded text */
  textKey: string;
  delimiter: 'auto' | Delimiter;
  header: 'auto' | 'yes' | 'no';
  decimalComma: boolean;
  /** numeric fill values read as missing (e.g. −999) */
  fillValues: readonly number[];
  mapping: Mapping;
  pair: readonly [ParamType, ParamType];
  options: EngineOptions;
}

/**
 * Key of the inputs of a batch computation: the text fingerprint, the parsing choices, the column mapping (including
 * constant values), the input pair and the five constant options. A result whose key differs from the current one
 * is stale.
 */
export function batchInputKey(k: BatchKeyInputs): string {
  const o = k.options;
  return JSON.stringify([
    k.textKey,
    k.delimiter,
    k.header,
    k.decimalComma,
    [...k.fillValues],
    ALL_FIELDS.map((f) => k.mapping[f]),
    [...k.pair],
    [o.k1k2, o.kso4, o.kf, o.totalBoron, o.pHScale],
  ]);
}

/**
 * A finished batch computation with everything it was computed from. The results table, its labels and the CSV are
 * built from the run, so they never pair results with other constants, another file or edited rows.
 */
export interface BatchRun {
  outcomes: RowOutcome[];
  /** constants and pH scale the rows were solved with */
  options: EngineOptions;
  columns: string[];
  dataRows: string[][];
  /** name of the loaded file, or null for pasted text */
  fileName: string | null;
  /** batchInputKey() of the inputs when Compute was clicked */
  key: string;
}

/** The results CSV of a run: original cells, constants and pH scale all from the run, whatever the current Settings. */
export function batchRunCsv(run: BatchRun): Cell[][] {
  return batchCsv(run.columns, run.dataRows, run.outcomes, run.options);
}

/** File-name stem of a run's CSV: the loaded file's name without its extension, or "batch" for pasted text. */
export function batchRunFileStem(run: Pick<BatchRun, 'fileName'>): string {
  return run.fileName ? run.fileName.replace(/\.[^.]+$/, '') : 'batch';
}

/** Output columns of the batch CSV (at input conditions, then output conditions with an out_ prefix). */
export const BATCH_ROWS: QuantityRow[] = [...CARBONATE_ROWS, ...SATURATION_ROWS, ...BUFFER_ROWS, ...ALKALINITY_ROWS];

export function batchCsv(
  header: string[],
  dataRows: string[][],
  outcomes: RowOutcome[],
  options: EngineOptions,
): Cell[][] {
  const hasOutput = outcomes.some((o) => o.result?.output);
  const head: Cell[] = [
    'source_line',
    ...header,
    'status',
    'error',
    'k1k2',
    'kso4',
    'kf',
    'total_boron',
    'pH_scale',
    ...BATCH_ROWS.map((r) => r.csv),
    ...(hasOutput ? ['out_T_C', 'out_P_dbar', ...BATCH_ROWS.map((r) => `out_${r.csv}`)] : []),
    'warnings',
  ];
  const rows: Cell[][] = [head];
  outcomes.forEach((o, i) => {
    const src = dataRows[i] ?? [];
    const original = header.map((_, j) => src[j] ?? '');
    const s = o.result?.input;
    const out = o.result?.output;
    const warnings = [...(s?.warnings ?? []), ...(out?.warnings ?? []).map((w) => `output: ${w}`)].join(' | ');
    rows.push([
      o.line,
      ...original,
      o.error ? 'error' : 'ok',
      o.error ?? '',
      options.k1k2,
      options.kso4,
      options.kf,
      options.totalBoron,
      options.pHScale,
      ...BATCH_ROWS.map((r) => (s ? r.get(s) : null)),
      ...(hasOutput
        ? [out ? out.conditions.temperature : null, out ? out.conditions.pressure : null, ...BATCH_ROWS.map((r) => (out ? r.get(out) : null))]
        : []),
      warnings,
    ]);
  });
  return rows;
}
