/**
 * Ionic product of water KW = [H+][OH−] at 1 atm, seawater scale, mol²/kg-SW².
 */

/**
 * Millero (1995), GCA 59:661–677 (the CO2SYS seawater default):
 *   ln KW = 148.9802 − 13847.26/T − 23.6521 ln T + (−5.977 + 118.67/T + 1.0495 ln T) S^½ − 0.01615 S
 */
export function kwMillero1995(temperatureK: number, salinity: number): number {
  const T = temperatureK;
  const lnT = Math.log(T);
  return Math.exp(
    148.9802 - 13847.26 / T - 23.6521 * lnT + (-5.977 + 118.67 / T + 1.0495 * lnT) * Math.sqrt(salinity) -
      0.01615 * salinity,
  );
}

/**
 * Pure water (used with the Millero 1979 freshwater K1K2 option): Millero (1979), GCA 43:1651–1661, refit of
 * Harned & Owen (1958):  ln KW = 148.9802 − 13847.26/T − 23.6521 ln T
 */
export function kwMillero1979Freshwater(temperatureK: number): number {
  const T = temperatureK;
  return Math.exp(148.9802 - 13847.26 / T - 23.6521 * Math.log(T));
}
