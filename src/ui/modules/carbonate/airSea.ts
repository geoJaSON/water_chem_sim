/**
 * Air–sea comparison for a solved sample, using the atmosphere from Settings. All numbers come from the engine:
 *  - pCO2 of air in equilibrium with water at the sample's T and S: engine.atmosphericPCO2(xCO2, T, S, P_atm)
 *    (pCO2 = xCO2 · (P_atm − pH2O), Weiss & Price 1980);
 *  - DIC the water would have at the same TA if it were in equilibrium with that air: engine.dicAtPCO2.
 * Sign convention (docs/ARCHITECTURE.md): positive = CO2 into the water.
 * Only meaningful for surface water (hydrostatic pressure 0).
 */
import { atmosphericPCO2, dicAtPCO2, type CarbonateState, type EngineOptions, type Nutrients } from '../../../engine';
import { attempt, type Attempt } from '../../lib/errors';
import type { AtmosphereSettings } from '../../settings/SettingsContext';

export interface AirSea {
  /** air pCO2 at the water's temperature and salinity, µatm */
  pCO2Air: number;
  /** pCO2(water) − pCO2(air), µatm (positive: water is a source to the air) */
  deltaPCO2: number;
  /** DIC at equilibrium with the air at constant TA, µmol/kg */
  dicEquilibrium: number;
  /** DIC change needed to equilibrate at constant TA, µmol/kg (positive: uptake by the water) */
  equilibrationUptake: number;
}

export type AirSeaResult = { kind: 'surface'; result: Attempt<AirSea> } | { kind: 'not-surface' };

export function computeAirSea(
  state: CarbonateState,
  nutrients: Nutrients,
  options: EngineOptions,
  atmosphere: AtmosphereSettings,
): AirSeaResult {
  if (state.conditions.pressure !== 0) return { kind: 'not-surface' };
  return {
    kind: 'surface',
    result: attempt(() => {
      const { temperature, salinity } = state.conditions;
      const pCO2Air = atmosphericPCO2(atmosphere.xCO2, temperature, salinity, atmosphere.pressureAtm);
      const dicEquilibrium = dicAtPCO2(state.alkalinity, pCO2Air, state.conditions, nutrients, options);
      return {
        pCO2Air,
        deltaPCO2: state.pCO2 - pCO2Air,
        dicEquilibrium,
        equilibrationUptake: dicEquilibrium - state.dic,
      };
    }),
  };
}
