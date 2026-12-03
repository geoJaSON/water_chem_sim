/**
 * Process stoichiometry registry (Module 2).
 *
 * Every process is a vector of concentration changes per unit of reaction extent (µmol/kg of water per µmol/kg of
 * extent) for every WaterState concentration. Total-alkalinity changes follow the explicit conservative expression
 * of Wolf-Gladrow et al. (2007, Mar. Chem. 106:287–300):
 *     ΔTA = 2ΔCa²⁺ + ΔNH₄ᵀ − ΔNO₃⁻ − ΔPO₄ᵀ − 2ΔSO₄ᵀ (+ ΔNa⁺ − ΔCl⁻ for added base/acid)
 * (total sulfide and DIC do not appear). Each process also returns its balanced reaction (`equation(params)`),
 * from which tests/processes.stoichiometry.test.ts independently recomputes the vector from the species table
 * (./species.ts) and checks element, charge and electron balance. Nothing here is fitted or hard-coded from results.
 *
 * Organic matter (OM) is written (CH₂O)_a(NH₃)_b(H₃PO₄)_c in the convention of Redfield et al. (1963) and Froelich et
 * al. (1979), generalised with a mean oxidation state of organic carbon z_C (0 for carbohydrate). Oxidising one mol
 * of organic C to CO₂ releases e = 4 − z_C electrons; organic N is amine N (−3) and is released as NH₄⁺ unless a
 * process says otherwise; organic P is released as phosphate.
 *
 * Source keys in comments (e.g. "SYN A1 P15") refer to docs/SCIENCE_SYNTHESIS.md, section A1 rows P1–P28, where the
 * corpus pages are listed; SYNTHESIS_ROWS (end of file) maps each row to the process and parameters implementing it.
 */
import {
  closeWithWaterAndProtons,
  equationToMarkup,
  formatCount,
  parseReaction,
  type Equation,
  type Term,
} from './formula';
import { zeroDeltas, type Deltas } from './state';

export type ProcessId =
  | 'caco3_precipitation'
  | 'caco3_dissolution'
  | 'photosynthesis_nitrate'
  | 'photosynthesis_ammonium'
  | 'respiration_ammonium'
  | 'respiration_nitrate'
  | 'bivalve_respiration'
  | 'ammonification'
  | 'nitrification'
  | 'denitrification'
  | 'dnra'
  | 'urea_hydrolysis'
  | 'sulfate_reduction'
  | 'sulfide_oxidation'
  | 'sulfate_reduction_pyrite'
  | 'sulfate_reduction_fes'
  | 'buried_sulfide_reoxidation'
  | 'airsea_co2'
  | 'naoh_addition'
  | 'caoh2_addition'
  | 'acid_addition'
  | 'dic_removal'
  | 'base_assisted_precipitation';

export type ProcessCategory = 'carbonate' | 'organic' | 'nitrogen' | 'sulfur' | 'gas' | 'intervention';

/**
 * Where the carbon a process removes from (or adds to) the water goes (or comes from), for the carbon ledger:
 * pool change per unit extent = −ΔDIC.
 */
export type CarbonPool = 'caco3' | 'organic' | 'atmosphere' | 'captured' | 'none';

export interface ParamDef {
  key: string;
  label: string;
  unit: string;
  default: number;
  /** hard limits (values outside are rejected) */
  min: number;
  max: number;
  step?: number;
  description: string;
  /**
   * No fixed default: the parameter is left out of the resolved values unless it is given, and the process derives
   * it from the other parameters. `default` is then the value at the other parameters' defaults (for display only).
   */
  optional?: boolean;
}

export type ParamValues = Record<string, number>;

/** A classic, literature form of the reaction (machine-checked for balance in the tests). */
export interface TextbookReaction {
  label: string;
  /** reaction in formula markup (see ./formula.ts) */
  reaction: string;
  /** parameter values for which the reaction equals this process (missing keys = defaults) */
  params?: Partial<ParamValues>;
  /** number of extent units the written reaction represents */
  per: number;
  /** names of species written as organic matter (no TA contribution, amine N) */
  organic?: string[];
  source: string;
}

export interface ProcessDef {
  id: ProcessId;
  name: string;
  category: ProcessCategory;
  /** balanced reaction at the default parameters, formula markup (prettyEquation() for display) */
  reaction: string;
  /** e.g. "mol CaCO₃": one unit of extent */
  extentUnit: string;
  params: ParamDef[];
  carbonPool: CarbonPool;
  /** concentration changes per unit extent (µmol/kg per µmol/kg) */
  vector(params?: Partial<ParamValues>): Deltas;
  /** balanced reaction for these parameters (per `per` units of extent) */
  equation(params?: Partial<ParamValues>): Equation;
  textbook: TextbookReaction[];
  references: string[];
  notes: string[];
}

// ---------------------------------------------------------------------------------------------------------------
// References
// ---------------------------------------------------------------------------------------------------------------
const REF = {
  wolfGladrow2007:
    'Wolf-Gladrow, D.A., Zeebe, R.E., Klaas, C., Körtzinger, A., Dickson, A.G. (2007). Total alkalinity: the explicit conservative expression and its application to biogeochemical processes. Mar. Chem. 106:287–300.',
  dickson1981:
    'Dickson, A.G. (1981). An exact definition of total alkalinity and a procedure for the estimation of alkalinity and total inorganic carbon from titration data. Deep-Sea Res. 28A:609–623.',
  zeebe2001:
    'Zeebe, R.E., Wolf-Gladrow, D. (2001). CO2 in Seawater: Equilibrium, Kinetics, Isotopes. Elsevier Oceanography Series 65.',
  zeebe2012:
    'Zeebe, R.E. (2012). History of seawater carbonate chemistry, atmospheric CO2, and ocean acidification. Annu. Rev. Earth Planet. Sci. 40:141–165 (Eq. 1, p.146; process vectors, Fig. 1 p.145).',
  frankignoulle1994:
    'Frankignoulle, M., Canon, C., Gattuso, J.-P. (1994). Marine calcification as a source of carbon dioxide: positive feedback of increasing atmospheric CO2. Limnol. Oceanogr. 39:458–462.',
  redfield1963:
    'Redfield, A.C., Ketchum, B.H., Richards, F.A. (1963). The influence of organisms on the composition of sea-water. In: Hill, M.N. (ed.), The Sea, vol. 2, pp. 26–77. Wiley.',
  froelich1979:
    'Froelich, P.N., Klinkhammer, G.P., Bender, M.L., Luedtke, N.A., Heath, G.R., Cullen, D., Dauphin, P., Hammond, D., Hartman, B., Maynard, V. (1979). Early oxidation of organic matter in pelagic sediments of the eastern equatorial Atlantic: suboxic diagenesis. Geochim. Cosmochim. Acta 43:1075–1090.',
  atkinsonSmith1983:
    'Atkinson, M.J., Smith, S.V. (1983). C:N:P ratios of benthic marine plants. Limnol. Oceanogr. 28:568–574.',
  anderson1995:
    'Anderson, L.A. (1995). On the hydrogen and oxygen content of marine phytoplankton. Deep-Sea Res. I 42:1675–1680.',
  synthesis:
    'docs/SCIENCE_SYNTHESIS.md (team literature synthesis, 2026-12-02): section A1 (process registry, with corpus page citations) and A2 (atmospheric consequence).',
  sharifian2022:
    'Sharifian, R., Boer, L., Wagterveld, R.M., Vermaas, D.A. (2022). Oceanic carbon capture through electrochemically induced in situ carbonate mineralization using bipolar membrane. Chem. Eng. J. 438:135326 (Eqs. 1–4, pp. 2–3), as summarised in the synthesis (P22).',
  halloran2025:
    'Halloran, P.R., et al. (2025). Seawater carbonate chemistry based carbon dioxide removal: towards commonly agreed principles for carbon monitoring, reporting, and verification. Frontiers in Climate 7:1487138, pp. 2–5.',
  hooper2025:
    'Hooper, G., Findlay, H.S., Bell, T.G., Wilson, R.W., Halloran, P.R. (2025). Removal of dissolved inorganic carbon from seawater for climate mitigation: potential marine ecosystem impacts. Frontiers in Climate 7:1528951, pp. 4–5.',
};

// ---------------------------------------------------------------------------------------------------------------
// Parameter definitions
// ---------------------------------------------------------------------------------------------------------------
const OM_PARAMS: ParamDef[] = [
  {
    key: 'C',
    label: 'Organic matter C (of C:N:P)',
    unit: 'mol',
    default: 106,
    min: 1e-6,
    max: 1e5,
    description:
      'Carbon in the C:N:P ratio of the organic matter produced or remineralised. Default Redfield 106:16:1 (Redfield et al. 1963). Only the ratios matter; C also sets the scale of the displayed equation.',
  },
  {
    key: 'N',
    label: 'Organic matter N (of C:N:P)',
    unit: 'mol',
    default: 16,
    min: 0,
    max: 1e5,
    description: 'Nitrogen in the C:N:P ratio (amine N). Set N = P = 0 for carbohydrate (CH₂O) only.',
  },
  {
    key: 'P',
    label: 'Organic matter P (of C:N:P)',
    unit: 'mol',
    default: 1,
    min: 0,
    max: 1e5,
    description: 'Phosphorus in the C:N:P ratio (phosphate ester P, oxidation state +5).',
  },
  {
    key: 'zC',
    label: 'Mean oxidation state of organic C',
    unit: '',
    default: 0,
    min: -2,
    max: 1,
    step: 0.01,
    description:
      'z_C = 0 for carbohydrate (CH₂O; Redfield/Froelich convention). Anderson (1995) plankton C₁₀₆H₁₇₅O₄₂N₁₆P has z_C = −48/106 ≈ −0.453 (150 O₂ per P for complete oxidation). Changes O₂, NO₃⁻ and SO₄²⁻ demand per C, not the TA:DIC vector of aerobic processes.',
  },
  {
    key: 'O',
    label: 'Organic matter O (atoms per formula)',
    unit: 'mol',
    default: 110,
    optional: true,
    min: 0,
    max: 1e6,
    description:
      'Oxygen atoms in the organic-matter formula, on the same scale as C, N and P. Blank = the carbohydrate-based form (CH₂O)_C(NH₃)_N(H₃PO₄)_P, O = C + 4P (110 for Redfield 106:16:1). Anderson (1995) plankton C₁₀₆H₁₇₅O₄₂N₁₆P has O = 42. Hydrogen then follows from z_C, so O changes only the written formula and its water coefficient: the vectors and the O₂ demand do not depend on it.',
  },
];

/** Organic-matter composition presets (values for OM_PARAMS). */
export const ORGANIC_MATTER_PRESETS: { id: string; label: string; values: ParamValues; source: string }[] = [
  {
    id: 'redfield',
    label: 'Redfield 106:16:1, (CH₂O)₁₀₆(NH₃)₁₆(H₃PO₄)',
    values: { C: 106, N: 16, P: 1, zC: 0 },
    source: `${REF.redfield1963} Formula as written by ${REF.froelich1979}`,
  },
  {
    id: 'macroalgae',
    label: 'Benthic macroalgae 550:30:1 (median)',
    values: { C: 550, N: 30, P: 1, zC: 0 },
    source: REF.atkinsonSmith1983,
  },
  {
    id: 'anderson1995',
    label: 'Plankton C₁₀₆H₁₇₅O₄₂N₁₆P (Anderson 1995)',
    values: { C: 106, N: 16, P: 1, zC: -48 / 106, O: 42 },
    source: REF.anderson1995,
  },
  {
    id: 'carbohydrate',
    label: 'Carbon only (CH₂O)',
    values: { C: 1, N: 0, P: 0, zC: 0 },
    source: 'Zeebe (2012) Fig. 1 p.145; Pernet et al. (2025) Eq. 4 p.2 (SYN A1 P7).',
  },
];

function defaultsOf(defs: ParamDef[]): ParamValues {
  const out: ParamValues = {};
  for (const d of defs) if (!d.optional) out[d.key] = d.default;
  return out;
}

/** Fill defaults and check hard limits. */
export function resolveParams(def: Pick<ProcessDef, 'id' | 'params'>, params?: Partial<ParamValues>): ParamValues {
  const out = defaultsOf(def.params);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined) continue;
      const pd = def.params.find((p) => p.key === k);
      if (!pd) throw new Error(`Process "${def.id}" has no parameter "${k}".`);
      if (!Number.isFinite(v) || v < pd.min || v > pd.max) {
        throw new Error(`Parameter ${pd.label} of "${def.id}" must be within [${pd.min}, ${pd.max}] (got ${v}).`);
      }
      out[k] = v;
    }
  }
  return out;
}

function deltas(partial: Partial<Deltas>): Deltas {
  return { ...zeroDeltas(), ...partial };
}

function reverseEq(eq: Equation): Equation {
  return { reactants: eq.products, products: eq.reactants, per: eq.per };
}

/** Hydrogen of organic matter C_a H_x O_o N_b P_c with mean carbon oxidation state z_C (amine N −3, P +5). */
function organicHydrogen(a: number, b: number, c: number, zC: number, O: number): number {
  return 2 * a - a * zC + 3 * b + 3 * c - 2 * (a + 4 * c - O);
}

/** Organic-matter ratios per mol C (O = oxygen atoms of the formula: given, or the carbohydrate-based a + 4c). */
function omRatios(v: ParamValues): { a: number; b: number; c: number; n: number; p: number; zC: number; e: number; O: number } {
  const a = v.C;
  if (!(a > 0)) throw new Error('Organic matter C must be > 0.');
  const O = v.O ?? a + 4 * v.P;
  if (organicHydrogen(a, v.N, v.P, v.zC, O) < -1e-9) {
    throw new Error(`Organic matter O = ${O} is too low for z_C = ${v.zC}: the formula would need negative hydrogen.`);
  }
  return { a, b: v.N, c: v.P, n: v.N / a, p: v.P / a, zC: v.zC, e: 4 - v.zC, O };
}

/**
 * Markup of organic matter (CH₂O)_a(NH₃)_b(H₃PO₄)_c for z_C = 0 and O = a + 4c (the default); otherwise the
 * elemental formula C_a H_x O_o N_b P_c whose hydrogen gives mean carbon oxidation state z_C:
 * x = 2a − a·z_C + 3b + 3c − 2(a + 4c − o), o = O (default a + 4c). O moves only water in or out of the written
 * formula (e.g. Anderson 1995: C₁₀₆H₁₇₅O₄₂N₁₆P is the carbohydrate-based C₁₀₆H₃₁₁O₁₁₀N₁₆P minus 68 H₂O).
 */
export function organicMatterFormula(a: number, b: number, c: number, zC: number, O: number = a + 4 * c): string {
  const sub = (x: number) => (Math.abs(x - 1) < 1e-12 ? '' : formatCount(x));
  const carbohydrateO = a + 4 * c;
  if (Math.abs(zC) < 1e-12 && Math.abs(O - carbohydrateO) < 1e-9 * Math.max(1, carbohydrateO)) {
    let s = a === 1 && b === 0 && c === 0 ? 'CH2O' : `(CH2O)${sub(a)}`;
    if (b > 0) s += `(NH3)${sub(b)}`;
    if (c > 0) s += `(H3PO4)${sub(c)}`;
    return s;
  }
  const H = organicHydrogen(a, b, c, zC, O);
  let s = `C${sub(a)}`;
  if (H > 1e-9) s += `H${sub(H)}`;
  if (O > 1e-9) s += `O${sub(O)}`;
  if (b > 0) s += `N${sub(b)}`;
  if (c > 0) s += `P${sub(c)}`;
  return s;
}

function om(v: ParamValues, coef = 1): Term {
  const r = omRatios(v);
  return { coef, formula: organicMatterFormula(r.a, r.b, r.c, r.zC, r.O), organic: true };
}

function terms(list: [number, string][]): Term[] {
  return list.filter(([c]) => c > 1e-15).map(([coef, formula]) => ({ coef, formula }));
}

// ---------------------------------------------------------------------------------------------------------------
// Process definitions
// ---------------------------------------------------------------------------------------------------------------
type Spec = Omit<ProcessDef, 'reaction' | 'vector' | 'equation'> & {
  vec(v: ParamValues): Deltas;
  eq(v: ParamValues): Equation;
};

function define(spec: Spec): ProcessDef {
  const { vec, eq, ...rest } = spec;
  const def: ProcessDef = {
    ...rest,
    reaction: '',
    vector: (params) => vec(resolveParams(spec, params)),
    equation: (params) => eq(resolveParams(spec, params)),
  };
  def.reaction = equationToMarkup(def.equation());
  return def;
}

const CALCIFICATION_NOTES = [
  'Per mol CaCO₃: ΔTA = −2, ΔDIC = −1, ΔCa = −1 regardless of the internal (calcifying-fluid) pathway (SYN A1 P1).',
  'Immediately, in a closed system, this RAISES pCO₂ (only ~0.03 mol CO₂* per mol at Zeebe 2012 p.146 conditions); the CO₂ is released to the air only as gas exchange proceeds. After full re-equilibration ψ mol CO₂ are released per mol CaCO₃ (Frankignoulle et al. 1994), ψ ≈ 0.6–0.9 depending on T, S, TA and pCO₂.',
  'Calcite vs aragonite does not change the vector; it matters for Ω.',
];

const DEFINITIONS: ProcessDef[] = [
  // ---- carbonate --------------------------------------------------------------------------------------------
  define({
    id: 'caco3_precipitation',
    name: 'CaCO₃ precipitation (shell building, calcification)',
    category: 'carbonate',
    extentUnit: 'mol CaCO₃',
    params: [],
    carbonPool: 'caco3',
    vec: () => deltas({ alkalinity: -2, dic: -1, calciumExcess: -1 }),
    eq: () => parseReaction('Ca^2+ + 2 HCO3- -> CaCO3(s) + CO2 + H2O'),
    textbook: [
      { label: 'Carbonate ion form', reaction: 'Ca^2+ + CO3^2- -> CaCO3(s)', per: 1, source: REF.zeebe2001 },
      {
        label: 'Bicarbonate form (Zeebe 2012 Eq. 1)',
        reaction: 'Ca^2+ + 2 HCO3- -> CaCO3(s) + CO2 + H2O',
        per: 1,
        source: REF.zeebe2012,
      },
    ],
    references: [REF.wolfGladrow2007, REF.zeebe2012, REF.frankignoulle1994, REF.synthesis],
    notes: CALCIFICATION_NOTES,
  }),
  define({
    id: 'caco3_dissolution',
    name: 'CaCO₃ dissolution (shell dissolution, carbonate alkalinity addition)',
    category: 'carbonate',
    extentUnit: 'mol CaCO₃',
    params: [],
    carbonPool: 'caco3',
    vec: () => deltas({ alkalinity: 2, dic: 1, calciumExcess: 1 }),
    eq: () => parseReaction('CaCO3(s) + CO2 + H2O -> Ca^2+ + 2 HCO3-'),
    textbook: [
      { label: 'Carbonate ion form', reaction: 'CaCO3(s) -> Ca^2+ + CO3^2-', per: 1, source: REF.zeebe2001 },
      { label: 'Carbonate weathering (Zeebe 2012 Eq. 2)', reaction: 'CaCO3(s) + CO2 + H2O -> Ca^2+ + 2 HCO3-', per: 1, source: REF.zeebe2012 },
    ],
    references: [REF.wolfGladrow2007, REF.zeebe2012, REF.synthesis],
    notes: [
      'Reverse of precipitation (SYN A1 P2). After re-equilibration it takes up ψ mol CO₂ per mol dissolved.',
      'Re-dissolving CaCO₃ precipitated earlier in the same water is not new alkalinity (Waldbusser et al. 2013 p.896, via the synthesis).',
    ],
  }),
  // ---- organic carbon -----------------------------------------------------------------------------------------
  define({
    id: 'photosynthesis_nitrate',
    name: 'Photosynthesis (primary production) on nitrate',
    category: 'organic',
    extentUnit: 'mol C fixed',
    params: OM_PARAMS,
    carbonPool: 'organic',
    // per mol C: −1 DIC, −N/C NO3 (+1 TA each), −P/C PO4 (+1 TA each); O2: e/4 for C plus 2 per N (NO3 → amine)
    vec: (v) => {
      const r = omRatios(v);
      return deltas({ dic: -1, nitrate: -r.n, phosphate: -r.p, alkalinity: r.n + r.p, oxygen: r.e / 4 + 2 * r.n });
    },
    eq: (v) => {
      const r = omRatios(v);
      return closeWithWaterAndProtons(
        terms([
          [r.a, 'CO2'],
          [r.b, 'HNO3'],
          [r.c, 'H3PO4'],
        ]),
        [om(v), ...terms([[(r.a * r.e) / 4 + 2 * r.b, 'O2']])],
        r.a,
      );
    },
    textbook: [
      {
        label: 'Redfield, nitric-acid form (Redfield et al. 1963; Froelich et al. 1979)',
        reaction: '106 CO2 + 16 HNO3 + H3PO4 + 122 H2O -> (CH2O)106(NH3)16(H3PO4) + 138 O2',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        per: 106,
        source: REF.froelich1979,
      },
      {
        label: 'Redfield, ionic form (SYN A1 P3)',
        reaction: '106 CO2 + 16 NO3- + HPO4^2- + 122 H2O + 18 H+ -> (CH2O)106(NH3)16(H3PO4) + 138 O2',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        per: 106,
        source: REF.synthesis,
      },
    ],
    references: [REF.wolfGladrow2007, REF.redfield1963, REF.atkinsonSmith1983, REF.anderson1995, REF.synthesis],
    notes: [
      'Redfield: ΔTA = +17 = 16 (NO₃⁻ taken up) + 1 (phosphate taken up) and ΔO₂ = +138 per 106 C (ΔTA/ΔDIC = −0.160). Tomasetti et al. (2023) printed +18 by counting the OH⁻ released, ignoring the alkalinity carried by the HPO₄²⁻ taken up (SYN A0).',
      'Macroalgae: use the Atkinson & Smith (1983) median C:N:P = 550:30:1 preset.',
      'Silicate uptake by diatoms is not included (Si(OH)₄ is a zero-level species: it would not change TA).',
    ],
  }),
  define({
    id: 'photosynthesis_ammonium',
    name: 'Photosynthesis (primary production) on ammonium',
    category: 'organic',
    extentUnit: 'mol C fixed',
    params: OM_PARAMS,
    carbonPool: 'organic',
    // per mol C: −1 DIC, −N/C NH4 (−1 TA each), −P/C PO4 (+1 TA each); O2: e/4
    vec: (v) => {
      const r = omRatios(v);
      return deltas({ dic: -1, ammonium: -r.n, phosphate: -r.p, alkalinity: -r.n + r.p, oxygen: r.e / 4 });
    },
    eq: (v) => {
      const r = omRatios(v);
      return closeWithWaterAndProtons(
        terms([
          [r.a, 'CO2'],
          [r.b, 'NH3'],
          [r.c, 'H3PO4'],
        ]),
        [om(v), ...terms([[(r.a * r.e) / 4, 'O2']])],
        r.a,
      );
    },
    textbook: [
      {
        label: 'Redfield, ionic form (SYN A1 P4)',
        reaction: '106 CO2 + 16 NH4+ + HPO4^2- + 106 H2O -> (CH2O)106(NH3)16(H3PO4) + 106 O2 + 14 H+',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        per: 106,
        source: REF.synthesis,
      },
    ],
    references: [REF.wolfGladrow2007, REF.redfield1963, REF.atkinsonSmith1983, REF.synthesis],
    notes: [
      'Redfield: ΔTA = −15 per 106 C (−16 from NH₄⁺ uptake, +1 from phosphate uptake); Tomasetti et al. (2023) printed −14 (SYN A0; the correction is the same phosphate term).',
    ],
  }),
  define({
    id: 'respiration_ammonium',
    name: 'Aerobic respiration (remineralisation releasing NH₄⁺)',
    category: 'organic',
    extentUnit: 'mol C respired',
    params: OM_PARAMS,
    carbonPool: 'organic',
    vec: (v) => {
      const r = omRatios(v);
      return deltas({ dic: 1, ammonium: r.n, phosphate: r.p, alkalinity: r.n - r.p, oxygen: -r.e / 4 });
    },
    eq: (v) => {
      const r = omRatios(v);
      return reverseEq(
        closeWithWaterAndProtons(
          terms([
            [r.a, 'CO2'],
            [r.b, 'NH3'],
            [r.c, 'H3PO4'],
          ]),
          [om(v), ...terms([[(r.a * r.e) / 4, 'O2']])],
          r.a,
        ),
      );
    },
    textbook: [
      {
        label: 'Redfield (Froelich et al. 1979, oxic respiration without nitrification)',
        reaction: '(CH2O)106(NH3)16(H3PO4) + 106 O2 -> 106 CO2 + 16 NH3 + H3PO4 + 106 H2O',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        per: 106,
        source: REF.froelich1979,
      },
    ],
    references: [REF.wolfGladrow2007, REF.froelich1979, REF.synthesis],
    notes: ['Default heterotrophic remineralisation (SYN A1 P5): ΔTA = +15 per 106 C for Redfield matter.'],
  }),
  define({
    id: 'respiration_nitrate',
    name: 'Aerobic respiration with complete nitrification',
    category: 'organic',
    extentUnit: 'mol C respired',
    params: OM_PARAMS,
    carbonPool: 'organic',
    vec: (v) => {
      const r = omRatios(v);
      return deltas({ dic: 1, nitrate: r.n, phosphate: r.p, alkalinity: -r.n - r.p, oxygen: -(r.e / 4 + 2 * r.n) });
    },
    eq: (v) => {
      const r = omRatios(v);
      return reverseEq(
        closeWithWaterAndProtons(
          terms([
            [r.a, 'CO2'],
            [r.b, 'HNO3'],
            [r.c, 'H3PO4'],
          ]),
          [om(v), ...terms([[(r.a * r.e) / 4 + 2 * r.b, 'O2']])],
          r.a,
        ),
      );
    },
    textbook: [
      {
        label: 'Redfield (Froelich et al. 1979, oxic respiration)',
        reaction: '(CH2O)106(NH3)16(H3PO4) + 138 O2 -> 106 CO2 + 16 HNO3 + H3PO4 + 122 H2O',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        per: 106,
        source: REF.froelich1979,
      },
      {
        label: 'Anderson (1995) plankton composition',
        reaction: 'C106H175O42N16P + 150 O2 -> 106 CO2 + 16 HNO3 + H3PO4 + 78 H2O',
        organic: ['C106H175O42N16P'],
        params: { C: 106, N: 16, P: 1, zC: -48 / 106, O: 42 },
        per: 106,
        source: REF.anderson1995,
      },
    ],
    references: [REF.wolfGladrow2007, REF.froelich1979, REF.anderson1995, REF.synthesis],
    notes: ['Reverse of photosynthesis on nitrate (SYN A1 P6): ΔTA = −17 per 106 C for Redfield matter.'],
  }),
  define({
    id: 'bivalve_respiration',
    name: 'Bivalve respiration with NH₄⁺ excretion',
    category: 'organic',
    extentUnit: 'mol C respired',
    params: [
      {
        key: 'RQ',
        label: 'Respiratory quotient (CO₂ released : O₂ consumed)',
        unit: 'mol/mol',
        default: 0.85,
        min: 0.5,
        max: 1.5,
        step: 0.01,
        description:
          'Sets the mean oxidation state of the respired substrate, z_C = 4 − 4/RQ (RQ 1 = carbohydrate, ≈0.7 = lipid). Default 0.85 is the midpoint of the 0.7–1 range used by the team critique (CRIT G4-2, L494), which notes RQ < 1 for oysters (CRIT G5b-5). ASSUMPTION — set from measurements.',
      },
      {
        key: 'ON',
        label: 'Excretion O:N (atomic O consumed : N excreted)',
        unit: 'mol/mol',
        default: 20,
        min: 1,
        max: 1000,
        description:
          'Atomic O:N ratio of oxygen consumed to ammonia-N excreted. NOT given in the corpus (SYN A1 P17: "excretion rate and O:N are MISSING"); the default 20 is a placeholder ASSUMPTION. Lower O:N = more protein catabolism = more NH₄⁺ (TA) per C.',
      },
    ],
    carbonPool: 'organic',
    // per mol C: O2 = 1/RQ; N excreted = (2/RQ)/ON as NH4+ (+1 TA each, from amine N)
    vec: (v) => {
      const nEx = 2 / v.RQ / v.ON;
      return deltas({ dic: 1, oxygen: -1 / v.RQ, ammonium: nEx, alkalinity: nEx });
    },
    eq: (v) => {
      const nEx = 2 / v.RQ / v.ON;
      // substrate C1 H(4/RQ − 2 + 3n) O1 N(n): carbon oxidation state 4 − 4/RQ, amine N
      const H = 4 / v.RQ - 2 + 3 * nEx;
      const substrate: Term = { coef: 1, formula: `CH${formatCount(H)}ON${formatCount(nEx)}`, organic: true };
      return closeWithWaterAndProtons(
        [substrate, { coef: 1 / v.RQ, formula: 'O2' }],
        terms([
          [1, 'CO2'],
          [nEx, 'NH3'],
        ]),
        1,
      );
    },
    textbook: [],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: [
      'Carbon comes from the animal\'s tissue/food (organic pool); NH₄⁺ excretion adds +1 TA per N (SYN A1 P17).',
      'Phosphate excretion is not included (it would subtract 1 TA per P).',
      'If excreted NH₄⁺ is later nitrified (−2 TA per N) and the nitrate denitrified (+1 per N), the organic-N chain nets 0 TA (SYN A3 rule 1, unit test E17).',
    ],
  }),
  // ---- nitrogen -----------------------------------------------------------------------------------------------
  define({
    id: 'ammonification',
    name: 'Ammonification / NH₄⁺ excretion (organic N → NH₄⁺)',
    category: 'nitrogen',
    extentUnit: 'mol N',
    params: [],
    carbonPool: 'none',
    vec: () => deltas({ ammonium: 1, alkalinity: 1 }),
    // amine N of organic matter (oxidation state −3) takes up a proton as it is released as NH4+
    eq: () => ({
      reactants: [
        { coef: 1, formula: 'NH3', organic: true, display: 'organic N (amine, as NH₃)' },
        { coef: 1, formula: 'H+' },
      ],
      products: [{ coef: 1, formula: 'NH4+' }],
      per: 1,
    }),
    textbook: [],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: [
      '+1 TA per N (SYN A1 P8 ammonification; P17 oyster NH₄⁺ excretion). The carbon of the catabolised matter is booked separately (e.g. C-only respiration at the catabolic C:N), or use "Bivalve respiration with NH₄⁺ excretion", which combines both.',
    ],
  }),
  define({
    id: 'nitrification',
    name: 'Nitrification',
    category: 'nitrogen',
    extentUnit: 'mol N',
    params: [],
    carbonPool: 'none',
    vec: () => deltas({ ammonium: -1, nitrate: 1, oxygen: -2, alkalinity: -2 }),
    eq: () => parseReaction('NH4+ + 2 O2 -> NO3- + 2 H+ + H2O'),
    textbook: [],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: ['−2 TA per N (SYN A1 P9). Chemoautotrophic CO₂ fixation by nitrifiers is not included.'],
  }),
  define({
    id: 'denitrification',
    name: 'Denitrification (organic matter oxidised by nitrate)',
    category: 'nitrogen',
    extentUnit: 'mol C oxidised',
    params: [
      ...OM_PARAMS,
      {
        key: 'fN2',
        label: 'Fraction of organic N converted to N₂',
        unit: '',
        default: 0,
        min: 0,
        max: 1,
        step: 0.01,
        description:
          '0 = organic N released as NH₄⁺ (Froelich et al. 1979: 84.8 HNO₃ per Redfield 106 C; ΔTA = +99.8); 1 = organic N also oxidised to N₂ by nitrate (94.4 HNO₃; ΔTA = +93.4).',
      },
    ],
    carbonPool: 'organic',
    // nitrate per C: e/5 (+ 3·(N/C)·fN2/5 for organic N → N2); NH4 released (1 − fN2)·N/C; PO4 P/C
    vec: (v) => {
      const r = omRatios(v);
      const x = r.e / 5 + (3 * r.n * v.fN2) / 5;
      const nh4 = r.n * (1 - v.fN2);
      return deltas({ dic: 1, nitrate: -x, ammonium: nh4, phosphate: r.p, alkalinity: x + nh4 - r.p });
    },
    eq: (v) => {
      const r = omRatios(v);
      const X = (r.a * r.e) / 5 + (3 * r.b * v.fN2) / 5;
      return closeWithWaterAndProtons(
        [om(v), ...terms([[X, 'HNO3']])],
        terms([
          [r.a, 'CO2'],
          [(X + r.b * v.fN2) / 2, 'N2'],
          [r.b * (1 - v.fN2), 'NH3'],
          [r.c, 'H3PO4'],
        ]),
        r.a,
      );
    },
    textbook: [
      {
        label: 'Redfield, NH₃ released (Froelich et al. 1979)',
        reaction: '(CH2O)106(NH3)16(H3PO4) + 84.8 HNO3 -> 106 CO2 + 42.4 N2 + 16 NH3 + H3PO4 + 148.4 H2O',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        per: 106,
        source: REF.froelich1979,
      },
      {
        label: 'Redfield, organic N to N₂ (Froelich et al. 1979)',
        reaction: '(CH2O)106(NH3)16(H3PO4) + 94.4 HNO3 -> 106 CO2 + 55.2 N2 + H3PO4 + 177.2 H2O',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        params: { fN2: 1 },
        per: 106,
        source: REF.froelich1979,
      },
      {
        label: 'Carbohydrate donor (SYN A1 P10)',
        reaction: '5 CH2O + 4 NO3- + 4 H+ -> 2 N2 + 5 CO2 + 7 H2O',
        organic: ['CH2O'],
        params: { C: 1, N: 0, P: 0, zC: 0 },
        per: 5,
        source: REF.synthesis,
      },
    ],
    references: [REF.wolfGladrow2007, REF.froelich1979, REF.synthesis],
    notes: [
      '+1 TA per nitrate reduced. A net TA gain relative to aerobic remineralisation needs nitrate from outside the accounting boundary; the organic-N chain ammonification → nitrification → denitrification nets 0 (SYN A1 P11).',
    ],
  }),
  define({
    id: 'dnra',
    name: 'Dissimilatory nitrate reduction to ammonium (DNRA)',
    category: 'nitrogen',
    extentUnit: 'mol C oxidised',
    params: OM_PARAMS,
    carbonPool: 'organic',
    // nitrate per C: e/8 (N +5 → −3); NH4 produced e/8 + N/C
    vec: (v) => {
      const r = omRatios(v);
      const y = r.e / 8;
      return deltas({ dic: 1, nitrate: -y, ammonium: y + r.n, phosphate: r.p, alkalinity: 2 * y + r.n - r.p });
    },
    eq: (v) => {
      const r = omRatios(v);
      const Y = (r.a * r.e) / 8;
      return closeWithWaterAndProtons(
        [om(v), ...terms([[Y, 'HNO3']])],
        terms([
          [r.a, 'CO2'],
          [Y + r.b, 'NH3'],
          [r.c, 'H3PO4'],
        ]),
        r.a,
      );
    },
    textbook: [
      {
        label: 'Carbohydrate donor (SYN A1 P12)',
        reaction: '2 CH2O + NO3- + 2 H+ -> NH4+ + 2 CO2 + H2O',
        organic: ['CH2O'],
        params: { C: 1, N: 0, P: 0, zC: 0 },
        per: 2,
        source: REF.synthesis,
      },
    ],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: ['+2 TA per nitrate converted (SYN A1 P12); retained only while N stays as NH₄⁺.'],
  }),
  define({
    id: 'urea_hydrolysis',
    name: 'Urea hydrolysis (urease)',
    category: 'nitrogen',
    extentUnit: 'mol urea',
    params: [],
    carbonPool: 'organic',
    vec: () => deltas({ dic: 1, ammonium: 2, alkalinity: 2 }),
    eq: () => parseReaction('CO(NH2)2 + H2O -> 2 NH3 + CO2'),
    textbook: [],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: [
      'Urea is not tracked; the process adds DIC and NH₄⁺ from an external organic pool (SYN A1 P18).',
      "If the urea was made from the animal's own N, urea synthesis (2NH₄⁺ + HCO₃⁻ → urea; −2 TA, −1 DIC) cancels it: urea is a carrier, not extra alkalinity.",
    ],
  }),
  // ---- sulfur -------------------------------------------------------------------------------------------------
  define({
    id: 'sulfate_reduction',
    name: 'Sulfate reduction (sulfide stays dissolved)',
    category: 'sulfur',
    extentUnit: 'mol C oxidised',
    params: OM_PARAMS,
    carbonPool: 'organic',
    // sulfate per C: e/8 (S +6 → −2); +2 TA per SO4
    vec: (v) => {
      const r = omRatios(v);
      const z = r.e / 8;
      return deltas({ dic: 1, sulfateExcess: -z, sulfide: z, ammonium: r.n, phosphate: r.p, alkalinity: 2 * z + r.n - r.p });
    },
    eq: (v) => {
      const r = omRatios(v);
      const Z = (r.a * r.e) / 8;
      return closeWithWaterAndProtons(
        [om(v), ...terms([[Z, 'SO4^2-']])],
        terms([
          [r.a, 'CO2'],
          [Z, 'H2S'],
          [r.b, 'NH3'],
          [r.c, 'H3PO4'],
        ]),
        r.a,
      );
    },
    textbook: [
      {
        label: 'Carbohydrate donor (SYN A1 P13)',
        reaction: '2 CH2O + SO4^2- -> H2S + 2 HCO3-',
        organic: ['CH2O'],
        params: { C: 1, N: 0, P: 0, zC: 0 },
        per: 2,
        source: REF.synthesis,
      },
      {
        label: 'Redfield matter (Froelich et al. 1979 sulfate reduction, ionic form)',
        reaction: '(CH2O)106(NH3)16(H3PO4) + 53 SO4^2- + 14 H+ -> 53 H2S + 106 HCO3- + 16 NH4+ + HPO4^2-',
        organic: ['(CH2O)106(NH3)16(H3PO4)'],
        per: 106,
        source: REF.froelich1979,
      },
    ],
    references: [REF.wolfGladrow2007, REF.froelich1979, REF.synthesis],
    notes: [
      '+2 TA per SO₄²⁻ reduced; total sulfide carries no TA in the explicit conservative expression (it does contribute HS⁻ to Dickson TA at the current pH, which the engine includes).',
      'If the sulfide is later re-oxidised (sulfide oxidation, −2 TA per S) the net is aerobic respiration (SYN A3 rule 1).',
    ],
  }),
  define({
    id: 'sulfide_oxidation',
    name: 'Sulfide oxidation (re-oxidation of H₂S)',
    category: 'sulfur',
    extentUnit: 'mol S',
    params: [],
    carbonPool: 'none',
    vec: () => deltas({ sulfide: -1, sulfateExcess: 1, oxygen: -2, alkalinity: -2 }),
    eq: () => parseReaction('H2S + 2 O2 -> SO4^2- + 2 H+'),
    textbook: [],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: [
      '−2 TA per S (SYN A1 P14). Acts on dissolved sulfide only.',
      'Buried FeS₂/FeS that is re-exposed has the same water effect per S (−2 TA, +1 SO₄²⁻, 0 DIC) but uses 1.875 (FeS₂) or 2.25 (FeS) O₂ per S: use “Re-oxidation of buried FeS₂ or FeS”. A negative extent on a burial pathway is the reverse reaction (it re-fixes the respired CO₂ as organic matter), not re-exposure.',
    ],
  }),
  define({
    id: 'sulfate_reduction_pyrite',
    name: 'Sulfate reduction with pyrite (FeS₂) burial',
    category: 'sulfur',
    extentUnit: 'mol C oxidised',
    params: OM_PARAMS,
    carbonPool: 'organic',
    // electrons per FeS2: 2 S × 7 (+6 → −1) + 1 Fe (+3 → +2) = 15 → FeS2 per C = e/15, SO4 = 2e/15, Fe2O3 = e/30
    vec: (v) => {
      const r = omRatios(v);
      const so4 = (2 * r.e) / 15;
      return deltas({ dic: 1, sulfateExcess: -so4, ammonium: r.n, phosphate: r.p, alkalinity: 2 * so4 + r.n - r.p });
    },
    eq: (v) => {
      const r = omRatios(v);
      return closeWithWaterAndProtons(
        [
          om(v),
          ...terms([
            [(2 * r.a * r.e) / 15, 'SO4^2-'],
            [(r.a * r.e) / 30, 'Fe2O3(s)'],
          ]),
        ],
        terms([
          [(r.a * r.e) / 15, 'FeS2(s)'],
          [r.a, 'CO2'],
          [r.b, 'NH3'],
          [r.c, 'H3PO4'],
        ]),
        r.a,
      );
    },
    textbook: [
      {
        label: 'Carbohydrate donor, bicarbonate form',
        reaction: '15 CH2O + 8 SO4^2- + 2 Fe2O3(s) + CO2 -> 4 FeS2(s) + 16 HCO3- + 7 H2O',
        organic: ['CH2O'],
        params: { C: 1, N: 0, P: 0, zC: 0 },
        per: 15,
        source: 'Standard stoichiometry (elements, charge, 60 e⁻); SYN A1 P15 / biomineralization extraction P10.',
      },
      {
        label: 'Carbohydrate donor, proton form (SYN A1 P15)',
        reaction: '15 CH2O + 8 SO4^2- + 2 Fe2O3(s) + 16 H+ -> 4 FeS2(s) + 15 CO2 + 23 H2O',
        organic: ['CH2O'],
        params: { C: 1, N: 0, P: 0, zC: 0 },
        per: 15,
        source: REF.synthesis,
      },
    ],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: [
      'ΔTA/ΔDIC = 16/15 per C for CH₂O (+2 TA per S buried). The TA gain is permanent only while FeS₂ stays buried; re-oxidation of the re-exposed FeS₂ (“Re-oxidation of buried FeS₂ or FeS”, −2 TA per S) reverses the TA gain but not the respired DIC, leaving the vector of aerobic respiration (SYN A1 P15).',
      'The iron source (Fe₂O₃ here, FeOOH elsewhere) does not change the water vector.',
    ],
  }),
  define({
    id: 'sulfate_reduction_fes',
    name: 'Sulfate reduction with FeS burial',
    category: 'sulfur',
    extentUnit: 'mol C oxidised',
    params: OM_PARAMS,
    carbonPool: 'organic',
    // electrons per FeS: S 8 (+6 → −2) + Fe 1 = 9 → FeS per C = e/9, SO4 = e/9, Fe2O3 = e/18
    vec: (v) => {
      const r = omRatios(v);
      const so4 = r.e / 9;
      return deltas({ dic: 1, sulfateExcess: -so4, ammonium: r.n, phosphate: r.p, alkalinity: 2 * so4 + r.n - r.p });
    },
    eq: (v) => {
      const r = omRatios(v);
      return closeWithWaterAndProtons(
        [
          om(v),
          ...terms([
            [(r.a * r.e) / 9, 'SO4^2-'],
            [(r.a * r.e) / 18, 'Fe2O3(s)'],
          ]),
        ],
        terms([
          [(r.a * r.e) / 9, 'FeS(s)'],
          [r.a, 'CO2'],
          [r.b, 'NH3'],
          [r.c, 'H3PO4'],
        ]),
        r.a,
      );
    },
    textbook: [
      {
        label: 'Carbohydrate donor, bicarbonate form',
        reaction: '9 CH2O + 4 SO4^2- + 2 Fe2O3(s) -> 4 FeS(s) + 8 HCO3- + CO2 + 5 H2O',
        organic: ['CH2O'],
        params: { C: 1, N: 0, P: 0, zC: 0 },
        per: 9,
        source: 'Standard stoichiometry (elements, charge, 36 e⁻).',
      },
      {
        label: 'Carbohydrate donor, FeOOH as Fe source (SYN A1 P16)',
        reaction: '9 CH2O + 4 SO4^2- + 4 FeOOH(s) + 8 H+ -> 4 FeS(s) + 9 CO2 + 15 H2O',
        organic: ['CH2O'],
        params: { C: 1, N: 0, P: 0, zC: 0 },
        per: 9,
        source: REF.synthesis,
      },
    ],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: [
      'ΔTA/ΔDIC = 8/9 per C for CH₂O (+2 TA per S buried). Re-oxidation of the re-exposed FeS (“Re-oxidation of buried FeS₂ or FeS”, −2 TA per S) reverses the TA gain but not the respired DIC, leaving the vector of aerobic respiration (SYN A1 P16).',
    ],
  }),
  define({
    id: 'buried_sulfide_reoxidation',
    name: 'Re-oxidation of buried FeS₂ or FeS (re-exposed sediment)',
    category: 'sulfur',
    extentUnit: 'mol S',
    params: [
      {
        key: 'fFeS2',
        label: 'Fraction of the re-oxidised S that is pyrite (FeS₂)',
        unit: '',
        default: 1,
        min: 0,
        max: 1,
        step: 0.01,
        description:
          '1 = pyrite FeS₂ (15 e⁻ per FeS₂: 1.875 O₂ per S); 0 = iron monosulfide FeS (9 e⁻ per S: 2.25 O₂ per S); values in between are a mixture. The water vector per S is otherwise the same (−2 TA, +1 SO₄²⁻, no DIC).',
      },
    ],
    carbonPool: 'none',
    // per mol S: f/2 FeS2 + (1 − f) FeS oxidised to Fe(OH)3 and SO4; O2 = electrons/4 = (7.5f + 9(1 − f))/4
    vec: (v) => deltas({ sulfateExcess: 1, alkalinity: -2, oxygen: -(1.875 * v.fFeS2 + 2.25 * (1 - v.fFeS2)) }),
    // written per mol Fe(OH)3, i.e. per 1/(1 − f/2) mol S (2 mol S for pyrite, 1 for FeS)
    eq: (v) => {
      const f = v.fFeS2;
      const per = 1 / (1 - f / 2);
      return closeWithWaterAndProtons(
        terms([
          [(per * f) / 2, 'FeS2(s)'],
          [per * (1 - f), 'FeS(s)'],
          [per * (1.875 * f + 2.25 * (1 - f)), 'O2'],
        ]),
        terms([
          [1, 'Fe(OH)3(s)'],
          [per, 'SO4^2-'],
        ]),
        per,
      );
    },
    textbook: [
      {
        label: 'Pyrite oxidation, integer coefficients',
        reaction: '4 FeS2(s) + 15 O2 + 14 H2O -> 4 Fe(OH)3(s) + 8 SO4^2- + 16 H+',
        params: { fFeS2: 1 },
        per: 8,
        source: 'Standard stoichiometry (elements, charge, 60 e⁻).',
      },
      {
        label: 'FeS oxidation, integer coefficients',
        reaction: '4 FeS(s) + 9 O2 + 10 H2O -> 4 Fe(OH)3(s) + 4 SO4^2- + 8 H+',
        params: { fFeS2: 0 },
        per: 4,
        source: 'Standard stoichiometry (elements, charge, 36 e⁻).',
      },
    ],
    references: [REF.wolfGladrow2007, REF.synthesis],
    notes: [
      '−2 TA, +1 SO₄²⁻ and 0 DIC per S, like dissolved-sulfide oxidation (SYN A1 P14); O₂ per S is 1.875 for FeS₂ and 2.25 for FeS.',
      'Burial with sulfate reduction (+2 TA per S) followed by this re-oxidation leaves the vector of aerobic respiration: the respired DIC stays in the water (SYN A1 P15, P16). In the process lab the extent is limited to the reduced S buried earlier in the same lab, and there is no reverse step (its literal reverse would make FeS₂/FeS from sulfate without oxidising organic matter).',
      'Fe(OH)₃ stands for the Fe(III) product; the iron phase does not change the water vector.',
    ],
  }),
  // ---- gas exchange -------------------------------------------------------------------------------------------
  define({
    id: 'airsea_co2',
    name: 'Air–sea CO₂ exchange (or CO₂ bubbling)',
    category: 'gas',
    extentUnit: 'mol CO₂ into the water',
    params: [],
    carbonPool: 'atmosphere',
    vec: () => deltas({ dic: 1 }),
    eq: () => parseReaction('CO2(g) -> CO2'),
    textbook: [],
    references: [REF.zeebe2012, REF.synthesis],
    notes: [
      'Positive extent = CO₂ taken up from the air; negative = released. TA does not change (SYN A1 P19).',
      'Use "equilibrate" for exchange driven by the actual air–water fCO₂ difference.',
    ],
  }),
  // ---- interventions ------------------------------------------------------------------------------------------
  define({
    id: 'naoh_addition',
    name: 'Alkalinity addition (NaOH)',
    category: 'intervention',
    extentUnit: 'mol NaOH',
    params: [],
    carbonPool: 'none',
    vec: () => deltas({ alkalinity: 1 }),
    eq: () => parseReaction('NaOH(s) -> Na+ + OH-'),
    textbook: [],
    references: [REF.wolfGladrow2007, REF.halloran2025, REF.synthesis],
    notes: ['+1 TA per mol, DIC unchanged until CO₂ is taken up from the air (SYN A1 P20).'],
  }),
  define({
    id: 'caoh2_addition',
    name: 'Alkalinity addition (Ca(OH)₂, slaked lime)',
    category: 'intervention',
    extentUnit: 'mol Ca(OH)₂',
    params: [],
    carbonPool: 'none',
    vec: () => deltas({ alkalinity: 2, calciumExcess: 1 }),
    eq: () => parseReaction('Ca(OH)2(s) -> Ca^2+ + 2 OH-'),
    textbook: [],
    references: [REF.wolfGladrow2007],
    notes: ['+2 TA and +1 Ca per mol (Ca²⁺ is a conservative cation).'],
  }),
  define({
    id: 'acid_addition',
    name: 'Acid addition (HCl)',
    category: 'intervention',
    extentUnit: 'mol HCl',
    params: [],
    carbonPool: 'none',
    vec: () => deltas({ alkalinity: -1 }),
    eq: () => parseReaction('HCl(g) -> H+ + Cl-'),
    textbook: [],
    references: [REF.wolfGladrow2007],
    notes: ['−1 TA per mol (Cl⁻ is a conservative anion).'],
  }),
  define({
    id: 'dic_removal',
    name: 'Electrochemical DIC removal (CO₂ stripping, TA restored)',
    category: 'intervention',
    extentUnit: 'mol CO₂ removed',
    params: [],
    carbonPool: 'captured',
    vec: () => deltas({ dic: -1 }),
    eq: () => parseReaction('CO2 -> CO2(g)'),
    textbook: [],
    references: [REF.halloran2025, REF.hooper2025, REF.synthesis],
    notes: [
      'Acidify (−TA), strip CO₂, re-basify (+TA): net −1 DIC, 0 TA (SYN A1 P21). The CO₂ goes to a captured gas stream (stored), not to the air.',
      'The water is left undersaturated in CO₂; the atmospheric benefit is realised only when it re-equilibrates (possibly downstream: Halloran et al. 2025).',
    ],
  }),
  define({
    id: 'base_assisted_precipitation',
    name: 'Base-assisted carbonate precipitation',
    category: 'intervention',
    extentUnit: 'mol CaCO₃',
    params: [
      {
        key: 'base',
        label: 'Base added per CaCO₃ precipitated',
        unit: 'mol OH⁻ / mol CaCO₃',
        default: 2,
        min: 0,
        max: 10,
        step: 0.01,
        description:
          'Hydroxide added (as NaOH; e.g. from seawater electrolysis) per mol CaCO₃ precipitated. 2 gives the TA-neutral case (net −1 DIC, 0 TA, −1 Ca). Sharifian et al. (2022) cases have x/p = 4.28/1.66 … 2.28/1.59 (SYN A1 P22).',
      },
      {
        key: 'acidReturned',
        label: 'Fraction of the matching acid returned to the water',
        unit: '',
        default: 0,
        min: 0,
        max: 1,
        step: 0.01,
        description:
          '0 = the acid stream is kept out of this water (disposed or neutralised elsewhere); 1 = it is returned, and the whole system reduces to ordinary CaCO₃ precipitation (−2 TA, −1 DIC; SYN A1 P22).',
      },
    ],
    carbonPool: 'caco3',
    vec: (v) => deltas({ alkalinity: v.base - 2 - v.acidReturned * v.base, dic: -1, calciumExcess: -1 }),
    eq: (v) =>
      closeWithWaterAndProtons(
        [
          ...terms([
            [1, 'Ca^2+'],
            [1, 'CO2'],
            [v.base, 'NaOH(s)'],
            [v.acidReturned * v.base, 'HCl(g)'],
          ]),
        ],
        terms([
          [1, 'CaCO3(s)'],
          [v.base, 'Na+'],
          [v.acidReturned * v.base, 'Cl-'],
        ]),
        1,
      ),
    textbook: [
      {
        label: 'TA-neutral case',
        reaction: 'Ca^2+ + CO2 + 2 NaOH(s) -> CaCO3(s) + 2 Na+ + H2O',
        per: 1,
        source: REF.sharifian2022,
      },
    ],
    references: [REF.sharifian2022, REF.wolfGladrow2007, REF.synthesis],
    notes: [
      'With the default base = 2 and no acid returned: net −1 DIC, 0 TA, −1 Ca per mol CaCO₃.',
      'Accounting depends on what happens to the acid stream; with the acid returned the process is plain calcification, which releases ψ CO₂ per mol.',
    ],
  }),
];

export const PROCESSES: readonly ProcessDef[] = DEFINITIONS;

const BY_ID = new Map<ProcessId, ProcessDef>(DEFINITIONS.map((d) => [d.id, d]));

export function getProcess(id: ProcessId | string): ProcessDef {
  const d = BY_ID.get(id as ProcessId);
  if (!d) throw new Error(`Unknown process "${id}".`);
  return d;
}

export function isProcessId(id: string): id is ProcessId {
  return BY_ID.has(id as ProcessId);
}

const CH2O_ONLY: Partial<ParamValues> = { C: 1, N: 0, P: 0, zC: 0 };

/**
 * Rows of docs/SCIENCE_SYNTHESIS.md §A1 and the registry process (with parameters) implementing each. P11
 * (coupled nitrification–denitrification), P23 (brucite), P24–P26 (mixing, dilution, temperature: see mixing.ts and
 * the engine), P27 (macroalgae: P3/P4 with the Atkinson & Smith preset) and P28 (burial: no water vector) are not
 * single registry processes.
 */
export const SYNTHESIS_ROWS: Readonly<Record<string, { processId: ProcessId; params?: Partial<ParamValues>; note?: string }>> = {
  P1: { processId: 'caco3_precipitation' },
  P2: { processId: 'caco3_dissolution' },
  P3: { processId: 'photosynthesis_nitrate' },
  P4: { processId: 'photosynthesis_ammonium' },
  P5: { processId: 'respiration_ammonium' },
  P6: { processId: 'respiration_nitrate' },
  P7: { processId: 'photosynthesis_ammonium', params: CH2O_ONLY, note: 'C-only production; C-only respiration = respiration_ammonium with the same parameters.' },
  P8: { processId: 'ammonification' },
  P9: { processId: 'nitrification' },
  P10: { processId: 'denitrification', params: CH2O_ONLY },
  P10b: { processId: 'denitrification' },
  P12: { processId: 'dnra', params: CH2O_ONLY },
  P13: { processId: 'sulfate_reduction', params: CH2O_ONLY },
  P14: { processId: 'sulfide_oxidation' },
  P15: { processId: 'sulfate_reduction_pyrite', params: CH2O_ONLY },
  P16: { processId: 'sulfate_reduction_fes', params: CH2O_ONLY },
  P17: { processId: 'ammonification', note: 'Oyster NH₄⁺ excretion; bivalve_respiration combines it with the respired carbon (O:N, RQ).' },
  P18: { processId: 'urea_hydrolysis' },
  P19: { processId: 'airsea_co2' },
  P20: { processId: 'naoh_addition' },
  P21: { processId: 'dic_removal' },
  P22: { processId: 'base_assisted_precipitation', note: 'With the acid stream returned (acidReturned = 1) the whole system equals P1.' },
};

export const CATEGORY_LABELS: Readonly<Record<ProcessCategory, string>> = {
  carbonate: 'Carbonate minerals',
  organic: 'Organic carbon',
  nitrogen: 'Nitrogen cycle',
  sulfur: 'Sulfur cycle',
  gas: 'Gas exchange',
  intervention: 'Interventions (CDR, additions)',
};
