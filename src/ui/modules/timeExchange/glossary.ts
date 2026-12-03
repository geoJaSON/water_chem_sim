/**
 * Definitions for the "explain" buttons of the Time & exchange tab (module-local so the shared glossary is not edited
 * concurrently). Each entry names where the quantity is defined or computed.
 */
import type { GlossaryEntry } from '../../glossary';

export const TX_GLOSSARY = {
  tauEq: {
    term: 'CO₂ equilibration time τ_eq',
    definition:
      'The e-folding time with which a DIC disequilibrium of a well-mixed layer decays by air–sea exchange at constant TA: τ_eq = h·DIC/(k·RF·[CO₂*]). Carbonate buffering makes it slower than for an inert gas (h/k) by DIC/(RF·[CO₂*]), about 10–15 near atmospheric pCO₂ and less at high pCO₂.',
    reference:
      'docs/SCIENCE_SYNTHESIS.md B3; e.g. Zeebe & Wolf-Gladrow (2001). Computed by the engine for the box water at every output (src/processes/airsea.ts).',
  },
  residence: {
    term: 'Residence (flushing) time τ_res',
    definition:
      'The mean time water stays in the box: inflow replaces box water at the rate 1/τ_res, so every tracked concentration relaxes to the inflow value with this e-folding time. A closed box has τ_res = ∞.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B2; src/models/box.ts.',
  },
  twin: {
    term: 'Counterfactual twin',
    definition:
      'An identical run with every process switched off (same water, inflow, wind, temperature and atmosphere). Attributable quantities are run minus twin, so a background that is already a CO₂ source or sink is not credited to the processes.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L8; Halloran et al. (2025), Frontiers in Climate 7:1487138, p.6 ("digital twin").',
  },
  committed: {
    term: 'Committed exchange',
    definition:
      'The CO₂ the affected water exchanges with the air once it has fully re-equilibrated (at constant TA, T and S): realised so far + exported with the outflow + what the box water would still exchange now. For CaCO₃ precipitation it is about ψ per mol.',
    reference: 'docs/SCIENCE_SYNTHESIS.md A2, B6 rows L3–L5; src/models/box.ts (potential budget).',
  },
  exported: {
    term: 'Exported unequilibrated',
    definition:
      'Committed exchange carried out of the box by the outflow before it equilibrated, integrated over time (run minus twin). Each exported increment is valued at the receiving water’s final state: diluted into the background (twin) water, which then re-equilibrates with the air, so the TA part of the anomaly counts at β = (∂DIC/∂TA) at constant pCO₂ of that water at air equilibrium (plus the small effect of nutrients and sulfide at fixed TA). The part still in the box is valued at the box water’s own state. For the flushed Pernet pulse this makes the committed release ψ·G of the background water. Valuing the undiluted outflow instead (as earlier versions of this tab did) changes the committed totals of the presets by 0.4 % (flushed pulse), 1.3 % (OAE) and 1.3 % (Sanggou).',
    reference: 'docs/SCIENCE_SYNTHESIS.md B5, B6 row L5 and rule 1 (β at the final mixed state); Halloran et al. (2025) p.5; src/models/box.ts.',
  },
  downstream: {
    term: 'Realised downstream',
    definition:
      'The part of the exported exchange realised in a receiving water of given depth, wind and time at the surface: each exported increment relaxes with the receiving water’s τ_eq (evaluated at the time of export, linearised) until it leaves the surface layer. The receiving water is the counterfactual water either in situ (its own pCO₂) or brought to air equilibrium; when the background is far from air equilibrium the two give different τ_eq, so different timing downstream and, with a finite time at the surface, a different deferred share (the committed exchange is the same).',
    reference: 'docs/SCIENCE_SYNTHESIS.md B3, B6 rows L5–L6; Halloran et al. (2025) pp.5–7; src/models/box.ts.',
  },
  deferred: {
    term: 'Not yet realised (deferred)',
    definition:
      'Exported exchange the air has not yet seen: still equilibrating in the receiving water, or carried below the surface layer before equilibrating (subducted), where it can stay out of contact with the air for a long time.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L6; Halloran et al. (2025) p.5.',
  },
  inBox: {
    term: 'Still in the box',
    definition:
      'What the box water would still exchange with the air if it equilibrated now (DIC_eq − DIC, run minus twin), per m² of box.',
    reference: 'src/models/box.ts (attributable box potential).',
  },
  linear: {
    term: 'Linear expectation',
    definition:
      'For a well-mixed box with a constant τ_eq, the excess decays at 1/τ_eq + 1/τ_res: a share τ_res/(τ_res + τ_eq) is realised in the box and τ_eq/(τ_res + τ_eq) leaves with the outflow, for a pulse or a steady source, when the background water is at air equilibrium. Otherwise the share is scaled by ψ_in/ψ_eq: the local flux follows the in-situ ψ of the background water while exports and the committed exchange are booked at air equilibrium (shown as the in-situ basis). Other deviations show nonlinearity (τ_eq changes with the anomaly) or varying forcing.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B5 (with its example table), B4 (ψ in situ vs at air equilibrium).',
  },
  split: {
    term: 'Realised share of the resolved exchange',
    definition:
      'Realised locally ÷ (realised locally + exported). In the linear limit it equals τ_res/(τ_res + τ_eq) at every time when the background water is at air equilibrium (otherwise the share is scaled by ψ_in/ψ_eq), so it can be compared with the linear expectation even before the anomaly has decayed.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B4, B5; this tab.',
  },
  k: {
    term: 'Gas-transfer velocity k',
    definition:
      'The piston velocity of CO₂ across the air–sea interface, from a wind (and, for some parameterisations, current and depth) relation, scaled to the water’s Schmidt number. The air–sea flux is k·K₀·ρ·(fCO₂,air − fCO₂,water).',
    reference: 'Wanninkhof (2014), Limnol. Oceanogr. Methods 12:351–362; docs/SCIENCE_SYNTHESIS.md B1; src/processes/airsea.ts.',
  },
  horizons: {
    term: 'Halloran horizons',
    definition:
      'Over days to weeks local ocean and atmosphere dynamics dominate; over months the vertical movement of water matters; over years the surface water can reasonably be assumed to have equilibrated. Results should be reported at each.',
    reference: 'Halloran et al. (2025), Frontiers in Climate 7:1487138, p.7; docs/SCIENCE_SYNTHESIS.md B6 rule 2.',
  },
  closure: {
    term: 'Bookkeeping closure',
    definition:
      'DIC (or TA) at the end minus at the start minus every integrated source (inflow, outflow, air–sea, processes, evaporation). The model integrates each source alongside the state, so explicit Runge–Kutta steps close it to round-off for any equations: it holds by construction and confirms the bookkeeping, not the physics (a wrong sign or unit in a flux would still close). For CaCO₃ alone the tab also checks that the committed exchange per mol is within 5 % of ψ at air equilibrium, a check that such errors would fail.',
    reference: 'src/models/integrate.ts (Dormand & Prince 1980; Hairer et al. 1993); src/models/box.ts; docs/SCIENCE_SYNTHESIS.md A2, B4.',
  },
  stored: {
    term: 'Stored carbon',
    definition:
      'Carbon moved by the processes from the water into CaCO₃, organic matter or a captured gas stream (registry carbon pools). These are stocks: whether the atmosphere gains or loses CO₂ is the separate atmospheric ledger.',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 row L1, A3 rule 2; src/processes/registry.ts.',
  },
} satisfies Record<string, GlossaryEntry>;
