/**
 * Fodrie, F.J., Rodriguez, A.B., Gittman, R.K., Grabowski, J.H., Lindquist, N.L., Peterson, C.H., Piehler, M.F.,
 * Ridge, J.T. (2017). Oyster reefs as carbon sources and sinks. Proc. R. Soc. B 284:20170891.
 * doi:10.1098/rspb.2017.0891. Raw data: Dryad doi:10.5061/dryad.7nd95 (not in the project folder).
 *
 * Source of every number: docs/SCIENCE_SYNTHESIS.md D2 and C6, from the extraction docs/literature/reef_carbon.md
 * (A3a printed values, A3b per-reef values read from Fig. 3, A3c derived values).
 * Provenance: 'P' = printed in the paper; 'F' = read from a figure (approximate, typical reading error ±0.1–0.3
 * axis units — replace with the Dryad values when available); 'D' = derived from printed numbers.
 *
 * Sign convention (Fodrie): F = 0.6·B_inorg − B_org, positive = CO₂ SOURCE to the atmosphere. This is the opposite of
 * the app-wide convention (positive = removal); every consumer must label it.
 * Units: B_inorg, B_org and F in Mg C ha⁻¹ yr⁻¹ per hectare of REEF footprint (one 10-cm core at the reef centre,
 * scaled up; not per hectare of landscape). Experimental reefs were 11–14 yr old when cored (2011).
 */

export type FodrieSetting = 'intertidal' | 'subtidal' | 'fringing';
export type Provenance = 'P' | 'F' | 'D';

export interface FodrieReef {
  id: string;
  setting: FodrieSetting;
  /** net inorganic C accumulation, Mg C ha⁻¹ yr⁻¹ (Fig. 3b) */
  bInorg: number;
  /** organic C accumulation, Mg C ha⁻¹ yr⁻¹ (Fig. 3b) */
  bOrg: number;
  /** substrate elevation, cm NAVD88 (Fig. 3d); undefined where panels cannot be matched (fringing reefs) */
  elevation?: number;
  /** vertical accretion, cm yr⁻¹ (Fig. 3e); undefined where panels cannot be matched */
  accretion?: number;
  provenance: Provenance;
}

const reef = (
  id: string,
  setting: FodrieSetting,
  bInorg: number,
  bOrg: number,
  elevation?: number,
  accretion?: number,
): FodrieReef => ({ id, setting, bInorg, bOrg, elevation, accretion, provenance: 'F' });

/**
 * Per-reef values read from Fig. 3 (p. 5) (ext:reef_carbon A3b; synthesis D2). Sandflat reefs are matched across
 * panels by their distinct F values; the nine saltmarsh-fringing (B_inorg, B_org) pairs come from Fig. 3b alone and
 * cannot be matched to the elevation/accretion panels.
 *
 * Text–figure conflict (not resolved here): FOD p.6 text reports a net inorganic-C loss on 3 of 3 subtidal and 8 of 9
 * fringing reefs; the Fig. 3b readings give gains on S-3 (+0.4, consistent with its plotted F ≈ −0.3: a loss would
 * put F at or below −0.57) and on three fringing reefs (F-7 +0.2, F-8 +0.2, F-9 +4.1), i.e. losses on 2 of 3 and 6 of 9.
 * Replace with the Dryad values (doi:10.5061/dryad.7nd95).
 */
export const FODRIE_REEFS: readonly FodrieReef[] = [
  reef('I-1', 'intertidal', 21.8, 2.6, -66, 3.85),
  reef('I-2', 'intertidal', 21.0, 2.65, -55.5, 3.85),
  reef('I-3', 'intertidal', 18.1, 1.78, -50, 2.7),
  reef('I-4', 'intertidal', 17.2, 2.45, -50, 3.35),
  reef('I-5', 'intertidal', 13.8, 2.43, -52, 3.3),
  reef('I-6', 'intertidal', 8.1, 1.39, -67.5, 2.5),
  reef('I-7', 'intertidal', 6.5, 0.86, -51.5, 1.12),
  reef('S-1', 'subtidal', -0.8, 1.21, -73, -0.5),
  reef('S-2', 'subtidal', -0.3, 0.92, -76, 0.38),
  reef('S-3', 'subtidal', 0.4, 0.57, -73, 0.5),
  reef('F-1', 'fringing', -4.0, 0.25),
  reef('F-2', 'fringing', -3.0, 0.65),
  reef('F-3', 'fringing', -1.8, 0.54),
  reef('F-4', 'fringing', -1.6, 1.44),
  reef('F-5', 'fringing', -1.6, 0.99),
  reef('F-6', 'fringing', -0.6, 0.82),
  reef('F-7', 'fringing', 0.2, 0.82),
  reef('F-8', 'fringing', 0.2, 0.48),
  reef('F-9', 'fringing', 4.1, 0.7),
];

/** Natural reefs, Fig. 3b readings [F] (≈250 to ≈4000 yr old; FOD p.6). */
export const FODRIE_NATURAL_REEFS: readonly { id: string; bInorg: number; bOrg: number; provenance: Provenance }[] = [
  { id: 'natural sandflat', bInorg: 2.2, bOrg: 0.43, provenance: 'F' },
  { id: 'natural saltmarsh', bInorg: 2.2, bOrg: 0.52, provenance: 'F' },
  { id: 'relic subtidal', bInorg: 0.3, bOrg: 0.08, provenance: 'F' },
];

export interface FodrieSettingSummary {
  setting: FodrieSetting;
  label: string;
  /** number of experimental reefs (FOD p.2) */
  n: number;
  /** live oysters per 0.25 m² quadrat, mean ± (s.e. likely; undefined in the paper) [P]; subtidal and fringing pooled */
  densityPer025m2: { mean: number; pm: number; pooled: boolean };
  /** printed F, mean ± s.e. (FOD p.1, p.6) [P] */
  F: { mean: number; se: number };
  /** interval printed as "95% CI" in the Fig. 3 caption (p.5) [P]; ≈ mean ± 2 SD of reefs [D] */
  printedInterval: [number, number];
  /** % inorganic / % organic C by weight (FOD p.6) [P] */
  composition: { inorganic: number; organic: number };
  /** ranges read from Fig. 3 [F] */
  accretionRange: [number, number];
  substrateRange: [number, number];
}

export const FODRIE_SETTINGS: Readonly<Record<FodrieSetting, FodrieSettingSummary>> = {
  intertidal: {
    setting: 'intertidal',
    label: 'Intertidal sandflat',
    n: 7,
    densityPer025m2: { mean: 874, pm: 159, pooled: false },
    F: { mean: 7.1, se: 1.2 },
    printedInterval: [1.0, 13.1],
    composition: { inorganic: 86, organic: 14 },
    accretionRange: [1.1, 3.85],
    substrateRange: [-68, -50],
  },
  subtidal: {
    setting: 'subtidal',
    label: 'Subtidal sandflat',
    n: 3,
    densityPer025m2: { mean: 111, pm: 19, pooled: true },
    F: { mean: -1.0, se: 0.4 },
    printedInterval: [-2.4, 0.3],
    composition: { inorganic: 32, organic: 68 },
    accretionRange: [-0.5, 0.5],
    substrateRange: [-76, -73],
  },
  fringing: {
    setting: 'fringing',
    label: 'Saltmarsh-fringing',
    n: 9,
    densityPer025m2: { mean: 111, pm: 19, pooled: true },
    F: { mean: -1.3, se: 0.4 },
    printedInterval: [-4.1, 1.4],
    composition: { inorganic: 32, organic: 68 },
    accretionRange: [-0.7, 0.8],
    substrateRange: [-69, -38],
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
  /** initial planted cultch, bottom 15 cm of each mound, Mg inorg-C ha⁻¹ (FOD p.6) [P] */
  cultchMgCPerHa: 102.8,
  /** experimental mound size, m (FOD p.2) [P] */
  moundSize: { length: 5, width: 3, height: 0.15 },
  /** reef age when cored, yr: built in 1997 or 2000 (FOD p.2), cored in 2011 [D] */
  reefAgeYears: { min: 11, max: 14 },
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
  'Fodrie et al. (2017) Proc. R. Soc. B 284:20170891 (doi:10.1098/rspb.2017.0891); per-reef values read from Fig. 3 (p.5) [F]; exact values: Dryad doi:10.5061/dryad.7nd95.';

/** Reefs of one or more settings. */
export function fodrieReefs(...settings: FodrieSetting[]): FodrieReef[] {
  return FODRIE_REEFS.filter((r) => settings.includes(r.setting));
}
