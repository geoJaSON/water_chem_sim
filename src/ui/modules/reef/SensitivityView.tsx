/**
 * Sensitivity panel (docs/REEF_MODEL.md §6), from the last Monte Carlo run: one-at-a-time tornado (p10 → p90), Spearman
 * rank correlations over the draws, and the sign-flip table that highlights MISSING inputs whose range alone changes
 * the sign of the median outcome. All three are computed by src/models/reef/sensitivity.ts (in the worker).
 */
import { useMemo, useState } from 'react';
import { BarChart, TornadoChart } from '../../charts';
import { Callout, Explain, Segmented } from '../../components';
import { toCSV } from '../../lib/csv';
import { downloadText, fileStamp, safeFilename } from '../../lib/download';
import { formatNumber } from '../../lib/format';
import { Card } from './common';
import { REEF_GLOSSARY } from './glossary';
import { SENSITIVITY_TARGETS, type McOutcome, type SensitivityTarget } from './runners';
import type { UnitId } from './state';
import { fmtSigned, inUnit, pct, UNITS } from './units';
import { outputDef, signFlipView, spearmanView, tornadoView } from './views';

const TARGET_LABEL: Record<SensitivityTarget, string> = { L4: 'L4 committed', L3: 'L3 realised locally', L7: 'L7 durable' };

export function SensitivityView({ outcome, unit, stale }: { outcome: McOutcome | null; unit: UnitId; stale: boolean }) {
  const [target, setTarget] = useState<SensitivityTarget>('L4');
  const u = UNITS[unit].label;
  const data = useMemo(() => {
    if (!outcome) return null;
    const s = outcome.scenario;
    const t = outcome.tornado[target];
    return {
      tornado: t ? tornadoView(t, s, (x) => inUnit(x, unit)) : null,
      tornadoRaw: t ?? null,
      flips: signFlipView(outcome.signFlip[target] ?? [], s),
      spearman: spearmanView(outcome.spearman[target] ?? [], s),
    };
  }, [outcome, target, unit]);
  if (!outcome || !data) return <p className="rf-empty">The sensitivity analyses come with the Monte Carlo: run it on the Monte Carlo tab.</p>;
  const def = outputDef(target);
  const missingFlips = data.flips.filter((r) => r.missingFlip);
  const otherFlips = data.flips.filter((r) => r.flips && !r.missingFlip);
  // named after the scenario the draws were made for, prefixed "stale_" when the inputs have changed since (as the Monte Carlo files)
  const pre = stale ? 'stale_' : '';
  const tag = `${safeFilename(outcome.scenario.id)}_${target}_seed${outcome.result.seed}`;
  const flipCsv = () =>
    downloadText(
      toCSV([
        ['parameter', 'symbol', 'status', 'P_removal_bottom_quintile', 'P_removal_top_quintile', 'difference', 'flips', 'n_bottom', 'n_top'],
        ...data.flips.map((r) => [r.paramId, r.symbol, r.status, r.pRemovalBottom, r.pRemovalTop, r.difference, r.flips, r.nBottom, r.nTop]),
      ]),
      `${pre}reef-signflip_${tag}_${fileStamp()}.csv`,
      'text/csv;charset=utf-8',
    );
  const spearmanTop = data.spearman.filter((r) => Number.isFinite(r.rho)).slice(0, 15);
  return (
    <div className={`rf-results${stale ? ' rf-isstale' : ''}`}>
      <div className="rf-switch">
        <span className="rf-switch__label">Output analysed</span>
        <Segmented<SensitivityTarget>
          ariaLabel="Output analysed"
          value={target}
          onChange={setTarget}
          options={SENSITIVITY_TARGETS.map((t) => ({ value: t, label: TARGET_LABEL[t], title: outputDef(t)?.description }))}
        />
      </div>

      <Callout tone={missingFlips.length ? 'warn' : 'info'} title={missingFlips.length ? `MISSING inputs whose range flips the sign of ${target}` : `No single MISSING input flips the median sign of ${target}`}>
        {missingFlips.length ? (
          <>
            With the input in its bottom vs its top fifth of the draws, P(net removal &gt; 0) crosses 0.5 for:{' '}
            <strong>{missingFlips.map((r) => `${r.label} (${r.symbol})`).join('; ')}</strong>. These are user-set ranges with no source in the literature corpus:
            the sign of the result depends on them.
          </>
        ) : (
          <>Across the draws, no MISSING input moves P(net removal &gt; 0) across 0.5 between its bottom and top fifth; see the tornado and Spearman ranks for magnitudes.</>
        )}
        {otherFlips.length ? <> Sourced inputs that also flip it: {otherFlips.map((r) => `${r.label} (${r.symbol})`).join('; ')}.</> : null}
      </Callout>

      {data.tornado ? (
        <TornadoChart
          title={`One-at-a-time sensitivity of ${TARGET_LABEL[target]}`}
          subtitle={`${u}, per m² of reef footprint; + = removal. Each input from its 10th to its 90th percentile, all others at their medians (base ${fmtSigned(data.tornado.base)}).`}
          data={data.tornado.rows}
          base={data.tornado.base}
          xLabel={`${target} (+ = removal)`}
          unit={u}
          lowLabel="Input at its 10th percentile"
          highLabel="Input at its 90th percentile"
          maxRows={15}
          exportName={`${pre}reef-tornado_${tag}`}
          footnote={
            <>
              <Explain entry={REEF_GLOSSARY.tornado} /> “(MISSING)” marks inputs with no source in the corpus.{' '}
              {data.tornado.rows.filter((r) => r.signChange).length} input(s) change the sign between their two ends:{' '}
              {data.tornado.rows
                .filter((r) => r.signChange)
                .map((r) => r.label)
                .join(', ') || 'none'}
              .
              {data.tornadoRaw && data.tornadoRaw.rows.some((r) => r.error) ? ` Some runs failed: ${data.tornadoRaw.rows.filter((r) => r.error).map((r) => `${r.paramId} (${r.error})`).join('; ')}.` : ''}
            </>
          }
        />
      ) : (
        <p className="rf-empty">No tornado was computed for this output.</p>
      )}

      <Card
        title={
          <>
            Sign-flip table <Explain entry={REEF_GLOSSARY.signFlip} />
          </>
        }
        lede={`P(net removal > 0) of ${target} among draws with each input in its bottom and top fifth (quintile). Highlighted rows: MISSING inputs that flip the median sign.`}
        tools={
          <button type="button" className="btn btn--small" onClick={flipCsv}>
            Table (CSV)
          </button>
        }
      >
        <div className="table-scroll rf-scroll">
          <table className="data-table rf-table">
            <caption className="visually-hidden">Sign-flip table for {target}</caption>
            <thead>
              <tr>
                <th scope="col">Input</th>
                <th scope="col">Status</th>
                <th scope="col" className="n">P(removal), bottom fifth</th>
                <th scope="col" className="n">P(removal), top fifth</th>
                <th scope="col" className="n">Difference</th>
                <th scope="col">Flips sign</th>
                <th scope="col" className="n">n</th>
              </tr>
            </thead>
            <tbody>
              {data.flips.map((r) => (
                <tr key={r.paramId} className={r.missingFlip ? 'rf-row--flip' : undefined}>
                  <th scope="row">
                    {r.label} <span className="rf-cellnote">{r.symbol}</span>
                  </th>
                  <td>{r.missing ? <span className="rf-status rf-status--ma">MISSING</span> : r.status}</td>
                  <td className="n">{pct(r.pRemovalBottom)}</td>
                  <td className="n">{pct(r.pRemovalTop)}</td>
                  <td className="n">{formatNumber(100 * r.difference, { decimals: 1 })} pts</td>
                  <td>{r.flips ? (r.missingFlip ? 'yes · MISSING input' : 'yes') : 'no'}</td>
                  <td className="n">
                    {r.nBottom} / {r.nTop}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <BarChart
        title={`Spearman rank correlation with ${TARGET_LABEL[target]}`}
        subtitle={`Top ${spearmanTop.length} inputs by |ρ| over ${outcome.result.draws} draws; ρ > 0: higher input → more removal (or less release).`}
        data={spearmanTop.map((r) => ({ label: `${r.symbol}${r.missing ? ' (MISSING)' : ''}`, value: r.rho, note: `${r.label}; n = ${r.n}` }))}
        valueLabel="Spearman ρ"
        domain={[-1, 1]}
        formatValue={(x) => formatNumber(x, { decimals: 2 })}
        exportName={`${pre}reef-spearman_${tag}`}
        footnote={
          <>
            <Explain entry={REEF_GLOSSARY.spearman} /> {def?.description}
          </>
        }
      />
      <p className="rf-table__foot">Tornado and sign-flip results are per m² of reef footprint and follow the last Monte Carlo run (seed {outcome.result.seed}).</p>
    </div>
  );
}
