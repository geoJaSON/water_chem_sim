/**
 * Silicic acid dissociation constant KSi = [H+][H3SiO4-]/[H4SiO4] at 1 atm (seawater scale, mol/kg-SW).
 */
import { ionicStrength, waterMassFraction } from './common';

/**
 * Yao & Millero (1995), Aquat. Geochem. 1:53–88, fitted in mol/kg-H2O (converted to mol/kg-SW):
 *   ln KSi = −8904.2/T + 117.4 − 19.334 ln T + (−458.79/T + 3.5913) I^½ + (188.74/T − 1.5998) I
 *            + (−12.1652/T + 0.07871) I²
 */
export function kSilicateYaoMillero1995(temperatureK: number, salinity: number): number {
  const T = temperatureK;
  const I = ionicStrength(salinity);
  const lnKSi =
    -8904.2 / T +
    117.4 -
    19.334 * Math.log(T) +
    (-458.79 / T + 3.5913) * Math.sqrt(I) +
    (188.74 / T - 1.5998) * I +
    (-12.1652 / T + 0.07871) * I * I;
  return Math.exp(lnKSi) * waterMassFraction(salinity);
}
