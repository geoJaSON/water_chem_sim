/**
 * How the reports the Validation tab reads are written (tests/helpers/validationReport.ts): a report replaces the
 * previous one only after a complete run of its test file, records the pass/fail state of every test of that run, and
 * its summary says "all within tolerance" only when no value is outside tolerance, no row threw and no test failed.
 * The runs are simulated with task trees shaped like the ones vitest passes to a file-level afterAll: a run filtered by
 * test name leaves the other tests in state 'skip' (their describe-level beforeAll, which fills a report section, does
 * not run), and so does a describe-level beforeAll that throws. Reports go to a temporary directory.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi, type RunnerTask } from 'vitest';
import { comparisonSummary, runCompleteness, testStates, writeFileAtomic, writeReportAfterCompleteRun, type TestsBlock } from './helpers/validationReport';

type State = 'pass' | 'fail' | 'skip' | 'todo';

/** A test as vitest reports it in a file-level afterAll (only the fields the helper reads). */
function testTask(name: string, state: State): RunnerTask {
  const ran = state === 'pass' || state === 'fail';
  return { type: 'test', name, mode: ran ? 'run' : state, result: ran || state === 'skip' ? { state } : undefined } as unknown as RunnerTask;
}
function suiteTask(name: string, tasks: RunnerTask[]): RunnerTask {
  return { type: 'suite', name, mode: 'run', tasks } as unknown as RunnerTask;
}

/** The test tree of tests/engine.pyco2sys.test.ts (30 tests in four describe blocks), each block in the given state. */
const CONSTANT_COLUMNS = [
  'k_CO2', 'k_carbonic_1', 'k_carbonic_2', 'k_borate', 'k_water', 'k_bisulfate', 'k_fluoride', 'k_phosphoric_1', 'k_phosphoric_2',
  'k_phosphoric_3', 'k_silicate', 'k_ammonia', 'k_sulfide', 'k_calcite', 'k_aragonite', 'fugacity_factor', 'vp_factor', 'fH',
  'total_borate', 'total_fluoride', 'total_sulfate', 'total_calcium',
];
function pyco2sysRun(state: { constants: State; systems: State; uncertainty: State; spotChecks: State }, failing?: string): RunnerTask[] {
  const t = (name: string, s: State) => testTask(name, name === failing ? 'fail' : s);
  return [
    suiteTask('PyCO2SYS constants fixture', [
      t('evaluates every row without error', state.constants),
      ...CONSTANT_COLUMNS.map((c) => t(`${c} matches PyCO2SYS (rel ≤ 1e-10)`, state.constants)),
    ]),
    suiteTask('PyCO2SYS systems fixture', [
      t('solves every row without error', state.systems),
      t('compares every state, buffer and constant column at input and output conditions', state.systems),
      t('matches PyCO2SYS within tolerance for every quantity', state.systems),
    ]),
    suiteTask('PyCO2SYS uncertainty fixture', [
      t('propagates every row without error', state.uncertainty),
      t('matches PyCO2SYS values, totals and every component', state.uncertainty),
      t("reproduces PyCO2SYS's numbers when using its forward-difference scheme", state.uncertainty),
    ]),
    suiteTask('PyCO2SYS spot checks: salt-total overrides and freshwater at pressure', [
      t('match PyCO2SYS within the ARCHITECTURE tolerances', state.spotChecks),
    ]),
  ];
}
const ALL_PASS = { constants: 'pass', systems: 'pass', uncertainty: 'pass', spotChecks: 'pass' } as const;
const SECTIONS = ['constants', 'systems', 'uncertainty', 'spotChecks'] as const;

const quantity = (rows: number, failures = 0) => ({ rows, failures });
const section = (rows: number, extra: Record<string, unknown> = {}) => ({ quantities: { a: quantity(rows), b: quantity(1) }, solveErrors: [], ...extra });
const okTests: TestsBlock = { total: 30, passed: 30, failed: 0, failedNames: [] };

describe('which runs replace a report', () => {
  let dir: string;
  let path: string;
  const ORIGINAL = '{"summary":{"comparisons":451085,"failures":0,"allWithinTolerance":true}}';
  const fullReport = () => ({ constants: section(10), systems: section(20), uncertainty: section(30), spotChecks: section(65) });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'validation-report-'));
    path = join(dir, 'report_pyco2sys.json');
    writeFileSync(path, ORIGINAL);
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('names every test with its describe path and reads its final state', () => {
    const states = testStates(pyco2sysRun({ ...ALL_PASS, constants: 'skip' }));
    expect(states.length).toBe(30);
    expect(states[0]).toEqual({ name: 'PyCO2SYS constants fixture > evaluates every row without error', state: 'skip' });
    expect(states.at(-1)).toEqual({ name: 'PyCO2SYS spot checks: salt-total overrides and freshwater at pressure > match PyCO2SYS within the ARCHITECTURE tolerances', state: 'pass' });
  });

  it('a run filtered by test name (vitest -t "spot checks": 1 test ran, 29 skipped) leaves the report byte-identical (V1)', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    // what the file-level afterAll would build in that run: only the spot-check section, 65 values, no failure
    const build = vi.fn(() => ({ summary: { comparisons: 65, failures: 0, allWithinTolerance: true }, spotChecks: section(65) }));
    const run = pyco2sysRun({ constants: 'skip', systems: 'skip', uncertainty: 'skip', spotChecks: 'pass' });
    expect(runCompleteness(run).complete).toBe(false);
    expect(runCompleteness(run).notRun.length).toBe(29);
    expect(writeReportAfterCompleteRun({ path, tasks: run, build, sections: SECTIONS })).toBe(false);
    expect(build).not.toHaveBeenCalled();
    expect(readFileSync(path, 'utf8')).toBe(ORIGINAL);
    expect(readdirSync(dir)).toEqual(['report_pyco2sys.json']); // no temporary file left behind
    expect(info).toHaveBeenCalledTimes(1);
    expect(String(info.mock.calls[0][0])).toMatch(/report_pyco2sys\.json not written: 29 of 30 tests of this file did not run/);
  });

  it('a describe-level beforeAll that threw skips its tests: nothing is written', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const build = vi.fn(fullReport);
    const run = pyco2sysRun({ ...ALL_PASS, uncertainty: 'skip' });
    expect(writeReportAfterCompleteRun({ path, tasks: run, build, sections: SECTIONS })).toBe(false);
    expect(build).not.toHaveBeenCalled();
    expect(readFileSync(path, 'utf8')).toBe(ORIGINAL);
  });

  it('todo tests and a file without tests count as incomplete', () => {
    expect(runCompleteness([suiteTask('s', [testTask('a', 'pass'), testTask('b', 'todo')])]).complete).toBe(false);
    expect(runCompleteness([]).complete).toBe(false);
    expect(runCompleteness([suiteTask('s', [])]).complete).toBe(false);
  });

  it('a complete run replaces the report and records the test results', () => {
    const run = pyco2sysRun(ALL_PASS);
    expect(writeReportAfterCompleteRun({ path, tasks: run, sections: SECTIONS, build: (tests) => ({ tests, ...fullReport() }) })).toBe(true);
    const written = JSON.parse(readFileSync(path, 'utf8')) as { tests: TestsBlock; spotChecks: unknown };
    expect(written.tests).toEqual(okTests);
    expect(written.spotChecks).toEqual(section(65));
    expect(readdirSync(dir)).toEqual(['report_pyco2sys.json']);
  });

  it('a complete run with a failing test is written, with the failure recorded', () => {
    const failing = 'matches PyCO2SYS within tolerance for every quantity';
    const run = pyco2sysRun(ALL_PASS, failing);
    expect(writeReportAfterCompleteRun({ path, tasks: run, sections: SECTIONS, build: (tests) => ({ tests, ...fullReport() }), stringify: (r) => JSON.stringify(r, null, 2) })).toBe(true);
    const text = readFileSync(path, 'utf8');
    expect(text).toContain('\n  "tests": {'); // the writer's own formatting
    expect((JSON.parse(text) as { tests: TestsBlock }).tests).toEqual({
      total: 30,
      passed: 29,
      failed: 1,
      failedNames: [`PyCO2SYS systems fixture > ${failing}`],
    });
  });

  it('a complete run whose report lacks a section throws and writes nothing', () => {
    const { constants: _dropped, ...partial } = fullReport();
    expect(() => writeReportAfterCompleteRun({ path, tasks: pyco2sysRun(ALL_PASS), sections: SECTIONS, build: () => partial })).toThrow(/no constants section/);
    expect(readFileSync(path, 'utf8')).toBe(ORIGINAL);
  });

  it('writes atomically into a new directory, leaving no temporary file', () => {
    const nested = join(dir, 'a', 'b', 'r.json');
    writeFileAtomic(nested, '{"x":1}');
    expect(readFileSync(nested, 'utf8')).toBe('{"x":1}');
    expect(readdirSync(join(dir, 'a', 'b'))).toEqual(['r.json']);
    expect(existsSync(`${nested}.${process.pid}.tmp`)).toBe(false);
  });
});

describe('the summary a PyCO2SYS report records', () => {
  const report = {
    constants: section(100),
    uncertainty: section(50, { pyco2sysForwardScheme: { quantities: { a: quantity(40), b: quantity(2) }, solveErrors: [] } }),
    notListed: section(1000),
  };

  it('counts the listed sections, with the forward-step comparison apart', () => {
    expect(comparisonSummary(report, ['constants', 'uncertainty'], okTests)).toEqual({
      comparisons: 152,
      failures: 0,
      solveErrors: 0,
      allWithinTolerance: true,
      forwardScheme: { comparisons: 42, failures: 0 },
    });
  });

  it('a row that threw makes allWithinTolerance false although no value is outside tolerance', () => {
    const withError = { ...report, constants: section(100, { solveErrors: [{ row: 7, context: 'lueker2000 T=25', message: 'no convergence' }] }) };
    const s = comparisonSummary(withError, ['constants', 'uncertainty'], okTests);
    expect(s.failures).toBe(0);
    expect(s.solveErrors).toBe(1);
    expect(s.allWithinTolerance).toBe(false);
  });

  it('a failed test, a value outside tolerance or a forward-step failure makes it false', () => {
    expect(comparisonSummary(report, ['constants'], { total: 30, passed: 29, failed: 1, failedNames: ['x > y'] }).allWithinTolerance).toBe(false);
    const outside = { ...report, constants: { quantities: { a: quantity(100, 1) }, solveErrors: [] } };
    expect(comparisonSummary(outside, ['constants'], okTests)).toMatchObject({ failures: 1, allWithinTolerance: false });
    const fwdOutside = { ...report, uncertainty: section(50, { pyco2sysForwardScheme: { quantities: { a: quantity(40, 3) }, solveErrors: [] } }) };
    expect(comparisonSummary(fwdOutside, ['uncertainty'], okTests)).toMatchObject({ failures: 0, forwardScheme: { comparisons: 40, failures: 3 }, allWithinTolerance: false });
  });
});
