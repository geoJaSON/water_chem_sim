/**
 * Static reference content of the Science tab: the fixed formulations used by the engine (with their primary
 * references, transcribed from the engine source comments), the information-only items of synthesis A1, the ledger
 * of synthesis B6 / docs/REEF_MODEL.md, Halloran's horizons and minimum MRV set, counterfactuals, and the inputs that
 * are MISSING from the literature corpus (synthesis C, H-B). No live computed numbers live here (the one fixed example,
 * the mixing case in BOOKKEEPING_RULES, was cross-checked with PyCO2SYS 1.8.3.4 and the Process lab). Pure TS (no DOM).
 */

export interface Formulation {
  quantity: string;
  formulation: string;
  reference: string;
}

/** Formulations that are not user options (src/engine/constants/*.ts, buffers.ts, density.ts, solve.ts). */
export const ENGINE_FORMULATIONS: readonly Formulation[] = [
  {
    quantity: 'K₀ (CO₂ solubility)',
    formulation: 'Weiss (1974) eq. 12, mol kg⁻¹ atm⁻¹ coefficients of Table I; not pressure-corrected (PyCO2SYS default).',
    reference: 'Weiss 1974',
  },
  {
    quantity: 'Fugacity factor fCO₂/pCO₂',
    formulation: 'Weiss (1974) eqs. 5–9: virial coefficient B and cross-virial δ, at 1 atm total pressure; the (1 − xCO₂)² term is neglected, as in CO2SYS.',
    reference: 'Weiss 1974',
  },
  {
    quantity: 'Water vapour pressure (xCO₂ ↔ pCO₂)',
    formulation: 'Weiss & Price (1980) eq. 10; xCO₂ = pCO₂/(P − pH₂O).',
    reference: 'Weiss & Price 1980',
  },
  {
    quantity: 'K_B (boric acid)',
    formulation: 'Dickson (1990b) eq. 23, total scale.',
    reference: 'Dickson 1990b',
  },
  {
    quantity: 'K_W (water)',
    formulation: 'Millero (1995), seawater; Millero (1979) pure water for the freshwater option.',
    reference: 'Millero 1995; Millero 1979',
  },
  {
    quantity: 'K_P1, K_P2, K_P3, K_Si',
    formulation: 'Yao & Millero (1995).',
    reference: 'Yao & Millero 1995',
  },
  {
    quantity: 'K_NH4',
    formulation: 'Clegg & Whitfield (1995) eq. 18, total scale.',
    reference: 'Clegg & Whitfield 1995',
  },
  {
    quantity: 'K_H2S',
    formulation: 'Millero, Plese & Fernandez (1988) as given by Yao & Millero (1995), treated as total scale (CO2SYS v1.21 / PyCO2SYS convention).',
    reference: 'Millero et al. 1988; Yao & Millero 1995',
  },
  {
    quantity: 'K*sp calcite and aragonite',
    formulation: 'Mucci (1983); pressure correction of Ingle (1975) via Millero (1979, 1995); aragonite ΔV = calcite ΔV + 2.8 cm³ mol⁻¹.',
    reference: 'Mucci 1983; Ingle 1975; Millero 1995',
  },
  {
    quantity: 'Total calcium, sulfate, fluoride',
    formulation: 'Proportional to salinity: Riley & Tongudai (1967), Morris & Riley (1966), Riley (1965). Total boron is an option.',
    reference: 'Riley & Tongudai 1967; Morris & Riley 1966; Riley 1965',
  },
  {
    quantity: 'Pressure corrections',
    formulation: 'Millero (1995) Table 9 and eqs. 90–92 with the CO2SYS typo corrections; Millero (1983) for H₂S and the freshwater option; K_Si uses the boric-acid values.',
    reference: 'Millero 1995; Millero 1983',
  },
  {
    quantity: 'pH-scale conversions',
    formulation: '[H⁺]_T = [H⁺]_F(1 + S_T/K_S); [H⁺]_SWS = [H⁺]_F(1 + S_T/K_S + F_T/K_F); pH_NBS = pH_SWS − log₁₀ f_H with f_H of Takahashi et al. (1982) (approximate in seawater).',
    reference: 'Dickson 1984; Takahashi et al. 1982; Zeebe & Wolf-Gladrow 2001',
  },
  {
    quantity: 'Ionic strength; per kg of seawater',
    formulation: 'I = 19.924 S/(1000 − 1.005 S); molality × (1 − 0.001005 S).',
    reference: 'DOE 1994',
  },
  {
    quantity: 'Gas constant',
    formulation: 'R = 83.14462618 cm³ bar K⁻¹ mol⁻¹ (CODATA 2018), the PyCO2SYS ≥ 1.8 default.',
    reference: 'Tiesinga et al. 2021',
  },
  {
    quantity: 'Density',
    formulation: 'EOS-80 at 1 atm, with t68 = 1.00024 t90.',
    reference: 'Millero & Poisson 1981; Fofonoff & Millard 1983; Saunders 1990',
  },
  {
    quantity: 'Buffer factors',
    formulation:
      'Exact implicit differentiation of the full alkalinity equation: Revelle factor, Egleston γ, β, ω, isocapnic quotient Q and ψ = 2/Q − 1 (the derivatives PyCO2SYS obtains by automatic differentiation).',
    reference: 'Egleston et al. 2010; Humphreys et al. 2018; Frankignoulle et al. 1994',
  },
  {
    quantity: 'Uncertainty',
    formulation: 'First-order propagation of Orr et al. (2018) as in PyCO2SYS 1.8.3.4.',
    reference: 'Orr et al. 2018; Humphreys et al. 2022',
  },
  {
    quantity: 'O₂ solubility (box models)',
    formulation: 'Garcia & Gordon (1992) fit to the Benson & Krause (1984) data.',
    reference: 'Garcia & Gordon 1992',
  },
  {
    quantity: 'Schmidt numbers (box models)',
    formulation: 'Wanninkhof (2014) Table 1, linear in salinity between the freshwater and seawater fits (Borges et al. 2004 practice).',
    reference: 'Wanninkhof 2014; Borges et al. 2004',
  },
];

/** Things that change provenance, isotopes or internal chemistry but never move a state on the TA–DIC chart. */
export const INFORMATION_ONLY: readonly { item: string; source: string }[] = [
  { item: 'Carbonic anhydrase in the calcifying tissue.', source: 'MAR p.14–15; MOO p.8' },
  {
    item: 'Proton routes out of the calcifying fluid (H⁺-ATPase into mantle cells; CA converting HCO₃⁻ to CO₂ that diffuses into the medium or mantle tissue; NH₃ buffering). These are internal steps; at steady state the acid leaves the animal (mass balance).',
    source: 'MAR p.14 [j.1111] (routes); synthesis F6 (mass balance)',
  },
  {
    item: 'The share of metabolic carbon in shell: typically <10 %, up to 37 %, and 45–61 % in clams after multigenerational acidification (PER p.4); 10–30 % (WAL p.896 [3]). It changes provenance and isotopes, not the external vector.',
    source: 'PER p.4, p.12–13 App. B; WAL p.896',
  },
  {
    item: 'Phosphate adsorption on CaCO₃: a nutrient question, not part of the carbonate balance.',
    source: 'POM p.9–10 [10–11]',
  },
];

export interface LedgerRow {
  id: string;
  name: string;
  meaning: string;
  notes: string;
  kind: 'stock' | 'atmosphere' | 'state' | 'comparison';
}

/** Ledgers reported for every run (synthesis B6; docs/REEF_MODEL.md §1). */
export const LEDGER: readonly LedgerRow[] = [
  {
    id: 'L1',
    name: 'Carbon stored',
    meaning: 'CaCO₃ in shell and buried shell, buried organic carbon, harvested tissue, captured gas.',
    notes: 'Stocks in mol C. Never a removal from the atmosphere in themselves (HES p.1185 [7]; ext:ecosystem D1).',
    kind: 'stock',
  },
  { id: 'L2', name: 'Box anomaly now', meaning: 'DIC and TA anomaly of the box at the current time.', notes: 'A state, not a flux.', kind: 'state' },
  {
    id: 'L3',
    name: 'Realised locally',
    meaning: 'Air–sea flux integrated to date inside the box.',
    notes: 'The part of L4 that has happened in the box.',
    kind: 'atmosphere',
  },
  {
    id: 'L4',
    name: 'Committed',
    meaning: 'Exchange with the air once all perturbed water has re-equilibrated.',
    notes: 'Linear form F_out = ΔDIC − β·ΔTA, or a full re-solve for large perturbations.',
    kind: 'atmosphere',
  },
  {
    id: 'L5',
    name: 'Exported unequilibrated',
    meaning: 'Committed exchange carried out of the box by flushing before it happened.',
    notes: 'Valued with the receiving water’s β at its final state. L5b is the part realised downstream within the horizon.',
    kind: 'atmosphere',
  },
  {
    id: 'L6',
    name: 'Deferred',
    meaning: 'The exported remainder not realised within the horizon (subducted or still in transit).',
    notes: 'Can be hundreds of years in some situations (HAL p.5); 0 by default for shallow estuaries (ext:biomineralization D3).',
    kind: 'atmosphere',
  },
  {
    id: 'L7',
    name: 'Durable',
    meaning:
      'Buried organic carbon after the counterfactual fraction f_cf and decay, plus alkalinity from anaerobic pathways whose reduced products stay buried, minus ψ-weighted net calcification, plus or minus shell-fate terms.',
    notes: 'Only effects that persist over the accounting horizon (ext:bivalve_debate D1 (vi)).',
    kind: 'atmosphere',
  },
  {
    id: 'L8',
    name: 'Incremental',
    meaning: 'Flux of the scenario minus the no-reef counterfactual run under identical forcing (the “digital twin”).',
    notes: 'Required because ambient Shinnecock water was already a CO₂ source: every control sample had pCO₂ ≥ 445 µatm (T23 Table 5).',
    kind: 'comparison',
  },
];

/** Halloran et al. (2025) reporting horizons (HAL p.7); qualitative, no fixed durations are given. */
export const HALLORAN_HORIZONS: readonly { label: string; meaning: string }[] = [
  { label: 'Days–weeks', meaning: 'Local dynamics dominate the exchange.' },
  { label: 'Months', meaning: 'Vertical movement of the water matters.' },
  { label: 'Years', meaning: 'It is “reasonable to assume” that equilibration is complete.' },
];

/** Neutral time markers drawn on the pulse chart (not values from Halloran et al.). */
export const TIME_MARKERS: readonly { label: string; days: number }[] = [
  { label: '1 week', days: 7 },
  { label: '1 month', days: 30 },
  { label: '1 year', days: 365.25 },
];

/** Halloran's minimum MRV set (HAL p.7), mirrored by the reef module. */
export const HALLORAN_MRV: readonly string[] = [
  'Continuous high-quality measurement of two of DIC, TA, pCO₂ and pH, plus T and S; caution with pH or pCO₂, whose uncertainty can exceed the perturbation.',
  'A high-fidelity coupled physical–biogeochemical model run to an agreed removal threshold.',
  'Near-field verification, especially of the initial dilution.',
  'Periodic repetition.',
  'Uncertainty large enough to discount credits.',
  'Independent oversight.',
];

export const BOOKKEEPING_RULES: readonly { rule: string; source: string }[] = [
  {
    rule: 'Mixing conserves DIC deficit × mass exactly only when the end-members have the same TA, T and S (e.g. DOCCS outflow diluted into its own ambient water). Mixing waters of different TA, T or S creates or removes disequilibrium by itself because DIC_eq is non-linear (a 50:50 mix of two air-equilibrated waters at 20 °C, S 30/TA 2100 and S 0/TA 500, commits an uptake of ≈ 36 µmol per kg of mixture at 425 ppm). β at the final mixed state sets the realised ψ.',
    source: 'Synthesis B6 rule 1; ext:cdr_mrv D1; mixing example checked with PyCO2SYS and the Process lab',
  },
  {
    rule: 'Release and uptake are treated symmetrically: a small measured local flux does not contradict a larger committed exchange, which is displaced downstream, not cancelled.',
    source: 'HAL p.2, p.5; ext:cdr_mrv D4',
  },
  {
    rule: 'Unequilibrated water crossing a boundary (project, EEZ) raises the question of who reports the flux.',
    source: 'HAL p.6, p.8',
  },
  {
    rule: 'Halloran’s framework is abiotic in scope; applying it to reefs adds organic-carbon fate, nutrient effects and non-CO₂ greenhouse gases.',
    source: 'HAL p.2; ext:cdr_mrv A7',
  },
];

export const COUNTERFACTUALS: readonly { name: string; what: string; source: string }[] = [
  {
    name: 'Control box (L8)',
    what: 'Every run is paired with a run under identical water and forcing with the reef processes off; the attributable flux is run − counterfactual.',
    source: 'HAL p.6 (“digital twin”); synthesis B6; src/models/box.ts',
  },
  {
    name: 'Counterfactual burial f_cf',
    what: 'Fraction of the organic carbon buried on the reef that would have been buried elsewhere anyway (Fodrie implicitly uses 0).',
    source: 'FOD p.2; synthesis C4',
  },
  {
    name: 'Respiration additionality f_resp',
    what: 'Fraction of bivalve respiration that would not have happened without the bivalves (0 = none additional, 1 = all).',
    source: 'MOO p.9–10; HES p.1180; synthesis C7',
  },
  {
    name: 'Shell provenance',
    what: 'Reef-formed versus imported or planted shell. Dissolving shell that formed in this system only regenerates alkalinity it removed earlier; imported shell adds new alkalinity, credited only for the part that would not have dissolved without the project (counterfactual dissolution f_cf,shell: landfill → 0, returned to the sea → 1).',
    source: 'WAL p.896; PER p.7; synthesis F14, F21, H-C 6',
  },
  {
    name: 'Baseline',
    what: 'Current degraded state, historical baseline or an alternative stable state; results should be reported for each.',
    source: 'PL03 p.304–305; synthesis H-C 1',
  },
];

/** Inputs missing from the literature corpus (synthesis H-B), each a required user input. */
export const MISSING_INPUTS: readonly { area: string; items: string }[] = [
  {
    area: 'Gas exchange',
    items:
      'Site wind records; gas-transfer velocity k at the reef (the corpus gives only the critique’s 2–5 cm h⁻¹ placeholder); O₂ solubility formulation; chemical enhancement at pH ≳ 10. (The Wanninkhof 2014 coefficients and Schmidt-number fits were missing from the corpus; the app uses the standard published forms, with the verification status shown in section 3.)',
  },
  { area: 'Shinnecock hydrodynamics', items: 'Residence time over the reef and in the bay; validated currents (the team’s SFINCS model is a candidate); per-site depths.' },
  { area: 'Seasonal water chemistry', items: 'Annual T and S cycles; any non-summer TA/DIC; nutrients (NH₄⁺, NO₃⁻, PO₄, Si) at all presets.' },
  {
    area: 'Oyster physiology',
    items: 'NH₄⁺ excretion (O:N); biodeposition rate and biodeposit C content for C. virginica reefs; adult mortality; calcification as a function of Ω, T and size.',
  },
  {
    area: 'Sediment',
    items: 'Burial efficiency; remineralisation pathway split; denitrification and sulfate-reduction rates; pyrite and FeS burial fractions; decay of organic carbon below the taphonomically active zone; counterfactual burial f_cf; the pathway mix of the counterfactual sediment (the reef model assumes aerobic remineralisation, a structural assumption rather than an input).',
  },
  {
    area: 'Shell',
    items: 'Dissolution kinetics versus Ω, pH and T; dissolution versus physical export; planted-shell mass and mineralogy at Shinnecock and the team’s sites.',
  },
  { area: 'Macroalgae', items: 'Net primary production, C:N:P and fate (Tomasetti cites Atkinson & Smith 1983 without values).' },
  { area: 'Special phases', items: 'Solubility products of amorphous CaCO₃ and brucite.' },
  {
    area: 'Supplementary material not in the corpus',
    items:
      'Tomasetti Dryad doi:10.5061/dryad.37pvmcvrq; Waldbusser Appendix A1; Unzueta SI; Chen SI; Hooper SI; He et al. 2024 SI; Sharifian SI.',
  },
  { area: 'Independent cross-check', items: 'PyCO2SYS runs of every synthesis [C] value (the engine itself is validated against PyCO2SYS and seacarb; see the Validation tab).' },
];

/** Reef parameters with evidence status MA (missing; synthesis C1–C7). */
export const MISSING_PARAMETERS: readonly { symbol: string; name: string; units: string; offered: string; source: string }[] = [
  { symbol: 'f_live', name: 'Fraction of the footprint with live-oyster structure', units: '–', offered: 'none; 1.0 is an upper bound', source: 'T23 p.4 Table 1; CRIT G4-5' },
  { symbol: 'τ_res', name: 'Bay flushing / residence time (Shinnecock)', units: 'd', offered: 'analogues only: Zhangzidao 8.45, Sanggou Bay e-fold 47.6, Chesapeake ≈280', source: 'CHEN p.6; WAL p.899' },
  { symbol: 'U₁₀, k', name: 'Wind speed and gas-transfer velocity', units: 'm s⁻¹; cm h⁻¹', offered: 'k 2–5 cm h⁻¹ placeholder', source: 'CRIT G5b-5; HE24 p.2–3' },
  { symbol: '—', name: 'Inorganic nutrients', units: 'µmol kg⁻¹', offered: 'not measured by Tomasetti', source: 'T23; CRIT G5a-12' },
  { symbol: 'ρ_NG', name: 'Density–growth correlation', units: '–', offered: '≈0.20 (SR1) to match the printed means', source: 'CRIT G4-7' },
  { symbol: 'm_s', name: 'Seasonal calcification multiplier', units: '–', offered: '2 assumed by the critique', source: 'CRIT G4-3; WAL p.898; T23 p.13' },
  { symbol: 'm', name: 'Adult mortality (shell input)', units: 'yr⁻¹', offered: 'juvenile survival only', source: 'T23 p.10' },
  { symbol: 'E_N', name: 'NH₄⁺ excretion rate (O:N)', units: '–', offered: 'none', source: 'ext:biomineralization P4, D6' },
  { symbol: 'B_dep', name: 'Biodeposition (organic C to sediment)', units: 'mg C ind⁻¹ d⁻¹', offered: 'C. gigas mesocosm and Mytilus analogues only', source: 'CHEN p.5 Table 1; HE24 p.5' },
  { symbol: 'ε_bur', name: 'Burial efficiency of deposited organic C', units: '–', offered: 'qualitative only (“a small fraction”)', source: 'PER p.7' },
  { symbol: 'f_cf', name: 'Counterfactual burial elsewhere', units: '–', offered: 'Fodrie implicitly 0', source: 'FOD p.2' },
  { symbol: 'f_aer, f_den, f_SR', name: 'Remineralisation pathway split', units: '–', offered: 'none', source: 'synthesis C4' },
  { symbol: 'D_N', name: 'Denitrification rate and nitrate source', units: 'mmol N m⁻² d⁻¹', offered: 'none', source: 'PL03 p.299; PER p.7' },
  { symbol: 'SRR', name: 'Sulfate-reduction rate', units: 'mmol S m⁻² d⁻¹', offered: 'none (Unzueta: assimilatory genes only)', source: 'ext:biomineralization B4' },
  { symbol: 'f_pyr', name: 'Fraction of reduced S permanently buried', units: '–', offered: 'none', source: 'synthesis C4' },
  { symbol: '—', name: 'Dissolution dependence on Ω, pH, T', units: '–', offered: 'none (Waldbusser et al. 2011a not in the corpus)', source: 'ext:reef_carbon B6' },
  { symbol: 'f_diss', name: 'Dissolution versus physical export of lost shell', units: '–', offered: 'none', source: 'ext:reef_carbon A7.3, B6' },
  { symbol: 'C_cultch', name: 'Planted-shell mass at Shinnecock', units: 'Mg C ha⁻¹', offered: 'Fodrie mounds 102.8 (bottom 15 cm); Shinnecock not reported', source: 'FOD p.6; T23 p.3' },
  {
    symbol: 'f_cf,shell',
    name: 'Counterfactual dissolution of imported shell (what would have happened to it otherwise)',
    units: '–',
    offered: 'none; landfill → 0, returned to the sea → 1',
    source: 'PER p.7; synthesis F21(b), H-C 6',
  },
  {
    symbol: 'L_core',
    name: 'Shell lost behind the net inorganic change (core mode); new shell retained G_core = B_inorg + L_core',
    units: 'Mg C ha⁻¹ yr⁻¹',
    offered: 'none; cores give only the net change (FOD p.3, p.6); range 0–7.05 [D] (ext:reef_carbon D3)',
    source: 'FOD p.2, p.3, p.6; WAL p.896; synthesis C6',
  },
  { symbol: 'P_mac; r_N, r_P', name: 'Macroalgal NPP and C:N:P', units: 'mol C m⁻² d⁻¹; –', offered: 'none', source: 'T23 p.5' },
  { symbol: 'f_resp', name: 'Respiration additionality', units: '–', offered: 'none', source: 'MOO p.9–10; HES p.1180' },
];

/** Evidence status and provenance tags used throughout (synthesis §0.2). */
export const TAGS: readonly { tag: string; meaning: string }[] = [
  { tag: '[P]', meaning: 'Printed in the source (text, table or equation).' },
  { tag: '[F]', meaning: 'Read from a figure; approximate.' },
  { tag: '[R]', meaning: 'Raw data archived by the authors (e.g. Fodrie et al. 2017 on Dryad); exact.' },
  { tag: '[D]', meaning: 'Derived by an extractor from printed numbers.' },
  { tag: '[C]', meaning: 'Computed in the synthesis with seacarb; this tab recomputes such values live with the engine.' },
  { tag: '[S]', meaning: 'Standard stoichiometry from element and charge balance.' },
  { tag: '[A]', meaning: 'An assumption, stated as such.' },
  { tag: 'MISSING', meaning: 'No source in the corpus; must be an explicit user input.' },
  { tag: 'WS / SS / MA', meaning: 'Evidence status: well supported / single study or analogue / missing.' },
];
