/**
 * CSV / TSV writing (src/ui/lib/csv.ts): numbers at full precision, RFC 4180 quoting, and the spreadsheet formula
 * guard (a text cell that starts with =, +, -, @, a tab or a carriage return and is not a number gets a leading
 * apostrophe; numeric text and number cells are unchanged). Reading: delimiter detection, unchanged by default and,
 * with the decimalComma option, not taking a decimal comma for the delimiter. Node environment, no DOM.
 */
import { describe, expect, it } from 'vitest';
import { detectDelimiter, guardFormulaText, parseDelimited, toCSV, toTSV } from '../src/ui/lib/csv';

describe('formula guard', () => {
  it('prefixes non-numeric text that starts like a formula and leaves numbers alone', () => {
    expect(toCSV([['=1+1', '-1.5', '+2', '+ctrl', '@x', 'S1']])).toBe("'=1+1,-1.5,+2,'+ctrl,'@x,S1\r\n");
  });

  it('neutralises the examples of the review and still quotes as RFC 4180 requires', () => {
    expect(toCSV([['=HYPERLINK("http://x","y")', '+1+2', '-3+4', '@SUM(A1)', '-1.5']])).toBe(
      `"'=HYPERLINK(""http://x"",""y"")",'+1+2,'-3+4,'@SUM(A1),-1.5\r\n`,
    );
    expect(toCSV([['\t=1', '-5 m']])).toBe(`"'\t=1",'-5 m\r\n`);
  });

  it('keeps numeric text in every spelling Number() reads', () => {
    for (const s of ['-1.5', '+2', '-0', '-1e-3', '+1E5', '-.5']) expect(guardFormulaText(s)).toBe(s);
    for (const s of ['-', '+', '=', '@', '-3+4', '- 5', '+ = removal']) expect(guardFormulaText(s)).toBe(`'${s}`);
    for (const s of ['S1', '8.05', 'ctrl+', 'a=b', '', ' -1']) expect(guardFormulaText(s)).toBe(s);
  });

  it('does not touch number, boolean and empty cells', () => {
    expect(toCSV([[-1.5, 1 / 3, Infinity, -Infinity, Number.NaN, null, undefined, true, false]])).toBe(
      `-1.5,${String(1 / 3)},Inf,-Inf,,,,TRUE,FALSE\r\n`,
    );
  });

  it('applies to TSV (pasted into spreadsheets) too', () => {
    expect(toTSV([['=1+1', '-2', 'x']])).toBe("'=1+1\t-2\tx\n");
  });

  it('ordinary text round-trips through the reader', () => {
    const rows = [['label', 'value'], ['S1, ctrl', '"quoted"'], ['  padded ', 'line\nbreak']];
    expect(parseDelimited(toCSV(rows)).rows).toEqual(rows);
  });
});

describe('delimiter detection with decimal commas (review B1)', () => {
  /** every cell has a decimal comma: 4 commas and 3 semicolons (or tabs) per line */
  const allCommasSemicolon = '2300,5;2000,1;25,3;35,1\n2210,4;2050,2;20,2;30,4\n';
  const allCommasTab = allCommasSemicolon.replace(/;/g, '\t');
  /** 3 decimal commas and 3 semicolons per line (a tie, which comma used to win) */
  const tieSemicolon = '2300,5;2000,1;25,3;35\n2210,4;2050,2;20,2;30\n';

  it('default detection is unchanged (no option): comma wins these lines, as before', () => {
    expect(detectDelimiter(allCommasSemicolon)).toBe(',');
    expect(detectDelimiter(allCommasTab)).toBe(',');
    expect(detectDelimiter(tieSemicolon)).toBe(',');
    expect(detectDelimiter('TA;DIC;T;S\n2300;2000;25;35\n')).toBe(';');
    expect(detectDelimiter('TA\tDIC\tT\tS\n2300\t2000\t25\t35\n')).toBe('\t');
    expect(detectDelimiter('TA,DIC,T,S\n2300,2000,25,35\n')).toBe(',');
    expect(detectDelimiter('')).toBe(',');
  });

  it('with decimal commas, a semicolon or tab on every line is the delimiter', () => {
    const o = { decimalComma: true };
    expect(detectDelimiter(allCommasSemicolon, o)).toBe(';');
    expect(detectDelimiter(allCommasTab, o)).toBe('\t');
    expect(detectDelimiter(tieSemicolon, o)).toBe(';');
    expect(detectDelimiter(allCommasSemicolon.replace(/\n/g, '\r\n'), o)).toBe(';');
    // a row with an extra trailing field (semicolons not consistent) still splits at semicolons
    expect(detectDelimiter('2300,5;2000,1;25;35\n2210,4;2050,2;20;30;late\n', o)).toBe(';');
  });

  it('with decimal commas, comma stays the delimiter of a comma file (no semicolon or tab on every line)', () => {
    const o = { decimalComma: true };
    expect(detectDelimiter('TA,DIC,T,S\n2300,2000,25,35\n', o)).toBe(',');
    const quoted = '"2300,5","2000,1",25,35\n"2210,4","2050,2",20,30\n';
    expect(detectDelimiter(quoted, o)).toBe(',');
    expect(parseDelimited(quoted, undefined, o).rows).toEqual([
      ['2300,5', '2000,1', '25', '35'],
      ['2210,4', '2050,2', '20', '30'],
    ]);
    // a semicolon in one line only does not count
    expect(detectDelimiter('TA,DIC,T,S,notes\n2300,2000,25,35,a;b\n2200,2050,20,30,c\n', o)).toBe(',');
  });

  it('parseDelimited passes the option to the detection; an explicit delimiter still wins', () => {
    const t = parseDelimited(allCommasSemicolon, undefined, { decimalComma: true });
    expect(t.delimiter).toBe(';');
    expect(t.rows).toEqual([
      ['2300,5', '2000,1', '25,3', '35,1'],
      ['2210,4', '2050,2', '20,2', '30,4'],
    ]);
    expect(parseDelimited(allCommasSemicolon).delimiter).toBe(',');
    expect(parseDelimited(allCommasSemicolon, ',', { decimalComma: true }).delimiter).toBe(',');
  });
});
