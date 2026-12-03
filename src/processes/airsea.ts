/**
 * Air–sea gas exchange: Schmidt numbers, gas-transfer velocities, CO₂ (and O₂) fluxes, equilibrium helpers and the
 * CO₂ equilibration timescale.
 *
 * Units: k in cm h⁻¹ (literature convention) and m d⁻¹ (models; 1 cm h⁻¹ = 0.24 m d⁻¹); fluxes in mmol m⁻² d⁻¹,
 * POSITIVE INTO THE WATER (docs/ARCHITECTURE.md); fCO₂/pCO₂ in µatm; concentrations µmol kg⁻¹.
 *
 *   F = k · K₀ · ρ · (fCO₂,air − fCO₂,water)        (bulk formula, e.g. Wanninkhof 2014; K₀ of Weiss 1974)
 *
 * with K₀ (mol kg⁻¹ atm⁻¹) and the water fCO₂ from the engine (fCO₂,water = [CO₂*]/K₀), ρ from EOS-80 (engine), and
 * fCO₂,air = pCO₂,air · f(P), where pCO₂,air = xCO₂ · (P − pH₂O) (engine.atmosphericPCO2; Weiss & Price 1980) and the
 * Weiss (1974) fugacity factor at total pressure P atm is f(P) = exp[(B + 2δ)·P/(RT)] = f(1 atm)^P (exact for the
 * Weiss form; f(1 atm) is the engine's constant). Sanity value (synthesis B1, unit test E22): k = 10 cm h⁻¹,
 * K₀ = 0.03, ΔfCO₂ = 100 µatm, ρ = 1025 → 7.38 mmol m⁻² d⁻¹.
 *
 * The engine is used only through src/engine/index.ts.
 */
import {
  atmosphericPCO2,
  dicAtPCO2,
  getConstants,
  seawaterDensity,
  type Conditions,
  type Constants,
  type EngineOptions,
} from '../engine';
import { chemistry, engineConditions, engineNutrients, fastChemistry, type WaterState } from './state';

/** Atmospheric forcing: dry-air CO₂ mole fraction (ppm) and barometric pressure (atm). */
export interface Atmosphere {
  xCO2: number;
  pressureAtm: number;
}

/** 1 cm h⁻¹ in m d⁻¹. */
export const CM_PER_HOUR_TO_M_PER_DAY = 0.24;

// ---------------------------------------------------------------------------------------------------------------
// Schmidt numbers
// ---------------------------------------------------------------------------------------------------------------

/**
 * Fourth-order fits Sc = A + B t + C t² + D t³ + E t⁴ (t in °C, −2 to 40 °C) of Wanninkhof (2014), Limnol.
 * Oceanogr.: Methods 12:351–362, Table 1. CO₂ seawater (S = 35): Sc(20 °C) = 668; CO₂ freshwater: Sc(20 °C) ≈ 600;
 * O₂ seawater: Sc(20 °C) = 568.
 * Verification status: the seawater CO₂ coefficients and the 668 check value were cross-checked against the
 * mocsy/MEDUSA code (which cites Wanninkhof 2014); the freshwater CO₂ and seawater O₂ coefficients are transcribed
 * from Table 1 and reproduce its 20 °C values (600, 568), but were not re-checked digit by digit against the paper
 * here (publisher page not accessible from this build environment).
 */
export const W14_SCHMIDT = {
  co2Seawater: [2116.8, -136.25, 4.7353, -0.092307, 0.0007555],
  co2Freshwater: [1923.6, -125.06, 4.3773, -0.085681, 0.00070284],
  o2Seawater: [1920.4, -135.6, 5.2122, -0.10939, 0.00093777],
} as const;

function poly4(c: readonly number[], t: number): number {
  return c[0] + t * (c[1] + t * (c[2] + t * (c[3] + t * c[4])));
}

/**
 * Schmidt number of CO₂ at temperature T (°C) and salinity S: linear interpolation in S between the Wanninkhof
 * (2014) freshwater (S = 0) and seawater (S = 35) fits, the practice of Borges et al. (2004, Estuaries 27:593–603,
 * p.597, there with the Wanninkhof 1992 fits). Extrapolated linearly above S = 35.
 */
export function schmidtCO2(temperature: number, salinity: number): number {
  const sw = poly4(W14_SCHMIDT.co2Seawater, temperature);
  const fw = poly4(W14_SCHMIDT.co2Freshwater, temperature);
  return fw + ((sw - fw) * salinity) / 35;
}

/** Schmidt number of O₂ in seawater (S = 35), Wanninkhof (2014) Table 1. */
export function schmidtO2Seawater(temperature: number): number {
  return poly4(W14_SCHMIDT.o2Seawater, temperature);
}

// ---------------------------------------------------------------------------------------------------------------
// Gas-transfer velocity
// ---------------------------------------------------------------------------------------------------------------

export type GasTransferMethod =
  | 'wanninkhof2014'
  | 'wanninkhof1992'
  | 'wanninkhof1992_longterm'
  | 'nightingale2000'
  | 'ho2006'
  | 'raymond_cole2001'
  | 'cole_caraco1998'
  | 'borges2004'
  | 'fixed';

export interface GasTransferOptions {
  method: GasTransferMethod;
  /** n in k = k_ref·(Sc/Sc_ref)^(−n); default per method (GAS_TRANSFER_METHODS[method].defaultExponent) */
  schmidtExponent?: number;
  /** borges2004: depth-averaged water current speed, cm s⁻¹ */
  currentSpeed?: number;
  /** borges2004: water depth, m (models pass the box depth when this is omitted) */
  depth?: number;
  /** fixed: transfer velocity normalised to Sc = 600, cm h⁻¹ */
  k600?: number;
}

export interface GasTransferMethodInfo {
  id: GasTransferMethod;
  label: string;
  /** Schmidt number the parameterisation is normalised to */
  referenceSc: 600 | 660;
  defaultExponent: number;
  /** formula as published (U = U₁₀ in m s⁻¹, k in cm h⁻¹) */
  formula: string;
  reference: string;
  environment: string;
  /** how the coefficients in this code were checked */
  verification: string;
  /** k at the reference Schmidt number, cm h⁻¹ */
  kRef(windSpeed: number, o: GasTransferOptions): number;
}

const STANDARD_FORM = 'Standard published form, widely reproduced; not re-checked against the original paper in this build.';

export const GAS_TRANSFER_METHODS: Readonly<Record<GasTransferMethod, GasTransferMethodInfo>> = {
  wanninkhof2014: {
    id: 'wanninkhof2014',
    verification: STANDARD_FORM,
    label: 'Wanninkhof (2014), ocean',
    referenceSc: 660,
    defaultExponent: 0.5,
    formula: 'k = 0.251 ⟨U₁₀²⟩ (Sc/660)^−0.5',
    reference:
      'Wanninkhof, R. (2014). Relationship between wind speed and gas exchange over the ocean revisited. Limnol. Oceanogr.: Methods 12:351–362.',
    environment:
      'Open ocean, U₁₀ ≈ 3–15 m s⁻¹. Formulated with the second moment of the wind: for averaged winds pass √⟨U²⟩.',
    kRef: (u) => 0.251 * u * u,
  },
  wanninkhof1992: {
    id: 'wanninkhof1992',
    verification: STANDARD_FORM,
    label: 'Wanninkhof (1992), short-term winds',
    referenceSc: 660,
    defaultExponent: 0.5,
    formula: 'k = 0.31 U₁₀² (Sc/660)^−0.5',
    reference:
      'Wanninkhof, R. (1992). Relationship between wind speed and gas exchange over the ocean. J. Geophys. Res. 97(C5):7373–7382.',
    environment: 'Ocean, steady or short-term (instantaneous) winds.',
    kRef: (u) => 0.31 * u * u,
  },
  wanninkhof1992_longterm: {
    id: 'wanninkhof1992_longterm',
    verification: STANDARD_FORM,
    label: 'Wanninkhof (1992), long-term average winds',
    referenceSc: 660,
    defaultExponent: 0.5,
    formula: 'k = 0.39 ⟨U₁₀⟩² (Sc/660)^−0.5',
    reference:
      'Wanninkhof, R. (1992). Relationship between wind speed and gas exchange over the ocean. J. Geophys. Res. 97(C5):7373–7382.',
    environment: 'Ocean, climatological (long-term averaged) winds.',
    kRef: (u) => 0.39 * u * u,
  },
  nightingale2000: {
    id: 'nightingale2000',
    verification: STANDARD_FORM,
    label: 'Nightingale et al. (2000), coastal/shelf sea',
    referenceSc: 600,
    defaultExponent: 0.5,
    formula: 'k₆₀₀ = 0.222 U₁₀² + 0.333 U₁₀',
    reference:
      'Nightingale, P.D., Malin, G., Law, C.S., Watson, A.J., Liss, P.S., Liddicoat, M.I., Boutin, J., Upstill-Goddard, R.C. (2000). In situ evaluation of air–sea gas exchange parameterizations using novel conservative and volatile tracers. Global Biogeochem. Cycles 14:373–387.',
    environment: 'Dual-tracer (³He/SF₆) experiments, North Sea and open ocean.',
    kRef: (u) => 0.222 * u * u + 0.333 * u,
  },
  ho2006: {
    id: 'ho2006',
    verification: STANDARD_FORM,
    label: 'Ho et al. (2006), Southern Ocean',
    referenceSc: 600,
    defaultExponent: 0.5,
    formula: 'k₆₀₀ = 0.266 U₁₀²',
    reference:
      'Ho, D.T., Law, C.S., Smith, M.J., Schlosser, P., Harvey, M., Hill, P. (2006). Measurements of air–sea gas exchange at high wind speeds in the Southern Ocean: implications for global parameterizations. Geophys. Res. Lett. 33:L16611.',
    environment: 'Dual-tracer experiment (SAGE), open ocean, winds up to ~16 m s⁻¹.',
    kRef: (u) => 0.266 * u * u,
  },
  raymond_cole2001: {
    id: 'raymond_cole2001',
    verification: 'Checked against the formula as quoted by Borges et al. (2004), Fig. 2 caption, p.596.',
    label: 'Raymond & Cole (2001), rivers and estuaries',
    referenceSc: 600,
    defaultExponent: 0.5,
    formula: 'k₆₀₀ = 1.91 exp(0.35 U₁₀)',
    reference:
      'Raymond, P.A., Cole, J.J. (2001). Gas exchange in rivers and estuaries: choosing a gas transfer velocity. Estuaries 24:312–317. (Formula as quoted by Borges et al. 2004, Fig. 2 caption, p.596.)',
    environment: 'Compilation of tracer and floating-dome k₆₀₀ in rivers and estuaries, mostly U₁₀ < ~6.5 m s⁻¹.',
    kRef: (u) => 1.91 * Math.exp(0.35 * u),
  },
  cole_caraco1998: {
    id: 'cole_caraco1998',
    verification: 'Checked against the paper: Eq. 5, p.653; normalisation exponent 0.67, p.651.',
    label: 'Cole & Caraco (1998), low-wind lakes',
    referenceSc: 600,
    defaultExponent: 0.67,
    formula: 'k₆₀₀ = 2.07 + 0.215 U₁₀^1.7',
    reference:
      'Cole, J.J., Caraco, N.F. (1998). Atmospheric exchange of carbon dioxide in a low-wind oligotrophic lake measured by the addition of SF₆. Limnol. Oceanogr. 43:647–656, Eq. 5 (p.653); k normalised to Sc = 600 with n = 0.67 (p.651).',
    environment: 'Small lakes, low wind (non-zero k at zero wind).',
    kRef: (u) => 2.07 + 0.215 * Math.pow(u, 1.7),
  },
  borges2004: {
    id: 'borges2004',
    verification: 'Checked against the paper: Eq. 14, p.600 (current term Eq. 12, p.599; Sc^−0.5 and Schmidt number linear in S, p.597).',
    label: 'Borges et al. (2004), macrotidal estuary (current + depth + wind)',
    referenceSc: 600,
    defaultExponent: 0.5,
    formula: 'k₆₀₀ = 1.0 + 1.719 w^0.5 h^−0.5 + 2.58 U₁₀   (w cm s⁻¹, h m)',
    reference:
      'Borges, A.V., Vanderborght, J.-P., Schiettecatte, L.-S., Gazeau, F., Ferrón-Smith, S., Delille, B., Frankignoulle, M. (2004). Variability of the gas transfer velocity of CO₂ in a macrotidal estuary (the Scheldt). Estuaries 27:593–603, Eq. 14 (p.600); current term from O\'Connor & Dobbins (1958), Eq. 12; Sc^−0.5 (p.597).',
    environment: 'Scheldt estuary, floating chamber, U₁₀ 1.6–11 m s⁻¹, currents 1–130 cm s⁻¹.',
    kRef: (u, o) => {
      const w = o.currentSpeed ?? 0;
      const h = o.depth;
      if (!(h !== undefined && h > 0)) throw new Error('Borges et al. (2004) gas transfer needs a water depth > 0 m.');
      if (!(w >= 0)) throw new Error('Borges et al. (2004) gas transfer needs a current speed ≥ 0 cm/s.');
      return 1.0 + 1.719 * Math.sqrt(w) / Math.sqrt(h) + 2.58 * u;
    },
  },
  fixed: {
    id: 'fixed',
    verification: 'User value.',
    label: 'Fixed k₆₀₀',
    referenceSc: 600,
    defaultExponent: 0.5,
    formula: 'k₆₀₀ = user value',
    reference: 'User-specified transfer velocity normalised to Sc = 600 (CO₂ in freshwater at 20 °C).',
    environment: 'Any; e.g. from a site tracer study or a floating chamber.',
    kRef: (_u, o) => {
      const k = o.k600;
      if (!(k !== undefined && k >= 0)) throw new Error('Fixed gas transfer needs k600 ≥ 0 cm/h.');
      return k;
    },
  },
};

export interface GasTransferResult {
  /** CO₂ transfer velocity at the water's Schmidt number, cm h⁻¹ */
  kCmPerHour: number;
  /** same, m d⁻¹ */
  kMPerDay: number;
  /** k at the method's reference Schmidt number, cm h⁻¹ */
  kRef: number;
  referenceSc: number;
  schmidt: number;
  exponent: number;
}

/** CO₂ gas-transfer velocity for wind speed U₁₀ (m s⁻¹), temperature (°C) and salinity. */
export function gasTransferVelocity(
  windSpeed: number,
  temperature: number,
  salinity: number,
  o: GasTransferOptions,
): GasTransferResult {
  const info = GAS_TRANSFER_METHODS[o.method];
  if (!info) throw new Error(`Unknown gas transfer method "${String(o.method)}".`);
  if (!(windSpeed >= 0) || !Number.isFinite(windSpeed)) throw new Error(`Wind speed must be ≥ 0 m/s (got ${windSpeed}).`);
  const exponent = o.schmidtExponent ?? info.defaultExponent;
  if (!(exponent > 0 && exponent <= 1)) throw new Error(`Schmidt exponent must be in (0, 1] (got ${exponent}).`);
  const kRef = info.kRef(windSpeed, o);
  const schmidt = schmidtCO2(temperature, salinity);
  if (!(schmidt > 0)) throw new Error(`Schmidt number is not positive at ${temperature} °C (outside the fit range).`);
  const k = kRef * Math.pow(schmidt / info.referenceSc, -exponent);
  return { kCmPerHour: k, kMPerDay: k * CM_PER_HOUR_TO_M_PER_DAY, kRef, referenceSc: info.referenceSc, schmidt, exponent };
}

/** Warnings when the conditions fall outside the range of the Schmidt-number fits (−2 to 40 °C). */
export function gasTransferWarnings(temperature: number, salinity: number): string[] {
  const w: string[] = [];
  if (temperature < -2 || temperature > 40) {
    w.push(`Schmidt-number fits (Wanninkhof 2014) are valid from −2 to 40 °C; T = ${temperature} °C is extrapolated.`);
  }
  if (salinity > 40) w.push(`Schmidt number is extrapolated linearly above S = 35 (S = ${salinity}).`);
  return w;
}

// ---------------------------------------------------------------------------------------------------------------
// CO₂ in the air and at equilibrium
// ---------------------------------------------------------------------------------------------------------------

export interface AirCO2 {
  /** partial pressure of CO₂ in moist air at the sea surface, µatm (xCO₂·(P − pH₂O)) */
  pCO2Air: number;
  /** fugacity of CO₂ in that air, µatm */
  fCO2Air: number;
  /**
   * pCO₂ (engine convention: fCO₂ / fugacity factor at 1 atm) of water in equilibrium with this air. Equals pCO2Air
   * when P = 1 atm. Pass this to engine.dicAtPCO2.
   */
  pCO2Equilibrium: number;
}

/**
 * CO₂ of the air over water at the given temperature and salinity, and the pCO₂ of water in equilibrium with it. The
 * one implementation of the barometric-pressure adjustment: airCO2 (used by the Process lab, Time & exchange, reef
 * model and Science tab), the box model's environment and the Carbonate system tab's air–sea comparison call it.
 *
 *   pCO2Air         = xCO₂ · (P − pH₂O)            (engine.atmosphericPCO2; Weiss & Price 1980)
 *   fCO2Air         = pCO2Air · f(1 atm)^P          (Weiss 1974 fugacity factor at total pressure P)
 *   pCO2Equilibrium = fCO2Air / f(1 atm)            (= pCO2Air · f(1 atm)^(P − 1); = pCO2Air at P = 1 atm)
 *
 * with f(1 atm) the engine's fugacity factor (getConstants().fugacityFactor, a function of temperature only). This is
 * PyCO2SYS's `pressure_atmosphere` with opt_pressured_kCO2 = 0 (K0 at 1 atm). The hydrostatic pressure in
 * `conditions` does not enter. `constants`: the engine constants at these conditions when the caller already has
 * them (saves a lookup); omitted, they are computed.
 */
export function airCO2At(
  atmosphere: Atmosphere,
  conditions: Conditions,
  options: EngineOptions,
  constants?: Pick<Constants, 'fugacityFactor'>,
): AirCO2 {
  const { xCO2, pressureAtm } = atmosphere;
  if (!(xCO2 >= 0) || !(pressureAtm > 0)) throw new Error('Atmosphere needs xCO2 ≥ 0 ppm and pressure > 0 atm.');
  const pCO2Air = atmosphericPCO2(xCO2, conditions.temperature, conditions.salinity, pressureAtm);
  const f1 = (constants ?? getConstants(conditions, options)).fugacityFactor;
  const fCO2Air = pCO2Air * Math.pow(f1, pressureAtm);
  return { pCO2Air, fCO2Air, pCO2Equilibrium: fCO2Air / f1 };
}

export function airCO2(atmosphere: Atmosphere, water: WaterState, options: EngineOptions): AirCO2 {
  return airCO2At(atmosphere, engineConditions(water), options);
}

/** DIC (µmol/kg) the water would have at its present TA if it were in equilibrium with the air. */
export function equilibriumDIC(water: WaterState, atmosphere: Atmosphere, options: EngineOptions): number {
  const air = airCO2(atmosphere, water, options);
  return dicAtPCO2(water.alkalinity, air.pCO2Equilibrium, engineConditions(water), engineNutrients(water, options), options);
}

/**
 * Potential uptake = DIC_eq − DIC (µmol/kg): CO₂ the water would take up from the air (positive) or release
 * (negative) if it re-equilibrated now at constant TA, T, S (closed system).
 */
export function potentialUptake(water: WaterState, atmosphere: Atmosphere, options: EngineOptions): number {
  return equilibriumDIC(water, atmosphere, options) - water.dic;
}

export interface AirSeaCO2Flux {
  pCO2Air: number;
  fCO2Air: number;
  pCO2Water: number;
  fCO2Water: number;
  /** CO₂ solubility K₀, mol kg⁻¹ atm⁻¹ (Weiss 1974, engine) */
  K0: number;
  /** kg m⁻³ (EOS-80, engine) */
  density: number;
  /** [CO₂*] of the water, µmol/kg */
  co2Water: number;
  /** [CO₂*] in equilibrium with the air = K₀·fCO₂,air, µmol/kg */
  co2Equilibrium: number;
  /** mmol m⁻² d⁻¹, positive into the water */
  flux: number;
}

/** Instantaneous air–sea CO₂ flux for a transfer velocity k (m d⁻¹). */
export function airSeaCO2Flux(
  water: WaterState,
  atmosphere: Atmosphere,
  kMPerDay: number,
  options: EngineOptions,
): AirSeaCO2Flux {
  if (!(kMPerDay >= 0)) throw new Error(`Gas transfer velocity must be ≥ 0 (got ${kMPerDay} m/d).`);
  const fast = fastChemistry(water, options);
  const K0 = getConstants(engineConditions(water), options).K0;
  const air = airCO2(atmosphere, water, options);
  const density = seawaterDensity(water.temperature, water.salinity);
  const co2Equilibrium = K0 * air.fCO2Air; // mol/(kg·atm) × µatm = µmol/kg
  // mmol m⁻² d⁻¹ = m d⁻¹ · kg m⁻³ · µmol kg⁻¹ · 1e-3
  const flux = kMPerDay * density * (co2Equilibrium - fast.CO2) * 1e-3;
  return {
    pCO2Air: air.pCO2Air,
    fCO2Air: air.fCO2Air,
    pCO2Water: fast.pCO2,
    fCO2Water: fast.fCO2,
    K0,
    density,
    co2Water: fast.CO2,
    co2Equilibrium,
    flux,
  };
}

/**
 * Linearised CO₂ equilibration (e-folding) timescale of a well-mixed layer of depth h (m) at constant TA:
 *   τ = h·DIC / (k·RF·[CO₂*])   (days for k in m d⁻¹)
 * with RF the Revelle factor (∂ln pCO₂/∂ln DIC at constant TA, engine, all alkalinity contributors). Follows from
 * dDIC/dt = (k/h)([CO₂*]_eq − [CO₂*]) and ∂[CO₂*]/∂DIC|TA = RF·[CO₂*]/DIC (synthesis B3; e.g. Zeebe &
 * Wolf-Gladrow 2001; Jones et al. 2014). Evaluate it at the state around which the anomaly relaxes.
 */
export function equilibrationTimescale(
  water: WaterState,
  kMPerDay: number,
  depth: number,
  options: EngineOptions,
): { tau: number; revelleFactor: number; co2: number; dic: number; slowdownVsInertGas: number; psi: number } {
  if (!(depth > 0)) throw new Error(`Depth must be > 0 m (got ${depth}).`);
  const s = chemistry(water, options);
  const B = s.dic / (s.buffers.revelleFactor * s.CO2);
  const tau = kMPerDay > 0 ? (depth * B) / kMPerDay : Infinity;
  return { tau, revelleFactor: s.buffers.revelleFactor, co2: s.CO2, dic: s.dic, slowdownVsInertGas: B, psi: s.buffers.psi };
}

// ---------------------------------------------------------------------------------------------------------------
// Oxygen
// ---------------------------------------------------------------------------------------------------------------

/**
 * Garcia & Gordon (1992), Limnol. Oceanogr. 37:1307–1312 (erratum 1993, 38:656): O₂ solubility in µmol kg⁻¹ from
 * the Benson & Krause (1984) data (their recommended fit), at 1 atm total pressure with water-saturated air:
 *   ln C = A0 + A1 Ts + A2 Ts² + A3 Ts³ + A4 Ts⁴ + A5 Ts⁵ + S (B0 + B1 Ts + B2 Ts² + B3 Ts³) + C0 S²,
 *   Ts = ln[(298.15 − t)/(273.15 + t)], t on IPTS-68 (t68 = 1.00024 t90, as in TEOS-10 gsw_O2sol_SP_pt).
 * Check value (Garcia & Gordon 1992): 274.610 µmol kg⁻¹ at t = 10 °C, S = 35.
 */
const GG92 = {
  A: [5.80871, 3.20291, 4.17887, 5.10006, -9.86643e-2, 3.80369],
  B: [-7.01577e-3, -7.70028e-3, -1.13864e-2, -9.51519e-3],
  C0: -2.75915e-7,
} as const;

/** O₂ solubility (µmol/kg) at t on IPTS-68 (°C) and S, 1 atm, water-saturated air (Garcia & Gordon 1992). */
export function oxygenSolubilityGG92(t68: number, salinity: number): number {
  const Ts = Math.log((298.15 - t68) / (273.15 + t68));
  const { A, B, C0 } = GG92;
  const lnC =
    A[0] +
    Ts * (A[1] + Ts * (A[2] + Ts * (A[3] + Ts * (A[4] + Ts * A[5])))) +
    salinity * (B[0] + Ts * (B[1] + Ts * (B[2] + Ts * B[3]))) +
    C0 * salinity * salinity;
  return Math.exp(lnC);
}

/**
 * O₂ concentration in equilibrium with air at barometric pressure P (atm), µmol/kg: Garcia & Gordon (1992) at ITS-90
 * temperature, scaled by (P − pH₂O)/(1 − pH₂O) with the engine's Weiss & Price (1980) vapour pressure.
 */
export function oxygenSaturation(temperature: number, salinity: number, pressureAtm = 1): number {
  const c1 = oxygenSolubilityGG92(1.00024 * temperature, salinity);
  if (pressureAtm === 1) return c1;
  const dryAt = (p: number) => atmosphericPCO2(1, temperature, salinity, p); // = p − pH2O (atm)
  return (c1 * dryAt(pressureAtm)) / dryAt(1);
}

/**
 * O₂ transfer velocity from the CO₂ one: k_O₂ = k_CO₂ · (Sc_O₂/Sc_CO₂)^(−n), with both Schmidt numbers from the
 * Wanninkhof (2014) seawater fits (the ratio is nearly independent of salinity, which enters k_CO₂ itself).
 */
export function oxygenTransferVelocity(kCO2: number, temperature: number, exponent: number): number {
  return kCO2 * Math.pow(schmidtO2Seawater(temperature) / poly4(W14_SCHMIDT.co2Seawater, temperature), -exponent);
}

/** Air–sea O₂ flux, mmol m⁻² d⁻¹ (positive into the water), for an O₂ transfer velocity in m d⁻¹. */
export function airSeaO2Flux(water: WaterState, pressureAtm: number, kO2MPerDay: number): number {
  const sat = oxygenSaturation(water.temperature, water.salinity, pressureAtm);
  const rho = seawaterDensity(water.temperature, water.salinity);
  return kO2MPerDay * rho * (sat - water.oxygen) * 1e-3;
}
