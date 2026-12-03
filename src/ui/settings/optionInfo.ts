/**
 * Literature metadata for every engine option, used by the settings drawer and in exported metadata.
 *
 * Typed as Record<Option, …> so the compiler fails if the engine adds an option without a description here.
 * Validity ranges are not repeated here: the settings drawer reads them from the engine (`K1K2_VALIDITY`), the same
 * table `validityWarnings` uses, so the displayed range and the warnings can never disagree.
 */
import type { K1K2Option, KFOption, KSO4Option, PHScale, TotalBoronOption } from '../../engine';

export interface OptionInfo {
  /** Short label, e.g. "Lueker et al. (2000)" */
  short: string;
  /** Full literature reference */
  reference: string;
  /** One-line description (scale, medium, intended use) */
  note?: string;
  /** PyCO2SYS option number, for cross-checking with PyCO2SYS / CO2SYS */
  pyco2sys?: number;
}

export const K1K2_INFO: Record<K1K2Option, OptionInfo> = {
  roy1993: {
    short: 'Roy et al. (1993)',
    reference:
      'Roy, R. N., et al. (1993). The dissociation constants of carbonic acid in seawater at salinities 5 to 45 and temperatures 0 to 45 °C. Marine Chemistry, 44, 249–267.',
    note: 'Total scale; artificial seawater.',
    pyco2sys: 1,
  },
  goyet_poisson1989: {
    short: 'Goyet & Poisson (1989)',
    reference:
      'Goyet, C., & Poisson, A. (1989). New determination of carbonic acid dissociation constants in seawater as a function of temperature and salinity. Deep-Sea Research, 36, 1635–1654.',
    note: 'Seawater scale; artificial seawater.',
    pyco2sys: 2,
  },
  hansson_dm87: {
    short: 'Hansson (1973), refit by Dickson & Millero (1987)',
    reference:
      'Hansson, I. (1973). A new set of acidity constants for carbonic acid and boric acid in sea water. Deep-Sea Research, 20, 461–478; refit by Dickson, A. G., & Millero, F. J. (1987). A comparison of the equilibrium constants for the dissociation of carbonic acid in seawater media. Deep-Sea Research, 34, 1733–1743.',
    note: 'Seawater scale.',
    pyco2sys: 3,
  },
  mehrbach_dm87: {
    short: 'Mehrbach et al. (1973), refit by Dickson & Millero (1987)',
    reference:
      'Mehrbach, C., Culberson, C. H., Hawley, J. E., & Pytkowicz, R. M. (1973). Measurement of the apparent dissociation constants of carbonic acid in seawater at atmospheric pressure. Limnology and Oceanography, 18, 897–907; refit by Dickson & Millero (1987), Deep-Sea Research, 34, 1733–1743.',
    note: 'Seawater scale.',
    pyco2sys: 4,
  },
  hansson_mehrbach_dm87: {
    short: 'Hansson + Mehrbach, combined refit by Dickson & Millero (1987)',
    reference:
      'Dickson, A. G., & Millero, F. J. (1987). A comparison of the equilibrium constants for the dissociation of carbonic acid in seawater media. Deep-Sea Research, 34, 1733–1743 (combined fit of the Hansson 1973 and Mehrbach et al. 1973 data).',
    note: 'Seawater scale.',
    pyco2sys: 5,
  },
  millero1979_freshwater: {
    short: 'Millero (1979), freshwater',
    reference:
      'Millero, F. J. (1979). The thermodynamics of the carbonate system in seawater. Geochimica et Cosmochimica Acta, 43, 1651–1661 (pure-water constants).',
    note: 'Pure water only.',
    pyco2sys: 8,
  },
  cai_wang1998: {
    short: 'Cai & Wang (1998)',
    reference:
      'Cai, W.-J., & Wang, Y. (1998). The chemistry, fluxes, and sources of carbon dioxide in the estuarine waters of the Satilla and Altamaha Rivers, Georgia. Limnology and Oceanography, 43, 657–668.',
    note: 'NBS scale; estuarine.',
    pyco2sys: 9,
  },
  lueker2000: {
    short: 'Lueker et al. (2000)',
    reference:
      'Lueker, T. J., Dickson, A. G., & Keeling, C. D. (2000). Ocean pCO2 calculated from dissolved inorganic carbon, alkalinity, and equations for K1 and K2: validation based on laboratory measurements of CO2 in gas and seawater at equilibrium. Marine Chemistry, 70, 105–119.',
    note: 'Total scale; Mehrbach et al. (1973) data refit, real seawater.',
    pyco2sys: 10,
  },
  mojica_prieto_millero2002: {
    short: 'Mojica Prieto & Millero (2002)',
    reference:
      'Mojica Prieto, F., & Millero, F. J. (2002). The values of pK1 + pK2 for the dissociation of carbonic acid in seawater. Geochimica et Cosmochimica Acta, 66, 2529–2540.',
    note: 'Seawater scale; real seawater.',
    pyco2sys: 11,
  },
  millero2002: {
    short: 'Millero et al. (2002)',
    reference:
      'Millero, F. J., et al. (2002). Dissociation constants for carbonic acid determined from field measurements. Deep-Sea Research I, 49, 1705–1723.',
    note: 'Seawater scale; fitted to field measurements.',
    pyco2sys: 12,
  },
  millero2006: {
    short: 'Millero et al. (2006)',
    reference:
      'Millero, F. J., Graham, T. B., Huang, F., Bustos-Serrano, H., & Pierrot, D. (2006). Dissociation constants of carbonic acid in seawater as a function of salinity and temperature. Marine Chemistry, 100, 80–94.',
    note: 'Seawater scale; real seawater.',
    pyco2sys: 13,
  },
  millero2010: {
    short: 'Millero (2010)',
    reference: 'Millero, F. J. (2010). Carbonate constants for estuarine waters. Marine and Freshwater Research, 61, 139–142.',
    note:
      'Seawater-scale fit, converted to the other scales with KSO4 and KF as CO2SYS and PyCO2SYS do (CO2SYS-style); estuarine.',
    pyco2sys: 14,
  },
  waters2014: {
    short: 'Waters, Millero & Woosley (2014)',
    reference:
      'Waters, J., Millero, F. J., & Woosley, R. J. (2014). Corrigendum to “The free proton concentration scale for seawater pH”. Marine Chemistry, 165, 66–67.',
    note:
      'Update of Millero (2010); seawater-scale fit, converted to the other scales with KSO4 and KF as CO2SYS and PyCO2SYS do; estuarine.',
    pyco2sys: 15,
  },
  sulpis2020: {
    short: 'Sulpis et al. (2020)',
    reference:
      'Sulpis, O., Lauvset, S. K., & Hagens, M. (2020). Current estimates of K1* and K2* appear inconsistent with measured CO2 system parameters in cold oceanic regions. Ocean Science, 16, 847–862.',
    note: 'Total scale; fitted to field measurements.',
    pyco2sys: 16,
  },
  schockman_byrne2021: {
    short: 'Schockman & Byrne (2021)',
    reference:
      'Schockman, K. M., & Byrne, R. H. (2021). Spectrophotometric determination of the bicarbonate dissociation constant in seawater. Geochimica et Cosmochimica Acta, 300, 231–245 (K2; K1 from Waters et al. 2014).',
    note: 'Total scale.',
    pyco2sys: 17,
  },
  papadimitriou2018: {
    short: 'Papadimitriou et al. (2018)',
    reference:
      'Papadimitriou, S., et al. (2018). The stoichiometric dissociation constants of carbonic acid in seawater brines from 298 to 267 K. Geochimica et Cosmochimica Acta, 220, 55–70.',
    note: 'Total scale; sea-ice brines.',
    pyco2sys: 18,
  },
  millero2010_seacarb: {
    short: "Millero (2010), as seacarb 'm10'",
    reference:
      'Millero, F. J. (2010). Carbonate constants for estuarine waters. Marine and Freshwater Research, 61, 139–142; as implemented in seacarb 3.4.3 (Orr, J., & Gattuso, J.-P. (2026). seacarb: Seawater Carbonate Chemistry. R package version 3.4.3, doi:10.32614/CRAN.package.seacarb).',
    note:
      "As seacarb k1k2 = 'm10': at P = 0 on the total or free scale, the fit Millero (2010) published on that scale; at P > 0 or on the seawater scale, the seawater-scale fit (also used on the NBS scale, which seacarb does not offer). No PyCO2SYS equivalent; estuarine.",
  },
  waters2014_seacarb: {
    short: "Waters, Millero & Woosley (2014), as seacarb 'w14'",
    reference:
      'Waters, J., Millero, F. J., & Woosley, R. J. (2014). Corrigendum to “The free proton concentration scale for seawater pH”. Marine Chemistry, 165, 66–67; as implemented in seacarb 3.4.3 (Orr, J., & Gattuso, J.-P. (2026). seacarb: Seawater Carbonate Chemistry. R package version 3.4.3, doi:10.32614/CRAN.package.seacarb).',
    note:
      "As seacarb k1k2 = 'w14': at P = 0 on the total or free scale, the corrigendum's fit on that scale; at P > 0 or on the seawater scale, the seawater-scale fit (also used on the NBS scale). No PyCO2SYS equivalent (PyCO2SYS 15 always converts the seawater-scale fit); estuarine.",
  },
  seacarb_auto: {
    short: "seacarb default (k1k2 = 'x')",
    reference:
      'Lueker, T. J., Dickson, A. G., & Keeling, C. D. (2000). Ocean pCO2 calculated from dissolved inorganic carbon, alkalinity, and equations for K1 and K2: validation based on laboratory measurements of CO2 in gas and seawater at equilibrium. Marine Chemistry, 70, 105–119; otherwise Waters, J., Millero, F. J., & Woosley, R. J. (2014). Corrigendum to “The free proton concentration scale for seawater pH”. Marine Chemistry, 165, 66–67; switching as in seacarb 3.4.3 (Orr, J., & Gattuso, J.-P. (2026). seacarb: Seawater Carbonate Chemistry. R package version 3.4.3, doi:10.32614/CRAN.package.seacarb).',
    note:
      "seacarb's default: Lueker et al. (2000) for 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43, otherwise Waters et al. (2014) as seacarb 'w14' evaluates it. Results report which one applies. No PyCO2SYS equivalent.",
  },
};

export const KSO4_INFO: Record<KSO4Option, OptionInfo> = {
  dickson1990: {
    short: 'Dickson (1990)',
    reference:
      'Dickson, A. G. (1990). Standard potential of the reaction AgCl(s) + ½H2(g) = Ag(s) + HCl(aq), and the standard acidity constant of the ion HSO4− in synthetic sea water from 273.15 to 318.15 K. Journal of Chemical Thermodynamics, 22, 113–127.',
    pyco2sys: 1,
  },
  khoo1977: {
    short: 'Khoo et al. (1977)',
    reference:
      'Khoo, K. H., Ramette, R. W., Culberson, C. H., & Bates, R. G. (1977). Determination of hydrogen ion concentrations in seawater from 5 to 40 °C: standard potentials at salinities from 20 to 45‰. Analytical Chemistry, 49, 29–34.',
    pyco2sys: 2,
  },
  waters_millero2013: {
    short: 'Waters & Millero (2013)',
    reference:
      'Waters, J. F., & Millero, F. J. (2013). The free proton concentration scale for seawater pH. Marine Chemistry, 149, 8–22.',
    pyco2sys: 3,
  },
};

export const KF_INFO: Record<KFOption, OptionInfo> = {
  dickson_riley1979: {
    short: 'Dickson & Riley (1979)',
    reference:
      'Dickson, A. G., & Riley, J. P. (1979). The estimation of acid dissociation constants in seawater media from potentiometric titrations with strong base. I. The ionic product of water — Kw. Marine Chemistry, 7, 89–99.',
    pyco2sys: 1,
  },
  perez_fraga1987: {
    short: 'Perez & Fraga (1987)',
    reference:
      'Perez, F. F., & Fraga, F. (1987). Association constant of fluoride and hydrogen ions in seawater. Marine Chemistry, 21, 161–168.',
    pyco2sys: 2,
  },
  seacarb_auto: {
    short: "seacarb default (kf = 'x')",
    reference:
      'Perez, F. F., & Fraga, F. (1987). Association constant of fluoride and hydrogen ions in seawater. Marine Chemistry, 21, 161–168; otherwise Dickson, A. G., & Riley, J. P. (1979). The estimation of acid dissociation constants in seawater media from potentiometric titrations with strong base. I. The ionic product of water — Kw. Marine Chemistry, 7, 89–99; switching as in seacarb 3.4.3 (Orr, J., & Gattuso, J.-P. (2026). seacarb: Seawater Carbonate Chemistry. R package version 3.4.3, doi:10.32614/CRAN.package.seacarb).',
    note:
      "seacarb's default: Perez & Fraga (1987) for 10 ≤ T ≤ 33 °C and 10 ≤ S ≤ 40, otherwise Dickson & Riley (1979). Results report which one applies. No PyCO2SYS equivalent.",
  },
};

export const BORON_INFO: Record<TotalBoronOption, OptionInfo> = {
  uppstrom1974: {
    short: 'Uppström (1974)',
    reference:
      'Uppström, L. R. (1974). The boron/chlorinity ratio of deep-sea water from the Pacific Ocean. Deep-Sea Research, 21, 161–162.',
    pyco2sys: 1,
  },
  lee2010: {
    short: 'Lee et al. (2010)',
    reference:
      'Lee, K., et al. (2010). The universal ratio of boron to chlorinity for the North Pacific and North Atlantic oceans. Geochimica et Cosmochimica Acta, 74, 1801–1811.',
    pyco2sys: 2,
  },
  kulinski2018: {
    short: 'Kuliński et al. (2018)',
    reference:
      'Kuliński, K., et al. (2018). Anomaly of total boron concentration in the brackish waters of the Baltic Sea and its consequence for the CO2 system calculations. Marine Chemistry, 204, 11–19.',
    note: 'Baltic Sea brackish waters.',
    pyco2sys: 3,
  },
};

export const PH_SCALE_INFO: Record<PHScale, OptionInfo> = {
  total: {
    short: 'Total scale',
    reference:
      'Hansson, I. (1973). A new set of pH-scales and standard buffers for sea water. Deep-Sea Research, 20, 479–491; [H+]T = [H+]F (1 + ST/KS).',
    note: 'Includes HSO4−. Standard for seawater (Dickson et al. 2007).',
    pyco2sys: 1,
  },
  seawater: {
    short: 'Seawater scale',
    reference: 'Dickson, A. G., & Riley, J. P. (1979); [H+]SWS = [H+]F (1 + ST/KS + FT/KF).',
    note: 'Includes HSO4− and HF.',
    pyco2sys: 2,
  },
  free: {
    short: 'Free scale',
    reference: '[H+]F, free hydrogen ion concentration.',
    note: 'Free hydrogen ions only.',
    pyco2sys: 3,
  },
  nbs: {
    short: 'NBS scale',
    reference: 'NBS (now NIST) buffers; activity-based, converted with fH (Takahashi et al. 1982).',
    note: 'Activity scale used with NBS-calibrated electrodes.',
    pyco2sys: 4,
  },
};

/** Runtime lists of the option values, in display order. */
export const K1K2_OPTIONS = Object.keys(K1K2_INFO) as K1K2Option[];
export const KSO4_OPTIONS = Object.keys(KSO4_INFO) as KSO4Option[];
export const KF_OPTIONS = Object.keys(KF_INFO) as KFOption[];
export const BORON_OPTIONS = Object.keys(BORON_INFO) as TotalBoronOption[];
export const PH_SCALES = Object.keys(PH_SCALE_INFO) as PHScale[];

export const PH_SCALE_LABEL: Record<PHScale, string> = {
  total: 'total scale',
  seawater: 'seawater scale',
  free: 'free scale',
  nbs: 'NBS scale',
};
