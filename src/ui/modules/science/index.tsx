/**
 * Science & references tab: the equations, constants, process stoichiometry, air–sea bookkeeping, reef-model concepts,
 * claims, conflicts and sources behind every number in the simulator. Tables of computed values are live (engine,
 * process registry, models); literature values are quoted with their source and page. The assumptions behind the
 * live examples persist to localStorage ('wcs.science.v1') and export/import as a JSON scenario file.
 */
import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Callout, Explain, Segmented } from '../../components';
import { GLOSSARY } from '../../glossary';
import { downloadText, fileStamp } from '../../lib/download';
import { describeError } from '../../lib/errors';
import { readStored, writeStored } from '../../lib/storage';
import { BORON_OPTIONS, K1K2_OPTIONS, KF_OPTIONS, KSO4_OPTIONS, PH_SCALES } from '../../settings/optionInfo';
import { useSettings } from '../../settings/SettingsContext';
import { AirSeaSection } from './AirSeaSection';
import { BibliographySection } from './BibliographySection';
import { CarbonateSection } from './CarbonateSection';
import { ClaimsSection } from './ClaimsSection';
import { LiveTag, NumInput, Readout, Section, SmartLink, fx } from './common';
import { ConflictsSection } from './ConflictsSection';
import { GlossarySection } from './GlossarySection';
import { TAGS } from './content';
import { computeLiveFacts } from './facts';
import { SCI_GLOSSARY } from './glossary';
import {
  ATMOSPHERE_LIMITS,
  DEFAULT_SCIENCE_INPUTS,
  SCIENCE_STORAGE_KEY,
  isAtmosphereInRange,
  makeScenario,
  parseScenario,
  sanitizeScienceInputs,
  scenarioToJson,
  type AirMode,
  type ConstantsMode,
  type ScenarioSettings,
  type ScienceInputs,
} from './inputs';
import { ProcessSection } from './ProcessSection';
import { ReefSection } from './ReefSection';
import { EQUILIBRATION_CHOICES, REFERENCE_STATE_IDS, type AirSpec, type EvalContext } from './referenceWaters';
import './science.css';

const TOC: { id: string; label: string }[] = [
  { id: 'sci-intro', label: 'How to read this' },
  { id: 'sci-carbonate', label: '1 Carbonate system' },
  { id: 'sci-processes', label: '2 Process stoichiometry' },
  { id: 'sci-airsea', label: '3 Air–sea exchange' },
  { id: 'sci-reef', label: '4 Reef model concepts' },
  { id: 'sci-claims', label: '5 Claims to test' },
  { id: 'sci-conflicts', label: '6 Minor Point, conflicts' },
  { id: 'sci-bibliography', label: '7 Bibliography' },
  { id: 'sci-glossary', label: '8 Glossary' },
];

type SetInput = <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void;

function Assumptions({ inputs, setInput, onReset }: { inputs: ScienceInputs; setInput: SetInput; onReset: () => void }) {
  return (
    <div className="sci-assumptions" role="group" aria-labelledby="sci-assumptions-h">
      <h3 id="sci-assumptions-h" className="sci-aside__title">
        Assumptions for the live examples
      </h3>
      <div className="sci-assumptions__row">
        <span className="field__label">Constants for the reference waters</span>
        <Segmented<ConstantsMode>
          ariaLabel="Constants for the reference waters"
          value={inputs.constantsMode}
          onChange={(v) => setInput('constantsMode', v)}
          options={[
            { value: 'documented', label: 'As each source', title: 'The constants each source states, or that reproduce its printed values' },
            { value: 'settings', label: 'Settings', title: 'The constant set chosen in Settings, for every water' },
          ]}
        />
      </div>
      <div className="sci-assumptions__row">
        <span className="field__label">
          Air pCO₂ for equilibration <Explain term="xCO2" />
        </span>
        <Segmented<AirMode>
          ariaLabel="Air pCO2 for equilibration"
          value={inputs.airMode}
          onChange={(v) => setInput('airMode', v)}
          options={[
            { value: 'fixed', label: 'Fixed value' },
            { value: 'settings', label: 'From Settings', title: 'xCO₂ and pressure from Settings, water-vapour corrected at each T and S' },
          ]}
        />
      </div>
      {inputs.airMode === 'fixed' ? (
        <NumInput
          label="Air pCO₂"
          unit="µatm"
          value={inputs.airPCO2}
          min={0}
          max={100000}
          exclusiveMin
          step={10}
          hint="420 µatm: the synthesis illustration value (C1)"
          onCommit={(v) => setInput('airPCO2', v)}
        />
      ) : null}
      <label className="field">
        <span className="field__label">Equilibration water (β, ψ, s, τ_eq)</span>
        <select className="select" value={inputs.eqStateId} onChange={(e) => setInput('eqStateId', e.target.value)}>
          {EQUILIBRATION_CHOICES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <div className="inputs__grid">
        <NumInput label="Depth h" unit="m" value={inputs.depth} min={0} max={10000} exclusiveMin step={0.5} onCommit={(v) => setInput('depth', v)} />
        <NumInput label="Pulse G" unit="mol m⁻²" value={inputs.pulse} min={0} max={1e9} exclusiveMin step={0.1} onCommit={(v) => setInput('pulse', v)} />
        <NumInput label="k low" unit="cm h⁻¹" value={inputs.kLow} min={0} max={1000} exclusiveMin step={0.5} onCommit={(v) => setInput('kLow', Math.min(v, inputs.kHigh))} />
        <NumInput label="k high" unit="cm h⁻¹" value={inputs.kHigh} min={0} max={1000} exclusiveMin step={0.5} onCommit={(v) => setInput('kHigh', Math.max(v, inputs.kLow))} />
        <NumInput label="Residence τ_res" unit="d" value={inputs.residenceTime} min={0} max={1e6} exclusiveMin step={1} onCommit={(v) => setInput('residenceTime', v)} />
        <NumInput label="Horizon" unit="d" value={inputs.horizon} min={0} max={1e6} exclusiveMin step={30} onCommit={(v) => setInput('horizon', v)} />
        <NumInput
          label="Receiving depth"
          unit="m"
          value={inputs.receivingDepth}
          min={0}
          max={10000}
          exclusiveMin
          step={1}
          onCommit={(v) => setInput('receivingDepth', v)}
        />
      </div>
      <p className="field__hint">
        Defaults: h ≈ 2 m (T23 p.3); k 2–5 cm h⁻¹, the critique’s placeholder (k is MISSING); τ_res 8.45 d, a Zhangzidao analogue (CHEN p.6;
        Shinnecock MISSING); horizon, pulse and receiving depth are illustrations [A].
      </p>
      <button type="button" className="btn btn--small" onClick={onReset}>
        Reset assumptions
      </button>
    </div>
  );
}

function sameSettings(a: ScenarioSettings, b: ScenarioSettings): boolean {
  const o = a.options;
  const p = b.options;
  return (
    o.k1k2 === p.k1k2 &&
    o.kso4 === p.kso4 &&
    o.kf === p.kf &&
    o.totalBoron === p.totalBoron &&
    o.pHScale === p.pHScale &&
    a.atmosphere.xCO2 === b.atmosphere.xCO2 &&
    a.atmosphere.pressureAtm === b.atmosphere.pressureAtm
  );
}

interface ImportNote {
  tone: 'info' | 'warn' | 'error';
  title: string;
  body?: string;
  settings?: ScenarioSettings;
}

/**
 * `progressive` (default true): sections 3–8 mount in a transition after the first paint so the initial render is not
 * one long task; tests render everything at once with progressive = false.
 */
export default function ScienceModule({ progressive = true }: { progressive?: boolean }) {
  const { options, atmosphere, setOption, setAtmosphere, openSettings } = useSettings();
  const [stage, setStage] = useState(progressive ? 1 : 2);
  useEffect(() => {
    if (stage >= 2) return;
    const id = window.setTimeout(() => startTransition(() => setStage(2)), 0);
    return () => window.clearTimeout(id);
  }, [stage]);
  const [inputs, setInputs] = useState<ScienceInputs>(() => sanitizeScienceInputs(readStored(SCIENCE_STORAGE_KEY), REFERENCE_STATE_IDS));
  const [note, setNote] = useState<ImportNote | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    writeStored(SCIENCE_STORAGE_KEY, inputs);
  }, [inputs]);

  const setInput: SetInput = useCallback((k, v) => setInputs((prev) => (prev[k] === v ? prev : { ...prev, [k]: v })), []);

  // Live numbers are recomputed from a deferred copy so typing stays responsive (the full set takes ~10 ms).
  const deferred = useDeferredValue(inputs);
  const air: AirSpec = useMemo(
    () => (deferred.airMode === 'fixed' ? { mode: 'fixed', pCO2: deferred.airPCO2 } : { mode: 'settings', xCO2: atmosphere.xCO2, pressureAtm: atmosphere.pressureAtm }),
    [deferred.airMode, deferred.airPCO2, atmosphere.xCO2, atmosphere.pressureAtm],
  );
  const ctx: EvalContext = useMemo(() => ({ mode: deferred.constantsMode, settingsOptions: options, air }), [deferred.constantsMode, options, air]);
  const facts = useMemo(
    () =>
      computeLiveFacts({
        ctx,
        eqStateId: deferred.eqStateId,
        depth: deferred.depth,
        kLow: deferred.kLow,
        kHigh: deferred.kHigh,
        residenceTime: deferred.residenceTime,
      }),
    [ctx, deferred.eqStateId, deferred.depth, deferred.kLow, deferred.kHigh, deferred.residenceTime],
  );

  // Each section receives the same inputs object, but only a new one when a field it reads changes, so that typing in
  // one section does not re-render the others (sections are memoised). Keep these dependency lists in sync with the
  // fields each section reads.
  const carbonateInputs = useMemo(
    () => inputs,
    [inputs.constantsMode, inputs.probeTemperature, inputs.probeSalinity, inputs.probePressure],
  );
  const processInputs = useMemo(() => inputs, [inputs.vectorScale]);
  const airSeaInputs = useMemo(
    () => inputs,
    [
      inputs.kLow,
      inputs.kHigh,
      inputs.windSpeed,
      inputs.currentSpeed,
      inputs.depth,
      inputs.residenceTime,
      inputs.horizon,
      inputs.receivingDepth,
      inputs.pulse,
      inputs.pulseK,
    ],
  );
  const claimInputs = useMemo(() => inputs, [inputs.claimSide, inputs.claimVerdict, inputs.claimQuery]);
  const bibInputs = useMemo(() => inputs, [inputs.bibQuery]);
  const glossaryInputs = useMemo(() => inputs, [inputs.glossaryQuery]);

  const onExport = () => {
    const scenario = makeScenario(inputs, { options, atmosphere: { xCO2: atmosphere.xCO2, pressureAtm: atmosphere.pressureAtm } });
    downloadText(scenarioToJson(scenario), `science-scenario_${fileStamp()}.json`, 'application/json;charset=utf-8');
    setNote({ tone: 'info', title: 'Scenario exported', body: 'The file holds this tab’s assumptions and, for reference, the constants and atmosphere from Settings.' });
  };

  const onImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = parseScenario(await file.text(), REFERENCE_STATE_IDS);
      if (!parsed.ok) {
        setNote({ tone: 'error', title: 'Could not import the scenario', body: parsed.error });
        return;
      }
      setInputs(parsed.inputs);
      const current: ScenarioSettings = { options, atmosphere: { xCO2: atmosphere.xCO2, pressureAtm: atmosphere.pressureAtm } };
      const differs = parsed.settings && !sameSettings(parsed.settings, current);
      setNote({
        tone: differs ? 'warn' : 'info',
        title: `Scenario imported${parsed.savedAt ? ` (saved ${parsed.savedAt})` : ''}`,
        body: differs
          ? 'It was saved with different constants or atmosphere in Settings. Settings are global, so they are not changed unless you apply them.'
          : undefined,
        settings: differs ? parsed.settings : undefined,
      });
    } catch (err) {
      setNote({ tone: 'error', title: 'Could not read the file', body: describeError(err) });
    }
  };

  const applyScenarioSettings = (s: ScenarioSettings) => {
    const o = s.options;
    const valid =
      (K1K2_OPTIONS as string[]).includes(o.k1k2) &&
      (KSO4_OPTIONS as string[]).includes(o.kso4) &&
      (KF_OPTIONS as string[]).includes(o.kf) &&
      (BORON_OPTIONS as string[]).includes(o.totalBoron) &&
      (PH_SCALES as string[]).includes(o.pHScale);
    if (!valid) {
      setNote({ tone: 'error', title: 'The scenario’s Settings use options this build does not know; they were not applied.' });
      return;
    }
    // Same limits as Settings (its sanitiser and drawer): a value outside them would be applied for this session and
    // then silently reset to the default on reload.
    if (!isAtmosphereInRange(s.atmosphere)) {
      setNote({
        tone: 'error',
        title: 'The scenario’s atmosphere is outside the range Settings accept; nothing was applied.',
        body: `xCO₂ must be ${ATMOSPHERE_LIMITS.xCO2.min}–${ATMOSPHERE_LIMITS.xCO2.max.toLocaleString('en-US')} ppm and pressure ${ATMOSPHERE_LIMITS.pressureAtm.min}–${ATMOSPHERE_LIMITS.pressureAtm.max} atm; the file has ${String(s.atmosphere.xCO2)} ppm and ${String(s.atmosphere.pressureAtm)} atm.`,
      });
      return;
    }
    setOption('k1k2', o.k1k2);
    setOption('kso4', o.kso4);
    setOption('kf', o.kf);
    setOption('totalBoron', o.totalBoron);
    setOption('pHScale', o.pHScale);
    setAtmosphere({ xCO2: s.atmosphere.xCO2, pressureAtm: s.atmosphere.pressureAtm });
    setNote({ tone: 'info', title: 'The scenario’s constants and atmosphere were applied to Settings.' });
  };

  const eq = facts.eq;
  return (
    <div className="module module--science">
      <div className="module__head">
        <div>
          <h2 className="module__title">Science &amp; references</h2>
          <p className="module__lede">
            The equations, constants, process vectors, bookkeeping rules, claims and sources behind every calculation in this simulator.
          </p>
        </div>
        <div className="sci-head-tools">
          <button type="button" className="btn" onClick={onExport}>
            Export scenario
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            Import scenario
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onImportFile} />
        </div>
      </div>

      {note ? (
        <Callout tone={note.tone} title={note.title} className="sci-note-callout">
          {note.body}
          {note.settings ? (
            <div className="sci-note-callout__actions">
              <button type="button" className="btn btn--small" onClick={() => applyScenarioSettings(note.settings!)}>
                Apply its constants and atmosphere
              </button>
              <button type="button" className="btn btn--small btn--quiet" onClick={() => setNote(null)}>
                Keep current Settings
              </button>
            </div>
          ) : (
            <div className="sci-note-callout__actions">
              <button type="button" className="btn btn--small btn--quiet" onClick={() => setNote(null)}>
                Dismiss
              </button>
            </div>
          )}
        </Callout>
      ) : null}

      <div className="sci">
        <aside className="sci__aside" aria-label="Contents and assumptions">
          <nav aria-label="Sections of this tab">
            <h3 className="sci-aside__title">Contents</h3>
            <ol className="sci-toc">
              {TOC.map((t) => (
                <li key={t.id}>
                  <SmartLink href={t.id}>{t.label}</SmartLink>
                </li>
              ))}
            </ol>
          </nav>
          <Assumptions inputs={inputs} setInput={setInput} onReset={() => setInputs({ ...DEFAULT_SCIENCE_INPUTS })} />
        </aside>

        <div className="sci__main">
          <Section id="sci-intro" title="How to read this" lede={null}>
            <div className="sci-intro">
              <p>
                This tab documents what the simulator computes and where each piece comes from, and it lists the claims made on both sides of the
                question “are oyster reefs, or bivalves, a net CO₂ sink?” with the test the simulator applies to each. It does not take a side:
                where a statement or an error favours one side, that is said, and overreach is flagged on both.
              </p>
              <ul className="sci-list">
                <li>
                  Numbers marked <LiveTag /> are computed now by the engine, the process registry or the models, with the assumptions in the left
                  panel; literature values are quoted with document and page (keys such as T23 p.11 are listed in the bibliography).
                </li>
                <li>
                  Sign convention for every air–sea flux and ledger: <strong>positive = CO₂ into the water</strong> (uptake from the atmosphere);
                  sources that use another sign are converted and labelled. Two labelled exceptions: Fodrie’s F keeps his sign (+ = source), and
                  the Process lab shows committed exchange as F_out = ΔDIC − β·ΔTA (+ = to the air), the synthesis’ form. In this convention
                  calcification is −ψ (a release) and dissolution +ψ (an uptake).
                </li>
                <li>
                  Carbon in shell, buried organic matter or tissue is a <em>stock</em>. It is reported in its own ledger and never counted as
                  removal from the atmosphere by itself.
                </li>
                <li>
                  Constants in use: {inputs.constantsMode === 'documented' ? 'each reference water uses the constants its source states or that reproduce its printed values' : 'the set chosen in Settings for every water'}.{' '}
                  <button type="button" className="linklike" onClick={openSettings}>
                    Open Settings
                  </button>{' '}
                  to change the global set. Results for publication should be confirmed with PyCO2SYS or seacarb.
                </li>
              </ul>
              <details className="group sci-details">
                <summary>Tags used in citations and parameters</summary>
                <div className="group__body">
                  <dl className="sci-tags">
                    {TAGS.map((t) => (
                      <div key={t.tag}>
                        <dt>{t.tag}</dt>
                        <dd>{t.meaning}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </details>
            </div>
          </Section>

          <div className="sci-readouts" role="group" aria-label="Key values at the equilibration state">
            <Readout label="ψ" unit="mol CO₂ / mol CaCO₃" value={fx(eq.psi, 3)} explain={GLOSSARY.psi} sub={eq.label} />
            <Readout label="β = ∂DIC/∂TA at constant pCO₂" value={fx(eq.beta, 3)} explain={SCI_GLOSSARY.beta} />
            <Readout label="s, pCO₂-neutral ΔTA/ΔDIC" value={fx(eq.s, 3)} explain={SCI_GLOSSARY.s} />
            <Readout label="Revelle factor" value={fx(eq.revelle, 2)} explain={GLOSSARY.revelle} />
            <Readout label="τ_eq" unit="d" value={`${fx(facts.tau.low, 0)}–${fx(facts.tau.high, 0)}`} explain={SCI_GLOSSARY.tauEq} sub={`h ${fx(deferred.depth, 1)} m, k ${fx(deferred.kLow, 1)}–${fx(deferred.kHigh, 1)} cm h⁻¹`} />
            <Readout label="Closed-system CO₂* rise" unit="per CaCO₃" value={fx(eq.co2RiseClosed, 3)} explain={SCI_GLOSSARY.closedRise} />
          </div>
          <p className="sci-readouts__caption">
            {eq.waterName}: TA {fx(eq.alkalinity, 1)} µmol kg⁻¹, {fx(eq.temperature, 2)} °C, S {fx(eq.salinity, 2)}, in equilibrium with the air ({facts.airLabel}): DIC{' '}
            {fx(eq.dic, 1)} µmol kg⁻¹.
          </p>
          {eq.error ? (
            <Callout tone="error" title="The equilibration state could not be computed">
              {eq.error}
            </Callout>
          ) : null}
          {facts.errors.length ? (
            <Callout tone="warn" title={`${facts.errors.length} live value${facts.errors.length === 1 ? '' : 's'} could not be computed with these constants`}>
              <ul>
                {facts.errors.slice(0, 8).map((er) => (
                  <li key={er}>{er}</li>
                ))}
                {facts.errors.length > 8 ? <li>… and {facts.errors.length - 8} more.</li> : null}
              </ul>
            </Callout>
          ) : null}

          <CarbonateSection facts={facts} inputs={carbonateInputs} setInput={setInput} settingsOptions={options} air={air} />
          <ProcessSection facts={facts} inputs={processInputs} setInput={setInput} />
          {stage >= 2 ? (
            <>
              <AirSeaSection facts={facts} inputs={airSeaInputs} setInput={setInput} air={air} />
              <ReefSection />
              <ClaimsSection facts={facts} inputs={claimInputs} setInput={setInput} />
              <ConflictsSection facts={facts} />
              <BibliographySection inputs={bibInputs} setInput={setInput} />
              <GlossarySection inputs={glossaryInputs} setInput={setInput} />
            </>
          ) : (
            <p className="loading" role="status">
              Preparing sections 3–8…
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
