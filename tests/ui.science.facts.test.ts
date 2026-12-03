/**
 * Science tab live numbers (src/ui/modules/science/facts.ts, referenceWaters.ts, processTable.ts) cross-checked
 * against the independent seacarb 3.4.3 values of docs/SCIENCE_SYNTHESIS.md ([C] values in B3, B4, E5, E6, E11–E13,
 * E23–E25, F2) and against values printed in the sources. These are cross-checks of the engine as used by the tab,
 * at the synthesis conditions: constants as documented by each source, air pCO₂ fixed at 420 µatm, h = 2 m,
 * k = 2 and 5 cm h⁻¹.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../src/engine';
import { computeLiveFacts, type LiveFacts } from '../src/ui/modules/science/facts';
import { REFERENCE_STATE_IDS, evaluateAll, type EvalContext, type RefResult } from '../src/ui/modules/science/referenceWaters';

const ctx: EvalContext = { mode: 'documented', settingsOptions: DEFAULT_OPTIONS, air: { mode: 'fixed', pCO2: 420 } };
const input = { ctx, eqStateId: 'shinnecock:insitu', depth: 2, kLow: 2, kHigh: 5, residenceTime: 8.45 };

let facts: LiveFacts;
let elapsedMs = 0;
{
  const t0 = performance.now();
  facts = computeLiveFacts(input);
  elapsedMs = performance.now() - t0;
}

const byId = (id: string): RefResult => {
  const r = facts.ref.find((x) => x.stateId === id);
  if (!r) throw new Error(`missing ${id}`);
  return r;
};

describe('reference waters (synthesis B4, E13; seacarb [C] values)', () => {
  it('evaluates every state without errors', () => {
    expect(facts.errors).toEqual([]);
    expect(facts.ref.length).toBe(REFERENCE_STATE_IDS.length);
    for (const r of facts.ref) expect(Number.isFinite(r.psi), r.label).toBe(true);
  });
  it('Pernet App. A: β 0.854, s 1.171, ψ 0.708 instantaneous, 0.714 for a 100 µmol/kg step (printed 0.71)', () => {
    const r = byId('pernet:initial');
    expect(r.beta).toBeCloseTo(0.8538, 3);
    expect(r.q).toBeCloseTo(1.171, 2);
    expect(r.psi).toBeCloseTo(0.708, 3);
    expect(r.psiFinite100).toBeCloseTo(0.714, 3);
    expect(r.psiFinite100).toBeGreaterThanOrEqual(r.psi);
    expect(r.pCO2).toBeCloseTo(397.3, 0);
  });
  it('Hooper L4: ψ 0.702, RF 11.356, slow-down factor 13.19', () => {
    const r = byId('hooper:l4');
    expect(r.psi).toBeCloseTo(0.702, 3);
    expect(r.revelle).toBeCloseTo(11.356, 2);
    expect(r.slowdown).toBeCloseTo(13.19, 1);
  });
  it('Zeebe: Fig. 1 origin s 1.222, ψ 0.637; p.146 state TA 2300.6, closed Δ[CO2*] 0.0301 vs ψ 0.631', () => {
    expect(byId('zeebe:fig1').q).toBeCloseTo(1.222, 2);
    expect(byId('zeebe:fig1').psi).toBeCloseTo(0.637, 3);
    const z = byId('zeebe:p146');
    expect(z.alkalinity).toBeCloseTo(2300.6, 0);
    expect(z.co2RiseClosed).toBeCloseTo(0.0301, 3);
    expect(z.psi).toBeCloseTo(0.631, 3);
  });
  it('Shinnecock SC mean at 420 µatm: ψ 0.676 / 0.716 / 0.752 / 0.819 at 25.3 / 20 / 15 / 5 °C; β 0.838, s 1.194', () => {
    expect(byId('shinnecock:insitu').psi).toBeCloseTo(0.676, 2);
    expect(byId('shinnecock:insitu').beta).toBeCloseTo(0.838, 2);
    expect(byId('shinnecock:insitu').q).toBeCloseTo(1.194, 2);
    expect(byId('shinnecock:20').psi).toBeCloseTo(0.716, 2);
    expect(byId('shinnecock:15').psi).toBeCloseTo(0.752, 2);
    expect(byId('shinnecock:5').psi).toBeCloseTo(0.819, 2);
    expect(byId('shinnecock:insitu').revelle).toBeCloseTo(10.67, 1);
    expect(byId('shinnecock:insitu').slowdown).toBeCloseTo(14.38, 0);
  });
  it('illustrative water TA 2100, S 29, 25 °C: ψ 0.602 / 0.679 / 0.820 / 0.897 at 280 / 420 / 1000 / 2000 µatm', () => {
    expect(byId('generic:280').psi).toBeCloseTo(0.602, 2);
    expect(byId('generic:air').psi).toBeCloseTo(0.679, 2);
    expect(byId('generic:1000').psi).toBeCloseTo(0.82, 2);
    expect(byId('generic:2000').psi).toBeCloseTo(0.897, 2);
    // B3 slow-down factors 15.08 / 4.45 / 2.04 at 400 / 1000 / 2000 µatm
    expect(byId('generic:400').slowdown).toBeCloseTo(15.08, 1);
    expect(byId('generic:1000').slowdown).toBeCloseTo(4.45, 1);
    expect(byId('generic:2000').slowdown).toBeCloseTo(2.04, 1);
  });
  it('Chen water: initial pCO2 518.9 µatm, Ω_cal 5.89, ψ 0.670; at 420 µatm ψ 0.673 / 0.630 / 0.603 (20.6 / 25.9 / 29.2 °C)', () => {
    const r = byId('chen:initial');
    expect(r.pCO2).toBeCloseTo(518.9, 0);
    expect(r.omegaCalcite).toBeCloseTo(5.89, 1);
    expect(r.psi).toBeCloseTo(0.67, 2);
    expect(byId('chen:20.6').psi).toBeCloseTo(0.673, 2);
    expect(byId('chen:25.9').psi).toBeCloseTo(0.63, 2);
    expect(byId('chen:29.2').psi).toBeCloseTo(0.603, 2);
  });
  it('settings mode uses the settings constants for every water', () => {
    const rs = evaluateAll({ ...ctx, mode: 'settings' });
    for (const r of rs) expect(r.options).toEqual(DEFAULT_OPTIONS);
  });
});

describe('Tomasetti Table 5 facts (synthesis D1, E1)', () => {
  it('reef − control anomalies computed from the dataset', () => {
    const t = facts.t23;
    expect(t.nPairs).toBe(18);
    expect(t.meanDTA).toBeCloseTo(-30.4, 1);
    expect(t.meanDDIC).toBeCloseTo(-11.2, 1);
    expect(t.medianDTA).toBeCloseTo(-34.35, 2);
    expect(t.nNegDTA).toBe(15);
    expect(t.ratio).toBeCloseTo(2.7, 1);
    expect(t.calcificationEq).toBeCloseTo(15.2, 1);
    expect(t.dicOrganic).toBeCloseTo(4.0, 1);
    expect(t.meanDpCO2Printed).toBeCloseTo(141, 0);
    expect(t.nEvents).toBe(9);
    expect(t.nNightDawn).toBe(6);
    expect(t.dS0910.map((v) => Number(v.toFixed(2)))).toEqual([0.67, 0.73]);
  });
  it('ψ in situ 0.674–0.926 (mean 0.830); at 420 µatm 0.657–0.714; Ω_ar < 1 in 12 of 27', () => {
    const t = facts.t23;
    expect(t.psiInSitu.min).toBeCloseTo(0.674, 2);
    expect(t.psiInSitu.max).toBeCloseTo(0.926, 2);
    expect(t.psiInSitu.mean).toBeCloseTo(0.83, 2);
    expect(t.psiAtAir.min).toBeCloseTo(0.657, 2);
    expect(t.psiAtAir.max).toBeCloseTo(0.714, 2);
    expect(t.nOmegaArBelow1).toBe(12);
    expect(t.nOmegaCalBelow1).toBe(4);
  });
});

describe('claims and Minor Point numbers', () => {
  it('break-even offsets per mol CaCO3 at Shinnecock mean (synthesis F2 item 3)', () => {
    const be = Object.fromEntries(facts.breakEven.map((r) => [r.id, r.breakEven]));
    expect(be['organic-neutral']).toBeCloseTo(0.68, 2);
    expect(be['organic-no3']).toBeCloseTo(0.6, 2);
    expect(be['organic-nh4']).toBeCloseTo(0.77, 2);
    expect(be.pyrite).toBeCloseTo(0.4, 2);
    expect(be.denitrification).toBeCloseTo(0.81, 2);
    expect(be.alkalinity).toBeCloseTo(0.81, 2);
    expect(be.dissolution).toBeCloseTo(1, 10);
  });
  it('worked example E25: release 33.96 alone; uptake 14.94 (NO3) and 17.34 (NH4) with a 1:1 net vector', () => {
    const m = facts.minorPoint;
    expect(m.start.dic).toBeCloseTo(1870.4, 0);
    expect(m.calcOnly.pCO2).toBeCloseTo(519.1, 0);
    expect(m.calcOnly.uptake).toBeCloseTo(-33.96, 1);
    expect(m.no3.production).toBeCloseTo(43.09, 2);
    expect(m.no3.net).toBeCloseTo(-93.09, 2);
    expect(m.no3.pCO2).toBeCloseTo(384.5, 0);
    expect(m.no3.uptake).toBeCloseTo(14.94, 1);
    expect(m.nh4.production).toBeCloseTo(58.24, 2);
    expect(m.nh4.pCO2).toBeCloseTo(378.8, 0);
    expect(m.nh4.uptake).toBeCloseTo(17.34, 1);
  });
  it('Zeebe 0.03 vs ψ (F3): about 21×', () => {
    expect(facts.zeebe146.ratio).toBeGreaterThan(19);
    expect(facts.zeebe146.ratio).toBeLessThan(23);
  });
  it('τ_eq at the Shinnecock mean, h 2 m: 59.9 d (k 2) and 24.0 d (k 5); τ_O2 4.17 and 1.67 d', () => {
    expect(facts.tau.high).toBeCloseTo(59.9, 0);
    expect(facts.tau.low).toBeCloseTo(24.0, 0);
    expect(facts.tau.o2High).toBeCloseTo(4.17, 2);
    expect(facts.tau.o2Low).toBeCloseTo(1.67, 2);
  });
  it('Fodrie: t-CI of the mean 4.2–10.0, −2.7–0.7, −2.2–−0.4; F at ψ 0.6 from the Dryad means reproduces the printed means', () => {
    const r = Object.fromEntries(facts.fodrie.rows.map((x) => [x.setting.id, x]));
    expect(r.intertidal.tCI.lower).toBeCloseTo(4.16, 1);
    expect(r.intertidal.tCI.upper).toBeCloseTo(10.04, 1);
    expect(r.subtidal.tCI.lower).toBeCloseTo(-2.72, 1);
    expect(r.subtidal.tCI.upper).toBeCloseTo(0.72, 1);
    expect(r.fringing.tCI.lower).toBeCloseTo(-2.22, 1);
    expect(r.fringing.tCI.upper).toBeCloseTo(-0.38, 1);
    expect(r.intertidal.fAtFodriePsi).toBeCloseTo(7.0695, 3);
    expect(r.subtidal.fAtFodriePsi).toBeCloseTo(-1.0368, 3);
    expect(r.fringing.fAtFodriePsi).toBeCloseTo(-1.3383, 3);
    expect(facts.fodrie.fringingCreditShare).toBeCloseTo(0.4357, 3);
    // without the dissolution credit F = −B_org: −0.92 (subtidal) and −0.76 (fringing)
    expect(r.subtidal.fNoDissolutionCredit).toBeCloseTo(-0.9151, 3);
    expect(r.fringing.fNoDissolutionCredit).toBeCloseTo(-0.7553, 3);
    expect(facts.fodrie.breakEvenDissolution.mean).toBeCloseTo(0.445, 2);
    expect(facts.fodrie.breakEvenDissolution.upper).toBeCloseTo(0.485, 2);
    expect(facts.fodrie.breakEvenDissolution.lower).toBeCloseTo(0.398, 2);
    expect(facts.fodrie.co2OfUpper / 1e8).toBeCloseTo(16.53, 1);
  });
  it('Chen break-even burial fraction f* 37–60 % (computed ψ) and 43–63 % (ψ 0.71)', () => {
    expect(facts.chen.fStar.min).toBeCloseTo(0.37, 2);
    expect(facts.chen.fStar.max).toBeCloseTo(0.6, 1);
    expect(facts.chen.fStarPernet.min).toBeCloseTo(0.433, 2);
    expect(facts.chen.fStarPernet.max).toBeCloseTo(0.628, 2);
  });
  it('Sharifian cases with L4 β (E23): isolated-acid uptake 2.48 / 1.63 / 0.97 / 0.82 mM; release 1.17 / 1.28 / 0.98 / 1.12 mM', () => {
    const c = facts.sharifian.cases;
    expect(facts.sharifian.beta).toBeCloseTo(0.851, 2);
    // E23 tolerance ±0.01 mM (the printed x, p are rounded; case 3 gives 0.96 here and in ext:cdr_mrv C7)
    [2.48, 1.63, 0.97, 0.82].forEach((v, i) => expect(Math.abs(c[i].uptakeIsolated - v)).toBeLessThanOrEqual(0.011));
    [1.17, 1.28, 0.98, 1.12].forEach((v, i) => expect(Math.abs(-c[i].uptakeReturned - v)).toBeLessThanOrEqual(0.011));
    // synthesis F3/H18: x > p(2 − 1/β) ≈ 0.83p (2 − 1/0.851 = 0.825)
    expect(facts.sharifian.threshold).toBeCloseTo(0.825, 2);
    expect(facts.sharifian.doccsRemoved).toBeCloseTo(1886.2, 1);
  });
  it('bicarbonate provenance (E6): HCO3 share 89.50 % → 91.96 %, CO2 +50 %, HCO3 +6.7 %', () => {
    expect(facts.provenance.hco3Share280 * 100).toBeCloseTo(89.5, 1);
    expect(facts.provenance.hco3Share420 * 100).toBeCloseTo(91.96, 1);
    expect(facts.provenance.co2RisePct).toBeCloseTo(50, 0);
    expect(facts.provenance.hco3RisePct).toBeCloseTo(6.7, 1);
  });
  it('Zeebe V2 pCO2 with Lueker 280.3 vs Mojica Prieto & Millero 286.8 (H28)', () => {
    expect(facts.h28.lueker).toBeCloseTo(280.3, 0);
    expect(facts.h28.mojicaPrieto).toBeCloseTo(286.8, 0);
  });
  it('registry arithmetic: Redfield TA +17 / −15 per 106 C; P13 + P1 per S = (0, +1); C:N 6.625', () => {
    expect(facts.redfieldTA.nitrate).toBeCloseTo(17, 10);
    expect(facts.redfieldTA.ammonium).toBeCloseTo(-15, 10);
    expect(facts.authigenic.dTA).toBeCloseTo(0, 10);
    expect(facts.authigenic.dDIC).toBeCloseTo(1, 10);
    expect(facts.redfieldCN).toBeCloseTo(6.625, 10);
  });
  it('allometries (H1), areal calcification (H10), 30 % yr⁻¹ half-life (H23), transit kernel (E16a)', () => {
    expect(facts.allometry.t23At76).toBeCloseTo(23.1, 1);
    expect(facts.allometry.t23At117).toBeCloseTo(64.1, 1);
    expect(facts.allometry.walAt76).toBeCloseTo(49.8, 0);
    expect(facts.allometry.walAt117).toBeCloseTo(156.6, 0);
    expect(facts.allometry.ratioAt60).toBeCloseTo(2.0, 1);
    expect(facts.allometry.ratioAt150).toBeCloseTo(2.63, 1);
    expect(facts.areal.sr1).toBeCloseTo(21.9, 1);
    expect(facts.areal.sr2).toBeCloseTo(20.8, 1);
    expect(facts.halfLife30).toBeCloseTo(1.94, 2);
    expect(facts.transit.ratePerHour).toBeCloseTo(24.8, 0);
  });
  it('estuarine grid at 420 µatm spans roughly 0.64–0.89 (synthesis B4 [C], mixed seacarb defaults)', () => {
    expect(facts.grid.cells).toBe(36);
    expect(facts.grid.min).toBeGreaterThan(0.6);
    expect(facts.grid.min).toBeLessThan(0.66);
    expect(facts.grid.max).toBeGreaterThan(0.87);
    expect(facts.grid.max).toBeLessThan(0.92);
  });
  it('runs fast enough for the UI thread', () => {
    // generous bound: the live facts must not freeze the tab
    expect(elapsedMs).toBeLessThan(1500);
    console.log(`computeLiveFacts: ${elapsedMs.toFixed(1)} ms`);
  });
});

describe('numbers for docs/SCIENCE.md (printed for transcription)', () => {
  it('prints a summary', () => {
    const f = facts;
    const fx = (v: number, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : 'NaN');
    const lines: string[] = [];
    for (const r of f.ref) {
      lines.push(
        [r.stateId, fx(r.temperature, 2), fx(r.salinity, 2), fx(r.alkalinity, 1), fx(r.dic, 1), fx(r.pCO2, 1), fx(r.pHTotal, 4), fx(r.revelle, 2), fx(r.q, 3), fx(r.beta, 3), fx(r.psi, 3), fx(r.psiFinite100, 3), fx(r.co2RiseClosed, 4), fx(r.omegaAragonite, 2), fx(r.omegaCalcite, 2), fx(r.slowdown, 2)].join(' | '),
      );
    }
    lines.push(`eq: beta ${fx(f.eq.beta, 4)} psi ${fx(f.eq.psi, 4)} s ${fx(f.eq.s, 4)} RF ${fx(f.eq.revelle, 3)} dic ${fx(f.eq.dic, 2)} co2rise ${fx(f.eq.co2RiseClosed, 4)}`);
    lines.push(`breakEven: ${f.breakEven.map((b) => `${b.id} ${fx(b.uptakePerUnit, 4)} -> ${fx(b.breakEven, 3)}`).join('; ')}`);
    lines.push(`psiRange ${fx(f.psiRange.min)} (${f.psiRange.minLabel}) .. ${fx(f.psiRange.max)} (${f.psiRange.maxLabel})`);
    lines.push(`grid ${fx(f.grid.min)} at ${f.grid.minAt} .. ${fx(f.grid.max)} at ${f.grid.maxAt}`);
    lines.push(`tau ${fx(f.tau.low, 1)}..${fx(f.tau.high, 1)} d; O2 ${fx(f.tau.o2Low, 2)}..${fx(f.tau.o2High, 2)}; realised ${fx(f.realised.atKLow)}..${fx(f.realised.atKHigh)}`);
    lines.push(`t23 psi in situ ${fx(f.t23.psiInSitu.min)}..${fx(f.t23.psiInSitu.max)} mean ${fx(f.t23.psiInSitu.mean)}; at air ${fx(f.t23.psiAtAir.min)}..${fx(f.t23.psiAtAir.max)}`);
    lines.push(`fodrie: psiWarm ${fx(f.fodrie.psiSiteWarm)} psiCold ${fx(f.fodrie.psiSiteCold)}; ${f.fodrie.rows.map((r) => `${r.setting.id} CI ${fx(r.tCI.lower, 2)}..${fx(r.tCI.upper, 2)} F0.6 ${fx(r.fAtFodriePsi, 2)} Fwarm ${fx(r.fAtSiteWarm, 2)} Fcold ${fx(r.fAtSiteCold, 2)} noDiss ${fx(r.fNoDissolutionCredit, 2)}`).join('; ')}`);
    lines.push(`chen fStar ${fx(f.chen.fStar.min)}..${fx(f.chen.fStar.max)}; pernet ${fx(f.chen.fStarPernet.min)}..${fx(f.chen.fStarPernet.max)}`);
    lines.push(`transit rho ${fx(f.transit.density, 2)} rate ${fx(f.transit.ratePerHour, 2)} low ${fx(f.transit.low, 2)} high ${fx(f.transit.high, 2)}`);
    lines.push(`sharifian beta ${fx(f.sharifian.beta, 4)} psi ${fx(f.sharifian.psi, 4)} thr ${fx(f.sharifian.threshold, 3)} ${f.sharifian.cases.map((c) => `${c.id}: net ${fx(c.netTA, 2)} iso ${fx(c.uptakeIsolated, 2)} ret ${fx(c.uptakeReturned, 2)}`).join('; ')}`);
    lines.push(`minor: start ${fx(f.minorPoint.start.dic, 1)}; calc ${fx(f.minorPoint.calcOnly.pCO2, 1)} ${fx(f.minorPoint.calcOnly.uptake, 2)}; no3 P ${fx(f.minorPoint.no3.production, 2)} pCO2 ${fx(f.minorPoint.no3.pCO2, 1)} up ${fx(f.minorPoint.no3.uptake, 2)}; nh4 P ${fx(f.minorPoint.nh4.production, 2)} pCO2 ${fx(f.minorPoint.nh4.pCO2, 1)} up ${fx(f.minorPoint.nh4.uptake, 2)}`);
    lines.push(`provenance ${fx(f.provenance.hco3Share280 * 100, 2)} -> ${fx(f.provenance.hco3Share420 * 100, 2)}; co2 +${fx(f.provenance.co2RisePct, 1)}; hco3 +${fx(f.provenance.hco3RisePct, 1)}; h28 ${fx(f.h28.lueker, 1)} vs ${fx(f.h28.mojicaPrieto, 1)}`);
    lines.push(`allometry ${fx(f.allometry.t23At76, 1)} ${fx(f.allometry.t23At117, 1)} ${fx(f.allometry.walAt76, 1)} ${fx(f.allometry.walAt117, 1)} ratio ${fx(f.allometry.ratioAt60, 2)}..${fx(f.allometry.ratioAt150, 2)}; areal ${fx(f.areal.sr1, 2)} ${fx(f.areal.sr2, 2)}; t1/2 ${fx(f.halfLife30, 2)}; C/CaCO3 ${fx(f.carbonPerCaCO3, 4)}`);
    console.log(lines.join('\n'));
    expect(lines.length).toBeGreaterThan(10);
  });
});
