import { useMemo, type ReactNode } from 'react';
import type { EngineOptions } from '../../../engine';
import { evaluate } from '../../../models/forcing';
import { gasTransferVelocity, type GasTransferResult } from '../../../processes';
import { Explain, NumberField } from '../../components';
import { describeError } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import type { AtmosphereSettings } from '../../settings';
import { ForcingEditor } from './ForcingEditor';
import { parseForcing, type ForcingErrors } from './forcingForm';
import { GasEditor } from './GasEditor';
import { TX_GLOSSARY } from './glossary';
import {
  parseGas,
  RECEIVING_BACKGROUNDS,
  SALINITY_KINDS,
  TEMPERATURE_KINDS,
  WIND_KINDS,
  type BuildResult,
  type FieldErrors,
  type GasForm,
  type ScenarioForm,
} from './model';
import { ProcessList } from './ProcessList';
import type { WaterField } from './waterForm';
import { WaterEditor } from './WaterEditor';

function sub(errors: FieldErrors, prefix: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(errors)) if (k.startsWith(`${prefix}.`)) out[k.slice(prefix.length + 1)] = v;
  return out;
}

function Section({ title, meta, children, open = true }: { title: ReactNode; meta?: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details className="tx-section" open={open}>
      <summary className="tx-section__summary">
        <span className="tx-section__title">{title}</span>
        {meta ? <span className="tx-section__meta">{meta}</span> : null}
      </summary>
      <div className="tx-section__body">{children}</div>
    </details>
  );
}

type KAt = { wind: number; temperature: number; salinity: number; result: GasTransferResult } | string | null;

/** k at the starting conditions for a gas form and wind, or an error message. */
function kAtStart(gas: GasForm, windAt0: number | null, start: BuildResult['start'], depth: number): KAt {
  if (windAt0 === null || !start) return null;
  const errs: FieldErrors = {};
  const o = parseGas(gas, 'g', errs);
  if (!o) return null;
  if (o.method === 'borges2004' && o.depth === undefined) o.depth = depth;
  try {
    return { wind: windAt0, temperature: start.temperature, salinity: start.salinity, result: gasTransferVelocity(windAt0, start.temperature, start.salinity, o) };
  } catch (e) {
    return describeError(e);
  }
}

export function ConfigPanel({
  form,
  update,
  built,
  options,
  settingsAtmosphere,
}: {
  form: ScenarioForm;
  update: (patch: Partial<ScenarioForm>) => void;
  built: BuildResult;
  options: EngineOptions;
  settingsAtmosphere: AtmosphereSettings;
}) {
  const e = built.errors;
  const scaleLabel = PH_SCALE_LABEL[options.pHScale];
  const depth = Number(form.depth);
  const windAt0 = useMemo(() => {
    const r = parseForcing(form.wind, { name: 'Wind speed', kinds: WIND_KINDS, min: 0 });
    return r.forcing === null ? null : Math.max(0, evaluate(r.forcing, 0, 0));
  }, [form.wind]);
  const kBox = useMemo(() => kAtStart(form.gas, windAt0, built.start, depth), [form.gas, windAt0, built.start, depth]);
  const rWind = Number(form.receiving.windSpeed);
  const kReceiving = useMemo(
    () =>
      kAtStart(
        form.receiving.gasMode === 'custom' ? form.receiving.gas : { ...form.gas, depthMode: 'box' },
        Number.isFinite(rWind) && rWind >= 0 ? rWind : null,
        built.start,
        Number(form.receiving.depth),
      ),
    [form.receiving, form.gas, rWind, built.start],
  );
  const salinityLocked = form.salinityMode === 'prescribed' && built.start ? built.start.salinity : null;
  const eqHint = built.start
    ? `with the air at the box start (${formatNumber(built.start.temperature, { sig: 4 })} °C)`
    : 'with the air at the box start';

  return (
    <form className="inputs tx-config" onSubmit={(ev) => ev.preventDefault()} aria-label="Scenario inputs">
      <Section
        title="Box and run"
        meta={`${form.depth} m · ${form.closed ? 'closed' : `τ_res ${form.residenceTime} d`} · ${form.duration} d`}
      >
        <label className="field">
          <span className="field__label">Scenario name</span>
          <input
            className="field__input tx-text"
            type="text"
            value={form.name}
            maxLength={200}
            placeholder="used in exported files"
            onChange={(ev) => update({ name: ev.target.value })}
          />
        </label>
        <div className="inputs__grid">
          <NumberField label="Depth" unit="m" value={form.depth} onChange={(v) => update({ depth: v })} error={e.depth} step={0.1} />
          <NumberField
            label="Area"
            unit="m²"
            value={form.area}
            onChange={(v) => update({ area: v })}
            error={e.area}
            hint="scales whole-box totals only"
          />
        </div>
        <label className="check">
          <input type="checkbox" checked={form.closed} onChange={(ev) => update({ closed: ev.target.checked })} />
          <span>Closed box (no flushing: τ_res = ∞)</span>
        </label>
        {!form.closed ? (
          <NumberField
            label={
              <>
                Residence time <Explain entry={TX_GLOSSARY.residence} />
              </>
            }
            ariaLabel="Residence time"
            unit="d"
            value={form.residenceTime}
            onChange={(v) => update({ residenceTime: v })}
            error={e.residenceTime}
            step={1}
          />
        ) : null}
        <div className="inputs__grid">
          <NumberField label="Duration" unit="d" value={form.duration} onChange={(v) => update({ duration: v })} error={e.duration} step={1} />
          <NumberField label="Output step" unit="d" value={form.outputStep} onChange={(v) => update({ outputStep: v })} error={e.outputStep} step={0.05} />
        </div>
      </Section>

      <Section title="Initial water">
        <WaterEditor
          form={form.initial}
          onChange={(initial) => update({ initial })}
          errors={sub(e, 'initial') as Partial<Record<WaterField, string>>}
          parsed={built.initial}
          salinityLocked={salinityLocked}
          pHScaleLabel={scaleLabel}
          equilibrateHint={eqHint}
        />
      </Section>

      {!form.closed ? (
        <Section title="Inflow water">
          <label className="field">
            <span className="field__label">Inflowing end-member</span>
            <select className="select" value={form.inflowMode} onChange={(ev) => update({ inflowMode: ev.target.value as ScenarioForm['inflowMode'] })}>
              <option value="initial">Same as the initial water</option>
              <option value="custom">Another water</option>
            </select>
          </label>
          {form.inflowMode === 'custom' ? (
            <WaterEditor
              form={form.inflow}
              onChange={(inflow) => update({ inflow })}
              errors={sub(e, 'inflow') as Partial<Record<WaterField, string>>}
              parsed={built.inflow}
              salinityLocked={null}
              pHScaleLabel={scaleLabel}
              equilibrateHint={eqHint}
            />
          ) : null}
          {form.salinityMode === 'prescribed' ? (
            <p className="field__hint">Salinity is prescribed, so the inflow salinity is not used (the model says so in its warnings).</p>
          ) : null}
        </Section>
      ) : null}

      <Section title="Atmosphere" meta={built.air ? `pCO₂ ${formatNumber(built.air.pCO2, { sig: 4 })} µatm at t = 0` : undefined}>
        <label className="field">
          <span className="field__label">Air CO₂</span>
          <select
            className="select"
            value={form.atmosphere.mode}
            onChange={(ev) => update({ atmosphere: { ...form.atmosphere, mode: ev.target.value as ScenarioForm['atmosphere']['mode'] } })}
          >
            <option value="settings">
              From settings ({formatNumber(settingsAtmosphere.xCO2, { sig: 6 })} ppm, {formatNumber(settingsAtmosphere.pressureAtm, { sig: 6 })} atm)
            </option>
            <option value="xCO2">Override: xCO₂ (dry air)</option>
            <option value="pCO2">Override: air pCO₂ at t = 0</option>
          </select>
        </label>
        {form.atmosphere.mode !== 'settings' ? (
          <div className="inputs__grid">
            {form.atmosphere.mode === 'xCO2' ? (
              <NumberField
                label="xCO₂"
                unit="ppm"
                value={form.atmosphere.xCO2}
                onChange={(v) => update({ atmosphere: { ...form.atmosphere, xCO2: v } })}
                error={e['atmosphere.xCO2']}
                step={1}
              />
            ) : (
              <NumberField
                label="pCO₂ of the air"
                unit="µatm"
                value={form.atmosphere.pCO2}
                onChange={(v) => update({ atmosphere: { ...form.atmosphere, pCO2: v } })}
                error={e['atmosphere.pCO2']}
                step={1}
              />
            )}
            <NumberField
              label="Pressure"
              unit="atm"
              value={form.atmosphere.pressureAtm}
              onChange={(v) => update({ atmosphere: { ...form.atmosphere, pressureAtm: v } })}
              error={e['atmosphere.pressureAtm']}
              step={0.01}
            />
          </div>
        ) : null}
        {built.air ? (
          <p className="tx-derived">
            xCO₂ {formatNumber(built.air.xCO2, { sig: 6 })} ppm at {formatNumber(built.air.pressureAtm, { sig: 4 })} atm → pCO₂{' '}
            {formatNumber(built.air.pCO2, { sig: 5 })} µatm in moist air at the box start (Weiss &amp; Price 1980 water vapour). xCO₂ is held
            constant during the run.
          </p>
        ) : null}
      </Section>

      <Section title="Wind and gas transfer" meta={typeof kBox === 'object' && kBox ? `k ${formatNumber(kBox.result.kCmPerHour, { sig: 3 })} cm/h at t = 0` : undefined}>
        <ForcingEditor
          label={
            <>
              Wind speed U₁₀ <Explain entry={TX_GLOSSARY.k} />
            </>
          }
          form={form.wind}
          onChange={(wind) => update({ wind })}
          kinds={WIND_KINDS}
          unit="m/s"
          errors={sub(e, 'wind') as ForcingErrors}
        />
        <GasEditor form={form.gas} onChange={(gas) => update({ gas })} errors={e} prefix="gas" atStart={kBox} depthLabel={`Box depth (${form.depth} m)`} />
      </Section>

      <Section title="Temperature and salinity">
        <label className="field">
          <span className="field__label">Box temperature</span>
          <select
            className="select"
            value={form.temperatureMode}
            onChange={(ev) => update({ temperatureMode: ev.target.value as ScenarioForm['temperatureMode'] })}
          >
            <option value="water">Constant at the initial water’s temperature</option>
            <option value="forcing">Prescribed (constant, cycle or series)</option>
          </select>
        </label>
        {form.temperatureMode === 'forcing' ? (
          <ForcingEditor
            label="Temperature"
            form={form.temperature}
            onChange={(temperature) => update({ temperature })}
            kinds={TEMPERATURE_KINDS}
            unit="°C"
            errors={sub(e, 'temperature') as ForcingErrors}
            hint="The water pair is solved at its own temperature; the box then follows this temperature (TA and DIC are conserved)."
          />
        ) : null}
        <label className="field">
          <span className="field__label">Box salinity</span>
          <select className="select" value={form.salinityMode} onChange={(ev) => update({ salinityMode: ev.target.value as ScenarioForm['salinityMode'] })}>
            <option value="flushing">Set by flushing (relaxes to the inflow; constant when closed)</option>
            <option value="prescribed">Prescribed (evaporation / precipitation)</option>
          </select>
        </label>
        {form.salinityMode === 'prescribed' ? (
          <ForcingEditor
            label="Salinity"
            form={form.salinity}
            onChange={(salinity) => update({ salinity })}
            kinds={SALINITY_KINDS}
            errors={sub(e, 'salinity') as ForcingErrors}
            hint="Applied as evaporation or precipitation: every concentration scales with S. The initial water takes S(0)."
          />
        ) : null}
      </Section>

      <Section title="Processes" meta={`${form.processes.filter((p) => p.enabled).length} on`}>
        <ProcessList processes={form.processes} onChange={(processes) => update({ processes })} errors={e} />
      </Section>

      <Section title="Downstream receiving water" meta={form.closed ? 'not used (closed box)' : form.receiving.enabled ? 'on' : 'off'} open={!form.closed}>
        {form.closed ? (
          <p className="field__hint">A closed box exports nothing, so no receiving water is needed. Untick “Closed box” to use it.</p>
        ) : (
          <>
            <label className="check">
              <input
                type="checkbox"
                checked={form.receiving.enabled}
                onChange={(ev) => update({ receiving: { ...form.receiving, enabled: ev.target.checked } })}
              />
              <span>
                Follow the exported water downstream <Explain entry={TX_GLOSSARY.downstream} />
              </span>
            </label>
            {form.receiving.enabled ? (
              <>
                <div className="inputs__grid">
                  <NumberField
                    label="Mixed-layer depth"
                    unit="m"
                    value={form.receiving.depth}
                    onChange={(v) => update({ receiving: { ...form.receiving, depth: v } })}
                    error={e['receiving.depth']}
                    step={1}
                  />
                  <NumberField
                    label="Wind speed U₁₀"
                    unit="m/s"
                    value={form.receiving.windSpeed}
                    onChange={(v) => update({ receiving: { ...form.receiving, windSpeed: v } })}
                    error={e['receiving.windSpeed']}
                    step={0.5}
                  />
                </div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.receiving.infinite}
                    onChange={(ev) => update({ receiving: { ...form.receiving, infinite: ev.target.checked } })}
                  />
                  <span>Stays at the surface (no subduction)</span>
                </label>
                {!form.receiving.infinite ? (
                  <NumberField
                    label="Time at the surface before subduction"
                    unit="d"
                    value={form.receiving.timeAtSurface}
                    onChange={(v) => update({ receiving: { ...form.receiving, timeAtSurface: v } })}
                    error={e['receiving.timeAtSurface']}
                    step={1}
                  />
                ) : null}
                <label className="field">
                  <span className="field__label">Gas transfer downstream</span>
                  <select
                    className="select"
                    value={form.receiving.gasMode}
                    onChange={(ev) => update({ receiving: { ...form.receiving, gasMode: ev.target.value as ScenarioForm['receiving']['gasMode'] } })}
                  >
                    <option value="box">Same parameterisation as the box (receiving depth)</option>
                    <option value="custom">Its own parameterisation</option>
                  </select>
                </label>
                {form.receiving.gasMode === 'custom' ? (
                  <GasEditor
                    form={form.receiving.gas}
                    onChange={(gas) => update({ receiving: { ...form.receiving, gas } })}
                    errors={e}
                    prefix="receiving.gas"
                    atStart={kReceiving}
                    depthLabel={`Receiving depth (${form.receiving.depth} m)`}
                  />
                ) : typeof kReceiving === 'object' && kReceiving ? (
                  <p className="tx-derived">k downstream at the box’s starting T and S: {formatNumber(kReceiving.result.kCmPerHour, { sig: 4 })} cm/h.</p>
                ) : null}
                <label className="field">
                  <span className="field__label">Receiving-water background (for its τ_eq)</span>
                  <select
                    className="select"
                    value={form.receiving.background}
                    onChange={(ev) => update({ receiving: { ...form.receiving, background: ev.target.value as ScenarioForm['receiving']['background'] } })}
                  >
                    {RECEIVING_BACKGROUNDS.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="field__hint">
                  {form.receiving.background === 'airEquilibrium'
                    ? 'The receiving water’s τ_eq is evaluated on the counterfactual water brought to equilibrium with the air (at its TA, T and S) at each export time.'
                    : 'The receiving water’s τ_eq is evaluated on the counterfactual water in situ (the twin’s pCO₂) at each export time.'}{' '}
                  Either way, exports are valued at the background water brought to air equilibrium, so the committed exchange is the same. When
                  the background is far from air equilibrium the two choices differ in how fast the export is realised downstream (and, with a finite
                  time at the surface, how much is deferred); the model does not decide which applies.
                </p>
              </>
            ) : null}
          </>
        )}
      </Section>

      <Section title="Advanced" open={false}>
        <label className="check">
          <input type="checkbox" checked={form.co2Exchange} onChange={(ev) => update({ co2Exchange: ev.target.checked })} />
          <span>Air–sea CO₂ exchange in the box (off = closed-system chemistry in the box; a receiving water downstream still exchanges)</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={form.oxygenExchange} onChange={(ev) => update({ oxygenExchange: ev.target.checked })} />
          <span>Air–sea O₂ exchange</span>
        </label>
      </Section>
    </form>
  );
}
