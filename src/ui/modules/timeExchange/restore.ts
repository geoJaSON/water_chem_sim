/**
 * Restoring the Time & exchange tab from browser storage ('wcs.timeExchange.v1'). Pure TS (tested in Node): returns
 * the scenario, the preset baseline it was loaded from (for the "edited" flags) and every change the sanitiser made,
 * so the tab can say what it did not restore instead of reverting inputs silently.
 */
import type { EngineOptions } from '../../../engine';
import { isRecord } from '../../lib/storage';
import { BLANK_SCENARIO, sanitizeScenario, type ScenarioForm } from './model';
import { findScenarioPreset, loadPreset, SCENARIO_PRESETS, type PresetBuild } from './presets';

export interface RestoredState {
  form: ScenarioForm;
  baseline: PresetBuild | null;
  /** what was dropped or reset while restoring (empty when nothing was stored) */
  warnings: string[];
}

/** The stored tab state, or the first preset when nothing (readable) is stored. */
export function restoreState(raw: unknown, options: EngineOptions): RestoredState {
  const first = (): RestoredState => {
    const b = loadPreset(SCENARIO_PRESETS[0], { options });
    return { form: b.form, baseline: b, warnings: [] };
  };
  if (raw == null) return first();
  if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.scenario)) {
    const out = first();
    out.warnings.push('The stored scenario could not be read (unknown or damaged format); the first preset was loaded instead.');
    return out;
  }
  const warnings: string[] = [];
  const form = sanitizeScenario(raw.scenario, BLANK_SCENARIO, warnings);
  const preset = findScenarioPreset(form.presetId);
  let baseline: PresetBuild | null = null;
  if (form.presetId !== null && !preset) {
    warnings.push(`The scenario was loaded from a preset ("${form.presetId}") that no longer exists; its sources are not shown.`);
  }
  if (preset) {
    baseline = loadPreset(preset, { options });
    if (isRecord(raw.baseline)) {
      const bw: string[] = [];
      baseline = { ...baseline, form: sanitizeScenario(raw.baseline, baseline.form, bw) };
      for (const w of bw) warnings.push(`Preset as loaded (used to flag edited inputs): ${w}`);
    }
  }
  return { form, baseline, warnings };
}
