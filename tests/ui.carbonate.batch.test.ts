/**
 * Carbonate batch mode logic (src/ui/modules/carbonate/batch.ts): the run snapshot and the key that marks a result as
 * stale when the data, the parsing choices, the column mapping, the input pair or the constants change; the CSV of a
 * run (built from the run, never from the current Settings); and the hint for a pH column whose header names another
 * pH scale than the one batch pH is read on. Node environment, no DOM (plus a react-dom/server smoke render).
 */
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, type EngineOptions } from '../src/engine';
import { parseDelimited } from '../src/ui/lib/csv';
import { BatchMode } from '../src/ui/modules/carbonate/BatchMode';
import { SettingsProvider } from '../src/ui/settings';
import {
  batchInputKey,
  batchRunCsv,
  batchRunFileStem,
  buildRowInput,
  columnNames,
  detectHeader,
  guessMapping,
  guessPair,
  headerPHScale,
  solveRow,
  textFingerprint,
  unitHints,
  type BatchKeyInputs,
  type BatchRun,
  type Mapping,
  type RowOutcome,
} from '../src/ui/modules/carbonate/batch';

const FILL = [-999, -9999];
const FILE_A = 'TA,DIC,T,S\n2300,2000,25,35\n2200,2050,20,30\n';
/** same header row as FILE_A (e.g. another export of the same instrument), other samples */
const FILE_B = 'TA,DIC,T,S\n2100,2100,10,20\n2400,1900,28,36\n';

/** What BatchMode does when Compute is clicked, without the DOM: parse, guess, solve every row, keep the snapshot. */
function computeRun(text: string, options: EngineOptions, fileName: string | null = null): BatchRun {
  const parsed = parseDelimited(text);
  const hasHeader = detectHeader(parsed.rows);
  const columns = columnNames(parsed.rows, hasHeader);
  const dataRows = parsed.rows.slice(hasHeader ? 1 : 0);
  const lines = parsed.lines.slice(hasHeader ? 1 : 0);
  const mapping = guessMapping(columns);
  const pair = guessPair(mapping, ['alkalinity', 'dic']);
  const parse = { decimalComma: false, fillValues: FILL };
  const outcomes: RowOutcome[] = dataRows.map((row, i) => {
    const built = buildRowInput(row, mapping, pair, columns, parse);
    if ('error' in built) return { line: lines[i], error: built.error };
    const solved = solveRow(built.input, options);
    return 'error' in solved ? { line: lines[i], input: built.input, error: solved.error } : { line: lines[i], input: built.input, result: solved.result };
  });
  const key = batchInputKey({ textKey: textFingerprint(text), delimiter: 'auto', header: 'auto', decimalComma: false, fillValues: FILL, mapping, pair, options });
  return { outcomes, options, columns, dataRows, fileName, key };
}

describe('batch input key (stale results)', () => {
  const mapping = guessMapping(['TA', 'DIC', 'T', 'S']);
  const base: BatchKeyInputs = {
    textKey: textFingerprint(FILE_A),
    delimiter: 'auto',
    header: 'auto',
    decimalComma: false,
    fillValues: FILL,
    mapping,
    pair: ['alkalinity', 'dic'],
    options: DEFAULT_OPTIONS,
  };
  const k0 = batchInputKey(base);

  it('is the same for the same inputs', () => {
    expect(batchInputKey({ ...base, mapping: guessMapping(['TA', 'DIC', 'T', 'S']), options: { ...DEFAULT_OPTIONS } })).toBe(k0);
  });

  it('changes with the pH scale and with each constant option', () => {
    expect(batchInputKey({ ...base, options: { ...DEFAULT_OPTIONS, pHScale: 'nbs' } })).not.toBe(k0);
    expect(batchInputKey({ ...base, options: { ...DEFAULT_OPTIONS, k1k2: 'millero2010' } })).not.toBe(k0);
    expect(batchInputKey({ ...base, options: { ...DEFAULT_OPTIONS, kso4: 'khoo1977' } })).not.toBe(k0);
    expect(batchInputKey({ ...base, options: { ...DEFAULT_OPTIONS, kf: 'dickson_riley1979' } })).not.toBe(k0);
    expect(batchInputKey({ ...base, options: { ...DEFAULT_OPTIONS, totalBoron: 'lee2010' } })).not.toBe(k0);
  });

  it('changes when one TA cell is edited and when another file with the same header row is opened', () => {
    expect(batchInputKey({ ...base, textKey: textFingerprint(FILE_A.replace('2300', '2301')) })).not.toBe(k0);
    expect(batchInputKey({ ...base, textKey: textFingerprint(FILE_B) })).not.toBe(k0);
  });

  it('changes with the mapping (column or constant value), the pair, the fill values and the parsing choices', () => {
    const constT: Mapping = { ...mapping, temperature: { kind: 'constant', value: '20' } };
    expect(batchInputKey({ ...base, mapping: constT })).not.toBe(k0);
    expect(batchInputKey({ ...base, mapping: { ...constT, temperature: { kind: 'constant', value: '21' } } })).not.toBe(batchInputKey({ ...base, mapping: constT }));
    expect(batchInputKey({ ...base, mapping: { ...mapping, dic: { kind: 'column', index: 0 } } })).not.toBe(k0);
    expect(batchInputKey({ ...base, pair: ['alkalinity', 'pH'] })).not.toBe(k0);
    expect(batchInputKey({ ...base, fillValues: [] })).not.toBe(k0);
    expect(batchInputKey({ ...base, decimalComma: true })).not.toBe(k0);
    expect(batchInputKey({ ...base, delimiter: ';' })).not.toBe(k0);
    expect(batchInputKey({ ...base, header: 'no' })).not.toBe(k0);
  });

  it('text fingerprint: length and FNV-1a hash', () => {
    expect(textFingerprint(FILE_A)).toBe(textFingerprint(`${FILE_A}`));
    expect(textFingerprint(FILE_A)).toMatch(new RegExp(`^${FILE_A.length}:[0-9a-f]{8}$`));
    expect(textFingerprint('')).toBe('0:811c9dc5'); // FNV-1a offset basis
    expect(textFingerprint('a')).toBe('1:e40c292c'); // published FNV-1a 32-bit test vector
    expect(textFingerprint('ab')).not.toBe(textFingerprint('ba'));
  });
});

describe('the CSV of a run', () => {
  it('writes the run’s constants, pH scale, rows and results whatever the current Settings or data', () => {
    const run = computeRun(FILE_A, DEFAULT_OPTIONS, 'A.csv');
    expect(run.outcomes.every((o) => o.result && !o.error)).toBe(true);
    const csv = batchRunCsv(run);
    const head = csv[0] as string[];
    const col = (name: string) => {
      const i = head.indexOf(name);
      expect(i, name).toBeGreaterThanOrEqual(0);
      return i;
    };
    expect(csv.length).toBe(3);
    expect(head.slice(0, 5)).toEqual(['source_line', 'TA', 'DIC', 'T', 'S']);
    expect(csv[1].slice(0, 5)).toEqual([2, '2300', '2000', '25', '35']);
    expect(csv[2].slice(0, 5)).toEqual([3, '2200', '2050', '20', '30']);
    for (const row of csv.slice(1)) {
      expect(row[col('pH_scale')]).toBe('total');
      expect(row[col('k1k2')]).toBe(DEFAULT_OPTIONS.k1k2);
      expect(row[col('kso4')]).toBe(DEFAULT_OPTIONS.kso4);
      expect(row[col('kf')]).toBe(DEFAULT_OPTIONS.kf);
      expect(row[col('total_boron')]).toBe(DEFAULT_OPTIONS.totalBoron);
    }
    expect(csv[1][col('pH_total')]).toBe(run.outcomes[0].result!.input.pHTotal);

    // Settings change to the NBS scale and another file with the same header is opened: the run's CSV is unchanged,
    // and a new computation has another key.
    const later = computeRun(FILE_B, { ...DEFAULT_OPTIONS, pHScale: 'nbs', k1k2: 'millero2010' }, 'B.csv');
    expect(later.key).not.toBe(run.key);
    expect(later.columns).toEqual(run.columns);
    expect(batchRunCsv(run)).toEqual(csv);
    expect(batchRunCsv(later)[1][col('pH_scale')]).toBe('nbs');
    expect(batchRunCsv(later)[1].slice(1, 5)).toEqual(['2100', '2100', '10', '20']);
  });

  it('names the file after the run’s file, or "batch" for pasted text', () => {
    expect(batchRunFileStem({ fileName: 'cruise_2026.export.csv' })).toBe('cruise_2026.export');
    expect(batchRunFileStem({ fileName: null })).toBe('batch');
  });
});

describe('pH-scale hint for labelled pH columns', () => {
  const cols = ['TA', 'pH_NBS', 'T', 'S'];
  const rows = [['2300', '8.1', '25', '35']];
  const m = guessMapping(cols);

  it('maps pH_NBS to the pH input, as before', () => {
    expect(m.pH).toEqual({ kind: 'column', index: 1 });
    expect(guessPair(m, ['alkalinity', 'dic'])).toEqual(['alkalinity', 'pH']);
  });

  it('flags a pH column labelled with another scale than the Settings scale', () => {
    const hints = unitHints(rows, m, {}, cols, 'total');
    expect(hints).toHaveLength(1);
    expect(hints[0]).toBe('Column "pH_NBS" looks like NBS scale pH; this batch reads pH on the total scale (Settings).');
    expect(unitHints(rows, m, {}, cols, 'nbs')).toEqual([]);
    // without the column names and scale (the previous signature) no scale hint is given
    expect(unitHints(rows, m, {})).toEqual([]);
  });

  it('reads the scale from common header spellings', () => {
    expect(headerPHScale('pH_NBS')).toBe('nbs');
    expect(headerPHScale('pH (free)')).toBe('free');
    expect(headerPHScale('pH SWS')).toBe('seawater');
    expect(headerPHScale('pH_seawater')).toBe('seawater');
    expect(headerPHScale('pH_total')).toBe('total');
    expect(headerPHScale('pHT')).toBe('total');
    expect(headerPHScale('pH')).toBeNull();
    expect(headerPHScale('pH_insitu')).toBeNull();
    const free = ['pH free', 'TA', 'T', 'S'];
    expect(unitHints([['8.0', '2300', '20', '30']], guessMapping(free), {}, free, 'total')).toEqual([
      'Column "pH free" looks like free scale pH; this batch reads pH on the total scale (Settings).',
    ]);
  });
});

describe('batch view', () => {
  it('first render (no data yet) without errors', () => {
    const html = renderToString(h(SettingsProvider, null, h(BatchMode)));
    expect(html).toContain('1. Add data');
    expect(html).not.toMatch(/\bNaN\b|\bundefined\b/);
  });
});
