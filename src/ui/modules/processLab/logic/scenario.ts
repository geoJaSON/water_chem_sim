/**
 * Process-lab state: what persists in localStorage ('wcs.processLab.v1') and what a scenario JSON file holds.
 * Everything read back (storage or file) is sanitised field by field: unknown or invalid values fall back to
 * defaults, invalid steps are dropped with a warning. Pure TS (no DOM).
 *
 * A field-data CSV is kept whole whatever its length (the analysis reads the header and the first CSV_ROW_LIMIT rows).
 * Browser storage keeps it only up to STORED_CSV_LIMIT characters: a longer one is stored as a marker, and restoring
 * that marker gives a warning. Scenario files always hold the whole CSV.
 *
 * A scenario file records the constants and the Settings atmosphere in use when it was saved. On loading, the lab
 * says what differs from the current session (scenarioLoadNotice) and offers to use the saved values.
 */
import type { EngineOptions } from '../../../../engine';
import { CONSTANT_PRESETS } from '../../../../engine/presets';
import { CONCENTRATION_FIELDS, isProcessId, resolveParams, getProcess, type Atmosphere, type ParamValues, type WaterState } from '../../../../processes';
import { isRecord } from '../../../lib/storage';
import { sanitizeAtmosphere } from '../../../settings/atmosphere';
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
} from '../../../settings/optionInfo';
import type { AcidFate, CandidateId, SequenceBasis } from './analysis';
import { CANDIDATES } from './analysis';
import type { LabAction, ProcessPart } from './lab';
import { OM_PRESET_OPTIONS, PALETTE_CATEGORIES, defaultAllCardSettings, sanitizeAllCardSettings, type CardSettings, type PaletteCategory } from './palette';
import { SHARIFIAN_CASES } from './presets';
import {
  defaultAtmosphereForm,
  defaultWaterForm,
  sanitizeAtmosphereForm,
  sanitizeWaterForm,
  type AtmosphereForm,
  type AtmosphereMode,
  type WaterForm,
} from './water';

export const STORAGE_KEY = 'wcs.processLab.v1';
export const SCENARIO_APP = 'water-chemistry-simulator';
export const SCENARIO_MODULE = 'processLab';

export type ViewId = 'bench' | 'calcification' | 'builder' | 'electro' | 'field';
export const VIEW_IDS: ViewId[] = ['bench', 'calcification', 'builder', 'electro', 'field'];

export type CategoryFilter = PaletteCategory | 'all';

export interface TeachSettings {
  amount: string;
  basis: SequenceBasis;
  /** water depth for the illustrative equilibration timescale, m */
  depth: string;
}

export interface BuilderSettings {
  scale: string;
  basis: SequenceBasis;
  omPreset: string;
  amounts: Record<CandidateId, string>;
}

export interface ElectroSettings {
  caseId: string;
  x: string;
  p: string;
  fate: AcidFate;
  stripped: string;
  /** CaCO₃ per kg drawn on the diagram, µmol/kg */
  amount: string;
}

export type ReferenceMode = 'mean' | 'lab' | 'custom';

export interface FieldSettings {
  source: 'tomasetti' | 'user';
  csv: string;
  control: string;
  reference: ReferenceMode;
  refT: string;
  refS: string;
  showVectors: boolean;
  showMean: boolean;
}

export interface LabState {
  version: 1;
  view: ViewId;
  start: WaterForm;
  atmosphere: AtmosphereForm;
  actions: LabAction[];
  redo: LabAction[];
  cards: Record<string, CardSettings>;
  category: CategoryFilter;
  showVectors: boolean;
  introOpen: boolean;
  teach: TeachSettings;
  builder: BuilderSettings;
  electro: ElectroSettings;
  field: FieldSettings;
}

function defaultAmounts(): Record<CandidateId, string> {
  const out = {} as Record<CandidateId, string>;
  for (const c of CANDIDATES) out[c.id] = '0';
  return out;
}

export function defaultLabState(): LabState {
  const c4 = SHARIFIAN_CASES[3];
  return {
    version: 1,
    view: 'bench',
    start: defaultWaterForm(),
    atmosphere: defaultAtmosphereForm(),
    actions: [],
    redo: [],
    cards: defaultAllCardSettings(),
    category: 'carbonate',
    showVectors: true,
    introOpen: true,
    teach: { amount: '50', basis: 'equilibrated', depth: '2' },
    builder: { scale: '50', basis: 'equilibrated', omPreset: 'redfield', amounts: defaultAmounts() },
    electro: { caseId: c4.id, x: String(c4.x), p: String(c4.p), fate: 'returned', stripped: String(c4.feedDIC), amount: '50' },
    field: { source: 'tomasetti', csv: '', control: 'SC', reference: 'mean', refT: '25', refS: '29', showVectors: true, showMean: true },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Sanitising
// ---------------------------------------------------------------------------------------------------------------

const str = (v: unknown, fallback: string, max = 64) => (typeof v === 'string' && v.length < max ? v : fallback);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function sanitizeParams(processId: string, raw: unknown): ParamValues | undefined | null {
  if (raw == null) return undefined;
  if (!isRecord(raw)) return null;
  const values: Partial<ParamValues> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!finite(v)) return null;
    values[k] = v;
  }
  try {
    return resolveParams(getProcess(processId), values);
  } catch {
    return null;
  }
}

export function sanitizeWaterState(raw: unknown): WaterState | null {
  if (!isRecord(raw)) return null;
  const keys = ['temperature', 'salinity', 'pressure', ...CONCENTRATION_FIELDS] as const;
  const out = {} as WaterState;
  for (const k of keys) {
    const v = raw[k];
    if (!finite(v)) return null;
    out[k] = v;
  }
  return out;
}

function sanitizePart(raw: unknown): ProcessPart | null {
  if (!isRecord(raw) || typeof raw.processId !== 'string' || !isProcessId(raw.processId) || !finite(raw.extent)) return null;
  const params = sanitizeParams(raw.processId, raw.params);
  if (params === null) return null;
  return params ? { processId: raw.processId, extent: raw.extent, params } : { processId: raw.processId, extent: raw.extent };
}

export function sanitizeAction(raw: unknown): LabAction | null {
  if (!isRecord(raw)) return null;
  switch (raw.kind) {
    case 'process': {
      const part = sanitizePart(raw);
      return part ? { kind: 'process', ...part } : null;
    }
    case 'composite': {
      if (!Array.isArray(raw.parts) || raw.parts.length === 0 || raw.parts.length > 8) return null;
      const parts: ProcessPart[] = [];
      for (const p of raw.parts) {
        const s = sanitizePart(p);
        if (!s) return null;
        parts.push(s);
      }
      return { kind: 'composite', title: str(raw.title, 'Combined step', 300), parts };
    }
    case 'equilibrate':
      return finite(raw.fraction) && raw.fraction >= 0 && raw.fraction <= 1 ? { kind: 'equilibrate', fraction: raw.fraction } : null;
    case 'mix': {
      const w = sanitizeWaterState(raw.endMember);
      if (!w || !finite(raw.fractionCurrent) || !(raw.fractionCurrent > 0 && raw.fractionCurrent <= 1)) return null;
      const base = { kind: 'mix' as const, endMember: w, endMemberLabel: str(raw.endMemberLabel, 'end-member', 200), fractionCurrent: raw.fractionCurrent };
      // files from before the flag replay the stored end-member DIC as they did (flag absent = false)
      return raw.endMemberAtEquilibrium === true ? { ...base, endMemberAtEquilibrium: true } : base;
    }
    case 'scale':
      return finite(raw.factor) && raw.factor > 0 ? { kind: 'scale', factor: raw.factor } : null;
    case 'temperature':
      return finite(raw.temperature) ? { kind: 'temperature', temperature: raw.temperature } : null;
    default:
      return null;
  }
}

function sanitizeActions(raw: unknown, warnings: string[], what: string, consequence = ''): LabAction[] {
  if (!Array.isArray(raw)) return [];
  const out: LabAction[] = [];
  let dropped = 0;
  for (const a of raw.slice(0, 500)) {
    const s = sanitizeAction(a);
    if (s) out.push(s);
    else dropped++;
  }
  if (raw.length > 500) warnings.push(`Only the first 500 ${what} were kept.`);
  if (dropped > 0) warnings.push(`${dropped} ${what} could not be read and ${dropped === 1 ? 'was' : 'were'} dropped.${consequence}`);
  return out;
}

const SEQUENCE_BASES: SequenceBasis[] = ['equilibrated', 'asis'];
const FATES: AcidFate[] = ['returned', 'isolated', 'stripped'];

export function sanitizeLabState(raw: unknown, warnings: string[] = []): LabState {
  const d = defaultLabState();
  if (!isRecord(raw)) return d;
  const teach = isRecord(raw.teach) ? raw.teach : {};
  const builder = isRecord(raw.builder) ? raw.builder : {};
  const electro = isRecord(raw.electro) ? raw.electro : {};
  const field = isRecord(raw.field) ? raw.field : {};
  const amountsRaw = isRecord(builder.amounts) ? builder.amounts : {};
  const amounts = defaultAmounts();
  for (const c of CANDIDATES) amounts[c.id] = str(amountsRaw[c.id], '0');
  const categories: CategoryFilter[] = ['all', ...PALETTE_CATEGORIES.map((c) => c.id)];
  return {
    version: 1,
    view: VIEW_IDS.includes(raw.view as ViewId) ? (raw.view as ViewId) : d.view,
    start: sanitizeWaterForm(raw.start, d.start),
    atmosphere: sanitizeAtmosphereForm(raw.atmosphere),
    actions: sanitizeActions(
      raw.actions,
      warnings,
      'step(s)',
      ' Any step after a dropped step now starts from a different water, so its results can differ from those saved.',
    ),
    redo: sanitizeActions(raw.redo, warnings, 'undone step(s)'),
    cards: sanitizeAllCardSettings(raw.cards),
    category: categories.includes(raw.category as CategoryFilter) ? (raw.category as CategoryFilter) : d.category,
    showVectors: typeof raw.showVectors === 'boolean' ? raw.showVectors : d.showVectors,
    introOpen: typeof raw.introOpen === 'boolean' ? raw.introOpen : d.introOpen,
    teach: {
      amount: str(teach.amount, d.teach.amount),
      basis: SEQUENCE_BASES.includes(teach.basis as SequenceBasis) ? (teach.basis as SequenceBasis) : d.teach.basis,
      depth: str(teach.depth, d.teach.depth),
    },
    builder: {
      scale: str(builder.scale, d.builder.scale),
      basis: SEQUENCE_BASES.includes(builder.basis as SequenceBasis) ? (builder.basis as SequenceBasis) : d.builder.basis,
      omPreset:
        typeof builder.omPreset === 'string' && OM_PRESET_OPTIONS.some((o) => o.id === builder.omPreset && o.id !== 'custom')
          ? builder.omPreset
          : d.builder.omPreset,
      amounts,
    },
    electro: {
      caseId: typeof electro.caseId === 'string' && (electro.caseId === 'custom' || SHARIFIAN_CASES.some((c) => c.id === electro.caseId)) ? electro.caseId : d.electro.caseId,
      x: str(electro.x, d.electro.x),
      p: str(electro.p, d.electro.p),
      fate: FATES.includes(electro.fate as AcidFate) ? (electro.fate as AcidFate) : d.electro.fate,
      stripped: str(electro.stripped, d.electro.stripped),
      amount: str(electro.amount, d.electro.amount),
    },
    field: {
      source: field.source === 'user' ? 'user' : 'tomasetti',
      // kept whole: the text is already in memory, and the app accepts and exports a CSV of any length
      csv: typeof field.csv === 'string' ? field.csv : '',
      control: str(field.control, d.field.control, 200),
      reference: field.reference === 'lab' || field.reference === 'custom' || field.reference === 'mean' ? field.reference : d.field.reference,
      refT: str(field.refT, d.field.refT),
      refS: str(field.refS, d.field.refS),
      showVectors: typeof field.showVectors === 'boolean' ? field.showVectors : d.field.showVectors,
      showMean: typeof field.showMean === 'boolean' ? field.showMean : d.field.showMean,
    },
  };
}

/**
 * State restored from localStorage, with the sanitiser's warnings (dropped steps change every later step, so the UI
 * must say so) and a warning for a field-data CSV that was too large to store. Nothing stored (null) is not a
 * change: no warnings.
 */
export function restoreLabState(raw: unknown): { state: LabState; warnings: string[] } {
  const warnings: string[] = [];
  const state = sanitizeLabState(raw, warnings);
  if (raw == null) return { state, warnings: [] };
  const notStored = isRecord(raw) && isRecord(raw.field) ? raw.field.csvNotStored : undefined;
  if (finite(notStored) && notStored > 0 && state.field.csv === '') warnings.push(csvNotRestoredText(notStored));
  return { state, warnings };
}

/**
 * Longest field-data CSV (characters) kept in localStorage. Browser storage is small (a few MB per site in most
 * browsers, shared by every tab of the app), so a longer CSV is kept only in memory and in scenario files, and the user
 * is told.
 */
export const STORED_CSV_LIMIT = 400_000;

/** Field settings as written to localStorage: a CSV over STORED_CSV_LIMIT is replaced by '' and its length. */
export interface StoredFieldSettings extends FieldSettings {
  /** length (characters) of a CSV that was not stored because it is over STORED_CSV_LIMIT */
  csvNotStored?: number;
}

export type StoredLabState = Omit<LabState, 'field'> & { field: StoredFieldSettings };

/** Copy for localStorage: a CSV over STORED_CSV_LIMIT is left out and its length recorded, so a restore can say so. */
export function storableState(state: LabState): StoredLabState {
  if (state.field.csv.length <= STORED_CSV_LIMIT) return state;
  return { ...state, field: { ...state.field, csv: '', csvNotStored: state.field.csv.length } };
}

const count = (n: number) => n.toLocaleString('en-US');

/** Said while a CSV is too large for browser storage (field view, load notice): only scenario files keep it. */
export function csvTooLargeToStoreText(length: number): string {
  return (
    `The field-data CSV has ${count(length)} characters, more than the ${count(STORED_CSV_LIMIT)} kept in browser storage, ` +
    'so it will not be restored when the page is reloaded. Scenario files keep the whole CSV (Save scenario).'
  );
}

/** Said on restore when the stored session had a CSV that was too large to store. */
export function csvNotRestoredText(length: number): string {
  return (
    `The field-data CSV (${count(length)} characters) was more than the ${count(STORED_CSV_LIMIT)} kept in browser storage, ` +
    'so it was not restored. Load the CSV file or a saved scenario again.'
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Scenario files
// ---------------------------------------------------------------------------------------------------------------

/** An atmosphere as Settings holds it: dry-air xCO₂ (ppm) and barometric pressure (atm). */
export type SavedAtmosphere = Atmosphere;

export interface ScenarioFile {
  app: typeof SCENARIO_APP;
  module: typeof SCENARIO_MODULE;
  version: 1;
  savedAt: string;
  /** engine constants in use when saved (the lab can offer to apply them) */
  constants: EngineOptions;
  constantSetLabel: string;
  /**
   * Settings atmosphere when saved. The lab atmosphere itself is in state.atmosphere; when its mode is 'settings' the
   * lab computed with this one, and loading under another Settings atmosphere offers to use it for the lab.
   */
  settingsAtmosphere: SavedAtmosphere;
  state: LabState;
}

export function toScenarioFile(
  state: LabState,
  constants: EngineOptions,
  constantSetLabel: string,
  settingsAtmosphere: SavedAtmosphere,
  savedAt = new Date().toISOString(),
): ScenarioFile {
  return {
    app: SCENARIO_APP,
    module: SCENARIO_MODULE,
    version: 1,
    savedAt,
    constants: { ...constants },
    constantSetLabel,
    settingsAtmosphere: { ...settingsAtmosphere },
    state,
  };
}

export function sanitizeConstants(raw: unknown): EngineOptions | undefined {
  if (!isRecord(raw)) return undefined;
  const ok =
    K1K2_OPTIONS.includes(raw.k1k2 as never) &&
    KSO4_OPTIONS.includes(raw.kso4 as never) &&
    KF_OPTIONS.includes(raw.kf as never) &&
    BORON_OPTIONS.includes(raw.totalBoron as never) &&
    PH_SCALES.includes(raw.pHScale as never);
  if (!ok) return undefined;
  return {
    k1k2: raw.k1k2 as EngineOptions['k1k2'],
    kso4: raw.kso4 as EngineOptions['kso4'],
    kf: raw.kf as EngineOptions['kf'],
    totalBoron: raw.totalBoron as EngineOptions['totalBoron'],
    pHScale: raw.pHScale as EngineOptions['pHScale'],
  };
}

/**
 * A Settings atmosphere read from a file: finite numbers inside the limits Settings itself accepts (sanitizeAtmosphere,
 * src/ui/settings/atmosphere.ts: xCO₂ 0–1e6 ppm, pressure 0.05–10 atm), else undefined. The lab's own xCO₂ mode
 * accepts every such atmosphere.
 */
export function readSavedAtmosphere(raw: unknown): SavedAtmosphere | undefined {
  return sanitizeAtmosphere(raw) ?? undefined;
}

export type ScenarioParse =
  | {
      ok: true;
      state: LabState;
      constants?: EngineOptions;
      constantSetLabel?: string;
      /** Settings atmosphere recorded in the file (undefined when absent or not one Settings could hold) */
      settingsAtmosphere?: SavedAtmosphere;
      warnings: string[];
    }
  | { ok: false; error: string };

export function parseScenarioFile(text: string): ScenarioParse {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' };
  }
  if (!isRecord(raw)) return { ok: false, error: 'The file does not contain a scenario object.' };
  if (raw.module !== SCENARIO_MODULE) {
    return { ok: false, error: `This is not a process-lab scenario (module: ${String(raw.module ?? 'missing')}).` };
  }
  if (raw.version !== 1) return { ok: false, error: `Unsupported scenario version ${String(raw.version)}.` };
  const warnings: string[] = [];
  const state = sanitizeLabState(raw.state, warnings);
  const constants = sanitizeConstants(raw.constants);
  if (raw.constants == null) {
    warnings.push('The file does not record the constants it was saved with; the constants in use are kept, so results can differ from those saved.');
  } else if (!constants) {
    warnings.push('The saved constant set was not recognised; the constants in use are kept, so results can differ from those saved.');
  }
  const settingsAtmosphere = readSavedAtmosphere(raw.settingsAtmosphere);
  // Only a lab that followed Settings computed with the Settings atmosphere; its own xCO₂ or pCO₂ is in the state.
  if (state.atmosphere.mode === 'settings' && !settingsAtmosphere) {
    warnings.push(
      `${raw.settingsAtmosphere == null ? 'The file does not record the Settings atmosphere the lab followed' : 'The Settings atmosphere recorded in the file could not be read'}; ` +
        'the lab follows the atmosphere in Settings, so results that depend on the atmosphere can differ from those saved.',
    );
  }
  return {
    ok: true,
    state,
    constants,
    constantSetLabel: typeof raw.constantSetLabel === 'string' ? raw.constantSetLabel.slice(0, 120) : undefined,
    settingsAtmosphere,
    warnings,
  };
}

export function sameConstants(a: EngineOptions, b: EngineOptions): boolean {
  return a.k1k2 === b.k1k2 && a.kso4 === b.kso4 && a.kf === b.kf && a.totalBoron === b.totalBoron && a.pHScale === b.pHScale;
}

/** “Preset label” for a named constant set; a custom set is spelt out option by option. */
export function describeConstantSet(o: EngineOptions): string {
  const preset = CONSTANT_PRESETS.find((p) => sameConstants(p.options, o));
  if (preset) return `“${preset.label}”`;
  return (
    `a custom constant set (K1, K2: ${K1K2_INFO[o.k1k2].short}; KSO4: ${KSO4_INFO[o.kso4].short}; KF: ${KF_INFO[o.kf].short}; ` +
    `total boron: ${BORON_INFO[o.totalBoron].short}; pH: ${PH_SCALE_LABEL[o.pHScale]})`
  );
}

/** Names of the options in which two constant sets differ, e.g. ['K1, K2', 'total boron']. */
export function differingConstants(a: EngineOptions, b: EngineOptions): string[] {
  const out: string[] = [];
  if (a.k1k2 !== b.k1k2) out.push('K1, K2');
  if (a.kso4 !== b.kso4) out.push('KSO4');
  if (a.kf !== b.kf) out.push('KF');
  if (a.totalBoron !== b.totalBoron) out.push('total boron');
  if (a.pHScale !== b.pHScale) out.push('pH scale');
  return out;
}

/**
 * The Settings atmosphere a scenario was saved with, when the current one gives other results: only for a lab that
 * followed Settings (mode 'settings') and only when xCO₂ or pressure differ. A lab with its own xCO₂ or pCO₂ does not
 * depend on Settings, so there is nothing to report.
 */
export function savedAtmosphereMismatch(
  mode: AtmosphereMode,
  saved: SavedAtmosphere | undefined,
  current: SavedAtmosphere,
): SavedAtmosphere | undefined {
  if (mode !== 'settings' || !saved) return undefined;
  return saved.xCO2 !== current.xCO2 || saved.pressureAtm !== current.pressureAtm ? saved : undefined;
}

/**
 * Notice shown after loading a scenario or restoring the last session. The saved constants and atmosphere are kept
 * so the notice compares them with the current session while it is shown (it updates when Settings change).
 */
export interface LoadNotice {
  title: string;
  warnings: string[];
  /** constants recorded in the scenario file (offered while they differ from the constants in use) */
  savedConstants?: EngineOptions;
  /** Settings atmosphere recorded in the file; set only when the scenario's lab atmosphere followed Settings */
  savedAtmosphere?: SavedAtmosphere;
}

export function scenarioLoadNotice(fileName: string, parsed: Extract<ScenarioParse, { ok: true }>): LoadNotice {
  const warnings = [...parsed.warnings];
  const csvLength = parsed.state.field.csv.length;
  if (csvLength > STORED_CSV_LIMIT) warnings.push(csvTooLargeToStoreText(csvLength));
  return {
    title: `Loaded ${fileName}`,
    warnings,
    savedConstants: parsed.constants,
    savedAtmosphere: parsed.state.atmosphere.mode === 'settings' ? parsed.settingsAtmosphere : undefined,
  };
}
