/**
 * Stoichiometric solubility products of calcite and aragonite, (mol/kg-SW)², with pressure correction.
 */
import { GAS_CONSTANT } from './common';

/**
 * Calcite, Mucci (1983), Am. J. Sci. 283:780–799 (S 5–44, T 5–40 °C):
 *   log10 Ksp = −171.9065 − 0.077993 T + 2839.319/T + 71.595 log10 T
 *               + (−0.77712 + 0.0028426 T + 178.34/T) S^½ − 0.07711 S + 0.0041249 S^1.5
 * Pressure correction with ΔV = −48.76 + 0.5304 t and Δκ = (−11.76 + 0.3692 t)·10⁻³ (Ingle 1975, Mar. Chem.
 * 3:301–319, as given by Millero 1979/1995 with the sign typos of Millero 1995 corrected, as in CO2SYS).
 */
export function kspCalciteMucci1983(temperatureK: number, salinity: number, pressureBar: number): number {
  const T = temperatureK;
  const S = salinity;
  const sqrtS = Math.sqrt(S);
  const log10K =
    -171.9065 -
    0.077993 * T +
    2839.319 / T +
    71.595 * Math.log10(T) +
    (-0.77712 + 0.0028426 * T + 178.34 / T) * sqrtS -
    0.07711 * S +
    0.0041249 * sqrtS * S;
  const t = T - 273.15;
  const deltaV = -48.76 + 0.5304 * t;
  const kappa = (-11.76 + 0.3692 * t) / 1000;
  const lnFactor = ((-deltaV + 0.5 * kappa * pressureBar) * pressureBar) / (GAS_CONSTANT * T);
  return Math.pow(10, log10K) * Math.exp(lnFactor);
}

/**
 * Aragonite, Mucci (1983):
 *   log10 Ksp = −171.945 − 0.077993 T + 2903.293/T + 71.595 log10 T
 *               + (−0.068393 + 0.0017276 T + 88.135/T) S^½ − 0.10018 S + 0.0059415 S^1.5
 * Pressure correction (Millero 1979): ΔV(aragonite) = ΔV(calcite) + 2.8 cm³/mol, same Δκ as calcite.
 */
export function kspAragoniteMucci1983(temperatureK: number, salinity: number, pressureBar: number): number {
  const T = temperatureK;
  const S = salinity;
  const sqrtS = Math.sqrt(S);
  const log10K =
    -171.945 -
    0.077993 * T +
    2903.293 / T +
    71.595 * Math.log10(T) +
    (-0.068393 + 0.0017276 * T + 88.135 / T) * sqrtS -
    0.10018 * S +
    0.0059415 * sqrtS * S;
  const t = T - 273.15;
  const deltaV = -48.76 + 0.5304 * t + 2.8;
  const kappa = (-11.76 + 0.3692 * t) / 1000;
  const lnFactor = ((-deltaV + 0.5 * kappa * pressureBar) * pressureBar) / (GAS_CONSTANT * T);
  return Math.pow(10, log10K) * Math.exp(lnFactor);
}
