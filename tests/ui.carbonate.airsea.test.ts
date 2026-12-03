/**
 * Carbonate system tab, air–sea comparison (src/ui/modules/carbonate/airSea.ts). The air comes from processes.airCO2At,
 * the function the Process lab (airCO2, equilibriumDIC) and the box model (Time & exchange) use, so at any barometric
 * pressure the tabs agree exactly on the equilibrium of the same water, and the equilibrium DIC matches PyCO2SYS
 * 1.8.3.4 with pressure_atmosphere (opt_pressured_kCO2 = 0). At 1 atm the results are the same as before the shared
 * helper (moist-air pCO2 straight into dicAtPCO2). Node environment, no DOM (plus a react-dom/server render).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  atmosphericPCO2,
  DEFAULT_OPTIONS,
  dicAtPCO2,
  solve,
  type CarbonateState,
  type EngineOptions,
  type K1K2Option,
  type KFOption,
  type KSO4Option,
  type Nutrients,
  type TotalBoronOption,
} from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { runBox } from '../src/models/box';
import { airCO2, airCO2At, airSeaCO2Flux, equilibriumDIC, makeWaterState, potentialUptake } from '../src/processes';
import { AIR_SEA_NOTE, airReferenceIsolines, computeAirSea, type AirSea, type AirSeaResult } from '../src/ui/modules/carbonate/airSea';
import { sampleExportRows } from '../src/ui/modules/carbonate/exportRows';
import { DEFAULT_FORM, parseSample } from '../src/ui/modules/carbonate/model';
import { Results } from '../src/ui/modules/carbonate/Results';
import { SettingsProvider } from '../src/ui/settings';

const opts = DEFAULT_OPTIONS;
const XCO2 = 425;

/** The Process lab's default starting water (Shinnecock Bay control mean, as the water form holds it), no nutrients. */
const LAB_WATER = { temperature: 25.30466667, salinity: 28.8, alkalinity: 2098.222222 };

/**
 * PyCO2SYS 1.8.3.4, pyco2.sys(par1 = TA (type 1), par2 = xCO2 425 ppm (type 9), pressure 0, pressure_atmosphere P,
 * opt_k_carbonic 10, opt_k_bisulfate 1, opt_k_fluoride 2, opt_total_borate 1, opt_pH_scale 1): DEFAULT_OPTIONS at
 * these conditions (Lueker 2000, Dickson 1990, Perez & Fraga 1987, Uppström 1974, total scale). Equilibrium DIC,
 * µmol/kg, and the air's pCO2 and fCO2, µatm.
 */
const PYCO2SYS_LAB: Record<string, { dic: number; pCO2: number; fCO2: number }> = {
  '0.95': { dic: 1860.744437842452, pCO2: 390.438159238459, fCO2: 389.259378819987 },
  '1': { dic: 1870.050028282642, pCO2: 411.688159238459, fCO2: 410.379908803013 },
  '1.05': { dic: 1878.744762652612, pCO2: 432.938159238459, fCO2: 431.493707158004 },
  '2': { dic: 1979.861975060131, pCO2: 836.688159238459, fCO2: 831.379002615211 },
};
/** Same for the Carbonate tab's default sample (TA 2300, 25 °C, S 35, no nutrients). */
const PYCO2SYS_DEFAULT_SAMPLE: Record<string, number> = {
  '0.95': 1996.731813433586,
  '1': 2007.704101892698,
  '1.05': 2017.978472984616,
  '2': 2138.680164070146,
};

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

function stateOf(ta: number, dic: number, temperature: number, salinity: number, nutrients: Nutrients = {}, o: EngineOptions = opts): CarbonateState {
  return solve({ par1: { type: 'alkalinity', value: ta }, par2: { type: 'dic', value: dic }, temperature, salinity, pressure: 0, ...nutrients }, o).input;
}

function airOf(r: AirSeaResult): AirSea {
  if (r.kind !== 'surface') throw new Error('expected a surface sample');
  if (!r.result.ok) throw new Error(r.result.error);
  return r.result.value;
}

/** The comparison as the tab computed it before the shared helper: the moist-air pCO2 straight into dicAtPCO2. */
function previousMethod(s: CarbonateState, nutrients: Nutrients, o: EngineOptions, xCO2: number, pressureAtm: number) {
  const pCO2Air = atmosphericPCO2(xCO2, s.conditions.temperature, s.conditions.salinity, pressureAtm);
  const dicEquilibrium = dicAtPCO2(s.alkalinity, pCO2Air, s.conditions, nutrients, o);
  return { pCO2Air, deltaPCO2: s.pCO2 - pCO2Air, dicEquilibrium, equilibrationUptake: dicEquilibrium - s.dic };
}

describe('Carbonate tab and Process lab agree at any barometric pressure (review C1)', () => {
  it('the reported case: water the Process lab equilibrates at 2 atm shows no uptake (was +0.527 µmol/kg)', () => {
    const parsed = parseSample(DEFAULT_FORM);
    const atm = { xCO2: XCO2, pressureAtm: 2 };
    const water = makeWaterState({ temperature: 25, salinity: 35, alkalinity: 2300, dic: 2000 });
    const dicLab = equilibriumDIC(water, atm, opts);
    expect(rel(dicLab, PYCO2SYS_DEFAULT_SAMPLE['2'])).toBeLessThan(1e-10);
    const s = stateOf(2300, dicLab, 25, 35, parsed.nutrients);
    const a = airOf(computeAirSea(s, parsed.nutrients, opts, atm));
    expect(a.dicEquilibrium).toBe(dicLab);
    expect(a.equilibrationUptake).toBe(0);
    expect(Math.abs(a.deltaPCO2)).toBeLessThan(1e-9);
    // before: the air's moist pCO2 (836.97 µatm) was used as the equilibrium pCO2
    const before = previousMethod(s, parsed.nutrients, opts, XCO2, 2);
    expect(before.equilibrationUptake).toBeCloseTo(0.5267, 4);
    expect(before.deltaPCO2).toBeCloseTo(-2.67, 2);
  });

  for (const P of ['0.95', '1', '1.05', '2']) {
    it(`Process lab default water at ${P} atm: same equilibrium as the lab (0 difference) and as PyCO2SYS`, () => {
      const atm = { xCO2: XCO2, pressureAtm: Number(P) };
      const water = makeWaterState({ ...LAB_WATER, dic: 2010 });
      const dicLab = equilibriumDIC(water, atm, opts);
      const labAir = airCO2(atm, water, opts);
      const eqWater = { ...water, dic: dicLab };
      expect(potentialUptake(eqWater, atm, opts)).toBe(0);

      const s = stateOf(LAB_WATER.alkalinity, dicLab, LAB_WATER.temperature, LAB_WATER.salinity);
      const a = airOf(computeAirSea(s, {}, opts, atm));
      expect(a.dicEquilibrium).toBe(dicLab);
      expect(a.equilibrationUptake).toBe(0);
      expect(a.pCO2Equilibrium).toBe(labAir.pCO2Equilibrium);
      expect(a.fCO2Air).toBe(labAir.fCO2Air);
      expect(a.pCO2Air).toBe(labAir.pCO2Air);
      expect(Math.abs(a.deltaPCO2)).toBeLessThan(1e-9);
      // the water's fCO2 equals the air's: ΔfCO2 = fugacity factor (1 atm) × ΔpCO2 ≈ 0
      expect(Math.abs(airSeaCO2Flux(eqWater, atm, 1, opts).flux)).toBeLessThan(1e-9);

      const ref = PYCO2SYS_LAB[P];
      expect(rel(a.dicEquilibrium, ref.dic)).toBeLessThan(1e-10);
      expect(rel(a.pCO2Air, ref.pCO2)).toBeLessThan(1e-10);
      expect(rel(a.fCO2Air, ref.fCO2)).toBeLessThan(1e-10);
      if (P === '2') expect(a.dicEquilibrium).toBeCloseTo(1979.86198, 5);
      // the water's pCO2 at equilibrium is the air's fCO2 / fugacity factor at 1 atm; equal to the air's pCO2 at 1 atm only
      expect(a.pCO2Equilibrium).toBeCloseTo(a.fCO2Air / s.constants.fugacityFactor, 10);
      if (P === '1') expect(rel(a.pCO2Equilibrium, a.pCO2Air)).toBeLessThanOrEqual(2.3e-16);
      else expect(Math.abs(a.pCO2Equilibrium - a.pCO2Air)).toBeGreaterThan(0.01);
    });
  }

  it('the default carbonate sample matches PyCO2SYS at 0.95, 1, 1.05 and 2 atm', () => {
    const parsed = parseSample(DEFAULT_FORM);
    const s = solve(parsed.input!, opts).input;
    for (const P of Object.keys(PYCO2SYS_DEFAULT_SAMPLE)) {
      const a = airOf(computeAirSea(s, parsed.nutrients, opts, { xCO2: XCO2, pressureAtm: Number(P) }));
      expect(rel(a.dicEquilibrium, PYCO2SYS_DEFAULT_SAMPLE[P]), P).toBeLessThan(1e-10);
    }
  });

  it('the box model (Time & exchange) uses the same air: fCO2 and equilibrium at 2 atm, no flux for lab-equilibrated water', () => {
    const atm = { xCO2: XCO2, pressureAtm: 2 };
    const water = makeWaterState({ ...LAB_WATER, dic: 2010 });
    const eqWater = { ...water, dic: equilibriumDIC(water, atm, opts) };
    const r = runBox({
      options: opts,
      initial: eqWater,
      depth: 2,
      residenceTime: Infinity,
      atmosphere: atm,
      wind: 7,
      gasTransfer: { method: 'wanninkhof2014' },
      oxygenExchange: false,
      duration: 1,
      outputStep: 0.5,
    });
    const air = airCO2At(atm, { temperature: LAB_WATER.temperature, salinity: LAB_WATER.salinity, pressure: 0 }, opts);
    for (const f of r.environment.fCO2Air) expect(f).toBe(air.fCO2Air);
    for (const flux of r.run.co2Flux) expect(Math.abs(flux)).toBeLessThan(1e-9);
    for (const u of r.run.potentialUptake) expect(Math.abs(u)).toBeLessThan(1e-9);
  });

  it('matches the PyCO2SYS barometric-pressure fixture on every row (0.7–1.3 atm, random constants)', () => {
    const f = JSON.parse(readFileSync(resolve(__dirname, '../validation/fixtures/pyco2sys_extra_atmosphere.json'), 'utf8')) as {
      columns: string[];
      rows: (string | number)[][];
    };
    const c = (name: string) => {
      const i = f.columns.indexOf(name);
      if (i < 0) throw new Error(`missing column ${name}`);
      return i;
    };
    let notOne = 0;
    let worstDic = 0;
    for (const row of f.rows) {
      const o: EngineOptions = {
        k1k2: row[c('k1k2')] as K1K2Option,
        kso4: row[c('kso4')] as KSO4Option,
        kf: row[c('kf')] as KFOption,
        totalBoron: row[c('boron')] as TotalBoronOption,
        pHScale: 'total',
      };
      const T = row[c('temperature')] as number;
      const S = row[c('salinity')] as number;
      const P = row[c('pressure_atmosphere')] as number;
      const TA = row[c('alkalinity')] as number;
      if (P !== 1) notOne++;
      const s = stateOf(TA, 0.9 * TA, T, S, {}, o);
      const a = airOf(computeAirSea(s, {}, o, { xCO2: row[c('xCO2')] as number, pressureAtm: P }));
      expect(rel(a.pCO2Air, row[c('pCO2')] as number)).toBeLessThan(1e-10);
      expect(rel(a.fCO2Air, row[c('fCO2')] as number)).toBeLessThan(1e-10);
      worstDic = Math.max(worstDic, rel(a.dicEquilibrium, row[c('dic')] as number));
    }
    expect(notOne).toBeGreaterThan(150);
    // before the shared helper the worst row was 1.2e-4 (0.26 µmol/kg)
    expect(worstDic).toBeLessThan(1e-9);
  });
});

describe('results at 1 atm are unchanged', () => {
  // At 1 atm the equilibrium pCO2 is (pCO2Air · f) / f, mathematically pCO2Air. In floating point it can differ from
  // pCO2Air in the last bit (about 0.4% of random inputs, ≤ 2.2e-16 relative), so the grid allows last-bit differences;
  // the default sample below is checked bit for bit.
  it('equal to the previous method (to the last bit) over samples, constants and air xCO2', () => {
    let n = 0;
    for (const preset of CONSTANT_PRESETS.slice(0, 4)) {
      for (const [T, S, TA, DIC] of [
        [25, 35, 2300, 2000],
        [2, 33, 2250, 2150],
        [28, 20, 1900, 1800],
        [15, 5, 900, 880],
        [30, 38, 2400, 2050],
      ]) {
        const nutrients: Nutrients = { totalPhosphate: 0.5, totalSilicate: 4, totalAmmonia: 0, totalSulfide: 0 };
        const s = stateOf(TA, DIC, T, S, nutrients, preset.options);
        for (const xCO2 of [280, 425, 1000]) {
          const a = airOf(computeAirSea(s, nutrients, preset.options, { xCO2, pressureAtm: 1 }));
          const b = previousMethod(s, nutrients, preset.options, xCO2, 1);
          expect(a.pCO2Air).toBe(b.pCO2Air);
          expect(rel(a.pCO2Equilibrium, b.pCO2Air)).toBeLessThanOrEqual(2.3e-16);
          expect(Math.abs(a.deltaPCO2 - b.deltaPCO2)).toBeLessThan(1e-12);
          expect(rel(a.dicEquilibrium, b.dicEquilibrium)).toBeLessThan(1e-13);
          expect(Math.abs(a.equilibrationUptake - b.equilibrationUptake)).toBeLessThan(1e-9);
          n++;
        }
      }
    }
    expect(n).toBe(60);
  });

  it('the default sample at the default atmosphere (425 ppm, 1 atm): bit for bit', () => {
    const parsed = parseSample(DEFAULT_FORM);
    const s = solve(parsed.input!, opts).input;
    const a = airOf(computeAirSea(s, parsed.nutrients, opts, { xCO2: 425, pressureAtm: 1 }));
    const b = previousMethod(s, parsed.nutrients, opts, 425, 1);
    expect(a).toMatchObject(b);
    expect(a.pCO2Equilibrium).toBe(a.pCO2Air);
    expect(a.pCO2Air).toBeCloseTo(411.9715, 4);
    expect(a.dicEquilibrium).toBeCloseTo(2007.7041, 4);
  });

  it('below the surface there is no comparison', () => {
    const s = solve({ par1: { type: 'alkalinity', value: 2300 }, par2: { type: 'dic', value: 2000 }, temperature: 10, salinity: 35, pressure: 100 }, opts).input;
    expect(computeAirSea(s, {}, opts, { xCO2: 425, pressureAtm: 2 })).toEqual({ kind: 'not-surface' });
  });
});

describe('what the tab shows: diagram isoline, CSV rows and labels', () => {
  const atm = { xCO2: XCO2, pressureAtm: 2 };
  const water = makeWaterState({ ...LAB_WATER, dic: 2010 });
  const s = stateOf(LAB_WATER.alkalinity, equilibriumDIC(water, atm, opts), LAB_WATER.temperature, LAB_WATER.salinity);
  const air = computeAirSea(s, {}, opts, atm);
  const a = airOf(air);

  it('the diagram’s air isoline is the equilibrium pCO2 (834 µatm at 2 atm), not the moist-air pCO2 (837)', () => {
    expect(a.pCO2Air).toBeCloseTo(836.688, 3);
    expect(a.pCO2Equilibrium).toBeCloseTo(834.029, 3);
    expect(airReferenceIsolines(air)).toEqual([{ family: 'pCO2', level: a.pCO2Equilibrium, label: 'air equilibrium 834 µatm' }]);
    expect(airReferenceIsolines(null)).toEqual([]);
    expect(airReferenceIsolines({ kind: 'not-surface' })).toEqual([]);
  });

  it('the CSV names each air quantity, with the equilibrium pCO2 as the reference of the difference', () => {
    const parsed = parseSample(DEFAULT_FORM);
    const result = solve(parsed.input!, opts);
    const airIn = computeAirSea(result.input, parsed.nutrients, opts, atm);
    const rows = sampleExportRows({ input: parsed.input!, result, options: opts, preset: undefined, atmosphere: atm, airIn, airOut: null });
    const v = airOf(airIn);
    expect(rows.filter((r) => r[0] === 'air_sea')).toEqual([
      ['air_sea', 'pCO2_air', 'uatm', v.pCO2Air, null],
      ['air_sea', 'fCO2_air', 'uatm', v.fCO2Air, null],
      ['air_sea', 'pCO2_air_equilibrium', 'uatm', v.pCO2Equilibrium, null],
      ['air_sea', 'delta_pCO2_water_minus_air_equilibrium', 'uatm', v.deltaPCO2, null],
      ['air_sea', 'DIC_at_air_equilibrium', 'umol/kg', v.dicEquilibrium, null],
      ['air_sea', 'equilibration_uptake_positive_into_water', 'umol/kg', v.equilibrationUptake, null],
    ]);
    expect(v.deltaPCO2).toBe(result.input.pCO2 - v.pCO2Equilibrium);
  });

  it('the results table labels the rows and explains the two pCO2 values', () => {
    const parsed = parseSample(DEFAULT_FORM);
    const result = solve(parsed.input!, opts);
    const airIn = computeAirSea(result.input, parsed.nutrients, opts, atm);
    const html = renderToString(
      h(SettingsProvider, null, h(Results, { input: parsed.input!, result, options: opts, preset: undefined, atmosphere: atm, airIn, airOut: null })),
    );
    expect(html).toContain('pCO₂ of the air (moist air at the water’s temperature and salinity)');
    expect(html).toContain('fCO₂ of the air');
    expect(html).toContain('pCO₂ of water in equilibrium with the air');
    expect(html).toContain('pCO₂(water) − pCO₂ in equilibrium with the air');
    expect(html).toContain(AIR_SEA_NOTE.replace(/&/g, '&amp;'));
    expect(html).not.toMatch(/\bNaN\b|\bundefined\b/);
  });
});
