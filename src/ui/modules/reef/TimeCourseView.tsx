/**
 * Deterministic time course from the Module 3 box model (runReefBoxes): a reef box and a control box under the same
 * water, flushing, wind, temperature and atmosphere, integrated with the registry processes at the linear ledger's
 * monthly rates. Shows reef vs control pCO₂, the incremental flux and cumulative ledgers over the reported year, and
 * how far the integrated result agrees with the linear ledger (differences are reported, not hidden).
 */
import { useEffect, useState } from 'react';
import { MAX_AUTO_SPIN_UP_YEARS, SPIN_UP_TRANSIENT, YEAR_DAYS } from '../../../models/reef';
import { LineChart } from '../../charts';
import { Callout } from '../../components';
import { formatNumber } from '../../lib/format';
import { Card, JobStatus } from './common';
import type { BoxRunState } from './runners';
import { formatParamValue, parseParamText, type UnitId } from './state';
import { fmtSigned, inUnit, pct, UNITS } from './units';

export interface BoxSettings {
  /** null = the model default (runReefBoxes: from τ_res when flushed, 0 when closed) */
  spinUpYears: number | null;
}

const SPIN_UP_CHOICES = [0, 1, 2, 3, 5, 10, 20];
/** largest τ_res (d) for which the default spin-up is 1 year */
const ONE_YEAR_TAU = YEAR_DAYS / Math.log(1 / SPIN_UP_TRANSIENT);

export function TimeCourseView({
  box,
  onRun,
  onCancel,
  stale,
  blocked,
  settings,
  onSettings,
  areaFraction,
  presetFraction,
  presetNote,
  onAreaFraction,
  unit,
}: {
  box: BoxRunState;
  onRun: () => void;
  onCancel: () => void;
  stale: boolean;
  blocked: string | null;
  settings: BoxSettings;
  onSettings: (s: BoxSettings) => void;
  /** effective reef footprint ÷ box area */
  areaFraction: number;
  presetFraction: number;
  presetNote: string;
  onAreaFraction: (v: number | null) => void;
  unit: UnitId;
}) {
  const [fracText, setFracText] = useState(formatParamValue(areaFraction));
  const [fracErr, setFracErr] = useState<string | null>(null);
  useEffect(() => {
    setFracText((t) => (parseParamText(t, false) === areaFraction ? t : formatParamValue(areaFraction)));
  }, [areaFraction]);
  const running = box.status === 'running';
  const tc = box.result;
  const uCum = UNITS[unit].label.replace(' yr⁻¹', '');
  const conv = (x: number) => inUnit(x, unit);
  return (
    <div className="rf-results">
      <Card
        title="Box-model run (reef box vs control box)"
        lede="The deterministic scenario integrated in time with the Module 3 box model; the control box carries the counterfactual processes. Concentrations are per kg of box water, diluted by the reef’s share of the box; fluxes and ledgers are per m² of reef."
      >
        <div className="rf-runbar">
          <div className="rf-runbar__fields">
            <div className="field">
              <label className="field__label" htmlFor="rf-areafrac">
                Reef footprint ÷ receiving-box area
              </label>
              <div className="field__row">
                <input
                  id="rf-areafrac"
                  className="field__input"
                  type="text"
                  inputMode="decimal"
                  value={fracText}
                  aria-invalid={fracErr ? true : undefined}
                  onChange={(e) => {
                    const t = e.target.value;
                    setFracText(t);
                    const v = parseParamText(t, false);
                    if (v > 0 && v <= 1) {
                      setFracErr(null);
                      onAreaFraction(v === presetFraction ? null : v);
                    } else setFracErr('A number in (0, 1].');
                  }}
                  style={{ borderRadius: 'var(--radius)' }}
                />
              </div>
              {fracErr ? <span className="field__error">{fracErr}</span> : <span className="field__hint">Preset: {formatParamValue(presetFraction)}. {presetNote}</span>}
            </div>
            <label className="field">
              <span className="field__label">Spin-up before the reported year</span>
              <select
                className="select"
                value={settings.spinUpYears === null ? 'auto' : String(settings.spinUpYears)}
                onChange={(e) => onSettings({ spinUpYears: e.target.value === 'auto' ? null : Number(e.target.value) })}
              >
                <option value="auto">Model default (from τ_res; 0 if closed)</option>
                {SPIN_UP_CHOICES.map((n) => (
                  <option key={n} value={String(n)}>
                    {n} {n === 1 ? 'year' : 'years'}
                  </option>
                ))}
              </select>
              <span className="field__hint">
                The run starts from the ambient water. Model default for a flushed box: the fewest whole years after which less than{' '}
                {formatNumber(100 * SPIN_UP_TRANSIENT, { sig: 2 })}% of the start-up transient is left, e^(−years·365.25/τ_res) &lt; {SPIN_UP_TRANSIENT} (1 year up
                to τ_res ≈ {formatNumber(ONE_YEAR_TAU, { sig: 3 })} d), at most {MAX_AUTO_SPIN_UP_YEARS} years; a note says how much is left when that is not
                enough. A closed box has no periodic state: its first year is reported (0 years).
              </span>
            </label>
          </div>
          <div className="rf-runbar__row">
            <button type="button" className="btn btn--primary" disabled={running || !!blocked} onClick={onRun}>
              {running ? 'Running…' : 'Run box model'}
            </button>
            {running ? (
              <button type="button" className="btn btn--small" onClick={onCancel}>
                Cancel
              </button>
            ) : null}
            {areaFraction !== presetFraction ? (
              <button type="button" className="btn btn--small btn--quiet" onClick={() => onAreaFraction(null)}>
                Use the preset’s area fraction
              </button>
            ) : null}
            <span aria-live="polite">
              <JobStatus status={box.status} elapsedMs={box.elapsedMs} mode={box.mode} what="Box run" />
            </span>
          </div>
          {blocked ? <p className="field__error">{blocked}</p> : null}
          {stale && !running ? (
            <p className="rf-stale" role="status">
              Inputs changed since this run: run again to update it.
            </p>
          ) : null}
        </div>
      </Card>

      {box.status === 'error' ? (
        <Callout tone="error" title="The box model could not run this scenario">
          {box.error}
        </Callout>
      ) : null}

      {tc ? (
        <div className={stale ? 'rf-isstale' : undefined}>
          <Card title="Linear ledger vs integrated box model (reported year)" lede={`${UNITS[unit].label}, per m² of reef footprint; + = removal.`}>
            <div className="table-scroll">
              <table className="data-table rf-table">
                <caption className="visually-hidden">Agreement of the linear ledger with the box model</caption>
                <thead>
                  <tr>
                    <th scope="col">Ledger</th>
                    <th scope="col" className="n">Box model</th>
                    <th scope="col" className="n">Linear ledger</th>
                    <th scope="col" className="n">Box − linear</th>
                    <th scope="col" className="n">Relative to |L4|</th>
                  </tr>
                </thead>
                <tbody>
                  {(['L3', 'L4', 'L5', 'L5b'] as const).map((k) => (
                    <tr key={k} className={k === 'L4' ? 'rf-row--total' : undefined}>
                      <th scope="row">{k}</th>
                      <td className="n">{fmtSigned(conv(tc.box[k]))}</td>
                      <td className="n">{fmtSigned(conv(tc.linear[k]))}</td>
                      <td className="n">{fmtSigned(conv(tc.difference[k]))}</td>
                      <td className="n">{pct(tc.difference.relativeToL4[k])}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">L6 (deferred)</th>
                    <td className="n">{fmtSigned(conv(tc.box.L6))}</td>
                    <td className="n">{fmtSigned(conv(tc.linear.L6))}</td>
                    <td className="n">{fmtSigned(conv(tc.box.L6 - tc.linear.L6))}</td>
                    <td className="n">—</td>
                  </tr>
                  <tr>
                    <th scope="row">Held in the box (box: change over the year; linear: Lheld)</th>
                    <td className="n">{fmtSigned(conv(tc.box.boxPotentialChange))}</td>
                    <td className="n">{fmtSigned(conv(tc.linear.Lheld))}</td>
                    <td className="n">{fmtSigned(conv(tc.difference.Lheld))}</td>
                    <td className="n">{pct(tc.difference.relativeToL4.Lheld)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rf-table__foot">
              Box L4 = L3 + L5 + the change of the potential held in the box over the year; linear L4 = L3 + L5 + Lheld (held in a closed box with no gas
              transfer, never realised; 0 otherwise). Reef share of the box {formatNumber(tc.areaFraction, { sig: 3 })}; spin-up {tc.spinUpYears} yr from the
              ambient water ({tc.spinUpAuto ? 'model default' : 'chosen'};{' '}
              {Number.isFinite(tc.spinUpTransient)
                ? `${formatNumber(100 * tc.spinUpTransient, { sig: 2 })}% of the start-up transient left`
                : 'a closed box has no periodic state'}
              ). Differences come from the box’s single inflow water, its own equilibration temperature (no lag) and seasonal dynamics, not only from
              linearisation. Internal consistency {formatNumber(tc.consistency, { sci: 2 })} mol C m⁻².
            </p>
            {tc.warnings.length > 0 ? (
              <ul className="rf-list rf-list--flags">
                {tc.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : null}
          </Card>

          <div className="rf-charts">
            <LineChart
              title="Box pCO₂: reef box and control box"
              subtitle={`µatm, whole run (spin-up ${tc.spinUpYears} yr then the reported year); reef share of the box ${formatNumber(tc.areaFraction, { sig: 3 })}.`}
              series={[
                { id: 'reef', label: 'Reef box', x: tc.times, y: tc.pCO2Reef, unit: 'µatm' },
                { id: 'control', label: 'Control box', x: tc.times, y: tc.pCO2Control, unit: 'µatm', dash: '6 4' },
              ]}
              references={tc.spinUpYears > 0 ? [{ orientation: 'x', value: tc.times[tc.yearStart], label: 'reported year' }] : []}
              xLabel="Days since start"
              yLabel="pCO₂ (µatm)"
              exportName="reef-box-pco2"
              footnote="When the reef is a small share of the box the two curves overlap; their difference is shown below."
            />
            <LineChart
              title="Reef − control in the box water"
              subtitle="Per kg of box water (diluted by the reef’s share of the box)."
              series={[
                { id: 'dpco2', label: 'ΔpCO₂', x: tc.times, y: tc.dpCO2, unit: 'µatm' },
                { id: 'dta', label: 'ΔTA', x: tc.times, y: tc.dTA, unit: 'µmol/kg', axis: 'right' },
                { id: 'ddic', label: 'ΔDIC', x: tc.times, y: tc.dDIC, unit: 'µmol/kg', axis: 'right', dash: '6 4' },
              ]}
              references={[{ orientation: 'y', value: 0 }]}
              xLabel="Days since start"
              yLabel="ΔpCO₂ (µatm)"
              y2Label="ΔTA, ΔDIC (µmol/kg)"
              exportName="reef-box-anomaly"
            />
            <LineChart
              title="Incremental air–sea CO₂ flux (reef − control)"
              subtitle="mmol m⁻² d⁻¹ per m² of reef; + = into the water (removal from the atmosphere)."
              series={[{ id: 'flux', label: 'Flux (+ = removal)', x: tc.times, y: tc.flux, unit: 'mmol/m²/d' }]}
              references={[{ orientation: 'y', value: 0 }]}
              xLabel="Days since start"
              yLabel="mmol m⁻² d⁻¹ (+ = removal)"
              exportName="reef-box-flux"
            />
            <LineChart
              title="Cumulative ledgers over the reported year"
              subtitle={`${uCum} per m² of reef since the start of the reported year; + = removal. Lines at the linear ledger’s L3 and L4.`}
              series={[
                { id: 'local', label: 'Realised locally (L3)', x: tc.year.times.map((t) => t - tc.year.times[0]), y: tc.year.local.map(conv), unit: uCum },
                { id: 'exported', label: 'Exported unequilibrated (L5)', x: tc.year.times.map((t) => t - tc.year.times[0]), y: tc.year.exported.map(conv), unit: uCum, dash: '6 4' },
                { id: 'inbox', label: 'Potential held in the box (change)', x: tc.year.times.map((t) => t - tc.year.times[0]), y: tc.year.inBox.map(conv), unit: uCum, dash: '1.5 3.5' },
                { id: 'committed', label: 'Committed (L4)', x: tc.year.times.map((t) => t - tc.year.times[0]), y: tc.year.committed.map(conv), unit: uCum, width: 2.5 },
              ]}
              references={[
                { orientation: 'y', value: conv(tc.linear.L3), label: 'linear L3' },
                { orientation: 'y', value: conv(tc.linear.L4), label: 'linear L4' },
              ]}
              includeZero
              xLabel="Day of the reported year"
              yLabel={`${uCum} (+ = removal)`}
              exportName="reef-box-cumulative"
            />
          </div>
        </div>
      ) : box.status !== 'running' ? (
        <p className="rf-empty">Run the box model to see the time course (in the background: a fraction of a second, longer when a long τ_res needs a longer spin-up).</p>
      ) : null}
    </div>
  );
}
