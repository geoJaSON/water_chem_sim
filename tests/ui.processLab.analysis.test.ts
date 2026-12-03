/**
 * Process-lab analyses (src/ui/modules/processLab/logic/analysis.ts) against the synthesis targets
 * (docs/SCIENCE_SYNTHESIS.md; [C] values computed there with seacarb 3.4.3):
 *   - E12 / F3: Zeebe (2012) p.146 closed-system Δ[CO2*] ≈ 0.03 per CaCO3 vs ψ 0.631 at the same state;
 *   - E5: Pernet et al. (2025) App. A closed vs open calcification (pCO2 638, ψ 0.71);
 *   - E13 / F2: Shinnecock control mean at 420 µatm, 25.3 °C (T23 constants): β 0.838, s 1.194, ψ 0.676 and the
 *     break-even offsets 0.68 / 0.60 / 0.77 (organic C), 0.40 (pyrite S), 0.81 (external NO3);
 *   - E25: the finite-step Minor-Point example (release 33.96; 1:1 net vector → uptake 14.94; NH4 case 17.34);
 *   - E23 / F3: Sharifian cases with L4 water (β 0.851): base-only uptake and acid-returned release per L.
 */
import { describe, expect, it } from 'vitest';
import { atmosphericPCO2, DEFAULT_OPTIONS, type EngineOptions } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { fastChemistry, makeWaterState, type WaterState } from '../src/processes';
import {
  calcificationSequence,
  CANDIDATES,
  electrochemicalComparison,
  finiteCommitted,
  runBuilder,
  zeebeReference,
  type BuilderInput,
} from '../src/ui/modules/processLab/logic/analysis';
import { equilibriumInfo, type LabContext } from '../src/ui/modules/processLab/logic/lab';
import { SHARIFIAN_CASES } from '../src/ui/modules/processLab/logic/presets';

const seacarb = DEFAULT_OPTIONS; // seacarb defaults (Lueker, Perez & Fraga KF, Dickson KSO4, Uppström boron, total)
const t23: EngineOptions = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;

/** Atmosphere whose pCO2 at (T, S, 1 atm) equals `pCO2` exactly. */
function airAt(pCO2: number, T: number, S: number) {
  return { xCO2: pCO2 / atmosphericPCO2(1, T, S, 1), pressureAtm: 1 };
}

describe('calcification teaching sequence', () => {
  it('Zeebe (2012) p.146: closed-system Δ[CO2*] ≈ 0.030 per CaCO3 while ψ ≈ 0.631 at the same state (E12)', () => {
    const z = zeebeReference(seacarb);
    expect(z.alkalinity).toBeCloseTo(2300.6, 0); // [C] TA 2300.6
    expect(Math.abs(z.closedDeltaCO2Instant - 0.0301)).toBeLessThan(0.0005); // [C] 0.0301 (Lueker)
    expect(Math.abs(z.psi - 0.631)).toBeLessThan(0.002); // [C] 0.631
    expect(z.psi / z.closedDeltaCO2Instant).toBeGreaterThan(19); // "about 20×"
  });

  it('Pernet et al. (2025) App. A: precipitating 100 µmol/kg raises pCO2 to 638 µatm, then releases 71 (E5)', () => {
    const water = makeWaterState({ temperature: 15, salinity: 35, alkalinity: 2300, dic: 2080 });
    const ctx: LabContext = { options: seacarb, atmosphere: airAt(397, 15, 35) };
    const seq = calcificationSequence(water, 100, 'asis', ctx);
    expect(seq.chemA.pCO2).toBeCloseTo(397.3, 0); // [C] 397.3
    expect(Math.abs(seq.chemB.pCO2 - 638.3)).toBeLessThan(1.5); // printed 638 (±1.5)
    expect(Math.abs(seq.chemB.pH - 7.833)).toBeLessThan(0.005);
    expect(seq.closedDeltaCO2).toBeGreaterThan(0);
    // open end-state: DIC 1909 printed, [C] 1908.5; finite ψ [C] 0.714, instantaneous 0.708
    expect(Math.abs(seq.C.dic - 1908.5)).toBeLessThan(1);
    expect(Math.abs(seq.psiFinite - 0.714)).toBeLessThan(0.002);
    expect(Math.abs(seq.psiInstant - 0.708)).toBeLessThan(0.002);
    expect(seq.psiFinite).toBeGreaterThan(seq.psiInstant);
  });

  it('the equilibrated basis returns to the air pCO2 and releases ψ·G', () => {
    const water = makeWaterState({ temperature: 25, salinity: 30, alkalinity: 2100, dic: 1950 });
    const ctx: LabContext = { options: seacarb, atmosphere: { xCO2: 420, pressureAtm: 1 } };
    const seq = calcificationSequence(water, 1, 'equilibrated', ctx);
    expect(seq.chemC.pCO2).toBeCloseTo(seq.chemA.pCO2, 8);
    expect(seq.psiFinite / seq.psiInstant - 1).toBeLessThan(2e-3);
    expect(seq.closedDeltaCO2PerMol / seq.closedDeltaCO2Instant - 1).toBeLessThan(0.05);
  });
});

describe('combination builder ("Minor Point", synthesis F2)', () => {
  // E25 / A2 state: Shinnecock SC mean (TA 2098.2, S 28.8, 25.3 °C) equilibrated with 420 µatm, T23-CO2SYS-M10
  const shinnecock: WaterState = makeWaterState({ temperature: 25.3, salinity: 28.8, alkalinity: 2098.2, dic: 2010.1 });
  const ctx: LabContext = { options: t23, atmosphere: airAt(420, 25.3, 28.8) };
  const redfield = { C: 106, N: 16, P: 1, zC: 0 };
  const base: BuilderInput = { amounts: {}, om: redfield, scale: 50, basis: 'equilibrated' };

  it('reproduces β, s and ψ at the equilibrated state (E13: 0.838, 1.194, 0.676)', () => {
    const r = runBuilder(shinnecock, base, ctx);
    expect(Math.abs(r.water.dic - 1870.4)).toBeLessThan(0.1); // E25: DIC 1870.4
    expect(Math.abs(r.eq.betaEq - 0.838)).toBeLessThan(0.001);
    expect(Math.abs(r.eq.sEq - 1.194)).toBeLessThan(0.002);
    expect(Math.abs(r.eq.psiEq - 0.676)).toBeLessThan(0.002);
    expect(r.linearFOut).toBeCloseTo(r.eq.psiEq, 12); // calcification alone: F_out = ψ
  });

  it('linear break-evens match the synthesis F2 table (0.68 / 0.60 / 0.77 / 0.40 / 0.81)', () => {
    const r = runBuilder(shinnecock, base, ctx);
    const be = (id: string) => r.breakEven.find((b) => b.id === id)!.linear;
    expect(Math.abs(be('org_ch2o') - 0.676)).toBeLessThan(0.005);
    expect(Math.abs(be('org_no3') - 0.596)).toBeLessThan(0.005);
    expect(Math.abs(be('org_nh4') - 0.767)).toBeLessThan(0.005);
    expect(Math.abs(be('pyrite') - 0.403)).toBeLessThan(0.005);
    expect(Math.abs(be('denit') - 0.807)).toBeLessThan(0.005);
    expect(be('dissolution')).toBeCloseTo(1, 12); // P2 is the exact reverse of P1
    expect(Number.isNaN(be('respiration'))).toBe(true); // adds CO2: cannot offset
  });

  it('finite break-evens are exact roots of the engine committed exchange', () => {
    const r = runBuilder(shinnecock, base, ctx);
    for (const b of r.breakEven) {
      if (!Number.isFinite(b.finite)) continue;
      const c = CANDIDATES.find((x) => x.id === b.id)!;
      const per = { ...c.vector(redfield) };
      const calc = { alkalinity: -2, dic: -1, calciumExcess: -1 };
      const total = { ...per };
      for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] = b.finite * per[k] + ((calc as Record<string, number>)[k] ?? 0);
      const f = finiteCommitted(r.water, total, 50, ctx);
      expect(Math.abs(f.committedOut)).toBeLessThan(1e-7);
      if (b.id === 'nh4_excretion') {
        // Not a finite-size effect: part of the alkalinity added with NH4+ is carried by NH3 (ammonia alkalinity),
        // not carbonate alkalinity, so the engine needs more N than the TA–DIC-only linear form (synthesis A2).
        expect(b.finite).toBeGreaterThan(b.linear * 1.02);
        expect(b.finite).toBeLessThan(b.linear * 1.1);
      } else {
        // TA–DIC vectors: finite and linear agree to within 1% at 50 µmol/kg (curvature of the isolines)
        expect(Math.abs(b.finite / b.linear - 1)).toBeLessThan(0.01);
      }
    }
  });

  it('the NH3 effect on NH4+ excretion does not vanish for small steps (it is chemistry, not step size)', () => {
    const r1 = runBuilder(shinnecock, { ...base, scale: 1 }, ctx);
    const b = r1.breakEven.find((x) => x.id === 'nh4_excretion')!;
    const oh = r1.breakEven.find((x) => x.id === 'oh')!;
    expect(oh.finite / oh.linear - 1).toBeLessThan(1e-3); // OH⁻: no acid–base partner, linear limit recovered
    expect(b.finite / b.linear - 1).toBeGreaterThan(0.02);
  });

  it('E25: 50 µmol/kg calcification releases 33.96; with 43.09 NO3-fuelled production (1:1) it takes up 14.94', () => {
    const calcOnly = runBuilder(shinnecock, base, ctx);
    expect(Math.abs(calcOnly.finite.pCO2After - 519.1)).toBeLessThan(0.3);
    expect(Math.abs(calcOnly.finite.committedOut - 33.96)).toBeLessThan(0.1);

    const withNO3 = runBuilder(shinnecock, { ...base, amounts: { org_no3: 43.09 / 50 } }, ctx);
    expect(withNO3.net.dTA).toBeCloseTo(withNO3.net.dDIC, 3); // net 1:1 (−93.09, −93.09) per 50
    expect(withNO3.finite.mode).toBe('ta-dic'); // the preset water has no NO3/PO4: nutrient pools held, as in E25
    expect(Math.abs(withNO3.finite.pCO2After - 384.5)).toBeLessThan(0.3);
    expect(Math.abs(withNO3.finite.committedOut + 14.94)).toBeLessThan(0.1);

    const withNH4 = runBuilder(shinnecock, { ...base, amounts: { org_nh4: 58.24 / 50 } }, ctx);
    expect(Math.abs(withNH4.finite.pCO2After - 378.8)).toBeLessThan(0.3);
    expect(Math.abs(withNH4.finite.committedOut + 17.34)).toBeLessThan(0.1);
  });

  it('uses the full water state (nutrient acid–base included) when the pools allow it', () => {
    const rich = { ...shinnecock, nitrate: 200, phosphate: 20, ammonium: 50, oxygen: 220 };
    const r = runBuilder(rich, { ...base, amounts: { org_no3: 0.5 } }, ctx);
    expect(r.finite.mode).toBe('full');
  });
});

describe('electrochemical precipitation vs oyster calcification (synthesis F3, D6, E23)', () => {
  // L4 at its own state (seacarb defaults): use the water's own pCO2 as the "air" so β is evaluated at L4 (β 0.851)
  const l4 = makeWaterState({ temperature: 12.53, salinity: 35.03, alkalinity: 2325.17, dic: 2095.78 });
  const own = fastChemistry(l4, seacarb).pCO2;
  const ctx: LabContext = { options: seacarb, atmosphere: airAt(own, 12.53, 35.03) };
  const eq = equilibriumInfo(l4, ctx);

  it('L4: β 0.851, ψ 0.702 (E13)', () => {
    expect(Math.abs(eq.dicEq - l4.dic)).toBeLessThan(1e-6);
    expect(Math.abs(eq.betaEq - 0.851)).toBeLessThan(0.001);
    expect(Math.abs(eq.psiEq - 0.702)).toBeLessThan(0.001);
  });

  it('acid isolated: uptake p − β(2p − x) = 2.48 / 1.63 / 0.97 / 0.82 mM; acid returned: release ψp = 1.17 / 1.28 / 0.98 / 1.12 mM', () => {
    const uptake = [2.48, 1.63, 0.97, 0.82];
    const release = [1.17, 1.28, 0.98, 1.12];
    SHARIFIAN_CASES.forEach((c, i) => {
      const iso = electrochemicalComparison({ x: c.x, p: c.p, fate: 'isolated', stripped: 0 }, eq);
      expect(iso.perL.dTA).toBeCloseTo(c.x - 2 * c.p, 12);
      expect(iso.perL.dDIC).toBeCloseTo(-c.p, 12);
      expect(Math.abs(-iso.fOutPerL - uptake[i])).toBeLessThan(0.01);
      const ret = electrochemicalComparison({ x: c.x, p: c.p, fate: 'returned', stripped: 0 }, eq);
      expect(Math.abs(ret.fOutPerL - release[i])).toBeLessThan(0.01);
      // acid returned = oyster calcification (P22 with acidReturned = 1 equals P1)
      expect(ret.perCaCO3.dTA).toBeCloseTo(-2, 12);
      expect(ret.perCaCO3.dDIC).toBeCloseTo(-1, 12);
      expect(ret.fOutPerCaCO3).toBeCloseTo(ret.oyster.fOutPerCaCO3, 12);
      // net uptake with the acid isolated iff x > p(2 − 1/β) (synthesis F3, H18)
      expect(iso.fOutPerL < 0).toBe(c.x > iso.isolatedThresholdX);
    });
  });

  it('stripping the acid stream adds −c to DIC and books it as captured', () => {
    const c = SHARIFIAN_CASES[3];
    const r = electrochemicalComparison({ x: c.x, p: c.p, fate: 'stripped', stripped: c.feedDIC }, eq);
    expect(r.perL.dTA).toBeCloseTo(-2 * c.p, 12);
    expect(r.perL.dDIC).toBeCloseTo(-c.p - c.feedDIC, 12);
    expect(r.captured).toBe(c.feedDIC);
    expect(r.fOutPerL).toBeCloseTo(eq.psiEq * c.p - c.feedDIC, 12);
  });
});
