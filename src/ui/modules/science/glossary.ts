/**
 * Module-local glossary of the Science tab (the shared src/ui/glossary.ts is not edited here). Each entry is one or
 * two sentences in this project's words with its primary reference. Used by <Explain entry={…}/> and listed in the
 * Glossary section. Pure TS.
 */
import type { GlossaryEntry } from '../../glossary';
import { matchesQuery } from './search';

export const SCI_GLOSSARY = {
  ta: {
    term: 'Total alkalinity (TA)',
    definition:
      'The excess of proton acceptors (bases of weak acids with pK ≥ 4.5 at 25 °C and zero ionic strength) over proton donors (acids with pK < 4.5), in mol of H⁺ equivalent per kg of seawater: HCO₃⁻ + 2CO₃²⁻ + B(OH)₄⁻ + OH⁻ plus the minor bases, minus free H⁺, HSO₄⁻, HF and H₃PO₄.',
    reference: 'Dickson (1981) Deep-Sea Res. 28A:609–623; DOE (1994) ch. 2.',
  },
  explicitTA: {
    term: 'Explicit conservative alkalinity',
    definition:
      'TA written as the charge balance of conservative ions, so a process changes TA by 2ΔCa²⁺ + ΔNH₄ᵀ − ΔNO₃⁻ − ΔPO₄ᵀ − 2ΔSO₄ᵀ (plus any added Na⁺ − Cl⁻); total sulfide and DIC do not appear.',
    reference: 'Wolf-Gladrow et al. (2007) Mar. Chem. 106:287–300; synthesis A0.',
  },
  dic: {
    term: 'Dissolved inorganic carbon (DIC)',
    definition: 'DIC = [CO₂*] + [HCO₃⁻] + [CO₃²⁻], in µmol per kg of seawater; conservative on mixing by mass.',
    reference: 'Zeebe & Wolf-Gladrow (2001) ch. 1.',
  },
  co2star: {
    term: 'CO₂*',
    definition: 'Dissolved CO₂ plus the small amount of true H₂CO₃; the species in equilibrium with gaseous CO₂ through [CO₂*] = K₀·fCO₂.',
    reference: 'Weiss (1974) Mar. Chem. 2:203–215.',
  },
  beta: {
    term: 'β = (∂DIC/∂TA) at constant pCO₂',
    definition:
      'How much DIC changes per unit change in TA if the water stays at the same pCO₂ (the inverse of the isocapnic quotient Q). It sets ψ = 2β − 1 and the committed exchange of any vector, uptake = β·ΔTA − ΔDIC. Not the same as Egleston’s β_DIC or β_Alk.',
    reference: 'Humphreys et al. (2018) Mar. Chem. 199:1–11; synthesis A2.',
  },
  s: {
    term: 'Isoline slope s',
    definition:
      'Slope ΔTA/ΔDIC of a line of constant pCO₂ in TA–DIC space, s = Q = 1/β. A net vector with both components falling lowers pCO₂ if ΔTA/ΔDIC < s and raises it if > s; s is about 1.1–1.25 in the waters here, not 1.',
    reference: 'Synthesis F2; Humphreys et al. (2018).',
  },
  closedRise: {
    term: 'Closed-system CO₂* rise',
    definition:
      'The increase of dissolved CO₂* per mol CaCO₃ precipitated before any gas exchange (Zeebe’s ≈0.03). It is not the CO₂ eventually released to the air, which is ψ.',
    reference: 'Zeebe (2012) p.146; synthesis E12.',
  },
  committed: {
    term: 'Committed exchange',
    definition:
      'The CO₂ that will cross the air–sea interface once the perturbed water has fully re-equilibrated with the air; in the linear form uptake = β·ΔTA − ΔDIC (ledger L4).',
    reference: 'Synthesis A2, B6.',
  },
  realised: {
    term: 'Realised exchange',
    definition: 'The part of the committed exchange that has already happened by a given time and place (ledger L3 in the box, L5b downstream).',
    reference: 'Halloran et al. (2025) p.5–7; synthesis B6.',
  },
  exported: {
    term: 'Exported (unequilibrated) exchange',
    definition:
      'Committed exchange carried out of the box by flushing before it happened; it is displaced in space and time, not cancelled (ledger L5).',
    reference: 'Halloran et al. (2025) p.5; synthesis B5–B6.',
  },
  deferred: {
    term: 'Deferred exchange',
    definition: 'Exported exchange not realised within the accounting horizon, for example because the water is subducted (ledger L6).',
    reference: 'Halloran et al. (2025) p.5; docs/REEF_MODEL.md.',
  },
  tauEq: {
    term: 'Equilibration time τ_eq',
    definition:
      'Linearised e-folding time for CO₂ in a well-mixed layer: τ_eq = h·DIC/(k·RF·[CO₂*]). Carbonate buffering makes it many times longer than h/k for a non-reacting gas such as O₂.',
    reference: 'Synthesis B3; Zeebe & Wolf-Gladrow (2001); Jones et al. (2014).',
  },
  tauRes: {
    term: 'Residence (flushing) time τ_res',
    definition: 'Mean time water stays in the box before being replaced; it sets how much of the committed exchange happens in the box, τ_res/(τ_res + τ_eq).',
    reference: 'Synthesis B2, B5.',
  },
  k: {
    term: 'Gas-transfer velocity k (k₆₀₀, k₆₆₀)',
    definition:
      'The piston velocity of the bulk flux formula F = k·K₀·ρ·ΔfCO₂, usually parameterised by wind speed and reported at a reference Schmidt number of 600 or 660, then scaled by (Sc/Sc_ref)^−n.',
    reference: 'Wanninkhof (2014) Limnol. Oceanogr. Methods 12:351–362.',
  },
  schmidt: {
    term: 'Schmidt number Sc',
    definition: 'Kinematic viscosity of water divided by the diffusivity of the gas; it scales k between gases and temperatures.',
    reference: 'Wanninkhof (2014) Table 1.',
  },
  counterfactual: {
    term: 'Counterfactual',
    definition:
      'What would have happened without the reef or farm, under the same water and forcing. Only the difference from it (incremental flux, ledger L8) can be attributed to the reef.',
    reference: 'Halloran et al. (2025) p.6; synthesis B6, H-C 1.',
  },
  durable: {
    term: 'Durable effect',
    definition: 'The part of the atmospheric effect that persists over the accounting horizon: buried organic carbon after decay, permanently buried reduced sulfur, minus ψ-weighted net calcification (ledger L7).',
    reference: 'Synthesis B6 L7; ext:bivalve_debate D1.',
  },
  stock: {
    term: 'Stock versus removal',
    definition:
      'A carbon stock (shell CaCO₃, buried organic carbon, tissue) is carbon held somewhere; it is a removal from the atmosphere only if the processes that built it took up more CO₂ from the air than they released.',
    reference: 'Hessen et al. (2004) p.1185; synthesis A3 rule 2.',
  },
  additionality: {
    term: 'Additionality',
    definition: 'Whether an effect would not have happened without the project; for example burial that would have happened elsewhere anyway (f_cf) is not additional.',
    reference: 'Fodrie et al. (2017) p.2; synthesis C4, C7.',
  },
  permanence: {
    term: 'Permanence',
    definition: 'How long a removal lasts; Halloran treats permanent as at least several centuries, Pernet uses at least 100 years for climate relevance.',
    reference: 'Halloran et al. (2025) p.2; Pernet et al. (2025) p.7.',
  },
  taz: {
    term: 'Taphonomically active zone (TAZ)',
    definition: 'The surface layer of a reef or sediment where dead shell is still broken down and dissolved; carbon there is not yet buried.',
    reference: 'Waldbusser et al. (2013); synthesis C4.',
  },
  biodeposition: {
    term: 'Biodeposition',
    definition: 'Faeces and pseudofaeces deposited by filter feeders; trap measurements give gross deposition, not burial.',
    reference: 'Chen et al. (2025) p.4–5; synthesis C3, F11.',
  },
  nccNcp: {
    term: 'NCC and NCP',
    definition:
      'Net community calcification (CaCO₃ precipitated minus dissolved) and net community production (organic carbon fixed minus respired). A reef − control pair is split by CaCO₃-equivalent = −ΔTA/2 and DIC_org = ΔDIC − ΔTA/2.',
    reference: 'Synthesis A3 rule 5; CRIT G5a-3.',
  },
  aou: {
    term: 'AOU',
    definition: 'Apparent oxygen utilisation: O₂ saturation minus measured O₂; a tracer of respiration used with TA and DIC in a three-tracer closure.',
    reference: 'Garcia & Gordon (1992); CRIT G5a.',
  },
  rqpq: {
    term: 'RQ and PQ',
    definition: 'Respiratory quotient (CO₂ released per O₂ consumed) and photosynthetic quotient (O₂ released per CO₂ fixed).',
    reference: 'Synthesis C3 (CRIT G4-2, G5b-5).',
  },
  redfield: {
    term: 'Redfield ratio',
    definition: 'C:N:P = 106:16:1 for marine plankton organic matter; convenient but not physiologically mandated.',
    reference: 'Redfield et al. (1963); Hessen et al. (2004) p.1187.',
  },
  denitrification: {
    term: 'Denitrification',
    definition: 'Reduction of nitrate to N₂ while oxidising organic matter; +1 TA per nitrate. It adds alkalinity on net only for nitrate from outside the accounting boundary.',
    reference: 'Wolf-Gladrow et al. (2007); synthesis A1 P10–P11.',
  },
  pyrite: {
    term: 'Pyrite burial',
    definition: 'Sulfate reduction whose sulfide is buried as FeS₂; +2 TA per S, kept only while the pyrite stays buried.',
    reference: 'Synthesis A1 P15.',
  },
  oae: {
    term: 'OAE',
    definition: 'Ocean alkalinity enhancement: adding base (e.g. hydroxide) so that the water later takes up about β mol CO₂ per mol alkalinity added.',
    reference: 'Halloran et al. (2025) p.2–4.',
  },
  doccs: {
    term: 'DOCCS',
    definition: 'Direct ocean carbon capture and storage: acidify, strip CO₂, re-basify; the water returns with less DIC and the same TA, then takes up CO₂ from the air.',
    reference: 'Halloran et al. (2025) p.4–5; Hooper et al. (2025) p.4–5.',
  },
  mcdr: {
    term: 'mCDR and MRV',
    definition: 'Marine carbon dioxide removal, and its monitoring, reporting and verification.',
    reference: 'Halloran et al. (2025).',
  },
  evidence: {
    term: 'Evidence status WS / SS / MA',
    definition: 'Well supported (two or more independent sources or a direct measurement), single study or analogue, missing (needs an explicit assumption).',
    reference: 'Synthesis §0.2.',
  },
} satisfies Record<string, GlossaryEntry>;

export type SciGlossaryKey = keyof typeof SCI_GLOSSARY;

export function filterGlossary(query: string): GlossaryEntry[] {
  return Object.values(SCI_GLOSSARY)
    .filter((e) => matchesQuery(query, [e.term, e.definition, e.reference]))
    .sort((a, b) => a.term.localeCompare(b.term));
}
