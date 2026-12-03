/**
 * Process-lab field data and scenario files (src/ui/modules/processLab/logic/fieldData.ts, scenario.ts):
 *   - per-sample chemistry at each sample's own T and S reproduces Tomasetti et al. (2023) Table 5 with the T23
 *     constants (synthesis E1 tolerances);
 *   - label pairing reproduces tomasettiPairs(); anomaly means and the two-vector decomposition match synthesis D1 /
 *     F2 item 5 (ΔTA −30.4, ΔDIC −11.2, CaCO3-eq 15.2, DIC_org +4.0, SDs 13.6 / 24.0 from E16g); the unstable
 *     per-pair ratios of 7/27 (TW4 −20.27 / +30.29) are flagged;
 *   - user CSV parsing (header aliases, units in headers and unit suffixes such as the app's own export headers, fill
 *     values, bad rows reported), the pairing column chosen by priority with Date + Time paired together, ambiguous
 *     control labels left out, and the control group never taken from file order;
 *   - scenario state round trip and sanitising (the mixing end-member's air-equilibrium flag; restore warnings);
 *   - external review H2 (Process lab part): a scenario whose lab followed the Settings atmosphere, reopened under
 *     another Settings atmosphere, is flagged with both atmospheres, and using the saved one for the tab reproduces the
 *     saved results (800 vs 425 ppm: starting DIC 1969.6327, not 1870.0500); no notice for the lab's own xCO₂ or pCO₂;
 *     the saved atmosphere is validated; files without constants or atmosphere say so;
 *   - external review H3: a field-data CSV of any length survives a scenario file (19,900 rows × 18 columns, over
 *     5,000,000 characters); a CSV too large for browser storage is reported when it is dropped and on restore; rows
 *     after the 20,000-row cap are counted as ignored, not as one skipped row.
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { DEFAULT_OPTIONS, type EngineOptions } from '../src/engine';
import { makeWaterState, type Atmosphere } from '../src/processes';
import { tomasettiPairs } from '../src/data/tomasetti2023';
import {
  anomalies,
  CSV_ROW_LIMIT,
  csvProblemsTitle,
  decompose,
  defaultControlGroup,
  groupsOf,
  normalizeHeader,
  parseFieldCsv,
  sampleChemistry,
  summarize,
  tomasettiSamples,
} from '../src/ui/modules/processLab/logic/fieldData';
import { committedAir, runLab } from '../src/ui/modules/processLab/logic/lab';
import {
  csvTooLargeToStoreText,
  defaultLabState,
  describeConstantSet,
  differingConstants,
  parseScenarioFile,
  readSavedAtmosphere,
  restoreLabState,
  sanitizeAction,
  sanitizeLabState,
  savedAtmosphereMismatch,
  scenarioLoadNotice,
  storableState,
  STORED_CSV_LIMIT,
  toScenarioFile,
  type LabState,
} from '../src/ui/modules/processLab/logic/scenario';
import { buildWater, ownAtmosphereForm, parseConditions, resolveAtmosphere } from '../src/ui/modules/processLab/logic/water';

const t23 = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;

describe('Tomasetti et al. (2023) Table 5 overlay', () => {
  const samples = tomasettiSamples();

  it('per-sample chemistry at each sample’s own T and S reproduces the printed columns (E1 tolerances)', () => {
    expect(samples).toHaveLength(27);
    for (const s of samples) {
      const c = sampleChemistry(s, t23);
      expect(c.ok).toBe(true);
      if (!c.ok) continue;
      expect(Math.abs(c.value.pH - s.printed!.pHTotal)).toBeLessThan(0.006);
      expect(Math.abs(c.value.pCO2 / s.printed!.pCO2 - 1)).toBeLessThan(2e-4);
      expect(Math.abs(c.value.CO3 - s.printed!.CO3)).toBeLessThan(0.06);
      expect(Math.abs(c.value.omegaCalcite - s.printed!.omegaCalcite)).toBeLessThan(0.006);
      expect(c.value.psiInSitu).toBeGreaterThan(0.67);
      expect(c.value.psiInSitu).toBeLessThan(0.93);
    }
  });

  it('pairs reef and control samples by label exactly as tomasettiPairs()', () => {
    const { anomalies: a, unpaired, duplicateControls } = anomalies(samples, 'SC');
    expect(unpaired).toBe(0);
    expect(duplicateControls).toBe(0);
    const ref = tomasettiPairs();
    expect(a).toHaveLength(ref.length);
    expect(a).toHaveLength(18);
    for (const p of ref) {
      const m = a.find((x) => x.label === p.event && x.group === p.reef.site);
      expect(m?.dTA).toBeCloseTo(p.reef.alkalinity - p.control.alkalinity, 10);
      expect(m?.dDIC).toBeCloseTo(p.reef.dic - p.control.dic, 10);
    }
  });

  it('anomaly means and the two-vector decomposition match the synthesis (D1, F2 item 5, E16g)', () => {
    const { anomalies: a } = anomalies(samples, 'SC');
    const dTA = summarize(a.map((x) => x.dTA));
    const dDIC = summarize(a.map((x) => x.dDIC));
    const caco3 = summarize(a.map((x) => x.caco3Eq));
    const org = summarize(a.map((x) => x.dicOrg));
    expect(dTA.mean).toBeCloseTo(-30.4, 1);
    expect(dTA.median).toBeCloseTo(-34.35, 6);
    expect(dDIC.mean).toBeCloseTo(-11.2, 1);
    expect(caco3.mean).toBeCloseTo(15.2, 1);
    expect(org.mean).toBeCloseTo(4.0, 1);
    expect(caco3.sd).toBeCloseTo(13.6, 1);
    expect(org.sd).toBeCloseTo(24.0, 1);
    expect(dTA.mean / dDIC.mean).toBeCloseTo(2.7, 1); // "ratio of 2.7, steeper than s"
  });

  it('flags the unstable 7/27 per-pair ratios (TW4: −20.27 and +30.29)', () => {
    const { anomalies: a } = anomalies(samples, 'SC');
    const unstable = a.filter((x) => x.ratioUnstable);
    expect(unstable.map((x) => Number(x.ratio.toFixed(2))).sort((p, q) => p - q)).toEqual([-20.27, 30.29]);
    expect(unstable.every((x) => x.label === '7/27 02:30')).toBe(true);
  });

  it('decomposition identities: CaCO3-eq = −ΔTA/2 and DIC_org = ΔDIC − ΔTA/2', () => {
    expect(decompose(-30, -10)).toEqual({ caco3Eq: 15, dicOrg: 5 });
    expect(groupsOf(samples)).toEqual(['SC', 'SR1', 'SR2']);
  });
});

describe('user CSV', () => {
  it('reads aliased headers with units, pairs by label and reports bad rows', () => {
    const text = [
      'Event,Site,TA (µmol/kg),DIC [umol/kg],Salinity,Temp (°C)',
      'e1,control,2100,1900,30,20',
      'e1,reef,2080,1895,30.1,20.2',
      'e2,control,2110,1910,30,21',
      'e2,reef,NA,1900,30,21',
      'e3,reef,2050,1880,29,22',
    ].join('\n');
    const r = parseFieldCsv(text);
    expect(r.samples).toHaveLength(4);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/Line 5/);
    const a = anomalies(r.samples, 'control');
    expect(a.anomalies).toHaveLength(1);
    expect(a.anomalies[0].dTA).toBeCloseTo(-20, 12);
    expect(a.unpaired).toBe(1); // e3 has no control
  });

  it('explains missing columns', () => {
    const r = parseFieldCsv('a,b,c\n1,2,3');
    expect(r.samples).toHaveLength(0);
    expect(r.errors[0]).toMatch(/Missing column/);
    expect(normalizeHeader('TA (µmol/kg)')).toBe('ta');
    expect(normalizeHeader('Temperature °C')).toBe('temperature');
  });

  it('solves user samples with the engine (any constants)', () => {
    const r = parseFieldCsv('TA,DIC,S,T\n2300,2000,35,25');
    const c = sampleChemistry(r.samples[0], DEFAULT_OPTIONS);
    expect(c.ok).toBe(true);
  });
});

describe('user CSV: review fixes (CHEM-2, CHEM-8, CHEM-12, VALUI-5)', () => {
  // Tomasetti et al. (2023) Table 5 rows (T, S, TA, DIC)
  const rows716 = [
    ['2021-07-16', '08:30', 'SC', '25.828', '28.95', '2138.7', '2053.5'],
    ['2021-07-16', '08:30', 'SR1', '26.093', '28.81', '2082.4', '2031.2'],
    ['2021-07-16', '14:45', 'SC', '27.261', '29.45', '2022.3', '1800.66'],
    ['2021-07-16', '14:45', 'SR1', '27.149', '29.47', '2023.3', '1817.25'],
  ];

  it('Date and Time columns are paired together (Date first)', () => {
    const r = parseFieldCsv(['Date,Time,Site,T,S,TA,DIC', ...rows716.map((x) => x.join(','))].join('\n'));
    expect(r.errors).toEqual([]);
    expect(r.pairingBy).toBe('Date + Time');
    expect(r.pairingWeak).toBe(false);
    const a = anomalies(r.samples, 'SC');
    expect(a.duplicateControls).toBe(0);
    const late = a.anomalies.find((x) => x.label === '2021-07-16 14:45')!;
    expect(late.dTA).toBeCloseTo(1.0, 9);
    expect(late.dDIC).toBeCloseTo(16.59, 9);
    expect(a.anomalies.find((x) => x.label === '2021-07-16 08:30')!.dTA).toBeCloseTo(2082.4 - 2138.7, 9);
  });

  it('Time before Date: the 8/11 reef sample is paired with the 8/11 control, not the 8/10 one', () => {
    const text = [
      'Time,Date,Site,T,S,TA,DIC',
      '05:15,2021-08-10,SC,23.62,28.58,2106.4,2094.48',
      '05:15,2021-08-10,SR1,23.242,28.29,2105,2141.64',
      '05:15,2021-08-11,SC,24.6,28.25,2095.7,2077.61',
      '05:15,2021-08-11,SR1,24.577,28.23,2090.9,2067.77',
    ].join('\n');
    const r = parseFieldCsv(text);
    expect(r.pairingBy).toBe('Date + Time');
    const a = anomalies(r.samples, 'SC');
    const p811 = a.anomalies.find((x) => x.reef.line === 5)!;
    expect(p811.control.line).toBe(4);
    expect(p811.dTA).toBeCloseTo(-4.8, 9);
    expect(p811.dDIC).toBeCloseTo(-9.84, 9);
  });

  it('an explicit label column beats Date and Time whatever the column order; a date alone is flagged as weak', () => {
    const r = parseFieldCsv('Date,label,Site,TA,DIC,S,T\n2021-07-16,e1,SC,2100,2000,29,25');
    expect(r.columns.label).toBe(1);
    expect(r.pairingBy).toBe('label');
    expect(parseFieldCsv('Date,Site,TA,DIC,S,T\n2021-07-16,SC,2100,2000,29,25').pairingWeak).toBe(true);
    expect(parseFieldCsv('DateTime (UTC),Site,TA,DIC,S,T\n2021-07-16T12:30Z,SC,2100,2000,29,25').pairingBy).toBe('DateTime (UTC)');
    expect(parseFieldCsv('Site,TA,DIC,S,T\nSC,2100,2000,29,25').pairingBy).toBe('');
  });

  it('the app’s own field-sample export can be read back (unit-suffixed headers)', () => {
    const header = 'label,group,T_C,S,TA_umol_kg,DIC_umol_kg,pH_total,pCO2_uatm,CO3_umol_kg,omega_calcite,omega_aragonite,revelle,psi_in_situ,error';
    const r = parseFieldCsv(`${header}\ne1,SC,25.3,28.8,2098.2,2010.1,7.6,1190,80,2,1.3,14,0.7,`);
    expect(r.errors).toEqual([]);
    expect(r.samples).toHaveLength(1);
    expect(r.samples[0]).toMatchObject({ label: 'e1', group: 'SC', temperature: 25.3, salinity: 28.8, alkalinity: 2098.2, dic: 2010.1 });
    expect(normalizeHeader('TA_umol_kg')).toBe('ta');
    expect(normalizeHeader('DIC_umol_kg')).toBe('dic');
    expect(normalizeHeader('Temp_C')).toBe('temp');
    expect(normalizeHeader('Sal_psu')).toBe('sal');
    expect(normalizeHeader('T_C')).toBe('t');
    expect(normalizeHeader('TA µmol kg−1')).toBe('ta');
    expect(normalizeHeader('DIC')).toBe('dic');
    expect(normalizeHeader('TA (µmol/kg)')).toBe('ta');
  });

  it('numeric fill codes (−999, −9999) are missing values, TA must be > 0 and T above freezing', () => {
    const text = 'label,group,TA,DIC,S,T\ne1,SC,2100,2000,29,25\ne1,SR1,-999,2010,29,25\ne2,SC,2110,2005,29,25\ne2,SR1,2080,2001,29,25';
    const r = parseFieldCsv(text);
    expect(r.samples).toHaveLength(3);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^Line 3: missing or invalid TA/);
    const a = anomalies(r.samples, 'SC');
    expect(summarize(a.anomalies.map((x) => x.dTA)).mean).toBeCloseTo(-30, 12);
    const bad = parseFieldCsv('TA,DIC,S,T\n-9,2000,29,25\n2100,-9999,29,25\n2100,2000,29,-5');
    expect(bad.samples).toHaveLength(0);
    expect(bad.errors[0]).toMatch(/Line 2: TA must be greater than 0/);
    expect(bad.errors[1]).toMatch(/Line 3: missing or invalid DIC/);
    expect(bad.errors[2]).toMatch(/Line 4: temperature -5 °C is below seawater freezing/);
  });

  it('a repeated control label is ambiguous: those pairs are left out and the label is reported', () => {
    const text = [
      'label,group,TA,DIC,S,T',
      'e1,control,2100,1900,30,20',
      'e1,control,2105,1902,30,20',
      'e1,reef,2080,1895,30,20',
      'e2,control,2110,1910,30,21',
      'e2,reef,2090,1900,30,21',
    ].join('\n');
    const a = anomalies(parseFieldCsv(text).samples, 'control');
    expect(a.anomalies.map((x) => x.label)).toEqual(['e2']);
    expect(a.duplicateLabels).toEqual(['e1']);
    expect(a.duplicateControls).toBe(1);
    expect(a.ambiguous).toBe(1);
    expect(a.unpaired).toBe(0);
  });

  it('the control group is never taken from file order', () => {
    expect(defaultControlGroup(['reef', 'control'], '')).toBe('control');
    expect(defaultControlGroup(['A', 'B'], '')).toBe('');
    expect(defaultControlGroup(['A', 'B'], 'B')).toBe('B');
    expect(defaultControlGroup(['SR1', 'SC', 'SR2'], 'missing')).toBe('SC');
    const r = parseFieldCsv('label,group,TA,DIC,S,T\n1,reef,2080,1890,30,20\n1,control,2100,1900,30,20');
    expect(groupsOf(r.samples)).toEqual(['reef', 'control']);
    expect(defaultControlGroup(groupsOf(r.samples), '')).toBe('control');
  });
});

describe('scenario state', () => {
  it('round-trips through a scenario file', () => {
    const state = defaultLabState();
    state.actions = [
      { kind: 'process', processId: 'caco3_precipitation', extent: 50 },
      { kind: 'temperature', temperature: 10 },
      {
        kind: 'mix',
        endMember: makeWaterState({ temperature: 12, salinity: 35, alkalinity: 2300, dic: 2050 }),
        endMemberLabel: 'ocean',
        fractionCurrent: 0.6,
      },
      { kind: 'equilibrate', fraction: 0.5 },
    ];
    const file = toScenarioFile(state, t23, 'As Tomasetti et al. (2023)', { xCO2: 425, pressureAtm: 1 }, '2026-12-02T00:00:00Z');
    const parsed = parseScenarioFile(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.warnings).toEqual([]);
    expect(parsed.state).toEqual(state);
    expect(parsed.constants).toEqual(t23);
  });

  it('drops invalid steps with a warning and rejects other modules', () => {
    const warnings: string[] = [];
    const s = sanitizeLabState(
      { actions: [{ kind: 'process', processId: 'nope', extent: 1 }, { kind: 'scale', factor: -1 }, { kind: 'scale', factor: 1.1 }] },
      warnings,
    );
    expect(s.actions).toEqual([{ kind: 'scale', factor: 1.1 }]);
    expect(warnings[0]).toMatch(/2 step/);
    expect(parseScenarioFile(JSON.stringify({ module: 'reef', version: 1 })).ok).toBe(false);
    expect(parseScenarioFile('not json').ok).toBe(false);
    // parameters are validated by the registry's hard limits
    expect(sanitizeAction({ kind: 'process', processId: 'base_assisted_precipitation', extent: 1, params: { base: 99 } })).toBeNull();
    expect(sanitizeAction({ kind: 'process', processId: 'bivalve_respiration', extent: 1, params: { RQ: 0.9, ON: 15 } })).not.toBeNull();
  });

  it('keeps the mixing end-member’s air-equilibrium flag; files without it replay the stored DIC (review CHEM-3)', () => {
    const endMember = makeWaterState({ temperature: 12, salinity: 35, alkalinity: 2300, dic: 2050 });
    const flagged = sanitizeAction({ kind: 'mix', endMember, endMemberLabel: 'L4 at air equilibrium', fractionCurrent: 0.5, endMemberAtEquilibrium: true });
    expect(flagged).toEqual({ kind: 'mix', endMember, endMemberLabel: 'L4 at air equilibrium', fractionCurrent: 0.5, endMemberAtEquilibrium: true });
    const old = sanitizeAction({ kind: 'mix', endMember, endMemberLabel: 'L4', fractionCurrent: 0.5 });
    expect(old && 'endMemberAtEquilibrium' in old).toBe(false);
    const junk = sanitizeAction({ kind: 'mix', endMember, endMemberLabel: 'L4', fractionCurrent: 0.5, endMemberAtEquilibrium: 'yes' });
    expect(junk && 'endMemberAtEquilibrium' in junk).toBe(false);
  });

  it('the re-oxidation of buried FeS₂/FeS survives a scenario file (review CHEM-1)', () => {
    const a = sanitizeAction({ kind: 'process', processId: 'buried_sulfide_reoxidation', extent: 3, params: { fFeS2: 0 } });
    expect(a).toEqual({ kind: 'process', processId: 'buried_sulfide_reoxidation', extent: 3, params: { fFeS2: 0 } });
    expect(sanitizeAction({ kind: 'process', processId: 'buried_sulfide_reoxidation', extent: 3, params: { fFeS2: 2 } })).toBeNull();
  });

  it('restoring the last session reports what the sanitiser had to drop (review VALUI-11)', () => {
    expect(restoreLabState(null).warnings).toEqual([]);
    expect(restoreLabState(undefined).warnings).toEqual([]);
    const r = restoreLabState({ actions: [{ kind: 'process', processId: 'no_such_process', extent: 1 }, { kind: 'scale', factor: 1.1 }] });
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/1 step\(s\) could not be read and was dropped/);
    expect(r.warnings[0]).toMatch(/different water/);
    expect(r.state.actions).toEqual([{ kind: 'scale', factor: 1.1 }]);
    expect(restoreLabState(defaultLabState()).warnings).toEqual([]);
  });
});

/**
 * The lab's chemistry as index.tsx derives it: the lab atmosphere resolved against the Settings atmosphere, the
 * starting water built with it, the steps replayed.
 */
function labResults(state: LabState, settingsAtmosphere: Atmosphere, options: EngineOptions = DEFAULT_OPTIONS) {
  const cond = parseConditions(state.start);
  const atm = resolveAtmosphere(state.atmosphere, settingsAtmosphere, cond.temperature, cond.salinity);
  if (!atm.ok) throw new Error(atm.error);
  const built = buildWater(state.start, options, atm.value.atmosphere);
  if (!built.result?.ok) throw new Error(built.result ? built.result.error : JSON.stringify(built.errors));
  const run = runLab(built.result.value.water, state.actions, { options, atmosphere: atm.value.atmosphere });
  const last = run.steps[run.steps.length - 1];
  return { startDIC: built.result.value.water.dic, finalDIC: last.state.dic, committed: committedAir(last), atmosphere: atm.value.atmosphere };
}

const AIR_800 = { xCO2: 800, pressureAtm: 1 };
const AIR_425 = { xCO2: 425, pressureAtm: 1 };

/** Save as the Save button does (pretty-printed JSON) and parse back. */
function saveAndLoad(state: LabState, settingsAtmosphere: Atmosphere, options: EngineOptions = DEFAULT_OPTIONS) {
  const text = JSON.stringify(toScenarioFile(state, options, 'test set', settingsAtmosphere, '2026-12-02T00:00:00Z'), null, 2);
  const parsed = parseScenarioFile(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return { text, parsed };
}

describe('scenario files and the Settings atmosphere (external review H2, Process lab)', () => {
  it('a lab that followed Settings at 800 ppm, reopened under 425 ppm, is flagged; the saved atmosphere for this tab reproduces DIC 1969.6327', () => {
    const state = defaultLabState(); // Shinnecock SC mean, start at air equilibrium, atmosphere from Settings
    expect(state.atmosphere.mode).toBe('settings');
    expect(state.start.atEquilibrium).toBe(true);
    const saved = labResults(state, AIR_800);
    expect(saved.startDIC).toBeCloseTo(1969.6327, 4);

    const { parsed } = saveAndLoad(state, AIR_800);
    if (!parsed.ok) return;
    expect(parsed.warnings).toEqual([]);
    expect(parsed.settingsAtmosphere).toEqual(AIR_800);
    // the reported problem: the lab follows the receiving session's Settings
    expect(labResults(parsed.state, AIR_425).startDIC).toBeCloseTo(1870.05, 3);

    const notice = scenarioLoadNotice('scenario.json', parsed);
    expect(notice.title).toBe('Loaded scenario.json');
    expect(notice.savedAtmosphere).toEqual(AIR_800);
    expect(savedAtmosphereMismatch(parsed.state.atmosphere.mode, notice.savedAtmosphere, AIR_425)).toEqual(AIR_800);
    expect(savedAtmosphereMismatch('settings', notice.savedAtmosphere, AIR_800)).toBeUndefined();
    expect(savedAtmosphereMismatch('settings', notice.savedAtmosphere, { xCO2: 800, pressureAtm: 0.9 })).toEqual(AIR_800);

    // "Use the saved atmosphere for this tab": the lab's own xCO₂ mode with the saved values
    const pinned = { ...parsed.state, atmosphere: ownAtmosphereForm(parsed.state.atmosphere, AIR_800) };
    expect(pinned.atmosphere).toEqual({ ...state.atmosphere, mode: 'xco2', xCO2: '800', pressureAtm: '1' });
    for (const settingsNow of [AIR_425, { xCO2: 600, pressureAtm: 0.9 }]) {
      const reopened = labResults(pinned, settingsNow);
      expect(reopened.atmosphere).toEqual(AIR_800);
      expect(reopened.startDIC).toBe(saved.startDIC);
    }
    // the mode is no longer 'settings', so the notice has nothing more to say
    expect(savedAtmosphereMismatch(pinned.atmosphere.mode, notice.savedAtmosphere, AIR_425)).toBeUndefined();
  });

  it('with steps, the saved atmosphere reproduces the final DIC and the committed exchange exactly', () => {
    const state: LabState = {
      ...defaultLabState(),
      actions: [
        { kind: 'process', processId: 'caco3_precipitation', extent: 50 },
        { kind: 'equilibrate', fraction: 1 },
      ],
    };
    const saved = labResults(state, AIR_800);
    const { parsed } = saveAndLoad(state, AIR_800);
    if (!parsed.ok) return;
    const unpinned = labResults(parsed.state, AIR_425);
    expect(saved.finalDIC).toBeCloseTo(1880.385, 4);
    expect(unpinned.finalDIC).toBeCloseTo(1786.1553, 4);
    expect(saved.committed).toBeCloseTo(-39.2477, 4);
    expect(unpinned.committed).toBeCloseTo(-33.8947, 4);
    const notice = scenarioLoadNotice('s.json', parsed);
    const pinned = { ...parsed.state, atmosphere: ownAtmosphereForm(parsed.state.atmosphere, notice.savedAtmosphere!) };
    const reopened = labResults(pinned, AIR_425);
    expect(reopened.finalDIC).toBe(saved.finalDIC);
    expect(reopened.committed).toBe(saved.committed);
  });

  it('no atmosphere notice when the lab used its own xCO₂ or air pCO₂ (control): those reopen unchanged', () => {
    const own: LabState = { ...defaultLabState(), atmosphere: { mode: 'xco2', xCO2: '800', pressureAtm: '1', pCO2: '420' } };
    const { parsed } = saveAndLoad(own, AIR_800);
    if (!parsed.ok) return;
    expect(parsed.warnings).toEqual([]);
    const notice = scenarioLoadNotice('own.json', parsed);
    expect(notice.savedAtmosphere).toBeUndefined();
    expect(savedAtmosphereMismatch(parsed.state.atmosphere.mode, parsed.settingsAtmosphere, AIR_425)).toBeUndefined();
    for (const settingsNow of [AIR_425, { xCO2: 600, pressureAtm: 0.9 }]) {
      expect(labResults(parsed.state, settingsNow).startDIC).toBeCloseTo(1969.6327, 4);
    }
    const pco2: LabState = { ...defaultLabState(), atmosphere: { mode: 'pco2', xCO2: '425', pressureAtm: '1', pCO2: '780' } };
    const p = saveAndLoad(pco2, AIR_800).parsed;
    if (!p.ok) return;
    expect(scenarioLoadNotice('pco2.json', p).savedAtmosphere).toBeUndefined();
    expect(labResults(p.state, AIR_425).startDIC).toBe(labResults(pco2, AIR_800).startDIC);
  });

  it('the saved atmosphere is validated with the Settings bounds; the lab’s own xCO₂ mode accepts every one of them', () => {
    expect(readSavedAtmosphere({ xCO2: 800, pressureAtm: 1 })).toEqual({ xCO2: 800, pressureAtm: 1 });
    expect(readSavedAtmosphere({ xCO2: 0, pressureAtm: 0.05 })).toEqual({ xCO2: 0, pressureAtm: 0.05 });
    expect(readSavedAtmosphere({ xCO2: 1e6, pressureAtm: 10 })).toEqual({ xCO2: 1e6, pressureAtm: 10 });
    for (const bad of [
      { xCO2: 'abc', pressureAtm: -3 },
      { xCO2: 800, pressureAtm: -3 },
      { xCO2: -1, pressureAtm: 1 },
      { xCO2: 2e6, pressureAtm: 1 },
      { xCO2: 800, pressureAtm: 0.04 },
      { xCO2: 800, pressureAtm: 11 },
      { xCO2: Number.NaN, pressureAtm: 1 },
      { xCO2: 800 },
      null,
      [800, 1],
    ]) {
      expect(readSavedAtmosphere(bad)).toBeUndefined();
    }
    // the lab's xCO₂ mode takes the Settings range, 0.05 atm included, so the button always gives a valid atmosphere
    const edge = resolveAtmosphere(ownAtmosphereForm(defaultLabState().atmosphere, { xCO2: 0, pressureAtm: 0.05 }), AIR_425, 25, 29);
    expect(edge.ok).toBe(true);
    if (edge.ok) expect(edge.value.atmosphere).toEqual({ xCO2: 0, pressureAtm: 0.05 });
    const odd = { xCO2: 412.34567890123456, pressureAtm: 0.987654321 };
    const r = resolveAtmosphere(ownAtmosphereForm(defaultLabState().atmosphere, odd), AIR_425, 25, 29);
    expect(r.ok && r.value.atmosphere).toEqual(odd);
  });

  it('a file whose lab followed Settings but whose Settings atmosphere is missing or unreadable says so', () => {
    const state = defaultLabState();
    const file = toScenarioFile(state, DEFAULT_OPTIONS, 'x', AIR_800, '2026-12-02T00:00:00Z');
    const missing = parseScenarioFile(JSON.stringify({ ...file, settingsAtmosphere: undefined }));
    expect(missing.ok && missing.warnings).toEqual([expect.stringMatching(/does not record the Settings atmosphere/)]);
    const invalid = parseScenarioFile(JSON.stringify({ ...file, settingsAtmosphere: { xCO2: 'abc', pressureAtm: -3 } }));
    expect(invalid.ok && invalid.warnings).toEqual([expect.stringMatching(/Settings atmosphere recorded in the file could not be read/)]);
    if (invalid.ok) {
      expect(invalid.settingsAtmosphere).toBeUndefined();
      expect(scenarioLoadNotice('x.json', invalid).savedAtmosphere).toBeUndefined();
    }
    // a lab with its own atmosphere does not depend on it: no warning
    const own = { ...file, settingsAtmosphere: undefined, state: { ...state, atmosphere: { ...state.atmosphere, mode: 'xco2' } } };
    const ownParsed = parseScenarioFile(JSON.stringify(own));
    expect(ownParsed.ok && ownParsed.warnings).toEqual([]);
  });

  it('constants: a file without them says so; the notice keeps the saved set and names a custom set option by option', () => {
    const file = toScenarioFile(defaultLabState(), DEFAULT_OPTIONS, 'x', AIR_425, '2026-12-02T00:00:00Z');
    const none = parseScenarioFile(JSON.stringify({ ...file, constants: undefined }));
    expect(none.ok && none.warnings).toEqual([expect.stringMatching(/does not record the constants it was saved with/)]);
    if (none.ok) expect(scenarioLoadNotice('x.json', none).savedConstants).toBeUndefined();
    const junk = parseScenarioFile(JSON.stringify({ ...file, constants: { k1k2: 'nope' } }));
    expect(junk.ok && junk.warnings).toEqual([expect.stringMatching(/not recognised/)]);

    const custom: EngineOptions = { k1k2: 'millero2010', kso4: 'khoo1977', kf: 'dickson_riley1979', totalBoron: 'kulinski2018', pHScale: 'seawater' };
    expect(CONSTANT_PRESETS.some((p) => p.options.k1k2 === custom.k1k2 && p.options.kso4 === custom.kso4 && p.options.totalBoron === custom.totalBoron)).toBe(false);
    const withCustom = saveAndLoad(defaultLabState(), AIR_425, custom).parsed;
    expect(withCustom.ok && scenarioLoadNotice('c.json', withCustom).savedConstants).toEqual(custom);
    expect(describeConstantSet(custom)).toBe(
      'a custom constant set (K1, K2: Millero (2010); KSO4: Khoo et al. (1977); KF: Dickson & Riley (1979); total boron: Kuliński et al. (2018); pH: seawater scale)',
    );
    expect(describeConstantSet(t23)).toBe('“As Tomasetti et al. (2023), CO2SYS-style”');
    expect(differingConstants(t23, DEFAULT_OPTIONS)).toEqual(['K1, K2', 'KF', 'total boron']);
    expect(differingConstants(custom, custom)).toEqual([]);
  });
});

/** A CSV like a wide multi-sensor export: label, group, TA, DIC, S, T and 12 sensor columns at full precision. */
function wideCsv(rows: number): string {
  const sensors = Array.from({ length: 12 }, (_, k) => `sensor_${k + 1}`);
  const lines = [['label', 'group', 'TA_umol_kg', 'DIC_umol_kg', 'S', 'T_C', ...sensors].join(',')];
  for (let i = 0; i < rows; i++) {
    const ta = 2100 + 20 * Math.sin(i);
    const dic = 1950 + 15 * Math.cos(i);
    const s = 28 + Math.sin(i / 7);
    const t = 25 + 2 * Math.sin(i / 11);
    const values = sensors.map((_, k) => (1000 * Math.sin(i * (k + 1) + 0.5)) / 7);
    lines.push([`event ${i >> 1}`, i % 2 ? 'reef' : 'SC', ta, dic, s, t, ...values].join(','));
  }
  return lines.join('\n');
}

/** A narrow CSV (label, group, TA, DIC, S, T) of the given number of data rows. */
function narrowCsv(rows: number): string {
  const lines = ['label,group,TA,DIC,S,T'];
  for (let i = 0; i < rows; i++) lines.push(`2021-07-16T08:${String(i % 60).padStart(2, '0')} #${i},${i % 2 ? 'reef' : 'SC'},${2100 + (i % 37)},${1950 + (i % 23)},28.8,25.3`);
  return lines.join('\n');
}

function userField(csv: string): LabState['field'] {
  return { ...defaultLabState().field, source: 'user', csv, control: 'SC' };
}

describe('field-data CSV size (external review H3)', () => {
  it('a CSV of 19,900 rows × 18 columns (over 5,000,000 characters) survives a scenario file with every row', () => {
    const csv = wideCsv(19_900);
    expect(csv.length).toBeGreaterThan(5_000_000);
    const before = parseFieldCsv(csv);
    expect(before.samples).toHaveLength(19_900);
    expect(before.errors).toEqual([]);

    const state: LabState = { ...defaultLabState(), view: 'field', field: userField(csv) };
    const { text, parsed } = saveAndLoad(state, AIR_425);
    expect(text.length).toBeGreaterThan(5_000_000);
    if (!parsed.ok) return;
    expect(parsed.warnings).toEqual([]);
    expect(parsed.state.field.source).toBe('user');
    expect(parsed.state.field.csv).toBe(csv);
    expect(parseFieldCsv(parsed.state.field.csv).samples).toHaveLength(19_900);
    // the session keeps it, but it is too large for browser storage: the load notice says so
    expect(scenarioLoadNotice('big.json', parsed).warnings).toEqual([csvTooLargeToStoreText(csv.length)]);
  });

  it('the sanitiser keeps a CSV of any length (no silent empty CSV at 5,000,001 characters)', () => {
    for (const n of [5_000_000, 5_000_001, 7_000_000]) {
      const csv = 'x'.repeat(n);
      const warnings: string[] = [];
      expect(sanitizeLabState({ field: { source: 'user', csv } }, warnings).field.csv).toHaveLength(n);
      expect(warnings).toEqual([]);
      expect(restoreLabState({ field: { source: 'user', csv } }).state.field.csv).toHaveLength(n);
    }
  });

  it('a CSV too large for browser storage is reported when it is left out and again on restore', () => {
    const csv = narrowCsv(10_000);
    expect(csv.length).toBeGreaterThan(STORED_CSV_LIMIT);
    const state: LabState = { ...defaultLabState(), view: 'field', field: userField(csv) };
    const stored = JSON.parse(JSON.stringify(storableState(state))) as { field: Record<string, unknown> };
    expect(stored.field.csv).toBe('');
    expect(stored.field.csvNotStored).toBe(csv.length);
    // at that moment (FieldDataView and the load notice show this text)
    expect(csvTooLargeToStoreText(csv.length)).toBe(
      `The field-data CSV has ${csv.length.toLocaleString('en-US')} characters, more than the 400,000 kept in browser storage, so it will not be restored when the page is reloaded. Scenario files keep the whole CSV (Save scenario).`,
    );
    // and on restore: one warning, not a silent empty CSV
    const restored = restoreLabState(stored);
    expect(restored.warnings).toEqual([
      `The field-data CSV (${csv.length.toLocaleString('en-US')} characters) was more than the 400,000 kept in browser storage, so it was not restored. Load the CSV file or a saved scenario again.`,
    ]);
    expect(restored.state.field.csv).toBe('');
    expect(restored.state.field.source).toBe('user');
    expect('csvNotStored' in restored.state.field).toBe(false);
    // the restored session is stored without the marker, so the warning is given once
    expect(restoreLabState(JSON.parse(JSON.stringify(storableState(restored.state)))).warnings).toEqual([]);
  });

  it('a CSV up to the storage limit is stored and restored unchanged, with no warning', () => {
    const csv = 'x'.repeat(STORED_CSV_LIMIT);
    const state: LabState = { ...defaultLabState(), field: userField(csv) };
    expect(storableState(state)).toBe(state);
    const restored = restoreLabState(JSON.parse(JSON.stringify(storableState(state))));
    expect(restored.warnings).toEqual([]);
    expect(restored.state.field.csv).toBe(csv);
  });

  it('rows after the 20,000-row cap are counted as ignored, not reported as "1 row(s) skipped"', () => {
    const long = parseFieldCsv(narrowCsv(110_000));
    expect(long.samples).toHaveLength(CSV_ROW_LIMIT);
    expect(long.errors).toEqual([]);
    expect(long.skippedRows).toBe(0);
    expect(long.ignoredRows).toBe(90_000);
    expect(csvProblemsTitle(long)).toBe('90000 row(s) after the first 20000 ignored');

    const lines = narrowCsv(CSV_ROW_LIMIT + 5).split('\n');
    lines[3] = 'e,SC,abc,1950,28.8,25.3';
    lines[10] = 'e,SC,2100,-5,28.8,25.3';
    const mixed = parseFieldCsv(lines.join('\n'));
    expect(mixed.skippedRows).toBe(2);
    expect(mixed.errors).toHaveLength(2);
    expect(mixed.ignoredRows).toBe(5);
    expect(csvProblemsTitle(mixed)).toBe('2 row(s) skipped; 5 row(s) after the first 20000 ignored');

    const short = parseFieldCsv(narrowCsv(CSV_ROW_LIMIT));
    expect(short.ignoredRows).toBe(0);
    expect(short.samples).toHaveLength(CSV_ROW_LIMIT);
    expect(parseFieldCsv('TA,DIC,S,T\nx,1,2,3').skippedRows).toBe(1);
    expect(csvProblemsTitle(parseFieldCsv('TA,DIC,S,T\nx,1,2,3'))).toBe('Nothing to show yet');
  });
});
