/**
 * Boric acid: dissociation constant and total boron.
 */
import type { TotalBoronOption } from '../types';

/**
 * Boric acid dissociation constant KB (mol/kg-SW, total scale) at 1 atm.
 * Dickson (1990b), Deep-Sea Res. 37:755–766, eq. 23 (valid T 0–45 °C, S 5–45):
 *   ln KB = (−8966.90 − 2890.53 S^½ − 77.942 S + 1.728 S^1.5 − 0.0996 S²)/T
 *           + 148.0248 + 137.1942 S^½ + 1.62142 S
 *           + (−24.4344 − 25.085 S^½ − 0.2474 S) ln T + 0.053105 S^½ T
 */
export function kbDickson1990(temperatureK: number, salinity: number): number {
  const T = temperatureK;
  const S = salinity;
  const sqrtS = Math.sqrt(S);
  const lnKB =
    (-8966.9 - 2890.53 * sqrtS - 77.942 * S + 1.728 * sqrtS * S - 0.0996 * S * S) / T +
    148.0248 +
    137.1942 * sqrtS +
    1.62142 * S +
    (-24.4344 - 25.085 * sqrtS - 0.2474 * S) * Math.log(T) +
    0.053105 * sqrtS * T;
  return Math.exp(lnKB);
}

/**
 * Total boron (mol/kg-SW) from practical salinity.
 *  - Uppström (1974), Deep-Sea Res. 21:161–162: B/Cl = 0.232 mg/g → 0.0004157 · S/35 mol/kg.
 *  - Lee et al. (2010), GCA 74:1801–1811: 0.0004326 · S/35 mol/kg.
 *  - Kuliński et al. (2018), Mar. Chem. 204:11–19 (Baltic Sea): (10.838 S + 13.821) µmol/kg.
 */
export function totalBoron(option: TotalBoronOption, salinity: number): number {
  switch (option) {
    case 'uppstrom1974':
      return (0.0004157 * salinity) / 35;
    case 'lee2010':
      return (0.0004326 * salinity) / 35;
    case 'kulinski2018':
      return (10.838 * salinity + 13.821) / 1e6;
    default: {
      const never: never = option;
      throw new Error(`Unknown total boron option: ${String(never)}`);
    }
  }
}
