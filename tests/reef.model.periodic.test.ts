/**
 * R1: the L2 box anomaly of a flushed box is the periodic state (the annual cycle the box settles into), started in
 * closed form, B/(1 − e^(−Λ)), for TA (λ = 1/τ_res) and the potential uptake (λ_m = 1/τ_eq,m + 1/τ_res). Checked against
 * an independent re-integration from the model's public monthly outputs: 200 annual passes from zero (brute force),
 * one more exact pass (periodicity), and the first year from zero for a closed box (its stated convention). The
 * reported case: Shinnecock SR1 at τ_res 280 d, January ΔTA −0.0642303 µmol/kg (two passes from zero gave −0.0460).
 */
import { describe, expect, it } from 'vitest';
import { seawaterDensity } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { reefPreset, runReefModel, scenarioEngineOptions, type ReefModelResult, type ReefScenario } from '../src/models/reef';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };

interface MonthSource {
  d: number;
  sTA: number;
  sP: number;
  lamTA: number;
  lamP: number;
}

/** Sources (µmol kg⁻¹ d⁻¹) and rates (d⁻¹) of the linear box, from the result's public monthly outputs. */
function sourcesOf(r: ReefModelResult, s: ReefScenario): MonthSource[] {
  const frac = s.box.areaFraction;
  const tauRes = r.values.tau_res;
  const lamTA = Number.isFinite(tauRes) ? 1 / tauRes : 0;
  return r.months.map((mo, m) => {
    const M = seawaterDensity(mo.temperature, mo.salinity) * r.values.h;
    const dTA = r.terms.reduce((a, t) => a + t.monthly.alkalinity[m], 0);
    return {
      d: mo.days,
      sTA: ((dTA * frac) / M / mo.days) * 1e6,
      sP: ((r.atmospheric.monthly.L4[m] * frac) / M / mo.days) * 1e6,
      lamTA,
      lamP: (Number.isFinite(mo.tauEq) ? 1 / mo.tauEq : 0) + lamTA,
    };
  });
}

const step = (x: number, s: number, lam: number, d: number) => (lam > 0 ? x * Math.exp(-lam * d) + (s / lam) * (1 - Math.exp(-lam * d)) : x + s * d);

/** Month-end TA and potential of the last of `n` annual passes from zero. */
function passes(src: MonthSource[], n: number): { ta: number[]; pot: number[] } {
  let ta = 0;
  let pot = 0;
  const out = { ta: [] as number[], pot: [] as number[] };
  for (let k = 0; k < n; k++) {
    out.ta = [];
    out.pot = [];
    for (const m of src) {
      ta = step(ta, m.sTA, m.lamTA, m.d);
      pot = step(pot, m.sP, m.lamP, m.d);
      out.ta.push(ta);
      out.pot.push(pot);
    }
  }
  return out;
}

const maxAbs = (xs: number[]) => Math.max(...xs.map(Math.abs));

function expectClose(actual: number[], expected: number[], rel: number) {
  const scale = maxAbs(expected);
  for (let m = 0; m < 12; m++) expect(Math.abs(actual[m] - expected[m]), `month ${m + 1}`).toBeLessThanOrEqual(rel * scale);
}

const sr1 = reefPreset('tomasetti2023-sr1');
const runSr1 = (values: Record<string, number>, scenario: ReefScenario = sr1) => runReefModel({ scenario, options: T23, atmosphere: ATM, values });

describe('R1: L2 box anomaly of a flushed box is the periodic state', () => {
  it('SR1 at τ_res 280 d: January ΔTA = −0.0642303 µmol/kg, the periodic value (two passes from zero gave −0.0460)', () => {
    const r = runSr1({ tau_res: 280 });
    const L2 = r.L2!;
    expect(L2.closed).toBe(false);
    expect(L2.alkalinity[0]).toBeCloseTo(-0.0642303, 7);
    expect(L2.maxAbsAlkalinity).toBeCloseTo(0.09749, 5);
    // the old two-pass recursion, re-run here, is the reported −0.0460170: 28% too small
    const twoPasses = passes(sourcesOf(r, sr1), 2);
    expect(twoPasses.ta[0]).toBeCloseTo(-0.046017, 6);
  });

  for (const tauRes of [280, 1000]) {
    it(`τ_res ${tauRes} d: every month equals 200 annual passes (TA and potential uptake); one more pass reproduces the year`, () => {
      const r = runSr1({ tau_res: tauRes });
      const L2 = r.L2!;
      const src = sourcesOf(r, sr1);
      const brute = passes(src, 200);
      expectClose(L2.alkalinity, brute.ta, 1e-9);
      expectClose(L2.potentialUptake, brute.pot, 1e-9);
      // periodicity: December → January in one exact step
      expect(step(L2.alkalinity[11], src[0].sTA, src[0].lamTA, src[0].d)).toBeCloseTo(L2.alkalinity[0], 12);
      expect(step(L2.potentialUptake[11], src[0].sP, src[0].lamP, src[0].d)).toBeCloseTo(L2.potentialUptake[0], 12);
      // ΔDIC is built from the same TA and potential (δP = β·δTA − δDIC at the box state), so it is periodic too
      expect(Number.isFinite(L2.dic[0])).toBe(true);
      expect(Math.abs(L2.maxAbsAlkalinity - maxAbs(brute.ta))).toBeLessThanOrEqual(1e-9 * maxAbs(brute.ta));
    });
  }

  it('the default τ_res (48.6 d) changes the table by less than 0.01% of its largest ΔTA; the ledgers do not change', () => {
    const r = runSr1({});
    const src = sourcesOf(r, sr1);
    const old = passes(src, 2);
    expectClose(r.L2!.alkalinity, old.ta, 1e-4);
    expectClose(r.L2!.alkalinity, passes(src, 200).ta, 1e-9);
  });

  it('every flushed preset: periodic; the closed Chen mesocosms keep their first year from zero', () => {
    for (const id of ['tomasetti2023-sr2', 'fodrie2017-fringing', 'team-template', 'chen2025-oy1.0']) {
      const s = reefPreset(id);
      const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
      const src = sourcesOf(r, s);
      const expected = r.L2!.closed ? passes(src, 1) : passes(src, 200);
      expect(r.L2!.closed).toBe(id.startsWith('chen2025'));
      expectClose(r.L2!.alkalinity, expected.ta, 1e-9);
      expectClose(r.L2!.potentialUptake, expected.pot, 1e-9);
    }
  });

  it('a closed SR1 box (τ_res = ∞) is its first year from zero, with or without gas transfer', () => {
    const closed: Record<string, number>[] = [{ tau_res: Infinity }, { tau_res: Infinity, k600: 0 }];
    for (const values of closed) {
      const r = runSr1(values);
      expect(r.L2!.closed).toBe(true);
      const first = passes(sourcesOf(r, sr1), 1);
      expectClose(r.L2!.alkalinity, first.ta, 1e-12);
      expectClose(r.L2!.potentialUptake, first.pot, 1e-12);
    }
  });

  it('a flushed box with no gas transfer still has a periodic state (the potential relaxes by flushing)', () => {
    const r = runSr1({ tau_res: 280, k600: 0 });
    const src = sourcesOf(r, sr1);
    expect(src.every((m) => m.lamP === m.lamTA)).toBe(true);
    const brute = passes(src, 200);
    expectClose(r.L2!.alkalinity, brute.ta, 1e-9);
    expectClose(r.L2!.potentialUptake, brute.pot, 1e-9);
  });

  it('the linearity warning uses the periodic values (SR1, τ_res 280 d, area fraction 0.00137: 104 > 100; 96 from two passes)', () => {
    const s: ReefScenario = { ...sr1, box: { ...sr1.box, areaFraction: 0.00137 } };
    const r = runSr1({ tau_res: 280 }, s);
    expect(r.L2!.maxAbsAlkalinity).toBeGreaterThan(100);
    expect(r.L2!.maxAbsAlkalinity).toBeCloseTo(104.2, 1);
    expect(r.warnings.some((w) => w.startsWith('The linear box anomaly reaches 104 µmol/kg TA (> 100)'))).toBe(true);
    expect(maxAbs(passes(sourcesOf(r, s), 2).ta)).toBeLessThan(100);
  });
});
