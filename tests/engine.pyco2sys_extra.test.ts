/**
 * Extra validation of the engine (and the process-lab air–sea helpers) against PyCO2SYS 1.8.3.4, covering what
 * tests/engine.pyco2sys.test.ts does not: fixtures validation/fixtures/pyco2sys_extra_{totals,uncertainty,atmosphere}.json
 * written by validation/pyco2sys_extra.py (deterministic).
 *
 *  1. Salt-total overrides (total sulfate, fluoride, borate, calcium; alone, together and zero) with random constant
 *     options, all nine input pairs, hydrostatic pressure and output conditions. Tolerances of docs/ARCHITECTURE.md:
 *     constants and totals relative ≤ 1e-10; pH (every scale) |Δ| ≤ 1e-8; TA, DIC, pCO2, fCO2, xCO2, species, Ω and
 *     alkalinity parts relative ≤ 1e-7; buffer factors, Q and ψ relative ≤ 1e-6. A reference of exactly 0 (e.g. Ω
 *     with zero calcium) requires exactly 0.
 *  2. Uncertainty propagation at OUTPUT conditions with the pK uncertainties applied at input and output together
 *     (PyCO2SYS "pk_*_both", the engine's convention), temperature (input only) and salinity (input and output) as
 *     sources, total borate (2 %, fractional), par1 and par2; rows without output conditions use par1, par2, T and S.
 *     PyCO2SYS takes FORWARD differences with fixed steps (1e-4 for par1, par2 and pK; 1e-3 for T, S and, in µmol/kg,
 *     TB). Two comparisons:
 *       a. 'pyco2sys-forward': the engine with PyCO2SYS's own steps must reproduce every value, total and component
 *          to relative 1e-5, plus the double-precision round-off of a forward difference, which is amplified by the
 *          small fixed step: allowance 16·ε·|y|·A·u/h per component (ε = 2.2e-16, y the output value, u the source
 *          uncertainty, h PyCO2SYS's step; e.g. 4e-11 in pH for u(TA) = 2 µmol/kg). A = 1 for pH, TA and DIC; for
 *          quantities derived from a carbonate species A = DIC/species (CO₂* for pCO₂, fCO₂, xCO₂; CO₃²⁻ for Ω),
 *          because PyCO2SYS's species carry an absolute round-off of order ε·DIC (it forms CO₂* as DIC − HCO₃⁻ −
 *          CO₃²⁻, see tests/engine.pyco2sys.test.ts). Observed: at most 1.9·ε·|y|·A·u/h beyond the 1e-5 relative
 *          part (91 comparisons need it). This isolates the chemistry.
 *       b. central differences (the engine default, ≈ exact): relative 1e-3, plus an allowance equal to the
 *          truncation error of PyCO2SYS's forward difference as the engine measures it on the same row
 *          (|engine forward − engine central|) plus the round-off allowance of (a). The allowance matters only for
 *          components that are small or nearly cancel (observed: 22 components, each < 0.9 % of its row's total
 *          uncertainty); the report counts them (withinAllowance) apart from maxAbs/maxRel/worst.
 *     Components below 1e-6 of the row total are "numerically zero" (exactly zero in exact arithmetic; PyCO2SYS
 *     returns round-off there) and pass if ours is too.
 *  3. Barometric pressure ≠ 1 atm (PyCO2SYS pressure_atmosphere, opt_pressured_kCO2 = 0): xCO2 (dry air) → pCO2 via
 *     engine atmosphericPCO2 (vapour-pressure factor P_atm − pH2O), fCO2 of the air via the process lab's airCO2
 *     (fugacity factor at P_atm), and the DIC of water in equilibrium with that air via equilibriumDIC. Closed-form
 *     quantities relative ≤ 1e-10; DIC relative ≤ 1e-7; pH |Δ| ≤ 1e-8.
 *
 * afterAll writes validation/fixtures/pyco2sys_extra_report.json (same per-quantity statistics as
 * validation/report_pyco2sys.json) for the Validation tab.
 */
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  atmosphericPCO2,
  getConstants,
  ORR2018_UNCERTAINTIES,
  propagateUncertainty,
  solve,
  type CarbonateState,
  type Constants,
  type EngineOptions,
  type K1K2Option,
  type KFOption,
  type KSO4Option,
  type ParamType,
  type PHScale,
  type SystemInput,
  type SystemResult,
  type TotalBoronOption,
  type UncertaintyResult,
  type UncertaintySpec,
} from '../src/engine';
import { airCO2, equilibriumDIC, makeWaterState } from '../src/processes';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = resolve(ROOT, 'validation/fixtures');
const REPORT = resolve(FIXTURES, 'pyco2sys_extra_report.json');

type Cell = number | string | null;
interface Fixture {
  meta: Record<string, unknown>;
  columns: string[];
  rows: Cell[][];
}

function loadFixture(name: string): Fixture & { col: (name: string) => number; has: (name: string) => boolean } {
  const f = JSON.parse(readFileSync(resolve(FIXTURES, name), 'utf8')) as Fixture;
  const index = new Map(f.columns.map((c, i) => [c, i]));
  return {
    ...f,
    has: (c: string) => index.has(c),
    col: (c: string) => {
      const i = index.get(c);
      if (i === undefined) throw new Error(`${name}: missing column ${c}`);
      return i;
    },
  };
}

const num = (c: Cell): number => {
  if (typeof c !== 'number') throw new Error(`expected number, got ${String(c)}`);
  return c;
};
const optNum = (c: Cell): number | undefined => (c === null ? undefined : num(c));

// ------------------------------------------------------------------------------------------------------------
// Tolerances
// ------------------------------------------------------------------------------------------------------------
type Kind = 'constant' | 'pH' | 'state' | 'buffer' | 'uncertainty' | 'scheme';
const TOL: Record<Kind, number> = {
  constant: 1e-10,
  pH: 1e-8,
  state: 1e-7,
  buffer: 1e-6,
  uncertainty: 1e-3,
  scheme: 1e-5,
};
const UNC_ZERO_FLOOR = 1e-6;

interface Worst {
  row: number;
  ref: number;
  got: number;
  abs: number;
  rel: number;
  context: string;
}
interface Stat {
  kind: Kind;
  tolerance: number;
  measure: 'absolute' | 'relative';
  rows: number;
  skippedNullReference: number;
  maxAbs: number;
  maxRel: number;
  worst: Worst | null;
  zeroLevelRows: number;
  zeroLevelMaxAbs: number;
  /**
   * rows outside the plain tolerance but inside the documented allowance (uncertainty section only); like zero-level
   * rows they are excluded from maxAbs/maxRel/worst and summarised by allowanceMaxRel and allowanceWorst
   */
  withinAllowance: number;
  allowanceMaxRel: number;
  allowanceWorst: Worst | null;
  failures: number;
  failureExamples: Worst[];
}

/** Per-quantity statistics (same fields as the report of tests/engine.pyco2sys.test.ts, plus withinAllowance). */
class Recorder {
  readonly stats = new Map<string, Stat>();
  readonly optionCounts: Record<string, Record<string, { rows: number; rowsWithFailure: number }>> = {};
  readonly errors: { row: number; context: string; message: string }[] = [];

  /**
   * `zeroLevel`: if |ref| ≤ zeroLevel the reference is numerically zero (uncertainty components). `allowance`: an
   * absolute amount added to the tolerance (see the header, section 2).
   */
  check(key: string, kind: Kind, row: number, got: number, ref: Cell, context: string, zeroLevel?: number, allowance = 0): boolean {
    let s = this.stats.get(key);
    if (!s) {
      s = {
        kind,
        tolerance: TOL[kind],
        measure: kind === 'pH' ? 'absolute' : 'relative',
        rows: 0,
        skippedNullReference: 0,
        maxAbs: 0,
        maxRel: 0,
        worst: null,
        zeroLevelRows: 0,
        zeroLevelMaxAbs: 0,
        withinAllowance: 0,
        allowanceMaxRel: 0,
        allowanceWorst: null,
        failures: 0,
        failureExamples: [],
      };
      this.stats.set(key, s);
    }
    if (ref === null || typeof ref === 'string') {
      s.skippedNullReference++;
      return true;
    }
    s.rows++;
    const abs = Math.abs(got - ref);
    if (zeroLevel !== undefined && Math.abs(ref) <= zeroLevel) {
      s.zeroLevelRows++;
      if (abs > s.zeroLevelMaxAbs) s.zeroLevelMaxAbs = abs;
      const okZero = Math.abs(got) <= zeroLevel;
      if (!okZero) {
        s.failures++;
        if (s.failureExamples.length < 5) s.failureExamples.push({ row, ref, got, abs, rel: abs / zeroLevel, context: `${context} (zero-level)` });
      }
      return okZero;
    }
    const rel = ref === 0 ? (got === 0 ? 0 : Infinity) : abs / Math.abs(ref);
    const bad = Number.isNaN(got);
    const err = bad ? Infinity : kind === 'pH' ? abs : rel;
    const absShown = bad ? Infinity : abs;
    const relShown = bad ? Infinity : rel;
    const strict = err <= TOL[kind];
    if (!strict && allowance > 0 && !bad && abs <= (kind === 'pH' ? TOL[kind] : TOL[kind] * Math.abs(ref)) + allowance) {
      s.withinAllowance++;
      if (relShown >= s.allowanceMaxRel) {
        s.allowanceMaxRel = relShown;
        s.allowanceWorst = { row, ref, got, abs: absShown, rel: relShown, context };
      }
      return true;
    }
    if (absShown > s.maxAbs) s.maxAbs = absShown;
    if (relShown > s.maxRel) s.maxRel = relShown;
    const measured = kind === 'pH' ? s.maxAbs : s.maxRel;
    if (!s.worst || err >= measured) s.worst = { row, ref, got, abs: absShown, rel: relShown, context };
    const ok = strict;
    if (!ok) {
      s.failures++;
      if (s.failureExamples.length < 5) s.failureExamples.push({ row, ref, got, abs: absShown, rel: relShown, context });
    }
    return ok;
  }

  countOption(group: string, value: string, failed: boolean): void {
    const g = (this.optionCounts[group] ??= {});
    const c = (g[value] ??= { rows: 0, rowsWithFailure: 0 });
    c.rows++;
    if (failed) c.rowsWithFailure++;
  }

  failing(): string[] {
    const out: string[] = [];
    for (const [k, s] of this.stats) {
      if (s.failures > 0) {
        const w = s.failureExamples[0];
        out.push(`${k}: ${s.failures}/${s.rows} rows fail (${s.measure} tol ${s.tolerance}); e.g. row ${w.row} got ${w.got} ref ${w.ref} [${w.context}]`);
      }
    }
    return out;
  }

  comparisons(): { comparisons: number; failures: number } {
    let comparisons = 0;
    let failures = 0;
    for (const s of this.stats.values()) {
      comparisons += s.rows;
      failures += s.failures;
    }
    return { comparisons, failures };
  }

  toJSON(): Record<string, unknown> {
    return { quantities: Object.fromEntries(this.stats), countsPerOption: this.optionCounts, solveErrors: this.errors };
  }
}

const CONSTANT_MAP: [string, (k: Constants) => number][] = [
  ['k_CO2', (k) => k.K0],
  ['k_carbonic_1', (k) => k.K1],
  ['k_carbonic_2', (k) => k.K2],
  ['k_borate', (k) => k.KB],
  ['k_water', (k) => k.KW],
  ['k_bisulfate', (k) => k.KSO4],
  ['k_fluoride', (k) => k.KF],
  ['k_phosphoric_1', (k) => k.KP1],
  ['k_phosphoric_2', (k) => k.KP2],
  ['k_phosphoric_3', (k) => k.KP3],
  ['k_silicate', (k) => k.KSi],
  ['k_ammonia', (k) => k.KNH4],
  ['k_sulfide', (k) => k.KH2S],
  ['k_calcite', (k) => k.KspCalcite],
  ['k_aragonite', (k) => k.KspAragonite],
  ['fugacity_factor', (k) => k.fugacityFactor],
  ['vp_factor', (k) => k.vpFactor],
  ['fH', (k) => k.fH],
];
const TOTALS_MAP: [string, (k: Constants) => number][] = [
  ['total_borate', (k) => k.totals.borate * 1e6],
  ['total_fluoride', (k) => k.totals.fluoride * 1e6],
  ['total_sulfate', (k) => k.totals.sulfate * 1e6],
  ['total_calcium', (k) => k.totals.calcium * 1e6],
];
const STATE_MAP: [string, Kind, (s: CarbonateState) => number][] = [
  ['pH', 'pH', (s) => s.pH],
  ['pH_total', 'pH', (s) => s.pHTotal],
  ['pH_sws', 'pH', (s) => s.pHSeawater],
  ['pH_free', 'pH', (s) => s.pHFree],
  ['pH_nbs', 'pH', (s) => s.pHNBS],
  ['pCO2', 'state', (s) => s.pCO2],
  ['fCO2', 'state', (s) => s.fCO2],
  ['xCO2', 'state', (s) => s.xCO2],
  ['aqueous_CO2', 'state', (s) => s.CO2],
  ['bicarbonate', 'state', (s) => s.HCO3],
  ['carbonate', 'state', (s) => s.CO3],
  ['saturation_calcite', 'state', (s) => s.saturationCalcite],
  ['saturation_aragonite', 'state', (s) => s.saturationAragonite],
  ['alkalinity_borate', 'state', (s) => s.alkalinityParts.borate],
  ['hydroxide', 'state', (s) => s.alkalinityParts.hydroxide],
  ['alkalinity_phosphate', 'state', (s) => s.alkalinityParts.phosphate],
  ['alkalinity_silicate', 'state', (s) => s.alkalinityParts.silicate],
  ['alkalinity_ammonia', 'state', (s) => s.alkalinityParts.ammonia],
  ['alkalinity_sulfide', 'state', (s) => s.alkalinityParts.sulfide],
  ['hydrogen_free', 'state', (s) => s.alkalinityParts.hydrogenFree],
  ['HSO4', 'state', (s) => s.alkalinityParts.bisulfate],
  ['HF', 'state', (s) => s.alkalinityParts.hydrogenFluoride],
  ['revelle_factor', 'buffer', (s) => s.buffers.revelleFactor],
  ['gamma_dic', 'buffer', (s) => s.buffers.gammaDIC * 1e-6],
  ['beta_dic', 'buffer', (s) => s.buffers.betaDIC * 1e-6],
  ['omega_dic', 'buffer', (s) => s.buffers.omegaDIC * 1e-6],
  ['gamma_alk', 'buffer', (s) => s.buffers.gammaAlk * 1e-6],
  ['beta_alk', 'buffer', (s) => s.buffers.betaAlk * 1e-6],
  ['omega_alk', 'buffer', (s) => s.buffers.omegaAlk * 1e-6],
  ['isocapnic_quotient', 'buffer', (s) => s.buffers.isocapnicQuotient],
  ['psi', 'buffer', (s) => s.buffers.psi],
];

const report: Record<string, unknown> = {};
const recorders: Record<string, Recorder> = {};

function optionsOf(row: Cell[], c: (name: string) => number, scale?: PHScale): EngineOptions {
  return {
    k1k2: row[c('k1k2')] as K1K2Option,
    kso4: row[c('kso4')] as KSO4Option,
    kf: row[c('kf')] as KFOption,
    totalBoron: row[c('boron')] as TotalBoronOption,
    pHScale: scale ?? (row[c('scale')] as PHScale),
  };
}

// ------------------------------------------------------------------------------------------------------------
// 1. Salt-total overrides
// ------------------------------------------------------------------------------------------------------------
describe('PyCO2SYS extra: salt-total overrides (sulfate, fluoride, borate, calcium)', () => {
  const rec = (recorders.totals = new Recorder());
  let fixture: ReturnType<typeof loadFixture>;
  const keys: string[] = [];
  const overrideCounts = { sulfate: 0, fluoride: 0, borate: 0, calcium: 0, zero: 0, all4: 0 };

  beforeAll(() => {
    fixture = loadFixture('pyco2sys_extra_totals.json');
    const c = fixture.col;
    for (let r = 0; r < fixture.rows.length; r++) {
      const row = fixture.rows[r];
      const options = optionsOf(row, c);
      const t1 = row[c('par1_type')] as ParamType;
      const t2 = row[c('par2_type')] as ParamType;
      const T = num(row[c('temperature')]);
      const S = num(row[c('salinity')]);
      const P = num(row[c('pressure')]);
      const hasOut = num(row[c('has_output')]) === 1;
      const ov = {
        totalSulfate: optNum(row[c('total_sulfate_override')]),
        totalFluoride: optNum(row[c('total_fluoride_override')]),
        totalBorate: optNum(row[c('total_borate_override')]),
        totalCalcium: optNum(row[c('total_calcium_override')]),
      };
      const given = Object.values(ov).filter((v) => v !== undefined);
      if (ov.totalSulfate !== undefined) overrideCounts.sulfate++;
      if (ov.totalFluoride !== undefined) overrideCounts.fluoride++;
      if (ov.totalBorate !== undefined) overrideCounts.borate++;
      if (ov.totalCalcium !== undefined) overrideCounts.calcium++;
      if (given.some((v) => v === 0)) overrideCounts.zero++;
      if (given.length === 4) overrideCounts.all4++;
      const context =
        `${options.k1k2}/${options.kso4}/${options.kf}/${options.totalBoron}/${options.pHScale} ${t1}+${t2} T=${T.toFixed(3)} ` +
        `S=${S.toFixed(3)} P=${P.toFixed(1)} SO4=${ov.totalSulfate ?? '-'} F=${ov.totalFluoride ?? '-'} B=${ov.totalBorate ?? '-'} Ca=${ov.totalCalcium ?? '-'}`;
      let failed = false;
      let result: SystemResult | undefined;
      try {
        result = solve(
          {
            temperature: T,
            salinity: S,
            pressure: P,
            totalPhosphate: num(row[c('total_phosphate')]),
            totalSilicate: num(row[c('total_silicate')]),
            totalAmmonia: num(row[c('total_ammonia')]),
            totalSulfide: num(row[c('total_sulfide')]),
            ...ov,
            par1: { type: t1, value: num(row[c('par1')]) },
            par2: { type: t2, value: num(row[c('par2')]) },
            output: hasOut ? { temperature: num(row[c('temperature_out')]), salinity: S, pressure: num(row[c('pressure_out')]) } : undefined,
          },
          options,
        );
      } catch (e) {
        failed = true;
        rec.errors.push({ row: r, context, message: (e as Error).message });
      }
      if (result) {
        const add = (key: string, kind: Kind, got: number, ref: Cell): void => {
          if (!keys.includes(key)) keys.push(key);
          if (!rec.check(key, kind, r, got, ref, context)) failed = true;
        };
        const sIn = result.input;
        add('alkalinity', 'state', sIn.alkalinity, row[c('alkalinity')]);
        add('dic', 'state', sIn.dic, row[c('dic')]);
        for (const [col, kind, get] of STATE_MAP) add(col, kind, get(sIn), row[c(col)]);
        for (const [col, get] of [...CONSTANT_MAP, ...TOTALS_MAP]) add(col, 'constant', get(sIn.constants), row[c(col)]);
        if (hasOut) {
          const sOut = result.output!;
          for (const [col, kind, get] of STATE_MAP) add(`${col}_out`, kind, get(sOut), row[c(`${col}_out`)]);
          for (const [col, get] of CONSTANT_MAP) add(`${col}_out`, 'constant', get(sOut.constants), row[c(`${col}_out`)]);
        }
      }
      rec.countOption('k1k2', options.k1k2, failed);
      rec.countOption('kso4', options.kso4, failed);
      rec.countOption('kf', options.kf, failed);
      rec.countOption('boron', options.totalBoron, failed);
      rec.countOption('scale', options.pHScale, failed);
      rec.countOption('pair', `${t1}+${t2}`, failed);
      rec.countOption('outputConditions', hasOut ? 'yes' : 'no', failed);
      rec.countOption('overridesGiven', String(given.length), failed);
    }
    report.totals = { fixtureRows: fixture.rows.length, meta: fixture.meta, overrideCounts, ...rec.toJSON() };
  });

  it('covers every override alone and together, including zero totals', () => {
    expect(overrideCounts.sulfate).toBeGreaterThan(100);
    expect(overrideCounts.fluoride).toBeGreaterThan(100);
    expect(overrideCounts.borate).toBeGreaterThan(100);
    expect(overrideCounts.calcium).toBeGreaterThan(100);
    expect(overrideCounts.zero).toBeGreaterThan(20);
    expect(overrideCounts.all4).toBeGreaterThan(10);
  });

  it('solves every row without error', () => {
    expect(rec.errors).toEqual([]);
  });

  it('compares every fixture column', () => {
    const inputs = new Set([
      'k1k2', 'kso4', 'kf', 'boron', 'scale', 'par1_type', 'par2_type', 'par1', 'par2', 'temperature', 'salinity', 'pressure',
      'total_phosphate', 'total_silicate', 'total_ammonia', 'total_sulfide', 'total_sulfate_override', 'total_fluoride_override',
      'total_borate_override', 'total_calcium_override', 'has_output', 'temperature_out', 'pressure_out',
    ]);
    expect(fixture.columns.filter((col) => !inputs.has(col) && !keys.includes(col))).toEqual([]);
  });

  it('matches PyCO2SYS within the ARCHITECTURE tolerances for every quantity', () => {
    expect(rec.failing()).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------------------
// 2. Uncertainty at output conditions, temperature and salinity sources
// ------------------------------------------------------------------------------------------------------------
const UNC_INTO: [fixture: string, engine: string][] = [
  ['alkalinity', 'alkalinity'],
  ['dic', 'dic'],
  ['pH', 'pH'],
  ['pCO2', 'pCO2'],
  ['fCO2', 'fCO2'],
  ['xCO2', 'xCO2'],
  ['bicarbonate', 'HCO3'],
  ['carbonate', 'CO3'],
  ['aqueous_CO2', 'CO2'],
  ['saturation_aragonite', 'saturationAragonite'],
  ['saturation_calcite', 'saturationCalcite'],
];
/** fixture source, engine source, PyCO2SYS 1.8.3.4 forward-difference step (uncertainty.forward_nd / dx_values) */
const UNC_FROM: [fixture: string, engine: keyof UncertaintySpec, step: number][] = [
  ['par1', 'par1', 1e-4],
  ['par2', 'par2', 1e-4],
  ['temperature', 'temperature', 1e-3],
  ['salinity', 'salinity', 1e-3],
  ['total_borate', 'totalBorateRel', 1e-3],
  ['pk_CO2_both', 'pK0', 1e-4],
  ['pk_carbonic_1_both', 'pK1', 1e-4],
  ['pk_carbonic_2_both', 'pK2', 1e-4],
  ['pk_borate_both', 'pKB', 1e-4],
  ['pk_water_both', 'pKW', 1e-4],
  ['pk_aragonite_both', 'pKspAragonite', 1e-4],
  ['pk_calcite_both', 'pKspCalcite', 1e-4],
];
/** Round-off allowance of a forward difference: 16·ε·|y|·A·u/h (see header, section 2a). */
const ROUNDOFF = 16 * 2.220446049250313e-16;
/** Carbonate species whose round-off (≈ ε·DIC) a quantity inherits, for the amplification A = DIC/species. */
function speciesBasis(fx: string): string | null {
  const out = fx.endsWith('_out') ? '_out' : '';
  const base = fx.replace(/_out$/, '');
  if (['pCO2', 'fCO2', 'xCO2', 'aqueous_CO2'].includes(base)) return `aqueous_CO2${out}`;
  if (base === 'bicarbonate') return `bicarbonate${out}`;
  if (['carbonate', 'saturation_aragonite', 'saturation_calcite'].includes(base)) return `carbonate${out}`;
  return null;
}

describe('PyCO2SYS extra: uncertainty at output conditions (pk_*_both), temperature and salinity sources', () => {
  const rec = (recorders.uncertainty = new Recorder());
  const recFwd = (recorders.uncertaintyForwardScheme = new Recorder());
  let fixture: ReturnType<typeof loadFixture>;
  let withOutput = 0;

  beforeAll(() => {
    fixture = loadFixture('pyco2sys_extra_uncertainty.json');
    const meta = fixture.meta as { uncertainty_from_with_output: Record<string, number | string>; uncertainty_from_without_output: Record<string, number | string> };
    const c = fixture.col;
    for (let r = 0; r < fixture.rows.length; r++) {
      const row = fixture.rows[r];
      const options = optionsOf(row, c);
      const t1 = row[c('par1_type')] as ParamType;
      const t2 = row[c('par2_type')] as ParamType;
      const T = num(row[c('temperature')]);
      const S = num(row[c('salinity')]);
      const P = num(row[c('pressure')]);
      const hasOut = num(row[c('has_output')]) === 1;
      if (hasOut) withOutput++;
      const input: SystemInput = {
        temperature: T,
        salinity: S,
        pressure: P,
        totalPhosphate: num(row[c('total_phosphate')]),
        totalSilicate: num(row[c('total_silicate')]),
        par1: { type: t1, value: num(row[c('par1')]) },
        par2: { type: t2, value: num(row[c('par2')]) },
        output: hasOut ? { temperature: num(row[c('temperature_out')]), salinity: S, pressure: num(row[c('pressure_out')]) } : undefined,
      };
      const from = hasOut ? meta.uncertainty_from_with_output : meta.uncertainty_from_without_output;
      const spec: UncertaintySpec = {
        par1: num(row[c('u_par1')]),
        par2: num(row[c('u_par2')]),
        temperature: Number(from.temperature),
        salinity: Number(from.salinity),
      };
      if (hasOut) {
        Object.assign(spec, ORR2018_UNCERTAINTIES);
        spec.totalBorateRel = Number(from['total_borate__f']);
      }
      const context =
        `${options.k1k2}/${options.kso4}/${options.kf}/${options.totalBoron}/${options.pHScale} ${t1}+${t2} T=${T.toFixed(3)} ` +
        `S=${S.toFixed(3)} P=${P.toFixed(1)}` +
        (hasOut ? ` -> T=${num(row[c('temperature_out')]).toFixed(3)} P=${num(row[c('pressure_out')]).toFixed(1)}` : '');
      let failed = false;
      let u: UncertaintyResult | undefined;
      let uFwd: UncertaintyResult | undefined;
      try {
        u = propagateUncertainty(input, options, spec);
        uFwd = propagateUncertainty(input, options, spec, 'pyco2sys-forward');
      } catch (e) {
        failed = true;
        rec.errors.push({ row: r, context, message: (e as Error).message });
      }
      // source uncertainty u in the units PyCO2SYS steps in (total borate: µmol/kg, i.e. u_rel × TB)
      const tb = getConstants({ temperature: T, salinity: S, pressure: P }, options).totals.borate * 1e6;
      const uOf = (sKey: keyof UncertaintySpec): number => (sKey === 'totalBorateRel' ? (spec.totalBorateRel ?? 0) * tb : (spec[sKey] ?? 0));
      const names: [string, string][] = [...UNC_INTO];
      if (hasOut) for (const [f, e] of UNC_INTO) if (f !== 'alkalinity' && f !== 'dic') names.push([`${f}_out`, `${e}_out`]);
      for (const [fx, key] of names) {
        const totalRef = num(row[c(`u_${fx}`)]);
        const y = Math.abs(num(row[c(fx)]));
        const basis = speciesBasis(fx);
        const amp = basis ? Math.abs(num(row[c('dic')]) / num(row[c(basis)])) : 1;
        const used = UNC_FROM.filter(([from_]) => fixture.has(`u_${fx}__${from_}`) && row[c(`u_${fx}__${from_}`)] !== null);
        const floorOf = (sKey: keyof UncertaintySpec, h: number) => (ROUNDOFF * y * amp * uOf(sKey)) / h;
        const floorTotal = used.reduce((a, [, sKey, h]) => a + floorOf(sKey, h), 0);
        if (u) {
          const res = u[key];
          const valueKind: Kind = fx.startsWith('pH') ? 'pH' : 'state';
          if (!rec.check(`${fx} (value)`, valueKind, r, res.value, row[c(fx)], context)) failed = true;
          const truncTotal = uFwd ? Math.abs(uFwd[key].total - res.total) : 0;
          if (!rec.check(`u_${fx}`, 'uncertainty', r, res.total, totalRef, context, undefined, truncTotal + floorTotal)) failed = true;
          for (const [from_, sKey, h] of used) {
            const got = res.components[sKey];
            const trunc = uFwd ? Math.abs(uFwd[key].components[sKey] - got) : 0;
            const ref = row[c(`u_${fx}__${from_}`)];
            if (!rec.check(`u_${fx}__${from_}`, 'uncertainty', r, got, ref, context, UNC_ZERO_FLOOR * totalRef, trunc + floorOf(sKey, h))) failed = true;
          }
        }
        if (uFwd) {
          recFwd.check(`u_${fx}`, 'scheme', r, uFwd[key].total, totalRef, context, undefined, floorTotal);
          for (const [from_, sKey, h] of used) {
            recFwd.check(`u_${fx}__${from_}`, 'scheme', r, uFwd[key].components[sKey], row[c(`u_${fx}__${from_}`)], context, UNC_ZERO_FLOOR * totalRef, floorOf(sKey, h));
          }
        }
      }
      rec.countOption('k1k2', options.k1k2, failed);
      rec.countOption('scale', options.pHScale, failed);
      rec.countOption('pair', `${t1}+${t2}`, failed);
      rec.countOption('outputConditions', hasOut ? 'yes' : 'no', failed);
    }
    report.uncertainty = {
      fixtureRows: fixture.rows.length,
      meta: fixture.meta,
      zeroLevelNote:
        'A component whose PyCO2SYS reference is below 1e-6 x the row total is numerically zero; such rows pass when ours is also ' +
        'below 1e-6 x total and are excluded from maxAbs/maxRel/worst.',
      allowanceNote:
        "Central differences vs PyCO2SYS's forward differences: relative 1e-3 plus the forward-difference truncation error measured " +
        'by the engine on the same row (|engine forward - engine central|) plus the round-off allowance 16*eps*|y|*u/h. ' +
        'withinAllowance counts rows that needed it (small or nearly cancelling components).',
      ...rec.toJSON(),
      pyco2sysForwardScheme: {
        note:
          "Supplementary: the same propagation with PyCO2SYS's forward-difference steps (pK, par1, par2 1e-4; T and S 1e-3; TB 1e-3 " +
          'umol/kg): relative 1e-5 plus the round-off allowance 16*eps*|y|*u/h.',
        ...recFwd.toJSON(),
      },
    };
  });

  it('has output conditions on most rows and T, S sources on every row', () => {
    expect(withOutput).toBeGreaterThan(80);
    expect(fixture.rows.length - withOutput).toBeGreaterThan(20);
    expect(rec.stats.get('u_pH_out__temperature')?.rows ?? 0).toBeGreaterThan(80);
    expect(rec.stats.get('u_pH__salinity')?.rows ?? 0).toBe(fixture.rows.length);
  });

  it('propagates every row without error', () => {
    expect(rec.errors).toEqual([]);
  });

  it('matches PyCO2SYS values, totals and every component (relative ≤ 1e-3)', () => {
    expect(rec.failing()).toEqual([]);
  });

  it("reproduces PyCO2SYS's numbers with its forward-difference scheme (relative ≤ 1e-5)", () => {
    expect(recFwd.failing()).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------------------
// 3. Barometric pressure ≠ 1 atm
// ------------------------------------------------------------------------------------------------------------
describe('PyCO2SYS extra: barometric pressure (xCO2 → pCO2 → fCO2 → equilibrium DIC)', () => {
  const rec = (recorders.atmosphere = new Recorder());
  let fixture: ReturnType<typeof loadFixture>;
  let notOne = 0;

  beforeAll(() => {
    fixture = loadFixture('pyco2sys_extra_atmosphere.json');
    const c = fixture.col;
    for (let r = 0; r < fixture.rows.length; r++) {
      const row = fixture.rows[r];
      const options = optionsOf(row, c, 'total');
      const T = num(row[c('temperature')]);
      const S = num(row[c('salinity')]);
      const Patm = num(row[c('pressure_atmosphere')]);
      const xCO2 = num(row[c('xCO2')]);
      const TA = num(row[c('alkalinity')]);
      if (Patm !== 1) notOne++;
      const context = `${options.k1k2}/${options.kso4}/${options.kf}/${options.totalBoron} T=${T.toFixed(3)} S=${S.toFixed(3)} Patm=${Patm.toFixed(4)} xCO2=${xCO2.toFixed(1)} TA=${TA.toFixed(1)}`;
      let failed = false;
      try {
        const water = makeWaterState({ temperature: T, salinity: S, alkalinity: TA, dic: 0.9 * TA });
        const atm = { xCO2, pressureAtm: Patm };
        const air = airCO2(atm, water, options);
        const k = getConstants({ temperature: T, salinity: S }, options);
        const dic = equilibriumDIC(water, atm, options);
        const s = solve({ temperature: T, salinity: S, par1: { type: 'alkalinity', value: TA }, par2: { type: 'fCO2', value: air.fCO2Air } }, options).input;
        const checks: [string, Kind, number, Cell][] = [
          ['pCO2 (atmosphericPCO2)', 'constant', atmosphericPCO2(xCO2, T, S, Patm), row[c('pCO2')]],
          ['vp_factor (P_atm − pH2O)', 'constant', atmosphericPCO2(1, T, S, Patm), row[c('vp_factor')]],
          ['fugacity_factor at P_atm (airCO2)', 'constant', air.fCO2Air / air.pCO2Air, row[c('fugacity_factor')]],
          ['fCO2 of the air (airCO2)', 'constant', air.fCO2Air, row[c('fCO2')]],
          ['k_CO2 (K0 independent of P_atm)', 'constant', k.K0, row[c('k_CO2')]],
          ['dic at equilibrium (equilibriumDIC)', 'state', dic, row[c('dic')]],
          ['aqueous_CO2 at equilibrium', 'state', s.CO2, row[c('aqueous_CO2')]],
          ['pH_total at equilibrium', 'pH', s.pHTotal, row[c('pH_total')]],
        ];
        for (const [key, kind, got, ref] of checks) if (!rec.check(key, kind, r, got, ref, context)) failed = true;
      } catch (e) {
        failed = true;
        rec.errors.push({ row: r, context, message: (e as Error).message });
      }
      rec.countOption('k1k2', options.k1k2, failed);
      rec.countOption('pressureAtm', Patm === 1 ? '1 atm' : Patm < 1 ? '< 1 atm' : '> 1 atm', failed);
    }
    report.atmosphere = { fixtureRows: fixture.rows.length, meta: fixture.meta, ...rec.toJSON() };
  });

  it('covers barometric pressures from 0.7 to 1.3 atm', () => {
    expect(notOne).toBeGreaterThan(150);
  });

  it('evaluates every row without error', () => {
    expect(rec.errors).toEqual([]);
  });

  it('matches PyCO2SYS (closed forms relative ≤ 1e-10, DIC ≤ 1e-7, pH ≤ 1e-8)', () => {
    expect(rec.failing()).toEqual([]);
  });
});

afterAll(() => {
  let comparisons = 0;
  let failures = 0;
  for (const [name, rec] of Object.entries(recorders)) {
    if (name === 'uncertaintyForwardScheme') continue; // supplementary, counted separately
    const c = rec.comparisons();
    comparisons += c.comparisons;
    failures += c.failures;
  }
  const fwd = recorders.uncertaintyForwardScheme?.comparisons() ?? { comparisons: 0, failures: 0 };
  const out = {
    generatedBy: 'tests/engine.pyco2sys_extra.test.ts',
    generatedAt: new Date().toISOString(),
    reference: 'PyCO2SYS 1.8.3.4 via validation/pyco2sys_extra.py',
    tolerances: {
      constantsAndTotals: 'relative <= 1e-10 (closed-form atmosphere quantities too)',
      pH: 'absolute <= 1e-8 (every scale)',
      stateQuantities: 'relative <= 1e-7 (TA, DIC, pCO2, fCO2, xCO2, species, saturation, alkalinity parts)',
      buffers: 'relative <= 1e-6 (Revelle, gamma/beta/omega DIC & Alk, Q, psi)',
      uncertainty: 'relative <= 1e-3 per component and total (forward-difference scheme: <= 1e-5)',
    },
    summary: { comparisons, failures, allWithinTolerance: failures === 0, forwardScheme: fwd },
    ...report,
  };
  mkdirSync(dirname(REPORT), { recursive: true });
  // compact (no indentation): the Validation tab loads this file. Write, then rename, so a reader (tests/ui.validation.*,
  // run in parallel; the dev server) never sees a half-written file.
  const json = JSON.stringify(out);
  const tmp = `${REPORT}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, json);
    renameSync(tmp, REPORT);
  } catch {
    rmSync(tmp, { force: true });
    writeFileSync(REPORT, json);
  }
});
