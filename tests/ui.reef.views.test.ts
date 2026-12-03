/**
 * Reef model tab, display logic (src/ui/modules/reef/{units,views,jobs,anomalyModel}.ts): every number the tab shows is
 * a science-core output, selected, labelled and unit-converted without changing it:
 *   - units use the core's molar masses; per-reef totals = per m² × A_reef;
 *   - ledger rows equal the model's ledgers (+ = removal), the process bars sum to L4, stocks keep NaN where the mode
 *     does not model them; the ledger CSV labels are neutral and months outside a sampled series are "not measured";
 *   - the horizon sweep keeps L5b + L6 = L5; what is realised within a horizon is time-limited (≈ 42% of L4 within a
 *     week at SR1, not the steady split L3) and matches a numerical integration of the box;
 *   - Monte Carlo tables and sensitivity views select the right outputs and flag MISSING sign flips; the CSVs name the
 *     scenario the draws were made for;
 *   - the box-model summary ends on runReefBoxes' own ledger;
 *   - the anomaly tools reproduce the core's kernel, references and slopes.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import {
  M_C,
  M_CO2,
  YEAR_DAYS,
  reefPreset,
  runMonteCarlo,
  runReefBoxes,
  runReefModel,
  scenarioEngineOptions,
  signFlipTable,
  spearmanSensitivity,
  summarizeAnomalies,
  tomasettiAnomalies,
  tornado,
  transitTimeKernel,
  withOverrides,
  type ReefScenario,
} from '../src/models/reef';
import {
  contactTimes,
  currentSweep,
  defaultAnomalyState,
  defaultKernelDists,
  defaultKernelForm,
  isocapnicReference,
  kernelAt,
  kernelDistribution,
  kernelSpec,
  observed,
  parseKernelForm,
  sanitizeAnomalyState,
  scBase,
} from '../src/ui/modules/reef/anomalyModel';
import { summarizeBoxRun } from '../src/ui/modules/reef/jobs';
import { allUnits, basisFactor, inUnit, perReefKgCO2, sideOf } from '../src/ui/modules/reef/units';
import {
  breakdownBars,
  chemistryRows,
  deterministicCsv,
  drawsCsv,
  histogramOutputs,
  horizonSweep,
  influenceSummary,
  notMeasured,
  outsideRule,
  percentileCsv,
  percentileRows,
  realisedShareWithin,
  signFlipView,
  stockRows,
  termRows,
  tornadoView,
} from '../src/ui/modules/reef/views';

const ATM = { xCO2: 420, pressureAtm: 1 };
const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;

function run(id: string, psiOverride: number | null = null) {
  const scenario = reefPreset(id);
  const options = scenarioEngineOptions(scenario);
  return { scenario, options, r: runReefModel({ scenario, options, atmosphere: ATM, psiOverride }) };
}

describe('units', () => {
  it('converts with the core molar masses', () => {
    expect(inUnit(1, 'mol')).toBe(1);
    expect(inUnit(1, 'gC')).toBeCloseTo(M_C, 12);
    expect(inUnit(1, 'tCO2')).toBeCloseTo((M_CO2 * 1e4) / 1e6, 12);
    expect(allUnits(-2)).toEqual({ mol: -2, gC: inUnit(-2, 'gC'), tCO2: inUnit(-2, 'tCO2') });
    expect(perReefKgCO2(1, 50)).toBeCloseTo((50 * M_CO2) / 1000, 12);
    expect(basisFactor('footprint', 4)).toBe(1);
    expect(basisFactor('structure', 4)).toBe(4);
    expect(sideOf(0.5)).toBe('removal');
    expect(sideOf(-0.5)).toBe('release');
    expect(sideOf(1e-15)).toBe('none');
  });
});

describe('deterministic views', () => {
  it('ledger rows are the model ledgers, with the fixed-ψ row only when asked', () => {
    const { r } = run('tomasetti2023-sr1');
    const rows = chemistryRows(r);
    expect(rows.map((x) => x.id)).toEqual(['L4', 'L3', 'L5', 'L5b', 'L6', 'L7']);
    for (const row of rows) expect(row.value).toBe(r.atmospheric[row.id as 'L4']);
    const o = run('tomasetti2023-sr1', 0.6).r;
    const rowsO = chemistryRows(o);
    expect(rowsO[1].id).toBe('L4fixed');
    expect(rowsO[1].value).toBe(o.psiOverride!.atmospheric.L4);
    expect(rowsO[0].value).toBe(r.atmospheric.L4); // the computed ledger is unchanged by the override
  });

  it('process bars sum to L4; term rows carry the registry processes; whiskers come from the Monte Carlo', () => {
    for (const id of ['tomasetti2023-sr1', 'fodrie2017-fringing', 'chen2025-oy1.0']) {
      const { r } = run(id);
      const bars = breakdownBars(r, (x) => x);
      const sum = bars.reduce((a, b) => a + b.value, 0);
      expect(Math.abs(sum - r.atmospheric.L4)).toBeLessThan(1e-9 * Math.max(1, Math.abs(r.atmospheric.L4)));
      const terms = termRows(r);
      expect(terms.length).toBe(r.terms.length);
      for (const t of terms) expect(t.processes.length).toBeGreaterThan(0);
    }
    const { scenario, options, r } = run('tomasetti2023-sr1');
    const mc = runMonteCarlo({ scenario, options, atmosphere: ATM, draws: 40, seed: 3 });
    const bars = breakdownBars(r, (x) => 2 * x, mc.summary);
    const calc = bars.find((b) => b.id === 'calcification')!;
    expect(calc.lower).toBe(2 * mc.summary['L4.calcification'].p2_5);
    expect(calc.upper).toBe(2 * mc.summary['L4.calcification'].p97_5);
  });

  it('stocks: carbon rows convert, others keep their units, NaN marks what a mode does not model', () => {
    const sr1 = run('tomasetti2023-sr1').r;
    const mech = stockRows(sr1);
    expect(mech.find((s) => s.key === 'grossCalcification')!.value).toBeGreaterThan(0);
    expect(mech.find((s) => s.key === 'sulfurBuried')!.unit).toBe('mol S m⁻² yr⁻¹');
    // every L1 quantity has a row, with the model's own value
    expect(mech.map((s) => s.key).sort()).toEqual(Object.keys(sr1.L1).sort());
    for (const s of mech) expect(Object.is(s.value, sr1.L1[s.key])).toBe(true);
    // R_ind is a community flux: the oysters' share is labelled as attributed, the additional part as f_resp × that share
    expect(mech.find((s) => s.key === 'communityRespiration')!.label).toMatch(/community/);
    expect(mech.find((s) => s.key === 'oysterRespiration')!.value).toBeLessThanOrEqual(mech.find((s) => s.key === 'communityRespiration')!.value + 1e-12);
    expect(mech.find((s) => s.key === 'respiredAdditional')!.label).toMatch(/attributed to oysters/);
    // core mode books the new shell retained in the cores (G_core = B_inorg + L_core) as calcification
    const coreRun = run('fodrie2017-intertidal').r;
    const core = stockRows(coreRun);
    const gross = core.find((s) => s.key === 'grossCalcification')!;
    expect(gross.value).toBeGreaterThan(0);
    expect(gross.value).toBe(coreRun.L1.grossCalcification);
    expect(gross.label).toMatch(/G_core = B_inorg \+ L_core/);
    expect(core.find((s) => s.key === 'shellLoss')!.label).toMatch(/L_core/);
    expect(core.find((s) => s.key === 'biodeposition')!.value).toBeNaN();
    expect(core.find((s) => s.key === 'communityRespiration')!.value).toBeNaN();
    // REEF-7: no shell height for the Chen mesocosms, so no live-shell stock
    expect(stockRows(run('chen2025-oy2.0').r).find((s) => s.key === 'liveShellStock')!.value).toBeNaN();
  });

  it('realisation by horizon: the ledger columns keep L3 + L5 = L4 and L5b + L6 = L5; realised within a horizon grows with it', () => {
    const { scenario, options, r } = run('tomasetti2023-sr1');
    const rows = horizonSweep({ scenario, options, atmosphere: ATM }, r.values);
    expect(rows.length).toBe(7);
    for (const h of rows) {
      expect(Math.abs(h.L5b + h.L6 - h.L5)).toBeLessThan(1e-9);
      expect(h.L3).toBeCloseTo(r.atmospheric.L3, 12);
      expect(h.L4).toBeCloseTo(r.atmospheric.L4, 12);
      expect(h.realized).toBeCloseTo(h.localWithin + h.downstreamWithin, 12);
      expect(h.notRealized).toBeCloseTo(h.L4 - h.realized, 12);
      // nothing is realised locally beyond the ledger's steady split, nor downstream beyond its export
      expect(Math.abs(h.localWithin)).toBeLessThanOrEqual(Math.abs(h.L3) * (1 + 1e-12));
      expect(Math.abs(h.downstreamWithin)).toBeLessThanOrEqual(Math.abs(h.L5) * (1 + 1e-12));
    }
    for (let i = 1; i < rows.length; i++) {
      expect(Math.abs(rows[i].L5b)).toBeGreaterThanOrEqual(Math.abs(rows[i - 1].L5b) - 1e-12);
      expect(Math.abs(rows[i].realized)).toBeGreaterThanOrEqual(Math.abs(rows[i - 1].realized) - 1e-12);
      expect(Math.abs(rows[i].localWithin)).toBeGreaterThanOrEqual(Math.abs(rows[i - 1].localWithin) - 1e-12);
    }
    const h100 = rows.find((h) => h.id === '100y')!;
    expect(r.values.horizon).toBe(100);
    expect(h100.L5b).toBeCloseTo(r.atmospheric.L5b, 10);
    // after 1000 yr every local change is complete and every parcel has had its t_s at the surface: the ledger's split
    const h1000 = rows.find((h) => h.id === '1000y')!;
    expect(r.values.t_surface).toBeLessThan(1000 * YEAR_DAYS);
    expect(Math.abs(h1000.localWithin - h1000.L3)).toBeLessThan(1e-9 * Math.abs(h1000.L3));
    expect(Math.abs(h1000.downstreamWithin - h1000.L5b)).toBeLessThan(1e-9 * Math.max(1, Math.abs(h1000.L5b)));
  });

  it('REEF-10: one week after each change only about 40–46% of L4 is realised (not L3 in full)', () => {
    const { scenario, options, r } = run('tomasetti2023-sr1');
    const rows = horizonSweep({ scenario, options, atmosphere: ATM }, r.values);
    const w = rows.find((h) => h.id === '1w')!;
    const m = rows.find((h) => h.id === '1m')!;
    expect(w.fraction).toBeGreaterThan(0.4);
    expect(w.fraction).toBeLessThan(0.46);
    expect(w.fraction).toBeLessThanOrEqual(m.fraction);
    // the steady split alone (the old "realised" column) claims about twice as much
    expect((w.L3 + w.L5b) / w.L4).toBeGreaterThan(1.6 * w.fraction);
    // independent check of the local part: Σ_m L4_m·f_local,m·(1 − e^(−7(1/τ_eq,m + 1/τ_res)))
    let local = 0;
    for (const mo of r.months) local += r.atmospheric.monthly.L4[mo.index] * mo.fractionLocal * (1 - Math.exp(-7 * (1 / mo.tauEq + 1 / r.values.tau_res)));
    expect(w.localWithin).toBeCloseTo(local, 10);
  });

  it('REEF-10: the closed-form realisation matches a numerical integration of the box (pulse, export, t_s cap)', () => {
    const month = { tauEq: 9, tauDown: 25, fractionLocal: 40 / (40 + 9) };
    const tauRes = 40;
    const ts = 30;
    // explicit Euler of the box anomaly X, the exported anomaly by export time, each parcel at the surface ≤ t_s
    const dt = 0.005;
    const lam = 1 / month.tauEq + 1 / tauRes;
    const check = (t: number) => {
      let local = 0;
      let down = 0;
      for (let s = dt / 2; s < t; s += dt) {
        const X = Math.exp(-lam * s);
        local += (X / month.tauEq) * dt;
        const age = Math.min(t - s, ts);
        down += (X / tauRes) * (1 - Math.exp(-age / month.tauDown)) * dt;
      }
      const cf = realisedShareWithin(t, month, tauRes, ts);
      expect(cf.local).toBeCloseTo(local, 4);
      expect(cf.downstream).toBeCloseTo(down, 4);
    };
    for (const t of [3, 7, 30, 45, 200]) check(t);
    // limits: closed box (all local), no gas transfer in a closed box (nothing), μ = λ (stable), t → ∞
    const closed = realisedShareWithin(7, { tauEq: 10, tauDown: 10, fractionLocal: 1 }, Infinity, ts);
    expect(closed.local).toBeCloseTo(1 - Math.exp(-0.7), 14);
    expect(closed.downstream).toBe(0);
    expect(realisedShareWithin(7, { tauEq: Infinity, tauDown: 10, fractionLocal: 0 }, Infinity, ts)).toEqual({ local: 0, downstream: 0 });
    const eq = realisedShareWithin(20, { tauEq: 20, tauDown: 10, fractionLocal: 0.5 }, 20, Infinity);
    expect(Number.isFinite(eq.downstream)).toBe(true);
    expect(eq.downstream).toBeCloseTo(0.5 * 0.1 * (10 * (1 - Math.exp(-2)) - 20 * Math.exp(-2)), 12);
    const inf = realisedShareWithin(Infinity, month, tauRes, ts);
    expect(inf.local).toBeCloseTo(month.fractionLocal, 14);
    expect(inf.downstream).toBeCloseTo((1 - month.fractionLocal) * (1 - Math.exp(-ts / month.tauDown)), 14);
  });

  it('the ledger CSV carries the model values at full precision', () => {
    const { scenario, r } = run('fodrie2017-subtidal');
    const rows = deterministicCsv(r, scenario, { constants: 'x', atmosphere: '420 ppm', psiOverride: 'none' });
    const L4 = rows.find((row) => row[0] === 'atmospheric ledger' && String(row[1]).startsWith('L4 Committed'))!;
    expect(L4[2]).toBe(r.atmospheric.L4);
    const F = rows.find((row) => row[0] === 'Fodrie' && row[1] === 'F (psi fixed 0.6)')!;
    expect(F[2]).toBe(r.accounting.fodrie.FFixed);
  });

  it('NEUTRAL-13: the ledger CSV labels the team difference neutrally; shell provenance rows carry the accounting fields', () => {
    for (const id of ['tomasetti2023-sr1', 'team-template']) {
      const { scenario, r } = run(id);
      const rows = deterministicCsv(r, scenario, { constants: 'x', atmosphere: '420 ppm', psiOverride: 'none' });
      expect(rows.some((row) => row[1] === 'overstatement')).toBe(false);
      expect(rows.some((row) => /overstat/i.test(String(row[1])) || /overstat/i.test(String(row[4])))).toBe(false);
      const d = rows.find((row) => row[0] === 'team algorithm' && row[1] === 'credit minus atmospheric value')!;
      expect(d[2]).toBe(r.accounting.team.overstatement);
      const p = r.accounting.shellProvenance;
      const val = (item: string) => rows.find((row) => row[0] === 'shell provenance' && row[1] === item)![2];
      expect(val('cycle-view L4')).toBe(p.cycle);
      expect(val('live-shell dissolution')).toBe(p.liveShellCredit);
      expect(val('reef-formed cultch dissolution')).toBe(p.reefFormedCultchCredit);
      expect(val('imported cultch dissolution, net of counterfactual dissolution')).toBe(p.newAlkalinityCredit);
    }
  });

  it('the app’s own CSV text cells never start like a spreadsheet formula (no apostrophe from the csv.ts guard)', () => {
    const formulaLike = /^[=+\-@\t\r]/;
    for (const id of ['tomasetti2023-sr1', 'fodrie2017-fringing', 'chen2025-oy2.0']) {
      const { scenario, r } = run(id);
      const rows = deterministicCsv(r, scenario, { constants: 'x', atmosphere: '420 ppm', psiOverride: 'none' });
      const bad = rows.flat().filter((c): c is string => typeof c === 'string' && formulaLike.test(c) && !Number.isFinite(Number(c.trim())));
      expect(bad).toEqual([]);
      const signs = rows.filter((row) => String(row[4]).includes('removal')).map((row) => String(row[4]));
      expect(signs.some((s) => s.startsWith('positive = removal'))).toBe(true);
    }
  });

  it('REEF-6: months outside a sampled series are marked not measured (rows, CSV); parameterised water never is', () => {
    const chen = run('chen2025-oy2.0');
    const flagged = chen.r.months.filter((m) => notMeasured(m).length > 0).map((m) => m.label);
    for (const mo of ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Nov', 'Dec']) expect(flagged).toContain(mo);
    expect(notMeasured(chen.r.months[0])).toContain('T');
    expect(notMeasured(chen.r.months[6])).toEqual([]); // July: measured in situ and at equilibration
    expect(notMeasured(chen.r.months[8])).toContain('T_eq'); // September + lag lies after 6 Oct
    expect(outsideRule(chen.scenario)).toMatch(/last measured value is held/);
    const csv = deterministicCsv(chen.r, chen.scenario, { constants: 'x', atmosphere: '420 ppm', psiOverride: 'none' });
    const jan = csv.find((row) => row[0] === 'month' && row[1] === 'month 1 (Jan) temperature')!;
    expect(String(jan[4])).toMatch(/not measured/);
    const jul = csv.find((row) => row[0] === 'month' && row[1] === 'month 7 (Jul) temperature')!;
    expect(jul[4]).toBe('');
    const sr1 = run('tomasetti2023-sr1').r;
    expect(sr1.months.every((m) => notMeasured(m).length === 0)).toBe(true);
  });
});

describe('Monte Carlo and sensitivity views', () => {
  const scenario: ReefScenario = reefPreset('tomasetti2023-sr1');
  const mc = runMonteCarlo({ scenario, options: T23, atmosphere: ATM, draws: 60, seed: 5 });

  it('percentile rows: applicable outputs only, deterministic values attached', () => {
    const { rows, omitted } = percentileRows(mc);
    const keys = rows.map((r) => r.def.key);
    expect(keys).toContain('L4');
    expect(keys).toContain('fodrie.FFixed');
    expect(keys).not.toContain('L4.fixedPsi');
    expect(omitted).toContain('L4.netInorganic');
    expect(rows.find((r) => r.def.key === 'L4')!.summary).toBe(mc.summary.L4);
    expect(rows.find((r) => r.def.key === 'L4')!.deterministic).toBe(mc.deterministic.L4);
    expect(histogramOutputs(mc).map((d) => d.key)).toEqual(['L4', 'L3', 'L5b', 'L7', 'provenance.cycle', 'team.chemistryValue']);
    const csv = drawsCsv(mc);
    expect(csv.length).toBe(mc.draws + 1);
    expect(csv[0].length).toBe(1 + mc.paramIds.length + mc.outputKeys.length + 1);
    expect(csv[1][1 + mc.paramIds.length + mc.outputKeys.indexOf('L4')]).toBe(mc.outputs.L4[0]);
    // VALUI-10: both files name the scenario the draws were made for (not only the file name)
    expect(csv[0][csv[0].length - 1]).toBe('scenario');
    expect(csv[1][csv[1].length - 1]).toBe(mc.scenarioId);
    const pct = percentileCsv(rows, mc);
    const col = pct[0].indexOf('scenario');
    expect(col).toBeGreaterThan(0);
    expect(pct[1][col]).toBe(mc.scenarioId);
    expect(mc.scenarioId).toBe('tomasetti2023-sr1');
    // sign cells read 'positive = …' so the csv.ts formula guard never prefixes them with an apostrophe
    const signCol = pct[0].indexOf('removal_sign');
    for (const row of pct.slice(1)) expect(String(row[signCol])).toMatch(/^(positive = removal|positive = source \(Fodrie\)|not an atmospheric flux)$/);
  });

  it('sign-flip view marks only MISSING inputs that flip; tornado labels name MISSING inputs', () => {
    const flips = signFlipView(signFlipTable(mc, 'L4', scenario), scenario);
    for (const r of flips) {
      const p = scenario.params.find((x) => x.id === r.paramId)!;
      expect(r.missing).toBe(p.status === 'MA');
      expect(r.missingFlip).toBe(p.status === 'MA' && r.flips);
    }
    const t = tornado({ scenario, options: T23, atmosphere: ATM }, 'L4');
    const v = tornadoView(t, scenario, (x) => 10 * x);
    expect(v.base).toBe(10 * t.base);
    const fcf = v.rows.find((r) => r.paramId === 'f_cf')!;
    expect(fcf.label).toMatch(/MISSING/);
    const raw = t.rows.find((r) => r.paramId === 'f_cf')!;
    expect(fcf.low).toBe(10 * raw.lowOutput);
    const inf = influenceSummary(t, signFlipTable(mc, 'L4', scenario), scenario, 3);
    expect(inf.largest.length).toBe(3);
    expect(spearmanSensitivity(mc, 'L4', scenario).length).toBe(mc.paramIds.length);
  });
});

describe('box-model summary', () => {
  it('ends on runReefBoxes’ own ledger (closed and flushed boxes)', () => {
    for (const id of ['tomasetti2023-sr1', 'chen2025-oy0.5']) {
      const scenario = reefPreset(id);
      const options = scenarioEngineOptions(scenario);
      const r = runReefBoxes({ scenario, options, atmosphere: ATM });
      const tc = summarizeBoxRun(r);
      const n = tc.year.times.length;
      expect(n).toBe(r.yearEnd - r.yearStart + 1);
      expect(tc.consistency).toBeLessThan(1e-9 * Math.max(1, Math.abs(r.box.L4)));
      expect(tc.year.local[n - 1]).toBeCloseTo(r.box.L3, 9);
      expect(tc.year.committed[n - 1]).toBeCloseTo(r.box.L4, 9);
      expect(tc.year.local[0]).toBe(0);
      expect(tc.flux).toEqual(r.incremental.co2Flux);
      expect(tc.pCO2Reef.length).toBe(r.reef.times.length);
    }
  });
});

describe('anomaly tools', () => {
  it('the kernel form defaults to the SC means of Table 5 and reproduces the core kernel', () => {
    const f = defaultKernelForm();
    const p = parseKernelForm(f);
    expect(p.errors).toEqual({});
    const b = scBase();
    expect(p.input!.base.alkalinity).toBe(b.alkalinity);
    const k = kernelAt(p.input!, T23);
    const direct = transitTimeKernel({ ...p.input!, options: T23 });
    expect(k).toEqual(direct);
    expect(parseKernelForm({ ...f, current: '0' }).errors.current).toMatch(/> 0/);
    const sweep = currentSweep(p.input!, T23, 0.2, 20, 11);
    expect(sweep.u[0]).toBeCloseTo(0.2, 12);
    expect(sweep.u[10]).toBeCloseTo(20, 12);
    // ΔTA ∝ 1/u
    expect(sweep.dTA[0] / sweep.dTA[10]).toBeCloseTo(100, 8);
  });

  it('observed references are the median and the most negative pair; contact time = |ΔTA| / rate', () => {
    const obs = observed(T23);
    const pairs = tomasettiAnomalies(T23);
    expect(obs.summary).toEqual(summarizeAnomalies(pairs));
    expect(obs.references[0].dTA).toBe(obs.summary.medianDTA);
    expect(obs.references[1].dTA).toBe(Math.min(...pairs.map((p) => p.dTA)));
    const ct = contactTimes(24.8, obs.references);
    expect(ct[0].hours).toBeCloseTo(Math.abs(obs.summary.medianDTA) / 24.8, 12);
  });

  it('kernel distribution shares and the pCO₂-neutral reference slope', () => {
    const dists = defaultKernelDists(T23);
    const d = kernelDistribution(kernelSpec(dists, scBase(), T23), 300, 2, [{ label: 'x', dTA: -5 }]);
    let k = 0;
    for (const x of d.dTA) if (x <= -5) k++;
    expect(d.reach[0].share).toBe(k / 300);
    const iso = isocapnicReference(scBase(), ATM, T23);
    expect(iso.slope).toBeCloseTo(1 / iso.beta, 12);
    expect(iso.psi).toBeCloseTo(2 * iso.beta - 1, 12);
    expect(iso.psi).toBeGreaterThan(0.6);
    expect(iso.psi).toBeLessThan(0.75);
  });

  it('anomaly-tool inputs persist and invalid distributions fall back to the defaults', () => {
    const s = defaultAnomalyState();
    expect(sanitizeAnomalyState(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const bad = sanitizeAnomalyState({ ...s, dists: { G: { kind: 'uniform', min: 2, max: 1 } } });
    expect(bad.dists).toBeNull();
    const ok = sanitizeAnomalyState({ ...s, dists: { ...defaultKernelDists(T23), depth: { kind: 'uniform', min: 1, max: 2 } } });
    expect(ok.dists!.depth).toEqual({ kind: 'uniform', min: 1, max: 2 });
  });
});

describe('scenario edits flow through the views', () => {
  it('a counterfactual edit moves L4 in its documented direction', () => {
    const base = reefPreset('tomasetti2023-sr1');
    const lo = { ...base, params: withOverrides(base.params, { f_resp: { value: 0 } }) };
    const hi = { ...base, params: withOverrides(base.params, { f_resp: { value: 1 } }) };
    const a = chemistryRows(runReefModel({ scenario: lo, options: T23, atmosphere: ATM }))[0].value;
    const b = chemistryRows(runReefModel({ scenario: hi, options: T23, atmosphere: ATM }))[0].value;
    expect(b).toBeLessThan(a); // f_resp: towardSource
  });
});
