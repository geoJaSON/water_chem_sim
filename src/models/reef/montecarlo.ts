/**
 * Monte Carlo over the reef-model parameters (REEF_MODEL.md §6).
 *
 * Each draw samples every ACTIVE, non-fixed parameter by inversion of its distribution (one uniform per scalar from
 * the seeded xoshiro128** stream of random.ts, in registry order), then:
 *  - Gaussian copula for correlated pairs (N, G_ind with ρ_NG): z_b ← ρ·z_a + √(1 − ρ²)·z_b on normal scores;
 *  - Dirichlet groups (pathway split, macroalgal fates): Gamma(w_i) quantiles of one uniform each, normalised to the
 *    remainder left by the group's fixed members (1 − Σ fixed; a fixed member keeps its value, params.ts shareGroup);
 *  - joint empirical groups (one Fodrie reef's B_inorg and B_org): one shared index per draw (or the mean of
 *    `resample` indices: bootstrap of the setting mean; every member must carry the same `resample`).
 * The full linear ledger (model.ts) is then evaluated: β, ψ and τ_eq are recomputed in every draw from the sampled
 * conditions in all 12 months — ψ is never sampled (synthesis B4, C7). The same functions run synchronously (tests)
 * and in the Web Worker (worker.ts) in chunks; for a given request and seed the results are identical.
 */
import type { EngineOptions } from '../../engine';
import type { Atmosphere } from '../../processes';
import { activeParamIds, runReefModel, type ReefModelResult, type ReefValues, type TermId } from './model';
import { dirichletComponentGamma, paramValues, quantileOf, shareGroupOf, type ReefParam } from './params';
import { createRng, RNG_DESCRIPTION, type Rng } from './random';
import { mean, normalCdf, normalQuantile, quantileSorted, standardDeviation } from './stats';
import type { ReefScenario } from './scenario';

export interface MonteCarloRequest {
  scenario: ReefScenario;
  options: EngineOptions;
  atmosphere: Atmosphere;
  /** number of draws (default 2000) */
  draws?: number;
  /** integer seed 0 … 2⁵³ − 1 (default 1) */
  seed?: number;
  /** named fixed-ψ override evaluated next to the computed ψ (adds the output 'L4.fixedPsi') */
  psiOverride?: number | null;
}

export type OutputLedger = 'atmosphere' | 'term' | 'stock' | 'fodrie' | 'view' | 'diagnostic';

export interface OutputDef {
  key: string;
  label: string;
  unit: string;
  ledger: OutputLedger;
  /**
   * Which sign means removal from the atmosphere, for P(net removal > 0): +1 (app convention), −1 (Fodrie's F,
   * positive = source) or null (stocks and diagnostics: not an atmospheric flux).
   */
  removalSign: 1 | -1 | null;
  description: string;
}

const ATM = 'mol C m⁻² yr⁻¹';

const TERM_IDS: TermId[] = [
  'calcification',
  'shellDissolution',
  'cultchDissolution',
  'respiration',
  'biodepositBurial',
  'anaerobicPathways',
  'macroalgae',
  'otherBenthic',
  'netInorganic',
  'organicBurial',
];

/** Every Monte Carlo output (per m² of reef footprint per year unless stated). */
export const OUTPUTS: readonly OutputDef[] = [
  { key: 'L4', label: 'L4 committed exchange (incremental)', unit: ATM, ledger: 'atmosphere', removalSign: 1, description: 'Reef − control CO₂ exchange once all perturbed water re-equilibrates. + = removal from the atmosphere.' },
  { key: 'L3', label: 'L3 realised locally', unit: ATM, ledger: 'atmosphere', removalSign: 1, description: 'Part of L4 realised in the receiving box: τ_res/(τ_res + τ_eq). + = removal.' },
  { key: 'L5', label: 'L5 exported unequilibrated', unit: ATM, ledger: 'atmosphere', removalSign: 1, description: 'Part of L4 carried out by flushing before it equilibrates. + = removal (owed by the atmosphere downstream).' },
  { key: 'L5b', label: 'L5b realised downstream within the horizon', unit: ATM, ledger: 'atmosphere', removalSign: 1, description: 'Exported × (1 − exp(−t/τ_eq,down)). + = removal.' },
  { key: 'L6', label: 'L6 deferred (beyond the horizon / subducted)', unit: ATM, ledger: 'atmosphere', removalSign: 1, description: 'L5 − L5b. + = removal not realised within the horizon.' },
  {
    key: 'Lheld',
    label: 'Lheld held in the box (never realised)',
    unit: ATM,
    ledger: 'atmosphere',
    removalSign: 1,
    description:
      'Part of L4 in months when the box is closed (τ_res = ∞) and has no gas transfer (k = 0): it neither equilibrates nor leaves, so it is never realised. 0 otherwise; L3 + L5 + Lheld = L4. + = removal that is never realised.',
  },
  { key: 'L7', label: 'L7 durable over the horizon', unit: ATM, ledger: 'atmosphere', removalSign: 1, description: 'L4 with buried organic C × permanence p_OC. + = removal.' },
  ...TERM_IDS.map(
    (id): OutputDef => ({
      key: `L4.${id}`,
      label: `L4 term: ${id}`,
      unit: ATM,
      ledger: 'term',
      removalSign: 1,
      description: `Committed exchange of the ${id} term (0 when the term is absent). + = removal.`,
    }),
  ),
  { key: 'L1.grossCalcification', label: 'L1 gross CaCO₃ produced', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'stock', removalSign: null, description: 'Stored carbon, not removal.' },
  { key: 'L1.netCalcification', label: 'L1 net CaCO₃ precipitated (gross − dissolved)', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'stock', removalSign: null, description: 'Stored carbon, not removal.' },
  { key: 'L1.shellStockChange', label: 'L1 shell stock change (core-measurable)', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'stock', removalSign: null, description: 'Gross calcification − all shell loss.' },
  { key: 'L1.dissolved', label: 'L1 CaCO₃ dissolved', unit: 'mol C m⁻² yr⁻¹', ledger: 'stock', removalSign: null, description: 'Shell and cultch dissolution.' },
  { key: 'L1.organicBuried', label: 'L1 organic C buried under the reef', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'stock', removalSign: null, description: 'Stored carbon, not removal.' },
  { key: 'L1.organicBuriedIncremental', label: 'L1 organic C buried, incremental', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'stock', removalSign: null, description: 'Relative to the counterfactual (× (1 − f_cf)).' },
  {
    key: 'L1.respiredAdditional',
    label: 'L1 additional organic C respired',
    unit: 'mol C m⁻² yr⁻¹',
    ledger: 'stock',
    removalSign: null,
    description: 'f_resp × the respiration attributed to oysters (reef dark O₂ flux per oyster × RQ − on-reef biodeposit remineralisation).',
  },
  { key: 'L1.sulfurBuried', label: 'L1 reduced S buried (FeS₂ + FeS)', unit: 'mol S m⁻² yr⁻¹', ledger: 'stock', removalSign: null, description: 'From the registry burial pathways.' },
  { key: 'L1.nitrogenRemovedN2', label: 'L1 nitrate denitrified to N₂', unit: 'mol N m⁻² yr⁻¹', ledger: 'stock', removalSign: null, description: 'External nitrate removed.' },
  { key: 'fodrie.FFixed', label: 'Fodrie F (ψ = 0.6)', unit: 'Mg C ha⁻¹ yr⁻¹', ledger: 'fodrie', removalSign: -1, description: 'F = 0.6·B_inorg − B_org, Fodrie’s sign: positive = SOURCE.' },
  { key: 'fodrie.FComputed', label: 'Fodrie F (ψ computed)', unit: 'Mg C ha⁻¹ yr⁻¹', ledger: 'fodrie', removalSign: -1, description: 'F with the ψ computed at the equilibration state; positive = SOURCE.' },
  { key: 'stock.selected', label: 'Stock-based credit (selected)', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'view', removalSign: null, description: 'Stored carbon credited by a stock-based method; not an atmospheric flux.' },
  { key: 'stock.allStoredCredit', label: 'Stock-based credit incl. all shell C', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'view', removalSign: null, description: 'Organic + positive inorganic accumulation.' },
  { key: 'team.creditedInorganic', label: 'Team algorithm: inorganic C credited', unit: 'mol C m⁻² yr⁻¹ (stock)', ledger: 'view', removalSign: null, description: 'f_team × elevated inorganic C.' },
  { key: 'team.chemistryValue', label: 'Team algorithm: chemistry value of that C', unit: ATM, ledger: 'view', removalSign: 1, description: 'Atmospheric value for the selected provenance. + = removal.' },
  {
    key: 'provenance.cycle',
    label: 'L4, cycle view of shell provenance',
    unit: ATM,
    ledger: 'view',
    removalSign: 1,
    description: 'L4 without the dissolution credit of reef-formed cultch (live-shell dissolution stays netted against calcification). + = removal.',
  },
  { key: 'psi', label: 'ψ at the equilibration state (weighted)', unit: 'mol mol⁻¹', ledger: 'diagnostic', removalSign: null, description: 'Weighted by the carbonate term’s months.' },
  { key: 'psiInSitu', label: 'ψ in situ (for contrast)', unit: 'mol mol⁻¹', ledger: 'diagnostic', removalSign: null, description: 'Not used for accounting (synthesis H8).' },
  { key: 'tauEq', label: 'τ_eq, annual mean', unit: 'd', ledger: 'diagnostic', removalSign: null, description: 'h·DIC/(k·RF·CO₂*) at the ambient state.' },
  { key: 'fractionLocal', label: 'Realised fraction L3/L4', unit: '–', ledger: 'diagnostic', removalSign: null, description: 'Committed-weighted local fraction.' },
  { key: 'L4.fixedPsi', label: 'L4 with the fixed-ψ override', unit: ATM, ledger: 'atmosphere', removalSign: 1, description: 'Only when a named ψ override is requested (NaN otherwise). + = removal.' },
];

export const OUTPUT_KEYS: readonly string[] = OUTPUTS.map((o) => o.key);

/** All outputs of one model result (NaN when not applicable). */
export function extractOutputs(r: ReefModelResult): Record<string, number> {
  const a = r.atmospheric;
  const out: Record<string, number> = { L3: a.L3, L4: a.L4, L5: a.L5, L5b: a.L5b, L6: a.L6, Lheld: a.Lheld, L7: a.L7 };
  for (const id of TERM_IDS) out[`L4.${id}`] = r.terms.find((t) => t.id === id)?.annual.committed ?? 0;
  const L1 = r.L1;
  out['L1.grossCalcification'] = L1.grossCalcification;
  out['L1.netCalcification'] = L1.netCalcification;
  out['L1.shellStockChange'] = L1.shellStockChange;
  out['L1.dissolved'] = L1.dissolved;
  out['L1.organicBuried'] = L1.organicBuried;
  out['L1.organicBuriedIncremental'] = L1.organicBuriedIncremental;
  out['L1.respiredAdditional'] = L1.respiredAdditional;
  out['L1.sulfurBuried'] = L1.sulfurBuried;
  out['L1.nitrogenRemovedN2'] = L1.nitrogenRemovedN2;
  const acc = r.accounting;
  out['fodrie.FFixed'] = acc.fodrie.FFixed;
  out['fodrie.FComputed'] = acc.fodrie.FComputed;
  out['stock.selected'] = acc.stock.selected;
  out['stock.allStoredCredit'] = acc.stock.allStoredCredit;
  out['team.creditedInorganic'] = acc.team.creditedInorganic;
  out['team.chemistryValue'] = acc.team.chemistryValue;
  out['provenance.cycle'] = acc.shellProvenance.cycle;
  out.psi = r.summary.psiWeighted;
  out.psiInSitu = r.summary.psiInSituWeighted;
  out.tauEq = r.summary.tauEqMean;
  out.fractionLocal = r.summary.fractionLocal;
  out['L4.fixedPsi'] = r.psiOverride ? r.psiOverride.atmospheric.L4 : NaN;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Sampler
// ---------------------------------------------------------------------------------------------------------------

/** Sampling plan of a scenario: which parameters are drawn, in which order, and how they are grouped. */
export interface SamplingPlan {
  /** active, non-fixed parameter ids that are drawn (registry order) */
  sampledIds: string[];
  /** deterministic values of every parameter */
  base: ReefValues;
}

type Slot =
  | { kind: 'scalar'; param: ReefParam }
  /** `others`: active members of the same share group that are not drawn here (fixed): the draws fill 1 − Σ others */
  | { kind: 'dirichlet'; group: string; members: ReefParam[]; others: ReefParam[] }
  | { kind: 'empirical'; members: ReefParam[]; resample: number };

export interface SamplingProblem {
  /** parameter the problem is reported on */
  id: string;
  message: string;
}

const resampleOf = (p: ReefParam): number => (p.dist.kind === 'empirical' ? (p.dist.resample ?? 1) : 1);

/**
 * Inconsistencies that stop the sampler (the UI reports them as build problems). Active parameters only:
 *  - a share group whose fixed members sum to more than 1 while other members are drawn (the drawn shares would have
 *    to be negative);
 *  - a joint empirical group whose members differ in length or in `resample` (one shared set of indices per draw).
 */
export function samplingProblems(s: ReefScenario): SamplingProblem[] {
  const active = new Set(activeParamIds(s));
  const params = s.params.filter((p) => active.has(p.id));
  const out: SamplingProblem[] = [];
  const shares = new Map<string, ReefParam[]>();
  const empirical = new Map<string, ReefParam[]>();
  for (const p of params) {
    const g = shareGroupOf(p);
    if (g) shares.set(g, [...(shares.get(g) ?? []), p]);
    if (p.dist.kind === 'empirical' && p.dist.group) empirical.set(p.dist.group, [...(empirical.get(p.dist.group) ?? []), p]);
  }
  for (const [g, members] of shares) {
    const fixed = members.filter((m) => m.dist.kind === 'fixed');
    const sumFixed = fixed.reduce((a, m) => a + m.value, 0);
    if (members.some((m) => m.dist.kind === 'dirichlet') && sumFixed > 1 + 1e-9) {
      out.push({
        id: fixed[fixed.length - 1].id,
        message: `The fixed shares ${fixed.map((m) => `${m.symbol} = ${m.value}`).join(', ')} (group "${g}") sum to ${Number(sumFixed.toPrecision(6))}, more than 1: the other shares of the group cannot fill the remainder.`,
      });
    }
  }
  for (const [g, members] of empirical) {
    const names = members.map((m) => m.symbol).join(' and ');
    const lens = new Set(members.map((m) => (m.dist as { values: number[] }).values.length));
    if (lens.size > 1) out.push({ id: members[0].id, message: `The jointly sampled values of ${names} (group "${g}") need the same number of entries.` });
    const r0 = resampleOf(members[0]);
    const odd = members.find((m) => resampleOf(m) !== r0);
    if (odd) {
      out.push({
        id: odd.id,
        message: `The jointly sampled ${names} (group "${g}") need the same "resample n" on every member (got ${members.map((m) => `${m.symbol} ${resampleOf(m)}`).join(', ')}): one set of reefs is drawn for all of them.`,
      });
    }
  }
  return out;
}

function buildSlots(s: ReefScenario): { slots: Slot[]; sampledIds: string[] } {
  const problems = samplingProblems(s);
  if (problems.length > 0) throw new Error(problems[0].message);
  const active = new Set(activeParamIds(s));
  const slots: Slot[] = [];
  const sampledIds: string[] = [];
  const doneGroups = new Set<string>();
  for (const p of s.params) {
    if (!active.has(p.id)) continue;
    const d = p.dist;
    if (d.kind === 'fixed') continue;
    if (d.kind === 'dirichlet') {
      const key = `dir:${d.group}`;
      if (doneGroups.has(key)) continue;
      doneGroups.add(key);
      const members = s.params.filter((q) => q.dist.kind === 'dirichlet' && q.dist.group === d.group && active.has(q.id));
      const others = s.params.filter((q) => q.dist.kind !== 'dirichlet' && shareGroupOf(q) === d.group && active.has(q.id));
      slots.push({ kind: 'dirichlet', group: d.group, members, others });
      sampledIds.push(...members.map((m) => m.id));
      continue;
    }
    if (d.kind === 'empirical') {
      const key = d.group ? `emp:${d.group}` : `emp-self:${p.id}`;
      if (doneGroups.has(key)) continue;
      doneGroups.add(key);
      const members = d.group
        ? s.params.filter((q) => q.dist.kind === 'empirical' && q.dist.group === d.group && active.has(q.id))
        : [p];
      slots.push({ kind: 'empirical', members, resample: d.resample ?? 1 });
      sampledIds.push(...members.map((m) => m.id));
      continue;
    }
    slots.push({ kind: 'scalar', param: p });
    sampledIds.push(p.id);
  }
  return { slots, sampledIds };
}

/** Draw-by-draw sampler (deterministic for a given scenario and RNG stream). */
export function createSampler(s: ReefScenario, rng: Rng): { plan: SamplingPlan; next(): ReefValues } {
  const { slots, sampledIds } = buildSlots(s);
  const base = paramValues(s.params);
  const scalarIndex = new Map<string, number>();
  slots.forEach((sl, i) => {
    if (sl.kind === 'scalar') scalarIndex.set(sl.param.id, i);
  });
  const corr = s.correlations.filter((c) => scalarIndex.has(c.a) && scalarIndex.has(c.b));
  return {
    plan: { sampledIds, base },
    next(): ReefValues {
      const values: ReefValues = { ...base };
      const us = new Array<number>(slots.length).fill(NaN);
      // 1) uniforms (and grouped draws) in registry order
      for (let i = 0; i < slots.length; i++) {
        const sl = slots[i];
        if (sl.kind === 'scalar') {
          us[i] = rng.uniform();
        } else if (sl.kind === 'dirichlet') {
          const g = sl.members.map((m) => dirichletComponentGamma((m.dist as { weight: number }).weight, rng.uniform()));
          const tot = g.reduce((a, b) => a + b, 0);
          sl.members.forEach((m, j) => (values[m.id] = tot > 0 ? g[j] / tot : 1 / sl.members.length));
        } else {
          const len = (sl.members[0].dist as { values: number[] }).values.length;
          const idx: number[] = [];
          for (let k = 0; k < sl.resample; k++) idx.push(Math.min(len - 1, Math.floor(rng.uniform() * len)));
          for (const m of sl.members) {
            const vals = (m.dist as { values: number[] }).values;
            values[m.id] = idx.reduce((acc, j) => acc + vals[j], 0) / idx.length;
          }
        }
      }
      // 2) Gaussian copula on the uniforms of correlated pairs
      for (const c of corr) {
        const ia = scalarIndex.get(c.a)!;
        const ib = scalarIndex.get(c.b)!;
        const rhoSlot = scalarIndex.get(c.rho);
        const rhoParam = s.params.find((p) => p.id === c.rho);
        const rho = rhoSlot !== undefined && rhoParam ? quantileOf(rhoParam, us[rhoSlot]) : (values[c.rho] ?? 0);
        if (!(rho > -1 && rho < 1)) throw new Error(`Correlation ${c.rho} must lie in (−1, 1) (got ${rho}).`);
        const za = normalQuantile(us[ia]);
        const zb = normalQuantile(us[ib]);
        us[ib] = normalCdf(rho * za + Math.sqrt(1 - rho * rho) * zb);
        // keep strictly inside (0, 1)
        if (us[ib] <= 0) us[ib] = Number.MIN_VALUE;
        if (us[ib] >= 1) us[ib] = 1 - 2 ** -53;
      }
      // 3) inversion
      for (let i = 0; i < slots.length; i++) {
        const sl = slots[i];
        if (sl.kind !== 'scalar') continue;
        values[sl.param.id] = quantileOf(sl.param, us[i], s.params);
      }
      // 4) share groups: the drawn shares fill the remainder left by the group's fixed members (Σ = 1)
      for (const sl of slots) {
        if (sl.kind !== 'dirichlet' || sl.others.length === 0) continue;
        const rest = Math.max(0, 1 - sl.others.reduce((a, q) => a + values[q.id], 0));
        for (const m of sl.members) values[m.id] *= rest;
      }
      return values;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Runs and summaries
// ---------------------------------------------------------------------------------------------------------------

export interface OutputSummary {
  key: string;
  /** number of finite values */
  n: number;
  mean: number;
  sd: number;
  min: number;
  max: number;
  p2_5: number;
  p25: number;
  p50: number;
  p75: number;
  p97_5: number;
  /** fraction of draws > 0 */
  pPositive: number;
  /** P(net removal > 0) using the output's removal sign (null for stocks and diagnostics) */
  pRemoval: number | null;
}

export interface MonteCarloResult {
  scenarioId: string;
  seed: number;
  draws: number;
  /** draws whose model evaluation threw (their outputs are NaN) */
  failed: number;
  failures: { draw: number; message: string }[];
  /** sampled parameter ids (active, not fixed) */
  paramIds: string[];
  /** sampled values per parameter, one entry per draw */
  inputs: Record<string, Float64Array>;
  outputKeys: string[];
  outputs: Record<string, Float64Array>;
  summary: Record<string, OutputSummary>;
  /** outputs of the deterministic run (scenario values) for reference */
  deterministic: Record<string, number>;
  psiOverride: number | null;
  rng: string;
  elapsedMs: number;
}

/** Summary statistics of one output array (type-7 percentiles; NaN draws ignored). */
export function summarizeOutput(key: string, xs: ArrayLike<number>): OutputSummary {
  const def = OUTPUTS.find((o) => o.key === key);
  const v = Array.from(xs).filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  const n = v.length;
  const pos = v.filter((x) => x > 0).length;
  const neg = v.filter((x) => x < 0).length;
  const sign = def?.removalSign ?? null;
  return {
    key,
    n,
    mean: n ? mean(v) : NaN,
    sd: n > 1 ? standardDeviation(v) : NaN,
    min: n ? v[0] : NaN,
    max: n ? v[n - 1] : NaN,
    p2_5: quantileSorted(v, 0.025),
    p25: quantileSorted(v, 0.25),
    p50: quantileSorted(v, 0.5),
    p75: quantileSorted(v, 0.75),
    p97_5: quantileSorted(v, 0.975),
    pPositive: n ? pos / n : NaN,
    pRemoval: sign === null || n === 0 ? null : sign === 1 ? pos / n : neg / n,
  };
}

export interface MonteCarloRun {
  readonly total: number;
  /** draws completed so far */
  readonly done: number;
  /** run the next `count` draws (or fewer at the end); returns the new `done` */
  step(count: number): number;
  /** assemble the result (call when done === total; partial results are allowed) */
  result(): MonteCarloResult;
}

/** Incremental Monte Carlo (used by the worker in chunks and by runMonteCarlo in one go). */
export function createMonteCarloRun(req: MonteCarloRequest): MonteCarloRun {
  const started = Date.now();
  const draws = req.draws ?? 2000;
  const seed = req.seed ?? 1;
  if (!(Number.isInteger(draws) && draws >= 1 && draws <= 1e6)) throw new Error(`Number of draws must be an integer from 1 to 1e6 (got ${draws}).`);
  const s = req.scenario;
  const rng = createRng(seed);
  const sampler = createSampler(s, rng);
  const paramIds = sampler.plan.sampledIds;
  const inputs: Record<string, Float64Array> = Object.fromEntries(paramIds.map((id) => [id, new Float64Array(draws)]));
  const outputs: Record<string, Float64Array> = Object.fromEntries(OUTPUT_KEYS.map((k) => [k, new Float64Array(draws).fill(NaN)]));
  const failures: { draw: number; message: string }[] = [];
  let failed = 0;
  let done = 0;
  const psiOverride = req.psiOverride ?? null;
  const deterministic = extractOutputs(runReefModel({ scenario: s, options: req.options, atmosphere: req.atmosphere, psiOverride, detail: false }));
  return {
    total: draws,
    get done() {
      return done;
    },
    step(count: number): number {
      const end = Math.min(draws, done + Math.max(1, Math.floor(count)));
      for (let i = done; i < end; i++) {
        const values = sampler.next();
        for (const id of paramIds) inputs[id][i] = values[id];
        try {
          const r = runReefModel({ scenario: s, options: req.options, atmosphere: req.atmosphere, values, psiOverride, detail: false });
          const o = extractOutputs(r);
          for (const k of OUTPUT_KEYS) outputs[k][i] = o[k];
        } catch (e) {
          failed++;
          if (failures.length < 20) failures.push({ draw: i, message: e instanceof Error ? e.message : String(e) });
        }
      }
      done = end;
      return done;
    },
    result(): MonteCarloResult {
      const n = done;
      const trimmed = (a: Float64Array) => (n === draws ? a : a.slice(0, n));
      const outs: Record<string, Float64Array> = {};
      const ins: Record<string, Float64Array> = {};
      for (const k of OUTPUT_KEYS) outs[k] = trimmed(outputs[k]);
      for (const id of paramIds) ins[id] = trimmed(inputs[id]);
      const summary: Record<string, OutputSummary> = {};
      for (const k of OUTPUT_KEYS) summary[k] = summarizeOutput(k, outs[k]);
      return {
        scenarioId: s.id,
        seed,
        draws: n,
        failed,
        failures,
        paramIds,
        inputs: ins,
        outputKeys: [...OUTPUT_KEYS],
        outputs: outs,
        summary,
        deterministic,
        psiOverride,
        rng: RNG_DESCRIPTION,
        elapsedMs: Date.now() - started,
      };
    },
  };
}

/** Run the whole Monte Carlo synchronously (tests; small runs on the main thread). */
export function runMonteCarlo(req: MonteCarloRequest): MonteCarloResult {
  const run = createMonteCarloRun(req);
  run.step(run.total);
  return run.result();
}
