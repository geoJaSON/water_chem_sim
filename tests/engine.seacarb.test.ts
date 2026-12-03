/**
 * Independent validation of the carbonate-system engine against seacarb 3.4.3 (R; Gattuso, Epitalon, Lavigne, Orr
 * et al., CRAN; Orr et al. 2015, Biogeosciences 12:1483–1510), the package the team uses. Reference values:
 * validation/fixtures/seacarb_*.csv, written by validation/seacarb_reference.R.
 *
 * Every fixture row holds two seacarb results for the same inputs:
 *   asis.*  stock seacarb 3.4.3, exactly as called from R;
 *   harm.*  seacarb with each documented convention difference switched to the engine's convention. The R script
 *           edits only the named constant or expression inside seacarb's own functions (in its R session); every
 *           other line of the computation is seacarb's code. The causes and their size in stock seacarb are listed
 *           in seacarb_causes.csv (and docs/VALIDATION.md, "seacarb").
 *
 * Checks, per fixture and quantity:
 *   1. engine vs harm: numerical tolerances only (TOL below; double-precision round-off and, for errors(), the
 *      finite-difference noise of both codes). Agreement shows that the engine and seacarb implement the same
 *      chemistry and that the documented causes are the whole difference.
 *   2. engine vs asis: the tolerance of each row and quantity is the combined effect of the documented causes in that
 *      row as computed by seacarb itself, |asis − harm|, plus the numerical tolerance of (1).
 *   3. attribution: each row lists the causes that change it when switched alone (active_causes, computed by the R
 *      script); every one must be documented as applicable to that row (CAUSE_APPLIES). This rules out a cause
 *      acting where it should not, i.e. an undocumented difference hiding behind a documented one.
 *   4. closed-form checks of the documented causes (calcium, fluoride and boron coefficients, Khoo molality factor,
 *      the (1 − xCO2)² fugacity term, seacarb's Patm dependence of K0 and of the fugacity factor), computed from the
 *      seacarb output alone.
 *   5. no patching at all: where only the salinity-derived totals and the fugacity convention differ (P = 0), the
 *      engine, given seacarb's own TB, TF and Ca through its public overrides and seacarb's fugacity factor,
 *      reproduces STOCK seacarb within the numerical tolerances.
 * Sections 1–6 use the engine's CO2SYS/PyCO2SYS-convention options (seacarb's "x" codes are resolved by the test
 * and the m10/w14 fit selection is a documented cause). Section 7 uses the engine options that reproduce seacarb's
 * own logic ('seacarb_auto', 'millero2010_seacarb', 'waters2014_seacarb', KF 'seacarb_auto') against
 * seacarb_native_*.csv, where only the general causes are harmonized (boron rounding, F and Ca atomic weights,
 * fugacity (1 − xCO2)² term, gas constant).
 * Units: seacarb hydrostatic pressure is in bar, the engine's in dbar (engine pressure = 10 × P_bar).
 * No engine discrepancy was found; see docs/VALIDATION.md ("seacarb") for the cause table and its sizes.
 *
 * afterAll writes validation/report_seacarb.json (read by the Validation tab, seacarb view): per fixture and quantity
 * the rows compared, the largest difference from harmonized seacarb against the numerical tolerance, the largest
 * difference from stock seacarb against its per-row allowance (documented causes + numerical tolerance), failures,
 * and the pass/fail state of every test of this file. It is written only when every test of the file ran (not for a
 * filtered run), so a partial run never replaces a full report.
 */
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, type RunnerTask } from 'vitest';
import {
  atmosphericPCO2,
  DEFAULT_OPTIONS,
  getConstants,
  propagateUncertainty,
  resolveOptions,
  solve,
  type CarbonateState,
  type Constants,
  type EngineOptions,
  type K1K2Option,
  type KFOption,
  type KSO4Option,
  type ParamType,
  type PHScale,
  type TotalBoronOption,
  type UncertaintyResult,
  type UncertaintySpec,
} from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = resolve(ROOT, 'validation/fixtures');
const REPORT = resolve(ROOT, 'validation/report_seacarb.json');

// ------------------------------------------------------------------------------------------------------------
// CSV fixtures ('#' lines are metadata; 'NA' = missing; numbers written with 17 significant digits)
// ------------------------------------------------------------------------------------------------------------
type Cell = number | string | null;
type Row = Record<string, Cell>;
interface Table {
  name: string;
  meta: string[];
  columns: string[];
  rows: Row[];
}
const NUMERIC = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
/** R's sprintf("%.17g") spellings of non-finite numbers */
const R_SPECIAL: Record<string, number> = { Inf: Infinity, '-Inf': -Infinity, NaN: NaN };

function loadCsv(name: string): Table {
  const meta: string[] = [];
  const lines: string[] = [];
  for (const raw of readFileSync(resolve(FIXTURES, name), 'utf8').split(/\r?\n/)) {
    if (raw === '') continue;
    if (raw.startsWith('#')) meta.push(raw.slice(1).trim());
    else lines.push(raw);
  }
  const columns = lines[0].split(',');
  const rows = lines.slice(1).map((line, i) => {
    const cells = line.split(',');
    if (cells.length !== columns.length) {
      throw new Error(`${name}: data line ${i + 1} has ${cells.length} fields, expected ${columns.length}`);
    }
    const row: Row = {};
    columns.forEach((c, j) => {
      const v = cells[j];
      row[c] = v === 'NA' ? null : NUMERIC.test(v) ? Number(v) : Object.hasOwn(R_SPECIAL, v) ? R_SPECIAL[v] : v;
    });
    return row;
  });
  return { name, meta, columns, rows };
}
function num(r: Row, c: string): number {
  const v = r[c];
  if (typeof v !== 'number') throw new Error(`column ${c}: expected a number, got ${String(v)}`);
  return v;
}
function str(r: Row, c: string): string {
  const v = r[c];
  if (typeof v !== 'string') throw new Error(`column ${c}: expected text, got ${String(v)}`);
  return v;
}

// ------------------------------------------------------------------------------------------------------------
// seacarb option codes -> engine options
// ------------------------------------------------------------------------------------------------------------
const K1K2: Record<string, K1K2Option> = {
  l: 'lueker2000',
  r: 'roy1993',
  cw: 'cai_wang1998',
  mp2: 'mojica_prieto_millero2002',
  m02: 'millero2002',
  m06: 'millero2006',
  m10: 'millero2010',
  w14: 'waters2014',
  p18: 'papadimitriou2018',
  s20: 'sulpis2020',
  sb21: 'schockman_byrne2021',
};
const KF: Record<string, KFOption> = { pf: 'perez_fraga1987', dg: 'dickson_riley1979' };
const KS: Record<string, KSO4Option> = { d: 'dickson1990', k: 'khoo1977' };
const BORON: Record<string, TotalBoronOption> = { u74: 'uppstrom1974', l10: 'lee2010', k18: 'kulinski2018' };
const SCALE: Record<string, PHScale> = { T: 'total', SWS: 'seawater', F: 'free' };

/** seacarb 3.4.3 K1()/K2(): k1k2 = "x" is "l" (Lueker 2000) for 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43, else "w14". */
function resolveK1K2(code: string, T: number, S: number): string {
  return code === 'x' ? (T > 35 || T < 2 || S < 19 || S > 43 ? 'w14' : 'l') : code;
}
/** seacarb 3.4.3 Kf(): kf = "x" is "pf" (Perez & Fraga 1987) for 10 ≤ T ≤ 33 °C and 10 ≤ S ≤ 40, else "dg". */
function resolveKf(code: string, T: number, S: number): string {
  return code === 'x' ? (T > 33 || T < 10 || S < 10 || S > 40 ? 'dg' : 'pf') : code;
}
function lookup<V>(map: Record<string, V>, code: string, what: string): V {
  const v = map[code];
  if (v === undefined) throw new Error(`no engine equivalent for seacarb ${what} = "${code}"`);
  return v;
}
function optionsFor(r: Row): EngineOptions {
  const T = num(r, 'T');
  const S = num(r, 'S');
  return {
    k1k2: lookup(K1K2, resolveK1K2(str(r, 'k1k2'), T, S), 'k1k2'),
    kf: lookup(KF, resolveKf(str(r, 'kf'), T, S), 'kf'),
    kso4: lookup(KS, str(r, 'ks'), 'ks'),
    totalBoron: lookup(BORON, str(r, 'b'), 'b'),
    pHScale: lookup(SCALE, str(r, 'pHscale'), 'pHscale'),
  };
}
/** seacarb carb() flags used here and the engine parameter types of (var1, var2). */
const FLAG_PAIRS: Record<number, [ParamType, ParamType]> = {
  15: ['alkalinity', 'dic'],
  8: ['pH', 'alkalinity'],
  9: ['pH', 'dic'],
  21: ['pCO2', 'pH'],
  24: ['pCO2', 'alkalinity'],
  25: ['pCO2', 'dic'],
};
function pairFor(r: Row): [ParamType, ParamType] {
  const p = FLAG_PAIRS[num(r, 'flag')];
  if (!p) throw new Error(`unsupported seacarb flag ${String(r.flag)}`);
  return p;
}
/** seacarb hydrostatic pressure is in bar; the engine's in dbar. */
const dbar = (r: Row): number => 10 * num(r, 'P_bar');

/**
 * seacarb 3.4.3 salinity-derived totals (mol/kg), with the same operations as its code: bor() (mg/kg coefficient,
 * × 1e-3 / 10.811), calculate_carb() FLUO = 6.7e-5·Cl/18.9984 and Ca = (0.02128/40.078)·S/1.80655 (Cl = S/1.80655).
 */
function seacarbTotals(S: number, b: string): { TB: number; TF: number; Ca: number } {
  const mgPerKg = b === 'u74' ? 0.1284 * S : b === 'l10' ? 0.1336 * S : (11.405 * S + 11.869) * 10.811 * 1e-3;
  if (b !== 'u74' && b !== 'l10' && b !== 'k18') throw new Error(`unknown seacarb b = ${b}`);
  return { TB: (mgPerKg * 1e-3) / 10.811, TF: (6.7e-5 * (S / 1.80655)) / 18.9984, Ca: ((0.02128 / 40.078) * S) / 1.80655 };
}
/** Causes that the engine's public API can reproduce at P = 0: totals overrides and seacarb's fugacity factor. */
const API_EMULABLE = new Set(['boron_u74', 'boron_l10', 'boron_k18', 'total_fluoride', 'total_calcium', 'fugacity_xco2', 'gas_constant']);
const activeCauses = (r: Row): string[] => str(r, 'active_causes').split(';').filter((c) => c !== 'none');

// ------------------------------------------------------------------------------------------------------------
// Documented causes (seacarb 3.4.3 source, read from the installed namespace) and where each can act
// ------------------------------------------------------------------------------------------------------------
type FixtureKind = 'systems' | 'constants' | 'buffers' | 'errors';
interface CauseContext {
  kind: FixtureKind;
  k1k2: string; // resolved
  ks: string;
  b: string;
  scale: string;
  P: number; // bar
  /** pCO2 is an input or output of the computation (fugacity factor involved) */
  usesFugacity: boolean;
  NH4t: number;
  HSt: number;
  Sit: number;
  carbfull: boolean;
  gasInput: boolean;
}
/**
 * Where each documented cause can change a result. Sources (seacarb 3.4.3 functions -> engine conventions, which
 * follow CO2SYS/PyCO2SYS 1.8.3.4):
 *  boron_*              bor(): u74 0.1284 mg/kg·S/10.811 vs 0.0004157·S/35 mol/kg (Uppström 1974); l10 0.1336·S/10.811
 *                       vs 0.0004326·S/35 (Lee et al. 2010); k18 (11.405 S + 11.869) vs (10.838 S + 13.821) µmol/kg
 *                       (Kuliński et al. 2018, Mar. Chem. 204:11–19, as published).
 *  total_fluoride       F atomic weight 18.9984 (seacarb) vs 18.998 (CO2SYS) in TF = 6.7e-5·Cl/M (Riley 1965).
 *  total_calcium        Ca atomic weight 40.078 (seacarb, IUPAC) vs 40.087 (CO2SYS) in Ca = 0.02128·Cl/M (Riley &
 *                       Tongudai 1967): Ω differs by exactly 40.087/40.078 − 1.
 *  fugacity_xco2        seacarb keeps the (1 − xCO2)² factor of Weiss (1974) eq. 9, CO2SYS drops it.
 *  gas_constant         seacarb R = 83.14472 cm³ bar K⁻¹ mol⁻¹ (CODATA 2006) in Pcorrect() (Millero 1995) and
 *                       82.05736 cm³ atm K⁻¹ mol⁻¹ in the fugacity factor; engine 83.14462618 (CODATA 2018).
 *  khoo_*               Ks(ks = "k"): no mol/kg-H2O -> mol/kg-SW factor (1 − 0.001005 S) and ionic strength
 *                       0.7227·27.57 S/(1000 − 1.0016 S) instead of DOE (1994) 19.924 S/(1000 − 1.005 S).
 *  m10_w14_scale_fits   K1(), K2(): for "m10"/"w14" at P = 0 on the total or free scale seacarb evaluates the separate
 *                       total-/free-scale fits of Millero (2010) / Waters et al. (2014); the engine options millero2010
 *                       and waters2014 (as CO2SYS) always convert the seawater-scale fit with KSO4 and KF. (The engine
 *                       options millero2010_seacarb, waters2014_seacarb and seacarb_auto reproduce seacarb: section 7.)
 *  sb21_k1              K1() for "sb21" follows the "w14" fit selection (SWS fit if P > 0 or pHscale "SWS", free fit
 *                       on "F"); the engine (PyCO2SYS opt 17) always uses the WMW14 total-scale K1.
 *  knh4                 Kn(): Yao & Millero (1995) (SWS) vs Clegg & Whitfield (1995) total scale.
 *  kh2s_pressure        Pcoeffs "Khs": Millero (1995) Table 9 values vs Millero (1983) seawater values (CO2SYS).
 *  k2si                 carbfull(), buffer(), buffesm() with NH4t or HSt > 0 include K2si (2nd silicic acid
 *                       dissociation); the engine has only the first (as CO2SYS).
 *  buffer_gas_potential buffer()/buffesm() call carb() with gas = "potential": at P > 0 a pCO2 input is potential.
 *  buffer_h_terms       buffesm()/buffer() approximate d([H+]F + [HSO4−] (+[HF]))/d ln[H+] by [H+] on the total and
 *                       seawater scales; the engine differentiates exactly.
 *  derivnum_k_step      errors(): fixed absolute K perturbations ±1e-3·Kref (central differences).
 */
const CAUSE_APPLIES: Record<string, (c: CauseContext) => boolean> = {
  boron_u74: (c) => c.b === 'u74',
  boron_l10: (c) => c.b === 'l10',
  boron_k18: (c) => c.b === 'k18',
  total_fluoride: () => true,
  total_calcium: (c) => c.kind !== 'buffers',
  fugacity_xco2: (c) => c.usesFugacity,
  gas_constant: (c) => c.P > 0 || c.usesFugacity,
  khoo_molality: (c) => c.ks === 'k',
  khoo_ionic_strength: (c) => c.ks === 'k',
  m10_w14_scale_fits: (c) => (c.k1k2 === 'm10' || c.k1k2 === 'w14') && c.P === 0 && (c.scale === 'T' || c.scale === 'F'),
  sb21_k1: (c) => c.k1k2 === 'sb21' && (c.P > 0 || c.scale !== 'T'),
  knh4: (c) => c.kind === 'constants' || (c.kind === 'buffers' && c.NH4t > 0),
  kh2s_pressure: (c) => c.P > 0 && (c.kind === 'constants' || (c.kind === 'buffers' && c.HSt > 0)),
  k2si: (c) => c.kind === 'constants' || (c.kind === 'buffers' && c.carbfull && c.Sit > 0),
  buffer_gas_potential: (c) => c.kind === 'buffers' && c.P > 0 && c.gasInput,
  buffer_h_terms: (c) => c.kind === 'buffers' && (c.scale === 'T' || c.scale === 'SWS'),
  derivnum_k_step: (c) => c.kind === 'errors',
};

function causeContext(kind: FixtureKind, r: Row): CauseContext {
  const T = num(r, 'T');
  const S = num(r, 'S');
  const flag = kind === 'constants' ? 15 : num(r, 'flag');
  const gasInput = flag === 21 || flag === 24 || flag === 25;
  return {
    kind,
    k1k2: resolveK1K2(str(r, 'k1k2'), T, S),
    ks: str(r, 'ks'),
    b: str(r, 'b'),
    scale: str(r, 'pHscale'),
    P: num(r, 'P_bar'),
    usesFugacity: kind === 'systems' || kind === 'errors' || (kind === 'buffers' && gasInput),
    NH4t: typeof r.NH4t === 'number' ? r.NH4t : 0,
    HSt: typeof r.HSt === 'number' ? r.HSt : 0,
    Sit: typeof r.Sit === 'number' ? r.Sit : 0,
    carbfull: r.carbfull === 1,
    gasInput,
  };
}
/** Active causes of a row that are not documented as applicable to it (must be empty). */
function undocumentedCauses(kind: FixtureKind, r: Row): string[] {
  const list = str(r, 'active_causes');
  if (list === 'none') return [];
  const ctx = causeContext(kind, r);
  return list.split(';').filter((c) => {
    const applies = CAUSE_APPLIES[c];
    return applies === undefined || !applies(ctx);
  });
}

// ------------------------------------------------------------------------------------------------------------
// Numerical tolerances (engine vs harmonized seacarb). Everything else is the documented-cause effect |asis − harm|.
// ------------------------------------------------------------------------------------------------------------
const TOL = {
  /** closed-form constants (exp/log10 of fitted polynomials, scale factors): relative; observed ≤ 1.2e-13 */
  constant: 1e-12,
  /** pH from either code's solver (SolveSAPHE converges to machine precision; engine |ΔpH| < 1e-12): absolute */
  pH: 1e-12,
  /** species, fCO2, pCO2, TA, DIC, Ω: relative; observed ≤ 6e-13 (seacarb's pCO2&DIC quadratic loses a digit) */
  state: 1e-11,
  /** buffer factors and ψ: relative; observed ≤ 6e-14 (γ, β, ω lose digits to the cancellation DIC − Alkc²/S) */
  buffer: 1e-11,
  /**
   * errors(): |Δ| ≤ ofTotal × (total standard uncertainty of that quantity) + relative × |component|. seacarb takes
   * central differences with fixed absolute steps (1e-6·xref for var1/var2, 1e-5·Kref in the harmonized run, 1.8e-3 °C,
   * 3.5e-3 for S); the engine takes central differences with small steps. Components that are exactly zero in exact
   * arithmetic come out as round-off noise in either code. Observed ≤ 6e-9 of the total and ≤ 4.3e-7 relative.
   */
  uncertaintyOfTotal: 1e-7,
  uncertaintyRelative: 1e-6,
  /** closed-form checks of seacarb conventions computed from seacarb outputs */
  closedForm: 1e-12,
};

// ------------------------------------------------------------------------------------------------------------
// Recorder: per fixture and quantity, max difference to harm.* and to asis.*, failures
// ------------------------------------------------------------------------------------------------------------
type Measure = 'absolute' | 'relative' | 'of total';
interface Stat {
  fixture: string;
  quantity: string;
  measure: Measure;
  tolerance: string;
  /** numerical tolerance as a number in the measure (for "of total": the part proportional to the total uncertainty) */
  toleranceValue: number;
  rows: number;
  harmMax: number;
  harmWorst: string;
  /** largest |engine − harmonized| in the quantity's units and relative to |harmonized| */
  harmMaxAbs: number;
  harmMaxRel: number;
  /** largest |engine − harmonized| ÷ the row's numerical tolerance (≤ 1 passes) */
  harmRatio: number;
  /** engine and harmonized value of the row with the largest harmMax */
  harmWorstValues: { got: number; ref: number } | null;
  asisMax: number;
  asisWorst: string;
  /** largest documented-cause effect |asis − harm| (same measure) */
  causeMax: number;
  /**
   * largest part of |engine − stock| that the documented causes do not explain, max(0, |engine − stock| − |stock −
   * harm|), ÷ the row's numerical tolerance (≤ 1 passes check 2)
   */
  asisExcessRatio: number;
  /** rows failing check 1 (engine vs harm), check 2 (engine vs asis), and either (the test's pass/fail) */
  harmFailures: number;
  asisFailures: number;
  failures: number;
  failureExamples: string[];
}
class Recorder {
  readonly stats = new Map<string, Stat>();
  readonly errors: string[] = [];
  /** reference rows of each fixture (report) */
  readonly fixtureRows = new Map<string, number>();

  /**
   * `numTolAbs`: allowed |got − harm| in the quantity's units; `scale`: divisor turning absolute differences into the
   * reported measure (1 for absolute, |reference| for relative, the total uncertainty for "of total").
   */
  check(
    fixture: string,
    quantity: string,
    measure: Measure,
    tolerance: { text: string; value: number },
    got: number,
    harm: number,
    asis: number,
    numTolAbs: number,
    scaleHarm: number,
    scaleAsis: number,
    context: string,
  ): boolean {
    const key = `${fixture}|${quantity}`;
    let s = this.stats.get(key);
    if (!s) {
      s = {
        fixture,
        quantity,
        measure,
        tolerance: tolerance.text,
        toleranceValue: tolerance.value,
        rows: 0,
        harmMax: 0,
        harmWorst: '',
        harmMaxAbs: 0,
        harmMaxRel: 0,
        harmRatio: 0,
        harmWorstValues: null,
        asisMax: 0,
        asisWorst: '',
        causeMax: 0,
        asisExcessRatio: 0,
        harmFailures: 0,
        asisFailures: 0,
        failures: 0,
        failureExamples: [],
      };
      this.stats.set(key, s);
    }
    s.rows++;
    const dH = Math.abs(got - harm);
    const dA = Math.abs(got - asis);
    const dC = Math.abs(asis - harm);
    const ratio = (d: number, sc: number): number => (d === 0 ? 0 : sc > 0 ? d / sc : Infinity);
    const finite = Number.isFinite(got);
    const eH = finite ? ratio(dH, scaleHarm) : Infinity;
    const eA = finite ? ratio(dA, scaleAsis) : Infinity;
    if (eH >= s.harmMax) {
      s.harmMax = eH;
      s.harmWorst = context;
      s.harmWorstValues = { got, ref: harm };
    }
    if (eA >= s.asisMax) {
      s.asisMax = eA;
      s.asisWorst = context;
    }
    s.harmMaxAbs = Math.max(s.harmMaxAbs, finite ? dH : Infinity);
    s.harmMaxRel = Math.max(s.harmMaxRel, finite ? ratio(dH, Math.abs(harm)) : Infinity);
    s.harmRatio = Math.max(s.harmRatio, finite ? ratio(dH, numTolAbs) : Infinity);
    s.asisExcessRatio = Math.max(s.asisExcessRatio, finite ? ratio(Math.max(0, dA - dC), numTolAbs) : Infinity);
    s.causeMax = Math.max(s.causeMax, ratio(dC, scaleAsis));
    const okHarm = finite && dH <= numTolAbs;
    const okAsis = finite && dA <= dC + numTolAbs;
    if (!okHarm) s.harmFailures++;
    if (!okAsis) s.asisFailures++;
    if (!okHarm || !okAsis) {
      s.failures++;
      if (s.failureExamples.length < 5) {
        s.failureExamples.push(
          `${context}: got ${got}, harm ${harm} (|Δ| ${dH.toExponential(2)} > ${numTolAbs.toExponential(2)}: ${!okHarm}), ` +
            `asis ${asis} (|Δ| ${dA.toExponential(2)}, documented causes ${dC.toExponential(2)}: ${!okAsis})`,
        );
      }
    }
    return okHarm && okAsis;
  }

  failing(fixture: string): string[] {
    const out: string[] = [];
    for (const s of this.stats.values()) {
      if (s.fixture === fixture && s.failures > 0) {
        out.push(`${s.fixture} ${s.quantity}: ${s.failures}/${s.rows} rows fail (${s.tolerance}); ${s.failureExamples.join(' | ')}`);
      }
    }
    return out;
  }
}
const rec = new Recorder();

/** relative-measure check: numerical tolerance tol·|harm| */
function checkRel(fixture: string, q: string, tol: number, got: number, harm: number, asis: number, ctx: string): boolean {
  return rec.check(fixture, q, 'relative', { text: `relative ${tol}`, value: tol }, got, harm, asis, tol * Math.abs(harm), Math.abs(harm), Math.abs(asis), ctx);
}
function checkAbs(fixture: string, q: string, tol: number, got: number, harm: number, asis: number, ctx: string): boolean {
  return rec.check(fixture, q, 'absolute', { text: `absolute ${tol}`, value: tol }, got, harm, asis, tol, 1, 1, ctx);
}
function rowContext(r: Row): string {
  const T = num(r, 'T');
  const S = num(r, 'S');
  const flag = typeof r.flag === 'number' ? `flag ${r.flag} ` : '';
  return (
    `id ${String(r.id)} ${flag}${str(r, 'k1k2')}/${resolveKf(str(r, 'kf'), T, S)}/${str(r, 'ks')}/${str(r, 'b')}/` +
    `${str(r, 'pHscale')} T=${T.toFixed(2)} S=${S.toFixed(2)} P=${num(r, 'P_bar').toFixed(1)} bar`
  );
}

// ------------------------------------------------------------------------------------------------------------
// 1. Equilibrium constants and totals as used inside carb()
// ------------------------------------------------------------------------------------------------------------
const CONST_MAP: [string, (k: Constants) => number][] = [
  ['K0', (k) => k.K0],
  ['K1', (k) => k.K1],
  ['K2', (k) => k.K2],
  ['Kb', (k) => k.KB],
  ['Kw', (k) => k.KW],
  ['Ks', (k) => k.KSO4],
  ['Kf_free', (k) => k.KF],
  ['K1p', (k) => k.KP1],
  ['K2p', (k) => k.KP2],
  ['K3p', (k) => k.KP3],
  ['Ksi', (k) => k.KSi],
  ['Kn', (k) => k.KNH4],
  ['Khs', (k) => k.KH2S],
  ['Kspa', (k) => k.KspAragonite],
  ['Kspc', (k) => k.KspCalcite],
  ['TB', (k) => k.totals.borate],
  ['FT', (k) => k.totals.fluoride],
  ['ST', (k) => k.totals.sulfate],
  ['Ca', (k) => k.totals.calcium],
];

describe('seacarb 3.4.3: equilibrium constants used by carb()', () => {
  const table = loadCsv('seacarb_constants.csv');

  it('evaluates every row and matches harmonized seacarb; stock seacarb differs only by the documented causes', () => {
    rec.fixtureRows.set('constants', table.rows.length);
    for (const r of table.rows) {
      const ctx = rowContext(r);
      let k: Constants;
      try {
        k = getConstants({ temperature: num(r, 'T'), salinity: num(r, 'S'), pressure: dbar(r) }, optionsFor(r));
      } catch (e) {
        rec.errors.push(`constants ${ctx}: ${(e as Error).message}`);
        continue;
      }
      for (const [q, get] of CONST_MAP) checkRel('constants', q, TOL.constant, get(k), num(r, `harm.${q}`), num(r, `asis.${q}`), ctx);
    }
    expect(rec.errors.filter((e) => e.startsWith('constants'))).toEqual([]);
    expect(rec.failing('constants')).toEqual([]);
    // K2si (second dissociation of silicic acid) exists only in seacarb (cause k2si): harmonized to 0, not compared
    expect(table.rows.every((r) => num(r, 'harm.K2si') === 0)).toBe(true);
  });

  it('every active cause is documented for its row', () => {
    const bad = table.rows.flatMap((r) => undocumentedCauses('constants', r).map((c) => `${rowContext(r)}: ${c}`));
    expect(bad).toEqual([]);
  });

  it("stock seacarb's TB, TF and Ca are its documented formulas (bor(), calculate_carb())", () => {
    const bad: string[] = [];
    for (const r of table.rows) {
      const t = seacarbTotals(num(r, 'S'), str(r, 'b'));
      for (const [q, v] of [['TB', t.TB], ['TF', t.TF], ['Ca', t.Ca]] as const) {
        const ref = num(r, `asis.${q === 'TF' ? 'FT' : q}`);
        if (Math.abs(v / ref - 1) > 1e-14) bad.push(`${rowContext(r)} ${q}: ${v} vs ${ref}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('reproduces STOCK seacarb at P = 0 with only public overrides (seacarb TB, TF, Ca) where no other cause acts', () => {
    // At P = 0 the remaining active causes of these rows (knh4: Kn is another formulation; k2si: no engine
    // equivalent) concern constants that are excluded here.
    let n = 0;
    const bad: string[] = [];
    for (const r of table.rows) {
      if (num(r, 'P_bar') !== 0) continue;
      if (!activeCauses(r).every((c) => API_EMULABLE.has(c) || c === 'knh4' || c === 'k2si')) continue;
      const t = seacarbTotals(num(r, 'S'), str(r, 'b'));
      const k = getConstants({ temperature: num(r, 'T'), salinity: num(r, 'S'), pressure: 0 }, optionsFor(r), {
        totalBorate: t.TB * 1e6,
        totalFluoride: t.TF * 1e6,
        totalCalcium: t.Ca * 1e6,
      });
      n++;
      for (const [q, get] of CONST_MAP) {
        if (q === 'Kn') continue;
        const ref = num(r, `asis.${q}`);
        if (!(Math.abs(get(k) / ref - 1) <= TOL.constant)) bad.push(`${rowContext(r)} ${q}: ${get(k)} vs ${ref}`);
      }
    }
    expect(n).toBeGreaterThan(100);
    expect(bad).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------------------
// 2. carb(): six input pairs, every shared K1K2 option, pH scales, kf/ks/b variants, P = 0 and P > 0
// ------------------------------------------------------------------------------------------------------------
const STATE_MAP: [string, (s: CarbonateState) => number][] = [
  ['CO2', (s) => s.CO2],
  ['fCO2', (s) => s.fCO2],
  ['pCO2', (s) => s.pCO2],
  ['HCO3', (s) => s.HCO3],
  ['CO3', (s) => s.CO3],
  ['DIC', (s) => s.dic],
  ['ALK', (s) => s.alkalinity],
  ['OmegaAragonite', (s) => s.saturationAragonite],
  ['OmegaCalcite', (s) => s.saturationCalcite],
];

/** Weiss (1974) fugacity factor as coded in seacarb 3.4.3 calculate_carb(): keeps (1 − x)², R = 82.05736 cm³ atm/(K mol). */
function seacarbFugacityFactor(TC: number, x: number, Patm = 1): number {
  const TK = TC + 273.15;
  const B = -1636.75 + 12.0408 * TK - 0.0327957 * TK * TK + 3.16528e-5 * TK * TK * TK;
  return Math.exp((Patm * (B + 2 * (1 - x) ** 2 * (57.7 - 0.118 * TK))) / (82.05736 * TK));
}

describe('seacarb 3.4.3: carb() for the six input pairs', () => {
  const table = loadCsv('seacarb_systems.csv');

  it('covers every input pair, every k1k2 option shared with the engine, the three pH scales and P = 0 and P > 0', () => {
    const seen = (c: string) => new Set(table.rows.map((r) => String(r[c])));
    expect([...seen('flag')].sort()).toEqual(['15', '21', '24', '25', '8', '9']);
    expect([...seen('k1k2')].sort()).toEqual([...Object.keys(K1K2), 'x'].sort());
    expect([...seen('pHscale')].sort()).toEqual(['F', 'SWS', 'T']);
    expect([...seen('kf')].sort()).toEqual(['dg', 'pf', 'x']);
    expect([...seen('ks')].sort()).toEqual(['d', 'k']);
    expect([...seen('b')].sort()).toEqual(['k18', 'l10', 'u74']);
    expect(table.rows.some((r) => num(r, 'P_bar') === 0) && table.rows.some((r) => num(r, 'P_bar') > 0)).toBe(true);
  });

  it('resolves seacarb\'s "x" options as the R script recorded them', () => {
    const bad = table.rows.filter((r) => {
      const T = num(r, 'T');
      const S = num(r, 'S');
      return resolveK1K2(str(r, 'k1k2'), T, S) !== r.k1k2_resolved || resolveKf(str(r, 'kf'), T, S) !== r.kf_resolved;
    });
    expect(bad.map(rowContext)).toEqual([]);
  });

  it('solves every row and matches harmonized seacarb; stock seacarb differs only by the documented causes', () => {
    rec.fixtureRows.set('systems', table.rows.length);
    for (const r of table.rows) {
      const ctx = rowContext(r);
      const [t1, t2] = pairFor(r);
      let s: CarbonateState;
      try {
        s = solve(
          {
            temperature: num(r, 'T'),
            salinity: num(r, 'S'),
            pressure: dbar(r),
            totalPhosphate: num(r, 'Pt'),
            totalSilicate: num(r, 'Sit'),
            par1: { type: t1, value: num(r, 'var1') },
            par2: { type: t2, value: num(r, 'var2') },
          },
          optionsFor(r),
        ).input;
      } catch (e) {
        rec.errors.push(`systems ${ctx}: ${(e as Error).message}`);
        continue;
      }
      checkAbs('systems', 'pH', TOL.pH, s.pH, num(r, 'harm.pH'), num(r, 'asis.pH'), ctx);
      for (const [q, get] of STATE_MAP) checkRel('systems', q, TOL.state, get(s), num(r, `harm.${q}`), num(r, `asis.${q}`), ctx);
    }
    expect(rec.errors.filter((e) => e.startsWith('systems'))).toEqual([]);
    expect(rec.failing('systems')).toEqual([]);
  });

  it('every active cause is documented for its row', () => {
    const bad = table.rows.flatMap((r) => undocumentedCauses('systems', r).map((c) => `${rowContext(r)}: ${c}`));
    expect(bad).toEqual([]);
  });

  it('reproduces STOCK seacarb at P = 0 through the public API alone where only totals and the fugacity convention differ', () => {
    // Engine inputs: seacarb's own TB, TF and Ca (overrides); for pCO2 inputs the fCO2 that seacarb derives from it
    // with its fugacity factor; seacarb's pCO2 output is then the engine's fCO2 divided by that factor.
    let n = 0;
    const bad: string[] = [];
    for (const r of table.rows) {
      if (num(r, 'P_bar') !== 0 || !activeCauses(r).every((c) => API_EMULABLE.has(c))) continue;
      const T = num(r, 'T');
      const t = seacarbTotals(num(r, 'S'), str(r, 'b'));
      const [t1, t2] = pairFor(r);
      const gasIn = t1 === 'pCO2';
      const v1 = num(r, 'var1');
      const s = solve(
        {
          temperature: T,
          salinity: num(r, 'S'),
          pressure: 0,
          totalPhosphate: num(r, 'Pt'),
          totalSilicate: num(r, 'Sit'),
          totalBorate: t.TB * 1e6,
          totalFluoride: t.TF * 1e6,
          totalCalcium: t.Ca * 1e6,
          par1: gasIn ? { type: 'fCO2', value: v1 * seacarbFugacityFactor(T, v1 * 1e-6) } : { type: t1, value: v1 },
          par2: { type: t2, value: num(r, 'var2') },
        },
        optionsFor(r),
      ).input;
      n++;
      const pCO2 = gasIn ? v1 : s.fCO2 / seacarbFugacityFactor(T, s.fCO2 * 1e-6);
      if (!(Math.abs(s.pH - num(r, 'asis.pH')) <= TOL.pH)) bad.push(`${rowContext(r)} pH ${s.pH} vs ${num(r, 'asis.pH')}`);
      const got: [string, number][] = [...STATE_MAP.filter(([q]) => q !== 'pCO2').map(([q, f]) => [q, f(s)] as [string, number]), ['pCO2', pCO2]];
      for (const [q, v] of got) {
        const ref = num(r, `asis.${q}`);
        if (!(Math.abs(v / ref - 1) <= TOL.state)) bad.push(`${rowContext(r)} ${q}: ${v} vs ${ref}`);
      }
    }
    expect(n).toBeGreaterThan(300);
    expect(bad).toEqual([]);
  });

  it("stock seacarb's pCO2/fCO2 is exactly its Weiss (1974) factor with the (1 − xCO2)² term (cause fugacity_xco2)", () => {
    const bad: string[] = [];
    for (const r of table.rows) {
      const flag = num(r, 'flag');
      const fCO2 = num(r, 'asis.fCO2');
      const pCO2 = num(r, 'asis.pCO2');
      // flags 1-15: x = fCO2 (atm); flags 21-25 with gas = "standard": x = the input pCO2 (atm)
      const x = (flag >= 21 ? pCO2 : fCO2) * 1e-6;
      const ratio = fCO2 / pCO2 / seacarbFugacityFactor(num(r, 'T'), x);
      if (Math.abs(ratio - 1) > 1e-13) bad.push(`${rowContext(r)}: ${ratio - 1}`);
    }
    expect(bad).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------------------
// 3. Buffer factors: buffesm() (Egleston et al. 2010) incl. NH4t and HSt, buffer() (Frankignoulle 1994), psi()
// ------------------------------------------------------------------------------------------------------------
/**
 * seacarb -> engine: buffesm γ, β, ω in mol/kg (engine µmol/kg); R = Revelle factor; buffer() PhiD = ∂pH/∂DIC|TA =
 * −1/(ln10·β_DIC), BetaD = ∂ln pCO2/∂ln DIC|TA = Revelle factor, PhiH = ∂pH/∂(strong acid)|DIC = −∂pH/∂TA = 1/(ln10·β_Alk)
 * (β in mol/kg; Frankignoulle 1994, Egleston et al. 2010); psi() = −PiC/PiD = ψ (Frankignoulle et al. 1994).
 */
const BUFFER_MAP: [string, (s: CarbonateState) => number][] = [
  ['gammaDIC', (s) => s.buffers.gammaDIC * 1e-6],
  ['betaDIC', (s) => s.buffers.betaDIC * 1e-6],
  ['omegaDIC', (s) => s.buffers.omegaDIC * 1e-6],
  ['gammaALK', (s) => s.buffers.gammaAlk * 1e-6],
  ['betaALK', (s) => s.buffers.betaAlk * 1e-6],
  ['omegaALK', (s) => s.buffers.omegaAlk * 1e-6],
  ['R', (s) => s.buffers.revelleFactor],
  ['PhiD', (s) => -1 / (Math.LN10 * s.buffers.betaDIC * 1e-6)],
  ['BetaD', (s) => s.buffers.revelleFactor],
  ['PhiH', (s) => 1 / (Math.LN10 * s.buffers.betaAlk * 1e-6)],
  ['psi_buffer', (s) => s.buffers.psi],
  ['psi', (s) => s.buffers.psi],
];

describe('seacarb 3.4.3: buffesm(), buffer() and psi()', () => {
  const table = loadCsv('seacarb_buffers.csv');

  it('covers NH4t > 0, HSt > 0, psi() rows, P = 0 and P > 0', () => {
    expect(table.rows.some((r) => num(r, 'NH4t') > 0)).toBe(true);
    expect(table.rows.some((r) => num(r, 'HSt') > 0)).toBe(true);
    expect(table.rows.some((r) => typeof r['asis.psi'] === 'number')).toBe(true);
    expect(table.rows.some((r) => num(r, 'P_bar') > 0)).toBe(true);
  });

  it('matches harmonized seacarb; stock seacarb differs only by the documented causes', () => {
    rec.fixtureRows.set('buffers', table.rows.length);
    for (const r of table.rows) {
      const ctx = `${rowContext(r)} NH4t=${num(r, 'NH4t').toFixed(1)} HSt=${num(r, 'HSt').toFixed(1)}`;
      const [t1, t2] = pairFor(r);
      let s: CarbonateState;
      try {
        s = solve(
          {
            temperature: num(r, 'T'),
            salinity: num(r, 'S'),
            pressure: dbar(r),
            totalPhosphate: num(r, 'Pt'),
            totalSilicate: num(r, 'Sit'),
            totalAmmonia: num(r, 'NH4t'),
            totalSulfide: num(r, 'HSt'),
            par1: { type: t1, value: num(r, 'var1') },
            par2: { type: t2, value: num(r, 'var2') },
          },
          optionsFor(r),
        ).input;
      } catch (e) {
        rec.errors.push(`buffers ${ctx}: ${(e as Error).message}`);
        continue;
      }
      for (const [q, get] of BUFFER_MAP) {
        const h = r[`harm.${q}`];
        const a = r[`asis.${q}`];
        if (q === 'psi' && h === null && a === null) continue; // psi() only takes b = "u74", no NH4t/HSt
        checkRel('buffers', q, TOL.buffer, get(s), num(r, `harm.${q}`), num(r, `asis.${q}`), ctx);
      }
    }
    expect(rec.errors.filter((e) => e.startsWith('buffers'))).toEqual([]);
    expect(rec.failing('buffers')).toEqual([]);
  });

  it('every active cause is documented for its row', () => {
    const bad = table.rows.flatMap((r) => undocumentedCauses('buffers', r).map((c) => `${rowContext(r)}: ${c}`));
    expect(bad).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------------------
// 4. Uncertainty propagation: errors(method = "ga") per source and in total
// ------------------------------------------------------------------------------------------------------------
const ERR_SOURCE: Record<string, keyof UncertaintySpec | 'total'> = {
  var1: 'par1',
  var2: 'par2',
  K0: 'pK0',
  K1: 'pK1',
  K2: 'pK2',
  Kb: 'pKB',
  Kw: 'pKW',
  Kspa: 'pKspAragonite',
  Kspc: 'pKspCalcite',
  bor: 'totalBorateRel',
  T: 'temperature',
  S: 'salinity',
  total: 'total',
};
const ERR_QUANTITY: Record<string, string> = {
  pH: 'pH',
  CO2: 'CO2',
  fCO2: 'fCO2',
  pCO2: 'pCO2',
  HCO3: 'HCO3',
  CO3: 'CO3',
  DIC: 'dic',
  ALK: 'alkalinity',
  OmegaAragonite: 'saturationAragonite',
  OmegaCalcite: 'saturationCalcite',
};
/** Parses "epK (...) = a, b, ...; eBt = x (relative); eT = y degC; eS = z" from the inputs fixture metadata. */
function errorSpec(meta: string[]): Omit<UncertaintySpec, 'par1' | 'par2'> {
  const line = meta.find((m) => m.startsWith('epK'));
  if (!line) throw new Error('seacarb_errors_inputs.csv: missing epK metadata line');
  const m = /= ([\d., e+-]+); eBt = ([\d.e+-]+) .*; eT = ([\d.e+-]+) degC; eS = ([\d.e+-]+);/.exec(line);
  if (!m) throw new Error(`cannot parse uncertainty metadata: ${line}`);
  const pk = m[1].split(',').map((v) => Number(v.trim()));
  if (pk.length !== 7 || pk.some((v) => !Number.isFinite(v))) throw new Error(`bad epK list: ${m[1]}`);
  return {
    pK0: pk[0],
    pK1: pk[1],
    pK2: pk[2],
    pKB: pk[3],
    pKW: pk[4],
    pKspAragonite: pk[5],
    pKspCalcite: pk[6],
    totalBorateRel: Number(m[2]),
    temperature: Number(m[3]),
    salinity: Number(m[4]),
  };
}

describe('seacarb 3.4.3: errors() (Gaussian propagation, one source at a time and total)', () => {
  const inputs = loadCsv('seacarb_errors_inputs.csv');
  const table = loadCsv('seacarb_errors.csv');
  const spec = errorSpec(inputs.meta);
  const byId = new Map(inputs.rows.map((r) => [num(r, 'id'), r]));

  it('matches harmonized seacarb per component and in total; stock seacarb differs only by the documented causes', () => {
    rec.fixtureRows.set('errors', inputs.rows.length);
    const results = new Map<number, UncertaintyResult>();
    for (const r of inputs.rows) {
      const [t1, t2] = pairFor(r);
      try {
        results.set(
          num(r, 'id'),
          propagateUncertainty(
            {
              temperature: num(r, 'T'),
              salinity: num(r, 'S'),
              pressure: dbar(r),
              totalPhosphate: num(r, 'Pt'),
              totalSilicate: num(r, 'Sit'),
              par1: { type: t1, value: num(r, 'var1') },
              par2: { type: t2, value: num(r, 'var2') },
            },
            optionsFor(r),
            { ...spec, par1: num(r, 'evar1'), par2: num(r, 'evar2') },
          ),
        );
      } catch (e) {
        rec.errors.push(`errors ${rowContext(r)}: ${(e as Error).message}`);
      }
    }
    const totals = new Map<string, Row>();
    for (const r of table.rows) if (r.component === 'total') totals.set(`${String(r.id)}|${String(r.quantity)}`, r);
    for (const r of table.rows) {
      const id = num(r, 'id');
      const u = results.get(id);
      const w = byId.get(id);
      if (!u || !w) continue;
      const comp = str(r, 'component');
      const q = str(r, 'quantity');
      const res = u[ERR_QUANTITY[q]];
      const source = ERR_SOURCE[comp];
      const got = source === 'total' ? res.total : res.components[source];
      const tot = totals.get(`${id}|${q}`);
      if (!tot) throw new Error(`no total for id ${id} ${q}`);
      const harm = num(r, 'harm');
      const asis = num(r, 'asis');
      const numTol = TOL.uncertaintyOfTotal * num(tot, 'harm') + TOL.uncertaintyRelative * Math.abs(harm);
      rec.check(
        'errors',
        comp,
        'of total',
        { text: `|Δ| ≤ ${TOL.uncertaintyOfTotal.toExponential()}·total + ${TOL.uncertaintyRelative.toExponential()}·|component|`, value: TOL.uncertaintyOfTotal },
        got,
        harm,
        asis,
        numTol,
        num(tot, 'harm'),
        num(tot, 'asis'),
        `${rowContext(w)} ${comp}->${q}`,
      );
    }
    expect(rec.errors.filter((e) => e.startsWith('errors'))).toEqual([]);
    expect(rec.failing('errors')).toEqual([]);
  });

  it('every active cause is documented for its row', () => {
    const bad = inputs.rows.flatMap((r) => undocumentedCauses('errors', r).map((c) => `${rowContext(r)}: ${c}`));
    expect(bad).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------------------
// 5. Small conventions: pH-scale conversion, vapour pressure and xCO2 -> pCO2, Patm
// ------------------------------------------------------------------------------------------------------------
describe('seacarb 3.4.3: pHconv(), vapress()/x2pCO2() and the Patm convention', () => {
  const table = loadCsv('seacarb_misc.csv');
  const rows = (kind: string) => table.rows.filter((r) => r.kind === kind);

  it('pHconv() matches the engine pH-scale factors (KSO4, KF at pressure)', () => {
    const ph = rows('pHconv');
    expect(ph.length).toBeGreaterThan(0);
    rec.fixtureRows.set('pHconv', ph.length);
    for (const r of ph) {
      const T = num(r, 'T');
      const S = num(r, 'S');
      const k = getConstants(
        { temperature: T, salinity: S, pressure: dbar(r) },
        {
          k1k2: 'lueker2000',
          kso4: lookup(KS, str(r, 'ks'), 'ks'),
          kf: lookup(KF, str(r, 'kf_resolved'), 'kf'),
          totalBoron: 'uppstrom1974',
          pHScale: 'total',
        },
      );
      expect(resolveKf('x', T, S)).toBe(r.kf_resolved);
      const lgFT = Math.log10(k.freeToTotal); // log10(1 + ST/KS)
      const lgST = Math.log10(k.seawaterToTotal); // log10((1 + ST/KS)/(1 + ST/KS + FT/KF))
      const pH = num(r, 'x');
      // seacarb pHconv flags: 1 SWS->T, 2 F->T, 3 T->SWS, 4 T->F, 5 SWS->F, 6 F->SWS
      const got = [pH - lgST, pH - lgFT, pH + lgST, pH + lgFT, pH + lgFT - lgST, pH - lgFT + lgST][num(r, 'flag') - 1];
      checkAbs('pHconv', `flag ${num(r, 'flag')}`, TOL.pH, got, num(r, 'harm'), num(r, 'asis'), rowContextMisc(r));
    }
    expect(rec.failing('pHconv')).toEqual([]);
  });

  it('atmosphericPCO2 equals x2pCO2 with the Weiss & Price (1980) vapour pressure; seacarb defaults to Dickson et al. (2007)', () => {
    const vp = rows('vapour');
    expect(vp.length).toBeGreaterThan(0);
    rec.fixtureRows.set('vapour', vp.length);
    for (const r of vp) {
      const xCO2 = num(r, 'x');
      const Patm = num(r, 'Patm');
      const got = atmosphericPCO2(xCO2, num(r, 'T'), num(r, 'S'), Patm);
      // harmonized: seacarb x2pCO2 = (Patm - vapress)·xCO2 with vapress(form = "wp1980") (value2)
      const harm = (Patm - num(r, 'value2')) * xCO2;
      checkRel('vapour', 'pCO2 from xCO2', TOL.closedForm, got, harm, num(r, 'asis'), rowContextMisc(r));
    }
    expect(rec.failing('vapour')).toEqual([]);
  });

  it("seacarb's Patm enters only K0 (Weiss 1974 (1 − P)·v̄/RT term, v̄ = 32.3 cm³/mol) and the fugacity factor", () => {
    const pa = rows('patm');
    expect(pa.length).toBeGreaterThan(0);
    const ref = (r: Row) => pa.find((o) => o.T === r.T && o.S === r.S && o.Patm === 1);
    const bad: string[] = [];
    for (const r of pa) {
      const r1 = ref(r);
      if (!r1) throw new Error('missing Patm = 1 reference row');
      const TK = num(r, 'T') + 273.15;
      const Patm = num(r, 'Patm');
      const k0Ratio = num(r, 'value5') / num(r1, 'value5');
      const k0Expected = Math.exp(((1 - Patm) * 32.3) / (82.05736 * TK));
      if (Math.abs(k0Ratio / k0Expected - 1) > TOL.closedForm) bad.push(`K0 ratio ${k0Ratio} vs ${k0Expected}`);
      // speciation from TA and DIC is independent of Patm: same pH and CO2*
      if (num(r, 'asis') !== num(r1, 'asis') || num(r, 'value4') !== num(r1, 'value4')) bad.push(`pH/CO2 depend on Patm at ${rowContextMisc(r)}`);
      // fCO2 = CO2*/K0(Patm); pCO2 = fCO2 / fugacity factor at total pressure Patm
      const fRatio = num(r, 'value2') / num(r1, 'value2');
      if (Math.abs(fRatio * k0Ratio - 1) > TOL.closedForm) bad.push(`fCO2 ratio ${fRatio} vs 1/${k0Ratio}`);
      const ff = seacarbFugacityFactor(num(r, 'T'), num(r, 'value2') * 1e-6, Patm);
      if (Math.abs(num(r, 'value2') / num(r, 'value3') / ff - 1) > TOL.closedForm) bad.push(`fugacity factor at Patm ${Patm}`);
    }
    expect(bad).toEqual([]);
  });
});

function rowContextMisc(r: Row): string {
  const patm = r.Patm === null ? '' : ` Patm=${String(r.Patm)}`;
  return `${String(r.kind)} id ${String(r.id)} T=${String(r.T)} S=${String(r.S)} P=${String(r.P_bar)} bar${patm}`;
}

// ------------------------------------------------------------------------------------------------------------
// 6. Closed-form sizes of the documented causes (from seacarb_causes.csv, computed by seacarb itself)
// ------------------------------------------------------------------------------------------------------------
describe('seacarb 3.4.3: documented causes', () => {
  const causes = loadCsv('seacarb_causes.csv');
  const get = (fixture: string, cause: string, quantity: string): Row => {
    const r = causes.rows.find((c) => c.fixture === fixture && c.cause === cause && c.quantity === quantity);
    if (!r) throw new Error(`no cause row ${fixture}/${cause}/${quantity}`);
    return r;
  };
  /**
   * The CSV holds relative effects |variant − asis|/|asis| computed from two values that each carry ~1e-15 relative
   * round-off (Ca, for instance, is recovered as Ω·Ksp/CO3), so compare them on an absolute scale.
   */
  const close = (a: number, b: number) => Math.abs(a - b) <= 1e-13;

  it('lists only causes the test documents, and every documented cause occurs', () => {
    const ids = new Set(causes.rows.map((r) => str(r, 'cause')));
    expect([...ids].filter((c) => !(c in CAUSE_APPLIES))).toEqual([]);
    expect(Object.keys(CAUSE_APPLIES).filter((c) => !ids.has(c))).toEqual([]);
  });

  it('calcium: Ω and Ca differ by exactly 1 − 40.078/40.087 (atomic weight of Ca)', () => {
    const expected = 1 - 40.078 / 40.087;
    expect(close(num(get('constants', 'total_calcium', 'Ca'), 'max_rel'), expected)).toBe(true);
    for (const q of ['OmegaAragonite', 'OmegaCalcite']) {
      const r = get('systems', 'total_calcium', q);
      expect(close(num(r, 'max_rel'), expected)).toBe(true);
      expect(num(r, 'affected_rows')).toBe(num(r, 'rows'));
    }
  });

  it('fluoride: TF differs by exactly 18.9984/18.998 − 1 (atomic weight of F)', () => {
    // engine TF = 6.7e-5·Cl/18.998, seacarb 6.7e-5·Cl/18.9984: (engine − seacarb)/seacarb = 18.9984/18.998 − 1
    expect(close(num(get('constants', 'total_fluoride', 'FT'), 'max_rel'), 18.9984 / 18.998 - 1)).toBe(true);
  });

  it('boron: u74 and l10 differ by the rounding of the mg/kg coefficient; k18 by the published Kuliński (2018) fit', () => {
    // seacarb u74 0.1284 mg/kg·S / 10.811 g/mol; engine 0.0004157·S/35 mol/kg (Uppström 1974 as in CO2SYS)
    expect(close(num(get('constants', 'boron_u74', 'TB'), 'max_rel'), (0.0004157 / 35) / (0.1284e-3 / 10.811) - 1)).toBe(true);
    // seacarb l10 0.1336 mg/kg·S / 10.811; engine 0.0004326·S/35 (Lee et al. 2010, B/Cl = 0.2414 mg/g)
    expect(close(num(get('constants', 'boron_l10', 'TB'), 'max_rel'), (0.0004326 / 35) / (0.1336e-3 / 10.811) - 1)).toBe(true);
    // k18: seacarb (11.405 S + 11.869), engine (10.838 S + 13.821) umol/kg: largest relative gap on the grid's S range
    const grid = loadCsv('seacarb_constants.csv').rows.filter((r) => r.b === 'k18').map((r) => num(r, 'S'));
    const worst = Math.max(...grid.map((S) => Math.abs((10.838 * S + 13.821) / (11.405 * S + 11.869) - 1)));
    expect(close(num(get('constants', 'boron_k18', 'TB'), 'max_rel'), worst)).toBe(true);
  });

  it('Khoo et al. (1977) KSO4: the missing molality conversion is exactly the factor (1 − 0.001005 S)', () => {
    const S = loadCsv('seacarb_constants.csv').rows.filter((r) => r.ks === 'k').map((r) => num(r, 'S'));
    expect(close(num(get('constants', 'khoo_molality', 'Ks'), 'max_rel'), 0.001005 * Math.max(...S))).toBe(true);
  });
});

// ------------------------------------------------------------------------------------------------------------
// 7. seacarb's own k1k2 / kf logic: the engine options 'seacarb_auto', 'millero2010_seacarb', 'waters2014_seacarb'
//    and KF 'seacarb_auto' against seacarb's k1k2 = "x", "m10", "w14" and kf = "x" (seacarb_native_*.csv). There,
//    harm.* = stock seacarb with only the general causes switched; the fit selection and switching are seacarb's.
// ------------------------------------------------------------------------------------------------------------
const NATIVE_K1K2: Record<string, K1K2Option> = { x: 'seacarb_auto', m10: 'millero2010_seacarb', w14: 'waters2014_seacarb' };
const NATIVE_KF: Record<string, KFOption> = { x: 'seacarb_auto', pf: 'perez_fraga1987', dg: 'dickson_riley1979' };
/** seacarb's own choice, from the method attributes of K1()/Kf(), as the engine option evaluated */
const SEACARB_USED_K1K2: Record<string, K1K2Option> = { l: 'lueker2000', w14: 'waters2014_seacarb', m10: 'millero2010_seacarb' };
const SEACARB_USED_KF: Record<string, KFOption> = { pf: 'perez_fraga1987', dg: 'dickson_riley1979' };
/** The only causes harmonized in the native fixtures (boron rounding, F/Ca atomic weights, fugacity term, R). */
const GENERAL_CAUSES = ['boron_u74', 'boron_l10', 'total_fluoride', 'total_calcium', 'fugacity_xco2', 'gas_constant'];
/** Constants compared in seacarb_native_constants.csv (NH4+, H2S and K2si are other options, omitted there). */
const NATIVE_CONST_MAP = CONST_MAP.filter(([q]) => q !== 'Kn' && q !== 'Khs');

function nativeOptions(r: Row): EngineOptions {
  return {
    k1k2: lookup(NATIVE_K1K2, str(r, 'k1k2'), 'k1k2'),
    kf: lookup(NATIVE_KF, str(r, 'kf'), 'kf'),
    kso4: lookup(KS, str(r, 'ks'), 'ks'),
    totalBoron: lookup(BORON, str(r, 'b'), 'b'),
    pHScale: lookup(SCALE, str(r, 'pHscale'), 'pHscale'),
  };
}
function nativeContext(r: Row): string {
  const flag = typeof r.flag === 'number' ? `flag ${r.flag} ` : '';
  return (
    `id ${String(r.id)} ${flag}${str(r, 'k1k2')}->${str(r, 'k1k2_seacarb')}/${str(r, 'kf')}->${str(r, 'kf_seacarb')}/` +
    `${str(r, 'b')}/${str(r, 'pHscale')} T=${num(r, 'T')} S=${num(r, 'S')} P=${num(r, 'P_bar').toFixed(2)} bar`
  );
}

describe("seacarb 3.4.3: seacarb's own k1k2 = 'x', 'm10', 'w14' and kf = 'x' (engine seacarb options)", () => {
  const sys = loadCsv('seacarb_native_systems.csv');
  const con = loadCsv('seacarb_native_constants.csv');
  const conditions = (r: Row) => ({ temperature: num(r, 'T'), salinity: num(r, 'S'), pressure: dbar(r) });

  it('covers S 2–40 below and above 19, T 0–38 outside 2–35 °C, the three scales, P = 0 and P > 0, both outcomes of each switch', () => {
    for (const t of [sys, con]) {
      const rows = t.rows;
      expect(new Set(rows.map((r) => str(r, 'k1k2')))).toEqual(new Set(['x', 'm10', 'w14']));
      expect(new Set(rows.map((r) => str(r, 'pHscale')))).toEqual(new Set(['T', 'SWS', 'F']));
      expect(rows.some((r) => num(r, 'P_bar') === 0) && rows.some((r) => num(r, 'P_bar') > 0)).toBe(true);
      expect(rows.some((r) => num(r, 'S') < 10) && rows.some((r) => num(r, 'S') < 19) && rows.some((r) => num(r, 'S') >= 19)).toBe(true);
      expect(rows.some((r) => num(r, 'T') < 2) && rows.some((r) => num(r, 'T') > 35)).toBe(true);
      for (const [code, used] of [['l', 'x'], ['w14', 'x']]) {
        expect(rows.some((r) => r.k1k2 === used && r.k1k2_seacarb === code), `k1k2 x -> ${code}`).toBe(true);
      }
      expect(new Set(rows.filter((r) => r.kf === 'x').map((r) => str(r, 'kf_seacarb')))).toEqual(new Set(['pf', 'dg']));
      for (const scale of ['T', 'SWS', 'F']) {
        for (const k of ['m10', 'w14']) {
          expect(rows.some((r) => r.k1k2 === k && r.pHscale === scale && num(r, 'P_bar') === 0), `${k} ${scale} P=0`).toBe(true);
        }
      }
    }
    // the exact switch limits are rows of their own
    const b = sys.rows.filter((r) => r.part === 'N3_boundaries').map((r) => `${num(r, 'T')}|${num(r, 'S')}`);
    for (const p of ['2|30', '35|30', '10|30', '33|30', '20|19', '20|43', '20|10', '20|40']) expect(b).toContain(p);
  });

  it("the engine resolves 'seacarb_auto' exactly as seacarb's K1()/Kf() did on every row (incl. the switch limits)", () => {
    const bad: string[] = [];
    for (const r of [...sys.rows, ...con.rows]) {
      const o = resolveOptions(conditions(r), nativeOptions(r));
      if (o.k1k2 !== lookup(SEACARB_USED_K1K2, str(r, 'k1k2_seacarb'), 'k1k2 method')) bad.push(`${nativeContext(r)}: k1k2 ${o.k1k2}`);
      if (o.kf !== lookup(SEACARB_USED_KF, str(r, 'kf_seacarb'), 'kf method')) bad.push(`${nativeContext(r)}: kf ${o.kf}`);
    }
    expect(bad).toEqual([]);
  });

  it('constants as used inside carb(): equal to seacarb with the general causes harmonized; stock differs by them only', () => {
    rec.fixtureRows.set('native constants', con.rows.length);
    for (const r of con.rows) {
      const ctx = nativeContext(r);
      let k: Constants;
      try {
        k = getConstants(conditions(r), nativeOptions(r));
      } catch (e) {
        rec.errors.push(`native constants ${ctx}: ${(e as Error).message}`);
        continue;
      }
      for (const [q, get] of NATIVE_CONST_MAP) {
        checkRel('native constants', q, TOL.constant, get(k), num(r, `harm.${q}`), num(r, `asis.${q}`), ctx);
      }
    }
    expect(rec.errors.filter((e) => e.startsWith('native constants'))).toEqual([]);
    expect(rec.failing('native constants')).toEqual([]);
  });

  it('carb() for the six input pairs: equal to harmonized seacarb; stock seacarb differs by the general causes only', () => {
    rec.fixtureRows.set('native systems', sys.rows.length);
    for (const r of sys.rows) {
      const ctx = nativeContext(r);
      const [t1, t2] = pairFor(r);
      let s: CarbonateState;
      try {
        s = solve(
          {
            ...conditions(r),
            totalPhosphate: num(r, 'Pt'),
            totalSilicate: num(r, 'Sit'),
            par1: { type: t1, value: num(r, 'var1') },
            par2: { type: t2, value: num(r, 'var2') },
          },
          nativeOptions(r),
        ).input;
      } catch (e) {
        rec.errors.push(`native systems ${ctx}: ${(e as Error).message}`);
        continue;
      }
      checkAbs('native systems', 'pH', TOL.pH, s.pH, num(r, 'harm.pH'), num(r, 'asis.pH'), ctx);
      for (const [q, get] of STATE_MAP) checkRel('native systems', q, TOL.state, get(s), num(r, `harm.${q}`), num(r, `asis.${q}`), ctx);
    }
    expect(rec.errors.filter((e) => e.startsWith('native systems'))).toEqual([]);
    expect(rec.failing('native systems')).toEqual([]);
  });

  it('only the general causes are active, each where documented', () => {
    const bad: string[] = [];
    for (const [kind, t] of [['systems', sys], ['constants', con]] as const) {
      for (const r of t.rows) {
        for (const c of activeCauses(r)) if (!GENERAL_CAUSES.includes(c)) bad.push(`${nativeContext(r)}: ${c} is not a general cause`);
        for (const c of undocumentedCauses(kind, r)) bad.push(`${nativeContext(r)}: ${c} not documented for this row`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('reproduces STOCK seacarb at P = 0 through the public API alone (seacarb TB, TF, Ca and fugacity factor)', () => {
    const bad: string[] = [];
    let n = 0;
    for (const r of con.rows) {
      if (num(r, 'P_bar') !== 0) continue;
      const t = seacarbTotals(num(r, 'S'), str(r, 'b'));
      const k = getConstants(conditions(r), nativeOptions(r), { totalBorate: t.TB * 1e6, totalFluoride: t.TF * 1e6, totalCalcium: t.Ca * 1e6 });
      n++;
      for (const [q, get] of NATIVE_CONST_MAP) {
        const ref = num(r, `asis.${q}`);
        if (!(Math.abs(get(k) / ref - 1) <= TOL.constant)) bad.push(`${nativeContext(r)} ${q}: ${get(k)} vs ${ref}`);
      }
    }
    for (const r of sys.rows) {
      if (num(r, 'P_bar') !== 0) continue;
      const T = num(r, 'T');
      const t = seacarbTotals(num(r, 'S'), str(r, 'b'));
      const [t1, t2] = pairFor(r);
      const gasIn = t1 === 'pCO2';
      const v1 = num(r, 'var1');
      const s = solve(
        {
          ...conditions(r),
          totalPhosphate: num(r, 'Pt'),
          totalSilicate: num(r, 'Sit'),
          totalBorate: t.TB * 1e6,
          totalFluoride: t.TF * 1e6,
          totalCalcium: t.Ca * 1e6,
          par1: gasIn ? { type: 'fCO2', value: v1 * seacarbFugacityFactor(T, v1 * 1e-6) } : { type: t1, value: v1 },
          par2: { type: t2, value: num(r, 'var2') },
        },
        nativeOptions(r),
      ).input;
      n++;
      const pCO2 = gasIn ? v1 : s.fCO2 / seacarbFugacityFactor(T, s.fCO2 * 1e-6);
      if (!(Math.abs(s.pH - num(r, 'asis.pH')) <= TOL.pH)) bad.push(`${nativeContext(r)} pH ${s.pH} vs ${num(r, 'asis.pH')}`);
      const got: [string, number][] = [...STATE_MAP.filter(([q]) => q !== 'pCO2').map(([q, f]) => [q, f(s)] as [string, number]), ['pCO2', pCO2]];
      for (const [q, v] of got) {
        const ref = num(r, `asis.${q}`);
        if (!(Math.abs(v / ref - 1) <= TOL.state)) bad.push(`${nativeContext(r)} ${q}: ${v} vs ${ref}`);
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(bad).toEqual([]);
  });

  it("the default preset is exactly seacarb's defaults (k1k2 'x', kf 'x', ks 'd', b 'u74', total scale)", () => {
    expect(CONSTANT_PRESETS[0].id).toBe('seacarb_default');
    expect(CONSTANT_PRESETS[0].options).toEqual(nativeOptions({ k1k2: 'x', kf: 'x', ks: 'd', b: 'u74', pHscale: 'T' }));
    expect(DEFAULT_OPTIONS).toEqual(CONSTANT_PRESETS[0].options);
    // tomasetti2023_seacarb = carb(k1k2 = "m10", kf = "dg", ks = "d", b = "l10", pHscale = "T")
    expect(CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023_seacarb')!.options).toEqual(
      nativeOptions({ k1k2: 'm10', kf: 'dg', ks: 'd', b: 'l10', pHscale: 'T' }),
    );
  });
});

// ------------------------------------------------------------------------------------------------------------
// Summary (printed; numbers quoted in docs/VALIDATION.md, "seacarb") and validation/report_seacarb.json
// ------------------------------------------------------------------------------------------------------------
/**
 * Report sections: recorder fixture → report key. The Validation tab's seacarb view (src/ui/modules/validation/
 * SeacarbView.tsx, SEACARB_REPORT_SECTIONS) lists the same keys; tests/ui.validation.logic.test.ts checks that.
 */
const REPORT_SECTIONS: [fixture: string, key: string][] = [
  ['constants', 'constants'],
  ['systems', 'systems'],
  ['buffers', 'buffers'],
  ['errors', 'errors'],
  ['pHconv', 'pHconv'],
  ['vapour', 'vapour'],
  ['native constants', 'nativeConstants'],
  ['native systems', 'nativeSystems'],
];

/** Quantity group of a recorded comparison (the report's `kind`). */
function reportKind(fixture: string, quantity: string): string {
  if (fixture === 'constants' || fixture === 'native constants') return 'constant';
  if (fixture === 'systems' || fixture === 'native systems') return quantity === 'pH' ? 'pH' : 'state';
  if (fixture === 'buffers') return 'buffer';
  if (fixture === 'errors') return 'uncertainty';
  if (fixture === 'pHconv') return 'pH';
  return 'conversion';
}

/** Name (with its describe path) and final state of every test of this file. */
function testStates(tasks: readonly RunnerTask[], path = ''): { name: string; state: string }[] {
  const out: { name: string; state: string }[] = [];
  for (const t of tasks) {
    const name = path ? `${path} > ${t.name}` : t.name;
    if (t.type === 'test') out.push({ name, state: t.result?.state ?? t.mode });
    else out.push(...testStates(t.tasks, name));
  }
  return out;
}

/** Writes validation/report_seacarb.json (see the header); skipped when a test of this file did not run. */
function writeReport(tasks: readonly RunnerTask[]): void {
  const tests = testStates(tasks);
  const notRun = tests.filter((t) => t.state !== 'pass' && t.state !== 'fail');
  if (notRun.length > 0) {
    console.info(`validation/report_seacarb.json not written: ${notRun.length} of ${tests.length} tests of this file did not run.`);
    return;
  }
  const known = new Set(REPORT_SECTIONS.map(([f]) => f));
  const unknown = [...new Set([...rec.stats.values()].map((s) => s.fixture))].filter((f) => !known.has(f));
  const sectionList: [string, string][] = [...REPORT_SECTIONS, ...unknown.map((f): [string, string] => [f, f])];
  const sections: Record<string, unknown> = {};
  let comparisons = 0;
  let failures = 0;
  for (const [fixture, key] of sectionList) {
    const quantities: Record<string, unknown> = {};
    for (const s of rec.stats.values()) {
      if (s.fixture !== fixture) continue;
      comparisons += s.rows;
      failures += s.failures;
      const w = s.harmWorstValues;
      const wAbs = w ? Math.abs(w.got - w.ref) : 0;
      quantities[s.quantity] = {
        kind: reportKind(s.fixture, s.quantity),
        tolerance: s.toleranceValue,
        toleranceText: s.tolerance,
        measure: s.measure,
        rows: s.rows,
        maxAbs: s.harmMaxAbs,
        maxRel: s.harmMaxRel,
        maxError: s.harmMax,
        maxRatio: s.harmRatio,
        worst: w ? { ref: w.ref, got: w.got, abs: wAbs, rel: w.ref !== 0 ? wAbs / Math.abs(w.ref) : wAbs === 0 ? 0 : Infinity, context: s.harmWorst } : null,
        // rows outside check 1 (engine vs harmonized seacarb); failuresEither also counts check 2
        failures: s.harmFailures,
        failuresEither: s.failures,
        failureExamples: s.failureExamples,
        stock: {
          maxError: s.asisMax,
          worstContext: s.asisWorst,
          causeMax: s.causeMax,
          unexplainedRatio: s.asisExcessRatio,
          failures: s.asisFailures,
        },
      };
    }
    sections[key] = { fixtureRows: rec.fixtureRows.get(fixture) ?? null, quantities, solveErrors: rec.errors.filter((e) => e.startsWith(`${fixture} `)) };
  }
  const failedTests = tests.filter((t) => t.state === 'fail').map((t) => t.name);
  const report = {
    generatedBy: 'tests/engine.seacarb.test.ts',
    generatedAt: new Date().toISOString(),
    reference: 'seacarb 3.4.3 (R) via validation/seacarb_reference.R: harmonized and stock seacarb',
    tolerances: {
      constants: `relative ≤ ${TOL.constant} vs harmonized seacarb (constants and salt totals)`,
      pH: `absolute ≤ ${TOL.pH} vs harmonized seacarb (carb() pH and pHconv())`,
      state: `relative ≤ ${TOL.state} vs harmonized seacarb (CO2*, fCO2, pCO2, HCO3, CO3, DIC, TA, Ω)`,
      buffers: `relative ≤ ${TOL.buffer} vs harmonized seacarb (buffesm(), buffer(), psi())`,
      uncertainty: `|Δ| ≤ ${TOL.uncertaintyOfTotal.toExponential()} × total uncertainty + ${TOL.uncertaintyRelative.toExponential()} × |component| vs harmonized seacarb (errors())`,
      conversion: `relative ≤ ${TOL.closedForm} vs harmonized seacarb (x2pCO2() with the Weiss & Price 1980 vapour pressure)`,
      stockSeacarb:
        '|engine − stock seacarb| ≤ |stock − harmonized seacarb| (the documented causes in that row, as seacarb computes them) + the numerical tolerance, per row and quantity',
    },
    kindLabels: {
      constant: 'Equilibrium constants and salt totals',
      pH: 'pH',
      state: 'CO₂*, fCO₂, pCO₂, HCO₃⁻, CO₃²⁻, DIC, TA, Ω',
      buffer: 'Buffer factors, Revelle factor, ΦD, βD, ΦH, ψ',
      uncertainty: 'Uncertainty components and totals',
      conversion: 'xCO₂ → pCO₂',
    },
    summary: { comparisons, failures, allWithinTolerance: failures === 0 && rec.errors.length === 0, solveErrors: rec.errors.length },
    tests: { total: tests.length, passed: tests.length - failedTests.length, failed: failedTests.length, failedNames: failedTests },
    ...sections,
  };
  // JSON has no Infinity: a non-finite number is written as a string ("Infinity"), which the tab reads back.
  const json = JSON.stringify(report, (_k, v: unknown) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v), 2);
  mkdirSync(dirname(REPORT), { recursive: true });
  // Write, then rename, so a reader (the dev server, a test reading the report) never sees a half-written file.
  const tmp = `${REPORT}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, json);
    renameSync(tmp, REPORT);
  } catch {
    rmSync(tmp, { force: true });
    writeFileSync(REPORT, json);
  }
}

// Vitest reads the first argument of a hook as fixtures and requires a destructuring pattern; the file is the second.
afterAll(({}, file) => {
  const fmt = (x: number) => (x === 0 ? '0' : x.toExponential(1));
  const lines = [
    '| fixture | quantity | rows | measure | vs harmonized (max) | vs stock seacarb (max) | worst stock-seacarb row |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const s of rec.stats.values()) {
    lines.push(
      `| ${s.fixture} | ${s.quantity} | ${s.rows} | ${s.measure} | ${fmt(s.harmMax)} | ${fmt(s.asisMax)} | ${s.asisWorst} |`,
    );
  }
  const causes = loadCsv('seacarb_causes.csv');
  lines.push('', '| fixture | cause | quantity | affected rows | max effect (abs) | max effect (rel) |', '|---|---|---|---|---|---|');
  for (const r of causes.rows) {
    if (num(r, 'affected_rows') === 0) continue;
    lines.push(
      `| ${String(r.fixture)} | ${String(r.cause)} | ${String(r.quantity)} | ${String(r.affected_rows)}/${String(r.rows)} | ` +
        `${fmt(num(r, 'max_abs'))} | ${fmt(num(r, 'max_rel'))} |`,
    );
  }
  console.log(['seacarb 3.4.3 comparison summary', ...lines].join('\n'));
  writeReport(file.tasks);
});
