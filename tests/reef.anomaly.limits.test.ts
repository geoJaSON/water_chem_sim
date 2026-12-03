/**
 * Transit-time kernel and its Monte Carlo (src/models/reef/anomaly.ts), external review R2:
 *  - an input whose distribution is 'fixed' uses its central value (spec.values): every draw equals the point kernel at
 *    that value, the other inputs keep their draws (one uniform per input per draw); without a value the run is refused
 *    with a message naming the input (before: NaN reached the engine, "TA and DIC must be finite numbers");
 *  - the physical limits u, h, L, m_s > 0 and G ≥ 0 hold in the kernel and over the whole range of a distribution (a
 *    range reaching 0 or below is refused, naming the input; before, u uniform −20…20 gave positive ΔTA from
 *    calcification in half of the draws);
 *  - an anomaly that would remove all the base water's TA or DIC is an error that names the cause and, in a Monte
 *    Carlo, the inputs of the draw (before: negative TA was evaluated, or the engine failed with "DIC cannot be negative");
 *  - the default distributions give exactly the numbers they gave before these checks.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { createRng, defaultTransitSpec, quantileOf, transitTimeDistribution, transitTimeKernel, type Dist, type ReefParam, type TransitDistributionSpec } from '../src/models/reef';
import { TRANSIT_INPUT_KEYS, TRANSIT_INPUT_LIMITS, transitInputProblem, type TransitInputKey } from '../src/models/reef/anomaly';
import { kernelDistribution, kernelSpec, observed, scBase } from '../src/ui/modules/reef/anomalyModel';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const base = scBase();
/** the point kernel's defaults (Reef tab): G 22.2, m_s 2, h 2, L 5, u 2 */
const POINT: Record<TransitInputKey, number> = { G: 22.2, multiplier: 2, depth: 2, pathLength: 5, currentCmPerS: 2 };

const withDist = (k: TransitInputKey, d: Dist, values?: TransitDistributionSpec['values']): TransitDistributionSpec => ({
  ...defaultTransitSpec(base, T23),
  [k]: d,
  ...(values ? { values } : {}),
});

const asParam = (dist: Dist, value = Number.NaN): ReefParam => ({ id: 'x', label: 'x', symbol: 'x', unit: '', group: 'site', value, dist, source: '', status: 'MA', note: '' });

describe('R2: an input set to Fixed uses its central value', () => {
  for (const k of TRANSIT_INPUT_KEYS) {
    it(`Fixed ${TRANSIT_INPUT_LIMITS[k].name}: finite draws, each equal to the kernel at the fixed value and the other inputs' draws`, () => {
      const n = 300;
      const spec = withDist(k, { kind: 'fixed' }, { [k]: POINT[k] });
      const d = transitTimeDistribution(spec, n, 1);
      const defaults = defaultTransitSpec(base, T23);
      const rng = createRng(1);
      for (let i = 0; i < n; i++) {
        const x = {} as Record<TransitInputKey, number>;
        for (const j of TRANSIT_INPUT_KEYS) {
          const u = rng.uniform(); // one uniform per input per draw, a fixed input too
          x[j] = j === k ? POINT[k] : quantileOf(asParam(defaults[j]), u);
        }
        const r = transitTimeKernel({ ...x, base, options: T23 });
        expect(Number.isFinite(d.dTA[i]) && Number.isFinite(d.dpH[i]) && Number.isFinite(d.dOmegaCalcite[i])).toBe(true);
        expect(d.dTA[i]).toBe(r.dTA);
        expect(d.dpH[i]).toBe(r.dpH);
        expect(d.dOmegaCalcite[i]).toBe(r.dOmegaCalcite);
      }
    });
  }

  it('all five inputs fixed: every draw is the point kernel', () => {
    const point = transitTimeKernel({ ...POINT, base, options: T23 });
    const fixed: Dist = { kind: 'fixed' };
    const spec: TransitDistributionSpec = { G: fixed, multiplier: fixed, depth: fixed, pathLength: fixed, currentCmPerS: fixed, values: { ...POINT }, base, options: T23 };
    const d = transitTimeDistribution(spec, 50, 7);
    for (const x of d.dTA) expect(x).toBe(point.dTA);
    for (const x of d.dpH) expect(x).toBe(point.dpH);
    expect(d.percentiles.dTA.p2_5).toBe(point.dTA);
    expect(d.percentiles.dTA.p97_5).toBe(point.dTA);
    expect(point.dTA).toBeCloseTo(-3.450273460999891, 10);
    // through the tab's request (kernelSpec + kernelDistribution): the reach shares follow the point value
    const refs = observed(T23).references;
    const k = kernelDistribution(kernelSpec(spec, base, T23, POINT), 50, 7, refs);
    for (const r of k.reach) expect(r.share).toBe(point.dTA <= r.dTA ? 1 : 0);
  });

  it('Fixed without a central value, or with one outside the limits, is refused naming the input', () => {
    expect(() => transitTimeDistribution(withDist('currentCmPerS', { kind: 'fixed' }), 10, 1)).toThrow(/^Current speed u: “Fixed” needs a central value \(a finite number > 0 cm s⁻¹\); none was given\.$/);
    expect(() => transitTimeDistribution(withDist('depth', { kind: 'fixed' }, { depth: Number.NaN }), 10, 1)).toThrow(/Water depth h: “Fixed” needs a central value/);
    expect(() => transitTimeDistribution(withDist('currentCmPerS', { kind: 'fixed' }, { currentCmPerS: -2 }), 10, 1)).toThrow(/Current speed u: the fixed value -2 cm s⁻¹ is outside the limit \(> 0 cm s⁻¹\)/);
    expect(() => transitTimeDistribution(withDist('G', { kind: 'fixed' }, { G: -1 }), 10, 1)).toThrow(/Areal calcification G: the fixed value -1 .*≥ 0/);
    expect(transitTimeDistribution(withDist('G', { kind: 'fixed' }, { G: 0 }), 10, 1).dTA.every((x) => x === 0)).toBe(true);
    // a value given for an input that is not fixed is not used
    const a = transitTimeDistribution(defaultTransitSpec(base, T23), 40, 3);
    const b = transitTimeDistribution({ ...defaultTransitSpec(base, T23), values: { currentCmPerS: 1000 } }, 40, 3);
    expect(Array.from(b.dTA)).toEqual(Array.from(a.dTA));
  });
});

describe('R2: physical limits of the kernel inputs', () => {
  it('the kernel refuses u, h, L, m_s ≤ 0 and G < 0, naming the input (no reversed or divergent anomaly)', () => {
    const at = (patch: Partial<Record<TransitInputKey, number>>) => () => transitTimeKernel({ ...POINT, ...patch, base, options: T23 });
    expect(at({ currentCmPerS: -2 })).toThrow(/current speed u must be a finite number > 0 cm s⁻¹ \(got -2\): the contact time L\/u diverges as u → 0 and changes sign below 0/);
    expect(at({ currentCmPerS: 0 })).toThrow(/current speed u must be/);
    expect(at({ pathLength: -5 })).toThrow(/path length L must be a finite number > 0 m/);
    expect(at({ multiplier: -2 })).toThrow(/summer multiplier m_s must be a finite number > 0/);
    expect(at({ depth: 0 })).toThrow(/water depth h must be a finite number > 0 m/);
    expect(at({ G: -1 })).toThrow(/areal calcification G must be a finite number ≥ 0/);
    expect(at({ currentCmPerS: Number.NaN })).toThrow(/current speed u must be a finite number/);
    expect(at({ pathLength: Infinity })).toThrow(/path length L must be a finite number/);
    // G = 0 is allowed: no calcification, no anomaly
    const zero = transitTimeKernel({ ...POINT, G: 0, base, options: T23 });
    expect(Math.abs(zero.dTA)).toBe(0);
    expect(Math.abs(zero.dpH)).toBe(0);
  });

  const REFUSED: [TransitInputKey, Dist, RegExp][] = [
    ['currentCmPerS', { kind: 'uniform', min: -20, max: 20 }, /^Current speed u: the distribution reaches -20 cm s⁻¹; it must stay > 0 cm s⁻¹/],
    ['currentCmPerS', { kind: 'uniform', min: 0, max: 20 }, /Current speed u: the distribution reaches 0 cm s⁻¹/],
    ['currentCmPerS', { kind: 'normal', mean: 5, sd: 3 }, /Current speed u: the distribution reaches -7 cm s⁻¹/],
    ['currentCmPerS', { kind: 'normal', mean: 2, sd: 2 }, /Current speed u/],
    ['currentCmPerS', { kind: 'normal', mean: 2, sd: 2, min: 0 }, /Current speed u: the distribution reaches 0 cm s⁻¹/],
    ['currentCmPerS', { kind: 'triangular', min: -1, mode: 2, max: 10 }, /Current speed u: the distribution reaches -1/],
    ['currentCmPerS', { kind: 'beta', alpha: 2, beta: 2, min: -1, max: 5 }, /Current speed u: the distribution reaches -1/],
    ['multiplier', { kind: 'uniform', min: -1, max: 3 }, /^Summer multiplier m_s: the distribution reaches -1; it must stay > 0: a multiplier ≤ 0 would remove the anomaly or reverse its sign\.$/],
    ['pathLength', { kind: 'uniform', min: -5, max: 10 }, /^Path length L: the distribution reaches -5 m/],
    ['depth', { kind: 'uniform', min: -1, max: 2 }, /^Water depth h: the distribution reaches -1 m/],
    ['depth', { kind: 'beta', alpha: 2, beta: 2 }, /^Water depth h: the distribution reaches 0 m/],
    ['G', { kind: 'uniform', min: -1, max: 10 }, /^Areal calcification G: the distribution reaches -1 kg CaCO₃ m⁻² yr⁻¹; it must stay ≥ 0/],
    ['G', { kind: 'normal', mean: 22.2, sd: 10.8 }, /^Areal calcification G/],
    ['currentCmPerS', { kind: 'uniform', min: 5, max: 1 }, /^Current speed u: uniform needs finite min < max\.$/],
    ['depth', { kind: 'dirichlet', group: 'g', weight: 1 }, /^Water depth h: a Dirichlet share is not an input/],
  ];
  for (const [k, d, msg] of REFUSED) {
    it(`refuses ${TRANSIT_INPUT_LIMITS[k].symbol} ${JSON.stringify(d)} before drawing`, () => {
      expect(transitInputProblem(k, d)).toMatch(msg);
      expect(() => transitTimeDistribution(withDist(k, d), 20, 1)).toThrow(msg);
    });
  }

  it('accepts ranges inside the limits (a lognormal only approaches 0; G may reach 0)', () => {
    const ok: [TransitInputKey, Dist][] = [
      ['currentCmPerS', { kind: 'loguniform', min: 0.2, max: 20 }],
      ['currentCmPerS', { kind: 'lognormal', mean: 2, sd: 1 }],
      ['currentCmPerS', { kind: 'normal', mean: 10, sd: 2 }],
      ['currentCmPerS', { kind: 'normal', mean: 2, sd: 2, min: 0.2 }],
      ['depth', { kind: 'triangular', min: 1, mode: 2, max: 3 }],
      ['pathLength', { kind: 'empirical', values: [5, 7, 10] }],
      ['G', { kind: 'uniform', min: 0, max: 40 }],
      ['G', { kind: 'normal', mean: 22.2, sd: 10.8, min: 0 }],
      ['G', { kind: 'lognormal', mean: 22.2, sd: 10.8 }],
    ];
    for (const [k, d] of ok) {
      expect(transitInputProblem(k, d), `${k} ${JSON.stringify(d)}`).toBeNull();
      const r = transitTimeDistribution(withDist(k, d), 200, 2);
      expect(r.dTA.every((x) => Number.isFinite(x) && x <= 0)).toBe(true);
    }
  });

  it('every input of every draw stays inside the limits: no positive ΔTA from calcification', () => {
    const spec = { ...withDist('currentCmPerS', { kind: 'lognormal', mean: 3, sd: 2 }), multiplier: { kind: 'uniform', min: 0.5, max: 3 } as Dist };
    const d = transitTimeDistribution(spec, 2000, 5);
    expect(d.dTA.every((x) => x < 0)).toBe(true);
    expect(d.dpH.every((x) => x < 0)).toBe(true);
  });
});

describe('R2: a diverging kernel is an error that names the cause', () => {
  it('the kernel refuses an anomaly that would remove all the base water’s TA (before: TA < 0 was evaluated)', () => {
    // u = 0.002 cm s⁻¹ over 5 m: 69.4 h of contact, ΔTA ≈ −3450 µmol kg⁻¹ against a base TA of ≈ 2098
    expect(() => transitTimeKernel({ ...POINT, currentCmPerS: 0.002, base, options: T23 })).toThrow(
      /^Transit-time kernel: ΔTA = -3450 µmol kg⁻¹ \(49\.68 µmol kg⁻¹ h⁻¹ over a contact time L\/u of 69\.44 h\) would remove all the TA or DIC of the base water \(TA 2098, DIC 2010 µmol kg⁻¹\)\. The kernel is linear in the contact time and has no depletion limit, so a current speed or a depth near 0 makes it diverge\.$/,
    );
    // still evaluated while the base water keeps some TA (ΔTA ≈ −1380 at 0.005 cm s⁻¹)
    expect(transitTimeKernel({ ...POINT, currentCmPerS: 0.005, base, options: T23 }).dTA).toBeCloseTo(-1380.1, 0);
  });

  it('a Monte Carlo stops at the first diverging draw and names its inputs (no draw is dropped)', () => {
    const spec = withDist('currentCmPerS', { kind: 'loguniform', min: 0.0005, max: 20 });
    let msg = '';
    try {
      transitTimeDistribution(spec, 2000, 1);
    } catch (e) {
      msg = (e as Error).message;
    }
    expect(msg).toMatch(/^Draw \d+ of 2000 \(G [\d.]+ kg CaCO₃ m⁻² yr⁻¹, m_s [\d.]+, h [\d.]+ m, L [\d.]+ m, u [\d.e-]+ cm s⁻¹\): ΔTA = -\d+ µmol kg⁻¹ .* would remove all the TA or DIC of the base water/);
    expect(msg).toMatch(/a current speed or a depth near 0 makes it diverge/);
  });
});

describe('R2: the default distributions give the same numbers as before', () => {
  it('Tomasetti 2023 constants, SC base water, 2000 draws, seed 1', () => {
    const refs = observed(T23).references;
    const d = kernelDistribution(kernelSpec(defaultTransitSpec(base, T23), base, T23), 2000, 1, refs);
    const p = d.percentiles.dTA;
    expect(p.p2_5).toBeCloseTo(-55.223788514200855, 9);
    expect(p.p50).toBeCloseTo(-4.293294604649659, 10);
    expect(p.p97_5).toBeCloseTo(-0.3024418833196153, 11);
    expect(d.percentiles.dpH.p50).toBeCloseTo(-0.006286344808195565, 13);
    expect(d.reach.map((r) => r.share)).toEqual([0.0805, 0.009]);
    expect(d.dTA.filter((x) => x > 0).length).toBe(0);
    expect(Array.from(d.dTA).reduce((a, b) => a + b, 0)).toBeCloseTo(-21985.725183924158, 6);
  });
});
