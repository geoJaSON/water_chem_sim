/**
 * pH-scale conversions (Dickson 1984, GCA 48:2299–2308; Zeebe & Wolf-Gladrow 2001, ch. 1.4; DOE 1994 ch. 2).
 *
 *   [H+]T = [H+]F (1 + ST/KS)                     total scale
 *   [H+]SWS = [H+]F (1 + ST/KS + FT/KF)           seawater scale
 *   a(H+) NBS = [H+]SWS · fH                      NBS scale via the apparent activity coefficient fH
 *
 * KS and KF are on the free scale. A constant K on scale A converts to scale B as K_B = K_A · ([H+]_B / [H+]_A).
 */
import type { PHScale } from '../types';

/**
 * Apparent activity coefficient of H+, Takahashi et al. (1982), GEOSECS Pacific Expedition vol. 3, ch. 3, p. 80:
 *   fH = 1.2948 − 0.002036 T + (0.0004607 − 0.000001475 T) S²   (T in K)
 * The relation pH_NBS = pH_SWS − log10(fH) is only approximate in seawater (liquid-junction effects).
 */
export function fHTakahashi1982(temperatureK: number, salinity: number): number {
  return 1.2948 - 0.002036 * temperatureK + (0.0004607 - 0.000001475 * temperatureK) * salinity * salinity;
}

export interface ScaleFactors {
  /** [H+]T / [H+]F */
  freeToTotal: number;
  /** [H+]SWS / [H+]F */
  freeToSeawater: number;
  /** [H+]T / [H+]SWS */
  seawaterToTotal: number;
}

export function scaleFactors(totalSulfate: number, KSO4: number, totalFluoride: number, KF: number): ScaleFactors {
  const freeToTotal = 1 + totalSulfate / KSO4;
  const freeToSeawater = 1 + totalSulfate / KSO4 + totalFluoride / KF;
  return { freeToTotal, freeToSeawater, seawaterToTotal: freeToTotal / freeToSeawater };
}

/** Multiply a seawater-scale [H+] (or acid dissociation constant) by this to put it on `scale`. */
export function seawaterTo(scale: PHScale, f: ScaleFactors, fH: number): number {
  switch (scale) {
    case 'total':
      return f.seawaterToTotal;
    case 'seawater':
      return 1;
    case 'free':
      return 1 / f.freeToSeawater;
    case 'nbs':
      return fH;
    default: {
      const never: never = scale;
      throw new Error(`Unknown pH scale: ${String(never)}`);
    }
  }
}

/** Multiply an [H+] on `scale` by this to obtain the free-scale [H+]. */
export function toFree(scale: PHScale, f: ScaleFactors, fH: number): number {
  switch (scale) {
    case 'total':
      return 1 / f.freeToTotal;
    case 'seawater':
      return 1 / f.freeToSeawater;
    case 'free':
      return 1;
    case 'nbs':
      return 1 / (f.freeToSeawater * fH);
    default: {
      const never: never = scale;
      throw new Error(`Unknown pH scale: ${String(never)}`);
    }
  }
}

/** Multiply an [H+] on `scale` by this to obtain the total-scale [H+]. */
export function toTotal(scale: PHScale, f: ScaleFactors, fH: number): number {
  switch (scale) {
    case 'total':
      return 1;
    case 'seawater':
      return f.seawaterToTotal;
    case 'free':
      return f.freeToTotal;
    case 'nbs':
      return f.seawaterToTotal / fH;
    default: {
      const never: never = scale;
      throw new Error(`Unknown pH scale: ${String(never)}`);
    }
  }
}
