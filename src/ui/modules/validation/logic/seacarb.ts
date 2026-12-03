/**
 * The documented convention differences between the engine and stock seacarb 3.4.3, summarised from
 * validation/fixtures/seacarb_causes.csv (written by validation/seacarb_reference.R): for each fixture, cause and
 * quantity, seacarb's own size of that cause (max |stock − stock with only that cause switched to the engine's
 * convention|). tests/engine.seacarb.test.ts checks that these causes are the whole difference (docs/VALIDATION.md,
 * "seacarb"). Pure TS (no DOM).
 */
import { parseDelimited } from '../../../lib/csv';

export interface CauseRow {
  fixture: string;
  cause: string;
  quantity: string;
  measure: 'absolute' | 'relative';
  rows: number;
  affectedRows: number;
  maxAbs: number;
  maxRel: number;
  worstId: string;
  description: string;
}

const REQUIRED = ['fixture', 'cause', 'quantity', 'measure', 'rows', 'affected_rows', 'max_abs', 'max_rel', 'worst_id', 'description'];

/** Parse the causes CSV ('#' lines are metadata). Throws with a clear message if the layout is not the expected one. */
export function parseCausesCsv(text: string): { meta: string[]; rows: CauseRow[] } {
  const meta: string[] = [];
  const body: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('#')) meta.push(line.slice(1).trim());
    else if (line.trim() !== '') body.push(line);
  }
  const table = parseDelimited(body.join('\n'), ',');
  const [header, ...data] = table.rows;
  if (!header) throw new Error('seacarb_causes.csv: no header row.');
  const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]));
  const missing = REQUIRED.filter((c) => !(c in idx));
  if (missing.length) throw new Error(`seacarb_causes.csv: missing column(s) ${missing.join(', ')}.`);
  const num = (s: string | undefined) => {
    const v = Number(s);
    return Number.isFinite(v) ? v : Number.NaN;
  };
  const rows = data.map((r) => ({
    fixture: r[idx.fixture],
    cause: r[idx.cause],
    quantity: r[idx.quantity],
    measure: (r[idx.measure] === 'absolute' ? 'absolute' : 'relative') as CauseRow['measure'],
    rows: num(r[idx.rows]),
    affectedRows: num(r[idx.affected_rows]),
    maxAbs: num(r[idx.max_abs]),
    maxRel: num(r[idx.max_rel]),
    worstId: r[idx.worst_id],
    description: r[idx.description],
  }));
  return { meta, rows };
}

/** Largest value with the quantity that produced it. */
export interface Extreme {
  value: number;
  quantity: string;
  fixture: string;
}

export interface CauseSummary {
  cause: string;
  description: string;
  /** fixtures in which the cause changes at least one row */
  fixtures: string[];
  /** largest number of carb() rows it changes (systems or native_systems fixture) */
  rowsAffected: number;
  /** |ΔpH| (carb(), both system fixtures) */
  pH: Extreme | null;
  /** relative change of CO₂*, fCO₂ or pCO₂ */
  gas: Extreme | null;
  /** relative change of CO₃²⁻ or Ω */
  carbonate: Extreme | null;
  /** relative change of an equilibrium constant or total */
  constants: Extreme | null;
  /** relative change of a buffer factor or ψ */
  buffers: Extreme | null;
  /** relative change of an errors() uncertainty */
  uncertainty: Extreme | null;
}

const SYSTEMS = new Set(['systems', 'native_systems']);
const CONSTANTS = new Set(['constants', 'native_constants']);
const GAS = new Set(['CO2', 'fCO2', 'pCO2']);
const CARBONATE = new Set(['CO3', 'OmegaAragonite', 'OmegaCalcite']);

function bump(cur: Extreme | null, value: number, quantity: string, fixture: string): Extreme | null {
  if (!Number.isFinite(value) || value <= 0) return cur;
  return !cur || value > cur.value ? { value, quantity, fixture } : cur;
}

/** One summary per cause, in the order the causes first appear in the file. Only rows with an effect count. */
export function summarizeCauses(rows: readonly CauseRow[]): CauseSummary[] {
  const byCause = new Map<string, CauseSummary>();
  for (const r of rows) {
    let s = byCause.get(r.cause);
    if (!s) {
      s = { cause: r.cause, description: r.description, fixtures: [], rowsAffected: 0, pH: null, gas: null, carbonate: null, constants: null, buffers: null, uncertainty: null };
      byCause.set(r.cause, s);
    }
    if (!(r.affectedRows > 0)) continue;
    if (!s.fixtures.includes(r.fixture)) s.fixtures.push(r.fixture);
    if (SYSTEMS.has(r.fixture)) {
      s.rowsAffected = Math.max(s.rowsAffected, r.affectedRows);
      if (r.quantity === 'pH') s.pH = bump(s.pH, r.maxAbs, r.quantity, r.fixture);
      else if (GAS.has(r.quantity)) s.gas = bump(s.gas, r.maxRel, r.quantity, r.fixture);
      else if (CARBONATE.has(r.quantity)) s.carbonate = bump(s.carbonate, r.maxRel, r.quantity, r.fixture);
    } else if (CONSTANTS.has(r.fixture)) {
      s.constants = bump(s.constants, r.maxRel, r.quantity, r.fixture);
    } else if (r.fixture === 'buffers') {
      s.buffers = bump(s.buffers, r.maxRel, r.quantity, r.fixture);
    } else if (r.fixture === 'errors') {
      s.uncertainty = bump(s.uncertainty, r.maxRel, r.quantity, r.fixture);
    }
  }
  return [...byCause.values()];
}

/** Rows compared per fixture (the `rows` column; the largest value per fixture). */
export function fixtureRowCounts(rows: readonly CauseRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) if (Number.isFinite(r.rows)) out[r.fixture] = Math.max(out[r.fixture] ?? 0, r.rows);
  return out;
}

/** Causes that act in every seacarb comparison, as opposed to option-specific ones (docs/VALIDATION.md). */
export const GENERAL_CAUSES: readonly string[] = ['boron_u74', 'boron_l10', 'total_fluoride', 'total_calcium', 'fugacity_xco2', 'gas_constant'];

/**
 * Sections of validation/report_seacarb.json (written by tests/engine.seacarb.test.ts, REPORT_SECTIONS there) with
 * their labels, in display order. tests/ui.validation.logic.test.ts checks that the report has no other section.
 */
export const SEACARB_REPORT_SECTIONS: readonly [key: string, label: string][] = [
  ['constants', 'Constants (carbfull)'],
  ['systems', 'carb(), six input pairs'],
  ['buffers', 'buffesm(), buffer(), psi()'],
  ['errors', 'errors() uncertainty'],
  ['pHconv', 'pHconv() scale conversions'],
  ['vapour', 'x2pCO2() vapour pressure'],
  ['nativeConstants', 'Constants, seacarb options'],
  ['nativeSystems', 'carb(), seacarb options'],
];

/** Continues "All N tests of the file passed in that run" for the seacarb report: assertions 3–5 are tests. */
export const SEACARB_TESTS_NOTE =
  'including the attribution, no-patching and closed-form checks (assertions 3–5 above), which are pass/fail tests rather than per-value comparisons';
