/**
 * Regression tests for the defects of docs/review/engine_review.md (D1–D7, N1–N2) and unit tests of the options that
 * reproduce seacarb 3.4.3's own k1k2/kf logic ('seacarb_auto', 'millero2010_seacarb', 'waters2014_seacarb', KF
 * 'seacarb_auto'). The comparison with stock seacarb itself is in tests/engine.seacarb.test.ts (seacarb_native_*).
 */
import { describe, expect, it } from 'vitest';
import {
  atmosphericPCO2,
  CONDITION_LIMITS,
  DEFAULT_OPTIONS,
  dicAtPCO2,
  fromTADIC,
  getConstants,
  isocapnicSlope,
  K1K2_PYCO2SYS_NUMBER,
  K1K2_VALIDITY,
  propagateUncertainty,
  resolveOptions,
  solve,
  stateFromTADIC,
  validityWarnings,
  type Conditions,
  type EngineOptions,
  type K1K2Option,
  type Nutrients,
  type PHScale,
  type SystemInput,
  type UncertaintySpec,
} from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';

const preset = (id: string): EngineOptions => {
  const p = CONSTANT_PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`no preset ${id}`);
  return p.options;
};
const relErr = (a: number, b: number): number => Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);
const NONE: Nutrients = {};
const tadic = (TA: number, DIC: number, c: Conditions, o: EngineOptions, n: Nutrients = NONE) =>
  stateFromTADIC(TA, DIC, c, n, o);
const joined = (w: string[]) => w.join('\n');

// ---------------------------------------------------------------------------------------------------------------
// D1: results that depend on fH carry an fH warning
// ---------------------------------------------------------------------------------------------------------------
describe('D1: fH-dependent results are flagged', () => {
  const cw: EngineOptions = { ...preset('co2sys_default'), k1k2: 'cai_wang1998' };

  it('Cai & Wang (1998) on the total scale at S = 10 (no warning at all before the fix)', () => {
    const s = tadic(1500, 1450, { temperature: 20, salinity: 10 }, cw);
    const w = joined(s.warnings);
    expect(w).toMatch(/Cai & Wang \(1998\) K1 and K2 are published on the NBS scale/);
    // the message reports the engine's own fH and −log10 fH at these conditions
    expect(w).toContain(`fH = ${s.constants.fH.toFixed(3)} here`);
    expect(w).toContain(`= ${(-Math.log10(s.constants.fH)).toFixed(3)}`);
    expect(w).toMatch(/extrapolation/);
  });

  it('Cai & Wang at S = 0 on every scale, and the NBS scale at S = 0 with a non-freshwater option', () => {
    for (const pHScale of ['total', 'seawater', 'free', 'nbs'] as PHScale[]) {
      const s = tadic(1000, 1000, { temperature: 25, salinity: 0 }, { ...cw, pHScale });
      expect(joined(s.warnings), pHScale).toMatch(/every result depends on fH/);
    }
    const m10nbs = tadic(1000, 1000, { temperature: 25, salinity: 0 }, { ...preset('co2sys_default'), k1k2: 'millero2010', pHScale: 'nbs' });
    expect(joined(m10nbs.warnings)).toMatch(/pH values on the NBS scale rely on the apparent H\+ activity coefficient fH/);
  });

  it('no fH warning for the freshwater option (fH = 1) or for seawater-scale-native constants on the total scale', () => {
    const fw = tadic(1500, 1550, { temperature: 15, salinity: 0 }, preset('freshwater'));
    expect(fw.constants.fH).toBe(1);
    expect(joined(fw.warnings)).not.toMatch(/fH/);
    const m10 = tadic(1500, 1450, { temperature: 20, salinity: 10 }, preset('estuarine_millero2010'));
    expect(joined(m10.warnings)).not.toMatch(/fH/);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// D2: the seacarb defaults preset reproduces seacarb's T- and S-dependent defaults
// ---------------------------------------------------------------------------------------------------------------
describe('D2: seacarb defaults (k1k2 = "x", kf = "x")', () => {
  it('DEFAULT_OPTIONS equals the first preset, seacarb_default', () => {
    expect(CONSTANT_PRESETS[0].id).toBe('seacarb_default');
    expect(CONSTANT_PRESETS[0].options).toEqual(DEFAULT_OPTIONS);
    expect(DEFAULT_OPTIONS).toEqual({
      k1k2: 'seacarb_auto',
      kso4: 'dickson1990',
      kf: 'seacarb_auto',
      totalBoron: 'uppstrom1974',
      pHScale: 'total',
    });
    expect(CONSTANT_PRESETS[0].label).toBe("seacarb defaults (k1k2 = 'x', kf = 'x')");
  });

  it('the old fixed set is kept as lueker_pf_fixed; tomasetti2023_seacarb sits next to tomasetti2023', () => {
    expect(preset('lueker_pf_fixed')).toEqual({
      k1k2: 'lueker2000',
      kso4: 'dickson1990',
      kf: 'perez_fraga1987',
      totalBoron: 'uppstrom1974',
      pHScale: 'total',
    });
    const ids = CONSTANT_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.indexOf('tomasetti2023_seacarb')).toBe(ids.indexOf('tomasetti2023') + 1);
    expect(preset('tomasetti2023_seacarb')).toEqual({ ...preset('tomasetti2023'), k1k2: 'millero2010_seacarb' });
  });

  /**
   * Stock seacarb 3.4.3 carb(15, 2100e-6, 2000e-6, S, T) with default options, as printed in the review (D2 table;
   * pH 5 decimals, pCO2 2 decimals, Ω 4 decimals). The engine default must reproduce them within the rounding and
   * seacarb's general conventions (boron rounding, F/Ca atomic weights, fugacity term: ≤ 1e-5 pH, ≤ 3e-5 in pCO2,
   * 2.2e-4 in Ω). The fixed Lueker set gave pH 8.25033 and pCO2 313.06 at S 8 before the fix.
   */
  it.each([
    { S: 8, T: 12, pH: 8.27902, pCO2: 291.48, omegaAr: undefined },
    { S: 15, T: 20, pH: 7.97887, pCO2: 546.71, omegaAr: 1.5508 },
    { S: 30, T: 5, pH: 7.98557, pCO2: 432.42, omegaAr: undefined },
  ])('reproduces seacarb carb() defaults at S $S, T $T °C', ({ S, T, pH, pCO2, omegaAr }) => {
    const s = tadic(2100, 2000, { temperature: T, salinity: S }, DEFAULT_OPTIONS);
    expect(Math.abs(s.pHTotal - pH)).toBeLessThan(2e-5);
    expect(relErr(s.pCO2, pCO2)).toBeLessThan(1e-4);
    if (omegaAr !== undefined) expect(relErr(s.saturationAragonite, omegaAr)).toBeLessThan(5e-4);
    const fixed = tadic(2100, 2000, { temperature: T, salinity: S }, preset('lueker_pf_fixed'));
    if (S < 19) expect(Math.abs(fixed.pHTotal - pH)).toBeGreaterThan(5e-4); // the defect this fixes
  });

  it('the state warnings say which formulation the automatic options resolved to', () => {
    const inside = joined(tadic(2300, 2000, { temperature: 25, salinity: 35 }, DEFAULT_OPTIONS).warnings);
    expect(inside).toMatch(/k1k2 = "x"\) resolves to Lueker et al\. \(2000\) at T = 25 °C, S = 35/);
    expect(inside).toMatch(/kf = "x"\) resolves to Perez & Fraga \(1987\) at T = 25 °C, S = 35/);
    const brackish = joined(tadic(2100, 2000, { temperature: 5, salinity: 8 }, DEFAULT_OPTIONS).warnings);
    expect(brackish).toMatch(/resolves to Waters et al\. \(2014\) as seacarb evaluates it \("w14", its total-scale fit\)/);
    expect(brackish).toMatch(/because S is outside 19–43/);
    expect(brackish).toMatch(/kf = "x"\) resolves to Dickson & Riley \(1979\).*because T is outside 10–33 °C and S is outside 10–40/);
    const deep = joined(
      solve({ temperature: 5, salinity: 8, pressure: 100, par1: { type: 'alkalinity', value: 2100 }, par2: { type: 'dic', value: 2000 } }, DEFAULT_OPTIONS)
        .input.warnings,
    );
    expect(deep).toMatch(/\("w14", its seawater-scale fit\)/);
  });

  it('validity warnings check the resolved formulation (none inside the published ranges)', () => {
    expect(validityWarnings({ temperature: 25, salinity: 35 }, DEFAULT_OPTIONS)).toEqual([]);
    // S 10: seacarb uses Waters et al. (2014), which is in range, not Lueker et al. (2000)
    expect(joined(validityWarnings({ temperature: 20, salinity: 10 }, DEFAULT_OPTIONS))).not.toMatch(/Lueker/);
    expect(joined(validityWarnings({ temperature: 20, salinity: 10 }, preset('lueker_pf_fixed')))).toMatch(/Lueker/);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// D3: Revelle factor at DIC = 0
// ---------------------------------------------------------------------------------------------------------------
describe('D3: Revelle factor at DIC = 0 is its limit 1', () => {
  const c: Conditions = { temperature: 25, salinity: 35 };
  const run = (t1: 'alkalinity' | 'pH', v1: number, t2: 'dic' | 'pCO2', v2: number) =>
    solve({ ...c, par1: { type: t1, value: v1 }, par2: { type: t2, value: v2 } }, DEFAULT_OPTIONS).input;

  it('TA + DIC = 0, TA + pCO2 = 0 and pH + pCO2 = 0', () => {
    for (const s of [run('alkalinity', 2300, 'dic', 0), run('alkalinity', 2300, 'pCO2', 0), run('pH', 8, 'pCO2', 0)]) {
      expect(s.dic).toBe(0);
      expect(s.buffers.revelleFactor).toBe(1);
      expect(s.buffers.psi).toBe(-1); // Q → +∞: the correct limit, unchanged
    }
  });

  it('is continuous towards DIC → 0 and unchanged elsewhere', () => {
    expect(Math.abs(tadic(2300, 1e-6, c, DEFAULT_OPTIONS).buffers.revelleFactor - 1)).toBeLessThan(1e-8);
    const s = tadic(2300, 2000, c, DEFAULT_OPTIONS);
    expect(relErr(s.buffers.revelleFactor, (s.dic * 1e-6) / (s.buffers.gammaDIC * 1e-6))).toBeLessThan(1e-13);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// D4: fast paths validate nutrients and overrides like solve()
// ---------------------------------------------------------------------------------------------------------------
describe('D4: fast paths validate nutrient totals and salt overrides', () => {
  const c: Conditions = { temperature: 25, salinity: 35 };
  const bad: [keyof Nutrients, number][] = [
    ['totalCalcium', -100],
    ['totalCalcium', Number.NaN],
    ['totalPhosphate', -1],
    ['totalBorate', -5],
    ['totalSilicate', Number.POSITIVE_INFINITY],
    ['totalAmmonia', -1],
    ['totalSulfide', -1],
    ['totalFluoride', -1],
    ['totalSulfate', Number.NaN],
  ];
  it.each(bad)('%s = %s throws in fromTADIC, dicAtPCO2 and isocapnicSlope (as in solve)', (key, v) => {
    const n: Nutrients = { [key]: v };
    const re = new RegExp(`${key} must be a finite number`);
    expect(() => fromTADIC(2300, 2000, c, n, DEFAULT_OPTIONS)).toThrow(re);
    expect(() => dicAtPCO2(2300, 400, c, n, DEFAULT_OPTIONS)).toThrow(re);
    expect(() => isocapnicSlope(2300, 2000, c, n, DEFAULT_OPTIONS)).toThrow(re);
    expect(() => stateFromTADIC(2300, 2000, c, n, DEFAULT_OPTIONS)).toThrow(re);
  });

  it('a null override means "derive from salinity" in the fast path too (as in solve)', () => {
    const n = { totalBorate: null, totalCalcium: null } as unknown as Nutrients;
    const fast = fromTADIC(2300, 2000, c, n, DEFAULT_OPTIONS);
    const ref = fromTADIC(2300, 2000, c, NONE, DEFAULT_OPTIONS);
    expect(fast.pH).toBe(ref.pH);
    expect(fast.saturationCalcite).toBe(ref.saturationCalcite);
    expect(relErr(fast.pH, stateFromTADIC(2300, 2000, c, n, DEFAULT_OPTIONS).pH)).toBeLessThan(1e-15);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// D5: upper bounds on S and T; vapour-pressure guard in atmosphericPCO2
// ---------------------------------------------------------------------------------------------------------------
describe('D5: salinity and temperature limits', () => {
  const o = preset('co2sys_default');
  it('salinity above 100 throws (S = 500 gave KSO4 = Infinity, S = 995.5 NaN constants)', () => {
    expect(CONDITION_LIMITS.salinityMax).toBe(100);
    expect(() => getConstants({ temperature: 25, salinity: 100 }, { ...o, k1k2: 'papadimitriou2018' })).not.toThrow();
    for (const S of [100.5, 500, 995.5]) {
      expect(() => getConstants({ temperature: 25, salinity: S }, o)).toThrow(/salinity .* above the accepted maximum of 100/);
      expect(() => fromTADIC(2300, 2000, { temperature: 25, salinity: S }, NONE, o)).toThrow(/salinity/);
    }
  });

  it('temperature above 60 °C throws (T = 101 °C gave xCO2 = −563 231 ppm)', () => {
    expect(CONDITION_LIMITS.temperatureMax).toBe(60);
    const at60 = tadic(2300, 2000, { temperature: 60, salinity: 35 }, o);
    expect(at60.xCO2).toBeGreaterThan(at60.pCO2); // vpFactor in (0, 1)
    expect(at60.constants.vpFactor).toBeGreaterThan(0);
    for (const T of [60.5, 101]) {
      expect(() => tadic(2300, 2000, { temperature: T, salinity: 35 }, o)).toThrow(/temperature .* outside the accepted range/);
      expect(() => fromTADIC(2300, 2000, { temperature: T, salinity: 35 }, NONE, o)).toThrow(/temperature/);
    }
    expect(() => tadic(2300, 2000, { temperature: -50, salinity: 35 }, o)).toThrow(/temperature/);
  });

  it('atmosphericPCO2 applies the same limits and rejects pH2O ≥ P_atm', () => {
    expect(() => atmosphericPCO2(420, 101, 35)).toThrow(/temperature/); // gave −3.98 µatm
    expect(() => atmosphericPCO2(420, 25, 120)).toThrow(/salinity/);
    // pH2O ≈ 0.073 atm at 40 °C: above a 0.05 atm barometric pressure there is no dry air
    expect(() => atmosphericPCO2(420, 40, 35, 0.05)).toThrow(/water vapour pressure .* is not below the barometric pressure/);
    expect(() => atmosphericPCO2(-1, 25, 35)).toThrow(/xCO2/);
    expect(atmosphericPCO2(420, 40, 35, 0.1)).toBeGreaterThan(0);
  });

  it('getConstants never returns a non-finite constant inside the limits', () => {
    for (const k1k2 of Object.keys(K1K2_PYCO2SYS_NUMBER) as K1K2Option[]) {
      for (const [T, S] of [
        [-1.9, 0],
        [60, 0],
        [60, 100],
        [-1.9, 100],
        [25, 35],
      ]) {
        const k = getConstants({ temperature: T, salinity: S, pressure: 0 }, { ...o, k1k2 });
        for (const v of [k.K0, k.K1, k.K2, k.KW, k.KSO4, k.KF, k.KspCalcite, k.KspAragonite, k.fugacityFactor, k.vpFactor, k.fH]) {
          expect(Number.isFinite(v) && v > 0, `${k1k2} T=${T} S=${S}`).toBe(true);
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// D6: Ω in fresh and nearly fresh water; the missing constant-range warnings
// ---------------------------------------------------------------------------------------------------------------
describe('D6: Ω applicability and missing validity ranges', () => {
  const fw = preset('freshwater');

  it('freshwater with a calcium override: Ω is flagged as concentration product over an activity-based Ksp', () => {
    const s = solve(
      { temperature: 15, salinity: 0, totalCalcium: 800, par1: { type: 'alkalinity', value: 1500 }, par2: { type: 'dic', value: 1520 } },
      fw,
    ).input;
    expect(s.saturationCalcite).toBeGreaterThan(0);
    expect(joined(s.warnings)).toMatch(/activity coefficients are not applied, so Ω is overestimated/i);
  });

  it('freshwater without calcium: Ω = 0 is explained; the Mucci (1983) S = 0 extrapolation is a validity warning', () => {
    const s = tadic(1500, 1550, { temperature: 15, salinity: 0 }, fw);
    expect(s.saturationCalcite).toBe(0);
    expect(joined(s.warnings)).toMatch(/Ω = 0 because total calcium is 0/);
    expect(joined(validityWarnings({ temperature: 15, salinity: 0 }, fw))).toMatch(/S = 0 outside the published range of Mucci \(1983\)/);
  });

  it('salinity-derived calcium below S 5 is flagged unless calcium is given', () => {
    const o = preset('estuarine_waters2014');
    const s = tadic(1200, 1180, { temperature: 20, salinity: 2 }, o);
    expect(joined(s.warnings)).toMatch(/Calcium is derived from salinity .* at S = 2\. This ignores calcium carried by river water/);
    const withCa = tadic(1200, 1180, { temperature: 20, salinity: 2 }, o, { totalCalcium: 600 });
    expect(joined(withCa.warnings)).not.toMatch(/Calcium is derived from salinity/);
    expect(joined(tadic(1200, 1180, { temperature: 20, salinity: 6 }, o).warnings)).not.toMatch(/Calcium is derived/);
  });

  it('KW, water vapour pressure and the nutrient constants are range-checked', () => {
    const o = preset('estuarine_waters2014');
    expect(joined(validityWarnings({ temperature: 47, salinity: 35 }, o))).toMatch(/Millero \(1995\) KW \(T 0–45 °C, S 0–45\)/);
    expect(joined(validityWarnings({ temperature: 41, salinity: 35 }, o))).toMatch(/Weiss & Price \(1980\) water vapour pressure/);
    // nutrient systems only where present
    expect(joined(validityWarnings({ temperature: 42, salinity: 35 }, o))).not.toMatch(/Clegg & Whitfield/);
    expect(joined(validityWarnings({ temperature: 42, salinity: 35 }, o, { totalAmmonia: 5 }))).toMatch(
      /Clegg & Whitfield \(1995\) KNH4 \(T -2–40 °C, S 0–40\)/,
    );
    const nut: Nutrients = { totalPhosphate: 1, totalSilicate: 10, totalSulfide: 2 };
    const w = joined(tadic(2300, 2000, { temperature: 46, salinity: 35 }, o, nut).warnings);
    expect(w).toMatch(/Yao & Millero \(1995\) phosphoric acid/);
    expect(w).toMatch(/Yao & Millero \(1995\) silicic acid/);
    expect(w).toMatch(/Millero et al\. \(1988\) KH2S/);
    expect(validityWarnings({ temperature: 25, salinity: 35 }, o, { ...nut, totalAmmonia: 3 })).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// D7: unknown uncertainty keys
// ---------------------------------------------------------------------------------------------------------------
describe('D7: unknown uncertainty sources are rejected', () => {
  const inp: SystemInput = {
    temperature: 25,
    salinity: 35,
    par1: { type: 'alkalinity', value: 2300 },
    par2: { type: 'dic', value: 2000 },
  };
  it('a misspelt key (pk1 for pK1) throws instead of silently dropping the source', () => {
    expect(() => propagateUncertainty(inp, DEFAULT_OPTIONS, { pk1: 0.0075 } as unknown as UncertaintySpec)).toThrow(
      /Unknown uncertainty source "pk1"/,
    );
    expect(propagateUncertainty(inp, DEFAULT_OPTIONS, { pK1: 0.0075 }).pCO2.components.pK1).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// N1, N2: documented conventions
// ---------------------------------------------------------------------------------------------------------------
describe('N1, N2: vpFactor and the CO2SYS calcium constant', () => {
  it('N1: vpFactor = P_atm − pH2O at 1 atm (atm), so xCO2 = pCO2 / vpFactor', () => {
    const k = getConstants({ temperature: 25, salinity: 35 }, DEFAULT_OPTIONS);
    expect(relErr(k.vpFactor, atmosphericPCO2(1, 25, 35, 1))).toBeLessThan(1e-15);
    expect(relErr(1 - k.vpFactor, 1 - atmosphericPCO2(1, 25, 35, 1))).toBeLessThan(1e-12);
  });
  it('N2: Ca = 0.02128/40.087 · S/1.80655 (the CO2SYS number, not the IUPAC 40.078)', () => {
    for (const S of [5, 20, 35]) {
      const ca = getConstants({ temperature: 25, salinity: S }, DEFAULT_OPTIONS).totals.calcium;
      expect(relErr(ca, ((0.02128 / 40.087) * S) / 1.80655)).toBeLessThan(1e-15);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// seacarb options: resolution with seacarb's exact inequalities, fit selection, consistency with other options
// ---------------------------------------------------------------------------------------------------------------
describe('seacarb options: k1k2 "x", "m10", "w14" and kf "x"', () => {
  const auto = DEFAULT_OPTIONS;

  it('k1k2 = "x": Lueker for 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43 (inclusive), else waters2014_seacarb', () => {
    const k = (T: number, S: number) => resolveOptions({ temperature: T, salinity: S }, auto).k1k2;
    for (const [T, S] of [
      [2, 30],
      [35, 30],
      [20, 19],
      [20, 43],
      [2, 19],
      [35, 43],
    ]) {
      expect(k(T, S), `T ${T} S ${S}`).toBe('lueker2000');
    }
    for (const [T, S] of [
      [1.999, 30],
      [35.001, 30],
      [20, 18.999],
      [20, 43.001],
      [0, 0],
      [38, 10],
    ]) {
      expect(k(T, S), `T ${T} S ${S}`).toBe('waters2014_seacarb');
    }
  });

  it('kf = "x": Perez & Fraga for 10 ≤ T ≤ 33 °C and 10 ≤ S ≤ 40 (inclusive), else Dickson & Riley', () => {
    const f = (T: number, S: number) => resolveOptions({ temperature: T, salinity: S }, auto).kf;
    for (const [T, S] of [
      [10, 30],
      [33, 30],
      [20, 10],
      [20, 40],
    ]) {
      expect(f(T, S), `T ${T} S ${S}`).toBe('perez_fraga1987');
    }
    for (const [T, S] of [
      [9.999, 30],
      [33.001, 30],
      [20, 9.999],
      [20, 40.001],
    ]) {
      expect(f(T, S), `T ${T} S ${S}`).toBe('dickson_riley1979');
    }
    // other options pass through unchanged
    expect(resolveOptions({ temperature: 5, salinity: 5 }, preset('co2sys_default'))).toEqual(preset('co2sys_default'));
  });

  it('auto constants equal the resolved option exactly', () => {
    for (const [T, S, P] of [
      [25, 35, 0],
      [5, 8, 0],
      [36, 30, 2000],
      [12, 15, 0],
    ]) {
      for (const pHScale of ['total', 'seawater', 'free', 'nbs'] as PHScale[]) {
        const c = { temperature: T, salinity: S, pressure: P };
        const o = { ...auto, pHScale };
        expect(getConstants(c, o)).toEqual(getConstants(c, resolveOptions(c, o)));
      }
    }
  });

  it('m10/w14 as seacarb = the CO2SYS-style options wherever seacarb uses the seawater-scale fit (P > 0, SWS, NBS)', () => {
    const base = preset('co2sys_default');
    const pairs: [K1K2Option, K1K2Option][] = [
      ['millero2010_seacarb', 'millero2010'],
      ['waters2014_seacarb', 'waters2014'],
    ];
    for (const [native, co2sys] of pairs) {
      for (const pHScale of ['total', 'seawater', 'free', 'nbs'] as PHScale[]) {
        for (const P of [0, 0.1, 3000]) {
          if (P === 0 && (pHScale === 'total' || pHScale === 'free')) continue;
          const c = { temperature: 15, salinity: 12, pressure: P };
          const a = getConstants(c, { ...base, k1k2: native, pHScale });
          const b = getConstants(c, { ...base, k1k2: co2sys, pHScale });
          expect(a.K1, `${native} ${pHScale} ${P}`).toBe(b.K1);
          expect(a.K2, `${native} ${pHScale} ${P}`).toBe(b.K2);
        }
      }
    }
    // tomasetti2023_seacarb and tomasetti2023 coincide at P > 0
    const deep = { temperature: 20, salinity: 28, pressure: 50 };
    expect(getConstants(deep, preset('tomasetti2023_seacarb'))).toEqual(getConstants(deep, preset('tomasetti2023')));
  });

  it('at P = 0 on the total and free scales the separately published fits are used', () => {
    const T = 18;
    const S = 25;
    const TK = T + 273.15;
    const lnT = Math.log(TK);
    // pK = pK0(Millero 2006) + a1 √S + a2 S + a3 S² + (b1 √S + b2 S)/T + c1 √S ln T (coefficients as in seacarb 3.4.3)
    const pK = (pK0: number, c: number[]) =>
      pK0 + c[0] * Math.sqrt(S) + c[1] * S + c[2] * S * S + (c[3] * Math.sqrt(S) + c[4] * S) / TK + c[5] * Math.sqrt(S) * lnT;
    const pK10 = -126.34048 + 6320.813 / TK + 19.568224 * lnT;
    const pK20 = -90.18333 + 5143.692 / TK + 14.613358 * lnT;
    const fits: [K1K2Option, PHScale, number[], number[]][] = [
      ['millero2010_seacarb', 'total', [13.4051, 0.03185, -5.218e-5, -531.095, -5.7789, -2.0663], [21.5724, 0.1212, -3.714e-4, -798.292, -18.951, -3.403]],
      ['millero2010_seacarb', 'free', [5.09247, 0.05574, -9.279e-5, -189.879, -11.3108, -0.808], [11.0637, 0.1379, -3.688e-4, -366.178, -23.288, -1.81]],
      ['waters2014_seacarb', 'total', [13.568513, 0.031645, -5.3834e-5, -539.2304, -5.635, -2.0901396], [21.389248, 0.12452358, -3.7447e-4, -787.3736, -19.84233, -3.3773006]],
      ['waters2014_seacarb', 'free', [5.592953, 0.028845, -6.388e-5, -225.7489, -4.761, -0.8715109], [13.396949, 0.12193009, -3.8362e-4, -472.8633, -19.03634, -2.156327]],
    ];
    for (const [k1k2, pHScale, c1, c2] of fits) {
      const k = getConstants({ temperature: T, salinity: S, pressure: 0 }, { ...preset('co2sys_default'), k1k2, pHScale });
      expect(relErr(k.K1, Math.pow(10, -pK(pK10, c1))), `${k1k2} ${pHScale} K1`).toBeLessThan(1e-14);
      expect(relErr(k.K2, Math.pow(10, -pK(pK20, c2))), `${k1k2} ${pHScale} K2`).toBeLessThan(1e-14);
    }
    // the WMW14 total-scale K1 is also Schockman & Byrne (2021)'s K1
    const tot = { temperature: T, salinity: S, pressure: 0 };
    expect(
      relErr(
        getConstants(tot, { ...preset('co2sys_default'), k1k2: 'waters2014_seacarb' }).K1,
        getConstants(tot, { ...preset('co2sys_default'), k1k2: 'schockman_byrne2021' }).K1,
      ),
    ).toBeLessThan(1e-14);
  });

  it('metadata: no PyCO2SYS number; validity ranges; unknown options rejected', () => {
    expect(K1K2_PYCO2SYS_NUMBER.millero2010_seacarb).toBeNull();
    expect(K1K2_PYCO2SYS_NUMBER.waters2014_seacarb).toBeNull();
    expect(K1K2_PYCO2SYS_NUMBER.seacarb_auto).toBeNull();
    for (const k of ['millero2010_seacarb', 'waters2014_seacarb', 'seacarb_auto'] as K1K2Option[]) {
      expect(K1K2_VALIDITY[k]).toMatchObject({ tMin: 0, tMax: 50, sMin: 1, sMax: 50 });
    }
    const inp = { temperature: 25, salinity: 35 };
    expect(() => getConstants(inp, { ...auto, k1k2: 'toString' as K1K2Option })).toThrow(/Unknown K1K2 option/);
    expect(() => getConstants(inp, { ...auto, kf: 'x' as EngineOptions['kf'] })).toThrow(/Unknown KF option/);
  });

  it('uncertainty propagation on a switch boundary uses the formulation in use (no jump between fits)', () => {
    const inp: SystemInput = {
      temperature: 20,
      salinity: 19, // seacarb uses Lueker et al. (2000) at exactly S = 19, Waters et al. (2014) just below
      par1: { type: 'alkalinity', value: 2100 },
      par2: { type: 'dic', value: 1950 },
    };
    const spec: UncertaintySpec = { salinity: 0.01, temperature: 0.01 };
    const a = propagateUncertainty(inp, auto, spec);
    const b = propagateUncertainty(inp, { ...auto, k1k2: 'lueker2000', kf: 'perez_fraga1987' }, spec);
    for (const q of ['pH', 'pCO2', 'saturationAragonite']) {
      expect(relErr(a[q].components.salinity, b[q].components.salinity), q).toBeLessThan(1e-9);
      expect(relErr(a[q].components.temperature, b[q].components.temperature), q).toBeLessThan(1e-9);
    }
  });

  it('output conditions resolve the automatic options at the output temperature', () => {
    const r = solve(
      {
        temperature: 25,
        salinity: 30,
        par1: { type: 'alkalinity', value: 2200 },
        par2: { type: 'dic', value: 2000 },
        output: { temperature: 1, salinity: 30 },
      },
      auto,
    );
    expect(joined(r.input.warnings)).toMatch(/resolves to Lueker et al\. \(2000\) at T = 25 °C/);
    expect(joined(r.output!.warnings)).toMatch(/resolves to Waters et al\. \(2014\).*at T = 1 °C/);
    expect(r.output!.constants.K1).toBe(
      getConstants({ temperature: 1, salinity: 30 }, { ...auto, k1k2: 'waters2014_seacarb', kf: 'dickson_riley1979' }).K1,
    );
  });
});
