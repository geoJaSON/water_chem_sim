/**
 * Public types for the carbonate-system engine.
 *
 * Conventions (identical to CO2SYS / PyCO2SYS so results can be compared directly):
 *  - Concentrations are in µmol/kg of seawater unless a name says otherwise.
 *  - Equilibrium constants are in mol/kg-SW, on the pH scale named by EngineOptions.pHScale
 *    (except KSO4 and KF, which are always reported on the free scale).
 *  - Temperature in °C, practical salinity (PSS-78), pressure in dbar of hydrostatic
 *    pressure (0 at the sea surface; atmospheric pressure is NOT included).
 *  - pCO2 and fCO2 in µatm; xCO2 in µmol/mol (ppm) of dry air at 1 atm total pressure.
 */

/** pH scales supported. */
export type PHScale = 'total' | 'seawater' | 'free' | 'nbs';

/**
 * Carbonic-acid dissociation constant sets.
 * The PyCO2SYS `opt_k_carbonic` number is given in each comment ("—" = no PyCO2SYS equivalent).
 * GEOSECS options 6 and 7 are deliberately not supported (obsolete; they change many other constants).
 *
 * The last three options reproduce seacarb 3.4.3 (`K1()`, `K2()`) rather than CO2SYS/PyCO2SYS:
 *  - 'millero2010_seacarb' / 'waters2014_seacarb' = seacarb k1k2 "m10" / "w14": the seawater-scale fit when the
 *    hydrostatic pressure is > 0 or the pH scale is the seawater scale, otherwise the separately published fit on the
 *    requested total or free scale (on the NBS scale, which seacarb does not offer, the seawater-scale fit);
 *  - 'seacarb_auto' = seacarb k1k2 "x" (its default): Lueker et al. (2000) for 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43,
 *    otherwise 'waters2014_seacarb'. `resolveOptions()` and the state warnings tell which one applies.
 */
export type K1K2Option =
  | 'roy1993' // 1  Roy et al. (1993)
  | 'goyet_poisson1989' // 2  Goyet & Poisson (1989)
  | 'hansson_dm87' // 3  Hansson (1973) refit by Dickson & Millero (1987)
  | 'mehrbach_dm87' // 4  Mehrbach et al. (1973) refit by Dickson & Millero (1987)
  | 'hansson_mehrbach_dm87' // 5  Hansson + Mehrbach combined refit by Dickson & Millero (1987)
  | 'millero1979_freshwater' // 8  Millero (1979), pure water (salinity must be 0)
  | 'cai_wang1998' // 9  Cai & Wang (1998), estuarine
  | 'lueker2000' // 10 Lueker et al. (2000)
  | 'mojica_prieto_millero2002' // 11 Mojica Prieto & Millero (2002)
  | 'millero2002' // 12 Millero et al. (2002)
  | 'millero2006' // 13 Millero et al. (2006)
  | 'millero2010' // 14 Millero (2010), seawater-scale fit converted (CO2SYS/PyCO2SYS)
  | 'waters2014' // 15 Waters, Millero & Woosley (2014), seawater-scale fit converted (CO2SYS/PyCO2SYS)
  | 'sulpis2020' // 16 Sulpis et al. (2020)
  | 'schockman_byrne2021' // 17 Schockman & Byrne (2021) K2 with Waters et al. (2014) K1
  | 'papadimitriou2018' // 18 Papadimitriou et al. (2018), sea-ice brines
  | 'millero2010_seacarb' // —  Millero (2010) as seacarb 3.4.3 k1k2 = "m10"
  | 'waters2014_seacarb' // —  Waters, Millero & Woosley (2014) as seacarb 3.4.3 k1k2 = "w14"
  | 'seacarb_auto'; // —  seacarb 3.4.3 default k1k2 = "x" (Lueker 2000 inside its range, else waters2014_seacarb)

/** Bisulfate dissociation constant (PyCO2SYS opt_k_bisulfate 1, 2, 3). */
export type KSO4Option = 'dickson1990' | 'khoo1977' | 'waters_millero2013';

/**
 * Hydrogen fluoride dissociation constant (PyCO2SYS opt_k_fluoride 1, 2; 'seacarb_auto' has no PyCO2SYS equivalent).
 * 'seacarb_auto' = seacarb 3.4.3 kf = "x" (its default): Perez & Fraga (1987) for 10 ≤ T ≤ 33 °C and 10 ≤ S ≤ 40,
 * otherwise Dickson & Riley (1979).
 */
export type KFOption = 'dickson_riley1979' | 'perez_fraga1987' | 'seacarb_auto';

/** Total borate : salinity relationship (PyCO2SYS opt_total_borate 1, 2, 3). */
export type TotalBoronOption = 'uppstrom1974' | 'lee2010' | 'kulinski2018';

export interface EngineOptions {
  k1k2: K1K2Option;
  kso4: KSO4Option;
  kf: KFOption;
  totalBoron: TotalBoronOption;
  /** Scale of an input pH, of the `pH` output and of the reported constants. */
  pHScale: PHScale;
}

/**
 * Default = seacarb 3.4.3's defaults with their temperature- and salinity-dependent switching (k1k2 = "x",
 * kf = "x", ks = "d", b = "u74", pHscale = "T"), the team's R workflow: K1, K2 of Lueker et al. (2000) for
 * 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43, otherwise Waters et al. (2014) as seacarb evaluates it; KF of Perez & Fraga (1987)
 * for 10 ≤ T ≤ 33 °C and 10 ≤ S ≤ 40, otherwise Dickson & Riley (1979). Equal to the first preset ('seacarb_default')
 * in src/engine/presets.ts, where the other named presets live.
 */
export const DEFAULT_OPTIONS: EngineOptions = {
  k1k2: 'seacarb_auto',
  kso4: 'dickson1990',
  kf: 'seacarb_auto',
  totalBoron: 'uppstrom1974',
  pHScale: 'total',
};

/** Physical conditions at which constants are evaluated. */
export interface Conditions {
  /** °C */
  temperature: number;
  /** practical salinity */
  salinity: number;
  /** hydrostatic pressure, dbar (default 0) */
  pressure?: number;
}

/**
 * Totals of non-carbonate acid-base systems, µmol/kg.
 * Salinity-derived totals (borate, fluoride, sulfate, calcium) are computed from salinity unless overridden.
 */
export interface Nutrients {
  totalPhosphate?: number;
  totalSilicate?: number;
  totalAmmonia?: number;
  totalSulfide?: number;
  /** Override total calcium (µmol/kg). Default: Riley & Tongudai (1967) from salinity. */
  totalCalcium?: number;
  /** Overrides, rarely needed (µmol/kg). */
  totalBorate?: number;
  totalFluoride?: number;
  totalSulfate?: number;
}

/** Fully resolved totals in mol/kg (internal) – reported back in µmol/kg in results. */
export interface Totals {
  borate: number;
  fluoride: number;
  sulfate: number;
  phosphate: number;
  silicate: number;
  ammonia: number;
  sulfide: number;
  calcium: number;
}

/**
 * Equilibrium constants, mol/kg-SW, at given conditions.
 * Acid-base constants are on `scale`; KSO4 and KF are on the free scale.
 */
export interface Constants {
  scale: PHScale;
  /** CO2 solubility K0, mol/(kg·atm), Weiss (1974) */
  K0: number;
  K1: number;
  K2: number;
  KB: number;
  KW: number;
  KP1: number;
  KP2: number;
  KP3: number;
  KSi: number;
  KNH4: number;
  KH2S: number;
  /** free scale */
  KSO4: number;
  /** free scale */
  KF: number;
  /** calcite solubility product, (mol/kg)^2 */
  KspCalcite: number;
  /** aragonite solubility product, (mol/kg)^2 */
  KspAragonite: number;
  /** fCO2 = pCO2 * fugacityFactor (Weiss 1974), at 1 atm total pressure */
  fugacityFactor: number;
  /**
   * xCO2(dry, ppm) = pCO2 / vpFactor with vpFactor = P_atm − pH2O in atm (Weiss & Price 1980 vapour pressure);
   * the engine evaluates it at P_atm = 1 atm, so vpFactor = 1 − pH2O.
   */
  vpFactor: number;
  /** pH-scale conversion factors at these conditions: multiply [H+] on scale A by factor to get scale B */
  freeToTotal: number;
  seawaterToTotal: number;
  /** NBS activity coefficient fH (Takahashi et al. 1982): pH_NBS = pH_SWS - log10(fH) */
  fH: number;
  /** total salts (mol/kg) used with these constants */
  totals: Totals;
}

/** Which measurable parameter a value represents. */
export type ParamType = 'alkalinity' | 'dic' | 'pH' | 'pCO2' | 'fCO2';

export interface ParamValue {
  type: ParamType;
  /** µmol/kg for alkalinity/dic, µatm for pCO2/fCO2, pH on options.pHScale */
  value: number;
}

export interface SystemInput extends Conditions, Nutrients {
  par1: ParamValue;
  par2: ParamValue;
  /** Optional output conditions (e.g., lab pH at 25 °C -> in situ). TA, DIC and totals are conserved. */
  output?: Conditions;
}

/** Contributions to total alkalinity, µmol/kg (sum of the positive minus the negative terms equals TA). */
export interface AlkalinityParts {
  carbonate: number; // HCO3- + 2 CO3--
  borate: number;
  hydroxide: number;
  phosphate: number; // HPO4-- + 2 PO4--- - H3PO4
  silicate: number;
  ammonia: number;
  sulfide: number;
  hydrogenFree: number; // subtracted
  bisulfate: number; // HSO4-, subtracted
  hydrogenFluoride: number; // HF, subtracted
}

/** Buffer factors (all evaluated with every alkalinity contributor included). */
export interface BufferFactors {
  /** Revelle factor (∂ln pCO2 / ∂ln DIC) at constant TA */
  revelleFactor: number;
  /** Egleston et al. (2010) buffer factors, µmol/kg */
  gammaDIC: number;
  betaDIC: number;
  omegaDIC: number;
  gammaAlk: number;
  betaAlk: number;
  omegaAlk: number;
  /** Humphreys et al. (2018): (∂TA/∂DIC) at constant pCO2 */
  isocapnicQuotient: number;
  /** Frankignoulle et al. (1994): mol CO2 released per mol CaCO3 precipitated at constant pCO2 = 2/Q - 1 */
  psi: number;
  /** (∂DIC/∂TA) at constant pCO2 = 1/isocapnicQuotient */
  dDICdTA_isocapnic: number;
}

/** Full solution at one set of conditions. */
export interface CarbonateState {
  conditions: Required<Conditions>;
  options: EngineOptions;
  alkalinity: number;
  dic: number;
  /** pH on options.pHScale */
  pH: number;
  pHTotal: number;
  pHSeawater: number;
  pHFree: number;
  pHNBS: number;
  pCO2: number;
  fCO2: number;
  xCO2: number;
  /** CO2* = CO2(aq) + H2CO3, µmol/kg */
  CO2: number;
  HCO3: number;
  CO3: number;
  saturationCalcite: number;
  saturationAragonite: number;
  alkalinityParts: AlkalinityParts;
  buffers: BufferFactors;
  constants: Constants;
  /** Totals actually used, µmol/kg */
  totals: Totals;
  /** Messages about inputs outside the published validity range of the chosen constants, etc. */
  warnings: string[];
}

export interface SystemResult {
  input: CarbonateState;
  /** Present when SystemInput.output was given. */
  output?: CarbonateState;
}

/** Standard uncertainties for propagation (Orr et al. 2018 defaults). */
export interface UncertaintySpec {
  /** absolute standard uncertainty of par1 / par2 in their own units */
  par1?: number;
  par2?: number;
  /** absolute uncertainty of pK values (pK0, pK1, pK2, pKB, pKW, pKspCa, pKspAr) */
  pK0?: number;
  pK1?: number;
  pK2?: number;
  pKB?: number;
  pKW?: number;
  pKspCalcite?: number;
  pKspAragonite?: number;
  /** relative standard uncertainty of total borate (fraction, e.g. 0.02) */
  totalBorateRel?: number;
  temperature?: number;
  salinity?: number;
}

export const ORR2018_UNCERTAINTIES: Required<Omit<UncertaintySpec, 'par1' | 'par2' | 'temperature' | 'salinity'>> = {
  pK0: 0.002,
  pK1: 0.0075,
  pK2: 0.015,
  pKB: 0.01,
  pKW: 0.01,
  pKspCalcite: 0.02,
  pKspAragonite: 0.02,
  totalBorateRel: 0.02,
};

export type UncertaintyResult = Record<string, { value: number; total: number; components: Record<string, number> }>;
