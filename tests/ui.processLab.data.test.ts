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
 *   - scenario state round trip and sanitising (the mixing end-member's air-equilibrium flag; restore warnings).
 */
import { describe, expect, it } from 'vitest';
import { CONSTANT_PRESETS } from '../src/engine/presets';
import { DEFAULT_OPTIONS } from '../src/engine';
import { makeWaterState } from '../src/processes';
import { tomasettiPairs } from '../src/data/tomasetti2023';
import {
  anomalies,
  decompose,
  defaultControlGroup,
  groupsOf,
  normalizeHeader,
  parseFieldCsv,
  sampleChemistry,
  summarize,
  tomasettiSamples,
} from '../src/ui/modules/processLab/logic/fieldData';
import {
  defaultLabState,
  parseScenarioFile,
  restoreLabState,
  sanitizeAction,
  sanitizeLabState,
  toScenarioFile,
} from '../src/ui/modules/processLab/logic/scenario';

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
