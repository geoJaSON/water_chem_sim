/**
 * Pure logic of the Validation tab (src/ui/modules/validation/logic/*, targetsRunner.ts): result summaries, filters,
 * chart data and exports; the PyCO2SYS and seacarb report summaries; the seacarb cause table; the saved-view file.
 * Node environment, no DOM.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { TargetCheck } from '../src/validation/types';
import {
  buildRows,
  checkError,
  DEFAULT_FILTERS,
  errorRatio,
  filterRows,
  headroomData,
  LOG_RATIO_FLOOR,
  resultsCsv,
  resultsJson,
  summarizeTarget,
  totals,
  type TargetMeta,
  type TargetRun,
} from '../src/ui/modules/validation/logic/results';
import {
  logRatio,
  optionCoverage,
  outcomeNote,
  PYCO2SYS_EXTRA_SECTIONS,
  PYCO2SYS_MAIN_SECTIONS,
  reportNumber,
  solveErrorText,
  summarizeReport,
  type ComparisonReport,
} from '../src/ui/modules/validation/logic/reports';
import { fixtureRowCounts, GENERAL_CAUSES, parseCausesCsv, SEACARB_REPORT_SECTIONS, summarizeCauses } from '../src/ui/modules/validation/logic/seacarb';
import { defaultState, parseScenarioFile, sanitizeState, toScenarioFile } from '../src/ui/modules/validation/logic/scenario';
import { runTargetAt, targetCount, targetMetas } from '../src/ui/modules/validation/targetsRunner';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const chk = (p: Partial<TargetCheck>): TargetCheck => ({
  quantity: 'q',
  expected: 1,
  actual: 1,
  tolerance: 0.1,
  mode: 'abs',
  pass: true,
  ...p,
});

const meta = (id: string, p: Partial<TargetMeta> = {}): TargetMeta => ({
  index: 0,
  id,
  title: `title ${id}`,
  module: 'engine',
  status: 'R',
  source: 'source',
  description: 'description',
  list: 'ENGINE_TARGETS',
  flags: [],
  ...p,
});

describe('check errors and ratios', () => {
  it('absolute and relative errors', () => {
    expect(checkError(chk({ expected: 2, actual: 2.5 }))).toBeCloseTo(0.5, 15);
    expect(checkError(chk({ expected: 2, actual: 2.5, mode: 'rel' }))).toBeCloseTo(0.25, 15);
    expect(checkError(chk({ actual: Number.NaN }))).toBe(Infinity);
  });

  it('ratio is error ÷ tolerance; exact matches are 0 even at tolerance 0', () => {
    expect(errorRatio(chk({ expected: 1, actual: 1.05, tolerance: 0.1 }))).toBeCloseTo(0.5, 12);
    expect(errorRatio(chk({ expected: 4, actual: 4, tolerance: 0 }))).toBe(0);
    expect(errorRatio(chk({ expected: 4, actual: 5, tolerance: 0 }))).toBe(Infinity);
  });
});

describe('target summaries, filters and totals', () => {
  const runOf = (index: number, checks: TargetCheck[], error: string | null = null): TargetRun => ({ index, id: `T${index}`, checks, error, elapsedMs: 1 });
  const metas = [
    meta('A', { index: 0 }),
    meta('B', { index: 1, status: 'X', module: 'box' }),
    meta('C', { index: 2, module: 'reef', list: 'REEF_TARGETS' }),
    meta('D', { index: 3, flags: ['KF not stated'] }),
    meta('E', { index: 4 }),
  ];
  const runs = [
    runOf(0, [chk({}), chk({ quantity: 'worst', expected: 1, actual: 1.08, tolerance: 0.1 })]),
    runOf(1, [chk({ pass: false, expected: 280, actual: 285, tolerance: 5 + 1e-3 }), chk({})]),
    runOf(2, [chk({ pass: false, actual: 2, quantity: 'bad' })]),
    runOf(3, [], 'boom'),
    undefined,
  ];
  const rows = buildRows(metas, runs);

  it('classifies outcomes: R/P failures are "outside", X failures "diagnostic"', () => {
    expect(rows.map((r) => r.outcome)).toEqual(['pass', 'diagnostic', 'outside', 'error', 'notRun']);
    expect(rows[0].worstQuantity).toBe('worst');
    expect(rows[0].worstRatio).toBeCloseTo(0.8, 12);
    expect(summarizeTarget(metas[4]).worstRatio).toBeNaN();
  });

  it('counts R/P failures separately from diagnostics', () => {
    expect(totals(rows)).toEqual({ targets: 5, run: 4, checks: 5, passed: 3, outside: 1, diagnostic: 1, errors: 1 });
  });

  it('filters by module, status, outcome and words of the text', () => {
    expect(filterRows(rows, { ...DEFAULT_FILTERS, module: 'reef' }).map((r) => r.meta.id)).toEqual(['C']);
    expect(filterRows(rows, { ...DEFAULT_FILTERS, status: 'X' }).map((r) => r.meta.id)).toEqual(['B']);
    expect(filterRows(rows, { ...DEFAULT_FILTERS, outcome: 'problem' }).map((r) => r.meta.id)).toEqual(['B', 'C', 'D']);
    expect(filterRows(rows, { ...DEFAULT_FILTERS, outcome: 'notRun' }).map((r) => r.meta.id)).toEqual(['E']);
    expect(filterRows(rows, { ...DEFAULT_FILTERS, query: 'kf STATED' }).map((r) => r.meta.id)).toEqual(['D']);
  });

  it('chart data: log10 of the worst ratio, exact matches at the floor, outcome in the label', () => {
    const exact = buildRows([meta('Z')], [runOf(0, [chk({})])]);
    expect(headroomData(exact)[0].value).toBe(LOG_RATIO_FLOOR);
    const d = headroomData(rows);
    expect(d.map((x) => x.id)).toEqual(['A', 'B', 'C']);
    expect(d[0].value).toBeCloseTo(Math.log10(0.8), 12);
    expect(d[1].label).toBe('B (diagnostic)');
    expect(d[2].label).toBe('C (outside)');
  });

  it('CSV has one row per check (and per errored target) at full precision', () => {
    const csv = resultsCsv(rows);
    expect(csv.length).toBe(1 + 2 + 2 + 1 + 1);
    expect(csv[0]).toContain('error_over_tolerance');
    const worst = csv.find((r) => r[5] === 'worst')!;
    expect(worst[7]).toBe(1.08);
    expect(csv.some((r) => String(r[5]).startsWith('ERROR: boom'))).toBe(true);
  });

  it('JSON export lists only run targets with their checks', () => {
    const j = resultsJson(rows, { generatedAt: 'now', mode: 'worker', elapsedMs: 5 });
    expect(j.targets.map((t) => t.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(j.summary.outside).toBe(1);
  });
});

describe('the targets the tab runs', () => {
  const metas = targetMetas();

  it('lists ENGINE_TARGETS then REEF_TARGETS with unique ids, sources and flags for the engine targets', () => {
    expect(metas.length).toBe(targetCount());
    expect(new Set(metas.map((m) => m.id)).size).toBe(metas.length);
    expect(metas.every((m) => m.source.length > 0)).toBe(true);
    const e1 = metas.find((m) => m.id === 'E1')!;
    expect(e1.list).toBe('ENGINE_TARGETS');
    expect(e1.constants).toMatch(/Tomasetti/);
    expect(e1.flags.join(' ')).toMatch(/KF not stated/);
    const firstReef = metas.findIndex((m) => m.list === 'REEF_TARGETS');
    if (firstReef >= 0) expect(metas.slice(firstReef).every((m) => m.list === 'REEF_TARGETS')).toBe(true);
  });

  it('runs a target into a plain, cloneable result (as posted by the worker)', () => {
    const i = metas.findIndex((m) => m.id === 'E2');
    const r = runTargetAt(i);
    expect(r.error).toBeNull();
    expect(r.checks.length).toBeGreaterThan(0);
    expect(structuredClone(r)).toEqual(r);
    expect(runTargetAt(10_000).error).toMatch(/No target/);
  });
});

describe('PyCO2SYS report summaries', () => {
  const main = JSON.parse(readFileSync(resolve(ROOT, 'validation/report_pyco2sys.json'), 'utf8')) as ComparisonReport;
  const extra = JSON.parse(readFileSync(resolve(ROOT, 'validation/fixtures/pyco2sys_extra_report.json'), 'utf8')) as ComparisonReport;

  it('groups every quantity of the main report by kind and keeps the totals', () => {
    const s = summarizeReport(main, PYCO2SYS_MAIN_SECTIONS);
    expect(s.comparisons).toBe(main.summary!.comparisons);
    const nonForward = s.groups.filter((g) => !g.section.endsWith('.forward'));
    expect(nonForward.reduce((a, g) => a + g.comparisons, 0)).toBe(main.summary!.comparisons);
    expect(new Set(nonForward.map((g) => g.kind))).toEqual(new Set(['constant', 'pH', 'state', 'buffer', 'uncertainty']));
    expect(s.groups.some((g) => g.section === 'uncertainty.forward' && g.kind === 'scheme')).toBe(true);
    if (main.summary!.failures === 0) expect(nonForward.every((g) => g.ratio <= 1)).toBe(true);
    expect(optionCoverage(main.systems, 'k1k2').length).toBeGreaterThan(10);
  });

  it('summarises the extra report (overrides, output-condition uncertainty, barometric pressure)', () => {
    const s = summarizeReport(extra, PYCO2SYS_EXTRA_SECTIONS);
    expect(s.comparisons).toBe(extra.summary!.comparisons);
    expect(s.sectionRows.map((r) => r.rows)).toEqual([600, 160, 240]);
    expect(s.groups.find((g) => g.section === 'atmosphere' && g.kind === 'constant')?.quantities).toBe(5);
    // rows passing only through the documented allowance are reported apart and do not inflate the group maximum
    if (extra.summary!.failures === 0) expect(s.groups.every((g) => g.ratio <= 1)).toBe(true);
    const unc = s.groups.find((g) => g.section === 'uncertainty' && g.kind === 'uncertainty')!;
    expect(unc.allowanceMax).toBeGreaterThanOrEqual(0);
    if (unc.withinAllowance > 0) expect(unc.allowanceMax).toBeGreaterThan(0);
  });

  it('PyCO2SYS groups carry no seacarb fields: no stock comparison, tolerance stated as a number', () => {
    const s = summarizeReport(main, [['systems', 'Systems']]);
    expect(s.groups.length).toBeGreaterThan(0);
    expect(s.groups.every((g) => g.stock === null && g.toleranceText === null)).toBe(true);
  });

  it.each([
    ['main', 'validation/report_pyco2sys.json', PYCO2SYS_MAIN_SECTIONS],
    ['extra', 'validation/fixtures/pyco2sys_extra_report.json', PYCO2SYS_EXTRA_SECTIONS],
  ] as const)('the bundled %s report is complete: the sections the view lists, every test of the file passed, no row threw', (_name, path, sections) => {
    const report = JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as ComparisonReport;
    const keys = Object.entries(report)
      .filter(([, v]) => typeof v === 'object' && v !== null && 'quantities' in v)
      .map(([k]) => k);
    expect(new Set(keys)).toEqual(new Set(sections.map(([k]) => k)));
    const s = summarizeReport(report, sections);
    expect(s.missingSections).toEqual([]);
    const t = report.tests!;
    expect(t.total).toBeGreaterThan(0);
    expect(t.passed + t.failed).toBe(t.total);
    expect(t.failedNames.length).toBe(t.failed);
    expect(t.failed).toBe(0);
    expect(report.summary!.solveErrors).toBe(0);
    expect(s.sectionRows.every((r) => r.solveErrors === 0)).toBe(true);
    // the writer's verdict: no value outside tolerance (forward steps included), no row that threw, no failed test
    const fwdFailures = report.summary!.forwardScheme!.failures;
    expect(report.summary!.allWithinTolerance).toBe(report.summary!.failures === 0 && fwdFailures === 0 && report.summary!.solveErrors === 0 && t.failed === 0);
    expect(s.allWithinTolerance).toBe(report.summary!.allWithinTolerance);
    if (s.allWithinTolerance) expect(outcomeNote(s)).toBe('all within tolerance');
  });

  it('flags the partial report a run filtered by test name used to write (V1: 65 values, "all within tolerance")', () => {
    // what the old writer saved after `npx vitest run tests/engine.pyco2sys.test.ts -t "spot checks"`
    const partial: ComparisonReport = {
      generatedBy: main.generatedBy,
      generatedAt: main.generatedAt,
      reference: main.reference,
      tolerances: main.tolerances,
      summary: { comparisons: 65, failures: 0, allWithinTolerance: true },
      spotChecks: main.spotChecks,
    };
    const s = summarizeReport(partial, PYCO2SYS_MAIN_SECTIONS);
    expect(s.comparisons).toBe(65);
    expect(s.groups.reduce((a, g) => a + g.comparisons, 0)).toBe(65);
    expect(s.missingSections.map((m) => m.section)).toEqual(['constants', 'systems', 'uncertainty']);
    expect(s.missingSections.map((m) => m.label)).toEqual(['Constants grid', 'Solved systems', 'Uncertainty propagation']);
    expect(s.sectionRows.map((r) => r.section)).toEqual(['spotChecks']);
    expect(s.tests).toBeNull();
    expect(s.allWithinTolerance).toBe(false);
    expect(outcomeNote(s)).toBe('partial report');
    // with its sections present the same report would pass the check, so the missing sections are what flags it
    expect(summarizeReport(partial, [['spotChecks', 'Spot checks']]).missingSections).toEqual([]);
  });

  it('a row that threw is counted, shown with its message and never "all within tolerance", even if the report says so', () => {
    const quantities = { pH: { kind: 'pH', tolerance: 1e-8, measure: 'absolute', rows: 3, maxAbs: 1e-14, maxRel: 1e-15, worst: null, failures: 0 } };
    const tests = { total: 2, passed: 2, failed: 0, failedNames: [] };
    const err = { row: 2, context: 'lueker2000/total TA+DIC T=25', message: 'pH solver did not converge' };
    // the old writers' summary: allWithinTolerance from failures alone, no solve-error count
    const report = {
      summary: { comparisons: 3, failures: 0, allWithinTolerance: true },
      tests,
      sec: { fixtureRows: 4, quantities, solveErrors: [err] },
      other: { fixtureRows: 1, quantities, solveErrors: [] },
    } as unknown as ComparisonReport;
    const s = summarizeReport(report, [
      ['sec', 'Section'],
      ['other', 'Other'],
    ]);
    expect(s.solveErrors).toBe(1);
    expect(s.sectionRows.map((r) => r.solveErrors)).toEqual([1, 0]);
    expect(s.sectionRows[0].solveErrorExamples).toEqual(['row 2: pH solver did not converge (lueker2000/total TA+DIC T=25)']);
    expect(s.allWithinTolerance).toBe(false);
    expect(outcomeNote(s)).toBe('1 row not evaluated');
    // the report's own count is used when it has one (seacarb's errors are strings)
    const seacarbStyle = { ...report, summary: { comparisons: 3, failures: 0, allWithinTolerance: false, solveErrors: 2 } } as ComparisonReport;
    expect(summarizeReport(seacarbStyle, [['sec', 'Section']]).solveErrors).toBe(2);
    expect(solveErrorText('systems id 3: no root')).toBe('systems id 3: no root');
    expect(solveErrorText({ message: 'boom' })).toBe('boom');
    expect(solveErrorText(42)).toBe('42');
  });

  it('a failed test or unrecorded test results prevent "all within tolerance"', () => {
    const quantities = { pH: { kind: 'pH', tolerance: 1e-8, measure: 'absolute', rows: 3, maxAbs: 0, maxRel: 0, worst: null, failures: 0 } };
    const base = { summary: { comparisons: 3, failures: 0, allWithinTolerance: true, solveErrors: 0 }, sec: { fixtureRows: 3, quantities, solveErrors: [] } };
    const ok = summarizeReport({ ...base, tests: { total: 3, passed: 3, failed: 0, failedNames: [] } } as unknown as ComparisonReport, [['sec', 'S']]);
    expect(ok.allWithinTolerance).toBe(true);
    expect(outcomeNote(ok)).toBe('all within tolerance');
    const failed = summarizeReport({ ...base, tests: { total: 3, passed: 2, failed: 1, failedNames: ['S > compares every column'] } } as unknown as ComparisonReport, [['sec', 'S']]);
    expect(failed.tests!.failedNames).toEqual(['S > compares every column']);
    expect(failed.allWithinTolerance).toBe(false);
    expect(outcomeNote(failed)).toBe('1 test failed');
    const unrecorded = summarizeReport(base as unknown as ComparisonReport, [['sec', 'S']]);
    expect(unrecorded.tests).toBeNull();
    expect(unrecorded.allWithinTolerance).toBe(false);
    expect(outcomeNote(unrecorded)).toBe('test results not recorded');
    const malformed = summarizeReport({ ...base, tests: { total: 'all' } } as unknown as ComparisonReport, [['sec', 'S']]);
    expect(malformed.tests).toBeNull();
  });

  it('logRatio clamps and draws exact matches at the floor', () => {
    expect(logRatio(0)).toBe(-16);
    expect(logRatio(1e-30)).toBe(-16);
    expect(logRatio(1e5)).toBe(3);
    expect(logRatio(0.01)).toBeCloseTo(-2, 12);
    expect(logRatio(Number.NaN)).toBeNaN();
  });
});

describe('seacarb report summary (validation/report_seacarb.json, written by tests/engine.seacarb.test.ts)', () => {
  const report = JSON.parse(readFileSync(resolve(ROOT, 'validation/report_seacarb.json'), 'utf8')) as ComparisonReport;
  const s = summarizeReport(report, SEACARB_REPORT_SECTIONS);

  it('has exactly the sections the seacarb view lists, and every comparison is in a group', () => {
    const keys = Object.entries(report)
      .filter(([, v]) => typeof v === 'object' && v !== null && 'quantities' in v)
      .map(([k]) => k);
    expect(new Set(keys)).toEqual(new Set(SEACARB_REPORT_SECTIONS.map(([k]) => k)));
    expect(s.comparisons).toBe(report.summary!.comparisons);
    expect(s.groups.reduce((a, g) => a + g.comparisons, 0)).toBe(report.summary!.comparisons);
    expect(s.sectionRows.every((r) => (r.rows ?? 0) > 0)).toBe(true);
    expect(new Set(s.groups.map((g) => g.kind))).toEqual(new Set(['constant', 'pH', 'state', 'buffer', 'uncertainty', 'conversion']));
  });

  it('records the test results and the comparison with stock seacarb', () => {
    const t = report.tests!;
    expect(t.total).toBeGreaterThan(0);
    expect(t.passed + t.failed).toBe(t.total);
    expect(t.failedNames.length).toBe(t.failed);
    expect(s.missingSections).toEqual([]);
    expect(report.summary!.allWithinTolerance).toBe(report.summary!.failures === 0 && report.summary!.solveErrors === 0 && t.failed === 0);
    expect(s.groups.every((g) => g.stock !== null)).toBe(true);
    if (report.summary!.failures === 0) {
      expect(s.groups.every((g) => g.ratio <= 1 && g.failures === 0)).toBe(true);
      expect(s.groups.every((g) => g.stock!.unexplainedRatio <= 1 && g.stock!.failures === 0)).toBe(true);
    }
    // the documented causes reach stock seacarb's free-scale m10 rows: the stock difference is far above round-off,
    // the difference from harmonized seacarb is not
    const pH = s.groups.find((g) => g.section === 'systems' && g.kind === 'pH')!;
    expect(pH.stock!.maxError).toBeGreaterThan(1e-3);
    expect(pH.stock!.causeMax).toBeGreaterThan(1e-3);
    if (report.summary!.failures === 0) expect(pH.maxError).toBeLessThanOrEqual(pH.tolerance);
  });

  it('errors() is measured as a fraction of the total uncertainty with its per-row tolerance in words', () => {
    const unc = s.groups.find((g) => g.kind === 'uncertainty')!;
    expect(unc.measure).toBe('of total');
    expect(unc.toleranceText).toMatch(/total/);
    expect(s.groups.find((g) => g.kind === 'state')!.kindLabel).toBe(report.kindLabels!.state);
  });

  it('reads non-finite report numbers (written as strings) as unbounded errors, never as 0', () => {
    expect(reportNumber('Infinity')).toBe(Infinity);
    expect(reportNumber(null)).toBe(Infinity);
    expect(reportNumber(1e-12)).toBe(1e-12);
    expect(reportNumber('NaN')).toBeNaN();
    const synthetic = {
      summary: { comparisons: 2, failures: 1, allWithinTolerance: false },
      sec: {
        fixtureRows: 2,
        quantities: {
          pH: {
            kind: 'pH',
            tolerance: 1e-12,
            measure: 'absolute',
            rows: 2,
            maxAbs: 'Infinity',
            maxRel: 'Infinity',
            maxError: 'Infinity',
            maxRatio: 'Infinity',
            worst: null,
            failures: 1,
            stock: { maxError: 'Infinity', worstContext: 'id 1', causeMax: 0.01, unexplainedRatio: 'Infinity', failures: 1 },
          },
        },
      },
    } as unknown as ComparisonReport;
    const g = summarizeReport(synthetic, [['sec', 'Section']]).groups[0];
    expect(g.maxError).toBe(Infinity);
    expect(g.ratio).toBe(Infinity);
    expect(g.stock!.unexplainedRatio).toBe(Infinity);
    expect(g.stock!.failures).toBe(1);
  });
});

describe('seacarb cause table', () => {
  const text = readFileSync(resolve(ROOT, 'validation/fixtures/seacarb_causes.csv'), 'utf8');
  const { meta: m, rows } = parseCausesCsv(text);
  const causes = summarizeCauses(rows);

  it('reads the fixture with its metadata lines', () => {
    expect(rows.length).toBeGreaterThan(1000);
    expect(m.some((l) => l.includes('seacarb 3.4.3'))).toBe(true);
    expect(fixtureRowCounts(rows).systems).toBeGreaterThan(1000);
  });

  it('summarises every documented cause, general causes included', () => {
    const ids = causes.map((c) => c.cause);
    for (const g of GENERAL_CAUSES) expect(ids).toContain(g);
    expect(ids).toContain('m10_w14_scale_fits');
    expect(causes.every((c) => c.description.length > 10)).toBe(true);
  });

  it("calcium: seacarb's Ω is higher by exactly 1 − 40.078/40.087 (Ca atomic weight)", () => {
    const ca = causes.find((c) => c.cause === 'total_calcium')!;
    expect(ca.carbonate).not.toBeNull();
    expect(ca.carbonate!.value).toBeCloseTo(1 - 40.078 / 40.087, 8);
    expect(ca.pH).toBeNull(); // calcium does not enter the alkalinity equation
  });

  it('rejects a file without the expected columns', () => {
    expect(() => parseCausesCsv('# meta\na,b\n1,2\n')).toThrow(/missing column/);
  });
});

describe('saved view (scenario file) and storage', () => {
  it('sanitises unknown values back to defaults with warnings', () => {
    const w: string[] = [];
    const s = sanitizeState({ view: 'nope', filters: { module: 'reef', status: 'Q', outcome: 'problem', query: 42 }, introOpen: false }, w);
    expect(s.view).toBe('targets');
    expect(s.filters).toEqual({ module: 'reef', status: 'all', outcome: 'problem', query: '' });
    expect(s.introOpen).toBe(false);
    expect(w.length).toBe(2);
    expect(sanitizeState(null)).toEqual(defaultState());
  });

  it('round-trips through the JSON file and rejects other modules', () => {
    const st = { ...defaultState(), view: 'seacarb' as const, filters: { ...DEFAULT_FILTERS, status: 'X' as const, query: 'Zeebe' } };
    const parsed = parseScenarioFile(JSON.stringify(toScenarioFile(st, '2026-12-02T00:00:00Z')));
    expect(parsed.ok && parsed.state).toEqual(st);
    expect(parseScenarioFile(JSON.stringify({ module: 'processLab', version: 1 })).ok).toBe(false);
    expect(parseScenarioFile('{not json').ok).toBe(false);
  });
});
