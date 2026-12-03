/**
 * Air–sea exchange (src/processes/airsea.ts): Schmidt numbers against the Wanninkhof (2014) tabulated values, every
 * gas-transfer parameterisation against its published formula, flux units (synthesis unit test E22), equilibrium
 * helpers and the shared barometric-pressure adjustment (airCO2At), the equilibration timescale against the synthesis
 * B3 values (computed there with seacarb), and O₂ solubility against the Garcia & Gordon (1992) check value and TEOS-10
 * GSW example values.
 */
import { describe, expect, it } from 'vitest';
import { atmosphericPCO2, DEFAULT_OPTIONS, dicAtPCO2, fromTADIC, getConstants } from '../src/engine';
import {
  airCO2,
  airCO2At,
  airSeaCO2Flux,
  airSeaO2Flux,
  equilibriumDIC,
  equilibrationTimescale,
  gasTransferVelocity,
  GAS_TRANSFER_METHODS,
  makeWaterState,
  oxygenSaturation,
  oxygenSolubilityGG92,
  potentialUptake,
  schmidtCO2,
  schmidtO2Seawater,
  type GasTransferMethod,
} from '../src/processes';

const opts = DEFAULT_OPTIONS;
const atm = { xCO2: 420, pressureAtm: 1 };

describe('Schmidt numbers (Wanninkhof 2014, Table 1)', () => {
  it('CO2 at 20 °C: seawater 668, freshwater 600', () => {
    expect(schmidtCO2(20, 35)).toBeCloseTo(668.3, 1);
    expect(schmidtCO2(20, 0)).toBeCloseTo(600.3, 1);
  });
  it('interpolates linearly in salinity', () => {
    for (const T of [0, 12.5, 28]) {
      expect(schmidtCO2(T, 17.5)).toBeCloseTo(0.5 * (schmidtCO2(T, 0) + schmidtCO2(T, 35)), 10);
    }
  });
  it('O2 in seawater at 20 °C: 568', () => {
    expect(schmidtO2Seawater(20)).toBeCloseTo(568.2, 1);
  });
  it('decreases with temperature over the fit range', () => {
    let prev = Infinity;
    for (let T = -2; T <= 40; T += 2) {
      const sc = schmidtCO2(T, 35);
      expect(sc).toBeLessThan(prev);
      prev = sc;
    }
  });
});

describe('gas-transfer parameterisations (published formulas)', () => {
  const U = 10;
  const cases: [GasTransferMethod, number, Record<string, number>?][] = [
    ['wanninkhof2014', 0.251 * U * U],
    ['wanninkhof1992', 0.31 * U * U],
    ['wanninkhof1992_longterm', 0.39 * U * U],
    ['nightingale2000', 0.222 * U * U + 0.333 * U],
    ['ho2006', 0.266 * U * U],
    ['raymond_cole2001', 1.91 * Math.exp(0.35 * U)],
    ['cole_caraco1998', 2.07 + 0.215 * Math.pow(U, 1.7)],
    ['borges2004', 1 + 1.719 * Math.sqrt(50) / Math.sqrt(4) + 2.58 * U, { currentSpeed: 50, depth: 4 }],
    ['fixed', 7.5, { k600: 7.5 }],
  ];
  for (const [method, kRef, extra] of cases) {
    it(method, () => {
      const T = 18;
      const S = 30;
      const g = gasTransferVelocity(U, T, S, { method, ...extra });
      const info = GAS_TRANSFER_METHODS[method];
      expect(g.kRef).toBeCloseTo(kRef, 10);
      const n = info.defaultExponent;
      expect(g.kCmPerHour).toBeCloseTo(kRef * Math.pow(schmidtCO2(T, S) / info.referenceSc, -n), 10);
      expect(g.kMPerDay).toBeCloseTo(g.kCmPerHour * 0.24, 12);
    });
  }
  it('Cole & Caraco default exponent is 0.67 (their normalisation); others 0.5', () => {
    expect(GAS_TRANSFER_METHODS.cole_caraco1998.defaultExponent).toBe(0.67);
    expect(GAS_TRANSFER_METHODS.wanninkhof2014.defaultExponent).toBe(0.5);
  });
  it('k equals the reference value at the reference Schmidt number', () => {
    // find T where Sc(S=35) = 660 by bisection, then k must equal 0.251 U²
    let lo = 15;
    let hi = 25;
    for (let i = 0; i < 80; i++) {
      const mid = 0.5 * (lo + hi);
      if (schmidtCO2(mid, 35) > 660) lo = mid;
      else hi = mid;
    }
    const g = gasTransferVelocity(7, 0.5 * (lo + hi), 35, { method: 'wanninkhof2014' });
    expect(g.kCmPerHour).toBeCloseTo(0.251 * 49, 9);
  });
  it('rejects invalid inputs', () => {
    expect(() => gasTransferVelocity(-1, 20, 35, { method: 'wanninkhof2014' })).toThrow();
    expect(() => gasTransferVelocity(5, 20, 35, { method: 'borges2004' })).toThrow();
    expect(() => gasTransferVelocity(5, 20, 35, { method: 'fixed' })).toThrow();
  });
});

describe('air–sea CO2 flux', () => {
  const water = makeWaterState({ temperature: 22, salinity: 30, alkalinity: 2100, dic: 1950, phosphate: 1, silicate: 10 });

  it('flux unit conversion: synthesis B1 unit test E22 (k 10 cm/h, K0 0.03, ΔfCO2 100 µatm, ρ 1025 → 7.38)', () => {
    // F [mmol m-2 d-1] = k [m d-1] · ρ [kg m-3] · K0 [mol kg-1 atm-1] · ΔfCO2 [µatm] · 1e-3
    expect(10 * 0.24 * 1025 * 0.03 * 100 * 1e-3).toBeCloseTo(7.38, 10);
    const f = airSeaCO2Flux(water, atm, 2.4, opts);
    expect(f.flux).toBeCloseTo(2.4 * f.density * f.K0 * (f.fCO2Air - f.fCO2Water) * 1e-3, 10);
  });

  it('uses [CO2*] = K0·fCO2 consistently with the engine', () => {
    const f = airSeaCO2Flux(water, atm, 1, opts);
    expect(f.co2Water).toBeCloseTo(f.K0 * f.fCO2Water, 9);
    const fast = fromTADIC(2100, 1950, { temperature: 22, salinity: 30 }, { totalPhosphate: 1, totalSilicate: 10 }, opts);
    expect(f.pCO2Water).toBeCloseTo(fast.pCO2, 10);
  });

  it('sign convention: undersaturated water takes up CO2 (positive flux)', () => {
    const low = { ...water, dic: 1850 };
    const high = { ...water, dic: 2050 };
    expect(airSeaCO2Flux(low, atm, 1, opts).flux).toBeGreaterThan(0);
    expect(airSeaCO2Flux(high, atm, 1, opts).flux).toBeLessThan(0);
    expect(potentialUptake(low, atm, opts)).toBeGreaterThan(0);
  });

  it('water at equilibriumDIC has zero flux and fCO2 equal to the air', () => {
    for (const P of [1, 0.97, 1.03]) {
      const a = { xCO2: 415, pressureAtm: P };
      const eq = { ...water, dic: equilibriumDIC(water, a, opts) };
      const f = airSeaCO2Flux(eq, a, 5, opts);
      expect(f.fCO2Water).toBeCloseTo(f.fCO2Air, 7);
      expect(Math.abs(f.flux)).toBeLessThan(1e-7);
      expect(potentialUptake(eq, a, opts)).toBeCloseTo(0, 7);
    }
  });

  it('air fCO2: pCO2 = xCO2 (P − pH2O), fugacity factor scales as f(1 atm)^P (Weiss 1974)', () => {
    const f1 = getConstants({ temperature: 22, salinity: 30 }, opts).fugacityFactor;
    const a1 = airCO2({ xCO2: 400, pressureAtm: 1 }, water, opts);
    expect(a1.pCO2Equilibrium).toBeCloseTo(a1.pCO2Air, 10);
    expect(a1.fCO2Air).toBeCloseTo(a1.pCO2Air * f1, 10);
    const a2 = airCO2({ xCO2: 400, pressureAtm: 1.02 }, water, opts);
    expect(a2.fCO2Air / a2.pCO2Air).toBeCloseTo(Math.pow(f1, 1.02), 12);
    expect(a2.pCO2Air).toBeGreaterThan(a1.pCO2Air);
  });
});

describe('airCO2At: the one barometric-pressure adjustment (airCO2, box model, Carbonate system tab)', () => {
  const water = makeWaterState({ temperature: 22, salinity: 30, alkalinity: 2100, dic: 1950 });
  const cond = { temperature: 22, salinity: 30 };

  it('is what airCO2 returns for a water, bit for bit, at any pressure', () => {
    for (const P of [0.05, 0.7, 0.95, 1, 1.05, 2, 10]) {
      const a = { xCO2: 425, pressureAtm: P };
      expect(airCO2At(a, { ...cond, pressure: 0 }, opts)).toEqual(airCO2(a, water, opts));
    }
  });

  it('pCO2Equilibrium = pCO2Air · f(1 atm)^(P − 1), fCO2Air = pCO2Air · f(1 atm)^P; equal at 1 atm', () => {
    const f1 = getConstants(cond, opts).fugacityFactor;
    const a2 = airCO2At({ xCO2: 425, pressureAtm: 2 }, cond, opts);
    expect(a2.pCO2Air).toBe(atmosphericPCO2(425, 22, 30, 2));
    expect(a2.fCO2Air / a2.pCO2Air).toBeCloseTo(f1 * f1, 14);
    expect(a2.pCO2Equilibrium / a2.pCO2Air).toBeCloseTo(f1, 14);
    expect(a2.pCO2Equilibrium).toBeLessThan(a2.pCO2Air);
    const a1 = airCO2At({ xCO2: 425, pressureAtm: 1 }, cond, opts);
    expect(Math.abs(a1.pCO2Equilibrium / a1.pCO2Air - 1)).toBeLessThanOrEqual(2.3e-16); // equal up to the last bit
    expect(airCO2At({ xCO2: 425, pressureAtm: 0.95 }, cond, opts).pCO2Equilibrium).toBeGreaterThan(
      airCO2At({ xCO2: 425, pressureAtm: 0.95 }, cond, opts).pCO2Air,
    );
  });

  it('constants passed by the caller give the same numbers; hydrostatic pressure does not enter', () => {
    const a = { xCO2: 425, pressureAtm: 1.7 };
    const ref = airCO2At(a, cond, opts);
    expect(airCO2At(a, cond, opts, getConstants(cond, opts))).toEqual(ref);
    expect(airCO2At(a, { ...cond, pressure: 1000 }, opts)).toEqual(ref);
  });

  it('rejects an atmosphere without dry air or with negative xCO2, as airCO2 does', () => {
    expect(() => airCO2At({ xCO2: -1, pressureAtm: 1 }, cond, opts)).toThrow('Atmosphere needs xCO2 ≥ 0 ppm and pressure > 0 atm.');
    expect(() => airCO2At({ xCO2: 425, pressureAtm: 0 }, cond, opts)).toThrow('Atmosphere needs xCO2 ≥ 0 ppm and pressure > 0 atm.');
    expect(() => airCO2At({ xCO2: 425, pressureAtm: 0.01 }, { temperature: 30, salinity: 0 }, opts)).toThrow(/no dry fraction/);
  });
});

describe('equilibration timescale τ = h·DIC/(k·RF·CO2*)', () => {
  it('reproduces the synthesis B3 values (TA 2100, S 29, 25 °C, pCO2 400 µatm; seacarb, Lueker)', () => {
    // the state at pCO2 = 400 µatm, from the engine
    const dic = dicAtPCO2(2100, 400, { temperature: 25, salinity: 29 }, {}, opts);
    const w = makeWaterState({ temperature: 25, salinity: 29, alkalinity: 2100, dic });
    const eq = equilibrationTimescale(w, 2 * 0.24, 2, opts);
    // synthesis B3: RF 10.61, CO2* 11.68, B = DIC/(RF·CO2*) 15.08, τ(h = 2 m, k = 2 cm/h) = 62.8 d
    expect(eq.revelleFactor).toBeCloseTo(10.61, 1);
    expect(eq.co2).toBeCloseTo(11.68, 1);
    expect(eq.slowdownVsInertGas).toBeCloseTo(15.08, 1);
    expect(eq.tau).toBeCloseTo(62.8, 0);
  });
  it('is infinite without gas transfer', () => {
    const w = makeWaterState({ temperature: 25, salinity: 29, alkalinity: 2100, dic: 1900 });
    expect(equilibrationTimescale(w, 0, 2, opts).tau).toBe(Infinity);
  });
});

describe('oxygen', () => {
  it('Garcia & Gordon (1992) check value: 274.610 µmol/kg at 10 °C, S 35', () => {
    expect(oxygenSolubilityGG92(10, 35)).toBeCloseTo(274.61, 3);
  });
  it('matches TEOS-10 gsw_O2sol_SP_pt example values (ITS-90 input)', () => {
    const cases: [number, number, number][] = [
      [34.7118, 28.8099, 194.68],
      [34.8915, 28.4392, 195.61],
      [35.0256, 22.7862, 214.66],
      [34.8472, 10.2262, 273.57],
      [34.7366, 6.8272, 295.16],
      [34.7324, 4.3236, 312.96],
    ];
    for (const [S, T, ref] of cases) expect(Math.abs(oxygenSaturation(T, S) - ref)).toBeLessThan(0.011);
  });
  it('scales with dry-air pressure and gives zero flux at saturation', () => {
    const c1 = oxygenSaturation(15, 30, 1);
    const c2 = oxygenSaturation(15, 30, 1.05);
    expect(c2 / c1).toBeGreaterThan(1.05);
    const w = makeWaterState({ temperature: 15, salinity: 30, alkalinity: 2100, dic: 1900, oxygen: c1 });
    expect(airSeaO2Flux(w, 1, 3)).toBeCloseTo(0, 10);
    expect(airSeaO2Flux({ ...w, oxygen: c1 - 50 }, 1, 3)).toBeGreaterThan(0);
  });
});
