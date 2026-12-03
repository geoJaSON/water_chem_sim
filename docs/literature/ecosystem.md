# Extraction: `ecosystem`, carbon-sequestration concepts at the ecosystem scale

**Documents covered.** I read each text extraction in full. I checked every figure, table and equation cited here against the PDF page image.

| ID | Citation | File |
|---|---|---|
| A | Hessen, D.O., Ågren, G.I., Anderson, T.R., Elser, J.J., De Ruiter, P.C. (2004). Carbon sequestration in ecosystems: the role of stoichiometry. *Ecology* 85(5): 1179–1192 (Special Feature). | `Hessen et al. 2004 Carbon_Sequestration_in_Ecosystems_The_R.pdf` |
| B | He, J., Tao, Y., Shao, S., Wei, H., Yan, G., Tang, C., Feng, J., Li, M., Liao, Z., Zhang, X., Tang, C., Buttino, I., Wang, J., Zhu, Z., Yan, X. (2024). The hidden acceleration pump uncovers the role of shellfish in oceanic carbon sequestration. *Science of the Total Environment* 951: 175699. doi:10.1016/j.scitotenv.2024.175699 | `Ne et al Hidden acceleration pump carbon sequestration.pdf`. The first author is **Jianyu He**, so "Ne" in the file name is a typo. This is a different document from He et al. 2025 (*Reviews in Aquaculture*), which is in the same folder. |
| C | Dias, E., Morais, P., Antunes, C., Hoffman, J.C. (2023). The benthic food web connects the estuarine habitat mosaic to adjacent ecosystems. *Food Webs* 35: e00282. doi:10.1016/j.fooweb.2023.e00282 | `Dias et al 2023 Benthic Food web connects estuarine habitat mosaic to adjacent ecosystems.pdf` |

**Conventions**
- **Pages.** For A, I give the journal page with the PDF page in brackets, e.g. "1185 [7]". For B and C, article page and PDF page are the same.
- **fig-read** means the value was read off a figure image. Treat it as accurate to roughly ±5 % of the axis span at best.
- **derived** means I did the arithmetic on numbers printed in the paper. The calculation is shown so it can be checked. Derived numbers are not published values.
- **Sources of numbers.** Every number comes from these three documents. When I use a standard relation that these papers do not state (for example explicit-conservative alkalinity bookkeeping, or the definition of ψ), it is labelled *(standard relation; not from these papers)* and written symbolically.
- **Anchors.** The anchor column gives the number as printed, with the fewest label words needed to find it. This is data, not prose. Outside the anchor column, the file contains only one prose quotation, of a contested claim (B2 item 7). Everything else is paraphrased.

---

## 0. Bottom line for the simulator (read first)

1. **None of these documents gives an oyster-reef rate constant.** None reports any of the following for oysters:
   - calcification;
   - filtration or clearance;
   - biodeposition, burial or burial efficiency;
   - sediment remineralization pathways (denitrification, sulfate reduction, pyrite burial);
   - shell dissolution;
   - macroalgal NPP.

   The papers themselves:
   - **C** has no oysters (its bivalves are *Scrobicularia plana* and the invasive *Corbicula fluminea*) and no carbonate chemistry.
   - **A** is a conceptual review built on lake, plankton and forest examples.
   - **B** is a study of a *Mytilus coruscus* (mussel) farm. Its carbonate-system inputs (TA, DIC, T, S, wind) are not in the main text.

   Reef rate constants must therefore come from other documents in the corpus.
2. **What these three papers do contribute:**
   - **Accounting rules the simulator must encode:**
     - A stock is not a flux.
     - Moving organic or inorganic C into sediment or shell is not the same as removing CO₂ from the air (A p. 1185; misused in B).
     - Recycling is not new fixation (A; B's chemoautotrophy argument).
     - The OM a reef buries has a source: allochthonous (imported) or locally fixed (C).
     - C fixation is limited by nutrient (stoichiometric) supply (A).
   - **Default stoichiometry for organic matter:**
     - Redfield 106 C : 16 N : 1 P (A p. 1187), with deviations documented by A.
     - Estuarine POM molar C:N of 8.6–9.8 by station (C p. 5).
     - About 7 for marine phytoplankton and >10 for terrestrial OM (C p. 6).
   - **A provenance range.** In a bivalve-dominated estuarine benthic food web, allochthonous OM made up about 37–80 % of filter-feeder plus deposit-feeder diets, depending on station and season (C p. 8, Fig. 5).
   - **An air–sea flux recipe** (Wanninkhof 2014 transfer velocity, Weiss 1974 solubility). B's version has a units error to avoid (B, Eq. 1).
3. **Chemistry and accounting errors found** (details in each section):
   - **B:**
     - ψ ≈ 0.6 is described as CO₂ released to the atmosphere "simultaneously" with calcification.
     - The reaction as written implies 1 mol CO₂ per mol CaCO₃.
     - Shell formation is shown as a carbon-storage benefit.
     - Eq. 1 has inconsistent units (about a factor of 1000).
     - pCO₂ is said to be "calculated using" Wanninkhof (2014), which is a gas-transfer relation, not a carbonate calculator.
     - The sequestration metric RC/TC includes inorganic C, and it rises when total C is lost.
     - Gene abundance of chemoautotrophs is presented as evidence of a sink.
     - "Sink" language rests on one of three sampled seasons.
   - **A:**
     - Stock magnitudes are printed with flux units.
     - The Fig. 8 equation does not reproduce its own plotted curve.
     - The printed P and R coefficients put P = R at 16.0 µg chl L⁻¹, not the stated 14.
   - **C:** several text/table/figure inconsistencies. None matters for the chemistry.
4. **Validation targets: there are none for carbonate chemistry.** No paper gives a complete input set (T, S, a carbonate pair, pressure, nutrients) that would let the simulator reproduce a published carbonate-system number. §D4 lists unit tests and internal-consistency checks to use instead.

---

## A. Hessen et al. (2004), *Ecology* 85: 1179–1192

### A1. Citation and summary

Hessen, D.O., Ågren, G.I., Anderson, T.R., Elser, J.J., De Ruiter, P.C. (2004). Carbon sequestration in ecosystems: the role of stoichiometry. *Ecology* 85(5): 1179–1192. ESA Special Feature (Stoichiometric Ecology). Manuscript received 26 April 2002; accepted 21 July 2003.

**Summary.**
- **Type.** A conceptual synthesis with no new field campaign. Its central argument is that the fate of carbon in organisms, food webs and ecosystems is governed by mass balance and by the supply of N and P relative to C.
- **The core mechanism.**
  - Nutrient limitation creates "excess C".
  - Autotrophs respond by fixing less C or exuding organic C.
  - Heterotrophs respond by egesting it, excreting it as DOC, or respiring it.
  - The mismatch between autotrophs and decomposers (flexible, generally high C:element) and consumers (lower, homeostatic C:element) lowers C-use efficiency and diverts more C to detritus, soils and sediments.
- **Illustrations** (reused or compiled data):
  - Growth vs. nutrient:C ratios for *Betula pendula*, *Dunaliella tertiolecta* and *Monochrysis lutheri* (Fig. 2).
  - *Daphnia magna* growth on *Selenastrum capricornutum* at 0.5 and 1.0 mg C L⁻¹ across a C:P gradient (Fig. 3).
  - A survey of 110 Norwegian lakes sampled four times in the ice-free season (440 samples) (Figs. 4, 6).
  - *Selenastrum* chemostats bubbled at 0.01, 0.05 and 0.10 % CO₂ (Fig. 7).
  - The del Giorgio & Peters (1993) lake production/respiration model, recast against total P (Fig. 8).
- **Not included:** marine bivalves, carbonate-chemistry measurements, burial rates.

### A2. Key claims and the evidence behind each

1. **Nutrient limitation means excess C.** For heterotrophs, more ingested C is egested or respired. C-use efficiency rises as food C:element approaches consumer C:element. More C reaches detritus when C-use efficiency is low. *Basis:* stoichiometric theory and the cited literature; Fig. 1 is a conceptual diagram. (1179–1180 [1–2])
2. **Consumers dispose of excess C in two ways.** It either passes the gut unassimilated (enzymatic regulation), or it is assimilated and then excreted as DOC or respired as CO₂. *Basis:* cited work (DeMott et al. 1998; Darchambeau et al. 2003). Hessen also notes that little is known about this. (1180 [2])
3. **Autotroph C:nutrient is flexible.** N:C and P:C rise with relative growth rate (RGR), and luxury uptake occurs. *D. tertiolecta* took up N to 50 % above its maximum-RGR requirement; *M. lutheri* took up P to five times its requirement. *Basis:* Fig. 2. (1181 [3])
4. **Food quantity and food quality co-limit consumers.** *Daphnia* growth falls linearly with food C:P at both food concentrations. *Basis:* Fig. 3 regressions. (1182 [4])
5. **Primary production does not translate simply into grazer biomass.** Cladoceran and phytoplankton biomass correlate poorly across 110 lakes, even after excluding lakes with high fish predation. *Basis:* Fig. 4; Hessen et al. 2003. (1182 [4])
6. **Decomposer stoichiometry controls nutrient release.** Invertebrate decomposers carry about 10× the N and P of fresh litter. Critical C:element break points decide when decomposers switch from immobilizing N and P to releasing them, and those break points depend on inorganic-nutrient availability. *Basis:* cited literature (Ågren & Bosatta 1998; Ågren et al. 2001). (1183 [5])
7. **Three factors set ecosystem C storage capacity:** external nutrient supply, how C and nutrients are distributed among components, and the components' stoichiometry. *Basis:* Rastetter et al. 1992. (1184 [6])
8. **Terrestrial systems.**
   - N deposition and elevated CO₂ can raise C storage, but N saturation limits this.
   - Wood has C:N > 300 and lifetimes > 100 yr.
   - Under elevated CO₂, tissue N falls to 86 % of the ambient concentration.
   - Soil C:N controls DOC export to waters.

   *Basis:* cited modelling and compilations. (1184–1185 [6–7])
9. **Biological pump vs. solubility pump (central to the oyster debate).** Paraphrasing p. 1185: if photosynthesis is not C-limited, the biological pump cannot sequester *anthropogenic* CO₂. That CO₂ is sequestered by the solubility pump, i.e. air–sea uptake driven by pCO₂ undersaturation, followed by physical transport to depth. *Basis:* reasoning plus Follows et al. 1996. (1185 [7])
10. **Lakes can bury OC and still be net CO₂ sources.**
    - Most lakes are P-limited, and eutrophication draws dissolved CO₂ into algal biomass that may sediment.
    - Freshwater sediments may be a significant but neglected OC sink (Dean & Gorham 1998).
    - Yet many lakes are net CO₂ conduits because of allochthonous organic C imports (del Giorgio & Peters 1993; Cole et al. 1994).
    - Both pCO₂ gradients and biological and stoichiometric processes set the net CO₂ balance.

    (1185 [7])
11. **Net balance depends on carbon vs. nutrient loading.** Organic-C loading to heterotrophs increases output of oxidized C, while N and P loading increases production. In the del Giorgio & Peters model, epilimnetic P:R exceeds 1 only in fairly productive lakes. *Basis:* their regressions; Fig. 8. (1185–1186 [7–8])
12. **Higher CO₂ raises algal C:P.** *Basis:* *Selenastrum* chemostats (Fig. 7). (1185–1186 [7–8])
13. **Ocean export is mostly recycled, and some routes run opposite to nutrient supply.**
    - Recycling dominates over export in most cases.
    - DOM C:N is often above Redfield because of phytoplankton exudation of C without N.
    - TEP (transparent exopolymer particles) are exported as aggregates.
    - DOM and TEP production are inversely related to nutrient supply, so C sequestration by this route may run opposite to nutrient supply.

    (1186–1187 [8–9])
14. **CaCO₃ producers** (coccolithophores, foraminifera, corals, molluscs) are mentioned only in connection with high N:P conditions (Tyrrell & Taylor 1996). The paper says nothing about the CO₂ released by calcification. (1187 [9])
15. **Redfield 106:16:1 is convenient but not physiologically mandated.**
    - Zooplankton and bacteria are lower in C:N than Redfield.
    - The C:N of sinking particles rises with depth because nutrients are remineralized preferentially.
    - Any change in the C:nutrient ratio of exported OM matters for ocean C sequestration.

    (1187–1188 [9–10])
16. **Discussion points.**
    - Excess C is either oxidized or buried for longer periods in sediments or soils.
    - Systems dominated by filter feeders are non-selective grazers.
    - Phytoplankton-dominated systems (low C:element, fast turnover) are grazed efficiently, and little C reaches recalcitrant detritus. Terrestrial systems (high C:element, slow turnover) sequester most fixed C as detritus (Cebrian 1999).
    - Biospheric storage is limited because fossil-fuel C:N and C:P ratios far exceed those of the sinks.

    (1188–1189 [10–11])

### A3. Quantitative parameters

| # | Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor (as printed) |
|---|---|---|---|---|---|---|---|
| A-1 | C content of living biomass | ~50 | % of dry mass | "roughly" | All organisms (general) | 1179 [1] | "roughly 50% of dry mass" |
| A-2 | Luxury N uptake, *Dunaliella tertiolecta* | up to +50 | % above N needed for max RGR | — | Cultures (Goldman et al. 1979) | 1181 [3] | "N to an excess of 50%" |
| A-3 | Luxury P uptake, *Monochrysis lutheri* | 5 | × P needed for max RGR | — | Cultures (Goldman et al. 1979) | 1181 [3] | "five times that required" |
| A-4 | Algal P:C range shown in Fig. 2 | ≈0.5–20 | mmol P (mol C)⁻¹ | fig-read | *B. pendula*, *D. tertiolecta*, *M. lutheri*, N- or P-limited | 1181 [3] | Fig. 2 (top axis 0–20) |
| A-5 | Algal N:C range shown in Fig. 2 | ≈15–170 | mmol N (mol C)⁻¹ | fig-read | Same | 1181 [3] | Fig. 2 (bottom axis 0–200) |
| A-6 | *Daphnia* growth vs. food C:P, low food | g = 0.16 − 0.000081·C:P | d⁻¹ (C:P atomic) | r² = 0.53; food C:P ≈ 70–1000 (fig-read) | *D. magna* on *Selenastrum*, 0.5 mg C L⁻¹ | 1182 [4] | "g = 0.16 – 0.000081 C:P" |
| A-7 | *Daphnia* growth vs. food C:P, high food | g = 0.24 − 0.00014·C:P | d⁻¹ | r² = 0.67 | Same, 1.0 mg C L⁻¹ | 1182 [4] | "g = 0.24 – 0.00014 C:P" |
| A-8 | Lake survey size | 110 lakes × 4 visits = 440 samples | — | — | Norway, ice-free season | 1182, 1186 [4, 8] | "a total of 440 samples" |
| A-9 | Decomposer N, P relative to fresh plant litter | ~10× | ratio | "typically" | Invertebrate decomposers | 1183 [5] | "one order of magnitude higher N and P" |
| A-10 | Global vegetation "sink" | 640 | printed as Gt C/yr (magnitude is a stock; see A7) | — | Cao & Woodward 1998 | 1184 [6] | "640 and 1358 Gt C/yr" |
| A-11 | Global soil "sink" | 1358 | printed as Gt C/yr (see A7) | — | Cao & Woodward 1998 | 1184 [6] | same |
| A-12 | Share of precipitation N invested in net growth (assumption) | 60 | % | — | Peterson & Melillo 1985 calculation | 1184 [6] | "60% of N in precipitation" |
| A-13 | Change in total forest C stock under higher N deposition | +11 | % | Model result | Mäkipää et al. 1999 (vegetation, litter, SOM) | 1184 [6] | "11% increase in total C stock" |
| A-14 | Wood C:N | >300 | ratio (mass or molar not stated) | — | Forest wood | 1184 [6] | "C:N ratio (>300)" |
| A-15 | Wood lifetime | >100 | yr | — | Forest wood | 1184 [6] | "(>100 years)" |
| A-16 | Plant-tissue N at elevated CO₂ | 86 | % of ambient-CO₂ concentration | Large among-study variability; little response in N-fixers and C₄ plants | Cotrufo et al. 1998 compilation | 1184 [6] | "86% of the concentration" |
| A-17 | Ecosystem DOC export vs. soil C:N | <5 rising to ~100 | kg C ha⁻¹ yr⁻¹ | Linear over soil C:N ~13–30 (by mass) | Aitkenhead & McDowell 2000 | 1185 [7] | "<5 to ~100 kg C·ha⁻¹·yr⁻¹" |
| A-18 | Lake epilimnetic production vs. chl | P = 10.3 × chl^1.19 | P units not stated; chl in µg L⁻¹ | Empirical | del Giorgio & Peters 1993 | 1185 [7] | "P = 10.3 × chl^1.19" |
| A-19 | Lake community respiration vs. chl | R = 59 × chl^0.56 | R units not stated | Empirical | Same | 1185 [7] | "R = 59 × chl^0.56" |
| A-20 | Chl at which P = R (as stated) | 14 | µg chl L⁻¹ | Printed coefficients give 16.0 (derived, A4) | Below this, lakes are net CO₂ sources | 1185 [7] | "14 µg chlorophyll/L" |
| A-21 | Seston C vs. P | log(PC) = 2.19 + 0.64 log(PP) | Units not stated (Fig. 4 uses µg C L⁻¹) | 440 samples | Norwegian lakes | 1186 [8] | Fig. 6 |
| A-22 | Seston C vs. N | log(PC) = 1.81 + 0.55 log(PN) | Same | Same | Same | 1186 [8] | Fig. 6 |
| A-23 | Seston N vs. P | log(PN) = 0.90 + 0.92 log(PP) | Same | Same | Same | 1186 [8] | Fig. 6 |
| A-24 | Algal C:P at 0.01 % CO₂ | ≈110 | atom:atom | +1 SD bar to ≈125; n = 4 | *Selenastrum* chemostat, buffered pH, dilution 280 mL d⁻¹ | 1186 [8] | Fig. 7 (fig-read) |
| A-25 | Algal C:P at 0.05 % CO₂ | ≈165 | atom:atom | +1 SD to ≈217; n = 4 | Same | 1186 [8] | Fig. 7 (fig-read) |
| A-26 | Algal C:P at 0.10 % CO₂ | ≈188 | atom:atom | +1 SD to ≈255; n = 4 | Same | 1186 [8] | Fig. 7 (fig-read) |
| A-27 | Chemostat dilution rate | 280 | mL d⁻¹ | — | Fig. 7 cultures | 1186 [8] | "(280 mL/d)" |
| A-28 | Lake P:R vs. total P (printed) | P:R = −0.39 + 0.316 log(TP) | — | Does not reproduce the plotted curve (A4) | Fig. 8 | 1186 [8] | "P:R = −0.39 + 0.316 log(TP)" |
| A-29 | Total P at P:R = 1 | log(TP) ≈ 1.45–1.47 (TP ≈ 28–30; units not stated) | — | fig-read, from the dashed line | Fig. 8 | 1186 [8] | Fig. 8 |
| A-30 | Redfield ratio | 106 : 16 : 1 | mol C : N : P | — | Assumed for marine seston and deep-ocean remineralization | 1187 [9] | "106C:16N:1P" |
| A-31 | Typical food-chain length (evolutionarily stable strategy argument) | 3 | trophic steps | "usually" | Hastings & Conrad 1979 | 1188 [10] | "usually three steps" |
| A-32 | Share of global C fluxes due to natural ecosystem processes | ~95 | % | — | Global | 1189 [11] | "some 95% of the fluxes" |
| A-33 | *Daphnia* food concentrations | 0.5; 1.0 | mg C L⁻¹ | — | Fig. 3 | 1182 [4] | "0.5 mg C/L … 1.0 mg C/L" |

### A4. Equations and stoichiometries, as written

- **Lake metabolism** (p. 1185 [7], citing del Giorgio & Peters 1993):
  - P = 10.3 × chl^1.19
  - R = 59 × chl^0.56
  - Here P is primary production, R is community respiration and chl is chlorophyll a in µg L⁻¹. Units of P and R are not given.
  - **Check (derived):** P/R = (10.3/59)·chl^0.63, so P = R at chl = (59/10.3)^(1/0.63) = **16.0 µg L⁻¹**, not the 14 µg L⁻¹ stated. The difference may come from rounded coefficients. If the simulator uses this relation at all, flag it.
- **Daphnia growth vs. food C:P** (Fig. 3, p. 1182 [4]):
  - g = 0.16 − 0.000081·C:P (r² = 0.53; 0.5 mg C L⁻¹)
  - g = 0.24 − 0.00014·C:P (r² = 0.67; 1.0 mg C L⁻¹)
  - g is in d⁻¹ and C:P is atomic.
- **Seston regressions** (Fig. 6, p. 1186 [8]):
  - log(PC) = 2.19 + 0.64 log(PP)
  - log(PC) = 1.81 + 0.55 log(PN)
  - log(PN) = 0.90 + 0.92 log(PP)
  - Units are not stated. All slopes are < 1, so seston C:P and C:N fall as biomass rises.
- **Fig. 8** (p. 1186 [8]): P:R = −0.39 + 0.316 log(TP).
  - **The printed equation is wrong or garbled.**
    - Read literally (log₁₀), it gives P:R = 0.075 at log TP = 1.47, where the figure's dashed line marks P:R = 1, and P:R = 0.37 at log TP = 2.4, where the plotted curve is ≈3.0. A natural-log reading also fails (0.68 and 1.36).
    - A form P:R = −0.39 + 0.316·TP^0.43 reproduces the plotted curve (≈0.13, 0.46, 0.96, 1.49, 1.90, 3.01 at log TP = 0.5, 1.0, 1.47, 1.8, 2.0, 2.4). This is my own speculative fit, which suggests an exponent was dropped.
  - Do not implement Fig. 8 without the original del Giorgio & Peters paper.
- **Redfield** 106C : 16N : 1P (p. 1187 [9]), so C:N = 6.625 (derived).
- **No chemical reaction equations appear in A.**

### A5. Carbonate-system methods

**None.** There are no carbonate measurements, constants, software or pH scale.

The paper does refer qualitatively to air–water CO₂ exchange. It says lake CO₂ fluxes are partly controlled by the pCO₂ gradient across the air–water boundary layer, with biological and stoichiometric processes also setting the net balance (p. 1185 [7]). It also describes the solubility pump as uptake driven by pCO₂ undersaturation (p. 1185 [7]).

### A6. Guidance for simulator modules

**Module 1 (chemistry engine).** Nothing quantitative. Fig. 7 (algal C:P rising with CO₂) is biology, not equilibrium chemistry.

**Module 2 (process lab).**
- **Parameterize photosynthesis and respiration by an organic-matter C:N:P the user can choose.** Default to Redfield 106:16:1 (A-30). Hessen argues that this ratio is convenient but not fixed (p. 1187 [9]), so offer presets:
  - "Redfield";
  - "nutrient-limited / C-rich phytoplankton" (Fig. 7 shows algal C:P ≈ 110–190);
  - "C-only exudate / DOC" (no N or P, so no nutrient alkalinity term; supported by the high C:N of marine DOM, p. 1187 [9]);
  - "high-C:N terrestrial detritus" (wood C:N > 300 as the extreme end; p. 1184 [6]).
- **Compute the TA change from nutrient bookkeeping** *(standard relation; not from these papers)*:
  - ΔTA = ΔNH₄ᵀ − ΔNO₃⁻ − ΔPO₄ᵀ − 2ΔSO₄ᵀ + 2ΔCa²⁺ (explicit-conservative alkalinity).
  - **Derived for Redfield organic matter:**

    | Process | ΔTA/ΔDIC |
    |---|---|
    | Aerobic respiration, N released as NH₄⁺ | (16 − 1)/106 = +0.142 |
    | Aerobic respiration with complete nitrification | (−16 − 1)/106 = −0.160 |
    | Photosynthesis on NO₃⁻ | ΔTA = +17 per −106 DIC |
    | Photosynthesis on NH₄⁺ | ΔTA = −15 per −106 DIC |
- **Allow remineralization C:N:P to differ from production C:N:P.** Nutrients are remineralized preferentially, and particle C:N rises with depth (p. 1187 [9]).
- **Keep three running totals separate:**
  - biological change in the DIC inventory;
  - organic C moved to particles or sediment;
  - air–sea flux.

  Only the air–sea flux counts toward the atmosphere (A2 item 9).

**Module 3 (time and exchange).**
- Atmospheric removal by a biological process exists only through the "solubility-pump" step (p. 1185 [7]). Compute it as the air–sea flux integrated over time **and along the downstream path**. Never compute it as NPP or burial.
- Hessen's lake case shows that a system can bury OC and still be a net CO₂ source when respiration of imported OC dominates (p. 1185 [7]). A net-ecosystem-metabolism (P:R) control is therefore useful.
- Do not hard-code the lake P:R regression. It comes from a different system type, and A4 shows equation problems.

**Module 4 (reef box model).**
- **Consumer "excess C" partition.** When seston C:N or C:P is high relative to oyster tissue, more ingested C should go to egestion (feces, i.e. biodeposits), DOC excretion or respiration (p. 1180 [2]).
  - Implement assimilation and egestion efficiencies that can depend on seston stoichiometry.
  - Hessen supplies no bivalve coefficients. The *Daphnia* result (A-6, A-7) supports a linear-decline functional form to test, not values to use.
  - Hessen also notes that systems dominated by filter feeders are non-selective grazers (p. 1188 [10]). Oysters therefore ingest stoichiometrically imbalanced seston, which is consistent with C-enriched feces when nutrients limit.
- **Nutrient coupling.** C storage capacity is bounded by nutrient supply (pp. 1184, 1189).
  - In an N-limited reef box, cap phytoplankton and macroalgal C fixation by available N through the organic C:N.
  - Denitrification removes N that would otherwise support Redfield-equivalent fixation (about 6.6 mol C per mol N, derived from A-30), while also adding TA. Both effects must be computed. Neither should be assumed to dominate.
- **Burial.** Hessen gives no burial efficiencies, so burial must be an explicit, uncertain parameter.
  - Qualitative ordering (Cebrian 1999, p. 1189 [11]): high-C:nutrient, slow-turnover detritus accumulates; nutrient-rich, fast-turnover phytoplankton is grazed and recycled.
- **The ~50 % C-of-dry-mass figure** (A-1) applies only to living tissue. Do not apply it to biodeposits or sediments, which are largely mineral.

**Validation targets.** None for carbonate chemistry. If a lake-metabolism toy is included, P = R at 16.0 µg chl L⁻¹ from the printed coefficients (derived; the paper says 14).

### A7. Caveats, disputes, weaknesses

- **Stock reported as flux.** Vegetation and soils are "sinks, 640 and 1358 Gt C/yr" (p. 1184 [6]). These magnitudes are pool sizes, not annual fluxes.
  - Confirm units against Cao & Woodward (1998) before any use.
  - The general lesson for MRV is to keep stock (mol C m⁻²) and flux (mol C m⁻² yr⁻¹) as separate types. A credit corresponds to an attributable change in stock, or to a net air–sea flux, never to a standing stock.
- **Fig. 8 equation and the 14 µg L⁻¹ threshold** are internally inconsistent (A4).
- **Almost all evidence is terrestrial or freshwater** (lakes, forests, Daphnia). Marine statements are qualitative. Nothing addresses benthic suspension feeders, estuaries, or calcification CO₂ release.
- **"Sequestration" is never given a time horizon.** Hessen describes C as buried for short or long periods (p. 1180 [2]), or as buried more permanently in sediments and soils (p. 1188 [10]). The simulator needs an explicit permanence horizon and a decay model for buried OC.
- **Internal tension on eutrophication.** The paper says added nutrients draw CO₂ into lakes (p. 1185) and also that DOM/TEP-based sequestration may vary inversely with nutrient supply (p. 1187). Both can hold, so the sign of the nutrient effect on sequestration is system-specific.
- **Disputes the authors acknowledge.**
  - Redfield ratios lack a physiological basis (Geider & La Roche 2002; Sterner & Elser 2002, as cited by Hessen).
  - Hessen regards Liebig-type single-limiting-factor reasoning as too simple and increasingly superseded (p. 1183 [5]).
- **Neutral use in the oyster debate.**
  - Hessen's biological-pump argument (A2 item 9) undercuts claims that biological C uptake or burial is atmospheric removal unless it changes net air–sea exchange.
  - His heterotroph-respiration framework also undercuts treating bivalve respiration of filtered phytoplankton as a *net* emission. Any heterotroph processing that OM respires part of it, so the counterfactual fate matters (§D5).

---

## B. He et al. (2024), *Sci. Total Environ.* 951: 175699 (file labelled "Ne et al.")

### B1. Citation and summary

He, J., Tao, Y., Shao, S., Wei, H., Yan, G., Tang, C., Feng, J., Li, M., Liao, Z., Zhang, X., Tang, C., Buttino, I., Wang, J., Zhu, Z., Yan, X. (2024). The hidden acceleration pump uncovers the role of shellfish in oceanic carbon sequestration. *Science of the Total Environment* 951: 175699. Received 24 March 2024; accepted 20 August 2024; online 22 August 2024.

**Summary.**

**Field component**
- **Site.** *Mytilus coruscus* suspended-line farms ("MFS") at Shengsi Gouqi Island, Zhejiang, East China Sea (Zhoushan Archipelago), at 122.76°E, 30.70°N.
- **Sediment stations.** 19 inner (M1–M19) and 3 outer (OM1–OM3) farm stations, plus 15 non-farm stations (N1–N15) in the Yangtze (Changjiang) estuary, more than 30 km away. Sampled 2021–2022.
- **Air–sea CO₂ flux campaigns.** July 2022 (summer), October 2022 (autumn), May 2023 (spring).
- **Flux method.** TA and DIC were measured; pCO₂ was computed; the flux used the Wanninkhof (2014) gas-transfer relation and Weiss (1974) solubility, with wind measured during sampling.
- **Sediment measurements.** TC, TOC, acid-resistant "recalcitrant C" (RC), sediment chl a, and fluorescent DOM indices (HIX, BIX, FI).

**Laboratory component**
- **Duration.** 271 days (2022-09-06 to 2023-06-04).
- **Tanks.** 80 L (60 × 40 × 35 cm), each with 3 cm of sediment and divided into 3 compartments.
- **Treatments.**
  - Mussel-free control.
  - Low-density MYCL: 2 mussels per line.
  - High-density MYCH: 4 mussels per line.
  - Three lines per compartment as worded. The figure is ambiguous on this point.
- **Replication.** 3 aquaria per treatment.
- **Feed.** The diatom *Chaetoceros muelleri*, labelled with NaH¹³CO₃.
- **Measurements.** RC/TC, TOC, TC, δ¹³C of TC and RC, FT-ICR-MS on 1 sample per group at day 240, EEM-PARAFAC, 16S rRNA qPCR, and qPCR of genes for three carbon-fixation pathways: *cbbM* (Calvin cycle), *fhs* (Wood–Ljungdahl, "WL"), *oorA* (reductive TCA cycle, "rTCA").

**Authors' conclusion.** Mussel farms are "blue carbon positive" through a microalgae–mussel–microbiota ("3M") "mussel pump".

### B2. Key claims and the evidence behind each

1. **The farm is a weak CO₂ sink in spring.** Spring flux was −0.15 ± 0.07 mmol m⁻² d⁻¹, against strong outgassing in summer (+13.09 ± 3.19) and autumn (+41.40 ± 5.23). *Evidence:* TA/DIC-derived pCO₂, Wanninkhof (2014) k, one campaign per season, and no concurrent non-farm flux control. (pp. 1, 4; Fig. 2a–b)
2. **Microalgae drive the sink.** Water-column chl α correlates negatively with flux (R² = 0.46, P < 0.01). *Evidence:* autumn and spring samples only (summer chl samples were insufficient, p. 3). (p. 4; Fig. S3a)
3. **Farm sediments hold more recalcitrant C.** RC/TC is 30.82 ± 2.23 % vs. 20.16 ± 1.40 %; RC is 5.25 ± 0.31 vs. 2.85 ± 0.20 g kg⁻¹; sediment chl is 4.33 ± 0.36 vs. 1.27 ± 0.09 µg g⁻¹; HIX is higher at the farm. *Evidence:* one-way ANOVA comparing the farm with distant estuary stations (a spatial comparison, not before/after). (p. 4; Fig. 2c–e)
4. **The "mussel pump" moves algal C into sediment as RC** (lab). *Evidence:*
   - RC/TC rose from 17.53 % to 23.49 % in MYCH at day 271 (LMEM slope 0.029 ± 0.010, P < 0.01).
   - TOC at day 271 was 6.26 ± 0.13 (MYCH) vs. 5.13 ± 0.13 g kg⁻¹ (control).
   - ¹³C label at day 240: δ¹³C-TC 463.5 vs. 130.0 ‰ and δ¹³C-RC 274.1 vs. 72.8 ‰. Algal C made up 2.45 % of TC and 1.44 % of RC, which the paper calls "2.45 and 2.51 times higher" than control.
   - CRAM-like relative intensity +451.4 % (MYCH) vs. +39.8 % (control) from initial; HIX up and BIX down.
   - Bacterial 16S abundance rose faster with mussels.

   (pp. 4–6; Fig. 3)
5. **Mussels recruit carbon-fixing microbiota.**
   - Lab: rTCA (*oorA*) increased in MYCH, Calvin (*cbbM*) decreased, WL (*fhs*) did not change significantly.
   - Field: *fhs* was higher at the farm.
   - RC correlates with *cbbM* (R² = 0.073) and *fhs* (R² = 0.062); δ¹³C-RC correlates with *fhs* (R² = 0.69).
   - The authors state that fixation rates were not measured (p. 9).

   (p. 7; Fig. 4)
6. **Calcification CO₂ (introduction, cited).** Calcification absorbs 2 mol HCO₃⁻ per mol CaCO₃ and "simultaneously" releases 0.6 mol CO₂ to the atmosphere (citing Feng et al. 2023; Ray et al. 2018). Shell formation is nevertheless listed as the main "positive impact" on carbon storage, and as a "carbon storage" output in the Fig. 3 schematic. (p. 2; Fig. 3, schematic on p. 6; panel (a) is the photo inset, so "Fig. 3a" is not the right label)
7. **Conclusion, the one prose quote in this file:** "we definitively conclude that mussel farming is blue carbon positive" (p. 2). *Evidence base:* items 1–5. See B7 for why this does not follow.

### B3. Quantitative parameters

| # | Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor (as printed) |
|---|---|---|---|---|---|---|---|
| B-1 | Site coordinates | 122.76°E, 30.70°N | — | — | *M. coruscus* farm, Shengsi Gouqi Island, East China Sea | 2 | "122.76◦E, 30.70◦N" |
| B-2 | Farm sediment stations | 19 inner + 3 outer | stations | — | M1–M19, OM1–OM3; 2021–2022 | 2 | "(M1–M19) and outer (OM1–OM3)" |
| B-3 | Non-farm reference stations | 15, more than 30 km from the farm | stations | — | N1–N15, Yangtze estuary | 2 | "> 30 km from the farming area" |
| B-4 | Air–sea CO₂ flux, summer | +13.09 | mmol m⁻² d⁻¹ (+ = sea-to-air) | ± 3.19 (dispersion type and n not stated in main text) | July 2022 | 4 | "13.09 ± 3.19 mmol⋅m−2⋅d−1" |
| B-5 | Air–sea CO₂ flux, autumn | +41.40 | mmol m⁻² d⁻¹ | ± 5.23 (same) | October 2022 | 4 | "41.40 ± 5.23 mmol⋅m−2⋅d−1" |
| B-6 | Air–sea CO₂ flux, spring | −0.15 | mmol m⁻² d⁻¹ | ± 0.07 (same) | May 2023 | 1, 4 | "−0.15 ± 0.07 mmol⋅m−2⋅d−1" |
| B-7 | Station-level absolute flux scale | 0 to ≈120 | mmol m⁻² d⁻¹ | fig-read from legend circle sizes | All three seasons | 5 (Fig. 2a) | Fig. 2a legend |
| B-8 | Water-column chl α at the farm | 0.0190–3.062 | µg L⁻¹ | Range | Autumn 2022 and spring 2023 only | 4 | "0.0190 to 3.062 μg/L" |
| B-9 | Correlation of chl α with flux | negative, R² = 0.46 | — | P < 0.01 | Autumn and spring | 4 | "R2 = 0.46, P < 0.01" |
| B-10 | Sediment RC/TC, farm (MFS) | 30.82 | % | ± 2.23 (SE) | Surface sediment (depth not stated in main text) | 4 | "30.82 ± 2.23 %" |
| B-11 | Sediment RC/TC, non-farm (NFS) | 20.16 | % | ± 1.40 (SE) | Yangtze estuary | 4 | "20.16 ± 1.40 %" |
| B-12 | Sediment RC, MFS | 5.25 | g kg⁻¹ dry sediment | ± 0.31 | — | 4 | "5.25 ± 0.31 g/kg" |
| B-13 | Sediment RC, NFS | 2.85 | g kg⁻¹ | ± 0.20 | — | 4 | "2.85 ± 0.20 g/kg" |
| B-14 | Implied sediment TC (derived, approximate) | ≈17.0 (MFS); ≈14.1 (NFS) | g kg⁻¹ | derived as RC ÷ (RC/TC), using ratio of means | — | from p. 4 | — |
| B-15 | Sediment chl a, MFS | 4.33 | µg g⁻¹ sediment | ± 0.36 (SE) | — | 4 | "4.33 ± 0.36 μg/g sediment" |
| B-16 | Sediment chl a, NFS | 1.27 | µg g⁻¹ | ± 0.09 (SE) | — | 4 | "1.27 ± 0.09 μg/g sediment" |
| B-17 | Sediment chl a, outer farm (OMS) | ≈2.5 | µg g⁻¹ | fig-read | — | 5 (Fig. 2d) | Fig. 2d |
| B-18 | Correlation of RC with sediment chl | R² = 0.13 | — | P < 0.01 | Field | 4 | "R2 = 0.13, P < 0.01" |
| B-19 | Sediment HIX | NFS ≈1.25; OMS ≈1.95; MFS ≈1.86 | — | fig-read; mean ± SE | Field | 5 (Fig. 2e) | Fig. 2e |
| B-20 | Fluorescent DOM components | C1 Ex/Em 205, 275/342 (protein-like); C2 255/421 (humic-like) | nm | — | Field and lab | 4 | "Ex/Em: 205, 275/342" |
| B-21 | Laboratory tank | 80 L; 60 × 40 × 35 cm; 3 cm sediment; 3 compartments | — | — | Indoor, no flow described | 3 | "80 L aquarium tank (60 × 40 × 35 cm)" |
| B-22 | Mussel stocking | 3 lines per compartment (as worded); 2 (MYCL) or 4 (MYCH) per line | individuals | 3 aquaria per treatment | *M. coruscus* | 3 | "2 individuals per line in MYCL" |
| B-23 | Areal mussel density (derived) | ≈75 (MYCL) / ≈150 (MYCH) | ind. m⁻² of sediment | If only 3 lines per tank (figure reading): ≈25 / ≈50 | 0.24 m² of sediment per tank; 0.08 m² per compartment | derived from p. 3 | — |
| B-24 | Duration and sampling days | 271 d; days 0, 69, 164, 240, 271 | d | — | 2022-09-06 to 2023-06-04 | 3 | "lasted 271 days" |
| B-25 | Feeding gap | to 2023-02-17, from 2022-12-27 (caption) or 2022-12-20 (Fig. 1b) | dates | Internal discrepancy | COVID-19 interruption | 3 | caption vs. Fig. 1b |
| B-26 | Algal ration | 3 mL, then 9 mL after day 164 | mL (per-feeding basis and frequency not stated) | fig-read ("Algae (mL)" axis) | Labelled *C. muelleri* | 3 (Fig. 1b) | Fig. 1b |
| B-27 | Mortality (dead animals replaced) | 13 (MYCH); 5 (MYCL) | individuals | — | 271 d | 4 | "13 animals died in the MYCH" |
| B-28 | RC/TC, initial sediment | 17.53 | % | — | Lab | 4 | "17.53 % (initial sediment)" |
| B-29 | RC/TC, MYCH at day 271 | 23.49 | % | mean ± SE in Fig. 3b | Lab | 4 | "23.49 % (MYCH) on day 271" |
| B-30 | RC/TC slope, MYCH × day | 0.029 ± 0.010 | % d⁻¹ (units not stated) | P < 0.01 | LMEM | 4 | "γMYCH×day = 0.029 ± 0.010" |
| B-31 | RC/TC trajectories (days 0/69/164/240/271) | Control 17.5/≈25/≈20.8/≈19/≈18.4; MYCL 17.5/≈20.5/≈22/≈23.3/≈20; MYCH 17.5/≈21/≈22.6/≈25.1/23.49 | % | fig-read; SE bars (control day 69 SE ≈ ±3.5) | Lab | 6 (Fig. 3b) | Fig. 3b |
| B-32 | TOC at day 271 | MYCH 6.26 ± 0.13; control 5.13 ± 0.13 | g kg⁻¹ | SE | Dichromate method (DZ/T 0279–2016) | 4 | "(6.26 ± 0.13 g/kg)" |
| B-33 | TC slopes (LMEM) | control −0.008 ± 0.002 (P < 0.01); MYCL −0.003 ± 0.003 (P > 0.1); MYCH −0.006 ± 0.003 (P = 0.059) | units not stated | — | Lab | 4 | "γControl×day = −0.008 ± 0.002" |
| B-34 | TC decline by day 271 | 27.69 (MYCH); 22.94 (MYCL); 15.48 (control) | % | P < 0.05 | Wording ambiguous (B7) | 4 | "reduced by 27.69 % in the MYCH" |
| B-35 | δ¹³C of TC at day 240 | MYCH 463.5; control 130.0 | ‰ (reference not stated) | ANOVA P < 0.05 | Labelled feed | 4 | "δ13C of TC (463.5 ‰)" |
| B-36 | δ¹³C of RC at day 240 | MYCH 274.1; control 72.8 | ‰ | P < 0.05 | Labelled feed | 4 | "RC (274.1 ‰)" |
| B-37 | δ¹³C of feed algae | labelled ≈ +25,000; unlabelled ≈ −20 | ‰ | fig-read | *C. muelleri* | 6 (Fig. 3c) | Fig. 3c |
| B-38 | δ¹³C at day 0 | TC ≈ −9.5; RC ≈ −7 (both groups) | ‰ | fig-read | Lab | 6 (Fig. 3c) | Fig. 3c |
| B-39 | Fraction of sediment C replaced by algal C (MYCH, day 240) | 2.45 (TC); 1.44 (RC) | % | — | Lab | 5 | "2.45 % of the total sedimentary carbon" |
| B-40 | MYCH vs. control label incorporation | "2.45 and 2.51 times higher" | — | Derived: MYCH/control ≈ 3.4 (TC) and ≈ 3.5 (RC), so "times higher" means (MYCH − control)/control (B4) | Lab | 5 | "2.45 and 2.51 times higher" |
| B-41 | Mean molecular mass of DOM formulae | 351.05 (initial) to 381.07 (MYCH) | Da | n = 1 sample per group | Day 240 | 5 | "(351.05), increasing to 381.07" |
| B-42 | Molecular-formula counts | 4120 unique; 3040 initial; 2166 control; 1655 MYCH; 930 shared | — | n = 1 per group | Day 240 | 5 | "4120 unique MFs" |
| B-43 | Persistent / increased formulae | MYCH 5.59 / 71.40 %; control 10.00 / 45.38 % | % | ±5 % intensity threshold | Day 240 | 5 | "5.59 and 71.40 %" |
| B-44 | CRAM-like relative intensity | initial 9.53 × 10⁻⁵; MYCH +451.4 %; control +39.8 % | relative intensity (normalized) | n = 1 per group | Day 240 | 5–6 | "increased by 451.4 %" |
| B-45 | Bacterial 16S slope | MYCL 24,684,122 ± 8,008,366; MYCH 37,448,675 ± 8,008,366 | copies g⁻¹ d⁻¹ (presumed) | P < 0.01 | LMEM | 6 | "37,448,675 ± 8,008,366" |
| B-46 | Bacterial biomass trajectory | ≈3 × 10⁹ at day 0; at day 271 ≈1.7–1.8 × 10¹⁰ (MYCL, MYCH) vs. ≈7 × 10⁹ (control) | 16S rDNA copies g⁻¹ sediment | fig-read; 95 % CI ribbons | Lab | 6 (Fig. 3e) | Fig. 3e |
| B-47 | HIX | initial ≈1.5; control ≈2.3; MYCH ≈2.5 (+68.2 % vs. initial); all < 4 | — | fig-read and text | Day 271 | 6, 8 | "increased by 68.2 %" |
| B-48 | BIX | ≈0.89 / ≈0.835 / ≈0.79 (initial / control / MYCH) | — | fig-read | Day 271 | 6 (Fig. 3f) | Fig. 3f |
| B-49 | Carbon-fixation gene slopes | *oorA* MYCH +21,376 ± 5787; *cbbM* MYCL −17,066 ± 5678 and MYCH −13,487 ± 5678; *fhs* not significant | copies g⁻¹ d⁻¹ (presumed) | LMEM | Lab | 7 | "γMYCH×day = 21,376 ± 5787" |
| B-50 | Field gene abundance, MFS vs. NFS | *cbbM* ≈4.8 vs. ≈3.1 × 10⁷ (n.s.); *fhs* ≈3.9 vs. ≈2.2 × 10⁷ (significant); *oorA* ≈1.0 × 10⁶ vs. ≈6.9 × 10⁵ (n.s.) | copies g⁻¹ sediment | fig-read; mean + SE | Field | 7 (Fig. 4a–c) | Fig. 4a–c |
| B-51 | RC vs. gene abundance | *cbbM* R² = 0.073 (P < 0.05); *fhs* R² = 0.062 (P < 0.05); *oorA* R² = 0.006 (P = 0.54) | — | — | Field and lab pooled | 7 (Fig. 4g) | Fig. 4g |
| B-52 | δ¹³C-RC vs. gene abundance | *fhs* R² = 0.69 (P < 0.01); *cbbM* R² = 0.0008 (P = 0.9); *oorA* R² = 0.084 (P = 0.17) | — | — | Lab | 7 (Fig. 4h) | Fig. 4h |
| B-53 | RC method | 2 g air-dried sediment refluxed in 50 mL 6 M HCl at 115 °C for 16 h | — | — | Operational definition | 3 | "50 mL of 6 M HCl at 115 ◦C for 16 h" |
| B-54 | Ocean uptake of anthropogenic CO₂ (cited) | ~25 % (2.7 Pg C yr⁻¹) | — | — | Gruber 2023; Watson 2020 | 2 | "25 % (2.7 PgC annually)" |
| B-55 | Marine bivalve aquaculture (cited) | >17.7 million t; mussels ≈9.0 % of that | t yr⁻¹ | — | FAO 2020 | 2 | "17.7 million tonnes" |
| B-56 | CO₂ released per CaCO₃ precipitated (cited) | 0.6 | mol CO₂ (mol CaCO₃)⁻¹ | No T, S or pCO₂ given | Feng 2023; Ray 2018 | 2 | "releasing 0.6 mol of CO2" |
| B-57 | Sediment dark C fixation by Calvin-cycle bacteria (cited) | 0.27–3.37 | mmol C m⁻² d⁻¹ | Range | Liu et al. 2022 (intertidal sediments) | 2 | "0.27–3.37 mmol C m−2⋅day−1" |
| B-58 | *Mytilus* lifecycle carbon budget shares (cited) | biodeposition 38.10 %; reproductive release 26.10 % | % | Meaning ambiguous as printed | Feng et al. 2023 | 8 | "38.10 % higher in bio-deposition" |
| B-59 | Microbial share of C turnover in mussel beds (cited) | up to ~50 % | % | "as much as half" | Attard 2020; Rodil 2019 | 9 | "as much as half" |

### B4. Equations and stoichiometries, as written, with corrections

1. **Calcification** (p. 2; repeated in the Fig. 3 schematic): **Ca²⁺ + 2HCO₃⁻ = CaCO₃ + CO₂ + H₂O.**
   - As mass balance this is correct. Per mol CaCO₃, ΔDIC = −1 and ΔTA = −2, whichever carbonate species is written as the reactant. A simulator vector of (ΔDIC, ΔTA) = (−1, −2) is the invariant.
   - **Errors in how the paper uses it:**
     - **(a) The two numbers contradict each other.** The written reaction implies 1 mol CO₂ per mol CaCO₃, while the text says 0.6. The written equation is the unbuffered limit. In seawater the carbonate buffer reabsorbs part of that CO₂ (CO₂ + CO₃²⁻ + H₂O → 2HCO₃⁻).
     - **(b) The CO₂ is not released "simultaneously".** Calcification first raises seawater pCO₂ in a closed parcel. Evasion to the atmosphere happens only through air–sea exchange, over the equilibration time set by depth, k and buffer factor, which is weeks to months in a typical water column. It may happen downstream of the reef.
     - **(c) 0.6 is condition-dependent.** The amount released once pCO₂ is restored to its initial value is ψ (Frankignoulle et al. 1994). It depends on T, S and the carbonate state, and no conditions are given. *(Standard relation; not from these papers):* ψ = 2·(∂DIC/∂TA)ₚCO₂ − 1, so ψ = 0.6 corresponds to (∂DIC/∂TA)ₚCO₂ = 0.8 (derived).
     - **(d) Storage is not a sink.** The paper presents shell formation as the main "positive impact" on carbon storage (p. 2) and as a "carbon storage" output (Fig. 3 schematic). Shell CaCO₃ is inorganic C taken from the DIC pool. Forming it raises pCO₂, making it a CO₂ source once equilibrated. Shell carbon storage is not atmospheric removal.
2. **Air–sea flux, Eq. 1** (pp. 2–3): **F(CO₂) = 0.24 × ρ × k × α × (pCO₂water − pCO₂air).** The definitions are:
   - ρ, seawater density, in kg m⁻³;
   - k, CO₂ gas-transfer coefficient, in cm h⁻¹ (Wanninkhof 2014);
   - α, CO₂ solubility, in mol kg⁻¹ atm⁻¹ (Weiss 1974);
   - F > 0 means a source and F < 0 a sink.

   **Units error.**
   - The factor 0.24 converts cm h⁻¹ to m d⁻¹. With ρ in kg m⁻³ and ΔpCO₂ in µatm, Eq. 1 yields **µmol** m⁻² d⁻¹, not the **mmol** m⁻² d⁻¹ reported.
   - The conventional form, F [mmol m⁻² d⁻¹] = 0.24·k [cm h⁻¹]·K₀ [mol kg⁻¹ atm⁻¹]·ΔpCO₂ [µatm], has no explicit ρ. It implicitly takes 1 kg ≈ 1 L.
   - The reported magnitudes match the conventional form, so the paper most likely computed it correctly and mislabelled ρ.
   - **Implement in SI:** F [mol m⁻² s⁻¹] = k [m s⁻¹]·K₀ [mol kg⁻¹ atm⁻¹]·ρ [kg m⁻³]·ΔpCO₂ [atm].

   **Further issues.**
   - The paper attributes the calculation of pCO₂water and pCO₂air to the Wanninkhof (2014) method (p. 3). Wanninkhof (2014) is a gas-transfer parameterization, not a carbonate-system calculator. The K1/K2 constants, other constants, software and pH scale used to get pCO₂ from TA and DIC are not stated.
   - Neither the source of atmospheric xCO₂ nor its conversion to wet pCO₂ is described.
3. **Isotope notation** (p. 3): δX (‰) = (R_sample − R_standard)/R_standard × 1000. This is standard. The reference standard (presumably VPDB) is not stated.
   - **Derived check of B-39/B-40.** I used atom-fraction mixing, with labelled algae at +25,000 ‰ and day-0 sediment at −9.5 ‰ (TC) and −7 ‰ (RC), all fig-read. The choice of VPDB reference ratio does not affect the result.
     - MYCH: f ≈ 2.40 % (TC) and ≈ 1.43 % (RC), which reproduces the reported 2.45 % and 1.44 %.
     - Control: f ≈ 0.71 % and ≈ 0.41 %.
     - MYCH/control is therefore ≈ 3.4 (TC) and ≈ 3.5 (RC). (MYCH − control)/control ≈ 2.38 and 2.51.
   - The paper's "2.45 and 2.51 times higher" thus means "2.4–2.5 times more than control", i.e. ≈ 3.4–3.5× control. The abstract's RC "by 2.5-fold" refers to **¹³C-label incorporation into RC**, not to growth of the RC stock.
   - Linear mixing of δ values (without atom fractions) would understate the fractions at this enrichment (≈ 1.9 % for TC).
4. **CRAM-like criteria** (p. 4), as printed: 0.3 < DBE/C < 0.68, 0.2 < DBE/C < 0.95, 0.77 < DBE/C < 1.75.
   - All three ranges are labelled DBE/C, but 0.3–0.68 and 0.77–1.75 cannot both hold. This is a typesetting error; the cited scheme (Hertkorn et al. 2006) presumably uses three different ratios.
   - Other classes as printed: "highly aromatic" AImod > 0.5; "highly unsaturated" H/C < 1.5 and AImod ≤ 0.5; "saturated" H/C > 2.0. "Persistent" means a ±5 % change in normalized intensity.
5. **CRAM fold-change consistency (derived).** +451.4 % vs. initial makes MYCH 5.51× initial; +39.8 % makes control 1.40× initial. MYCH/control is therefore ≈ 3.9. The paper's discussion describes a 4.5-fold CRAM increase relative to the control (p. 8). That figure actually matches the change relative to the *initial* state.
6. **RC/TC arithmetic (derived).** If RC stayed constant while TC fell 27.69 %, RC/TC would rise from 17.53 % to 17.53/(1 − 0.2769) = **24.2 %**. The reported MYCH value at day 271 is 23.49 %. The MYCH rise is therefore fully accounted for by loss of total C. The authors also state that RC content did not change significantly (p. 8).
   - Using the same arithmetic, MYCL would reach 22.7 % and control 20.7 % if RC were constant. Fig. 3b values are ≈ 20 % and ≈ 18.4 %, so RC fell in those groups.
7. **Statistics** (p. 4): one-way ANOVA with Cochran's C test, log transform if needed, and SNK post hoc; LMEM with treatment and time fixed and aquarium random; R v4.0.3. All qPCR was run in triplicate.

### B5. Carbonate-system methods

| Item | What B reports |
|---|---|
| Measured variables | TA and DIC, measured following the general approach of Lueker et al. 2000 and Sabine et al. 1999, 2002 (p. 2). No instrument, CRM, precision or replication is reported. |
| In-situ sensors | T, pH and S from a YSI Pro Plus handheld (p. 2). pH scale and calibration not stated; not used for carbonate calculations. |
| Constants (K1/K2, KSO₄, KF, total boron) | Not stated. Lueker et al. 2000 is cited, which suggests Lueker K1/K2 but is not confirmed. |
| Software (CO2SYS, seacarb, PyCO2SYS) | Not stated. |
| Gas exchange | k from Wanninkhof (2014); wind from an anemorumbograph (AICE-16062) "during sampling", i.e. instantaneous. Anemometer height and U10 conversion not described. |
| Solubility | Weiss (1974). |
| Flux | Eq. 1, with the units problem noted in B4. Sign convention: + is sea-to-air. |
| Lab carbonate chemistry | pH was lower in mussel tanks (Fig. S11; values not in main text). No TA or DIC reported in main text. |
| Missing for reproduction | Station TA, DIC, T, S, wind, atmospheric pCO₂, n per season. All may be in the supplementary material (Fig. S1b, Tables S1–S3), which was not available here. |

### B6. Guidance for simulator modules

**Module 1 (chemistry engine).**
- Compute ψ from the full carbonate system. Never use a constant 0.6. Show ψ, the Revelle factor and (∂DIC/∂TA)ₚCO₂ side by side; ψ = 2(∂DIC/∂TA)ₚCO₂ − 1 *(standard relation)*.
- B's 0.6 has no stated conditions. It can serve only as a plausibility check for "typical surface seawater", not as a validation target.
- Record the pH scale, the constants set and the software version in every output. B shows how unreproducible results become without them.

**Module 2 (process lab).**
- **Calcification** is the vector (−1, −2) in (ΔDIC, ΔTA). Animate it in two steps:
  1. closed-system pCO₂ rise (no CO₂ "released" yet);
  2. CO₂ evasion only as gas exchange proceeds (Module 3), approaching ψ per mol CaCO₃.
- **Harvest** of soft tissue removes organic C from the box. Label it "not durable", since the tissue is consumed and respired. It is not sequestration.
- **Biodeposition** moves POC from the water column to the sediment pool, with no instantaneous change in water TA or DIC. Those changes occur later, through remineralization pathways (aerobic, denitrification, sulfate reduction, with or without pyrite burial), each with its own TA:DIC vector.

**Module 3 (time and exchange).**
- **Air–sea flux.** Use F = k·K₀·ρ·ΔpCO₂ in SI (B4), with k from Wanninkhof (2014) using U10 and the Schmidt number, and K₀ from Weiss (1974). Use the same sign convention as B (+ = sea-to-air).
- **Wind.** Accept a time series or the mean of U². Warn that a single instantaneous wind reading (as in B) is unrepresentative because k depends quadratically on wind speed. Note also that wind-only k may misrepresent sheltered, current-dominated or raft-covered sites.
- **Seasonality.** Run full annual cycles. B's three campaign means (+13.09, +41.40, −0.15 mmol m⁻² d⁻¹) show why one season cannot establish annual sink or source status.
  - Derived: the summer and autumn sources are 87× and 276× the size of the spring sink.
  - Derived: the equal-weight mean of the three sampled seasons is +18.1 mmol m⁻² d⁻¹. This is not an annual estimate, since winter was not sampled.
- **Plausibility bounds for UI warnings only.** The Fig. 2a legend scale for station-level absolute fluxes runs to 120 mmol m⁻² d⁻¹ (B-7), so coastal fluxes of tens of mmol m⁻² d⁻¹ occur at this farm. Use this for warnings, not validation.

**Module 4 (reef box model).**
- **Biodeposition enhancement.** B's still-water tank result says mussels delivered ≈3.4–3.5× more freshly fixed (¹³C-labelled) algal C into sediment TC and RC than passive settling, over 240 days (B4). Use it only as a qualitative check that the model's biodeposit flux exceeds passive settling. It is not a field parameter: there was no resuspension or current, the system was closed, and the mussels were *Mytilus* fed *Chaetoceros*.
- **Burial and permanence.** Do not equate "RC" (resistant to hot 6 M HCl) with permanent burial. Model a labile/refractory split with first-order decay and an explicit permanence horizon. Parameters must come from diagenesis and burial literature, not from B.
- **Sediment chemoautotrophy, if included at all,** should be an internal recycling flux energized by reduced products of OM remineralization (sulfide, ammonium).
  - *(Standard thermodynamic constraint; not from these papers):* the C fixed cannot exceed the organic C whose oxidation produced the reductants.
  - It must therefore never be credited as atmospheric removal. B's cited 0.27–3.37 mmol C m⁻² d⁻¹ (B-57) gives its order of magnitude.
- **pH and Ω feedback.** B reports lower pH in mussel tanks and an effect on the sediment carbonate system (p. 8). Restricted exchange around dense bivalves lowers Ω, and sedimentary CaCO₃ dissolution (a TA source) becomes possible. Include dissolution as a function of Ω, with rate parameters from other documents.

**Validation targets.** None from the main text. If the supplementary station data are obtained, the three seasonal fluxes become a strong test of Module 3 (inputs: TA, DIC, T, S, wind and atmospheric pCO₂ per station).

### B7. Caveats, disputes, weaknesses

- **Annual "sink" claim unsupported.** One spring influx (−0.15 ± 0.07) vs. large summer and autumn effluxes, with no winter campaign. The spring value is small enough to be within systematic error.
  - Inverting Eq. 1 gives ΔpCO₂ = F/(0.24·k·α). With order-of-magnitude assumptions k ≈ 10 cm h⁻¹ and α ≈ 0.03 mol kg⁻¹ atm⁻¹ (assumed, not from B), that is ≈ 2 µatm.
  - This is below the typical uncertainty of pCO₂ computed from TA and DIC, and no uncertainty propagation is reported.
- **No flux control.** No non-farm air–sea flux was measured alongside, so neither the spring sink nor the summer/autumn source can be attributed to mussels.
  - The authors themselves cite a regional pattern in the East China Sea (stronger sink in winter and spring; Guo 2015; Zhai & Dai 2009; Yu 2023), which points to physical and regional drivers.
  - **Critic-side overreach to avoid:** the same lack of a control means B's summer and autumn sources cannot be used to show that mussel farms are CO₂ sources.
- **Weak chl–flux correlation.** The correlation (R² = 0.46) pools only autumn and spring. Two seasonal clusters can produce it with no mechanistic link: autumn is warm, high in pCO₂ and high flux; spring is cooler and bloom-influenced.
- **Weak sediment control.** The comparison (MFS vs. Yangtze-estuary stations more than 30 km away) confounds farming with salinity, turbidity, sediment provenance and riverine OM. There are no before/after data. The outer farm stations (OMS) were statistically intermediate ("ab") in RC/TC.
- **No sequestration flux can be computed.** All sediment data are concentrations (g kg⁻¹, %). There are no sediment accumulation rates, no dating, no dry bulk density and no sampled depth interval in the main text.
- **RC/TC is a mixed metric.**
  - RC is organic C that survives hot acid, since acid removes carbonate. TC from combustion includes carbonate C. RC/TC therefore rises if sediment carbonate is lost.
  - In the lab, TC fell most with mussels (as worded: −27.69 % MYCH vs. −15.48 % control), while TOC at day 271 was highest in MYCH. Taken together this implies the extra TC loss was inorganic, consistent with carbonate dissolution under the lowered pH B reports. This is an inference: TOC (dichromate) and TC (combustion) methods are not strictly additive.
  - The MYCH rise in RC/TC is fully explained by TC loss at constant RC (B4 item 6).
  - The sentence reporting the 27.69 % reduction can also be read as MYCH TC being 27.69 % below control TC. Under that reading the conclusion (less total C with mussels) still holds.
- **Operational recalcitrance.** "RC" is defined operationally. The cited methods paper (Paul et al. 2006) questions whether acid hydrolysis measures meaningful pools.
- **Unreplicated FT-ICR-MS.** One sample per group, so no statistical inference is possible. CRAM "relative intensity" is a normalized spectral fraction, not a mass of C. The "4.5-fold vs. control" statement does not match the data (B4 item 5).
- **Genes are not rates.** Gene abundance is not fixation rate, and the authors did not measure rates (p. 9). The RC–gene correlations explain only 6–7 % of variance (R² = 0.073, 0.062). Chemoautotrophy is energized by remineralization products and recycles C; it is not new atmospheric uptake (B6).
- **Lab artefacts.** Closed, still tanks; 3 cm sediment; a ~2-month feeding gap with conflicting dates (B-25); mortality of 13 and 5 animals, replaced, adding decaying tissue; lowered pH; and a feed ration that rose from 3 to 9 mL after day 164.
  - Most of the ¹³C label enrichment appeared between days 164 and 240, after the larger ration began (Fig. 3c).
  - At day 164, *control* TC was slightly more enriched than MYCH (≈ +1 vs. ≈ −3 ‰, fig-read; marked significant).
- **Presentation.** Fig. 2b uses a broken y-axis on which the −0.15 bar looks comparable to the +13 and +41 bars.
- **Conflicts with literature the paper cites.**
  - Munari et al. 2013 and Mistri & Munari 2012 (shell formation is a CO₂ source) are acknowledged, yet shell formation is still presented as storage.
  - Paul et al. 2006 (validity of acid hydrolysis) and Dyksma et al. 2016 (dark fixation in coastal sediments by sulfur-oxidizing Gammaproteobacteria, i.e. reduced-sulfur-fuelled) are cited without addressing their implications.
- **Critic-side overreach the B data rebut.**
  - B's label experiment shows that bivalve biodeposition does accelerate transfer of freshly fixed phytoplankton C to sediment. Critiques that deny any such transfer overreach.
  - The open questions are net burial, the counterfactual fate of that C, and the air–sea consequence.
- **Missing terms.** B does not quantify calcification CO₂ in its farm budget. It also does not track whether buried algal C would have been respired, exported or buried anyway without mussels.

---

## C. Dias et al. (2023), *Food Webs* 35: e00282

### C1. Citation and summary

Dias, E., Morais, P., Antunes, C., Hoffman, J.C. (2023). The benthic food web connects the estuarine habitat mosaic to adjacent ecosystems. *Food Webs* 35: e00282. Open access (CC BY-NC-ND). Received 4 May 2022; accepted 2 April 2023.

**Summary.**
- **Site.** Minho River estuary, NW Iberian Peninsula, on the Portugal–Spain border. It is shallow, mesotidal and river-dominated, with low chl. Habitats include the river mouth, a saltmarsh (Coura river), a brackish transition zone and tidal freshwater wetlands (TFW).
- **Stations.** S1 at the mouth; S2 at the Coura saltmarsh, ~4 km upstream; S3 at 8 km; S4 at 15 km and S5 at 21 km, both in the TFW. S4 and S5 are pooled as "TFW".
- **Sampling.** Full-moon spring tides, January–September 2011, grouped as winter (Jan–Mar; high discharge), spring (Apr–Jun; intermediate) and summer (Jul–Sep; low discharge).
- **What was measured.**
  - δ¹³C, δ¹⁵N and molar C:N of POM.
  - chl a, from surface (50–100 cm below the surface) and bottom (0.5 m above the bed) water.
  - Isotopes of microphytobenthos, macroalgae and vascular plants.
  - Isotopes of benthic and epibenthic consumers: zooplankton, bivalves (*Scrobicularia plana*, *Corbicula fluminea*), polychaetes, isopods, amphipods, insect larvae, oligochaetes, gastropods, shrimp, crabs and fish.
- **Analysis.** Diet sources from the Bayesian mixing model SIAR; trophic position following Post (2002). End-members for marine phytoplankton and C₄ marsh plants came from the literature or earlier Minho studies.
- **Not included:** oysters, carbonate chemistry, fluxes, burial or production rates.

### C2. Key claims and the evidence behind each

1. **Seaward isotope gradient.** δ¹³C increases seaward and δ¹⁵N decreases seaward, in both OM sources and consumers, most strongly in summer. *Evidence:* Tables 1–2; Figs. 2–3. (pp. 1, 5–7)
2. **Two trophic pathways.**
   - A phytoplankton-based pathway: zooplankton and other filter feeders, and some deposit feeders, mainly amphipods and polychaetes.
   - A detritus-based pathway: deposit feeders such as insect larvae, oligochaetes, gastropods and small shrimp, partly mediated by a microbial food web.

   *Evidence:* isotope biplots and SIAR. (pp. 1, 8)
3. **High discharge brings terrestrial OM into the POM used by suspension feeders.** In winter, POM δ¹³C is ca. −28 ‰ (range −28 to −24 ‰) and C:N > 10. *Evidence:* Fig. 2; C:N thresholds from Hedges et al. 1986, 1997. (pp. 1, 9)
4. **Low discharge pushes marine intrusion upriver**, so consumers become ¹³C-enriched there. *Evidence:* Table 2; Fig. 3. (pp. 1, 7, 9)
5. **Allochthonous subsidies are large.** They include marine and freshwater phytoplankton, macroalgae and terrestrial POM. Their share in filter- and deposit-feeder diets peaks at 78.3 % (S1, spring) and 80.3 % (S2, summer). Autochthonous sources peak at 63.5 % (S3, spring) and 61.1 % (TFW, summer). *Evidence:* SIAR modes; Fig. 5. (p. 8)
6. **Food-chain length.** The food web spans four trophic levels, with TP from 2.0 to 4.6. TP was highest at S2 and lowest in the TFW, and higher in spring and summer than in winter. It was unrelated to food quality (phytoplankton vs. detritus) and shorter where chl was high. *Evidence:* ART ANOVA; Fig. 6. (pp. 8, 10)
7. **Benthic consumers link the estuary with land and sea,** and benthic–pelagic coupling is a major energy-transfer route. *Evidence:* synthesis. (pp. 1, 10)
8. **The invasive *Corbicula fluminea* may have simplified the upriver food web.** It makes up >90 % of macrofauna biomass there. This is a hypothesis; no pre-invasion data exist. (p. 10)

### C3. Quantitative parameters

| # | Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor (as printed) |
|---|---|---|---|---|---|---|---|
| C-1 | Watershed area | 17,080 (95 % Spain, 5 % Portugal) | km² | — | Minho River | 2 | "17,080 km2" |
| C-2 | River length; length along the border | 343; 76 | km | — | — | 2 | "343 km long" |
| C-3 | Mean annual discharge | 300 | m³ s⁻¹ | ~100 (summer) to >600 (winter) | Long-term | 2 | "300 m3 s−1" |
| C-4 | Seasonal discharge, study context | winter 400–600; summer <200 | m³ s⁻¹ | — | From Dias et al. 2016 | 9 | "(400–600 m3.s−1" |
| C-5 | Limit of tidal influence; TFW reach | ~40 km; uppermost 30 km | km | — | — | 2 | "about 40 km inland" |
| C-6 | Estuary area | 23 (9 % intertidal) | km² | — | — | 2 | "area of 23 km2" |
| C-7 | Tidal range | 0.7–3.7 | m | Mesotidal | — | 2 | "between 0.7 m and 3.7 m" |
| C-8 | Typical chl a | 1.3 (low salinity) to 2.1 (brackish) | µg L⁻¹ | 2000–2010 averages | Brito et al. 2012 | 2 | "from 1.3 μg L−1" |
| C-9 | Salinity at the river mouth | 25 (winter) to 32 (summer) at high tide; 0 at low tide in high discharge | PSS | — | — | 2 | "between 25 in winter and 32 in summer" |
| C-10 | Salinity in the middle estuary | 0 (winter) to 20 (summer) | PSS | — | — | 2 | "between 0 in winter and 20" |
| C-11 | Station salinity, Jan–Sep 2011 | S1 23.1 ± 11.3; S2 20.5 ± 12.4; S3 5.4 ± 8.2; S4–S5 < 0.5 | PSS | mean ± SD | Surface and bottom | 4–5 | "23.1 ± 11.3 (S1)" |
| C-12 | Station distance from the mouth | S1 adjacent; S2 ~4; S3 8; S4 15; S5 21 | km | — | — | 2 | "~4 km from the river mouth" |
| C-13 | *Corbicula fluminea* share of macrofauna biomass | >90 | % | — | TFW (p. 2); middle and upper estuary (p. 10) | 2, 10 | ">90% of the total benthic macrofauna biomass" |
| C-14 | Water sampling depths | surface 50–100 cm below the surface; bottom 0.5 m above the bed | — | — | 2-L Ruttner bottle | 2 | "(50–100 cm below the surface)" |
| C-15 | Filtration | POM 1 L and chl 0.5 L; 150 µm prefilter; GF/F (POM) and GF/C (chl), precombusted at 500 °C for 2 h | — | — | Filters frozen at −20 °C | 3 | "pre-combusted (500 ◦C for 2 h)" |
| C-16 | Biological sampling gear | plankton net 200 µm; beam trawl 1 m, 5 mm stretched mesh, towed at 2 km h⁻¹ | — | — | — | 4 | "towed at 2 km h−1" |
| C-17 | Effect of HCl fumigation on δ¹⁵N | ca. 0.4 | ‰ | — | Lorrain et al. 2003 | 4 | "ca. 0.4‰, in δ15N" |
| C-18 | IRMS analytical error | ±0.1 | ‰ (δ¹³C and δ¹⁵N) | Mean SD of replicate reference material | — | 4 | "±0.1 ‰ for both" |
| C-19 | Generic trophic enrichment | δ¹⁵N ca. +3 ‰; δ¹³C ca. +1 ‰ per trophic level | ‰ | — | Literature | 2 | "enriched by ca. 3‰" |
| C-20 | Trophic enrichment factors used in SIAR | δ¹³C −0.41 ‰ (primary) / +0.5 ‰ (secondary); δ¹⁵N +2.5 ‰ (primary) / +3.4 ‰ (secondary); +5.9 ‰ for two levels | ‰ | Normal distributions assigned | Vander Zanden & Rasmussen 2001 | 4 | "+ 2.5‰ or + 5.9‰ δ15N" |
| C-21 | Ethanol-preservation correction | +0.4 ‰ δ¹³C; +0.6 ‰ δ¹⁵N | ‰ | — | Zooplankton | 4 | "(+0.4‰ δ13C, +0.6‰ δ15N)" |
| C-22 | Alternative enrichment for *H. diversicolor* | +1.6 ‰ δ¹³C; +5.0 ‰ δ¹⁵N | ‰ | Estimated with an SOM baseline | Kristensen et al. 2019 | 9 | "+ 1.6‰ for δ13C" |
| C-23 | Isotopic half-life of small invertebrates | <1 month | — | — | Zooplankton, mussels, shrimp | 10 | "less than one month" |
| C-24 | δ¹³C-DIC shift in production/respiration hotspots | ±1.5 | ‰ | — | Su et al. 2019 | 8 | "(±1.5 ‰; Su et al., 2019)" |
| C-25 | Macroalgae δ¹⁵N / δ¹³C | S1 8.5 (0.5) / −13.9 (0.0); S2 7.7 (2.0) / −17.0 (0.8); S3 9.3 (1.2) / −12.6 (1.8) | ‰, mean (SD) | — | Jan–Sep 2011 | 5 (Table 1) | Table 1 |
| C-26 | POM δ¹⁵N / δ¹³C | S1 5.0 (3.0) / −22.9 (2.6); S2 5.4 (1.9) / −24.2 (2.0); S3 5.5 (1.9) / −25.9 (2.0); TFW 6.4 (1.6) / −28.0 (1.0) | ‰ | — | Same | 5 (Table 1) | Table 1 |
| C-27 | Microphytobenthos δ¹⁵N / δ¹³C | S1 4.7 (1.9) / −18.0 (1.5); S2 8.3 (0.9) / −18.6 (1.7); S3 7.4 (1.9) / −21.3 (3.9); TFW 8.4 (1.7) / −26.4 (2.4) | ‰ | — | Same | 5 (Table 1) | Table 1 |
| C-28 | Emergent aquatic vegetation, TFW | 5.4 (1.6) / −28.7 (0.3) | ‰ | — | — | 5 (Table 1) | Table 1 |
| C-29 | Submerged aquatic vegetation, TFW | 11.0 (2.7) / −21.3 (1.3) | ‰ | — | — | 5 (Table 1) | Table 1 |
| C-30 | Terrestrial plants, TFW | 3.1 (4.9) / −28.2 (1.3) | ‰ | — | — | 5 (Table 1) | Table 1 |
| C-31 | C₄ saltmarsh plants | δ¹³C −13.9 ± 0.5; δ¹⁵N 7.1 ± 0.4 | ‰ | 2015 estimates; a broader range was used in the model | Dias et al. 2020 | 10 | "−13.9 ± 0.5‰ for δ13C" |
| C-32 | Terrestrial (C₃) plant δ¹³C | ca. −28 | ‰ | — | Atmospheric CO₂ uptake | 8 | "δ13C values of ca. -28‰" |
| C-33 | Freshwater phytoplankton δ¹³C | −31 | ‰ | — | Dias et al. 2016 | 9 | "(δ13C: −31‰" |
| C-34 | POM molar C:N, station means | 8.6 ± 2.2 (S3) to 9.8 ± 1.7 (S4) | mol mol⁻¹ | mean ± SD | Highest in high-discharge periods | 5 | "8.6 ± 2.2 (S3) and 9.8 ± 1.7 (S4)" |
| C-35 | C:N source thresholds | terrestrial OM >10; marine phytoplankton ~7; brackish POM 8–9 | mol mol⁻¹ | — | Hedges et al. 1986, 1997 | 6 | "marine phytoplankton (~7)" |
| C-36 | Winter POM signature | δ¹³C −28 to −24 ‰; C:N >10 | — | — | High discharge | 9 | "−28‰ to −24‰" |
| C-37 | Winter chl a | 0.8 ± 0.8 | µg L⁻¹ | mean ± SD | High discharge | 9 | "(0.8 ± 0.8 μg L−1)" |
| C-38 | August bloom | chl up to 8× other months (TFW) and up to 6× (middle estuary); TFW δ¹³C-POC −30 ‰; C:N <10 | — | — | August 2011 | 9 | "up to 8 times higher" |
| C-39 | Monthly POM ranges, all stations | δ¹³C ≈ −30.5 to −19.5 ‰; δ¹⁵N ≈ −1.5 to 11.5 ‰; C:N ≈ 5 to 12.8; chl ≈ 0 to 5.5 µg L⁻¹; surface salinity 0 to ≈37 | — | fig-read | Jan–Sep 2011 | 3 (Fig. 2) | Fig. 2 |
| C-40 | *Scrobicularia plana* (filter feeder), S1: δ¹³C / δ¹⁵N | spring −19.6 (0.10) / 6.4 (0.10), n = 3; summer −16.7 (0.60) / 9.1 (1.40), n = 12 | ‰ | mean (SD) | — | 5 (Table 2) | Table 2 |
| C-41 | *Corbicula fluminea* (filter feeder), S3 | winter −25.3 (0.63) / 10.0 (1.08), n = 35; spring −26.5 (0.60) / 10.5 (0.89), n = 7; summer −26.8 (1.57) / 11.4 (0.43), n = 16 | ‰ | — | Foot muscle | 5 (Table 2) | Table 2 |
| C-42 | *Corbicula fluminea* (filter feeder), TFW | winter −26.7 (0.75) / 8.3 (0.95), n = 32; spring −27.7 (0.98) / 8.5 (0.28), n = 17; summer −27.4 (1.11) / 9.0 (0.67), n = 20 | ‰ | — | Foot muscle | 5 (Table 2) | Table 2 |
| C-43 | Zooplankton (filter feeders, pooled), winter / spring / summer | S1 −18.7/8.1, −19.0/8.2, −16.9/6.9; S2 −18.6/8.3, −18.5/7.1, −16.7/7.0; S3 −32.0/6.5 (n = 1), −26.2/8.8, −19.1/8.0; TFW −31.5/11.3, −26.9/10.7, −27.9/11.4 | ‰ (δ¹³C/δ¹⁵N) | SDs in Table 2 | Lipid- and ethanol-corrected | 5 (Table 2) | Table 2 |
| C-44 | Consumer δ¹³C range by trophic guild | filter feeders −32.0 to −16.7; deposit feeders −29.2 to −13.9; epibenthic omnivores −19.9 to −15.7; zoobenthivores −25.6 to −17.6 | ‰ | — | — | 6–7 | "−32.0‰ in S3 and TFW" |
| C-45 | Consumer δ¹⁵N range by trophic guild | filter feeders 6.4–11.4; deposit feeders 7.7–12.7; epibenthic omnivores 10.6–13.7; zoobenthivores 10.8–14.9 (Table 2 shows 15.1 for *P. microps*, S2 winter) | ‰ | — | — | 7 | "between 10.8 ± 0.10‰" |
| C-46 | Allochthonous share of filter- and deposit-feeder diets | maxima 78.3 % (S1, spring) and 80.3 % (S2, summer); other cells ≈39–76 %; minimum 36.5 % (S3, spring, = 100 − 63.5) | % (mode of mixing-model posterior) | Other cells fig-read or derived (TFW summer 38.9 = 100 − 61.1) | Two-category split: allochthonous + autochthonous = 100 % | 8 (Fig. 5) | "(78.3%)" / "(80.3%; Fig. 5)" |
| C-47 | Autochthonous share | maxima 63.5 % (S3, spring) and 61.1 % (TFW, summer) | % | — | — | 8 | "(63.5%)" / "(61.1%; Fig. 5)" |
| C-48 | Largest single-source contributions | emergent vegetation (incl. C₄) ≈72 % to filter feeders at S2 in summer; POM ≈70 % to filter feeders at S3 in winter | % | fig-read | Mixing-model modes | 7 (Fig. 4) | Fig. 4 |
| C-49 | Trophic position range | 2.0 (*P. flesus*, TFW, summer) to 4.6 (*P. microps*, S3, winter) | TP | Fig. 6 whiskers span only ≈2.15–4.15 (C7) | Epibenthic consumers | 8 | "TP values varying between 2.0" |
| C-50 | Mean food-chain length | 2.7 (TFW) to 3.6 (S2) | TP | — | — | 10 | "between 2.7 (TFW) and 3.6 (S2)" |
| C-51 | ART ANOVA results | station F(2,405) = 10.0; season F(3,405) = 60.0; p < 0.05 | — | Degrees of freedom look swapped (C7) | — | 8 | "F(2,405) = 10.0" |
| C-52 | δ¹⁵N offset of consumers above MPB | ca. 6 | ‰ | ≈ 2 trophic levels | *C. carinata* and *H. diversicolor*, S3, summer | 9 | "higher δ15N values (ca. 6‰)" |

### C4. Equations, as written

- **Isotope notation** (p. 4): δX = (R_sample/R_standard − 1) × 10³. Standards are VPDB for C and air for N.
- **Trophic position** (p. 4; Post 2002a): TP = λ + (δ¹⁵N_consumer − δ¹⁵N_baseline)/3.4. Here λ = 2, with copepods as the baseline organism, and 3.4 ‰ is the δ¹⁵N enrichment per trophic level.
  - **Derived check.** *P. microps*, S3, winter, using Table 2 means (14.8 ‰) and the S3 winter zooplankton value (6.5 ‰, n = 1): TP = 2 + 8.3/3.4 = **4.44**. This agrees with the text's maximum of 4.6, but not with the Fig. 6 range for S3 winter (≈2.85–3.45). The baseline used for Fig. 6 is unclear.
- **Mixing model.** SIAR (Parnell et al. 2010): a Bayesian solution of indeterminate linear mixing equations with normally distributed sources and enrichment factors, a residual error term and 95 % credibility intervals (p. 4).
- **Lipid corrections** are cited, not reproduced: Smyntek et al. 2007, Eq. 5 for zooplankton; Hoffman & Sutton 2010, Eq. 6 for benthic and epibenthic animals.
- **No chemical reaction equations appear in C.**

### C5. Carbonate-system methods

**None.** There are no TA, DIC, pH, pCO₂ or gas-exchange measurements. Carbonates were removed from POM and MPB filters by HCl fumigation before isotope analysis (p. 4). That step is sample preparation, not carbonate chemistry.

The only DIC-related statements are qualitative or cited:
- δ¹³C-DIC usually increases with salinity (p. 8).
- Production and respiration hotspots can shift δ¹³C-DIC by ±1.5 ‰ (Su et al. 2019).

### C6. Guidance for simulator modules

**Module 1 (chemistry engine).** Nothing quantitative. If a δ¹³C-DIC tracer is ever added, it should mix conservatively with salinity (Fry 2002, cited by Dias) and be shifted by production and respiration. The ±1.5 ‰ figure is only an order of magnitude.

**Module 2 (process lab: river/ocean mixing).**
- Mixing must be conservative in S, TA and DIC (and in δ¹³C-DIC if tracked), with end-members the user supplies. Dias gives no TA or DIC end-members, so the simulator must not present any "Minho chemistry".
- An optional **"river-dominated, low-chl, mesotidal estuary" hydrology preset**, from Dias:
  - discharge 100 to >600 m³ s⁻¹ (mean 300);
  - tidal range 0.7–3.7 m;
  - area 23 km², 9 % intertidal;
  - tidal limit ~40 km;
  - salinity at the mouth 25–32 at high tide (0 at low tide during floods).
- Mean depth and volume are **not** given, so residence time cannot be derived from Dias alone.

**Module 3 (time and exchange).**
- **Residence time controls the biology** (qualitative):
  - Low discharge in summer (<200 m³ s⁻¹) lengthens residence time and allows blooms; August chl reached up to 8× other months in the TFW.
  - High discharge in winter (400–600 m³ s⁻¹) brings turbidity and rapid flushing that suppress production (chl 0.8 ± 0.8 µg L⁻¹).
- If NPP is time-resolved, make it depend on residence time and turbidity.
- The same flushing that suppresses blooms also exports DIC and TA anomalies before they equilibrate with the air. Track both effects.

**Module 4 (reef box model).**
- **Provenance tracking.** Split filtered seston, biodeposits and buried OC into:
  - *allochthonous*: terrestrial POM, marine or freshwater phytoplankton, imported macroalgae;
  - *autochthonous*: estuarine phytoplankton, MPB, SOM.

  For Monte Carlo runs, use a placeholder allochthonous share of **0.37–0.80** (C-46/C-47). That range comes from the diets of Minho benthic consumers, not from oyster biodeposits. Replace it with reef-specific δ¹³C, δ¹⁵N or C:N data.
- **Counterfactual switch for imported OC.** Without the reef, would it have been respired in the box, exported, or buried anyway? Default to "unknown" and sample it in the Monte Carlo. Burial of imported OC counts as atmospheric benefit only to the extent it would otherwise have been remineralized within the accounting boundary and horizon.
- **Seston and biodeposit stoichiometry.** Default POM molar C:N 8.6–9.8 (C-34). Use ~7 for marine phytoplankton and >10 for terrestrial-dominated high-discharge periods (C-35). Combine this with Hessen's egestion argument (A6): feces may be C-enriched relative to food when nutrients limit.
- **Isotope cross-check option.** Use Table 1 end-members (C-25 to C-33) with the enrichment factors in C-20/C-21.
  - Bivalve tissue integrates its diet over less than a month (C-23), so tissue sampling for MRV must be at least seasonal.
  - Sediment OC δ¹³C, rather than tissue, is the relevant observable for buried-C provenance.
- **Lateral export through consumers.** Mobile epibenthic predators (crabs, shrimp, gobies, flounder; TP 2–4.6) move C between habitats. Dias gives no export rates, so a reef box model can include a consumer-export term only as an explicit, uncertain parameter.

**Validation targets.** None for carbonate chemistry. The trophic-position formula check above is an internal-consistency example only.

### C7. Caveats, disputes, weaknesses

- **Not about oysters or reefs.** Generalizing to oyster reefs is by analogy only (bivalve suspension feeders in a river-influenced estuary).
- **Text/table/figure inconsistencies.**
  - **Macroalgae δ¹³C.** The text says the most enriched source was "macroalgae in S1" at −15.9 ± 2.3 ‰ (p. 5). Table 1 gives S1 macroalgae as −13.9 (0.0), and the most enriched source is S3 macroalgae at −12.6 (1.8).
  - **Zoobenthivore δ¹⁵N maximum.** The text gives 14.9 ‰ (p. 7), but Table 2 lists *P. microps* S2 winter at 15.1 ‰.
  - **Trophic-position extremes.** The text's TP extremes (2.0 and 4.6) lie outside the Fig. 6 whisker ranges (≈2.15–4.15) even though the caption says whiskers show the range. The Table 2 means give TP ≈ 4.44 for *P. microps* S3 winter (C4), which suggests Fig. 6 used a different baseline.
  - **ANOVA degrees of freedom.** Station (4 levels) is reported as F(2,405) and season (3 levels) as F(3,405). The numerator degrees of freedom appear swapped.
- **Assumptions in the source split.**
  - Marine phytoplankton and C₄ end-members are taken from other studies (Bode 2007; McMahon 2013; Dias 2020). The C₄ estimate is from 2015.
  - The allochthonous/autochthonous classification of emergent vegetation (including C₄ marsh plants) is not stated explicitly. At S2 in summer, filter feeders take ≈72 % from emergent vegetation (fig-read) and the allochthonous share is 80.3 %, which suggests marsh vegetation was counted as allochthonous. Make sure the simulator's definition of "allochthonous" matches its own system boundary.
- **Isotopic baselines.** The authors discuss δ¹³C-DIC confounding (estuarine turbidity maximum, production and respiration), the uncertain enrichment factor for *H. diversicolor*, and alignment with tissue turnover times (pp. 8–10).
- **No rates or fluxes.** Diet shares are assimilation proportions, not C fluxes. They cannot be converted to burial or export without biomass, production and egestion data.
- **Neutral reading for the oyster debate.**
  - Dias supports a key MRV caveat: much of the OM that estuarine bivalves process may be imported, and imported C is not new local fixation.
  - It does **not** follow that burial of imported OC is never additional. That depends on the counterfactual fate of the OC (§D5).

---

## D. Cross-document synthesis for the simulator

### D1. Accounting definitions to hard-code (with source support)

| Concept | Rule for the simulator | Support in these documents |
|---|---|---|
| Stock vs. flux | Separate data types and units: stocks in mol C m⁻², fluxes in mol C m⁻² yr⁻¹. Credits come from attributable fluxes or stock changes, never from standing stocks. | A's stock-as-flux slip (A7); B reports only concentrations (B7). |
| Storage vs. atmospheric removal | Atmospheric removal is the integrated air–sea CO₂ flux difference (scenario minus counterfactual), including water exported before it equilibrates. Organic C burial, shell C, RC and harvested tissue are storage terms that change the air–sea flux only through their effects on DIC, TA and pCO₂. | A2 item 9 (biological vs. solubility pump); B4 item 1 (shell treated as storage). |
| ψ | Always computed from the carbonate state, and realized over the equilibration timescale, not instantaneously. | B4 item 1. |
| Recycling vs. new fixation | Nutrient regeneration, microbial reprocessing and chemoautotrophy are internal loops. NPP sustained by regenerated nutrients is not additional unless the stoichiometric supply of nutrients changes. | A (nutrient limitation; preferential nutrient remineralization); B (chemoautotrophy); C (microbially processed detritus). |
| Provenance | Every OC pool carries an allochthonous/autochthonous tag, plus a counterfactual-fate parameter. | C2 item 5; A2 item 10 (lakes as CO₂ conduits because of imported OC). |
| Permanence | An explicit horizon parameter, with labile/refractory decay of buried OC. Operational "recalcitrant" fractions are not permanence. | A7; B7. |

### D2. Parameters this extraction can supply to Module 4 (all with uncertainty)

| Parameter | Default | Monte Carlo range | Source | Strength |
|---|---|---|---|---|
| OM C:N:P for production and remineralization vectors | 106:16:1 | Presets: C-rich (algal C:P ≈110–190), C-only DOC, terrestrial detritus | A-30, A-24 to A-26, A-14 | Generic; not reef-specific |
| Seston/POM molar C:N (estuarine) | ≈9 | 7 (marine phytoplankton) to >10 (terrestrial) | C-34, C-35 | Minho data; analogue only |
| Allochthonous share of OC processed by benthic suspension feeders | none (site data required) | 0.37–0.80 (placeholder) | C-46, C-47 | Diet proportions, not biodeposits |
| Biodeposition enhancement over passive settling | qualitative only | ≈3.4–3.5× in still tanks (derived) | B4 item 3 | Lab, *Mytilus*; not transferable |
| Sediment dark (chemoautotrophic) C fixation | 0 net effect on the atmosphere | 0.27–3.37 mmol C m⁻² d⁻¹ as an internal recycling flux | B-57 (cites Liu et al. 2022) | Cited value; intertidal sediments |

**Not available from these documents; take from other corpus extractions:**
- oyster calcification, filtration and biodeposition rates;
- burial efficiency;
- remineralization pathway partitioning (aerobic, denitrification, sulfate reduction with or without pyrite);
- shell dissolution kinetics;
- macroalgal NPP;
- site gas-transfer velocities, depths and residence times;
- reef TA, DIC, pH, Ω and pCO₂ anomalies.

### D3. Implementation checklist derived from errors found

1. Flux equation in SI with explicit ρ and unit tests (B4 item 2; D4 item 1).
2. Never display "CO₂ released by calcification" at t = 0. Show the pCO₂ rise first, then evasion as gas exchange proceeds (B4 item 1).
3. Report annual integrals only from full-year runs. Flag single-season extrapolation (B7).
4. Compute fold changes as ratios and label them unambiguously ("3.4× control", not "2.4 times higher") (B4 items 3 and 5).
5. Any sediment "sequestration" metric must be organic-only, or explicitly separate carbonate C, so that carbonate dissolution cannot masquerade as OC gain (B7).
6. Keep production C:N:P and remineralization C:N:P separate (A2 item 15).
7. Require stated constants, pH scale and software version in every export (B5).

### D4. Unit tests and internal-consistency checks (in place of published validation targets)

1. **Air–sea flux units.** With arbitrary test inputs k = 10 cm h⁻¹, K₀ = 0.03 mol kg⁻¹ atm⁻¹, ΔpCO₂ = +100 µatm, ρ = 1025 kg m⁻³:
   - the SI form gives 7.38 mmol m⁻² d⁻¹;
   - the conventional form 0.24·k·K₀·ΔpCO₂ gives 7.20 (implicitly ρ = 1000).

   The two must differ by exactly ρ/1000. Do not reproduce B's literal Eq. 1, which would give 7380 for these inputs.
2. **Calcification.** (ΔDIC, ΔTA) = (−1, −2) per mol. In a closed parcel pCO₂ must rise. Re-equilibrating at constant TA must release ψ = 2(∂DIC/∂TA)ₚCO₂ − 1 mol CO₂ per mol CaCO₃, with ψ increasing with pCO₂ (qualitative check). Release must be 0 at t = 0 and approach ψ with the Module 3 time constant.
3. **Redfield remineralization vectors** (derived): ΔTA/ΔDIC = +15/106 for NH₄⁺ release and −17/106 with complete nitrification.
4. **Isotope tracer** (only if implemented). Atom-fraction mixing with B's fig-read end-members must give ≈2.40 % (TC) and ≈1.43 % (RC) for MYCH. Published: 2.45 % and 1.44 %.
5. **Lake toy** (optional). P = R at chl 16.0 µg L⁻¹ from A's printed coefficients; the paper says 14.

### D5. Neutrality ledger

**Where pro-sink claims in these documents overreach (B):**
- B's "definitive" blue-carbon conclusion (B2 item 7) rests on one small spring influx, sediment concentration contrasts with a distant non-matched site, an RC/TC metric that rises when total C is lost, and gene abundances.
- Shell formation is counted as storage while the paper's own reaction shows a CO₂ source.
- The calcification term is never netted against the claimed sink.

**Where critiques of oyster/bivalve carbon claims could overreach (these documents give reasons for caution):**
1. **Gross respiration as net emission.** Counting bivalve respiration of filtered phytoplankton as a *net* emission ignores that other heterotrophs would respire much of that OM in the bivalves' absence (A's excess-C and heterotroph framework). Net effect requires a counterfactual. B attributes such organism-level budgets to Ahmed 2017, Mistri & Munari 2012 and Munari 2013.
2. **Denying biodeposition.** B's ¹³C label data show faster transfer of freshly fixed algal C into sediments with mussels present (≈3.4× control, still tanks). The open question is net burial and its air–sea consequence, not whether transfer happens.
3. **Treating all burial of allochthonous OC as non-additional.** If imported OC would otherwise have been remineralized within the system boundary, burying it reduces CO₂ production. C shows such imported OC is a large share of what benthic consumers process, which cuts both ways.
4. **ψ = 0.6 as a universal constant.** It is condition-dependent and realized only at equilibration. Location matters for MRV (Halloran's downstream point), although eventual release is expected unless the water is isolated from the atmosphere.
5. **Using B's summer/autumn source fluxes to show that mussel farms are CO₂ sources.** With no concurrent control site, these fluxes are no more attributable to mussels than the spring sink is.

**Nutrient coupling as a two-sided term (A).** Reef-enhanced denitrification adds TA (CO₂ uptake capacity) but removes N that could support Redfield-equivalent C fixation in an N-limited system. The simulator must compute both effects rather than assume either dominates.
