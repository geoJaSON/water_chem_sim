/**
 * Field-data overlay of the process lab (pure TS, no DOM): the bundled Tomasetti et al. (2023) Table 5 and user CSV
 * files (TA, DIC, S, T, label, group), per-sample chemistry at each sample's OWN temperature and salinity (engine),
 * reef − control anomalies paired by label (an explicit label/pair/event/sample/id column, else a date-time column,
 * else Date + Time together; ambiguous control labels are reported, not guessed), and the two-vector decomposition
 * of each anomaly (synthesis A3 rule 5):
 *
 *   CaCO₃-equivalent = −ΔTA/2        (positive = net calcification-like TA loss)
 *   DIC_org         = ΔDIC − ΔTA/2   (positive = net respiration-like DIC gain; negative = net production)
 *
 * The decomposition attributes all ΔTA to a 2:1 carbonate vector and the DIC remainder to TA-neutral organic
 * processes; nutrient TA terms, mixing and water-mass differences alias into both terms. Per-pair ΔTA:ΔDIC ratios
 * are unstable when ΔDIC is near the measurement noise (synthesis A3 rule 5, B7), so they are flagged.
 */
import { stateFromTADIC, type EngineOptions } from '../../../../engine';
import { TOMASETTI_TABLE5, type TomasettiSample } from '../../../../data/tomasetti2023';
import { parseDelimited, parseNumberCell } from '../../../lib/csv';
import { describeError } from '../../../lib/errors';
import { mean, median, sd } from './util';

export interface FieldSample {
  /** unique within the data set */
  id: string;
  /** pairs samples across groups (e.g. the sampling event) */
  label: string;
  /** site or treatment */
  group: string;
  alkalinity: number;
  dic: number;
  salinity: number;
  temperature: number;
  /** 1-based source line (CSV) */
  line?: number;
  /** printed values of the source (Tomasetti Table 5) */
  printed?: TomasettiSample['printed'];
}

export function tomasettiSamples(): FieldSample[] {
  return TOMASETTI_TABLE5.map((s, i) => ({
    id: `t23-${i + 1}`,
    label: s.event,
    group: s.site,
    alkalinity: s.alkalinity,
    dic: s.dic,
    salinity: s.salinity,
    temperature: s.temperature,
    printed: s.printed,
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------------------------------------------

type Column = 'ta' | 'dic' | 's' | 't' | 'label' | 'group';
type ValueColumn = Exclude<Column, 'label'>;

const ALIASES: Record<ValueColumn, string[]> = {
  ta: ['ta', 'alk', 'alkalinity', 'talk', 'at', 'totalalkalinity'],
  dic: ['dic', 'tco2', 'ct', 'dissolvedinorganiccarbon'],
  s: ['s', 'sal', 'salinity', 'psu', 'sp'],
  t: ['t', 'temp', 'temperature', 'tc', 'tdegc', 'temperaturec'],
  group: ['group', 'site', 'station', 'treatment'],
};

/**
 * Headers that can pair samples, in order of priority (not file order): an explicit label or pair beats an event or
 * sample name, which beats a combined date-time. Separate Date and Time columns are paired on both together; a date
 * alone or a time alone is the last resort (it pairs samples taken at different times or on different days).
 */
const LABEL_PRIORITY = ['label', 'pair', 'event', 'sample', 'id', 'datetime', 'timestamp'];

/** Numeric fill codes read as missing (WOCE/GLODAP −999, −9999), as in Carbonate batch mode. */
export const FIELD_FILL_VALUES = [-999, -9999];

/** Normalise a header: lower case, units in brackets or after a separator removed, non-alphanumerics dropped. */
export function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/[([{].*?[)\]}]/g, '')
    .trim()
    .replace(/[_\s-]+[µμu]mol[_\s/-]*kg([-−]1|⁻¹)?$/, '')
    .replace(/[_\s-]+(degc|°c|c|psu|ppt|uatm|[µμ]atm)$/, '')
    .replace(/[µμ]mol\/?kg|umol\/?kg|°c|degc/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export interface CsvResult {
  samples: FieldSample[];
  /** why the file or a row could not be read (one entry per skipped row) */
  errors: string[];
  /** data rows among the first CSV_ROW_LIMIT that could not be read */
  skippedRows: number;
  /** data rows after the first CSV_ROW_LIMIT, which are not read */
  ignoredRows: number;
  /** column index used for each field (−1 = absent); `label` is the first pairing column */
  columns: Record<Column, number>;
  /** every column used to pair samples (two for separate Date and Time columns), in the order joined */
  labelColumns: number[];
  /** the header(s) samples are paired on, e.g. "Date + Time"; '' when no pairing column was found */
  pairingBy: string;
  /** true when samples are paired on a date alone or a time alone (no label, event, sample, id or date-time column) */
  pairingWeak: boolean;
  headers: string[];
}

export const CSV_ROW_LIMIT = 20000;

function pairingColumns(norm: string[]): number[] {
  for (const alias of LABEL_PRIORITY) {
    const i = norm.indexOf(alias);
    if (i >= 0) return [i];
  }
  const date = norm.indexOf('date');
  const time = norm.indexOf('time');
  if (date >= 0 && time >= 0) return [date, time];
  if (date >= 0) return [date];
  if (time >= 0) return [time];
  return [];
}

export function parseFieldCsv(text: string): CsvResult {
  const columns: Record<Column, number> = { ta: -1, dic: -1, s: -1, t: -1, label: -1, group: -1 };
  const errors: string[] = [];
  const empty = { columns, labelColumns: [] as number[], pairingBy: '', pairingWeak: false, skippedRows: 0, ignoredRows: 0 };
  if (text.trim() === '') return { samples: [], errors: ['Paste or load a CSV file with columns TA, DIC, S, T (and optionally label, group).'], ...empty, headers: [] };
  let table;
  try {
    table = parseDelimited(text);
  } catch (e) {
    return { samples: [], errors: [describeError(e)], ...empty, headers: [] };
  }
  if (table.rows.length < 2) return { samples: [], errors: ['The file needs a header row and at least one data row.'], ...empty, headers: table.rows[0] ?? [] };
  const headers = table.rows[0];
  const norm = headers.map(normalizeHeader);
  for (const col of Object.keys(ALIASES) as ValueColumn[]) {
    const idx = norm.findIndex((h) => ALIASES[col].includes(h));
    columns[col] = idx;
  }
  const labelColumns = pairingColumns(norm);
  columns.label = labelColumns[0] ?? -1;
  const pairingBy = labelColumns.map((i) => headers[i].trim()).join(' + ');
  const pairingWeak = labelColumns.length === 1 && (norm[labelColumns[0]] === 'date' || norm[labelColumns[0]] === 'time');
  const missing = (['ta', 'dic', 's', 't'] as Column[]).filter((c) => columns[c] < 0);
  if (missing.length > 0) {
    const names: Record<Column, string> = { ta: 'TA', dic: 'DIC', s: 'S (salinity)', t: 'T (temperature)', label: 'label', group: 'group' };
    return {
      samples: [],
      errors: [`Missing column(s): ${missing.map((m) => names[m]).join(', ')}. Found: ${headers.join(', ')}.`],
      skippedRows: 0,
      ignoredRows: 0,
      columns,
      labelColumns,
      pairingBy,
      pairingWeak,
      headers,
    };
  }
  const samples: FieldSample[] = [];
  const body = table.rows.slice(1, 1 + CSV_ROW_LIMIT);
  const ignoredRows = Math.max(0, table.rows.length - 1 - CSV_ROW_LIMIT);
  body.forEach((r, i) => {
    const line = table.lines[i + 1];
    const get = (c: Column) => parseNumberCell(r[columns[c]], { fillValues: FIELD_FILL_VALUES });
    const vals: Record<'ta' | 'dic' | 's' | 't', number> = { ta: Number.NaN, dic: Number.NaN, s: Number.NaN, t: Number.NaN };
    for (const c of ['ta', 'dic', 's', 't'] as const) {
      const cell = get(c);
      if (cell.kind === 'number') vals[c] = cell.value;
    }
    const bad = (['ta', 'dic', 's', 't'] as const).filter((c) => !Number.isFinite(vals[c]));
    if (bad.length > 0) {
      errors.push(`Line ${line}: missing or invalid ${bad.map((b) => b.toUpperCase()).join(', ')}.`);
      return;
    }
    if (!(vals.dic > 0)) {
      errors.push(`Line ${line}: DIC must be greater than 0.`);
      return;
    }
    if (!(vals.ta > 0)) {
      errors.push(`Line ${line}: TA must be greater than 0.`);
      return;
    }
    if (vals.s < 0) {
      errors.push(`Line ${line}: salinity must be ≥ 0.`);
      return;
    }
    if (vals.t < -2.5) {
      errors.push(`Line ${line}: temperature ${vals.t} °C is below seawater freezing.`);
      return;
    }
    const label = labelColumns
      .map((c) => (r[c] ?? '').trim())
      .filter((v) => v !== '')
      .join(' ');
    const group = columns.group >= 0 ? (r[columns.group] ?? '').trim() : '';
    samples.push({
      id: `csv-${line}`,
      label: label || `row ${i + 1}`,
      group: group || 'all',
      alkalinity: vals.ta,
      dic: vals.dic,
      salinity: vals.s,
      temperature: vals.t,
      line,
    });
  });
  // every row error above is one skipped row
  return { samples, errors, skippedRows: errors.length, ignoredRows, columns, labelColumns, pairingBy, pairingWeak, headers };
}

/** Said when rows after the first CSV_ROW_LIMIT are not read. */
export function ignoredRowsText(ignoredRows: number): string {
  return `Only the first ${CSV_ROW_LIMIT} data rows are used; the ${ignoredRows} row(s) after them are ignored.`;
}

/**
 * Title of the CSV problems notice: rows that could not be read ("skipped") and rows after the first CSV_ROW_LIMIT
 * ("ignored") are counted separately, so a long file with no bad rows does not read as "1 row(s) skipped".
 */
export function csvProblemsTitle(r: CsvResult): string {
  if (r.samples.length === 0) return 'Nothing to show yet';
  const parts: string[] = [];
  if (r.skippedRows > 0) parts.push(`${r.skippedRows} row(s) skipped`);
  if (r.ignoredRows > 0) parts.push(`${r.ignoredRows} row(s) after the first ${CSV_ROW_LIMIT} ignored`);
  return parts.join('; ');
}

// ---------------------------------------------------------------------------------------------------------------
// Chemistry per sample
// ---------------------------------------------------------------------------------------------------------------

export interface SampleChem {
  pH: number;
  pCO2: number;
  CO3: number;
  omegaCalcite: number;
  omegaAragonite: number;
  revelle: number;
  /** in-situ ψ (2β − 1 at the sample's own pCO₂; not the air-equilibrated value) */
  psiInSitu: number;
}

export type SampleChemResult = { ok: true; value: SampleChem } | { ok: false; error: string };

/** Engine chemistry at the sample's own T and S (P 0; nutrients not given: 0). */
export function sampleChemistry(s: FieldSample, options: EngineOptions): SampleChemResult {
  try {
    const st = stateFromTADIC(s.alkalinity, s.dic, { temperature: s.temperature, salinity: s.salinity, pressure: 0 }, {}, options);
    return {
      ok: true,
      value: {
        pH: st.pH,
        pCO2: st.pCO2,
        CO3: st.CO3,
        omegaCalcite: st.saturationCalcite,
        omegaAragonite: st.saturationAragonite,
        revelle: st.buffers.revelleFactor,
        psiInSitu: st.buffers.psi,
      },
    };
  } catch (e) {
    return { ok: false, error: describeError(e) };
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Anomalies and decomposition
// ---------------------------------------------------------------------------------------------------------------

/** |ΔDIC| below which a per-pair ΔTA:ΔDIC ratio is flagged as unstable, µmol/kg (≈1.5× the noise of a difference of two DIC samples, synthesis B7). */
export const RATIO_UNSTABLE_DIC = 5;

export interface Anomaly {
  label: string;
  group: string;
  control: FieldSample;
  reef: FieldSample;
  dTA: number;
  dDIC: number;
  /** ΔTA/ΔDIC; flagged when |ΔDIC| < RATIO_UNSTABLE_DIC */
  ratio: number;
  ratioUnstable: boolean;
  /** −ΔTA/2 */
  caco3Eq: number;
  /** ΔDIC − ΔTA/2 */
  dicOrg: number;
  dS: number;
  dT: number;
}

export function decompose(dTA: number, dDIC: number): { caco3Eq: number; dicOrg: number } {
  return { caco3Eq: -dTA / 2, dicOrg: dDIC - dTA / 2 };
}

/** Distinct groups in order of first appearance. */
export function groupsOf(samples: FieldSample[]): string[] {
  const out: string[] = [];
  for (const s of samples) if (!out.includes(s.group)) out.push(s.group);
  return out;
}

const CONTROL_NAME = /^(sc|control|ctrl|ref|reference|ambient)$/i;

/**
 * Control group to use: the current choice if the data has it, else the first group named like a control (SC,
 * control, ctrl, ref, reference, ambient), else '' (the user must choose: file order says nothing about which group
 * is the control, and a reef taken as the control would invert every anomaly).
 */
export function defaultControlGroup(groups: string[], current: string): string {
  if (current !== '' && groups.includes(current)) return current;
  return groups.find((g) => CONTROL_NAME.test(g.trim())) ?? '';
}

export interface AnomalyResult {
  anomalies: Anomaly[];
  /** non-control samples with no control sample of the same label */
  unpaired: number;
  /** control samples whose label repeats an earlier control sample */
  duplicateControls: number;
  /** labels that occur more than once in the control group */
  duplicateLabels: string[];
  /** non-control samples left unpaired because their label is one of duplicateLabels (ambiguous control) */
  ambiguous: number;
}

/**
 * Reef − control anomalies: every sample of a non-control group is paired with the control-group sample that has
 * the same label. A label that repeats within the control group is ambiguous (which control?): samples with that
 * label are not paired and the label is reported.
 */
export function anomalies(samples: FieldSample[], controlGroup: string): AnomalyResult {
  const controls = new Map<string, FieldSample>();
  const duplicates = new Set<string>();
  let duplicateControls = 0;
  for (const s of samples) {
    if (s.group !== controlGroup) continue;
    if (controls.has(s.label)) {
      duplicateControls++;
      duplicates.add(s.label);
    } else controls.set(s.label, s);
  }
  const out: Anomaly[] = [];
  let unpaired = 0;
  let ambiguous = 0;
  for (const s of samples) {
    if (s.group === controlGroup) continue;
    if (duplicates.has(s.label)) {
      ambiguous++;
      continue;
    }
    const c = controls.get(s.label);
    if (!c) {
      unpaired++;
      continue;
    }
    const dTA = s.alkalinity - c.alkalinity;
    const dDIC = s.dic - c.dic;
    const { caco3Eq, dicOrg } = decompose(dTA, dDIC);
    out.push({
      label: s.label,
      group: s.group,
      control: c,
      reef: s,
      dTA,
      dDIC,
      ratio: dTA / dDIC,
      ratioUnstable: Math.abs(dDIC) < RATIO_UNSTABLE_DIC,
      caco3Eq,
      dicOrg,
      dS: s.salinity - c.salinity,
      dT: s.temperature - c.temperature,
    });
  }
  return { anomalies: out, unpaired, duplicateControls, duplicateLabels: [...duplicates], ambiguous };
}

export interface Summary {
  n: number;
  mean: number;
  sd: number;
  median: number;
}

export function summarize(values: number[]): Summary {
  const v = values.filter(Number.isFinite);
  return { n: v.length, mean: mean(v), sd: sd(v), median: median(v) };
}

/** Mean temperature and salinity of a data set (default reference conditions for the isolines). */
export function meanConditions(samples: FieldSample[]): { temperature: number; salinity: number } {
  return { temperature: mean(samples.map((s) => s.temperature)), salinity: mean(samples.map((s) => s.salinity)) };
}
