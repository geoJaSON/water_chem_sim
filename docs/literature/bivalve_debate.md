# Bivalve CO2-sink debate: source extraction (key: `bivalve_debate`)

**Documents covered.** All three were read in full. Tables, equations and figure values were checked against the PDF page images.
- **A.** Pernet et al., *Reviews in Aquaculture* (2025; online 2024). Review titled "Cracking the myth".
- **B.** He, Zhu & Yan, *Reviews in Aquaculture* (2025). Letter replying to A.
- **C.** Chen et al., *PNAS* (2025). Mesocosm study claiming oyster farming is an mCDR "hotspot".

**Labels used in every table.**
- **[D]** stated in the document's text, a table or an equation.
- **[F]** read by the extractor from a figure at high zoom. Approximate (about ±2–3% of the axis span). Use for orientation, not as data.
- **[C]** computed by the extractor from document values; the formula is shown. Scripts are listed at the end.

**Ground rules.**
- Nothing is recalled from outside the three documents. Where a correct relation is cited to explain an error, its source is named. Most such sources are in Pernet's own reference list (e.g., Wolf-Gladrow et al. 2007 = Pernet ref 102; Frankignoulle et al. 1994 = Pernet ref 13).
- "Page" means PDF page. For all three PDFs this equals the journal page "N of M".
- Copyright: verbatim quotation is limited to one short quote (in C1). The "Anchor" column gives an exact locator (page, section, table row or figure panel) instead of a quote.
- **Flux sign in this file:** F_in > 0 means CO2 moves from air into water. Chen et al. use the opposite sign (negative = invasion); this is flagged wherever it matters.

---

## A. Pernet, Dupont, Gattuso, Metian & Gazeau: "Cracking the myth: Bivalve farming is not a CO2 sink"

### A1. Citation and summary

Pernet F, Dupont S, Gattuso J-P, Metian M, Gazeau F (2025). Cracking the myth: Bivalve farming is not a CO2 sink. *Reviews in Aquaculture* 17(1): e12954. doi:10.1111/raq.12954.
- Received 14 Mar 2024; revised 10 Jul 2024; accepted 11 Jul 2024. Published online in 2024, which is why B and C cite it as 2024.
- Open access, CC BY.
- Funded by the European Maritime and Fisheries Fund (CocoriCO2 project, 2020–2023). (p.1, p.8–9)

**Design.** A review/perspective with **no new field or laboratory data**. It does four things:
1. Restates the carbonate-chemistry principles of air–sea CO2 exchange, with a TA–DIC phase diagram (Fig. 1; seacarb; 15 °C; S 35).
2. Audits 51 papers on bivalves and CO2 (Table 1, Fig. 2). Each paper is classified by approach (model / experiment / observation), ecosystem (wild / farm), conclusion (source / sink / both), and whether shell and/or flesh were counted as CO2 sinks.
3. Gives a worked seacarb example: producing or dissolving 100 μmol kg−1 CaCO3 in closed seawater versus seawater re-equilibrated with the atmosphere ("open"). Conditions: 15 °C, S 35, TA 2300 and DIC 2080 μmol kg−1, pCO2 397 μatm. Result: ψ = 0.71 (Appendix A, Table A1).
4. Shows algebraically that calcification from metabolic CO2 has the same effect on seawater as calcification from HCO3− (Appendix B).

No site, season or organism conditions apply, except within the studies it cites.

### A2. Key claims and the evidence behind them

| # | Claim | Evidence given | Page |
|---|---|---|---|
| A-1 | Calcification is a CO2 source. Eq. 5 lowers TA and DIC in a 2:1 ratio and raises pCO2. Because of seawater buffering, less than 1 mol of CO2 is released to air per mol of CaCO3. | Eq. 5; Fig. 1 vectors; the Appendix A seacarb run, giving ψ = 0.71 (ψ as defined by Frankignoulle et al. 1994, ref 13). | 2, 3, 12 |
| A-2 | Shell formation stores carbon but is not a CO2 sink. Converting shell carbon to CO2-equivalents (0.12 g C, i.e. 0.44 g CO2, per g CaCO3) is wrong. | Reasoning: shell carbon comes mostly from HCO3−. The ocean's HCO3− pool comes mostly from rock weathering, not recent atmospheric CO2. | 4 (§4.1) |
| A-3 | Only about 6% of the HCO3− pool available to bivalves is anthropogenic. The paper calls this an overestimate, since the ocean is not at equilibrium. | seacarb at TA 2300, 15 °C, S 35. From 280 to 420 ppm, CO2(aq) rises 50% and HCO3− rises 7%; the HCO3− share of DIC goes from 89.5% to 92%. | 4 |
| A-4 | Calcification releases CO2 immediately. Compensating rock weathering takes more than 10,000 years, and air–sea equilibration takes weeks to years (ref 70). Calcification is therefore a short-term CO2 source. | Reservoir sizes: atmosphere about 600 Gt C, ocean about 38,000 Gt C, sediments and rocks about 90 × 10^6 Gt C. Time scales from the cited literature. | 4 |
| A-5 | Building shell from metabolic CO2 (via carbonic anhydrase) does not change the effect on seawater. It still removes 2 TA and 1 DIC per CaCO3, and still raises pCO2. | Appendix B reaction algebra. The metabolic fraction of shell carbon is usually below 10%, at most 37% (ref 74), and 45–61% in clams after several generations under ocean acidification (ref 75). | 4, 12–13 |
| A-6 | Harvesting shells is not a CO2 sink. Shells left in seawater can dissolve, which raises TA, lowers pCO2 and offsets the calcification CO2. The paper compares this to ocean alkalinity enhancement (OAE). | Eq. 5 run in reverse; the dissolution rows of Table A1; cited dissolution studies (refs 77–79). | 7 (§4.2) |
| A-7 | Harvested biomass is not sequestered: the flesh is eaten and respired. In China and Europe, shell waste is often incinerated, releasing CO2; the yearly amount is said to equal the emissions of nearly 1 million cars (ref 80). Storage must last at least 100 years to matter for climate. | Citation of ref 80 (Alonso et al. 2021). Definitions of sink and sequestration (IPCC; refs 3, 87, 88). | 7 (§4.3) |
| A-8 | Ecosystem budgets (Filgueira et al.) cover organic and inorganic carbon but leave out TA and air–sea CO2 flux. The only ecosystem study with both DIC and TA budgets (Álvarez-Salgado et al. 2022) finds mussel culture is a CO2 source. Field studies find lower TA, higher pCO2 and less CO2-uptake capacity at farms than at unfarmed controls (refs 39, 41, 47, 51), and the same at wild oyster reefs (Tomasetti et al. 2023). | Literature citations. | 7 (§4.4) |
| A-9 | Several assumptions in ecosystem budgets are unverified: (a) that bivalve CO2 is "used" by primary producers; (b) that biodeposits are permanent sinks; (c) that N excretion and denitrification are indirect sinks. | (a) If phytoplankton take up bivalve CO2, they do not take up the CO2 they otherwise would. Also, primary production is rarely CO2-limited, because of carbon-concentrating mechanisms. (b) Part of each biodeposit is remineralized, and only a small fraction of benthic organic carbon is sequestered (ref 95). Burial can be higher in anoxic fjords and in shallow subtidal oyster reefs than intertidal ones (refs 33, 28). (c) These effects need local verification. | 7 |
| A-10 | Shell-only budgets (Filgueira et al., ref 89) assign about 10% of respiration CO2 to the shell. This conflicts with the life-cycle rule of counting every flux of the product. | Reasoning. | 7–8 |
| A-11 | Whether a farm ecosystem is a net source or sink depends on season, farming practice, temperature, hydrodynamics, bathymetry, phytoplankton and nutrients. Direct measurement of DIC plus TA or pCO2 is required, and field monitoring, reporting and verification (MRV) must come before any carbon credit. | Reasoning; MRV references (refs 87, 88, 96). | 8 |
| A-12 | Bivalves are a low-emission protein. Their footprint can be cut by returning shells to the sea or by co-culture with algae. Natural reefs should be conserved, partly because they may be a buried organic-carbon reservoir (Fodrie et al. 2017). | Citations. | 8 |

### A3. Quantitative parameters

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor (locator) |
|---|---|---|---|---|---|---|
| Ocean share of anthropogenic CO2 uptake | ~25 | % of emissions | — | global (ref 8) | 2 | §2, para 1 |
| Year the remaining carbon budget for a 50% chance of meeting the Paris Agreement is spent | 2029 | year | — | at current emission rate (ref 2) | 1 | §1, para 1 |
| HCO3− fraction of DIC | 90.9 | % | — | 15 °C, S 35, pH_T 8.1, DIC 2300 μmol kg−1 | 2 | §2, para after Eq. 2 |
| CO3^2− fraction of DIC | 8.5 | % | — | same | 2 | same |
| CO2(aq) fraction of DIC | 0.6 | % | — | same | 2 | same |
| HCO3− share of DIC, pre-industrial equilibrium | 89.5 | % | — | 280 ppm, TA 2300 μmol kg−1, 15 °C, S 35, seacarb | 4 | §4.1, para 3 |
| HCO3− share of DIC, present | 92 | % | — | 420 ppm, otherwise as above | 4 | same |
| Rise in CO2(aq), 280 → 420 ppm | 50 | % | — | same | 4 | same |
| Rise in HCO3−, 280 → 420 ppm | 7 | % | — | same | 4 | same |
| Anthropogenic share of the HCO3− pool | 6 | % | stated to be an overestimate (no equilibrium) | same | 4 | same; [C] 0.07/1.07 = 0.065 |
| Atmospheric carbon reservoir | ca. 600 | Gt C | — | — | 4 | §4.1, para 3 |
| Ocean carbon reservoir | ca. 38,000 | Gt C | — | — | 4 | same |
| Sediment and rock carbon reservoir | ca. 90 × 10^6 | Gt C | — | ref 68 | 4 | §4.1, para 4 |
| Time scale of weathering compensation | >10,000 | yr | — | — | 4, 8 | §4.1 para 4; §5 |
| Time scale of air–sea CO2 equilibration | weeks to years | — | — | ref 70 (Jones et al. 2014) | 4 | §4.1, para 4 |
| Climate-relevant storage time | ≥100 | yr | — | — | 7 | §4.3 |
| Carbon content of CaCO3 (as used by budget models) | 0.12 | g C per g CaCO3 | — | stoichiometric; [C] 12.011/100.087 = 0.120 | 4 | §4.1, para 1 |
| "CO2-equivalent" of CaCO3 (a conversion Pernet calls incorrect) | 0.44 | g CO2 per g CaCO3 | — | [C] 0.120 × 44.01/12.011 = 0.440 | 4 | same |
| Metabolic-carbon fraction of shell carbonate, typical | <10 | % | — | bivalves generally (ref 74) | 4 | §4.1, last para |
| Metabolic-carbon fraction, upper bound | up to 37 | % | varies with species, age or size, and environment | ref 74 | 4 | same |
| Metabolic-carbon fraction, clams after multigenerational ocean acidification | 45–61 | % | — | *Ruditapes philippinarum* (ref 75) | 4 | same |
| Share of respiration CO2 assigned to shells in the Filgueira approach | ca. 10 | % | — | ref 89 | 7 | §4.4, last para |
| CO2 from shell incineration, China plus Europe | yearly emissions of nearly 1 million cars | — | not quantified further | ref 80 | 7 | §4.3 |
| Papers reviewed | 51 | papers | 43 model studies (including 4 Exp./Model), 8 observational or experimental | Table 1 | 4–6 | §4, para 3; Table 1; Fig. 2 |
| Model studies concluding sink / source | 28 / 15 | papers | all 28 "sink" models count shell and/or flesh as a CO2 sink | — | 4, 6 | Fig. 2b; [C] recount of Table 1 |
| Observational/experimental studies concluding source / both | 7 / 1 | papers | the one "both" is Fodrie et al. 2017 (wild oyster reefs) | — | 4 | §4, para 3 |
| Appendix A perturbation | 100 | μmol CaCO3 kg−1 | = 10 mg kg−1 ([C] 100 μmol × 100.09 g mol−1) | — | 12 | App. A, para 1 |
| Appendix A temperature / salinity | 15 / 35 | °C / — | — | — | 12 | App. A, para 2 |
| Appendix A atmospheric pCO2 (water at equilibrium) | 397 | μatm | — | — | 12 | same |
| Appendix A initial TA / DIC | 2300 / 2080 | μmol kg−1 | — | — | 12 | same |
| Closed-system calcification: change in pCO2 | +241 | μatm | — | 100 μmol kg−1 CaCO3 formed | 12 | App. A, para 3; Table A1 |
| Closed-system calcification: change in pH_T | −0.22 | pH units | — | same | 12 | same |
| Open-system calcification: total change in DIC | −171 | μmol kg−1 | −100 into CaCO3, −71 degassed to air | re-equilibrated to 397 μatm | 12 | App. A, para 4 |
| **ψ** (CO2 released to air per CaCO3 precipitated) | **0.71** | mol mol−1 | finite-difference value for a 100 μmol kg−1 step | 15 °C, S 35, TA 2300, DIC 2080, 397 μatm | 12 | App. A, para 4 |
| Open-system dissolution: DIC taken up from air | 71 in the text; 70 implied by Table A1 | μmol kg−1 | rounding: [C] 2250 − 2180 = 70 | same | 12 | App. A, para 5 |
| Slope of the 397 μatm pCO2 isoline in TA–DIC space (dTA/dDIC) | 1.17 (calcification chord); 1.18 (dissolution chord) | — | [C] 200/171 and 200/170, from Table A1 | same | 12 | derived |

**Table A1 (p.12; checked against the page image).** Carbonate parameters for production or dissolution of 100 μmol kg−1 CaCO3, before and after equilibration with the atmosphere. Conditions: 15 °C, S 35, seacarb, total pH scale. The last column is the extractor's.

| Condition | System | DIC (μmol kg−1) | TA (μmol kg−1) | pH_T | pCO2 (μatm) | HCO3− (μmol kg−1) | CO3^2− (μmol kg−1) | [C] CO2* = DIC − HCO3− − CO3^2− |
|---|---|---|---|---|---|---|---|---|
| Initial | — | 2080 | 2300 | 8.05 | 397 | 1907 | 159 | 14 |
| Production | Closed | 1980 | 2100 | 7.83 | 638 | 1862 | 94 | 24 |
| Production | Open | 1909 | 2100 | 8.01 | 397 | 1759 | 135 | 15 |
| Dissolution | Closed | 2180 | 2500 | 8.20 | 284 | 1940 | 230 | 10 |
| Dissolution | Open | 2250 | 2500 | 8.08 | 397 | 2052 | 184 | 14 |

**Pernet Table 1: the literature audit (p.5–6; reproduced from the page image; reference numbers are Pernet's).** "Shell" and "Flesh" record whether each study counted that component as a CO2 sink (Y yes, N no, NA not applicable).

| Ref | Study | Group | Approach | Ecosystem | Conclusion | Shell | Flesh |
|---|---|---|---|---|---|---|---|
| 19 | Chauvaud et al. | Clam | Model | Wild | Source | N | N |
| 20 | Martin et al. | Limpet | Experiment | Wild | Source | NA | NA |
| 6 | Tang et al. | Bivalve | Model | Farm | Sink | Y | Y |
| 21 | Lejart et al. | Oyster | Model | Wild | Source | N | N |
| 22 | Mistri & Munari | Clam | Model | Farm | Source | Y | N |
| 23 | Hily et al. | Calcifier | Model | Wild | Source | N | N |
| 24 | Mistri & Munari | Mussel | Model | Farm | Source | Y | N |
| 25 | Munari et al. | Mussel | Model | Farm | Source | Y | N |
| 26 | Jiang et al. | Scallop | Exp./Model | Farm | Source | Y | N |
| 27 | Wang et al. | Abalone | Exp./Model | Farm | Source | Y | Y |
| 28 | Fodrie et al. | Oyster | Observation | Wild | Both | NA | NA |
| 29 | Han et al. | Oyster | Exp./Model | Farm | Source | Y | N |
| 30 | Zhang et al. | Bivalve | Model | Farm | Sink | Y | Y |
| 31 | Aubin et al. | Mussel | Model | Farm | Sink | Y | N |
| 32 | Ray et al. | Bivalve | Model | Farm | Source | N | N |
| 33 | Filgueira et al. | Mussel | Model | Farm | Source | Y | N |
| 34 | Morris & Humphreys | Mussel | Model | Farm | Source | N | N |
| 35 | Han et al. | Oyster | Experiment | Farm | Source | NA | NA |
| 36 | Jansen & van den Bogaart | Mussel | Model | Farm | Sink | Y | Y |
| 37 | Turolla et al. | Clam | Model | Farm | Sink | Y | N |
| 38 | Bertolini et al. | Clam | Model | Farm | Sink | Y | N |
| 39 | Li et al. | Mollusc | Observation | Farm | Source | NA | NA |
| 40 | Ren | Bivalve | Model | Farm | Sink | Y | Y |
| 41 | Yang et al. | Scallop | Observation | Farm | Source | NA | NA |
| 42 | Álvarez-Salgado et al. | Mussel | Model | Farm | Source | N | N |
| 43 | Dong et al. | Clam | Model | Farm | Sink | Y | N |
| 44 | Gu et al. | Bivalve | Model | Farm | Sink | Y | Y |
| 45 | Lai et al. | Bivalve | Model | Farm | Sink | Y | Y |
| 46 | Liu et al. | Mollusc | Model | Farm | Sink | Y | Y |
| 47 | Liu et al. | Bivalve | Observation | Farm | Source | NA | NA |
| 48 | Martini et al. | Mussel | Model | Farm | Sink | Y | N |
| 49 | Sea et al. | Mussel | Model | Wild | Source | Y | N |
| 50 | Tamburini et al. | Bivalve | Model | Farm | Sink | Y | N |
| 51 | Ye et al. | Clam | Observation | Farm | Source | NA | NA |
| 52 | Bertolini et al. | Mussel | Model | Farm | Sink | N | Y |
| 5 | Feng et al. | Bivalve | Model | Farm | Sink | Y | Y |
| 53 | Le et al. | Bivalve | Model | Farm | Sink | Y | Y |
| 54 | Lee et al. | Oyster | Exp./Model | Wild | Sink | Y | N |
| 55 | Moore et al. | Calcifier | Model | Farm | Sink | Y | N |
| 56 | Song et al. | Bivalve | Model | Farm | Source | N | N |
| 57 | Tomasetti et al. | Oyster | Observation | Wild | Source | NA | NA |
| 58 | Xu et al. | Bivalve | Model | Farm | Sink | Y | Y |
| 59 | Zavell et al. | Bivalve | Model | Wild/Farm | Sink | Y | N |
| 60 | Gao et al. | Mollusc | Model | Farmed | Sink | Y | Y |
| 61 | Guo & Nie | Mollusc | Model | Farmed | Sink | Y | Y |
| 62 | Hao et al. | Mollusc | Model | Farmed | Sink | Y | Y |
| 63 | Li et al. | Mollusc | Model | Farmed | Sink | Y | Y |
| 64 | Li et al. | Mollusc | Model | Farmed | Sink | Y | Y |
| 65 | Liu et al. | Scallop | Model | Farmed | Sink | Y | Y |
| 66 | Tan et al. | Oyster | Model | Farmed | Sink | Y | Y |
| 67 | Van In & O'Connor | Oyster | Model | Farmed | Sink | Y | Y |

Notes on the audit table:
- Ref 54 (Lee et al. 2024) concerns the European flat oyster *Ostrea edulis*; the species comes from the reference title (p.10).
- **[C] A recount matches the paper's text and Fig. 2b:**
  - Models counting shell and/or flesh as a CO2 sink: 28 conclude sink, 8 conclude source.
  - Models not counting them: 7 conclude source, none conclude sink.
  - Observational/experimental studies: 7 conclude source, 1 concludes both.
- **Oyster-specific rows:**
  - Lejart 2012: model, source.
  - Fodrie 2017: observation, both.
  - Han 2017: exp./model, source.
  - Han 2020: experiment, source.
  - Lee 2024 (*O. edulis*): exp./model, sink.
  - Tomasetti 2023: observation, source.
  - Tan 2024 and Van In & O'Connor 2024: model, sink.

**Fig. 1 (p.3), a candidate preset view for Module 2.**
- Settings: 15 °C, S 35, seacarb.
- Axes: DIC 2000–2150 and TA 2150–2450 μmol kg−1. pCO2 isolines are labelled on a colour legend spanning 200–1400 μatm.
- Vectors drawn:
  - CaCO3 production: down-left, 2:1
  - CaCO3 dissolution: up-right
  - photosynthesis: left, with a slight rise in TA
  - respiration: right, with a slight fall in TA
  - CO2 uptake: right, DIC only
  - CO2 release: left, DIC only
- The vectors cross at about DIC 2080, TA 2300, the Appendix A state [F].

### A4. Equations and stoichiometries (as written; checked against the page images)

| Eq. | As written | Variables | Page | Assessment |
|---|---|---|---|---|
| 1a | CO2(aq) + H2O ⇌ H2CO3 | — | 2 | Correct. |
| 1b | H2CO3 ⇌ HCO3− + H+ | — | 2 | Correct. |
| 1c | HCO3− ⇌ CO3^2− + H+ | — | 2 | Correct. |
| 2 | DIC = [CO2(aq)] + [HCO3−] + [CO3^2−] | concentrations | 2 | Correct under the usual convention that CO2(aq) here includes H2CO3 (CO2*). |
| 3 | TA = [HCO3−] + 2[CO3^2−] + [OH−] − [H+] + minor compounds | — | 2 | Correct but abbreviated. The simulator needs the full Dickson definition, including borate, phosphate, silicate, NH3, HS−, HSO4− and HF. |
| 4 | CO2 + H2O ⇌ CH2O + O2 | — | 2 | Correct for carbon only. With no nutrients in the equation, TA does not change. Pernet's own Fig. 1 caption says photosynthesis and respiration change TA slightly through nutrient uptake and release. The sign of that change depends on the N source (see C4). |
| 5 | Ca2+ + 2HCO3− ⇌ CaCO3 + CO2 + H2O | — | 2 | Correct as a net reaction. The paper states that less than 1 mol of CO2 actually reaches the air per mol of CaCO3; that ratio is ψ. |
| App. B (i) | CO2 + H2O + Ca2+ ⇔ CaCO3 + 2H+ | metabolic-CO2 route | 12 | Correct. |
| App. B (ii) | 2HCO3− + 2H+ ⇔ 2CO2 + 2H2O | the released H+ is titrated by HCO3− | 13 | Correct. |
| App. B (iii) | 2HCO3− + Ca2+ ⇔ CaCO3 + CO2 + H2O | net result, (i) + (ii) | 13 | Correct. [C] The 2H+, the H2O and one CO2 cancel exactly. |
| ψ | ψ = (CO2 released to the atmosphere) / (CaCO3 precipitated), once the water is back at the initial atmospheric pCO2 | Frankignoulle et al. 1994 (ref 13) | 12 | Correct definition. Here 71/100 = 0.71. |

**Errors and imprecisions.** All are minor, and none changes the core argument.
1. **p.4.** The text describes calcification as a 2:1 decrease in the TA-to-DIC *ratio*. It should say that TA and DIC decrease in a 2:1 ratio.
2. **p.2: wrong threshold.** The paper says that if DIC falls faster than TA, pCO2 falls, and if TA falls faster than DIC, pCO2 rises. The real threshold is the slope of the pCO2 isoline in TA–DIC space, not 1.
   - From Pernet's own Table A1, that slope is about 1.17 at the Appendix A state [C].
   - So a process that lowers both TA and DIC with 1 < ΔTA/ΔDIC < ~1.17 still lowers pCO2.
   - In general the threshold is the constant-pCO2 slope, which follows from the buffer factors of Egleston et al. (2010). The simulator should compute it rather than assume 1.
3. **Appendix A, p.12.** The dissolution results cite "(Table 1)" but mean Table A1. The text says 71 μmol kg−1 is absorbed on dissolution, but Table A1 implies 70 (2250 − 2180).
4. **Appendix B, p.12.** Carbonic anhydrase is first described as converting HCO3− to CO2, and the next sentence uses the opposite direction (CO2 to HCO3−). The enzyme catalyses both directions, so the conclusion stands; only the wording is inconsistent.
5. **p.2 vs p.12.** The speciation example uses "DIC 2300", while Appendix A uses TA 2300 and DIC 2080. This is harmless, because species fractions at fixed pH, T and S do not depend on DIC.
6. **p.4.** The 280 and 420 values are atmospheric mole fractions in ppm (xCO2), while Appendix A uses pCO2 in μatm. The paper does not say how it converted between them.

### A5. Carbonate-system methods
- **Software:** the R package seacarb (ref 11: Gattuso et al., seacarb v3.3.3, 2024), used for Fig. 1, the p.4 calculations and Appendix A. CO2SYS (refs 100, 101) is named as an equivalent tool. (p.3, 4, 12)
- **Constants:** K1/K2, KSO4, KF, total boron, pressure and nutrients are **not stated**. The inference that seacarb v3.3.3 defaults were used is the extractor's assumption, not the paper's. Any reproduction must test it.
- **pH scale:** total (pH_T) (p.2; Table A1).
- **Conditions:** 15 °C and S 35 throughout. Atmospheric pCO2 is 397 μatm in Appendix A; xCO2 is 280 or 420 ppm on p.4.
- **Gas exchange:** not modelled over time. Only the two end-states are shown: closed (no exchange) and open (fully re-equilibrated to 397 μatm). The equilibration time is cited only qualitatively, as weeks to years (ref 70).
- **How CO2 release was computed:** as ψ, the change in DIC needed to return to the initial pCO2 at the new TA.

### A6. Guidance for the simulator

**Module 1 (chemistry engine): validation targets**

*V-A1. Table A1, five states.*
- Inputs: (TA, DIC) pairs of (2300, 2080), (2100, 1980), (2100, 1909), (2500, 2180) and (2500, 2250) μmol kg−1.
- Fixed settings: 15 °C; S 35; pressure 0 dbar (surface); total pH scale.
- Assumed settings (not stated in the paper): nutrients 0; seacarb default constants.
- Expected outputs: pH_T, pCO2, HCO3− and CO3^2− as in Table A1, which are rounded to integers and to 0.01 pH.
- Suggested acceptance (the extractor's, not the paper's): agreement within that rounding. A larger mismatch should trigger a check of the constant set before it is treated as an engine bug.
- Also run the two open-system states the other way, starting from TA and pCO2 397 μatm. DIC should come out at 1909 and 2250.

*V-A2. Speciation (p.2).*
- At 15 °C, S 35 and pH_T 8.1, DIC should split into HCO3− 90.9%, CO3^2− 8.5% and CO2 0.6%, whatever the DIC.

*V-A3. Anthropogenic change (p.4).*
- At TA 2300, 15 °C, S 35, the HCO3− share of DIC should be 89.5% at 280 ppm and 92% at 420 ppm.
- Between those two states, CO2(aq) should rise 50% and HCO3− 7%.
- State how xCO2 is converted to pCO2; Pernet does not.

*V-A4. ψ (p.12).*
- Start from the Appendix A initial state and precipitate 100 μmol kg−1 CaCO3 in a closed system. Expect pCO2 +241 μatm and pH −0.22.
- Re-equilibrate to 397 μatm. Expect DIC −171 and ψ = 0.71.
- Dissolution should give an uptake of 70–71 μmol kg−1.
- Report both the finite-step ψ (for this 100 μmol step) and the instantaneous ψ at the state. They differ slightly, so label which one is shown.

*Unit-test identity [C].*
- Take a calcification step that changes TA by −2n, followed by re-equilibration to the starting pCO2.
- Then ψ = 2/s − 1, where s is the slope of the pCO2 isoline in TA–DIC space (dTA/dDIC at constant pCO2).
- With Table A1's s = 200/171 = 1.170, this gives ψ = 0.710, matching the paper.

**Module 2 (process lab)**
- Use Fig. 1 (15 °C, S 35; DIC 2000–2150, TA 2150–2450) as a preset view.
- Process vectors, written as change in TA : change in DIC:
  - calcification: −2 : −1
  - dissolution: +2 : +1
  - air–sea exchange: 0 : ±1
  - photosynthesis and respiration: DIC ∓1, with the TA change set by the nutrient stoichiometry (see C4). Pernet's Eq. 4 gives zero TA change.
- Add a "metabolic CO2 fraction" slider covering 0–61%, the range reported on p.4. Per Appendix B it **must not change the seawater vector**; it can be shown for physiology or isotope teaching only.
- In the running CO2 tally, keep "carbon stored in CaCO3" and "atmospheric CO2 removed or added" as separate counters (section 4.1 heading, p.4).
- Show the closed result (instant) and the open result (equilibrated) side by side, as in Table A1.

**Module 3 (time and exchange)**
- Pernet gives only the two end-states. The simulator should show the path between them, from the closed state to the open state, with user-set depth, gas transfer velocity and residence time.
- The ψ realised within a finite time is at most the equilibrium ψ.
- "Weeks to years" (p.4, ref 70) can be cited as the plausible range for equilibration time. The paper gives no number specific to farms.

**Module 4 (reef box model)**
- Shell fate options, each with its effect on the ledger:
  - Left on the reef: dissolves where Ω < 1, adding TA and CO2 uptake (p.7).
  - Harvested and stored on land: no further chemistry; the calcification CO2 stands.
  - Incinerated or calcined: CO2 to the atmosphere (p.7).
  - Flesh: harvested, eaten and respired, so its carbon returns to the atmosphere (p.7).
- Organic-carbon burial must be a site-verified input, not an assumption. Pernet gives no rate. It notes qualitatively that burial is higher on subtidal than intertidal reefs (ref 28) and in anoxic settings (p.7).
- Pernet names denitrification as a possible indirect sink that needs local verification (p.7). Model it as an explicit TA-producing process rather than a lump-sum credit; the TA effect is given by Wolf-Gladrow et al. 2007 (Pernet ref 102).

### A7. Caveats, disputes, and where Pernet overreaches
1. **ψ is given for one set of conditions only.** The 0.71 applies to 15 °C, S 35, TA 2300 and 397 μatm.
   - ψ varies with T, S, TA and pCO2 and must be computed for each site. Estuarine reef waters differ from this open-ocean example.
   - ψ is an equilibrium (long-run) value. Over a water parcel's residence time, the fraction actually realised can be smaller.
   - Pernet notes that equilibration takes weeks to years, but does not quantify this for farms or reefs. It also does not discuss water leaving before it equilibrates, i.e. the downstream MRV problem.
2. **The argument about where HCO3− comes from is not the deciding one.** The point that only about 6% of HCO3− is anthropogenic, with most of it from weathering (p.4), is not what makes calcification a CO2 source.
   - Even if all the HCO3− came from the atmosphere, calcification would still raise pCO2 and release about ψ mol of CO2 per mol of CaCO3.
   - What decides it is the counterfactual change in air–sea flux, which Pernet's Appendix A demonstrates correctly. The simulator should lead with the ψ argument and treat provenance as background.
3. **"Return shells to the sea" is itself unverified.** The offset requires three things the paper does not quantify:
   - dissolution actually happening, which needs Ω < 1 microhabitats such as sediment porewater (kinetics are cited, refs 77–79);
   - the dissolution products reaching the surface;
   - those products then equilibrating with the air.
   So the proposal does not meet the MRV standard the paper demands of sink claims.
4. **The shell-incineration statement is broad.** The claims about China and Europe (p.7), and that most shells are incinerated (p.8), rest on one reference (ref 80). The paper gives no data on how shells are actually disposed of.
5. **The TA effect of photosynthesis and respiration is understated.** Describing it as negligible (p.2) understates it in nutrient-rich coastal water, and its sign depends on the N source (NH4+ or NO3−). Pernet's own Fig. 1 shows a small TA change.
6. **Vote counting.** Table 1 classifies papers by their stated conclusion and does not weight study quality.
   - The observational "source" studies show local differences in water chemistry (lower TA and higher pCO2 at farms).
   - Most of them do not resolve ecosystem-scale or long-term burial effects either, so the same scale caveat applies to both sides.
   - Pernet itself concedes Fodrie et al. as a study finding both outcomes.
7. **Alkalinity from anaerobic processes is not quantified.** In biodeposit-rich sediments, sulfate reduction with pyrite burial, and denitrification, can add TA and partly offset the TA lost to calcification. Pernet mentions denitrification only, qualitatively (p.7). This matters for reef box models.
8. **A forecast is presented as a conclusion.** The statement that an ecosystem-wide evaluation is unlikely to change the verdict (p.8) is a prediction, not a finding. Chen et al. (2025, document C) appeared later, with direct mesocosm flux measurements.

---

## B. He, Zhu & Yan 2025: "The Legend Continues: The Critical Evidence Showing the Bivalve Farming Is a Carbon Sink With a Novel Budget Framework"

### B1. Citation and summary
He J, Zhu Z, Yan X (2025). The legend continues: the critical evidence showing the bivalve farming is a carbon sink with a novel budget framework. *Reviews in Aquaculture* 17: e70001. doi:10.1111/raq.70001.
- Received 16 Sep 2024; revised 22 Jan 2025; accepted 2 Feb 2025.
- © John Wiley & Sons Australia. A 3-page letter. (p.1)

**Design.** A reply to document A with **no new data**; the paper's data-availability statement says so (p.2).
- It argues for an ecosystem-wide carbon budget for mussel farms, built on a "3M" (microalgae–mussel–microbiota) consortium.
- Its only evidence is the authors' own earlier paper: He et al. 2024, *Science of the Total Environment* 951: 175699 (the letter's ref 6). The letter reports that paper as showing mussel farming to be a weak carbon sink with seasonal variation.
- The letter gives no site, dates, conditions or measured values.
- A file titled "Ne et al Hidden acceleration pump carbon sequestration" in the source folder appears, from the title, to be that 2024 paper. It was not read for this extraction, and its data should be checked there.

### B2. Key claims and evidence

| # | Claim | Evidence in the letter | Page |
|---|---|---|---|
| B-1 | The authors say their air–sea CO2 flux observations are definitive evidence that mussel farming is a weak carbon sink, limited by season. | Citation of ref 6 only; no values given. | 1 |
| B-2 | Twenty-eight studies since Tang et al. (2011), drawing on field observation, experiments and modelling, support bivalve farming as a CO2 sink. | Citation of Pernet (ref 1). | 1 |
| B-3 | Feng et al. (2023) found that farmed shellfish sequester carbon more efficiently and intensely than planted forests in China. | Citation (ref 8). | 1 |
| B-4 | A new budget framework: carbon fixation (by phytoplankton and by "carbon-fixing microbiota", CFM) plus carbon sequestration (the cumulative efficiency of recalcitrant carbon, RC). | Conceptual; Fig. 1 schematic. | 1–2 |
| B-5 | Component ①: mussel feeding speeds up the turnover of microalgae, increasing atmospheric CO2 fixation relative to mussel-free zones, especially during spring and summer blooms. | Conceptual; ref 6. | 2 |
| B-6 | Component ②: mussels recruit functional microbes (CFM; aerobic anoxygenic phototrophic genera, ref 12) that fix DIC, such as HCO3−, in the water column and sediment. | Conceptual; refs 6, 12. | 2 |
| B-7 | Component ③: a "mussel pump" speeds the downward transport of phytoplankton carbon and changes sediment organic matter and microbes, so recalcitrant carbon should be added to the budget. Components ④ (hard shell) and ⑤ (soft tissue) are kept as conventional components. | Conceptual. | 2 |
| B-8 | Research needs: quantify carbon capture and burial capacity, the seasonal variability of carbon flux, and how recalcitrant carbon accumulates in sediment. | — | 2 |

### B3. Quantitative parameters
The letter reports no physical, chemical or biological parameter values. Its only numbers are bibliographic:

| Parameter | Value | Units | Range | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Studies claimed to support "sink" | 28 | papers | — | taken from Pernet's Table 1 | 1 | para 1 (citing ref 1) |
| Start of the "sink" literature | 2011 | year | — | Tang et al. (ref 7) | 1 | para 1 |

Fig. 1 (p.2) was checked at high zoom. It is a schematic only. The CFM heat maps use an illustrative 1–100 "Abundance" scale with no data. Both panels, mussel-free and mussel-farm, show a red CO2 efflux arrow ([F], qualitative).

### B4. Equations and stoichiometries
None.

The framework is a list of carbon stocks: fixation, recalcitrant carbon, shell and tissue. It has no air–sea flux term, no TA term, and no CO2-release terms (respiration, or the ψ release from calcification). See B7.

### B5. Carbonate-system methods
None. The letter contains no carbonate chemistry, software, constants, pH scale or gas-exchange method.

### B6. Guidance for the simulator
He's components can be offered as optional hypothesis toggles in Modules 2 and 4. Each needs a built-in coupling so that it cannot be counted on its own:

- **① Turnover.** Not a flux term in itself. Represent it only through net community production: gross production minus the respiration of all heterotrophs, bivalves included, plus calcification. A faster turnover rate alone must not create a sink.
- **② CFM / chemoautotrophic DIC fixation.** Tie it to the supply of reduced compounds (NH4+, sulfide). These come from the breakdown of organic matter, which has already released CO2. Apply the TA vectors of the linked processes. For nitrification (NH4+ + 2O2 → NO3− + 2H+ + H2O, as written in Chen's Fig. 4, document C), TA falls by 2 per N.
- **③ Recalcitrant carbon.** Treat it as the buried or permanent fraction of deposited organic carbon, with a user-set range and Monte Carlo uncertainty. The letter provides no values.
- **④ Shell and ⑤ tissue must never enter as CO2-sink terms.** Shell enters through the calcification vector and ψ (document A). Tissue enters as a harvest export that is respired when eaten.

The emphasis on seasonality (B-1, B-8) supports running Module 3 over a full year rather than a single season.

### B7. Caveats, disputes and weaknesses
1. **No data.** Definitive evidence is claimed (p.1), but the only support is the authors' own 2024 paper. Nothing in the letter can be checked or used as model input.
2. **It misrepresents Pernet's Table 1.**
   - Per that table and Fig. 2b, all 28 "sink" studies are budget models (27 Model and 1 Exp./Model); none is observational. Every one of them counts shell and/or flesh as a CO2 sink ([C], recount in A3).
   - He also cites refs [2, 3] (Munari et al. 2013; Lejart et al. 2012) as showing that farming contributes minimally to a carbon sink. Pernet's Table 1 classifies both as concluding **source**.
   - Lejart et al. studied a *wild* invasive oyster population, not a farm.
3. **Gross fixation is not net removal.** Faster grazing turnover recycles carbon through respiration. Air–sea flux depends on the net change in DIC and TA, which sets pCO2. The framework has no respiration, calcification-CO2 (ψ) or TA terms, which is exactly the omission Pernet identifies in ecosystem budgets (A-8, p.7).
4. **Chemoautotrophic fixation is coupled to other processes.** It is powered by reduced compounds that come from the breakdown of organic matter. Nitrification lowers TA by 2 per N, which raises pCO2. Counting CFM fixation as an extra sink without these linked fluxes double-counts.
5. **Shell (④) and tissue (⑤) are kept as sink components.** This contradicts the TA/ψ chemistry: calcification releases CO2 (document A, Appendix A), and tissue is eaten.
6. **No baseline or MRV design.** The letter gives no counterfactual (a mussel-free control), no spatial boundary, and no test of whether recalcitrant carbon is permanent.
7. **Where He has a fair point.** Ecosystem effects such as biodeposition and burial, plankton dynamics and seasonality are legitimate parts of a complete budget, and Pernet §4.4 also accepts this (p.7–8). Both sides call for measuring burial and seasonal flux.

---

## C. Chen et al. 2025: "Oyster farming acts as a marine carbon dioxide removal (mCDR) hotspot for climate change mitigation"

### C1. Citation and summary
Chen X-W-J, Zhang Z, Pan M-J, Liu Y, Li C-L, Zhou Y-G, Li L, Dong X, Dong Y-W, Li J-Y, Liu S-M, Wang X-N, Tian S-J, Liu Y, Zhang J-H, Qiu Y-G, Wang X-G, Cai W-J, Tian X-L, Kao S-J, Dong S-L (2025). Oyster farming acts as a marine carbon dioxide removal (mCDR) hotspot for climate change mitigation. *PNAS* 122(36): e2504004122. doi:10.1073/pnas.2504004122.
- Received 20 Feb 2025; accepted 29 Jul 2025; published 2 Sep 2025.
- Licence CC BY-NC-ND 4.0. (p.1)

**Setup (p.2, p.6–7).**
- 15 field mesocosms, each 10 × 10 × 1.5 m3, giving a water depth h of 1.5 m. They are lined with PE-coated fabric and sit inside a 100 × 150 m2 seawater pond at a mariculture farm on the southern coast of Bohai Bay, China.
- 5 treatments, 3 replicates each: a control without oysters, and Pacific oyster *Crassostrea gigas* at 0.5, 1, 2 and 4 individuals m−2 (Oy0.5–Oy4.0).
- Run from 8 Jun to 6 Oct 2023 (120 d), sampled every 20 d between 07:00 and 10:00.
- Water temperature 20.7–29.0 °C; salinity 29.0–29.8 per the text (see C7).
- Initial DIC 2455 ± 19 and TA 2750 ± 27 μmol kg−1.
- All systems were fertilized after each sampling with 1.0 mg N L−1 (as NH4Cl) and 0.25 mg P L−1 (as KH2PO4), released from slow-release containers.
- Water exchange was described as minimal: only top-ups to replace evaporation and leakage.

**Measurements.**
- Water: temperature, salinity, pH (electrode), Chl-a, TA (titration), DIC and DOC (TOC analyzer), POC.
- Metabolism: primary production by light–dark bottle incubations.
- Air–sea CO2 flux by two methods: computed from the carbonate system (FCO2-C) and measured with a chamber analyzer (FCO2-D).
- Sediment-trap organic carbon (SOC), and oyster shell and tissue carbon.
- From these, net community production (NCP) and net community calcification (NCC) were derived from ΔDIC and ΔTA, and a mass-balance "Carbon Influx Metric" (CIM) was calculated.
- Field support: satellite Chl-a maps (Sentinel-2 and GOCI-II, August 2021) of two large farms, Rongcheng and Rushan, and an in-situ Chl-a and dissolved-oxygen transect at Rushan on 23 Aug 2024.

**Missing material.** The SI Appendix (Figs S1–S4, Table S1) is cited but **is not in the source folder**. Anything the main text defers to the SI could not be checked, including the FCO2-C method and the FCO2-C vs FCO2-D comparison.

**Headline claim** (abstract, p.1; the one verbatim quote in this file): "the net carbon sequestered by oyster-driven organic carbon production is 2.39 times greater" than the CO2 sequestered in oyster shells.

### C2. Key claims and evidence

| # | Claim | Evidence | Page |
|---|---|---|---|
| C-1 | Oysters suppress phytoplankton in the early stage by grazing. In the middle stage, moderate densities stimulate it (Oy2.0 > Oy1.0 > Oy0.5 > Oy4.0). The densest treatment, Oy4.0, suppresses Chl-a and primary production throughout (the authors' clarity effect). | Fig. 1B, C (Chl-a; light–dark bottle primary production). | 2–3 |
| C-2 | Every system, the control included, was autotrophic: production/respiration (P/R) > 1, later stated as > 1.2. Oy1.0 and Oy2.0 raised P/R above the control. | Fig. 1D. | 3 |
| C-3 | DIC and TA both fell as stocking density rose, and CO2 influx tracked DIC. FCO2-C correlated positively with chamber FCO2-D, and was consistently lower than FCO2-D. | Fig. 1E–G; SI Fig. S2 (not available). | 3 |
| C-4 | DIC fell faster than TA in every treatment except Oy4.0 in the late stage. This raised pH and favoured CO2 uptake. | Fig. 1H (ΔTA vs ΔDIC relative to the control); Fig. 1I. | 3 |
| C-5 | NCP was higher in the oyster systems than in the control, and much larger than NCC. | Fig. 1J, K. | 3 |
| C-6 | Net carbon yield from the oysters (harvested C minus seeded C) was 1.55 ± 0.05 to 8.02 ± 0.83 g C m−2, rising with density. Shell made up 91% of it on average. | Fig. 1L (the text says "Fig. 1K", a typo). | 3 |
| C-7 | Filter feeding increases organic-carbon sedimentation: SOC rose with density. ΔPOC and ΔDOC peaked at Oy1.0–Oy2.0 and were suppressed at Oy4.0. | Fig. 2A–D; SI Figs S3–S4. | 3–4 |
| C-8 | CIM for the oyster systems was 18.8–27.5 g C m−2, significantly above the control. CIM_F (CIM relative to the control) averaged about 2.39 × the net shell carbon yield and about 1.39 × the "C released from NCC". | CIM equation; Fig. 2E; Table 1. | 4–5 |
| C-9 | Satellite maps show lower Chl-a inside the Rongcheng and Rushan farms (August 2021). The in-situ transect shows lower Chl-a and DO inside the farm and higher Chl-a around it. DO below 100% saturation inside the farm indicates substantial respiration, which the authors compare to Oy4.0. | Fig. 3. | 4 |
| C-10 | At the farm site itself, oyster farming produces a CO2 efflux compared with nearby sea. At the whole-ecosystem scale (the farm plus the wider area it affects) it produces a CO2 influx, as in the mesocosms. | Fig. 4, which is conceptual only. | 5–6 |
| C-11 | Bivalve farming should be included in mCDR, blue-carbon frameworks and carbon trading. Life-cycle emissions equal 11.8% (Manila clam) and 37.7% (Mediterranean mussel) of the carbon the paper describes as sequestered in their shells. Chinese bivalve farming in 2022 "sequestered" about 4.09 Mt C, more than half of it as SOC. | Refs 9, 40, 41, 42; scaling from Table 1. | 6 |
| C-12 | The authors' own caveats: the result is a snapshot of the budget at one moment; part of the SOC may be respired, overstating sequestration; in turbid farms that receive organic matter from outside, production may not increase and respiration and calcification would dominate. | Text. | 4–5 |

### C3. Quantitative parameters
±-values are mean ± SD with n = 3, per the Methods. The Fig. 1 caption says the error bars are SEM instead (see C7).

**Design and site**

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Mesocosm size | 10 × 10 × 1.5 | m3 | 15 units | PE-lined; inside a 100 × 150 m2 pond | 6 | Methods, Experimental Mesocosms |
| Water depth h | 1.5 | m | — | from the stated volume [D]; consistent with the ΔDIC values in Fig. 2D [C] | 6 | same |
| Location | 37.0736–37.0747 °N; 19.4819–19.4836 °E as printed | ° | a longitude of 19.48 °E is not in China (Fig. 3A maps Shandong at about 121–122.5 °E); probably 119.48 °E (extractor's inference) | southern Bohai Bay | 6 | same |
| Inlet screen mesh | 0.18 | mm | — | on the siphon, to keep seston out | 6 | same |
| Wall cleaning | every 2 | d | — | to prevent epiphytes | 6 | same |
| Study period | 8 Jun – 6 Oct 2023 | — | 120 d; 7 samplings at 20-d intervals, 07:00–10:00 | — | 7 | Methods, Sample Collection |
| Species | *Crassostrea gigas* | — | — | from a Shandong farm; acclimated 2 weeks | 6 | Experimental Organisms |
| Initial oyster size | 24.48 ± 0.08 | **units not given** | — | selected for uniform size | 6 | same |
| Stocking densities | 0, 0.5, 1.0, 2.0, 4.0 | ind m−2 | n = 3 each | — | 6 | Experimental Design |
| Same, per volume | 0, 0.33, 0.67, 1.33, 2.67 | ind m−3 | [C] density ÷ 1.5 m | — | — | derived |
| N fertilizer per addition | 1.0 (= 71.4 μmol N L−1 [C]) | mg N L−1 | after each sampling | NH4Cl | 6 | Experimental Design |
| P fertilizer per addition | 0.25 (= 8.07 μmol P L−1 [C]) | mg P L−1 | after each sampling; N:P 8.85 mol mol−1 [C] | KH2PO4 | 6 | same |
| Cumulative fertilizer, assuming 6 additions (days 0–100) | ~428 N; ~48 P | μmol L−1 | [C]; the number of additions is inferred from the statement that fertilizer was added after each sampling | — | 6–7 | derived |

**Physics and chemistry**

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Water temperature | 20.7–29.0 [D] | °C | by date [F]: 25.9, 26.0, 29.2, 27.9, 24.8, 23.3, 20.6 | surface, 0.2 m | 2 | Results, para 2; Fig. 1A |
| Salinity | 29.0–29.8 [D] | — | by date [F]: 29.0, 29.0, 29.5, 29.8, **30.7**, 29.8, 29.6. The 27 Aug value is outside the stated range. | surface | 2 | same |
| Initial DIC | 2455 ± 19 | μmol kg−1 | — | 8 Jun | 2 | Results, para 2 |
| Initial TA | 2750 ± 27 | μmol kg−1 | — | 8 Jun | 2 | same |
| DIC over time, control | ~2445 → low of ~2330 (late Aug) → ~2400 | μmol kg−1 | [F] | — | 2 | Fig. 1E |
| DIC over time, Oy4.0 | ~2436 → low of ~2004 (27 Aug) → ~2057 | μmol kg−1 | [F] | — | 2 | Fig. 1E |
| TA at the end (6 Oct) | Ctrl ~2755; Oy0.5 ~2714; Oy1.0 ~2590; Oy2.0 ~2520; Oy4.0 ~2354 | μmol kg−1 | [F]; starting values ~2730–2770 | — | 2 | Fig. 1F |
| Change in DIC over 120 d (end − start, signed) | Ctrl −0.85; Oy0.5 −1.6; Oy1.0 −4.1; Oy2.0 −6.0; Oy4.0 −6.6 | g C m−2 | [F] | — | 4 | Fig. 2D |
| pH (electrode; NBS-type calibration buffers) | ~8.03 (8 Jun) → ~8.20–8.35 (6 Oct) | — | [F]; stated accuracy ±0.02 [D] | sampled 07:00–10:00 | 2, 7 | Fig. 1I; Methods |
| FCO2-C on 8 Jun (Chen's sign: **positive = efflux**) | +5 to +6.5, all treatments | mmol m−2 d−1 | [F] | — | 2 | Fig. 1G |
| Lowest FCO2-C (strongest influx) | Ctrl ~−9 (16 Sep); Oy2.0 ~−14 (16 Sep); Oy4.0 ~−13 (7 Aug) | mmol m−2 d−1 | [F] | — | 2 | Fig. 1G |
| FCO2-C vs FCO2-D | FCO2-C consistently lower than FCO2-D; the two are positively correlated | — | size of the difference given only in SI Fig. S2 (unavailable) | — | 3 | Results, para after P/R |

**Biology and metabolism**

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Chl-a at the end (6 Oct) | Ctrl ~9.8; Oy0.5 ~10.3; Oy1.0 ~12.8; Oy2.0 ~14.7; Oy4.0 ~6.2 | μg L−1 | [F]; starting value ~2.2 | — | 2 | Fig. 1B |
| Primary production (light–dark bottles), late stage | Ctrl ~1.1; Oy0.5 ~1.15; Oy1.0 ~1.25; Oy2.0 ~1.3; Oy4.0 ~0.87 | g O2 m−2 d−1 | [F]; starting value ~0.4 | — | 2 | Fig. 1C |
| P/R | 1.1–2.05 overall; Oy4.0 1.1–1.4 | — | [F]. The text says > 1, then later > 1.2. | bottle incubations, which exclude the oysters | 2–3 | Fig. 1D |
| NCP | Ctrl ~2.5–9.3; Oy2.0 up to ~19.8; Oy4.0 ~8.3–17.6 | μmol L−1 d−1 | [F] | per 20-d interval | 2 | Fig. 1J |
| NCC | Ctrl −0.1 to 1.75; Oy0.5 0.15–1.9; Oy4.0 1.9–3.8 | μmol L−1 d−1 | [F] | per 20-d interval | 2 | Fig. 1K |
| Net oyster carbon yield (harvest − seed) | 1.55 ± 0.05 (Oy0.5) to 8.02 ± 0.83 (Oy4.0) | g C m−2 | over 120 d | shell plus tissue | 3 | Results, "Closing the Carbon Budget" |
| Shell share of net carbon yield | 91 | % | mean over densities | — | 3 | same |
| SOC (sediment traps) | Ctrl ~9.5; Oy0.5 ~11.3; Oy1.0 ~12.4; Oy2.0 ~15.4; Oy4.0 ~21.2 | g C m−2 | [F] | over 120 d | 4 | Fig. 2A |
| ΔPOC | Ctrl ~2.75; Oy0.5 ~3.55; Oy1.0 ~5.65; Oy2.0 ~6.95; Oy4.0 ~1.75 | g C m−2 | [F] | over 120 d | 4 | Fig. 2B |
| ΔDOC | Ctrl ~3.35; Oy0.5 ~3.9; Oy1.0 ~4.85; Oy2.0 ~5.55; Oy4.0 ~2.15 | g C m−2 | [F] | over 120 d | 4 | Fig. 2C |
| CIM, oyster systems | 18.8–27.5 | g C m−2 | over 120 d | — | 4 | Results, after the CIM equation |
| CIM by treatment | Ctrl ~15.0; Oy0.5 ~18.8; Oy1.0 ~21.9; Oy2.0 ~27.5; Oy4.0 ~26.6 | g C m−2 | [C] top of each Fig. 2E stacked bar plus the signed ΔDIC. This matches the 18.8–27.5 range and reproduces Table 1's CIM_F within ~2%. | — | 4 | Fig. 2E |

**Chen Table 1 (p.5; exact values, checked against the page image). Carbon budgets of the oyster systems, mg C m−2 d−1.** ± is SD (n = 3) per the Methods. The letters are Tukey significance groups within each row.

| Row | Oy0.5 | Oy1.0 | Oy2.0 | Oy4.0 |
|---|---|---|---|---|
| C_net shell yield | 11.83 ± 0.51 d | 22.32 ± 3.49 c | 41.98 ± 1.48 b | 60.48 ± 6.59 a |
| C released from NCC | 16.91 ± 4.82 d | 46.75 ± 3.81 c | 76.49 ± 5.89 b | 101.72 ± 4.37 a |
| SOC_F (SOC relative to the control) | 14.57 ± 2.79 c | 24.30 ± 8.38 c | 48.54 ± 5.02 b | 97.77 ± 13.99 a |
| CIM_F (CIM relative to the control) | 32.75 ± 7.25 a | 58.75 ± 9.67 b | 105.75 ± 3.92 c | 98.58 ± 10.67 c |
| SOC_F / C_net shell | 1.23 | 1.13 | 1.16 | 1.64 |
| CIM_F / C_net shell | 2.77 | 2.63 | 2.52 | 1.63 |
| CIM_F / C released from NCC | 1.94 | 1.27 | 1.38 | 0.97 |
| (POC + DOC + SOC) / C released from NCC | 1.56 | 1.31 | 1.34 | 0.77 |

**Derived from Chen Table 1 [C]**

| Quantity | Oy0.5 | Oy1.0 | Oy2.0 | Oy4.0 |
|---|---|---|---|---|
| 120-day total, shell carbon (g C m−2) | 1.42 | 2.68 | 5.04 | 7.26 |
| 120-day total, SOC_F (g C m−2) | 1.75 | 2.92 | 5.82 | 11.73 |
| 120-day total, CIM_F (g C m−2) | 3.93 | 7.05 | 12.69 | 11.83 |
| Shell carbon per oyster (mg C ind−1 d−1) | 23.7 | 22.3 | 21.0 | 15.1 |
| CaCO3 laid down per oyster over 120 d (g; using 0.12 g C per g CaCO3, Pernet p.4) | 23.7 | 22.3 | 21.0 | 15.1 |
| Extra trap SOC per oyster (mg C ind−1 d−1) | 29.1 | 24.3 | 24.3 | 24.4 |
| CIM_F per oyster (mg C ind−1 d−1) | 65.5 | 58.8 | 52.9 | 24.6 |

The shell-carbon and CaCO3 rows match numerically only because 120 d ÷ 1000 ÷ 0.12 ≈ 1.

Two further checks [C]:
- **The headline ratios are simple means across the four densities.** 2.39 = mean(2.77, 2.63, 2.52, 1.63), and 1.39 = mean(1.94, 1.27, 1.38, 0.97).
- **Recomputing the ratios from the tabulated means reproduces the table, with two exceptions.** SOC_F/shell comes out 1.09 at Oy1.0 (table: 1.13) and 1.62 at Oy4.0 (table: 1.64). The table may have averaged per-replicate ratios instead.

**Field and scaling numbers**

| Parameter | Value | Units | Conditions | Page | Anchor |
|---|---|---|---|---|---|
| Rongcheng farm area | 40,000 (= 400 km2 [C]) | hm2 | annual oyster production 0.5 million t | 4 | Top–Down Phenomenon |
| Rushan farm area | 20,000 (= 200 km2 [C]) | hm2 | annual oyster production 0.38 million t | 4 | same |
| Rushan transect, sites 1–14 | Chl-a ~1.9–6.6 μg L−1; DO ~72–84% saturation | — | [F]; 23 Aug 2024; CTD48M within 20 cm of the surface | 5 | Fig. 3D |
| Rushan transect, sites 15–16 | Chl-a ~8.0 and ~4.9 μg L−1; DO ~100% and ~97% saturation | — | [F]. The figure does not say which sites lie inside or outside the farm. | 5 | Fig. 3D |
| Satellite Chl-a | Sentinel-2 L1C top-of-atmosphere reflectance → NDCI index, 20 m pixels; GOCI-II July mean, 250 m pixels; display scale 0–25 μg L−1 | — | August 2021 | 7 | Methods |
| Zhangzidao scallop reference farm | 9.6 ind m−2 (0.63 ind m−3); flushing time 8.45 d; production 40,000 t (2005) | — | implied mean depth ~15.2 m [C] | 6 | Experimental Design |
| Sanggou Bay oyster reference farm | 59 ind m−2 (3.9 ind m−3); half-exchange time 33 d | — | implied mean depth ~15.1 m [C]; e-folding time 33/ln 2 = 47.6 d [C] | 6 | same |
| Global marine mollusc production, 2022 | 18.7 | Mt | FAO (ref 6) | 1, 6 | Introduction; Summary |
| China mariculture bivalve production, 2022 | 15.1 | Mt | ref 41 | 6 | Summary |
| China shell weight / carbon in shells | 4.04 / 1.89 | Mt | ref 42. **Inconsistent:** 1.89/4.04 = 47% carbon by mass, but CaCO3 is 12% carbon [C]. | 6 | same |
| China carbon "sequestered" by bivalve farming | ~4.09 | Mt C | not reproducible from the stated ratios: 1.89 × 2.39 = 4.52 [C] | 6 | same |
| Potential global bivalve farming area | >1.5 million | km2 | ref 43 | 6 | same |
| Bivalve production by 2050 | 80.5 | Mt | ref 44 | 6 | same |
| Life-cycle emissions as a share of shell carbon | 11.8 (Manila clam); 37.7 (Mediterranean mussel) | % | refs 9, 40 | 6 | same |

**Analytical specifications (p.7)**

| Measurement | Specification |
|---|---|
| Temperature / salinity | ±0.2 °C / ±0.1 (YSI ProPlus), at 0.2 m depth |
| pH | ±0.02 (PHC101 electrode; calibrated with buffers 4.00, 6.68, 9.18) |
| TA | ±4 μmol kg−1 (acid–base titration, done on site) |
| DIC and DOC | ±3 μmol kg−1 (TOC analyzer multi N/C 2100 with NDIR detection; 7-point standard calibration) |
| POC | 0.05% (Vario EL III elemental analyzer; acetanilide standard) |
| Filters | GF/F, 0.7 μm, pre-combusted at 450 °C for 4 h |
| Sediment traps | 21.4 cm diameter × 21 cm tall, on the bottom for the whole experiment |
| Statistics | SAS 9.4; Shapiro–Wilk and Levene tests; ANOVA with Tukey; Kruskal–Wallis when variances were unequal; P < 0.05 |

### C4. Equations and stoichiometries (as written; checked against the page images)

| Eq. | As written | Definitions | Page | Assessment |
|---|---|---|---|---|
| Calcification (text) | Removes TA and DIC in a 2:1 molar ratio | ref 18 | 3 | Correct. |
| Photosynthesis (text) | Per 1 mol of organic matter: DIC −1 mol, TA +0.16 mol. Respiration is the reverse. | refs 18, 33 | 3 | Correct **only for production fuelled by nitrate**. [C] It equals +17/106, from the nitrate equation in Chen's own Fig. 4. The only N added was NH4Cl; see below. |
| CIM | CIM = (Charv − Cseed) + (Cbiodep − Cdecomp) + ΔTC = C_netyield + SOC + (ΔDIC + ΔPOC + ΔDOC) | All terms in g C m−2 over the experiment; ΔDIC is signed (negative in Fig. 2D). | 4 | A valid mass balance for a closed system. It equals the cumulative CO2 drawn from the air **only if** nothing else adds carbon (e.g., exchange with pre-existing bottom sediment, or top-up water) and every pool counts only new carbon. Note that CIM includes the carbon in the harvested shells and tissue. |
| NCP / NCC (1) | ΔDIC = −NCP − NCC + F_CO2/h | ΔDIC = change between samplings; F_CO2 = mean air–sea flux between samplings; h = water depth | 7 | Two problems as printed. (a) It mixes changes with rates: the time step Δt and the conversion between per-kg and per-m3 (density) are missing. (b) Its sign conflicts with the Fig. 1G convention (negative = invasion), so read literally, CO2 entering the water would *lower* DIC. A consistent form: ΔDIC/Δt = −NCP − NCC + F_in/(ρh), with F_in > 0 into the water. |
| NCP / NCC (2) | ΔTA = 0.16 NCP − 2 × NCC | — | 7 | Same Δt problem. The 0.16 assumes nitrate-fuelled NCP (see below). It also ignores other TA processes: nitrification (−2 per N), NH4+ uptake, denitrification, sulfate reduction, and TA exchange with the sediment. |
| Fig. 4: calcification | Ca2+ + 2HCO3− ⟷ CaCO3 + H2O + CO2 | — | 6 | Correct. |
| Fig. 4: respiration | O2 + CH2O → H2O + CO2 | — | 6 | Correct (carbon only). |
| Fig. 4: "carbonate system" | 6CO2 + 6H2O ⟷ H2CO3 ⟷ H+ + HCO3− ⟷ 2H+ + CO3^2− | — | 6 | **Wrong coefficients.** It should be CO2 + H2O ⟷ H2CO3. The "6" appears to be carried over from the glucose form of photosynthesis. Affects the graphic only. |
| Fig. 4: photosynthesis on NH4+ | 106CO2 + 16NH4+ + HPO4^2− + 106H2O ⟷ C106H263O110N16P + 106O2 + 14H+ | Redfield organic matter | 6 | [C] Balanced for elements and charge. TA change per C = −15/106 = **−0.14**, using the conservative TA bookkeeping of Wolf-Gladrow et al. 2007 (Pernet ref 102): NH4+ uptake −16, phosphate uptake +1. |
| Fig. 4: photosynthesis on NO3− | 106CO2 + 16NO3− + HPO4^2− + 122H2O + 18H+ ⟷ C106H263O110N16P + 138O2 | — | 6 | [C] Balanced. TA change per C = +17/106 = **+0.16**: NO3− uptake +16, phosphate uptake +1. This is where the 0.16 in the NCC equation comes from. |
| Fig. 4: nitrification | NH4+ + 2O2 → NO3− + 2H+ + H2O | — | 6 | Correct; TA falls by 2 per N. |
| Net yield | C_net yield = Charv − Cseed | — | 3 | Correct. |

**Why the N source matters [C].**
1. **The applicable coefficient is −0.14, not +0.16.** The only N added was NH4Cl (p.6). For production fuelled by that ammonium, TA changes by about −0.14 per mol C, whether the NH4+ is taken up directly or nitrified first (TA −2 per N) and then taken up as NO3− (TA +1 per N). Both routes follow from Chen's own Fig. 4 reactions.
2. **The wrong coefficient inflates NCC.** NCC is solved from ΔTA as NCC = (a·NCP − ΔTA)/2. Using a = +0.16 instead of −0.14 therefore overstates NCC by about 0.15 × NCP.
3. **The bias is as large as the signal.** With NCP of about 2–20 μmol L−1 d−1 (Fig. 1J), the bias is about 0.3–3 μmol L−1 d−1, the same size as the reported NCC (−0.1 to 3.8 μmol L−1 d−1, Fig. 1K).
4. **The data needed to settle it are missing.** Which coefficient applies depends on how much of the N taken up was added ammonium versus nitrate already in the pond water. The paper does not report N species, so the simulator should expose this as a switch.

### C5. Carbonate-system methods
- **Software and constants:** none reported in the main text. No CO2SYS, seacarb or PyCO2SYS version; no choice of K1K2, KSO4, KF or boron; no nutrients entered into the carbonate calculations.
- **pH scale:** not stated. The calibration buffers (4.00, 6.68, 9.18) imply an NBS/NIST-type scale, and no conversion to the total scale is reported. (p.7)
- **TA:** acid–base titration on site, of the GF/F filtrate; ±4 μmol kg−1. No certified reference materials (CRMs) are mentioned. (p.7)
- **DIC:** a TOC analyzer in inorganic-carbon mode (acidification plus NDIR); ±3 μmol kg−1; 7-point calibration; no CRMs. Samples were filtered and stored in 50 mL centrifuge tubes with saturated HgCl2. That is not gas-tight glass storage, so CO2 could be gained or lost during filtration and storage; the paper does not assess this. (p.7)
- **FCO2-C:** the Fig. 1 caption says it was calculated from the carbonate system, but the Methods never explain how. No gas transfer velocity, wind, Schmidt number, solubility or atmospheric pCO2 is given. These may be in the unavailable SI.
- **FCO2-D:** an automated multichannel portable CO2 analyzer (PS-9000, Beijing LICA). The chamber design, deployment, duration and time of day are not described. Its two method references (refs 30, 31) are terrestrial alpine-peatland studies. (p.7)
- **Sampling time:** 07:00–10:00 only (p.7). In strongly autotrophic water, morning pCO2 is near its daily maximum, so morning chemistry and fluxes are not daily means. The resulting bias in FCO2-C is not assessed.
- **NCP and NCC:** computed from the ΔDIC and ΔTA equations above (refs 57, 58) with h = 1.5 m.

### C6. Guidance for the simulator

**Module 1 (chemistry engine)**
- Chen offers no usable validation targets for the chemistry engine: the constants and pH scale are unknown, and the DIC method is non-standard.
- Consistency exercise only. Compute pH and pCO2 from the starting TA 2750 and DIC 2455 μmol kg−1 at about 25.9 °C and salinity about 29.0 (Fig. 1A, 8 Jun [F]).
  - Compare with the measured pH of about 8.03 (NBS-type, [F]).
  - Compare with the sign of FCO2-C on 8 Jun (efflux, about +6 mmol m−2 d−1 [F]).
  - Report any disagreement as information about data quality, not as a validation result.

**Module 2 (process lab)**
- **Add an N-source switch** for photosynthesis and respiration:
  - nitrate-fuelled: ΔTA/ΔDIC = −0.16 (TA rises as DIC falls);
  - ammonium-fuelled: ΔTA/ΔDIC = +0.14 (both fall).
- Add a nitrification vector: TA −2 per N, DIC unchanged. Use the switch to show how the NCC inferred from ΔTA changes.
- **Offer a "relative to control" ΔTA–ΔDIC plot** like Fig. 1H. Draw the 1:1 and 2:1 reference lines, and also the computed slope of the pCO2 isoline. That slope is the true dividing line between rising and falling pCO2 (about 1.17 at Pernet's Appendix A state); Chen's text uses approximately 1.
- **Get the bookkeeping right:**
  - one consistent sign convention for flux;
  - convert flux to a concentration change with ρ·h;
  - integrate rates explicitly over Δt.

**Module 3 (time and exchange)**

*Preset "Chen 2025 mesocosm" (the "full equilibration" case: shallow, with no water leaving before it equilibrates).*
- Closed (infinite residence time), h = 1.5 m, 120 d starting 8 Jun.
- Temperature path [F]: 25.9 → 26.0 → 29.2 → 27.9 → 24.8 → 23.3 → 20.6 °C at 20-d steps.
- Salinity [F]: 29.0–30.7.
- Starting TA 2750 and DIC 2455 μmol kg−1.
- Fertilizer pulses every 20 d of 71.4 μmol N L−1 (as NH4+) and 8.07 μmol P L−1 [C].
- Check the run against the observed FCO2-C: about +6, moving to −5 to −14 mmol m−2 d−1 [F].

*Contrast presets.*
- "Sanggou Bay-like": depth about 15 m [C], half-exchange time 33 d (e-folding 47.6 d [C]), 59 ind m−2.
- "Zhangzidao-like": depth about 15 m [C], flushing time 8.45 d, 9.6 ind m−2.
- Use these to show how much of the calcification CO2 and the production signal leaves the area before equilibrating.

*Caution.* Chen's own matching of these farms to the Oy0.5–Oy4.0 densities does not hold per volume. Sanggou Bay's 3.9 ind m−3 is above Oy4.0's 2.67 ind m−3 [C], and the paper does not explain how flushing was factored in.

**Module 4 (reef box model)**

Chen can serve as a parameter source for a *farm* mesocosm: *C. gigas*, summer–autumn, fertilized. It does not describe reef *C. virginica*.

*Per-oyster rates [C].*
- Shell carbon accretion: 21–24 mg C ind−1 d−1 at 0.5–2 ind m−2, falling to about 15 at 4 ind m−2 (crowding).
- Extra trap SOC: about 24–29 mg C ind−1 d−1.
- Shell is 91% of the net carbon yield and tissue about 9%.

*Diminishing returns.* CIM_F did not rise from 2 to 4 ind m−2 (105.75 → 98.58 mg C m−2 d−1), and Chl-a and production were suppressed at 4 ind m−2.

*Monte Carlo.* Sample from Table 1 using SD with n = 3, and flag that SEM vs SD is ambiguous (C7).

*Two ledgers, shown side by side.*
- **Stock accounting (Chen's CIM):** every carbon pool at day 120, including tissue, short-lived POC and DOC, and trap SOC.
- **Durable atmospheric accounting:**
  - shell CaCO3 is charged at ψ × (CaCO3 retained);
  - organic carbon is credited only for the fraction actually buried;
  - tissue counts zero;
  - add the TA from anaerobic processes in which the reduced products are permanently buried.

*Break-even burial fraction [C].*
- Ignoring tissue and anaerobic TA, the fraction f* of extra SOC that must be buried for the oysters to break even is f* = ψ × C_shell / SOC_F, i.e. ψ / (SOC_F/C_shell).
- Chen's SOC_F/C_shell ratios are 1.13–1.64, so f* lies between ψ/1.64 and ψ/1.13.
- Illustration only, using Pernet's ψ = 0.71 from different conditions: f* = 0.58, 0.63, 0.61 and 0.43 for Oy0.5–Oy4.0. In words: 43–63% of the extra trap SOC would have to be buried permanently just to offset the calcification CO2.
- Recompute ψ at Chen's conditions (20–29 °C, salinity about 29–31, TA about 2750) before relying on this.

*Bookkeeping validation targets for a mesocosm mode, using Table 1 inputs.*
- Reproduce CIM_F/C_shell = 2.77, 2.63, 2.52, 1.63 (mean 2.39).
- Reproduce CIM_F/NCC = 1.94, 1.27, 1.38, 0.97 (mean 1.39).
- Reproduce CIM_F = (CIM_treatment − CIM_control)/120 d, with CIM_control about 15.0 g C m−2 [C].

### C7. Caveats, disputes and weaknesses

**(a) How representative the experiment is**
1. **Closed, fertilized and shallow.** There was no lateral water exchange; about 71 μmol N L−1 was added every 20 d (cumulatively about 428 μmol N L−1, if there were six additions [C]); and the water was only 1.5 m deep. Even the control was strongly autotrophic (CIM about 15 g C m−2 [C]). Real farms receive no added N; bivalves only recycle N that is already there.
2. **Low densities.** 0.5–4 ind m−2 is far below the paper's own Sanggou Bay example of 59 ind m−2. The effects level off or reverse by 4 ind m−2.
3. **One season.** The run covered summer–autumn of a single year (120 d), with no winter.
4. **No field measurement of carbon fluxes.**
   - The field evidence points to net respiration at the farm site when it was sampled: lower Chl-a, and DO at 72–84% saturation inside the Rushan farm [F]. The paper concedes CO2 efflux at the individual (farm-site) scale (Fig. 4).
   - No carbonate chemistry or air–sea flux was measured in the field, so the claimed ecosystem-scale influx is conceptual.
5. **Satellite caveats.** The Chl-a maps use Sentinel-2 reflectance that was not atmospherically corrected, at 20 m pixels, where farm structures could affect the signal. The satellite data (2021) and the transect (2024) also come from different years.

**(b) The ledger and the headline metric**
1. **CIM measures a change in carbon stocks, not durable removal.** It counts harvested tissue (which is eaten), short-lived POC and DOC, and trap-collected SOC. Sediment traps catch everything that settles; how much is ultimately buried was not measured. The authors themselves describe it as a snapshot of the budget (p.4).
2. **The 2.39 ratio counts the shell in its own numerator.** CIM_F already includes the shell and tissue yield, plus the change in DIC. So describing it as organic production sequestering 2.39 times the shell carbon misstates what the ratio measures. The 2.39 is also a mean across densities; at the highest density it is 1.63.
3. **Shell carbon is treated as sequestered CO2.** The abstract and the life-cycle comparison (p.6) count shell carbon as sequestered CO2, the conversion Pernet argues is incorrect (A-2).
4. **"C released from NCC" is never defined.** The paper does not say whether it means the carbon precipitated as CaCO3 or the CO2 released (about ψ × NCC).
   - [F/C] Integrating Fig. 1K × h gives about 17, 27, 39 and 48 mg C m−2 d−1 for Oy0.5–Oy4.0. The table gives 16.91, 46.75, 76.49 and 101.72, so the row cannot be reproduced from the figure.
   - This flag **cuts in Chen's favour**: using the figure-based values would make the CIM_F/NCC ratios larger.
5. **The 1.39 is attributed to the wrong row.** The Summary (p.5) says POC + DOC + SOC exceeds CO2 release by a factor of 1.39. That row averages 1.245 [C]; 1.39 is the average of the CIM_F/NCC row.

**(c) Chemistry**
1. **Wrong N-source coefficient.** The nitrate coefficient (+0.16) was used even though the fertilizer was NH4Cl. The resulting NCC bias is about 0.15 × NCP (see C4).
2. **Faulty NCP/NCC equations.** As printed, they omit the time step and the density conversion, and their flux sign conflicts with the paper's own convention.
3. **Wrong pCO2 threshold, used both ways.** On p.3, the same expression (ΔTA/ΔDIC < or ≈ 1) is used to describe both the case where pCO2 rises and the case where it falls. The correct threshold is the computed isoline slope, not 1.
4. **The TA budget does not balance [C/F].**
   - The measured shell growth (Table 1 × 120 d, spread over h = 1.5 m) implies TA drops of about 158, 297, 559 and 806 μmol L−1 for Oy0.5–Oy4.0.
   - Fig. 1F shows end-of-run TA below the control by only about 38, 188, 235 and 388 μmol kg−1.
   - Even under the most TA-favourable assumption (+0.16 TA per mol of extra NCP), about 34–289 μmol kg−1 of TA is unexplained, most at Oy2.0 and Oy4.0.
   - Possible explanations, none tested in the paper:
     - TA (and DIC) supplied from the bottom, if the mesocosm bottoms were open: the paper says the mesocosms were exposed at the bottom (p.2);
     - top-up water;
     - CaCO3 dissolution;
     - overestimated shell carbon. Shell carbon was calculated from biomass growth using dry-to-wet ratios referenced to ref 60, which is a China-wide budget-model study.
   - If DIC entered from the bottom, the mass-balance CIM would wrongly count it as CO2 drawn from the air.
5. **Budget closure is asserted, not demonstrated [F/C].**
   - Integrating Fig. 1G (trapezoid rule) gives cumulative FCO2-C influx of about 5.1 (Ctrl), 6.5, 8.3, 9.8 and 10.8 (Oy4.0) g C m−2. That is only about 35–40% of the mass-balance CIM (15.0–27.5 g C m−2).
   - The extra influx relative to the control, from FCO2-C, is about 11, 27, 39 and 47 mg C m−2 d−1. The corresponding CIM_F values are 32.75, 58.75, 105.75 and 98.58.
   - The paper reports FCO2-D as higher than FCO2-C, which might close the gap, but the size of that difference appears only in the unavailable SI.

**(d) Quality control and reporting**
1. No certified reference materials for TA or DIC.
2. DIC measured on a TOC analyzer; samples filtered and stored in plastic centrifuge tubes.
3. pH on an NBS-type scale, ±0.02.
4. The FCO2-C method is not described, and the chamber method's references are terrestrial studies.
5. Sampling only in the morning (07:00–10:00).
6. P/R comes from bottle incubations, which exclude oyster respiration. The claim that every system was autotrophic at every stocking density rests on those bottles together with the NCP calculation.
7. SOC was measured by elemental analyzer with no stated removal of carbonate, so trap material could include inorganic carbon such as shell fragments.
8. Error bars are labelled SEM in the Fig. 1 caption but results are reported as SD in the Methods.
9. Kruskal–Wallis was used for normally distributed data with unequal variances, an unusual choice.
10. Reporting errors:
    - longitude printed as 19.48 °E;
    - oyster size given without units;
    - the Fig. 2 caption labels panel B as ΔDIC, but the panels are A = SOC, B = ΔPOC, C = ΔDOC, D = ΔDIC;
    - the text cites "Fig. 1K" for the net carbon yield, which is Fig. 1L;
    - the stated salinity range (29.0–29.8) conflicts with Fig. 1A, which shows about 30.7 on 27 Aug;
    - the text says P/R is "> 1.2", but Fig. 1D shows about 1.1 for Oy4.0 on three dates [F].

**(e) Scaling up**
1. **The China shell numbers are inconsistent.** 1.89 Mt C in 4.04 Mt of shell implies 47% carbon by mass. CaCO3 is at most 12% carbon [C], so 4.04 Mt of shell holds about 0.485 Mt C.
2. **The 4.09 Mt C cannot be reproduced** from the stated ratios.
3. **The extrapolation is unsupported.** It goes from a *C. gigas* mesocosm to all Chinese bivalves (clams, mussels, scallops).
4. **The proposed MRV shortcut ignores density effects.** It would scale CIM by production using mesocosm regressions (p.4), but Table 1 itself shows the effect depends on density.

**(f) Where critics of Chen could overreach (for neutrality)**
1. **The design measured air–sea exchange directly.** It ran 120 days in replicated closed systems. At 1.5 m depth with no water leaving, the water can equilibrate within the run, which avoids the downstream-equilibration MRV problem.
2. **The influx result rests on direct measurement.** From late June on, Fig. 1G shows larger FCO2-C influx in the oyster treatments than in the control (Oy0.5 converges back to the control by 6 Oct [F]), and the chamber FCO2-D is reported to correlate positively with FCO2-C (SI Fig. S2). So the claim that oysters increased CO2 influx *during the experiment* is grounded in measurements. The open questions are its size, its durability and whether it transfers to real farms.
3. **The biology is plausible.** Moderate bivalve densities raising NCP through nutrient recycling is supported by earlier mesocosm work the paper cites (ref 28, on hard clams).
4. **Pernet's "no evidence" came first.** Document A's statement that there is currently no evidence of a sink was written before Chen et al. was published.

---

## D. Cross-document notes for the simulator

1. **Ledger design.** Keep separate counters, always visible:
   - (i) carbon stored in CaCO3;
   - (ii) current DIC and TA anomalies;
   - (iii) air–sea CO2 flux actually realised, integrated over time;
   - (iv) potential flux, if the anomaly fully equilibrated;
   - (v) flux carried out of the area unequilibrated (outflow);
   - (vi) durable removal = buried organic carbon + TA from anaerobic processes with buried reduced products − ψ-weighted calcification − shell calcination.

   Pernet's arguments sit in (i), (iii), (iv) and (vi). Chen's CIM corresponds to (ii) plus the stock pools. He's framework has nothing corresponding to (iii)–(vi).
2. **Compute thresholds; do not assume them.** The pCO2-neutral slope is s = dTA/dDIC at constant pCO2, and for calcification ψ = 2/s − 1 [C]. Pernet's Table A1 gives s ≈ 1.17 and ψ = 0.71 at its conditions. Neither Chen's 1:1 line nor Pernet's rule that pCO2 falls when DIC falls faster than TA is exact.
3. **Make the nutrient stoichiometry a switch.** Choosing NH4+ or NO3− reverses the sign of the TA effect of production and remineralization (Chen Fig. 4). Getting it wrong can make TA-based NCC estimates as large as the calcification signal itself.
4. **Test suite.**
   - Chemistry validation: V-A1 to V-A4 (Pernet; exact inputs in A6).
   - Bookkeeping validation: the Chen Table 1 ratios (C6).
   - Diagnostic only, not a validation target: the Chen TA budget. Shell growth at h = 1.5 m should produce about twice the TA drop seen in Fig. 1F at Oy2.0–Oy4.0.
5. **Present results neutrally.**
   - For any scenario, show Chen-style stock accounting and Pernet-style durable atmospheric accounting side by side.
   - Also show the break-even burial fraction f* and Monte Carlo spreads.
   - This lets users see when a conclusion depends on unmeasured inputs: burial efficiency, N source, residence time and shell fate.

**Supporting files (extractor's working material)**
- C:/Users/jason/AppData/Local/Temp/claude/6eaa4b37fb6eb092/023a40c4-8e5d-4ab7-8a10-f276a9ea584e/scratchpad/scripts/derived.py: all [C] values computed from document numbers.
- C:/Users/jason/AppData/Local/Temp/claude/6eaa4b37fb6eb092/023a40c4-8e5d-4ab7-8a10-f276a9ea584e/scratchpad/scripts/figread_checks.py: the [F]-based budget checks (FCO2-C integration, CIM reconstruction, TA budget).
- C:/Users/jason/AppData/Local/Temp/claude/6eaa4b37fb6eb092/023a40c4-8e5d-4ab7-8a10-f276a9ea584e/scratchpad/render/: high-resolution crops of Chen Figs 1–4 and He Fig. 1 used for the [F] readings.
