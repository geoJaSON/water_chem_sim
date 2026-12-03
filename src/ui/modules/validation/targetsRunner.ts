/**
 * The validation targets the tab runs: ENGINE_TARGETS (engine, process lab, box model) then REEF_TARGETS (reef model),
 * from src/validation. Runs one target at a time so a worker (./targets.worker.ts) or the main-thread fallback can
 * report progress between targets. Pure TS (no DOM).
 */
import { ENGINE_TARGETS, REEF_TARGETS, type ValidationTarget } from '../../../validation';
import { ENGINE_TARGET_INFO } from '../../../validation/engineTargets';
import type { TargetList, TargetMeta, TargetRun } from './logic/results';

const ALL: { target: ValidationTarget; list: TargetList }[] = [
  ...ENGINE_TARGETS.map((target) => ({ target, list: 'ENGINE_TARGETS' as const })),
  ...REEF_TARGETS.map((target) => ({ target, list: 'REEF_TARGETS' as const })),
];

export function targetCount(): number {
  return ALL.length;
}

/** Descriptions of every target (no functions; safe to post between threads). */
export function targetMetas(): TargetMeta[] {
  return ALL.map(({ target: t, list }, index) => {
    const info = list === 'ENGINE_TARGETS' ? ENGINE_TARGET_INFO[t.id] : undefined;
    return {
      index,
      id: t.id,
      title: t.title,
      module: t.module,
      status: t.status,
      source: t.source,
      description: t.description,
      list,
      constants: info?.constants,
      flags: info ? [...info.flags] : [],
    };
  });
}

/** Run target `index`; never throws (an error is returned in the result). */
export function runTargetAt(index: number): TargetRun {
  const entry = ALL[index];
  if (!entry) return { index, id: `#${index}`, checks: [], error: `No target at index ${index}.`, elapsedMs: 0 };
  const t0 = performance.now();
  try {
    const checks = entry.target.run().map((c) => ({ ...c }));
    return { index, id: entry.target.id, checks, error: null, elapsedMs: performance.now() - t0 };
  } catch (e) {
    return { index, id: entry.target.id, checks: [], error: e instanceof Error ? e.message || e.name : String(e), elapsedMs: performance.now() - t0 };
  }
}
