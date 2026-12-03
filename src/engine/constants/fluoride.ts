/**
 * Hydrogen fluoride dissociation constant KF = [H+]F[F-]/[HF], free scale, mol/kg-SW, at 1 atm.
 */
import type { KFOption } from '../types';
import { ionicStrength, waterMassFraction } from './common';

/**
 * Dickson & Riley (1979), Mar. Chem. 7:89–99, fitted in mol/kg-H2O:
 *   ln KF = 1590.2/T − 12.641 + 1.525 I^½
 */
function dicksonRiley1979(T: number, S: number): number {
  const lnKF = 1590.2 / T - 12.641 + 1.525 * Math.sqrt(ionicStrength(S));
  return Math.exp(lnKF) * waterMassFraction(S);
}

/**
 * Perez & Fraga (1987), Mar. Chem. 21:161–168 (S 10–40, T 9–33 °C), already per kg of seawater:
 *   ln KF = 874/T − 9.68 + 0.111 S^½
 */
function perezFraga1987(T: number, S: number): number {
  return Math.exp(874 / T - 9.68 + 0.111 * Math.sqrt(S));
}

/** Every KF option except 'seacarb_auto', which is resolved to one of these by `resolveKF`. */
export type ConcreteKFOption = Exclude<KFOption, 'seacarb_auto'>;

/** Bounds of seacarb 3.4.3's kf = "x" switch (Perez & Fraga 1987 inside, Dickson & Riley 1979 outside). */
export const SEACARB_KF_X_RANGE = { tMin: 10, tMax: 33, sMin: 10, sMax: 40 } as const;

/**
 * seacarb 3.4.3 `Kf()` resolution of kf = "x", with its exact inequalities (T in °C):
 *   is_outrange <- T > 33 | T < 10 | S < 10 | S > 40;  "pf" inside, "dg" outside.
 * (seacarb's own validity warning for "pf" starts at 9 °C; the switch starts at 10 °C.) Any other option is
 * returned unchanged.
 */
export function resolveKF(option: KFOption, temperatureC: number, salinity: number): ConcreteKFOption {
  if (option !== 'seacarb_auto') return option;
  const r = SEACARB_KF_X_RANGE;
  return temperatureC > r.tMax || temperatureC < r.tMin || salinity < r.sMin || salinity > r.sMax
    ? 'dickson_riley1979'
    : 'perez_fraga1987';
}

export function kf(option: ConcreteKFOption, temperatureK: number, salinity: number): number {
  switch (option) {
    case 'dickson_riley1979':
      return dicksonRiley1979(temperatureK, salinity);
    case 'perez_fraga1987':
      return perezFraga1987(temperatureK, salinity);
    default: {
      const never: never = option;
      throw new Error(`Unknown KF option: ${String(never)}`);
    }
  }
}
