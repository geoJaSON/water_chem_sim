/**
 * Seawater density at one standard atmosphere, EOS-80 (UNESCO 1981, Tech. Pap. Mar. Sci. 36; Millero & Poisson
 * 1981, Deep-Sea Res. 28A:625–629), as coded in Fofonoff & Millard (1983), UNESCO Tech. Pap. Mar. Sci. 44:
 *
 *   ρ(S, t, 0) = ρw(t) + A(t)·S + B(t)·S^1.5 + C·S²
 *   ρw = 999.842594 + 6.793952e-2 t − 9.095290e-3 t² + 1.001685e-4 t³ − 1.120083e-6 t⁴ + 6.536332e-9 t⁵
 *        (Bigg 1967, SMOW)
 *   A  = 8.24493e-1 − 4.0899e-3 t + 7.6438e-5 t² − 8.2467e-7 t³ + 5.3875e-9 t⁴
 *   B  = −5.72466e-3 + 1.0227e-4 t − 1.6546e-6 t²
 *   C  = 4.8314e-4
 *
 * EOS-80 is defined on the IPTS-68 temperature scale; input temperatures are ITS-90 and are converted with
 * t68 = 1.00024 · t90 (Saunders 1990, WOCE Newsletter 10). Valid for S 0–42, t −2 to 40 °C. Returns kg m⁻³.
 */
export function eos80Density(temperature: number, salinity: number): number {
  const t = 1.00024 * temperature;
  const S = salinity;
  const rhoW =
    999.842594 +
    t * (6.793952e-2 + t * (-9.09529e-3 + t * (1.001685e-4 + t * (-1.120083e-6 + t * 6.536332e-9))));
  const A = 8.24493e-1 + t * (-4.0899e-3 + t * (7.6438e-5 + t * (-8.2467e-7 + t * 5.3875e-9)));
  const B = -5.72466e-3 + t * (1.0227e-4 + t * -1.6546e-6);
  const C = 4.8314e-4;
  return rhoW + A * S + B * S * Math.sqrt(S) + C * S * S;
}
