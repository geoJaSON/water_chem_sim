/**
 * Live numbers quoted in the claims table, the conflicts table, the Minor Point answer and the electrochemical
 * comparison (synthesis sections F and H). Every number is recomputed here from the engine, the process registry,
 * the Tomasetti et al. (2023) Table 5 data or values PRINTED in the sources (listed below with their pages); none is
 * a stored result. Pure TS (no DOM).
 *
 * Printed inputs used ([P] = printed in the source; [F] = read from a figure; [D] = derived by an extractor; [R] = raw
 * data archived by the authors):
 *  - Fodrie et al. 2017: F mean ± s.e. and n by setting, printed "95% CI" (FOD p.5 Fig. 3 caption, p.1, p.6) [P];
 *    B_inorg and B_org setting means computed from the per-reef values of the Dryad workbook (doi:10.5061/dryad.7nd95;
 *    src/data/fodrie2017.ts) [R]; disturbance stocks
 *    C_org 3.71 (2.91–4.51) × 10⁸ Mg, C_inorg 1.39 (1.22–1.55) × 10⁹ Mg and the printed 16.88 × 10⁸ Mg CO₂ (FOD p.6) [P].
 *  - Chen et al. 2025: SOC_F / C_net shell = 1.23, 1.13, 1.16, 1.64 (Oy0.5–Oy4.0; CHEN Table 1 p.5) [P].
 *  - Sharifian et al. 2022 cases: OH⁻ added x and CaCO₃ precipitated p (mM) (SHA p.7, Fig. 7A; ext:cdr_mrv C6) [D].
 *  - Hooper et al. 2025: DOCCS 90 % outflow DIC 209.58 µmol kg⁻¹ (HOO p.4 Table 1) [P].
 *  - Tomasetti et al. 2023: SR1 areal calcification 22.2 kg CaCO₃ m⁻² yr⁻¹; densities 1028, 1036 m⁻²; per-oyster
 *    calcification 21.3, 20.1 g yr⁻¹; SR2 areal 23.8 (T23 p.4 Table 1, p.6 §3.1) [P]; allometry M = 0.0007·H^2.4 (T23 p.3).
 *  - Waldbusser et al. 2013: allometry SM = 0.00041·L^2.70 (WAL p.899) [P]; 30 % yr⁻¹ shell loss (WAL p.898) [P].
 *  - Pernet et al. 2025: ψ = 0.71 (PER p.12) [P]. Fodrie: fixed ψ = 0.6 (FOD p.3) [P].
 *  - Critique: path length 5 m (CRIT L155), currents 2–20 cm s⁻¹ (scenario range), summer factor 2 (CRIT G4-3) [A].
 */
import {
  dicAtPCO2,
  fromTADIC,
  getConstants,
  isocapnicSlope,
  seawaterDensity,
  type Conditions,
  type EngineOptions,
} from '../../../engine';
import { fodrieReefs } from '../../../data/fodrie2017';
import { TOMASETTI_TABLE5, tomasettiPairs } from '../../../data/tomasetti2023';
import { CM_PER_HOUR_TO_M_PER_DAY, airCO2, equilibrationTimescale, getProcess, makeWaterState } from '../../../processes';
import { describeError } from '../../lib/errors';
import {
  MOLAR_MASS_C,
  MOLAR_MASS_CACO3,
  MOLAR_MASS_CO2,
  realisedFraction,
  transitTimeDrawdown,
} from './equilibration';
import { breakEvenRows, committedUptake, redfieldCtoN, type BreakEvenRow } from './processTable';
import {
  ESTUARINE_GRID_CONSTANTS,
  SEACARB_DEFAULTS,
  T23_CONSTANTS,
  airPCO2,
  type AirSpec,
  equilibrationState,
  evaluateAll,
  shinnecockControlMean,
  type EquilibrationState,
  type EvalContext,
  type RefResult,
} from './referenceWaters';
import { mean, median, tIntervalFromSE, type MeanInterval } from './stats';

// ---------------------------------------------------------------------------------------------------------------
// Printed source values
// ---------------------------------------------------------------------------------------------------------------

export interface FodrieSetting {
  id: 'intertidal' | 'subtidal' | 'fringing';
  label: string;
  n: number;
  /** printed F mean ± s.e., Mg C ha⁻¹ yr⁻¹, Fodrie sign (+ = source to the atmosphere) */
  fMean: number;
  fSE: number;
  printedCI: [number, number];
  /** setting means of net inorganic and organic C accumulation, Mg C ha⁻¹ yr⁻¹ (per-reef Dryad values [R]) */
  bInorg: number;
  bOrg: number;
}

/** Mean of a per-reef Dryad value over the reefs of one setting. */
function settingMean(id: FodrieSetting['id'], key: 'bInorg' | 'bOrg'): number {
  const reefs = fodrieReefs(id);
  return reefs.reduce((a, r) => a + r[key], 0) / reefs.length;
}

export const FODRIE_SETTINGS: readonly FodrieSetting[] = (
  [
    { id: 'intertidal', label: 'Intertidal sandflat', n: 7, fMean: 7.1, fSE: 1.2, printedCI: [1.0, 13.1] },
    { id: 'subtidal', label: 'Subtidal sandflat', n: 3, fMean: -1.0, fSE: 0.4, printedCI: [-2.4, 0.3] },
    { id: 'fringing', label: 'Saltmarsh-fringing', n: 9, fMean: -1.3, fSE: 0.4, printedCI: [-4.1, 1.4] },
  ] as const
).map((s) => ({ ...s, printedCI: [...s.printedCI] as [number, number], bInorg: settingMean(s.id, 'bInorg'), bOrg: settingMean(s.id, 'bOrg') }));

/** Fodrie's fixed ψ (FOD p.3, after Ware et al. 1992) and Pernet's printed ψ (PER p.12). */
export const PSI_FODRIE = 0.6;
export const PSI_PERNET = 0.71;

export const FODRIE_DISTURBANCE = {
  cOrg: { mean: 3.71e8, lower: 2.91e8, upper: 4.51e8 },
  cInorg: { mean: 1.39e9, lower: 1.22e9, upper: 1.55e9 },
  printedCO2Upper: 16.88e8,
};

export const CHEN_SOC_TO_SHELL = [1.23, 1.13, 1.16, 1.64] as const;

export const SHARIFIAN_CASES: readonly { id: number; x: number; p: number; note: string }[] = [
  { id: 1, x: 4.28, p: 1.66, note: 'synthetic seawater' },
  { id: 2, x: 3.42, p: 1.82, note: 'synthetic seawater' },
  { id: 3, x: 2.28, p: 1.39, note: 'synthetic seawater, energy-optimal' },
  { id: 4, x: 2.28, p: 1.59, note: 'real Wadden Sea water' },
];

export const HOOPER_DOCCS_OUTFLOW_DIC = 209.58;

export const T23_REEF = {
  sr1: { density: 1028, perOyster: 21.3, arealPrinted: 22.2 },
  sr2: { density: 1036, perOyster: 20.1, arealPrinted: 23.8 },
  allometry: { a: 0.0007, b: 2.4 },
};
export const WAL_ALLOMETRY = { a: 0.00041, b: 2.7 };

// ---------------------------------------------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------------------------------------------

export interface T23Sample {
  event: string;
  site: string;
  alkalinity: number;
  dic: number;
  temperature: number;
  salinity: number;
  pCO2: number;
  psiInSitu: number;
  psiAtAir: number;
  omegaAragonite: number;
  omegaCalcite: number;
  error?: string;
}

export interface FactsInput {
  ctx: EvalContext;
  eqStateId: string;
  depth: number;
  kLow: number;
  kHigh: number;
  residenceTime: number;
}

export interface LiveFacts {
  airLabel: string;
  ref: RefResult[];
  eq: EquilibrationState;
  breakEven: BreakEvenRow[];
  psiRange: { min: number; max: number; minLabel: string; maxLabel: string };
  t23: {
    samples: T23Sample[];
    options: EngineOptions;
    nPairs: number;
    meanDTA: number;
    meanDDIC: number;
    medianDTA: number;
    nNegDTA: number;
    ratio: number;
    /** two-vector decomposition (synthesis A3 rule 5): CaCO₃-equivalent −ΔTA/2 and DIC_org = ΔDIC − ΔTA/2 */
    calcificationEq: number;
    dicOrganic: number;
    meanDpCO2Printed: number;
    nEvents: number;
    /** events sampled between 02:30 and 08:30 EDT (night or early morning; not all at night or dawn) */
    nNightDawn: number;
    psiInSitu: { min: number; max: number; mean: number };
    psiAtAir: { min: number; max: number };
    nOmegaArBelow1: number;
    nOmegaCalBelow1: number;
    /** salinity differences reef − control on 9/10 (SR1, SR2) */
    dS0910: number[];
  };
  zeebe146: { alkalinity: number; psi: number; co2Rise: number; ratio: number };
  scByT: { temperature: number; psi: number; beta: number; s: number }[];
  grid: { min: number; max: number; minAt: string; maxAt: string; constantsLabel: string; cells: number };
  tau: { low: number; high: number; o2Low: number; o2High: number; slowdown: number };
  slowdownGeneric: { pCO2: number; slowdown: number }[];
  realised: { atKHigh: number; atKLow: number; tauRes: number };
  fodrie: {
    rows: {
      setting: FodrieSetting;
      tCI: MeanInterval;
      fAtFodriePsi: number;
      fAtSiteWarm: number;
      fAtSiteCold: number;
      fNoDissolutionCredit: number;
    }[];
    psiSiteWarm: number;
    psiSiteCold: number;
    fringingCreditShare: number;
    breakEvenDissolution: { mean: number; lower: number; upper: number };
    co2OfUpper: number;
  };
  chen: { psiAtAir: { temperature: number; psi: number }[]; psiInitial: number; fStar: { min: number; max: number }; fStarPernet: { min: number; max: number } };
  transit: { density: number; ratePerHour: number; low: number; high: number; observedMeanDTA: number; depth: number };
  sharifian: {
    beta: number;
    psi: number;
    /** x must exceed threshold·p for a committed uptake with the acid isolated */
    threshold: number;
    cases: { id: number; x: number; p: number; netTA: number; uptakeIsolated: number; uptakeReturned: number; note: string }[];
    doccsRemoved: number;
  };
  minorPoint: {
    G: number;
    start: { alkalinity: number; dic: number; pCO2: number };
    calcOnly: { pCO2: number; uptake: number };
    no3: { production: number; net: number; pCO2: number; uptake: number };
    nh4: { production: number; net: number; pCO2: number; uptake: number };
    error?: string;
  };
  redfieldCN: number;
  redfieldTA: { nitrate: number; ammonium: number };
  allometry: { t23At76: number; t23At117: number; walAt76: number; walAt117: number; ratioAt60: number; ratioAt150: number };
  areal: { sr1: number; sr2: number };
  provenance: { hco3Share280: number; hco3Share420: number; hco3RisePct: number; co2RisePct: number };
  authigenic: { dTA: number; dDIC: number };
  halfLife30: number;
  h28: { lueker: number; mojicaPrieto: number };
  carbonPerCaCO3: number;
  errors: string[];
}

// ---------------------------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------------------------

function cond(T: number, S: number): Conditions {
  return { temperature: T, salinity: S, pressure: 0 };
}

function psiAt(alkalinity: number, dic: number, c: Conditions, options: EngineOptions): number {
  return 2 * isocapnicSlope(alkalinity, dic, c, {}, options) - 1;
}

function safe<T>(errors: string[], label: string, fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (e) {
    errors.push(`${label}: ${describeError(e)}`);
    return fallback;
  }
}

function minMax(values: number[]): { min: number; max: number } {
  const v = values.filter(Number.isFinite);
  return v.length ? { min: Math.min(...v), max: Math.max(...v) } : { min: Number.NaN, max: Number.NaN };
}

export function airLabel(ctx: EvalContext): string {
  return ctx.air.mode === 'fixed'
    ? `pCO₂ ${ctx.air.pCO2} µatm (fixed in this tab)`
    : `xCO₂ ${ctx.air.xCO2} ppm at ${ctx.air.pressureAtm} atm (Settings), water-vapour corrected at each T and S`;
}

// ---------------------------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------------------------

export function computeLiveFacts(input: FactsInput): LiveFacts {
  const { ctx } = input;
  const errors: string[] = [];
  const NAN = Number.NaN;
  const ref = evaluateAll(ctx);
  for (const r of ref) if (r.error) errors.push(`${r.label}: ${r.error}`);
  const eq = equilibrationState(input.eqStateId, ctx);
  if (eq.error) errors.push(`Equilibration state: ${eq.error}`);
  const breakEven = safe(errors, 'Break-even table', () => breakEvenRows(eq.beta, eq.psi), []);
  const settingsOrDoc = (doc: EngineOptions) => (ctx.mode === 'documented' ? doc : ctx.settingsOptions);

  // ---- Tomasetti Table 5 -----------------------------------------------------------------------------------
  const t23Options = settingsOrDoc(T23_CONSTANTS.options);
  const samples: T23Sample[] = TOMASETTI_TABLE5.map((s) => {
    const c = cond(s.temperature, s.salinity);
    try {
      const fast = fromTADIC(s.alkalinity, s.dic, c, {}, t23Options);
      const dicAir = dicAtPCO2(s.alkalinity, airPCO2(ctx.air, s.temperature, s.salinity, t23Options), c, {}, t23Options);
      return {
        event: s.event,
        site: s.site,
        alkalinity: s.alkalinity,
        dic: s.dic,
        temperature: s.temperature,
        salinity: s.salinity,
        pCO2: fast.pCO2,
        psiInSitu: psiAt(s.alkalinity, s.dic, c, t23Options),
        psiAtAir: psiAt(s.alkalinity, dicAir, c, t23Options),
        omegaAragonite: fast.saturationAragonite,
        omegaCalcite: fast.saturationCalcite,
      };
    } catch (e) {
      const msg = describeError(e);
      errors.push(`Tomasetti ${s.event} ${s.site}: ${msg}`);
      return {
        event: s.event,
        site: s.site,
        alkalinity: s.alkalinity,
        dic: s.dic,
        temperature: s.temperature,
        salinity: s.salinity,
        pCO2: NAN,
        psiInSitu: NAN,
        psiAtAir: NAN,
        omegaAragonite: NAN,
        omegaCalcite: NAN,
        error: msg,
      };
    }
  });
  const pairs = tomasettiPairs();
  const dTA = pairs.map((p) => p.reef.alkalinity - p.control.alkalinity);
  const dDIC = pairs.map((p) => p.reef.dic - p.control.dic);
  const dpCO2 = pairs.map((p) => p.reef.printed.pCO2 - p.control.printed.pCO2);
  const meanDTA = mean(dTA);
  const meanDDIC = mean(dDIC);
  const events = Array.from(new Set(TOMASETTI_TABLE5.map((s) => s.event)));
  // local (EDT) clock time of each event label "m/d hh:mm". nNightDawn counts the events between 02:30 and 08:30 EDT
  // (night or early morning; synthesis D1 caveat): 6 of 9. Five of them were at night or around dawn; the 08:30 event of
  // 16 Jul was about 3 h after sunrise, so the UI says "between 02:30 and 08:30 EDT", not "at night or dawn".
  const minutes = (ev: string) => {
    const m = /(\d{1,2}):(\d{2})$/.exec(ev);
    return m ? Number(m[1]) * 60 + Number(m[2]) : NAN;
  };
  const nNightDawn = events.filter((ev) => {
    const t = minutes(ev);
    return t >= 150 && t <= 510;
  }).length;
  const psiIn = samples.map((s) => s.psiInSitu).filter(Number.isFinite);
  const psiAir = samples.map((s) => s.psiAtAir).filter(Number.isFinite);
  const sept = pairs.filter((p) => p.control.utc.startsWith('2021-09-10'));

  // ---- ψ range over everything evaluated ----------------------------------------------------------------------
  const candidates: { psi: number; label: string }[] = [
    ...ref.filter((r) => Number.isFinite(r.psi)).map((r) => ({ psi: r.psi, label: r.label })),
    ...samples.filter((s) => Number.isFinite(s.psiInSitu)).map((s) => ({ psi: s.psiInSitu, label: `Tomasetti ${s.site} ${s.event}, in situ` })),
    ...samples.filter((s) => Number.isFinite(s.psiAtAir)).map((s) => ({ psi: s.psiAtAir, label: `Tomasetti ${s.site} ${s.event}, at the air pCO₂` })),
  ];
  let lo = { psi: NAN, label: '—' };
  let hi = { psi: NAN, label: '—' };
  for (const c of candidates) {
    if (Number.isNaN(lo.psi) || c.psi < lo.psi) lo = c;
    if (Number.isNaN(hi.psi) || c.psi > hi.psi) hi = c;
  }

  // ---- Zeebe p.146 and Shinnecock by temperature ----------------------------------------------------------------
  const z = ref.find((r) => r.stateId === 'zeebe:p146');
  const scByT = ref
    .filter((r) => r.waterId === 'shinnecock' && r.stateId !== 'shinnecock:mean')
    .map((r) => ({ temperature: r.temperature, psi: r.psi, beta: r.beta, s: r.q }))
    .sort((a, b) => b.temperature - a.temperature);
  const warm = scByT[0];
  const cold = scByT[scByT.length - 1];

  // ---- estuarine grid -----------------------------------------------------------------------------------------
  const gridOptions = settingsOrDoc(ESTUARINE_GRID_CONSTANTS.options);
  let gMin = { psi: NAN, at: '—' };
  let gMax = { psi: NAN, at: '—' };
  let cells = 0;
  for (const S of [15, 25, 30, 35]) {
    for (const TA of [1500, 2000, 2300]) {
      for (const T of [5, 15, 25]) {
        try {
          const c = cond(T, S);
          const dic = dicAtPCO2(TA, airPCO2(ctx.air, T, S, gridOptions), c, {}, gridOptions);
          const p = psiAt(TA, dic, c, gridOptions);
          if (!Number.isFinite(p)) continue;
          cells++;
          const at = `S ${S}, TA ${TA}, ${T} °C`;
          if (Number.isNaN(gMin.psi) || p < gMin.psi) gMin = { psi: p, at };
          if (Number.isNaN(gMax.psi) || p > gMax.psi) gMax = { psi: p, at };
        } catch (e) {
          errors.push(`Grid S ${S}, TA ${TA}, ${T} °C: ${describeError(e)}`);
        }
      }
    }
  }

  // ---- equilibration times ------------------------------------------------------------------------------------
  const tauFor = (k: number) =>
    safe(
      errors,
      'τ_eq',
      () =>
        equilibrationTimescale(
          makeWaterState({ temperature: eq.temperature, salinity: eq.salinity, alkalinity: eq.alkalinity, dic: eq.dic }),
          k * CM_PER_HOUR_TO_M_PER_DAY,
          input.depth,
          eq.options,
        ).tau,
      NAN,
    );
  const tauLow = tauFor(input.kHigh); // faster exchange → shorter time
  const tauHigh = tauFor(input.kLow);
  const slowdownGeneric = ref
    .filter((r) => r.waterId === 'generic' && ['generic:400', 'generic:1000', 'generic:2000'].includes(r.stateId))
    .map((r) => ({ pCO2: r.pCO2, slowdown: r.slowdown }));

  // ---- Fodrie -------------------------------------------------------------------------------------------------
  const psiWarm = warm ? warm.psi : NAN;
  const psiCold = cold ? cold.psi : NAN;
  const fRows = FODRIE_SETTINGS.map((s) => ({
    setting: s,
    tCI: tIntervalFromSE(s.fMean, s.fSE, s.n),
    fAtFodriePsi: PSI_FODRIE * s.bInorg - s.bOrg,
    fAtSiteWarm: psiWarm * s.bInorg - s.bOrg,
    fAtSiteCold: psiCold * s.bInorg - s.bOrg,
    fNoDissolutionCredit: (s.bInorg > 0 ? PSI_FODRIE * s.bInorg : 0) - s.bOrg,
  }));
  const fringing = FODRIE_SETTINGS.find((s) => s.id === 'fringing')!;
  const fFringing = PSI_FODRIE * fringing.bInorg - fringing.bOrg;
  const D = FODRIE_DISTURBANCE;

  // ---- Chen ---------------------------------------------------------------------------------------------------
  const chenAir = ref
    .filter((r) => r.waterId === 'chen' && r.stateId !== 'chen:initial')
    .map((r) => ({ temperature: r.temperature, psi: r.psi }))
    .sort((a, b) => a.temperature - b.temperature);
  const chenPsi = minMax(chenAir.map((c) => c.psi));
  const ratios = minMax([...CHEN_SOC_TO_SHELL]);
  const chenInitial = ref.find((r) => r.stateId === 'chen:initial');

  // ---- transit-time kernel ------------------------------------------------------------------------------------
  const scMean = shinnecockControlMean();
  const density = safe(errors, 'Density', () => seawaterDensity(scMean.temperature, scMean.salinity), NAN);
  const kLowDraw = transitTimeDrawdown(T23_REEF.sr1.arealPrinted, input.depth, density, 5, 20, 1);
  const kHighDraw = transitTimeDrawdown(T23_REEF.sr1.arealPrinted, input.depth, density, 5, 2, 2);

  // ---- Sharifian / DOCCS with L4 β (at its in-situ state, synthesis E23) ----------------------------------------
  const l4 = ref.find((r) => r.stateId === 'hooper:l4');
  const betaL4 = l4 ? l4.beta : NAN;
  const cases = SHARIFIAN_CASES.map((c) => ({
    id: c.id,
    x: c.x,
    p: c.p,
    note: c.note,
    netTA: c.x - 2 * c.p,
    uptakeIsolated: committedUptake(betaL4, c.x - 2 * c.p, -c.p),
    uptakeReturned: committedUptake(betaL4, -2 * c.p, -c.p),
  }));

  // ---- Minor Point worked example (synthesis F2 item 4, E25) ----------------------------------------------------
  const G = 50;
  const minorPoint = safe<LiveFacts['minorPoint']>(
    errors,
    'Minor Point example',
    () => {
      const c = cond(eq.temperature, eq.salinity);
      const o = eq.options;
      const air = eq.pCO2;
      const after = (dTA_: number, dDIC_: number) => {
        const ta = eq.alkalinity + dTA_;
        const dic = eq.dic + dDIC_;
        return { pCO2: fromTADIC(ta, dic, c, {}, o).pCO2, uptake: dicAtPCO2(ta, air, c, {}, o) - dic };
      };
      const one = (processId: 'photosynthesis_nitrate' | 'photosynthesis_ammonium') => {
        const r = getProcess(processId).vector().alkalinity; // TA per mol C fixed
        const production = G / (1 + r); // makes the net vector exactly 1:1
        const net = -2 * G + r * production;
        return { production, net, ...after(net, -G - production) };
      };
      return {
        G,
        start: { alkalinity: eq.alkalinity, dic: eq.dic, pCO2: air },
        calcOnly: after(-2 * G, -G),
        no3: one('photosynthesis_nitrate'),
        nh4: one('photosynthesis_ammonium'),
      };
    },
    {
      G,
      start: { alkalinity: NAN, dic: NAN, pCO2: NAN },
      calcOnly: { pCO2: NAN, uptake: NAN },
      no3: { production: NAN, net: NAN, pCO2: NAN, uptake: NAN },
      nh4: { production: NAN, net: NAN, pCO2: NAN, uptake: NAN },
      error: 'not available',
    },
  );

  // ---- provenance of bicarbonate (claim F23; synthesis E6) ------------------------------------------------------
  const provenance = safe(
    errors,
    'Bicarbonate shares',
    () => {
      const o = settingsOrDoc(SEACARB_DEFAULTS.options);
      const c = cond(15, 35);
      const at = (p: number) => {
        const dic = dicAtPCO2(2300, p, c, {}, o);
        const f = fromTADIC(2300, dic, c, {}, o);
        return { dic, hco3: f.HCO3, co2: f.CO2 };
      };
      const a = at(280);
      const b = at(420);
      return {
        hco3Share280: a.hco3 / a.dic,
        hco3Share420: b.hco3 / b.dic,
        hco3RisePct: (b.hco3 / a.hco3 - 1) * 100,
        co2RisePct: (b.co2 / a.co2 - 1) * 100,
      };
    },
    { hco3Share280: NAN, hco3Share420: NAN, hco3RisePct: NAN, co2RisePct: NAN },
  );

  // ---- Zeebe V2 with two constant sets (synthesis H28) -----------------------------------------------------------
  const h28 = safe(
    errors,
    'Zeebe V2',
    () => {
      const c = cond(15, 35);
      const base = settingsOrDoc(SEACARB_DEFAULTS.options);
      return {
        lueker: fromTADIC(2284, 2000, c, {}, { ...base, k1k2: 'lueker2000' }).pCO2,
        mojicaPrieto: fromTADIC(2284, 2000, c, {}, { ...base, k1k2: 'mojica_prieto_millero2002' }).pCO2,
      };
    },
    { lueker: NAN, mojicaPrieto: NAN },
  );

  // ---- registry arithmetic --------------------------------------------------------------------------------------
  const p3 = getProcess('photosynthesis_nitrate').vector();
  const p4 = getProcess('photosynthesis_ammonium').vector();
  const sr = getProcess('sulfate_reduction').vector({ C: 1, N: 0, P: 0, zC: 0 });
  const calc = getProcess('caco3_precipitation').vector();
  const perS = 1 / Math.abs(sr.sulfateExcess);
  const allo = (a: number, b: number, h: number) => a * Math.pow(h, b);

  return {
    airLabel: airLabel(ctx),
    ref,
    eq,
    breakEven,
    psiRange: { min: lo.psi, max: hi.psi, minLabel: lo.label, maxLabel: hi.label },
    t23: {
      samples,
      options: t23Options,
      nPairs: pairs.length,
      meanDTA,
      meanDDIC,
      medianDTA: median(dTA),
      nNegDTA: dTA.filter((v) => v < 0).length,
      ratio: meanDTA / meanDDIC,
      calcificationEq: -meanDTA / 2,
      dicOrganic: meanDDIC - meanDTA / 2,
      meanDpCO2Printed: mean(dpCO2),
      nEvents: events.length,
      nNightDawn,
      psiInSitu: { ...minMax(psiIn), mean: mean(psiIn) },
      psiAtAir: minMax(psiAir),
      nOmegaArBelow1: samples.filter((s) => s.omegaAragonite < 1).length,
      nOmegaCalBelow1: samples.filter((s) => s.omegaCalcite < 1).length,
      dS0910: sept.map((p) => p.reef.salinity - p.control.salinity),
    },
    zeebe146: z
      ? { alkalinity: z.alkalinity, psi: z.psi, co2Rise: z.co2RiseClosed, ratio: z.psi / z.co2RiseClosed }
      : { alkalinity: NAN, psi: NAN, co2Rise: NAN, ratio: NAN },
    scByT,
    grid: { min: gMin.psi, max: gMax.psi, minAt: gMin.at, maxAt: gMax.at, constantsLabel: ctx.mode === 'documented' ? ESTUARINE_GRID_CONSTANTS.label : 'current Settings', cells },
    tau: {
      low: tauLow,
      high: tauHigh,
      o2Low: input.depth / (input.kHigh * CM_PER_HOUR_TO_M_PER_DAY),
      o2High: input.depth / (input.kLow * CM_PER_HOUR_TO_M_PER_DAY),
      slowdown: eq.slowdown,
    },
    slowdownGeneric,
    realised: {
      atKHigh: realisedFraction(input.residenceTime, tauLow),
      atKLow: realisedFraction(input.residenceTime, tauHigh),
      tauRes: input.residenceTime,
    },
    fodrie: {
      rows: fRows,
      psiSiteWarm: psiWarm,
      psiSiteCold: psiCold,
      fringingCreditShare: (PSI_FODRIE * Math.abs(fringing.bInorg)) / Math.abs(fFringing),
      breakEvenDissolution: {
        mean: D.cOrg.mean / (PSI_FODRIE * D.cInorg.mean),
        lower: D.cOrg.lower / (PSI_FODRIE * D.cInorg.lower),
        upper: D.cOrg.upper / (PSI_FODRIE * D.cInorg.upper),
      },
      co2OfUpper: (D.cOrg.upper * MOLAR_MASS_CO2) / MOLAR_MASS_C,
    },
    chen: {
      psiAtAir: chenAir,
      psiInitial: chenInitial ? chenInitial.psi : NAN,
      fStar: { min: chenPsi.min / ratios.max, max: chenPsi.max / ratios.min },
      fStarPernet: { min: PSI_PERNET / ratios.max, max: PSI_PERNET / ratios.min },
    },
    transit: {
      density,
      ratePerHour: kLowDraw.ratePerHour,
      low: kLowDraw.drawdown,
      high: kHighDraw.drawdown,
      observedMeanDTA: meanDTA,
      depth: input.depth,
    },
    sharifian: {
      beta: betaL4,
      psi: 2 * betaL4 - 1,
      threshold: 2 - 1 / betaL4,
      cases,
      doccsRemoved: l4 ? l4.dic - HOOPER_DOCCS_OUTFLOW_DIC : NAN,
    },
    minorPoint,
    redfieldCN: redfieldCtoN(),
    redfieldTA: { nitrate: p3.alkalinity * 106, ammonium: p4.alkalinity * 106 },
    allometry: {
      t23At76: allo(T23_REEF.allometry.a, T23_REEF.allometry.b, 76.4),
      t23At117: allo(T23_REEF.allometry.a, T23_REEF.allometry.b, 116.8),
      walAt76: allo(WAL_ALLOMETRY.a, WAL_ALLOMETRY.b, 76.4),
      walAt117: allo(WAL_ALLOMETRY.a, WAL_ALLOMETRY.b, 116.8),
      ratioAt60: allo(WAL_ALLOMETRY.a, WAL_ALLOMETRY.b, 60) / allo(T23_REEF.allometry.a, T23_REEF.allometry.b, 60),
      ratioAt150: allo(WAL_ALLOMETRY.a, WAL_ALLOMETRY.b, 150) / allo(T23_REEF.allometry.a, T23_REEF.allometry.b, 150),
    },
    areal: {
      sr1: (T23_REEF.sr1.density * T23_REEF.sr1.perOyster) / 1000,
      sr2: (T23_REEF.sr2.density * T23_REEF.sr2.perOyster) / 1000,
    },
    provenance,
    authigenic: { dTA: sr.alkalinity * perS + calc.alkalinity, dDIC: sr.dic * perS + calc.dic },
    halfLife30: Math.LN2 / -Math.log(1 - 0.3),
    h28,
    carbonPerCaCO3: MOLAR_MASS_C / MOLAR_MASS_CACO3,
    errors,
  };
}

export interface InstantFlux {
  fCO2Water: number;
  fCO2Air: number;
  K0: number;
  density: number;
  /** mmol m⁻² d⁻¹, + = CO₂ into the water */
  flux: number;
}

/**
 * Instantaneous bulk air–sea CO₂ flux F = k·K₀·ρ·(fCO₂,air − fCO₂,water) (mmol m⁻² d⁻¹, + into the water) for a
 * water given by TA and DIC (same formula as src/processes/airsea.ts airSeaCO2Flux; here the air may also be a fixed
 * pCO₂, converted to fCO₂ with the engine's fugacity factor at 1 atm).
 */
export function instantaneousFlux(
  r: { alkalinity: number; dic: number; temperature: number; salinity: number; options: EngineOptions },
  air: AirSpec,
  kCmPerHour: number,
): InstantFlux {
  const c = cond(r.temperature, r.salinity);
  const fast = fromTADIC(r.alkalinity, r.dic, c, {}, r.options);
  const k = getConstants(c, r.options);
  const fCO2Air =
    air.mode === 'fixed'
      ? air.pCO2 * k.fugacityFactor
      : airCO2(
          { xCO2: air.xCO2, pressureAtm: air.pressureAtm },
          makeWaterState({ temperature: r.temperature, salinity: r.salinity, alkalinity: r.alkalinity, dic: r.dic }),
          r.options,
        ).fCO2Air;
  const density = seawaterDensity(r.temperature, r.salinity);
  const flux = kCmPerHour * CM_PER_HOUR_TO_M_PER_DAY * density * k.K0 * (fCO2Air - fast.fCO2) * 1e-3;
  return { fCO2Water: fast.fCO2, fCO2Air, K0: k.K0, density, flux };
}
