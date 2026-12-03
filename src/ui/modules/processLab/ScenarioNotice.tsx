/**
 * Notice after loading a scenario file or restoring the last session: what the sanitiser had to change, and what the
 * file recorded that differs from this session, each with a button to use the saved values:
 *   - the Settings atmosphere, when the scenario's lab followed Settings (its own xCO₂ or pCO₂ needs no notice): the
 *     button sets the lab's own xCO₂ mode to the saved values, which reproduces the saved results and leaves Settings
 *     and the other tabs alone;
 *   - the constants (a named set by its label, a custom set option by option): the button changes Constants for every
 *     tab, and says so.
 * Both are compared with the current session while the notice is shown, so they disappear once the values match.
 */
import type { EngineOptions } from '../../../engine';
import { Callout } from '../../components';
import {
  describeConstantSet,
  differingConstants,
  savedAtmosphereMismatch,
  sameConstants,
  type LoadNotice,
  type SavedAtmosphere,
} from './logic/scenario';
import type { AtmosphereMode } from './logic/water';

interface Props {
  notice: LoadNotice;
  /** constants in use (Settings) */
  options: EngineOptions;
  /** atmosphere in Settings */
  settingsAtmosphere: SavedAtmosphere;
  /** the lab's current atmosphere mode */
  labAtmosphereMode: AtmosphereMode;
  onApplyConstants: () => void;
  onUseSavedAtmosphere: () => void;
  onDismiss: () => void;
}

const atmText = (a: SavedAtmosphere) => `xCO₂ ${a.xCO2} ppm (dry air), ${a.pressureAtm} atm`;

function joinList(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function ScenarioLoadNotice({
  notice,
  options,
  settingsAtmosphere,
  labAtmosphereMode,
  onApplyConstants,
  onUseSavedAtmosphere,
  onDismiss,
}: Props) {
  const atm = savedAtmosphereMismatch(labAtmosphereMode, notice.savedAtmosphere, settingsAtmosphere);
  const constants = notice.savedConstants && !sameConstants(notice.savedConstants, options) ? notice.savedConstants : undefined;
  return (
    <Callout tone={notice.warnings.length || atm || constants ? 'warn' : 'info'} title={notice.title}>
      {notice.warnings.length ? (
        <ul>
          {notice.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
      {atm ? (
        <p>
          {`This scenario followed the Settings atmosphere: ${atmText(atm)} when it was saved; ${atmText(settingsAtmosphere)} in Settings now. ` +
            'Air-equilibrium DIC, equilibration steps and the CO₂ exchanged with the air are computed with the atmosphere in Settings, so they ' +
            'differ from those saved. '}
          <button type="button" className="btn btn--small" onClick={onUseSavedAtmosphere}>
            Use the saved atmosphere for this tab
          </button>
          {' (sets this lab’s own xCO₂ and pressure to the saved values; Settings and the other tabs are not changed).'}
        </p>
      ) : null}
      {constants ? (
        <p>
          {`The scenario was saved with ${describeConstantSet(constants)}; the constants in use differ in ${joinList(differingConstants(constants, options))}. `}
          <button type="button" className="btn btn--small" onClick={onApplyConstants}>
            Apply the saved constants
          </button>
          {' (this changes Constants for every tab).'}
        </p>
      ) : null}
      <p>
        <button type="button" className="btn btn--small btn--quiet" onClick={onDismiss}>
          Dismiss
        </button>
      </p>
    </Callout>
  );
}
