/**
 * Writing the validation reports from the afterAll hook of the test file that produces them:
 *   validation/report_pyco2sys.json                 tests/engine.pyco2sys.test.ts
 *   validation/fixtures/pyco2sys_extra_report.json  tests/engine.pyco2sys_extra.test.ts
 *   validation/report_seacarb.json                  tests/engine.seacarb.test.ts
 *   validation/report_targets.json                  tests/targets.test.ts
 *
 * A report replaces the previous one only after a complete run of its test file: every test ran, and passed or failed.
 * A run filtered by test name (vitest -t, an IDE's single-test run) skips the other tests and the describe-level
 * beforeAll hooks that fill the report's sections, but vitest still runs the file-level afterAll; tests under a
 * beforeAll that threw are skipped too. Writing then would replace the bundled report with a partial one. A complete run
 * with failures is written: its report records them (`tests`, and the summary built by comparisonSummary).
 *
 * The report goes to a temporary file that is then renamed, so a reader (the dev server, a test reading the report)
 * never sees a half-written file.
 */
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RunnerTask } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Pass/fail of every test of the file in the run that wrote the report (the report's `tests` block). */
export interface TestsBlock {
  total: number;
  passed: number;
  failed: number;
  /** each with its describe path ("suite > test") */
  failedNames: string[];
}

/** Name (with its describe path) and final state of every test of a file: 'pass' or 'fail' when it ran. */
export function testStates(tasks: readonly RunnerTask[], path = ''): { name: string; state: string }[] {
  const out: { name: string; state: string }[] = [];
  for (const t of tasks) {
    const name = path ? `${path} > ${t.name}` : t.name;
    if (t.type === 'suite') out.push(...testStates(t.tasks, name));
    else out.push({ name, state: t.result?.state ?? t.mode });
  }
  return out;
}

export interface RunCompleteness {
  /** the file has tests and every one ran (state pass or fail) */
  complete: boolean;
  /** tests that did not run: filtered out by name, skipped, todo, or under a hook that threw */
  notRun: string[];
  tests: TestsBlock;
}

export function runCompleteness(tasks: readonly RunnerTask[]): RunCompleteness {
  const states = testStates(tasks);
  const notRun = states.filter((t) => t.state !== 'pass' && t.state !== 'fail').map((t) => t.name);
  const failedNames = states.filter((t) => t.state === 'fail').map((t) => t.name);
  return {
    complete: states.length > 0 && notRun.length === 0,
    notRun,
    tests: { total: states.length, passed: states.length - notRun.length - failedNames.length, failed: failedNames.length, failedNames },
  };
}

/** Writes `text` to `path` through a temporary file and a rename. */
export function writeFileAtomic(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, text);
    renameSync(tmp, path);
  } catch {
    rmSync(tmp, { force: true });
    writeFileSync(path, text);
  }
}

export interface ReportWrite<R extends Record<string, unknown>> {
  /** absolute path of the report */
  path: string;
  /** every task of the test file: afterAll(({}, file) => …) receives the file as its second argument */
  tasks: readonly RunnerTask[];
  /** builds the report; called only after a complete run */
  build: (tests: TestsBlock) => R;
  /** keys a complete run must have filled (sections built in describe-level hooks) */
  sections?: readonly string[];
  /** JSON text of the report (default: compact JSON) */
  stringify?: (report: R) => string;
}

/**
 * Writes the report after a complete run of its test file and returns true; after an incomplete run it leaves the
 * previous report untouched, says so on the console and returns false. Throws (and writes nothing) if a complete run
 * lacks one of `sections`.
 */
export function writeReportAfterCompleteRun<R extends Record<string, unknown>>(w: ReportWrite<R>): boolean {
  const name = relative(ROOT, w.path).replace(/\\/g, '/');
  const run = runCompleteness(w.tasks);
  if (!run.complete) {
    const why = run.tests.total === 0 ? 'the file has no tests' : `${run.notRun.length} of ${run.tests.total} tests of this file did not run`;
    console.info(`${name} not written: ${why}. Run the whole file to rewrite it.`);
    return false;
  }
  const report = w.build(run.tests);
  const missing = (w.sections ?? []).filter((k) => report[k] === undefined || report[k] === null);
  if (missing.length > 0) throw new Error(`${name} not written: every test ran, but the report has no ${missing.join(', ')} section.`);
  writeFileAtomic(w.path, w.stringify ? w.stringify(report) : JSON.stringify(report));
  return true;
}

interface StatLike {
  rows: number;
  failures: number;
}
interface SectionLike {
  quantities?: Record<string, StatLike>;
  solveErrors?: unknown[];
  pyco2sysForwardScheme?: SectionLike;
}

export interface ComparisonSummary {
  /** values compared over the sections' quantities (the supplementary forward-scheme comparison not included) */
  comparisons: number;
  /** of those, values outside tolerance */
  failures: number;
  /** rows that threw instead of being compared */
  solveErrors: number;
  /** no value outside tolerance (forward-scheme comparison included), no row that threw, no failed test */
  allWithinTolerance: boolean;
  /** the supplementary comparison with PyCO2SYS's forward-difference steps (sections' pyco2sysForwardScheme) */
  forwardScheme: { comparisons: number; failures: number };
}

/** Summary of a PyCO2SYS report over its sections (see ComparisonSummary). */
export function comparisonSummary(report: Readonly<Record<string, unknown>>, sections: readonly string[], tests: TestsBlock): ComparisonSummary {
  let comparisons = 0;
  let failures = 0;
  let solveErrors = 0;
  const forwardScheme = { comparisons: 0, failures: 0 };
  for (const key of sections) {
    const sec = report[key] as SectionLike | undefined;
    if (!sec) continue;
    for (const q of Object.values(sec.quantities ?? {})) {
      comparisons += q.rows;
      failures += q.failures;
    }
    solveErrors += sec.solveErrors?.length ?? 0;
    const fwd = sec.pyco2sysForwardScheme;
    if (!fwd) continue;
    for (const q of Object.values(fwd.quantities ?? {})) {
      forwardScheme.comparisons += q.rows;
      forwardScheme.failures += q.failures;
    }
    solveErrors += fwd.solveErrors?.length ?? 0;
  }
  return {
    comparisons,
    failures,
    solveErrors,
    allWithinTolerance: failures === 0 && forwardScheme.failures === 0 && solveErrors === 0 && tests.failed === 0,
    forwardScheme,
  };
}
