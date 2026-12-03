/**
 * Module 3 scenario model: every input of the Time & exchange tab as editable text, its conversion to the box
 * model's BoxConfig (src/models/box.ts) with field-level errors, persistence ('wcs.timeExchange.v1') and the JSON
 * scenario file. Pure TS (no DOM) so it is unit-tested in Node.
 *
 * Only physical impossibilities and the model's own preconditions are rejected here; runBox re-validates everything
 * and the engine reports values outside the published ranges of the constants.
 *
 * A scenario file records the air the scenario ran with (`atmosphereUsed`: its mode and the xCO₂, pressure and air
 * pCO₂ at t = 0) next to the constants and atmosphere in Settings when it was saved. Only a scenario whose atmosphere
 * follows Settings depends on the Settings atmosphere; on import the tab compares it with the current one
 * (savedAtmosphereMismatch) and can switch the tab to its own xCO₂ with the saved values (ownAtmosphereFrom), which
 * reproduces the saved configuration exactly without changing Settings.
 */
import { atmosphericPCO2, type EngineOptions } from '../../../engine';
import { CONSTANT_PRESETS } from '../../../engine/presets';
import type { BoxConfig, BoxProcess, RateUnit, ReceivingBackground, ReceivingParcel } from '../../../models/box';
import { evaluate, type Forcing } from '../../../models/forcing';
import {
  GAS_TRANSFER_METHODS,
  getProcess,
  isProcessId,
  type GasTransferMethod,
  type GasTransferOptions,
  type ProcessId,
} from '../../../processes';
import { parseInputNumber } from '../../components/NumberField';
import { isRecord } from '../../lib/storage';
import {
  BORON_INFO,
  BORON_OPTIONS,
  K1K2_INFO,
  K1K2_OPTIONS,
  KF_INFO,
  KF_OPTIONS,
  KSO4_INFO,
  KSO4_OPTIONS,
  PH_SCALE_LABEL,
  PH_SCALES,
} from '../../settings/optionInfo';
import { sanitizeAtmosphere, type AtmosphereSettings } from '../../settings/atmosphere';
import { HORIZONS } from './analysis';
import {
  constantForm,
  forcingForm,
  parseForcing,
  sanitizeForcing,
  type ForcingErrors,
  type ForcingForm,
  type ForcingKind,
} from './forcingForm';
import { describeValue, joinPath, recordAt, reportNotRecord, reportReplaced, textValue } from './sanitize';
import { DEFAULT_WATER, parseWater, sanitizeWater, type ParsedWater, type WaterForm } from './waterForm';

export const STORAGE_KEY = 'wcs.timeExchange.v1';
export const SCENARIO_FILE_KIND = 'wcs.timeExchange.scenario';
export const SCENARIO_VERSION = 1;

/** Upper limit on output times per run (charts and the worker message stay responsive). */
export const MAX_OUTPUTS = 20000;
/** Upper limit on processes in one scenario. */
export const MAX_PROCESSES = 24;
/** Upper limit on residence times in a flushing comparison. */
export const MAX_SWEEP = 12;

export const GAS_METHODS = Object.keys(GAS_TRANSFER_METHODS) as GasTransferMethod[];

export const RATE_UNITS: { value: RateUnit; label: string }[] = [
  { value: 'umol/kg/d', label: 'µmol kg⁻¹ d⁻¹' },
  { value: 'mmol/m2/d', label: 'mmol m⁻² d⁻¹' },
];

export const WIND_KINDS: readonly ForcingKind[] = ['constant', 'seasonal', 'series'];
export const TEMPERATURE_KINDS: readonly ForcingKind[] = ['constant', 'seasonal', 'diel', 'series'];
export const SALINITY_KINDS: readonly ForcingKind[] = ['constant', 'seasonal', 'series'];
export const RATE_KINDS: readonly ForcingKind[] = ['constant', 'pulse', 'diel', 'seasonal', 'series'];

export interface GasForm {
  method: GasTransferMethod;
  /** Schmidt-number exponent n (blank = the method's default) */
  schmidtExponent: string;
  /** Borges et al. (2004): current speed, cm s⁻¹ */
  currentSpeed: string;
  /** Borges et al. (2004): depth used in the current term */
  depthMode: 'box' | 'custom';
  depth: string;
  /** fixed k₆₀₀, cm h⁻¹ */
  k600: string;
}

export interface AtmosphereForm {
  /** 'settings': xCO₂ and pressure from the settings drawer; 'xCO2' / 'pCO2': overridden for this tab */
  mode: 'settings' | 'xCO2' | 'pCO2';
  xCO2: string;
  /** pCO₂ of the air at the sea surface at t = 0 (moist air at the box's starting T and S), µatm */
  pCO2: string;
  pressureAtm: string;
}

export interface ProcessForm {
  uid: string;
  enabled: boolean;
  processId: ProcessId;
  /** optional label for outputs */
  label: string;
  /** parameter values as text (blank = registry default) */
  params: Record<string, string>;
  unit: RateUnit;
  rate: ForcingForm;
}

export interface ReceivingForm {
  enabled: boolean;
  depth: string;
  windSpeed: string;
  /** days before the water leaves the surface layer */
  timeAtSurface: string;
  /** the water stays at the surface indefinitely */
  infinite: boolean;
  /** gas transfer: same parameterisation as the box (with the receiving depth) or its own */
  gasMode: 'box' | 'custom';
  gas: GasForm;
  /** background water for the receiving τ_eq: the twin water in situ (its own pCO₂) or brought to air equilibrium */
  background: ReceivingBackground;
}

export const RECEIVING_BACKGROUNDS: { value: ReceivingBackground; label: string }[] = [
  { value: 'inSitu', label: 'Counterfactual water in situ (the twin’s pCO₂)' },
  { value: 'airEquilibrium', label: 'Counterfactual water at air equilibrium' },
];

export interface ScenarioForm {
  /** free text shown in exports */
  name: string;
  /** scenario preset last loaded (for its provenance panel) */
  presetId: string | null;
  depth: string;
  area: string;
  closed: boolean;
  residenceTime: string;
  duration: string;
  outputStep: string;
  initial: WaterForm;
  inflowMode: 'initial' | 'custom';
  inflow: WaterForm;
  atmosphere: AtmosphereForm;
  wind: ForcingForm;
  gas: GasForm;
  co2Exchange: boolean;
  oxygenExchange: boolean;
  /** 'water': constant at the initial water's temperature; 'forcing': prescribed */
  temperatureMode: 'water' | 'forcing';
  temperature: ForcingForm;
  /** 'flushing': S relaxes to the inflow; 'prescribed': imposed (evaporation/precipitation) */
  salinityMode: 'flushing' | 'prescribed';
  salinity: ForcingForm;
  processes: ProcessForm[];
  receiving: ReceivingForm;
  /** residence times (days) for the flushing comparison, e.g. "1, 7, 30, 90" */
  sweep: string;
}

export const DEFAULT_GAS: GasForm = {
  method: 'wanninkhof2014',
  schmidtExponent: '',
  currentSpeed: '5',
  depthMode: 'box',
  depth: '2',
  k600: '3',
};

export const BLANK_SCENARIO: ScenarioForm = {
  name: '',
  presetId: null,
  depth: '2',
  area: '1',
  closed: true,
  residenceTime: '7',
  duration: '120',
  outputStep: '0.25',
  initial: DEFAULT_WATER,
  inflowMode: 'initial',
  inflow: DEFAULT_WATER,
  atmosphere: { mode: 'settings', xCO2: '425', pCO2: '420', pressureAtm: '1' },
  wind: constantForm(5),
  gas: DEFAULT_GAS,
  co2Exchange: true,
  oxygenExchange: true,
  temperatureMode: 'water',
  temperature: forcingForm({ kind: 'seasonal', mean: '15', amplitude: '5', peakDay: '200' }),
  salinityMode: 'flushing',
  salinity: forcingForm({ kind: 'constant', value: '35' }),
  processes: [],
  receiving: {
    enabled: true,
    depth: '20',
    windSpeed: '7',
    timeAtSurface: '90',
    infinite: false,
    gasMode: 'box',
    gas: DEFAULT_GAS,
    background: 'inSitu',
  },
  sweep: '1, 7, 30, 90',
};

let uidCounter = 0;
/** A process-row id unique within this session. */
export function newUid(): string {
  uidCounter += 1;
  return `p${Date.now().toString(36)}${uidCounter.toString(36)}`;
}

export function newProcess(processId: ProcessId = 'caco3_precipitation', patch: Partial<ProcessForm> = {}): ProcessForm {
  return {
    uid: patch.uid ?? newUid(),
    enabled: true,
    processId,
    label: '',
    params: {},
    unit: 'umol/kg/d',
    rate: constantForm(1),
    ...patch,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Building the BoxConfig
// ---------------------------------------------------------------------------------------------------------------

export interface BuildContext {
  options: EngineOptions;
  /** atmosphere from the settings drawer */
  atmosphere: { xCO2: number; pressureAtm: number };
}

/** Field errors keyed by a path such as "depth", "initial.dic", "wind.value" or "proc.<uid>.rate.value". */
export type FieldErrors = Record<string, string>;

export interface BuildResult {
  config: BoxConfig | null;
  errors: FieldErrors;
  /** problems not tied to one field (engine failures, inconsistent pairs) */
  problems: string[];
  /** informational notes about how inputs were interpreted */
  notes: string[];
  /** air at t = 0 */
  air: { xCO2: number; pressureAtm: number; pCO2: number } | null;
  /** box temperature and salinity at t = 0 */
  start: { temperature: number; salinity: number } | null;
  initial: ParsedWater | null;
  inflow: ParsedWater | null;
  /** residence time in days (Infinity when closed) */
  residenceTime: number;
}

function addForcingErrors(errors: FieldErrors, prefix: string, fe: ForcingErrors): void {
  for (const [k, v] of Object.entries(fe)) if (v) errors[`${prefix}.${k}`] = v;
}

function readNumber(
  text: string,
  path: string,
  label: string,
  errors: FieldErrors,
  check?: (v: number) => string | null,
): number {
  const v = parseInputNumber(text);
  if (!Number.isFinite(v)) {
    errors[path] = `${label}: enter a number.`;
    return Number.NaN;
  }
  const msg = check?.(v);
  if (msg) {
    errors[path] = msg;
    return Number.NaN;
  }
  return v;
}

const positive = (label: string, unit = '') => (v: number) => (v > 0 ? null : `${label} must be > 0${unit ? ` ${unit}` : ''}.`);
const nonNegative = (label: string) => (v: number) => (v >= 0 ? null : `${label} cannot be negative.`);

/** Gas-transfer options from the form (Borges depth left undefined in 'box' mode: the model uses the water depth). */
export function parseGas(form: GasForm, prefix: string, errors: FieldErrors): GasTransferOptions | null {
  const info = GAS_TRANSFER_METHODS[form.method];
  if (!info) {
    errors[`${prefix}.method`] = 'Unknown gas-transfer parameterisation.';
    return null;
  }
  const before = Object.keys(errors).length;
  const o: GasTransferOptions = { method: form.method };
  if (form.schmidtExponent.trim() !== '') {
    o.schmidtExponent = readNumber(form.schmidtExponent, `${prefix}.schmidtExponent`, 'Schmidt exponent', errors, (v) =>
      v > 0 && v <= 1 ? null : 'The Schmidt exponent must be in (0, 1].',
    );
  }
  if (form.method === 'borges2004') {
    if (form.currentSpeed.trim() !== '') {
      o.currentSpeed = readNumber(form.currentSpeed, `${prefix}.currentSpeed`, 'Current speed', errors, nonNegative('Current speed'));
    }
    if (form.depthMode === 'custom') o.depth = readNumber(form.depth, `${prefix}.depth`, 'Depth', errors, positive('Depth', 'm'));
  }
  if (form.method === 'fixed') o.k600 = readNumber(form.k600, `${prefix}.k600`, 'k₆₀₀', errors, nonNegative('k₆₀₀'));
  return Object.keys(errors).length > before ? null : o;
}

/** Residence times for the flushing comparison. */
export function parseSweep(text: string): { values: number[]; error: string | null } {
  const parts = text.split(/[\s,;]+/).filter((p) => p !== '');
  const values: number[] = [];
  for (const p of parts) {
    const v = parseInputNumber(p);
    if (!(v > 0) || !Number.isFinite(v)) return { values, error: `"${p}" is not a residence time > 0 d.` };
    values.push(v);
  }
  if (values.length === 0) return { values, error: 'Enter at least one residence time.' };
  if (values.length > MAX_SWEEP) return { values, error: `At most ${MAX_SWEEP} residence times.` };
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  return { values: sorted, error: null };
}

/** The comparison always uses a flushed box, at its own residence times. */
export function buildFlushingComparison(form: ScenarioForm, ctx: BuildContext) {
  const { values, error } = parseSweep(form.sweep);
  if (error) return { values, error, config: null };
  const built = buildBoxConfig({ ...form, closed: false, residenceTime: String(values[0]) }, ctx);
  return { values, error: built.problems[0] ?? Object.values(built.errors)[0] ?? null, config: built.config };
}

/** Compare the inputs sent to the model, so unused fields and equivalent number formats do not invalidate results. */
export function runKey(config: BoxConfig | null, residenceTimes?: number[]): string {
  return JSON.stringify([config, residenceTimes]);
}

/**
 * Convert the scenario form to a BoxConfig. Water pairs are solved with the engine here (main thread, a few solves);
 * the run itself happens in the worker.
 */
export function buildBoxConfig(form: ScenarioForm, ctx: BuildContext): BuildResult {
  const errors: FieldErrors = {};
  const problems: string[] = [];
  const notes: string[] = [];
  const out: BuildResult = {
    config: null,
    errors,
    problems,
    notes,
    air: null,
    start: null,
    initial: null,
    inflow: null,
    residenceTime: Number.NaN,
  };

  // ---- geometry and time ---------------------------------------------------------------------------------------
  const depth = readNumber(form.depth, 'depth', 'Depth', errors, positive('Depth', 'm'));
  const area = readNumber(form.area, 'area', 'Area', errors, positive('Area', 'm²'));
  const residenceTime = form.closed
    ? Infinity
    : readNumber(form.residenceTime, 'residenceTime', 'Residence time', errors, positive('Residence time', 'd'));
  out.residenceTime = residenceTime;
  const duration = readNumber(form.duration, 'duration', 'Duration', errors, positive('Duration', 'd'));
  const outputStep = readNumber(form.outputStep, 'outputStep', 'Output step', errors, positive('Output step', 'd'));
  if (Number.isFinite(duration) && Number.isFinite(outputStep)) {
    if (outputStep > duration) errors.outputStep = 'The output step must not exceed the duration.';
    else if (duration / outputStep > MAX_OUTPUTS) {
      errors.outputStep = `${Math.ceil(duration / outputStep)} output times; at most ${MAX_OUTPUTS} (increase the step).`;
    }
  }

  // ---- temperature and salinity at t = 0 -------------------------------------------------------------------------
  let temperature: Forcing | undefined;
  let T0 = Number.NaN;
  if (form.temperatureMode === 'forcing') {
    const r = parseForcing(form.temperature, { name: 'Temperature', kinds: TEMPERATURE_KINDS });
    addForcingErrors(errors, 'temperature', r.errors);
    if (r.forcing !== null) {
      temperature = r.forcing;
      T0 = evaluate(r.forcing, 0, 0);
    }
  } else {
    T0 = parseInputNumber(form.initial.temperature);
  }
  let salinity: Forcing | undefined;
  let S0 = Number.NaN;
  if (form.salinityMode === 'prescribed') {
    const r = parseForcing(form.salinity, { name: 'Salinity', kinds: SALINITY_KINDS, positive: true, continuous: true });
    addForcingErrors(errors, 'salinity', r.errors);
    if (r.forcing !== null) {
      salinity = r.forcing;
      S0 = evaluate(r.forcing, 0, 0);
      notes.push(`Salinity is prescribed: the initial water is taken at the prescribed S(0) = ${S0}.`);
    }
  } else {
    S0 = parseInputNumber(form.initial.salinity);
  }
  if (Number.isFinite(T0) && Number.isFinite(S0)) out.start = { temperature: T0, salinity: S0 };

  // ---- atmosphere ------------------------------------------------------------------------------------------------
  let xCO2 = Number.NaN;
  let pressureAtm = Number.NaN;
  if (form.atmosphere.mode === 'settings') {
    xCO2 = ctx.atmosphere.xCO2;
    pressureAtm = ctx.atmosphere.pressureAtm;
  } else {
    pressureAtm = readNumber(form.atmosphere.pressureAtm, 'atmosphere.pressureAtm', 'Air pressure', errors, positive('Air pressure', 'atm'));
    if (form.atmosphere.mode === 'xCO2') {
      xCO2 = readNumber(form.atmosphere.xCO2, 'atmosphere.xCO2', 'xCO₂', errors, nonNegative('xCO₂'));
    } else {
      const p = readNumber(form.atmosphere.pCO2, 'atmosphere.pCO2', 'pCO₂', errors, nonNegative('pCO₂'));
      if (Number.isFinite(p) && Number.isFinite(pressureAtm) && out.start) {
        try {
          // dry-air mole fraction giving this pCO₂ in moist air at the box's starting T and S (Weiss & Price 1980)
          xCO2 = p / atmosphericPCO2(1, out.start.temperature, out.start.salinity, pressureAtm);
          notes.push(`Air pCO₂ ${p} µatm at t = 0 corresponds to xCO₂ = ${Number(xCO2.toPrecision(6))} ppm (dry air) at the box's starting T and S.`);
        } catch (e) {
          problems.push(e instanceof Error ? e.message : String(e));
        }
      }
    }
  }
  const atm = { xCO2, pressureAtm };
  const airOk = Number.isFinite(xCO2) && Number.isFinite(pressureAtm);
  if (airOk && out.start) {
    try {
      out.air = { xCO2, pressureAtm, pCO2: atmosphericPCO2(xCO2, out.start.temperature, out.start.salinity, pressureAtm) };
    } catch {
      out.air = null;
    }
  }

  // ---- waters -------------------------------------------------------------------------------------------------------
  // Always parsed, so that their field errors show; without a valid air they are parsed against the settings' air
  // only to validate the fields (the configuration is not built in that case).
  const flushed = !form.closed;
  const waterAir = airOk ? atm : ctx.atmosphere;
  const boxT = Number.isFinite(T0) ? T0 : undefined;
  out.initial = parseWater(form.initial, {
    options: ctx.options,
    atmosphere: waterAir,
    boxTemperature: boxT,
    salinityOverride: form.salinityMode === 'prescribed' && Number.isFinite(S0) ? S0 : undefined,
  });
  for (const [k, v] of Object.entries(out.initial.errors)) if (v) errors[`initial.${k}`] = v;
  if (out.initial.error) problems.push(`Initial water: ${out.initial.error}`);
  if (flushed && form.inflowMode === 'custom') {
    out.inflow = parseWater(form.inflow, { options: ctx.options, atmosphere: waterAir, boxTemperature: boxT });
    for (const [k, v] of Object.entries(out.inflow.errors)) if (v) errors[`inflow.${k}`] = v;
    if (out.inflow.error) problems.push(`Inflow water: ${out.inflow.error}`);
  }
  if (!airOk && Object.keys(errors).length === 0 && problems.length === 0) {
    problems.push('The air CO₂ could not be set: check the atmosphere and the starting temperature and salinity.');
  }

  // ---- wind and gas transfer ---------------------------------------------------------------------------------------
  const windR = parseForcing(form.wind, { name: 'Wind speed', kinds: WIND_KINDS, min: 0 });
  addForcingErrors(errors, 'wind', windR.errors);
  const gas = parseGas(form.gas, 'gas', errors);

  // ---- processes -----------------------------------------------------------------------------------------------------
  const processes: BoxProcess[] = [];
  if (form.processes.length > MAX_PROCESSES) problems.push(`At most ${MAX_PROCESSES} processes.`);
  for (const p of form.processes) {
    if (!p.enabled) continue;
    if (!isProcessId(p.processId)) {
      errors[`proc.${p.uid}.processId`] = 'Unknown process.';
      continue;
    }
    const def = getProcess(p.processId);
    const params: Record<string, number> = {};
    for (const pd of def.params) {
      const text = p.params[pd.key];
      if (text === undefined || text.trim() === '') continue;
      const v = readNumber(text, `proc.${p.uid}.param.${pd.key}`, pd.label, errors, (x) =>
        x >= pd.min && x <= pd.max ? null : `${pd.label} must be within [${pd.min}, ${pd.max}].`,
      );
      if (Number.isFinite(v)) params[pd.key] = v;
    }
    const rr = parseForcing(p.rate, { name: `Rate of ${def.name}`, kinds: RATE_KINDS });
    addForcingErrors(errors, `proc.${p.uid}.rate`, rr.errors);
    if (p.unit !== 'umol/kg/d' && p.unit !== 'mmol/m2/d') errors[`proc.${p.uid}.unit`] = 'Unknown rate unit.';
    if (rr.forcing !== null) {
      processes.push({
        ...(p.label.trim() !== '' ? { label: p.label.trim() } : {}),
        processId: p.processId,
        ...(Object.keys(params).length > 0 ? { params } : {}),
        rate: rr.forcing,
        unit: p.unit,
      });
    }
  }

  // ---- receiving water ---------------------------------------------------------------------------------------------
  let receiving: ReceivingParcel | undefined;
  if (flushed && form.receiving.enabled) {
    const r = form.receiving;
    const rDepth = readNumber(r.depth, 'receiving.depth', 'Receiving depth', errors, positive('Receiving depth', 'm'));
    const rWind = readNumber(r.windSpeed, 'receiving.windSpeed', 'Receiving wind speed', errors, nonNegative('Wind speed'));
    const rTime = r.infinite
      ? Infinity
      : readNumber(r.timeAtSurface, 'receiving.timeAtSurface', 'Time at the surface', errors, nonNegative('Time at the surface'));
    let rGas: GasTransferOptions | null = null;
    if (r.gasMode === 'custom') {
      rGas = parseGas(r.gas, 'receiving.gas', errors);
    } else if (gas) {
      // same parameterisation; a Borges depth defaults to the receiving depth
      rGas = { ...gas };
      delete rGas.depth;
    }
    if (Number.isFinite(rDepth) && Number.isFinite(rWind) && !Number.isNaN(rTime) && rGas) {
      receiving = {
        depth: rDepth,
        windSpeed: rWind,
        timeAtSurface: rTime,
        gasTransfer: rGas,
        background: r.background === 'airEquilibrium' ? 'airEquilibrium' : 'inSitu',
      };
    }
  }

  const ok =
    Object.keys(errors).length === 0 &&
    problems.length === 0 &&
    out.initial?.water &&
    (!flushed || form.inflowMode === 'initial' || out.inflow?.water) &&
    windR.forcing !== null &&
    gas !== null &&
    airOk;
  if (!ok) return out;

  out.config = {
    options: ctx.options,
    initial: out.initial!.water!,
    depth,
    area,
    residenceTime,
    ...(flushed && form.inflowMode === 'custom' && out.inflow?.water ? { inflow: out.inflow.water } : {}),
    atmosphere: { xCO2, pressureAtm },
    wind: windR.forcing!,
    gasTransfer: gas!,
    co2Exchange: form.co2Exchange,
    oxygenExchange: form.oxygenExchange,
    processes,
    ...(temperature !== undefined ? { temperature } : {}),
    ...(salinity !== undefined ? { salinity } : {}),
    duration,
    outputStep,
    // Halloran's horizons are output times, so the horizon ledger reads exact values whatever the output step
    extraOutputTimes: HORIZONS.map((h) => h.days).filter((d) => d < duration),
    ...(receiving ? { receiving } : {}),
    equilibrationDiagnostics: true,
  };
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Sanitising stored or imported scenarios
// ---------------------------------------------------------------------------------------------------------------

const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

function sanitizeGas(raw: unknown, fallback: GasForm, warnings: string[] | undefined, path: string): GasForm {
  if (!isRecord(raw)) {
    reportNotRecord(raw, path, warnings);
    return { ...fallback };
  }
  const out: GasForm = {
    method: GAS_METHODS.includes(raw.method as GasTransferMethod) ? (raw.method as GasTransferMethod) : fallback.method,
    schmidtExponent: textValue(raw.schmidtExponent, fallback.schmidtExponent),
    currentSpeed: textValue(raw.currentSpeed, fallback.currentSpeed),
    depthMode: raw.depthMode === 'custom' || raw.depthMode === 'box' ? raw.depthMode : fallback.depthMode,
    depth: textValue(raw.depth, fallback.depth),
    k600: textValue(raw.k600, fallback.k600),
  };
  reportReplaced(raw, out, path, warnings);
  return out;
}

function sanitizeProcess(raw: unknown, warnings: string[], path: string): ProcessForm | null {
  if (!isRecord(raw)) {
    warnings.push(`${path}: ${describeValue(raw)} is not a process and was dropped.`);
    return null;
  }
  if (typeof raw.processId !== 'string' || !isProcessId(raw.processId)) {
    warnings.push(`Process "${String(raw.processId)}" is not in the registry and was dropped.`);
    return null;
  }
  const def = getProcess(raw.processId);
  const params: Record<string, string> = {};
  const rawParams = recordAt(raw, 'params', path, warnings);
  const paramPath = joinPath(path, 'params');
  for (const pd of def.params) {
    const v = rawParams[pd.key];
    if (typeof v === 'string' && v.length <= 64) params[pd.key] = v;
    else if (typeof v === 'number' && Number.isFinite(v)) params[pd.key] = String(v);
    else if (v !== undefined) warnings.push(`${joinPath(paramPath, pd.key)}: ${describeValue(v)} is not a valid value; the registry default was used instead.`);
  }
  for (const key of Object.keys(rawParams)) {
    if (!def.params.some((d) => d.key === key)) warnings.push(`${joinPath(paramPath, key)}: ${def.name} has no such parameter; it was ignored.`);
  }
  const out: ProcessForm = {
    uid: typeof raw.uid === 'string' && /^[\w-]{1,40}$/.test(raw.uid) ? raw.uid : newUid(),
    enabled: bool(raw.enabled, true),
    processId: def.id,
    label: textValue(raw.label, '', 200),
    params,
    unit: raw.unit === 'mmol/m2/d' || raw.unit === 'umol/kg/d' ? raw.unit : 'umol/kg/d',
    rate: sanitizeForcing(raw.rate, constantForm(0), warnings, joinPath(path, 'rate')),
  };
  // the uid only identifies the row in this session
  reportReplaced(raw, out, path, warnings, ['uid']);
  return out;
}

/**
 * Accept a stored or imported scenario. A field that is present but cannot be used falls back to `fallback` and is
 * listed in `warnings` by its path (e.g. "receiving.depth"), and so is a process that is dropped; a field that is
 * absent (files saved before it existed) takes the fallback without a warning. Series text is kept whatever its
 * length (see MAX_SERIES_CHARS).
 */
export function sanitizeScenario(raw: unknown, fallback: ScenarioForm = BLANK_SCENARIO, warnings: string[] = []): ScenarioForm {
  if (!isRecord(raw)) {
    warnings.push('No scenario found; defaults used.');
    return structuredCloneScenario(fallback);
  }
  const atm = recordAt(raw, 'atmosphere', '', warnings);
  const rec = recordAt(raw, 'receiving', '', warnings);
  const procs: ProcessForm[] = [];
  if (Array.isArray(raw.processes)) {
    raw.processes.slice(0, MAX_PROCESSES).forEach((p, i) => {
      const s = sanitizeProcess(p, warnings, `processes[${i}]`);
      if (s) procs.push(s);
    });
    if (raw.processes.length > MAX_PROCESSES) warnings.push(`Only the first ${MAX_PROCESSES} processes were kept.`);
  } else if (raw.processes !== undefined) {
    warnings.push(`processes: ${describeValue(raw.processes)} is not a list of processes; ${fallback.processes.length === 0 ? 'no processes were' : 'the default processes were'} used instead.`);
  }
  // unique uids
  const seen = new Set<string>();
  for (const p of procs) {
    if (seen.has(p.uid)) p.uid = newUid();
    seen.add(p.uid);
  }
  const out: ScenarioForm = {
    name: textValue(raw.name, fallback.name, 200),
    presetId: typeof raw.presetId === 'string' && raw.presetId.length <= 64 ? raw.presetId : null,
    depth: textValue(raw.depth, fallback.depth),
    area: textValue(raw.area, fallback.area),
    closed: bool(raw.closed, fallback.closed),
    residenceTime: textValue(raw.residenceTime, fallback.residenceTime),
    duration: textValue(raw.duration, fallback.duration),
    outputStep: textValue(raw.outputStep, fallback.outputStep),
    initial: sanitizeWater(raw.initial, fallback.initial, warnings, 'initial'),
    inflowMode: raw.inflowMode === 'custom' || raw.inflowMode === 'initial' ? raw.inflowMode : fallback.inflowMode,
    inflow: sanitizeWater(raw.inflow, fallback.inflow, warnings, 'inflow'),
    atmosphere: {
      mode: atm.mode === 'xCO2' || atm.mode === 'pCO2' || atm.mode === 'settings' ? atm.mode : fallback.atmosphere.mode,
      xCO2: textValue(atm.xCO2, fallback.atmosphere.xCO2),
      pCO2: textValue(atm.pCO2, fallback.atmosphere.pCO2),
      pressureAtm: textValue(atm.pressureAtm, fallback.atmosphere.pressureAtm),
    },
    wind: sanitizeForcing(raw.wind, fallback.wind, warnings, 'wind'),
    gas: sanitizeGas(raw.gas, fallback.gas, warnings, 'gas'),
    co2Exchange: bool(raw.co2Exchange, fallback.co2Exchange),
    oxygenExchange: bool(raw.oxygenExchange, fallback.oxygenExchange),
    temperatureMode: raw.temperatureMode === 'forcing' || raw.temperatureMode === 'water' ? raw.temperatureMode : fallback.temperatureMode,
    temperature: sanitizeForcing(raw.temperature, fallback.temperature, warnings, 'temperature'),
    salinityMode: raw.salinityMode === 'prescribed' || raw.salinityMode === 'flushing' ? raw.salinityMode : fallback.salinityMode,
    salinity: sanitizeForcing(raw.salinity, fallback.salinity, warnings, 'salinity'),
    processes: Array.isArray(raw.processes) ? procs : structuredCloneScenario(fallback).processes,
    receiving: {
      enabled: bool(rec.enabled, fallback.receiving.enabled),
      depth: textValue(rec.depth, fallback.receiving.depth),
      windSpeed: textValue(rec.windSpeed, fallback.receiving.windSpeed),
      timeAtSurface: textValue(rec.timeAtSurface, fallback.receiving.timeAtSurface),
      infinite: bool(rec.infinite, fallback.receiving.infinite),
      gasMode: rec.gasMode === 'custom' || rec.gasMode === 'box' ? rec.gasMode : fallback.receiving.gasMode,
      gas: sanitizeGas(rec.gas, fallback.receiving.gas, warnings, 'receiving.gas'),
      // absent in scenarios saved before the option existed: the in-situ background they were run with
      background: rec.background === 'airEquilibrium' || rec.background === 'inSitu' ? rec.background : (fallback.receiving.background ?? 'inSitu'),
    },
    sweep: textValue(raw.sweep, fallback.sweep, 200),
  };
  reportReplaced(raw, out, '', warnings);
  reportReplaced(atm, out.atmosphere, 'atmosphere', warnings);
  reportReplaced(rec, out.receiving, 'receiving', warnings);
  return out;
}

/** Deep copy of a scenario (plain JSON data). */
export function structuredCloneScenario(s: ScenarioForm): ScenarioForm {
  return JSON.parse(JSON.stringify(s)) as ScenarioForm;
}

// ---------------------------------------------------------------------------------------------------------------
// Scenario file
// ---------------------------------------------------------------------------------------------------------------

/** The air a scenario runs with at t = 0, as a scenario file records it (null values: the inputs give no valid air). */
export interface AtmosphereUsed {
  /** 'settings': the atmosphere in Settings; 'xCO2' or 'pCO2': the tab's own */
  mode: AtmosphereForm['mode'];
  /** CO₂ mole fraction in dry air, ppm */
  xCO2: number | null;
  /** barometric pressure, atm */
  pressureAtm: number | null;
  /** pCO₂ of the moist air at the sea surface at the box's starting temperature and salinity, µatm */
  pCO2AtStart: number | null;
}

/** The air `scenario` runs with under `ctx`, from the same function that builds the run. */
export function atmosphereUsed(scenario: ScenarioForm, ctx: BuildContext): AtmosphereUsed {
  const air = buildBoxConfig(scenario, ctx).air;
  return { mode: scenario.atmosphere.mode, xCO2: air?.xCO2 ?? null, pressureAtm: air?.pressureAtm ?? null, pCO2AtStart: air?.pCO2 ?? null };
}

export const SCENARIO_FILE_NOTE =
  'atmosphereUsed is the air this scenario ran with at t = 0: mode "settings" followed the atmosphere in Settings, "xCO2" or "pCO2" ' +
  'set the tab’s own; xCO2 in ppm (dry air), pressureAtm in atm, pCO2AtStart in µatm (moist air at the box’s starting temperature and ' +
  'salinity). settings holds the constants and the atmosphere in Settings when the file was saved; that atmosphere applies only when ' +
  'the mode is "settings".';

export interface ScenarioFile {
  kind: typeof SCENARIO_FILE_KIND;
  version: typeof SCENARIO_VERSION;
  app: string;
  savedAt: string;
  note?: string;
  /** the air the scenario ran with (absent in files saved before it was recorded) */
  atmosphereUsed?: AtmosphereUsed;
  /** constants and atmosphere in Settings when the file was saved (the atmosphere applies only to mode 'settings') */
  settings?: { options: EngineOptions; atmosphere: AtmosphereSettings };
  scenario: ScenarioForm;
}

/** The scenario file: the inputs, the air they ran with and the Settings in use (`settings`: options and atmosphere). */
export function serializeScenario(scenario: ScenarioForm, settings: BuildContext, now = new Date()): string {
  const file: ScenarioFile = {
    kind: SCENARIO_FILE_KIND,
    version: SCENARIO_VERSION,
    app: 'Water Chemistry Simulator — Time & exchange',
    savedAt: now.toISOString(),
    note: SCENARIO_FILE_NOTE,
    atmosphereUsed: atmosphereUsed(scenario, settings),
    settings: { options: settings.options, atmosphere: { xCO2: settings.atmosphere.xCO2, pressureAtm: settings.atmosphere.pressureAtm } },
    scenario,
  };
  return JSON.stringify(file, null, 2);
}

export interface ImportedScenario {
  scenario: ScenarioForm;
  /** constants in Settings when the file was saved; null when the file does not record them or they are not recognised */
  savedOptions: EngineOptions | null;
  /** atmosphere in Settings when the file was saved; null when the file does not record it or it is not one Settings accepts */
  savedAtmosphere: AtmosphereSettings | null;
  /** fields that could not be used, and what the file does not record (savedOptions / savedAtmosphere null) */
  warnings: string[];
}

const OPTION_CHOICES: { [K in keyof EngineOptions]: readonly EngineOptions[K][] } = {
  k1k2: K1K2_OPTIONS,
  kso4: KSO4_OPTIONS,
  kf: KF_OPTIONS,
  totalBoron: BORON_OPTIONS,
  pHScale: PH_SCALES,
};
const OPTION_KEYS = Object.keys(OPTION_CHOICES) as (keyof EngineOptions)[];

/** A constant set read from a file: every option must be one the engine offers, else null. */
export function readSavedOptions(raw: unknown): EngineOptions | null {
  if (!isRecord(raw)) return null;
  const ok = OPTION_KEYS.every((k) => (OPTION_CHOICES[k] as readonly unknown[]).includes(raw[k]));
  return ok ? (Object.fromEntries(OPTION_KEYS.map((k) => [k, raw[k]])) as unknown as EngineOptions) : null;
}

/**
 * A Settings atmosphere read from a file: finite numbers inside the limits Settings itself accepts (sanitizeAtmosphere,
 * src/ui/settings/atmosphere.ts: xCO₂ 0–1e6 ppm, pressure 0.05–10 atm), else null. The tab's own xCO₂ mode accepts
 * every such atmosphere.
 */
export function readSavedAtmosphere(raw: unknown): AtmosphereSettings | null {
  return sanitizeAtmosphere(raw);
}

function describeRawOptions(raw: unknown): string {
  if (!isRecord(raw)) return describeValue(raw);
  const bad = OPTION_KEYS.filter((k) => !(OPTION_CHOICES[k] as readonly unknown[]).includes(raw[k]));
  return bad.map((k) => `${k} ${raw[k] === undefined ? 'missing' : describeValue(raw[k])}`).join(', ');
}

function describeRawAtmosphere(raw: unknown): string {
  return isRecord(raw) ? `xCO₂ ${describeValue(raw.xCO2)}, pressure ${describeValue(raw.pressureAtm)}` : describeValue(raw);
}

/** Parse a scenario file; throws an Error with a readable message when it is not one. */
export function parseScenarioFile(text: string): ImportedScenario {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (!isRecord(raw) || raw.kind !== SCENARIO_FILE_KIND) {
    throw new Error('This is not a Time & exchange scenario file (missing "kind": "wcs.timeExchange.scenario").');
  }
  if (raw.version !== SCENARIO_VERSION) throw new Error(`Unsupported scenario file version ${String(raw.version)} (expected ${SCENARIO_VERSION}).`);
  const warnings: string[] = [];
  const scenario = sanitizeScenario(raw.scenario, BLANK_SCENARIO, warnings);
  const settings = isRecord(raw.settings) ? raw.settings : {};
  const savedOptions = readSavedOptions(settings.options);
  if (!savedOptions) {
    warnings.push(
      settings.options === undefined
        ? 'The file does not record the constants it was saved with; the constants in use apply, so results can differ from those saved.'
        : `The constants recorded in the file were not recognised (${describeRawOptions(settings.options)}); the constants in use apply, so results can differ from those saved.`,
    );
  }
  const savedAtmosphere = readSavedAtmosphere(settings.atmosphere);
  if (!savedAtmosphere) {
    const what =
      settings.atmosphere === undefined
        ? 'The file does not record the atmosphere in Settings when it was saved'
        : `The Settings atmosphere recorded in the file is not valid (${describeRawAtmosphere(settings.atmosphere)})`;
    warnings.push(
      scenario.atmosphere.mode === 'settings'
        ? `${what}. This scenario follows the atmosphere in Settings, so it runs with the one in use now and results can differ from those saved.`
        : `${what}. This scenario sets its own air, so its results do not depend on it.`,
    );
  }
  return { scenario, savedOptions, savedAtmosphere, warnings };
}

// ---------------------------------------------------------------------------------------------------------------
// Comparing a file's Settings with the session
// ---------------------------------------------------------------------------------------------------------------

export function sameOptions(a: EngineOptions, b: EngineOptions): boolean {
  return OPTION_KEYS.every((k) => a[k] === b[k]);
}

/** Names of the options in which two constant sets differ, e.g. ['K1, K2', 'total boron']. */
export function differingOptions(a: EngineOptions, b: EngineOptions): string[] {
  const names: Record<keyof EngineOptions, string> = { k1k2: 'K1, K2', kso4: 'KSO4', kf: 'KF', totalBoron: 'total boron', pHScale: 'pH scale' };
  return OPTION_KEYS.filter((k) => a[k] !== b[k]).map((k) => names[k]);
}

/** “Preset label” for a named constant set; a custom set is spelt out option by option. */
export function describeConstantSet(o: EngineOptions): string {
  const preset = CONSTANT_PRESETS.find((p) => sameOptions(p.options, o));
  if (preset) return `“${preset.label}”`;
  return (
    `a custom constant set (K1, K2: ${K1K2_INFO[o.k1k2].short}; KSO4: ${KSO4_INFO[o.kso4].short}; KF: ${KF_INFO[o.kf].short}; ` +
    `total boron: ${BORON_INFO[o.totalBoron].short}; pH: ${PH_SCALE_LABEL[o.pHScale]})`
  );
}

/**
 * The Settings atmosphere a scenario was saved with, when the current one gives other results: only for a scenario
 * whose atmosphere follows Settings (a tab with its own xCO₂ or pCO₂ does not depend on Settings) and only when xCO₂ or
 * pressure differ.
 */
export function savedAtmosphereMismatch(
  mode: AtmosphereForm['mode'],
  saved: AtmosphereSettings | null,
  current: AtmosphereSettings,
): AtmosphereSettings | null {
  if (mode !== 'settings' || !saved) return null;
  return saved.xCO2 !== current.xCO2 || saved.pressureAtm !== current.pressureAtm ? saved : null;
}

/**
 * The tab's atmosphere switched to its own xCO₂ with the saved values: with the run built from the same numbers, a
 * scenario that followed Settings reproduces the saved configuration whatever Settings hold now.
 */
export function ownAtmosphereFrom(form: AtmosphereForm, saved: AtmosphereSettings): AtmosphereForm {
  return { ...form, mode: 'xCO2', xCO2: String(saved.xCO2), pressureAtm: String(saved.pressureAtm) };
}

/** True while the tab's atmosphere is the one ownAtmosphereFrom set for `saved`. */
export function usesOwnAtmosphere(form: AtmosphereForm, saved: AtmosphereSettings): boolean {
  return form.mode === 'xCO2' && form.xCO2 === String(saved.xCO2) && form.pressureAtm === String(saved.pressureAtm);
}
