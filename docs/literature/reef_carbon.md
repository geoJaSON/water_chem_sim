# Reef carbon budgets and shell cycling: source extraction (key: `reef_carbon`)

Documents covered:

- **A.** Fodrie et al. 2017, *Proc. R. Soc. B*: oyster-reef organic and inorganic carbon burial, with the net "CO2-related flux".
- **B.** Waldbusser, Powell & Mann 2013, *Ecology*: shell cycling and a Chesapeake Bay shell–alkalinity budget.
- **C.** Peterson & Lipcius 2003, *Mar. Ecol. Prog. Ser.*: a conceptual paper on scaling restoration benefits.

Written for the water-chemistry simulator (modules 1–4). Extraction date: 2026-12-02.

## Conventions used in this file

- **Page citations.**
  - Fodrie: article pages 1–9, which are the same as the PDF pages.
  - Waldbusser: journal pages 895–903, which are PDF pages 2–10. PDF page 1 is a W&M ScholarWorks cover sheet. Cited as `p. 899 [PDF 6]`.
  - Peterson & Lipcius: journal pages 297–307, which are PDF pages 1–11. Cited as `p. 299 [PDF 3]`.
- **Checked against page images.** Every value in a "printed" table was checked against a rendered image of the PDF page. This matters because the text extraction drops minus signs, × signs, "≥", "≪/≫" and superscripts: for example, "21.0" in the text file is really "−1.0".
- **Three classes of number, kept apart.**
  - **Printed:** the value exactly as given in the paper.
  - **Read from figure:** digitized from a rendered figure image. These are approximate, with a typical reading error of about ±0.1–0.3 axis units.
  - **Derived:** computed here from printed numbers, with the formula shown. Some derived values use standard atomic weights (C 12.011; CaCO3 100.087; CO2 44.0095 g mol⁻¹). These weights are general chemistry, not numbers from the papers.
- **Sign convention (Fodrie).** F > 0 means a CO2 source to the atmosphere; F < 0 means a sink. Fodrie's "CO2-related flux" is written **F**. Net inorganic-C and organic-C accumulation rates are written **B_inorg** and **B_org** (Mg C ha⁻¹ yr⁻¹).
- **Quoting.** For copyright reasons, the "Anchor" columns give a locator (section, paragraph or figure) plus the number **as printed**, not a sentence quote. The whole file contains only one short verbatim phrase, the contested claim in C2.
- **Missing supplementary data.** These are not in the project folder: Fodrie's ESM (table S1, figs S1–S6) and raw data (Dryad doi:10.5061/dryad.7nd95), and Waldbusser's Appendix (Ecological Archives E094-076-A1: TA–salinity polynomial, Table A1). Values that live only there could not be extracted.

---

# A. Fodrie et al. 2017: Oyster reefs as carbon sources and sinks

## A1. Citation and design summary

Fodrie FJ, Rodriguez AB, Gittman RK, Grabowski JH, Lindquist NL, Peterson CH, Piehler MF, Ridge JT (2017). Oyster reefs as carbon sources and sinks. *Proceedings of the Royal Society B* 284: 20170891. doi:10.1098/rspb.2017.0891. Received 27 Apr 2017; accepted 22 Jun 2017. Raw data: Dryad doi:10.5061/dryad.7nd95 (p. 8). ESM: doi:10.6084/m9.figshare.c.3825517.v4 (p. 1).

**Study setting.** Eastern oyster (*Crassostrea virginica*) reefs in or near the Rachel Carson National Estuarine Research Reserve, North Carolina (p. 2).

**Experimental reefs.** Nineteen reefs were built in 1997 or 2000 as 5 × 3 × 0.15 m mounds of oyster-shell "cultch". They then developed through natural recruitment, growth and mortality. There were three settings: intertidal sandflat (n = 7), shallow subtidal sandflat (n = 3) and saltmarsh-fringing at the seaward marsh edge (n = 9) (p. 2).

**Natural reefs.** Three natural reefs were also cored: one intertidal sandflat reef, one saltmarsh-fringing reef, and one 2.5-m-thick relic subtidal reef. The relic reef's top lies 1 m below the sediment surface in the upper North River Estuary, about 8 km north (p. 2).

**Coring and carbon analysis (2011).**
- One 10-cm-diameter aluminium core was driven by jack hammer through the X–Y centre of each reef. Cores spanned the whole reef (10–55 cm) plus a few decimetres of the underlying substrate, and were cut into 5-cm sections (p. 2).
- Shell larger than 2 mm was washed, dried, photographed and weighed.
- Finer sediment and shell hash were dried and weighed. %CaCO3 was measured by HCl digestion. Organic C was measured by acid fuming (1 N HCl) and a Perkin Elmer 2400 CHN analyser (pp. 2–3).
- Shell weights were converted to C using factors from Galtsoff (1967) (p. 3).
- The initial cultch shell was subtracted to obtain net change since construction (p. 3).
- Sediment beneath each reef served as the "no-reef" control (a before–after design, p. 2).

**Other measurements.**
- Live-oyster density: random 0.25 m² quadrats on the 10 reefs built in 1997 (pp. 2–3).
- Vertical accretion: terrestrial laser scanning (Riegl LMS-Z210ii, resolution better than 1.5 cm; endpoint method against NAVD88) (p. 3).
- Natural-reef ages: radiocarbon dating of articulated oysters at each reef base (WHOI; CALIB 7.1; 95% calibrated ranges; BP relative to AD 1950) (p. 2).
- Statistics: regressions with model order chosen by AIC, then ANOVA across the three settings with Fisher's post hoc test (pp. 3–4).
- Global scale-up: a first-order global estimate of carbon mobilised by historical shellfish-reef loss (p. 4).

**What was not measured.** The paper reports no water-column carbonate chemistry (TA, DIC, pH, pCO2, Ω), no temperature or salinity, no oyster or community metabolism, and no air–sea CO2 flux. "CO2-related flux" is an accounting quantity built from burial: F = 0.6·B_inorg − B_org.

## A2. Key claims and the evidence for each

1. **Intertidal sandflat reefs were net CO2 sources.** F = +7.1 ± 1.2 Mg C ha⁻¹ yr⁻¹ (mean ± s.e., n = 7), driven by carbonate accumulation (abstract p. 1; Results p. 6; Fig. 3c p. 5). The evidence is core inorganic-C accumulation × 0.6, which exceeded organic-C accumulation.
2. **Subtidal and saltmarsh-fringing reefs were net sinks.** Subtidal sandflat: −1.0 ± 0.4 (n = 3). Saltmarsh-fringing: −1.3 ± 0.4 (n = 9) (p. 1, p. 6).
   - The intervals printed in the Fig. 3 caption ("95% CI") include zero for both: −2.4 to 0.3 and −4.1 to 1.4 Mg C ha⁻¹ yr⁻¹ (p. 5).
   - The only significance tests are between groups: ANOVA p < 0.001; Fisher post hoc intertidal vs saltmarsh-fringing p < 0.001; intertidal vs subtidal p < 0.001 (p. 6).
   - **No test of either sink mean against zero is reported.**
3. **Organic-C accumulation in decade-old reefs was 0.3–2.7 Mg org-C ha⁻¹ yr⁻¹.** The paper calls this equivalent to recognised blue-carbon sinks (global mean 1.23 Mg org-C ha⁻¹ yr⁻¹, refs 4 and 28) (pp. 4–5).
4. **Organic C was nearly absent in sediment beneath reefs** (the pre-reef control). The paper concludes that reef presence was essential for long-term organic burial in these sandy settings (p. 5, Fig. 1).
5. **Both carbon pools rose with oyster density, along a curve** (Fig. 3a; R² = 0.59–0.61; density data for 10 of 19 reefs). Reefs that were net sinks typically had fewer than 200 live oysters per 0.25 m² (Fig. 3 caption, p. 5).
6. **Organic and inorganic burial moved together on sandflats but not on marsh edges.**
   - Sandflat reefs: among reefs R² = 0.81, p = 0.004; within reefs R² = 0.35, p < 0.001. The intertidal reefs drove this.
   - Saltmarsh-fringing reefs: no relationship. Fig. 3b gives R² = 0.02, p = 0.722; the text gives R² ≤ 0.08, p ≫ 0.05 (pp. 5–6).
7. **Carbon composition by weight differed by setting.** Intertidal sandflat: 86% inorganic, 14% organic. Fringing and subtidal: 68% organic, 32% inorganic (p. 6).
8. **Most subtidal and fringing reefs lost inorganic C.** Net inorganic C fell in 3 of 3 subtidal and 8 of 9 fringing reefs, because cultch dissolution slightly outpaced new shell production and burial. Initial cultch was 102.8 Mg inorg-C ha⁻¹ (p. 6).
   - **Text and figure disagree (checked 2026-12).** The Fig. 3b readings in A3b give a loss on 2 of 3 subtidal reefs (S-3 +0.4, consistent with its plotted F ≈ −0.3) and 6 of 9 fringing reefs (gains +0.2, +0.2, +4.1). The Dryad values (doi:10.5061/dryad.7nd95) would settle which is right.
9. **The authors' explanation is oyster growth form.**
   - Sink reefs carried thin veneers of live oysters (111 ± 19 per 0.25 m²). These deposited organic matter without long-term shell accumulation.
   - Intertidal sandflat reefs carried tightly cemented clusters (874 ± 159 per 0.25 m²) under lower predation and bioerosion (ref 27), so their shell was preserved (p. 6).
10. **The fastest-accreting reefs were the largest sources.** Maximum accretion was 3.85 cm yr⁻¹ (p. 6). For sandflat reefs, F vs accretion gave R² = 0.89, p < 0.001.
    - The figure shows apparent thresholds at a substrate elevation of −70 cm NAVD88 and an accretion rate of about 1.0 cm yr⁻¹ (p. 5).
    - All source reefs out-accreted sea-level rise (0.25–0.30 cm yr⁻¹). Only 8 of 11 (73%) sink reefs appear able to keep pace (p. 6).
11. **Natural reefs (about 250 to about 4000 years old) hold C throughout their cores** (p. 6, Fig. 2).
    - Inorganic C is about 25 Mg C ha⁻¹ per 5-cm section. This matches experimental intertidal reefs and is about twice the experimental fringing and subtidal reefs.
    - Organic C is 2–6 Mg C ha⁻¹ per section; experimental reefs typically reached about 4.
    - Organic C makes up 21% of the natural-reef C stock.
    - All three natural reefs were slight lifetime sources: 0.06–0.83 Mg C ha⁻¹ yr⁻¹ (abstract: 0.5 ± 0.3).
12. **The authors found it surprising that the natural fringing reef was a source.** The authors attribute it to its setting: it borders a deep channel, is 20 m × 60 m, and backs onto a marsh only 10 m wide, so it behaved like an isolated reef (p. 7).
13. **CO2 release from restored intertidal reefs should decline over time** as they reach a sea-level growth ceiling. Fringing reefs that cannot keep pace with sea level will stop accumulating C (p. 7).
14. **Global effect of reef loss.**
    - About 4 × 10⁶ ha of shellfish habitat has been lost (cover fell from 5.1% to 1.9% of 125 × 10⁶ ha of estuaries).
    - Removing the top 1 m of these reefs (excluding the taphonomically active zone, TAZ) mobilised 3.71×10⁸ Mg org-C and 1.39×10⁹ Mg inorg-C (p. 6).
    - If all excavated shell dissolved, the net result is −4.61×10⁸ Mg C (−16.88×10⁸ Mg CO2), i.e. drawdown.
    - If all shell is preserved, emissions are "upwards of" 16.88×10⁸ Mg CO2 (4.51×10⁸ Mg C respired).
    - Disturbance becomes net drawdown if more than 50% of excavated shell dissolves (Fig. 3f; pp. 5–6).
    - About 400 million Mg C has been released since about 1700 (p. 7).
15. **Building and destroying a reef are not reciprocal.** Excavated organic C may be remineralised while shell is reburied and preserved. Disturbing *any* reef therefore probably raises atmospheric CO2 (p. 1; pp. 7–8).
16. **Fringing reefs helped marshes spread.** Nearly half of the fringing reefs led to seaward saltmarsh expansion, which was not seen at control marsh edges. This benefit is not included in the budgets, so fringing-reef benefits may be understated (p. 7, Fig. 4). No statistics are given.
17. **Management conclusions.**
    - CO2 mitigation should not be expected or promoted from intertidal reefs built on unstructured sandflats.
    - Restoration siting should consider landscape context.
    - Protecting existing reefs could be one part of climate mitigation (p. 1, p. 7).

## A3. Quantitative parameters

### A3a. Printed values (verified on page images)

| # | Parameter | Value | Units | Range / uncertainty (n) | Conditions | Page | Anchor (locator; number as printed) |
|---|---|---|---|---|---|---|---|
| F1 | ψ: CO2 released per CaCO3 formed | 0.6 | mol CO2 (mol CaCO3)⁻¹, also per mol C in shell | none; a constant | Literature value, ref 16 = Ware et al. 1992 (coral reefs). Not computed for site conditions. Applied to all reefs and to the global estimate | 3, 5, 6 | Methods 2a ¶3–4; Fig. 3 caption (a); Results ¶3: "0.6 mol" |
| F2 | Inorganic (mineral) fraction of shell | 0.95 | g g⁻¹ | — | Galtsoff 1967 (ref 25) | 3 | Methods 2a ¶4: "0.95" |
| F3 | C mass fraction of CaCO3 (as labelled by the paper) | 0.111 | g C g⁻¹ | — | Ref 25. **See A4: the stoichiometric value is 0.120** | 3 | Methods 2a ¶4: "0.111" |
| F4 | Inorganic C content of shell | ≈11.1 | % of shell weight | — | Ref 25 | 3 | Methods 2a, first ¶ of p. 3: "≈11.1%" |
| F5 | Organic C content of shell | <0.5 | % of shell weight | — | Ref 25 | 3 | same ¶: "<0.5%" |
| F6 | Organic-material fraction of shell | 0.0136 | g g⁻¹ | — | Ref 25 | 3 | ¶4: "0.0136" |
| F7 | C fraction of organic material | 0.36 | g C g⁻¹ | — | Ref 25 | 3 | ¶4: "0.36" |
| F8 | Sediment organic-C fraction | ≈0.0134 | g C g⁻¹ dry sediment | Evaluated section by section, so it varies | Reef cores | 3 | ¶4: "≈0.0134" |
| F9 | Number of experimental reefs | 19 | reefs | Intertidal sandflat 7; subtidal sandflat 3; saltmarsh-fringing 9 | Built 1997 or 2000; sampled 2011 | 2 | Methods 2a ¶1 |
| F10 | Number of natural reefs | 3 | reefs | Intertidal sandflat, fringing, relic subtidal (1 each) | | 2 | Methods 2a ¶1 |
| F11 | Constructed reef size | 5 × 3 × 0.15 | m | — | Cultch mounds, representative of natural reef sizes in the region (ref 22) | 2 | Methods 2a ¶1 |
| F12 | Initial cultch inorganic C | 102.8 | Mg inorg-C ha⁻¹ | Single value printed | In the lowest 15 cm of each reef (Fig. 1 caption) | 6 (Fig. 1 on p. 3) | Results 3a ¶2: "102.8 Mg inorg-C ha−1" |
| F13 | Core diameter | 10 | cm | — | Aluminium pipe at reef X–Y centre | 2 | Methods 2a ¶3 |
| F14 | Reef thickness cored | 10–55 | cm | — | Plus a few dm of substrate | 2 | Methods 2a ¶3 |
| F15 | Core section length | 5 | cm | — | Continuous | 2 | Methods 2a ¶3 |
| F16 | Large-shell size cut-off | >2 | mm | — | Separated, washed, weighed | 2 | Methods 2a ¶3 |
| F17 | Density quadrat size | 0.25 | m² | Multiple random quadrats per reef | 1997 reefs | 3 | Methods 2a ¶5 |
| F18 | Reefs with density data | 10 | reefs | — | The 1997 reefs | 2, 5 | Methods 2a ¶3; Fig. 3 caption (a) |
| F19 | Live-oyster density on sink reefs | 111 ± 19 | oysters per 0.25 m² | ± undefined (s.e. likely); n not stated | Subtidal sandflat and fringing reefs pooled | 6 | Results ¶3: "111 ± 19" |
| F20 | Live-oyster density, intertidal sandflat | 874 ± 159 | individuals per 0.25 m² | as F19 | Tightly cemented clusters | 6 | Results ¶3: "874 ± 159" |
| F21 | Density below which reefs were typically sinks | <200 | live oysters per 0.25 m² | typical, not a strict cut-off | With ψ = 0.6 | 5 | Fig. 3 caption (a): "200" |
| F22 | F, intertidal sandflat | +7.1 ± 1.2 | Mg C ha⁻¹ yr⁻¹ | Mean ± s.e.; n = 7; printed "95% CI" 1.0 to 13.1 | Experimental reefs, 11–14 yr old | 1, 5, 6 | Abstract; Fig. 3 caption (c); Results ¶3: "7.1 ± 1.2" |
| F23 | F, subtidal sandflat | −1.0 ± 0.4 | Mg C ha⁻¹ yr⁻¹ | Mean ± s.e.; n = 3; "95% CI" −2.4 to 0.3 (**includes 0**) | Same | 1, 5, 6 | same: "−1.0 ± 0.4"; "−2.4–0.3" |
| F24 | F, saltmarsh-fringing | −1.3 ± 0.4 | Mg C ha⁻¹ yr⁻¹ | Mean ± s.e.; n = 9; "95% CI" −4.1 to 1.4 (**includes 0**) | Same | 1, 5, 6 | same: "−1.3 ± 0.4"; "−4.1–1.4" |
| F25 | F, natural reefs over their lifetime | 0.06 to 0.83 | Mg C ha⁻¹ yr⁻¹ | Range of 3 reefs | About 250 to about 4000 yr old | 6 | Results ¶6: "0.06–0.83" |
| F26 | F, natural reefs (abstract) | 0.5 ± 0.3 | Mg C ha⁻¹ yr⁻¹ | Mean ± s.e. (n = 3 implied) | | 1 | Abstract: "0.5 ± 0.3" |
| F27 | Organic-C accumulation, experimental reefs | 0.3 to 2.7 | Mg org-C ha⁻¹ yr⁻¹ | Range across reefs | Decade-old reefs | 4–5 | Results 3a ¶1: "0.3–2.7" |
| F28 | Blue-carbon global mean burial | 1.23 | Mg org-C ha⁻¹ yr⁻¹ | — | Refs 4, 28 | 5 | Results 3a ¶1: "1.23" |
| F29 | C composition, intertidal sandflat | 86 / 14 | % inorganic / % organic, by weight | — | | 6 | Results ¶1 |
| F30 | C composition, fringing + subtidal | 32 / 68 | % inorganic / % organic | — | | 6 | Results ¶1 |
| F31 | B_org vs B_inorg, sandflat, among reefs | R² = 0.81 | — | p = 0.004 | Intertidal + subtidal | 5 | Fig. 3b; Results |
| F32 | B_org vs B_inorg, sandflat, within reefs | R² = 0.35 | — | p < 0.001 | Core sections | 5 | Results 3a ¶1 |
| F33 | B_org vs B_inorg, fringing | R² = 0.02 (figure); ≤0.08 (text) | — | p = 0.722; p ≫ 0.05 | | 5–6 | Fig. 3b; Results ¶1 |
| F34 | Burial and F vs density (curved fits) | R² = 0.59; 0.61; 0.61 | — | n = 10 reefs | The 0.59 label sits by the inorganic-C curve; the 0.61 labels sit by the organic-C and F curves (read from figure) | 5 | Fig. 3a |
| F35 | F vs substrate elevation | R² = 0.48 (sandflat); 0.44 (fringing) | — | p = 0.025; p = 0.051 | | 5 | Fig. 3d |
| F36 | F vs accretion rate | R² = 0.89 (sandflat); 0.10 (fringing) | — | p < 0.001; p = 0.418 | | 5 | Fig. 3e |
| F37 | Elevation threshold | −70 | cm NAVD88 | "apparent" | Sandflat reefs | 5 | Fig. 3 caption (d,e): "−70 cm NAVD88" |
| F38 | Accretion threshold | ≈1.0 | cm yr⁻¹ | "approximately" | Sandflat reefs | 5 | Fig. 3 caption: "approximately 1.0 cm yr−1" |
| F39 | Maximum vertical accretion | 3.85 | cm yr⁻¹ | — | Laser scans | 6 | Results ¶4: "3.85" |
| F40 | Current sea-level rise | 0.25 to 0.30 | cm yr⁻¹ | — | Projections for the coming century | 6 | Results ¶4 |
| F41 | Accretion in vegetated habitats | ≤1 (typical) | mm yr⁻¹ | — | Ref 29 | 6 | Results ¶4 |
| F42 | Sink reefs keeping pace with SLR | 8 of 11 (73%) | — | — | | 6 | Results ¶4 |
| F43 | Laser-scanner resolution | <1.5 | cm (3-D) | — | Riegl LMS-Z210ii | 3 | Methods ¶6 |
| F44 | Age, natural intertidal sandflat reef | 45 to 263 | cal yr BP | 95% calibrated range | Articulated oyster at reef base | 2, Fig. 2 p. 4 | Methods 2a ¶1 |
| F45 | Age, natural fringing reef | 0 to 245 | cal yr BP | 95% | Same | 2, Fig. 2 | same |
| F46 | Age, relic subtidal reef | 4147 to 4436 | cal yr BP | 95% | Same | 2, Fig. 2 | same |
| F47 | Extra date shown in Fig. 2 | 1558 to 1812 | cal yr BP | — | Articulated oyster labelled near the **top** of the natural sandflat core. **Not mentioned in the text** | 4 | Fig. 2 label |
| F48 | Relic reef geometry | 2.5 m thick; top 1 m below sediment surface | m | Fig. 2 core shows reef from about −80 to about −290 cm (read from figure) | Upper North River Estuary, about 8 km N | 2 | Methods 2a ¶1 |
| F49 | Natural-reef inorganic C per 5-cm section | ≈25 | Mg C ha⁻¹ | "approx." | | 6 | Results ¶5 |
| F50 | Natural-reef organic C per section | 2 to 6 | Mg C ha⁻¹ | Across depths | | 6 | Results ¶6 |
| F51 | Experimental-reef organic C per section | ≈4 (typical) | Mg C ha⁻¹ | — | | 6 | Results ¶6 |
| F52 | Organic share of natural-reef C stock | 21 | % | — | | 6 | Results ¶6 |
| F53 | Natural fringing reef size | 20 × 60 | m (seaward–landward × alongshore) | — | Next to a 10-m-wide marsh and a deep channel | 7 | Discussion ¶3 |
| F54 | Fringing reefs that spread the marsh | nearly half | fraction of reefs | — | Control edges did not expand | 7 | Discussion ¶2 |
| F55 | Global estuarine area | 125,000,000 | ha | — | Ref 26 | 4, 6 | Methods 2b; Results 3b |
| F56 | Shellfish habitat loss | 65 to 85 | % | Over the last 100 yr | Refs 8, 9 | 2, 4 | Introduction |
| F57 | Shellfish cover of estuarine bottom | 5.1 → 1.9 | % | — | Assumes oyster loss rates match other shellfish | 4, 6 | Methods 2b; Results 3b |
| F58 | Habitat area lost | 3,989,000 (≈4,000,000) | ha | — | | 4, 6 | Results 3b: "3 989 000 ha" |
| F59 | Extant shellfish habitat | ≈2,375,000 | ha | — | | 4 | Methods 2b |
| F60 | Organic C mobilised (top 1 m, TAZ excluded) | 3.71×10⁸ | Mg C | 95% CI 2.91×10⁸ to 4.51×10⁸ | Mean concentration of the 3 natural reefs | 6 | Results 3b |
| F61 | Inorganic C mobilised | 1.39×10⁹ | Mg C | 95% CI 1.22×10⁹ to 1.55×10⁹ | Same | 6 | Results 3b |
| F62 | Net effect if 100% of shell dissolves | −4.61×10⁸ Mg C (= −16.88×10⁸ Mg CO2) | Mg | — | Org-C assumed fully remineralised | 6 | Results 3b |
| F63 | Net effect if 100% of shell is preserved | "upwards of" 16.88×10⁸ Mg CO2; 4.51×10⁸ Mg C respired | Mg | Upper CI | **CO2 conversion inconsistent; see A7** | 6 | Results 3b |
| F64 | Break-even shell dissolution | >50 | % of excavated shell | — | Fig. 3f | 5 | Fig. 3 caption (f): "50%" |
| F65 | C remaining in extant reefs (top 1 m) | 2.2×10⁸ Mg org-C; 8.25×10⁸ Mg inorg-C | Mg | 95% CI 1.72–2.68×10⁸; 7.27–9.23×10⁸ | | 6 | Results 3b |
| F66 | Historical release from reef loss | ≈400 million Mg C (abstract: >400,000,000 Mg org-C) | Mg | — | About 1700 to present; top 1 m only | 1, 7 | Abstract; Discussion ¶4 |
| F67 | Global C emissions (context) | 7.2 to 10 billion | Mg C yr⁻¹ | — | Ref 4 | 7 | Discussion ¶4 |
| F68 | Share of emissions from habitat change (context) | ≈20 | % | — | Ref 28 | 7 | Discussion ¶4 |
| F69 | Ocean C burial (context) | ≈250 Tg C yr⁻¹, about 50% in vegetated habitats on <0.5% of seafloor | — | — | Ref 1 | 1 | Introduction |
| F70 | Warming over the last century (context) | ≈0.7 | °C | — | | 8 | Discussion ¶6 |
| F71 | Statistical α levels | 0.01 (homoscedasticity F-tests); 0.05 (ANOVA) | — | — | | 4 | Methods 2a, last ¶ |

### A3b. Per-reef values read from Fig. 3 (p. 5). Approximate; get exact values from Dryad.

Sandflat reefs are matched across panels using F, since each F value is distinct. The fringing reefs cannot be matched reliably, so each panel is listed separately. Here F_calc = 0.6·B_inorg − B_org, computed from the Fig. 3b readings. It agrees with the F plotted in Figs 3d and 3e to within 0.1, which confirms that the plotted quantity is exactly 0.6·B_inorg − B_org.

| Setting / reef | B_inorg (Fig. 3b) | B_org (Fig. 3b) | F_calc | F plotted (3d/3e) | Substrate elevation, cm NAVD88 (3d) | Accretion, cm yr⁻¹ (3e) |
|---|---|---|---|---|---|---|
| Intertidal I-1 | 21.8 | 2.6 | 10.5 | 10.4 | −66 | 3.85 |
| Intertidal I-2 | 21.0 | 2.65 | 9.95 | 9.85 | −55.5 | 3.85 |
| Intertidal I-3 | 18.1 | 1.78 | 9.1 | 9.05 | −50 | 2.7 |
| Intertidal I-4 | 17.2 | 2.45 | 7.9 | 7.85 | −50 | 3.35 |
| Intertidal I-5 | 13.8 | 2.43 | 5.85 | 5.8 | −52 | 3.3 |
| Intertidal I-6 | 8.1 | 1.39 | 3.5 | 3.45 | −67.5 | 2.5 |
| Intertidal I-7 | 6.5 | 0.86 | 3.0 | 3.0 | −51.5 | 1.12 |
| Subtidal S-1 | −0.8 | 1.21 | −1.7 | −1.7 | −73 | −0.5 |
| Subtidal S-2 | −0.3 | 0.92 | −1.1 | −1.1 | −76 | 0.38 |
| Subtidal S-3 | 0.4 | 0.57 | −0.3 | −0.3 | −73 | 0.5 |

Units: B and F in Mg C ha⁻¹ yr⁻¹.

**Saltmarsh-fringing reefs (n = 9), each panel separately:**
- Fig. 3b (B_inorg, B_org): (−4.0, 0.25), (−3.0, 0.65), (−1.8, 0.54), (−1.6, 1.44), (−1.6, 0.99), (−0.6, 0.82), (0.2, 0.82), (0.2, 0.48), (4.1, 0.70).
- Fig. 3d (elevation, F): (−69, −2.7), (−68, −1.65), (−67.5, −0.8), (−67, −2.45), (−62, −2.0), (−58, −1.25), (−58, −2.5), (−47, +1.7), (−38, −0.35).
- Fig. 3e (accretion, F): (−0.72, −0.35), (−0.05, −2.0), (0.25, −2.45), (0.27, −1.3), (0.28, −1.65), (0.3, −0.8), (0.38, +1.7), (0.78, −2.3), (0.78, −2.6).
- One fringing reef is a net source, at about +1.7.

**Natural reefs (Fig. 3b), read from figure:**
- Natural sandflat ≈ (2.2, 0.43).
- Natural saltmarsh ≈ (2.2, 0.52).
- Relic subtidal ≈ (0.3, 0.08).
- These give F_calc of about 0.8–0.9, 0.8 and 0.1, consistent with the printed range 0.06–0.83.

**Fig. 3f, read from figure.** The "upper estimate" line runs from about −4.8×10⁸ Mg C at 100% dissolution to about +4.5×10⁸ at 0%, crossing zero near 48–50%. The "lower estimate" line runs from about −4.4×10⁸ to about +2.9×10⁸, crossing zero near 40%.

**Fig. 2 core profiles, read from figure** (values per 5-cm section, Mg C ha⁻¹).
- Reef bases (white dashed lines): natural fringing about −70 cm; natural sandflat about −65 cm; relic reef between about −80 and about −291 cm.
- Organic C (top axis):
  - Natural fringing: about 0.2–5.7.
  - Natural sandflat: about 1.7–7.1. Organic-C points are **missing** for the top two sections and for about −32 to −47 cm. How these gaps were handled is not stated.
  - Relic reef: about 2–12, mostly 4–7, with a maximum of about 12 near the reef base.
- Inorganic C (bottom axis):
  - Natural fringing: about 9–49.
  - Natural sandflat: about 4–31.
  - Relic reef: about 2–38, mostly 5–25.
- The printed text summary ("2 to 6" org-C; "approx. 25" inorg-C) is a generalisation of these profiles.

### A3c. Derived values (computed here from printed numbers)

| Quantity | Value | How it was derived |
|---|---|---|
| Densities per m² | 3496 ± 636 m⁻² (intertidal); 444 ± 76 m⁻² (sink reefs); sink threshold <800 m⁻² | Printed values per 0.25 m² × 4 |
| Experimental reef ages at sampling | 14 yr (1997 reefs); 11 yr (2000 reefs) | 2011 − construction year |
| Effective shell-to-C factor used | 0.95 × 0.111 = 0.1055 g C g⁻¹ shell | E4 |
| Stoichiometric alternative | 0.95 × 0.1200 = 0.114 (if shell is 95% CaCO3), or 0.111 if 11.1% is already per whole shell | 12.011 / 100.087 = 0.1200 |
| Bias in inorganic C (and the source term) | 5–8% low | 0.111/0.1055 = 1.053; 0.114/0.1055 = 1.081 |
| Group means reproduced | Intertidal 7.11; subtidal −1.04; fringing −1.28 Mg C ha⁻¹ yr⁻¹ | From A3b readings, F_calc averaged (printed 7.1, −1.0, −1.3) |
| What the printed "95% CI" means | Mean ± about 2 SD of individual reefs, **not** a CI of the mean | From A3b readings (Fig. 3d): intertidal 7.06 ± 2(3.02) = 1.0 to 13.1; subtidal −1.03 ± 2(0.70) = −2.4 to 0.4; fringing −1.33 ± 2(1.39) = −4.1 to 1.4. All match the printed intervals |
| t-based 95% CI of the group **mean** | Intertidal 4.3 to 9.9; subtidal **−2.8 to 0.7 (includes 0)**; fringing −2.4 to −0.3 | From A3b readings, t(6) = 2.447, t(2) = 4.303, t(8) = 2.306. Approximate; recompute from Dryad |
| Share of the sink that comes from net inorganic loss | Fringing: 0.6 × (−0.90) = −0.54 of −1.28 (**≈42%**). Subtidal: −0.14 of −1.04 (≈13%) | Mean B_inorg from A3b readings |
| Mean accumulation inputs from A3b | Intertidal B_inorg 15.2, B_org 2.02; subtidal −0.23, 0.90; fringing −0.90, 0.74 | Mg C ha⁻¹ yr⁻¹ |
| Intertidal net carbonate accumulation | ≈127 mol CaCO3 m⁻² yr⁻¹ ≈ 12.7 kg CaCO3 m⁻² yr⁻¹ of reef footprint | 15.2 Mg C ha⁻¹ yr⁻¹ ÷ 12.011, × 100.087. **Net of dissolution, not gross calcification** |
| The same per live oyster | ≈3.6 g CaCO3 per oyster per yr | 12.7 kg ÷ 3496 m⁻². Very rough |
| Cultch bulk density | 102.8 Mg C ha⁻¹ ÷ 0.15 m = 68.5 kg C m⁻³ ≈ 650 kg shell m⁻³ | Using Fodrie's 0.1055 factor |
| Natural-reef stocks in the top 1 m (TAZ excluded) | ≈93 Mg org-C ha⁻¹ and ≈348 Mg inorg-C ha⁻¹; organic share 21% (matches F52). Extant-reef figures give 93 and 347 | F60 ÷ 3.989×10⁶ ha; F61 ÷ 3.989×10⁶ ha; F65 ÷ 2.375×10⁶ ha |
| Global disturbance reproduced | Mean: 3.71 − 0.6 × 13.9 = −4.63×10⁸ Mg C (printed −4.61). Upper: 4.51 − 0.6 × 15.5 = −4.79×10⁸. Lower: 2.91 − 0.6 × 12.2 = −4.41×10⁸ | These match the Fig. 3f end points |
| Break-even dissolution fraction | f* = C_org/(0.6·C_inorg) = 0.445 (mean), 0.485 (upper), 0.398 (lower) | Text says ">50%". Exact: 3.71/(0.6 × 13.9) = 0.4448; 4.51/(0.6 × 15.5) = 0.4849; 2.91/(0.6 × 12.2) = 0.3975 |
| CO2 conversion check | 4.61×10⁸ Mg C × 44.01/12.011 = 16.89×10⁸ Mg CO2 (matches). But 4.51×10⁸ Mg C → **16.53×10⁸ Mg CO2, not the printed 16.88×10⁸** | See A7 |
| Cover check | 125×10⁶ ha × 5.1% = 6.375×10⁶; × 1.9% = 2.375×10⁶; difference 4.0×10⁶ ha | Matches F58/F59 |

## A4. Equations and stoichiometries as written, with corrections

- **E1 (p. 2):** Ca²⁺ + HCO3⁻ = CaCO3 + H⁺
- **E2 (p. 2):** H⁺ + HCO3⁻ ⇌ H2CO3
- **E3 (p. 2):** H2CO3(aq) ⇌ H2O + CO2
- **E4 (p. 3): inorganic C that vents CO2.**
  C_inorg,vent = W_shell(final − cultch) × 0.95 × 0.111 × 0.6
  - W_shell is shell weight per core section.
  - 0.95 is the inorganic (mineral) fraction of shell (ref 25).
  - 0.111 is labelled in the paper as the carbon weight fraction of CaCO3 (ref 25).
  - 0.6 is described as accounting for alkalinity of DIC in the ocean; this is ψ from ref 16.
- **E5 (p. 3): organic C that removes CO2.**
  C_org,removal = W_shell(final − cultch) × 0.0136 × 0.36 + Σ_sections (W_sed,i × f_OC,i), with f_OC ≈ 0.0134 evaluated section by section.
- **E6 (p. 3): net flux.** F = C_inorg,vent − C_org,removal. Positive means a source. Scaled per hectare and divided by reef age.
- **E7 (p. 3): accretion.** Accretion = (height₂₀₁₁ − height_initial) / time (endpoint method).
- **E8 (p. 3): model selection.** AIC = 2k + n·ln(RSS/n), where k is model order, n the number of observations and RSS the residual sum of squares.
- **E9 (Fig. 3b shading; read from figure).** The sink region is B_org > 0.6·B_inorg; its boundary passes through (0, 0) and (5, 3).

**Assessment, with corrections where needed:**

- **E1–E3 are correct as qualitative steps.**
  - The net reaction, which the paper does not write, is Ca²⁺ + 2HCO3⁻ → CaCO3 + CO2 + H2O. That is ΔTA = −2 and ΔDIC = −1 per mol CaCO3, which agrees with Waldbusser p. 896.
  - In seawater, much of the released H⁺ is buffered by carbonate and borate. So when the water re-equilibrates at a fixed atmospheric pCO2, only ψ < 1 mol CO2 leaves per mol CaCO3. This ψ is the quantity defined by Frankignoulle et al. 1994.
  - ψ depends on the buffer state: T, S, TA, DIC (or pCO2), plus minor acid–base systems. **Fodrie's 0.6 is a fixed literature value from a coral-reef paper (ref 16).** It is not computed for a temperate North Carolina estuary, and the paper reports no chemistry from which it could be.
- **E4, the 0.111 factor, is mislabelled or double-discounted.**
  - The stoichiometric C mass fraction of CaCO3 is 12.011/100.087 = **0.1200**.
  - On p. 3 the paper also says shell is about 11.1% inorganic C, meaning per gram of whole shell.
  - If 0.111 is per gram of whole shell, multiplying by 0.95 counts the non-carbonate fraction twice; the factor should be 0.111.
  - If 0.111 is per gram of CaCO3, the value should be 0.120, giving 0.95 × 0.120 = 0.114.
  - Either way, the factor used (0.1055) is **5–8% low**, so inorganic C and the source term are understated by that proportion. This is a systematic error but small next to the between-reef spread.
- **E4 with a negative (final − cultch).** When a reef lost inorganic C, E4 gives negative venting, i.e. a ψ-credited CO2 drawdown.
  - This is chemically valid only if the missing CaCO3 **dissolved** in water that then equilibrated with the atmosphere.
  - A core cannot tell dissolution apart from physical loss (fragments carried off the reef or out of the core footprint). Physical loss creates no local TA and no CO2 uptake.
  - Cultch is also a finite, one-off stock.
- **E5 counts each mole of accumulated organic C as one mole of atmospheric CO2 removed.** This is the TA-neutral limit, and holds only if:
  1. without the reef, the same seston (phytoplankton, benthic microalgae, marsh detritus) would have been remineralised and vented rather than buried elsewhere. The paper asserts this on p. 2 but does not measure it; and
  2. TA side-effects are ignored. Two of these are omitted:
     - TA produced by anaerobic remineralisation of biodeposits that did **not** remain (denitrification; sulfate reduction with sulfide buried as pyrite or FeS) would **increase** the sink.
     - Re-oxidation of reduced species would decrease it.
  - The organic C in shell, 0.0136 × 0.36 = 0.49% of shell mass, is consistent with the "<0.5%" stated on p. 3.
- **E6 for experimental reefs measures accumulation, not burial.** The cores integrate the **whole** reef, including the TAZ: the Fig. 1 caption describes mid-reef maxima within the TAZ. Yet the paper defines burial as material below the TAZ (p. 2). By the paper's own definition, the 11–14-year rates are accumulation rates, not long-term burial rates.

**Derived identity for the simulator (not in the paper).** Let r ≡ (∂DIC/∂TA) at constant pCO2, T and S.
- A small CaCO3 precipitation δ moves the water to (TA − 2δ, DIC − δ).
- Re-equilibration lowers DIC to DIC₀ − 2rδ.
- The CO2 vented is (DIC₀ − δ) − (DIC₀ − 2rδ) = (2r − 1)δ. So **ψ = 2r − 1**, equivalently r = (1 + ψ)/2. With Fodrie's ψ = 0.6, this gives r = 0.8.
- For TA-neutral organic fixation, re-equilibration returns DIC to DIC₀, so uptake is exactly 1 mol per mol. That is the basis for Fodrie's 1:1 organic term.

## A5. Carbonate-system methods

- **Seawater chemistry:** none measured or reported (no TA, DIC, pH, pCO2, Ω, T, S). There is therefore no K1/K2 set, KSO4, KF, total boron, pH scale, or software (CO2SYS, seacarb, PyCO2SYS).
- **CO2 from calcification:** a constant ψ = 0.6 mol CO2 per mol CaCO3 (per mol C bound in shell), citing Ware, Smith & Reaka-Kudla 1992, *Coral Reefs* 11:127–130 (ref 16) (pp. 3, 5, 6).
- **Air–sea exchange:** no gas-transfer parameterisation. Equilibration with the atmosphere is implicitly assumed to be complete, local and simultaneous. Water residence time, export of water before equilibration, and seasonal timing are not considered.
- **Respiration and CO2 flux:** no metabolism, benthic-chamber, eddy-covariance or air–sea measurements. The quantity on the Fig. 3 axes, labelled a CO2-related flux due to organic and inorganic burial, is the accounting quantity E6.
- **Carbon analyses:**
  - Shell larger than 2 mm: weighed and converted with Galtsoff (1967) factors.
  - Fine fraction: %CaCO3 by HCl digestion.
  - Sediment organic C: CHN (Perkin Elmer 2400) after 1 N HCl fuming.
  - Org-C and inorg-C were integrated down-core and divided by reef age (p. 3).

## A6. Guidance for simulator modules 1–4

**Module 1 (chemistry engine)**
- Compute ψ(T, S, P, TA, DIC, nutrients) as an output. Add a "fixed ψ" override with a preset **"Fodrie 2017: ψ = 0.6 (Ware et al. 1992)"** so the paper can be reproduced. Always show computed ψ next to the fixed value.
- Self-check: ψ from a finite-difference re-equilibration must equal 2(∂DIC/∂TA)_pCO2 − 1 (A4 identity).
- This paper cannot validate module 1, because it contains no carbonate data. A site-specific ψ for the Rachel Carson Reserve needs site TA, DIC (or pH/pCO2), T and S from other sources. The UI should warn when ψ is fixed rather than computed.

**Module 2 (process lab)**
- Vectors: CaCO3 precipitation (ΔTA, ΔDIC) = (−2, −1) per mol; dissolution (+2, +1).
- Organic production: (≈0 plus a nutrient term, −1). Burial is production with no matching remineralisation.
- Add a **burial-accounting calculator ("Fodrie mode")**.
  - Inputs: B_inorg and B_org (Mg C ha⁻¹ yr⁻¹); ψ (default 0.6); shell-to-C factor (default 0.95 × 0.111, with alternatives 0.114 and 0.111).
  - Output: F = ψ·B_inorg − B_org.
  - Show next to it a **full carbonate accounting**: the same fluxes applied as TA/DIC vectors, with CO2 exchange computed by modules 1 and 3.
- Add optional pathway toggles for remineralising biodeposits: aerobic; denitrification; sulfate reduction with and without pyrite burial. This shows how the TA side-effects omitted by Fodrie can move F in either direction.
- Split the running "CO2 to/from air" total into **committed** CO2 (after full equilibration) and **realised** CO2 (exchanged within the modelled water body, from module 3).

**Module 3 (time and exchange)**
- Fodrie's F is the committed flux and assumes instantaneous, local equilibration. Module 3 should report the realised fraction given depth, residence time and wind, plus the downstream remainder (the Halloran-type MRV problem).
- Provide a switch that reproduces the "Fodrie assumption" (instant equilibration) for comparison.
- The paper gives no hydrodynamic, wind or gas-transfer data for the NC sites, so those presets must come from elsewhere.

**Module 4 (reef box model)**

Presets for North Carolina experimental reefs (11–14 yr old in 2011):

| Preset | Density | F (Mg C ha⁻¹ yr⁻¹) | B_inorg | B_org | Accretion (cm yr⁻¹) | Substrate (cm NAVD88) |
|---|---|---|---|---|---|---|
| Intertidal sandflat | 874 ± 159 per 0.25 m² | +7.1 ± 1.2 (interval 1.0 to 13.1) | ≈6.5 to 21.8 | ≈0.86 to 2.65 | ≈1.1 to 3.85 | ≈ −68 to −50 |
| Subtidal sandflat | 111 ± 19 (pooled with fringing) | −1.0 ± 0.4 (interval −2.4 to 0.3) | ≈ −0.8 to 0.4 | ≈0.57 to 1.21 | ≈ −0.5 to 0.5 | ≈ −76 to −73 |
| Saltmarsh-fringing | 111 ± 19 (pooled) | −1.3 ± 0.4 (interval −4.1 to 1.4) | ≈ −4.0 to 4.1 | ≈0.25 to 1.44 | ≈ −0.7 to 0.8 | ≈ −69 to −38 |

Ranges marked ≈ are read from the figure.

Other presets:
- **Natural NC reefs:** lifetime F 0.06 to 0.83 (0.5 ± 0.3); organic C is 21% of the stock; top-metre stocks about 93 Mg org-C ha⁻¹ and about 348 Mg inorg-C ha⁻¹ (derived).
- **Planted cultch:** 5 × 3 × 0.15 m; 102.8 Mg inorg-C ha⁻¹ in the bottom 15 cm.

Model structure:
- **Density to calcification:** use a saturating curve fitted to the Dryad per-reef data. Validation: with ψ = 0.6, F should change sign at about 200 live oysters per 0.25 m² (about 800 m⁻²).
- **Persistence:** compare accretion with SLR (0.25–0.30 cm yr⁻¹). Flag reefs below SLR (3 of the 11 sinks) as unlikely to persist.
- **Without-reef baseline:** organic C in sub-reef sediment is about 0 (Fodrie's control). Also expose:
  - a parameter **f_cf ∈ [0, 1]**, the fraction of reef-buried organic C that would have been buried elsewhere anyway. Fodrie implicitly uses 0; this is asserted, not measured;
  - a **TA-pathway** parameter for biodeposit remineralisation.
- **Monte Carlo:** sample reef-level outcomes with the between-reef spread. Report the group mean ± s.e., the reef-level interval (≈ mean ± 2 SD, as in Fodrie's caption) and **P(F < 0)**.
- **Reef disturbance scenario:** F_dist(f_diss) = C_org,mob − ψ·f_diss·C_inorg,mob (A3c).
- **Time evolution:** inorganic accumulation should slow as the reef nears its intertidal growth ceiling, and organic C below the TAZ should decay. Natural reefs show much lower lifetime rates than decade-old reefs.
- **Report per hectare of reef footprint.** Fodrie's numbers are per hectare of reef (one 10-cm core at the reef centre, scaled up), not per hectare of landscape. Keep these two areas separate in the model.

**Validation targets (exact inputs and expected outputs)**

| ID | Inputs | Expected output | Source |
|---|---|---|---|
| V-F1 | F = 0.6·B_inorg − B_org with (B_inorg, B_org) = (15.2, 2.02), (−0.23, 0.90), (−0.90, 0.74) | 7.1, −1.0, −1.3 | Fodrie p. 6; inputs read from Fig. 3b |
| V-F2 | (21.8, 2.6), (6.5, 0.86), (−4.0, 0.25) | 10.5, 3.0, −2.65 (Figs 3d/3e show ≈10.4, ≈3.0, ≈ −2.7) | Fig. 3 |
| V-F3 | C_org = 3.71×10⁸ Mg, C_inorg = 1.39×10⁹ Mg, ψ = 0.6, f_diss = 1 | −4.6×10⁸ Mg C (printed −4.61×10⁸), i.e. −16.9×10⁸ Mg CO2 | p. 6 |
| V-F4 | Same inputs, f_diss = 0 | +3.71×10⁸ Mg C (mean), +4.51×10⁸ (upper CI, printed) | p. 6 |
| V-F5 | Upper pair (4.51×10⁸, 1.55×10⁹) and lower pair (2.91×10⁸, 1.22×10⁹) | f_diss = 1: −4.79 and −4.41 (×10⁸). Zero crossing at f* ≈ 0.485 and 0.398 | Fig. 3f |
| V-F6 | Global stocks ÷ habitat area | 93 Mg org-C ha⁻¹; 348 Mg inorg-C ha⁻¹; 21% organic | p. 6 |
| V-F7 | Default shell-to-C conversion | 0.1055 g C g⁻¹ (Fodrie) vs 0.114 (stoichiometric if 95% CaCO3): about 8% difference in B_inorg | p. 3 |

## A7. Caveats, disputes and weaknesses

1. **No chemistry, so ψ is unverified.** ψ = 0.6 comes from a coral-reef paper and is applied unchanged to temperate estuarine reefs, intertidal and subtidal alike. ψ depends on T, S, TA, DIC and pCO2. The error in F scales with (ψ_true − 0.6)·B_inorg, which matters most for the intertidal reefs, where B_inorg reaches about 22 Mg C ha⁻¹ yr⁻¹.
2. **The "95% CI" values are spreads between reefs** (about mean ± 2 SD; derived, A3c), **not uncertainty in the mean.** Two consequences:
   - Individual subtidal and fringing reefs can be sources (one fringing reef is, at about +1.7).
   - With n = 3, a t-based CI for the subtidal mean (about −2.8 to 0.7, derived) **includes zero**. The fringing mean is only just below zero (about −2.4 to −0.3, derived).
   - No test against zero is reported. Fodrie's own intervals for both "sink" settings include zero.
3. **Much of the fringing-reef sink is credit for losing cultch.** About 40% of the fringing-reef sink (derived from the A3b readings) is the ψ credit for **net inorganic-C loss**, mostly cultch. Three problems:
   - Cores cannot separate dissolution from physical export of shell.
   - The credit assumes the alkalinity equilibrated with the air.
   - Cultch is a finite one-off pool, often of shell harvested elsewhere, whose formation CO2 was emitted earlier.
4. **One cultch value for all reefs.** A single initial cultch value (102.8 Mg inorg-C ha⁻¹) is printed. If it was applied to every reef, any reef-to-reef difference in cultch packing feeds straight into B_inorg and F. This uncertainty is not quantified.
5. **Accumulation is not burial.** Decade-old cores include the TAZ, so the organic C in them may still be remineralised. The natural reefs (organic C 21% of stock; lifetime F +0.06 to +0.83) suggest long-term organic burial is much lower than decadal accumulation. The authors note this themselves: rates should attenuate, and future work should study carbon below the TAZ and how recalcitrant it is (pp. 7–8).
6. **The counterfactual is not measured.** The before–after design compares the same spot without a reef. It does not show that reef-buried seston would otherwise have been respired rather than buried elsewhere, or exported. The claim that seston would otherwise go to heterotrophs that bury little carbon (p. 2) is an assumption.
7. **Uncounted processes cut both ways.**
   - Respiration and the TA effects of biodeposit diagenesis are not included. Anaerobic TA production with pyrite burial would make reefs **more** of a sink; sulfide re-oxidation would make them less.
   - Calcification CO2 is assumed to vent locally and at once. Water that leaves before equilibrating (residence time, downstream outgassing) is ignored.
8. **Natural-reef dating is not fully explained.**
   - Fig. 2 shows an unexplained date of 1812–1558 cal yr BP near the top of the natural sandflat core: either an age inversion or reworked shell.
   - Which point in each calibrated range was used as the reef age is not stated.
   - The relic reef is described as 2.5 m thick, but the Fig. 2 core spans about 2.1 m (read from figure).
9. **The global extrapolation rests on 3 NC reefs.** It also assumes oyster loss rates match other shellfish, all disturbed organic C is remineralised, and either 0% or 100% of shell dissolves.
   - There is a numeric inconsistency: 4.51×10⁸ Mg C is reported as 16.88×10⁸ Mg CO2, but converts to 16.53×10⁸.
   - The "100% preservation" case uses the **upper** CI (4.51), while the "100% dissolution" case uses the **mean** (−4.61). These are asymmetric.
   - The text's break-even (">50%") is higher than the 40–48% (0.398–0.485) implied by its own numbers (derived).
10. **Smaller reporting issues.**
    - Density is labelled "2010" in Fig. 3a, but sampling is described as "during 2011".
    - Density data exist for only 10 of 19 reefs, and the ± on the densities is not defined.
    - One 10-cm core at each reef's centre is scaled to a per-hectare value, so within-reef spatial variation is not captured.
11. **The shell-to-C factor understates inorganic C by about 5–8%** (A4).
12. **Neutrality: overreach on both sides.**
    - **Overreach by proponents:** treating carbon stored in shell as an atmospheric CO2 sink (the paper explicitly corrects this, p. 2); citing −1.0 or −1.3 as proven sinks without noting that the intervals include zero and the uncertainties above; extrapolating decadal organic accumulation to permanent removal.
    - **Overreach by critics:** claiming all oyster reefs must be CO2 sources because calcification releases CO2. On the paper's own accounting, organic burial exceeded 0.6 × net inorganic burial on subtidal and fringing reefs. Other overreaches: applying ψ to **gross** calcification while ignoring dissolution and regeneration; using 1 mol CO2 per mol CaCO3 (the unbuffered stoichiometry) instead of ψ; dismissing organic burial outright, since its counterfactual is equally unmeasured.
    - The marsh-facilitation benefit (claim 16) is neither quantified nor credited. It could add to the sink but is not demonstrated statistically.

---

# B. Waldbusser, Powell & Mann 2013: Shell aggregations and cycling, Chesapeake Bay

## B1. Citation and design summary

Waldbusser GG, Powell EN, Mann R (2013). Ecosystem effects of shell aggregations and cycling in coastal waters: an example of Chesapeake Bay oyster reefs. *Ecology* 94(4): 895–903. doi:10.1890/12-1179.1 (the DOI is taken from Fodrie et al. 2017, ref 21). Received 9 Jul 2012; revised 22 Oct 2012; accepted 1 Nov 2012. The copy used is the W&M ScholarWorks version. The online Appendix (E094-076-A1) is **not included**.

**Paper type.** A synthesis and concept paper that builds an annual Chesapeake Bay **shell–alkalinity budget** for four periods (pre-1870, 1880, 1988, 2002). It reports no new field measurements and no carbonate speciation (no DIC, pH, pCO2 or Ω), only alkalinity (TA).

**Budget inputs.**
- **Ocean exchange:** the six-box LOICZ salt-and-water model (Webb & Smith 1999).
- **TA data:** Chesapeake Bay Program TA, 1986–2008, about 30,000 observations (about 66% from surface waters), restricted to S ≥ 1. A second-order TA–salinity polynomial was fitted. Because there were fewer than 25 TA measurements at high salinity, the ocean end-member at S = 30 was taken from Wong (1979).
- **Riverine TA:** LOICZ river discharge, cross-checked with USGS flows for the Susquehanna, Potomac and James rivers (1986–2007).
- **Bay TA stock:** from LOICZ, cross-checked against CBP segment volumes × mean segment TA (the two agree within 10%).
- **Oyster biomass:** Newell (1988) dry mass for the precolonial, 1880 and 1988 periods; CBOPE abundance for 2002.
- **Shell formation:** a constant rate of 2 mg CaCO3 g⁻¹ live mass d⁻¹ over a 6-month growing season, cross-checked against a sea-level-rise method.
- **Dissolution:** an assumed 10% yr⁻¹ of the live-shell stock.
- **Maryland shell accounting:** harvest and replanting records (MD DNR), shown in Fig. 4.
- **Conceptual figures:** reef structure with the TAZ and depth of final burial (Fig. 1), and an "oyster reef carbonate pump" (Fig. 2).

## B2. Key claims and the evidence for each

1. **Calcification removes TA and DIC in a 2:1 molar ratio**, and this ratio is widely used to measure calcification (p. 896 [PDF 3]). This is correct.
2. **Metabolic carbon can be 10–30% of the carbon in bivalve shell** (Gillikin et al. 2007) (p. 896).
3. **Mass balance of shell formation:** buffering the protons released requires CO2 production, and TA falls as carbonate ion enters the solid. If calcification is large relative to the water body, DIC and TA should fall and CO2 should rise (p. 896). This is correct.
4. **Shell degradation reverses calcification.** Taphonomy (bioerosion by borers, plus dissolution) raises TA, DIC and pH (p. 896). This is correct.
5. **A reef grows only if shell accumulates below the TAZ.** Below the TAZ, conditions are anoxic, exclude borers, and generally favour CaCO3 preservation (Cai et al. 2006; Hu et al. 2011) (p. 896; Fig. 1).
6. **Oyster shell half-life is 3–10 years**, from the Delaware Bay time series (Powell et al. 2006), corroborated in the laboratory (Waldbusser et al. 2011a). This is short compared with other bivalves except mussels, so reefs need large shell inputs from mortality (p. 896).
7. **The shell budget needs large, old oysters**, which add the most shell per death. Disease shortens lifespan and so weakens the budget (pp. 896, 901).
8. **Shell dissolution buffers metabolic acids.** The paper calls this "regeneration" of TA, not new production. It may create local refugia, and buffered sediments increased clam settlement (Green et al. 2009, 2012) (p. 896).
9. **"Oyster reef carbonate pump" (Fig. 2).**
   - Shell formation releases CO2.
   - Dissolution in the oxic shell layer buffers CO2.
   - Burial in the anoxic interior preserves shell.
   - Sub-oxic respiration in the reef interior can produce additional TA, depending on what happens to the metabolic waste products.
   - Biodeposits supply both the acid for dissolution and the material that buries shell.
   - The authors call the controlling rates poorly understood (pp. 896–897).
10. **Budget results (p. 899 [PDF 6], Fig. 3):**
    - Precolonial reefs could have taken up about half of today's riverine TA input.
    - The TA tied up in precolonial live shell was about equal to the bay's current dissolved TA.
    - The bay is currently a TA sink of 49.5×10⁹ mol yr⁻¹.
    - Oyster calcification equals about 67%, 40%, 0.7% and 4% of that sink for pre-1870, 1880, 1988 and 2002.
    - Calcification fell about 100-fold by 1988.
11. **Dissolution would regenerate about 14% of current riverine TA.** At 10% yr⁻¹ dissolution of live shell, precolonial reefs would regenerate about 14% of today's riverine TA input. The authors call this an underestimate, because dead shell in the TAZ is not included (p. 899).
12. **The bay-wide sink implies 225 g CaCO3 m⁻² yr⁻¹** if all of the TA loss were CaCO3 formation. The nutrient effects of production and respiration would raise TA by less than 10% of the loss (Boynton et al. 1995) (p. 900 [PDF 7]).
13. **Calcification is about 3× the shell-loss term, so reefs act as TA sinks.** Over geological time, the rate of sea-level change ultimately decides whether reefs are alkalinity (and carbon) sinks or sources. Chesapeake effective SLR is about twice the open-ocean rate (p. 900).
14. **Buffering capacity has fallen more than 100-fold**, and respiration has shifted from oyster-associated benthic respiration to pelagic respiration (p. 900).
15. **Fresh dead or disarticulated shell dissolves faster at first.** The 10% yr⁻¹ figure is integrated and conservative and ignores seasonal timing (p. 900).
16. **Removing shell without replacing it produces acidity without matching buffering**, because the CO2 from calcification is not offset by later TA regeneration (p. 900).
17. **Maryland shell accounting (Fig. 4; p. 901 [PDF 8]).**
    - Replanting began in 1960 and ended in 2005.
    - The Maryland budget was still 100 million bushels below early-colonial levels in 2005.
    - Dredged (older) shell may resist degradation better than fresh shell (Waldbusser et al. 2011a).
    - The shell needed to close the deficit equals the harvest plus degradation minus growth inputs, all of which are poorly constrained.
18. **Shell is a large share of a bivalve.** Shell can be 80–90% of a commercial bivalve's total mass, and shell formation may cost about 75% of the energy spent on somatic growth (other molluscs; Palmer 1992) (p. 901).

## B3. Quantitative parameters

### B3a. Printed values (verified on page images)

| # | Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor (locator; number as printed) |
|---|---|---|---|---|---|---|---|
| W1 | TA:DIC removed by CaCO3 precipitation | 2:1 | mol:mol | — | General | 896 [PDF 3] | Structure ¶1: "2:1" |
| W2 | Metabolic C in bivalve shell | 10 to 30 | % of shell C | — | Gillikin et al. 2007 (aragonitic bivalves) | 896 | Structure ¶1: "10–30%" |
| W3 | Oyster shell half-life | 3 to 10 | yr | — | Delaware Bay time series (Powell et al. 2006); lab (Waldbusser 2011a) | 896 | Structure ¶2: "3" and "10" years |
| W4 | Shell loss rate | 30 | % yr⁻¹ | — | Mann et al. 2009a; reef accreting in equilibrium with SLR | 898 [PDF 5] | Shell formation ¶2: "30%/yr" |
| W5 | Shell breakdown + dissolution | ≈10 | % yr⁻¹ | described by the authors as integrated and conservative | Applied to the **live**-shell stock; Powell & Klinck 2007; Waldbusser 2011a | 899–900 | Results ¶1: "10%" per year |
| W6 | Reef accretion in equilibrium with SLR | 3.5 | mm yr⁻¹ | — | Mann et al. 2009a | 898 | "3.5 mm/yr" |
| W7 | Required reef-volume production | 4.55 | L m⁻² yr⁻¹ | — | From W4 and W6 | 898 | "4.55 L·m−2·yr−1" |
| W8 | Biodeposit share of reef scaffold | ≈50 | % by volume | approximate | DeAlteris 1988 (James River) | 898 | "50%" |
| W9 | Shell-volume production | 2.28 | L m⁻² yr⁻¹ | — | Half of W7 | 898 | "2.28 L·m−2·yr−1" |
| W10 | Oyster shell density | 1.825 | kg L⁻¹ | approximate | Tulshian & Wheaton 1986 | 898 | "1.825 kg/L" |
| W11 | Historical reef-area estimate | ≈1.8×10⁹ | m² | Judged an overestimate | Baylor 1896; Yates 1913; Smith et al. 2001 | 898 | "1.8 × 10^9 m^2" |
| W12 | Reef area used | 2.0×10⁸ | m² | deliberately conservative | Chesapeake Bay | 898 | "2.0 × 10^8 m^2" |
| W13 | Calcification rate | 2 | mg CaCO3 g⁻¹ live mass d⁻¹ | Constant | Waldbusser et al. 2011b | 898 | Shell formation ¶1 |
| W14 | Growing period | 6 | months | — | | 898 | Shell formation ¶1: six months |
| W15 | Tissue water content | ≈80 | % | — | Converts dry mass to fresh tissue | 898 | Biomass ¶1 |
| W16 | Shell share of total oyster mass | ≈80 | % | — | | 898 | Biomass ¶1 |
| W17 | Shell share, commercial bivalves | 80 to 90 | % of total mass | — | | 901 [PDF 8] | Balancing ¶2 |
| W18 | Energy cost of shell formation | ≈75 | % of energy invested in somatic growth | — | Other molluscs; Palmer 1992 | 901 | Balancing ¶2 |
| W19 | Shell-mass allometry | SM = 0.00041 L^2.70 | SM in g, L in mm (units implied; see B3c) | — | *C. virginica*, Chesapeake; L along the long axis | 899 [PDF 6] | Biomass ¶2 |
| W20 | Mean oyster length at harvest | 76.4 | mm | — | 2002 CBOPE | 899 | "76.4 mm" |
| W21 | Mean shell mass at harvest size | 49.4 | g | — | 2002 CBOPE | 899 | "49.4 g" |
| W22 | Shell per bushel | 12.9 | kg | — | Harvest and planting conversion | 899, 901 | "12.9 kg" per bushel |
| W23 | TA data set | ≈30,000 obs; ≈66% surface; S ≥ 1; <25 obs at high S | — | — | Chesapeake Bay Program, 1986–2008 | 898 | Ocean exchange ¶1 |
| W24 | Ocean end-member salinity | 30 | PSU | — | Wong (1979). **The TA value is not printed** | 898 | Ocean exchange ¶1 |
| W25 | Agreement of the two bay-TA estimates | within 10 | % | Second estimate printed as "10.1 × 10^10 m^3" (**unit as printed; see B4**) | | 898 | Total CB alkalinity ¶ |
| W26 | Bay TA stock | 9.06×10¹⁰ | mol | — | Present (LOICZ), meso- and polyhaline bay | 899 (Fig. 3) | "[Bay alkalinity] 9.06 × 10^10" |
| W27 | Riverine TA input | 6.49×10¹⁰ | mol yr⁻¹ | — | Present | 899 (Fig. 3) | "6.49 × 10^10" |
| W28 | Hydrographic TA export | 11.83×10¹⁰ | mol yr⁻¹ | — | Present | 899 (Fig. 3) | "11.83 × 10^10" |
| W29 | Ocean-mixing TA import | 10.29×10¹⁰ | mol yr⁻¹ | — | Present | 899 (Fig. 3) | "10.29 × 10^10" |
| W30 | Net hydrographic export | 1.54×10¹⁰ | mol yr⁻¹ | By difference | Present | 899 (Fig. 3) | "1.54 × 10^10" |
| W31 | Net system TA uptake (bay-wide sink) | 4.95×10¹⁰ (= 49.5×10⁹) | mol yr⁻¹ | By difference | Present | 899–900 | Fig. 3; Results ¶1 |
| W32 | Calcification, pre-1870 | 3.34×10¹⁰ | mol TA-eq yr⁻¹ | — | Biomass method | 899 (Fig. 3) | "3.34 × 10^10" |
| W33 | Calcification, 1880 | 1.95×10¹⁰ | mol TA-eq yr⁻¹ | — | | 899 | "1.95 × 10^10" |
| W34 | Calcification, 1988 | 3.47×10⁸ | mol TA-eq yr⁻¹ | — | | 899 | "3.47 × 10^8" |
| W35 | Calcification, 2002 | 1.90×10⁹ | mol TA-eq yr⁻¹ | — | CBOPE abundance | 899 | "1.90 × 10^9" |
| W36 | Live-shell stock, pre-1870 | 9.19×10¹⁰ | mol TA-eq | — | | 899 | "9.19 × 10^10" |
| W37 | Live-shell stock, 1880 | 5.22×10¹⁰ | mol TA-eq | — | | 899 | "5.22 × 10^10" |
| W38 | Live-shell stock, 1988 | 9.28×10⁸ | mol TA-eq | — | | 899 | "9.28 × 10^8" |
| W39 | Live-shell stock, 2002 | 4.34×10⁹ | mol TA-eq | — | | 899 | "4.34 × 10^9" |
| W40 | Harvest, 1880 | 2.73×10⁹ | mol TA-eq yr⁻¹ | Pre-1870 printed as "???" | | 899 | "2.73 × 10^9" |
| W41 | Harvest, 1988 | 1.03×10⁸ | mol TA-eq yr⁻¹ | — | | 899 | "1.03 × 10^8" |
| W42 | Harvest, 2002 | 6.05×10⁷ | mol TA-eq yr⁻¹ | — | | 899 | "6.05 × 10^7" |
| W43 | Shell planting, 1988 | 1.44×10⁹ | mol TA-eq yr⁻¹ | Pre-1870 and 1880: "None" | | 899 | "1.44 × 10^9" |
| W44 | Shell planting, 2002 | 6.64×10⁸ | mol TA-eq yr⁻¹ | — | | 899 | "6.64 × 10^8" |
| W45 | Dead-shell stock; burial flux | "?" | — | Not quantified | | 899 | Fig. 3 labels |
| W46 | Calcification as % of current bay sink | 67; 40; 0.7; 4 | % | — | Pre-1870; 1880; 1988; 2002 | 899 | Results ¶1 |
| W47 | Fall in calcification by 1988 | ≈100-fold | — | approximate | | 899 | Results ¶1 |
| W48 | Precolonial TA regeneration | ≈14 | % of current riverine TA input | authors call it an underestimate | At 10% yr⁻¹ of live shell | 899 | Results ¶1 |
| W49 | Precolonial calcification vs riverine input | ≈half | — | approximate | | 899 | Results ¶1 |
| W50 | Implied bay-wide CaCO3 formation | 225 | g CaCO3 m⁻² yr⁻¹ | Valid only if all TA loss is CaCO3 formation | Area basis **not stated** | 900 [PDF 7] | "225 g CaCO3·m−2·yr−1" |
| W51 | Nutrient effect on TA | <10 | % of the estimated TA loss | — | Production/respiration; Boynton et al. 1995 | 900 | "<10%" |
| W52 | Calcification : shell-loss ratio | ≈3 | — | approximate | Precolonial | 900 | Results ¶3 |
| W53 | Loss of buffering capacity | >100-fold | — | — | | 900 | Results ¶4 |
| W54 | Chesapeake effective SLR | ≈2× open ocean | — | Decreases up-bay | Watershed subsidence ≈ global SLR rate | 900 | Results ¶3 |
| W55 | Maryland shell replanting period | 1960 to 2005 | yr | — | MD DNR | 901 | Balancing ¶1 |
| W56 | Maryland shell deficit in 2005 | 100 million | bushels below early-colonial | — | | 901 | Balancing ¶1 |
| W57 | Years of TA–salinity fit | 1986–2008 | — | Segment averages and river flows use 1986–2007 | | 898 | Methods |

### B3b. Values read from Fig. 4 (p. 901 [PDF 8]). Approximate.

- **Maryland harvest:** about 9 million bushels yr⁻¹ in 1870, peaking near 14–15 million in the 1880s. About 2–3 million yr⁻¹ from 1925 to 1980, falling to about 0 after 1990.
- **Dredged-shell replacement:** about 4–7 million bushels yr⁻¹ from 1960 to 1990, then about 2–3 million yr⁻¹ from 1991 to 2005.
- **Fresh-shell replacement:** less than about 0.5 million bushels yr⁻¹ from about 1986.
- **Running budget:** a minimum of about −240 million bushels around 1959–1960, recovering to about −100 million by 2005. This matches the text.

### B3c. Derived values (computed here from printed numbers)

| Quantity | Value | How it was derived |
|---|---|---|
| Budget closure | 6.49 − (11.83 − 10.29) = 4.95 (×10¹⁰ mol yr⁻¹) | Matches W31 |
| Calcification share of sink | 67.5%, 39.4%, 0.70%, 3.8% | W32–W35 ÷ W31 (printed 67, 40, 0.7, 4) |
| Precolonial calcification ÷ riverine input | 0.51 | Matches the printed "half" |
| Regeneration | 0.10 × 9.19×10¹⁰ = 9.19×10⁹ mol yr⁻¹ = 14.2% of riverine input | Matches W48 |
| Calcification ÷ dissolution | 3.6 | Printed as about three |
| Fall by 1988 | 96-fold | Printed as about 100 |
| Calcification ÷ live-shell stock | 0.363 (pre-1870), 0.374 (1880), 0.374 (1988), 0.438 (2002) yr⁻¹ | Compare 0.002 × 182.5 d = 0.365. This suggests the 2 mg g⁻¹ d⁻¹ rate was applied per gram of **shell** stock. If "live mass" included tissue, the ratio would be about 1.25× higher. The 2002 ratio differs, which is unexplained (different method) |
| Allometry check | SM(76.4 mm) = 0.00041 × 76.4^2.70 = 49.8 g, vs 49.4 printed (0.8%, coefficient rounding) | Confirms SM in g and L in mm |
| Meaning of W7 | 4.55 = 3.5 × 1.30 | If 30% of production is lost each year, steady state would instead need 3.5/0.70 = 5.0 L m⁻² yr⁻¹. W9 = 4.55/2 = 2.275 |
| Sea-level-method shell formation | 2.28 × 1.825 = 4.16 kg m⁻² yr⁻¹; × 2.0×10⁸ m² = 8.3×10⁸ kg yr⁻¹ = 8.3×10⁹ mol CaCO3 yr⁻¹ = **1.66×10¹⁰ mol TA-eq yr⁻¹** | At 2 eq per mol. This is exactly half the biomass value, consistent with the paper saying the two estimates agree within a factor of two (p. 898). Without the factor 2 the two estimates would differ 4-fold, so **TA-eq appears to equal 2 × mol CaCO3** (inference; the paper does not say) |
| Precolonial values per m² of reef (2.0×10⁸ m²) | Calcification ≈8.4 kg CaCO3 m⁻² yr⁻¹ (biomass method) or ≈4.2 (SLR method); live shell ≈23 kg CaCO3 m⁻² (≈4.6 Mt in total) | Assumes 2 eq per mol |
| Area implied by W50 | (4.95×10¹⁰ / 2) × 100.087 g ÷ 225 g m⁻² = 1.1×10¹⁰ m² | Area not stated in the paper |
| Bay TA flushing time | 9.06/11.83 = 0.77 yr (≈280 d) against gross hydrographic export; 9.06/6.49 = 1.4 yr against riverine input | For a module 3 box preset |
| Shell decay constants | t½ 3 yr → k = 0.231 yr⁻¹; t½ 10 yr → 0.069 yr⁻¹; 10% yr⁻¹ → k = 0.105 yr⁻¹ (t½ 6.6 yr); 30% yr⁻¹ → k = 0.357 yr⁻¹ (t½ 1.9 yr) | k = ln 2 / t½ and k = −ln(1 − fraction). **The 30% yr⁻¹ rate implies a half-life shorter than the 3–10 yr range.** The −ln(1 − fraction) form describes a cohort that is not replenished. Applied to a constant standing stock, as the paper applies its 10% (0.10 × 9.19×10¹⁰ = 14% of riverine input, p. 899), the annual loss is k × stock with k = 0.10 and 0.30 yr⁻¹; the reef model uses that convention (synthesis C4) |
| Tissue-to-shell mass chain | shell = 20 × dry tissue mass | Fresh tissue = dry/0.2; total = fresh/0.2; shell = 0.8 × total |
| Maryland deficit as mass | 100×10⁶ bushels × 12.9 kg = 1.29×10⁹ kg shell (≈1.29 Mt) | |

## B4. Equations and stoichiometries as written, with corrections

- **Calcification (p. 896, stated in words):** TA and DIC are removed 2:1. In explicit form: Ca²⁺ + 2HCO3⁻ → CaCO3 + CO2 + H2O, so ΔTA = −2 and ΔDIC = −1. This is correct.
- **Degradation (p. 896, stated in words):** the reverse, raising TA, DIC and pH. This is correct.
- **Shell allometry (p. 899):** SM = 0.00041·L^2.70, with SM the shell mass (g) and L the long-axis length (mm, confirmed in B3c).
- **Sea-level method (p. 898):**
  - V_reef = 4.55 L m⁻² yr⁻¹ (from 3.5 mm yr⁻¹ and a 30% yr⁻¹ shell loss).
  - V_shell = 0.5·V_reef = 2.28 L m⁻² yr⁻¹.
  - M_CaCO3 = V_shell × 1.825 kg L⁻¹ × A_reef, with A_reef = 2.0×10⁸ m².
  - The result is converted to TA equivalents.
  - **Ambiguity:** the printed 4.55 equals 3.5 × 1.30 rather than 3.5/(1 − 0.30) = 5.0 (B3c).
- **Biomass method (p. 898):** dry tissue mass (Newell 1988) → fresh tissue (about 80% water) → total mass (shell about 80% of total) → shell mass → TA equivalents using the formula mass of CaCO3.
  - **The factor of 2 eq per mol CaCO3 is not stated.** The internal cross-check (B3c) suggests it was used. Downstream use should confirm with the authors or the Appendix.
- **Calcification:** G = 2 mg CaCO3 g⁻¹ d⁻¹ × 6 months × biomass (p. 898). Exactly which mass "live mass" refers to is ambiguous (B3c).
- **Alkalinity budget (Fig. 3):** Net uptake = Riverine input − (Hydrographic export − Ocean-mixing import) = 6.49 − 1.54 = 4.95×10¹⁰ mol yr⁻¹.
- **Regeneration:** R = 0.10 yr⁻¹ × live-shell stock.
- **TA–salinity relation:** a second-order polynomial whose coefficients are in Appendix Table A1, **which is not in the PDF**.

**Problems found:**
1. The second bay-TA estimate is printed as 10.1 × 10^10 **m³** (p. 898). The context compares two **alkalinity** estimates said to agree within 10% (9.06×10¹⁰ mol vs 10.1×10¹⁰), so the unit is very probably a typo for mol. This cannot be confirmed from the paper. (If they are mol, they differ by 11.5%, which is borderline for "within 10%".)
2. **Terminology at p. 900:** the paper says sea level decides whether reefs are sinks or sources of alkalinity, and of carbon.
   - Burying CaCO3 is a sink of **DIC and TA** for the water, but a **source of CO2 to the atmosphere**: about ψ mol per mol at air–water equilibrium.
   - A TA sink inside the estuary also reduces TA export to the ocean. (That is a derived inference, not stated by the authors.)
   - The simulator must keep "carbon stored in shell" separate from "atmospheric CO2 removed".
3. **Shell carbon source does not change the vector.** The note that 10–30% of shell C is metabolic does **not** change the net vector for water plus organism. Respired CO2 that goes into shell is CO2 that would otherwise have entered the water. So model calcification as (−2, −1) and respiration separately, whatever the shell carbon's origin. Do not credit "metabolic carbon in shell" as captured CO2; that would be double counting.
4. **Constant rates are a first-order approximation**, as the authors acknowledge (p. 900): calcification of 2 mg g⁻¹ d⁻¹ and dissolution of 10% yr⁻¹ applied to 150 years of changing conditions.

## B5. Carbonate-system methods

- **Variables:** TA only, from Chesapeake Bay Program monitoring. No DIC, pH, pCO2 or Ω.
- **Calculation framework:** no K1/K2 set, KSO4, KF, boron, pH scale or software (not applicable). The paper works in moles of TA and "mole equivalents (shell)".
- **Hydrography:** LOICZ salt-and-water six-box model (Webb & Smith 1999; Smith & Webb 1999). TA fluxes come from a second-order TA–salinity polynomial (S ≥ 1, 1986–2008), with an ocean end-member at S = 30 (Wong 1979).
- **CO2:** no air–sea CO2 flux, no ψ and no gas exchange. The paper describes the direction of CO2 change qualitatively only.

## B6. Guidance for simulator modules 1–4

**Module 1**
- No numeric validation targets here.
- Qualitative check: Ω for calcite and aragonite should fall with salinity and TA in estuarine mixing. The paper notes that temperate, low-salinity estuaries are generally less favourable thermodynamically for CaCO3 (p. 896).

**Module 2**
- Use vectors of (−2, −1) for calcification and (+2, +1) for shell dissolution, labelled "TA regeneration" (W1).
- Add a **river–ocean mixing line** feature. Waldbusser shows TA–salinity curving below a straight mixing line (concave, non-conservative), which indicates a bay-wide TA sink.
  - The simulator should plot the conservative mixing line between end-members and report the deviation as an equivalent CaCO3 or TA sink, with a caveat that other processes also contribute (nutrient effect <10%, p. 900).
  - The end-member TA values and polynomial coefficients are **not** in this PDF and must come from Appendix A1 or other data.

**Module 3**
- **"Chesapeake Bay (meso- and polyhaline) TA box" preset:**
  - Stock 9.06×10¹⁰ mol.
  - River input 6.49×10¹⁰ mol yr⁻¹.
  - Exchange out 11.83×10¹⁰ and in 10.29×10¹⁰ mol yr⁻¹.
  - Net sink 4.95×10¹⁰ mol yr⁻¹.
  - TA flushing time about 0.77 yr (derived).
- Make calcification seasonal: a 6-month growing season (W14), with dissolution all year.
- The paper stresses that calcification and dissolution are separated in time (diurnal, seasonal; pp. 896, 900). Daily or seasonal outputs therefore matter, not just annual totals.

**Module 4 (shell budget sub-model)**

Pools:
- live shell, S_live;
- dead shell in the TAZ, S_TAZ;
- buried framework below the depth of final burial (DFB), S_bur (Fig. 1).

Fluxes:
- Calcification G = r_calc × biomass, with r_calc = 2 mg CaCO3 g⁻¹ d⁻¹ for 182 d. The basis ("live mass") is ambiguous (B3c).
- Mortality moves shell from S_live to S_TAZ, driven by age and size structure. Large, old oysters add the most shell (pp. 896, 901).
- TAZ loss: k = 0.069–0.231 yr⁻¹ (from t½ 3–10 yr), or 10% yr⁻¹ (integrated), or 30% yr⁻¹ (Mann 2009a). Expose all three.
- Split the TAZ loss into a dissolution fraction (TA regeneration, CO2 uptake via ψ) and a bioerosion or fragmentation fraction (export or burial). The paper does not separate them.
- Burial below the DFB is tied to accretion and sea level: 3.5 mm yr⁻¹ equilibrium; about 50% of reef volume is biodeposits; shell density 1.825 kg L⁻¹.

Other features:
- **Planted shell:** give fresh shell and dredged (buried, older) shell separate decay constants. Dredged shell may be more robust (Waldbusser 2011a), and freshly dead shell dissolves faster at first (p. 900). The paper gives no numbers for this.
- **Harvest or shell-removal scenario:** removing shell keeps the calcification CO2 but removes future TA regeneration (p. 900). Harvested shell leaves the system; planting returns it.
- **Size structure:** use SM = 0.00041·L^2.70 (validation: 76.4 mm → about 49.4 g). Shell = 20 × dry tissue mass when converting biomass data (derived).

Validation targets:

| ID | Expected result | Source |
|---|---|---|
| V-W1 | Fig. 3 budget closes: 6.49 − (11.83 − 10.29) = 4.95×10¹⁰ mol yr⁻¹ | p. 899 |
| V-W2 | Calcification ÷ sink = 67%, 40%, 0.7%, 4% | p. 899 |
| V-W3 | 10% yr⁻¹ × 9.19×10¹⁰ mol = 14% of 6.49×10¹⁰ mol yr⁻¹ | p. 899 |
| V-W4 | SLR-method shell formation is about half the biomass method (1.66 vs 3.34×10¹⁰ mol TA-eq yr⁻¹; derived) | p. 898 |
| V-W5 | Allometry: 76.4 mm → 49.4 g | p. 899 |

**Not in this paper:** dissolution kinetics as a function of Ω, pH or temperature. The cited source is Waldbusser, Steenson & Green 2011a, *J. Shellfish Res.* 30:659–669, which is not in the folder. Do not invent a kinetic law; until it is sourced, take rate constants from the half-life range above.

## B7. Caveats, disputes and weaknesses

1. **The authors call it a retrospective, order-of-magnitude reconstruction** (p. 900). Its limitations:
   - constant rates;
   - no precolonial TA data;
   - one freshwater end-member, despite differences in watershed geology;
   - a well-mixed LOICZ box applied to a stratified bay;
   - fewer than 25 high-salinity TA observations;
   - annual integration that hides variability relevant to recruitment.
2. **The bay-wide TA sink includes every TA sink, not just oysters.** Attributing all of it to CaCO3 (225 g m⁻² yr⁻¹) is an upper bound, as stated. The authors also say it is unclear whether restoring reefs would add to TA uptake linearly or trigger feedbacks (p. 900).
3. **Unit and conversion ambiguities:** the 2-eq-per-mol factor, the "m³" typo, the 4.55 derivation, the basis of "live mass", and the calcification ÷ stock ratios that vary between periods (B3c, B4).
4. **This is not an atmospheric CO2 budget.** Using its numbers in carbon accounting requires ψ, equilibration timing, and the counterfactual fate of shell.
5. **Dissolution is underestimated by design.** The 10% yr⁻¹ is applied only to live shell, leaving out dead shell in the TAZ (the authors' own caveat). TA regeneration is therefore underestimated, while the half-life range shows fast turnover.
6. **Neutrality: what the paper supports on each side.**
   - **Sceptics of oyster carbon credits:** calcification is a TA sink and CO2 source; most shell is degraded within years (t½ 3–10 yr); reef persistence depends on sea level.
   - **Proponents:** shell dissolution regenerates TA and buffers metabolic CO2; replanting shell restores that capacity; anoxic burial preserves shell.
   - **But regeneration is not new alkalinity.** Dissolving shell that formed in the same system **re-mobilises** previously removed TA. Over a full formation–dissolution cycle the net effect is about zero. Planted shell counts as additional TA only relative to a counterfactual in which that shell would not dissolve (for example, landfilled shucked shell). That counterfactual must be stated explicitly.

---

# C. Peterson & Lipcius 2003: Predicting quantitative ecosystem benefits of restorations

## C1. Citation and design summary

Peterson CH, Lipcius RN (2003). Conceptual progress towards predicting quantitative ecosystem benefits of ecological restorations. *Marine Ecology Progress Series* 264: 297–307. Published 15 Dec 2003; submitted 4 Oct 2003; accepted 25 Nov 2003. Part of a MEPS Theme Section on restoration scaling. Funded by the NOAA Damage Assessment Center (p. 305).

**Paper type.** A **conceptual essay**: no study site, no data, no tables, no figures. All 11 PDF pages were checked: there are no embedded images or tables, and no numeric oyster parameters.

**Content.** It discusses how compensatory restoration is scaled after natural-resource injuries, especially using **secondary production** as the common currency (NOAA habitat equivalency analysis). It lists the ecosystem services of oyster reefs and sets out nine research needs: identifying services; size-dependent value; one species standing in for many; population vs habitat restoration; landscape siting; formal uncertainty analysis; basic science; food-web conflicts; and alternative stable states and shifting baselines.

## C2. Key claims and the evidence for each

All claims are argument and literature citation, with no new data.

1. **Area is a poor proxy for function.** Restoration has historically been scaled by habitat area, on the assumption that function follows structure. Governments use biomass or secondary production as a proxy for services, and the trophic level chosen changes the answer; extra phytoplankton production in a eutrophic estuary is not a benefit (pp. 298–299 [PDF 2–3]).
2. **Eight oyster-reef services are listed** (p. 299 [PDF 3]):
   1. marketable and recreational oyster production;
   2. filtration, which improves water clarity and can allow seagrass to expand;
   3. denitrification promoted by concentrated deposition of faeces and pseudofaeces;
   4. hard substrate supporting biodiversity and epibenthic production;
   5. habitat for demersal fish and mobile crustaceans;
   6. **"sequestering carbon in the calcium carbonate of shells"**, which the paper says reduces the concentration of a greenhouse gas;
   7. a breakwater protecting shorelines and marshes;
   8. seascape diversification, such as corridors.

   **Item 6 is chemically incorrect for atmospheric CO2** (C4).
3. **Value depends on size.** Larger bivalves filter at much higher per-capita rates and contribute more to reproduction, while small ones feed predators. Production in different size classes therefore delivers different services (pp. 299–300). No rates are given.
4. **Habitat restoration is generally less uncertain than restoring a single species's population.** Density dependence and Allee effects can cancel out enhancement (pp. 300–301).
5. **Landscape synergy.** Pairing a restored salt marsh with an oyster reef gives benefits beyond either alone. Fringing reefs act as biogenic breakwaters and can accrete vertically faster than sea level rises (pp. 301–302). Fodrie 2017 later supplies data on this.
6. **Uncertainty analysis is not yet formally used in restoration scaling.** The authors recommend:
   - explicit **probabilities of alternative outcomes** for each restoration option;
   - **replacement ratios that grow with uncertainty**;
   - monitoring plus adaptive management, with the knowledge gained counted as a benefit (pp. 302–303).
7. **Conflicts in habitat paradigms.** Treating a habitat as both food source and refuge creates contradictions, and energy-based scaling misses benefits that come from structure alone. For example, oysters on marsh-stabilised sediment eat phytoplankton, not marsh production (pp. 303–304).
8. **Alternative stable states and shifting baselines** may block a return to the "pristine" state, so restoration targets may be biased (pp. 304–305).

## C3. Quantitative parameters

**No quantitative parameters usable by the simulator are reported.** There are no oyster densities, biomass, filtration or clearance rates, production, denitrification rates, carbon values, chemistry, or site conditions. The focus items requested for this paper (densities, biomass, filtration, production) **cannot be extracted from it**. They would be in the companion Theme Section papers it cites, neither of which is in the folder:
- French McCay et al. 2003b, MEPS 264:197–212, on replacing lost bivalve production and filtration;
- Peterson, Grabowski & Powers 2003a, MEPS 264:249–264, on fish production from restored oyster reefs.

| Item | Value | Units | Page | Anchor (locator) |
|---|---|---|---|---|
| Oyster-reef services listed | 8 (qualitative) | count | 299 [PDF 3] | Identifying services ¶3 |
| Research needs listed | 9 (qualitative) | count | 297 [PDF 1] | Abstract |
| Quantitative oyster parameters | none | — | all | — |

## C4. Equations and stoichiometries

There are none. The implied claim is that **forming shell CaCO3 removes atmospheric CO2** (service 6, p. 299). **This is wrong for atmospheric CO2:**
- The net reaction is Ca²⁺ + 2HCO3⁻ → CaCO3 + CO2 + H2O (ΔTA = −2, ΔDIC = −1).
- When the water re-equilibrates with the atmosphere, ψ > 0 mol CO2 is released per mol CaCO3. Fodrie et al. 2017 use 0.6 (from Ware et al. 1992); Waldbusser 2013 states the same mechanism (p. 896).
- Shell **stores** carbon, but forming it **releases** CO2. Storage is not atmospheric removal.

Charles H. Peterson is also a co-author of Fodrie et al. 2017, which explicitly corrects this framing (Fodrie p. 2: those promoting shell burial as a sink ignored the CO2 vented during shell formation).

## C5. Carbonate-system methods

None: no measurements, constants, software, pH scale or gas exchange.

## C6. Guidance for simulator modules 1–4

- **Module 4, outputs:** present Monte Carlo results as **probabilities of outcomes** for each scenario, as P&L recommend (pp. 302–303). Examples: P(net sink over 1, 10, 100 yr); P(F < 0 at the 95th percentile of ψ). Optionally add a **risk-adjusted credit or "replacement ratio"** that grows with uncertainty, and hooks for monitoring and adaptive management, i.e. Bayesian updating as data arrive.
- **Module 4, baselines:** let users choose the "without reef" counterfactual (current degraded state, historical baseline, alternative stable state) and report results for each. Shifting baselines (pp. 304–305) directly change "with vs without reef" comparisons.
- **Module 4, landscape:** add an optional, uncertain term for reef–marsh pairing (marsh facilitation; cf. Fodrie p. 7). It should default to 0 and be shown separately, because it is not quantified.
- **Module 4, size structure:** model size classes. Per-capita filtration and calcification rise with size (qualitative here). Shell mass can use the Waldbusser allometry; filtration allometry must come from other sources.
- **Modules 2 and 4, denitrification:** include denitrification of biodeposits as a process (service 3), with its TA:DIC vector from the process-lab stoichiometry. No rates are given here.
- **UI wording:** never call shell carbon "sequestered CO2". Label it "inorganic C stored in shell", with the CO2 released at formation (ψ) shown next to it.

## C7. Caveats, disputes and weaknesses

1. **A 2003 conceptual paper with no data.** It predates explicit carbonate-chemistry accounting of shellfish, and its item 6 is the misconception later corrected by Fodrie et al. 2017.
2. **The proxy question is left open.** Using secondary production as a proxy for ecosystem services is acknowledged by the authors as an untested assumption that needs testing (p. 299). Carbon services are not scaled to production.
3. **Neutrality.** Its recommendations on uncertainty, monitoring and baselines are neutral and apply equally to claims for and against reef carbon credits. Its carbon statement, item 6, should not be cited as support for reef-shell carbon sinks.

---

# D. Cross-document synthesis for the simulator

## D1. Process stoichiometry supported by these papers

| Process | ΔTA : ΔDIC per mol | Source | Notes |
|---|---|---|---|
| CaCO3 precipitation (shell building) | −2 : −1 | Waldbusser p. 896; Fodrie p. 2 (E1–E3) | CO2 released at equilibrium = ψ per mol (Fodrie uses 0.6; must be computed) |
| CaCO3 dissolution (shell taphonomy) | +2 : +1 | Waldbusser p. 896 | "Regeneration": re-mobilises TA removed earlier |
| Organic-C burial (reef biodeposits) | ≈0 : −1 (TA-neutral limit) | Fodrie E5 (implicit) | Net nutrient and anaerobic TA effects are not quantified in any of the three papers |
| Sub-oxic / anaerobic remineralisation in the reef interior | TA production (qualitative) | Waldbusser Fig. 2 caption, p. 897; P&L service 3 | No stoichiometry or rates; take from the process-lab tables |

## D2. Shell-cycling structure agreed across the papers

All three papers support this structure:

1. Live shell (calcification G).
2. Mortality adds shell to the **TAZ** (Waldbusser Fig. 1: living oysters, recently dead shell, bioeroders, open pores; Fodrie p. 2 uses the same definition).
3. In the TAZ, shell is lost by dissolution (TA regeneration) and bioerosion (Waldbusser p. 896).
4. Shell surviving below the **depth of final burial** is preserved in anoxic conditions (Waldbusser Fig. 1/2, p. 896).
5. The atmospheric CO2 effect of the reef (Fodrie) is ψ × (net CaCO3 burial) − organic burial, which ignores TA side-effects and assumes full, local equilibration.

## D3. Cross-paper consistency checks (derived, approximate)

- **Cultch turnover.** With Waldbusser's shell half-life of 3–10 yr, cultch with **no** new production would lose 53–96% of its mass in 11–14 yr (1 − 0.5^(t/t½)). Fodrie's fringing reefs show **net** inorganic changes of only about −0.9 Mg C ha⁻¹ yr⁻¹ on average (read from figure), about 10–12% of the 102.8 Mg C ha⁻¹ of cultch over 11–14 yr. The worst reef (about −4.0 Mg C ha⁻¹ yr⁻¹) lost about 43–54%. Fodrie's results therefore require either longer half-lives for dredged or buried cultch (consistent with Waldbusser's shell-legacy point) or substantial new shell production. **Simulator test:** cultch decay plus new production should reproduce Fodrie's net B_inorg ranges for subtidal and fringing reefs.
- **Areal carbonate rates.** Waldbusser's precolonial calcification works out to about 4.2–8.4 kg CaCO3 m⁻² of reef per yr (derived; gross, bay-wide average reef). Fodrie's intertidal sandflat reefs show **net** carbonate accumulation of about 12.7 kg CaCO3 m⁻² yr⁻¹ on average, and about 18 at most (derived from readings, per reef footprint). These numbers are not directly comparable (gross vs net; different systems, reef definitions and area bases), but they set plausible bounds for module 4 defaults.

## D4. Data gaps not filled by these three papers (source elsewhere; do not invent)

- Ω, pH or temperature-dependent shell dissolution kinetics (cited source: Waldbusser et al. 2011a).
- Oyster calcification as a function of Ω, temperature or size (Waldbusser et al. 2011b is cited for the constant 2 mg g⁻¹ d⁻¹ only).
- Filtration and clearance, biodeposition, respiration and excretion rates; reef community metabolism.
- Rates and pathways of sediment remineralisation (denitrification, sulfate reduction, pyrite burial).
- Water chemistry (TA, DIC, pH, pCO2, T, S) at the Fodrie NC sites, needed for a site-specific ψ.
- Hydrodynamics, residence time, wind and gas-transfer data for any of these sites (module 3).
- Macroalgae: not addressed in any of the three papers.
- Exact per-reef data: Fodrie's Dryad archive and ESM table S1 (ages, densities). TA–S polynomial coefficients: Waldbusser Appendix A1.

## D5. Neutrality checklist (what these papers do and do not show)

- **Shown:**
  - Shell formation releases CO2 (all three papers, once P&L item 6 is corrected).
  - Organic C accumulates in reef matrices at 0.3–2.7 Mg C ha⁻¹ yr⁻¹ over about a decade.
  - On Fodrie's accounting, the net sign depends on setting.
  - Shell dissolution regenerates TA.
- **Not shown:**
  - That any reef setting is a statistically demonstrated long-term atmospheric CO2 sink. The subtidal and fringing intervals include zero; natural reefs were slight sources.
  - That buried organic C is additional to the counterfactual.
  - That ψ = 0.6 applies to these estuaries.
  - That CO2 exchange happens within the local water body.
  - Equally, that reefs are always sources: subtidal and fringing reef means were negative on the authors' accounting.
- **Required simulator behaviour:**
  - Expose ψ, the counterfactual fraction f_cf, the TA pathways of biodeposit diagenesis, the cultch dissolution vs export split, equilibration and residence time, and time horizon as explicit, uncertain inputs.
  - Show which assumptions flip the sign.
