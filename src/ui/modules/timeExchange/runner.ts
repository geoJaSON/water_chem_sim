/**
 * Jobs for the Time & exchange tab: a single run (box model + counterfactual twin, then the derived read-outs) or a
 * flushing comparison (the same scenario at several residence times). Pure TS: executed in a Web Worker
 * (./box.worker.ts) or, where workers are unavailable, on the main thread one sub-run at a time.
 */
import { runBox, type BoxConfig, type BoxResult } from '../../../models/box';
import { analyzeRun, basisFactor, linearRealizedFraction, shareOf, tauSummary, type FractionSummary, type RunAnalysis } from './analysis';

export type RunJob =
  | { kind: 'single'; config: BoxConfig }
  | { kind: 'sweep'; config: BoxConfig; residenceTimes: number[] };

export interface JobProgress {
  /** sub-runs finished */
  done: number;
  total: number;
  label: string;
}

export interface SingleOutcome {
  kind: 'single';
  result: BoxResult;
  analysis: RunAnalysis;
}

export interface SweepSummary {
  residenceTime: number;
  /** rate-averaged τ_eq of the counterfactual water, days */
  tauEq: number;
  local: number;
  exported: number;
  inBox: number;
  committed: number;
  /** local / (local + exported) at the end of the run */
  split: FractionSummary;
  /** τ_res / (τ_res + τ_eq): assumes the background water is at air equilibrium */
  linear: number;
  /** ψ_in/ψ_eq-type factor of the background water at t = 0 (analysis basisFactor) */
  basisFactor: number;
  /** basisFactor·τ_res/(τ_res + τ_eq): linear expectation for the background water as it is */
  linearInSitu: number;
  downstreamRealizedByEnd: number | null;
  downstreamUnrealized: number | null;
  closureMaxRelative: number;
  warnings: string[];
  times: number[];
  /** local / (local + exported) over time */
  splitSeries: number[];
}

export interface SweepItem {
  residenceTime: number;
  summary: SweepSummary | null;
  error: string | null;
}

export interface SweepOutcome {
  kind: 'sweep';
  base: BoxConfig;
  items: SweepItem[];
}

export type JobOutcome = SingleOutcome | SweepOutcome;

export function describeJobError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Summary of one run of a flushing comparison. */
export function summarizeForSweep(r: BoxResult): SweepSummary {
  const a = r.attributable;
  const last = r.times.length - 1;
  const local = a.cumulativeCO2Flux[last];
  const exported = a.cumulativeExportPotential[last];
  const inBox = a.boxPotential[last];
  const tau = tauSummary(r).mean;
  const rows = [r.closure.run.carbon, r.closure.run.alkalinity, r.closure.counterfactual.carbon, r.closure.counterfactual.alkalinity];
  const linear = linearRealizedFraction(r.config.residenceTime, tau);
  const basis = basisFactor(r);
  return {
    residenceTime: r.config.residenceTime,
    tauEq: tau,
    local,
    exported,
    inBox,
    committed: a.potentialBudget[last],
    split: shareOf(local, [exported]),
    linear,
    basisFactor: basis,
    linearInSitu: Number.isFinite(r.config.residenceTime) && linear > 0 ? basis * linear : linear,
    downstreamRealizedByEnd: r.totals.downstream ? r.totals.downstream.realizedByEnd : null,
    downstreamUnrealized: r.totals.downstream ? r.totals.downstream.committedUnrealized : null,
    closureMaxRelative: Math.max(...rows.map((c) => c.relative)),
    warnings: r.warnings,
    times: r.times,
    splitSeries: a.cumulativeCO2Flux.map((l, i) => {
      const f = shareOf(l, [a.cumulativeExportPotential[i]]);
      return f.value === null || f.mixedSigns ? Number.NaN : f.value;
    }),
  };
}

/** Number of sub-runs in a job (for progress). */
export function jobSize(job: RunJob): number {
  return job.kind === 'single' ? 1 : job.residenceTimes.length;
}

/** Run one sub-run of a job (index i). Separate so a main-thread fallback can yield between sub-runs. */
export function runSweepItem(job: Extract<RunJob, { kind: 'sweep' }>, i: number): SweepItem {
  const tres = job.residenceTimes[i];
  try {
    const r = runBox({ ...job.config, residenceTime: tres });
    return { residenceTime: tres, summary: summarizeForSweep(r), error: null };
  } catch (e) {
    return { residenceTime: tres, summary: null, error: describeJobError(e) };
  }
}

export function runSingle(config: BoxConfig): SingleOutcome {
  const result = runBox(config);
  return { kind: 'single', result, analysis: analyzeRun(result) };
}

/** Execute a whole job synchronously, reporting progress before each sub-run. */
export function executeJob(job: RunJob, onProgress?: (p: JobProgress) => void): JobOutcome {
  if (job.kind === 'single') {
    onProgress?.({ done: 0, total: 1, label: 'Run and counterfactual twin' });
    return runSingle(job.config);
  }
  const items: SweepItem[] = [];
  for (let i = 0; i < job.residenceTimes.length; i++) {
    onProgress?.({ done: i, total: job.residenceTimes.length, label: `τ_res = ${job.residenceTimes[i]} d` });
    items.push(runSweepItem(job, i));
  }
  return { kind: 'sweep', base: job.config, items };
}
