import { DEFAULT_OPTIONS, type EngineOptions } from './types';

export interface ConstantPreset {
  id: string;
  label: string;
  description: string;
  options: EngineOptions;
}

/** Named constant sets. The first entry is the application default and equals DEFAULT_OPTIONS. */
export const CONSTANT_PRESETS: ConstantPreset[] = [
  {
    id: 'seacarb_default',
    label: "seacarb defaults (k1k2 = 'x', kf = 'x')",
    description:
      "seacarb 3.4.3's defaults, including its switching with temperature and salinity: K1, K2 of Lueker et al. " +
      '(2000) for 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43, otherwise Waters et al. (2014) as seacarb evaluates them (at P = 0 ' +
      'their total-scale fit, at P > 0 their seawater-scale fit); KF of Perez & Fraga (1987) for ' +
      '10 ≤ T ≤ 33 °C and 10 ≤ S ≤ 40, otherwise Dickson & Riley (1979); Dickson (1990) KSO4; Uppström (1974) boron; ' +
      "total scale. Matches the team's R workflow (carb() with default options) at any T and S; the remaining " +
      "differences are seacarb's rounding of the boron ratio, its F and Ca atomic weights, its fugacity term and gas " +
      'constant (docs/VALIDATION.md).',
    options: { ...DEFAULT_OPTIONS },
  },
  {
    id: 'lueker_pf_fixed',
    label: 'Lueker (2000) + Perez & Fraga (1987), fixed',
    description:
      'The constants behind seacarb\'s defaults without its switching: Lueker et al. (2000) K1, K2 and Perez & Fraga ' +
      '(1987) KF at every T and S, Dickson (1990) KSO4, Uppström (1974) boron, total scale. Identical to the seacarb ' +
      'defaults only for 10 ≤ T ≤ 33 °C and 19 ≤ S ≤ 40 (K1, K2 alone: 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43); outside, ' +
      'seacarb switches to Waters et al. (2014) and Dickson & Riley (1979).',
    options: { k1k2: 'lueker2000', kso4: 'dickson1990', kf: 'perez_fraga1987', totalBoron: 'uppstrom1974', pHScale: 'total' },
  },
  {
    id: 'co2sys_default',
    label: 'CO2SYS / PyCO2SYS defaults',
    description:
      'Lueker et al. (2000) K1 K2, Dickson (1990) KSO4, Dickson & Riley (1979) KF, Uppström (1974) total boron, total scale.',
    options: { k1k2: 'lueker2000', kso4: 'dickson1990', kf: 'dickson_riley1979', totalBoron: 'uppstrom1974', pHScale: 'total' },
  },
  {
    id: 'best_practice_lee2010',
    label: 'Open ocean, Lee (2010) boron',
    description:
      'Lueker et al. (2000) K1 K2, Dickson (1990) KSO4, Perez & Fraga (1987) KF, Lee et al. (2010) total boron, total scale.',
    options: { k1k2: 'lueker2000', kso4: 'dickson1990', kf: 'perez_fraga1987', totalBoron: 'lee2010', pHScale: 'total' },
  },
  {
    id: 'estuarine_millero2010',
    label: 'Estuarine: Millero (2010)',
    description:
      'Millero (2010) K1 K2 (valid S 1–50, T 0–50 °C) as CO2SYS and PyCO2SYS implement it (seawater-scale fit converted ' +
      'to the total scale with KSO4 and KF), Dickson (1990) KSO4, Perez & Fraga (1987) KF, Lee et al. (2010) total ' +
      'boron, total scale.',
    options: { k1k2: 'millero2010', kso4: 'dickson1990', kf: 'perez_fraga1987', totalBoron: 'lee2010', pHScale: 'total' },
  },
  {
    id: 'estuarine_waters2014',
    label: 'Estuarine: Waters et al. (2014)',
    description:
      'Waters, Millero & Woosley (2014) K1 K2 (valid S 1–50) as CO2SYS and PyCO2SYS implement it (seawater-scale fit ' +
      'converted), Dickson (1990) KSO4, Perez & Fraga (1987) KF, Lee et al. (2010) total boron, total scale.',
    options: { k1k2: 'waters2014', kso4: 'dickson1990', kf: 'perez_fraga1987', totalBoron: 'lee2010', pHScale: 'total' },
  },
  {
    id: 'tomasetti2023',
    label: 'As Tomasetti et al. (2023), CO2SYS-style',
    description:
      'Constants reported for Tomasetti et al. (2023), who computed with CO2SYS: Millero (2010) K1 K2 implemented the ' +
      'CO2SYS way (seawater-scale fit converted to the total scale with KSO4 and KF), Dickson (1990) KSO4, Lee et al. ' +
      '(2010) total boron. KF was not stated; the CO2SYS default Dickson & Riley (1979) is assumed. This ' +
      'implementation reproduces Table 5 of the paper (docs/SCIENCE_SYNTHESIS.md, E1).',
    options: { k1k2: 'millero2010', kso4: 'dickson1990', kf: 'dickson_riley1979', totalBoron: 'lee2010', pHScale: 'total' },
  },
  {
    id: 'tomasetti2023_seacarb',
    label: "As Tomasetti et al. (2023), seacarb 'm10'",
    description:
      "The same constants as seacarb evaluates them (carb(k1k2 = 'm10', kf = 'dg', ks = 'd', b = 'l10')): at P = 0 " +
      'on the total scale seacarb uses the total-scale fit that Millero (2010) published separately, not the ' +
      'seawater-scale fit converted with KSO4 and KF, so results differ slightly from the CO2SYS-style preset ' +
      '(docs/SCIENCE_SYNTHESIS.md, H27). Tomasetti et al. (2023) Table 5 reproduces with the CO2SYS-style preset, ' +
      'not with this one (E1). At P > 0 the two presets coincide.',
    options: {
      k1k2: 'millero2010_seacarb',
      kso4: 'dickson1990',
      kf: 'dickson_riley1979',
      totalBoron: 'lee2010',
      pHScale: 'total',
    },
  },
  {
    id: 'freshwater',
    label: 'Freshwater (S = 0)',
    description: 'Millero (1979) freshwater K1 K2 and KW; requires salinity 0.',
    options: { k1k2: 'millero1979_freshwater', kso4: 'dickson1990', kf: 'dickson_riley1979', totalBoron: 'uppstrom1974', pHScale: 'nbs' },
  },
];

export const DEFAULT_PRESET_ID = CONSTANT_PRESETS[0].id;

export function findPreset(options: EngineOptions): ConstantPreset | undefined {
  return CONSTANT_PRESETS.find(
    (p) =>
      p.options.k1k2 === options.k1k2 &&
      p.options.kso4 === options.kso4 &&
      p.options.kf === options.kf &&
      p.options.totalBoron === options.totalBoron &&
      p.options.pHScale === options.pHScale,
  );
}
