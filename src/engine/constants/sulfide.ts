/**
 * Hydrogen sulfide dissociation constant KH2S = [H+][HS-]/[H2S] at 1 atm (total scale, mol/kg-SW).
 */

/**
 * Millero, Plese & Fernandez (1988), Limnol. Oceanogr. 33:269–274, as given by Yao & Millero (1995),
 * Aquat. Geochem. 1:53–88. Yao & Millero state a seawater-scale refit, but the values agree with the
 * total-scale Millero (1988) equation, so it is treated as total scale (CO2SYS v1.21 / PyCO2SYS convention):
 *   ln KH2S = 225.838 − 13275.3/T − 34.6435 ln T + 0.3449 S^½ − 0.0274 S
 */
export function kSulfideYaoMillero1995(temperatureK: number, salinity: number): number {
  const T = temperatureK;
  return Math.exp(225.838 - 13275.3 / T - 34.6435 * Math.log(T) + 0.3449 * Math.sqrt(salinity) - 0.0274 * salinity);
}
