/**
 * Reef tab, anomaly tools (src/ui/modules/reef/{anomalyModel,AnomalyTools,ParamPanel,state,index}), external review R2
 * and the import's "Use that atmosphere":
 *  - "Fixed (central value)" takes the value of the input in the point kernel above; the Monte Carlo then gives finite
 *    draws (all five fixed: the point kernel itself), and its request key holds the fixed values (never stale);
 *  - the distribution editor rejects ranges that reach outside the inputs' physical limits (u, h, L, m_s > 0, G ≥ 0),
 *    exactly where the science core refuses them, and seeds new ranges inside them (never around 0 after Fixed);
 *  - a stored or imported distribution that cannot be used falls back to the default with a warning naming the input;
 *  - the import notice offers a saved atmosphere only when it is valid, and says that it changes Settings for every tab.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { defaultTransitSpec, quantileOf, transitTimeDistribution, type Dist } from '../src/models/reef';
import { TRANSIT_INPUT_LIMITS, transitInputProblem } from '../src/models/reef/anomaly';
import { formatNumber } from '../src/ui/lib/format';
import { ImportedSettingsNote } from '../src/ui/modules/reef';
import { AnomalyTools } from '../src/ui/modules/reef/AnomalyTools';
import {
  KERNEL_DIST_BOUNDS,
  KERNEL_DIST_ORDER,
  defaultAnomalyState,
  defaultKernelDists,
  defaultKernelForm,
  fixedKernelValues,
  kernelAt,
  kernelCentralValues,
  kernelDistParams,
  kernelDistProblem,
  kernelDistribution,
  kernelSpec,
  observed,
  parseKernelForm,
  restoreAnomalyState,
  sanitizeAnomalyState,
  type AnomalyToolsState,
  type KernelDistKey,
  type KernelDists,
} from '../src/ui/modules/reef/anomalyModel';
import { buildScenario, defaultState, distSupport, distToForm, formToDist, kindsFor, parseScenarioFile, seedForm, serializeScenarioFile } from '../src/ui/modules/reef/state';

const T23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };
const noop = () => undefined;
const point = parseKernelForm(defaultKernelForm()).input!;
const refs = observed(T23).references;
const withFixed = (k: KernelDistKey, base: KernelDists = defaultKernelDists()): KernelDists => ({ ...base, [k]: { kind: 'fixed' } });
const median = (dist: Dist) => quantileOf({ id: 'x', label: 'x', symbol: 'x', unit: '', group: 'site', value: Number.NaN, dist, source: '', status: 'MA', note: '' }, 0.5);
/** Server-rendered HTML as text: React's separators between adjacent text nodes removed. */
const plain = (html: string) => html.replace(/<!-- -->/g, '');
const render = (state: AnomalyToolsState) =>
  plain(renderToString(createElement(AnomalyTools, { options: T23, atmosphere: ATM, constantsLabel: 'T23', recommended: null, onUseRecommended: noop, state, onChange: noop })));

describe('Fixed takes the value of the input in the point kernel', () => {
  for (const k of KERNEL_DIST_ORDER) {
    it(`Fixed ${k}: finite draws that use the point kernel's ${k} (reported case: Fixed current speed)`, () => {
      const dists = withFixed(k);
      const values = fixedKernelValues(dists, point);
      expect(values).toEqual({ [k]: point[k] });
      const d = kernelDistribution(kernelSpec(dists, point.base, T23, values), 300, 1, refs);
      expect(d.dTA.every(Number.isFinite) && d.dpH.every(Number.isFinite) && d.dOmegaCalcite.every(Number.isFinite)).toBe(true);
      expect(d.dTA.every((x) => x < 0)).toBe(true);
      // the core's run with that value, draw for draw
      const core = transitTimeDistribution({ ...defaultTransitSpec(point.base, T23), [k]: { kind: 'fixed' }, values: { [k]: point[k] } }, 300, 1);
      expect(Array.from(d.dTA)).toEqual(Array.from(core.dTA));
      // doubling the point value scales every draw as the kernel says: ΔTA ∝ G·m_s·L/(h·u)
      const doubled = kernelDistribution(kernelSpec(dists, point.base, T23, { [k]: 2 * point[k] }), 300, 1, refs);
      const factor = k === 'depth' || k === 'currentCmPerS' ? 0.5 : 2;
      for (let i = 0; i < 300; i++) expect(doubled.dTA[i]).toBeCloseTo(factor * d.dTA[i], 9);
    });
  }

  it('all five inputs fixed: every draw is the point kernel of the tab', () => {
    const all = Object.fromEntries(KERNEL_DIST_ORDER.map((j) => [j, { kind: 'fixed' }])) as KernelDists;
    const d = kernelDistribution(kernelSpec(all, point.base, T23, fixedKernelValues(all, point)), 25, 1, refs);
    const p = kernelAt(point, T23);
    for (const x of d.dTA) expect(x).toBe(p.dTA);
    for (const x of d.dpH) expect(x).toBe(p.dpH);
    for (const x of d.dOmegaCalcite) expect(x).toBe(p.dOmegaCalcite);
  });

  it('the card runs with Fixed u and follows the point kernel’s u (request key)', () => {
    const s = { ...defaultAnomalyState(), dists: withFixed('currentCmPerS'), n: '400' };
    const html2 = render(s);
    expect(html2).not.toContain('The kernel distribution failed');
    const expected2 = kernelDistribution(kernelSpec(s.dists, point.base, T23, { currentCmPerS: 2 }), 400, 1, refs);
    expect(html2).toContain(`Median ${formatNumber(expected2.percentiles.dTA.p50, { sig: 3 })}; 95% interval`);
    expect(html2).toContain('The value of this input in the transit-time kernel above is used in every draw (no uncertainty).');
    // the point kernel's u changes: the fixed value and the draws follow it
    const html4 = render({ ...s, kernel: { ...s.kernel, current: '4' } });
    const expected4 = kernelDistribution(kernelSpec(s.dists, point.base, T23, { currentCmPerS: 4 }), 400, 1, refs);
    expect(expected4.percentiles.dTA.p50).toBeCloseTo(expected2.percentiles.dTA.p50 / 2, 10); // ΔTA ∝ 1/u
    expect(html4).toContain(`Median ${formatNumber(expected4.percentiles.dTA.p50, { sig: 3 })}; 95% interval`);
    // the key holds the point values of the fixed inputs only
    expect(fixedKernelValues(defaultKernelDists(), point)).toEqual({});
    expect(fixedKernelValues(withFixed('G', withFixed('depth')), { ...point, depth: 1.7 })).toEqual({ G: point.G, depth: 1.7 });
  });

  it('an invalid point kernel stops the draws with a note instead of an unexplained error', () => {
    const html = render({ ...defaultAnomalyState(), dists: withFixed('currentCmPerS'), kernel: { ...defaultKernelForm(), current: '' } });
    expect(html).toContain('Fix the transit-time kernel inputs above to run the draws: they use its base water and the value of each input set to Fixed.');
    expect(html).not.toContain('The kernel distribution failed');
    expect(html).not.toContain('TA and DIC must be finite');
    expect(html).toContain('Each distribution must stay inside its input’s physical limits: u, h, L and m_s &gt; 0, G ≥ 0.');
  });

  it('a diverging point kernel or speed sweep is explained, not drawn with a negative TA', () => {
    // u = 0.002 cm s⁻¹: ΔTA ≈ −3450 µmol kg⁻¹, more than the base water's TA (before: evaluated at TA < 0, ΔpH ≈ −5)
    const html = render({ ...defaultAnomalyState(), kernel: { ...defaultKernelForm(), current: '0.002' } });
    expect(html).toContain('This kernel cannot be evaluated');
    expect(html).toContain('would remove all the TA or DIC of the base water');
    // the point at u = 20 is fine but the sweep down to 0.2 cm s⁻¹ is not at G = 2000: the curve is replaced by the reason
    const sweep = render({ ...defaultAnomalyState(), kernel: { ...defaultKernelForm(), G: '2000', current: '20' } });
    expect(sweep).not.toContain('This kernel cannot be evaluated');
    expect(sweep).toContain('The curve over current speeds from 0.2 to 20 cm s⁻¹ cannot be drawn with these inputs: Transit-time kernel: ΔTA = ');
    expect(sweep).not.toContain('Expected anomaly vs current speed');
  });

  it('a direct call without the fixed value names the input', () => {
    expect(() => kernelDistribution(kernelSpec(withFixed('currentCmPerS'), point.base, T23), 10, 1, refs)).toThrow(/^Current speed u: “Fixed” needs a central value/);
    expect(() => kernelDistribution(kernelSpec(withFixed('depth'), point.base, T23), 10, 1, refs)).toThrow(/^Water depth h: “Fixed” needs a central value/);
  });
});

describe('the distribution editor keeps every input inside its physical limits', () => {
  const REJECTED: Dist[] = [
    { kind: 'uniform', min: -5, max: 5 },
    { kind: 'uniform', min: 0, max: 20 },
    { kind: 'normal', mean: 2, sd: 2 },
    { kind: 'normal', mean: 2, sd: 2, min: 0 },
    { kind: 'triangular', min: -1, mode: 2, max: 10 },
    { kind: 'beta', alpha: 2, beta: 2, min: -1, max: 5 },
    { kind: 'beta', alpha: 2, beta: 2 },
  ];
  const ACCEPTED: Dist[] = [
    { kind: 'uniform', min: 0.5, max: 20 },
    { kind: 'loguniform', min: 0.2, max: 20 },
    { kind: 'normal', mean: 5, sd: 1 },
    { kind: 'normal', mean: 2, sd: 2, min: 0.1 },
    { kind: 'lognormal', mean: 2, sd: 1 },
    { kind: 'triangular', min: 1, mode: 2, max: 3 },
  ];

  it('u, h, L and m_s: a range reaching 0 or below is rejected with the limit named (the bounds the editor is given)', () => {
    for (const k of ['currentCmPerS', 'depth', 'pathLength', 'multiplier'] as KernelDistKey[]) {
      const p = kernelDistParams(defaultKernelDists(), defaultKernelDists()).params[KERNEL_DIST_ORDER.indexOf(k)];
      expect(p.min).toBe(0);
      for (const d of REJECTED) {
        const r = formToDist(distToForm(d), p.label, KERNEL_DIST_BOUNDS[k]);
        expect(r.error, `${k} ${JSON.stringify(d)}`).toMatch(/outside this parameter’s limits \(> 0\)/);
      }
      for (const d of ACCEPTED) expect(formToDist(distToForm(d), p.label, KERNEL_DIST_BOUNDS[k]).error, `${k} ${JSON.stringify(d)}`).toBeNull();
    }
    expect(formToDist(distToForm({ kind: 'uniform', min: 0, max: 20 }), 'u', KERNEL_DIST_BOUNDS.currentCmPerS).error).toBe(
      'The distribution reaches 0 to 20, outside this parameter’s limits (> 0). The range must start above 0, not at it.',
    );
    expect(formToDist(distToForm({ kind: 'normal', mean: 2, sd: 2 }), 'u', KERNEL_DIST_BOUNDS.currentCmPerS).error).toMatch(/untruncated normal .*: truncate it above 0\.$/);
  });

  it('G may reach 0 but not below', () => {
    expect(formToDist(distToForm({ kind: 'uniform', min: -1, max: 5 }), 'G', KERNEL_DIST_BOUNDS.G).error).toMatch(/limits \(0 to ∞\)/);
    expect(formToDist(distToForm({ kind: 'uniform', min: 0, max: 5 }), 'G', KERNEL_DIST_BOUNDS.G).error).toBeNull();
    expect(formToDist(distToForm({ kind: 'normal', mean: 22.2, sd: 10.8, min: 0 }), 'G', KERNEL_DIST_BOUNDS.G).error).toBeNull();
    expect(formToDist(distToForm({ kind: 'lognormal', mean: 22.2, sd: 10.8 }), 'G', KERNEL_DIST_BOUNDS.G).error).toBeNull();
  });

  it('the editor and the science core accept and refuse the same distributions', () => {
    const cases: Dist[] = [
      ...REJECTED,
      ...ACCEPTED,
      { kind: 'normal', mean: 10, sd: 2 },
      { kind: 'normal', mean: 2, sd: 2, max: 5 },
      { kind: 'triangular', min: 0, mode: 2, max: 10 },
      { kind: 'empirical', values: [1, 2, 3] },
      { kind: 'empirical', values: [0, 1] },
      { kind: 'uniform', min: -1, max: 0 },
    ];
    for (const k of KERNEL_DIST_ORDER) {
      for (const d of cases) {
        const editor = formToDist(distToForm(d), k, KERNEL_DIST_BOUNDS[k]).error === null;
        expect(transitInputProblem(k, d) === null, `${k} ${JSON.stringify(d)}`).toBe(editor);
      }
      expect(KERNEL_DIST_BOUNDS[k]).toEqual(TRANSIT_INPUT_LIMITS[k].minExclusive ? { min: 0, minExclusive: true } : { min: 0 });
    }
  });

  it('new ranges are seeded inside the limits, around the point value after Fixed (never around 0)', () => {
    const central = kernelCentralValues(defaultKernelForm());
    expect(central).toEqual({ G: 22.2, multiplier: 2, depth: 2, pathLength: 5, currentCmPerS: 2 });
    for (const k of KERNEL_DIST_ORDER) {
      const i = KERNEL_DIST_ORDER.indexOf(k);
      // {}: the point value of the input is not a valid number; the seeds then come from the default range
      for (const c of [central, {}]) {
        const { params, originals } = kernelDistParams(withFixed(k), defaultKernelDists(), c);
        const p = params[i];
        expect(p.dist.kind).toBe('fixed');
        for (const kind of kindsFor(p, originals[i])) {
          if (kind === 'fixed') continue;
          const r = formToDist(seedForm(kind, p, params, originals[i], KERNEL_DIST_BOUNDS[k]), p.label, KERNEL_DIST_BOUNDS[k]);
          expect(r.error, `${k} → ${kind}`).toBeNull();
          expect(distSupport(r.dist!)!.lo, `${k} → ${kind}`).toBeGreaterThanOrEqual(0);
          const ref = c === central ? central[k]! : median(originals[i].dist);
          const m = median(r.dist!);
          expect(m, `${k} → ${kind}`).toBeGreaterThan(0.25 * ref);
          if (c === central && kind !== originals[i].dist.kind) expect(Math.abs(m / ref - 1), `${k} → ${kind}`).toBeLessThan(0.15);
        }
      }
    }
  });
});

describe('stored and imported anomaly-tool inputs', () => {
  const defaults = defaultKernelDists();

  it('restores event-specific assumptions and keeps the oxygen override attached to its original pair', () => {
    const pair = '7/27 02:30 SR1';
    const other = '7/27 02:30 SR2';
    const restored = restoreAnomalyState({
      pair, aou: '12.5',
      eventBudgets: { [other]: { nitrogen: 'ammonium', mixDIC: '2100' } },
      oxygenFile: { name: 'carbchem.csv', pairs: { [other]: { deltaAOU: 0, controlOxygen: 202 }, other: { deltaAOU: 100 } } },
    }).state;
    expect(restored.aouByPair).toEqual({ [pair]: '12.5' });
    expect(restored.eventBudgets[other]).toMatchObject({ nitrogen: 'ammonium', mixDIC: '2100' });
    expect(restored.eventBudgets[pair]).toBeUndefined();
    expect(restored.oxygenFile?.pairs).toEqual({ [other]: { deltaAOU: 0, controlOxygen: 202 } });
    expect(restoreAnomalyState(JSON.parse(JSON.stringify(restored))).state).toEqual(restored);
    expect(restoreAnomalyState({ pair, aou: '6.7' }).state.aouByPair).toEqual({});
    expect(restoreAnomalyState({ pair: other, aouByPair: { [other]: '' } }).state.aouByPair[other]).toBe('');
  });

  it('a distribution outside the limits restores as the default, with a warning naming the input', () => {
    const raw = { ...defaultAnomalyState(), dists: { ...defaults, currentCmPerS: { kind: 'uniform', min: -20, max: 20 } } };
    const r = restoreAnomalyState(JSON.parse(JSON.stringify(raw)));
    expect(r.state.dists).toBeNull(); // every distribution is the default again
    expect(r.warnings).toEqual([
      'Anomaly tools, current speed u: The distribution reaches −20 to 20, outside this parameter’s limits (> 0). The default distribution (log-uniform 0.2 – 20) is used.',
    ]);
    expect(sanitizeAnomalyState(raw)).toEqual(r.state);
  });

  it('good edits are kept next to a rejected one; Fixed is kept only with a valid point value', () => {
    const raw = {
      ...defaultAnomalyState(),
      dists: { ...defaults, depth: { kind: 'uniform', min: 1, max: 2 }, multiplier: { kind: 'normal', mean: 2, sd: 1 }, G: { kind: 'fixed' } },
    };
    const r = restoreAnomalyState(raw);
    expect(r.state.dists).toEqual({ ...defaults, depth: { kind: 'uniform', min: 1, max: 2 }, G: { kind: 'fixed' } });
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/^Anomaly tools, summer ÷ annual-mean multiplier m_s: The distribution reaches −2 to 6, outside this parameter’s limits \(> 0\)\. An untruncated normal/);
    // the saved point value of G is not a number: Fixed cannot be used
    const bad = restoreAnomalyState({ ...raw, kernel: { ...defaultKernelForm(), G: 'abc' } });
    expect(bad.state.dists!.G).toEqual(defaults.G);
    expect(bad.warnings).toContain(
      'Anomaly tools, areal gross calcification G: “Fixed” uses this input’s value in the transit-time kernel, which is not a valid number. The default distribution (lognormal mean 22.2, SD 10.8) is used.',
    );
  });

  it('unreadable, empirical and unknown distributions are reported; nothing saved gives no warning', () => {
    expect(restoreAnomalyState(undefined)).toEqual({ state: defaultAnomalyState(), warnings: [] });
    expect(restoreAnomalyState(null).warnings).toEqual([]);
    expect(restoreAnomalyState('x').warnings).toEqual(['Anomaly tools: the saved inputs could not be read; the defaults are used.']);
    expect(restoreAnomalyState({ dists: 3 }).warnings).toEqual(['Anomaly tools: the saved input distributions could not be read; the default distributions are used.']);
    const r = restoreAnomalyState({ dists: { ...defaults, pathLength: { kind: 'empirical', values: [5, 6] }, depth: { kind: 'gamma' }, G: { kind: 'uniform', min: 5, max: 1 } } });
    expect(r.state.dists).toBeNull();
    expect(r.warnings).toEqual([
      'Anomaly tools, water depth h: unknown distribution "gamma". The default distribution (uniform 1.5 – 2.5) is used.',
      'Anomaly tools, path length L: Empirical (bootstrap of listed values) is not available for the kernel inputs. The default distribution (uniform 5 – 10) is used.',
      'Anomaly tools, areal gross calcification G: uniform needs finite min < max. The default distribution (lognormal mean 22.2, SD 10.8) is used.',
    ]);
  });

  it('the same checks apply to the anomaly-tool inputs of a scenario file', () => {
    const s = defaultState();
    const tools = { ...defaultAnomalyState(), dists: { ...defaults, pathLength: { kind: 'uniform', min: -5, max: 10 } } };
    const imp = parseScenarioFile(serializeScenarioFile(s, buildScenario(s).scenario, null, new Date(0), { anomalyTools: tools }));
    const r = restoreAnomalyState(imp.anomalyTools);
    expect(r.state.dists).toBeNull();
    expect(r.warnings).toEqual(['Anomaly tools, path length L: The distribution reaches −5 to 10, outside this parameter’s limits (> 0). The default distribution (uniform 5 – 10) is used.']);
  });

  it('kernelDistProblem: Fixed needs a valid point value; empirical and Dirichlet are not offered', () => {
    expect(kernelDistProblem('currentCmPerS', { kind: 'fixed' }, 2)).toBeNull();
    expect(kernelDistProblem('currentCmPerS', { kind: 'fixed' }, undefined)).toMatch(/“Fixed” uses this input’s value/);
    expect(kernelDistProblem('currentCmPerS', { kind: 'fixed' }, 0)).toMatch(/“Fixed”/);
    expect(kernelDistProblem('G', { kind: 'fixed' }, 0)).toBeNull();
    expect(kernelDistProblem('depth', { kind: 'dirichlet', group: 'g', weight: 1 }, undefined)).toMatch(/Dirichlet share of a group is not available/);
    expect(kernelCentralValues({ ...defaultKernelForm(), current: '0', depth: '−1', G: '0' })).toEqual({ G: 0, multiplier: 2, pathLength: 5 });
  });
});

describe('the import notice and the saved atmosphere', () => {
  const note = (settings: unknown, atmosphere = { xCO2: 425, pressureAtm: 1 }) =>
    plain(renderToString(createElement(ImportedSettingsNote, { settings, options: T23, atmosphere, onUseConstants: noop, onUseAtmosphere: noop })));

  it('a valid saved atmosphere is offered with a label saying it changes Settings for every tab', () => {
    const html = note({ options: T23, atmosphere: { xCO2: 800, pressureAtm: 1 } });
    expect(html).toContain('The file was saved with xCO₂ 800 ppm at 1 atm (Settings: 425 ppm at 1 atm).');
    expect(html).toContain('>Use that atmosphere</button>');
    expect(html).toContain('(this changes the atmosphere in Settings for every tab).');
    expect(note({ options: T23, atmosphere: { xCO2: 425, pressureAtm: 1 } })).not.toContain('Use that atmosphere');
  });

  it('an invalid saved atmosphere is not offered, and the notice says it was ignored', () => {
    for (const atmosphere of [{ xCO2: 'abc', pressureAtm: -3 }, { xCO2: 800, pressureAtm: 0 }, { xCO2: 2e6, pressureAtm: 1 }, { xCO2: -5, pressureAtm: 1 }, { xCO2: 800 }, 'x']) {
      const html = note({ options: T23, atmosphere });
      expect(html, JSON.stringify(atmosphere)).not.toContain('Use that atmosphere');
      expect(html).toContain('The atmosphere saved in the file is not valid and is ignored (accepted: xCO₂ from 0 to 1000000 ppm, pressure from 0.05 to 10 atm).');
    }
    expect(note({ options: T23 })).not.toContain('not valid');
    expect(note(null)).toBe('');
  });

  it('different saved constants: the restore button says it changes Constants for every tab', () => {
    const t23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!;
    const other = CONSTANT_PRESETS.find((p) => p.id === 'co2sys_default')!;
    const html = plain(
      renderToString(createElement(ImportedSettingsNote, { settings: { options: t23.options }, options: other.options, atmosphere: { xCO2: 425, pressureAtm: 1 }, onUseConstants: noop, onUseAtmosphere: noop })),
    );
    expect(html).toContain(`The file was saved with different constants (${t23.label}); the active constants are used.`);
    expect(html).toContain(`>Use ${t23.label}</button> (this changes Constants for every tab).`);
  });
});
