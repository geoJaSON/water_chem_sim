/**
 * Notice after importing a scenario file: what the sanitiser could not use or the file does not record, and what the
 * file recorded that differs from this session, each with a button to use the saved values:
 *   - the Settings atmosphere, only when the imported scenario followed Settings and the tab still does (a tab with its
 *     own xCO₂ or pCO₂ does not depend on Settings, so presets never get this notice): the button switches the tab to
 *     its own xCO₂ with the saved values, which reproduces the saved configuration and leaves Settings and the other
 *     tabs alone;
 *   - the constants (a named set by its label, a custom set option by option): the button changes Constants for every
 *     tab, and says so.
 * Both are compared with the current session while the notice is shown, so they disappear once the values match.
 */
import type { EngineOptions } from '../../../engine';
import { Callout } from '../../components';
import type { AtmosphereSettings } from '../../settings';
import {
  describeConstantSet,
  differingOptions,
  sameOptions,
  savedAtmosphereMismatch,
  usesOwnAtmosphere,
  type ImportedScenario,
  type ScenarioForm,
} from './model';

const atmText = (a: AtmosphereSettings) => `xCO₂ ${a.xCO2} ppm (dry air), ${a.pressureAtm} atm`;

function joinList(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function ImportNotice({
  imported,
  form,
  options,
  settingsAtmosphere,
  appliedAtmosphere,
  onUseSavedAtmosphere,
  onApplyConstants,
}: {
  imported: ImportedScenario;
  /** the tab's current scenario */
  form: ScenarioForm;
  /** constants in use (Settings) */
  options: EngineOptions;
  /** atmosphere in Settings */
  settingsAtmosphere: AtmosphereSettings;
  /** the saved atmosphere, once "Use the saved atmosphere for this tab" was pressed */
  appliedAtmosphere: AtmosphereSettings | null;
  onUseSavedAtmosphere: (saved: AtmosphereSettings) => void;
  onApplyConstants: (saved: EngineOptions) => void;
}) {
  const atm =
    form.atmosphere.mode === 'settings' ? savedAtmosphereMismatch(imported.scenario.atmosphere.mode, imported.savedAtmosphere, settingsAtmosphere) : null;
  const applied = appliedAtmosphere && usesOwnAtmosphere(form.atmosphere, appliedAtmosphere) ? appliedAtmosphere : null;
  const constants = imported.savedOptions && !sameOptions(imported.savedOptions, options) ? imported.savedOptions : null;
  return (
    <Callout tone={imported.warnings.length || atm || constants ? 'warn' : 'info'} title="Scenario imported">
      {imported.warnings.length ? (
        <ul>
          {imported.warnings.map((w, i) => (
            <li key={`${i}:${w}`}>{w}</li>
          ))}
        </ul>
      ) : (
        <p>All inputs were read.</p>
      )}
      {atm ? (
        <p>
          {`This scenario followed the Settings atmosphere: ${atmText(atm)} when it was saved, ${atmText(settingsAtmosphere)} in Settings now. ` +
            'The air, any water started at air equilibrium and every air–sea exchange are computed with the atmosphere in Settings, so ' +
            'results that depend on the air differ from those saved. '}
          <button type="button" className="btn btn--small" onClick={() => onUseSavedAtmosphere(atm)}>
            Use the saved atmosphere for this tab
          </button>
          {' (switches Air CO₂ to “Override: xCO₂ (dry air)” with the saved values; Settings and the other tabs are not changed).'}
        </p>
      ) : null}
      {applied ? <p>{`This tab now uses the saved atmosphere as its own: ${atmText(applied)}. Settings were not changed.`}</p> : null}
      {constants ? (
        <p>
          {`The scenario was saved with ${describeConstantSet(constants)}; the constants in use differ in ${joinList(differingOptions(constants, options))}. `}
          <button type="button" className="btn btn--small" onClick={() => onApplyConstants(constants)}>
            Apply the saved constants
          </button>
          {' (this changes Constants for every tab).'}
        </p>
      ) : null}
    </Callout>
  );
}
