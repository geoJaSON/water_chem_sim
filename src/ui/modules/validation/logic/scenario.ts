/**
 * Validation-tab state: what persists in localStorage ('wcs.validation.v1') and what a saved view file (JSON) holds:
 * the selected view, the target filters and whether the intro is open. Results are not stored: they are recomputed by
 * "Run all checks" (and can be downloaded as CSV or JSON). Everything read back is sanitised field by field.
 * Pure TS (no DOM).
 */
import { isRecord } from '../../../lib/storage';
import { DEFAULT_FILTERS, type Filters, type OutcomeFilter, type TargetModule, type TargetStatus } from './results';

export const STORAGE_KEY = 'wcs.validation.v1';
export const SCENARIO_APP = 'water-chemistry-simulator';
export const SCENARIO_MODULE = 'validation';

export type ViewId = 'targets' | 'pyco2sys' | 'seacarb' | 'meaning';
export const VIEW_IDS: readonly ViewId[] = ['targets', 'pyco2sys', 'seacarb', 'meaning'];

export interface ValidationState {
  version: 1;
  view: ViewId;
  filters: Filters;
  introOpen: boolean;
}

export function defaultState(): ValidationState {
  return { version: 1, view: 'targets', filters: { ...DEFAULT_FILTERS }, introOpen: true };
}

const MODULES: readonly ('all' | TargetModule)[] = ['all', 'engine', 'processes', 'box', 'reef'];
const STATUSES: readonly ('all' | TargetStatus)[] = ['all', 'R', 'P', 'X'];
const OUTCOMES: readonly OutcomeFilter[] = ['all', 'pass', 'problem', 'notRun'];

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T, name: string, warnings?: string[]): T {
  if (v === undefined) return fallback;
  if (typeof v === 'string' && (allowed as readonly string[]).includes(v)) return v as T;
  warnings?.push(`Unknown ${name} "${String(v)}" ignored.`);
  return fallback;
}

export function sanitizeFilters(raw: unknown, warnings?: string[]): Filters {
  const d = DEFAULT_FILTERS;
  if (!isRecord(raw)) return { ...d };
  return {
    module: pick(raw.module, MODULES, d.module, 'module filter', warnings),
    status: pick(raw.status, STATUSES, d.status, 'status filter', warnings),
    outcome: pick(raw.outcome, OUTCOMES, d.outcome, 'outcome filter', warnings),
    query: typeof raw.query === 'string' ? raw.query.slice(0, 200) : d.query,
  };
}

export function sanitizeState(raw: unknown, warnings?: string[]): ValidationState {
  const d = defaultState();
  if (!isRecord(raw)) return d;
  return {
    version: 1,
    view: pick(raw.view, VIEW_IDS, d.view, 'view', warnings),
    filters: sanitizeFilters(raw.filters, warnings),
    introOpen: typeof raw.introOpen === 'boolean' ? raw.introOpen : d.introOpen,
  };
}

export interface ScenarioFile {
  app: string;
  module: string;
  version: 1;
  savedAt: string;
  state: ValidationState;
}

export function toScenarioFile(state: ValidationState, savedAt = new Date().toISOString()): ScenarioFile {
  return { app: SCENARIO_APP, module: SCENARIO_MODULE, version: 1, savedAt, state };
}

export type ScenarioParse = { ok: true; state: ValidationState; warnings: string[] } | { ok: false; error: string };

export function parseScenarioFile(text: string): ScenarioParse {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' };
  }
  if (!isRecord(raw)) return { ok: false, error: 'The file does not contain a saved view.' };
  if (raw.module !== SCENARIO_MODULE) return { ok: false, error: `This is not a Validation-tab file (module: ${String(raw.module ?? 'missing')}).` };
  if (raw.version !== 1) return { ok: false, error: `Unsupported file version ${String(raw.version)}.` };
  const warnings: string[] = [];
  return { ok: true, state: sanitizeState(raw.state, warnings), warnings };
}
