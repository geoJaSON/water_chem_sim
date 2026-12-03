/**
 * Left column of the Reef model tab: the parameter registry by group (docs/REEF_MODEL.md §5). Every parameter shows
 * its central (deterministic) value, its Monte Carlo distribution with an editor, its unit, its source (document and
 * page, as in the synthesis) and its evidence status, with MISSING (MA) inputs flagged.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { PARAM_GROUPS, activeParamIds, displayParamIds, type Dist, type ParamGroup, type ReefParam, type ReefScenario } from '../../../models/reef';
import { Explain, NumberField, Segmented } from '../../components';
import { StatusBadge } from './common';
import { REEF_GLOSSARY } from './glossary';
import {
  DIST_LABEL,
  FORM_FIELDS,
  INFINITE_OK,
  distSummary,
  distToForm,
  formToDist,
  formatParamValue,
  kindsFor,
  paramRange,
  parseParamText,
  sameDist,
  seedForm,
  valueOutsideSupport,
  valueProblem,
  type BuildProblem,
  type DistBounds,
  type DistForm,
} from './state';

type Filter = 'all' | 'missing' | 'edited';

const KIND_NOTE: Partial<Record<Dist['kind'], string>> = {
  lognormal: 'Mean and SD of the variable itself (not of its logarithm).',
  normal:
    'Truncation, when set, is applied by inversion on the truncated range. An untruncated side is checked against the parameter’s limits at mean ± 4 SD.',
  beta: 'Beta(α, β) stretched onto [minimum, maximum]; α = β = 1 is uniform.',
  empirical:
    'Values are drawn with equal probability. Members of the same group share one index per draw (one reef’s pair of values), so they need the same number of values and the same resample n. Resample n > 1 draws n values and averages them (bootstrap of a mean of n reefs).',
  dirichlet:
    'The shares of a group are drawn jointly (Dirichlet) and sum to 1; the weight is the concentration (all weights 1 = uniform over all splits). A fixed member keeps its value; the other shares are drawn to fill the remainder. The deterministic run uses the central values; when they do not sum to 1 it applies the same rule (fixed members kept, the others scaled to fill the remainder; all scaled if no member is fixed), with a warning.',
  fixed: 'The central value is used in every draw (no uncertainty).',
};

/** Why a parameter outside the per-m² ledger is still used (displayParamIds): it changes displayed results, it is not sampled. */
const DISPLAY_NOTE: Record<string, string> = {
  A_reef: 'Used for the per-reef totals only (per m² × A_reef); not sampled in the Monte Carlo.',
  NO3_amb:
    'Used by the box-model time course (inflow nitrate that feeds denitrification there) and for the ledger’s warning when denitrification has no nitrate; it does not enter the per-m² ledger and is not sampled in the Monte Carlo.',
};
const DISPLAY_NOTE_DEFAULT = 'Used for displayed results outside the per-m² ledger (per-reef totals or the box run); not sampled in the Monte Carlo.';

// ---------------------------------------------------------------------------------------------------------------
// Distribution editor
// ---------------------------------------------------------------------------------------------------------------

/**
 * Editor of one Monte Carlo distribution. The distribution must stay inside `bounds` (default: the parameter's own
 * limits; the anomaly tools pass the kernel inputs' limits, some of them exclusive), and new ranges are seeded inside
 * them. `kindNotes` replaces the hint shown under a kind (e.g. where "Fixed" takes its value from).
 */
export function DistEditor({
  param,
  original,
  params,
  onCommit,
  bounds,
  kindNotes,
}: {
  param: ReefParam;
  original: ReefParam | undefined;
  params: readonly ReefParam[];
  onCommit: (d: Dist) => void;
  bounds?: DistBounds;
  kindNotes?: Partial<Record<Dist['kind'], string>>;
}) {
  const [form, setForm] = useState<DistForm>(() => distToForm(param.dist));
  const [error, setError] = useState<string | null>(null);
  const committed = useRef<string>(JSON.stringify(param.dist));
  const distKey = JSON.stringify(param.dist);
  const uid = useId().replace(/[^\w-]/g, '');
  const limits = bounds ?? param;

  // follow outside changes (reset, preset load, import)
  useEffect(() => {
    if (distKey !== committed.current) {
      committed.current = distKey;
      setForm(distToForm(param.dist));
      setError(null);
    }
  }, [distKey, param.dist]);

  const apply = (next: DistForm) => {
    setForm(next);
    const r = formToDist(next, param.label, limits);
    if (r.dist) {
      setError(null);
      const k = JSON.stringify(r.dist);
      committed.current = k;
      if (!sameDist(r.dist, param.dist)) onCommit(r.dist);
    } else setError(r.error);
  };

  const kinds = kindsFor(param, original);
  const fields = FORM_FIELDS[form.kind];
  return (
    <div className="rf-dist">
      <label className="field rf-dist__kind">
        <span className="field__label">Monte Carlo distribution</span>
        <select
          className="select"
          value={form.kind}
          onChange={(e) => apply(seedForm(e.target.value as Dist['kind'], param, params, original, limits))}
        >
          {kinds.map((k) => (
            <option key={k} value={k}>
              {DIST_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      {fields.length > 0 ? (
        <div className="rf-dist__fields">
          {fields.map((fld) => (
            <NumberField
              key={fld.key}
              label={fld.label}
              value={form[fld.key]}
              onChange={(v) => apply({ ...form, [fld.key]: v })}
              placeholder={fld.optional ? 'none' : undefined}
            />
          ))}
        </div>
      ) : null}
      {form.kind === 'empirical' ? (
        <div className="rf-dist__fields">
          <label className="field rf-dist__wide" htmlFor={`${uid}-vals`}>
            <span className="field__label">Values{form.group ? ` (joint group “${form.group}”)` : ''}</span>
            <textarea
              id={`${uid}-vals`}
              className="textarea rf-dist__values"
              value={form.values}
              onChange={(e) => apply({ ...form, values: e.target.value })}
              spellCheck={false}
            />
          </label>
          <NumberField label="Resample n" value={form.resample} onChange={(v) => apply({ ...form, resample: v })} step={1} />
        </div>
      ) : null}
      {form.kind === 'dirichlet' ? (
        <div className="rf-dist__fields">
          <NumberField label={`Weight (group “${form.group}”)`} value={form.weight} onChange={(v) => apply({ ...form, weight: v })} step={0.5} />
        </div>
      ) : null}
      {(kindNotes?.[form.kind] ?? KIND_NOTE[form.kind]) ? <p className="field__hint">{kindNotes?.[form.kind] ?? KIND_NOTE[form.kind]}</p> : null}
      {error ? (
        <p className="field__error" role="alert">
          {error} The last valid distribution stays in use.
        </p>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// One parameter
// ---------------------------------------------------------------------------------------------------------------

function ParamRow({
  param,
  original,
  params,
  edited,
  active,
  displayOnly = false,
  problem,
  onValue,
  onDist,
  onReset,
}: {
  param: ReefParam;
  original: ReefParam | undefined;
  params: readonly ReefParam[];
  edited: boolean;
  active: boolean;
  /** used for displayed results outside the per-m² ledger (displayParamIds), not sampled */
  displayOnly?: boolean;
  problem: string | null;
  onValue: (id: string, v: number) => void;
  onDist: (id: string, d: Dist) => void;
  onReset: (id: string) => void;
}) {
  const allowInf = INFINITE_OK.has(param.id);
  const [text, setText] = useState(() => formatParamValue(param.value));
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const editorId = useId().replace(/[^\w-]/g, '');

  useEffect(() => {
    setText((t) => {
      const v = parseParamText(t, allowInf);
      return v === param.value || (Number.isNaN(v) && Number.isNaN(param.value)) ? t : formatParamValue(param.value);
    });
  }, [param.value, allowInf]);

  const onText = (t: string) => {
    setText(t);
    const v = parseParamText(t, allowInf);
    const err = valueProblem(param, v);
    setError(err);
    if (!err && v !== param.value) onValue(param.id, v);
  };

  const range = useMemo(() => paramRange(param, params), [param, params]);
  const outside = useMemo(() => valueOutsideSupport(param, params), [param, params]);
  const unit = param.unit === '–' ? undefined : param.unit;
  const missing = param.status === 'MA';

  return (
    <li className={`rf-param${missing ? ' is-missing' : ''}${edited ? ' is-edited' : ''}${active ? '' : ' is-inactive'}`} id={`rf-param-${param.id}`}>
      <div className="rf-param__head">
        <span className="rf-param__label">
          {param.label} <span className="rf-param__sym">{param.symbol}</span>
        </span>
        <span className="rf-param__badges">
          <StatusBadge status={param.status} />
          {edited ? (
            <button
              type="button"
              className="rf-reset"
              onClick={() => {
                onReset(param.id);
                if (original) setText(formatParamValue(original.value));
                setError(null);
              }}
              title="Return to the preset's value and distribution"
              aria-label={`Reset ${param.label} to the preset`}
            >
              edited · reset
            </button>
          ) : null}
        </span>
      </div>
      <NumberField
        className="rf-param__field"
        label={`${param.label} (${param.symbol}), central value`}
        value={text}
        onChange={onText}
        unit={unit}
        error={error}
        step={undefined}
      />
      <div className="rf-param__dist">
        <button
          type="button"
          className="rf-distbtn"
          aria-expanded={open}
          aria-controls={open ? editorId : undefined}
          aria-label={`Monte Carlo distribution of ${param.label}: ${distSummary(param.dist)}. ${open ? 'Close' : 'Edit'}`}
          onClick={() => setOpen((o) => !o)}
          title="Edit the Monte Carlo distribution"
        >
          <span className="rf-distbtn__k">MC</span> {distSummary(param.dist)}
        </button>
        {range ? (
          <span className="rf-param__range">
            95%: {formatParamValue(range.lo)} – {formatParamValue(range.hi)}
          </span>
        ) : null}
      </div>
      {displayOnly ? <p className="rf-param__note rf-param__display">{DISPLAY_NOTE[param.id] ?? DISPLAY_NOTE_DEFAULT}</p> : null}
      {outside ? (
        <p className="rf-param__warn">The central value lies outside its Monte Carlo distribution: the deterministic run and the draws describe different inputs.</p>
      ) : null}
      {problem ? (
        <p className="field__error" role="alert">
          {problem}
        </p>
      ) : null}
      <p className="rf-param__src" title={param.source}>
        {param.source}
      </p>
      {open ? (
        <div id={editorId} className="rf-param__editor">
          <DistEditor param={param} original={original} params={params} onCommit={(d) => onDist(param.id, d)} />
          {param.note ? <p className="rf-param__note">{param.note}</p> : null}
          {original && edited ? (
            <p className="rf-param__note">
              Preset: {formatParamValue(original.value)}
              {unit ? ` ${unit}` : ''}, {distSummary(original.dist)}.
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------------------------------------------

export function ParamPanel({
  scenario,
  preset,
  edits,
  problems,
  onValue,
  onDist,
  onReset,
}: {
  scenario: ReefScenario;
  preset: ReefScenario;
  edits: Record<string, unknown>;
  problems: BuildProblem[];
  onValue: (id: string, v: number) => void;
  onDist: (id: string, d: Dist) => void;
  onReset: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<Set<ParamGroup>>(() => new Set<ParamGroup>(['site']));
  // used = sampled ledger inputs (activeParamIds) + inputs of displayed results outside the per-m² ledger (displayParamIds)
  const active = useMemo(() => new Set(activeParamIds(scenario)), [scenario]);
  const display = useMemo(() => new Set(displayParamIds(scenario)), [scenario]);
  const used = (id: string) => active.has(id) || display.has(id);
  const problemOf = (id: string) => problems.find((p) => p.id === id)?.message ?? null;
  const show = (p: ReefParam) => (filter === 'all' ? true : filter === 'missing' ? p.status === 'MA' && used(p.id) : p.id in edits);

  const counts = {
    missing: scenario.params.filter((p) => p.status === 'MA' && used(p.id)).length,
    edited: Object.keys(edits).length,
  };

  const toggle = (g: ParamGroup, isOpen: boolean) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (isOpen) next.add(g);
      else next.delete(g);
      return next;
    });

  return (
    <div className="rf-params">
      <div className="rf-params__bar">
        <Segmented<Filter>
          ariaLabel="Show parameters"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'missing', label: `MISSING (${counts.missing})`, title: 'Inputs the literature does not provide, used by this scenario' },
            { value: 'edited', label: `Edited (${counts.edited})` },
          ]}
        />
        <span className="rf-params__tools">
          <button type="button" className="btn btn--small btn--quiet" onClick={() => setOpen(new Set(PARAM_GROUPS.map((g) => g.id)))}>
            Expand all
          </button>
          <button type="button" className="btn btn--small btn--quiet" onClick={() => setOpen(new Set())}>
            Collapse
          </button>
          <Explain entry={REEF_GLOSSARY.status} />
        </span>
      </div>
      {PARAM_GROUPS.map((g) => {
        const all = scenario.params.filter((p) => p.group === g.id);
        const shown = all.filter(show);
        if (filter !== 'all' && shown.length === 0) return null;
        const act = shown.filter((p) => used(p.id));
        const inact = shown.filter((p) => !used(p.id));
        const nMissing = all.filter((p) => p.status === 'MA' && used(p.id)).length;
        const nEdited = all.filter((p) => p.id in edits).length;
        const isOpen = filter !== 'all' || open.has(g.id);
        const row = (p: ReefParam) => (
          <ParamRow
            key={p.id}
            param={p}
            original={preset.params.find((x) => x.id === p.id)}
            params={scenario.params}
            edited={p.id in edits}
            active={used(p.id)}
            displayOnly={display.has(p.id)}
            problem={problemOf(p.id)}
            onValue={onValue}
            onDist={onDist}
            onReset={onReset}
          />
        );
        return (
          <details key={g.id} className="rf-group" open={isOpen} onToggle={(e) => filter === 'all' && toggle(g.id, (e.currentTarget as HTMLDetailsElement).open)}>
            <summary className="rf-group__summary">
              <span className="rf-group__title">{g.label}</span>
              <span className="rf-group__meta">
                {all.filter((p) => used(p.id)).length} used
                {nMissing ? <span className="rf-group__missing"> · {nMissing} MISSING</span> : null}
                {nEdited ? ` · ${nEdited} edited` : ''}
              </span>
            </summary>
            {act.length > 0 ? <ul className="rf-param-list">{act.map(row)}</ul> : <p className="field__hint rf-group__empty">No parameter of this group is used by the current scenario and mode.</p>}
            {inact.length > 0 ? (
              <details className="rf-inactive">
                <summary>Not used by this scenario or mode ({inact.length})</summary>
                <ul className="rf-param-list">{inact.map(row)}</ul>
              </details>
            ) : null}
          </details>
        );
      })}
    </div>
  );
}
