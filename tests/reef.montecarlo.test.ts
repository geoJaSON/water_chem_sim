/**
 * Reef Monte Carlo and sensitivity (src/models/reef/montecarlo.ts, sensitivity.ts, worker.ts):
 *  - reproducible with a fixed seed; chunked runs (as in the worker) equal the synchronous run; the worker message
 *    protocol (run / progress / result / cancel) with a stubbed worker scope returns identical numbers;
 *  - ψ is recomputed in every draw (it varies with the sampled water, it is never a parameter);
 *  - Gaussian copula (N, G_ind), Dirichlet pathway shares, joint per-reef bootstrap of Fodrie's (B_inorg, B_org);
 *  - summaries (percentiles, P(net removal > 0) with each ledger's sign), Spearman ranking, tornado, sign-flip table;
 *  - timing of 2000 draws (reported).
 */
import { afterAll, describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { fodrieReefs } from '../src/data/fodrie2017';
import {
  createMonteCarloRun,
  createRng,
  createSampler,
  medianValues,
  reefPreset,
  runMonteCarlo,
  runReefModel,
  samplingProblems,
  scenarioEngineOptions,
  signFlipTable,
  spearman,
  spearmanSensitivity,
  tornado,
  withOverrides,
  type MonteCarloResult,
  type ReefScenario,
  type ReefWorkerRequest,
  type ReefWorkerResponse,
} from '../src/models/reef';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };
const timings: string[] = [];

function sameOutputs(a: MonteCarloResult, b: MonteCarloResult): number {
  let maxDiff = 0;
  for (const k of a.outputKeys) {
    for (let i = 0; i < a.draws; i++) {
      const x = a.outputs[k][i];
      const y = b.outputs[k][i];
      if (Number.isNaN(x) && Number.isNaN(y)) continue;
      maxDiff = Math.max(maxDiff, Math.abs(x - y));
    }
  }
  return maxDiff;
}

afterAll(() => {
  for (const t of timings) process.stderr.write(`${t}\n`);
});

describe('reproducibility', () => {
  const s = reefPreset('tomasetti2023-sr1');
  const req = { scenario: s, options: T23, atmosphere: ATM, draws: 150, seed: 11 };

  it('same seed → identical draws and outputs; another seed differs', () => {
    const a = runMonteCarlo(req);
    const b = runMonteCarlo(req);
    const c = runMonteCarlo({ ...req, seed: 12 });
    expect(sameOutputs(a, b)).toBe(0);
    for (const id of a.paramIds) expect(Array.from(a.inputs[id])).toEqual(Array.from(b.inputs[id]));
    expect(Array.from(a.outputs.L4)).not.toEqual(Array.from(c.outputs.L4));
    expect(a.failed).toBe(0);
  });

  it('chunked runs (as in the worker) equal the synchronous run', () => {
    const run = createMonteCarloRun(req);
    while (run.done < run.total) run.step(37);
    expect(sameOutputs(run.result(), runMonteCarlo(req))).toBe(0);
  });

  it('worker protocol: progress, result identical to runMonteCarlo, and cancellation', async () => {
    const posted: ReefWorkerResponse[] = [];
    let resolveDone: () => void = () => {};
    let done = new Promise<void>((r) => (resolveDone = r));
    const scope: { onmessage: ((e: { data: ReefWorkerRequest }) => void) | null; postMessage(m: ReefWorkerResponse): void } = {
      onmessage: null,
      postMessage(m) {
        posted.push(m);
        if (m.type !== 'progress') resolveDone();
      },
    };
    (globalThis as unknown as { self: unknown }).self = scope;
    await import('../src/models/reef/worker');
    expect(typeof scope.onmessage).toBe('function');
    scope.onmessage!({ data: { type: 'run', id: 'a', request: req, chunkSize: 40, sensitivity: { targets: ['L4'], tornado: true } } });
    await done;
    const result = posted.find((m) => m.type === 'result');
    expect(result && result.type === 'result').toBe(true);
    if (!result || result.type !== 'result') return;
    expect(posted.filter((m) => m.type === 'progress').map((m) => (m.type === 'progress' ? m.done : 0))).toEqual([40, 80, 120, 150]);
    expect(sameOutputs(result.result, runMonteCarlo(req))).toBe(0);
    expect(result.spearman.L4.length).toBe(result.result.paramIds.length);
    expect(result.tornado.L4.rows.length).toBeGreaterThan(10);
    // cancellation
    posted.length = 0;
    done = new Promise<void>((r) => (resolveDone = r));
    scope.onmessage!({ data: { type: 'run', id: 'b', request: { ...req, draws: 5000 }, chunkSize: 10 } });
    scope.onmessage!({ data: { type: 'cancel', id: 'b' } });
    await done;
    const last = posted[posted.length - 1];
    expect(last.type).toBe('cancelled');
  });
});

describe('sampling', () => {
  it('ψ is recomputed in every draw from the sampled water (and is not a parameter)', () => {
    const s = reefPreset('fodrie2017-intertidal');
    const mc = runMonteCarlo({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM, draws: 200, seed: 5 });
    expect(mc.paramIds).not.toContain('psi');
    expect(mc.summary.psi.sd).toBeGreaterThan(0.01);
    // within the synthesis range for estuarine water at ≈420 µatm (B4: 0.638–0.894) widened by the T cycle
    expect(mc.summary.psi.min).toBeGreaterThan(0.55);
    expect(mc.summary.psi.max).toBeLessThan(0.95);
  });

  it('Gaussian copula: Spearman(N, G_ind) ≈ (6/π)·asin(ρ/2)', () => {
    const base = reefPreset('tomasetti2023-sr1');
    for (const rho of [0, 0.8]) {
      const s: ReefScenario = { ...base, params: withOverrides(base.params, { rho_NG: { value: rho, dist: { kind: 'fixed' } } }) };
      const sampler = createSampler(s, createRng(99));
      const n = 4000;
      const N: number[] = [];
      const G: number[] = [];
      for (let i = 0; i < n; i++) {
        const v = sampler.next();
        N.push(v.N);
        G.push(v.G_ind);
      }
      expect(Math.abs(spearman(N, G) - (6 / Math.PI) * Math.asin(rho / 2))).toBeLessThan(0.035);
      // marginals keep their published mean and SD (lognormal)
      const mean = N.reduce((a, b) => a + b, 0) / n;
      expect(Math.abs(mean - 1028) / 1028).toBeLessThan(0.02);
    }
  });

  it('Dirichlet pathway shares sum to 1 with mean 1/3', () => {
    const sampler = createSampler(reefPreset('tomasetti2023-sr1'), createRng(3));
    let sumAer = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      const v = sampler.next();
      expect(v.w_aer + v.w_den + v.w_SR).toBeCloseTo(1, 12);
      expect(v.mac_resp + v.mac_exp + v.mac_bur).toBeCloseTo(1, 12);
      sumAer += v.w_aer;
    }
    expect(Math.abs(sumAer / n - 1 / 3)).toBeLessThan(0.02);
  });

  it('Fodrie bootstrap draws whole reefs (joint B_inorg, B_org), or means of n reefs when resampled', () => {
    const s = reefPreset('fodrie2017-intertidal');
    const reefs = fodrieReefs('intertidal');
    const sampler = createSampler(s, createRng(1));
    for (let i = 0; i < 200; i++) {
      const v = sampler.next();
      expect(reefs.some((r) => r.bInorg === v.B_inorg && r.bOrg === v.B_org)).toBe(true);
    }
    const resampled: ReefScenario = {
      ...s,
      params: s.params.map((p) => (p.dist.kind === 'empirical' ? { ...p, dist: { ...p.dist, resample: reefs.length } } : p)),
    };
    const m = createSampler(resampled, createRng(1));
    const draws = Array.from({ length: 2000 }, () => m.next().B_inorg);
    const meanOfMeans = draws.reduce((a, b) => a + b, 0) / draws.length;
    const settingMean = reefs.reduce((a, r) => a + r.bInorg, 0) / reefs.length; // 15.179 (Dryad)
    expect(Math.abs(meanOfMeans - settingMean)).toBeLessThan(0.3);
    expect(Math.min(...draws)).toBeGreaterThanOrEqual(Math.min(...reefs.map((r) => r.bInorg)));
  });

  it('a fixed share keeps its value; the drawn shares fill the remainder (pathways and macroalgal fates)', () => {
    const base = reefPreset('tomasetti2023-sr1');
    const fix = (s: ReefScenario, o: Record<string, number>) => ({
      ...s,
      params: withOverrides(s.params, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v, dist: { kind: 'fixed' as const } }]))),
    });
    const s = fix(base, { mac_bur: 0.5, w_aer: 0.5, P_mac: 0.05 });
    expect(samplingProblems(s)).toEqual([]);
    const sampler = createSampler(s, createRng(1));
    for (let i = 0; i < 200; i++) {
      const v = sampler.next();
      expect(v.mac_bur).toBe(0.5);
      expect(v.w_aer).toBe(0.5);
      expect(v.mac_resp + v.mac_exp + v.mac_bur).toBeCloseTo(1, 12);
      expect(v.w_aer + v.w_den + v.w_SR).toBeCloseTo(1, 12);
      if (i < 20) {
        const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM, values: v });
        expect(r.L1.macroalgalBuried + r.L1.macroalgalExported).toBeLessThanOrEqual(r.L1.macroalgalNPP * (1 + 1e-12));
        expect(r.L1.macroalgalBuried / r.L1.macroalgalNPP).toBeCloseTo(0.5, 12);
        expect(r.warnings.some((w) => w.includes('normalised to 1'))).toBe(false); // the effective w_aer is the fixed 0.5
      }
    }
    // medians and the tornado baseline follow the same rule
    const med = medianValues(s);
    expect(med.w_aer).toBe(0.5);
    expect(med.w_den + med.w_SR).toBeCloseTo(0.5, 12);
    expect(med.mac_resp + med.mac_exp).toBeCloseTo(0.5, 12);
    const t = tornado({ scenario: s, options: T23, atmosphere: ATM }, 'L4');
    const wDen = t.rows.find((r) => r.paramId === 'w_den')!;
    expect(wDen.highValue).toBeLessThanOrEqual(0.5);
    // the deterministic run (central values 0.5 + 1/3 + 1/3) applies the same rule: the fixed member keeps 0.5
    const det = runReefModel({ scenario: s, options: T23, atmosphere: ATM });
    expect(det.L1.macroalgalBuried / det.L1.macroalgalNPP).toBeCloseTo(0.5, 12);
    expect(det.warnings.some((w) => w.startsWith('Remineralisation pathway shares sum to 1.16667; f_aer = 0.5 kept its value'))).toBe(true);
    expect(det.warnings.some((w) => w.startsWith('Macroalgal fate shares (respired, exported, buried) sum to 1.16667; f_bur,mac = 0.5 kept'))).toBe(true);
    // effective pathway shares: the same run with the shares already filling the remainder gives the same ledger
    const filled = runReefModel({ scenario: s, options: T23, atmosphere: ATM, values: { w_den: 0.25, w_SR: 0.25, mac_resp: 0.25, mac_exp: 0.25 } });
    expect(filled.warnings.some((w) => w.includes('Remineralisation pathway shares'))).toBe(false);
    expect(det.atmospheric.L4).toBeCloseTo(filled.atmospheric.L4, 10);
    // fixed shares that leave no room for the drawn ones stop the sampler
    const bad = fix(base, { w_aer: 0.7, w_den: 0.6 });
    expect(samplingProblems(bad).map((p) => p.id)).toEqual(['w_den']);
    expect(() => createSampler(bad, createRng(1))).toThrow(/sum to 1\.3/);
  });

  it('macroalgal fate shares that do not sum to 1 are normalised by the model, with a warning', () => {
    const s = reefPreset('tomasetti2023-sr1');
    const r = runReefModel({ scenario: s, options: T23, atmosphere: ATM, values: { P_mac: 0.05, mac_resp: 0.381, mac_exp: 0.619, mac_bur: 0.5 } });
    expect(r.warnings.some((w) => w.startsWith('Macroalgal fate shares (respired, exported, buried) sum to 1.5'))).toBe(true);
    expect(r.L1.macroalgalBuried + r.L1.macroalgalExported).toBeLessThanOrEqual(r.L1.macroalgalNPP * (1 + 1e-12));
    expect(r.L1.macroalgalBuried / r.L1.macroalgalNPP).toBeCloseTo(0.5 / 1.5, 12);
  });

  it('members of a joint empirical group must share the resample count (else the draws and the tornado disagree)', () => {
    const s = reefPreset('fodrie2017-intertidal');
    const onOrgOnly: ReefScenario = {
      ...s,
      params: s.params.map((p) => (p.id === 'B_org' && p.dist.kind === 'empirical' ? { ...p, dist: { ...p.dist, resample: 7 } } : p)),
    };
    expect(samplingProblems(onOrgOnly).map((p) => p.id)).toEqual(['B_org']);
    expect(() => createSampler(onOrgOnly, createRng(1))).toThrow(/same "resample n"/);
    expect(() => runMonteCarlo({ scenario: onOrgOnly, options: scenarioEngineOptions(s), atmosphere: ATM, draws: 5, seed: 1 })).toThrow(/resample/);
  });

  it('only active, non-fixed parameters are sampled', () => {
    const chen = reefPreset('chen2025-oy2.0');
    const mc = runMonteCarlo({ scenario: chen, options: scenarioEngineOptions(chen), atmosphere: ATM, draws: 20, seed: 2 });
    for (const id of ['H', 'N', 'h', 'tau_res', 'k_diss', 'P_mac', 'B_inorg']) expect(mc.paramIds).not.toContain(id);
    expect(mc.paramIds).toContain('G_ind');
    expect(mc.summary.L5.max).toBe(0); // closed mesocosm
  });
});

describe('summaries and sensitivity (2000 draws, timed)', () => {
  const s = reefPreset('tomasetti2023-sr1');
  let mc: MonteCarloResult;

  it('2000 draws run and summarise (timing reported)', () => {
    const t0 = performance.now();
    mc = runMonteCarlo({ scenario: s, options: T23, atmosphere: ATM, draws: 2000, seed: 20261202 });
    const ms = performance.now() - t0;
    timings.push(`[reef Monte Carlo] 2000 draws, Shinnecock SR1 (${mc.paramIds.length} sampled parameters, 12 monthly engine states per draw): ${ms.toFixed(0)} ms (${(ms / 2000).toFixed(3)} ms per draw)`);
    expect(mc.draws).toBe(2000);
    expect(mc.failed).toBe(0);
    for (const k of ['L3', 'L4', 'L5', 'L7', 'L1.grossCalcification', 'fodrie.FFixed', 'psi']) {
      const q = mc.summary[k];
      expect(q.n).toBe(2000);
      expect(q.p2_5).toBeLessThanOrEqual(q.p25);
      expect(q.p25).toBeLessThanOrEqual(q.p50);
      expect(q.p50).toBeLessThanOrEqual(q.p75);
      expect(q.p75).toBeLessThanOrEqual(q.p97_5);
    }
    expect(mc.summary.L4.pRemoval).toBeCloseTo(mc.summary.L4.pPositive, 14);
    const negF = Array.from(mc.outputs['fodrie.FFixed']).filter((x) => x < 0).length / 2000;
    expect(mc.summary['fodrie.FFixed'].pRemoval).toBeCloseTo(negF, 14);
    expect(mc.summary['L1.grossCalcification'].pRemoval).toBeNull();
    expect(mc.elapsedMs).toBeLessThan(60000);
  });

  it('Spearman ranking: additional respiration pushes toward a source, biodeposition toward a sink', () => {
    const rows = spearmanSensitivity(mc, 'L4', s);
    const rho = (id: string) => rows.find((r) => r.paramId === id)!.rho;
    expect(rho('f_resp')).toBeLessThan(-0.2);
    expect(rho('b_dep')).toBeGreaterThan(0);
    expect(Math.abs(rows[0].rho)).toBeGreaterThanOrEqual(Math.abs(rows[rows.length - 1].rho) || 0);
    timings.push(`[reef Spearman, L4] top 5: ${rows.slice(0, 5).map((r) => `${r.paramId} ${r.rho.toFixed(2)}`).join(', ')}`);
  });

  it('sign-flip table: P(removal) by bottom vs top quintile', () => {
    const rows = signFlipTable(mc, 'L4', s);
    const fResp = rows.find((r) => r.paramId === 'f_resp')!;
    expect(fResp.pRemovalBottom).toBeGreaterThan(fResp.pRemovalTop);
    expect(fResp.nBottom).toBeGreaterThan(350);
    for (const r of rows) expect(r.flips).toBe((r.pRemovalBottom > 0.5 && r.pRemovalTop < 0.5) || (r.pRemovalBottom < 0.5 && r.pRemovalTop > 0.5));
    timings.push(`[reef sign-flip, L4] flipping parameters: ${rows.filter((r) => r.flips).map((r) => r.paramId).join(', ') || 'none'}; P(L4 > 0) = ${mc.summary.L4.pRemoval!.toFixed(3)}`);
  });

  it('one-at-a-time tornado (p10 → p90, others at medians)', () => {
    const t0 = performance.now();
    const t = tornado({ scenario: s, options: T23, atmosphere: ATM }, 'L4');
    timings.push(`[reef tornado, L4] ${t.rows.length} parameters in ${(performance.now() - t0).toFixed(0)} ms; top 3: ${t.rows.slice(0, 3).map((r) => `${r.paramId} ${r.swing.toFixed(1)}`).join(', ')}`);
    expect(Number.isFinite(t.base)).toBe(true);
    for (let i = 1; i < t.rows.length; i++) expect(t.rows[i - 1].swing).toBeGreaterThanOrEqual(t.rows[i].swing);
    const fResp = t.rows.find((r) => r.paramId === 'f_resp')!;
    expect(fResp.lowOutput).toBeGreaterThan(fResp.highOutput);
    // Dirichlet components keep the shares summing to 1 in the tornado baseline
    expect(t.baseValues.w_aer + t.baseValues.w_den + t.baseValues.w_SR).toBeCloseTo(1, 12);
  });
});
