/**
 * Process lab mechanics (src/processes/apply.ts, mixing.ts, state.ts):
 *   - calcification pulse + full re-equilibration releases ψ·extent (Frankignoulle et al. 1994), with ψ from the
 *     engine, converging linearly as the extent → 0; the nonlinearity for large extents is quantified;
 *   - closed-system application, limits and errors; Ca/SO4 excess bookkeeping through the engine;
 *   - mixing is linear by mass and conserves deficit × mass between waters of the same TA, T and S (synthesis B6
 *     rule 1); between waters of different TA, T or S it creates disequilibrium by itself (review CHEM-5);
 *   - the ledger's carbon account closes exactly.
 */
import { describe, expect, it } from 'vitest';
import { atmosphericPCO2, DEFAULT_OPTIONS, getConstants, stateFromTADIC } from '../src/engine';
import {
  applyProcess,
  chemistry,
  createLedger,
  engineNutrients,
  equilibrate,
  equilibriumDIC,
  ledgerApplyProcess,
  ledgerEquilibrate,
  ledgerMix,
  ledgerScale,
  ledgerSummary,
  ledgerUndo,
  makeWaterState,
  maxExtent,
  mixMany,
  mixWaters,
  potentialUptake,
  scaleWater,
  stateProblems,
  type WaterState,
} from '../src/processes';

const opts = DEFAULT_OPTIONS;
const atm = { xCO2: 420, pressureAtm: 1 };

function atEquilibrium(w: WaterState): WaterState {
  return { ...w, dic: equilibriumDIC(w, atm, opts) };
}

const seawater = atEquilibrium(
  makeWaterState({ temperature: 25, salinity: 35, alkalinity: 2300, dic: 2000, phosphate: 0.5, silicate: 5, oxygen: 210, nitrate: 5 }),
);

describe('ψ: CO2 released per CaCO3 after re-equilibration', () => {
  const psi = chemistry(seawater, opts).buffers.psi;

  it('converges to the engine ψ for small extents (error ∝ extent)', () => {
    const relErr = (x: number) => {
      const calcified = applyProcess(seawater, 'caco3_precipitation', x, opts);
      const released = -equilibrate(calcified, atm, opts).uptake;
      return released / x / psi - 1;
    };
    const e01 = relErr(0.1);
    const e1 = relErr(1);
    const e10 = relErr(10);
    expect(Math.abs(e01)).toBeLessThan(1e-4);
    // first-order convergence: ten times the extent, about ten times the error
    expect(e10 / e1).toBeGreaterThan(8);
    expect(e10 / e1).toBeLessThan(12);
    expect(e1 / e01).toBeGreaterThan(8);
    expect(e1 / e01).toBeLessThan(12);
  });

  it('quantifies the nonlinearity for large extents (finite ψ exceeds the instantaneous ψ)', () => {
    const rows = [10, 50, 100, 250, 500].map((x) => {
      const released = -equilibrate(applyProcess(seawater, 'caco3_precipitation', x, opts), atm, opts).uptake;
      return { x, finitePsi: released / x, relativeDeviation: released / x / psi - 1 };
    });
    // documented here so the numbers are visible in the test output when run verbosely
    console.info('ψ (instantaneous) =', psi.toFixed(5), rows);
    for (let i = 1; i < rows.length; i++) expect(rows[i].finitePsi).toBeGreaterThan(rows[i - 1].finitePsi);
    expect(rows[0].relativeDeviation).toBeLessThan(0.01);
    expect(psi).toBeGreaterThan(0.55);
    expect(psi).toBeLessThan(0.75);
  });

  it('reproduces the synthesis B4 finite-step value for Pernet et al. (2025) App. A water (seacarb: 0.714 finite, 0.708 instantaneous)', () => {
    // 15 °C, S 35, TA 2300, DIC 2080; pCO2 held at its initial value; 100 µmol/kg step
    const w = makeWaterState({ temperature: 15, salinity: 35, alkalinity: 2300, dic: 2080 });
    const s0 = chemistry(w, opts);
    expect(s0.pCO2).toBeCloseTo(397, 0);
    expect(s0.buffers.psi).toBeCloseTo(0.708, 3);
    const air = { xCO2: s0.pCO2 / atmosphericPCO2(1, 15, 35, 1), pressureAtm: 1 };
    const released = -equilibrate(applyProcess(w, 'caco3_precipitation', 100, opts), air, opts).uptake;
    expect(released / 100).toBeCloseTo(0.714, 3);
  });

  it('dissolution takes up ψ·extent (symmetry for small extents)', () => {
    const x = 0.1;
    const uptake = equilibrate(applyProcess(seawater, 'caco3_dissolution', x, opts), atm, opts).uptake;
    expect(uptake / x / psi - 1).toBeLessThan(1e-4);
  });

  it('closed-system pCO2 rise is much smaller than ψ (Zeebe 2012 p.146 point)', () => {
    const x = 10;
    const before = chemistry(seawater, opts);
    const after = chemistry(applyProcess(seawater, 'caco3_precipitation', x, opts), opts);
    const dCO2 = after.CO2 - before.CO2;
    expect(dCO2 / x).toBeGreaterThan(0);
    expect(dCO2 / x).toBeLessThan(0.1);
  });
});

describe('applying processes', () => {
  it('adds extent × vector and throws with the largest possible extent when a reactant runs out', () => {
    const w = applyProcess(seawater, 'photosynthesis_nitrate', 10, opts);
    expect(w.dic).toBeCloseTo(seawater.dic - 10, 10);
    expect(w.nitrate).toBeCloseTo(5 - (10 * 16) / 106, 10);
    expect(w.alkalinity).toBeCloseTo(2300 + (10 * 17) / 106, 10);
    const lim = maxExtent(seawater, 'photosynthesis_nitrate', opts);
    // phosphate 0.5 → 53 mol C; nitrate 5 → 33.125 mol C
    expect(lim.forward).toBeCloseTo((5 * 106) / 16, 10);
    expect(lim.forwardLimitedBy).toBe('nitrate');
    expect(() => applyProcess(seawater, 'photosynthesis_nitrate', 40, opts)).toThrow(/largest possible extent/);
    // exactly the limit is allowed
    expect(applyProcess(seawater, 'photosynthesis_nitrate', lim.forward, opts).nitrate).toBeCloseTo(0, 9);
  });

  it('reverse extents run the reverse reaction', () => {
    const w = applyProcess(seawater, 'caco3_precipitation', -5, opts);
    expect(w.alkalinity).toBeCloseTo(2310, 10);
    expect(w.calciumExcess).toBeCloseTo(5, 10);
  });

  it('calcium and sulfate excesses reach the engine as total Ca and SO4 (Ω changes accordingly)', () => {
    const w = applyProcess(seawater, 'caco3_precipitation', 100, opts);
    const n = engineNutrients(w, opts);
    const derived = getConstants({ temperature: 25, salinity: 35 }, opts).totals;
    expect(n.totalCalcium).toBeCloseTo(derived.calcium * 1e6 - 100, 8);
    const s = chemistry(w, opts);
    const ref = stateFromTADIC(w.alkalinity, w.dic, { temperature: 25, salinity: 35 }, n, opts);
    expect(s.saturationAragonite).toBeCloseTo(ref.saturationAragonite, 12);
    // with zero excesses the engine defaults are used unchanged
    expect(engineNutrients(seawater, opts).totalCalcium).toBeUndefined();
    const sr = applyProcess(seawater, 'sulfate_reduction', 50, opts);
    expect(engineNutrients(sr, opts).totalSulfate).toBeCloseTo(derived.sulfate * 1e6 - 50 * (4 / 8), 6);
  });

  it('flags impossible states', () => {
    expect(stateProblems({ ...seawater, nitrate: -1 }, opts).length).toBe(1);
    expect(stateProblems({ ...seawater, calciumExcess: -20000 }, opts).length).toBe(1);
    expect(stateProblems(seawater, opts)).toEqual([]);
  });
});

describe('mixing', () => {
  const river = makeWaterState({ temperature: 15, salinity: 0.2, alkalinity: 900, dic: 950, nitrate: 40, silicate: 120, oxygen: 280, calciumExcess: 300 });

  it('is linear by mass in every conserved quantity', () => {
    const m = mixWaters(seawater, river, 0.3);
    expect(m.salinity).toBeCloseTo(0.3 * 35 + 0.7 * 0.2, 12);
    expect(m.alkalinity).toBeCloseTo(0.3 * 2300 + 0.7 * 900, 10);
    expect(m.calciumExcess).toBeCloseTo(0.7 * 300, 10);
    const many = mixMany([
      { state: seawater, mass: 3 },
      { state: river, mass: 7 },
    ]);
    expect(many.dic).toBeCloseTo(m.dic, 10);
    expect(many.temperature).toBeCloseTo(m.temperature, 10);
  });

  it('total calcium mixes linearly through the excess (salinity-derived Ca is ∝ S)', () => {
    const m = mixWaters(seawater, river, 0.4);
    const ca = (w: WaterState) => {
      const n = engineNutrients(w, opts);
      return n.totalCalcium ?? getConstants({ temperature: w.temperature, salinity: w.salinity }, opts).totals.calcium * 1e6;
    };
    expect(ca(m)).toBeCloseTo(0.4 * ca(seawater) + 0.6 * ca(river), 8);
  });

  it('evaporation/dilution scales every concentration', () => {
    const e = scaleWater(seawater, 1.1);
    expect(e.salinity).toBeCloseTo(38.5, 12);
    expect(e.dic).toBeCloseTo(seawater.dic * 1.1, 10);
  });
});

describe('ledger', () => {
  it('books carbon pools and closes exactly; committed totals survive mixing (synthesis B6 rule 1)', () => {
    let L = createLedger(seawater, atm, opts);
    L = ledgerApplyProcess(L, 'dic_removal', 100);
    const deficit = ledgerSummary(L).potentialAir;
    expect(deficit).toBeCloseTo(100, 8);
    // mix with untreated equilibrated water of the same TA, T and S: deficit × mass is conserved exactly
    L = ledgerMix(L, seawater, 0.25);
    expect(ledgerSummary(L).massFactor).toBeCloseTo(4, 12);
    expect(ledgerSummary(L).potentialAir).toBeCloseTo(100, 6);
    expect(L.steps[L.steps.length - 1].potentialUptake).toBeCloseTo(25, 6);
    L = ledgerEquilibrate(L, 0.5);
    expect(ledgerSummary(L).realizedAir).toBeCloseTo(50, 6);
    L = ledgerEquilibrate(L);
    const s = ledgerSummary(L);
    expect(s.realizedAir).toBeCloseTo(100, 6);
    expect(s.potentialAir).toBeCloseTo(0, 6);
    expect(s.cumulative.captured).toBeCloseTo(100, 10);
    expect(Math.abs(s.carbonClosure)).toBeLessThan(1e-8);
  });

  it('calcification then equilibration: released CO2, CaCO3 stock and closure', () => {
    let L = createLedger(seawater, atm, opts);
    L = ledgerApplyProcess(L, 'caco3_precipitation', 50);
    L = ledgerApplyProcess(L, 'photosynthesis_ammonium', 10, { C: 1, N: 0, P: 0, zC: 0 });
    L = ledgerScale(L, 1.02);
    L = ledgerEquilibrate(L);
    const s = ledgerSummary(L);
    expect(s.cumulative.caco3).toBeCloseTo(50, 10);
    expect(s.cumulative.organic).toBeCloseTo(10, 10);
    expect(s.realizedAir).toBeLessThan(0); // net release: ψ·50 > 10 taken up by production
    expect(Math.abs(s.carbonClosure)).toBeLessThan(1e-8);
    expect(ledgerUndo(L).steps.length).toBe(L.steps.length - 1);
  });

  it('mixing two air-equilibrated waters of different TA and S commits an uptake by itself (review CHEM-5)', () => {
    // seacarb defaults, 425 ppm, 20 °C: S 30 / TA 2100 and S 0 / TA 500, 50:50. Independent PyCO2SYS (review CHEM-5):
    // +35.4 ± 0.3 per kg of mixture depending on the constants at S 2; the engine gives +35.97 (+71.93 per kg initial)
    const air425 = { xCO2: 425, pressureAtm: 1 };
    const eqAt = (w: WaterState) => ({ ...w, dic: equilibriumDIC(w, air425, opts) });
    const sea = eqAt(makeWaterState({ temperature: 20, salinity: 30, alkalinity: 2100, dic: 1900 }));
    const river = eqAt(makeWaterState({ temperature: 20, salinity: 0, alkalinity: 500, dic: 500 }));
    let L = createLedger(sea, air425, opts);
    expect(Math.abs(ledgerSummary(L).committedAir)).toBeLessThan(1e-9);
    L = ledgerMix(L, river, 0.5);
    const s = ledgerSummary(L);
    expect(s.massFactor).toBe(2);
    expect(s.realizedAir).toBe(0);
    expect(s.committedAir).toBeCloseTo(71.93, 1);
    expect(L.steps[1].potentialUptake).toBeCloseTo(35.97, 1); // per kg of mixture
    expect(Math.abs(s.carbonClosure)).toBeLessThan(1e-9);
  });

  it('same TA, T and S, different DIC: the committed change is exactly the imported deficit × mass (B6 rule 1)', () => {
    let L = createLedger(seawater, atm, opts);
    const em = { ...seawater, dic: seawater.dic - 137.5 };
    const before = ledgerSummary(L).committedAir;
    L = ledgerMix(L, em, 0.3);
    const added = 1 / 0.3 - 1; // kg of end-member per kg of initial water
    const imported = (equilibriumDIC(em, atm, opts) - em.dic) * added;
    expect(ledgerSummary(L).committedAir - before).toBeCloseTo(imported, 8);
    expect(imported).toBeCloseTo(137.5 * added, 6);
  });

  it('air–sea "process" books into the air account', () => {
    let L = createLedger(seawater, atm, opts);
    L = ledgerApplyProcess(L, 'airsea_co2', -20);
    expect(ledgerSummary(L).realizedAir).toBeCloseTo(-20, 12);
    expect(potentialUptake(ledgerSummary(L).state, atm, opts)).toBeCloseTo(20, 6);
  });
});
