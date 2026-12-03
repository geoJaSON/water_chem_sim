/**
 * Validation tab, render smoke test (node, no DOM: react-dom/server). The seacarb view before its files load, and
 * the report blocks with the real reports loaded (validation/report_seacarb.json from tests/engine.seacarb.test.ts and
 * validation/report_pyco2sys.json), so that render-time errors (undefined lookups, NaN or Infinity leaking into the
 * page, missing labels) are caught without a browser. Also the warnings of a report block: a partial report (a listed
 * section missing), rows that could not be evaluated, and failed tests.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PYCO2SYS_EXTRA_SECTIONS, PYCO2SYS_MAIN_SECTIONS, type ComparisonReport } from '../src/ui/modules/validation/logic/reports';
import { SEACARB_REPORT_SECTIONS, SEACARB_TESTS_NOTE } from '../src/ui/modules/validation/logic/seacarb';
import { ReportBlock } from '../src/ui/modules/validation/Pyco2sysView';
import { SeacarbView, StockTable } from '../src/ui/modules/validation/SeacarbView';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readReport = (path: string) => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as ComparisonReport;

/** Visible text of server-rendered HTML (React's text separators and tags removed, common entities decoded). */
const text = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/\s+/g, ' ');

describe('seacarb view', () => {
  it('renders before the report and the cause table have loaded, keeping the static description', () => {
    const t = text(renderToString(h(SeacarbView)));
    expect(t).toContain('What tests/engine.seacarb.test.ts asserts');
    expect(t).toContain('Engine = harmonized seacarb');
    expect(t).toContain('validation/report_seacarb.json');
    expect(t).toContain('Loading last run of tests/engine.seacarb.test.ts');
    expect(t).not.toContain('writes no report');
  });

  it('renders the last-run report: every section, the test results and the stock-seacarb table', () => {
    const report = readReport('validation/report_seacarb.json');
    // as SeacarbView renders it
    const html = renderToString(
      h(ReportBlock, {
        title: 'Last run of tests/engine.seacarb.test.ts',
        loaded: { status: 'ok', data: report },
        sections: SEACARB_REPORT_SECTIONS,
        testsNote: SEACARB_TESTS_NOTE,
        children: (_r, s) => h(StockTable, { summary: s }),
      }),
    );
    const t = text(html);
    for (const [, label] of SEACARB_REPORT_SECTIONS) expect(t).toContain(label);
    expect(t).toContain('Engine vs stock seacarb (assertion 2)');
    expect(t).toContain('of total u');
    expect(t).toContain(report.summary!.comparisons.toLocaleString());
    if (report.tests!.failed === 0) {
      expect(t).toContain(`All ${report.tests!.total} tests of the file passed in that run, including the attribution, no-patching`);
      expect(t.split('tests of the file passed').length).toBe(2); // shown once
    }
    expect(t).not.toContain('Partial report');
    expect(t).not.toMatch(/\bNaN\b|\bundefined\b|Infinity|n\/a/);
  });

  it('renders the PyCO2SYS report block unchanged by the seacarb additions', () => {
    const report = readReport('validation/report_pyco2sys.json');
    const t = text(
      renderToString(
        h(ReportBlock, {
          title: 'Main comparison',
          loaded: { status: 'ok', data: report },
          sections: [
            ['constants', 'Constants grid'],
            ['systems', 'Solved systems'],
          ],
        }),
      ),
    );
    expect(t).toContain('Constants grid');
    expect(t).toContain('1e−10 rel.'); // formatSci writes the Unicode minus
    expect(t).not.toMatch(/\bNaN\b|\bundefined\b|Engine vs stock/);
  });
});

describe('PyCO2SYS report blocks: complete, partial, solve errors, failed tests', () => {
  const block = (report: ComparisonReport, sections: readonly [string, string][]) =>
    text(renderToString(h(ReportBlock, { title: 'Main comparison (tests/engine.pyco2sys.test.ts)', loaded: { status: 'ok', data: report }, sections })));

  it.each([
    ['validation/report_pyco2sys.json', PYCO2SYS_MAIN_SECTIONS],
    ['validation/fixtures/pyco2sys_extra_report.json', PYCO2SYS_EXTRA_SECTIONS],
  ] as const)('%s renders complete, with the test results of its run', (path, sections) => {
    const report = readReport(path);
    const t = block(report, sections);
    expect(t).not.toContain('Partial report');
    expect(t).not.toContain('could not be evaluated');
    expect(t).toContain(report.summary!.comparisons.toLocaleString());
    for (const [, label] of sections) expect(t).toContain(label);
    if (report.summary!.allWithinTolerance) expect(t).toContain('all within tolerance');
    if (report.tests!.failed === 0) expect(t).toContain(`All ${report.tests!.total} tests of the file passed in that run.`);
    expect(t).not.toMatch(/\bNaN\b|\bundefined\b|Engine vs stock|missing/);
  });

  it('a partial report (the old writer after `-t "spot checks"`) shows a warning, not "all within tolerance" (V1)', () => {
    const main = readReport('validation/report_pyco2sys.json');
    const partial: ComparisonReport = {
      generatedBy: 'tests/engine.pyco2sys.test.ts',
      generatedAt: main.generatedAt,
      reference: main.reference,
      tolerances: main.tolerances,
      summary: { comparisons: 65, failures: 0, allWithinTolerance: true },
      spotChecks: main.spotChecks,
    };
    const t = block(partial, PYCO2SYS_MAIN_SECTIONS);
    expect(t).toContain('Partial report: 3 of 4 sections missing');
    expect(t).toContain('no data for these sections: Constants grid; Solved systems; Uncertainty propagation');
    expect(t).toContain('npx vitest run tests/engine.pyco2sys.test.ts');
    expect(t).toContain('Constants grid: missing · Solved systems: missing · Uncertainty propagation: missing · Spot checks (salt totals, freshwater): 5');
    expect(t).toContain('partial report');
    expect(t).toContain('The report does not list the test results');
    expect(t).not.toContain('all within tolerance');
  });

  it('shows rows that could not be evaluated and failed tests', () => {
    const quantities = { pH: { kind: 'pH', tolerance: 1e-8, measure: 'absolute', rows: 3, maxAbs: 1e-14, maxRel: 1e-15, worst: null, failures: 0 } };
    const err = (row: number) => ({ row, context: `Patm=0.7000 row ${row}`, message: 'pH solver did not converge' });
    const report = {
      generatedBy: 'tests/engine.pyco2sys_extra.test.ts',
      summary: { comparisons: 3, failures: 0, allWithinTolerance: false, solveErrors: 5 },
      tests: { total: 11, passed: 10, failed: 1, failedNames: ['PyCO2SYS extra: barometric pressure > evaluates every row without error'] },
      totals: { fixtureRows: 600, quantities, solveErrors: [] },
      uncertainty: { fixtureRows: 160, quantities, solveErrors: [] },
      atmosphere: { fixtureRows: 240, quantities, solveErrors: [12, 13, 14, 15, 16].map(err) },
    } as unknown as ComparisonReport;
    const t = block(report, PYCO2SYS_EXTRA_SECTIONS);
    expect(t).toContain('5 rows could not be evaluated');
    expect(t).toContain('Barometric pressure ≠ 1 atm: 5 row 12: pH solver did not converge (Patm=0.7000 row 12)');
    expect(t).toContain('row 14: pH solver did not converge (Patm=0.7000 row 14) and 2 more');
    expect(t).not.toContain('row 15:');
    expect(t).not.toContain('Salt-total overrides: 0');
    expect(t).toContain('1 of 11 tests of tests/engine.pyco2sys_extra.test.ts failed in that run');
    expect(t).toContain('PyCO2SYS extra: barometric pressure > evaluates every row without error');
    expect(t).toContain('5 rows not evaluated');
    expect(t).not.toContain('all within tolerance');
    expect(t).not.toContain('Partial report');
  });
});
