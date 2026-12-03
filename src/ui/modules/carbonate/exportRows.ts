/**
 * Long-format export of one solved sample (CSV download and copy-as-TSV): the inputs and settings used, every
 * output at input and (optional) output conditions at full precision, constants as K and pK, totals and warnings.
 */
import type { CarbonateState, EngineOptions, SystemInput, SystemResult } from '../../../engine';
import type { ConstantPreset } from '../../../engine/presets';
import type { Cell } from '../../lib/csv';
import { pK } from '../../lib/format';
import type { AtmosphereSettings } from '../../settings/SettingsContext';
import type { AirSea, AirSeaResult } from './airSea';
import {
  ALKALINITY_ROWS,
  alkalinitySum,
  BUFFER_ROWS,
  CARBONATE_ROWS,
  CONSTANT_ROWS,
  FACTOR_ROWS,
  SATURATION_ROWS,
  TOTALS_ROWS,
  type QuantityRow,
} from './quantities';

export function sampleExportRows(args: {
  input: SystemInput;
  result: SystemResult;
  options: EngineOptions;
  preset: ConstantPreset | undefined;
  atmosphere: AtmosphereSettings;
  airIn: AirSeaResult | null;
  airOut: AirSeaResult | null;
}): Cell[][] {
  const { input, result, options, preset, atmosphere, airIn, airOut } = args;
  const out = result.output;
  const rows: Cell[][] = [['section', 'quantity', 'unit', 'input_conditions', 'output_conditions']];

  // Settings and inputs, so the file documents how it was produced.
  rows.push(['settings', 'constant_set', '', preset ? preset.label : 'custom', '']);
  rows.push(['settings', 'k1k2', '', options.k1k2, '']);
  rows.push(['settings', 'kso4', '', options.kso4, '']);
  rows.push(['settings', 'kf', '', options.kf, '']);
  rows.push(['settings', 'total_boron', '', options.totalBoron, '']);
  rows.push(['settings', 'pH_scale', '', options.pHScale, '']);
  rows.push(['settings', 'atmosphere_xCO2', 'ppm', atmosphere.xCO2, '']);
  rows.push(['settings', 'atmosphere_pressure', 'atm', atmosphere.pressureAtm, '']);
  rows.push(['input', `par1_${input.par1.type}`, '', input.par1.value, '']);
  rows.push(['input', `par2_${input.par2.type}`, '', input.par2.value, '']);
  rows.push(['conditions', 'temperature', 'degC', result.input.conditions.temperature, out ? out.conditions.temperature : null]);
  rows.push(['conditions', 'salinity', '', result.input.conditions.salinity, out ? out.conditions.salinity : null]);
  rows.push(['conditions', 'pressure', 'dbar', result.input.conditions.pressure, out ? out.conditions.pressure : null]);

  const add = (section: string, list: QuantityRow[], s: CarbonateState, o?: CarbonateState) => {
    for (const r of list) rows.push([section, r.csv, asciiUnit(r.unit), r.get(s), o ? r.get(o) : null]);
  };
  add('carbonate_system', CARBONATE_ROWS, result.input, out);
  add('saturation', SATURATION_ROWS, result.input, out);
  add('buffers', BUFFER_ROWS, result.input, out);

  const airRow = (name: string, unit: string, pick: (a: AirSea) => number) => {
    const v = (a: AirSeaResult | null) => (a && a.kind === 'surface' && a.result.ok ? pick(a.result.value) : null);
    rows.push(['air_sea', name, unit, v(airIn), v(airOut)]);
  };
  // pCO2_air: moist air at the barometric pressure; pCO2_air_equilibrium: pCO2 of water in equilibrium with the air
  // (fCO2_air / fugacity factor at 1 atm), the reference of the delta, the equilibrium DIC and the uptake (airSea.ts).
  airRow('pCO2_air', 'uatm', (a) => a.pCO2Air);
  airRow('fCO2_air', 'uatm', (a) => a.fCO2Air);
  airRow('pCO2_air_equilibrium', 'uatm', (a) => a.pCO2Equilibrium);
  airRow('delta_pCO2_water_minus_air_equilibrium', 'uatm', (a) => a.deltaPCO2);
  airRow('DIC_at_air_equilibrium', 'umol/kg', (a) => a.dicEquilibrium);
  airRow('equilibration_uptake_positive_into_water', 'umol/kg', (a) => a.equilibrationUptake);

  add('alkalinity_parts', ALKALINITY_ROWS, result.input, out);
  rows.push(['alkalinity_parts', 'sum_of_contributions', 'umol/kg', alkalinitySum(result.input), out ? alkalinitySum(out) : null]);

  for (const c of CONSTANT_ROWS) {
    const k = result.input.constants[c.key];
    const ko = out ? out.constants[c.key] : null;
    rows.push(['constants', c.csv, asciiUnit(c.unit), k, ko]);
    rows.push(['constants', `p${c.csv}`, '', pK(k), ko != null ? pK(ko) : null]);
  }
  for (const f of FACTOR_ROWS) {
    rows.push(['constants', f.csv, '', result.input.constants[f.key], out ? out.constants[f.key] : null]);
  }
  add('totals', TOTALS_ROWS, result.input, out);

  for (const w of result.input.warnings) rows.push(['warning', w, '', 'input', '']);
  if (out) for (const w of out.warnings) rows.push(['warning', w, '', '', 'output']);
  return rows;
}

/** ASCII rendering of units for CSV headers and cells (R and Excel friendly). */
export function asciiUnit(u: string): string {
  return u
    .replace(/µ/g, 'u')
    .replace(/⁻¹/g, '-1')
    .replace(/²/g, '2')
    .replace(/°/g, 'deg');
}
