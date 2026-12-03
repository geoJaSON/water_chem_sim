/**
 * First-order (Gaussian) uncertainty propagation, following Orr, Epitalon, Dickson & Gattuso (2018),
 * Mar. Chem. 207:84–107, as implemented in PyCO2SYS 1.8.3.4 (Humphreys et al. 2022):
 *
 *   u(y) = sqrt( Σ_i (∂y/∂x_i · u(x_i))² )      (independent sources, quadrature sum)
 *
 * Sources: par1, par2 (absolute, in their own units), pK0, pK1, pK2, pKB, pKW, pKspCalcite, pKspAragonite
 * (absolute uncertainty of −log10 K; the K value itself is perturbed, other constants held fixed, exactly as
 * PyCO2SYS overrides one constant at a time), total borate (fractional: the component is |∂y/∂TB|·u_rel·TB),
 * and optionally temperature and salinity (all constants and salinity-derived totals re-evaluated).
 *
 * Partial derivatives are central finite differences with small steps (relative truncation error ≲ 1e-9).
 * PyCO2SYS uses forward differences with a step of 1e-4 (pK, par1, par2) or 1e-3 µmol/kg (TB), whose truncation
 * error reaches ~1e-3 relative (e.g. ∂HCO3/∂pK0 at high pCO2); the optional 'pyco2sys-forward' scheme reproduces
 * those values for validation.
 *
 * With output conditions, the pK perturbations are applied at input and output conditions together (fully
 * correlated formulation error; PyCO2SYS "pk_…_both"), and outputs are reported again with the suffix "_out".
 *
 * The seacarb automatic options ('seacarb_auto' K1K2 and KF) are resolved once at the nominal input (and output)
 * conditions, and the temperature and salinity perturbations re-evaluate that formulation: the derivative is that of
 * the constants actually in use, not a jump to another formulation when T or S sits on a switch boundary.
 */
import { computeKSet, resolveSeacarbOptions, type KSet } from './constants';
import { solveCore, solveCoreTADIC, type CoreSolution, type NutrientTotals } from './solve';
import { kSetFor, nutrientTotals, validateConditions, validateNutrients, validateOptions } from './state';
import type { Conditions, EngineOptions, SystemInput, UncertaintyResult, UncertaintySpec } from './types';

/** Output quantities reported by propagateUncertainty (CarbonateState field names). */
export const UNCERTAINTY_OUTPUTS = [
  'pH',
  'pCO2',
  'fCO2',
  'xCO2',
  'dic',
  'alkalinity',
  'HCO3',
  'CO3',
  'CO2',
  'saturationAragonite',
  'saturationCalcite',
] as const;

type SourceKey = keyof UncertaintySpec;

/** Every key of UncertaintySpec (a misspelt key would otherwise silently drop that source). */
const SOURCE_KEYS: readonly SourceKey[] = [
  'par1',
  'par2',
  'pK0',
  'pK1',
  'pK2',
  'pKB',
  'pKW',
  'pKspCalcite',
  'pKspAragonite',
  'totalBorateRel',
  'temperature',
  'salinity',
];

function outputsOf(core: CoreSolution, K: KSet): number[] {
  const pCO2 = core.pCO2 * 1e6;
  return [
    core.pH,
    pCO2,
    core.fCO2 * 1e6,
    pCO2 / K.vpFac,
    core.DIC * 1e6,
    core.TA * 1e6,
    core.HCO3 * 1e6,
    core.CO3 * 1e6,
    core.CO2 * 1e6,
    (core.CO3 * K.TCa) / K.KspAr,
    (core.CO3 * K.TCa) / K.KspCa,
  ];
}

interface Case {
  par1: number;
  par2: number;
  Kin: KSet;
  Kout: KSet | undefined;
}

/** pK perturbation: K → K·10^(−dpK); applied to one named constant. */
type KField = 'K0' | 'K1' | 'K2' | 'KB' | 'KW' | 'KspCa' | 'KspAr';
const PK_FIELDS: Partial<Record<SourceKey, KField>> = {
  pK0: 'K0',
  pK1: 'K1',
  pK2: 'K2',
  pKB: 'KB',
  pKW: 'KW',
  pKspCalcite: 'KspCa',
  pKspAragonite: 'KspAr',
};

function withK(K: KSet, field: KField, dpK: number): KSet {
  return { ...K, [field]: K[field] * Math.pow(10, -dpK) };
}

/**
 * How partial derivatives are estimated:
 *  - 'central' (default): central differences with small steps (≈ exact derivatives);
 *  - 'pyco2sys-forward': forward differences with the fixed steps of PyCO2SYS 1.8.3.4 `uncertainty.forward_nd`
 *    (1e-4 for par1, par2 and every pK; 1e-3 µmol/kg for total borate; 1e-3 for T and S). Only useful to reproduce
 *    PyCO2SYS output digit for digit; its truncation error is up to ~1e-3 relative.
 */
export type DerivativeScheme = 'central' | 'pyco2sys-forward';

/** Propagate uncertainties; see module comment. */
export function propagate(
  input: SystemInput,
  options: EngineOptions,
  spec: UncertaintySpec,
  scheme: DerivativeScheme = 'central',
): UncertaintyResult {
  if (scheme !== 'central' && scheme !== 'pyco2sys-forward') {
    throw new Error(`Unknown derivative scheme "${String(scheme)}".`);
  }
  if (!input || !input.par1 || !input.par2) throw new Error('propagateUncertainty() needs par1 and par2.');
  if (spec != null && typeof spec !== 'object') throw new Error('propagateUncertainty(): spec must be an object.');
  for (const [key, v] of Object.entries(spec ?? {})) {
    if (!(SOURCE_KEYS as readonly string[]).includes(key)) {
      throw new Error(`Unknown uncertainty source "${key}" (valid keys: ${SOURCE_KEYS.join(', ')}).`);
    }
    if (v !== undefined && !(Number.isFinite(v) && v >= 0)) {
      throw new Error(`Uncertainty "${key}" must be a finite number ≥ 0 (got ${String(v)}).`);
    }
  }
  validateOptions(options);
  const cIn = validateConditions(input, 'input');
  const nut = validateNutrients(input);
  const cOut: Required<Conditions> | undefined = input.output ? validateConditions(input.output, 'output') : undefined;
  if (cOut && cOut.salinity !== cIn.salinity) {
    throw new Error('Output salinity must equal input salinity (TA, DIC and totals are conserved between conditions).');
  }
  const Kin = kSetFor(cIn, options, nut);
  const Kout = cOut ? kSetFor(cOut, options, nut) : undefined;
  // Formulations in use at the nominal conditions (seacarb automatic choices fixed for the perturbations)
  const optIn = resolveSeacarbOptions(options, cIn.temperature, Kin.salinity);
  const optOut = cOut && Kout ? resolveSeacarbOptions(options, cOut.temperature, Kout.salinity) : undefined;
  const n = nutrientTotals(nut, Kin.freshwater);
  const t1 = input.par1.type;
  const t2 = input.par2.type;

  const run = (c: Case, nt: NutrientTotals = n): number[] => {
    const core = solveCore(t1, c.par1, t2, c.par2, c.Kin, nt);
    const out = outputsOf(core, c.Kin);
    if (c.Kout) {
      const coreOut = solveCoreTADIC(core.TA, core.DIC, c.Kout, nt);
      out.push(...outputsOf(coreOut, c.Kout));
    }
    return out;
  };

  const base: Case = { par1: input.par1.value, par2: input.par2.value, Kin, Kout };
  const y0 = run(base);
  const names: string[] = [...UNCERTAINTY_OUTPUTS];
  if (Kout) for (const k of UNCERTAINTY_OUTPUTS) names.push(`${k}_out`);

  /**
   * Central difference d y / d x with step `step`, given a function building the perturbed case at x ± step.
   * Falls back to a one-sided difference if one side is not solvable (e.g. at the edge of physical inputs).
   * With the 'pyco2sys-forward' scheme: forward difference with step `forwardStep`.
   */
  const derivative = (perturb: (dx: number) => number[], step: number, forwardStep: number): number[] => {
    if (scheme === 'pyco2sys-forward') {
      const fwd = perturb(forwardStep);
      return fwd.map((v, i) => (v - y0[i]) / forwardStep);
    }
    let plus: number[] | undefined;
    let minus: number[] | undefined;
    let err: unknown;
    try {
      plus = perturb(step);
    } catch (e) {
      err = e;
    }
    try {
      minus = perturb(-step);
    } catch (e) {
      err = e;
    }
    if (plus && minus) return plus.map((v, i) => (v - minus![i]) / (2 * step));
    if (plus) return plus.map((v, i) => (v - y0[i]) / step);
    if (minus) return minus.map((v, i) => (y0[i] - v) / step);
    throw err instanceof Error ? err : new Error('Uncertainty propagation failed: perturbed system not solvable.');
  };

  const components: Partial<Record<SourceKey, number[]>> = {};

  const parStep = (type: string, v: number): number =>
    type === 'pH' ? 1e-6 : 1e-6 * Math.max(Math.abs(v), 1);

  for (const which of ['par1', 'par2'] as const) {
    const u = spec[which];
    if (u === undefined) continue;
    const v = which === 'par1' ? base.par1 : base.par2;
    const type = which === 'par1' ? t1 : t2;
    const step = parStep(type, v);
    const d = derivative(
      (dx) => run({ ...base, par1: which === 'par1' ? v + dx : base.par1, par2: which === 'par2' ? v + dx : base.par2 }),
      step,
      1e-4,
    );
    components[which] = d.map((x) => Math.abs(x) * u);
  }

  for (const key of Object.keys(PK_FIELDS) as SourceKey[]) {
    const u = spec[key];
    if (u === undefined) continue;
    const field = PK_FIELDS[key]!;
    const step = 1e-6;
    const d = derivative(
      (dpK) => run({ ...base, Kin: withK(Kin, field, dpK), Kout: Kout ? withK(Kout, field, dpK) : undefined }),
      step,
      1e-4,
    );
    components[key] = d.map((x) => Math.abs(x) * u);
  }

  if (spec.totalBorateRel !== undefined) {
    const rel = spec.totalBorateRel;
    const TB = Kin.TB;
    if (TB === 0) {
      components.totalBorateRel = y0.map(() => 0);
    } else {
      const step = 1e-6; // relative
      const d = derivative(
        (dr) =>
          run({
            ...base,
            Kin: { ...Kin, TB: TB * (1 + dr) },
            Kout: Kout ? { ...Kout, TB: Kout.TB * (1 + dr) } : undefined,
          }),
        step,
        1e-9 / TB, // PyCO2SYS: +1e-3 µmol/kg, expressed as a relative change
      );
      // d is ∂y/∂(relative change of TB) = TB·∂y/∂TB, so the component is |d|·u_rel
      components.totalBorateRel = d.map((x) => Math.abs(x) * rel);
    }
  }

  const overrides = {
    borate: nut.totalBorate === undefined ? undefined : nut.totalBorate * 1e-6,
    fluoride: nut.totalFluoride === undefined ? undefined : nut.totalFluoride * 1e-6,
    sulfate: nut.totalSulfate === undefined ? undefined : nut.totalSulfate * 1e-6,
    calcium: nut.totalCalcium === undefined ? undefined : nut.totalCalcium * 1e-6,
  };

  if (spec.temperature !== undefined) {
    const u = spec.temperature;
    const step = 1e-4;
    const d = derivative(
      (dT) =>
        run({
          ...base,
          Kin: computeKSet(cIn.temperature + dT, cIn.salinity, cIn.pressure, optIn, overrides),
        }),
      step,
      1e-3,
    );
    components.temperature = d.map((x) => Math.abs(x) * u);
  }

  if (spec.salinity !== undefined) {
    const u = spec.salinity;
    if (Kin.freshwater) {
      components.salinity = y0.map(() => 0);
    } else {
      const step = 1e-4;
      const perturb = (dS: number): number[] => {
        const S = cIn.salinity + dS;
        if (S < 0) throw new Error('negative salinity');
        return run({
          ...base,
          Kin: computeKSet(cIn.temperature, S, cIn.pressure, optIn, overrides),
          Kout: cOut && optOut ? computeKSet(cOut.temperature, S, cOut.pressure, optOut, overrides) : undefined,
        });
      };
      const d = derivative(perturb, step, 1e-3);
      components.salinity = d.map((x) => Math.abs(x) * u);
    }
  }

  const result: UncertaintyResult = {};
  names.forEach((name, i) => {
    const comps: Record<string, number> = {};
    let sumSq = 0;
    for (const [key, values] of Object.entries(components)) {
      const c = values![i];
      comps[key] = c;
      sumSq += c * c;
    }
    result[name] = { value: y0[i], total: Math.sqrt(sumSq), components: comps };
  });
  return result;
}
