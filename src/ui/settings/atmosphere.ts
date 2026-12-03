/**
 * The atmosphere of the global settings (dry-air xCO₂ and barometric pressure): its accepted ranges and the validation
 * of values that come from storage, scenario files or other untrusted sources. No React, so pure module logic (file
 * importers) can use it.
 */
import { isRecord } from '../lib/storage';

export interface AtmosphereSettings {
  /** CO2 mole fraction in dry air, µmol/mol (ppm) */
  xCO2: number;
  /** barometric (total atmospheric) pressure, atm */
  pressureAtm: number;
}

/** Default atmosphere: xCO2 425 ppm (approximate global mean for the mid-2020s), 1 atm. Editable in settings. */
export const DEFAULT_ATMOSPHERE: AtmosphereSettings = { xCO2: 425, pressureAtm: 1 };

/** Accepted ranges, limits included: xCO₂ 0 to 10⁶ ppm, pressure 0.05 to 10 atm (settings drawer, storage, importers, setAtmosphere). */
export const ATMOSPHERE_LIMITS: Readonly<Record<keyof AtmosphereSettings, { min: number; max: number }>> = {
  xCO2: { min: 0, max: 1e6 },
  pressureAtm: { min: 0.05, max: 10 },
};

/** The accepted ranges in words, for messages. */
export const ATMOSPHERE_LIMITS_TEXT = `xCO₂ from ${ATMOSPHERE_LIMITS.xCO2.min} to ${ATMOSPHERE_LIMITS.xCO2.max} ppm, pressure from ${ATMOSPHERE_LIMITS.pressureAtm.min} to ${ATMOSPHERE_LIMITS.pressureAtm.max} atm`;

/** True when a value is a finite number inside the accepted range of that atmosphere field. */
export function validAtmosphereValue(key: keyof AtmosphereSettings, v: unknown): v is number {
  const l = ATMOSPHERE_LIMITS[key];
  return typeof v === 'number' && Number.isFinite(v) && v >= l.min && v <= l.max;
}

/**
 * A complete atmosphere read from an untrusted source (a scenario file, storage): both values finite numbers inside
 * ATMOSPHERE_LIMITS, or null. Other fields are dropped.
 */
export function sanitizeAtmosphere(raw: unknown): AtmosphereSettings | null {
  if (!isRecord(raw)) return null;
  const { xCO2, pressureAtm } = raw;
  return validAtmosphereValue('xCO2', xCO2) && validAtmosphereValue('pressureAtm', pressureAtm) ? { xCO2, pressureAtm } : null;
}

/**
 * The fields of an atmosphere update, validated: null when a field that is given is not a finite number inside
 * ATMOSPHERE_LIMITS (then nothing is to be applied). Fields other than xCO2 and pressureAtm are dropped.
 */
export function validAtmospherePatch(patch: unknown): Partial<AtmosphereSettings> | null {
  if (!isRecord(patch)) return null;
  const out: Partial<AtmosphereSettings> = {};
  for (const key of ['xCO2', 'pressureAtm'] as const) {
    const v = patch[key];
    if (v === undefined) continue;
    if (!validAtmosphereValue(key, v)) return null;
    out[key] = v;
  }
  return out;
}
