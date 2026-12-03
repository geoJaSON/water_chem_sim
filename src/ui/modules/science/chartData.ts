/**
 * Data for the Science tab charts (pure; engine and process code only): ψ against water pCO₂, gas-transfer velocity
 * against wind speed for every parameterisation, and the time course of a pulse in a flushed box.
 */
import { dicAtPCO2, isocapnicSlope, type EngineOptions } from '../../../engine';
import { GAS_TRANSFER_METHODS, gasTransferVelocity, type GasTransferMethod } from '../../../processes';
import { describeError } from '../../lib/errors';
import { pulsePartition, type PulsePartition } from './equilibration';

export interface Curve {
  id: string;
  label: string;
  x: number[];
  y: number[];
}

/** ψ at constant TA, T and S as a function of the water pCO₂ (µatm). */
export function psiVersusPCO2(
  alkalinity: number,
  salinity: number,
  temperature: number,
  options: EngineOptions,
  pMin = 150,
  pMax = 3000,
  step = 50,
): { x: number[]; y: number[]; error?: string } {
  const x: number[] = [];
  const y: number[] = [];
  try {
    const cond = { temperature, salinity, pressure: 0 };
    for (let p = pMin; p <= pMax + 1e-9; p += step) {
      const dic = dicAtPCO2(alkalinity, p, cond, {}, options);
      x.push(p);
      y.push(2 * isocapnicSlope(alkalinity, dic, cond, {}, options) - 1);
    }
    return { x, y };
  } catch (e) {
    return { x, y, error: describeError(e) };
  }
}

export interface KCurve extends Curve {
  method: GasTransferMethod;
  referenceSc: number;
  exponent: number;
}

/** CO₂ transfer velocity (cm h⁻¹, at the water's Schmidt number) against U₁₀ for every non-fixed parameterisation. */
export function gasTransferCurves(
  temperature: number,
  salinity: number,
  currentSpeed: number,
  depth: number,
  uMax = 15,
  step = 0.5,
): { curves: KCurve[]; errors: string[] } {
  const curves: KCurve[] = [];
  const errors: string[] = [];
  for (const m of Object.values(GAS_TRANSFER_METHODS)) {
    if (m.id === 'fixed') continue;
    const x: number[] = [];
    const y: number[] = [];
    try {
      for (let u = 0; u <= uMax + 1e-9; u += step) {
        const r = gasTransferVelocity(u, temperature, salinity, { method: m.id, currentSpeed, depth });
        x.push(Number(u.toFixed(6)));
        y.push(r.kCmPerHour);
      }
      curves.push({ id: m.id, label: m.label, x, y, method: m.id, referenceSc: m.referenceSc, exponent: m.defaultExponent });
    } catch (e) {
      errors.push(`${m.label}: ${describeError(e)}`);
    }
  }
  return { curves, errors };
}

/** k (cm h⁻¹) of every non-fixed parameterisation at one wind speed. */
export function gasTransferAt(
  windSpeed: number,
  temperature: number,
  salinity: number,
  currentSpeed: number,
  depth: number,
): { method: GasTransferMethod; k: number | null; kRef: number | null; schmidt: number | null; error?: string }[] {
  return Object.values(GAS_TRANSFER_METHODS)
    .filter((m) => m.id !== 'fixed')
    .map((m) => {
      try {
        const r = gasTransferVelocity(windSpeed, temperature, salinity, { method: m.id, currentSpeed, depth });
        return { method: m.id, k: r.kCmPerHour, kRef: r.kRef, schmidt: r.schmidt };
      } catch (e) {
        return { method: m.id, k: null, kRef: null, schmidt: null, error: describeError(e) };
      }
    });
}

/** Time course (fractions of the committed exchange) of a pulse in a flushed box, 0 … tMax days. */
export function pulseTimeCourse(
  tauEq: number,
  tauRes: number,
  tauRecv: number,
  tMax: number,
  points = 241,
): { t: number[]; parts: PulsePartition[] } {
  const t: number[] = [];
  const parts: PulsePartition[] = [];
  for (let i = 0; i < points; i++) {
    const ti = (tMax * i) / (points - 1);
    t.push(ti);
    parts.push(pulsePartition(ti, tauEq, tauRes, tauRecv));
  }
  return { t, parts };
}
