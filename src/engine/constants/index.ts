/**
 * Assembly of the full set of equilibrium constants and salinity-derived totals at given T, S, P and options.
 *
 * Order of operations (CO2SYS, Lewis & Wallace 1998; PyCO2SYS 1.8.3.4 `equilibria.assemble`):
 *   1. evaluate each constant at 1 atm on the scale on which it was published;
 *   2. convert to the seawater (SWS) scale using the scale factors at 1 atm (KSO4 and KF not pressure-corrected),
 *      or, for NBS-scale fits, by dividing by fH (Takahashi et al. 1982);
 *   3. apply the Millero (1995) pressure correction (KSO4 and KF are corrected on the free scale);
 *   4. convert from SWS to the requested scale with the factors at pressure (pressure-corrected KSO4 and KF).
 * K0 is evaluated at 1 atm and not pressure-corrected; the fugacity and vapour-pressure factors are for a total
 * (atmospheric) pressure of 1 atm. For the Millero (1979) freshwater option salinity is set to 0 everywhere
 * and the borate, phosphate, silicate, ammonium and sulfide systems are switched off, as in CO2SYS.
 *
 * The seacarb options are resolved first, from the temperature in °C and the salinity actually used (seacarb 3.4.3
 * K1()/K2()/Kf() switch on the same values): k1k2 'seacarb_auto' → 'lueker2000' or 'waters2014_seacarb', kf
 * 'seacarb_auto' → 'perez_fraga1987' or 'dickson_riley1979'. 'millero2010_seacarb' and 'waters2014_seacarb' select
 * their total-, free- or seawater-scale fit from the pH scale and pressure (carbonic.ts, `seacarbFitScale`); a
 * total- or free-scale fit then goes through the same native → SWS → pressure → output-scale steps (at P = 0 the
 * round trip returns the fit itself to within a few ulp, as seacarb, which skips the conversion there).
 */
import type { EngineOptions, PHScale } from '../types';
import { kAmmoniumCleggWhitfield1995 } from './ammonia';
import { kso4 as kso4Formula } from './bisulfate';
import { kbDickson1990, totalBoron } from './borate';
import { carbonicConstants, resolveK1K2, type ConcreteK1K2Option, type NativeScale } from './carbonic';
import { KELVIN_OFFSET } from './common';
import { kf as kfFormula, resolveKF, type ConcreteKFOption } from './fluoride';
import { fugacityFactorWeiss1974, k0Weiss1974, vpFactor } from './gas';
import { kPhosphateYaoMillero1995 } from './phosphate';
import {
  pfK1,
  pfK1Freshwater,
  pfK2,
  pfK2Freshwater,
  pfKB,
  pfKF,
  pfKH2S,
  pfKNH4,
  pfKP1,
  pfKP2,
  pfKP3,
  pfKSi,
  pfKSO4,
  pfKW,
  pfKWFreshwater,
} from './pressure';
import { fHTakahashi1982, scaleFactors, seawaterTo, toFree, toTotal } from './scales';
import { kSilicateYaoMillero1995 } from './silicate';
import { kspAragoniteMucci1983, kspCalciteMucci1983 } from './solubility';
import { kSulfideYaoMillero1995 } from './sulfide';
import { calciumRileyTongudai1967, fluorideRiley1965, sulfateMorrisRiley1966 } from './totals';
import { kwMillero1979Freshwater, kwMillero1995 } from './water';

/**
 * Internal, immutable constant set. All acid–base constants (mol/kg-SW) are on `scale`, except KSO4 and KF
 * (free scale). Totals in mol/kg-SW.
 */
export interface KSet {
  readonly scale: PHScale;
  readonly freshwater: boolean;
  /** K1K2 option actually evaluated ('seacarb_auto' resolved) */
  readonly k1k2: ConcreteK1K2Option;
  /** scale of the K1, K2 fit that was evaluated (the seacarb options choose it from the pH scale and pressure) */
  readonly carbonicFitScale: NativeScale;
  /** KF option actually evaluated ('seacarb_auto' resolved) */
  readonly kf: ConcreteKFOption;
  /** °C, practical salinity actually used (0 for the freshwater option), dbar */
  readonly temperature: number;
  readonly salinity: number;
  readonly pressure: number;
  readonly K0: number;
  readonly K1: number;
  readonly K2: number;
  readonly KB: number;
  readonly KW: number;
  readonly KP1: number;
  readonly KP2: number;
  readonly KP3: number;
  readonly KSi: number;
  readonly KNH4: number;
  readonly KH2S: number;
  readonly KSO4: number;
  readonly KF: number;
  readonly KspCa: number;
  readonly KspAr: number;
  readonly fugFac: number;
  readonly vpFac: number;
  readonly fH: number;
  readonly freeToTotal: number;
  readonly freeToSeawater: number;
  readonly seawaterToTotal: number;
  /** [H+]free = [H+]scale · toFree */
  readonly toFree: number;
  /** [H+]total = [H+]scale · toTotal */
  readonly toTotal: number;
  readonly TB: number;
  readonly TF: number;
  readonly TSO4: number;
  readonly TCa: number;
}

/** Optional overrides of the salinity-derived totals, mol/kg-SW (undefined = derive from salinity). */
export interface SaltOverrides {
  borate?: number;
  fluoride?: number;
  sulfate?: number;
  calcium?: number;
}

/**
 * The options with 'seacarb_auto' (K1K2 and KF) replaced by the formulation seacarb 3.4.3 uses at this temperature
 * (°C) and salinity. For the freshwater option every formula is evaluated at S = 0, so pass that salinity.
 */
export function resolveSeacarbOptions(
  options: EngineOptions,
  temperatureC: number,
  salinity: number,
): EngineOptions & { k1k2: ConcreteK1K2Option; kf: ConcreteKFOption } {
  return {
    ...options,
    k1k2: resolveK1K2(options.k1k2, temperatureC, salinity),
    kf: resolveKF(options.kf, temperatureC, salinity),
  };
}

/** Evaluate every constant (no caching). Temperature °C, salinity, pressure dbar. */
export function computeKSet(
  temperature: number,
  salinityIn: number,
  pressure: number,
  options: EngineOptions,
  overrides?: SaltOverrides,
): KSet {
  const freshwater = options.k1k2 === 'millero1979_freshwater';
  const S = freshwater ? 0 : salinityIn;
  const TK = temperature + KELVIN_OFFSET;
  const t = temperature;
  const Pbar = pressure / 10;
  // seacarb options: resolved from T in °C (not from TK − 273.15, which can round across a switch boundary)
  const k1k2 = resolveK1K2(options.k1k2, temperature, S);
  const kfOption = resolveKF(options.kf, temperature, S);

  // Totals (mol/kg-SW)
  const TB = overrides?.borate ?? (freshwater ? 0 : totalBoron(options.totalBoron, S));
  const TF = overrides?.fluoride ?? fluorideRiley1965(S);
  const TSO4 = overrides?.sulfate ?? sulfateMorrisRiley1966(S);
  const TCa = overrides?.calcium ?? calciumRileyTongudai1967(S);

  // KSO4 and KF: free scale, 1 atm then at pressure
  const KSO4_1atm = kso4Formula(options.kso4, TK, S);
  const KF_1atm = kfFormula(kfOption, TK, S);
  const KSO4 = KSO4_1atm * pfKSO4(t, TK, Pbar);
  const KF = KF_1atm * pfKF(t, TK, Pbar);

  // Scale factors at 1 atm (for converting published constants to SWS) and at pressure (for the output scale)
  const f1atm = scaleFactors(TSO4, KSO4_1atm, TF, KF_1atm);
  const fP = scaleFactors(TSO4, KSO4, TF, KF);
  const fH = freshwater ? 1 : fHTakahashi1982(TK, S);
  const sws2tot1atm = f1atm.seawaterToTotal;
  const fromSWS = seawaterTo(options.pHScale, fP, fH);

  // Borate (Dickson 1990b, total scale)
  const KB = freshwater ? 0 : (kbDickson1990(TK, S) / sws2tot1atm) * pfKB(t, TK, Pbar) * fromSWS;

  // Water (seawater scale)
  const KW = freshwater
    ? kwMillero1979Freshwater(TK) * pfKWFreshwater(t, TK, Pbar) * fromSWS
    : kwMillero1995(TK, S) * pfKW(t, TK, Pbar) * fromSWS;

  // Phosphate and silicate (seawater scale)
  let KP1 = 0;
  let KP2 = 0;
  let KP3 = 0;
  let KSi = 0;
  if (!freshwater) {
    const kp = kPhosphateYaoMillero1995(TK, S);
    KP1 = kp.KP1 * pfKP1(t, TK, Pbar) * fromSWS;
    KP2 = kp.KP2 * pfKP2(t, TK, Pbar) * fromSWS;
    KP3 = kp.KP3 * pfKP3(t, TK, Pbar) * fromSWS;
    KSi = kSilicateYaoMillero1995(TK, S) * pfKSi(t, TK, Pbar) * fromSWS;
  }

  // Carbonic acid. K on scale A → scale B: K_B = K_A · [H+]_B/[H+]_A (total → SWS ÷ SWS→total factor; free → SWS ×
  // free→SWS factor; NBS → SWS ÷ fH), all at 1 atm.
  const c = carbonicConstants(k1k2, TK, S, options.pHScale, pressure);
  const nativeToSWS =
    c.scale === 'total' ? 1 / sws2tot1atm : c.scale === 'free' ? f1atm.freeToSeawater : c.scale === 'nbs' ? 1 / fH : 1;
  const K1 = c.K1 * nativeToSWS * (freshwater ? pfK1Freshwater(t, TK, Pbar) : pfK1(t, TK, Pbar)) * fromSWS;
  const K2 = c.K2 * nativeToSWS * (freshwater ? pfK2Freshwater(t, TK, Pbar) : pfK2(t, TK, Pbar)) * fromSWS;

  // Sulfide and ammonium (total scale)
  const KH2S = freshwater ? 0 : (kSulfideYaoMillero1995(TK, S) / sws2tot1atm) * pfKH2S(t, TK, Pbar) * fromSWS;
  const KNH4 = freshwater ? 0 : (kAmmoniumCleggWhitfield1995(TK, S) / sws2tot1atm) * pfKNH4(t, TK, Pbar) * fromSWS;

  const K0 = k0Weiss1974(TK, S);
  const KspCa = kspCalciteMucci1983(TK, S, Pbar);
  const KspAr = kspAragoniteMucci1983(TK, S, Pbar);
  const fugFac = fugacityFactorWeiss1974(TK, 1);
  const vpFac = vpFactor(TK, S, 1);

  // Never return a non-physical constant silently: every constant must be finite and positive (≥ 0 for the systems
  // the freshwater option switches off). Inside the accepted T and S ranges (state.ts) this always holds.
  const where = [temperature, S, pressure] as const;
  requireConstant('K0', K0, true, where);
  requireConstant('K1', K1, true, where);
  requireConstant('K2', K2, true, where);
  requireConstant('KW', KW, true, where);
  requireConstant('KSO4', KSO4, true, where);
  requireConstant('KF', KF, true, where);
  requireConstant('Ksp(calcite)', KspCa, true, where);
  requireConstant('Ksp(aragonite)', KspAr, true, where);
  requireConstant('fugacity factor', fugFac, true, where);
  requireConstant('vapour-pressure factor (1 atm − pH2O)', vpFac, true, where);
  requireConstant('fH', fH, true, where);
  requireConstant('KB', KB, false, where);
  requireConstant('KP1', KP1, false, where);
  requireConstant('KP2', KP2, false, where);
  requireConstant('KP3', KP3, false, where);
  requireConstant('KSi', KSi, false, where);
  requireConstant('KNH4', KNH4, false, where);
  requireConstant('KH2S', KH2S, false, where);

  return {
    scale: options.pHScale,
    freshwater,
    k1k2,
    carbonicFitScale: c.scale,
    kf: kfOption,
    temperature,
    salinity: S,
    pressure,
    K0,
    K1,
    K2,
    KB,
    KW,
    KP1,
    KP2,
    KP3,
    KSi,
    KNH4,
    KH2S,
    KSO4,
    KF,
    KspCa,
    KspAr,
    fugFac,
    vpFac,
    fH,
    freeToTotal: fP.freeToTotal,
    freeToSeawater: fP.freeToSeawater,
    seawaterToTotal: fP.seawaterToTotal,
    toFree: toFree(options.pHScale, fP, fH),
    toTotal: toTotal(options.pHScale, fP, fH),
    TB,
    TF,
    TSO4,
    TCa,
  };
}

/** Throws unless `value` is finite and > 0 (`strict`) or ≥ 0. `where` = [T °C, S, P dbar] for the message. */
function requireConstant(name: string, value: number, strict: boolean, where: readonly [number, number, number]): void {
  if (strict ? value > 0 && value < Infinity : value >= 0 && value < Infinity) return;
  throw new Error(
    `Equilibrium constant ${name} is not a finite ${strict ? 'positive' : 'non-negative'} number (${value}) at ` +
      `T = ${where[0]} °C, S = ${where[1]}, P = ${where[2]} dbar: these conditions are outside what the constant ` +
      'formulations can represent.',
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Small cache: hot loops (isoline grids, box models) re-use the same conditions many times. Exact-match lookup on
// primitive fields only (no string building, no allocation on a hit).
// ---------------------------------------------------------------------------------------------------------------
interface CacheEntry {
  t: number;
  s: number;
  p: number;
  k1k2: string;
  kso4: string;
  kf: string;
  boron: string;
  scale: string;
  ovB: number | undefined;
  ovF: number | undefined;
  ovS: number | undefined;
  ovCa: number | undefined;
  value: KSet;
}

const CACHE_SIZE = 16;
const cache: (CacheEntry | undefined)[] = new Array<CacheEntry | undefined>(CACHE_SIZE);
let cacheNext = 0;

/** Cached version of computeKSet. The returned object is shared and must not be mutated. */
export function getKSet(
  temperature: number,
  salinity: number,
  pressure: number,
  options: EngineOptions,
  ovB: number | undefined,
  ovF: number | undefined,
  ovS: number | undefined,
  ovCa: number | undefined,
): KSet {
  for (let i = 0; i < CACHE_SIZE; i++) {
    const e = cache[i];
    if (
      e !== undefined &&
      e.t === temperature &&
      e.s === salinity &&
      e.p === pressure &&
      e.k1k2 === options.k1k2 &&
      e.kso4 === options.kso4 &&
      e.kf === options.kf &&
      e.boron === options.totalBoron &&
      e.scale === options.pHScale &&
      e.ovB === ovB &&
      e.ovF === ovF &&
      e.ovS === ovS &&
      e.ovCa === ovCa
    ) {
      return e.value;
    }
  }
  const value = computeKSet(temperature, salinity, pressure, options, {
    borate: ovB,
    fluoride: ovF,
    sulfate: ovS,
    calcium: ovCa,
  });
  cache[cacheNext] = {
    t: temperature,
    s: salinity,
    p: pressure,
    k1k2: options.k1k2,
    kso4: options.kso4,
    kf: options.kf,
    boron: options.totalBoron,
    scale: options.pHScale,
    ovB,
    ovF,
    ovS,
    ovCa,
    value,
  };
  cacheNext = (cacheNext + 1) % CACHE_SIZE;
  return value;
}
