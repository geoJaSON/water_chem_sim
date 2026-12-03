/**
 * Settings drawer (native modal <dialog>: focus is contained, Esc closes, focus returns to the trigger).
 * Shows the active preset, every engine option with its full literature reference, the validity check for the
 * working conditions (engine.validityWarnings and the engine's K1K2_VALIDITY table) and the atmosphere.
 */
import { useEffect, useId, useRef, useState } from 'react';
import {
  atmosphericPCO2,
  K1K2_VALIDITY,
  resolveOptions,
  validityWarnings,
  type EngineOptions,
} from '../../engine';
import { CONSTANT_PRESETS } from '../../engine/presets';
import { NumberField, parseInputNumber } from '../components';
import { attempt } from '../lib/errors';
import { formatNumber } from '../lib/format';
import { ATMOSPHERE_LIMITS } from './atmosphere';
import {
  BORON_INFO,
  BORON_OPTIONS,
  K1K2_INFO,
  K1K2_OPTIONS,
  KF_INFO,
  KF_OPTIONS,
  KSO4_INFO,
  KSO4_OPTIONS,
  PH_SCALE_INFO,
  PH_SCALES,
  type OptionInfo,
} from './optionInfo';
import { useSettings } from './SettingsContext';

function rangeText(k: EngineOptions['k1k2']): string {
  const r = K1K2_VALIDITY[k];
  if (!r) return '';
  const n = (x: number) => formatNumber(x, { sig: 6 });
  const s = r.sMin === r.sMax ? `S = ${n(r.sMin)}` : `S ${n(r.sMin)}–${n(r.sMax)}`;
  return `T ${n(r.tMin)}–${n(r.tMax)} °C, ${s}`;
}

function OptionSelect<T extends string>({
  label,
  value,
  values,
  info,
  onChange,
  extra,
}: {
  label: string;
  value: T;
  values: readonly T[];
  info: Record<T, OptionInfo>;
  onChange: (v: T) => void;
  extra?: (v: T) => string;
}) {
  const id = `opt-${useId().replace(/[^\w-]/g, '')}`;
  const sel = info[value];
  return (
    <div className="field option">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {values.map((v) => (
          <option key={v} value={v}>
            {info[v].short}
            {info[v].pyco2sys != null ? ` (PyCO2SYS ${info[v].pyco2sys})` : ''}
          </option>
        ))}
      </select>
      <p className="option__ref">{sel.reference}</p>
      {sel.note || extra ? (
        <p className="option__note">
          {sel.note}
          {extra ? ` ${extra(value)}` : ''}
        </p>
      ) : null}
    </div>
  );
}

/** Text field that commits to settings only when the text is a valid number within bounds. */
function CommittedNumber({
  label,
  unit,
  value,
  min,
  max,
  onCommit,
  step,
  hint,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onCommit: (v: number) => void;
  step: number;
  hint?: string;
}) {
  const [text, setText] = useState(String(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    if (parseInputNumber(text) !== value) setText(String(value));
  }
  const v = parseInputNumber(text);
  const error = !Number.isFinite(v) ? 'Enter a number.' : v < min || v > max ? `Between ${min} and ${max}.` : null;
  return (
    <NumberField
      label={label}
      unit={unit}
      value={text}
      step={step}
      hint={hint}
      error={error}
      onChange={(t) => {
        setText(t);
        const n = parseInputNumber(t);
        if (Number.isFinite(n) && n >= min && n <= max) onCommit(n);
      }}
    />
  );
}

export function SettingsDrawer() {
  const {
    settingsOpen,
    closeSettings,
    options,
    atmosphere,
    activePreset,
    applyPreset,
    setOption,
    setAtmosphere,
    resetSettings,
    workingConditions,
  } = useSettings();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [checkT, setCheckT] = useState(String(workingConditions.temperature));
  const [checkS, setCheckS] = useState(String(workingConditions.salinity));
  const [checkP, setCheckP] = useState(String(workingConditions.pressure));

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (settingsOpen && !d.open) {
      // Check the conditions the active module is working at.
      setCheckT(String(workingConditions.temperature));
      setCheckS(String(workingConditions.salinity));
      setCheckP(String(workingConditions.pressure));
      d.showModal();
    } else if (!settingsOpen && d.open) d.close();
  }, [settingsOpen, workingConditions]);

  const T = parseInputNumber(checkT);
  const S = parseInputNumber(checkS);
  const P = checkP.trim() === '' ? 0 : parseInputNumber(checkP);
  const condOk = Number.isFinite(T) && Number.isFinite(S) && Number.isFinite(P);
  const warnings = condOk ? attempt(() => validityWarnings({ temperature: T, salinity: S, pressure: P }, options)) : null;
  // the formulations actually evaluated at these conditions (the seacarb default switches with T and S)
  const resolved = condOk ? attempt(() => resolveOptions({ temperature: T, salinity: S, pressure: P }, options)) : null;
  const switching = options.k1k2 === 'seacarb_auto' || options.kf === 'seacarb_auto';
  const airPCO2 = condOk ? attempt(() => atmosphericPCO2(atmosphere.xCO2, T, S, atmosphere.pressureAtm)) : null;

  return (
    <dialog
      ref={dialogRef}
      className="drawer"
      aria-labelledby="settings-title"
      closedby="any"
      onClose={closeSettings}
      onCancel={closeSettings}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSettings();
      }}
    >
      <div className="drawer__inner">
        <header className="drawer__head">
          <div>
            <h2 id="settings-title" className="drawer__title">
              Constants and atmosphere
            </h2>
            <p className="drawer__sub">Applies to every module. Saved in this browser.</p>
          </div>
          <button type="button" className="btn btn--quiet" onClick={closeSettings} aria-label="Close settings">
            Close
          </button>
        </header>

        <section className="drawer__section" aria-labelledby="set-preset">
          <h3 id="set-preset" className="drawer__h">
            Constant set
          </h3>
          <p className="drawer__active">
            Active: <strong>{activePreset ? activePreset.label : 'Custom combination'}</strong>
          </p>
          <div className="presets" role="radiogroup" aria-labelledby="set-preset">
            {CONSTANT_PRESETS.map((p) => (
              <label key={p.id} className={`preset${activePreset?.id === p.id ? ' is-active' : ''}`}>
                <input type="radio" name="preset" checked={activePreset?.id === p.id} onChange={() => applyPreset(p.id)} />
                <span className="preset__text">
                  <span className="preset__label">{p.label}</span>
                  <span className="preset__desc">{p.description}</span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="drawer__section" aria-labelledby="set-options">
          <h3 id="set-options" className="drawer__h">
            Individual constants
          </h3>
          <p className="field__hint">Changing any option makes the set custom unless it matches a preset.</p>
          <OptionSelect
            label="K1 and K2 (carbonic acid)"
            value={options.k1k2}
            values={K1K2_OPTIONS}
            info={K1K2_INFO}
            onChange={(v) => setOption('k1k2', v)}
            extra={(v) => `Published range: ${rangeText(v)}.`}
          />
          <OptionSelect label="KSO4 (bisulfate)" value={options.kso4} values={KSO4_OPTIONS} info={KSO4_INFO} onChange={(v) => setOption('kso4', v)} />
          <OptionSelect label="KF (hydrogen fluoride)" value={options.kf} values={KF_OPTIONS} info={KF_INFO} onChange={(v) => setOption('kf', v)} />
          <OptionSelect
            label="Total boron from salinity"
            value={options.totalBoron}
            values={BORON_OPTIONS}
            info={BORON_INFO}
            onChange={(v) => setOption('totalBoron', v)}
          />
          <OptionSelect
            label="pH scale"
            value={options.pHScale}
            values={PH_SCALES}
            info={PH_SCALE_INFO}
            onChange={(v) => setOption('pHScale', v)}
            extra={() => 'Used for pH inputs, the pH output and the reported constants.'}
          />
        </section>

        <section className="drawer__section" aria-labelledby="set-validity">
          <h3 id="set-validity" className="drawer__h">
            Validity check
          </h3>
          <p className="field__hint">
            The conditions of the active module are filled in; edit them to check others. Outside a published range the
            engine still computes, but the constants are extrapolated.
          </p>
          <div className="inputs__grid inputs__grid--3">
            <NumberField label="Temperature" unit="°C" value={checkT} onChange={setCheckT} step={0.5} />
            <NumberField label="Salinity" unit="" value={checkS} onChange={setCheckS} step={0.5} />
            <NumberField label="Pressure" unit="dbar" value={checkP} onChange={setCheckP} step={10} />
          </div>
          {!condOk ? (
            <p className="field__error">Enter numbers for temperature, salinity and pressure.</p>
          ) : warnings && !warnings.ok ? (
            <p className="validity validity--na">Validity check unavailable: {warnings.error}</p>
          ) : warnings && warnings.ok && warnings.value.length === 0 ? (
            <p className="validity validity--ok">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="m3 8.5 3.2 3L13 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Inside the published ranges of the selected constants.
            </p>
          ) : warnings && warnings.ok ? (
            <ul className="validity validity--warn">
              {warnings.value.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : null}
          {switching && resolved && resolved.ok ? (
            <p className="field__hint">
              At these conditions the seacarb default evaluates K1, K2 of{' '}
              <strong>{K1K2_INFO[resolved.value.k1k2].short}</strong> and KF of{' '}
              <strong>{KF_INFO[resolved.value.kf].short}</strong> (it switches at T 2 and 35 °C, S 19 and 43 for K1, K2, and
              at T 10 and 33 °C, S 10 and 40 for KF, as seacarb does).
            </p>
          ) : null}
        </section>

        <section className="drawer__section" aria-labelledby="set-atm">
          <h3 id="set-atm" className="drawer__h">
            Atmosphere
          </h3>
          <div className="inputs__grid">
            <CommittedNumber
              label="xCO₂ (dry air)"
              unit="ppm"
              value={atmosphere.xCO2}
              min={ATMOSPHERE_LIMITS.xCO2.min}
              max={ATMOSPHERE_LIMITS.xCO2.max}
              step={1}
              onCommit={(v) => setAtmosphere({ xCO2: v })}
            />
            <CommittedNumber
              label="Barometric pressure"
              unit="atm"
              value={atmosphere.pressureAtm}
              min={ATMOSPHERE_LIMITS.pressureAtm.min}
              max={ATMOSPHERE_LIMITS.pressureAtm.max}
              step={0.001}
              onCommit={(v) => setAtmosphere({ pressureAtm: v })}
            />
          </div>
          {airPCO2 ? (
            <p className="field__hint">
              {airPCO2.ok
                ? `Air pCO₂ at ${formatNumber(T, { sig: 6 })} °C and S ${formatNumber(S, { sig: 6 })}: ${formatNumber(airPCO2.value, { decimals: 2 })} µatm (xCO₂ × (P − water vapour pressure), Weiss & Price 1980).`
                : `Air pCO₂ unavailable: ${airPCO2.error}`}
            </p>
          ) : null}
        </section>

        <footer className="drawer__foot">
          <button type="button" className="btn" onClick={resetSettings}>
            Reset to defaults
          </button>
          <button type="button" className="btn btn--primary" onClick={closeSettings}>
            Done
          </button>
        </footer>
      </div>
    </dialog>
  );
}
