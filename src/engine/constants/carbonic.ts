/**
 * First and second stoichiometric dissociation constants of carbonic acid at 1 atm, for every supported
 * K1K2 option, on the pH scale on which each was published (mol/kg-SW).
 *
 * Conversion to the seawater scale, pressure correction (Millero 1995) and conversion to the requested scale
 * are applied in ./index.ts, in the same order as CO2SYS / PyCO2SYS 1.8.3.4 (and seacarb 3.4.3 K1()/K2()).
 *
 * T is in kelvin, S is practical salinity. ln is the natural log.
 */
import type { K1K2Option, PHScale } from '../types';
import { waterMassFraction } from './common';

/** pH scale on which a published fit is expressed. */
export type NativeScale = 'total' | 'seawater' | 'free' | 'nbs';

/** Every K1K2 option except 'seacarb_auto', which is resolved to one of these by `resolveK1K2`. */
export type ConcreteK1K2Option = Exclude<K1K2Option, 'seacarb_auto'>;

export interface CarbonicPair {
  K1: number;
  K2: number;
  /** scale of K1 and K2 as published */
  scale: NativeScale;
}

const pow10 = (x: number): number => Math.pow(10, x);

/**
 * Roy et al. (1993), Mar. Chem. 44:249–267, eqs. 29–30 (errata: Mar. Chem. 45:337, 1994; 52:183, 1996).
 * Total scale, artificial seawater, fitted in mol/kg-H2O; converted here to mol/kg-SW.
 */
function roy1993(T: number, S: number): CarbonicPair {
  const lnT = Math.log(T);
  const sqrtS = Math.sqrt(S);
  const lnK1 =
    2.83655 - 2307.1266 / T - 1.5529413 * lnT + (-0.20760841 - 4.0484 / T) * sqrtS + 0.08468345 * S -
    0.00654208 * sqrtS * S;
  const lnK2 =
    -9.226508 - 3351.6106 / T - 0.2005743 * lnT + (-0.106901773 - 23.9722 / T) * sqrtS + 0.1130822 * S -
    0.00846934 * sqrtS * S;
  const f = waterMassFraction(S);
  return { K1: Math.exp(lnK1) * f, K2: Math.exp(lnK2) * f, scale: 'total' };
}

/** Goyet & Poisson (1989), Deep-Sea Res. 36:1635–1654, Table 5. Seawater scale, mol/kg-SW. */
function goyetPoisson1989(T: number, S: number): CarbonicPair {
  const lnT = Math.log(T);
  const pK1 = 812.27 / T + 3.356 - 0.00171 * S * lnT + 0.000091 * S * S;
  const pK2 = 1450.87 / T + 4.604 - 0.00385 * S * lnT + 0.000182 * S * S;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'seawater' };
}

/**
 * Hansson (1973a,b) data refitted by Dickson & Millero (1987), Deep-Sea Res. 34:1733–1743, Table 4
 * (corrigenda: Deep-Sea Res. 36:983, 1989). The S² coefficient of pK2 is 0.000132 (typo 0.000116 in the
 * printed table, as noted in CO2SYS). Seawater scale, mol/kg-SW.
 */
function hanssonDM87(T: number, S: number): CarbonicPair {
  const pK1 = 851.4 / T + 3.237 - 0.0106 * S + 0.000105 * S * S;
  const pK2 = -3885.4 / T + 125.844 - 18.141 * Math.log(T) - 0.0192 * S + 0.000132 * S * S;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'seawater' };
}

/** Mehrbach et al. (1973) data refitted by Dickson & Millero (1987), Table 4. Seawater scale, mol/kg-SW. */
function mehrbachDM87(T: number, S: number): CarbonicPair {
  const pK1 = 3670.7 / T - 62.008 + 9.7944 * Math.log(T) - 0.0118 * S + 0.000116 * S * S;
  const pK2 = 1394.7 / T + 4.777 - 0.0184 * S + 0.000118 * S * S;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'seawater' };
}

/** Hansson + Mehrbach data combined, refitted by Dickson & Millero (1987), Table 5. Seawater scale. */
function hanssonMehrbachDM87(T: number, S: number): CarbonicPair {
  const pK1 = 845 / T + 3.248 - 0.0098 * S + 0.000087 * S * S;
  const pK2 = 1377.3 / T + 4.824 - 0.0185 * S + 0.000122 * S * S;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'seawater' };
}

/**
 * Millero (1979), GCA 43:1651–1661: thermodynamic constants for pure water (K1 from Harned & Davis 1943,
 * K2 from Harned & Scholes 1941). Valid for S = 0 only, where all pH scales coincide.
 */
function millero1979Freshwater(T: number): CarbonicPair {
  const lnT = Math.log(T);
  const lnK1 = 290.9097 - 14554.21 / T - 45.0575 * lnT;
  const lnK2 = 207.6548 - 11843.79 / T - 33.6485 * lnT;
  return { K1: Math.exp(lnK1), K2: Math.exp(lnK2), scale: 'seawater' };
}

/** Cai & Wang (1998), Limnol. Oceanogr. 43:657–668, eqs. for estuarine waters. NBS scale. */
function caiWang1998(T: number, S: number): CarbonicPair {
  const sqrtS = Math.sqrt(S);
  const F1 = 200.1 / T + 0.322;
  const pK1 = 3404.71 / T + 0.032786 * T - 14.8435 - 0.071692 * F1 * sqrtS + 0.0021487 * S;
  const F2 = -129.24 / T + 1.4381;
  const pK2 = 2902.39 / T + 0.02379 * T - 6.498 - 0.3191 * F2 * sqrtS + 0.0198 * S;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'nbs' };
}

/** Lueker, Dickson & Keeling (2000), Mar. Chem. 70:105–119, eqs. 9–10 (Mehrbach data). Total scale, mol/kg-SW. */
function lueker2000(T: number, S: number): CarbonicPair {
  const lnT = Math.log(T);
  const pK1 = 3633.86 / T - 61.2172 + 9.6777 * lnT - 0.011555 * S + 0.0001152 * S * S;
  const pK2 = 471.78 / T + 25.929 - 3.16967 * lnT - 0.01781 * S + 0.0001122 * S * S;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'total' };
}

/** Mojica Prieto & Millero (2002), GCA 66:2529–2540 (abstract and pp. 2536–2537). Seawater scale. */
function mojicaPrietoMillero2002(T: number, S: number): CarbonicPair {
  const lnT = Math.log(T);
  const pK1 = -43.6977 - 0.0129037 * S + 1.364e-4 * S * S + 2885.378 / T + 7.045159 * lnT;
  const pK2 =
    -452.094 + 13.142162 * S - 8.101e-4 * S * S + 21263.61 / T + 68.483143 * lnT +
    (-581.4428 * S + 0.259601 * S * S) / T - 1.967035 * S * lnT;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'seawater' };
}

/**
 * Millero, Pierrot, Lee et al. (2002), Deep-Sea Res. I 49:1705–1723, p. 1715: fit to WOCE-era field data.
 * t in °C. Seawater scale.
 */
function millero2002(T: number, S: number): CarbonicPair {
  const t = T - 273.15;
  const pK1 = 6.359 - 0.00664 * S - 0.01322 * t + 4.989e-5 * t * t;
  const pK2 = 9.867 - 0.01314 * S - 0.01904 * t + 2.448e-5 * t * t;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'seawater' };
}

/** Pure-water parts pK_0 of Millero et al. (2006), Mar. Chem. 100:80–94 (also used by Millero 2010, WMW14). */
function pK0Millero2006(T: number): { pK10: number; pK20: number } {
  const lnT = Math.log(T);
  return {
    pK10: -126.34048 + 6320.813 / T + 19.568224 * lnT,
    pK20: -90.18333 + 5143.692 / T + 14.613358 * lnT,
  };
}

/** Salinity terms A + B/T + C ln T of the Millero (2006)-family equations. */
function millero2006Family(
  T: number,
  S: number,
  c1: readonly [number, number, number, number, number, number],
  c2: readonly [number, number, number, number, number, number],
): { pK1: number; pK2: number } {
  // c = [a_sqrtS, a_S, a_S2, b_sqrtS, b_S, c_sqrtS]
  const lnT = Math.log(T);
  const sqrtS = Math.sqrt(S);
  const { pK10, pK20 } = pK0Millero2006(T);
  const A1 = c1[0] * sqrtS + c1[1] * S + c1[2] * S * S;
  const B1 = c1[3] * sqrtS + c1[4] * S;
  const C1 = c1[5] * sqrtS;
  const A2 = c2[0] * sqrtS + c2[1] * S + c2[2] * S * S;
  const B2 = c2[3] * sqrtS + c2[4] * S;
  const C2 = c2[5] * sqrtS;
  return { pK1: pK10 + A1 + B1 / T + C1 * lnT, pK2: pK20 + A2 + B2 / T + C2 * lnT };
}

/** Millero, Graham, Huang, Bustos-Serrano & Pierrot (2006), Mar. Chem. 100:80–94. Seawater scale. */
const M06_K1 = [13.4191, 0.0331, -5.33e-5, -530.123, -6.103, -2.0695] as const;
const M06_K2 = [21.0894, 0.1248, -3.687e-4, -772.483, -20.051, -3.3336] as const;

/** Millero (2010), Mar. Freshwater Res. 61:139–142, Tables 2–3 (seawater-scale coefficients). */
const M10_K1 = [13.4038, 0.03206, -5.242e-5, -530.659, -5.821, -2.0664] as const;
const M10_K2 = [21.3728, 0.1218, -3.688e-4, -788.289, -19.189, -3.374] as const;

/**
 * Millero (2010) total- and free-scale coefficients, exactly as coded in seacarb 3.4.3 `K1()`/`K2()` for
 * k1k2 = "m10" (Millero 2010 published fits on the seawater, total and free scales). Note that the free-scale S²
 * coefficient of pK2 (−3.688e-4) is the same number as the seawater-scale one; it is reproduced as seacarb has it.
 * CO2SYS and PyCO2SYS (option 14) use only the seawater-scale fit and convert it with KSO4 and KF.
 */
const M10_TOT_K1 = [13.4051, 0.03185, -5.218e-5, -531.095, -5.7789, -2.0663] as const;
const M10_TOT_K2 = [21.5724, 0.1212, -3.714e-4, -798.292, -18.951, -3.403] as const;
const M10_FREE_K1 = [5.09247, 0.05574, -9.279e-5, -189.879, -11.3108, -0.808] as const;
const M10_FREE_K2 = [11.0637, 0.1379, -3.688e-4, -366.178, -23.288, -1.81] as const;

/**
 * Waters, Millero & Woosley (2014), Mar. Chem. 165:66–67 — corrigendum to Millero (2010) — seawater scale.
 */
const WMW14_SWS_K1 = [13.40916, 0.031646, -5.1895e-5, -531.3642, -5.713, -2.0669166] as const;
const WMW14_SWS_K2 = [21.22589, 0.1245087, -3.7243e-4, -779.3444, -19.91739, -3.3534679] as const;

/** Waters, Millero & Woosley (2014) corrigendum, total-scale coefficients (K1 is used by Schockman & Byrne 2021). */
const WMW14_TOT_K1 = [13.568513, 0.031645, -5.3834e-5, -539.2304, -5.635, -2.0901396] as const;
const WMW14_TOT_K2 = [21.389248, 0.12452358, -3.7447e-4, -787.3736, -19.84233, -3.3773006] as const;

/**
 * Waters, Millero & Woosley (2014) corrigendum, free-scale coefficients (identical in seacarb 3.4.3 `K1()`/`K2()`
 * "w14" and PyCO2SYS 1.8.3.4 `k_H2CO3_FREE_WMW14`).
 */
const WMW14_FREE_K1 = [5.592953, 0.028845, -6.388e-5, -225.7489, -4.761, -0.8715109] as const;
const WMW14_FREE_K2 = [13.396949, 0.12193009, -3.8362e-4, -472.8633, -19.03634, -2.156327] as const;

function fromPK(pK: { pK1: number; pK2: number }, scale: NativeScale): CarbonicPair {
  return { K1: pow10(-pK.pK1), K2: pow10(-pK.pK2), scale };
}

/** Fit scales that seacarb 3.4.3 can select for "m10" and "w14". */
export type SeacarbFitScale = 'total' | 'free' | 'seawater';

/**
 * Which published fit seacarb 3.4.3 `K1()`/`K2()` evaluate for k1k2 = "m10" and "w14":
 *   is_SWS <- pHscale == "SWS" | P > 0;  is_T <- pHscale == "T" & P == 0;  is_F <- pHscale == "F" & P == 0.
 * The NBS scale is not offered by seacarb; the seawater-scale fit is used there (pH_NBS is derived from SWS).
 */
export function seacarbFitScale(pHScale: PHScale, pressureDbar: number): SeacarbFitScale {
  if (pressureDbar > 0) return 'seawater';
  if (pHScale === 'total') return 'total';
  if (pHScale === 'free') return 'free';
  return 'seawater';
}

/** Bounds of seacarb 3.4.3's k1k2 = "x" switch (Lueker et al. 2000 inside, Waters et al. 2014 "w14" outside). */
export const SEACARB_K1K2_X_RANGE = { tMin: 2, tMax: 35, sMin: 19, sMax: 43 } as const;

/**
 * seacarb 3.4.3 `K1()`/`K2()` resolution of k1k2 = "x", with its exact inequalities (T in °C):
 *   is_outrange <- T > 35 | T < 2 | S < 19 | S > 43;  "l" inside, "w14" outside.
 * Any other option is returned unchanged.
 */
export function resolveK1K2(option: K1K2Option, temperatureC: number, salinity: number): ConcreteK1K2Option {
  if (option !== 'seacarb_auto') return option;
  const r = SEACARB_K1K2_X_RANGE;
  return temperatureC > r.tMax || temperatureC < r.tMin || salinity < r.sMin || salinity > r.sMax
    ? 'waters2014_seacarb'
    : 'lueker2000';
}

/**
 * Sulpis et al. (2020), Ocean Sci. 16:847–862, Table 1: K1, K2 from GLODAPv2 internal consistency.
 * Total scale, mol/kg-SW.
 */
function sulpis2020(T: number, S: number): CarbonicPair {
  const lnT = Math.log(T);
  const pK1 = 8510.63 / T - 172.4493 + 26.32996 * lnT - 0.011555 * S + 0.0001152 * S * S;
  const pK2 = 4226.23 / T - 59.4636 + 9.60817 * lnT - 0.01781 * S + 0.0001122 * S * S;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'total' };
}

/**
 * Schockman & Byrne (2021), GCA 300:231–245: spectrophotometric K2 (total scale); K1 from the total-scale
 * equation of Waters et al. (2014), as recommended by the authors.
 */
function schockmanByrne2021(T: number, S: number): CarbonicPair {
  const K1 = pow10(-millero2006Family(T, S, WMW14_TOT_K1, WMW14_TOT_K2).pK1);
  const pK2 =
    116.8067 - 3655.02 / T - 16.45817 * Math.log(T) + 0.04523 * S - 0.615 * Math.sqrt(S) - 0.0002799 * S * S +
    (4.969 * S) / T;
  return { K1, K2: pow10(-pK2), scale: 'total' };
}

/**
 * Papadimitriou et al. (2018), GCA 220:55–70: K1, K2 in sea-ice brines and seawater (S 33–100, T −6 to 25 °C).
 * Total scale, mol/kg-SW.
 */
function papadimitriou2018(T: number, S: number): CarbonicPair {
  const lnT = Math.log(T);
  const sqrtS = Math.sqrt(S);
  const pK1 =
    -176.48 + 6.14528 * sqrtS - 0.127714 * S + 7.396e-5 * S * S + (9914.37 - 622.886 * sqrtS + 29.714 * S) / T +
    (26.05129 - 0.666812 * sqrtS) * lnT;
  const pK2 =
    -323.52692 + 27.557655 * sqrtS + 0.154922 * S - 2.48396e-4 * S * S +
    (14763.287 - 1014.819 * sqrtS - 14.35223 * S) / T + (50.385807 - 4.4630415 * sqrtS) * lnT;
  return { K1: pow10(-pK1), K2: pow10(-pK2), scale: 'total' };
}

/** Millero (2010) as seacarb 3.4.3 "m10": the fit on `fit` scale. */
function millero2010Seacarb(T: number, S: number, fit: SeacarbFitScale): CarbonicPair {
  switch (fit) {
    case 'total':
      return fromPK(millero2006Family(T, S, M10_TOT_K1, M10_TOT_K2), 'total');
    case 'free':
      return fromPK(millero2006Family(T, S, M10_FREE_K1, M10_FREE_K2), 'free');
    case 'seawater':
      return fromPK(millero2006Family(T, S, M10_K1, M10_K2), 'seawater');
  }
}

/** Waters et al. (2014) as seacarb 3.4.3 "w14": the fit on `fit` scale. */
function waters2014Seacarb(T: number, S: number, fit: SeacarbFitScale): CarbonicPair {
  switch (fit) {
    case 'total':
      return fromPK(millero2006Family(T, S, WMW14_TOT_K1, WMW14_TOT_K2), 'total');
    case 'free':
      return fromPK(millero2006Family(T, S, WMW14_FREE_K1, WMW14_FREE_K2), 'free');
    case 'seawater':
      return fromPK(millero2006Family(T, S, WMW14_SWS_K1, WMW14_SWS_K2), 'seawater');
  }
}

/**
 * K1, K2 at 1 atm on their native scale for the chosen (resolved) option. `pHScale` and `pressureDbar` matter only
 * for the seacarb options, whose fit depends on them (see `seacarbFitScale`).
 */
export function carbonicConstants(
  option: ConcreteK1K2Option,
  temperatureK: number,
  salinity: number,
  pHScale: PHScale = 'seawater',
  pressureDbar = 0,
): CarbonicPair {
  const T = temperatureK;
  const S = salinity;
  switch (option) {
    case 'roy1993':
      return roy1993(T, S);
    case 'goyet_poisson1989':
      return goyetPoisson1989(T, S);
    case 'hansson_dm87':
      return hanssonDM87(T, S);
    case 'mehrbach_dm87':
      return mehrbachDM87(T, S);
    case 'hansson_mehrbach_dm87':
      return hanssonMehrbachDM87(T, S);
    case 'millero1979_freshwater':
      return millero1979Freshwater(T);
    case 'cai_wang1998':
      return caiWang1998(T, S);
    case 'lueker2000':
      return lueker2000(T, S);
    case 'mojica_prieto_millero2002':
      return mojicaPrietoMillero2002(T, S);
    case 'millero2002':
      return millero2002(T, S);
    case 'millero2006':
      return fromPK(millero2006Family(T, S, M06_K1, M06_K2), 'seawater');
    case 'millero2010':
      return fromPK(millero2006Family(T, S, M10_K1, M10_K2), 'seawater');
    case 'waters2014':
      return fromPK(millero2006Family(T, S, WMW14_SWS_K1, WMW14_SWS_K2), 'seawater');
    case 'sulpis2020':
      return sulpis2020(T, S);
    case 'schockman_byrne2021':
      return schockmanByrne2021(T, S);
    case 'papadimitriou2018':
      return papadimitriou2018(T, S);
    case 'millero2010_seacarb':
      return millero2010Seacarb(T, S, seacarbFitScale(pHScale, pressureDbar));
    case 'waters2014_seacarb':
      return waters2014Seacarb(T, S, seacarbFitScale(pHScale, pressureDbar));
    default: {
      const never: never = option;
      throw new Error(`Unknown K1K2 option: ${String(never)}`);
    }
  }
}

/**
 * All supported K1K2 options with their PyCO2SYS `opt_k_carbonic` number, or null where PyCO2SYS has no
 * equivalent (the seacarb options: 'millero2010_seacarb' and 'waters2014_seacarb' agree with PyCO2SYS 14 and 15
 * only where seacarb uses the seawater-scale fit, and 'seacarb_auto' switches between formulations).
 */
export const K1K2_PYCO2SYS_NUMBER: Readonly<Record<K1K2Option, number | null>> = {
  roy1993: 1,
  goyet_poisson1989: 2,
  hansson_dm87: 3,
  mehrbach_dm87: 4,
  hansson_mehrbach_dm87: 5,
  millero1979_freshwater: 8,
  cai_wang1998: 9,
  lueker2000: 10,
  mojica_prieto_millero2002: 11,
  millero2002: 12,
  millero2006: 13,
  millero2010: 14,
  waters2014: 15,
  sulpis2020: 16,
  schockman_byrne2021: 17,
  papadimitriou2018: 18,
  millero2010_seacarb: null,
  waters2014_seacarb: null,
  seacarb_auto: null,
};
