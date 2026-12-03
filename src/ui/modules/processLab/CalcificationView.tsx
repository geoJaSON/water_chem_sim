/**
 * Calcification teaching sequence (synthesis A3 rule 4; E12; claims F2 and F3 of table F1):
 *   step 1, closed system: CaCO₃ precipitates, pCO₂ rises, nothing has left the water yet;
 *   step 2, equilibration: the water returns to its initial pCO₂ and ψ·G of CO₂ leaves it.
 * Three numbers side by side for the current water: the closed-system rise of [CO₂*] per mol CaCO₃ (Zeebe's "0.03"),
 * ψ, and 1 (the literal reading of the reaction). Every number comes from the engine.
 */
import { useMemo } from 'react';
import type { EngineOptions } from '../../../engine';
import { CM_PER_HOUR_TO_M_PER_DAY, engineNutrients, equilibrationTimescale } from '../../../processes';
import { BarChart, TaDicDiagram, fitRange } from '../../charts';
import { Callout, Explain, NumberField, Segmented } from '../../components';
import { attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { calcificationSequence, zeebeReference, type SequenceBasis } from './logic/analysis';
import type { LabAction, LabContext, LabStep } from './logic/lab';
import type { TeachSettings } from './logic/scenario';
import { parseNum } from './logic/util';
import { f1, f2, f3, f4, TERMS } from './parts';

interface Props {
  ctx: LabContext;
  current: LabStep;
  options: EngineOptions;
  settings: TeachSettings;
  update: (patch: Partial<TeachSettings>) => void;
  onAppend: (actions: LabAction[]) => void;
}

export function CalcificationView({ ctx, current, options, settings, update, onAppend }: Props) {
  const amount = parseNum(settings.amount);
  const depth = parseNum(settings.depth);
  const seq = useMemo(
    () => (amount > 0 ? attempt(() => calcificationSequence(current.state, amount, settings.basis, ctx)) : null),
    [amount, current, settings.basis, ctx],
  );
  const zeebe = useMemo(() => attempt(() => zeebeReference(options)), [options]);
  const nutrientsA = useMemo(() => {
    if (!seq?.ok) return {};
    try {
      return engineNutrients(seq.value.A, options);
    } catch {
      return {};
    }
  }, [seq, options]);
  const scale = PH_SCALE_LABEL[options.pHScale];

  const tau = useMemo(() => {
    if (!seq?.ok || !(depth > 0)) return null;
    return attempt(() =>
      [2, 5].map((k) => ({ k, tau: equilibrationTimescale(seq.value.C, k * CM_PER_HOUR_TO_M_PER_DAY, depth, options).tau })),
    );
  }, [seq, depth, options]);

  const append = () => {
    if (!seq?.ok) return;
    const list: LabAction[] = [];
    if (settings.basis === 'equilibrated' && Math.abs(current.potentialUptake) > 1e-6) list.push({ kind: 'equilibrate', fraction: 1 });
    list.push({ kind: 'process', processId: 'caco3_precipitation', extent: amount });
    list.push({ kind: 'equilibrate', fraction: 1 });
    onAppend(list);
  };

  return (
    <div className="pl-view">
      <div className="pl-view__intro">
        <p>
          What happens to CO₂ when CaCO₃ forms? Two steps with different timescales. <strong>Step 1</strong> is immediate and closed: TA falls by 2
          and DIC by 1 per mol CaCO₃, so pCO₂ rises, but no CO₂ has left the water. <strong>Step 2</strong> is gas exchange: the water returns to
          its initial pCO₂ and releases ψ mol CO₂ per mol CaCO₃, over weeks to months and possibly downstream (synthesis B3, B5).
        </p>
      </div>
      <div className="pl-controls">
        <NumberField label="CaCO₃ precipitated" unit="µmol/kg" value={settings.amount} onChange={(v) => update({ amount: v })} step={10} error={amount > 0 ? null : 'Must be greater than 0.'} />
        <div className="field">
          <span className="field__label">Start from</span>
          <Segmented<SequenceBasis>
            ariaLabel="Starting water for the sequence"
            value={settings.basis}
            onChange={(basis) => update({ basis })}
            options={[
              { value: 'equilibrated', label: 'current water, at air equilibrium', title: 'Initial pCO₂ = air pCO₂ (the atmospheric question)' },
              { value: 'asis', label: 'current water as it is', title: 'Initial pCO₂ = the water’s own pCO₂ (Frankignoulle’s definition)' },
            ]}
          />
        </div>
        <button type="button" className="btn" onClick={append} disabled={!seq?.ok}>
          Add these steps to the lab ledger
        </button>
      </div>
      {settings.basis === 'asis' && Math.abs(current.potentialUptake) > 0.05 ? (
        <Callout tone="info" title="This water is not at equilibrium with the lab air">
          Step 2 returns it to its own initial pCO₂ (Frankignoulle et al. 1994 definition of ψ). The lab ledger, if you add the steps, equilibrates
          with the air instead.
        </Callout>
      ) : null}

      {seq && !seq.ok ? (
        <Callout tone="error" title="The sequence cannot be computed for this water">
          {seq.error}
        </Callout>
      ) : null}

      {seq?.ok ? (
        <>
          <div className="pl-three" role="group" aria-label="Three numbers per mol CaCO₃">
            <div className="pl-three__item">
              <div className="pl-three__value">{f4(seq.value.closedDeltaCO2Instant)}</div>
              <div className="pl-three__label">
                Closed-system rise of [CO₂*] per mol CaCO₃ (Zeebe’s “≈0.03”)
                <Explain entry={TERMS.closedDeltaCO2} />
              </div>
              <div className="pl-three__sub">
                finite step of {formatNumber(amount, { sig: 4 })}: {f4(seq.value.closedDeltaCO2PerMol)}. Not released: still in the water.
              </div>
            </div>
            <div className="pl-three__item is-psi">
              <div className="pl-three__value">{f3(seq.value.psiInstant)}</div>
              <div className="pl-three__label">ψ: CO₂ released per mol CaCO₃ once pCO₂ is back to its initial value</div>
              <div className="pl-three__sub">
                finite step: {f3(seq.value.psiFinite)}; ψ = 2β − 1 with β = {f4(seq.value.betaA)}
              </div>
            </div>
            <div className="pl-three__item">
              <div className="pl-three__value">1</div>
              <div className="pl-three__label">Literal reading of Ca²⁺ + 2HCO₃⁻ → CaCO₃ + CO₂ + H₂O (no buffering)</div>
              <div className="pl-three__sub">overstates the release by a factor of {f2(1 / seq.value.psiInstant)} here (≈1/ψ)</div>
            </div>
          </div>

          <div className="pl-two">
            <div className="pl-steps">
              <table className="data-table">
                <caption className="visually-hidden">States of the sequence</caption>
                <thead>
                  <tr>
                    <th scope="col">State</th>
                    <th scope="col" className="n">TA</th>
                    <th scope="col" className="n">DIC</th>
                    <th scope="col" className="n">pH</th>
                    <th scope="col" className="n">pCO₂</th>
                    <th scope="col" className="n">CO₂*</th>
                    <th scope="col" className="n">Ω ca</th>
                    <th scope="col" className="n">To the air</th>
                  </tr>
                  <tr className="pl-ledger__units">
                    <th />
                    <th className="n">µmol/kg</th>
                    <th className="n">µmol/kg</th>
                    <th className="n">{scale.replace(' scale', '')}</th>
                    <th className="n">µatm</th>
                    <th className="n">µmol/kg</th>
                    <th />
                    <th className="n">µmol/kg</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ['A. Start', seq.value.A, seq.value.chemA, 0],
                      ['B. After step 1 (closed)', seq.value.B, seq.value.chemB, 0],
                      ['C. After step 2 (equilibrated)', seq.value.C, seq.value.chemC, seq.value.released],
                    ] as const
                  ).map(([label, w, c, out]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <td className="n">{f1(w.alkalinity)}</td>
                      <td className="n">{f1(w.dic)}</td>
                      <td className="n">{c.pH.toFixed(4)}</td>
                      <td className="n">{f1(c.pCO2)}</td>
                      <td className="n">{f2(c.CO2)}</td>
                      <td className="n">{f3(c.omegaCalcite)}</td>
                      <td className="n">{f2(out)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="field__hint">
                Step 2 holds pCO₂ at {f1(seq.value.pCO2Held)} µatm (state A) at constant TA. Released in step 2: {f2(seq.value.released)} µmol/kg ={' '}
                {f3(seq.value.psiFinite)} × {formatNumber(amount, { sig: 4 })}.
              </p>
              {tau?.ok ? (
                <p className="field__hint">
                  Illustrative e-folding time of step 2 for a well-mixed column of {formatNumber(depth, { sig: 3 })} m: {f1(tau.value[0].tau)} d at
                  k = 2 cm h⁻¹ and {f1(tau.value[1].tau)} d at k = 5 cm h⁻¹ (τ = h·DIC/(k·RF·[CO₂*]) at state C, synthesis B3, which uses this k
                  range; originally the critique’s assumption for O₂, CRIT G5b-5; k is MISSING for real sites). Flushing can carry the water away first (Time &amp; exchange tab).
                </p>
              ) : null}
              <NumberField label="Column depth for the timescale" unit="m" value={settings.depth} onChange={(v) => update({ depth: v })} step={0.5} className="pl-narrow" />
            </div>
            <BarChart
              title="Per mol CaCO₃: three different numbers"
              subtitle={`Current water at T ${formatNumber(seq.value.A.temperature, { sig: 4 })} °C, S ${formatNumber(seq.value.A.salinity, { sig: 4 })}; instantaneous values`}
              data={[
                { label: 'Closed-system Δ[CO₂*]', value: seq.value.closedDeltaCO2Instant, color: 'var(--series-4)', note: 'stays in the water until gas exchange' },
                { label: 'ψ (released after equilibration)', value: seq.value.psiInstant, color: 'var(--series-2)' },
                { label: 'Stoichiometric reading', value: 1, color: 'var(--chart-muted)' },
              ]}
              valueLabel="mol CO₂ per mol CaCO₃"
              domain={[0, 1]}
              formatValue={(v) => formatNumber(v, { sig: 3 })}
              exportName="calcification-three-numbers"
            />
          </div>

          <TaDicDiagram
            title="Calcification: closed step, then equilibration"
            exportName="calcification-sequence"
            conditions={{ temperature: seq.value.A.temperature, salinity: seq.value.A.salinity, pressure: 0 }}
            nutrients={nutrientsA}
            options={options}
            initialFamilies={['pCO2', 'pH']}
            note="Isolines at state A (its T, S, nutrients and calcium); Ω isolines would shift slightly for B and C, which have less calcium."
            ranges={
              fitRange(
                [
                  { ta: seq.value.A.alkalinity, dic: seq.value.A.dic },
                  { ta: seq.value.B.alkalinity, dic: seq.value.B.dic },
                  { ta: seq.value.C.alkalinity, dic: seq.value.C.dic },
                ],
                0.5,
                200,
              ) ?? { dic: [1800, 2200], ta: [2000, 2400] }
            }
            referenceIsolines={[
              { family: 'pCO2', level: seq.value.pCO2Held, label: `initial ${f1(seq.value.pCO2Held)} µatm` },
              { family: 'pCO2', level: seq.value.chemB.pCO2, label: `after step 1 ${f1(seq.value.chemB.pCO2)} µatm` },
            ]}
            points={[
              { id: 'A', ta: seq.value.A.alkalinity, dic: seq.value.A.dic, label: 'A start', color: 'var(--chart-ink)' },
              { id: 'B', ta: seq.value.B.alkalinity, dic: seq.value.B.dic, label: 'B closed', color: 'var(--series-4)', shape: 'square' },
              { id: 'C', ta: seq.value.C.alkalinity, dic: seq.value.C.dic, label: 'C equilibrated', color: 'var(--series-2)', shape: 'diamond' },
            ]}
            vectors={[
              {
                id: 'step1',
                from: { ta: seq.value.A.alkalinity, dic: seq.value.A.dic },
                dTA: seq.value.B.alkalinity - seq.value.A.alkalinity,
                dDIC: seq.value.B.dic - seq.value.A.dic,
                label: 'step 1: −2 TA, −1 DIC',
                color: 'var(--series-4)',
                width: 2.25,
              },
              {
                id: 'step2',
                from: { ta: seq.value.B.alkalinity, dic: seq.value.B.dic },
                dTA: 0,
                dDIC: seq.value.C.dic - seq.value.B.dic,
                label: `step 2: ${f1(seq.value.released)} to the air`,
                color: 'var(--series-2)',
                dash: '6 4',
                width: 2.25,
              },
            ]}
            overlayLegend={[
              { label: 'Step 1: closed-system precipitation', color: 'var(--series-4)', kind: 'line' },
              { label: 'Step 2: re-equilibration (CO₂ to the air)', color: 'var(--series-2)', dash: '6 4', kind: 'line' },
            ]}
            height={400}
          />

          <details className="group">
            <summary>
              Same numbers at Zeebe’s reference state
              <span className="group__meta">DIC 2000 µmol/kg, pH 8.2 (total scale), 15 °C, S 35 (Zeebe 2012 p.146; synthesis E12)</span>
            </summary>
            <div className="group__body">
              {zeebe.ok ? (
                <p>
                  With the constants in use the engine gives TA {f1(zeebe.value.alkalinity)} µmol/kg, a closed-system rise of{' '}
                  {f4(zeebe.value.closedDeltaCO2Instant)} mol CO₂* per mol CaCO₃ and ψ = {f3(zeebe.value.psi)} at that state: about{' '}
                  {formatNumber(zeebe.value.psi / zeebe.value.closedDeltaCO2Instant, { sig: 2 })} times larger. Zeebe’s 0.03 answers “how much does
                  [CO₂] rise before any exchange”, not “how much CO₂ reaches the air” (claim F3 in synthesis table F1). A result near 0.044 would mean
                  borate is missing from TA (E12).
                </p>
              ) : (
                <p className="field__error">{zeebe.error}</p>
              )}
            </div>
          </details>
        </>
      ) : null}
    </div>
  );
}
