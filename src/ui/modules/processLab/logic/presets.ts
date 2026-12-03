/**
 * Presets of the process lab (Module 2): starting waters, mixing end-members and the Sharifian et al. (2022)
 * electrochemical cases. Every preset names its source (synthesis section + paper and page) and lists the inputs the
 * source does NOT give, so the UI can flag them. Values are the published inputs; nothing computed is stored here
 * (the Shinnecock control mean is computed from the bundled Tomasetti et al. 2023 Table 5 at load time).
 *
 * Section keys ("D1", "E5", …) refer to docs/SCIENCE_SYNTHESIS.md.
 */
import { TOMASETTI_TABLE5 } from '../../../../data/tomasetti2023';

export interface SourceRef {
  /** synthesis section(s), e.g. "D4, E5" */
  synthesis: string;
  /** paper with pages */
  paper: string;
}

export interface WaterPresetValues {
  temperature: number;
  salinity: number;
  alkalinity: number;
  dic: number;
  nitrate?: number;
  ammonium?: number;
  phosphate?: number;
  silicate?: number;
  sulfide?: number;
  /** µmol/kg; omitted = not given by the source */
  oxygen?: number;
  /** total calcium, µmol/kg; omitted = proportional to salinity (Riley & Tongudai 1967) */
  calcium?: number;
}

export interface WaterPreset {
  id: string;
  label: string;
  /** one line shown under the selector */
  description: string;
  source: SourceRef;
  values: WaterPresetValues;
  /** engine constant preset (src/engine/presets.ts id) that reproduces the source, with the reason */
  suggestedConstants?: { presetId: string; why: string };
  /** air pCO₂ (µatm, moist air at 1 atm) associated with the source, with the reason */
  suggestedAtmosphere?: { pCO2: number; why: string };
  /** inputs the source does not give (shown as MISSING flags) */
  missing: string[];
  /** data-quality notes and caveats (neutral) */
  caveats: string[];
}

const NUTRIENTS_MISSING = 'Nutrients (NO₃⁻, NH₄⁺, PO₄, Si, H₂S) not reported: 0 used unless you enter values';
const O2_MISSING = 'Dissolved O₂ not reported: air saturation (Garcia & Gordon 1992) used unless you enter a value';

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Mean of the nine Shinnecock control (SC) samples of Tomasetti et al. (2023) Table 5, computed from the data. */
export function shinnecockControlMean(): { temperature: number; salinity: number; alkalinity: number; dic: number; n: number } {
  const sc = TOMASETTI_TABLE5.filter((s) => s.site === 'SC');
  return {
    temperature: mean(sc.map((s) => s.temperature)),
    salinity: mean(sc.map((s) => s.salinity)),
    alkalinity: mean(sc.map((s) => s.alkalinity)),
    dic: mean(sc.map((s) => s.dic)),
    n: sc.length,
  };
}

const scMean = shinnecockControlMean();

export const WATER_PRESETS: WaterPreset[] = [
  {
    id: 'pernet_appA',
    label: 'Pernet et al. 2025 App. A reference water',
    description: 'Open-ocean reference water used for the closed vs open calcification example (15 °C, S 35).',
    source: {
      synthesis: 'D4, E5',
      paper: 'Pernet et al. (2025) Rev. Aquaculture 17:e12954, App. A, p.12 (Table A1)',
    },
    values: { temperature: 15, salinity: 35, alkalinity: 2300, dic: 2080 },
    suggestedConstants: {
      presetId: 'seacarb_default',
      why: 'Pernet et al. cite seacarb 3.3.3 without naming constants; seacarb defaults reproduce Table A1 (synthesis E5).',
    },
    suggestedAtmosphere: { pCO2: 397, why: 'Atmospheric pCO₂ 397 µatm (Pernet et al. 2025, p.12).' },
    missing: [NUTRIENTS_MISSING, O2_MISSING, 'Carbonate constants not stated by the authors'],
    caveats: ['The xCO₂ → pCO₂ conversion is not stated in the paper (synthesis C1, H25).'],
  },
  {
    id: 'zeebe_interglacial',
    label: 'Zeebe 2012 interglacial surface water',
    description: 'Reference water of Zeebe’s worked examples (15 °C, S 35); a geological reference, not a coastal site.',
    source: { synthesis: 'D8, E11 (V2)', paper: 'Zeebe (2012) Annu. Rev. Earth Planet. Sci. 40:141–165, p.152' },
    values: { temperature: 15, salinity: 35, alkalinity: 2284, dic: 2000 },
    suggestedConstants: {
      presetId: 'seacarb_default',
      why: 'Constants unstated; Lueker et al. (2000) or Millero (2010) reproduce Zeebe’s worked examples best (synthesis E11, H28).',
    },
    suggestedAtmosphere: {
      pCO2: 280,
      why: 'Zeebe’s computed pCO₂ for this water (p.152, worked example V2: 280, given as ppmv; read here as pCO₂).',
    },
    missing: [NUTRIENTS_MISSING, O2_MISSING, 'Carbonate constants not stated by the author'],
    caveats: [],
  },
  {
    id: 'zeebe_glacial',
    label: 'Zeebe 2012 glacial surface water',
    description: 'Glacial reference water of Zeebe’s worked examples (12 °C, S 36).',
    source: { synthesis: 'D8, E11 (V3)', paper: 'Zeebe (2012) Annu. Rev. Earth Planet. Sci. 40:141–165, p.152' },
    values: { temperature: 12, salinity: 36, alkalinity: 2353, dic: 2006 },
    suggestedConstants: {
      presetId: 'seacarb_default',
      why: 'Constants unstated; Lueker et al. (2000) or Millero (2010) reproduce Zeebe’s worked examples best (synthesis E11, H28).',
    },
    suggestedAtmosphere: {
      pCO2: 200,
      why: 'Zeebe’s computed pCO₂ for this water (p.152, worked example V3: 200, given as ppmv; read here as pCO₂).',
    },
    missing: [NUTRIENTS_MISSING, O2_MISSING, 'Carbonate constants not stated by the author'],
    caveats: [],
  },
  {
    id: 'shinnecock_sc_mean',
    label: 'Shinnecock Bay control mean (Tomasetti et al. 2023)',
    description: `Mean of the ${scMean.n} control (SC) samples in Table 5, computed from the bundled data (summer 2021).`,
    source: {
      synthesis: 'D1, E1',
      paper: 'Tomasetti et al. (2023) Global Change Biology 29:6572–6590, Table 5, p.11 (6582)',
    },
    values: {
      temperature: scMean.temperature,
      salinity: scMean.salinity,
      alkalinity: scMean.alkalinity,
      dic: scMean.dic,
    },
    suggestedConstants: {
      presetId: 'tomasetti2023',
      why: 'Constants reported by Tomasetti et al. (2023): Millero (2010) K1 K2 (CO2SYS form), Dickson (1990) KSO₄, Lee et al. (2010) boron; KF unstated (synthesis G1, G2 preset 1).',
    },
    suggestedAtmosphere: {
      pCO2: 420,
      why: 'Illustrative air pCO₂ used throughout the synthesis (A2, E13, E25) [assumption]; not measured by Tomasetti et al.',
    },
    missing: [
      'Nutrients not measured by Tomasetti et al. (2023): 0 used unless you enter values',
      'Discrete O₂ not in Table 5: air saturation used unless you enter a value',
      'Residence time, currents, wind and gas-transfer velocity (synthesis D1)',
    ],
    caveats: [
      'Summer only (16 Jul – 10 Sep 2021); 6 of 9 sampling events between 02:30 and 08:30 EDT (night or early morning), so means must not be annualised (synthesis D1).',
      'In-situ pCO₂ of every control sample was ≥ 445 µatm: the in-situ mean is not air-equilibrated water.',
    ],
  },
  {
    id: 'hooper_l4',
    label: 'Hooper et al. 2025 station L4 (annual mean)',
    description: 'Western English Channel annual-mean surface water used for the DOCCS example (12.53 °C, S 35.03).',
    source: { synthesis: 'D5, E7', paper: 'Hooper et al. (2025) Frontiers in Climate 7:1528951, Table 1, p.4' },
    values: { temperature: 12.53, salinity: 35.03, alkalinity: 2325.17, dic: 2095.78 },
    suggestedConstants: {
      presetId: 'seacarb_default',
      why: 'seacarb 3.3.0 is cited without constants; seacarb defaults (Uppström boron) reproduce Table 1 (synthesis E7).',
    },
    missing: [NUTRIENTS_MISSING, O2_MISSING, 'Carbonate constants not stated by the authors'],
    caveats: ['The table column labelled “pCO₂” (346.01 µatm) matches the computed fCO₂ (synthesis H16).'],
  },
  {
    id: 'chen_initial',
    label: 'Chen et al. 2025 mesocosm initial water',
    description: 'Bohai Bay oyster mesocosms on 8 June 2023: TA 2750 ± 27, DIC 2455 ± 19 µmol/kg.',
    source: {
      synthesis: 'D3, E26',
      paper: 'Chen et al. (2025) PNAS 122:e2504004122, p.2 (TA, DIC); T and S read from Fig. 1A [F]',
    },
    values: { temperature: 25.9, salinity: 29.0, alkalinity: 2750, dic: 2455 },
    suggestedConstants: {
      presetId: 'seacarb_default',
      why: 'No software or constants reported; the synthesis consistency check used seacarb defaults (E26).',
    },
    missing: [
      'Initial nutrients not reported (NH₄Cl 71.4 µmol N L⁻¹ and KH₂PO₄ 8.07 µmol P L⁻¹ were added after each sampling, synthesis D3): 0 used unless you enter values',
      O2_MISSING,
      'Carbonate constants not reported',
    ],
    caveats: [
      'Temperature and salinity are read from a figure (approximate).',
      'Measured pH is on an NBS-type electrode scale (synthesis D3, E26).',
    ],
  },
];

export const CUSTOM_PRESET_ID = 'custom';

export function findWaterPreset(id: string): WaterPreset | undefined {
  return WATER_PRESETS.find((p) => p.id === id);
}

/** Mixing end-members: every starting-water preset plus the Hooper et al. (2025) DOCCS outflow. */
export const END_MEMBER_PRESETS: WaterPreset[] = [
  ...WATER_PRESETS,
  {
    id: 'hooper_doccs_outflow',
    label: 'Hooper et al. 2025 DOCCS 90% outflow (L4)',
    description: 'L4 water after removing 90% of its DIC at constant TA (DIC 209.58 µmol/kg).',
    source: { synthesis: 'D5, E7, E8', paper: 'Hooper et al. (2025) Frontiers in Climate 7:1528951, p.4' },
    values: { temperature: 12.53, salinity: 35.03, alkalinity: 2325.17, dic: 209.58 },
    suggestedConstants: {
      presetId: 'seacarb_default',
      why: 'seacarb defaults reproduce Hooper Table 1 (synthesis E7).',
    },
    missing: [NUTRIENTS_MISSING, O2_MISSING],
    caveats: [
      'Diluted into its own ambient water (L4: same TA, T and S), mixing conserves the DIC deficit × mass exactly (synthesis B6 rule 1, E8). Mixed into water of different TA, T or S, mixing also creates or removes disequilibrium by itself (DIC_eq is not linear in TA, T and S): the ledger reports that part of each mixing step separately.',
      'Hooper et al. (2025, p.4) note that these carbonate calculations ignore mineral precipitation; Aleta et al. (2023), cited there, find dolomite dominating below pH 9.7 and artinite and brucite above. This outflow is at pH_T 10.91 (Hooper Table 1). Precipitation would remove TA (−2 per Mg(OH)₂; synthesis P23, D5) and reduce the committed uptake; the lab does not model it and flags waters above pH_T 9.6.',
    ],
  },
];

export function findEndMemberPreset(id: string): WaterPreset | undefined {
  return END_MEMBER_PRESETS.find((p) => p.id === id);
}

/**
 * Sharifian et al. (2022) bipolar-membrane mineralisation cases, per L of base stream: x = OH⁻ added (mM, from the
 * charge per volume, p.7), p = CaCO₃ precipitated (mM, R_DIC × DIC_i from Fig. 7A [F]), feed DIC (mM).
 * Values as tabulated in synthesis D6 (ext:cdr_mrv C6 [D]).
 */
export interface SharifianCase {
  id: string;
  label: string;
  x: number;
  p: number;
  feedDIC: number;
  water: string;
}

export const SHARIFIAN_CASES: SharifianCase[] = [
  { id: 'case1', label: 'Case 1', x: 4.28, p: 1.66, feedDIC: 2.15, water: 'synthetic seawater' },
  { id: 'case2', label: 'Case 2', x: 3.42, p: 1.82, feedDIC: 2.15, water: 'synthetic seawater' },
  { id: 'case3', label: 'Case 3 (energy-optimal)', x: 2.28, p: 1.39, feedDIC: 2.15, water: 'synthetic seawater' },
  { id: 'case4', label: 'Case 4 (Wadden Sea water)', x: 2.28, p: 1.59, feedDIC: 2.7, water: 'real seawater' },
];

export const SHARIFIAN_SOURCE: SourceRef = {
  synthesis: 'D6, F3, E23',
  paper: 'Sharifian et al. (2022) Chem. Eng. J. 438:135326, pp. 2–8 (Eqs. 1–4; Fig. 7A)',
};

export const SHARIFIAN_CAVEATS = [
  'x is the charge passed per litre (Q/F, p.7); p is read from Fig. 7A [F] (synthesis D6).',
  'The synthetic water has no boron; the cases are not CO2SYS-comparable (synthesis D6, G1).',
  'Sharifian’s claim that returning the base stream “brings net alkalinization” (p.2) is contradicted by its own numbers in cases 2–4 (synthesis F3, H17).',
];
