/**
 * Tomasetti, S. J., Doall, M. H., Hallinan, B. D., Kraemer, J. R., & Gobler, C. J. (2023). Oyster reefs' control of
 * carbonate chemistry: Implications for oyster reef restoration in estuaries subject to coastal ocean acidification.
 * Global Change Biology, 29, 6572–6590. doi:10.1111/gcb.16960 — Table 5 (p. 6582).
 *
 * 27 discrete samples, Sedge region of western Shinnecock Bay, NY, 16 Jul – 10 Sep 2021.
 * SC = shared control, SR1 = Sedge reef 1 (built 2018), SR2 = Sedge reef 2 (built 2019).
 * Printed columns: TA, DIC (µmol/kg), salinity, temperature (°C), pH (total scale), pCO2 (µatm), CO3 (µmol/kg),
 * Ω calcite. Constants reported by the authors: Millero (2010) K1 K2, Dickson (1990) KSO4, Lee et al. (2010)
 * total boron; KF not stated (Dickson & Riley 1979 reproduces the table best); no nutrients; P = 0.
 * Cross-checked against the team's write-up (Tomasetti_Write_up_10_22_2026) — every TA/DIC value matches.
 *
 * Caveats (see docs/SCIENCE_SYNTHESIS.md D1): 6 of 9 events were between 02:30 and 08:30 EDT (night or early morning)
 * and all in summer, so anomalies must not be annualised; reef and control salinity differed by up to 0.84 and
 * temperature by up to 1.17 °C within pairs.
 * Times are UTC; local time is EDT = UTC − 4 h.
 */
export type TomasettiSite = 'SC' | 'SR1' | 'SR2';

export interface TomasettiSample {
  /** event label, local time (EDT) */
  event: string;
  utc: string;
  site: TomasettiSite;
  alkalinity: number;
  dic: number;
  salinity: number;
  temperature: number;
  /** printed values for validation */
  printed: { pHTotal: number; pCO2: number; CO3: number; omegaCalcite: number };
}

const row = (
  event: string,
  utc: string,
  site: TomasettiSite,
  alkalinity: number,
  dic: number,
  salinity: number,
  temperature: number,
  pHTotal: number,
  pCO2: number,
  CO3: number,
  omegaCalcite: number,
): TomasettiSample => ({ event, utc, site, alkalinity, dic, salinity, temperature, printed: { pHTotal, pCO2, CO3, omegaCalcite } });

export const TOMASETTI_TABLE5: TomasettiSample[] = [
  row('7/16 08:30', '2021-07-16T12:30Z', 'SC', 2138.7, 2053.5, 28.95, 25.828, 7.64, 1140.9, 81.7, 2.07),
  row('7/16 08:30', '2021-07-16T12:30Z', 'SR1', 2082.4, 2031.2, 28.81, 26.093, 7.53, 1454.3, 63.8, 1.62),
  row('7/16 08:30', '2021-07-16T12:30Z', 'SR2', 2076.1, 2020.21, 28.82, 26.056, 7.55, 1392.5, 65.7, 1.67),
  row('7/16 14:45', '2021-07-16T18:45Z', 'SC', 2022.3, 1800.66, 29.45, 27.261, 7.98, 445.1, 158.3, 4.01),
  row('7/16 14:45', '2021-07-16T18:45Z', 'SR1', 2023.3, 1817.25, 29.47, 27.149, 7.95, 486.8, 148.6, 3.76),
  row('7/16 14:45', '2021-07-16T18:45Z', 'SR2', 2027.5, 1821.82, 29.63, 26.786, 7.95, 485.0, 148.3, 3.74),
  row('7/26 17:30', '2021-07-26T21:30Z', 'SC', 2106.7, 1888.73, 28.8, 27.712, 7.96, 492.0, 159.8, 4.07),
  row('7/26 17:30', '2021-07-26T21:30Z', 'SR1', 2071.1, 1858.17, 28.78, 27.763, 7.95, 491.2, 155.5, 3.96),
  row('7/26 17:30', '2021-07-26T21:30Z', 'SR2', 2060.5, 1874.5, 28.74, 27.796, 7.89, 572.6, 138.4, 3.53),
  row('7/27 02:30', '2021-07-27T06:30Z', 'SC', 2146.1, 1996.69, 29.6, 24.986, 7.82, 713.6, 117.2, 2.94),
  row('7/27 02:30', '2021-07-27T06:30Z', 'SR1', 2063.8, 2000.75, 29.68, 24.708, 7.58, 1264.4, 68.1, 1.71),
  row('7/27 02:30', '2021-07-27T06:30Z', 'SR2', 2094, 1994.97, 29.53, 24.757, 7.7, 970.3, 87.2, 2.19),
  row('7/27 06:15', '2021-07-27T10:15Z', 'SC', 2161.3, 2143.25, 29.04, 24.8, 7.44, 1913.0, 51.5, 1.3),
  row('7/27 06:15', '2021-07-27T10:15Z', 'SR1', 2122, 2133.53, 28.76, 23.964, 7.35, 2323.7, 40.3, 1.02),
  row('7/27 06:15', '2021-07-27T10:15Z', 'SR2', 2095.1, 2101.67, 28.94, 24.117, 7.36, 2225.7, 41.2, 1.04),
  row('8/10 05:15', '2021-08-10T09:15Z', 'SC', 2106.4, 2094.48, 28.58, 23.62, 7.43, 1874.1, 47.5, 1.2),
  row('8/10 05:15', '2021-08-10T09:15Z', 'SR1', 2105, 2141.64, 28.29, 23.242, 7.28, 2742.8, 32.9, 0.83),
  row('8/10 05:15', '2021-08-10T09:15Z', 'SR2', 2103.3, 2115.95, 28.98, 23.679, 7.34, 2315.4, 39.4, 0.99),
  row('8/11 05:15', '2021-08-11T09:15Z', 'SC', 2095.7, 2077.61, 28.25, 24.6, 7.45, 1819.2, 49.8, 1.26),
  row('8/11 05:15', '2021-08-11T09:15Z', 'SR1', 2090.9, 2067.77, 28.23, 24.577, 7.46, 1737.1, 51.6, 1.31),
  row('8/11 05:15', '2021-08-11T09:15Z', 'SR2', 2100.3, 2089.06, 28.37, 24.503, 7.42, 1929.2, 47.4, 1.2),
  row('8/20 13:45', '2021-08-20T17:45Z', 'SC', 2108.1, 2007.18, 29.26, 26.717, 7.68, 1031.9, 89.4, 2.26),
  row('8/20 13:45', '2021-08-20T17:45Z', 'SR1', 2072, 1963.6, 28.42, 27.883, 7.7, 974.0, 93.3, 2.38),
  row('8/20 13:45', '2021-08-20T17:45Z', 'SR2', 2075, 1982.19, 29.03, 26.787, 7.66, 1069.3, 84.3, 2.14),
  row('9/10 06:15', '2021-09-10T10:15Z', 'SC', 1998.7, 2028.56, 27.27, 22.218, 7.31, 2403.1, 31.7, 0.81),
  row('9/10 06:15', '2021-09-10T10:15Z', 'SR1', 1986.2, 1982.92, 27.94, 21.704, 7.43, 1778.7, 40.9, 1.03),
  row('9/10 06:15', '2021-09-10T10:15Z', 'SR2', 1972.7, 1981.97, 28, 21.849, 7.38, 1989.8, 36.7, 0.93),
];

export const TOMASETTI_CITATION =
  'Tomasetti et al. (2023) Global Change Biology 29:6572–6590, Table 5 (doi:10.1111/gcb.16960). Raw data: Dryad doi:10.5061/dryad.37pvmcvrq.';

export const TOMASETTI_AOU_CITATION =
  'Tomasetti et al. (2023), Fig. 8b, p. 6583 (doi:10.1111/gcb.16960). Reef minus control ΔAOU digitized from plotted markers, rounded to 0.1 µmol/kg. Absolute site oxygen concentrations are unavailable from this figure.';

/**
 * Columns are SR1 (triangles) and SR2 (circles). The x-axis is reef minus control apparent oxygen utilization
 * in µmol/kg; positive means greater apparent oxygen use at the reef. These are graphical estimates, not
 * Table 5 or raw Dryad readings, and the displayed decimal place does not express measurement uncertainty.
 *
 * Reproduction: in the publisher PDF (page 12, printed p. 6583), Fig. 8b x ticks −60 and +60 have centers at
 * 371.057 and 540.967 pt from the left. Read the center of each marker's complete vector outline, including
 * overlapping markers. The y ticks −1.25 and +1.25 are 248.830 and 73.197 pt from the top. Match each shape's
 * ΔΩcalcite to the nearest reef–SC difference from Table 5. All 18 have one-to-one nearest matches within 0.003.
 * For the closest SR2 pair (Jul 16 afternoon / Jul 27 morning), the plotted ordinates are −0.268 / −0.258,
 * the Table 5 differences −0.27 / −0.26, and PyCO2SYS on the Table 5 chemistry gives −0.2652 / −0.2608.
 * The graphical estimates reproduce the reported median (~1.2) and count below zero (7 of 18).
 */
const FIGURE_8B_DELTA_AOU: Record<string, readonly [number, number]> = {
  '7/16 08:30': [-22.7, -30.5],
  '7/16 14:45': [6.7, 3.0],
  '7/26 17:30': [3.7, 1.2],
  '7/27 02:30': [6.7, 1.2],
  '7/27 06:15': [5.8, 0.5],
  '8/10 05:15': [49.1, 55.1],
  '8/11 05:15': [-1.2, -10.2],
  '8/20 13:45': [-9.2, 1.4],
  '9/10 06:15': [-22.2, -22.6],
};

export function tomasettiFigureDeltaAou(event: string, site: TomasettiSite): number | null {
  if (site === 'SC') return null;
  return FIGURE_8B_DELTA_AOU[event]?.[site === 'SR1' ? 0 : 1] ?? null;
}

/** Reef − control pairs (SR1 − SC and SR2 − SC at each of the 9 events). */
export function tomasettiPairs(): { event: string; reef: TomasettiSample; control: TomasettiSample }[] {
  const out: { event: string; reef: TomasettiSample; control: TomasettiSample }[] = [];
  for (const c of TOMASETTI_TABLE5.filter((s) => s.site === 'SC')) {
    for (const r of TOMASETTI_TABLE5.filter((s) => s.utc === c.utc && s.site !== 'SC')) {
      out.push({ event: c.event, reef: r, control: c });
    }
  }
  return out;
}
