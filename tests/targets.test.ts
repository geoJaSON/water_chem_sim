/**
 * Published-value validation targets (docs/SCIENCE_SYNTHESIS.md section E): runs ENGINE_TARGETS
 * (src/validation/engineTargets.ts: engine, process lab, box model) and REEF_TARGETS (src/validation/reefTargets.ts:
 * reef model and accounting), and writes validation/report_targets.json with every check of every target.
 *
 * Pass rules (synthesis E): targets with status R (reproduced) or P (published, constants unstated) must pass every
 * check. Status X targets are cross-checks or diagnostics, "not pass/fail targets": they must run and give finite
 * values, and their failing checks are reported (in the JSON report and on the console) but do not fail the suite.
 * The same targets run live in the app (Validation tab).
 * The report also holds the pass/fail state of every test of this file; it is written only when every test of the file
 * ran (not for a run filtered by test name), like the other validation reports (tests/helpers/validationReport.ts).
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENGINE_TARGETS, REEF_TARGETS, type TargetCheck, type ValidationTarget } from '../src/validation';
import { ENGINE_TARGET_INFO } from '../src/validation/engineTargets';
import { writeReportAfterCompleteRun, type TestsBlock } from './helpers/validationReport';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPORT = resolve(ROOT, 'validation/report_targets.json');

interface Outcome {
  target: ValidationTarget;
  group: 'ENGINE_TARGETS' | 'REEF_TARGETS';
  checks: TargetCheck[];
  error: string | null;
  elapsedMs: number;
}

const ALL: { target: ValidationTarget; group: Outcome['group'] }[] = [
  ...ENGINE_TARGETS.map((target) => ({ target, group: 'ENGINE_TARGETS' as const })),
  ...REEF_TARGETS.map((target) => ({ target, group: 'REEF_TARGETS' as const })),
];
const outcomes = new Map<ValidationTarget, Outcome>();

function runOne(target: ValidationTarget, group: Outcome['group']): Outcome {
  const t0 = performance.now();
  try {
    const checks = target.run();
    return { target, group, checks, error: null, elapsedMs: performance.now() - t0 };
  } catch (e) {
    return { target, group, checks: [], error: e instanceof Error ? e.message : String(e), elapsedMs: performance.now() - t0 };
  }
}

const describeCheck = (c: TargetCheck): string =>
  `${c.quantity}: expected ${c.expected}, got ${c.actual} (${c.mode} tolerance ${c.tolerance}${c.unit ? ` ${c.unit}` : ''})`;

beforeAll(() => {
  for (const { target, group } of ALL) outcomes.set(target, runOne(target, group));
});

describe('validation target definitions', () => {
  it('has engine targets for the synthesis E list and the H27 check', () => {
    const ids = new Set(ENGINE_TARGETS.map((t) => t.id));
    for (const id of ['E1', 'E2', 'E3', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10', 'E11', 'E12', 'E13', 'E14', 'E15', 'E17', 'E22', 'E23', 'E24', 'E25', 'E26', 'H27']) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('target ids are unique across both lists', () => {
    const ids = ALL.map(({ target }) => target.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('every target names its source, status, module and method', () => {
    const bad = ALL.filter(
      ({ target: t }) =>
        !t.id ||
        !t.title ||
        !t.source ||
        !t.description ||
        !['R', 'P', 'X'].includes(t.status) ||
        !['engine', 'processes', 'box', 'reef'].includes(t.module) ||
        typeof t.run !== 'function',
    );
    expect(bad.map(({ target }) => target.id || '(no id)')).toEqual([]);
  });

  it('E13 checks s against a finite difference instead of comparing the definition ψ = 2/s − 1 with itself', () => {
    const e13 = ENGINE_TARGETS.find((t) => t.id === 'E13')!;
    const checks = outcomes.get(e13)!.checks;
    expect(checks.some((c) => c.quantity.includes('2/s − 1 = ψ'))).toBe(false);
    const fd = checks.filter((c) => c.quantity.startsWith('finite difference: s = 2/(DIC(TA + 1) − DIC(TA − 1))'));
    expect(fd.map((c) => c.quantity.split(', ').slice(1).join(', '))).toEqual(['Pernet initial', 'L4', 'SC mean at 420 µatm', 'Zeebe Fig. 1 origin']);
    for (const c of fd) {
      expect(c.mode).toBe('rel');
      expect(c.tolerance).toBe(1e-4);
      // two independent computations (closed form vs re-solved DIC), not one expression on both sides
      expect(c.actual).not.toBe(c.expected);
      expect(c.pass).toBe(true);
    }
  });

  it("Zeebe's V4–V7 salinity is reported as printed (S = 35, p.145 and p.153), not as an assumption", () => {
    for (const id of ['E11', 'E11b', 'E11c']) {
      expect(ENGINE_TARGET_INFO[id].flags.join(' '), id).not.toMatch(/salinity/i);
      expect(ENGINE_TARGETS.find((t) => t.id === id)!.description, id).toMatch(/S = 35 for V4–V7, p\.145 and p\.153/);
    }
  });
});

describe.each([
  ['ENGINE_TARGETS', ENGINE_TARGETS],
  ['REEF_TARGETS', REEF_TARGETS],
] as const)('%s', (_group, targets) => {
  it.each(targets.map((t) => [`${t.id} [${t.status}, ${t.module}] ${t.title}`, t] as const))('%s', (_label, target) => {
    const o = outcomes.get(target);
    expect(o, 'target was not run').toBeDefined();
    expect(o!.error).toBeNull();
    expect(o!.checks.length).toBeGreaterThan(0);
    for (const c of o!.checks) {
      expect(typeof c.quantity === 'string' && c.quantity.length > 0, 'check without a quantity').toBe(true);
      expect(Number.isFinite(c.expected), `${c.quantity}: expected value is not finite`).toBe(true);
      expect(Number.isFinite(c.tolerance) && c.tolerance >= 0, `${c.quantity}: invalid tolerance`).toBe(true);
    }
    const failing = o!.checks.filter((c) => !c.pass);
    if (target.status === 'X') {
      for (const c of o!.checks) expect(Number.isFinite(c.actual), `${c.quantity}: not finite`).toBe(true);
      if (failing.length > 0) {
        console.info(`[diagnostic] ${target.id}: ${failing.length} of ${o!.checks.length} checks outside tolerance:\n  ${failing.map(describeCheck).join('\n  ')}`);
      }
    } else {
      expect(failing.map(describeCheck)).toEqual([]);
    }
  });
});

/** The report (see the header), with the pass/fail state of every test of this file. */
function buildReport(tests: TestsBlock): Record<string, unknown> {
  const list = ALL.map(({ target }) => outcomes.get(target)).filter((o): o is Outcome => !!o);
  const tally = <K extends string>(key: (o: Outcome) => K) => {
    const out: Record<string, { targets: number; checks: number; passed: number; failed: number; errors: number }> = {};
    for (const o of list) {
      const k = key(o);
      const t = (out[k] ??= { targets: 0, checks: 0, passed: 0, failed: 0, errors: 0 });
      t.targets++;
      t.checks += o.checks.length;
      t.passed += o.checks.filter((c) => c.pass).length;
      t.failed += o.checks.filter((c) => !c.pass).length;
      if (o.error) t.errors++;
    }
    return out;
  };
  const checks = list.reduce((a, o) => a + o.checks.length, 0);
  const passed = list.reduce((a, o) => a + o.checks.filter((c) => c.pass).length, 0);
  const passFailFailures = list.filter((o) => o.target.status !== 'X').reduce((a, o) => a + o.checks.filter((c) => !c.pass).length, 0);
  return {
    generatedBy: 'tests/targets.test.ts',
    generatedAt: new Date().toISOString(),
    rules:
      'Status R (reproduced) and P (published, constants unstated) must pass every check; status X (cross-check / diagnostic) is ' +
      'not a pass/fail target: its failing checks are reported, not failures of the suite. Tolerances are inclusive.',
    summary: {
      targets: list.length,
      checks,
      passed,
      failed: checks - passed,
      failedInPassFailTargets: passFailFailures,
      targetsWithErrors: list.filter((o) => o.error).map((o) => o.target.id),
      byStatus: tally((o) => o.target.status),
      byModule: tally((o) => o.target.module),
      byList: tally((o) => o.group),
    },
    tests,
    targets: list.map((o) => ({
      id: o.target.id,
      list: o.group,
      title: o.target.title,
      module: o.target.module,
      status: o.target.status,
      source: o.target.source,
      description: o.target.description,
      error: o.error,
      elapsedMs: Math.round(o.elapsedMs * 10) / 10,
      passed: o.checks.filter((c) => c.pass).length,
      failed: o.checks.filter((c) => !c.pass).length,
      checks: o.checks,
    })),
  };
}

// Vitest reads the first argument of a hook as fixtures and requires a destructuring pattern; the file is the second.
afterAll(({}, file) => {
  writeReportAfterCompleteRun({ path: REPORT, tasks: file.tasks, build: buildReport, stringify: (r) => JSON.stringify(r, null, 1) });
});
