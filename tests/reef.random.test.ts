/**
 * Reef-model PRNG and special functions (src/models/reef/random.ts, stats.ts):
 *  - xoshiro128** seeded by SplitMix64 reproduces vectors from an independent Python implementation written from the
 *    reference C code (its SplitMix64 gives the published sequence 0xe220a8397b1dcdaf, 0x6e789e6aa1b965f4, … for
 *    seed 0); streams are reproducible, seed-dependent, strictly inside (0, 1) and flat;
 *  - Φ, Φ⁻¹, erfc, lnΓ, regularised incomplete gamma/beta, Student t, Beta and Gamma quantiles against tabulated
 *    values and closed forms; ranks with ties, Spearman and type-7 quantiles.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '../src/models/reef/random';
import {
  betaQuantile,
  erfc,
  gammaPQ,
  gammaQuantile,
  incompleteBeta,
  lnGamma,
  normalCdf,
  normalQuantile,
  quantileSorted,
  quantiles,
  ranks,
  spearman,
  studentTCdf,
  studentTQuantile,
  studentTTwoSidedP,
} from '../src/models/reef/stats';

describe('xoshiro128** (SplitMix64 seeding)', () => {
  it('reproduces reference vectors of an independent implementation', () => {
    const ref: Record<number, number[]> = {
      0: [3737715805, 2584255861, 2876756834, 3286328325, 1553311962, 1625202774],
      1: [1695105466, 1423115009, 634581793, 1068227753, 716759206, 4186505319],
      20261202: [1327037191, 2296396527, 3707455388, 4127445263, 1832424912, 2157855041],
    };
    for (const [seed, outs] of Object.entries(ref)) {
      const r = createRng(Number(seed));
      expect(outs.map(() => r.nextUint32())).toEqual(outs);
    }
  });

  it('is reproducible, seed-dependent, and strictly inside (0, 1)', () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);
    const xa = Array.from({ length: 1000 }, () => a.uniform());
    const xb = Array.from({ length: 1000 }, () => b.uniform());
    const xc = Array.from({ length: 1000 }, () => c.uniform());
    expect(xa).toEqual(xb);
    expect(xa).not.toEqual(xc);
    for (const x of xa) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('gives a flat distribution (mean, χ² over 20 bins)', () => {
    const r = createRng(7);
    const n = 200000;
    const bins = new Array<number>(20).fill(0);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const u = r.uniform();
      sum += u;
      bins[Math.floor(u * 20)]++;
    }
    expect(Math.abs(sum / n - 0.5)).toBeLessThan(4 * Math.sqrt(1 / 12 / n));
    const e = n / 20;
    const chi2 = bins.reduce((s, o) => s + ((o - e) * (o - e)) / e, 0);
    expect(chi2).toBeLessThan(50); // χ²(19) 99.9% quantile ≈ 43.8
  });

  it('rejects invalid seeds', () => {
    expect(() => createRng(-1)).toThrow();
    expect(() => createRng(1.5)).toThrow();
    expect(() => createRng(2 ** 60)).toThrow();
  });
});

describe('special functions', () => {
  it('normal CDF, quantile and erfc match tabulated values', () => {
    expect(normalQuantile(0.975)).toBeCloseTo(1.959963984540054, 13);
    expect(normalQuantile(0.9)).toBeCloseTo(1.2815515655446004, 13);
    expect(normalQuantile(0.025)).toBeCloseTo(-1.959963984540054, 13);
    expect(normalQuantile(1e-10)).toBeCloseTo(-6.361340902404056, 11);
    expect(normalQuantile(0.5)).toBe(0);
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021048517795, 14);
    expect(normalCdf(-3)).toBeCloseTo(0.0013498980316301, 15);
    expect(normalCdf(-8) / 6.22096057427178e-16).toBeCloseTo(1, 10);
    expect(erfc(0.5)).toBeCloseTo(0.4795001221869535, 14);
    expect(erfc(1)).toBeCloseTo(0.15729920705028513, 14);
    expect(erfc(2)).toBeCloseTo(0.004677734981047266, 15);
    for (const p of [1e-6, 0.01, 0.2, 0.5, 0.8, 0.99, 1 - 1e-6]) expect(normalCdf(normalQuantile(p))).toBeCloseTo(p, 13);
  });

  it('lnΓ and the regularised incomplete gamma', () => {
    expect(lnGamma(0.5)).toBeCloseTo(0.5 * Math.log(Math.PI), 13);
    expect(lnGamma(10)).toBeCloseTo(Math.log(362880), 12);
    expect(lnGamma(1)).toBeCloseTo(0, 14);
    // P(1, x) = 1 − e^{−x}
    for (const x of [0.1, 1, 3, 10]) expect(gammaPQ(1, x).P).toBeCloseTo(1 - Math.exp(-x), 14);
    for (const p of [0.05, 0.5, 0.95]) {
      expect(gammaQuantile(p, 1)).toBeCloseTo(-Math.log(1 - p), 12);
      expect(gammaPQ(2.5, gammaQuantile(p, 2.5)).P).toBeCloseTo(p, 12);
    }
  });

  it('Student t and incomplete beta', () => {
    // even ν: references from bisection on the closed-form CDF ½ + ½ sinθ Σ_k Π (2j−1)/(2j) cos^{2k}θ, θ = atan(t/√ν)
    expect(studentTQuantile(0.975, 16)).toBeCloseTo(2.119905299221254, 11);
    expect(studentTQuantile(0.975, 6)).toBeCloseTo(2.446911851144967, 11);
    expect(studentTQuantile(0.975, 8)).toBeCloseTo(2.306004135204165, 11);
    // closed forms: ν = 1 (Cauchy) t = tan(π(p − ½)); ν = 2: t = (2p − 1)/√(2p(1 − p))
    for (const p of [0.6, 0.9, 0.975, 0.999]) {
      expect(studentTQuantile(p, 1)).toBeCloseTo(Math.tan(Math.PI * (p - 0.5)), 9);
      expect(studentTQuantile(p, 2)).toBeCloseTo((2 * p - 1) / Math.sqrt(2 * p * (1 - p)), 11);
    }
    expect(studentTCdf(0, 5)).toBeCloseTo(0.5, 15);
    expect(studentTTwoSidedP(2.1199052992210112, 16)).toBeCloseTo(0.05, 12);
    // closed forms of the Beta distribution
    for (const p of [0.1, 0.5, 0.9]) {
      expect(betaQuantile(p, 1, 1)).toBeCloseTo(p, 13);
      expect(betaQuantile(p, 2, 1)).toBeCloseTo(Math.sqrt(p), 13);
      expect(betaQuantile(p, 1, 2)).toBeCloseTo(1 - Math.sqrt(1 - p), 13);
      expect(incompleteBeta(betaQuantile(p, 2.5, 4), 2.5, 4)).toBeCloseTo(p, 12);
    }
    expect(incompleteBeta(0.3, 2, 5) + incompleteBeta(0.7, 5, 2)).toBeCloseTo(1, 14);
  });

  it('ranks (ties averaged), Spearman and type-7 quantiles', () => {
    expect(Array.from(ranks([3, 1, 2, 2]))).toEqual([4, 1, 2.5, 2.5]);
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 40])).toBeCloseTo(1, 15);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1, 15);
    expect(spearman([1, 2, 3, 4], [1, 4, 9, 100])).toBeCloseTo(1, 15);
    const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(quantileSorted(xs, 0.25)).toBeCloseTo(3.25, 14); // R: quantile(1:10, 0.25) = 3.25
    expect(quantiles([10, 1, 5, NaN], [0, 0.5, 1])).toEqual([1, 5, 10]);
  });
});
