/**
 * H1 and R1 in the rendered Reef model views (node, react-dom/server): the held part of a closed box with no gas
 * transfer appears in the KPIs, ledger tables, term table, horizon table and months table only when it is not 0; the
 * L2 table states its convention (periodic state, or a closed box's first year); the box-run view compares the held
 * potential and explains the spin-up chosen from τ_res. No NaN or undefined leaks into the page.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { runReefModel } from '../src/models/reef';
import { HorizonView } from '../src/ui/modules/reef/HorizonView';
import { executeBoxJob } from '../src/ui/modules/reef/jobs';
import { LedgersView, Readouts, type Scale } from '../src/ui/modules/reef/LedgersView';
import { buildScenario, presetState } from '../src/ui/modules/reef/state';
import { TimeCourseView } from '../src/ui/modules/reef/TimeCourseView';
import { basisLabel, inUnit, UNITS } from '../src/ui/modules/reef/units';

const ATM = { xCO2: 420, pressureAtm: 1 };
const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const noop = () => undefined;
const scale: Scale = { unit: 'mol', of: (x) => inUnit(x, 'mol'), label: UNITS.mol.label, basisLabel: basisLabel('footprint'), structure: false };

/** Text content without markup (React's text-node separators removed), whitespace collapsed. */
const text = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ');
const leak = (html: string) => /NaN|undefined/.exec(text(html).replace(/basis undefined|Density area basis UNDEFINED/gi, ''));

const state = presetState('tomasetti2023-sr1');
const { scenario } = buildScenario(state);
const run = (values: Record<string, number> = {}) => runReefModel({ scenario, options: T23, atmosphere: ATM, values });

function ledgers(values: Record<string, number> = {}) {
  const r = run(values);
  const html = renderToString(
    createElement(LedgersView, {
      r,
      scenario,
      state,
      scale,
      psiOverride: null,
      onSwitches: noop,
      onPsiOverride: noop,
      mcSummary: null,
      mcNote: null,
      meta: { constants: 'T23', atmosphere: '420 ppm' },
    }),
  );
  const kpis = renderToString(createElement(Readouts, { r, scale, psiOverride: null }));
  const horizon = renderToString(createElement(HorizonView, { r, input: { scenario, options: T23, atmosphere: ATM }, scale }));
  return { r, html: text(html), kpis: text(kpis), horizon: text(horizon), raw: [html, kpis, horizon] };
}

describe('closed box with no gas transfer (H1)', () => {
  it('ledgers, KPIs and horizon views show the held part and no realised or exported effect', () => {
    const { r, html, kpis, horizon, raw } = ledgers({ tau_res: Infinity, k600: 0 });
    expect(r.atmospheric.Lheld).toBe(r.atmospheric.L4);
    expect(html).toContain('Lheld Held in the box (never realised)');
    expect(html).toContain('Held in the box');
    expect(html).toContain('Identities: L3 + L5 + Lheld = L4');
    expect(html).not.toContain('it is 0 here');
    expect(html).toContain('Closed box (τ_res = ∞): the TA anomaly has no periodic state');
    expect(kpis).toContain('held in the closed box, never realised');
    expect(horizon).toContain('Ledger Lheld (held in the box, never realised)');
    expect(horizon).toContain('is held in the closed box with no gas transfer and is never realised');
    expect(horizon).toContain('Held fraction');
    expect(horizon).toContain('Exported fraction');
    // the Lheld row has its own "explain" entry (glossary), like the other ledger rows
    expect(raw[0]).toContain('aria-label="Explain: Lheld Held in the box"');
    for (const h of raw) expect(leak(h)).toBeNull();
  });

  it('the SR1 defaults show none of it (nothing is held), but name the identity and the exported fraction', () => {
    const { html, kpis, horizon, raw } = ledgers();
    expect(html).not.toContain('Lheld Held in the box');
    expect(raw[0]).not.toContain('Explain: Lheld');
    expect(html).toContain('Identities: L3 + L5 + Lheld = L4');
    expect(html).toContain('it is 0 here');
    expect(html).toContain('Flushed box: the periodic state, the annual cycle the box settles into.');
    expect(kpis).not.toContain('held in the closed box');
    expect(horizon).not.toContain('Ledger Lheld');
    expect(horizon).not.toContain('Held fraction');
    expect(horizon).toContain('Exported fraction');
    expect(horizon).toContain('Downstream fraction (of the exported part)');
    for (const h of raw) expect(leak(h)).toBeNull();
  });
});

describe('L2 convention (R1)', () => {
  it('a slowly flushed box says how long its periodic state takes to establish', () => {
    const { html } = ledgers({ tau_res: 280 });
    expect(html).toContain('Flushed box: the periodic state, the annual cycle the box settles into; with τ_res = 280 d it takes about 3·τ_res ≈ 2.3 yr to establish');
  });
});

describe('box-run view (R1 spin-up, H1 held row)', () => {
  const view = (spinUpYears: number | null) => {
    const tc = executeBoxJob({ kind: 'box', input: { scenario, options: T23, atmosphere: ATM, values: { tau_res: 280 } }, options: spinUpYears === null ? {} : { spinUpYears } });
    const html = renderToString(
      createElement(TimeCourseView, {
        box: { status: 'done', startedAt: 0, elapsedMs: 150, result: tc, key: 'k', error: null, mode: 'worker' },
        onRun: noop,
        onCancel: noop,
        stale: false,
        blocked: null,
        settings: { spinUpYears },
        onSettings: noop,
        areaFraction: scenario.box.areaFraction,
        presetFraction: scenario.box.areaFraction,
        presetNote: scenario.box.note,
        onAreaFraction: noop,
        unit: 'mol',
      }),
    );
    return { tc, html };
  };

  it('the default spin-up comes from τ_res (6 years at 280 d); the held-potential row and the rule are shown', () => {
    const { tc, html } = view(null);
    expect(tc.spinUpYears).toBe(6);
    const t = text(html);
    expect(t).toContain('Model default (from τ_res; 0 if closed)');
    expect(t).toContain('less than 0.1% of the start-up transient is left');
    expect(t).toContain('Held in the box (box: change over the year; linear: Lheld)');
    expect(t).toContain('spin-up 6 yr from the ambient water');
    expect(t).not.toContain('leaves about');
    // the footnote says whether the spin-up is the model default or chosen, and the share of the transient left
    expect(tc.spinUpAuto).toBe(true);
    expect(tc.spinUpTransient).toBeCloseTo(Math.exp((-6 * 365.25) / 280), 15);
    expect(t).toContain('spin-up 6 yr from the ambient water (model default; 0.04% of the start-up transient left)');
    expect(leak(html)).toBeNull();
  });

  it('a requested 1-year spin-up shows how much of the transient is left', () => {
    const { tc, html } = view(1);
    expect(tc.spinUpYears).toBe(1);
    expect(tc.spinUpAuto).toBe(false);
    expect(text(html)).toContain('a spin-up of 1 year leaves about 27% of the start-up transient');
    expect(text(html)).toContain('spin-up 1 yr from the ambient water (chosen; 27% of the start-up transient left)');
    expect(leak(html)).toBeNull();
  });

  it('a closed box (Chen oy2.0) reports its first year: no transient share, no NaN', () => {
    const chen = buildScenario(presetState('chen2025-oy2.0')).scenario;
    const tc = executeBoxJob({ kind: 'box', input: { scenario: chen, options: T23, atmosphere: ATM }, options: {} });
    expect(tc.spinUpYears).toBe(0);
    expect(tc.spinUpTransient).toBeNaN();
    const html = renderToString(
      createElement(TimeCourseView, {
        box: { status: 'done', startedAt: 0, elapsedMs: 150, result: tc, key: 'k', error: null, mode: 'worker' },
        onRun: noop,
        onCancel: noop,
        stale: false,
        blocked: null,
        settings: { spinUpYears: null },
        onSettings: noop,
        areaFraction: chen.box.areaFraction,
        presetFraction: chen.box.areaFraction,
        presetNote: chen.box.note,
        onAreaFraction: noop,
        unit: 'mol',
      }),
    );
    expect(text(html)).toContain('spin-up 0 yr from the ambient water (model default; a closed box has no periodic state)');
    expect(leak(html)).toBeNull();
  });
});
