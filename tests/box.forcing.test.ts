/**
 * Forcings (src/models/forcing.ts) and the Dormand–Prince integrator (src/models/integrate.ts).
 */
import { describe, expect, it } from 'vitest';
import { breakpoints, derivative, evaluate, hasDiel, integrateForcing, validateForcing, type Forcing } from '../src/models/forcing';
import { integrate, type Stop } from '../src/models/integrate';

describe('forcings', () => {
  it('constant, diel and seasonal values and derivatives', () => {
    expect(evaluate(3, 10)).toBe(3);
    expect(evaluate({ kind: 'constant', value: 2 }, 1)).toBe(2);
    const diel: Forcing = { kind: 'diel', mean: 10, amplitude: 4, peak: 0.5 };
    expect(evaluate(diel, 0.5)).toBeCloseTo(14, 12);
    expect(evaluate(diel, 0)).toBeCloseTo(6, 12);
    expect(evaluate(diel, 3.5)).toBeCloseTo(14, 12);
    const seas: Forcing = { kind: 'seasonal', mean: 20, amplitude: 5, peak: 200 };
    expect(evaluate(seas, 200)).toBeCloseTo(25, 12);
    expect(evaluate(seas, 200 + 365.25 / 2)).toBeCloseTo(15, 12);
    // derivative by central differences
    for (const f of [diel, seas]) {
      for (const t of [0.13, 7.7, 123.4]) {
        const h = 1e-5;
        expect(derivative(f, t)).toBeCloseTo((evaluate(f, t + h) - evaluate(f, t - h)) / (2 * h), 6);
      }
    }
  });

  it('pulses (single and repeated) with one-sided values at the edges', () => {
    const p: Forcing = { kind: 'pulse', value: 5, start: 2, duration: 1 };
    expect(evaluate(p, 1.999)).toBe(0);
    expect(evaluate(p, 2)).toBe(5);
    expect(evaluate(p, 3)).toBe(0);
    // at t = 3 (end of the pulse) the value seen from inside the pulse piece is 5
    expect(evaluate(p, 3, 2.5)).toBe(5);
    expect(breakpoints(p, 0, 10)).toEqual([2, 3]);
    const rep: Forcing = { kind: 'pulse', value: 1, start: 0.25, duration: 0.5, every: 1, count: 3, base: -1 };
    expect(evaluate(rep, 1.5)).toBe(1);
    expect(evaluate(rep, 1.9)).toBe(-1);
    expect(evaluate(rep, 3.5)).toBe(-1); // after the 3rd repetition
    expect(breakpoints(rep, 0, 10)).toEqual([0.25, 0.75, 1.25, 1.75, 2.25, 2.75]);
    expect(integrateForcing(rep, 0, 4)).toBeCloseTo(3 * 0.5 - (4 - 1.5), 10);
  });

  it('series: linear, step, hold and periodic', () => {
    const s: Forcing = { kind: 'series', times: [0, 1, 3], values: [0, 10, 30] };
    expect(evaluate(s, 0.5)).toBeCloseTo(5, 12);
    expect(evaluate(s, 2)).toBeCloseTo(20, 12);
    expect(evaluate(s, 5)).toBe(30);
    expect(evaluate(s, -1)).toBe(0);
    expect(derivative(s, 2)).toBeCloseTo(10, 12);
    const st: Forcing = { kind: 'series', times: [0, 1, 3], values: [0, 10, 30], interpolation: 'step' };
    expect(evaluate(st, 0.99)).toBe(0);
    expect(evaluate(st, 1)).toBe(10);
    const per: Forcing = { kind: 'series', times: [0, 0.5], values: [0, 10], outside: 'periodic', period: 1 };
    expect(evaluate(per, 0.25)).toBeCloseTo(5, 12);
    expect(evaluate(per, 0.75)).toBeCloseTo(5, 12); // across the wrap: 10 → 0 between 0.5 and 1
    expect(evaluate(per, 2.25)).toBeCloseTo(5, 12);
    expect(evaluate(per, 1, 0.75)).toBeCloseTo(0, 12); // end of the wrap segment
    expect(breakpoints(per, 0, 2)).toEqual([0.5, 1, 1.5]);
    expect(hasDiel(per)).toBe(true);
  });

  it('sum, product and clip (light-limited production)', () => {
    const light: Forcing = { kind: 'clip', forcing: { kind: 'diel', mean: 0, amplitude: 1, peak: 0.5 }, min: 0 };
    const prod: Forcing = { kind: 'product', terms: [20, light] };
    expect(evaluate(prod, 0.5)).toBeCloseTo(20, 12);
    expect(evaluate(prod, 0)).toBe(0);
    expect(integrateForcing(prod, 0, 1, 20000)).toBeCloseTo(20 / Math.PI, 6);
    const sum: Forcing = { kind: 'sum', terms: [1, { kind: 'seasonal', mean: 0, amplitude: 2, peak: 0 }] };
    expect(evaluate(sum, 0)).toBeCloseTo(3, 12);
    expect(hasDiel(prod)).toBe(true);
    expect(hasDiel(sum)).toBe(false);
  });

  it('rejects invalid descriptions', () => {
    expect(() => validateForcing(NaN, 'x')).toThrow();
    expect(() => validateForcing({ kind: 'pulse', value: 1, start: 0, duration: 0 }, 'x')).toThrow();
    expect(() => validateForcing({ kind: 'series', times: [0, 0], values: [1, 2] }, 'x')).toThrow();
    expect(() => validateForcing({ kind: 'series', times: [0, 1], values: [1, 2], outside: 'periodic' }, 'x')).toThrow();
  });
});

describe('Dormand–Prince 5(4) integrator', () => {
  it('integrates y′ = −y to the requested accuracy and stops exactly at the stops', () => {
    const y = new Float64Array([1]);
    const stops: Stop[] = [0, 0.5, 1, 2, 5].map((t) => ({ t, discontinuity: false }));
    const seen: [number, number][] = [];
    const stats = integrate((_t, yy, dy) => (dy[0] = -yy[0]), y, stops, { rtol: 1e-10, atol: 1e-14 }, (_i, t, yy) =>
      seen.push([t, yy[0]]),
    );
    expect(seen.map((s) => s[0])).toEqual([0, 0.5, 1, 2, 5]);
    for (const [t, v] of seen) expect(Math.abs(v - Math.exp(-t))).toBeLessThan(1e-9 * Math.exp(-t) + 1e-13);
    expect(stats.steps).toBeGreaterThan(5);
    expect(stats.rejected).toBeLessThan(stats.steps);
  });

  it('conserves linear invariants to round-off (basis of the box-model closure check)', () => {
    // y0' = −k y0 + s(t); y1' = k y0 (the loss term accumulated); y2' = s(t)
    const y = new Float64Array([3, 0, 0]);
    const k = 0.7;
    const s = (t: number) => 2 + Math.sin(5 * t);
    const stops: Stop[] = [0, 10].map((t) => ({ t, discontinuity: false }));
    integrate(
      (t, yy, dy) => {
        dy[0] = -k * yy[0] + s(t);
        dy[1] = k * yy[0];
        dy[2] = s(t);
      },
      y,
      stops,
      { rtol: 1e-6, atol: 1e-9 },
      () => undefined,
    );
    expect(Math.abs(y[0] - 3 + y[1] - y[2])).toBeLessThan(1e-12);
  });

  it('handles a discontinuous forcing exactly when it is a stop', () => {
    // y' = 1 during [1, 1.5), else 0: the integral must be exactly 0.5
    const f: Forcing = { kind: 'pulse', value: 1, start: 1, duration: 0.5 };
    const y = new Float64Array([0]);
    const stops: Stop[] = [
      { t: 0, discontinuity: false },
      { t: 1, discontinuity: true },
      { t: 1.5, discontinuity: true },
      { t: 3, discontinuity: false },
    ];
    integrate((t, _yy, dy, ref) => (dy[0] = evaluate(f, t, ref)), y, stops, { rtol: 1e-8, atol: 1e-12, maxStep: 10 }, () => undefined);
    expect(y[0]).toBeCloseTo(0.5, 12);
  });
});
