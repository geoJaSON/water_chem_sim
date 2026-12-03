/**
 * Smoke test of the Science tab: server-side render of the whole module (node environment, no DOM). Catches runtime
 * errors in the components and checks that every section and the live tables render.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ScienceModule from '../src/ui/modules/science';
import { SettingsProvider } from '../src/ui/settings/SettingsContext';

let cached: { html: string; ms: number } | undefined;
/** The full render takes a second or two; render once per file and share it between the tests. */
function renderModule(): { html: string; ms: number } {
  if (!cached) {
    const t0 = performance.now();
    const html = renderToString(createElement(SettingsProvider, null, createElement(ScienceModule, { progressive: false })));
    cached = { html, ms: performance.now() - t0 };
  }
  return cached;
}

describe('Science tab render', () => {
  it('renders every section with live content and no error boundary text', () => {
    const { html, ms } = renderModule();
    for (const id of ['sci-intro', 'sci-carbonate', 'sci-processes', 'sci-airsea', 'sci-reef', 'sci-claims', 'sci-conflicts', 'sci-bibliography', 'sci-glossary', 'sci-minor-point', 'sci-electrochem']) {
      expect(html, id).toContain(`id="${id}"`);
    }
    for (const id of ['F1', 'F13', 'F25']) expect(html).toContain(`id="claim-${id}"`);
    expect(html).toContain('How to read this');
    expect(html).toContain('MISSING');
    expect(html).not.toContain('NaN');
    expect(html.length).toBeGreaterThan(100000);
    console.log(`server render: ${ms.toFixed(0)} ms, ${(html.length / 1024).toFixed(0)} kB`);
  });

  it('states sources and signs as the review found them (neutrality findings)', () => {
    const { html } = renderModule();
    // NEUTRAL-2 / CHEM-4: Marin's pumps move protons into mantle cells; the export is a mass-balance inference
    expect(html).not.toContain('leave the animal through proton pumps');
    expect(html).toContain('a mass-balance inference; Marin does not state it');
    // NEUTRAL-3: F3 is not a sink-side overreach example
    expect(html).not.toContain('F1, F3 and F21 on the sink side');
    // NEUTRAL-14 (declared exception): every statement of the sign rule in this tab names the Process lab's F_out
    expect(html).toContain('the Process lab shows committed exchange as F_out (+ = to the air)');
    expect(html).toContain('the Process lab shows committed exchange as F_out = ΔDIC − β·ΔTA (+ = to the air)');
    expect(html).toContain('the Process lab’s F_out columns are the other labelled exception');
    // NEUTRAL-15: the biodeposit counterfactual is all-aerobic, and this is said where the model is summarised
    expect(html).toContain('otherwise remineralised aerobically');
    // CHEM-14: the 08:30 event was ~3 h after sunrise, so the window is named, not "night or dawn"
    expect(html).not.toMatch(/events were\s+at night or dawn/);
    expect(html).toContain('between 02:30 and 08:30 EDT (night or early morning)');
    // CHEM-11: a missing measurement is not a refutation
    expect(html).toContain('Without such measurements the Minor Point is unverified');
  });
});
