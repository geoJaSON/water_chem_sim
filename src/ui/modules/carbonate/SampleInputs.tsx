import type { ParamType, PHScale } from '../../../engine';
import { NumberField } from '../../components';
import { formatNumber } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { PARAM_INFO, paramUnit, type FieldKey, type SampleForm } from './model';
import { PairPicker } from './PairPicker';

interface Props {
  form: SampleForm;
  update: (patch: Partial<SampleForm>) => void;
  setValue: (type: ParamType, value: string) => void;
  onPairChange: (pair: [ParamType, ParamType], added: ParamType | null) => void;
  errors: Partial<Record<FieldKey, string>>;
  scale: PHScale;
  /** Ca from salinity (engine), shown as the default when not overridden */
  salinityCalcium: number | null;
}

export function SampleInputs({ form, update, setValue, onPairChange, errors, scale, salinityCalcium }: Props) {
  const idp = 'cs';
  return (
    <form className="inputs" onSubmit={(e) => e.preventDefault()} aria-label="Sample inputs">
      <fieldset className="inputs__section">
        <legend className="inputs__legend" id={`${idp}-pair-label`}>
          Known pair
        </legend>
        <PairPicker pair={form.pair} onChange={onPairChange} idPrefix={idp} />
        <div className="inputs__grid">
          {form.pair.map((t) => (
            <NumberField
              key={t}
              label={t === 'pH' ? `pH (${PH_SCALE_LABEL[scale]})` : PARAM_INFO[t].long}
              unit={t === 'pH' ? undefined : paramUnit(t, scale)}
              value={form.values[t]}
              onChange={(v) => setValue(t, v)}
              step={PARAM_INFO[t].step}
              error={errors[t]}
              hint={t === 'pH' ? 'The pH scale is set in Constants.' : undefined}
            />
          ))}
        </div>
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
        <legend className="inputs__legend">Output conditions</legend>
        <label className="check">
          <input type="checkbox" checked={form.outputEnabled} onChange={(e) => update({ outputEnabled: e.target.checked })} />
          <span>Also solve at other temperature and pressure (TA, DIC, salinity and totals conserved)</span>
        </label>
        {form.outputEnabled ? (
          <div className="inputs__grid">
            <NumberField
              label="Output temperature"
              unit="°C"
              value={form.outputTemperature}
              onChange={(v) => update({ outputTemperature: v })}
              step={0.1}
              error={errors.outputTemperature}
            />
            <NumberField
              label="Output pressure"
              unit="dbar"
              value={form.outputPressure}
              onChange={(v) => update({ outputPressure: v })}
              step={1}
              error={errors.outputPressure}
            />
          </div>
        ) : null}
      </fieldset>
    </form>
  );
}
