/**
 * Carbonate batch mode logic (src/ui/modules/carbonate/batch.ts): the run snapshot and the key that marks a result as
 * stale when the data, the parsing choices, the column mapping, the input pair or the constants change; the CSV of a
 * run (built from the run, never from the current Settings); the hint for a pH column whose header names another
 * pH scale than the one batch pH is read on; and (review B1) decimal-comma files and header detection, the column
 * matching when the reading settings change, and rows read only for the pair and the conditions. Node environment,
 * no DOM (plus a react-dom/server smoke render).
 */
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, solve, type EngineOptions, type ParamType } from '../src/engine';
import { parseDelimited, type Delimiter } from '../src/ui/lib/csv';
import { BatchMode } from '../src/ui/modules/carbonate/BatchMode';
import { SettingsProvider } from '../src/ui/settings';
import {
  batchInputKey,
  batchRunCsv,
  batchRunFileStem,
  buildRowInput,
  columnNames,
  detectHeader,
  emptyMapping,
  guessMapping,
  guessPair,
  headerPHScale,
  parseConstant,
  rematch,
  solveRow,
  textFingerprint,
  unitHints,
  type BatchField,
  type BatchKeyInputs,
  type BatchRun,
  type ColumnLayout,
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

// ------------------------------------------------------------------------------------------------------------------
// Review B1: decimal-comma files, header detection, column matching when settings change, unused columns
// ------------------------------------------------------------------------------------------------------------------

type HeaderChoice = 'auto' | 'yes' | 'no';

/** BatchMode's reading of the text (delimiter auto unless given, header detection, rows) in a number format. */
function readTable(text: string, o: { decimalComma?: boolean; delimiter?: Delimiter; header?: HeaderChoice } = {}) {
  const parse = { decimalComma: o.decimalComma ?? false, fillValues: FILL };
  const parsed = parseDelimited(text, o.delimiter, { decimalComma: parse.decimalComma });
  const header = o.header ?? 'auto';
  const hasHeader = header === 'auto' ? detectHeader(parsed.rows, parse) : header === 'yes';
  return {
    parse,
    delimiter: parsed.delimiter,
    hasHeader,
    columns: columnNames(parsed.rows, hasHeader),
    dataRows: parsed.rows.slice(hasHeader ? 1 : 0),
    lines: parsed.lines.slice(hasHeader ? 1 : 0),
    layout: (): ColumnLayout => ({ textKey: textFingerprint(text), delimiter: parsed.delimiter, columns: columnNames(parsed.rows, hasHeader), hasHeader }),
  };
}

/** A matching made by hand: field → column index (or a constant). */
function byHand(choices: Partial<Record<BatchField, number | string>>): Mapping {
  const m = emptyMapping();
  for (const [f, v] of Object.entries(choices) as [BatchField, number | string][]) {
    m[f] = typeof v === 'number' ? { kind: 'column', index: v } : { kind: 'constant', value: v };
  }
  return m;
}

function solveTable(t: ReturnType<typeof readTable>, mapping: Mapping, pair: [ParamType, ParamType]): RowOutcome[] {
  return t.dataRows.map((row, i) => {
    const built = buildRowInput(row, mapping, pair, t.columns, t.parse);
    if ('error' in built) return { line: t.lines[i], error: built.error };
    const solved = solveRow(built.input, DEFAULT_OPTIONS);
    return 'error' in solved ? { line: t.lines[i], error: solved.error } : { line: t.lines[i], input: built.input, result: solved.result };
  });
}

const pHDirect = (ta: number, dic: number, temperature: number, salinity: number) =>
  solve({ par1: { type: 'alkalinity', value: ta }, par2: { type: 'dic', value: dic }, temperature, salinity }, DEFAULT_OPTIONS).input.pHTotal;

const TA_DIC: [ParamType, ParamType] = ['alkalinity', 'dic'];
const HEADERLESS = '2300,5;2000,1;25;35\n2210,4;2050,2;20;30\n';
/** every cell with a decimal comma: more commas than semicolons on each line */
const ALL_COMMAS = '2300,5;2000,1;25,3;35,1\n2210,4;2050,2;20,2;30,4\n';
/** as many decimal commas as semicolons on each line */
const TIE = '2300,5;2000,1;25,3;35\n2210,4;2050,2;20,2;30\n';

describe('headerless files with decimal commas keep their first sample (review B1a)', () => {
  it('the reported case: a headerless semicolon file, Decimal comma on, gives 2 data rows that both solve', () => {
    for (const text of [HEADERLESS, HEADERLESS.replace(/\n/g, '\r\n'), HEADERLESS.replace(/;/g, '\t')]) {
      const t = readTable(text, { decimalComma: true });
      expect(t.hasHeader).toBe(false);
      expect(t.dataRows).toHaveLength(2);
      expect(t.lines).toEqual([1, 2]);
      const out = solveTable(t, byHand({ alkalinity: 0, dic: 1, temperature: 2, salinity: 3 }), TA_DIC);
      expect(out.map((o) => o.error)).toEqual([undefined, undefined]);
      expect(out[0].result!.input.pHTotal).toBe(pHDirect(2300.5, 2000.1, 25, 35));
      expect(out[0].result!.input.pHTotal).toBeCloseTo(8.0465, 4);
      expect(out[1].result!.input.pHTotal).toBeCloseTo(7.9147, 4);
    }
  });

  it('automatic delimiter: semicolon or tab, not the decimal comma, when every cell has one or on a tie', () => {
    for (const [text, d] of [
      [ALL_COMMAS, ';'],
      [ALL_COMMAS.replace(/;/g, '\t'), '\t'],
      [TIE, ';'],
    ] as const) {
      const t = readTable(text, { decimalComma: true });
      expect(t.delimiter).toBe(d);
      expect(t.hasHeader).toBe(false);
      expect(t.columns).toEqual(['Column 1', 'Column 2', 'Column 3', 'Column 4']);
      const out = solveTable(t, byHand({ alkalinity: 0, dic: 1, temperature: 2, salinity: 3 }), TA_DIC);
      expect(out.map((o) => o.error)).toEqual([undefined, undefined]);
      expect(out[0].result!.input.pHTotal).toBe(pHDirect(2300.5, 2000.1, 25.3, text === TIE ? 35 : 35.1));
    }
  });

  it('with Decimal comma off the first row is still data, and every row fails visibly instead of the first vanishing', () => {
    const t = readTable(HEADERLESS);
    expect(t.delimiter).toBe(';');
    expect(t.hasHeader).toBe(false);
    const out = solveTable(t, byHand({ alkalinity: 0, dic: 1, temperature: 2, salinity: 3 }), TA_DIC);
    expect(out.map((o) => [o.line, o.error])).toEqual([
      [1, 'Total alkalinity: "2300,5" in column “Column 1” is not a number.'],
      [2, 'Total alkalinity: "2210,4" in column “Column 1” is not a number.'],
    ]);
  });

  it('a headerless file whose first column is a text sample label keeps its first sample', () => {
    for (const [text, decimalComma] of [
      ['St1;2300,5;2000,1;25;35\nSt2;2210,4;2050,2;20;30\n', true],
      ['St1,2300.5,2000.1,25,35\nSt2,2210.4,2050.2,20,30\n', false],
    ] as const) {
      const t = readTable(text, { decimalComma });
      expect(t.hasHeader).toBe(false);
      expect(t.dataRows).toHaveLength(2);
      const out = solveTable(t, byHand({ alkalinity: 1, dic: 2, temperature: 3, salinity: 4 }), TA_DIC);
      expect(out[0].result!.input.pHTotal).toBe(pHDirect(2300.5, 2000.1, 25, 35));
      expect(out[1].result!.input.pHTotal).toBe(pHDirect(2210.4, 2050.2, 20, 30));
    }
  });

  it('a flag such as "n.d." in a headerless first row does not make it a header', () => {
    const t = readTable('2300;n.d.;25;35\n2210;2050;20;30\n');
    expect(t.hasHeader).toBe(false);
    const out = solveTable(t, byHand({ alkalinity: 0, dic: 1, temperature: 2, salinity: 3 }), TA_DIC);
    expect(out[0].error).toBe('Dissolved inorganic carbon: "n.d." in column “Column 2” is not a number.');
    expect(out[1].error).toBeUndefined();
  });

  it('header rows are still found: decimal commas, tab, text flags below, a label column, an unnamed index column', () => {
    const semi = readTable('TA;DIC;T;S\n2300,5;2000,1;25,3;35,1\n2210,4;2050,2;20,2;30,4\n', { decimalComma: true });
    expect([semi.delimiter, semi.hasHeader, semi.columns, semi.dataRows.length]).toEqual([';', true, ['TA', 'DIC', 'T', 'S'], 2]);
    expect(readTable('TA;DIC;T;S\n2300,5;2000,1;25,3;35,1\n2210,4;2050,2;20,2;30,4\n').hasHeader).toBe(true);
    expect(readTable('TA\tDIC\tT\tS\n2300,5\t2000,1\t25\t35\n', { decimalComma: true }).hasHeader).toBe(true);
    expect(readTable(FILE_A).hasHeader).toBe(true);
    expect(readTable('TA,DIC,pH,T,S\n2300,2000,below detection,25,35\n2200,2050,n.d.,20,30\n').hasHeader).toBe(true);
    expect(readTable('Station,TA,DIC,T,S\nSt1,2300,2000,25,35\nSt2,2200,2050,20,30\n').hasHeader).toBe(true);
    expect(readTable(',TA,DIC,T,S\n0,2300,2000,25,35\n1,2200,2050,20,30\n').hasHeader).toBe(true);
  });

  it('a single row is a header when any cell is text, read in the batch number format', () => {
    expect(detectHeader([])).toBe(false);
    expect(detectHeader([['TA', 'DIC', 'T', 'S']])).toBe(true);
    expect(detectHeader([['2300', '2000', '25', '35']])).toBe(false);
    expect(detectHeader([['2300,5', '2000,1', '25', '35']], { decimalComma: true })).toBe(false);
    expect(detectHeader([['2300,5', '2000,1', '25', '35']])).toBe(true);
  });
});

describe('column matching when the reading settings change (review B1a)', () => {
  /** decimal commas in the first row only: Decimal comma decides whether that row is a header */
  const FLIP = '2300,5;2000,1;25,3;35,1\n2210;2050;20;30\n2250;2010;22;31\n';

  it('switching Decimal comma keeps a matching made by hand when the data splits into the same columns', () => {
    const off = readTable(FLIP);
    const on = readTable(FLIP, { decimalComma: true });
    expect([off.delimiter, off.hasHeader, off.dataRows.length]).toEqual([';', true, 2]);
    expect([on.delimiter, on.hasHeader, on.dataRows.length]).toEqual([';', false, 3]);
    const hand = byHand({ alkalinity: 0, dic: 1, temperature: 2, salinity: 3 });
    expect(rematch(off.layout(), on.layout(), hand, TA_DIC)).toEqual({ mapping: hand, pair: TA_DIC, replaced: false });
    expect(rematch(on.layout(), off.layout(), hand, TA_DIC)).toEqual({ mapping: hand, pair: TA_DIC, replaced: false });
    const out = solveTable(on, hand, TA_DIC);
    expect(out.map((o) => o.error)).toEqual([undefined, undefined, undefined]);
  });

  it('a guessed matching keeps its columns when the first row is set to data, and fills unmatched fields from a header', () => {
    const header = readTable(FILE_A);
    const data = readTable(FILE_A, { header: 'no' });
    const guessed = guessMapping(header.columns);
    const r = rematch(header.layout(), data.layout(), guessed, TA_DIC)!;
    expect(r.mapping).toEqual(guessed);
    expect(r.replaced).toBe(false);
    const fromData = rematch(data.layout(), header.layout(), emptyMapping(), TA_DIC)!;
    expect(fromData.mapping).toEqual(guessed);
    // a hand-made choice wins over the guess from the header names
    const hand = byHand({ alkalinity: 1, dic: 0 });
    expect(rematch(data.layout(), header.layout(), hand, TA_DIC)!.mapping).toEqual({ ...guessed, alkalinity: hand.alkalinity, dic: hand.dic });
  });

  it('when the same data splits into other columns, column choices are guessed again, constants kept, and the user is told', () => {
    const off = readTable(ALL_COMMAS);
    const on = readTable(ALL_COMMAS, { decimalComma: true });
    expect([off.delimiter, off.columns.length]).toEqual([',', 5]);
    expect([on.delimiter, on.columns.length]).toEqual([';', 4]);
    const hand = byHand({ alkalinity: 0, dic: 1, temperature: '25', salinity: 3 });
    const r = rematch(off.layout(), on.layout(), hand, TA_DIC)!;
    expect(r.replaced).toBe(true);
    expect(r.mapping).toEqual(byHand({ temperature: '25' }));
    // nothing matched by column: nothing to replace
    expect(rematch(off.layout(), on.layout(), byHand({ temperature: '25' }), TA_DIC)!.replaced).toBe(false);
  });

  it('new data is matched afresh from its names; data with the same header row keeps the matching', () => {
    const a = readTable(FILE_A);
    const hand = byHand({ alkalinity: 1, dic: 0, temperature: 2, salinity: 3 });
    expect(rematch(a.layout(), readTable(FILE_B).layout(), hand, TA_DIC)).toBeNull();
    const other = readTable('pH,TA,T,S\n8.0,2300,25,35\n');
    const r = rematch(a.layout(), other.layout(), hand, TA_DIC)!;
    expect(r.mapping).toEqual(guessMapping(['pH', 'TA', 'T', 'S']));
    expect(r.pair).toEqual(['alkalinity', 'pH']);
    expect(rematch(null, a.layout(), emptyMapping(), TA_DIC)).toEqual({ mapping: guessMapping(a.columns), pair: TA_DIC, replaced: false });
    expect(rematch(a.layout(), a.layout(), hand, TA_DIC)).toBeNull();
  });

  it('the pair chosen by hand is kept while both its parameters are matched', () => {
    const text = 'TA,DIC,pH,T,S\n2300,2000,8.0,25,35\n2200,2050,7.9,20,30\n';
    const header = readTable(text);
    const data = readTable(text, { header: 'no' });
    const r = rematch(header.layout(), data.layout(), guessMapping(header.columns), ['alkalinity', 'pH'])!;
    expect(r.pair).toEqual(['alkalinity', 'pH']);
  });
});

describe('only the pair and the conditions are read (review B1b)', () => {
  it('TA + DIC: an unused pH column with a detection-limit flag does not reject the row', () => {
    for (const flag of ['below detection', 'n.d.', 'ND', '<LOD', 'bdl', '<0.01']) {
      const t = readTable(`TA,DIC,pH,T,S\n2300,2000,${flag},25,35\n2200,2050,7.95,20,30\n`);
      const m = guessMapping(t.columns);
      expect(m.pH).toEqual({ kind: 'column', index: 2 });
      expect(guessPair(m, TA_DIC)).toEqual(TA_DIC);
      const out = solveTable(t, m, TA_DIC);
      expect(out.map((o) => o.error), flag).toEqual([undefined, undefined]);
      expect(out[0].result!.input.pHTotal).toBe(pHDirect(2300, 2000, 25, 35));
      expect(out[0].result!.input.pHTotal).toBeCloseTo(8.0459, 4);
    }
  });

  it('TA + pH: the same flag still rejects the row', () => {
    const t = readTable('TA,DIC,pH,T,S\n2300,2000,below detection,25,35\n');
    const out = solveTable(t, guessMapping(t.columns), ['alkalinity', 'pH']);
    expect(out[0].error).toBe('pH: "below detection" in column “pH” is not a number.');
  });

  it('an unused pCO2 column with "n.d." and a hidden empty pH constant do not reject a TA + DIC row', () => {
    const cols = ['TA', 'DIC', 'pCO2', 'T', 'S'];
    const row = ['2300', '2000', 'n.d.', '25', '35'];
    const parse = { decimalComma: false, fillValues: FILL };
    const m = guessMapping(cols);
    expect(m.pCO2).toEqual({ kind: 'column', index: 2 });
    expect('input' in buildRowInput(row, m, TA_DIC, cols, parse)).toBe(true);
    const hidden: Mapping = { ...m, pH: { kind: 'constant', value: '' } };
    expect('input' in buildRowInput(row, hidden, TA_DIC, cols, parse)).toBe(true);
    // when the pair uses them they are read, and reported
    expect(buildRowInput(row, hidden, ['alkalinity', 'pH'], cols, parse)).toEqual({ error: 'pH: the constant value is not a number.' });
    expect(buildRowInput(row, m, ['alkalinity', 'pCO2'], cols, parse)).toEqual({
      error: 'Partial pressure of CO₂: "n.d." in column “pCO2” is not a number.',
    });
  });

  it('blank, NA and fill values behave as before; conditions are always read', () => {
    const cols = ['TA', 'DIC', 'pH', 'T', 'S'];
    const m = guessMapping(cols);
    const parse = { decimalComma: false, fillValues: FILL };
    const build = (row: string[]) => buildRowInput(row, m, TA_DIC, cols, parse);
    expect('input' in build(['2300', '2000', '', '25', '35'])).toBe(true);
    expect(build(['', '2000', '8.0', '25', '35'])).toEqual({ error: 'Missing TA.' });
    expect(build(['2300', 'NA', '8.0', '25', '35'])).toEqual({ error: 'Missing DIC.' });
    expect(build(['-999', '2000', '8.0', '25', '35'])).toEqual({ error: 'Missing TA.' });
    expect(build(['2300', '2000', '8.0', 'NA', '35'])).toEqual({ error: 'Missing temperature.' });
    expect(build(['2300', '2000', '8.0', 'warm', '35'])).toEqual({ error: 'Temperature: "warm" in column “T” is not a number.' });
  });

  it('a "same value for every row" constant accepts a decimal comma when the batch reads decimal commas', () => {
    expect(parseConstant('25,5', { decimalComma: true })).toBe(25.5);
    expect(parseConstant('25.5', { decimalComma: true })).toBe(25.5);
    expect(parseConstant('−1,5', { decimalComma: true })).toBe(-1.5);
    expect(parseConstant('25,5', {})).toBeNaN();
    expect(parseConstant('1,234,5', { decimalComma: true })).toBeNaN();
    expect(parseConstant('', { decimalComma: true })).toBeNaN();
    const cols = ['TA', 'DIC', 'S'];
    const m: Mapping = { ...guessMapping(cols), temperature: { kind: 'constant', value: '25,5' } };
    const on = buildRowInput(['2300', '2000', '35'], m, TA_DIC, cols, { decimalComma: true });
    expect('input' in on && on.input.temperature).toBe(25.5);
    expect(buildRowInput(['2300', '2000', '35'], m, TA_DIC, cols, {})).toEqual({ error: 'Temperature: the constant value is not a number.' });
  });

  it('unit hints only for the parameters of the pair (conditions always)', () => {
    const cols = ['TA', 'DIC', 'pH_NBS', 'pCO2', 'T', 'S'];
    const rows = [['2.3', '2000', '8.1', '0.0004', '298', '35']];
    const m = guessMapping(cols);
    const ta = 'TA values look like mmol/kg or meq/L; this tool expects µmol/kg.';
    const nbs = 'Column "pH_NBS" looks like NBS scale pH; this batch reads pH on the total scale (Settings).';
    const atm = 'pCO₂ values look like atm; this tool expects µatm.';
    const kelvin = 'Temperatures look like kelvin or °F; this tool expects °C.';
    expect(unitHints(rows, m, {}, cols, 'total', TA_DIC)).toEqual([ta, kelvin]);
    expect(unitHints(rows, m, {}, cols, 'total', ['dic', 'pH'])).toEqual([kelvin, nbs]);
    expect(unitHints(rows, m, {}, cols, 'total', ['dic', 'pCO2'])).toEqual([atm, kelvin]);
    // without the pair (the previous signature) every mapped parameter is checked
    expect(unitHints(rows, m, {}, cols, 'total')).toEqual([ta, atm, kelvin, nbs]);
  });
});

describe('batch view', () => {
  it('first render (no data yet) without errors', () => {
    const html = renderToString(h(SettingsProvider, null, h(BatchMode)));
    expect(html).toContain('1. Add data');
    expect(html).not.toMatch(/\bNaN\b|\bundefined\b/);
  });
});
