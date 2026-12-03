import type { ParamType } from '../../../engine';
import { NumberField, parseInputNumber } from '../../components';
import { formatNumber } from '../../lib/format';
import {
  findWaterPreset,
  nextPair,
  PARAM_LABEL,
  PARAM_TYPES,
  WATER_PRESETS,
  waterFromPreset,
  type ParsedWater,
  type WaterField,
  type WaterForm,
} from './waterForm';

const SYNTHESIS_WATERS = WATER_PRESETS.filter((p) => !p.id.startsWith('t23_') || p.id === 't23_sc_mean');
const TABLE5_WATERS = WATER_PRESETS.filter((p) => p.id.startsWith('t23_') && p.id !== 't23_sc_mean');

function matchesPreset(form: WaterForm): boolean {
  const p = findWaterPreset(form.presetId);
  if (!p) return false;
  const same = (text: string, v: number) => Math.abs(parseInputNumber(text) - v) <= 1e-9 * Math.max(1, Math.abs(v));
  return (
    form.pair.includes('alkalinity') &&
    form.pair.includes('dic') &&
    same(form.values.alkalinity, p.alkalinity) &&
    same(form.values.dic, p.dic) &&
    same(form.temperature, p.temperature) &&
    same(form.salinity, p.salinity)
  );
}

/** Water description: a named water or any engine pair at T and S, nutrients, O₂ and "start at air equilibrium". */
export function WaterEditor({
  form,
  onChange,
  errors,
  parsed,
  salinityLocked,
  pHScaleLabel,
  equilibrateHint,
}: {
  form: WaterForm;
  onChange: (w: WaterForm) => void;
  errors: Partial<Record<WaterField, string>>;
  parsed: ParsedWater | null;
  /** prescribed salinity at t = 0 (the salinity field is then not used) */
  salinityLocked: number | null;
  pHScaleLabel: string;
  equilibrateHint: string;
}) {
  const set = (patch: Partial<WaterForm>) => onChange({ ...form, ...patch });
  const preset = findWaterPreset(form.presetId);
  const unchanged = matchesPreset(form);
  return (
    <div className="tx-water">
      <label className="field">
        <span className="field__label">Named water</span>
        <select
          className="select"
          value={preset && unchanged ? preset.id : ''}
          onChange={(e) => {
            const p = findWaterPreset(e.target.value);
            if (p) onChange(waterFromPreset(p, form));
          }}
        >
          <option value="">{preset && !unchanged ? `Edited from: ${preset.label}` : 'Custom (enter below)'}</option>
          <optgroup label="Synthesis reference waters">
            {SYNTHESIS_WATERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Tomasetti et al. 2023, Table 5 samples">
            {TABLE5_WATERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </optgroup>
        </select>
        {preset ? (
          <span className="field__hint">
            [{preset.tag}] {preset.source}
            {preset.note ? ` ${preset.note}` : ''}
          </span>
        ) : null}
      </label>

      <div className="tx-pair" role="group" aria-label="Known pair">
        {PARAM_TYPES.map((p) => {
          const selected = form.pair.includes(p);
          return (
            <button
              key={p}
              type="button"
              className="chip"
              aria-pressed={selected}
              title={selected ? `${PARAM_LABEL[p].long} is one of the known pair` : `Use ${PARAM_LABEL[p].long} as a known parameter`}
              onClick={() => {
                if (!selected) set({ pair: nextPair(form.pair, p as ParamType) });
              }}
            >
              {PARAM_LABEL[p].short}
            </button>
          );
        })}
      </div>
      <div className="inputs__grid">
        {form.pair.map((t) => (
          <NumberField
            key={t}
            label={t === 'pH' ? `pH (${pHScaleLabel})` : PARAM_LABEL[t].short}
            unit={PARAM_LABEL[t].unit || undefined}
            value={form.values[t]}
            onChange={(v) => set({ values: { ...form.values, [t]: v } })}
            step={PARAM_LABEL[t].step}
            error={errors[t]}
          />
        ))}
        <NumberField
          label="Temperature"
          unit="°C"
          value={form.temperature}
          onChange={(v) => set({ temperature: v })}
          step={0.1}
          error={errors.temperature}
          hint="of the pair (measurement)"
        />
        {salinityLocked !== null ? (
          <div className="field">
            <span className="field__label">Salinity</span>
            <span className="tx-locked">{formatNumber(salinityLocked, { sig: 6 })}</span>
            <span className="field__hint">prescribed S at t = 0</span>
          </div>
        ) : (
          <NumberField label="Salinity" value={form.salinity} onChange={(v) => set({ salinity: v })} step={0.1} error={errors.salinity} />
        )}
      </div>

      <label className="check">
        <input type="checkbox" checked={form.equilibrate} onChange={(e) => set({ equilibrate: e.target.checked })} />
        <span>Start at air equilibrium (keep TA, set DIC) — {equilibrateHint}</span>
      </label>

      <div className="inputs__grid">
        <label className="field">
          <span className="field__label">Dissolved O₂</span>
          <select className="select" value={form.oxygenMode} onChange={(e) => set({ oxygenMode: e.target.value as WaterForm['oxygenMode'] })}>
            <option value="saturation">Saturation (Garcia &amp; Gordon 1992)</option>
            <option value="value">Value</option>
          </select>
        </label>
        {form.oxygenMode === 'value' ? (
          <NumberField label="O₂" unit="µmol/kg" value={form.oxygen} onChange={(v) => set({ oxygen: v })} step={1} error={errors.oxygen} />
        ) : null}
      </div>

      <details className="group tx-nutrients">
        <summary>
          Nutrients and sulfide
          <span className="group__meta">
            NO₃ {form.nitrate}, NH₄ {form.ammonium}, PO₄ {form.phosphate}, Si {form.silicate}, H₂S {form.sulfide} µmol/kg
          </span>
        </summary>
        <div className="group__body inputs__grid">
          <NumberField label="Nitrate" unit="µmol/kg" value={form.nitrate} onChange={(v) => set({ nitrate: v })} error={errors.nitrate} />
          <NumberField label="Ammonium" unit="µmol/kg" value={form.ammonium} onChange={(v) => set({ ammonium: v })} error={errors.ammonium} />
          <NumberField label="Phosphate" unit="µmol/kg" value={form.phosphate} onChange={(v) => set({ phosphate: v })} error={errors.phosphate} />
          <NumberField label="Silicate" unit="µmol/kg" value={form.silicate} onChange={(v) => set({ silicate: v })} error={errors.silicate} />
          <NumberField label="Sulfide" unit="µmol/kg" value={form.sulfide} onChange={(v) => set({ sulfide: v })} error={errors.sulfide} className="inputs__wide" />
        </div>
      </details>

      {parsed?.error ? (
        <p className="field__error" role="alert">
          {parsed.error}
        </p>
      ) : parsed?.info ? (
        <p className="tx-derived">
          At the box start ({formatNumber(parsed.info.temperature, { sig: 4 })} °C, S {formatNumber(parsed.info.salinity, { sig: 4 })}): TA{' '}
          {formatNumber(parsed.info.alkalinity, { decimals: 1 })}, DIC {formatNumber(parsed.info.dic, { decimals: 1 })} µmol/kg, pH{' '}
          {formatNumber(parsed.info.pH, { decimals: 3 })}, pCO₂ {formatNumber(parsed.info.pCO2, { sig: 4 })} µatm, O₂{' '}
          {formatNumber(parsed.info.oxygen, { sig: 4 })} µmol/kg
          {form.equilibrate ? ` (DIC from the pair: ${formatNumber(parsed.info.dicFromPair, { decimals: 1 })})` : ''}.
        </p>
      ) : null}
    </div>
  );
}
