/**
 * Server-render smoke test of the process-lab tab (node environment, no DOM): every view renders without throwing
 * for the default state and for a state with applied steps, and key texts (sign wording, ledgers, flags) appear.
 * Visual behaviour is checked separately in the browser; this guards the render paths. Also the scenario load notice
 * (external review H2: saved Settings atmosphere, saved constants) and the field-data size notices (H3: CSV too
 * large for browser storage, on entry and on restore; rows after the 20,000-row cap).
 */
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, type EngineOptions } from '../src/engine';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { makeWaterState } from '../src/processes';
import ProcessLabModule from '../src/ui/modules/processLab';
import { BenchView } from '../src/ui/modules/processLab/BenchView';
import { BuilderView } from '../src/ui/modules/processLab/BuilderView';
import { CalcificationView } from '../src/ui/modules/processLab/CalcificationView';
import { ElectroView } from '../src/ui/modules/processLab/ElectroView';
import { FieldDataView } from '../src/ui/modules/processLab/FieldDataView';
import { ScenarioLoadNotice } from '../src/ui/modules/processLab/ScenarioNotice';
import { CSV_ROW_LIMIT } from '../src/ui/modules/processLab/logic/fieldData';
import { equilibriumInfo, runLab, type LabAction, type LabContext } from '../src/ui/modules/processLab/logic/lab';
import {
  defaultLabState,
  parseScenarioFile,
  scenarioLoadNotice,
  STORAGE_KEY,
  storableState,
  STORED_CSV_LIMIT,
  toScenarioFile,
  type LabState,
  type LoadNotice,
} from '../src/ui/modules/processLab/logic/scenario';
import { buildWater, resolveAtmosphere, type AtmosphereMode } from '../src/ui/modules/processLab/logic/water';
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

const AIR_800 = { xCO2: 800, pressureAtm: 1 };
const AIR_425 = { xCO2: 425, pressureAtm: 1 };

function loadedNotice(state: LabState, settingsAtmosphere = AIR_800, options: EngineOptions = DEFAULT_OPTIONS): LoadNotice {
  const parsed = parseScenarioFile(JSON.stringify(toScenarioFile(state, options, 'test set', settingsAtmosphere, '2026-12-02T00:00:00Z'), null, 2));
  if (!parsed.ok) throw new Error(parsed.error);
  return scenarioLoadNotice('scenario.json', parsed);
}

function renderNotice(notice: LoadNotice, settingsAtmosphere = AIR_425, labAtmosphereMode: AtmosphereMode = 'settings', options: EngineOptions = DEFAULT_OPTIONS) {
  return renderToString(
    h(ScenarioLoadNotice, { notice, options, settingsAtmosphere, labAtmosphereMode, onApplyConstants: noop, onUseSavedAtmosphere: noop, onDismiss: noop }),
  );
}

describe('scenario load notice (external review H2, Process lab)', () => {
  it('a lab that followed Settings at 800 ppm, loaded under 425 ppm: both atmospheres and a button for this tab only', () => {
    const notice = loadedNotice(defaultLabState());
    const html = renderNotice(notice);
    expect(html).toContain('callout--warn');
    expect(html).toContain('Loaded scenario.json');
    expect(html).toContain(
      'This scenario followed the Settings atmosphere: xCO₂ 800 ppm (dry air), 1 atm when it was saved; xCO₂ 425 ppm (dry air), 1 atm in Settings now.',
    );
    expect(html).toContain('>Use the saved atmosphere for this tab</button>');
    expect(html).toContain('Settings and the other tabs are not changed');
    expect(html).not.toContain('Apply the saved constants');
    // gone once the lab uses its own atmosphere (the button) or Settings match the saved atmosphere
    for (const html2 of [renderNotice(notice, AIR_425, 'xco2'), renderNotice(notice, AIR_800, 'settings')]) {
      expect(html2).not.toContain('Use the saved atmosphere');
      expect(html2).toContain('callout--info');
    }
  });

  it('no atmosphere notice when the saved lab used its own xCO₂, even if the lab follows Settings later (control)', () => {
    const own = { ...defaultLabState(), atmosphere: { mode: 'xco2' as const, xCO2: '800', pressureAtm: '1', pCO2: '420' } };
    const notice = loadedNotice(own);
    expect(notice.savedAtmosphere).toBeUndefined();
    for (const mode of ['xco2', 'settings'] as const) {
      const html = renderNotice(notice, AIR_425, mode);
      expect(html).not.toContain('Use the saved atmosphere');
      expect(html).not.toContain('This scenario followed the Settings atmosphere');
      expect(html).toContain('callout--info');
    }
  });

  it('saved constants: a named set by its label, a custom set option by option, while they differ from those in use', () => {
    const t23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
    const named = renderNotice(loadedNotice(defaultLabState(), AIR_425, t23));
    expect(named).toContain('The scenario was saved with “As Tomasetti et al. (2023), CO2SYS-style”; the constants in use differ in K1, K2, KF and total boron.');
    expect(named).toContain('>Apply the saved constants</button>');
    expect(named).toContain('this changes Constants for every tab');
    expect(named).not.toContain('Use the saved atmosphere');

    const custom: EngineOptions = { k1k2: 'millero2010', kso4: 'khoo1977', kf: 'dickson_riley1979', totalBoron: 'kulinski2018', pHScale: 'seawater' };
    const notice = loadedNotice(defaultLabState(), AIR_425, custom);
    const html = renderNotice(notice);
    expect(html).toContain(
      'The scenario was saved with a custom constant set (K1, K2: Millero (2010); KSO4: Khoo et al. (1977); KF: Dickson &amp; Riley (1979); total boron: Kuliński et al. (2018); pH: seawater scale); the constants in use differ in K1, K2, KSO4, KF, total boron and pH scale.',
    );
    // compared live: nothing to apply once the constants in use are the saved ones
    const same = renderNotice(notice, AIR_425, 'settings', custom);
    expect(same).not.toContain('Apply the saved constants');
    expect(same).toContain('callout--info');
  });

  it('a file without constants or a Settings atmosphere says so', () => {
    const file = toScenarioFile(defaultLabState(), DEFAULT_OPTIONS, 'x', AIR_800, '2026-12-02T00:00:00Z');
    const parsed = parseScenarioFile(JSON.stringify({ ...file, constants: undefined, settingsAtmosphere: undefined }));
    if (!parsed.ok) throw new Error(parsed.error);
    const html = renderNotice(scenarioLoadNotice('bare.json', parsed));
    expect(html).toContain('callout--warn');
    expect(html).toContain('The file does not record the constants it was saved with');
    expect(html).toContain('The file does not record the Settings atmosphere the lab followed');
  });
});

/** A narrow CSV (label, group, TA, DIC, S, T) of the given number of data rows. */
function narrowCsv(rows: number): string {
  const lines = ['label,group,TA,DIC,S,T'];
  for (let i = 0; i < rows; i++) lines.push(`2021-07-16T08:${String(i % 60).padStart(2, '0')} #${i},${i % 2 ? 'reef' : 'SC'},${2100 + (i % 37)},${1950 + (i % 23)},28.8,25.3`);
  return lines.join('\n');
}

describe('field-data CSV size notices (external review H3)', () => {
  it('a CSV too large for browser storage is flagged when it is entered', () => {
    const s = setup([]);
    const csv = narrowCsv(10_000);
    expect(csv.length).toBeGreaterThan(STORED_CSV_LIMIT);
    const field = (text: string) =>
      renderToString(
        h(FieldDataView, { current: s.current, options: DEFAULT_OPTIONS, settings: { ...s.state.field, source: 'user', csv: text, control: 'SC' }, update: noop, onUseAsStart: noop }),
      );
    const big = field(csv);
    expect(big).toContain('This CSV is not kept after a reload');
    expect(big).toContain(`The field-data CSV has ${csv.length.toLocaleString('en-US')} characters, more than the 400,000 kept in browser storage`);
    expect(field(narrowCsv(100))).not.toContain('not kept after a reload');
  });

  it('a file longer than the 20,000-row cap: the rows ignored are counted, not reported as "1 row(s) skipped"', () => {
    const s = setup([]);
    const html = renderToString(
      h(FieldDataView, {
        current: s.current,
        options: DEFAULT_OPTIONS,
        settings: { ...s.state.field, source: 'user', csv: narrowCsv(CSV_ROW_LIMIT + 5), control: 'SC', showVectors: false },
        update: noop,
        onUseAsStart: noop,
      }),
    );
    expect(html).toContain('5 row(s) after the first 20000 ignored');
    expect(html).toContain('Only the first 20000 data rows are used; the 5 row(s) after them are ignored.');
    expect(html).not.toContain('row(s) skipped');
  });

  it('restoring a session whose CSV was too large to store shows "Restored the last session with changes"', () => {
    const csv = narrowCsv(10_000);
    const state: LabState = { ...defaultLabState(), view: 'field', field: { ...defaultLabState().field, source: 'user', csv, control: 'SC' } };
    const store = new Map<string, string>([[STORAGE_KEY, JSON.stringify(storableState(state))]]);
    const g = globalThis as { window?: unknown };
    const hadWindow = 'window' in g;
    const previous = g.window;
    g.window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    };
    let html = '';
    try {
      html = renderToString(h(SettingsProvider, null, h(ProcessLabModule)));
    } finally {
      if (hadWindow) g.window = previous;
      else delete g.window;
    }
    expect(html).toContain('Restored the last session with changes');
    expect(html).toContain(
      `The field-data CSV (${csv.length.toLocaleString('en-US')} characters) was more than the 400,000 kept in browser storage, so it was not restored. Load the CSV file or a saved scenario again.`,
    );
  });
});
