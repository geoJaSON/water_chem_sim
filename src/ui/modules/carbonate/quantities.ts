/**
 * Definitions of every reported quantity: display label, unit, ASCII CSV name, accessor on the engine's
 * CarbonateState and display precision. Values always come from the engine; display rounding is cosmetic and every
 * export uses full precision.
 */
import type { CarbonateState, Constants } from '../../../engine';
import type { GlossaryKey } from '../../glossary';
import type { NumberStyle } from '../../lib/format';

export interface QuantityRow {
  key: string;
  label: string;
  unit: string;
  csv: string;
  get: (s: CarbonateState) => number;
  style: NumberStyle;
  explain?: GlossaryKey;
  /** contribution sign for alkalinity parts (−1 = subtracted) */
  sign?: 1 | -1;
}

export interface QuantityGroup {
  id: string;
  title: string;
  rows: QuantityRow[];
  defaultOpen: boolean;
  note?: string;
}

const UMOL = 'µmol/kg';

export const CARBONATE_ROWS: QuantityRow[] = [
  { key: 'pHTotal', label: 'pH, total scale', unit: '', csv: 'pH_total', get: (s) => s.pHTotal, style: { decimals: 4 }, explain: 'pHScales' },
  { key: 'pHSeawater', label: 'pH, seawater scale', unit: '', csv: 'pH_seawater', get: (s) => s.pHSeawater, style: { decimals: 4 } },
  { key: 'pHFree', label: 'pH, free scale', unit: '', csv: 'pH_free', get: (s) => s.pHFree, style: { decimals: 4 } },
  { key: 'pHNBS', label: 'pH, NBS scale', unit: '', csv: 'pH_NBS', get: (s) => s.pHNBS, style: { decimals: 4 } },
  { key: 'pCO2', label: 'pCO₂', unit: 'µatm', csv: 'pCO2_uatm', get: (s) => s.pCO2, style: { decimals: 2 } },
  { key: 'fCO2', label: 'fCO₂', unit: 'µatm', csv: 'fCO2_uatm', get: (s) => s.fCO2, style: { decimals: 2 }, explain: 'fCO2' },
  { key: 'xCO2', label: 'xCO₂ (dry air, 1 atm)', unit: 'ppm', csv: 'xCO2_ppm', get: (s) => s.xCO2, style: { decimals: 2 }, explain: 'xCO2' },
  { key: 'CO2', label: 'CO₂* (CO₂(aq) + H₂CO₃)', unit: UMOL, csv: 'CO2star_umol_kg', get: (s) => s.CO2, style: { decimals: 3 } },
  { key: 'HCO3', label: 'HCO₃⁻', unit: UMOL, csv: 'HCO3_umol_kg', get: (s) => s.HCO3, style: { decimals: 2 } },
  { key: 'CO3', label: 'CO₃²⁻', unit: UMOL, csv: 'CO3_umol_kg', get: (s) => s.CO3, style: { decimals: 2 } },
  { key: 'dic', label: 'DIC', unit: UMOL, csv: 'DIC_umol_kg', get: (s) => s.dic, style: { decimals: 2 } },
  { key: 'alkalinity', label: 'Total alkalinity', unit: UMOL, csv: 'TA_umol_kg', get: (s) => s.alkalinity, style: { decimals: 2 } },
];

export const SATURATION_ROWS: QuantityRow[] = [
  { key: 'saturationCalcite', label: 'Ω calcite', unit: '', csv: 'Omega_calcite', get: (s) => s.saturationCalcite, style: { decimals: 4 }, explain: 'omega' },
  { key: 'saturationAragonite', label: 'Ω aragonite', unit: '', csv: 'Omega_aragonite', get: (s) => s.saturationAragonite, style: { decimals: 4 }, explain: 'omega' },
];

export const BUFFER_ROWS: QuantityRow[] = [
  { key: 'revelleFactor', label: 'Revelle factor', unit: '', csv: 'Revelle_factor', get: (s) => s.buffers.revelleFactor, style: { decimals: 4 }, explain: 'revelle' },
  { key: 'psi', label: 'ψ, CO₂ released per CaCO₃ precipitated', unit: 'mol/mol', csv: 'psi', get: (s) => s.buffers.psi, style: { decimals: 4 }, explain: 'psi' },
  { key: 'isocapnicQuotient', label: 'Isocapnic quotient Q, (∂TA/∂DIC) at constant pCO₂', unit: '', csv: 'Q_isocapnic', get: (s) => s.buffers.isocapnicQuotient, style: { decimals: 5 }, explain: 'isocapnic' },
  { key: 'dDICdTA_isocapnic', label: '(∂DIC/∂TA) at constant pCO₂', unit: '', csv: 'dDIC_dTA_isocapnic', get: (s) => s.buffers.dDICdTA_isocapnic, style: { decimals: 5 }, explain: 'dDICdTA' },
  { key: 'gammaDIC', label: 'γ DIC', unit: UMOL, csv: 'gamma_DIC_umol_kg', get: (s) => s.buffers.gammaDIC, style: { decimals: 2 }, explain: 'egleston' },
  { key: 'betaDIC', label: 'β DIC', unit: UMOL, csv: 'beta_DIC_umol_kg', get: (s) => s.buffers.betaDIC, style: { decimals: 2 } },
  { key: 'omegaDIC', label: 'ω DIC', unit: UMOL, csv: 'omega_DIC_umol_kg', get: (s) => s.buffers.omegaDIC, style: { decimals: 2 } },
  { key: 'gammaAlk', label: 'γ TA', unit: UMOL, csv: 'gamma_Alk_umol_kg', get: (s) => s.buffers.gammaAlk, style: { decimals: 2 } },
  { key: 'betaAlk', label: 'β TA', unit: UMOL, csv: 'beta_Alk_umol_kg', get: (s) => s.buffers.betaAlk, style: { decimals: 2 } },
  { key: 'omegaAlk', label: 'ω TA', unit: UMOL, csv: 'omega_Alk_umol_kg', get: (s) => s.buffers.omegaAlk, style: { decimals: 2 } },
];

export const ALKALINITY_ROWS: QuantityRow[] = [
  { key: 'alk_carbonate', label: 'Carbonate: HCO₃⁻ + 2 CO₃²⁻', unit: UMOL, csv: 'alk_carbonate_umol_kg', get: (s) => s.alkalinityParts.carbonate, style: { decimals: 3 }, sign: 1 },
  { key: 'alk_borate', label: 'Borate: B(OH)₄⁻', unit: UMOL, csv: 'alk_borate_umol_kg', get: (s) => s.alkalinityParts.borate, style: { decimals: 3 }, sign: 1 },
  { key: 'alk_hydroxide', label: 'Hydroxide: OH⁻', unit: UMOL, csv: 'alk_hydroxide_umol_kg', get: (s) => s.alkalinityParts.hydroxide, style: { decimals: 3 }, sign: 1 },
  { key: 'alk_phosphate', label: 'Phosphate: HPO₄²⁻ + 2 PO₄³⁻ − H₃PO₄', unit: UMOL, csv: 'alk_phosphate_umol_kg', get: (s) => s.alkalinityParts.phosphate, style: { decimals: 3 }, sign: 1 },
  { key: 'alk_silicate', label: 'Silicate: SiO(OH)₃⁻', unit: UMOL, csv: 'alk_silicate_umol_kg', get: (s) => s.alkalinityParts.silicate, style: { decimals: 3 }, sign: 1 },
  { key: 'alk_ammonia', label: 'Ammonia: NH₃', unit: UMOL, csv: 'alk_ammonia_umol_kg', get: (s) => s.alkalinityParts.ammonia, style: { decimals: 3 }, sign: 1 },
  { key: 'alk_sulfide', label: 'Sulfide: HS⁻', unit: UMOL, csv: 'alk_sulfide_umol_kg', get: (s) => s.alkalinityParts.sulfide, style: { decimals: 3 }, sign: 1 },
  { key: 'alk_hfree', label: 'Free H⁺ (subtracted)', unit: UMOL, csv: 'alk_Hfree_umol_kg', get: (s) => s.alkalinityParts.hydrogenFree, style: { decimals: 4 }, sign: -1 },
  { key: 'alk_hso4', label: 'HSO₄⁻ (subtracted)', unit: UMOL, csv: 'alk_HSO4_umol_kg', get: (s) => s.alkalinityParts.bisulfate, style: { decimals: 4 }, sign: -1 },
  { key: 'alk_hf', label: 'HF (subtracted)', unit: UMOL, csv: 'alk_HF_umol_kg', get: (s) => s.alkalinityParts.hydrogenFluoride, style: { decimals: 4 }, sign: -1 },
];

/** Sum of the contributions (positive minus subtracted terms), computed from the engine's parts. */
export function alkalinitySum(s: CarbonateState): number {
  let sum = 0;
  for (const r of ALKALINITY_ROWS) sum += (r.sign ?? 1) * r.get(s);
  return sum;
}

export const TOTALS_ROWS: QuantityRow[] = [
  { key: 'tot_borate', label: 'Total borate', unit: UMOL, csv: 'total_borate_umol_kg', get: (s) => s.totals.borate, style: { decimals: 3 } },
  { key: 'tot_fluoride', label: 'Total fluoride', unit: UMOL, csv: 'total_fluoride_umol_kg', get: (s) => s.totals.fluoride, style: { decimals: 3 } },
  { key: 'tot_sulfate', label: 'Total sulfate', unit: UMOL, csv: 'total_sulfate_umol_kg', get: (s) => s.totals.sulfate, style: { decimals: 2 } },
  { key: 'tot_calcium', label: 'Total calcium', unit: UMOL, csv: 'total_calcium_umol_kg', get: (s) => s.totals.calcium, style: { decimals: 2 } },
  { key: 'tot_phosphate', label: 'Total phosphate', unit: UMOL, csv: 'total_phosphate_umol_kg', get: (s) => s.totals.phosphate, style: { decimals: 3 } },
  { key: 'tot_silicate', label: 'Total silicate', unit: UMOL, csv: 'total_silicate_umol_kg', get: (s) => s.totals.silicate, style: { decimals: 3 } },
  { key: 'tot_ammonia', label: 'Total ammonia', unit: UMOL, csv: 'total_ammonia_umol_kg', get: (s) => s.totals.ammonia, style: { decimals: 3 } },
  { key: 'tot_sulfide', label: 'Total sulfide', unit: UMOL, csv: 'total_sulfide_umol_kg', get: (s) => s.totals.sulfide, style: { decimals: 3 } },
];

/** Constants fields that hold numbers (excludes the scale name and the totals object). */
export type NumericConstantKey = Exclude<keyof Constants, 'scale' | 'totals'>;

export interface ConstantRow {
  key: NumericConstantKey;
  label: string;
  unit: string;
  csv: string;
  /** reported on the free scale regardless of the selected pH scale */
  free?: boolean;
}

export const CONSTANT_ROWS: ConstantRow[] = [
  { key: 'K0', label: 'K0, CO₂ solubility', unit: 'mol kg⁻¹ atm⁻¹', csv: 'K0' },
  { key: 'K1', label: 'K1, carbonic acid', unit: 'mol/kg', csv: 'K1' },
  { key: 'K2', label: 'K2, bicarbonate', unit: 'mol/kg', csv: 'K2' },
  { key: 'KB', label: 'KB, boric acid', unit: 'mol/kg', csv: 'KB' },
  { key: 'KW', label: 'KW, water', unit: '(mol/kg)²', csv: 'KW' },
  { key: 'KP1', label: 'KP1, phosphoric acid', unit: 'mol/kg', csv: 'KP1' },
  { key: 'KP2', label: 'KP2', unit: 'mol/kg', csv: 'KP2' },
  { key: 'KP3', label: 'KP3', unit: 'mol/kg', csv: 'KP3' },
  { key: 'KSi', label: 'KSi, silicic acid', unit: 'mol/kg', csv: 'KSi' },
  { key: 'KNH4', label: 'KNH4, ammonium', unit: 'mol/kg', csv: 'KNH4' },
  { key: 'KH2S', label: 'KH2S, hydrogen sulfide', unit: 'mol/kg', csv: 'KH2S' },
  { key: 'KSO4', label: 'KSO4, bisulfate (free scale)', unit: 'mol/kg', csv: 'KSO4_free', free: true },
  { key: 'KF', label: 'KF, hydrogen fluoride (free scale)', unit: 'mol/kg', csv: 'KF_free', free: true },
  { key: 'KspCalcite', label: 'K*sp calcite', unit: '(mol/kg)²', csv: 'Ksp_calcite' },
  { key: 'KspAragonite', label: 'K*sp aragonite', unit: '(mol/kg)²', csv: 'Ksp_aragonite' },
];

export interface FactorRow {
  key: 'fugacityFactor' | 'vpFactor' | 'freeToTotal' | 'seawaterToTotal' | 'fH';
  label: string;
  csv: string;
}

export const FACTOR_ROWS: FactorRow[] = [
  { key: 'fugacityFactor', label: 'Fugacity factor, fCO₂/pCO₂ (Weiss 1974)', csv: 'fugacity_factor' },
  { key: 'vpFactor', label: 'Vapour-pressure factor, 1 − pH₂O/P (Weiss & Price 1980)', csv: 'vp_factor' },
  { key: 'freeToTotal', label: 'Free → total scale factor', csv: 'free_to_total' },
  { key: 'seawaterToTotal', label: 'Seawater → total scale factor', csv: 'seawater_to_total' },
  { key: 'fH', label: 'fH, NBS activity coefficient (Takahashi et al. 1982)', csv: 'fH' },
];

export const GROUPS: QuantityGroup[] = [
  { id: 'carbonate', title: 'Carbonate system', rows: CARBONATE_ROWS, defaultOpen: true },
  {
    id: 'saturation',
    title: 'Saturation state',
    rows: SATURATION_ROWS,
    defaultOpen: true,
    note:
      'Ω uses total calcium from salinity (Riley & Tongudai 1967) unless it is overridden. River water can carry calcium that this marine ratio misses, so for low-salinity samples override calcium when a measurement is available.',
  },
  { id: 'buffers', title: 'Buffer factors', rows: BUFFER_ROWS, defaultOpen: true },
];
