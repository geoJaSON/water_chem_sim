import { useId, useMemo, type ReactNode } from 'react';
import { NumberField } from '../../components';
import { describeSeries, FORCING_KIND_LABEL, type ForcingErrors, type ForcingForm, type ForcingKind } from './forcingForm';

/** Editor for a time-dependent forcing (constant, pulse, diel, seasonal or a time series). */
export function ForcingEditor({
  label,
  form,
  onChange,
  kinds,
  unit,
  errors,
  hint,
  allowClip = false,
}: {
  label: ReactNode;
  form: ForcingForm;
  onChange: (f: ForcingForm) => void;
  kinds: readonly ForcingKind[];
  unit?: string;
  errors: ForcingErrors;
  hint?: ReactNode;
  /** offer "clip at ≥ 0" for cycles and series */
  allowClip?: boolean;
}) {
  const id = `fe-${useId().replace(/[^\w-]/g, '')}`;
  const set = (patch: Partial<ForcingForm>) => onChange({ ...form, ...patch });
  const kind = kinds.includes(form.kind) ? form.kind : kinds[0];
  // a series can be long (up to MAX_SERIES_CHARS): parse it for the echo only when it changes
  const seriesEcho = useMemo(() => (kind === 'series' ? describeSeries(form.series, unit) : null), [kind, form.series, unit]);
  return (
    <div className="tx-forcing" role="group" aria-labelledby={`${id}-label`}>
      <div className="tx-forcing__head">
        <span id={`${id}-label`} className="field__label">
          {label}
        </span>
        {kinds.length > 1 ? (
          <select
            className="select select--small tx-forcing__kind"
            aria-label="Form of the forcing"
            value={kind}
            onChange={(e) => set({ kind: e.target.value as ForcingKind })}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {FORCING_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      {kind === 'constant' ? (
        <NumberField label="Value" unit={unit} value={form.value} onChange={(v) => set({ value: v })} error={errors.value} step={0.1} />
      ) : null}
      {kind === 'pulse' ? (
        <div className="inputs__grid">
          <NumberField label="Value during pulse" unit={unit} value={form.value} onChange={(v) => set({ value: v })} error={errors.value} className="inputs__wide" />
          <NumberField label="Start" unit="day" value={form.start} onChange={(v) => set({ start: v })} error={errors.start} step={0.1} />
          <NumberField label="Duration" unit="d" value={form.duration} onChange={(v) => set({ duration: v })} error={errors.duration} step={0.1} />
          <NumberField label="Repeat every" unit="d" value={form.every} onChange={(v) => set({ every: v })} error={errors.every} placeholder="once" />
          <NumberField label="Number of pulses" value={form.count} onChange={(v) => set({ count: v })} error={errors.count} placeholder="unlimited" />
          <NumberField
            label="Value outside pulses"
            unit={unit}
            value={form.base}
            onChange={(v) => set({ base: v })}
            error={errors.base}
            className="inputs__wide"
          />
        </div>
      ) : null}
      {kind === 'diel' || kind === 'seasonal' ? (
        <div className="inputs__grid">
          <NumberField label="Mean" unit={unit} value={form.mean} onChange={(v) => set({ mean: v })} error={errors.mean} step={0.1} />
          <NumberField label="Amplitude" unit={unit} value={form.amplitude} onChange={(v) => set({ amplitude: v })} error={errors.amplitude} step={0.1} hint="half the range" />
          {kind === 'diel' ? (
            <NumberField
              label="Maximum at"
              unit="h"
              value={form.peakHour}
              onChange={(v) => set({ peakHour: v })}
              error={errors.peakHour}
              step={1}
              hint="t = 0 is midnight"
            />
          ) : (
            <>
              <NumberField label="Maximum on day" value={form.peakDay} onChange={(v) => set({ peakDay: v })} error={errors.peakDay} step={1} />
              <NumberField label="Period" unit="d" value={form.period} onChange={(v) => set({ period: v })} error={errors.period} placeholder="365.25" />
            </>
          )}
        </div>
      ) : null}
      {kind === 'series' ? (
        <div className="tx-forcing__series">
          <label className="field__label" htmlFor={`${id}-series`}>
            Time (d) and value{unit ? ` (${unit})` : ''}, one pair per line
          </label>
          <textarea
            id={`${id}-series`}
            className="textarea tx-forcing__text"
            value={form.series}
            spellCheck={false}
            aria-invalid={errors.series ? true : undefined}
            onChange={(e) => set({ series: e.target.value })}
          />
          {errors.series ? (
            <span className="field__error" role="alert">
              {errors.series}
            </span>
          ) : (
            <span className="field__hint">{seriesEcho ?? ''}</span>
          )}
          <div className="inputs__grid">
            <label className="field">
              <span className="field__label">Between points</span>
              <select className="select" value={form.interpolation} onChange={(e) => set({ interpolation: e.target.value as ForcingForm['interpolation'] })}>
                <option value="linear">Linear</option>
                <option value="step">Step (hold)</option>
              </select>
            </label>
            <label className="field">
              <span className="field__label">Outside the series</span>
              <select className="select" value={form.outside} onChange={(e) => set({ outside: e.target.value as ForcingForm['outside'] })}>
                <option value="hold">Hold end values</option>
                <option value="periodic">Repeat (periodic)</option>
              </select>
            </label>
            {form.outside === 'periodic' ? (
              <NumberField label="Period" unit="d" value={form.seriesPeriod} onChange={(v) => set({ seriesPeriod: v })} error={errors.seriesPeriod} className="inputs__wide" />
            ) : null}
          </div>
        </div>
      ) : null}
      {allowClip && (kind === 'diel' || kind === 'seasonal' || kind === 'series') ? (
        <label className="check">
          <input type="checkbox" checked={form.clipZero} onChange={(e) => set({ clipZero: e.target.checked })} />
          <span>Clip at ≥ 0 (e.g. light-driven production that does not reverse at night)</span>
        </label>
      ) : null}
      {errors.kind ? (
        <span className="field__error" role="alert">
          {errors.kind}
        </span>
      ) : null}
      {hint ? <span className="field__hint">{hint}</span> : null}
    </div>
  );
}
