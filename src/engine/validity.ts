/**
 * Published validity ranges of the constant formulations, used to warn (not to block) when T, S or P fall outside
 * the range over which a fit was made. Ranges are those stated by the original authors or, where noted, as
 * documented by CO2SYS (Lewis & Wallace 1998; van Heuven et al. 2011; Orr et al. 2018), PyCO2SYS or seacarb 3.4.3
 * (the ranges encoded in seacarb's own validity warnings, for formulations identical to the engine's).
 *
 * The seacarb options are checked after resolution: 'seacarb_auto' against the formulation it resolves to at the
 * given T and S (Lueker et al. 2000 or Waters et al. 2014 for K1, K2; Perez & Fraga 1987 or Dickson & Riley 1979 for
 * KF), so the check describes the constants that are actually evaluated.
 *
 * Formulations without a stated range are not checked (no range is invented): Dickson & Riley (1979) KF, Waters &
 * Millero (2013) KSO4 and the Millero (1979) pure-water KW. The NBS activity coefficient fH (Takahashi et al. 1982)
 * has no stated range either; every state whose results depend on it carries an fH warning instead (state.ts).
 */
import { resolveSeacarbOptions } from './constants';
import type { Conditions, EngineOptions, K1K2Option, KFOption, KSO4Option, Nutrients } from './types';

interface Range {
  label: string;
  tMin: number;
  tMax: number;
  sMin: number;
  sMax: number;
}

/** T in °C, S practical salinity. */
export const K1K2_VALIDITY: Readonly<Record<K1K2Option, Range>> = {
  roy1993: { label: 'Roy et al. (1993) K1, K2', tMin: 0, tMax: 45, sMin: 5, sMax: 45 },
  goyet_poisson1989: { label: 'Goyet & Poisson (1989) K1, K2', tMin: -1, tMax: 40, sMin: 10, sMax: 50 },
  // Dickson & Millero (1987) refits; ranges as documented in CO2SYS
  hansson_dm87: { label: 'Hansson (1973) K1, K2 refit by Dickson & Millero (1987)', tMin: 2, tMax: 35, sMin: 20, sMax: 40 },
  mehrbach_dm87: { label: 'Mehrbach et al. (1973) K1, K2 refit by Dickson & Millero (1987)', tMin: 2, tMax: 35, sMin: 20, sMax: 40 },
  hansson_mehrbach_dm87: {
    label: 'Hansson + Mehrbach K1, K2 refit by Dickson & Millero (1987)',
    tMin: 2,
    tMax: 35,
    sMin: 20,
    sMax: 40,
  },
  millero1979_freshwater: { label: 'Millero (1979) freshwater K1, K2', tMin: 0, tMax: 50, sMin: 0, sMax: 0 },
  cai_wang1998: { label: 'Cai & Wang (1998) K1, K2', tMin: 0.2, tMax: 30, sMin: 0, sMax: 40 },
  lueker2000: { label: 'Lueker et al. (2000) K1, K2', tMin: 2, tMax: 35, sMin: 19, sMax: 43 },
  mojica_prieto_millero2002: { label: 'Mojica Prieto & Millero (2002) K1, K2', tMin: 0, tMax: 45, sMin: 5, sMax: 42 },
  millero2002: { label: 'Millero et al. (2002) K1, K2', tMin: -1.6, tMax: 35, sMin: 34, sMax: 37 },
  millero2006: { label: 'Millero et al. (2006) K1, K2', tMin: 0, tMax: 50, sMin: 1, sMax: 50 },
  millero2010: { label: 'Millero (2010) K1, K2', tMin: 0, tMax: 50, sMin: 1, sMax: 50 },
  waters2014: { label: 'Waters et al. (2014) K1, K2', tMin: 0, tMax: 50, sMin: 1, sMax: 50 },
  sulpis2020: { label: 'Sulpis et al. (2020) K1, K2', tMin: -1.67, tMax: 31.8, sMin: 30.73, sMax: 37.57 },
  schockman_byrne2021: { label: 'Schockman & Byrne (2021) K2', tMin: 15, tMax: 35, sMin: 19.6, sMax: 41 },
  papadimitriou2018: { label: 'Papadimitriou et al. (2018) K1, K2', tMin: -6, tMax: 25, sMin: 33, sMax: 100 },
  // Same fits as above (ranges as in seacarb 3.4.3's K1()/K2() warnings, which equal the published ones)
  millero2010_seacarb: { label: 'Millero (2010) K1, K2 (seacarb "m10" fits)', tMin: 0, tMax: 50, sMin: 1, sMax: 50 },
  waters2014_seacarb: { label: 'Waters et al. (2014) K1, K2 (seacarb "w14" fits)', tMin: 0, tMax: 50, sMin: 1, sMax: 50 },
  // Union of what it resolves to: Lueker et al. (2000) for T 2–35 °C and S 19–43, Waters et al. (2014) (T 0–50 °C,
  // S 1–50) elsewhere. Warnings check the resolved formulation.
  seacarb_auto: {
    label: 'seacarb default K1, K2 (k1k2 = "x": Lueker et al. 2000 or Waters et al. 2014)',
    tMin: 0,
    tMax: 50,
    sMin: 1,
    sMax: 50,
  },
};

/** Only formulations with a clearly published range are listed. */
const KSO4_VALIDITY: Partial<Record<KSO4Option, Range>> = {
  dickson1990: { label: 'Dickson (1990) KSO4', tMin: 0, tMax: 45, sMin: 5, sMax: 45 },
  khoo1977: { label: 'Khoo et al. (1977) KSO4', tMin: 5, tMax: 40, sMin: 20, sMax: 45 },
};

/** Only formulations with a clearly published range are listed ('seacarb_auto' is checked after resolution). */
const KF_VALIDITY: Partial<Record<KFOption, Range>> = {
  perez_fraga1987: { label: 'Perez & Fraga (1987) KF', tMin: 9, tMax: 33, sMin: 10, sMax: 40 },
};

const K0_VALIDITY: Range = { label: 'Weiss (1974) K0', tMin: -1, tMax: 40, sMin: 0, sMax: 40 };
const MUCCI_VALIDITY: Range = { label: 'Mucci (1983) calcite and aragonite solubility', tMin: 5, tMax: 40, sMin: 5, sMax: 44 };
/** Weiss & Price (1980) eq. 10, fitted over 273–313 K and S 0–40; it sets xCO2 (and atmosphericPCO2). */
const VAPOUR_PRESSURE_VALIDITY: Range = {
  label: 'Weiss & Price (1980) water vapour pressure (used for xCO2)',
  tMin: 0,
  tMax: 40,
  sMin: 0,
  sMax: 40,
};
/** Millero (1995) KW; range as encoded in seacarb 3.4.3 Kw() (same formula). */
const KW_VALIDITY: Range = { label: 'Millero (1995) KW', tMin: 0, tMax: 45, sMin: 0, sMax: 45 };
const OTHER_VALIDITY: Range[] = [
  { label: 'Dickson (1990) KB', tMin: 0, tMax: 45, sMin: 5, sMax: 45 },
  KW_VALIDITY,
  MUCCI_VALIDITY,
  K0_VALIDITY,
  VAPOUR_PRESSURE_VALIDITY,
];

/** Ranges of the nutrient acid–base systems, checked only when that total is > 0. */
const NUTRIENT_VALIDITY: { key: keyof Nutrients; range: Range }[] = [
  // Yao & Millero (1995) phosphoric and silicic acid, Millero et al. (1988) / Yao & Millero (1995) H2S: ranges as
  // encoded in seacarb 3.4.3 K1p()–K3p(), Ksi() and Khs() (same formulas as the engine)
  { key: 'totalPhosphate', range: { label: 'Yao & Millero (1995) phosphoric acid KP1–KP3', tMin: 0, tMax: 45, sMin: 0, sMax: 45 } },
  { key: 'totalSilicate', range: { label: 'Yao & Millero (1995) silicic acid KSi', tMin: 0, tMax: 45, sMin: 0, sMax: 45 } },
  { key: 'totalSulfide', range: { label: 'Millero et al. (1988) KH2S', tMin: 0, tMax: 45, sMin: 0, sMax: 45 } },
  // Clegg & Whitfield (1995) eq. 18, as stated there and in CO2SYS: t −2 to 40 °C, S 0–40
  { key: 'totalAmmonia', range: { label: 'Clegg & Whitfield (1995) KNH4', tMin: -2, tMax: 40, sMin: 0, sMax: 40 } },
];

function fmt(x: number): string {
  return Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(6)));
}

function check(range: Range, T: number, S: number, out: string[], checkSalinity = true): void {
  const tBad = T < range.tMin || T > range.tMax;
  const sBad = checkSalinity && (S < range.sMin || S > range.sMax);
  if (!tBad && !sBad) return;
  const what: string[] = [];
  if (tBad) what.push(`T = ${fmt(T)} °C`);
  if (sBad) what.push(`S = ${fmt(S)}`);
  const sRange = range.sMin === range.sMax ? `S = ${fmt(range.sMin)}` : `S ${fmt(range.sMin)}–${fmt(range.sMax)}`;
  out.push(
    `${what.join(' and ')} outside the published range of ${range.label} (T ${fmt(range.tMin)}–${fmt(range.tMax)} °C, ${sRange}).`,
  );
}

/**
 * Human-readable warnings when T/S/P fall outside the published validity range of the chosen constants. With
 * `nutrients`, the phosphate, silicate, ammonia and sulfide constants are checked too where that total is > 0.
 * For the freshwater option every salinity-dependent formula is evaluated at S = 0 (and the borate and nutrient
 * systems are switched off), so only temperature ranges and the S = 0 Mucci (1983) extrapolation are reported.
 */
export function computeValidityWarnings(conditions: Conditions, options: EngineOptions, nutrients?: Nutrients): string[] {
  const T = conditions.temperature;
  const S = conditions.salinity;
  const P = conditions.pressure ?? 0;
  const out: string[] = [];
  const freshwater = options.k1k2 === 'millero1979_freshwater';
  if (freshwater) {
    if (S !== 0) {
      out.push(
        `The Millero (1979) freshwater K1, K2 option requires S = 0; S = ${fmt(S)} was given and all constants and ` +
          'salinity-derived totals are evaluated at S = 0 (as in CO2SYS).',
      );
    }
    // Only temperature matters here: every salinity-dependent formula is evaluated at S = 0.
    for (const r of [K1K2_VALIDITY.millero1979_freshwater, K0_VALIDITY, VAPOUR_PRESSURE_VALIDITY]) check(r, T, 0, out, false);
    // Ω: the Mucci (1983) Ksp is evaluated at S = 0, below its fitted salinity range (S 5–44).
    check(MUCCI_VALIDITY, T, 0, out);
    return out;
  }
  const resolved = resolveSeacarbOptions(options, T, S);
  check(K1K2_VALIDITY[resolved.k1k2], T, S, out);
  const ks = KSO4_VALIDITY[resolved.kso4];
  if (ks) check(ks, T, S, out);
  const kf = KF_VALIDITY[resolved.kf];
  if (kf) check(kf, T, S, out);
  for (const r of OTHER_VALIDITY) check(r, T, S, out);
  if (nutrients) {
    for (const { key, range } of NUTRIENT_VALIDITY) {
      const v = nutrients[key];
      if (typeof v === 'number' && v > 0) check(range, T, S, out);
    }
  }
  if (P > 0 && (S < 30 || S > 40)) {
    out.push(
      `Pressure corrections (Millero 1995) have no salinity dependence and assume S ≈ 35; S = ${fmt(S)} at ` +
        `P = ${fmt(P)} dbar adds uncertainty.`,
    );
  }
  if (P > 11000) {
    out.push(`P = ${fmt(P)} dbar exceeds the deepest ocean (≈ 11 000 dbar); pressure corrections are extrapolated.`);
  }
  return out;
}
