/**
 * Reef model tab, state logic (src/ui/modules/reef/state.ts):
 *   - the scenario the tab runs is exactly the preset plus the user's edits (same results as passing the values to the
 *     science core directly); MISSING parameters follow the median of an edited range, sourced values are kept;
 *   - localStorage and scenario files round-trip exactly, including ∞ (closed box), and invalid content is dropped with
 *     a warning (also shown when a stored session is restored);
 *   - distribution forms round-trip every preset distribution and reject invalid ones with clear messages, including
 *     ranges outside a parameter's limits and lists written with decimal commas;
 *   - share groups with fixed members summing to more than 1 and joint empirical groups with different resample n are
 *     reported before the Monte Carlo.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { REEF_PRESET_IDS, quantileOf, reefPreset, runReefModel, scenarioEngineOptions, type ReefParam } from '../src/models/reef';
import {
  DEFAULT_PRESET_ID,
  boundsText,
  buildScenario,
  decimalCommaSuspect,
  decodeDist,
  defaultState,
  distBoundsProblem,
  distToForm,
  formToDist,
  formatParamValue,
  kindsFor,
  parseNumberList,
  parseParamText,
  parseScenarioFile,
  presetState,
  resetParam,
  restoreState,
  sanitizeState,
  seedForm,
  serializeScenarioFile,
  setParamDist,
  setParamValue,
  toStorable,
  valueOutsideSupport,
  valueProblem,
  withinBounds,
  type ReefUiState,
} from '../src/ui/modules/reef/state';

const ATM = { xCO2: 420, pressureAtm: 1 };
const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;

const param = (s: ReefUiState, id: string): ReefParam => buildScenario(s).scenario.params.find((p) => p.id === id)!;
const roundTrip = (s: ReefUiState) => sanitizeState(JSON.parse(JSON.stringify(toStorable(s))));

describe('building the scenario', () => {
  it('the default state is the first preset, unedited', () => {
    const s = defaultState();
    expect(s.presetId).toBe(DEFAULT_PRESET_ID);
    const { scenario, problems } = buildScenario(s);
    expect(problems).toEqual([]);
    const preset = reefPreset(DEFAULT_PRESET_ID);
    expect(scenario.params.map((p) => [p.id, p.value, p.dist])).toEqual(preset.params.map((p) => [p.id, p.value, p.dist]));
    expect(scenario.mode).toBe(preset.mode);
    expect(scenario.switches).toEqual(preset.switches);
  });

  it('a value edit gives exactly the result of passing that value to the science core', () => {
    const s = setParamValue(defaultState(), 'f_cf', 0.3);
    expect(s.edits.f_cf).toEqual({ value: 0.3 });
    const built = buildScenario(s).scenario;
    const preset = reefPreset(DEFAULT_PRESET_ID);
    const a = runReefModel({ scenario: built, options: T23, atmosphere: ATM, detail: false });
    const b = runReefModel({ scenario: preset, options: T23, atmosphere: ATM, values: { f_cf: 0.3 }, detail: false });
    expect(a.atmospheric.L4).toBe(b.atmospheric.L4);
    expect(a.atmospheric.L7).toBe(b.atmospheric.L7);
    // setting the preset value again removes the edit
    const back = setParamValue(s, 'f_cf', preset.params.find((p) => p.id === 'f_cf')!.value);
    expect(back.edits).toEqual({});
  });

  it('distribution edits: MISSING → median of the new range; sourced values are kept; a user value survives', () => {
    let s = defaultState();
    s = setParamDist(s, 'f_cf', { kind: 'uniform', min: 0.2, max: 0.6 }, param(s, 'f_cf'));
    expect(param(s, 'f_cf').value).toBeCloseTo(0.4, 14);
    s = setParamDist(s, 'h', { kind: 'uniform', min: 1, max: 3.5 }, param(s, 'h'));
    expect(param(s, 'h').value).toBe(2);
    expect(param(s, 'h').dist).toEqual({ kind: 'uniform', min: 1, max: 3.5 });
    s = setParamValue(s, 'tau_res', 12);
    s = setParamDist(s, 'tau_res', { kind: 'loguniform', min: 5, max: 50 }, param(s, 'tau_res'));
    expect(param(s, 'tau_res').value).toBe(12);
    s = resetParam(s, 'tau_res');
    expect(s.edits.tau_res).toBeUndefined();
    expect(param(s, 'tau_res').value).toBe(reefPreset(DEFAULT_PRESET_ID).params.find((p) => p.id === 'tau_res')!.value);
  });

  it('empirical (core-mode) values: the central value follows the mean unless the user set it', () => {
    let s = presetState('fodrie2017-intertidal');
    s = setParamDist(s, 'B_inorg', { kind: 'empirical', values: [1, 2, 3, 4, 5, 6, 7], group: 'coreReef' }, param(s, 'B_inorg'));
    expect(param(s, 'B_inorg').value).toBe(4);
    s = setParamValue(s, 'B_inorg', 10);
    s = setParamDist(s, 'B_inorg', { kind: 'empirical', values: [1, 1, 1, 1, 1, 1, 1], group: 'coreReef' }, param(s, 'B_inorg'));
    expect(param(s, 'B_inorg').value).toBe(10);
    // a joint group with different lengths is reported (the Monte Carlo would fail)
    const bad = setParamDist(s, 'B_org', { kind: 'empirical', values: [1, 2], group: 'coreReef' }, param(s, 'B_org'));
    expect(buildScenario(bad).problems.map((p) => p.message).join(' ')).toMatch(/same number of entries/);
  });

  it('mode, switches and the box area fraction reach the scenario', () => {
    const s: ReefUiState = { ...defaultState(), mode: 'core', switches: { ...defaultState().switches, teamAlgorithm: true, gasTransfer: { mode: 'wind', method: 'ho2006' } }, boxAreaFraction: 0.01 };
    const sc = buildScenario(s).scenario;
    expect(sc.mode).toBe('core');
    expect(sc.switches.teamAlgorithm).toBe(true);
    expect(sc.switches.gasTransfer).toEqual({ mode: 'wind', method: 'ho2006' });
    expect(sc.box.areaFraction).toBe(0.01);
    expect(() => runReefModel({ scenario: sc, options: T23, atmosphere: ATM })).not.toThrow();
  });
});

describe('persistence', () => {
  it('localStorage round trip keeps every edit, including ∞', () => {
    let s = defaultState();
    s = setParamValue(s, 'tau_res', Infinity);
    s = setParamDist(s, 'k600', { kind: 'triangular', min: 1, mode: 3, max: 6 }, param(s, 'k600'));
    s = { ...s, psiOverride: 'pernet', boxAreaFraction: 0.002, mc: { draws: 500, seed: 7 }, display: { unit: 'tCO2', basis: 'structure' } };
    const back = roundTrip(s);
    expect(back.warnings).toEqual([]);
    expect(back.state).toEqual(s);
    expect(param(back.state, 'tau_res').value).toBe(Infinity);
  });

  it('presets with ∞ values (closed Chen mesocosms) round-trip without spurious edits', () => {
    const s = presetState('chen2025-oy2.0');
    expect(param(s, 'tau_res').value).toBe(Infinity);
    const back = roundTrip(s);
    expect(back.state.edits).toEqual({});
    const file = parseScenarioFile(serializeScenarioFile(s, buildScenario(s).scenario, { options: T23, atmosphere: ATM }));
    expect(file.state.edits).toEqual({});
    expect(file.warnings).toEqual([]);
  });

  it('invalid stored content is dropped with a warning', () => {
    const { state, warnings } = sanitizeState({
      presetId: 'tomasetti2023-sr2',
      mode: 'nonsense',
      switches: { gasTransfer: { mode: 'wind', method: 'unknown' }, allometry: 'nope' },
      edits: {
        not_a_param: { value: 1 },
        f_cf: { value: 2 },
        h: { dist: { kind: 'uniform', min: 3, max: 1 } },
        k600: { dist: { kind: 'loguniform', min: 1, max: 9 } },
        tau_res: { value: 'Infinity' },
      },
      boxAreaFraction: 5,
      mc: { draws: 3, seed: -1 },
    });
    expect(state.presetId).toBe('tomasetti2023-sr2');
    expect(state.mode).toBe('mechanistic');
    expect(state.switches.allometry).toBe('tomasetti2023');
    expect(state.edits.not_a_param).toBeUndefined();
    expect(state.edits.f_cf).toBeUndefined();
    expect(state.edits.h).toBeUndefined();
    expect(state.edits.k600).toEqual({ dist: { kind: 'loguniform', min: 1, max: 9 } });
    expect(state.edits.tau_res).toEqual({ value: Infinity });
    expect(state.boxAreaFraction).toBeNull();
    expect(state.mc).toEqual({ draws: 2000, seed: 1 });
    expect(warnings.length).toBeGreaterThanOrEqual(6);
    expect(sanitizeState({ presetId: 'missing-preset' }).state.presetId).toBe(DEFAULT_PRESET_ID);
  });

  it('scenario files reproduce every parameter exactly, even without an edit list', () => {
    let s = presetState('fodrie2017-fringing');
    s = setParamValue(s, 'f_diss', 0.25);
    s = setParamDist(s, 'S', { kind: 'normal', mean: 25, sd: 3, min: 15, max: 35 }, param(s, 'S'));
    s = { ...s, switches: { ...s.switches, psiFodrie: 'computed', shellToC: 'stoichiometric' } };
    const scenario = buildScenario(s).scenario;
    const text = serializeScenarioFile(s, scenario, { options: T23, atmosphere: ATM });
    const imp = parseScenarioFile(text);
    expect(imp.warnings).toEqual([]);
    expect(imp.state.switches).toEqual(s.switches);
    const a = runReefModel({ scenario, options: T23, atmosphere: ATM, detail: false });
    const b = runReefModel({ scenario: buildScenario(imp.state).scenario, options: T23, atmosphere: ATM, detail: false });
    expect(b.atmospheric).toEqual(a.atmospheric);
    // the full parameter list alone is enough: drop the edit list
    const raw = JSON.parse(text);
    delete raw.edits;
    raw.parameters.find((p: { id: string }) => p.id === 'f_cf').value = 0.125;
    const imp2 = parseScenarioFile(JSON.stringify(raw));
    expect(param(imp2.state, 'f_diss').value).toBe(0.25);
    expect(param(imp2.state, 'f_cf').value).toBe(0.125);
    expect(param(imp2.state, 'S').dist).toEqual({ kind: 'normal', mean: 25, sd: 3, min: 15, max: 35 });
  });

  it('scenario files carry the anomaly-tool inputs when given', () => {
    const s = defaultState();
    const extra = { anomalyTools: { kernel: { G: '30' }, n: '500' } };
    const imp = parseScenarioFile(serializeScenarioFile(s, buildScenario(s).scenario, null, new Date(0), extra));
    expect(imp.anomalyTools).toEqual(extra.anomalyTools);
    expect(imp.savedAt).toBe('1970-01-01T00:00:00.000Z');
    expect(parseScenarioFile(serializeScenarioFile(s, buildScenario(s).scenario, null)).anomalyTools).toBeNull();
  });

  it('rejects files that are not reef scenarios', () => {
    expect(() => parseScenarioFile('{')).toThrow(/not valid JSON/);
    expect(() => parseScenarioFile(JSON.stringify({ format: 'something-else', version: 1 }))).toThrow(/Not a reef scenario/);
    expect(() => parseScenarioFile(JSON.stringify({ format: 'wcs.reef.scenario', version: 99 }))).toThrow(/version/);
  });
});

describe('number text and distribution forms', () => {
  it('parses and formats central values (∞ only where meaningful)', () => {
    expect(parseParamText('∞', true)).toBe(Infinity);
    expect(parseParamText('infinity', true)).toBe(Infinity);
    expect(parseParamText('∞', false)).toBeNaN();
    expect(parseParamText('−2.5', false)).toBe(-2.5);
    expect(parseParamText('', false)).toBeNaN();
    expect(parseParamText('1e-3', false)).toBe(0.001);
    expect(formatParamValue(Infinity)).toBe('∞');
    expect(formatParamValue(-0.25)).toBe('−0.25');
    for (const x of [0.10536051565782628, 1028, 2098.2333333, 1.28e-5, 3.6e8]) {
      expect(Math.abs(parseParamText(formatParamValue(x), false) / x - 1)).toBeLessThan(1e-6);
    }
    const preset = reefPreset(DEFAULT_PRESET_ID);
    const fcf = preset.params.find((p) => p.id === 'f_cf')!;
    expect(valueProblem(fcf, 1.2)).toMatch(/≤ 1/);
    expect(valueProblem(fcf, Infinity)).toMatch(/finite/);
    expect(valueProblem(preset.params.find((p) => p.id === 'tau_res')!, Infinity)).toBeNull();
  });

  it('every preset distribution survives the form unchanged (same quantiles)', () => {
    for (const id of REEF_PRESET_IDS) {
      const s = reefPreset(id);
      for (const p of s.params) {
        const r = formToDist(distToForm(p.dist), p.id);
        expect(r.error, `${id}/${p.id}`).toBeNull();
        const q = { ...p, dist: r.dist! };
        for (const prob of [0.025, 0.3, 0.5, 0.9]) {
          const a = quantileOf(p, prob, s.params);
          const b = quantileOf(q, prob, s.params.map((x) => (x.id === p.id ? q : x)));
          if (Number.isNaN(a)) expect(b).toBeNaN();
          else expect(b, `${id}/${p.id} p=${prob}`).toBe(a);
        }
      }
    }
  });

  it('rejects invalid distributions with a message and seeds valid forms for every kind offered', () => {
    expect(formToDist({ ...distToForm({ kind: 'uniform', min: 0, max: 1 }), a: '2' }).error).toMatch(/min < max/);
    expect(formToDist({ ...distToForm({ kind: 'loguniform', min: 1, max: 2 }), a: '0' }).error).toMatch(/0 < min/);
    expect(formToDist({ ...distToForm({ kind: 'normal', mean: 0, sd: 1 }), b: 'x' }).error).toMatch(/not a finite number/);
    expect(formToDist({ ...distToForm({ kind: 'empirical', values: [1, 2] }), values: '1, a' }).error).toMatch(/Values/);
    expect(formToDist(distToForm({ kind: 'normal', mean: 5, sd: 1, min: 0 })).dist).toEqual({ kind: 'normal', mean: 5, sd: 1, min: 0 });
    const s = reefPreset(DEFAULT_PRESET_ID);
    for (const p of s.params) {
      for (const k of kindsFor(p, p)) {
        const r = formToDist(seedForm(k, p, s.params, p), p.id);
        if (k === 'loguniform' && !(p.value > 0)) continue;
        expect(r.error, `${p.id} → ${k}`).toBeNull();
      }
    }
    expect(kindsFor(s.params.find((p) => p.id === 'w_aer')!, undefined)).toEqual(['dirichlet', 'fixed']);
    expect(() => decodeDist({ kind: 'beta', alpha: 0, beta: 1 }, 'x')).toThrow(/α, β > 0/);
  });

  it('flags a central value outside its own distribution', () => {
    const s = reefPreset(DEFAULT_PRESET_ID);
    const p = s.params.find((x) => x.id === 'f_cf')!;
    expect(valueOutsideSupport(p, s.params)).toBe(false);
    expect(valueOutsideSupport({ ...p, value: 1.5 }, s.params)).toBe(true);
    for (const id of REEF_PRESET_IDS) {
      const sc = reefPreset(id);
      const outside = sc.params.filter((x) => valueOutsideSupport(x, sc.params)).map((x) => x.id);
      expect(outside, id).toEqual([]);
    }
  });

  it('the engine options a preset recommends exist', () => {
    for (const id of REEF_PRESET_IDS) expect(scenarioEngineOptions(reefPreset(id))).toBeTruthy();
  });
});

describe('VALUI-3: distributions must stay inside a parameter’s limits', () => {
  it('a range typed in % for a 0–1 fraction is a problem; the preset value and distribution stay in use', () => {
    const s0 = presetState('tomasetti2023-sr1');
    const preset = param(s0, 'f_live');
    expect(preset.value).toBe(0.5);
    const s = setParamDist(s0, 'f_live', { kind: 'uniform', min: 0, max: 100 }, preset);
    const built = buildScenario(s);
    const pr = built.problems.find((p) => p.id === 'f_live');
    expect(pr?.message).toMatch(/outside this parameter’s limits/);
    expect(pr?.message).toMatch(/not in %/);
    const p = built.scenario.params.find((x) => x.id === 'f_live')!;
    expect(p.value).toBe(0.5);
    expect(p.dist).toEqual(preset.dist);
    // the deterministic run is the preset's
    const a = runReefModel({ scenario: built.scenario, options: T23, atmosphere: ATM, detail: false });
    const b = runReefModel({ scenario: buildScenario(s0).scenario, options: T23, atmosphere: ATM, detail: false });
    expect(a.atmospheric.L4).toBe(b.atmospheric.L4);
  });

  it('the distribution form checks the limits when it is given them', () => {
    const bounds = { min: 0, max: 1 };
    const form = distToForm({ kind: 'uniform', min: 0.5, max: 3 });
    expect(formToDist(form, 'f_live', bounds).error).toMatch(/0\.5 to 3, outside this parameter’s limits \(0 to 1\)/);
    expect(formToDist(form, 'f_live').error).toBeNull(); // no limits given: the distribution itself is valid
    expect(formToDist(distToForm({ kind: 'normal', mean: 0.5, sd: 0.5 }), 'f_resp', bounds).error).toMatch(/untruncated normal/);
    expect(formToDist(distToForm({ kind: 'normal', mean: 0.5, sd: 0.5, min: 0, max: 1 }), 'f_resp', bounds).error).toBeNull();
    expect(formToDist(distToForm({ kind: 'uniform', min: -1, max: 1 }), 'f_diss', bounds).error).toMatch(/−1 to 1/);
    expect(formToDist(distToForm({ kind: 'lognormal', mean: 0.5, sd: 0.2 }), 'f', bounds).error).toMatch(/lognormal/);
    expect(formToDist(distToForm({ kind: 'beta', alpha: 2, beta: 2 }), 'f', bounds).error).toBeNull();
    expect(formToDist(distToForm({ kind: 'empirical', values: [0.2, 1.4] }), 'f', bounds).error).toMatch(/0\.2 to 1\.4/);
    // a normal truncated on one side only is tested at mean ∓ 4 SD on the other
    expect(distBoundsProblem({ min: 0 }, { kind: 'normal', mean: 2750, sd: 27 })).toBeNull();
    expect(distBoundsProblem({ min: 0 }, { kind: 'normal', mean: 1, sd: 0.3 })).toMatch(/untruncated/);
    expect(distBoundsProblem({ min: 0 }, { kind: 'normal', mean: 1, sd: 0.3, min: 0 })).toBeNull();
    expect(distBoundsProblem({ min: 0, max: 1 }, { kind: 'dirichlet', group: 'g', weight: 1 })).toBeNull();
    expect(distBoundsProblem({ min: 0, max: 1 }, { kind: 'fixed' })).toBeNull();
  });

  it('every preset distribution lies inside its parameter’s limits (Chen TA_amb included)', () => {
    for (const id of REEF_PRESET_IDS) {
      for (const p of reefPreset(id).params) expect(distBoundsProblem(p, p.dist), `${id}/${p.id}`).toBeNull();
    }
    const chen = reefPreset('chen2025-oy2.0').params.find((p) => p.id === 'TA_amb')!;
    expect(chen.dist.kind).toBe('normal');
  });

  it('a stored or imported distribution outside the limits is dropped with a warning', () => {
    const { state, warnings } = sanitizeState({ presetId: 'tomasetti2023-sr1', edits: { f_live: { dist: { kind: 'uniform', min: 0, max: 100 } } } });
    expect(state.edits.f_live).toBeUndefined();
    expect(warnings.join(' ')).toMatch(/f_live.*outside this parameter’s limits.*preset distribution is used/);
    expect(param(state, 'f_live').dist).toEqual(reefPreset('tomasetti2023-sr1').params.find((p) => p.id === 'f_live')!.dist);
    // the same through a scenario file's full parameter list
    const s = presetState('tomasetti2023-sr1');
    const raw = JSON.parse(serializeScenarioFile(s, buildScenario(s).scenario, null));
    raw.parameters.find((p: { id: string }) => p.id === 'f_resp').dist = { kind: 'normal', mean: 0.5, sd: 0.5 };
    const imp = parseScenarioFile(JSON.stringify(raw));
    expect(imp.warnings.join(' ')).toMatch(/f_resp.*untruncated normal/);
    expect(param(imp.state, 'f_resp').dist).toEqual({ kind: 'uniform', min: 0, max: 1 });
  });
});

describe('R2: exclusive lower limits and seeds after Fixed', () => {
  const pos = { min: 0, minExclusive: true };

  it('a limit "> 0" rejects ranges that reach 0, not a lognormal (which only approaches it)', () => {
    expect(distBoundsProblem(pos, { kind: 'uniform', min: 0, max: 1 })).toBe('The distribution reaches 0 to 1, outside this parameter’s limits (> 0). The range must start above 0, not at it.');
    expect(distBoundsProblem(pos, { kind: 'uniform', min: 1e-9, max: 1 })).toBeNull();
    expect(distBoundsProblem(pos, { kind: 'uniform', min: -1, max: 1 })).toMatch(/reaches −1 to 1, outside this parameter’s limits \(> 0\)\.$/);
    expect(distBoundsProblem(pos, { kind: 'normal', mean: 1, sd: 0.3, min: 0 })).toMatch(/must start above 0/);
    expect(distBoundsProblem(pos, { kind: 'normal', mean: 1, sd: 0.3 })).toMatch(/untruncated normal .*: truncate it above 0\.$/);
    expect(distBoundsProblem(pos, { kind: 'normal', mean: 2, sd: 0.3 })).toBeNull();
    expect(distBoundsProblem(pos, { kind: 'lognormal', mean: 2, sd: 1 })).toBeNull();
    expect(distBoundsProblem({ min: 0.01 }, { kind: 'lognormal', mean: 2, sd: 1 })).toMatch(/lognormal reaches from 0/); // unchanged (registry h)
    expect(distBoundsProblem({ min: 0 }, { kind: 'uniform', min: 0, max: 1 })).toBeNull(); // inclusive limits unchanged
    expect(distBoundsProblem({ min: 0, max: 1, minExclusive: true }, { kind: 'uniform', min: 0.5, max: 2 })).toMatch(/limits \(> 0 and ≤ 1\)/);
    expect(formToDist(distToForm({ kind: 'uniform', min: 0, max: 1 }), 'u', pos).error).toMatch(/\(> 0\)/);
  });

  it('withinBounds and boundsText', () => {
    expect(withinBounds(pos, 0)).toBe(false);
    expect(withinBounds(pos, 1e-12)).toBe(true);
    expect(withinBounds({ min: 0 }, 0)).toBe(true);
    expect(withinBounds({ min: 0, max: 1 }, 1.5)).toBe(false);
    expect(withinBounds({}, Number.NaN)).toBe(false);
    expect(boundsText(pos)).toBe('> 0');
    expect(boundsText({ min: 0, max: 1 })).toBe('0 to 1');
    expect(boundsText({})).toBe('−∞ to ∞');
  });

  it('seeds stay inside an exclusive limit; a fixed parameter without a value seeds from its original range, not around 0', () => {
    const base: ReefParam = { id: 'u', label: 'u', symbol: 'u', unit: '', group: 'site', value: 2, dist: { kind: 'loguniform', min: 0.2, max: 20 }, source: '', status: 'SS', note: '' };
    const fixedNoValue: ReefParam = { ...base, value: Number.NaN, dist: { kind: 'fixed' } };
    for (const kind of ['uniform', 'normal', 'lognormal', 'triangular', 'beta'] as const) {
      const r = formToDist(seedForm(kind, fixedNoValue, [fixedNoValue], base, pos), 'u', pos);
      expect(r.error, kind).toBeNull();
      expect(quantileOf({ ...base, dist: r.dist! }, 0.5), kind).toBeGreaterThan(0.5); // the original's median is 2
    }
    // with a central value: ±10% around it, an untruncated normal where its 4-SD tail stays above the limit
    const fixed2: ReefParam = { ...base, dist: { kind: 'fixed' } };
    expect(seedForm('uniform', fixed2, [fixed2], base, pos)).toMatchObject({ a: '1.8', b: '2.2' });
    expect(seedForm('normal', fixed2, [fixed2], base, pos)).toMatchObject({ a: '2', c: '' });
    // from the 95% range of log-uniform 0.2–20 (0.2244–17.83, median 2) the 4-SD tail reaches 0: truncated at its lower end
    expect(seedForm('normal', base, [base], base, pos).c).toBe('0.224404');
    // the main editor's seeds (inclusive limits) are unchanged: a normal is truncated at the limit
    expect(seedForm('normal', fixed2, [fixed2], { ...base, min: 0 }, { min: 0 }).c).toBe('0');
  });
});

describe('VALUI-4: decimal commas in value lists', () => {
  it('a list that uses decimal commas is rejected, not read as more values', () => {
    expect(parseNumberList('0,6; 0,7; 0,8')).toBeNull();
    expect(parseNumberList('0,6\n0,7\n0,8')).toBeNull();
    expect(parseNumberList('0,6\t0,7')).toBeNull();
    expect(parseNumberList('0,6 0,7')).toBeNull();
    expect(parseNumberList('1,2,3')).toEqual([1, 2, 3]);
    expect(parseNumberList('0.6; 0.7')).toEqual([0.6, 0.7]);
    expect(parseNumberList('0.6, 0.7, −1.5')).toEqual([0.6, 0.7, -1.5]);
    expect(parseNumberList(' 1,2,3 \n')).toEqual([1, 2, 3]);
    expect(decimalCommaSuspect('1, 2, 3')).toBe(false);
    const err = formToDist({ ...distToForm({ kind: 'empirical', values: [1, 2] }), values: '0,6; 0,7; 0,8' }).error;
    expect(err).toMatch(/decimal comma/);
    expect(err).toMatch(/point as the decimal mark/);
    // every preset list still round-trips (written with ", ")
    for (const id of REEF_PRESET_IDS) {
      for (const p of reefPreset(id).params) {
        if (p.dist.kind === 'empirical') expect(parseNumberList(distToForm(p.dist).values), `${id}/${p.id}`).toEqual(p.dist.values);
      }
    }
  });
});

describe('REEF-11: share groups and joint empirical groups are checked before the Monte Carlo', () => {
  it('fixed shares of a group that sum to more than 1 are a problem', () => {
    let s = presetState('tomasetti2023-sr1');
    s = setParamDist(s, 'w_aer', { kind: 'fixed' }, param(s, 'w_aer'));
    s = setParamValue(s, 'w_aer', 0.8);
    s = setParamDist(s, 'w_den', { kind: 'fixed' }, param(s, 'w_den'));
    s = setParamValue(s, 'w_den', 0.5);
    const msgs = buildScenario(s).problems.map((p) => p.message).join(' ');
    expect(msgs).toMatch(/sum to 1\.3, more than 1/);
    // one fixed share is fine (the others fill the remainder)
    const ok = setParamValue(setParamDist(presetState('tomasetti2023-sr1'), 'w_aer', { kind: 'fixed' }, param(presetState('tomasetti2023-sr1'), 'w_aer')), 'w_aer', 0.5);
    expect(buildScenario(ok).problems).toEqual([]);
  });

  it('a resample n set on one member of a joint empirical group only is a problem', () => {
    const s0 = presetState('fodrie2017-intertidal');
    const org = param(s0, 'B_org');
    const s = setParamDist(s0, 'B_org', { ...(org.dist as { kind: 'empirical'; values: number[]; group?: string }), resample: 7 }, org);
    expect(buildScenario(s).problems.map((p) => p.message).join(' ')).toMatch(/same "resample n"/);
    // the same resample on both members is consistent
    const inorg = param(s, 'B_inorg');
    const both = setParamDist(s, 'B_inorg', { ...(inorg.dist as { kind: 'empirical'; values: number[]; group?: string }), resample: 7 }, inorg);
    expect(buildScenario(both).problems).toEqual([]);
  });
});

describe('VALUI-11: a restored session reports what it dropped', () => {
  it('nothing stored gives no warning; dropped content does', () => {
    expect(restoreState(undefined)).toEqual({ state: defaultState(), warnings: [] });
    expect(restoreState(null).warnings).toEqual([]);
    const r = restoreState({ presetId: 'tomasetti2023-sr2', edits: { not_a_param: { value: 1 }, f_cf: { value: 2 } } });
    expect(r.state.presetId).toBe('tomasetti2023-sr2');
    expect(r.warnings.length).toBe(2);
    expect(r.warnings.join(' ')).toMatch(/not_a_param/);
    expect(restoreState(toStorable(defaultState())).warnings).toEqual([]);
  });
});
