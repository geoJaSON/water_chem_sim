/**
 * Applying processes to a water state (closed system), air–sea equilibration, mixing, and the running ledger of the
 * process lab (Module 2).
 *
 * Applying a process is closed-system: state + extent × vector (extent in µmol per kg of the current water).
 * Equilibration is closed-system too: TA, T, S and nutrients fixed, DIC moved towards the DIC in equilibrium with the
 * air. The ledger books every step and keeps a carbon account per kg of the INITIAL water (so that mixing, which
 * changes the mass of water being followed, does not change totals already booked):
 *   DIC·M − DIC₀ = air − captured − caco3 − organic + imported
 * where M is the mass of current water per kg of initial water. "Committed" exchange with the air = realised +
 * potential uptake of the current water × M (synthesis B6, ledger rows L3–L4).
 *
 * Mixing conserves DIC deficit × mass exactly only when the end-members have the same TA, T and S (and nutrients),
 * e.g. DOCCS outflow diluted into its own ambient water (synthesis B6 rule 1). Mixing waters of different TA, T or S
 * creates or removes disequilibrium by itself because DIC_eq is non-linear in TA, T and S (50:50 of two
 * air-equilibrated waters at 20 °C, S 30/TA 2100 and S 0/TA 500, commits ≈ +36 µmol per kg of mixture of uptake);
 * that change is booked as committed exchange of the followed water. β at the final mixed state sets the realised ψ.
 */
import type { EngineOptions } from '../engine';
import { potentialUptake, type Atmosphere } from './airsea';
import { mixWaters, scaleWater } from './mixing';
import { getProcess, resolveParams, type ParamValues, type ProcessDef, type ProcessId } from './registry';
import { addDeltas, CONCENTRATION_FIELDS, stateProblems, totalCalciumSulfate, type ConcentrationField, type Deltas, type WaterState } from './state';

function def(process: ProcessId | ProcessDef): ProcessDef {
  return typeof process === 'string' ? getProcess(process) : process;
}

/** Concentration changes for `extent` µmol/kg of a process. */
export function processDeltas(process: ProcessId | ProcessDef, extent: number, params?: Partial<ParamValues>): Deltas {
  const v = def(process).vector(params);
  const out = { ...v };
  for (const k of CONCENTRATION_FIELDS) out[k] = v[k] * extent;
  return out;
}

/**
 * Apply `extent` µmol/kg of a process (negative extent = the reverse reaction). Throws a clear error if the result
 * would contain a negative concentration of a non-negative quantity (use maxExtent to find the limit).
 */
export function applyProcess(
  state: WaterState,
  process: ProcessId | ProcessDef,
  extent: number,
  options: EngineOptions,
  params?: Partial<ParamValues>,
): WaterState {
  if (!Number.isFinite(extent)) throw new Error(`Extent must be a finite number (got ${extent}).`);
  const d = def(process);
  const next = addDeltas(state, d.vector(params), extent);
  const problems = stateProblems(next, options);
  if (problems.length > 0) {
    const lim = maxExtent(state, d, options, params);
    const allowed = extent >= 0 ? lim.forward : -lim.reverse;
    throw new Error(
      `${d.name}: ${problems.join(' ')} The largest possible extent in this direction is ${allowed.toPrecision(6)} µmol/kg.`,
    );
  }
  return next;
}

/** Amount available of each consumable quantity (µmol/kg); Ca and SO₄ as totals. TA is not limiting. */
function available(state: WaterState, options: EngineOptions): Partial<Record<ConcentrationField, number>> {
  const tot = totalCalciumSulfate(state, options);
  return {
    dic: state.dic,
    nitrate: state.nitrate,
    ammonium: state.ammonium,
    phosphate: state.phosphate,
    silicate: state.silicate,
    sulfide: state.sulfide,
    oxygen: state.oxygen,
    calciumExcess: tot.calcium,
    sulfateExcess: tot.sulfate,
  };
}

/**
 * Largest extents (µmol/kg, both ≥ 0, possibly Infinity) of the forward and reverse reaction before a consumed
 * quantity is exhausted, and which quantity limits each.
 */
export function maxExtent(
  state: WaterState,
  process: ProcessId | ProcessDef,
  options: EngineOptions,
  params?: Partial<ParamValues>,
): { forward: number; reverse: number; forwardLimitedBy?: ConcentrationField; reverseLimitedBy?: ConcentrationField } {
  const v = def(process).vector(params);
  const avail = available(state, options);
  let forward = Infinity;
  let reverse = Infinity;
  let forwardLimitedBy: ConcentrationField | undefined;
  let reverseLimitedBy: ConcentrationField | undefined;
  for (const [k, a] of Object.entries(avail) as [ConcentrationField, number][]) {
    const c = v[k];
    const amount = Math.max(0, a);
    if (c < 0 && amount / -c < forward) {
      forward = amount / -c;
      forwardLimitedBy = k;
    }
    if (c > 0 && amount / c < reverse) {
      reverse = amount / c;
      reverseLimitedBy = k;
    }
  }
  return { forward, reverse, forwardLimitedBy, reverseLimitedBy };
}

/**
 * Closed-system air–sea equilibration: DIC → DIC + fraction·(DIC_eq − DIC) at constant TA, T, S and nutrients
 * (fraction 1 = full equilibrium with the air). Returns the new state and the CO₂ taken up (µmol/kg, + into water).
 */
export function equilibrate(
  state: WaterState,
  atmosphere: Atmosphere,
  options: EngineOptions,
  fraction = 1,
): { state: WaterState; uptake: number } {
  if (!(fraction >= 0 && fraction <= 1)) throw new Error(`Equilibration fraction must be in [0, 1] (got ${fraction}).`);
  const uptake = fraction * potentialUptake(state, atmosphere, options);
  return { state: { ...state, dic: state.dic + uptake }, uptake };
}

// ---------------------------------------------------------------------------------------------------------------
// Ledger
// ---------------------------------------------------------------------------------------------------------------

/** Carbon account, µmol per kg of the initial water. */
export interface CarbonAccount {
  /** CO₂ taken up from the air (+) or released to it (−) — realised exchange */
  air: number;
  /** CO₂ removed to a captured gas stream (e.g. electrochemical stripping) */
  captured: number;
  /** carbon moved into CaCO₃ (net precipitation) */
  caco3: number;
  /** carbon moved into organic matter (net production; includes urea and tissue respired by animals) */
  organic: number;
  /** DIC brought in by water mixed into the parcel */
  imported: number;
}

export type LedgerStepKind = 'start' | 'process' | 'equilibrate' | 'mix' | 'scale';

export interface LedgerStep {
  kind: LedgerStepKind;
  label: string;
  processId?: ProcessId;
  params?: ParamValues;
  /** process extent, µmol per kg of the water at that step */
  extent?: number;
  /** equilibration fraction, or mass fraction of the followed water in a mixture */
  fraction?: number;
  /** concentration factor of an evaporation/dilution step */
  factor?: number;
  /** water after the step */
  state: WaterState;
  /** kg of current water per kg of the initial water */
  massFactor: number;
  /** this step's carbon movements, µmol per kg of initial water */
  change: CarbonAccount;
  /** totals since the start, µmol per kg of initial water */
  cumulative: CarbonAccount;
  /** DIC_eq − DIC of the current water, µmol per kg of CURRENT water (+ = would take up CO₂) */
  potentialUptake: number;
}

export interface Ledger {
  options: EngineOptions;
  atmosphere: Atmosphere;
  steps: LedgerStep[];
}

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

function last(ledger: Ledger): LedgerStep {
  return ledger.steps[ledger.steps.length - 1];
}

function push(
  ledger: Ledger,
  step: Omit<LedgerStep, 'cumulative' | 'potentialUptake'>,
): Ledger {
  const prev = last(ledger);
  const full: LedgerStep = {
    ...step,
    cumulative: addAccounts(prev.cumulative, step.change),
    potentialUptake: potentialUptake(step.state, ledger.atmosphere, ledger.options),
  };
  return { ...ledger, steps: [...ledger.steps, full] };
}

export function createLedger(initial: WaterState, atmosphere: Atmosphere, options: EngineOptions): Ledger {
  const problems = stateProblems(initial, options);
  if (problems.length > 0) throw new Error(`Invalid initial water: ${problems.join(' ')}`);
  return {
    options,
    atmosphere,
    steps: [
      {
        kind: 'start',
        label: 'Initial water',
        state: { ...initial },
        massFactor: 1,
        change: zeroAccount(),
        cumulative: zeroAccount(),
        potentialUptake: potentialUptake(initial, atmosphere, options),
      },
    ],
  };
}

/** Apply a process to the current water and book its carbon movement. */
export function ledgerApplyProcess(
  ledger: Ledger,
  process: ProcessId,
  extent: number,
  params?: Partial<ParamValues>,
): Ledger {
  const d = getProcess(process);
  const prev = last(ledger);
  const state = applyProcess(prev.state, d, extent, ledger.options, params);
  const dDIC = d.vector(params).dic * extent * prev.massFactor; // µmol per kg initial
  const change = zeroAccount();
  switch (d.carbonPool) {
    case 'atmosphere':
      change.air = dDIC;
      break;
    case 'captured':
      change.captured = -dDIC;
      break;
    case 'caco3':
      change.caco3 = -dDIC;
      break;
    case 'organic':
      change.organic = -dDIC;
      break;
    case 'none':
      if (dDIC !== 0) throw new Error(`Process "${d.id}" changes DIC but has no carbon pool.`);
      break;
  }
  return push(ledger, {
    kind: 'process',
    label: `${d.name}: ${extent} µmol/kg`,
    processId: d.id,
    params: resolveParams(d, params),
    extent,
    state,
    massFactor: prev.massFactor,
    change,
  });
}

/** Closed-system (partial) equilibration with the ledger's atmosphere. */
export function ledgerEquilibrate(ledger: Ledger, fraction = 1): Ledger {
  const prev = last(ledger);
  const { state, uptake } = equilibrate(prev.state, ledger.atmosphere, ledger.options, fraction);
  return push(ledger, {
    kind: 'equilibrate',
    label: fraction === 1 ? 'Equilibrate with the air' : `Equilibrate ${Math.round(fraction * 1000) / 10}% with the air`,
    fraction,
    state,
    massFactor: prev.massFactor,
    change: { ...zeroAccount(), air: uptake * prev.massFactor },
  });
}

/**
 * Mix the current water with another water mass: `fractionCurrent` = mass fraction of the followed water in the
 * mixture. The other water's own history is not followed (its DIC is booked as imported carbon). The change in
 * committed exchange is the end-member's own disequilibrium × the mass added, plus the non-linearity of DIC_eq when
 * the waters differ in TA, T or S (zero when they share TA, T, S and nutrients).
 */
export function ledgerMix(ledger: Ledger, other: WaterState, fractionCurrent: number, label?: string): Ledger {
  if (!(fractionCurrent > 0 && fractionCurrent <= 1)) {
    throw new Error(`Fraction of the current water must be in (0, 1] (got ${fractionCurrent}).`);
  }
  const prev = last(ledger);
  const problems = stateProblems(other, ledger.options);
  if (problems.length > 0) throw new Error(`Invalid end-member: ${problems.join(' ')}`);
  const state = mixWaters(prev.state, other, fractionCurrent);
  const massFactor = prev.massFactor / fractionCurrent;
  const added = massFactor - prev.massFactor; // kg of other water per kg initial
  return push(ledger, {
    kind: 'mix',
    label: label ?? `Mix (${Math.round(fractionCurrent * 1000) / 10}% current water)`,
    fraction: fractionCurrent,
    state,
    massFactor,
    change: { ...zeroAccount(), imported: added * other.dic },
  });
}

/** Evaporation (factor > 1) or dilution with pure water (factor < 1). Carbon is unchanged. */
export function ledgerScale(ledger: Ledger, factor: number): Ledger {
  const prev = last(ledger);
  const state = scaleWater(prev.state, factor);
  return push(ledger, {
    kind: 'scale',
    label: factor >= 1 ? `Evaporation ×${factor}` : `Dilution with pure water ×${factor}`,
    factor,
    state,
    massFactor: prev.massFactor / factor,
    change: zeroAccount(),
  });
}

/** Remove the last step (the start step is kept). */
export function ledgerUndo(ledger: Ledger): Ledger {
  if (ledger.steps.length <= 1) return ledger;
  return { ...ledger, steps: ledger.steps.slice(0, -1) };
}

/** Recompute potentials for a different atmosphere (realised exchange already booked is not changed). */
export function ledgerWithAtmosphere(ledger: Ledger, atmosphere: Atmosphere): Ledger {
  return {
    ...ledger,
    atmosphere,
    steps: ledger.steps.map((s) => ({ ...s, potentialUptake: potentialUptake(s.state, atmosphere, ledger.options) })),
  };
}

export interface LedgerSummary {
  state: WaterState;
  massFactor: number;
  /** realised CO₂ exchange with the air, µmol per kg of initial water (+ = uptake) */
  realizedAir: number;
  /** potential uptake if the current water equilibrated now, µmol per kg of initial water */
  potentialAir: number;
  /** realised + potential, µmol per kg of initial water */
  committedAir: number;
  cumulative: CarbonAccount;
  /** DIC·M − DIC₀ − (air − captured − caco3 − organic + imported): should be 0 to round-off */
  carbonClosure: number;
}

export function ledgerSummary(ledger: Ledger): LedgerSummary {
  const s = last(ledger);
  const c = s.cumulative;
  const dic0 = ledger.steps[0].state.dic;
  const closure = s.state.dic * s.massFactor - dic0 - (c.air - c.captured - c.caco3 - c.organic + c.imported);
  const potentialAir = s.potentialUptake * s.massFactor;
  return {
    state: s.state,
    massFactor: s.massFactor,
    realizedAir: c.air,
    potentialAir,
    committedAir: c.air + potentialAir,
    cumulative: c,
    carbonClosure: closure,
  };
}
