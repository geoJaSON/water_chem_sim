/**
 * Validation targets: published or independently computed numbers the simulator must reproduce.
 * Definitions are shared by the Vitest suites and the in-app Validation tab (which runs them live).
 * IDs follow docs/SCIENCE_SYNTHESIS.md section E (E1–E26) where applicable.
 */
export interface TargetCheck {
  /** what is compared, e.g. "pH_T SR1 7/16" */
  quantity: string;
  expected: number;
  actual: number;
  /** tolerance in the units of the quantity ('abs') or as a fraction ('rel') */
  tolerance: number;
  mode: 'abs' | 'rel';
  pass: boolean;
  unit?: string;
  note?: string;
}

export interface ValidationTarget {
  id: string;
  title: string;
  /** citation of the published value (doc + page) or "independent computation" */
  source: string;
  /** R = reproduced published target, P = published target with unstated constants (loose), X = diagnostic/cross-check */
  status: 'R' | 'P' | 'X';
  /** inputs, constants and method in one or two sentences */
  description: string;
  /** which module the target exercises */
  module: 'engine' | 'processes' | 'box' | 'reef';
  run(): TargetCheck[];
}

/** Helper for target authors. */
export function check(
  quantity: string,
  expected: number,
  actual: number,
  tolerance: number,
  mode: 'abs' | 'rel' = 'abs',
  unit?: string,
  note?: string,
): TargetCheck {
  const err = mode === 'abs' ? Math.abs(actual - expected) : Math.abs(actual - expected) / Math.max(Math.abs(expected), 1e-300);
  return { quantity, expected, actual, tolerance, mode, pass: Number.isFinite(actual) && err <= tolerance, unit, note };
}
