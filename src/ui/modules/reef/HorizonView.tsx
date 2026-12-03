/**
 * Realisation by horizon and by month. For each of Halloran et al.'s (2025, p.7) reporting horizons (days–weeks,
 * months, years, centuries) the view shows the committed effect realised in the air within that time of each monthly
 * change, in the ledger's linear box: locally with the decay rate 1/τ_eq + 1/τ_res, downstream as the export convolved
 * with downstream equilibration for at most the time at the surface (views.ts realisedWithin). The ledger's own L3
 * (steady split, independent of the horizon) and L5b (export treated as immediate, from a re-run with the horizon
 * parameter at each value) are listed beside it; they are the t → ∞ limits of the time-limited columns. The part held
 * in a closed box with no gas transfer (Lheld) is never realised: it is listed only when it is not 0. Monthly
 * equilibration states (ψ, τ_eq, local fraction) come from the same run; months whose water lies outside a sampled
 * series are marked "not measured".
 */
import { useMemo } from 'react';
import { YEAR_DAYS, type ReefModelInput, type ReefModelResult } from '../../../models/reef';
import { BarChart, LineChart, seriesColor, type LineSeries } from '../../charts';
import { Callout } from '../../components';
import { attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { Card } from './common';
import { MonthsTable, type Scale } from './LedgersView';
import { fmtSigned, pct } from './units';
import { horizonSweep, outsideRule } from './views';

/** y values kept where `keep` is true, NaN elsewhere (the chart lifts the pen at NaN). */
function masked(ys: readonly number[], keep: readonly boolean[]): number[] {
  return ys.map((y, i) => (keep[i] ? y : Number.NaN));
}

export function HorizonView({ r, input, scale }: { r: ReefModelResult; input: Omit<ReefModelInput, 'values' | 'detail'>; scale: Scale }) {
  const sweep = useMemo(() => attempt(() => horizonSweep(input, r.values)), [input, r.values]);
  const ts = r.values.t_surface;
  const months = r.months;
  // committed flux held in a closed box with no gas transfer: never realised at any horizon
  const held = r.atmospheric.Lheld;
  const heldNote = held !== 0 ? ` ${fmtSigned(scale.of(held))} ${scale.label} of L4 is held in the closed box with no gas transfer and is never realised.` : '';
  const x = months.map((m) => m.midDay);
  const psi = months.map((m) => m.psi);
  const psiIn = months.map((m) => m.psiInSitu);
  // ψ at equilibration uses T_eq and S; ψ in situ uses T and S (REEF-6: not measured outside a sampled series)
  const eqOut = months.map((m) => m.outsideData.temperatureEq || m.outsideData.salinity);
  const inOut = months.map((m) => m.outsideData.temperature || m.outsideData.salinity);
  const anyOut = eqOut.some(Boolean) || inOut.some(Boolean);
  const psiSeries: LineSeries[] = [
    { id: 'psi', label: 'ψ at equilibration (accounting)', x, y: masked(psi, eqOut.map((o) => !o)), color: seriesColor(1), markers: true },
    { id: 'psiInSitu', label: 'ψ in situ (contrast)', x, y: masked(psiIn, inOut.map((o) => !o)), color: seriesColor(2), dash: '6 4', markers: true },
  ];
  if (anyOut) {
    psiSeries.push(
      { id: 'psiNotMeasured', label: 'ψ at equilibration, water not measured', x, y: masked(psi, eqOut), color: seriesColor(1), dash: '1.5 3.5', width: 1.5, markers: true },
      { id: 'psiInSituNotMeasured', label: 'ψ in situ, water not measured', x, y: masked(psiIn, inOut), color: seriesColor(2), dash: '1.5 3.5', width: 1.5, markers: true },
    );
  }
  return (
    <div className="rf-results">
      <Card
        title="Realisation by accounting horizon"
        lede={`${scale.label}, ${scale.basisLabel}; + = removal. Realised within a horizon = the exchange with the air that has happened within that time of each monthly change: locally, L3(t), and downstream, L5b(t). The rest of L4 is still pending at that time (in the box, downstream, or subducted).`}
      >
        {sweep.ok ? (
          <>
            <BarChart
              title="Committed effect realised in the air within each horizon"
              subtitle={`${scale.label}; L3(t) + L5b(t) within each horizon of each monthly change; L4 committed = ${fmtSigned(scale.of(r.atmospheric.L4))}. Time at the surface before subduction t_s = ${formatNumber(ts, { sig: 4 })} d.`}
              data={sweep.value.map((h) => ({
                label: h.label,
                value: scale.of(h.realized),
                note: `${h.band}; ${pct(h.fraction)} of L4 realised (local ${fmtSigned(scale.of(h.localWithin))}, downstream ${fmtSigned(scale.of(h.downstreamWithin))})`,
              }))}
              orientation="vertical"
              valueLabel="L3(t) + L5b(t) (+ = removal)"
              unit={scale.label}
              exportName="reef-realisation-by-horizon"
              footnote={
                <>
                  Linear well-mixed box of the ledger, month by month: a change decays with 1/τ_eq + 1/τ_res, so L3(t) = Σ L4_m·f_local,m·(1 − e^(−t(1/τ_eq,m + 1/τ_res)));
                  what is flushed out equilibrates downstream with τ_eq,down for at most t_s at the surface (export convolved with downstream equilibration).
                  As t grows these tend to the ledger’s L3 and L5b (table).{heldNote}
                </>
              }
            />
            <div className="table-scroll">
              <table className="data-table rf-table">
                <caption className="visually-hidden">Realisation by horizon</caption>
                <thead>
                  <tr>
                    <th scope="col">Horizon</th>
                    <th scope="col">Halloran band</th>
                    <th scope="col" className="n">
                      L3(t) local within
                    </th>
                    <th scope="col" className="n">
                      L5b(t) downstream within
                    </th>
                    <th scope="col" className="n">
                      Realised (L3(t) + L5b(t))
                    </th>
                    <th scope="col" className="n">
                      Share of L4
                    </th>
                    <th scope="col" className="n">
                      Not yet realised
                    </th>
                    <th scope="col" className="n">
                      Ledger L3 (steady split)
                    </th>
                    <th scope="col" className="n">
                      Ledger L5b (horizon parameter)
                    </th>
                    {held !== 0 ? (
                      <th scope="col" className="n">
                        Ledger Lheld (held in the box, never realised)
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {sweep.value.map((h) => (
                    <tr key={h.id}>
                      <th scope="row">{h.label}</th>
                      <td>{h.band}</td>
                      <td className="n">{fmtSigned(scale.of(h.localWithin))}</td>
                      <td className="n">{fmtSigned(scale.of(h.downstreamWithin))}</td>
                      <td className="n">{fmtSigned(scale.of(h.realized))}</td>
                      <td className="n">{pct(h.fraction)}</td>
                      <td className="n">{fmtSigned(scale.of(h.notRealized))}</td>
                      <td className="n">{fmtSigned(scale.of(h.L3))}</td>
                      <td className="n">{fmtSigned(scale.of(h.L5b))}</td>
                      {held !== 0 ? <td className="n">{fmtSigned(scale.of(h.Lheld))}</td> : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="rf-table__foot">
              The ledger’s L3 is the steady monthly split τ_res/(τ_res + τ_eq): every local exchange, whenever it happens, so it does not depend on the
              horizon. Its L5b treats the export as immediate and lets it equilibrate for min(t_s, horizon). The time-limited columns follow each change over
              time, on the scale of τ_eq (annual mean {formatNumber(r.summary.tauEqMean, { sig: 3 })} d) and τ_res ({formatNumber(r.values.tau_res, { sig: 3 })} d);
              as t → ∞ they reach the ledger’s L3 and L5b (with t_s in place of min(t_s, horizon)).
              {held !== 0
                ? ' Lheld, the part held in a closed box with no gas transfer, neither equilibrates nor leaves: it stays in “not yet realised” at every horizon.'
                : ''}{' '}
              The current horizon parameter is {formatNumber(r.values.horizon, { sig: 4 })} yr ({formatNumber(r.values.horizon * YEAR_DAYS, { sig: 4 })} d).
              The box-model tab shows the time course explicitly.
            </p>
          </>
        ) : (
          <Callout tone="error" title="The horizon runs failed">
            {sweep.error}
          </Callout>
        )}
      </Card>

      <div className="rf-charts">
        <LineChart
          title="ψ by month"
          subtitle={`mol CO₂ released per mol CaCO₃ precipitated once pCO₂ re-equilibrates. At the equilibration state (used for accounting) and in situ (contrast only).${
            anyOut ? ` Dotted: months whose water lies outside the sampled series (not measured; ${outsideRule(input.scenario)}).` : ''
          }`}
          series={psiSeries}
          xLabel="Day of year (month centres)"
          yLabel="ψ (mol/mol)"
          exportName="reef-psi-by-month"
        />
        <LineChart
          title="Committed effect by month"
          subtitle={`mol C m⁻² of reef footprint per month; + = removal. Split into realised locally and exported${held !== 0 ? ', and held in the closed box (no gas transfer)' : ''}.`}
          series={[
            { id: 'L4', label: 'L4 committed', x, y: months.map((m) => r.atmospheric.monthly.L4[m.index]), markers: true, unit: 'mol C/m²' },
            { id: 'L3', label: 'L3 realised locally', x, y: months.map((m) => r.atmospheric.monthly.L3[m.index]), dash: '6 4', unit: 'mol C/m²' },
            { id: 'L5', label: 'L5 exported', x, y: months.map((m) => r.atmospheric.monthly.L5[m.index]), dash: '1.5 3.5', unit: 'mol C/m²' },
            ...(held !== 0
              ? [{ id: 'Lheld', label: 'Held in the box (never realised)', x, y: months.map((m) => r.atmospheric.monthly.Lheld[m.index]), dash: '8 3 2 3', unit: 'mol C/m²' }]
              : []),
          ]}
          references={[{ orientation: 'y', value: 0 }]}
          includeZero
          xLabel="Day of year (month centres)"
          yLabel="mol C m⁻² per month (+ = removal)"
          exportName="reef-ledger-by-month"
        />
      </div>

      <Card
        title="Monthly equilibration state"
        lede={`Temperatures, ψ, gas transfer and the realised/exported${held !== 0 ? '/held' : ''} split of every month (the deterministic run).`}
      >
        <MonthsTable r={r} scenario={input.scenario} />
      </Card>
    </div>
  );
}
