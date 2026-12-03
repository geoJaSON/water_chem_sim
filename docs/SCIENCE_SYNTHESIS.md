# Science synthesis for the water-chemistry simulator (design spec)

**Status:** design-ready synthesis, 2026-12-02. **Purpose:** single reference for building and validating modules 1–4 (chemistry engine, process lab, time and exchange, reef box model). **Stance:** neutral. The tool exists to test claims on both sides of the "are oyster reefs or bivalves a net CO₂ sink?" debate. Where a statement cuts toward one side, that is said explicitly, and overreach on both sides is flagged.

**Inputs used**
- Eight extraction files in `scratchpad/extraction/` (tomasetti, critique, bivalve_debate, reef_carbon, cdr_mrv, chem_fundamentals, biomineralization, ecosystem), all read in full.
- The team's four position documents in `scratchpad/text/` (treated as context, not authority).
- Spot checks of original text files (Fodrie Fig. 3 caption and Methods; Tomasetti §2.5; Waldbusser allometry and dissolution text; Halloran, Hooper and Pernet timescale wording).
- **Independent recomputation in this synthesis** with seacarb 3.4.3 under R 4.5.0. The scripts are:
  - `C:\Users\jason\AppData\Local\Temp\claude\6eaa4b37fb6eb092\023a40c4-8e5d-4ab7-8a10-f276a9ea584e\scratchpad\synth\verify_synth.R`
  - `C:\Users\jason\AppData\Local\Temp\claude\6eaa4b37fb6eb092\023a40c4-8e5d-4ab7-8a10-f276a9ea584e\scratchpad\synth\verify_synth2.R`
  - `C:\Users\jason\AppData\Local\Temp\claude\6eaa4b37fb6eb092\023a40c4-8e5d-4ab7-8a10-f276a9ea584e\scratchpad\synth\verify_synth3.R`
  - PyCO2SYS is not installed on this machine and was not downloaded. All [C] values should be re-run in PyCO2SYS before they are frozen as test fixtures.

---

## 0. Conventions

### 0.1 Source keys (used in every citation)

| Key | Document | Page convention |
|---|---|---|
| T23 | Tomasetti et al. 2023, *Global Change Biology* 29:6572–6590 | `p.N (65xx)` = PDF page N (journal page) |
| T23-SI | Tomasetti et al. 2023 Supporting Information | SI PDF page |
| CRIT | Team critique of Tomasetti et al. 2023 (HTML, Oct 2026) | `Lnnn` = line in the text extraction; `Gx-y` = claim ID in its verification log |
| PER | Pernet et al. 2025, *Rev. Aquaculture* 17:e12954 | PDF page = journal "N of M" |
| HE25 | He, Zhu & Yan 2025, *Rev. Aquaculture* 17:e70001 (letter) | PDF page |
| CHEN | Chen et al. 2025, *PNAS* 122:e2504004122 | PDF page |
| FOD | Fodrie et al. 2017, *Proc. R. Soc. B* 284:20170891 | article page = PDF page |
| WAL | Waldbusser, Powell & Mann 2013, *Ecology* 94:895–903 | `p.899 [6]` = journal page [PDF page] |
| PL03 | Peterson & Lipcius 2003, *MEPS* 264:297–307 | journal page [PDF page] |
| HAL | Halloran et al. 2025, *Frontiers in Climate* 7:1487138 | PDF page |
| HOO | Hooper et al. 2025, *Frontiers in Climate* 7:1528951 | PDF page |
| SHA | Sharifian et al. 2022, *Chem. Eng. J.* 438:135326 | PDF page |
| ZEE | Zeebe 2012, *Annu. Rev. Earth Planet. Sci.* 40:141–165 | `p.146 [6]` = journal page [PDF page] |
| POM | Pomar et al. 2022, *J. Mar. Sci. Eng.* 10:1648 | printed page [PDF page] |
| MAR | Marin, Le Roy & Marie 2012, *Front. Biosci.* S4:1099–1125 | `p.14 [j.1111]` = PDF page [journal page] |
| UNZ | Unzueta-Martínez et al. 2026, *PNAS* 123:e2521539123 | PDF page |
| MOO | Moore et al. 2023, *J. Fish. Res.* 7:132 | PDF page |
| HES | Hessen et al. 2004, *Ecology* 85:1179–1192 | journal page [PDF page] |
| HE24 | He et al. 2024, *Sci. Total Environ.* 951:175699 (file "Ne et al.") | PDF page |
| DIAS | Dias et al. 2023, *Food Webs* 35:e00282 | PDF page |
| TW1 | Team write-up `Write_up_10_8_2026.txt` | section heading or line |
| TW2 | Team write-up `Seawater_Carbonate_Chem_Writeup_10_26_2026_for_Jason.txt` | item number |
| TW3 | Team note `Minor_Point.txt` | — |
| TW4 | Team table `Tomasetti_Write_up_10_22_2026.txt` | — |
| ext:xxx §y | Extraction file `scratchpad/extraction/xxx.md`, section y | — |

### 0.2 Provenance tags

| Tag | Meaning |
|---|---|
| [P] | Printed in the source (text, table or equation). Untagged numbers with a page citation are [P]. |
| [F] | Read from a figure; approximate. |
| [R] | Raw data archived by the authors (e.g. FOD's Dryad workbook doi:10.5061/dryad.7nd95); exact. |
| [D] | Derived by an extractor from printed numbers; the extraction file shows the working. |
| [C] | Computed in **this synthesis** with seacarb 3.4.3 (scripts above). Not a published value. |
| [S] | Standard stoichiometry from element and charge balance. It is **not printed in the corpus**; cross-check against Wolf-Gladrow et al. 2007 before coding. |
| [A] | An assumption, stated as such. |
| MISSING | No source in the corpus. The simulator must take it as an explicit user input. |

**Evidence status** (Section C): **WS** = well supported (two or more independent sources, or a direct measurement with stated uncertainty); **SS** = single study, or secondary or analog; **MA** = missing, needs an explicit assumption.

### 0.3 Sign and unit conventions

- **Process vectors** are written (ΔTA, ΔDIC) in µmol kg⁻¹ per µmol kg⁻¹ of reaction.
  - Some sources write (ΔDIC, ΔTA) (ZEE p.145 [5]; ext:chem_fundamentals). This document always puts TA first.
  - A "2:1" ratio means ΔTA:ΔDIC = 2:1.
- **Anomalies:** Δ = reef − control, the T23 convention (T23 p.5 (6576)). TW4 uses control − reef. Standardise on reef − control.
- **Air–sea flux:** F_out > 0 means CO₂ leaves the water (a source to the atmosphere). Chen uses negative = invasion (ext:bivalve_debate preamble). He 2024 uses + = sea-to-air (HE24 p.2–3).
- **Concentration units:** per kg of seawater. TA and DIC are conservative only on a per-kg basis (ZEE p.143 [3]).
- **Gas units:** pCO₂ (µatm), fCO₂ (µatm) and xCO₂ (ppm, dry air) are different quantities and must be kept separate (ZEE p.143 [3]; ext:chem_fundamentals §5).
- **pH:** every value carries a scale (total, SWS, free or NBS). Never difference values across scales (ext:tomasetti A6 M1.5).

---

## Executive summary (neutral)

1. **The external seawater vector of calcification is (−2, −1) per mol CaCO₃, whatever the internal mechanism.**
   - Carbon source, carbonic anhydrase, calcifying-fluid regulation, urease and microbes do not change it (mass and charge balance: PER p.12–13 App. B; ext:biomineralization §0). The proton routes Marin lists (MAR p.14 [j.1111]) are internal steps.
   - Internal regulation changes the *rate and timing* of precipitation, not the per-mol external vector.
2. **What calcification sends to the atmosphere is ψ, not 1 and not 0.03.**
   - ψ is the CO₂ released per CaCO₃ once the water returns to the same pCO₂. ψ = 2β − 1, where β = (∂DIC/∂TA) at constant pCO₂.
   - Computed here [C]:
     - 0.68 for Shinnecock control-mean water at 420 µatm and 25 °C;
     - 0.82 for the same water at 5 °C;
     - 0.71 for Pernet's reference water (PER p.12 prints 0.71);
     - 0.70 for Hooper's L4 water.
   - Zeebe's 0.03 (ZEE p.146 [6]) is a *closed-system* rise in [CO₂] before any gas exchange. It is about 20× smaller than ψ ([C] 0.0301 vs ψ 0.631 at the same state).
   - The team write-up TW1 §1.1.4 cites the 0.03 figure. Critics who use 1 mol CO₂ per mol CaCO₃ overstate the release by about 1/ψ.
3. **ψ is a committed, equilibrium quantity, realised downstream over weeks to months.**
   - Linearised e-folding time [C]: τ_CO₂ ≈ (h/k)·DIC/(RF·[CO₂*]). This gives about 24–60 days for a 2 m column at k = 2–5 cm h⁻¹ in Shinnecock-type water near 420 µatm.
   - Sources give: weeks to years (PER p.4); several months to years (HAL p.2; HOO p.2).
   - Water that flushes before equilibrating carries its ψ debt or credit out of the box (HAL p.5). For a well-mixed box the realised fraction is τ_res/(τ_res + τ_eq).
   - This applies symmetrically to calcification release and to any claimed uptake.
4. **The "2:1 → 1:1" question (TW3) has a mass-balance answer** (Section F2).
   - The pCO₂-neutral slope is s = 1/β: 1.194 at Shinnecock-mean, 420 µatm, 25.3 °C [C]; not 1.
   - Committed fluxes are additive. A net vector shallower than s does lower pCO₂.
   - Per mol CaCO₃, offsetting calcification at that state needs one of the following, each permanent and additional to the no-reef counterfactual [C]:
     - ≥0.68 mol organic C kept out of the water (0.60 if nitrate-fuelled, 0.77 if ammonium-fuelled);
     - ≥0.40 mol S buried as pyrite;
     - ≥0.81 mol external NO₃⁻ denitrified.
   - Internal physiological regulation contributes nothing to this budget.
5. **Electrochemical precipitation vs oyster calcification** (Section F3).
   - Whole-system, both are (−2p, −p) **unless the acid stream is permanently isolated** from the ocean–atmosphere system (HAL p.4).
   - An oyster has no isolated acid stream. Marin's proton routes are internal steps (MAR p.14 [j.1111]), and none stores the acid permanently, so at steady state it ends in the surrounding water (a mass-balance inference, F6; Marin does not state it).
   - So oyster calcification is the "acid returned" case: a CO₂ source of ψ per mol.
6. **The only reef carbon budget in the corpus (FOD) is a burial-accounting model with fixed ψ = 0.6**, not a chemistry measurement (FOD p.3).
   - Its subtidal and saltmarsh-fringing "95% CI" printed intervals include zero (FOD p.5). Those intervals are about mean ± 2 SD of individual reefs [C; ext:reef_carbon A3c].
   - A t-based CI of the *mean* includes zero for subtidal reefs (−2.7 to +0.7) and excludes it for fringing reefs (−2.2 to −0.4) [C].
   - About 40% of the fringing-reef "sink" is the ψ credit for losing planted cultch (ext:reef_carbon A3c).
7. **The only direct reef chemistry dataset (T23) shows summer reef water with lower TA, pH and Ω and higher pCO₂ than control** (T23 p.10–11). Attribution and magnitude are disputed (ext:critique §2 K2–K5).
   - The mean anomaly (ΔTA −30.4, ΔDIC −11.2 µmol kg⁻¹; ext:tomasetti A3.7 [D]) has a ratio of 2.7, steeper than s. It indicates calcification plus net respiration, both raising pCO₂. The samples are biased toward night and early morning (6 of 9 events at 02:30–08:30 EDT) and toward summer.
   - The paper measured no fluxes, burial or nutrients.
8. **Most reef box-model rates are MISSING from the corpus** (Section C): biodeposition, burial efficiency, remineralisation pathway split, denitrification, sulfate reduction, pyrite burial, dissolution kinetics versus Ω, macroalgal NPP and C:N:P, excretion, winter T and S, residence time, wind and k.
   - The simulator must take these as explicit uncertain inputs and report which ones flip the sign of the result.

---

## A. Process stoichiometry registry

### A0. Bookkeeping rules

- **TA definition:** Dickson's definition, with changes computed by *explicit-conservative* bookkeeping (Wolf-Gladrow et al. 2007, cited in the corpus by T23 p.13 (6584) and PER ref. 102):

  ΔTA = 2ΔCa²⁺ + ΔNH₄ᵀ − ΔNO₃⁻ − ΔPO₄ᵀ − 2ΔSO₄ᵀ (+ other conservative ions)

  Total sulfide and DIC do **not** appear (ext:ecosystem §A6; ext:biomineralization conventions).
- **Organic-matter compositions offered:**
  - **C-only** (CH₂O): ZEE Fig. 1 p.145; PER Eq. 4 p.2. Use for DOC exudation (HES p.1187 [9]).
  - **Redfield** (CH₂O)₁₀₆(NH₃)₁₆(H₃PO₄), i.e. 106 C : 16 N : 1 P (HES p.1187 [9]; T23 p.5 (6576)). Redfield is "convenient but not physiologically mandated" (HES p.1187–1188 [9–10]).
  - **User C:N:P presets:** algal C:P about 110–190 at elevated CO₂ (HES p.1186 [8] Fig. 7 [F]); estuarine POM C:N 8.6–9.8, marine phytoplankton about 7, terrestrial >10 (DIAS p.5–6); wood C:N >300 as an extreme (HES p.1184 [6]).
  - **Macroalgal C:N:P is MISSING.** T23 p.5 cites Atkinson & Smith (1983) without printing the ratios.
- **Corrections the engine must carry:**
  - T23 printed +18 and −14 TA per 106 C for production on NO₃⁻ and NH₄⁺. Correct values are **+17 and −15**, because phosphate uptake counts +1 (ext:tomasetti A4 E2–E3; ext:critique E20; ext:bivalve_debate C4).
  - CHEN p.7 applies +0.16 per C (nitrate) even though the only N added was NH₄Cl (CHEN p.6). That biases its NCC by about 0.15 × NCP (ext:bivalve_debate C4).

### A1. Registry (per mol of the stated basis; Δ in the water; ΔO₂ > 0 = produced)

ΔSi is 0 for every row. No reaction here involves silicate; Si(OH)₄ is a zero-level species, so diatom Si uptake would change Si but not TA. The diatom Si:C ratio is MISSING.

| # | Process: reaction (organic matter assumed) | Basis | ΔTA | ΔDIC | ΔNO₃ | ΔNH₄ | ΔPO₄ | ΔSi | ΔO₂ | ΔCa | ΔSO₄ | ΔH₂S | Source / tag | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P1 | **CaCO₃ precipitation** (shell building): Ca²⁺ + 2HCO₃⁻ → CaCO₃ + CO₂ + H₂O, ≡ Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺ | mol CaCO₃ | −2 | −1 | 0 | 0 | 0 | 0 | 0 | −1 | 0 | 0 | ZEE p.146 [6] Eq. 1; PER p.2 Eq. 5; MAR p.14 [j.1111]; WAL p.896 [3]; SHA p.2 Eq. 3; MOO p.2, p.6; T23 p.5 (printed "Ca⁺", a typo) | **WS.** Invariant to internal pathway (unit test E17). Use Ω_calcite for adult oyster shell (MAR p.6–7; T23 p.5) and Ω_aragonite for larvae (MAR p.11). Atmospheric consequence = +ψ (A2). Do not auto-trigger at Ω = 1 (ZEE p.144; POM p.5). |
| P2 | **CaCO₃ dissolution** (shell taphonomy, planted shell, carbonate OAE): reverse of P1 | mol CaCO₃ | +2 | +1 | 0 | 0 | 0 | 0 | 0 | +1 | 0 | 0 | ZEE p.145 [5]; WAL p.896 [3]; MOO p.7 (Reaction 2); PER p.7 | **WS.** "Regeneration" of TA removed earlier in the same system is not new alkalinity (WAL p.896; ext:reef_carbon B7). Atmospheric consequence = −ψ. |
| P3 | **Photosynthesis on nitrate** (Redfield): 106CO₂ + 16NO₃⁻ + HPO₄²⁻ + 122H₂O + 18H⁺ → C₁₀₆H₂₆₃O₁₁₀N₁₆P + 138O₂ | 106 mol C | +17 | −106 | −16 | 0 | −1 | 0 | +138 | 0 | 0 | 0 | CHEN p.6 Fig. 4 (balance checked: ext:bivalve_debate C4); T23 p.5 Eq. E2 (printed TA +18; wrong) | **WS** (with correction). ΔTA/ΔDIC = −0.160; PQ = 1.30. |
| P4 | **Photosynthesis on ammonium** (Redfield): 106CO₂ + 16NH₄⁺ + HPO₄²⁻ + 106H₂O → C₁₀₆H₂₆₃O₁₁₀N₁₆P + 106O₂ + 14H⁺ | 106 mol C | −15 | −106 | 0 | −16 | −1 | 0 | +106 | 0 | 0 | 0 | CHEN p.6 Fig. 4; T23 p.5 Eq. E3 (printed −14; wrong) | **WS** (with correction). Slope +0.142. Default N source for CHEN mesocosms (NH₄Cl fertiliser, CHEN p.6). |
| P5 | **Aerobic respiration releasing NH₄⁺** (ammonification included): reverse of P4 | 106 mol C | +15 | +106 | 0 | +16 | +1 | 0 | −106 | 0 | 0 | 0 | ext:tomasetti A4; ext:ecosystem §A6 [D] | Default heterotrophic remineralisation. |
| P6 | **Aerobic respiration + full nitrification**: reverse of P3 | 106 mol C | −17 | +106 | +16 | 0 | +1 | 0 | −138 | 0 | 0 | 0 | ext:tomasetti A4; ext:ecosystem §A6 [D] | — |
| P7 | **C-only production / respiration**: CO₂ + H₂O ⇌ CH₂O + O₂ | mol C | 0 | ∓1 | 0 | 0 | 0 | 0 | ±1 | 0 | 0 | 0 | ZEE p.145 [5] (TA "slightly" changed via nitrate); PER p.2 Eq. 4 | TA-neutral limit, as used implicitly by FOD (E5, ext:reef_carbon A4). Use for DOC exudates (HES p.1187 [9]). |
| P8 | **Ammonification** (organic N → NH₄⁺; carbon handled by P7) | mol N | +1 | 0 | 0 | +1 | 0 | 0 | 0 | 0 | 0 | 0 | [S]; ext:biomineralization P4 | — |
| P9 | **Nitrification**: NH₄⁺ + 2O₂ → NO₃⁻ + 2H⁺ + H₂O | mol N | −2 | 0 | +1 | −1 | 0 | 0 | −2 | 0 | 0 | 0 | CHEN p.6 Fig. 4; T23 p.13 (6584); CRIT G5a-12 | **WS.** |
| P10 | **Denitrification** (CH₂O donor): 5CH₂O + 4NO₃⁻ + 4H⁺ → 2N₂ + 5CO₂ + 7H₂O | mol NO₃⁻ | +1 | +1.25 | −1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | T23 p.13 (+1 TA per NO₃⁻, citing Wolf-Gladrow 2007); TW1 §1.1.5 (+1 TA; 5 CO₂ per 4 NO₃⁻); ext:biomineralization P6 [S] | **WS.** N₂ leaves the TA system. |
| P10b | **Denitrification of Redfield OM**: (CH₂O)₁₀₆(NH₃)₁₆(H₃PO₄) + 84.8HNO₃ → 106CO₂ + 42.4N₂ + 16NH₃ + H₃PO₄ + 148.4H₂O | 106 mol C | +99.8 | +106 | −84.8 | +16 | +1 | 0 | 0 | 0 | 0 | 0 | [S] (84.8 = 424 e⁻ / 5) | Not printed in the corpus. |
| P11 | **Coupled nitrification–denitrification** | mol N | −1 starting from NH₄⁺; **0** starting from organic N | +1.25 per N (CH₂O donor) | 0 | −1 from NH₄⁺ | 0 | 0 | −2 | 0 | 0 | 0 | T23 p.13 (−1 TA per N for the NH₄⁺ → N₂ step); ext:tomasetti E10; ext:biomineralization P6 | The organic-N chain is P8 (+1) + P9 (−2) + P10 (+1) = 0. A TA gain needs nitrate from **outside** the accounting boundary. |
| P12 | **DNRA**: NO₃⁻ + 2CH₂O + 2H⁺ → NH₄⁺ + 2CO₂ + H₂O | mol N | +2 | +2 | −1 | +1 | 0 | 0 | 0 | 0 | 0 | 0 | [S]; pathway named by UNZ p.4–6 (KEGG M00530) | Retained only while N stays as NH₄⁺. |
| P13 | **Sulfate reduction, sulfide retained in solution or degassed**: 2CH₂O + SO₄²⁻ → H₂S + 2HCO₃⁻ | mol S | +2 | +2 | 0 | 0 | 0 | 0 | 0 | 0 | −1 | +1 | [S]; ext:biomineralization P8 | Per 106 C of Redfield OM: ΔTA +121, ΔNH₄ +16, ΔPO₄ +1, ΔSO₄ −53, ΔH₂S +53 [S]. UNZ shows only *assimilatory* sulfate reduction (ext:biomineralization B4). |
| P14 | **Sulfide reoxidation**: H₂S + 2O₂ → SO₄²⁻ + 2H⁺ | mol S | −2 | 0 | 0 | 0 | 0 | 0 | −2 | 0 | +1 | −1 | [S]; ext:biomineralization P9 | P13 + P14 = aerobic respiration (TA-neutral). |
| P15 | **Sulfate reduction + pyrite burial**: 15CH₂O + 8SO₄²⁻ + 2Fe₂O₃ + 16H⁺ → 4FeS₂ + 15CO₂ + 23H₂O | mol S buried | +2 | +1.875 | 0 | 0 | 0 | 0 | 0 | 0 | −1 | 0 | [S]; ext:biomineralization P10 (elements and charge checked) | ΔTA/ΔDIC = 1.067 per C. Permanent only while FeS₂ stays buried. Re-oxidation of re-exposed pyrite (FeS₂ + 15/4 O₂ + 7/2 H₂O → Fe(OH)₃ + 2SO₄²⁻ + 4H⁺; per S −2 TA, +1 SO₄²⁻, 0 DIC, −1.875 O₂ [S]) reverses the TA gain but not the respired DIC, leaving the aerobic-respiration vector. |
| P16 | **Sulfate reduction + FeS burial**: 9CH₂O + 4SO₄²⁻ + 4FeOOH + 8H⁺ → 4FeS + 9CO₂ + 15H₂O | mol S buried | +2 | +2.25 | 0 | 0 | 0 | 0 | 0 | 0 | −1 | 0 | [S] (balanced in this synthesis; not in the corpus) | Re-oxidation of re-exposed FeS (4FeS + 9O₂ + 10H₂O → 4Fe(OH)₃ + 4SO₄²⁻ + 8H⁺; per S −2 TA, +1 SO₄²⁻, 0 DIC, −2.25 O₂ [S]) has the water vector of P14 with more O₂; it reverses the TA gain but not the respired DIC. Exposure risk is a user parameter. |
| P17 | **Oyster NH₄⁺ excretion** (catabolism of organic N) | mol N | +1 | 0 (carbon via P7 at the catabolic C:N) | 0 | +1 | 0 | 0 | 0 | 0 | 0 | 0 | [S]; ext:biomineralization P4; PER p.7 | **The excretion rate and O:N are MISSING.** The atmospheric effect is counterfactual-dependent (F, claim F10). |
| P18 | **Urea hydrolysis** (urease): CO(NH₂)₂ + H₂O → 2NH₃ + CO₂ | mol urea | +2 | +1 | 0 | +2 | 0 | 0 | 0 | 0 | 0 | 0 | [S]; MAR p.14 [j.1111] names urease | If the urea came from the animal's own N, synthesis (−2, −1) cancels it; the net is P17. It is not extra alkalinity (ext:biomineralization P11). |
| P19 | **Air–sea CO₂ exchange** (also lab CO₂ bubbling) | mol CO₂ | 0 | ±1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | ZEE p.145 [5]; PER p.3 Fig. 1; UNZ p.8 | **WS.** Ocean acidification is this vector: TA does not change (ext:biomineralization C7 E10). |
| P20 | **Alkalinity addition (OAE)**: hydroxide OH⁻; or carbonate = P2 | mol OH⁻ | +1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | HAL p.2–4; SHA p.2 Eqs. 1–2; HOO p.7 Table 3 | Hooper Table 3 lists HCO₃⁻ "↑" for unequilibrated OAE. That is wrong for hydroxide feedstocks; HCO₃⁻ falls (ext:cdr_mrv B4). |
| P21 | **Electrochemical DIC removal (DOCCS)**: acid (−a, 0) → strip (0, −c) → base (+a, 0) | mol C removed | 0 | −1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | HAL p.4–5; HOO p.5 Fig. 3; HOO p.4 Table 1 | 90% removal of L4 water removes 1886.2 µmol kg⁻¹ (HOO p.4; [C]). |
| P22 | **Base-assisted (electrochemically induced) carbonate precipitation**, after Sharifian | per L of each stream | base stream x − 2p; acid stream −x; whole system −2p | base −p; acid 0 (−c if stripped); whole system −p | 0 | 0 | 0 | 0 | 0 | −p (base) | 0 | 0 | SHA p.2–3 Eqs. 1–4; cases in ext:cdr_mrv C6 [D] | **Whole system with the acid returned = P1.** Presets x/p (mM): 4.28/1.66, 3.42/1.82, 2.28/1.39, 2.28/1.59 (cases 1–4). |
| P23 | **Mg(OH)₂ (brucite) precipitation** | mol Mg(OH)₂ | −2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | ext:cdr_mrv D3; HOO p.4; SHA p.3 Fig. 2 [F] | Relevant above pH about 9.6 (SHA Fig. 2 [F]; HOO p.4). |
| P24 | **Mixing** (river / ocean / plume): C_mix = (C_A + DF·C_B)/(1 + DF), by mass, for S, TA, DIC and nutrients | — | linear | linear | linear | linear | linear | linear | linear | linear | linear | linear | HOO p.6 Table 2; ZEE p.143 [3]; WAL p.898 | Recompute pH, pCO₂ and Ω after mixing (they are not conservative). |
| P25 | **Dilution / evaporation**: scale all conservative quantities by the same factor | — | ×f | ×f | ×f | ×f | ×f | ×f | — | ×f | ×f | ×f | ZEE p.146 [6] ("1:1" wording) | Implement as proportional scaling (ext:chem_fundamentals §4). Rivers carry non-zero TA, so prefer P24. |
| P26 | **Temperature change** | — | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | ZEE p.143 [3], p.146 [6] | The state point stays fixed and the isolines move. |
| P27 | **Macroalgal production** (non-Redfield) | mol C | r_N(+1 if NO₃⁻, −1 if NH₄⁺) + r_P | −1 | −r_N (if NO₃⁻) | −r_N (if NH₄⁺) | −r_P | 0 | +PQ | 0 | 0 | 0 | form [S]; PQ about 1.0–1.4 for *Ulva*-dominated communities (CRIT G5b-5, L583) | **r_N, r_P and NPP are MISSING** (T23 p.5 cites Atkinson & Smith 1983 without values). Respiration is the reverse. |
| P28 | **Organic-C burial** | mol C | (no change at burial) | (no change at burial) | — | — | — | — | — | — | — | — | FOD p.3 (E5); ext:reef_carbon D1 | The atmospheric effect is production with no matching remineralisation; book it as P3, P4 or P7 not reversed. |

**Information-only items: these must never move a state on the TA–DIC chart.**
- Carbonic anhydrase (P14 of ext:biomineralization; MAR p.14–15; MOO p.8).
- The calcifying-fluid proton routes: H⁺-ATPase, CA → CO₂, NH₃ (MAR p.14 [j.1111]).
- The "metabolic carbon in shell" fraction:
  - typically <10%, up to 37%, and 45–61% in clams after multigenerational acidification (PER p.4);
  - 10–30% (WAL p.896 [3]).

  These change provenance and isotopes, not the external vector (PER p.12–13 App. B).
- Phosphate adsorption on CaCO₃ (POM p.9–10 [10–11]) belongs in a nutrient module, not the carbonate balance.

### A2. Atmospheric consequence of each vector (committed flux at full re-equilibration)

**Formula** [C; derived independently in ext:biomineralization §0, ext:cdr_mrv D1, ext:reef_carbon A4 and ext:chem_fundamentals §4]:

F_out = ΔDIC − β·ΔTA, with β = (∂DIC/∂TA) at constant pCO₂, T and S.

- For P1, F_out = ψ = 2β − 1. The pCO₂-isoline slope in TA–DIC space is s = 1/β (ext:bivalve_debate D2).
- **β must be evaluated at the state where the water actually re-equilibrates:** atmospheric pCO₂ and the temperature at equilibration. The in-situ state is not the relevant one (ext:critique §6 M1).
- For perturbations of 100 µmol kg⁻¹ or more, re-solve the carbonate system at the target pCO₂ instead of using the linear form.

| Vector (per unit as in A1) | Shinnecock SC-mean, 420 µatm, 25.3 °C, S 28.8, T23-CO2SYS-M10 preset (β 0.838; s 1.194; ψ 0.676) [C] | Pernet App. A water, 15 °C, S 35, seacarb defaults (β 0.854; s 1.171; ψ 0.708) [C] | Sensitivity only: SC 9/10 in situ, 2403 µatm, 22.2 °C (β 0.962; ψ 0.925) [C] |
|---|---|---|---|
| P1 CaCO₃ precipitation, per CaCO₃ | **+0.676** (source) | +0.708 | +0.925 |
| A 1:1 net vector (−1, −1) | −0.162 (sink) | −0.146 | −0.038 |
| P3 production on NO₃⁻, per C (if C kept out of the water) | −1.134 | −1.137 | −1.154 |
| P4 production on NH₄⁺, per C | −0.881 | −0.879 | −0.864 |
| P5 respiration → NH₄⁺, per C | +0.881 | +0.879 | +0.864 |
| P9 nitrification, per N | +1.676 | +1.708 | +1.925 |
| P10 denitrification (CH₂O), per N | +0.412 | +0.396 | +0.288 |
| P13 SR with sulfide kept, per S | +0.324 | +0.292 | +0.075 |
| P15 SR + pyrite, per S | +0.199 | +0.167 | −0.050 |
| P16 SR + FeS, per S | +0.574 | +0.542 | +0.325 |
| P17 NH₄⁺ excretion, per N | −0.838 | −0.854 | −0.962 |
| P20 OH⁻ addition, per OH | −0.838 | −0.854 | −0.962 |
| P21 DIC removal, per C | −1.000 | −1.000 | −1.000 |

The Shinnecock and in-situ columns use `verify_synth3.R`. With seacarb's *native* total-scale "m10" fit instead of the CO2SYS-style SWS implementation, the Shinnecock state gives β 0.8395 and ψ 0.679: a 0.003 difference that illustrates H27.

**How to read it**
- Anaerobic pathways (P10, P13, P15, P16) still *release* CO₂ in absolute terms, because they oxidise organic carbon.
- Their benefit exists only *relative to* the counterfactual aerobic remineralisation of the same organic matter:
  - +2β per S buried (P15/P16 vs aerobic oxidation of the same CH₂O, P7);
  - +β per external NO₃⁻ denitrified (P10b vs P5, both Redfield).
- The third column is **not** the atmospheric answer. It shows that β → 1 in high-pCO₂ estuarine water, which is why in-situ ψ (0.67–0.93 for T23 Table 5; [C], ext:critique §5) exceeds ψ at atmospheric pCO₂ (0.66–0.71 for the same waters; ext:critique §5).

### A3. Implementation rules for Module 2

1. **Track species explicitly** (NH₄⁺, NO₃⁻, PO₄, SO₄²⁻, total sulfide, Ca²⁺, O₂, and buried FeS₂/FeS), so that N and S cycles close automatically.
   - Excretion → nitrification → denitrification must give 0 TA per N from organic N (unit test E17).
   - Sulfate reduction → reoxidation must give the aerobic vector (ext:biomineralization D2).
2. **Show two ledgers side by side:** stored carbon (CaCO₃, buried organic C, tissue) versus atmospheric CO₂ (realised and committed). Never label shell carbon "removed" (ext:reef_carbon C6; ext:bivalve_debate D1).
3. **Compute the isolines** (pCO₂, pH on each scale, Ω_calcite, Ω_aragonite) for the current T, S and P. Do not draw straight parallel lines: Zeebe's Fig. 1 is stylised (ext:chem_fundamentals §3e item 7).
4. **Calcification animation:** step 1 is the closed-system pCO₂ rise, with nothing yet released; step 2 is release only as gas exchange proceeds (ext:ecosystem B6; Module 3).
5. **Per-pair ΔTA:ΔDIC ratios are unstable when ΔDIC ≈ 0.** TW4's values of −20.27 and +30.29 on 7/27 come from ΔDIC of −4.06 and +1.72. Use the two-vector decomposition instead: CaCO₃-eq = −ΔTA/2; DIC_org = ΔDIC − ΔTA/2 (ext:tomasetti C6; CRIT G5a-3).

---

## B. Air–sea exchange and equilibration

### B1. Flux parameterisation in the corpus

| Item | What the sources give | Source |
|---|---|---|
| Flux equation | Printed as F = 0.24·ρ·k·α·(pCO₂,w − pCO₂,a), with k from Wanninkhof (2014) and α from Weiss (1974); + = sea-to-air. **Units error:** as printed it yields µmol, not mmol, m⁻² d⁻¹. The reported magnitudes match the conventional form, so ρ was probably mislabelled. | HE24 p.2–3; ext:ecosystem B4 |
| Form to implement | SI: F [mol m⁻² s⁻¹] = k [m s⁻¹] · K₀ [mol kg⁻¹ atm⁻¹] · ρ [kg m⁻³] · ΔpCO₂ [atm]. Conventional: F [mmol m⁻² d⁻¹] = 0.24·k [cm h⁻¹]·K₀·ΔpCO₂ [µatm], which implicitly takes ρ = 1000. | ext:ecosystem B4, D4 item 1 |
| k(U₁₀, Sc) | Wanninkhof (2014) is named, but **its coefficients and Schmidt-number polynomial are not printed anywhere in the corpus**. MISSING: transcribe them from the primary paper. | HE24 p.2–3 |
| Controls on k | Air–sea pCO₂ gradient, wind and current turbulence, temperature, bubbles, biological activity | HAL p.5 (citing Wanninkhof et al. 2009; Deike 2022) |
| k values in the corpus | 2–5 cm h⁻¹, assumed by the critique for O₂ in a 2 m column | CRIT G5b-5 (L584) |
| K₀ | Weiss (1974) | ZEE p.143 [3]; HE24 p.2 |
| fCO₂ vs pCO₂ | Equal within about 1% (ZEE p.143). Hooper's "pCO₂" column (346.01 µatm) matches computed **fCO₂** (346.03 [C]) better than pCO₂ (347.32 [C]). | ZEE p.143 [3]; HOO p.4 Table 1; ext:cdr_mrv B5 |
| Wind data practice | A single instantaneous wind reading (as in HE24) is unrepresentative. Wind-only k can misrepresent sheltered, current-dominated or raft-covered sites. | ext:ecosystem B6 |
| High-pH plumes | Chemically enhanced CO₂ transfer (OH⁻ reaction in the diffusive sublayer) is relevant at pH ≳ 10. Not in the corpus; source it externally if DOCCS/OAE plumes are modelled. | ext:cdr_mrv D3 |

**Unit test (E22).** k = 10 cm h⁻¹, K₀ = 0.03 mol kg⁻¹ atm⁻¹, ΔpCO₂ = +100 µatm, ρ = 1025 kg m⁻³:
- SI form = 7.38 mmol m⁻² d⁻¹;
- conventional form = 7.20;
- HE24's literal Eq. 1 = 7380 (wrong).

These test inputs are arbitrary (ext:ecosystem D4).

### B2. Box equations for Module 3

- **DIC** (per kg; full nonlinear speciation at each step):

  dDIC/dt = (k/h)·K₀·(pCO₂,air − pCO₂,w(TA, DIC, T, S)) + (DIC_in − DIC)/τ_res + Σ process sources

  (ext:cdr_mrv D3; ext:chem_fundamentals §6)
- **TA:** dTA/dt = (TA_in − TA)/τ_res + Σ process sources. Gas exchange does not change TA.
- **O₂** needs its own k and solubility (Garcia & Gordon 1992 reproduces the critique's ≈211 µmol kg⁻¹ at S 29, 26 °C; ext:critique §5, M1-V17 [D]).
- **Two scales of residence:**
  - The local residence of water over the reef sets the size of a reef–control anomaly. Transit-time kernel: ΔTA = (2G/M_CaCO₃)/(h·ρ) × L/u (CRIT G4-1; ext:critique E7).
  - The bay or box flushing time sets the in-box versus exported split of the air–sea consequence.
  - T23's anomalies imply about 1.1–1.2 h of contact (ext:tomasetti A6 M3.3 [D]) or 0.57–1.39 h (CRIT G4-1). A model must resolve sub-tidal residence over the reef, not only bay flushing.
- **Oscillating tide:** u = U₀ sin(ωt). Residence near slack is about √(2L/(U₀ω)), up to about 2.4× longer for a parcel that turns over the reef (CRIT G4-1; ext:critique E8).

### B3. Equilibration timescale

**Formula.** Derived independently by four extractors (ext:tomasetti A6 M3.4; ext:chem_fundamentals §4; ext:cdr_mrv D3; ext:critique §6 M3):

τ_CO₂ = h·DIC/(k·RF·[CO₂*]) = (h/k)·B, where B = DIC/(RF·[CO₂*]) and RF is the Revelle factor.

For O₂ (non-reacting), τ = h/k: 40–100 h for k = 2–5 cm h⁻¹ at 2 m (CRIT G5b-5).

| Water (computed here [C]) | RF | [CO₂*] µmol kg⁻¹ | B (slow-down vs O₂) | τ_CO₂, h = 2 m, k = 2 cm h⁻¹ | τ_CO₂, k = 5 cm h⁻¹ |
|---|---|---|---|---|---|
| TA 2100, S 29, 25 °C, pCO₂ 400 µatm (Lueker) | 10.61 | 11.68 | 15.08 | 62.8 d | 25.1 d |
| Same, pCO₂ 1000 µatm | 15.45 | 29.20 | 4.45 | 18.5 d | 7.4 d |
| Same, pCO₂ 2000 µatm | 17.58 | 58.40 | 2.04 | 8.5 d | 3.4 d |
| Shinnecock SC-mean, 420 µatm, 25.3 °C (T23-CO2SYS-M10) | 10.67 | 12.18 | 14.38 | 59.9 d | 24.0 d |
| Hooper L4, 12.53 °C, S 35.03 (defaults) | 11.356 | 13.99 | 13.19 | — | — |

- The critique's slow-down factors (15.2 / 4.5 / 2.1 / 1.6 at 400 / 1000 / 2000 / 2700 µatm; ext:critique §6 M3 [D]) agree. The critique's own "O₂ ≈ 10× faster than DIC" (CRIT G3-2) holds only near atmospheric pCO₂.
- These are **linearised** e-folding times for a well-mixed column. Real τ also depends on k(U₁₀), stratification and the diel cycle.
- **What the sources say:**
  - weeks to years (PER p.4, citing Jones et al. 2014);
  - several months to years (HAL p.2);
  - several months, while water travels hundreds of km (HAL p.5);
  - months to years (HOO p.2, p.10).
  - ZEE's 10–100 yr atmosphere–surface-ocean exchange (ZEE p.147 [7]) is a global reservoir timescale, not a local equilibration time.

### B4. Which ψ to use, and its typical values

- **Definition** (Frankignoulle et al. 1994, cited by PER p.12 and T23 via ext:tomasetti A3.5): mol CO₂ released per mol CaCO₃ precipitated with pCO₂ held at its initial value. ψ = 2β − 1 = 2/s − 1 (ext:bivalve_debate A6 unit test; ext:reef_carbon A4).
- **For atmospheric accounting** use ψ at (TA_final, pCO₂,atm, T_eq, S) (ext:critique §6 M1). The in-situ ψ is a different quantity.
- **Finite vs instantaneous:** report both and label which is shown (ext:bivalve_debate A6 V-A4). Pernet's 0.71 is a finite 100 µmol kg⁻¹ step; the instantaneous value at its state is 0.708 [C].

| Condition | ψ | Source |
|---|---|---|
| Pernet App. A: 15 °C, S 35, TA 2300, DIC 2080, 397 µatm, 100 µmol step | 0.71 [P]; [C] 0.714 finite / 0.708 instantaneous / seacarb `psi()` 0.7078 | PER p.12 |
| Hooper L4: 12.53 °C, S 35.03 | [C] 0.702 instantaneous; 0.708 at 100 µmol; 0.735 at 500 µmol (ext:cdr_mrv D1 [D]) | ext:cdr_mrv D1 |
| Zeebe Fig. 1 origin: TA 2350, DIC 2050, 15 °C, S 35 | [C] 0.637 (drawn contour slope 1.240 → ≈0.61 [D]) | ZEE p.145 [5]; ext:chem_fundamentals §3e |
| Zeebe p.146 state: DIC 2000, pH_T 8.2, 15 °C, S 35 | [C] 0.631 (Lueker or Millero 2010) | ZEE p.146 [6] |
| Shinnecock SC-mean (TA 2098.2, S 28.8) at 420 µatm | [C] 0.819 (5 °C), 0.752 (15 °C), 0.716 (20 °C), 0.676 (25.3 °C) | matches ext:tomasetti A6 M2.4 [D] |
| T23 Table 5 at in-situ pCO₂ | 0.674–0.926 (mean 0.830) [D; reproduced C] | ext:tomasetti A3.5; ext:critique §5 |
| T23 Table 5 TA/S/T at 420 µatm | 0.657–0.714 [D] | ext:critique §5 item 5 |
| S 35, 25 °C, TA 2300, 400 µatm | 0.627 [D] | ext:critique §5 item 5 |
| S 29, TA 2100, 25 °C at 280 / 420 / 1000 / 2000 µatm | 0.602 / 0.679 / 0.820 / 0.897 [C] | this synthesis |
| Chen mesocosm water (TA 2750, S 29) at 420 µatm | 0.673 (20.6 °C), 0.630 (25.9 °C), 0.603 (29.2 °C) [C]; in situ at the initial 519 µatm: 0.670 [C] | `verify_synth3.R`; `verify_synth.R` §8 |
| Estuarine grid at 420 µatm (S 15–35, TA 1500–2300, 5–25 °C) | 0.638–0.894 [C]. ψ rises with lower T, S and TA | `verify_synth.R` §9 |
| Fixed literature values | 0.6 (FOD p.3, from Ware et al. 1992, coral reefs; HE24 p.2, from Feng 2023 and Ray 2018; no conditions given) | FOD p.3, p.5; HE24 p.2 |

**Rule.** Recompute ψ in every Monte Carlo draw from the sampled T, S, TA and pCO₂_atm (ext:chem_fundamentals §6 M4). Offer fixed-ψ overrides only as named presets ("Fodrie 0.6"; "Pernet 0.71"), shown next to the computed value.

### B5. How ψ plays out over time

- **Pulse in a closed column** (no flushing; G mol kg⁻¹ calcified at t = 0) [S, linear]:
  - pCO₂ rises at once with no gas released (step 1);
  - cumulative release = ψG·(1 − e^(−t/τ_eq)).
- **Pulse in a flushed box:**
  - the excess decays with 1/τ_eff = 1/τ_eq + 1/τ_res;
  - realised in the box = ψG·τ_res/(τ_res + τ_eq);
  - exported unequilibrated = ψG·τ_eq/(τ_res + τ_eq).

  The same split applies at steady state with a continuous source (ext:cdr_mrv D3; ext:chem_fundamentals §6 M3 [D]).
- **Examples [C]:**

  | τ_res | τ_eq | Realised in box |
  |---|---|---|
  | 1 d | 20 d | 0.05 |
  | 1 d | 50 d | 0.02 |
  | 7 d | 20 d | 0.26 |
  | 7 d | 50 d | 0.12 |
  | 30 d | 20 d | 0.60 |
  | 30 d | 50 d | 0.38 |
  | 90 d | 20 d | 0.82 |
  | 90 d | 50 d | 0.64 |

- **Diel and seasonal structure.**
  - Daytime production can take up calcification CO₂ before it reaches the air (POM p.16–17 [17–18]). That is the production vector (P3/P4/P27), with its own fate.
  - Night respiration and dissolution reverse the signs.
  - Use sub-daily steps (ext:chem_fundamentals §6 M3).
  - T23's diel pH targets are in D1.
  - Calcification is seasonal: a 6-month growing season (WAL p.898 [5]); "mostly in summer and fall" (T23 p.13).
- **Temperature of equilibration:** water that calcified in summer may equilibrate in autumn. ψ rises about 0.04 per 5 °C of cooling in Shinnecock-type water ([C], B4 row).

### B6. Downstream / export bookkeeping (the Halloran MRV problem)

**Required ledger** (merging HAL p.6–7, ext:cdr_mrv A6/D3, ext:bivalve_debate D1, ext:reef_carbon A6). Show these counters for every run, by horizon:

| # | Counter | Notes |
|---|---|---|
| L1 | Carbon stored: CaCO₃ (shell, buried shell); buried organic C; harvested tissue; captured gas | Stocks, mol C; never removals in themselves (HES p.1185 [7]; ext:ecosystem D1) |
| L2 | DIC and TA anomaly of the box now | — |
| L3 | Realised air–sea flux to date, in-box (time integral of B2) | — |
| L4 | Committed flux at full re-equilibration of the current anomaly | Linear β-form or a full re-solve |
| L5 | Committed flux exported unequilibrated | With the receiving water's β at its final state |
| L6 | Deferred flux (subducted fraction) | HAL p.5: "in some situations … hundreds of years"; default 0 for shallow estuaries (ext:biomineralization D3) |
| L7 | Durable removal = buried OC (after counterfactual f_cf and decay) + TA from anaerobic pathways with permanently buried reduced products − ψ-weighted net calcification ± shell-fate terms | ext:bivalve_debate D1 (vi) |
| L8 | Incremental flux relative to the no-reef counterfactual (scenario − control "digital twin") | HAL p.6. Ambient Shinnecock water was already a CO₂ source: every SC sample had pCO₂ ≥ 445 µatm (T23 Table 5 p.11), so report the *incremental* flux (ext:tomasetti A6 M3.5). |

**Rules**
1. **Mixing conserves committed totals exactly only when the end-members have the same TA, T and S.** Deficit × mass is then conserved, e.g. DOCCS outflow diluted into its own ambient water (1886.2 µmol of DOCCS deficit at every dilution factor [D]; ext:cdr_mrv D1); the per-kg driving force falls. Mixing waters of different TA, T or S creates or removes disequilibrium by itself, because DIC_eq is non-linear in TA, T and S: a 50:50 mix of two air-equilibrated waters at 20 °C and 425 ppm (S 30/TA 2100 and S 0/TA 500) is ≈36 µmol kg⁻¹ of mixture below its equilibrium DIC, a committed uptake (F_out ≈ −36; PyCO2SYS 1.8.3.4 gives 35–38 depending on K1/K2, and the Process lab reproduces it). Such a mixing term must be booked as its own line, not as a process effect. β at the final mixed state sets the realised ψ.
2. **Report at Halloran's horizons:** days–weeks (local dynamics dominate); months (vertical movement matters); years ("reasonable to assume" equilibration) (HAL p.7).
3. **Treat release and uptake symmetrically.** Measured local air–sea flux over a reef can be smaller than ψ·G without contradicting chemistry, because most of the release happens downstream (HAL p.2, p.5; ext:cdr_mrv D4). Downstream release is displaced in space and time, not cancelled (ext:chem_fundamentals §6 M3).
4. **Flag boundary crossings.** Unequilibrated water crossing a boundary (an EEZ, or the project boundary) raises the question of who reports the flux (HAL p.6, p.8).
5. **Halloran's minimum MRV set** (HAL p.7), which Module 4 should mirror:
   - continuous high-quality measurement of two of DIC, TA, pCO₂ and pH, plus T and S, with caution about pH or pCO₂ because their uncertainty can exceed the perturbation;
   - a high-fidelity coupled physical–biogeochemical model to an agreed removal threshold;
   - near-field verification, especially of initial dilution;
   - periodic repetition;
   - uncertainty large enough to discount credits;
   - independent oversight.

   The reef-vs-control design is the practical analogue of the counterfactual twin.
6. **Scope caveat.** Halloran is explicitly abiotic in scope (HAL p.2). Applying its framework to reefs adds organic-C fate, nutrient effects and non-CO₂ greenhouse gases (ext:cdr_mrv A7).

### B7. Measurement noise floors that bound what reef–control data can show

| Quantity | Value | Source |
|---|---|---|
| TA repeatability (AS-ALK2) | ±1–2 µmol kg⁻¹ | CRIT G5a-7 |
| Single-bottle ΔTA noise | σ ≈ 1.4–2.8 µmol kg⁻¹ | CRIT G5a-8 |
| DIC CRM recovery | 99.84 ± 0.11% (≈2.3 µmol kg⁻¹ SD) | T23 p.4; CRIT G5a-7 |
| Error from a 15-min sampling lag | ≤10 µmol kg⁻¹ DIC; ≈4.7 TA; ≈0.025 pH | CRIT G1-6 |
| Sonde pH | ±0.1 (±0.2 beyond 10 °C of the calibration temperature) | CRIT L256 |
| Probe-to-probe offsets | up to 0.16 pH | CRIT G2-1 (ACT report; via web search) |
| pH_NBS − pH_T at Table 5 conditions | 0.137–0.148 | CRIT G2-6 [D; PyCO2SYS Takahashi fH] |
| Chen TA / DIC | ±4 / ±3 µmol kg⁻¹, no CRMs | CHEN p.7 |


---

## C. Reef box model parameter registry

**Rules for this table**
- Every value is cited.
- "Suggested MC distribution" is a modelling suggestion [A] unless a source gives the spread. Where no source gives a range, none is invented: the row says "user-set" and the parameter must be swept.
- The evidence status (**WS / SS / MA**) opens each Notes cell.
- ψ is never a free parameter: it is computed (Section B4).

### C1. Site, physics and water

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Reef footprint area | A_reef | m² | 50 (Shinnecock pilot reef, 5 × 10 m) | 15 (FOD experimental mounds, 5 × 3 × 0.15 m); 1200 (FOD natural fringing reef, 20 × 60 m) | fixed design input | T23 p.3 (6574); FOD p.2, p.7 | **WS** (design). Report per m² of footprint **and** per m² of live-oyster structure (FOD is per ha of reef, from one central core; ext:reef_carbon A6). |
| Fraction of footprint with live-oyster structure | f_live | – | MISSING | 0–1 | uniform(0, 1), as an explicit assumption | T23 p.4 Table 1 (density basis undefined); CRIT G4-5 (bag 57 × 24 cm = 0.1368 m²; ≈141 oysters per bag if bag basis) | **MA.** 1.0 is an upper bound; scaling 22 kg CaCO₃ m⁻² yr⁻¹ to the whole footprint could overstate reef-level calcification several-fold (ext:tomasetti A7.1). |
| Water depth | h | m | 2 | 1.5–2.5 (critique sensitivity). Reef water columns are 1.5–2.3× (SR1) and 1.2–1.6× (SR2) shallower than the control at sampling times. Chen mesocosm 1.5. | uniform(1.5, 2.5) | T23 p.3, p.13; CRIT G1-1 (L389), L151; CHEN p.6 | **SS.** Approximate; no per-site depths. |
| Tidal range | – | m | ~1 | Minho 0.7–3.7 (analogue) | fixed | T23 p.3; DIAS p.2 | **SS.** |
| Current speed over the reef | u | cm s⁻¹ | 5–6 (tidal-prism estimate) | 0.2–6 (2-D models, sampling windows); 2.8–3.8 (peak ebb, 7/27 02:30); 2–20 (scenario range) | log-uniform(0.2, 20) | CRIT G4-1 (L491), L188, L155, L186 | **SS.** Models were checked only against water level (error 3–5 cm), not current meters (CRIT L132, L869). The team's SFINCS model of western Shinnecock Bay could supply u(t), h(t) (CRIT L155). |
| Path length across the reef | L | m | 5–10 | – | uniform(5, 10) | CRIT L155 | **SS.** |
| Water contact time over the reef needed to explain T23 anomalies | τ_reef | h | 1.1–1.2 (mean ΔTA −30.4) | 0.57–1.39 (ΔTA −34.35); 1.37–3.32 (ΔTA −82.3) | derived = L/u | ext:tomasetti A6 M3.3 [D]; CRIT G4-1 | Diagnostic, not an input. |
| Bay flushing / residence time | τ_res | d | MISSING for Shinnecock (T23 reports none, p.9) | Analogues: Zhangzidao flushing 8.45; Sanggou Bay half-exchange 33 (e-fold 47.6 [D]); Chesapeake TA flushing ≈280 (0.77 yr [D]) | log-uniform across analogues, for illustration only | CHEN p.6; ext:bivalve_debate C3; WAL p.899 [6] Fig. 3; ext:reef_carbon B3c | **MA.** Controls the realised vs exported split (B5). |
| Wind speed (10 m) | U₁₀ | m s⁻¹ | MISSING | – | user time series (k depends nonlinearly on U) | HE24 p.2 (measured, but values are in the unavailable SI) | **MA.** |
| Gas-transfer velocity | k | cm h⁻¹ | MISSING (from U₁₀ via Wanninkhof 2014, whose coefficients are not in the corpus) | 2–5 (critique's assumption) | log-uniform(2, 5) as a placeholder | CRIT G5b-5 (L584); HE24 p.2–3 | **MA.** |
| Atmospheric CO₂ | pCO₂,atm | µatm | 420 (illustration) | 397 (PER App. A); 420 ppm (SHA p.4) | fixed per scenario | ext:tomasetti A6 [A]; ext:critique §5; PER p.12 | Convert xCO₂ to pCO₂ explicitly; PER p.4 does not say how it did (ext:bivalve_debate A4 item 6). |
| Temperature | T | °C | 25.3 (SC summer mean) | 21.70–27.88 (Shinnecock discrete samples, 16 Jul–10 Sep 2021); 20.6–29.2 (Chen, Jun–Oct) [F] | prescribed seasonal cycle | T23 p.11 Table 5; ext:tomasetti A3.5 [D]; CHEN p.2 Fig. 1A [F] | **MA for the annual cycle.** No winter or spring data in the corpus. ψ depends strongly on T (B4). |
| Salinity | S | – | 28.8 (SC mean) | 27.27–29.68 (Shinnecock); 29.0–30.7 (Chen) [F]; Minho 0–32 | prescribed seasonal cycle | T23 Table 5; CHEN p.2 Fig. 1A; DIAS p.2 | **SS.** Validate K1/K2 against salinity range (ext:tomasetti A6 M1.4). |
| Inorganic nutrients (NH₄⁺, NO₃⁻, PO₄, Si) | – | µmol kg⁻¹ | MISSING (not measured by T23) | Sensitivity: Si 20 + PO₄ 2 shifts pH −0.0071 and Ω −0.031 | user | T23 (none); CRIT G5a-12; ext:critique M1-V5 | **MA.** Needed for N-pathway TA terms. |
| TA–salinity relation / mixing end-members | – | µmol kg⁻¹ psu⁻¹ | in-bay slope 25.6 ± 15.3 (r² 0.10, n = 27); reference line TA = 46.6·S + 670.6 (source unstated) | SC-only slope 41.2 | – | CRIT G1-5 (L401); ext:tomasetti A3.7 [D] | **SS** and weak. End-member TA values are MISSING; Waldbusser's polynomial is in an appendix not in the folder (WAL p.898). |

### C2. Oysters: population, shell and calcification

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Live-oyster density | N | ind m⁻² | 1028 (SR1), 1036 (SR2) | ±176, ±440 SD; QR 58 ± 78; FOD intertidal 874 ± 159 per 0.25 m² (= 3496 m⁻²); FOD sink reefs 111 ± 19 per 0.25 m² (= 444 m⁻²); Chen *C. gigas* 0.5–4; Sanggou Bay 59 | lognormal with scenario mean and SD (CV 17–42%; QR 134%) | T23 p.4 Table 1; FOD p.6; CHEN p.6; ext:tomasetti A6 M4.3 | **WS** for variability; the T23 area basis is ambiguous (bag vs footprint). FOD ± is undefined in the paper; the Dryad workbook [R] shows mean ± s.e. of reefs: 874.1 ± 156.3 (4 intertidal reefs) and 111.3 ± 19.4, which is the 7 counted fringing reefs (SM2, a net source, included; no subtidal reef was counted). |
| FOD density below which reefs were "typically" sinks (ψ = 0.6) | – | ind m⁻² | <800 (<200 per 0.25 m²) | – | – | FOD p.5 Fig. 3 caption | **SS.** Fit to 10 of 19 reefs (FOD p.2, p.5); ESM table S1 and the Dryad workbook give 2010 counts for 11 (the ten 1997 reefs and SM6, listed as built in 2000). |
| Shell height | H | mm | 116.8 (SR1), 91.1 (SR2) | ±8.4, ±9.1 SD; QR 66.4 is the October 2018 value (≈35–50 during monitoring); 88–100 (UNZ animals); 76.4 (Chesapeake harvest mean) | normal(mean, SD) | T23 p.4; CRIT G3-3 (L476–477); UNZ p.7; WAL p.899 [6] | **SS.** |
| Shell-height growth | dH/dt | mm yr⁻¹ | SR1 19.1 ± 7.2; SR2 28.4 ± 11.2 (2021) | QR 58.3 (age 1) → 32.4 → 8.4 → 4.5 (age 4); SR1 34.0 / 30.0 / 19.1; SR2 44.2 / 28.4 | normal truncated at 0 | T23 p.6 Table 2 | **SS.** Declines with age; von Bertalanffy invoked but not fitted (ext:tomasetti A6 M4.1). 40–56% of the "2021" increment was laid down in autumn 2020 (CRIT G8-14). |
| Shell mass–size allometry | M = a·H^b | g, mm | a = 0.0007, b = 2.4 (Sedge oysters; R² 0.74, n = 90) | **Alternative:** a = 0.00041, b = 2.70 (Chesapeake, L along the long axis) gives 2.0–2.6× heavier shells at 60–150 mm [C]. b = 2.35–2.45 gives 16.5–27.4 g yr⁻¹ for SR1. | categorical choice of allometry; correlated (a, b) with about ±5% | T23 p.3, T23-SI p.3; WAL p.899 [6]; CRIT G8-21, L319 | **CONFLICT** (H1). Tomasetti's fit spans about 60–220 mm [F]; warn below 60 mm. Retransformation bias about +10% if fitted log–log (CRIT G8-21). |
| CaCO₃ mass fraction of shell | f_CaCO₃ | g g⁻¹ | 0.95 | 0.95–0.99; organic matrix 0.01–5 wt% (molluscs generally) | uniform(0.95, 0.99) | T23 p.3 (citing FOD); FOD p.3 (Galtsoff 1967); MOO p.9; MAR p.16 [j.1113] | **WS.** FOD's printed carbon factor 0.95 × 0.111 is 5–8% low; stoichiometric C/CaCO₃ = 0.120 (ext:reef_carbon A4). The Dryad workbook applies 0.11 of the CaCO₃ mass (3.5% below 0.114). |
| Shell mineral | – | – | calcite (adult foliated) | larvae: ACC → aragonite. Planted surf-clam shell mineralogy MISSING (generally aragonitic, unverified) | categorical | MAR p.6–7, p.11; T23 p.5; ext:tomasetti A6 M4.4 | **WS** for adult oyster; **MA** for substrate shell. Ω_ar < 1 occurred in 12 of 27 T23 samples [D; C]. |
| Per-oyster gross calcification | G_ind | g CaCO₃ ind⁻¹ yr⁻¹ | 21.3 (SR1), 20.1 (SR2) | ±8.7, ±8.2 SD (bag level); QR ≈15.6 in the first year; *C. gigas* 15.1–23.7 g per 120 d; Waldbusser 2 mg CaCO₃ g⁻¹ live mass d⁻¹ for 6 months | lognormal, CV ≈ 41% | T23 p.6 §3.1; CRIT G3-1 (L471); ext:bivalve_debate C3 [D from CHEN Table 1 p.5]; WAL p.898 [5] | **SS** for *C. virginica* reefs: one study of young, fast-growing reefs (T23 p.13). Reproducible from Fig. 1 heights: 21.25 / 20.11 g (CRIT G8-17). |
| Areal gross calcification | G | mol CaCO₃ m⁻² yr⁻¹ | 221.8 (SR1 = 22.2 kg); 237.8 (SR2 = 23.8 kg) | ±10.8, ±15.6 kg SD; product of means 21.9 / 20.8 kg; QR ≈9.0 mol (0.905 kg); Chesapeake precolonial ≈4.2–8.4 kg CaCO₃ m⁻² of reef yr⁻¹ [D]; coral reef flat ~4 kg | derive as N × G_ind with correlation ρ_NG (next row) | T23 p.6; CRIT G4-7, G3-1, G4-6; ext:reef_carbon B3c; ext:tomasetti A3.2 [D] | **SS.** The SR2 areal value is not reproducible from the means (ext:tomasetti A7.2). Gross, not net, accumulation (A7.4). |
| Density–growth correlation | ρ_NG | – | MISSING | ≈0.20 (SR1) and ≈0.82 (SR2, judged implausible) would be needed to match the reported areal means | sweep 0–0.8 | CRIT G4-7 (L509); ext:critique E11 | **MA.** |
| Seasonal calcification multiplier (summer ÷ annual mean) | m_s | – | 2 [A] | 1–3; 2.43 season-weighted; "all in 150 days"; 6-month growing season | uniform(1, 3) | CRIT G4-3 (L497) (an assumption in the critique); WAL p.898 [5]; T23 p.13 | **MA.** |
| Standing live-shell stock | S_live | kg shell m⁻² | 65.9 (SR1), 36.6 (SR2) | QR 0.21–0.96; Chesapeake precolonial ≈23 kg CaCO₃ m⁻² of reef [D] | derived from N, H and the allometry | CRIT G3-1; ext:reef_carbon B3c | **SS.** |
| Adult mortality (shell input to the TAZ) | m | yr⁻¹ | MISSING | juvenile tray survival 86–95.5% over 33–96 d | user | T23 p.10 (juveniles only) | **MA.** Large, old oysters add the most shell per death (WAL p.896, p.901). |

### C3. Oyster metabolism and filtration

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Reef dark O₂ flux per oyster (eddy covariance, community; summer) | R_ind | mmol O₂ ind⁻¹ d⁻¹ | 1.8–2.3 | – | uniform(1.8, 2.3) | CRIT G4-2 (L494, L518), citing Volaric et al. 2018 via web search | **SS, secondary**; verify in the primary source. Slope of whole-reef dark O₂ uptake on oyster density (Volaric et al. 2018 via CRIT G4-2 L494/L518). It includes oysters, associated fauna and sediment respiration, including remineralisation of oyster biodeposits, so it is an upper bound on the oysters' own respiration; a model that also books biodeposit remineralisation must not count that carbon twice. Scaled to 1028 m⁻² over 2 m this is 38–48 µmol O₂ kg⁻¹ h⁻¹ (CRIT G4-2). |
| Reef community metabolism | NEM | mmol O₂ m⁻² d⁻¹ | summer −157 to −298 (dark flux −300 to −488) | seasonal: −141 summer, −11 winter (intertidal Virginia reef) | – | CRIT G4-10 (L518), G9-3 (L832) | **SS, secondary.** From lower-density reefs. |
| Respiratory / photosynthetic quotient | RQ, PQ | mol mol⁻¹ | RQ 0.7–1 (oysters <1); PQ ≈1.3 (Redfield, nitrate) | PQ/RQ 1.0–1.4 for *Ulva*-dominated communities | uniform within range | CRIT G4-2, G3-2, G5b-5 (L583) | **SS.** |
| NH₄⁺ excretion rate (or O:N) | E_N | – | MISSING | – | user | ext:biomineralization P4, D6 | **MA.** Needed for vector P17. |
| Clearance rate | F_clr | L h⁻¹ ind⁻¹ | 1–2 (realised field) | 1–10 (critique grid); ≲0.45–0.7 needed to keep particle depletion <15% | log-uniform(1, 10) | CRIT L216–228 (Grizzle et al. 2008), G4-3 | **SS, secondary.** Couple to calcification with f = 1 − exp(−F·ΔTA·ρ/(2g)) as a consistency check (ext:critique E6). |
| Reef chlorophyll removal (for validation) | – | % | 12.9 | −9.8 to 27.9; 23–25 average and 68 maximum (Florida intertidal reef) | – | CRIT G6a-2 (L607) | **SS, secondary.** T23 found no chl difference (p.9), so SR2 chl was within ≈8–15% of control (CRIT L226). |
| Biodeposition (organic C flux to sediment) | B_dep | mg C ind⁻¹ d⁻¹ | MISSING for *C. virginica* reefs | *C. gigas* mesocosm extra trap SOC 24.3–29.1 mg C ind⁻¹ d⁻¹ (summer–autumn, 0.5–4 ind m⁻²); *Mytilus* lab about 3.4–3.5× ¹³C-label transfer vs control tanks | user; the analogues are illustrative only | ext:bivalve_debate C3 [D from CHEN p.5 Table 1]; ext:ecosystem B4 [D from HE24 p.5]; CHEN p.4 Fig. 2A | **MA.** Traps catch gross deposition, not burial (CHEN p.4–5; ext:bivalve_debate C7). |
| Seston / biodeposit C:N | – | mol mol⁻¹ | 8.6–9.8 (estuarine POM, station means) | ≈7 marine phytoplankton; >10 terrestrial; Redfield 6.625 | uniform(7, 10) | DIAS p.5–6; HES p.1187 [9] | **SS** (analogue). Faeces may be C-enriched when nutrients limit (HES p.1180 [2], qualitative). |
| Allochthonous share of OC processed by benthic suspension feeders | f_alloc | – | MISSING (site) | 0.37–0.80 (Minho benthic consumers) | uniform(0.37, 0.80) placeholder | DIAS p.8 Fig. 5 | **SS** (analogue). These are diet shares, not biodeposit fluxes (ext:ecosystem C7). |

### C4. Sediment: burial, remineralisation, dissolution

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Burial efficiency of deposited OC | ε_bur | – | MISSING | – | user (bounded Beta) | PER p.7 ("only a small fraction ... may ultimately be sequestered"; qualitative) | **MA.** FOD's org-C rates are whole-core accumulation including the TAZ, not burial (ext:reef_carbon A4 E6). |
| Decadal organic-C accumulation on reefs | B_org | Mg C ha⁻¹ yr⁻¹ | 0.3–2.7 (all experimental reefs) | by setting in C6 | – | FOD p.4–5 | **SS.** FOD compares this to a blue-carbon mean of 1.23 (FOD p.5). |
| Organic share of natural-reef C stock | – | % | 21 | – | – | FOD p.6 | **SS.** About 93 Mg org-C ha⁻¹ in the top 1 m [D]. |
| Counterfactual fraction of reef-buried OC that would be buried elsewhere anyway | f_cf | – | MISSING (FOD implicitly uses 0) | 0–1 | uniform(0, 1) | FOD p.2 (asserted); ext:reef_carbon A6 | **MA.** |
| Remineralisation pathway split | f_aer, f_den, f_SR | – | MISSING | – | Dirichlet with user weights | none in the corpus | **MA.** Selects among P5/P6, P10/P10b and P13/P15/P16. |
| Denitrification rate and nitrate source | D_N | mmol N m⁻² d⁻¹ | MISSING | – | user | PL03 p.299 [3] (service listed); PER p.7 (must be verified locally) | **MA.** A TA gain requires nitrate from outside the boundary (P11). |
| Sulfate-reduction rate | SRR | mmol S m⁻² d⁻¹ | MISSING | – | user | – | **MA.** UNZ reports only assimilatory sulfate-reduction genes (ext:biomineralization B4, B7.3). |
| Fraction of reduced S permanently buried (pyrite / FeS) | f_pyr | – | MISSING | 0–1 | uniform(0, 1) | – | **MA.** |
| Sediment dark (chemoautotrophic) C fixation | – | mmol C m⁻² d⁻¹ | 0 net atmospheric effect | 0.27–3.37 (Calvin-cycle bacteria, intertidal sediments; cited) | internal recycling only | HE24 p.2 (citing Liu et al. 2022); ext:ecosystem B6 | **SS** (cited). Must never be credited as removal: it is fuelled by reductants from OM oxidation. |
| Shell loss / dissolution rate in the TAZ | k_diss | yr⁻¹ | 0.10 (10% yr⁻¹ of live-shell stock; "integrated and conservative") | 0.069–0.231 (half-life 3–10 yr, ln2/t½); 0.30 (30% yr⁻¹ shell loss, Mann et al. 2009a) | log-uniform(0.069, 0.30) | WAL p.896 [3], p.898 [5], p.899–900 [6–7]; ext:reef_carbon B3c [D] | **SS** (Delaware and Chesapeake). Convention: the annual loss is k_diss × the standing live-shell stock, as WAL p.899–900 apply their 10% (0.10 × 9.19 × 10¹⁰ ≈ 14% of the riverine TA input), so 10% and 30% yr⁻¹ are used as 0.10 and 0.30, not converted with −ln(1 − f) (that conversion describes a cohort that is not replenished). The half-life bounds ln2/t½ are continuous rates. The 30% yr⁻¹ rate implies a half-life of 1.9 yr, shorter than the 3–10 yr range [D]. |
| Dissolution dependence on Ω, pH or T | – | – | MISSING (Waldbusser et al. 2011a is not in the folder) | – | – | ext:reef_carbon B6 | **MA.** Do not invent a kinetic law; do not trigger at Ω = 1 automatically. |
| Dissolution vs physical export of TAZ shell loss | f_diss | – | MISSING | 0–1 | uniform(0, 1) | ext:reef_carbon A7.3, B6 | **MA.** Decides whether a loss earns ψ credit. The app books the exported rest with no chemistry (as if it stays intact, e.g. buried elsewhere); shell that dissolves elsewhere belongs in f_diss. |
| Planted shell (cultch) inventory | C_cultch | Mg inorg-C ha⁻¹ | 102.8 (bottom 15 cm of FOD mounds) | bulk ≈650 kg shell m⁻³ [D]; shell density 1.825 kg L⁻¹; 12.9 kg shell per bushel; Shinnecock base layer 0.2–0.25 m thick, **mass not reported** | fixed per scenario | FOD p.6 (Fig. 1 on p.3); ext:reef_carbon A3c; WAL p.898 [5], p.899 [6]; T23 p.3 | **SS / MA** (MA for Shinnecock). FOD applies one cultch value to all reefs (ext:reef_carbon A7.4). |
| Reef vertical accretion | – | cm yr⁻¹ | up to 3.85 | sink reefs −0.69 to 0.82 [R]; 0.35 (reef in equilibrium with SLR, Chesapeake); SLR 0.25–0.30 | – | FOD p.6, p.5 Fig. 3e; ESM table S1 (Dryad) [R]; WAL p.898 [5] | **SS.** Thresholds in FOD: −70 cm NAVD88 elevation and about 1.0 cm yr⁻¹ accretion (FOD p.5). |

### C5. Macroalgae

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Cover difference, reef − control | – | % points | +21.3 (SR1), +42.0 (SR2) | 95% CI 6.9–46.9 and 25.3–58.8; during the juvenile deployment about 75% (SR1) and 90% (SR2) vs about 29% (SC) | – | T23-SI p.9 Table S3; CRIT G6a-3 (L610) | **SS.** Cover is a poor proxy for metabolic biomass (CRIT G9-10). Dominated by *Ulva* and *Gracilaria* (T23 p.9). |
| Macroalgal NPP | P_mac | mol C m⁻² d⁻¹ | MISSING | – | user | none | **MA.** |
| Macroalgal C:N:P | r_N, r_P | mol mol⁻¹ | MISSING | – | user presets | T23 p.5 (cites Atkinson & Smith 1983; no values) | **MA.** Sets P27. |
| DIC level that reduced macroalgal growth | – | µmol kg⁻¹ | 150 | – | – | HOO p.7 | **SS** (two studies; DOCCS context). |

### C6. Fodrie et al. 2017 accumulation and flux by setting (NC experimental reefs, 10–14 yr old when cored)

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Net inorganic-C accumulation, intertidal sandflat | B_inorg | Mg C ha⁻¹ yr⁻¹ | 15.18 (mean of per-reef values) | 6.49–21.77 (n = 7) | empirical bootstrap over per-reef values (D2) | FOD p.5 Fig. 3b; Dryad workbook doi:10.5061/dryad.7nd95 [R]; ext:reef_carbon A3b, A3c | **SS.** Equals ≈126 mol CaCO₃ m⁻² yr⁻¹ of footprint, **net** of dissolution [D]. Per reef: net inorganic C in the core minus the 102.79 Mg C ha⁻¹ of cultch, ÷ the reef's age (10–14 yr) [R]. |
| Net inorganic-C accumulation, subtidal sandflat | B_inorg | Mg C ha⁻¹ yr⁻¹ | −0.20 | −0.80 to 0.44 (n = 3) | bootstrap | same | **SS.** Net loss on 2 of 3 reefs (SF9 gained +0.44) [R], as Fig. 3b shows. The text says 3 of 3 (FOD p.6): that count equals the number of net-sink reefs (F < 0). |
| Net inorganic-C accumulation, saltmarsh-fringing | B_inorg | Mg C ha⁻¹ yr⁻¹ | −0.97 | −4.02 to 4.03 (n = 9) | bootstrap | same | **SS.** Net loss on 7 of 9 reefs (SM2 +4.03 and SM3 +0.19 gained; SM9 lost only 0.009) [R]. The text says 8 of 9 (FOD p.6), again the number of net-sink reefs. The workbook's SM7 total leaves out its top 5-cm section (26.53 Mg C ha⁻¹); with it SM7 gained (+0.18), losses are 6 of 9, the mean is −0.745 and the mean F −1.20 (ext:reef_carbon A3b). Kept as archived. |
| Organic-C accumulation by setting | B_org | Mg C ha⁻¹ yr⁻¹ | 2.04 / 0.92 / 0.76 (intertidal / subtidal / fringing) | 0.88–2.68 / 0.59–1.22 / 0.25–1.45 | bootstrap | same | **SS.** Sediment organic C only: the workbook does not include the shell organic C that FOD p.3 describes (0.0136 × 0.36 of shell). Its inorganic C is 0.11 × the CaCO₃ mass, not the printed 0.95 × 0.111 (H6). |
| Shell lost behind the net change B_inorg (new shell retained in the cores G_core = B_inorg + L_core) | L_core | Mg C ha⁻¹ yr⁻¹ | MISSING | 0 to 7.05: the mean loss rate of the 102.8 Mg C ha⁻¹ of planted cultch at WAL's shortest shell half-life (3 yr) over 14 yr, the oldest reef age [D]. The Dryad per-reef ages [R] are 14 yr (5 reefs), 13 (5), 11 (8) and 10 (1); the same decay gives 7.05, 7.52, 8.61 and 9.26, so 7.05 is the smallest per-reef cap (at 14 yr losing all the cultch is only 7.34 per year). Kept at 0–7.05 for every reef pending the team's review. At least max(0, −B_inorg) on each reef (0 to 4.02 in the Dryad data; lower values are raised to it with a warning). Estimate of the planted cultch lost [D], taking the bottom 15 cm of each reef's core as the planted layer (ext:reef_carbon D3): 0 to 6.29 per reef, setting means 1.69 / 3.82 / 3.37 (intertidal / subtidal / fringing), all inside 0–7.05 and at or above each reef's net loss; 0 to 7.46 with a 10–20 cm layer. Reported, not used | uniform(0, 7.05), the same for every reef, so each bootstrap draw keeps a possible (B_inorg, L_core) pair | FOD p.2, p.3 (cores compare "construction (oyster shell cultch)" with "coring (new growth + cultch)"), p.6 (cultch dissolution "slightly outpaced shell production and burial"); WAL p.896 [3] (half-life 3–10 yr); Dryad doi:10.5061/dryad.7nd95 (ages); ext:reef_carbon D3 | **MA.** A core gives only B_inorg = G_core − L_core. The committed flux is F_out = ψ·G_core (formation) − ψ·f_diss·L_core (dissolution of the shell lost), which equals Fodrie's ψ·B_inorg only at f_diss = 1 (with f_cf,shell = 0). If the gross new shell G_core is known, L_core = G_core − B_inorg. |
| "CO₂-related flux" (F = 0.6·B_inorg − B_org) | F_Fod | Mg C ha⁻¹ yr⁻¹ | +7.1 ± 1.2; −1.0 ± 0.4; −1.3 ± 0.4 (mean ± s.e.; n = 7 / 3 / 9) | printed "95% CI": 1.0 to 13.1; −2.4 to 0.3; −4.1 to 1.4. ≈ mean ± 2 SD of reefs [C]. t-based 95% CI of the **mean** from the printed s.e.: 4.2 to 10.0; −2.7 to +0.7; −2.2 to −0.4 [C] | reef-level bootstrap | FOD p.1, p.5 Fig. 3 caption, p.6 | **SS.** The two "sink" printed intervals include zero; the fringing **mean** CI does not (H2). From the Dryad values [D]: means 7.07 / −1.04 / −1.34; mean ± 2 SD 1.00 to 13.13 / −2.42 to 0.35 / −4.10 to 1.42 (the printed intervals); s.e. 1.15 / 0.40 / 0.46 (the printed fringing 0.4 divides the SD by √10, n = 9); t-CI of the mean 4.27 to 9.87 / −2.76 to 0.68 / −2.40 to −0.28. |
| Composition of reef C by weight | – | % inorganic / % organic | 86 / 14 (intertidal); 32 / 68 (subtidal + fringing) | – | – | FOD p.6 | **SS.** The workbook computes the 86.5 / 13.5 split over all 10 sandflat reefs (intertidal and subtidal) [R]. |
| Natural reefs, lifetime F | – | Mg C ha⁻¹ yr⁻¹ | 0.5 ± 0.3 | 0.06–0.83 (n = 3; about 250 to about 4000 yr old) | – | FOD p.1, p.6 | **SS.** All three were slight sources. Workbook [R]: 0.825 (sandflat), 0.782 (fringing), 0.057 (relic), with ages of 122.5, 109 and 2606.5 yr that do not follow the dates on FOD p.2 (ext:reef_carbon A3b). |

### C7. Accounting and policy parameters

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| ψ | ψ | mol mol⁻¹ | computed (B4) | fixed presets: 0.6 (FOD p.3; HE24 p.2); 0.71 (PER p.12) | recompute in every draw | B4 | **WS** for the method. Never sampled independently of the water state. |
| Accounting horizon | – | yr | user | days–weeks / months / years (HAL p.7); ≥100 yr for climate relevance (PER p.7); "permanent" = at least several centuries (HAL p.2) | – | HAL p.2, p.7; PER p.7 | A policy input. |
| Counterfactual respiration fraction (bivalve respiration that is additional) | f_resp | – | MISSING | 0 (none additional) to 1 (all additional) | uniform(0, 1) | MOO p.9–10 (argues "irrelevant"); HES p.1180 [2]; ext:biomineralization C6, C7 E14 | **MA.** Report the result for each choice. |
| Shell fate after death or harvest | – | categorical | user | stays on reef (dissolves where Ω < 1); harvested and landfilled; incinerated or calcined (CO₂ release; unquantified); returned to the sea | categorical | PER p.7; WAL p.900 [7] | Book the CO₂ of formation (ψ) and of fate in the same ledger (ext:chem_fundamentals §6 M4). |
| Counterfactual dissolution of imported shell | f_cf,shell | – | MISSING | 0 (would have been landfilled) to 1 (would have been returned to the sea anyway) | uniform(0, 1) | PER p.7 (shell fate options); F21(b); H-C 6 | **MA.** The counterfactual fate belongs to the shell, so it applies both to imported shell dissolving on the reef (dissolution credit × (1 − f_cf,shell)) and to buried imported shell. |
| Shell / flesh ratios (harvest-based inputs only) | – | – | – | one *C. virginica*: shell 499 g vs flesh 85 g (n = 1); oyster meat 8.5% of live weight (AAC); mussels 36.5% shell (one meal) | – | MOO p.7 | Weak or anecdotal; prefer measured shell growth. |

---

## D. Preset scenarios

Each preset lists every input with its source. Fields marked MISSING must be filled by the user before a carbon-budget run, but the preset still supports chemistry and validation runs.

### D1. Tomasetti et al. 2023: Shinnecock Bay pilot reefs vs control (summer 2021), plus the Quogue 2018 contrast

**Constants (preset "T23-CO2SYS-M10", Section G):**
- K1/K2: Millero 2010, implemented the CO2SYS / PyCO2SYS way (SWS fit converted to the total scale).
- KSO₄: Dickson 1990.
- Total boron: Lee et al. 2010.
- KF: Dickson & Riley 1979 (unstated in the paper; the inferred default).
- Ksp: Mucci 1983 (unstated; inferred).
- Total pH scale; P = 0; nutrients 0.
- Sources: T23 p.4 (6575); ext:tomasetti A5; ext:critique §5.

**Site** (T23 p.3–5):
- Western Shinnecock Bay, NY: 39 km² eutrophic tidal lagoon; depth ~2 m; tidal range ~1 m.
- Reefs: SR1 built 2018 and SR2 built 2019, each 5 × 10 m with a 50 m² centre survey area, 50 m apart. Shared control SC.
- Reef–control distance: 50 m in the paper; 70–79 m measured from the figure (CRIT G1-3); "about 90 m" in the critique's verdict, an internal inconsistency (ext:critique §7.1).
- Bags on a loose-shell base raised ~0.2 m (QR ~0.25 m).
- The ~7 km distance west of the inlet is from CRIT G4-1.

**Period:**
- Sondes: 2 Jul–30 Sep 2021, 15-min logging, pH on the NBS scale.
- Discrete samples: 9 events, 16 Jul–10 Sep 2021, 18 reef–control pairs.
- Times are in UTC; local = UTC − 4 h (EDT). TW4 labels this "LST", which is a mislabel (ext:tomasetti C7.1).

**Initial and boundary water states:**
- The 27 Table 5 rows (E1).
- SC mean: TA 2098.2, DIC 2010.1 µmol kg⁻¹, S 28.80, T 25.31 °C [D] (ext:tomasetti A3.5).
- SC ranges: TA 1998.7–2161.3; DIC 1800.66–2143.25; pCO₂ 445.1–2403.1 µatm (all SC samples were above 440 µatm); Ω_cal 0.81–4.07.

**Diel forcing targets** (sonde, pH_NBS; T23 p.7 Table 3 and p.9 Table 4; mean ± SD of daily statistics):

| Site | pH mean | pH min | pH max | pH range | DO min % sat | DO mean | DO max | DO range |
|---|---|---|---|---|---|---|---|---|
| SC (2021) | 7.84 ± 0.08 | 7.49 ± 0.12 | 8.11 ± 0.09 | 0.62 ± 0.14 | 51.6 ± 13.4 | 93.0 ± 8.4 | 137.5 ± 22.9 | 85.9 ± 27.9 |
| SR1 (2021) | 7.76 ± 0.08 | 7.38 ± 0.14 | 8.04 ± 0.07 | 0.66 ± 0.15 | 48.3 ± 15.7 | 90.9 ± 7.5 | 133.3 ± 19.2 | 85.0 ± 28.8 |
| SR2 (2021) | 7.78 ± 0.09 | 7.42 ± 0.13 | 8.05 ± 0.10 | 0.63 ± 0.15 | 48.6 ± 16.7 | 92.5 ± 9.2 | 137.2 ± 25.0 | 88.5 ± 32.1 |
| QC (2018) | 7.82 ± 0.12 | 7.60 ± 0.13 | 8.05 ± 0.13 | 0.45 ± 0.11 | 58.7 ± 13.9 | 95.8 ± 9.3 | 134.0 ± 14.8 | 75.3 ± 18.2 |
| QR (2018) | 7.77 ± 0.11 | 7.49 ± 0.12 | 8.05 ± 0.14 | 0.56 ± 0.13 | 48.3 ± 19.0 | 99.5 ± 11.2 | 153.6 ± 21.9 | 105.4 ± 29.3 |

- Timing: 92.1% of readings below pH 7.25 fell between 04:00 and 08:00; 85.0% of readings above pH 8.25 fell between 14:00 and 18:00 (T23 p.7–8; time zone unstated).
- Time below pH 7.5: SR1 12.0%, SR2 10.5%, SC 6.0%, QR 6.2%, QC 1.2% (T23 p.7; T23-SI p.4).

**Reef − control anomaly targets:**
- Median daily anomalies, pH_NBS (T23-SI p.7 Table S1):

  | Pair | ΔpH mean | ΔpH min | ΔpH max | ΔpH range |
  |---|---|---|---|---|
  | SR1 − SC | −0.07 | −0.12 | −0.06 | +0.05 |
  | SR2 − SC | −0.06 | −0.07 | −0.07 | +0.01 (n.s.) |
  | QR − QC | −0.05 | −0.08 | −0.02 | +0.08 |

- DO anomalies: T23-SI p.8 Table S2.
- Discrete anomalies (ext:tomasetti A3.7 [D]; CRIT G4-1, G2-5):
  - ΔTA median −34.35, mean −30.4 µmol kg⁻¹; 15 of 18 negative.
  - ΔDIC mean −11.2.
  - ΔpH_T median −0.048, mean −0.052.
  - ΔΩ_cal median −0.25.
  - ΔpCO₂ mean +141 µatm.
- Compare like with like: compute daily statistics from simulated 15-min series before differencing (ext:tomasetti B6).

**Oysters (2021):**
- SR1: density 1028 ± 176 m⁻²; height 116.8 ± 8.4 mm; growth 19.1 ± 7.2 mm yr⁻¹; G_ind 21.3 ± 8.7 g; areal 22.2 ± 10.8 kg CaCO₃ m⁻² yr⁻¹.
- SR2: 1036 ± 440 m⁻²; 91.1 ± 9.1 mm; 28.4 ± 11.2 mm yr⁻¹; 20.1 ± 8.2 g; 23.8 ± 15.6 kg m⁻² yr⁻¹.
- Allometry M = 0.0007·H^2.4; CaCO₃ fraction 0.95.
- Density basis: **UNDEFINED**.
- Sources: T23 p.4 Table 1, p.6 Table 2 and §3.1, p.3.

**Macroalgae:** the C5 rows (T23-SI Table S3; CRIT G6a-3). Chlorophyll a 1.2–12.5 µg L⁻¹, with no reef–control difference (T23 p.9).

**Quogue contrast (2018):**
- QR: 58 ± 78 oysters m⁻²; ≈35–50 mm during monitoring; ≈0.905 kg CaCO₃ m⁻² yr⁻¹ (CRIT G3-1, G3-3).
- ΔpH mean −0.05 against −0.06 to −0.07 at Sedge, with no TA/DIC data.
- This is a **stress test**: a model built from oyster processes alone should **not** reproduce QR's pH offset (CRIT G3-1/G3-2; ext:critique §6 M4).

**MISSING:** currents and residence time at each sample; bay flushing; wind and k; nutrients; sediment fluxes; burial; dissolution; planted-shell mass and mineralogy; data outside summer.

**Caveats to display:**
- Samples are biased to night and dawn and to summer: 6 of 9 events fell at 02:30–08:30 EDT, so the anomalies must not be annualised (ext:tomasetti A7.13).
- The reef effect is not partitioned among oysters, macroalgae, sediment and structure (CRIT L851).
- 6 of 9 sample sets were within 22 min of local low-water slack (CRIT L153).

**Raw data:** Dryad doi:10.5061/dryad.37pvmcvrq (T23 p.15) supports re-analysis.

### D2. Fodrie et al. 2017: North Carolina oyster reefs by setting

**Accounting mode ("Fodrie mode"):**
- F = ψ·B_inorg − B_org with ψ = 0.6 fixed (FOD p.3; Ware et al. 1992). Shell-to-C factor: the cored values use 0.11 of the CaCO₃ mass (Dryad workbook; FOD p.3 prints 0.95 × 0.111 = 0.1055); the alternatives 0.111 and 0.114 rescale them from 0.11.
- Positive F = source.
- Show the same fluxes run through the full carbonate ledger (Modules 1–3) next to it (ext:reef_carbon A6).
- Crediting the net change ψ·B_inorg is exact only if all lost shell dissolves (f_diss = 1). For f_diss < 1 the ledger needs the shell turnover behind the net change: the shell lost, L_core (C6, MISSING), and the new shell retained in the cores, G_core = B_inorg + L_core. Formation of G_core is a release and only f_diss of the shell lost, L_core, earns a dissolution credit.
- **NC water chemistry (T, S, TA, DIC) is MISSING**, so ψ cannot be computed for these sites. Sweep ψ over 0.6–0.82, the [C] range for estuarine water at 420 µatm.
  - The intertidal mean F moves from 7.07 (ψ 0.6) to 8.28 (0.68) to 10.41 (0.82).
  - Subtidal and fringing means become slightly *more* negative as ψ rises, because their net inorganic change is a loss credited as dissolution: −1.04 → −1.08 and −1.34 → −1.55 [C] (Dryad setting means).

**Design:**
- 19 experimental reefs (5 × 3 × 0.15 m cultch mounds) built in 1997 or 2000, plus 3 natural reefs (FOD p.2). Sampled "during 2011" (FOD p.2); the workbook annualises over 13–14 yr (1997 reefs) and 10–11 yr (2000 reefs) [R].
- Sediment beneath each reef is the no-reef control.

**Setting summary:**

| Setting | n | Age (yr) [R] | Density (per 0.25 m²) | F (mean ± s.e.) | Printed "95% CI" | B_inorg range [R] | B_org range [R] | Accretion (cm yr⁻¹) [R] | Substrate (cm NAVD88) [R] |
|---|---|---|---|---|---|---|---|---|---|
| Intertidal sandflat | 7 | 11–14 | 874 ± 159 [P]; 874.1 ± 156.3 over the 4 counted reefs [R] | +7.1 ± 1.2 | 1.0 to 13.1 | 6.49 to 21.77 | 0.88 to 2.68 | 1.15 to 3.85 | −67.4 to −50 |
| Subtidal sandflat | 3 | 10–11 | none counted [R] (FOD p.6 prints 111 ± 19 for the sink reefs) | −1.0 ± 0.4 | −2.4 to 0.3 | −0.80 to 0.44 | 0.59 to 1.22 | −0.45 to 0.55 | −76 to −73 |
| Saltmarsh-fringing | 9 | 11–14 | 111 ± 19 [P]: the 7 counted reefs, 111.3 ± 19.4 [R] | −1.3 ± 0.4 | −4.1 to 1.4 | −4.02 to 4.03 | 0.25 to 1.45 | −0.69 to 0.82 | −69 to −38 |

Sources: FOD p.1, p.5–6; Dryad doi:10.5061/dryad.7nd95 and ESM table S1; ext:reef_carbon A3a–A3b.

**Per-reef values for an empirical-bootstrap Monte Carlo** (Dryad workbook [R], the data of Fig. 3; ext:reef_carbon A3b; `src/data/fodrie2017.ts`). B = core stock ÷ age (inorganic: net of the 102.79 Mg C ha⁻¹ of cultch); F = 0.6·B_inorg − B_org (Mg C ha⁻¹ yr⁻¹); density = live oysters per 0.25 m² (2010):

| Reef | Built | Age (yr) | B_inorg | B_org | F | Elevation (cm NAVD88) | Accretion (cm yr⁻¹) | Density |
|---|---|---|---|---|---|---|---|---|
| SF1 | 1997 | 14 | 18.123 | 1.791 | 9.083 | −50.0 | 2.71 | 483.75 |
| SF2 | 2000 | 11 | 17.189 | 2.460 | 7.853 | −50.0 | 3.36 | – |
| SF3 | 2000 | 11 | 20.912 | 2.678 | 9.869 | −55.3 | 3.85 | – |
| SF4 | 1997 | 13 | 21.771 | 2.615 | 10.448 | −66.0 | 3.85 | 1018 |
| SF5 | 2000 | 11 | 13.690 | 2.441 | 5.773 | −52.2 | 3.32 | – |
| SF6 | 1997 | 13 | 8.076 | 1.401 | 3.444 | −67.4 | 2.52 | 785.5 |
| SF7 | 1997 | 13 | 6.490 | 0.878 | 3.016 | −51.7 | 1.15 | 1209.25 |
| SF8 (subtidal) | 2000 | 10 | −0.243 | 0.939 | −1.085 | −76.0 | 0.40 | – |
| SF9 (subtidal) | 2000 | 11 | 0.438 | 0.585 | −0.322 | −73.0 | 0.55 | – |
| SF10 (subtidal) | 2000 | 11 | −0.804 | 1.221 | −1.704 | −73.0 | −0.45 | – |
| SM1 | 1997 | 14 | −0.714 | 0.838 | −1.267 | −58.0 | 0.29 | 185.25 |
| SM2 | 1997 | 14 | 4.026 | 0.714 | 1.702 | −47.0 | 0.43 | 162 |
| SM3 | 1997 | 13 | 0.192 | 0.495 | −0.380 | −38.0 | −0.69 | 47.25 |
| SM4 | 2000 | 11 | −1.585 | 1.451 | −2.402 | −67.0 | 0.82 | – |
| SM5 | 2000 | 11 | −1.692 | 1.001 | −2.017 | −62.0 | 0.00 | – |
| SM6 | 2000* | 11 | −4.017 | 0.253 | −2.664 | −69.0 | 0.82 | 88 |
| SM7† | 1997 | 13 | −1.863 | 0.549 | −1.667 | −68.0 | 0.31 | 71.5 |
| SM8 | 1997 | 14 | −3.082 | 0.663 | −2.512 | −58.0 | 0.29 | 84.25 |
| SM9 | 1997 | 14 | −0.009 | 0.833 | −0.838 | −67.3 | 0.37 | 140.75 |

\* Listed as built in 2000 (ESM table S1) and annualised over 11 yr, but the workbook's raw-data sheets label it SG4-1997 and it has a 2010 density count like the 1997 reefs; over 13–14 yr its B values would be 0.79–0.85 times as large. † The workbook's inorganic total for SM7 leaves out its top 5-cm section (26.53 Mg C ha⁻¹); with it B_inorg is +0.178 and F −0.443 (C6). One fringing reef is a net source (SM2, F = +1.70). The figure readings used before (I-1…I-7, S-1…S-3, F-1…F-9 = SF4, SF3, SF1, SF2, SF5, SF6, SF7; SF10, SF8, SF9; SM6, SM8, SM7, SM4, SM5, SM1, SM9, SM3, SM2) were within 0.12 Mg C ha⁻¹ yr⁻¹ of these B values except F-7 (B_inorg read +0.2; SM9 is −0.009).

**Cultch:** 102.8 Mg inorg-C ha⁻¹ in the bottom 15 cm (FOD p.6).

**Natural reefs:** lifetime F 0.06–0.83 (0.5 ± 0.3); top-metre stocks ≈93 Mg org-C and ≈348 Mg inorg-C per ha [D] (FOD p.6; ext:reef_carbon A3c).

**Global disturbance scenario:**
- F_dist(f_diss) = C_org,mob − ψ·f_diss·C_inorg,mob, with C_org 3.71 × 10⁸ Mg (CI 2.91–4.51 × 10⁸) and C_inorg 1.39 × 10⁹ Mg (CI 1.22–1.55 × 10⁹) (FOD p.6).
- Break-even f_diss = 0.445 (mean), 0.485 (upper), 0.398 (lower) [D], i.e. 40–48%. The text says ">50%".

**MISSING:** site chemistry, hydrodynamics, wind, k; live-oyster densities for 8 of 19 reefs (all three subtidal reefs and SF2, SF3, SF5, SM4, SM5).

**Settings relevance to the team (TW1 §1.0):** the team's sites are "shallow subtidal ... clay or other fine sediment ... many on the fringes of saltmarshes". FOD describes its settings as sandy (FOD p.5: "these sandy environments") but also refers to reefs on "mudflats" (FOD p.7). Grain size is not quantified, so transfer of FOD's subtidal and fringing results to clay sites is untested (H3).

### D3. Chen et al. 2025: Bohai Bay *C. gigas* mesocosms (closed, fertilised, "full equilibration" case)

- **Geometry:** 15 mesocosms, each 10 × 10 × 1.5 m, so h = 1.5 m; PE-lined, inside a 100 × 150 m pond (CHEN p.6).
- **Treatments:** control and Oy0.5, Oy1.0, Oy2.0, Oy4.0 ind m⁻² (0.33–2.67 ind m⁻³ [D]); n = 3.
- **Period:** 8 Jun–6 Oct 2023 (120 d); sampled every 20 d between 07:00 and 10:00 (CHEN p.7).
- **Initial water:** TA 2750 ± 27, DIC 2455 ± 19 µmol kg⁻¹ (CHEN p.2).
- **Temperature path [F]:** 25.9, 26.0, 29.2, 27.9, 24.8, 23.3, 20.6 °C. **Salinity [F]:** 29.0, 29.0, 29.5, 29.8, 30.7, 29.8, 29.6 (CHEN p.2 Fig. 1A).
- **Fertiliser:** after each sampling, 1.0 mg N L⁻¹ as NH₄Cl (= 71.4 µmol N L⁻¹ [D]) and 0.25 mg P L⁻¹ as KH₂PO₄ (= 8.07 µmol P L⁻¹ [D]) (CHEN p.6). **N-source switch default: NH₄⁺** (A0).
- **Water exchange:** only top-ups for evaporation and leakage (CHEN p.6–7). The mesocosm bottoms may be open to sediment (CHEN p.2, as noted in ext:bivalve_debate C7(c)4).
- **Observed targets:**
  - FCO₂-C: +5 to +6.5 mmol m⁻² d⁻¹ on 8 Jun (efflux), moving to strongest influx of about −9 (control) and −13 to −14 (Oy2.0, Oy4.0) [F] (CHEN Fig. 1G).
  - End TA [F]: about 2755 (control), 2714, 2590, 2520, 2354 (Oy4.0).
  - Table 1 ledger (E20).
- **Consistency check [C]:** the initial state gives pH_T 8.038, pCO₂ 518.9 µatm (above 420, consistent with the observed 8 Jun efflux), Ω_cal 5.89 and in-situ ψ 0.670 (seacarb defaults). ψ at 420 µatm for this TA and S is 0.603–0.673 over 29.2–20.6 °C. The measured pH of about 8.03 is on an NBS-type scale; [C] gives pH_NBS ≈ 8.18. Treat the discrepancy as a data-quality question, not a validation failure (ext:bivalve_debate C6).
- **Known issues to display** (ext:bivalve_debate C7):
  - The +0.16 TA coefficient is used with NH₄⁺ fertiliser.
  - The NCP/NCC equations omit Δt and density, and have a flux-sign conflict.
  - The TA budget does not close: shell growth implies TA drops of 157.6 / 297.3 / 559.2 / 805.7 µmol L⁻¹ [D; C], against observed ≈38 / 188 / 235 / 388 [F].
  - Integrated FCO₂-C is only about 35–40% of CIM.
  - No CRMs; DIC measured on a TOC analyser; morning-only sampling.

### D4. Pernet et al. 2025 Appendix A: open-ocean reference water

- 15 °C, S 35, TA 2300, DIC 2080 µmol kg⁻¹, atmospheric 397 µatm, total scale, seacarb (version 3.3.3 cited) (PER p.12).
- Operations: precipitate or dissolve 100 µmol kg⁻¹ CaCO₃; show the closed and open (re-equilibrated) end-states side by side (Table A1, E5).
- Teaching overlay of three numbers for 1 mol CaCO₃ at this state: 1 (stoichiometric); closed-system Δ[CO₂]; ψ = 0.71 (ext:chem_fundamentals §6 M2).

### D5. Hooper et al. 2025 DOCCS 90% (L4) and Halloran et al. 2025 OAE / DOCCS to pH 9.5

- **L4 annual mean:** TA 2325.17, DIC 2095.78 µmol kg⁻¹, S 35.03, T 12.53 °C, P 0, total scale (HOO p.4 Table 1).
- **DOCCS 90%:** outflow DIC 209.58 at constant TA (HOO p.4).
- **Dilution:** DF = parts of ambient per part of discharge (HOO p.6 Table 2).
- **Halloran Fig. 2 stand-in:** release pH 9.5 by OAE (hydroxide) or DOCCS. Halloran's inputs are unstated, so L4 is used as a stand-in (ext:cdr_mrv A3b).
- **Precipitation triggers** (user-adjustable): brucite SI > 0 above pH ≈ 9.6; artinite above ≈9.1; hydromagnesite above ≈9.3 (SHA p.3 Fig. 2 [F], 25 °C synthetic seawater; HOO p.4).
- **Ecological overlay thresholds** (HOO p.7–8; hypothesis-generating only, HOO p.9):
  - phytoplankton DIC limitation < 0.5 mM;
  - macroalgae 150 µM DIC;
  - primary producers' upper growth limit about pH 9;
  - pCO₂ < 100 µatm.

### D6. Sharifian et al. 2022: in-situ electrochemical (bipolar-membrane) mineralisation

- **Cases (per L of base stream):**

  | Case | OH⁻ added x (mM) | CaCO₃ precipitated p (mM) | Feed DIC (mM) | Water |
  |---|---|---|---|---|
  | 1 | 4.28 | 1.66 | 2.15 | synthetic |
  | 2 | 3.42 | 1.82 | 2.15 | synthetic |
  | 3 (energy-optimal) | 2.28 | 1.39 | 2.15 | synthetic |
  | 4 (real Wadden Sea water; headline 318 ± 29 kJ mol⁻¹) | 2.28 | 1.59 | 2.7 | real |

  x = Q/F from the charge-per-volume values (SHA p.7) and p = R_DIC × DIC_i from Fig. 7A [F] (ext:cdr_mrv C6 [D]).
- **Acid-fate switch:** (a) returned to the sea or reaching it (e.g. desalination brine); (b) permanently isolated or neutralised by a non-carbonate base; (c) CO₂ stripped and stored.
- **Conditions:** 23 ± 2 °C; Visual MINTEQ; calcite Ksp 4.39 × 10⁻⁷ (Zhong & Mucci 1993) (SHA p.3, p.6).
- The synthetic water lacks boron. Do not use it for seawater-constant validation (ext:cdr_mrv C6).

### D7. Waldbusser et al. 2013: Chesapeake Bay TA box (meso- and polyhaline)

- **Present-day stocks and fluxes (WAL p.899 [6] Fig. 3):**
  - bay TA stock 9.06 × 10¹⁰ mol;
  - riverine input 6.49 × 10¹⁰ mol yr⁻¹;
  - hydrographic export 11.83 × 10¹⁰;
  - ocean-mixing import 10.29 × 10¹⁰;
  - net system uptake 4.95 × 10¹⁰ mol yr⁻¹.
- **Calcification (mol TA-eq yr⁻¹):** 3.34 × 10¹⁰ (pre-1870), 1.95 × 10¹⁰ (1880), 3.47 × 10⁸ (1988), 1.90 × 10⁹ (2002).
- **Live-shell stocks (mol TA-eq):** 9.19 × 10¹⁰, 5.22 × 10¹⁰, 9.28 × 10⁸, 4.34 × 10⁹.
- **Dissolution:** 10% yr⁻¹ of live shell.
- **Reef area:** 2.0 × 10⁸ m² (WAL p.898 [5]).
- **Calcification rate:** 2 mg CaCO₃ g⁻¹ d⁻¹ for 6 months (WAL p.898 [5]).
- **TA-eq = 2 × mol CaCO₃** is inferred, not stated (ext:reef_carbon B3c).
- **TA flushing:** ≈0.77 yr against gross export [D].
- **Not an atmospheric CO₂ budget:** TA only, no ψ (WAL p.896–900; ext:reef_carbon B7.4).

### D8. Zeebe 2012 reference waters

- **Interglacial:** TA 2284, DIC 2000, 15 °C, S 35. **Glacial:** TA 2353, DIC 2006, 12 °C, S 36 (ZEE p.152 [12]).
- **"Counterpump":** export CaCO₃ from a surface box and watch pCO₂ rise (ZEE p.146 [6]).
- **"Freshwater 3%":** proportional scaling (ZEE p.146).
- **Geological reference processes:**
  - carbonate weathering CaCO₃ + CO₂ + H₂O → Ca²⁺ + 2HCO₃⁻ (ZEE p.149 [9] Eq. 2);
  - silicate weathering plus burial: net 1 CO₂ removed per CaCO₃ buried, over 10⁵–10⁶ yr (ZEE p.150 [10] Eq. 3).
  - Label both with their timescales; they are not project-scale processes.

### D9. Chen contrast farms (for the export problem)

| Farm | Organism and culture | Density | Exchange | Implied depth [D] |
|---|---|---|---|---|
| "Sanggou Bay-like" | oysters, raft culture | 59 ind m⁻² (3.9 ind m⁻³) | half-exchange 33 d (e-fold 47.6 d [D]) | ≈15.1 m |
| "Zhangzidao-like" | Japanese scallop *Patinopecten yessoensis*, bottom sowing (not oysters) | 9.6 ind m⁻² (0.63 ind m⁻³) | flushing 8.45 d | ≈15.2 m |

Source: CHEN p.6.
- The corpus gives no shell growth for *P. yessoensis*. Applying the *C. gigas* mesocosm calcification (C2) to Zhangzidao is a placeholder of unknown transferability and must be flagged MISSING.
- Use these to show how much of the calcification and production signal leaves before equilibrating (ext:bivalve_debate C6).
- Per volume, Sanggou Bay's density exceeds Oy4.0's (2.67 ind m⁻³) [D].

### D10. He et al. 2024: Gouqi Island *Mytilus* farm (seasonal flux campaigns)

- **Air–sea flux** (+ = source): summer +13.09 ± 3.19; autumn +41.40 ± 5.23; spring −0.15 ± 0.07 mmol m⁻² d⁻¹ (HE24 p.4). No winter campaign and no control site.
- **Station inputs** (TA, DIC, T, S, wind) are in the unavailable SI. The preset is qualitative until the SI is obtained.
- **Lesson:** run full annual cycles. The equal-weight mean of the three sampled seasons is +18.1 mmol m⁻² d⁻¹ [D]; this is not an annual value (ext:ecosystem B6).

### D11. Dias et al. 2023: Minho estuary hydrology (river-dominated analogue; no carbonate chemistry)

- Discharge 300 m³ s⁻¹ mean (100 to >600); tidal range 0.7–3.7 m; area 23 km² (9% intertidal); tidal limit ~40 km; mouth salinity 25 (winter) to 32 (summer) at high tide (DIAS p.2).
- **No TA/DIC end-members.** The simulator must not present any "Minho chemistry" (ext:ecosystem C6).

### D12. Team-site template (the team's restoration program)

**Descriptors** (TW1 §1.0): shallow subtidal; clay or other fine sediment; many on saltmarsh fringes. The method is based on FOD (TW1 §1.0; TW2 opening).

**Required inputs** (all MISSING in the corpus):
- Site water chemistry: two carbonate parameters plus T, S and nutrients, through a full year.
- Depth, currents, residence time, wind.
- Oyster density, size structure and growth.
- Planted shell mass and mineralogy.
- Sediment OC and inorganic-C cores with dating or reef age.
- Remineralisation pathway indicators: denitrification, sulfate reduction, acid-volatile sulfide and pyrite.
- Macroalgae.

**Default behaviour until the inputs are filled:** run as FOD subtidal and fringing analogues with computed ψ swept over 0.6–0.82, and flag the extrapolation to fine sediment (D2).

**The team's algorithm (TW2):** it credits "part of the elevated inorganic carbon" in sediment cores beneath restored reefs as atmospheric removal. The template must expose this as a switch; it is tested in F21.


---

## E. Validation targets

**Ground rules for this section**
- Published values are the targets.
- [C] values were computed in this synthesis with seacarb 3.4.3 and are listed so the engine can be cross-checked. They must be re-run in PyCO2SYS before they are frozen.
- Status column:
  - **R** = reproduced here or by an extractor with the stated constants;
  - **P** = published target only (constants unstated, so tolerance is loose);
  - **X** = consistency or diagnostic only (not a pass/fail target).

### E1. Tomasetti et al. 2023 Table 5: the primary module-1 regression set (status R)

**Inputs:** TA, DIC, S and T as printed; P = 0; PO₄ = Si = 0.

**Constants:**
- Millero 2010 K1/K2 implemented the CO2SYS / PyCO2SYS way (SWS fit, then converted to the total scale with KS Dickson 1990 and KF Dickson & Riley 1979);
- KSO₄ Dickson 1990; total boron Lee et al. 2010;
- K0 and fugacity Weiss 1974; Ksp Mucci 1983;
- Ca from salinity;
- total pH scale.

**seacarb equivalent:** `carb(15, TA, DIC, S, T, P=0, k1k2="m10", kf="dg", ks="d", b="l10", pHscale="SWS")`, then convert SWS to total. seacarb's native total-scale "m10" fit is **not** the same (H27; ext:critique §5).

**Tolerances (ext:tomasetti A6 M1.1):** pH ±0.006; pCO₂ ±0.1 µatm (or ±0.01%); CO₃²⁻ ±0.06 µmol kg⁻¹; Ω_cal ±0.006.

**Achieved [C]:** max |ΔpH_T| 0.0054; max relative ΔpCO₂ 1.0 × 10⁻⁴; max |ΔCO₃| 0.054; max |ΔΩ| 0.0057. This agrees with two independent extractor implementations (ext:tomasetti A5; ext:critique §5).

Event times are UTC with local EDT in brackets.

| Event (UTC [EDT]) | Site | TA | DIC | S | T °C | pH_T [P] | pCO₂ µatm [P] | CO₃²⁻ [P] | Ω_cal [P] | Ω_ar [D] | RF [D] | ψ in situ [D] |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 7/16 12:30 [08:30] | SC | 2138.7 | 2053.5 | 28.95 | 25.828 | 7.64 | 1140.9 | 81.7 | 2.07 | 1.345 | 15.73 | 0.829 |
| | SR1 | 2082.4 | 2031.2 | 28.81 | 26.093 | 7.53 | 1454.3 | 63.8 | 1.62 | 1.052 | 16.77 | 0.860 |
| | SR2 | 2076.1 | 2020.21 | 28.82 | 26.056 | 7.55 | 1392.5 | 65.7 | 1.67 | 1.084 | 16.62 | 0.856 |
| 7/16 18:45 [14:45] | SC | 2022.3 | 1800.66 | 29.45 | 27.261 | 7.98 | 445.1 | 158.3 | 4.01 | 2.623 | 10.52 | 0.674 |
| | SR1 | 2023.3 | 1817.25 | 29.47 | 27.149 | 7.95 | 486.8 | 148.6 | 3.76 | 2.460 | 10.93 | 0.691 |
| | SR2 | 2027.5 | 1821.82 | 29.63 | 26.786 | 7.95 | 485.0 | 148.3 | 3.74 | 2.447 | 10.95 | 0.692 |
| 7/26 21:30 [17:30] | SC | 2106.7 | 1888.73 | 28.8 | 27.712 | 7.96 | 492.0 | 159.8 | 4.07 | 2.662 | 10.90 | 0.686 |
| | SR1 | 2071.1 | 1858.17 | 28.78 | 27.763 | 7.95 | 491.2 | 155.5 | 3.96 | 2.591 | 10.92 | 0.688 |
| | SR2 | 2060.5 | 1874.5 | 28.74 | 27.796 | 7.89 | 572.6 | 138.4 | 3.53 | 2.307 | 11.65 | 0.716 |
| 7/27 06:30 [02:30] | SC | 2146.1 | 1996.69 | 29.6 | 24.986 | 7.82 | 713.6 | 117.2 | 2.94 | 1.915 | 13.21 | 0.764 |
| | SR1 | 2063.8 | 2000.75 | 29.68 | 24.708 | 7.58 | 1264.4 | 68.1 | 1.71 | 1.111 | 16.36 | 0.849 |
| | SR2 | 2094 | 1994.97 | 29.53 | 24.757 | 7.70 | 970.3 | 87.2 | 2.19 | 1.423 | 15.07 | 0.814 |
| 7/27 10:15 [06:15] | SC | 2161.3 | 2143.25 | 29.04 | 24.8 | 7.44 | 1913.0 | 51.5 | 1.30 | 0.843 | 17.53 | 0.890 |
| | SR1 | 2122 | 2133.53 | 28.76 | 23.964 | 7.35 | 2323.7 | 40.3 | 1.02 | 0.657 | 17.35 | 0.911 |
| | SR2 | 2095.1 | 2101.67 | 28.94 | 24.117 | 7.36 | 2225.7 | 41.2 | 1.04 | 0.672 | 17.37 | 0.908 |
| 8/10 09:15 [05:15] | SC | 2106.4 | 2094.48 | 28.58 | 23.62 | 7.43 | 1874.1 | 47.5 | 1.20 | 0.773 | 17.68 | 0.895 |
| | SR1 | 2105 | 2141.64 | 28.29 | 23.242 | 7.28 | 2742.8 | 32.9 | 0.83 | 0.535 | 16.70 | 0.926 |
| | SR2 | 2103.3 | 2115.95 | 28.98 | 23.679 | 7.34 | 2315.4 | 39.4 | 0.99 | 0.641 | 17.30 | 0.912 |
| 8/11 09:15 [05:15] | SC | 2095.7 | 2077.61 | 28.25 | 24.6 | 7.45 | 1819.2 | 49.8 | 1.26 | 0.817 | 17.60 | 0.890 |
| | SR1 | 2090.9 | 2067.77 | 28.23 | 24.577 | 7.46 | 1737.1 | 51.6 | 1.31 | 0.846 | 17.57 | 0.886 |
| | SR2 | 2100.3 | 2089.06 | 28.37 | 24.503 | 7.42 | 1929.2 | 47.4 | 1.20 | 0.776 | 17.60 | 0.895 |
| 8/20 17:45 [13:45] | SC | 2108.1 | 2007.18 | 29.26 | 26.717 | 7.68 | 1031.9 | 89.4 | 2.26 | 1.477 | 14.93 | 0.811 |
| | SR1 | 2072 | 1963.6 | 28.42 | 27.883 | 7.70 | 974.0 | 93.3 | 2.38 | 1.558 | 14.54 | 0.801 |
| | SR2 | 2075 | 1982.19 | 29.03 | 26.787 | 7.66 | 1069.3 | 84.3 | 2.14 | 1.395 | 15.18 | 0.818 |
| 9/10 10:15 [06:15] | SC | 1998.7 | 2028.56 | 27.27 | 22.218 | 7.31 | 2403.1 | 31.7 | 0.81 | 0.515 | 17.04 | 0.925 |
| | SR1 | 1986.2 | 1982.92 | 27.94 | 21.704 | 7.43 | 1778.7 | 40.9 | 1.03 | 0.661 | 17.80 | 0.903 |
| | SR2 | 1972.7 | 1981.97 | 28 | 21.849 | 7.38 | 1989.8 | 36.7 | 0.93 | 0.593 | 17.55 | 0.912 |

**Sources and cross-checks**
- Printed columns: T23 p.11 (6582), checked on the page image by two extractors.
- Ω_ar and ψ: ext:critique M1-V1 (seacarb). RF: ext:tomasetti A3.5. Both are reproduced in this synthesis: ψ range 0.674–0.927 [C].
- Aggregate checks:
  - Ω_cal < 1 in 4 of 27 samples (T23 p.14);
  - Ω_ar < 1 in 12 of 27 [D; C];
  - RF 10.52–17.80 [D];
  - pH_NBS − pH_T = 0.137–0.148, mean 0.143 (Takahashi fH; ext:critique M1-V3).

### E2–E26. Other targets

| ID | Inputs (exact) | Constants / settings | Expected output | Tolerance | Source | Status |
|---|---|---|---|---|---|---|
| E2 | Same 27 samples plus Si 20 and PO₄ 2 µmol kg⁻¹ | as E1 | mean ΔpH −0.0071; mean ΔΩ_cal −0.031 | ±0.0005; ±0.002 | CRIT G5a-12; ext:critique M1-V5 | R |
| E3 | T23 7/27 06:30 UTC. SC (TA 2146.1, DIC 1996.69, S 29.60, T 24.986) minus 41.15 µmol kg⁻¹ CaCO₃ (closed): TA 2063.8, DIC 1955.54 | as E1 | pH_T 7.721; pCO₂ 894.9; Ω_cal 2.30. Then +45.21 DIC of respiration at SR1's S and T must land exactly on SR1 (7.583 / 1264.4 / 1.71) | ±0.002; ±0.5; ±0.01 | ext:tomasetti A6 M2.3 [D]; [C] gives 7.721 / 894.8 / 2.30 | R |
| E4 | Allometry M = 0.0007·H^2.4 (g, mm), CaCO₃ = 0.95·ΔM | — | SR1 97.72 → 116.83 mm gives 21.25 g; SR2 62.32 → 91.16 mm gives 20.11 g; QR 8 → 66.4 mm gives 15.6 g; QR areal 0.905 kg m⁻² yr⁻¹ at 58 m⁻²; dM/dH 0.551 at 62.7 mm and 1.317 at 116.8 mm; shell stocks 0.96 / 65.9 / 36.6 kg m⁻² | ±0.02 g | CRIT G8-17, G3-1, G8-27; ext:critique M4 | R |
| E5 | Pernet Table A1 at 15 °C, S 35, P 0. (TA, DIC) = (2300, 2080) initial; (2100, 1980) production closed; (2100, 1909) production open; (2500, 2180) dissolution closed; (2500, 2250) dissolution open | seacarb defaults (Lueker 2000 K1K2; Perez & Fraga 1987 KF; Dickson 1990 KSO₄; Uppström 1974 boron; total scale). Pernet does not state its constants; seacarb 3.3.3 is cited (PER p.12, ref. 11) | pH_T 8.05 / 7.83 / 8.01 / 8.20 / 8.08. pCO₂ 397 / 638 / 397 / 284 / 397. HCO₃⁻ 1907 / 1862 / 1759 / 1940 / 2052. CO₃²⁻ 159 / 94 / 135 / 230 / 184. From TA + 397 µatm: DIC 1909 and 2250. Calcification: ΔpCO₂ +241 µatm and ΔpH −0.22 (closed). ψ = 0.71 (DIC −171 total). Dissolution uptake 70 (Table) or 71 (text) | pH ±0.005; pCO₂ ±1.5 µatm (the "open" rows have rounded DIC); species ±1 | PER p.12 Table A1 and App. A. [C] gives 8.049 / 7.833 / 8.013 / 8.202 / 8.081; pCO₂ 397.3 / 638.3 / 398.3 / 284.3 / 396.9; HCO₃⁻ 1906.6 / 1862.0 / 1759.4 / 1939.9 / 2051.4; CO₃²⁻ 158.6 / 94.2 / 134.7 / 229.5 / 183.8; open DIC 1908.5 / 2250.0; ψ 0.714 (finite step) / 0.708 (instantaneous) | R |
| E6 | 15 °C, S 35. (a) pH_T 8.1 at any DIC. (b) TA 2300 at 280 vs 420 µatm | seacarb defaults | (a) HCO₃⁻ 90.9%, CO₃²⁻ 8.5%, CO₂ 0.6%. (b) HCO₃⁻ share 89.5% → 92%; CO₂(aq) +50%; HCO₃⁻ +7%; anthropogenic share ≈6% | ±0.1 percentage points | PER p.2, p.4. [C] gives 90.87 / 8.50 / 0.63; 89.50% → 91.96%; +50.0%; +6.7% (taking ppm as µatm) | R |
| E7 | Hooper Table 1 at S 35.03, T 12.53 °C, P 0. Inflow TA 2325.17, DIC 2095.78; outflow TA 2325.17, DIC 209.58 | seacarb defaults (Uppström boron; Lee 2010 boron fails: pH 8.0968, HCO₃⁻ 1919.48 [C]). Hooper does not state constants; seacarb 3.3.0 cited | Inflow: pH 8.1, HCO₃⁻ 1917.65, CO₃²⁻ 164.14, "pCO₂" 346.01. Outflow: pH 10.91, HCO₃⁻ 3.75, CO₃²⁻ 205.83, pCO₂ 0.001 | pH ±0.005 (inflow), ±0.006 (outflow, Kw convention); HCO₃⁻ ±0.06 at outflow; species ±0.1%; pCO₂ ±0.5%, compared against **fCO₂** | HOO p.4. [C] gives 8.1026 / 1917.66 / 164.13 / pCO₂ 347.32, fCO₂ 346.03; outflow 10.9075 / 3.77 / 205.81 / 0.00107 | R |
| E8 | Mix the outflow with ambient (inflow) water at DF = 0.1, 1, 10, 100, 1000 (parts ambient per part discharge) | mass-weighted mixing | DIC 381.05; 1152.68; 1924.31; 2077.1; 2093.9 µmol kg⁻¹; TA constant | exact | HOO p.6 Table 2 | R |
| E9 | Same mixing line, before gas exchange | as E7 | Peak Ω_cal ≈19.5–19.6 and Ω_ar ≈12.5 at DF ≈0.69–0.70; CO₃²⁻ peak ≈820. At DF 9.9: pH ≈8.41, CO₃²⁻ ≈276, HCO₃⁻ ≈1641, pCO₂ ≈153. Threshold DFs [D]: pH 9.0 at 1.94; pCO₂ 100 µatm at 5.97; DIC 0.5 mM at 0.182; DIC 1.3 mM at 1.370; CO₃²⁻ within 10% of ambient only at DF ≈73. Total DIC deficit conserved (1886.2 µmol per kg of discharge) at every DF | ±2% (digitised) | HOO p.6 Fig. 4 [F]; ext:cdr_mrv B3, D2 [D] | R (extractor solver) |
| E10 | L4 stand-in: OAE (hydroxide) and DOCCS each to release pH 9.5; then re-equilibrate to the inflow pCO₂ | as E7 | OAE: ΔTA +1610; DIC ×1.637 after equilibration; uptake 1336 µmol kg⁻¹ (0.829 per TA); HCO₃⁻ ×1.57; CO₃²⁻ ×2.47–2.52. DOCCS: 958 removed (45.7%); DIC ×0.543–0.563; CO₃²⁻ ×4.70 | ±4% (figure-digitised targets) | HAL p.4 Fig. 2 [F]; ext:cdr_mrv A3b. [C] gives ΔTA 1610.2, ×1.637, 1335.6 (0.829); 957.8 (45.7%) | R (stand-in inputs) |
| E11 | Zeebe worked examples (P = 1 atm; Zeebe gives "ppmv", so test both pCO₂ and xCO₂ readings). V2: TA 2284, DIC 2000, 15 °C, S 35. V3: TA 2353, DIC 2006, 12 °C, S 36. V4: DIC 2400, pCO₂ 2000, 15 °C, S 35. V5: DIC 4900, pCO₂ 2000, 15 °C, S 35 ("same Tc and S", p.145). V6: pH_T 8.3, pCO₂ 200, 15 °C, S 35 (p.153). V7: pH_T 8.0, pCO₂ 525, 19 °C, S 35 (p.153). Zeebe prints S 35 for all four | constants unstated; the sidebar uses Mojica Prieto & Millero pK* (5.94, 9.13 at 15 °C) | V2: pCO₂ 280, pH_T 8.17, CO₃²⁻ 198. V3: 200, 8.30, 238. V3 Ω about 20% above V2. Ω_cal: V4 1.1, V5 4.5, V6 6.1, V7 4.6 | pH ±0.01; pCO₂ ±5; CO₃ ±2; Ω ±0.1 (looser for V6/V7, which use the pH–pCO₂ pair) | ZEE p.145 [5], p.152 [12], p.153 [13]. [C] with Lueker: 280.3 / 8.173 / 198.4; 199.9 / 8.302 / 238.9; ratio 1.195; 1.07; 4.45; 6.04; 4.53. With Millero 2010: 278.6 / 8.174 / 198.3; 199.4 / 8.301 / 239.1. With Mojica Prieto 2002: V2 pCO₂ 286.8 (H28) | R (Lueker / Millero 2010) |
| E12 | Zeebe V8: DIC 2000, pH_T 8.2, 15 °C, S 35. Compute TA, then apply (ΔTA −2, ΔDIC −1) closed | any standard set with borate | Δ[CO₂] ≈ +0.03 µmol per µmol CaCO₃. A result near 0.044 means borate is missing from TA (ext:chem_fundamentals §3e item 3 [D]) | ±0.003 | ZEE p.146 [6]. [C] gives TA 2300.6; Δ[CO₂] 0.0301 (Lueker), 0.0300 (Millero 2010), 0.0295 (Mojica Prieto); ψ at the same state 0.631 | R |
| E13 | ψ / β identities at any state | engine | ψ(finite, n → 0) = 2β − 1 = 2/s − 1 within 0.001. ψ_finite(100 µmol) ≥ ψ_inst. Reference [C] values: Pernet initial β 0.8538, s 1.171, ψ 0.708; L4 β 0.851, ψ 0.702, RF 11.356; Shinnecock SC-mean at 420 µatm and 25.3 °C, T23-CO2SYS-M10 preset: β 0.838, s 1.194, ψ 0.676 (seacarb's native total-scale m10 gives 0.8395 / 1.191 / 0.679, H27); Zeebe Fig. 1 origin s 1.222, ψ 0.637 | 0.002 | ext:bivalve_debate A6; ext:reef_carbon A4; ext:biomineralization §0; [C] | R (internal) |
| E14 | Egleston et al. (2010) buffer factors (mmol kg⁻¹) | seacarb `buffesm` | Shinnecock SC-mean at 420 µatm: γ_DIC 0.175, β_DIC 0.209, ω_DIC −0.259, γ_ALK −0.209, β_ALK −0.226, ω_ALK 0.246, R 10.674. Pernet initial: 0.181, 0.212, −0.256, −0.212, −0.227, 0.244, R 11.487. L4: 0.185, 0.217, −0.263, −0.217, −0.232, 0.250, R 11.356. T23 SC 9/10 in situ: 0.119, 0.124, −0.129, −0.124, −0.121, 0.118, R 17.037 | 1% | [C] only; no published Egleston values in the corpus | X (cross-check) |
| E15 | Critique sensitivity runs: TA 2100, S 28.8, T 25 °C, starting at pH_T 7.4 / 7.8 / 8.1 | as E1 (CO2SYS-style Millero 2010) | Apply (ΔTA −34, ΔDIC 0): ΔpH −0.117 / −0.093 / −0.061. Apply (−34, −17): −0.060 / −0.043 / −0.027. Apply (−35.6, −9.8) and (−33.1, −14.2): −0.090 / −0.069 / −0.044 and −0.066 / −0.049 / −0.031. At TA 2100, S 29, T 25: pCO₂ 400 gives pH_T 8.03, Ω 4.28; 750 gives 7.80, 2.72; Ω 1.19 at 2000 and 1.01 at 2400; pH_T 7.1 / 7.2 give Ω 0.61 / 0.76; NBS 7.5 → total 7.358; total 7.5 → NBS 7.642. TA 2100, pCO₂ 3500, S 30, 22 °C: pH_T 7.16, NBS 7.30. TA 2300, pCO₂ 2856, S 32, 25 °C: pH_T 7.29, NBS 7.43, Ω_ar 0.69 | ±0.001 pH; ±0.01 Ω | CRIT G2-3, G2-5, G6a-9, G7-5a/b, G5b-8; ext:critique M1-V6 to V13 (all verified in seacarb). [C] repeats −0.1173 / −0.0931 / −0.0615 and −0.0597 / −0.0434 / −0.0272 | R |
| E16 | Critique reconciliation calculations | — | (a) 22.2 kg CaCO₃ m⁻² yr⁻¹ over 2 m at ρ 1018.5 = 24.8 µmol kg⁻¹ h⁻¹ TA (49.5 if doubled; 60.3 if all within 150 d). (b) Residence needed: 0.57–1.39 h for ΔTA −34.35; 1.37–3.32 h for −82.3. (c) ΔTA 0.17–3.4 µmol kg⁻¹ at 2–20 cm s⁻¹ over 5 m. (d) Slack-water residence 0.33 h (×2.4 = 0.80 h) for L = 5 m at U₀ = 5 cm s⁻¹. (e) Tidal-prism current 5.6 cm s⁻¹. (f) Three-tracer closure for 7/27 SR1 (ΔTA −82.3, ΔDIC +4.06, ΔAOU +6.7, RQ 1): c = 79.7, r = 6.7, a = 77.1. (g) OLS ΔTA = 0.480·ΔDIC − 25.0 (SE 0.218, 6.29; r² 0.233; p 0.0426); RMA 0.995; inverse OLS 2.064; decomposition SDs 13.6 / 24.0, covariance −5.7. (h) 9 of 18 single-point deletions give p > 0.05. (i) Salinity correction at 46.6 for 8/20 SR1: −36.1 → +3.0. (j) Food–TA coupling at 5 L h⁻¹ with ×2 summer rate: 83.5% depletion. (k) Product SDs 10.5 / 17.2 at ρ 0.198 / 0.825 | as printed | CRIT G4-1, E7–E9; G5b-2, E19; G5a-1 to G5a-5; G4-3; G4-7; ext:critique §6 (all reproduced in `arith.py`). [C] repeats (a) = 24.84 | R |
| E17 | Process-lab unit tests | engine | (a) Marin form Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺ and Moore form 2HCO₃⁻ + Ca²⁺ → CaCO₃ + CO₂ + H₂O give identical (−2, −1); the metabolic-C route (P1 + P7) equals the vector sum. (b) Redfield: +17 / −15 TA per 106 C (production on NO₃⁻ / NH₄⁺); +15 / −17 for respiration to NH₄⁺ / NO₃⁻. (c) Organic N → NH₄⁺ → NO₃⁻ → N₂ = 0 TA per N. (d) Sulfate reduction + reoxidation = aerobic vector. (e) OH⁻ (+1, 0); DOCCS (0, −1); mixing conserves deficit × mass when the end-members share TA, T and S (B6 rule 1) | exact | MAR p.14; MOO p.2, 6; PER p.12–13; CHEN p.6 Fig. 4; T23 p.13; ext:biomineralization D2, D5; ext:ecosystem D4; ext:cdr_mrv D1 | R (algebra) |
| E18 | Fodrie bookkeeping: F = 0.6·B_inorg − B_org | ψ fixed 0.6 | Setting means of the Dryad per-reef values [R]: (15.18, 2.04) → 7.07 (printed 7.1); (−0.20, 0.92) → −1.04 (−1.0); (−0.97, 0.76) → −1.34 (−1.3). Reefs, against the workbook's own F column: SF4 (21.77, 2.615) → 10.4476; SF7 (6.49, 0.878) → 3.0164; SM6 (−4.02, 0.253) → −2.6635 (±0.0001). Disturbance: (3.71 × 10⁸, 1.39 × 10⁹, f_diss 1) → −4.6 × 10⁸ Mg C (printed −4.61 × 10⁸; −16.9 × 10⁸ Mg CO₂). f_diss 0 → +3.71 × 10⁸. Break-even 0.445 / 0.485 / 0.398 (±0.001; exact 0.4448 / 0.4849 / 0.3975). Shell-to-C basis 0.11 (the workbook; FOD p.3 prints 0.1055) vs 0.114 (stoichiometric) | ±0.05 (per-reef F ±0.0001; break-even ±0.001) | FOD p.5–6; Dryad doi:10.5061/dryad.7nd95; ext:reef_carbon A6 V-F1 to V-F7 | R |
| E19 | Waldbusser TA budget | — | 6.49 − (11.83 − 10.29) = 4.95 × 10¹⁰ mol yr⁻¹. Calcification ÷ sink = 67%, 40%, 0.7%, 4%. 10% × 9.19 × 10¹⁰ = 14% of riverine input. SLR method ≈ half the biomass method (1.66 vs 3.34 × 10¹⁰). Allometry 76.4 mm → 49.4 g (computes 49.8) | ±1% (sink); the shares ± half a unit of the last printed digit: 67 ± 0.5, 0.7 ± 0.05, 4 ± 0.5 percentage points, and 40 ± 1 (printed "about 40%"; computes 67.47, 39.39, 0.701, 3.84); 14 ± 1 | WAL p.899 [6]; ext:reef_carbon B6 V-W1 to V-W5 | R |
| E20 | Chen ledger from Table 1 (mg C m⁻² d⁻¹; 120 d) | — | CIM_F / C_shell = 2.77, 2.63, 2.52, 1.63 (mean 2.39). CIM_F / NCC = 1.94, 1.27, 1.38, 0.97 (mean 1.39). CIM_control ≈15.0 g C m⁻². **Diagnostic X:** shell growth implies TA drops of 157.6 / 297.3 / 559.2 / 805.7 µmol L⁻¹ at h = 1.5 m, vs observed ≈38 / 188 / 235 / 388 [F]. Integrated FCO₂-C is ≈35–40% of CIM | ±0.02 | CHEN p.5 Table 1; ext:bivalve_debate C6, C7 [D]; [C] repeats the TA drops | R / X |
| E21 | Moore conversions | C/CaCO₃ 0.120; CO₂/CaCO₃ 0.4397 | 296 g shell → 35.5 g C. 11 Mt shell yr⁻¹ → 1.32 Mt C (4.84 Mt CO₂-eq), **gross stored C**. 10,000 t mussels at 36.5% shell → 3.65 × 10⁷ mol CaCO₃ = 1606 t CO₂-eq gross, and a **net committed release of +ψ × 1606 t**. At 50% shell → ≈2199 t (exposes MOO's internal inconsistency). 576,930 t shell × 12% → 69,232 t C, not MOO's 45,124 | exact | MOO p.7, p.9, p.11; ext:biomineralization D5 | R |
| E22 | Air–sea flux unit test: k 10 cm h⁻¹, K₀ 0.03 mol kg⁻¹ atm⁻¹, ΔpCO₂ +100 µatm, ρ 1025 | — | SI form 7.38 mmol m⁻² d⁻¹; conventional form 7.20; ratio exactly ρ/1000; HE24's literal Eq. 1 gives 7380 (do not reproduce) | exact | ext:ecosystem D4 item 1 | R |
| E23 | Sharifian streams (x, p) as in D6 | linear β·ΔTA − ΔDIC | Base-only return ΔTA = +0.96, −0.21, −0.51, −0.90 mM for cases 1–4. With L4 β = 0.851 [C]: base-only uptake 2.48 / 1.63 / 0.97 / 0.82 mM; acid-returned release 1.17 / 1.28 / 0.98 / 1.12 mM | ±0.01 | SHA p.5–8; ext:cdr_mrv C7, D1 (case 3 and 4 values 0.96 / 0.83 / 0.98 / 1.11 reproduce) | R (derived) |
| E24 | Module-3 linear time constants: TA 2100, S 29, 25 °C at pCO₂ 400 / 1000 / 2000 µatm; h = 2 m; k = 2 and 5 cm h⁻¹ | seacarb defaults | B = 15.08 / 4.45 / 2.04; τ_CO₂ = 62.8 / 18.5 / 8.5 d (k = 2) and 25.1 / 7.4 / 3.4 d (k = 5); τ_O₂ = 4.17 d / 1.67 d. Critique's factors: 15.2 / 4.5 / 2.1 | ±3% | [C]; ext:critique §6 M3 [D]; CRIT G5b-5 | X (cross-check) |
| E25 | Minor-Point finite-step check: Shinnecock SC-mean (TA 2098.2, S 28.8, 25.3 °C) equilibrated with 420 µatm (DIC 1870.4); calcify 50 µmol kg⁻¹ | E1 constants | Calcification alone: pCO₂ → 519.1 µatm; eventual release 33.96 (ψ_eff 0.679). Plus 43.09 µmol kg⁻¹ NO₃⁻-fuelled production (net ΔTA = ΔDIC = −93.09): pCO₂ → 384.5; eventual uptake 14.94. With NH₄⁺-fuelled production 58.24: pCO₂ → 378.8; uptake 17.34 | ±0.1 | [C] (`verify_synth.R` §6) | X (illustration) |
| E26 | Chen initial state: TA 2750, DIC 2455, S 29.0, T 25.9 | seacarb defaults | pH_T 8.038; pH_NBS ≈8.18; pCO₂ 518.9 µatm (efflux, consistent with the sign of observed FCO₂-C on 8 Jun); Ω_cal 5.89. Measured pH ≈8.03 on an NBS-type scale | — | CHEN p.2, p.7; [C] | X (data quality only) |

---

## F. Claims to test

**Format.** Each claim states who makes it (with source), the simulator test, and what result would support or refute it. The last column gives the current state of evidence in the corpus, neutrally. The vectors are in A1; the committed-flux formula is in A2. "Break-even" values are [C] at Shinnecock SC-mean water, 420 µatm, 25.3 °C.

### F1. Claims table

| ID | Claim (who) | Test in the simulator | Supports the claim if | Refutes the claim if | Corpus evidence now |
|---|---|---|---|---|---|
| F1 | Shell carbonate C is sequestered atmospheric CO₂ (MOO p.1, 6–7, 9; PL03 p.299 item 6; HE24 p.2 and Fig. 3; CHEN p.1, p.6; HE25 component ④) | P1 in Module 2; ledgers L1 vs L4/L7 at any state | F_out(P1) ≤ 0 at the equilibration state, **or** an external alkalinity source is shown to have supplied the 2 TA per CaCO₃ (silicate weathering, ZEE p.150 Eq. 3; added hydroxide) | F_out(P1) = ψ > 0. Computed ψ is 0.60–0.93 for every seawater state in this corpus [C] | **Refuted as atmospheric removal on human timescales; storage is real.** Agreement: PER p.4; ZEE p.146; FOD p.2; WAL p.896; HAL p.5 (shells listed as an alkalinity-consuming feedback); MOO's own foraminifera example exports protons (MOO p.3). ZEE p.146 adds that CaCO₃ burial removes carbon from the ocean–atmosphere system only on a million-year timescale, with silicate weathering supplying the alkalinity (ZEE p.150 Eq. 3) |
| F2 | Calcification releases 1 mol CO₂ per mol CaCO₃ (POM p.9 [10]: the second bicarbonate is released "into the environment as CO₂"; the reaction as printed in PER p.2 Eq. 5 and HE24 p.2, which both give a smaller release on the same page: PER p.2 "<1 mole", HE24 p.2 0.6 mol) | Module 1 ψ; closed vs open states | ψ → 1 at the site's equilibration state (possible only in poorly buffered, high-pCO₂ water) | ψ < 1 | **Overstated.** ψ < 1 everywhere computed: 0.60 (280 µatm) to 0.93 (in-situ high-pCO₂ Shinnecock water). The 1:1 reading overstates the release by ≈1/ψ. PER itself says ψ < 1 (PER p.2, p.12) |
| F3 | Zeebe's closed-system rise of ≈0.03 mol CO₂* per mol CaCO₃ measures calcification's effect on atmospheric CO₂ (a possible reading of ZEE p.146; the figure is quoted in TW1 §1.1.4, which does not draw this conclusion) | E12: closed-system Δ[CO₂] vs ψ at the same state | — (the two numbers answer different questions) | ψ at the same state = 0.631 vs Δ[CO₂] = 0.0301 [C], about 21× | **Different quantities.** 0.03 is the closed-system rise in [CO₂] before gas exchange; the CO₂ released is ψ. Zeebe states CaCO₃ production raises atmospheric CO₂ (counterpump, ZEE p.146). TW1 quotes the 0.03 and the counterpump sentence but not that statement |
| F4 | ψ = 0.6 is a usable constant (FOD p.3, after Ware et al. 1992; HE24 p.2) | ψ grid (B4); Monte Carlo with computed ψ | Site ψ ≈ 0.6 | Site ψ differs materially | 0.6 is at the low end. Estuarine water at 420 µatm gives 0.64–0.89 [C]; Shinnecock-type water 0.68 (25 °C) to 0.82 (5 °C). A higher ψ raises FOD's intertidal source (7.1 → 8.3 at ψ 0.68) and slightly deepens subtidal and fringing sinks [C] |
| F5 | Calcification CO₂ goes to the air at the same time as calcification (HE24 p.2: "simultaneously releasing 0.6 mol of CO₂ into the atmosphere") | Module 3 pulse; realised vs exported (B5) | τ_eq short compared with the accounting period and with τ_res (realised fraction → 1) | τ_eq of weeks or longer; with τ_eq ≳ τ_res the release happens downstream | **Timing overstated, but direction right.** pCO₂ rises at once; gas release takes τ_eq ≈ 24–61 d (2 m, k 2–5 cm h⁻¹) [C]. Release is delayed and displaced, not cancelled (HAL p.2, p.5). PER p.4 calls the emission into seawater "immediate" but puts air–sea equilibration at "weeks to years", consistent with this |
| F6 | Oyster regulation of calcifying-fluid chemistry (CF pH control, CA, urease, microbial denitrification and sulfur metabolism, metabolic CO₂) offsets the external TA:DIC change, so oysters act like a buffered or treated system (TW1 discussion of Pernet Point 1; TW2 items 1, 3, 4; MOO p.2–3, p.8) | Mechanism dropdown with the vector-invariance unit test (E17a); internal-fluid mode | A mass-balanced pathway is shown in which the 2 acid equivalents per CaCO₃ are permanently kept from external water over the averaging period, **or** the animal exports TA beyond its N-excretion alkalinity (P17) | The animal is at steady state over the averaging period, so its acid must leave | **No corpus source shows such a pathway.** Internal pools are 5–6 orders of magnitude smaller than the shell they would buffer (ext:biomineralization §0.5). Marin lists the routes for the calcification proton: uptake into mantle cells by H⁺-ATPases, conversion to CO₂ by carbonic anhydrase that diffuses into the medium or into mantle tissue, and NH₃ neutralisation (MAR p.14 [j.1111]). None stores acid permanently, so at steady state the acid must leave the animal (mass balance; Marin does not state this). UNZ CF CO₂ (≈100–850 µmol kg⁻¹) exceeds seawater's (≈10–180), so CO₂ diffuses out. UNZ reports gene expression, no fluxes, and only *assimilatory* sulfate reduction (ext:biomineralization B4, B7) |
| F7 | **"Minor Point"** (TW3): accompanying processes shift the net ΔTA:ΔDIC from 2:1 toward 1:1, which lowers pCO₂ and draws CO₂ down, making a net sink | Box F2 below | See F2 | See F2 | Directionally correct chemistry with the wrong threshold. The answer depends entirely on which real, permanent, additional processes supply the offset; permanence- and additionality-qualified rates for these sites are MISSING in the corpus (H-B), so the point is unverified rather than refuted |
| F8 | Oyster calcification is analogous to electrochemical carbonate precipitation followed by alkalinity treatment (TW2 item 1; TW1; TW3 question) | Box F3 below; D6 acid-fate switch | — | — | Equivalent **only** to the "acid returned" case |
| F9 | Using metabolic CO₂ in shell (<10%, up to 37%, 45–61% in some clams; "reabsorb up to 30%") reduces CO₂ release (TW2 item 6; PER p.4 values; WAL p.896 10–30%) | P1 + P7 summed vs P1 with P7 respired to the water (E17a) | Never, in the external budget | The two vectors are identical | **Refuted as an offset** (PER p.12–13 App. B; ext:biomineralization §0.4). It changes isotopes and provenance only |
| F10 | Bivalve respiration is a net emission (life-cycle and organism budgets; PER p.7–8) **vs** respiration is irrelevant (MOO p.9–10) | Counterfactual respiration fraction f_resp (C7) | Net emission: the filtered OM would otherwise have been buried or exported (f_resp → 1). Irrelevant: it would have been respired within the boundary anyway (f_resp → 0) | — | **Unresolved; MA.** Neither side measured the counterfactual (HES p.1180 heterotroph framework; ext:ecosystem D5) |
| F11 | Biodeposition followed by OC burial makes reefs or farms sinks (FOD p.4–6; CHEN p.3–5; HE24; HE25 ③) **vs** only a small fraction is sequestered and the fate must be assessed locally (PER p.7) | OC burial with ε_bur, f_cf, f_alloc and decay (permanence); compared with ψ·net CaCO₃ | Additional, permanently buried OC ≥ ψ/(1 + β·r_TA) per mol net CaCO₃: 0.68 (TA-neutral), 0.60 (NO₃⁻-fuelled), 0.77 (NH₄⁺-fuelled) [C] over the horizon | Burial is below break-even, or not additional (f_cf → 1), or decays within the horizon | **Open; MA.** FOD's 0.3–2.7 Mg C ha⁻¹ yr⁻¹ is decadal accumulation including the TAZ, not burial. CHEN traps measure gross deposition. HE24 shows faster label transfer with mussels (≈3.4× [D]), but its RC/TC rise is explained by TC loss (ext:ecosystem B4 item 6). Burial efficiency is MISSING |
| F12 | Co-located producers take up calcification and respiration CO₂ ("coupled autotrophy"), so it never reaches the air (TW1 discussion; TW2 item 2; POM p.16–17 diel coupling) | Add P3/P4/P27 production; credit only if (a) production is additional and (b) its C stays out of the water | Production is CO₂-limited or rises *because of* the reef (e.g. nutrient regeneration), **and** the extra OC is sequestered | Production is nutrient-limited and unchanged, or the OC is respired within the horizon; then the net equals calcification alone | **Unsupported as a general offset.** PER p.7: production is rarely CO₂-limited, and if phytoplankton use bivalve CO₂ they do not take up the CO₂ they otherwise would. HES p.1185 [7] makes the same point. CHEN p.3 found higher NCP at moderate densities, but in fertilised, closed mesocosms |
| F13 | Denitrification and N excretion are indirect sinks (PER p.7 "need local verification"; PL03 p.299; TW1 §1.1.5) | N-species tracking (P8–P12); N-limitation coupling | External NO₃⁻ denitrified ≥ ψ/β = 0.81 mol per mol CaCO₃ relative to aerobic remineralisation [C], **and** the lost N does not reduce C fixation by more (≈6.6 mol C per mol N at Redfield; ext:ecosystem A6) | Denitrification is coupled to local nitrification of ammonified N (0 TA net, P11), or N loss suppresses production | **Open; rates MISSING.** Both effects must be computed (ext:ecosystem D5) |
| F14 | Leaving or returning shell to the sea lets it dissolve, which compensates calcification CO₂ (PER p.7; TW2 item 7, after WAL p.895; WAL p.896, p.900). For shell formed in the same system this returns TA removed earlier ("regeneration", WAL p.896); only shell formed outside the boundary adds new alkalinity | P2 with k_diss, f_diss, shell provenance and the counterfactual dissolution of imported shell f_cf,shell; Ω dependence (MISSING) | Measured dissolution of shell formed **outside** the boundary (or whose formation CO₂ is already booked) that equilibrates in the water: F_out −ψ per mol (an uptake), for the part that would not have dissolved without the project | The shell does not dissolve (Ω > 1, or it is buried below the TAZ) | **Open.** T23 found no consistent dissolution signal in overlying water (T23 p.14); the instances it cites as possible regeneration had negative ΔTA (ext:tomasetti A7.12), although Ω_ar < 1 in 12 of 27 samples. For the reef's own shell, dissolution only returns the system to its state before calcification (net ≈0 over the cycle). Dissolution kinetics vs Ω are MISSING. PER's proposal is itself unverified (ext:bivalve_debate A7.3) |
| F15 | Subtidal and saltmarsh-fringing reefs are net sinks; intertidal sandflat reefs are sources (FOD p.1, p.6); this underpins the team's method (TW1 §1.0) | D2 preset; reef-level bootstrap; computed ψ; f_diss for cultch loss; f_cf; organic-C decay | P(F < 0) is high for subtidal and fringing reefs across plausible ψ, f_diss, f_cf and decay | Results cross zero once the uncertainties are included | **Mixed.** Printed intervals for both sink settings include 0 (FOD p.5). Of the two sink settings, the t-CI of the mean excludes 0 for fringing only (−2.2 to −0.4) [C]; the intertidal source mean also excludes 0 (4.2 to 10.0). About 44% of the fringing sink is cultch-loss credit (ext:reef_carbon A3c); with no dissolution credit F is −0.92 (subtidal) and −0.76 (fringing) [D] (Dryad means). Natural reefs are slight sources over their lifetime (FOD p.6). ψ is fixed, not measured |
| F16 | Reef community calcification drives the observed TA, pH and Ω deficits (T23 p.1, p.10) **vs** the deficits are too large for local calcification at realistic currents, oxygen is inconsistent, and a site effect cannot be excluded (ext:critique §2 K2–K5) | Transit-time kernel ΔTA = 2G/(M·h·ρ)·L/u with distributions for u, h, L and m_s; three-tracer closure (E16f); food–TA coupling | Calcification explains the deficits if u ≲ 0.5 cm s⁻¹ or water is confined near the bed with h ≈ 1 m (giving tens of µmol kg⁻¹), and AOU is consistent | u ≥ 2 cm s⁻¹ with full mixing at h = 2 m gives 0.2–3.4 µmol kg⁻¹, and the O₂ mismatch persists | **Unresolved.** The critique's best defence still leaves a 2–4× gap (CRIT L194). Slack-water parcels give 16–40 µmol kg⁻¹ at the doubled rate (CRIT G4-1). Modelled currents of 0.2–6 cm s⁻¹ are not validated. The 02:30 sample fails on oxygen independently (ext:critique §2 K4) |
| F17 | Oyster farming is an mCDR hotspot; organic production sequesters 2.39× the shell C (CHEN p.1, p.5) | D3 preset; stock ledger (CIM) vs durable ledger; N-source switch; f* = ψ / (SOC_F / C_shell) | The durable ledger is negative after charging ψ × CaCO₃ and crediting only buried OC | f* is not met. f* = 37–60% of trap SOC must be buried permanently, using ψ 0.60–0.67 computed for Chen water at 420 µatm over 29.2–20.6 °C [C]; 43–63% with PER's ψ 0.71 ([D]; ext:bivalve_debate C6). Or the TA-budget gap reflects bottom TA/DIC input | **Overstated as framed.** The 2.39 includes shell in its numerator, and CIM is a stock change. Integrated FCO₂-C is only 35–40% of CIM. But the oyster treatments' influx relative to control was measured directly in closed systems (ext:bivalve_debate C7(f)) |
| F18 | Mussel farming is "definitively blue-carbon positive" (HE24 p.2); the 3M framework (HE25 p.1–2) | D10; full annual integration; a control site required | Annual incremental flux (farm − control) < 0 | Sampled seasons: +13.09, +41.40 and −0.15 mmol m⁻² d⁻¹, no winter, no control | **Not supported by its own data.** Critics cannot use the summer and autumn sources against farms either, because there was no control (ext:ecosystem B7) |
| F19 | Sediment chemoautotrophic C fixation adds a sink (HE25 ②; HE24 gene data) | Model it as internal recycling, capped by reductants from OM oxidation | Reductants come from outside the boundary (none shown) | Always otherwise | **Refuted as atmospheric removal** (ext:ecosystem B6, D1). Gene abundance is not a rate; R² is 0.06–0.07 (HE24 p.7) |
| F20 | No measured efflux over a reef means no CO₂ release (implicit on both sides) | Module 3 ledgers L3–L6 | τ_eq ≪ τ_res and the local flux is measured over the full equilibration | Release is realised downstream (τ_eq ≳ τ_res) | **Refuted as an inference.** Local flux can be ≪ ψ·G (HAL p.2, p.5). The same applies to claimed uptake |
| F21 | Part of the elevated inorganic C in sediment cores beneath restored reefs counts as atmospheric CO₂ removal (the team's algorithm, TW2 opening: "part of the elevated inorganic carbon") | D12 switch with a provenance option for that C (signs in F_out, + = release): (a) shell formed on the reef: +ψ at formation (a release), and burial forgoes the −ψ (uptake) of dissolution; (b) imported or planted shell: 0 at placement, burial vs dissolution counterfactual; (c) avoided calcination or incineration (PER p.7): avoided emission, unquantified in the corpus; (d) authigenic carbonate from anaerobic alkalinity: P13 + P1 = (0, +1) per S, a source | The inorganic C comes from an **external** alkalinity source or an avoided-emission counterfactual that is documented and quantified separately from removal | It is shell formed within the project. FOD's own accounting books inorganic accumulation as a **source** (+0.6 per mol C; FOD p.3) | **No corpus source supports counting it as removal.** On project timescales FOD, ZEE p.146, PER p.4 and WAL p.896 all treat it as a source or as storage; ZEE p.146 notes that CaCO₃ burial removes carbon from the ocean–atmosphere system only on million-year timescales, with silicate weathering supplying the alkalinity (ZEE p.150 Eq. 3). The neutral path is to quantify any avoided-emission counterfactual separately |
| F22 | Siting on shallow subtidal, fine-sediment, saltmarsh-fringe reefs yields sinks, following FOD (TW1 §1.0) | D2 and D12; P(F < 0) with site data | Site data show B_org ≥ ψ·B_inorg plus incremental terms, with P(F < 0) high | Site data cross zero or show net inorganic accumulation | **Untested extrapolation.** FOD's settings were sandy or mudflat with grain size unquantified (FOD p.5, p.7); the team's sites are clay (H3) |
| F23 | Only about 6% of the HCO₃⁻ pool is anthropogenic, so shell C is not atmospheric (PER p.4) | None needed: the vector is independent of provenance | — | — | The numbers reproduce ([C] 89.50% → 91.96%; +50.0% CO₂; +6.7% HCO₃⁻) but provenance is **not** the deciding argument (ext:bivalve_debate A7.2). The team (TW1) agrees that provenance is irrelevant. The vector and ψ decide (F1) |
| F24 | Bivalve farming is not a CO₂ sink (PER title; supplier email quoted in TW1) | Farm preset (D3) vs reef presets (D1, D2); ledgers | Σ durable ≥ 0 in every setting | Any setting robustly < 0 | **Mixed.** Farms with harvest: shell and tissue are not sinks (PER p.7). Whether a farm is a net sink depends on biodeposit burial and ecosystem terms that are open (F11, F17); PER itself notes that biodeposits can store carbon in suboxic or anoxic sediment, to be assessed locally (PER p.7), and that the net source or sink status depends on seasonality and local factors (PER p.8). Reefs: FOD is mixed, and PER counts FOD as finding "both" outcomes (PER p.4). **No reef study in the corpus measured air–sea flux** |
| F25 | Calcification makes every reef a CO₂ source (not stated in this form in the corpus; closest is PER p.8: shellfish "are sources of CO₂, even when the whole ecosystem is considered", while PER p.4 reports FOD's reefs as either sources or sinks. Listed as an overreach to avoid: gross calcification, 1:1, ignoring dissolution and burial) | Net calcification G − D; computed ψ; OC burial | FOD-style budgets with computed ψ remain positive in every setting | FOD subtidal and fringing means are negative on the authors' own accounting | **Overreach** (ext:reef_carbon A7.12; ext:chem_fundamentals cross-document table). The sign depends on setting and unmeasured terms |

### F2. The "Minor Point" (TW3), answered with mass balance

**Claim.** The oyster "generates one CO₂ molecule" per CaCO₃. But if accompanying processes (secretions, CO₂ reabsorption, a TA-raising microbiome, or ecological effects such as primary production) shift the net change from ΔTA:ΔDIC = 2:1 toward 1:1, the water ends up at lower pCO₂ and draws CO₂ down. That would be evidence of a net sink.

**1. Where the dividing line is.**
- pCO₂ is unchanged along the isoline slope s = (∂TA/∂DIC)_pCO₂ = 1/β.
- Computed s [C]: 1.194 for Shinnecock SC-mean water at 420 µatm and 25.3 °C (1.099 at 5 °C); 1.171 at Pernet's state; 1.222 at Zeebe's Fig. 1 origin.
- A net vector with both components falling lowers pCO₂ if ΔTA/ΔDIC < s and raises it if > s.
- So the team's direction is right, and the threshold is s, not 1. A net 1:1 vector already produces a small committed uptake: 0.16 mol per unit at Shinnecock-mean (A2).
- PER p.2 and CHEN p.3 both state the threshold as about 1, which is imprecise (ext:bivalve_debate A4 item 2, C7(c)3).

**2. Shifting the ratio is not free: it requires real vectors.**
- Committed flux is linear and additive: F_total = Σ nᵢ(ΔDICᵢ − β·ΔTAᵢ).
- Calcification contributes +ψ per mol (+0.676 at Shinnecock-mean). Any shift toward 1:1 must come from adding other processes whose own committed flux is negative. Each must be physically real, permanent within the horizon, and additional to the no-reef counterfactual.

**3. What each candidate can and cannot supply** (per mol of net CaCO₃; break-even = enough to cancel ψ; [C] at Shinnecock-mean):

| Candidate offset | Can it shift the net vector? | Break-even per mol CaCO₃ | Conditions and source |
|---|---|---|---|
| Internal physiology (CF pH regulation, CA, urease, H⁺ pumps, microbiome inside the shell cavity, metabolic CO₂) | **No.** The external vector stays (−2, −1) at steady state | — | Mass and charge balance (PER p.12–13 App. B; ext:biomineralization §0). The proton routes Marin lists are internal steps (MAR p.14 [j.1111]) |
| Organic C fixed by producers **and kept out of the water** (buried or exported beyond the horizon) | Yes | 0.68 mol C (TA-neutral); 0.60 if NO₃⁻-fuelled; 0.77 if NH₄⁺-fuelled | Must be additional production (nutrient limitation; PER p.7; HES p.1185). If the C is respired back into the same water, the offset reverts to zero. This is FOD's criterion B_org ≥ ψ·B_inorg with ψ computed instead of 0.6 |
| Permanent pyrite burial (relative to aerobic remineralisation of the same OM) | Yes (+2 TA per S, no extra DIC relative to aerobic) | 0.40 mol S buried as FeS₂ | Reduced S must stay buried. Rates are MISSING |
| Denitrification of nitrate from outside the boundary (relative to aerobic) | Yes (+1 TA per N) | 0.81 mol N | Coupled nitrification–denitrification of ammonified N gives 0 (P11). N loss can reduce production (HES; ext:ecosystem D5) |
| Oyster NH₄⁺ excretion | Only if the counterfactual would not have released the same N as NH₄⁺ | 0.81 mol N (if fully additional) | Other heterotrophs would ammonify the same OM; additionality MISSING (F10) |
| Shell dissolution (any shell) | **No** (P2 is the exact reverse of P1) | Reduces *net* CaCO₃ one-for-one | Counts as new alkalinity only for shell from outside the boundary (WAL p.896; ext:reef_carbon B7) |
| External alkalinity (river TA, added base, carbonate from elsewhere) | Yes | 0.81 mol TA per mol CaCO₃ (OH⁻-type) | Must be attributable to the project, not ambient mixing (P24) |

**4. Worked example** [C; E25]. Start from Shinnecock SC-mean water equilibrated with 420 µatm at 25.3 °C.
- Calcifying 50 µmol kg⁻¹ alone raises pCO₂ to 519 µatm and commits a 34.0 µmol kg⁻¹ release.
- Adding 43.1 µmol kg⁻¹ of NO₃⁻-fuelled production gives a net change of exactly 1:1 (−93.1, −93.1). pCO₂ falls to 384.5 µatm and the water will take up 14.9 µmol kg⁻¹.
- That uptake exists **only while those 43.1 µmol kg⁻¹ of organic C stay out of the water**. Respired in place, the result returns to the calcification-only release.

**5. What the only reef dataset shows.**
- T23's mean summer anomaly (ΔTA −30.4, ΔDIC −11.2; ext:tomasetti A3.7 [D]) has a ratio of 2.7, steeper than s.
- The decomposition gives mean NCC 15.2 and NCP −4.0 µmol kg⁻¹ (net respiration) (CRIT G5a-11). Both raise pCO₂; mean ΔpCO₂ is +141 µatm.
- Caveats: the samples are biased toward night and early morning (6 of 9 events at 02:30–08:30 EDT) and summer only, and attribution is disputed (ext:critique §2 K2–K5).

**6. What would support or refute the Minor Point at a real site.**
- **Supports:** full-year, flow-aware measurements show reef − counterfactual net vectors shallower than s, **and** an independently measured permanent offset stock or flux of at least the break-even size. Examples: dated OC burial below the TAZ, pyrite or AVS accumulation, N₂ flux on external nitrate.
- **Refutes:** measured net vectors at or steeper than s, or measured permanent offsets (dated OC burial, pyrite/AVS accumulation, external-nitrate N₂ flux) below the break-even.
- **Neither:** without such measurements the Minor Point is unverified (neither supported nor refuted).

### F3. Electrochemical carbonate precipitation vs oyster calcification (TW3 question; TW2 item 1)

**The four cases in TA–DIC terms:**

| Case | Net vector of all water returned to the sea | Committed atmospheric effect | Source |
|---|---|---|---|
| DOCCS (acid → strip CO₂ → base, recombined) | (0, −c) | uptake c (1886.2 µmol kg⁻¹ for 90% removal of L4 water) | HAL p.4–5 Fig. 2; HOO p.4 Table 1; [C] |
| Hydroxide OAE | (+x, 0) | uptake β·x (0.851 per OH⁻ for L4; 0.829 for the pH 9.5 case) | HAL p.2–4; [C] |
| Sharifian mineralisation, **acid permanently isolated** (base stream only) | (x − 2p, −p) | uptake p − β(2p − x) > 0 whenever x > p(2 − 1/β) ≈ 0.83p. Case 4: 0.82 mM per L | SHA Eqs. 1–4; ext:cdr_mrv C7 (case values [D]); [C] |
| Sharifian mineralisation, **acid returned** or reaching the sea (e.g. desalination brine) | (−2p, −p) | release ψ·p (case 4: 1.12 mM) | same |
| **Oyster calcification** | (−2, −1) per CaCO₃ | release ψ per mol | P1 |

**Answer by mass balance.**
- Precipitating CaCO₃ from seawater always generates two acid equivalents per mol, whether in an electrolyser or an oyster. What decides the atmospheric outcome is **where those acid equivalents end up**.
- The electrochemical route can be CDR only because it physically separates an acid stream that can be kept permanently out of the ocean–atmosphere system. Halloran states that the electrochemical protons "must be disposed of" (HAL p.4).
- An oyster has no such stream:
  - Marin lists the routes that remove the calcification proton from the calcifying fluid: H⁺-ATPases reabsorb it into mantle cells; carbonic anhydrase converts it with HCO₃⁻ to CO₂, which diffuses into the medium or is taken up by mantle tissue; NH₃ neutralises it (MAR p.14 [j.1111]). These are internal steps and none stores the acid permanently;
  - the internal pools could hold only seconds to hours of production (ext:biomineralization §0.5), so at steady state the acid ends in the surrounding water (a mass-balance inference; Marin does not state it);
  - Halloran lists biogenic shell formation among the feedbacks that *reduce* CO₂-removal capacity (HAL p.5).
- So oyster calcification is mathematically identical to Sharifian with the acid returned: a ψ-weighted source.
- The analogy in TW1 and TW2 would need oysters to release base while permanently sequestering acid. **No source in the corpus documents such a pathway** (F6).
- Note on the source itself: Sharifian's claim that returning the base stream "brings net alkalinization" (SHA p.2) is contradicted by its own numbers in 3 of 4 cases (ext:cdr_mrv C7.1). CDR in the isolated-acid case needs net DIC removal, not net alkalinisation (H18).

---

## G. Carbonate-system method choices by source (offer as presets)

### G1. Method choices by source

| Source | Software | K1/K2 | KSO₄ | KF | Total boron | Ksp | pH scale | Gas exchange / flux | Verified reproduction |
|---|---|---|---|---|---|---|---|---|---|
| T23 | CO2SYS (version not stated) (T23 p.4) | Millero 2010 | Dickson 1990 | not stated (Dickson & Riley 1979 inferred) | Lee et al. 2010 | not stated (Mucci 1983 inferred) | total (discrete); sonde NBS | none | Table 5, three independent implementations (E1) |
| CRIT | PyCO2SYS (version not stated) | as T23 | as T23 | as T23 | as T23 | — | total; NBS via Takahashi fH | O₂ e-folding only (k 2–5 cm h⁻¹) | yes (ext:critique §5) |
| PER | seacarb 3.3.3 (ref. 11) | not stated | not stated | not stated | not stated | not stated | total | closed vs open end-states only | Table A1 reproduces with seacarb defaults [C] (E5) |
| HOO | seacarb 3.3.0 | not stated | not stated | not stated | not stated | not stated | total | none (dilution only) | reproduces with seacarb defaults: Lueker, Dickson KSO₄, Perez & Fraga KF, Uppström boron [C] (E7). The "pCO₂" column matches fCO₂ |
| HAL | not stated | — | — | — | — | — | not stated | qualitative controls only (p.5) | Fig. 2, stand-in inputs only |
| ZEE | none named; LOSCAR for hindcasts | sidebar: Mojica Prieto & Millero (cited as 2001 GCA 66(14); likely 2002) | — | — | must be known (p.143) | — | total (examples); SWS (Fig. 5b) | none | examples reproduce best with Lueker or Millero 2010 [C] (H28) |
| UNZ | seacarb (version not stated) | Roy et al. 1993 (valid S 5–45, T 0–45 °C) | Dickson 1990 | not stated | Lee et al. 2010 | — | not stated (hybrid electrode calibration) | n/a | needs SI (ext:biomineralization B6) |
| HE24 | not stated | not stated (Lueker 2000 cited for methods) | — | — | — | — | not stated | Wanninkhof 2014 k; Weiss 1974 K₀; units error in Eq. 1 | needs SI |
| CHEN | none reported | — | — | — | — | — | NBS-type electrode (buffers 4.00 / 6.68 / 9.18) | FCO₂-C method undescribed; chamber FCO₂-D | not reproducible |
| SHA | Visual MINTEQ 3.1 | (MINTEQ) | — | — | none (synthetic water has no B) | calcite 4.39 × 10⁻⁷ (Zhong & Mucci 1993) | probe ±0.2, scale not stated | none (open-system MINTEQ runs) | not CO2SYS-comparable |
| FOD | none (no water chemistry) | — | — | — | — | — | — | ψ = 0.6 fixed, instant local equilibration | bookkeeping only (E18) |
| WAL | TA only; LOICZ box model | — | — | — | — | — | — | none | budget arithmetic (E19) |
| TW1 (team) | seacarb 3.4.1, R 4.3.1 (TW1 §1.0) | not stated | not stated | not stated | not stated | not stated | not stated | — | — |
| MOO, POM, HES, DIAS, PL03, HE25 | none | — | — | — | — | — | — | — | — |

### G2. Presets to ship

1. **"T23 / CO2SYS-M10"** (default for brackish validation): CO2SYS-style Millero 2010 (SWS fit converted to total), Dickson 1990 KSO₄, Dickson & Riley 1979 KF, Lee 2010 boron, Mucci 1983 Ksp, Weiss 1974 K₀, Ca from salinity.
   - PyCO2SYS settings (option numbers recalled by the extractor; **check against current documentation**): `opt_k_carbonic=14`, `opt_k_bisulfate=1`, `opt_total_borate=2`, `opt_k_fluoride=1`, `opt_pH_scale=1`.
2. **"seacarb native m10 (total-scale fit)"**, a named alternative. It differs from preset 1 by up to −0.0057 pH, −1.71% pCO₂ and −1.0% Ω_cal at Shinnecock conditions (ext:critique §5 item 2).
3. **"seacarb default (v3.3–3.4)":** Lueker 2000 inside its range (2 ≤ T ≤ 35 °C, 19 ≤ S ≤ 43; otherwise Waters et al. 2014, seacarb `"w14"` — corrected 2026-12-02 from "Millero 2010" after reading seacarb 3.4.3's `K1()`/`K2()` source; implemented as the engine option `seacarb_auto`), Perez & Fraga 1987 KF inside its range (10 ≤ T ≤ 33 °C, 10 ≤ S ≤ 40; otherwise Dickson & Riley), Dickson 1990 KSO₄, Uppström 1974 boron, total scale. Reproduces PER and HOO [C].
4. **"UNZ Roy 1993":** Roy 1993 K1/K2, Dickson 1990 KHSO₄, Lee 2010 boron. Warn outside S 5–45 and T 0–45 °C.
5. **"Zeebe sidebar":** Mojica Prieto & Millero 2002 K1/K2 (seacarb `"mp2"`), for the V1 speciation check only.
6. **ψ overrides** (always displayed next to the computed ψ): "Fodrie 0.6 (Ware et al. 1992)" and "Pernet 0.71 (15 °C, S 35)".
7. **Gas-exchange modes:**
   - "closed / open end-states" (PER);
   - "instant local equilibration" (the FOD assumption);
   - "kinetic box" (B2), with k from U₁₀ once the Wanninkhof coefficients are transcribed;
   - "Halloran horizons" reporting.

### G3. Engine requirements arising from these choices

- Report pCO₂ and fCO₂ separately (HOO's column is fCO₂).
- State the Kw convention: it matters only above pH ≈ 10 (outflow pH 10.909 vs 10.904; ext:cdr_mrv B6).
- Propagate input-pair uncertainty, and warn for pH–pCO₂ pairs (HAL p.7; ext:chem_fundamentals §6).
- Output pH on all four scales.
- Output ψ (instantaneous and finite-step), β, s, RF, the Egleston factors, the closed-system Δ[CO₂] per CaCO₃, and Ω_calcite and Ω_aragonite.
- Output brucite saturation for high-pH plumes. Its Ksp is not in the corpus and must be sourced (ext:cdr_mrv D3).

---

## H. Conflicts, gaps and open questions

### H-A. Conflicts and errors found (each checked against the source text or recomputed)

| # | Conflict / error | Resolution for the simulator | Source |
|---|---|---|---|
| H1 | Shell allometries disagree by 2.0–2.6×. T23 M = 0.0007·H^2.4 gives 23.1 g at 76.4 mm and 64.1 g at 116.8 mm; WAL SM = 0.00041·L^2.70 gives 49.8 g and 156.6 g [C]. Possible causes: young, fast-growing subtidal oysters vs Chesapeake shells; "height" vs "long-axis length"; fitting method | Make the allometry a categorical input with both options and its own Monte Carlo spread. Prefer site-measured shell mass | T23 p.3; WAL p.899 [6]; [C] |
| H2 | The FOD Fig. 3 caption says "95% CI", but the intervals equal about mean ± 2 SD of individual reefs. The t-CI of the mean from the printed s.e. is 4.2–10.0 (intertidal), −2.7 to +0.7 (subtidal), −2.2 to −0.4 (fringing). So "includes zero" holds for the printed intervals of both sink settings, but for the CI of the **mean** only for subtidal. The Dryad values confirm it: mean ± 2 SD reproduces the printed intervals, and the data-based t-CIs are 4.27–9.87, −2.76 to 0.68 and −2.40 to −0.28 (the fringing s.e. is 0.46; the printed 0.4 divides the SD by √10 with n = 9) | Report the group mean ± s.e., the reef-level interval, and P(F < 0) (ext:reef_carbon A6) | FOD p.5 Fig. 3 caption (checked in the text file); Dryad doi:10.5061/dryad.7nd95; ext:reef_carbon A3c; [C] |
| H3 | Team sites are clay or fine sediment (TW1 §1.0); FOD's settings are described as "sandy environments" (FOD p.5) and "mudflats" (FOD p.7), with grain size not quantified | Flag FOD-based presets as an extrapolation for clay sites | FOD p.5, p.7; TW1 §1.0 |
| H4 | T23 Redfield TA coefficients +18 / −14 vs correct +17 / −15 per 106 C | Use +17 / −15 (A1). Offer T23's values only as a documented legacy option | T23 p.5; ext:tomasetti A4 |
| H5 | CHEN uses +0.16 TA per C (nitrate) although it fertilised with NH₄Cl | N-source switch; default NH₄⁺ for D3 | CHEN p.6–7; ext:bivalve_debate C4 |
| H6 | FOD's carbon factor 0.111 (labelled as the C fraction of CaCO₃) times 0.95 understates inorganic C by 5–8% (stoichiometric 0.120). The Dryad workbook does not apply 0.1055: it takes 0.11 of the CaCO₃ mass (cultch 102.79 Mg C ha⁻¹), 3.5% below 0.114 and 8% below 0.120 [R] | The cored values stay on the workbook's 0.11; offer 0.111 and 0.114, rescaled from 0.11 | FOD p.3; Dryad workbook sheets 'Inorg-Org Shell C', 'Restor Reef Carbon'; ext:reef_carbon A4 |
| H7 | TW1 §1.1.4 quotes Zeebe's 0.03 (closed-system CO₂* rise) and the counterpump sentence, but omits Zeebe's statement that CaCO₃ production tends to increase atmospheric CO₂ (and writes "incomplete" where Zeebe writes "incorrect"); the 0.03 must not be read as the CO₂ released (ψ) | Display the closed-system Δ[CO₂] and ψ side by side (E12) | ZEE p.146; TW1 §1.1.4 |
| H8 | Fixed ψ 0.6 (FOD, HE24) vs computed 0.64–0.89 for estuarine water at 420 µatm; in-situ ψ (0.67–0.93) ≠ equilibrium ψ (0.66–0.71) for T23 waters | Always compute ψ at the equilibration state | B4 |
| H9 | pCO₂-neutral threshold stated as about 1 (PER p.2; CHEN p.3) vs computed s = 1.10–1.22 | Compute and draw s | A2; F2 |
| H10 | T23 density area basis undefined; SR2 areal calcification (23.8) not reproducible from the means (20.8) | f_live parameter; correlated Monte Carlo (ρ_NG) | ext:tomasetti A7.1–2; CRIT G4-5, G4-7 |
| H11 | TW4's tide-table times fall about 1.6–2.2 h after each sample ("falling tide"), whereas the critique's sonde-depth analysis puts 6 of 9 sets within 22 min of local low-water slack and 02:30 at peak ebb. TW4 also labels UTC − 4 as "LST" (it is EDT), uses control − reef, and prints 0.48 where 0.49 is correct for 8/11 SR1 | Take tidal phase from local water levels (sonde depth; USGS 01304746). Standardise on reef − control and EDT | ext:critique §7 conflicts; ext:tomasetti C7; TW4 |
| H12 | Reef–control distance: 50 m (T23), 70–79 m (CRIT figure measurement), "about 90 m" (CRIT verdict) | Use 70–79 m; note the paper's 50 m | T23 p.3; CRIT G1-3, L38 |
| H13 | The critique's "O₂ ≈ 10× faster than DIC" holds only near atmospheric pCO₂; at 1000–2000 µatm it is 4.5–2× | Compute B = DIC/(RF·[CO₂*]) for each state | CRIT G3-2; [C] E24 |
| H14 | CRIT treats ΔS of +0.67 / +0.73 on 9/10 as a water-mass mismatch, but the control conductivity sensor read about 0.7 low that day | Treat the 9/10 ΔS as mostly instrumental | CRIT L147; ext:critique §7.5 |
| H15 | UNZ: text vs Fig. 3B disagree on which treatment raised denitrification genes; its "sulfur reduction" is assimilatory (M00176), not dissimilatory; CF pH 6.6–7.65 is below Marin's generic EPF 7.4–8.3; significance threshold 0.01 vs 0.05 | Do not use UNZ as evidence of alkalinity-generating microbial fluxes; CF processes default to rate 0 | ext:biomineralization B4, B7 |
| H16 | HOO Table 3 HCO₃⁻ "↑" for hydroxide OAE (should be ↓); "elevated at DF ~0–2" understates the extent (≈73); the "pCO₂" column is fCO₂ | Use the computed values (E9) | ext:cdr_mrv B4 |
| H17 | SHA "net alkalinization" contradicted for cases 2–4; area normalisation ≈×10 (one membrane area); kinetics statement on Eq. 1; DIC stated as 2.1 / 2.15 / 2.3 mM | Use the derived x, p values; acid-fate switch | ext:cdr_mrv C4, C7 |
| H18 | **Inconsistency inside the cdr_mrv extraction:** its D1 says electrochemical mineralisation is CDR only if "extra base is returned (x > 2p)", but its own table shows net uptake with the acid isolated for x < 2p (cases 3–4). The correct condition is p > β(2p − x), i.e. x > p(2 − 1/β) ≈ 0.83p [C] | Use the corrected condition (F3) | ext:cdr_mrv D1 vs C7; [C] |
| H19 | MOO internal inconsistencies: 50% shell vs the 36.5% needed for its 1606 t figure; 7.8% vs 12% C; 0.5 t of meat per t harvested vs 8.5% meat (AAC) | Use as gross-conversion tests only (E21) | ext:biomineralization C7 E13 |
| H20 | CHEN: stated salinity 29.0–29.8 vs 30.7 in Fig. 1A; longitude printed 19.48 °E; 2.39 counts shell in its own numerator; "1.39" attributed to the wrong row; China shell C 1.89 / 4.04 Mt = 47% C (CaCO₃ is 12%); "C released from NCC" undefined and not reproducible from the figure (that flag cuts in Chen's favour) | Display these as data-quality flags | ext:bivalve_debate C7 |
| H21 | HE24: units error in Eq. 1; RC/TC rises because TC is lost; "2.45 times higher" means ≈3.4× control; CRAM "4.5-fold vs control" actually matches the change vs initial | Use E22 for flux; organic-only sediment metrics | ext:ecosystem B4, B7 |
| H22 | HES: stocks printed as fluxes (640 and 1358 "Gt C/yr"); P = R at chl 16.0 µg L⁻¹ from the printed coefficients, not the stated 14; Fig. 8 equation does not reproduce the curve | Keep stock and flux types separate in code | ext:ecosystem A4, A7 |
| H23 | WAL: a 30% yr⁻¹ shell loss implies t½ 1.9 yr, outside the 3–10 yr range; 4.55 L m⁻² yr⁻¹ = 3.5 × 1.30, not 3.5/0.70; "10.1 × 10¹⁰ m³" is probably mol; the 2 eq per mol CaCO₃ factor is inferred | Expose all three loss rates | ext:reef_carbon B3c, B4 |
| H24 | FOD global estimate: 4.51 × 10⁸ Mg C converts to 16.53 × 10⁸ Mg CO₂, not the printed 16.88 × 10⁸; break-even dissolution is 40–48% (0.398–0.485), not ">50%"; asymmetric use of upper CI vs mean | Use derived values (E18) | ext:reef_carbon A3c, A7.9 |
| H25 | PER minor points: 71 (text) vs 70 (Table A1) µmol kg⁻¹ dissolution uptake; "TA-to-DIC ratio" wording; xCO₂ → pCO₂ conversion unstated | Tolerance in E5 | ext:bivalve_debate A4 |
| H26 | CRIT minor arithmetic: 84% vs 83.5% depletion; "13% depletion → 1–11 µmol kg⁻¹" not reproducible (0.7–20 [D]); event-mean order in G5a-4 | Use the extractor-checked values (E16) | ext:critique §7 |
| H27 | "Millero 2010" means two things: the CO2SYS / PyCO2SYS SWS-fit implementation vs seacarb's native total-scale fit (up to 0.006 pH and 1.7% pCO₂ apart at Shinnecock) | Presets 1 and 2 in G2 | ext:critique §5 |
| H28 | Zeebe's sidebar constants (Mojica Prieto & Millero) do not reproduce his own worked examples as well as Lueker or Millero 2010 do: for V2, mp2 gives pCO₂ 286.8 vs 280 printed, against 280.3 with Lueker [C] | Validate V2–V7 with Lueker or Millero 2010; use mp2 only for V1 | [C] E11 |
| H29 | T23 internal issues: Table S1 SR2 CI excludes its median; the text swaps the SR2 and QR minima; "mortality" means survival; Fig. S2 size range is inconsistent with the stated sample; "exponential" should be power law; Table 1 QR height is the October value; Table 2 QR growth ≠ Fig. 1 | Data-quality flags in the D1 preset | ext:tomasetti A7.6, B7; ext:critique §2 K10 |
| H30 | CHEN Table 1 ratios recompute from means except two cells (1.09 vs 1.13; 1.62 vs 1.64), suggesting per-replicate averaging | Tolerance ±0.02 on E20 | ext:bivalve_debate C3 |

### H-B. Gaps: inputs MISSING from the corpus (the simulator must take these as user inputs)

1. **Gas exchange.** Wanninkhof (2014) k(U₁₀, Sc) coefficients and the CO₂ Schmidt-number polynomial; site wind records; O₂ solubility formulation (the critique checked against Garcia & Gordon 1992, not stated in the corpus); chemical-enhancement treatment at pH ≳ 10.
2. **Shinnecock hydrodynamics.** Residence time over the reef and in the bay; validated currents (the team's SFINCS model is a candidate source); per-site depths.
3. **Seasonal water chemistry.** Annual T and S cycles; any non-summer TA/DIC; nutrients (NH₄⁺, NO₃⁻, PO₄, Si) at all presets.
4. **Oyster physiology.** NH₄⁺ excretion (O:N); biodeposition rate and biodeposit C content for *C. virginica* reefs; adult mortality; calcification as a function of Ω, T and size (WAL cites a constant only).
5. **Sediment.** Burial efficiency; remineralisation pathway split; denitrification and sulfate-reduction rates; pyrite and FeS burial fractions; OC decay below the TAZ; counterfactual burial f_cf; the remineralisation pathway mix of the counterfactual (no-reef) sediment, which the reef model takes as aerobic (a structural assumption).
6. **Shell.** Dissolution kinetics vs Ω, pH and T (Waldbusser et al. 2011a is not in the folder); dissolution vs export split; planted-shell mass and mineralogy at Shinnecock and team sites; the counterfactual fate of imported shell (H-C 6); gross shell production behind a core's net inorganic change (cores record only new shell retained minus shell lost).
7. **Macroalgae.** NPP, C:N:P and fate (T23 cites Atkinson & Smith 1983 without values).
8. **Constants for special phases.** ACC and brucite Ksp.
9. **Supplementary material not in the folder.**
   - T23 Dryad doi:10.5061/dryad.37pvmcvrq (sonde data for re-analysis).
   - WAL Appendix A1 (TA–S polynomial, end-members).
   - UNZ SI Tables S1–S6 and count matrices.
   - CHEN SI (FCO₂-C method; FCO₂-C vs FCO₂-D comparison).
   - HOO SI (tropical and polar cases).
   - HE24 SI (station TA, DIC, T, S, wind).
   - SHA SI Tables S1–S12 and S7 (real-seawater composition).
10. **Independent cross-check.** PyCO2SYS runs of every [C] value (not installed here).

### H-C. Open questions (for the team and for design decisions)

1. **Counterfactual.** Which "without reef" baseline is used: current degraded state, historical baseline, or an alternative stable state? Results must be reported for each (PL03 p.304–305; ext:reef_carbon C6).
2. **Horizon and permanence.** What accounting horizon and permanence threshold apply (HAL p.2: centuries to millennia; PER p.7: ≥100 yr)? How is buried-OC decay below the TAZ represented?
3. **Where and at what temperature does Shinnecock outflow equilibrate?** In-bay or on the shelf, summer or autumn? This sets ψ (0.68 at 25 °C vs 0.82 at 5 °C for the same water [C]) and the realised vs exported split.
4. **How much of the T23 anomaly is reef calcification** versus water-mass or site effects, near-bed confinement, macroalgae or anaerobic sediment processes? The Dryad data, currents and a three-tracer closure could narrow this (F16).
5. **Do the team's sites accumulate OC below the TAZ, and in what pathway mix?** The answer decides F11, F13 and F22 and needs cores with dating, AVS/pyrite and denitrification measurements.
6. **What is the provenance and fate of planted shell?** Was it formed outside the project boundary? Does it dissolve in porewater? What would have happened to it otherwise (landfill, incineration)? This decides F14 and F21.
7. **Is macroalgae a reef effect or a confounder?** Its NPP and fate change the reef budget in either direction.
8. **Default constants for brackish water.** Millero 2010 vs Lueker validity at S < 19, and behaviour at low salinity for other Ca/TA end-members.
9. **Monte Carlo design.** How should published s.e. (group means) and reef-level spread (individual reefs) be combined? Recommendation: report both, plus P(F < 0) and probability-of-outcome summaries (PL03 p.302–303).
10. **Neutral reporting.** Always show the stock ledger (L1) and the durable atmospheric ledger (L7) side by side, the break-even quantities of F2, and which uncertain inputs flip the sign.
