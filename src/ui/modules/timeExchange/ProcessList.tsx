import { useId } from 'react';
import { NumberField, parseInputNumber } from '../../components';
import { formatNumber } from '../../lib/format';
import {
  CATEGORY_LABELS,
  CONCENTRATION_FIELDS,
  FIELD_INFO,
  getProcess,
  PROCESSES,
  type ProcessCategory,
  type ProcessId,
} from '../../../processes';
import type { RateUnit } from '../../../models/box';
import { ForcingEditor } from './ForcingEditor';
import type { ForcingErrors } from './forcingForm';
import { MAX_PROCESSES, newProcess, RATE_KINDS, RATE_UNITS, type FieldErrors, type ProcessForm } from './model';

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ProcessCategory[];

/** Stoichiometric vector of a process row (registry), for display; null when a parameter is invalid. */
function vectorText(p: ProcessForm): string | null {
  try {
    const def = getProcess(p.processId);
    const params: Record<string, number> = {};
    for (const pd of def.params) {
      const t = p.params[pd.key];
      if (t !== undefined && t.trim() !== '') params[pd.key] = parseInputNumber(t);
    }
    const v = def.vector(params);
    const parts = CONCENTRATION_FIELDS.filter((f) => v[f] !== 0).map((f) => `Δ${FIELD_INFO[f].symbol} ${formatNumber(v[f], { sig: 4 })}`);
    return `Per ${def.extentUnit}: ${parts.join(', ') || 'no change'}`;
  } catch {
    return null;
  }
}

function subErrors(errors: FieldErrors, prefix: string): ForcingErrors {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(errors)) if (k.startsWith(`${prefix}.`)) out[k.slice(prefix.length + 1)] = v;
  return out as ForcingErrors;
}

function ProcessRow({
  p,
  index,
  onChange,
  onRemove,
  errors,
}: {
  p: ProcessForm;
  index: number;
  onChange: (p: ProcessForm) => void;
  onRemove: () => void;
  errors: FieldErrors;
}) {
  const id = `pr-${useId().replace(/[^\w-]/g, '')}`;
  const def = getProcess(p.processId);
  const set = (patch: Partial<ProcessForm>) => onChange({ ...p, ...patch });
  const vec = vectorText(p);
  const unitLabel = RATE_UNITS.find((u) => u.value === p.unit)?.label ?? p.unit;
  return (
    <li className={`tx-proc${p.enabled ? '' : ' is-off'}`}>
      <div className="tx-proc__head">
        <label className="check" title="Include this process in the run">
          <input type="checkbox" checked={p.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          <span className="visually-hidden">Include process {index + 1}</span>
        </label>
        <select
          className="select"
          aria-label={`Process ${index + 1}`}
          value={p.processId}
          onChange={(e) => set({ processId: e.target.value as ProcessId, params: {} })}
        >
          {CATEGORIES.map((c) => (
            <optgroup key={c} label={CATEGORY_LABELS[c]}>
              {PROCESSES.filter((d) => d.category === c).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button type="button" className="btn btn--small btn--quiet" onClick={onRemove} aria-label={`Remove process ${index + 1}`}>
          Remove
        </button>
      </div>
      {vec ? <p className="tx-proc__vec">{vec}</p> : null}
      <div className="inputs__grid">
        <label className="field" htmlFor={`${id}-label`}>
          <span className="field__label">Label (optional)</span>
          <input
            id={`${id}-label`}
            className="field__input tx-text"
            type="text"
            value={p.label}
            placeholder={def.name}
            onChange={(e) => set({ label: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field__label">Rate unit</span>
          <select className="select" value={p.unit} onChange={(e) => set({ unit: e.target.value as RateUnit })}>
            {RATE_UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ForcingEditor
        label="Rate of reaction extent"
        form={p.rate}
        onChange={(rate) => set({ rate })}
        kinds={RATE_KINDS}
        unit={unitLabel}
        errors={subErrors(errors, `proc.${p.uid}.rate`)}
        allowClip
        hint={`Extent unit: ${def.extentUnit}. A negative rate runs the reverse reaction. Rates in mmol m⁻² d⁻¹ are spread over the box depth.`}
      />
      {errors[`proc.${p.uid}.unit`] ? <span className="field__error">{errors[`proc.${p.uid}.unit`]}</span> : null}
      {def.params.length > 0 ? (
        <details className="group">
          <summary>
            Parameters <span className="group__meta">{def.params.length} (blank = default)</span>
          </summary>
          <div className="group__body inputs__grid">
            {def.params.map((pd) => (
              <NumberField
                key={pd.key}
                label={<span title={pd.description}>{pd.label}</span>}
                ariaLabel={pd.label}
                unit={pd.unit || undefined}
                value={p.params[pd.key] ?? ''}
                placeholder={pd.optional ? (pd.key === 'O' ? 'C + 4P' : 'derived') : String(Number(pd.default.toPrecision(6)))}
                onChange={(v) => set({ params: { ...p.params, [pd.key]: v } })}
                error={errors[`proc.${p.uid}.param.${pd.key}`]}
                step={pd.step}
                className="inputs__wide"
              />
            ))}
          </div>
        </details>
      ) : null}
    </li>
  );
}

/** Processes from the registry with their rate forms. */
export function ProcessList({
  processes,
  onChange,
  errors,
}: {
  processes: ProcessForm[];
  onChange: (list: ProcessForm[]) => void;
  errors: FieldErrors;
}) {
  return (
    <div className="tx-procs">
      {processes.length === 0 ? <p className="field__hint">No processes: the run equals its counterfactual twin.</p> : null}
      <ol className="tx-procs__list">
        {processes.map((p, i) => (
          <ProcessRow
            key={p.uid}
            p={p}
            index={i}
            errors={errors}
            onChange={(next) => onChange(processes.map((q) => (q.uid === p.uid ? next : q)))}
            onRemove={() => onChange(processes.filter((q) => q.uid !== p.uid))}
          />
        ))}
      </ol>
      <button
        type="button"
        className="btn btn--small"
        disabled={processes.length >= MAX_PROCESSES}
        onClick={() => onChange([...processes, newProcess('caco3_precipitation')])}
      >
        Add process
      </button>
    </div>
  );
}
