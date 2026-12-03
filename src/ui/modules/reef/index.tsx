/**
 * Module 4: reef model. A reef and a control area under the same water and forcing (src/models/reef): the
 * deterministic linear ledger with the stock-based, Fodrie-style and chemistry-based accountings side by side, the
 * process breakdown, a Monte Carlo over the literature ranges (science-core worker) with sensitivity and sign-flip
 * analyses, the box-model time course, realisation by horizon, and the anomaly tools for the Tomasetti et al. (2023)
 * data. The tab is neutral: it reports what each assumption implies, flags every MISSING input and never picks a side.
 *
 * Sign convention everywhere: atmospheric numbers are + = CO₂ removed from the atmosphere (reef − control); Fodrie's F
 * keeps his sign (+ = source) and is labelled; stored carbon is a stock, never removal.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import type { EngineOptions } from '../../../engine';
import { CONSTANT_PRESETS } from '../../../engine/presets';
import { activeParamIds, displayParamIds, runReefModel, type Dist, type ReefModelResult, type ReefSwitches } from '../../../models/reef';
import { Callout, Segmented } from '../../components';
import { downloadText, fileStamp, safeFilename } from '../../lib/download';
import { attempt, describeError } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { isRecord, readStored, writeStored } from '../../lib/storage';
import { ATMOSPHERE_LIMITS_TEXT, sanitizeAtmosphere, useSettings, type AtmosphereSettings } from '../../settings';
import { K1K2_INFO, PH_SCALE_LABEL } from '../../settings/optionInfo';
import { restoreAnomalyState, type AnomalyToolsState } from './anomalyModel';
import { AnomalyTools } from './AnomalyTools';
import { Tabs, TabPanel } from './common';
import { HorizonView } from './HorizonView';
import { LedgersView, Readouts, type Scale } from './LedgersView';
import { McControls, MonteCarloView } from './MonteCarloView';
import { ParamPanel } from './ParamPanel';
import { useBoxRun, useMonteCarlo } from './runners';
import { ModelSwitches, PresetCard } from './ScenarioPanel';
import { SensitivityView } from './SensitivityView';
import {
  STORAGE_KEY,
  buildScenario,
  parseScenarioFile,
  presetById,
  presetState,
  psiOverrideValue,
  resetParam,
  restoreState,
  serializeScenarioFile,
  setParamDist,
  setParamValue,
  toStorable,
  type BasisId,
  type ImportedFile,
  type PsiOverrideId,
  type ReefUiState,
  type UnitId,
} from './state';
import { TimeCourseView, type BoxSettings } from './TimeCourseView';
import { basisLabel, inUnit, UNITS, UNIT_ORDER } from './units';
import { influenceSummary } from './views';
import './reef.css';

type View = 'model' | 'anomaly';
type ResultTab = 'ledgers' | 'montecarlo' | 'sensitivity' | 'timecourse' | 'horizon';

const RESULT_TABS: { id: ResultTab; label: string }[] = [
  { id: 'ledgers', label: 'Ledgers' },
  { id: 'montecarlo', label: 'Monte Carlo' },
  { id: 'sensitivity', label: 'Sensitivity' },
  { id: 'timecourse', label: 'Time course' },
  { id: 'horizon', label: 'Horizon & months' },
];

interface Stored {
  state: ReefUiState;
  anomaly: AnomalyToolsState;
  ui: { view: View; tab: ResultTab };
  /** what the sanitiser dropped or replaced when the stored session was restored ([] when nothing was stored) */
  restoreWarnings: string[];
}

/** Everything the tab keeps in localStorage under 'wcs.reef.v1': the scenario, the anomaly-tool inputs, the open view. */
function initialStored(): Stored {
  const raw = readStored(STORAGE_KEY);
  const rec = isRecord(raw) ? raw : {};
  const u = isRecord(rec.ui) ? rec.ui : {};
  const restored = restoreState(raw);
  const anomaly = restoreAnomalyState(rec.anomaly);
  return {
    state: restored.state,
    anomaly: anomaly.state,
    ui: { view: u.view === 'anomaly' ? 'anomaly' : 'model', tab: RESULT_TABS.find((t) => t.id === u.tab)?.id ?? 'ledgers' },
    restoreWarnings: [...restored.warnings, ...anomaly.warnings],
  };
}

const OPTION_KEYS = ['k1k2', 'kso4', 'kf', 'totalBoron', 'pHScale'] as const;

/**
 * The constants and atmosphere saved in an imported scenario file, compared with the active Settings (a file never
 * changes Settings by itself). The saved atmosphere is offered only when both of its values are valid
 * (sanitizeAtmosphere); an invalid one is reported and ignored. Both buttons change Settings for every tab and say so.
 */
export function ImportedSettingsNote({
  settings,
  options,
  atmosphere,
  onUseConstants,
  onUseAtmosphere,
}: {
  settings: unknown;
  options: EngineOptions;
  atmosphere: AtmosphereSettings;
  onUseConstants: (presetId: string) => void;
  onUseAtmosphere: (atmosphere: AtmosphereSettings) => void;
}) {
  const file = isRecord(settings) ? settings : null;
  const fileOptions = file && file.options != null ? (isRecord(file.options) ? file.options : {}) : null;
  const fileConstants = fileOptions ? CONSTANT_PRESETS.find((c) => OPTION_KEYS.every((k) => c.options[k] === fileOptions[k])) : undefined;
  const constantsDiffer = !!fileOptions && OPTION_KEYS.some((k) => fileOptions[k] !== options[k]);
  const atmosphereSaved = !!file && file.atmosphere != null;
  const fileAtm = atmosphereSaved ? sanitizeAtmosphere(file!.atmosphere) : null;
  const atmDiffers = !!fileAtm && (fileAtm.xCO2 !== atmosphere.xCO2 || fileAtm.pressureAtm !== atmosphere.pressureAtm);
  return (
    <>
      {constantsDiffer ? (
        <p>
          The file was saved with different constants{fileConstants ? ` (${fileConstants.label})` : ''}; the active constants are used.{' '}
          {fileConstants ? (
            <>
              <button type="button" className="btn btn--small" onClick={() => onUseConstants(fileConstants.id)}>
                Use {fileConstants.label}
              </button>{' '}
              (this changes Constants for every tab).
            </>
          ) : null}
        </p>
      ) : null}
      {atmDiffers && fileAtm ? (
        <p>
          The file was saved with xCO₂ {fileAtm.xCO2} ppm at {fileAtm.pressureAtm} atm (Settings: {atmosphere.xCO2} ppm at {atmosphere.pressureAtm} atm).{' '}
          <button type="button" className="btn btn--small" onClick={() => onUseAtmosphere(fileAtm)}>
            Use that atmosphere
          </button>{' '}
          (this changes the atmosphere in Settings for every tab).
        </p>
      ) : null}
      {atmosphereSaved && !fileAtm ? <p>The atmosphere saved in the file is not valid and is ignored (accepted: {ATMOSPHERE_LIMITS_TEXT}).</p> : null}
    </>
  );
}

export default function ReefModule() {
  const { options, atmosphere, activePreset, applyPreset, setAtmosphere, openSettings, setWorkingConditions } = useSettings();
  const [init] = useState(initialStored);
  const [restoreWarnings, setRestoreWarnings] = useState<string[]>(init.restoreWarnings);
  const [state, setState] = useState<ReefUiState>(init.state);
  const [anomaly, setAnomaly] = useState<AnomalyToolsState>(init.anomaly);
  const [revision, setRevision] = useState(0);
  const [ui, setUi] = useState(init.ui);
  const [boxSettings, setBoxSettings] = useState<BoxSettings>({ spinUpYears: null });
  const [importInfo, setImportInfo] = useState<{ ok: ImportedFile | null; error: string | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mc = useMonteCarlo();
  const box = useBoxRun();

  useEffect(() => writeStored(STORAGE_KEY, { ...toStorable(state), anomaly, ui }), [state, anomaly, ui]);

  const preset = presetById(state.presetId)!;
  const built = useMemo(() => buildScenario(state), [state]);
  const scenario = built.scenario;
  const psiOverride = psiOverrideValue(state.psiOverride);
  const atm = useMemo(() => ({ xCO2: atmosphere.xCO2, pressureAtm: atmosphere.pressureAtm }), [atmosphere.xCO2, atmosphere.pressureAtm]);

  // deterministic ledger (fast) on a deferred copy, so typing stays responsive
  const deferredScenario = useDeferredValue(scenario);
  const det = useMemo(
    () => attempt<ReefModelResult>(() => runReefModel({ scenario: deferredScenario, options, atmosphere: atm, psiOverride })),
    [deferredScenario, options, atm, psiOverride],
  );
  const r = det.ok ? det.value : null;

  const meanT = r ? r.months.reduce((a, m) => a + m.temperature * m.days, 0) / r.months.reduce((a, m) => a + m.days, 0) : undefined;
  const meanS = r ? r.months.reduce((a, m) => a + m.salinity * m.days, 0) / r.months.reduce((a, m) => a + m.days, 0) : undefined;
  useEffect(() => {
    if (meanT !== undefined && meanS !== undefined && Number.isFinite(meanT) && Number.isFinite(meanS)) setWorkingConditions({ temperature: meanT, salinity: meanS, pressure: 0 });
  }, [meanT, meanS, setWorkingConditions]);

  // identity of the inputs (staleness of background results)
  const inputsKey = useMemo(
    () => JSON.stringify([toStorable({ ...state, mc: { draws: 0, seed: 0 }, display: { unit: 'mol', basis: 'footprint' } }), options, atm]),
    [state, options, atm],
  );
  const mcKey = `${inputsKey}|${state.mc.draws}|${state.mc.seed}`;
  const boxKey = `${inputsKey}|${JSON.stringify(boxSettings)}`;

  const blocked = !r ? 'Fix the inputs first: the deterministic run fails.' : built.problems.length ? 'Fix the parameter problems listed above first.' : null;

  const runMc = useCallback(() => {
    if (blocked) return;
    mc.run({ scenario, options, atmosphere: atm, draws: state.mc.draws, seed: state.mc.seed, psiOverride }, mcKey);
  }, [atm, blocked, mc, mcKey, options, psiOverride, scenario, state.mc.draws, state.mc.seed]);
  const runBoxModel = useCallback(() => {
    if (blocked) return;
    box.run(
      { kind: 'box', input: { scenario, options, atmosphere: atm, psiOverride }, options: boxSettings.spinUpYears === null ? {} : { spinUpYears: boxSettings.spinUpYears } },
      boxKey,
    );
  }, [atm, blocked, box, boxKey, boxSettings.spinUpYears, options, psiOverride, scenario]);

  // Run the background jobs once when their tab is first opened. Only an 'idle' job (never started) starts itself, so a
  // cancelled or failed run waits for the button; this also holds when React re-runs effects (StrictMode).
  useEffect(() => {
    if (ui.view !== 'model' || blocked) return;
    if ((ui.tab === 'montecarlo' || ui.tab === 'sensitivity') && mc.state.status === 'idle') runMc();
    if (ui.tab === 'timecourse' && box.state.status === 'idle') runBoxModel();
  }, [ui, mc.state.status, box.state.status, blocked, runMc, runBoxModel]);

  const update = (fn: (s: ReefUiState) => ReefUiState) => setState((s) => fn(s));
  const onValue = useCallback((id: string, v: number) => setState((s) => setParamValue(s, id, v)), []);
  const onDist = useCallback(
    (id: string, d: Dist) =>
      setState((s) => {
        const current = buildScenario(s).scenario.params.find((p) => p.id === id);
        return current ? setParamDist(s, id, d, current) : s;
      }),
    [],
  );
  const onReset = useCallback((id: string) => setState((s) => resetParam(s, id)), []);
  const onSwitches = (patch: Partial<ReefSwitches>) => update((s) => ({ ...s, switches: { ...s.switches, ...patch } }));
  const onPsiOverride = (id: PsiOverrideId) => update((s) => ({ ...s, psiOverride: id }));
  const loadPreset = (id: string) => {
    setState((s) => presetState(id, { mc: s.mc, display: s.display }));
    setRevision((n) => n + 1);
    setImportInfo(null);
  };

  const constantsLabel = activePreset ? activePreset.label : 'custom set';
  const settingsPayload = { options, atmosphere: atm, constantsLabel };
  const onExport = () => {
    const text = serializeScenarioFile(state, scenario, settingsPayload, new Date(), { anomalyTools: anomaly });
    downloadText(text, `reef-scenario_${safeFilename(scenario.id)}_${fileStamp()}.json`, 'application/json;charset=utf-8');
  };
  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imp = parseScenarioFile(await file.text());
      // the anomaly-tool inputs are validated like a stored session; what cannot be used is listed with the file's warnings
      const anomalyRestore = imp.anomalyTools !== null ? restoreAnomalyState(imp.anomalyTools) : null;
      setState(imp.state);
      if (anomalyRestore) setAnomaly(anomalyRestore.state);
      setRevision((n) => n + 1);
      setImportInfo({ ok: anomalyRestore?.warnings.length ? { ...imp, warnings: [...imp.warnings, ...anomalyRestore.warnings] } : imp, error: null });
    } catch (err) {
      setImportInfo({ ok: null, error: describeError(err) });
    }
  };

  const recommended = CONSTANT_PRESETS.find((c) => c.id === scenario.constantsPresetId);
  const t23 = CONSTANT_PRESETS.find((c) => c.id === 'tomasetti2023');

  const structureOk = !!r && Number.isFinite(r.units.perStructureFactor);
  const basis: BasisId = state.display.basis === 'structure' && structureOk ? 'structure' : 'footprint';
  const unit = state.display.unit;
  const scale: Scale | null = r
    ? {
        unit,
        of: (x: number) => inUnit(x * (basis === 'structure' ? r.units.perStructureFactor : 1), unit),
        label: UNITS[unit].label,
        basisLabel: basisLabel(basis),
        structure: basis === 'structure',
      }
    : null;

  const mcOutcome = mc.state.outcome;
  const mcFresh = !!mcOutcome && mcOutcome.key === mcKey;
  const mcStale = !!mcOutcome && !mcFresh;
  const boxStale = !!box.state.result && box.state.key !== boxKey;
  const influence = mcOutcome ? influenceSummary(mcOutcome.tornado.L4, mcOutcome.signFlip.L4, mcOutcome.scenario) : null;
  const missingActive = useMemo(() => {
    // MISSING inputs of the per-m² ledger and of the displayed results outside it (A_reef, the box run's NO3_amb)
    const used = new Set([...activeParamIds(scenario), ...displayParamIds(scenario)]);
    return scenario.params.filter((p) => p.status === 'MA' && used.has(p.id)).length;
  }, [scenario]);
  const horizonInput = useMemo(() => ({ scenario: deferredScenario, options, atmosphere: atm }), [deferredScenario, options, atm]);

  return (
    <div className="module module--reef">
      <div className="module__head">
        <div>
          <h2 className="module__title">Reef model</h2>
          <p className="module__lede">
            A reef and a control area under the same water and forcing: what the reef changes in the carbon stored and in the CO₂ exchanged with the air, per
            m² of reef and per reef, per year, with the assumptions behind each number visible.
          </p>
        </div>
        <div className="rf-head-tools">
          <Segmented<View>
            ariaLabel="Reef model section"
            value={ui.view}
            onChange={(v) => setUi((u) => ({ ...u, view: v }))}
            options={[
              { value: 'model', label: 'Reef ledger model' },
              { value: 'anomaly', label: 'Anomaly tools' },
            ]}
          />
          <div className="rf-filebar">
            <button
              type="button"
              className="btn btn--small"
              onClick={onExport}
              title="Preset, mode, switches, every parameter value and distribution, the anomaly-tool inputs and the active constants"
            >
              Export scenario (JSON)
            </button>
            <button type="button" className="btn btn--small" onClick={() => fileRef.current?.click()}>
              Import scenario
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onImport} />
            {ui.view === 'model' ? (
              <button type="button" className="btn btn--small btn--quiet" onClick={() => loadPreset(state.presetId)} title="Reload the current preset (discard edits)">
                Reset
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <section className="rf-intro" aria-labelledby="rf-intro-title">
        <h3 id="rf-intro-title" className="rf-intro__title">
          How to read this
        </h3>
        <p>
          The model does not decide whether oyster reefs are a net CO₂ sink; it shows what follows from each set of assumptions. Every atmospheric number is the{' '}
          <strong>difference between the reef and a control</strong> under the same water (reef − control) and is <strong>positive when CO₂ is removed from the
          atmosphere</strong>, negative when it is released. Carbon stored in shell or sediment is reported separately as a stock and is never called removal:
          forming CaCO₃ commits a release of ψ mol CO₂ per mol once the water re-equilibrates, with ψ computed from the water in every month (never assumed). Fodrie’s F keeps his own sign (+ =
          source) and is labelled. The committed effect (L4) is then split into what is realised locally, exported unequilibrated, realised downstream within the
          horizon, or deferred; in a closed box with no gas transfer it is held in the box and never realised.
        </p>
        <p>
          Many inputs have no measurement in the literature (flagged <strong>MISSING</strong> or MA): they are explicit, wide, user-set ranges, so the result
          and even its sign can depend on them. This scenario uses {missingActive} MISSING input{missingActive === 1 ? '' : 's'}.{' '}
          {influence && mcOutcome ? (
            <>
              In the last Monte Carlo run ({mcOutcome.result.draws} draws{mcStale ? ', before the latest edits' : ''}) the inputs that moved L4 most were{' '}
              {influence.largest.join('; ') || '—'}.{' '}
              {influence.missingFlips.length
                ? `MISSING inputs whose range alone flips the sign of L4: ${influence.missingFlips.join('; ')}.`
                : 'No single MISSING input flipped the median sign of L4 on its own.'}
            </>
          ) : (
            <>Run the Monte Carlo to rank which inputs matter most and which MISSING inputs flip the sign.</>
          )}
        </p>
      </section>

      {restoreWarnings.length > 0 ? (
        <Callout tone="warn" title="Restored the last session with changes">
          <p>Part of the saved session could not be used as saved (an older version of the app, or damaged storage):</p>
          <ul>
            {restoreWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <button type="button" className="btn btn--small" onClick={() => setRestoreWarnings([])}>
            Dismiss
          </button>
        </Callout>
      ) : null}

      {importInfo?.error ? (
        <Callout tone="error" title="Could not import the scenario">
          {importInfo.error}
        </Callout>
      ) : importInfo?.ok ? (
        <Callout tone={importInfo.ok.warnings.length ? 'warn' : 'info'} title={`Scenario imported${importInfo.ok.savedAt ? ` (saved ${importInfo.ok.savedAt})` : ''}`}>
          {importInfo.ok.warnings.length ? (
            <ul>
              {importInfo.ok.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : (
            'Every input was read; parameter values and distributions are reproduced exactly.'
          )}
          <ImportedSettingsNote settings={importInfo.ok.settings} options={options} atmosphere={atm} onUseConstants={applyPreset} onUseAtmosphere={setAtmosphere} />
        </Callout>
      ) : null}

      {ui.view === 'anomaly' ? (
        <AnomalyTools
          options={options}
          atmosphere={atm}
          constantsLabel={constantsLabel}
          recommended={t23 && activePreset?.id !== t23.id ? { id: t23.id, label: t23.label } : null}
          onUseRecommended={() => t23 && applyPreset(t23.id)}
          state={anomaly}
          onChange={setAnomaly}
        />
      ) : (
        <div className="rf">
          <aside className="rf__inputs" aria-label="Scenario inputs">
            <PresetCard state={state} preset={preset} scenario={scenario} onLoad={loadPreset} />
            <ModelSwitches state={state} preset={preset} onMode={(m) => update((s) => ({ ...s, mode: m }))} onSwitches={onSwitches} />
            <section aria-labelledby="rf-params-title">
              <h3 id="rf-params-title" className="rf-side__title">
                Parameters
              </h3>
              <ParamPanel
                key={`${state.presetId}:${revision}`}
                scenario={scenario}
                preset={preset}
                edits={state.edits}
                problems={built.problems}
                onValue={onValue}
                onDist={onDist}
                onReset={onReset}
              />
            </section>
          </aside>

          <div className="rf__main">
            <div className="rf-constants">
              <span>
                Constants: <strong>{constantsLabel}</strong> (K1, K2 {K1K2_INFO[options.k1k2]?.short ?? options.k1k2}; pH {PH_SCALE_LABEL[options.pHScale]}).
                {recommended && activePreset?.id !== recommended.id ? <> The preset was built with {recommended.label}.</> : null} Atmosphere{' '}
                {formatNumber(atm.xCO2, { sig: 6 })} ppm, {formatNumber(atm.pressureAtm, { sig: 6 })} atm
                {scenario.atmosphere.xCO2 !== atm.xCO2 || scenario.atmosphere.pressureAtm !== atm.pressureAtm
                  ? ` (the preset suggests ${scenario.atmosphere.xCO2} ppm, ${scenario.atmosphere.pressureAtm} atm)`
                  : ''}
                .
              </span>
              <span className="rf-constants__tools">
                {recommended && activePreset?.id !== recommended.id ? (
                  <button type="button" className="btn btn--small" onClick={() => applyPreset(recommended.id)} title="Changes Constants for every tab">
                    Use {recommended.label}
                  </button>
                ) : null}
                {scenario.atmosphere.xCO2 !== atm.xCO2 || scenario.atmosphere.pressureAtm !== atm.pressureAtm ? (
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => setAtmosphere(scenario.atmosphere)}
                    title={`Sets the atmosphere in Settings to ${scenario.atmosphere.xCO2} ppm at ${scenario.atmosphere.pressureAtm} atm for every tab`}
                  >
                    Use {scenario.atmosphere.xCO2} ppm
                  </button>
                ) : null}
                <button type="button" className="btn btn--small btn--quiet" onClick={openSettings}>
                  Settings
                </button>
              </span>
            </div>

            <div className="rf-display">
              <div className="rf-switch">
                <span className="rf-switch__label">Units</span>
                <Segmented<UnitId>
                  ariaLabel="Units"
                  value={unit}
                  onChange={(u) => update((s) => ({ ...s, display: { ...s.display, unit: u } }))}
                  options={UNIT_ORDER.map((u) => ({ value: u, label: UNITS[u].label }))}
                />
              </div>
              <div className="rf-switch">
                <span className="rf-switch__label">Basis</span>
                <Segmented<BasisId>
                  ariaLabel="Area basis"
                  value={basis}
                  onChange={(b) => update((s) => ({ ...s, display: { ...s.display, basis: b } }))}
                  options={[
                    { value: 'footprint', label: 'Reef footprint' },
                    { value: 'structure', label: 'Live structure', title: structureOk ? 'Per m² of live-oyster structure (÷ f_live)' : 'Mechanistic mode with f_live > 0 only' },
                  ]}
                />
              </div>
              {state.display.basis === 'structure' && !structureOk ? <span className="field__hint">Per-structure values need the mechanistic mode with f_live &gt; 0; showing the footprint.</span> : null}
            </div>

            {built.problems.length > 0 ? (
              <Callout tone="error" title="Some parameter edits could not be used">
                <ul>
                  {built.problems.map((p) => (
                    <li key={`${p.id}-${p.message}`}>{p.message}</li>
                  ))}
                </ul>
              </Callout>
            ) : null}
            {!det.ok ? (
              <Callout tone="error" title="The reef model could not run with these inputs">
                {det.error}
              </Callout>
            ) : null}

            {r && scale ? (
              <>
                <Readouts r={r} scale={scale} psiOverride={psiOverride} />
                {r.warnings.length > 0 ? (
                  <Callout tone="warn" title={r.warnings.length === 1 ? 'Check this result' : `Check these results (${r.warnings.length} notes)`}>
                    <ul>
                      {r.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </Callout>
                ) : null}
              </>
            ) : null}

            <Tabs<ResultTab> tabs={RESULT_TABS} active={ui.tab} onChange={(t) => setUi((u) => ({ ...u, tab: t }))} idPrefix="rf-res" label="Reef model results" />

            <TabPanel id="ledgers" active={ui.tab} idPrefix="rf-res">
              {r && scale ? (
                <LedgersView
                  r={r}
                  scenario={deferredScenario}
                  state={state}
                  scale={scale}
                  psiOverride={psiOverride}
                  onSwitches={onSwitches}
                  onPsiOverride={onPsiOverride}
                  mcSummary={mcFresh ? mcOutcome!.result.summary : null}
                  mcNote={mcOutcome ? (mcFresh ? null : 'Monte Carlo whiskers are hidden: the last run used other inputs.') : 'Run the Monte Carlo to add its 95% intervals as whiskers.'}
                  meta={{ constants: `${constantsLabel} (${JSON.stringify(options)})`, atmosphere: `${atm.xCO2} ppm, ${atm.pressureAtm} atm` }}
                />
              ) : null}
            </TabPanel>
            <TabPanel id="montecarlo" active={ui.tab} idPrefix="rf-res">
              <div className="rf-results">
                <McControls
                  key={revision}
                  state={state}
                  onMc={(p) => update((s) => ({ ...s, mc: { ...s.mc, ...p } }))}
                  mc={mc.state}
                  onRun={runMc}
                  onCancel={mc.cancel}
                  stale={mcStale}
                  blocked={blocked}
                />
                <MonteCarloView mc={mc.state} unit={unit} stale={mcStale} />
              </div>
            </TabPanel>
            <TabPanel id="sensitivity" active={ui.tab} idPrefix="rf-res">
              <div className="rf-results">
                <McControls
                  key={`s${revision}`}
                  state={state}
                  onMc={(p) => update((s) => ({ ...s, mc: { ...s.mc, ...p } }))}
                  mc={mc.state}
                  onRun={runMc}
                  onCancel={mc.cancel}
                  stale={mcStale}
                  blocked={blocked}
                />
                <SensitivityView outcome={mcOutcome} unit={unit} stale={mcStale} />
              </div>
            </TabPanel>
            <TabPanel id="timecourse" active={ui.tab} idPrefix="rf-res">
              <TimeCourseView
                box={box.state}
                onRun={runBoxModel}
                onCancel={box.cancel}
                stale={boxStale}
                blocked={blocked}
                settings={boxSettings}
                onSettings={setBoxSettings}
                areaFraction={scenario.box.areaFraction}
                presetFraction={preset.box.areaFraction}
                presetNote={preset.box.note}
                onAreaFraction={(v) => update((s) => ({ ...s, boxAreaFraction: v }))}
                unit={unit}
              />
            </TabPanel>
            <TabPanel id="horizon" active={ui.tab} idPrefix="rf-res">
              {r && scale ? <HorizonView r={r} input={horizonInput} scale={scale} /> : null}
            </TabPanel>
          </div>
        </div>
      )}
    </div>
  );
}
