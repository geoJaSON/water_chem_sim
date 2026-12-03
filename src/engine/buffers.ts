/**
 * Buffer factors by exact (analytic) implicit differentiation of the full alkalinity equation, including every
 * non-carbonate contributor (borate, water, phosphate, silicate, ammonia, sulfide, HSO4-, HF, free H+).
 *
 * Let h = [H+] (on the constants' scale), C = DIC, and
 *   D = h² + K1h + K1K2,  a(h) = K1(h + 2K2)/D  (carbonate alkalinity per unit DIC),
 *   TA = C·a(h) + N(h),   CO2* = C·h²/D,   CO3 = C·K1K2/D.
 * With TA_h = ∂TA/∂h|C = C·a'(h) + N'(h) < 0, a'(h) = −K1(h² + 4K2h + K1K2)/D²,
 *   ∂ln[CO2*] / ∂h|C = K1(h + 2K2)/(h·D),   ∂ln CO3/∂h|C = −(2h + K1)/D.
 * At constant TA: dh/dC = −a/TA_h; at constant DIC: dh/dTA = 1/TA_h.
 *
 * Egleston, Sabine & Morel (2010), Global Biogeochem. Cycles 24:GB1002 (with the corrections of Álvarez et al.
 * 2014 / Orr et al. 2018 implicit in exact differentiation):
 *   γ_DIC = (∂ln[CO2*] / ∂DIC)⁻¹|TA,  β_DIC = (∂ln h/∂DIC)⁻¹|TA,  ω_DIC = (∂ln Ω/∂DIC)⁻¹|TA,
 *   γ_Alk = (∂ln[CO2*] / ∂TA)⁻¹|DIC,  β_Alk = (∂ln h/∂TA)⁻¹|DIC,  ω_Alk = (∂ln Ω/∂TA)⁻¹|DIC.
 * Revelle factor = (∂ln pCO2/∂ln DIC)|TA = DIC/γ_DIC (Revelle & Suess 1957; Egleston et al. 2010 eq. 23), evaluated
 * as 1 + DIC·(∂ln[CO2*]/∂h)·(dh/dDIC), the same quantity without the division, so it is exact at DIC = 0 (limit 1).
 * Isocapnic quotient Q = (∂TA/∂DIC)|pCO2 (Humphreys et al. 2018, Mar. Chem. 199:1–11), obtained by moving along
 * constant CO2*: C(h) = CO2*·D/h², TA(h) = CO2*(K1/h + 2K1K2/h²) + N(h). ψ = 2/Q − 1 (Frankignoulle et al. 1994,
 * Limnol. Oceanogr. 39:458–462; Humphreys et al. 2018 eq. 9).
 *
 * These are the same derivatives PyCO2SYS 1.8.3.4 obtains by automatic differentiation.
 */
import type { KSet } from './constants';
import { nonCarbonateAlkalinitySlope, type NutrientTotals } from './solve';
import type { BufferFactors } from './types';

/** Buffer factors at [H+] = h and DIC (mol/kg). γ, β, ω reported in µmol/kg. */
export function computeBuffers(h: number, DIC: number, K: KSet, n: NutrientTotals): BufferFactors {
  const K1 = K.K1;
  const K2 = K.K2;
  const D = h * h + K1 * h + K1 * K2;
  const a = (K1 * (h + 2 * K2)) / D;
  const da = (-K1 * (h * h + 4 * K2 * h + K1 * K2)) / (D * D);
  const Nh = nonCarbonateAlkalinitySlope(h, K, n);
  const TAh = DIC * da + Nh;
  const dlnCO2dh = (K1 * (h + 2 * K2)) / (h * D);
  const dlnCO3dh = -(2 * h + K1) / D;

  // constant TA
  const dhdC = -a / TAh;
  const gammaDIC = 1 / (1 / DIC + dlnCO2dh * dhdC);
  const betaDIC = h / dhdC;
  const omegaDIC = 1 / (1 / DIC + dlnCO3dh * dhdC);
  // constant DIC
  const gammaAlk = TAh / dlnCO2dh;
  const betaAlk = h * TAh;
  const omegaAlk = TAh / dlnCO3dh;

  const Q = isocapnicQuotient(h, DIC, K, Nh);
  return {
    // = DIC/γ_DIC = DIC·(1/DIC + dlnCO2dh·dhdC); written without 1/DIC so that DIC = 0 gives the limit 1, not 0/0
    revelleFactor: 1 + DIC * dlnCO2dh * dhdC,
    gammaDIC: gammaDIC * 1e6,
    betaDIC: betaDIC * 1e6,
    omegaDIC: omegaDIC * 1e6,
    gammaAlk: gammaAlk * 1e6,
    betaAlk: betaAlk * 1e6,
    omegaAlk: omegaAlk * 1e6,
    isocapnicQuotient: Q,
    psi: 2 / Q - 1,
    dDICdTA_isocapnic: 1 / Q,
  };
}

/**
 * Q = (∂TA/∂DIC)|CO2* = [CO2*(K1/h² + 4K1K2/h³) − N'(h)] / [CO2*(K1/h² + 2K1K2/h³)], with CO2* = DIC·h²/D.
 * `Nh` is N'(h).
 */
export function isocapnicQuotient(h: number, DIC: number, K: KSet, Nh: number): number {
  const K1 = K.K1;
  const K2 = K.K2;
  const D = h * h + K1 * h + K1 * K2;
  const CO2 = (DIC * h * h) / D;
  const u = K1 / (h * h);
  const v = (K1 * K2) / (h * h * h);
  return (CO2 * (u + 4 * v) - Nh) / (CO2 * (u + 2 * v));
}

/** (∂DIC/∂TA)|pCO2 = 1/Q at [H+] = h. */
export function isocapnicSlopeAt(h: number, DIC: number, K: KSet, n: NutrientTotals): number {
  return 1 / isocapnicQuotient(h, DIC, K, nonCarbonateAlkalinitySlope(h, K, n));
}
