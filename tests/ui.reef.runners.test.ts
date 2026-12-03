/**
 * Reef model tab, background-job logic (src/ui/modules/reef/runners.ts, jobs.ts): the main-thread Monte Carlo fallback
 * gives exactly the science core's numbers (runMonteCarlo, sensitivity.ts) and can be cancelled between chunks; the
 * box-model job used by the tab's worker returns runReefBoxes' ledgers unchanged.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { reefPreset, runMonteCarlo, runReefBoxes, signFlipTable, spearmanSensitivity, tornado } from '../src/models/reef';
import { executeBoxJob } from '../src/ui/modules/reef/jobs';
import { runMonteCarloChunked, SENSITIVITY_TARGETS } from '../src/ui/modules/reef/runners';

const ATM = { xCO2: 420, pressureAtm: 1 };
const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;

describe('main-thread Monte Carlo fallback', () => {
  const scenario = reefPreset('tomasetti2023-sr2');
  const req = { scenario, options: T23, atmosphere: ATM, draws: 80, seed: 9, psiOverride: 0.71 };

  it('equals runMonteCarlo and the core sensitivity functions, with progress', async () => {
    const progress: number[] = [];
    const out = await runMonteCarloChunked(req, { onProgress: (d) => progress.push(d), chunk: 30 });
    expect(out).not.toBeNull();
    const ref = runMonteCarlo(req);
    for (const k of ref.outputKeys) expect(Array.from(out!.result.outputs[k])).toEqual(Array.from(ref.outputs[k]));
    for (const id of ref.paramIds) expect(Array.from(out!.result.inputs[id])).toEqual(Array.from(ref.inputs[id]));
    expect(progress).toEqual([30, 60, 80]);
    for (const t of SENSITIVITY_TARGETS) {
      expect(out!.spearman[t]).toEqual(spearmanSensitivity(ref, t, scenario));
      expect(out!.signFlip[t]).toEqual(signFlipTable(ref, t, scenario));
      expect(out!.tornado[t]).toEqual(tornado({ scenario, options: T23, atmosphere: ATM, psiOverride: 0.71 }, t));
    }
  });

  it('stops between chunks when cancelled', async () => {
    let calls = 0;
    const out = await runMonteCarloChunked(req, { cancelled: () => ++calls > 2, chunk: 10 });
    expect(out).toBeNull();
  });
});

describe('box-model job', () => {
  it('returns runReefBoxes’ ledgers (spin-up option passed through)', () => {
    const scenario = reefPreset('tomasetti2023-sr1');
    const input = { scenario, options: T23, atmosphere: ATM };
    const tc = executeBoxJob({ kind: 'box', input, options: { spinUpYears: 2 } });
    const ref = runReefBoxes(input, { spinUpYears: 2 });
    expect(tc.spinUpYears).toBe(2);
    expect(tc.box).toEqual(ref.box);
    expect(tc.linear).toEqual(ref.linear);
    expect(tc.difference).toEqual(ref.difference);
    expect(tc.times).toEqual(ref.incremental.times);
  });
});
