/**
 * Conservative totals estimated from practical salinity, mol/kg-SW.
 * (Total boron options are in ./borate.ts.)
 */

/**
 * Total calcium, Riley & Tongudai (1967), Chem. Geol. 2:263–269: Ca/Cl = 0.02128 g/g →
 *   [Ca] = (0.02128 / 40.087) · (S / 1.80655) mol/kg  (≈ 0.010285 · S/35)
 * 40.087 is the number CO2SYS and PyCO2SYS use, kept here for exact agreement with them. It is not the molar mass
 * of calcium: the IUPAC standard atomic weight is 40.078 g/mol (used by seacarb), which gives Ca and Ω higher by
 * 40.087/40.078 − 1 = 0.022 %.
 */
export function calciumRileyTongudai1967(salinity: number): number {
  return ((0.02128 / 40.087) * salinity) / 1.80655;
}

/**
 * Total sulfate, Morris & Riley (1966), Deep-Sea Res. 13:699–705: SO4/Cl = 0.14 g/g →
 *   [SO4] = (0.14 / 96.062) · (S / 1.80655) mol/kg  (≈ 0.02824 · S/35)
 */
export function sulfateMorrisRiley1966(salinity: number): number {
  return ((0.14 / 96.062) * salinity) / 1.80655;
}

/**
 * Total fluoride, Riley (1965), Deep-Sea Res. 12:219–220: F/Cl = 6.7e-5 g/g →
 *   [F] = (0.000067 / 18.998) · (S / 1.80655) mol/kg  (≈ 0.000068 · S/35)
 */
export function fluorideRiley1965(salinity: number): number {
  return ((0.000067 / 18.998) * salinity) / 1.80655;
}
