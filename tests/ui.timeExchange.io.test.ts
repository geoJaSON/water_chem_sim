/**
 * Time & exchange tab, scenario files and browser storage (src/ui/modules/timeExchange/{model,forcingForm,waterForm,
 * sanitize,restore}.ts and ImportNotice.tsx):
 *   - the file records the air the scenario ran with (atmosphereUsed) next to the Settings snapshot, so a preset with
 *     its own pCO₂ is not described by the Settings atmosphere;
 *   - a scenario that followed Settings, imported under another Settings atmosphere, gets a notice showing both and a
 *     button that switches the tab to its own xCO₂ with the saved values, which reproduces the saved run exactly
 *     without changing Settings; a scenario with its own air gets no such notice;
 *   - the Settings recorded in a file are validated (options from the engine's lists, an atmosphere Settings itself
 *     would keep); a missing or invalid atmosphere is reported and does not hide the saved constants;
 *   - the constants notice spells out a custom constant set;
 *   - a forcing series is never cut or replaced on import or restore: one longer than the old 20,000-character cap
 *     round-trips exactly, one over MAX_SERIES_CHARS is kept and reported as a field error wherever it comes from;
 *   - a field present but unusable in a file or in storage falls back with a warning naming it (never silently), and
 *     scenarios the app writes give no warnings.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { EngineOptions } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { runBox } from '../src/models/box';
import { BORON_INFO, K1K2_INFO, KF_INFO, KSO4_INFO } from '../src/ui/settings/optionInfo';
import { ImportNotice } from '../src/ui/modules/timeExchange/ImportNotice';
import { forcingForm, MAX_SERIES_CHARS, parseForcing } from '../src/ui/modules/timeExchange/forcingForm';
import {
  BLANK_SCENARIO,
  buildBoxConfig,
  newProcess,
  ownAtmosphereFrom,
  parseScenarioFile,
  readSavedAtmosphere,
  sameOptions,
  sanitizeScenario,
  savedAtmosphereMismatch,
  serializeScenario,
  structuredCloneScenario,
  usesOwnAtmosphere,
  type ImportedScenario,
  type ScenarioForm,
} from '../src/ui/modules/timeExchange/model';
import { loadPreset, SCENARIO_PRESETS } from '../src/ui/modules/timeExchange/presets';
import { restoreState } from '../src/ui/modules/timeExchange/restore';

const SEACARB: EngineOptions = CONSTANT_PRESETS.find((p) => p.id === 'seacarb_default')!.options;
const SAVED_AIR = { xCO2: 800, pressureAtm: 1 };
const NOW_AIR = { xCO2: 425, pressureAtm: 1 };

function presetForm(id: string): { form: ScenarioForm; options: EngineOptions } {
  const preset = SCENARIO_PRESETS.find((p) => p.id === id)!;
  const options = CONSTANT_PRESETS.find((c) => c.id === preset.constantsPresetId)!.options;
  return { form: loadPreset(preset, { options }).form, options };
}

/** pulse_closed switched to "From settings", starting at air equilibrium (the reviewer's case). */
function followsSettings(): { form: ScenarioForm; options: EngineOptions } {
  const { form, options } = presetForm('pulse_closed');
  return { form: { ...form, atmosphere: { ...form.atmosphere, mode: 'settings' }, initial: { ...form.initial, equilibrate: true } }, options };
}

function notice(imported: ImportedScenario, form: ScenarioForm, options: EngineOptions, appliedAtmosphere: { xCO2: number; pressureAtm: number } | null = null): string {
  return renderToString(
    createElement(ImportNotice, {
      imported,
      form,
      options,
      settingsAtmosphere: NOW_AIR,
      appliedAtmosphere,
      onUseSavedAtmosphere: () => undefined,
      onApplyConstants: () => undefined,
    }),
  );
}

describe('scenario files record the air the scenario ran with (H2)', () => {
  it('a preset with its own pCO₂ records that air, not the Settings atmosphere', () => {
    for (const p of SCENARIO_PRESETS) {
      const { form, options } = presetForm(p.id);
      const file = JSON.parse(serializeScenario(form, { options, atmosphere: SAVED_AIR }));
      const built = buildBoxConfig(form, { options, atmosphere: SAVED_AIR });
      expect(file.atmosphereUsed.mode, p.id).toBe('pCO2');
      expect(file.atmosphereUsed.xCO2, p.id).toBe(built.config!.atmosphere.xCO2);
      expect(file.atmosphereUsed.xCO2, p.id).not.toBe(SAVED_AIR.xCO2);
      expect(file.atmosphereUsed.pressureAtm, p.id).toBe(1);
      expect(file.atmosphereUsed.pCO2AtStart, p.id).toBeCloseTo(Number(form.atmosphere.pCO2), 9);
      // the Settings snapshot is still there, and the note says when it applies
      expect(file.settings).toEqual({ options, atmosphere: SAVED_AIR });
      expect(file.note).toMatch(/applies only when the mode is "settings"/);
    }
  });

  it('a scenario that follows Settings records the Settings air; an invalid air is recorded as null', () => {
    const { form, options } = followsSettings();
    const file = JSON.parse(serializeScenario(form, { options, atmosphere: SAVED_AIR }));
    expect(file.atmosphereUsed).toMatchObject({ mode: 'settings', xCO2: 800, pressureAtm: 1 });
    expect(file.atmosphereUsed.pCO2AtStart).toBeGreaterThan(700);
    const broken = JSON.parse(serializeScenario({ ...form, atmosphere: { mode: 'xCO2', xCO2: '410', pCO2: '0', pressureAtm: 'low' } }, { options, atmosphere: SAVED_AIR }));
    expect(broken.atmosphereUsed).toEqual({ mode: 'xCO2', xCO2: null, pressureAtm: null, pCO2AtStart: null });
  });
});

describe('importing a scenario that followed Settings under another Settings atmosphere (H2)', () => {
  it('shows both atmospheres and a button that reproduces the saved run without changing Settings', () => {
    const { form, options } = followsSettings();
    const imp = parseScenarioFile(serializeScenario(form, { options, atmosphere: SAVED_AIR }));
    expect(imp.warnings).toEqual([]);
    expect(imp.savedAtmosphere).toEqual(SAVED_AIR);
    expect(savedAtmosphereMismatch(imp.scenario.atmosphere.mode, imp.savedAtmosphere, NOW_AIR)).toEqual(SAVED_AIR);

    const html = notice(imp, imp.scenario, options);
    expect(html).toContain('callout--warn');
    expect(html).toContain('This scenario followed the Settings atmosphere: xCO₂ 800 ppm (dry air), 1 atm when it was saved, xCO₂ 425 ppm (dry air), 1 atm in Settings now.');
    expect(html).toContain('Use the saved atmosphere for this tab');
    expect(html).toContain('Settings and the other tabs are not changed');

    // what the saved session ran, what the receiving session runs without the button, and with it
    const saved = buildBoxConfig(form, { options, atmosphere: SAVED_AIR });
    const naive = buildBoxConfig(imp.scenario, { options, atmosphere: NOW_AIR });
    const fixedForm: ScenarioForm = { ...imp.scenario, atmosphere: ownAtmosphereFrom(imp.scenario.atmosphere, imp.savedAtmosphere!) };
    const fixed = buildBoxConfig(fixedForm, { options, atmosphere: NOW_AIR });
    expect(naive.config!.atmosphere.xCO2).toBe(425);
    expect(naive.config!.initial.dic).toBeLessThan(saved.config!.initial.dic - 50); // ≈ 100 µmol/kg lower at 425 ppm
    expect(fixedForm.atmosphere).toMatchObject({ mode: 'xCO2', xCO2: '800', pressureAtm: '1' });
    expect(fixed.config).toEqual(saved.config);
    const short = (c: NonNullable<typeof saved.config>) => ({ ...c, duration: 10, extraOutputTimes: [1, 7] });
    const a = runBox(short(saved.config!));
    const b = runBox(short(fixed.config!));
    expect(b.run.states.at(-1)).toEqual(a.run.states.at(-1));
    expect(b.attributable.cumulativeCO2Flux).toEqual(a.attributable.cumulativeCO2Flux);

    // after the button: the tab no longer follows Settings, so the comparison gives way to a confirmation
    expect(usesOwnAtmosphere(fixedForm.atmosphere, SAVED_AIR)).toBe(true);
    const after = notice(imp, fixedForm, options, SAVED_AIR);
    expect(after).not.toContain('Use the saved atmosphere for this tab');
    expect(after).toContain('This tab now uses the saved atmosphere as its own: xCO₂ 800 ppm (dry air), 1 atm. Settings were not changed.');
    expect(after).toContain('callout--info');
  });

  it('no notice once Settings match the saved atmosphere, or when the tab no longer follows Settings', () => {
    const { form, options } = followsSettings();
    const imp = parseScenarioFile(serializeScenario(form, { options, atmosphere: NOW_AIR }));
    expect(savedAtmosphereMismatch('settings', imp.savedAtmosphere, NOW_AIR)).toBeNull();
    expect(notice(imp, imp.scenario, options)).not.toContain('Use the saved atmosphere');
    const imp800 = parseScenarioFile(serializeScenario(form, { options, atmosphere: SAVED_AIR }));
    const ownXCO2 = { ...imp800.scenario, atmosphere: { ...imp800.scenario.atmosphere, mode: 'xCO2' as const } };
    expect(notice(imp800, ownXCO2, options)).not.toContain('Use the saved atmosphere');
    // a pressure difference alone also counts
    expect(savedAtmosphereMismatch('settings', { xCO2: 425, pressureAtm: 0.9 }, NOW_AIR)).toEqual({ xCO2: 425, pressureAtm: 0.9 });
  });

  it('a preset (its own pCO₂) imported under another Settings atmosphere gets no atmosphere notice and runs as saved', () => {
    for (const p of SCENARIO_PRESETS) {
      const { form, options } = presetForm(p.id);
      const imp = parseScenarioFile(serializeScenario(form, { options, atmosphere: SAVED_AIR }));
      expect(imp.warnings, p.id).toEqual([]);
      expect(savedAtmosphereMismatch(imp.scenario.atmosphere.mode, imp.savedAtmosphere, NOW_AIR), p.id).toBeNull();
      const html = notice(imp, imp.scenario, options);
      expect(html, p.id).not.toContain('Settings atmosphere');
      expect(html, p.id).not.toContain('Use the saved atmosphere');
      expect(html, p.id).toContain('All inputs were read.');
      expect(html, p.id).toContain('callout--info');
      expect(buildBoxConfig(imp.scenario, { options, atmosphere: NOW_AIR }).config, p.id).toEqual(buildBoxConfig(form, { options, atmosphere: SAVED_AIR }).config);
    }
  });
});

describe('the Settings recorded in a file are validated (H2)', () => {
  const file = () => {
    const { form, options } = followsSettings();
    return { raw: JSON.parse(serializeScenario(form, { options, atmosphere: SAVED_AIR })) as Record<string, any>, options };
  };

  it('an invalid atmosphere is reported and ignored; the saved constants are kept', () => {
    const { raw, options } = file();
    raw.settings.atmosphere = { xCO2: 'abc', pressureAtm: -3 };
    const imp = parseScenarioFile(JSON.stringify(raw));
    expect(imp.savedAtmosphere).toBeNull();
    expect(imp.savedOptions).toEqual(options);
    expect(imp.warnings).toHaveLength(1);
    expect(imp.warnings[0]).toContain('The Settings atmosphere recorded in the file is not valid (xCO₂ “abc”, pressure -3)');
    expect(imp.warnings[0]).toContain('This scenario follows the atmosphere in Settings');
    expect(notice(imp, imp.scenario, options)).toContain('callout--warn');
  });

  it('a missing atmosphere is reported, not silently dropped with the constants', () => {
    const { raw } = file();
    delete raw.settings.atmosphere;
    const other = CONSTANT_PRESETS.find((c) => c.id === 'co2sys_default')!.options;
    raw.settings.options = other;
    const imp = parseScenarioFile(JSON.stringify(raw));
    expect(imp.savedAtmosphere).toBeNull();
    expect(imp.savedOptions).toEqual(other);
    expect(imp.warnings.join(' ')).toContain('The file does not record the atmosphere in Settings when it was saved');
    // the constants notice still works (it was hidden when the atmosphere was missing)
    expect(notice(imp, imp.scenario, SEACARB)).toContain('Apply the saved constants');
  });

  it('only atmospheres Settings itself accepts are read (xCO₂ 0–1e6 ppm, 0.05–10 atm)', () => {
    expect(readSavedAtmosphere({ xCO2: 0, pressureAtm: 1 })).toEqual({ xCO2: 0, pressureAtm: 1 });
    expect(readSavedAtmosphere({ xCO2: 1e6, pressureAtm: 10 })).toEqual({ xCO2: 1e6, pressureAtm: 10 });
    for (const bad of [{ xCO2: -1, pressureAtm: 1 }, { xCO2: 2e6, pressureAtm: 1 }, { xCO2: 425, pressureAtm: 0 }, { xCO2: 425, pressureAtm: 11 }, { xCO2: '425', pressureAtm: 1 }, { xCO2: 425 }, null, 'air']) {
      expect(readSavedAtmosphere(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('unrecognised constants and a missing settings block are reported; an own-air scenario is said not to depend on the atmosphere', () => {
    const { raw } = file();
    raw.settings.options = { ...raw.settings.options, k1k2: 'xyz' };
    const imp = parseScenarioFile(JSON.stringify(raw));
    expect(imp.savedOptions).toBeNull();
    expect(imp.savedAtmosphere).toEqual(SAVED_AIR);
    expect(imp.warnings).toEqual([expect.stringContaining('The constants recorded in the file were not recognised (k1k2 “xyz”)')]);

    const { form, options } = presetForm('pulse_closed');
    const own = JSON.parse(serializeScenario(form, { options, atmosphere: SAVED_AIR }));
    delete own.settings;
    const ownImp = parseScenarioFile(JSON.stringify(own));
    expect(ownImp.savedOptions).toBeNull();
    expect(ownImp.warnings).toHaveLength(2);
    expect(ownImp.warnings[0]).toContain('The file does not record the constants it was saved with');
    expect(ownImp.warnings[1]).toContain('This scenario sets its own air, so its results do not depend on it.');
  });
});

describe('the constants notice spells out a custom constant set (H2)', () => {
  it('lists the saved options of a custom set and names a preset by its label', () => {
    const { form, options } = followsSettings();
    const custom: EngineOptions = { ...SEACARB, totalBoron: 'lee2010' };
    expect(CONSTANT_PRESETS.some((c) => sameOptions(c.options, custom))).toBe(false);
    const imp = parseScenarioFile(serializeScenario(form, { options: custom, atmosphere: NOW_AIR }));
    const html = notice(imp, imp.scenario, SEACARB);
    const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/'/g, '&#x27;').replace(/"/g, '&quot;');
    expect(html).toContain(
      escape(
        `The scenario was saved with a custom constant set (K1, K2: ${K1K2_INFO[custom.k1k2].short}; KSO4: ${KSO4_INFO[custom.kso4].short}; ` +
          `KF: ${KF_INFO[custom.kf].short}; total boron: ${BORON_INFO[custom.totalBoron].short}; pH: total scale); the constants in use differ in total boron.`,
      ),
    );
    expect(html).toContain('Apply the saved constants');
    expect(html).toContain('(this changes Constants for every tab)');
    const named = CONSTANT_PRESETS.find((c) => c.id === 'co2sys_default')!;
    const impNamed = parseScenarioFile(serializeScenario(form, { options: named.options, atmosphere: NOW_AIR }));
    expect(notice(impNamed, impNamed.scenario, options)).toContain(`The scenario was saved with “${named.label}”`);
  });
});

/** "time value" lines, hourly, `n` of them. */
function hourlySeries(n: number): string {
  const lines: string[] = [];
  for (let i = 0; i < n; i++) lines.push(`${(i / 24).toFixed(4)} ${(6 + 2 * Math.sin(i / 12)).toFixed(3)}`);
  return lines.join('\n');
}

function withSeries(series: string): ScenarioForm {
  return {
    ...structuredCloneScenario(BLANK_SCENARIO),
    duration: '20',
    outputStep: '0.5',
    wind: forcingForm({ kind: 'series', series }),
    processes: [newProcess('caco3_precipitation', { uid: 't1', rate: forcingForm({ kind: 'series', series }) })],
  };
}

const CTX = { options: SEACARB, atmosphere: NOW_AIR };

describe('long forcing series are kept on import and restore (related to H2)', () => {
  it('a series longer than the old 20,000-character cap round-trips exactly and runs', () => {
    const long = hourlySeries(2400); // 100 days of hourly wind
    expect(long.length).toBeGreaterThan(20000);
    expect(long.length).toBeLessThan(MAX_SERIES_CHARS);
    const s = withSeries(long);
    expect(buildBoxConfig(s, CTX).errors).toEqual({});
    const imp = parseScenarioFile(serializeScenario(s, CTX));
    expect(imp.scenario.wind.series).toBe(long);
    expect(imp.scenario.processes[0].rate.series).toBe(long);
    expect(imp.warnings).toEqual([]);
    const restored = restoreState({ version: 1, scenario: s, baseline: null }, SEACARB);
    expect(restored.form.wind.series).toBe(long);
    expect(restored.form.processes[0].rate.series).toBe(long);
    expect(restored.warnings).toEqual([]);
  });

  it('a series over MAX_SERIES_CHARS is kept wherever it comes from and reported as a field error, never replaced', () => {
    const tooLong = hourlySeries(16000);
    expect(tooLong.length).toBeGreaterThan(MAX_SERIES_CHARS);
    const count = tooLong.length.toLocaleString('en-US');
    // typed
    const typed = parseForcing(forcingForm({ kind: 'series', series: tooLong }), { name: 'Wind speed', kinds: ['series'] });
    expect(typed.forcing).toBeNull();
    expect(typed.errors.series).toBe(`This series has ${count} characters, more than the 200,000 that can be used: use fewer points or fewer digits.`);
    const s = withSeries(tooLong);
    const built = buildBoxConfig(s, CTX);
    expect(built.config).toBeNull();
    expect(built.errors['wind.series']).toBe(typed.errors.series);
    expect(built.errors['proc.t1.rate.series']).toBe(typed.errors.series);
    // imported and restored: the same text, the same error
    const imp = parseScenarioFile(serializeScenario(s, CTX));
    expect(imp.scenario.wind.series).toBe(tooLong);
    expect(buildBoxConfig(imp.scenario, CTX).errors['wind.series']).toBe(typed.errors.series);
    const restored = restoreState({ version: 1, scenario: s, baseline: null }, SEACARB);
    expect(restored.form.wind.series).toBe(tooLong);
  });
});

describe('fields that cannot be used are reported, never replaced silently (related to H2)', () => {
  it('names each replaced field with its value and the value used', () => {
    const s = withSeries('0 5\n10 6') as unknown as Record<string, any>;
    const raw = {
      ...s,
      depth: 42,
      closed: 'yes',
      receiving: 'deep',
      wind: { ...s.wind, kind: 'gusty' },
      initial: { ...s.initial, pair: ['pCO2', 'fCO2'], values: { ...s.initial.values, dic: {} } },
      atmosphere: { ...s.atmosphere, mode: 'ambient' },
      processes: [{ ...newProcess('photosynthesis_nitrate', { uid: 'q' }), params: { C: true, nonsense: '1' } }],
    };
    const warnings: string[] = [];
    const clean = sanitizeScenario(raw, BLANK_SCENARIO, warnings);
    expect(clean.depth).toBe(BLANK_SCENARIO.depth);
    expect(warnings).toEqual(
      expect.arrayContaining([
        'depth: 42 is not text; “2” was used instead.',
        'closed: “yes” is not true or false; true was used instead.',
        'receiving: “deep” is not a group of fields; defaults were used instead.',
        'wind.kind: “gusty” is not a valid value; “constant” was used instead.',
        'initial.pair: “pCO2”, “fCO2” is not a valid pair of parameters; “alkalinity”, “dic” was used instead.',
        'initial.values.dic: an object is not text; “2080” was used instead.',
        'atmosphere.mode: “ambient” is not a valid value; “settings” was used instead.',
        expect.stringMatching(/^processes\[0\]\.params\.C: true is not a valid value/),
        expect.stringMatching(/^processes\[0\]\.params\.nonsense: .* has no such parameter; it was ignored\.$/),
      ]),
    );
    expect(warnings).toHaveLength(9);
  });

  it('scenarios the app writes give no warnings (every preset, from a file and from storage)', () => {
    for (const p of SCENARIO_PRESETS) {
      const { form, options } = presetForm(p.id);
      const w: string[] = [];
      expect(sanitizeScenario(JSON.parse(JSON.stringify(form)), BLANK_SCENARIO, w), p.id).toEqual(form);
      expect(w, p.id).toEqual([]);
      const restored = restoreState({ version: 1, scenario: form, baseline: form }, options);
      expect(restored.warnings, p.id).toEqual([]);
      expect(restored.form, p.id).toEqual(form);
    }
  });
});
