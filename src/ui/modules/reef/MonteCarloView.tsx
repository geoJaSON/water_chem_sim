/**
 * Monte Carlo panel: run controls (draws, seed, run, cancel, progress), the distribution of the net atmospheric effect
 * with its 95% interval and P(net removal > 0), and the percentile table of every ledger output. The draws run in the
 * science core's worker (src/models/reef/worker.ts); the numbers are its summaries.
 */
import { useMemo, useState } from 'react';
import { Histogram } from '../../charts';
import { Callout, Explain, NumberField, Segmented } from '../../components';
import { toCSV } from '../../lib/csv';
import { downloadText, fileStamp, safeFilename } from '../../lib/download';
import { formatNumber } from '../../lib/format';
import { Card, JobStatus } from './common';
import { REEF_GLOSSARY } from './glossary';
import type { McState } from './runners';
import { MC_DRAWS_MAX, MC_DRAWS_MIN, SEED_MAX, type ReefUiState, type UnitId } from './state';
import { fmt, fmtSigned, inUnit, pct, UNITS } from './units';
import { drawsCsv, histogramOutputs, percentileCsv, percentileRows, type PercentileRow } from './views';

const LEDGER_GROUP: Record<string, string> = {
  atmosphere: 'Atmospheric ledgers (+ = removal)',
  term: 'Committed effect by term (+ = removal)',
  stock: 'Stocks (storage, not removal)',
  fodrie: 'Fodrie’s F (+ = source)',
  view: 'Accounting views',
  diagnostic: 'Diagnostics',
};

function intText(n: number): string {
  return Number.isFinite(n) ? String(n) : '';
}

export function McControls({
  state,
  onMc,
  mc,
  onRun,
  onCancel,
  stale,
  blocked,
}: {
  state: ReefUiState;
  onMc: (patch: Partial<ReefUiState['mc']>) => void;
  mc: McState;
  onRun: () => void;
  onCancel: () => void;
  stale: boolean;
  blocked: string | null;
}) {
  const [drawsText, setDrawsText] = useState(intText(state.mc.draws));
  const [seedText, setSeedText] = useState(intText(state.mc.seed));
  const drawsN = Number(drawsText.trim());
  const seedN = Number(seedText.trim());
  const drawsErr = Number.isInteger(drawsN) && drawsN >= MC_DRAWS_MIN && drawsN <= MC_DRAWS_MAX ? null : `A whole number from ${MC_DRAWS_MIN} to ${MC_DRAWS_MAX}.`;
  const seedErr = Number.isInteger(seedN) && seedN >= 0 && seedN <= SEED_MAX ? null : 'A whole number ≥ 0.';
  const running = mc.status === 'running';
  return (
    <div className="rf-runbar">
      <div className="rf-runbar__fields">
        <NumberField
          label="Draws"
          value={drawsText}
          onChange={(v) => {
            setDrawsText(v);
            const n = Number(v.trim());
            if (Number.isInteger(n) && n >= MC_DRAWS_MIN && n <= MC_DRAWS_MAX) onMc({ draws: n });
          }}
          error={drawsErr}
          step={500}
        />
        <NumberField
          label="Seed"
          value={seedText}
          onChange={(v) => {
            setSeedText(v);
            const n = Number(v.trim());
            if (Number.isInteger(n) && n >= 0 && n <= SEED_MAX) onMc({ seed: n });
          }}
          error={seedErr}
          step={1}
          hint="Same seed and inputs → identical draws."
        />
      </div>
      <div className="rf-runbar__row">
        <button type="button" className="btn btn--primary" onClick={onRun} disabled={running || !!blocked || !!drawsErr || !!seedErr}>
          {running ? 'Running…' : 'Run Monte Carlo'}
        </button>
        {running ? (
          <button type="button" className="btn btn--small" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <span aria-live="polite">
          <JobStatus
            status={mc.status}
            elapsedMs={mc.elapsedMs}
            mode={mc.mode}
            what="Monte Carlo"
            done={mc.done}
            total={mc.total}
            finishing="draws done, computing the sensitivity analyses"
          />
        </span>
      </div>
      {blocked ? <p className="field__error">{blocked}</p> : null}
      {stale && !running ? (
        <p className="rf-stale" role="status">
          Inputs, switches, constants or the Monte Carlo settings changed since these draws were made: run again to update them.
        </p>
      ) : null}
      {mc.status === 'error' ? (
        <Callout tone="error" title="The Monte Carlo failed">
          {mc.error}
        </Callout>
      ) : null}
    </div>
  );
}

function PercentileTable({ rows, unit }: { rows: PercentileRow[]; unit: UnitId }) {
  const groups = [...new Set(rows.map((r) => r.def.ledger))];
  const convertible = (r: PercentileRow) => r.def.unit === 'mol C m⁻² yr⁻¹';
  const v = (r: PercentileRow, x: number) => (convertible(r) ? inUnit(x, unit) : x);
  return (
    <div className="table-scroll rf-scroll">
      <table className="data-table rf-table rf-pct">
        <caption className="visually-hidden">Percentiles of every Monte Carlo output</caption>
        <thead>
          <tr>
            <th scope="col">Output</th>
            <th scope="col" className="n">2.5%</th>
            <th scope="col" className="n">25%</th>
            <th scope="col" className="n">Median</th>
            <th scope="col" className="n">75%</th>
            <th scope="col" className="n">97.5%</th>
            <th scope="col" className="n">Mean</th>
            <th scope="col" className="n">SD</th>
            <th scope="col" className="n">P(removal &gt; 0)</th>
            <th scope="col" className="n">Deterministic</th>
            <th scope="col">Unit</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <GroupRows key={g} label={LEDGER_GROUP[g] ?? g} rows={rows.filter((r) => r.def.ledger === g)} v={v} unit={unit} convertible={convertible} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupRows({
  label,
  rows,
  v,
  unit,
  convertible,
}: {
  label: string;
  rows: PercentileRow[];
  v: (r: PercentileRow, x: number) => number;
  unit: UnitId;
  convertible: (r: PercentileRow) => boolean;
}) {
  return (
    <>
      <tr className="rf-pct__group">
        <th scope="rowgroup" colSpan={11}>
          {label}
        </th>
      </tr>
      {rows.map((r) => {
        const s = r.summary;
        const signed = r.def.removalSign !== null;
        const f = signed ? fmtSigned : fmt;
        return (
          <tr key={r.def.key}>
            <th scope="row" title={r.def.description}>
              {r.def.label}
              <span className="rf-cellnote">{r.def.key}</span>
            </th>
            <td className="n">{f(v(r, s.p2_5))}</td>
            <td className="n">{f(v(r, s.p25))}</td>
            <td className="n">{f(v(r, s.p50))}</td>
            <td className="n">{f(v(r, s.p75))}</td>
            <td className="n">{f(v(r, s.p97_5))}</td>
            <td className="n">{f(v(r, s.mean))}</td>
            <td className="n">{fmt(Math.abs(v(r, s.sd)))}</td>
            <td className="n">{s.pRemoval === null ? '—' : pct(s.pRemoval)}</td>
            <td className="n">{f(v(r, r.deterministic))}</td>
            <td className="unit">{convertible(r) ? UNITS[unit].label : r.def.unit}</td>
          </tr>
        );
      })}
    </>
  );
}

/**
 * Results of the last Monte Carlo run. Exports are named after the scenario the draws were made for (the result's own
 * id, not the tab's current preset) and prefixed "stale_" when the inputs have changed since.
 */
export function MonteCarloView({ mc, unit, stale }: { mc: McState; unit: UnitId; stale: boolean }) {
  const outcome = mc.outcome;
  const [key, setKey] = useState('L4');
  const outputs = useMemo(() => (outcome ? histogramOutputs(outcome.result) : []), [outcome]);
  const table = useMemo(() => (outcome ? percentileRows(outcome.result) : null), [outcome]);
  if (!outcome || !table) {
    return mc.status === 'running' ? null : <p className="rf-empty">Run the Monte Carlo to see the distributions (default 2000 draws, a few seconds in the background).</p>;
  }
  const res = outcome.result;
  const def = outputs.find((o) => o.key === key) ?? outputs[0];
  if (!def) {
    return (
      <Callout tone="error" title="No draw could be evaluated">
        {res.failures.map((f) => `Draw ${f.draw + 1}: ${f.message}`).join(' · ') || 'Every draw failed.'}
      </Callout>
    );
  }
  const s = res.summary[def.key];
  const conv = (x: number) => inUnit(x, unit);
  const values = Float64Array.from(res.outputs[def.key], conv);
  const det = res.deterministic[def.key];
  const u = UNITS[unit].label;
  const tag = `${safeFilename(res.scenarioId)}_seed${res.seed}_${res.draws}draws`;
  const pre = stale ? 'stale_' : '';
  return (
    <div className={`rf-results${stale ? ' rf-isstale' : ''}`}>
      <div className="rf-kpis rf-kpis--mc" role="group" aria-label="Monte Carlo summary">
        <div className="rf-kpi">
          <div className="rf-kpi__value">{pct(s.pRemoval)}</div>
          <div className="rf-kpi__label">
            P(net removal &gt; 0) <Explain entry={REEF_GLOSSARY.pRemoval} />
          </div>
          <div className="rf-kpi__sub">{def.label}</div>
        </div>
        <div className="rf-kpi">
          <div className="rf-kpi__value rf-kpi__value--range">
            {fmtSigned(conv(s.p2_5), 3)} to {fmtSigned(conv(s.p97_5), 3)}
          </div>
          <div className="rf-kpi__label">
            95% interval <span className="rf-kpi__unit">{u}</span>
          </div>
          <div className="rf-kpi__sub">2.5th–97.5th percentile of the draws</div>
        </div>
        <div className="rf-kpi">
          <div className="rf-kpi__value">{fmtSigned(conv(s.p50), 4)}</div>
          <div className="rf-kpi__label">
            Median <span className="rf-kpi__unit">{u}</span>
          </div>
          <div className="rf-kpi__sub">
            deterministic {fmtSigned(conv(det), 4)} · mean {fmtSigned(conv(s.mean), 4)}
          </div>
        </div>
        <div className="rf-kpi">
          <div className="rf-kpi__value">{res.draws}</div>
          <div className="rf-kpi__label">Draws</div>
          <div className="rf-kpi__sub">
            {res.scenarioId} · seed {res.seed} · {res.paramIds.length} sampled inputs{res.failed ? ` · ${res.failed} failed` : ''}
          </div>
        </div>
      </div>

      <Card
        title="Distribution of the net atmospheric effect"
        tools={
          <Segmented<string>
            ariaLabel="Output shown"
            value={def.key}
            onChange={setKey}
            options={outputs.map((o) => ({ value: o.key, label: o.key === 'L4.fixedPsi' ? 'L4 fixed ψ' : o.key === 'provenance.cycle' ? 'L4 cycle' : o.key === 'team.chemistryValue' ? 'Team C value' : o.key, title: o.label }))}
          />
        }
      >
        <Histogram
          title={`${def.label}: ${res.draws} draws`}
          subtitle={`${u}, per m² of reef footprint; + = removal from the atmosphere, − = release. P(removal > 0) = ${pct(s.pRemoval)}; 95% interval ${fmtSigned(conv(s.p2_5), 3)} to ${fmtSigned(conv(s.p97_5), 3)}. Seed ${res.seed}.`}
          values={values}
          xLabel={`${def.key} (+ = removal)`}
          unit={u}
          bins={40}
          markers={[
            { value: 0, label: '0' },
            { value: conv(s.p2_5), label: '2.5%', dash: '4 3' },
            { value: conv(s.p50), label: 'median' },
            { value: conv(s.p97_5), label: '97.5%', dash: '4 3' },
            { value: conv(det), label: 'deterministic', dash: '1.5 3' },
          ]}
          exportName={`${pre}reef-mc-${def.key}_${tag}`}
          footnote={
            <>
              {def.description} Every draw recomputes β, ψ and τ_eq in all 12 months from the sampled water (ψ is never sampled). The share of draws above 0 describes the
              assumed input ranges, several of them MISSING in the literature; it is not a measured probability.
            </>
          }
        />
      </Card>

      <Card
        title="Percentiles of every ledger output"
        lede={`Per m² of reef footprint. Atmospheric rows: + = removal; Fodrie’s F: + = source; stocks are storage. ${table.omitted.length ? `Not applicable in this run (omitted): ${table.omitted.join(', ')}.` : ''}`}
        tools={
          <>
            <button
              type="button"
              className="btn btn--small"
              onClick={() => downloadText(toCSV(percentileCsv(table.rows, res)), `${pre}reef-mc-percentiles_${tag}_${fileStamp()}.csv`, 'text/csv;charset=utf-8')}
            >
              Percentiles (CSV)
            </button>
            <button
              type="button"
              className="btn btn--small"
              onClick={() => downloadText(toCSV(drawsCsv(res)), `${pre}reef-mc-draws_${tag}_${fileStamp()}.csv`, 'text/csv;charset=utf-8')}
              title="Every draw: sampled inputs and all outputs, full precision"
            >
              All draws (CSV)
            </button>
          </>
        }
      >
        <PercentileTable rows={table.rows} unit={unit} />
      </Card>

      {res.failed > 0 ? (
        <Callout tone="warn" title={`${res.failed} draw(s) could not be evaluated (their outputs are excluded)`}>
          <ul>
            {res.failures.map((f) => (
              <li key={f.draw}>
                Draw {f.draw + 1}: {f.message}
              </li>
            ))}
          </ul>
        </Callout>
      ) : null}
      <p className="rf-table__foot">
        {res.rng} Computed in {formatNumber(res.elapsedMs / 1000, { sig: 3 })} s ({outcome.mode === 'worker' ? 'background worker' : 'main thread'}).
      </p>
    </div>
  );
}
