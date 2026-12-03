/**
 * Input validation, unit conversion and assembly of the public CarbonateState from a core solution.
 * Shared by the public API (index.ts) and uncertainty propagation.
 */
import { computeBuffers } from './buffers';
import { getKSet, type KSet } from './constants';
import { K1K2_PYCO2SYS_NUMBER, SEACARB_K1K2_X_RANGE, type NativeScale } from './constants/carbonic';
import { SEACARB_KF_X_RANGE } from './constants/fluoride';
import { alkalinityParts, type CoreSolution, type NutrientTotals } from './solve';
import type {
  CarbonateState,
  Conditions,
  Constants,
  EngineOptions,
  KFOption,
  KSO4Option,
  Nutrients,
  PHScale,
  TotalBoronOption,
} from './types';
import { computeValidityWarnings } from './validity';

const KSO4_OPTIONS: readonly KSO4Option[] = ['dickson1990', 'khoo1977', 'waters_millero2013'];
const KF_OPTIONS: readonly KFOption[] = ['dickson_riley1979', 'perez_fraga1987', 'seacarb_auto'];
const BORON_OPTIONS: readonly TotalBoronOption[] = ['uppstrom1974', 'lee2010', 'kulinski2018'];
const SCALES: readonly PHScale[] = ['total', 'seawater', 'free', 'nbs'];

/**
 * Conditions the engine accepts (outside them it throws). Temperature: above −50 °C and at most 60 °C, the widest
 * published K1, K2 range (0–50 °C) plus a margin; this also keeps the Weiss & Price (1980) water vapour pressure far
 * below 1 atm (it reaches 1 atm near 100 °C, where xCO2 would become infinite or negative). Salinity: 0 to 100, the
 * widest published K1, K2 range (Papadimitriou et al. 2018, S 33–100); the ionic-strength expression used by several
 * constants, 19.924 S/(1000 − 1.005 S), is singular near S = 995. Hydrostatic pressure: ≥ 0 dbar.
 * Inside these limits the published validity range of each formulation is still checked, as warnings.
 */
export const CONDITION_LIMITS = {
  /** °C, exclusive */
  temperatureMin: -50,
  /** °C, inclusive */
  temperatureMax: 60,
  salinityMin: 0,
  salinityMax: 100,
} as const;

/** Throws a clear error for an unknown option value. */
export function validateOptions(options: EngineOptions): void {
  if (!options || typeof options !== 'object') throw new Error('Engine options are required.');
  if (!Object.prototype.hasOwnProperty.call(K1K2_PYCO2SYS_NUMBER, options.k1k2)) {
    throw new Error(`Unknown K1K2 option "${String(options.k1k2)}".`);
  }
  if (!KSO4_OPTIONS.includes(options.kso4)) throw new Error(`Unknown KSO4 option "${String(options.kso4)}".`);
  if (!KF_OPTIONS.includes(options.kf)) throw new Error(`Unknown KF option "${String(options.kf)}".`);
  if (!BORON_OPTIONS.includes(options.totalBoron)) {
    throw new Error(`Unknown total boron option "${String(options.totalBoron)}".`);
  }
  if (!SCALES.includes(options.pHScale)) throw new Error(`Unknown pH scale "${String(options.pHScale)}".`);
}

/** Validates T, S, P against CONDITION_LIMITS and fills the default pressure (0 dbar). */
export function validateConditions(c: Conditions, label = 'input'): Required<Conditions> {
  const T = c.temperature;
  const S = c.salinity;
  const P = c.pressure ?? 0;
  const L = CONDITION_LIMITS;
  if (!Number.isFinite(T)) throw new Error(`${label} temperature must be a finite number (°C), got ${T}.`);
  if (!Number.isFinite(S)) throw new Error(`${label} salinity must be a finite number, got ${S}.`);
  if (!Number.isFinite(P)) throw new Error(`${label} pressure must be a finite number (dbar), got ${P}.`);
  if (T <= L.temperatureMin || T > L.temperatureMax) {
    throw new Error(
      `${label} temperature ${T} °C is outside the accepted range (above ${L.temperatureMin} °C, at most ` +
        `${L.temperatureMax} °C: the widest published K1, K2 range, 0–50 °C, plus a margin).`,
    );
  }
  if (S < L.salinityMin) throw new Error(`${label} salinity cannot be negative (got ${S}).`);
  if (S > L.salinityMax) {
    throw new Error(
      `${label} salinity ${S} is above the accepted maximum of ${L.salinityMax} (the widest published K1, K2 range, ` +
        'Papadimitriou et al. 2018, ends at S = 100).',
    );
  }
  if (P < 0) throw new Error(`${label} hydrostatic pressure cannot be negative (got ${P} dbar; 0 = sea surface).`);
  return { temperature: T, salinity: S, pressure: P };
}

const NUTRIENT_KEYS = [
  'totalPhosphate',
  'totalSilicate',
  'totalAmmonia',
  'totalSulfide',
  'totalCalcium',
  'totalBorate',
  'totalFluoride',
  'totalSulfate',
] as const;

/** Validates nutrient totals and overrides (µmol/kg): finite and ≥ 0 when given. */
export function validateNutrients(n: Nutrients | undefined): Nutrients {
  const out: Nutrients = {};
  if (!n) return out;
  for (const key of NUTRIENT_KEYS) {
    const v = n[key];
    if (v == null) continue;
    if (!Number.isFinite(v) || v < 0) throw new Error(`${key} must be a finite number ≥ 0 µmol/kg (got ${v}).`);
    out[key] = v;
  }
  return out;
}

/** Nutrient totals in mol/kg. The freshwater option ignores them (CO2SYS convention). */
export function nutrientTotals(n: Nutrients, freshwater: boolean): NutrientTotals {
  if (freshwater) return { TP: 0, TSi: 0, TNH4: 0, TH2S: 0 };
  return {
    TP: (n.totalPhosphate ?? 0) * 1e-6,
    TSi: (n.totalSilicate ?? 0) * 1e-6,
    TNH4: (n.totalAmmonia ?? 0) * 1e-6,
    TH2S: (n.totalSulfide ?? 0) * 1e-6,
  };
}

function micro(v: number | undefined): number | undefined {
  return v === undefined ? undefined : v * 1e-6;
}

/** Cached constants for these conditions, options and salt overrides. */
export function kSetFor(c: Required<Conditions>, options: EngineOptions, n: Nutrients): KSet {
  return getKSet(
    c.temperature,
    c.salinity,
    c.pressure,
    options,
    micro(n.totalBorate),
    micro(n.totalFluoride),
    micro(n.totalSulfate),
    micro(n.totalCalcium),
  );
}

/** Public Constants view of an internal constant set (totals in mol/kg). */
export function publicConstants(K: KSet, n: NutrientTotals): Constants {
  return {
    scale: K.scale,
    K0: K.K0,
    K1: K.K1,
    K2: K.K2,
    KB: K.KB,
    KW: K.KW,
    KP1: K.KP1,
    KP2: K.KP2,
    KP3: K.KP3,
    KSi: K.KSi,
    KNH4: K.KNH4,
    KH2S: K.KH2S,
    KSO4: K.KSO4,
    KF: K.KF,
    KspCalcite: K.KspCa,
    KspAragonite: K.KspAr,
    fugacityFactor: K.fugFac,
    vpFactor: K.vpFac,
    freeToTotal: K.freeToTotal,
    seawaterToTotal: K.seawaterToTotal,
    fH: K.fH,
    totals: {
      borate: K.TB,
      fluoride: K.TF,
      sulfate: K.TSO4,
      phosphate: n.TP,
      silicate: n.TSi,
      ammonia: n.TNH4,
      sulfide: n.TH2S,
      calcium: K.TCa,
    },
  };
}

function fmt(x: number): string {
  return Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(6)));
}

const FIT_TEXT: Record<NativeScale, string> = {
  total: 'its total-scale fit',
  free: 'its free-scale fit',
  seawater: 'its seawater-scale fit',
  nbs: 'its NBS-scale fit',
};

/** How seacarb 3.4.3 picks the "m10"/"w14" fit (for the notes below). */
const SEACARB_FIT_RULE =
  'seacarb uses the seawater-scale fit when P > 0 or on the seawater scale, otherwise the fit published on the ' +
  'requested total or free scale';

/** Stable prefixes of the notes produced by seacarbNotes() (informational, not validity warnings). */
export const CONSTANT_CHOICE_NOTE_PREFIXES = [
  'K1, K2: the seacarb default (k1k2 = "x") resolves to',
  'KF: the seacarb default (kf = "x") resolves to',
  'K1, K2: Millero (2010) ("m10") as seacarb evaluates it',
  'K1, K2: Waters et al. (2014) ("w14") as seacarb evaluates it',
] as const;

/**
 * True for a message that only says which formulation a seacarb option uses at the conditions (see seacarbNotes),
 * as opposed to a warning (validity range, fH, Ω caveat). Lets a UI show these notes without a warning style.
 */
export function isConstantChoiceNote(message: string): boolean {
  return CONSTANT_CHOICE_NOTE_PREFIXES.some((p) => message.startsWith(p));
}

/** Notes saying which formulation the seacarb options use at these conditions (K is the evaluated constant set). */
function seacarbNotes(c: Required<Conditions>, options: EngineOptions, K: KSet): string[] {
  const out: string[] = [];
  const T = c.temperature;
  const S = K.salinity;
  const at = `at T = ${fmt(T)} °C, S = ${fmt(S)}, P = ${fmt(c.pressure)} dbar`;
  const outside = (r: { tMin: number; tMax: number; sMin: number; sMax: number }): string => {
    const why: string[] = [];
    if (T < r.tMin || T > r.tMax) why.push(`T is outside ${fmt(r.tMin)}–${fmt(r.tMax)} °C`);
    if (S < r.sMin || S > r.sMax) why.push(`S is outside ${fmt(r.sMin)}–${fmt(r.sMax)}`);
    return why.join(' and ');
  };
  if (options.k1k2 === 'seacarb_auto') {
    const r = SEACARB_K1K2_X_RANGE;
    if (K.k1k2 === 'lueker2000') {
      out.push(
        `K1, K2: the seacarb default (k1k2 = "x") resolves to Lueker et al. (2000) ${at} (seacarb uses it for ` +
          `${fmt(r.tMin)} ≤ T ≤ ${fmt(r.tMax)} °C and ${fmt(r.sMin)} ≤ S ≤ ${fmt(r.sMax)}, Waters et al. 2014 otherwise).`,
      );
    } else {
      out.push(
        `K1, K2: the seacarb default (k1k2 = "x") resolves to Waters et al. (2014) as seacarb evaluates it ("w14", ` +
          `${FIT_TEXT[K.carbonicFitScale]}) ${at}, because ${outside(r)}, where seacarb switches away from ` +
          `Lueker et al. (2000); ${SEACARB_FIT_RULE}.`,
      );
    }
  } else if (options.k1k2 === 'millero2010_seacarb' || options.k1k2 === 'waters2014_seacarb') {
    const name = options.k1k2 === 'millero2010_seacarb' ? 'Millero (2010) ("m10")' : 'Waters et al. (2014) ("w14")';
    out.push(
      `K1, K2: ${name} as seacarb evaluates it uses ${FIT_TEXT[K.carbonicFitScale]} ${at}; ${SEACARB_FIT_RULE}` +
        (options.pHScale === 'nbs' ? ' (seacarb has no NBS scale; the seawater-scale fit is used).' : '.'),
    );
  }
  if (options.kf === 'seacarb_auto') {
    const r = SEACARB_KF_X_RANGE;
    if (K.kf === 'perez_fraga1987') {
      out.push(
        `KF: the seacarb default (kf = "x") resolves to Perez & Fraga (1987) ${at} (seacarb uses it for ` +
          `${fmt(r.tMin)} ≤ T ≤ ${fmt(r.tMax)} °C and ${fmt(r.sMin)} ≤ S ≤ ${fmt(r.sMax)}, Dickson & Riley 1979 otherwise).`,
      );
    } else {
      out.push(
        `KF: the seacarb default (kf = "x") resolves to Dickson & Riley (1979) ${at}, because ${outside(r)}, ` +
          'where seacarb switches away from Perez & Fraga (1987).',
      );
    }
  }
  return out;
}

/** The S below which salinity-derived calcium is flagged (river calcium is ignored). */
const LOW_SALINITY_CALCIUM = 5;

/**
 * Warnings attached to every state: validity ranges of the constants actually evaluated, which formulation the
 * seacarb options use here, and caveats on fH (NBS activity coefficient) and on Ω in fresh and nearly fresh water.
 */
export function stateWarnings(c: Required<Conditions>, options: EngineOptions, n: Nutrients, K: KSet): string[] {
  const w = computeValidityWarnings(c, options, n);
  w.push(...seacarbNotes(c, options, K));
  if (K.freshwater) {
    const ignored = (['totalPhosphate', 'totalSilicate', 'totalAmmonia', 'totalSulfide'] as const).filter(
      (k) => (n[k] ?? 0) > 0,
    );
    if (ignored.length > 0) {
      w.push(
        `The Millero (1979) freshwater option has no phosphate, silicate, ammonia or sulfide equilibria; ` +
          `${ignored.join(', ')} ${ignored.length > 1 ? 'are' : 'is'} ignored (as in CO2SYS/PyCO2SYS).`,
      );
    }
    // Ω: Mucci (1983) at S = 0 is the thermodynamic (activity-based) Ksp of pure water (Plummer & Busenberg 1982).
    if (K.TCa === 0) {
      w.push(
        'Ω = 0 because total calcium is 0: the freshwater option derives calcium from S = 0 unless totalCalcium is ' +
          'given. Even with a measured calcium, Ω would be a concentration product divided by the activity-based Ksp ' +
          'of pure water (activity coefficients not applied).',
      );
    } else {
      w.push(
        'Ω with the freshwater option divides the concentration product [Ca2+][CO3 2−] by the Mucci (1983) Ksp ' +
          'evaluated at S = 0, which is the thermodynamic (activity-based) solubility product of pure water. Activity ' +
          'coefficients are not applied, so Ω is overestimated by the factor 1/(γ(Ca2+)·γ(CO3 2−)), which depends on ' +
          'the ionic strength and composition of the water.',
      );
    }
    return w;
  }
  if (n.totalCalcium == null && c.salinity < LOW_SALINITY_CALCIUM) {
    w.push(
      `Calcium is derived from salinity with the seawater Ca/Cl ratio (Riley & Tongudai 1967): ` +
        `${fmt(Number((K.TCa * 1e6).toPrecision(4)))} µmol/kg at S = ${fmt(K.salinity)}. This ignores calcium ` +
        'carried by river water, so Ω is underestimated wherever the river supplies calcium; give totalCalcium if it ' +
        'was measured.',
    );
  }
  // fH (Takahashi et al. 1982) enters every result for NBS-native constants and NBS-scale pH values on any option
  // other than the freshwater one (where fH = 1), at any salinity.
  const fhText = `fH = ${K.fH.toFixed(3)} here, so pH(NBS) − pH(SWS) = −log10 fH = ${(-Math.log10(K.fH)).toFixed(3)}`;
  const extrapolation =
    'The Takahashi et al. (1982) relation was derived for open-ocean (GEOSECS) seawater; in brackish and fresh water ' +
    'it is an extrapolation (it does not tend to 1 as S → 0), and real NBS-calibrated electrodes add liquid-junction ' +
    'effects.';
  if (K.k1k2 === 'cai_wang1998') {
    w.push(
      'Cai & Wang (1998) K1 and K2 are published on the NBS scale and are converted with the apparent H+ activity ' +
        `coefficient fH of Takahashi et al. (1982) whatever pH scale is chosen, so every result depends on fH ` +
        `(${fhText}). ${extrapolation} For pH-based estuarine work, the seawater-scale fits of Millero (2010) or ` +
        'Waters et al. (2014) avoid this dependence.',
    );
  } else if (options.pHScale === 'nbs') {
    w.push(
      `pH values on the NBS scale rely on the apparent H+ activity coefficient fH of Takahashi et al. (1982) ` +
        `(${fhText}). ${extrapolation}`,
    );
  }
  return w;
}

/** Assemble the full public state (API units) from a core solution (internal units). */
export function buildState(
  core: CoreSolution,
  K: KSet,
  n: NutrientTotals,
  conditions: Required<Conditions>,
  options: EngineOptions,
  warnings: string[],
  exactInputs?: { alkalinity?: number; dic?: number },
): CarbonateState {
  const pH = core.pH;
  const pHTotal = pH - Math.log10(K.toTotal);
  const pHSeawater = pHTotal + Math.log10(K.seawaterToTotal);
  const pHFree = pHTotal + Math.log10(K.freeToTotal);
  const pHNBS = pHTotal + Math.log10(K.seawaterToTotal / K.fH);
  const parts = alkalinityParts(core.h, core.HCO3, core.CO3, K, n);
  const buffers = computeBuffers(core.h, core.DIC, K, n);
  const pCO2 = core.pCO2 * 1e6;
  return {
    conditions: { ...conditions },
    options: { ...options },
    alkalinity: exactInputs?.alkalinity ?? core.TA * 1e6,
    dic: exactInputs?.dic ?? core.DIC * 1e6,
    pH,
    pHTotal: K.scale === 'total' ? pH : pHTotal,
    pHSeawater: K.scale === 'seawater' ? pH : pHSeawater,
    pHFree: K.scale === 'free' ? pH : pHFree,
    pHNBS: K.scale === 'nbs' ? pH : pHNBS,
    pCO2,
    fCO2: core.fCO2 * 1e6,
    xCO2: pCO2 / K.vpFac,
    CO2: core.CO2 * 1e6,
    HCO3: core.HCO3 * 1e6,
    CO3: core.CO3 * 1e6,
    saturationCalcite: (core.CO3 * K.TCa) / K.KspCa,
    saturationAragonite: (core.CO3 * K.TCa) / K.KspAr,
    alkalinityParts: {
      carbonate: parts.carbonate * 1e6,
      borate: parts.borate * 1e6,
      hydroxide: parts.hydroxide * 1e6,
      phosphate: parts.phosphate * 1e6,
      silicate: parts.silicate * 1e6,
      ammonia: parts.ammonia * 1e6,
      sulfide: parts.sulfide * 1e6,
      hydrogenFree: parts.hydrogenFree * 1e6,
      bisulfate: parts.bisulfate * 1e6,
      hydrogenFluoride: parts.hydrogenFluoride * 1e6,
    },
    buffers,
    constants: publicConstants(K, n),
    totals: {
      borate: K.TB * 1e6,
      fluoride: K.TF * 1e6,
      sulfate: K.TSO4 * 1e6,
      phosphate: n.TP * 1e6,
      silicate: n.TSi * 1e6,
      ammonia: n.TNH4 * 1e6,
      sulfide: n.TH2S * 1e6,
      calcium: K.TCa * 1e6,
    },
    warnings,
  };
}
