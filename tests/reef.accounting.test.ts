/**
 * Published bookkeeping reproduced by src/models/reef/accounting.ts (synthesis E18–E21) and the accounting views:
 *  - Fodrie et al. 2017 (E18): F = 0.6·B_inorg − B_org by setting and reef, disturbance and break-even, shell-to-C
 *    factors, t-CIs of the means vs the printed "95% CI" (≈ mean ± 2 SD of reefs), ψ sweep;
 *  - Waldbusser et al. 2013 TA budget (E19); Chen et al. 2025 ledger (E20); Moore et al. 2023 conversions (E21);
 *  - views: stock-based credit kept apart from atmospheric removal; Fodrie's sign; team algorithm provenances.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../src/engine';
import { FODRIE_SETTINGS, fodrieReefs } from '../src/data/fodrie2017';
import {
  chenLedger,
  fodrieFlux,
  fodrieSettingStatistics,
  molCPerM2ToMgCPerHa,
  mgCPerHaToMolCPerM2,
  psiAtPCO2,
  reefPreset,
  runReefModel,
  scenarioEngineOptions,
  withOverrides,
  type ReefScenario,
} from '../src/models/reef';
import { REEF_TARGETS } from '../src/validation/reefTargets';

const ATM = { xCO2: 420, pressureAtm: 1 };

function fixedScenario(base: ReefScenario, values: Record<string, number>): ReefScenario {
  const fixed = (value: number) => ({ value, dist: { kind: 'fixed' as const } });
  return { ...base, params: withOverrides(base.params, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, fixed(v)]))) };
}

function expectTarget(id: string) {
  const t = REEF_TARGETS.find((x) => x.id === id)!;
  const checks = t.run();
  expect(checks.length).toBeGreaterThan(0);
  for (const c of checks) {
    expect(c.pass, `${id}: ${c.quantity} expected ${c.expected} ± ${c.tolerance} (${c.mode}), got ${c.actual}`).toBe(true);
  }
}

describe('published bookkeeping (validation targets)', () => {
  for (const id of ['E18', 'E19', 'E20', 'E21']) it(`${id} passes every check`, () => expectTarget(id));
});

describe('Fodrie et al. 2017 by setting', () => {
  it('the printed "95% CI" is the reef-level interval (mean ± 2 SD of the Dryad values), not a CI of the mean', () => {
    for (const st of ['intertidal', 'subtidal', 'fringing'] as const) {
      const s = fodrieSettingStatistics(fodrieReefs(st));
      const printed = FODRIE_SETTINGS[st].printedInterval;
      // printed to 0.1: within half its last digit
      expect(Math.abs(s.reefInterval[0] - printed[0])).toBeLessThanOrEqual(0.05);
      expect(Math.abs(s.reefInterval[1] - printed[1])).toBeLessThanOrEqual(0.05);
    }
    // n = 7: the t-CI of the mean is narrower than the reef-level interval; n = 3 (t₂ = 4.30): it is wider and includes 0
    const it7 = fodrieSettingStatistics(fodrieReefs('intertidal'));
    expect(it7.meanCI95[1] - it7.meanCI95[0]).toBeLessThan(it7.reefInterval[1] - it7.reefInterval[0]);
    const sub = fodrieSettingStatistics(fodrieReefs('subtidal'));
    expect(sub.meanCI95[0]).toBeLessThan(0);
    expect(sub.meanCI95[1]).toBeGreaterThan(0);
    // fringing: the data-based s.e. is 0.46 (the printed 0.4 divides the SD by √10, n = 9); the t-CI still excludes 0
    const fr = fodrieSettingStatistics(fodrieReefs('fringing'));
    expect(fr.seF).toBeCloseTo(0.4603, 3);
    expect(fr.meanCI95[0]).toBeCloseTo(-2.3997, 3);
    expect(fr.meanCI95[1]).toBeCloseTo(-0.2769, 3);
  });

  it('setting means of the Dryad values reproduce the printed F (7.1, −1.0, −1.3) and the workbook’s own means', () => {
    const it7 = fodrieSettingStatistics(fodrieReefs('intertidal'));
    const sub = fodrieSettingStatistics(fodrieReefs('subtidal'));
    const fr = fodrieSettingStatistics(fodrieReefs('fringing'));
    // workbook 'Restor Summ .6 Correct' AE23, AE26, AE29 (stocks rounded to 0.0001 here)
    expect(it7.meanF).toBeCloseTo(7.069513, 4);
    expect(sub.meanF).toBeCloseTo(-1.036794, 4);
    expect(fr.meanF).toBeCloseTo(-1.338292, 4);
    expect([it7.meanBInorg, it7.meanBOrg].map((x) => +x.toFixed(4))).toEqual([15.1788, 2.0378]);
    expect([sub.meanBInorg, sub.meanBOrg].map((x) => +x.toFixed(4))).toEqual([-0.2028, 0.9151]);
    expect([fr.meanBInorg, fr.meanBOrg].map((x) => +x.toFixed(4))).toEqual([-0.9717, 0.7553]);
  });

  it('P(F < 0) across reefs: all intertidal reefs are sources, all subtidal and 8 of 9 fringing reefs sinks (ψ 0.6)', () => {
    expect(fodrieSettingStatistics(fodrieReefs('intertidal')).fractionSinks).toBe(0);
    expect(fodrieSettingStatistics(fodrieReefs('subtidal')).fractionSinks).toBe(1);
    expect(fodrieSettingStatistics(fodrieReefs('fringing')).fractionSinks).toBeCloseTo(8 / 9, 14);
  });

  it('about 44% of the fringing-reef sink is the ψ credit for net inorganic loss (synthesis C6; ext:reef_carbon A3c)', () => {
    const s = fodrieSettingStatistics(fodrieReefs('fringing'));
    const share = (0.6 * s.meanBInorg) / fodrieFlux(s.meanBInorg, s.meanBOrg);
    expect(share).toBeCloseTo(0.4357, 3);
  });

  it('unit conversion Mg C ha⁻¹ ↔ mol C m⁻² (100 g C m⁻² per Mg C ha⁻¹)', () => {
    expect(mgCPerHaToMolCPerM2(1)).toBeCloseTo(100 / 12.011, 12);
    expect(molCPerM2ToMgCPerHa(mgCPerHaToMolCPerM2(7.1))).toBeCloseTo(7.1, 12);
  });
});

describe('Chen et al. 2025 ledger', () => {
  it('break-even burial fraction f* = ψ/(SOC_F/C_shell) spans 37–60% with ψ computed for Chen water (synthesis F17)', () => {
    const psis = [20.6, 25.9, 29.2].map((T) => psiAtPCO2(2750, 420, T, 29, DEFAULT_OPTIONS));
    const L = chenLedger([Math.min(...psis), Math.max(...psis)]);
    const all = L.rows.flatMap((r) => r.breakEvenBurial);
    expect(Math.min(...all)).toBeCloseTo(0.37, 2);
    expect(Math.max(...all)).toBeCloseTo(0.6, 2);
  });

  it('shell growth implies about twice the observed TA drop at Oy2.0–Oy4.0 (diagnostic X)', () => {
    const L = chenLedger();
    const observed = { 'Oy2.0': 2755 - 2520, 'Oy4.0': 2755 - 2354 }; // [F] Fig. 1F
    expect(L.rows[2].taDropFromShell / observed['Oy2.0']).toBeGreaterThan(2);
    expect(L.rows[3].taDropFromShell / observed['Oy4.0']).toBeGreaterThan(1.9);
  });
});

describe('accounting views', () => {
  it('stock-based credits are storage; the chemistry ledger and Fodrie’s F carry their own signs', () => {
    const s = reefPreset('fodrie2017-intertidal');
    const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
    const a = r.accounting;
    // intertidal: large net calcification → stored carbon is positive …
    expect(a.stock.allStoredCredit).toBeGreaterThan(0);
    expect(a.stock.inorganicStored).toBeGreaterThan(0);
    // … Fodrie's F is a source (positive) …
    expect(a.fodrie.FFixed).toBeGreaterThan(0);
    expect(a.fodrie.FFixed).toBeCloseTo(7.0695, 3);
    // … and the chemistry ledger agrees on the direction (negative = release)
    expect(r.atmospheric.L4).toBeLessThan(0);
    expect(a.fodrie.FComputed).toBeGreaterThan(a.fodrie.FFixed); // computed ψ > 0.6 here
  });

  it('subtidal: Fodrie’s mean is a sink; the full ledger reproduces that sign under his assumptions and reports what the MA medians imply', () => {
    const s = reefPreset('fodrie2017-subtidal');
    const options = scenarioEngineOptions(s);
    const r = runReefModel({ scenario: s, options, atmosphere: ATM });
    expect(r.accounting.fodrie.FFixed).toBeCloseTo(-1.0368, 3);
    // Fodrie's assumptions: all lost shell dissolves, no counterfactual for the planted shell or the organic C
    const fod = runReefModel({ scenario: fixedScenario(s, { f_diss: 1, f_shell_cf_diss: 0, f_cf: 0 }), options, atmosphere: ATM });
    expect(fod.atmospheric.L4).toBeGreaterThan(0);
    // with the MA medians (shell lost behind the net change L_core, half of it exported undissolved, half of the planted
    // shell counterfactually dissolved) the release from forming the new shell outweighs the credits
    expect(r.atmospheric.L4).toBeLessThan(0);
    expect(r.flags.some((f) => f.startsWith('MISSING input assumed: Shell lost behind the net change'))).toBe(true);
    // the team algorithm credits nothing here: the reefs lost inorganic C
    expect(r.accounting.team.creditedInorganic).toBe(0);
  });

  it('shell provenance: the cycle view keeps live-shell dissolution and drops only reef-formed cultch (SR1)', () => {
    const s = reefPreset('tomasetti2023-sr1');
    const options = scenarioEngineOptions(s);
    const imported = runReefModel({ scenario: s, options, atmosphere: ATM });
    const reefFormed = runReefModel({ scenario: { ...s, switches: { ...s.switches, cultchProvenance: 'reef-formed' } }, options, atmosphere: ATM });
    const ip = imported.accounting.shellProvenance;
    const rp = reefFormed.accounting.shellProvenance;
    const term = (r: typeof imported, id: string) => r.terms.find((t) => t.id === id)!.annual.committed;
    expect(ip.cycle).toBe(ip.inSystem);
    expect(ip.liveShellCredit).toBeCloseTo(term(imported, 'shellDissolution'), 12);
    expect(ip.reefFormedCultchCredit).toBe(0);
    expect(ip.newAlkalinityCredit).toBeCloseTo(term(imported, 'cultchDissolution'), 12);
    expect(rp.inSystem - rp.cycle).toBeCloseTo(term(reefFormed, 'cultchDissolution'), 12);
    expect(Math.abs(rp.inSystem - rp.cycle - rp.regenerationCredit)).toBeGreaterThan(1); // not the whole regeneration credit
    expect(rp.regenerationCredit).toBeCloseTo(rp.liveShellCredit + rp.reefFormedCultchCredit, 12);
  });

  it('core mode: the cultch provenance applies to the dissolution of the shell lost, net of its counterfactual', () => {
    const s = reefPreset('fodrie2017-fringing');
    const options = scenarioEngineOptions(s);
    const imported = runReefModel({ scenario: s, options, atmosphere: ATM });
    const reefFormed = runReefModel({ scenario: { ...s, switches: { ...s.switches, cultchProvenance: 'reef-formed' } }, options, atmosphere: ATM });
    expect(imported.accounting.shellProvenance.liveShellCredit).toBe(0);
    expect(imported.accounting.shellProvenance.newAlkalinityCredit).toBeGreaterThan(0);
    // reef-formed: no counterfactual, and the cycle view removes exactly the dissolution credit of the shell lost
    expect(reefFormed.L1.dissolvedCounterfactual).toBe(0);
    const p = reefFormed.accounting.shellProvenance;
    expect(p.reefFormedCultchCredit).toBeGreaterThan(imported.accounting.shellProvenance.newAlkalinityCredit);
    expect(p.inSystem - p.cycle).toBeCloseTo(p.reefFormedCultchCredit, 12);
  });

  it('the team template exposes the team algorithm with the chemistry value of the credited carbon', () => {
    const s = reefPreset('team-template');
    expect(s.switches.teamAlgorithm).toBe(true);
    const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM, values: { B_inorg: 4.1, B_org: 0.7 } });
    const t = r.accounting.team;
    expect(t.creditedInorganic).toBeGreaterThan(0);
    expect(t.chemistryValue).toBeLessThan(0); // reef-formed shell is a source of ψ per mol
    expect(t.overstatement).toBeGreaterThan(t.creditedInorganic); // credit +1, chemistry −ψ
  });
});
