/**
 * Live published-value checks: runs ENGINE_TARGETS and REEF_TARGETS (src/validation) in a Web Worker and shows every
 * target and check with its expected value, computed value, tolerance and source; filterable by module, status,
 * outcome and text. Results can be downloaded as CSV or JSON.
 */
import { Fragment, useId, useMemo, useState } from 'react';
import type { TargetCheck } from '../../../validation/types';
import { BarChart, downloadCsv, type BarDatum } from '../../charts';
import { Callout, Explain, Segmented } from '../../components';
import { downloadText, fileStamp } from '../../lib/download';
import { formatNumber, formatSci } from '../../lib/format';
import { VAL_GLOSSARY } from './glossary';
import {
  checkError,
  errorRatio,
  filterRows,
  headroomData,
  LOG_RATIO_FLOOR,
  MODULE_LABELS,
  OUTCOME_LABELS,
  resultsCsv,
  resultsJson,
  STATUS_LABELS,
  totals,
  type Filters,
  type Outcome,
  type OutcomeFilter,
  type TargetModule,
  type TargetRow,
  type TargetStatus,
} from './logic/results';
import type { RunnerState } from './useTargetsRunner';

const OUTCOME_COLOR: Record<Outcome, string> = {
  pass: 'var(--series-1)',
  outside: 'var(--err-mark)',
  diagnostic: 'var(--warn-mark)',
  error: 'var(--err-mark)',
  notRun: 'var(--chart-muted)',
};

function fmtValue(v: number): string {
  if (!Number.isFinite(v)) return formatNumber(v);
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return formatSci(v, 6);
  return formatNumber(v, { sig: 7 });
}

function fmtError(v: number): string {
  if (!Number.isFinite(v)) return '∞';
  if (v === 0) return '0';
  return formatSci(v, 2);
}

function fmtTolerance(c: TargetCheck): string {
  if (c.mode === 'rel') return `±${formatNumber(c.tolerance * 100, { sig: 3 })} %`;
  return `±${fmtValue(c.tolerance)}`;
}

function fmtRatio(r: number): string {
  if (Number.isNaN(r)) return '—';
  if (!Number.isFinite(r)) return '∞';
  if (r === 0) return '0 (exact)';
  return r < 0.01 ? formatSci(r, 2) : formatNumber(r, { sig: 3 });
}

function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  const glyph = outcome === 'pass' ? '✓' : outcome === 'notRun' ? '·' : outcome === 'diagnostic' ? '!' : '✕';
  const short: Record<Outcome, string> = { pass: 'inside', outside: 'outside', diagnostic: 'diagnostic', error: 'error', notRun: 'not run' };
  return (
    <span className={`vt-badge vt-badge--${outcome}`} title={OUTCOME_LABELS[outcome]}>
      <span aria-hidden="true">{glyph}</span> {short[outcome]}
    </span>
  );
}

function CheckBadge({ c, diagnostic }: { c: TargetCheck; diagnostic: boolean }) {
  return c.pass ? <OutcomeBadge outcome="pass" /> : <OutcomeBadge outcome={diagnostic ? 'diagnostic' : 'outside'} />;
}

function ChecksTable({ row }: { row: TargetRow }) {
  const run = row.run;
  if (!run) return <p className="muted">Not run yet: press “Run all checks”.</p>;
  if (run.error) {
    return (
      <Callout tone="error" title="This target stopped with an error">
        {run.error}
      </Callout>
    );
  }
  return (
    <div className="table-scroll vt-checks">
      <table className="data-table">
        <caption className="visually-hidden">Checks of target {row.meta.id}</caption>
        <thead>
          <tr>
            <th scope="col">Quantity</th>
            <th scope="col" className="n">
              Expected
            </th>
            <th scope="col" className="n">
              Computed
            </th>
            <th scope="col" className="n">
              Error
            </th>
            <th scope="col" className="n">
              Tolerance
              <Explain entry={VAL_GLOSSARY.tolerance} />
            </th>
            <th scope="col" className="n">
              Error ÷ tol.
            </th>
            <th scope="col">Result</th>
            <th scope="col">Note</th>
          </tr>
        </thead>
        <tbody>
          {run.checks.map((c, i) => (
            <tr key={i} className={c.pass ? undefined : 'vt-row--out'}>
              <td>
                {c.quantity}
                {c.unit ? <span className="unit"> ({c.unit})</span> : null}
              </td>
              <td className="n">{fmtValue(c.expected)}</td>
              <td className="n" title={String(c.actual)}>
                {fmtValue(c.actual)}
              </td>
              <td className="n">{c.mode === 'rel' ? `${fmtError(checkError(c) * 100)} %` : fmtError(checkError(c))}</td>
              <td className="n">{fmtTolerance(c)}</td>
              <td className="n">{fmtRatio(errorRatio(c))}</td>
              <td>
                <CheckBadge c={c} diagnostic={row.meta.status === 'X'} />
              </td>
              <td className="vt-note">{c.note ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TargetDetails({ row }: { row: TargetRow }) {
  const m = row.meta;
  return (
    <div className="vt-details">
      <p>{m.description}</p>
      <dl className="vt-dl">
        <dt>Source</dt>
        <dd>{m.source}</dd>
        {m.constants ? (
          <>
            <dt>Constants</dt>
            <dd>{m.constants}</dd>
          </>
        ) : null}
        <dt>Status</dt>
        <dd>
          {STATUS_LABELS[m.status]}
          <Explain entry={VAL_GLOSSARY.status} />
        </dd>
        <dt>Defined in</dt>
        <dd>{m.list === 'ENGINE_TARGETS' ? 'src/validation/engineTargets.ts' : 'src/validation/reefTargets.ts'}</dd>
      </dl>
      {m.flags.length ? (
        <ul className="vt-flags" aria-label="Missing or assumed inputs">
          {m.flags.map((f) => (
            <li key={f} className="vt-flag">
              <span className="vt-flag__tag">Assumed / missing</span> {f}
            </li>
          ))}
        </ul>
      ) : null}
      <ChecksTable row={row} />
    </div>
  );
}

function TargetTable({ rows }: { rows: TargetRow[] }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allOpen = rows.length > 0 && rows.every((r) => open.has(r.meta.id));
  const baseId = useId().replace(/[^\w-]/g, '');
  if (rows.length === 0) return <p className="muted">No target matches the filters.</p>;
  return (
    <div className="vt-tablewrap">
      <div className="vt-tabletools">
        <button type="button" className="btn btn--small btn--quiet" onClick={() => setOpen(allOpen ? new Set() : new Set(rows.map((r) => r.meta.id)))}>
          {allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      <div className="table-scroll">
        <table className="data-table vt-targets">
          <caption className="visually-hidden">Validation targets and their results</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Details</span>
              </th>
              <th scope="col">Target</th>
              <th scope="col">What is checked</th>
              <th scope="col">Module</th>
              <th scope="col">
                Status
                <Explain entry={VAL_GLOSSARY.status} />
              </th>
              <th scope="col" className="n">
                Checks inside
              </th>
              <th scope="col" className="n">
                Worst error ÷ tol.
                <Explain entry={VAL_GLOSSARY.ratio} />
              </th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isOpen = open.has(r.meta.id);
              const detailsId = `${baseId}-${r.meta.id.replace(/[^\w-]/g, '')}`;
              return (
                <Fragment key={r.meta.id}>
                  <tr className={`vt-target vt-target--${r.outcome}`}>
                    <td>
                      <button
                        type="button"
                        className="vt-disclosure"
                        aria-expanded={isOpen}
                        aria-controls={detailsId}
                        onClick={() => toggle(r.meta.id)}
                        title={isOpen ? 'Hide details' : 'Show inputs, source and every check'}
                      >
                        <span className="visually-hidden">{isOpen ? 'Hide' : 'Show'} details of {r.meta.id}</span>
                      </button>
                    </td>
                    <th scope="row" className="vt-id">
                      {r.meta.id}
                    </th>
                    <td>
                      <div className="vt-title">{r.meta.title}</div>
                      <div className="vt-source">{r.meta.source}</div>
                      {r.meta.flags.length ? (
                        <div className="vt-flagcount">
                          {r.meta.flags.length} assumed / missing input{r.meta.flags.length === 1 ? '' : 's'}
                        </div>
                      ) : null}
                    </td>
                    <td>{MODULE_LABELS[r.meta.module]}</td>
                    <td>
                      <span className="vt-status" title={STATUS_LABELS[r.meta.status]}>
                        {r.meta.status}
                      </span>
                    </td>
                    <td className="n">{r.run && !r.run.error ? `${r.passed} / ${r.total}` : '—'}</td>
                    <td className="n">{fmtRatio(r.worstRatio)}</td>
                    <td>
                      <OutcomeBadge outcome={r.outcome} />
                    </td>
                  </tr>
                  {isOpen ? (
                    <tr className="vt-detailrow" id={detailsId}>
                      <td colSpan={8}>
                        <TargetDetails row={r} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Readout({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="vt-readout">
      <div className="vt-readout__value">{value}</div>
      <div className="vt-readout__label">{label}</div>
      {note ? <div className="vt-readout__note">{note}</div> : null}
    </div>
  );
}

export function TargetsView({
  rows,
  filters,
  setFilters,
  runner,
  onRun,
  onCancel,
}: {
  rows: TargetRow[];
  filters: Filters;
  setFilters: (f: Filters) => void;
  runner: RunnerState;
  onRun: () => void;
  onCancel: () => void;
}) {
  const filtered = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const t = useMemo(() => totals(rows), [rows]);
  const tf = useMemo(() => totals(filtered), [filtered]);
  const running = runner.status === 'running';
  const hasResults = t.run > 0;
  const searchId = useId();

  const chartData: BarDatum[] = useMemo(
    () =>
      headroomData(filtered).map((d) => ({
        id: d.id,
        label: d.label,
        value: d.value,
        color: OUTCOME_COLOR[d.outcome],
        note: d.note,
      })),
    [filtered],
  );

  const progressText = running
    ? `Running target ${Math.min(runner.done + 1, runner.total)} of ${runner.total}${runner.mode ? ` (${runner.mode})` : ''}…`
    : runner.status === 'done'
      ? `Finished ${runner.total} targets in ${formatNumber(runner.elapsedMs / 1000, { sig: 3 })} s (${runner.mode ?? 'worker'}).`
      : runner.status === 'cancelled'
        ? `Cancelled after ${runner.done} of ${runner.total} targets.`
        : runner.status === 'error'
          ? 'The run stopped with an error.'
          : `${runner.total} targets defined; not run yet in this session.`;

  const download = (kind: 'csv' | 'json') => {
    if (kind === 'csv') downloadCsv(resultsCsv(rows), 'validation-targets');
    else
      downloadText(
        JSON.stringify(resultsJson(rows, { generatedAt: runner.finishedAt ?? new Date().toISOString(), mode: runner.mode, elapsedMs: runner.elapsedMs }), null, 1),
        `validation-targets_${fileStamp()}.json`,
        'application/json;charset=utf-8',
      );
  };

  const set = (p: Partial<Filters>) => setFilters({ ...filters, ...p });

  return (
    <div className="vt-view">
      <div className="vt-runbar">
        <button type="button" className="btn btn--primary" onClick={onRun} disabled={running}>
          {running ? 'Running…' : hasResults ? 'Run all checks again' : 'Run all checks'}
        </button>
        {running ? (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <div className="vt-progress" role="status" aria-live="polite">
          <span>{progressText}</span>
          {running ? <progress max={runner.total} value={runner.done} aria-label="Targets finished" /> : null}
        </div>
        <div className="vt-downloads" role="group" aria-label="Download results">
          <button
            type="button"
            className="btn btn--small"
            disabled={!hasResults || running}
            onClick={() => download('csv')}
            title="Every check of every target run (not only the filtered ones), at full precision"
          >
            Results as CSV
          </button>
          <button
            type="button"
            className="btn btn--small"
            disabled={!hasResults || running}
            onClick={() => download('json')}
            title="Every target run, with its source, constants, flags and checks"
          >
            Results as JSON
          </button>
        </div>
      </div>

      {runner.error ? (
        <Callout tone="error" title="The run stopped">
          {runner.error}
        </Callout>
      ) : null}

      <div className="vt-readouts" role="group" aria-label="Summary of the live run">
        <Readout value={`${t.run} / ${t.targets}`} label="Targets run" />
        <Readout value={hasResults ? String(t.checks) : '—'} label="Checks" />
        <Readout value={hasResults ? String(t.passed) : '—'} label="Inside tolerance" />
        <Readout value={hasResults ? String(t.outside) : '—'} label="Outside tolerance (R, P)" note="pass/fail targets" />
        <Readout value={hasResults ? String(t.diagnostic) : '—'} label="Diagnostics outside (X)" note="reported, not failures" />
        <Readout value={hasResults ? String(t.errors) : '—'} label="Targets with errors" />
      </div>

      {hasResults && t.outside === 0 && t.errors === 0 && runner.status === 'done' ? (
        <Callout tone="info" title="Every pass/fail check is inside its tolerance">
          {t.diagnostic > 0
            ? `${t.diagnostic} diagnostic check(s) (status X) fall outside; open those targets to read what they show.`
            : 'No diagnostic check falls outside its tolerance either.'}
        </Callout>
      ) : null}
      {hasResults && (t.outside > 0 || t.errors > 0) ? (
        <Callout tone="warn" title="Some pass/fail checks are outside their tolerance or did not run">
          Filter by “Outside tolerance or error” to see them. A target written by another module may still be in progress.
        </Callout>
      ) : null}

      <div className="vt-filters" role="group" aria-label="Filter targets">
        <div className="vt-filter">
          <span className="vt-filter__label">Module</span>
          <Segmented<'all' | TargetModule>
            ariaLabel="Module"
            value={filters.module}
            onChange={(module) => set({ module })}
            options={[
              { value: 'all', label: 'All' },
              { value: 'engine', label: MODULE_LABELS.engine },
              { value: 'processes', label: MODULE_LABELS.processes },
              { value: 'box', label: MODULE_LABELS.box },
              { value: 'reef', label: MODULE_LABELS.reef },
            ]}
          />
        </div>
        <div className="vt-filter">
          <span className="vt-filter__label">
            Status
            <Explain entry={VAL_GLOSSARY.status} />
          </span>
          <Segmented<'all' | TargetStatus>
            ariaLabel="Status"
            value={filters.status}
            onChange={(status) => set({ status })}
            options={[
              { value: 'all', label: 'All' },
              { value: 'R', label: 'R', title: STATUS_LABELS.R },
              { value: 'P', label: 'P', title: STATUS_LABELS.P },
              { value: 'X', label: 'X', title: STATUS_LABELS.X },
            ]}
          />
        </div>
        <label className="vt-filter">
          <span className="vt-filter__label">Result</span>
          <select className="select select--small" value={filters.outcome} onChange={(e) => set({ outcome: e.target.value as OutcomeFilter })}>
            <option value="all">All</option>
            <option value="pass">All checks inside tolerance</option>
            <option value="problem">Outside tolerance or error</option>
            <option value="notRun">Not run</option>
          </select>
        </label>
        <div className="vt-filter vt-filter--grow">
          <label className="vt-filter__label" htmlFor={searchId}>
            Search
          </label>
          <input
            id={searchId}
            className="field__input vt-search"
            type="search"
            placeholder="ID, paper, quantity, assumption…"
            value={filters.query}
            onChange={(e) => set({ query: e.target.value })}
          />
        </div>
        <span className="vt-filtercount" role="status">
          {filtered.length} of {rows.length} targets shown
          {hasResults ? `; ${tf.passed} of ${tf.checks} checks inside tolerance` : ''}
        </span>
      </div>

      <TargetTable rows={filtered} />

      {chartData.length > 0 ? (
        <BarChart
          title="Largest error ÷ tolerance per target (log₁₀)"
          subtitle={`0 = at the tolerance; bars to the left are inside it (−2 = 1 % of the tolerance); exact matches drawn at ${LOG_RATIO_FLOOR}`}
          data={chartData}
          orientation="horizontal"
          valueLabel="log₁₀(largest |error| ÷ tolerance)"
          domain={[LOG_RATIO_FLOOR, Math.max(1, ...chartData.map((d) => Math.ceil(d.value)))]}
          height={chartData.length * 20 + 60}
          exportName="validation-targets-headroom"
          formatValue={(v) => formatNumber(v, { decimals: 1 })}
          footnote={
            <>
              Colours repeat the result column: blue inside, red outside (R, P), amber diagnostic outside (X); labels say “(outside)” or
              “(diagnostic)”. The chart follows the filters above.
            </>
          }
        />
      ) : null}
    </div>
  );
}
