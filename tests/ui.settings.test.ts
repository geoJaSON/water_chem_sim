import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../src/engine';
import { ATMOSPHERE_LIMITS, sanitizeAtmosphere, validAtmospherePatch } from '../src/ui/settings';
import { defaultSettings, sanitizeSettings, SETTINGS_VERSION, withAtmosphere } from '../src/ui/settings/SettingsContext';

const OLD_DEFAULT = {
  k1k2: 'lueker2000',
  kso4: 'dickson1990',
  kf: 'perez_fraga1987',
  totalBoron: 'uppstrom1974',
  pHScale: 'total',
};

describe('settings storage', () => {
  it('defaults to the seacarb switching defaults', () => {
    expect(defaultSettings().options).toEqual(DEFAULT_OPTIONS);
    expect(DEFAULT_OPTIONS.k1k2).toBe('seacarb_auto');
  });

  it('migrates a version-1 copy of the old default to the new default', () => {
    const s = sanitizeSettings({ version: 1, options: OLD_DEFAULT, atmosphere: { xCO2: 430, pressureAtm: 1 } });
    expect(s.options).toEqual(DEFAULT_OPTIONS);
    expect(s.atmosphere.xCO2).toBe(430);
  });

  it('keeps the fixed Lueker + Perez & Fraga set once chosen under version 2', () => {
    const s = sanitizeSettings({ version: SETTINGS_VERSION, options: OLD_DEFAULT });
    expect(s.options).toEqual(OLD_DEFAULT);
  });

  it('keeps any other version-1 choice', () => {
    const chosen = { ...OLD_DEFAULT, k1k2: 'millero2010', totalBoron: 'lee2010' };
    expect(sanitizeSettings({ version: 1, options: chosen }).options).toEqual(chosen);
  });

  it('falls back to defaults for unknown values', () => {
    const s = sanitizeSettings({ version: 2, options: { k1k2: 'nope' }, atmosphere: { xCO2: -1 } });
    expect(s.options.k1k2).toBe(DEFAULT_OPTIONS.k1k2);
    expect(s.atmosphere.xCO2).toBe(defaultSettings().atmosphere.xCO2);
  });
});

describe('atmosphere values from files and setAtmosphere are validated', () => {
  it('a saved atmosphere is accepted only with both values finite and inside the limits (xCO₂ 0–10⁶ ppm, 0.05–10 atm)', () => {
    expect(ATMOSPHERE_LIMITS).toEqual({ xCO2: { min: 0, max: 1e6 }, pressureAtm: { min: 0.05, max: 10 } });
    expect(sanitizeAtmosphere({ xCO2: 800, pressureAtm: 1, note: 'x' })).toEqual({ xCO2: 800, pressureAtm: 1 });
    expect(sanitizeAtmosphere({ xCO2: 0, pressureAtm: 0.05 })).toEqual({ xCO2: 0, pressureAtm: 0.05 });
    expect(sanitizeAtmosphere({ xCO2: 1e6, pressureAtm: 10 })).toEqual({ xCO2: 1e6, pressureAtm: 10 });
    for (const bad of [
      { xCO2: 'abc', pressureAtm: -3 }, // the reported case: passed a typeof check before
      { xCO2: 800, pressureAtm: 0 },
      { xCO2: 800, pressureAtm: -1 },
      { xCO2: -5, pressureAtm: 1 },
      { xCO2: 1e6 + 1, pressureAtm: 1 },
      { xCO2: 800, pressureAtm: 10.5 },
      { xCO2: Number.NaN, pressureAtm: 1 },
      { xCO2: Infinity, pressureAtm: 1 },
      { xCO2: 800 },
      { pressureAtm: 1 },
      null,
      [800, 1],
      '800',
    ]) {
      expect(sanitizeAtmosphere(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('setAtmosphere applies a valid update and ignores an invalid one as a whole', () => {
    const s = defaultSettings();
    expect(withAtmosphere(s, { xCO2: 800 })).toEqual({ ...s, atmosphere: { xCO2: 800, pressureAtm: 1 } });
    expect(withAtmosphere(s, { xCO2: 800, pressureAtm: 0.9 }).atmosphere).toEqual({ xCO2: 800, pressureAtm: 0.9 });
    // invalid: nothing changes (same object, so nothing re-renders or is stored)
    for (const bad of [{ xCO2: Number.NaN }, { xCO2: -1 }, { pressureAtm: 0 }, { xCO2: 800, pressureAtm: Infinity }, { xCO2: '800' }, null]) {
      expect(withAtmosphere(s, bad), JSON.stringify(bad)).toBe(s);
    }
    expect(withAtmosphere(s, {})).toBe(s);
    // other fields are not copied into the settings
    expect(withAtmosphere(s, { xCO2: 420, pressureAtm: 1, note: 'preset' }).atmosphere).toEqual({ xCO2: 420, pressureAtm: 1 });
    expect(validAtmospherePatch({ pressureAtm: 2, extra: 1 })).toEqual({ pressureAtm: 2 });
    expect(validAtmospherePatch({ xCO2: 500, pressureAtm: 0.01 })).toBeNull();
  });

  it('storage uses the same limits', () => {
    expect(sanitizeSettings({ atmosphere: { xCO2: 1e6, pressureAtm: 0.05 } }).atmosphere).toEqual({ xCO2: 1e6, pressureAtm: 0.05 });
    expect(sanitizeSettings({ atmosphere: { xCO2: 1e6 + 1, pressureAtm: 0.049 } }).atmosphere).toEqual(defaultSettings().atmosphere);
  });
});
