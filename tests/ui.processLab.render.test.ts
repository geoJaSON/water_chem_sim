/**
 * Server-render smoke test of the process-lab tab (node environment, no DOM): every view renders without throwing
 * for the default state and for a state with applied steps, and key texts (sign wording, ledgers, flags) appear.
 * Visual behaviour is checked separately in the browser; this guards the render paths.
 */
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { makeWaterState } from '../src/processes';
import ProcessLabModule from '../src/ui/modules/processLab';
import { BenchView } from '../src/ui/modules/processLab/BenchView';
import { BuilderView } from '../src/ui/modules/processLab/BuilderView';
import { CalcificationView } from '../src/ui/modules/processLab/CalcificationView';
import { ElectroView } from '../src/ui/modules/processLab/ElectroView';
import { FieldDataView } from '../src/ui/modules/processLab/FieldDataView';
import { equilibriumInfo, runLab, type LabAction, type LabContext } from '../src/ui/modules/processLab/logic/lab';
import { defaultLabState } from '../src/ui/modules/processLab/logic/scenario';
import { buildWater, resolveAtmosphere } from '../src/ui/modules/processLab/logic/water';
import { SettingsProvider } from '../src/ui/settings';

const noop = () => undefined;

function setup(actions: LabAction[], options = DEFAULT_OPTIONS) {
  const state = defaultLabState();
  const atm = resolveAtmosphere(state.atmosphere, { xCO2: 425, pressureAtm: 1 }, 25, 29);
  if (!atm.ok) throw new Error(atm.error);
  const built = buildWater(state.start, options, atm.value.atmosphere);
  if (!built.result?.ok) throw new Error('water');
  const ctx: LabContext = { options, atmosphere: atm.value.atmosphere };
  const run = runLab(built.result.value.water, actions, ctx);
  const current = run.steps[run.steps.length - 1];
  const eq = equilibriumInfo(current.state, ctx);
  return { state, atm, built, ctx, run, current, eq };
}

const steps: LabAction[] = [
  { kind: 'process', processId: 'caco3_precipitation', extent: 50 },
  { kind: 'temperature', temperature: 15 },
  { kind: 'equilibrate', fraction: 0.5 },
];

describe('process lab renders (server-side, no DOM)', () => {
  it('the module root renders the bench with the intro, ledgers and sign wording', () => {
    const html = renderToString(h(SettingsProvider, null, h(ProcessLabModule)));
    expect(html).toContain('How to read this');
    expect(html).toContain('Starting water');
    expect(html).toContain('MISSING');
  });

  it('the bench renders with applied steps, previews and both ledgers', () => {
    const s = setup(steps);
    const html = renderToString(
      h(BenchView, {
        options: DEFAULT_OPTIONS,
        start: s.state.start,
        setStart: noop,
        atmForm: s.state.atmosphere,
        setAtmForm: noop,
        built: s.built,
        atmosphere: s.atm,
        ctx: s.ctx,
        run: s.run,
        runError: null,
        current: s.current,
        eq: s.eq,
        cards: s.state.cards,
        updateCard: noop,
        category: 'all',
        setCategory: noop,
        showVectors: true,
        setShowVectors: noop,
        actionCount: steps.length,
        canRedo: false,
        onApply: noop,
        onUndo: noop,
        onRedo: noop,
        onReset: noop,
        onRemoveFailed: noop,
        applyConstants: noop,
        openSettings: noop,
        exportMeta: { constantSet: 'test', pHScale: 'total', atmosphere: 'test' },
      }),
    );
    expect(html).toContain('Stored carbon');
    expect(html).toContain('Committed');
    expect(html).toContain('to the air');
    expect(html).toContain('Temperature set to 15');
    // every palette card is rendered with an Apply button
    expect(html.split('>Apply<').length - 1).toBeGreaterThanOrEqual(20);
  });

  it('the calcification, builder, electrochemical and field-data views render', () => {
    const s = setup([]);
    const t23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
    const calc = renderToString(
      h(CalcificationView, { ctx: s.ctx, current: s.current, options: DEFAULT_OPTIONS, settings: s.state.teach, update: noop, onAppend: noop }),
    );
    expect(calc).toContain('Literal reading');
    const builder = renderToString(
      h(BuilderView, {
        ctx: s.ctx,
        current: s.current,
        options: DEFAULT_OPTIONS,
        settings: { ...s.state.builder, amounts: { ...s.state.builder.amounts, org_no3: '0.5', pyrite: '0.1' } },
        update: noop,
      }),
    );
    expect(builder).toContain('Break-even');
    const electro = renderToString(
      h(ElectroView, { current: s.current, eq: s.eq, options: DEFAULT_OPTIONS, settings: { ...s.state.electro, fate: 'stripped' }, update: noop }),
    );
    expect(electro).toContain('Oyster calcification');
    const field = renderToString(
      h(FieldDataView, { current: s.current, options: t23, settings: s.state.field, update: noop, onUseAsStart: noop }),
    );
    expect(field).toContain('two-vector decomposition');
    const user = renderToString(
      h(FieldDataView, {
        current: s.current,
        options: DEFAULT_OPTIONS,
        settings: { ...s.state.field, source: 'user', csv: 'label,group,TA,DIC,S,T\ne1,c,2100,1900,30,20\ne1,r,2080,1890,30,20', control: 'c' },
        update: noop,
        onUseAsStart: noop,
      }),
    );
    expect(user).toContain('Your samples');
  });

  it('review fixes are visible: Marin cited only for the proton routes, explicit F_out signs, unverified Minor Point', () => {
    const s = setup([]);
    const electro = renderToString(
      h(ElectroView, { current: s.current, eq: s.eq, options: DEFAULT_OPTIONS, settings: s.state.electro, update: noop }),
    );
    expect(electro).not.toMatch(/leave the animal into the surrounding water/);
    expect(electro).toContain('Marin et al. (2012, p.1111) list the possible proton routes');
    const builder = renderToString(h(BuilderView, { ctx: s.ctx, current: s.current, options: DEFAULT_OPTIONS, settings: s.state.builder, update: noop }));
    expect(builder).not.toContain('+ to air');
    expect(builder).toContain('neither supported nor refuted');
    expect(builder).not.toContain('or no measured permanent offset');
    // every F_out value shown in the lab carries its sign label (NEUTRAL-14: the declared exception to + = into the water)
    expect(builder).toContain('F<sub>out</sub> per unit (+ = to the air)');
    expect(builder).toContain('F<sub>out</sub> per mol CaCO₃ (+ = to the air)');
    expect(electro).toContain('Committed F<sub>out</sub> per L (+ = to the air)');
    expect(electro).toContain('Committed F<sub>out</sub> per mol CaCO₃ (+ = to the air)');
  });

  it('field data: no control taken from file order; ambiguous control labels and the pairing column are shown', () => {
    const s = setup([]);
    const reefFirst = renderToString(
      h(FieldDataView, {
        current: s.current,
        options: DEFAULT_OPTIONS,
        settings: { ...s.state.field, source: 'user', control: '', csv: 'label,group,TA,DIC,S,T\ne1,B,2080,1890,30,20\ne1,A,2100,1900,30,20' },
        update: noop,
        onUseAsStart: noop,
      }),
    );
    expect(reefFirst).toContain('Choose the control group');
    expect(reefFirst).toContain('Pairing by: <strong>label</strong>');
    const dup = renderToString(
      h(FieldDataView, {
        current: s.current,
        options: DEFAULT_OPTIONS,
        settings: {
          ...s.state.field,
          source: 'user',
          control: 'control',
          csv: 'label,group,TA,DIC,S,T\ne1,control,2100,1900,30,20\ne1,control,2101,1901,30,20\ne1,reef,2080,1890,30,20',
        },
        update: noop,
        onUseAsStart: noop,
      }),
    );
    expect(dup).toContain('occur more than once');
  });

  it('the bench reports the split of a mixing step and the per-kg basis of its preview', () => {
    const river = makeWaterState({ temperature: 15, salinity: 0, alkalinity: 500, dic: 520, oxygen: 280 });
    const mixSteps: LabAction[] = [{ kind: 'mix', endMember: river, endMemberLabel: 'river', fractionCurrent: 0.7 }];
    const s = setup(mixSteps);
    const html = renderToString(
      h(BenchView, {
        options: DEFAULT_OPTIONS,
        start: s.state.start,
        setStart: noop,
        atmForm: s.state.atmosphere,
        setAtmForm: noop,
        built: s.built,
        atmosphere: s.atm,
        ctx: s.ctx,
        run: s.run,
        runError: null,
        current: s.current,
        eq: s.eq,
        cards: s.state.cards,
        updateCard: noop,
        category: 'physical',
        setCategory: noop,
        showVectors: true,
        setShowVectors: noop,
        actionCount: mixSteps.length,
        canRedo: false,
        onApply: noop,
        onUndo: noop,
        onRedo: noop,
        onReset: noop,
        onRemoveFailed: noop,
        applyConstants: noop,
        openSettings: noop,
        exportMeta: { constantSet: 'test', pHScale: 'total', atmosphere: 'test' },
      }),
    );
    expect(html).toContain('Mixing steps: where the committed change comes from');
    expect(html).toContain('per kg of the water before this step');
    expect(html).toContain('per kg of the resulting water');
    expect(html).toContain('glacial ice storage removed ≈3% of ocean water');
  });
});
