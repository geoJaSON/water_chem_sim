import { fodrieReefs, FODRIE_CONSTANTS, FODRIE_DISTURBANCE, FODRIE_SETTINGS } from '../data/fodrie2017';
import { tomasettiPairs } from '../data/tomasetti2023';
import { DEFAULT_OPTIONS, dicAtPCO2, stateFromTADIC } from '../engine';
import { CONSTANT_PRESETS } from '../engine/presets';
import { airCO2, engineConditions, engineNutrients, makeWaterState } from '../processes';
import {
  allometricMass,
  CACO3_CARBON_FRACTION,
  CACO3_CO2_MASS_RATIO,
  calcificationTARate,
  carbonToCO2Mass,
  CHEN_TABLE1,
  chenLedger,
  decayConstantFromAnnualLoss,
  decayConstantFromHalfLife,
  fodrieBreakEvenDissolution,
  fodrieDisturbance,
  fodrieFlux,
  fodrieSettingStatistics,
  getParam,
  M_CACO3,
  molesCaCO3,
  MOORE_2023,
  MOL_C_PER_M2_PER_MG_C_PER_HA,
  psiAtPCO2,
  reefPreset,
  runMonteCarlo,
  runReefBoxes,
  runReefModel,
  salinityCorrectedTA,
  scenarioEngineOptions,
  shellCarbonMass,
  shellCO2Equivalent,
  shellToCFactor,
  slackWaterResidence,
  slrMethodTAeq,
  summarizeAnomalies,
  temperatureAt,
  tIntervalFromSE,
  tidalPrismCurrent,
  tomasettiAnomalies,
  transitAnomaly,
  TURNING_PARCEL_FACTOR,
  WALDBUSSER_2013,
  waldbusserNetUptake,
  withOverrides,
  type ReefScenario,
} from '../models/reef';
import { check, type TargetCheck, type ValidationTarget } from './types';

/**
 * Reef-model and accounting targets (owned by the reef-model agent): synthesis E4 (allometric calcification through the
 * model), E16 (a)–(e), (g), (i), E18–E21 and the internal identities of docs/REEF_MODEL.md §9. Every expected value is
 * a printed (or [C]/[D]) number from the synthesis or its sources; every actual value is computed by src/models/reef.
 * The split identities of REEF-LEDGER (L3 + L5 + Lheld = L4, L5b + L6 = L5) hold by construction: they are bookkeeping
 * checks.
 */

const T23_OPTIONS = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023')!.options;
const ATM = { xCO2: 420, pressureAtm: 1 };

/** Shinnecock SR1 preset with the ledger simplified for identity checks. */
export function identityScenario(overrides: Record<string, number> = {}): ReefScenario {
  const s = reefPreset('tomasetti2023-sr1');
  const fixed = (value: number) => ({ value, dist: { kind: 'fixed' as const } });
  const params = withOverrides(s.params, Object.fromEntries(Object.entries(overrides).map(([id, v]) => [id, fixed(v)])));
  return { ...s, params };
}

/** Scenario for the linear-vs-box comparison: equilibrium ambient water, no lag, constant temperature, diluted reef. */
export function smallPerturbationScenario(): ReefScenario {
  const s = identityScenario({ T_eq_lag: 0, dpCO2_amb: 0, T_winter: 20, T_summer: 20, T_calc_min: 0, tau_res: 30, k600: 4, U10: 5 });
  return { ...s, box: { ...s.box, areaFraction: 1e-3 } };
}

/**
 * Synthesis E4 through the reef model: the 'allometry' calcification input G_ind = f_CaCO₃·f_allom·a·(H^b − (H − dH/dt)^b)
 * with the Tomasetti allometry (a 0.0007, b 2.4), and the live-shell stock N·a·H^b. One oyster per m² of footprint
 * (f_live 1), f_CaCO₃ 0.95, f_allom 1, everything else as the SR1 preset.
 */
function allometryRun(H: number, H0: number, N: number): { gInd: number; areal: number; stock: number } {
  const s0 = reefPreset('tomasetti2023-sr1');
  const fixed = (value: number) => ({ value, dist: { kind: 'fixed' as const } });
  const s: ReefScenario = {
    ...s0,
    switches: { ...s0.switches, calcificationInput: 'allometry', allometry: 'tomasetti2023' },
    params: withOverrides(s0.params, { H: fixed(H), dHdt: fixed(H - H0), N: fixed(N), f_live: fixed(1), f_CaCO3: fixed(0.95), allomFactor: fixed(1) }),
  };
  const r = runReefModel({ scenario: s, options: T23_OPTIONS, atmosphere: ATM, detail: false });
  return { gInd: (r.L1.grossCalcification * M_CACO3) / N, areal: (r.L1.grossCalcification * M_CACO3) / 1000, stock: r.L1.liveShellStock };
}

function E4(): TargetCheck[] {
  const sr1 = allometryRun(116.83, 97.72, 1028);
  const sr2 = allometryRun(91.16, 62.32, 1036);
  const qr = allometryRun(66.4, 8, 58);
  // dM/dH = a·b·H^(b−1) from a 0.001-mm growth step through the model: G_ind/(f_CaCO₃·0.001)
  const slope = (H: number) => allometryRun(H, H - 0.001, 1).gInd / (0.95 * 0.001);
  return [
    check('G_ind SR1, Fig. 1 heights 97.72 → 116.83 mm', 21.25, sr1.gInd, 0.02, 'abs', 'g CaCO₃ ind⁻¹ yr⁻¹', 'CRIT G8-17'),
    check('G_ind SR2, Fig. 1 heights 62.32 → 91.16 mm', 20.11, sr2.gInd, 0.02, 'abs', 'g CaCO₃ ind⁻¹ yr⁻¹', 'CRIT G8-17'),
    check('G_ind QR, 8 → 66.4 mm (first year)', 15.6, qr.gInd, 0.05, 'abs', 'g CaCO₃ ind⁻¹ yr⁻¹', 'CRIT G3-1'),
    check('areal gross calcification QR (58 ind m⁻²)', 0.905, qr.areal, 0.001, 'abs', 'kg CaCO₃ m⁻² yr⁻¹', 'CRIT G3-1'),
    check('live-shell stock SR1 (116.8 mm, 1028 m⁻²)', 65.9, allometryRun(116.8, 97.72, 1028).stock, 0.05, 'abs', 'kg shell m⁻²', 'CRIT G3-1: 0.0007 × 116.8^2.4 = 64.1 g × 1028 (Table 1 heights)'),
    check('live-shell stock SR2 (91.1 mm, 1036 m⁻²)', 36.6, allometryRun(91.1, 62.32, 1036).stock, 0.05, 'abs', 'kg shell m⁻²', 'CRIT G3-1 (Table 1 heights)'),
    check('live-shell stock QR (66.4 mm, 58 m⁻²)', 0.96, qr.stock, 0.005, 'abs', 'kg shell m⁻²', 'CRIT G3-1'),
    check('dM/dH at 62.7 mm', 0.551, slope(62.7), 0.001, 'abs', 'g mm⁻¹', 'CRIT G8-27: 0.0007 × 2.4 × 62.7^1.4'),
    check('dM/dH at 116.8 mm', 1.317, slope(116.8), 0.001, 'abs', 'g mm⁻¹', 'CRIT G8-27'),
  ];
}

function E16a(): TargetCheck[] {
  const rate = calcificationTARate(22.2, 2, 1018.5);
  return [
    check('TA drawdown, annual mean', 24.8, rate, 0.05, 'abs', 'µmol kg⁻¹ h⁻¹'),
    check('TA drawdown, summer ×2', 49.5, calcificationTARate(22.2, 2, 1018.5, 2), 0.25, 'abs', 'µmol kg⁻¹ h⁻¹', 'printed 49.5; the extraction’s independent check gives 49.7 (ext:critique E7)'),
    check('TA drawdown, all within 150 d', 60.3, calcificationTARate(22.2, 2, 1018.5, 1, 150), 0.25, 'abs', 'µmol kg⁻¹ h⁻¹', 'printed 60.3; independent check 60.5 (ext:critique E7)'),
  ];
}

function E16b(): TargetCheck[] {
  const annual = calcificationTARate(22.2, 2, 1018.5);
  const season = calcificationTARate(22.2, 2, 1018.5, 1, 150);
  return [
    check('residence for ΔTA −34.35, fast rate', 0.57, 34.35 / season, 0.02, 'abs', 'h'),
    check('residence for ΔTA −34.35, annual rate', 1.39, 34.35 / annual, 0.02, 'abs', 'h', 'printed values use the rounded rates 24.8 and 60.3'),
    check('residence for ΔTA −82.3, fast rate', 1.37, 82.3 / season, 0.02, 'abs', 'h'),
    check('residence for ΔTA −82.3, annual rate', 3.32, 82.3 / annual, 0.02, 'abs', 'h'),
  ];
}

function E16c(): TargetCheck[] {
  const annual = calcificationTARate(22.2, 2, 1018.5);
  return [
    check('ΔTA over 5 m at 20 cm/s (annual rate)', 0.17, transitAnomaly(annual, 5, 20), 0.01, 'abs', 'µmol kg⁻¹'),
    check('ΔTA over 5 m at 2 cm/s (summer ×2)', 3.4, transitAnomaly(2 * annual, 5, 2), 0.06, 'abs', 'µmol kg⁻¹'),
  ];
}

function E16d(): TargetCheck[] {
  const t = slackWaterResidence(5, 5) / 3600;
  return [
    check('slack-water residence, L 5 m, U₀ 5 cm/s', 0.33, t, 0.01, 'abs', 'h'),
    check('turning parcel (× 2.4)', 0.8, TURNING_PARCEL_FACTOR * t, 0.01, 'abs', 'h'),
  ];
}

function E16e(): TargetCheck[] {
  return [check('tidal-prism current (5 km², 1 m range, 2 km × 2 m section)', 5.6, 100 * tidalPrismCurrent(5e6, 1, 2000 * 2), 0.05, 'abs', 'cm s⁻¹')];
}

function E16g(): TargetCheck[] {
  const s = summarizeAnomalies(tomasettiAnomalies(T23_OPTIONS));
  const o = s.regression.ols;
  return [
    check('OLS slope ΔTA on ΔDIC', 0.48, o.slope, 0.001),
    check('OLS intercept', -25.0, o.intercept, 0.05, 'abs', 'µmol kg⁻¹'),
    check('OLS slope SE', 0.218, o.slopeSE, 0.001),
    check('OLS intercept SE', 6.29, o.interceptSE, 0.01, 'abs', 'µmol kg⁻¹'),
    check('r²', 0.233, o.r2, 0.001),
    check('p of the slope (t, 16 df)', 0.0426, o.p, 0.0005),
    check('RMA slope', 0.995, s.regression.rma.slope, 0.001),
    check('inverse-OLS slope', 2.064, s.regression.inverseOls.slope, 0.001),
    check('SD of CaCO₃-eq (−ΔTA/2)', 13.6, s.sdCaCO3Eq, 0.05, 'abs', 'µmol kg⁻¹'),
    check('SD of DIC_org (ΔDIC − ΔTA/2)', 24.0, s.sdDicOrg, 0.05, 'abs', 'µmol kg⁻¹'),
    check('cov(NCC, NCP)', -5.7, s.covNCCNCP, 0.05, 'abs', '(µmol kg⁻¹)²'),
    check('pairs whose deletion gives p > 0.05 (E16h)', 9, s.leaveOneOutP.filter((p) => p > 0.05).length, 0, 'abs', 'of 18'),
  ];
}

function E16i(): TargetCheck[] {
  const p = tomasettiPairs().find((x) => x.event === '8/20 13:45' && x.reef.site === 'SR1')!;
  const dTA = p.reef.alkalinity - p.control.alkalinity;
  const dS = p.reef.salinity - p.control.salinity;
  return [
    check('ΔTA 8/20 SR1 (raw)', -36.1, dTA, 1e-9, 'abs', 'µmol kg⁻¹'),
    check('ΔTA 8/20 SR1, salinity-corrected at 46.6 µmol kg⁻¹ psu⁻¹', 3.0, salinityCorrectedTA(dTA, dS, 46.6), 0.05, 'abs', 'µmol kg⁻¹'),
  ];
}

function E18(): TargetCheck[] {
  const out: TargetCheck[] = [];
  const settings = ['intertidal', 'subtidal', 'fringing'] as const;
  const printed = { intertidal: 7.1, subtidal: -1.0, fringing: -1.3 };
  for (const st of settings) {
    const s = fodrieSettingStatistics(fodrieReefs(st));
    out.push(
      check(`F, ${st} (mean of per-reef values, ψ 0.6)`, printed[st], fodrieFlux(s.meanBInorg, s.meanBOrg), 0.05, 'abs', 'Mg C ha⁻¹ yr⁻¹', 'per-reef Dryad values [R]; printed to 0.1, checked to half its last digit'),
    );
  }
  // per-reef F against the F column of Fodrie's own workbook (Dryad, sheet 'Restor Summ .6 Correct')
  const workbookF: Record<string, number> = { SF4: 10.44756, SF7: 3.01644, SM6: -2.66354 };
  for (const [id, F] of Object.entries(workbookF)) {
    const r = fodrieReefs('intertidal', 'subtidal', 'fringing').find((x) => x.id === id)!;
    out.push(
      check(`F, reef ${id} (${r.bInorg.toFixed(2)}, ${r.bOrg.toFixed(3)})`, F, fodrieFlux(r.bInorg, r.bOrg), 1e-4, 'abs', 'Mg C ha⁻¹ yr⁻¹', 'F column of the Dryad workbook [R]; stocks rounded to 0.0001 Mg C ha⁻¹'),
    );
  }
  const d = FODRIE_DISTURBANCE;
  out.push(check('disturbance, all shell dissolves', -4.6e8, fodrieDisturbance(d.organicC.mean, d.inorganicC.mean, 1), 0.05e8, 'abs', 'Mg C', 'printed −4.61×10⁸'));
  out.push(check('disturbance, no shell dissolves', 3.71e8, fodrieDisturbance(d.organicC.mean, d.inorganicC.mean, 0), 1e-6, 'abs', 'Mg C'));
  out.push(check('printed −4.61×10⁸ Mg C as CO₂', -16.88e8, carbonToCO2Mass(d.printedNetAllDissolved.mgC), 0.05e8, 'abs', 'Mg CO₂'));
  const beNote = '[D] from FOD p.6 (C_org / (0.6·C_inorg)); synthesis E18 0.445/0.485/0.398 (earlier versions printed 0.45/0.49/0.40)';
  out.push(check('break-even dissolution (mean)', 0.445, fodrieBreakEvenDissolution(d.organicC.mean, d.inorganicC.mean), 0.001, 'abs', '–', beNote));
  out.push(check('break-even dissolution (upper)', 0.485, fodrieBreakEvenDissolution(d.organicC.upper, d.inorganicC.upper), 0.001, 'abs', '–', beNote));
  out.push(check('break-even dissolution (lower)', 0.398, fodrieBreakEvenDissolution(d.organicC.lower, d.inorganicC.lower), 0.001, 'abs', '–', beNote));
  out.push(
    check(
      'shell-to-C basis of the cored values (Dryad workbook: 0.11 of the CaCO₃ mass)',
      0.11,
      shellToCFactor('fodrie'),
      0.0001,
      'abs',
      undefined,
      'Dryad workbook (cultch 10,278.44 g C ÷ 93,440.36 g shell m⁻²); FOD p.3 prints 0.95 × 0.111 = 0.1055',
    ),
  );
  out.push(check('stoichiometric shell-to-C factor (0.95 × 12.011/100.086)', 0.114, shellToCFactor('stoichiometric'), 0.0005));
  // t-based CIs of the mean from the printed s.e. (synthesis H2)
  const tci = (st: (typeof settings)[number]) => tIntervalFromSE(FODRIE_SETTINGS[st].F.mean, FODRIE_SETTINGS[st].F.se, FODRIE_SETTINGS[st].n);
  out.push(check('t-CI of the mean, intertidal, lower', 4.2, tci('intertidal')[0], 0.05, 'abs', 'Mg C ha⁻¹ yr⁻¹'));
  out.push(check('t-CI of the mean, intertidal, upper', 10.0, tci('intertidal')[1], 0.05, 'abs', 'Mg C ha⁻¹ yr⁻¹'));
  out.push(check('t-CI of the mean, subtidal, lower', -2.7, tci('subtidal')[0], 0.05, 'abs', 'Mg C ha⁻¹ yr⁻¹'));
  out.push(check('t-CI of the mean, subtidal, upper (includes 0)', 0.7, tci('subtidal')[1], 0.05, 'abs', 'Mg C ha⁻¹ yr⁻¹'));
  const seNote = 'from the printed s.e. 0.4; the Dryad SD gives 0.46 (the workbook divides by √10 with n = 9) and a t-CI of −2.40 to −0.28';
  out.push(check('t-CI of the mean, fringing, lower', -2.2, tci('fringing')[0], 0.05, 'abs', 'Mg C ha⁻¹ yr⁻¹', seNote));
  out.push(check('t-CI of the mean, fringing, upper (excludes 0)', -0.4, tci('fringing')[1], 0.05, 'abs', 'Mg C ha⁻¹ yr⁻¹', seNote));
  // ψ sweep (synthesis D2 [C], from the Dryad setting means, printed to 0.01)
  const it = fodrieSettingStatistics(fodrieReefs('intertidal'));
  const sub = fodrieSettingStatistics(fodrieReefs('subtidal'));
  const fr = fodrieSettingStatistics(fodrieReefs('fringing'));
  const sweepNote = 'synthesis D2 [C] from the Dryad setting means, printed to 0.01 (± half its last digit)';
  out.push(check('intertidal mean F at ψ 0.68', 8.28, fodrieFlux(it.meanBInorg, it.meanBOrg, 0.68), 0.005, 'abs', 'Mg C ha⁻¹ yr⁻¹', sweepNote));
  out.push(check('intertidal mean F at ψ 0.82', 10.41, fodrieFlux(it.meanBInorg, it.meanBOrg, 0.82), 0.005, 'abs', 'Mg C ha⁻¹ yr⁻¹', sweepNote));
  out.push(check('subtidal mean F at ψ 0.82', -1.08, fodrieFlux(sub.meanBInorg, sub.meanBOrg, 0.82), 0.005, 'abs', 'Mg C ha⁻¹ yr⁻¹', sweepNote));
  out.push(check('fringing mean F at ψ 0.82', -1.55, fodrieFlux(fr.meanBInorg, fr.meanBOrg, 0.82), 0.005, 'abs', 'Mg C ha⁻¹ yr⁻¹', sweepNote));
  out.push(check('ψ used by Fodrie', 0.6, FODRIE_CONSTANTS.psi, 0));
  return out;
}

function E19(): TargetCheck[] {
  const w = WALDBUSSER_2013;
  const sink = waldbusserNetUptake();
  const share = (x: number) => (100 * x) / sink;
  const slr = slrMethodTAeq(w.shellVolumeProduction, w.shellDensity, w.reefArea);
  // the model's k_diss is a fraction of the standing live-shell stock lost per year, as WAL p.899–900 apply 10% yr⁻¹
  const kDiss = getParam(reefPreset('tomasetti2023-sr1').params, 'k_diss').value;
  const half = 'half a unit of the last printed digit (WAL p.899: "about 67%, 40%, 0.7%, and 4%")';
  return [
    check('net system TA uptake 6.49 − (11.83 − 10.29)', 4.95e10, sink, 0.01, 'rel', 'mol yr⁻¹'),
    check('calcification ÷ sink, pre-1870', 67, share(w.calcification.pre1870), 0.5, 'abs', '%', `${half}; computes 67.47`),
    check('calcification ÷ sink, 1880', 40, share(w.calcification.y1880), 1, 'abs', '%', 'printed "about 40 %"; computes 39.39'),
    check('calcification ÷ sink, 1988', 0.7, share(w.calcification.y1988), 0.05, 'abs', '%', `${half}; computes 0.701`),
    check('calcification ÷ sink, 2002', 4, share(w.calcification.y2002), 0.5, 'abs', '%', `${half}; computes 3.84`),
    check('10% yr⁻¹ of precolonial live shell ÷ riverine input', 14, (100 * w.dissolutionFraction * w.liveShell.pre1870) / w.riverineInput, 1, 'abs', '%'),
    check(
      'model k_diss (default) × precolonial live shell ÷ riverine input',
      14,
      (100 * kDiss * w.liveShell.pre1870) / w.riverineInput,
      1,
      'abs',
      '%',
      'k_diss is a linear fraction of the standing stock per year, as WAL p.899–900 apply it',
    ),
    check('sea-level-method shell formation (2 eq per mol)', 1.66e10, slr, 0.01, 'rel', 'mol TA-eq yr⁻¹', 'TA-eq = 2 × mol CaCO₃ is inferred (ext:reef_carbon B3c)'),
    check('SLR method ÷ biomass method (≈ half)', 0.5, slr / w.calcification.pre1870, 0.01, 'abs'),
    check('allometry 76.4 mm → shell mass', w.harvestShellMass, allometricMass(w.allometry.a, w.allometry.b, w.harvestLength), 0.01, 'rel', 'g', 'computes 49.8 g (coefficient rounding)'),
    check('k from t½ 3 yr (fraction of a standing stock per year)', 0.231, decayConstantFromHalfLife(3), 0.001, 'abs', 'yr⁻¹'),
    check('k from t½ 10 yr (fraction of a standing stock per year)', 0.069, decayConstantFromHalfLife(10), 0.001, 'abs', 'yr⁻¹'),
    check('cohort conversion −ln(1 − 0.10) (non-replenished cohort; not the model convention)', 0.105, decayConstantFromAnnualLoss(0.1), 0.001, 'abs', 'yr⁻¹'),
    check('cohort conversion −ln(1 − 0.30) (non-replenished cohort; not the model convention)', 0.357, decayConstantFromAnnualLoss(0.3), 0.001, 'abs', 'yr⁻¹'),
  ];
}

function E20(): TargetCheck[] {
  // ψ of Chen water (TA 2750, S 29) at 420 µatm, seacarb-default constants (synthesis B4 [C]: 0.673 / 0.630 / 0.603)
  const psis = [20.6, 25.9, 29.2].map((T) => psiAtPCO2(2750, 420, T, 29, DEFAULT_OPTIONS));
  const lo = Math.min(...psis);
  const hi = Math.max(...psis);
  const L = chenLedger([lo, hi]);
  const out: TargetCheck[] = [];
  const printedShell = [2.77, 2.63, 2.52, 1.63];
  const printedNCC = [1.94, 1.27, 1.38, 0.97];
  const drops = [157.6, 297.3, 559.2, 805.7];
  L.rows.forEach((r, i) => {
    out.push(check(`CIM_F / C_shell ${r.treatment}`, printedShell[i], r.cimFOverShell, 0.02));
    out.push(check(`CIM_F / NCC ${r.treatment}`, printedNCC[i], r.cimFOverNCC, 0.02));
    out.push(check(`TA drop implied by shell growth ${r.treatment} (diagnostic)`, drops[i], r.taDropFromShell, 0.1, 'abs', 'µmol L⁻¹', 'observed ≈38 / 188 / 235 / 388 [F]: the TA budget does not close (X)'));
    out.push(check(`implied control CIM from ${r.treatment}`, 15.0, r.impliedControlCIM, 0.3, 'abs', 'g C m⁻²', 'uses the Fig. 2E bar tops [F]'));
  });
  out.push(check('mean CIM_F / C_shell', 2.39, L.meanCimFOverShell, 0.02));
  out.push(check('mean CIM_F / NCC', 1.39, L.meanCimFOverNCC, 0.02));
  out.push(check('ψ Chen water 420 µatm 20.6 °C', 0.673, psis[0], 0.002));
  out.push(check('ψ Chen water 420 µatm 25.9 °C', 0.63, psis[1], 0.002));
  out.push(check('ψ Chen water 420 µatm 29.2 °C', 0.603, psis[2], 0.002));
  const fStar = L.rows.flatMap((r) => r.breakEvenBurial);
  out.push(check('break-even burial f* (lowest)', 0.37, Math.min(...fStar), 0.01, 'abs', 'of SOC_F', 'synthesis F17'));
  out.push(check('break-even burial f* (highest)', 0.6, Math.max(...fStar), 0.01, 'abs', 'of SOC_F', 'synthesis F17'));
  out.push(check('Table 1 rows', 4, CHEN_TABLE1.length, 0));
  return out;
}

function E21(): TargetCheck[] {
  const m = MOORE_2023;
  const mussShell = m.musselsT * m.musselShellFraction; // t
  return [
    check('C fraction of CaCO₃', 0.12, CACO3_CARBON_FRACTION, 0.0005),
    check('CO₂ per CaCO₃ mass', 0.4397, CACO3_CO2_MASS_RATIO, 0.0001),
    check('296 g shell → C', 35.5, shellCarbonMass(m.shellExampleG), 0.05, 'abs', 'g C'),
    check('11 Mt shell → C (gross stored)', 1.32, shellCarbonMass(m.annualShellMt), 0.005, 'abs', 'Mt C'),
    check('11 Mt shell → CO₂-eq (gross stored)', 4.84, shellCO2Equivalent(m.annualShellMt), 0.005, 'abs', 'Mt CO₂'),
    check('10,000 t mussels at 36.5% shell → mol CaCO₃', 3.65e7, molesCaCO3(mussShell * 1e6), 0.002, 'rel', 'mol'),
    check('… → CO₂-eq (gross)', 1606, shellCO2Equivalent(mussShell), 0.002, 'rel', 't CO₂', 'MOO used 100 and 44 g mol⁻¹; IUPAC masses give 1604.9 t'),
    check('… at 50% shell', 2199, shellCO2Equivalent(m.musselsT * m.alternativeShellFraction), 1, 'abs', 't CO₂'),
    check('576,930 t shell × 12% C', 69232, shellCarbonMass(m.chinaShellT, 0.12), 1, 'abs', 't C', `MOO prints ${m.chinaShellCarbonPrintedT} t`),
  ];
}

/**
 * ψ_m against an independent re-solve of the equilibration state: T_eq from the temperature cycle at mid-month + the
 * preset's lag (median 45 d, so the lag path is exercised), the pCO₂ of water in equilibrium with the moist air at T_eq
 * (processes.airCO2, the one barometric-pressure adjustment the reef model also uses; equal to the moist-air pCO₂ at
 * 1 atm), DIC in equilibrium with it at ambient TA, then ψ from the engine's full solve at that DIC.
 */
function identityPsi(): TargetCheck[] {
  const s = reefPreset('tomasetti2023-sr1');
  const r = runReefModel({ scenario: s, options: T23_OPTIONS, atmosphere: ATM });
  const v = r.values;
  const out: TargetCheck[] = [];
  for (const m of r.months) {
    const Teq = temperatureAt(s, v, m.midDay + v.T_eq_lag);
    const w = makeWaterState({
      temperature: Teq,
      salinity: m.salinity,
      alkalinity: m.alkalinity,
      dic: 0,
      ammonium: v.NH4_amb,
      phosphate: v.PO4_amb,
      silicate: v.Si_amb,
      nitrate: v.NO3_amb,
    });
    const pAir = airCO2(ATM, w, T23_OPTIONS).pCO2Equilibrium;
    const cond = engineConditions(w);
    const nut = engineNutrients(w, T23_OPTIONS);
    const dicEq = dicAtPCO2(m.alkalinity, pAir, cond, nut, T23_OPTIONS);
    const st = stateFromTADIC(m.alkalinity, dicEq, cond, nut, T23_OPTIONS);
    out.push(check(`T_eq ${m.label} = T(mid-month + lag)`, Teq, m.temperatureEq, 1e-12, 'abs', '°C'));
    out.push(check(`DIC_eq ${m.label} in equilibrium with the air at T_eq`, dicEq, m.dicEquilibrium, 1e-9, 'rel', 'µmol kg⁻¹'));
    out.push(check(`ψ_${m.label} vs engine ψ at (TA, pCO₂_air, T_eq, S)`, st.buffers.psi, m.psi, 1e-9, 'rel'));
  }
  return out;
}

function identityNetPsi(): TargetCheck[] {
  const s = identityScenario({ f_cf: 1, f_resp: 0, w_aer: 1, w_den: 0, w_SR: 0, P_mac: 0, other_dTA: 0, other_dDIC: 0 });
  const r = runReefModel({ scenario: s, options: T23_OPTIONS, atmosphere: ATM });
  const calc = r.terms.find((t) => t.id === 'calcification')!;
  // every dissolution process with its sign: the counterfactual dissolution of imported cultch enters with extent < 0
  const diss = r.terms.filter((t) => t.id === 'shellDissolution' || t.id === 'cultchDissolution').flatMap((t) => t.processes);
  let expected = 0;
  for (let m = 0; m < 12; m++) {
    const gNet = calc.processes[0].extent[m] - diss.reduce((a, p) => a + p.extent[m], 0); // incremental (reef − control)
    expected -= r.months[m].psi * gNet;
  }
  return [check('L4 = −Σ ψ_m·G_net,m (f_cf 1, f_resp 0, aerobic only; G_net incremental)', expected, r.atmospheric.L4, 1e-9, 'rel', 'mol C m⁻² yr⁻¹')];
}

function identitySplits(): TargetCheck[] {
  const out: TargetCheck[] = [];
  for (const id of ['tomasetti2023-sr1', 'fodrie2017-fringing', 'chen2025-oy2.0']) {
    const s = reefPreset(id);
    const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM });
    const a = r.atmospheric;
    const bookkeeping = 'bookkeeping identity: holds by construction (exported = committed − local − held, deferred = exported − downstream)';
    out.push(check(`${id}: L3 + L5 + Lheld = L4 (bookkeeping identity)`, a.L4, a.L3 + a.L5 + a.Lheld, 1e-12 * Math.max(1, Math.abs(a.L4)), 'abs', 'mol C m⁻² yr⁻¹', bookkeeping));
    out.push(check(`${id}: L5b + L6 = L5 (bookkeeping identity)`, a.L5, a.L5b + a.L6, 1e-12 * Math.max(1, Math.abs(a.L5)), 'abs', 'mol C m⁻² yr⁻¹', bookkeeping));
    const scale = Math.max(1, Math.abs(r.L1.netCalcification), Math.abs(r.L1.organicBuried));
    out.push(check(`${id}: carbon conservation residual`, 0, r.checks.carbonResidual, 1e-10 * scale, 'abs', 'mol C m⁻² yr⁻¹'));
    out.push(check(`${id}: TA conservation residual (explicit conservative TA)`, 0, r.checks.alkalinityResidual, 1e-10 * scale, 'abs', 'mol m⁻² yr⁻¹'));
    out.push(check(`${id}: terms = reef box − control box`, 0, r.checks.decompositionResidual, 1e-10 * scale, 'abs', 'mol m⁻² yr⁻¹'));
  }
  // closed box (τ_res = ∞) with no gas transfer (k₆₀₀ = 0): nothing equilibrates and nothing leaves, so L4 is held
  const closed = runReefModel({ scenario: identityScenario({ tau_res: Infinity, k600: 0 }), options: T23_OPTIONS, atmosphere: ATM, detail: false }).atmospheric;
  const limit = 'limit case of the split: nothing equilibrates and nothing leaves the box';
  out.push(check('SR1, closed box with no gas transfer: Lheld = L4', closed.L4, closed.Lheld, 1e-12 * Math.max(1, Math.abs(closed.L4)), 'abs', 'mol C m⁻² yr⁻¹', limit));
  out.push(check('SR1, closed box with no gas transfer: |L3| + |L5| + |L5b| = 0', 0, Math.abs(closed.L3) + Math.abs(closed.L5) + Math.abs(closed.L5b), 0, 'abs', 'mol C m⁻² yr⁻¹', limit));
  return out;
}

function identityFodrieCore(): TargetCheck[] {
  const s0 = reefPreset('fodrie2017-intertidal');
  const fixed = (value: number) => ({ value, dist: { kind: 'fixed' as const } });
  const s: ReefScenario = {
    ...s0,
    switches: { ...s0.switches, coreOrganicVector: 'carbohydrate' },
    // Fodrie's implicit assumptions: all lost shell dissolves, no counterfactual for the planted shell or the organic C
    params: withOverrides(s0.params, { f_diss: fixed(1), f_shell_cf_diss: fixed(0), f_cf: fixed(0), p_OC: fixed(1) }),
  };
  const out: TargetCheck[] = [];
  for (const reefId of ['SF4', 'SF10', 'SM6']) {
    const reef = fodrieReefs('intertidal', 'subtidal', 'fringing').find((x) => x.id === reefId)!;
    const r = runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM, values: { B_inorg: reef.bInorg, B_org: reef.bOrg }, psiOverride: 0.6 });
    const F = fodrieFlux(reef.bInorg, reef.bOrg, 0.6);
    out.push(check(`core ledger with Fodrie's assumptions = −F (reef ${reefId})`, -F * MOL_C_PER_M2_PER_MG_C_PER_HA, r.psiOverride!.atmospheric.L4, 1e-9, 'rel', 'mol C m⁻² yr⁻¹'));
  }
  // at f_diss = 1 the shell turnover behind the net change drops out month by month (computed, seasonal ψ)
  const f1 = fodrieReefs('fringing').find((x) => x.id === 'SM6')!;
  const L4At = (L_core: number) => runReefModel({ scenario: s, options: scenarioEngineOptions(s), atmosphere: ATM, values: { B_inorg: f1.bInorg, B_org: f1.bOrg, L_core }, detail: false }).atmospheric.L4;
  out.push(
    check(`core ledger at f_diss 1 does not depend on L_core (reef SM6, L_core 14 vs ${(-f1.bInorg).toFixed(2)}, computed ψ)`, L4At(-f1.bInorg), L4At(14), 1e-9, 'rel', 'mol C m⁻² yr⁻¹'),
  );
  return out;
}

function identityBox(): TargetCheck[] {
  const s = smallPerturbationScenario();
  const b = runReefBoxes({ scenario: s, options: T23_OPTIONS, atmosphere: ATM });
  return [
    check('box vs linear: committed L4 (relative)', 0, b.difference.relativeToL4.L4, 0.01, 'abs', '–', `box ${b.box.L4.toFixed(3)} vs linear ${b.linear.L4.toFixed(3)} mol C m⁻² yr⁻¹`),
    check('box vs linear: realised locally L3 (relative to L4)', 0, b.difference.relativeToL4.L3, 0.03, 'abs', '–', `box ${b.box.L3.toFixed(3)} vs linear ${b.linear.L3.toFixed(3)}`),
    check('box vs linear: exported L5 (relative to L4)', 0, b.difference.relativeToL4.L5, 0.03, 'abs', '–', `box ${b.box.L5.toFixed(3)} vs linear ${b.linear.L5.toFixed(3)}`),
  ];
}

function identityMonteCarlo(): TargetCheck[] {
  const s = reefPreset('tomasetti2023-sr1');
  const req = { scenario: s, options: T23_OPTIONS, atmosphere: ATM, draws: 40, seed: 20261202 };
  const a = runMonteCarlo(req);
  const b = runMonteCarlo(req);
  let maxDiff = 0;
  for (const k of a.outputKeys) {
    for (let i = 0; i < a.draws; i++) {
      const x = a.outputs[k][i];
      const y = b.outputs[k][i];
      if (Number.isNaN(x) && Number.isNaN(y)) continue;
      maxDiff = Math.max(maxDiff, Math.abs(x - y));
    }
  }
  return [check('same seed → identical draws (max |Δ| over all outputs)', 0, maxDiff, 0), check('failed draws', 0, a.failed, 0)];
}

export const REEF_TARGETS: ValidationTarget[] = [
  {
    id: 'E4',
    title: 'Allometric calcification and live-shell stock through the reef model',
    source: 'CRIT G8-17, G3-1, G8-27; ext:critique M4; synthesis E4',
    status: 'R',
    description:
      'The model’s "allometry" calcification input with M = 0.0007·H^2.4 and CaCO₃ = 0.95·ΔM: per-oyster growth from the Fig. 1 heights (SR1, SR2) and the first QR year, the QR areal rate, the live-shell stocks at the Table 1 heights and dM/dH from a 0.001-mm growth step.',
    module: 'reef',
    run: E4,
  },
  {
    id: 'E16a',
    title: 'Critique reconciliation (a): TA drawdown rate over the reef',
    source: 'CRIT G4-1 (L491), ext:critique E7; synthesis E16(a)',
    status: 'R',
    description: '22.2 kg CaCO₃ m⁻² yr⁻¹ over 2 m at ρ 1018.5 kg m⁻³: 2G/(M_CaCO₃·h·ρ) per hour (annual, ×2 summer, all in 150 d).',
    module: 'reef',
    run: E16a,
  },
  {
    id: 'E16b',
    title: 'Critique reconciliation (b): residence time needed',
    source: 'CRIT G4-1; synthesis E16(b)',
    status: 'R',
    description: 'Hours of contact needed for ΔTA −34.35 and −82.3 µmol kg⁻¹ at the 150-day and annual rates.',
    module: 'reef',
    run: E16b,
  },
  {
    id: 'E16c',
    title: 'Critique reconciliation (c): ΔTA at realistic currents',
    source: 'CRIT G4-1, L186; synthesis E16(c)',
    status: 'R',
    description: 'ΔTA = rate × L/u over 5 m at 20 cm s⁻¹ (annual rate) and 2 cm s⁻¹ (summer ×2).',
    module: 'reef',
    run: E16c,
  },
  {
    id: 'E16d',
    title: 'Critique reconciliation (d): slack-water residence',
    source: 'CRIT G4-1, ext:critique E8; synthesis E16(d)',
    status: 'R',
    description: 'u = U₀ sin(ωt), M2 tide: t = √(2L/(U₀ω)) for L = 5 m, U₀ = 5 cm s⁻¹, and the 2.4× turning parcel.',
    module: 'reef',
    run: E16d,
  },
  {
    id: 'E16e',
    title: 'Critique reconciliation (e): tidal-prism current',
    source: 'CRIT G4-1, ext:critique E9; synthesis E16(e)',
    status: 'R',
    description: 'u ≈ A_bay·R/((T/2)·A_section) with 5 km² of bay, 1 m range, M2 period, 2 km × 2 m section.',
    module: 'reef',
    run: E16e,
  },
  {
    id: 'E16g',
    title: 'Critique reconciliation (g, h): slopes of ΔTA on ΔDIC (Tomasetti pairs)',
    source: 'CRIT G5a-1 to G5a-5; ext:critique E4; synthesis E16(g), (h)',
    status: 'R',
    description: 'OLS, RMA and inverse-OLS slopes of the 18 reef − control pairs of T23 Table 5; two-vector decomposition SDs and covariance; single-point deletions.',
    module: 'reef',
    run: E16g,
  },
  {
    id: 'E16i',
    title: 'Critique reconciliation (i): salinity correction',
    source: 'CRIT G5a-5, ext:critique E14; synthesis E16(i)',
    status: 'R',
    description: '8/20 SR1: ΔTA −36.1 corrected with the 46.6 µmol kg⁻¹ psu⁻¹ reference line and ΔS −0.84.',
    module: 'reef',
    run: E16i,
  },
  {
    id: 'E18',
    title: 'Fodrie et al. 2017 bookkeeping',
    source: 'FOD p.3, p.5–6; Dryad doi:10.5061/dryad.7nd95; ext:reef_carbon A3b, A3c, A6 V-F1 to V-F7; synthesis E18, D2, H2',
    status: 'R',
    description:
      'F = 0.6·B_inorg − B_org per setting (against the printed means) and per reef (against the F column of the Dryad workbook), disturbance scenario and break-even dissolution, shell-to-C factors, t-CIs of the setting means, ψ sweep.',
    module: 'reef',
    run: E18,
  },
  {
    id: 'E19',
    title: 'Waldbusser et al. 2013 Chesapeake TA budget',
    source: 'WAL p.898–899 [5–6] Fig. 3; ext:reef_carbon B3c, B6 V-W1 to V-W5; synthesis E19',
    status: 'R',
    description:
      'Budget closure, calcification shares of the sink (to half the last printed digit), TA regeneration (also with the model’s default k_diss as a fraction of the standing stock), sea-level method, allometry, shell decay constants (half-life rates; the −ln(1 − f) cohort conversion is shown but is not the model convention).',
    module: 'reef',
    run: E19,
  },
  {
    id: 'E20',
    title: 'Chen et al. 2025 mesocosm ledger',
    source: 'CHEN p.5 Table 1; ext:bivalve_debate C3, C6, C7; synthesis E20, F17',
    status: 'R',
    description: 'CIM_F ratios from Table 1, the TA drop implied by shell growth (diagnostic X), implied control CIM, and the break-even burial fraction with ψ computed for Chen water at 420 µatm.',
    module: 'reef',
    run: E20,
  },
  {
    id: 'E21',
    title: 'Moore et al. 2023 conversions (gross stored carbon)',
    source: 'MOO p.7, p.9, p.11; synthesis E21, H19',
    status: 'R',
    description:
      'C/CaCO₃ 0.120 and CO₂/CaCO₃ 0.4397 applied to Moore’s examples; these are stored carbon: forming that shell commits a release of ψ × the CO₂-equivalent (−ψ in the app’s + = uptake convention).',
    module: 'reef',
    run: E21,
  },
  {
    id: 'REEF-PSI',
    title: 'ψ_m equals the engine’s ψ at the equilibration state',
    source: 'REEF_MODEL.md §4, §9',
    status: 'R',
    description:
      'Shinnecock SR1 preset (lag 45 d): each month’s T_eq and DIC_eq against an independent re-solve (T at mid-month + lag; DIC at ambient TA in equilibrium with the moist-air pCO₂ at T_eq), and ψ = 2β − 1 against the engine’s full-solve ψ at that state (TA, DIC_eq, T_eq, S, nutrients).',
    module: 'reef',
    run: identityPsi,
  },
  {
    id: 'REEF-NETPSI',
    title: 'f_cf = 1, f_resp = 0, aerobic only ⇒ net effect = −ψ·G_net',
    source: 'REEF_MODEL.md §9',
    status: 'R',
    description:
      'With no incremental burial, no additional respiration, no anaerobic pathways, no macroalgae and no user flux, the committed exchange is the ψ-weighted incremental net calcification (reef − control: the counterfactual dissolution of imported cultch counts as a control loss), month by month.',
    module: 'reef',
    run: identityNetPsi,
  },
  {
    id: 'REEF-LEDGER',
    title: 'Ledger identities and conservation',
    source: 'REEF_MODEL.md §9; synthesis B6',
    status: 'R',
    description:
      'Carbon and explicit-conservative TA closure of the incremental ledger; ledger terms = reef box − control box. L3 + L5 + Lheld = L4 and L5b + L6 = L5 are bookkeeping identities (they hold by construction) and are listed for completeness, with the closed box without gas transfer (everything held, nothing realised or exported).',
    module: 'reef',
    run: identitySplits,
  },
  {
    id: 'REEF-FODRIE',
    title: 'Core ledger reproduces Fodrie’s F under Fodrie’s assumptions',
    source: 'FOD p.3; REEF_MODEL.md §2',
    status: 'R',
    description:
      'Core mode with f_diss = 1, f_cf,shell = 0, f_cf = 0, permanence 1, CH₂O organic matter and ψ fixed at 0.6: committed L4 = −F (sign flipped to the app convention); and at f_diss = 1 the shell turnover behind the net change (L_core, G_core) drops out (computed ψ).',
    module: 'reef',
    run: identityFodrieCore,
  },
  {
    id: 'REEF-BOX',
    title: 'Linear ledger vs Module 3 box model (small perturbation)',
    source: 'REEF_MODEL.md §4, §9',
    status: 'R',
    description: 'Reef and control boxes (runBox) for a diluted Shinnecock reef in equilibrium water at constant temperature, year 2 of a 2-year run, against the linear ledger.',
    module: 'reef',
    run: identityBox,
  },
  {
    id: 'REEF-MC',
    title: 'Reproducible Monte Carlo',
    source: 'REEF_MODEL.md §6, §9',
    status: 'R',
    description: 'Two 40-draw runs with the same seed give identical outputs; no draw fails.',
    module: 'reef',
    run: identityMonteCarlo,
  },
];
