# Carbonate chemistry fundamentals: extraction (key = chem_fundamentals)

Documents covered:
- Zeebe, R.E. (2012), "History of Seawater Carbonate Chemistry, Atmospheric CO2, and Ocean Acidification", Annu. Rev. Earth Planet. Sci.
- Pomar, L., Hallock, P., Mateu-Vicens, G. and Baceta, J.I. (2022), "Why Do Bio-Carbonates Exist?", J. Mar. Sci. Eng.

Prepared for: the water-chemistry simulator (module 1 chemistry engine, module 2 process lab, module 3 time and exchange, module 4 reef box model). The extraction is meant to be neutral. It records what each paper says and points out errors or overreach on either side of the oyster-carbon debate.

## How this extraction was made (read first)

- Both text extractions were read in full. PDF pages were opened as images wherever a number came from an equation, figure or worked example:
  - Zeebe PDF pages 3–16 and 19–21.
  - Pomar PDF pages 2, 4, 6–7, 10–12 and 14–17.
- Zeebe Figure 1 (the TA–DIC process-vector diagram) was rendered at 8x zoom with PyMuPDF and digitized: arrow tips and white contour-line crossings were located in pixel coordinates. The plot frame is square in data units (0.20 x 0.20 mmol kg-1 over 1814 x 1814 px), so the reading precision is about ±0.0005–0.001 mmol kg-1.
- Page citations:
  - Zeebe: `p.146 [PDF 6]` means printed journal page 146, which is page 6 of the supplied PDF. Journal page = PDF page + 140.
  - Pomar: `p.9 [PDF 10]` means printed page "9 of 21", which is PDF page 10. PDF page 1 is a ResearchGate cover sheet.
- Tags:
  - **[FIG]** marks a value read from a figure.
  - **[DERIVED]** marks a value computed by this extraction from numbers printed in the paper. The method is always stated. These values are not claims by the authors.
  - Untagged numbers are printed in the text.
  - Statements marked *(general chemistry, not from these papers)* are included only where they are needed to implement something correctly. They carry no literature numbers recalled from memory.
- PyCO2SYS and seacarb are not installed in this environment, and no package was downloaded. None of the validation targets below have been run through PyCO2SYS yet. That is a build task.
- Copyright: verbatim quotation is limited to one short anchor (Zeebe's ~0.03 sentence). Every other anchor is a location plus a paraphrase.

---

## TOP-LINE FINDINGS FOR THE SIMULATOR

1. **Zeebe's figure of ~0.03 µmol [CO2] per µmol CaCO3 precipitated (p.146) is a closed-system number. It is not ψ.**
   - It is the instantaneous rise in dissolved CO2 before any gas exchange, at TCO2 = 2,000 µmol kg-1, pHT = 8.2, 15 °C, S = 35.
   - Zeebe's own Figure 1 implies ψ ≈ 0.6 at the same temperature and salinity **[DERIVED]**: the slope of the [CO2] contours (≈1.24 TA per DIC) gives ψ = 2/slope − 1. That is about 20 times larger.
   - The engine must output both numbers, clearly labelled. Quoting 0.03 as the CO2 released by calcification understates the air–sea effect by about 20 times.
   - Quoting the 1:1 reaction stoichiometry overstates the short-term effect by about 1/ψ (≈1.6 times here).
2. **Neither paper states ψ, a Revelle factor, Egleston buffer factors, a gas-transfer parameterization or an air–sea equilibration time.** These must come from the engine (and from other extraction keys). Zeebe gives only qualitative buffering statements and global timescales.
3. **Reaction equations are qualitative only.**
   - Zeebe Eq. (1), Ca2+ + 2HCO3− → CaCO3 + CO2 + H2O, and Pomar's statement that calcification uses two bicarbonates, with one CO3 going into the mineral and the other released as CO2, are both qualitative. Zeebe states that reading them as 1 mol CO2 per mol CaCO3 is wrong because of buffering.
   - Implement processes as ΔDIC:ΔTA vectors (CaCO3 is −1:−2) and let the equilibrium solver give the CO2 consequences.
4. **Calcification and burial act on different timescales.**
   - On short timescales CaCO3 production raises atmospheric CO2 (the counterpump, Zeebe p.146).
   - Zeebe frames burial as a pathway that removes carbon from the ocean–atmosphere *inventory* on million-year timescales.
   - Burial is a net *atmospheric* CO2 sink only when the Ca2+ and alkalinity come from silicate weathering (Eq. 3, p.150). When carbonate weathering supplies them, weathering plus burial is net zero (p.149).
   - Pomar's unqualified description of carbonate precipitation as a long-term CO2 sink (p.9) leaves out this qualification.
5. **TA and DIC are the state variables.** They are conservative in mol kg-1 under mixing and under temperature or pressure changes (Zeebe p.143). pH, pCO2, [CO2] and Ω are not, and must be recomputed after every operation.
6. **Pomar adds no quantitative carbonate-system chemistry.** What is useful from it:
   - the qualitative diel coupling of photosynthesis, calcification, respiration and dissolution;
   - kinetic ranges for phosphate adsorption onto CaCO3.
   - It also contains several chemistry errors that the simulator should not copy (section 7 of the Pomar part).

---

# DOCUMENT 1 — Zeebe (2012)

## 1. Citation and summary

Zeebe, R.E. 2012. History of Seawater Carbonate Chemistry, Atmospheric CO2, and Ocean Acidification. *Annual Review of Earth and Planetary Sciences* 40: 141–165. doi:10.1146/annurev-earth-042711-105521. Published online 3 January 2012.

This is a single-author review with no field site and no new measurements. It does the following:
- **Sidebar:** summarizes equilibrium seawater carbonate chemistry, with worked numbers at Tc = 15 °C, S = 35, P = 1 atm.
- **Figure 1:** shows how six processes move water on a TA–DIC diagram, with [CO2] contours.
- **Calcification:** explains the counterintuitive rise of [CO2] when CaCO3 precipitates, and the CaCO3 counterpump.
- **Figure 2:** sets out which reservoirs control ocean TA and DIC on each timescale (10 years to more than 100 kyr), including calcite compensation and carbonate versus silicate weathering.
- **Paleo-chemistry:** reconstructs the Holocene, glacial cycles, the Pliocene, the Cenozoic and the Phanerozoic from proxies and the LOSCAR box model.
- **Acidification events:** compares past events (OAE1a, end-Permian, K–T, PETM) with a 5,000 Pg C business-as-usual emission scenario.

The paper has a global, open-ocean focus. It contains nothing on estuaries, bivalves or oyster reefs, apart from paleo reef distributions.

## 2. Key claims and the evidence for each

1. **Two out of six.** The system has six unknowns (TCO2, TA, [CO2], [HCO3−], [CO3 2−], [H+]) and four relations (K1*, K2* and the definitions of TCO2 and TA), so two parameters plus total boron are needed. One parameter is never enough.
   - Evidence: algebraic argument, p.144 [PDF 4]; sidebar p.143 [PDF 3].
   - Zeebe illustrates misuse with the Cretaceous comparison: at the same pCO2 of 2,000 ppmv, Ωc is 1.1 or 4.5 depending on TCO2 (p.145 [PDF 5]).
2. **Only pCO2, pH, TCO2 and TA can be measured analytically** (citing Dickson et al. 2007), p.143. This is now dated: see caveats.
3. **TCO2 and TA are conservative.** In gravimetric units they do not change with pressure or temperature and they obey linear mixing, so they are the preferred model tracers (p.143 [PDF 3]).
4. **CaCO3 precipitation lowers TCO2 and TA in a 1:2 ratio and raises [CO2]**, even though DIC falls (p.145 Fig. 1 caption; p.146 [PDF 6]).
   - Quantitatively, [CO2] does *not* rise by 1 mol per mol CaCO3. At TCO2 2,000 µmol kg-1, pHT 8.2, 15 °C, S 35 it rises by about 0.03 µmol per µmol (p.146).
   - Evidence: the buffer-capacity argument, with Zeebe and Wolf-Gladrow (2001) cited for details. No calculation is shown in the paper.
5. **CaCO3 counterpump.** Surface CaCO3 production and export to depth tend to *increase* atmospheric CO2, the reverse of the organic-carbon pump. If calcifiers disappeared, that would be a small negative feedback on rising CO2 in the short term (p.146; citing Zondervan et al. 2001 and Ridgwell et al. 2007).
6. **On timescales under about 10 kyr, the carbonate pump only shifts the vertical distribution of TCO2 and TA.** It does not change their inventories. On million-year timescales CaCO3 burial is a major pathway that removes carbon from the ocean–atmosphere system (p.146).
7. **Freshwater addition or removal changes TCO2 and TA in a 1:1 ratio** (the paper's wording; it means dilution or concentration). Removing about 3% of ocean water at the Last Glacial Maximum would by itself have raised [CO2] and pCO2 (p.146).
8. **Temperature.** CO2 is less soluble in warmer water, which outgasses and has lower TCO2. Warm regions therefore have higher [CO3 2−] and higher Ω (p.146).
9. **Process vectors (Figure 1, p.145):**
   - CO2 invasion and release change only TCO2.
   - Photosynthesis and respiration also change TA slightly, through nitrate uptake and release.
   - CaCO3 formation and dissolution move along a 1:2 vector.
10. **Timescale hierarchy** (Fig. 2, pp.147–148):
    - Surface reservoirs hold less than about 4,000 Pg C and exchange over 10–100 years.
    - The deep ocean joins over 10^2–10^3 years. After about 1,000 years of mixing, added CO2 is partitioned about 1:3 between atmosphere and ocean.
    - Reactive carbonate sediments act over 1–100 kyr.
    - Crustal rock acts over more than 100 kyr.
11. **Calcite compensation balances CaCO3 weathering against burial within 5,000–10,000 years.** Excess weathering raises Ω, deepens the saturation horizon and increases burial until balance returns (p.149 [PDF 9]).
12. **Carbonate weathering (Eq. 2) followed by CaCO3 precipitation and burial (Eq. 1) is net zero for ocean–atmosphere carbon**, on the timescales over which weathering and burial balance (p.149).
13. **Silicate weathering followed by carbonate burial (Eq. 3) removes, net, 1 mol of atmospheric CO2 per mol of CaCO3 buried.** This is balanced by volcanic degassing and net organic oxidation over 10^5–10^6 years (p.150 [PDF 10]).
14. **Ω and pH decouple on long timescales.** On timescales longer than 10 kyr, Ω is regulated by the weathering–burial balance, while pH is set by pCO2 and by Ca2+/Mg2+. Only rapid CO2 release (under 10 kyr) produces a coupled fall in both pH and Ω (p.157 [PDF 17]).
15. **Rate matters.**
    - Deglaciation changed pH by 0.1–0.2 units per 10 kyr. Business-as-usual emissions would change it by about 0.7 units per 500 years. That is 3–7 times larger and about 70 times faster (p.152 [PDF 12]).
    - The PETM is the closest analog, but its carbon input rate was lower than today's (pp.158–160).
16. **Holocene stability.** LOSCAR hindcasts give Ωc varying by less than about 10% and pH by less than about 0.04 over the last 10 kyr. Since 1750 surface pH has fallen by about 0.1 (pp.150–151).

## 3. Quantitative parameters

Anchor column: location plus paraphrase. Only one verbatim quote is used in this file.

### 3a. Constants and worked carbonate-system examples (engine inputs and validation)

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| pK1* (CO2 + H2O = HCO3− + H+), stoichiometric | 5.94 | −log10 K* | none given | Tc 15 °C, S 35, P 1 atm. Source Prieto & Millero (cited as "2001"; GCA 66(14)). pH scale not stated in the sidebar | p.143 [PDF 3] | Sidebar, 2nd paragraph: pK values at 15 °C, S 35, 1 atm |
| pK2* (HCO3− = CO3 2− + H+) | 9.13 | −log10 K* | none given | same as pK1* | p.143 [PDF 3] | same sentence |
| True H2CO3 as a fraction of CO2(aq) | < 0.3 | % | — | general seawater | p.143 [PDF 3] | Sidebar, 1st paragraph |
| HCO3− share of DIC | > 85 | % | — | modern ocean | p.143 [PDF 3] | Sidebar, 1st paragraph |
| Speciation CO2 : HCO3− : CO3 2− | 0.5 : 89 : 10.5 | % of DIC | — | pH 8.2 (scale unstated), 15 °C, S 35, 1 atm | p.143 [PDF 3] | Sidebar, speciation at pH 8.2 |
| fCO2 versus pCO2 | equal within ~1 | % | — | general | p.143 [PDF 3] | Sidebar: fugacity virtually equal to partial pressure |
| **Closed-system Δ[CO2] per CaCO3 precipitated** | **~0.03** | µmol per µmol | none given; no calculation shown | TCO2 2,000 µmol kg-1, pHT 8.2, Tc 15 °C, S 35. No gas exchange | p.146 [PDF 6] | QUOTE: "[CO2] increases by only ∼0.03 μmol per μmol CaCO3 precipitated" |
| ΔTCO2 : ΔTA for CaCO3 precipitation | 1 : 2 | mol : mol | exact stoichiometry | — | pp.145–146 | Fig. 1 caption; CaCO3 section |
| Ωcalcite, Cretaceous-type example A | 1.1 | — | — | TCO2 2.4 mmol kg-1, pCO2 2,000 ppmv (equilibrium), 15 °C, S 35, modern [Ca2+] | p.145 [PDF 5] | Paragraph below Fig. 1 |
| Ωcalcite, Cretaceous-type example B | 4.5 | — | — | TCO2 4.9 mmol kg-1, pCO2 2,000 ppmv, 15 °C, S 35, modern [Ca2+] | p.145 [PDF 5] | same paragraph |
| Interglacial example: pCO2 | 280 | ppmv | — | inputs Tc 15 °C, S 35, TCO2 2,000, TA 2,284 µmol kg-1 | p.152 [PDF 12] | First paragraph of p.152 |
| Interglacial example: pHT | 8.17 | total scale | — | same inputs | p.152 [PDF 12] | same |
| Interglacial example: [CO3 2−] | 198 | µmol kg-1 | — | same inputs | p.152 [PDF 12] | same |
| Glacial example: pCO2 | 200 | ppmv | other scenarios possible (paper) | inputs Tc 12 °C, S 36, TCO2 2,006, TA 2,353 µmol kg-1 | p.152 [PDF 12] | same paragraph |
| Glacial example: pHT | 8.30 | total scale | same | same inputs | p.152 [PDF 12] | same |
| Glacial example: [CO3 2−] | 238 | µmol kg-1 | same | same inputs | p.152 [PDF 12] | same |
| Glacial minus interglacial Ω | ~20 | % | — | from the two examples | p.152 [PDF 12] | same |
| Glacial TA assumed above interglacial | 3 | % | other scenarios possible | — | p.152 [PDF 12] | same |
| Ωcalcite, Pliocene cold period | 6.1 | — | proxy reconstructions have large uncertainties (paper) | pHT 8.3, pCO2 200 ppmv, Tc 15 °C, S 35 | p.153 [PDF 13] | 2nd paragraph of p.153 |
| Ωcalcite, Pliocene warm period | 4.6 | — | same | pHT 8.0, pCO2 525 ppmv, Tc 19 °C (about 4 °C above preindustrial), S 35 | p.153 [PDF 13] | same |
| Modern seawater [Ca2+] | ≈10 [FIG] | mmol kg-1 | figure reading ±1. Not stated in the text | dashed line labelled Modern ocean | p.156 Fig. 5c [PDF 16] | Fig. 5c |
| Preindustrial global-mean surface Ωcalcite | ≈5.4 (text); 5.4–5.9 over the Holocene [FIG] | — | LOSCAR model output | global surface mean | p.160 [PDF 20]; Fig. 3b p.151 | Fig. 3b; PETM comparison paragraph |
| Preindustrial global-mean surface Ωaragonite | ≈3.5–3.85 [FIG] | — | LOSCAR | global surface mean | p.151 Fig. 3b [PDF 11] | Fig. 3b dashed line |
| Preindustrial surface pH | ~8.2 (text); ≈8.17–8.21 [FIG] | — | LOSCAR / proxies | global | p.142; Fig. 3c | Introduction; Fig. 3c |

### 3b. Process stoichiometry and Figure 1 vectors (process lab)

About Figure 1:
- **Frame:** x = TCO2 1.95–2.15 mmol kg-1, y = TA 2.25–2.45 mmol kg-1, at Tc 15 °C, S 35, P 1 atm.
- **Arrow origin:** all arrows start at TCO2 ≈ 2.050, TA ≈ 2.350 mmol kg-1 [FIG].
- **Contours:** [CO2] = 6, 8, 10, 12, 15, 20 and 30 µmol kg-1. A stray "5" in the text layer is a "15" label clipped by the axis.
- **Origin [CO2]:** the origin lies between the 10 and 12 contours. Linear interpolation gives about 11 µmol kg-1 [FIG].
- **Contour slope:** every contour is drawn as a straight line with the same slope, dTA/dDIC = 1.240 ± 0.003 [FIG, digitized at 8x]. Fig. 1 is adapted from Broecker & Peng (1989) and Zeebe & Wolf-Gladrow (2001).

| Process | ΔDIC : ΔTA per mol (text) | Fig. 1 arrow ΔTCO2, ΔTA (mmol kg-1) [FIG] | Direction of [CO2] change in Fig. 1 | Page |
|---|---|---|---|---|
| CaCO3 formation | −1 : −2 | −0.035, −0.070 (ratio 2.03) | up, from ≈11.1 to ≈12.3 µmol kg-1 [FIG] | p.145 caption; p.146 |
| CaCO3 dissolution | +1 : +2 | +0.035, +0.070 (ratio 1.97) | down | p.145 |
| CO2 invasion (uptake from air) | +1 : 0 | +0.051, 0.000 | up | p.145 |
| CO2 release (outgassing) | −1 : 0 | −0.051, 0.000 | down | p.145 |
| Photosynthesis with nitrate uptake | −1 : small positive (ratio not given in text) | −0.051, +0.010 (ΔTA/ΔDIC ≈ −0.19 ± 0.02, illustrative) | down | p.145 caption |
| Respiration with nitrate release | +1 : small negative | +0.051, −0.010 | up | p.145 caption |
| Freshwater addition or removal | TA and DIC change 1:1 (read as the same *fractional* change; see caveats) | not drawn | dilution lowers both | p.146 |
| Temperature change | TA and DIC unchanged | not drawn | warming raises pCO2 and drives outgassing; warm water has higher [CO3 2−] and Ω | pp.143, 146 |
| Carbonate weathering (Eq. 2), geological | 1 CO2 taken from the air per CaCO3; delivers Ca2+ + 2HCO3− (+2 TA, +2 DIC to the ocean) | not drawn | — | p.149 |
| Silicate weathering then burial (Eq. 3), geological | net 1 CO2 removed from the air per CaCO3 buried | not drawn | — | p.150 |

### 3c. Timescales and reservoir sizes (time module, framing)

| Quantity | Value | Units | Notes / conditions | Page |
|---|---|---|---|---|
| Atmosphere (preindustrial) | ~600 | Pg C | Fig. 2a | p.147 [PDF 7] |
| Biosphere | ~500 | Pg C | biosphere plus soils = 2,000 in Fig. 2a | p.147 |
| Soils | ~1,500 | Pg C | | p.147 |
| Surface ocean TCO2 | ~1,000 | Pg C | | p.147 |
| All surface reservoirs together | < ~4,000 | Pg C | | p.147 |
| Fossil-fuel reserves | ~5,000 | Pg C | excluding hydrates | p.147 |
| Whole-ocean TCO2 | ~38,000 | Pg C | Fig. 2a deep ocean = 37,000 | p.147 |
| Reactive carbonate sediments | ~5,000 | Pg C | | p.148 [PDF 8] |
| Crustal carbonate carbon | ~70 x 10^6 | Pg C | | p.148 |
| Elemental carbon in shales and coals | ~20 x 10^6 | Pg C | | p.148 |
| Long-term rock reservoir | ~10^8 | Pg C | Fig. 2b | p.147 |
| Atmosphere + biosphere + ocean | ~40,000 | Pg C | Fig. 2b | p.147 |
| Exchange timescale: atmosphere, surface ocean, biosphere | 10^1–10^2 | yr | Fig. 2a box | p.147 |
| Exchange timescale: deep ocean | 10^2–10^3 | yr | Fig. 2a box | p.147 |
| Exchange timescale: sediments | 10^3–10^5 | yr | Fig. 2a box | p.147 |
| Exchange timescale: rock reservoir | > 10^5 | yr | Fig. 2b | p.147 |
| Full ocean mixing | ~1,000 | yr | | p.147 |
| Atmosphere : ocean split of added CO2 after mixing | ~1 : 3 | — | larger releases leave a larger airborne fraction (buffer exhaustion); warming also raises it | pp.147–148 |
| TA and DIC inventories roughly constant | ~1,000 | yr | natural steady state; rapid fossil or hydrate inputs are the exception | p.148 |
| Carbonate pump only redistributes TA and DIC vertically | < ~10,000 | yr | | p.146 |
| Calcite compensation | 5,000–10,000 (elsewhere ~10,000) | yr | | p.149 |
| Silicate weathering balancing volcanic degassing and organic oxidation | 10^5–10^6 | yr | | p.150 |
| Near-complete removal of fossil-fuel CO2 from the atmosphere | tens to hundreds of thousands | yr | | p.148 |
| 5,000 Pg C emission returning to about 400 ppmv | hundreds of thousands | yr | weathering parameterization uncertain | p.150 |
| Timescale beyond which Ω is regulated by weathering and burial | > 10,000 | yr | | p.157 |
| Ocean acidification event, as defined by Zeebe (pH and Ω both fall) | < ~10,000 | yr | definition | p.157 |
| Operational CCD | CaCO3 content of 2 or 10 | wt% | | p.144 [PDF 4] |

### 3d. Paleo and global context values (not model inputs; recorded for completeness)

| Quantity | Value | Page |
|---|---|---|
| Rise in atmospheric CO2 since the industrial era | ~40% | p.142 |
| Ocean uptake of human CO2, 1750–2000 | ~1/3 of emissions; surface pH ~8.2 → ~8.1 | p.142 |
| Projected pH fall by 2300 if emissions continue unabated | ~0.7 units; Ωcalcite falls to about 1/3 of preindustrial | pp.142, 151 |
| Holocene atmospheric CO2 | ~260–280 ppmv | p.150 |
| Holocene variation in Ωcalcite and pH (LOSCAR) | < ~10%; < ~0.04 units | p.150 |
| Fig. 3 projections, 5,000 vs 3,500 Pg C [FIG] | Ωc minimum ≈1.75 vs ≈2.25; Ωa minimum ≈1.15 (5,000 Pg C); pH minimum ≈7.45 vs ≈7.6; CO2 peak ≈1,900 vs ≈1,320 ppmv | p.151 |
| Glacial–interglacial surface change | ~80 ppmv pCO2; ~0.2 pH; glacial pH 0.1–0.2 higher | pp.148–149 |
| Atmospheric CO2 range over the past 800 kyr | ~200–280 ppmv | p.151 |
| Past 2 Ma | pH ~8.1–8.3; pCO2 ~180–300 ppmv; pre-Mid-Pleistocene-Transition glacial pCO2 ~30 ppmv higher | pp.152–153 |
| Pliocene | pHT ~8.0–8.3; pCO2 ~200–400 ppmv (boron) or ~200–525 ppmv (alkenone) | p.153 |
| Early Cenozoic surface pHT | perhaps ~7.6, rising to ~8.2 today | p.153 |
| Rate of pH change, deglaciation vs business-as-usual | 0.001–0.002 vs 0.14 units per century | p.152 |
| PETM | ~3,000 Pg C over ~6,000 yr; lower estimate ~1 Pg C yr-1; 5–9 °C warming; Ωc 5.5 → ~4; 30–50% benthic foraminifer extinction | pp.158–160 |
| Business-as-usual scenario | 5,000 Pg C over ~500 yr; Ωc ~5.4 → <2 within a few hundred years; Fig. 6a peak release ≈24 Pg C yr-1 [FIG] | pp.159–160 |
| OAE1a | ~120 Mya; lasted ~1 Ma; onset ~20,000–44,000 yr | pp.157–158 |
| Cretaceous pCO2 | possibly up to ~2,000 ppmv | p.145 |
| Latitudinal shrinkage of reefal/oolitic carbonate, Cretaceous to Holocene | ~10° | p.155 |

### 3e. [DERIVED] Consistency checks computed by this extraction (not claims of the paper)

Method: only constants and numbers printed in Zeebe are used (pK1* 5.94 and pK2* 9.13 at 15 °C, S 35), unless stated otherwise.

1. **Sidebar speciation.** At pH 8.2 the sidebar pK* values give CO2 0.49%, HCO3− 89.05% and CO3 2− 10.46%. This reproduces the sidebar's 0.5/89/10.5% exactly, so the sidebar is internally consistent.
2. **Interglacial example (p.152), with the sidebar pK*:**
   - At DIC 2,000 and pH 8.17: [CO3 2−] = 196.6 µmol kg-1, against 198 printed. pH 8.165–8.175 gives 194.5–198.6, so the difference is pH rounding.
   - [CO2] = 10.56 µmol kg-1.
   - Implied K0 ≈ 0.0377 mol kg-1 atm-1, taking 280 ppmv as 280 µatm.
   - Implied non-carbonate alkalinity (TA minus [HCO3−] minus 2[CO3 2−]) = 2,284 − 2,186 = 98 µmol kg-1. This is the borate + OH− − H+ + minor-species share.
3. **Closed-system Δ[CO2] per CaCO3 without borate.** Ignoring borate (non-carbonate alkalinity held constant), DIC 2,000, pH 8.2, 15 °C, S 35 gives Δ[CO2] = **0.044** µmol per µmol, against the paper's 0.03.
   - So the paper's value needs borate buffering.
   - An engine that leaves out borate (or the B(OH)4− term in TA) will overestimate this metric by about 45%. That makes it a useful unit test.
4. **ψ upper bound without borate.** In a carbonate-only system, (∂DIC/∂TA) at constant pCO2 = (HCO3− + 2CO3 2−)/(HCO3− + 4CO3 2−). This gives ψ = 2(∂DIC/∂TA) − 1 = **0.68** at DIC 2,000 and pH 8.2, and **0.69** at the interglacial example. Adding borate lowers ψ, so these are upper bounds.
5. **ψ from Figure 1.** At fixed T and S, constant [CO2] means constant pCO2. The drawn contour slope (dTA/dDIC = 1.240) therefore gives (∂DIC/∂TA) at constant pCO2 = 0.806, and ψ = 2(0.806) − 1 ≈ **0.61**, at about TA 2.35 and DIC 2.05 mmol kg-1, 15 °C, S 35. Allow about ±0.05, because the contours are stylized (item 7).
6. **Δ[CO2] from Figure 1.** The CaCO3-formation arrow (−35 µmol kg-1 DIC) raises [CO2] by about 1.2 µmol kg-1, giving about **0.035** µmol per µmol. This agrees with the text's ~0.03.
7. **Figure 1 is stylized.** The slope of a real pCO2 isoline is (HCO3− + 4CO3 2− + borate term)/(HCO3− + 2CO3 2−). It depends on the CO3 2−/HCO3− ratio, which changes across the plotted window. Real isolines therefore fan and curve, while the drawn contours are exactly parallel straight lines.
   - Do not hard-code straight parallel isolines.
   - Do not use Fig. 1 for quantitative validation of isoline geometry.
8. **Order of magnitude.** ψ (~0.6) divided by the closed-system Δ[CO2] (~0.03) is about 20.

## 4. Equations and reaction stoichiometries (as written, with page)

| # | Equation as printed (transcribed) | Variables | Page | Assessment |
|---|---|---|---|---|
| Henry's law | CO2(g) ⇌ [CO2] with constant K0; [CO2] = K0 x fCO2 | K0: T- and S-dependent CO2 solubility (Weiss 1974); fCO2: fugacity ≈ pCO2 within ~1% | p.143 [PDF 3] | Correct. [CO2] = [CO2(aq)] + [H2CO3] |
| K1* | CO2 + H2O ⇌ HCO3− + H+ | stoichiometric constants; pH = −log[H+] | p.143 | Correct |
| K2* | HCO3− ⇌ CO3 2− + H+ | | p.143 | Correct |
| DIC | TCO2 = [CO2] + [HCO3−] + [CO3 2−] (also written DIC, CT, TIC, ΣCO2) | | p.143 | Correct |
| TA | TA = [HCO3−] + 2[CO3 2−] + [B(OH)4−] + [OH−] − [H+] + minor compounds | | p.143 | Correct but abbreviated. For estuarine water the engine must spell out the "minor compounds" (phosphate, silicate, ammonia, sulfide, HSO4−, HF), as PyCO2SYS does |
| Saturation state | Ω = [Ca2+]sw x [CO3 2−]sw / K*sp | K*sp: calcite or aragonite solubility product at in-situ T, S, P. K*sp rises with pressure; the temperature effect is small | pp.143–144 | Correct |
| Eq. (1), precipitation | Ca2+ + 2HCO3− → CaCO3 + CO2 + H2O | | p.146 [PDF 6] | Balanced. Zeebe himself says it is qualitative only: [CO2] does not rise by 1 mol per mol CaCO3 (≈0.03 in a closed system) |
| Eq. (2), carbonate weathering | CaCO3 + CO2 + H2O → Ca2+ + 2HCO3− | | p.149 [PDF 9] | Balanced |
| Eq. (3), silicate weathering then burial | CaSiO3 + CO2 + H2O → CaCO3 + SiO2 + H2O | | p.150 [PDF 10] | Balanced. H2O appears on both sides and cancels, so the net reaction is CaSiO3 + CO2 → CaCO3 + SiO2 |
| Closure | 6 unknowns (TCO2, TA, [CO2], [HCO3−], [CO3 2−], [H+]), 4 equations, so 2 inputs are needed (plus total boron) | | pp.143–144 | Correct. OH− comes from Kw and pCO2 from K0 |
| Vectors | CaCO3: ΔTCO2 : ΔTA = 1 : 2. CO2 exchange: ΔTA = 0. Organic matter: small ΔTA from nitrate | | p.145 | Correct |
| Freshwater | TCO2 and TA reduced or increased in a 1:1 ratio | | p.146 | Ambiguous wording. Implement as proportional scaling (both multiplied by the same dilution factor), not equal absolute changes. Rivers carry non-zero TA and DIC, so use two-end-member mixing |

[DERIVED] relations the simulator needs. They are not printed in Zeebe; they follow from his definitions.
- **ψ** (CO2 released to the air per mol CaCO3 precipitated, after re-equilibration at constant pCO2):
  - Precipitating x mol changes TA by −2x and DIC by −x. Restoring the original pCO2 needs a further DIC loss F.
  - To first order, −x − F = −2x(∂DIC/∂TA) at constant pCO2.
  - So **ψ = F/x = 2(∂DIC/∂TA) at constant pCO2 − 1**. In a carbonate-only system this tends to 1 as CO3 2− tends to 0, which means low-alkalinity, high-pCO2 brackish water has ψ closer to 1.
- **Closed-system response** (Zeebe's 0.03 metric): Δ[CO2]/x = −(∂[CO2]/∂DIC) at constant TA − 2(∂[CO2]/∂TA) at constant DIC.
- **Revelle factor** (standard definition; Zeebe gives no value): R = (∂ ln pCO2 / ∂ ln DIC) at constant TA.
- **Linearized air–sea re-equilibration** of a DIC anomaly at fixed TA, in a mixed layer of depth h with gas-transfer velocity k:
  - dδDIC/dt = −(k/h) · R · ([CO2]/DIC) · δDIC.
  - So **τ_CO2 = h · DIC / (k · R · [CO2])**, compared with τ = h/k for a non-reacting gas such as O2.
  - The slowdown factor DIC/(R·[CO2]) is large because DIC/[CO2] is about 190 in the p.152 example (item 2 of section 3e).

## 5. Carbonate-system methods

- **K1, K2:** the sidebar pK* values come from Prieto & Millero.
  - The reference list gives 2001 with *Geochim. Cosmochim. Acta* 66(14):2529–40 (check the year; the volume suggests 2002). This is the Mojica Prieto & Millero K1K2 set, which CO2SYS and PyCO2SYS offer as an option (check the option number in the version used).
  - The constants behind the worked examples (pp.145, 152, 153) are **not stated**. The text refers to Zeebe & Wolf-Gladrow (2001) for details.
- **K0:** Weiss (1974) (p.143).
- **KSO4, KF, total boron, KB, Kw, Ksp (calcite and aragonite), pressure corrections:** not stated. The paper does say that total boron must be known (p.143).
- **pH scale:**
  - total scale (pHT) for the worked examples (pp.146, 152, 153);
  - seawater scale (pHsws) in Fig. 5b;
  - Hawaii Ocean Time-series pH at 25 °C in Fig. 3c;
  - not stated for the sidebar's pH 8.2 speciation.
- **CO2 units:** pCO2 is reported in ppmv throughout (pp.145, 152–153). The engine must keep xCO2 (dry-air mole fraction, ppm), pCO2 (µatm) and fCO2 (µatm) separate *(general chemistry, not from these papers)*.
- **Software:** none named for equilibrium calculations. Global hindcasts and projections use LOSCAR (Zeebe 2011) (pp.150–151, 159).
- **Gas exchange:** none. No transfer velocity, wind dependence or Schmidt-number scaling.
- **CO2 release or air–sea flux:** not computed. The counterpump is described qualitatively and the only number is the closed-system ~0.03.

## 6. Guidance for the simulator modules

### Module 1: chemistry engine

- **Solver.** Support any pair of {TA, DIC, pH (with scale), pCO2/fCO2/xCO2}, and preferably [CO3 2−] and [HCO3−] as well (Zeebe's two-out-of-six rule covers any pair).
  - Require T, S, P and total boron (p.143), with a user choice of boron ratio.
  - Use [Ca2+] from salinity by default, with a user override. Zeebe's examples assume modern Ca (p.145). Estuarine Ca may depart from salinity scaling at low S *(general chemistry, not from these papers)*.
- **Outputs.** Speciation; pH on all scales; pCO2, fCO2 and xCO2; Ωcalcite and Ωaragonite; Revelle factor; Egleston et al. (2010) buffer factors; ψ; and the closed-system Δ[CO2] per CaCO3 (Zeebe's 0.03 metric).
  - Label ψ and the closed-system metric explicitly as different quantities.
  - Compute ψ as 2(∂DIC/∂TA) at constant pCO2 − 1, analytically or by finite difference, and cross-check against PyCO2SYS's psi and buffer outputs (confirm the output names in the installed version).
- **Units.** Work internally in µmol kg-1 (gravimetric), because TA and DIC are conservative only on a per-kilogram basis (p.143). Mix by mass.
- **Pair warning.** Warn when the inputs are pH and pCO2. *(General chemistry, not from these papers: this pair constrains TA and DIC poorly.)* Zeebe's Pliocene targets use this pair, so give them looser tolerances.
- **Validation targets.** Expected values are from Zeebe. The constants were not stated except pK1* and pK2*, so run every case with several K1K2 sets.
  - Set tolerance by the printed precision: pH to 0.01, pCO2 to 1 ppmv, [CO3 2−] to 1 µmol kg-1, Ω to 0.1.
  - Test both readings of ppmv: as pCO2 in µatm and as dry-air xCO2.

| ID | Inputs | Expected (paper) | Page |
|---|---|---|---|
| V1 | pH 8.2, Tc 15 °C, S 35, P 1 atm (surface) | CO2 0.5%, HCO3− 89%, CO3 2− 10.5% of DIC. Exact with pK1* 5.94 and pK2* 9.13, which should be reproducible with the Mojica Prieto & Millero K1K2 option (check its pH scale) | p.143 |
| V2 | TA 2,284, DIC 2,000 µmol kg-1, Tc 15 °C, S 35 | pCO2 280 ppmv, pHT 8.17, [CO3 2−] 198 µmol kg-1 | p.152 |
| V3 | TA 2,353, DIC 2,006 µmol kg-1, Tc 12 °C, S 36 | pCO2 200 ppmv, pHT 8.30, [CO3 2−] 238 µmol kg-1; Ω about 20% above V2 | p.152 |
| V4 | DIC 2,400 µmol kg-1, pCO2 2,000 ppmv, Tc 15 °C, S 35, modern [Ca2+] | Ωcalcite 1.1 | p.145 |
| V5 | DIC 4,900 µmol kg-1, pCO2 2,000 ppmv, Tc 15 °C, S 35, modern [Ca2+] | Ωcalcite 4.5 | p.145 |
| V6 | pHT 8.3, pCO2 200 ppmv, Tc 15 °C, S 35 | Ωcalcite 6.1 (pH–pCO2 pair, so sensitive to constants) | p.153 |
| V7 | pHT 8.0, pCO2 525 ppmv, Tc 19 °C, S 35 | Ωcalcite 4.6 (same caution) | p.153 |
| V8 | DIC 2,000 µmol kg-1, pHT 8.2, Tc 15 °C, S 35. Compute TA, then apply ΔDIC −1, ΔTA −2 (closed system) | Δ[CO2] ≈ +0.03 µmol kg-1 per µmol kg-1 CaCO3. A result near 0.044 means borate is missing [DERIVED] | p.146 |
| V9 | DIC 2,050, TA 2,350 µmol kg-1, Tc 15 °C, S 35 | [CO2] between 10 and 12 µmol kg-1, about 11 [FIG]. After −35/−70 (CaCO3 formation), [CO2] just above 12 [FIG]. Qualitative check only | p.145 |
| V10 | Same water as V9 | ψ ≈ 0.6 [DERIVED from the Fig. 1 contour slope]. The definitive check is PyCO2SYS psi | p.145 |

### Module 2: process lab (TA–DIC chart)

- **Vectors.** Encode processes per mol as (ΔDIC, ΔTA):
  - CaCO3 precipitation (−1, −2); dissolution (+1, +2);
  - CO2 invasion (+1, 0); outgassing (−1, 0);
  - photosynthesis (−1, +rN) and respiration (+1, −rN), where rN is the N:C of nitrate assimilation.
- **N:C ratio.** Zeebe gives no N:C ratio. Fig. 1 draws about 0.19, but only illustratively [FIG]. Make rN a user parameter with a documented default from other sources. The sign flips when NH4+ rather than NO3− is the N source or product *(general chemistry, not from these papers)*.
- **Non-vector operations.** Implement temperature change, dilution, evaporation and mixing as operations, not vectors:
  - Temperature change leaves the state point fixed and moves the isolines (pp.143, 146).
  - Dilution and evaporation scale TA and DIC together (p.146).
  - Mixing is linear in TA, DIC, S and nutrients (p.143). pH, pCO2 and Ω must be recomputed after mixing.
- **Isolines.** Draw pCO2 (equivalent to [CO2] at fixed T and S), pH, Ωcalcite and Ωaragonite isolines computed for the current T, S and P. Do not copy Fig. 1's straight parallel contours (section 3e item 7).
- **Running CO2 total.** Count only the gas-exchange term.
  - Do not count the CO2 written on the right-hand side of Eq. (1) as released to the air.
  - Show the *potential* (equilibrium) release, ψ x net CaCO3, next to the *realized* (time-integrated) flux from Module 3.
  - Teaching overlay: the three numbers for one mol of CaCO3 at the current state are 1 (the stoichiometric value), the closed-system Δ[CO2] (about 0.03 at Zeebe's conditions), and ψ (about 0.6 at Zeebe's conditions).
- **Presets from Zeebe:**
  - "Counterpump": export CaCO3 from the surface box. pCO2 rises (p.146).
  - "Interglacial reference water" (V2) and "Glacial reference water" (V3).
  - "Freshwater dilution 3%", the reverse of the Last Glacial Maximum ice-volume effect (p.146).
  - Geological reference processes: carbonate weathering (Eq. 2) and silicate weathering then burial (Eq. 3), with a note that they act over 10^4–10^6 years.
- **Ω thresholds.** Do not trigger automatic CaCO3 precipitation or dissolution at Ω = 1. Zeebe notes that calcite just below saturation dissolves only slowly (p.144). Pomar notes that strongly oversaturated modern waters do not precipitate abiotically (Pomar p.5). Use explicit rate laws or user-set biological rates.

### Module 3: time and exchange

- **Gas exchange.** Zeebe gives no parameterization. Implement dDIC/dt = (k/h)·K0·(pCO2,air − pCO2,water) at fixed TA, with k from a wind-speed relation sourced elsewhere.
- **Equilibration time.** The e-folding time is τ ≈ h·DIC/(k·R·[CO2]) [DERIVED, section 4]. Display τ next to the water residence time T_res.
- **Fraction realized locally** [DERIVED; standard well-mixed box algebra]. With a steady input of a CO2 anomaly, the fraction of the ψ-signal exchanged with the air *inside* the box is T_res/(T_res + τ). The rest, τ/(T_res + τ), leaves with the water. This is the downstream-removal / MRV problem.
  - The exported anomaly still equilibrates downstream unless the water is subducted below the mixed layer.
  - It is displaced in space and time, not cancelled. That is a point for both sides of the debate.
- **Accounting horizon.** Zeebe's hierarchy (Fig. 2; pp.147–150) shows that "removal" depends on the horizon. Make the horizon an explicit setting and label results by horizon:
  - local surface equilibration (ψ, with timescale τ set by h, k and R; the project brief expects weeks to months, and neither paper gives a number);
  - whole-ocean re-partitioning (about 1,000 yr, about 1:3 atmosphere:ocean);
  - calcite compensation (5–10 kyr);
  - silicate weathering (10^5–10^6 yr).
- **Sub-daily forcing.** Allow sub-daily time steps. Pomar's diel coupling (section 6 of the Pomar part) means CO2 from daytime calcification can be taken up by photosynthesis before it reaches the air, while night-time respiration and dissolution reverse the signs.

### Module 4: reef box model

- **Calcification term.** The CO2 consequence of calcification scales with *net* CaCO3 accumulation (calcification minus dissolution) times ψ, evaluated in the water that actually re-equilibrates. It does not scale with gross calcification. Zeebe's counterpump logic (p.146) shows that dissolution returning TA and DIC to the same water reverses the effect.
- **Shell burial.**
  - Do not credit buried CaCO3 carbon as atmospheric CO2 removal on project timescales. Calcification raises pCO2 on short timescales (p.146). Zeebe frames burial as an inventory removal pathway on million-year timescales (p.146). It is a net atmospheric sink only through the silicate-weathering pathway over 10^5–10^6 yr (Eq. 3, p.150).
  - Equally, do not use Zeebe's p.149 one-for-one balance between CO2 taken up in weathering and CO2 released in precipitation to set the short-term penalty. That is a steady-state geological mass balance. Use ψ.
- **Dissolving planted shell.** This adds alkalinity (ΔTA +2, ΔDIC +1 per mol) and raises CO2 uptake by about ψ per mol once the water equilibrates.
  - If the shell's original formation falls inside the accounting boundary, formation and dissolution roughly cancel. They do not cancel exactly, because ψ differs between the waters where shells form and where they dissolve.
  - The model must state where the shell came from and where its formation CO2 is booked, or it will double-count.
- **ψ in Monte Carlo runs.** Recompute ψ, and Ω for the relevant mineral, in every draw from the sampled T, S, TA and DIC. Do not use a fixed ψ.
  - ψ rises toward 1 as CO3 2− falls relative to HCO3−, that is, in poorly buffered, low-alkalinity or high-pCO2 water [DERIVED, section 4]. Such water is common in estuaries *(general knowledge, not from these papers)*.
  - Choose the mineral (calcite or aragonite) that the shell or substrate is actually made of. Cross-check with the mollusk-shell extraction key.

## 7. Caveats, disputes and weaknesses (Zeebe)

- **Scope.** The paper is about the global open ocean. Every worked number is at 15 °C, S 35 (12 °C, S 36 for the glacial case). Nothing is said about brackish constants, estuarine Ca anomalies or organic alkalinity.
- **The ~0.03 figure is the most misusable number in the two papers.**
  - It is a closed-system [CO2] change. It is not the CO2 flux to the air.
  - Proponents who cite it as the amount of CO2 calcification releases are wrong by about 20 times (ψ ≈ 0.6; [DERIVED]).
  - Critics who read Eq. (1) as 1 mol CO2 per mol CaCO3 are wrong in the other direction. Zeebe explicitly rejects that reading (p.146).
- **Two ways the text gets quoted out of context.**
  - p.146 says changes in carbonate-pump strength can change surface chemistry and lower atmospheric CO2 on timescales under about 10 kyr. This is about pump-strength changes redistributing TA and DIC vertically. It does not mean CaCO3 production lowers CO2: the same page says production raises it.
  - p.146 also says CaCO3 burial removes carbon from the ocean–atmosphere system. That is true of the carbon inventory on million-year timescales. It does not mean atmospheric CO2 removal on human timescales.
- **1:1 freshwater wording.** Easily implemented wrongly (section 4).
- **Unit conventions.** pCO2 is given in ppmv, and pH scales change between figures.
- **Constants for the worked examples are not stated.** Validation against them carries an unknown constant-set uncertainty. The citation year for Prieto & Millero (2001, GCA 66(14)) should be checked; the volume suggests 2002 (minor).
- **Figure 1 is schematic.** The contours are parallel straight lines (digitized slope 1.240 for every contour), and the organic-matter arrow's TA change (≈0.19 per DIC) is illustrative.
- **Measurability claim is dated.** The statement that only pCO2, pH, TCO2 and TA can be measured analytically reflects 2007 practice. Direct carbonate-ion measurement methods now exist *(general knowledge, not from these papers)*. The engine should still accept [CO3 2−] as an input.
- **Projections are single-model.** The LOSCAR runs (Figs. 3 and 6) carry no uncertainty bands. The 5,000 Pg C business-as-usual scenario is an upper-end emissions case.
- **Global scale of the counterpump statement.** The point that losing calcifiers would be a small negative feedback is a global-scale statement. A local reef's net effect also depends on organic-carbon processes, which are outside this paper.

---

# DOCUMENT 2 — Pomar et al. (2022)

## 1. Citation and summary

Pomar, L., Hallock, P., Mateu-Vicens, G. and Baceta, J.I. 2022. Why Do Bio-Carbonates Exist? *Journal of Marine Science and Engineering* 10(11): 1648. doi:10.3390/jmse10111648. Received 27 September 2022, accepted 21 October 2022, published 3 November 2022 (MDPI; CC BY 4.0).

This is a conceptual, hypothesis-proposing synthesis with no new data, no methods section and no calculations.
- **The hypothesis:** the Phosphate Extraction Mechanism (PEM).
  - By day, in warm, oligotrophic, alkaline, sunlit water, photosynthesis-coupled calcification splits bicarbonate into CO3 2− for the mineral and CO2 for photosynthesis.
  - Phosphate adsorbs onto the growing CaCO3.
  - At night, respiration lowers pH, partly dissolves the CaCO3 and desorbs the phosphate for the cells to take up.
- **Coverage:** Archaean to present, across cyanobacteria and stromatolites, ooids, whitings, *Halimeda*, coralline red algae and coccolithophores. It also offers explanations for the carbonate paradox: abundant carbonate accumulated in high-CO2 greenhouse periods, and reefs expanded in the Icehouse world.
- **Figures:** most are labelled as the first author's original interpretation. Fig. 8 (diel microelectrode profiles in Exuma Cays stromatolites, Bahamas) is adapted from Visscher et al. (2002).
- **Oysters:** the paper says nothing about bivalves or oysters.

## 2. Key claims and the evidence for each

1. **PEM** (abstract p.1 [PDF 2]; section 2 p.4 [PDF 5]; conclusions p.17 [PDF 18]): calcification improves access to scarce CO2 and phosphate. The evidence is conceptual, built from cited studies of CO2-concentrating mechanisms and of phosphate adsorption on calcite and aragonite (Millero et al. 2001 [60]; Kitano et al. 1978 [59]). No quantitative test is presented.
2. **Calcification is a long-term sink for CO2 but can be a short-term source** (p.9 [PDF 10]). The only evidence is a citation to Hallock (2015) [41]. See section 7: the long-term-sink part needs qualification.
3. **Calcification uses two bicarbonate ions:** one CO3 2− goes into the mineral and the other is released as CO2 (p.9 [PDF 10]; repeated p.16 [PDF 17]). Cited to Vecsei & Berger (2004) [56]. Qualitatively correct, quantitatively misleading (section 7).
4. **Photosynthetic uptake of CO2 or HCO3− lowers CO2, raises pH and can cause calcite oversaturation** (p.9).
5. **Phosphate** adsorbs onto and co-precipitates with calcite, and high dissolved phosphate inhibits calcite growth, possibly stopping it (p.9; [57]). Adsorption is multistep (p.9–10; [60]). Fig. 7 (p.10 [PDF 11]) adds that aragonite adsorbs and releases phosphate more readily than calcite, and that turbulence increases co-precipitation ([59]).
6. **Triggers of precipitation.** Modest rises in saturation can trigger CaCO3 or dolomite precipitation where Ca2+ and DIC are abundant. Listed causes: warming, lower hydrostatic pressure, evaporation, photosynthetic CO2 uptake, and microbial sulfate reduction (p.5 [PDF 6]). No stoichiometry is given.
7. **Abiotic precipitation is absent today.** Massive abiogenic carbonates are unknown in modern seas, even strongly oversaturated ones (p.5). Modern precipitation is biologically mediated.
8. **Buffering.** CaCO3 neutralizes acid by consuming H+ (CaCO3 + H+ → Ca2+ + HCO3−) (p.6 Fig. 3 caption [PDF 7]; p.16 [PDF 17]).
9. **Diel cycle.** Daytime photosynthesis dominates and raises pH and O2. At night respiration lowers pH and O2 and can partly dissolve CaCO3. Together with respiration, this gives an early-morning maximum in HCO3− (pp.16–17 [PDF 17–18]). Fig. 8 shows pH of 7.6–8.2 over a diel cycle in the top ~10 mm of a stromatolite (p.11 [PDF 12]).
10. **Calcareous macroalgae.** Calcification defends against herbivores. Added nitrogen and phosphate raise the productivity of fleshy algae but do not raise calcification rates of calcareous species ([77]; p.13 [PDF 14]). *Halimeda* calcifies by day; aragonite needles partly dissolve and recrystallize at night (p.13).
11. **Coccolithophores.** Intracellular CaCO3 precipitation from HCO3− releases an equimolar amount of H+, which must be removed (Fig. 12 [B], p.15 [PDF 16]). Coccolith production carries little nutrient cost (p.15).
12. **Rate matters.** Rapid CO2 rises cause carbonate-dissolution hiatuses of tens of kyr (Paleocene–Eocene), hundreds of kyr (Cretaceous–Paleocene) or millions of years (Permian–Triassic). Restoring alkalinity through weathering takes hundreds of thousands to millions of years (pp.16–17).
13. **Long-term decline.** Atmospheric CO2 and surface-ocean phosphate have both fallen by at least 1–2 orders of magnitude over Earth history (p.17 [PDF 18]).

## 3. Quantitative parameters

Pomar has no carbonate-system numbers. Model-relevant values come first; context values follow.

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Phosphate adsorption/desorption on CaCO3: fast step | minutes to a few hours (text); tens of minutes (Fig. 7) | time | depends on water chemistry and temperature | seawater lab study cited ([60], Millero et al. 2001). Conditions not given in Pomar | p.9–10 [PDF 10–11] | Section 8, 2nd paragraph; Fig. 7 |
| Phosphate adsorption: slow step | longer than one week (text) vs a few days (Fig. 7) | time | text and figure disagree | same | p.10 [PDF 11] | same |
| Adsorbed phosphate released from CaCO3 | up to 80 | % of adsorbed phosphate | — | over 1 day | p.10 [PDF 11] | Section 8; Fig. 7 |
| Phosphate left on CaCO3 after desorption | close to equilibrium adsorption | qualitative | — | — | p.10 | Section 8 |
| Aragonite vs calcite phosphate exchange | aragonite exchanges more readily | qualitative | Fig. 7 label repeats aragonite where calcite is meant | suspended minerals | p.10 Fig. 7 | Fig. 7 caption |
| High dissolved phosphate | inhibits calcite growth; can stop it completely | qualitative | — | [57] (Lake Veluwe study) | p.9 [PDF 10] | Section 8, 1st paragraph |
| Diel pH range in stromatolite surface | 7.6–8.2 [FIG] | pH (scale unstated) | contour reading | top ~10–12 mm, Exuma Cays, Bahamas. Highest pH (8.2) around 14:00 at 3–6 mm depth; 7.6–7.8 at night | p.11 Fig. 8 [PDF 12] | Fig. 8B |
| O2 maximum in stromatolite | 600 [FIG] (contours 0–600) | caption gives ppm; implausible, see caveats | — | daytime, top ~2 mm | p.11 Fig. 8A | Fig. 8A |
| HS− maximum in stromatolite | 300 [FIG] (contours 10–300) | caption gives ppm | — | night, below ~5 mm | p.11 Fig. 8A | Fig. 8A |
| Stromatolite surface temperature, diel | ~25 to ~30 [FIG] | °C | — | maximum mid-afternoon | p.11 Fig. 8C | Fig. 8C |
| Light at stromatolite surface, peak | ~2,000 [FIG] | µE m-2 s-1 | — | midday | p.11 Fig. 8C | Fig. 8C |
| Coccolithophore cytosol pH; seawater pH (schematic) | 7; 8.2 [FIG] | pH | schematic | *E. huxleyi*-type cell | p.15 Fig. 12 [PDF 16] | Fig. 12 labels |
| Coccolith production rate | up to 2 | coccoliths h-1 | — | [84] | p.15 [PDF 16] | Coccolithophore paragraph |
| *Halimeda* growth | up to 1 | segment day-1 branch-1 | — | warm, shallow marine | p.13 [PDF 14] | *Halimeda* paragraph |
| *Halimeda* crystal sizes | primary needles 1–5 µm [FIG]; night recrystallization < 1 µm; secondary needles 20 µm [FIG] | µm | — | utricle space | p.13–14 [PDF 14–15] | Fig. 10 |
| Whitings' share of Holocene lime mud | > 40 | % | presented as a possibility (estimate) | bank-top and peri-platform muds, western Great Bahama Bank ([73]) | p.13 [PDF 14] | Whitings paragraph |
| Carboxysome CO2 concentration factor | up to 1,000 | fold | — | cyanobacteria ([46]) | p.7 [PDF 8] | CCM section |
| Share of biomass carbon fixed via RuBisCO | > 90 | % | — | all domains ([45]) | p.6 [PDF 7] | RuBisCO paragraph |
| Present volcanic CO2 emission | ~6 x 10^8 | t CO2 yr-1 | — | [4] | p.1 [PDF 2] | Introduction |
| Present human CO2 emission | ~40 x 10^9 (about 40 billion) | t CO2 yr-1 | — | [5] (Global Carbon Budget 2021) | p.1 [PDF 2] | Introduction |
| Mauna Loa seasonal cycle | peak in May, low in November | — | — | record began March 1958; NOAA from May 1974 | p.1 [PDF 2] | Introduction |
| Fall in atmospheric CO2 and surface phosphate over Earth history | ≥ 1–2 | orders of magnitude | — | — | p.17 [PDF 18] | Conclusions |
| CO2 relative to present | ~100x (Hadean); ~10x (Cambrian) | — | — | [36] | p.5 [PDF 6] | Section 3 |
| CO2 when whitings began / when cyanobacterial CCMs were induced | 33 PAL (1400–1300 Ma) / 10 PAL | multiples of present atmospheric level | — | [30] | Fig. 2E, pp.3–4 [PDF 4–5] | Fig. 2E labels |
| Solar luminosity increase | ~30 | % over 4.5 Ga | — | [40] | p.5 | Section 3 |
| Oldest putative fossils; oldest stromatolites | ~3.77 Ga (possibly 4.29); 3.70 Ga (Isua, 1–4 cm tall) | Ga; cm | — | [18], [19] | p.1, p.5 | Abstract; Section 3 |
| Great Oxidation Event; Proterozoic oxygenated surface layer | ~2.4–2.1 Ga; to perhaps 200 m | Ga; m | — | — | p.8 [PDF 9] | Section 7 |
| Carbonate hiatuses after rapid acidification | tens of kyr (Paleocene–Eocene); hundreds of kyr (Cretaceous–Paleocene); millions of yr (Permian–Triassic) | yr | — | [94], [17] | p.16 [PDF 17] | Section 11 |
| Reef latitudinal expansion by the early Miocene | > 10 | ° N and S | — | [98] | p.17 [PDF 18] | Section 11 |
| Fig. 2E average-surface-temperature bounds | 20 (ice-free); 5 (ice-covered) | °C | — | [22] | p.4 caption [PDF 5] | Fig. 2 caption |
| Late Archaean ooid ages | 2.64 Ga (Ghaap Group); 2.72 Ga (Pilbara) | Ga | — | [66], [67] | p.12 [PDF 13] | Section 9 |
| Phosphorus abundance rank in the crust | 11th | — | — | — | p.7 [PDF 8] | Section 7 |

## 4. Equations and reaction stoichiometries (as written)

| Equation / definition as printed (transcribed or paraphrased) | Page | Assessment |
|---|---|---|
| CO2 + H2O ⇌ H2CO3 ⇌ HCO3− + H+ ⇌ CO3 2− + H+ + H+ (molecular cartoon) | p.6 Fig. 3 [PDF 7] | Correct, qualitative |
| CaCO3 + H+ → Ca2+ + HCO3− (CaCO3 dissolves by consuming H+) | p.6 Fig. 3 caption; p.16 [PDF 17] | Correct |
| Calcification takes 2 HCO3−: one CO3 2− into the mineral, the other released as CO2 (equivalent to Ca2+ + 2HCO3− → CaCO3 + CO2 + H2O) | p.9 [PDF 10]; p.16 | Balanced but **quantitatively misleading**. In seawater the dissolved CO2 rises by only ~0.03 per CaCO3 in a closed system (Zeebe p.146). The CO2 eventually lost to the air is ψ (~0.6 at Zeebe's Fig. 1 conditions [DERIVED]), not 1 |
| Ca2+ + HCO3− → CaCO3 + H+ (equimolar H+) | p.15 Fig. 12 [B] [PDF 16] | Correct. The H+ then converts HCO3− to CO2, or is pumped out or used (Fig. 12 [C]) |
| H2O + CO2 → O2 + CH2O (chloroplast, schematic) | p.15 Fig. 12 | Standard photosynthesis; no N or P terms, so no TA change is implied |
| **2SO2 + H2O → H2SO4 + 2H+** | p.16 [PDF 17] | **Wrong.** Unbalanced in S (2 vs 1), O (5 vs 4), H (2 vs 4) and charge (0 vs +2). Correct forms: SO2 + H2O ⇌ H2SO3 without oxidation, or 2SO2 + O2 + 2H2O → 2H2SO4 (→ 4H+ + 2SO4 2−) with oxidation. Not used by the simulator, but it shows the paper's stoichiometry was not checked |
| Carbonate alkalinity described as the concentrations of CO3 2− and HCO3− | p.5 [PDF 6] | **Imprecise.** Carbonate alkalinity is [HCO3−] + 2[CO3 2−]. The factor 2 matters because CaCO3 removes 2 TA per mol |
| Total alkalinity described as mainly CO3 2− and HCO3−, also including phosphate (written PO4 3−), borate, orthosilicate, sulfides and organic acids | p.5 | Qualitatively fine. Under the formal definition the phosphate terms are HPO4 2− + 2PO4 3− − H3PO4 relative to the proton reference level, not PO4 3− alone (general chemistry, not from these papers) |
| Alkalinity described as a solution's acid-neutralizing ability and equated with buffering capacity | p.5 | **Conflation.** TA (acid-neutralizing capacity, a conservative quantity) is not the same as buffer capacity (dpH/dacid, Revelle and Egleston factors). The engine should report these separately |
| N2 → NH4+ (cyanobacterial fixation) | p.11 [PDF 12] | Qualitative; no TA bookkeeping given |

## 5. Carbonate-system methods

None. Pomar reports no measurements, no equilibrium constants, no software (CO2SYS, seacarb or PyCO2SYS), no pH scale, no gas-exchange parameterization and no air–sea flux or CO2-release calculation. All carbonate chemistry in the paper is qualitative. Fig. 8's pH data come from microelectrodes in Visscher et al. (2002), and Pomar does not state their pH scale or calibration.

## 6. Guidance for the simulator modules (from Pomar)

- **Module 1:**
  - Include phosphate, silicate and sulfide in TA (consistent with Pomar's list and Zeebe's "minor compounds"), and treat organic alkalinity as an optional term.
  - Report "alkalinity" and "buffer capacity" as separate outputs (Pomar conflates them).
  - Phosphate adsorption onto CaCO3 is not part of CO2SYS-type equilibrium chemistry. If it is modelled, keep it in a separate nutrient module.
- **Module 2: presets.** Add these, each defined by user-set rates, not by Pomar numbers (Pomar gives none):
  - **"Photosynthesis + calcification (PEM-style)":** a combined vector, organic production P (−1 DIC, +rN TA per mol C) plus calcification G (−1 DIC, −2 TA per mol). At equilibrium the net CO2 uptake from the air is P·[1 + rN·(1+ψ)/2] − ψ·G [DERIVED, using (∂DIC/∂TA) at constant pCO2 = (1+ψ)/2]. The break-even ratio is G/P = [1 + rN·(1+ψ)/2]/ψ, which is about 1/ψ. When G/P is larger, the community is a net CO2 source at equilibrium even though it photosynthesizes.
  - **"Night respiration + partial dissolution".**
  - **"Evaporation / warming in a shallow pond":** Pomar p.6 says these favour precipitation. Evaporation scales TA and DIC up together; warming moves the isolines.
  - **"Sulfate reduction":** Pomar p.5 claims it can trigger precipitation but gives no stoichiometry. Provide variants with sulfide retained in solution, degassed, or buried as pyrite, and let the engine show whether Ω rises or falls. The result depends on the TA:DIC ratio of each variant relative to the local Ω isoline slope, so it is not automatic.
- **Module 3:**
  - Use diel forcing and sub-daily steps. Pomar's coupling means some calcification CO2 is used by photosynthesis before it can reach the air.
  - Fig. 8 shows how large boundary-layer pH swings can be (7.6–8.2 within ~1 cm), but these are porewater and microbial-mat values, not water-column defaults.
- **Module 4: macroalgae.**
  - Separate fleshy from calcified macroalgae. Calcified algae have their own G/P ratio, so their net CO2 effect needs ψ.
  - Nutrient enrichment raises fleshy-algal productivity but not calcification of calcareous algae ([77]; p.13). This is a qualitative rule for scenario design.
  - Shell surfaces can adsorb and release phosphate on daily cycles (pp.9–10). This is relevant to sediment and nutrient chemistry, not to the carbonate balance.
  - Pomar's PEM concerns *photosynthetic* calcifiers. *(General biology, not from these papers: oysters are heterotrophic and have no photosymbionts.)* So the offset in which calcification CO2 feeds photosynthesis does not happen inside an oyster. It can happen only through co-located primary producers.

## 7. Caveats, disputes and weaknesses (Pomar)

- **Evidence type.** This is a hypothesis paper. The PEM is not tested quantitatively, most figures are the first author's interpretation, and the review was fast (24 days from submission to acceptance; MDPI). Treat it as qualitative background only.
- **Carbonate precipitation described as a long-term CO2 sink** (p.9), and abiogenic carbonates described as long-term storage of atmospheric CO2 over geological time (p.6): both are true only when the Ca2+ and alkalinity come from silicate weathering, over 10^5–10^6 years (Zeebe Eq. 3, p.150). For carbonate-derived Ca2+, weathering plus burial is net zero (Zeebe p.149). Proponents of oyster carbon credits who cite Pomar's wording overreach.
- **Describing calcification as able to act as a short-term source** (p.9) understates the short-term effect. For seawater, calcification raises pCO2 and releases about ψ mol CO2 per mol once the water re-equilibrates (the counterpump; Zeebe p.146). Whether a *community* is a net source depends on concurrent organic production, the G/P ratio.
- **Describing the second bicarbonate as released as CO2** (pp.9, 16) implies 1:1 release. Zeebe calls this reading quantitatively incorrect. Critics who use the 1:1 figure overstate the CO2 penalty by about 1/ψ.
- **Chemistry errors:** the unbalanced SO2 equation (p.16), the missing factor 2 in carbonate alkalinity (p.5), and alkalinity equated with buffer capacity (p.5).
- **Fig. 7:** contains a label typo (aragonite compared with aragonite, where calcite is meant), and its slow-adsorption timescale (a few days) disagrees with the text (longer than one week).
- **Fig. 8 units:** the caption gives O2 and sulfide in ppm. 600 ppm O2 (600 mg L-1) is about two orders of magnitude above air saturation in warm seawater *(general chemistry)*, so the source units were probably µM. Check against Visscher et al. (2002) before using any value.
- **Reference metadata are unreliable.** Example: ref. [26] (Royer et al., GSA Today 14) is dated 2014 in Pomar, but Zeebe's reference list dates the same article to 2004. Other year/volume mismatches appear. Verify citations before reusing them.
- **No uncertainty or conditions** are given for any rate (phosphate kinetics, coccolith production, whiting share).

---

# CROSS-DOCUMENT NOTES (consistency, conflicts, neutrality)

- **Where the papers agree:**
  - Calcification produces CO2 or acidity in the short term (Zeebe's counterpump; Pomar p.9 and Fig. 12).
  - The *rate* of CO2 change controls whether carbonate chemistry is disrupted (Zeebe's acidification-event definition, p.157; Pomar's hiatus argument, p.16).
  - High-CO2 periods can have favourable Ω and abundant carbonate. Zeebe explains this through the regulation of Ω and its decoupling from pH (pp.145, 155–157). Pomar explains it through biology and rate (p.16). The explanations are complementary.
- **Where they conflict:** Pomar's unqualified long-term-sink wording against Zeebe's net-zero carbonate weathering–burial cycle (p.149). The resolution depends on the Ca2+ source and the timescale (Zeebe Eqs. 2 and 3).
- **Neutral reading for the oyster debate, from these two papers only.** Each side has a statement it can defend and a statement that overreaches.

| Side | Defensible statement | Overreach to avoid |
|---|---|---|
| Critics | Shell formation is a CO2 source on human timescales | (a) Using 1 mol CO2 per mol CaCO3 instead of ψ. (b) Using gross calcification instead of net accumulation. (c) Assuming the release happens immediately and locally rather than over the equilibration time τ and possibly downstream |
| Proponents | Burial removes carbon from the ocean–atmosphere inventory on geological timescales | (a) Treating that as atmospheric CO2 removal on project timescales. (b) Citing Zeebe's 0.03 as the CO2 release ratio. (c) Citing Pomar's long-term-sink wording without the silicate-weathering qualification |

- **Gaps the simulator must fill from other sources** (other extraction keys or the primary constants literature):
  - ψ values and their T, S and pCO2 dependence (Frankignoulle et al. 1994);
  - Revelle and Egleston buffer factors;
  - K1K2, KSO4, KF and total-boron choices;
  - Ksp and its pressure correction;
  - gas-transfer velocity;
  - estuarine [Ca2+] and organic alkalinity;
  - the N:C of organic-matter vectors.
