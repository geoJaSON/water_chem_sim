/**
 * Process-lab bench logic: serializable actions, deterministic replay through the src/processes ledger, live
 * previews, equilibrium diagnostics (β, s, ψ), totals and CSV rows. Pure TS (no DOM, no React).
 *
 * Every step is replayed from the starting water, so undo/redo, scenario files and edits of the starting water all
 * go through one code path. Process, equilibration, mixing and evaporation/dilution steps are delegated to the
 * processes ledger (ledgerApplyProcess, ledgerEquilibrate, ledgerMix, ledgerScale), which books carbon per kg of the
 * INITIAL water; this module adds temperature steps (TA, DIC and every concentration conserved, T changed: the
 * point stays fixed on the TA–DIC diagram while the isolines move), the buried reduced-sulfur stock (FeS₂/FeS burial
 * adds to it, re-oxidation of re-exposed FeS₂/FeS draws on it and is limited by it), and the split of each mixing
 * step's committed change into the end-member's imported disequilibrium and the mixing non-linearity of DIC_eq.
 *
 * A mixing end-member stored "at air equilibrium" is re-equilibrated with the lab atmosphere and constants on every
 * replay, like the starting water, so that changing either never leaves a stale end-member DIC.
 *
 * Sign convention (docs/ARCHITECTURE.md): air–sea exchange is POSITIVE INTO THE WATER (uptake from the air).
 * "Committed" exchange = realised to date + what the current water would exchange if it re-equilibrated now with
 * the lab atmosphere at its present temperature (synthesis B6 rows L3–L4). The linearised committed consequence of
 * a chemical step is F_out = ΔDIC − β·ΔTA with β = (∂DIC/∂TA) at constant pCO₂ evaluated at the air-equilibrated
 * state of the current water (synthesis A2); F_out > 0 means CO₂ to the air.
 */
import { isocapnicSlope, type EngineOptions } from '../../../../engine';
import {
  airCO2,
  engineConditions,
  engineNutrients,
  equilibriumDIC,
  fastChemistry,
  getProcess,
  ledgerApplyProcess,
  ledgerEquilibrate,
  ledgerMix,
  ledgerScale,
  maxExtent,
  potentialUptake,
  stateProblems,
  type Atmosphere,
  type CarbonAccount,
  type ConcentrationField,
  type Ledger,
  type LedgerStep,
  type ParamValues,
  type ProcessId,
  type WaterState,
} from '../../../../processes';
import type { Cell } from '../../../lib/csv';
import { describeError } from '../../../lib/errors';
import { formatNumber } from '../../../lib/format';

// ---------------------------------------------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------------------------------------------

export interface ProcessPart {
  processId: ProcessId;
  /** µmol/kg of reaction extent (per kg of the current water) */
  extent: number;
  params?: ParamValues;
}

export type LabAction =
  | { kind: 'process'; processId: ProcessId; extent: number; params?: ParamValues }
  /** several registry processes applied together as one step (e.g. sulfate reduction split between pathways) */
  | { kind: 'composite'; title: string; parts: ProcessPart[] }
  /** closed-system equilibration with the lab atmosphere; fraction 1 = full */
  | { kind: 'equilibrate'; fraction: number }
  /**
   * mix with an end-member; fractionCurrent = mass fraction of the followed water in the mixture. With
   * endMemberAtEquilibrium the end-member's DIC is replaced on every replay by the DIC in equilibrium with the lab
   * atmosphere at its own T, S and TA (the stored DIC is then ignored).
   */
  | { kind: 'mix'; endMember: WaterState; endMemberLabel: string; fractionCurrent: number; endMemberAtEquilibrium?: boolean }
  /** evaporation (factor > 1) or dilution with pure water (factor < 1) */
  | { kind: 'scale'; factor: number }
  /** set the water temperature (°C); TA, DIC and all concentrations conserved */
  | { kind: 'temperature'; temperature: number };

export type LabActionKind = LabAction['kind'];

export interface LabContext {
  options: EngineOptions;
  atmosphere: Atmosphere;
}

export const TEMPERATURE_RANGE: [number, number] = [-2, 45];

const fmt = (v: number, sig = 6) => formatNumber(v, { sig });

export function actionLabel(a: LabAction): string {
  switch (a.kind) {
    case 'process':
      return `${getProcess(a.processId).name}: ${fmt(a.extent)} µmol/kg`;
    case 'composite':
      return a.title;
    case 'equilibrate':
      return a.fraction === 1 ? 'Equilibrate with the air (full)' : `Equilibrate with the air (${fmt(a.fraction * 100, 4)}%)`;
    case 'mix':
      return `Mix with ${a.endMemberLabel}: ${fmt(a.fractionCurrent * 100, 4)}% current water`;
    case 'scale':
      return a.factor >= 1 ? `Evaporation: concentrations ×${fmt(a.factor)}` : `Dilution with pure water: concentrations ×${fmt(a.factor)}`;
    case 'temperature':
      return `Temperature set to ${fmt(a.temperature)} °C (TA, DIC conserved)`;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------------------------------------------

export interface StepChem {
  /** pH on the scale chosen in Settings */
  pH: number;
  pCO2: number;
  fCO2: number;
  CO2: number;
  omegaCalcite: number;
  omegaAragonite: number;
  /**
   * pH on the total scale, computed when the Settings scale is total or the pH there exceeds 9 (below that the total
   * scale cannot reach the precipitation threshold); undefined otherwise.
   */
  pHTotal?: number;
}

/**
 * Total-scale pH above which Mg minerals can precipitate from seawater: brucite above pH ≈ 9.6 (synthesis D5, P23;
 * Sharifian et al. 2022 Fig. 2); artinite and brucite dominate above 9.7 (Hooper et al. 2025 p.4, citing Aleta et
 * al. 2023). The lab does not model precipitation; steps above this pH are flagged.
 */
export const PRECIPITATION_PH_TOTAL = 9.6;

/** Committed change of a mixing step split in two parts, µmol per kg of INITIAL water (+ = uptake from the air). */
export interface MixSplit {
  /** (DIC_eq − DIC) of the end-member at its own T, S and TA × kg of end-member added */
  importedDisequilibrium: number;
  /** the rest: DIC_eq is not linear in TA, T and S, so mixing equilibrated waters can itself create disequilibrium */
  nonLinearity: number;
}

export interface LabStep {
  /** 0 = starting water */
  index: number;
  kind: 'start' | LabActionKind;
  label: string;
  action?: LabAction;
  /** water after the step (concentrations per kg of the CURRENT water) */
  state: WaterState;
  /** kg of current water per kg of the initial water */
  massFactor: number;
  /** this step's carbon movements, µmol per kg of INITIAL water */
  change: CarbonAccount;
  /** totals since the start, µmol per kg of INITIAL water */
  cumulative: CarbonAccount;
  /** DIC_eq − DIC of the current water, µmol per kg of CURRENT water (+ = it would take up CO₂) */
  potentialUptake: number;
  /** reduced S buried as FeS₂ or FeS (net of re-oxidation), µmol S per kg of INITIAL water (this step and since the start) */
  reducedS: { change: number; cumulative: number };
  chem: StepChem | null;
  /** mixing steps only: where the change in committed exchange comes from */
  mix?: MixSplit;
}

export interface LabRun {
  steps: LabStep[];
  /** first action that could not be applied (later actions are not applied either) */
  failed?: { actionIndex: number; message: string };
}

/** Processes that change the buried reduced-S stock: burial with sulfate reduction (+) and re-oxidation (−). */
const BURIED_S_PROCESSES: ProcessId[] = ['sulfate_reduction_pyrite', 'sulfate_reduction_fes', 'buried_sulfide_reoxidation'];
const REOXIDATION: ProcessId = 'buried_sulfide_reoxidation';

function zeroAccount(): CarbonAccount {
  return { air: 0, captured: 0, caco3: 0, organic: 0, imported: 0 };
}

function addAccounts(a: CarbonAccount, b: CarbonAccount): CarbonAccount {
  return {
    air: a.air + b.air,
    captured: a.captured + b.captured,
    caco3: a.caco3 + b.caco3,
    organic: a.organic + b.organic,
    imported: a.imported + b.imported,
  };
}

/**
 * Change of the buried reduced-S stock, µmol S per kg of the water the process acts on: + for burial with sulfate
 * reduction (FeS₂/FeS pathways; a negative extent there is the reverse reaction, which re-forms organic matter, not
 * re-exposure), − for re-oxidation of re-exposed FeS₂/FeS (one S per unit extent).
 */
export function buriedSulfur(processId: ProcessId, extent: number, params?: ParamValues): number {
  if (!BURIED_S_PROCESSES.includes(processId)) return 0;
  return -getProcess(processId).vector(params).sulfateExcess * extent;
}

/**
 * Refuse a re-oxidation of buried FeS₂/FeS larger than the reduced S buried earlier in this lab (`stock`, µmol S per
 * kg of INITIAL water; M = kg of current water per kg of initial water), and its literal reverse: that would make
 * FeS₂/FeS from sulfate while releasing O₂, adding TA and buried S without the organic matter that sulfate reduction
 * with burial oxidises (use that card to bury reduced S).
 */
function checkReoxidation(processId: ProcessId, extent: number, stock: number, M: number): void {
  if (processId !== REOXIDATION) return;
  if (extent < 0) {
    throw new Error(
      `${getProcess(processId).name} has no reverse step in this lab: reduced S is buried only by sulfate reduction with FeS₂ or FeS burial, ` +
        'which oxidises organic matter (Sulfate reduction card).',
    );
  }
  const needed = extent * M;
  if (needed > stock + 1e-9 * Math.max(1, Math.abs(stock))) {
    const largest = Math.max(0, stock) / M;
    throw new Error(
      `${getProcess(processId).name}: this lab has buried only ${fmt(largest)} µmol S per kg of the current water ` +
        `(FeS₂/FeS burial steps minus earlier re-oxidation). The largest possible extent is ${largest.toPrecision(6)} µmol/kg.`,
    );
  }
}

export function stepChemistry(state: WaterState, options: EngineOptions): StepChem | null {
  try {
    const c = fastChemistry(state, options);
    const out: StepChem = {
      pH: c.pH,
      pCO2: c.pCO2,
      fCO2: c.fCO2,
      CO2: c.CO2,
      omegaCalcite: c.saturationCalcite,
      omegaAragonite: c.saturationAragonite,
    };
    // the other scales read at most ≈0.01 below the total scale, so below 9 the total-scale pH cannot exceed 9.6
    if (options.pHScale === 'total') out.pHTotal = c.pH;
    else if (c.pH > 9) out.pHTotal = fastChemistry(state, { ...options, pHScale: 'total' }).pH;
    return out;
  } catch {
    return null;
  }
}

/** True when the water's total-scale pH is above the Mg-mineral precipitation threshold (PRECIPITATION_PH_TOTAL). */
export function abovePrecipitationPH(chem: StepChem | null): boolean {
  return chem?.pHTotal !== undefined && chem.pHTotal > PRECIPITATION_PH_TOTAL;
}

export function startStep(start: WaterState, ctx: LabContext): LabStep {
  const problems = stateProblems(start, ctx.options);
  if (problems.length > 0) throw new Error(`Invalid starting water: ${problems.join(' ')}`);
  return {
    index: 0,
    kind: 'start',
    label: 'Starting water',
    state: { ...start },
    massFactor: 1,
    change: zeroAccount(),
    cumulative: zeroAccount(),
    potentialUptake: potentialUptake(start, ctx.atmosphere, ctx.options),
    reducedS: { change: 0, cumulative: 0 },
    chem: stepChemistry(start, ctx.options),
  };
}

/** A one-step processes Ledger whose start is `prev` (the processes ledger functions only read its last step). */
function coreFrom(prev: LabStep, ctx: LabContext): Ledger {
  const s: LedgerStep = {
    kind: 'start',
    label: prev.label,
    state: prev.state,
    massFactor: prev.massFactor,
    change: zeroAccount(),
    cumulative: prev.cumulative,
    potentialUptake: prev.potentialUptake,
  };
  return { options: ctx.options, atmosphere: ctx.atmosphere, steps: [s] };
}

const lastOf = (l: Ledger): LedgerStep => l.steps[l.steps.length - 1];

function finish(
  prev: LabStep,
  index: number,
  action: LabAction,
  core: LedgerStep,
  change: CarbonAccount,
  buried: number,
  ctx: LabContext,
): LabStep {
  return {
    index,
    kind: action.kind,
    label: actionLabel(action),
    action,
    state: core.state,
    massFactor: core.massFactor,
    change,
    cumulative: core.cumulative,
    potentialUptake: core.potentialUptake,
    reducedS: { change: buried, cumulative: prev.reducedS.cumulative + buried },
    chem: stepChemistry(core.state, ctx.options),
  };
}

/**
 * The end-member water a mixing step uses with this lab context: the stored water, with its DIC re-equilibrated with
 * the lab atmosphere (at its own T, S and TA, with the constants in use) when it is marked as at air equilibrium.
 */
export function mixEndMember(action: Extract<LabAction, { kind: 'mix' }>, ctx: LabContext): WaterState {
  if (!action.endMemberAtEquilibrium) return action.endMember;
  return { ...action.endMember, dic: equilibriumDIC(action.endMember, ctx.atmosphere, ctx.options) };
}

/** Apply one action to the step before it. Throws a clear Error when the action cannot be applied. */
export function applyAction(prev: LabStep, action: LabAction, ctx: LabContext, index = prev.index + 1): LabStep {
  switch (action.kind) {
    case 'process': {
      checkReoxidation(action.processId, action.extent, prev.reducedS.cumulative, prev.massFactor);
      const core = lastOf(ledgerApplyProcess(coreFrom(prev, ctx), action.processId, action.extent, action.params));
      const buried = buriedSulfur(action.processId, action.extent, action.params) * prev.massFactor;
      return finish(prev, index, action, core, core.change, buried, ctx);
    }
    case 'composite': {
      if (action.parts.length === 0) throw new Error('A combined step needs at least one process.');
      let ledger = coreFrom(prev, ctx);
      let change = zeroAccount();
      let buried = 0;
      for (const part of action.parts) {
        if (part.extent === 0) continue;
        checkReoxidation(part.processId, part.extent, prev.reducedS.cumulative + buried, prev.massFactor);
        ledger = ledgerApplyProcess(ledger, part.processId, part.extent, part.params);
        change = addAccounts(change, lastOf(ledger).change);
        buried += buriedSulfur(part.processId, part.extent, part.params) * prev.massFactor;
      }
      return finish(prev, index, action, lastOf(ledger), change, buried, ctx);
    }
    case 'equilibrate': {
      const core = lastOf(ledgerEquilibrate(coreFrom(prev, ctx), action.fraction));
      return finish(prev, index, action, core, core.change, 0, ctx);
    }
    case 'mix': {
      const em = mixEndMember(action, ctx);
      const core = lastOf(ledgerMix(coreFrom(prev, ctx), em, action.fractionCurrent, actionLabel(action)));
      const added = core.massFactor - prev.massFactor; // kg of end-member per kg of initial water
      const importedDisequilibrium = potentialUptake(em, ctx.atmosphere, ctx.options) * added;
      const committedChange = core.potentialUptake * core.massFactor - prev.potentialUptake * prev.massFactor;
      return {
        ...finish(prev, index, action, core, core.change, 0, ctx),
        mix: { importedDisequilibrium, nonLinearity: committedChange - importedDisequilibrium },
      };
    }
    case 'scale': {
      const core = lastOf(ledgerScale(coreFrom(prev, ctx), action.factor));
      return finish(prev, index, action, core, core.change, 0, ctx);
    }
    case 'temperature': {
      const t = action.temperature;
      if (!(t >= TEMPERATURE_RANGE[0] && t <= TEMPERATURE_RANGE[1])) {
        throw new Error(`Temperature must be between ${TEMPERATURE_RANGE[0]} and ${TEMPERATURE_RANGE[1]} °C (got ${t}).`);
      }
      const state: WaterState = { ...prev.state, temperature: t };
      const core: LedgerStep = {
        kind: 'start',
        label: '',
        state,
        massFactor: prev.massFactor,
        change: zeroAccount(),
        cumulative: prev.cumulative,
        potentialUptake: potentialUptake(state, ctx.atmosphere, ctx.options),
      };
      return finish(prev, index, action, core, zeroAccount(), 0, ctx);
    }
  }
}

/** Replay every action from the starting water; stops at the first action that cannot be applied. */
export function runLab(start: WaterState, actions: LabAction[], ctx: LabContext): LabRun {
  const steps: LabStep[] = [startStep(start, ctx)];
  for (let i = 0; i < actions.length; i++) {
    try {
      steps.push(applyAction(steps[steps.length - 1], actions[i], ctx, i + 1));
    } catch (e) {
      return { steps, failed: { actionIndex: i, message: describeError(e) } };
    }
  }
  return { steps };
}

// ---------------------------------------------------------------------------------------------------------------
// Equilibrium diagnostics
// ---------------------------------------------------------------------------------------------------------------

export interface EquilibriumInfo {
  /** pCO₂ (engine convention) of water in equilibrium with the lab air at this water's T and S, µatm */
  pCO2Air: number;
  /** DIC in equilibrium with the air at this TA, µmol/kg */
  dicEq: number;
  /** dicEq − DIC, µmol/kg (+ = the water would take up CO₂) */
  potentialUptake: number;
  /** β = (∂DIC/∂TA) at constant pCO₂ at the AIR-EQUILIBRATED state (TA, dicEq) */
  betaEq: number;
  /** s = 1/β at the air-equilibrated state (slope dTA/dDIC of committed-neutral vectors) */
  sEq: number;
  /** ψ = 2β − 1 at the air-equilibrated state (CO₂ released per CaCO₃ after re-equilibration, linear) */
  psiEq: number;
  /** β at the current state (local pCO₂ isoline) */
  betaLocal: number;
  /** s = 1/β at the current state: slope of the local pCO₂-neutral line */
  sLocal: number;
  psiLocal: number;
}

export function equilibriumInfo(state: WaterState, ctx: LabContext): EquilibriumInfo {
  const air = airCO2(ctx.atmosphere, state, ctx.options);
  const dicEq = equilibriumDIC(state, ctx.atmosphere, ctx.options);
  const cond = engineConditions(state);
  const nut = engineNutrients(state, ctx.options);
  const betaEq = isocapnicSlope(state.alkalinity, dicEq, cond, nut, ctx.options);
  const betaLocal = isocapnicSlope(state.alkalinity, state.dic, cond, nut, ctx.options);
  return {
    pCO2Air: air.pCO2Equilibrium,
    dicEq,
    potentialUptake: dicEq - state.dic,
    betaEq,
    sEq: 1 / betaEq,
    psiEq: 2 * betaEq - 1,
    betaLocal,
    sLocal: 1 / betaLocal,
    psiLocal: 2 * betaLocal - 1,
  };
}

/** Committed exchange with the air, µmol per kg of INITIAL water (+ into water): realised + potential × M. */
export function committedAir(step: LabStep): number {
  return step.cumulative.air + step.potentialUptake * step.massFactor;
}

// ---------------------------------------------------------------------------------------------------------------
// Previews
// ---------------------------------------------------------------------------------------------------------------

export interface PreviewOk {
  ok: true;
  after: LabStep;
  /** concentration changes of the followed water (after − before, µmol/kg) */
  dTA: number;
  dDIC: number;
  dpH: number;
  dpCO2: number;
  dOmegaCalcite: number;
  dOmegaAragonite: number;
  /** exchange with the air DURING the step, µmol per kg of the current water (+ into water) */
  realized: number;
  /**
   * change of the committed exchange (exact engine re-solve), µmol per kg of the current water BEFORE the step (+ into
   * water); for mixing and evaporation/dilution this basis differs from the resulting water's
   */
  committedChange: number;
  /** the same change per kg of the water AFTER the step (equal to committedChange unless the step changes the mass) */
  committedChangePerKgAfter: number;
  /** mixing steps: committedChange split into imported disequilibrium and mixing non-linearity (same basis) */
  mixSplit?: MixSplit;
  /** linear committed consequence F_out = ΔDIC − β·ΔTA (+ = CO₂ to the air); chemical steps only */
  linearFOut?: number;
  betaEq?: number;
}

export interface PreviewFail {
  ok: false;
  error: string;
}

export type Preview = PreviewOk | PreviewFail;

export function previewAction(prev: LabStep, action: LabAction, ctx: LabContext, eq?: EquilibriumInfo | null): Preview {
  let after: LabStep;
  try {
    after = applyAction(prev, action, ctx);
  } catch (e) {
    return { ok: false, error: describeError(e) };
  }
  const M = prev.massFactor;
  const dTA = after.state.alkalinity - prev.state.alkalinity;
  const dDIC = after.state.dic - prev.state.dic;
  const c0 = prev.chem;
  const c1 = after.chem;
  const d = (pick: (c: StepChem) => number) => (c0 && c1 ? pick(c1) - pick(c0) : Number.NaN);
  const out: PreviewOk = {
    ok: true,
    after,
    dTA,
    dDIC,
    dpH: d((c) => c.pH),
    dpCO2: d((c) => c.pCO2),
    dOmegaCalcite: d((c) => c.omegaCalcite),
    dOmegaAragonite: d((c) => c.omegaAragonite),
    realized: after.change.air / M,
    committedChange: (committedAir(after) - committedAir(prev)) / M,
    committedChangePerKgAfter: (committedAir(after) - committedAir(prev)) / after.massFactor,
  };
  if (after.mix) {
    out.mixSplit = { importedDisequilibrium: after.mix.importedDisequilibrium / M, nonLinearity: after.mix.nonLinearity / M };
  }
  if ((action.kind === 'process' || action.kind === 'composite') && eq) {
    out.linearFOut = dDIC - eq.betaEq * dTA;
    out.betaEq = eq.betaEq;
  }
  return out;
}

/** What limits an extent: a consumed concentration, the reduced S buried earlier in this lab, or no reverse step. */
export type ExtentLimitedBy = ConcentrationField | 'buriedS' | 'noReverse';

/**
 * Largest forward/reverse extents of a single process at the current water (for messages and field hints); the
 * re-oxidation of buried FeS₂/FeS is also limited by the reduced S buried earlier in this lab and has no reverse.
 */
export function extentLimits(
  prev: LabStep,
  processId: ProcessId,
  params: ParamValues | undefined,
  ctx: LabContext,
): { forward: number; reverse: number; forwardLimitedBy?: ExtentLimitedBy; reverseLimitedBy?: ExtentLimitedBy } {
  const lim: { forward: number; reverse: number; forwardLimitedBy?: ExtentLimitedBy; reverseLimitedBy?: ExtentLimitedBy } = maxExtent(
    prev.state,
    processId,
    ctx.options,
    params,
  );
  if (processId === REOXIDATION) {
    const buried = Math.max(0, prev.reducedS.cumulative) / prev.massFactor;
    const forward = buried < lim.forward ? { forward: buried, forwardLimitedBy: 'buriedS' as const } : {};
    return { ...lim, ...forward, reverse: 0, reverseLimitedBy: 'noReverse' };
  }
  return lim;
}

// ---------------------------------------------------------------------------------------------------------------
// Totals and export
// ---------------------------------------------------------------------------------------------------------------

export interface LabTotals {
  /** realised exchange with the air to date, µmol per kg of initial water (+ into water) */
  realized: number;
  /** what the current water would exchange if equilibrated now, per kg of INITIAL water (+ into water) */
  potential: number;
  committed: number;
  massFactor: number;
  caco3: number;
  organic: number;
  captured: number;
  imported: number;
  reducedS: number;
  /** DIC·M − DIC₀ − (air − captured − CaCO₃ − organic + imported); 0 to round-off */
  closure: number;
}

export function labTotals(run: LabRun): LabTotals {
  const s = run.steps[run.steps.length - 1];
  const c = s.cumulative;
  const dic0 = run.steps[0].state.dic;
  return {
    realized: c.air,
    potential: s.potentialUptake * s.massFactor,
    committed: committedAir(s),
    massFactor: s.massFactor,
    caco3: c.caco3,
    organic: c.organic,
    captured: c.captured,
    imported: c.imported,
    reducedS: s.reducedS.cumulative,
    closure: s.state.dic * s.massFactor - dic0 - (c.air - c.captured - c.caco3 - c.organic + c.imported),
  };
}

export interface ExportMeta {
  constantSet: string;
  pHScale: string;
  atmosphere: string;
}

/** One row per step, every value at full precision; ASCII headers (R / Python friendly). */
export function ledgerCsvRows(run: LabRun, meta: ExportMeta): Cell[][] {
  const rows: Cell[][] = [
    [
      'step',
      'kind',
      'label',
      'extent_umol_kg',
      'fraction',
      'factor',
      'T_C',
      'S',
      'TA_umol_kg',
      'DIC_umol_kg',
      'NO3_umol_kg',
      'NH4_umol_kg',
      'PO4_umol_kg',
      'Si_umol_kg',
      'H2S_umol_kg',
      'O2_umol_kg',
      'Ca_excess_umol_kg',
      'SO4_excess_umol_kg',
      `pH_${meta.pHScale}`,
      'pCO2_uatm',
      'omega_calcite',
      'omega_aragonite',
      'mass_factor_kg_per_kg_initial',
      'air_this_step_umol_per_kg_initial_positive_into_water',
      'air_realised_cumulative_umol_per_kg_initial_positive_into_water',
      'potential_uptake_umol_per_kg_current_positive_into_water',
      'committed_umol_per_kg_initial_positive_into_water',
      'stored_CaCO3_C_cumulative_umol_per_kg_initial',
      'stored_organic_C_cumulative_umol_per_kg_initial',
      'captured_CO2_cumulative_umol_per_kg_initial',
      'imported_DIC_cumulative_umol_per_kg_initial',
      'reduced_S_buried_cumulative_umol_S_per_kg_initial',
      'mix_imported_disequilibrium_umol_per_kg_initial_positive_into_water',
      'mix_nonlinearity_umol_per_kg_initial_positive_into_water',
      'constant_set',
      'atmosphere',
    ],
  ];
  for (const s of run.steps) {
    const a = s.action;
    rows.push([
      s.index,
      s.kind,
      s.label,
      a?.kind === 'process' ? a.extent : a?.kind === 'composite' ? a.parts.reduce((t, p) => t + p.extent, 0) : null,
      a?.kind === 'equilibrate' ? a.fraction : a?.kind === 'mix' ? a.fractionCurrent : null,
      a?.kind === 'scale' ? a.factor : null,
      s.state.temperature,
      s.state.salinity,
      s.state.alkalinity,
      s.state.dic,
      s.state.nitrate,
      s.state.ammonium,
      s.state.phosphate,
      s.state.silicate,
      s.state.sulfide,
      s.state.oxygen,
      s.state.calciumExcess,
      s.state.sulfateExcess,
      s.chem?.pH ?? null,
      s.chem?.pCO2 ?? null,
      s.chem?.omegaCalcite ?? null,
      s.chem?.omegaAragonite ?? null,
      s.massFactor,
      s.change.air,
      s.cumulative.air,
      s.potentialUptake,
      committedAir(s),
      s.cumulative.caco3,
      s.cumulative.organic,
      s.cumulative.captured,
      s.cumulative.imported,
      s.reducedS.cumulative,
      s.mix?.importedDisequilibrium ?? null,
      s.mix?.nonLinearity ?? null,
      meta.constantSet,
      meta.atmosphere,
    ]);
  }
  return rows;
}

/** Plain-language direction of an exchange given in the app convention (+ into water). */
export function exchangeDirection(v: number, tolerance = 5e-4): 'into the water' | 'to the air' | 'none' {
  if (!Number.isFinite(v) || Math.abs(v) <= tolerance) return 'none';
  return v > 0 ? 'into the water' : 'to the air';
}
