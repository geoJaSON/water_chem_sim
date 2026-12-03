/**
 * Process stoichiometry rendered live from the registry (src/processes/registry.ts): vectors at default parameters,
 * balanced reactions, the explicit-conservative alkalinity check (synthesis A0), the synthesis A1 rows on their own
 * basis, the committed air–sea exchange of each vector (synthesis A2) and the break-even offsets of the "Minor
 * Point" (synthesis F2). Pure TS (no DOM).
 *
 * Committed exchange of a vector (ΔTA, ΔDIC) once the water re-equilibrates with the air (linear, synthesis A2):
 *   F_out = ΔDIC − β·ΔTA (release to the air);  this app reports UPTAKE = −F_out = β·ΔTA − ΔDIC (+ = into the water).
 * Labelled exceptions to that app-wide sign: the Process lab's builder, electrochemistry and process-card views show
 * F_out itself (+ = to the air), and Fodrie's F keeps his sign (+ = source).
 */
import {
  CATEGORY_LABELS,
  CONCENTRATION_FIELDS,
  ORGANIC_MATTER_PRESETS,
  PROCESSES,
  SYNTHESIS_ROWS,
  getProcess,
  prettyEquation,
  zeroDeltas,
  type ConcentrationField,
  type Deltas,
  type Equation,
  type ParamValues,
  type ProcessDef,
} from '../../../processes';

/** ΔTA from the explicit conservative expression (Wolf-Gladrow et al. 2007; synthesis A0) for the tracked species. */
export function explicitConservativeTA(d: Deltas): number {
  return 2 * d.calciumExcess + d.ammonium - d.nitrate - d.phosphate - 2 * d.sulfateExcess;
}

function netCoefficient(eq: Equation, formula: string): number {
  let n = 0;
  for (const t of eq.products) if (!t.organic && t.formula === formula) n += t.coef;
  for (const t of eq.reactants) if (!t.organic && t.formula === formula) n -= t.coef;
  return n;
}

/**
 * Alkalinity carried by conservative ions that the water state does not track (Na⁺ from added NaOH, Cl⁻ from added
 * HCl), per unit extent, read from the balanced reaction: +1 per Na⁺, −1 per Cl⁻.
 */
export function untrackedIonTA(eq: Equation): number {
  return (netCoefficient(eq, 'Na+') - netCoefficient(eq, 'Cl-')) / eq.per;
}

/** Committed air–sea exchange per unit of a vector, + = uptake into the water (β = ∂DIC/∂TA at constant pCO₂). */
export function committedUptake(beta: number, dTA: number, dDIC: number): number {
  return beta * dTA - dDIC;
}

export interface ProcessRow {
  id: string;
  name: string;
  category: string;
  extentUnit: string;
  /** balanced reaction (pretty) at default parameters */
  reaction: string;
  /** extent units the written reaction represents */
  per: number;
  vector: Deltas;
  /** registry ΔTA minus explicit-conservative ΔTA of tracked species minus untracked-ion TA (should be 0) */
  a0Residual: number;
  untrackedTA: number;
  /** ΔTA/ΔDIC, NaN when ΔDIC = 0 */
  ratio: number;
  /** committed uptake per unit extent (+ = into the water) */
  uptake: number;
  synthesisRows: string[];
  params: { label: string; value: number; unit: string }[];
  textbook: { label: string; reaction: string; source: string }[];
  references: string[];
  notes: string[];
}

function rowsBySynthesis(): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const [key, row] of Object.entries(SYNTHESIS_ROWS)) {
    if (row.params && Object.keys(row.params).length > 0) continue; // parameterised rows are shown in the A1 table
    const list = map.get(row.processId) ?? [];
    list.push(key);
    map.set(row.processId, list);
  }
  return map;
}

function safePretty(eq: Equation | string): string {
  try {
    return prettyEquation(eq);
  } catch {
    return typeof eq === 'string' ? eq : '—';
  }
}

export function processRows(beta: number): ProcessRow[] {
  const bySyn = rowsBySynthesis();
  return PROCESSES.map((def: ProcessDef) => {
    const vector = def.vector();
    const eq = def.equation();
    const untracked = untrackedIonTA(eq);
    const defaults = def.params.map((p) => ({ label: p.label, value: p.default, unit: p.unit }));
    return {
      id: def.id,
      name: def.name,
      category: CATEGORY_LABELS[def.category] ?? def.category,
      extentUnit: def.extentUnit,
      reaction: safePretty(eq),
      per: eq.per,
      vector,
      a0Residual: vector.alkalinity - explicitConservativeTA(vector) - untracked,
      untrackedTA: untracked,
      ratio: vector.dic !== 0 ? vector.alkalinity / vector.dic : Number.NaN,
      uptake: committedUptake(beta, vector.alkalinity, vector.dic),
      synthesisRows: bySyn.get(def.id) ?? [],
      params: defaults,
      textbook: def.textbook.map((t) => ({ label: t.label, reaction: safePretty(t.reaction), source: t.source })),
      references: def.references,
      notes: def.notes,
    };
  });
}

/** Multiply every component of a vector by f. */
export function scaleDeltas(d: Deltas, f: number): Deltas {
  const out = { ...d };
  for (const k of CONCENTRATION_FIELDS) out[k] = d[k] * f;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Synthesis A1 rows on the basis printed in the synthesis
// ---------------------------------------------------------------------------------------------------------------

type Normalize = { kind: 'scale'; factor: number } | { kind: 'per'; field: ConcentrationField };

/** Basis of each synthesis A1 row (the "Basis" column of docs/SCIENCE_SYNTHESIS.md §A1). */
export const A1_BASIS: Readonly<Record<string, { basis: string; normalize: Normalize }>> = {
  P1: { basis: 'mol CaCO₃', normalize: { kind: 'scale', factor: 1 } },
  P2: { basis: 'mol CaCO₃', normalize: { kind: 'scale', factor: 1 } },
  P3: { basis: '106 mol C', normalize: { kind: 'scale', factor: 106 } },
  P4: { basis: '106 mol C', normalize: { kind: 'scale', factor: 106 } },
  P5: { basis: '106 mol C', normalize: { kind: 'scale', factor: 106 } },
  P6: { basis: '106 mol C', normalize: { kind: 'scale', factor: 106 } },
  P7: { basis: 'mol C', normalize: { kind: 'scale', factor: 1 } },
  P8: { basis: 'mol N', normalize: { kind: 'scale', factor: 1 } },
  P9: { basis: 'mol N', normalize: { kind: 'scale', factor: 1 } },
  P10: { basis: 'mol NO₃⁻ reduced', normalize: { kind: 'per', field: 'nitrate' } },
  P10b: { basis: '106 mol C', normalize: { kind: 'scale', factor: 106 } },
  P12: { basis: 'mol NO₃⁻ reduced', normalize: { kind: 'per', field: 'nitrate' } },
  P13: { basis: 'mol SO₄²⁻ reduced', normalize: { kind: 'per', field: 'sulfateExcess' } },
  P14: { basis: 'mol S', normalize: { kind: 'scale', factor: 1 } },
  P15: { basis: 'mol S buried', normalize: { kind: 'per', field: 'sulfateExcess' } },
  P16: { basis: 'mol S buried', normalize: { kind: 'per', field: 'sulfateExcess' } },
  P17: { basis: 'mol N', normalize: { kind: 'scale', factor: 1 } },
  P18: { basis: 'mol urea', normalize: { kind: 'scale', factor: 1 } },
  P19: { basis: 'mol CO₂', normalize: { kind: 'scale', factor: 1 } },
  P20: { basis: 'mol OH⁻', normalize: { kind: 'scale', factor: 1 } },
  P21: { basis: 'mol C removed', normalize: { kind: 'scale', factor: 1 } },
  P22: { basis: 'mol CaCO₃', normalize: { kind: 'scale', factor: 1 } },
};

export interface A1Row {
  key: string;
  processId: string;
  processName: string;
  params?: Partial<ParamValues>;
  basis: string;
  factor: number;
  vector: Deltas;
  uptake: number;
  note?: string;
}

/** Synthesis A1 rows recomputed from the registry on the synthesis basis. */
export function a1Rows(beta: number): A1Row[] {
  const keys = Object.keys(SYNTHESIS_ROWS).sort((a, b) => {
    const na = parseFloat(a.slice(1));
    const nb = parseFloat(b.slice(1));
    return na !== nb ? na - nb : a.localeCompare(b);
  });
  const out: A1Row[] = [];
  for (const key of keys) {
    const row = SYNTHESIS_ROWS[key];
    let def: ProcessDef;
    try {
      def = getProcess(row.processId);
    } catch {
      continue;
    }
    const unit = def.vector(row.params);
    const spec = A1_BASIS[key] ?? { basis: def.extentUnit, normalize: { kind: 'scale', factor: 1 } as Normalize };
    const factor = spec.normalize.kind === 'scale' ? spec.normalize.factor : 1 / Math.abs(unit[spec.normalize.field]);
    const vector = scaleDeltas(unit, Number.isFinite(factor) ? factor : Number.NaN);
    out.push({
      key,
      processId: def.id,
      processName: def.name,
      params: row.params,
      basis: spec.basis,
      factor,
      vector,
      uptake: committedUptake(beta, vector.alkalinity, vector.dic),
      note: row.note,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Break-even offsets for calcification (synthesis F2 box, item 3)
// ---------------------------------------------------------------------------------------------------------------

const CH2O: Partial<ParamValues> = { C: 1, N: 0, P: 0, zC: 0 };

export interface BreakEvenRow {
  id: string;
  label: string;
  /** what one unit is */
  unit: string;
  /** offset vector per unit relative to its counterfactual (ΔTA, ΔDIC) */
  dTA: number;
  dDIC: number;
  /** committed uptake per unit (+ = into the water) */
  uptakePerUnit: number;
  /** units needed per mol CaCO₃ to cancel ψ (NaN when the item cannot shift the vector) */
  breakEven: number;
  canShift: boolean;
  conditions: string;
  source: string;
}

function diff(a: Deltas, b: Deltas, perField?: ConcentrationField): { dTA: number; dDIC: number } {
  const f = perField ? 1 / Math.abs(a[perField]) : 1;
  return { dTA: (a.alkalinity - b.alkalinity) * f, dDIC: (a.dic - b.dic) * f };
}

/**
 * Units of each candidate offset needed per mol CaCO₃ precipitated so that the committed exchange is zero,
 * break-even = ψ / uptake-per-unit, with vectors taken from the registry (Redfield 106:16:1 unless stated).
 */
export function breakEvenRows(beta: number, psi: number): BreakEvenRow[] {
  const zero: Deltas = zeroDeltas();
  const prodCH2O = getProcess('photosynthesis_ammonium').vector(CH2O);
  const prodNO3 = getProcess('photosynthesis_nitrate').vector();
  const prodNH4 = getProcess('photosynthesis_ammonium').vector();
  const aerobicCH2O = getProcess('respiration_ammonium').vector(CH2O);
  const pyrite = getProcess('sulfate_reduction_pyrite').vector(CH2O);
  const denit = getProcess('denitrification').vector(CH2O);
  const ammonification = getProcess('ammonification').vector();
  const naoh = getProcess('naoh_addition').vector();
  const dissolution = getProcess('caco3_dissolution').vector();
  const rows: Omit<BreakEvenRow, 'uptakePerUnit' | 'breakEven'>[] = [
    {
      id: 'organic-neutral',
      label: 'Organic C fixed and kept out of the water (C only, TA-neutral)',
      unit: 'mol C',
      ...diff(prodCH2O, zero),
      canShift: true,
      conditions:
        'Must be additional production whose carbon is buried or exported beyond the horizon. Respired back into the same water, the offset returns to zero (PER p.7; HES p.1185). Fodrie’s criterion B_org ≥ ψ·B_inorg with ψ computed.',
      source: 'Registry: C-only production (synthesis A1 P7)',
    },
    {
      id: 'organic-no3',
      label: 'Organic C kept out of the water, nitrate-fuelled (Redfield)',
      unit: 'mol C',
      ...diff(prodNO3, zero),
      canShift: true,
      conditions: 'As above; nitrate uptake adds alkalinity (+17 TA per 106 C).',
      source: 'Registry: photosynthesis on nitrate (A1 P3)',
    },
    {
      id: 'organic-nh4',
      label: 'Organic C kept out of the water, ammonium-fuelled (Redfield)',
      unit: 'mol C',
      ...diff(prodNH4, zero),
      canShift: true,
      conditions: 'As above; ammonium uptake removes alkalinity (−15 TA per 106 C).',
      source: 'Registry: photosynthesis on ammonium (A1 P4)',
    },
    {
      id: 'pyrite',
      label: 'Pyrite burial instead of aerobic remineralisation of the same organic matter',
      unit: 'mol S buried',
      ...diff(pyrite, aerobicCH2O, 'sulfateExcess'),
      canShift: true,
      conditions: 'The reduced sulfur must stay buried; re-oxidation reverses it. Rates are MISSING in the corpus.',
      source: 'Registry: sulfate reduction with pyrite burial minus aerobic respiration (A1 P15 vs P7)',
    },
    {
      id: 'denitrification',
      label: 'Denitrification of nitrate from outside the boundary, instead of aerobic remineralisation',
      unit: 'mol NO₃⁻',
      ...diff(denit, aerobicCH2O, 'nitrate'),
      canShift: true,
      conditions:
        'Coupled nitrification–denitrification of ammonified N nets 0 TA (A1 P11). N loss can reduce production (HES; ext:ecosystem D5). Rates are MISSING.',
      source: 'Registry: denitrification minus aerobic respiration (A1 P10 vs P7)',
    },
    {
      id: 'excretion',
      label: 'Oyster NH₄⁺ excretion, if fully additional',
      unit: 'mol N',
      ...diff(ammonification, zero),
      canShift: true,
      conditions: 'Only if the counterfactual would not have released the same N as NH₄⁺; additionality is MISSING (claim F10).',
      source: 'Registry: ammonification / NH₄⁺ excretion (A1 P17)',
    },
    {
      id: 'alkalinity',
      label: 'External alkalinity (added hydroxide, river TA attributable to the project)',
      unit: 'mol OH⁻',
      ...diff(naoh, zero),
      canShift: true,
      conditions: 'Must be attributable to the project, not ambient mixing (A1 P24).',
      source: 'Registry: alkalinity addition (A1 P20)',
    },
    {
      id: 'dissolution',
      label: 'Shell dissolution',
      unit: 'mol CaCO₃ dissolved',
      ...diff(dissolution, zero),
      canShift: false,
      conditions:
        'Exactly the reverse of precipitation: it reduces net CaCO₃ one for one. New alkalinity only for shell formed outside the boundary (WAL p.896; ext:reef_carbon B7).',
      source: 'Registry: CaCO₃ dissolution (A1 P2)',
    },
  ];
  return rows.map((r) => {
    const uptakePerUnit = committedUptake(beta, r.dTA, r.dDIC);
    return { ...r, uptakePerUnit, breakEven: uptakePerUnit > 0 ? psi / uptakePerUnit : Number.NaN };
  });
}

/** Redfield C:N of the registry's Redfield organic-matter preset (C per N lost to denitrification). */
export function redfieldCtoN(): number {
  const r = ORGANIC_MATTER_PRESETS.find((p) => p.id === 'redfield');
  return r && r.values.N > 0 ? r.values.C / r.values.N : Number.NaN;
}
