/**
 * Bibliography of the Science tab: the literature corpus (synthesis §0.1 keys, with the page conventions used in
 * citations), the team's internal documents, and the primary literature behind the engine, the process registry and
 * the air–sea code. Constant-option and gas-transfer references are imported from their metadata tables
 * (src/ui/settings/optionInfo.ts, src/processes/airsea.ts) so that the list cannot drift from the code. Pure TS.
 */
import { GAS_TRANSFER_METHODS } from '../../../processes';
import { BORON_INFO, K1K2_INFO, KF_INFO, KSO4_INFO } from '../../settings/optionInfo';
import { matchesQuery, normalizeForSearch } from './search';

export type BibGroup = 'corpus' | 'team' | 'constants' | 'methods' | 'gas' | 'biogeochemistry';

export const BIB_GROUP_LABEL: Readonly<Record<BibGroup, string>> = {
  corpus: 'Literature corpus (synthesis §0.1)',
  team: 'Team documents (internal, not peer reviewed)',
  constants: 'Carbonate-system constants (engine options and fixed formulations)',
  methods: 'Carbonate-system methods, software and buffer factors',
  gas: 'Air–sea exchange and gases',
  biogeochemistry: 'Stoichiometry and biogeochemistry',
};

export interface BibEntry {
  /** citation key used in the text (synthesis key for the corpus) */
  key: string;
  citation: string;
  doi?: string;
  /** how pages are cited (corpus documents) */
  pages?: string;
  usedFor?: string;
  group: BibGroup;
}

export const CORPUS: readonly BibEntry[] = [
  {
    key: 'T23',
    citation:
      'Tomasetti, S. J., Doall, M. H., Hallinan, B. D., Kraemer, J. R., & Gobler, C. J. (2023). Oyster reefs’ control of carbonate chemistry—Implications for oyster reef restoration in estuaries subject to coastal ocean acidification. Global Change Biology, 29(23), 6572–6590.',
    doi: '10.1111/gcb.16960',
    pages: 'p.N (65xx) = PDF page N (journal page)',
    usedFor: 'Shinnecock reef–control chemistry (Table 5), oyster growth and density, preset D1. Data: Dryad doi:10.5061/dryad.37pvmcvrq.',
    group: 'corpus',
  },
  {
    key: 'T23-SI',
    citation: 'Tomasetti et al. (2023), Supporting Information (Tables S1–S3, Figs S1–S2).',
    pages: 'SI PDF page',
    usedFor: 'Daily pH anomalies, macroalgal cover (Table S3).',
    group: 'corpus',
  },
  {
    key: 'PER',
    citation: 'Pernet, F., Dupont, S., Gattuso, J.-P., Metian, M., & Gazeau, F. (2025). Cracking the myth: Bivalve farming is not a CO₂ sink. Reviews in Aquaculture, 17(1), e12954.',
    doi: '10.1111/raq.12954',
    pages: 'PDF page = journal “N of M”',
    usedFor: 'ψ, closed and open end states (App. A, Table A1), counterfactual arguments; preset D4.',
    group: 'corpus',
  },
  {
    key: 'HE25',
    citation:
      'He, J., Zhu, Z., & Yan, X. (2025). The legend continues: the critical evidence showing the bivalve farming is a carbon sink with a novel budget framework. Reviews in Aquaculture, 17, e70001.',
    doi: '10.1111/raq.70001',
    pages: 'PDF page',
    usedFor: 'The 3M framework (claims F18, F19).',
    group: 'corpus',
  },
  {
    key: 'CHEN',
    citation:
      'Chen, X.-W.-J., Zhang, Z., Pan, M.-J., Liu, Y., Li, C.-L., Zhou, Y.-G., Li, L., Dong, X., Dong, Y.-W., Li, J.-Y., Liu, S.-M., Wang, X.-N., Tian, S.-J., Liu, Y., Zhang, J.-H., Qiu, Y.-G., Wang, X.-G., Cai, W.-J., Tian, X.-L., Kao, S.-J., & Dong, S.-L. (2025). Oyster farming acts as a marine carbon dioxide removal (mCDR) hotspot for climate change mitigation. Proceedings of the National Academy of Sciences, 122(36), e2504004122.',
    doi: '10.1073/pnas.2504004122',
    pages: 'PDF page',
    usedFor: 'Closed mesocosm farm experiment; preset D3, claim F17.',
    group: 'corpus',
  },
  {
    key: 'FOD',
    citation:
      'Fodrie, F. J., Rodriguez, A. B., Gittman, R. K., Grabowski, J. H., Lindquist, N. L., Peterson, C. H., Piehler, M. F., & Ridge, J. T. (2017). Oyster reefs as carbon sources and sinks. Proceedings of the Royal Society B, 284, 20170891.',
    doi: '10.1098/rspb.2017.0891',
    pages: 'article page = PDF page',
    usedFor: 'Reef carbon accumulation by setting; Fodrie mode; preset D2. Data: Dryad doi:10.5061/dryad.7nd95.',
    group: 'corpus',
  },
  {
    key: 'WAL',
    citation:
      'Waldbusser, G. G., Powell, E. N., & Mann, R. (2013). Ecosystem effects of shell aggregations and cycling in coastal waters: an example of Chesapeake Bay oyster reefs. Ecology, 94(4), 895–903.',
    doi: '10.1890/12-1179.1',
    pages: 'p.899 [6] = journal page [PDF page]',
    usedFor: 'Shell cycling, dissolution rates, Chesapeake TA budget; preset D7.',
    group: 'corpus',
  },
  {
    key: 'PL03',
    citation:
      'Peterson, C. H., & Lipcius, R. N. (2003). Conceptual progress towards predicting quantitative ecosystem benefits of ecological restorations. Marine Ecology Progress Series, 264, 297–307.',
    pages: 'journal page [PDF page]',
    usedFor: 'Restoration benefits, baselines and counterfactuals.',
    group: 'corpus',
  },
  {
    key: 'HAL',
    citation:
      'Halloran, P. R., Bell, T. G., Burt, W. J., Chu, S. N., Gill, S., Henderson, C., Ho, D. T., Kitidis, V., La Plante, E., Larrazabal, M., Loucaides, S., Pearce, C. R., Redding, T., Renforth, P., Taylor, F., Toome, K., Torres, R., & Watson, A. (2025). Seawater carbonate chemistry based carbon dioxide removal: towards commonly agreed principles for carbon monitoring, reporting, and verification. Frontiers in Climate, 7, 1487138.',
    doi: '10.3389/fclim.2025.1487138',
    pages: 'PDF page',
    usedFor: 'Equilibration, export and MRV principles (ledgers L3–L8, horizons).',
    group: 'corpus',
  },
  {
    key: 'HOO',
    citation:
      'Hooper, G., Findlay, H. S., Bell, T. G., Wilson, R. W., & Halloran, P. R. (2025). Removal of dissolved inorganic carbon from seawater for climate mitigation: potential marine ecosystem impacts. Frontiers in Climate, 7, 1528951.',
    doi: '10.3389/fclim.2025.1528951',
    pages: 'PDF page',
    usedFor: 'L4 water, DOCCS chemistry and dilution; preset D5.',
    group: 'corpus',
  },
  {
    key: 'SHA',
    citation:
      'Sharifian, R., Boer, L., Wagterveld, R. M., & Vermaas, D. A. (2022). Oceanic carbon capture through electrochemically induced in situ carbonate mineralization using bipolar membrane. Chemical Engineering Journal, 438, 135326.',
    doi: '10.1016/j.cej.2022.135326',
    pages: 'PDF page',
    usedFor: 'Electrochemical precipitation cases; preset D6, claim F8.',
    group: 'corpus',
  },
  {
    key: 'ZEE',
    citation:
      'Zeebe, R. E. (2012). History of seawater carbonate chemistry, atmospheric CO₂, and ocean acidification. Annual Review of Earth and Planetary Sciences, 40, 141–165.',
    doi: '10.1146/annurev-earth-042711-105521',
    pages: 'p.146 [6] = journal page [PDF page]',
    usedFor: 'Process vectors, the 0.03 closed-system figure, reference waters; preset D8.',
    group: 'corpus',
  },
  {
    key: 'POM',
    citation: 'Pomar, L., Hallock, P., Mateu-Vicens, G., & Baceta, J. I. (2022). Why do bio-carbonates exist? Journal of Marine Science and Engineering, 10(11), 1648.',
    doi: '10.3390/jmse10111648',
    pages: 'printed page [PDF page]',
    usedFor: 'Diel coupling of calcification and production; phosphate adsorption.',
    group: 'corpus',
  },
  {
    key: 'MAR',
    citation: 'Marin, F., Le Roy, N., & Marie, B. (2012). The formation and mineralization of mollusk shell. Frontiers in Bioscience (Scholar ed.), S4, 1099–1125.',
    pages: 'p.14 [j.1111] = PDF page [journal page]',
    usedFor: 'Shell mineralogy, calcifying-fluid physiology, where the calcification proton goes.',
    group: 'corpus',
  },
  {
    key: 'UNZ',
    citation:
      'Unzueta-Martínez, A., Delaney, J. A., Morkeski, K., Ross, A., Wang, Z. A., & Girguis, P. R. (2026). Coexpression among eastern oyster host and microbiome genes suggests coordinated regulation of calcifying fluid chemistry. Proceedings of the National Academy of Sciences, 123(11), e2521539123.',
    doi: '10.1073/pnas.2521539123',
    pages: 'PDF page',
    usedFor: 'Calcifying-fluid chemistry and microbial genes (claim F6; H15).',
    group: 'corpus',
  },
  {
    key: 'MOO',
    citation:
      'Moore, D., Heilweck, M., Fears, W. B., Petros, P., Squires, S. J., Tamburini, E., & Waldron, R. P. (2023). Potential of ocean calcifiers to sequester atmospheric carbon in quantity and even reverse climate change. Journal of Fisheries Research, 7(1), 132.',
    doi: '10.35841/aajfr-7.1.132',
    pages: 'PDF page',
    usedFor: 'The claim that calcifiers sequester atmospheric CO₂ (F1; H19).',
    group: 'corpus',
  },
  {
    key: 'HES',
    citation: 'Hessen, D. O., Ågren, G. I., Anderson, T. R., Elser, J. J., & De Ruiter, P. C. (2004). Carbon sequestration in ecosystems: the role of stoichiometry. Ecology, 85(5), 1179–1192.',
    pages: 'journal page [PDF page]',
    usedFor: 'Stoichiometry, heterotroph framework, stock versus flux.',
    group: 'corpus',
  },
  {
    key: 'HE24',
    citation:
      'He, J., Tao, Y., Shao, S., Wei, H., Yan, G., Tang, C., Feng, J., Li, M., Liao, Z., Zhang, X., Tang, C., Buttino, I., Wang, J., Zhu, Z., & Yan, X. (2024). The hidden acceleration pump uncovers the role of shellfish in oceanic carbon sequestration. Science of the Total Environment, 951, 175699.',
    doi: '10.1016/j.scitotenv.2024.175699',
    pages: 'PDF page',
    usedFor: 'Mussel-farm air–sea flux campaigns; preset D10 (qualitative).',
    group: 'corpus',
  },
  {
    key: 'DIAS',
    citation: 'Dias, E., Morais, P., Antunes, C., & Hoffman, J. C. (2023). The benthic food web connects the estuarine habitat mosaic to adjacent ecosystems. Food Webs, 35, e00282.',
    doi: '10.1016/j.fooweb.2023.e00282',
    pages: 'PDF page',
    usedFor: 'Estuarine organic-matter C:N and allochthonous shares; hydrology analogue (D11).',
    group: 'corpus',
  },
];

export const TEAM_DOCS: readonly BibEntry[] = [
  {
    key: 'CRIT',
    citation: 'Critique of Tomasetti et al. 2023: peer-review style critique (team document, HTML, October 2026). Not peer reviewed.',
    pages: 'Lnnn = line of the text extraction; Gx-y = claim ID in its verification log',
    group: 'team',
  },
  { key: 'TW1', citation: 'Team write-up of 8 October 2026 (“Write_up_10_8_2026”).', pages: 'section heading or line', group: 'team' },
  { key: 'TW2', citation: 'Team write-up on seawater carbonate chemistry of 26 October 2026.', pages: 'item number', group: 'team' },
  { key: 'TW3', citation: 'Team note “Minor Point”.', group: 'team' },
  { key: 'TW4', citation: 'Team table on Tomasetti et al. (2023) of 22 October 2026.', group: 'team' },
  {
    key: 'SYN',
    citation: 'docs/SCIENCE_SYNTHESIS.md: literature synthesis for this simulator (2 December 2026), with per-paper extractions in docs/literature/ (cited as ext:xxx §y).',
    group: 'team',
  },
];

/** Primary literature from the engine, registry and air–sea comments that is not an option in the settings. */
export const METHOD_REFERENCES: readonly BibEntry[] = [
  // constants (fixed formulations)
  { key: 'Weiss 1974', citation: 'Weiss, R. F. (1974). Carbon dioxide in water and seawater: the solubility of a non-ideal gas. Marine Chemistry, 2, 203–215.', group: 'constants' },
  { key: 'Weiss & Price 1980', citation: 'Weiss, R. F., & Price, B. A. (1980). Nitrous oxide solubility in water and seawater. Marine Chemistry, 8, 347–359.', group: 'constants' },
  { key: 'Dickson 1990b', citation: 'Dickson, A. G. (1990). Thermodynamics of the dissociation of boric acid in synthetic seawater from 273.15 to 318.15 K. Deep-Sea Research Part A, 37, 755–766.', group: 'constants' },
  { key: 'Millero 1995', citation: 'Millero, F. J. (1995). Thermodynamics of the carbon dioxide system in the oceans. Geochimica et Cosmochimica Acta, 59, 661–677.', group: 'constants' },
  { key: 'Millero 1979', citation: 'Millero, F. J. (1979). The thermodynamics of the carbonate system in seawater. Geochimica et Cosmochimica Acta, 43, 1651–1661.', group: 'constants' },
  { key: 'Millero 1983', citation: 'Millero, F. J. (1983). Influence of pressure on chemical processes in the sea. In J. P. Riley & R. Chester (Eds.), Chemical Oceanography (Vol. 8, ch. 43). Academic Press.', group: 'constants' },
  { key: 'Yao & Millero 1995', citation: 'Yao, W., & Millero, F. J. (1995). The chemistry of the anoxic waters in the Framvaren Fjord, Norway. Aquatic Geochemistry, 1, 53–88.', group: 'constants' },
  { key: 'Millero et al. 1988', citation: 'Millero, F. J., Plese, T., & Fernandez, M. (1988). The dissociation of hydrogen sulfide in seawater. Limnology and Oceanography, 33, 269–274.', group: 'constants' },
  { key: 'Clegg & Whitfield 1995', citation: 'Clegg, S. L., & Whitfield, M. (1995). A chemical model of seawater including dissolved ammonia and the stoichiometric dissociation constant of ammonia in estuarine water and seawater from −2 to 40 °C. Geochimica et Cosmochimica Acta, 59, 2403–2421.', group: 'constants' },
  { key: 'Mucci 1983', citation: 'Mucci, A. (1983). The solubility of calcite and aragonite in seawater at various salinities, temperatures, and one atmosphere total pressure. American Journal of Science, 283, 780–799.', group: 'constants' },
  { key: 'Ingle 1975', citation: 'Ingle, S. E. (1975). Solubility of calcite in the ocean. Marine Chemistry, 3, 301–319.', group: 'constants' },
  { key: 'Riley & Tongudai 1967', citation: 'Riley, J. P., & Tongudai, M. (1967). The major cation/chlorinity ratios in sea water. Chemical Geology, 2, 263–269.', group: 'constants' },
  { key: 'Morris & Riley 1966', citation: 'Morris, A. W., & Riley, J. P. (1966). The bromide/chlorinity and sulphate/chlorinity ratio in sea water. Deep-Sea Research, 13, 699–705.', group: 'constants' },
  { key: 'Riley 1965', citation: 'Riley, J. P. (1965). The occurrence of anomalously high fluoride concentrations in the North Atlantic. Deep-Sea Research, 12, 219–220.', group: 'constants' },
  { key: 'Hansson 1973b', citation: 'Hansson, I. (1973). A new set of pH-scales and standard buffers for sea water. Deep-Sea Research, 20, 479–491.', group: 'constants' },
  { key: 'Dickson 1984', citation: 'Dickson, A. G. (1984). pH scales and proton-transfer reactions in saline media such as sea water. Geochimica et Cosmochimica Acta, 48, 2299–2308.', group: 'constants' },
  { key: 'Takahashi et al. 1982', citation: 'Takahashi, T., Williams, R. T., & Bos, D. L. (1982). Carbonate chemistry. In GEOSECS Pacific Expedition, Vol. 3, Hydrographic Data 1973–1974 (pp. 77–83). National Science Foundation.', group: 'constants' },
  { key: 'Tiesinga et al. 2021', citation: 'Tiesinga, E., Mohr, P. J., Newell, D. B., & Taylor, B. N. (2021). CODATA recommended values of the fundamental physical constants: 2018. Reviews of Modern Physics, 93, 025010.', group: 'constants' },
  { key: 'Millero & Poisson 1981', citation: 'Millero, F. J., & Poisson, A. (1981). International one-atmosphere equation of state of seawater. Deep-Sea Research Part A, 28, 625–629.', group: 'constants' },
  { key: 'Fofonoff & Millard 1983', citation: 'Fofonoff, N. P., & Millard, R. C. (1983). Algorithms for computation of fundamental properties of seawater. UNESCO Technical Papers in Marine Science, 44.', group: 'constants' },
  { key: 'Saunders 1990', citation: 'Saunders, P. M. (1990). The International Temperature Scale of 1990, ITS-90. WOCE Newsletter, 10, 10.', group: 'constants' },
  // methods
  { key: 'Dickson 1981', citation: 'Dickson, A. G. (1981). An exact definition of total alkalinity and a procedure for the estimation of alkalinity and total inorganic carbon from titration data. Deep-Sea Research Part A, 28, 609–623.', group: 'methods' },
  { key: 'DOE 1994', citation: 'DOE (1994). Handbook of methods for the analysis of the various parameters of the carbon dioxide system in sea water, version 2 (A. G. Dickson & C. Goyet, Eds.). ORNL/CDIAC-74.', group: 'methods' },
  { key: 'Dickson et al. 2007', citation: 'Dickson, A. G., Sabine, C. L., & Christian, J. R. (Eds.) (2007). Guide to best practices for ocean CO₂ measurements. PICES Special Publication 3.', group: 'methods' },
  { key: 'Zeebe & Wolf-Gladrow 2001', citation: 'Zeebe, R. E., & Wolf-Gladrow, D. (2001). CO₂ in Seawater: Equilibrium, Kinetics, Isotopes. Elsevier Oceanography Series 65.', group: 'methods' },
  { key: 'Lewis & Wallace 1998', citation: 'Lewis, E., & Wallace, D. W. R. (1998). Program developed for CO₂ system calculations. ORNL/CDIAC-105.', group: 'methods' },
  { key: 'van Heuven et al. 2011', citation: 'van Heuven, S., Pierrot, D., Rae, J. W. B., Lewis, E., & Wallace, D. W. R. (2011). MATLAB program developed for CO₂ system calculations. ORNL/CDIAC-105b.', group: 'methods' },
  { key: 'seacarb', citation: 'seacarb: Seawater Carbonate Chemistry. R package on CRAN; version 3.4.3 (R 4.5.0) is the reference used for validation and for the synthesis [C] values (docs/VALIDATION.md).', group: 'methods' },
  { key: 'Humphreys et al. 2022', citation: 'Humphreys, M. P., Lewis, E. R., Sharp, J. D., & Pierrot, D. (2022). PyCO2SYS v1.8: marine carbonate system calculations in Python. Geoscientific Model Development, 15, 15–43.', group: 'methods' },
  { key: 'Orr et al. 2018', citation: 'Orr, J. C., Epitalon, J.-M., Dickson, A. G., & Gattuso, J.-P. (2018). Routine uncertainty propagation for the marine carbon dioxide system. Marine Chemistry, 207, 84–107.', group: 'methods' },
  { key: 'Munhoven 2013', citation: 'Munhoven, G. (2013). Mathematics of the total alkalinity–pH equation – pathway to robust and universal solution algorithms: the SolveSAPHE package v1.0.1. Geoscientific Model Development, 6, 1367–1388.', group: 'methods' },
  { key: 'Revelle & Suess 1957', citation: 'Revelle, R., & Suess, H. E. (1957). Carbon dioxide exchange between atmosphere and ocean and the question of an increase of atmospheric CO₂ during the past decades. Tellus, 9, 18–27.', group: 'methods' },
  { key: 'Egleston et al. 2010', citation: 'Egleston, E. S., Sabine, C. L., & Morel, F. M. M. (2010). Revelle revisited: buffer factors that quantify the response of ocean chemistry to changes in DIC and alkalinity. Global Biogeochemical Cycles, 24, GB1002.', group: 'methods' },
  { key: 'Álvarez et al. 2014', citation: 'Álvarez, M., Sanleón-Bartolomé, H., Tanhua, T., Mintrop, L., Luchetta, A., Cantoni, C., Schroeder, K., & Civitarese, G. (2014). The CO₂ system in the Mediterranean Sea: a basin wide perspective. Ocean Science, 10, 69–92.', group: 'methods' },
  { key: 'Frankignoulle et al. 1994', citation: 'Frankignoulle, M., Canon, C., & Gattuso, J.-P. (1994). Marine calcification as a source of carbon dioxide: positive feedback of increasing atmospheric CO₂. Limnology and Oceanography, 39, 458–462.', group: 'methods' },
  { key: 'Humphreys et al. 2018', citation: 'Humphreys, M. P., Daniels, C. J., Wolf-Gladrow, D. A., Tyrrell, T., & Achterberg, E. P. (2018). On the influence of marine biogeochemical processes over CO₂ exchange between the atmosphere and ocean. Marine Chemistry, 199, 1–11.', group: 'methods' },
  { key: 'Ware et al. 1992', citation: 'Ware, J. R., Smith, S. V., & Reaka-Kudla, M. L. (1992). Coral reefs: sources or sinks of atmospheric CO₂? Coral Reefs, 11, 127–130.', group: 'methods' },
  // gas exchange (the parameterisations themselves are imported below)
  { key: 'Garcia & Gordon 1992', citation: 'Garcia, H. E., & Gordon, L. I. (1992). Oxygen solubility in seawater: better fitting equations. Limnology and Oceanography, 37, 1307–1312.', group: 'gas' },
  { key: 'Benson & Krause 1984', citation: 'Benson, B. B., & Krause, D. (1984). The concentration and isotopic fractionation of oxygen dissolved in freshwater and seawater in equilibrium with the atmosphere. Limnology and Oceanography, 29, 620–632.', group: 'gas' },
  { key: "O'Connor & Dobbins 1958", citation: "O'Connor, D. J., & Dobbins, W. E. (1958). Mechanism of reaeration in natural streams. Transactions of the American Society of Civil Engineers, 123, 641–684.", group: 'gas' },
  { key: 'Jones et al. 2014', citation: 'Jones, D. C., Ito, T., Takano, Y., & Hsu, W.-C. (2014). Spatial and seasonal variability of the air–sea equilibration timescale of carbon dioxide. Global Biogeochemical Cycles, 28, 1163–1178.', group: 'gas' },
  // stoichiometry
  { key: 'Wolf-Gladrow et al. 2007', citation: 'Wolf-Gladrow, D. A., Zeebe, R. E., Klaas, C., Körtzinger, A., & Dickson, A. G. (2007). Total alkalinity: the explicit conservative expression and its application to biogeochemical processes. Marine Chemistry, 106, 287–300.', group: 'biogeochemistry' },
  { key: 'Redfield et al. 1963', citation: 'Redfield, A. C., Ketchum, B. H., & Richards, F. A. (1963). The influence of organisms on the composition of sea-water. In M. N. Hill (Ed.), The Sea (Vol. 2, pp. 26–77). Wiley.', group: 'biogeochemistry' },
  { key: 'Froelich et al. 1979', citation: 'Froelich, P. N., Klinkhammer, G. P., Bender, M. L., Luedtke, N. A., Heath, G. R., Cullen, D., Dauphin, P., Hammond, D., Hartman, B., & Maynard, V. (1979). Early oxidation of organic matter in pelagic sediments of the eastern equatorial Atlantic: suboxic diagenesis. Geochimica et Cosmochimica Acta, 43, 1075–1090.', group: 'biogeochemistry' },
  { key: 'Atkinson & Smith 1983', citation: 'Atkinson, M. J., & Smith, S. V. (1983). C:N:P ratios of benthic marine plants. Limnology and Oceanography, 28, 568–574.', group: 'biogeochemistry' },
  { key: 'Anderson 1995', citation: 'Anderson, L. A. (1995). On the hydrogen and oxygen content of marine phytoplankton. Deep-Sea Research I, 42, 1675–1680.', group: 'biogeochemistry' },
];

/** References attached to the engine options and gas-transfer parameterisations (imported metadata). */
export function importedReferences(): BibEntry[] {
  const out: BibEntry[] = [];
  const add = (key: string, citation: string, group: BibGroup, usedFor?: string) => out.push({ key, citation, group, usedFor });
  for (const [id, info] of Object.entries(K1K2_INFO)) add(info.short, info.reference, 'constants', `K1, K2 option “${id}”`);
  for (const [id, info] of Object.entries(KSO4_INFO)) add(info.short, info.reference, 'constants', `KSO4 option “${id}”`);
  for (const [id, info] of Object.entries(KF_INFO)) add(info.short, info.reference, 'constants', `KF option “${id}”`);
  for (const [id, info] of Object.entries(BORON_INFO)) add(info.short, info.reference, 'constants', `total boron option “${id}”`);
  for (const m of Object.values(GAS_TRANSFER_METHODS)) {
    if (m.id === 'fixed') continue;
    add(m.label, m.reference, 'gas', `gas-transfer option “${m.id}”`);
  }
  return out;
}

/** The full bibliography, de-duplicated on the citation text (the first entry wins; usage notes are merged). */
export function buildBibliography(): BibEntry[] {
  const all = [...CORPUS, ...TEAM_DOCS, ...METHOD_REFERENCES, ...importedReferences()];
  const seen = new Map<string, BibEntry>();
  for (const e of all) {
    const k = normalizeForSearch(e.citation).replace(/\s+/g, ' ').trim();
    const prev = seen.get(k);
    if (!prev) seen.set(k, { ...e });
    else if (e.usedFor && !(prev.usedFor ?? '').includes(e.usedFor)) prev.usedFor = prev.usedFor ? `${prev.usedFor}; ${e.usedFor}` : e.usedFor;
  }
  return Array.from(seen.values());
}

export function filterBibliography(entries: readonly BibEntry[], query: string): BibEntry[] {
  return entries.filter((e) => matchesQuery(query, [e.key, e.citation, e.doi ?? '', e.usedFor ?? '', e.pages ?? '', BIB_GROUP_LABEL[e.group]]));
}
