/**
 * Stoichiometry of the process registry (src/processes/registry.ts):
 *   - every process equation (default and varied parameters) and every textbook reaction balances in every element,
 *     in charge, and in electrons (oxidation-number bookkeeping), with the expected number of electrons moved;
 *   - every vector equals the changes recomputed from its balanced equation through the independent species table
 *     (fields + explicit-conservative TA weights of Wolf-Gladrow et al. 2007);
 *   - the explicit conservative TA identity ΔTA = 2ΔCa + ΔNH₄ − ΔNO₃ − ΔPO₄ − 2ΔSO₄ (+ΔNa − ΔCl) holds;
 *   - literature values: +17/−15 per 106 C (Redfield production), +99.8 (Froelich denitrification), 16/15 (pyrite),
 *     8/9 (FeS), −2 (calcification, nitrification, sulfide oxidation, buried FeS₂/FeS re-oxidation), +2 per SO₄
 *     (sulfate reduction);
 *   - cycles close (organic-N chain, sulfate reduction + re-oxidation, burial + re-oxidation of the buried FeS₂/FeS,
 *     production + respiration);
 *   - organic matter carries its O count (Anderson 1995 C₁₀₆H₁₇₅O₄₂N₁₆P is written as such; review CHEM-10).
 */
import { describe, expect, it } from 'vitest';
import {
  CONCENTRATION_FIELDS,
  electronBalance,
  imbalance,
  ORGANIC_MATTER_PRESETS,
  parseFormula,
  parseReaction,
  prettyEquation,
  PROCESSES,
  getProcess,
  speciesInfo,
  SYNTHESIS_ROWS,
  zeroDeltas,
  type Deltas,
  type Equation,
  type ParamValues,
  type ProcessDef,
} from '../src/processes';

/** Concentration changes per `per` extent recomputed from the equation via the species table. */
function deltasFromEquation(eq: Equation): Deltas {
  const d = zeroDeltas();
  const add = (sign: number) => (t: Equation['reactants'][number]) => {
    const info = speciesInfo(t);
    if (info.field) d[info.field] += sign * t.coef;
    d.alkalinity += sign * t.coef * info.taWeight;
  };
  eq.products.forEach(add(1));
  eq.reactants.forEach(add(-1));
  for (const k of CONCENTRATION_FIELDS) d[k] /= eq.per;
  return d;
}

function expectBalanced(eq: Equation, label: string, tol = 1e-8): void {
  const im = imbalance(eq);
  const scale = Math.max(1, ...eq.reactants.map((t) => t.coef), ...eq.products.map((t) => t.coef));
  for (const [el, v] of Object.entries(im.elements)) {
    expect(Math.abs(v), `${label}: element ${el} imbalance ${v}`).toBeLessThan(tol * scale);
  }
  expect(Math.abs(im.charge), `${label}: charge imbalance ${im.charge}`).toBeLessThan(tol * scale);
  const e = electronBalance(eq);
  expect(Math.abs(e.total), `${label}: oxidation-number sum ${e.total}`).toBeLessThan(tol * scale);
}

function expectVectorMatches(def: ProcessDef, params: Partial<ParamValues> | undefined, eq: Equation, label: string) {
  const fromEq = deltasFromEquation(eq);
  const v = def.vector(params);
  for (const k of CONCENTRATION_FIELDS) {
    expect(fromEq[k], `${label}: ${k}`).toBeCloseTo(v[k], 9);
  }
}

/** Expected electrons moved per `per` extent of each process at the given parameters. */
function expectedElectrons(def: ProcessDef, p: ParamValues, per: number): number {
  const e = 4 - (p.zC ?? 0);
  const n = (p.N ?? 0) / (p.C ?? 1);
  switch (def.id) {
    case 'photosynthesis_nitrate':
    case 'respiration_nitrate':
      return per * (e + 8 * n); // C reduced/oxidised + N between +5 and −3
    case 'photosynthesis_ammonium':
    case 'respiration_ammonium':
    case 'dnra':
    case 'sulfate_reduction':
    case 'sulfate_reduction_pyrite':
    case 'sulfate_reduction_fes':
      return per * e;
    case 'denitrification':
      // organic N (−3 → 0) and nitrate N (+5 → 0) net out within nitrogen, so the per-element bookkeeping shows
      // only the carbon oxidation; the 3·N·fN2 extra electrons are verified by the H balance and the N balance
      return per * e;
    case 'bivalve_respiration':
      return per * (4 / p.RQ);
    case 'nitrification':
    case 'sulfide_oxidation':
      return per * 8;
    case 'buried_sulfide_reoxidation':
      // per mol S: pyrite 15 e⁻ per FeS₂ (Fe +2 → +3, 2 S −1 → +6) = 7.5; FeS 9 (Fe +2 → +3, S −2 → +6)
      return per * (7.5 * p.fFeS2 + 9 * (1 - p.fFeS2));
    default:
      return 0;
  }
}

function paramSets(def: ProcessDef): Partial<ParamValues>[] {
  const sets: Partial<ParamValues>[] = [undefined as unknown as Partial<ParamValues>];
  const keys = def.params.map((p) => p.key);
  if (keys.includes('C')) {
    for (const preset of ORGANIC_MATTER_PRESETS) sets.push({ ...preset.values });
    sets.push({ C: 7.3, N: 1.1, P: 0.07, zC: -0.8 });
    sets.push({ C: 106, N: 16, P: 1, zC: 0.6 });
    // an explicit O count (water moved out of the written formula), also with z_C = 0
    sets.push({ C: 106, N: 16, P: 1, zC: 0, O: 80 });
    sets.push({ C: 550, N: 30, P: 1, zC: -0.3, O: 400 });
  }
  if (keys.includes('fFeS2')) sets.push({ fFeS2: 0 }, { fFeS2: 0.37 });
  if (keys.includes('fN2')) sets.push({ fN2: 1 }, { fN2: 0.37, C: 550, N: 30, P: 1 });
  if (keys.includes('RQ')) sets.push({ RQ: 1 }, { RQ: 0.7, ON: 8 }, { RQ: 1.3, ON: 120 });
  if (keys.includes('base')) sets.push({ base: 2, acidReturned: 1 }, { base: 4.28 / 1.66, acidReturned: 0.3 });
  return sets;
}

function fullParams(def: ProcessDef, p?: Partial<ParamValues>): ParamValues {
  const out: ParamValues = {};
  for (const d of def.params) out[d.key] = p?.[d.key] ?? d.default;
  return out;
}

describe('formula markup', () => {
  it('parses formulas, groups, charges and phases', () => {
    const om = parseFormula('(CH2O)106(NH3)16(H3PO4)');
    expect(om.elements).toEqual({ C: 106, H: 263, O: 110, N: 16, P: 1 });
    expect(parseFormula('Ca^2+').charge).toBe(2);
    expect(parseFormula('PO4^3-').charge).toBe(-3);
    expect(parseFormula('HCO3-')).toMatchObject({ elements: { H: 1, C: 1, O: 3 }, charge: -1 });
    expect(parseFormula('CaCO3(s)').phase).toBe('s');
    expect(parseFormula('Ca(OH)2(s)').elements).toEqual({ Ca: 1, O: 2, H: 2 });
    expect(parseFormula('CO(NH2)2').elements).toEqual({ C: 1, O: 1, N: 2, H: 4 });
    expect(parseFormula('CH2.5ON0.15').elements).toEqual({ C: 1, H: 2.5, O: 1, N: 0.15 });
    expect(() => parseFormula('Ca(OH')).toThrow();
  });

  it('pretty-prints with subscripts and superscripts', () => {
    expect(prettyEquation('Ca^2+ + 2 HCO3- -> CaCO3(s) + CO2 + H2O')).toBe('Ca²⁺ + 2 HCO₃⁻ → CaCO₃(s) + CO₂ + H₂O');
  });

  it('detects an unbalanced reaction', () => {
    const im = imbalance(parseReaction('CH2O + O2 -> CO2'));
    expect(im.elements.H).toBe(-2);
  });
});

describe('every process: balanced equation and matching vector', () => {
  for (const def of PROCESSES) {
    it(`${def.id}`, () => {
      // the canonical reaction string is the default-parameter equation
      expectBalanced(parseReactionWithOrganic(def.reaction, def.equation()), `${def.id} (reaction string)`);
      for (const params of paramSets(def)) {
        const label = `${def.id} ${JSON.stringify(params ?? 'defaults')}`;
        const eq = def.equation(params);
        expectBalanced(eq, label);
        expectVectorMatches(def, params, eq, label);
        const e = electronBalance(eq);
        expect(e.transferred, `${label}: electrons`).toBeCloseTo(expectedElectrons(def, fullParams(def, params), eq.per), 7);
      }
    });
  }
});

/** Parse a reaction string, marking as organic the species that are organic in the structured equation. */
function parseReactionWithOrganic(text: string, structured: Equation): Equation {
  const organic = new Set([...structured.reactants, ...structured.products].filter((t) => t.organic).map((t) => t.formula));
  const eq = parseReaction(text);
  const mark = (t: Equation['reactants'][number]) => (organic.has(t.formula) ? { ...t, organic: true } : t);
  return { reactants: eq.reactants.map(mark), products: eq.products.map(mark), per: structured.per };
}

describe('textbook reactions', () => {
  for (const def of PROCESSES) {
    for (const tb of def.textbook) {
      it(`${def.id}: ${tb.label}`, () => {
        const raw = parseReaction(tb.reaction);
        const organic = new Set(tb.organic ?? []);
        const mark = (t: Equation['reactants'][number]) => (organic.has(t.formula) ? { ...t, organic: true } : t);
        const eq: Equation = { reactants: raw.reactants.map(mark), products: raw.products.map(mark), per: tb.per };
        expectBalanced(eq, tb.reaction, 1e-12);
        expectVectorMatches(def, tb.params, eq, tb.reaction);
      });
    }
  }
});

describe('explicit conservative alkalinity (Wolf-Gladrow et al. 2007)', () => {
  // ΔTA − (2ΔCa + ΔNH4 − ΔNO3 − ΔPO4 − 2ΔSO4) = Δ(Na − Cl) of added base/acid, 0 otherwise
  const naMinusCl: Record<string, (p: ParamValues) => number> = {
    naoh_addition: () => 1,
    acid_addition: () => -1,
    base_assisted_precipitation: (p) => p.base - p.acidReturned * p.base,
  };
  for (const def of PROCESSES) {
    it(def.id, () => {
      for (const params of paramSets(def)) {
        const v = def.vector(params);
        const ec = 2 * v.calciumExcess + v.ammonium - v.nitrate - v.phosphate - 2 * v.sulfateExcess;
        const expected = naMinusCl[def.id]?.(fullParams(def, params)) ?? 0;
        expect(v.alkalinity - ec).toBeCloseTo(expected, 12);
      }
    });
  }
});

describe('literature values', () => {
  const v = (id: string, p?: Partial<ParamValues>) => getProcess(id).vector(p);
  const ch2o = { C: 1, N: 0, P: 0, zC: 0 };

  it('calcification and dissolution', () => {
    expect(v('caco3_precipitation')).toMatchObject({ alkalinity: -2, dic: -1, calciumExcess: -1 });
    expect(v('caco3_dissolution')).toMatchObject({ alkalinity: 2, dic: 1, calciumExcess: 1 });
  });

  it('Redfield production and respiration (Wolf-Gladrow et al. 2007; synthesis A0 corrections)', () => {
    expect(v('photosynthesis_nitrate').alkalinity * 106).toBeCloseTo(17, 12);
    expect(v('photosynthesis_nitrate').oxygen * 106).toBeCloseTo(138, 12);
    expect(v('photosynthesis_ammonium').alkalinity * 106).toBeCloseTo(-15, 12);
    expect(v('photosynthesis_ammonium').oxygen * 106).toBeCloseTo(106, 12);
    expect(v('respiration_ammonium').alkalinity * 106).toBeCloseTo(15, 12);
    expect(v('respiration_nitrate').alkalinity * 106).toBeCloseTo(-17, 12);
    // Anderson (1995) composition: 150 O2 per P for complete oxidation with nitrification
    const anderson = ORGANIC_MATTER_PRESETS.find((p) => p.id === 'anderson1995')!.values;
    expect(-v('respiration_nitrate', anderson).oxygen * 106).toBeCloseTo(150, 10);
    // macroalgae (Atkinson & Smith 1983 550:30:1)
    expect(v('photosynthesis_nitrate', { C: 550, N: 30, P: 1 }).alkalinity * 550).toBeCloseTo(31, 12);
  });

  it('denitrification of Redfield matter (Froelich et al. 1979)', () => {
    const d = v('denitrification');
    expect(d.alkalinity * 106).toBeCloseTo(99.8, 10);
    expect(-d.nitrate * 106).toBeCloseTo(84.8, 10);
    const d2 = v('denitrification', { fN2: 1 });
    expect(d2.alkalinity * 106).toBeCloseTo(93.4, 10);
    expect(-d2.nitrate * 106).toBeCloseTo(94.4, 10);
    // CH2O donor: +1 TA and 1.25 DIC per nitrate
    const d3 = v('denitrification', ch2o);
    expect(d3.alkalinity / -d3.nitrate).toBeCloseTo(1, 12);
    expect(d3.dic / -d3.nitrate).toBeCloseTo(1.25, 12);
  });

  it('sulfur pathways', () => {
    const sr = v('sulfate_reduction', ch2o);
    expect(sr.alkalinity / -sr.sulfateExcess).toBeCloseTo(2, 12);
    expect(sr.sulfide).toBeCloseTo(0.5, 12);
    expect(v('sulfate_reduction').alkalinity * 106).toBeCloseTo(121, 10);
    expect(v('sulfate_reduction_pyrite', ch2o).alkalinity).toBeCloseTo(16 / 15, 12);
    expect(v('sulfate_reduction_fes', ch2o).alkalinity).toBeCloseTo(8 / 9, 12);
    expect(v('sulfate_reduction_pyrite', ch2o).sulfide).toBe(0);
    expect(v('sulfide_oxidation')).toMatchObject({ alkalinity: -2, sulfide: -1, sulfateExcess: 1, oxygen: -2 });
  });

  it('nitrogen and urea', () => {
    expect(v('nitrification')).toMatchObject({ alkalinity: -2, ammonium: -1, nitrate: 1, oxygen: -2 });
    expect(v('urea_hydrolysis')).toMatchObject({ alkalinity: 2, dic: 1, ammonium: 2 });
    const dnra = v('dnra', ch2o);
    expect(dnra.alkalinity / -dnra.nitrate).toBeCloseTo(2, 12);
  });

  it('bivalve respiration follows RQ and O:N', () => {
    const b = v('bivalve_respiration', { RQ: 0.8, ON: 16 });
    expect(b.oxygen).toBeCloseTo(-1 / 0.8, 12);
    expect(b.ammonium).toBeCloseTo(2 / 0.8 / 16, 12);
    expect(b.alkalinity).toBeCloseTo(b.ammonium, 12);
    // atomic O:N recovered from the vector
    expect((-2 * b.oxygen) / b.ammonium).toBeCloseTo(16, 10);
  });

  it('interventions', () => {
    expect(v('naoh_addition')).toMatchObject({ alkalinity: 1, dic: 0 });
    expect(v('caoh2_addition')).toMatchObject({ alkalinity: 2, calciumExcess: 1 });
    expect(v('acid_addition')).toMatchObject({ alkalinity: -1 });
    expect(v('dic_removal')).toMatchObject({ alkalinity: 0, dic: -1 });
    expect(v('airsea_co2')).toMatchObject({ alkalinity: 0, dic: 1 });
    expect(v('base_assisted_precipitation')).toMatchObject({ alkalinity: 0, dic: -1, calciumExcess: -1 });
    // with the acid stream returned the whole system is ordinary calcification (synthesis A1 P22)
    expect(v('base_assisted_precipitation', { acidReturned: 1 })).toEqual(v('caco3_precipitation'));
  });
});

describe('task-specified Fe–S burial reactions: elements, charge and electrons', () => {
  it('15 CH2O + 8 SO4 + 2 Fe2O3 + CO2 → 4 FeS2 + 16 HCO3 + 7 H2O moves 60 e⁻ (+16/15 TA per C)', () => {
    const eq = parseReaction('15 CH2O + 8 SO4^2- + 2 Fe2O3(s) + CO2 -> 4 FeS2(s) + 16 HCO3- + 7 H2O');
    eq.reactants[0].organic = true;
    expectBalanced(eq, 'pyrite', 1e-14);
    const e = electronBalance(eq);
    expect(e.transferred).toBeCloseTo(60, 12); // 15 C × 4 e⁻ = 8 S × 7 e⁻ + 4 Fe × 1 e⁻
    expect(e.byElement.C).toBeCloseTo(60, 12);
    expect(e.byElement.S).toBeCloseTo(-56, 12);
    expect(e.byElement.Fe).toBeCloseTo(-4, 12);
    const d = deltasFromEquation({ ...eq, per: 15 });
    expect(d.alkalinity).toBeCloseTo(16 / 15, 14);
    expect(d.dic).toBeCloseTo(1, 14);
  });
  it('9 CH2O + 4 SO4 + 2 Fe2O3 → 4 FeS + 8 HCO3 + CO2 + 5 H2O moves 36 e⁻ (+8/9 TA per C)', () => {
    const eq = parseReaction('9 CH2O + 4 SO4^2- + 2 Fe2O3(s) -> 4 FeS(s) + 8 HCO3- + CO2 + 5 H2O');
    eq.reactants[0].organic = true;
    expectBalanced(eq, 'FeS', 1e-14);
    const e = electronBalance(eq);
    expect(e.transferred).toBeCloseTo(36, 12); // 9 C × 4 = 4 S × 8 + 4 Fe × 1
    expect(e.byElement.S).toBeCloseTo(-32, 12);
    expect(e.byElement.Fe).toBeCloseTo(-4, 12);
    const d = deltasFromEquation({ ...eq, per: 9 });
    expect(d.alkalinity).toBeCloseTo(8 / 9, 14);
  });
});

describe('synthesis A1 table (docs/SCIENCE_SYNTHESIS.md) reproduced through SYNTHESIS_ROWS', () => {
  // [row, basis field (extent unit of the synthesis row), ΔTA, ΔDIC per that basis]
  type Basis = 'extent' | 'perNitrate' | 'perSulfate' | 'perNH4' | 'per106';
  const rows: [string, Basis, number, number][] = [
    ['P1', 'extent', -2, -1],
    ['P2', 'extent', 2, 1],
    ['P3', 'per106', 17, -106],
    ['P4', 'per106', -15, -106],
    ['P5', 'per106', 15, 106],
    ['P6', 'per106', -17, 106],
    ['P7', 'extent', 0, -1],
    ['P8', 'extent', 1, 0],
    ['P9', 'extent', -2, 0],
    ['P10', 'perNitrate', 1, 1.25],
    ['P10b', 'per106', 99.8, 106],
    ['P12', 'perNitrate', 2, 2],
    ['P13', 'perSulfate', 2, 2],
    ['P14', 'extent', -2, 0],
    ['P15', 'perSulfate', 2, 1.875],
    ['P16', 'perSulfate', 2, 2.25],
    ['P17', 'extent', 1, 0],
    ['P18', 'extent', 2, 1],
    ['P19', 'extent', 0, 1],
    ['P20', 'extent', 1, 0],
    ['P21', 'extent', 0, -1],
  ];
  for (const [row, basis, ta, dic] of rows) {
    it(row, () => {
      const map = SYNTHESIS_ROWS[row];
      const v = getProcess(map.processId).vector(map.params);
      const scale =
        basis === 'extent' ? 1 : basis === 'per106' ? 106 : basis === 'perNitrate' ? 1 / -v.nitrate : 1 / -v.sulfateExcess;
      expect(v.alkalinity * scale).toBeCloseTo(ta, 10);
      expect(v.dic * scale).toBeCloseTo(dic, 10);
    });
  }
});

describe('cycles close', () => {
  const add = (...parts: [Deltas, number][]) => {
    const out = zeroDeltas();
    for (const [d, x] of parts) for (const k of CONCENTRATION_FIELDS) out[k] += d[k] * x;
    return out;
  };
  const ch2o = { C: 1, N: 0, P: 0, zC: 0 };

  it('organic N → NH4 → NO3 → N2 nets 0 TA per N (synthesis A3 rule 1, test E17)', () => {
    const rem = getProcess('respiration_ammonium').vector(); // per C, releases 16/106 NH4 and 1/106 PO4
    const nit = getProcess('nitrification').vector();
    const den = getProcess('denitrification').vector(ch2o); // CH2O donor, 0.8 NO3 per C
    const n = 16 / 106;
    const sum = add([rem, 1], [nit, n], [den, n / 0.8]);
    expect(sum.ammonium).toBeCloseTo(0, 12);
    expect(sum.nitrate).toBeCloseTo(0, 12);
    // only the phosphate released remains (−1 TA per P)
    expect(sum.alkalinity).toBeCloseTo(-1 / 106, 12);
  });

  it('sulfate reduction + sulfide re-oxidation = aerobic respiration', () => {
    for (const p of [undefined, ch2o, { C: 550, N: 30, P: 1, zC: -0.3 }]) {
      const sr = getProcess('sulfate_reduction').vector(p);
      const ox = getProcess('sulfide_oxidation').vector();
      const sum = add([sr, 1], [ox, sr.sulfide]);
      const aer = getProcess('respiration_ammonium').vector(p);
      for (const k of CONCENTRATION_FIELDS) expect(sum[k]).toBeCloseTo(aer[k], 12);
    }
  });

  it('burial as FeS₂ or FeS + re-oxidation of the buried S = aerobic respiration (review CHEM-1)', () => {
    // the TA gain of burial is reversed; the respired DIC stays; O₂ use equals that of aerobic respiration
    const cases: [string, number][] = [
      ['sulfate_reduction_pyrite', 1],
      ['sulfate_reduction_fes', 0],
    ];
    for (const [burial, fFeS2] of cases) {
      for (const p of [undefined, ch2o, { C: 550, N: 30, P: 1, zC: -0.3 }, ORGANIC_MATTER_PRESETS.find((o) => o.id === 'anderson1995')!.values]) {
        const sr = getProcess(burial).vector(p);
        const buriedS = -sr.sulfateExcess; // per mol C
        const reox = getProcess('buried_sulfide_reoxidation').vector({ fFeS2 });
        const sum = add([sr, 1], [reox, buriedS]);
        const aer = getProcess('respiration_ammonium').vector(p);
        for (const k of CONCENTRATION_FIELDS) expect(sum[k], `${burial} ${JSON.stringify(p)} ${k}`).toBeCloseTo(aer[k], 12);
      }
    }
  });

  it('re-oxidation of buried S: −2 TA, +1 SO₄, 0 DIC per S; 1.875 (FeS₂) or 2.25 (FeS) O₂ per S', () => {
    const fes2 = getProcess('buried_sulfide_reoxidation').vector();
    expect(fes2).toMatchObject({ alkalinity: -2, sulfateExcess: 1, dic: 0, sulfide: 0 });
    expect(fes2.oxygen).toBeCloseTo(-1.875, 14);
    expect(getProcess('buried_sulfide_reoxidation').vector({ fFeS2: 0 }).oxygen).toBeCloseTo(-2.25, 14);
    expect(prettyEquation(getProcess('buried_sulfide_reoxidation').equation())).toBe('FeS₂(s) + 3.75 O₂ + 3.5 H₂O → Fe(OH)₃(s) + 2 SO₄²⁻ + 4 H⁺');
    expect(prettyEquation(getProcess('buried_sulfide_reoxidation').equation({ fFeS2: 0 }))).toBe('FeS(s) + 2.25 O₂ + 2.5 H₂O → Fe(OH)₃(s) + SO₄²⁻ + 2 H⁺');
    expect(getProcess('buried_sulfide_reoxidation').carbonPool).toBe('none');
  });

  it('production followed by respiration of the same matter is neutral', () => {
    const pairs: [string, string][] = [
      ['photosynthesis_nitrate', 'respiration_nitrate'],
      ['photosynthesis_ammonium', 'respiration_ammonium'],
      ['caco3_precipitation', 'caco3_dissolution'],
    ];
    for (const [a, b] of pairs) {
      const sum = add([getProcess(a).vector(), 1], [getProcess(b).vector(), 1]);
      for (const k of CONCENTRATION_FIELDS) expect(sum[k]).toBeCloseTo(0, 14);
    }
  });
});

describe('organic matter carries its O count (review CHEM-10)', () => {
  const anderson = ORGANIC_MATTER_PRESETS.find((p) => p.id === 'anderson1995')!.values;

  it('the Anderson (1995) preset is written C₁₀₆H₁₇₅O₄₂N₁₆P with 78 H₂O, balances and keeps its vector', () => {
    const def = getProcess('respiration_nitrate');
    const eq = def.equation(anderson);
    expect(prettyEquation(eq)).toBe('C₁₀₆H₁₇₅O₄₂N₁₆P + 150 O₂ → 106 CO₂ + 16 HNO₃ + H₃PO₄ + 78 H₂O');
    expectBalanced(eq, 'Anderson respiration');
    expectVectorMatches(def, anderson, eq, 'Anderson respiration');
    // O moves only water in or out of the formula: the vector is that of the same z_C without an O count
    const noO = { C: anderson.C, N: anderson.N, P: anderson.P, zC: anderson.zC };
    const v = def.vector(anderson);
    const v0 = def.vector(noO);
    for (const k of CONCENTRATION_FIELDS) expect(v[k]).toBe(v0[k]);
    expect(-v.oxygen * 106).toBeCloseTo(150, 10);
    expect(v.alkalinity * 106).toBeCloseTo(-17, 10);
    // without the O count the same oxidation state is the carbohydrate-based formula plus 68 H2O
    expect(prettyEquation(def.equation(noO))).toBe('C₁₀₆H₃₁₁O₁₁₀N₁₆P + 150 O₂ → 106 CO₂ + 16 HNO₃ + H₃PO₄ + 146 H₂O');
  });

  it('O is optional: not filled in by default, so the carbohydrate-based form stays the default', () => {
    expect(getProcess('respiration_ammonium').equation().reactants[0].formula).toBe('(CH2O)106(NH3)16(H3PO4)');
    expect(getProcess('respiration_ammonium').equation({ C: 1, N: 0, P: 0, zC: 0 }).reactants[0].formula).toBe('CH2O');
    // an explicit O equal to C + 4P is the same formula
    expect(getProcess('respiration_ammonium').equation({ O: 110 }).reactants[0].formula).toBe('(CH2O)106(NH3)16(H3PO4)');
    // an O count that would need negative hydrogen is rejected
    expect(() => getProcess('respiration_ammonium').equation({ C: 106, N: 0, P: 0, zC: 1, O: 10 })).toThrow(/negative hydrogen/);
  });
});

describe('carbon pools', () => {
  it('processes that change DIC name the pool that exchanges carbon with the water', () => {
    for (const def of PROCESSES) {
      for (const params of paramSets(def)) {
        const dic = def.vector(params).dic;
        if (def.carbonPool === 'none') expect(dic, def.id).toBe(0);
        else expect(dic, def.id).not.toBe(0);
      }
    }
  });

  it('parameters outside their limits are rejected', () => {
    expect(() => getProcess('denitrification').vector({ fN2: 1.5 })).toThrow();
    expect(() => getProcess('bivalve_respiration').vector({ RQ: 0 })).toThrow();
    expect(() => getProcess('caco3_precipitation').vector({ nonsense: 1 })).toThrow();
  });
});
