/**
 * One palette card: balanced reaction (from the registry), parameters (C:N:P presets, N source, sulfur fate, …),
 * extent with units, and a live preview BEFORE applying: ΔTA, ΔDIC, ΔpH, ΔpCO₂, ΔΩ, and the committed air–sea
 * consequence (exact engine re-solve, plus the linear F_out = ΔDIC − β·ΔTA at the air-equilibrated state).
 */
import { useId } from 'react';
import { getProcess, ORGANIC_MATTER_PRESETS, prettyEquation, type ProcessId } from '../../../processes';
import { NumberField, Segmented } from '../../components';
import { formatNumber } from '../../lib/format';
import { abovePrecipitationPH, extentLimits, PRECIPITATION_PH_TOTAL, type LabAction, type LabContext, type LabStep, type Preview } from './logic/lab';
import {
  cardFixedParams,
  cardParamDefs,
  cardParams,
  cardProcessId,
  CUSTOM_END_MEMBER,
  extentUnitLabel,
  mixFractionHint,
  OM_KEYS,
  OM_PRESET_OPTIONS,
  type CardDef,
  type CardSettings,
  type Parsed,
} from './logic/palette';
import { END_MEMBER_PRESETS, findEndMemberPreset, SHARIFIAN_CASES } from './logic/presets';
import { parseNum } from './logic/util';
import { CALCIUM_ASSUMED_BELOW_S, CALCIUM_ASSUMED_TEXT } from './logic/water';
import { Exchange, Flag, PresetSource, signed, TERMS } from './parts';
import { Explain } from '../../components';

/** Hint of the evaporation/dilution factor (Zeebe 2012 p.146: his 3% example is water REMOVAL, a factor ≈ 1.031). */
const SCALE_HINT =
  'Below 1: dilution with pure water (0.97 = 3% freshwater in the mixture); above 1: evaporation or water removal (Zeebe 2012 p.146: glacial ice storage removed ≈3% of ocean water, factor ≈1.031, raising [CO₂] and pCO₂). Salinity and every concentration scale together; “pure water” carries no dissolved gases, so O₂ scales too.';

interface Props {
  def: CardDef;
  settings: CardSettings;
  update: (patch: Partial<CardSettings>) => void;
  action: Parsed<LabAction>;
  preview: Preview | null;
  current: LabStep;
  ctx: LabContext;
  scaleLabel: string;
  onApply: (a: LabAction) => void;
  /** builds the action from the live (not deferred) settings at the moment of applying */
  buildLive: () => Parsed<LabAction>;
  highlighted: boolean;
  onHighlight: (on: boolean) => void;
}

const LIMIT_NAMES: Record<string, string> = {
  dic: 'DIC',
  nitrate: 'nitrate',
  ammonium: 'ammonium',
  phosphate: 'phosphate',
  silicate: 'silicate',
  sulfide: 'sulfide',
  oxygen: 'oxygen',
  calciumExcess: 'calcium',
  sulfateExcess: 'sulfate',
  buriedS: 'reduced S buried in this lab',
  noReverse: 'no reverse step',
};

function Reaction({ processId, params }: { processId: ProcessId; params?: Record<string, number> }) {
  try {
    const def = getProcess(processId);
    const eq = def.equation(params);
    const unit = def.extentUnit.replace(/^mol\s+/, '');
    return (
      <p className="pl-card__reaction">
        <span className="pl-card__eq">{prettyEquation(eq)}</span>
        {eq.per !== 1 ? <span className="pl-card__per"> (written for {formatNumber(eq.per, { sig: 6 })} mol {unit})</span> : null}
      </p>
    );
  } catch {
    return null;
  }
}

export function ProcessCard({ def, settings, update, action, preview, current, ctx, scaleLabel, onApply, buildLive, highlighted, onHighlight }: Props) {
  const id = useId().replace(/[^\w-]/g, '');
  const processId = def.kind === 'process' ? cardProcessId(def, settings) : undefined;
  const split = def.id === 'sulfate_reduction' && settings.variant === 'split';
  const paramResult = processId ? cardParams(def, settings, processId) : null;
  const params = paramResult?.ok ? paramResult.value : undefined;
  const reactionIds: ProcessId[] = split ? ['sulfate_reduction_pyrite', 'sulfate_reduction'] : processId ? [processId] : [];

  let limitText: string | null = null;
  if (processId && params) {
    try {
      const lim = extentLimits(current, processId, params, ctx);
      const parts: string[] = [];
      if (Number.isFinite(lim.forward)) parts.push(`at most ${formatNumber(lim.forward, { sig: 5 })} (${LIMIT_NAMES[lim.forwardLimitedBy ?? ''] ?? lim.forwardLimitedBy})`);
      if (Number.isFinite(lim.reverse)) parts.push(`reverse at most ${formatNumber(lim.reverse, { sig: 5 })} (${LIMIT_NAMES[lim.reverseLimitedBy ?? ''] ?? lim.reverseLimitedBy})`);
      limitText = parts.length ? `This water allows ${parts.join('; ')}.` : null;
    } catch {
      limitText = null;
    }
  }

  const omPreset = ORGANIC_MATTER_PRESETS.find((p) => p.id === settings.omPreset);
  const paramDefs = processId ? cardParamDefs(processId, !!def.usesOM, Object.keys(cardFixedParams(def, settings, processId))) : [];
  const setParam = (k: string, v: string) => update({ params: { ...settings.params, [k]: v } });
  const endMember = def.kind === 'mix' && settings.endMemberId !== CUSTOM_END_MEMBER ? findEndMemberPreset(settings.endMemberId) : undefined;
  const ok = action.ok && preview?.ok;

  const extentUnit = processId ? extentUnitLabel(processId) : split ? 'µmol/kg C oxidised' : '';

  return (
    <article
      className={`pl-card${highlighted ? ' is-highlighted' : ''}`}
      aria-labelledby={`${id}-t`}
      onMouseEnter={() => onHighlight(true)}
      onMouseLeave={() => onHighlight(false)}
      onFocus={() => onHighlight(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onHighlight(false);
      }}
    >
      <header className="pl-card__head">
        <h4 id={`${id}-t`} className="pl-card__title">
          {def.title}
        </h4>
        <span className="pl-card__rows" title="Rows of synthesis §A1 implemented by this card">
          {def.synthesisRows}
        </span>
      </header>

      {reactionIds.map((pid) => {
        const pr = cardParams(def, settings, pid);
        return <Reaction key={pid} processId={pid} params={pr.ok ? pr.value : undefined} />;
      })}

      {def.variant ? (
        <div className="pl-card__variant">
          <span className="pl-card__label">{def.variant.label}</span>
          <Segmented<string>
            ariaLabel={`${def.title}: ${def.variant.label}`}
            value={settings.variant}
            onChange={(v) => update({ variant: v })}
            options={def.variant.options.map((o) => ({ value: o.value, label: o.label }))}
          />
        </div>
      ) : null}

      {def.usesOM ? (
        <div className="field">
          <label className="field__label" htmlFor={`${id}-om`}>
            Organic matter C:N:P
          </label>
          <select id={`${id}-om`} className="select" value={settings.omPreset} onChange={(e) => update({ omPreset: e.target.value })}>
            {OM_PRESET_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          {omPreset ? <span className="field__hint">{omPreset.source}</span> : null}
          {settings.omPreset === 'custom' ? (
            <>
              <div className="inputs__grid inputs__grid--4">
                {OM_KEYS.filter((k) => k !== 'O').map((k) => {
                  const pd = getProcess(processId ?? 'respiration_ammonium').params.find((p) => p.key === k);
                  return (
                    <NumberField
                      key={k}
                      label={k === 'zC' ? 'z_C' : k}
                      value={settings.params[k] ?? ''}
                      onChange={(v) => setParam(k, v)}
                      step={pd?.step ?? 1}
                      ariaLabel={pd?.label}
                    />
                  );
                })}
              </div>
              <NumberField
                label="O atoms in the formula (optional)"
                value={settings.params.O ?? ''}
                onChange={(v) => setParam('O', v)}
                step={1}
                placeholder="C + 4P"
                hint="Blank = carbohydrate-based formula, O = C + 4P. Changes only the written formula and its water; vectors and O₂ demand follow from z_C."
              />
            </>
          ) : null}
        </div>
      ) : null}

      {paramDefs.length > 0 ? (
        <div className="inputs__grid">
          {paramDefs.map((p) => (
            <NumberField
              key={p.key}
              label={
                <>
                  {p.label}
                  <Explain entry={{ term: p.label, definition: p.description, reference: `Process registry: ${getProcess(processId!).name} (src/processes/registry.ts). Allowed ${p.min}–${p.max}.` }} />
                </>
              }
              ariaLabel={p.label}
              unit={p.unit || undefined}
              value={settings.params[p.key] ?? ''}
              onChange={(v) => setParam(p.key, v)}
              step={p.step ?? 0.1}
              className="inputs__wide"
            />
          ))}
        </div>
      ) : null}
      {def.id === 'base_assisted' ? (
        <div className="pl-card__cases">
          <span className="pl-card__label">Base per CaCO₃ from Sharifian et al. (2022)</span>
          {SHARIFIAN_CASES.map((c) => (
            <button key={c.id} type="button" className="btn btn--small" onClick={() => setParam('base', String(Number((c.x / c.p).toPrecision(10))))}>
              {c.label.split(' (')[0]}: x/p = {formatNumber(c.x / c.p, { sig: 4 })}
            </button>
          ))}
        </div>
      ) : null}
      {def.paramFlags ? (
        <ul className="pl-flags">
          {Object.entries(def.paramFlags)
            .filter(([k]) => k !== 'pyriteFraction' || split)
            .map(([k, text]) => (
              <Flag key={k} kind={/MISSING/.test(text) ? 'missing' : 'assumed'}>
                {text}
              </Flag>
            ))}
        </ul>
      ) : null}

      {split ? (
        <NumberField
          label="Pyrite fraction (of the C oxidised by sulfate reduction)"
          value={settings.pyriteFraction}
          onChange={(v) => update({ pyriteFraction: v })}
          step={0.05}
          hint="The rest of the reduced sulfur stays dissolved as H₂S."
        />
      ) : null}

      {def.kind === 'process' ? (
        <NumberField
          label="Extent"
          unit={extentUnit}
          value={settings.extent}
          onChange={(v) => update({ extent: v })}
          step={1}
          hint={
            def.id === 'airsea'
              ? 'Positive = CO₂ into the water from the air; negative = released.'
              : limitText ?? 'Negative extent = the reverse reaction.'
          }
        />
      ) : def.kind === 'equilibrate' ? (
        <NumberField
          label="Fraction of the way to equilibrium"
          value={settings.fraction}
          onChange={(v) => update({ fraction: v })}
          step={0.1}
          hint="1 = full equilibrium with the lab atmosphere at the current temperature (TA fixed)."
        />
      ) : def.kind === 'scale' ? (
        <NumberField
          label="Concentration factor"
          value={settings.factor}
          onChange={(v) => update({ factor: v })}
          step={0.01}
          hint={SCALE_HINT}
        />
      ) : def.kind === 'temperature' ? (
        <NumberField
          label="New temperature"
          unit="°C"
          value={settings.temperature}
          onChange={(v) => update({ temperature: v })}
          step={0.5}
          hint="TA, DIC and all concentrations are conserved: the point stays fixed and the isolines move."
        />
      ) : def.kind === 'mix' ? (
        <>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-em`}>
              End-member
            </label>
            <select id={`${id}-em`} className="select" value={settings.endMemberId} onChange={(e) => update({ endMemberId: e.target.value })}>
              {END_MEMBER_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value={CUSTOM_END_MEMBER}>Custom water</option>
            </select>
          </div>
          {endMember ? <PresetSource preset={endMember} /> : null}
          {settings.endMemberId === CUSTOM_END_MEMBER ? (
            <div className="inputs__grid">
              {(
                [
                  ['temperature', 'Temperature', '°C'],
                  ['salinity', 'Salinity', ''],
                  ['alkalinity', 'TA', 'µmol/kg'],
                  ['dic', 'DIC', 'µmol/kg'],
                  ['nitrate', 'NO₃⁻', 'µmol/kg'],
                  ['ammonium', 'NH₄⁺', 'µmol/kg'],
                  ['phosphate', 'PO₄', 'µmol/kg'],
                  ['silicate', 'Si', 'µmol/kg'],
                ] as const
              ).map(([k, label, unit]) => (
                <NumberField
                  key={k}
                  label={label}
                  unit={unit || undefined}
                  value={settings.custom[k]}
                  onChange={(v) => update({ custom: { ...settings.custom, [k]: v } })}
                  step={k === 'temperature' || k === 'salinity' ? 0.1 : 1}
                />
              ))}
              <NumberField
                label="Total Ca (optional)"
                unit="µmol/kg"
                value={settings.custom.calcium ?? ''}
                onChange={(v) => update({ custom: { ...settings.custom, calcium: v } })}
                step={10}
                placeholder="∝ S"
                hint="Blank = proportional to salinity (Riley & Tongudai 1967), i.e. none at S 0."
              />
              <ul className="pl-flags inputs__wide">
                <Flag kind="missing">
                  River and other end-member TA, DIC and Ca values are not in the corpus (synthesis C1: end-member TA MISSING): enter measured
                  values. O₂ is set to air saturation.
                </Flag>
                {(settings.custom.calcium ?? '').trim() === '' && parseNum(settings.custom.salinity) < CALCIUM_ASSUMED_BELOW_S ? (
                  <Flag kind="assumed">{CALCIUM_ASSUMED_TEXT}</Flag>
                ) : null}
              </ul>
            </div>
          ) : null}
          <label className="check">
            <input type="checkbox" checked={settings.endMemberAtEquilibrium} onChange={(e) => update({ endMemberAtEquilibrium: e.target.checked })} />
            <span>End-member at air equilibrium (its DIC from the lab atmosphere and constants, re-computed whenever they change)</span>
          </label>
          <NumberField
            label="Fraction of the current water in the mixture"
            value={settings.fraction}
            onChange={(v) => update({ fraction: v })}
            step={0.05}
            hint={mixFractionHint(settings)}
          />
        </>
      ) : null}

      <PreviewBlock def={def} action={action} preview={preview} scaleLabel={scaleLabel} />

      <div className="pl-card__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!ok}
          onClick={() => {
            const live = buildLive();
            if (live.ok) onApply(live.value);
          }}
        >
          Apply
        </button>
        {!action.ok ? <span className="field__error">{action.error}</span> : preview && !preview.ok ? <span className="field__error">{preview.error}</span> : null}
      </div>

      {processId || split ? <CardNotes ids={reactionIds} /> : null}
    </article>
  );
}

function PreviewBlock({ def, action, preview, scaleLabel }: { def: CardDef; action: Parsed<LabAction>; preview: Preview | null; scaleLabel: string }) {
  const scaleShort = scaleLabel.replace(/ scale$/, '');
  if (!action.ok || !preview || !preview.ok) return null;
  const p = preview;
  const physical = def.kind === 'mix' || def.kind === 'scale' || def.kind === 'temperature';
  // mixing and evaporation/dilution change the mass of water followed: the bases before and after differ
  const massChanges = def.kind === 'mix' || def.kind === 'scale';
  return (
    <div className="pl-preview" aria-label="Preview before applying">
      <table className="pl-preview__table">
        <tbody>
          <tr>
            <th scope="row">ΔTA</th>
            <td className="n">{signed(p.dTA, 2)}</td>
            <th scope="row">ΔDIC</th>
            <td className="n">{signed(p.dDIC, 2)}</td>
            <td className="unit">µmol/kg</td>
          </tr>
          <tr>
            <th scope="row" title={`pH on the ${scaleLabel}`}>
              ΔpH<span className="pl-preview__scale"> {scaleShort}</span>
            </th>
            <td className="n">{signed(p.dpH, 4)}</td>
            <th scope="row">ΔpCO₂</th>
            <td className="n">{signed(p.dpCO2, 1)}</td>
            <td className="unit">µatm</td>
          </tr>
          <tr>
            <th scope="row">ΔΩ ca</th>
            <td className="n">{signed(p.dOmegaCalcite, 3)}</td>
            <th scope="row">ΔΩ ar</th>
            <td className="n">{signed(p.dOmegaAragonite, 3)}</td>
            <td className="unit" />
          </tr>
        </tbody>
      </table>
      {def.kind === 'equilibrate' || Math.abs(p.realized) > 0 ? (
        <p className="pl-preview__line">
          <span className="pl-preview__k">During the step:</span> <Exchange value={p.realized} />
        </p>
      ) : (
        <p className="pl-preview__line">
          <span className="pl-preview__k">During the step:</span> closed system, nothing exchanged with the air yet.
        </p>
      )}
      <p className="pl-preview__line">
        <span className="pl-preview__k">
          Committed change<Explain entry={TERMS.committed} />:
        </span>{' '}
        {massChanges ? (
          <>
            <Exchange value={p.committedChange} unit="µmol per kg of the water before this step" strong /> (={' '}
            {formatNumber(Math.abs(p.committedChangePerKgAfter), { decimals: 2 })} per kg of the resulting water)
          </>
        ) : (
          <Exchange value={p.committedChange} strong />
        )}
        {def.kind === 'equilibrate' ? <span className="muted"> (equilibration realises what was committed)</span> : null}
      </p>
      {p.mixSplit ? (
        <p className="pl-preview__line pl-preview__line--muted">
          Of which the end-member’s own disequilibrium brought in: {signed(p.mixSplit.importedDisequilibrium, 2)}; created by mixing waters of
          different TA, T or S (DIC_eq is not linear): {signed(p.mixSplit.nonLinearity, 2)} (same basis, + = into the water).
        </p>
      ) : null}
      {p.linearFOut !== undefined && p.betaEq !== undefined ? (
        <p className="pl-preview__line pl-preview__line--muted">
          Linear F<sub>out</sub> = ΔDIC − β·ΔTA = {signed(p.linearFOut, 2)} (+ = to the air), β = {p.betaEq.toFixed(4)} at the air-equilibrated state
          <Explain entry={TERMS.fout} />
        </p>
      ) : null}
      {abovePrecipitationPH(p.after.chem) ? (
        <ul className="pl-flags">
          <Flag kind="note">
            pH<sub>T</sub> {p.after.chem?.pHTotal?.toFixed(2)} after this step, above {PRECIPITATION_PH_TOTAL}: Mg minerals (brucite, artinite) can
            precipitate there and remove TA (−2 per Mg(OH)₂; synthesis D5, P23; Hooper et al. 2025 p.4). The lab does not model precipitation.
          </Flag>
        </ul>
      ) : null}
      {physical && def.kind === 'temperature' ? (
        <p className="pl-preview__line pl-preview__line--muted">The point stays put on the TA–DIC diagram; the isolines move with temperature.</p>
      ) : null}
    </div>
  );
}

function CardNotes({ ids }: { ids: ProcessId[] }) {
  const defs = ids.map((i) => getProcess(i));
  return (
    <details className="pl-card__notes">
      <summary>Notes and references</summary>
      {defs.map((d) => (
        <div key={d.id} className="pl-card__note-block">
          {defs.length > 1 ? <p className="pl-card__note-title">{d.name}</p> : null}
          <ul>
            {d.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          {d.textbook.length > 0 ? (
            <>
              <p className="pl-card__note-title">Literature forms of the reaction (machine-checked for balance)</p>
              <ul>
                {d.textbook.map((t) => (
                  <li key={t.label}>
                    {t.label}: {prettyEquation(t.reaction)}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="pl-card__note-title">References</p>
          <ul className="pl-card__refs">
            {d.references.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  );
}
