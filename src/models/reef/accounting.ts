/**
 * Accounting views of the reef model, shown side by side (REEF_MODEL.md §1; synthesis B6, D2, F21, H-C10):
 *
 *  1. STOCK-BASED: carbon stored (shell CaCO₃, buried organic C). Storage, NOT an atmospheric flux; with the team
 *     algorithm switch (TW2; synthesis D12/F21) part of the elevated inorganic C is credited, and the chemistry value
 *     of that same carbon is shown for each provenance option (a)–(d).
 *  2. FODRIE-STYLE: F = ψ_F·B_inorg − B_org in Mg C ha⁻¹ yr⁻¹ with FODRIE'S SIGN (positive = SOURCE), ψ_F = 0.6
 *     fixed (FOD p.3) or the ψ computed at the equilibration state.
 *  3. CHEMISTRY-BASED (this model): ledgers L3–L7, positive = removal from the atmosphere.
 *  Plus the shell-provenance views (in-system chemistry vs the cycle view, which drops the dissolution credit of
 *  reef-formed cultch and keeps live-shell dissolution netted against calcification; REEF_MODEL.md §3, synthesis F14).
 *
 * Also the published bookkeeping reproduced by the validation targets: Fodrie (E18), Waldbusser (E19), Chen (E20),
 * Moore (E21). Every function computes from its inputs; the printed numbers live in the data objects and in
 * src/validation/reefTargets.ts.
 */
import { FODRIE_CONSTANTS } from '../../data/fodrie2017';
import { dicAtPCO2, isocapnicSlope, type EngineOptions } from '../../engine';
import { getProcess } from '../../processes';
import { CHEN_CIM_FIG2E, CHEN_MESOCOSM, CHEN_TABLE1, type ChenTable1Row } from './chen2025';
import type { ReefModelResult, TermProcess } from './model';
import { M_C, M_CACO3, M_CO2, MOL_C_PER_M2_PER_MG_C_PER_HA } from './params';
import { mean, standardDeviation, studentTQuantile } from './stats';
import type { ReefScenario, TeamProvenance } from './scenario';

export interface AccountingViews {
  /** mol C m⁻² yr⁻¹ of footprint. STORAGE: never an atmospheric removal by itself. */
  stock: {
    organicStored: number;
    /** net change of the reef's inorganic C stock (can be negative) */
    inorganicStored: number;
    organicOnlyCredit: number;
    /** organic + positive inorganic: what a stock-based claim counts (e.g. MOO p.1; CHEN CIM) */
    allStoredCredit: number;
    /** organic + f_team × positive inorganic (team algorithm, TW2) */
    teamCredit: number;
    /** the credit selected by the team-algorithm switch */
    selected: number;
  };
  team: {
    enabled: boolean;
    /** inorganic C credited as removal by the team algorithm, mol C m⁻² yr⁻¹ */
    creditedInorganic: number;
    provenance: TeamProvenance;
    /** atmospheric value of one mol of that C for each provenance option (+ = removal, mol CO₂ per mol C) */
    valuePerMol: Record<TeamProvenance, number>;
    /** credited × value of the selected provenance (+ = removal) */
    chemistryValue: number;
    /** credited − chemistry value: how much the credit exceeds what the atmosphere sees */
    overstatement: number;
  };
  fodrie: {
    /** Mg C ha⁻¹ yr⁻¹ */
    bInorg: number;
    bOrg: number;
    psiFixed: number;
    psiComputed: number;
    mode: 'fixed' | 'computed';
    /** F = ψ·B_inorg − B_org, FODRIE'S SIGN: positive = source */
    F: number;
    FFixed: number;
    FComputed: number;
  };
  /** chemistry-based ledgers, mol C m⁻² yr⁻¹, + = removal */
  chemistry: { L3: number; L4: number; L5: number; L5b: number; L6: number; L7: number; Lheld: number; L4FixedPsi?: number; fixedPsi?: number };
  shellProvenance: {
    cultchProvenance: 'imported' | 'reef-formed';
    /** L4 counting every dissolution in this water (what the atmosphere sees this year) */
    inSystem: number;
    /**
     * L4 without the dissolution credit of reef-formed cultch, whose formation lies outside this ledger (it only returns
     * TA removed earlier in this system). Live-shell dissolution stays in: it is netted against the calcification
     * charged in the same ledger (synthesis F14).
     */
    cycle: number;
    /** committed effect of dissolution of shell formed in this system: liveShellCredit + reefFormedCultchCredit */
    regenerationCredit: number;
    /** committed effect of live-shell dissolution (its formation is booked in the calcification term); kept in the cycle view */
    liveShellCredit: number;
    /** committed effect of dissolution of reef-formed cultch (0 when the cultch is imported); dropped in the cycle view */
    reefFormedCultchCredit: number;
    /** committed effect of dissolution of imported cultch, net of its counterfactual dissolution (new alkalinity for this system) */
    newAlkalinityCredit: number;
  };
  notes: string[];
}

function termCommitted(r: ReefModelResult, id: string): number {
  const t = r.terms.find((x) => x.id === id);
  return t ? t.annual.committed : 0;
}

/** Committed effect (+ = removal) of some processes of a result, with the run's β_m: Σ_m extent·(β_m·ΔTA − ΔDIC). */
function processesCommitted(r: ReefModelResult, processes: readonly TermProcess[]): number {
  let c = 0;
  for (const p of processes) {
    const vec = getProcess(p.processId).vector(p.params);
    for (let m = 0; m < 12; m++) if (p.extent[m] !== 0) c += p.extent[m] * (r.months[m].beta * vec.alkalinity - vec.dic);
  }
  return c;
}

/** Atmospheric value (+ = removal) of 1 mol authigenic CaCO₃ precipitated with the alkalinity of sulfate reduction (P13 + P1). */
export function authigenicCarbonateValue(beta: number): number {
  const ch2o = { C: 1, N: 0, P: 0, zC: 0 };
  const sr = getProcess('sulfate_reduction').vector(ch2o); // per mol C oxidised
  const perS = 1 / sr.sulfide; // mol C per mol S reduced
  const p1 = getProcess('caco3_precipitation').vector();
  const dTA = sr.alkalinity * perS + p1.alkalinity;
  const dDIC = sr.dic * perS + p1.dic;
  return beta * dTA - dDIC;
}

/** The accounting views for a model result. */
export function accountingViews(r: ReefModelResult, s: ReefScenario): AccountingViews {
  const v = r.values;
  const L1 = r.L1;
  const sw = s.switches;
  const notes: string[] = [];
  // ---- stock based
  const organicStored = L1.organicBuried;
  const inorganicStored = L1.shellStockChange;
  const posInorg = Math.max(0, inorganicStored);
  const teamCredited = v.f_team * posInorg;
  const stock = {
    organicStored,
    inorganicStored,
    organicOnlyCredit: organicStored,
    allStoredCredit: organicStored + posInorg,
    teamCredit: organicStored + teamCredited,
    selected: sw.teamAlgorithm ? organicStored + teamCredited : organicStored,
  };
  // ---- team algorithm (synthesis F21 a–d)
  const psi = r.summary.psiWeighted;
  const beta = r.summary.betaWeighted;
  const valuePerMol: Record<TeamProvenance, number> = {
    'reef-formed': -psi,
    imported: -psi * v.f_shell_cf_diss,
    'avoided-calcination': v.avoidedEmission,
    authigenic: authigenicCarbonateValue(beta),
  };
  const chemistryValue = teamCredited * valuePerMol[sw.teamProvenance];
  const team = {
    enabled: sw.teamAlgorithm,
    creditedInorganic: teamCredited,
    provenance: sw.teamProvenance,
    valuePerMol,
    chemistryValue,
    overstatement: teamCredited - chemistryValue,
  };
  if (inorganicStored < 0) notes.push('The reef lost inorganic C over the year: the team algorithm credits nothing (only elevated inorganic C is credited).');
  // ---- Fodrie style
  const bInorg = inorganicStored / MOL_C_PER_M2_PER_MG_C_PER_HA;
  const bOrg = organicStored / MOL_C_PER_M2_PER_MG_C_PER_HA;
  const psiFixed = FODRIE_CONSTANTS.psi;
  const FFixed = fodrieFlux(bInorg, bOrg, psiFixed);
  const FComputed = fodrieFlux(bInorg, bOrg, psi);
  const fodrie = {
    bInorg,
    bOrg,
    psiFixed,
    psiComputed: psi,
    mode: sw.psiFodrie,
    F: sw.psiFodrie === 'fixed' ? FFixed : FComputed,
    FFixed,
    FComputed,
  };
  // ---- chemistry
  const a = r.atmospheric;
  const chemistry: AccountingViews['chemistry'] = { L3: a.L3, L4: a.L4, L5: a.L5, L5b: a.L5b, L6: a.L6, L7: a.L7, Lheld: a.Lheld };
  if (r.psiOverride) {
    chemistry.L4FixedPsi = r.psiOverride.atmospheric.L4;
    chemistry.fixedPsi = r.psiOverride.value;
  }
  // ---- shell provenance
  let uLive = 0;
  let uCultch = 0;
  if (s.mode === 'mechanistic') {
    uLive = termCommitted(r, 'shellDissolution');
    uCultch = termCommitted(r, 'cultchDissolution');
  } else {
    // core mode: the shell lost (L_core) is booked as planted cultch (FOD p.6: cultch dissolution outpaced
    // shell production), so the cultch provenance applies to its dissolution (net of any counterfactual dissolution)
    const t = r.terms.find((x) => x.id === 'netInorganic');
    uCultch = t ? processesCommitted(r, t.processes.filter((p) => p.processId === 'caco3_dissolution')) : 0;
  }
  const reefFormed = sw.cultchProvenance === 'reef-formed';
  const reefFormedCultchCredit = reefFormed ? uCultch : 0;
  const shellProvenance = {
    cultchProvenance: sw.cultchProvenance,
    inSystem: a.L4,
    cycle: a.L4 - reefFormedCultchCredit,
    regenerationCredit: uLive + reefFormedCultchCredit,
    liveShellCredit: uLive,
    reefFormedCultchCredit,
    newAlkalinityCredit: reefFormed ? 0 : uCultch,
  };
  return { stock, team, fodrie, chemistry, shellProvenance, notes };
}

// ---------------------------------------------------------------------------------------------------------------
// Unit conversions
// ---------------------------------------------------------------------------------------------------------------

/** mol C m⁻² → Mg C ha⁻¹ */
export function molCPerM2ToMgCPerHa(x: number): number {
  return x / MOL_C_PER_M2_PER_MG_C_PER_HA;
}

/** Mg C ha⁻¹ → mol C m⁻² */
export function mgCPerHaToMolCPerM2(x: number): number {
  return x * MOL_C_PER_M2_PER_MG_C_PER_HA;
}

/** Carbon mass → CO₂ mass (× 44.009/12.011). */
export function carbonToCO2Mass(massC: number): number {
  return (massC * M_CO2) / M_C;
}

// ---------------------------------------------------------------------------------------------------------------
// Fodrie et al. 2017 bookkeeping (E18)
// ---------------------------------------------------------------------------------------------------------------

/** F = ψ·B_inorg − B_org (Fodrie's sign: positive = source), any consistent units. */
export function fodrieFlux(bInorg: number, bOrg: number, psi: number = FODRIE_CONSTANTS.psi): number {
  return psi * bInorg - bOrg;
}

/** Disturbance flux F_dist = C_org − ψ·f_diss·C_inorg (FOD p.6; positive = source). */
export function fodrieDisturbance(cOrg: number, cInorg: number, fDiss: number, psi: number = FODRIE_CONSTANTS.psi): number {
  return cOrg - psi * fDiss * cInorg;
}

/** Dissolved fraction at which disturbance becomes net drawdown: C_org/(ψ·C_inorg) (ext:reef_carbon A3c). */
export function fodrieBreakEvenDissolution(cOrg: number, cInorg: number, psi: number = FODRIE_CONSTANTS.psi): number {
  return cOrg / (psi * cInorg);
}

/** t-based 95% CI of a mean from its standard error and n (synthesis H2). */
export function tIntervalFromSE(meanValue: number, se: number, n: number, level = 0.95): [number, number] {
  const t = studentTQuantile(1 - (1 - level) / 2, n - 1);
  return [meanValue - t * se, meanValue + t * se];
}

export interface SettingStatistics {
  n: number;
  meanBInorg: number;
  meanBOrg: number;
  meanF: number;
  sdF: number;
  seF: number;
  /** t-based 95% CI of the MEAN */
  meanCI95: [number, number];
  /** mean ± 2 SD of reefs: what Fodrie's caption labels "95% CI" (synthesis H2) */
  reefInterval: [number, number];
  /** fraction of reefs with F < 0 (sinks on Fodrie's accounting) */
  fractionSinks: number;
}

/** Reef-level statistics of F for a set of reefs (Fodrie bookkeeping with ψ). */
export function fodrieSettingStatistics(reefs: readonly { bInorg: number; bOrg: number }[], psi: number = FODRIE_CONSTANTS.psi): SettingStatistics {
  const F = reefs.map((r) => fodrieFlux(r.bInorg, r.bOrg, psi));
  const n = F.length;
  const m = mean(F);
  const sd = standardDeviation(F);
  const se = sd / Math.sqrt(n);
  return {
    n,
    meanBInorg: mean(reefs.map((r) => r.bInorg)),
    meanBOrg: mean(reefs.map((r) => r.bOrg)),
    meanF: m,
    sdF: sd,
    seF: se,
    meanCI95: tIntervalFromSE(m, se, n),
    reefInterval: [m - 2 * sd, m + 2 * sd],
    fractionSinks: F.filter((x) => x < 0).length / n,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Waldbusser, Powell & Mann 2013 Chesapeake TA budget (E19)
// ---------------------------------------------------------------------------------------------------------------

/** WAL p.898–899 [5–6], Fig. 3 (printed values; TA-eq = 2 × mol CaCO₃ is inferred, ext:reef_carbon B3c). */
export const WALDBUSSER_2013 = {
  bayTAStock: 9.06e10,
  riverineInput: 6.49e10,
  hydrographicExport: 11.83e10,
  oceanMixingImport: 10.29e10,
  /** mol TA-eq yr⁻¹ */
  calcification: { pre1870: 3.34e10, y1880: 1.95e10, y1988: 3.47e8, y2002: 1.9e9 },
  /** mol TA-eq */
  liveShell: { pre1870: 9.19e10, y1880: 5.22e10, y1988: 9.28e8, y2002: 4.34e9 },
  /** fraction of the live-shell stock lost per year, applied linearly to the stock (WAL p.899–900) */
  dissolutionFraction: 0.1,
  /** m² (WAL p.898) */
  reefArea: 2.0e8,
  /** L m⁻² yr⁻¹ and kg L⁻¹ (WAL p.898) */
  shellVolumeProduction: 2.28,
  shellDensity: 1.825,
  /** SM = a·L^b (g, mm) and the 2002 harvest mean (WAL p.899) */
  allometry: { a: 0.00041, b: 2.7 },
  harvestLength: 76.4,
  harvestShellMass: 49.4,
  source: 'WAL p.898–899 [5–6] Fig. 3; ext:reef_carbon B3a–B3c',
} as const;

/** Net system TA uptake = riverine input − (hydrographic export − ocean import). */
export function waldbusserNetUptake(d: { riverineInput: number; hydrographicExport: number; oceanMixingImport: number } = WALDBUSSER_2013): number {
  return d.riverineInput - (d.hydrographicExport - d.oceanMixingImport);
}

/** Sea-level-method shell formation in mol TA-eq yr⁻¹ (2 eq per mol CaCO₃). */
export function slrMethodTAeq(volumeLPerM2Yr: number, densityKgPerL: number, areaM2: number): number {
  const kg = volumeLPerM2Yr * densityKgPerL * areaM2;
  return ((kg * 1000) / M_CACO3) * 2;
}

/** Shell mass from an allometry M = a·L^b. */
export function allometricMass(a: number, b: number, length: number): number {
  return a * Math.pow(length, b);
}

/** Decay constant k = ln 2 / t½: the fraction of a standing (replenished) stock lost per year at that half-life. */
export function decayConstantFromHalfLife(halfLife: number): number {
  return Math.LN2 / halfLife;
}
/**
 * COHORT conversion k = −ln(1 − f): a non-replenished cohort that loses the fraction f in its first year. NOT the
 * model's convention: k_diss and k_cultch are fractions of a standing stock lost per year (loss = k × stock), as
 * WAL p.899–900 apply "10% per year" to the live-shell stock.
 */
export function decayConstantFromAnnualLoss(fraction: number): number {
  return -Math.log(1 - fraction);
}

// ---------------------------------------------------------------------------------------------------------------
// Chen et al. 2025 mesocosm ledger (E20)
// ---------------------------------------------------------------------------------------------------------------

export interface ChenLedgerRow {
  treatment: string;
  cimFOverShell: number;
  cimFOverNCC: number;
  socFOverShell: number;
  /** TA drop implied by the shell growth over the experiment, µmol L⁻¹ (2 mol TA per mol CaCO₃ over h) */
  taDropFromShell: number;
  /** CIM_treatment (Fig. 2E [F]) − CIM_F × duration: the implied control CIM, g C m⁻² */
  impliedControlCIM: number;
  /** break-even burial fraction of the extra trap SOC, f* = ψ/(SOC_F/C_shell) (printed ratio), for each ψ given */
  breakEvenBurial: number[];
}

/** Chen Table 1 ledger with the 120-day totals (E20) and the break-even burial fraction f* (synthesis F17). */
export function chenLedger(psis: readonly number[] = [], rows: readonly ChenTable1Row[] = CHEN_TABLE1): {
  rows: ChenLedgerRow[];
  meanCimFOverShell: number;
  meanCimFOverNCC: number;
} {
  const days = CHEN_MESOCOSM.durationDays;
  const litres = CHEN_MESOCOSM.depth * 1000;
  const out = rows.map((r) => {
    const shellMolC = (r.netShellYield.mean * days * 1e-3) / M_C; // mol CaCO3 m⁻²
    return {
      treatment: r.treatment,
      cimFOverShell: r.cimF.mean / r.netShellYield.mean,
      cimFOverNCC: r.cimF.mean / r.releasedFromNCC.mean,
      socFOverShell: r.socF.mean / r.netShellYield.mean,
      taDropFromShell: ((2 * shellMolC) / litres) * 1e6,
      impliedControlCIM: CHEN_CIM_FIG2E[r.treatment] - (r.cimF.mean * days) / 1000,
      breakEvenBurial: psis.map((psi) => psi / r.printed.socFOverShell),
    };
  });
  return { rows: out, meanCimFOverShell: mean(out.map((x) => x.cimFOverShell)), meanCimFOverNCC: mean(out.map((x) => x.cimFOverNCC)) };
}

/** ψ of Chen's water (TA 2750, S 29) re-equilibrated with a given pCO₂ (µatm) at temperature T (engine). */
export function psiAtPCO2(alkalinity: number, pCO2: number, temperature: number, salinity: number, options: EngineOptions): number {
  const cond = { temperature, salinity };
  const dic = dicAtPCO2(alkalinity, pCO2, cond, {}, options);
  return 2 * isocapnicSlope(alkalinity, dic, cond, {}, options) - 1;
}

// ---------------------------------------------------------------------------------------------------------------
// Moore et al. 2023 conversions (E21)
// ---------------------------------------------------------------------------------------------------------------

/** Mass fraction of C in CaCO₃ (12.011/100.086 = 0.1200) and CO₂-equivalent mass per CaCO₃ mass (0.4397). */
export const CACO3_CARBON_FRACTION = M_C / M_CACO3;
export const CACO3_CO2_MASS_RATIO = M_CO2 / M_CACO3;

/** Carbon mass held in a mass of CaCO₃ shell (gross STORED carbon, not removal). */
export function shellCarbonMass(shellMass: number, carbonFraction: number = CACO3_CARBON_FRACTION): number {
  return shellMass * carbonFraction;
}

/** CO₂-equivalent mass of the carbon in a CaCO₃ mass (gross stored; forming it commits a release of ψ × this, −ψ in the app's + = uptake convention). */
export function shellCO2Equivalent(shellMass: number): number {
  return shellMass * CACO3_CO2_MASS_RATIO;
}

/** mol CaCO₃ in a mass (g). */
export function molesCaCO3(massG: number): number {
  return massG / M_CACO3;
}

/** Printed inputs and results of Moore et al. 2023 (MOO p.7, p.9, p.11; synthesis E21). */
export const MOORE_2023 = {
  shellExampleG: 296,
  annualShellMt: 11,
  musselsT: 10000,
  musselShellFraction: 0.365,
  alternativeShellFraction: 0.5,
  chinaShellT: 576930,
  chinaShellCarbonPrintedT: 45124,
  source: 'MOO p.7, p.9, p.11; synthesis E21 and H19',
} as const;
