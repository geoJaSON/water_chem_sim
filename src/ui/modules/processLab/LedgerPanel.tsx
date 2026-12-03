/**
 * Ledger of the lab bench: every step with the water after it and the CO₂ exchanged with the air in that step;
 * running totals (realised to date, potential if the water equilibrated now, committed = both); and, kept separate,
 * the stored-carbon ledger (CaCO₃, organic C, captured CO₂) and the buried reduced sulfur. Undo, redo, reset, CSV.
 */
import { useId, useState } from 'react';
import { Callout, Explain } from '../../components';
import { Flag } from './parts';
import { downloadCsv } from '../../charts';
import { formatNumber, formatSci } from '../../lib/format';
import { abovePrecipitationPH, committedAir, labTotals, ledgerCsvRows, PRECIPITATION_PH_TOTAL, type ExportMeta, type LabRun } from './logic/lab';
import { Exchange, f1, f2, f3, signed, TERMS, VerdictTag } from './parts';

interface Props {
  run: LabRun;
  /** actions in the lab (may be more than the applied steps when a step failed) */
  actionCount: number;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onRemoveFailed: (index: number) => void;
  exportMeta: ExportMeta;
  scaleLabel: string;
}

export function LedgerPanel({ run, actionCount, canRedo, onUndo, onRedo, onReset, onRemoveFailed, exportMeta, scaleLabel }: Props) {
  const id = useId().replace(/[^\w-]/g, '');
  const [status, setStatus] = useState<string | null>(null);
  const t = labTotals(run);
  const last = run.steps[run.steps.length - 1];
  const M = t.massFactor;
  const perInitial = M === 1 ? 'µmol/kg' : 'µmol per kg of initial water';
  const mixSteps = run.steps.filter((s) => s.mix);
  const highPH = run.steps.filter((s) => abovePrecipitationPH(s.chem));

  const onCsv = () => {
    downloadCsv(ledgerCsvRows(run, exportMeta), 'process-lab-ledger');
    setStatus('Ledger CSV downloaded.');
  };

  return (
    <section className="pl-panel pl-ledger" aria-labelledby={`${id}-h`}>
      <div className="pl-ledger__head">
        <h3 id={`${id}-h`} className="pl-panel__title">
          Ledger
        </h3>
        <div className="pl-ledger__tools" role="group" aria-label="Ledger actions">
          <button type="button" className="btn btn--small" onClick={onUndo} disabled={actionCount === 0} title="Remove the last step">
            Undo
          </button>
          <button type="button" className="btn btn--small" onClick={onRedo} disabled={!canRedo} title="Re-apply the last undone step">
            Redo
          </button>
          <button
            type="button"
            className="btn btn--small"
            onClick={onReset}
            disabled={actionCount === 0}
            title="Back to the starting water; Redo restores the steps one by one"
          >
            Reset
          </button>
          <button type="button" className="btn btn--small" onClick={onCsv}>
            Export CSV
          </button>
          <span className="pl-status" role="status">
            {status}
          </span>
        </div>
      </div>

      {run.failed ? (
        <Callout tone="warn" title={`Step ${run.failed.actionIndex + 1} cannot be applied to this water`}>
          <p>{run.failed.message}</p>
          <p>
            {actionCount - run.failed.actionIndex - 1 > 0
              ? `The ${actionCount - run.failed.actionIndex - 1} later step(s) are kept but not applied. `
              : ''}
            <button type="button" className="btn btn--small" onClick={() => onRemoveFailed(run.failed!.actionIndex)}>
              Remove this step
            </button>
          </p>
        </Callout>
      ) : null}

      <div className="pl-ledgers">
        <div className="pl-ledgerbox" aria-label="Atmospheric CO₂ ledger">
          <h4 className="pl-ledgerbox__title">
            Air–sea CO₂ <span className="muted">(+ = into the water)</span>
          </h4>
          <dl className="pl-dl">
            <dt>Realised to date</dt>
            <dd>
              <Exchange value={t.realized} unit={perInitial} />
            </dd>
            <dt>If the water equilibrated now</dt>
            <dd>
              <Exchange value={t.potential} unit={perInitial} />
            </dd>
            <dt>
              Committed (realised + potential)
              <Explain entry={TERMS.committed} />
            </dt>
            <dd>
              <Exchange value={t.committed} unit={perInitial} strong /> <VerdictTag value={t.committed} />
            </dd>
          </dl>
          <p className="field__hint">
            Committed exchange is realised over weeks to months and may happen downstream (synthesis B3, B5); it is evaluated at the current
            temperature and the lab atmosphere.
          </p>
        </div>
        <div className="pl-ledgerbox" aria-label="Stored carbon ledger">
          <h4 className="pl-ledgerbox__title">
            Stored carbon and buried sulfur <span className="muted">(stocks, not atmospheric removal)</span>
            <Explain entry={TERMS.stored} />
          </h4>
          <dl className="pl-dl">
            <dt>CaCO₃ (net precipitated)</dt>
            <dd>
              {f2(t.caco3)} {perInitial} C
            </dd>
            <dt>Organic C (net fixed − remineralised)</dt>
            <dd>
              {f2(t.organic)} {perInitial} C
            </dd>
            <dt>Captured CO₂ (gas stream)</dt>
            <dd>
              {f2(t.captured)} {perInitial} C
            </dd>
            <dt>Reduced S buried (FeS₂, FeS; net of re-oxidation)</dt>
            <dd>
              {f2(t.reducedS)} {perInitial} S
            </dd>
            {t.imported !== 0 ? (
              <>
                <dt>DIC brought in by mixing</dt>
                <dd>
                  {f2(t.imported)} {perInitial} C
                </dd>
              </>
            ) : null}
          </dl>
          <p className="field__hint">
            Carbon balance DIC·M − DIC₀ − (air − captured − CaCO₃ − organic + imported) = {formatSci(t.closure, 2)} µmol/kg
            {M !== 1 ? `; M = ${formatNumber(M, { sig: 6 })} kg of current water per kg of initial water` : ''}. Whether any stock is
            permanent, and additional to a no-reef counterfactual, is not something the chemistry can decide.
          </p>
        </div>
      </div>

      <div className="table-scroll pl-ledger__table">
        <table className="data-table">
          <caption className="visually-hidden">Ledger steps</caption>
          <thead>
            <tr>
              <th scope="col" className="n">
                #
              </th>
              <th scope="col">Step</th>
              <th scope="col" className="n">
                T °C
              </th>
              <th scope="col" className="n">
                S
              </th>
              <th scope="col" className="n">
                TA
              </th>
              <th scope="col" className="n">
                DIC
              </th>
              <th scope="col" className="n">
                pH
              </th>
              <th scope="col" className="n">
                pCO₂
              </th>
              <th scope="col" className="n">
                Ω ca
              </th>
              <th scope="col" className="n">
                Ω ar
              </th>
              <th scope="col" className="n" title="CO₂ exchanged with the air during this step, + = into the water">
                Air this step
              </th>
              <th scope="col" className="n" title="Realised to date + potential of the water after this step, + = into the water">
                Committed
              </th>
            </tr>
            <tr className="pl-ledger__units">
              <th />
              <th />
              <th />
              <th />
              <th className="n">µmol/kg</th>
              <th className="n">µmol/kg</th>
              <th className="n">{scaleLabel.replace(' scale', '')}</th>
              <th className="n">µatm</th>
              <th />
              <th />
              <th className="n">+ into water</th>
              <th className="n">+ into water</th>
            </tr>
          </thead>
          <tbody>
            {run.steps.map((s) => (
              <tr key={s.index} className={s === last && run.steps.length > 1 ? 'is-current' : undefined}>
                <td className="n">{s.index}</td>
                <th scope="row" className="pl-ledger__label">
                  {s.label}
                </th>
                <td className="n">{formatNumber(s.state.temperature, { sig: 5 })}</td>
                <td className="n">{formatNumber(s.state.salinity, { sig: 5 })}</td>
                <td className="n">{f1(s.state.alkalinity)}</td>
                <td className="n">{f1(s.state.dic)}</td>
                <td className="n">{s.chem ? s.chem.pH.toFixed(4) : '—'}</td>
                <td className="n">{s.chem ? f1(s.chem.pCO2) : '—'}</td>
                <td className="n">{s.chem ? f3(s.chem.omegaCalcite) : '—'}</td>
                <td className="n">{s.chem ? f3(s.chem.omegaAragonite) : '—'}</td>
                <td className="n">{s.index === 0 ? '' : f2(s.change.air)}</td>
                <td className="n">{f2(committedAir(s))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="field__hint">
        State columns are per kg of the water at that step; exchange columns are per kg of the initial water. Full precision, nutrients, O₂
        and the stored pools are in the CSV.
      </p>
      {mixSteps.length > 0 ? (
        <div className="pl-ledgerbox" aria-label="Mixing steps">
          <h4 className="pl-ledgerbox__title">
            Mixing steps: where the committed change comes from <span className="muted">(µmol per kg of initial water, + = into the water)</span>
          </h4>
          <ul className="pl-bullets">
            {mixSteps.map((s) => (
              <li key={s.index}>
                Step {s.index}: {signed(s.mix!.importedDisequilibrium + s.mix!.nonLinearity, 2)} in total, of which{' '}
                {signed(s.mix!.importedDisequilibrium, 2)} brought in as the end-member’s own disequilibrium ((DIC<sub>eq</sub> − DIC) × mass
                added) and {signed(s.mix!.nonLinearity, 2)} created by mixing waters of different TA, T or S.
              </li>
            ))}
          </ul>
          <p className="field__hint">
            Mixing conserves the DIC deficit × mass only between waters of the same TA, T and S (synthesis B6 rule 1). Between waters that differ,
            DIC in equilibrium with the air is not linear in TA, T and S, so mixing two air-equilibrated waters can itself commit an exchange; that
            part is a property of the mixing, not of any process applied earlier.
          </p>
        </div>
      ) : null}
      {highPH.length > 0 ? (
        <ul className="pl-flags">
          <Flag kind="note">
            {highPH.map((s) => `${s.index === 0 ? 'Starting water' : `Step ${s.index}`} (pH_T ${s.chem?.pHTotal?.toFixed(2)})`).join(', ')}: total-scale pH above{' '}
            {PRECIPITATION_PH_TOTAL}, where Mg minerals (brucite, artinite) can precipitate and remove TA (−2 per Mg(OH)₂; synthesis D5, P23;
            Hooper et al. 2025 p.4). The lab does not model precipitation; any that occurred would lower the committed value shown (less uptake
            or more release).
          </Flag>
        </ul>
      ) : null}
    </section>
  );
}
