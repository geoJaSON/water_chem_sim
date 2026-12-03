/** Section 3: air–sea exchange and equilibration (synthesis B1–B6), with live examples. */
import { memo, useMemo } from 'react';
import { CM_PER_HOUR_TO_M_PER_DAY, GAS_TRANSFER_METHODS, equilibrationTimescale, makeWaterState } from '../../../processes';
import { LineChart, type LineSeries } from '../../charts';
import { Callout, Explain, Segmented } from '../../components';
import { attempt } from '../../lib/errors';
import { gasTransferAt, gasTransferCurves, pulseTimeCourse } from './chartData';
import { Eq, LiveTag, NumInput, Section, Src, SubHead, fx } from './common';
import { BOOKKEEPING_RULES, HALLORAN_HORIZONS, HALLORAN_MRV, TIME_MARKERS } from './content';
import { fluxFormsE22, pulsePartition, realisedFraction } from './equilibration';
import { instantaneousFlux, type LiveFacts } from './facts';
import { SCI_GLOSSARY } from './glossary';
import type { PulseK, ScienceInputs } from './inputs';
import { findState, type AirSpec } from './referenceWaters';

type SetInput = <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void;

function tauDays(depth: number, slowdown: number, kCmPerHour: number): number {
  return (depth * slowdown) / (kCmPerHour * CM_PER_HOUR_TO_M_PER_DAY);
}

function FluxEquation({ facts, inputs, air }: { facts: LiveFacts; inputs: ScienceInputs; air: AirSpec }) {
  const e22 = fluxFormsE22(10, 0.03, 100, 1025);
  const sampled = facts.ref.find((r) => r.stateId === 'shinnecock:mean');
  const live = useMemo(() => {
    if (!sampled || sampled.error) return null;
    return {
      low: attempt(() => instantaneousFlux(sampled, air, inputs.kLow)),
      high: attempt(() => instantaneousFlux(sampled, air, inputs.kHigh)),
    };
  }, [sampled, air, inputs.kLow, inputs.kHigh]);
  return (
    <>
      <SubHead explain={SCI_GLOSSARY.k}>Flux equation and sign</SubHead>
      <Eq note={`k at the water’s Schmidt number; K₀ (Weiss 1974) and fCO₂ of the water from the engine; ρ from EOS-80; fCO₂ of the air from xCO₂, barometric pressure and water vapour (Weiss & Price 1980). With k in m d⁻¹ (1 cm h⁻¹ = ${CM_PER_HOUR_TO_M_PER_DAY} m d⁻¹), F is in mmol m⁻² d⁻¹.`}>
        F = k · K₀ · ρ · (fCO₂,air − fCO₂,water) ; F &gt; 0 = CO₂ into the water (uptake from the atmosphere)
      </Eq>
      <p className="sci-p">
        Sources use other signs: the synthesis writes F_out &gt; 0 for release, Chen et al. write negative values for invasion, and He et al.
        (2024) write + for sea-to-air (synthesis §0.3). Every flux in this app is converted to + = into the water and labelled.
      </p>
      <div className="sci-grid-2">
        <div>
          <p className="sci-p">
            <strong>Unit check (synthesis B1, E22)</strong> <LiveTag title="Computed now from the formula" />: k = 10 cm h⁻¹, K₀ = 0.03 mol kg⁻¹ atm⁻¹,
            ΔpCO₂ = 100 µatm, ρ = 1025 kg m⁻³ (arbitrary test inputs).
          </p>
          <table className="data-table sci-table sci-table--compact">
            <caption className="visually-hidden">Flux equation unit check</caption>
            <tbody>
              <tr>
                <th scope="row">SI form k·K₀·ρ·ΔpCO₂</th>
                <td className="n">{fx(e22.si, 2)}</td>
                <td className="unit">mmol m⁻² d⁻¹</td>
              </tr>
              <tr>
                <th scope="row">Conventional 0.24·k·K₀·ΔpCO₂ (ρ = 1000 implied)</th>
                <td className="n">{fx(e22.conventional, 2)}</td>
                <td className="unit">mmol m⁻² d⁻¹</td>
              </tr>
              <tr>
                <th scope="row">He et al. (2024) Eq. 1 taken literally</th>
                <td className="n">{fx(e22.literalHe2024, 0)}</td>
                <td className="unit">units error (HE24 p.2–3)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div>
          <p className="sci-p">
            <strong>Example</strong> <LiveTag />: the Shinnecock control mean as sampled (TA {fx(sampled?.alkalinity, 1)}, DIC {fx(sampled?.dic, 1)} µmol kg⁻¹,{' '}
            {fx(sampled?.temperature, 2)} °C, pCO₂ {fx(sampled?.pCO2, 0)} µatm), air {facts.airLabel}.
          </p>
          {live ? (
            <table className="data-table sci-table sci-table--compact">
              <caption className="visually-hidden">Instantaneous flux of the sampled Shinnecock control mean</caption>
              <tbody>
                {[
                  { k: inputs.kLow, r: live.low },
                  { k: inputs.kHigh, r: live.high },
                ].map(({ k, r }) => (
                  <tr key={k}>
                    <th scope="row">k = {fx(k, 2)} cm h⁻¹</th>
                    <td className="n">{r.ok ? fx(r.value.flux, 1) : '—'}</td>
                    <td className="unit">mmol m⁻² d⁻¹ {r.ok ? (r.value.flux < 0 ? '(release to the air)' : '(uptake)') : r.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Not available with these constants.</p>
          )}
          <p className="sci-note">
            Samples taken between 02:30 and 08:30 EDT (6 of 9 events, night or early morning) dominate this mean, so it is not a daily or annual
            flux (synthesis D1 caveats).
          </p>
        </div>
      </div>
    </>
  );
}

function GasTransfer({ facts, inputs, setInput }: { facts: LiveFacts; inputs: ScienceInputs; setInput: SetInput }) {
  const T = facts.eq.temperature;
  const S = facts.eq.salinity;
  const at = useMemo(() => gasTransferAt(inputs.windSpeed, T, S, inputs.currentSpeed, inputs.depth), [inputs.windSpeed, T, S, inputs.currentSpeed, inputs.depth]);
  const curves = useMemo(() => gasTransferCurves(T, S, inputs.currentSpeed, inputs.depth), [T, S, inputs.currentSpeed, inputs.depth]);
  const byMethod = new Map(at.map((a) => [a.method, a]));
  const series: LineSeries[] = curves.curves.map((c) => ({ id: c.id, label: c.label, x: c.x, y: c.y, unit: 'cm/h' }));
  return (
    <>
      <SubHead explain={SCI_GLOSSARY.schmidt}>Gas-transfer velocity options</SubHead>
      <p className="sci-p">
        Metadata from src/processes/airsea.ts (<code>GAS_TRANSFER_METHODS</code>); k is scaled to the CO₂ Schmidt number of the water by (Sc/Sc_ref)^−n
        with Wanninkhof (2014) Schmidt fits. Live values at {fx(T, 2)} °C and S {fx(S, 2)} (the equilibration water), depth {fx(inputs.depth, 2)} m.
        The corpus gives no wind data or k for Shinnecock (MISSING); the critique’s 2–5 cm h⁻¹ is a placeholder.
      </p>
      <div className="inputs__grid sci-inline-inputs">
        <NumInput label="Wind speed U₁₀" unit="m s⁻¹" value={inputs.windSpeed} min={0} max={60} step={0.5} hint="Assumption for illustration [A]" onCommit={(v) => setInput('windSpeed', v)} />
        <NumInput
          label="Current speed (Borges et al. only)"
          unit="cm s⁻¹"
          value={inputs.currentSpeed}
          min={0}
          max={1000}
          step={0.5}
          hint="Critique tidal-prism estimate 5–6 cm s⁻¹ (CRIT G4-1)"
          onCommit={(v) => setInput('currentSpeed', v)}
        />
      </div>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table">
          <caption className="visually-hidden">Gas-transfer parameterisations</caption>
          <thead>
            <tr>
              <th scope="col">Parameterisation</th>
              <th scope="col">Formula (U = U₁₀ in m s⁻¹, k in cm h⁻¹)</th>
              <th scope="col" className="n">Sc ref, n</th>
              <th scope="col" className="n">
                k at {fx(inputs.windSpeed, 1)} m s⁻¹ <LiveTag />
              </th>
              <th scope="col">Environment</th>
              <th scope="col">How the coefficients were checked</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(GAS_TRANSFER_METHODS).map((m) => {
              const a = byMethod.get(m.id);
              return (
                <tr key={m.id}>
                  <th scope="row" className="sci-table__name">
                    {m.label}
                    <span className="sci-table__sub">{m.reference}</span>
                  </th>
                  <td className="sci-reaction">{m.formula}</td>
                  <td className="n">
                    {m.referenceSc}, {m.defaultExponent}
                  </td>
                  <td className="n sci-strong">{m.id === 'fixed' ? 'user value' : a?.k != null ? fx(a.k, 2) : <span className="sci-warn-inline">{a?.error ?? '—'}</span>}</td>
                  <td className="sci-table__note">{m.environment}</td>
                  <td className="sci-table__note">{m.verification}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {curves.errors.length ? (
        <Callout tone="warn" title="Some parameterisations could not be drawn">
          <ul>
            {curves.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Callout>
      ) : null}
      <LineChart
        title="CO₂ gas-transfer velocity against wind speed"
        subtitle={`At ${fx(T, 2)} °C, S ${fx(S, 2)}; Borges et al. with current ${fx(inputs.currentSpeed, 1)} cm s⁻¹ and depth ${fx(inputs.depth, 2)} m`}
        series={series}
        references={[
          { orientation: 'y', value: inputs.kLow, label: `k_low ${fx(inputs.kLow, 1)}` },
          { orientation: 'y', value: inputs.kHigh, label: `k_high ${fx(inputs.kHigh, 1)}` },
          { orientation: 'x', value: inputs.windSpeed, label: 'U₁₀' },
        ]}
        xLabel="U₁₀ (m s⁻¹)"
        yLabel="k for CO₂ (cm h⁻¹)"
        includeZero
        exportName="science-gas-transfer"
        formatY={(v) => fx(v, 0)}
        footnote="Open-ocean relations (Wanninkhof, Nightingale, Ho) were fitted for winds of roughly 3–15 m s⁻¹; estuarine and lake relations keep a non-zero k at low wind. A single wind reading is not representative; wind-only k can misrepresent sheltered or current-dominated sites (synthesis B1)."
      />
    </>
  );
}

function TauTable({ facts, inputs }: { facts: LiveFacts; inputs: ScienceInputs }) {
  const rows = facts.ref
    .filter((r) => !r.error)
    .filter((r) => {
      const kind = findState(r.stateId)?.state.spec.kind;
      return kind === 'ta_air' || kind === 'ta_pco2' || r.stateId === 'hooper:l4' || r.stateId === 'pernet:initial';
    })
    .map((r) => {
      const viaProcesses = (k: number) =>
        attempt(
          () =>
            equilibrationTimescale(
              makeWaterState({ temperature: r.temperature, salinity: r.salinity, alkalinity: r.alkalinity, dic: r.dic }),
              k * CM_PER_HOUR_TO_M_PER_DAY,
              inputs.depth,
              r.options,
            ).tau,
        );
      const lo = viaProcesses(inputs.kHigh);
      const hi = viaProcesses(inputs.kLow);
      return { r, tauFast: lo.ok ? lo.value : tauDays(inputs.depth, r.slowdown, inputs.kHigh), tauSlow: hi.ok ? hi.value : tauDays(inputs.depth, r.slowdown, inputs.kLow) };
    });
  return (
    <div className="table-scroll sci-scroll">
      <table className="data-table sci-table sci-table--num">
        <caption className="visually-hidden">Equilibration time scales</caption>
        <thead>
          <tr>
            <th scope="col">State</th>
            <th scope="col" className="n">pCO₂ µatm</th>
            <th scope="col" className="n">RF</th>
            <th scope="col" className="n">[CO₂*] µmol kg⁻¹</th>
            <th scope="col" className="n">B = DIC/(RF·[CO₂*])</th>
            <th scope="col" className="n">τ_eq at k_low (d)</th>
            <th scope="col" className="n">τ_eq at k_high (d)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ r, tauFast, tauSlow }) => (
            <tr key={r.stateId} className={r.stateId === facts.eq.stateId ? 'is-selected' : undefined}>
              <th scope="row" className="sci-table__name">
                {r.label}
              </th>
              <td className="n">{fx(r.pCO2, 0)}</td>
              <td className="n">{fx(r.revelle, 2)}</td>
              <td className="n">{fx(r.co2, 2)}</td>
              <td className="n">{fx(r.slowdown, 2)}</td>
              <td className="n sci-strong">{fx(tauSlow, 1)}</td>
              <td className="n sci-strong">{fx(tauFast, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SplitTable({ facts, inputs }: { facts: LiveFacts; inputs: ScienceInputs }) {
  const tauSlow = facts.tau.high;
  const tauFast = facts.tau.low;
  const resTimes = Array.from(new Set([1, 7, 30, 90, inputs.residenceTime])).sort((a, b) => a - b);
  return (
    <table className="data-table sci-table sci-table--num sci-table--compact">
      <caption className="visually-hidden">Fraction of the committed exchange realised inside the box</caption>
      <thead>
        <tr>
          <th scope="col">τ_res (d)</th>
          <th scope="col" className="n">
            Realised in the box, τ_eq = {fx(tauSlow, 1)} d (k_low)
          </th>
          <th scope="col" className="n">
            Realised in the box, τ_eq = {fx(tauFast, 1)} d (k_high)
          </th>
        </tr>
      </thead>
      <tbody>
        {resTimes.map((t) => (
          <tr key={t} className={t === inputs.residenceTime ? 'is-selected' : undefined}>
            <th scope="row">
              {fx(t, t < 10 && !Number.isInteger(t) ? 2 : 0)}
              {t === inputs.residenceTime ? ' (panel value)' : ''}
            </th>
            <td className="n">{fx(realisedFraction(t, tauSlow) * 100, 1)} %</td>
            <td className="n">{fx(realisedFraction(t, tauFast) * 100, 1)} %</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PulseLedger({ facts, inputs, setInput }: { facts: LiveFacts; inputs: ScienceInputs; setInput: SetInput }) {
  const k = inputs.pulseK === 'low' ? inputs.kLow : inputs.kHigh;
  const tauEq = tauDays(inputs.depth, facts.eq.slowdown, k);
  const tauRecv = tauDays(inputs.receivingDepth, facts.eq.slowdown, k);
  const tMax = Math.max(inputs.horizon, 30);
  const course = useMemo(() => pulseTimeCourse(tauEq, inputs.residenceTime, tauRecv, tMax), [tauEq, inputs.residenceTime, tauRecv, tMax]);
  const atH = pulsePartition(inputs.horizon, tauEq, inputs.residenceTime, tauRecv);
  const committed = -facts.eq.psi * inputs.pulse; // mol CO₂ m⁻², + = into the water
  const series: LineSeries[] = [
    { id: 'local', label: 'Realised in the box (L3)', x: course.t, y: course.parts.map((p) => p.local) },
    { id: 'exported', label: 'Exported unequilibrated (L5)', x: course.t, y: course.parts.map((p) => p.exported), dash: '6 4' },
    { id: 'downstream', label: 'Realised downstream (L5b)', x: course.t, y: course.parts.map((p) => p.downstream) },
    { id: 'inbox', label: 'Still in the box', x: course.t, y: course.parts.map((p) => p.inBox), dash: '1.5 3.5' },
  ];
  const rows = [
    { id: 'L1', label: 'L1 Carbon stored as CaCO₃ (stock)', value: inputs.pulse, unit: 'mol C m⁻²', note: 'A stock; not a removal from the atmosphere.' },
    { id: 'L4', label: 'L4 Committed exchange', value: committed, unit: 'mol CO₂ m⁻²', note: `−ψ × G; ψ = ${fx(facts.eq.psi, 3)} at the equilibration state.` },
    { id: 'L3', label: 'L3 Realised in the box by the horizon', value: committed * atH.local, unit: 'mol CO₂ m⁻²', note: '' },
    { id: 'L5', label: 'L5 Exported unequilibrated by the horizon', value: committed * atH.exported, unit: 'mol CO₂ m⁻²', note: '' },
    { id: 'L5b', label: 'of which L5b realised downstream', indent: true, value: committed * atH.downstream, unit: 'mol CO₂ m⁻²', note: `Receiving water ${fx(inputs.receivingDepth, 1)} m deep, same water and k; τ = ${fx(tauRecv, 1)} d.` },
    { id: 'L6', label: 'of which L6 deferred (not yet realised)', indent: true, value: committed * atH.exportedUnrealised, unit: 'mol CO₂ m⁻²', note: 'Includes water subducted before it equilibrates.' },
    { id: 'box', label: 'Still in the box (committed, not yet realised)', value: committed * atH.inBox, unit: 'mol CO₂ m⁻²', note: '' },
  ];
  const closure = committed * (atH.local + atH.exported + atH.inBox) - committed;
  return (
    <>
      <SubHead explain={SCI_GLOSSARY.realised}>Where a pulse’s exchange goes: the realised–exported split and Halloran’s horizons</SubHead>
      <p className="sci-p">
        A calcification pulse of G = {fx(inputs.pulse, 3)} mol CaCO₃ m⁻² in a well-mixed box of depth {fx(inputs.depth, 2)} m at the equilibration
        state ({facts.eq.label}). Each line is a fraction of the committed exchange; the table converts them to mol m⁻² at the horizon of{' '}
        {fx(inputs.horizon, 0)} d. Linear theory (synthesis B5); the Time &amp; exchange tab integrates the box with the full non-linear chemistry,
        while its downstream realisation (L5b, L6) uses a linear relaxation of each exported increment.
      </p>
      <div className="sci-inline-tools">
        <span className="sci-inline-tools__label">Transfer velocity for the time course</span>
        <Segmented<PulseK>
          ariaLabel="Transfer velocity for the pulse time course"
          value={inputs.pulseK}
          onChange={(v) => setInput('pulseK', v)}
          options={[
            { value: 'low', label: `k_low ${fx(inputs.kLow, 1)} cm h⁻¹` },
            { value: 'high', label: `k_high ${fx(inputs.kHigh, 1)} cm h⁻¹` },
          ]}
        />
        <span className="sci-inline-tools__label">
          τ_eq = {fx(tauEq, 1)} d, τ_res = {fx(inputs.residenceTime, 2)} d
        </span>
      </div>
      <LineChart
        title="Fate of the committed exchange of a pulse"
        subtitle={`τ_eq ${fx(tauEq, 1)} d, τ_res ${fx(inputs.residenceTime, 2)} d, receiving water τ ${fx(tauRecv, 1)} d; fractions of the committed exchange`}
        series={series}
        references={TIME_MARKERS.filter((m) => m.days <= tMax).map((m) => ({ orientation: 'x' as const, value: m.days, label: m.label }))}
        xLabel="Days after the pulse"
        yLabel="Fraction of the committed exchange"
        yDomain={[0, 1]}
        exportName="science-pulse-partition"
        formatY={(v) => fx(v, 1)}
        footnote="Realised in the box + exported + still in the box = 1 at every time. The same split applies to an uptake (e.g. alkalinity addition) as to a release: it is symmetric (HAL p.2, p.5)."
      />
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table sci-table--compact">
          <caption className="visually-hidden">Ledger of the pulse at the horizon</caption>
          <thead>
            <tr>
              <th scope="col">Ledger at {fx(inputs.horizon, 0)} d</th>
              <th scope="col" className="n">Value</th>
              <th scope="col">Unit</th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" className={`sci-table__name${'indent' in r && r.indent ? ' sci-table__indent' : ''}`}>
                  {r.label}
                </th>
                <td className="n sci-strong">{fx(r.value, 4)}</td>
                <td className="unit">{r.unit}</td>
                <td className="sci-table__note">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sci-note">
        Sign: atmospheric rows + = CO₂ into the water, − = release to the air. L1 is carbon held in shell and is reported separately; it is never
        counted as removal. Closure L3 + L5 + still-in-box − L4 = {fx(closure, 12)} <LiveTag title="Computed now" />.
      </p>
      <SubHead>Reporting horizons (Halloran et al. 2025, HAL p.7)</SubHead>
      <ul className="sci-list">
        {HALLORAN_HORIZONS.map((h) => (
          <li key={h.label}>
            <strong>{h.label}:</strong> {h.meaning}
          </li>
        ))}
      </ul>
      <ul className="sci-list">
        {BOOKKEEPING_RULES.map((r) => (
          <li key={r.rule}>
            {r.rule} <span className="muted">({r.source})</span>
          </li>
        ))}
      </ul>
      <details className="group sci-details">
        <summary>Halloran’s minimum MRV set (HAL p.7)</summary>
        <div className="group__body">
          <ol className="sci-list">
            {HALLORAN_MRV.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
          <p className="sci-note">The reef–control design is the practical analogue of Halloran’s counterfactual twin.</p>
        </div>
      </details>
    </>
  );
}

function AirSeaSectionImpl({ facts, inputs, setInput, air }: { facts: LiveFacts; inputs: ScienceInputs; setInput: SetInput; air: AirSpec }) {
  return (
    <Section
      id="sci-airsea"
      number="3"
      title="Air–sea exchange and equilibration"
      lede="How fast the perturbed water gives its CO₂ excess (or deficit) to the air, how much of that happens before the water leaves the box, and how it is booked. Depth, k, τ_res, horizon and receiving depth are set in the panel on the left."
    >
      <FluxEquation facts={facts} inputs={inputs} air={air} />
      <GasTransfer facts={facts} inputs={inputs} setInput={setInput} />

      <SubHead explain={SCI_GLOSSARY.tauEq}>Equilibration time</SubHead>
      <Eq note="From dDIC/dt = (k/h)([CO₂*]_eq − [CO₂*]) and ∂[CO₂*]/∂DIC at constant TA = RF·[CO₂*]/DIC (synthesis B3; src/processes/airsea.ts). For O₂, which does not react, τ = h/k. Real τ also depends on k(U₁₀), stratification and the diel cycle.">
        τ_eq = h · DIC / (k · RF · [CO₂*]) = (h/k) · B , B = DIC / (RF · [CO₂*])
      </Eq>
      <p className="sci-p">
        <LiveTag /> At the equilibration state, B = {fx(facts.tau.slowdown, 2)}: CO₂ equilibrates {fx(facts.tau.slowdown, 1)} times slower than O₂
        (τ_O₂ = {fx(facts.tau.o2Low, 2)}–{fx(facts.tau.o2High, 2)} d at h = {fx(inputs.depth, 2)} m), so τ_eq = {fx(facts.tau.low, 1)}–
        {fx(facts.tau.high, 1)} d. The sources give “weeks to years” (PER p.4, citing Jones et al. 2014), “several months to years” (HAL p.2) and
        “months to years” (HOO p.2, p.10); Zeebe’s 10–100 yr (ZEE p.147) is a global reservoir time, not a local one.
      </p>
      <TauTable facts={facts} inputs={inputs} />

      <SubHead explain={SCI_GLOSSARY.tauRes}>Realised versus exported</SubHead>
      <Eq note="Pulse in a well-mixed flushed box (synthesis B5); the same split holds at steady state with a continuous source.">
        realised in the box = τ_res / (τ_res + τ_eq) ; exported unequilibrated = τ_eq / (τ_res + τ_eq) ; 1/τ_eff = 1/τ_eq + 1/τ_res
      </Eq>
      <SplitTable facts={facts} inputs={inputs} />
      <p className="sci-note">
        τ_res for Shinnecock is MISSING in the corpus; analogues are Zhangzidao 8.45 d, Sanggou Bay e-folding 47.6 d (CHEN p.6) and Chesapeake
        about 280 d for TA (WAL p.899). The water that calcified in summer may equilibrate in autumn, at a higher ψ <Explain entry={SCI_GLOSSARY.deferred} />.
      </p>
      <PulseLedger facts={facts} inputs={inputs} setInput={setInput} />
      <Src>
        Synthesis B1–B6; ledgers as in docs/REEF_MODEL.md (section 4 of this tab). The box model (src/models/box.ts) integrates the same
        bookkeeping as ODE components with a counterfactual twin.
      </Src>
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const AirSeaSection = memo(AirSeaSectionImpl);
