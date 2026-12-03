/**
 * H1: a closed box (τ_res = ∞) with no gas transfer (k = 0) neither equilibrates nor exports, so its committed flux is
 * HELD in the box (Lheld), never realised: L3 = L5 = L5b = L6 = 0 and Lheld = L4, with L3 + L5 + Lheld = L4 and
 * L5b + L6 = L5. The three neighbouring cases (closed with k > 0; flushed with k = 0; both finite) are unchanged and
 * have Lheld = 0 exactly. The fixed-ψ override, the Monte Carlo and the box run use the same split. For the Chen
 * mesocosms (closed) with k = 0 the ledger does not depend on the inactive downstream inputs.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import {
  REEF_PRESET_IDS,
  reefPreset,
  runMonteCarlo,
  runReefBoxes,
  runReefModel,
  scenarioEngineOptions,
  withOverrides,
  type ReefModelResult,
  type ReefScenario,
} from '../src/models/reef';
import { realisedWithin } from '../src/ui/modules/reef/views';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };

function fixedScenario(base: ReefScenario, values: Record<string, number>): ReefScenario {
  const fixed = (value: number) => ({ value, dist: { kind: 'fixed' as const } });
  return { ...base, params: withOverrides(base.params, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, fixed(v)]))) };
}

const sr1 = (values: Record<string, number>, atmosphere = ATM, psiOverride?: number) =>
  runReefModel({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere, values, psiOverride });

/** L3 + L5 + Lheld = L4 and L5b + L6 = L5, annual and monthly, and the terms sum to the totals. */
function expectIdentities(r: ReefModelResult) {
  const a = r.atmospheric;
  const tol = 1e-12 * Math.max(1, Math.abs(a.L4));
  expect(Math.abs(a.L3 + a.L5 + a.Lheld - a.L4)).toBeLessThan(tol);
  expect(Math.abs(a.L5b + a.L6 - a.L5)).toBeLessThan(tol);
  for (let m = 0; m < 12; m++) {
    expect(Math.abs(a.monthly.L3[m] + a.monthly.L5[m] + a.monthly.Lheld[m] - a.monthly.L4[m])).toBeLessThan(tol);
    expect(Math.abs(a.monthly.L5b[m] + a.monthly.L6[m] - a.monthly.L5[m])).toBeLessThan(tol);
  }
  const sum = (f: (t: ReefModelResult['terms'][number]) => number) => r.terms.reduce((s, t) => s + f(t), 0);
  expect(Math.abs(sum((t) => t.annual.held) - a.Lheld)).toBeLessThan(tol);
  for (const t of r.terms) expect(Math.abs(t.annual.realizedLocal + t.annual.exported + t.annual.held - t.annual.committed)).toBeLessThan(tol);
  expect(r.checks.splitResidual).toBeLessThan(tol);
}

describe('H1: closed box with no gas transfer', () => {
  for (const xCO2 of [420, 425]) {
    it(`SR1, τ_res = ∞, k600 = 0 (${xCO2} µatm): nothing realised or exported, Lheld = L4`, () => {
      const r = sr1({ tau_res: Infinity, k600: 0 }, { xCO2, pressureAtm: 1 });
      const a = r.atmospheric;
      // the reported case: L5 = L5b = −56.4 at 425 µatm before the fix
      expect(a.L4).toBeLessThan(-50);
      expect(a.L3).toBe(0);
      expect(a.L5).toBe(0);
      expect(a.L5b).toBe(0);
      expect(a.L6).toBe(0);
      expect(a.Lheld).toBe(a.L4);
      // the chemistry accounting view carries the same split
      expect(r.accounting.chemistry).toMatchObject({ L3: 0, L5: 0, L5b: 0, L6: 0, Lheld: a.L4, L4: a.L4 });
      // L4 and L7 do not depend on the split: the same as with gas transfer
      const open = sr1({ tau_res: Infinity }, { xCO2, pressureAtm: 1 }).atmospheric;
      expect(a.L4).toBe(open.L4);
      expect(a.L7).toBe(open.L7);
      expectIdentities(r);
      for (const m of r.months) {
        expect(m.tauEq).toBe(Infinity);
        expect([m.fractionLocal, m.fractionExported, m.fractionHeld]).toEqual([0, 0, 1]);
      }
      for (const t of r.terms) {
        expect(t.annual.exported).toBe(0);
        expect(t.annual.realizedDownstream).toBe(0);
        expect(t.annual.held).toBe(t.annual.committed);
      }
      // the warning names the closed box, not an export
      expect(r.warnings.some((w) => w.startsWith('Closed box (τ_res = ∞) with a gas-transfer velocity of 0 in every month') && w.includes('never realised'))).toBe(true);
      expect(r.warnings.some((w) => w.includes('carried as "exported"') || w.includes('flushed out unequilibrated'))).toBe(false);
      expect(Math.abs(r.summary.fractionLocal)).toBe(0);
    });
  }

  it('wind mode, Wanninkhof (2014) at U10 = 0 in a closed box: the same', () => {
    const base = reefPreset('tomasetti2023-sr1');
    const s: ReefScenario = { ...base, switches: { ...base.switches, gasTransfer: { mode: 'wind', method: 'wanninkhof2014' } } };
    const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM, values: { tau_res: Infinity, U10: 0 } });
    const a = r.atmospheric;
    expect([a.L3, a.L5, a.L5b, a.L6]).toEqual([0, 0, 0, 0]);
    expect(a.Lheld).toBe(a.L4);
    expect(a.L4).toBeLessThan(-50);
    expectIdentities(r);
  });

  it('the fixed-ψ override ledger uses the same split', () => {
    const r = sr1({ tau_res: Infinity, k600: 0 }, ATM, 0.6);
    const o = r.psiOverride!.atmospheric;
    expect([o.L3, o.L5, o.L5b, o.L6]).toEqual([0, 0, 0, 0]);
    expect(o.Lheld).toBe(o.L4);
    expect(o.L4).not.toBe(r.atmospheric.L4);
  });

  it('month by month: a closed box holds each month without gas transfer and realises each month with it', () => {
    const held = sr1({ tau_res: Infinity, k600: 0 });
    const open = sr1({ tau_res: Infinity, k600: 3.16 });
    for (let m = 0; m < 12; m++) {
      expect(held.atmospheric.monthly.Lheld[m]).toBe(held.atmospheric.monthly.L4[m]);
      expect(open.atmospheric.monthly.Lheld[m]).toBe(0);
      expect(open.atmospheric.monthly.L3[m]).toBe(open.atmospheric.monthly.L4[m]);
    }
  });

  it('Chen Oy2.0 (closed) with k600 = 0: everything held; L5b does not depend on the inactive k600_down, h_down or t_surface', () => {
    const s = reefPreset('chen2025-oy2.0');
    for (const id of ['tau_res', 'h_down', 'k600_down', 't_surface']) expect(s.inactive).toContain(id);
    const run = (values: Record<string, number>) => runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM, values: { k600: 0, ...values } });
    const r = run({});
    const a = r.atmospheric;
    expect(a.L4).toBeLessThan(0);
    expect([a.L3, a.L5, a.L5b, a.L6]).toEqual([0, 0, 0, 0]);
    expect(a.Lheld).toBe(a.L4);
    expectIdentities(r);
    const inactive: Record<string, number>[] = [{ k600_down: 9 }, { k600_down: 0 }, { h_down: 30 }, { t_surface: 36525 }, { t_surface: 1 }];
    for (const v of inactive) {
      const b = run(v).atmospheric;
      expect([b.L3, b.L4, b.L5, b.L5b, b.L6, b.Lheld, b.L7]).toEqual([a.L3, a.L4, a.L5, a.L5b, a.L6, a.Lheld, a.L7]);
    }
    // the Chen default (k > 0) still realises everything locally and holds nothing
    const def = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM }).atmospheric;
    expect(def.L3).toBe(def.L4);
    expect(def.Lheld).toBe(0);
  });
});

describe('H1: the neighbouring cases are unchanged (Lheld = 0 exactly)', () => {
  it('closed box with gas transfer (τ_res = ∞, k600 = 3.16): all realised locally', () => {
    const r = sr1({ tau_res: Infinity, k600: 3.16 });
    const a = r.atmospheric;
    expect(a.L3).toBe(a.L4);
    expect([a.L5, a.L5b, a.L6, a.Lheld]).toEqual([0, 0, 0, 0]);
    for (const m of r.months) expect([m.fractionLocal, m.fractionExported, m.fractionHeld]).toEqual([1, 0, 0]);
    expect(r.warnings.some((w) => w.includes('gas-transfer velocity of 0') || w.includes('Gas-transfer velocity is 0'))).toBe(false);
    expectIdentities(r);
  });

  it('flushed box with no gas transfer (τ_res = 48.6 d, k600 = 0): all exported, realised downstream as before', () => {
    const r = sr1({ tau_res: 48.6, k600: 0 });
    const a = r.atmospheric;
    expect(a.L3).toBe(0);
    expect(a.L5).toBe(a.L4);
    expect(a.Lheld).toBe(0);
    // downstream: the export × (1 − e^(−t/τ_eq,down)), month by month
    let down = 0;
    for (const m of r.months) {
      expect([m.fractionLocal, m.fractionExported, m.fractionHeld]).toEqual([0, 1, 0]);
      down += a.monthly.L4[m.index] * m.fractionDownstream;
    }
    expect(Math.abs(a.L5b - down)).toBeLessThan(1e-12 * Math.abs(a.L4));
    expect(a.L5b / a.L4).toBeGreaterThan(0.99);
    expect(r.warnings.some((w) => w.startsWith('Gas-transfer velocity is 0 in every month') && w.includes('flushed out unequilibrated (exported, L5)'))).toBe(true);
    expectIdentities(r);
  });

  it('both finite (SR1 defaults): the steady split τ_res/(τ_res + τ_eq), nothing held, identical to exported = committed − local', () => {
    const r = sr1({});
    const a = r.atmospheric;
    expect(a.Lheld).toBe(0);
    let L3 = 0;
    for (const m of r.months) {
      expect(m.fractionHeld).toBe(0);
      expect(m.fractionLocal).toBe(r.values.tau_res / (r.values.tau_res + m.tauEq));
      expect(m.fractionExported).toBe(1 - m.fractionLocal);
      L3 += a.monthly.L4[m.index] * m.fractionLocal;
    }
    expect(Math.abs(a.L3 - L3)).toBeLessThan(1e-12 * Math.abs(a.L4));
    for (const t of r.terms) {
      for (let m = 0; m < 12; m++) {
        expect(t.monthly.held[m]).toBe(0);
        expect(t.monthly.exported[m]).toBe(t.monthly.committed[m] - t.monthly.realizedLocal[m]);
      }
    }
    expect(r.warnings.some((w) => w.includes('gas-transfer velocity of 0') || w.includes('Gas-transfer velocity is 0'))).toBe(false);
    expectIdentities(r);
  });

  it('every preset: nothing is held at the defaults', () => {
    expect(REEF_PRESET_IDS.length).toBe(10);
    for (const id of REEF_PRESET_IDS) {
      const s = reefPreset(id);
      const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
      expect(r.atmospheric.Lheld).toBe(0);
      expect(r.accounting.chemistry.Lheld).toBe(0);
      expect(r.months.every((m) => m.fractionHeld === 0)).toBe(true);
      expectIdentities(r);
    }
  });
});

describe('H1: the ledger’s L3 and L5b are the t → ∞ limits of the time-limited realisation in all four corners', () => {
  const corners: [string, Record<string, number>][] = [
    ['flushed, gas transfer', {}],
    ['closed, gas transfer', { tau_res: Infinity, k600: 3.16 }],
    ['flushed, no gas transfer', { tau_res: 48.6, k600: 0 }],
    ['closed, no gas transfer', { tau_res: Infinity, k600: 0 }],
  ];
  for (const [name, values] of corners) {
    it(name, () => {
      const r = sr1(values);
      expect(r.values.t_surface).toBeLessThanOrEqual(r.values.horizon * 365.25);
      const w = realisedWithin(r, Infinity);
      const a = r.atmospheric;
      expect(Math.abs(w.local - a.L3)).toBeLessThan(1e-9 * Math.abs(a.L4));
      expect(Math.abs(w.downstream - a.L5b)).toBeLessThan(1e-9 * Math.abs(a.L4));
      // what is never realised is exactly the held part plus the deferred part
      expect(Math.abs(a.L4 - w.local - w.downstream - (a.Lheld + a.L6))).toBeLessThan(1e-9 * Math.abs(a.L4));
    });
  }
});

describe('H1: Monte Carlo and the box run', () => {
  it('Monte Carlo with τ_res fixed at ∞ and k600 fixed at 0: L3 = L5 = L5b = L6 = 0 and Lheld = L4 in every draw', () => {
    const s = fixedScenario(reefPreset('tomasetti2023-sr1'), { tau_res: Infinity, k600: 0 });
    const mc = runMonteCarlo({ scenario: s, options: T23, atmosphere: ATM, draws: 30, seed: 1 });
    expect(mc.failed).toBe(0);
    expect(mc.outputKeys).toContain('Lheld');
    for (let i = 0; i < mc.draws; i++) {
      for (const k of ['L3', 'L5', 'L5b', 'L6']) expect(mc.outputs[k][i]).toBe(0);
      expect(mc.outputs.Lheld[i]).toBe(mc.outputs.L4[i]);
    }
    expect(mc.deterministic.Lheld).toBe(mc.deterministic.L4);
  });

  it('Monte Carlo at the SR1 defaults: Lheld is 0 in every draw', () => {
    const mc = runMonteCarlo({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere: ATM, draws: 30, seed: 4 });
    for (let i = 0; i < mc.draws; i++) expect(mc.outputs.Lheld[i]).toBe(0);
    expect(mc.summary.Lheld.max).toBe(0);
  });

  it('box run, closed box with k600 = 0: box and linear L3, L5 and L5b are 0; the held potential is L4 in both', () => {
    const b = runReefBoxes({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere: ATM, values: { tau_res: Infinity, k600: 0 } });
    expect(b.spinUpYears).toBe(0);
    expect(b.box.L3).toBe(0);
    expect(b.box.L5).toBe(0);
    expect(b.box.L5b).toBe(0);
    expect(b.box.boxPotentialChange).toBeCloseTo(b.box.L4, 12);
    expect([b.linear.L3, b.linear.L5, b.linear.L5b, b.linear.L6]).toEqual([0, 0, 0, 0]);
    expect(b.linear.Lheld).toBe(b.linear.L4);
    // box − linear: 0 for the realised and exported parts (it was +100% of L4 for L5 and L5b before the fix)
    expect(b.difference.L5).toBe(0);
    expect(b.difference.L5b).toBe(0);
    expect(b.difference.Lheld).toBeCloseTo(b.box.boxPotentialChange - b.linear.Lheld, 12);
    expect(b.difference.relativeToL4.Lheld).toBeCloseTo(b.difference.relativeToL4.L4, 12);
  });

  it('box run, SR1 defaults: the linear Lheld is 0 and the held-potential row compares the box’s change with it', () => {
    const b = runReefBoxes({ scenario: reefPreset('tomasetti2023-sr1'), options: T23, atmosphere: ATM });
    expect(b.linear.Lheld).toBe(0);
    expect(b.difference.Lheld).toBe(b.box.boxPotentialChange);
    expect(Math.abs(b.difference.relativeToL4.Lheld)).toBeLessThan(1e-3);
  });
});
