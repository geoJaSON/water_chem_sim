/**
 * Reef model tab, render smoke test (node, no DOM: react-dom/server). Renders the whole tab with its default preset,
 * and every view with real science-core output for every preset (deterministic ledgers, horizon sweep, parameter
 * panel), a small Monte Carlo with its sensitivity analyses, a box-model time course and the anomaly tools, so that
 * render-time errors (undefined lookups, NaN leaking into the page, missing labels) are caught without a browser.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import {
  REEF_PRESET_IDS,
  runMonteCarlo,
  runReefModel,
  scenarioEngineOptions,
  signFlipTable,
  spearmanSensitivity,
  tornado,
  type SignFlipRow,
  type SpearmanRow,
  type TornadoResult,
} from '../src/models/reef';
import ReefModule from '../src/ui/modules/reef';
import { AnomalyTools } from '../src/ui/modules/reef/AnomalyTools';
import { HorizonView } from '../src/ui/modules/reef/HorizonView';
import { executeBoxJob } from '../src/ui/modules/reef/jobs';
import { LedgersView, Readouts, type Scale } from '../src/ui/modules/reef/LedgersView';
import { McControls, MonteCarloView } from '../src/ui/modules/reef/MonteCarloView';
import { ParamPanel } from '../src/ui/modules/reef/ParamPanel';
import { SENSITIVITY_TARGETS, type McState } from '../src/ui/modules/reef/runners';
import { ModelSwitches, PresetCard } from '../src/ui/modules/reef/ScenarioPanel';
import { SensitivityView } from '../src/ui/modules/reef/SensitivityView';
import { buildScenario, presetById, presetState } from '../src/ui/modules/reef/state';
import { TimeCourseView } from '../src/ui/modules/reef/TimeCourseView';
import { basisLabel, inUnit, UNITS } from '../src/ui/modules/reef/units';
import { SettingsProvider } from '../src/ui/settings';

const ATM = { xCO2: 420, pressureAtm: 1 };
const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const noop = () => undefined;

function scaleFor(perStructure: number, unit: 'mol' | 'gC' | 'tCO2' = 'mol', structure = false): Scale {
  return {
    unit,
    of: (x: number) => inUnit(x * (structure ? perStructure : 1), unit),
    label: UNITS[unit].label,
    basisLabel: basisLabel(structure ? 'structure' : 'footprint'),
    structure,
  };
}

/** Text content without markup (so attribute values do not count). */
const text = (html: string) => html.replace(/<[^>]*>/g, ' ');

/**
 * The text around the first NaN / undefined in the rendered text (null when clean), for a readable failure. Source
 * strings that use the word legitimately ("density area basis undefined", T23 p.4) are not leaks.
 */
function leak(html: string, pattern = /NaN|undefined/): string | null {
  const t = text(html)
    .replace(/\s+/g, ' ')
    .replace(/basis undefined|Density area basis UNDEFINED/gi, 'basis [not stated in the source]');
  const m = pattern.exec(t);
  return m ? t.slice(Math.max(0, m.index - 120), m.index + 40) : null;
}

describe('Reef model rendering', () => {
  it('renders the tab with its default preset', () => {
    const html = renderToString(createElement(SettingsProvider, null, createElement(ReefModule)));
    expect(html).toContain('How to read this');
    expect(html).toContain('Preset scenario');
    expect(html).toContain('MISSING');
    expect(html).toContain('L4 committed');
    expect(html).toContain('Atmospheric ledgers L3–L8');
    expect(html).toContain('Fodrie’s sign: positive = SOURCE');
    expect(leak(html)).toBeNull();
  });

  for (const id of REEF_PRESET_IDS) {
    it(`renders the inputs and the deterministic views for ${id}`, () => {
      const state = presetState(id);
      const { scenario, problems } = buildScenario(state);
      expect(problems).toEqual([]);
      const options = scenarioEngineOptions(scenario);
      const r = runReefModel({ scenario, options, atmosphere: ATM });
      const preset = presetById(id)!;
      for (const [unit, structure] of [
        ['mol', false],
        ['tCO2', Number.isFinite(r.units.perStructureFactor)],
      ] as const) {
        const scale = scaleFor(r.units.perStructureFactor, unit, structure);
        const ledgers = renderToString(
          createElement(LedgersView, {
            r,
            scenario,
            state,
            scale,
            psiOverride: null,
            onSwitches: noop,
            onPsiOverride: noop,
            mcSummary: null,
            mcNote: 'Run the Monte Carlo',
            meta: { constants: 'test', atmosphere: '420 ppm' },
          }),
        );
        expect(ledgers).toContain('Stock-based credit');
        expect(ledgers).toContain('Fodrie-style F');
        expect(ledgers).toContain('Chemistry-based (this model)');
        expect(ledgers).toContain('L8 Incremental');
        // REEF-2 / NEUTRAL-7: the cycle row says what its number contains; the dissolution rows are split by shell origin
        expect(ledgers).toContain('L4, cycle view (no credit for dissolving reef-formed cultch, whose formation lies outside this ledger');
        expect(ledgers).toContain('Dissolution of live shell (formation booked in Calcification)');
        expect(ledgers).toContain('Dissolution of reef-formed cultch (dropped in the cycle view)');
        expect(ledgers).not.toContain('no credit for re-dissolving shell formed here');
        // NEUTRAL-6: signed ψ in this app's convention (+ = into the water), with words
        expect(ledgers).not.toContain('forgoes the −ψ');
        expect(ledgers).toContain('burial forgoes the uptake (+ψ)');
        expect(leak(ledgers)).toBeNull();
        const kpis = renderToString(createElement(Readouts, { r, scale, psiOverride: 0.6 }));
        expect(leak(kpis)).toBeNull();
        const horizon = renderToString(createElement(HorizonView, { r, input: { scenario, options, atmosphere: ATM }, scale }));
        expect(horizon).toContain('Realisation by accounting horizon');
        expect(horizon).toContain('Ledger L3 (steady split)');
        // REEF-6: months whose water lies outside a sampled series are marked (Chen: 8 Jun–6 Oct only)
        if (id.startsWith('chen2025')) expect(text(horizon)).toContain('not measured');
        else expect(text(horizon)).not.toContain('not measured');
        expect(leak(horizon)).toBeNull();
      }
      const panel = renderToString(createElement(ParamPanel, { scenario, preset, edits: {}, problems: [], onValue: noop, onDist: noop, onReset: noop }));
      expect(panel).toContain('Site &amp; water');
      expect(leak(panel, /undefined/)).toBeNull();
      // REEF-8: A_reef (per-reef totals) is used, not listed under "Not used", and says that it is not sampled
      const inactiveBlocks = panel.match(/<details class="rf-inactive">[\s\S]*?<\/details>/g) ?? [];
      expect(inactiveBlocks.length).toBeGreaterThan(0); // every preset leaves the other mode's inputs unused
      expect(panel).toContain('id="rf-param-A_reef"');
      for (const b of inactiveBlocks) expect(b).not.toContain('id="rf-param-A_reef"');
      expect(panel).toContain('Used for the per-reef totals only');
      const card = renderToString(createElement(PresetCard, { state, preset, scenario, onLoad: noop }));
      expect(card).toContain(preset.flags[0].slice(0, 20).replace(/&/g, '&amp;'));
      const sw = renderToString(createElement(ModelSwitches, { state, preset, onMode: noop, onSwitches: noop }));
      expect(sw).toContain('Gas transfer');
    });
  }

  it('renders the Monte Carlo and sensitivity views with real draws', () => {
    const state = presetState('tomasetti2023-sr1');
    const { scenario } = buildScenario(state);
    const result = runMonteCarlo({ scenario, options: T23, atmosphere: ATM, draws: 40, seed: 2, psiOverride: 0.6 });
    const spearman: Record<string, SpearmanRow[]> = {};
    const signFlip: Record<string, SignFlipRow[]> = {};
    const tornadoes: Record<string, TornadoResult> = {};
    for (const t of SENSITIVITY_TARGETS) {
      spearman[t] = spearmanSensitivity(result, t, scenario);
      signFlip[t] = signFlipTable(result, t, scenario);
      tornadoes[t] = tornado({ scenario, options: T23, atmosphere: ATM, psiOverride: 0.6 }, t);
    }
    const outcome = { result, spearman, signFlip, tornado: tornadoes, scenario, key: 'k', mode: 'worker' as const };
    const mc: McState = { status: 'done', done: 40, total: 40, startedAt: 0, elapsedMs: 1234, outcome, error: null, mode: 'worker' };
    const view = renderToString(createElement(MonteCarloView, { mc, unit: 'gC', stale: false }));
    expect(view).toContain('P(net removal &gt; 0)');
    expect(view).toContain('Percentiles of every ledger output');
    expect(view).toContain('L4 with the fixed-ψ override');
    // VALUI-10: the result names its own scenario (the draws may be stale and from another preset)
    expect(text(view).replace(/\s+/g, ' ')).toContain(`${result.scenarioId} · seed 2`);
    expect(leak(view, /undefined/)).toBeNull();
    const controls = renderToString(createElement(McControls, { state, onMc: noop, mc, onRun: noop, onCancel: noop, stale: true, blocked: null }));
    expect(controls).toContain('Run Monte Carlo');
    expect(controls).toContain('run again');
    const sens = renderToString(createElement(SensitivityView, { outcome, unit: 'mol', stale: false }));
    expect(sens).toContain('Sign-flip table');
    expect(sens).toContain('One-at-a-time sensitivity');
    expect(sens).toContain('Spearman rank correlation');
    expect(leak(sens, /undefined/)).toBeNull();
    const empty = renderToString(createElement(SensitivityView, { outcome: null, unit: 'mol', stale: false }));
    expect(empty).toContain('run it on the Monte Carlo tab');
  });

  it('renders the box-model time course', () => {
    const state = presetState('tomasetti2023-sr2');
    const { scenario } = buildScenario(state);
    const tc = executeBoxJob({ kind: 'box', input: { scenario, options: T23, atmosphere: ATM }, options: {} });
    const html = renderToString(
      createElement(TimeCourseView, {
        box: { status: 'done', startedAt: 0, elapsedMs: 150, result: tc, key: 'k', error: null, mode: 'worker' },
        onRun: noop,
        onCancel: noop,
        stale: false,
        blocked: null,
        settings: { spinUpYears: null },
        onSettings: noop,
        areaFraction: scenario.box.areaFraction,
        presetFraction: scenario.box.areaFraction,
        presetNote: scenario.box.note,
        onAreaFraction: noop,
        unit: 'gC',
      }),
    );
    expect(html).toContain('Linear ledger vs integrated box model');
    expect(html).toContain('Cumulative ledgers over the reported year');
    expect(leak(html)).toBeNull();
  });

  it('renders the anomaly tools', () => {
    const html = renderToString(
      createElement(AnomalyTools, { options: T23, atmosphere: ATM, constantsLabel: 'T23', recommended: null, onUseRecommended: noop }),
    );
    expect(html).toContain('Transit-time kernel');
    expect(html).toContain('Three-tracer closure');
    expect(html).toContain('Slopes of ΔTA on ΔDIC');
    expect(html).toContain('Tomasetti et al. (2023) reef − control pairs');
    // CHEM-14: the 08:30 EDT event was about 3 h after sunrise, so the window is named, not "night or dawn"
    expect(html).toContain('6 of 9 events between 02:30 and 08:30 EDT (night or early morning)');
    expect(html).not.toContain('night or dawn');
    expect(leak(html)).toBeNull();
  });
});
