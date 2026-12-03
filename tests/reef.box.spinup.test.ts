/**
 * R1 (box run): the automatic spin-up of a flushed box is chosen from τ_res so that less than 0.1% of the start-up
 * transient, e^(−years·365.25/τ_res), is left in the reported year (at least 1 year, at most MAX_AUTO_SPIN_UP_YEARS,
 * with a warning when capped or when a shorter spin-up is requested); a closed box reports its first year (0). The
 * default presets keep their spin-up (1 year at τ_res 48.6 d; 0 for the Chen mesocosms), so their box runs do not change.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { reefPreset, runReefBoxes, scenarioEngineOptions, YEAR_DAYS } from '../src/models/reef';
import { autoSpinUpYears, MAX_AUTO_SPIN_UP_YEARS, SPIN_UP_TRANSIENT, spinUpTransient, spinUpYearsNeeded } from '../src/models/reef/boxrun';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };
const sr1 = reefPreset('tomasetti2023-sr1');

describe('automatic spin-up from τ_res', () => {
  it('the fewest whole years leaving less than 0.1% of the transient, at least 1, at most 20; 0 for a closed box', () => {
    expect(SPIN_UP_TRANSIENT).toBe(1e-3);
    expect(MAX_AUTO_SPIN_UP_YEARS).toBe(20);
    const cases: [number, number][] = [
      [1e-6, 1],
      [8.45, 1],
      [48.6355, 1],
      [52.8, 1],
      [53, 2],
      [100, 2],
      [280, 6],
      [1000, 19],
      [1057, 20],
      [5000, 20],
      [1e12, 20],
      [Infinity, 0],
    ];
    for (const [tau, years] of cases) expect(autoSpinUpYears(tau), `τ_res ${tau} d`).toBe(years);
    // the uncapped need (the cap only limits the automatic choice)
    expect(spinUpYearsNeeded(280)).toBe(6);
    expect(spinUpYearsNeeded(2000)).toBe(38);
    expect(spinUpYearsNeeded(Infinity)).toBe(0);
    for (const tau of [53, 100, 280, 1000]) {
      const n = autoSpinUpYears(tau);
      expect(spinUpTransient(n, tau)).toBeLessThan(SPIN_UP_TRANSIENT);
      expect(spinUpTransient(n - 1, tau)).toBeGreaterThan(SPIN_UP_TRANSIENT);
    }
    expect(spinUpTransient(1, 280)).toBeCloseTo(Math.exp(-YEAR_DAYS / 280), 15);
    expect(spinUpTransient(3, Infinity)).toBeNaN();
  });

  it('SR1 at τ_res 280 d: 6 years (1 before), so the reported year starts on the periodic cycle', () => {
    const b = runReefBoxes({ scenario: sr1, options: T23, atmosphere: ATM, values: { tau_res: 280 } });
    expect(b.spinUpYears).toBe(6);
    expect(b.spinUpAuto).toBe(true);
    expect(b.spinUpTransient).toBeLessThan(1e-3);
    expect(b.warnings.some((w) => w.includes('spin-up'))).toBe(false);
    // against a longer spin-up (12 years): the reef − control TA at the start of the reported year and the ledgers agree
    const long = runReefBoxes({ scenario: sr1, options: T23, atmosphere: ATM, values: { tau_res: 280 } }, { spinUpYears: 12 });
    const dTA0 = b.incremental.alkalinity[b.yearStart];
    const dTA0long = long.incremental.alkalinity[long.yearStart];
    expect(Math.abs(dTA0 - dTA0long)).toBeLessThan(2e-3 * Math.abs(dTA0long));
    const L4 = Math.abs(b.linear.L4);
    for (const k of ['L3', 'L4', 'L5', 'L5b'] as const) expect(Math.abs(b.box[k] - long.box[k]), k).toBeLessThan(1e-4 * L4);
    expect(Math.abs(b.box.boxPotentialChange)).toBeLessThan(1e-4 * L4);
    // one year, as before, leaves about 27% of the transient: the reported year starts 27% short in TA and says so
    const one = runReefBoxes({ scenario: sr1, options: T23, atmosphere: ATM, values: { tau_res: 280 } }, { spinUpYears: 1 });
    const dTA1 = one.incremental.alkalinity[one.yearStart];
    expect(dTA1 / dTA0long).toBeLessThan(0.75);
    expect(Math.abs(one.box.L5 - long.box.L5)).toBeGreaterThan(0.02 * Math.abs(long.box.L5));
    expect(one.spinUpAuto).toBe(false);
    expect(
      one.warnings.some((w) => w.startsWith('With τ_res = 280 d, a spin-up of 1 year leaves about 27% of the start-up transient') && w.includes('less than 0.1% needs 6 years')),
    ).toBe(true);
  });

  it('capped at 20 years with a warning giving the share of the transient left (τ_res 2000 d: 2.6%)', () => {
    const b = runReefBoxes({ scenario: sr1, options: T23, atmosphere: ATM, values: { tau_res: 2000 } });
    expect(b.spinUpYears).toBe(20);
    expect(b.spinUpTransient).toBeCloseTo(Math.exp((-20 * YEAR_DAYS) / 2000), 12);
    expect(b.warnings.some((w) => w.startsWith('The automatic spin-up is capped at 20 years: with τ_res = 2000 d about 2.6% of the start-up transient') && w.endsWith('(less than 0.1% would need 38 years).'))).toBe(true);
    expect(b.incremental.times.at(-1)).toBeCloseTo(21 * YEAR_DAYS, 6);
  });

  it('the presets keep their spin-up: 1 year for SR1 (τ_res 48.6 d), 0 for a closed mesocosm; no spin-up warning', () => {
    const b = runReefBoxes({ scenario: sr1, options: T23, atmosphere: ATM });
    expect(b.spinUpYears).toBe(1);
    expect(b.spinUpTransient).toBeLessThan(1e-3);
    expect(b.warnings.some((w) => w.includes('spin-up'))).toBe(false);
    const chen = reefPreset('chen2025-oy2.0');
    const c = runReefBoxes({ scenario: chen, options: scenarioEngineOptions(chen), atmosphere: ATM });
    expect(c.spinUpYears).toBe(0);
    expect(c.spinUpTransient).toBeNaN();
    expect(c.warnings.some((w) => w.includes('spin-up'))).toBe(false);
  });

  it('a requested 0-year spin-up of a flushed box says that the whole transient is left', () => {
    const b = runReefBoxes({ scenario: sr1, options: T23, atmosphere: ATM }, { spinUpYears: 0 });
    expect(b.spinUpTransient).toBe(1);
    expect(b.warnings.some((w) => w.includes('a spin-up of 0 years leaves about 100% of the start-up transient'))).toBe(true);
  });
});
