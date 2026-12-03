/**
 * Validation targets that exercise the engine (Module 1), the process lab (Module 2) and the box model (Module 3):
 * docs/SCIENCE_SYNTHESIS.md section E (E1–E26, the computable ones; E4, E16 and E18–E21 belong to the reef model and
 * are in src/validation/reefTargets.ts) plus the H27 check of seacarb's native Millero (2010) fit.
 *
 * Where each expected value comes from (every check's note says which one is used and gives the other):
 *  - Published values ([P] printed in a table or text, [F] read from a figure) are used as printed. The synthesis
 *    tolerance is used, widened where noted to half a unit of the last printed digit (a value printed as 8.03 cannot
 *    be checked to ±0.001).
 *  - Values the synthesis computed with seacarb 3.4.3 ([C]) or an extractor derived ([D]) are replaced by a
 *    PyCO2SYS 1.8.3.4 recomputation with the same constants (validation/pyco2sys_extra.py →
 *    validation/fixtures/pyco2sys_extra_targets.json), as the synthesis requires before [C] values are frozen
 *    (section E ground rules; H-B item 10). The synthesis value stays in the note. Exceptions, where PyCO2SYS has no
 *    equivalent or the synthesis value itself is being cross-checked: seacarb's native total-scale Millero (2010)
 *    fit (E11b, H27) and the derived columns of the synthesis' Table 5 copy (E1c).
 *  - Tolerance boundaries are inclusive, with a 1e-9 relative allowance for binary round-off (e.g. 3.42 − 2·1.82
 *    against −0.21 ± 0.01).
 *
 * Status (synthesis E): R = reproduced target, P = published target with unstated constants, X = cross-check or
 * diagnostic (not a pass/fail target). Air–sea fluxes follow the app-wide sign: positive = CO₂ INTO the water.
 * Nothing here is fitted: every actual value is computed by the engine, the process registry or the box model.
 */
import pyTargetsJson from '../../validation/fixtures/pyco2sys_extra_targets.json';
import { TOMASETTI_TABLE5 } from '../data/tomasetti2023';
import {
  atmosphericPCO2,
  dicAtPCO2,
  getConstants,
  isocapnicSlope,
  seawaterDensity,
  solve,
  stateFromTADIC,
  type CarbonateState,
  type Conditions,
  type EngineOptions,
  type Nutrients,
  type ParamType,
} from '../engine';
import { CONSTANT_PRESETS } from '../engine/presets';
import { runBox } from '../models/box';
import {
  addDeltas,
  airCO2,
  airSeaCO2Flux,
  applyProcess,
  chemistry,
  CM_PER_HOUR_TO_M_PER_DAY,
  CONCENTRATION_FIELDS,
  equilibrate,
  equilibrationTimescale,
  fastChemistry,
  getProcess,
  makeWaterState,
  mixWaters,
  parseReaction,
  processDeltas,
  schmidtCO2,
  speciesInfo,
  type Atmosphere,
  type Deltas,
  type Equation,
  type WaterState,
} from '../processes';
import { check, type TargetCheck, type ValidationTarget } from './types';

// =====================================================================================================================
// Reference recomputation (PyCO2SYS) and shared helpers
// =====================================================================================================================

type Num = Record<string, number>;
interface PyZeebe {
  V2: Num;
  V3: Num;
  V3overV2Omega: number;
  V4: Num;
  V5: Num;
  V6: Num;
  V7: Num;
  V8: Num;
}
interface PyTargets {
  meta: { PyCO2SYS: string; generator: string };
  E1: { rows: (Num & { event: string; site: string })[] };
  E2: Num;
  E3: { afterCalcification: Num; afterRespiration: Num };
  E5: { states: Num[]; dicOpen397: number[]; initialPCO2: number; psiFiniteAtInitialPCO2: number; psiFiniteAt397: number; psiInstantaneous: number };
  E6: Num;
  E7: { inflow: Num; outflow: Num };
  E9: Num & { atDF9_9: Num };
  E10: Num;
  E11: { lueker: PyZeebe; millero2010: PyZeebe; mojicaPrieto2002: PyZeebe };
  E13: Record<'pernetInitial' | 'l4' | 'scMean420' | 'zeebeFig1' | 'sc0910', Num>;
  E15: {
    vectors: Record<'a' | 'b' | 'c' | 'd', number[]>;
    pco2Runs: Record<string, Num>;
    pHRuns: Record<string, number>;
    nbs75ToTotal: number;
    total75ToNBS: number;
    v11: Num;
    v12: Num;
  };
  E24: { states: Record<string, Num>; scMean420: Num; l4: Num };
  E25: { dic0: number; cases: Record<'calcification' | 'plusNitrate' | 'plusAmmonium', Num> };
  E26: Num;
}

const PY = pyTargetsJson as unknown as PyTargets;
const PYV = `PyCO2SYS ${PY.meta.PyCO2SYS}`;
const PYFILE = 'validation/fixtures/pyco2sys_extra_targets.json';

function preset(id: string): EngineOptions {
  const p = CONSTANT_PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown constant preset "${id}".`);
  return { ...p.options };
}

/** Constant sets used by the targets (engine presets; see ENGINE_TARGET_INFO for their sources). */
const OPT = {
  /** "As Tomasetti et al. (2023), CO2SYS-style" (CO2SYS-M10, Lee boron) */
  t23: preset('tomasetti2023'),
  /** "As Tomasetti et al. (2023), seacarb 'm10'" (seacarb's native total-scale fit) */
  t23seacarb: preset('tomasetti2023_seacarb'),
  /** seacarb 3.4.3 defaults (at the targets' T and S: Lueker 2000, Perez & Fraga 1987 KF, Uppström boron) */
  seacarb: preset('seacarb_default'),
  /** CO2SYS / PyCO2SYS defaults (Lueker 2000, Dickson & Riley KF, Uppström boron) */
  co2sys: preset('co2sys_default'),
  /** CO2SYS defaults with Millero (2010) K1, K2 (CO2SYS-style) */
  co2sysM10: { ...preset('co2sys_default'), k1k2: 'millero2010' } as EngineOptions,
  /** seacarb defaults with k1k2 = "m10" (seacarb's native total-scale fit) */
  seacarbM10: { ...preset('seacarb_default'), k1k2: 'millero2010_seacarb' } as EngineOptions,
};

/** Compact significant-figure formatting for notes. */
function g(v: number | undefined, sig = 6): string {
  if (v === undefined || v === null || Number.isNaN(v)) return 'n/a';
  if (!Number.isFinite(v)) return String(v);
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-4 || a >= 1e7)) return v.toExponential(sig - 1);
  return String(Number(v.toPrecision(sig)));
}

function join(...parts: (string | undefined | false)[]): string | undefined {
  const s = parts.filter((p): p is string => typeof p === 'string' && p.length > 0).join(' ');
  return s.length > 0 ? s : undefined;
}

/** Relative allowance for binary round-off at an inclusive tolerance boundary. */
const BOUNDARY = 1e-9;

/** check() with an inclusive boundary (see header). */
function mk(
  quantity: string,
  expected: number,
  actual: number,
  tolerance: number,
  mode: 'abs' | 'rel' = 'abs',
  unit?: string,
  note?: string,
): TargetCheck {
  const c = check(quantity, expected, actual, tolerance, mode, unit, note);
  if (!c.pass && Number.isFinite(actual)) {
    const err = mode === 'abs' ? Math.abs(actual - expected) : Math.abs(actual - expected) / Math.max(Math.abs(expected), 1e-300);
    c.pass = err <= tolerance * (1 + BOUNDARY) + 1e-15;
  }
  return c;
}

/** Half a unit of the last printed digit of a number written as text ("8.03" → 0.005, "1886" → 0.5). */
function halfUnit(text: string): number {
  const t = text.trim();
  const i = t.indexOf('.');
  const decimals = i < 0 ? 0 : t.length - i - 1;
  return 0.5 * Math.pow(10, -decimals);
}

/**
 * A printed value: expected = the printed number; tolerance = max(stated, half its last digit), absolute. The note
 * says when the tolerance had to be widened.
 */
function printed(quantity: string, text: string, actual: number, stated: number, unit?: string, note?: string): TargetCheck {
  const value = Number(text.replace('−', '-'));
  const half = halfUnit(text.replace('−', '-'));
  const tol = Math.max(stated, half);
  const widened = half > stated ? `Printed as ${text}: tolerance ±${g(half)} (half its last digit) instead of the stated ±${g(stated)}.` : '';
  return mk(quantity, value, actual, tol, 'abs', unit, join(note, widened));
}

const pubNote = (py?: number, sig = 6, extra?: string): string =>
  join(`Expected: published value.`, py !== undefined ? `${PYV}: ${g(py, sig)}.` : undefined, extra) as string;
const pyNote = (synthesis: string, extra?: string): string =>
  join(`Expected: ${PYV} recomputation (${PYFILE}); synthesis value ${synthesis}.`, extra) as string;

/** Count of failing inputs etc. */
const count = (xs: boolean[]): number => xs.filter(Boolean).length;

/** Atmosphere (1 atm) whose air is in equilibrium with water of the given pCO₂ at T and S: xCO₂ = pCO₂/(1 − pH₂O). */
function atmosphereForPCO2(pCO2: number, temperature: number, salinity: number): Atmosphere {
  return { xCO2: pCO2 / atmosphericPCO2(1, temperature, salinity, 1), pressureAtm: 1 };
}

/** Solve from any two parameters at P = 0. */
function solve2(t1: ParamType, v1: number, t2: ParamType, v2: number, c: Conditions, o: EngineOptions, n: Nutrients = {}): CarbonateState {
  return solve({ ...n, temperature: c.temperature, salinity: c.salinity, pressure: c.pressure ?? 0, par1: { type: t1, value: v1 }, par2: { type: t2, value: v2 } }, o).input;
}

/** Maximise f on [lo, hi] (unimodal) by golden-section search. */
function goldenMax(f: (x: number) => number, lo: number, hi: number, tol = 1e-10): number {
  const r = (Math.sqrt(5) - 1) / 2;
  let a = lo;
  let b = hi;
  let c = b - r * (b - a);
  let d = a + r * (b - a);
  let fc = f(c);
  let fd = f(d);
  for (let i = 0; i < 300 && b - a > tol; i++) {
    if (fc > fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - r * (b - a);
      fc = f(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + r * (b - a);
      fd = f(d);
    }
  }
  return (a + b) / 2;
}

/** Root of f on [lo, hi] by bisection (f(lo) and f(hi) must differ in sign). */
function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  let fa = f(a);
  if (fa * f(b) > 0) throw new Error(`bisect: no sign change on [${lo}, ${hi}].`);
  for (let i = 0; i < 300 && b - a > 1e-13 * Math.max(1, Math.abs(b)); i++) {
    const m = 0.5 * (a + b);
    const fm = f(m);
    if (fm > 0 === fa > 0) {
      a = m;
      fa = fm;
    } else {
      b = m;
    }
  }
  return 0.5 * (a + b);
}

/** TA and DIC change of a balanced reaction, per `per` units of extent, from the species table (Wolf-Gladrow 2007). */
function equationDeltas(eq: Equation): { alkalinity: number; dic: number; calcium: number } {
  let alkalinity = 0;
  let dic = 0;
  let calcium = 0;
  const add = (terms: Equation['reactants'], sign: number) => {
    for (const t of terms) {
      const info = speciesInfo(t);
      alkalinity += sign * t.coef * info.taWeight;
      if (info.field === 'dic') dic += sign * t.coef;
      if (info.field === 'calciumExcess') calcium += sign * t.coef;
    }
  };
  add(eq.products, 1);
  add(eq.reactants, -1);
  return { alkalinity: alkalinity / eq.per, dic: dic / eq.per, calcium: calcium / eq.per };
}

/** Largest |a_f − b_f| over every water-state concentration field. */
function maxFieldDifference(a: Deltas, b: Deltas): number {
  return Math.max(...CONCENTRATION_FIELDS.map((f) => Math.abs(a[f] - b[f])));
}

const CH2O = { C: 1, N: 0, P: 0, zC: 0 };

// ---- shared waters ---------------------------------------------------------------------------------------------
/** Hooper et al. (2025) Table 1, L4 annual mean (also the Halloran et al. 2025 stand-in, ext:cdr_mrv A3b). */
const L4 = { temperature: 12.53, salinity: 35.03, alkalinity: 2325.17, dic: 2095.78 };
const l4Water = (): WaterState => makeWaterState(L4);
/** DOCCS outflow, 90 % DIC removal at constant TA (Hooper et al. 2025 Table 1). */
const L4_OUTFLOW_DIC = 209.58;
/** Shinnecock control (SC) summer mean (ext:tomasetti A3.5 [D]). */
const SC_MEAN = { temperature: 25.3, salinity: 28.8, alkalinity: 2098.2 };

/** Synthesis E1 derived columns (Ω_aragonite [D] seacarb, Revelle factor [D], ψ in situ [D]), Table 5 row order. */
const E1_DERIVED: [omegaAr: string, rf: string, psi: string][] = [
  ['1.345', '15.73', '0.829'], ['1.052', '16.77', '0.860'], ['1.084', '16.62', '0.856'],
  ['2.623', '10.52', '0.674'], ['2.460', '10.93', '0.691'], ['2.447', '10.95', '0.692'],
  ['2.662', '10.90', '0.686'], ['2.591', '10.92', '0.688'], ['2.307', '11.65', '0.716'],
  ['1.915', '13.21', '0.764'], ['1.111', '16.36', '0.849'], ['1.423', '15.07', '0.814'],
  ['0.843', '17.53', '0.890'], ['0.657', '17.35', '0.911'], ['0.672', '17.37', '0.908'],
  ['0.773', '17.68', '0.895'], ['0.535', '16.70', '0.926'], ['0.641', '17.30', '0.912'],
  ['0.817', '17.60', '0.890'], ['0.846', '17.57', '0.886'], ['0.776', '17.60', '0.895'],
  ['1.477', '14.93', '0.811'], ['1.558', '14.54', '0.801'], ['1.395', '15.18', '0.818'],
  ['0.515', '17.04', '0.925'], ['0.661', '17.80', '0.903'], ['0.593', '17.55', '0.912'],
];

/** Table 5 states with a given constant set. */
function table5States(options: EngineOptions): CarbonateState[] {
  return TOMASETTI_TABLE5.map((r) => stateFromTADIC(r.alkalinity, r.dic, { temperature: r.temperature, salinity: r.salinity, pressure: 0 }, {}, options));
}

const rowTag = (i: number): string => `${TOMASETTI_TABLE5[i].site} ${TOMASETTI_TABLE5[i].event} EDT`;

// =====================================================================================================================
// E1: Tomasetti et al. (2023) Table 5
// =====================================================================================================================
const E1: ValidationTarget = {
  id: 'E1',
  title: 'Tomasetti et al. (2023) Table 5: pH_T, pCO₂, CO₃²⁻ and Ω_calcite of 27 samples',
  module: 'engine',
  status: 'R',
  source:
    'Tomasetti et al. (2023) Glob. Change Biol. 29:6572–6590, Table 5, p.11 (6582); docs/SCIENCE_SYNTHESIS.md E1 (tolerances ext:tomasetti A6 M1.1)',
  description:
    'Inputs: TA, DIC, S and T of the 27 samples as printed; P = 0; no nutrients. Constants: preset "As Tomasetti et al. (2023), ' +
    'CO2SYS-style" (Millero 2010 K1, K2 as CO2SYS computes them, Dickson 1990 KSO₄, Dickson & Riley 1979 KF, Lee et al. 2010 ' +
    'boron, Mucci 1983 Ksp, Ca from S). Expected: the printed outputs. Tolerances: pH ±0.006; pCO₂ ±0.1 µatm or ±0.01 % (the ' +
    'larger); CO₃²⁻ ±0.06 µmol/kg; Ω ±0.006.',
  run() {
    const out: TargetCheck[] = [];
    const rows = PY.E1.rows;
    const differ = TOMASETTI_TABLE5.map((r, i) => {
      const p = rows[i];
      return !p || p.alkalinity !== r.alkalinity || p.dic !== r.dic || p.salinity !== r.salinity || p.temperature !== r.temperature || p.site !== r.site;
    });
    out.push(
      mk('PyCO2SYS fixture inputs equal src/data/tomasetti2023.ts (rows that differ)', 0, count(differ) + Math.abs(rows.length - TOMASETTI_TABLE5.length), 0, 'abs', 'rows', `Consistency of ${PYFILE} with the data module.`),
    );
    table5States(OPT.t23).forEach((s, i) => {
      const r = TOMASETTI_TABLE5[i];
      const p = rows[i];
      const tag = rowTag(i);
      out.push(mk(`pH_T ${tag}`, r.printed.pHTotal, s.pHTotal, 0.006, 'abs', 'total scale', pubNote(p?.pH_total, 6)));
      out.push(mk(`pCO₂ ${tag}`, r.printed.pCO2, s.pCO2, Math.max(0.1, 1e-4 * r.printed.pCO2), 'abs', 'µatm', pubNote(p?.pCO2, 7, 'Tolerance: the larger of ±0.1 µatm and ±0.01 %.')));
      out.push(mk(`CO₃²⁻ ${tag}`, r.printed.CO3, s.CO3, 0.06, 'abs', 'µmol/kg', pubNote(p?.carbonate, 6)));
      out.push(mk(`Ω_calcite ${tag}`, r.printed.omegaCalcite, s.saturationCalcite, 0.006, 'abs', undefined, pubNote(p?.saturation_calcite, 5)));
    });
    return out;
  },
};

const E1B: ValidationTarget = {
  id: 'E1b',
  title: 'Table 5 summary statistics: Ω < 1 counts, Ω_aragonite ranges, pH_NBS − pH_T, Revelle factor and ψ ranges',
  module: 'engine',
  status: 'R',
  source:
    'Tomasetti et al. (2023) p.14 (Ω_cal < 1 in 4 samples); team critique CRIT G5b-6a, G2-6, G7-5a, G5b-5 (ext:critique M1-V2–V4); ψ range ext:tomasetti A3.5, ext:critique §5 [D]; docs/SCIENCE_SYNTHESIS.md E1',
  description:
    'Same 27 samples and constants as E1. Counts and ranges over all samples; pH_NBS from pH_SWS with the Takahashi et al. (1982) ' +
    'activity coefficient (as PyCO2SYS, which the critique used). Ranges printed to the shown digits; ψ is the in-situ value (pCO₂ ' +
    'held at the sample value), not ψ at atmospheric pCO₂.',
  run() {
    const s = table5States(OPT.t23);
    const out: TargetCheck[] = [];
    const rows = PY.E1.rows;
    out.push(mk('samples with Ω_calcite < 1', 4, count(s.map((x) => x.saturationCalcite < 1)), 0, 'abs', 'samples', pubNote(count(rows.map((r) => r.saturation_calcite < 1)))));
    out.push(mk('samples with Ω_aragonite < 1', 12, count(s.map((x) => x.saturationAragonite < 1)), 0, 'abs', 'samples', pubNote(count(rows.map((r) => r.saturation_aragonite < 1)))));
    const ranges: [site: string, lo: string, hi: string][] = [
      ['SC', '0.52', '2.66'],
      ['SR1', '0.53', '2.59'],
      ['SR2', '0.59', '2.45'],
    ];
    for (const [site, lo, hi] of ranges) {
      const idx = TOMASETTI_TABLE5.map((r, i) => (r.site === site ? i : -1)).filter((i) => i >= 0);
      const v = idx.map((i) => s[i].saturationAragonite);
      const pv = idx.map((i) => rows[i].saturation_aragonite);
      out.push(printed(`Ω_aragonite minimum, ${site}`, lo, Math.min(...v), 0, undefined, pubNote(Math.min(...pv), 5)));
      out.push(printed(`Ω_aragonite maximum, ${site}`, hi, Math.max(...v), 0, undefined, pubNote(Math.max(...pv), 5)));
    }
    const at0615 = TOMASETTI_TABLE5.map((r, i) => (r.event === '7/27 06:15' ? i : -1)).filter((i) => i >= 0);
    const printed0615 = ['0.84', '0.66', '0.67'];
    at0615.forEach((i, k) => out.push(printed(`Ω_aragonite ${rowTag(i)}`, printed0615[k], s[i].saturationAragonite, 0, undefined, pubNote(rows[i].saturation_aragonite, 5))));
    const nbs = s.map((x) => x.pHNBS - x.pHTotal);
    const pnbs = rows.map((r) => r.pH_nbs_minus_total);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    out.push(printed('pH_NBS − pH_T, minimum', '0.137', Math.min(...nbs), 0, 'pH', pubNote(Math.min(...pnbs), 5)));
    out.push(printed('pH_NBS − pH_T, maximum', '0.148', Math.max(...nbs), 0, 'pH', pubNote(Math.max(...pnbs), 5)));
    out.push(printed('pH_NBS − pH_T, mean', '0.143', mean(nbs), 0, 'pH', pubNote(mean(pnbs), 5)));
    const rf = s.map((x) => x.buffers.revelleFactor);
    const prf = rows.map((r) => r.revelle_factor);
    out.push(printed('Revelle factor, minimum', '10.5', Math.min(...rf), 0, undefined, pubNote(Math.min(...prf), 5, 'Synthesis [D] 10.52.')));
    out.push(printed('Revelle factor, maximum', '17.8', Math.max(...rf), 0, undefined, pubNote(Math.max(...prf), 5, 'Synthesis [D] 17.80.')));
    const psi = s.map((x) => x.buffers.psi);
    const ppsi = rows.map((r) => r.psi);
    out.push(mk('ψ in situ, minimum', Math.min(...ppsi), Math.min(...psi), 0.002, 'abs', 'mol/mol', pyNote('0.674 [D]; [C] 0.674')));
    out.push(mk('ψ in situ, maximum', Math.max(...ppsi), Math.max(...psi), 0.002, 'abs', 'mol/mol', pyNote('0.926 [D]; [C] 0.927')));
    return out;
  },
};

const E1C: ValidationTarget = {
  id: 'E1c',
  title: "Cross-check of the synthesis' derived Table 5 columns (Ω_aragonite, Revelle factor, ψ in situ)",
  module: 'engine',
  status: 'X',
  source: 'docs/SCIENCE_SYNTHESIS.md E1 table, columns Ω_ar [D] (ext:critique M1-V1, seacarb 3.4.3), RF [D] (ext:tomasetti A3.5), ψ in situ [D] (ext:critique M1-V1, seacarb psi())',
  description:
    "Same samples and constants as E1. Expected: the synthesis' derived values (computed by extractors, not published). Tolerance: " +
    "half the last digit plus the documented seacarb convention differences (docs/VALIDATION.md, seacarb causes): seacarb's Ω is " +
    '2.25e-4 higher (Ca atomic weight 40.078 vs 40.087) and up to 1e-4 higher with b = "l10" (boron coefficient rounding); seacarb ' +
    'psi() always uses Uppström boron (≤ 0.001 in ψ here, ext:critique §5).',
  run() {
    const s = table5States(OPT.t23);
    const rows = PY.E1.rows;
    const out: TargetCheck[] = [];
    s.forEach((x, i) => {
      const [oa, rf, psi] = E1_DERIVED[i];
      const tag = rowTag(i);
      out.push(
        mk(`Ω_aragonite ${tag}`, Number(oa), x.saturationAragonite, halfUnit(oa) + 3.25e-4 * Number(oa), 'abs', undefined, `Expected: synthesis [D] (seacarb). ${PYV}: ${g(rows[i].saturation_aragonite, 5)}.`),
      );
      out.push(mk(`Revelle factor ${tag}`, Number(rf), x.buffers.revelleFactor, halfUnit(rf), 'abs', undefined, `Expected: synthesis [D]. ${PYV}: ${g(rows[i].revelle_factor, 5)}.`));
      out.push(
        mk(`ψ in situ ${tag}`, Number(psi), x.buffers.psi, halfUnit(psi) + 0.001, 'abs', 'mol/mol', `Expected: synthesis [D] (seacarb psi(), Uppström boron). ${PYV} (Lee boron): ${g(rows[i].psi, 5)}.`),
      );
    });
    return out;
  },
};

// =====================================================================================================================
// E2: nutrient sensitivity of Table 5
// =====================================================================================================================
const E2: ValidationTarget = {
  id: 'E2',
  title: 'Table 5 with 20 µmol/kg silicate and 2 µmol/kg phosphate: mean change in pH_T and Ω_calcite',
  module: 'engine',
  status: 'R',
  source: 'Team critique CRIT G5a-12 (ext:critique M1-V5); docs/SCIENCE_SYNTHESIS.md E2',
  description:
    'The 27 Table 5 samples (constants as E1) solved again from the same TA and DIC with total silicate 20 and total phosphate ' +
    '2 µmol/kg (Tomasetti et al. measured no nutrients); mean of (with − without) over the samples.',
  run() {
    const base = table5States(OPT.t23);
    const withN = TOMASETTI_TABLE5.map((r) =>
      stateFromTADIC(r.alkalinity, r.dic, { temperature: r.temperature, salinity: r.salinity, pressure: 0 }, { totalSilicate: 20, totalPhosphate: 2 }, OPT.t23),
    );
    const mean = (f: (i: number) => number) => TOMASETTI_TABLE5.reduce((a, _r, i) => a + f(i), 0) / TOMASETTI_TABLE5.length;
    const dpH = mean((i) => withN[i].pHTotal - base[i].pHTotal);
    const dOm = mean((i) => withN[i].saturationCalcite - base[i].saturationCalcite);
    return [
      mk('mean ΔpH_T (with − without nutrients)', -0.0071, dpH, 0.0005, 'abs', 'pH', pubNote(PY.E2.mean_dpH, 4)),
      mk('mean ΔΩ_calcite (with − without nutrients)', -0.031, dOm, 0.002, 'abs', undefined, pubNote(PY.E2.mean_dOmegaCalcite, 4)),
    ];
  },
};

// =====================================================================================================================
// E3: calcification then respiration path from SC to SR1 (7/27 02:30 EDT)
// =====================================================================================================================
const E3: ValidationTarget = {
  id: 'E3',
  title: 'T23 7/27 02:30 EDT: SC water minus 41.15 µmol/kg CaCO₃ (closed), then +45.21 µmol/kg respired C, lands on SR1',
  module: 'processes',
  status: 'R',
  source: 'ext:tomasetti A6 M2.3 [D]; docs/SCIENCE_SYNTHESIS.md E3 ([C] 7.721 / 894.8 / 2.30); SR1 printed in T23 Table 5 p.11',
  description:
    'Start: SC (TA 2146.1, DIC 1996.69, S 29.60, T 24.986). Process lab: CaCO₃ precipitation ×41.15 (registry vector −2, −1), ' +
    'evaluated at SC S and T; then C-only aerobic respiration ×45.21 (TA-neutral) evaluated at SR1 S 29.68, T 24.708. Constants ' +
    'as E1. Ω is evaluated with Ca from salinity, as in the source (the note gives Ω with the 41.15 µmol/kg Ca removed). O₂ ' +
    'starts at 200 µmol/kg (it does not enter the carbonate chemistry). Tolerances ±0.002 pH, ±0.5 µatm, ±0.01 Ω.',
  run() {
    const o = OPT.t23;
    const sc = makeWaterState({ temperature: 24.986, salinity: 29.6, alkalinity: 2146.1, dic: 1996.69, oxygen: 200 });
    const calc = applyProcess(sc, 'caco3_precipitation', 41.15, o);
    const cA = stateFromTADIC(calc.alkalinity, calc.dic, { temperature: calc.temperature, salinity: calc.salinity, pressure: 0 }, {}, o);
    const cATracked = chemistry(calc, o);
    const resp = applyProcess(calc, 'respiration_ammonium', 45.21, o, CH2O);
    const atSR1 = { ...resp, temperature: 24.708, salinity: 29.68 };
    const cB = stateFromTADIC(atSR1.alkalinity, atSR1.dic, { temperature: atSR1.temperature, salinity: atSR1.salinity, pressure: 0 }, {}, o);
    const sr1 = TOMASETTI_TABLE5.find((r) => r.site === 'SR1' && r.event === '7/27 02:30');
    if (!sr1) throw new Error('E3: SR1 7/27 02:30 not found in Table 5.');
    const pa = PY.E3.afterCalcification;
    const pb = PY.E3.afterRespiration;
    return [
      mk('TA after calcification', 2063.8, calc.alkalinity, 1e-9, 'abs', 'µmol/kg', 'Expected: 2146.1 − 2 × 41.15 (synthesis E3).'),
      mk('DIC after calcification', 1955.54, calc.dic, 1e-9, 'abs', 'µmol/kg', 'Expected: 1996.69 − 41.15 (synthesis E3).'),
      mk('pH_T after calcification (closed)', pa.pH_total, cA.pHTotal, 0.002, 'abs', 'total scale', pyNote('7.721 ([D] and [C])')),
      mk('pCO₂ after calcification (closed)', pa.pCO2, cA.pCO2, 0.5, 'abs', 'µatm', pyNote('894.9 [D]; [C] 894.8')),
      mk('Ω_calcite after calcification (closed)', pa.saturation_calcite, cA.saturationCalcite, 0.01, 'abs', undefined, pyNote('2.30', `With the Ca removed by calcification tracked: Ω_calcite ${g(cATracked.saturationCalcite, 4)}.`)),
      mk('TA after respiration = SR1 printed TA', sr1.alkalinity, atSR1.alkalinity, 1e-9, 'abs', 'µmol/kg', 'C-only respiration does not change TA.'),
      mk('DIC after respiration = SR1 printed DIC', sr1.dic, atSR1.dic, 1e-9, 'abs', 'µmol/kg', 'Expected: SR1 DIC (T23 Table 5).'),
      mk('pH_T at SR1 S and T', pb.pH_total, cB.pHTotal, 0.002, 'abs', 'total scale', pyNote('7.583 [D]', `SR1 printed: ${sr1.printed.pHTotal}.`)),
      mk('pCO₂ at SR1 S and T', pb.pCO2, cB.pCO2, 0.5, 'abs', 'µatm', pyNote('1264.4 [D]', `SR1 printed: ${sr1.printed.pCO2}.`)),
      mk('Ω_calcite at SR1 S and T', pb.saturation_calcite, cB.saturationCalcite, 0.01, 'abs', undefined, pyNote('1.71 [D]', `SR1 printed: ${sr1.printed.omegaCalcite}.`)),
    ];
  },
};

// =====================================================================================================================
// E5: Pernet et al. (2025) Table A1
// =====================================================================================================================
const E5: ValidationTarget = {
  id: 'E5',
  title: 'Pernet et al. (2025) Table A1: calcification and dissolution of 100 µmol/kg, closed and re-equilibrated with 397 µatm',
  module: 'processes',
  status: 'R',
  source: 'Pernet et al. (2025) Rev. Aquaculture 17:e12954, p.12 Table A1 and Appendix A; docs/SCIENCE_SYNTHESIS.md E5',
  description:
    '15 °C, S 35, P 0; seacarb default constants (Pernet does not state its constants; seacarb 3.3.3 is cited). Printed states ' +
    '(TA, DIC) = (2300, 2080), (2100, 1980), (2100, 1909), (2500, 2180), (2500, 2250) solved as printed. Process path: CaCO₃ ' +
    'precipitation or dissolution ×100 from (2300, 2080), then closed-system re-equilibration with air at 397 µatm (taken as pCO₂; ' +
    'Pernet does not say how xCO₂ was converted); ψ re-equilibrates to the initial water\'s own pCO₂ (its definition). ' +
    'Tolerances: pH ±0.005; pCO₂ ±1.5 µatm (open rows have rounded DIC); species and DIC ±1 µmol/kg; ψ to the printed 2 decimals.',
  run() {
    const o = OPT.seacarb;
    const c = { temperature: 15, salinity: 35, pressure: 0 };
    const states: [label: string, ta: number, dic: number, pH: string, pCO2: string, hco3: string, co3: string][] = [
      ['initial (2300, 2080)', 2300, 2080, '8.05', '397', '1907', '159'],
      ['calcification, closed (2100, 1980)', 2100, 1980, '7.83', '638', '1862', '94'],
      ['calcification, open (2100, 1909)', 2100, 1909, '8.01', '397', '1759', '135'],
      ['dissolution, closed (2500, 2180)', 2500, 2180, '8.20', '284', '1940', '230'],
      ['dissolution, open (2500, 2250)', 2500, 2250, '8.08', '397', '2052', '184'],
    ];
    const out: TargetCheck[] = [];
    states.forEach(([label, ta, dic, pH, pCO2, hco3, co3], i) => {
      const s = stateFromTADIC(ta, dic, c, {}, o);
      const p = PY.E5.states[i];
      out.push(printed(`pH_T, ${label}`, pH, s.pHTotal, 0.005, 'total scale', pubNote(p.pH_total, 5)));
      out.push(printed(`pCO₂, ${label}`, pCO2, s.pCO2, 1.5, 'µatm', pubNote(p.pCO2, 5)));
      out.push(printed(`HCO₃⁻, ${label}`, hco3, s.HCO3, 1, 'µmol/kg', pubNote(p.bicarbonate, 6)));
      out.push(printed(`CO₃²⁻, ${label}`, co3, s.CO3, 1, 'µmol/kg', pubNote(p.carbonate, 5)));
    });
    const w0 = makeWaterState({ temperature: 15, salinity: 35, alkalinity: 2300, dic: 2080 });
    const atm = atmosphereForPCO2(397, 15, 35);
    const calc = applyProcess(w0, 'caco3_precipitation', 100, o);
    const calcOpen = equilibrate(calc, atm, o);
    const diss = applyProcess(w0, 'caco3_dissolution', 100, o);
    const dissOpen = equilibrate(diss, atm, o);
    const s0 = chemistry(w0, o);
    const s1 = chemistry(calc, o);
    // ψ by definition holds pCO₂ at the initial water's own value (Frankignoulle et al. 1994)
    const calcOwn = equilibrate(calc, atmosphereForPCO2(s0.pCO2, 15, 35), o);
    out.push(printed('ΔpCO₂ of calcification, closed', '241', s1.pCO2 - s0.pCO2, 1.5, 'µatm', pubNote(PY.E5.states[1].pCO2 - PY.E5.states[0].pCO2, 5)));
    out.push(printed('ΔpH_T of calcification, closed', '-0.22', s1.pHTotal - s0.pHTotal, 0.005, 'pH', pubNote(PY.E5.states[1].pH_total - PY.E5.states[0].pH_total, 4)));
    out.push(printed('DIC after calcification + re-equilibration (397 µatm)', '1909', calcOpen.state.dic, 1, 'µmol/kg', pubNote(PY.E5.dicOpen397[0], 6)));
    out.push(printed('DIC after dissolution + re-equilibration (397 µatm)', '2250', dissOpen.state.dic, 1, 'µmol/kg', pubNote(PY.E5.dicOpen397[1], 6)));
    out.push(printed('total ΔDIC of calcification + re-equilibration', '-171', calcOpen.state.dic - w0.dic, 1, 'µmol/kg', pubNote(PY.E5.dicOpen397[0] - 2080, 5)));
    const psiFinite = (w0.dic - 100 - calcOwn.state.dic) / 100;
    out.push(
      printed(
        'ψ, finite 100 µmol/kg step, pCO₂ held at the initial value (CO₂ released per CaCO₃)',
        '0.71',
        psiFinite,
        0.005,
        'mol/mol',
        pubNote(
          PY.E5.psiFiniteAtInitialPCO2,
          4,
          `The initial water is at ${g(s0.pCO2, 5)} µatm; re-equilibrating to exactly 397 µatm instead gives ${g((w0.dic - 100 - calcOpen.state.dic) / 100, 4)} (${PYV}: ${g(PY.E5.psiFiniteAt397, 4)}), and Pernet's 0.71 comes from DIC printed to 1 µmol/kg. Instantaneous ψ ${g(PY.E5.psiInstantaneous, 4)} (E13).`,
        ),
      ),
    );
    out.push(printed('CO₂ uptake after dissolution (+ = into the water)', '70', dissOpen.uptake, 1, 'µmol/kg', pubNote(PY.E5.dicOpen397[1] - 2180, 5, 'Pernet prints 70 (Table A1) and 71 (text).')));
    return out;
  },
};

// =====================================================================================================================
// E6: Pernet et al. (2025) speciation statements
// =====================================================================================================================
const E6: ValidationTarget = {
  id: 'E6',
  title: 'Pernet et al. (2025): DIC speciation at pH_T 8.1 and the change from 280 to 420 µatm at TA 2300',
  module: 'engine',
  status: 'R',
  source: 'Pernet et al. (2025) p.2 and p.4; docs/SCIENCE_SYNTHESIS.md E6 (ext:bivalve_debate A-3, V-A2, V-A3)',
  description:
    '15 °C, S 35, seacarb default constants. (a) pH_T 8.1 with DIC 2000 (fractions do not depend on DIC). (b) TA 2300 at pCO₂ 280 ' +
    'and 420 µatm (Pernet gives ppm; taken as µatm, as in the synthesis). "Anthropogenic share" = 1 − HCO₃⁻(280)/HCO₃⁻(420). ' +
    'Tolerance ±0.1 percentage point, widened to half the last digit where Pernet prints whole percentages.',
  run() {
    const o = OPT.seacarb;
    const c = { temperature: 15, salinity: 35 };
    const a = solve2('dic', 2000, 'pH', 8.1, c, o);
    const b280 = solve2('alkalinity', 2300, 'pCO2', 280, c, o);
    const b420 = solve2('alkalinity', 2300, 'pCO2', 420, c, o);
    const p = PY.E6;
    const pct = (x: number) => 100 * x;
    return [
      printed('HCO₃⁻ share of DIC at pH_T 8.1', '90.9', pct(a.HCO3 / a.dic), 0.1, '%', pubNote(pct(p.fractionHCO3_pH81), 4)),
      printed('CO₃²⁻ share of DIC at pH_T 8.1', '8.5', pct(a.CO3 / a.dic), 0.1, '%', pubNote(pct(p.fractionCO3_pH81), 4)),
      printed('CO₂* share of DIC at pH_T 8.1', '0.6', pct(a.CO2 / a.dic), 0.1, '%', pubNote(pct(p.fractionCO2_pH81), 3)),
      printed('HCO₃⁻ share of DIC, TA 2300, 280 µatm', '89.5', pct(b280.HCO3 / b280.dic), 0.1, '%', pubNote(pct(p.hco3Share280), 4)),
      printed('HCO₃⁻ share of DIC, TA 2300, 420 µatm', '92', pct(b420.HCO3 / b420.dic), 0.1, '%', pubNote(pct(p.hco3Share420), 4)),
      printed('rise of CO₂(aq), 280 → 420 µatm', '50', pct(b420.CO2 / b280.CO2 - 1), 0.1, '%', pubNote(pct(p.co2Rise), 4)),
      printed('rise of HCO₃⁻, 280 → 420 µatm', '7', pct(b420.HCO3 / b280.HCO3 - 1), 0.1, '%', pubNote(pct(p.hco3Rise), 3)),
      printed('anthropogenic share of HCO₃⁻ at 420 µatm ("about 6 %")', '6', pct(1 - b280.HCO3 / b420.HCO3), 0.1, '%', pubNote(pct(p.anthropogenicHCO3Share), 3)),
    ];
  },
};

// =====================================================================================================================
// E7–E10: Hooper et al. (2025) and Halloran et al. (2025)
// =====================================================================================================================
const E7: ValidationTarget = {
  id: 'E7',
  title: 'Hooper et al. (2025) Table 1: L4 inflow and the DOCCS outflow after 90 % DIC removal',
  module: 'engine',
  status: 'R',
  source: 'Hooper et al. (2025) Front. Clim. 7:1528951, p.4 Table 1; docs/SCIENCE_SYNTHESIS.md E7 (H16: the "pCO₂" column is fCO₂)',
  description:
    'S 35.03, 12.53 °C, P 0; inflow TA 2325.17, DIC 2095.78; outflow TA 2325.17, DIC 209.58; seacarb default constants (Hooper ' +
    'does not state them; seacarb 3.3.0 is cited; Lee 2010 boron would not reproduce: pH 8.0968). The printed "pCO₂" is compared ' +
    'with fCO₂. Tolerances: pH ±0.005 (inflow), ±0.006 (outflow); outflow HCO₃⁻ ±0.06; other species ±0.1 %; fCO₂ ±0.5 %.',
  run() {
    const o = OPT.seacarb;
    const c = { temperature: L4.temperature, salinity: L4.salinity };
    const inn = stateFromTADIC(L4.alkalinity, L4.dic, c, {}, o);
    const outf = stateFromTADIC(L4.alkalinity, L4_OUTFLOW_DIC, c, {}, o);
    const pi = PY.E7.inflow;
    const po = PY.E7.outflow;
    return [
      printed('inflow pH_T', '8.1', inn.pHTotal, 0.005, 'total scale', pubNote(pi.pH_total, 5, 'Printed with one decimal.')),
      mk('inflow HCO₃⁻', 1917.65, inn.HCO3, 0.001, 'rel', 'µmol/kg', pubNote(pi.bicarbonate, 7)),
      mk('inflow CO₃²⁻', 164.14, inn.CO3, 0.001, 'rel', 'µmol/kg', pubNote(pi.carbonate, 6)),
      mk('inflow "pCO₂" column vs fCO₂', 346.01, inn.fCO2, 0.005, 'rel', 'µatm', pubNote(pi.fCO2, 6, `pCO₂ itself is ${g(inn.pCO2, 6)} µatm (${PYV}: ${g(pi.pCO2, 6)}).`)),
      mk('outflow pH_T', 10.91, outf.pHTotal, 0.006, 'abs', 'total scale', pubNote(po.pH_total, 6, 'Kw convention matters above pH ≈ 10 (ext:cdr_mrv B6).')),
      mk('outflow HCO₃⁻', 3.75, outf.HCO3, 0.06, 'abs', 'µmol/kg', pubNote(po.bicarbonate, 5)),
      mk('outflow CO₃²⁻', 205.83, outf.CO3, 0.001, 'rel', 'µmol/kg', pubNote(po.carbonate, 6)),
      printed('outflow "pCO₂" column vs fCO₂', '0.001', outf.fCO2, 0, 'µatm', pubNote(po.fCO2, 4, 'Printed with one significant digit.')),
    ];
  },
};

/** L4 ambient water mixed with the DOCCS outflow at a dilution factor DF (parts ambient per part discharge). */
function l4Mix(DF: number): WaterState {
  const amb = l4Water();
  const outflow = { ...amb, dic: L4_OUTFLOW_DIC };
  return mixWaters(outflow, amb, 1 / (1 + DF));
}

const E8: ValidationTarget = {
  id: 'E8',
  title: 'Hooper et al. (2025) Table 2: DIC of the outflow diluted with ambient water',
  module: 'processes',
  status: 'R',
  source: 'Hooper et al. (2025) p.6 Table 2; docs/SCIENCE_SYNTHESIS.md E8 and B6 rule 1',
  description:
    'Process lab mixing by mass: 1 kg of outflow (DIC 209.58) with DF kg of ambient L4 water (DIC 2095.78), DF = 0.1, 1, 10, 100, ' +
    '1000; TA 2325.17 in both. Expected: the printed DIC (exact to its last digit); TA unchanged; the DIC deficit per kg of ' +
    'discharge (1886.2 µmol) conserved at every DF.',
  run() {
    const cases: [number, string][] = [
      [0.1, '381.05'],
      [1, '1152.68'],
      [10, '1924.31'],
      [100, '2077.1'],
      [1000, '2093.9'],
    ];
    const out: TargetCheck[] = [];
    for (const [DF, dic] of cases) {
      const m = l4Mix(DF);
      out.push(printed(`DIC at DF ${DF}`, dic, m.dic, 0, 'µmol/kg', 'Expected: published value (rounded to its last digit).'));
      out.push(mk(`TA at DF ${DF}`, L4.alkalinity, m.alkalinity, 1e-9, 'abs', 'µmol/kg', 'TA is the same in both end-members.'));
      out.push(mk(`DIC deficit × (1 + DF) at DF ${DF}`, 1886.2, (L4.dic - m.dic) * (1 + DF), 1e-8, 'abs', 'µmol per kg of discharge', 'Mixing conserves deficit × mass (synthesis B6 rule 1).'));
    }
    return out;
  },
};

const E9: ValidationTarget = {
  id: 'E9',
  title: 'Hooper et al. (2025) Fig. 4: carbonate chemistry along the dilution line before gas exchange',
  module: 'processes',
  status: 'R',
  source: 'Hooper et al. (2025) p.6 Fig. 4 [F] (digitised, ext:cdr_mrv B3); threshold DFs ext:cdr_mrv D2 [D]; docs/SCIENCE_SYNTHESIS.md E9',
  description:
    'Mixtures of E8 (process lab mixing) solved with seacarb default constants, no gas exchange. Peak CO₃²⁻ and Ω by golden-section ' +
    'search over DF; threshold DFs by bisection. Figure-read values ±2 % (pH read from the figure ±0.02: 2 % of a pH value would be ' +
    '±0.17); threshold DFs [D] are replaced by the PyCO2SYS recomputation (±2 %).',
  run() {
    const o = OPT.seacarb;
    const at = (DF: number) => fastChemistry(l4Mix(DF), o);
    const lnPeak = goldenMax((x) => at(Math.exp(x)).CO3, Math.log(0.05), Math.log(20));
    const dfPeak = Math.exp(lnPeak);
    const peak = at(dfPeak);
    const d99 = at(9.9);
    const amb = at(1e9);
    const ambient = fastChemistry(l4Water(), o);
    const p = PY.E9;
    const q = p.atDF9_9;
    const root = (f: (DF: number) => number, lo: number, hi: number) => Math.exp(bisect((x) => f(Math.exp(x)), Math.log(lo), Math.log(hi)));
    const rel2 = 0.02;
    return [
      mk('peak Ω_calcite along the dilution line', 19.6, peak.saturationCalcite, rel2, 'rel', undefined, pubNote(p.peakOmegaCalcite, 5, 'Figure read 19.6 (digitised 19.56); synthesis 19.5–19.6.')),
      mk('peak Ω_aragonite', 12.5, peak.saturationAragonite, rel2, 'rel', undefined, pubNote(p.peakOmegaAragonite, 5)),
      mk('peak CO₃²⁻', 820, peak.CO3, rel2, 'rel', 'µmol/kg', pubNote(p.peakCarbonate, 5)),
      mk('DF at the peak', 0.695, dfPeak, rel2, 'rel', 'kg ambient per kg discharge', pubNote(p.dfAtPeak, 4, 'Figure read 0.69 (CO₃²⁻, Ω_ar) and 0.70 (Ω_cal): expected the midpoint.')),
      mk('pH_T at DF 9.9', 8.41, d99.pH, 0.02, 'abs', 'total scale', pubNote(q.pH_total, 5)),
      mk('CO₃²⁻ at DF 9.9', 276, d99.CO3, rel2, 'rel', 'µmol/kg', pubNote(q.carbonate, 5)),
      mk('HCO₃⁻ at DF 9.9', 1641, d99.HCO3, rel2, 'rel', 'µmol/kg', pubNote(q.bicarbonate, 6)),
      mk('pCO₂ at DF 9.9', 153, d99.pCO2, rel2, 'rel', 'µatm', pubNote(q.pCO2, 5)),
      mk('Ω_calcite at DF 9.9', 6.6, d99.saturationCalcite, rel2, 'rel', undefined, 'Expected: figure read (ext:cdr_mrv B3).'),
      mk('Ω_aragonite at DF 9.9', 4.2, d99.saturationAragonite, rel2, 'rel', undefined, 'Expected: figure read (ext:cdr_mrv B3).'),
      mk('DF where pH_T falls to 9.0', p.dfPH9, root((DF) => at(DF).pH - 9.0, 0.2, 50), rel2, 'rel', 'DF', pyNote('1.94 [D]')),
      mk('DF where pCO₂ rises to 100 µatm', p.dfPCO2_100, root((DF) => at(DF).pCO2 - 100, 0.5, 50), rel2, 'rel', 'DF', pyNote('5.97 [D]')),
      mk('DF where DIC reaches 0.5 mmol/kg', p.dfDIC500, root((DF) => l4Mix(DF).dic - 500, 0.01, 50), rel2, 'rel', 'DF', pyNote('0.182 [D]')),
      mk('DF where DIC reaches 1.3 mmol/kg', p.dfDIC1300, root((DF) => l4Mix(DF).dic - 1300, 0.01, 50), rel2, 'rel', 'DF', pyNote('1.370 [D]')),
      mk(
        'DF where CO₃²⁻ comes within 10 % of ambient',
        p.dfCO3Within10pct,
        root((DF) => at(DF).CO3 - 1.1 * ambient.CO3, 2, 1000),
        rel2,
        'rel',
        'DF',
        pyNote(
          '"≈73" [D] (an extractor\'s minimal solver, ext:cdr_mrv D2)',
          'The threshold is sensitive: near DF 71 the CO₃²⁻ excess over ambient shrinks by only ~1.4 % per unit of DF, so a 0.2 % difference in CO₃²⁻ moves it from 71.3 to 73.',
        ),
      ),
      mk('CO₃²⁻ of a 10⁹-fold dilution = ambient', ambient.CO3, amb.CO3, 1e-6, 'rel', 'µmol/kg', 'Consistency: the mixing line ends at the ambient water.'),
    ];
  },
};

const E10: ValidationTarget = {
  id: 'E10',
  title: 'Halloran et al. (2025) Fig. 2 with the L4 stand-in: OAE (hydroxide) and DOCCS to pH 9.5, then re-equilibration',
  module: 'processes',
  status: 'R',
  source: 'Halloran et al. (2025) Front. Clim. 7:1487138, p.4 Fig. 2 [F] (digitised, ext:cdr_mrv A3b); docs/SCIENCE_SYNTHESIS.md E10',
  description:
    "Halloran's inputs are not stated: Hooper's L4 annual mean is the stand-in (seacarb default constants). OAE: process " +
    '"alkalinity addition (NaOH)" at constant DIC until pH_T = 9.5, then closed-system re-equilibration with air at the natural ' +
    'pCO₂. DOCCS: process "DIC removal" at constant TA to pH_T 9.5, then re-equilibration. Ratios relative to the natural water. ' +
    'Figure-digitised ratios ±4 %; the synthesis [C] amounts are replaced by PyCO2SYS (±4 %, the synthesis tolerance).',
  run() {
    const o = OPT.seacarb;
    const c = { temperature: L4.temperature, salinity: L4.salinity };
    const amb = l4Water();
    const nat = chemistry(amb, o);
    const atm = atmosphereForPCO2(nat.pCO2, c.temperature, c.salinity);
    const taOAE = solve2('dic', L4.dic, 'pH', 9.5, c, o).alkalinity;
    const oae = applyProcess(amb, 'naoh_addition', taOAE - L4.alkalinity, o);
    const oaeC = chemistry(oae, o);
    const oaeEq = equilibrate(oae, atm, o);
    const oaeEqC = chemistry(oaeEq.state, o);
    const dicD = solve2('alkalinity', L4.alkalinity, 'pH', 9.5, c, o).dic;
    const doccs = applyProcess(amb, 'dic_removal', L4.dic - dicD, o);
    const docC = chemistry(doccs, o);
    const docEq = equilibrate(doccs, atm, o);
    const p = PY.E10;
    const r4 = 0.04;
    return [
      mk('OAE: pH_T after NaOH addition', 9.5, oaeC.pHTotal, 1e-9, 'abs', 'total scale', 'Extent found with the engine (DIC + pH → TA).'),
      mk('OAE: ΔTA needed for pH 9.5', p.oaeDeltaTA, oae.alkalinity - L4.alkalinity, r4, 'rel', 'µmol/kg', pyNote('+1610 [C] (1610.2)')),
      mk('OAE at release: HCO₃⁻ × natural', 0.35, oaeC.HCO3 / nat.HCO3, r4, 'rel', undefined, pubNote(p.oaeReleaseHCO3Ratio, 4)),
      mk('OAE at release: CO₃²⁻ × natural', 8.7, oaeC.CO3 / nat.CO3, r4, 'rel', undefined, pubNote(p.oaeReleaseCO3Ratio, 4)),
      mk('OAE re-equilibrated: DIC × natural', 1.61, oaeEq.state.dic / L4.dic, r4, 'rel', undefined, pubNote(p.oaeEqDICRatio, 5, 'Figure: 1.61 from the DIC square, 1.64 from the sum of species; synthesis [C] 1.637.')),
      mk('OAE re-equilibrated: HCO₃⁻ × natural', 1.57, oaeEqC.HCO3 / nat.HCO3, r4, 'rel', undefined, pubNote(p.oaeEqHCO3Ratio, 4)),
      mk('OAE re-equilibrated: CO₃²⁻ × natural', 2.52, oaeEqC.CO3 / nat.CO3, r4, 'rel', undefined, pubNote(p.oaeEqCO3Ratio, 4, 'Synthesis range 2.47–2.52.')),
      mk('OAE: CO₂ uptake on re-equilibration (+ = into the water)', p.oaeUptake, oaeEq.uptake, r4, 'rel', 'µmol/kg', pyNote('1336 [C] (1335.6)')),
      mk('OAE: uptake per mol TA added', p.oaeUptakePerTA, oaeEq.uptake / (oae.alkalinity - L4.alkalinity), r4, 'rel', 'mol/mol', pyNote('0.829 [C]')),
      mk('DOCCS: pH_T after DIC removal', 9.5, docC.pHTotal, 1e-9, 'abs', 'total scale', 'Extent found with the engine (TA + pH → DIC).'),
      mk('DOCCS: DIC removed', p.doccsRemoved, L4.dic - doccs.dic, r4, 'rel', 'µmol/kg', pyNote('958 [C] (957.8)')),
      mk('DOCCS: fraction of DIC removed', p.doccsRemovedFraction, (L4.dic - doccs.dic) / L4.dic, r4, 'rel', undefined, pyNote('45.7 % [C]')),
      mk('DOCCS at release: DIC × natural', 0.563, doccs.dic / L4.dic, r4, 'rel', undefined, pubNote(p.doccsDICRatio, 4, 'Figure: 0.563 (DIC square), 0.556 (sum of species).')),
      mk('DOCCS at release: HCO₃⁻ × natural', 0.197, docC.HCO3 / nat.HCO3, r4, 'rel', undefined, pubNote(p.doccsHCO3Ratio, 4)),
      mk('DOCCS at release: CO₃²⁻ × natural', 4.7, docC.CO3 / nat.CO3, r4, 'rel', undefined, pubNote(p.doccsCO3Ratio, 4)),
      mk('DOCCS re-equilibrated: DIC × natural', 1.0, docEq.state.dic / L4.dic, 1e-9, 'abs', undefined, pubNote(p.doccsEqDICRatio, 6, 'DOCCS water returns exactly to the natural state (TA unchanged).')),
    ];
  },
};

// =====================================================================================================================
// E11 / E12: Zeebe (2012) worked examples
// =====================================================================================================================
interface ZeebeRun {
  V2: CarbonateState;
  V3: CarbonateState;
  omega: Record<'V4' | 'V5' | 'V6' | 'V7', number>;
}

const ZEEBE_CASES: Record<'V4' | 'V5' | 'V6' | 'V7', [t1: ParamType, v1: number, gas: number, T: number]> = {
  V4: ['dic', 2400, 2000, 15],
  V5: ['dic', 4900, 2000, 15],
  V6: ['pH', 8.3, 200, 15],
  V7: ['pH', 8.0, 525, 19],
};

/** Zeebe's examples; `gasAsXCO2` reads his "ppmv" as dry-air xCO₂ (pCO₂ = xCO₂·(1 − pH₂O) at 1 atm). */
function zeebeRun(o: EngineOptions, gasAsXCO2 = false): ZeebeRun {
  const omega = {} as Record<'V4' | 'V5' | 'V6' | 'V7', number>;
  for (const [k, [t1, v1, gas, T]] of Object.entries(ZEEBE_CASES) as [keyof typeof ZEEBE_CASES, (typeof ZEEBE_CASES)['V4']][]) {
    const pCO2 = gasAsXCO2 ? atmosphericPCO2(gas, T, 35, 1) : gas;
    omega[k] = solve2(t1, v1, 'pCO2', pCO2, { temperature: T, salinity: 35 }, o).saturationCalcite;
  }
  return {
    V2: stateFromTADIC(2284, 2000, { temperature: 15, salinity: 35 }, {}, o),
    V3: stateFromTADIC(2353, 2006, { temperature: 12, salinity: 36 }, {}, o),
    omega,
  };
}

/**
 * V6 and V7 use the pH–pCO₂ pair, for which Ω ∝ K1·K2 depends directly on the constant set: the synthesis asks for a
 * looser tolerance without a number. Used here: ln(10)·√(u_pK1² + u_pK2²) with the Orr et al. (2018) standard
 * uncertainties (0.0075, 0.015) = 3.9 %, rounded to 4 %.
 */
const PH_PCO2_OMEGA_REL_TOL = 0.04;

function zeebeChecks(z: ZeebeRun, py: PyZeebe | undefined, extra: (key: string) => string | undefined): TargetCheck[] {
  const n = (v: number | undefined, sig: number, key: string) => join(py ? pubNote(v, sig) : 'Expected: published value.', extra(key)) as string;
  const vOm = PH_PCO2_OMEGA_REL_TOL;
  const looser = `pH–pCO₂ pair: tolerance ±${vOm * 100} % (Orr et al. 2018 pK1, pK2 uncertainties; the synthesis asks for a looser tolerance here).`;
  return [
    printed('V2 pCO₂ (TA 2284, DIC 2000, 15 °C, S 35)', '280', z.V2.pCO2, 5, 'µatm', n(py?.V2.pCO2, 5, 'V2pCO2')),
    printed('V2 pH_T', '8.17', z.V2.pHTotal, 0.01, 'total scale', n(py?.V2.pH_total, 5, 'V2pH')),
    printed('V2 CO₃²⁻', '198', z.V2.CO3, 2, 'µmol/kg', n(py?.V2.carbonate, 5, 'V2CO3')),
    printed('V3 pCO₂ (TA 2353, DIC 2006, 12 °C, S 36)', '200', z.V3.pCO2, 5, 'µatm', n(py?.V3.pCO2, 5, 'V3pCO2')),
    printed('V3 pH_T', '8.30', z.V3.pHTotal, 0.01, 'total scale', n(py?.V3.pH_total, 5, 'V3pH')),
    printed('V3 CO₃²⁻', '238', z.V3.CO3, 2, 'µmol/kg', n(py?.V3.carbonate, 5, 'V3CO3')),
    mk('Ω_calcite(V3) / Ω_calcite(V2) ("about 20 % above")', 1.2, z.V3.saturationCalcite / z.V2.saturationCalcite, 0.02, 'abs', undefined, join(n(py?.V3overV2Omega, 4, 'ratio'), 'Tolerance ±0.02: the ±0.1 tolerance on Ω ≈ 5 is ±2 %.')),
    printed('V4 Ω_calcite (DIC 2400, pCO₂ 2000, 15 °C)', '1.1', z.omega.V4, 0.1, undefined, n(py?.V4.omegaPCO2Reading, 4, 'V4')),
    printed('V5 Ω_calcite (DIC 4900, pCO₂ 2000, 15 °C)', '4.5', z.omega.V5, 0.1, undefined, n(py?.V5.omegaPCO2Reading, 4, 'V5')),
    mk('V6 Ω_calcite (pH_T 8.3, pCO₂ 200, 15 °C)', 6.1, z.omega.V6, vOm, 'rel', undefined, join(n(py?.V6.omegaPCO2Reading, 4, 'V6'), looser)),
    mk('V7 Ω_calcite (pH_T 8.0, pCO₂ 525, 19 °C)', 4.6, z.omega.V7, vOm, 'rel', undefined, join(n(py?.V7.omegaPCO2Reading, 4, 'V7'), looser)),
  ];
}

const ZEEBE_SOURCE = 'Zeebe (2012) Annu. Rev. Earth Planet. Sci. 40:141–165, p.145 [5], p.152 [12], p.153 [13]; docs/SCIENCE_SYNTHESIS.md E11 and H28';
const ZEEBE_DESCRIPTION =
  'Inputs as printed (P = 0, 1 atm; S = 35 for V4–V7, p.145 and p.153). His "ppmv" is read as pCO₂ in µatm. Zeebe does not ' +
  'state his constants (his sidebar uses Mojica Prieto & Millero pK*, which fit his own examples worse: V2 pCO₂ 286.8, H28). ' +
  'Tolerances: pH ±0.01, pCO₂ ±5 µatm, CO₃²⁻ ±2 µmol/kg, Ω ±0.1 (V6, V7: see note).';

const E11: ValidationTarget = {
  id: 'E11',
  title: 'Zeebe (2012) worked examples V2–V7 with Lueker et al. (2000) constants',
  module: 'engine',
  status: 'R',
  source: ZEEBE_SOURCE,
  description: `${ZEEBE_DESCRIPTION} Constants: CO2SYS / PyCO2SYS defaults (Lueker 2000, Dickson 1990 KSO₄, Dickson & Riley 1979 KF, Uppström 1974 boron).`,
  run() {
    const synth: Record<string, string> = { V2pCO2: '280.3', V2pH: '8.173', V2CO3: '198.4', V3pCO2: '199.9', V3pH: '8.302', V3CO3: '238.9', ratio: '1.195', V4: '1.07', V5: '4.45', V6: '6.04', V7: '4.53' };
    return zeebeChecks(zeebeRun(OPT.co2sys), PY.E11.lueker, (k) => (synth[k] ? `Synthesis [C] (seacarb, Lueker): ${synth[k]}.` : undefined));
  },
};

const E11B: ValidationTarget = {
  id: 'E11b',
  title: "Zeebe (2012) examples with Millero (2010) as seacarb evaluates it ('m10', native total-scale fit)",
  module: 'engine',
  status: 'R',
  source: ZEEBE_SOURCE,
  description:
    `${ZEEBE_DESCRIPTION} Constants: seacarb defaults with k1k2 = "m10" (native total-scale Millero 2010 fit; Perez & Fraga KF, ` +
    'Uppström boron), the variant the synthesis used for its "Millero 2010" [C] values. PyCO2SYS has no equivalent, so the notes ' +
    'give the synthesis [C] values.',
  run() {
    const synth: Record<string, string> = { V2pCO2: '278.6', V2pH: '8.174', V2CO3: '198.3', V3pCO2: '199.4', V3pH: '8.301', V3CO3: '239.1' };
    return zeebeChecks(zeebeRun(OPT.seacarbM10), undefined, (k) => (synth[k] ? `Synthesis [C] (seacarb m10): ${synth[k]}.` : undefined));
  },
};

const E11C: ValidationTarget = {
  id: 'E11c',
  title: 'Zeebe (2012) examples with Millero (2010) as CO2SYS / PyCO2SYS evaluate it (seawater-scale fit converted)',
  module: 'engine',
  status: 'R',
  source: ZEEBE_SOURCE,
  description:
    `${ZEEBE_DESCRIPTION} Constants: CO2SYS defaults with Millero (2010) K1, K2 (PyCO2SYS opt_k_carbonic 14). This variant gives ` +
    'about 1.2 % higher pCO₂ than seacarb\'s native fit (H27); both are within the tolerances.',
  run() {
    return zeebeChecks(zeebeRun(OPT.co2sysM10), PY.E11.millero2010, () => undefined);
  },
};

const E11X: ValidationTarget = {
  id: 'E11x',
  title: 'Zeebe (2012) examples with his "ppmv" read as dry-air xCO₂ instead of pCO₂ (diagnostic)',
  module: 'engine',
  status: 'X',
  source: ZEEBE_SOURCE,
  description:
    'Lueker (2000) constants as E11. The synthesis asks to test both readings of "ppmv": here pCO₂ = xCO₂·(1 − pH₂O) at 1 atm ' +
    '(Weiss & Price 1980). For V2 and V3 the computed xCO₂ is compared with 280 and 200. Same tolerances as E11; failures here ' +
    'indicate that the pCO₂ reading (E11) is the one Zeebe used, not an engine problem.',
  run() {
    const z = zeebeRun(OPT.co2sys, true);
    const base = zeebeRun(OPT.co2sys);
    const p = PY.E11.lueker;
    const looser = `pH–pCO₂ pair: tolerance ±${PH_PCO2_OMEGA_REL_TOL * 100} % as in E11.`;
    return [
      printed('V2 xCO₂ (dry air) vs 280 ppmv', '280', base.V2.xCO2, 5, 'ppm', pubNote(p.V2.xCO2, 5)),
      printed('V3 xCO₂ (dry air) vs 200 ppmv', '200', base.V3.xCO2, 5, 'ppm', pubNote(p.V3.xCO2, 5)),
      printed('V4 Ω_calcite, 2000 ppmv as xCO₂', '1.1', z.omega.V4, 0.1, undefined, pubNote(p.V4.omegaXCO2Reading, 4)),
      printed('V5 Ω_calcite, 2000 ppmv as xCO₂', '4.5', z.omega.V5, 0.1, undefined, pubNote(p.V5.omegaXCO2Reading, 4)),
      mk('V6 Ω_calcite, 200 ppmv as xCO₂', 6.1, z.omega.V6, PH_PCO2_OMEGA_REL_TOL, 'rel', undefined, join(pubNote(p.V6.omegaXCO2Reading, 4), looser)),
      mk('V7 Ω_calcite, 525 ppmv as xCO₂', 4.6, z.omega.V7, PH_PCO2_OMEGA_REL_TOL, 'rel', undefined, join(pubNote(p.V7.omegaXCO2Reading, 4), looser)),
    ];
  },
};

const E12: ValidationTarget = {
  id: 'E12',
  title: 'Zeebe (2012) V8: closed-system rise in CO₂* per mol CaCO₃ precipitated (≈ 0.03), next to ψ',
  module: 'processes',
  status: 'R',
  source: 'Zeebe (2012) p.146 [6]; docs/SCIENCE_SYNTHESIS.md E12 and H7; borate-free value ext:chem_fundamentals §3e item 3 [D]',
  description:
    'DIC 2000, pH_T 8.2, 15 °C, S 35 with CO2SYS default constants (Lueker 2000): TA from the engine, then 1 µmol/kg of the process ' +
    '"CaCO₃ precipitation" (−2 TA, −1 DIC) in a closed system. Δ[CO₂*] ≈ 0.03 µmol per µmol (Zeebe; ±0.003). A result near 0.044 ' +
    'means borate is missing from TA. ψ at the same state shows the CO₂ released after re-equilibration (~21× larger).',
  run() {
    const o = OPT.co2sys;
    const c = { temperature: 15, salinity: 35 };
    const s0 = solve2('dic', 2000, 'pH', 8.2, c, o);
    const w = makeWaterState({ ...c, alkalinity: s0.alkalinity, dic: s0.dic });
    const w1 = applyProcess(w, 'caco3_precipitation', 1, o);
    const dCO2 = chemistry(w1, o).CO2 - chemistry(w, o).CO2;
    const nb0 = solve2('dic', 2000, 'pH', 8.2, c, o, { totalBorate: 0 });
    const nb1 = stateFromTADIC(nb0.alkalinity - 2, nb0.dic - 1, c, { totalBorate: 0 }, o);
    const p = PY.E11.lueker.V8;
    const pm = PY.E11.millero2010.V8;
    return [
      mk('TA of V8', p.alkalinity, s0.alkalinity, 0.1, 'abs', 'µmol/kg', pyNote('2300.6 [C]')),
      mk('Δ[CO₂*] per µmol CaCO₃ (closed)', 0.03, dCO2, 0.003, 'abs', 'µmol/µmol', pubNote(p.dCO2perCaCO3, 4, `Millero 2010 (CO2SYS-style): ${g(pm.dCO2perCaCO3, 4)}; synthesis [C] 0.0301 (Lueker), 0.0300 (Millero 2010), 0.0295 (Mojica Prieto).`)),
      mk('Δ[CO₂*] per µmol CaCO₃ without borate in TA', p.dCO2perCaCO3NoBorate, nb1.CO2 - nb0.CO2, 0.003, 'abs', 'µmol/µmol', pyNote('"near 0.044" [D]')),
      mk('ψ at the V8 state (after re-equilibration)', p.psi, s0.buffers.psi, 0.002, 'abs', 'mol/mol', pyNote('0.631 [C]')),
    ];
  },
};

// =====================================================================================================================
// E13: ψ and β identities and reference values; H27
// =====================================================================================================================
/** ψ for a finite calcification step of n µmol/kg with pCO₂ held at its initial value (re-equilibrated). */
function psiFinite(ta: number, pCO2: number, n: number, c: Conditions, o: EngineOptions): number {
  const d0 = dicAtPCO2(ta, pCO2, c, {}, o);
  const d1 = dicAtPCO2(ta - 2 * n, pCO2, c, {}, o);
  return (d0 - n - d1) / n;
}

const E13: ValidationTarget = {
  id: 'E13',
  title: 'ψ, β and s: finite-difference checks (ψ = 2β − 1 = 2/s − 1 by definition) and reference values at four waters',
  module: 'engine',
  status: 'R',
  source: 'docs/SCIENCE_SYNTHESIS.md E13 and B4 (ext:bivalve_debate A6; ext:reef_carbon A4; ext:biomineralization §0); Frankignoulle et al. (1994); Humphreys et al. (2018)',
  description:
    'β = (∂DIC/∂TA) at constant pCO₂, s = 1/β (pCO₂ isoline slope), ψ = 2β − 1 (mol CO₂ released per mol CaCO₃ at constant pCO₂). ' +
    'ψ = 2β − 1 = 2/s − 1 are definitions (the engine computes β and ψ from s), so they are not checked against each other; s and ψ ' +
    'are checked against DIC re-solved at constant pCO₂ instead. ' +
    'Waters: Pernet App. A initial (TA 2300, DIC 2080, 15 °C, S 35) and L4 (seacarb defaults); Shinnecock SC mean at 420 µatm ' +
    '(TA 2098.2, S 28.8, 25.3 °C; CO2SYS-style M10); Zeebe Fig. 1 origin (TA 2350, DIC 2050, 15 °C, S 35; seacarb defaults). ' +
    'Finite-difference checks: finite-step ψ (n = 0.01 µmol/kg, re-solved at constant pCO₂) = 2β − 1 within 0.001; s against the ' +
    'central difference 2/(DIC(TA + 1) − DIC(TA − 1)) at constant pCO₂ within 1e-4 relative; ψ(100 µmol/kg) ≥ ψ. Reference ' +
    'values ±0.002 against PyCO2SYS.',
  run() {
    const waters: {
      name: string;
      o: EngineOptions;
      c: Conditions;
      ta: number;
      dic: number;
      py: Num;
      syn: { beta?: string; s?: string; psi?: string; rf?: string };
    }[] = [
      { name: 'Pernet initial', o: OPT.seacarb, c: { temperature: 15, salinity: 35 }, ta: 2300, dic: 2080, py: PY.E13.pernetInitial, syn: { beta: '0.8538', s: '1.171', psi: '0.708' } },
      { name: 'L4', o: OPT.seacarb, c: { temperature: L4.temperature, salinity: L4.salinity }, ta: L4.alkalinity, dic: L4.dic, py: PY.E13.l4, syn: { beta: '0.851', psi: '0.702', rf: '11.356' } },
      {
        name: 'SC mean at 420 µatm',
        o: OPT.t23,
        c: { temperature: SC_MEAN.temperature, salinity: SC_MEAN.salinity },
        ta: SC_MEAN.alkalinity,
        dic: dicAtPCO2(SC_MEAN.alkalinity, 420, { temperature: SC_MEAN.temperature, salinity: SC_MEAN.salinity }, {}, OPT.t23),
        py: PY.E13.scMean420,
        syn: { beta: '0.838', s: '1.194', psi: '0.676' },
      },
      { name: 'Zeebe Fig. 1 origin', o: OPT.seacarb, c: { temperature: 15, salinity: 35 }, ta: 2350, dic: 2050, py: PY.E13.zeebeFig1, syn: { s: '1.222', psi: '0.637' } },
    ];
    const out: TargetCheck[] = [];
    for (const w of waters) {
      const s = stateFromTADIC(w.ta, w.dic, w.c, {}, w.o);
      const beta = s.buffers.dDICdTA_isocapnic;
      const sl = s.buffers.isocapnicQuotient;
      const psi = s.buffers.psi;
      const fin = psiFinite(w.ta, s.pCO2, 0.01, w.c, w.o);
      const fin100 = psiFinite(w.ta, s.pCO2, 100, w.c, w.o);
      // Central difference of DIC(TA) at constant pCO₂ (ΔTA = ±1 µmol/kg): an independent value of s = (∂TA/∂DIC)|pCO₂.
      const sFd = 2 / (dicAtPCO2(w.ta + 1, s.pCO2, w.c, {}, w.o) - dicAtPCO2(w.ta - 1, s.pCO2, w.c, {}, w.o));
      if (w.syn.beta) out.push(mk(`β, ${w.name}`, w.py.beta_isocapnic, beta, 0.002, 'abs', 'mol/mol', pyNote(`${w.syn.beta} [C]`)));
      if (w.syn.s) out.push(mk(`s = 1/β, ${w.name}`, w.py.isocapnic_quotient, sl, 0.002, 'abs', undefined, pyNote(`${w.syn.s} [C]`)));
      out.push(mk(`ψ, ${w.name}`, w.py.psi, psi, 0.002, 'abs', 'mol/mol', pyNote(`${w.syn.psi} [C]`)));
      if (w.syn.rf) out.push(mk(`Revelle factor, ${w.name}`, w.py.revelle_factor, s.buffers.revelleFactor, 0.002, 'abs', undefined, pyNote(`${w.syn.rf} [C]`)));
      out.push(mk(`identity: finite-step ψ (n → 0) = 2β − 1, ${w.name}`, 2 * beta - 1, fin, 0.001, 'abs', 'mol/mol', `Finite step n = 0.01 µmol/kg: ${g(fin, 6)}.`));
      out.push(
        mk(
          `finite difference: s = 2/(DIC(TA + 1) − DIC(TA − 1)) at constant pCO₂, ${w.name}`,
          sFd,
          sl,
          1e-4,
          'rel',
          undefined,
          `Expected: central finite difference (DIC re-solved at constant pCO₂, ΔTA = ±1 µmol/kg) = ${g(sFd, 8)}; engine s (closed form) = ${g(sl, 8)}. ` +
            'ψ = 2/s − 1 is a definition (the engine computes ψ from s), so this checks ψ as well.',
        ),
      );
      out.push(mk(`ψ(100 µmol/kg step) ≥ ψ (1 = true), ${w.name}`, 1, fin100 >= psi ? 1 : 0, 0, 'abs', undefined, `ψ(100) = ${g(fin100, 5)}, ψ = ${g(psi, 5)}.`));
    }
    return out;
  },
};

const H27: ValidationTarget = {
  id: 'H27',
  title: "Millero (2010) two ways: seacarb's native 'm10' minus the CO2SYS-style implementation at Shinnecock",
  module: 'engine',
  status: 'R',
  source: 'docs/SCIENCE_SYNTHESIS.md H27 and G2 item 2; ext:critique §5 item 2 (seacarb 3.4.3); E13 ([C] SC-mean values with the native fit)',
  description:
    'The 27 Table 5 samples with preset "As Tomasetti et al. (2023), seacarb \'m10\'" minus preset "As Tomasetti et al. (2023), ' +
    'CO2SYS-style" (same KSO₄, KF and boron; only the K1, K2 fit differs): ranges of ΔpH_T, ΔpCO₂ and ΔΩ_calcite. Expected: ' +
    'the seacarb computation of the critique extraction (no PyCO2SYS equivalent). Tolerances: half the last printed digit, ' +
    'doubled for pH (seacarb\'s general convention differences, ≤ 3e-5 pH). Also β, s and ψ of the SC-mean water at 420 µatm ' +
    'with the native fit (±0.002).',
  run() {
    const a = table5States(OPT.t23);
    const b = table5States(OPT.t23seacarb);
    const dpH = a.map((x, i) => b[i].pHTotal - x.pHTotal);
    const dp = a.map((x, i) => 100 * (b[i].pCO2 / x.pCO2 - 1));
    const dO = a.map((x, i) => 100 * (b[i].saturationCalcite / x.saturationCalcite - 1));
    const c = { temperature: SC_MEAN.temperature, salinity: SC_MEAN.salinity };
    const dic = dicAtPCO2(SC_MEAN.alkalinity, 420, c, {}, OPT.t23seacarb);
    const s = stateFromTADIC(SC_MEAN.alkalinity, dic, c, {}, OPT.t23seacarb);
    const note = 'Expected: synthesis / ext:critique (seacarb).';
    return [
      mk('ΔpH_T, most negative', -0.0057, Math.min(...dpH), 0.0001, 'abs', 'pH', note),
      mk('ΔpH_T, least negative', -0.0015, Math.max(...dpH), 0.0001, 'abs', 'pH', note),
      printed('ΔpCO₂, most negative', '-1.71', Math.min(...dp), 0, '%', note),
      printed('ΔpCO₂, least negative', '-0.62', Math.max(...dp), 0, '%', note),
      printed('ΔΩ_calcite, most negative', '-1.0', Math.min(...dO), 0, '%', note),
      printed('ΔΩ_calcite, least negative', '0', Math.max(...dO), 0.05, '%', join(note, 'Printed as 0; tolerance ±0.05 % (as for −1.0).')),
      mk('β, SC mean at 420 µatm, native fit', 0.8395, s.buffers.dDICdTA_isocapnic, 0.002, 'abs', 'mol/mol', join(note, `CO2SYS-style (E13): ${g(PY.E13.scMean420.beta_isocapnic, 4)}.`)),
      mk('s, SC mean at 420 µatm, native fit', 1.191, s.buffers.isocapnicQuotient, 0.002, 'abs', undefined, join(note, `CO2SYS-style: ${g(PY.E13.scMean420.isocapnic_quotient, 4)}.`)),
      mk('ψ, SC mean at 420 µatm, native fit', 0.679, s.buffers.psi, 0.002, 'abs', 'mol/mol', join(note, `CO2SYS-style: ${g(PY.E13.scMean420.psi, 4)}.`)),
    ];
  },
};

// =====================================================================================================================
// E14: Egleston et al. (2010) buffer factors (cross-check)
// =====================================================================================================================
const E14: ValidationTarget = {
  id: 'E14',
  title: 'Egleston et al. (2010) buffer factors and Revelle factor at four waters (cross-check)',
  module: 'engine',
  status: 'X',
  source: 'docs/SCIENCE_SYNTHESIS.md E14 ([C] seacarb buffesm only; no published Egleston values in the corpus)',
  description:
    'γ_DIC, β_DIC, ω_DIC, γ_Alk, β_Alk, ω_Alk (mmol/kg) and the Revelle factor. Waters: SC mean at 420 µatm and SC 9/10 in situ ' +
    '(CO2SYS-style M10, Lee boron); Pernet initial and L4 (seacarb defaults). Expected: PyCO2SYS (all alkalinity contributors); ' +
    'tolerance 1 % (synthesis). The engine uses exact derivatives of every alkalinity term.',
  run() {
    const keys: [label: string, get: (s: CarbonateState) => number, py: string][] = [
      ['γ_DIC', (s) => s.buffers.gammaDIC / 1000, 'gamma_dic_mmol'],
      ['β_DIC', (s) => s.buffers.betaDIC / 1000, 'beta_dic_mmol'],
      ['ω_DIC', (s) => s.buffers.omegaDIC / 1000, 'omega_dic_mmol'],
      ['γ_Alk', (s) => s.buffers.gammaAlk / 1000, 'gamma_alk_mmol'],
      ['β_Alk', (s) => s.buffers.betaAlk / 1000, 'beta_alk_mmol'],
      ['ω_Alk', (s) => s.buffers.omegaAlk / 1000, 'omega_alk_mmol'],
      ['Revelle factor', (s) => s.buffers.revelleFactor, 'revelle_factor'],
    ];
    const waters: [name: string, s: CarbonateState, py: Num, syn: string[]][] = [
      [
        'SC mean at 420 µatm',
        stateFromTADIC(SC_MEAN.alkalinity, dicAtPCO2(SC_MEAN.alkalinity, 420, { temperature: SC_MEAN.temperature, salinity: SC_MEAN.salinity }, {}, OPT.t23), { temperature: SC_MEAN.temperature, salinity: SC_MEAN.salinity }, {}, OPT.t23),
        PY.E13.scMean420,
        ['0.175', '0.209', '−0.259', '−0.209', '−0.226', '0.246', '10.674'],
      ],
      ['Pernet initial', stateFromTADIC(2300, 2080, { temperature: 15, salinity: 35 }, {}, OPT.seacarb), PY.E13.pernetInitial, ['0.181', '0.212', '−0.256', '−0.212', '−0.227', '0.244', '11.487']],
      ['L4', stateFromTADIC(L4.alkalinity, L4.dic, { temperature: L4.temperature, salinity: L4.salinity }, {}, OPT.seacarb), PY.E13.l4, ['0.185', '0.217', '−0.263', '−0.217', '−0.232', '0.250', '11.356']],
      ['SC 9/10 in situ', stateFromTADIC(1998.7, 2028.56, { temperature: 22.218, salinity: 27.27 }, {}, OPT.t23), PY.E13.sc0910, ['0.119', '0.124', '−0.129', '−0.124', '−0.121', '0.118', '17.037']],
    ];
    const out: TargetCheck[] = [];
    for (const [name, s, py, syn] of waters) {
      keys.forEach(([label, get, pk], i) => {
        out.push(mk(`${label}, ${name}`, py[pk], get(s), 0.01, 'rel', label === 'Revelle factor' ? undefined : 'mmol/kg', pyNote(`${syn[i]} [C] (seacarb buffesm)`)));
      });
    }
    return out;
  },
};

// =====================================================================================================================
// E15: critique sensitivity runs
// =====================================================================================================================
const E15: ValidationTarget = {
  id: 'E15',
  title: 'Team critique sensitivity runs: ΔpH for TA/DIC vectors at three starting pH values, and pH/Ω/NBS conversions',
  module: 'engine',
  status: 'R',
  source: 'Team critique CRIT G2-3, G2-5, G6a-9, G7-5a/b, G5b-8 (ext:critique M1-V6 to V13, PyCO2SYS); docs/SCIENCE_SYNTHESIS.md E15',
  description:
    'Constants as E1 (CO2SYS-style M10, Lee boron). Vectors applied at constant S 28.8, T 25 to TA 2100 starting at pH_T 7.4, 7.8, ' +
    '8.1: (ΔTA, ΔDIC) = (−34, 0), (−34, −17), (−35.6, −9.8), (−33.1, −14.2). Then TA 2100, S 29, T 25 at given pCO₂ or pH; NBS ↔ ' +
    'total with the Takahashi fH (PyCO2SYS convention). Tolerances ±0.001 pH and ±0.01 Ω, widened to half the last printed digit.',
  run() {
    const o = OPT.t23;
    const out: TargetCheck[] = [];
    const starts = [7.4, 7.8, 8.1];
    const vectors: [key: 'a' | 'b' | 'c' | 'd', dta: number, ddic: number, printedValues: string[]][] = [
      ['a', -34, 0, ['-0.117', '-0.093', '-0.061']],
      ['b', -34, -17, ['-0.060', '-0.043', '-0.027']],
      ['c', -35.6, -9.8, ['-0.090', '-0.069', '-0.044']],
      ['d', -33.1, -14.2, ['-0.066', '-0.049', '-0.031']],
    ];
    const c288 = { temperature: 25, salinity: 28.8 };
    for (const [key, dta, ddic, pv] of vectors) {
      starts.forEach((pH0, i) => {
        const s0 = solve2('alkalinity', 2100, 'pH', pH0, c288, o);
        const s1 = stateFromTADIC(s0.alkalinity + dta, s0.dic + ddic, c288, {}, o);
        out.push(printed(`ΔpH_T for (${dta}, ${ddic}) from pH_T ${pH0}`, pv[i], s1.pHTotal - s0.pHTotal, 0.001, 'pH', pubNote(PY.E15.vectors[key][i], 4)));
      });
    }
    const c29 = { temperature: 25, salinity: 29 };
    const runs = PY.E15.pco2Runs;
    const at = (p: number) => solve2('alkalinity', 2100, 'pCO2', p, c29, o);
    const s400 = at(400);
    const s750 = at(750);
    out.push(printed('pH_T at pCO₂ 400 µatm', '8.03', s400.pHTotal, 0.001, 'total scale', pubNote(runs['400'].pH_total, 5)));
    out.push(printed('Ω_calcite at pCO₂ 400 µatm', '4.28', s400.saturationCalcite, 0.01, undefined, pubNote(runs['400'].saturation_calcite, 5)));
    out.push(printed('pH_T at pCO₂ 750 µatm', '7.80', s750.pHTotal, 0.001, 'total scale', pubNote(runs['750'].pH_total, 5)));
    out.push(printed('Ω_calcite at pCO₂ 750 µatm', '2.72', s750.saturationCalcite, 0.01, undefined, pubNote(runs['750'].saturation_calcite, 5)));
    out.push(printed('Ω_calcite at pCO₂ 2000 µatm', '1.19', at(2000).saturationCalcite, 0.01, undefined, pubNote(runs['2000'].saturation_calcite, 5)));
    out.push(printed('Ω_calcite at pCO₂ 2400 µatm', '1.01', at(2400).saturationCalcite, 0.01, undefined, pubNote(runs['2400'].saturation_calcite, 5)));
    out.push(printed('Ω_calcite at pH_T 7.1', '0.61', solve2('alkalinity', 2100, 'pH', 7.1, c29, o).saturationCalcite, 0.01, undefined, pubNote(PY.E15.pHRuns['7.1'], 4)));
    out.push(printed('Ω_calcite at pH_T 7.2', '0.76', solve2('alkalinity', 2100, 'pH', 7.2, c29, o).saturationCalcite, 0.01, undefined, pubNote(PY.E15.pHRuns['7.2'], 4)));
    const nbsIn = solve2('alkalinity', 2100, 'pH', 7.5, c29, { ...o, pHScale: 'nbs' });
    const totIn = solve2('alkalinity', 2100, 'pH', 7.5, c29, o);
    out.push(printed('pH_NBS 7.5 → pH_T', '7.358', nbsIn.pHTotal, 0.001, 'total scale', pubNote(PY.E15.nbs75ToTotal, 5)));
    out.push(printed('pH_T 7.5 → pH_NBS', '7.642', totIn.pHNBS, 0.001, 'NBS scale', pubNote(PY.E15.total75ToNBS, 5)));
    const v11 = solve2('alkalinity', 2100, 'pCO2', 3500, { temperature: 22, salinity: 30 }, o);
    out.push(printed('pH_T, TA 2100, pCO₂ 3500, S 30, 22 °C', '7.16', v11.pHTotal, 0.001, 'total scale', pubNote(PY.E15.v11.pH_total, 5, 'The critique also prints 7.165.')));
    out.push(printed('pH_NBS, same water', '7.30', v11.pHNBS, 0.001, 'NBS scale', pubNote(PY.E15.v11.pH_nbs, 5)));
    const v12 = solve2('alkalinity', 2300, 'pCO2', 2856, { temperature: 25, salinity: 32 }, o);
    out.push(printed('pH_T, TA 2300, pCO₂ 2856, S 32, 25 °C', '7.29', v12.pHTotal, 0.001, 'total scale', pubNote(PY.E15.v12.pH_total, 5)));
    out.push(printed('pH_NBS, same water', '7.43', v12.pHNBS, 0.001, 'NBS scale', pubNote(PY.E15.v12.pH_nbs, 5)));
    out.push(printed('Ω_aragonite, same water', '0.69', v12.saturationAragonite, 0.01, undefined, pubNote(PY.E15.v12.saturation_aragonite, 4)));
    return out;
  },
};

// =====================================================================================================================
// E17: process-lab algebra
// =====================================================================================================================
const E17: ValidationTarget = {
  id: 'E17',
  title: 'Process-lab unit tests: calcification forms, Redfield TA, N and S cycles, OH⁻, DOCCS, mixing',
  module: 'processes',
  status: 'R',
  source:
    'docs/SCIENCE_SYNTHESIS.md E17 (MAR p.14; MOO p.2, 6; PER p.12–13; CHEN p.6 Fig. 4; T23 p.13; ext:biomineralization D2, D5; ext:ecosystem D4; ext:cdr_mrv D1); Wolf-Gladrow et al. (2007)',
  description:
    'Registry vectors per mol of extent and textbook reactions recomputed from the species table (explicit conservative TA). ' +
    'Exact algebra: tolerance 1e-12. (a) Marin (Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺) and Moore (Ca²⁺ + 2HCO₃⁻ → CaCO₃ + CO₂ + H₂O) give ' +
    '(−2, −1); a metabolic-C route (C-only respiration then calcification) equals the vector sum. (b) Redfield 106:16:1. ' +
    '(c) organic N → NH₄⁺ → NO₃⁻ → N₂. (d) sulfate reduction + sulfide oxidation = aerobic respiration. (e) OH⁻, DOCCS, mixing.',
  run() {
    const out: TargetCheck[] = [];
    const tol = 1e-12;
    const P1 = getProcess('caco3_precipitation').vector();
    out.push(mk('P1 registry ΔTA per CaCO₃', -2, P1.alkalinity, tol, 'abs', 'mol/mol'));
    out.push(mk('P1 registry ΔDIC per CaCO₃', -1, P1.dic, tol, 'abs', 'mol/mol'));
    out.push(mk('P1 registry ΔCa per CaCO₃', -1, P1.calciumExcess, tol, 'abs', 'mol/mol'));
    const marin = equationDeltas(parseReaction('Ca^2+ + HCO3- -> CaCO3(s) + H+'));
    const moore = equationDeltas(parseReaction('Ca^2+ + 2 HCO3- -> CaCO3(s) + CO2 + H2O'));
    out.push(mk('Marin form ΔTA', -2, marin.alkalinity, tol, 'abs', 'mol/mol', 'Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺ (MAR p.14), species table.'));
    out.push(mk('Marin form ΔDIC', -1, marin.dic, tol, 'abs', 'mol/mol'));
    out.push(mk('Marin form ΔCa', -1, marin.calcium, tol, 'abs', 'mol/mol'));
    out.push(mk('Moore form ΔTA', -2, moore.alkalinity, tol, 'abs', 'mol/mol', 'Ca²⁺ + 2HCO₃⁻ → CaCO₃ + CO₂ + H₂O (MOO p.2, 6), species table.'));
    out.push(mk('Moore form ΔDIC', -1, moore.dic, tol, 'abs', 'mol/mol'));
    out.push(mk('Moore form ΔCa', -1, moore.calcium, tol, 'abs', 'mol/mol'));
    const o = OPT.seacarb;
    const w = makeWaterState({ temperature: 20, salinity: 30, alkalinity: 2200, dic: 2000, oxygen: 250 });
    const viaSteps = applyProcess(applyProcess(w, 'respiration_ammonium', 10, o, CH2O), 'caco3_precipitation', 10, o);
    const vecSum = addDeltas(w, processDeltas('respiration_ammonium', 10, CH2O));
    const viaSum = addDeltas(vecSum, processDeltas('caco3_precipitation', 10));
    out.push(mk('metabolic-C route = vector sum (max field difference)', 0, maxFieldDifference(viaSteps, viaSum), 1e-9, 'abs', 'µmol/kg', 'C-only respiration ×10 then calcification ×10.'));
    const redfield: [id: Parameters<typeof getProcess>[0], label: string, expected: number][] = [
      ['photosynthesis_nitrate', 'production on NO₃⁻', 17],
      ['photosynthesis_ammonium', 'production on NH₄⁺', -15],
      ['respiration_ammonium', 'respiration to NH₄⁺', 15],
      ['respiration_nitrate', 'respiration to NO₃⁻', -17],
    ];
    for (const [id, label, e] of redfield) {
      out.push(mk(`Redfield ΔTA per 106 C, ${label}`, e, 106 * getProcess(id).vector().alkalinity, 1e-10, 'abs', 'mol per 106 mol C', 'Corrected values (T23 printed +18 / −14; synthesis A0, H4).'));
    }
    const amm = getProcess('ammonification').vector();
    const nit = getProcess('nitrification').vector();
    const den = getProcess('denitrification').vector(CH2O);
    out.push(mk('organic N → NH₄⁺ → NO₃⁻ → N₂: ΔTA per N', 0, amm.alkalinity + nit.alkalinity + den.alkalinity / -den.nitrate, tol, 'abs', 'mol/mol', `Ammonification ${amm.alkalinity}, nitrification ${nit.alkalinity}, denitrification ${g(den.alkalinity / -den.nitrate)} per NO₃⁻.`));
    const sr = getProcess('sulfate_reduction').vector(CH2O);
    const ox = processDeltas('sulfide_oxidation', sr.sulfide);
    const srOx = { ...sr };
    for (const f of CONCENTRATION_FIELDS) srOx[f] = sr[f] + ox[f];
    const aerobic = getProcess('respiration_ammonium').vector(CH2O);
    out.push(mk('sulfate reduction + sulfide re-oxidation = aerobic respiration (max field difference)', 0, maxFieldDifference(srOx, aerobic), tol, 'abs', 'mol per mol C'));
    const oh = getProcess('naoh_addition').vector();
    const doccs = getProcess('dic_removal').vector();
    out.push(mk('OH⁻ addition (ΔTA, per mol)', 1, oh.alkalinity, tol, 'abs', 'mol/mol'));
    out.push(mk('OH⁻ addition (ΔDIC, per mol)', 0, oh.dic, tol, 'abs', 'mol/mol'));
    out.push(mk('DOCCS (ΔTA, per mol C removed)', 0, doccs.alkalinity, tol, 'abs', 'mol/mol'));
    out.push(mk('DOCCS (ΔDIC, per mol C removed)', -1, doccs.dic, tol, 'abs', 'mol/mol'));
    const deficitWater = { ...w, dic: w.dic - 500 };
    const m = mixWaters(deficitWater, w, 0.2);
    out.push(mk('mixing conserves deficit × mass (500 µmol/kg deficit, 1:4)', 500 * 0.2, w.dic - m.dic, 1e-9, 'abs', 'µmol per kg of mixture'));
    return out;
  },
};

// =====================================================================================================================
// E22, E23: flux units and electrochemical streams
// =====================================================================================================================
const E22: ValidationTarget = {
  id: 'E22',
  title: 'Air–sea CO₂ flux units: k 10 cm/h, K₀ 0.03 mol/(kg·atm), ΔfCO₂ +100 µatm (air − water), ρ 1025 kg/m³',
  module: 'processes',
  status: 'R',
  source: 'docs/SCIENCE_SYNTHESIS.md E22 and B1 (ext:ecosystem D4 item 1; He et al. 2024 Eq. 1 units error, H21)',
  description:
    'The process-lab flux function is run on a water whose T and S are solved so that the engine gives K₀ = 0.03 exactly and ' +
    'EOS-80 gives ρ = 1025 exactly; the air is 420 ppm at 1 atm and the water fCO₂ is set 100 µatm below it. Expected: SI form ' +
    'F = k·K₀·ρ·ΔfCO₂ = 7.38 mmol m⁻² d⁻¹ INTO the water (+); conventional form 0.24·k·K₀·ΔpCO₂ = 7.20 (implicitly ρ = 1000); ' +
    'ratio ρ/1000. He et al. (2024) Eq. 1 as printed would give 7380 (not reproduced).',
  run() {
    const o = OPT.co2sys;
    // 2-D Newton for K0(T, S) = 0.03 and ρ(T, S) = 1025
    let T = 21.5;
    let S = 35;
    const F = (t: number, s: number) => [getConstants({ temperature: t, salinity: s }, o).K0 - 0.03, seawaterDensity(t, s) - 1025];
    for (let i = 0; i < 50; i++) {
      const f0 = F(T, S);
      if (Math.abs(f0[0]) < 1e-16 && Math.abs(f0[1]) < 1e-11) break;
      const h = 1e-6;
      const fT = F(T + h, S);
      const fS = F(T, S + h);
      const a = (fT[0] - f0[0]) / h;
      const b = (fS[0] - f0[0]) / h;
      const c = (fT[1] - f0[1]) / h;
      const d = (fS[1] - f0[1]) / h;
      const det = a * d - b * c;
      T -= (d * f0[0] - b * f0[1]) / det;
      S -= (-c * f0[0] + a * f0[1]) / det;
    }
    const atm: Atmosphere = { xCO2: 420, pressureAtm: 1 };
    const probe = makeWaterState({ temperature: T, salinity: S, alkalinity: 2300, dic: 2000 });
    const air = airCO2(atm, probe, o);
    const fugFac = getConstants({ temperature: T, salinity: S }, o).fugacityFactor;
    const dic = dicAtPCO2(2300, (air.fCO2Air - 100) / fugFac, { temperature: T, salinity: S }, {}, o);
    const water = { ...probe, dic };
    const k = 10 * CM_PER_HOUR_TO_M_PER_DAY;
    const fl = airSeaCO2Flux(water, atm, k, o);
    const conventional = 0.24 * 10 * fl.K0 * (fl.fCO2Air - fl.fCO2Water);
    return [
      mk('K₀ at the solved T and S', 0.03, fl.K0, 1e-12, 'rel', 'mol/(kg·atm)', `T = ${g(T, 8)} °C, S = ${g(S, 8)}.`),
      mk('ρ at the solved T and S', 1025, fl.density, 1e-12, 'rel', 'kg/m³'),
      mk('ΔfCO₂ (air − water)', 100, fl.fCO2Air - fl.fCO2Water, 1e-7, 'rel', 'µatm'),
      mk('flux, SI form (+ = into the water)', 7.38, fl.flux, 1e-7, 'rel', 'mmol m⁻² d⁻¹', 'Expected: 2.4 m/d × 1025 kg/m³ × 0.03 mol/(kg·atm) × 100 µatm.'),
      mk('flux, conventional form 0.24·k·K₀·ΔpCO₂', 7.2, conventional, 1e-7, 'rel', 'mmol m⁻² d⁻¹', 'Equivalent to ρ = 1000 kg/m³.'),
      mk('ratio SI / conventional = ρ/1000', 1.025, fl.flux / conventional, 1e-9, 'rel'),
    ];
  },
};

const E23: ValidationTarget = {
  id: 'E23',
  title: 'Sharifian et al. (2022) electrochemical mineralisation, cases 1–4: base-only return and acid returned',
  module: 'processes',
  status: 'R',
  source: 'Sharifian et al. (2022) Chem. Eng. J. 438:135326, pp.5–8; docs/SCIENCE_SYNTHESIS.md E23 and D6 (ext:cdr_mrv C6, C7, D1)',
  description:
    'Process "base-assisted carbonate precipitation" with base = x/p per CaCO₃ and extent p (mM ≈ mmol/kg here, as in the source), ' +
    'cases x/p = 4.28/1.66, 3.42/1.82, 2.28/1.39, 2.28/1.59 (D6, rounded to 0.01 mM). Base stream only (acid isolated): ΔTA = x − 2p, ' +
    'ΔDIC = −p, eventual uptake β·ΔTA − ΔDIC. Acid returned: (−2p, −p), release ψ·p. β of the L4 water from the engine (seacarb ' +
    'defaults; the synthesis used 0.851). ±0.01 mM (inclusive).',
  run() {
    const beta = isocapnicSlope(L4.alkalinity, L4.dic, { temperature: L4.temperature, salinity: L4.salinity }, {}, OPT.seacarb);
    const cases: [x: number, p: number, dTA: string, uptake: string, release: string][] = [
      [4.28, 1.66, '0.96', '2.48', '1.17'],
      [3.42, 1.82, '-0.21', '1.63', '1.28'],
      [2.28, 1.39, '-0.51', '0.97', '0.98'],
      [2.28, 1.59, '-0.90', '0.82', '1.12'],
    ];
    const out: TargetCheck[] = [mk('β of the L4 water', PY.E13.l4.beta_isocapnic, beta, 0.002, 'abs', 'mol/mol', pyNote('0.851 [C]'))];
    cases.forEach(([x, p, dTA, up, rel], i) => {
      const baseOnly = processDeltas('base_assisted_precipitation', p, { base: x / p, acidReturned: 0 });
      const returned = processDeltas('base_assisted_precipitation', p, { base: x / p, acidReturned: 1 });
      const note = i === 1 || i === 2 ? 'The synthesis derived its values from unrounded x and p (ext:cdr_mrv C7); from the printed x, p the result differs by one unit of the last digit.' : undefined;
      out.push(printed(`case ${i + 1}: base-only ΔTA`, dTA, baseOnly.alkalinity, 0.01, 'mmol/kg', join('Expected: synthesis E23 [D].', note)));
      out.push(printed(`case ${i + 1}: base-only eventual uptake (+ = into the water)`, up, beta * baseOnly.alkalinity - baseOnly.dic, 0.01, 'mmol/kg', 'Expected: synthesis E23 [D], with β 0.851.'));
      out.push(printed(`case ${i + 1}: acid returned, eventual release (+ = out of the water)`, rel, -(beta * returned.alkalinity - returned.dic), 0.01, 'mmol/kg', 'Expected: synthesis E23 [D]; = ψ·p.'));
    });
    return out;
  },
};

// =====================================================================================================================
// E24: equilibration time constants (linear theory and the box model)
// =====================================================================================================================
const E24_WATER = { temperature: 25, salinity: 29, alkalinity: 2100 };

const E24: ValidationTarget = {
  id: 'E24',
  title: 'CO₂ equilibration time constants τ = h·DIC/(k·RF·[CO₂*]) at 400, 1000 and 2000 µatm (linear theory)',
  module: 'processes',
  status: 'X',
  source: 'docs/SCIENCE_SYNTHESIS.md E24 and B3 ([C]); team critique slow-down factors CRIT G5b-5, ext:critique §6 M3 [D]',
  description:
    'TA 2100, S 29, 25 °C, seacarb defaults; DIC at each pCO₂ from the engine. Process-lab equilibrationTimescale with h = 2 m and ' +
    'k = 2 and 5 cm/h. B = DIC/(RF·[CO₂*]) is the slow-down relative to a non-reacting gas (τ_O₂ = h/k). Also the SC mean at ' +
    '420 µatm (CO2SYS-style M10) and L4 rows of synthesis B3. Tolerance ±3 % (synthesis).',
  run() {
    const o = OPT.seacarb;
    const out: TargetCheck[] = [];
    const st = PY.E24.states;
    const critique: Record<string, string> = { '400': '15.2', '1000': '4.5', '2000': '2.1' };
    const synB: Record<string, string> = { '400': '15.08', '1000': '4.45', '2000': '2.04' };
    const synTau2: Record<string, string> = { '400': '62.8', '1000': '18.5', '2000': '8.5' };
    const synTau5: Record<string, string> = { '400': '25.1', '1000': '7.4', '2000': '3.4' };
    for (const p of ['400', '1000', '2000']) {
      const c = { temperature: E24_WATER.temperature, salinity: E24_WATER.salinity };
      const dic = dicAtPCO2(E24_WATER.alkalinity, Number(p), c, {}, o);
      const w = makeWaterState({ ...E24_WATER, dic });
      const k2 = equilibrationTimescale(w, 2 * CM_PER_HOUR_TO_M_PER_DAY, 2, o);
      const k5 = equilibrationTimescale(w, 5 * CM_PER_HOUR_TO_M_PER_DAY, 2, o);
      const B = st[p].B;
      out.push(mk(`B (slow-down vs O₂) at ${p} µatm`, B, k2.slowdownVsInertGas, 0.03, 'rel', undefined, pyNote(`${synB[p]} [C]`)));
      out.push(mk(`τ_CO₂, h 2 m, k 2 cm/h, ${p} µatm`, (2 * B) / (2 * CM_PER_HOUR_TO_M_PER_DAY), k2.tau, 0.03, 'rel', 'd', pyNote(`${synTau2[p]} d [C]`)));
      out.push(mk(`τ_CO₂, h 2 m, k 5 cm/h, ${p} µatm`, (2 * B) / (5 * CM_PER_HOUR_TO_M_PER_DAY), k5.tau, 0.03, 'rel', 'd', pyNote(`${synTau5[p]} d [C]`)));
      out.push(mk(`B vs the critique's slow-down factor at ${p} µatm`, Number(critique[p]), k2.slowdownVsInertGas, 0.03, 'rel', undefined, 'Expected: the critique\'s printed factor (ext:critique §6 M3); ±3 %.'));
    }
    out.push(mk('τ_O₂ = h/k, k 2 cm/h', 4.17, 2 / (2 * CM_PER_HOUR_TO_M_PER_DAY), 0.03, 'rel', 'd', 'Expected: synthesis E24 (non-reacting gas).'));
    out.push(mk('τ_O₂ = h/k, k 5 cm/h', 1.67, 2 / (5 * CM_PER_HOUR_TO_M_PER_DAY), 0.03, 'rel', 'd', 'Expected: synthesis E24.'));
    const scW = makeWaterState({ ...SC_MEAN, dic: dicAtPCO2(SC_MEAN.alkalinity, 420, { temperature: SC_MEAN.temperature, salinity: SC_MEAN.salinity }, {}, OPT.t23) });
    const scT = equilibrationTimescale(scW, 2 * CM_PER_HOUR_TO_M_PER_DAY, 2, OPT.t23);
    out.push(mk('B, SC mean at 420 µatm', PY.E24.scMean420.B, scT.slowdownVsInertGas, 0.03, 'rel', undefined, pyNote('14.38 [C]')));
    out.push(mk('τ_CO₂, SC mean at 420 µatm, h 2 m, k 2 cm/h', (2 * PY.E24.scMean420.B) / (2 * CM_PER_HOUR_TO_M_PER_DAY), scT.tau, 0.03, 'rel', 'd', pyNote('59.9 d [C]')));
    const l4T = equilibrationTimescale(l4Water(), 2 * CM_PER_HOUR_TO_M_PER_DAY, 2, OPT.seacarb);
    out.push(mk('B, L4', PY.E24.l4.B, l4T.slowdownVsInertGas, 0.03, 'rel', undefined, pyNote('13.19 [C]')));
    return out;
  },
};

const E24B: ValidationTarget = {
  id: 'E24b',
  title: 'Box model: e-folding time of a small DIC excess in a closed 2 m box (k 2 cm/h) vs the linear τ',
  module: 'box',
  status: 'X',
  source: 'docs/SCIENCE_SYNTHESIS.md E24, B2 and B3 ([C]); box model src/models/box.ts',
  description:
    'Module 3 box: TA 2100, S 29, 25 °C, seacarb defaults, closed (no flushing), depth 2 m, fixed k₆₀₀ chosen so that k = 2 cm/h at ' +
    "the water's Schmidt number, air at 1 atm with xCO₂ giving pCO₂ = 400, 1000 or 2000 µatm. Start: equilibrium DIC + 0.5 µmol/kg; " +
    'the time at which the excess falls to 1/e of its start is interpolated from the output (step 0.25 d). Expected: τ from the ' +
    'PyCO2SYS linear time constant (synthesis 62.8 / 18.5 / 8.5 d); ±3 %.',
  run() {
    const o = OPT.seacarb;
    const out: TargetCheck[] = [];
    const { temperature: T, salinity: S, alkalinity: TA } = E24_WATER;
    const k600 = 2 * Math.sqrt(schmidtCO2(T, S) / 600);
    const syn: Record<string, string> = { '400': '62.8', '1000': '18.5', '2000': '8.5' };
    for (const p of ['400', '1000', '2000']) {
      const dEq = dicAtPCO2(TA, Number(p), { temperature: T, salinity: S }, {}, o);
      const tauLin = (2 * PY.E24.states[p].B) / (2 * CM_PER_HOUR_TO_M_PER_DAY);
      const delta = 0.5;
      const res = runBox({
        options: o,
        initial: makeWaterState({ temperature: T, salinity: S, alkalinity: TA, dic: dEq + delta }),
        depth: 2,
        residenceTime: Infinity,
        atmosphere: { xCO2: atmosphereForPCO2(Number(p), T, S).xCO2, pressureAtm: 1 },
        wind: 0,
        gasTransfer: { method: 'fixed', k600 },
        oxygenExchange: false,
        duration: Math.ceil(1.6 * tauLin),
        outputStep: 0.25,
        equilibrationDiagnostics: false,
        integrator: { rtol: 1e-11, atolConcentration: 1e-10 },
      });
      const excess = res.run.states.map((s) => s.dic - dEq);
      const target = delta / Math.E;
      let tE = Number.NaN;
      for (let i = 1; i < excess.length; i++) {
        if (excess[i] <= target) {
          const f = Math.log(excess[i - 1] / target) / Math.log(excess[i - 1] / excess[i]);
          tE = res.times[i - 1] + f * (res.times[i] - res.times[i - 1]);
          break;
        }
      }
      const k = res.environment.kCO2[0];
      const uptake = res.totals.localAirSea.run;
      out.push(mk(`k at the water's Schmidt number, ${p} µatm`, 2, k, 1e-9, 'rel', 'cm/h', 'Set through the fixed k₆₀₀.'));
      out.push(mk(`e-folding time of the DIC excess, ${p} µatm`, tauLin, tE, 0.03, 'rel', 'd', pyNote(`${syn[p]} d [C]`, `Box run, 0.5 µmol/kg excess; ${res.stats.steps} steps.`)));
      out.push(
        mk(
          `air–sea flux direction for a DIC excess, ${p} µatm (−1 = out of the water)`,
          -1,
          Math.sign(uptake),
          0,
          'abs',
          undefined,
          `Cumulative local flux ${g(uptake * 1000, 4)} mmol/m² (+ = into the water).`,
        ),
      );
    }
    return out;
  },
};

// =====================================================================================================================
// E25, E26
// =====================================================================================================================
const E25: ValidationTarget = {
  id: 'E25',
  title: 'Minor Point finite steps: Shinnecock SC mean at 420 µatm, 50 µmol/kg calcification with and without production',
  module: 'processes',
  status: 'X',
  source: 'docs/SCIENCE_SYNTHESIS.md E25 and F2 ([C] verify_synth.R §6)',
  description:
    'SC mean (TA 2098.2, S 28.8, 25.3 °C, CO2SYS-style M10, Lee boron) at equilibrium with 420 µatm. Registry vectors: CaCO₃ ' +
    'precipitation ×50; plus Redfield production on NO₃⁻ ×43.09 µmol C/kg (net ΔTA ≈ ΔDIC ≈ −93.09) or on NH₄⁺ ×58.24 (≈ −108.24). ' +
    'Only the TA and DIC changes are applied (nutrient alkalinity ignored, as in the synthesis). Then pCO₂ in the closed system ' +
    'and the eventual exchange on re-equilibration with 420 µatm (+ = uptake into the water). ±0.1.',
  run() {
    const o = OPT.t23;
    const c = { temperature: SC_MEAN.temperature, salinity: SC_MEAN.salinity };
    const dic0 = dicAtPCO2(SC_MEAN.alkalinity, 420, c, {}, o);
    const calc = processDeltas('caco3_precipitation', 50);
    const no3 = processDeltas('photosynthesis_nitrate', 43.09);
    const nh4 = processDeltas('photosynthesis_ammonium', 58.24);
    const cases: [key: 'calcification' | 'plusNitrate' | 'plusAmmonium', label: string, dTA: number, dDIC: number, synP: string, synU: string][] = [
      ['calcification', 'calcification alone', calc.alkalinity, calc.dic, '519.1', '−33.96 (release 33.96, ψ_eff 0.679)'],
      ['plusNitrate', 'with NO₃⁻-fuelled production', calc.alkalinity + no3.alkalinity, calc.dic + no3.dic, '384.5', '14.94'],
      ['plusAmmonium', 'with NH₄⁺-fuelled production', calc.alkalinity + nh4.alkalinity, calc.dic + nh4.dic, '378.8', '17.34'],
    ];
    const out: TargetCheck[] = [mk('DIC at 420 µatm', PY.E25.dic0, dic0, 0.1, 'abs', 'µmol/kg', pyNote('1870.4 [C]'))];
    for (const [key, label, dTA, dDIC, synP, synU] of cases) {
      const ta = SC_MEAN.alkalinity + dTA;
      const dic = dic0 + dDIC;
      const s = stateFromTADIC(ta, dic, c, {}, o);
      const uptake = dicAtPCO2(ta, 420, c, {}, o) - dic;
      out.push(mk(`pCO₂, ${label} (closed)`, PY.E25.cases[key].pCO2, s.pCO2, 0.1, 'abs', 'µatm', pyNote(`${synP} [C]`, `ΔTA ${g(dTA, 6)}, ΔDIC ${g(dDIC, 6)}.`)));
      out.push(mk(`eventual exchange, ${label} (+ = into the water)`, PY.E25.cases[key].uptake, uptake, 0.1, 'abs', 'µmol/kg', pyNote(`${synU} [C]`)));
    }
    return out;
  },
};

const E26: ValidationTarget = {
  id: 'E26',
  title: 'Chen et al. (2025) initial mesocosm water: computed state and the measured-pH discrepancy (data quality)',
  module: 'engine',
  status: 'X',
  source: 'Chen et al. (2025) PNAS 122:e2504004122, p.2 and p.7; docs/SCIENCE_SYNTHESIS.md E26 and D3 ([C])',
  description:
    'TA 2750, DIC 2455, S 29.0, 25.9 °C, seacarb defaults. pCO₂ above 420 µatm means the water releases CO₂ (consistent with the ' +
    'observed efflux on 8 Jun). The measured pH ≈ 8.03 (NBS-type electrode) is ~0.15 below the computed pH_NBS: a data-quality ' +
    'question, not a validation failure. Expected values: PyCO2SYS (synthesis [C] in the notes).',
  run() {
    const o = OPT.seacarb;
    const s = stateFromTADIC(2750, 2455, { temperature: 25.9, salinity: 29 }, {}, o);
    const w = makeWaterState({ temperature: 25.9, salinity: 29, alkalinity: 2750, dic: 2455 });
    const flux = airSeaCO2Flux(w, atmosphereForPCO2(420, 25.9, 29), 1, o).flux;
    const p = PY.E26;
    return [
      mk('pH_T', p.pH_total, s.pHTotal, 0.002, 'abs', 'total scale', pyNote('8.038 [C]')),
      mk('pH_NBS', p.pH_nbs, s.pHNBS, 0.01, 'abs', 'NBS scale', pyNote('≈8.18 [C]')),
      mk('pCO₂', p.pCO2, s.pCO2, 0.5, 'abs', 'µatm', pyNote('518.9 [C]')),
      mk('Ω_calcite', p.saturation_calcite, s.saturationCalcite, 0.01, 'abs', undefined, pyNote('5.89 [C]')),
      mk('air–sea flux direction at 420 µatm (−1 = out of the water)', -1, Math.sign(flux), 0, 'abs', undefined, `Flux at k = 1 m/d: ${g(flux, 4)} mmol m⁻² d⁻¹ (+ = into the water).`),
      printed('computed pH_NBS − measured pH (≈8.03)', '0.15', s.pHNBS - 8.03, 0.01, 'pH', 'Expected: synthesis D3/E26 (≈8.18 vs ≈8.03). The discrepancy is the data-quality flag.'),
    ];
  },
};

// =====================================================================================================================
// Export
// =====================================================================================================================

/** Engine, process and box-model targets (owned by the validation agent). */
export const ENGINE_TARGETS: ValidationTarget[] = [
  E1,
  E1B,
  E1C,
  E2,
  E3,
  E5,
  E6,
  E7,
  E8,
  E9,
  E10,
  E11,
  E11B,
  E11C,
  E11X,
  E12,
  E13,
  H27,
  E14,
  E15,
  E17,
  E22,
  E23,
  E24,
  E24B,
  E25,
  E26,
];

/** Constants and flagged (missing or assumed) inputs of each engine target, for display next to the results. */
export interface TargetInfo {
  /** constant set used, in words */
  constants: string;
  /** inputs that are missing in the source and were assumed, or other caveats a reader must see */
  flags: string[];
}

const T23_CONST = 'Preset "As Tomasetti et al. (2023), CO2SYS-style": Millero (2010) CO2SYS-style, Dickson 1990 KSO₄, Dickson & Riley 1979 KF, Lee 2010 boron';
const SEACARB_CONST = 'Preset "seacarb defaults" (here Lueker 2000, Perez & Fraga 1987 KF, Dickson 1990 KSO₄, Uppström 1974 boron)';
const T23_FLAGS = ['KF not stated by Tomasetti et al.: Dickson & Riley (1979) assumed (CO2SYS default)', 'Ksp not stated: Mucci (1983) assumed', 'Nutrients not measured: 0 assumed'];

export const ENGINE_TARGET_INFO: Readonly<Record<string, TargetInfo>> = {
  E1: { constants: T23_CONST, flags: T23_FLAGS },
  E1b: { constants: T23_CONST, flags: T23_FLAGS },
  E1c: { constants: T23_CONST, flags: [...T23_FLAGS, 'Expected values are extractor-derived, not published (status X)'] },
  E2: { constants: T23_CONST, flags: ['Silicate 20 and phosphate 2 µmol/kg are the critique\'s sensitivity values, not measurements'] },
  E3: { constants: T23_CONST, flags: ['Respiration is C-only (TA-neutral); organic matter composition not known', 'Ω uses Ca from salinity, as the source'] },
  E5: { constants: SEACARB_CONST, flags: ['Pernet et al. do not state their constants: seacarb defaults assumed (seacarb 3.3.3 cited)', 'xCO₂ → pCO₂ conversion not stated: 397 taken as pCO₂ (µatm)'] },
  E6: { constants: SEACARB_CONST, flags: ['Constants not stated: seacarb defaults assumed', '280 and 420 ppm taken as pCO₂ (µatm)'] },
  E7: { constants: SEACARB_CONST, flags: ['Hooper et al. do not state their constants: seacarb defaults assumed (seacarb 3.3.0 cited)', 'The printed "pCO₂" column is fCO₂ (H16)'] },
  E8: { constants: 'none (conservative mixing)', flags: [] },
  E9: { constants: SEACARB_CONST, flags: ['Figure-digitised values (±2 %)', 'Constants not stated: seacarb defaults assumed'] },
  E10: { constants: SEACARB_CONST, flags: ["Halloran et al.'s inputs are not stated: Hooper's L4 water used as a stand-in", 'Figure-digitised ratios (±4 %)'] },
  E11: { constants: 'CO2SYS / PyCO2SYS defaults (Lueker 2000)', flags: ["Zeebe's constants not stated", '"ppmv" read as pCO₂ (µatm)'] },
  E11b: { constants: 'seacarb defaults with k1k2 = "m10" (native total-scale fit)', flags: ["Zeebe's constants not stated", '"ppmv" read as pCO₂ (µatm)'] },
  E11c: { constants: 'CO2SYS defaults with Millero (2010) CO2SYS-style', flags: ["Zeebe's constants not stated", '"ppmv" read as pCO₂ (µatm)'] },
  E11x: { constants: 'CO2SYS / PyCO2SYS defaults (Lueker 2000)', flags: ['"ppmv" read as dry-air xCO₂ at 1 atm (alternative reading; diagnostic)'] },
  E12: { constants: 'CO2SYS / PyCO2SYS defaults (Lueker 2000)', flags: ["Zeebe's constants not stated"] },
  E13: { constants: `${SEACARB_CONST}; SC mean: ${T23_CONST}`, flags: ['SC mean water (TA 2098.2, S 28.8, 25.3 °C) is an extractor-derived mean [D]'] },
  H27: { constants: 'Presets "As Tomasetti et al. (2023)" CO2SYS-style and seacarb \'m10\'', flags: ['Expected values computed with seacarb (no PyCO2SYS equivalent of the native fit)'] },
  E14: { constants: `${SEACARB_CONST}; Shinnecock waters: ${T23_CONST}`, flags: ['No published Egleston values in the corpus (status X)'] },
  E15: { constants: T23_CONST, flags: ['Printed values with 2 decimals are checked to half their last digit'] },
  E17: { constants: 'none (stoichiometry)', flags: [] },
  E22: { constants: 'CO2SYS defaults (only K₀ and the fugacity factor enter)', flags: ['Test inputs are arbitrary (ext:ecosystem D4)'] },
  E23: { constants: `${SEACARB_CONST} (β of L4)`, flags: ['x and p derived from figures and charge values (ext:cdr_mrv C6), printed to 0.01 mM', 'mM treated as mmol/kg'] },
  E24: { constants: `${SEACARB_CONST}; SC mean: ${T23_CONST}`, flags: ['k = 2–5 cm/h is the critique\'s assumption (wind and k are MISSING for the sites)'] },
  E24b: { constants: SEACARB_CONST, flags: ['Fixed k; wind, flushing and processes off (closed box)'] },
  E25: { constants: T23_CONST, flags: ['Nutrient alkalinity of production ignored (TA and DIC vectors only), as in the synthesis'] },
  E26: { constants: SEACARB_CONST, flags: ['Chen et al. report no carbonate-system constants', 'Measured pH on an NBS-type electrode scale'] },
};
