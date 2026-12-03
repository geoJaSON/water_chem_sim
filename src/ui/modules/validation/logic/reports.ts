/**
 * Summaries of the comparison reports written by the test suites:
 *   validation/report_pyco2sys.json                    (tests/engine.pyco2sys.test.ts)
 *   validation/fixtures/pyco2sys_extra_report.json     (tests/engine.pyco2sys_extra.test.ts)
 *   validation/report_seacarb.json                     (tests/engine.seacarb.test.ts)
 * Each report holds, per section and per compared quantity: kind, tolerance, measure (absolute for pH, relative
 * otherwise; "of total" for seacarb's errors()), rows compared, largest absolute and relative error, the worst row and
 * the failure count. Here the quantities are grouped by kind (constants, pH, state quantities, buffers,
 * uncertainties). The seacarb report adds, per quantity, the largest error in its own measure and ÷ the row's
 * tolerance (its errors() tolerance varies by row), and the comparison with stock seacarb (`stock`).
 * Each report also records the pass/fail state of every test of the file that wrote it (`tests`); the writers save a
 * report only after a complete run of that file (tests/helpers/validationReport.ts). A report that lacks a section the
 * tab lists is partial, and is flagged here (missingSections). Pure TS (no DOM).
 */

/** Sections of validation/report_pyco2sys.json (tests/engine.pyco2sys.test.ts, SECTIONS there), in display order. */
export const PYCO2SYS_MAIN_SECTIONS: readonly [key: string, label: string][] = [
  ['constants', 'Constants grid'],
  ['systems', 'Solved systems'],
  ['uncertainty', 'Uncertainty propagation'],
  ['spotChecks', 'Spot checks (salt totals, freshwater)'],
];

/** Sections of validation/fixtures/pyco2sys_extra_report.json (tests/engine.pyco2sys_extra.test.ts, SECTIONS there). */
export const PYCO2SYS_EXTRA_SECTIONS: readonly [key: string, label: string][] = [
  ['totals', 'Salt-total overrides'],
  ['uncertainty', 'Uncertainty at output conditions, T and S'],
  ['atmosphere', 'Barometric pressure ≠ 1 atm'],
];

export interface ReportWorst {
  /** fixture row index (PyCO2SYS reports; the seacarb report names the row in `context`) */
  row?: number;
  ref: number;
  got: number;
  abs: number;
  rel: number;
  context: string;
}

/** absolute, relative to the reference, or as a fraction of the row's total uncertainty (seacarb errors()) */
export type ReportMeasure = 'absolute' | 'relative' | 'of total';

/**
 * Engine vs stock seacarb for one quantity (seacarb report). Allowed per row: |stock − harmonized| (the documented
 * causes in that row, as seacarb computes them) + the numerical tolerance.
 */
export interface StockStat {
  /** largest |engine − stock seacarb|, in the quantity's measure */
  maxError: number;
  worstContext: string;
  /** largest documented-cause effect |stock − harmonized|, same measure */
  causeMax: number;
  /** largest part of |engine − stock| not explained by the documented causes, ÷ the numerical tolerance (≤ 1 inside) */
  unexplainedRatio: number;
  /** rows outside the allowance */
  failures: number;
}

export interface ReportStat {
  kind: string;
  tolerance: number;
  /** the tolerance in words when one number does not state it (seacarb errors(): "|Δ| ≤ 1e-7·total + …") */
  toleranceText?: string;
  measure: ReportMeasure;
  rows: number;
  skippedNullReference?: number;
  maxAbs: number;
  maxRel: number;
  /** largest error in the quantity's own measure (seacarb report; otherwise maxAbs or maxRel by measure) */
  maxError?: number;
  /** largest per-row error ÷ per-row tolerance (seacarb report; otherwise maxError ÷ tolerance) */
  maxRatio?: number;
  worst: ReportWorst | null;
  zeroLevelRows?: number;
  /** rows that pass only through a documented allowance (excluded from maxAbs/maxRel/worst) */
  withinAllowance?: number;
  allowanceMaxRel?: number;
  allowanceWorst?: ReportWorst | null;
  failures: number;
  /** seacarb report: engine vs stock seacarb */
  stock?: StockStat;
}

export interface ReportSection {
  fixtureRows?: number;
  rows?: number;
  meta?: Record<string, unknown>;
  quantities?: Record<string, ReportStat>;
  countsPerOption?: Record<string, Record<string, { rows: number; rowsWithFailure: number }>>;
  solveErrors?: unknown[];
  pyco2sysForwardScheme?: ReportSection;
}

/** Pass/fail of every test of the file that wrote a report, in that run. */
export interface ReportTests {
  total: number;
  passed: number;
  failed: number;
  /** with their describe path ("suite > test") */
  failedNames: string[];
}

export interface ComparisonReport {
  generatedBy?: string;
  generatedAt?: string;
  reference?: string;
  tolerances?: Record<string, string>;
  /**
   * allWithinTolerance: no value outside tolerance, no row that threw (solveErrors) and no failed test. In reports written
   * before the writers recorded solve errors and test results, it counted values only.
   */
  summary?: { comparisons: number; failures: number; allWithinTolerance: boolean; forwardScheme?: { comparisons: number; failures: number }; solveErrors?: number };
  /** labels of the report's quantity groups, used instead of KIND_LABELS (seacarb report) */
  kindLabels?: Record<string, string>;
  /** pass/fail of every test of the file that wrote the report (absent from reports written before it was recorded) */
  tests?: ReportTests;
  [section: string]: unknown;
}

export const KIND_LABELS: Readonly<Record<string, string>> = {
  constant: 'Equilibrium constants and salt totals',
  pH: 'pH on every scale',
  state: 'TA, DIC, pCO₂, fCO₂, xCO₂, species, Ω, alkalinity parts',
  buffer: 'Buffer factors, Revelle factor, Q and ψ',
  uncertainty: 'Uncertainties: totals and components',
  scheme: "Uncertainties with PyCO2SYS's forward steps",
};

/** Engine vs stock seacarb for a group of quantities (seacarb report). */
export interface StockSummary {
  /** largest |engine − stock seacarb| in the group's measure, its quantity and row */
  maxError: number;
  worstQuantity: string | null;
  worstContext: string | null;
  /** largest documented-cause effect |stock − harmonized| */
  causeMax: number;
  /** largest unexplained part ÷ numerical tolerance (≤ 1 inside) */
  unexplainedRatio: number;
  failures: number;
}

export interface GroupSummary {
  section: string;
  sectionLabel: string;
  kind: string;
  kindLabel: string;
  quantities: number;
  comparisons: number;
  measure: ReportMeasure | 'mixed';
  tolerance: number;
  /** the tolerance in words, when the report states it and every quantity of the group shares it */
  toleranceText: string | null;
  /** largest error in the group's measure (absolute for pH, relative otherwise) */
  maxError: number;
  /** largest error ÷ tolerance (≤ 1 inside); 0 when every value matched exactly */
  ratio: number;
  worstQuantity: string | null;
  worstContext: string | null;
  failures: number;
  /** comparisons that passed only through a documented allowance, and their largest relative difference */
  withinAllowance: number;
  allowanceMax: number;
  zeroLevelRows: number;
  /** engine vs stock seacarb (seacarb report only) */
  stock: StockSummary | null;
}

function isSection(x: unknown): x is ReportSection {
  return typeof x === 'object' && x !== null && 'quantities' in x;
}

/**
 * A number of a report. JSON has no Infinity or NaN: the seacarb report writes them as strings ("Infinity"), and
 * JSON.stringify turns them into null in the others; null is read as Infinity (an unbounded error), never as 0.
 */
export function reportNumber(v: unknown): number {
  if (typeof v === 'number') return v;
  if (v === null || v === 'Infinity') return Infinity;
  if (v === '-Infinity') return -Infinity;
  return Number.NaN;
}

/** Group one report section's quantities by kind (`kindLabels` overrides KIND_LABELS). */
export function summarizeSection(section: string, sectionLabel: string, data: ReportSection, kindLabels?: Readonly<Record<string, string>>): GroupSummary[] {
  const groups = new Map<string, GroupSummary>();
  for (const [name, s] of Object.entries(data.quantities ?? {})) {
    const kind = s.kind ?? 'other';
    let g = groups.get(kind);
    if (!g) {
      g = {
        section,
        sectionLabel,
        kind,
        kindLabel: kindLabels?.[kind] ?? KIND_LABELS[kind] ?? kind,
        quantities: 0,
        comparisons: 0,
        measure: s.measure,
        tolerance: s.tolerance,
        toleranceText: s.toleranceText ?? null,
        maxError: 0,
        ratio: 0,
        worstQuantity: null,
        worstContext: null,
        failures: 0,
        withinAllowance: 0,
        allowanceMax: 0,
        zeroLevelRows: 0,
        stock: null,
      };
      groups.set(kind, g);
    }
    g.quantities++;
    g.comparisons += s.rows;
    g.failures += s.failures;
    g.withinAllowance += s.withinAllowance ?? 0;
    if ((s.allowanceMaxRel ?? 0) > g.allowanceMax) g.allowanceMax = s.allowanceMaxRel ?? 0;
    g.zeroLevelRows += s.zeroLevelRows ?? 0;
    if (g.measure !== s.measure) g.measure = 'mixed';
    if (s.tolerance !== g.tolerance) g.tolerance = Math.max(g.tolerance, s.tolerance);
    if ((s.toleranceText ?? null) !== g.toleranceText) g.toleranceText = null;
    const err = s.maxError !== undefined ? reportNumber(s.maxError) : s.measure === 'absolute' ? s.maxAbs : s.maxRel;
    const ratio = s.maxRatio !== undefined ? reportNumber(s.maxRatio) : s.tolerance > 0 ? err / s.tolerance : err === 0 ? 0 : Infinity;
    if (g.worstQuantity === null || ratio > g.ratio) {
      g.ratio = ratio;
      g.maxError = err;
      g.worstQuantity = name;
      g.worstContext = s.worst?.context ?? null;
    }
    if (s.stock) {
      const st = (g.stock ??= { maxError: 0, worstQuantity: null, worstContext: null, causeMax: 0, unexplainedRatio: 0, failures: 0 });
      const e = reportNumber(s.stock.maxError);
      if (st.worstQuantity === null || e > st.maxError) {
        st.maxError = e;
        st.worstQuantity = name;
        st.worstContext = s.stock.worstContext ?? null;
      }
      st.causeMax = Math.max(st.causeMax, reportNumber(s.stock.causeMax));
      st.unexplainedRatio = Math.max(st.unexplainedRatio, reportNumber(s.stock.unexplainedRatio));
      st.failures += s.stock.failures ?? 0;
    }
  }
  return [...groups.values()];
}

export interface ReportSummary {
  generatedBy: string | null;
  generatedAt: string | null;
  reference: string | null;
  comparisons: number;
  failures: number;
  tolerances: [string, string][];
  groups: GroupSummary[];
  /** rows of each section's fixture, the rows that threw instead of being compared, and the first few of those errors */
  sectionRows: { section: string; label: string; rows: number | null; solveErrors: number; solveErrorExamples: string[] }[];
  /** listed sections the report does not contain: the report is partial and covers only the other sections */
  missingSections: { section: string; label: string }[];
  /** rows that threw instead of being compared (the report's own count, else the listed sections' sum) */
  solveErrors: number;
  /** pass/fail of every test of the file that wrote the report; null when the report does not record it */
  tests: ReportTests | null;
  /**
   * The report supports "all within tolerance": every listed section is present, the report records its tests and none
   * failed, no row threw, no value (forward-step comparisons included) is outside tolerance, and the report's own
   * summary does not say otherwise.
   */
  allWithinTolerance: boolean;
}

/** Solve errors shown per section. */
const SOLVE_ERROR_EXAMPLES = 3;

/** A solve error as text: the seacarb report stores strings, the PyCO2SYS reports { row, context, message }. */
export function solveErrorText(e: unknown): string {
  if (typeof e === 'string') return e;
  if (typeof e === 'object' && e !== null) {
    const { row, context, message } = e as { row?: unknown; context?: unknown; message?: unknown };
    const head = [typeof row === 'number' ? `row ${row}` : null, typeof message === 'string' ? message : null].filter((x) => x !== null).join(': ');
    if (head) return typeof context === 'string' && context ? `${head} (${context})` : head;
    return JSON.stringify(e);
  }
  return String(e);
}

/** The report's `tests` block, or null when it is absent or not in the expected form. */
function readTests(x: unknown): ReportTests | null {
  if (typeof x !== 'object' || x === null) return null;
  const t = x as Partial<ReportTests>;
  const count = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
  if (!count(t.total) || !count(t.passed) || !count(t.failed) || !Array.isArray(t.failedNames)) return null;
  return { total: t.total, passed: t.passed, failed: t.failed, failedNames: t.failedNames.map(String) };
}

/**
 * Summary of a whole report. `sections` lists [key, label] in display order; a section's nested
 * `pyco2sysForwardScheme` (supplementary comparison) is added after it with the label "<label>, forward steps".
 * A listed section the report lacks goes to `missingSections`.
 */
export function summarizeReport(report: ComparisonReport, sections: readonly [key: string, label: string][]): ReportSummary {
  const groups: GroupSummary[] = [];
  const sectionRows: ReportSummary['sectionRows'] = [];
  const missingSections: ReportSummary['missingSections'] = [];
  for (const [key, label] of sections) {
    const data = report[key];
    if (!isSection(data)) {
      missingSections.push({ section: key, label });
      continue;
    }
    groups.push(...summarizeSection(key, label, data, report.kindLabels));
    const errors = [...(Array.isArray(data.solveErrors) ? data.solveErrors : [])];
    const fwd = data.pyco2sysForwardScheme;
    if (fwd && isSection(fwd)) {
      groups.push(...summarizeSection(`${key}.forward`, `${label}, PyCO2SYS forward steps`, fwd, report.kindLabels));
      if (Array.isArray(fwd.solveErrors)) errors.push(...fwd.solveErrors);
    }
    sectionRows.push({
      section: key,
      label,
      rows: data.fixtureRows ?? data.rows ?? null,
      solveErrors: errors.length,
      solveErrorExamples: errors.slice(0, SOLVE_ERROR_EXAMPLES).map(solveErrorText),
    });
  }
  const main = groups.filter((g) => !g.section.endsWith('.forward'));
  const comparisons = report.summary?.comparisons ?? main.reduce((a, g) => a + g.comparisons, 0);
  const failures = report.summary?.failures ?? main.reduce((a, g) => a + g.failures, 0);
  const solveErrors = report.summary?.solveErrors ?? sectionRows.reduce((a, s) => a + s.solveErrors, 0);
  const tests = readTests(report.tests);
  return {
    generatedBy: report.generatedBy ?? null,
    generatedAt: report.generatedAt ?? null,
    reference: report.reference ?? null,
    comparisons,
    failures,
    tolerances: Object.entries(report.tolerances ?? {}),
    groups,
    sectionRows,
    missingSections,
    solveErrors,
    tests,
    allWithinTolerance:
      missingSections.length === 0 &&
      tests !== null &&
      tests.failed === 0 &&
      solveErrors === 0 &&
      failures === 0 &&
      groups.every((g) => g.failures === 0) &&
      report.summary?.allWithinTolerance !== false,
  };
}

/** The note under the "Outside tolerance" count: "all within tolerance" only when the summary supports it, else why not. */
export function outcomeNote(s: ReportSummary): string {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (s.allWithinTolerance) return 'all within tolerance';
  if (s.missingSections.length > 0) return 'partial report';
  if (s.failures > 0 || s.groups.some((g) => g.failures > 0)) return 'see the table';
  if (s.solveErrors > 0) return `${plural(s.solveErrors, 'row', 'rows')} not evaluated`;
  if (s.tests === null) return 'test results not recorded';
  if (s.tests.failed > 0) return `${plural(s.tests.failed, 'test', 'tests')} failed`;
  return 'not all within tolerance (report summary)';
}

/** Rows per option value for one coverage group of a section (e.g. k1k2), sorted by option name. */
export function optionCoverage(data: unknown, group: string): { value: string; rows: number; rowsWithFailure: number }[] {
  if (!isSection(data)) return [];
  const g = data.countsPerOption?.[group];
  if (!g) return [];
  return Object.entries(g)
    .map(([value, c]) => ({ value, rows: c.rows, rowsWithFailure: c.rowsWithFailure }))
    .sort((a, b) => a.value.localeCompare(b.value));
}

/** log10(ratio) for charts, clamped to [floor, ceil]; an exact match (ratio 0) is drawn at the floor. */
export function logRatio(ratio: number, floor = -16, ceil = 3): number {
  if (!(ratio > 0)) return ratio === 0 ? floor : Number.NaN;
  return Math.min(ceil, Math.max(floor, Math.log10(ratio)));
}
