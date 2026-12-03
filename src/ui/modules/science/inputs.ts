/**
 * Inputs of the Science tab (the assumptions behind its live examples), their defaults with sources, validation, and
 * the JSON scenario file format. Pure: no DOM, no storage access (the component reads and writes localStorage).
 */
import type { EngineOptions } from '../../../engine';

export const SCIENCE_STORAGE_KEY = 'wcs.science.v1';
export const SCENARIO_FORMAT = 'wcs-scenario';
export const SCENARIO_MODULE = 'science';
export const SCENARIO_VERSION = 1;

export type ConstantsMode = 'documented' | 'settings';
export type AirMode = 'fixed' | 'settings';
export type VectorScale = 'unit' | 'reaction';
export type PulseK = 'low' | 'high';
export type ClaimSideFilter = 'all' | 'sink' | 'source' | 'method';
export type ClaimVerdictFilter = 'all' | 'unsupported' | 'inaccurate' | 'open' | 'mixed';

export interface ScienceInputs {
  /** constants for the reference waters: as documented by each source, or the global settings */
  constantsMode: ConstantsMode;
  /** air pCO₂ used for equilibration: a fixed value, or xCO₂ and pressure from Settings */
  airMode: AirMode;
  /** µatm, used when airMode = 'fixed' */
  airPCO2: number;
  /** reference state whose TA, T and S define the equilibration state (β, ψ, s, τ_eq) */
  eqStateId: string;
  /** mixed-layer depth of the box, m */
  depth: number;
  /** CO₂ transfer velocities bracketing the examples, cm h⁻¹ */
  kLow: number;
  kHigh: number;
  /** U₁₀ for the gas-transfer comparison, m s⁻¹ */
  windSpeed: number;
  /** depth-averaged current for Borges et al. (2004), cm s⁻¹ */
  currentSpeed: number;
  /** flushing (residence) time of the box, days */
  residenceTime: number;
  /** accounting horizon, days */
  horizon: number;
  /** depth of the receiving water for downstream realisation, m */
  receivingDepth: number;
  /** calcification pulse for the ledger walk-through, mol CaCO₃ m⁻² */
  pulse: number;
  /** which transfer velocity (kLow or kHigh) drives the pulse time course */
  pulseK: PulseK;
  /** stoichiometry table: per unit of extent or per balanced reaction as written */
  vectorScale: VectorScale;
  /** validity probe conditions */
  probeTemperature: number;
  probeSalinity: number;
  probePressure: number;
  claimSide: ClaimSideFilter;
  claimVerdict: ClaimVerdictFilter;
  claimQuery: string;
  bibQuery: string;
  glossaryQuery: string;
}

/**
 * Defaults. Sources (docs/SCIENCE_SYNTHESIS.md): air pCO₂ 420 µatm is the synthesis illustration value (C1); depth
 * 2 m is the approximate Shinnecock depth (T23 p.3; C1); k = 2–5 cm h⁻¹ is the critique's placeholder range (CRIT
 * G5b-5; k is MISSING in the corpus); τ_res = 8.45 d is the Zhangzidao flushing time (CHEN p.6), an analogue only —
 * the Shinnecock value is MISSING; current 5 cm s⁻¹ is the lower end of the critique's tidal-prism estimate (CRIT
 * G4-1). Wind 5 m s⁻¹, horizon 1 yr and receiving depth = box depth are assumptions [A] for illustration.
 */
export const DEFAULT_SCIENCE_INPUTS: ScienceInputs = {
  constantsMode: 'documented',
  airMode: 'fixed',
  airPCO2: 420,
  eqStateId: 'shinnecock:insitu',
  depth: 2,
  kLow: 2,
  kHigh: 5,
  windSpeed: 5,
  currentSpeed: 5,
  residenceTime: 8.45,
  horizon: 365,
  receivingDepth: 2,
  pulse: 1,
  pulseK: 'low',
  vectorScale: 'unit',
  probeTemperature: 25.3,
  probeSalinity: 28.8,
  probePressure: 0,
  claimSide: 'all',
  claimVerdict: 'all',
  claimQuery: '',
  bibQuery: '',
  glossaryQuery: '',
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function num(v: unknown, fallback: number, min: number, max: number, exclusiveMin = false): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  if (exclusiveMin ? v <= min : v < min) return fallback;
  return v > max ? fallback : v;
}

function text(v: unknown, fallback: string, maxLength = 200): string {
  return typeof v === 'string' ? v.slice(0, maxLength) : fallback;
}

/**
 * Accept only known values and sane numbers; anything else falls back to the default (stored or imported data are
 * untrusted). `knownStateIds` restricts eqStateId when given.
 */
export function sanitizeScienceInputs(raw: unknown, knownStateIds?: readonly string[]): ScienceInputs {
  const d = DEFAULT_SCIENCE_INPUTS;
  if (!isRecord(raw)) return { ...d };
  const eq = typeof raw.eqStateId === 'string' && (!knownStateIds || knownStateIds.includes(raw.eqStateId)) ? raw.eqStateId : d.eqStateId;
  let kLow = num(raw.kLow, d.kLow, 0, 1000, true);
  let kHigh = num(raw.kHigh, d.kHigh, 0, 1000, true);
  if (kLow > kHigh) [kLow, kHigh] = [kHigh, kLow];
  return {
    constantsMode: pick(raw.constantsMode, ['documented', 'settings'] as const, d.constantsMode),
    airMode: pick(raw.airMode, ['fixed', 'settings'] as const, d.airMode),
    airPCO2: num(raw.airPCO2, d.airPCO2, 0, 1e5, true),
    eqStateId: eq,
    depth: num(raw.depth, d.depth, 0, 1e4, true),
    kLow,
    kHigh,
    windSpeed: num(raw.windSpeed, d.windSpeed, 0, 60),
    currentSpeed: num(raw.currentSpeed, d.currentSpeed, 0, 1000),
    residenceTime: num(raw.residenceTime, d.residenceTime, 0, 1e6, true),
    horizon: num(raw.horizon, d.horizon, 0, 1e6, true),
    receivingDepth: num(raw.receivingDepth, d.receivingDepth, 0, 1e4, true),
    pulse: num(raw.pulse, d.pulse, 0, 1e9, true),
    pulseK: pick(raw.pulseK, ['low', 'high'] as const, d.pulseK),
    vectorScale: pick(raw.vectorScale, ['unit', 'reaction'] as const, d.vectorScale),
    probeTemperature: num(raw.probeTemperature, d.probeTemperature, -50, 150),
    probeSalinity: num(raw.probeSalinity, d.probeSalinity, 0, 200),
    probePressure: num(raw.probePressure, d.probePressure, 0, 20000),
    claimSide: pick(raw.claimSide, ['all', 'sink', 'source', 'method'] as const, d.claimSide),
    claimVerdict: pick(raw.claimVerdict, ['all', 'unsupported', 'inaccurate', 'open', 'mixed'] as const, d.claimVerdict),
    claimQuery: text(raw.claimQuery, d.claimQuery),
    bibQuery: text(raw.bibQuery, d.bibQuery),
    glossaryQuery: text(raw.glossaryQuery, d.glossaryQuery),
  };
}

/** Global settings captured with a scenario (for reproducibility; applied only if the user asks). */
export interface ScenarioSettings {
  options: EngineOptions;
  atmosphere: { xCO2: number; pressureAtm: number };
}

/**
 * Atmosphere values that Settings accepts (inclusive), the same limits as its sanitiser (SettingsContext
 * sanitizeSettings) and its drawer: xCO₂ 0–1e6 ppm (dry air), barometric pressure 0.05–10 atm. A scenario's atmosphere
 * outside them is not applied, because Settings would keep it for the session and silently reset it on reload.
 */
export const ATMOSPHERE_LIMITS = {
  xCO2: { min: 0, max: 1e6 },
  pressureAtm: { min: 0.05, max: 10 },
} as const;

/** True when xCO₂ and pressure are finite and within ATMOSPHERE_LIMITS (inclusive). */
export function isAtmosphereInRange(a: { xCO2: number; pressureAtm: number }): boolean {
  const within = (v: number, l: { min: number; max: number }) => typeof v === 'number' && Number.isFinite(v) && v >= l.min && v <= l.max;
  return within(a.xCO2, ATMOSPHERE_LIMITS.xCO2) && within(a.pressureAtm, ATMOSPHERE_LIMITS.pressureAtm);
}

export interface ScienceScenario {
  format: typeof SCENARIO_FORMAT;
  module: typeof SCENARIO_MODULE;
  version: number;
  savedAt: string;
  inputs: ScienceInputs;
  settings?: ScenarioSettings;
}

export function makeScenario(inputs: ScienceInputs, settings?: ScenarioSettings, savedAt = new Date()): ScienceScenario {
  return {
    format: SCENARIO_FORMAT,
    module: SCENARIO_MODULE,
    version: SCENARIO_VERSION,
    savedAt: savedAt.toISOString(),
    inputs,
    settings,
  };
}

export function scenarioToJson(s: ScienceScenario): string {
  return `${JSON.stringify(s, null, 2)}\n`;
}

function parseSettings(raw: unknown): ScenarioSettings | undefined {
  if (!isRecord(raw) || !isRecord(raw.options) || !isRecord(raw.atmosphere)) return undefined;
  const o = raw.options;
  const a = raw.atmosphere;
  const keys = ['k1k2', 'kso4', 'kf', 'totalBoron', 'pHScale'] as const;
  if (!keys.every((k) => typeof o[k] === 'string')) return undefined;
  if (typeof a.xCO2 !== 'number' || !Number.isFinite(a.xCO2) || typeof a.pressureAtm !== 'number' || !Number.isFinite(a.pressureAtm)) {
    return undefined;
  }
  return {
    // option names are validated by the settings context (sanitizeSettings) before they are applied
    options: { k1k2: o.k1k2, kso4: o.kso4, kf: o.kf, totalBoron: o.totalBoron, pHScale: o.pHScale } as EngineOptions,
    atmosphere: { xCO2: a.xCO2, pressureAtm: a.pressureAtm },
  };
}

export type ParsedScenario = { ok: true; inputs: ScienceInputs; settings?: ScenarioSettings; savedAt?: string } | { ok: false; error: string };

/** Parse a scenario file. Accepts this module's scenarios only; the inputs are sanitised. */
export function parseScenario(textContent: string, knownStateIds?: readonly string[]): ParsedScenario {
  let raw: unknown;
  try {
    raw = JSON.parse(textContent);
  } catch (e) {
    return { ok: false, error: `Not a JSON file (${e instanceof Error ? e.message : String(e)}).` };
  }
  if (!isRecord(raw)) return { ok: false, error: 'The file does not contain a scenario object.' };
  if (raw.format !== SCENARIO_FORMAT) return { ok: false, error: `Not a Water Chemistry Simulator scenario (format "${String(raw.format)}").` };
  if (raw.module !== SCENARIO_MODULE) {
    return { ok: false, error: `This scenario belongs to the "${String(raw.module)}" tab; open it there.` };
  }
  if (typeof raw.version !== 'number' || raw.version > SCENARIO_VERSION) {
    return { ok: false, error: `Unsupported scenario version ${String(raw.version)} (this build reads version ${SCENARIO_VERSION}).` };
  }
  return {
    ok: true,
    inputs: sanitizeScienceInputs(raw.inputs, knownStateIds),
    settings: parseSettings(raw.settings),
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : undefined,
  };
}
