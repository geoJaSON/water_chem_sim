/**
 * Validation tab, render smoke test (node, no DOM: react-dom/server). The seacarb view before its files load, and
 * the report blocks with the real reports loaded (validation/report_seacarb.json from tests/engine.seacarb.test.ts and
 * validation/report_pyco2sys.json), so that render-time errors (undefined lookups, NaN or Infinity leaking into the
 * page, missing labels) are caught without a browser.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement as h, Fragment } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ComparisonReport } from '../src/ui/modules/validation/logic/reports';
import { SEACARB_REPORT_SECTIONS } from '../src/ui/modules/validation/logic/seacarb';
import { ReportBlock } from '../src/ui/modules/validation/Pyco2sysView';
import { SeacarbView, StockTable, TestsResult } from '../src/ui/modules/validation/SeacarbView';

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
    const html = renderToString(
      h(ReportBlock, {
        title: 'Last run of tests/engine.seacarb.test.ts',
        loaded: { status: 'ok', data: report },
        sections: SEACARB_REPORT_SECTIONS,
        children: (r, s) => h(Fragment, null, h(TestsResult, { tests: r.tests }), h(StockTable, { summary: s })),
      }),
    );
    const t = text(html);
    for (const [, label] of SEACARB_REPORT_SECTIONS) expect(t).toContain(label);
    expect(t).toContain('Engine vs stock seacarb (assertion 2)');
    expect(t).toContain('of total u');
    expect(t).toContain(report.summary!.comparisons.toLocaleString());
    if (report.tests!.failed === 0) expect(t).toContain(`All ${report.tests!.total} tests of the file passed`);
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
