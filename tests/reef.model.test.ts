/**
 * Module 4 reef model, deterministic ledger (src/models/reef/model.ts, boxrun.ts, accounting.ts views):
 *  - L3 + L5 + Lheld = L4 and L5b + L6 = L5 for every preset and month; carbon and explicit-conservative TA conservation of
 *    the incremental ledger; ledger terms = reef box − control box;
 *  - ψ_m equals the engine's ψ at the equilibration state; the SC-mean water at 420 µatm and 25.3 °C gives
 *    β 0.838 and ψ 0.676 (synthesis E13 [C]);
 *  - f_cf = 1, f_resp = 0 and no anaerobic pathways ⇒ net effect = −ψ·G_net (incremental; REEF_MODEL.md §9);
 *  - neutrality: each counterfactual assumption, flipped, moves the result in its documented direction; the
 *    counterfactual dissolution of imported shell (f_cf,shell) applies in L4;
 *  - R_ind is a reef-community dark flux: the on-reef biodeposit remineralisation is not booked twice;
 *  - core mode books the shell turnover behind the net change (new shell G_core = B_inorg + shell lost L_core), equal to
 *    mechanistic mode for the same reef;
 *  - shell loss as a linear fraction of the standing stock (WAL); series held outside the measured span (Chen);
 *  - linear ledger vs Module 3 box integration agree for a small perturbation (differences reported);
 *  - presets (Tomasetti, Fodrie by setting, team template, Chen mesocosms), fixed-ψ overrides, accounting views.
 */
import { describe, expect, it } from 'vitest';
import { atmosphericPCO2, stateFromTADIC } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { engineConditions, engineNutrients, getProcess, makeWaterState } from '../src/processes';
import { FODRIE_CONSTANTS, FODRIE_SETTINGS, fodrieReefs } from '../src/data/fodrie2017';
import {
  activeParamIds,
  authigenicCarbonateValue,
  baseParams,
  CULTCH_LOSS_RATE_MAX,
  displayParamIds,
  fodrieFlux,
  getParam,
  M_CACO3,
  MOL_C_PER_M2_PER_MG_C_PER_HA,
  outsideSeriesSpan,
  periodicInterpolate,
  plantedCultchLossRate,
  quantileOf,
  reefPreset,
  reefPresets,
  REEF_PRESET_IDS,
  runReefBoxes,
  runReefModel,
  scenarioEngineOptions,
  shellToCFactor,
  tomasettiSiteStatistics,
  withOverrides,
  type ReefScenario,
} from '../src/models/reef';
import { identityScenario, smallPerturbationScenario } from '../src/validation/reefTargets';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };
const report = (msg: string) => process.stderr.write(`${msg}\n`);

function fixedScenario(base: ReefScenario, values: Record<string, number>): ReefScenario {
  const fixed = (value: number) => ({ value, dist: { kind: 'fixed' as const } });
  return { ...base, params: withOverrides(base.params, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, fixed(v)]))) };
}

describe('every preset: ledger identities and conservation', () => {
  it('has the documented preset ids', () => {
    expect(reefPresets().map((p) => p.id)).toEqual([...REEF_PRESET_IDS]);
  });

  for (const s of reefPresets()) {
    it(`${s.id}: L3 + L5 + Lheld = L4, L5b + L6 = L5 (annual and monthly), C and TA closure`, () => {
      const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
      const a = r.atmospheric;
      for (const k of ['L3', 'L4', 'L5', 'L5b', 'L6', 'L7', 'Lheld'] as const) expect(Number.isFinite(a[k])).toBe(true);
      // nothing is held at a preset's defaults (every preset box is flushed or exchanges gas)
      expect(a.Lheld).toBe(0);
      const tol = 1e-12 * Math.max(1, Math.abs(a.L4), Math.abs(r.L1.netCalcification));
      expect(Math.abs(a.L3 + a.L5 + a.Lheld - a.L4)).toBeLessThan(tol);
      expect(Math.abs(a.L5b + a.L6 - a.L5)).toBeLessThan(tol);
      for (let m = 0; m < 12; m++) {
        expect(Math.abs(a.monthly.L3[m] + a.monthly.L5[m] + a.monthly.Lheld[m] - a.monthly.L4[m])).toBeLessThan(tol);
        expect(Math.abs(a.monthly.L5b[m] + a.monthly.L6[m] - a.monthly.L5[m])).toBeLessThan(tol);
      }
      // the sum of the term ledgers is the total
      expect(Math.abs(r.terms.reduce((s2, t) => s2 + t.annual.committed, 0) - a.L4)).toBeLessThan(tol);
      // carbon: ΣΔDIC = −(net CaCO₃ + net organic C stored) + user DIC; TA: Wolf-Gladrow explicit conservative TA
      expect(Math.abs(r.checks.carbonResidual)).toBeLessThan(1e-10 * Math.max(1, r.L1.netCalcification, r.L1.organicBuried || 0));
      expect(Math.abs(r.checks.alkalinityResidual)).toBeLessThan(1e-10 * Math.max(1, r.L1.netCalcification));
      expect(r.checks.decompositionResidual).toBeLessThan(1e-10 * Math.max(1, r.L1.netCalcification));
      expect(r.flags.length).toBeGreaterThan(0);
      expect(r.months).toHaveLength(12);
    });
  }

  it('the user benthic flux enters both conservation checks and its own term', () => {
    const s = fixedScenario(reefPreset('tomasetti2023-sr1'), { other_dTA: 5, other_dDIC: -3 });
    const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM });
    const t = r.terms.find((x) => x.id === 'otherBenthic')!;
    expect(t.annual.alkalinity).toBeCloseTo(5, 12);
    expect(t.annual.dic).toBeCloseTo(-3, 12);
    expect(Math.abs(r.checks.carbonResidual)).toBeLessThan(1e-10 * r.L1.grossCalcification);
    expect(Math.abs(r.checks.alkalinityResidual)).toBeLessThan(1e-10 * r.L1.grossCalcification);
  });
});

describe('ψ at the equilibration state', () => {
  it('ψ_m equals the engine ψ at (ambient TA, atmospheric pCO₂, T_eq, S, nutrients)', () => {
    for (const id of ['tomasetti2023-sr1', 'fodrie2017-intertidal', 'chen2025-oy2.0']) {
      const s = reefPreset(id);
      const options = scenarioEngineOptions(s);
      const r = runReefModel({ scenario: s, options, atmosphere: ATM });
      const v = r.values;
      for (const m of r.months) {
        const w = makeWaterState({ temperature: m.temperatureEq, salinity: m.salinity, alkalinity: m.alkalinity, dic: m.dicEquilibrium, ammonium: v.NH4_amb, phosphate: v.PO4_amb, silicate: v.Si_amb });
        const st = stateFromTADIC(w.alkalinity, w.dic, engineConditions(w), engineNutrients(w, options), options);
        expect(m.psi / st.buffers.psi).toBeCloseTo(1, 10);
        expect(st.pCO2 / m.pCO2Equilibrium).toBeCloseTo(1, 9);
      }
    }
  });

  it('reproduces β 0.838 and ψ 0.676 for Shinnecock SC-mean water at 420 µatm and 25.3 °C (synthesis E13)', () => {
    const T = 25.3;
    const S = 28.8;
    const s = fixedScenario(reefPreset('tomasetti2023-sr1'), { TA_amb: 2098.2, S, T_summer: T, T_winter: T, T_eq_lag: 0, NH4_amb: 0, PO4_amb: 0, Si_amb: 0 });
    // xCO₂ such that the moist-air pCO₂ is exactly 420 µatm at 1 atm
    const xCO2 = 420 / atmosphericPCO2(1, T, S, 1);
    const r = runReefModel({ scenario: s, options: T23, atmosphere: { xCO2, pressureAtm: 1 } });
    for (const m of r.months) {
      expect(m.pCO2Equilibrium).toBeCloseTo(420, 8);
      expect(m.beta).toBeCloseTo(0.838, 3);
      expect(m.psi).toBeCloseTo(0.676, 3);
    }
  });

  it('cooler equilibration (a lag into autumn) raises ψ for summer calcification', () => {
    const base = fixedScenario(reefPreset('tomasetti2023-sr1'), { T_eq_lag: 0 });
    const lagged = fixedScenario(reefPreset('tomasetti2023-sr1'), { T_eq_lag: 90 });
    const r0 = runReefModel({ scenario: base, options: T23, atmosphere: ATM });
    const r1 = runReefModel({ scenario: lagged, options: T23, atmosphere: ATM });
    expect(r1.summary.psiWeighted).toBeGreaterThan(r0.summary.psiWeighted);
    // in-situ ψ is a different quantity (synthesis H8): here the ambient water is supersaturated
    expect(r0.summary.psiInSituWeighted).toBeGreaterThan(r0.summary.psiWeighted);
  });
});

describe('f_cf = 1, f_resp = 0, no anaerobic pathways ⇒ net effect = −ψ·G_net', () => {
  it('month by month with a seasonal ψ (G_net incremental: the counterfactual dissolution of imported cultch is a control loss)', () => {
    const s = identityScenario({ f_cf: 1, f_resp: 0, w_aer: 1, w_den: 0, w_SR: 0, P_mac: 0 });
    const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM });
    let expected = 0;
    const calc = r.terms.find((t) => t.id === 'calcification')!.processes[0].extent;
    const diss = r.terms.filter((t) => t.id === 'shellDissolution' || t.id === 'cultchDissolution').flatMap((t) => t.processes);
    for (let m = 0; m < 12; m++) expected -= r.months[m].psi * (calc[m] - diss.reduce((a, p) => a + p.extent[m], 0));
    expect(r.atmospheric.L4 / expected).toBeCloseTo(1, 12);
    expect(r.terms.find((t) => t.id === 'biodepositBurial')!.annual.committed).toBe(0);
    expect(Math.abs(r.terms.find((t) => t.id === 'anaerobicPathways')!.annual.committed)).toBeLessThan(1e-14);
  });

  it('with a constant temperature: one ψ, L4 = −ψ·(G − dissolved + counterfactually dissolved)', () => {
    const s = identityScenario({ f_cf: 1, f_resp: 0, w_aer: 1, w_den: 0, w_SR: 0, P_mac: 0, T_summer: 22, T_winter: 22, T_eq_lag: 0 });
    const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM });
    const psi = r.months[0].psi;
    for (const m of r.months) expect(m.psi).toBeCloseTo(psi, 13);
    expect(r.L1.dissolvedCounterfactual).toBeGreaterThan(0);
    expect(r.atmospheric.L4 / (-psi * (r.L1.netCalcification + r.L1.dissolvedCounterfactual))).toBeCloseTo(1, 12);
  });
});

describe('neutrality: counterfactual assumptions move the result in the documented direction', () => {
  const base = reefPreset('tomasetti2023-sr1');
  const run = (s: ReefScenario, psiOverride?: number) => runReefModel({ scenario: s, options: T23, atmosphere: ATM, psiOverride });

  const directional = base.params.filter((p) => p.direction === 'towardSink' || p.direction === 'towardSource');
  it('the registry documents a direction for f_cf, f_resp, f_diss, p_OC and f_shell_cf_diss', () => {
    expect(directional.map((p) => p.id).sort()).toEqual(['f_cf', 'f_diss', 'f_resp', 'f_shell_cf_diss', 'p_OC'].sort());
  });

  for (const p of directional) {
    it(`${p.id} (${p.direction} on ${p.directionLedger ?? 'L4'}): low → high`, () => {
      const s = { ...base, switches: { ...base.switches, teamProvenance: 'imported' as const } };
      const lo = run(fixedScenario(s, { [p.id]: p.min ?? 0 }));
      const hi = run(fixedScenario(s, { [p.id]: p.max ?? 1 }));
      const pick = (r: ReturnType<typeof run>) =>
        p.directionLedger === 'L7' ? r.atmospheric.L7 : p.directionLedger === 'team' ? r.accounting.team.chemistryValue : r.atmospheric.L4;
      const change = pick(hi) - pick(lo);
      if (p.direction === 'towardSink') expect(change).toBeGreaterThan(0);
      else expect(change).toBeLessThan(0);
    });
  }

  it('cultch provenance: the cycle view drops only the credit of reef-formed cultch (live shell stays netted)', () => {
    const withProv = (s: ReefScenario, p: 'imported' | 'reef-formed') => run({ ...s, switches: { ...s.switches, cultchProvenance: p } });
    const rI = withProv(base, 'imported');
    const rR = withProv(base, 'reef-formed');
    const imported = rI.accounting.shellProvenance;
    const reefFormed = rR.accounting.shellProvenance;
    const committed = (r: ReturnType<typeof run>, id: string) => r.terms.find((t) => t.id === id)!.annual.committed;
    expect(imported.cycle).toBeCloseTo(imported.inSystem, 12);
    expect(reefFormed.cycle).toBeLessThan(reefFormed.inSystem);
    // reef-formed cultch has no counterfactual dissolution: equal to imported cultch with f_cf,shell = 0
    expect(reefFormed.inSystem).toBeCloseTo(withProv(fixedScenario(base, { f_shell_cf_diss: 0 }), 'imported').accounting.shellProvenance.inSystem, 12);
    expect(imported.newAlkalinityCredit).toBeGreaterThan(0);
    expect(reefFormed.newAlkalinityCredit).toBe(0);
    // the cycle view removes the reef-formed cultch term, not the whole regeneration credit
    expect(reefFormed.inSystem - reefFormed.cycle).toBeCloseTo(committed(rR, 'cultchDissolution'), 12);
    expect(reefFormed.reefFormedCultchCredit).toBeCloseTo(committed(rR, 'cultchDissolution'), 12);
    expect(reefFormed.liveShellCredit).toBeCloseTo(committed(rR, 'shellDissolution'), 12);
    expect(reefFormed.regenerationCredit).toBeCloseTo(reefFormed.liveShellCredit + reefFormed.reefFormedCultchCredit, 12);
    expect(imported.regenerationCredit).toBeCloseTo(committed(rI, 'shellDissolution'), 12);
    expect(imported.reefFormedCultchCredit).toBe(0);
  });

  it('anaerobic pathways with buried products add TA (toward sink) relative to aerobic remineralisation', () => {
    const aer = run(fixedScenario(base, { w_aer: 1, w_den: 0, w_SR: 0 }));
    const pyr = run(fixedScenario(base, { w_aer: 0, w_den: 0, w_SR: 1, f_pyr: 1, f_FeS2: 1 }));
    const reox = run(fixedScenario(base, { w_aer: 0, w_den: 0, w_SR: 1, f_pyr: 0 }));
    const den = run(fixedScenario(base, { w_aer: 0, w_den: 1, w_SR: 0 }));
    expect(pyr.atmospheric.L4).toBeGreaterThan(aer.atmospheric.L4);
    expect(den.atmospheric.L4).toBeGreaterThan(aer.atmospheric.L4);
    // sulfate reduction with complete re-oxidation is exactly aerobic respiration (P13 + P14 = P5)
    expect(reox.atmospheric.L4).toBeCloseTo(aer.atmospheric.L4, 10);
  });

  it('the team algorithm credits storage, while every provenance option values it at ≤ 0 removal unless an avoided emission is documented', () => {
    const r = run({ ...base, switches: { ...base.switches, teamAlgorithm: true } });
    const t = r.accounting.team;
    expect(t.creditedInorganic).toBeGreaterThan(0);
    expect(t.valuePerMol['reef-formed']).toBeCloseTo(-r.summary.psiWeighted, 12);
    expect(t.valuePerMol.imported).toBeLessThanOrEqual(0);
    expect(t.valuePerMol['avoided-calcination']).toBe(0);
    expect(t.valuePerMol.authigenic).toBeCloseTo(-1, 12);
    expect(authigenicCarbonateValue(0.84)).toBeCloseTo(-1, 12);
    // the chemistry ledger does not change with the stock-based switch
    expect(r.atmospheric.L4).toBeCloseTo(run(base).atmospheric.L4, 12);
    expect(r.accounting.stock.selected).toBeGreaterThan(run(base).accounting.stock.selected);
  });

  it('a fixed ψ is an override shown next to the computed one, never a replacement', () => {
    const s = identityScenario({ f_cf: 1, f_resp: 0, w_aer: 1, w_den: 0, w_SR: 0, P_mac: 0 });
    const r = run(s, 0.6);
    expect(r.psiOverride!.value).toBe(0.6);
    expect(r.psiOverride!.atmospheric.L4 / (-0.6 * (r.L1.netCalcification + r.L1.dissolvedCounterfactual))).toBeCloseTo(1, 12);
    expect(r.atmospheric.L4).toBeCloseTo(run(s).atmospheric.L4, 12);
    expect(r.accounting.chemistry.L4FixedPsi).toBeCloseTo(r.psiOverride!.atmospheric.L4, 12);
  });
});

describe('linear ledger vs the Module 3 box model', () => {
  it('agree within a few % for a small perturbation (differences reported)', () => {
    const b = runReefBoxes({ scenario: smallPerturbationScenario(), options: T23, atmosphere: ATM });
    report(
      `[reef box vs linear, small perturbation] L4 box ${b.box.L4.toFixed(4)} vs linear ${b.linear.L4.toFixed(4)} (Δ ${(100 * b.difference.relativeToL4.L4).toFixed(3)}% of L4); ` +
        `L3 ${b.box.L3.toFixed(4)} vs ${b.linear.L3.toFixed(4)} (Δ ${(100 * b.difference.relativeToL4.L3).toFixed(3)}%); ` +
        `L5 ${b.box.L5.toFixed(4)} vs ${b.linear.L5.toFixed(4)} (Δ ${(100 * b.difference.relativeToL4.L5).toFixed(3)}%); ` +
        `L5b ${b.box.L5b.toFixed(4)} vs ${b.linear.L5b.toFixed(4)} (Δ ${(100 * b.difference.relativeToL4.L5b).toFixed(3)}%) mol C m⁻² yr⁻¹`,
    );
    expect(Math.abs(b.difference.relativeToL4.L4)).toBeLessThan(0.01);
    expect(Math.abs(b.difference.relativeToL4.L3)).toBeLessThan(0.03);
    expect(Math.abs(b.difference.relativeToL4.L5)).toBeLessThan(0.03);
    expect(Math.abs(b.difference.relativeToL4.L5b)).toBeLessThan(0.03);
    // the box closes its own budgets, and the twins are identical
    for (const box of [b.reef, b.control]) {
      expect(box.closure.run.carbon.relative).toBeLessThan(1e-9);
      expect(box.closure.run.alkalinity.relative).toBeLessThan(1e-9);
    }
    expect(b.reef.counterfactual.states.at(-1)!.dic).toBeCloseTo(b.control.counterfactual.states.at(-1)!.dic, 9);
    expect(b.incremental.times.length).toBe(b.reef.times.length);
  });

  it('the preset runs report their (larger) differences instead of hiding them', () => {
    const s = reefPreset('tomasetti2023-sr1');
    const b = runReefBoxes({ scenario: s, options: T23, atmosphere: ATM });
    report(
      `[reef box vs linear, SR1 preset defaults] L4 Δ ${(100 * b.difference.relativeToL4.L4).toFixed(2)}%, L3 Δ ${(100 * b.difference.relativeToL4.L3).toFixed(2)}%, ` +
        `L5 Δ ${(100 * b.difference.relativeToL4.L5).toFixed(2)}% of L4 (ambient-state definition, equilibration lag and seasonal dynamics)`,
    );
    expect(Number.isFinite(b.difference.L4)).toBe(true);
    expect(b.warnings.some((w) => w.includes('equilibrates at T(t +'))).toBe(true);
    expect(Math.abs(b.difference.relativeToL4.L4)).toBeLessThan(0.05);
  });

  it('a closed mesocosm (Chen) realises everything locally and exports nothing', () => {
    const s = reefPreset('chen2025-oy2.0');
    const b = runReefBoxes({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
    expect(b.box.L5).toBe(0);
    expect(b.model.atmospheric.L5).toBe(0);
    expect(b.spinUpYears).toBe(0);
    report(`[reef box vs linear, Chen Oy2.0 closed] L4 box ${b.box.L4.toFixed(4)} vs linear ${b.linear.L4.toFixed(4)} mol C m⁻² (Δ ${(100 * b.difference.relativeToL4.L4).toFixed(2)}%)`);
  });
});

describe('presets', () => {
  it('Tomasetti presets use the T23 constants and the SC means computed from Table 5', () => {
    const s = reefPreset('tomasetti2023-sr1');
    expect(s.constantsPresetId).toBe('tomasetti2023');
    const v = runReefModel({ scenario: s, options: T23, atmosphere: ATM }).values;
    expect(v.TA_amb).toBeCloseTo(2098.2, 1);
    expect(v.S).toBeCloseTo(28.8, 2);
    // mean of the nine SC temperatures = 25.3047 °C; the synthesis quotes 25.31 [D] (D1), a 0.005 °C rounding difference
    expect(Math.abs(v.T_summer - 25.31)).toBeLessThan(0.01);
    expect(v.N).toBe(1028);
    expect(reefPreset('tomasetti2023-sr2').params.find((p) => p.id === 'N')!.value).toBe(1036);
  });

  it('per-structure and per-reef units', () => {
    const s = reefPreset('tomasetti2023-sr1');
    const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM });
    expect(r.units.perStructureFactor).toBeCloseTo(1 / r.values.f_live, 14);
    expect(r.units.perReefFactor).toBe(50);
    // gross calcification = N·f_live·G_ind/M(CaCO₃)
    expect(r.L1.grossCalcification).toBeCloseTo((r.values.N * r.values.f_live * r.values.G_ind) / 100.086, 8);
  });

  it('Fodrie core mode reproduces F for every reef under Fodrie’s assumptions', () => {
    const s0 = reefPreset('fodrie2017-subtidal');
    const s = { ...fixedScenario(s0, { f_diss: 1, f_shell_cf_diss: 0, f_cf: 0, p_OC: 1 }), switches: { ...s0.switches, coreOrganicVector: 'carbohydrate' as const } };
    for (const reef of fodrieReefs('intertidal', 'subtidal', 'fringing')) {
      const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM, values: { B_inorg: reef.bInorg, B_org: reef.bOrg }, psiOverride: 0.6 });
      const F = fodrieFlux(reef.bInorg, reef.bOrg);
      expect(r.psiOverride!.atmospheric.L4).toBeCloseTo(-F * MOL_C_PER_M2_PER_MG_C_PER_HA, 9);
      expect(r.accounting.fodrie.FFixed).toBeCloseTo(F, 12);
    }
  });

  it('Chen mesocosms: oysters only during the experiment, per-oyster shell from Table 1, closed box', () => {
    const s = reefPreset('chen2025-oy2.0');
    const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
    // 41.98 mg C m⁻² d⁻¹ × 120 d of shell C = gross calcification in mol C m⁻²
    expect(r.L1.grossCalcification).toBeCloseTo((41.98 * 120 * 1e-3) / 12.011, 9);
    const resp = r.terms.find((t) => t.id === 'respiration')!.processes[0].extent;
    expect(resp[0]).toBe(0);
    expect(resp[11]).toBe(0);
    expect(resp[6]).toBeGreaterThan(0);
    expect(r.atmospheric.L3).toBeCloseTo(r.atmospheric.L4, 12);
    expect(activeParamIds(s)).not.toContain('H');
    expect(r.flags.some((f) => f.includes('C. gigas'))).toBe(true);
  });

  it('flags MISSING inputs with their assumed values', () => {
    const r = runReefModel({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere: ATM });
    expect(r.flags.some((f) => f.startsWith('MISSING input assumed: Counterfactual burial fraction'))).toBe(true);
    expect(r.flags.some((f) => f.includes('Additional (counterfactual) respiration fraction'))).toBe(true);
  });

  it('rejects impossible inputs with clear errors', () => {
    const s = reefPreset('tomasetti2023-sr1');
    expect(() => runReefModel({ scenario: s, options: T23, atmosphere: ATM, values: { T_winter: 30 } })).toThrow(/minimum temperature/);
    expect(() => runReefModel({ scenario: s, options: T23, atmosphere: ATM, values: { TA_amb: -1 } })).toThrow(/TA/);
    expect(() => runReefModel({ scenario: s, options: T23, atmosphere: ATM, psiOverride: 1.5 })).toThrow(/ψ/);
  });

  it('uses the registry vectors (e.g. bivalve respiration with atomic O:N)', () => {
    const s = reefPreset('tomasetti2023-sr1');
    const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM });
    const t = r.terms.find((x) => x.id === 'respiration')!;
    const v = getProcess('bivalve_respiration').vector({ RQ: r.values.RQ, ON: r.values.ON });
    expect(v.ammonium).toBeCloseTo(2 / r.values.RQ / r.values.ON, 14);
    expect(t.processes[0].processId).toBe('bivalve_respiration');
    expect(t.processes[1].processId).toBe('nitrification');
  });

  it('Tomasetti T_summer (the seasonal maximum) is never drawn below the SC summer mean', () => {
    const scMean = tomasettiSiteStatistics('SC').temperature.mean;
    for (const id of ['tomasetti2023-sr1', 'tomasetti2023-sr2']) {
      const p = getParam(reefPreset(id).params, 'T_summer');
      expect(quantileOf(p, 0)).toBeGreaterThanOrEqual(scMean);
      expect(quantileOf(p, 1)).toBe(tomasettiSiteStatistics().temperature.max);
      expect(p.value).toBe(scMean);
    }
    expect(quantileOf(getParam(baseParams(), 'T_summer'), 0)).toBeGreaterThanOrEqual(scMean);
  });

  it('Chen presets have no live-shell stock (shell height not given), whatever H the base registry carries', () => {
    for (const id of REEF_PRESET_IDS.filter((x) => x.startsWith('chen2025'))) {
      const s = reefPreset(id);
      const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
      expect(r.values.H).toBe(116.8);
      expect(Number.isNaN(r.L1.liveShellStock)).toBe(true);
    }
  });

  it('MISSING inputs that only change displayed numbers are flagged too (A_reef per reef, NO3_amb in the box run)', () => {
    const team = runReefModel({ scenario: reefPreset('team-template'), options: scenarioEngineOptions(reefPreset('team-template')), atmosphere: ATM });
    expect(team.flags.some((f) => f.startsWith('MISSING input assumed: Reef footprint area'))).toBe(true);
    const sr1 = runReefModel({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere: ATM });
    expect(sr1.flags.some((f) => f.startsWith('MISSING input assumed: Ambient nitrate'))).toBe(true);
    expect(displayParamIds(reefPreset('tomasetti2023-sr1'))).toEqual(['A_reef', 'NO3_amb']);
    expect(displayParamIds(reefPreset('fodrie2017-subtidal'))).toEqual(['A_reef']);
    // shown, not sampled
    expect(activeParamIds(reefPreset('tomasetti2023-sr1'))).not.toContain('A_reef');
    expect(activeParamIds(reefPreset('tomasetti2023-sr1'))).not.toContain('NO3_amb');
  });

  it('Dryad values vs the FOD p.6 text: losses on 2 of 3 subtidal and 7 of 9 fringing reefs (the text’s 3 and 8 count the sinks), flagged', () => {
    const losses = (st: 'subtidal' | 'fringing') => fodrieReefs(st).filter((r) => r.bInorg < 0).length;
    const sinks = (st: 'subtidal' | 'fringing') => fodrieReefs(st).filter((r) => fodrieFlux(r.bInorg, r.bOrg) < 0).length;
    expect([losses('subtidal'), fodrieReefs('subtidal').length]).toEqual([2, 3]);
    expect([losses('fringing'), fodrieReefs('fringing').length]).toEqual([7, 9]);
    expect([sinks('subtidal'), sinks('fringing')]).toEqual([3, 8]);
    const gains = fodrieReefs('subtidal', 'fringing')
      .filter((r) => r.bInorg >= 0)
      .map((r) => `${r.id} +${r.bInorg.toFixed(2)}`);
    expect(gains).toEqual(['SF9 +0.44', 'SM2 +4.03', 'SM3 +0.19']);
    for (const id of ['fodrie2017-intertidal', 'fodrie2017-subtidal', 'fodrie2017-fringing', 'team-template']) {
      const flag = reefPreset(id).flags.find((f) => f.startsWith('FOD p.6 text: net inorganic C fell on 3 of 3 subtidal and 8 of 9 fringing reefs'));
      expect(flag).toBeDefined();
      expect(flag).toContain('show 2 of 3 and 7 of 9');
      expect(flag).toContain('numbers of net-sink reefs (F < 0)');
    }
  });

  it('Dryad per-reef records: rates are stock ÷ age, ages 10–14 yr, densities for 11 of 19 reefs, SM6 flagged on the fringing presets', () => {
    const reefs = fodrieReefs('intertidal', 'subtidal', 'fringing');
    expect(reefs).toHaveLength(19);
    for (const r of reefs) {
      expect(r.provenance).toBe('R');
      expect(r.bInorg).toBe(r.inorgNetStock / r.ageYears);
      expect(r.bOrg).toBe(r.orgStock / r.ageYears);
      expect(r.yearBuilt === 1997 ? [13, 14] : [10, 11]).toContain(r.ageYears);
    }
    expect([FODRIE_CONSTANTS.reefAgeYears.min, FODRIE_CONSTANTS.reefAgeYears.max]).toEqual([10, 14]);
    expect(reefs.filter((r) => r.density !== undefined).map((r) => r.id)).toEqual(['SF1', 'SF4', 'SF6', 'SF7', 'SM1', 'SM2', 'SM3', 'SM6', 'SM7', 'SM8', 'SM9']);
    // the printed densities: 874 ± 159 (intertidal, 4 reefs) and 111 ± 19 (the 7 counted fringing reefs; no subtidal counts)
    expect(FODRIE_SETTINGS.subtidal.densityPer025m2.counted).toBe(0);
    const dens = fodrieReefs('fringing').flatMap((r) => (r.density === undefined ? [] : [r.density]));
    expect(dens.reduce((a, b) => a + b, 0) / dens.length).toBeCloseTo(111.29, 2);
    for (const id of ['fodrie2017-fringing', 'team-template']) {
      expect(reefPreset(id).flags.some((f) => f.startsWith('SM6 is listed as built in 2000'))).toBe(true);
      expect(reefPreset(id).flags.some((f) => f.startsWith('SM7: the Dryad workbook’s inorganic-C total'))).toBe(true);
    }
    for (const id of ['fodrie2017-intertidal', 'fodrie2017-subtidal']) expect(reefPreset(id).flags.some((f) => f.startsWith('SM6') || f.startsWith('SM7'))).toBe(false);
    // SM7 as archived (its top 5-cm section, 26.53 Mg C ha⁻¹, is outside the workbook's inorganic sum) and with it
    const sm7 = fodrieReefs('fringing').find((r) => r.id === 'SM7')!;
    expect(sm7.bInorg).toBeCloseTo(-1.8629, 4);
    expect((sm7.inorgNetStock + 26.5294) / sm7.ageYears).toBeCloseTo(0.1779, 4);
  });

  it('signed ψ in the f_diss note follows the app convention (+ψ = uptake credit)', () => {
    const note = getParam(baseParams(), 'f_diss').note;
    expect(note).not.toContain('−ψ credit');
    expect(note).toContain('+ψ uptake credit');
  });
});

describe('respiration: R_ind is a reef-community dark O₂ flux (no double booking of biodeposit remineralisation)', () => {
  const sr1 = (values: Record<string, number>) => runReefModel({ scenario: fixedScenario(reefPreset('tomasetti2023-sr1'), values), options: T23, atmosphere: ATM });

  it('with the biodeposit block netting to 0, adding biodeposition raises L4 by ΣB_dep (it was exactly 0 when double-booked)', () => {
    // all remineralised aerobically on the reef, as in the counterfactual; f_nit 0.5 makes excretion + nitrification TA-neutral
    const base = { f_resp: 1, eps_bur: 0, f_cf: 0, w_aer: 1, w_den: 0, w_SR: 0, f_nit: 0.5 };
    const r0 = sr1({ ...base, b_dep: 0 });
    const r15 = sr1({ ...base, b_dep: 15 });
    expect(Math.abs(r15.terms.find((t) => t.id === 'biodepositBurial')!.annual.committed)).toBeLessThan(1e-12);
    expect(Math.abs(r15.terms.find((t) => t.id === 'anaerobicPathways')!.annual.committed)).toBeLessThan(1e-12);
    const dL4 = r15.atmospheric.L4 - r0.atmospheric.L4;
    expect(dL4).toBeGreaterThan(0);
    expect(dL4 / r15.L1.biodeposition).toBeCloseTo(1, 10);
    expect(r15.L1.oysterRespiration).toBeCloseTo(r15.L1.communityRespiration - r15.L1.biodeposition, 9);
    expect(r15.L1.respiredAdditional).toBeCloseTo(r15.L1.oysterRespiration, 12);
    expect(r15.warnings.some((w) => w.includes('respiration attributed to oysters is set to 0'))).toBe(false);
  });

  it('a month whose on-reef biodeposit remineralisation exceeds the community flux is clipped at 0, with a warning', () => {
    const r = sr1({ b_dep: 30, eps_bur: 0 });
    expect(r.L1.oysterRespiration).toBe(0);
    expect(Math.abs(r.terms.find((t) => t.id === 'respiration')!.annual.committed)).toBeLessThan(1e-15);
    expect(r.warnings.some((w) => w.includes('respiration attributed to oysters is set to 0'))).toBe(true);
  });

  it('R_ind is labelled as the community dark O₂ flux, an upper bound on oyster respiration', () => {
    const p = getParam(baseParams(), 'R_ind');
    expect(p.label).toContain('dark O₂ flux');
    expect(p.label).toContain('community');
    expect(p.note).toContain('upper bound');
  });
});

describe('imported shell: counterfactual dissolution f_cf,shell in L4', () => {
  for (const id of ['fodrie2017-fringing', 'tomasetti2023-sr1']) {
    it(`${id}: L4 falls with f_cf,shell by exactly the imported-cultch credit; conservation holds`, () => {
      const s = reefPreset(id);
      const at = (f: number) => runReefModel({ scenario: fixedScenario(s, { f_shell_cf_diss: f }), options: scenarioEngineOptions(s), atmosphere: ATM });
      const r0 = at(0);
      const r1 = at(1);
      expect(r1.atmospheric.L4).toBeLessThan(r0.atmospheric.L4);
      // f = 0 is the full credit: the same as treating the cultch as reef-formed (no counterfactual)
      const reefFormed = runReefModel({ scenario: { ...s, switches: { ...s.switches, cultchProvenance: 'reef-formed' } }, options: scenarioEngineOptions(s), atmosphere: ATM });
      expect(r0.atmospheric.L4).toBeCloseTo(reefFormed.atmospheric.L4, 10);
      const credit0 = r0.accounting.shellProvenance.newAlkalinityCredit;
      expect(credit0).toBeGreaterThan(0);
      expect(Math.abs(r0.atmospheric.L4 - r1.atmospheric.L4 - credit0)).toBeLessThan(1e-9);
      expect(Math.abs(r1.accounting.shellProvenance.newAlkalinityCredit)).toBeLessThan(1e-9);
      for (const r of [r0, r1]) {
        const scale = Math.max(1, Math.abs(r.L1.netCalcification), Math.abs(r.L1.dissolved));
        expect(Math.abs(r.checks.carbonResidual)).toBeLessThan(1e-10 * scale);
        expect(Math.abs(r.checks.alkalinityResidual)).toBeLessThan(1e-10 * scale);
        expect(r.checks.decompositionResidual).toBeLessThan(1e-10 * scale);
      }
      // the counterfactual dissolution is booked in the control box
      const cf = r1.boxProcesses.control.filter((p) => p.processId === 'caco3_dissolution').flatMap((p) => p.extent);
      expect(cf.reduce((a, b) => a + b, 0)).toBeCloseTo(r1.L1.dissolvedCounterfactual, 12);
      // f_cf,shell = 1: all dissolving imported shell is counterfactual (core: all shell lost is booked as planted cultch)
      const importedDissolved = s.mode === 'core' ? r1.L1.dissolved : r1.values.f_diss * r1.values.k_cultch * r1.L1.cultchInventory;
      expect(r1.L1.dissolvedCounterfactual).toBeCloseTo(importedDissolved, 9);
    });
  }
});

describe('core mode: the shell turnover behind the net change (new shell G_core = B_inorg + shell lost L_core)', () => {
  // the same reef in both modes: G mol CaCO₃ m⁻² yr⁻¹ of new shell, LOSS mol of cultch lost, nothing else
  const mech = (G: number, LOSS: number, fDiss: number, fShell: number) =>
    runReefModel({
      scenario: fixedScenario(reefPreset('tomasetti2023-sr1'), {
        f_live: 1,
        N: 1000,
        G_ind: (G * M_CACO3) / 1000,
        k_diss: 0,
        C_cultch: LOSS / MOL_C_PER_M2_PER_MG_C_PER_HA,
        k_cultch: 1,
        f_resp: 0,
        b_dep: 0,
        P_mac: 0,
        f_diss: fDiss,
        f_shell_cf_diss: fShell,
      }),
      options: T23,
      atmosphere: ATM,
      psiOverride: 0.6,
    });
  const core = (G: number, LOSS: number, fDiss: number, fShell: number) => {
    const s = reefPreset('fodrie2017-fringing');
    return runReefModel({
      scenario: fixedScenario(s, { B_inorg: (G - LOSS) / MOL_C_PER_M2_PER_MG_C_PER_HA, B_org: 0, L_core: LOSS / MOL_C_PER_M2_PER_MG_C_PER_HA, f_diss: fDiss, f_shell_cf_diss: fShell }),
      options: scenarioEngineOptions(s),
      atmosphere: ATM,
      psiOverride: 0.6,
    });
  };

  it('net loss (G 10, loss 11): core and mechanistic modes give the same L4 with ψ fixed at 0.6', () => {
    expect(mech(10, 11, 1, 0).L1.shellStockChange).toBeCloseTo(-1, 10);
    for (const [fDiss, expected] of [
      [1, 0.6],
      [0.5, -2.7],
      [0, -6],
    ]) {
      expect(mech(10, 11, fDiss, 0).psiOverride!.atmospheric.L4).toBeCloseTo(expected, 9);
      expect(core(10, 11, fDiss, 0).psiOverride!.atmospheric.L4).toBeCloseTo(expected, 9);
    }
    // with a counterfactual for the imported cultch, both modes agree too
    expect(core(10, 11, 0.5, 0.5).psiOverride!.atmospheric.L4).toBeCloseTo(mech(10, 11, 0.5, 0.5).psiOverride!.atmospheric.L4, 9);
  });

  it('net gain (G 12, loss 11, f_diss 0.5): −3.9 in both modes', () => {
    expect(mech(12, 11, 0.5, 0).psiOverride!.atmospheric.L4).toBeCloseTo(-3.9, 9);
    expect(core(12, 11, 0.5, 0).psiOverride!.atmospheric.L4).toBeCloseTo(-3.9, 9);
    const r = core(12, 11, 0.5, 0);
    expect(r.L1.grossCalcification).toBeCloseTo(12, 9);
    expect(r.L1.shellLoss).toBeCloseTo(11, 9);
    expect(r.L1.shellExported).toBeCloseTo(5.5, 9);
    expect(r.L1.shellStockChange).toBeCloseTo(1, 9);
  });

  it('at f_diss = 1 and f_cf,shell = 0, the turnover drops out month by month (computed ψ): Fodrie’s netting', () => {
    const s = reefPreset('fodrie2017-fringing');
    const run = (B_inorg: number, L_core: number) =>
      runReefModel({ scenario: fixedScenario(s, { B_inorg, B_org: 0.5, L_core, f_diss: 1, f_shell_cf_diss: 0 }), options: scenarioEngineOptions(s), atmosphere: ATM }).atmospheric.L4;
    for (const B of [-1.6, 0.2, 4.1]) {
      expect(run(B, 12)).toBeCloseTo(run(B, Math.max(0, -B)), 10);
    }
  });

  it('the shell-to-C switch rescales the cored inorganic C from the Dryad workbook’s 0.11; the default leaves it as cored', () => {
    expect(shellToCFactor('fodrie')).toBe(0.11);
    const s = reefPreset('fodrie2017-fringing');
    expect(s.switches.shellToC).toBe('fodrie');
    const at = (shellToC: ReefScenario['switches']['shellToC']) =>
      runReefModel({
        scenario: { ...fixedScenario(s, { B_inorg: 2, B_org: 0.5, L_core: 3 }), switches: { ...s.switches, shellToC } },
        options: scenarioEngineOptions(s),
        atmosphere: ATM,
      });
    const cored = at('fodrie');
    // as cored: new shell G_core = B_inorg + L_core = 5 Mg C ha⁻¹ yr⁻¹, shell lost 3
    expect(cored.L1.grossCalcification).toBeCloseTo(5 * MOL_C_PER_M2_PER_MG_C_PER_HA, 9);
    expect(cored.L1.shellLoss).toBeCloseTo(3 * MOL_C_PER_M2_PER_MG_C_PER_HA, 9);
    for (const id of ['whole-shell', 'stoichiometric'] as const) {
      const r = at(id);
      expect(r.L1.grossCalcification / cored.L1.grossCalcification).toBeCloseTo(shellToCFactor(id) / 0.11, 12);
      expect(r.L1.shellLoss / cored.L1.shellLoss).toBeCloseTo(shellToCFactor(id) / 0.11, 12);
    }
    // 0.111 / 0.11 and 0.114 / 0.11 (FOD p.3 prints 0.95 × 0.111 = 0.1055, which the cores do not use)
    expect(shellToCFactor('whole-shell') / 0.11).toBeCloseTo(1.0091, 4);
    expect(shellToCFactor('stoichiometric') / 0.11).toBeCloseTo(1.0364, 4);
  });

  it('L_core below max(0, −B_inorg) is raised to it with a warning (no new shell retained)', () => {
    const s = reefPreset('fodrie2017-fringing');
    const opts = scenarioEngineOptions(s);
    const low = runReefModel({ scenario: fixedScenario(s, { B_inorg: -4, L_core: 1 }), options: opts, atmosphere: ATM });
    const atNet = runReefModel({ scenario: fixedScenario(s, { B_inorg: -4, L_core: 4 }), options: opts, atmosphere: ATM });
    expect(low.warnings.some((w) => w.includes('raised to it'))).toBe(true);
    expect(low.atmospheric.L4).toBeCloseTo(atNet.atmospheric.L4, 12);
    expect(atNet.warnings.some((w) => w.includes('raised to it'))).toBe(false);
    expect(low.L1.grossCalcification).toBe(0);
    expect(low.L1.shellLoss).toBeCloseTo(4 * MOL_C_PER_M2_PER_MG_C_PER_HA, 9);
  });

  it('the L_core range comes from the planted-cultch loss check (ext:reef_carbon D3), valid for every reef, core mode only', () => {
    expect(plantedCultchLossRate(3, 11)).toBeCloseTo(8.61, 2);
    expect(plantedCultchLossRate(3, 14)).toBeCloseTo(7.05, 2);
    expect(plantedCultchLossRate(10, 14)).toBeCloseTo(4.56, 2);
    expect(CULTCH_LOSS_RATE_MAX).toBe(plantedCultchLossRate(3, 14));
    // never more than the planted cultch over the oldest reef age (14 yr, the Dryad per-reef ages are 10–14 yr) …
    expect(CULTCH_LOSS_RATE_MAX).toBeLessThan(102.8 / FODRIE_CONSTANTS.reefAgeYears.max);
    // … and inside every reef's own cap, above every reef's net loss (the floor max(0, −B_inorg))
    for (const r of fodrieReefs('intertidal', 'subtidal', 'fringing')) {
      expect(CULTCH_LOSS_RATE_MAX).toBeLessThanOrEqual(plantedCultchLossRate(3, r.ageYears));
      expect(CULTCH_LOSS_RATE_MAX).toBeGreaterThan(-r.bInorg);
    }
    for (const id of ['fodrie2017-intertidal', 'fodrie2017-subtidal', 'fodrie2017-fringing', 'team-template']) {
      const p = getParam(reefPreset(id).params, 'L_core');
      expect(p.status).toBe('MA');
      expect(p.dist).toEqual({ kind: 'uniform', min: 0, max: CULTCH_LOSS_RATE_MAX });
      expect(activeParamIds(reefPreset(id))).toContain('L_core');
    }
    expect(activeParamIds(reefPreset('tomasetti2023-sr1'))).not.toContain('L_core');
  });
});

describe('shell loss as a fraction of the standing stock; series outside the measured span', () => {
  it('live-shell loss = 0.10 × the live-shell CaCO₃ stock (WAL p.899–900), 31.28 mol m⁻² yr⁻¹ for SR1 at the defaults', () => {
    const r = runReefModel({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere: ATM });
    const v = r.values;
    expect(v.k_diss).toBe(0.1);
    const stockMol = (r.L1.liveShellStock * 1000 * v.f_CaCO3) / M_CACO3;
    const dissolved = r.terms.find((t) => t.id === 'shellDissolution')!.processes[0].extent.reduce((a, b) => a + b, 0);
    expect(dissolved / v.f_diss).toBeCloseTo(0.1 * stockMol, 9);
    expect(0.1 * stockMol).toBeCloseTo(31.28, 2);
    expect(getParam(baseParams(), 'k_diss').dist).toEqual({ kind: 'loguniform', min: 0.069, max: 0.3 });
    expect(getParam(baseParams(), 'k_cultch').dist).toEqual({ kind: 'loguniform', min: 0.005, max: 0.3 });
  });

  it('a "hold" series keeps the last measured value outside its span; a periodic one interpolates across the gap', () => {
    expect(periodicInterpolate([10, 20], [1, 2], 30, 'hold')).toBe(2);
    expect(periodicInterpolate([10, 20], [1, 2], 5, 'hold')).toBe(2);
    expect(periodicInterpolate([10, 20], [1, 2], 30)).toBeCloseTo(2 - 10 / 355.25, 14);
    expect(periodicInterpolate([10, 20], [1, 2], 15, 'hold')).toBe(1.5);
    expect(outsideSeriesSpan([10, 20], 15)).toBe(false);
    expect(outsideSeriesSpan([10, 20], 25)).toBe(true);
    expect(outsideSeriesSpan([10, 20], 5)).toBe(true);
    expect(outsideSeriesSpan([10, 20], 375.25 + 5)).toBe(false);
  });

  it('Chen: equilibration after 6 Oct and months outside 8 Jun–6 Oct use the last measured temperature, flagged as not measured', () => {
    const s = reefPreset('chen2025-oy2.0');
    const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
    expect(r.values.T_eq_lag).toBe(45);
    expect(r.months[8].temperatureEq).toBe(20.6);
    expect(r.months[8].outsideData.temperatureEq).toBe(true);
    for (const m of r.months.slice(0, 5)) {
      expect(m.outsideData.temperature).toBe(true);
      expect(m.outsideData.salinity).toBe(true);
      expect(m.temperature).toBe(20.6); // no invented warming through the Bohai Bay winter
    }
    for (const m of r.months.slice(5, 9)) expect(m.outsideData.temperature).toBe(false);
    expect(r.flags.some((f) => f.startsWith('Temperature measured only 8 Jun–6 Oct'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('outside the measured temperature series'))).toBe(true);
    // parameterised water is never flagged
    const t = runReefModel({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere: ATM });
    expect(t.months.every((m) => !m.outsideData.temperature && !m.outsideData.temperatureEq && !m.outsideData.salinity)).toBe(true);
  });
});
