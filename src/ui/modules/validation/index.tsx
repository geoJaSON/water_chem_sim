/**
 * Validation tab. How closely the simulator reproduces independent reference software and published numbers:
 *  - Published values: runs the validation targets (src/validation: ENGINE_TARGETS for the engine, process lab and box
 *    model; REEF_TARGETS for the reef model) live in a Web Worker and lists every check with expected value, computed
 *    value, tolerance and source;
 *  - PyCO2SYS: summary of the comparison reports written by the PyCO2SYS test suites;
 *  - seacarb: what the seacarb suite asserts, the report of its last run and the documented convention differences,
 *    sized by seacarb;
 *  - What validation means: a short note on what a pass does and does not show.
 * The view and filters persist in localStorage ('wcs.validation.v1') and can be saved and loaded as a JSON file.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Callout, Segmented } from '../../components';
import { downloadText, fileStamp } from '../../lib/download';
import { readStored, writeStored } from '../../lib/storage';
import { Intro } from './Intro';
import { buildRows, type Filters } from './logic/results';
import { parseScenarioFile, sanitizeState, STORAGE_KEY, toScenarioFile, type ValidationState, type ViewId } from './logic/scenario';
import { MeaningView } from './MeaningView';
import { Pyco2sysView } from './Pyco2sysView';
import { SeacarbView } from './SeacarbView';
import { targetMetas } from './targetsRunner';
import { TargetsView } from './TargetsView';
import { useTargetsRunner } from './useTargetsRunner';
import './validation.css';

const VIEWS: { value: ViewId; label: string; title: string }[] = [
  { value: 'targets', label: 'Published values', title: 'Run the validation targets live (synthesis section E)' },
  { value: 'pyco2sys', label: 'PyCO2SYS', title: 'Comparison with PyCO2SYS 1.8.3.4 (test reports)' },
  { value: 'seacarb', label: 'seacarb', title: 'Comparison with seacarb 3.4.3 (test report) and the documented convention differences' },
  { value: 'meaning', label: 'What validation means', title: 'What a pass does and does not show' },
];

export default function ValidationModule() {
  const [state, setState] = useState<ValidationState>(() => sanitizeState(readStored(STORAGE_KEY)));
  const [notice, setNotice] = useState<{ tone: 'info' | 'warn' | 'error'; title: string; warnings: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const metas = useMemo(() => targetMetas(), []);
  const { state: runner, run, cancel } = useTargetsRunner();
  const rows = useMemo(() => buildRows(metas, runner.results), [metas, runner.results]);

  useEffect(() => {
    const t = window.setTimeout(() => writeStored(STORAGE_KEY, state), 200);
    return () => window.clearTimeout(t);
  }, [state]);

  const setFilters = useCallback((filters: Filters) => setState((s) => ({ ...s, filters })), []);

  const saveView = () => {
    downloadText(JSON.stringify(toScenarioFile(state), null, 2), `validation-view_${fileStamp()}.json`, 'application/json;charset=utf-8');
    setNotice({ tone: 'info', title: 'View and filters saved as JSON.', warnings: [] });
  };
  const onLoadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    f.text().then(
      (text) => {
        const parsed = parseScenarioFile(text);
        if (!parsed.ok) {
          setNotice({ tone: 'error', title: `Could not load ${f.name}: ${parsed.error}`, warnings: [] });
          return;
        }
        setState(parsed.state);
        setNotice({ tone: parsed.warnings.length ? 'warn' : 'info', title: `Loaded ${f.name}`, warnings: parsed.warnings });
      },
      () => setNotice({ tone: 'error', title: `Could not read ${f.name}.`, warnings: [] }),
    );
  };

  return (
    <div className="module vt">
      <div className="module__head">
        <div>
          <h2 className="module__title">Validation</h2>
          <p className="module__lede">
            How closely the simulator reproduces independent reference software (PyCO2SYS, seacarb) and numbers printed in the papers it
            draws on. Every computed value comes from this app&rsquo;s engine, process lab, box model and reef model; every expected value
            names its source.
          </p>
        </div>
        <div className="vt-scenario" role="group" aria-label="View file">
          <button type="button" className="btn btn--small" onClick={saveView}>
            Save view
          </button>
          <button type="button" className="btn btn--small" onClick={() => fileRef.current?.click()}>
            Load view…
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" tabIndex={-1} onChange={onLoadFile} />
        </div>
      </div>

      <Intro open={state.introOpen} onToggle={(open) => (open !== state.introOpen ? setState((s) => ({ ...s, introOpen: open })) : undefined)} />

      {notice ? (
        <Callout tone={notice.tone} title={notice.title}>
          {notice.warnings.length ? (
            <ul>
              {notice.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : null}
          <p>
            <button type="button" className="btn btn--small btn--quiet" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </p>
        </Callout>
      ) : null}

      <div className="vt-viewbar">
        <Segmented<ViewId> ariaLabel="Validation view" value={state.view} onChange={(view) => setState((s) => ({ ...s, view }))} options={VIEWS} />
      </div>

      {/* The targets view stays mounted so a run continues (and its results stay) while other views are open. */}
      <div hidden={state.view !== 'targets'}>
        <TargetsView rows={rows} filters={state.filters} setFilters={setFilters} runner={runner} onRun={run} onCancel={cancel} />
      </div>
      {state.view === 'pyco2sys' ? <Pyco2sysView /> : null}
      {state.view === 'seacarb' ? <SeacarbView /> : null}
      {state.view === 'meaning' ? <MeaningView /> : null}
    </div>
  );
}
