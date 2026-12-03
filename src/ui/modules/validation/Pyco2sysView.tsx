/**
 * PyCO2SYS comparison summary, read from the reports the test suites write:
 *   validation/report_pyco2sys.json                 tests/engine.pyco2sys.test.ts (constants, systems, uncertainty, spot checks)
 *   validation/fixtures/pyco2sys_extra_report.json  tests/engine.pyco2sys_extra.test.ts (salt-total overrides,
 *                                                   uncertainty at output conditions with T and S sources, barometric pressure)
 * Both are Vite imports loaded on demand (as text, parsed here), so the tab's code stays small.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BarChart, type BarDatum } from '../../charts';
import { Callout, Explain } from '../../components';
import { describeError } from '../../lib/errors';
import { formatNumber, formatSci } from '../../lib/format';
import { VAL_GLOSSARY } from './glossary';
import { logRatio, optionCoverage, summarizeReport, type ComparisonReport, type GroupSummary, type ReportSummary } from './logic/reports';

export type Loaded<T> = { status: 'loading' } | { status: 'ok'; data: T } | { status: 'error'; error: string };

const MAIN_SECTIONS: [string, string][] = [
  ['constants', 'Constants grid'],
  ['systems', 'Solved systems'],
  ['uncertainty', 'Uncertainty propagation'],
  ['spotChecks', 'Spot checks (salt totals, freshwater)'],
];
const EXTRA_SECTIONS: [string, string][] = [
  ['totals', 'Salt-total overrides'],
  ['uncertainty', 'Uncertainty at output conditions, T and S'],
  ['atmosphere', 'Barometric pressure ≠ 1 atm'],
];

/** Loads a report written by a test suite (a lazy `?raw` import, parsed here). `load` must be a stable function. */
export function useReport(load: () => Promise<{ default: string }>): Loaded<ComparisonReport> {
  const [state, setState] = useState<Loaded<ComparisonReport>>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    load().then(
      (m) => {
        if (!alive) return;
        try {
          setState({ status: 'ok', data: JSON.parse(m.default) as ComparisonReport });
        } catch (e) {
          setState({ status: 'error', error: `The report is not valid JSON: ${describeError(e)}` });
        }
      },
      (e) => alive && setState({ status: 'error', error: describeError(e) }),
    );
    return () => {
      alive = false;
    };
  }, [load]);
  return state;
}

const loadMain = () => import('../../../../validation/report_pyco2sys.json?raw');
const loadExtra = () => import('../../../../validation/fixtures/pyco2sys_extra_report.json?raw');

/** Short unit of a group's measure ("of total u": fraction of the row's total uncertainty). */
export const MEASURE_SHORT: Readonly<Record<GroupSummary['measure'], string>> = { absolute: 'abs.', relative: 'rel.', 'of total': 'of total u', mixed: '' };

/** A report number for display (Infinity stays visible as ∞). */
export function fmtReportNumber(x: number): string {
  if (Number.isNaN(x)) return 'n/a';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  return formatSci(x, 2);
}

function fmtErr(g: GroupSummary): string {
  if (g.maxError === 0) return '0 (exact)';
  const m = MEASURE_SHORT[g.measure];
  return m ? `${fmtReportNumber(g.maxError)} (${m})` : fmtReportNumber(g.maxError);
}

function fmtTolerance(g: GroupSummary): string {
  if (g.toleranceText) return g.toleranceText;
  const m = MEASURE_SHORT[g.measure];
  return m ? `${formatSci(g.tolerance, 1)} ${m}` : formatSci(g.tolerance, 1);
}

function fmtDate(iso: string | null): string {
  if (!iso) return 'unknown time';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function GroupTable({ summary, caption }: { summary: ReportSummary; caption: string }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Comparison</th>
            <th scope="col">Quantities</th>
            <th scope="col" className="n">
              Compared
            </th>
            <th scope="col" className="n">
              Tolerance
            </th>
            <th scope="col" className="n">
              Largest error
            </th>
            <th scope="col" className="n">
              Error ÷ tol.
              <Explain entry={VAL_GLOSSARY.headroom} />
            </th>
            <th scope="col" className="n">
              Outside
            </th>
            <th scope="col">Worst case</th>
          </tr>
        </thead>
        <tbody>
          {summary.groups.map((g) => (
            <tr key={`${g.section}/${g.kind}`} className={g.failures > 0 ? 'vt-row--out' : undefined}>
              <td>{g.sectionLabel}</td>
              <td>
                {g.kindLabel}
                <span className="unit"> ({g.quantities})</span>
              </td>
              <td className="n">{g.comparisons.toLocaleString()}</td>
              <td className="n">{fmtTolerance(g)}</td>
              <td className="n">{fmtErr(g)}</td>
              <td className="n">{g.ratio === 0 ? '0' : fmtReportNumber(g.ratio)}</td>
              <td className="n">
                {g.failures}
                {g.withinAllowance ? (
                  <span className="unit">
                    {' '}
                    ({g.withinAllowance} within allowance, up to {formatSci(g.allowanceMax, 2)} rel.)
                  </span>
                ) : null}
              </td>
              <td className="vt-note" title={g.worstContext ?? undefined}>
                {g.worstQuantity}
                {g.worstContext ? <span className="vt-context"> · {g.worstContext}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Coverage({ report }: { report: ComparisonReport }) {
  const groups: [string, string][] = [
    ['k1k2', 'K1, K2 option'],
    ['pair', 'Input pair'],
    ['scale', 'pH scale'],
    ['kso4', 'KSO₄'],
    ['kf', 'KF'],
    ['boron', 'Total boron'],
    ['outputConditions', 'Output conditions'],
  ];
  return (
    <div className="vt-coverage">
      {groups.map(([key, label]) => {
        const rows = optionCoverage(report.systems, key);
        if (!rows.length) return null;
        return (
          <div key={key} className="vt-coverage__group">
            <h4 className="vt-h4">{label}</h4>
            <ul className="vt-chips">
              {rows.map((r) => (
                <li key={r.value} className="vt-chip" title={`${r.rows} rows; ${r.rowsWithFailure} with a difference outside tolerance`}>
                  <span>{r.value}</span> <span className="vt-chip__n">{r.rows}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export function ReportBlock({
  title,
  loaded,
  sections,
  intro,
  children,
}: {
  title: string;
  loaded: Loaded<ComparisonReport>;
  sections: readonly [string, string][];
  /** shown above the table (e.g. what "largest error" is measured against) */
  intro?: ReactNode;
  children?: (r: ComparisonReport, s: ReportSummary) => ReactNode;
}) {
  const summary = useMemo(() => (loaded.status === 'ok' ? summarizeReport(loaded.data, sections) : null), [loaded, sections]);
  if (loaded.status === 'loading') return <p className="muted">Loading {title.toLowerCase()}…</p>;
  if (loaded.status === 'error' || !summary) {
    return (
      <Callout tone="error" title={`${title}: report not available`}>
        {loaded.status === 'error' ? loaded.error : 'Unknown error.'} Run the test suite to (re)write it.
      </Callout>
    );
  }
  const ok = summary.failures === 0;
  return (
    <section className="vt-panel" aria-label={title}>
      <h3 className="vt-h3">{title}</h3>
      <p className="vt-meta">
        {summary.reference ?? 'PyCO2SYS'} · written by {summary.generatedBy ?? 'the test suite'} on {fmtDate(summary.generatedAt)}
      </p>
      <div className="vt-readouts vt-readouts--3">
        <div className="vt-readout">
          <div className="vt-readout__value">{summary.comparisons.toLocaleString()}</div>
          <div className="vt-readout__label">Values compared</div>
        </div>
        <div className="vt-readout">
          <div className="vt-readout__value">{summary.failures}</div>
          <div className="vt-readout__label">Outside tolerance</div>
          <div className="vt-readout__note">{ok ? 'all within tolerance' : 'see the table'}</div>
        </div>
        <div className="vt-readout">
          <div className="vt-readout__value">{summary.sectionRows.reduce((a, s) => a + (s.rows ?? 0), 0).toLocaleString()}</div>
          <div className="vt-readout__label">Reference rows (waters)</div>
          <div className="vt-readout__note">{summary.sectionRows.map((s) => `${s.label}: ${s.rows ?? '—'}`).join(' · ')}</div>
        </div>
      </div>
      {summary.tolerances.length ? (
        <details className="group vt-tolerances">
          <summary>
            Tolerances <span className="group__meta">as asserted by the test</span>
          </summary>
          <div className="group__body">
            <ul>
              {summary.tolerances.map(([k, v]) => (
                <li key={k}>
                  <strong>{k}</strong>: {v}
                </li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}
      {intro ?? null}
      <GroupTable summary={summary} caption={`${title}: largest differences by group`} />
      {children ? children(loaded.data, summary) : null}
    </section>
  );
}

export function Pyco2sysView() {
  const main = useReport(loadMain);
  const extra = useReport(loadExtra);

  const chartData: BarDatum[] = useMemo(() => {
    const out: BarDatum[] = [];
    const add = (loaded: Loaded<ComparisonReport>, sections: [string, string][], tag: string) => {
      if (loaded.status !== 'ok') return;
      for (const g of summarizeReport(loaded.data, sections).groups) {
        const v = logRatio(g.ratio);
        if (!Number.isFinite(v)) continue;
        out.push({
          id: `${tag}/${g.section}/${g.kind}`,
          label: `${tag}: ${g.sectionLabel}, ${g.kind}`,
          value: v,
          color: g.failures > 0 ? 'var(--err-mark)' : 'var(--series-1)',
          note: `${g.kindLabel}; ${g.comparisons} values; largest error ${fmtErr(g)}; tolerance ${formatSci(g.tolerance, 1)}${g.failures ? `; ${g.failures} outside` : ''}.`,
        });
      }
    };
    add(main, MAIN_SECTIONS, 'Main');
    add(extra, EXTRA_SECTIONS, 'Extra');
    return out;
  }, [main, extra]);

  return (
    <div className="vt-view">
      <p className="vt-lede">
        The engine is written to match PyCO2SYS 1.8.3.4 (Humphreys et al. 2022) exactly, so the tolerances are numerical, not chemical:
        relative 10⁻¹⁰ for closed-form constants, 10⁻⁸ in pH, 10⁻⁷ relative for solved quantities, 10⁻⁶ for buffer factors and 10⁻³ for
        uncertainty components (finite-difference schemes differ). The reference values come from PyCO2SYS run as a black box by
        deterministic scripts in <code>validation/</code>; the numbers below were written by the last run of each test suite.
      </p>
      <ReportBlock title="Main comparison (tests/engine.pyco2sys.test.ts)" loaded={main} sections={MAIN_SECTIONS}>
        {(report) => (
          <details className="group">
            <summary>
              Coverage of the solved-systems fixture <span className="group__meta">rows per option</span>
            </summary>
            <div className="group__body">
              <Coverage report={report} />
            </div>
          </details>
        )}
      </ReportBlock>
      <ReportBlock title="Extra coverage (tests/engine.pyco2sys_extra.test.ts)" loaded={extra} sections={EXTRA_SECTIONS}>
        {() => (
          <p className="vt-note">
            The extra fixtures cover salt-total overrides (sulfate, fluoride, borate, calcium, including zero), uncertainty at output
            conditions with the pK uncertainties applied at input and output together, temperature and salinity as uncertainty sources, and
            barometric pressures of 0.7–1.3 atm (xCO₂ → pCO₂ → fCO₂ and the equilibrium DIC). “Within allowance” counts uncertainty
            components that differ from PyCO2SYS by more than 10⁻³ only by PyCO2SYS’s own forward-difference truncation or round-off, which
            the test measures on the same row (docs/VALIDATION.md).
          </p>
        )}
      </ReportBlock>
      {chartData.length ? (
        <BarChart
          title="Largest error ÷ tolerance by comparison group (log₁₀)"
          subtitle="0 = at the tolerance; −5 = the worst value is 10⁵ times inside it; exact matches drawn at −16"
          data={chartData}
          orientation="horizontal"
          valueLabel="log₁₀(largest error ÷ tolerance)"
          domain={[-16, 1]}
          height={chartData.length * 20 + 60}
          exportName="validation-pyco2sys-headroom"
          formatValue={(v) => formatNumber(v, { decimals: 1 })}
          footnote="Main = tests/engine.pyco2sys.test.ts; Extra = tests/engine.pyco2sys_extra.test.ts. Red would mark a group with values outside tolerance."
        />
      ) : null}
      <details className="group">
        <summary>Reproducing these numbers</summary>
        <div className="group__body">
          <pre className="vt-pre">
            {[
              'validation/.venv/Scripts/python.exe validation/pyco2sys_reference.py   # main fixtures',
              'validation/.venv/Scripts/python.exe validation/pyco2sys_extra.py       # extra fixtures + target recomputation',
              'npx vitest run tests/engine.pyco2sys.test.ts tests/engine.pyco2sys_extra.test.ts',
            ].join('\n')}
          </pre>
        </div>
      </details>
    </div>
  );
}
