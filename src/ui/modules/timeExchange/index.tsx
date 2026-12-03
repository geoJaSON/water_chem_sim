/**
 * Module 3: time and exchange. A well-mixed box (depth, flushing, wind-driven gas exchange, processes from the
 * registry with time-dependent rates) run together with its counterfactual twin (src/models/box.ts), in a Web Worker.
 * Shows pCO₂ against the air, the chemistry, the air–sea flux and the attributable ledger of the exchange: realised
 * locally, exported before equilibrating, realised downstream, not yet realised, still in the box — next to the
 * separate stored-carbon ledger. Presets document every input with its source and flag MISSING inputs.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { CONSTANT_PRESETS } from '../../../engine/presets';
import { Callout } from '../../components';
import { downloadText, fileStamp, safeFilename } from '../../lib/download';
import { describeError } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { readStored, writeStored } from '../../lib/storage';
import { useSettings, type AtmosphereSettings } from '../../settings';
import { K1K2_INFO, PH_SCALE_LABEL } from '../../settings/optionInfo';
import { ConfigPanel } from './ConfigPanel';
import { ExplainPanel } from './ExplainPanel';
import { ImportNotice } from './ImportNotice';
import {
  buildBoxConfig,
  buildFlushingComparison,
  ownAtmosphereFrom,
  parseScenarioFile,
  parseSweep,
  runKey,
  sameOptions,
  serializeScenario,
  STORAGE_KEY,
  type BuildContext,
  type ImportedScenario,
  type ScenarioForm,
} from './model';
import { findScenarioPreset, loadPreset, SCENARIO_PRESETS, type PresetBuild, type ScenarioPreset } from './presets';
import { PresetPanel } from './PresetPanel';
import { restoreState, type RestoredState } from './restore';
import { ResultsView } from './ResultsView';
import type { JobOutcome } from './runner';
import { SweepView } from './SweepView';
import { useBoxRunner, type RunnerState } from './useBoxRunner';
import './timeExchange.css';

interface RunMeta {
  key: string;
}

interface ImportInfo {
  ok: ImportedScenario | null;
  error: string | null;
  /** the saved Settings atmosphere, once the tab was switched to it (its own xCO₂) */
  appliedAtmosphere?: AtmosphereSettings | null;
}

function initialState(options: BuildContext['options']): RestoredState {
  return restoreState(readStored(STORAGE_KEY), options);
}

const FIELD_NAMES: Record<string, string> = {
  initial: 'Initial water',
  inflow: 'Inflow water',
  wind: 'Wind',
  gas: 'Gas transfer',
  temperature: 'Temperature',
  salinity: 'Salinity',
  receiving: 'Receiving water',
  atmosphere: 'Atmosphere',
  proc: 'Processes',
};

function RunStatus({ state, what }: { state: RunnerState<RunMeta>; what: string }) {
  const seconds = `${formatNumber(state.elapsedMs / 1000, { decimals: state.elapsedMs < 10000 ? 2 : 1 })} s`;
  if (state.status === 'running') {
    const p = state.progress;
    const determinate = p && p.total > 1;
    return (
      <span className="tx-status">
        {determinate ? (
          <progress className="tx-progress" value={p.done} max={p.total} aria-label={`${what} progress`} />
        ) : (
          <progress className="tx-progress" aria-label={`${what} running`} />
        )}
        <span>
          {what}: {p?.label ?? 'starting'}
          {determinate ? ` (${p.done + 1} of ${p.total})` : ''}
          {state.mode === 'main thread' ? ' · on the main thread (no worker available)' : ''}
        </span>
        <span aria-hidden="true">· {seconds}</span>
      </span>
    );
  }
  if (state.status === 'done') {
    return (
      <span className="tx-status">
        {what} finished in {seconds}
        {state.mode ? ` (${state.mode === 'worker' ? 'background worker' : 'main thread'})` : ''}.
      </span>
    );
  }
  if (state.status === 'cancelled') return <span className="tx-status">{what} cancelled.</span>;
  return null;
}

function ResultUpdate({ message, label, disabled, onUpdate }: { message: string; label: string; disabled: boolean; onUpdate: () => void }) {
  return (
    <div className="tx-stale">
      <span role="status">{message}</span>
      <button type="button" className="btn btn--small" onClick={onUpdate} disabled={disabled}>
        {label}
      </button>
    </div>
  );
}

export default function TimeExchangeModule() {
  const { options, atmosphere, activePreset, applyPreset, setOption, openSettings, setWorkingConditions } = useSettings();
  const ctx = useMemo<BuildContext>(() => ({ options, atmosphere: { xCO2: atmosphere.xCO2, pressureAtm: atmosphere.pressureAtm } }), [options, atmosphere]);
  const [init] = useState<RestoredState>(() => initialState(options));
  const [form, setForm] = useState<ScenarioForm>(init.form);
  const [baseline, setBaseline] = useState<PresetBuild | null>(init.baseline);
  const [importInfo, setImportInfo] = useState<ImportInfo | null>(null);
  const [restoreNotes, setRestoreNotes] = useState<string[]>(init.warnings);
  const fileRef = useRef<HTMLInputElement>(null);
  const single = useBoxRunner<RunMeta>();
  const sweep = useBoxRunner<RunMeta>();

  useEffect(() => {
    writeStored(STORAGE_KEY, { version: 1, scenario: form, baseline: baseline?.form ?? null });
  }, [form, baseline]);

  const deferred = useDeferredValue(form);
  const built = useMemo(() => buildBoxConfig(deferred, ctx), [deferred, ctx]);
  const startT = built.start?.temperature;
  const startS = built.start?.salinity;
  useEffect(() => {
    if (startT !== undefined && startS !== undefined) setWorkingConditions({ temperature: startT, salinity: startS, pressure: 0 });
  }, [startT, startS, setWorkingConditions]);

  const update = useCallback((patch: Partial<ScenarioForm>) => setForm((f) => ({ ...f, ...patch })), []);

  const startSingle = useCallback(
    (f: ScenarioForm) => {
      const b = buildBoxConfig(f, ctx);
      if (b.config) single.run({ kind: 'single', config: b.config }, { key: runKey(b.config) });
    },
    [ctx, single],
  );
  const startSweep = useCallback(
    (f: ScenarioForm) => {
      const s = buildFlushingComparison(f, ctx);
      if (s.config) sweep.run({ kind: 'sweep', config: s.config, residenceTimes: s.values }, { key: runKey(s.config, s.values) });
    },
    [sweep, ctx],
  );

  // run the restored or default scenario once when the tab first opens
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current) return;
    autoRan.current = true;
    startSingle(form);
    if (findScenarioPreset(form.presetId)?.sweep) startSweep(form);
  }, [form, startSingle, startSweep]);

  const onLoadPreset = (p: ScenarioPreset) => {
    const b = loadPreset(p, { options });
    setForm(b.form);
    setBaseline(b);
    setImportInfo(null);
    setRestoreNotes([]);
    startSingle(b.form);
    if (p.sweep) startSweep(b.form);
    else sweep.reset();
  };

  const onExport = () => {
    // records the air this scenario runs with (atmosphereUsed) next to the Settings in use
    const text = serializeScenario(form, ctx);
    downloadText(text, `${safeFilename(form.name || 'time-exchange-scenario')}_${fileStamp()}.json`, 'application/json;charset=utf-8');
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imp = parseScenarioFile(await file.text());
      const p = findScenarioPreset(imp.scenario.presetId);
      if (imp.scenario.presetId !== null && !p) {
        imp.warnings.push(`The scenario was loaded from a preset ("${imp.scenario.presetId}") that is not in this version; its sources are not shown.`);
      }
      setForm(imp.scenario);
      setBaseline(p ? loadPreset(p, { options }) : null);
      setImportInfo({ ok: imp, error: null, appliedAtmosphere: null });
      setRestoreNotes([]);
    } catch (err) {
      setImportInfo({ ok: null, error: describeError(err) });
    }
  };

  // the tab's own xCO₂ with the saved values: reproduces a run that followed Settings; Settings are not changed
  const onUseSavedAtmosphere = (saved: AtmosphereSettings) => {
    setForm((f) => ({ ...f, atmosphere: ownAtmosphereFrom(f.atmosphere, saved) }));
    setImportInfo((i) => (i ? { ...i, appliedAtmosphere: saved } : i));
  };

  // changes Constants for every tab (the notice says so)
  const onApplyConstants = (saved: BuildContext['options']) => {
    const preset = CONSTANT_PRESETS.find((c) => sameOptions(c.options, saved));
    if (preset) applyPreset(preset.id);
    else {
      setOption('k1k2', saved.k1k2);
      setOption('kso4', saved.kso4);
      setOption('kf', saved.kf);
      setOption('totalBoron', saved.totalBoron);
      setOption('pHScale', saved.pHScale);
    }
  };

  const preset = findScenarioPreset(form.presetId);
  const singleOutcome: JobOutcome | null = single.state.outcome;
  const sweepOutcome: JobOutcome | null = sweep.state.outcome;
  const sweepCheck = useMemo(() => buildFlushingComparison(deferred, ctx), [deferred, ctx]);
  const singleKey = useMemo(() => runKey(built.config), [built]);
  const sweepKey = useMemo(() => runKey(sweepCheck.config, sweepCheck.values), [sweepCheck]);
  const singleStale = singleOutcome !== null && single.state.outcomeMeta?.key !== singleKey;
  const sweepStale = sweepOutcome !== null && sweep.state.outcomeMeta?.key !== sweepKey;
  const timesChanged =
    sweepOutcome?.kind === 'sweep' &&
    (sweepCheck.values.length !== sweepOutcome.items.length || sweepOutcome.items.some((item, i) => item.residenceTime !== sweepCheck.values[i]));
  const comparisonChange = timesChanged ? 'Flushing times changed.' : 'Comparison inputs changed.';
  const singleRunning = single.state.status === 'running';
  const sweepRunning = sweep.state.status === 'running';
  const sweepParse = parseSweep(form.sweep);
  const errorEntries = Object.entries(built.errors);

  return (
    <div className="module module--time">
      <div className="module__head">
        <div>
          <h2 className="module__title">Time and exchange</h2>
          <p className="module__lede">
            A body of water with a set depth, flushing time and wind, so that the CO₂ committed by a process plays out over days to months — locally,
            downstream, or not yet.
          </p>
        </div>
        <div className="tx-filebar">
          <button type="button" className="btn btn--small" onClick={onExport}>
            Export scenario (JSON)
          </button>
          <button type="button" className="btn btn--small" onClick={() => fileRef.current?.click()}>
            Import scenario
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onImport} />
          <button type="button" className="btn btn--small btn--quiet" onClick={() => onLoadPreset(SCENARIO_PRESETS[0])} title="Load the first preset">
            Reset
          </button>
        </div>
      </div>

      <section className="tx-intro" aria-labelledby="tx-intro-title">
        <h3 id="tx-intro-title" className="tx-intro__title">
          How to read this
        </h3>
        <p>
          The box is a well-mixed body of water exchanging CO₂ with the air through a wind-driven transfer velocity. Every run is paired with a{' '}
          <strong>counterfactual twin</strong> (the same water, flushing and forcing with all processes off); everything labelled{' '}
          <strong>attributable</strong> is run minus twin. Fluxes and ledgers are <strong>positive when CO₂ goes into the water</strong> (removal from
          the atmosphere) and negative when it is released. A process commits an exchange with the air: the ledger shows how much is realised in the
          box, how much leaves with the outflow before equilibrating and is realised downstream or not yet, and how much is still pending. Stored
          carbon (shell CaCO₃, organic matter) is a separate ledger and is never counted as atmospheric removal. Presets list the source of every
          input and flag what the literature does not provide.
        </p>
      </section>

      {restoreNotes.length > 0 ? (
        <Callout tone="warn" title="Restored the last session with changes">
          <ul>
            {restoreNotes.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p>
            Check these inputs before relying on the results.{' '}
            <button type="button" className="btn btn--small" onClick={() => setRestoreNotes([])}>
              Dismiss
            </button>
          </p>
        </Callout>
      ) : null}

      {importInfo?.error ? (
        <Callout tone="error" title="Could not import the scenario">
          {importInfo.error}
        </Callout>
      ) : importInfo?.ok ? (
        <ImportNotice
          imported={importInfo.ok}
          form={form}
          options={options}
          settingsAtmosphere={ctx.atmosphere}
          appliedAtmosphere={importInfo.appliedAtmosphere ?? null}
          onUseSavedAtmosphere={onUseSavedAtmosphere}
          onApplyConstants={onApplyConstants}
        />
      ) : null}

      <div className="tx">
        <aside className="tx__config" aria-label="Scenario inputs">
          <ConfigPanel form={form} update={update} built={built} options={options} settingsAtmosphere={atmosphere} />
        </aside>

        <div className="tx__main">
          <PresetPanel
            preset={preset}
            build={preset && baseline && baseline.form.presetId === preset.id ? baseline : null}
            form={form}
            onLoad={onLoadPreset}
            activeConstants={activePreset}
            onApplyConstants={applyPreset}
          />

          <div className="tx-constants">
            <span>
              Constants: <strong>{activePreset ? activePreset.label : 'custom set'}</strong> (K1, K2 {K1K2_INFO[options.k1k2]?.short ?? options.k1k2}; pH on
              the {PH_SCALE_LABEL[options.pHScale]})
            </span>
            <button type="button" className="btn btn--small" onClick={openSettings}>
              Change constants
            </button>
          </div>

          <section className="tx-card tx-runbar" aria-label="Run the model">
            <div className="tx-runbar__row">
              <button type="button" className="btn btn--primary" disabled={!built.config || singleRunning} onClick={() => startSingle(form)}>
                {singleRunning ? 'Running scenario…' : 'Run scenario'}
              </button>
              {singleRunning ? (
                <button type="button" className="btn btn--small" onClick={single.cancel}>
                  Cancel
                </button>
              ) : null}
              <span aria-live="polite">
                <RunStatus state={single.state} what="Run and twin" />
              </span>
            </div>
            <div className="tx-runbar__row">
              <label className="tx-runbar__sweep">
                <span>Flushing comparison, τ_res (d)</span>
                <input
                  className="field__input tx-sweepinput"
                  type="text"
                  inputMode="decimal"
                  value={form.sweep}
                  onChange={(e) => update({ sweep: e.target.value })}
                  aria-invalid={sweepParse.error ? true : undefined}
                />
              </label>
              <button
                type="button"
                className="btn"
                disabled={!sweepCheck.config || sweepRunning}
                onClick={() => startSweep(form)}
                title="Run the current scenario at each residence time (flushed, same inflow and receiving water)"
              >
                {sweepRunning ? 'Running comparison…' : 'Run comparison'}
              </button>
              {sweepRunning ? (
                <button type="button" className="btn btn--small" onClick={sweep.cancel}>
                  Cancel
                </button>
              ) : null}
              <span aria-live="polite">
                {sweepCheck.error ? <span className="field__error">{sweepCheck.error}</span> : <RunStatus state={sweep.state} what="Comparison" />}
              </span>
            </div>
          </section>

          {!built.config ? (
            <Callout tone="info" title="Fix these inputs to run">
              <ul>
                {built.problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
                {errorEntries.slice(0, 10).map(([k, v]) => (
                  <li key={k}>
                    {FIELD_NAMES[k.split('.')[0]] ? `${FIELD_NAMES[k.split('.')[0]]}: ` : ''}
                    {v}
                  </li>
                ))}
                {errorEntries.length > 10 ? <li>… and {errorEntries.length - 10} more</li> : null}
              </ul>
            </Callout>
          ) : null}

          {single.state.status === 'error' ? (
            <Callout tone="error" title="The model could not run this scenario">
              {single.state.error}
            </Callout>
          ) : null}
          {sweep.state.status === 'error' ? (
            <Callout tone="error" title="The flushing comparison failed">
              {sweep.state.error}
            </Callout>
          ) : null}

          {singleOutcome?.kind === 'single' ? (
            <section aria-label="Scenario results">
              {singleStale ? (
                <ResultUpdate
                  message={built.config ? 'Scenario inputs changed. Showing the previous run.' : 'Correct the scenario inputs to update these results.'}
                  label={singleRunning ? 'Updating scenario…' : 'Update scenario'}
                  disabled={!built.config || singleRunning}
                  onUpdate={() => startSingle(form)}
                />
              ) : null}
              <div className={singleStale || singleRunning ? 'tx-isstale' : undefined} aria-busy={singleRunning}>
                <ResultsView outcome={singleOutcome} pHScale={singleOutcome.result.config.options.pHScale} />
              </div>
            </section>
          ) : !singleRunning ? (
            <p className="tx-empty">Run the scenario to see the results.</p>
          ) : null}

          {sweepOutcome?.kind === 'sweep' ? (
            <div>
              {sweepStale ? (
                <ResultUpdate
                  message={sweepCheck.error ?? `${comparisonChange} Showing the previous comparison.`}
                  label={sweepRunning ? 'Updating flushing comparison…' : 'Update flushing comparison'}
                  disabled={!sweepCheck.config || sweepRunning}
                  onUpdate={() => startSweep(form)}
                />
              ) : null}
              <div className={sweepStale || sweepRunning ? 'tx-isstale' : undefined} aria-busy={sweepRunning}>
                <SweepView outcome={sweepOutcome} />
              </div>
            </div>
          ) : null}

          <ExplainPanel outcome={singleOutcome?.kind === 'single' ? singleOutcome : null} />
        </div>
      </div>
    </div>
  );
}
