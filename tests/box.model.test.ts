/**
 * Module 3 box model (src/models/box.ts):
 *   - the counterfactual twin with zero processes gives exactly zero attributable flux;
 *   - carbon and alkalinity budgets close to round-off; the explicit-conservative TA invariant holds in a closed box;
 *   - the e-folding time of a pCO2 disequilibrium in a closed box matches τ = h·DIC/(k·RF·CO2*) within a few %;
 *   - a calcification pulse followed by full equilibration releases what the process lab computes (and ≈ ψ·G);
 *   - in a flushed box the pulse splits between local release τ_res/(τ_res + τ_eq) and export τ_eq/(τ_res + τ_eq)
 *     (synthesis B5), and the parts add up;
 *   - downstream realisation: 0 when the time at the surface is 0, → 1 when it is long, 1 − 1/e at T_s = τ_r;
 *   - areal and volumetric rate units agree; substrate exhaustion is guarded and reported; prescribed salinity
 *     scales concentrations; a year-long run with diel forcing completes;
 *   - chemistry checks: TA below zero and CaCO₃ precipitation at Ω_aragonite < 1 are flagged and warned (Shinnecock
 *     preset at long residence times), and not at the preset's own residence time;
 *   - exports are valued at the receiving water's final state (synthesis B6 L5): the OAE export equals
 *     β_amb·∫ΔTA/τ − ∫ΔDIC/τ of the run − twin anomaly, a DIC-only export equals the box water's own potential, and a
 *     small sulfide-carrying anomaly is valued like a finite step in the background water;
 *   - the downstream kernel and extra output times make the time-resolved downstream ledger independent of the
 *     output step; the receiving-water background (in situ / at air equilibrium) changes τ_r, not the committed total.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, dicAtPCO2, isocapnicSlope } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { exchangeOverTime, runBox, type BoxConfig } from '../src/models/box';
import {
  airCO2,
  airSeaCO2Flux,
  applyProcess,
  chemistry,
  engineConditions,
  engineNutrients,
  equilibrate,
  equilibrationTimescale,
  equilibriumDIC,
  gasTransferVelocity,
  makeWaterState,
  oxygenSaturation,
  type WaterState,
} from '../src/processes';
import { buildBoxConfig, type ScenarioForm } from '../src/ui/modules/timeExchange/model';
import { loadPreset, SCENARIO_PRESETS } from '../src/ui/modules/timeExchange/presets';

const opts = DEFAULT_OPTIONS;
const ATM = { xCO2: 420, pressureAtm: 1 };
const raw = makeWaterState({
  temperature: 20,
  salinity: 32,
  alkalinity: 2200,
  dic: 2000,
  phosphate: 0.5,
  silicate: 5,
  nitrate: 5,
  ammonium: 1,
  oxygen: oxygenSaturation(20, 32),
});
const eqWater: WaterState = { ...raw, dic: equilibriumDIC(raw, ATM, opts) };
const W14 = { method: 'wanninkhof2014' as const };

function baseConfig(over: Partial<BoxConfig> = {}): BoxConfig {
  return {
    options: opts,
    initial: eqWater,
    depth: 2,
    residenceTime: Infinity,
    atmosphere: { xCO2: ATM.xCO2, pressureAtm: ATM.pressureAtm },
    wind: 7,
    gasTransfer: W14,
    duration: 10,
    outputStep: 0.5,
    ...over,
  };
}

function tauEq(w: WaterState, wind: number, depth: number): number {
  const k = gasTransferVelocity(wind, w.temperature, w.salinity, W14).kMPerDay;
  return equilibrationTimescale(w, k, depth, opts).tau;
}

describe('counterfactual twin', () => {
  it('zero processes → exactly zero attributable flux and export, even with rich forcing', () => {
    const inflow = { ...eqWater, alkalinity: 2150, dic: 1990, nitrate: 12 };
    const r = runBox(
      baseConfig({
        residenceTime: 6,
        inflow,
        wind: { kind: 'sum', terms: [6, { kind: 'diel', mean: 0, amplitude: 2, peak: 0.6 }] },
        temperature: { kind: 'seasonal', mean: 20, amplitude: 4, peak: 30 },
        atmosphere: { xCO2: { kind: 'series', times: [0, 20], values: [415, 425] } },
        duration: 20,
        outputStep: 0.25,
        processes: [],
        receiving: { depth: 10, windSpeed: 6, timeAtSurface: 30 },
      }),
    );
    for (const k of ['co2Flux', 'cumulativeCO2Flux', 'exportPotentialRate', 'cumulativeExportPotential', 'boxPotential', 'potentialBudget'] as const) {
      for (const v of r.attributable[k]) expect(v).toBe(0);
    }
    expect(r.totals.localAirSea.attributable).toBe(0);
    expect(r.totals.downstream?.committedRealized).toBe(0);
    // the counterfactual itself is not trivial: it exchanges CO2 and exports potential
    expect(Math.abs(r.totals.localAirSea.counterfactual)).toBeGreaterThan(1e-4);
    expect(Math.abs(r.totals.exportedPotential.counterfactual)).toBeGreaterThan(1e-5);
  });
});

describe('budgets and invariants', () => {
  it('closed box with many processes: closure to round-off and the explicit-conservative TA invariant', () => {
    const light = { kind: 'clip' as const, forcing: { kind: 'diel' as const, mean: 0, amplitude: 1, peak: 0.5 }, min: 0 };
    const r = runBox(
      baseConfig({
        // enough substrate that no process is limited (limitation is tested separately)
        initial: { ...eqWater, ammonium: 20, sulfide: 5, phosphate: 1.5 },
        duration: 12,
        outputStep: 0.25,
        temperature: { kind: 'diel', mean: 20, amplitude: 1.5, peak: 0.6 },
        processes: [
          { processId: 'caco3_precipitation', rate: 2, unit: 'umol/kg/d' },
          { processId: 'photosynthesis_ammonium', rate: { kind: 'product', terms: [30, light] }, unit: 'mmol/m2/d' },
          { processId: 'respiration_ammonium', rate: 3, unit: 'umol/kg/d' },
          { processId: 'nitrification', rate: 0.05, unit: 'umol/kg/d' },
          { processId: 'sulfate_reduction_pyrite', rate: 1, unit: 'mmol/m2/d' },
          { processId: 'sulfate_reduction', rate: { kind: 'pulse', value: 4, start: 3, duration: 0.5 }, unit: 'umol/kg/d' },
          { processId: 'sulfide_oxidation', rate: 0.2, unit: 'umol/kg/d' },
          { processId: 'denitrification', rate: 0.3, unit: 'umol/kg/d', params: { C: 1, N: 0, P: 0, zC: 0 } },
        ],
      }),
    );
    for (const run of [r.closure.run, r.closure.counterfactual]) {
      expect(run.carbon.relative).toBeLessThan(1e-12);
      expect(run.alkalinity.relative).toBeLessThan(1e-12);
    }
    // TA − 2Ca + NO3 − NH4 + PO4 + 2SO4 is unchanged by every biogeochemical process (Wolf-Gladrow et al. 2007)
    const inv = (w: WaterState) => w.alkalinity - 2 * w.calciumExcess + w.nitrate - w.ammonium + w.phosphate + 2 * w.sulfateExcess;
    const i0 = inv(r.run.states[0]);
    for (const w of r.run.states) expect(Math.abs(inv(w) - i0)).toBeLessThan(1e-8);
    // DIC changes = air–sea + processes
    const M = r.massPerArea;
    const last = r.run.states.length - 1;
    const dDIC = r.run.states[last].dic - r.run.states[0].dic;
    expect(dDIC).toBeCloseTo(r.closure.run.carbon.terms.airSea + r.closure.run.carbon.terms.processes, 9);
    expect((r.run.cumulativeCO2Flux[last] / M) * 1e6).toBeCloseTo(r.closure.run.carbon.terms.airSea, 9);
    expect(r.warnings.filter((w) => w.includes('only'))).toEqual([]);
  });

  it('a rectangular pulse delivers exactly value × duration (breakpoints are respected)', () => {
    const r = runBox(
      baseConfig({
        co2Exchange: false,
        oxygenExchange: false,
        duration: 5,
        outputStep: 1,
        processes: [{ processId: 'caco3_precipitation', rate: { kind: 'pulse', value: 7, start: 1.3, duration: 0.07 }, unit: 'umol/kg/d' }],
      }),
    );
    const last = r.run.states.length - 1;
    expect(r.run.states[last].alkalinity - eqWater.alkalinity).toBeCloseTo(-2 * 7 * 0.07, 10);
    expect((r.processes[0].realized / r.massPerArea) * 1e6).toBeCloseTo(0.49, 10);
  });

  it('prescribed salinity acts as evaporation: concentrations scale with S', () => {
    const r = runBox(
      baseConfig({
        co2Exchange: false,
        oxygenExchange: false,
        salinity: { kind: 'series', times: [0, 10], values: [32, 33.6] },
        duration: 10,
        outputStep: 1,
      }),
    );
    const last = r.run.states[r.run.states.length - 1];
    expect(last.salinity).toBeCloseTo(33.6, 10);
    expect(last.alkalinity / eqWater.alkalinity).toBeCloseTo(1.05, 10);
    expect(last.dic / eqWater.dic).toBeCloseTo(1.05, 10);
    expect(r.closure.run.carbon.relative).toBeLessThan(1e-12);
    expect(r.closure.run.carbon.terms.evaporationDilution).toBeCloseTo(0.05 * eqWater.dic, 8);
  });
});

describe('equilibration timescale in a closed box', () => {
  it('pCO2 disequilibrium e-folds with τ = h·DIC/(k·RF·CO2*) within a few %', () => {
    const depth = 2;
    const wind = 7;
    const tau = tauEq(eqWater, wind, depth);
    expect(tau).toBeGreaterThan(3);
    expect(tau).toBeLessThan(40);
    const start = { ...eqWater, dic: eqWater.dic + 15 };
    const r = runBox(baseConfig({ initial: start, depth, wind, duration: 4 * tau, outputStep: tau / 40, oxygenExchange: false }));
    const fAir = airCO2(ATM, eqWater, opts).fCO2Air;
    // least-squares slope of ln(fCO2 − fCO2_air) over [τ, 3τ]
    const xs: number[] = [];
    const ys: number[] = [];
    r.times.forEach((t, i) => {
      if (t >= tau && t <= 3 * tau) {
        xs.push(t);
        ys.push(Math.log(r.run.fCO2[i] - fAir));
      }
    });
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let sxy = 0;
    let sxx = 0;
    xs.forEach((x, i) => {
      sxy += (x - mx) * (ys[i] - my);
      sxx += (x - mx) * (x - mx);
    });
    const tauFit = -sxx / sxy;
    expect(Math.abs(tauFit / tau - 1)).toBeLessThan(0.03);
    // reported diagnostic at the end equals the analytic value at (nearly) equilibrium
    expect(r.run.equilibrationTime[r.times.length - 1] / tau).toBeCloseTo(1, 2);
    // environment outputs: k and air fCO2 as computed directly
    expect(r.environment.kCO2[0]).toBeCloseTo(gasTransferVelocity(wind, 20, 32, W14).kCmPerHour, 12);
    expect(r.environment.fCO2Air[0]).toBeCloseTo(fAir, 10);
    expect(r.run.psi[0]).toBeCloseTo(chemistry(start, opts).buffers.psi, 10);
  });

  it('matches an independent fixed-step RK4 integration of dDIC/dt = F/(ρ₀h) built on airSeaCO2Flux', () => {
    const depth = 1.5;
    const wind = 9;
    const start = { ...eqWater, dic: eqWater.dic + 60 }; // large, nonlinear disequilibrium
    const r = runBox(baseConfig({ initial: start, depth, wind, duration: 8, outputStep: 1, oxygenExchange: false }));
    const k = gasTransferVelocity(wind, 20, 32, W14).kMPerDay;
    const M = r.massPerArea;
    const f = (dic: number) => (airSeaCO2Flux({ ...start, dic }, ATM, k, opts).flux * 1000) / M; // µmol/kg/d
    let dic = start.dic;
    const h = 0.005;
    for (let j = 1; j <= 8; j++) {
      for (let s = 0; s < 1 / h; s++) {
        const k1 = f(dic);
        const k2 = f(dic + 0.5 * h * k1);
        const k3 = f(dic + 0.5 * h * k2);
        const k4 = f(dic + h * k3);
        dic += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      }
      expect(Math.abs(r.run.states[j].dic - dic)).toBeLessThan(1e-5);
    }
  });

  it('exchangeOverTime (process-lab helper) removes 1 − e^−1 of a small disequilibrium in one τ', () => {
    const tau = tauEq(eqWater, 7, 2);
    const start = { ...eqWater, dic: eqWater.dic - 5 };
    const out = exchangeOverTime(start, { days: tau, depth: 2, windSpeed: 7, gasTransfer: W14, atmosphere: ATM, options: opts });
    expect(out.uptake / 5).toBeCloseTo(1 - Math.exp(-1), 2);
  });
});

describe('calcification pulse and ψ', () => {
  const G = 20; // µmol/kg calcified
  const pulse = { kind: 'pulse' as const, value: G / 0.01, start: 0, duration: 0.01 };

  it('closed box: release after full equilibration equals the process-lab value and ≈ ψ·G', () => {
    const tau = tauEq(eqWater, 7, 2);
    const r = runBox(
      baseConfig({
        duration: 25 * tau,
        outputStep: tau,
        oxygenExchange: false,
        processes: [{ processId: 'caco3_precipitation', rate: pulse, unit: 'umol/kg/d' }],
      }),
    );
    const M = r.massPerArea;
    const releasedBox = (-r.totals.localAirSea.attributable / M) * 1e6; // µmol/kg
    const lab = -equilibrate(applyProcess(eqWater, 'caco3_precipitation', G, opts), ATM, opts).uptake;
    expect(releasedBox / lab - 1).toBeLessThan(1e-6);
    expect(Math.abs(releasedBox / lab - 1)).toBeLessThan(1e-6);
    const psi = chemistry(eqWater, opts).buffers.psi;
    expect(Math.abs(releasedBox / (psi * G) - 1)).toBeLessThan(0.005);
    // the counterfactual stayed at equilibrium
    expect(Math.abs(r.totals.localAirSea.counterfactual)).toBeLessThan(1e-9);
  });

  it('flushed box: local vs exported split follows τ_res/(τ_res + τ_eq) (synthesis B5) and the parts add up', () => {
    const g = 2;
    const tau = tauEq(eqWater, 7, 2);
    const tRes = 5;
    const r = runBox(
      baseConfig({
        residenceTime: tRes,
        inflow: eqWater,
        duration: 40 * (tRes * tau) / (tRes + tau),
        outputStep: 0.25,
        oxygenExchange: false,
        processes: [{ processId: 'caco3_precipitation', rate: { ...pulse, value: g / 0.01 }, unit: 'umol/kg/d' }],
        receiving: { depth: 10, windSpeed: 7, timeAtSurface: Infinity, water: eqWater },
      }),
    );
    const M = r.massPerArea;
    const psi = chemistry(eqWater, opts).buffers.psi;
    const total = -psi * g * M * 1e-6; // mol m-2 (release is negative)
    const local = r.totals.localAirSea.attributable;
    const exported = r.totals.exportedPotential.attributable;
    expect(local / total).toBeCloseTo(tRes / (tRes + tau), 2);
    expect(exported / total).toBeCloseTo(tau / (tRes + tau), 2);
    expect((local + exported + r.totals.remainingInBox) / total).toBeCloseTo(1, 2);
    // the potential budget is ≈ −ψ·G from just after the pulse onwards (linear regime)
    const budget = r.attributable.potentialBudget;
    for (let i = 1; i < budget.length; i++) expect(budget[i] / total).toBeCloseTo(1, 2);
    // infinite time at the surface: everything exported is eventually realised downstream
    expect(r.totals.downstream!.committedRealized).toBeCloseTo(exported, 12);
    expect(r.totals.downstream!.committedUnrealized).toBeCloseTo(0, 12);
    expect(r.totals.attributableCommitted).toBeCloseTo(local + exported, 12);
  });
});

describe('downstream realisation', () => {
  const g = 2;
  const run = (timeAtSurface: number) =>
    runBox(
      baseConfig({
        residenceTime: 3,
        inflow: eqWater,
        duration: 30,
        outputStep: 0.25,
        oxygenExchange: false,
        processes: [{ processId: 'dic_removal', rate: { kind: 'pulse', value: g / 0.05, start: 0, duration: 0.05 }, unit: 'umol/kg/d' }],
        receiving: { depth: 15, windSpeed: 6, timeAtSurface, water: eqWater },
      }),
    );

  it('fraction is 0 with no time at the surface, → 1 when long, 1 − 1/e at T_s = τ_r', () => {
    const r0 = run(0);
    expect(r0.totals.downstream!.committedRealized).toBe(0);
    expect(r0.totals.downstream!.committedUnrealized).toBeCloseTo(r0.totals.exportedPotential.attributable, 12);
    const tauR = r0.receiving!.tau[0];
    const r1 = run(tauR);
    const exp1 = r1.totals.exportedPotential.attributable;
    expect(exp1).toBeGreaterThan(0); // DIC removal: exported water will take up CO2
    expect(r1.totals.downstream!.committedRealized / exp1).toBeCloseTo(1 - Math.exp(-1), 10);
    const rLong = run(1e6);
    expect(rLong.totals.downstream!.committedRealized / rLong.totals.exportedPotential.attributable).toBeCloseTo(1, 10);
    // monotone in the time at the surface
    const r2 = run(3 * tauR);
    expect(r2.totals.downstream!.committedRealized).toBeGreaterThan(r1.totals.downstream!.committedRealized);
    // time-resolved realisation grows and never exceeds the committed amount
    const series = r2.attributable.downstreamRealized!;
    for (let i = 1; i < series.length; i++) expect(series[i]).toBeGreaterThanOrEqual(series[i - 1] - 1e-15);
    expect(series[series.length - 1]).toBeLessThanOrEqual(r2.totals.downstream!.committedRealized * (1 + 1e-9));
  });
});

describe('units, limits and performance', () => {
  it('areal (mmol/m2/d) and volumetric (µmol/kg/d) rates give the same result', () => {
    const a = runBox(baseConfig({ processes: [{ processId: 'caco3_precipitation', rate: 10, unit: 'mmol/m2/d' }] }));
    const M = a.massPerArea;
    const b = runBox(baseConfig({ processes: [{ processId: 'caco3_precipitation', rate: (10 * 1000) / M, unit: 'umol/kg/d' }] }));
    const last = a.times.length - 1;
    expect(a.run.states[last].alkalinity).toBeCloseTo(b.run.states[last].alkalinity, 8);
    expect(a.totals.localAirSea.attributable).toBeCloseTo(b.totals.localAirSea.attributable, 10);
    expect(a.processes[0].realized).toBeCloseTo(10e-3 * 10, 10); // 10 mmol m-2 d-1 for 10 d = 0.1 mol m-2
  });

  it('a process that exhausts its substrate is limited, reported, and never drives it negative', () => {
    const r = runBox(
      baseConfig({
        initial: { ...eqWater, nitrate: 2 },
        duration: 30,
        outputStep: 1,
        processes: [{ processId: 'photosynthesis_nitrate', rate: 1, unit: 'umol/kg/d' }],
      }),
    );
    const realized = (r.processes[0].realized / r.massPerArea) * 1e6;
    expect(realized).toBeCloseTo((2 * 106) / 16, 1);
    expect(r.warnings.some((w) => w.includes('only'))).toBe(true);
    for (const w of r.run.states) expect(w.nitrate).toBeGreaterThan(-1e-6);
  });

  it('rejects invalid configurations with clear messages', () => {
    expect(() => runBox(baseConfig({ depth: 0 }))).toThrow(/depth/);
    expect(() => runBox(baseConfig({ outputStep: 20 }))).toThrow(/Output step/);
    expect(() => runBox(baseConfig({ salinity: 30 }))).toThrow(/salinity/);
    expect(() =>
      runBox(baseConfig({ salinity: { kind: 'pulse', value: 33, base: 32, start: 2, duration: 1 } })),
    ).toThrow(/continuous/);
    expect(() => runBox(baseConfig({ atmosphere: { xCO2: -5 } }))).toThrow(/xCO₂/);
    expect(() => runBox(baseConfig({ processes: [{ processId: 'caco3_precipitation', rate: NaN, unit: 'umol/kg/d' }] }))).toThrow();
  });

  it('a one-year flushed run with seasonal temperature and diel production completes; budgets close', () => {
    const light = { kind: 'clip' as const, forcing: { kind: 'diel' as const, mean: 0, amplitude: 1, peak: 0.5 }, min: 0 };
    const r = runBox(
      baseConfig({
        residenceTime: 15,
        inflow: eqWater,
        temperature: { kind: 'seasonal', mean: 18, amplitude: 7, peak: 200 },
        wind: { kind: 'seasonal', mean: 6, amplitude: 1.5, peak: 20 },
        duration: 365,
        outputStep: 1,
        processes: [
          { processId: 'caco3_precipitation', rate: { kind: 'seasonal', mean: 8, amplitude: 6, peak: 200 }, unit: 'mmol/m2/d' },
          { processId: 'photosynthesis_ammonium', rate: { kind: 'product', terms: [40, light] }, unit: 'mmol/m2/d' },
          { processId: 'respiration_ammonium', rate: 40 / Math.PI, unit: 'mmol/m2/d' },
        ],
        receiving: { depth: 20, windSpeed: 7, timeAtSurface: 60 },
      }),
    );
    console.info('one-year run:', r.stats, 'attributable local', r.totals.localAirSea.attributable, 'exported', r.totals.exportedPotential.attributable);
    expect(r.closure.run.carbon.relative).toBeLessThan(1e-11);
    expect(r.closure.run.alkalinity.relative).toBeLessThan(1e-11);
    expect(r.times.length).toBe(366);
    // calcification makes the reef box a net source relative to the twin (sign only; magnitude depends on inputs)
    expect(r.totals.localAirSea.attributable).toBeLessThan(0);
    expect(r.stats.elapsedMs).toBeLessThan(60000);
  });

  it('without air–sea CO₂ exchange the box τ_eq is infinite, while a receiving water downstream still exchanges', () => {
    const r = runBox(
      baseConfig({
        co2Exchange: false,
        residenceTime: 7,
        inflow: eqWater,
        duration: 30,
        processes: [{ processId: 'caco3_precipitation', rate: { kind: 'pulse', value: 20, start: 1, duration: 0.1 }, unit: 'umol/kg/d' }],
        receiving: { depth: 20, windSpeed: 7, timeAtSurface: 90 },
      }),
    );
    for (const x of [...r.run.equilibrationTime, ...r.counterfactual.equilibrationTime]) expect(x).toBe(Infinity);
    expect(r.totals.localAirSea.attributable).toBe(0);
    expect(r.totals.downstream!.committedRealized).toBeLessThan(0);
  });
});

/** A Time & exchange preset as the tab builds it (its own constants; settings air 425 ppm, 1 atm). */
function presetConfig(id: string, patch: Partial<ScenarioForm> = {}): BoxConfig {
  const preset = SCENARIO_PRESETS.find((p) => p.id === id)!;
  const options = CONSTANT_PRESETS.find((c) => c.id === preset.constantsPresetId)!.options;
  const b = loadPreset(preset, { options });
  const built = buildBoxConfig({ ...b.form, ...patch }, { options, atmosphere: { xCO2: 425, pressureAtm: 1 } });
  if (!built.config) throw new Error(`preset ${id} did not build: ${JSON.stringify(built.errors)} ${built.problems.join(' ')}`);
  return built.config;
}

describe('chemistry checks of the run water', () => {
  it('Shinnecock preset: TA < 0 at τ_res 5 d, precipitation at Ω_aragonite < 1 at 0.5 d, neither at its own τ_res', () => {
    const c = presetConfig('shinnecock_summer');
    const own = runBox(c);
    expect(own.checks.alkalinityBelowZero).toBe(false);
    expect(own.checks.precipitationUndersaturated).toBe(false);
    expect(own.checks.omegaWhilePrecipitating!.aragonite).toBeGreaterThan(1);
    expect(own.warnings.filter((w) => /TA went below zero|Ω_aragonite/.test(w))).toEqual([]);
    const half = runBox({ ...c, residenceTime: 0.5 });
    expect(half.checks.alkalinityBelowZero).toBe(false);
    expect(half.checks.precipitationUndersaturated).toBe(true);
    expect(half.checks.omegaWhilePrecipitating!.aragonite).toBeCloseTo(0.4185, 3);
    expect(half.warnings.some((w) => /Ω_aragonite/.test(w))).toBe(true);
    const five = runBox({ ...c, residenceTime: 5 });
    expect(five.checks.alkalinityBelowZero).toBe(true);
    expect(five.checks.minAlkalinity.value).toBeLessThan(-800);
    expect(five.warnings.some((w) => /TA went below zero/.test(w))).toBe(true);
    // the bookkeeping still closes: closure is not a test of the chemistry
    expect(five.closure.run.carbon.relative).toBeLessThan(1e-10);
  });

  it('checks Ω at every stop (the end of a pulse) and treats dissolution run backwards as precipitation', () => {
    const pulse = runBox(
      baseConfig({ outputStep: 1, processes: [{ processId: 'caco3_precipitation', rate: { kind: 'pulse', value: 6000, start: 1, duration: 0.1 }, unit: 'umol/kg/d' }] }),
    );
    expect(pulse.checks.omegaWhilePrecipitating!.t).toBeCloseTo(1.1, 9);
    const backwards = runBox(baseConfig({ processes: [{ processId: 'caco3_dissolution', rate: -100, unit: 'umol/kg/d' }] }));
    expect(backwards.checks.omegaWhilePrecipitating).not.toBeNull();
    const forwards = runBox(baseConfig({ processes: [{ processId: 'caco3_dissolution', rate: 10, unit: 'umol/kg/d' }] }));
    expect(forwards.checks.omegaWhilePrecipitating).toBeNull();
    expect(forwards.checks.precipitationUndersaturated).toBe(false);
  });
});

describe('export valued at the receiving water’s final state (synthesis B6 L5)', () => {
  /** ∫ (run − twin) of a state field over the output times, trapezoid. */
  const integral = (r: ReturnType<typeof runBox>, f: (w: WaterState) => number) => {
    let s = 0;
    for (let i = 1; i < r.times.length; i++) {
      const a = f(r.run.states[i - 1]) - f(r.counterfactual.states[i - 1]);
      const b = f(r.run.states[i]) - f(r.counterfactual.states[i]);
      s += 0.5 * (a + b) * (r.times[i] - r.times[i - 1]);
    }
    return s;
  };

  it('OAE preset: exported = β_amb·∫ΔTA/τ_res − ∫ΔDIC/τ_res of the anomaly (0.05 d trapezoid, ±0.2 %)', () => {
    const c = presetConfig('oae_release', { outputStep: '0.05' });
    const r = runBox(c);
    const w0 = r.counterfactual.states[0];
    const o = c.options;
    // the twin starts (and stays) at equilibrium with the air: the L4 water's own pCO₂
    const dicEq = equilibriumDIC(w0, { xCO2: r.environment.xCO2[0], pressureAtm: r.environment.pressureAtm[0] }, o);
    expect(Math.abs(dicEq - w0.dic)).toBeLessThan(1e-6);
    const beta = isocapnicSlope(w0.alkalinity, dicEq, engineConditions(w0), engineNutrients(w0, o), o);
    const expected = ((beta * integral(r, (w) => w.alkalinity) - integral(r, (w) => w.dic)) / c.residenceTime) * r.massPerArea * 1e-6;
    expect(Math.abs(r.totals.exportedPotential.attributable / expected - 1)).toBeLessThan(0.002);
  });

  it('a DIC-only anomaly (DOCCS preset) is valued exactly as the box water’s own potential', () => {
    const c = presetConfig('doccs_release');
    const r = runBox(c);
    const k = r.massPerArea / c.residenceTime;
    for (let i = 0; i < r.times.length; i++) {
      const own = k * r.run.potentialUptake[i] * 1e-3;
      expect(Math.abs(r.run.exportPotentialRate[i] - own)).toBeLessThanOrEqual(1e-12 * Math.max(1, Math.abs(own)));
    }
  });

  it('a small sulfide-carrying anomaly is valued like a finite step in the background water (nutrient terms at fixed TA)', () => {
    const c = baseConfig({
      residenceTime: 2,
      inflow: eqWater,
      co2Exchange: false,
      oxygenExchange: false,
      duration: 20,
      outputStep: 0.05,
      processes: [{ processId: 'sulfate_reduction', rate: { kind: 'pulse', value: 10, start: 0.5, duration: 0.2 }, unit: 'umol/kg/d' }],
    });
    const r = runBox(c);
    const atm = { xCO2: ATM.xCO2, pressureAtm: ATM.pressureAtm };
    // valuation of the anomaly as a finite step added to the background (twin) water, at the air's pCO₂
    const value = (i: number) => {
      const run = r.run.states[i];
      const cf = r.counterfactual.states[i];
      const pEq = airCO2(atm, cf, opts).pCO2Equilibrium;
      const withAnomaly: WaterState = { ...cf, alkalinity: run.alkalinity, phosphate: run.phosphate, silicate: run.silicate, ammonium: run.ammonium, sulfide: run.sulfide, sulfateExcess: run.sulfateExcess };
      const shifted = dicAtPCO2(withAnomaly.alkalinity, pEq, engineConditions(withAnomaly), engineNutrients(withAnomaly, opts), opts);
      const base = dicAtPCO2(cf.alkalinity, pEq, engineConditions(cf), engineNutrients(cf, opts), opts);
      return shifted - base - (run.dic - cf.dic);
    };
    let s = 0;
    for (let i = 1; i < r.times.length; i++) s += 0.5 * (value(i - 1) + value(i)) * (r.times[i] - r.times[i - 1]);
    const expected = (s / c.residenceTime) * r.massPerArea * 1e-6;
    expect(Math.abs(r.totals.exportedPotential.attributable / expected - 1)).toBeLessThan(0.005);
    // valuing the TA change alone (as if it were all carbonate alkalinity) would miss most of the sulfide effect
    const w0 = r.counterfactual.states[0];
    const beta = isocapnicSlope(w0.alkalinity, w0.dic, engineConditions(w0), engineNutrients(w0, opts), opts);
    const taOnly = ((beta * integral(r, (w) => w.alkalinity) - integral(r, (w) => w.dic)) / c.residenceTime) * r.massPerArea * 1e-6;
    expect(Math.abs(taOnly / expected - 1)).toBeGreaterThan(0.5);
  });
});

describe('downstream kernel, output times and the receiving-water background', () => {
  const pulseCfg = (outputStep: number, extra: number[] = []) =>
    baseConfig({
      residenceTime: 7,
      inflow: eqWater,
      duration: 120,
      outputStep,
      extraOutputTimes: extra,
      oxygenExchange: false,
      processes: [{ processId: 'caco3_precipitation', rate: { kind: 'pulse', value: 1000, start: 1, duration: 0.1 }, unit: 'umol/kg/d' }],
      receiving: { depth: 20, windSpeed: 7, timeAtSurface: 90 },
    });
  const at = (r: ReturnType<typeof runBox>, t: number) => r.attributable.downstreamRealized![r.times.findIndex((x) => Math.abs(x - t) < 1e-9)];

  it('the time-resolved downstream realisation does not depend on the output step', () => {
    const fine = runBox(pulseCfg(0.25));
    const coarse = runBox(pulseCfg(30, [7]));
    expect(coarse.times).toEqual([0, 7, 30, 60, 90, 120]);
    expect(coarse.receiving!.kernelStep).toBeLessThan(5);
    for (const t of [7, 30, 60, 120]) expect(Math.abs(at(coarse, t) / at(fine, t) - 1)).toBeLessThan(0.005);
    expect(coarse.totals.downstream!.committedRealized).toBeCloseTo(fine.totals.downstream!.committedRealized, 9);
  });

  it('extra output times are merged with the regular grid, deduplicated and validated', () => {
    const r = runBox(baseConfig({ outputStep: 2, extraOutputTimes: [1, 4, 4 + 1e-12, 10, 11, -3, 0] }));
    expect(r.times).toEqual([0, 1, 2, 4, 6, 8, 10]);
    expect(() => runBox(baseConfig({ extraOutputTimes: [Number.NaN] }))).toThrow(/Extra output times/);
  });

  it('a receiving water at air equilibrium changes τ_r and the timing, not the committed exchange', () => {
    const supersat = { ...eqWater, dic: eqWater.dic + 100 };
    const cfg = (background: 'inSitu' | 'airEquilibrium') =>
      baseConfig({
        initial: supersat,
        inflow: supersat,
        residenceTime: 5,
        duration: 60,
        oxygenExchange: false,
        processes: [{ processId: 'caco3_precipitation', rate: 1, unit: 'umol/kg/d' }],
        receiving: { depth: 10, windSpeed: 6, timeAtSurface: Infinity, background },
      });
    const inSitu = runBox(cfg('inSitu'));
    const atEq = runBox(cfg('airEquilibrium'));
    expect(inSitu.receiving!.background).toBe('inSitu');
    expect(atEq.receiving!.background).toBe('airEquilibrium');
    // τ_r at air equilibrium: the twin water at t = 0 with its equilibrium DIC
    const w = { ...supersat, dic: equilibriumDIC(supersat, ATM, opts) };
    const k = gasTransferVelocity(6, w.temperature, w.salinity, W14).kMPerDay;
    expect(atEq.receiving!.tau[0]).toBeCloseTo(equilibrationTimescale(w, k, 10, opts).tau, 9);
    expect(atEq.receiving!.tau[0]).toBeGreaterThan(1.2 * inSitu.receiving!.tau[0]);
    expect(atEq.totals.downstream!.committedRealized).toBeCloseTo(inSitu.totals.downstream!.committedRealized, 12);
    expect(atEq.totals.downstream!.realizedByEnd).toBeGreaterThan(inSitu.totals.downstream!.realizedByEnd); // release (−): slower
  });
});
