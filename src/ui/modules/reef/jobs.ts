/**
 * Background jobs of the Reef model tab (besides the Monte Carlo, which runs in the science core's own worker,
 * src/models/reef/worker.ts): the deterministic box-model time course (runReefBoxes: a reef box and a control box under
 * the same forcing, src/models/box.ts). Pure TS: executed in ./box.worker.ts or, without workers, on the main thread.
 *
 * The time course is reduced to the series the tab draws (the full BoxResult is not sent back). Per-m²-of-reef
 * cumulative ledgers follow the same definitions as runReefBoxes (reef − control, ÷ area fraction, from the start of
 * the reported year), so at the end of the year they equal its box ledger.
 */
import { runReefBoxes, type ReefBoxLedger, type ReefBoxOptions, type ReefBoxResult, type ReefModelInput } from '../../../models/reef';

export interface TimeCourse {
  /** whole run (spin-up + reported year), days */
  times: number[];
  yearStart: number;
  yearEnd: number;
  spinUpYears: number;
  /** the spin-up is the model default (autoSpinUpYears from τ_res), not a requested number of years */
  spinUpAuto: boolean;
  /** share of the start-up transient left in the reported year, e^(−spin-up·365.25/τ_res) (NaN for a closed box) */
  spinUpTransient: number;
  areaFraction: number;
  /** absolute box-water pCO₂ (µatm), reef box and control box */
  pCO2Reef: number[];
  pCO2Control: number[];
  /** reef − control in the box water (per kg of BOX water, diluted by the area fraction) */
  dTA: number[];
  dDIC: number[];
  dpCO2: number[];
  dpH: number[];
  dOmegaCalcite: number[];
  /** incremental air–sea CO₂ flux, mmol m⁻² d⁻¹ per m² of REEF, + = into the water (removal) */
  flux: number[];
  /** reported year, mol C m⁻² of reef since its start, + = removal */
  year: { times: number[]; local: number[]; exported: number[]; inBox: number[]; committed: number[] };
  box: ReefBoxLedger;
  linear: ReefBoxResult['linear'];
  difference: ReefBoxResult['difference'];
  /** largest |cumulative − runReefBoxes ledger| at the end of the year (consistency check, mol C m⁻²) */
  consistency: number;
  warnings: string[];
}

/** Reduce a runReefBoxes result to the series the tab shows. */
export function summarizeBoxRun(r: ReefBoxResult): TimeCourse {
  const f = r.areaFraction;
  const i0 = r.yearStart;
  const i1 = r.yearEnd;
  const reef = r.reef.run;
  const ctrl = r.control.run;
  const M = r.reef.massPerArea;
  const dExp = reef.cumulativeExportPotential.map((x, i) => x - ctrl.cumulativeExportPotential[i]);
  const dPot = reef.potentialUptake.map((p, i) => (M * (p - ctrl.potentialUptake[i])) / 1e6);
  const cum = r.incremental.cumulativeCO2Flux;
  const times: number[] = [];
  const local: number[] = [];
  const exported: number[] = [];
  const inBox: number[] = [];
  const committed: number[] = [];
  for (let i = i0; i <= i1; i++) {
    const l = cum[i] - cum[i0];
    const e = (dExp[i] - dExp[i0]) / f;
    const b = (dPot[i] - dPot[i0]) / f;
    times.push(r.incremental.times[i]);
    local.push(l);
    exported.push(e);
    inBox.push(b);
    committed.push(l + e + b);
  }
  const last = local.length - 1;
  const consistency = Math.max(
    Math.abs(local[last] - r.box.L3),
    Math.abs(exported[last] - r.box.L5),
    Math.abs(inBox[last] - r.box.boxPotentialChange),
    Math.abs(committed[last] - r.box.L4),
  );
  return {
    times: [...r.incremental.times],
    yearStart: i0,
    yearEnd: i1,
    spinUpYears: r.spinUpYears,
    spinUpAuto: r.spinUpAuto,
    spinUpTransient: r.spinUpTransient,
    areaFraction: f,
    pCO2Reef: [...reef.pCO2],
    pCO2Control: [...ctrl.pCO2],
    dTA: [...r.incremental.alkalinity],
    dDIC: [...r.incremental.dic],
    dpCO2: [...r.incremental.pCO2],
    dpH: [...r.incremental.pH],
    dOmegaCalcite: [...r.incremental.omegaCalcite],
    flux: [...r.incremental.co2Flux],
    year: { times, local, exported, inBox, committed },
    box: r.box,
    linear: r.linear,
    difference: r.difference,
    consistency,
    warnings: r.warnings,
  };
}

export interface BoxJob {
  kind: 'box';
  input: ReefModelInput;
  options: ReefBoxOptions;
}

export interface JobRequest {
  id: number;
  job: BoxJob;
}

export type JobResponse = { id: number; type: 'done'; timeCourse: TimeCourse } | { id: number; type: 'error'; message: string };

export function describeJobError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function executeBoxJob(job: BoxJob): TimeCourse {
  return summarizeBoxRun(runReefBoxes(job.input, job.options));
}
