/**
 * Sensitivity of a reef-model output to its parameters (REEF_MODEL.md §6):
 *  - Spearman rank correlation of each sampled parameter with the output over the Monte Carlo draws;
 *  - one-at-a-time tornado: each parameter from its p10 to its p90 with all others at their medians (Dirichlet
 *    components: the other shares rescaled to keep the group's sum 1 with its fixed members; joint empirical members
 *    varied on their marginals);
 *  - sign-flip table: P(net removal > 0) with the parameter in its bottom vs top quintile of the draws. A parameter
 *    "flips" the result when the two probabilities fall on opposite sides of 0.5 (the median outcome changes sign).
 * The default target is L4 (committed incremental exchange, + = removal).
 */
import type { EngineOptions } from '../../engine';
import type { Atmosphere } from '../../processes';
import { activeParamIds, runReefModel, type ReefValues } from './model';
import { extractOutputs, OUTPUTS, type MonteCarloResult } from './montecarlo';
import { getParam, paramValues, quantileOf, shareGroupOf } from './params';
import { quantileSorted, spearman } from './stats';
import type { ReefScenario } from './scenario';

export interface SpearmanRow {
  paramId: string;
  label: string;
  rho: number;
  /** finite (input, output) pairs used */
  n: number;
}

/** Spearman ρ of every sampled parameter with `target` (sorted by |ρ|, NaN last). */
export function spearmanSensitivity(mc: MonteCarloResult, target = 'L4', scenario?: ReefScenario): SpearmanRow[] {
  const y = mc.outputs[target];
  if (!y) throw new Error(`Unknown Monte Carlo output "${target}".`);
  const rows: SpearmanRow[] = mc.paramIds.map((id) => {
    const x = mc.inputs[id];
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < x.length; i++) {
      if (Number.isFinite(x[i]) && Number.isFinite(y[i])) {
        xs.push(x[i]);
        ys.push(y[i]);
      }
    }
    const rho = xs.length > 2 ? spearman(xs, ys) : NaN;
    return { paramId: id, label: scenario ? getParam(scenario.params, id).label : id, rho, n: xs.length };
  });
  return rows.sort((a, b) => (Number.isNaN(a.rho) ? 1 : Number.isNaN(b.rho) ? -1 : Math.abs(b.rho) - Math.abs(a.rho)));
}

export interface TornadoRow {
  paramId: string;
  label: string;
  unit: string;
  lowValue: number;
  highValue: number;
  /** output with the parameter at its low / high quantile, others at their medians */
  lowOutput: number;
  highOutput: number;
  swing: number;
  /** the output changes sign between the low and high runs */
  signChange: boolean;
  error?: string;
}

export interface TornadoResult {
  target: string;
  pLow: number;
  pHigh: number;
  /** output with every sampled parameter at its median */
  base: number;
  baseValues: ReefValues;
  rows: TornadoRow[];
}

export interface SensitivityRequest {
  scenario: ReefScenario;
  options: EngineOptions;
  atmosphere: Atmosphere;
  psiOverride?: number | null;
}

/** 1 − Σ of the active, non-Dirichlet (fixed) members of a share group, ≥ 0: what the Dirichlet shares fill. */
function shareRemainder(s: ReefScenario, group: string, v: ReefValues, active: ReadonlySet<string>): number {
  let fixed = 0;
  for (const q of s.params) if (active.has(q.id) && q.dist.kind !== 'dirichlet' && shareGroupOf(q) === group) fixed += v[q.id];
  return Math.max(0, 1 - fixed);
}

/**
 * Medians of all active, non-fixed parameters. Dirichlet shares are rescaled to fill their group's remainder (1 − Σ of
 * the fixed members; 1 when none is fixed), as in the sampler.
 */
export function medianValues(s: ReefScenario): ReefValues {
  const v = paramValues(s.params);
  const active = new Set(activeParamIds(s));
  const groups = new Map<string, string[]>();
  for (const p of s.params) {
    if (!active.has(p.id) || p.dist.kind === 'fixed') continue;
    v[p.id] = quantileOf(p, 0.5, s.params);
    if (p.dist.kind === 'dirichlet') groups.set(p.dist.group, [...(groups.get(p.dist.group) ?? []), p.id]);
  }
  for (const [group, ids] of groups) {
    const target = shareRemainder(s, group, v, active);
    const tot = ids.reduce((a, id) => a + v[id], 0);
    if (tot > 0) for (const id of ids) v[id] *= target / tot;
  }
  return v;
}

function evaluate(req: SensitivityRequest, values: ReefValues, target: string): number {
  const r = runReefModel({ scenario: req.scenario, options: req.options, atmosphere: req.atmosphere, values, psiOverride: req.psiOverride, detail: false });
  return extractOutputs(r)[target];
}

/** One-at-a-time tornado (p10 → p90 by default). */
export function tornado(req: SensitivityRequest, target = 'L4', pLow = 0.1, pHigh = 0.9): TornadoResult {
  if (!OUTPUTS.some((o) => o.key === target)) throw new Error(`Unknown output "${target}".`);
  const s = req.scenario;
  const baseValues = medianValues(s);
  const base = evaluate(req, baseValues, target);
  const active = new Set(activeParamIds(s));
  const rows: TornadoRow[] = [];
  for (const p of s.params) {
    if (!active.has(p.id) || p.dist.kind === 'fixed') continue;
    const at = (q: number): { value: number; values: ReefValues } => {
      let x = quantileOf(p, q, s.params);
      const values = { ...baseValues, [p.id]: x };
      if (p.dist.kind === 'dirichlet') {
        const group = p.dist.group;
        // the Dirichlet shares fill the remainder left by the group's fixed members (as in the sampler)
        const target = shareRemainder(s, group, baseValues, active);
        x *= target;
        values[p.id] = x;
        const others = s.params.filter((o) => o.id !== p.id && o.dist.kind === 'dirichlet' && o.dist.group === group && active.has(o.id));
        const rest = others.reduce((a, o) => a + baseValues[o.id], 0);
        for (const o of others) values[o.id] = rest > 0 ? (baseValues[o.id] * (target - x)) / rest : (target - x) / others.length;
      }
      return { value: x, values };
    };
    const lo = at(pLow);
    const hi = at(pHigh);
    let lowOutput = NaN;
    let highOutput = NaN;
    let error: string | undefined;
    try {
      lowOutput = evaluate(req, lo.values, target);
      highOutput = evaluate(req, hi.values, target);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
    rows.push({
      paramId: p.id,
      label: p.label,
      unit: p.unit,
      lowValue: lo.value,
      highValue: hi.value,
      lowOutput,
      highOutput,
      swing: Math.abs(highOutput - lowOutput),
      signChange: Math.sign(lowOutput) !== Math.sign(highOutput) && lowOutput !== 0 && highOutput !== 0,
      error,
    });
  }
  rows.sort((a, b) => (Number.isNaN(a.swing) ? 1 : Number.isNaN(b.swing) ? -1 : b.swing - a.swing));
  return { target, pLow, pHigh, base, baseValues, rows };
}

export interface SignFlipRow {
  paramId: string;
  label: string;
  /** P(net removal > 0) for draws with the parameter in its bottom / top quintile */
  pRemovalBottom: number;
  pRemovalTop: number;
  nBottom: number;
  nTop: number;
  /** pRemovalTop − pRemovalBottom */
  difference: number;
  /** the two probabilities lie on opposite sides of 0.5 */
  flips: boolean;
}

/** Sign-flip table from the Monte Carlo draws (sorted by |difference|). */
export function signFlipTable(mc: MonteCarloResult, target = 'L4', scenario?: ReefScenario): SignFlipRow[] {
  const def = OUTPUTS.find((o) => o.key === target);
  if (!def) throw new Error(`Unknown output "${target}".`);
  const sign = def.removalSign ?? 1;
  const y = mc.outputs[target];
  const rows: SignFlipRow[] = [];
  for (const id of mc.paramIds) {
    const x = mc.inputs[id];
    const finite: number[] = [];
    for (let i = 0; i < x.length; i++) if (Number.isFinite(x[i]) && Number.isFinite(y[i])) finite.push(i);
    const sorted = finite.map((i) => x[i]).sort((a, b) => a - b);
    if (sorted.length < 5 || sorted[0] === sorted[sorted.length - 1]) continue;
    const q20 = quantileSorted(sorted, 0.2);
    const q80 = quantileSorted(sorted, 0.8);
    let nB = 0;
    let rB = 0;
    let nT = 0;
    let rT = 0;
    for (const i of finite) {
      const removal = sign * y[i] > 0;
      if (x[i] <= q20) {
        nB++;
        if (removal) rB++;
      }
      if (x[i] >= q80) {
        nT++;
        if (removal) rT++;
      }
    }
    const pB = nB ? rB / nB : NaN;
    const pT = nT ? rT / nT : NaN;
    rows.push({
      paramId: id,
      label: scenario ? getParam(scenario.params, id).label : id,
      pRemovalBottom: pB,
      pRemovalTop: pT,
      nBottom: nB,
      nTop: nT,
      difference: pT - pB,
      flips: (pB > 0.5 && pT < 0.5) || (pB < 0.5 && pT > 0.5),
    });
  }
  return rows.sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));
}
