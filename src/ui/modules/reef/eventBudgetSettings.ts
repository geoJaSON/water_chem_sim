import { isRecord } from '../../lib/storage';
import type { EventBudgetInputs } from './eventBudgets';

/** Editable assumptions for one reef/control pair. Blank fields are unmeasured. */
export interface EventBudgetSettings {
  nitrogen: EventBudgetInputs['nitrogen'];
  nitrateSupply: string;
  ammoniumSupply: string;
  phosphateSupply: string;
  mixSalinity: string;
  mixTA: string;
  mixDIC: string;
  mixOxygen: string;
  controlOxygen: string;
}

export function defaultEventBudgetSettings(): EventBudgetSettings {
  return { nitrogen: 'nitrate', nitrateSupply: '', ammoniumSupply: '', phosphateSupply: '', mixSalinity: '', mixTA: '', mixDIC: '', mixOxygen: '', controlOxygen: '' };
}

export function restoreEventBudgetSettings(raw: unknown): EventBudgetSettings {
  const restored = defaultEventBudgetSettings();
  if (!isRecord(raw)) return restored;
  if (raw.nitrogen === 'ammonium') restored.nitrogen = 'ammonium';
  for (const key of ['nitrateSupply', 'ammoniumSupply', 'phosphateSupply', 'mixSalinity', 'mixTA', 'mixDIC', 'mixOxygen', 'controlOxygen'] as const) {
    if (typeof raw[key] === 'string') restored[key] = raw[key];
  }
  return restored;
}
