/**
 * Module 4 — reef box model: public API (science core, no UI). Spec: docs/REEF_MODEL.md; values and sources:
 * docs/SCIENCE_SYNTHESIS.md sections B4–B6, C, D1–D3, D12, E16–E21, F.
 *
 * SIGN CONVENTION: every atmospheric number (ledgers L3–L8, term `committed`, team chemistry value, provenance
 * views) is POSITIVE = CO₂ REMOVED FROM THE ATMOSPHERE (uptake), per m² of reef footprint per year, incremental
 * (reef − control). The only exception is Fodrie's F (accounting.fodrie, outputs 'fodrie.*'): positive = SOURCE, as in
 * Fodrie et al. 2017. Stocks (L1, accounting.stock) are stored carbon and are never called removal.
 *
 * Typical use
 *   const scenario = reefPreset('tomasetti2023-sr1');
 *   const options = scenarioEngineOptions(scenario);            // or the app settings' constants
 *   const atmosphere = { xCO2: 420, pressureAtm: 1 };           // or the app settings' atmosphere
 *   const r = runReefModel({ scenario, options, atmosphere });  // deterministic linear ledger + accounting views
 *   const box = runReefBoxes({ scenario, options, atmosphere }); // Module 3 time course, reef vs control boxes
 *   const mc = runMonteCarlo({ scenario, options, atmosphere, draws: 2000, seed: 1 }); // or runMonteCarloInWorker
 *   spearmanSensitivity(mc, 'L4'); signFlipTable(mc, 'L4'); tornado({ scenario, options, atmosphere }, 'L4');
 *
 * Web Worker message protocol (worker.ts; types in protocol.ts; helper runMonteCarloInWorker):
 *   main → worker  { type: 'run', id, request: MonteCarloRequest, chunkSize?, sensitivity?: { targets?, tornado? } }
 *                  { type: 'cancel', id }
 *   worker → main  { type: 'progress', id, done, total }            (after each chunk, default 50 draws)
 *                  { type: 'result', id, result: MonteCarloResult, spearman, signFlip, tornado }  (keyed by target)
 *                  { type: 'cancelled', id, done }
 *                  { type: 'error', id, message }
 *   Result Float64Arrays are transferred. The worker runs the same functions as runMonteCarlo: same request + seed →
 *   identical numbers. Create it with new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }).
 */
export {
  ALLOMETRIES,
  CULTCH_LOSS_RATE_MAX,
  M_C,
  M_CACO3,
  M_CO2,
  MOL_C_PER_M2_PER_MG_C_PER_HA,
  PARAM_GROUPS,
  PSI_OVERRIDES,
  WAL_SHELL_HALF_LIFE_YEARS,
  baseParams,
  getParam,
  medianOf,
  paramValues,
  plantedCultchLossRate,
  quantileOf,
  shareGroupOf,
  validateDist,
  withOverrides,
  type AllometryId,
  type Direction,
  type Dist,
  type ParamGroup,
  type ParamStatus,
  type ReefParam,
} from './params';
export {
  DEFAULT_SWITCHES,
  type CultchProvenance,
  type ReefMode,
  type ReefScenario,
  type ReefSwitches,
  type SeriesSpec,
  type ShellToCFactorId,
  type TeamProvenance,
} from './scenario';
export { REEF_PRESET_IDS, cloneScenario, reefPreset, reefPresets, scenarioEngineOptions, tomasettiSiteStatistics } from './presets';
export {
  MONTH_DAYS,
  MONTH_LABELS,
  MONTH_START,
  TERM_INFO,
  YEAR_DAYS,
  activeParamIds,
  displayParamIds,
  outsideSeriesSpan,
  periodicInterpolate,
  resolveValues,
  runReefModel,
  salinityAt,
  shellToCFactor,
  temperatureAt,
  type AnomalyLedger,
  type AtmosphericLedger,
  type LedgerSeries,
  type LedgerTerm,
  type ReefModelInput,
  type ReefModelResult,
  type ReefMonth,
  type ReefValues,
  type StockLedger,
  type TermId,
  type TermProcess,
} from './model';
export {
  MAX_AUTO_SPIN_UP_YEARS,
  SPIN_UP_TRANSIENT,
  autoSpinUpYears,
  runReefBoxes,
  spinUpTransient,
  spinUpYearsNeeded,
  type ReefBoxLedger,
  type ReefBoxOptions,
  type ReefBoxResult,
} from './boxrun';
export {
  CACO3_CARBON_FRACTION,
  CACO3_CO2_MASS_RATIO,
  MOORE_2023,
  WALDBUSSER_2013,
  accountingViews,
  allometricMass,
  authigenicCarbonateValue,
  carbonToCO2Mass,
  chenLedger,
  decayConstantFromAnnualLoss,
  decayConstantFromHalfLife,
  fodrieBreakEvenDissolution,
  fodrieDisturbance,
  fodrieFlux,
  fodrieSettingStatistics,
  mgCPerHaToMolCPerM2,
  molCPerM2ToMgCPerHa,
  molesCaCO3,
  psiAtPCO2,
  shellCO2Equivalent,
  shellCarbonMass,
  slrMethodTAeq,
  tIntervalFromSE,
  waldbusserNetUptake,
  type AccountingViews,
  type ChenLedgerRow,
  type SettingStatistics,
} from './accounting';
export {
  OUTPUTS,
  OUTPUT_KEYS,
  createMonteCarloRun,
  createSampler,
  extractOutputs,
  runMonteCarlo,
  samplingProblems,
  summarizeOutput,
  type MonteCarloRequest,
  type MonteCarloResult,
  type MonteCarloRun,
  type OutputDef,
  type OutputLedger,
  type OutputSummary,
  type SamplingPlan,
  type SamplingProblem,
} from './montecarlo';
export {
  medianValues,
  signFlipTable,
  spearmanSensitivity,
  tornado,
  type SensitivityRequest,
  type SignFlipRow,
  type SpearmanRow,
  type TornadoResult,
  type TornadoRow,
} from './sensitivity';
export {
  M2_PERIOD_HOURS,
  TRANSIT_INPUT_KEYS,
  TRANSIT_INPUT_LIMITS,
  TURNING_PARCEL_FACTOR,
  calcificationTARate,
  defaultTransitDists,
  defaultTransitSpec,
  foodTACoupling,
  leaveOneOutPValues,
  regressionSlopes,
  residenceForAnomaly,
  salinityCorrectedTA,
  slackWaterResidence,
  summarizeAnomalies,
  threeTracerClosure,
  tidalPrismCurrent,
  tomasettiAnomalies,
  transitAnomaly,
  transitInputProblem,
  transitTimeDistribution,
  transitTimeKernel,
  twoVectorDecomposition,
  type AnomalySummary,
  type PairAnomaly,
  type RegressionResult,
  type SlopeEstimate,
  type TransitDistributionSpec,
  type TransitInputKey,
  type TransitInputLimit,
  type TransitKernelInput,
  type TransitKernelResult,
  type TwoVector,
} from './anomaly';
export { CHEN_CITATION, CHEN_CIM_FIG2E, CHEN_END_TA_F, CHEN_HEADLINE, CHEN_MESOCOSM, CHEN_TABLE1, type ChenTable1Row, type ChenTreatment } from './chen2025';
export { RNG_DESCRIPTION, createRng, type Rng } from './random';
export { normalCdf, normalQuantile, quantiles, spearman, studentTCdf, studentTQuantile } from './stats';
export type { ReefWorkerRequest, ReefWorkerResponse, ReefWorkerResult } from './protocol';
export { runMonteCarloInWorker, type ReefWorkerHandle } from './workerClient';
export { carbonUnits, type CarbonUnits } from '../box';
