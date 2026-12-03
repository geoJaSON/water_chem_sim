/**
 * Phosphoric acid dissociation constants KP1, KP2, KP3 at 1 atm (seawater scale, mol/kg-SW).
 */

/**
 * Yao & Millero (1995), Aquat. Geochem. 1:53–88:
 *   ln KP1 = −4576.752/T + 115.54 − 18.453 ln T + (−106.736/T + 0.69171) S^½ + (−0.65643/T − 0.01844) S
 *   ln KP2 = −8814.715/T + 172.1033 − 27.927 ln T + (−160.34/T + 1.3566) S^½ + (0.37335/T − 0.05778) S
 *   ln KP3 = −3070.75/T − 18.126 + (17.27039/T + 2.81197) S^½ + (−44.99486/T − 0.09984) S
 */
export function kPhosphateYaoMillero1995(
  temperatureK: number,
  salinity: number,
): { KP1: number; KP2: number; KP3: number } {
  const T = temperatureK;
  const S = salinity;
  const lnT = Math.log(T);
  const sqrtS = Math.sqrt(S);
  const lnKP1 = -4576.752 / T + 115.54 - 18.453 * lnT + (-106.736 / T + 0.69171) * sqrtS + (-0.65643 / T - 0.01844) * S;
  const lnKP2 = -8814.715 / T + 172.1033 - 27.927 * lnT + (-160.34 / T + 1.3566) * sqrtS + (0.37335 / T - 0.05778) * S;
  const lnKP3 = -3070.75 / T - 18.126 + (17.27039 / T + 2.81197) * sqrtS + (-44.99486 / T - 0.09984) * S;
  return { KP1: Math.exp(lnKP1), KP2: Math.exp(lnKP2), KP3: Math.exp(lnKP3) };
}
