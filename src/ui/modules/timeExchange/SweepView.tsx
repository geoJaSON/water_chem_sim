import { useMemo } from 'react';
import { DASH, LineChart, seriesColor, type LineSeries } from '../../charts';
import { Callout, Explain } from '../../components';
import { formatNumber, formatSci } from '../../lib/format';
import { linearRealizedFraction } from './analysis';
import { TX_GLOSSARY } from './glossary';
import type { SweepOutcome } from './runner';

const fmt = (x: number | null | undefined, sig = 4) => formatNumber(x, { sig });
const pct = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? '—' : `${formatNumber(100 * x, { sig: 3 })} %`);

/** |basisFactor − 1| above which the linear expectation for the background as it is gets its own column. */
const BASIS_NOTE = 0.02;

/** Flushing comparison: the same scenario at several residence times (synthesis B5 table). */
export function SweepView({ outcome }: { outcome: SweepOutcome }) {
  const ok = useMemo(() => outcome.items.filter((i) => i.summary !== null), [outcome]);
  const failed = outcome.items.filter((i) => i.error !== null);
  const warned = ok.filter((i) => i.summary!.warnings.length > 0);
  const taus = ok.map((i) => i.summary!.tauEq).filter((x) => Number.isFinite(x) && x > 0);
  const meanTau = taus.length ? taus.reduce((s, x) => s + x, 0) / taus.length : Number.NaN;
  const spread = taus.length ? (Math.max(...taus) - Math.min(...taus)) / meanTau : 0;
  const showInSitu = ok.some((i) => Number.isFinite(i.summary!.basisFactor) && Math.abs(i.summary!.basisFactor - 1) > BASIS_NOTE);

  const vsTres = useMemo<LineSeries[]>(() => {
    const x = ok.map((i) => i.residenceTime);
    const lo = Math.min(...x);
    const hi = Math.max(...x);
    const grid = Array.from({ length: 121 }, (_, j) => lo + ((hi - lo) * j) / 120);
    const s: LineSeries[] = [
      {
        id: 'model',
        label: 'Box model: realised ÷ (realised + exported)',
        x,
        y: ok.map((i) => (i.summary!.split.value === null || i.summary!.split.mixedSigns ? Number.NaN : i.summary!.split.value)),
        color: seriesColor(1),
        markers: true,
      },
      { id: 'linear', label: 'Linear τ_res/(τ_res + τ_eq), each run’s τ_eq', x, y: ok.map((i) => i.summary!.linear), color: seriesColor(2), dash: DASH.dashed, markers: true },
    ];
    if (showInSitu) {
      s.push({
        id: 'linearInSitu',
        label: 'Linear, background in situ (× ψ_in/ψ_eq)',
        x,
        y: ok.map((i) => i.summary!.linearInSitu),
        color: seriesColor(3),
        dash: DASH.dashDot,
        markers: true,
      });
    }
    if (Number.isFinite(meanTau) && hi > lo) {
      s.push({
        id: 'curve',
        label: `Linear curve, τ_eq = ${fmt(meanTau, 3)} d (mean)`,
        x: grid,
        y: grid.map((tr) => linearRealizedFraction(tr, meanTau)),
        color: 'var(--chart-muted)',
        dash: DASH.dotted,
        width: 1.5,
      });
    }
    return s;
  }, [ok, meanTau, showInSitu]);

  const overTime = useMemo<LineSeries[]>(
    () =>
      ok.map((i, k) => ({
        id: `t${k}`,
        label: `τ_res = ${fmt(i.residenceTime)} d`,
        x: i.summary!.times,
        y: i.summary!.splitSeries,
        color: seriesColor(k + 1),
      })),
    [ok],
  );

  return (
    <section className="tx-card tx-sweep" aria-labelledby="tx-sweep-title">
      <h3 id="tx-sweep-title" className="tx-card__title">
        Flushing comparison <Explain entry={TX_GLOSSARY.linear} />
      </h3>
      <p className="tx-card__lede">
        The current scenario run at each residence time (inflow and receiving water as configured). Realised share = realised locally ÷ (realised
        locally + exported) at the end of each run; the linear expectation uses each run’s rate-averaged τ_eq of the counterfactual water.
      </p>
      {failed.length > 0 ? (
        <Callout tone="error" title="Some runs failed">
          <ul>
            {failed.map((i) => (
              <li key={i.residenceTime}>
                τ_res = {fmt(i.residenceTime)} d: {i.error}
              </li>
            ))}
          </ul>
        </Callout>
      ) : null}
      {warned.length > 0 ? (
        <Callout tone="warn" title="Model warnings in the comparison">
          <ul>
            {warned.flatMap((i) =>
              i.summary!.warnings.map((w, j) => (
                <li key={`${i.residenceTime}-${j}`}>
                  τ_res = {fmt(i.residenceTime)} d: {w}
                </li>
              )),
            )}
          </ul>
        </Callout>
      ) : null}
      {ok.length > 0 ? (
        <>
          <div className="table-scroll">
            <table className="data-table">
              <caption className="visually-hidden">Flushing comparison</caption>
              <thead>
                <tr>
                  <th scope="col" className="n">
                    τ_res (d)
                  </th>
                  <th scope="col" className="n">
                    τ_eq (d)
                  </th>
                  <th scope="col" className="n">
                    Realised locally
                  </th>
                  <th scope="col" className="n">
                    Exported
                  </th>
                  <th scope="col" className="n">
                    In the box at the end
                  </th>
                  <th scope="col" className="n">
                    Realised share
                  </th>
                  <th scope="col" className="n">
                    Linear expectation
                  </th>
                  {showInSitu ? (
                    <th scope="col" className="n">
                      Linear, background in situ
                    </th>
                  ) : null}
                  <th scope="col" className="n">
                    Realised downstream
                  </th>
                  <th scope="col" className="n">
                    Deferred (subducted)
                  </th>
                  <th scope="col" className="n">
                    Bookkeeping closure
                  </th>
                </tr>
              </thead>
              <tbody>
                {ok.map((i) => {
                  const s = i.summary!;
                  return (
                    <tr key={i.residenceTime}>
                      <td className="n">
                        {fmt(i.residenceTime)}
                        {s.warnings.length > 0 ? (
                          <span className="tx-warnmark" title={s.warnings.join('\n')} aria-label={`${s.warnings.length} model warning(s)`}>
                            {' '}
                            ⚠
                          </span>
                        ) : null}
                      </td>
                      <td className="n">{fmt(s.tauEq, 3)}</td>
                      <td className="n">{fmt(s.local)}</td>
                      <td className="n">{fmt(s.exported)}</td>
                      <td className="n">{fmt(s.inBox)}</td>
                      <td className="n">{s.split.value === null ? '—' : `${pct(s.split.value)}${s.split.mixedSigns ? ' *' : ''}`}</td>
                      <td className="n">{pct(s.linear)}</td>
                      {showInSitu ? <td className="n">{pct(s.linearInSitu)}</td> : null}
                      <td className="n">{s.downstreamRealizedByEnd === null ? '—' : fmt(s.downstreamRealizedByEnd)}</td>
                      <td className="n">{s.downstreamUnrealized === null ? '—' : fmt(s.downstreamUnrealized)}</td>
                      <td className="n">{formatSci(s.closureMaxRelative, 1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="tx-note">
            mol C m⁻², attributable (run − twin), + = into the water. {ok.some((i) => i.summary!.split.mixedSigns) ? '* parts of opposite sign: not a share. ' : ''}
            {warned.length > 0 ? '⚠ the run raised model warnings (listed above). ' : ''}
            {spread > 0.05 ? `τ_eq differs between runs by up to ${pct(spread)} of the mean (the twin water depends on flushing). ` : ''}
            The linear expectation assumes the background water is at air equilibrium
            {showInSitu
              ? '; here it is not, so the share is scaled by ψ_in/ψ_eq (the in-situ column: the local flux follows the in-situ ψ while exports are booked at air equilibrium, synthesis B4).'
              : '.'}{' '}
            Bookkeeping closure holds by construction and does not test the physics.
          </p>
          <div className="tx-charts tx-charts--two">
            <LineChart
              title="Realised share vs residence time"
              subtitle="Box model (end of run) and the linear expectation"
              series={vsTres}
              xLabel="Residence time τ_res (d)"
              yLabel="Share realised in the box"
              yDomain={[0, 1]}
              exportName="time-exchange-flushing-comparison"
            />
            <LineChart
              title="Realised share over time"
              subtitle="realised ÷ (realised + exported) for each residence time"
              series={overTime}
              xLabel="Time (days)"
              yLabel="Share realised in the box"
              yDomain={[0, 1]}
              exportName="time-exchange-flushing-share-over-time"
              footnote="In the linear limit each line is flat at τ_res/(τ_res + τ_eq) from the first exchange onward when the background water is at air equilibrium; otherwise the share is scaled by ψ_in/ψ_eq."
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
