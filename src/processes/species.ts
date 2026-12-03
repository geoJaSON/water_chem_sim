/**
 * Species table for the process registry: how each species written in a reaction maps onto the tracked water-state
 * concentrations, its contribution to total alkalinity, and oxidation states for electron bookkeeping.
 *
 * Total alkalinity changes follow the EXPLICIT CONSERVATIVE expression of Wolf-Gladrow, Zeebe, Klaas, Körtzinger &
 * Dickson (2007), Mar. Chem. 106:287–300 (their eq. for TA_ec):
 *
 *   TA_ec = [Na⁺] + 2[Mg²⁺] + 2[Ca²⁺] + [K⁺] + 2[Sr²⁺] + … − [Cl⁻] − [Br⁻] − [NO₃⁻] − … − TPO₄ + TNH₃ − 2TSO₄
 *           − THF − THNO₂
 *
 * i.e. every total of an acid–base system contributes the charge of its "zero-level" species in Dickson's (1981)
 * definition of TA (Dickson 1981, Deep-Sea Res. 28A:609–623): CO₂ (0), B(OH)₃ (0), H₂O (0, so H⁺ and OH⁻ count 0),
 * H₂PO₄⁻ (−1), Si(OH)₄ (0), NH₄⁺ (+1), H₂S (0), SO₄²⁻ (−2), F⁻ (−1). The TA change of a balanced reaction is
 * therefore Σ ν·w over its species (w below), independent of which protonation form is written.
 */
import type { ConcentrationField } from './state';
import { parseFormula, type Equation, type Term } from './formula';

export interface SpeciesInfo {
  /** tracked water-state concentration this species counts toward (+1 per mol), if any */
  field?: ConcentrationField;
  /** contribution to explicit conservative total alkalinity per mol (Wolf-Gladrow et al. 2007) */
  taWeight: number;
  /** explicit oxidation states, when they cannot be derived by the default rule (see oxidationStates) */
  oxidation?: Record<string, number>;
  /** short description */
  label: string;
}

const dic = (label: string): SpeciesInfo => ({ field: 'dic', taWeight: 0, label });
const P = (label: string): SpeciesInfo => ({ field: 'phosphate', taWeight: -1, label });

/** Keyed by the markup formula exactly as written in reactions (including the phase tag). */
export const SPECIES: Readonly<Record<string, SpeciesInfo>> = {
  // carbonate system (zero level CO2)
  CO2: dic('dissolved CO₂*'),
  H2CO3: dic('carbonic acid'),
  'HCO3-': dic('bicarbonate'),
  'CO3^2-': dic('carbonate'),
  'CO2(g)': { taWeight: 0, label: 'gaseous CO₂ (atmosphere or captured gas stream)' },
  // water
  H2O: { taWeight: 0, label: 'water' },
  'H+': { taWeight: 0, label: 'proton' },
  'OH-': { taWeight: 0, label: 'hydroxide' },
  // dissolved gases
  O2: { field: 'oxygen', taWeight: 0, label: 'dissolved oxygen' },
  N2: { taWeight: 0, label: 'dinitrogen (not tracked)' },
  // nitrogen (nitrate conservative anion; ammonia zero level NH4+)
  'NO3-': { field: 'nitrate', taWeight: -1, label: 'nitrate' },
  HNO3: { field: 'nitrate', taWeight: -1, label: 'nitric acid (= H⁺ + NO₃⁻)' },
  'NH4+': { field: 'ammonium', taWeight: 1, label: 'ammonium' },
  NH3: { field: 'ammonium', taWeight: 1, label: 'ammonia' },
  // phosphate (zero level H2PO4-)
  H3PO4: P('phosphoric acid'),
  'H2PO4-': P('dihydrogen phosphate'),
  'HPO4^2-': P('hydrogen phosphate'),
  'PO4^3-': P('phosphate'),
  // silicate (zero level Si(OH)4)
  'Si(OH)4': { field: 'silicate', taWeight: 0, label: 'silicic acid' },
  // sulfide (zero level H2S) and sulfate (zero level SO4 2-)
  H2S: { field: 'sulfide', taWeight: 0, label: 'hydrogen sulfide' },
  'HS-': { field: 'sulfide', taWeight: 0, label: 'bisulfide' },
  'SO4^2-': { field: 'sulfateExcess', taWeight: -2, label: 'sulfate' },
  'HSO4-': { field: 'sulfateExcess', taWeight: -2, label: 'bisulfate' },
  // conservative cations and anions
  'Ca^2+': { field: 'calciumExcess', taWeight: 2, label: 'calcium' },
  'Mg^2+': { taWeight: 2, label: 'magnesium (not tracked)' },
  'Na+': { taWeight: 1, label: 'sodium (not tracked; changes TA)' },
  'K+': { taWeight: 1, label: 'potassium (not tracked; changes TA)' },
  'Cl-': { taWeight: -1, label: 'chloride (not tracked; changes TA)' },
  // solids and external reagents (not in the water)
  'CaCO3(s)': { taWeight: 0, label: 'calcium carbonate (calcite or aragonite)' },
  'FeS2(s)': { taWeight: 0, label: 'pyrite', oxidation: { Fe: 2, S: -1 } },
  'FeS(s)': { taWeight: 0, label: 'iron monosulfide', oxidation: { Fe: 2, S: -2 } },
  'Fe2O3(s)': { taWeight: 0, label: 'iron(III) oxide' },
  'FeOOH(s)': { taWeight: 0, label: 'iron(III) oxyhydroxide' },
  'Fe(OH)3(s)': { taWeight: 0, label: 'iron(III) hydroxide' },
  'NaOH(s)': { taWeight: 0, label: 'sodium hydroxide (added)' },
  'Ca(OH)2(s)': { taWeight: 0, label: 'calcium hydroxide (added)' },
  'HCl(g)': { taWeight: 0, label: 'hydrogen chloride (added acid)' },
  // dissolved organic N carrier (not tracked)
  'CO(NH2)2': { taWeight: 0, label: 'urea (not tracked)', oxidation: { C: 4, N: -3, O: -2, H: 1 } },
};

/** Organic matter (any formula flagged `organic`): not tracked in the water state, no TA contribution. */
const ORGANIC: SpeciesInfo = { taWeight: 0, label: 'organic matter' };

export function speciesInfo(term: Term): SpeciesInfo {
  if (term.organic) return ORGANIC;
  const info = SPECIES[term.formula];
  if (!info) throw new Error(`Species "${term.formula}" is not in the process species table.`);
  return info;
}

/** Oxidation states that are fixed by convention (elements in their usual states in these species). */
const FIXED_OX: Readonly<Record<string, number>> = {
  H: 1,
  O: -2,
  Na: 1,
  K: 1,
  Ca: 2,
  Mg: 2,
  Cl: -1,
  P: 5,
  Si: 4,
  F: -1,
  B: 3,
};

/**
 * Oxidation state of every element in a species. Rule: explicit table entry if present; a single-element species
 * (O₂, N₂, H₂) takes charge/atoms; otherwise the fixed states above apply and the one remaining element (C, N, S or
 * Fe) is solved from the charge. In organic matter N is amine nitrogen (−3) and C is solved.
 */
export function oxidationStates(term: Term): Record<string, number> {
  const p = parseFormula(term.formula);
  const info = term.organic ? undefined : SPECIES[term.formula];
  if (info?.oxidation) return { ...info.oxidation };
  const els = Object.keys(p.elements);
  if (els.length === 1) return { [els[0]]: p.charge / p.elements[els[0]] };
  const fixed: Record<string, number> = { ...FIXED_OX };
  if (term.organic) fixed.N = -3;
  const unknown = els.filter((e) => !(e in fixed));
  if (unknown.length > 1) {
    throw new Error(`Cannot assign oxidation states for "${term.formula}" (unknown elements: ${unknown.join(', ')}).`);
  }
  let known = 0;
  const out: Record<string, number> = {};
  for (const e of els) {
    if (e === unknown[0]) continue;
    out[e] = fixed[e];
    known += fixed[e] * p.elements[e];
  }
  if (unknown.length === 1) out[unknown[0]] = (p.charge - known) / p.elements[unknown[0]];
  else if (Math.abs(known - p.charge) > 1e-9) {
    throw new Error(`Fixed oxidation states of "${term.formula}" do not add up to its charge.`);
  }
  return out;
}

/**
 * Electron bookkeeping of a reaction: net change of the summed oxidation number of each element (products −
 * reactants). For a balanced reaction the changes sum to zero; `transferred` is the number of electrons moved
 * (sum of the positive changes = −sum of the negative changes).
 */
export function electronBalance(eq: Equation): { byElement: Record<string, number>; total: number; transferred: number } {
  const byElement: Record<string, number> = {};
  const add = (terms: Term[], sign: number) => {
    for (const t of terms) {
      const ox = oxidationStates(t);
      const p = parseFormula(t.formula);
      for (const [el, n] of Object.entries(p.elements)) {
        byElement[el] = (byElement[el] ?? 0) + sign * t.coef * n * ox[el];
      }
    }
  };
  add(eq.products, 1);
  add(eq.reactants, -1);
  let total = 0;
  let transferred = 0;
  for (const v of Object.values(byElement)) {
    total += v;
    if (v > 0) transferred += v;
  }
  return { byElement, total, transferred };
}
