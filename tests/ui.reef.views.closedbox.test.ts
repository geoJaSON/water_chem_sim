/**
 * H1 in the Reef model tab's display logic (src/ui/modules/reef/views.ts): the ledger rows, term rows, horizon sweep,
 * Monte Carlo percentile rows and the ledger CSV show the part held in a closed box with no gas transfer (Lheld) when it
 * is not 0 (the CSV always, clearly labelled), the CSV carries the per-month fraction exported, and the defaults keep
 * their rows and values.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { reefPreset, runMonteCarlo, runReefModel, withOverrides, type ReefScenario } from '../src/models/reef';
import { chemistryRows, deterministicCsv, horizonSweep, percentileRows, realisedShareWithin, termRows } from '../src/ui/modules/reef/views';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };
const sr1 = reefPreset('tomasetti2023-sr1');
const closedNoTransfer = { tau_res: Infinity, k600: 0 };
const run = (values: Record<string, number> = {}) => runReefModel({ scenario: sr1, options: T23, atmosphere: ATM, values });
const meta = { constants: 'T23', atmosphere: '420 ppm', psiOverride: 'none' };

function fixedScenario(base: ReefScenario, values: Record<string, number>): ReefScenario {
  const fixed = (value: number) => ({ value, dist: { kind: 'fixed' as const } });
  return { ...base, params: withOverrides(base.params, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, fixed(v)]))) };
}

describe('ledger and term rows', () => {
  it('the Lheld row appears only when something is held (always with allRows), after L6', () => {
    const def = run();
    expect(chemistryRows(def).map((x) => x.id)).toEqual(['L4', 'L3', 'L5', 'L5b', 'L6', 'L7']);
    const all = chemistryRows(def, true);
    expect(all.map((x) => x.id)).toEqual(['L4', 'L3', 'L5', 'L5b', 'L6', 'Lheld', 'L7']);
    expect(all.find((x) => x.id === 'Lheld')!.value).toBe(0);
    const r = run(closedNoTransfer);
    const rows = chemistryRows(r);
    expect(rows.map((x) => x.id)).toEqual(['L4', 'L3', 'L5', 'L5b', 'L6', 'Lheld', 'L7']);
    const held = rows.find((x) => x.id === 'Lheld')!;
    expect(held.name).toBe('Lheld Held in the box (never realised)');
    expect(held.value).toBe(r.atmospheric.L4);
    expect(held.description).toMatch(/never realised/);
    for (const id of ['L3', 'L5', 'L5b', 'L6'] as const) expect(rows.find((x) => x.id === id)!.value).toBe(0);
  });

  it('term rows carry the held part: the committed effect of every term when closed without gas transfer, 0 otherwise', () => {
    for (const t of termRows(run())) expect(t.held).toBe(0);
    for (const t of termRows(run(closedNoTransfer))) {
      expect(t.held).toBe(t.committed);
      expect(t.exported).toBe(0);
      expect(t.realizedDownstream).toBe(0);
    }
  });
});

describe('ledger CSV', () => {
  const cell = (rows: ReturnType<typeof deterministicCsv>, section: string, item: string) => rows.find((row) => row[0] === section && row[1] === item);

  it('per-month fraction exported; the downstream fraction is labelled as a share of the exported part', () => {
    const r = run();
    const rows = deterministicCsv(r, sr1, meta);
    for (const m of r.months) {
      const k = `month ${m.index + 1} (${m.label})`;
      expect(cell(rows, 'month', `${k} fraction exported`)![2]).toBe(m.fractionExported);
      expect(String(cell(rows, 'month', `${k} fraction downstream`)![4])).toMatch(/of the exported part/);
    }
    // closed box (Chen): nothing exported, whatever the downstream fraction of a (hypothetical) export
    const chen = reefPreset('chen2025-oy2.0');
    const rc = runReefModel({ scenario: chen, options: T23, atmosphere: ATM });
    const rowsC = deterministicCsv(rc, chen, meta);
    expect(cell(rowsC, 'month', 'month 7 (Jul) fraction exported')![2]).toBe(0);
    expect(cell(rowsC, 'month', 'month 7 (Jul) fraction local')![2]).toBe(1);
  });

  it('the reported case: L5 and L5b are 0, Lheld = L4, the terms are held, and the warning names the closed box', () => {
    const r = run(closedNoTransfer);
    const rows = deterministicCsv(r, sr1, meta);
    const ledger = (name: string) => cell(rows, 'atmospheric ledger', name)![2];
    expect(ledger('L5 Exported unequilibrated')).toBe(0);
    expect(ledger('L5b Realised downstream')).toBe(0);
    expect(ledger('L3 Realised locally')).toBe(0);
    expect(ledger('Lheld Held in the box (never realised)')).toBe(r.atmospheric.L4);
    expect(String(cell(rows, 'atmospheric ledger', 'Lheld Held in the box (never realised)')![4])).toMatch(/^positive = removal; held in a closed box/);
    expect(cell(rows, 'term', 'calcification exported')![2]).toBe(0);
    expect(cell(rows, 'term', 'calcification held in the box')![2]).toBe(r.terms.find((t) => t.id === 'calcification')!.annual.committed);
    expect(cell(rows, 'month', 'month 7 (Jul) fraction exported')![2]).toBe(0);
    const warnings = rows.filter((row) => row[0] === 'warning').map((row) => String(row[1]));
    expect(warnings.some((w) => w.startsWith('Closed box (τ_res = ∞)'))).toBe(true);
    expect(warnings.some((w) => w.includes('carried as "exported"'))).toBe(false);
    expect(cell(rows, 'checks', 'split residual')![2]).toBe(0);
  });

  it('the default CSV keeps its values and gains the labelled Lheld, held and fraction-exported rows (0 where nothing is held)', () => {
    const r = run();
    const rows = deterministicCsv(r, sr1, meta);
    expect(cell(rows, 'atmospheric ledger', 'Lheld Held in the box (never realised)')![2]).toBe(0);
    expect(cell(rows, 'atmospheric ledger', 'L5 Exported unequilibrated')![2]).toBe(r.atmospheric.L5);
    for (const t of r.terms) expect(cell(rows, 'term', `${t.id} held in the box`)![2]).toBe(0);
    // no text cell starts like a spreadsheet formula
    const formulaLike = /^[=+\-@\t\r]/;
    expect(rows.flat().filter((c): c is string => typeof c === 'string' && formulaLike.test(c) && !Number.isFinite(Number(c.trim())))).toEqual([]);
  });
});

describe('realisation by horizon', () => {
  it('closed box without gas transfer: nothing is realised at any horizon; the held part stays not realised', () => {
    const r = run(closedNoTransfer);
    const rows = horizonSweep({ scenario: sr1, options: T23, atmosphere: ATM }, r.values);
    for (const h of rows) {
      expect(h.L3).toBe(0);
      expect(h.L5b).toBe(0);
      expect(h.Lheld).toBe(h.L4);
      expect(h.realized).toBe(0);
      expect(h.notRealized).toBe(h.L4);
    }
    for (const h of horizonSweep({ scenario: sr1, options: T23, atmosphere: ATM }, run().values)) expect(h.Lheld).toBe(0);
  });

  it('realisedShareWithin takes the month’s exported fraction when given (the same as 1 − f_local whenever something relaxes)', () => {
    const month = { tauEq: 9, tauDown: 25, fractionLocal: 40 / 49 };
    const a = realisedShareWithin(30, month, 40, 30);
    const b = realisedShareWithin(30, { ...month, fractionExported: 1 - month.fractionLocal }, 40, 30);
    expect(b).toEqual(a);
    expect(realisedShareWithin(30, { tauEq: Infinity, tauDown: 25, fractionLocal: 0, fractionExported: 0 }, Infinity, 30)).toEqual({ local: 0, downstream: 0 });
  });
});

describe('Monte Carlo percentile rows', () => {
  it('Lheld is omitted when it is 0 in every draw and listed when something is held', () => {
    const def = runMonteCarlo({ scenario: sr1, options: T23, atmosphere: ATM, draws: 20, seed: 3 });
    const d = percentileRows(def);
    expect(d.omitted).toContain('Lheld');
    expect(d.rows.some((x) => x.def.key === 'Lheld')).toBe(false);
    const held = runMonteCarlo({ scenario: fixedScenario(sr1, closedNoTransfer), options: T23, atmosphere: ATM, draws: 20, seed: 3 });
    const h = percentileRows(held);
    const row = h.rows.find((x) => x.def.key === 'Lheld')!;
    expect(row.summary.p50).toBe(held.summary.L4.p50);
    expect(row.deterministic).toBe(held.deterministic.L4);
    expect(row.def.label).toMatch(/never realised/);
  });
});
