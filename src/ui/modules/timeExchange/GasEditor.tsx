import { NumberField } from '../../components';
import { formatNumber } from '../../lib/format';
import { GAS_TRANSFER_METHODS, type GasTransferMethod, type GasTransferResult } from '../../../processes';
import { GAS_METHODS, type FieldErrors, type GasForm } from './model';

/** Gas-transfer parameterisation: every option of src/processes/airsea.ts with its formula, scope and verification. */
export function GasEditor({
  form,
  onChange,
  errors,
  prefix,
  atStart,
  depthLabel,
}: {
  form: GasForm;
  onChange: (g: GasForm) => void;
  errors: FieldErrors;
  /** error-key prefix, e.g. "gas" */
  prefix: string;
  /** k evaluated at the starting conditions, or an error message */
  atStart: { wind: number; temperature: number; salinity: number; result: GasTransferResult } | string | null;
  depthLabel: string;
}) {
  const set = (patch: Partial<GasForm>) => onChange({ ...form, ...patch });
  const info = GAS_TRANSFER_METHODS[form.method];
  const err = (k: string) => errors[`${prefix}.${k}`];
  return (
    <div className="tx-gas">
      <label className="field">
        <span className="field__label">Gas-transfer parameterisation</span>
        <select className="select" value={form.method} onChange={(e) => set({ method: e.target.value as GasTransferMethod })}>
          {GAS_METHODS.map((m) => (
            <option key={m} value={m}>
              {GAS_TRANSFER_METHODS[m].label}
            </option>
          ))}
        </select>
      </label>
      <dl className="tx-gas__info">
        <dt>Formula</dt>
        <dd>
          {info.formula} <span className="muted">(Sc normalised to {info.referenceSc}, n = {info.defaultExponent} by default)</span>
        </dd>
        <dt>Derived for</dt>
        <dd>{info.environment}</dd>
        <dt>Verification</dt>
        <dd className="tx-gas__verify">{info.verification}</dd>
        <dt>Reference</dt>
        <dd className="tx-gas__ref">{info.reference}</dd>
      </dl>
      <div className="inputs__grid">
        <NumberField
          label="Schmidt exponent n"
          value={form.schmidtExponent}
          onChange={(v) => set({ schmidtExponent: v })}
          placeholder={String(info.defaultExponent)}
          error={err('schmidtExponent')}
          hint="blank = the method's default"
        />
        {form.method === 'fixed' ? (
          <NumberField label="k₆₀₀" unit="cm/h" value={form.k600} onChange={(v) => set({ k600: v })} error={err('k600')} step={0.1} />
        ) : null}
        {form.method === 'borges2004' ? (
          <>
            <NumberField
              label="Current speed"
              unit="cm/s"
              value={form.currentSpeed}
              onChange={(v) => set({ currentSpeed: v })}
              error={err('currentSpeed')}
              step={1}
              hint="blank = 0 (wind only)"
            />
            <label className="field">
              <span className="field__label">Depth in the current term</span>
              <select className="select" value={form.depthMode} onChange={(e) => set({ depthMode: e.target.value as GasForm['depthMode'] })}>
                <option value="box">{depthLabel}</option>
                <option value="custom">Custom</option>
              </select>
            </label>
            {form.depthMode === 'custom' ? (
              <NumberField label="Depth for k" unit="m" value={form.depth} onChange={(v) => set({ depth: v })} error={err('depth')} step={0.1} />
            ) : null}
          </>
        ) : null}
      </div>
      {typeof atStart === 'string' ? (
        <p className="field__error" role="alert">
          {atStart}
        </p>
      ) : atStart ? (
        <p className="tx-derived">
          At t = 0 (U₁₀ {formatNumber(atStart.wind, { sig: 4 })} m/s, {formatNumber(atStart.temperature, { sig: 4 })} °C, S{' '}
          {formatNumber(atStart.salinity, { sig: 4 })}): k = {formatNumber(atStart.result.kCmPerHour, { sig: 4 })} cm/h (
          {formatNumber(atStart.result.kMPerDay, { sig: 4 })} m/d) at Sc = {formatNumber(atStart.result.schmidt, { sig: 4 })}; k at Sc{' '}
          {atStart.result.referenceSc} = {formatNumber(atStart.result.kRef, { sig: 4 })} cm/h.
        </p>
      ) : null}
    </div>
  );
}
