/**
 * Module 3 scenario model: every input of the Time & exchange tab as editable text, its conversion to the box
 * model's BoxConfig (src/models/box.ts) with field-level errors, persistence ('wcs.timeExchange.v1') and the JSON
 * scenario file. Pure TS (no DOM) so it is unit-tested in Node.
 *
 * Only physical impossibilities and the model's own preconditions are rejected here; runBox re-validates everything
 * and the engine reports values outside the published ranges of the constants.
 */
import { atmosphericPCO2, type EngineOptions } from '../../../engine';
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

const s64 = (v: unknown, fallback: string) => (typeof v === 'string' && v.length <= 64 ? v : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

function sanitizeGas(raw: unknown, fallback: GasForm): GasForm {
  if (!isRecord(raw)) return { ...fallback };
  return {
    method: GAS_METHODS.includes(raw.method as GasTransferMethod) ? (raw.method as GasTransferMethod) : fallback.method,
    schmidtExponent: s64(raw.schmidtExponent, fallback.schmidtExponent),
    currentSpeed: s64(raw.currentSpeed, fallback.currentSpeed),
    depthMode: raw.depthMode === 'custom' || raw.depthMode === 'box' ? raw.depthMode : fallback.depthMode,
    depth: s64(raw.depth, fallback.depth),
    k600: s64(raw.k600, fallback.k600),
  };
}

function sanitizeProcess(raw: unknown, warnings: string[]): ProcessForm | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.processId !== 'string' || !isProcessId(raw.processId)) {
    warnings.push(`Process "${String(raw.processId)}" is not in the registry and was dropped.`);
    return null;
  }
  const def = getProcess(raw.processId);
  const params: Record<string, string> = {};
  if (isRecord(raw.params)) {
    for (const pd of def.params) {
      const v = raw.params[pd.key];
      if (typeof v === 'string' && v.length <= 64) params[pd.key] = v;
      else if (typeof v === 'number' && Number.isFinite(v)) params[pd.key] = String(v);
    }
  }
  return {
    uid: typeof raw.uid === 'string' && /^[\w-]{1,40}$/.test(raw.uid) ? raw.uid : newUid(),
    enabled: bool(raw.enabled, true),
    processId: def.id,
    label: typeof raw.label === 'string' && raw.label.length <= 200 ? raw.label : '',
    params,
    unit: raw.unit === 'mmol/m2/d' || raw.unit === 'umol/kg/d' ? raw.unit : 'umol/kg/d',
    rate: sanitizeForcing(raw.rate, constantForm(0)),
  };
}

/** Accept a stored or imported scenario; invalid fields fall back to `fallback` and are listed in `warnings`. */
export function sanitizeScenario(raw: unknown, fallback: ScenarioForm = BLANK_SCENARIO, warnings: string[] = []): ScenarioForm {
  if (!isRecord(raw)) {
    warnings.push('No scenario found; defaults used.');
    return structuredCloneScenario(fallback);
  }
  const atm = isRecord(raw.atmosphere) ? raw.atmosphere : {};
  const rec = isRecord(raw.receiving) ? raw.receiving : {};
  const procs: ProcessForm[] = [];
  if (Array.isArray(raw.processes)) {
    for (const p of raw.processes.slice(0, MAX_PROCESSES)) {
      const s = sanitizeProcess(p, warnings);
      if (s) procs.push(s);
    }
    if (raw.processes.length > MAX_PROCESSES) warnings.push(`Only the first ${MAX_PROCESSES} processes were kept.`);
  }
  // unique uids
  const seen = new Set<string>();
  for (const p of procs) {
    if (seen.has(p.uid)) p.uid = newUid();
    seen.add(p.uid);
  }
  return {
    name: typeof raw.name === 'string' && raw.name.length <= 200 ? raw.name : fallback.name,
    presetId: typeof raw.presetId === 'string' && raw.presetId.length <= 64 ? raw.presetId : null,
    depth: s64(raw.depth, fallback.depth),
    area: s64(raw.area, fallback.area),
    closed: bool(raw.closed, fallback.closed),
    residenceTime: s64(raw.residenceTime, fallback.residenceTime),
    duration: s64(raw.duration, fallback.duration),
    outputStep: s64(raw.outputStep, fallback.outputStep),
    initial: sanitizeWater(raw.initial, fallback.initial),
    inflowMode: raw.inflowMode === 'custom' || raw.inflowMode === 'initial' ? raw.inflowMode : fallback.inflowMode,
    inflow: sanitizeWater(raw.inflow, fallback.inflow),
    atmosphere: {
      mode: atm.mode === 'xCO2' || atm.mode === 'pCO2' || atm.mode === 'settings' ? atm.mode : fallback.atmosphere.mode,
      xCO2: s64(atm.xCO2, fallback.atmosphere.xCO2),
      pCO2: s64(atm.pCO2, fallback.atmosphere.pCO2),
      pressureAtm: s64(atm.pressureAtm, fallback.atmosphere.pressureAtm),
    },
    wind: sanitizeForcing(raw.wind, fallback.wind),
    gas: sanitizeGas(raw.gas, fallback.gas),
    co2Exchange: bool(raw.co2Exchange, fallback.co2Exchange),
    oxygenExchange: bool(raw.oxygenExchange, fallback.oxygenExchange),
    temperatureMode: raw.temperatureMode === 'forcing' || raw.temperatureMode === 'water' ? raw.temperatureMode : fallback.temperatureMode,
    temperature: sanitizeForcing(raw.temperature, fallback.temperature),
    salinityMode: raw.salinityMode === 'prescribed' || raw.salinityMode === 'flushing' ? raw.salinityMode : fallback.salinityMode,
    salinity: sanitizeForcing(raw.salinity, fallback.salinity),
    processes: Array.isArray(raw.processes) ? procs : structuredCloneScenario(fallback).processes,
    receiving: {
      enabled: bool(rec.enabled, fallback.receiving.enabled),
      depth: s64(rec.depth, fallback.receiving.depth),
      windSpeed: s64(rec.windSpeed, fallback.receiving.windSpeed),
      timeAtSurface: s64(rec.timeAtSurface, fallback.receiving.timeAtSurface),
      infinite: bool(rec.infinite, fallback.receiving.infinite),
      gasMode: rec.gasMode === 'custom' || rec.gasMode === 'box' ? rec.gasMode : fallback.receiving.gasMode,
      gas: sanitizeGas(rec.gas, fallback.receiving.gas),
      // absent in scenarios saved before the option existed: the in-situ background they were run with
      background: rec.background === 'airEquilibrium' || rec.background === 'inSitu' ? rec.background : (fallback.receiving.background ?? 'inSitu'),
    },
    sweep: typeof raw.sweep === 'string' && raw.sweep.length <= 200 ? raw.sweep : fallback.sweep,
  };
}

/** Deep copy of a scenario (plain JSON data). */
export function structuredCloneScenario(s: ScenarioForm): ScenarioForm {
  return JSON.parse(JSON.stringify(s)) as ScenarioForm;
}

// ---------------------------------------------------------------------------------------------------------------
// Scenario file
// ---------------------------------------------------------------------------------------------------------------

export interface ScenarioFile {
  kind: typeof SCENARIO_FILE_KIND;
  version: typeof SCENARIO_VERSION;
  app: string;
  savedAt: string;
  scenario: ScenarioForm;
  /** global settings when the file was saved (informational: constants are chosen in the settings drawer) */
  settings?: { options: EngineOptions; atmosphere: { xCO2: number; pressureAtm: number } };
}

export function serializeScenario(
  scenario: ScenarioForm,
  settings: { options: EngineOptions; atmosphere: { xCO2: number; pressureAtm: number } },
  now = new Date(),
): string {
  const file: ScenarioFile = {
    kind: SCENARIO_FILE_KIND,
    version: SCENARIO_VERSION,
    app: 'Water Chemistry Simulator — Time & exchange',
    savedAt: now.toISOString(),
    scenario,
    settings,
  };
  return JSON.stringify(file, null, 2);
}

export interface ImportedScenario {
  scenario: ScenarioForm;
  settings: ScenarioFile['settings'] | null;
  warnings: string[];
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
  let settings: ScenarioFile['settings'] | null = null;
  if (isRecord(raw.settings) && isRecord(raw.settings.options) && isRecord(raw.settings.atmosphere)) {
    settings = raw.settings as ScenarioFile['settings'];
  }
  return { scenario, settings: settings ?? null, warnings };
}
