/**
 * Time & exchange tab, scenario presets (src/ui/modules/timeExchange/presets.ts):
 *   - every preset documents its sources, flags its MISSING inputs, builds a valid BoxConfig and runs with closing
 *     budgets;
 *   - derived inputs reproduce the synthesis values they are documented against (C2: 22.2 kg → 221.8 mol CaCO₃
 *     m⁻² yr⁻¹; D9: depths ≈ 15.1 / 15.2 m and the 47.6 d e-folding time; E10 [C]: ΔTA ≈ +1610 and ΔDIC ≈ −958
 *     µmol kg⁻¹ to bring L4 water to pH 9.5, ±4 %);
 *   - the OAE release really brings the closed box to pH 9.5 before any gas exchange;
 *   - every residence time in a preset's comparison list keeps the run water chemically meaningful (TA > 0, no
 *     calcification at Ω_aragonite < 1); Zhangzidao is labelled as the scallop farm CHEN p.6 describes; the numbers
 *     stated in the Shinnecock provenance match the model; the CaCO₃ consistency check passes for every preset.
 */
import { describe, expect, it } from 'vitest';
import type { EngineOptions } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { runBox } from '../src/models/box';
import { analyzeRun } from '../src/ui/modules/timeExchange/analysis';
import { buildBoxConfig, parseSweep } from '../src/ui/modules/timeExchange/model';
import {
  eFoldingFromHalfTime,
  editedItems,
  kgPerYearToMmolPerDay,
  loadPreset,
  M_CACO3,
  SCENARIO_PRESETS,
} from '../src/ui/modules/timeExchange/presets';

const optionsOf = (id: string): EngineOptions => CONSTANT_PRESETS.find((p) => p.id === id)!.options;
const AIR = { xCO2: 425, pressureAtm: 1 };

describe('scenario presets', () => {
  for (const preset of SCENARIO_PRESETS) {
    it(`${preset.id}: documented, builds and runs`, () => {
      expect(preset.sources.length).toBeGreaterThan(0);
      expect(preset.synthesis).toMatch(/Synthesis/);
      expect(preset.missing.length).toBeGreaterThan(0);
      const options = optionsOf(preset.constantsPresetId);
      const b = loadPreset(preset, { options });
      expect(b.problems).toEqual([]);
      expect(b.form.presetId).toBe(preset.id);
      expect(b.provenance.length).toBeGreaterThan(3);
      expect(b.provenance.some((p) => p.tag === 'MISSING')).toBe(true);
      expect(editedItems(b.provenance, b.form, b.form).size).toBe(0);
      const built = buildBoxConfig(b.form, { options, atmosphere: AIR });
      expect(built.errors).toEqual({});
      expect(built.problems).toEqual([]);
      const r = runBox(built.config!);
      expect(r.closure.run.carbon.relative).toBeLessThan(1e-10);
      expect(r.closure.run.alkalinity.relative).toBeLessThan(1e-10);
      expect(r.processes.every((p) => Math.abs(p.realized - p.requested) <= 1e-6 * Math.abs(p.requested))).toBe(true);
    });
  }

  it('flags edits of documented inputs', () => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === 'pulse_closed')!;
    const b = loadPreset(preset, { options: optionsOf('seacarb_default') });
    const edited = editedItems(b.provenance, { ...b.form, depth: '3' }, b.form);
    expect([...edited].map((i) => b.provenance[i].input)).toEqual(['Depth']);
  });
});

describe('derived preset inputs', () => {
  it('reproduce the synthesis values', () => {
    expect(M_CACO3).toBeCloseTo(100.086, 3);
    expect((kgPerYearToMmolPerDay(22.2) * 365.25) / 1000).toBeCloseTo(221.8, 1); // synthesis C2
    expect(eFoldingFromHalfTime(33)).toBeCloseTo(47.6, 1); // synthesis D9
    const sang = loadPreset(SCENARIO_PRESETS.find((p) => p.id === 'sanggou_farm')!, { options: optionsOf('seacarb_default') });
    const zhang = loadPreset(SCENARIO_PRESETS.find((p) => p.id === 'zhangzidao_farm')!, { options: optionsOf('seacarb_default') });
    expect(Number(sang.form.depth)).toBeCloseTo(15.1, 1);
    expect(Number(zhang.form.depth)).toBeCloseTo(15.2, 1);
  });

  it('ψ and the committed release per mol CaCO₃ reproduce synthesis E5, E13 and A2', () => {
    const run = (id: string) => {
      const preset = SCENARIO_PRESETS.find((p) => p.id === id)!;
      const options = optionsOf(preset.constantsPresetId);
      const b = loadPreset(preset, { options });
      return analyzeRun(runBox(buildBoxConfig(b.form, { options, atmosphere: AIR }).config!)).kpis;
    };
    // Pernet App. A water at 397 µatm (seacarb defaults): ψ 0.708 instantaneous, 0.714 for the finite 100 µmol/kg step
    const pernet = run('pulse_closed');
    expect(pernet.psiEquilibrium.start).toBeCloseTo(0.708, 2);
    expect(Math.abs(pernet.psiEquilibrium.start - 0.708)).toBeLessThan(0.002);
    expect(Math.abs(pernet.committedPerCaCO3! - 0.714)).toBeLessThan(0.002);
    // Shinnecock SC mean at 420 µatm, 25.3 °C, T23-CO2SYS-M10 constants: ψ 0.676
    const shin = run('shinnecock_summer');
    expect(Math.abs(shin.psiEquilibrium.start - 0.676)).toBeLessThan(0.002);
    expect(Math.abs(shin.committedPerCaCO3! - 0.676)).toBeLessThan(0.003);
    // in-situ ψ of the supersaturated lagoon water is higher (synthesis B4: in situ ≠ equilibrium)
    expect(shin.psi.twinStart).toBeGreaterThan(shin.psiEquilibrium.start + 0.05);
  });

  it('OAE and DOCCS releases match synthesis E10 and reach pH 9.5', () => {
    const options = optionsOf('seacarb_default');
    for (const [id, expected] of [
      ['oae_release', 1610.2],
      ['doccs_release', 957.8],
    ] as const) {
      const b = loadPreset(SCENARIO_PRESETS.find((p) => p.id === id)!, { options });
      const proc = b.form.processes[0];
      const extent = Number(proc.rate.value) * Number(proc.rate.duration);
      expect(Math.abs(extent - expected) / expected).toBeLessThan(0.04);
      // closed box, no gas exchange: right after the release the water is at pH 9.5
      const built = buildBoxConfig({ ...b.form, closed: true, co2Exchange: false, duration: '2', outputStep: '0.05' }, { options, atmosphere: AIR });
      const r = runBox(built.config!);
      const i = r.times.findIndex((t) => t >= 1.05 - 1e-12);
      expect(r.run.pH[i]).toBeCloseTo(9.5, 8);
      expect(r.counterfactual.pH[i]).toBeLessThan(8.2);
    }
  });
});

describe('preset comparison lists and chemistry checks (BOX-1)', () => {
  for (const preset of SCENARIO_PRESETS) {
    it(`${preset.id}: every residence time in its comparison list keeps TA > 0 and Ω_aragonite ≥ 1 while calcifying`, () => {
      const options = optionsOf(preset.constantsPresetId);
      const b = loadPreset(preset, { options });
      const sweep = parseSweep(b.form.sweep);
      expect(sweep.error).toBeNull();
      // as the tab runs the comparison (index.tsx): flushed, then each τ_res
      const base = buildBoxConfig({ ...b.form, closed: false, residenceTime: String(sweep.values[0]) }, { options, atmosphere: AIR }).config!;
      for (const tres of sweep.values) {
        const r = runBox({ ...base, residenceTime: tres });
        expect(r.checks.minAlkalinity.value, `τ_res ${tres}`).toBeGreaterThan(0);
        expect(r.checks.alkalinityBelowZero).toBe(false);
        expect(r.checks.precipitationUndersaturated, `τ_res ${tres}`).toBe(false);
        expect(r.warnings.filter((w) => /TA went below zero|Ω_aragonite/.test(w))).toEqual([]);
      }
    });
  }

  it('the Shinnecock list stays below the contact time where Ω_aragonite falls below 1', () => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === 'shinnecock_summer')!;
    const options = optionsOf(preset.constantsPresetId);
    const b = loadPreset(preset, { options });
    expect(b.form.sweep).toBe('0.02, 0.05, 0.1');
    const c = buildBoxConfig(b.form, { options, atmosphere: AIR }).config!;
    // the provenance and caveat state ≈0.135 d
    expect(runBox({ ...c, residenceTime: 0.13 }).checks.precipitationUndersaturated).toBe(false);
    expect(runBox({ ...c, residenceTime: 0.14 }).checks.precipitationUndersaturated).toBe(true);
    expect(b.provenance.some((p) => p.input === 'Residence times compared' && p.tag === 'A')).toBe(true);
    expect(preset.caveats.join(' ')).toMatch(/0\.135 d.*3\.5 d/);
  });
});

describe('organisms of the Chen p.6 farms (BOX-2)', () => {
  it('Zhangzidao is a scallop farm with a MISSING per-scallop rate; Sanggou stays oysters', () => {
    const options = optionsOf('seacarb_default');
    const zhang = loadPreset(SCENARIO_PRESETS.find((p) => p.id === 'zhangzidao_farm')!, { options });
    const sang = loadPreset(SCENARIO_PRESETS.find((p) => p.id === 'sanggou_farm')!, { options });
    expect(zhang.form.processes[0].label).toMatch(/scallop/i);
    expect(zhang.form.processes[0].label).not.toMatch(/oyster/i);
    expect(zhang.provenance.some((p) => /scallop/i.test(p.input) && p.tag === 'MISSING')).toBe(true);
    expect(zhang.provenance.some((p) => /Patinopecten yessoensis/.test(p.input) && p.tag === 'P' && /CHEN p\.6/.test(p.source))).toBe(true);
    expect(zhang.provenance.some((p) => /oyster/i.test(p.input))).toBe(false);
    const zp = SCENARIO_PRESETS.find((p) => p.id === 'zhangzidao_farm')!;
    expect(zp.missing.join(' ')).toMatch(/scallop/i);
    expect(zp.caveats.join(' ')).toMatch(/not an oyster farm/);
    expect(sang.form.processes[0].label).toMatch(/oyster/i);
    expect(sang.provenance.some((p) => /raft culture/.test(p.input))).toBe(true);
  });
});

describe('documented numbers and consistency checks of the presets', () => {
  it('Shinnecock: receiving-water background in situ vs at air equilibrium, as stated in the provenance (BOX-4)', () => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === 'shinnecock_summer')!;
    const options = optionsOf(preset.constantsPresetId);
    const b = loadPreset(preset, { options });
    const row = b.provenance.find((p) => p.input.startsWith('Receiving-water background'))!;
    expect(row.tag).toBe('A');
    const run = (background: 'inSitu' | 'airEquilibrium') =>
      runBox(buildBoxConfig({ ...b.form, receiving: { ...b.form.receiving, background } }, { options, atmosphere: AIR }).config!);
    const inSitu = run('inSitu');
    const atEq = run('airEquilibrium');
    expect(Math.abs(inSitu.counterfactual.pCO2[0] - 1060)).toBeLessThan(10); // "≈1060 µatm"
    expect(inSitu.receiving!.tau[0]).toBeCloseTo(7.6, 1); // "≈ 7.6 d"
    expect(Math.abs(atEq.receiving!.tau[0] - 26)).toBeLessThan(0.5); // "≈ 26 d"
    const seen = (r: ReturnType<typeof runBox>, label: string) => analyzeRun(r).horizons.find((h) => h.label === label)!.seenByAir.value!;
    expect(Math.round(100 * seen(inSitu, '1 week'))).toBe(35);
    expect(Math.round(100 * seen(atEq, '1 week'))).toBe(13);
    expect(Math.round(100 * seen(inSitu, '30 days'))).toBe(75);
    expect(Math.round(100 * seen(atEq, '30 days'))).toBe(41);
    expect(row.source).toMatch(/35 % vs 13 % at 1 week, 75 % vs 41 % at 30 days/);
    // the committed exchange does not depend on the choice
    expect(atEq.totals.downstream!.committedRealized).toBeCloseTo(inSitu.totals.downstream!.committedRealized, 9);
  });

  it('the CaCO₃ consistency check passes for every CaCO₃ preset (BOX-5)', () => {
    for (const preset of SCENARIO_PRESETS) {
      const options = optionsOf(preset.constantsPresetId);
      const b = loadPreset(preset, { options });
      const a = analyzeRun(runBox(buildBoxConfig(b.form, { options, atmosphere: AIR }).config!));
      const check = a.kpis.caco3Check;
      if (b.form.processes.every((p) => p.processId === 'caco3_precipitation')) {
        expect(check, preset.id).not.toBeNull();
        expect(check!.flagged, preset.id).toBe(false);
      } else {
        expect(check).toBeNull();
      }
    }
  });
});
