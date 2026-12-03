/**
 * Anomaly tools (src/models/reef/anomaly.ts) on the Tomasetti et al. 2023 pairs (synthesis E16, ext:critique §3D, E2–E19):
 *  - critique reconciliation (a)–(i) via the validation targets;
 *  - engine-computed ΔpH_T and ΔΩ_cal of all 18 pairs equal the critique's unrounded values (within 0.001 / 0.006);
 *  - two-vector decomposition, three-tracer closure (7/27 SR1), OLS/RMA/inverse-OLS identities;
 *  - the transit-time kernel: closed-form ΔTA, ΔDIC = ΔTA/2, engine ΔpH < 0, seeded distribution.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import {
  calcificationTARate,
  defaultTransitSpec,
  foodTACoupling,
  regressionSlopes,
  summarizeAnomalies,
  threeTracerClosure,
  tomasettiAnomalies,
  transitTimeDistribution,
  transitTimeKernel,
  twoVectorDecomposition,
} from '../src/models/reef';
import { REEF_TARGETS } from '../src/validation/reefTargets';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;

describe('critique reconciliation targets', () => {
  for (const id of ['E16a', 'E16b', 'E16c', 'E16d', 'E16e', 'E16g', 'E16i']) {
    it(`${id} passes every check`, () => {
      const t = REEF_TARGETS.find((x) => x.id === id)!;
      for (const c of t.run()) expect(c.pass, `${id}: ${c.quantity} expected ${c.expected}, got ${c.actual}`).toBe(true);
    });
  }
});

describe('Tomasetti pairs', () => {
  const pairs = tomasettiAnomalies(T23);

  it('reproduces the critique’s unrounded ΔpH_T and rounded ΔΩ_cal for all 18 pairs (CRIT §3D)', () => {
    const dpH = [-0.107, -0.091, -0.033, -0.031, -0.006, -0.064, -0.241, -0.129, -0.089, -0.076, -0.158, -0.089, 0.018, -0.024, 0.019, -0.02, 0.12, 0.071];
    const dOmega = [-0.45, -0.4, -0.25, -0.27, -0.11, -0.54, -1.23, -0.75, -0.28, -0.26, -0.37, -0.21, 0.05, -0.06, 0.12, -0.12, 0.22, 0.12];
    expect(pairs).toHaveLength(18);
    pairs.forEach((p, i) => {
      expect(Math.abs(p.dpHTotal - dpH[i])).toBeLessThan(0.001);
      // printed to 2 dp (±0.005); the critique states its recomputation agrees within 0.003
      expect(Math.abs(p.dOmegaCalcite - dOmega[i])).toBeLessThan(0.008);
    });
  });

  it('summary statistics (ext:tomasetti A3.7, CRIT G2-5, G4-1)', () => {
    const s = summarizeAnomalies(pairs);
    expect(s.meanDTA).toBeCloseTo(-30.38, 2);
    expect(s.medianDTA).toBeCloseTo(-34.35, 10);
    expect(s.meanDDIC).toBeCloseTo(-11.23, 2);
    expect(s.negativeDTA).toBe(15);
    expect(s.meanCaCO3Eq).toBeCloseTo(15.19, 2); // NCC mean (CRIT G5a-11)
    expect(-s.meanDicOrg).toBeCloseTo(-3.96, 2); // NCP mean
    const dpH = pairs.map((p) => p.dpHTotal).sort((a, b) => a - b);
    expect(dpH.reduce((a, b) => a + b, 0) / dpH.length).toBeCloseTo(-0.052, 3);
    expect(pairs.filter((p) => p.dpHTotal < 0).length).toBe(14);
  });

  it('two-vector decomposition identities', () => {
    for (const p of pairs) {
      const d = twoVectorDecomposition(p.dTA, p.dDIC);
      expect(-2 * d.caco3Eq).toBeCloseTo(p.dTA, 12);
      expect(d.dicOrg - d.caco3Eq).toBeCloseTo(p.dDIC, 12);
    }
  });

  it('three-tracer closure for 7/27 02:30 SR1 (E16f): c ≈ 79.7, r = 6.7, a ≈ 77', () => {
    const p = pairs.find((x) => x.event === '7/27 02:30' && x.reef === 'SR1')!;
    expect(p.dTA).toBeCloseTo(-82.3, 10);
    expect(p.dDIC).toBeCloseTo(4.06, 10);
    const c = threeTracerClosure(p.dTA, p.dDIC, 6.7, 1);
    expect(c.c).toBeCloseTo(79.7, 1);
    expect(c.r).toBeCloseTo(6.7, 12);
    expect(Math.abs(c.a - 77.1)).toBeLessThan(0.1); // printed 77.1; exact algebra gives 77.02
    // closure: the three tracers are reproduced exactly
    expect(-2 * c.c + c.a).toBeCloseTo(p.dTA, 10);
    expect(-c.c + c.r + c.a).toBeCloseTo(p.dDIC, 10);
  });

  it('slope identities: RMA = OLS/|r|, inverse OLS = OLS/r², CIs bracket the estimates', () => {
    const r = regressionSlopes(
      pairs.map((p) => p.dDIC),
      pairs.map((p) => p.dTA),
    );
    expect(r.rma.slope).toBeCloseTo(r.ols.slope / Math.abs(r.r), 12);
    expect(r.inverseOls.slope).toBeCloseTo(r.ols.slope / (r.r * r.r), 10);
    for (const e of [r.ols, r.rma, r.inverseOls]) {
      expect(e.ci95[0]).toBeLessThan(e.slope);
      expect(e.ci95[1]).toBeGreaterThan(e.slope);
    }
    // OLS slope = [2Var(C) + 2Cov]/[Var(C) + Var(P) + 2Cov] (CRIT E4) with C = NCC, P = NCP in DIC units
    const s = summarizeAnomalies(pairs);
    const vc = s.sdCaCO3Eq ** 2;
    const vp = s.sdDicOrg ** 2;
    const cov = s.covNCCNCP;
    expect(r.ols.slope).toBeCloseTo((2 * vc + 2 * cov) / (vc + vp + 2 * cov), 10);
  });
});

describe('transit-time kernel', () => {
  const base = { alkalinity: 2098.2, dic: 2010.1, temperature: 25.3, salinity: 28.8 };

  it('ΔTA = −2·G·m_s/(M·h·ρ)·L/u, ΔDIC = ΔTA/2, and the engine gives lower pH and Ω', () => {
    const k = transitTimeKernel({ G: 22.2, multiplier: 2, depth: 2, pathLength: 5, currentCmPerS: 2, base, options: T23 });
    expect(k.residenceHours).toBeCloseTo(5 / 0.02 / 3600, 14);
    expect(k.dTA).toBeCloseTo(-k.rate * k.residenceHours, 12);
    expect(k.rate).toBeCloseTo(calcificationTARate(22.2, 2, 1018.5, 2), 0);
    expect(k.dDIC).toBeCloseTo(k.dTA / 2, 14);
    expect(k.dpH).toBeLessThan(0);
    expect(k.dOmegaCalcite).toBeLessThan(0);
    expect(k.dpCO2).toBeGreaterThan(0);
  });

  it('the seeded distribution is reproducible and centred on small anomalies at realistic currents (F16)', () => {
    const spec = defaultTransitSpec(base, T23);
    const a = transitTimeDistribution(spec, 500, 3);
    const b = transitTimeDistribution(spec, 500, 3);
    expect(Array.from(a.dTA)).toEqual(Array.from(b.dTA));
    const p = a.percentiles.dTA;
    expect(p.p2_5).toBeLessThan(p.p50);
    expect(p.p50).toBeLessThan(p.p97_5);
    expect(p.p97_5).toBeLessThan(0);
  });

  it('food–TA coupling: ≈83.5% particle depletion at 5 L h⁻¹ with the summer rate doubled (E16j)', () => {
    expect(foodTACoupling(5, 34.35, 21.3, 2, 1.0185)).toBeCloseTo(0.835, 2);
  });
});
