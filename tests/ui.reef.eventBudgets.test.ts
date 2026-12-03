import { describe, expect, it } from 'vitest';
import { tomasettiPairs } from '../src/data/tomasetti2023';
import { getProcess, oxygenSaturation } from '../src/processes';
import { compareEventBudgets, type BudgetWater, type EventBudgetInputs } from '../src/ui/modules/reef/eventBudgets';

const control: BudgetWater = { salinity: 30, temperature: 20, alkalinity: 2100, dic: 2000 };
const inputs: EventBudgetInputs = { observedAOU: null, rq: 1, nitrogen: 'nitrate', endmember: null, calcificationRate: null };
const july = tomasettiPairs().find(pair => pair.event === '7/27 02:30' && pair.reef.site === 'SR1')!;

function withAnomalies(dTA: number, dDIC: number, dS = 0) {
  return { control, reef: { ...control, alkalinity: control.alkalinity + dTA, dic: control.dic + dDIC, salinity: control.salinity + dS } };
}

describe('conditional respiration and production budgets', () => {
  it('closes the July 27 SR1 respiration budget using only TA/DIC and checks held-out AOU', () => {
    const [resp, prod] = compareEventBudgets(july, { ...inputs, observedAOU: 6.7, calcificationRate: 5 });
    const satDifference = oxygenSaturation(july.reef.temperature, july.reef.salinity) - oxygenSaturation(july.control.temperature, july.control.salinity);
    expect(resp.status).toBe('fit');
    expect(resp.calcification).toBeCloseTo(41.15);
    expect(resp.organic).toBeCloseTo(45.21);
    expect(resp.predicted?.dAOU).toBeCloseTo(45.21 + satDifference);
    expect(resp.residual?.dAOU).toBeCloseTo(6.7 - 45.21 - satDifference);
    expect(resp.contactHours).toBeCloseTo(41.15 / 5);
    expect(resp.residual?.dTA).toBeCloseTo(0);
    expect(resp.residual?.dDIC).toBeCloseTo(0);
    expect(prod.status).toBe('closest');
    expect(prod.reason).toMatch(/production of −/);
    expect(prod.calcification).toBeCloseTo(32.108);
    expect(prod.organic).toBe(0);
    expect(prod.residual?.dTA).toBeCloseTo(-18.084);
    expect(prod.residual?.dDIC).toBeCloseTo(36.168);
    // Editing a held-out tracer only changes its residual.
    const [edited] = compareEventBudgets(july, { ...inputs, observedAOU: 0 });
    expect(edited.predicted).toEqual(resp.predicted);
    expect(edited.residual?.dAOU).toBeCloseTo(-45.21 - satDifference);
  });

  it.each(['nitrate', 'ammonium'] as const)('recovers a Redfield %s production mixture with N/P demand and O₂ production', nitrogen => {
    const vector = getProcess(`photosynthesis_${nitrogen}`).vector();
    const pair = withAnomalies(-2 * 50 + vector.alkalinity * 106, -50 - 106);
    const [, prod] = compareEventBudgets(pair, { ...inputs, nitrogen, nitrogenSupply: 10, phosphateSupply: 1.2 });
    expect(prod.status).toBe('fit');
    expect(prod.organic).toBeCloseTo(106);
    expect(prod.calcification).toBeCloseTo(50);
    expect(prod.nitrogenDemand).toBeCloseTo(16);
    expect(prod.nitrogenShortfall).toBeCloseTo(6);
    expect(prod.phosphateDemand).toBeCloseTo(1);
    expect(prod.phosphateShortfall).toBe(0);
    expect(prod.predicted?.dAOU).toBeCloseTo(nitrogen === 'nitrate' ? -138 : -106);
    expect(prod.residual?.dAOU).toBeNull();
    expect(prod.contactHours).toBeNull();
  });

  it('projects onto the organic-only ray or origin if the measured changes would require reverse reactions', () => {
    const [resp] = compareEventBudgets(withAnomalies(5, 8), inputs);
    expect(resp.status).toBe('closest');
    expect(resp.calcification).toBe(0);
    expect(resp.organic).toBe(8);
    expect(resp.residual?.dTA).toBe(5);
    expect(resp.residual?.dDIC).toBe(0);
    const [origin] = compareEventBudgets(withAnomalies(20, -1), inputs);
    expect(origin.status).toBe('closest');
    expect(origin.calcification).toBe(0);
    expect(origin.organic).toBe(0);
  });

  it('preserves missing, invalid and zero constraints separately', () => {
    const [resp, prod] = compareEventBudgets(july, { ...inputs, rq: 0, calcificationRate: 0, nitrogenSupply: -1, phosphateSupply: 0 });
    expect(resp.calcification).toBeCloseTo(41.15);
    expect(resp.contactHours).toBeNull();
    expect(resp.predicted?.dAOU).toBeNull();
    expect(resp.residual?.dAOU).toBeNull();
    expect(prod.nitrogenShortfall).toBeNull();
    expect(prod.phosphateShortfall).toBe(0);
    const [pure] = compareEventBudgets(withAnomalies(-10, -5), { ...inputs, rq: null });
    expect(pure.predicted?.dAOU).toBe(0);
  });
});

describe('salinity-constrained conservative mixing', () => {
  const endmember = { salinity: 35, alkalinity: 2300, dic: 2100 };
  it('predicts TA/DIC from an independently supplied endmember and leaves AOU unavailable', () => {
    const [, , mix] = compareEventBudgets(withAnomalies(75, 42, 2), { ...inputs, observedAOU: 6, endmember });
    expect(mix.status).toBe('prediction');
    expect(mix.fraction).toBeCloseTo(0.4);
    expect(mix.predicted).toEqual({ dTA: 80, dDIC: 40, dAOU: null });
    expect(mix.residual).toEqual({ dTA: -5, dDIC: 2, dAOU: null });
    expect(mix.calcification).toBeNull();
  });

  it('predicts ΔAOU by mixing independent dissolved O₂ concentrations and accounting for the saturation change', () => {
    const pair = withAnomalies(75, 42, 2);
    pair.reef.temperature += 3;
    const options = { ...inputs, observedAOU: 6, endmember: { ...endmember, oxygen: 0 }, controlOxygen: 125 };
    const mix = compareEventBudgets(pair, options)[2];
    const satDifference = oxygenSaturation(23, 32) - oxygenSaturation(20, 30);
    expect(mix.predicted?.dAOU).toBeCloseTo(satDifference + 50);
    expect(mix.residual?.dAOU).toBeCloseTo(6 - (satDifference + 50));
    for (const controlOxygen of [null, -1, Number.NaN]) {
      expect(compareEventBudgets(pair, { ...options, controlOxygen })[2].predicted).toEqual({ dTA: 80, dDIC: 40, dAOU: null });
    }
    expect(compareEventBudgets(pair, { ...options, endmember })[2].predicted?.dAOU).toBeNull();
  });

  it('accepts both pure endpoints and rejects extrapolated, missing, or unidentifiable fractions', () => {
    const getMix = (dS: number, source: EventBudgetInputs['endmember']) => compareEventBudgets(withAnomalies(0, 0, dS), { ...inputs, endmember: source })[2];
    expect(getMix(0, endmember).fraction).toBe(0);
    expect(getMix(5, endmember).fraction).toBe(1);
    expect(getMix(6, endmember).status).toBe('incompatible');
    expect(getMix(1, null).status).toBe('missing');
    expect(getMix(1, control).status).toBe('incompatible');
    expect(getMix(0, control).status).toBe('missing');
    expect(getMix(0, { ...endmember, dic: Number.NaN }).predicted).toBeNull();
  });
});
