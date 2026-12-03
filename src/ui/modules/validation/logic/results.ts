/**
 * Live validation-target results: per-target summaries, filters, read-outs, chart data and exports. Pure TS (no DOM),
 * shared by the Validation tab and tests/ui.validation.logic.test.ts. Targets come from src/validation (ENGINE_TARGETS,
 * REEF_TARGETS); every "actual" value in a check was computed by the engine, process lab, box or reef model.
 */
import type { TargetCheck } from '../../../../validation/types';
import type { Cell } from '../../../lib/csv';

export type TargetModule = 'engine' | 'processes' | 'box' | 'reef';
export type TargetStatus = 'R' | 'P' | 'X';
export type TargetList = 'ENGINE_TARGETS' | 'REEF_TARGETS';

/** A target's description, without its run() function (so it can cross the worker boundary). */
export interface TargetMeta {
  index: number;
  id: string;
  title: string;
  module: TargetModule;
  status: TargetStatus;
  source: string;
  description: string;
  list: TargetList;
  /** constant set, when the target author recorded it (ENGINE_TARGET_INFO) */
  constants?: string;
  /** missing or assumed inputs and other caveats (ENGINE_TARGET_INFO) */
  flags: string[];
}

export interface TargetRun {
  index: number;
  id: string;
  checks: TargetCheck[];
  error: string | null;
  elapsedMs: number;
}

export const MODULE_LABELS: Readonly<Record<TargetModule, string>> = {
  engine: 'Engine',
  processes: 'Process lab',
  box: 'Box model',
  reef: 'Reef model',
};

export const STATUS_LABELS: Readonly<Record<TargetStatus, string>> = {
  R: 'R: reproduced published target',
  P: 'P: published target, constants not stated',
  X: 'X: cross-check or diagnostic (not pass/fail)',
};

/** |actual − expected| in the check's own measure (absolute, or relative to |expected|); Infinity if not finite. */
export function checkError(c: TargetCheck): number {
  if (!Number.isFinite(c.actual) || !Number.isFinite(c.expected)) return Infinity;
  const abs = Math.abs(c.actual - c.expected);
  return c.mode === 'abs' ? abs : abs / Math.max(Math.abs(c.expected), 1e-300);
}

/** Error as a fraction of the tolerance: ≤ 1 inside. 0 when the error is 0; Infinity for a non-zero error at tolerance 0. */
export function errorRatio(c: TargetCheck): number {
  const e = checkError(c);
  if (e === 0) return 0;
  if (!(c.tolerance > 0)) return Infinity;
  return e / c.tolerance;
}

/**
 * pass: every check inside its tolerance; outside: an R or P target with a check outside; diagnostic: an X target
 * with a check outside (reported, not a failure); error: the target threw; notRun: not run yet.
 */
export type Outcome = 'pass' | 'outside' | 'diagnostic' | 'error' | 'notRun';

export const OUTCOME_LABELS: Readonly<Record<Outcome, string>> = {
  pass: 'All checks inside tolerance',
  outside: 'Outside tolerance',
  diagnostic: 'Diagnostic outside tolerance',
  error: 'Error',
  notRun: 'Not run',
};

export interface TargetRow {
  meta: TargetMeta;
  run?: TargetRun;
  outcome: Outcome;
  passed: number;
  total: number;
  /** largest error ÷ tolerance over the target's checks (NaN when not run or no checks) */
  worstRatio: number;
  worstQuantity: string | null;
}

export function summarizeTarget(meta: TargetMeta, run?: TargetRun): TargetRow {
  if (!run) return { meta, outcome: 'notRun', passed: 0, total: 0, worstRatio: Number.NaN, worstQuantity: null };
  if (run.error) return { meta, run, outcome: 'error', passed: 0, total: run.checks.length, worstRatio: Number.NaN, worstQuantity: null };
  let worstRatio = run.checks.length ? 0 : Number.NaN;
  let worstQuantity: string | null = null;
  let passed = 0;
  for (const c of run.checks) {
    if (c.pass) passed++;
    const r = errorRatio(c);
    if (worstQuantity === null || r > worstRatio) {
      worstRatio = r;
      worstQuantity = c.quantity;
    }
  }
  const failed = run.checks.length - passed;
  const outcome: Outcome = failed === 0 ? 'pass' : meta.status === 'X' ? 'diagnostic' : 'outside';
  return { meta, run, outcome, passed, total: run.checks.length, worstRatio, worstQuantity };
}

export function buildRows(metas: readonly TargetMeta[], runs: readonly (TargetRun | undefined)[]): TargetRow[] {
  return metas.map((m) => summarizeTarget(m, runs[m.index]));
}

export type OutcomeFilter = 'all' | 'pass' | 'problem' | 'notRun';

export interface Filters {
  module: 'all' | TargetModule;
  status: 'all' | TargetStatus;
  outcome: OutcomeFilter;
  query: string;
}

export const DEFAULT_FILTERS: Filters = { module: 'all', status: 'all', outcome: 'all', query: '' };

function matchesQuery(row: TargetRow, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [row.meta.id, row.meta.title, row.meta.source, row.meta.description, row.meta.constants ?? '', ...row.meta.flags]
    .join(' ')
    .toLowerCase();
  return words.every((w) => hay.includes(w));
}

export function filterRows(rows: readonly TargetRow[], f: Filters): TargetRow[] {
  return rows.filter((r) => {
    if (f.module !== 'all' && r.meta.module !== f.module) return false;
    if (f.status !== 'all' && r.meta.status !== f.status) return false;
    if (f.outcome === 'pass' && r.outcome !== 'pass') return false;
    if (f.outcome === 'problem' && !(r.outcome === 'outside' || r.outcome === 'diagnostic' || r.outcome === 'error')) return false;
    if (f.outcome === 'notRun' && r.outcome !== 'notRun') return false;
    return matchesQuery(r, f.query);
  });
}

export interface Totals {
  targets: number;
  run: number;
  checks: number;
  passed: number;
  /** checks outside tolerance in R and P targets */
  outside: number;
  /** checks outside tolerance in X (diagnostic) targets */
  diagnostic: number;
  /** targets whose run threw */
  errors: number;
}

export function totals(rows: readonly TargetRow[]): Totals {
  const t: Totals = { targets: rows.length, run: 0, checks: 0, passed: 0, outside: 0, diagnostic: 0, errors: 0 };
  for (const r of rows) {
    if (!r.run) continue;
    t.run++;
    if (r.run.error) {
      t.errors++;
      continue;
    }
    t.checks += r.total;
    t.passed += r.passed;
    const failed = r.total - r.passed;
    if (r.meta.status === 'X') t.diagnostic += failed;
    else t.outside += failed;
  }
  return t;
}

/** Chart floor and ceiling for log10(error ÷ tolerance): an exact match (error 0) is drawn at the floor. */
export const LOG_RATIO_FLOOR = -16;
export const LOG_RATIO_CEIL = 3;

export interface HeadroomDatum {
  id: string;
  label: string;
  /** log10(largest error ÷ tolerance), clamped to [LOG_RATIO_FLOOR, LOG_RATIO_CEIL] */
  value: number;
  outcome: Outcome;
  note: string;
}

/** One bar per run target: how far its worst check is from its tolerance (0 = at the tolerance). */
export function headroomData(rows: readonly TargetRow[]): HeadroomDatum[] {
  const out: HeadroomDatum[] = [];
  for (const r of rows) {
    if (!r.run || r.run.error || !(r.total > 0) || Number.isNaN(r.worstRatio)) continue;
    const raw = r.worstRatio === 0 ? LOG_RATIO_FLOOR : Math.log10(r.worstRatio);
    const value = Math.min(LOG_RATIO_CEIL, Math.max(LOG_RATIO_FLOOR, raw));
    const suffix = r.outcome === 'outside' ? ' (outside)' : r.outcome === 'diagnostic' ? ' (diagnostic)' : '';
    out.push({
      id: r.meta.id,
      label: `${r.meta.id}${suffix}`,
      value,
      outcome: r.outcome,
      note: `Worst check: ${r.worstQuantity ?? '—'}; ${r.passed} of ${r.total} checks inside tolerance${r.worstRatio === 0 ? ' (exact)' : ''}.`,
    });
  }
  return out;
}

/** One CSV row per check (full precision), with the target's identity and source. */
export function resultsCsv(rows: readonly TargetRow[]): Cell[][] {
  const out: Cell[][] = [
    ['list', 'target', 'module', 'status', 'title', 'quantity', 'expected', 'actual', 'error', 'tolerance', 'tolerance_mode', 'unit', 'pass', 'error_over_tolerance', 'note', 'source'],
  ];
  for (const r of rows) {
    if (!r.run) continue;
    if (r.run.error) {
      out.push([r.meta.list, r.meta.id, r.meta.module, r.meta.status, r.meta.title, `ERROR: ${r.run.error}`, null, null, null, null, null, null, false, null, null, r.meta.source]);
      continue;
    }
    for (const c of r.run.checks) {
      const e = checkError(c);
      const ratio = errorRatio(c);
      out.push([
        r.meta.list,
        r.meta.id,
        r.meta.module,
        r.meta.status,
        r.meta.title,
        c.quantity,
        c.expected,
        c.actual,
        Number.isFinite(e) ? e : null,
        c.tolerance,
        c.mode === 'abs' ? 'absolute' : 'relative',
        c.unit ?? '',
        c.pass,
        Number.isFinite(ratio) ? ratio : null,
        c.note ?? '',
        r.meta.source,
      ]);
    }
  }
  return out;
}

/** JSON export of a live run (same per-check content as tests/targets.test.ts writes to validation/report_targets.json). */
export function resultsJson(rows: readonly TargetRow[], context: { generatedAt: string; mode: string | null; elapsedMs: number }) {
  const t = totals(rows);
  return {
    generatedBy: 'Validation tab (live run in the browser)',
    ...context,
    rules:
      'Status R and P must pass every check; status X (cross-check / diagnostic) is not a pass/fail target. Tolerances are inclusive.',
    summary: t,
    targets: rows
      .filter((r) => r.run)
      .map((r) => ({
        id: r.meta.id,
        list: r.meta.list,
        title: r.meta.title,
        module: r.meta.module,
        status: r.meta.status,
        source: r.meta.source,
        description: r.meta.description,
        constants: r.meta.constants ?? null,
        flags: r.meta.flags,
        error: r.run!.error,
        elapsedMs: r.run!.elapsedMs,
        passed: r.passed,
        failed: r.total - r.passed,
        checks: r.run!.checks,
      })),
  };
}
