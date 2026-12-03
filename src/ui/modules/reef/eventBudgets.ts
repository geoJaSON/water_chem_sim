import type { TomasettiSample } from '../../../data/tomasetti2023';
import { twoVectorDecomposition } from '../../../models/reef/anomaly';
import { getProcess, oxygenSaturation } from '../../../processes';
import { formatNumber } from '../../lib/format';

export type BudgetWater = Pick<TomasettiSample, 'alkalinity' | 'dic' | 'salinity' | 'temperature'>;
export type MixingEndmember = Pick<BudgetWater, 'alkalinity' | 'dic' | 'salinity'> & { oxygen?: number | null };
export interface EventBudgetInputs {
  /** Observed apparent oxygen utilization, reef minus control, µmol O₂/kg. */
  observedAOU: number | null;
  /** Aerobic respiratory quotient, mol C released per mol O₂ consumed. */
  rq: number | null;
  nitrogen: 'nitrate' | 'ammonium';
  endmember: MixingEndmember | null;
  /** Control dissolved O₂ in µmol/kg, on the same concentration basis as endmember.oxygen. */
  controlOxygen?: number | null;
  /** A separately estimated shell formation rate in µmol CaCO₃/kg/h (half the TA drawdown rate). */
  calcificationRate: number | null;
  /** Independently measured or assumed available N (selected nutrient) and phosphate per kg over the exposure. */
  nitrogenSupply?: number | null;
  phosphateSupply?: number | null;
}

interface Tracers {
  dTA: number;
  dDIC: number;
  dAOU: number | null;
}

export interface EventBudgetRow {
  id: 'respiration' | 'production' | 'mixing';
  status: 'fit' | 'closest' | 'incompatible' | 'missing' | 'prediction';
  reason: string | null;
  predicted: Tracers | null;
  /** Observed minus predicted, in µmol/kg. */
  residual: Tracers | null;
  /** Forward extents only, µmol CaCO₃/kg and µmol C/kg respectively. */
  calcification: number | null;
  organic: number | null;
  /** Mass fraction of the independent endmember in the mixed parcel. */
  fraction: number | null;
  /** N and P consumed by primary production, in µmol/kg of the parcel. */
  nitrogenDemand: number | null;
  phosphateDemand: number | null;
  nitrogenShortfall: number | null;
  phosphateShortfall: number | null;
  contactHours: number | null;
}

type Pair = { reef: BudgetWater; control: BudgetWater };

function emptyRow(id: EventBudgetRow['id'], status: 'missing' | 'incompatible', reason: string): EventBudgetRow {
  return {
    id, status, reason, predicted: null, residual: null, calcification: null, organic: null,
    fraction: null, nitrogenDemand: null, phosphateDemand: null, nitrogenShortfall: null, phosphateShortfall: null, contactHours: null,
  };
}

function residual(observed: Tracers, predicted: Tracers): Tracers {
  return {
    dTA: observed.dTA - predicted.dTA,
    dDIC: observed.dDIC - predicted.dDIC,
    dAOU: observed.dAOU !== null && predicted.dAOU !== null ? observed.dAOU - predicted.dAOU : null,
  };
}

function nonnegative(value: number | null | undefined): value is number {
  return value != null && Number.isFinite(value) && value >= 0;
}

function mixingBudget(pair: Pair, observed: Tracers, inputs: EventBudgetInputs, satDifference: number): EventBudgetRow {
  const { endmember, controlOxygen } = inputs;
  if (!endmember || ![endmember.salinity, endmember.alkalinity, endmember.dic].every(Number.isFinite)) {
    return emptyRow('mixing', 'missing', 'Enter the salinity, TA and DIC of an independent water source.');
  }
  if (endmember.salinity < 0 || endmember.dic < 0) {
    return emptyRow('mixing', 'incompatible', 'Endmember salinity and DIC must be nonnegative.');
  }
  const { reef, control } = pair;
  if (endmember.salinity === control.salinity) {
    return reef.salinity === control.salinity
      ? emptyRow('mixing', 'missing', 'Both sources and the reef have the same salinity, so the mixing fraction is unidentifiable.')
      : emptyRow('mixing', 'incompatible', 'Both sources have the same salinity and cannot produce the observed reef salinity.');
  }
  const fraction = (reef.salinity - control.salinity) / (endmember.salinity - control.salinity);
  if (fraction < 0 || fraction > 1) {
    return emptyRow('mixing', 'incompatible', 'Reef salinity lies outside the range of the control and endmember.');
  }
  // Mix dissolved O₂ by mass, then evaluate AOU at each bottle's own saturation concentration.
  // AOU itself is not conservative. O₂ sources/sinks during transit, including gas exchange, are excluded.
  const oxygenChange = nonnegative(endmember.oxygen) && nonnegative(controlOxygen)
    ? fraction * (endmember.oxygen - controlOxygen)
    : null;
  const predicted: Tracers = {
    dTA: fraction * (endmember.alkalinity - control.alkalinity),
    dDIC: fraction * (endmember.dic - control.dic),
    dAOU: oxygenChange === null ? null : satDifference - oxygenChange,
  };
  return {
    id: 'mixing', status: 'prediction', reason: null, predicted, residual: residual(observed, predicted),
    calcification: null, organic: null, fraction, nitrogenDemand: null, phosphateDemand: null,
    nitrogenShortfall: null, phosphateShortfall: null, contactHours: null,
  };
}

function shortfall(demand: number | null, supply: number | null | undefined): number | null {
  return demand !== null && nonnegative(supply) ? Math.max(0, demand - supply) : null;
}

/**
 * Compare forward-direction explanations for one reef − control bottle contrast. Reaction extents use only observed
 * TA and DIC. Oxygen is held out as a check, assuming equal initial water, no gas exchange and 1 atm. At the two
 * bottle temperatures/salinities, ΔAOU = ΔO₂sat − ΔO₂. Neither the reaction fit nor a mixing residual establishes cause.
 */
export function compareEventBudgets(pair: Pair, inputs: EventBudgetInputs): EventBudgetRow[] {
  const { reef, control } = pair;
  const observed: Tracers = {
    dTA: reef.alkalinity - control.alkalinity,
    dDIC: reef.dic - control.dic,
    dAOU: Number.isFinite(inputs.observedAOU) ? inputs.observedAOU : null,
  };
  const satDifference = oxygenSaturation(reef.temperature, reef.salinity) - oxygenSaturation(control.temperature, control.salinity);
  const { caco3Eq, dicOrg } = twoVectorDecomposition(observed.dTA, observed.dDIC);
  const production = getProcess(inputs.nitrogen === 'nitrate' ? 'photosynthesis_nitrate' : 'photosynthesis_ammonium').vector();

  // With shell vector (−2, −1), ΔDIC − ΔTA/2 removes the shell contribution from either hypothesis.
  const produced = dicOrg / (production.dic - production.alkalinity / 2);
  const rq = inputs.rq !== null && Number.isFinite(inputs.rq) && inputs.rq > 0 ? inputs.rq : null;

  function reaction(id: 'respiration' | 'production', shell: number, carbon: number): EventBudgetRow {
    const isProduction = id === 'production';
    const taPerCarbon = isProduction ? production.alkalinity : 0;
    const dicPerCarbon = isProduction ? production.dic : 1;
    let status: 'fit' | 'closest' = 'fit';
    let reason: string | null = null;
    // Two measured decimal values can leave a round-off remainder on the boundary of a pure reaction.
    if (Math.abs(shell) < 1e-10) shell = 0;
    if (Math.abs(carbon) < 1e-10) carbon = 0;
    if (shell < 0 || carbon < 0) {
      const invalid = [];
      if (shell < 0) invalid.push(`shell formation of ${formatNumber(shell, { sig: 4 })} µmol CaCO₃/kg`);
      if (carbon < 0) invalid.push(`${id} of ${formatNumber(carbon, { sig: 4 })} µmol C/kg`);
      reason = `Matching TA and DIC exactly would require ${invalid.join(' and ')}.`;
      status = 'closest';
      // The unconstrained solution is outside the cone of nonnegative amounts. The closest point is the
      // orthogonal projection onto one of its two boundary rays (or the origin), using equal TA and DIC weights.
      const shellOnly = Math.max(0, (-2 * observed.dTA - observed.dDIC) / 5);
      const organicOnly = Math.max(0, (taPerCarbon * observed.dTA + dicPerCarbon * observed.dDIC) /
        (taPerCarbon ** 2 + dicPerCarbon ** 2));
      const shellError = Math.hypot(observed.dTA + 2 * shellOnly, observed.dDIC + shellOnly);
      const organicError = Math.hypot(observed.dTA - taPerCarbon * organicOnly, observed.dDIC - dicPerCarbon * organicOnly);
      shell = shellError <= organicError ? shellOnly : 0;
      carbon = shellError <= organicError ? 0 : organicOnly;
    }
    const oxygenUsed = isProduction ? -production.oxygen * carbon : carbon === 0 ? 0 : rq !== null ? carbon / rq : null;
    const predicted: Tracers = {
      dTA: -2 * shell + taPerCarbon * carbon,
      dDIC: -shell + dicPerCarbon * carbon,
      dAOU: oxygenUsed === null ? null : satDifference + oxygenUsed,
    };
    if (oxygenUsed === null) reason = [reason, 'Enter a positive respiratory quotient to calculate oxygen use.'].filter(Boolean).join(' ');
    const nitrogenDemand = isProduction ? -(production.nitrate + production.ammonium) * carbon : null;
    const phosphateDemand = isProduction ? -production.phosphate * carbon : null;
    const rate = inputs.calcificationRate;
    return {
      id, status, reason,
      predicted, residual: residual(observed, predicted), calcification: shell, organic: carbon, fraction: null,
      nitrogenDemand, phosphateDemand,
      nitrogenShortfall: shortfall(nitrogenDemand, inputs.nitrogenSupply),
      phosphateShortfall: shortfall(phosphateDemand, inputs.phosphateSupply),
      contactHours: shell === 0 ? 0 : rate !== null && Number.isFinite(rate) && rate > 0 ? shell / rate : null,
    };
  }

  return [
    reaction('respiration', caco3Eq, dicOrg),
    reaction('production', caco3Eq + production.alkalinity * produced / 2, produced),
    mixingBudget(pair, observed, inputs, satDifference),
  ];
}
