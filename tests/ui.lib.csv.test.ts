/**
 * CSV / TSV writing (src/ui/lib/csv.ts): numbers at full precision, RFC 4180 quoting, and the spreadsheet formula
 * guard (a text cell that starts with =, +, -, @, a tab or a carriage return and is not a number gets a leading
 * apostrophe; numeric text and number cells are unchanged). Node environment, no DOM.
 */
import { describe, expect, it } from 'vitest';
import { guardFormulaText, parseDelimited, toCSV, toTSV } from '../src/ui/lib/csv';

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
