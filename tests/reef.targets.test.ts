/**
 * Every reef validation target (src/validation/reefTargets.ts: synthesis E4, E16 (a)–(e), (g), (i), E18–E21 and the
 * internal identities of docs/REEF_MODEL.md §9) passes, and the target list is well formed for the Validation tab.
 */
import { describe, expect, it } from 'vitest';
import { REEF_TARGETS } from '../src/validation';

describe('REEF_TARGETS', () => {
  it('are well formed', () => {
    const ids = REEF_TARGETS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['E4', 'E16a', 'E16b', 'E16c', 'E16d', 'E16e', 'E16g', 'E16i', 'E18', 'E19', 'E20', 'E21', 'REEF-PSI', 'REEF-NETPSI', 'REEF-LEDGER', 'REEF-FODRIE', 'REEF-BOX', 'REEF-MC']) {
      expect(ids).toContain(id);
    }
    for (const t of REEF_TARGETS) {
      expect(t.module).toBe('reef');
      expect(t.title.length).toBeGreaterThan(5);
      expect(t.source.length).toBeGreaterThan(3);
      expect(t.description.length).toBeGreaterThan(10);
    }
  });

  it('REEF-PSI re-solves T_eq and DIC_eq independently (lag path exercised); split identities are labelled bookkeeping', () => {
    const psi = REEF_TARGETS.find((t) => t.id === 'REEF-PSI')!.run();
    expect(psi.filter((c) => c.quantity.startsWith('T_eq ')).length).toBe(12);
    expect(psi.filter((c) => c.quantity.startsWith('DIC_eq ')).length).toBe(12);
    const ledger = REEF_TARGETS.find((t) => t.id === 'REEF-LEDGER')!.run();
    const splits = ledger.filter((c) => c.quantity.includes('L3 + L5 + Lheld = L4') || c.quantity.includes('L5b + L6 = L5'));
    expect(splits.filter((c) => c.quantity.includes('L3 + L5 + Lheld = L4')).length).toBe(3);
    expect(splits.filter((c) => c.quantity.includes('L5b + L6 = L5')).length).toBe(3);
    for (const c of splits) expect(c.quantity).toContain('bookkeeping identity');
    // H1: the closed box without gas transfer holds its whole committed flux (nothing realised or exported)
    const closed = ledger.filter((c) => c.quantity.startsWith('SR1, closed box with no gas transfer'));
    expect(closed.map((c) => c.quantity)).toEqual(['SR1, closed box with no gas transfer: Lheld = L4', 'SR1, closed box with no gas transfer: |L3| + |L5| + |L5b| = 0']);
    expect(closed[0].expected).toBeLessThan(-50);
    for (const c of closed) expect(c.pass).toBe(true);
  });

  it('E18 break-even and E19 shares are checked at the printed precision', () => {
    const e18 = REEF_TARGETS.find((t) => t.id === 'E18')!.run().filter((c) => c.quantity.startsWith('break-even dissolution'));
    expect(e18.map((c) => c.expected)).toEqual([0.445, 0.485, 0.398]);
    for (const c of e18) expect(c.tolerance).toBe(0.001);
    const e19 = REEF_TARGETS.find((t) => t.id === 'E19')!.run();
    const tol = (q: string) => e19.find((c) => c.quantity === q)!.tolerance;
    expect(tol('calcification ÷ sink, pre-1870')).toBe(0.5);
    expect(tol('calcification ÷ sink, 1988')).toBe(0.05);
    expect(tol('calcification ÷ sink, 2002')).toBe(0.5);
  });

  for (const t of REEF_TARGETS) {
    it(`${t.id}: ${t.title}`, () => {
      const checks = t.run();
      expect(checks.length).toBeGreaterThan(0);
      for (const c of checks) {
        expect(Number.isFinite(c.actual), `${t.id}: ${c.quantity} is not finite`).toBe(true);
        expect(c.pass, `${t.id}: ${c.quantity} expected ${c.expected} ± ${c.tolerance} (${c.mode}), got ${c.actual}`).toBe(true);
      }
    });
  }
});
