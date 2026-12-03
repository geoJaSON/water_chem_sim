/**
 * Reef − control anomaly tools (REEF_MODEL.md §7; synthesis A3 rule 5, B2, E16; ext:critique §4 E2–E8, E14, E19).
 * Anomalies are always REEF − CONTROL (the T23 convention; synthesis 0.3).
 *
 *  - Transit-time kernel (CRIT G4-1, E7): a water parcel crossing a reef of path length L at speed u over depth h
 *    gains ΔTA = −2·G_season/(M_CaCO₃·h·ρ)·(L/u), with G_season = m_s × annual areal calcification; ΔDIC = ΔTA/2
 *    (calcification only, P1) and ΔpH, ΔΩ, ΔpCO₂ from the engine at a base state; distributions of u, h, L, m_s, G.
 *  - Slack-water residence (CRIT E8): u = U₀ sin(ωt) ⇒ t ≈ √(2L/(U₀ω)) to travel L from slack; up to ≈2.4× longer for a
 *    parcel that turns over the reef. Tidal-prism current (CRIT E9): u ≈ A_bay·R/((T/2)·A_section).
 *  - Two-vector decomposition (synthesis A3.5): CaCO₃-eq = −ΔTA/2; DIC_org = ΔDIC − ΔTA/2 (critique convention:
 *    NCC = −ΔTA/2, NCP = −ΔDIC − NCC = −DIC_org).
 *  - Three-tracer closure (CRIT E19): ΔTA = −2c + a, ΔDIC = −c + r + a, ΔAOU = r/RQ ⇒ calcification c, aerobic
 *    respiration r, anaerobic 1:1 TA:DIC production a.
 *  - Slopes of ΔTA on ΔDIC: OLS with t-based CIs; reduced major axis (RMA) with the Jolicoeur & Mosimann (1968) CI;
 *    inverse OLS (1/slope of ΔDIC on ΔTA) with the inverted CI (synthesis E16g). The OLS slope measures relative
 *    variance, not an NCC:NCP ratio (CRIT E4).
 *  - Salinity correction ΔTA_corr = ΔTA − slope·ΔS (CRIT E14) and food–TA coupling f = 1 − exp(−F·ΔTA·ρ/(2g))
 *    (CRIT E6), both as consistency checks.
 */
import { tomasettiPairs, type TomasettiSample } from '../../data/tomasetti2023';
import { fromTADIC, seawaterDensity, type EngineOptions } from '../../engine';
import { M_CACO3, quantileOf, type Dist, type ReefParam } from './params';
import { createRng } from './random';
import { covariance, mean, quantileSorted, standardDeviation, studentTQuantile, studentTTwoSidedP } from './stats';

/** Period of the principal lunar semidiurnal tide M2, hours. */
export const M2_PERIOD_HOURS = 12.4206012;

/** Factor by which a parcel that turns over the reef at slack stays longer (CRIT G4-1: "up to about 2.4×"). */
export const TURNING_PARCEL_FACTOR = 2.4;

// ---------------------------------------------------------------------------------------------------------------
// Transit-time kernel
// ---------------------------------------------------------------------------------------------------------------

/**
 * TA drawdown rate (µmol kg⁻¹ h⁻¹) of water over a calcifying reef: 2·G/(M_CaCO₃·h·ρ), with G the areal
 * calcification (kg CaCO₃ m⁻² yr⁻¹) concentrated by `multiplier` (summer ÷ annual mean) or, alternatively, all
 * falling within `seasonDays` days (CRIT G4-1, E7).
 */
export function calcificationTARate(G: number, depth: number, density: number, multiplier = 1, seasonDays = 365.25): number {
  if (!(depth > 0) || !(density > 0) || !(seasonDays > 0)) throw new Error('calcificationTARate: depth, density and season length must be > 0.');
  const molTA = ((2 * G * 1000) / M_CACO3) * multiplier; // mol TA m⁻² over the season
  return ((molTA / (depth * density)) * 1e6) / (seasonDays * 24);
}

/** Hours of contact needed to produce |ΔTA| (µmol kg⁻¹) at a TA drawdown rate (µmol kg⁻¹ h⁻¹). */
export function residenceForAnomaly(deltaTA: number, rate: number): number {
  return Math.abs(deltaTA) / rate;
}

/** |ΔTA| (µmol kg⁻¹) accumulated crossing a path L (m) at u (cm s⁻¹) at a drawdown rate (µmol kg⁻¹ h⁻¹). */
export function transitAnomaly(rate: number, pathLength: number, currentCmPerS: number): number {
  if (!(currentCmPerS > 0)) throw new Error('transitAnomaly: current speed must be > 0.');
  return (rate * (pathLength / (currentCmPerS / 100))) / 3600;
}

/** Time (s) for a parcel starting at slack to travel L under u = U₀ sin(ωt): √(2L/(U₀ω)) (CRIT E8). */
export function slackWaterResidence(pathLength: number, amplitudeCmPerS: number, periodHours = M2_PERIOD_HOURS): number {
  const omega = (2 * Math.PI) / (periodHours * 3600);
  return Math.sqrt((2 * pathLength) / ((amplitudeCmPerS / 100) * omega));
}

/** Tidal-prism mean current (m s⁻¹): A_bay·R / ((T/2)·A_section) (CRIT E9). */
export function tidalPrismCurrent(bayArea: number, tidalRange: number, sectionArea: number, periodHours = M2_PERIOD_HOURS): number {
  const halfPeriodSeconds = (periodHours * 3600) / 2;
  return (bayArea * tidalRange) / halfPeriodSeconds / sectionArea;
}

export interface TransitKernelInput {
  /** annual areal calcification, kg CaCO₃ m⁻² yr⁻¹ (of the area the parcel crosses) */
  G: number;
  /** summer ÷ annual-mean multiplier m_s */
  multiplier: number;
  depth: number;
  pathLength: number;
  currentCmPerS: number;
  /** base (control) water */
  base: { alkalinity: number; dic: number; temperature: number; salinity: number };
  options: EngineOptions;
}

export interface TransitKernelResult {
  rate: number;
  residenceHours: number;
  /** reef − control */
  dTA: number;
  dDIC: number;
  dpH: number;
  dOmegaCalcite: number;
  dpCO2: number;
}

/** One evaluation of the transit-time kernel with the engine (calcification only: ΔDIC = ΔTA/2). */
export function transitTimeKernel(k: TransitKernelInput): TransitKernelResult {
  const rho = seawaterDensity(k.base.temperature, k.base.salinity);
  const rate = calcificationTARate(k.G, k.depth, rho, k.multiplier);
  const residenceHours = k.pathLength / (k.currentCmPerS / 100) / 3600;
  const dTA = -rate * residenceHours;
  const dDIC = dTA / 2;
  const cond = { temperature: k.base.temperature, salinity: k.base.salinity };
  const a = fromTADIC(k.base.alkalinity, k.base.dic, cond, {}, k.options);
  const b = fromTADIC(k.base.alkalinity + dTA, k.base.dic + dDIC, cond, {}, k.options);
  return { rate, residenceHours, dTA, dDIC, dpH: b.pH - a.pH, dOmegaCalcite: b.saturationCalcite - a.saturationCalcite, dpCO2: b.pCO2 - a.pCO2 };
}

export interface TransitDistributionSpec {
  G: Dist;
  multiplier: Dist;
  depth: Dist;
  pathLength: Dist;
  currentCmPerS: Dist;
  base: TransitKernelInput['base'];
  options: EngineOptions;
}

/** Default distributions from the synthesis (C1–C2; CRIT G4-1): u log-uniform 0.2–20 cm s⁻¹, h 1.5–2.5 m, L 5–10 m, m_s 1–3, G SR1 22.2 ± 10.8 kg m⁻² yr⁻¹. */
export function defaultTransitSpec(base: TransitKernelInput['base'], options: EngineOptions): TransitDistributionSpec {
  return {
    G: { kind: 'lognormal', mean: 22.2, sd: 10.8 },
    multiplier: { kind: 'uniform', min: 1, max: 3 },
    depth: { kind: 'uniform', min: 1.5, max: 2.5 },
    pathLength: { kind: 'uniform', min: 5, max: 10 },
    currentCmPerS: { kind: 'loguniform', min: 0.2, max: 20 },
    base,
    options,
  };
}

function pseudo(id: string, dist: Dist): ReefParam {
  return { id, label: id, symbol: id, unit: '', group: 'site', value: NaN, dist, source: '', status: 'MA', note: '' };
}

/** Monte Carlo of the transit-time kernel; returns the draws and percentiles of ΔTA, ΔpH, ΔΩ. */
export function transitTimeDistribution(spec: TransitDistributionSpec, n = 2000, seed = 1) {
  const rng = createRng(seed);
  const ps = {
    G: pseudo('G', spec.G),
    multiplier: pseudo('multiplier', spec.multiplier),
    depth: pseudo('depth', spec.depth),
    pathLength: pseudo('pathLength', spec.pathLength),
    currentCmPerS: pseudo('currentCmPerS', spec.currentCmPerS),
  };
  const dTA = new Float64Array(n);
  const dpH = new Float64Array(n);
  const dOmega = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const r = transitTimeKernel({
      G: quantileOf(ps.G, rng.uniform()),
      multiplier: quantileOf(ps.multiplier, rng.uniform()),
      depth: quantileOf(ps.depth, rng.uniform()),
      pathLength: quantileOf(ps.pathLength, rng.uniform()),
      currentCmPerS: quantileOf(ps.currentCmPerS, rng.uniform()),
      base: spec.base,
      options: spec.options,
    });
    dTA[i] = r.dTA;
    dpH[i] = r.dpH;
    dOmega[i] = r.dOmegaCalcite;
  }
  const pct = (a: Float64Array) => {
    const s = Array.from(a).sort((x, y) => x - y);
    return { p2_5: quantileSorted(s, 0.025), p25: quantileSorted(s, 0.25), p50: quantileSorted(s, 0.5), p75: quantileSorted(s, 0.75), p97_5: quantileSorted(s, 0.975) };
  };
  return { n, seed, dTA, dpH, dOmegaCalcite: dOmega, percentiles: { dTA: pct(dTA), dpH: pct(dpH), dOmegaCalcite: pct(dOmega) } };
}

// ---------------------------------------------------------------------------------------------------------------
// Decompositions
// ---------------------------------------------------------------------------------------------------------------

export interface TwoVector {
  /** −ΔTA/2: CaCO₃-equivalent (µmol kg⁻¹; > 0 = net calcification) */
  caco3Eq: number;
  /** ΔDIC − ΔTA/2: organic-carbon signal (> 0 = net respiration) */
  dicOrg: number;
}

export function twoVectorDecomposition(dTA: number, dDIC: number): TwoVector {
  return { caco3Eq: -dTA / 2, dicOrg: dDIC - dTA / 2 };
}

/** Three-tracer closure: calcification c, aerobic respiration r and anaerobic (1:1) production a, µmol kg⁻¹. */
export function threeTracerClosure(dTA: number, dDIC: number, dAOU: number, RQ = 1): { c: number; r: number; a: number } {
  const r = RQ * dAOU;
  const c = dDIC - dTA - r;
  const a = dTA + 2 * c;
  return { c, r, a };
}

/** Salinity-corrected TA anomaly ΔTA − slope·ΔS (CRIT E14). */
export function salinityCorrectedTA(dTA: number, dS: number, slope: number): number {
  return dTA - slope * dS;
}

/**
 * Food–TA coupling (CRIT E6): particle depletion f = 1 − exp(−F·ΔTA·ρ/(2g)) of water pumped by an oyster that
 * removes g mol CaCO₃ h⁻¹ from the same water; F clearance (L h⁻¹), ΔTA (µmol kg⁻¹), G (g CaCO₃ ind⁻¹ yr⁻¹) × summer
 * multiplier, ρ (kg L⁻¹).
 */
export function foodTACoupling(clearanceLPerH: number, dTA: number, Gind: number, multiplier: number, densityKgPerL: number): number {
  const gMolPerH = ((Gind * multiplier) / M_CACO3) / (365.25 * 24);
  return -Math.expm1(-(clearanceLPerH * Math.abs(dTA) * 1e-6 * densityKgPerL) / (2 * gMolPerH));
}

// ---------------------------------------------------------------------------------------------------------------
// Regressions of ΔTA on ΔDIC
// ---------------------------------------------------------------------------------------------------------------

export interface SlopeEstimate {
  slope: number;
  intercept: number;
  ci95: [number, number];
}

export interface RegressionResult {
  n: number;
  ols: SlopeEstimate & { slopeSE: number; interceptSE: number; r2: number; t: number; p: number; interceptCI95: [number, number] };
  /** reduced major axis: sign(r)·SD(y)/SD(x); CI of Jolicoeur & Mosimann (1968) */
  rma: SlopeEstimate;
  /** 1 / (OLS slope of x on y); CI by inverting the CI of that slope (unbounded if it includes 0) */
  inverseOls: SlopeEstimate;
  r: number;
}

/** OLS, RMA and inverse-OLS slopes of y on x with 95% CIs. */
export function regressionSlopes(x: readonly number[], y: readonly number[]): RegressionResult {
  const n = x.length;
  if (n !== y.length || n < 3) throw new Error('regressionSlopes needs at least 3 (x, y) pairs of equal length.');
  const mx = mean(x);
  const my = mean(y);
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
    sxy += (x[i] - mx) * (y[i] - my);
  }
  const df = n - 2;
  const t975 = studentTQuantile(0.975, df);
  const b = sxy / sxx;
  const a = my - b * mx;
  const sse = Math.max(0, syy - b * sxy);
  const s2 = sse / df;
  const seB = Math.sqrt(s2 / sxx);
  const seA = Math.sqrt(s2 * (1 / n + (mx * mx) / sxx));
  const r = sxy / Math.sqrt(sxx * syy);
  const r2 = r * r;
  const t = b / seB;
  // RMA
  const bR = Math.sign(r) * Math.sqrt(syy / sxx);
  const B = (t975 * t975 * (1 - r2)) / df;
  const rmaCI: [number, number] = [bR * (Math.sqrt(B + 1) - Math.sqrt(B)), bR * (Math.sqrt(B + 1) + Math.sqrt(B))].sort((p, q) => p - q) as [number, number];
  // inverse OLS: x on y
  const bXY = sxy / syy;
  const sseXY = Math.max(0, sxx - bXY * sxy);
  const seXY = Math.sqrt(sseXY / df / syy);
  const lo = bXY - t975 * seXY;
  const hi = bXY + t975 * seXY;
  const invCI: [number, number] = lo > 0 || hi < 0 ? ([1 / hi, 1 / lo].sort((p, q) => p - q) as [number, number]) : [-Infinity, Infinity];
  return {
    n,
    r,
    ols: {
      slope: b,
      intercept: a,
      ci95: [b - t975 * seB, b + t975 * seB],
      slopeSE: seB,
      interceptSE: seA,
      interceptCI95: [a - t975 * seA, a + t975 * seA],
      r2,
      t,
      p: studentTTwoSidedP(t, df),
    },
    rma: { slope: bR, intercept: my - bR * mx, ci95: rmaCI },
    inverseOls: { slope: 1 / bXY, intercept: my - mx / bXY, ci95: invCI },
  };
}

/** p-value of the OLS slope with each pair left out in turn (CRIT G5a-2 robustness check). */
export function leaveOneOutPValues(x: readonly number[], y: readonly number[]): number[] {
  return x.map((_, k) => {
    const xs = x.filter((_, i) => i !== k);
    const ys = y.filter((_, i) => i !== k);
    return regressionSlopes(xs, ys).ols.p;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Tomasetti et al. 2023 pairs
// ---------------------------------------------------------------------------------------------------------------

export interface PairAnomaly extends TwoVector {
  event: string;
  reef: TomasettiSample['site'];
  dTA: number;
  dDIC: number;
  dS: number;
  dT: number;
  /** engine-computed at each sample's own T and S (reef − control) */
  dpHTotal: number;
  dOmegaCalcite: number;
  dpCO2: number;
}

/** Reef − control anomalies of the 18 Table 5 pairs with engine-computed ΔpH_T, ΔΩ_cal, ΔpCO₂ (T23 constants recommended). */
export function tomasettiAnomalies(options: EngineOptions): PairAnomaly[] {
  return tomasettiPairs().map(({ event, reef, control }) => {
    const r = fromTADIC(reef.alkalinity, reef.dic, { temperature: reef.temperature, salinity: reef.salinity }, {}, options);
    const c = fromTADIC(control.alkalinity, control.dic, { temperature: control.temperature, salinity: control.salinity }, {}, options);
    const dTA = reef.alkalinity - control.alkalinity;
    const dDIC = reef.dic - control.dic;
    return {
      event,
      reef: reef.site,
      dTA,
      dDIC,
      dS: reef.salinity - control.salinity,
      dT: reef.temperature - control.temperature,
      dpHTotal: r.pH - c.pH,
      dOmegaCalcite: r.saturationCalcite - c.saturationCalcite,
      dpCO2: r.pCO2 - c.pCO2,
      ...twoVectorDecomposition(dTA, dDIC),
    };
  });
}

export interface AnomalySummary {
  n: number;
  meanDTA: number;
  medianDTA: number;
  meanDDIC: number;
  negativeDTA: number;
  /** SDs of the two-vector components and the covariance of NCC and NCP in the critique's convention */
  sdCaCO3Eq: number;
  sdDicOrg: number;
  covNCCNCP: number;
  meanCaCO3Eq: number;
  meanDicOrg: number;
  regression: RegressionResult;
  leaveOneOutP: number[];
}

/** Summary statistics and slopes of a set of pair anomalies (ΔTA on ΔDIC). */
export function summarizeAnomalies(pairs: readonly { dTA: number; dDIC: number }[]): AnomalySummary {
  const dTA = pairs.map((p) => p.dTA);
  const dDIC = pairs.map((p) => p.dDIC);
  const caco3 = pairs.map((p) => -p.dTA / 2);
  const dicOrg = pairs.map((p) => p.dDIC - p.dTA / 2);
  const ncp = dicOrg.map((x) => -x);
  const sorted = [...dTA].sort((a, b) => a - b);
  return {
    n: pairs.length,
    meanDTA: mean(dTA),
    medianDTA: quantileSorted(sorted, 0.5),
    meanDDIC: mean(dDIC),
    negativeDTA: dTA.filter((x) => x < 0).length,
    sdCaCO3Eq: standardDeviation(caco3),
    sdDicOrg: standardDeviation(dicOrg),
    covNCCNCP: covariance(caco3, ncp),
    meanCaCO3Eq: mean(caco3),
    meanDicOrg: mean(dicOrg),
    regression: regressionSlopes(dDIC, dTA),
    leaveOneOutP: leaveOneOutPValues(dDIC, dTA),
  };
}
