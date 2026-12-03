/**
 * Wide CSV of every output series of a run (ASCII headers with units, full precision): environment, run, twin and
 * the attributable ledger, then the constants of the run on every row (k1k2, kso4, kf, total_boron, pH_scale, as in
 * the carbonate batch CSV). pH columns name their scale (run_pH_total, …). Sign convention: fluxes and ledger values
 * + = CO₂ into the water (from the air).
 */
import type { Cell } from '../../lib/csv';
import type { BoxResult, BoxRunSeries } from '../../../models/box';
import type { RunAnalysis } from './analysis';

/** Per-run columns; `pH` is renamed pH_<scale> in the header. */
const RUN_COLUMNS: [string, (s: BoxRunSeries, i: number) => number][] = [
  ['DIC_umol_kg', (s, i) => s.states[i].dic],
  ['TA_umol_kg', (s, i) => s.states[i].alkalinity],
  ['pH', (s, i) => s.pH[i]],
  ['pCO2_uatm', (s, i) => s.pCO2[i]],
  ['fCO2_uatm', (s, i) => s.fCO2[i]],
  ['CO2star_umol_kg', (s, i) => s.co2[i]],
  ['Omega_calcite', (s, i) => s.omegaCalcite[i]],
  ['Omega_aragonite', (s, i) => s.omegaAragonite[i]],
  ['O2_umol_kg', (s, i) => s.states[i].oxygen],
  ['NO3_umol_kg', (s, i) => s.states[i].nitrate],
  ['NH4_umol_kg', (s, i) => s.states[i].ammonium],
  ['PO4_umol_kg', (s, i) => s.states[i].phosphate],
  ['Si_umol_kg', (s, i) => s.states[i].silicate],
  ['H2S_umol_kg', (s, i) => s.states[i].sulfide],
  ['Ca_excess_umol_kg', (s, i) => s.states[i].calciumExcess],
  ['SO4_excess_umol_kg', (s, i) => s.states[i].sulfateExcess],
  ['airsea_CO2_flux_mmol_m2_d_into_water', (s, i) => s.co2Flux[i]],
  ['airsea_CO2_cumulative_mol_m2_into_water', (s, i) => s.cumulativeCO2Flux[i]],
  ['airsea_O2_flux_mmol_m2_d_into_water', (s, i) => s.o2Flux[i]],
  ['potential_uptake_DICeq_minus_DIC_umol_kg', (s, i) => s.potentialUptake[i]],
  ['export_potential_rate_mmol_m2_d', (s, i) => s.exportPotentialRate[i]],
  ['export_potential_cumulative_mol_m2', (s, i) => s.cumulativeExportPotential[i]],
  ['tau_eq_d', (s, i) => s.equilibrationTime[i]],
  ['Revelle_factor', (s, i) => s.revelleFactor[i]],
  ['psi', (s, i) => s.psi[i]],
];

export function allSeriesRows(r: BoxResult, a: RunAnalysis): Cell[][] {
  const o = r.config.options;
  const runHeader = RUN_COLUMNS.map(([h]) => (h === 'pH' ? `pH_${o.pHScale}` : h));
  const header: Cell[] = [
    't_d',
    'T_C',
    'S',
    'U10_m_s',
    'kCO2_cm_h',
    'xCO2_ppm',
    'P_atm',
    'fCO2_air_uatm',
    'pCO2_air_equilibrium_uatm',
    ...runHeader.map((h) => `run_${h}`),
    ...runHeader.map((h) => `twin_${h}`),
    'attr_airsea_CO2_flux_mmol_m2_d_into_water',
    'attr_realized_local_mol_m2',
    'attr_exported_unequilibrated_mol_m2',
    'attr_realized_downstream_mol_m2',
    'attr_exported_not_yet_realized_mol_m2',
    'attr_still_in_box_mol_m2',
    'attr_committed_mol_m2',
    'receiving_tau_eq_d',
    'receiving_realized_fraction',
    'k1k2',
    'kso4',
    'kf',
    'total_boron',
    'pH_scale',
  ];
  const rows: Cell[][] = [header];
  const e = r.environment;
  for (let i = 0; i < r.times.length; i++) {
    rows.push([
      r.times[i],
      e.temperature[i],
      e.salinity[i],
      e.windSpeed[i],
      e.kCO2[i],
      e.xCO2[i],
      e.pressureAtm[i],
      e.fCO2Air[i],
      a.airPCO2[i],
      ...RUN_COLUMNS.map(([, f]) => f(r.run, i)),
      ...RUN_COLUMNS.map(([, f]) => f(r.counterfactual, i)),
      r.attributable.co2Flux[i],
      a.ledger.local[i],
      a.ledger.exported[i],
      a.ledger.downstream ? a.ledger.downstream[i] : null,
      a.ledger.deferred ? a.ledger.deferred[i] : null,
      a.ledger.inBox[i],
      a.ledger.committed[i],
      r.receiving ? r.receiving.tau[i] : null,
      r.receiving ? r.receiving.fraction[i] : null,
      o.k1k2,
      o.kso4,
      o.kf,
      o.totalBoron,
      o.pHScale,
    ]);
  }
  return rows;
}
