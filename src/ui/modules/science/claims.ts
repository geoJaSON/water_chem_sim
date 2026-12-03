/**
 * Claims to test (docs/SCIENCE_SYNTHESIS.md section F1, claims F1–F25), written neutrally in this project's own words.
 * Each claim names who makes it (document + page, or says that no corpus document states it in that form), the
 * simulator test, what would support or refute it and the current state of evidence in the corpus. Signed ψ follows
 * the app convention (+ = CO₂ into the water): formation is −ψ (a release), dissolution +ψ (an uptake). Numbers that the simulator can compute are inserted live from LiveFacts
 * (facts.ts); numbers printed by a source are quoted with their page. Pure TS (no DOM).
 *
 * Source keys (T23, PER, FOD, CRIT, TW1 …) are those of synthesis §0.1; "ext:xxx §y" points to the extraction file
 * docs/literature/xxx.md.
 */
import { formatNumber } from '../../lib/format';
import type { LiveFacts } from './facts';
import { matchesQuery } from './search';

export type ClaimSide = 'sink' | 'source' | 'method';
export type ClaimVerdict = 'unsupported' | 'inaccurate' | 'open' | 'mixed';

export const SIDE_LABEL: Readonly<Record<ClaimSide, string>> = {
  sink: 'Argues for a sink or an offset',
  source: 'Argues for a source, or against a sink',
  method: 'Method or inference used by either side',
};

export const VERDICT_LABEL: Readonly<Record<ClaimVerdict, string>> = {
  unsupported: 'Not supported as stated',
  inaccurate: 'Direction right; size, timing or reasoning off',
  open: 'Open: decisive inputs missing',
  mixed: 'Mixed: depends on the setting',
};

type Text = string | ((f: LiveFacts) => string);

export interface ClaimLink {
  /** "#reef" (a tab), or "sci-…" (a section of this tab) */
  href: string;
  label: string;
}

export interface Claim {
  id: string;
  claim: string;
  who: string;
  side: ClaimSide;
  verdict: ClaimVerdict;
  /** the synthesis' one-line status, in our words */
  status: string;
  test: string;
  supports: Text;
  refutes: Text;
  evidence: Text;
  links: ClaimLink[];
  /** synthesis sections behind the row */
  synthesis: string;
}

export interface ResolvedClaim extends Omit<Claim, 'supports' | 'refutes' | 'evidence'> {
  supports: string;
  refutes: string;
  evidence: string;
}

const n = (v: number, d: number) => formatNumber(v, { decimals: d });
const pct = (v: number, d = 0) => `${formatNumber(v * 100, { decimals: d })} %`;
const range = (a: number, b: number, d: number) => `${n(a, d)}–${n(b, d)}`;

const TAB = {
  carbonate: { href: '#carbonate', label: 'Carbonate system tab' },
  processLab: { href: '#process-lab', label: 'Process lab tab' },
  time: { href: '#time-exchange', label: 'Time & exchange tab' },
  reef: { href: '#reef', label: 'Reef model tab' },
  validation: { href: '#validation', label: 'Validation tab' },
};

export const CLAIMS: readonly Claim[] = [
  {
    id: 'F1',
    claim: 'Carbon in shell carbonate is atmospheric CO₂ that has been sequestered.',
    who: 'Moore et al. 2023 (MOO p.1, 6–7, 9); Peterson & Lipcius 2003 (PL03 p.299 item 6); He et al. 2024 (HE24 p.2, Fig. 3); Chen et al. 2025 (CHEN p.1, p.6); He, Zhu & Yan 2025 (HE25 component ④).',
    side: 'sink',
    verdict: 'unsupported',
    status: 'Not supported as removal from the atmosphere; the carbon is stored.',
    test: 'Calcification vector (synthesis A1 P1) and the stored-carbon ledger L1 next to the atmospheric ledgers L4 and L7, at the water state where re-equilibration happens.',
    supports:
      'The committed exchange of P1 at the equilibration state is an uptake (ψ ≤ 0), or an external alkalinity source (silicate weathering, ZEE p.150 Eq. 3; added hydroxide) is shown to supply the 2 mol TA per mol CaCO₃.',
    refutes: 'ψ > 0: precipitation commits a release of ψ mol CO₂ per mol CaCO₃ once the water re-equilibrates.',
    evidence: (f) =>
      `ψ is positive in every state evaluated here: ${range(f.psiRange.min, f.psiRange.max, 3)} (reference waters and the 27 Tomasetti samples). The shell is a stock of carbon, not a removal. Pernet (PER p.4), Zeebe (ZEE p.146), Fodrie (FOD p.2) and Waldbusser (WAL p.896) reach the same conclusion on human timescales; Zeebe notes that CaCO₃ burial removes carbon from the ocean–atmosphere system only on a million-year timescale, with silicate weathering supplying the alkalinity (ZEE p.146, p.150 Eq. 3). Halloran lists shell formation among feedbacks that consume alkalinity (HAL p.5); Moore's own foraminifera example exports protons (MOO p.3).`,
    links: [TAB.processLab, TAB.carbonate, { href: 'sci-carbonate', label: 'ψ table and chart (this tab)' }],
    synthesis: 'F1; A1 P1; A2; B6 (L1, L4, L7)',
  },
  {
    id: 'F2',
    claim: 'Calcification releases 1 mol CO₂ per mol CaCO₃ (the reaction read literally).',
    who: 'Pomar et al. 2022 (POM p.9 [10]: the second bicarbonate is released “into the environment as CO₂”); the reaction as printed in PER p.2 Eq. 5 and HE24 p.2, which both give a smaller release on the same page (PER p.2 “<1 mole”; HE24 p.2 0.6 mol).',
    side: 'source',
    verdict: 'inaccurate',
    status: 'Overstated: the release is ψ < 1 mol per mol.',
    test: 'ψ at the equilibration state (Carbonate system tab; this tab §1); closed versus re-equilibrated end states (Process lab).',
    supports: 'ψ → 1 at the site’s equilibration state, which is possible only in poorly buffered, high-pCO₂ water.',
    refutes: 'ψ < 1.',
    evidence: (f) =>
      `ψ < 1 in every state computed here, from ${n(f.psiRange.min, 3)} (${f.psiRange.minLabel}) to ${n(f.psiRange.max, 3)} (${f.psiRange.maxLabel}). Taking 1 mol per mol overstates the committed release by a factor 1/ψ = ${range(1 / f.psiRange.max, 1 / f.psiRange.min, 2)}. Pernet et al. themselves state ψ < 1 (PER p.2, p.12).`,
    links: [TAB.carbonate, { href: 'sci-carbonate', label: 'ψ versus pCO₂ chart (this tab)' }],
    synthesis: 'F2; B4',
  },
  {
    id: 'F3',
    claim: 'Zeebe’s closed-system rise of ≈0.03 mol CO₂* per mol CaCO₃ measures calcification’s effect on atmospheric CO₂.',
    who: 'A possible reading of Zeebe 2012 (ZEE p.146); the figure is quoted in the team write-up TW1 §1.1.4, which does not draw this conclusion.',
    side: 'sink',
    verdict: 'unsupported',
    status: 'Different quantities: 0.03 is dissolved CO₂* before gas exchange; the CO₂ released is ψ.',
    test: 'Closed-system rise in [CO₂*] per mol CaCO₃ next to ψ at the same state (this tab §1; synthesis E12).',
    supports: 'Nothing: the two numbers answer different questions.',
    refutes: 'ψ much larger than the closed-system rise at the same state.',
    evidence: (f) =>
      `At Zeebe's p.146 state (DIC 2000 µmol kg⁻¹, pH_T 8.2, 15 °C, S 35) the closed-system rise is ${n(f.zeebe146.co2Rise, 4)} mol CO₂* per mol CaCO₃ and ψ is ${n(f.zeebe146.psi, 3)}, about ${n(f.zeebe146.ratio, 0)} times larger. The 0.03 describes dissolved CO₂ before any gas exchange; the same page explains that CaCO₃ production raises atmospheric CO₂ (the carbonate counter-pump, ZEE p.146). TW1 §1.1.4 quotes the 0.03 and the counter-pump sentence, but not Zeebe’s preceding sentence that CaCO₃ production tends to increase atmospheric CO₂.`,
    links: [TAB.processLab, { href: 'sci-carbonate', label: 'closed-system column (this tab)' }],
    synthesis: 'F3; E12; H7',
  },
  {
    id: 'F4',
    claim: 'ψ = 0.6 can be used as a fixed constant.',
    who: 'Fodrie et al. 2017 (FOD p.3, after Ware et al. 1992, coral reefs); He et al. 2024 (HE24 p.2).',
    side: 'method',
    verdict: 'inaccurate',
    status: '0.6 sits at the low end of computed values; compute ψ instead.',
    test: 'ψ computed for the site water at its equilibration state (this tab §1); Reef model Monte Carlo with ψ recomputed in every draw.',
    supports: 'The site’s computed ψ is close to 0.6.',
    refutes: 'The site’s computed ψ differs materially from 0.6.',
    evidence: (f) => {
      const r = Object.fromEntries(f.fodrie.rows.map((x) => [x.setting.id, x]));
      return `Grid of estuarine waters at the air pCO₂ (S 15–35, TA 1500–2300 µmol kg⁻¹, 5–25 °C; ${f.grid.constantsLabel}): ψ ${range(f.grid.min, f.grid.max, 2)}. Shinnecock control water: ${n(f.fodrie.psiSiteWarm, 3)} at its summer mean temperature, ${n(f.fodrie.psiSiteCold, 3)} at 5 °C. Fodrie's F = ψ·B_inorg − B_org (Fodrie sign: + = source) with ψ = ${n(f.fodrie.psiSiteWarm, 3)}: intertidal ${n(r.intertidal.fAtSiteWarm, 2)} (${n(r.intertidal.fAtFodriePsi, 2)} at ψ 0.6), subtidal ${n(r.subtidal.fAtSiteWarm, 2)}, fringing ${n(r.fringing.fAtSiteWarm, 2)} Mg C ha⁻¹ yr⁻¹. A larger ψ enlarges the intertidal source and slightly deepens the subtidal and fringing sinks, whose net inorganic change is a loss credited as dissolution.`;
    },
    links: [TAB.reef, { href: 'sci-carbonate', label: 'ψ table (this tab)' }],
    synthesis: 'F4; B4; D2; H8',
  },
  {
    id: 'F5',
    claim: 'Calcification CO₂ goes to the air at the same time as calcification.',
    who: 'He et al. 2024 (HE24 p.2: “simultaneously releasing 0.6 mol of CO₂ into the atmosphere”).',
    side: 'source',
    verdict: 'inaccurate',
    status: 'Direction right; timing overstated.',
    test: 'Calcification pulse in a flushed box: realised versus exported exchange (Time & exchange tab; this tab §3).',
    supports: 'τ_eq short compared with the period being accounted and with τ_res, so the release follows calcification at once and happens in the box.',
    refutes: 'τ_eq of weeks or longer: the release lags calcification, and water flushed sooner (τ_eq comparable to or longer than τ_res) releases it downstream.',
    evidence: (f) =>
      `pCO₂ rises at once, but the gas leaves on the equilibration time scale: τ_eq = ${range(f.tau.low, f.tau.high, 0)} d for Shinnecock-type water at h = ${n(f.transit.depth, 1)} m and the k range set in this tab. Water flushed sooner carries its excess downstream, where the release still happens (HAL p.2, p.5): it is displaced in space and time, not cancelled. Pernet et al. call the emission “immediate” but put air–sea equilibration at weeks to years (PER p.4), as computed here.`,
    links: [TAB.time, { href: 'sci-airsea', label: 'pulse partition (this tab)' }],
    synthesis: 'F5; B3; B5',
  },
  {
    id: 'F6',
    claim:
      'Oyster control of its calcifying fluid (pH regulation, carbonic anhydrase, urease, microbial N and S metabolism, metabolic CO₂) offsets the external TA:DIC change, so the oyster behaves like a buffered or treated system.',
    who: 'TW1 (discussion of Pernet Point 1); TW2 items 1, 3, 4; Moore et al. 2023 (MOO p.2–3, p.8).',
    side: 'sink',
    verdict: 'unsupported',
    status: 'No corpus source documents such a pathway.',
    test: 'The calcification vector is the same for every internal route (Process lab; synthesis unit test E17a).',
    supports:
      'A mass-balanced pathway that keeps the 2 acid equivalents per CaCO₃ out of the external water permanently over the averaging period, or export of alkalinity beyond the N-excretion term (A1 P17).',
    refutes: 'The animal is at steady state over the averaging period, so the acid it generates must leave it.',
    evidence:
      'Internal fluid pools are 5–6 orders of magnitude smaller than the shell they would have to buffer (ext:biomineralization §0.5). Marin lists the routes for the calcification proton: uptake into mantle cells by H⁺-ATPases, conversion to CO₂ by carbonic anhydrase that diffuses into the medium or into mantle tissue, and NH₃ neutralisation (MAR p.14 [j.1111]). None stores acid permanently, so at steady state the acid must leave the animal (mass balance, synthesis F6; Marin does not state this). Unzueta et al. measured calcifying-fluid CO₂ above seawater values, so CO₂ diffuses out; that study reports gene expression, not fluxes, and only assimilatory sulfate reduction (UNZ; ext:biomineralization B4, B7).',
    links: [TAB.processLab],
    synthesis: 'F6; A1 notes; H15',
  },
  {
    id: 'F7',
    claim:
      '"Minor Point": accompanying processes shift the net ΔTA:ΔDIC from 2:1 toward 1:1, which lowers pCO₂ and draws CO₂ down, making the reef a net sink.',
    who: 'Team note TW3.',
    side: 'sink',
    verdict: 'open',
    status:
      'Chemistry partly right (threshold s, not 1); the outcome depends on permanent, additional offset rates (organic-C burial, pyrite burial, denitrification of external nitrate) that the corpus does not give for these sites.',
    test: 'Break-even table and finite-step example (this tab §6, Minor Point).',
    supports: 'Flow-aware, full-year reef − counterfactual vectors shallower than s, plus a measured, permanent, additional offset at least as large as the break-even.',
    refutes:
      'Measured net vectors at or steeper than s, or measured permanent offsets (dated organic-carbon burial, pyrite or AVS accumulation, external-nitrate N₂ flux) below the break-even. Without such measurements the Minor Point is unverified (neither supported nor refuted).',
    evidence: (f) => {
      const be = Object.fromEntries(f.breakEven.map((b) => [b.id, b.breakEven]));
      return `The pCO₂-neutral slope at the selected equilibration state is s = ${n(f.eq.s, 3)}, not 1; a 1:1 net vector already commits a small uptake. Shifting the vector needs real vectors: per mol CaCO₃, ${n(be['organic-neutral'], 2)} mol organic C kept out of the water (C only), ${n(be.pyrite, 2)} mol S buried as pyrite, or ${n(be.denitrification, 2)} mol external nitrate denitrified. The only reef dataset (Tomasetti) has a mean reef − control ratio ΔTA/ΔDIC = ${n(f.t23.ratio, 1)}, steeper than s.`;
    },
    links: [{ href: 'sci-minor-point', label: 'Minor Point answer (this tab)' }, TAB.processLab],
    synthesis: 'F7; F2 box',
  },
  {
    id: 'F8',
    claim: 'Oyster calcification is analogous to electrochemical carbonate precipitation followed by alkalinity treatment.',
    who: 'TW2 item 1; TW1; the question in TW3.',
    side: 'sink',
    verdict: 'unsupported',
    status: 'Equivalent only to the case in which the acid is returned to the sea.',
    test: 'Base-assisted precipitation with the acid-fate switch (Process lab; synthesis D6 cases); this tab §6.',
    supports: 'An oyster pathway that keeps its acid permanently isolated from the ocean–atmosphere system.',
    refutes: 'The acid ends up in the same water.',
    evidence: (f) =>
      `With the acid returned, the whole system is ordinary precipitation and commits a release of ψ per mol (${n(f.sharifian.psi, 3)} for L4 water; ${n(-f.sharifian.cases[3].uptakeReturned, 2)} mM for Sharifian case 4). The electrochemical route removes CO₂ only when its acid is permanently isolated (HAL p.4). Marin’s proton routes (MAR p.14 [j.1111]) are internal steps; at steady state the calcification acid must still leave the animal (mass balance).`,
    links: [{ href: 'sci-electrochem', label: 'Electrochemical comparison (this tab)' }, TAB.processLab],
    synthesis: 'F8; F3 box; D6',
  },
  {
    id: 'F9',
    claim:
      'Building shell partly from metabolic CO₂ (typically <10 %, up to 37 %, 45–61 % in some clams; "reabsorbs up to 30 %") reduces the CO₂ released.',
    who: 'TW2 item 6, using values from PER p.4 and WAL p.896.',
    side: 'sink',
    verdict: 'unsupported',
    status: 'Not an offset: the external vector does not change.',
    test: 'Precipitation plus respiration summed, versus precipitation with the respired carbon returned to the water (Process lab; E17a).',
    supports: 'Never in the external budget.',
    refutes: 'The two summed vectors are identical.',
    evidence: 'The carbon source changes isotopes and provenance, not the external vector (PER p.12–13 App. B; ext:biomineralization §0.4).',
    links: [TAB.processLab],
    synthesis: 'F9; A1 information-only items',
  },
  {
    id: 'F10',
    claim: 'Bivalve respiration is a net CO₂ emission (PER p.7–8), versus respiration is irrelevant to the budget (MOO p.9–10).',
    who: 'Pernet et al. 2025 (PER p.7–8: life-cycle and organism budgets) and Moore et al. 2023 (MOO p.9–10).',
    side: 'method',
    verdict: 'open',
    status: 'Unresolved: the counterfactual was not measured by either side.',
    test: 'Counterfactual respiration fraction f_resp in the Reef model (synthesis C7).',
    supports:
      'Emission view: the filtered organic matter would otherwise have been buried or exported (f_resp → 1). Irrelevance view: it would have been respired inside the boundary anyway (f_resp → 0).',
    refutes: 'Measurements of the fate of the filtered organic matter without the bivalves.',
    evidence: 'Neither side measured the counterfactual (heterotroph framework of HES p.1180; ext:ecosystem D5). The model reports results for each choice of f_resp.',
    links: [TAB.reef],
    synthesis: 'F10; C7',
  },
  {
    id: 'F11',
    claim:
      'Biodeposition followed by organic-carbon burial makes reefs or farms sinks (FOD p.4–6; CHEN p.3–5; HE24; HE25 ③), versus only a small fraction is sequestered and its fate must be checked locally (PER p.7).',
    who: 'Fodrie et al. 2017 (FOD p.4–6); Chen et al. 2025 (CHEN p.3–5); He et al. 2024 (HE24); He, Zhu & Yan 2025 (HE25 ③); versus Pernet et al. 2025 (PER p.7).',
    side: 'method',
    verdict: 'open',
    status: 'Open: burial efficiency and additionality are missing.',
    test: 'Burial efficiency ε_bur, counterfactual burial f_cf, allochthonous share f_alloc and decay in the Reef model, compared with ψ × net CaCO₃.',
    supports: (f) => {
      const be = Object.fromEntries(f.breakEven.map((b) => [b.id, b.breakEven]));
      return `Additional, permanently buried organic C of at least ${n(be['organic-neutral'], 2)} (C only), ${n(be['organic-no3'], 2)} (nitrate-fuelled) or ${n(be['organic-nh4'], 2)} (ammonium-fuelled) mol per mol net CaCO₃ over the horizon (at the selected equilibration state).`;
    },
    refutes: 'Burial below break-even, not additional (f_cf → 1), or decaying within the horizon.',
    evidence:
      'Fodrie’s 0.3–2.7 Mg C ha⁻¹ yr⁻¹ is decadal accumulation including the taphonomically active zone, not burial (FOD p.4–5; ext:reef_carbon A4). Chen’s traps measure gross deposition, not burial (CHEN p.4–5). He et al. 2024 show faster label transfer with mussels, but their RC/TC rise is explained by a loss of TC (ext:ecosystem B4). Burial efficiency is MISSING in the corpus.',
    links: [TAB.reef],
    synthesis: 'F11; C4',
  },
  {
    id: 'F12',
    claim: 'Co-located primary producers take up calcification and respiration CO₂ ("coupled autotrophy"), so it never reaches the air.',
    who: 'TW1 discussion; TW2 item 2; diel coupling in Pomar et al. 2022 (POM p.16–17 [17–18]).',
    side: 'sink',
    verdict: 'unsupported',
    status: 'Not supported as a general offset.',
    test: 'Add production (A1 P3, P4, P27) and credit it only if it is additional and its carbon stays out of the water.',
    supports: 'Production that is CO₂-limited or increases because of the reef (for example through nutrient regeneration), with the extra organic carbon sequestered.',
    refutes: 'Production limited by nutrients and unchanged, or organic carbon respired within the horizon (then the net equals calcification alone).',
    evidence:
      'Production is rarely CO₂-limited; producers using bivalve CO₂ do not take up the CO₂ they would otherwise have taken (PER p.7; the same point in HES p.1185 [7]). Chen et al. found higher net community production at moderate oyster densities, but in fertilised, closed mesocosms (CHEN p.3).',
    links: [TAB.processLab, TAB.reef],
    synthesis: 'F12',
  },
  {
    id: 'F13',
    claim: 'Denitrification and nitrogen excretion are indirect sinks.',
    who: 'Pernet et al. 2025 (PER p.7, "need local verification"); Peterson & Lipcius 2003 (PL03 p.299); TW1 §1.1.5.',
    side: 'sink',
    verdict: 'open',
    status: 'Open: rates are missing.',
    test: 'Explicit N species (A1 P8–P12) and the coupling between N loss and production.',
    supports: (f) => {
      const be = Object.fromEntries(f.breakEven.map((b) => [b.id, b.breakEven]));
      return `External nitrate denitrified ≥ ${n(be.denitrification, 2)} mol per mol CaCO₃ relative to aerobic remineralisation, and the lost N does not reduce carbon fixation by more (≈ ${n(f.redfieldCN, 2)} mol C per mol N at Redfield).`;
    },
    refutes: 'Denitrification coupled to local nitrification of ammonified N (0 TA net, A1 P11), or N loss that suppresses production.',
    evidence: 'Rates are MISSING in the corpus; both effects must be computed together (ext:ecosystem D5).',
    links: [TAB.processLab, TAB.reef],
    synthesis: 'F13; A1 P8–P12',
  },
  {
    id: 'F14',
    claim:
      'Leaving or returning shell to the sea lets it dissolve, which compensates calcification CO₂ (PER p.7; TW2 item 7; WAL p.896, p.900). For shell formed in the same system, dissolution returns alkalinity removed earlier (“regeneration”, WAL p.896); only shell formed outside the boundary adds new alkalinity.',
    who: 'Pernet et al. 2025 (PER p.7); TW2 item 7 (after WAL p.895); Waldbusser et al. 2013 (WAL p.896, p.900).',
    side: 'method',
    verdict: 'open',
    status: 'Open: dissolution kinetics and shell provenance are missing.',
    test: 'Dissolution (A1 P2) with loss rate k_diss, dissolved fraction f_diss, shell provenance and the counterfactual dissolution of imported shell f_cf,shell in the Reef model; Ω dependence is MISSING.',
    supports:
      'Measured dissolution of shell formed outside the boundary (or whose formation CO₂ is already booked) that equilibrates in the water: an uptake of ψ per mol (+ψ), for the part that would not have dissolved without the project.',
    refutes: 'The shell does not dissolve (Ω > 1, or it is buried below the taphonomically active zone).',
    evidence: (f) =>
      `Tomasetti et al. found no consistent dissolution signal in overlying water (T23 p.14); the instances they cite as possible regeneration had negative ΔTA (ext:tomasetti A7.12), although Ω_aragonite < 1 in ${f.t23.nOmegaArBelow1} of ${f.t23.samples.length} samples computed here. For the reef’s own shell, dissolution only returns the system to its state before calcification (net ≈ 0 over the cycle; synthesis F14). Dissolution kinetics versus Ω are MISSING (Waldbusser et al. 2011a is not in the corpus); Pernet’s proposal is itself unverified (ext:bivalve_debate A7.3).`,
    links: [TAB.reef],
    synthesis: 'F14; C4',
  },
  {
    id: 'F15',
    claim: 'Subtidal and saltmarsh-fringing oyster reefs are net CO₂ sinks; intertidal sandflat reefs are sources.',
    who: 'Fodrie et al. 2017 (FOD p.1, p.6); the basis of the team’s method (TW1 §1.0).',
    side: 'sink',
    verdict: 'mixed',
    status: 'Mixed: the sign depends on the setting and on unmeasured terms.',
    test: 'Fodrie preset by setting (synthesis D2) in the Reef model: reef-level bootstrap, computed ψ, f_diss for cultch loss, f_cf, organic-C decay.',
    supports: 'P(F < 0) stays high for subtidal and fringing reefs across plausible ψ, f_diss, f_cf and decay.',
    refutes: 'Results cross zero once those uncertainties are included.',
    evidence: (f) => {
      const r = Object.fromEntries(f.fodrie.rows.map((x) => [x.setting.id, x]));
      const ci = (id: string) => range(r[id].tCI.lower, r[id].tCI.upper, 1);
      const excludesZero = (id: string) => r[id].tCI.lower > 0 || r[id].tCI.upper < 0;
      const sinkExcl = ['subtidal', 'fringing'].filter(excludesZero);
      const sinkPhrase =
        sinkExcl.length === 0
          ? 'of the two sink settings, neither mean excludes 0'
          : sinkExcl.length === 2
            ? 'of the two sink settings, both means exclude 0'
            : `of the two sink settings, only the ${sinkExcl[0]} mean excludes 0`;
      const intertidalPhrase = excludesZero('intertidal')
        ? `the intertidal (source-setting) mean ${sinkExcl.length > 0 ? 'also ' : ''}excludes 0`
        : 'the intertidal (source-setting) mean includes 0';
      return `Fodrie’s printed “95% CI” for both sink settings include 0 (FOD p.5); they match about ±2 SD of individual reefs. A t-based 95% CI of the mean from the printed s.e.: intertidal ${ci('intertidal')}, subtidal ${ci('subtidal')}, fringing ${ci('fringing')} Mg C ha⁻¹ yr⁻¹ (Fodrie sign: + = source); ${sinkPhrase} (${intertidalPhrase}). About ${pct(f.fodrie.fringingCreditShare)} of the fringing sink is the ψ credit for lost planted cultch; without that credit F = −B_org = ${n(r.subtidal.fNoDissolutionCredit, 2)} (subtidal) and ${n(r.fringing.fNoDissolutionCredit, 2)} (fringing). Natural reefs were slight sources over their lifetime (FOD p.6). ψ was fixed at 0.6, not measured.`;
    },
    links: [TAB.reef],
    synthesis: 'F15; D2; H2',
  },
  {
    id: 'F16',
    claim:
      'Reef community calcification drives the observed TA, pH and Ω deficits (T23 p.1, p.10), versus the deficits are too large for local calcification at realistic currents, oxygen is inconsistent and a site effect cannot be excluded (critique §2 K2–K5).',
    who: 'Tomasetti et al. 2023 (T23 p.1, p.10); the team critique (CRIT).',
    side: 'method',
    verdict: 'open',
    status: 'Unresolved.',
    test: 'Reef model anomaly tools with the Tomasetti preset (D1): transit-time kernel ΔTA = 2G/(M·h·ρ)·L/u over distributions of u, h, L and the summer factor; three-tracer closure; coupling of food depletion and TA.',
    supports:
      'Calcification view: u ≲ 0.5 cm s⁻¹, or water confined near the bed with h ≈ 1 m (tens of µmol kg⁻¹), and consistent AOU. Critique view: u ≥ 2 cm s⁻¹ with full mixing over 2 m and a persistent O₂ mismatch.',
    refutes: 'Validated current and residence measurements at the sampling times (Dryad data, current meters) that put the kernel on one side.',
    evidence: (f) =>
      `Mean reef − control ΔTA in Table 5: ${n(f.t23.meanDTA, 1)} µmol kg⁻¹ (${f.t23.nPairs} pairs). Kernel with the SR1 rate of 22.2 kg CaCO₃ m⁻² yr⁻¹ (T23 p.6), h = ${n(f.transit.depth, 1)} m, L = 5 m: ${n(f.transit.low, 2)} µmol kg⁻¹ at 20 cm s⁻¹ to ${n(f.transit.high, 1)} µmol kg⁻¹ at 2 cm s⁻¹ with the rate doubled for summer. The critique’s best case still leaves a 2–4× gap (CRIT L194); slack-water parcels reach 16–40 µmol kg⁻¹ at the doubled rate (CRIT G4-1). Modelled currents (0.2–6 cm s⁻¹) were checked only against water level; the 02:30 sample fails on oxygen independently (ext:critique §2 K4).`,
    links: [TAB.reef, TAB.validation],
    synthesis: 'F16; B2; E16',
  },
  {
    id: 'F17',
    claim: 'Oyster farming is a marine CO₂-removal hotspot; organic production sequesters 2.39 times the shell carbon.',
    who: 'Chen et al. 2025 (CHEN p.1, p.5).',
    side: 'sink',
    verdict: 'inaccurate',
    status: 'Overstated as framed, though the closed-system influx relative to control was measured.',
    test: 'Chen mesocosm preset (D3): stock ledger (CIM) versus durable ledger, N-source switch, break-even burial fraction f* = ψ/(SOC_F/C_shell).',
    supports: 'The durable ledger shows net uptake after charging ψ × CaCO₃ and crediting only buried organic carbon.',
    refutes: (f) =>
      `f* is not met: ${pct(f.chen.fStar.min)}–${pct(f.chen.fStar.max)} of the extra trap organic carbon would have to stay buried (ψ ${range(Math.min(...f.chen.psiAtAir.map((c) => c.psi)), Math.max(...f.chen.psiAtAir.map((c) => c.psi)), 2)} computed for Chen water at the air pCO₂; ${pct(f.chen.fStarPernet.min)}–${pct(f.chen.fStarPernet.max)} with Pernet’s 0.71), or the TA-budget gap reflects bottom TA/DIC input.`,
    evidence:
      'The 2.39 counts shell carbon in its own numerator, and CIM is a stock change; the integrated air–sea flux is only about 35–40 % of CIM (ext:bivalve_debate C6–C7). On the other side, the larger CO₂ influx of the oyster treatments relative to control was measured directly in closed systems (ext:bivalve_debate C7(f)).',
    links: [TAB.time, TAB.reef],
    synthesis: 'F17; D3; E20; H5; H20',
  },
  {
    id: 'F18',
    claim: 'Mussel farming is "definitively blue-carbon positive"; the 3M budget framework.',
    who: 'He et al. 2024 (HE24 p.2); He, Zhu & Yan 2025 (HE25 p.1–2).',
    side: 'sink',
    verdict: 'unsupported',
    status: 'Not supported by its own data; nor can critics use those data against farms.',
    test: 'Full annual integration with a control site (Time & exchange; preset D10, qualitative until the supplementary data are available).',
    supports: 'Annual incremental flux (farm − control) shows net uptake.',
    refutes: 'Sampled seasons show release and there is no control or winter campaign.',
    evidence:
      'In this app’s sign convention (+ = CO₂ into the water) the reported seasonal means are −13.09 (summer), −41.40 (autumn) and +0.15 (spring) mmol m⁻² d⁻¹ (HE24 p.4, printed with + = sea to air): release in two of three seasons, no winter campaign and no control site. For the same reason, critics cannot use the summer and autumn release as evidence against farms (ext:ecosystem B7).',
    links: [TAB.time],
    synthesis: 'F18; D10; H21',
  },
  {
    id: 'F19',
    claim: 'Chemoautotrophic carbon fixation in sediments adds a sink.',
    who: 'He, Zhu & Yan 2025 (HE25 ②); gene data in He et al. 2024.',
    side: 'sink',
    verdict: 'unsupported',
    status: 'Not removal from the atmosphere: internal recycling.',
    test: 'Modelled as internal recycling, capped by the reductants released when organic matter is oxidised.',
    supports: 'Reductants supplied from outside the boundary (none shown).',
    refutes: 'Reductants produced by organic-matter oxidation inside the boundary.',
    evidence: 'Dark fixation is fuelled by reductants from the oxidation of organic matter, so it recycles carbon already counted (ext:ecosystem B6, D1). Gene abundance is not a rate; the reported R² is 0.06–0.07 (HE24 p.7).',
    links: [TAB.processLab],
    synthesis: 'F19; C4',
  },
  {
    id: 'F20',
    claim: 'No measured CO₂ efflux over a reef means no CO₂ release (an inference used implicitly on both sides, also for claimed uptake).',
    who: 'Implicit in arguments on both sides.',
    side: 'method',
    verdict: 'unsupported',
    status: 'Not a valid inference.',
    test: 'Ledgers L3–L6 (Time & exchange; this tab §3 and §4).',
    supports: 'τ_eq ≪ τ_res and the local flux is measured over the whole equilibration.',
    refutes: 'Exchange realised downstream (τ_eq comparable to or longer than τ_res).',
    evidence: (f) =>
      `The local flux can be much smaller than ψ·G because most of the exchange happens downstream (HAL p.2, p.5). With τ_res = ${n(f.realised.tauRes, 2)} d and τ_eq = ${range(f.tau.low, f.tau.high, 0)} d, only ${pct(f.realised.atKLow)}–${pct(f.realised.atKHigh)} is realised inside the box. The same limit applies to claimed uptake.`,
    links: [TAB.time, { href: 'sci-airsea', label: 'realised versus exported (this tab)' }],
    synthesis: 'F20; B5; B6',
  },
  {
    id: 'F21',
    claim: 'Part of the elevated inorganic carbon in sediment cores beneath restored reefs counts as atmospheric CO₂ removal.',
    who: 'The team’s algorithm (TW2 opening).',
    side: 'sink',
    verdict: 'unsupported',
    status: 'No corpus source supports counting it as removal.',
    test: (
      'Team-site template (synthesis D12) with a provenance switch: (a) shell formed on the reef: a release of ψ at formation (−ψ); burial only forgoes the uptake (+ψ) that dissolution would bring; (b) imported or planted shell: 0 at placement, burial versus dissolution counterfactual; (c) avoided calcination or incineration (PER p.7): an avoided emission, not quantified in the corpus; (d) authigenic carbonate from anaerobic alkalinity: sulfate reduction plus precipitation.'
    ),
    supports: 'The inorganic carbon comes from an external alkalinity source, or from an avoided-emission counterfactual documented and quantified separately from removal.',
    refutes: 'It is shell formed within the project; Fodrie’s own accounting books inorganic accumulation as a source (+0.6 per mol C; FOD p.3).',
    evidence: (f) =>
      `On project timescales Fodrie (FOD p.3), Zeebe (ZEE p.146), Pernet (PER p.4) and Waldbusser (WAL p.896) treat it as a source or as storage; Zeebe notes that CaCO₃ burial removes carbon from the ocean–atmosphere system only on million-year timescales, with silicate weathering supplying the alkalinity (ZEE p.146, p.150 Eq. 3). Case (d) per mol S, from the registry: sulfate reduction plus precipitation = (ΔTA ${n(f.authigenic.dTA, 2)}, ΔDIC ${n(f.authigenic.dDIC, 2)}), a source. The neutral path is to quantify any avoided-emission counterfactual separately from removal.`,
    links: [TAB.reef],
    synthesis: 'F21; D12',
  },
  {
    id: 'F22',
    claim: 'Siting reefs on shallow subtidal, fine-sediment, saltmarsh-fringe sites yields sinks, following Fodrie.',
    who: 'TW1 §1.0.',
    side: 'sink',
    verdict: 'open',
    status: 'An untested extrapolation.',
    test: 'Presets D2 and D12 with site data; P(F < 0).',
    supports: 'Site data with B_org ≥ ψ·B_inorg plus the incremental terms, and a high P(F < 0).',
    refutes: 'Site data that cross zero or show net inorganic accumulation.',
    evidence: 'Fodrie’s settings were sandy or mudflat, with grain size not quantified (FOD p.5, p.7); the team’s sites are clay (synthesis H3). There are no site data in the corpus.',
    links: [TAB.reef],
    synthesis: 'F22; D12; H3',
  },
  {
    id: 'F23',
    claim: 'Only about 6 % of the bicarbonate pool is anthropogenic, so shell carbon is not atmospheric CO₂.',
    who: 'Pernet et al. 2025 (PER p.4).',
    side: 'source',
    verdict: 'inaccurate',
    status: 'The numbers reproduce, but provenance is not the deciding argument.',
    test: 'None needed: the vector does not depend on where the carbon came from.',
    supports: '—',
    refutes: '—',
    evidence: (f) =>
      `Recomputed at TA 2300 µmol kg⁻¹, 15 °C, S 35: from 280 to 420 µatm the HCO₃⁻ share of DIC goes from ${n(f.provenance.hco3Share280 * 100, 2)} % to ${n(f.provenance.hco3Share420 * 100, 2)} %, CO₂* rises by ${n(f.provenance.co2RisePct, 1)} % and HCO₃⁻ by ${n(f.provenance.hco3RisePct, 1)} % (synthesis E6). Provenance does not decide the question (ext:bivalve_debate A7.2), and the team agrees (TW1); the vector and ψ decide it (claim F1).`,
    links: [TAB.carbonate],
    synthesis: 'F23; E6',
  },
  {
    id: 'F24',
    claim: 'Bivalve farming is not a CO₂ sink.',
    who: 'Pernet et al. 2025 (PER, title); a supplier e-mail quoted in TW1.',
    side: 'source',
    verdict: 'mixed',
    status:
      'Shell and tissue of harvested bivalves are not sinks (PER p.7); whether a farm is a net sink depends on biodeposit burial and ecosystem terms that are open (F11, F17); reefs are mixed and unmeasured.',
    test: 'Farm preset (D3) against reef presets (D1, D2); stored and atmospheric ledgers side by side.',
    supports: 'The durable ledger shows no net uptake in any setting.',
    refutes: 'Any setting robustly showing net uptake.',
    evidence:
      'For farms with harvest, shell and tissue are not sinks (PER p.7). Pernet also notes that part of the biodeposits can store carbon in suboxic or anoxic sediment, to be assessed locally (PER p.7), and that the net source or sink status of a shellfish ecosystem depends on seasonality and local factors (PER p.8). For reefs the evidence is mixed: Pernet counts Fodrie as finding both outcomes (PER p.4). No reef study in the corpus measured the air–sea CO₂ flux.',
    links: [TAB.reef, TAB.time],
    synthesis: 'F24',
  },
  {
    id: 'F25',
    claim: 'Calcification makes every reef a CO₂ source.',
    who: 'Not stated in this form in the corpus. Closest: Pernet et al. 2025 (PER p.8: shellfish “are sources of CO₂, even when the whole ecosystem is considered”), who also report Fodrie’s reefs as either sources or sinks (PER p.4). Listed as an overreach to avoid (ext:reef_carbon A7.12; ext:chem_fundamentals): gross calcification, a 1:1 release, dissolution and burial ignored.',
    side: 'source',
    verdict: 'unsupported',
    status: 'Overreach: the sign depends on the setting and on unmeasured terms.',
    test: 'Net calcification (gross minus dissolution), computed ψ and organic-carbon burial in the Reef model.',
    supports: 'Fodrie-style budgets with computed ψ positive (source) in every setting.',
    refutes: 'Fodrie’s subtidal and fringing means are negative on the authors’ own accounting.',
    evidence: (f) => {
      const r = Object.fromEntries(f.fodrie.rows.map((x) => [x.setting.id, x]));
      return `With ψ = ${n(f.fodrie.psiSiteWarm, 3)} computed for Shinnecock-type water, Fodrie’s subtidal and fringing means stay negative (${n(r.subtidal.fAtSiteWarm, 2)} and ${n(r.fringing.fAtSiteWarm, 2)} Mg C ha⁻¹ yr⁻¹, Fodrie sign: + = source) (ext:reef_carbon A7.12; ext:chem_fundamentals). Gross calcification and a 1:1 release both overstate the source (F2).`;
    },
    links: [TAB.reef],
    synthesis: 'F25; D2',
  },
];

function resolveText(t: Text, f: LiveFacts): string {
  return typeof t === 'function' ? t(f) : t;
}

export function resolveClaims(claims: readonly Claim[], facts: LiveFacts): ResolvedClaim[] {
  return claims.map((c) => ({
    ...c,
    supports: resolveText(c.supports, facts),
    refutes: resolveText(c.refutes, facts),
    evidence: resolveText(c.evidence, facts),
  }));
}

export interface ClaimFilter {
  side: ClaimSide | 'all';
  verdict: ClaimVerdict | 'all';
  query: string;
}

/** Claims matching the side, verdict and every whitespace-separated query term (in any text field). */
export function filterClaims(claims: readonly ResolvedClaim[], filter: ClaimFilter): ResolvedClaim[] {
  return claims.filter((c) => {
    if (filter.side !== 'all' && c.side !== filter.side) return false;
    if (filter.verdict !== 'all' && c.verdict !== filter.verdict) return false;
    return matchesQuery(filter.query, [
      c.id,
      c.claim,
      c.who,
      c.status,
      c.test,
      c.supports,
      c.refutes,
      c.evidence,
      c.synthesis,
      SIDE_LABEL[c.side],
      VERDICT_LABEL[c.verdict],
    ]);
  });
}

/** Counts per side and verdict (for the filter labels). */
export function claimCounts(claims: readonly { side: ClaimSide; verdict: ClaimVerdict }[]): {
  side: Record<ClaimSide, number>;
  verdict: Record<ClaimVerdict, number>;
} {
  const side: Record<ClaimSide, number> = { sink: 0, source: 0, method: 0 };
  const verdict: Record<ClaimVerdict, number> = { unsupported: 0, inaccurate: 0, open: 0, mixed: 0 };
  for (const c of claims) {
    side[c.side]++;
    verdict[c.verdict]++;
  }
  return { side, verdict };
}
