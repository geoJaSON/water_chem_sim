/**
 * Display units of the Reef model tab. Conversions use the science core's constants (carbonUnits from
 * src/models/box via the reef index: M(C) 12.011, M(CO₂) 44.009 g mol⁻¹), never typed-in factors.
 *
 * Sign convention of every atmospheric number: + = CO₂ removed from the atmosphere (into the water), per year,
 * incremental (reef − control). Stocks use the same carbon units but are stored carbon, not removal.
 */
import { carbonUnits, M_CO2, MOL_C_PER_M2_PER_MG_C_PER_HA } from '../../../models/reef';
import { formatNumber } from '../../lib/format';
import type { BasisId, UnitId } from './state';

export interface UnitInfo {
  id: UnitId;
  /** areal rate unit */
  label: string;
  /** stock-rate label (carbon stored, expressed in the same unit) */
  stockLabel: string;
  short: string;
}

export const UNITS: Record<UnitId, UnitInfo> = {
  mol: { id: 'mol', label: 'mol C m⁻² yr⁻¹', stockLabel: 'mol C m⁻² yr⁻¹', short: 'mol C/m²/yr' },
  gC: { id: 'gC', label: 'g C m⁻² yr⁻¹', stockLabel: 'g C m⁻² yr⁻¹', short: 'g C/m²/yr' },
  tCO2: { id: 'tCO2', label: 't CO₂ ha⁻¹ yr⁻¹', stockLabel: 't CO₂-eq ha⁻¹ yr⁻¹ (C stored, as CO₂ mass)', short: 't CO₂/ha/yr' },
};

export const UNIT_ORDER: UnitId[] = ['mol', 'gC', 'tCO2'];

/** Convert mol C m⁻² yr⁻¹ to the display unit. */
export function inUnit(molPerM2: number, unit: UnitId): number {
  const c = carbonUnits(molPerM2);
  return unit === 'mol' ? c.molCPerM2 : unit === 'gC' ? c.gCPerM2 : c.tCO2PerHa;
}

/** All three areal units at once. */
export function allUnits(molPerM2: number): Record<UnitId, number> {
  const c = carbonUnits(molPerM2);
  return { mol: c.molCPerM2, gC: c.gCPerM2, tCO2: c.tCO2PerHa };
}

/** Per reef: mol C m⁻² yr⁻¹ of footprint × A_reef (m²) → kg CO₂ yr⁻¹. */
export function perReefKgCO2(molPerM2: number, areaM2: number): number {
  return (molPerM2 * areaM2 * M_CO2) / 1000;
}

/** Mg C ha⁻¹ → mol C m⁻² (Fodrie's units to the app's). */
export function mgCPerHaToMol(x: number): number {
  return x * MOL_C_PER_M2_PER_MG_C_PER_HA;
}

/**
 * Multiplier of per-footprint values for the chosen basis: 1 for the footprint, 1/f_live for the live-oyster
 * structure (the model's units.perStructureFactor; NaN where undefined, e.g. core-accounting mode or f_live = 0).
 */
export function basisFactor(basis: BasisId, perStructureFactor: number): number {
  return basis === 'footprint' ? 1 : perStructureFactor;
}

export function basisLabel(basis: BasisId): string {
  return basis === 'footprint' ? 'per m² of reef footprint' : 'per m² of live-oyster structure (÷ f_live)';
}

export type Side = 'removal' | 'release' | 'none';

/** Sign of an atmospheric number in the app convention (+ = removal). Values within `tol` of 0 count as none. */
export function sideOf(x: number, tol = 1e-12): Side {
  if (!Number.isFinite(x) || Math.abs(x) <= tol) return 'none';
  return x > 0 ? 'removal' : 'release';
}

export const SIDE_TEXT: Record<Side, string> = {
  removal: 'net removal from the atmosphere',
  release: 'net release to the atmosphere',
  none: 'no net exchange',
};

/** Display a value with 4 significant digits (full precision lives in the CSV exports). */
export function fmt(x: number, sig = 4): string {
  return formatNumber(x, { sig });
}

/** Signed display (+ for positive values) so the direction is visible in tables. */
export function fmtSigned(x: number, sig = 4): string {
  if (!Number.isFinite(x)) return formatNumber(x, { sig });
  const s = formatNumber(x, { sig });
  return x > 0 ? `+${s}` : s;
}

/** Percentage with one decimal. */
export function pct(x: number | null | undefined): string {
  if (x == null || !Number.isFinite(x)) return '—';
  return `${formatNumber(100 * x, { decimals: 1 })}%`;
}
