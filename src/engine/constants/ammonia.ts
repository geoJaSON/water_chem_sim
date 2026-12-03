/**
 * Ammonium dissociation constant KNH4 = [H+][NH3]/[NH4+] at 1 atm (total scale, mol/kg-SW).
 */
import { waterMassFraction } from './common';

/**
 * Clegg & Whitfield (1995), GCA 59:2403–2421, eq. 18 (total scale, mol/kg-H2O; t −2 to 40 °C, S 0–40),
 * converted to mol/kg-SW:
 *   pK = 9.244605 − 2729.33 (1/298.15 − 1/T) + (0.04203362 − 11.24742/T) S^¼
 *        + (−13.6416 + 1.176949 T^½ − 0.02860785 T + 545.4834/T) S^½
 *        + (−0.1462507 + 0.0090226468 T^½ − 0.0001471361 T + 10.5425/T) S^1.5
 *        + (0.004669309 − 0.0001691742 T^½ − 0.5677934/T) S² + (−2.354039e-5 + 0.009698623/T) S^2.5
 */
export function kAmmoniumCleggWhitfield1995(temperatureK: number, salinity: number): number {
  const T = temperatureK;
  const S = salinity;
  const sqrtT = Math.sqrt(T);
  const sqrtS = Math.sqrt(S);
  const pK =
    9.244605 -
    2729.33 * (1 / 298.15 - 1 / T) +
    (0.04203362 - 11.24742 / T) * Math.pow(S, 0.25) +
    (-13.6416 + 1.176949 * sqrtT - 0.02860785 * T + 545.4834 / T) * sqrtS +
    (-0.1462507 + 0.0090226468 * sqrtT - 0.0001471361 * T + 10.5425 / T) * sqrtS * S +
    (0.004669309 - 0.0001691742 * sqrtT - 0.5677934 / T) * S * S +
    (-2.354039e-5 + 0.009698623 / T) * S * S * sqrtS;
  return Math.pow(10, -pK) * waterMassFraction(S);
}
