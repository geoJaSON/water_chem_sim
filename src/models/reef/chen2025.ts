/**
 * Chen, X.-W.-J. et al. (2025). Oyster farming acts as a marine carbon dioxide removal (mCDR) hotspot for climate
 * change mitigation. PNAS 122(36):e2504004122. doi:10.1073/pnas.2504004122.
 *
 * Data used by the Chen mesocosm presets (synthesis D3) and the Chen ledger checks (synthesis E20). Source:
 * docs/literature/bivalve_debate.md C3 (Table 1 values checked against the page image) and SCIENCE_SYNTHESIS.md D3.
 * Provenance: 'P' printed, 'F' read from a figure, 'D' derived (CHEN p.5 Table 1 is printed; temperature and
 * salinity paths and the CIM bar tops are figure readings).
 *
 * Closed, fertilised, 1.5 m deep mesocosms (10 × 10 × 1.5 m), Bohai Bay, 8 Jun – 6 Oct 2023 (120 d), C. gigas at
 * 0.5–4 ind m⁻² (CHEN p.6–7). ± values are SD (n = 3) per the Methods (the Fig. 1 caption says SEM; synthesis C7).
 */

export type ChenTreatment = 'Oy0.5' | 'Oy1.0' | 'Oy2.0' | 'Oy4.0';

export interface ChenTable1Row {
  treatment: ChenTreatment;
  /** oysters per m² */
  density: number;
  /** mg C m⁻² d⁻¹, mean and SD (n = 3) [P] */
  netShellYield: { mean: number; sd: number };
  releasedFromNCC: { mean: number; sd: number };
  socF: { mean: number; sd: number };
  cimF: { mean: number; sd: number };
  /** printed ratios (Table 1 rows) [P] */
  printed: { socFOverShell: number; cimFOverShell: number; cimFOverNCC: number; organicOverNCC: number };
}

/** CHEN p.5 Table 1 (mg C m⁻² d⁻¹ over 120 d) [P]. */
export const CHEN_TABLE1: readonly ChenTable1Row[] = [
  {
    treatment: 'Oy0.5',
    density: 0.5,
    netShellYield: { mean: 11.83, sd: 0.51 },
    releasedFromNCC: { mean: 16.91, sd: 4.82 },
    socF: { mean: 14.57, sd: 2.79 },
    cimF: { mean: 32.75, sd: 7.25 },
    printed: { socFOverShell: 1.23, cimFOverShell: 2.77, cimFOverNCC: 1.94, organicOverNCC: 1.56 },
  },
  {
    treatment: 'Oy1.0',
    density: 1,
    netShellYield: { mean: 22.32, sd: 3.49 },
    releasedFromNCC: { mean: 46.75, sd: 3.81 },
    socF: { mean: 24.3, sd: 8.38 },
    cimF: { mean: 58.75, sd: 9.67 },
    printed: { socFOverShell: 1.13, cimFOverShell: 2.63, cimFOverNCC: 1.27, organicOverNCC: 1.31 },
  },
  {
    treatment: 'Oy2.0',
    density: 2,
    netShellYield: { mean: 41.98, sd: 1.48 },
    releasedFromNCC: { mean: 76.49, sd: 5.89 },
    socF: { mean: 48.54, sd: 5.02 },
    cimF: { mean: 105.75, sd: 3.92 },
    printed: { socFOverShell: 1.16, cimFOverShell: 2.52, cimFOverNCC: 1.38, organicOverNCC: 1.34 },
  },
  {
    treatment: 'Oy4.0',
    density: 4,
    netShellYield: { mean: 60.48, sd: 6.59 },
    releasedFromNCC: { mean: 101.72, sd: 4.37 },
    socF: { mean: 97.77, sd: 13.99 },
    cimF: { mean: 98.58, sd: 10.67 },
    printed: { socFOverShell: 1.64, cimFOverShell: 1.63, cimFOverNCC: 0.97, organicOverNCC: 0.77 },
  },
];

/** Printed headline means of the ratio rows (CHEN p.1 abstract: 2.39; p.5: 1.39) [P]. */
export const CHEN_HEADLINE = { cimFOverShell: 2.39, cimFOverNCC: 1.39 } as const;

/**
 * CIM per treatment over 120 d, g C m⁻² [C from Fig. 2E bar tops + signed ΔDIC; bivalve_debate C3] — figure-based,
 * used only to check the implied control CIM (≈15.0 g C m⁻²).
 */
export const CHEN_CIM_FIG2E: Readonly<Record<'Control' | ChenTreatment, number>> = {
  Control: 15.0,
  'Oy0.5': 18.8,
  'Oy1.0': 21.9,
  'Oy2.0': 27.5,
  'Oy4.0': 26.6,
};

/** Observed end-of-experiment TA drop relative to the control, µmol kg⁻¹ [F] (Fig. 1F: control ≈2755, then 2714, 2590, 2520, 2354). */
export const CHEN_END_TA_F = { Control: 2755, 'Oy0.5': 2714, 'Oy1.0': 2590, 'Oy2.0': 2520, 'Oy4.0': 2354 } as const;

/** Mesocosm design and water (CHEN p.2, p.6–7) [P] and the 20-day temperature/salinity paths [F] (Fig. 1A). */
export const CHEN_MESOCOSM = {
  depth: 1.5,
  durationDays: 120,
  /** first sampling, days since 1 Jan 00:00 (8 Jun 2023 = 31 + 28 + 31 + 30 + 31 + 7 = 158 d) */
  startDayOfYear: 158,
  /** sampling interval, d */
  samplingInterval: 20,
  initialTA: 2750,
  initialDIC: 2455,
  /** temperature at the 7 samplings, °C [F] */
  temperature: [25.9, 26.0, 29.2, 27.9, 24.8, 23.3, 20.6],
  /** salinity at the 7 samplings [F] (27 Aug value 30.7 is outside the stated 29.0–29.8) */
  salinity: [29.0, 29.0, 29.5, 29.8, 30.7, 29.8, 29.6],
  /** fertiliser added after each sampling: 1.0 mg N L⁻¹ (NH₄Cl) and 0.25 mg P L⁻¹ (KH₂PO₄) [P] */
  fertiliserMgNPerL: 1.0,
  fertiliserMgPPerL: 0.25,
} as const;

export const CHEN_CITATION =
  'Chen et al. (2025) PNAS 122:e2504004122 (doi:10.1073/pnas.2504004122): Table 1 (p.5) [P]; temperature and salinity paths from Fig. 1A [F].';
