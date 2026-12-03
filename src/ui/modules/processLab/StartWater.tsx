/**
 * Starting water (preset or any engine input pair, T, S, nutrients, O₂, optional air equilibrium) and the lab
 * atmosphere. Each preset shows its source and its MISSING inputs; suggested constants and air pCO₂ can be applied
 * explicitly (never silently).
 */
import { useId } from 'react';
import type { EngineOptions, ParamType } from '../../../engine';
import { CONSTANT_PRESETS } from '../../../engine/presets';
import { NumberField, Segmented } from '../../components';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { CUSTOM_PRESET_ID, findWaterPreset, WATER_PRESETS } from './logic/presets';
import { sameConstants } from './logic/scenario';
import {
  CALCIUM_ASSUMED_BELOW_S,
  CALCIUM_ASSUMED_TEXT,
  formFromPreset,
  formMatchesPreset,
  NUTRIENT_KEYS,
  NUTRIENT_LABEL,
  PAIR_LABEL,
  PAIR_TYPES,
  pairAllowed,
  type AtmosphereForm,
  type AtmosphereMode,
  type Parsed,
  type ResolvedAtmosphere,
  type WaterBuildResult,
  type WaterForm,
} from './logic/water';
import { Flag, f1, f2, PresetSource } from './parts';
import type { StepChem } from './logic/lab';
import { oxygenSaturation, salinityDerivedTotals } from '../../../processes';

interface Props {
  form: WaterForm;
  setForm: (update: (f: WaterForm) => WaterForm) => void;
  atmForm: AtmosphereForm;
  setAtmForm: (update: (a: AtmosphereForm) => AtmosphereForm) => void;
  built: WaterBuildResult;
  atmosphere: Parsed<ResolvedAtmosphere>;
  options: EngineOptions;
  applyConstants: (presetId: string) => void;
  openSettings: () => void;
  startChem: StepChem | null;
  stepCount: number;
}

const UNIT: Record<ParamType, string> = { alkalinity: 'µmol/kg', dic: 'µmol/kg', pH: '', pCO2: 'µatm', fCO2: 'µatm' };

export function StartWater({
  form,
  setForm,
  atmForm,
  setAtmForm,
  built,
  atmosphere,
  options,
  applyConstants,
  openSettings,
  startChem,
  stepCount,
}: Props) {
  const id = useId().replace(/[^\w-]/g, '');
  const preset = form.presetId === CUSTOM_PRESET_ID ? undefined : findWaterPreset(form.presetId);
  const matches = formMatchesPreset(form);
  const errors = built.errors;
  const set = (patch: Partial<WaterForm>) => setForm((f) => ({ ...f, ...patch }));
  const scale = PH_SCALE_LABEL[options.pHScale];

  const onPreset = (pid: string) => {
    if (pid === CUSTOM_PRESET_ID) {
      setForm((f) => ({ ...f, presetId: CUSTOM_PRESET_ID }));
      return;
    }
    const p = findWaterPreset(pid);
    if (p) setForm((f) => formFromPreset(p, f.atEquilibrium));
  };

  const onPair = (slot: 0 | 1, t: ParamType) => {
    setForm((f) => {
      const pair: [ParamType, ParamType] = slot === 0 ? [t, f.pair[1]] : [f.pair[0], t];
      if (!pairAllowed(pair[0], pair[1])) return f;
      return { ...f, pair };
    });
  };

  const suggested = preset?.suggestedConstants ? CONSTANT_PRESETS.find((c) => c.id === preset.suggestedConstants!.presetId) : undefined;
  const constantsInUse = suggested ? sameConstants(suggested.options, options) : false;
  const sat =
    Number.isFinite(built.temperature) && Number.isFinite(built.salinity) && built.salinity >= 0
      ? (() => {
          try {
            return oxygenSaturation(built.temperature, built.salinity, atmosphere.ok ? atmosphere.value.atmosphere.pressureAtm : 1);
          } catch {
            return Number.NaN;
          }
        })()
      : Number.NaN;
  const before = built.result?.ok ? built.result.value.dicBeforeEquilibration : undefined;
  const water = built.result?.ok ? built.result.value.water : null;
  const salinityCa = (() => {
    if (!water) return Number.NaN;
    try {
      return salinityDerivedTotals(water, options).calcium;
    } catch {
      return Number.NaN;
    }
  })();

  return (
    <details className="pl-panel pl-startpanel" open>
      <summary className="pl-startpanel__summary">
        <h3 id={`${id}-h`} className="pl-panel__title">
          Starting water
        </h3>
        <span className="pl-startpanel__what">
          {preset ? (matches ? preset.label : `${preset.label} (edited)`) : 'Custom water'}
          {form.atEquilibrium ? ', at air equilibrium' : ''}
        </span>
      </summary>
      <div className="pl-startpanel__body">
        {stepCount > 0 ? (
          <p className="field__hint">Changing the starting water replays the {stepCount} step{stepCount === 1 ? '' : 's'} in the ledger.</p>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor={`${id}-preset`}>
            Preset
          </label>
          <select id={`${id}-preset`} className="select" value={form.presetId} onChange={(e) => onPreset(e.target.value)}>
            {WATER_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <option value={CUSTOM_PRESET_ID}>Custom (any input pair)</option>
          </select>
          {preset ? <span className="field__hint">{preset.description}</span> : null}
        </div>

        {preset ? (
          <>
            {!matches ? (
              <ul className="pl-flags">
                <Flag kind="note">
                  Values edited: this is no longer the published {preset.label}.{' '}
                  <button type="button" className="linklike-small" onClick={() => onPreset(preset.id)}>
                    Restore the preset values
                  </button>
                </Flag>
              </ul>
            ) : null}
            <PresetSource preset={preset} />
            {suggested ? (
              <div className="pl-suggest">
                <span>
                  Constants that reproduce this source: <strong>{suggested.label}</strong>
                  {constantsInUse ? ' (in use)' : ''}.
                </span>
                {!constantsInUse ? (
                  <button type="button" className="btn btn--small" onClick={() => applyConstants(suggested.id)} title={preset.suggestedConstants!.why}>
                    Use these constants
                  </button>
                ) : null}
                <span className="field__hint">{preset.suggestedConstants!.why} Changing constants affects every tab.</span>
              </div>
            ) : null}
            {preset.suggestedAtmosphere ? (
              <div className="pl-suggest">
                <span>
                  Air pCO₂ for this source: <strong>{preset.suggestedAtmosphere.pCO2} µatm</strong>
                  {atmForm.mode === 'pco2' && Number(atmForm.pCO2) === preset.suggestedAtmosphere.pCO2 ? ' (in use)' : ''}.
                </span>
                {!(atmForm.mode === 'pco2' && Number(atmForm.pCO2) === preset.suggestedAtmosphere.pCO2) ? (
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => setAtmForm((a) => ({ ...a, mode: 'pco2', pCO2: String(preset.suggestedAtmosphere!.pCO2) }))}
                  >
                    Use for this lab
                  </button>
                ) : null}
                <span className="field__hint">{preset.suggestedAtmosphere.why}</span>
              </div>
            ) : null}
          </>
        ) : null}

        <fieldset className="pl-fieldset">
          <legend className="pl-legend">Carbonate system</legend>
          <div className="inputs__grid">
            {([0, 1] as const).map((slot) => (
              <div className="field" key={slot}>
                <label className="field__label" htmlFor={`${id}-pair${slot}`}>
                  {slot === 0 ? 'First known' : 'Second known'}
                </label>
                <select id={`${id}-pair${slot}`} className="select" value={form.pair[slot]} onChange={(e) => onPair(slot, e.target.value as ParamType)}>
                  {PAIR_TYPES.map((t) => (
                    <option key={t} value={t} disabled={!pairAllowed(slot === 0 ? t : form.pair[0], slot === 0 ? form.pair[1] : t)}>
                      {PAIR_LABEL[t]}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {form.pair.map((t) => (
              <NumberField
                key={t}
                label={t === 'pH' ? `pH (${scale})` : PAIR_LABEL[t]}
                unit={UNIT[t] || undefined}
                value={form.values[t]}
                onChange={(v) => setForm((f) => ({ ...f, values: { ...f.values, [t]: v } }))}
                step={t === 'pH' ? 0.01 : 1}
                error={errors[t]}
              />
            ))}
            <NumberField label="Temperature" unit="°C" value={form.temperature} onChange={(v) => set({ temperature: v })} step={0.1} error={errors.temperature} />
            <NumberField label="Salinity" unit="PSS-78" value={form.salinity} onChange={(v) => set({ salinity: v })} step={0.1} error={errors.salinity} />
          </div>
          <label className="check">
            <input type="checkbox" checked={form.atEquilibrium} onChange={(e) => set({ atEquilibrium: e.target.checked })} />
            <span>Start at air equilibrium (keep TA, take DIC from the lab atmosphere)</span>
          </label>
          {form.atEquilibrium && water && before != null ? (
            <p className="field__hint">
              DIC {f2(before)} → {f2(water.dic)} µmol/kg at TA {f2(water.alkalinity)} µmol/kg.
            </p>
          ) : null}
          <p className="field__hint">Surface water (0 dbar). Pairs other than TA + DIC are solved with the engine at this T, S and nutrients.</p>
          {(form.calcium ?? '').trim() === '' && Number.isFinite(built.salinity) && built.salinity < CALCIUM_ASSUMED_BELOW_S ? (
            <ul className="pl-flags">
              <Flag kind="assumed">{CALCIUM_ASSUMED_TEXT} (Total Ca is under Nutrients, calcium and oxygen.)</Flag>
            </ul>
          ) : null}
        </fieldset>

        <details className="pl-details">
          <summary>Nutrients, calcium and oxygen</summary>
          <div className="inputs__grid">
            {NUTRIENT_KEYS.map((k) => (
              <NumberField
                key={k}
                label={NUTRIENT_LABEL[k]}
                unit="µmol/kg"
                value={form[k]}
                onChange={(v) => set({ [k]: v } as Partial<WaterForm>)}
                step={0.1}
                error={errors[k]}
              />
            ))}
            <NumberField
              label="Total calcium (optional)"
              unit="µmol/kg"
              value={form.calcium ?? ''}
              onChange={(v) => set({ calcium: v })}
              step={10}
              placeholder="∝ S"
              error={errors.calcium}
              hint={
                built.result?.ok && built.result.value.calciumFromSalinity
                  ? `Blank = proportional to salinity (Riley & Tongudai 1967): ${f1(salinityCa)} µmol/kg here.`
                  : 'Changes Ω and how much CaCO₃ can form; TA and DIC are unchanged.'
              }
            />
            <div className="field">
              <label className="field__label" htmlFor={`${id}-o2`}>
                Oxygen
              </label>
              <select id={`${id}-o2`} className="select" value={form.oxygenMode} onChange={(e) => set({ oxygenMode: e.target.value as WaterForm['oxygenMode'] })}>
                <option value="saturation">Air saturation (computed)</option>
                <option value="value">Value</option>
              </select>
            </div>
            {form.oxygenMode === 'value' ? (
              <NumberField label="O₂" unit="µmol/kg" value={form.oxygen} onChange={(v) => set({ oxygen: v })} step={1} error={errors.oxygen} className="inputs__wide" />
            ) : (
              <p className="field__hint inputs__wide">
                Saturation at this T and S: {f1(sat)} µmol/kg (Garcia &amp; Gordon 1992, via the processes module). An assumption when the
                source gives no O₂.
              </p>
            )}
          </div>
          <p className="field__hint">
            NH₄⁺, PO₄, Si and H₂S enter the alkalinity and speciation; NO₃⁻ and O₂ only limit processes that consume them; total Ca sets Ω
            and limits calcification.
          </p>
        </details>

        <fieldset className="pl-fieldset">
          <legend className="pl-legend">Atmosphere for this lab</legend>
          <Segmented<AtmosphereMode>
            ariaLabel="Atmosphere source"
            value={atmForm.mode}
            onChange={(mode) => setAtmForm((a) => ({ ...a, mode }))}
            options={[
              { value: 'settings', label: 'Settings', title: 'Use the atmosphere set in Constants (all tabs)' },
              { value: 'xco2', label: 'xCO₂', title: 'Dry-air mole fraction and barometric pressure, this tab only' },
              { value: 'pco2', label: 'Air pCO₂', title: 'Air pCO₂ at the starting water, this tab only' },
            ]}
          />
          {atmForm.mode === 'xco2' ? (
            <div className="inputs__grid">
              <NumberField label="xCO₂ (dry air)" unit="ppm" value={atmForm.xCO2} onChange={(v) => setAtmForm((a) => ({ ...a, xCO2: v }))} step={1} />
              <NumberField label="Pressure" unit="atm" value={atmForm.pressureAtm} onChange={(v) => setAtmForm((a) => ({ ...a, pressureAtm: v }))} step={0.01} />
            </div>
          ) : atmForm.mode === 'pco2' ? (
            <NumberField
              label="Air pCO₂ (moist air, 1 atm)"
              unit="µatm"
              value={atmForm.pCO2}
              onChange={(v) => setAtmForm((a) => ({ ...a, pCO2: v }))}
              step={1}
              hint="Converted to xCO₂ at the starting water’s T and S; the xCO₂ is then held fixed."
            />
          ) : (
            <button type="button" className="btn btn--small pl-self-start" onClick={openSettings}>
              Change in Constants
            </button>
          )}
          {atmosphere.ok ? <p className="field__hint">{atmosphere.value.description}</p> : <p className="field__error">{atmosphere.error}</p>}
        </fieldset>

        {built.result && !built.result.ok ? <p className="field__error" role="alert">{built.result.error}</p> : null}
        {water && startChem ? (
          <p className="pl-startline">
            TA {f1(water.alkalinity)}, DIC {f1(water.dic)} µmol/kg · pH {startChem.pH.toFixed(3)} ({scale}) · pCO₂ {f1(startChem.pCO2)} µatm
          </p>
        ) : null}
      </div>
    </details>
  );
}
