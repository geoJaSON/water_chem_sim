/**
 * Time & exchange tab, scenario model (src/ui/modules/timeExchange/{forcingForm,waterForm,model}.ts):
 *   - forcing forms convert to the box model's Forcing (and reject what the model or physics rejects);
 *   - water forms convert any engine pair to TA/DIC exactly as the engine does; "start at air equilibrium" leaves no
 *     disequilibrium at the box's starting T and S; an air pCO₂ override round-trips through xCO₂;
 *   - a scenario builds into a BoxConfig that runBox accepts; invalid inputs give field errors;
 *   - scenario files round-trip and invalid content is dropped with a warning;
 *   - series text with a decimal comma (a third token) is rejected, not truncated, and the parse is echoed;
 *   - restoring from browser storage reports what it dropped (unknown process, unreadable format, retired preset);
 *   - the configuration carries Halloran's horizons as output times and the receiving-water background.
 */
import { describe, expect, it } from 'vitest';
import { atmosphericPCO2, solve, type EngineOptions } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { runBox } from '../src/models/box';
import { evaluate } from '../src/models/forcing';
import { potentialUptake } from '../src/processes';
import { describeSeries, forcingForm, parseForcing, parseSeriesText } from '../src/ui/modules/timeExchange/forcingForm';
import { SCENARIO_PRESETS } from '../src/ui/modules/timeExchange/presets';
import { restoreState } from '../src/ui/modules/timeExchange/restore';
import {
  BLANK_SCENARIO,
  buildBoxConfig,
  buildFlushingComparison,
  newProcess,
  parseScenarioFile,
  parseSweep,
  runKey,
  sanitizeScenario,
  serializeScenario,
  structuredCloneScenario,
  type ScenarioForm,
} from '../src/ui/modules/timeExchange/model';
import { DEFAULT_WATER, parseWater, type WaterForm } from '../src/ui/modules/timeExchange/waterForm';

const SEACARB: EngineOptions = CONSTANT_PRESETS.find((p) => p.id === 'seacarb_default')!.options;
const CTX = { options: SEACARB, atmosphere: { xCO2: 420, pressureAtm: 1 } };

describe('forcing forms', () => {
  it('convert each kind to the model forcing', () => {
    expect(parseForcing(forcingForm({ kind: 'constant', value: '5' }), { name: 'x', kinds: ['constant'] }).forcing).toBe(5);
    const pulse = parseForcing(forcingForm({ kind: 'pulse', value: '1000', start: '1', duration: '0.1' }), { name: 'x', kinds: ['pulse'] }).forcing;
    expect(pulse).toEqual({ kind: 'pulse', value: 1000, start: 1, duration: 0.1 });
    const diel = parseForcing(forcingForm({ kind: 'diel', mean: '1', amplitude: '2', peakHour: '15', clipZero: true }), { name: 'x', kinds: ['diel'] }).forcing!;
    // maximum at 15 h, clipped at 0
    expect(evaluate(diel, 15 / 24)).toBeCloseTo(3, 12);
    expect(evaluate(diel, 3 / 24)).toBe(0);
    const seas = parseForcing(forcingForm({ kind: 'seasonal', mean: '20', amplitude: '4', peakDay: '30', period: '' }), { name: 'x', kinds: ['seasonal'] }).forcing!;
    expect(evaluate(seas, 30)).toBeCloseTo(24, 12);
    expect(evaluate(seas, 30 + 365.25 / 2)).toBeCloseTo(16, 12);
    const series = parseForcing(forcingForm({ kind: 'series', series: 'day value\n0, 1\n10\t3\n# comment\n20 2' }), { name: 'x', kinds: ['series'] }).forcing!;
    expect(evaluate(series, 5)).toBeCloseTo(2, 12);
    expect(evaluate(series, 25)).toBe(2);
  });

  it('report invalid descriptions as field errors', () => {
    expect(parseForcing(forcingForm({ kind: 'pulse', value: '1', duration: '0' }), { name: 'x', kinds: ['pulse'] }).errors.duration).toBeTruthy();
    expect(parseForcing(forcingForm({ kind: 'pulse', value: '1', duration: '2', every: '1' }), { name: 'x', kinds: ['pulse'] }).errors.every).toBeTruthy();
    expect(parseSeriesText('0 1\n0 2').error).toMatch(/increase/);
    expect(parseForcing(forcingForm({ kind: 'series', series: '0 1\n10 2', outside: 'periodic', seriesPeriod: '5' }), { name: 'x', kinds: ['series'] }).errors.seriesPeriod).toBeTruthy();
    // not offered here
    expect(parseForcing(forcingForm({ kind: 'pulse' }), { name: 'Wind', kinds: ['constant'] }).forcing).toBeNull();
    // physics: wind ≥ 0, salinity > 0 and continuous
    expect(parseForcing(forcingForm({ kind: 'seasonal', mean: '3', amplitude: '4', peakDay: '0' }), { name: 'Wind', kinds: ['seasonal'], min: 0 }).errors.kind).toMatch(/≥ 0/);
    expect(
      parseForcing(forcingForm({ kind: 'series', series: '0 30\n10 31', interpolation: 'step' }), { name: 'Salinity', kinds: ['series'], continuous: true, positive: true }).errors.kind,
    ).toMatch(/continuously/);
  });

  it('parse residence-time lists for the flushing comparison', () => {
    expect(parseSweep('90, 1; 7 30 7')).toEqual({ values: [1, 7, 30, 90], error: null });
    expect(parseSweep('1, 0').error).toBeTruthy();
    expect(parseSweep('').error).toBeTruthy();
  });
});

describe('water forms', () => {
  const air = { xCO2: 420, pressureAtm: 1 };
  it('any engine pair gives the TA and DIC of the engine', () => {
    const form: WaterForm = { ...DEFAULT_WATER, pair: ['pH', 'alkalinity'], values: { ...DEFAULT_WATER.values, pH: '8.05', alkalinity: '2300' }, phosphate: '1', silicate: '10' };
    const p = parseWater(form, { options: SEACARB, atmosphere: air });
    const ref = solve(
      { temperature: 15, salinity: 35, pressure: 0, totalPhosphate: 1, totalSilicate: 10, totalAmmonia: 0, totalSulfide: 0, par1: { type: 'pH', value: 8.05 }, par2: { type: 'alkalinity', value: 2300 } },
      SEACARB,
    ).input;
    expect(p.error).toBeNull();
    expect(p.water!.alkalinity).toBe(ref.alkalinity);
    expect(p.water!.dic).toBe(ref.dic);
    expect(p.water!.phosphate).toBe(1);
  });

  it('"start at air equilibrium" leaves no disequilibrium at the box starting temperature', () => {
    const p = parseWater({ ...DEFAULT_WATER, equilibrate: true }, { options: SEACARB, atmosphere: air, boxTemperature: 20 });
    expect(p.water!.temperature).toBe(20);
    expect(Math.abs(potentialUptake(p.water!, air, SEACARB))).toBeLessThan(1e-9);
    expect(p.info!.dicFromPair).toBe(2080);
  });

  it('rejects impossible values and reports engine failures', () => {
    expect(parseWater({ ...DEFAULT_WATER, values: { ...DEFAULT_WATER.values, dic: '-1' } }, { options: SEACARB, atmosphere: air }).errors.dic).toBeTruthy();
    expect(parseWater({ ...DEFAULT_WATER, phosphate: 'x' }, { options: SEACARB, atmosphere: air }).errors.phosphate).toBeTruthy();
    const bad = parseWater({ ...DEFAULT_WATER, pair: ['pH', 'dic'], values: { ...DEFAULT_WATER.values, pH: '8', dic: '0' } }, { options: SEACARB, atmosphere: air });
    expect(bad.water === null || bad.error === null).toBe(true);
  });
});

function scenarioWithPulse(patch: Partial<ScenarioForm> = {}): ScenarioForm {
  return {
    ...structuredCloneScenario(BLANK_SCENARIO),
    duration: '20',
    outputStep: '0.5',
    processes: [newProcess('caco3_precipitation', { uid: 't1', rate: forcingForm({ kind: 'pulse', value: '50', start: '1', duration: '0.2' }) })],
    ...patch,
  };
}

describe('building the box configuration', () => {
  it('invalidates only the run affected by an edit', () => {
    const form = scenarioWithPulse({ closed: false, residenceTime: '3', sweep: '2, 5' });
    function keys(patch: Partial<ScenarioForm> = {}) {
      const edited = { ...form, ...patch };
      const single = buildBoxConfig(edited, CTX);
      const sweep = buildFlushingComparison(edited, CTX);
      return { single: runKey(single.config), sweep: runKey(sweep.config, sweep.values) };
    }

    const original = keys();
    const times = keys({ sweep: '2, 7' });
    expect(times.single).toBe(original.single);
    expect(times.sweep).not.toBe(original.sweep);
    const residence = keys({ residenceTime: '12' });
    expect(residence.single).not.toBe(original.single);
    expect(residence.sweep).toBe(original.sweep);
    expect(keys({ sweep: '5.0 2 2', name: 'Renamed' })).toEqual(original);
    const depth = keys({ depth: '4' });
    expect(depth.single).not.toBe(original.single);
    expect(depth.sweep).not.toBe(original.sweep);
    expect(buildFlushingComparison({ ...form, sweep: '0' }, CTX).config).toBeNull();
  });

  it('builds a configuration runBox accepts (closed and flushed)', () => {
    const closed = buildBoxConfig(scenarioWithPulse(), CTX);
    expect(closed.errors).toEqual({});
    expect(closed.problems).toEqual([]);
    expect(closed.config!.residenceTime).toBe(Infinity);
    expect(closed.config!.receiving).toBeUndefined();
    const r = runBox(closed.config!);
    expect(r.processes[0].realized * 1e6 / r.massPerArea).toBeCloseTo(10, 6); // 50 µmol/kg/d × 0.2 d
    const flushed = buildBoxConfig(scenarioWithPulse({ closed: false, residenceTime: '7' }), CTX);
    expect(flushed.config!.residenceTime).toBe(7);
    expect(flushed.config!.receiving).toMatchObject({ depth: 20, windSpeed: 7, timeAtSurface: 90 });
    // receiving water uses the box parameterisation without the box depth
    expect(flushed.config!.receiving!.gasTransfer).toEqual({ method: 'wanninkhof2014' });
    expect(() => runBox(flushed.config!)).not.toThrow();
  });

  it('an air pCO₂ override round-trips through the dry-air xCO₂ at the starting T and S', () => {
    const b = buildBoxConfig(scenarioWithPulse({ atmosphere: { mode: 'pCO2', xCO2: '0', pCO2: '397', pressureAtm: '1' } }), CTX);
    const x = b.config!.atmosphere.xCO2 as number;
    expect(atmosphericPCO2(x, 15, 35, 1)).toBeCloseTo(397, 10);
    expect(b.air!.pCO2).toBeCloseTo(397, 10);
  });

  it('a prescribed salinity sets the initial salinity to S(0)', () => {
    const b = buildBoxConfig(
      scenarioWithPulse({ salinityMode: 'prescribed', salinity: forcingForm({ kind: 'seasonal', mean: '30', amplitude: '1', peakDay: '0' }) }),
      CTX,
    );
    expect(b.config!.initial.salinity).toBeCloseTo(31, 12);
    expect(() => runBox(b.config!)).not.toThrow();
  });

  it('reports water field errors even when the air cannot be set', () => {
    const s = scenarioWithPulse({ atmosphere: { mode: 'pCO2', xCO2: '0', pCO2: '400', pressureAtm: '1' } });
    s.initial = { ...s.initial, temperature: 'warm' };
    const b = buildBoxConfig(s, CTX);
    expect(b.config).toBeNull();
    expect(b.errors['initial.temperature']).toBeTruthy();
  });

  it('reports field errors instead of building', () => {
    const b = buildBoxConfig(
      scenarioWithPulse({
        depth: '0',
        outputStep: '50',
        wind: forcingForm({ kind: 'constant', value: 'abc' }),
        processes: [newProcess('photosynthesis_nitrate', { uid: 'q', params: { C: '-3' } })],
      }),
      CTX,
    );
    expect(b.config).toBeNull();
    expect(Object.keys(b.errors).sort()).toEqual(['depth', 'outputStep', 'proc.q.param.C', 'wind.value']);
  });
});

describe('scenario files', () => {
  it('round-trip through JSON', () => {
    const s = scenarioWithPulse({ name: 'test', closed: false });
    const text = serializeScenario(s, { options: SEACARB, atmosphere: { xCO2: 420, pressureAtm: 1 } }, new Date('2026-12-02T00:00:00Z'));
    const back = parseScenarioFile(text);
    expect(back.scenario).toEqual(s);
    expect(back.warnings).toEqual([]);
    expect(back.savedOptions).toEqual(SEACARB);
    expect(back.savedAtmosphere).toEqual({ xCO2: 420, pressureAtm: 1 });
  });

  it('drop unknown processes with a warning and reject other files', () => {
    const s = scenarioWithPulse() as unknown as Record<string, unknown>;
    const raw = { ...s, processes: [...(s.processes as unknown[]), { processId: 'cold_fusion', rate: {} }], depth: 42 };
    const warnings: string[] = [];
    const clean = sanitizeScenario(raw, BLANK_SCENARIO, warnings);
    expect(clean.processes).toHaveLength(1);
    expect(clean.depth).toBe(BLANK_SCENARIO.depth);
    expect(warnings.join(' ')).toMatch(/cold_fusion/);
    // the replaced depth is listed too (it used to fall back silently)
    expect(warnings).toContain(`depth: 42 is not text; “${BLANK_SCENARIO.depth}” was used instead.`);
    expect(() => parseScenarioFile('{"kind":"other"}')).toThrow(/not a Time & exchange scenario/);
    expect(() => parseScenarioFile('not json')).toThrow(/JSON/);
  });
});

describe('series text with decimal commas or extra tokens (VALUI-4)', () => {
  it('rejects a third token instead of truncating it', () => {
    // a decimal-comma paste: "12,5" would otherwise split into 12 and 5 and be read as 12
    const tab = parseSeriesText('0\t12,5\n30\t18,7');
    expect(tab.error).toMatch(/Line 1: expected two numbers .*found 3.*decimal mark/);
    expect(tab.values).toEqual([]);
    expect(parseSeriesText('0,5 20\n1,5 22').error).toMatch(/found 3/);
    expect(parseSeriesText('0 1 2').error).toMatch(/found 3/);
    // comma-separated pairs with decimal points are unchanged, and a text header is still skipped
    expect(parseSeriesText('0, 12.5\n30, 18.7')).toEqual({ times: [0, 30], values: [12.5, 18.7] });
    expect(parseSeriesText('time (d), temperature (°C), note\n0; 12.5\n30; 18.7')).toEqual({ times: [0, 30], values: [12.5, 18.7] });
  });

  it('echoes what was read', () => {
    expect(describeSeries('0 12.5\n30 18.7', '°C')).toBe('2 points read, t = 0–30 d, values 12.5–18.7 °C');
    expect(describeSeries('0\t12,5')).toBeNull();
  });
});

describe('restoring the tab from browser storage (VALUI-11)', () => {
  it('reports what it could not restore instead of reverting silently', () => {
    expect(restoreState(null, SEACARB).warnings).toEqual([]);
    const fresh = restoreState(null, SEACARB);
    expect(fresh.form.presetId).toBe(SCENARIO_PRESETS[0].id);
    const s = scenarioWithPulse({ name: 'stored' });
    const ok = restoreState({ version: 1, scenario: s, baseline: null }, SEACARB);
    expect(ok.warnings).toEqual([]);
    expect(ok.form).toEqual(s);
    const withUnknown = restoreState(
      { version: 1, scenario: { ...s, processes: [...s.processes, { processId: 'cold_fusion', rate: {} }] } },
      SEACARB,
    );
    expect(withUnknown.warnings).toHaveLength(1);
    expect(withUnknown.warnings[0]).toMatch(/cold_fusion/);
    expect(withUnknown.form.processes).toHaveLength(1);
    const damaged = restoreState({ version: 7, scenario: 'x' }, SEACARB);
    expect(damaged.warnings[0]).toMatch(/could not be read/);
    const gone = restoreState({ version: 1, scenario: { ...s, presetId: 'retired_preset' } }, SEACARB);
    expect(gone.warnings[0]).toMatch(/retired_preset/);
    expect(gone.baseline).toBeNull();
  });
});

describe('Halloran horizons and the receiving-water background in the configuration', () => {
  it('passes the horizons inside the run as extra output times, and the background choice', () => {
    const b = buildBoxConfig(scenarioWithPulse({ closed: false, duration: '120' }), CTX);
    expect(b.config!.extraOutputTimes).toEqual([1, 7, 30, 91.3125]);
    expect(b.config!.receiving!.background).toBe('inSitu');
    const eq = buildBoxConfig(
      scenarioWithPulse({ closed: false, receiving: { ...BLANK_SCENARIO.receiving, background: 'airEquilibrium' } }),
      CTX,
    );
    expect(eq.config!.receiving!.background).toBe('airEquilibrium');
    const r = runBox(b.config!);
    for (const t of [1, 7]) expect(r.times).toContain(t);
  });

  it('a stored scenario without the background option restores to the in-situ background it was run with', () => {
    const s = scenarioWithPulse() as unknown as { receiving: Record<string, unknown> };
    const { background: _omit, ...older } = s.receiving;
    const clean = sanitizeScenario({ ...s, receiving: older }, BLANK_SCENARIO);
    expect(clean.receiving.background).toBe('inSitu');
    expect(sanitizeScenario({ ...s, receiving: { ...older, background: 'airEquilibrium' } }).receiving.background).toBe('airEquilibrium');
    expect(sanitizeScenario({ ...s, receiving: { ...older, background: 'sideways' } }).receiving.background).toBe('inSitu');
  });
});
