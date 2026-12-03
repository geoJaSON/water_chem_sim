/**
 * CO2 solubility, fugacity and water vapour pressure.
 *
 *  - K0: Weiss (1974), Mar. Chem. 2:203–215, eq. 12 with the mol kg⁻¹ atm⁻¹ coefficients of Table I.
 *    Not pressure-corrected (PyCO2SYS default `opt_pressured_kCO2 = 0`).
 *  - Fugacity factor: Weiss (1974) eqs. 5–9 (virial coefficient B of CO2 and cross-virial term δ for CO2–air),
 *    evaluated at 1 atm total pressure; the (1 − xCO2)² term is neglected (xCO2 ≪ 1), as in CO2SYS.
 *  - Vapour pressure of seawater: Weiss & Price (1980), Mar. Chem. 8:347–359, eq. 10.
 */
import { ATM_IN_BAR, GAS_CONSTANT } from './common';

/** CO2 solubility coefficient K0 = [CO2*]/fCO2, mol kg-SW⁻¹ atm⁻¹ (Weiss 1974). */
export function k0Weiss1974(temperatureK: number, salinity: number): number {
  const t100 = temperatureK / 100;
  const lnK0 =
    -60.2409 +
    93.4517 / t100 +
    23.3585 * Math.log(t100) +
    salinity * (0.023517 - 0.023656 * t100 + 0.0047036 * t100 * t100);
  return Math.exp(lnK0);
}

/**
 * Fugacity factor fCO2/pCO2 (Weiss 1974): exp[(B + 2δ)·P / (R·T)], with
 *   B = −1636.75 + 12.0408 T − 3.27957e-2 T² + 3.16528e-5 T³  (cm³ mol⁻¹)
 *   δ = 57.7 − 0.118 T  (cm³ mol⁻¹)
 * and P the total pressure in bar. `totalPressureAtm` defaults to 1 atm (CO2SYS/PyCO2SYS convention).
 */
export function fugacityFactorWeiss1974(temperatureK: number, totalPressureAtm = 1): number {
  const T = temperatureK;
  const B = -1636.75 + 12.0408 * T - 0.0327957 * T * T + 3.16528e-5 * T * T * T;
  const delta = 57.7 - 0.118 * T;
  const pBar = totalPressureAtm * ATM_IN_BAR;
  return Math.exp(((B + 2 * delta) * pBar) / (GAS_CONSTANT * T));
}

/**
 * Water vapour pressure over seawater, atm (Weiss & Price 1980, eq. 10):
 *   ln(pH2O) = 24.4543 − 67.4509 (100/T) − 4.8489 ln(T/100) − 0.000544 S
 * Fit to Goff & Gratch (1946) with the vapour-pressure lowering by sea salt of Robinson (1954), valid
 * 273–313 K and S 0–40.
 */
export function vapourPressureWeissPrice1980(temperatureK: number, salinity: number): number {
  const pureWater = Math.exp(24.4543 - 67.4509 * (100 / temperatureK) - 4.8489 * Math.log(temperatureK / 100));
  return pureWater * Math.exp(-0.000544 * salinity);
}

/**
 * Factor converting pCO2 (moist air at equilibrium with the water) to the dry-air mole fraction:
 *   xCO2 = pCO2 / (P_atm − pH2O)   →   vpFactor = P_atm − pH2O   (atm; = 1 − pH2O at 1 atm)
 * (Weiss & Price 1980; DOE 1994 ch. 2).
 */
export function vpFactor(temperatureK: number, salinity: number, atmosphericPressureAtm = 1): number {
  return atmosphericPressureAtm - vapourPressureWeissPrice1980(temperatureK, salinity);
}
