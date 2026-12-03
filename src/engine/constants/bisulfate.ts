/**
 * Bisulfate dissociation constant KSO4 = [H+]F[SO4--]/[HSO4-], free scale, mol/kg-SW, at 1 atm.
 */
import type { KSO4Option } from '../types';
import { ionicStrength, waterMassFraction } from './common';

/**
 * Dickson (1990a), J. Chem. Thermodyn. 22:113–127, eqs. 22–23 and Table 4 (valid T 0–45 °C, S 5–45),
 * fitted in mol/kg-H2O (the printed e9 should read e8, as noted in CO2SYS):
 *   ln KS = −4276.1/T + 141.328 − 23.093 ln T + (−13856/T + 324.57 − 47.986 ln T) I^½
 *           + (35474/T − 771.54 + 114.723 ln T) I − (2698/T) I^1.5 + (1776/T) I²
 */
function dickson1990(T: number, S: number): number {
  const lnT = Math.log(T);
  const I = ionicStrength(S);
  const sqrtI = Math.sqrt(I);
  const lnKS =
    -4276.1 / T +
    141.328 -
    23.093 * lnT +
    (-13856 / T + 324.57 - 47.986 * lnT) * sqrtI +
    (35474 / T - 771.54 + 114.723 * lnT) * I +
    (-2698 / T) * sqrtI * I +
    (1776 / T) * I * I;
  return Math.exp(lnKS) * waterMassFraction(S);
}

/**
 * Khoo, Ramette, Culberson & Bates (1977), Anal. Chem. 49:29–34, eq. 20 (T 5–40 °C, S 20–45), mol/kg-H2O:
 *   pKS = 647.59/T − 6.3451 + 0.019085 T − 0.5208 I^½
 */
function khoo1977(T: number, S: number): number {
  const I = ionicStrength(S);
  const pKS = 647.59 / T - 6.3451 + 0.019085 * T - 0.5208 * Math.sqrt(I);
  return Math.pow(10, -pKS) * waterMassFraction(S);
}

/**
 * Waters & Millero (2013), Mar. Chem. 149:8–22 (with the corrigendum of Waters, Millero & Woosley 2014),
 * mol/kg-H2O:
 *   log10 KS⁰ = 562.69486 − 102.5154 ln T − 1.117033e-4 T² + 0.2477538 T − 13273.76/T
 *   log10 (KS/KS⁰) = (4.24666 − 0.152671 T + 0.0267059 T ln T − 4.2128e-5 T²) S^½
 *                  + (0.2542181 − 0.00509534 T + 7.1589e-4 T ln T) S
 *                  + (−0.00291179 + 2.09968e-5 T) S^1.5 − 4.03724e-5 S²
 */
function watersMillero2013(T: number, S: number): number {
  const lnT = Math.log(T);
  const log10KS0 = 562.69486 - 102.5154 * lnT - 0.0001117033 * T * T + 0.2477538 * T - 13273.76 / T;
  const sqrtS = Math.sqrt(S);
  const log10Ratio =
    (4.24666 - 0.152671 * T + 0.0267059 * T * lnT - 0.000042128 * T * T) * sqrtS +
    (0.2542181 - 0.00509534 * T + 0.00071589 * T * lnT) * S +
    (-0.00291179 + 0.0000209968 * T) * sqrtS * S -
    0.0000403724 * S * S;
  return waterMassFraction(S) * Math.pow(10, log10Ratio + log10KS0);
}

export function kso4(option: KSO4Option, temperatureK: number, salinity: number): number {
  switch (option) {
    case 'dickson1990':
      return dickson1990(temperatureK, salinity);
    case 'khoo1977':
      return khoo1977(temperatureK, salinity);
    case 'waters_millero2013':
      return watersMillero2013(temperatureK, salinity);
    default: {
      const never: never = option;
      throw new Error(`Unknown KSO4 option: ${String(never)}`);
    }
  }
}
