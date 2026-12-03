/**
 * Definitions for the "explain" buttons of the Reef model tab (module-local, so the shared glossary is not edited).
 * Each entry names where the quantity is defined (docs/REEF_MODEL.md, docs/SCIENCE_SYNTHESIS.md) or computed.
 */
import type { GlossaryEntry } from '../../glossary';

export const REEF_GLOSSARY = {
  L1: {
    term: 'L1 Stocks (stored carbon)',
    definition:
      'Carbon held in shell CaCO₃ and in buried organic matter, per m² of reef footprint per year. A stock is not an atmospheric flux: forming shell commits a CO₂ release of ψ per mol CaCO₃, so stored carbon is never called removal and is kept apart from the atmospheric ledgers.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L1 (HES p.1185; ext:ecosystem D1); docs/REEF_MODEL.md §1.',
  },
  L2: {
    term: 'L2 Box anomaly',
    definition:
      'The reef − control TA and DIC anomaly of the receiving box water (reef fluxes diluted by footprint ÷ box area), integrated linearly month by month, with the pH, pCO₂ and Ω_calcite differences the engine computes for it.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L2; src/models/reef/model.ts (anomalyLedger).',
  },
  L4: {
    term: 'L4 Committed exchange',
    definition:
      'The incremental (reef − control) CO₂ the atmosphere exchanges once all perturbed water has re-equilibrated: β·ΔTA − ΔDIC per month, with β = (∂DIC/∂TA) at constant pCO₂ at the equilibration state. Positive = CO₂ removed from the atmosphere.',
    reference: 'docs/REEF_MODEL.md §4; docs/SCIENCE_SYNTHESIS.md A2, B4, B6 row L4.',
  },
  L3: {
    term: 'L3 Realised locally',
    definition:
      'The part of L4 exchanged with the air inside the receiving water box before the water is flushed out: L4 × τ_res/(τ_res + τ_eq) month by month (linear well-mixed box). It counts every local exchange, whenever it happens: within t days of a change only the share 1 − exp(−t(1/τ_eq + 1/τ_res)) of it has happened (Horizon & months tab).',
    reference: 'docs/SCIENCE_SYNTHESIS.md B5, B6 row L3.',
  },
  L5: {
    term: 'L5 Exported unequilibrated',
    definition:
      'The part of L4 carried out of the box by flushing before it equilibrates: L4 × τ_eq/(τ_res + τ_eq). It is displaced downstream in space and time, not cancelled (0 in a closed box; in a closed box with no gas transfer the committed flux is held, Lheld).',
    reference: 'docs/SCIENCE_SYNTHESIS.md B5, B6 row L5 and rule 3 (HAL p.2, p.5).',
  },
  L5b: {
    term: 'L5b Realised downstream',
    definition:
      'The part of L5 that equilibrates in the receiving water within the accounting horizon: L5 × (1 − exp(−t/τ_eq,down)), t = min(time at the surface, horizon). The ledger treats the export as immediate; the Horizon & months tab follows the export over time.',
    reference: 'docs/REEF_MODEL.md §4; docs/SCIENCE_SYNTHESIS.md B6.',
  },
  L6: {
    term: 'L6 Deferred',
    definition: 'L5 − L5b: exported exchange not realised within the horizon (subducted or slower than the horizon).',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L6 (HAL p.5).',
  },
  Lheld: {
    term: 'Lheld Held in the box',
    definition:
      'The part of L4 in months when the receiving box is closed (τ_res = ∞) and has no gas transfer (k = 0): the anomaly neither equilibrates nor leaves, so it is never realised in the air. It is 0 whenever the box is flushed or exchanges gas. L3 + L5 + Lheld = L4.',
    reference: 'docs/REEF_MODEL.md §4; src/models/reef/model.ts (computeMonths, evaluateTerm).',
  },
  L7: {
    term: 'L7 Durable',
    definition:
      'L4 restricted to effects that persist over the accounting horizon: the buried-organic-carbon terms (biodeposits, macroalgae, cored organic C) are multiplied by their permanence p_OC; every other term counts in full.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L7; docs/REEF_MODEL.md §1.',
  },
  L8: {
    term: 'L8 Incremental framing',
    definition:
      'Every atmospheric number here is reef minus control (the counterfactual twin under the same water and forcing), so a background that is already a CO₂ source or sink is not credited to the reef.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L8; Halloran et al. (2025) Front. Clim. 7:1487138, p.6.',
  },
  psiComputed: {
    term: 'ψ at the equilibration state',
    definition:
      'ψ = 2β − 1 evaluated in every month at the ambient TA and salinity, in equilibrium with the atmosphere (water-vapour corrected), at the temperature of equilibration T(t + lag). It is recomputed in every Monte Carlo draw and never sampled. The in-situ ψ is shown for contrast only.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B4 (rule) and H8; Frankignoulle et al. (1994).',
  },
  psiOverride: {
    term: 'Fixed-ψ override',
    definition:
      'A named literature value (Fodrie 0.6, from coral reefs; Pernet 0.71 at 15 °C, S 35) used in a second ledger next to the computed one. It never replaces the computed ψ.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B4 (FOD p.3; PER p.12), C7.',
  },
  fodrieF: {
    term: 'Fodrie-style F',
    definition:
      'F = ψ_F·B_inorg − B_org (Mg C ha⁻¹ yr⁻¹) from cored net inorganic and organic C accumulation. Fodrie’s sign: positive = SOURCE to the atmosphere (the opposite of this app). It implicitly assumes f_cf = 0, permanence 1, that all shell lost dissolves (f_diss = 1, so the shell turnover behind the net change cancels) and that the planted shell would not have dissolved without the reef (f_cf,shell = 0).',
    reference: 'Fodrie et al. (2017) Proc. R. Soc. B 284:20170891, p.3; docs/SCIENCE_SYNTHESIS.md D2, E18.',
  },
  stockCredit: {
    term: 'Stock-based credit',
    definition:
      'What a storage-based method counts: buried organic C, optionally plus accumulated shell C. It measures storage, not the change in CO₂ exchanged with the air; the chemistry ledger values the same carbon.',
    reference: 'docs/REEF_MODEL.md §1; docs/SCIENCE_SYNTHESIS.md F17, F21.',
  },
  teamAlgorithm: {
    term: 'Team algorithm (TW2)',
    definition:
      'Credits part (f_team) of the elevated inorganic C in cores beneath restored reefs as removal. Its atmospheric value (this app’s convention, + = CO₂ into the water) depends on where that C came from: reef-formed shell, −ψ per mol (its formation released ψ; burial forgoes the uptake of +ψ that dissolution would bring); imported shell, −ψ × f_cf,shell (burial forgoes the uptake of the dissolution that would have happened without the project); avoided calcination (an avoided emission, user-documented); or authigenic carbonate (sulfate reduction + precipitation, a source).',
    reference: 'docs/SCIENCE_SYNTHESIS.md D12, F21 (a)–(d).',
  },
  shellProvenance: {
    term: 'Shell provenance views',
    definition:
      'Rule (synthesis F14): dissolution earns a credit only for shell formed outside the boundary, or whose formation CO₂ is booked in this ledger. In-system: every dissolution in this water counts (what the atmosphere sees this year). Cycle: dissolution of planted shell (cultch) that formed earlier in this system gets no credit, since it only returns alkalinity removed before the accounting period; live-shell dissolution stays in, netted against the gross calcification charged in the same ledger; imported shell adds new alkalinity (net of the dissolution it would have had anyway, f_cf,shell).',
    reference: 'docs/REEF_MODEL.md §3 (shell provenance switch); docs/SCIENCE_SYNTHESIS.md F14.',
  },
  status: {
    term: 'Evidence status WS / SS / MA',
    definition:
      'WS: well supported (two or more independent sources, or a direct measurement with stated uncertainty). SS: a single study, secondary or analogue. MA: MISSING in the literature corpus; the value is an explicit, wide, user-set assumption (the median of its range unless a source gives one).',
    reference: 'docs/SCIENCE_SYNTHESIS.md 0.2 and C.',
  },
  pRemoval: {
    term: 'P(net removal > 0)',
    definition:
      'The share of Monte Carlo draws in which the output is a net removal from the atmosphere (positive in this app’s convention; negative for Fodrie’s F). It summarises the assumed input ranges, not a measured probability.',
    reference: 'docs/REEF_MODEL.md §6.',
  },
  tornado: {
    term: 'Tornado (one at a time)',
    definition:
      'Each sampled parameter moved from its 10th to its 90th percentile with every other parameter at its median; bars show the output at each end. Interactions between parameters are not shown.',
    reference: 'docs/REEF_MODEL.md §6; src/models/reef/sensitivity.ts.',
  },
  spearman: {
    term: 'Spearman rank correlation',
    definition: 'Rank correlation of each sampled parameter with the output across all Monte Carlo draws (−1 to 1); it captures monotonic influence including interactions.',
    reference: 'docs/REEF_MODEL.md §6.',
  },
  signFlip: {
    term: 'Sign-flip table',
    definition:
      'P(net removal > 0) among draws with the parameter in its bottom quintile and in its top quintile. A parameter "flips" the result when the two shares fall on opposite sides of 0.5, i.e. the median outcome changes sign across its range.',
    reference: 'docs/REEF_MODEL.md §6; src/models/reef/sensitivity.ts.',
  },
  transit: {
    term: 'Transit-time kernel',
    definition:
      'A parcel crossing a calcifying reef of path length L at speed u over depth h gains ΔTA = −2·G·m_s/(M_CaCO₃·h·ρ)·(L/u) (calcification only, ΔDIC = ΔTA/2); ΔpH, ΔΩ and ΔpCO₂ come from the engine at the base water.',
    reference: 'docs/SCIENCE_SYNTHESIS.md E16 (a)–(c), F16; CRIT G4-1, E7.',
  },
  twoVector: {
    term: 'Two-vector decomposition',
    definition: 'Splits a reef − control anomaly into a CaCO₃-equivalent part, −ΔTA/2 (> 0 = net calcification), and an organic-carbon part, ΔDIC − ΔTA/2 (> 0 = net respiration).',
    reference: 'docs/SCIENCE_SYNTHESIS.md A3.5; docs/REEF_MODEL.md §7.',
  },
  threeTracer: {
    term: 'Three-tracer closure',
    definition:
      'Solves ΔTA = −2c + a, ΔDIC = −c + r + a and ΔAOU = r/RQ for calcification c, aerobic respiration r and an anaerobic 1:1 TA:DIC source a (µmol kg⁻¹). It needs an oxygen anomaly, which Table 5 does not contain.',
    reference: 'docs/SCIENCE_SYNTHESIS.md E16 (f); CRIT G5b-2, E19.',
  },
  slopes: {
    term: 'OLS, RMA and inverse-OLS slopes',
    definition:
      'Three line fits of ΔTA on ΔDIC that answer different questions when both variables are noisy: OLS (y on x) is attenuated by scatter in ΔDIC; inverse OLS (1/slope of x on y) is inflated; reduced major axis lies between. None of them is by itself an NCC:NCP ratio.',
    reference: 'docs/SCIENCE_SYNTHESIS.md E16 (g)–(h); CRIT E4, G5a-1 to G5a-5.',
  },
} satisfies Record<string, GlossaryEntry>;
