/**
 * One-sentence definitions for the "explain" affordance on key outputs. Each entry names its primary reference.
 * Definitions follow docs/ARCHITECTURE.md conventions (e.g. ψ = 2·(∂DIC/∂TA) at constant pCO2 − 1 = 2/Q − 1).
 */

export interface GlossaryEntry {
  term: string;
  definition: string;
  reference: string;
}

export const GLOSSARY = {
  psi: {
    term: 'ψ (psi)',
    definition:
      'Moles of CO₂ released to the atmosphere per mole of CaCO₃ precipitated once the water has re-equilibrated with the air at its original pCO₂ (or taken up per mole dissolved); ψ = 2·(∂DIC/∂TA) at constant pCO₂ − 1 = 2/Q − 1.',
    reference:
      'Frankignoulle, M., Canon, C., & Gattuso, J.-P. (1994). Limnology and Oceanography, 39, 458–462; Humphreys, M. P., et al. (2018). Marine Chemistry, 199, 1–11.',
  },
  revelle: {
    term: 'Revelle factor',
    definition:
      'The fractional change in pCO₂ divided by the fractional change in DIC at constant alkalinity, (∂ ln pCO₂ / ∂ ln DIC) at constant TA; a higher value means a given CO₂ addition raises pCO₂ more, i.e. weaker chemical buffering.',
    reference:
      'Revelle, R., & Suess, H. E. (1957). Tellus, 9, 18–27; Egleston, E. S., Sabine, C. L., & Morel, F. M. M. (2010). Global Biogeochemical Cycles, 24, GB1002.',
  },
  omega: {
    term: 'Saturation state Ω',
    definition:
      'Ω = [Ca²⁺][CO₃²⁻] / K*sp for calcite or aragonite: Ω > 1 means the water is supersaturated (precipitation is thermodynamically favoured), Ω < 1 undersaturated (dissolution is favoured).',
    reference:
      'K*sp: Mucci, A. (1983). American Journal of Science, 283, 780–799. Calcium from salinity (Riley & Tongudai 1967) unless overridden.',
  },
  isocapnic: {
    term: 'Isocapnic quotient Q',
    definition:
      'Q = (∂TA/∂DIC) at constant pCO₂: the change in alkalinity per unit change in DIC that leaves pCO₂ unchanged.',
    reference: 'Humphreys, M. P., et al. (2018). Marine Chemistry, 199, 1–11.',
  },
  dDICdTA: {
    term: '(∂DIC/∂TA) at constant pCO₂',
    definition:
      'The DIC change that keeps pCO₂ constant per unit change in alkalinity (= 1/Q); it sets ψ through ψ = 2·(∂DIC/∂TA) − 1.',
    reference: 'Humphreys, M. P., et al. (2018). Marine Chemistry, 199, 1–11.',
  },
  egleston: {
    term: 'Buffer factors γ, β, ω',
    definition:
      'Inverse sensitivities of ln[CO₂], ln[H⁺] and ln Ω to DIC (at constant TA) or to TA (at constant DIC), in µmol/kg; values closer to zero mean a stronger response, i.e. weaker buffering.',
    reference:
      'Egleston, E. S., Sabine, C. L., & Morel, F. M. M. (2010). Revelle revisited: buffer factors that quantify the response of ocean chemistry to changes in DIC and alkalinity. Global Biogeochemical Cycles, 24, GB1002.',
  },
  pHScales: {
    term: 'pH scales',
    definition:
      'The total scale counts free H⁺ plus HSO₄⁻, the seawater scale also counts HF, the free scale counts free H⁺ only, and the NBS scale is an activity scale for electrodes calibrated with NBS buffers.',
    reference:
      'Hansson (1973) A new set of pH-scales and standard buffers for sea water, Deep-Sea Research 20, 479–491; Dickson & Riley (1979) Marine Chemistry 7, 89–99; Takahashi et al. (1982) for fH.',
  },
  xCO2: {
    term: 'xCO₂',
    definition:
      'The mole fraction of CO₂ in dry air (ppm) that would be in equilibrium with the water at 1 atm total pressure, after removing water vapour.',
    reference: 'Water vapour pressure: Weiss, R. F., & Price, B. A. (1980). Marine Chemistry, 8, 347–359.',
  },
  fCO2: {
    term: 'fCO₂',
    definition: 'The fugacity of CO₂: its partial pressure corrected for the non-ideal behaviour of CO₂ in air.',
    reference: 'Weiss, R. F. (1974). Marine Chemistry, 2, 203–215.',
  },
  equilibration: {
    term: 'Equilibration potential',
    definition:
      'The DIC change at constant TA that would bring the water into equilibrium with the air set in Settings (its fCO₂ equal to the air’s); positive means the water would take up CO₂ from the atmosphere.',
    reference:
      'Computed with the engine: DIC at the given TA and the pCO₂ of water in equilibrium with the air, from xCO₂, barometric pressure, water vapour pressure and the fugacity factor at that pressure (processes.airCO2At; PyCO2SYS pressure_atmosphere). Sign convention: docs/ARCHITECTURE.md.',
  },
} satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof GLOSSARY;
