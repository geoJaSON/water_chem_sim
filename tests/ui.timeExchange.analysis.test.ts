/**
 * Time & exchange tab, read-outs (src/ui/modules/timeExchange/{analysis,runner}.ts):
 *   - the attributable ledger partitions exactly: committed = local + exported + in box, exported = downstream +
 *     deferred; the stored-carbon ledger books the calcified CaCO₃ (a stock, not an atmospheric removal);
 *   - a closed pulse releases ψ·G (process library, independent path) and the split of a small pulse in a flushed
 *     box approaches the linear expectation τ_res/(τ_res + τ_eq) (synthesis B5);
 *   - fractions are guarded (empty, cancelling and sign-mixed parts); rate-averaged τ;
 *   - K1/K2 status changes are detected from engine warnings: none at constant T/S, a validity change when T leaves
 *     the Lueker range, and a formulation change for messages of an automatic option;
 *   - jobs report progress and a flushing comparison returns one summary per residence time;
 *   - the horizon ledger reads exact values at Halloran's horizons whatever the output step (nothing before a
 *     release starts), and the downstream ledger at an output time does not depend on the step;
 *   - a background away from air equilibrium scales the linear share by ψ_in/ψ_eq (basisFactor, synthesis B4);
 *   - the CaCO₃ consistency check passes for a run and fails for a sign or unit error;
 *   - without air–sea CO₂ exchange τ_eq is infinite and the linear expectation 0;
 *   - the all-series CSV names the pH scale and carries the constants.
 */
import { describe, expect, it } from 'vitest';
import type { EngineOptions } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { runBox, type BoxConfig } from '../src/models/box';
import { applyProcess, chemistry, equilibrate, equilibriumDIC, makeWaterState, oxygenSaturation } from '../src/processes';
import {
  analyzeRun,
  caco3Check,
  detectK1K2Changes,
  horizonRows,
  isK1K2Message,
  linearRealizedFraction,
  normalizeMessage,
  rateAveragedTau,
  shareOf,
  valueAt,
} from '../src/ui/modules/timeExchange/analysis';
import { allSeriesRows } from '../src/ui/modules/timeExchange/exportRows';
import { buildBoxConfig, type ScenarioForm } from '../src/ui/modules/timeExchange/model';
import { loadPreset, SCENARIO_PRESETS } from '../src/ui/modules/timeExchange/presets';
import { executeJob, type JobProgress } from '../src/ui/modules/timeExchange/runner';

const OPTS: EngineOptions = CONSTANT_PRESETS.find((p) => p.id === 'seacarb_default')!.options;
const AIR = { xCO2: 420, pressureAtm: 1 };
const raw = makeWaterState({ temperature: 15, salinity: 35, alkalinity: 2300, dic: 2080, oxygen: oxygenSaturation(15, 35) });
const EQ = { ...raw, dic: equilibriumDIC(raw, AIR, OPTS) };

function pulseConfig(G: number, over: Partial<BoxConfig> = {}): BoxConfig {
  return {
    options: OPTS,
    initial: EQ,
    depth: 2,
    residenceTime: Infinity,
    atmosphere: { xCO2: AIR.xCO2, pressureAtm: 1 },
    wind: 6,
    gasTransfer: { method: 'wanninkhof2014' },
    duration: 150,
    outputStep: 0.5,
    processes: [{ processId: 'caco3_precipitation', rate: { kind: 'pulse', value: G / 0.1, start: 1, duration: 0.1 }, unit: 'umol/kg/d' }],
    ...over,
  };
}

describe('fractions and averages', () => {
  it('shareOf guards empty, cancelling and sign-mixed parts', () => {
    expect(shareOf(1, [3]).value).toBeCloseTo(0.25, 15);
    expect(shareOf(-1, [-3])).toMatchObject({ value: 0.25, mixedSigns: false });
    expect(shareOf(0, [0]).value).toBeNull();
    expect(shareOf(1, [-1]).value).toBeNull();
    expect(shareOf(2, [-1]).mixedSigns).toBe(true);
    expect(shareOf(-1, [1e-15]).mixedSigns).toBe(false);
  });

  it('linear expectation and rate-averaged τ', () => {
    expect(linearRealizedFraction(7, 21)).toBeCloseTo(0.25, 15);
    expect(linearRealizedFraction(Infinity, 21)).toBe(1);
    expect(linearRealizedFraction(7, Infinity)).toBe(0);
    // a closed box without air–sea exchange realises nothing
    expect(linearRealizedFraction(Infinity, Infinity)).toBe(0);
    expect(linearRealizedFraction(Infinity, Number.NaN)).toBeNaN();
    expect(rateAveragedTau([0, 1, 2], [10, 10, 10])).toBeCloseTo(10, 12);
    // half the time at τ = 10, half at τ = Infinity (no exchange): mean rate 0.05 → 20 d
    expect(rateAveragedTau([0, 1, 1, 2], [10, 10, Infinity, Infinity])).toBeCloseTo(20, 12);
    expect(valueAt([0, 1, 2], [0, 10, 30], 1.5)).toBe(20);
  });
});

describe('ledger of a run', () => {
  it('closed pulse: release = ψ·G (process library), ledgers partition exactly, CaCO₃ stock booked separately', () => {
    const G = 100;
    const r = runBox(pulseConfig(G));
    const a = analyzeRun(r);
    const n = r.times.length - 1;
    // independent path: closed-system calcification then full re-equilibration (Module 2)
    const after = applyProcess(EQ, 'caco3_precipitation', G, OPTS);
    const release = equilibrate(after, AIR, OPTS).uptake; // µmol/kg, negative
    const committed = (release * r.massPerArea) / 1e6;
    expect(a.ledger.committed[n]).toBeCloseTo(committed, 5);
    expect(a.ledger.local[n] / committed).toBeGreaterThan(0.99);
    for (let i = 0; i <= n; i++) {
      expect(a.ledger.committed[i]).toBeCloseTo(a.ledger.local[i] + a.ledger.exported[i] + a.ledger.inBox[i], 12);
    }
    expect(a.ledger.downstream).toBeNull();
    expect(a.kpis.linearExpectation).toBe(1);
    // committed per mol CaCO₃ = the finite-step ψ of the process library; ψ at equilibrium = engine ψ of the start water
    expect(a.kpis.committedPerCaCO3!).toBeCloseTo(-release / G, 5);
    expect(a.kpis.psiEquilibrium.start).toBeCloseTo(chemistry(EQ, OPTS).buffers.psi, 9);
    expect(a.kpis.maxPCO2Departure).toBeGreaterThan(0.3);
    expect(a.kpis.realizedOfCommitted.value!).toBeGreaterThan(0.99);
    // stored carbon: G µmol/kg of CaCO3 = +G·M mol C m⁻² in the CaCO₃ pool
    expect(a.stored).toHaveLength(1);
    expect(a.stored[0].pool).toBe('caco3');
    expect(a.stored[0].molC).toBeCloseTo((G * r.massPerArea) / 1e6, 9);
    expect(a.closure.maxRelative).toBeLessThan(1e-10);
    expect(a.constants.switched).toEqual([]);
    expect(a.constants.segments).toHaveLength(1);
    expect(a.constants.validity.changed).toBe(false);
    // horizons: a row per horizon inside the run plus the end
    expect(a.horizons.map((h) => h.label)).toEqual(['1 day', '1 week', '30 days', '3 months', 'End of run']);
    expect(a.horizons[4].seenByAir.value!).toBeGreaterThan(0.99);
    expect(a.horizons[1].seenByAir.value!).toBeLessThan(a.horizons[2].seenByAir.value!);
    // pCO2 of the twin equals the air (it starts at equilibrium and has no processes)
    expect(Math.abs(r.counterfactual.pCO2[n] - a.airPCO2[n])).toBeLessThan(1e-6);
  });

  it('flushed small pulse: split ≈ τ_res/(τ_res + τ_eq); exported = downstream + deferred', () => {
    const r = runBox(pulseConfig(2, { residenceTime: 7, receiving: { depth: 20, windSpeed: 7, timeAtSurface: 60 } }));
    const a = analyzeRun(r);
    const split = a.kpis.resolvedSplit.value!;
    expect(Math.abs(split - a.kpis.linearExpectation) / a.kpis.linearExpectation).toBeLessThan(0.03);
    for (let i = 0; i < r.times.length; i++) {
      expect(a.ledger.exported[i]).toBeCloseTo(a.ledger.downstream![i] + a.ledger.deferred![i], 14);
    }
    expect(a.closure.downstreamResidual!).toBeLessThan(1e-12);
    const h = horizonRows(r.times, a.ledger);
    expect(h[h.length - 1].t).toBe(150);
  });
});

describe('K1/K2 status during a run', () => {
  it('classifies engine messages', () => {
    expect(isK1K2Message('S = 15 outside the published range of Lueker et al. (2000) K1, K2 (T 2–35 °C, S 19–43).')).toBe(true);
    expect(isK1K2Message('T = 3 °C outside the published range of Perez & Fraga (1987) KF (T 9–33 °C, S 10–40).')).toBe(false);
    expect(normalizeMessage('T = 36.2 °C outside (T 2–35 °C)')).toBe(normalizeMessage('T = 37 °C outside (T 2–35 °C)'));
  });

  it('detects validity and formulation changes', () => {
    const times = [0, 1, 2, 3, 4];
    const none = detectK1K2Changes(times, () => [], false);
    expect(none.changed).toBe(false);
    const validity = detectK1K2Changes(
      times,
      (i) => (i >= 3 ? [`T = ${35 + i} °C outside the published range of Lueker et al. (2000) K1, K2 (T 2–35 °C, S 19–43).`] : []),
      false,
    );
    expect(validity).toMatchObject({ changed: true, formulationChange: false });
    expect(validity.segments.map((s) => [s.start, s.end])).toEqual([
      [0, 2],
      [3, 4],
    ]);
    const auto = detectK1K2Changes(
      times,
      (i) => [i < 2 ? 'Automatic K1, K2: Lueker et al. (2000) used.' : 'Automatic K1, K2: Millero (2010) used (S < 19).'],
      true,
    );
    expect(auto).toMatchObject({ changed: true, formulationChange: true, automaticOption: true });
  });

  // T cycles 22–38 °C: it leaves the Lueker et al. (2000) range (2–35 °C) for part of the run
  const hot = (options: EngineOptions) =>
    runBox(
      pulseConfig(10, {
        options,
        temperature: { kind: 'seasonal', mean: 30, amplitude: 8, peak: 20, period: 40 },
        initial: { ...EQ, temperature: 22 },
        duration: 40,
      }),
    );

  it('fixed Lueker constants: no switch, but a K1/K2 validity change', () => {
    const fixed = CONSTANT_PRESETS.find((p) => p.id === 'lueker_pf_fixed')?.options ?? { ...OPTS, k1k2: 'lueker2000' as const, kf: 'perez_fraga1987' as const };
    const a = analyzeRun(hot(fixed));
    expect(a.constants.switched).toEqual([]);
    expect(a.constants.automatic).toBe(false);
    expect(a.constants.validity).toMatchObject({ changed: true, formulationChange: false });
    expect(a.constants.validity.segments.length).toBeGreaterThan(1);
  });

  it('the seacarb automatic option: K1/K2 (and KF) switch formulation, with the engine’s notes', () => {
    const a = analyzeRun(hot(OPTS));
    expect(a.constants.automatic).toBe(true);
    expect(a.constants.switched).toContain('k1k2');
    expect(new Set(a.constants.segments.map((s) => s.resolved.k1k2)).size).toBe(2);
    for (const s of a.constants.segments) expect(s.notes.some(isK1K2Message)).toBe(true);
  });
});

describe('jobs', () => {
  it('single runs and flushing comparisons report progress', () => {
    const progress: JobProgress[] = [];
    const single = executeJob({ kind: 'single', config: pulseConfig(5, { duration: 20 }) }, (p) => progress.push(p));
    expect(single.kind).toBe('single');
    expect(progress).toHaveLength(1);
    progress.length = 0;
    const sweep = executeJob({ kind: 'sweep', config: pulseConfig(5, { duration: 60 }), residenceTimes: [1, 7, 30] }, (p) => progress.push(p));
    expect(progress.map((p) => p.done)).toEqual([0, 1, 2]);
    if (sweep.kind !== 'sweep') throw new Error('expected a sweep');
    expect(sweep.items.map((i) => i.residenceTime)).toEqual([1, 7, 30]);
    const splits = sweep.items.map((i) => i.summary!.split.value!);
    // longer residence → more of the exchange realised in the box
    expect(splits[0]).toBeLessThan(splits[1]);
    expect(splits[1]).toBeLessThan(splits[2]);
    for (const it of sweep.items) expect(it.summary!.closureMaxRelative).toBeLessThan(1e-10);
    const bad = executeJob({ kind: 'sweep', config: pulseConfig(5, { duration: 10 }), residenceTimes: [-1] });
    if (bad.kind !== 'sweep') throw new Error('expected a sweep');
    expect(bad.items[0].error).toMatch(/Residence time/);
  });
});

/** A Time & exchange preset as the tab builds it (its own constants; settings air 425 ppm). */
function presetCfg(id: string, patch: Partial<ScenarioForm> = {}, rateScale = 1): BoxConfig {
  const p = SCENARIO_PRESETS.find((x) => x.id === id)!;
  const options = CONSTANT_PRESETS.find((c) => c.id === p.constantsPresetId)!.options;
  const b = loadPreset(p, { options });
  const form: ScenarioForm = {
    ...b.form,
    ...patch,
    processes: b.form.processes.map((q) => ({ ...q, rate: { ...q.rate, value: String(Number(q.rate.value) * rateScale) } })),
  };
  const built = buildBoxConfig(form, { options, atmosphere: { xCO2: 425, pressureAtm: 1 } });
  if (!built.config) throw new Error(`${id}: ${JSON.stringify(built.errors)}`);
  return built.config;
}

describe('horizon ledger and the output step (Halloran horizons are output times)', () => {
  const row = (a: ReturnType<typeof analyzeRun>, label: string) => a.horizons.find((h) => h.label === label)!;

  it('OAE preset, monthly output step: nothing before the release starts; 1 week within 1 % of a daily step', () => {
    const daily = analyzeRun(runBox(presetCfg('oae_release', { outputStep: '1' })));
    const monthly = analyzeRun(runBox(presetCfg('oae_release', { outputStep: '30.4375' })));
    const d1 = row(monthly, '1 day');
    expect(d1.t).toBe(1);
    for (const v of [d1.local, d1.exported, d1.downstream!, d1.deferred!, d1.inBox, d1.committed]) expect(Math.abs(v)).toBe(0);
    expect(d1.seenByAir.value).toBeNull();
    const w = row(monthly, '1 week');
    const wd = row(daily, '1 week');
    expect(Math.abs(w.downstream! / wd.downstream! - 1)).toBeLessThan(0.01);
    expect(Math.abs(w.seenByAir.value! / wd.seenByAir.value! - 1)).toBeLessThan(0.01);
    const m = row(monthly, '30 days');
    expect(Math.abs(m.seenByAir.value! / row(daily, '30 days').seenByAir.value! - 1)).toBeLessThan(0.01);
  });

  it('pulse_flushing, 30 d output step: downstream at t = 30 d within 0.5 % of a 0.25 d step', () => {
    const at30 = (step: string) => {
      const r = runBox(presetCfg('pulse_flushing', { outputStep: step }));
      return r.attributable.downstreamRealized![r.times.indexOf(30)];
    };
    const fine = at30('0.25');
    expect(fine).toBeLessThan(0);
    expect(Math.abs(at30('30') / fine - 1)).toBeLessThan(0.005);
  });
});

describe('background water away from air equilibrium (synthesis B4)', () => {
  it('Shinnecock at 1 % of the rate: realised share ÷ linear = ψ_in/ψ_eq ≈ 1.221, and the in-situ expectation matches', () => {
    const k = analyzeRun(runBox(presetCfg('shinnecock_summer', {}, 0.01))).kpis;
    const split = k.resolvedSplit.value!;
    expect(Math.abs(split / k.linearExpectation - 1.221)).toBeLessThan(0.005);
    expect(Math.abs(split / k.linearExpectationInSitu - 1)).toBeLessThan(0.005);
    expect(k.basisFactor).toBeCloseTo(k.psi.twinStart / k.psiEquilibrium.start, 6);
  });

  it('basisFactor = 1 for an equilibrated background and for the Pernet pulse', () => {
    const shin = presetCfg('shinnecock_summer', {}, 0.01);
    const eq = { ...shin.initial, dic: equilibriumDIC(shin.initial, { xCO2: shin.atmosphere.xCO2 as number, pressureAtm: 1 }, shin.options) };
    const k = analyzeRun(runBox({ ...shin, initial: eq })).kpis;
    expect(Math.abs(k.basisFactor - 1)).toBeLessThan(1e-3);
    expect(Math.abs(k.resolvedSplit.value! / k.linearExpectation - 1)).toBeLessThan(0.005);
    expect(Math.abs(analyzeRun(runBox(presetCfg('pulse_flushing'))).kpis.basisFactor - 1)).toBeLessThan(1e-3);
  });
});

describe('checks that can fail', () => {
  it('CaCO₃ consistency: passes for the run, fails for a sign or unit error, null unless CaCO₃ alone', () => {
    const r = runBox(pulseConfig(100));
    const a = analyzeRun(r);
    const check = a.kpis.caco3Check!;
    expect(check.flagged).toBe(false);
    expect(check.psiRange[0]).toBeCloseTo(a.kpis.psiEquilibrium.start, 9);
    const per = a.kpis.committedPerCaCO3!;
    expect(caco3Check(r, -per)!.flagged).toBe(true);
    expect(caco3Check(r, per * 1000)!.flagged).toBe(true);
    expect(caco3Check(r, null)).toBeNull();
    const other = runBox(pulseConfig(5, { processes: [{ processId: 'dic_removal', rate: 1, unit: 'umol/kg/d' }] }));
    expect(analyzeRun(other).kpis.caco3Check).toBeNull();
  });

  it('without air–sea CO₂ exchange: τ_eq = ∞ and the linear expectation is 0, flushed or closed', () => {
    const flushed = analyzeRun(runBox(presetCfg('pulse_flushing', { co2Exchange: false }))).kpis;
    expect(flushed.tauEq.mean).toBe(Infinity);
    expect(flushed.linearExpectation).toBe(0);
    expect(flushed.totals.local).toBe(0);
    const closed = analyzeRun(runBox(presetCfg('pulse_closed', { co2Exchange: false }))).kpis;
    expect(closed.linearExpectation).toBe(0);
  });
});

describe('all-series CSV', () => {
  it('names the pH scale and carries the constants on every row', () => {
    const r = runBox(pulseConfig(5, { duration: 5, outputStep: 1 }));
    const rows = allSeriesRows(r, analyzeRun(r));
    const header = rows[0] as string[];
    expect(OPTS.pHScale).toBe('total');
    expect(header).toContain('run_pH_total');
    expect(header).toContain('twin_pH_total');
    expect(header).not.toContain('run_pH');
    for (const c of ['k1k2', 'kso4', 'kf', 'total_boron', 'pH_scale']) expect(header).toContain(c);
    const ik = header.indexOf('k1k2');
    const is = header.indexOf('pH_scale');
    for (const row of rows.slice(1)) {
      expect(row).toHaveLength(header.length);
      expect(row[ik]).toBe(OPTS.k1k2);
      expect(row[is]).toBe('total');
    }
    const nbs = runBox(pulseConfig(5, { duration: 5, outputStep: 1, options: { ...OPTS, pHScale: 'nbs' } }));
    expect(allSeriesRows(nbs, analyzeRun(nbs))[0]).toContain('run_pH_nbs');
  });
});
