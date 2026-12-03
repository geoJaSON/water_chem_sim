/**
 * Pressure corrections of the stoichiometric acid–base constants, Millero (1995), GCA 59:661–677, Table 9 and
 * eqs. 90–92 (same as Millero 1979, 1983), with the corrections to typographical errors used in CO2SYS
 * (Lewis & Wallace 1998) and PyCO2SYS 1.8.3.4:
 *   - the factor 10³ missing from Δκ is applied (Δκ values below are in cm³ mol⁻¹ bar⁻¹);
 *   - the ΔV coefficient a1 of B(OH)3 is +0.1622;
 *   - H2S uses the seawater values of Millero (1983) (ΔV = −11.07 …, Δκ = (−2.89 + …)/1000);
 *   - KSi uses the boric acid values (Millero 1995 states they were estimated that way);
 *   - for the pure-water option, K1, K2 and KW use the freshwater values of Millero (1983).
 *
 * Each function returns K(P)/K(0) for hydrostatic pressure P in bar and temperature t in °C (T in K for RT).
 * The coefficients have no salinity dependence: they assume S ≈ 35. They are applied to constants on the
 * seawater scale (free scale for KSO4 and KF), as CO2SYS does.
 */
import { pressureFactor } from './common';

export function pfK1(t: number, T: number, P: number): number {
  return pressureFactor(-25.5 + 0.1271 * t, (-3.08 + 0.0877 * t) / 1000, P, T);
}

export function pfK2(t: number, T: number, P: number): number {
  return pressureFactor(-15.82 - 0.0219 * t, (1.13 - 0.1475 * t) / 1000, P, T);
}

/** Freshwater K1 (Millero 1983, Chemical Oceanography vol. 8, ch. 43). */
export function pfK1Freshwater(t: number, T: number, P: number): number {
  return pressureFactor(
    -30.54 + 0.1849 * t - 0.0023366 * t * t,
    (-6.22 + 0.1368 * t - 0.001233 * t * t) / 1000,
    P,
    T,
  );
}

/** Freshwater K2 (Millero 1983). */
export function pfK2Freshwater(t: number, T: number, P: number): number {
  return pressureFactor(
    -29.81 + 0.115 * t - 0.001816 * t * t,
    (-5.74 + 0.093 * t - 0.001896 * t * t) / 1000,
    P,
    T,
  );
}

/** Boric acid (Millero 1979, from Culberson & Pytkowicz 1968 data). */
export function pfKB(t: number, T: number, P: number): number {
  return pressureFactor(-29.48 + 0.1622 * t - 0.002608 * t * t, -2.84 / 1000, P, T);
}

/** Water, seawater (Millero 1983). */
export function pfKW(t: number, T: number, P: number): number {
  return pressureFactor(-20.02 + 0.1119 * t - 0.001409 * t * t, (-5.13 + 0.0794 * t) / 1000, P, T);
}

/** Water, freshwater (Millero 1983). */
export function pfKWFreshwater(t: number, T: number, P: number): number {
  return pressureFactor(
    -25.6 + 0.2324 * t - 0.0036246 * t * t,
    (-7.33 + 0.1368 * t - 0.001233 * t * t) / 1000,
    P,
    T,
  );
}

export function pfKP1(t: number, T: number, P: number): number {
  return pressureFactor(-14.51 + 0.1211 * t - 0.000321 * t * t, (-2.67 + 0.0427 * t) / 1000, P, T);
}

export function pfKP2(t: number, T: number, P: number): number {
  return pressureFactor(-23.12 + 0.1758 * t - 0.002647 * t * t, (-5.15 + 0.09 * t) / 1000, P, T);
}

export function pfKP3(t: number, T: number, P: number): number {
  return pressureFactor(-26.57 + 0.202 * t - 0.003042 * t * t, (-4.08 + 0.0714 * t) / 1000, P, T);
}

/** Silicic acid: boric-acid values (no published values; Millero 1995). */
export function pfKSi(t: number, T: number, P: number): number {
  return pfKB(t, T, P);
}

export function pfKH2S(t: number, T: number, P: number): number {
  return pressureFactor(-11.07 - 0.009 * t - 0.000942 * t * t, (-2.89 + 0.054 * t) / 1000, P, T);
}

export function pfKNH4(t: number, T: number, P: number): number {
  return pressureFactor(-26.43 + 0.0889 * t - 0.000905 * t * t, (-5.03 + 0.0814 * t) / 1000, P, T);
}

/** Bisulfate (free scale). */
export function pfKSO4(t: number, T: number, P: number): number {
  return pressureFactor(-18.03 + 0.0466 * t + 0.000316 * t * t, (-4.53 + 0.09 * t) / 1000, P, T);
}

/** Hydrogen fluoride (free scale). */
export function pfKF(t: number, T: number, P: number): number {
  return pressureFactor(-9.78 - 0.009 * t - 0.000942 * t * t, (-3.91 + 0.054 * t) / 1000, P, T);
}
