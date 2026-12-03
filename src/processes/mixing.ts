/**
 * Conservative mixing of water masses.
 *
 * Every concentration in a WaterState is per kg of seawater, so mixing by MASS fraction is exactly linear for
 * salinity, TA, DIC, nutrients, O₂ and the Ca/SO₄ excesses (the salinity-derived Ca and SO₄ totals are proportional
 * to S, so the excesses mix linearly too). pH, pCO₂ and Ω are NOT conservative and must be recomputed from the mixed
 * state with the engine (synthesis A1 P24; Zeebe 2012 p.143).
 *
 * Temperature is mixed by mass fraction, i.e. assuming equal specific heat of the end-members (the specific heat of
 * seawater varies by a few % between S = 0 and 35, so this is an approximation at the 0.1 °C level for large ΔT).
 * Hydrostatic pressure is mixed by mass fraction (only meaningful for waters at similar depth).
 */
import { CONCENTRATION_FIELDS, type WaterState } from './state';

/** Mix `fractionA` kg of water A with (1 − fractionA) kg of water B (per kg of mixture). */
export function mixWaters(a: WaterState, b: WaterState, fractionA: number): WaterState {
  if (!(fractionA >= 0 && fractionA <= 1)) throw new Error(`Mixing fraction must be in [0, 1] (got ${fractionA}).`);
  const f = fractionA;
  const g = 1 - f;
  const out: WaterState = {
    ...a,
    temperature: f * a.temperature + g * b.temperature,
    salinity: f * a.salinity + g * b.salinity,
    pressure: f * a.pressure + g * b.pressure,
  };
  for (const k of CONCENTRATION_FIELDS) out[k] = f * a[k] + g * b[k];
  return out;
}

/** Mix any number of water masses given their masses (any consistent unit). */
export function mixMany(parts: { state: WaterState; mass: number }[]): WaterState {
  if (parts.length === 0) throw new Error('mixMany needs at least one water mass.');
  let total = 0;
  for (const p of parts) {
    if (!(p.mass >= 0)) throw new Error(`Masses must be ≥ 0 (got ${p.mass}).`);
    total += p.mass;
  }
  if (!(total > 0)) throw new Error('Total mass must be > 0.');
  const out: WaterState = { ...parts[0].state, temperature: 0, salinity: 0, pressure: 0 };
  for (const k of CONCENTRATION_FIELDS) out[k] = 0;
  for (const p of parts) {
    const w = p.mass / total;
    out.temperature += w * p.state.temperature;
    out.salinity += w * p.state.salinity;
    out.pressure += w * p.state.pressure;
    for (const k of CONCENTRATION_FIELDS) out[k] += w * p.state[k];
  }
  return out;
}

/**
 * Evaporation (factor > 1) or dilution with pure water (factor < 1): salinity and every concentration are multiplied
 * by `factor` (synthesis A1 P25; Zeebe 2012 p.146). For river or rain water that carries TA/DIC use mixWaters with
 * that end-member instead.
 */
export function scaleWater(state: WaterState, factor: number): WaterState {
  if (!(factor > 0) || !Number.isFinite(factor)) throw new Error(`Concentration factor must be > 0 (got ${factor}).`);
  const out: WaterState = { ...state, salinity: state.salinity * factor };
  for (const k of CONCENTRATION_FIELDS) out[k] = state[k] * factor;
  return out;
}

/** Mass fraction of end-member A in a mixture, from a conservative tracer (e.g. salinity). */
export function mixingFractionFromTracer(tracerMix: number, tracerA: number, tracerB: number): number {
  if (tracerA === tracerB) throw new Error('End-members must differ in the tracer to compute a mixing fraction.');
  return (tracerMix - tracerB) / (tracerA - tracerB);
}
