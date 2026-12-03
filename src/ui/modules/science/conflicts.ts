/**
 * Conflicts and errors found in the corpus (docs/SCIENCE_SYNTHESIS.md §H-A, rows H1–H30) and the open questions
 * (§H-C), in this project's own words. Where a row contains a number the simulator can compute, it is inserted live
 * from LiveFacts. Pure TS (no DOM).
 */
import { formatNumber } from '../../lib/format';
import type { LiveFacts } from './facts';
import { findState } from './referenceWaters';

type Text = string | ((f: LiveFacts) => string);

export interface ConflictRow {
  id: string;
  /** what disagrees or is wrong */
  issue: Text;
  /** what the simulator does about it */
  resolution: Text;
  source: string;
}

const n = (v: number, d: number) => formatNumber(v, { decimals: d });

export const CONFLICTS: readonly ConflictRow[] = [
  {
    id: 'H1',
    issue: (f) =>
      `Shell mass–size relations disagree by a factor ${n(f.allometry.ratioAt60, 1)}–${n(f.allometry.ratioAt150, 1)} over 60–150 mm. Tomasetti’s M = 0.0007·H^2.4 gives ${n(f.allometry.t23At76, 1)} g at 76.4 mm and ${n(f.allometry.t23At117, 1)} g at 116.8 mm; Waldbusser’s 0.00041·L^2.70 gives ${n(f.allometry.walAt76, 1)} g and ${n(f.allometry.walAt117, 1)} g. Possible reasons: young fast-growing subtidal oysters versus Chesapeake shells, shell height versus long-axis length, fitting method.`,
    resolution: 'A categorical allometry input with its own spread; site-measured shell mass preferred.',
    source: 'T23 p.3; WAL p.899 [6]',
  },
  {
    id: 'H2',
    issue: (f) => {
      const r = Object.fromEntries(f.fodrie.rows.map((x) => [x.setting.id, x]));
      return `Fodrie’s Fig. 3 caption calls its intervals “95% CI”, but they match about mean ± 2 SD of individual reefs. The t-based CI of the mean from the printed s.e. is ${n(r.intertidal.tCI.lower, 1)} to ${n(r.intertidal.tCI.upper, 1)} (intertidal), ${n(r.subtidal.tCI.lower, 1)} to ${n(r.subtidal.tCI.upper, 1)} (subtidal) and ${n(r.fringing.tCI.lower, 1)} to ${n(r.fringing.tCI.upper, 1)} (fringing) Mg C ha⁻¹ yr⁻¹. The printed intervals of both sink settings include zero; the CI of the mean includes zero only for subtidal reefs.`;
    },
    resolution: 'Report the group mean ± s.e., the reef-level interval and P(F < 0).',
    source: 'FOD p.5 Fig. 3 caption; ext:reef_carbon A3c',
  },
  {
    id: 'H3',
    issue: 'The team’s sites are on clay or fine sediment (TW1 §1.0); Fodrie describes sandy environments (FOD p.5) and mudflats (FOD p.7) without quantifying grain size.',
    resolution: 'Flag Fodrie-based presets as an extrapolation for clay sites.',
    source: 'FOD p.5, p.7; TW1 §1.0',
  },
  {
    id: 'H4',
    issue: (f) =>
      `Tomasetti printed +18 and −14 TA per 106 C for production on nitrate and on ammonium; counting the phosphate taken up gives +${n(f.redfieldTA.nitrate, 0)} and ${n(f.redfieldTA.ammonium, 0)} (registry, live).`,
    resolution: 'The registry uses +17 / −15; the printed values could only be offered as a documented legacy option.',
    source: 'T23 p.5; ext:tomasetti A4',
  },
  {
    id: 'H5',
    issue: 'Chen et al. apply +0.16 TA per C (production on nitrate) although the only N added was NH₄Cl, biasing net community calcification by about 0.15 × NCP.',
    resolution: 'N-source switch; ammonium is the default for the Chen preset.',
    source: 'CHEN p.6–7; ext:bivalve_debate C4',
  },
  {
    id: 'H6',
    issue: (f) =>
      `Fodrie’s printed carbon factor 0.111 (labelled the C fraction of CaCO₃) times 0.95 understates inorganic carbon by 5–8 %: the stoichiometric C fraction is ${n(f.carbonPerCaCO3, 4)}. The authors’ Dryad workbook applies 0.11 of the CaCO₃ mass instead, 3.5 % below 0.114.`,
    resolution: 'The cored values stay on the workbook’s 0.11; the switch offers 0.111 (whole shell) and 0.114 (stoichiometric), rescaled from 0.11.',
    source: 'FOD p.3; Dryad doi:10.5061/dryad.7nd95; ext:reef_carbon A3b, A4',
  },
  {
    id: 'H7',
    issue:
      'TW1 §1.1.4 quotes Zeebe’s 0.03 (closed-system CO₂* rise) and the counter-pump sentence, but omits Zeebe’s statement that CaCO₃ production tends to increase atmospheric CO₂; the 0.03 must not be read as the CO₂ released (ψ).',
    resolution: 'The closed-system rise and ψ are shown side by side (section 1 of this tab; claim F3).',
    source: 'ZEE p.146; TW1 §1.1.4',
  },
  {
    id: 'H8',
    issue: (f) =>
      `Fixed ψ = 0.6 (FOD; HE24) against computed ${n(f.grid.min, 2)}–${n(f.grid.max, 2)} for estuarine water at the air pCO₂; for Tomasetti’s waters the in-situ ψ (${n(f.t23.psiInSitu.min, 2)}–${n(f.t23.psiInSitu.max, 2)}) is not the equilibrium ψ (${n(f.t23.psiAtAir.min, 2)}–${n(f.t23.psiAtAir.max, 2)}).`,
    resolution: 'Always compute ψ at the state where the water re-equilibrates; fixed values only as named overrides shown next to it.',
    source: 'Synthesis B4',
  },
  {
    id: 'H9',
    issue: (f) => {
      const atAir = f.ref.filter((r) => findState(r.stateId)?.state.spec.kind === 'ta_air');
      const qs = atAir.map((r) => r.q).filter(Number.isFinite);
      return `The pCO₂-neutral threshold is stated as about 1 (PER p.2; CHEN p.3); the computed slope of the pCO₂ isoline is s = ${n(Math.min(...qs), 2)}–${n(Math.max(...qs), 2)} for the reference waters at the air pCO₂.`;
    },
    resolution: 'Compute and draw s = 1/β.',
    source: 'Synthesis A2, F2',
  },
  {
    id: 'H10',
    issue: (f) =>
      `Tomasetti does not state the area basis of the oyster densities (bag or reef footprint), and the SR2 areal calcification (23.8 kg CaCO₃ m⁻² yr⁻¹ printed) is not reproduced by the product of the means (${n(f.areal.sr2, 1)}; SR1: ${n(f.areal.sr1, 1)} vs 22.2 printed).`,
    resolution: 'Live-structure fraction f_live and a density–growth correlation in the Monte Carlo.',
    source: 'T23 p.4 Table 1, p.6; ext:tomasetti A7.1–2; CRIT G4-5, G4-7',
  },
  {
    id: 'H11',
    issue: 'TW4’s tide-table times fall 1.6–2.2 h after each sample (“falling tide”), whereas the critique’s sonde depths put 6 of 9 sets within 22 min of low-water slack and 02:30 at peak ebb. TW4 also labels UTC − 4 h as “LST” (it is EDT), uses control − reef and prints 0.48 where 0.49 is correct for 8/11 SR1.',
    resolution: 'Tidal phase from local water levels (sonde depth; USGS 01304746); reef − control and EDT throughout.',
    source: 'ext:critique §7; ext:tomasetti C7; TW4',
  },
  {
    id: 'H12',
    issue: 'Reef–control distance: 50 m in the paper, 70–79 m measured from its figure, “about 90 m” in the critique’s verdict.',
    resolution: 'Use 70–79 m and note the paper’s 50 m.',
    source: 'T23 p.3; CRIT G1-3, L38',
  },
  {
    id: 'H13',
    issue: (f) =>
      `The critique’s “O₂ equilibrates about 10 times faster than DIC” holds only near atmospheric pCO₂: the slow-down factor DIC/(RF·[CO₂*]) is ${f.slowdownGeneric.map((g) => `${n(g.slowdown, 1)} at ${n(g.pCO2, 0)} µatm`).join(', ')} (TA 2100, S 29, 25 °C).`,
    resolution: 'Compute the factor for each state.',
    source: 'CRIT G3-2; synthesis E24',
  },
  {
    id: 'H14',
    issue: (f) =>
      `The critique reads the reef − control salinity differences on 9/10 (${f.t23.dS0910.map((v) => `+${n(v, 2)}`).join(', ')}) as a water-mass mismatch, but the control conductivity sensor read about 0.7 low that day.`,
    resolution: 'Treat the 9/10 salinity difference as mostly instrumental.',
    source: 'CRIT L147; ext:critique §7.5',
  },
  {
    id: 'H15',
    issue: 'Unzueta et al.: text and Fig. 3B disagree on which treatment raised denitrification genes; the “sulfur reduction” module is assimilatory (M00176), not dissimilatory; calcifying-fluid pH 6.6–7.65 is below Marin’s generic range; significance thresholds 0.01 and 0.05 are mixed.',
    resolution: 'Not used as evidence of alkalinity-generating microbial fluxes; calcifying-fluid processes default to rate 0.',
    source: 'ext:biomineralization B4, B7',
  },
  {
    id: 'H16',
    issue: 'Hooper Table 3 marks HCO₃⁻ as rising for hydroxide OAE (it falls); “elevated at DF ~0–2” understates the extent (about 73); the “pCO₂” column is an fCO₂.',
    resolution: 'Use computed values (synthesis E9).',
    source: 'ext:cdr_mrv B4',
  },
  {
    id: 'H17',
    issue: (f) =>
      `Sharifian’s “net alkalinization” is contradicted by its own numbers in 3 of 4 cases (base-stream ΔTA x − 2p = ${f.sharifian.cases.map((c) => n(c.netTA, 2)).join(', ')} mM); area normalisation about ×10 (one membrane area); DIC stated as 2.1, 2.15 and 2.3 mM.`,
    resolution: 'Derived x and p with an acid-fate switch.',
    source: 'SHA p.2–8; ext:cdr_mrv C4, C7',
  },
  {
    id: 'H18',
    issue: (f) =>
      `An extraction states that electrochemical mineralisation removes CO₂ only if x > 2p, but its own table shows net uptake with the acid isolated for x < 2p. The correct condition is x > p(2 − 1/β) = ${n(f.sharifian.threshold, 2)}·p (β of L4 water, live).`,
    resolution: 'The corrected condition is used (section 6 of this tab).',
    source: 'ext:cdr_mrv D1 vs C7',
  },
  {
    id: 'H19',
    issue: 'Moore et al.: 50 % shell versus the 36.5 % its 1606 t figure needs; 7.8 % versus 12 % C; 0.5 t of meat per t harvested versus 8.5 % meat.',
    resolution: 'Used only as gross-conversion tests (synthesis E21).',
    source: 'ext:biomineralization C7 E13',
  },
  {
    id: 'H20',
    issue: 'Chen et al.: salinity range 29.0–29.8 in the text vs 30.7 in Fig. 1A; longitude printed as 19.48 °E; 2.39 counts shell in its own numerator; “1.39” attributed to the wrong row; China shell C 1.89 of 4.04 Mt (47 %; CaCO₃ is 12 % C); “C released from NCC” is not defined and cannot be reproduced from the figure (that flag cuts in Chen’s favour).',
    resolution: 'Shown as data-quality flags on the Chen preset.',
    source: 'ext:bivalve_debate C7',
  },
  {
    id: 'H21',
    issue: 'He et al. 2024: units error in Eq. 1; RC/TC rises because TC is lost; “2.45 times higher” means about 3.4 × control; the CRAM “4.5-fold versus control” matches the change versus the initial value.',
    resolution: 'Flux checked with the unit test E22; organic-only sediment metrics.',
    source: 'ext:ecosystem B4, B7',
  },
  {
    id: 'H22',
    issue: 'Hessen et al.: stocks printed as fluxes (640 and 1358 “Gt C/yr”); P = R at chlorophyll 16.0 µg L⁻¹ from the printed coefficients, not the stated 14; the Fig. 8 equation does not reproduce the curve.',
    resolution: 'Stock and flux kept as separate types in the code.',
    source: 'ext:ecosystem A4, A7',
  },
  {
    id: 'H23',
    issue: (f) =>
      `Waldbusser: a 30 % yr⁻¹ shell loss implies a half-life of ${n(f.halfLife30, 1)} yr, outside the 3–10 yr range given; 4.55 L m⁻² yr⁻¹ = 3.5 × 1.30, not 3.5/0.70; “10.1 × 10¹⁰ m³” is probably mol; the 2 equivalents per mol CaCO₃ are inferred, not stated.`,
    resolution: 'All three loss rates exposed as options.',
    source: 'WAL p.896–900; ext:reef_carbon B3c, B4',
  },
  {
    id: 'H24',
    issue: (f) =>
      `Fodrie’s global estimate: 4.51 × 10⁸ Mg C converts to ${n(f.fodrie.co2OfUpper / 1e8, 2)} × 10⁸ Mg CO₂, not the printed 16.88 × 10⁸; the break-even dissolved fraction is ${n(f.fodrie.breakEvenDissolution.lower * 100, 0)}–${n(f.fodrie.breakEvenDissolution.upper * 100, 0)} %, not “>50 %”; the upper CI is used for one term and the mean for the other.`,
    resolution: 'Derived values used (synthesis E18).',
    source: 'FOD p.6; ext:reef_carbon A3c, A7.9',
  },
  {
    id: 'H25',
    issue: 'Pernet et al.: 71 (text) vs 70 (Table A1) µmol kg⁻¹ dissolution uptake; “TA-to-DIC ratio” wording; xCO₂ → pCO₂ conversion not stated.',
    resolution: 'Tolerances in validation target E5.',
    source: 'ext:bivalve_debate A4',
  },
  {
    id: 'H26',
    issue: 'Critique arithmetic: 84 % vs 83.5 % depletion; “13 % depletion → 1–11 µmol kg⁻¹” not reproducible (0.7–20 derived); event-mean order in G5a-4.',
    resolution: 'Extractor-checked values used (synthesis E16).',
    source: 'ext:critique §7',
  },
  {
    id: 'H27',
    issue: '“Millero (2010)” names two implementations: the CO2SYS/PyCO2SYS seawater-scale fit converted to total, and seacarb’s native total-scale fit; they differ by up to 0.006 in pH and 1.7 % in pCO₂ at Shinnecock conditions.',
    resolution: 'Both offered as separate constant sets; the Tomasetti preset uses the CO2SYS form.',
    source: 'ext:critique §5',
  },
  {
    id: 'H28',
    issue: (f) =>
      `Zeebe’s sidebar constants (Mojica Prieto & Millero 2002) reproduce his worked examples less well than Lueker et al. (2000): for TA 2284, DIC 2000, 15 °C, S 35 the pCO₂ is ${n(f.h28.mojicaPrieto, 1)} µatm with Mojica Prieto & Millero and ${n(f.h28.lueker, 1)} µatm with Lueker, against 280 printed (ZEE p.145, p.152).`,
    resolution: 'Validate the worked examples with Lueker or Millero 2010; Mojica Prieto & Millero only for Zeebe’s speciation sidebar.',
    source: 'Synthesis E11',
  },
  {
    id: 'H29',
    issue: 'Tomasetti internal issues: Table S1 SR2 interval excludes its median; the text swaps the SR2 and QR minima; “mortality” means survival; Fig. S2 size range inconsistent with the stated sample; “exponential” should read power law; Table 1 QR height is the October value; Table 2 QR growth differs from Fig. 1.',
    resolution: 'Data-quality flags on the Tomasetti preset.',
    source: 'ext:tomasetti A7.6, B7; ext:critique §2 K10',
  },
  {
    id: 'H30',
    issue: 'Chen Table 1 ratios recompute from the means except two cells (1.09 vs 1.13; 1.62 vs 1.64), suggesting per-replicate averaging.',
    resolution: 'Tolerance ±0.02 on target E20.',
    source: 'ext:bivalve_debate C3',
  },
];

export interface ResolvedConflict {
  id: string;
  issue: string;
  resolution: string;
  source: string;
}

export function resolveConflicts(f: LiveFacts): ResolvedConflict[] {
  const r = (t: Text) => (typeof t === 'function' ? t(f) : t);
  return CONFLICTS.map((c) => ({ id: c.id, issue: r(c.issue), resolution: r(c.resolution), source: c.source }));
}

/** Open questions for the team and for design decisions (synthesis §H-C). */
export const OPEN_QUESTIONS: readonly { id: string; question: string; why: string; source: string }[] = [
  {
    id: 'Q1',
    question: 'Which “without reef” baseline: the current degraded state, a historical baseline, or an alternative stable state?',
    why: 'Every incremental number (ledger L8) depends on it; results should be reported for each.',
    source: 'PL03 p.304–305; ext:reef_carbon C6',
  },
  {
    id: 'Q2',
    question: 'Which accounting horizon and permanence threshold?',
    why: 'Halloran treats permanence as centuries to millennia (HAL p.2); Pernet uses at least 100 years (PER p.7). Decay of buried organic carbon below the taphonomically active zone must be represented.',
    source: 'HAL p.2; PER p.7',
  },
  {
    id: 'Q3',
    question: 'Where, and at what temperature, does Shinnecock outflow re-equilibrate: in the bay or on the shelf, in summer or autumn?',
    why: 'This sets ψ (it rises as the water cools) and the realised versus exported split.',
    source: 'Synthesis B4, B5',
  },
  {
    id: 'Q4',
    question: 'How much of the Tomasetti anomaly is reef calcification, and how much water-mass or site effect, near-bed confinement, macroalgae or anaerobic sediment processes?',
    why: 'The Dryad data, current measurements and a three-tracer closure could narrow it (claim F16).',
    source: 'T23; CRIT; synthesis F16',
  },
  {
    id: 'Q5',
    question: 'Do the team’s sites accumulate organic carbon below the taphonomically active zone, and with which remineralisation pathways?',
    why: 'Decides claims F11, F13 and F22; needs dated cores, AVS and pyrite, and denitrification measurements.',
    source: 'Synthesis F11, F13, F22',
  },
  {
    id: 'Q6',
    question: 'What is the provenance and fate of the planted shell?',
    why: 'Was it formed outside the project boundary, does it dissolve in porewater, and what would have happened to it otherwise (landfill, incineration)? Decides claims F14 and F21.',
    source: 'Synthesis F14, F21',
  },
  {
    id: 'Q7',
    question: 'Are macroalgae a reef effect or a confounder?',
    why: 'Their production and its fate change the reef budget in either direction; NPP and C:N:P are missing.',
    source: 'T23-SI Table S3; synthesis C5',
  },
  {
    id: 'Q8',
    question: 'Which default constants for brackish water?',
    why: 'Lueker et al. (2000) is fitted for S ≥ 19; Millero (2010) is fitted down to S 1; behaviour at low salinity also depends on the Ca and TA end-members.',
    source: 'Synthesis H-C 8; engine validity table',
  },
  {
    id: 'Q9',
    question: 'How should published group standard errors and reef-level spread be combined in the Monte Carlo?',
    why: 'Report both, with P(F < 0) and probability-of-outcome summaries.',
    source: 'PL03 p.302–303; synthesis H2',
  },
  {
    id: 'Q10',
    question: 'Neutral reporting.',
    why: 'Always show the stored-carbon ledger (L1) next to the durable atmospheric ledger (L7), the break-even quantities of the Minor Point, and which uncertain inputs flip the sign.',
    source: 'Synthesis H-C 10',
  },
];
