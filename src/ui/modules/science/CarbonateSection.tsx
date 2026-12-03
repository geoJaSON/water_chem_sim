/** Section 1: the carbonate system the engine solves, its constants and buffer factors, with live reference waters. */
import { memo, Fragment, useMemo } from 'react';
import {
  K1K2_PYCO2SYS_NUMBER,
  K1K2_VALIDITY,
  PH_TOLERANCE,
  validityWarnings,
  type EngineOptions,
  type K1K2Option,
} from '../../../engine';
import { CONSTANT_PRESETS, findPreset } from '../../../engine/presets';
import { LineChart, type LineSeries, type ReferenceLine } from '../../charts';
import { Callout, Explain } from '../../components';
import { GLOSSARY } from '../../glossary';
import { attempt } from '../../lib/errors';
import { formatSci } from '../../lib/format';
import {
  BORON_INFO,
  BORON_OPTIONS,
  K1K2_INFO,
  K1K2_OPTIONS,
  KF_INFO,
  KF_OPTIONS,
  KSO4_INFO,
  KSO4_OPTIONS,
  PH_SCALES,
  PH_SCALE_INFO,
} from '../../settings/optionInfo';
import { psiVersusPCO2 } from './chartData';
import { Eq, LiveTag, MissingFlag, NumInput, Section, Src, SubHead, fx } from './common';
import { ENGINE_FORMULATIONS } from './content';
import type { LiveFacts } from './facts';
import { SCI_GLOSSARY } from './glossary';
import type { ScienceInputs } from './inputs';
import { REFERENCE_WATERS, T23_CONSTANTS, airPCO2, presetLabelFor, shinnecockControlMean, type AirSpec } from './referenceWaters';

function sameOptions(a: EngineOptions, b: EngineOptions): boolean {
  return a.k1k2 === b.k1k2 && a.kso4 === b.kso4 && a.kf === b.kf && a.totalBoron === b.totalBoron && a.pHScale === b.pHScale;
}

function InUse() {
  return <span className="sci-flag sci-flag--inuse">in Settings</span>;
}

function OptionTables({ options }: { options: EngineOptions }) {
  return (
    <>
      <SubHead>Carbonic acid K₁, K₂ options</SubHead>
      <p className="sci-p">
        Descriptions from the settings metadata (src/ui/settings/optionInfo.ts) and validity ranges from the engine table that also
        drives the warnings (src/engine, <code>K1K2_VALIDITY</code>). The PyCO2SYS option number is the engine’s own mapping.
      </p>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table">
          <caption className="visually-hidden">K1 K2 options with validity ranges and references</caption>
          <thead>
            <tr>
              <th scope="col">Option</th>
              <th scope="col" className="n">PyCO2SYS</th>
              <th scope="col">Valid T (°C)</th>
              <th scope="col">Valid S</th>
              <th scope="col">Note</th>
              <th scope="col">Reference</th>
            </tr>
          </thead>
          <tbody>
            {K1K2_OPTIONS.map((opt: K1K2Option) => {
              const info = K1K2_INFO[opt];
              const v = (K1K2_VALIDITY as Partial<Record<K1K2Option, { tMin: number; tMax: number; sMin: number; sMax: number }>>)[opt];
              const engineNo = (K1K2_PYCO2SYS_NUMBER as Partial<Record<K1K2Option, number | null>>)[opt];
              const mismatch = engineNo != null && info?.pyco2sys != null && engineNo !== info.pyco2sys;
              return (
                <tr key={opt} className={opt === options.k1k2 ? 'is-selected' : undefined}>
                  <th scope="row" className="sci-table__name">
                    {info?.short ?? opt} {opt === options.k1k2 ? <InUse /> : null}
                  </th>
                  <td className="n">
                    {engineNo ?? '—'}
                    {mismatch ? <span className="sci-warn-inline"> (metadata says {info.pyco2sys})</span> : null}
                  </td>
                  <td>{v ? `${v.tMin} to ${v.tMax}` : '—'}</td>
                  <td>{v ? (v.sMin === v.sMax ? `${v.sMin}` : `${v.sMin} to ${v.sMax}`) : '—'}</td>
                  <td className="sci-table__note">{info?.note ?? ''}</td>
                  <td className="sci-table__ref">{info?.reference ?? ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="sci-grid-2">
        <div>
          <SubHead>Bisulfate (K_S) and hydrogen fluoride (K_F)</SubHead>
          <ul className="sci-reflist">
            {KSO4_OPTIONS.map((o) => (
              <li key={`s-${o}`}>
                <strong>K_S: {KSO4_INFO[o]?.short ?? o}</strong> {o === options.kso4 ? <InUse /> : null}
                <span className="sci-reflist__ref">{KSO4_INFO[o]?.reference}</span>
              </li>
            ))}
            {KF_OPTIONS.map((o) => (
              <li key={`f-${o}`}>
                <strong>K_F: {KF_INFO[o]?.short ?? o}</strong> {o === options.kf ? <InUse /> : null}
                {KF_INFO[o]?.note ? <span className="sci-reflist__note"> {KF_INFO[o].note}</span> : null}
                <span className="sci-reflist__ref">{KF_INFO[o]?.reference}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <SubHead>Total boron and pH scale</SubHead>
          <ul className="sci-reflist">
            {BORON_OPTIONS.map((o) => (
              <li key={`b-${o}`}>
                <strong>Boron: {BORON_INFO[o]?.short ?? o}</strong> {o === options.totalBoron ? <InUse /> : null}
                {BORON_INFO[o]?.note ? <span className="sci-reflist__note"> {BORON_INFO[o].note}</span> : null}
                <span className="sci-reflist__ref">{BORON_INFO[o]?.reference}</span>
              </li>
            ))}
            {PH_SCALES.map((o) => (
              <li key={`p-${o}`}>
                <strong>{PH_SCALE_INFO[o]?.short ?? o}</strong> {o === options.pHScale ? <InUse /> : null}
                {PH_SCALE_INFO[o]?.note ? <span className="sci-reflist__note"> {PH_SCALE_INFO[o].note}</span> : null}
                <span className="sci-reflist__ref">{PH_SCALE_INFO[o]?.reference}</span>
              </li>
            ))}
          </ul>
          <p className="sci-note">
            The total scale was defined by Hansson (1973, Deep-Sea Res. 20:479–491) and the scale relations are set out by Dickson
            (1984); see the bibliography.
          </p>
        </div>
      </div>

      <SubHead>Named constant sets</SubHead>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table">
          <caption className="visually-hidden">Named constant sets offered in Settings</caption>
          <thead>
            <tr>
              <th scope="col">Set</th>
              <th scope="col">What it contains and why</th>
            </tr>
          </thead>
          <tbody>
            {CONSTANT_PRESETS.map((p) => (
              <tr key={p.id} className={sameOptions(p.options, options) ? 'is-selected' : undefined}>
                <th scope="row" className="sci-table__name">
                  {p.label} {sameOptions(p.options, options) ? <InUse /> : null}
                </th>
                <td className="sci-table__note">{p.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SubHead>Formulations that are not options</SubHead>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table">
          <caption className="visually-hidden">Fixed formulations used by the engine</caption>
          <thead>
            <tr>
              <th scope="col">Quantity</th>
              <th scope="col">Formulation (from the engine source)</th>
              <th scope="col">Reference</th>
            </tr>
          </thead>
          <tbody>
            {ENGINE_FORMULATIONS.map((f) => (
              <tr key={f.quantity}>
                <th scope="row" className="sci-table__name">
                  {f.quantity}
                </th>
                <td className="sci-table__note">{f.formulation}</td>
                <td className="sci-table__ref">{f.reference}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ValidityProbe({ inputs, setInput, options }: { inputs: ScienceInputs; setInput: <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void; options: EngineOptions }) {
  const result = useMemo(
    () =>
      attempt(() =>
        validityWarnings({ temperature: inputs.probeTemperature, salinity: inputs.probeSalinity, pressure: inputs.probePressure }, options),
      ),
    [inputs.probeTemperature, inputs.probeSalinity, inputs.probePressure, options],
  );
  const preset = findPreset(options);
  return (
    <div className="sci-probe">
      <SubHead>Validity check of the constants in Settings</SubHead>
      <p className="sci-p">
        The engine checks T, S and P against the published range of each formulation that has one (for example K₁K₂, K_S, K_F, K_B,
        K_W, K₀ and the Mucci K*sp) and flags pressure corrections outside S 30–40. Enter conditions to see what it reports for{' '}
        <strong>{preset ? preset.label : 'the current custom set'}</strong>.
      </p>
      <div className="inputs__grid inputs__grid--3">
        <NumInput label="Temperature" unit="°C" value={inputs.probeTemperature} min={-50} max={150} step={0.5} onCommit={(v) => setInput('probeTemperature', v)} />
        <NumInput label="Salinity" unit="" value={inputs.probeSalinity} min={0} max={200} step={0.5} onCommit={(v) => setInput('probeSalinity', v)} />
        <NumInput label="Pressure" unit="dbar" value={inputs.probePressure} min={0} max={20000} step={10} onCommit={(v) => setInput('probePressure', v)} />
      </div>
      {!result.ok ? (
        <Callout tone="error" title="The engine rejected these conditions">
          {result.error}
        </Callout>
      ) : result.value.length === 0 ? (
        <p className="validity validity--ok">Inside every published range the engine checks.</p>
      ) : (
        <Callout tone="warn" title={`${result.value.length} validity note${result.value.length === 1 ? '' : 's'}`}>
          <ul>
            {result.value.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Callout>
      )}
    </div>
  );
}

function ReferenceWaterCards({ inputs, settingsOptions }: { inputs: ScienceInputs; settingsOptions: EngineOptions }) {
  return (
    <div className="sci-cards">
      {REFERENCE_WATERS.map((w) => {
        const opts = inputs.constantsMode === 'documented' ? w.constants.options : settingsOptions;
        const preset = presetLabelFor(opts);
        return (
          <article key={w.id} className="sci-card" aria-labelledby={`rw-${w.id}`}>
            <h5 id={`rw-${w.id}`} className="sci-card__title">
              {w.name}
            </h5>
            <dl className="sci-card__meta">
              <dt>Source</dt>
              <dd>
                {w.source.synthesis}; {w.source.paper}
              </dd>
              <dt>Constants</dt>
              <dd>
                {inputs.constantsMode === 'documented' ? (
                  <>
                    {w.constants.label}
                    {preset ? ` (= “${preset}” in Settings)` : ''}. <span className="muted">{w.constants.basis}</span>
                  </>
                ) : (
                  <>Current Settings{preset ? ` (“${preset}”)` : ' (custom set)'}; the documented set is {w.constants.label}.</>
                )}
              </dd>
              {w.printed.length ? (
                <>
                  <dt>Printed</dt>
                  <dd>{w.printed.join(' ')}</dd>
                </>
              ) : null}
            </dl>
            {w.missing.length ? <ul className="sci-missing-list">{w.missing.map((m) => <MissingFlag key={m}>{m}</MissingFlag>)}</ul> : null}
          </article>
        );
      })}
    </div>
  );
}

function ReferenceTable({ facts }: { facts: LiveFacts }) {
  const waterName = new Map(REFERENCE_WATERS.map((w) => [w.id, w.name]));
  let lastWater = '';
  return (
    <div className="table-scroll sci-scroll sci-scroll--tall">
      <table className="data-table sci-table sci-table--num">
        <caption className="visually-hidden">Reference waters computed by the engine</caption>
        <thead>
          <tr>
            <th scope="col">State</th>
            <th scope="col" className="n">T °C</th>
            <th scope="col" className="n">S</th>
            <th scope="col" className="n">TA</th>
            <th scope="col" className="n">DIC</th>
            <th scope="col" className="n">pCO₂ µatm</th>
            <th scope="col" className="n">pH_T</th>
            <th scope="col" className="n">RF</th>
            <th scope="col" className="n" title="Slope of the pCO₂ isoline, ΔTA/ΔDIC = Q">s = Q</th>
            <th scope="col" className="n" title="(∂DIC/∂TA) at constant pCO₂">β</th>
            <th scope="col" className="n">ψ</th>
            <th scope="col" className="n" title="ψ for precipitation of 100 µmol/kg CaCO₃, re-equilibrated at the starting pCO₂">ψ, 100 µmol step</th>
            <th scope="col" className="n" title="Rise in CO₂* per mol CaCO₃ before any gas exchange">closed ΔCO₂*/CaCO₃</th>
            <th scope="col" className="n">Ω_ar</th>
            <th scope="col" className="n">Ω_cal</th>
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          {facts.ref.map((r) => {
            const head = r.waterId !== lastWater;
            lastWater = r.waterId;
            return (
              <Fragment key={r.stateId}>
                {head ? (
                  <tr className="sci-table__group">
                    <th scope="colgroup" colSpan={16}>
                      {waterName.get(r.waterId)}
                    </th>
                  </tr>
                ) : null}
                <tr>
                  <th scope="row" className="sci-table__name">
                    {r.label}
                  </th>
                  {r.error ? (
                    <td colSpan={15} className="sci-table__error">
                      {r.error}
                    </td>
                  ) : (
                    <>
                      <td className="n">{fx(r.temperature, 2)}</td>
                      <td className="n">{fx(r.salinity, 2)}</td>
                      <td className="n">{fx(r.alkalinity, 1)}</td>
                      <td className="n">{fx(r.dic, 1)}</td>
                      <td className="n">{fx(r.pCO2, 1)}</td>
                      <td className="n">{fx(r.pHTotal, 4)}</td>
                      <td className="n">{fx(r.revelle, 2)}</td>
                      <td className="n">{fx(r.q, 3)}</td>
                      <td className="n">{fx(r.beta, 3)}</td>
                      <td className="n sci-strong">{fx(r.psi, 3)}</td>
                      <td className="n">{fx(r.psiFinite100, 3)}</td>
                      <td className="n">{fx(r.co2RiseClosed, 4)}</td>
                      <td className="n">{fx(r.omegaAragonite, 2)}</td>
                      <td className="n">{fx(r.omegaCalcite, 2)}</td>
                      <td className="sci-table__note">
                        {r.warnings.length ? (
                          <span className="sci-warn-inline" title={r.warnings.join('\n')}>
                            {r.warnings.length} validity note{r.warnings.length === 1 ? '' : 's'}
                          </span>
                        ) : (
                          ''
                        )}
                      </td>
                    </>
                  )}
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EglestonTable({ facts }: { facts: LiveFacts }) {
  return (
    <div className="table-scroll sci-scroll">
      <table className="data-table sci-table sci-table--num">
        <caption className="visually-hidden">Egleston et al. (2010) buffer factors of the reference states</caption>
        <thead>
          <tr>
            <th scope="col">State</th>
            <th scope="col" className="n">γ_DIC</th>
            <th scope="col" className="n">β_DIC</th>
            <th scope="col" className="n">ω_DIC</th>
            <th scope="col" className="n">γ_Alk</th>
            <th scope="col" className="n">β_Alk</th>
            <th scope="col" className="n">ω_Alk</th>
            <th scope="col" className="n">RF</th>
          </tr>
        </thead>
        <tbody>
          {facts.ref
            .filter((r) => !r.error)
            .map((r) => (
              <tr key={r.stateId}>
                <th scope="row" className="sci-table__name">
                  {r.label}
                </th>
                {(['gammaDIC', 'betaDIC', 'omegaDIC', 'gammaAlk', 'betaAlk', 'omegaAlk'] as const).map((k) => (
                  <td key={k} className="n">
                    {fx(r.egleston[k] / 1000, 3)}
                  </td>
                ))}
                <td className="n">{fx(r.revelle, 3)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function PsiChart({ facts, inputs, settingsOptions, air }: { facts: LiveFacts; inputs: ScienceInputs; settingsOptions: EngineOptions; air: AirSpec }) {
  const options = inputs.constantsMode === 'documented' ? T23_CONSTANTS.options : settingsOptions;
  const sc = useMemo(() => shinnecockControlMean(), []);
  const data = useMemo(() => {
    const temps = [sc.temperature, 15, 5];
    const curves = temps.map((T) => ({ T, ...psiVersusPCO2(sc.alkalinity, sc.salinity, T, options) }));
    let airLine = Number.NaN;
    try {
      airLine = airPCO2(air, sc.temperature, sc.salinity, options);
    } catch {
      // the reference line is omitted if the air pCO₂ cannot be computed with these constants
    }
    return { curves, airLine };
  }, [sc, options, air]);
  const insitu = [...facts.t23.samples].filter((s) => Number.isFinite(s.pCO2) && Number.isFinite(s.psiInSitu)).sort((a, b) => a.pCO2 - b.pCO2);
  const atAir = facts.t23.samples
    .filter((s) => Number.isFinite(s.psiAtAir))
    .map((s) => ({ x: Number.isFinite(data.airLine) ? data.airLine : Number.NaN, y: s.psiAtAir }))
    .sort((a, b) => a.y - b.y);
  const series: LineSeries[] = [
    ...data.curves.map((c, i) => ({
      id: `sc-${i}`,
      label: `SC-mean water at ${fx(c.T, 1)} °C (TA ${fx(sc.alkalinity, 1)}, S ${fx(sc.salinity, 2)})`,
      x: c.x,
      y: c.y,
      unit: 'mol/mol',
    })),
    {
      id: 't23-insitu',
      label: 'Tomasetti samples, in situ (own T, S, pCO₂)',
      x: insitu.map((s) => s.pCO2),
      y: insitu.map((s) => s.psiInSitu),
      markers: true,
      width: 0,
      unit: 'mol/mol',
    },
    {
      id: 't23-air',
      label: 'Same samples re-equilibrated with the air',
      x: atAir.map((p) => p.x),
      y: atAir.map((p) => p.y),
      markers: true,
      width: 0,
      unit: 'mol/mol',
    },
  ];
  const refs: ReferenceLine[] = [
    { orientation: 'y', value: 1, label: '1 mol/mol (reaction read literally)' },
    { orientation: 'y', value: 0.6, label: 'fixed 0.6 (Fodrie, after Ware et al. 1992)' },
  ];
  if (Number.isFinite(data.airLine)) refs.push({ orientation: 'x', value: data.airLine, label: 'air pCO₂' });
  const err = data.curves.find((c) => c.error)?.error;
  return (
    <>
      {err ? (
        <Callout tone="error" title="ψ curves unavailable with these constants">
          {err}
        </Callout>
      ) : null}
      <LineChart
        title="ψ against the water’s pCO₂"
        subtitle={`Engine, ${inputs.constantsMode === 'documented' ? T23_CONSTANTS.label : 'constants from Settings'}; air: ${facts.airLabel}`}
        series={series}
        references={refs}
        xLabel="pCO₂ of the water (µatm)"
        yLabel="ψ (mol CO₂ per mol CaCO₃)"
        yDomain={[0.5, 1.05]}
        exportName="science-psi-vs-pco2"
        formatY={(v) => fx(v, 2)}
        footnote="ψ < 1 everywhere: the literal 1 mol per mol overstates the release. ψ evaluated in situ (high-pCO₂ night and dawn water) is larger than ψ at the air pCO₂ where the water actually re-equilibrates (synthesis B4, H8)."
      />
    </>
  );
}

function CarbonateSectionImpl({
  facts,
  inputs,
  setInput,
  settingsOptions,
  air,
}: {
  facts: LiveFacts;
  inputs: ScienceInputs;
  setInput: <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void;
  settingsOptions: EngineOptions;
  air: AirSpec;
}) {
  return (
    <Section
      id="sci-carbonate"
      number="1"
      title="Carbonate system: equations, constants, buffer factors"
      lede="What the engine (src/engine) solves, which published constants it can use and where each is valid, and the buffer factors that turn a change in TA and DIC into an exchange with the air."
    >
      <SubHead explain={SCI_GLOSSARY.ta}>Total alkalinity and DIC</SubHead>
      <Eq note="Dickson (1981) definition; NH₃ and HS⁻ included as in CO2SYS v1.21 and PyCO2SYS (src/engine/solve.ts). [H⁺]_F is the free hydrogen ion.">
        TA = [HCO₃⁻] + 2[CO₃²⁻] + [B(OH)₄⁻] + [OH⁻] + [HPO₄²⁻] + 2[PO₄³⁻] − [H₃PO₄] + [H₃SiO₄⁻] + [NH₃] + [HS⁻] − [H⁺]_F − [HSO₄⁻] − [HF]
      </Eq>
      <Eq note="h = [H⁺] on the scale of the constants; every concentration per kg of seawater, so TA and DIC mix linearly by mass (ZEE p.143 [3]).">
        DIC = [CO₂*] + [HCO₃⁻] + [CO₃²⁻]; with D = h² + K₁h + K₁K₂: [CO₂*] = DIC·h²/D, [HCO₃⁻] = DIC·K₁h/D, [CO₃²⁻] = DIC·K₁K₂/D
      </Eq>
      <SubHead explain={GLOSSARY.fCO2}>CO₂ in the gas phase</SubHead>
      <Eq note="K₀ of Weiss (1974), not pressure-corrected; fugacity factor at 1 atm total pressure; water vapour pressure of Weiss & Price (1980). pCO₂, fCO₂ and xCO₂ are different quantities and are kept separate.">
        [CO₂*] = K₀·fCO₂ ; fCO₂ = pCO₂·exp[(B + 2δ)·P/(R·T)] ; xCO₂ = pCO₂ / (P_atm − pH₂O)
      </Eq>
      <SubHead explain={GLOSSARY.pHScales}>pH scales</SubHead>
      <Eq note="K_S and K_F on the free scale; S_T and F_T total sulfate and fluoride. f_H of Takahashi et al. (1982) is approximate in seawater (liquid-junction effects). Never difference pH values across scales.">
        [H⁺]_T = [H⁺]_F (1 + S_T/K_S) ; [H⁺]_SWS = [H⁺]_F (1 + S_T/K_S + F_T/K_F) ; pH_NBS = pH_SWS − log₁₀ f_H
      </Eq>
      <SubHead explain={GLOSSARY.omega}>Saturation state</SubHead>
      <Eq note="K*sp of Mucci (1983) with pressure correction; [Ca²⁺] from salinity (Riley & Tongudai 1967) unless overridden. Adult oyster shell is calcite, larval shell aragonite (MAR p.6–7, p.11).">
        Ω = [Ca²⁺][CO₃²⁻] / K*sp (calcite or aragonite)
      </Eq>
      <SubHead>How the engine solves</SubHead>
      <ul className="sci-list">
        <li>
          Any two of TA, DIC, pH, pCO₂ or fCO₂ fix the system. TA(pH) at fixed DIC or fixed CO₂* increases strictly with pH, so there is
          one root: Newton’s method in pH with a sign-change bracket and bisection fallback, converged when |ΔpH| &lt;{' '}
          <span className="num">{formatSci(PH_TOLERANCE, 1)}</span> <LiveTag title="Read from the engine (PH_TOLERANCE)" />; impossible inputs raise an error
          rather than a silent result (initial value after Munhoven 2013).
        </li>
        <li>
          Constants are evaluated at 1 atm on their published scale, converted to the seawater scale, pressure-corrected (Millero 1995;
          K_S and K_F on the free scale), then converted to the requested scale, in the order used by CO2SYS and PyCO2SYS 1.8.3.4.
        </li>
        <li>Gas constant R = 83.14462618 cm³ bar K⁻¹ mol⁻¹ (CODATA 2018). Agreement with PyCO2SYS and seacarb is documented in the Validation tab.</li>
      </ul>

      <OptionTables options={settingsOptions} />
      <ValidityProbe inputs={inputs} setInput={setInput} options={settingsOptions} />

      <SubHead explain={GLOSSARY.psi}>Buffer factors and ψ</SubHead>
      <Eq note="Revelle & Suess (1957); Egleston et al. (2010) with the corrections implicit in exact differentiation (Álvarez et al. 2014; Orr et al. 2018). Values closer to zero mean a stronger response (weaker buffering).">
        RF = (∂ ln pCO₂ / ∂ ln DIC)_TA ; γ_DIC = (∂ ln[CO₂*]/∂DIC)⁻¹_TA , β_DIC = (∂ ln[H⁺]/∂DIC)⁻¹_TA , ω_DIC = (∂ ln Ω/∂DIC)⁻¹_TA (and the same for TA at constant DIC)
      </Eq>
      <Eq note="Q: isocapnic quotient (Humphreys et al. 2018); β here is the isocapnic derivative, not Egleston’s β_DIC. ψ: Frankignoulle et al. (1994).">
        Q = s = (∂TA/∂DIC)_pCO₂ ; β = 1/Q = (∂DIC/∂TA)_pCO₂ ; ψ = 2β − 1 = 2/Q − 1
      </Eq>
      <Eq note="Linear form (synthesis A2), evaluated at the state where the water re-equilibrates (air pCO₂ and the equilibration temperature), not at the in-situ state. For perturbations of 100 µmol kg⁻¹ or more the tab also shows a full re-solve (ψ for a 100 µmol step).">
        committed uptake from the air = β·ΔTA − ΔDIC (+ = CO₂ into the water) ; precipitation (−2, −1): −ψ, i.e. a release of ψ mol CO₂ per mol CaCO₃
      </Eq>
      <p className="sci-p">
        Two different numbers describe calcification: the closed-system rise of CO₂* <Explain entry={SCI_GLOSSARY.closedRise} /> before any gas
        exchange (Zeebe’s ≈0.03 mol per mol, ZEE p.146), and ψ, the CO₂ eventually released once the water returns to the same pCO₂. The
        table shows both for every reference water.
      </p>

      <SubHead>
        Reference waters <LiveTag />
      </SubHead>
      <p className="sci-p">
        Waters used in the synthesis (B3–B4 and presets D1, D3–D5, D8). Each lists its source and the inputs the source does not give.
        Constants: {inputs.constantsMode === 'documented' ? 'as documented by each source (switch to Settings in the panel on the left)' : 'from Settings for every water'}.
        Air: {facts.airLabel}.
      </p>
      <ReferenceWaterCards inputs={inputs} settingsOptions={settingsOptions} />
      <ReferenceTable facts={facts} />
      <details className="group sci-details">
        <summary>
          Egleston et al. (2010) buffer factors of the same states <span className="group__meta">mmol kg⁻¹</span>
        </summary>
        <div className="group__body">
          <EglestonTable facts={facts} />
        </div>
      </details>
      <PsiChart facts={facts} inputs={inputs} settingsOptions={settingsOptions} air={air} />
      <Src>
        ψ for a finite step: precipitate 100 µmol kg⁻¹ CaCO₃ and re-equilibrate to the starting pCO₂ (how Pernet’s 0.71 is defined, PER p.12).
        Closed-system CO₂* rise: central difference along (−2, −1). Tomasetti samples: Table 5 (T23 p.11) with the {inputs.constantsMode === 'documented' ? 'Tomasetti constants' : 'Settings constants'}.
      </Src>
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const CarbonateSection = memo(CarbonateSectionImpl);
