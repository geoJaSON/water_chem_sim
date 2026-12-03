import { useEffect, useRef } from 'react';
import type { CarbonateState, ParamType, PHScale } from '../../../engine';
import { NumberField, parseInputNumber } from '../../components';
import { formatNumber, plural } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { PARAM_INFO, paramUnit, type FieldKey, type SampleForm } from './model';
import { PairPicker } from './PairPicker';

interface Props {
  form: SampleForm;
  update: (patch: Partial<SampleForm>) => void;
  setValue: (type: ParamType, value: string) => void;
  onPairChange: (pair: [ParamType, ParamType], added: ParamType) => void;
  prefilled: ParamType | null;
  errors: Partial<Record<FieldKey, string>>;
  scale: PHScale;
  /** Ca from salinity (engine), shown as the default when not overridden */
  salinityCalcium: number | null;
  liveSample: Pick<CarbonateState, 'pH' | 'pCO2'> | null;
}

export function SampleInputs({ form, update, setValue, onPairChange, prefilled, errors, scale, salinityCalcium, liveSample }: Props) {
  return (
    <form className="inputs" onSubmit={(e) => e.preventDefault()} aria-label="Sample inputs">
      <fieldset className="inputs__section">
        <legend className="inputs__legend">Known measurements</legend>
        <PairPicker pair={form.pair} onChange={onPairChange}>
          {(t) => (
            <NumberField
              label={t === 'pH' ? `pH (${PH_SCALE_LABEL[scale]})` : PARAM_INFO[t].long}
              unit={t === 'pH' ? undefined : paramUnit(t, scale)}
              value={form.values[t]}
              onChange={(v) => setValue(t, v)}
              step={PARAM_INFO[t].step}
              error={errors[t]}
              hint={
                prefilled === t ? (
                  <span role="status">Filled from the previous result.</span>
                ) : t === 'pH' ? 'The pH scale is set in Constants.' : undefined
              }
            />
          )}
        </PairPicker>
      </fieldset>

      <fieldset className="inputs__section">
        <legend className="inputs__legend">Conditions</legend>
        <div className="inputs__grid">
          <NumberField label="Temperature" unit="°C" value={form.temperature} onChange={(v) => update({ temperature: v })} step={0.1} error={errors.temperature} />
          <NumberField label="Salinity" unit="PSS-78" value={form.salinity} onChange={(v) => update({ salinity: v })} step={0.1} error={errors.salinity} />
          <NumberField
            label="Pressure"
            unit="dbar"
            value={form.pressure}
            onChange={(v) => update({ pressure: v })}
            step={1}
            error={errors.pressure}
            hint="Hydrostatic: 0 at the surface."
            className="inputs__wide"
          />
        </div>
      </fieldset>

      <section className="inputs__live" aria-label="Live sample results">
        <h3 className="inputs__legend">At sample conditions</h3>
        <dl>
          <div>
            <dt>pH, {PH_SCALE_LABEL[scale]}</dt>
            <dd>{formatNumber(liveSample?.pH, { decimals: 4 })}</dd>
          </div>
          <div>
            <dt>pCO₂ (µatm)</dt>
            <dd>{formatNumber(liveSample?.pCO2, { decimals: 1 })}</dd>
          </div>
        </dl>
      </section>

      <OptionalInputs form={form} update={update} errors={errors} salinityCalcium={salinityCalcium} />
    </form>
  );
}

const nutrientKeys = ['phosphate', 'silicate', 'ammonia', 'sulfide'] as const;
const optionalKeys = [...nutrientKeys, 'calcium', 'outputTemperature', 'outputPressure'] as const;

function OptionalInputs({ form, update, errors, salinityCalcium }: Pick<Props, 'form' | 'update' | 'errors' | 'salinityCalcium'>) {
  const details = useRef<HTMLDetailsElement>(null);
  const errorCount = optionalKeys.filter((key) => errors[key]).length;
  const nutrientsSet = nutrientKeys.filter((key) => parseInputNumber(form[key]) > 0).length;
  const summary: string[] = [];
  if (nutrientsSet) summary.push(`${plural(nutrientsSet, 'nutrient value')} set`);
  if (form.calciumOverride) summary.push('calcium override');
  if (form.outputEnabled) summary.push('comparison conditions on');

  useEffect(() => {
    if (errorCount && details.current) details.current.open = true;
  }, [errorCount]);

  return (
    <details className="inputs__optional" ref={details}>
      <summary>
        Optional inputs
        <span className="field__hint">{summary.length ? summary.join(' · ') : 'Nutrients, calcium and comparison conditions'}</span>
        {errorCount > 0 && <span className="field__error">{plural(errorCount, 'input to check', 'inputs to check')}</span>}
      </summary>
      <fieldset className="inputs__section">
        <legend className="inputs__legend">Nutrients and other acid–base systems</legend>
        <div className="inputs__grid">
          <NumberField label="Phosphate" unit="µmol/kg" value={form.phosphate} onChange={(v) => update({ phosphate: v })} step={0.1} error={errors.phosphate} />
          <NumberField label="Silicate" unit="µmol/kg" value={form.silicate} onChange={(v) => update({ silicate: v })} step={1} error={errors.silicate} />
          <NumberField label="Ammonia" unit="µmol/kg" value={form.ammonia} onChange={(v) => update({ ammonia: v })} step={0.1} error={errors.ammonia} />
          <NumberField label="Sulfide" unit="µmol/kg" value={form.sulfide} onChange={(v) => update({ sulfide: v })} step={0.1} error={errors.sulfide} />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={form.calciumOverride}
            onChange={(e) =>
              update({
                calciumOverride: e.target.checked,
                calcium:
                  e.target.checked && form.calcium.trim() === '' && salinityCalcium != null
                    ? String(Number(salinityCalcium.toPrecision(6)))
                    : form.calcium,
              })
            }
          />
          <span>Override calcium (default from salinity, Riley &amp; Tongudai 1967)</span>
        </label>
        {form.calciumOverride ? (
          <NumberField
            label="Total calcium"
            unit="µmol/kg"
            value={form.calcium}
            onChange={(v) => update({ calcium: v })}
            step={10}
            error={errors.calcium}
            hint={salinityCalcium != null ? `From salinity: ${formatNumber(salinityCalcium, { decimals: 1 })} µmol/kg` : undefined}
          />
        ) : salinityCalcium != null ? (
          <p className="field__hint">Calcium from salinity: {formatNumber(salinityCalcium, { decimals: 1 })} µmol/kg.</p>
        ) : null}
      </fieldset>

      <fieldset className="inputs__section">
        <legend className="inputs__legend">Comparison conditions</legend>
        <label className="check">
          <input type="checkbox" checked={form.outputEnabled} onChange={(e) => update({ outputEnabled: e.target.checked })} />
          <span>Compare at a different temperature or pressure (TA, DIC, salinity and totals conserved)</span>
        </label>
        {form.outputEnabled ? (
          <div className="inputs__grid">
            <NumberField
              label="Comparison temperature"
              unit="°C"
              value={form.outputTemperature}
              onChange={(v) => update({ outputTemperature: v })}
              step={0.1}
              error={errors.outputTemperature}
            />
            <NumberField
              label="Comparison pressure"
              unit="dbar"
              value={form.outputPressure}
              onChange={(v) => update({ outputPressure: v })}
              step={1}
              error={errors.outputPressure}
            />
          </div>
        ) : null}
      </fieldset>
    </details>
  );
}
