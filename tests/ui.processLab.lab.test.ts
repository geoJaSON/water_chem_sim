/**
 * Process lab (Module 2 UI logic, src/ui/modules/processLab/logic): replay of serializable steps through the
 * processes ledger, temperature steps, combined (split) steps, buried sulfur and its re-oxidation, previews (exact and
 * linear committed exchange, per-kg basis of mixing steps), mixing end-members at air equilibrium, the split of a
 * mixing step's committed change, calcium of the starting water and end-members, failure handling, and the
 * starting-water / atmosphere forms.
 */
import { describe, expect, it } from 'vitest';
import { atmosphericPCO2, DEFAULT_OPTIONS, getConstants, solve, stateFromTADIC } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { chemistry, engineNutrients, equilibriumDIC, fastChemistry, getProcess, makeWaterState, potentialUptake, type WaterState } from '../src/processes';
import {
  abovePrecipitationPH,
  applyAction,
  committedAir,
  equilibriumInfo,
  extentLimits,
  labTotals,
  ledgerCsvRows,
  previewAction,
  runLab,
  startStep,
  type LabAction,
  type LabContext,
} from '../src/ui/modules/processLab/logic/lab';
import {
  CARD_DEFS,
  cardAction,
  cardParamDefs,
  cardParams,
  defaultCardSettings,
  mixFractionHint,
  processCardAction,
} from '../src/ui/modules/processLab/logic/palette';
import { END_MEMBER_PRESETS, shinnecockControlMean, WATER_PRESETS } from '../src/ui/modules/processLab/logic/presets';
import {
  buildWater,
  defaultAtmosphereForm,
  formFromPreset,
  formMatchesPreset,
  resolveAtmosphere,
  waterFromValues,
  type WaterForm,
} from '../src/ui/modules/processLab/logic/water';
import { TOMASETTI_TABLE5 } from '../src/data/tomasetti2023';

const options = DEFAULT_OPTIONS;
const atmosphere = { xCO2: 420, pressureAtm: 1 };
const ctx: LabContext = { options, atmosphere };

const water = (() => {
  const w = makeWaterState({
    temperature: 20,
    salinity: 33,
    alkalinity: 2250,
    dic: 2000,
    nitrate: 10,
    ammonium: 2,
    phosphate: 1,
    silicate: 5,
    oxygen: 230,
  });
  return { ...w, dic: equilibriumDIC(w, atmosphere, options) };
})();

describe('replay through the processes ledger', () => {
  it('calcification then full equilibration: committed is fixed by the closed step and realised by equilibration', () => {
    const actions: LabAction[] = [
      { kind: 'process', processId: 'caco3_precipitation', extent: 40 },
      { kind: 'equilibrate', fraction: 1 },
    ];
    const run = runLab(water, actions, ctx);
    expect(run.failed).toBeUndefined();
    expect(run.steps).toHaveLength(3);
    const [s0, s1, s2] = run.steps;
    expect(Math.abs(committedAir(s0))).toBeLessThan(1e-9); // starts at equilibrium
    // closed step: nothing exchanged yet, but a release is committed
    expect(s1.change.air).toBe(0);
    expect(committedAir(s1)).toBeLessThan(0);
    // equilibration realises exactly what was committed
    expect(s2.cumulative.air).toBeCloseTo(committedAir(s1), 9);
    expect(committedAir(s2)).toBeCloseTo(committedAir(s1), 9);
    expect(Math.abs(s2.potentialUptake)).toBeLessThan(1e-9);
    // the release per mol CaCO3 is close to psi (finite step slightly larger)
    const psi = chemistry(water, options).buffers.psi;
    expect(-s2.cumulative.air / 40).toBeGreaterThan(psi);
    expect(-s2.cumulative.air / 40 / psi - 1).toBeLessThan(0.01);
    // stored-carbon ledger
    expect(s2.cumulative.caco3).toBeCloseTo(40, 12);
    const totals = labTotals(run);
    expect(Math.abs(totals.closure)).toBeLessThan(1e-9);
  });

  it('a temperature step keeps TA, DIC and the realised exchange, and recomputes the potential at the new T', () => {
    const run = runLab(water, [{ kind: 'temperature', temperature: 5 }], ctx);
    const s = run.steps[1];
    expect(s.state.alkalinity).toBe(water.alkalinity);
    expect(s.state.dic).toBe(water.dic);
    expect(s.state.temperature).toBe(5);
    expect(s.cumulative.air).toBe(0);
    expect(s.potentialUptake).toBeCloseTo(potentialUptake({ ...water, temperature: 5 }, atmosphere, options), 10);
    // cooling raises CO2 solubility: the water would now take up CO2
    expect(s.potentialUptake).toBeGreaterThan(0);
  });

  it('rejects temperatures outside the supported range', () => {
    const run = runLab(water, [{ kind: 'temperature', temperature: 60 }], ctx);
    expect(run.failed?.actionIndex).toBe(0);
    expect(run.steps).toHaveLength(1);
  });

  it('a split sulfate-reduction step equals its two registry steps, and books the buried sulfur', () => {
    const def = CARD_DEFS.find((c) => c.id === 'sulfate_reduction')!;
    const s = { ...defaultCardSettings(def), variant: 'split', pyriteFraction: '0.3', extent: '20' };
    const built = processCardAction(def, s);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const composite = runLab(water, [built.value], ctx).steps[1];
    const separate = runLab(
      water,
      [
        { kind: 'process', processId: 'sulfate_reduction_pyrite', extent: 6 },
        { kind: 'process', processId: 'sulfate_reduction', extent: 14 },
      ],
      ctx,
    ).steps[2];
    for (const k of ['alkalinity', 'dic', 'sulfide', 'sulfateExcess', 'ammonium', 'phosphate'] as const) {
      expect(composite.state[k]).toBeCloseTo(separate.state[k], 10);
    }
    // FeS2 pathway with Redfield organic matter: 2e/15 = 8/15 mol SO4 reduced (and S buried) per mol C
    expect(composite.reducedS.cumulative).toBeCloseTo((6 * 8) / 15, 12);
    expect(composite.cumulative.organic).toBeCloseTo(-20, 10);
  });

  it('stops at the first step that cannot be applied and explains why', () => {
    const noNitrate = { ...water, nitrate: 0 };
    const run = runLab(
      noNitrate,
      [
        { kind: 'process', processId: 'caco3_precipitation', extent: 10 },
        { kind: 'process', processId: 'denitrification', extent: 10 },
        { kind: 'equilibrate', fraction: 1 },
      ],
      ctx,
    );
    expect(run.steps).toHaveLength(2);
    expect(run.failed?.actionIndex).toBe(1);
    expect(run.failed?.message).toMatch(/Nitrate/);
  });

  it('mixing books imported carbon and the carbon account still closes', () => {
    const river = makeWaterState({ temperature: 15, salinity: 0.5, alkalinity: 900, dic: 950, oxygen: 280 });
    const run = runLab(
      water,
      [
        { kind: 'process', processId: 'photosynthesis_ammonium', extent: 1, params: { C: 1, N: 0, P: 0, zC: 0 } },
        { kind: 'mix', endMember: river, endMemberLabel: 'river', fractionCurrent: 0.7 },
        { kind: 'scale', factor: 1.02 },
        { kind: 'equilibrate', fraction: 0.5 },
      ],
      ctx,
    );
    expect(run.failed).toBeUndefined();
    const t = labTotals(run);
    expect(Math.abs(t.closure)).toBeLessThan(1e-8);
    expect(t.imported).toBeGreaterThan(0);
    expect(t.massFactor).toBeCloseTo(1 / 0.7 / 1.02, 12);
  });

  it('exports one CSV row per step with ASCII headers', () => {
    const run = runLab(water, [{ kind: 'process', processId: 'caco3_precipitation', extent: 10 }], ctx);
    const rows = ledgerCsvRows(run, { constantSet: 'test', pHScale: 'total', atmosphere: 'x' });
    expect(rows).toHaveLength(3);
    for (const h of rows[0]) expect(String(h)).toMatch(/^[\x20-\x7e]+$/);
  });
});

describe('previews', () => {
  const s0 = startStep(water, ctx);
  const eq = equilibriumInfo(water, ctx);

  it('report the same committed change as applying the step', () => {
    const action: LabAction = { kind: 'process', processId: 'caco3_precipitation', extent: 25 };
    const p = previewAction(s0, action, ctx, eq);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const after = applyAction(s0, action, ctx);
    expect(p.committedChange).toBeCloseTo(committedAir(after) - committedAir(s0), 12);
    expect(p.dTA).toBeCloseTo(-50, 12);
    expect(p.dDIC).toBeCloseTo(-25, 12);
    expect(p.dpCO2).toBeGreaterThan(0);
    expect(p.realized).toBe(0);
  });

  it('the linear F_out = ΔDIC − β·ΔTA converges to the exact committed change for small TA–DIC steps', () => {
    const cases: [LabAction, number][] = [
      [{ kind: 'process', processId: 'caco3_precipitation', extent: 0.1 }, 2e-3],
      [{ kind: 'process', processId: 'naoh_addition', extent: 0.1 }, 2e-3],
      [{ kind: 'process', processId: 'photosynthesis_ammonium', extent: 0.1, params: { C: 1, N: 0, P: 0, zC: 0 } }, 2e-3],
      // steps that also change NH4 or PO4 totals: the exact value includes their acid–base effect, the linear form
      // (synthesis A2 convention: TA and DIC only) does not; the difference is a few percent at most
      [{ kind: 'process', processId: 'nitrification', extent: 0.1 }, 0.03],
      [{ kind: 'process', processId: 'photosynthesis_nitrate', extent: 0.1 }, 0.03],
    ];
    for (const [action, rel] of cases) {
      const p = previewAction(s0, action, ctx, eq);
      expect(p.ok).toBe(true);
      if (!p.ok || p.linearFOut === undefined) throw new Error('no linear value');
      // F_out (+ to the air) is minus the committed change (+ into the water)
      expect(Math.abs(p.linearFOut + p.committedChange)).toBeLessThan(rel * Math.abs(p.linearFOut));
    }
  });

  it('psi at the equilibrated state equals 2β − 1 and s = 1/β', () => {
    expect(eq.psiEq).toBeCloseTo(2 * eq.betaEq - 1, 14);
    expect(eq.sEq).toBeCloseTo(1 / eq.betaEq, 14);
    expect(eq.psiEq).toBeCloseTo(chemistry(water, options).buffers.psi, 9); // the water is at equilibrium
  });

  it('a step that is impossible reports the limit instead of throwing', () => {
    const p = previewAction(s0, { kind: 'process', processId: 'nitrification', extent: 50 }, ctx, eq);
    expect(p.ok).toBe(false);
    if (p.ok) return;
    expect(p.error).toMatch(/largest possible extent/);
  });
});

describe('starting water and lab atmosphere', () => {
  it('every preset builds a valid surface water', () => {
    for (const preset of WATER_PRESETS) {
      const form = formFromPreset(preset);
      expect(formMatchesPreset(form)).toBe(true);
      const opts = CONSTANT_PRESETS.find((c) => c.id === preset.suggestedConstants?.presetId)?.options ?? options;
      const built = buildWater(form, opts, atmosphere);
      expect(built.errors).toEqual({});
      expect(built.result?.ok).toBe(true);
      if (!built.result?.ok) continue;
      const w = built.result.value.water;
      // the form keeps 10 significant digits (the Shinnecock mean is computed, not a printed value)
      expect(w.alkalinity).toBeCloseTo(preset.values.alkalinity, 6);
      expect(w.dic).toBeCloseTo(preset.values.dic, 6);
      expect(w.pressure).toBe(0);
      expect(built.result.value.oxygenFromSaturation).toBe(preset.values.oxygen == null);
      expect(w.oxygen).toBeGreaterThan(150);
    }
  });

  it('the Shinnecock control mean is computed from the nine SC rows of Table 5', () => {
    const m = shinnecockControlMean();
    const sc = TOMASETTI_TABLE5.filter((s) => s.site === 'SC');
    expect(m.n).toBe(9);
    expect(m.alkalinity).toBeCloseTo(sc.reduce((a, s) => a + s.alkalinity, 0) / 9, 12);
    // synthesis D1 prints TA 2098.2, DIC 2010.1, S 28.80 (rounded)
    expect(m.alkalinity).toBeCloseTo(2098.2, 1);
    expect(m.dic).toBeCloseTo(2010.1, 1);
    expect(m.salinity).toBeCloseTo(28.8, 6);
  });

  it('a pCO2-mode atmosphere reproduces the given air pCO2 at the starting T and S', () => {
    const r = resolveAtmosphere({ ...defaultAtmosphereForm(), mode: 'pco2', pCO2: '397' }, atmosphere, 15, 35);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(atmosphericPCO2(r.value.atmosphere.xCO2, 15, 35, 1)).toBeCloseTo(397, 10);
  });

  it('“start at air equilibrium” replaces DIC so that pCO2 equals the air pCO2', () => {
    const preset = WATER_PRESETS.find((p) => p.id === 'pernet_appA')!;
    const atm = resolveAtmosphere({ ...defaultAtmosphereForm(), mode: 'pco2', pCO2: '397' }, atmosphere, 15, 35);
    if (!atm.ok) throw new Error(atm.error);
    const built = buildWater(formFromPreset(preset, true), options, atm.value.atmosphere);
    if (!built.result?.ok) throw new Error('build failed');
    const w = built.result.value.water;
    expect(fastChemistry(w, options).pCO2).toBeCloseTo(397, 6);
    // synthesis E5 (seacarb defaults): DIC in equilibrium with 397 µatm at TA 2300 is ≈ 2079.x (initial 2080 is 397.3 µatm)
    expect(Math.abs(w.dic - 2080)).toBeLessThan(1);
  });

  it('any engine pair can define the water (pH + pCO2 → TA, DIC by engine.solve)', () => {
    const form: WaterForm = {
      ...formFromPreset(WATER_PRESETS[0]),
      presetId: 'custom',
      pair: ['pH', 'pCO2'],
      values: { alkalinity: '', dic: '', pH: '8.05', pCO2: '400', fCO2: '' },
    };
    const built = buildWater(form, options, atmosphere);
    if (!built.result?.ok) throw new Error('build failed');
    const w = built.result.value.water;
    const ref = solve(
      { temperature: 15, salinity: 35, pressure: 0, par1: { type: 'pH', value: 8.05 }, par2: { type: 'pCO2', value: 400 } },
      options,
    ).input;
    expect(w.alkalinity).toBeCloseTo(ref.alkalinity, 9);
    expect(w.dic).toBeCloseTo(ref.dic, 9);
  });

  it('flags field errors instead of building an impossible water', () => {
    const form = { ...formFromPreset(WATER_PRESETS[0]), salinity: '-1', nitrate: 'abc' };
    const built = buildWater(form, options, atmosphere);
    expect(built.result).toBeNull();
    expect(built.errors.salinity).toBeTruthy();
    expect(built.errors.nitrate).toBeTruthy();
  });

  it('the calcification card applies exactly the registry vector', () => {
    const def = CARD_DEFS.find((c) => c.id === 'calcification')!;
    const a = processCardAction(def, { ...defaultCardSettings(def), extent: '12.5' });
    expect(a.ok && a.value.kind === 'process' && a.value.processId === 'caco3_precipitation' && a.value.extent === 12.5).toBe(true);
    expect(getProcess('caco3_precipitation').vector().alkalinity).toBe(-2);
  });

  it('total Ca of the starting water: blank = ∝ S, a value sets the engine total (review CHEM-6)', () => {
    const preset = WATER_PRESETS.find((p) => p.id === 'pernet_appA')!;
    const blank = buildWater(formFromPreset(preset), options, atmosphere);
    if (!blank.result?.ok) throw new Error('build failed');
    expect(blank.result.value.calciumFromSalinity).toBe(true);
    expect(blank.result.value.water.calciumExcess).toBe(0);
    const given = buildWater({ ...formFromPreset(preset), calcium: '9000' }, options, atmosphere);
    if (!given.result?.ok) throw new Error('build failed');
    expect(given.result.value.calciumFromSalinity).toBe(false);
    expect(engineNutrients(given.result.value.water, options).totalCalcium).toBeCloseTo(9000, 9);
    expect(formMatchesPreset({ ...formFromPreset(preset), calcium: '9000' })).toBe(false);
    expect(buildWater({ ...formFromPreset(preset), calcium: '-5' }, options, atmosphere).errors.calcium).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Review fixes (wf4 chem.md)
// ---------------------------------------------------------------------------------------------------------------

const CH2O = { C: 1, N: 0, P: 0, zC: 0 };
const t23 = CONSTANT_PRESETS.find((c) => c.id === 'tomasetti2023')!.options;
const air425 = { xCO2: 425, pressureAtm: 1 };
const ctx425: LabContext = { options, atmosphere: air425 };

/** Shinnecock SC-mean water at air equilibrium, T23 constants, lab air pCO₂ 420 µatm, O₂ 200 µmol/kg. */
function shinnecockSetup(): { start: WaterState; ctx: LabContext } {
  const preset = WATER_PRESETS.find((p) => p.id === 'shinnecock_sc_mean')!;
  const atm = resolveAtmosphere({ ...defaultAtmosphereForm(), mode: 'pco2', pCO2: '420' }, air425, preset.values.temperature, preset.values.salinity);
  if (!atm.ok) throw new Error(atm.error);
  const ctx: LabContext = { options: t23, atmosphere: atm.value.atmosphere };
  const built = buildWater({ ...formFromPreset(preset, true), oxygenMode: 'value', oxygen: '200' }, t23, ctx.atmosphere);
  if (!built.result?.ok) throw new Error('build failed');
  return { start: built.result.value.water, ctx };
}

describe('re-oxidation of buried FeS₂/FeS (review CHEM-1)', () => {
  const { start, ctx: c } = shinnecockSetup();
  const burial: LabAction = { kind: 'process', processId: 'sulfate_reduction_pyrite', extent: 20, params: CH2O };
  const buriedS = (20 * 8) / 15; // FeS2 pathway: 2e/15 S per C, e = 4 for CH2O
  const reox = (extent: number, fFeS2 = 1): LabAction => ({ kind: 'process', processId: 'buried_sulfide_reoxidation', extent, params: { fFeS2 } });

  it('burial then re-oxidation of all the buried S leaves aerobic respiration: ΔTA 0, ΔDIC +20, committed −20', () => {
    const run = runLab(start, [burial, reox(buriedS)], c);
    expect(run.failed).toBeUndefined();
    const [s0, s1, s2] = run.steps;
    expect(s1.reducedS.cumulative).toBeCloseTo(10.6667, 4);
    expect(committedAir(s1)).toBeCloseTo(-2.1347, 3); // the burial alone (review evidence)
    expect(Math.abs(s2.reducedS.cumulative)).toBeLessThan(1e-9);
    expect(s2.state.alkalinity - s0.state.alkalinity).toBeCloseTo(0, 9);
    expect(s2.state.dic - s0.state.dic).toBeCloseTo(20, 9);
    expect(s2.state.oxygen).toBeCloseTo(200 - 20, 9);
    expect(s2.cumulative.organic).toBeCloseTo(-20, 9);
    const resp = runLab(start, [{ kind: 'process', processId: 'respiration_ammonium', extent: 20, params: CH2O }], c);
    expect(committedAir(s2)).toBeCloseTo(committedAir(resp.steps[1]), 6);
    expect(committedAir(s2)).toBeCloseTo(-20, 6);
  });

  it('re-oxidising more S than was buried is refused with the limit; with nothing buried nothing can be re-oxidised', () => {
    const run = runLab(start, [burial, reox(11)], c);
    expect(run.failed?.actionIndex).toBe(1);
    expect(run.failed?.message).toMatch(/buried only 10\.6667 µmol S/);
    expect(run.failed?.message).toMatch(/largest possible extent is 10\.6667/);
    expect(runLab(start, [reox(1)], c).failed?.actionIndex).toBe(0);
    // no literal reverse: it would add TA and buried S without oxidising organic matter
    const reverse = runLab(start, [burial, reox(-1)], c);
    expect(reverse.failed?.actionIndex).toBe(1);
    expect(reverse.failed?.message).toMatch(/no reverse step/);
    // a combined step is checked against the running stock
    const composite: LabAction = { kind: 'composite', title: 'bury and re-expose', parts: [{ processId: 'sulfate_reduction_pyrite', extent: 20, params: CH2O }, { processId: 'buried_sulfide_reoxidation', extent: buriedS }] };
    expect(runLab(start, [composite], c).failed).toBeUndefined();
    const tooMuch: LabAction = { ...composite, parts: [composite.parts[0], { processId: 'buried_sulfide_reoxidation', extent: 11 }] };
    expect(runLab(start, [tooMuch], c).failed?.actionIndex).toBe(0);
  });

  it('the card limit names the buried stock; the FeS variant uses 2.25 O₂ per S', () => {
    const s1 = runLab(start, [burial], c).steps[1];
    const lim = extentLimits(s1, 'buried_sulfide_reoxidation', { fFeS2: 1 }, c);
    expect(lim.forward).toBeCloseTo(buriedS, 9);
    expect(lim.forwardLimitedBy).toBe('buriedS');
    expect(lim.reverse).toBe(0);
    expect(lim.reverseLimitedBy).toBe('noReverse');
    expect(extentLimits(startStep(start, c), 'buried_sulfide_reoxidation', { fFeS2: 1 }, c).forward).toBe(0);
    const fes = runLab(start, [{ ...burial, processId: 'sulfate_reduction_fes' }, reox((20 * 4) / 9, 0)], c);
    expect(fes.failed).toBeUndefined();
    expect(fes.steps[2].state.oxygen).toBeCloseTo(180, 9); // FeS burial + re-oxidation = aerobic respiration too
    expect(fes.steps[2].state.alkalinity).toBeCloseTo(start.alkalinity, 9);
  });

  it('a negative extent on a burial pathway is the reverse reaction (re-fixes the respired CO₂), not re-exposure', () => {
    const run = runLab(start, [burial, { ...burial, extent: -20 }], c);
    const s2 = run.steps[2];
    expect(s2.state.dic).toBeCloseTo(start.dic, 9);
    expect(s2.cumulative.organic).toBeCloseTo(0, 9);
    expect(Math.abs(committedAir(s2))).toBeLessThan(1e-6);
  });

  it('the sulfide re-oxidation card offers dissolved H₂S, buried FeS₂ and buried FeS', () => {
    const def = CARD_DEFS.find((d) => d.id === 'sulfide_oxidation')!;
    const base = { ...defaultCardSettings(def), extent: String(buriedS) };
    const dissolved = processCardAction(def, base);
    expect(dissolved.ok && dissolved.value.kind === 'process' && dissolved.value.processId).toBe('sulfide_oxidation');
    const pyrite = processCardAction(def, { ...base, variant: 'pyrite' });
    expect(pyrite.ok && pyrite.value.kind === 'process' && pyrite.value.processId === 'buried_sulfide_reoxidation' && pyrite.value.params?.fFeS2).toBe(1);
    const fes = processCardAction(def, { ...base, variant: 'fes' });
    expect(fes.ok && fes.value.kind === 'process' && fes.value.params?.fFeS2).toBe(0);
    // the mineral is fixed by the switch, not shown as a field
    expect(cardParamDefs('buried_sulfide_reoxidation', false, ['fFeS2'])).toHaveLength(0);
    if (!pyrite.ok) return;
    expect(runLab(start, [burial, pyrite.value], c).failed).toBeUndefined();
  });
});

describe('mixing end-member at air equilibrium follows the lab atmosphere and constants (review CHEM-3)', () => {
  const l4 = WATER_PRESETS.find((p) => p.id === 'hooper_l4')!;
  const def = CARD_DEFS.find((d) => d.id === 'mix')!;
  const built = cardAction(def, { ...defaultCardSettings(def), endMemberId: 'hooper_l4', endMemberAtEquilibrium: true, fraction: '0.5' }, ctx425);
  if (!built.ok || built.value.kind !== 'mix') throw new Error('mix action');
  const action = built.value;
  const atm280 = resolveAtmosphere({ ...defaultAtmosphereForm(), mode: 'pco2', pCO2: '280' }, air425, l4.values.temperature, l4.values.salinity);
  if (!atm280.ok) throw new Error(atm280.error);
  const ctx280: LabContext = { options, atmosphere: atm280.value.atmosphere };
  const ctxT23: LabContext = { options: t23, atmosphere: air425 };
  const startFor = (c: LabContext) => waterFromValues(l4.values, c.options, c.atmosphere, true);

  it('with the flag the end-member is re-equilibrated on replay: committed stays 0 when the air or constants change', () => {
    expect(action.endMemberAtEquilibrium).toBe(true);
    expect(action.endMemberLabel).toMatch(/at air equilibrium$/);
    for (const c of [ctx425, ctx280, ctxT23]) {
      const run = runLab(startFor(c), [action], c);
      expect(run.failed).toBeUndefined();
      expect(Math.abs(committedAir(run.steps[1]))).toBeLessThan(1e-6);
      // the re-equilibrated end-member DIC is what is booked as imported: the carbon account still closes
      expect(Math.abs(labTotals(run).closure)).toBeLessThan(1e-8);
    }
  });

  it('without the flag (files from before it) the stored DIC is replayed as it is', () => {
    const legacy: LabAction = { kind: 'mix', endMember: action.endMember, endMemberLabel: action.endMemberLabel, fractionCurrent: 0.5 };
    expect(committedAir(runLab(startFor(ctx425), [legacy], ctx425).steps[1])).toBeCloseTo(0, 6);
    // PyCO2SYS (review CHEM-3): DIC_eq(425 ppm) − DIC_eq(280 µatm) = 74.740; T23 vs seacarb defaults 4.801
    expect(committedAir(runLab(startFor(ctx280), [legacy], ctx280).steps[1])).toBeCloseTo(-74.74, 1);
    expect(committedAir(runLab(startFor(ctxT23), [legacy], ctxT23).steps[1])).toBeCloseTo(-4.8, 1);
  });
});

describe('mixing steps: imported disequilibrium vs mixing non-linearity, and the per-kg basis (review CHEM-5, CHEM-S1)', () => {
  const eqAt = (w: WaterState, c: LabContext = ctx425) => ({ ...w, dic: equilibriumDIC(w, c.atmosphere, c.options) });
  const sea = eqAt(makeWaterState({ temperature: 20, salinity: 30, alkalinity: 2100, dic: 1900, oxygen: 230 }));
  const river = eqAt(makeWaterState({ temperature: 20, salinity: 0, alkalinity: 500, dic: 500, oxygen: 280 }));
  const mix: LabAction = { kind: 'mix', endMember: river, endMemberLabel: 'river', fractionCurrent: 0.5 };

  it('two air-equilibrated waters of different TA and S: the whole committed change is mixing non-linearity', () => {
    const run = runLab(sea, [mix], ctx425);
    const s1 = run.steps[1];
    expect(Math.abs(s1.mix!.importedDisequilibrium)).toBeLessThan(1e-6);
    expect(s1.mix!.nonLinearity).toBeCloseTo(71.93, 1);
    expect(s1.mix!.importedDisequilibrium + s1.mix!.nonLinearity).toBeCloseTo(committedAir(s1) - committedAir(run.steps[0]), 10);
    const header = ledgerCsvRows(run, { constantSet: 'x', pHScale: 'total', atmosphere: 'x' })[0].map(String);
    const col = header.indexOf('mix_nonlinearity_umol_per_kg_initial_positive_into_water');
    expect(col).toBeGreaterThan(0);
    expect(Number(ledgerCsvRows(run, { constantSet: 'x', pHScale: 'total', atmosphere: 'x' })[2][col])).toBeCloseTo(71.93, 1);
  });

  it('same TA, T and S but a DIC deficit: the whole committed change is imported disequilibrium', () => {
    const em = { ...sea, dic: sea.dic - 100 };
    const s1 = runLab(sea, [{ kind: 'mix', endMember: em, endMemberLabel: 'treated', fractionCurrent: 0.25 }], ctx425).steps[1];
    expect(s1.mix!.importedDisequilibrium).toBeCloseTo(300, 6); // 100 µmol/kg × 3 kg added per kg initial
    expect(Math.abs(s1.mix!.nonLinearity)).toBeLessThan(1e-6);
  });

  it('the preview gives the committed change per kg of the water before the step and per kg of the mixture', () => {
    const s0 = startStep(sea, ctx425);
    const p = previewAction(s0, mix, ctx425, null);
    if (!p.ok) throw new Error(p.error);
    expect(p.committedChange).toBeCloseTo(71.93, 1); // per kg of the water before the step (M 1)
    expect((p.committedChange * s0.massFactor) / p.after.massFactor).toBeCloseTo(p.after.potentialUptake, 6);
    expect(p.committedChangePerKgAfter).toBeCloseTo(p.after.potentialUptake, 6);
    expect(p.committedChangePerKgAfter).toBeCloseTo(35.967, 2);
    expect(p.mixSplit!.nonLinearity).toBeCloseTo(p.committedChange, 6);
    // a process step does not change the mass: both bases agree
    const q = previewAction(s0, { kind: 'process', processId: 'caco3_precipitation', extent: 10 }, ctx425, null);
    if (!q.ok) throw new Error(q.error);
    expect(q.committedChangePerKgAfter).toBe(q.committedChange);
  });
});

describe('calcium of mixing end-members (review CHEM-6)', () => {
  it('a custom river with total Ca mixes its calcium in: Ω equals the engine with the mixed total Ca', () => {
    const def = CARD_DEFS.find((d) => d.id === 'mix')!;
    const d = defaultCardSettings(def);
    const s = { ...d, endMemberId: 'custom', fraction: '0.2', custom: { ...d.custom, temperature: '25', salinity: '0', alkalinity: '600', dic: '620', calcium: '300' } };
    const a = cardAction(def, s, ctx425);
    if (!a.ok) throw new Error(a.error);
    expect(a.value.kind === 'mix' && a.value.endMemberLabel).toMatch(/Ca 300/);
    const sea = (() => {
      const w = makeWaterState({ temperature: 25, salinity: 29, alkalinity: 2100, dic: 1900 });
      return { ...w, dic: equilibriumDIC(w, air425, options) };
    })();
    const after = runLab(sea, [a.value], ctx425).steps[1];
    expect(after.state.salinity).toBeCloseTo(5.8, 12);
    const caRT = getConstants({ temperature: after.state.temperature, salinity: after.state.salinity }, options).totals.calcium * 1e6;
    const ref = stateFromTADIC(after.state.alkalinity, after.state.dic, { temperature: 25, salinity: 5.8, pressure: 0 }, { totalCalcium: 0.8 * 300 + caRT }, options);
    expect(after.chem!.omegaAragonite).toBeCloseTo(ref.saturationAragonite, 9);
    // without Ca the river brings none: Ω is lower (−12% in the review)
    const noCa = cardAction(def, { ...s, custom: { ...s.custom, calcium: '' } }, ctx425);
    if (!noCa.ok) throw new Error(noCa.error);
    const lower = runLab(sea, [noCa.value], ctx425).steps[1].chem!.omegaAragonite;
    expect(lower / after.chem!.omegaAragonite).toBeLessThan(0.9);
  });
});

describe('DOCCS outflow: Hooper dilution factor and the precipitation caveat (review CHEM-7, CHEM-13)', () => {
  const def = CARD_DEFS.find((d) => d.id === 'mix')!;
  const s = { ...defaultCardSettings(def), endMemberId: 'hooper_doccs_outflow', fraction: String(1 / 11) };
  const l4 = WATER_PRESETS.find((p) => p.id === 'hooper_l4')!;
  const start = waterFromValues(l4.values, options, air425, false);

  it('with the outflow as end-member at 1/11 current water the hint gives Hooper’s DF 0.1 and the mixture is his DF 0.1 row', () => {
    const hint = mixFractionHint(s);
    expect(hint).toMatch(/By mass: 10 parts end-member per part current water\./);
    expect(hint).toMatch(/\(parts ambient seawater per part discharge\) = 0\.1\./);
    expect(mixFractionHint({ ...s, endMemberId: 'hooper_l4' })).not.toMatch(/Hooper/);
    const a = cardAction(def, s, ctx425);
    if (!a.ok) throw new Error(a.error);
    const run = runLab(start, [a.value], ctx425);
    expect(run.steps[1].state.dic).toBeCloseTo(381.05, 1); // Hooper et al. (2025) Table 2, DF 0.1
  });

  it('the outflow preset states the precipitation caveat, and waters above pH_T 9.6 are flagged', () => {
    const outflow = END_MEMBER_PRESETS.find((p) => p.id === 'hooper_doccs_outflow')!;
    expect(outflow.caveats.some((c) => /precipitat/.test(c))).toBe(true);
    const a = cardAction(def, s, ctx425);
    if (!a.ok) throw new Error(a.error);
    const run = runLab(start, [a.value], ctx425);
    expect(abovePrecipitationPH(run.steps[0].chem)).toBe(false);
    expect(abovePrecipitationPH(run.steps[1].chem)).toBe(true);
    // on another pH scale the total-scale pH is still computed above pH 9
    const free = { ...options, pHScale: 'free' as const };
    const runFree = runLab(start, [a.value], { options: free, atmosphere: air425 });
    expect(runFree.steps[1].chem!.pHTotal).toBeCloseTo(run.steps[1].chem!.pH, 9);
    expect(runFree.steps[0].chem!.pHTotal).toBeUndefined();
  });
});

describe('organic matter O count through the cards (review CHEM-10)', () => {
  it('the Anderson preset passes O = 42; the other presets leave O to the registry', () => {
    const def = CARD_DEFS.find((d) => d.id === 'respiration')!;
    const d = { ...defaultCardSettings(def), variant: 'nitrate' };
    expect(d.params.O).toBe('');
    const anderson = cardParams(def, { ...d, omPreset: 'anderson1995' }, 'respiration_nitrate');
    expect(anderson.ok && anderson.value.O).toBe(42);
    const redfield = cardParams(def, d, 'respiration_nitrate');
    expect(redfield.ok && 'O' in redfield.value).toBe(false);
    const custom = cardParams(def, { ...d, omPreset: 'custom', params: { ...d.params, C: '106', N: '16', P: '1', zC: '0', O: '' } }, 'respiration_nitrate');
    expect(custom.ok && 'O' in custom.value).toBe(false);
  });
});
