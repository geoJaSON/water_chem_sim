/**
 * Analyses on the process-lab water (pure TS, no DOM):
 *
 *  1. Calcification teaching sequence (synthesis A3 rule 4, E12, F2, F3): closed-system precipitation (pCO₂ rises,
 *     nothing is released yet), then re-equilibration to the initial pCO₂ (ψ·G released). Three numbers side by side:
 *     the closed-system rise of [CO₂*] per mol CaCO₃ (Zeebe 2012 p.146: "≈0.03"), ψ (Frankignoulle et al. 1994) and 1
 *     (the literal reading of Ca²⁺ + 2HCO₃⁻ → CaCO₃ + CO₂ + H₂O).
 *  2. Combination builder (the team's "Minor Point", synthesis F2): amounts of offsetting processes per mol CaCO₃,
 *     the net vector against the pCO₂-neutral slope, the committed exchange (linear F_out = Σ nᵢ(ΔDICᵢ − β·ΔTAᵢ) with
 *     β at the air-equilibrated state, and an exact finite re-solve), and exact break-even amounts found with the
 *     engine.
 *  3. Electrochemical (base-assisted) precipitation with the acid-fate switch vs oyster calcification (synthesis F3,
 *     D6), whole-system vectors from the registry.
 *
 * All vectors come from the process registry; all chemistry from the engine (through src/processes).
 */
import { dicAtPCO2, isocapnicSlope, solve, type EngineOptions } from '../../../../engine';
import {
  addDeltas,
  applyProcess,
  CONCENTRATION_FIELDS,
  engineConditions,
  engineNutrients,
  equilibriumDIC,
  fastChemistry,
  getProcess,
  potentialUptake,
  stateProblems,
  zeroDeltas,
  type Deltas,
  type ParamValues,
  type WaterState,
} from '../../../../processes';
import { equilibriumInfo, stepChemistry, type EquilibriumInfo, type LabContext, type StepChem } from './lab';
import { findRoot } from './util';

// ---------------------------------------------------------------------------------------------------------------
// 1. Calcification teaching sequence
// ---------------------------------------------------------------------------------------------------------------

export type SequenceBasis = 'equilibrated' | 'asis';

export interface CalcificationSequence {
  basis: SequenceBasis;
  /** CaCO₃ precipitated, µmol/kg */
  amount: number;
  /** A: start; B: after closed-system precipitation; C: after returning to the initial pCO₂ */
  A: WaterState;
  B: WaterState;
  C: WaterState;
  chemA: StepChem;
  chemB: StepChem;
  chemC: StepChem;
  /** pCO₂ held in step 2 (that of A), µatm */
  pCO2Held: number;
  /** [CO₂*]_B − [CO₂*]_A, µmol/kg */
  closedDeltaCO2: number;
  /** closedDeltaCO2 / amount */
  closedDeltaCO2PerMol: number;
  /** d[CO₂*]/dξ at A along the calcification vector (instantaneous), mol/mol */
  closedDeltaCO2Instant: number;
  /** DIC released to the air in step 2, µmol/kg (positive = to the air) */
  released: number;
  /** released / amount (finite-step ψ) */
  psiFinite: number;
  /** ψ = 2β − 1 at A (instantaneous) */
  psiInstant: number;
  betaA: number;
}

function co2Along(A: WaterState, v: Deltas, xi: number, options: EngineOptions): number {
  return fastChemistry(addDeltas(A, v, xi), options).CO2;
}

/** d[CO₂*]/dξ along the vector v at A, by central differences (h = 0.01 µmol/kg; the solver is converged to 1e-12 in pH). */
export function closedSystemCO2Slope(A: WaterState, v: Deltas, options: EngineOptions, h = 0.01): number {
  return (co2Along(A, v, h, options) - co2Along(A, v, -h, options)) / (2 * h);
}

export function calcificationSequence(water: WaterState, amount: number, basis: SequenceBasis, ctx: LabContext): CalcificationSequence {
  if (!(amount > 0)) throw new Error('The amount of CaCO₃ must be greater than 0 µmol/kg.');
  const { options } = ctx;
  const A: WaterState = basis === 'equilibrated' ? { ...water, dic: equilibriumDIC(water, ctx.atmosphere, options) } : { ...water };
  const chemA = stepChemistry(A, options);
  if (!chemA) throw new Error('The engine could not solve the starting water.');
  const B = applyProcess(A, 'caco3_precipitation', amount, options);
  const chemB = stepChemistry(B, options);
  if (!chemB) throw new Error('The engine could not solve the water after precipitation.');
  const pCO2Held = chemA.pCO2;
  const dicC = dicAtPCO2(B.alkalinity, pCO2Held, engineConditions(B), engineNutrients(B, options), options);
  const C: WaterState = { ...B, dic: dicC };
  const chemC = stepChemistry(C, options);
  if (!chemC) throw new Error('The engine could not solve the re-equilibrated water.');
  const v = getProcess('caco3_precipitation').vector();
  const betaA = isocapnicSlope(A.alkalinity, A.dic, engineConditions(A), engineNutrients(A, options), options);
  const released = B.dic - C.dic;
  return {
    basis,
    amount,
    A,
    B,
    C,
    chemA,
    chemB,
    chemC,
    pCO2Held,
    closedDeltaCO2: chemB.CO2 - chemA.CO2,
    closedDeltaCO2PerMol: (chemB.CO2 - chemA.CO2) / amount,
    closedDeltaCO2Instant: closedSystemCO2Slope(A, v, options),
    released,
    psiFinite: released / amount,
    psiInstant: 2 * betaA - 1,
    betaA,
  };
}

/**
 * Zeebe (2012) p.146 reference state (synthesis E12): DIC 2000 µmol/kg, pH 8.2 on the total scale, 15 °C, S 35.
 * Returns the TA the engine gives for it and the closed-system d[CO₂*]/dξ and ψ there, with the constants in use.
 */
export function zeebeReference(options: EngineOptions): { alkalinity: number; closedDeltaCO2Instant: number; psi: number } {
  const s = solve(
    { temperature: 15, salinity: 35, pressure: 0, par1: { type: 'dic', value: 2000 }, par2: { type: 'pH', value: 8.2 } },
    { ...options, pHScale: 'total' },
  ).input;
  const A: WaterState = {
    temperature: 15,
    salinity: 35,
    pressure: 0,
    alkalinity: s.alkalinity,
    dic: s.dic,
    nitrate: 0,
    ammonium: 0,
    phosphate: 0,
    silicate: 0,
    sulfide: 0,
    oxygen: 0,
    calciumExcess: 0,
    sulfateExcess: 0,
  };
  const v = getProcess('caco3_precipitation').vector();
  const beta = isocapnicSlope(A.alkalinity, A.dic, engineConditions(A), engineNutrients(A, options), options);
  return { alkalinity: s.alkalinity, closedDeltaCO2Instant: closedSystemCO2Slope(A, v, options), psi: 2 * beta - 1 };
}

// ---------------------------------------------------------------------------------------------------------------
// 2. Combination builder ("Minor Point")
// ---------------------------------------------------------------------------------------------------------------

export type CandidateId =
  | 'org_ch2o'
  | 'org_no3'
  | 'org_nh4'
  | 'pyrite'
  | 'denit'
  | 'nh4_excretion'
  | 'oh'
  | 'dissolution'
  | 'respiration';

export interface Candidate {
  id: CandidateId;
  label: string;
  /** unit of the amount, per mol CaCO₃ */
  unit: string;
  /** concentration changes per unit amount (registry vectors; relative vectors are differences of two) */
  vector(om: ParamValues): Deltas;
  /** what must be true for this to count as an offset (neutral; synthesis F2 table) */
  conditions: string;
  /** true when the vector is relative to aerobic remineralisation of the same organic matter */
  relative?: boolean;
  /** offsets that the synthesis F2 lists with break-even values (shown first) */
  primary?: boolean;
}

const CH2O: ParamValues = { C: 1, N: 0, P: 0, zC: 0 };

function diff(a: Deltas, b: Deltas, scale: number): Deltas {
  const out = zeroDeltas();
  for (const k of CONCENTRATION_FIELDS) out[k] = (a[k] - b[k]) / scale;
  return out;
}

function omOnly(om: ParamValues): ParamValues {
  return { C: om.C, N: om.N, P: om.P, zC: om.zC };
}

export const CANDIDATES: Candidate[] = [
  {
    id: 'org_ch2o',
    label: 'Organic C fixed and kept out of the water (C only, CH₂O)',
    unit: 'mol C',
    primary: true,
    vector: () => getProcess('photosynthesis_ammonium').vector(CH2O),
    conditions:
      'The production must be additional (it happens because of the reef, e.g. not merely moved from elsewhere; production is rarely CO₂-limited, PER p.7; HES p.1185) and the carbon must stay out of the water for the accounting horizon (buried or exported). If it is respired back into the same water, the offset returns to zero.',
  },
  {
    id: 'org_no3',
    label: 'Organic C fixed on NO₃⁻ and kept out of the water',
    unit: 'mol C',
    primary: true,
    vector: (om) => getProcess('photosynthesis_nitrate').vector(omOnly(om)),
    conditions: 'As for C-only production; the nitrate uptake also adds TA (+N/C + P/C per C).',
  },
  {
    id: 'org_nh4',
    label: 'Organic C fixed on NH₄⁺ and kept out of the water',
    unit: 'mol C',
    primary: true,
    vector: (om) => getProcess('photosynthesis_ammonium').vector(omOnly(om)),
    conditions: 'As for C-only production; ammonium uptake removes TA (−N/C + P/C per C).',
  },
  {
    id: 'pyrite',
    label: 'Reduced S buried as pyrite (vs aerobic remineralisation)',
    unit: 'mol S',
    primary: true,
    relative: true,
    vector: (om) => {
      const o = omOnly(om);
      const sr = getProcess('sulfate_reduction_pyrite').vector(o);
      const aer = getProcess('respiration_ammonium').vector(o);
      return diff(sr, aer, -sr.sulfateExcess);
    },
    conditions:
      'Counted relative to aerobic remineralisation of the same organic matter. The reduced sulfur must stay buried (re-oxidation reverses it); sulfate-reduction rates and buried fractions are MISSING in the corpus (synthesis C4).',
  },
  {
    id: 'denit',
    label: 'External NO₃⁻ denitrified (vs aerobic remineralisation)',
    unit: 'mol N',
    primary: true,
    relative: true,
    vector: (om) => {
      const o = omOnly(om);
      const dn = getProcess('denitrification').vector({ ...o, fN2: 0 });
      const aer = getProcess('respiration_ammonium').vector(o);
      return diff(dn, aer, -dn.nitrate);
    },
    conditions:
      'The nitrate must come from outside the accounting boundary: coupled nitrification–denitrification of ammonified N nets 0 TA (synthesis P11). N loss can also reduce production (HES; synthesis F13). Rates are MISSING.',
  },
  {
    id: 'nh4_excretion',
    label: 'NH₄⁺ excretion (only if additional)',
    unit: 'mol N',
    vector: () => getProcess('ammonification').vector(),
    conditions:
      'Counts only if, without the reef, the same N would not have been released as NH₄⁺ by other heterotrophs; this additionality is MISSING (synthesis F10).',
  },
  {
    id: 'oh',
    label: 'External alkalinity added (OH⁻)',
    unit: 'mol OH⁻',
    vector: () => getProcess('naoh_addition').vector(),
    conditions: 'Must be attributable to the project, not ambient mixing of river or ocean water (synthesis F2, P24).',
  },
  {
    id: 'dissolution',
    label: 'Shell dissolution (any shell)',
    unit: 'mol CaCO₃',
    vector: () => getProcess('caco3_dissolution').vector(),
    conditions:
      'The exact reverse of precipitation: it reduces net CaCO₃ one for one. It is new alkalinity only for shell formed outside the boundary (Waldbusser et al. 2013 p.896; synthesis F14).',
  },
  {
    id: 'respiration',
    label: 'Organic matter respired back into the water (aerobic, NH₄⁺)',
    unit: 'mol C',
    vector: (om) => getProcess('respiration_ammonium').vector(omOnly(om)),
    conditions: 'Adds CO₂ (a source): use it to see an offset revert when the fixed carbon is respired in place.',
  },
];

export function findCandidate(id: string): Candidate | undefined {
  return CANDIDATES.find((c) => c.id === id);
}

export interface Contribution {
  id: CandidateId | 'calcification';
  amount: number;
  dTA: number;
  dDIC: number;
  /** linear committed consequence per mol CaCO₃, + = CO₂ to the air */
  fOut: number;
}

export interface FiniteResult {
  ok: boolean;
  error?: string;
  /** 'full': whole water state (nutrient acid–base included); 'ta-dic': only TA and DIC changed (nutrient pools held) */
  mode: 'full' | 'ta-dic';
  /** pools that would go negative in the full calculation */
  shortOf?: string;
  /** pCO₂ right after the combined closed-system step, µatm */
  pCO2After: number;
  /** committed exchange caused by the step, µmol/kg (+ = CO₂ to the air) */
  committedOut: number;
}

export interface BreakEven {
  id: CandidateId;
  /** linear: ψ / (−F_i); NaN when the candidate cannot offset (F_i ≥ 0) */
  linear: number;
  /** exact at the chosen scale (engine root finding); NaN when unavailable */
  finite: number;
  finiteMode: 'full' | 'ta-dic' | 'none';
  note?: string;
}

export interface BuilderResult {
  /** water the analysis starts from */
  water: WaterState;
  eq: EquilibriumInfo;
  net: { dTA: number; dDIC: number };
  /** ΔTA/ΔDIC of the net vector */
  ratio: number;
  contributions: Contribution[];
  calcification: Contribution;
  /** linear committed per mol CaCO₃, + = to the air */
  linearFOut: number;
  finite: FiniteResult;
  breakEven: BreakEven[];
}

export interface BuilderInput {
  amounts: Partial<Record<CandidateId, number>>;
  om: ParamValues;
  /** CaCO₃ precipitated in the finite calculation, µmol/kg */
  scale: number;
  basis: SequenceBasis;
}

function combinedDeltas(input: BuilderInput, extra?: { id: CandidateId; amount: number }): Deltas {
  const total = { ...getProcess('caco3_precipitation').vector() };
  const add = (v: Deltas, n: number) => {
    for (const k of CONCENTRATION_FIELDS) total[k] += n * v[k];
  };
  for (const c of CANDIDATES) {
    const n = input.amounts[c.id] ?? 0;
    if (n !== 0) add(c.vector(input.om), n);
  }
  if (extra) {
    const c = findCandidate(extra.id);
    if (c) add(c.vector(input.om), extra.amount);
  }
  return total;
}

const FIELD_NAMES: Partial<Record<keyof Deltas, string>> = {
  nitrate: 'nitrate',
  ammonium: 'ammonium',
  phosphate: 'phosphate',
  sulfide: 'sulfide',
  oxygen: 'oxygen',
  calciumExcess: 'calcium',
  sulfateExcess: 'sulfate',
  dic: 'DIC',
};

/** Committed exchange (+ to the air) of a combined closed-system step of `scale` × per-CaCO₃ deltas from `water`. */
export function finiteCommitted(water: WaterState, perCaCO3: Deltas, scale: number, ctx: LabContext): FiniteResult {
  const { options, atmosphere } = ctx;
  const pu0 = potentialUptake(water, atmosphere, options);
  const full = addDeltas(water, perCaCO3, scale);
  const problems = stateProblems(full, options);
  let mode: 'full' | 'ta-dic' = 'full';
  let target = full;
  let shortOf: string | undefined;
  if (problems.length > 0) {
    mode = 'ta-dic';
    const short = (Object.keys(FIELD_NAMES) as (keyof Deltas)[]).filter((k) => {
      if (k === 'calciumExcess' || k === 'sulfateExcess') return false;
      return full[k] < -1e-9;
    });
    shortOf = short.map((k) => FIELD_NAMES[k]).join(', ') || undefined;
    target = { ...water, alkalinity: full.alkalinity, dic: full.dic };
    const p2 = stateProblems(target, options);
    if (p2.length > 0) {
      return { ok: false, error: p2.join(' '), mode, shortOf, pCO2After: Number.NaN, committedOut: Number.NaN };
    }
  }
  try {
    const pu1 = potentialUptake(target, atmosphere, options);
    const pCO2After = fastChemistry(target, options).pCO2;
    return { ok: true, mode, shortOf, pCO2After, committedOut: -(pu1 - pu0) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), mode, shortOf, pCO2After: Number.NaN, committedOut: Number.NaN };
  }
}

export function builderWater(water: WaterState, basis: SequenceBasis, ctx: LabContext): WaterState {
  return basis === 'equilibrated' ? { ...water, dic: equilibriumDIC(water, ctx.atmosphere, ctx.options) } : { ...water };
}

export function runBuilder(currentWater: WaterState, input: BuilderInput, ctx: LabContext): BuilderResult {
  if (!(input.scale > 0)) throw new Error('The CaCO₃ amount for the finite calculation must be greater than 0.');
  const water = builderWater(currentWater, input.basis, ctx);
  const eq = equilibriumInfo(water, ctx);
  const beta = eq.betaEq;
  const fOutOf = (v: Deltas) => v.dic - beta * v.alkalinity;
  const calcV = getProcess('caco3_precipitation').vector();
  const calcification: Contribution = { id: 'calcification', amount: 1, dTA: calcV.alkalinity, dDIC: calcV.dic, fOut: fOutOf(calcV) };
  const contributions: Contribution[] = [];
  for (const c of CANDIDATES) {
    const n = input.amounts[c.id] ?? 0;
    if (n === 0) continue;
    const v = c.vector(input.om);
    contributions.push({ id: c.id, amount: n, dTA: n * v.alkalinity, dDIC: n * v.dic, fOut: n * fOutOf(v) });
  }
  const netTA = calcification.dTA + contributions.reduce((s, c) => s + c.dTA, 0);
  const netDIC = calcification.dDIC + contributions.reduce((s, c) => s + c.dDIC, 0);
  const linearFOut = calcification.fOut + contributions.reduce((s, c) => s + c.fOut, 0);
  const finite = finiteCommitted(water, combinedDeltas(input), input.scale, ctx);

  // Break-even of each candidate alone against 1 mol CaCO₃ (other amounts not included).
  const breakEven: BreakEven[] = CANDIDATES.map((c) => {
    const v = c.vector(input.om);
    const f = fOutOf(v);
    const psiLin = calcification.fOut;
    if (!(f < 0)) return { id: c.id, linear: Number.NaN, finite: Number.NaN, finiteMode: 'none', note: 'Adds CO₂: cannot offset.' };
    const linear = psiLin / -f;
    const alone: BuilderInput = { ...input, amounts: {} };
    const used: { mode: 'full' | 'ta-dic' } = { mode: 'full' };
    const g = (n: number) => {
      const r = finiteCommitted(water, combinedDeltas(alone, { id: c.id, amount: n }), input.scale, ctx);
      if (!r.ok) return Number.NaN;
      if (r.mode === 'ta-dic') used.mode = 'ta-dic';
      return r.committedOut;
    };
    let hi = Math.max(1e-3, 2 * linear);
    let ghi = g(hi);
    for (let i = 0; i < 12 && Number.isFinite(ghi) && ghi > 0; i++) {
      hi *= 2;
      ghi = g(hi);
    }
    const finiteValue = Number.isFinite(ghi) && ghi <= 0 ? findRoot(g, 0, hi) : Number.NaN;
    return {
      id: c.id,
      linear,
      finite: finiteValue,
      finiteMode: Number.isFinite(finiteValue) ? used.mode : 'none',
      note:
        Number.isFinite(finiteValue) && used.mode === 'ta-dic'
          ? 'The water lacks the nutrients this offset consumes at this scale: TA and DIC changed, nutrient pools held fixed.'
          : undefined,
    };
  });

  return {
    water,
    eq,
    net: { dTA: netTA, dDIC: netDIC },
    ratio: netTA / netDIC,
    contributions,
    calcification,
    linearFOut,
    finite,
    breakEven,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Electrochemical (base-assisted) precipitation vs oyster calcification
// ---------------------------------------------------------------------------------------------------------------

export type AcidFate = 'returned' | 'isolated' | 'stripped';

export const ACID_FATE_LABEL: Record<AcidFate, string> = {
  returned: 'returned to the sea (or reaching it)',
  isolated: 'permanently isolated or neutralised by a non-carbonate base',
  stripped: 'CO₂ stripped and stored, acid stream returned',
};

export interface ElectroInput {
  /** OH⁻ added per L of base stream, mM */
  x: number;
  /** CaCO₃ precipitated per L of base stream, mM */
  p: number;
  fate: AcidFate;
  /** DIC stripped from the acid stream per L, mM (fate 'stripped') */
  stripped: number;
}

export interface ElectroResult {
  /** whole-system change of all water returned to the sea, per L of base stream, mM */
  perL: { dTA: number; dDIC: number };
  /** the same per mol CaCO₃ */
  perCaCO3: { dTA: number; dDIC: number };
  /** captured CO₂ per L (fate 'stripped'), mM */
  captured: number;
  beta: number;
  psi: number;
  /** linear committed consequence, + = CO₂ to the air: per L (mM) and per mol CaCO₃ */
  fOutPerL: number;
  fOutPerCaCO3: number;
  /** oyster calcification of the same p: vector per L and committed (+ to the air) */
  oyster: { perL: { dTA: number; dDIC: number }; fOutPerL: number; fOutPerCaCO3: number };
  /** with the acid isolated, net uptake requires x > p(2 − 1/β) (synthesis F3, H18) */
  isolatedThresholdX: number;
}

/** Registry-based whole-system vectors: base_assisted_precipitation (+ dic_removal for a stripped acid stream). */
export function electrochemicalComparison(input: ElectroInput, eq: EquilibriumInfo): ElectroResult {
  const { x, p, fate } = input;
  if (!(p > 0)) throw new Error('CaCO₃ precipitated (p) must be greater than 0.');
  if (!(x >= 0)) throw new Error('Base added (x) must be ≥ 0.');
  const base = x / p;
  if (base > 10) throw new Error('Base per CaCO₃ (x/p) exceeds the registry limit of 10.');
  const acidReturned = fate === 'isolated' ? 0 : 1;
  const v = getProcess('base_assisted_precipitation').vector({ base, acidReturned });
  let dTA = v.alkalinity;
  let dDIC = v.dic;
  let captured = 0;
  if (fate === 'stripped') {
    if (!(input.stripped >= 0)) throw new Error('Stripped DIC must be ≥ 0.');
    const r = getProcess('dic_removal').vector();
    const n = input.stripped / p;
    dTA += n * r.alkalinity;
    dDIC += n * r.dic;
    captured = input.stripped;
  }
  const beta = eq.betaEq;
  const fOutPerCaCO3 = dDIC - beta * dTA;
  const c = getProcess('caco3_precipitation').vector();
  const oysterF = c.dic - beta * c.alkalinity;
  return {
    perL: { dTA: dTA * p, dDIC: dDIC * p },
    perCaCO3: { dTA, dDIC },
    captured,
    beta,
    psi: 2 * beta - 1,
    fOutPerL: fOutPerCaCO3 * p,
    fOutPerCaCO3,
    oyster: { perL: { dTA: c.alkalinity * p, dDIC: c.dic * p }, fOutPerL: oysterF * p, fOutPerCaCO3: oysterF },
    isolatedThresholdX: p * (2 - 1 / beta),
  };
}
