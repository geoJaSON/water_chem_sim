/**
 * Air–sea comparison for a solved sample, using the atmosphere from Settings (dry-air xCO2 and barometric pressure P).
 * The air is computed by processes.airCO2At, the same function the Process lab, Time & exchange and the reef model
 * use, so all tabs agree at any P:
 *  - pCO2 of the moist air at the water's T and S: xCO2 · (P − pH2O) (engine.atmosphericPCO2, Weiss & Price 1980);
 *  - fCO2 of that air, with the Weiss (1974) fugacity factor at total pressure P;
 *  - pCO2 of water in equilibrium with the air: fCO2(air) / fugacity factor at 1 atm. The engine reports a water's
 *    pCO2 on that 1 atm basis (PyCO2SYS default), so this equals the air's pCO2 only at P = 1 atm;
 *  - DIC the water would have at the same TA in equilibrium with the air: engine.dicAtPCO2 at that equilibrium pCO2
 *    (PyCO2SYS pressure_atmosphere, opt_pressured_kCO2 = 0).
 * Sign convention (docs/ARCHITECTURE.md): positive = CO2 into the water.
 * Only meaningful for surface water (hydrostatic pressure 0).
 */
import { dicAtPCO2, type CarbonateState, type EngineOptions, type Nutrients } from '../../../engine';
import { airCO2At } from '../../../processes';
import type { ReferenceIsoline } from '../../charts';
import { attempt, type Attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import type { AtmosphereSettings } from '../../settings/SettingsContext';

/** Note under the air–sea rows of the results: what each air quantity is, and why two pCO₂ rows differ at P ≠ 1 atm. */
export const AIR_SEA_NOTE =
  'At barometric pressure P the air has pCO₂ = xCO₂ × (P − pH₂O) and fCO₂ = pCO₂ × the fugacity factor at P (Weiss 1974). ' +
  'The water’s pCO₂ uses the fugacity factor at 1 atm (the PyCO2SYS default), so water in equilibrium with the air has ' +
  'the air’s fCO₂ but a pCO₂ that equals the air’s only at P = 1 atm. The pCO₂ difference, the equilibrium DIC and the ' +
  'equilibration potential use that equilibrium pCO₂, as the Process lab and Time & exchange tabs do.';

export interface AirSea {
  /** pCO2 of the moist air at the barometric pressure, at the water's temperature and salinity, µatm: xCO2·(P − pH2O) */
  pCO2Air: number;
  /** fCO2 of that air (Weiss 1974 fugacity factor at the barometric pressure), µatm */
  fCO2Air: number;
  /**
   * pCO2 of water in equilibrium with the air, µatm: fCO2Air / fugacity factor at 1 atm, the basis of the water's own
   * pCO2. Equals pCO2Air at 1 atm (up to rounding in the last bit).
   */
  pCO2Equilibrium: number;
  /** pCO2(water) − pCO2Equilibrium, µatm (positive: water is a source to the air) */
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
      const air = airCO2At(atmosphere, state.conditions, options);
      const dicEquilibrium = dicAtPCO2(state.alkalinity, air.pCO2Equilibrium, state.conditions, nutrients, options);
      return {
        pCO2Air: air.pCO2Air,
        fCO2Air: air.fCO2Air,
        pCO2Equilibrium: air.pCO2Equilibrium,
        deltaPCO2: state.pCO2 - air.pCO2Equilibrium,
        dicEquilibrium,
        equilibrationUptake: dicEquilibrium - state.dic,
      };
    }),
  };
}

/**
 * Reference isoline of the sample diagram for the air: the pCO2 of water in equilibrium with the air
 * (AirSea.pCO2Equilibrium), on which the equilibrium DIC of the results lies. It equals the air's own pCO2 only at 1 atm.
 */
export function airReferenceIsolines(air: AirSeaResult | null): ReferenceIsoline[] {
  if (!air || air.kind !== 'surface' || !air.result.ok) return [];
  const level = air.result.value.pCO2Equilibrium;
  return [{ family: 'pCO2', level, label: `air equilibrium ${formatNumber(level, { decimals: 0 })} µatm` }];
}
