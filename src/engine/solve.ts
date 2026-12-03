/**
 * Carbonate-system solvers: the total alkalinity equation with every contributor, and [H+] for every input pair.
 *
 * Total alkalinity (Dickson 1981, Deep-Sea Res. 28A:609–623; DOE 1994 ch. 2; Wolf-Gladrow et al. 2007), with
 * NH3 and HS- included as in CO2SYS v1.21 / PyCO2SYS:
 *   TA = [HCO3-] + 2[CO3--] + [B(OH)4-] + [OH-] + [HPO4--] + 2[PO4---] − [H3PO4] + [H3SiO4-] + [NH3] + [HS-]
 *        − [H+]F − [HSO4-] − [HF]
 * Acid–base constants and [H+] are on one scale (KSet.scale); [H+]F = [H+]·toFree, and KSO4, KF are free-scale.
 *
 * Internal units: mol/kg-SW, atm. h = [H+] on KSet.scale, pH = −log10(h).
 *
 * TA(pH) at fixed DIC (or at fixed CO2*) is strictly increasing in pH: every term increases with pH (the
 * phosphate term because the mean number of dissociated protons increases with pH). The residual therefore has a
 * single root, which is found by Newton's method in pH with a sign-change bracket and bisection fallback
 * (|ΔpH| < 1e-12 at convergence). The initial value follows Munhoven (2013), GMD 6:1367–1388, section 3.2.2.
 */
import type { KSet } from './constants';
import { LN10 } from './constants/common';
import type { ParamType } from './types';

/** Nutrient totals, mol/kg-SW (all zero for the freshwater option, as in CO2SYS). */
export interface NutrientTotals {
  TP: number;
  TSi: number;
  TNH4: number;
  TH2S: number;
}

/** Search range for the pH solvers. Roots outside are rejected as non-physical. */
export const PH_MIN = -2;
export const PH_MAX = 16;
/** Convergence criterion on the last pH step. */
export const PH_TOLERANCE = 1e-12;
const MAX_ITERATIONS = 200;

// Module-level scratch registers (no allocation in hot loops).
let ncValue = 0;
let ncSlope = 0;

/**
 * Non-carbonate alkalinity N(h) (mol/kg) and dN/dh, written to the scratch registers ncValue and ncSlope.
 */
function evalNonCarbonate(h: number, K: KSet, n: NutrientTotals): void {
  // Borate
  const kbh = K.KB + h;
  let value = (K.TB * K.KB) / kbh;
  let slope = (-K.TB * K.KB) / (kbh * kbh);
  // Water
  value += K.KW / h;
  slope -= K.KW / (h * h);
  // Phosphate: [HPO4] + 2[PO4] − [H3PO4] (Dickson's zero level H2PO4-)
  if (n.TP !== 0) {
    const h2 = h * h;
    const h3 = h2 * h;
    const k12 = K.KP1 * K.KP2;
    const k123 = k12 * K.KP3;
    const den = h3 + K.KP1 * h2 + k12 * h + k123;
    const num = k12 * h + 2 * k123 - h3;
    value += (n.TP * num) / den;
    const dNum = k12 - 3 * h2;
    const dDen = 3 * h2 + 2 * K.KP1 * h + k12;
    slope += (n.TP * (dNum * den - num * dDen)) / (den * den);
  }
  // Silicate
  if (n.TSi !== 0) {
    const d = K.KSi + h;
    value += (n.TSi * K.KSi) / d;
    slope -= (n.TSi * K.KSi) / (d * d);
  }
  // Ammonia
  if (n.TNH4 !== 0) {
    const d = K.KNH4 + h;
    value += (n.TNH4 * K.KNH4) / d;
    slope -= (n.TNH4 * K.KNH4) / (d * d);
  }
  // Sulfide
  if (n.TH2S !== 0) {
    const d = K.KH2S + h;
    value += (n.TH2S * K.KH2S) / d;
    slope -= (n.TH2S * K.KH2S) / (d * d);
  }
  // Free H+, HSO4-, HF (KSO4 and KF on the free scale)
  const tf = K.toFree;
  const hf = h * tf;
  value -= hf;
  slope -= tf;
  if (K.TSO4 !== 0) {
    const d = hf + K.KSO4;
    value -= (K.TSO4 * hf) / d;
    slope -= (K.TSO4 * tf * K.KSO4) / (d * d);
  }
  if (K.TF !== 0) {
    const d = hf + K.KF;
    value -= (K.TF * hf) / d;
    slope -= (K.TF * tf * K.KF) / (d * d);
  }
  ncValue = value;
  ncSlope = slope;
}

/** Non-carbonate alkalinity N(h), mol/kg. */
export function nonCarbonateAlkalinity(h: number, K: KSet, n: NutrientTotals): number {
  evalNonCarbonate(h, K, n);
  return ncValue;
}

/** dN/dh (dimensionless; mol/kg per mol/kg of H+). */
export function nonCarbonateAlkalinitySlope(h: number, K: KSet, n: NutrientTotals): number {
  evalNonCarbonate(h, K, n);
  return ncSlope;
}

/** Initial [H+] for the TA–DIC solver from the carbonate–borate cubic (Munhoven 2013, sect. 3.2.2). */
function initialHFromTADIC(TA: number, DIC: number, K: KSet): number {
  const { K1, K2, KB, TB } = K;
  if (TA <= 0) return 1e-3;
  if (TA >= 2 * DIC + TB) return 1e-10;
  const c2 = KB * (1 - TB / TA) + K1 * (1 - DIC / TA);
  const c1 = K1 * (KB * (1 - TB / TA - DIC / TA) + K2 * (1 - (2 * DIC) / TA));
  const c0 = K1 * K2 * KB * (1 - (2 * DIC + TB) / TA);
  return cubicRootEstimate(c2, c1, c0);
}

/** Initial [H+] for the TA–CO2* solver from the carbonate–borate cubic (after Munhoven 2013). */
function initialHFromTACO2(TA: number, CO2: number, K: KSet): number {
  const { K1, K2, KB, TB } = K;
  if (TA <= 0) return 1e-3;
  const c2 = KB - (TB * KB + K1 * CO2) / TA;
  const c1 = (-K1 * CO2 * (KB + 2 * K2)) / TA;
  const c0 = (-2 * K1 * K2 * KB * CO2) / TA;
  return cubicRootEstimate(c2, c1, c0);
}

/**
 * Largest positive root of h³ + c2 h² + c1 h + c0 (c0 < 0) estimated from a second-order expansion about the
 * local minimum (Munhoven 2013, eqs. 37–39). Falls back to pH 7.
 */
function cubicRootEstimate(c2: number, c1: number, c0: number): number {
  const disc = c2 * c2 - 3 * c1;
  if (disc > 0) {
    const sq = Math.sqrt(disc);
    const hMin = c2 < 0 ? (sq - c2) / 3 : -c1 / (c2 + sq);
    const p = ((hMin + c2) * hMin + c1) * hMin + c0;
    if (p < 0) {
      const h0 = hMin + Math.sqrt(-p / sq);
      if (h0 > 0 && Number.isFinite(h0)) return h0;
    }
  }
  return 1e-7;
}

const MODE_TA_DIC = 0;
const MODE_TA_CO2 = 1;
let resF = 0;
let resSlope = 0;

/** Residual TA(pH) − TA and its pH derivative for the two iterative solvers. */
function evalResidual(mode: number, h: number, TA: number, X: number, K: KSet, n: NutrientTotals): void {
  evalNonCarbonate(h, K, n);
  const K1 = K.K1;
  const K2 = K.K2;
  let carb: number;
  let dCarb: number;
  if (mode === MODE_TA_DIC) {
    // X = DIC: carbonate alkalinity DIC·K1(h + 2K2)/(h² + K1h + K1K2)
    const D = h * h + K1 * h + K1 * K2;
    carb = (X * K1 * (h + 2 * K2)) / D;
    dCarb = (-X * K1 * (h * h + 4 * K2 * h + K1 * K2)) / (D * D);
  } else {
    // X = CO2*: carbonate alkalinity CO2*·(K1/h + 2K1K2/h²)
    const a = K1 / h;
    const b = (K1 * K2) / (h * h);
    carb = X * (a + 2 * b);
    dCarb = (-X * (a + 4 * b)) / h;
  }
  resF = carb + ncValue - TA;
  // d/dpH = d/dh · dh/dpH, dh/dpH = −ln(10)·h
  resSlope = -LN10 * h * (dCarb + ncSlope);
}

function describePair(mode: number, TA: number, X: number): string {
  const a = `TA = ${(TA * 1e6).toPrecision(6)} µmol/kg`;
  return mode === MODE_TA_DIC
    ? `${a}, DIC = ${(X * 1e6).toPrecision(6)} µmol/kg`
    : `${a}, CO2* = ${(X * 1e6).toPrecision(6)} µmol/kg`;
}

/** Bracketed Newton–bisection for the monotone residual TA(pH) − TA. Returns pH on KSet.scale. */
function solveAlkalinityPH(mode: number, TA: number, X: number, h0: number, K: KSet, n: NutrientTotals): number {
  let lo = PH_MIN;
  let hi = PH_MAX;
  let loChecked = false;
  let hiChecked = false;
  let pH = -Math.log10(h0);
  if (!(pH > lo && pH < hi)) pH = 8;
  for (let it = 0; it < MAX_ITERATIONS; it++) {
    const h = Math.pow(10, -pH);
    evalResidual(mode, h, TA, X, K, n);
    const f = resF;
    const slope = resSlope;
    if (!Number.isFinite(f) || !Number.isFinite(slope)) {
      throw new Error(
        `Carbonate solver failed: non-finite alkalinity residual at pH ${pH} (${describePair(mode, TA, X)}). ` +
          'Check inputs and constants.',
      );
    }
    if (f === 0) return pH;
    if (f > 0) {
      hi = pH;
      hiChecked = true;
    } else {
      lo = pH;
      loChecked = true;
    }
    let step = -f / slope;
    // Limit Newton jumps to one pH unit (as CO2SYS/PyCO2SYS do)
    if (step > 1) step = 1;
    else if (step < -1) step = -1;
    if (Math.abs(step) < PH_TOLERANCE) {
      // Converged. Test this before the bracket: the final correction can be smaller than the floating-point
      // spacing of pH, in which case pH + step === pH, which is also the bracket end just updated.
      const last = pH + step;
      return last > lo && last < hi ? last : pH;
    }
    let next = pH + step;
    if (!(next > lo && next < hi)) {
      // Newton left the bracket: confirm the outer end of the search range brackets the root, then bisect.
      if (next <= lo && !loChecked) {
        evalResidual(mode, Math.pow(10, -lo), TA, X, K, n);
        if (resF > 0) {
          throw new Error(
            `No physical solution: total alkalinity is too low for the other input (${describePair(mode, TA, X)}); ` +
              `the root lies below pH ${PH_MIN}.`,
          );
        }
        loChecked = true;
      }
      if (next >= hi && !hiChecked) {
        evalResidual(mode, Math.pow(10, -hi), TA, X, K, n);
        if (resF < 0) {
          throw new Error(
            `No physical solution: total alkalinity is too high for the other input (${describePair(mode, TA, X)}); ` +
              `the root lies above pH ${PH_MAX}.`,
          );
        }
        hiChecked = true;
      }
      next = 0.5 * (lo + hi);
      // Bisection converged (bracket narrower than the tolerance)
      if (hi - lo < PH_TOLERANCE) return next;
    }
    pH = next;
  }
  throw new Error(
    `Carbonate solver did not converge to |ΔpH| < ${PH_TOLERANCE} in ${MAX_ITERATIONS} iterations ` +
      `(${describePair(mode, TA, X)}).`,
  );
}

/** pH (on K.scale) from total alkalinity and DIC, mol/kg. A unique root exists for every TA when DIC ≥ 0. */
export function pHFromTADIC(TA: number, DIC: number, K: KSet, n: NutrientTotals): number {
  return solveAlkalinityPH(MODE_TA_DIC, TA, DIC, initialHFromTADIC(TA, DIC, K), K, n);
}

/** pH (on K.scale) from total alkalinity (mol/kg) and fCO2 (atm). */
export function pHFromTAfCO2(TA: number, fCO2: number, K: KSet, n: NutrientTotals): number {
  const CO2 = K.K0 * fCO2;
  return solveAlkalinityPH(MODE_TA_CO2, TA, CO2, initialHFromTACO2(TA, CO2, K), K, n);
}

/** Carbonate alkalinity per unit DIC: K1(h + 2K2)/(h² + K1h + K1K2). */
function carbonateAlkalinityFraction(h: number, K: KSet): number {
  return (K.K1 * (h + 2 * K.K2)) / (h * h + K.K1 * h + K.K1 * K.K2);
}

/** Total alkalinity (mol/kg) from DIC (mol/kg) and pH. */
export function alkalinityFromDICpH(DIC: number, pH: number, K: KSet, n: NutrientTotals): number {
  const h = Math.pow(10, -pH);
  return DIC * carbonateAlkalinityFraction(h, K) + nonCarbonateAlkalinity(h, K, n);
}

/**
 * DIC (mol/kg) from total alkalinity (mol/kg) and pH: DIC = (TA − N(h)) / [K1(h + 2K2)/(h² + K1h + K1K2)].
 * Throws if the pH is too high for the alkalinity (negative carbonate alkalinity ⇒ negative DIC).
 */
export function dicFromTApH(TA: number, pH: number, K: KSet, n: NutrientTotals): number {
  const h = Math.pow(10, -pH);
  const N = nonCarbonateAlkalinity(h, K, n);
  const carbAlk = TA - N;
  if (carbAlk < 0) {
    throw new Error(
      `No physical solution: at pH ${pH} (${K.scale} scale) the non-carbonate alkalinity ` +
        `(${(N * 1e6).toPrecision(6)} µmol/kg) exceeds TA (${(TA * 1e6).toPrecision(6)} µmol/kg), ` +
        'which would require negative DIC. The pH is impossibly high for this alkalinity.',
    );
  }
  return carbAlk / carbonateAlkalinityFraction(h, K);
}

/** DIC (mol/kg) from pH and fCO2 (atm): DIC = K0·fCO2·(1 + K1/h + K1K2/h²). */
export function dicFromPHfCO2(pH: number, fCO2: number, K: KSet): number {
  const h = Math.pow(10, -pH);
  return (K.K0 * fCO2 * (h * h + K.K1 * h + K.K1 * K.K2)) / (h * h);
}

/**
 * pH from DIC (mol/kg) and fCO2 (atm). With r = K0·fCO2/DIC = h²/(h² + K1h + K1K2), the positive root of
 * (1 − r)h² − r K1 h − r K1K2 = 0 is h = [r K1 + √((r K1)² + 4(1 − r) r K1K2)] / [2(1 − r)].
 * Requires 0 < CO2* < DIC.
 */
export function pHFromDICfCO2(DIC: number, fCO2: number, K: KSet): number {
  const CO2 = K.K0 * fCO2;
  const r = CO2 / DIC;
  if (!(r > 0) || !(r < 1)) {
    throw new Error(
      `No physical solution: CO2* = K0·fCO2 = ${(CO2 * 1e6).toPrecision(6)} µmol/kg must be > 0 and smaller than ` +
        `DIC = ${(DIC * 1e6).toPrecision(6)} µmol/kg (the pCO2/fCO2 is impossibly high for this DIC, or zero).`,
    );
  }
  const K1 = K.K1;
  const rk1 = r * K1;
  const h = (rk1 + Math.sqrt(rk1 * rk1 + 4 * (1 - r) * r * K1 * K.K2)) / (2 * (1 - r));
  return -Math.log10(h);
}

/** Core solution at one set of constants. Internal units (mol/kg, atm). */
export interface CoreSolution {
  pH: number;
  h: number;
  TA: number;
  DIC: number;
  /** atm */
  fCO2: number;
  pCO2: number;
  CO2: number;
  HCO3: number;
  CO3: number;
}

/** Map an input parameter type to an ordering index (TA < DIC < pH < pCO2/fCO2). */
function rank(t: ParamType): number {
  switch (t) {
    case 'alkalinity':
      return 0;
    case 'dic':
      return 1;
    case 'pH':
      return 2;
    case 'pCO2':
      return 3;
    case 'fCO2':
      return 4;
    default: {
      const never: never = t;
      throw new Error(`Unknown parameter type: ${String(never)}`);
    }
  }
}

/** Validate a single input value; throws on non-physical or non-finite values. */
export function checkParam(t: ParamType, v: number): void {
  if (!Number.isFinite(v)) throw new Error(`Input ${t} must be a finite number (got ${v}).`);
  switch (t) {
    case 'dic':
      if (v < 0) throw new Error(`DIC cannot be negative (got ${v} µmol/kg).`);
      break;
    case 'pCO2':
    case 'fCO2':
      if (v < 0) throw new Error(`${t} cannot be negative (got ${v} µatm).`);
      break;
    case 'pH':
      if (v < PH_MIN || v > PH_MAX) throw new Error(`pH ${v} is outside the supported range ${PH_MIN}–${PH_MAX}.`);
      break;
    case 'alkalinity':
      break;
  }
}

/**
 * Solve the carbonate system from any valid pair. Values in API units (µmol/kg, µatm, pH on K.scale).
 * The pair is order-independent. pCO2 + fCO2 is not a valid pair.
 */
export function solveCore(
  type1: ParamType,
  value1: number,
  type2: ParamType,
  value2: number,
  K: KSet,
  n: NutrientTotals,
): CoreSolution {
  if (type1 === type2) throw new Error(`The two input parameters must differ (both are ${type1}).`);
  checkParam(type1, value1);
  checkParam(type2, value2);
  // order so that a has the lower rank
  let ta = type1;
  let va = value1;
  let tb = type2;
  let vb = value2;
  if (rank(type2) < rank(type1)) {
    ta = type2;
    va = value2;
    tb = type1;
    vb = value1;
  }
  if ((ta === 'pCO2' || ta === 'fCO2') && (tb === 'pCO2' || tb === 'fCO2')) {
    throw new Error('pCO2 and fCO2 are not an independent pair: give one of them with TA, DIC or pH.');
  }
  // fCO2 (atm) from either gas input
  const gasGiven = tb === 'pCO2' || tb === 'fCO2';
  const fCO2In = tb === 'fCO2' ? vb * 1e-6 : tb === 'pCO2' ? vb * 1e-6 * K.fugFac : NaN;

  let pH: number;
  let TA: number;
  let DIC: number;
  if (ta === 'alkalinity') {
    TA = va * 1e-6;
    if (tb === 'dic') {
      DIC = vb * 1e-6;
      pH = pHFromTADIC(TA, DIC, K, n);
    } else if (tb === 'pH') {
      pH = vb;
      DIC = dicFromTApH(TA, pH, K, n);
    } else {
      pH = pHFromTAfCO2(TA, fCO2In, K, n);
      // At the root DIC = (TA − N)/a = CO2*·D/h²; the latter is never negative (pCO2 = 0 gives DIC = 0 exactly).
      DIC = dicFromPHfCO2(pH, fCO2In, K);
    }
  } else if (ta === 'dic') {
    DIC = va * 1e-6;
    if (tb === 'pH') {
      pH = vb;
    } else {
      pH = pHFromDICfCO2(DIC, fCO2In, K);
    }
    TA = alkalinityFromDICpH(DIC, pH, K, n);
  } else {
    // ta === 'pH', tb is a gas
    pH = va;
    DIC = dicFromPHfCO2(pH, fCO2In, K);
    TA = alkalinityFromDICpH(DIC, pH, K, n);
  }

  if (gasGiven) {
    const pCO2 = tb === 'pCO2' ? vb * 1e-6 : fCO2In / K.fugFac;
    return speciate(pH, TA, DIC, K, fCO2In, pCO2);
  }
  return speciate(pH, TA, DIC, K);
}

/**
 * Carbon speciation from pH and DIC: CO2* = DIC·h²/D, HCO3 = DIC·K1h/D, CO3 = DIC·K1K2/D with
 * D = h² + K1h + K1K2; fCO2 = [CO2*] / K0 and pCO2 = fCO2/fugacity factor unless they were inputs
 * (then CO2* = K0·fCO2).
 */
export function speciate(
  pH: number,
  TA: number,
  DIC: number,
  K: KSet,
  fCO2Given?: number,
  pCO2Given?: number,
): CoreSolution {
  const h = Math.pow(10, -pH);
  const K1 = K.K1;
  const K2 = K.K2;
  const D = h * h + K1 * h + K1 * K2;
  const HCO3 = (DIC * K1 * h) / D;
  const CO3 = (DIC * K1 * K2) / D;
  // When fCO2 is an input, CO2* = K0·fCO2 by definition (exact; DIC·h²/D equals it only to solver round-off).
  const CO2 = fCO2Given !== undefined ? K.K0 * fCO2Given : (DIC * h * h) / D;
  const fCO2 = fCO2Given ?? CO2 / K.K0;
  const pCO2 = pCO2Given ?? fCO2 / K.fugFac;
  return { pH, h, TA, DIC, fCO2, pCO2, CO2, HCO3, CO3 };
}

/** Core solution from TA and DIC in mol/kg (no unit conversion; used for output conditions). */
export function solveCoreTADIC(TA: number, DIC: number, K: KSet, n: NutrientTotals): CoreSolution {
  if (!Number.isFinite(TA) || !Number.isFinite(DIC)) throw new Error('TA and DIC must be finite numbers.');
  if (DIC < 0) throw new Error(`DIC cannot be negative (got ${DIC * 1e6} µmol/kg).`);
  return speciate(pHFromTADIC(TA, DIC, K, n), TA, DIC, K);
}

/** Alkalinity contributions (mol/kg) at [H+] = h. */
export interface AlkalinityPartsInternal {
  carbonate: number;
  borate: number;
  hydroxide: number;
  phosphate: number;
  silicate: number;
  ammonia: number;
  sulfide: number;
  hydrogenFree: number;
  bisulfate: number;
  hydrogenFluoride: number;
}

export function alkalinityParts(
  h: number,
  HCO3: number,
  CO3: number,
  K: KSet,
  n: NutrientTotals,
): AlkalinityPartsInternal {
  const h2 = h * h;
  const h3 = h2 * h;
  const k12 = K.KP1 * K.KP2;
  const k123 = k12 * K.KP3;
  const pDen = h3 + K.KP1 * h2 + k12 * h + k123;
  const hf = h * K.toFree;
  return {
    carbonate: HCO3 + 2 * CO3,
    borate: (K.TB * K.KB) / (K.KB + h),
    hydroxide: K.KW / h,
    phosphate: n.TP === 0 ? 0 : (n.TP * (k12 * h + 2 * k123 - h3)) / pDen,
    silicate: n.TSi === 0 ? 0 : (n.TSi * K.KSi) / (K.KSi + h),
    ammonia: n.TNH4 === 0 ? 0 : (n.TNH4 * K.KNH4) / (K.KNH4 + h),
    sulfide: n.TH2S === 0 ? 0 : (n.TH2S * K.KH2S) / (K.KH2S + h),
    hydrogenFree: hf,
    bisulfate: K.TSO4 === 0 ? 0 : (K.TSO4 * hf) / (hf + K.KSO4),
    hydrogenFluoride: K.TF === 0 ? 0 : (K.TF * hf) / (hf + K.KF),
  };
}
