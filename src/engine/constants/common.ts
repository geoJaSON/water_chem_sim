/**
 * Physical constants and small helpers shared by the equilibrium-constant formulas.
 *
 * Conventions follow CO2SYS (Lewis & Wallace 1998; van Heuven et al. 2011; Orr et al. 2018) as implemented in
 * PyCO2SYS 1.8.3.4 (Humphreys et al. 2022, GMD 15:15–43).
 */

/**
 * Universal gas constant, cm³ bar K⁻¹ mol⁻¹ (= 8.314462618 J K⁻¹ mol⁻¹).
 * CODATA 2018 recommended value (Tiesinga et al. 2021, Rev. Mod. Phys. 93:025010).
 * This is the PyCO2SYS ≥ 1.8 default (`opt_gas_constant = 3`). It enters the pressure corrections
 * (Millero 1995) and the fugacity factor (Weiss 1974).
 */
export const GAS_CONSTANT = 83.14462618;

/** 0 °C in kelvin. */
export const KELVIN_OFFSET = 273.15;

/** One standard atmosphere in bar (exact by definition). */
export const ATM_IN_BAR = 1.01325;

/** Natural log of 10. */
export const LN10 = Math.LN10;

/**
 * Ionic strength of seawater (mol/kg-H2O) from practical salinity:
 *   I = 19.924 S / (1000 − 1.005 S)
 * DOE (1994) Handbook of methods for the analysis of the various parameters of the carbon dioxide system in
 * sea water, version 2, ch. 5, eq. 7.2.4 (Dickson & Goyet, eds.).
 */
export function ionicStrength(salinity: number): number {
  return (19.924 * salinity) / (1000 - 1.005 * salinity);
}

/**
 * Converts a constant expressed per kg of water (molality) to per kg of seawater:
 *   K(mol/kg-SW) = K(mol/kg-H2O) · (1 − 0.001005 S)
 * where 1 − 0.001005 S is the mass fraction of water in seawater (DOE 1994, ch. 5; Dickson 1990,
 * J. Chem. Thermodyn. 22:113–127).
 */
export function waterMassFraction(salinity: number): number {
  return 1 - 0.001005 * salinity;
}

/**
 * Generic pressure-correction factor for an equilibrium constant (Millero 1979, GCA 43:1651–1661; Millero 1995,
 * GCA 59:661–677, eqs. 90–92):
 *   ln(K_P / K_0) = −(ΔV / RT)·P + (0.5 Δκ / RT)·P²
 * with ΔV in cm³ mol⁻¹, Δκ in cm³ mol⁻¹ bar⁻¹, P the hydrostatic (gauge) pressure in bar and R in
 * cm³ bar K⁻¹ mol⁻¹. Returns K_P / K_0 (exactly 1 at P = 0).
 */
export function pressureFactor(deltaV: number, kappa: number, pressureBar: number, temperatureK: number): number {
  return Math.exp(((-deltaV + 0.5 * kappa * pressureBar) * pressureBar) / (GAS_CONSTANT * temperatureK));
}
