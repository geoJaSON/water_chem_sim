/**
 * Delimited-text (CSV / TSV) reading and writing.
 *
 * Reading follows RFC 4180 (quoted fields, doubled quotes, CRLF or LF line ends) and auto-detects tab, comma or
 * semicolon delimiters. Writing uses the shortest round-trip representation of every number (String(n)), so exported
 * values keep full double precision, and ASCII headers so the files read cleanly in R (read.csv) and Python.
 *
 * Spreadsheet formula guard: Excel and LibreOffice evaluate a cell that starts with =, +, -, @, a tab or a carriage
 * return as a formula, even when it is quoted. A text cell that starts with one of these characters and is not a
 * number (e.g. "=1+1", "+ctrl", "-3+4", "@x", or a label copied from an input file) is therefore written with a
 * leading apostrophe ("'=1+1"), which spreadsheets show as text. Number cells and numeric text ("-1.5", "+2", "1e-3")
 * are written unchanged. R (read.csv) and pandas read the apostrophe as part of the text.
 */

export type Cell = string | number | boolean | null | undefined;

export type Delimiter = ',' | '\t' | ';';

export interface ParsedTable {
  delimiter: Delimiter;
  /** rows of raw cell strings (blank lines removed) */
  rows: string[][];
  /** 1-based source line number of each row */
  lines: number[];
}

const CANDIDATES: Delimiter[] = ['\t', ',', ';'];

/** Count delimiter occurrences outside quotes in one physical line. */
function countOutsideQuotes(line: string, delimiter: string): number {
  let inQuotes = false;
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch === delimiter) count++;
  }
  return count;
}

export interface DelimiterOptions {
  /**
   * The data writes numbers with a decimal comma ("8,05"). Auto-detection then does not choose ',' when tab or ';'
   * occurs on every line (a comma inside a number is not a delimiter). Default false: detection as without the option.
   */
  decimalComma?: boolean;
}

/**
 * Delimiter of the first 20 non-blank lines (quoted text ignored). A candidate absent from the first line is not
 * chosen; one that occurs the same number of times on every line beats one that does not; then the higher count wins
 * (per line, or on average), ties going to tab, then comma, then semicolon. Comma when no candidate qualifies.
 */
export function detectDelimiter(text: string, options: DelimiterOptions = {}): Delimiter {
  const lines = text
    .split(/\r\n|\n|\r/)
    .filter((l) => l.trim() !== '')
    .slice(0, 20);
  if (lines.length === 0) return ',';
  const scored = CANDIDATES.map((d) => {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    const first = counts[0];
    const consistent = counts.every((c) => c === first);
    const score = consistent ? 1000 + first : counts.reduce((a, b) => a + b, 0) / counts.length;
    return { d, first, onEveryLine: counts.every((c) => c > 0), score };
  });
  const skipComma = options.decimalComma === true && scored.some((s) => s.d !== ',' && s.onEveryLine);
  let best: Delimiter = ',';
  let bestScore = -1;
  for (const { d, first, score } of scored) {
    if (first === 0 || (skipComma && d === ',')) continue;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

export function parseDelimited(input: string, delimiter?: Delimiter, options: DelimiterOptions = {}): ParsedTable {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const delim = delimiter ?? detectDelimiter(text, options);
  const rows: string[][] = [];
  const lines: number[] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let rowStartLine = 1;
  let fieldQuoted = false;

  const endField = () => {
    row.push(fieldQuoted ? field : field.trim());
    field = '';
    fieldQuoted = false;
  };
  const endRow = () => {
    endField();
    const blank = row.length === 1 && row[0] === '';
    if (!blank) {
      rows.push(row);
      lines.push(rowStartLine);
    }
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\n' || (ch === '\r' && text[i + 1] !== '\n')) line++;
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field.trim() === '') {
      inQuotes = true;
      fieldQuoted = true;
      field = '';
    } else if (ch === delim) {
      endField();
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRow();
      line++;
      rowStartLine = line;
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0 || fieldQuoted) endRow();
  return { delimiter: delim, rows, lines };
}

export type NumberCell = { kind: 'number'; value: number } | { kind: 'missing' } | { kind: 'invalid'; text: string };

export interface NumberParseOptions {
  /** accept "8,05" as 8.05 */
  decimalComma?: boolean;
  /** treat these numeric fill values as missing (e.g. -999) */
  fillValues?: number[];
}

const MISSING_TOKENS = new Set(['', 'na', 'nan', 'n/a', 'null', 'none', '-', '--', '#n/a']);

export function parseNumberCell(raw: string | undefined, opts: NumberParseOptions = {}): NumberCell {
  if (raw == null) return { kind: 'missing' };
  let s = raw.trim();
  if (MISSING_TOKENS.has(s.toLowerCase())) return { kind: 'missing' };
  if (opts.decimalComma) s = s.replace(',', '.');
  // Accept the Unicode minus sign.
  s = s.replace(/−/g, '-');
  const v = Number(s);
  if (!Number.isFinite(v)) return { kind: 'invalid', text: raw };
  if (opts.fillValues && opts.fillValues.includes(v)) return { kind: 'missing' };
  return { kind: 'number', value: v };
}

/** First characters that make a spreadsheet read a cell as a formula (see the header). */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * A text cell as written: with a leading apostrophe when it starts like a formula and is not a number (see the
 * header). Exported for tests.
 */
export function guardFormulaText(text: string): string {
  return FORMULA_START.test(text) && !Number.isFinite(Number(text.trim())) ? `'${text}` : text;
}

function formatCell(cell: Cell, delimiter: string): string {
  if (cell == null) return '';
  if (typeof cell === 'number') {
    if (Number.isFinite(cell)) return String(cell);
    // ±Inf as R writes it (read back as numbers by R and pandas); NaN stays an empty (missing) cell
    return Number.isNaN(cell) ? '' : cell > 0 ? 'Inf' : '-Inf';
  }
  if (typeof cell === 'boolean') return cell ? 'TRUE' : 'FALSE';
  const text = guardFormulaText(cell);
  // Leading or trailing white space of the original cell keeps the field quoted after the guard.
  const needsQuotes =
    text.includes(delimiter) || text.includes('"') || text.includes('\n') || text.includes('\r') || /^\s|\s$/.test(cell);
  return needsQuotes ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Serialize rows; CSV uses CRLF line ends (RFC 4180). */
export function toDelimited(rows: Cell[][], delimiter: Delimiter = ',', eol = '\r\n'): string {
  return rows.map((r) => r.map((c) => formatCell(c, delimiter)).join(delimiter)).join(eol) + eol;
}

export function toCSV(rows: Cell[][]): string {
  return toDelimited(rows, ',', '\r\n');
}

/** Tab-separated text for pasting into spreadsheets. */
export function toTSV(rows: Cell[][]): string {
  return toDelimited(rows, '\t', '\n');
}
