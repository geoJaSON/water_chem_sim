/**
 * Pure logic of the Science tab (src/ui/modules/science): statistics, linear equilibration bookkeeping, inputs and
 * scenario files, the live stoichiometry tables, the claims and conflicts content, bibliography and glossary.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../src/engine';
import { PROCESSES, getProcess } from '../src/processes';
import { buildBibliography, CORPUS, filterBibliography, importedReferences } from '../src/ui/modules/science/bibliography';
import { psiVersusPCO2, gasTransferCurves, pulseTimeCourse } from '../src/ui/modules/science/chartData';
import { CLAIMS, claimCounts, filterClaims, resolveClaims } from '../src/ui/modules/science/claims';
import { CONFLICTS, OPEN_QUESTIONS, resolveConflicts } from '../src/ui/modules/science/conflicts';
import { BOOKKEEPING_RULES, COUNTERFACTUALS, INFORMATION_ONLY } from '../src/ui/modules/science/content';
import {
  closedColumnFraction,
  fluxFormsE22,
  pulsePartition,
  realisedFraction,
  transitTimeDrawdown,
} from '../src/ui/modules/science/equilibration';
import { computeLiveFacts } from '../src/ui/modules/science/facts';
import { filterGlossary, SCI_GLOSSARY } from '../src/ui/modules/science/glossary';
import {
  ATMOSPHERE_LIMITS,
  DEFAULT_SCIENCE_INPUTS,
  isAtmosphereInRange,
  makeScenario,
  parseScenario,
  sanitizeScienceInputs,
  scenarioToJson,
} from '../src/ui/modules/science/inputs';
import { a1Rows, breakEvenRows, explicitConservativeTA, processRows, untrackedIonTA } from '../src/ui/modules/science/processTable';
import {
  EQUILIBRATION_CHOICES,
  REFERENCE_STATE_IDS,
  equilibrationState,
  findState,
  shinnecockControlMean,
  type EvalContext,
} from '../src/ui/modules/science/referenceWaters';
import { normalizeForSearch } from '../src/ui/modules/science/search';
import { lnGamma, median, studentTCdf, studentTQuantile, tIntervalFromSE } from '../src/ui/modules/science/stats';

const ctx: EvalContext = { mode: 'documented', settingsOptions: DEFAULT_OPTIONS, air: { mode: 'fixed', pCO2: 420 } };

describe('statistics', () => {
  it('ln Γ matches factorials', () => {
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 12);
    expect(lnGamma(0.5)).toBeCloseTo(0.5 * Math.log(Math.PI), 12);
    expect(Number.isNaN(lnGamma(-1))).toBe(true);
  });
  it('Student-t quantiles match tabulated values', () => {
    expect(studentTQuantile(0.975, 2)).toBeCloseTo(4.302653, 5);
    expect(studentTQuantile(0.975, 6)).toBeCloseTo(2.446912, 5);
    expect(studentTQuantile(0.975, 8)).toBeCloseTo(2.306004, 5);
    expect(studentTQuantile(0.975, 1e6)).toBeCloseTo(1.959966, 4);
    expect(studentTQuantile(0.025, 6)).toBeCloseTo(-2.446912, 5);
    expect(studentTCdf(0, 5)).toBeCloseTo(0.5, 12);
    expect(studentTCdf(2.446912, 6)).toBeCloseTo(0.975, 6);
  });
  it('t interval of a mean from its standard error', () => {
    const ci = tIntervalFromSE(-1.3, 0.4, 9);
    expect(ci.df).toBe(8);
    expect(ci.lower).toBeCloseTo(-1.3 - 2.306004 * 0.4, 5);
    expect(ci.upper).toBeCloseTo(-1.3 + 2.306004 * 0.4, 5);
  });
  it('median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(Number.isNaN(median([]))).toBe(true);
  });
});

describe('linear equilibration bookkeeping (synthesis B5)', () => {
  it('realised fraction τ_res/(τ_res + τ_eq) and its limits', () => {
    expect(realisedFraction(7, 20)).toBeCloseTo(7 / 27, 14);
    expect(realisedFraction(Infinity, 20)).toBe(1);
    expect(realisedFraction(5, Infinity)).toBe(0);
    expect(Number.isNaN(realisedFraction(-1, 2))).toBe(true);
  });
  it('pulse partition closes exactly and tends to the steady split', () => {
    for (const [tauEq, tauRes, tauR] of [
      [24, 8.45, 24],
      [60, 1, 300],
      [10, 30, 10],
      [5, 5, 4.999999],
    ]) {
      for (const t of [0, 0.1, 3, 30, 365, 5000]) {
        const p = pulsePartition(t, tauEq, tauRes, tauR);
        expect(p.local + p.exported + p.inBox).toBeCloseTo(1, 12);
        expect(p.downstream + p.exportedUnrealised).toBeCloseTo(p.exported, 12);
        expect(p.downstream).toBeGreaterThanOrEqual(0);
        expect(p.downstream).toBeLessThanOrEqual(p.exported + 1e-12);
      }
      const inf = pulsePartition(1e7, tauEq, tauRes, tauR);
      expect(inf.local).toBeCloseTo(realisedFraction(tauRes, tauEq), 10);
      expect(inf.downstream).toBeCloseTo(inf.exported, 8);
    }
  });
  it('downstream realisation is continuous where 1/τ_eff = 1/τ_r', () => {
    // τ_eff = 1/(1/20 + 1/20) = 10 d; a receiving τ of exactly 10 d hits the special branch
    const a = pulsePartition(40, 20, 20, 10);
    const b = pulsePartition(40, 20, 20, 10 * (1 + 1e-7));
    expect(a.downstream).toBeCloseTo(b.downstream, 6);
    // direct numerical convolution as an independent check
    const n = 20000;
    const t = 40;
    let s = 0;
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * t) / n;
      s += (1 / 20) * Math.exp(-u / 10) * (1 - Math.exp(-(t - u) / 10));
    }
    expect(a.downstream).toBeCloseTo((s * t) / n, 6);
  });
  it('a closed box releases 1 − exp(−t/τ_eq)', () => {
    const p = pulsePartition(30, 25, Infinity, 10);
    expect(p.local).toBeCloseTo(closedColumnFraction(30, 25), 12);
    expect(p.exported).toBe(0);
  });
  it('flux-equation unit check E22: 7.38, 7.20 and the literal 7380', () => {
    const f = fluxFormsE22(10, 0.03, 100, 1025);
    expect(f.si).toBeCloseTo(7.38, 10);
    expect(f.conventional).toBeCloseTo(7.2, 10);
    expect(f.literalHe2024).toBeCloseTo(7380, 8);
    expect(f.si / f.conventional).toBeCloseTo(1.025, 12);
  });
  it('transit-time kernel E16(a): 24.84 µmol kg⁻¹ h⁻¹ for 22.2 kg m⁻² yr⁻¹ over 2 m', () => {
    const r = transitTimeDrawdown(22.2, 2, 1018.5, 5, 2, 1);
    expect(r.ratePerHour).toBeCloseTo(24.84, 2);
    expect(r.transitHours).toBeCloseTo(250 / 3600, 12);
  });
});

describe('inputs and scenario files', () => {
  it('sanitises untrusted input field by field', () => {
    const s = sanitizeScienceInputs({ constantsMode: 'bogus', depth: -1, kLow: 9, kHigh: 3, airPCO2: 'x', claimQuery: 7, eqStateId: 'nope' }, REFERENCE_STATE_IDS);
    expect(s.constantsMode).toBe(DEFAULT_SCIENCE_INPUTS.constantsMode);
    expect(s.depth).toBe(DEFAULT_SCIENCE_INPUTS.depth);
    expect([s.kLow, s.kHigh]).toEqual([3, 9]);
    expect(s.airPCO2).toBe(420);
    expect(s.claimQuery).toBe('');
    expect(s.eqStateId).toBe(DEFAULT_SCIENCE_INPUTS.eqStateId);
    expect(sanitizeScienceInputs(null)).toEqual(DEFAULT_SCIENCE_INPUTS);
  });
  it('round-trips a scenario and rejects foreign files', () => {
    const inputs = { ...DEFAULT_SCIENCE_INPUTS, depth: 3.5, constantsMode: 'settings' as const, claimSide: 'source' as const };
    const json = scenarioToJson(makeScenario(inputs, { options: DEFAULT_OPTIONS, atmosphere: { xCO2: 425, pressureAtm: 1 } }, new Date(0)));
    const back = parseScenario(json, REFERENCE_STATE_IDS);
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.inputs).toEqual(inputs);
      expect(back.settings?.options).toEqual(DEFAULT_OPTIONS);
      expect(back.savedAt).toBe('1970-01-01T00:00:00.000Z');
    }
    expect(parseScenario('not json').ok).toBe(false);
    expect(parseScenario(JSON.stringify({ format: 'other' })).ok).toBe(false);
    expect(parseScenario(JSON.stringify({ format: 'wcs-scenario', module: 'reef', version: 1 })).ok).toBe(false);
    expect(parseScenario(JSON.stringify({ format: 'wcs-scenario', module: 'science', version: 99 })).ok).toBe(false);
  });
  it('a scenario atmosphere is applied only within the limits Settings accepts (VALUI-11)', () => {
    // Settings' sanitiser keeps xCO₂ 0–1e6 ppm and 0.05–10 atm; anything else would be reset silently on reload.
    expect(ATMOSPHERE_LIMITS.xCO2).toEqual({ min: 0, max: 1e6 });
    expect(ATMOSPHERE_LIMITS.pressureAtm).toEqual({ min: 0.05, max: 10 });
    expect(isAtmosphereInRange({ xCO2: 425, pressureAtm: 1 })).toBe(true);
    expect(isAtmosphereInRange({ xCO2: 0, pressureAtm: 0.05 })).toBe(true);
    expect(isAtmosphereInRange({ xCO2: 1e6, pressureAtm: 10 })).toBe(true);
    expect(isAtmosphereInRange({ xCO2: 1e6 + 1, pressureAtm: 1 })).toBe(false);
    expect(isAtmosphereInRange({ xCO2: -1, pressureAtm: 1 })).toBe(false);
    expect(isAtmosphereInRange({ xCO2: 425, pressureAtm: 0.01 })).toBe(false);
    expect(isAtmosphereInRange({ xCO2: 425, pressureAtm: 10.5 })).toBe(false);
    expect(isAtmosphereInRange({ xCO2: Number.NaN, pressureAtm: 1 })).toBe(false);
    expect(isAtmosphereInRange({ xCO2: 425, pressureAtm: Number.POSITIVE_INFINITY })).toBe(false);
  });
});

describe('reference waters', () => {
  it('state ids are unique and every equilibration choice exists', () => {
    expect(new Set(REFERENCE_STATE_IDS).size).toBe(REFERENCE_STATE_IDS.length);
    for (const c of EQUILIBRATION_CHOICES) expect(findState(c.id), c.id).toBeDefined();
  });
  it('the Shinnecock control mean is the mean of the 9 SC rows', () => {
    const m = shinnecockControlMean();
    expect(m.n).toBe(9);
    expect(m.alkalinity).toBeCloseTo(2098.22, 2);
    expect(m.salinity).toBeCloseTo(28.8, 10);
    expect(m.temperature).toBeCloseTo(25.3047, 4);
  });
  it('an unknown equilibration state falls back to the first state', () => {
    const e = equilibrationState('does-not-exist', ctx);
    expect(e.stateId).toBe(REFERENCE_STATE_IDS[0]);
    expect(Number.isFinite(e.psi)).toBe(true);
    expect(e.psi).toBeCloseTo(2 * e.beta - 1, 14);
    expect(e.s).toBeCloseTo(1 / e.beta, 14);
  });
});

describe('stoichiometry tables from the registry', () => {
  const rows = processRows(0.85);
  it('every registry process obeys the explicit conservative alkalinity rule (synthesis A0)', () => {
    expect(rows.length).toBe(PROCESSES.length);
    for (const r of rows) expect(Math.abs(r.a0Residual), r.id).toBeLessThan(1e-9);
  });
  it('untracked conservative ions: NaOH +1, HCl −1, calcification 0', () => {
    expect(untrackedIonTA(getProcess('naoh_addition').equation())).toBe(1);
    expect(untrackedIonTA(getProcess('acid_addition').equation())).toBe(-1);
    expect(untrackedIonTA(getProcess('caco3_precipitation').equation())).toBe(0);
    expect(explicitConservativeTA(getProcess('caco3_precipitation').vector())).toBe(-2);
  });
  it('the A1 rows reproduce the synthesis table on its own basis', () => {
    const byKey = Object.fromEntries(a1Rows(0.85).map((r) => [r.key, r.vector]));
    const expectRow = (key: string, ta: number, dic: number) => {
      expect(byKey[key].alkalinity, `${key} TA`).toBeCloseTo(ta, 9);
      expect(byKey[key].dic, `${key} DIC`).toBeCloseTo(dic, 9);
    };
    expectRow('P1', -2, -1);
    expectRow('P2', 2, 1);
    expectRow('P3', 17, -106);
    expectRow('P4', -15, -106);
    expectRow('P5', 15, 106);
    expectRow('P6', -17, 106);
    expectRow('P7', 0, -1);
    expectRow('P8', 1, 0);
    expectRow('P9', -2, 0);
    expectRow('P10', 1, 1.25);
    expectRow('P10b', 99.8, 106);
    expectRow('P12', 2, 2);
    expectRow('P13', 2, 2);
    expectRow('P14', -2, 0);
    expectRow('P15', 2, 1.875);
    expectRow('P16', 2, 2.25);
    expectRow('P18', 2, 1);
    expectRow('P19', 0, 1);
    expectRow('P20', 1, 0);
    expectRow('P21', 0, -1);
    expect(byKey.P3.oxygen).toBeCloseTo(138, 9);
    expect(byKey.P13.sulfide).toBeCloseTo(1, 9);
  });
  it('break-even offsets follow ψ/uptake with registry vectors', () => {
    const beta = 0.84;
    const psi = 2 * beta - 1;
    const be = Object.fromEntries(breakEvenRows(beta, psi).map((r) => [r.id, r]));
    expect(be['organic-neutral'].breakEven).toBeCloseTo(psi, 12);
    expect(be['organic-no3'].breakEven).toBeCloseTo(psi / (1 + (beta * 17) / 106), 12);
    expect(be['organic-nh4'].breakEven).toBeCloseTo(psi / (1 - (beta * 15) / 106), 12);
    expect(be.pyrite.breakEven).toBeCloseTo(psi / (2 * beta), 12);
    expect(be.denitrification.breakEven).toBeCloseTo(psi / beta, 12);
    expect(be.dissolution.canShift).toBe(false);
  });
});

describe('claims, conflicts, bibliography, glossary', () => {
  const facts = computeLiveFacts({ ctx, eqStateId: 'shinnecock:insitu', depth: 2, kLow: 2, kHigh: 5, residenceTime: 8.45 });
  const resolved = resolveClaims(CLAIMS, facts);
  it('25 claims F1–F25, each with a test, both criteria, evidence and a link', () => {
    expect(CLAIMS.map((c) => c.id)).toEqual(Array.from({ length: 25 }, (_, i) => `F${i + 1}`));
    for (const c of resolved) {
      for (const field of [c.claim, c.who, c.test, c.supports, c.refutes, c.evidence, c.status]) {
        expect(field.length, c.id).toBeGreaterThan(0);
        expect(field, c.id).not.toMatch(/NaN|undefined|—–|–—/);
      }
      expect(c.links.length, c.id).toBeGreaterThan(0);
    }
  });
  it('claims cover both sides', () => {
    const n = claimCounts(CLAIMS);
    expect(n.side.sink).toBeGreaterThan(0);
    expect(n.side.source).toBeGreaterThan(0);
    expect(n.side.method).toBeGreaterThan(0);
    expect(n.side.sink + n.side.source + n.side.method).toBe(25);
  });
  it('filters by side, verdict and accent-insensitive text', () => {
    const src = filterClaims(resolved, { side: 'source', verdict: 'all', query: '' });
    expect(src.every((c) => c.side === 'source')).toBe(true);
    const open = filterClaims(resolved, { side: 'all', verdict: 'open', query: '' });
    expect(open.every((c) => c.verdict === 'open')).toBe(true);
    const fod = filterClaims(resolved, { side: 'all', verdict: 'all', query: 'fodrie intertidal' });
    expect(fod.map((c) => c.id)).toContain('F15');
    expect(normalizeForSearch('Kuliński Álvarez')).toBe('kulinski alvarez');
    expect(filterClaims(resolved, { side: 'all', verdict: 'all', query: 'zzzz-no-match' })).toEqual([]);
  });
  it('conflicts H1–H30 and ten open questions resolve without missing numbers', () => {
    expect(CONFLICTS.map((c) => c.id)).toEqual(Array.from({ length: 30 }, (_, i) => `H${i + 1}`));
    for (const c of resolveConflicts(facts)) {
      expect(c.issue, c.id).not.toMatch(/NaN|undefined/);
      expect(c.resolution.length, c.id).toBeGreaterThan(0);
    }
    expect(OPEN_QUESTIONS).toHaveLength(10);
  });
  it('bibliography contains every corpus key, the imported option references, and no duplicates', () => {
    const all = buildBibliography();
    for (const key of ['T23', 'PER', 'HE25', 'CHEN', 'FOD', 'WAL', 'PL03', 'HAL', 'HOO', 'SHA', 'ZEE', 'POM', 'MAR', 'UNZ', 'MOO', 'HES', 'HE24', 'DIAS', 'CRIT', 'TW1']) {
      expect(all.some((e) => e.key === key), key).toBe(true);
    }
    expect(importedReferences().length).toBeGreaterThan(10);
    const cites = all.map((e) => normalizeForSearch(e.citation).replace(/\s+/g, ' ').trim());
    expect(new Set(cites).size).toBe(cites.length);
    expect(CORPUS.every((e) => e.pages)).toBe(true);
    expect(filterBibliography(all, 'lueker').length).toBeGreaterThan(0);
  });
  it('glossary entries have definitions and references; search works', () => {
    for (const e of Object.values(SCI_GLOSSARY)) {
      expect(e.definition.length).toBeGreaterThan(20);
      expect(e.reference.length).toBeGreaterThan(3);
    }
    expect(filterGlossary('equilibration').length).toBeGreaterThan(0);
    expect(filterGlossary('').length).toBe(Object.keys(SCI_GLOSSARY).length);
  });
});

describe('claims and conflicts say only what their sources say (review findings)', () => {
  const facts = computeLiveFacts({ ctx, eqStateId: 'shinnecock:insitu', depth: 2, kLow: 2, kHigh: 5, residenceTime: 8.45 });
  const resolved = resolveClaims(CLAIMS, facts);
  const claim = (id: string) => {
    const c = resolved.find((x) => x.id === id);
    if (!c) throw new Error(`claim ${id} missing`);
    return c;
  };
  const claimText = (c: (typeof resolved)[number]) => [c.claim, c.who, c.status, c.test, c.supports, c.refutes, c.evidence].join(' | ');
  const allClaimsText = resolved.map(claimText).join('\n');
  const conflicts = resolveConflicts(facts);

  it('F5 is attributed to He et al. 2024 only; Pernet puts equilibration at weeks to years (NEUTRAL-1)', () => {
    const f5 = claim('F5');
    expect(f5.who).not.toMatch(/PER p\.4/);
    expect(f5.who).toMatch(/HE24 p\.2/);
    expect(f5.claim).not.toMatch(/locally/);
    expect(f5.evidence).toMatch(/weeks to years \(PER p\.4\)/);
  });

  it('Marin is cited only for the proton routes; the steady-state export is labelled as mass balance (NEUTRAL-2, CHEM-4)', () => {
    const joined = [
      ...resolved.map(claimText),
      ...INFORMATION_ONLY.map((i) => `${i.item} (${i.source})`),
      ...conflicts.map((c) => `${c.issue} | ${c.resolution} | ${c.source}`),
    ].join('\n');
    expect(joined).not.toMatch(/(ends? in the external water|leave the animal)[^.]*MAR p\.14/);
    expect(claim('F6').evidence).not.toContain('ends in the external water (MAR');
    expect(claim('F6').evidence).toMatch(/mass balance/);
    expect(claim('F8').evidence).toMatch(/mass balance/);
    expect(INFORMATION_ONLY.find((i) => /Proton routes/.test(i.item))?.source).toMatch(/mass balance/);
  });

  it('F3 and H7 do not charge TW1 with a reading it does not contain (NEUTRAL-3)', () => {
    const f3 = claim('F3');
    expect(f3.status).not.toMatch(/misreading/i);
    expect(f3.claim).not.toMatch(/so its CO₂ effect is small/);
    expect(f3.who).toMatch(/does not draw this conclusion/);
    expect(f3.side).toBe('sink');
    const h7 = conflicts.find((c) => c.id === 'H7');
    expect(h7?.issue).not.toMatch(/as if it were the CO₂ released/);
    expect(h7?.issue).toMatch(/omits Zeebe’s statement/);
  });

  it('F1 and F2 cite the pages that say what is attributed to them (NEUTRAL-4)', () => {
    expect(claim('F2').evidence).toContain('PER p.2, p.12');
    expect(claim('F2').who).not.toMatch(/common shorthand among critics/);
    expect(claim('F2').who).toMatch(/POM p\.9 \[10\]/);
    expect(claim('F1').who).not.toMatch(/Fig\. 3a/);
  });

  it('F24 does not settle the farm question for one side (NEUTRAL-5)', () => {
    expect(claim('F24').status).not.toMatch(/^Holds for harvested farms/);
    expect(claim('F24').status).toMatch(/open \(F11, F17\)/);
  });

  it('signed ψ follows the app convention (+ = CO₂ into the water) in every claim (NEUTRAL-6)', () => {
    expect(allClaimsText).not.toMatch(/\+ψ at formation|−ψ of (later )?dissolution|in the water: −ψ per mol/);
    expect(claim('F14').supports).toMatch(/an uptake of ψ per mol \(\+ψ\)/);
    expect(claim('F21').test).toMatch(/a release of ψ at formation \(−ψ\)/);
  });

  it('F14 states Tomasetti and Waldbusser as they wrote (NEUTRAL-8)', () => {
    const f14 = claim('F14');
    expect(f14.who).not.toMatch(/against Waldbusser/);
    expect(f14.who).toMatch(/WAL p\.896, p\.900/);
    expect(f14.refutes).not.toMatch(/net ≈ 0/);
    expect(f14.evidence).not.toMatch(/saw no alkalinity regeneration/);
    expect(f14.evidence).toMatch(/no consistent dissolution signal/);
  });

  it('F15 says which confidence intervals exclude zero, computed from the intervals (NEUTRAL-9)', () => {
    const f15 = claim('F15').evidence;
    expect(f15).toContain('of the two sink settings, only the fringing mean excludes 0');
    expect(f15).toContain('(the intertidal (source-setting) mean also excludes 0)');
    expect(f15).not.toMatch(/; only the fringing mean excludes 0\./);
    const r = Object.fromEntries(facts.fodrie.rows.map((x) => [x.setting.id, x]));
    expect(r.intertidal.tCI.lower).toBeGreaterThan(0);
    expect(r.subtidal.tCI.lower).toBeLessThan(0);
    expect(r.subtidal.tCI.upper).toBeGreaterThan(0);
    expect(r.fringing.tCI.upper).toBeLessThan(0);
  });

  it('F7 neither claims that nobody measured the offsets nor counts missing data as refutation (NEUTRAL-10, CHEM-11)', () => {
    const f7 = claim('F7');
    expect(f7.status).not.toMatch(/nobody/);
    expect(f7.refutes).not.toMatch(/no measured permanent offset/);
    expect(f7.refutes).toMatch(/unverified \(neither supported nor refuted\)/);
  });

  it('F1 and F21 carry Zeebe’s million-year qualifier; F21 states the team method as “part of” (NEUTRAL-11, NEUTRAL-12)', () => {
    expect(claim('F21').evidence).toMatch(/million-year/);
    expect(claim('F1').evidence).toMatch(/million-year/);
    expect(claim('F21').claim).toMatch(/^Part of the elevated inorganic carbon/);
  });

  it('every claim names a corpus document, or says that none states it (NEUTRAL-S1)', () => {
    for (const c of resolved) {
      expect(c.who, c.id).toMatch(/\b(T23|PER|FOD|HE24|HE25|CHEN|MOO|PL03|POM|TW\d|ZEE|WAL|HAL|HOO|MAR|UNZ|HES|CRIT)\b|Not stated|Implicit/);
    }
    expect(claim('F25').who).toMatch(/^Not stated in this form in the corpus/);
  });

  it('the mixing rule is stated with its condition (CHEM-5) and shell provenance names the imported-shell counterfactual', () => {
    expect(BOOKKEEPING_RULES[0].rule).not.toMatch(/^Mixing does not change committed totals/);
    expect(BOOKKEEPING_RULES[0].rule).toMatch(/only when the end-members have the same TA, T and S/);
    expect(COUNTERFACTUALS.find((c) => c.name === 'Shell provenance')?.what).toMatch(/f_cf,shell/);
  });
});

describe('chart data', () => {
  it('ψ rises with pCO₂ at constant TA (synthesis B4)', () => {
    const m = shinnecockControlMean();
    const c = psiVersusPCO2(m.alkalinity, m.salinity, m.temperature, ctx.settingsOptions, 200, 2000, 100);
    expect(c.error).toBeUndefined();
    for (let i = 1; i < c.y.length; i++) expect(c.y[i]).toBeGreaterThan(c.y[i - 1]);
    expect(c.y[c.y.length - 1]).toBeLessThan(1);
  });
  it('gas-transfer curves for every non-fixed method, k increasing with wind', () => {
    const { curves, errors } = gasTransferCurves(20, 30, 5, 2, 10, 1);
    expect(errors).toEqual([]);
    expect(curves.length).toBeGreaterThanOrEqual(7);
    for (const c of curves) {
      expect(c.x.length).toBe(11);
      for (let i = 1; i < c.y.length; i++) expect(c.y[i]).toBeGreaterThanOrEqual(c.y[i - 1]);
    }
  });
  it('pulse time course spans 0 … tMax', () => {
    const tc = pulseTimeCourse(24, 8.45, 24, 365, 11);
    expect(tc.t[0]).toBe(0);
    expect(tc.t[10]).toBe(365);
    expect(tc.parts[0].inBox).toBe(1);
  });
});
