/**
 * Global settings: the engine constant set (EngineOptions, chosen from a preset or option by option) and the
 * atmosphere (dry-air xCO2 and barometric pressure). Persisted to localStorage under `wcs.settings.v1`.
 *
 * Every module reads settings through `useSettings()`. Modules may also publish the conditions they are working at
 * (`setWorkingConditions`) so the settings drawer can run the engine's validity check for them.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Conditions, EngineOptions } from '../../engine';
import { CONSTANT_PRESETS, findPreset, type ConstantPreset } from '../../engine/presets';
import { isRecord, readStored, writeStored } from '../lib/storage';
import { ATMOSPHERE_LIMITS, DEFAULT_ATMOSPHERE, validAtmospherePatch, type AtmosphereSettings } from './atmosphere';
import { BORON_OPTIONS, K1K2_OPTIONS, KF_OPTIONS, KSO4_OPTIONS, PH_SCALES } from './optionInfo';

export {
  ATMOSPHERE_LIMITS,
  ATMOSPHERE_LIMITS_TEXT,
  DEFAULT_ATMOSPHERE,
  sanitizeAtmosphere,
  validAtmospherePatch,
  validAtmosphereValue,
  type AtmosphereSettings,
} from './atmosphere';

export const SETTINGS_STORAGE_KEY = 'wcs.settings.v1';

export interface Settings {
  options: EngineOptions;
  atmosphere: AtmosphereSettings;
}

export function defaultSettings(): Settings {
  return { options: { ...CONSTANT_PRESETS[0].options }, atmosphere: { ...DEFAULT_ATMOSPHERE } };
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function boundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

/** Version written with the settings. 2: the default became seacarb's switching defaults ('seacarb_auto'). */
export const SETTINGS_VERSION = 2;

/**
 * The default stored by version 1, which wrote the settings on first render whether or not the user chose them.
 * Version 1 offered this set only as "seacarb defaults", so a stored copy of it is migrated to the new default.
 */
const V1_DEFAULT_OPTIONS: EngineOptions = {
  k1k2: 'lueker2000',
  kso4: 'dickson1990',
  kf: 'perez_fraga1987',
  totalBoron: 'uppstrom1974',
  pHScale: 'total',
};

/** Accept only known option values and sane numbers from storage; anything else falls back to defaults. */
export function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!isRecord(raw)) return d;
  const o = isRecord(raw.options) ? raw.options : {};
  const a = isRecord(raw.atmosphere) ? raw.atmosphere : {};
  const options: EngineOptions = {
    k1k2: pick(o.k1k2, K1K2_OPTIONS, d.options.k1k2),
    kso4: pick(o.kso4, KSO4_OPTIONS, d.options.kso4),
    kf: pick(o.kf, KF_OPTIONS, d.options.kf),
    totalBoron: pick(o.totalBoron, BORON_OPTIONS, d.options.totalBoron),
    pHScale: pick(o.pHScale, PH_SCALES, d.options.pHScale),
  };
  const storedVersion = typeof raw.version === 'number' ? raw.version : 1;
  const isV1Default = (Object.keys(V1_DEFAULT_OPTIONS) as (keyof EngineOptions)[]).every(
    (k) => options[k] === V1_DEFAULT_OPTIONS[k],
  );
  return {
    options: storedVersion < 2 && isV1Default ? d.options : options,
    atmosphere: {
      xCO2: boundedNumber(a.xCO2, d.atmosphere.xCO2, ATMOSPHERE_LIMITS.xCO2.min, ATMOSPHERE_LIMITS.xCO2.max),
      pressureAtm: boundedNumber(a.pressureAtm, d.atmosphere.pressureAtm, ATMOSPHERE_LIMITS.pressureAtm.min, ATMOSPHERE_LIMITS.pressureAtm.max),
    },
  };
}

/**
 * Settings with an atmosphere update applied (what setAtmosphere does). The update is validated here too, so a file
 * value or a programming error cannot reach every module and storage: when a given value is not a finite number inside
 * ATMOSPHERE_LIMITS, nothing changes and the same object is returned. Fields other than xCO2 and pressureAtm are dropped.
 */
export function withAtmosphere(settings: Settings, patch: unknown): Settings {
  const valid = validAtmospherePatch(patch);
  if (!valid || Object.keys(valid).length === 0) return settings;
  return { ...settings, atmosphere: { ...settings.atmosphere, ...valid } };
}

export interface SettingsContextValue {
  settings: Settings;
  options: EngineOptions;
  atmosphere: AtmosphereSettings;
  /** The preset whose options match exactly, or undefined for a custom combination. */
  activePreset: ConstantPreset | undefined;
  applyPreset: (id: string) => void;
  setOption: <K extends keyof EngineOptions>(key: K, value: EngineOptions[K]) => void;
  /**
   * Change the atmosphere for every module. A patch with a value that is not a finite number inside ATMOSPHERE_LIMITS
   * (xCO₂ 0–10⁶ ppm, pressure 0.05–10 atm) is ignored as a whole; fields other than xCO2 and pressureAtm are dropped.
   */
  setAtmosphere: (patch: Partial<AtmosphereSettings>) => void;
  resetSettings: () => void;
  /** Conditions most recently published by the active module (default 25 °C, S 35, 0 dbar). */
  workingConditions: Required<Conditions>;
  setWorkingConditions: (c: Conditions) => void;
  settingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const DEFAULT_WORKING: Required<Conditions> = { temperature: 25, salinity: 35, pressure: 0 };

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => sanitizeSettings(readStored(SETTINGS_STORAGE_KEY)));
  const [workingConditions, setWorking] = useState<Required<Conditions>>(DEFAULT_WORKING);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    writeStored(SETTINGS_STORAGE_KEY, { version: SETTINGS_VERSION, ...settings });
  }, [settings]);

  const applyPreset = useCallback((id: string) => {
    const preset = CONSTANT_PRESETS.find((p) => p.id === id);
    if (preset) setSettings((s) => ({ ...s, options: { ...preset.options } }));
  }, []);

  const setOption = useCallback(<K extends keyof EngineOptions>(key: K, value: EngineOptions[K]) => {
    setSettings((s) => ({ ...s, options: { ...s.options, [key]: value } }));
  }, []);

  const setAtmosphere = useCallback((patch: Partial<AtmosphereSettings>) => setSettings((s) => withAtmosphere(s, patch)), []);

  const resetSettings = useCallback(() => setSettings(defaultSettings()), []);

  const setWorkingConditions = useCallback((c: Conditions) => {
    const next: Required<Conditions> = {
      temperature: c.temperature,
      salinity: c.salinity,
      pressure: c.pressure ?? 0,
    };
    if (![next.temperature, next.salinity, next.pressure].every(Number.isFinite)) return;
    setWorking((prev) =>
      prev.temperature === next.temperature && prev.salinity === next.salinity && prev.pressure === next.pressure
        ? prev
        : next,
    );
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      options: settings.options,
      atmosphere: settings.atmosphere,
      activePreset: findPreset(settings.options),
      applyPreset,
      setOption,
      setAtmosphere,
      resetSettings,
      workingConditions,
      setWorkingConditions,
      settingsOpen,
      openSettings: () => setSettingsOpen(true),
      closeSettings: () => setSettingsOpen(false),
    }),
    [settings, applyPreset, setOption, setAtmosphere, resetSettings, workingConditions, setWorkingConditions, settingsOpen],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
