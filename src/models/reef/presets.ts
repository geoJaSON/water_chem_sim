/**
 * Reef-model presets (docs/REEF_MODEL.md §8; synthesis D1, D2, D3, D12). Every value carries its source; MISSING
 * inputs stay as the flagged user-set ranges of the base registry (params.ts) and are listed in `flags`. Site
 * statistics (Shinnecock control means, Fodrie setting means, Chen per-oyster rates) are COMPUTED here from the
 * bundled data (src/data/tomasetti2023.ts, src/data/fodrie2017.ts, ./chen2025.ts), not typed in.
 */
import { FODRIE_CONSTANTS, FODRIE_SETTINGS, fodrieReefs, type FodrieSetting } from '../../data/fodrie2017';
import { TOMASETTI_TABLE5, type TomasettiSite } from '../../data/tomasetti2023';
import { DEFAULT_OPTIONS, seawaterDensity, type EngineOptions } from '../../engine';
import { CONSTANT_PRESETS } from '../../engine/presets';
import { CHEN_MESOCOSM, CHEN_TABLE1, type ChenTable1Row } from './chen2025';
import { MONTH_DAYS, MONTH_START } from './model';
import { baseParams, CULTCH_LOSS_RATE_MAX, M_C, M_CACO3, withOverrides, type ReefParam } from './params';
import { DEFAULT_SWITCHES, type ReefScenario } from './scenario';

const ATMOSPHERE_420 = { xCO2: 420, pressureAtm: 1 };

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Mean and range of the Tomasetti Table 5 rows of one site (or all sites). */
export function tomasettiSiteStatistics(site?: TomasettiSite) {
  const rows = TOMASETTI_TABLE5.filter((r) => site === undefined || r.site === site);
  const col = (k: 'alkalinity' | 'dic' | 'salinity' | 'temperature') => rows.map((r) => r[k]);
  const stat = (xs: number[]) => ({ mean: avg(xs), min: Math.min(...xs), max: Math.max(...xs) });
  return { n: rows.length, alkalinity: stat(col('alkalinity')), dic: stat(col('dic')), salinity: stat(col('salinity')), temperature: stat(col('temperature')) };
}

// ---------------------------------------------------------------------------------------------------------------
// D1: Tomasetti et al. 2023, Shinnecock Bay pilot reefs vs the shared control
// ---------------------------------------------------------------------------------------------------------------

const T23_FLAGS = [
  'MISSING (T23): currents and residence time at each sample; bay flushing; wind and k; nutrients; sediment fluxes; burial; dissolution; planted-shell mass and mineralogy; data outside summer (synthesis D1).',
  'Density area basis UNDEFINED (bag vs footprint): f_live is an explicit assumption (synthesis H10).',
  'Annual temperature cycle MISSING: summer maximum from Table 5, winter minimum user-set.',
];

const T23_CAVEATS = [
  'Samples are biased to night and dawn and to summer (6 of 9 events at 02:30–08:30 EDT): the anomalies must not be annualised (ext:tomasetti A7.13).',
  'The reef effect is not partitioned among oysters, macroalgae, sediment and structure (CRIT L851).',
  '6 of 9 sample sets were within 22 min of local low-water slack (CRIT L153).',
  'Calcification is gross shell accretion of 2–3-year-old reefs, not net reef accumulation (ext:tomasetti A7.4).',
];

function tomasettiPreset(reef: 'SR1' | 'SR2'): ReefScenario {
  const sc = tomasettiSiteStatistics('SC');
  const all = tomasettiSiteStatistics();
  const oy =
    reef === 'SR1'
      ? { N: [1028, 176], G: [21.3, 8.7], H: [116.8, 8.4], dH: [19.1, 7.2] }
      : { N: [1036, 440], G: [20.1, 8.2], H: [91.1, 9.1], dH: [28.4, 11.2] };
  const bayArea = 39e6; // m², western Shinnecock Bay (T23 p.3)
  const footprint = 50;
  const params = withOverrides(baseParams(), {
    A_reef: { value: footprint },
    T_summer: {
      value: sc.temperature.mean,
      dist: { kind: 'uniform', min: sc.temperature.mean, max: all.temperature.max },
      source: `T23 p.11 Table 5 (16 Jul–10 Sep 2021): lower bound = SC summer mean ${sc.temperature.mean.toFixed(2)} °C [D] of night/dawn-biased samples (the seasonal maximum of the daily-mean cycle cannot be lower); upper = warmest discrete sample, ${all.temperature.max} °C`,
    },
    S: {
      value: sc.salinity.mean,
      dist: { kind: 'uniform', min: all.salinity.min, max: all.salinity.max },
      source: `T23 Table 5: SC mean ${sc.salinity.mean.toFixed(2)} [D]; Shinnecock range ${all.salinity.min}–${all.salinity.max}`,
    },
    TA_amb: {
      value: sc.alkalinity.mean,
      dist: { kind: 'uniform', min: sc.alkalinity.min, max: sc.alkalinity.max },
      source: `T23 Table 5: SC mean ${sc.alkalinity.mean.toFixed(1)} µmol kg⁻¹ [D]; SC range ${sc.alkalinity.min}–${sc.alkalinity.max}`,
    },
    N: {
      value: oy.N[0],
      dist: { kind: 'lognormal', mean: oy.N[0], sd: oy.N[1] },
      source: `T23 p.4 Table 1 (${reef} ${oy.N[0]} ± ${oy.N[1]} SD)`,
    },
    G_ind: {
      value: oy.G[0],
      dist: { kind: 'lognormal', mean: oy.G[0], sd: oy.G[1] },
      source: `T23 p.6 §3.1 (${reef} ${oy.G[0]} ± ${oy.G[1]} g CaCO₃ ind⁻¹ yr⁻¹, bag-level SD); CRIT G8-17`,
    },
    H: { value: oy.H[0], dist: { kind: 'normal', mean: oy.H[0], sd: oy.H[1], min: 0 }, source: `T23 p.4 Table 1 (${reef} ${oy.H[0]} ± ${oy.H[1]} mm SD)` },
    dHdt: { value: oy.dH[0], dist: { kind: 'normal', mean: oy.dH[0], sd: oy.dH[1], min: 0 }, source: `T23 p.6 Table 2 (${reef} 2021: ${oy.dH[0]} ± ${oy.dH[1]} mm yr⁻¹)` },
  });
  return {
    id: `tomasetti2023-${reef.toLowerCase()}`,
    label: `Shinnecock ${reef} vs SC (Tomasetti et al. 2023)`,
    description: `Sedge pilot reef ${reef} (built ${reef === 'SR1' ? 2018 : 2019}, 5 × 10 m) against the shared control SC, western Shinnecock Bay, NY (summer 2021). Mechanistic mode; every rate the paper did not measure is a flagged user-set range.`,
    mode: 'mechanistic',
    constantsPresetId: 'tomasetti2023',
    atmosphere: ATMOSPHERE_420,
    params,
    correlations: [{ a: 'N', b: 'G_ind', rho: 'rho_NG' }],
    switches: { ...DEFAULT_SWITCHES, cultchProvenance: 'imported' },
    water: { temperature: { kind: 'cosine' }, salinity: { kind: 'param' }, carbonate: { kind: 'pco2Offset' } },
    season: { kind: 'temperature' },
    box: {
      areaFraction: footprint / bayArea,
      note: 'Reef footprint (50 m²) ÷ western Shinnecock Bay (39 km², T23 p.3): the reef flux is diluted over the bay (other reefs ignored).',
    },
    flags: T23_FLAGS,
    caveats: T23_CAVEATS,
    sources: [
      'Tomasetti et al. (2023) Global Change Biology 29:6572–6590 (T23), Tables 1, 2, 5; synthesis D1.',
      'Team critique of T23 (CRIT), via docs/literature/critique.md.',
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Estuarine water for sites without chemistry (Fodrie NC sites, team template): wide flagged ranges
// ---------------------------------------------------------------------------------------------------------------

const UNKNOWN_WATER: Record<string, Partial<ReefParam>> = {
  T_summer: {
    dist: { kind: 'uniform', min: 20, max: 32 },
    status: 'MA',
    source: 'Site temperature MISSING (FOD reports no water chemistry; synthesis D2)',
    note: 'User-set wide range.',
  },
  T_winter: { dist: { kind: 'uniform', min: 0, max: 15 }, status: 'MA', source: 'Site temperature MISSING (synthesis D2)', note: 'User-set wide range.' },
  S: {
    dist: { kind: 'uniform', min: 15, max: 35 },
    status: 'MA',
    source: 'Site salinity MISSING; range of the synthesis estuarine ψ grid (B4: S 15–35)',
    note: 'User-set wide range.',
  },
  TA_amb: {
    dist: { kind: 'uniform', min: 1500, max: 2300 },
    status: 'MA',
    source: 'Site TA MISSING; range of the synthesis estuarine ψ grid (B4: TA 1500–2300 µmol kg⁻¹, ψ 0.638–0.894 at 420 µatm)',
    note: 'ψ is computed in every draw from these sampled conditions; it is never sampled itself (synthesis B4, C7).',
  },
  h: { dist: { kind: 'uniform', min: 0.5, max: 3 }, status: 'MA', source: 'Site hydrodynamics MISSING (synthesis D2)', note: 'User-set wide range.' },
};

// ---------------------------------------------------------------------------------------------------------------
// D2: Fodrie et al. 2017 North Carolina reefs by setting (core-accounting mode)
// ---------------------------------------------------------------------------------------------------------------

function coreParams(reefs: { bInorg: number; bOrg: number }[], source: string): Record<string, Partial<ReefParam>> {
  const bi = reefs.map((r) => r.bInorg);
  const bo = reefs.map((r) => r.bOrg);
  return {
    B_inorg: {
      value: avg(bi),
      dist: { kind: 'empirical', values: bi, group: 'coreReef' },
      source,
      note: 'Per-reef values (Dryad workbook [R]) sampled jointly with B_org (reef-level bootstrap); value = mean of the reefs [D]. For the bootstrap of the setting mean set the same resample = n on B_inorg and B_org.',
    },
    B_org: {
      value: avg(bo),
      dist: { kind: 'empirical', values: bo, group: 'coreReef' },
      source,
      note: 'Per-reef values (Dryad workbook [R]) sampled jointly with B_inorg; value = mean of the reefs [D]. A resample n must be the same as on B_inorg.',
    },
  };
}

/** FOD p.6 text vs the Dryad per-reef values (src/data/fodrie2017.ts): the data agree with Fig. 3b, not the text. */
const FODRIE_LOSS_COUNT_FLAG =
  'FOD p.6 text: net inorganic C fell on 3 of 3 subtidal and 8 of 9 fringing reefs. The Dryad data (plotted in Fig. 3b) show 2 of 3 and 7 of 9: SF9 (+0.44), SM2 (+4.03) and SM3 (+0.19 Mg C ha⁻¹ yr⁻¹) gained, and SM9 lost only 0.009. The printed counts equal the numbers of net-sink reefs (F < 0). The presets use the data.';

/** How the Dryad workbook converts shell and sediment to carbon (src/data/fodrie2017.ts header). */
const FODRIE_WORKBOOK_BASIS_FLAG =
  'The Dryad workbook converts carbonate to carbon at 0.11 g C per g CaCO₃ (cultch 102.79 Mg C ha⁻¹), not the 0.95 × 0.111 = 0.1055 of FOD p.3; the shell-to-C switch rescales the cored inorganic C from 0.11. Its organic C is sediment organic C only (FOD p.3 also counts shell organic C, 0.0136 × 0.36 of the shell).';

/** SM7: the workbook's inorganic-C total skips the reef's top section (fringing reefs). */
const FODRIE_SM7_SUM_FLAG =
  'SM7: the Dryad workbook’s inorganic-C total for this reef (sheet Restor Summ .6 Correct, K13 = SUM(D87:D90)) leaves out its top 5-cm section (26.53 Mg C ha⁻¹), which its organic total includes. With it, SM7 gained net inorganic C (B_inorg +0.18 instead of −1.86; F −0.44 instead of −1.67 Mg C ha⁻¹ yr⁻¹), the fringing reefs lost inorganic C on 6 of 9 and their mean F is −1.20 (printed −1.3). The presets keep the workbook’s values.';

/** SM6: construction year and age (fringing reefs). */
const FODRIE_SM6_AGE_FLAG =
  'SM6 is listed as built in 2000 and annualised over 11 yr (ESM table S1; Dryad workbook), but the workbook’s raw-data sheets call it SG4-1997 and it was counted in 2010 like the 1997 reefs (FOD p.3). Over 13–14 yr its B_inorg and B_org would be 0.79–0.85 times as large.';

/** Why the shell lost behind the net change (L_core) is an input in core mode (REEF_MODEL.md §2). */
const CORE_GROSS_SHELL_FLAG =
  `Shell lost behind the net change (L_core), and so the new shell retained (G_core = B_inorg + L_core), is MISSING: cores give only the net inorganic change. With f_diss < 1 the release from forming new shell is no longer offset by the dissolution of the shell lost (part of it is exported without dissolving), which the net change alone hides (REEF_MODEL.md §2). Range 0–${CULTCH_LOSS_RATE_MAX.toFixed(2)} Mg C ha⁻¹ yr⁻¹ from the planted-cultch loss check of ext:reef_carbon D3.`;

const FODRIE_FLAGS = [
  'NC water chemistry (T, S, TA, DIC) is MISSING (FOD measured none): ψ is computed from wide user-set estuarine conditions (synthesis D2, B4).',
  'Hydrodynamics, wind and k are MISSING for the NC sites: realised vs exported splits are illustrative.',
  FODRIE_LOSS_COUNT_FLAG,
  CORE_GROSS_SHELL_FLAG,
  FODRIE_WORKBOOK_BASIS_FLAG,
  'Live-oyster densities (2010 quadrats; ESM table S1) exist for 11 of 19 reefs: the 4 intertidal and 6 fringing reefs built in 1997, and SM6; no subtidal reef was counted. The printed density of the sink reefs (111 ± 19 per 0.25 m², FOD p.6) is the mean ± s.e. of the 7 counted fringing reefs, SM2 (a net source) included.',
];

const FODRIE_CAVEATS = [
  'Accumulation is not burial: decade-old cores include the taphonomically active zone (FOD p.2; ext:reef_carbon A4 E6).',
  'One 10-cm core at each reef centre is scaled to a hectare of reef (not of landscape).',
  'Fodrie applies ψ = 0.6 (coral reefs, Ware et al. 1992) and credits net inorganic loss as dissolution (f_diss = 1, so the shell turnover behind the net change drops out) with no counterfactual dissolution of the planted shell (f_cf,shell = 0), and all organic accumulation (f_cf = 0, permanence 1).',
  'The printed "95% CI" is mean ± 2 SD of reefs (reproduced from the Dryad values), not a CI of the mean (synthesis H2); the printed fringing s.e. (0.4) divides the SD by √10 although n = 9 (0.46).',
];

function fodriePreset(setting: FodrieSetting): ReefScenario {
  const info = FODRIE_SETTINGS[setting];
  const reefs = fodrieReefs(setting);
  const ages = reefs.map((r) => r.ageYears);
  const params = withOverrides(baseParams(), {
    A_reef: { value: 15, source: 'FOD p.2: experimental mounds 5 × 3 × 0.15 m' },
    ...UNKNOWN_WATER,
    ...coreParams(reefs, `Dryad doi:10.5061/dryad.7nd95 [R], the data of FOD Fig. 3b (ext:reef_carbon A3b): ${info.label.toLowerCase()} reefs, n = ${reefs.length}`),
  });
  return {
    id: `fodrie2017-${setting}`,
    label: `Fodrie et al. 2017: ${info.label} (NC)`,
    description: `North Carolina experimental reefs (${info.label.toLowerCase()}, n = ${info.n}, ${Math.min(...ages)}–${Math.max(...ages)} yr old when cored) in core-accounting mode: cored net inorganic and organic C accumulation → fluxes, with a per-reef bootstrap. Fodrie's own F = 0.6·B_inorg − B_org is shown next to the full carbonate ledger.`,
    mode: 'core',
    constantsPresetId: 'estuarine_millero2010',
    atmosphere: ATMOSPHERE_420,
    params,
    correlations: [],
    switches: { ...DEFAULT_SWITCHES, psiFodrie: 'fixed', cultchProvenance: 'imported' },
    water: { temperature: { kind: 'cosine' }, salinity: { kind: 'param' }, carbonate: { kind: 'pco2Offset' } },
    season: { kind: 'temperature' },
    core: {
      reefIds: reefs.map((r) => r.id),
      analogue: info.label,
      source: `Dryad doi:10.5061/dryad.7nd95 [R]: per-reef core stocks ÷ reef age, the data of FOD Fig. 3b; printed setting F ${info.F.mean} ± ${info.F.se} (mean ± s.e., n = ${info.n}; FOD p.1, p.6); initial cultch ${FODRIE_CONSTANTS.cultchMgCPerHa} Mg C ha⁻¹ (FOD p.6).`,
    },
    box: { areaFraction: 1e-4, note: 'Receiving-box area MISSING: the reef is assumed to cover 0.01% of the box (assumption; used only by L2 and the box-model run).' },
    flags: setting === 'fringing' ? [...FODRIE_FLAGS, FODRIE_SM6_AGE_FLAG, FODRIE_SM7_SUM_FLAG] : [...FODRIE_FLAGS],
    caveats: FODRIE_CAVEATS,
    sources: [
      'Fodrie et al. (2017) Proc. R. Soc. B 284:20170891 (FOD) and the authors’ Dryad workbook (doi:10.5061/dryad.7nd95); synthesis C6, D2; docs/literature/reef_carbon.md A3.',
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// D12: team-site template
// ---------------------------------------------------------------------------------------------------------------

function teamPreset(): ReefScenario {
  const reefs = fodrieReefs('subtidal', 'fringing');
  const params = withOverrides(baseParams(), {
    A_reef: { value: 15, status: 'MA', source: 'Team reef footprint MISSING; FOD mound size used (FOD p.2)' },
    ...UNKNOWN_WATER,
    ...coreParams(reefs, 'Dryad doi:10.5061/dryad.7nd95 [R], the data of FOD Fig. 3b: subtidal sandflat + saltmarsh-fringing reefs pooled as the analogue (synthesis D12)'),
  });
  return {
    id: 'team-template',
    label: 'Team site template (FOD subtidal/fringing analogue)',
    description:
      'Template for the team’s restoration sites (shallow subtidal, clay or fine sediment, saltmarsh fringes; TW1 §1.0). Until site data are entered it runs as the Fodrie subtidal + fringing analogue with ψ computed from user-set water chemistry, and exposes the team algorithm (TW2) as a switch next to the chemistry ledger.',
    mode: 'core',
    constantsPresetId: 'estuarine_millero2010',
    atmosphere: ATMOSPHERE_420,
    params,
    correlations: [],
    switches: { ...DEFAULT_SWITCHES, teamAlgorithm: true, teamProvenance: 'reef-formed', psiFodrie: 'computed', cultchProvenance: 'imported' },
    water: { temperature: { kind: 'cosine' }, salinity: { kind: 'param' }, carbonate: { kind: 'pco2Offset' } },
    season: { kind: 'temperature' },
    core: { reefIds: reefs.map((r) => r.id), analogue: 'FOD subtidal sandflat + saltmarsh-fringing', source: 'Dryad doi:10.5061/dryad.7nd95 [R] (the data of FOD Fig. 3); synthesis D12.' },
    box: { areaFraction: 1e-4, note: 'Receiving-box area MISSING: the reef is assumed to cover 0.01% of the box (assumption; used only by L2 and the box-model run).' },
    flags: [
      'ALL site inputs are MISSING (synthesis D12): water chemistry (two carbonate parameters, T, S, nutrients) through a full year; depth, currents, residence time, wind; oyster density, size and growth; planted-shell mass and mineralogy; sediment OC and inorganic-C cores with dating or reef age; denitrification, sulfate reduction, AVS and pyrite; macroalgae.',
      'Extrapolation: FOD settings were sandy or mudflat with grain size unquantified; the team sites are clay or fine sediment (synthesis H3).',
      'The team algorithm credits part of the elevated inorganic C as removal; no corpus source supports that (synthesis F21). Its chemistry value is shown for each provenance option.',
      FODRIE_LOSS_COUNT_FLAG,
      CORE_GROSS_SHELL_FLAG,
      FODRIE_WORKBOOK_BASIS_FLAG,
      FODRIE_SM6_AGE_FLAG,
      FODRIE_SM7_SUM_FLAG,
    ],
    caveats: [...FODRIE_CAVEATS],
    sources: ['Team write-ups TW1 §1.0 and TW2 (opening); synthesis D12, F21, F22; Fodrie et al. (2017).'],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// D3: Chen et al. 2025 mesocosms (closed, fertilised: the "full equilibration" farm contrast)
// ---------------------------------------------------------------------------------------------------------------

/** Days of each calendar month covered by [start, start + duration). */
function monthOverlap(start: number, duration: number): number[] {
  return MONTH_DAYS.map((d, m) => {
    const a = Math.max(start, MONTH_START[m]);
    const b = Math.min(start + duration, MONTH_START[m] + d);
    return Math.max(0, b - a);
  });
}

function chenPreset(row: ChenTable1Row): ReefScenario {
  const c = CHEN_MESOCOSM;
  const days = c.temperature.map((_, i) => c.startDayOfYear + i * c.samplingInterval);
  const overlap = monthOverlap(c.startDayOfYear, c.durationDays);
  const presence = overlap.map((d, m) => d / MONTH_DAYS[m]);
  // per-oyster rates over the experiment, from Table 1 (mg C m⁻² d⁻¹ ÷ density)
  const toCaCO3PerOyster = (mgCPerM2PerDay: number) => ((mgCPerM2PerDay / row.density) * c.durationDays * 1e-3) / (M_C / M_CACO3);
  const gMean = toCaCO3PerOyster(row.netShellYield.mean);
  const gSd = toCaCO3PerOyster(row.netShellYield.sd);
  const tMean = avg([...c.temperature]);
  const sMean = avg([...c.salinity]);
  const rho = seawaterDensity(tMean, sMean) / 1000; // kg L⁻¹
  const nh4Fert = (c.fertiliserMgNPerL * 1000) / 14.007 / rho; // µmol kg⁻¹ per addition (N 14.007 g mol⁻¹)
  const po4Fert = (c.fertiliserMgPPerL * 1000) / 30.974 / rho; // µmol kg⁻¹ per addition (P 30.974 g mol⁻¹)
  const params = withOverrides(baseParams(), {
    A_reef: { value: 100, status: 'WS', source: 'CHEN p.6: 10 × 10 m mesocosms' },
    f_live: { value: 1, dist: { kind: 'fixed' }, status: 'WS', source: 'CHEN p.6 (oysters stocked per m² of mesocosm)', note: 'Design.' },
    N: { value: row.density, dist: { kind: 'fixed' }, status: 'WS', source: `CHEN p.6: ${row.treatment} stocking density`, note: 'Design.' },
    G_ind: {
      value: gMean,
      dist: { kind: 'lognormal', mean: gMean, sd: gSd },
      status: 'SS',
      source: `CHEN p.5 Table 1: net shell C yield ${row.netShellYield.mean} ± ${row.netShellYield.sd} mg C m⁻² d⁻¹ (SD, n = 3) ÷ density × 120 d ÷ C fraction of CaCO₃ [D]`,
      note: 'Per oyster over the 120-day experiment (booked as the year: no growth is modelled outside the experiment). C. gigas farm, not a C. virginica reef.',
    },
    b_dep: {
      value: row.socF.mean / row.density,
      dist: { kind: 'lognormal', mean: row.socF.mean / row.density, sd: row.socF.sd / row.density },
      status: 'SS',
      source: `CHEN p.5 Table 1: SOC_F ${row.socF.mean} ± ${row.socF.sd} mg C m⁻² d⁻¹ ÷ density [D]`,
      note: 'Extra sediment-trap SOC relative to the control: gross deposition, not burial (CHEN p.4–5). Burial efficiency stays a user-set range.',
    },
    T_ref: { value: tMean, source: 'Mean of the CHEN Fig. 1A temperature path [F] (rates are experiment means)', note: 'Q10 scaling is relative to the experiment mean.' },
    R_ind: {
      status: 'MA',
      source: 'C. gigas respiration not reported by CHEN; the C. virginica summer reef dark O₂ flux per oyster (community, eddy covariance; CRIT G4-2, Volaric et al. 2018) used as a placeholder',
      note: 'Placeholder from another species, size class and from a community flux (an upper bound on oyster respiration); the on-reef biodeposit remineralisation is subtracted as for reefs.',
    },
    h: { value: c.depth, dist: { kind: 'fixed' }, status: 'WS', source: 'CHEN p.6: 10 × 10 × 1.5 m mesocosms', note: 'Design.' },
    tau_res: { value: Infinity, dist: { kind: 'fixed' }, status: 'WS', source: 'CHEN p.6–7: closed (top-ups for evaporation and leakage only)', note: 'Closed box: all committed exchange is realised locally.' },
    TA_amb: { value: c.initialTA, dist: { kind: 'normal', mean: c.initialTA, sd: 27 }, status: 'SS', source: 'CHEN p.2: initial TA 2750 ± 27 µmol kg⁻¹' },
    NH4_amb: {
      dist: { kind: 'uniform', min: 0, max: nh4Fert },
      status: 'MA',
      source: `CHEN p.6: 1.0 mg N L⁻¹ as NH₄Cl added after each sampling (= ${nh4Fert.toFixed(1)} µmol kg⁻¹ per addition [D]); ambient NH₄⁺ not reported`,
      note: 'Range 0 to one fertiliser addition.',
    },
    PO4_amb: {
      dist: { kind: 'uniform', min: 0, max: po4Fert },
      status: 'MA',
      source: `CHEN p.6: 0.25 mg P L⁻¹ as KH₂PO₄ after each sampling (= ${po4Fert.toFixed(2)} µmol kg⁻¹ [D]); ambient PO₄ not reported`,
      note: 'Range 0 to one fertiliser addition.',
    },
    k_diss: { value: 0, dist: { kind: 'fixed' }, status: 'MA', source: 'Farm oysters, 120 d: no shell loss reported (CHEN)', note: 'Shell dissolution not modelled for the mesocosm.' },
    C_cultch: { value: 0, dist: { kind: 'fixed' }, status: 'WS', source: 'CHEN p.6: PE-lined mesocosms, no planted shell', note: 'Design.' },
    P_mac: { value: 0, dist: { kind: 'fixed' }, status: 'MA', source: 'Macroalgae not reported; phytoplankton NCP response to oysters (part of CIM_F) is not modelled here', note: 'See the Chen ledger (E20).' },
  });
  return {
    id: `chen2025-${row.treatment.toLowerCase()}`,
    label: `Chen et al. 2025 mesocosm ${row.treatment} (closed farm contrast)`,
    description: `Closed, fertilised 1.5-m mesocosm with C. gigas at ${row.density} ind m⁻² for 120 d (8 Jun–6 Oct 2023, Bohai Bay): the "full equilibration" contrast to open reefs. Totals are per experiment (booked as one year).`,
    mode: 'mechanistic',
    constantsPresetId: 'seacarb_default',
    atmosphere: ATMOSPHERE_420,
    params,
    correlations: [],
    switches: { ...DEFAULT_SWITCHES },
    water: {
      temperature: { kind: 'series', days, values: [...c.temperature], source: 'CHEN p.2 Fig. 1A [F] (20-day samplings)', outside: 'hold' },
      salinity: { kind: 'series', days, values: [...c.salinity], source: 'CHEN p.2 Fig. 1A [F]', outside: 'hold' },
      carbonate: { kind: 'dic', dic: c.initialDIC, source: 'CHEN p.2: initial DIC 2455 ± 19 µmol kg⁻¹ (pCO₂ ≈ 519 µatm [C], synthesis D3)' },
    },
    season: { kind: 'weights', weights: overlap, source: 'Days of each month inside the 120-day experiment (CHEN p.7)' },
    presence,
    inactive: ['H', 'dHdt', 'allomFactor', 'k_diss', 'C_cultch', 'k_cultch', 'P_mac', 'CN_mac', 'CP_mac', 'f_NO3_mac', 'mac_resp', 'mac_exp', 'mac_bur', 'tau_res', 'h_down', 'k600_down', 't_surface', 'dpCO2_amb'],
    box: { areaFraction: 1, note: 'The mesocosm is the box (oysters spread over its whole area).' },
    flags: [
      'C. gigas farm mesocosm, not a C. virginica reef (synthesis D3).',
      'Closed and fertilised (≈71 µmol N L⁻¹ as NH₄⁺ every 20 d): real farms receive no added N (ext:bivalve_debate C7).',
      'Respiration is not reported by CHEN: a C. virginica placeholder range (a reef-community dark O₂ flux per oyster) is used.',
      'The phytoplankton NCP response to oysters (part of CIM_F) is not modelled; compare with the Chen ledger (E20).',
      'Totals are per 120-day experiment, booked as one year.',
      'Temperature measured only 8 Jun–6 Oct (CHEN Fig. 1A); months outside it and equilibration after 6 Oct use the last measured value (assumption).',
      `Shell height not given (initial size "24.48 ± 0.08", units not given; CHEN p.6): no live-shell stock or loss.`,
    ],
    caveats: [
      'TA budget does not close in the paper: shell growth implies larger TA drops than observed (synthesis D3, E20).',
      'No CRMs; DIC on a TOC analyser; morning-only sampling (CHEN p.7).',
    ],
    sources: ['Chen et al. (2025) PNAS 122:e2504004122 (CHEN), Table 1, Fig. 1A; synthesis D3, E20, F17.'],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Registry of presets
// ---------------------------------------------------------------------------------------------------------------

/** All presets, built fresh (callers may mutate their copy). */
export function reefPresets(): ReefScenario[] {
  return [
    tomasettiPreset('SR1'),
    tomasettiPreset('SR2'),
    fodriePreset('intertidal'),
    fodriePreset('subtidal'),
    fodriePreset('fringing'),
    teamPreset(),
    ...CHEN_TABLE1.map(chenPreset),
  ];
}

/** One preset by id (throws if unknown). */
export function reefPreset(id: string): ReefScenario {
  const p = reefPresets().find((x) => x.id === id);
  if (!p) throw new Error(`Unknown reef preset "${id}".`);
  return p;
}

export const REEF_PRESET_IDS = [
  'tomasetti2023-sr1',
  'tomasetti2023-sr2',
  'fodrie2017-intertidal',
  'fodrie2017-subtidal',
  'fodrie2017-fringing',
  'team-template',
  'chen2025-oy0.5',
  'chen2025-oy1.0',
  'chen2025-oy2.0',
  'chen2025-oy4.0',
] as const;

/** Deep copy of a scenario (structured clone keeps Infinity, e.g. a closed box's τ_res; JSON does not). */
export function cloneScenario(s: ReefScenario): ReefScenario {
  return structuredClone(s);
}

/** Engine options of the constant set a scenario recommends (src/engine/presets.ts), or the app default. */
export function scenarioEngineOptions(s: ReefScenario): EngineOptions {
  return CONSTANT_PRESETS.find((p) => p.id === s.constantsPresetId)?.options ?? DEFAULT_OPTIONS;
}
