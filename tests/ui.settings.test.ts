import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../src/engine';
import { defaultSettings, sanitizeSettings, SETTINGS_VERSION } from '../src/ui/settings/SettingsContext';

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
