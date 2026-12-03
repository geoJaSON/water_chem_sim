/**
 * Linear air–sea bookkeeping used by the Science tab (pure, no DOM, no engine): where the committed exchange of a
 * pulse of CO₂ excess (or deficit) goes in a well-mixed, flushed box, the flux-equation unit check (synthesis E22) and
 * the transit-time kernel of the team critique (synthesis B2, E16).
 *
 * Pulse in a flushed box (synthesis B5; linear, well mixed). Let x(t) be the anomaly still in the box as a fraction
 * of the exchange committed at t = 0. Gas exchange removes it at rate x/τ_eq and flushing at x/τ_res:
 *   x(t) = exp(−t/τ_eff),  1/τ_eff = 1/τ_eq + 1/τ_res
 *   realised in the box by t:   (τ_eff/τ_eq)·(1 − x)          → τ_res/(τ_res + τ_eq) as t → ∞
 *   exported unequilibrated:    (τ_eff/τ_res)·(1 − x)         → τ_eq/(τ_res + τ_eq)
 * Each exported increment then relaxes in a receiving water with time constant τ_r (never subducted here):
 *   realised downstream by t = ∫₀ᵗ (1/τ_res)·e^(−s/τ_eff)·(1 − e^(−(t−s)/τ_r)) ds
 *                            = exported(t) − (1/τ_res)·(e^(−t/τ_r) − e^(−t/τ_eff))/(1/τ_eff − 1/τ_r).
 * realised + exported + still-in-box = 1 at every t (exactly, by construction).
 */

/** Days per year (Julian year), the convention of the box model (src/models/box.ts). */
export const DAYS_PER_YEAR = 365.25;

/** Molar mass of CaCO₃, g mol⁻¹, from IUPAC conventional atomic weights Ca 40.078, C 12.011, O 15.999. */
export const MOLAR_MASS_CACO3 = 40.078 + 12.011 + 3 * 15.999;
/** Molar masses of C and CO₂, g mol⁻¹ (same atomic weights as src/models/box.ts). */
export const MOLAR_MASS_C = 12.011;
export const MOLAR_MASS_CO2 = 12.011 + 2 * 15.999;

/** Fraction of the committed exchange realised inside a flushed box: τ_res/(τ_res + τ_eq) (synthesis B5). */
export function realisedFraction(tauRes: number, tauEq: number): number {
  if (!(tauRes >= 0) || !(tauEq >= 0)) return Number.NaN;
  if (tauRes === Infinity) return tauEq === Infinity ? Number.NaN : 1;
  if (tauEq === Infinity) return 0;
  const s = tauRes + tauEq;
  return s > 0 ? tauRes / s : Number.NaN;
}

/** Cumulative release from a closed column after a pulse: 1 − exp(−t/τ_eq) (fraction of the committed exchange). */
export function closedColumnFraction(t: number, tauEq: number): number {
  if (!(t >= 0) || !(tauEq > 0)) return Number.NaN;
  if (tauEq === Infinity) return 0;
  return -Math.expm1(-t / tauEq);
}

export interface PulsePartition {
  /** realised by gas exchange inside the box by time t */
  local: number;
  /** carried out of the box unequilibrated by time t */
  exported: number;
  /** still in the box, not yet exchanged */
  inBox: number;
  /** part of `exported` realised in the receiving water by time t */
  downstream: number;
  /** part of `exported` not yet realised by time t (deferred) */
  exportedUnrealised: number;
}

/**
 * Partition (fractions of the exchange committed at t = 0) of a pulse in a flushed box at time t (days).
 * τ_eq, τ_res and τ_recv in days; Infinity is allowed for each (no gas exchange, closed box, never realised).
 */
export function pulsePartition(t: number, tauEq: number, tauRes: number, tauRecv: number): PulsePartition {
  const nan: PulsePartition = {
    local: Number.NaN,
    exported: Number.NaN,
    inBox: Number.NaN,
    downstream: Number.NaN,
    exportedUnrealised: Number.NaN,
  };
  if (!(t >= 0) || !(tauEq > 0) || !(tauRes > 0) || !(tauRecv > 0)) return nan;
  const rEq = tauEq === Infinity ? 0 : 1 / tauEq;
  const rRes = tauRes === Infinity ? 0 : 1 / tauRes;
  const rEff = rEq + rRes;
  if (rEff === 0) return { local: 0, exported: 0, inBox: 1, downstream: 0, exportedUnrealised: 0 };
  const inBox = Math.exp(-t * rEff);
  const done = -Math.expm1(-t * rEff); // 1 − inBox without cancellation
  const local = (rEq / rEff) * done;
  const exported = (rRes / rEff) * done;
  let downstream = 0;
  if (rRes > 0 && tauRecv !== Infinity) {
    const rR = 1 / tauRecv;
    const a = rEff - rR;
    // ∫₀ᵗ e^(−s·rEff)·e^(−(t−s)·rR) ds = (e^(−t·rR) − e^(−t·rEff))/a, or t·e^(−t·rR) when a → 0
    const conv = Math.abs(a * t) < 1e-8 ? t * Math.exp(-t * rR) * (1 - (a * t) / 2) : (Math.exp(-t * rR) - Math.exp(-t * rEff)) / a;
    downstream = exported - rRes * conv;
    if (downstream < 0) downstream = 0; // round-off at t ≈ 0
  }
  return { local, exported, inBox, downstream, exportedUnrealised: exported - downstream };
}

export interface FluxFormsE22 {
  /** SI form k·K₀·ρ·ΔpCO₂, mmol m⁻² d⁻¹ */
  si: number;
  /** conventional 0.24·k·K₀·ΔpCO₂ (ρ = 1000 kg m⁻³ implied), mmol m⁻² d⁻¹ */
  conventional: number;
  /** He et al. (2024) Eq. 1 taken literally, 0.24·ρ·k·α·ΔpCO₂ (units error), "mmol m⁻² d⁻¹" */
  literalHe2024: number;
}

/**
 * Flux-equation unit check (synthesis B1, E22): k in cm h⁻¹, K₀ in mol kg⁻¹ atm⁻¹, ΔpCO₂ in µatm, ρ in kg m⁻³.
 * 1 cm h⁻¹ = 0.24 m d⁻¹; mol m⁻² d⁻¹ → mmol m⁻² d⁻¹ ×1000; µatm → atm ×1e-6.
 */
export function fluxFormsE22(kCmPerHour: number, K0: number, deltaPCO2: number, density: number): FluxFormsE22 {
  const kMPerDay = 0.24 * kCmPerHour;
  return {
    si: kMPerDay * K0 * density * deltaPCO2 * 1e-6 * 1e3,
    conventional: 0.24 * kCmPerHour * K0 * deltaPCO2,
    literalHe2024: 0.24 * density * kCmPerHour * K0 * deltaPCO2,
  };
}

/**
 * Transit-time kernel of the team critique (CRIT G4-1; synthesis B2, E16): TA drawdown (µmol kg⁻¹, positive number)
 * of water crossing a reef of length L (m) at speed u (cm s⁻¹), depth h (m), density ρ (kg m⁻³), for an areal
 * calcification G (kg CaCO₃ m⁻² yr⁻¹) multiplied by `multiplier` (seasonal factor):
 *   ΔTA = 2·G/(M_CaCO₃·h·ρ) · (L/u).
 */
export function transitTimeDrawdown(
  calcificationKgPerM2PerYear: number,
  depth: number,
  density: number,
  pathLength: number,
  currentCmPerSecond: number,
  multiplier = 1,
): { drawdown: number; ratePerHour: number; transitHours: number } {
  const molPerM2PerHour = (calcificationKgPerM2PerYear * 1000) / MOLAR_MASS_CACO3 / (DAYS_PER_YEAR * 24);
  const ratePerHour = ((2 * molPerM2PerHour * multiplier) / (depth * density)) * 1e6; // µmol kg⁻¹ h⁻¹ of TA
  const transitHours = pathLength / (currentCmPerSecond / 100) / 3600;
  return { drawdown: ratePerHour * transitHours, ratePerHour, transitHours };
}
