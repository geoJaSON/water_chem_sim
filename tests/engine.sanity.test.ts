/**
 * Physical sanity checks and internal-consistency checks of the carbonate-system engine, complementing the
 * PyCO2SYS comparison (tests/engine.pyco2sys.test.ts):
 *   - ψ, Revelle factor, temperature sensitivity of pCO2 in their known ranges;
 *   - round trips across every input pair, for several constant sets, scales, pressures and nutrient loads;
 *   - analytic buffer factors against finite differences of the solver itself;
 *   - fast paths against the full solver; errors on impossible inputs; validity warnings; density check values;
 *   - timing of the hot-loop functions.
 */
import { describe, expect, it } from 'vitest';
import {
  atmosphericPCO2,
  DEFAULT_OPTIONS,
  dicAtPCO2,
  fromTADIC,
  getConstants,
  isocapnicSlope,
  ORR2018_UNCERTAINTIES,
  propagateUncertainty,
  seawaterDensity,
  solve,
  stateFromTADIC,
  validityWarnings,
  type CarbonateState,
  type Conditions,
  type EngineOptions,
  type Nutrients,
  type ParamType,
  type SystemInput,
} from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';

const SEAWATER: Conditions = { temperature: 25, salinity: 35, pressure: 0 };
const NONE: Nutrients = {};

function relErr(a: number, b: number): number {
  return Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);
}

interface Case {
  name: string;
  options: EngineOptions;
  conditions: Conditions;
  nutrients: Nutrients;
  TA: number;
  DIC: number;
}

const CASES: Case[] = [
  { name: 'default open ocean', options: DEFAULT_OPTIONS, conditions: SEAWATER, nutrients: NONE, TA: 2300, DIC: 2000 },
  {
    name: 'estuarine, NBS scale, deep, all nutrients',
    options: { k1k2: 'millero2010', kso4: 'dickson1990', kf: 'perez_fraga1987', totalBoron: 'lee2010', pHScale: 'nbs' },
    conditions: { temperature: 10, salinity: 15, pressure: 1000 },
    nutrients: { totalPhosphate: 2, totalSilicate: 30, totalAmmonia: 10, totalSulfide: 5 },
    TA: 1800,
    DIC: 1750,
  },
  {
    name: 'brackish, free scale, WMW14',
    options: { k1k2: 'waters2014', kso4: 'waters_millero2013', kf: 'dickson_riley1979', totalBoron: 'kulinski2018', pHScale: 'free' },
    conditions: { temperature: 2, salinity: 5, pressure: 0 },
    nutrients: { totalSilicate: 80 },
    TA: 900,
    DIC: 880,
  },
  {
    name: 'Cai & Wang, seawater scale, 4000 dbar',
    options: { k1k2: 'cai_wang1998', kso4: 'khoo1977', kf: 'perez_fraga1987', totalBoron: 'uppstrom1974', pHScale: 'seawater' },
    conditions: { temperature: 30, salinity: 25, pressure: 4000 },
    nutrients: { totalPhosphate: 1, totalAmmonia: 3 },
    TA: 2100,
    DIC: 1900,
  },
  {
    name: 'freshwater',
    options: CONSTANT_PRESETS.find((p) => p.id === 'freshwater')!.options,
    conditions: { temperature: 15, salinity: 0, pressure: 0 },
    nutrients: NONE,
    TA: 1500,
    DIC: 1550,
  },
  {
    name: 'sea-ice brine (Papadimitriou 2018)',
    options: { ...DEFAULT_OPTIONS, k1k2: 'papadimitriou2018' },
    conditions: { temperature: -1.5, salinity: 60, pressure: 0 },
    nutrients: NONE,
    TA: 3900,
    DIC: 3500,
  },
];

const PAIRS: [ParamType, ParamType][] = [
  ['alkalinity', 'dic'],
  ['alkalinity', 'pH'],
  ['alkalinity', 'pCO2'],
  ['alkalinity', 'fCO2'],
  ['dic', 'pH'],
  ['dic', 'pCO2'],
  ['dic', 'fCO2'],
  ['pH', 'pCO2'],
  ['pH', 'fCO2'],
];

function valueOf(s: CarbonateState, t: ParamType): number {
  switch (t) {
    case 'alkalinity':
      return s.alkalinity;
    case 'dic':
      return s.dic;
    case 'pH':
      return s.pH;
    case 'pCO2':
      return s.pCO2;
    case 'fCO2':
      return s.fCO2;
  }
}

function input(c: Case, t1: ParamType, v1: number, t2: ParamType, v2: number): SystemInput {
  return { ...c.conditions, ...c.nutrients, par1: { type: t1, value: v1 }, par2: { type: t2, value: v2 } };
}

describe('round trips across every input pair', () => {
  for (const c of CASES) {
    it(`${c.name}: every pair recovers the TA–DIC state`, () => {
      const s0 = stateFromTADIC(c.TA, c.DIC, c.conditions, c.nutrients, c.options);
      for (const [t1, t2] of PAIRS) {
        // both orders
        for (const [a, b] of [
          [t1, t2],
          [t2, t1],
        ] as const) {
          const s = solve(input(c, a, valueOf(s0, a), b, valueOf(s0, b)), c.options).input;
          expect(relErr(s.alkalinity, c.TA), `${a}+${b} TA`).toBeLessThan(1e-10);
          expect(relErr(s.dic, c.DIC), `${a}+${b} DIC`).toBeLessThan(1e-10);
          expect(Math.abs(s.pH - s0.pH), `${a}+${b} pH`).toBeLessThan(1e-11);
          expect(relErr(s.pCO2, s0.pCO2), `${a}+${b} pCO2`).toBeLessThan(1e-10);
          expect(relErr(s.CO3, s0.CO3), `${a}+${b} CO3`).toBeLessThan(1e-10);
        }
      }
    });
  }

  it('the same water gives the same total-scale pH and pCO2 whichever pH scale is chosen', () => {
    for (const c of CASES.filter((x) => x.options.k1k2 !== 'millero1979_freshwater')) {
      const ref = stateFromTADIC(c.TA, c.DIC, c.conditions, c.nutrients, { ...c.options, pHScale: 'total' });
      for (const scale of ['seawater', 'free', 'nbs'] as const) {
        const s = stateFromTADIC(c.TA, c.DIC, c.conditions, c.nutrients, { ...c.options, pHScale: scale });
        expect(Math.abs(s.pHTotal - ref.pHTotal), `${c.name} ${scale}`).toBeLessThan(1e-12);
        expect(Math.abs(s.pHFree - ref.pHFree), `${c.name} ${scale}`).toBeLessThan(1e-12);
        expect(relErr(s.pCO2, ref.pCO2), `${c.name} ${scale}`).toBeLessThan(1e-12);
        expect(relErr(s.buffers.psi, ref.buffers.psi), `${c.name} ${scale}`).toBeLessThan(1e-10);
      }
    }
  });
});

describe('randomized stress test (seeded)', () => {
  /** mulberry32 PRNG: deterministic, so failures are reproducible */
  function prng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const K1K2 = [
    'roy1993', 'goyet_poisson1989', 'hansson_dm87', 'mehrbach_dm87', 'hansson_mehrbach_dm87', 'millero1979_freshwater',
    'cai_wang1998', 'lueker2000', 'mojica_prieto_millero2002', 'millero2002', 'millero2006', 'millero2010',
    'waters2014', 'sulpis2020', 'schockman_byrne2021', 'papadimitriou2018',
  ] as const;
  const SCALES = ['total', 'seawater', 'free', 'nbs'] as const;

  it('2000 random waters: every pair converges and round-trips (TA, DIC to 1e-9; pH to 1e-10)', () => {
    const rnd = prng(20261202);
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
    let checked = 0;
    for (let i = 0; i < 2000; i++) {
      const k1k2 = pick(K1K2);
      const options: EngineOptions = {
        k1k2,
        kso4: pick(['dickson1990', 'khoo1977', 'waters_millero2013'] as const),
        kf: pick(['dickson_riley1979', 'perez_fraga1987'] as const),
        totalBoron: pick(['uppstrom1974', 'lee2010', 'kulinski2018'] as const),
        pHScale: pick(SCALES),
      };
      const fresh = k1k2 === 'millero1979_freshwater';
      const conditions: Conditions = {
        temperature: -1.5 + 41.5 * rnd(),
        salinity: fresh ? 0 : 0.5 + 44.5 * rnd(),
        pressure: rnd() < 0.5 ? 0 : 6000 * rnd(),
      };
      const nutrients: Nutrients = {
        totalPhosphate: 5 * rnd(),
        totalSilicate: 150 * rnd(),
        totalAmmonia: rnd() < 0.5 ? 0 : 50 * rnd(),
        totalSulfide: rnd() < 0.5 ? 0 : 100 * rnd(),
      };
      const TA = 200 + 4800 * rnd();
      const DIC = TA * (0.5 + 0.7 * rnd());
      const c: Case = { name: `#${i}`, options, conditions, nutrients, TA, DIC };
      const s0 = stateFromTADIC(TA, DIC, conditions, nutrients, options);
      expect(Number.isFinite(s0.pH), c.name).toBe(true);
      for (const [a, b] of PAIRS) {
        if (a === 'alkalinity' && b === 'dic') continue;
        const s = solve(input(c, a, valueOf(s0, a), b, valueOf(s0, b)), options).input;
        const ctx = `${c.name} ${k1k2}/${options.pHScale} ${a}+${b} T=${conditions.temperature} S=${conditions.salinity} P=${conditions.pressure} TA=${TA} DIC=${DIC}`;
        expect(relErr(s.alkalinity, TA), ctx).toBeLessThan(1e-9);
        expect(relErr(s.dic, DIC), ctx).toBeLessThan(1e-9);
        expect(Math.abs(s.pH - s0.pH), ctx).toBeLessThan(1e-10);
        checked++;
      }
    }
    expect(checked).toBe(2000 * 8);
  });
});

describe('mass and charge bookkeeping', () => {
  for (const c of CASES) {
    it(`${c.name}: alkalinity parts sum to TA and species sum to DIC`, () => {
      const s = stateFromTADIC(c.TA, c.DIC, c.conditions, c.nutrients, c.options);
      const p = s.alkalinityParts;
      const sum =
        p.carbonate + p.borate + p.hydroxide + p.phosphate + p.silicate + p.ammonia + p.sulfide -
        p.hydrogenFree - p.bisulfate - p.hydrogenFluoride;
      expect(relErr(sum, c.TA)).toBeLessThan(1e-12);
      expect(relErr(s.CO2 + s.HCO3 + s.CO3, c.DIC)).toBeLessThan(1e-13);
      expect(relErr(p.carbonate, s.HCO3 + 2 * s.CO3)).toBeLessThan(1e-14);
      expect(relErr(s.fCO2 / s.pCO2, s.constants.fugacityFactor)).toBeLessThan(1e-14);
      expect(relErr(s.pCO2 / s.xCO2, s.constants.vpFactor)).toBeLessThan(1e-14);
      expect(relErr(s.CO2, s.constants.K0 * s.fCO2)).toBeLessThan(1e-12);
    });
  }
});

describe('buffer factors', () => {
  it('ψ is ~0.6 in warm, well-buffered seawater (Frankignoulle et al. 1994)', () => {
    const s = stateFromTADIC(2300, 2000, SEAWATER, NONE, DEFAULT_OPTIONS);
    expect(s.pCO2).toBeGreaterThan(300);
    expect(s.pCO2).toBeLessThan(450);
    expect(s.buffers.psi).toBeGreaterThan(0.55);
    expect(s.buffers.psi).toBeLessThan(0.7);
  });

  it('ψ lies in 0.6–0.9 over typical seawater and rises with pCO2 and with cooling', () => {
    const warm = stateFromTADIC(2300, 2000, SEAWATER, NONE, DEFAULT_OPTIONS).buffers.psi;
    const cold = stateFromTADIC(2300, 2000, { temperature: 5, salinity: 35 }, NONE, DEFAULT_OPTIONS).buffers.psi;
    const highCO2 = stateFromTADIC(2300, 2150, SEAWATER, NONE, DEFAULT_OPTIONS).buffers.psi;
    for (const v of [warm, cold, highCO2]) {
      expect(v).toBeGreaterThan(0.55);
      expect(v).toBeLessThan(0.92);
    }
    expect(cold).toBeGreaterThan(warm);
    expect(highCO2).toBeGreaterThan(warm);
  });

  it('ψ approaches 1 in poorly buffered (low-alkalinity, high-DIC) water', () => {
    const s = stateFromTADIC(1000, 990, { temperature: 20, salinity: 10 }, NONE, {
      ...DEFAULT_OPTIONS,
      k1k2: 'millero2010',
    });
    expect(s.buffers.psi).toBeGreaterThan(0.9);
    expect(s.buffers.psi).toBeLessThan(1);
  });

  it('Revelle factor is ~8–15 in surface seawater', () => {
    for (const [T, DIC] of [
      [25, 1950],
      [25, 2050],
      [5, 2100],
      [15, 2000],
    ]) {
      const R = stateFromTADIC(2300, DIC, { temperature: T, salinity: 35 }, NONE, DEFAULT_OPTIONS).buffers.revelleFactor;
      expect(R).toBeGreaterThan(8);
      expect(R).toBeLessThan(15);
    }
  });

  it('signs follow Egleston et al. (2010): γ_DIC, β_DIC, ω_Alk > 0; γ_Alk, β_Alk, ω_DIC < 0', () => {
    const b = stateFromTADIC(2300, 2000, SEAWATER, NONE, DEFAULT_OPTIONS).buffers;
    expect(b.gammaDIC).toBeGreaterThan(0);
    expect(b.betaDIC).toBeGreaterThan(0);
    expect(b.omegaAlk).toBeGreaterThan(0);
    expect(b.gammaAlk).toBeLessThan(0);
    expect(b.betaAlk).toBeLessThan(0);
    expect(b.omegaDIC).toBeLessThan(0);
    expect(b.isocapnicQuotient).toBeGreaterThan(1);
    expect(b.psi).toBeCloseTo(2 / b.isocapnicQuotient - 1, 14);
    expect(b.dDICdTA_isocapnic).toBeCloseTo(1 / b.isocapnicQuotient, 14);
  });

  for (const c of CASES) {
    it(`${c.name}: analytic buffers equal finite differences of the solver`, () => {
      const at = (TA: number, DIC: number) => stateFromTADIC(TA, DIC, c.conditions, c.nutrients, c.options);
      const s = at(c.TA, c.DIC);
      const d = 1e-3; // µmol/kg
      const pD = at(c.TA, c.DIC + d);
      const mD = at(c.TA, c.DIC - d);
      const pA = at(c.TA + d, c.DIC);
      const mA = at(c.TA - d, c.DIC);
      const dln = (p: CarbonateState, m: CarbonateState, f: (x: CarbonateState) => number) =>
        (Math.log(f(p)) - Math.log(f(m))) / (2 * d);
      const lnH = (x: CarbonateState) => Math.pow(10, -x.pH);
      const b = s.buffers;
      expect(relErr(b.gammaDIC, 1 / dln(pD, mD, (x) => x.CO2)), 'gammaDIC').toBeLessThan(1e-6);
      expect(relErr(b.betaDIC, 1 / dln(pD, mD, lnH)), 'betaDIC').toBeLessThan(1e-6);
      expect(relErr(b.omegaDIC, 1 / dln(pD, mD, (x) => x.CO3)), 'omegaDIC').toBeLessThan(1e-6);
      expect(relErr(b.gammaAlk, 1 / dln(pA, mA, (x) => x.CO2)), 'gammaAlk').toBeLessThan(1e-6);
      expect(relErr(b.betaAlk, 1 / dln(pA, mA, lnH)), 'betaAlk').toBeLessThan(1e-6);
      expect(relErr(b.omegaAlk, 1 / dln(pA, mA, (x) => x.CO3)), 'omegaAlk').toBeLessThan(1e-6);
      const revelle = (Math.log(pD.pCO2) - Math.log(mD.pCO2)) / (Math.log(c.DIC + d) - Math.log(c.DIC - d));
      expect(relErr(b.revelleFactor, revelle), 'Revelle').toBeLessThan(1e-6);
      // isocapnic: DIC(TA) at the water's own pCO2, by the independent dicAtPCO2 path
      const dDICdTA =
        (dicAtPCO2(c.TA + d, s.pCO2, c.conditions, c.nutrients, c.options) -
          dicAtPCO2(c.TA - d, s.pCO2, c.conditions, c.nutrients, c.options)) /
        (2 * d);
      expect(relErr(b.dDICdTA_isocapnic, dDICdTA), 'dDIC/dTA isocapnic').toBeLessThan(1e-6);
      expect(relErr(isocapnicSlope(c.TA, c.DIC, c.conditions, c.nutrients, c.options), b.dDICdTA_isocapnic)).toBeLessThan(
        1e-13,
      );
    });
  }
});

describe('temperature and pressure behaviour', () => {
  it('isochemical d ln pCO2 / dT ≈ 0.042 °C⁻¹ (Takahashi et al. 1993) and pH falls on warming', () => {
    const r = solve(
      {
        temperature: 19.5,
        salinity: 35,
        par1: { type: 'alkalinity', value: 2300 },
        par2: { type: 'dic', value: 2000 },
        output: { temperature: 20.5, salinity: 35 },
      },
      DEFAULT_OPTIONS,
    );
    const slope = Math.log(r.output!.pCO2 / r.input.pCO2);
    expect(slope).toBeGreaterThan(0.038);
    expect(slope).toBeLessThan(0.047);
    expect(r.output!.pH).toBeLessThan(r.input.pH);
    expect(r.output!.alkalinity).toBe(r.input.alkalinity);
    expect(r.output!.dic).toBe(r.input.dic);
    expect(r.output!.totals).toEqual(r.input.totals);
  });

  it('pressure raises K1, K2 and Ksp and lowers pH and Ω at constant TA and DIC', () => {
    const r = solve(
      {
        temperature: 2,
        salinity: 34.7,
        pressure: 0,
        par1: { type: 'alkalinity', value: 2350 },
        par2: { type: 'dic', value: 2250 },
        output: { temperature: 2, salinity: 34.7, pressure: 4000 },
      },
      DEFAULT_OPTIONS,
    );
    const a = r.input;
    const b = r.output!;
    expect(b.constants.K1).toBeGreaterThan(a.constants.K1);
    expect(b.constants.K2).toBeGreaterThan(a.constants.K2);
    expect(b.constants.KspCalcite).toBeGreaterThan(a.constants.KspCalcite);
    expect(b.constants.K0).toBe(a.constants.K0); // K0 is not pressure-corrected (PyCO2SYS default)
    expect(b.pH).toBeLessThan(a.pH);
    expect(b.saturationCalcite).toBeLessThan(a.saturationCalcite);
    expect(b.saturationAragonite).toBeLessThan(b.saturationCalcite);
  });

  it('Ω(calcite)/Ω(aragonite) ≈ 1.5 in surface seawater', () => {
    const s = stateFromTADIC(2300, 2000, SEAWATER, NONE, DEFAULT_OPTIONS);
    expect(s.saturationCalcite / s.saturationAragonite).toBeGreaterThan(1.4);
    expect(s.saturationCalcite / s.saturationAragonite).toBeLessThan(1.6);
    expect(s.saturationAragonite).toBeGreaterThan(2.5);
    expect(s.saturationAragonite).toBeLessThan(4.5);
  });
});

describe('fast paths agree with the full solver', () => {
  for (const c of CASES) {
    it(`${c.name}`, () => {
      const s = stateFromTADIC(c.TA, c.DIC, c.conditions, c.nutrients, c.options);
      const f = fromTADIC(c.TA, c.DIC, c.conditions, c.nutrients, c.options);
      expect(f.pH).toBe(s.pH);
      expect(relErr(f.H, Math.pow(10, -s.pH))).toBeLessThan(1e-15);
      for (const k of ['pCO2', 'fCO2', 'CO2', 'HCO3', 'CO3', 'saturationCalcite', 'saturationAragonite'] as const) {
        expect(relErr(f[k], s[k]), k).toBeLessThan(1e-13);
      }
      expect(relErr(dicAtPCO2(c.TA, s.pCO2, c.conditions, c.nutrients, c.options), c.DIC)).toBeLessThan(1e-10);
    });
  }

  it('dicAtPCO2 at atmospheric pCO2 gives the equilibrated DIC', () => {
    const pAir = atmosphericPCO2(420, 25, 35);
    const dic = dicAtPCO2(2300, pAir, SEAWATER, NONE, DEFAULT_OPTIONS);
    const s = stateFromTADIC(2300, dic, SEAWATER, NONE, DEFAULT_OPTIONS);
    expect(relErr(s.pCO2, pAir)).toBeLessThan(1e-10);
    expect(dic).toBeGreaterThan(1900);
    expect(dic).toBeLessThan(2100);
  });
});

describe('impossible or invalid inputs throw clear errors', () => {
  const base = { temperature: 25, salinity: 35 };
  const run = (t1: ParamType, v1: number, t2: ParamType, v2: number, extra: Partial<SystemInput> = {}) => () =>
    solve({ ...base, ...extra, par1: { type: t1, value: v1 }, par2: { type: t2, value: v2 } }, DEFAULT_OPTIONS);

  it('pCO2 too high for the DIC (CO2* ≥ DIC)', () => {
    expect(run('dic', 20, 'pCO2', 2e6)).toThrow(/No physical solution/);
  });
  it('pH too high for the alkalinity (negative DIC)', () => {
    expect(run('alkalinity', 100, 'pH', 11)).toThrow(/negative DIC/);
  });
  it('zero pCO2 with DIC', () => {
    expect(run('dic', 2000, 'pCO2', 0)).toThrow(/No physical solution/);
  });
  it('negative or non-finite values', () => {
    expect(run('alkalinity', 2300, 'dic', -1)).toThrow(/negative/);
    expect(run('alkalinity', 2300, 'pCO2', -5)).toThrow(/negative/);
    expect(run('alkalinity', Number.NaN, 'dic', 2000)).toThrow(/finite/);
    expect(run('alkalinity', 2300, 'pH', 25)).toThrow(/outside the supported range/);
    expect(run('alkalinity', 2300, 'dic', 2000, { salinity: -1 })).toThrow(/salinity/);
    expect(run('alkalinity', 2300, 'dic', 2000, { pressure: -10 })).toThrow(/pressure/);
    expect(run('alkalinity', 2300, 'dic', 2000, { totalPhosphate: -1 })).toThrow(/totalPhosphate/);
    expect(() => fromTADIC(2300, -5, SEAWATER, NONE, DEFAULT_OPTIONS)).toThrow(/negative/);
    expect(() => fromTADIC(2300, 2000, { temperature: Number.NaN, salinity: 35 }, NONE, DEFAULT_OPTIONS)).toThrow(
      /temperature/,
    );
  });
  it('invalid pairs and options', () => {
    expect(run('dic', 2000, 'dic', 2100)).toThrow(/must differ/);
    expect(run('pCO2', 400, 'fCO2', 399)).toThrow(/not an independent pair/);
    expect(() =>
      solve(
        { ...base, par1: { type: 'alkalinity', value: 2300 }, par2: { type: 'dic', value: 2000 } },
        { ...DEFAULT_OPTIONS, k1k2: 'geosecs' as never },
      ),
    ).toThrow(/Unknown K1K2 option/);
    expect(() =>
      solve(
        {
          ...base,
          par1: { type: 'alkalinity', value: 2300 },
          par2: { type: 'dic', value: 2000 },
          output: { temperature: 10, salinity: 30 },
        },
        DEFAULT_OPTIONS,
      ),
    ).toThrow(/Output salinity/);
  });
  it('extreme but physical TA–DIC inputs still solve (strongly acidic and strongly alkaline water)', () => {
    const acid = solve({ ...base, par1: { type: 'alkalinity', value: -500 }, par2: { type: 'dic', value: 2000 } }, DEFAULT_OPTIONS).input;
    expect(acid.pH).toBeLessThan(4);
    expect(relErr(acid.alkalinityParts.carbonate - acid.alkalinityParts.hydrogenFree - acid.alkalinityParts.bisulfate -
      acid.alkalinityParts.hydrogenFluoride + acid.alkalinityParts.borate + acid.alkalinityParts.hydroxide, -500)).toBeLessThan(1e-9);
    const alk = solve({ ...base, par1: { type: 'alkalinity', value: 6000 }, par2: { type: 'dic', value: 1000 } }, DEFAULT_OPTIONS).input;
    expect(alk.pH).toBeGreaterThan(9.5);
    const zeroDIC = solve({ ...base, par1: { type: 'alkalinity', value: 100 }, par2: { type: 'dic', value: 0 } }, DEFAULT_OPTIONS).input;
    expect(zeroDIC.CO3).toBe(0);
    const zeroPCO2 = solve({ ...base, par1: { type: 'alkalinity', value: 100 }, par2: { type: 'pCO2', value: 0 } }, DEFAULT_OPTIONS).input;
    expect(zeroPCO2.dic).toBe(0);
  });
});

describe('freshwater option (Millero 1979)', () => {
  const fw = CONSTANT_PRESETS.find((p) => p.id === 'freshwater')!.options;
  it('all pH scales coincide, Ω = 0 without calcium, nutrients are ignored with a warning', () => {
    const s = stateFromTADIC(1500, 1550, { temperature: 15, salinity: 0 }, { totalPhosphate: 3 }, fw);
    expect(s.pHTotal).toBe(s.pHFree);
    expect(s.pHSeawater).toBe(s.pHNBS);
    expect(Math.abs(s.pHTotal - s.pHNBS)).toBeLessThan(1e-14);
    expect(s.saturationCalcite).toBe(0);
    expect(s.alkalinityParts.phosphate).toBe(0);
    expect(s.warnings.join(' ')).toMatch(/ignored/);
    // with a calcium override Ω is defined
    const withCa = stateFromTADIC(1500, 1550, { temperature: 15, salinity: 0 }, { totalCalcium: 1000 }, fw);
    expect(withCa.saturationCalcite).toBeGreaterThan(0);
  });
  it('warns that S must be 0 and evaluates at S = 0', () => {
    expect(validityWarnings({ temperature: 15, salinity: 5 }, fw).join(' ')).toMatch(/requires S = 0/);
    const a = getConstants({ temperature: 15, salinity: 5 }, fw);
    const b = getConstants({ temperature: 15, salinity: 0 }, fw);
    expect(a).toEqual(b);
  });
});

describe('validity warnings', () => {
  it('none inside the published ranges of the default set', () => {
    expect(validityWarnings({ temperature: 25, salinity: 35 }, DEFAULT_OPTIONS)).toEqual([]);
  });
  it('flags Lueker et al. (2000) at low salinity and Mucci (1983) below 5 °C', () => {
    // the fixed Lueker set (the default seacarb_auto switches to Waters et al. 2014 there and is in range)
    const fixed = CONSTANT_PRESETS.find((p) => p.id === 'lueker_pf_fixed')!.options;
    const w = validityWarnings({ temperature: 2, salinity: 10 }, fixed).join('\n');
    expect(w).toMatch(/Lueker et al\. \(2000\)/);
    expect(w).toMatch(/Mucci \(1983\)/);
    const auto = validityWarnings({ temperature: 2, salinity: 10 }, DEFAULT_OPTIONS).join('\n');
    expect(auto).not.toMatch(/Lueker et al\. \(2000\) K1, K2 \(/);
    expect(auto).toMatch(/Mucci \(1983\)/);
  });
  it('Millero (2010) covers estuarine salinity; Schockman & Byrne (2021) does not cover 10 °C', () => {
    const m10 = validityWarnings({ temperature: 10, salinity: 5 }, { ...DEFAULT_OPTIONS, k1k2: 'millero2010' });
    expect(m10.join(' ')).not.toMatch(/Millero \(2010\)/);
    const sb21 = validityWarnings({ temperature: 10, salinity: 35 }, { ...DEFAULT_OPTIONS, k1k2: 'schockman_byrne2021' });
    expect(sb21.join(' ')).toMatch(/Schockman & Byrne/);
  });
  it('warnings are attached to solved states', () => {
    const s = stateFromTADIC(2000, 1900, { temperature: 20, salinity: 10 }, NONE, DEFAULT_OPTIONS);
    expect(s.warnings.length).toBeGreaterThan(0);
  });
});

describe('atmosphere and density', () => {
  it('atmosphericPCO2 = xCO2 · (P − pH2O), consistent with the engine vapour-pressure factor', () => {
    const p = atmosphericPCO2(420, 25, 35);
    expect(p).toBeGreaterThan(405);
    expect(p).toBeLessThan(409);
    expect(relErr(p / 420, getConstants(SEAWATER, DEFAULT_OPTIONS).vpFactor)).toBeLessThan(1e-15);
    expect(atmosphericPCO2(420, 25, 35, 0.95)).toBeLessThan(p);
  });

  it('EOS-80 check values (UNESCO 1983, IPTS-68 temperatures converted to ITS-90)', () => {
    const t90 = (t68: number) => t68 / 1.00024;
    expect(seawaterDensity(t90(5), 0)).toBeCloseTo(999.96675, 5);
    expect(seawaterDensity(t90(5), 35)).toBeCloseTo(1027.67547, 5);
    expect(seawaterDensity(t90(25), 35)).toBeCloseTo(1023.34306, 5);
  });
});

describe('uncertainty propagation (Orr et al. 2018)', () => {
  const inp: SystemInput = {
    temperature: 25,
    salinity: 35,
    par1: { type: 'alkalinity', value: 2300 },
    par2: { type: 'dic', value: 2000 },
  };

  it('combines components in quadrature and passes input uncertainties through', () => {
    const u = propagateUncertainty(inp, DEFAULT_OPTIONS, { par1: 2, par2: 2, ...ORR2018_UNCERTAINTIES });
    for (const r of Object.values(u)) {
      const q = Math.sqrt(Object.values(r.components).reduce((a, c) => a + c * c, 0));
      expect(relErr(r.total, q)).toBeLessThan(1e-14);
    }
    expect(relErr(u.alkalinity.total, 2)).toBeLessThan(1e-9);
    expect(relErr(u.dic.total, 2)).toBeLessThan(1e-9);
    expect(u.pH.components.pK0).toBe(0); // pH from TA and DIC does not involve K0
    expect(u.dic.components.pKspAragonite).toBe(0);
    // Orr et al. (2018): with these standard uncertainties u(pH) is of order 0.01 and u(Ωar) of order 0.1–0.2
    expect(u.pH.total).toBeGreaterThan(0.005);
    expect(u.pH.total).toBeLessThan(0.03);
    expect(u.saturationAragonite.total).toBeGreaterThan(0.05);
    expect(u.saturationAragonite.total).toBeLessThan(0.4);
  });

  it('reports output-condition uncertainties with the _out suffix', () => {
    const u = propagateUncertainty({ ...inp, output: { temperature: 10, salinity: 35, pressure: 1000 } }, DEFAULT_OPTIONS, {
      par1: 2,
      par2: 2,
      temperature: 0.01,
    });
    expect(u.pH_out.value).toBeGreaterThan(u.pH.value);
    expect(u.pH_out.total).toBeGreaterThan(0);
    expect(Object.keys(u.pH_out.components).sort()).toEqual(['par1', 'par2', 'temperature']);
  });
});

describe('timing of hot-loop functions', () => {
  it('fromTADIC, dicAtPCO2 and isocapnicSlope are fast enough for box models and isoline grids', () => {
    const N = 100_000;
    const time = (f: (i: number) => number): number => {
      let acc = 0;
      for (let i = 0; i < 2000; i++) acc += f(i); // warm-up
      const t0 = performance.now();
      for (let i = 0; i < N; i++) acc += f(i);
      const dt = performance.now() - t0;
      expect(Number.isFinite(acc)).toBe(true);
      return (dt * 1000) / N; // µs per call
    };
    const nut: Nutrients = { totalPhosphate: 1, totalSilicate: 10 };
    const fast = time((i) => fromTADIC(2300, 1900 + (i % 200), SEAWATER, nut, DEFAULT_OPTIONS).pH);
    const fastMiss = time(
      (i) => fromTADIC(2300, 2000, { temperature: 10 + (i % 1000) * 0.01, salinity: 35 }, nut, DEFAULT_OPTIONS).pH,
    );
    const dic = time((i) => dicAtPCO2(2200 + (i % 200), 410, SEAWATER, nut, DEFAULT_OPTIONS));
    const slope = time((i) => isocapnicSlope(2300, 1900 + (i % 200), SEAWATER, nut, DEFAULT_OPTIONS));
    console.log(
      `[timing] fromTADIC ${fast.toFixed(2)} µs/call (cached constants), ${fastMiss.toFixed(2)} µs/call ` +
        `(new T every call); dicAtPCO2 ${dic.toFixed(2)} µs/call; isocapnicSlope ${slope.toFixed(2)} µs/call`,
    );
    // generous bounds (shared CI machines); typical values are ~0.3–2 µs per call
    expect(fast).toBeLessThan(20);
    expect(dic).toBeLessThan(20);
    expect(slope).toBeLessThan(20);
    expect(fastMiss).toBeLessThan(100);
  });
});
