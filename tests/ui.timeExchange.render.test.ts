/**
 * Time & exchange tab, render smoke test (node, no DOM: react-dom/server). Renders the whole tab with its default
 * scenario, and the results, flushing-comparison and explanation views with real model output for every preset, so
 * that render-time errors (missing labels, undefined lookups) are caught without a browser. Also: the comparison shows
 * each run's model warnings; the closure tile is labelled bookkeeping and never styled as a passed test; F5 is
 * attributed to HE24 only; a background away from air equilibrium is named; runs whose chemistry left the meaningful
 * range are not explained by τ_eq.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { SettingsProvider } from '../src/ui/settings';
import TimeExchangeModule from '../src/ui/modules/timeExchange';
import { ConfigPanel } from '../src/ui/modules/timeExchange/ConfigPanel';
import { ExplainPanel } from '../src/ui/modules/timeExchange/ExplainPanel';
import { buildBoxConfig, parseSweep } from '../src/ui/modules/timeExchange/model';
import { PresetPanel } from '../src/ui/modules/timeExchange/PresetPanel';
import { loadPreset, SCENARIO_PRESETS } from '../src/ui/modules/timeExchange/presets';
import { ResultsView } from '../src/ui/modules/timeExchange/ResultsView';
import { executeJob } from '../src/ui/modules/timeExchange/runner';
import { SweepView } from '../src/ui/modules/timeExchange/SweepView';

const AIR = { xCO2: 425, pressureAtm: 1 };

describe('Time & exchange rendering', () => {
  it('renders the tab with its default scenario', () => {
    const html = renderToString(createElement(SettingsProvider, null, createElement(TimeExchangeModule)));
    expect(html).toContain('How to read this');
    expect(html).toContain('Scenario presets');
    expect(html).toContain('MISSING');
    expect(html).toContain('Run the scenario to see the results');
  });

  for (const preset of SCENARIO_PRESETS) {
    it(`renders inputs, results and comparison for ${preset.id}`, () => {
      const options = CONSTANT_PRESETS.find((c) => c.id === preset.constantsPresetId)!.options;
      const b = loadPreset(preset, { options });
      const built = buildBoxConfig(b.form, { options, atmosphere: AIR });
      expect(built.config).not.toBeNull();
      const config = renderToString(
        createElement(ConfigPanel, { form: b.form, update: () => undefined, built, options, settingsAtmosphere: AIR }),
      );
      expect(config).toContain('Box and run');
      const panel = renderToString(
        createElement(PresetPanel, {
          preset,
          build: b,
          form: { ...b.form, depth: '99' },
          onLoad: () => undefined,
          activeConstants: undefined,
          onApplyConstants: () => undefined,
        }),
      );
      expect(panel).toContain(preset.title.replace(/&/g, '&amp;'));
      expect(panel).toContain('edited');
      const single = executeJob({ kind: 'single', config: built.config! });
      if (single.kind !== 'single') throw new Error('expected a single run');
      const results = renderToString(createElement(ResultsView, { outcome: single, pHScale: options.pHScale }));
      expect(results).toContain('Atmospheric CO₂ ledger');
      expect(results).toContain('Stored-carbon ledger');
      expect(results).not.toContain('NaN');
      const explain = renderToString(createElement(ExplainPanel, { outcome: single }));
      expect(explain).toContain('Halloran');
      const sweepValues = parseSweep(b.form.sweep).values.slice(0, 2);
      const sb = buildBoxConfig({ ...b.form, closed: false, residenceTime: String(sweepValues[0]) }, { options, atmosphere: AIR });
      const sweep = executeJob({ kind: 'sweep', config: { ...sb.config!, duration: Math.min(sb.config!.duration, 60) }, residenceTimes: sweepValues });
      if (sweep.kind !== 'sweep') throw new Error('expected a sweep');
      const sweepHtml = renderToString(createElement(SweepView, { outcome: sweep }));
      expect(sweepHtml).toContain('Flushing comparison');
    });
  }
});

describe('Time & exchange rendering: warnings, checks and wording', () => {
  const build = (id: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === id)!;
    const options = CONSTANT_PRESETS.find((c) => c.id === preset.constantsPresetId)!.options;
    const b = loadPreset(preset, { options });
    return { preset, options, b, built: buildBoxConfig(b.form, { options, atmosphere: AIR }) };
  };

  it('the flushing comparison shows every run’s model warnings and marks the run', () => {
    const { built } = build('pulse_flushing');
    const sweep = executeJob({ kind: 'sweep', config: { ...built.config!, duration: 20 }, residenceTimes: [1, 7] });
    if (sweep.kind !== 'sweep') throw new Error('expected a sweep');
    sweep.items[1].summary!.warnings = ['W'];
    const html = renderToString(createElement(SweepView, { outcome: sweep }));
    expect(html).toContain('Model warnings in the comparison');
    expect(html).toContain('W</li>');
    expect(html).toContain('tx-warnmark');
    expect(html).toContain('Bookkeeping closure');
  });

  it('the closure tile is bookkeeping, never shown as a passed test; F5 is attributed to HE24 only', () => {
    const { built } = build('pulse_flushing');
    const single = executeJob({ kind: 'single', config: built.config! });
    if (single.kind !== 'single') throw new Error('expected a single run');
    const html = renderToString(createElement(ResultsView, { outcome: single, pHScale: 'total' }));
    expect(html).not.toContain('tx-kpi--ok');
    expect(html).toContain('Bookkeeping closure');
    expect(html).toContain('not a test of the physics');
    expect(html).not.toContain('downstream split residual');
    const explain = renderToString(createElement(ExplainPanel, { outcome: single }));
    const f5 = explain.match(/<li><strong>F5<\/strong>[\s\S]*?<\/li>/)?.[0] ?? '';
    expect(f5).toContain('HE24 p.2');
    expect(f5).not.toContain('PER p.4');
    expect(f5).not.toMatch(/immediately|locally/);
  });

  it('Shinnecock: the background away from air equilibrium is named, with the in-situ linear expectation', () => {
    const { built, b, options } = build('shinnecock_summer');
    const single = executeJob({ kind: 'single', config: built.config! });
    if (single.kind !== 'single') throw new Error('expected a single run');
    const html = renderToString(createElement(ResultsView, { outcome: single, pHScale: options.pHScale }));
    expect(html).toContain('not at air equilibrium');
    expect(html).toContain('in-situ ψ');
    expect(html).toContain('counterfactual water in situ');
    const config = renderToString(createElement(ConfigPanel, { form: b.form, update: () => undefined, built, options, settingsAtmosphere: AIR }));
    expect(config).toContain('Receiving-water background');
    expect(config).toContain('a receiving water downstream still exchanges');
  });

  it('runs that leave the meaningful chemistry are not explained by τ_eq', () => {
    const { built, options } = build('shinnecock_summer');
    const single = executeJob({ kind: 'single', config: { ...built.config!, residenceTime: 5 } });
    if (single.kind !== 'single') throw new Error('expected a single run');
    const html = renderToString(createElement(ResultsView, { outcome: single, pHScale: options.pHScale }));
    expect(html).toContain('TA went below zero');
    expect(html).toContain('the comparison with the linear value does not apply');
    expect(html).not.toContain('τ_eq changes with it');
  });
});
