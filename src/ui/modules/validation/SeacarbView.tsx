/**
 * seacarb 3.4.3 comparison: what tests/engine.seacarb.test.ts asserts, the result of its last run
 * (validation/report_seacarb.json, written by the test and loaded on demand like the PyCO2SYS reports), and the
 * documented convention differences between the engine and stock seacarb, with their sizes as seacarb itself
 * computes them (validation/fixtures/seacarb_causes.csv, fetched on demand as a static asset).
 */
import { useEffect, useMemo, useState } from 'react';
import { Callout, Explain } from '../../components';
import { describeError } from '../../lib/errors';
import { formatSci } from '../../lib/format';
import causesUrl from '../../../../validation/fixtures/seacarb_causes.csv?url';
import { VAL_GLOSSARY } from './glossary';
import type { ComparisonReport, GroupSummary, ReportSummary } from './logic/reports';
import { fixtureRowCounts, GENERAL_CAUSES, parseCausesCsv, SEACARB_REPORT_SECTIONS, summarizeCauses, type CauseRow, type Extreme } from './logic/seacarb';
import { fmtReportNumber, MEASURE_SHORT, ReportBlock, useReport } from './Pyco2sysView';

type Loaded = { status: 'loading' } | { status: 'ok'; rows: CauseRow[]; meta: string[] } | { status: 'error'; error: string };

const loadReport = () => import('../../../../validation/report_seacarb.json?raw');

function withMeasure(x: number, g: GroupSummary): string {
  if (x === 0) return '0';
  const m = MEASURE_SHORT[g.measure];
  return m ? `${fmtReportNumber(x)} ${m}` : fmtReportNumber(x);
}

/** Pass/fail of every test of the seacarb suite in its last run (assertions 3–5 are tests, not per-value checks). */
export function TestsResult({ tests }: { tests: ComparisonReport['tests'] }) {
  if (!tests) return <p className="vt-note">The report does not list the test results; run the test again to rewrite it.</p>;
  if (tests.failed === 0) {
    return (
      <p className="vt-note">
        All {tests.total} tests of the file passed in that run, including the attribution, no-patching and closed-form checks (assertions 3–5
        above), which are pass/fail tests rather than per-value comparisons.
      </p>
    );
  }
  return (
    <Callout tone="error" title={`${tests.failed} of ${tests.total} tests of tests/engine.seacarb.test.ts failed in that run`}>
      <ul>
        {tests.failedNames.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </Callout>
  );
}

/** Engine vs stock seacarb, per group: assertion 2. */
export function StockTable({ summary }: { summary: ReportSummary }) {
  const groups = summary.groups.filter((g) => g.stock);
  if (!groups.length) return null;
  return (
    <>
      <h4 className="vt-h4">Engine vs stock seacarb (assertion 2)</h4>
      <p className="vt-note">
        Allowed in each row: the combined effect of the documented causes in that row, |stock − harmonized| as seacarb computes it, plus
        the numerical tolerance above. &ldquo;Not explained ÷ tol.&rdquo; is the largest part of a difference that the documented causes
        do not cover, divided by the numerical tolerance (at most 1 inside).
      </p>
      <div className="table-scroll">
        <table className="data-table">
          <caption className="visually-hidden">Engine vs stock seacarb: largest differences and documented-cause effects by group</caption>
          <thead>
            <tr>
              <th scope="col">Comparison</th>
              <th scope="col">Quantities</th>
              <th scope="col" className="n">
                Largest |engine − stock|
              </th>
              <th scope="col" className="n">
                Largest documented-cause effect
              </th>
              <th scope="col" className="n">
                Not explained ÷ tol.
              </th>
              <th scope="col" className="n">
                Outside
              </th>
              <th scope="col">Largest difference at</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const st = g.stock!;
              return (
                <tr key={`${g.section}/${g.kind}`} className={st.failures > 0 ? 'vt-row--out' : undefined}>
                  <td>{g.sectionLabel}</td>
                  <td>
                    {g.kindLabel}
                    <span className="unit"> ({g.quantities})</span>
                  </td>
                  <td className="n">{withMeasure(st.maxError, g)}</td>
                  <td className="n">{withMeasure(st.causeMax, g)}</td>
                  <td className="n">{st.unexplainedRatio === 0 ? '0' : fmtReportNumber(st.unexplainedRatio)}</td>
                  <td className="n">{st.failures}</td>
                  <td className="vt-note" title={st.worstContext ?? undefined}>
                    {st.worstQuantity}
                    {st.worstContext ? <span className="vt-context"> · {st.worstContext}</span> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

const FIXTURE_LABELS: Record<string, string> = {
  constants: 'Constants (carbfull)',
  systems: 'carb(), six input pairs',
  buffers: 'buffesm(), buffer(), psi()',
  errors: 'errors() uncertainty',
  native_constants: 'Constants, seacarb options',
  native_systems: 'carb(), seacarb options',
};

function ext(e: Extreme | null, absolute = false): string {
  if (!e) return '—';
  return `${formatSci(e.value, 2)}${absolute ? '' : ' rel.'}`;
}

export function SeacarbView() {
  const report = useReport(loadReport);
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    fetch(causesUrl)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status} loading ${causesUrl}`))))
      .then((text) => {
        if (!alive) return;
        const parsed = parseCausesCsv(text);
        setLoaded({ status: 'ok', rows: parsed.rows, meta: parsed.meta });
      })
      .catch((e) => alive && setLoaded({ status: 'error', error: describeError(e) }));
    return () => {
      alive = false;
    };
  }, []);

  const causes = useMemo(() => (loaded.status === 'ok' ? summarizeCauses(loaded.rows) : []), [loaded]);
  const counts = useMemo(() => (loaded.status === 'ok' ? fixtureRowCounts(loaded.rows) : {}), [loaded]);

  return (
    <div className="vt-view">
      <p className="vt-lede">
        seacarb 3.4.3 (R) is the package the team uses. The engine follows the CO2SYS / PyCO2SYS conventions, so stock seacarb differs from it
        in a few documented ways (atomic weights, rounding of the boron ratio, the fugacity term, the gas constant, and some option-specific
        formulations). The comparison proves those documented causes are the <em>whole</em> difference: the R script switches each cause to the
        engine&rsquo;s convention inside seacarb&rsquo;s own code (“harmonized” seacarb
        <Explain entry={VAL_GLOSSARY.harmonized} />) and the engine must then agree to round-off.
      </p>

      <section className="vt-panel" aria-label="What the seacarb test asserts">
        <h3 className="vt-h3">What tests/engine.seacarb.test.ts asserts</h3>
        <ol className="vt-list">
          <li>
            <strong>Engine = harmonized seacarb</strong> with numerical tolerances only: constants relative 10⁻¹², pH 10⁻¹², species and Ω
            relative 10⁻¹¹, buffer factors and ψ relative 10⁻¹¹, errors() within 10⁻⁷ × total uncertainty + 10⁻⁶ × component.
          </li>
          <li>
            <strong>Engine vs stock seacarb</strong>: for each row and quantity, the difference may not exceed the combined effect of the
            documented causes in that row (as seacarb computes it) plus the numerical tolerance.
          </li>
          <li>
            <strong>Attribution</strong>: every cause that changes a row must be documented as applying to that row, so an undocumented
            difference cannot hide behind a documented one.
          </li>
          <li>
            <strong>No patching</strong>: at P = 0, where only the salt totals and the fugacity convention differ, the engine reproduces stock
            seacarb to round-off through its public API (given seacarb&rsquo;s TB, TF and Ca and its fugacity factor).
          </li>
          <li>
            <strong>Closed-form checks</strong> of each cause from seacarb&rsquo;s own output, and the seacarb options of the engine
            (seacarb_auto, millero2010_seacarb, waters2014_seacarb, KF seacarb_auto) resolve exactly as seacarb&rsquo;s K1() and Kf() on every
            row, including the switch limits.
          </li>
        </ol>
        <Callout tone="info" title="Pass/fail comes from the last test run, not a live computation">
          The results below are read from <code>validation/report_seacarb.json</code>, which the seacarb test writes after every complete
          run; its fixtures need R to regenerate. Run <code>npx vitest run tests/engine.seacarb.test.ts</code> to refresh the report (and{' '}
          <code>npm run validate:seacarb</code> to regenerate the fixtures). The full result tables are in docs/VALIDATION.md, section
          “seacarb”.
        </Callout>
      </section>

      <ReportBlock
        title="Last run of tests/engine.seacarb.test.ts"
        loaded={report}
        sections={SEACARB_REPORT_SECTIONS}
        intro={
          <p className="vt-note">
            In this table the tolerance, largest error, error ÷ tol. and &ldquo;Outside&rdquo; compare the engine with harmonized seacarb
            (assertion 1: numerical tolerances only). For <code>errors()</code> the measure is the fraction of the row&rsquo;s total
            uncertainty and the tolerance varies by row, so error ÷ tol. is taken row by row. &ldquo;Outside tolerance&rdquo; above counts
            values outside assertion 1 or 2.
          </p>
        }
      >
        {(r, s) => (
          <>
            <TestsResult tests={r.tests} />
            <StockTable summary={s} />
          </>
        )}
      </ReportBlock>

      {loaded.status === 'loading' ? <p className="muted">Loading the seacarb cause sizes…</p> : null}
      {loaded.status === 'error' ? (
        <Callout tone="error" title="validation/fixtures/seacarb_causes.csv could not be loaded">
          {loaded.error}
        </Callout>
      ) : null}

      {loaded.status === 'ok' ? (
        <>
          <section className="vt-panel" aria-label="Reference rows">
            <h3 className="vt-h3">Reference rows compared</h3>
            <ul className="vt-chips">
              {Object.entries(counts).map(([fixture, n]) => (
                <li key={fixture} className="vt-chip">
                  <span>{FIXTURE_LABELS[fixture] ?? fixture}</span> <span className="vt-chip__n">{n.toLocaleString()}</span>
                </li>
              ))}
            </ul>
            <p className="vt-meta">{loaded.meta.filter((m) => m.startsWith('seacarb') || m.startsWith('units')).join(' · ')}</p>
          </section>

          <section className="vt-panel" aria-label="Documented convention differences">
            <h3 className="vt-h3">Documented differences between stock seacarb and the engine</h3>
            <p className="vt-note">
              Each value is the largest effect of that cause alone over the fixtures, computed by seacarb (stock seacarb minus seacarb with only
              that cause switched to the engine&rsquo;s convention). pH differences are absolute; the others relative. The six general causes act
              in every comparison and stay far below measurement uncertainty; the others act only for the options named. The larger
              option-specific effects come from a different formulation (e.g. Millero 2010 fitted on another pH scale) or from places where
              seacarb&rsquo;s code departs from the cited paper (Khoo KSO₄ molality, Kuliński boron); docs/VALIDATION.md discusses each.
            </p>
            <div className="table-scroll">
              <table className="data-table vt-causes">
                <caption className="visually-hidden">Documented causes of differences from stock seacarb and their largest effects</caption>
                <thead>
                  <tr>
                    <th scope="col">Cause</th>
                    <th scope="col">What differs (seacarb vs engine)</th>
                    <th scope="col">Scope</th>
                    <th scope="col" className="n">
                      carb() rows changed
                    </th>
                    <th scope="col" className="n">
                      |ΔpH|
                    </th>
                    <th scope="col" className="n">
                      CO₂*, fCO₂, pCO₂
                    </th>
                    <th scope="col" className="n">
                      CO₃²⁻, Ω
                    </th>
                    <th scope="col" className="n">
                      Constants
                    </th>
                    <th scope="col" className="n">
                      Buffers, ψ
                    </th>
                    <th scope="col" className="n">
                      Uncertainties
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {causes.map((c) => (
                    <tr key={c.cause}>
                      <th scope="row" className="vt-id">
                        {c.cause}
                      </th>
                      <td className="vt-note">{c.description}</td>
                      <td>{GENERAL_CAUSES.includes(c.cause) ? 'general' : 'option-specific'}</td>
                      <td className="n">{c.rowsAffected ? c.rowsAffected.toLocaleString() : '—'}</td>
                      <td className="n">{ext(c.pH, true)}</td>
                      <td className="n" title={c.gas ? `${c.gas.quantity} (${c.gas.fixture})` : undefined}>
                        {ext(c.gas)}
                      </td>
                      <td className="n" title={c.carbonate ? `${c.carbonate.quantity} (${c.carbonate.fixture})` : undefined}>
                        {ext(c.carbonate)}
                      </td>
                      <td className="n" title={c.constants ? `${c.constants.quantity} (${c.constants.fixture})` : undefined}>
                        {ext(c.constants)}
                        {c.constants ? <span className="unit"> {c.constants.quantity}</span> : null}
                      </td>
                      <td className="n" title={c.buffers ? `${c.buffers.quantity}` : undefined}>
                        {ext(c.buffers)}
                      </td>
                      <td className="n" title={c.uncertainty ? `${c.uncertainty.quantity}` : undefined}>
                        {ext(c.uncertainty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
