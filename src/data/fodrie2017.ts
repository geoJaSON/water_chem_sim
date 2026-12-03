/**
 * Fodrie, F.J., Rodriguez, A.B., Gittman, R.K., Grabowski, J.H., Lindquist, N.L., Peterson, C.H., Piehler, M.F.,
 * Ridge, J.T. (2017). Oyster reefs as carbon sources and sinks. Proc. R. Soc. B 284:20170891.
 * doi:10.1098/rspb.2017.0891. Raw data: Dryad doi:10.5061/dryad.7nd95, workbook "reef_carbon_sequestration_publication
 * 20170425.xlsx" (574,546 bytes, MD5 cd612b8095557cca604129aa90f74329; "all raw data and calculations"), read
 * 2026-12-02. ESM table S1 (doi:10.6084/m9.figshare.c.3825517.v4, file rspb20170891_si_001.docx) is the workbook's
 * sheet 'Reef Names'.
 *
 * Source of every number: docs/SCIENCE_SYNTHESIS.md D2 and C6, from the extraction docs/literature/reef_carbon.md
 * (A3a printed values, A3b per-reef values from the Dryad workbook, A3c derived values).
 * Provenance: 'P' = printed in the paper; 'R' = raw data archived by the authors (the Dryad workbook: exact values,
 * no reading error); 'F' = read from a figure (approximate); 'D' = derived from printed or archived numbers.
 *
 * Sign convention (Fodrie): F = 0.6·B_inorg − B_org, positive = CO₂ SOURCE to the atmosphere. This is the opposite of
 * the app-wide convention (positive = removal); every consumer must label it.
 * Units: B_inorg, B_org and F in Mg C ha⁻¹ yr⁻¹ per hectare of REEF footprint (one 10-cm core at the reef centre,
 * scaled up; not per hectare of landscape). Experimental reefs were 10–14 yr old when cored (the ages the workbook
 * annualises with: 13–14 yr for the 1997 reefs, 10–11 yr for the 2000 reefs).
 *
 * Basis of the workbook's carbon (it differs from the Methods text, FOD p.3): inorganic C = 0.11 × the CaCO₃ mass of
 * each core section (shell > 2 mm plus the CaCO₃ of the fine fraction; sheet 'Inorg-Org Shell C': "Could use 11%"), and
 * the planted cultch is 0.11 × 93,440 g m⁻² = 102.79 Mg C ha⁻¹, where FOD p.3 prints 0.95 × 0.111 = 0.1055 (the
 * model's shell-to-C switch rescales the cored values from 0.11). Organic C is the CHN organic C of the < 2 mm sediment
 * only: the shell organic C of FOD p.3 (0.0136 × 0.36 of shell) is not in it.
 */

export type FodrieSetting = 'intertidal' | 'subtidal' | 'fringing';
export type Provenance = 'P' | 'R' | 'F' | 'D';

export interface FodrieReef {
  /** reef name in the paper and ESM table S1 (SF = sandflat, SM = saltmarsh-fringing) */
  id: string;
  setting: FodrieSetting;
  /** label in the workbook's raw-data sheets (the Grabowski et al. 2002 reef name and construction year) */
  archiveId: string;
  /** year the cultch mound was built (ESM table S1) */
  yearBuilt: 1997 | 2000;
  /** years from construction to coring that the workbook divides by ('Restor Summ .6 Correct', column Z) */
  ageYears: number;
  /** organic C in the core (sediment organic C), Mg C ha⁻¹ ('Restor Summ .6 Correct', column I) */
  orgStock: number;
  /** inorganic C in the core minus the planted cultch (102.79), Mg C ha⁻¹: the net change since construction (column O) */
  inorgNetStock: number;
  /** net inorganic C accumulation, Mg C ha⁻¹ yr⁻¹ = inorgNetStock / ageYears (Fig. 3b) */
  bInorg: number;
  /** organic C accumulation, Mg C ha⁻¹ yr⁻¹ = orgStock / ageYears (Fig. 3b) */
  bOrg: number;
  /** substrate elevation, cm NAVD88 (ESM table S1; Fig. 3d) */
  elevation: number;
  /** vertical accretion, cm yr⁻¹ (ESM table S1; Fig. 3e) */
  accretion: number;
  /** live oysters per 0.25 m², mean of four 2010 quadrats (ESM table S1; Fig. 3a); undefined where not counted */
  density?: number;
  provenance: Provenance;
}

const reef = (
  id: string,
  setting: FodrieSetting,
  archiveId: string,
  yearBuilt: 1997 | 2000,
  ageYears: number,
  orgStock: number,
  inorgNetStock: number,
  elevation: number,
  accretion: number,
  density?: number,
): FodrieReef => ({
  id,
  setting,
  archiveId,
  yearBuilt,
  ageYears,
  orgStock,
  inorgNetStock,
  bInorg: inorgNetStock / ageYears,
  bOrg: orgStock / ageYears,
  elevation,
  accretion,
  density,
  provenance: 'R',
});

/**
 * Per-reef values from the Dryad workbook [R] (ext:reef_carbon A3b; synthesis D2): sheet 'Restor Summ .6 Correct'
 * (stocks, ages; its per-reef rates are stock ÷ age and its F column is 0.6·B_inorg − B_org, both reproduced here to
 * 1e-5) and sheet 'Reef Names' = ESM table S1 (year, elevation, accretion, density). Stocks are rounded to 0.0001 Mg C
 * ha⁻¹ and accretion to 0.0001 cm yr⁻¹. These are the data plotted in Fig. 3.
 *
 * FOD p.6 says net inorganic C fell on 3 of 3 subtidal and 8 of 9 fringing reefs; the data show 2 of 3 (SF9 gained) and
 * 7 of 9 (SM2 and SM3 gained; SM9 lost only 0.13 Mg C ha⁻¹ in 14 yr). The printed counts equal the numbers of net-sink
 * reefs (F < 0): 3 of 3 and 8 of 9.
 *
 * SM6 (Grabowski SG4) is listed as built in 2000 and annualised over 11 yr (table S1, column Z), but the raw-data sheets
 * call it SG4-1997 and it was counted in 2010, which the Methods report for the 1997 reefs only (FOD p.3); over 13–14
 * yr its rates would be 0.79–0.85 times those below.
 *
 * SM7's inorganic stock is the workbook's (column K, = SUM(D87:D90)), which leaves out the reef's top 5-cm section
 * (row 86, 26.53 Mg C ha⁻¹) that its organic stock includes; with it SM7 would be +2.31 Mg C ha⁻¹ (B_inorg +0.18) instead
 * of −24.22. Kept as archived (and as plotted in Fig. 3b); flagged on the fringing presets.
 *
 * Earlier versions used Fig. 3 readings [F] under figure labels: I-1…I-7 = SF4, SF3, SF1, SF2, SF5, SF6, SF7;
 * S-1…S-3 = SF10, SF8, SF9; F-1…F-9 = SM6, SM8, SM7, SM4, SM5, SM1, SM9, SM3, SM2.
 */
export const FODRIE_REEFS: readonly FodrieReef[] = [
  reef('SF1', 'intertidal', 'MF1-1997', 1997, 14, 25.0694, 253.7254, -50, 2.7143, 483.75),
  reef('SF2', 'intertidal', 'MF1-2000', 2000, 11, 27.0612, 189.0812, -50, 3.3636),
  reef('SF3', 'intertidal', 'MF2-2000', 2000, 11, 29.4622, 230.0368, -55.3, 3.8455),
  reef('SF4', 'intertidal', 'MF2-1997', 1997, 13, 33.9956, 283.0232, -66, 3.8462, 1018),
  reef('SF5', 'intertidal', 'MF4-2000', 2000, 11, 26.8521, 150.5851, -52.2, 3.3212),
  reef('SF6', 'intertidal', 'MF3-1997', 1997, 13, 18.2186, 104.9882, -67.4, 2.5215, 785.5),
  reef('SF7', 'intertidal', 'MF4-1997', 1997, 13, 11.4079, 84.3694, -51.7, 1.1523, 1209.25),
  reef('SF8', 'subtidal', 'MF3-2000', 2000, 10, 9.3873, -2.431, -76, 0.4),
  reef('SF9', 'subtidal', 'SUB2', 2000, 11, 6.4373, 4.8231, -73, 0.5455),
  reef('SF10', 'subtidal', 'SUB1', 2000, 11, 13.4358, -8.8408, -73, -0.4545),
  reef('SM1', 'fringing', 'SG3-1997', 1997, 14, 11.7347, -9.9985, -58, 0.2857, 185.25),
  reef('SM2', 'fringing', 'SM4-1997', 1997, 14, 9.9904, 56.3681, -47, 0.4286, 162),
  reef('SM3', 'fringing', 'SM1-1997', 1997, 13, 6.4346, 2.4934, -38, -0.6923, 47.25),
  reef('SM4', 'fringing', 'SG1-2000', 2000, 11, 15.959, -17.4393, -67, 0.8182),
  reef('SM5', 'fringing', 'SG2-2000', 2000, 11, 11.0162, -18.6146, -62, 0),
  reef('SM6', 'fringing', 'SG4-1997', 2000, 11, 2.7845, -44.1908, -69, 0.8182, 88),
  reef('SM7', 'fringing', 'SM3-1997', 1997, 13, 7.1414, -24.2173, -68, 0.3077, 71.5),
  reef('SM8', 'fringing', 'SG2-1997', 1997, 14, 9.2815, -43.1514, -58, 0.2857, 84.25),
  reef('SM9', 'fringing', 'SG1-1997', 1997, 14, 11.6595, -0.131, -67.3, 0.3671, 140.75),
];

/**
 * Natural reefs [R] (workbook sheet 'Nat Summ .6 Correct'; Fig. 3b): whole-core stocks (no cultch) ÷ the ages the
 * workbook uses, which reproduce the printed lifetime F 0.06–0.83 (FOD p.6). Those ages are not the ones the text
 * implies (FOD p.2: sandflat reef base 45–263 cal yr BP, fringing 0–245, relic 4147–4436): the workbook gives the
 * sandflat reef 245/2 = 122.5 yr (the fringing reef's range), the fringing reef (263 − 45)/2 = 109 yr (half the width of
 * the sandflat reef's range) and the relic reef 4291.5 − 1685 = 2606.5 yr (base date minus the 1558–1812 cal yr BP date).
 */
export const FODRIE_NATURAL_REEFS: readonly { id: string; ageYears: number; orgStock: number; inorgStock: number; bInorg: number; bOrg: number; provenance: Provenance }[] = [
  { id: 'natural sandflat', ageYears: 122.5, orgStock: 55.4096, inorgStock: 260.7966 },
  { id: 'natural saltmarsh', ageYears: 109, orgStock: 56.944, inorgStock: 236.9476 },
  { id: 'relic subtidal', ageYears: 2606.5, orgStock: 236.3382, inorgStock: 642.2934 },
].map((r) => ({ ...r, bInorg: r.inorgStock / r.ageYears, bOrg: r.orgStock / r.ageYears, provenance: 'R' as const }));

const reefsOf = (setting: FodrieSetting) => FODRIE_REEFS.filter((r) => r.setting === setting);
const rangeOf = (setting: FodrieSetting, key: 'accretion' | 'elevation'): [number, number] => {
  const xs = reefsOf(setting).map((r) => r[key]);
  return [Math.min(...xs), Math.max(...xs)];
};

export interface FodrieSettingSummary {
  setting: FodrieSetting;
  label: string;
  /** number of experimental reefs (FOD p.2) */
  n: number;
  /**
   * Live oysters per 0.25 m², printed mean ± (s.e. likely; undefined in the paper) [P]: 874 ± 159 for intertidal
   * sandflat reefs and 111 ± 19 for the "subtidal sandflat and saltmarsh-fringing" sink reefs (FOD p.6). `counted` =
   * reefs of the setting with a 2010 count [R]: no subtidal reef was counted, and the 111 ± 19 is the mean ± s.e. of the
   * 7 counted fringing reefs (111.3 ± 19.4, SM2, a net source, included); the 4 intertidal reefs give 874.1 ± 156.3.
   */
  densityPer025m2: { mean: number; pm: number; counted: number };
  /** printed F, mean ± s.e. (FOD p.1, p.6) [P]; the fringing s.e. divides the SD by √10 (workbook; n = 9 gives 0.46) */
  F: { mean: number; se: number };
  /** interval printed as "95% CI" in the Fig. 3 caption (p.5) [P]; = mean ± 2 SD of reefs [D] (Dryad values) */
  printedInterval: [number, number];
  /** % inorganic / % organic C by weight (FOD p.6) [P] */
  composition: { inorganic: number; organic: number };
  /** ranges of the per-reef values [R] */
  accretionRange: [number, number];
  substrateRange: [number, number];
}

const counted = (setting: FodrieSetting) => reefsOf(setting).filter((r) => r.density !== undefined).length;

export const FODRIE_SETTINGS: Readonly<Record<FodrieSetting, FodrieSettingSummary>> = {
  intertidal: {
    setting: 'intertidal',
    label: 'Intertidal sandflat',
    n: 7,
    densityPer025m2: { mean: 874, pm: 159, counted: counted('intertidal') },
    F: { mean: 7.1, se: 1.2 },
    printedInterval: [1.0, 13.1],
    composition: { inorganic: 86, organic: 14 },
    accretionRange: rangeOf('intertidal', 'accretion'),
    substrateRange: rangeOf('intertidal', 'elevation'),
  },
  subtidal: {
    setting: 'subtidal',
    label: 'Subtidal sandflat',
    n: 3,
    densityPer025m2: { mean: 111, pm: 19, counted: counted('subtidal') },
    F: { mean: -1.0, se: 0.4 },
    printedInterval: [-2.4, 0.3],
    composition: { inorganic: 32, organic: 68 },
    accretionRange: rangeOf('subtidal', 'accretion'),
    substrateRange: rangeOf('subtidal', 'elevation'),
  },
  fringing: {
    setting: 'fringing',
    label: 'Saltmarsh-fringing',
    n: 9,
    densityPer025m2: { mean: 111, pm: 19, counted: counted('fringing') },
    F: { mean: -1.3, se: 0.4 },
    printedInterval: [-4.1, 1.4],
    composition: { inorganic: 32, organic: 68 },
    accretionRange: rangeOf('fringing', 'accretion'),
    substrateRange: rangeOf('fringing', 'elevation'),
  },
};

/** Printed constants of the Fodrie accounting (FOD p.3, p.5–6). */
export const FODRIE_CONSTANTS = {
  /** ψ, mol CO₂ per mol CaCO₃ (Ware et al. 1992, coral reefs) [P] */
  psi: 0.6,
  /** inorganic (mineral) fraction of shell [P] */
  shellMineralFraction: 0.95,
  /** labelled "C weight fraction of CaCO₃" [P]; the stoichiometric value is 12.011/100.086 = 0.120 (synthesis H6) */
  carbonFractionAsPrinted: 0.111,
  /** organic-material fraction of shell and its C fraction [P] */
  shellOrganicFraction: 0.0136,
  organicCarbonFraction: 0.36,
  /** initial planted cultch, bottom 15 cm of each mound, Mg inorg-C ha⁻¹ (FOD p.6) [P]; the workbook uses 102.79 [R] */
  cultchMgCPerHa: 102.8,
  /** experimental mound size, m (FOD p.2) [P] */
  moundSize: { length: 5, width: 3, height: 0.15 },
  /** reef age when cored, yr [R]: the per-reef ages of the workbook (built 1997 or 2000, FOD p.2) */
  reefAgeYears: { min: Math.min(...FODRIE_REEFS.map((r) => r.ageYears)), max: Math.max(...FODRIE_REEFS.map((r) => r.ageYears)) },
  /** densities below which reefs were "typically" sinks, oysters per 0.25 m² (Fig. 3 caption) [P] */
  sinkDensityThresholdPer025m2: 200,
  /** natural reefs, lifetime F (FOD p.1 abstract: 0.5 ± 0.3; p.6 range 0.06–0.83) [P] */
  naturalReefsF: { mean: 0.5, se: 0.3, min: 0.06, max: 0.83 },
} as const;

/**
 * Global disturbance scenario (FOD p.6): carbon mobilised by removing the top 1 m of lost shellfish reefs (TAZ
 * excluded), Mg C, with the printed 95% CIs [P]. F_dist(f_diss) = C_org − ψ·f_diss·C_inorg. Printed outcomes: −4.61×10⁸
 * Mg C (−16.88×10⁸ Mg CO₂) if all shell dissolves; break-even "> 50%" (text) — the numbers imply 40–48% [D] (H24;
 * 0.398, 0.445 and 0.485 for the lower, mean and upper stocks).
 */
export const FODRIE_DISTURBANCE = {
  organicC: { mean: 3.71e8, lower: 2.91e8, upper: 4.51e8 },
  inorganicC: { mean: 1.39e9, lower: 1.22e9, upper: 1.55e9 },
  printedNetAllDissolved: { mgC: -4.61e8, mgCO2: -16.88e8 },
} as const;

export const FODRIE_CITATION =
  'Fodrie et al. (2017) Proc. R. Soc. B 284:20170891 (doi:10.1098/rspb.2017.0891); per-reef values from the authors’ Dryad workbook (doi:10.5061/dryad.7nd95) [R], the data of Fig. 3 (p.5).';

/** Reefs of one or more settings. */
export function fodrieReefs(...settings: FodrieSetting[]): FodrieReef[] {
  return FODRIE_REEFS.filter((r) => settings.includes(r.setting));
}
