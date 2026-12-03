/**
 * Module 2: process lab. Start from a published or custom water, apply biogeochemical and physical processes one
 * closed-system step at a time, and follow the water on the TA–DIC diagram with two separate ledgers: CO₂ exchanged
 * with the air (realised and committed) and carbon stored in CaCO₃, organic matter or captured gas. Further views:
 * the calcification teaching sequence, the combination builder (the team's "Minor Point"), electrochemical vs
 * oyster calcification, and field data (Tomasetti et al. 2023 or a user CSV).
 *
 * State is persisted to localStorage ('wcs.processLab.v1') and saved/loaded as a JSON scenario file. All chemistry
 * comes from src/engine (through src/processes); the steps replay from the starting water on every change.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import type { EngineOptions } from '../../../engine';
import { CONSTANT_PRESETS } from '../../../engine/presets';
import { Callout, Segmented } from '../../components';
import { downloadText, fileStamp } from '../../lib/download';
import { attempt } from '../../lib/errors';
import { readStored, writeStored } from '../../lib/storage';
import { useSettings } from '../../settings';
import { BenchView } from './BenchView';
import { BuilderView } from './BuilderView';
import { CalcificationView } from './CalcificationView';
import { ElectroView } from './ElectroView';
import { FieldDataView } from './FieldDataView';
import { Intro } from './Intro';
import type { FieldSample } from './logic/fieldData';
import { equilibriumInfo, runLab, type LabAction, type LabContext } from './logic/lab';
import type { CardSettings } from './logic/palette';
import {
  parseScenarioFile,
  restoreLabState,
  sameConstants,
  STORAGE_KEY,
  storableState,
  toScenarioFile,
  type LabState,
  type ViewId,
} from './logic/scenario';
import { numText } from './logic/util';
import { buildWater, defaultWaterForm, parseConditions, resolveAtmosphere, type AtmosphereForm, type WaterForm } from './logic/water';
import './processLab.css';

const VIEWS: { value: ViewId; label: string; title: string }[] = [
  { value: 'bench', label: 'Lab bench', title: 'Apply processes and follow the ledgers' },
  { value: 'calcification', label: 'Calcification: 0.03, ψ, 1', title: 'Closed-system step, then equilibration' },
  { value: 'builder', label: 'Combination builder', title: 'Offsets per mol CaCO₃ and break-even amounts (synthesis F2)' },
  { value: 'electro', label: 'Electrochemical vs oyster', title: 'Acid-fate switch (synthesis F3)' },
  { value: 'field', label: 'Field data', title: 'Tomasetti et al. 2023 or your CSV' },
];

interface LoadNotice {
  title: string;
  warnings: string[];
  constants?: EngineOptions;
  constantSetLabel?: string;
}

export default function ProcessLabModule() {
  const { options, atmosphere: settingsAtm, activePreset, applyPreset, setOption, setWorkingConditions, openSettings } = useSettings();
  // The last session is restored through the same sanitiser as scenario files; what it had to change is shown.
  const [restored] = useState(() => restoreLabState(readStored(STORAGE_KEY)));
  const [state, setState] = useState<LabState>(restored.state);
  const [notice, setNotice] = useState<LoadNotice | null>(() =>
    restored.warnings.length > 0 ? { title: 'Restored the last session with changes', warnings: restored.warnings } : null,
  );
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Persist (lightly debounced: typing in a field should not write storage on every key).
  useEffect(() => {
    const t = window.setTimeout(() => writeStored(STORAGE_KEY, storableState(state)), 250);
    return () => window.clearTimeout(t);
  }, [state]);

  const patch = useCallback((p: Partial<LabState>) => setState((s) => ({ ...s, ...p })), []);

  // ---- derived chemistry (deferred inputs keep typing responsive) ----
  const start = useDeferredValue(state.start);
  const atmForm = useDeferredValue(state.atmosphere);
  const actions = useDeferredValue(state.actions);
  const cond = useMemo(() => parseConditions(start), [start]);
  const atmosphere = useMemo(
    () => resolveAtmosphere(atmForm, settingsAtm, cond.temperature, cond.salinity),
    [atmForm, settingsAtm, cond.temperature, cond.salinity],
  );
  const built = useMemo(() => buildWater(start, options, atmosphere.ok ? atmosphere.value.atmosphere : null), [start, options, atmosphere]);
  const ctx = useMemo<LabContext | null>(() => (atmosphere.ok ? { options, atmosphere: atmosphere.value.atmosphere } : null), [options, atmosphere]);
  const runAttempt = useMemo(() => {
    if (!ctx || !built.result?.ok) return null;
    const water = built.result.value.water;
    return attempt(() => runLab(water, actions, ctx));
  }, [ctx, built, actions]);
  const run = runAttempt?.ok ? runAttempt.value : null;
  const current = run ? run.steps[run.steps.length - 1] : null;
  const eqAttempt = useMemo(() => (current && ctx ? attempt(() => equilibriumInfo(current.state, ctx)) : null), [current, ctx]);
  const eq = eqAttempt?.ok ? eqAttempt.value : null;

  const curT = current?.state.temperature;
  const curS = current?.state.salinity;
  useEffect(() => {
    if (curT != null && curS != null) setWorkingConditions({ temperature: curT, salinity: curS, pressure: 0 });
  }, [curT, curS, setWorkingConditions]);

  // ---- steps: apply, undo, redo, reset ----
  const apply = useCallback((a: LabAction) => setState((s) => ({ ...s, actions: [...s.actions, a], redo: [] })), []);
  const appendMany = useCallback(
    (list: LabAction[]) => {
      setState((s) => ({ ...s, actions: [...s.actions, ...list], redo: [], view: 'bench' }));
      setStatus(`${list.length} step(s) added to the lab ledger.`);
    },
    [],
  );
  const undo = useCallback(
    () =>
      setState((s) =>
        s.actions.length ? { ...s, actions: s.actions.slice(0, -1), redo: [...s.redo, s.actions[s.actions.length - 1]] } : s,
      ),
    [],
  );
  const redo = useCallback(
    () => setState((s) => (s.redo.length ? { ...s, actions: [...s.actions, s.redo[s.redo.length - 1]], redo: s.redo.slice(0, -1) } : s)),
    [],
  );
  const reset = useCallback(() => setState((s) => ({ ...s, actions: [], redo: [...s.redo, ...[...s.actions].reverse()] })), []);
  const removeAt = useCallback((i: number) => setState((s) => ({ ...s, actions: s.actions.filter((_, k) => k !== i) })), []);

  const setStart = useCallback((u: (f: WaterForm) => WaterForm) => setState((s) => ({ ...s, start: u(s.start) })), []);
  const setAtm = useCallback((u: (a: AtmosphereForm) => AtmosphereForm) => setState((s) => ({ ...s, atmosphere: u(s.atmosphere) })), []);
  const updateCard = useCallback(
    (id: string, p: Partial<CardSettings>) => setState((s) => ({ ...s, cards: { ...s.cards, [id]: { ...s.cards[id], ...p } } })),
    [],
  );

  const startFromSample = useCallback((sample: FieldSample) => {
    setState((s) => {
      const base = defaultWaterForm();
      const form: WaterForm = {
        ...base,
        presetId: 'custom',
        pair: ['alkalinity', 'dic'],
        values: { ...base.values, alkalinity: numText(sample.alkalinity), dic: numText(sample.dic) },
        temperature: numText(sample.temperature),
        salinity: numText(sample.salinity),
        nitrate: '0',
        ammonium: '0',
        phosphate: '0',
        silicate: '0',
        sulfide: '0',
        oxygenMode: 'saturation',
        oxygen: '',
        atEquilibrium: false,
      };
      return { ...s, start: form, view: 'bench' };
    });
    setStatus(`Starting water set to sample ${sample.label} (${sample.group}).`);
  }, []);

  // ---- scenario files ----
  const saveScenario = () => {
    const file = toScenarioFile(state, options, activePreset?.label ?? 'custom constant set', settingsAtm);
    downloadText(JSON.stringify(file, null, 2), `process-lab-scenario_${fileStamp()}.json`, 'application/json;charset=utf-8');
    setStatus('Scenario saved as JSON.');
  };
  const onLoadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    f.text().then(
      (text) => {
        const parsed = parseScenarioFile(text);
        if (!parsed.ok) {
          setNotice({ title: `Could not load ${f.name}: ${parsed.error}`, warnings: [] });
          return;
        }
        setState(parsed.state);
        setNotice({
          title: `Loaded ${f.name}`,
          warnings: parsed.warnings,
          constants: parsed.constants && !sameConstants(parsed.constants, options) ? parsed.constants : undefined,
          constantSetLabel: parsed.constantSetLabel,
        });
      },
      () => setNotice({ title: `Could not read ${f.name}.`, warnings: [] }),
    );
  };
  const applySavedConstants = () => {
    const c = notice?.constants;
    if (!c) return;
    const preset = CONSTANT_PRESETS.find((p) => sameConstants(p.options, c));
    if (preset) applyPreset(preset.id);
    else {
      setOption('k1k2', c.k1k2);
      setOption('kso4', c.kso4);
      setOption('kf', c.kf);
      setOption('totalBoron', c.totalBoron);
      setOption('pHScale', c.pHScale);
    }
    setNotice((n) => (n ? { ...n, constants: undefined, title: `${n.title}; saved constants applied` } : n));
  };

  const exportMeta = {
    constantSet: activePreset?.label ?? 'custom constant set',
    pHScale: options.pHScale,
    atmosphere: atmosphere.ok ? atmosphere.value.description : 'invalid atmosphere',
  };
  const runError = runAttempt && !runAttempt.ok ? runAttempt.error : null;

  return (
    <div className="module pl">
      <div className="module__head">
        <div>
          <h2 className="module__title">Process lab</h2>
          <p className="module__lede">
            Apply processes to a water sample one step at a time and follow it on the TA–DIC diagram. Every number is computed by the engine with
            the constants chosen in Constants; the carbon stored and the CO₂ exchanged with the air are booked separately.
          </p>
        </div>
        <div className="pl-scenario" role="group" aria-label="Scenario file">
          <button type="button" className="btn btn--small" onClick={saveScenario}>
            Save scenario
          </button>
          <button type="button" className="btn btn--small" onClick={() => fileRef.current?.click()}>
            Load scenario…
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" tabIndex={-1} onChange={onLoadFile} />
          <span className="pl-status" role="status">
            {status}
          </span>
        </div>
      </div>

      <Intro open={state.introOpen} onToggle={(open) => (open !== state.introOpen ? patch({ introOpen: open }) : undefined)} />

      {notice ? (
        <Callout tone={notice.warnings.length || notice.constants ? 'warn' : 'info'} title={notice.title}>
          {notice.warnings.length ? (
            <ul>
              {notice.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : null}
          {notice.constants ? (
            <p>
              The scenario was saved with “{notice.constantSetLabel ?? 'another constant set'}”, which differs from the constants in use.{' '}
              <button type="button" className="btn btn--small" onClick={applySavedConstants}>
                Apply the saved constants
              </button>{' '}
              (this changes Constants for every tab).
            </p>
          ) : null}
          <p>
            <button type="button" className="btn btn--small btn--quiet" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </p>
        </Callout>
      ) : null}

      <div className="pl-viewbar">
        <Segmented<ViewId> ariaLabel="Process lab view" value={state.view} onChange={(view) => patch({ view })} options={VIEWS} />
      </div>

      {state.view === 'bench' ? (
        <BenchView
          options={options}
          start={state.start}
          setStart={setStart}
          atmForm={state.atmosphere}
          setAtmForm={setAtm}
          built={built}
          atmosphere={atmosphere}
          ctx={ctx}
          run={run}
          runError={runError}
          current={current}
          eq={eq}
          cards={state.cards}
          updateCard={updateCard}
          category={state.category}
          setCategory={(category) => patch({ category })}
          showVectors={state.showVectors}
          setShowVectors={(showVectors) => patch({ showVectors })}
          actionCount={state.actions.length}
          canRedo={state.redo.length > 0}
          onApply={apply}
          onUndo={undo}
          onRedo={redo}
          onReset={reset}
          onRemoveFailed={removeAt}
          applyConstants={applyPreset}
          openSettings={openSettings}
          exportMeta={exportMeta}
        />
      ) : !ctx || !current ? (
        <Callout tone="info" title="Set up a valid starting water and atmosphere on the Lab bench first">
          {runError ?? (built.result && !built.result.ok ? built.result.error : atmosphere.ok ? null : atmosphere.error)}
        </Callout>
      ) : state.view === 'calcification' ? (
        <CalcificationView
          ctx={ctx}
          current={current}
          options={options}
          settings={state.teach}
          update={(p) => setState((s) => ({ ...s, teach: { ...s.teach, ...p } }))}
          onAppend={appendMany}
        />
      ) : state.view === 'builder' ? (
        <BuilderView
          ctx={ctx}
          current={current}
          options={options}
          settings={state.builder}
          update={(p) => setState((s) => ({ ...s, builder: { ...s.builder, ...p } }))}
        />
      ) : state.view === 'electro' ? (
        eq ? (
          <ElectroView
            current={current}
            eq={eq}
            options={options}
            settings={state.electro}
            update={(p) => setState((s) => ({ ...s, electro: { ...s.electro, ...p } }))}
          />
        ) : (
          <Callout tone="error" title="The equilibrium state of the current water could not be computed">
            {eqAttempt && !eqAttempt.ok ? eqAttempt.error : null}
          </Callout>
        )
      ) : (
        <FieldDataView
          current={current}
          options={options}
          settings={state.field}
          update={(p) => setState((s) => ({ ...s, field: { ...s.field, ...p } }))}
          onUseAsStart={startFromSample}
          applyConstants={applyPreset}
        />
      )}
      {state.view !== 'bench' && current ? (
        <p className="field__hint pl-viewnote">
          This view uses the lab’s current water ({current.index === 0 ? 'the starting water' : `after step ${current.index}`}: T{' '}
          {current.state.temperature.toFixed(2)} °C, S{' '}
          {current.state.salinity.toFixed(2)}, TA {current.state.alkalinity.toFixed(1)}, DIC {current.state.dic.toFixed(1)} µmol/kg) and the lab
          atmosphere. Change it on the Lab bench.
        </p>
      ) : null}
    </div>
  );
}
