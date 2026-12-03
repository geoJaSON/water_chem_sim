import { useEffect, useState } from 'react';
import { CONSTANT_PRESETS, type ConstantPreset } from '../../../engine/presets';
import { editedItems, SCENARIO_PRESETS, TAG_LABEL, type PresetBuild, type ScenarioPreset } from './presets';
import type { ScenarioForm } from './model';

function TagChip({ tag }: { tag: keyof typeof TAG_LABEL }) {
  return (
    <span className={`tx-tag tx-tag--${tag.toLowerCase()}`} title={TAG_LABEL[tag]}>
      {tag}
    </span>
  );
}

/** Scenario presets: picker, and for the loaded one its sources, MISSING flags and the provenance of every input. */
export function PresetPanel({
  preset,
  build,
  form,
  onLoad,
  activeConstants,
  onApplyConstants,
}: {
  preset: ScenarioPreset | undefined;
  /** the preset as loaded (baseline for edit flags) */
  build: PresetBuild | null;
  form: ScenarioForm;
  onLoad: (p: ScenarioPreset) => void;
  activeConstants: ConstantPreset | undefined;
  onApplyConstants: (id: string) => void;
}) {
  const [choice, setChoice] = useState<string>(preset?.id ?? SCENARIO_PRESETS[0].id);
  // follow the loaded preset (Reset, import)
  const loadedId = preset?.id;
  useEffect(() => {
    if (loadedId) setChoice(loadedId);
  }, [loadedId]);
  const chosen = SCENARIO_PRESETS.find((p) => p.id === choice) ?? SCENARIO_PRESETS[0];
  const edited = build ? editedItems(build.provenance, form, build.form) : new Set<number>();
  const recommended = preset ? CONSTANT_PRESETS.find((c) => c.id === preset.constantsPresetId) : undefined;
  return (
    <section className="tx-card tx-presets" aria-labelledby="tx-presets-title">
      <div className="tx-card__head">
        <h3 id="tx-presets-title" className="tx-card__title">
          Scenario presets
        </h3>
        <div className="tx-presets__pick">
          <select className="select" aria-label="Scenario preset" value={choice} onChange={(e) => setChoice(e.target.value)}>
            {SCENARIO_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn--primary" onClick={() => onLoad(chosen)} title="Replace all inputs with this preset and run it">
            Load and run
          </button>
        </div>
      </div>
      {chosen.id !== preset?.id ? (
        <p className="tx-presets__purpose">
          {chosen.purpose} <span className="muted">({chosen.synthesis})</span>
        </p>
      ) : null}

      {preset && build ? (
        <div className="tx-provenance">
          <p className="tx-provenance__title">
            Loaded: <strong>{preset.title}</strong>
            {edited.size > 0 ? <span className="tx-badge tx-badge--edit">edited ({edited.size})</span> : null}
          </p>
          <p>{preset.purpose}</p>
          <p className="tx-provenance__src">
            <strong>{preset.synthesis}.</strong> {preset.sources.join('; ')}.
          </p>
          {recommended ? (
            <p className="tx-provenance__constants">
              Constants used by the source: <strong>{recommended.label}</strong>.{' '}
              {activeConstants?.id === recommended.id ? (
                <span className="muted">Active.</span>
              ) : (
                <>
                  Active: {activeConstants ? activeConstants.label : 'a custom set'}.{' '}
                  <button type="button" className="btn btn--small" onClick={() => onApplyConstants(recommended.id)}>
                    Use {recommended.label}
                  </button>{' '}
                  <span className="muted">(changes the global constants)</span>
                </>
              )}
            </p>
          ) : null}
          <div className="tx-missing" role="list" aria-label="Inputs missing from the literature">
            {preset.missing.map((m) => (
              <span key={m} className="tx-flag" role="listitem">
                <span className="tx-flag__mark" aria-hidden="true">
                  !
                </span>
                MISSING: {m}
              </span>
            ))}
          </div>
          {build.problems.length > 0 ? (
            <ul className="tx-problems">
              {build.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : null}
          <details className="group">
            <summary>
              Inputs and their sources <span className="group__meta">{build.provenance.length} items · P printed · D derived · F figure · A assumption</span>
            </summary>
            <div className="group__body">
              <div className="table-scroll">
                <table className="data-table tx-prov-table">
                  <caption className="visually-hidden">Provenance of the preset inputs</caption>
                  <thead>
                    <tr>
                      <th scope="col">Input</th>
                      <th scope="col">Value used</th>
                      <th scope="col">Tag</th>
                      <th scope="col">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {build.provenance.map((it, i) => (
                      <tr key={`${it.input}-${i}`} className={it.tag === 'MISSING' ? 'is-missing' : undefined}>
                        <th scope="row">
                          {it.input}
                          {edited.has(i) ? <span className="tx-badge tx-badge--edit">edited</span> : null}
                        </th>
                        <td>{it.value}</td>
                        <td>
                          <TagChip tag={it.tag} />
                        </td>
                        <td>
                          {it.source}
                          {it.note ? <span className="muted"> {it.note}</span> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {build.derivations.length > 0 ? (
                <>
                  <p className="tx-provenance__h">Derivations</p>
                  <ul className="tx-list">
                    {build.derivations.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          </details>
          {preset.caveats.length > 0 ? (
            <ul className="tx-list tx-caveats" aria-label="Caveats">
              {preset.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <p className="field__hint">No preset loaded: the inputs are your own. Presets document every input with its source.</p>
      )}
    </section>
  );
}
