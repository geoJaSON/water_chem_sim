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
   - Carbon source, carbonic anhydrase, calcifying-fluid regulation, urease and microbes do not change it (MAR p.14 [j.1111]; PER p.12–13 App. B; ext:biomineralization §0).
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
   - An oyster has no isolated acid stream: its protons leave the animal (MAR p.14 [j.1111]).
   - So oyster calcification is the "acid returned" case: a CO₂ source of ψ per mol.
6. **The only reef carbon budget in the corpus (FOD) is a burial-accounting model with fixed ψ = 0.6**, not a chemistry measurement (FOD p.3).
   - Its subtidal and saltmarsh-fringing "95% CI" printed intervals include zero (FOD p.5). Those intervals are about mean ± 2 SD of individual reefs [C; ext:reef_carbon A3c].
   - A t-based CI of the *mean* includes zero for subtidal reefs (−2.7 to +0.7) and excludes it for fringing reefs (−2.2 to −0.4) [C].
   - About 40% of the fringing-reef "sink" is the ψ credit for losing planted cultch (ext:reef_carbon A3c).
7. **The only direct reef chemistry dataset (T23) shows summer reef water with lower TA, pH and Ω and higher pCO₂ than control** (T23 p.10–11). Attribution and magnitude are disputed (CRIT K2–K5).
   - The mean anomaly (ΔTA −30.4, ΔDIC −11.2 µmol kg⁻¹; ext:tomasetti A3.7 [D]) has a ratio of 2.7, steeper than s. It indicates calcification plus net respiration, both raising pCO₂. The samples are biased toward night and dawn and toward summer.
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
| P15 | **Sulfate reduction + pyrite burial**: 15CH₂O + 8SO₄²⁻ + 2Fe₂O₃ + 16H⁺ → 4FeS₂ + 15CO₂ + 23H₂O | mol S buried | +2 | +1.875 | 0 | 0 | 0 | 0 | 0 | 0 | −1 | 0 | [S]; ext:biomineralization P10 (elements and charge checked) | ΔTA/ΔDIC = 1.067 per C. Permanent only while FeS₂ stays buried. |
| P16 | **Sulfate reduction + FeS burial**: 9CH₂O + 4SO₄²⁻ + 4FeOOH + 8H⁺ → 4FeS + 9CO₂ + 15H₂O | mol S buried | +2 | +2.25 | 0 | 0 | 0 | 0 | 0 | 0 | −1 | 0 | [S] (balanced in this synthesis; not in the corpus) | Reoxidation of buried FeS reverses it via P14. Exposure risk is a user parameter. |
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
  - +2β per S buried (P15/P16 vs P5);
  - +β per external NO₃⁻ denitrified (P10b vs P5).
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
1. **Mixing does not change committed totals.** Deficit × mass is conserved (1886.2 µmol of DOCCS deficit at every dilution factor [D]; ext:cdr_mrv D1). The per-kg driving force falls, and β at the final mixed state sets the realised ψ.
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

