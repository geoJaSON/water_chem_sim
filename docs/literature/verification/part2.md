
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
| Live-oyster density | N | ind m⁻² | 1028 (SR1), 1036 (SR2) | ±176, ±440 SD; QR 58 ± 78; FOD intertidal 874 ± 159 per 0.25 m² (= 3496 m⁻²); FOD sink reefs 111 ± 19 per 0.25 m² (= 444 m⁻²); Chen *C. gigas* 0.5–4; Sanggou Bay 59 | lognormal with scenario mean and SD (CV 17–42%; QR 134%) | T23 p.4 Table 1; FOD p.6; CHEN p.6; ext:tomasetti A6 M4.3 | **WS** for variability; the T23 area basis is ambiguous (bag vs footprint). FOD ± is undefined (s.e. likely). |
| FOD density below which reefs were "typically" sinks (ψ = 0.6) | – | ind m⁻² | <800 (<200 per 0.25 m²) | – | – | FOD p.5 Fig. 3 caption | **SS.** Fit to 10 of 19 reefs (FOD p.2, p.5). |
| Shell height | H | mm | 116.8 (SR1), 91.1 (SR2) | ±8.4, ±9.1 SD; QR 66.4 is the October 2018 value (≈35–50 during monitoring); 88–100 (UNZ animals); 76.4 (Chesapeake harvest mean) | normal(mean, SD) | T23 p.4; CRIT G3-3 (L476–477); UNZ p.7; WAL p.899 [6] | **SS.** |
| Shell-height growth | dH/dt | mm yr⁻¹ | SR1 19.1 ± 7.2; SR2 28.4 ± 11.2 (2021) | QR 58.3 (age 1) → 32.4 → 8.4 → 4.5 (age 4); SR1 34.0 / 30.0 / 19.1; SR2 44.2 / 28.4 | normal truncated at 0 | T23 p.6 Table 2 | **SS.** Declines with age; von Bertalanffy invoked but not fitted (ext:tomasetti A6 M4.1). 40–56% of the "2021" increment was laid down in autumn 2020 (CRIT G8-14). |
| Shell mass–size allometry | M = a·H^b | g, mm | a = 0.0007, b = 2.4 (Sedge oysters; R² 0.74, n = 90) | **Alternative:** a = 0.00041, b = 2.70 (Chesapeake, L along the long axis) gives 2.0–2.6× heavier shells at 60–150 mm [C]. b = 2.35–2.45 gives 16.5–27.4 g yr⁻¹ for SR1. | categorical choice of allometry; correlated (a, b) with about ±5% | T23 p.3, T23-SI p.3; WAL p.899 [6]; CRIT G8-21, L319 | **CONFLICT** (H1). Tomasetti's fit spans about 60–220 mm [F]; warn below 60 mm. Retransformation bias about +10% if fitted log–log (CRIT G8-21). |
| CaCO₃ mass fraction of shell | f_CaCO₃ | g g⁻¹ | 0.95 | 0.95–0.99; organic matrix 0.01–5 wt% (molluscs generally) | uniform(0.95, 0.99) | T23 p.3 (citing FOD); FOD p.3 (Galtsoff 1967); MOO p.9; MAR p.16 [j.1113] | **WS.** FOD's carbon factor 0.95 × 0.111 is 5–8% low; stoichiometric C/CaCO₃ = 0.120 (ext:reef_carbon A4). |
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
| Respiration per oyster (summer) | R_ind | mmol O₂ ind⁻¹ d⁻¹ | 1.8–2.3 | – | uniform(1.8, 2.3) | CRIT G4-2 (L494), citing Volaric et al. 2018 via web search | **SS, secondary**; verify in the primary source. Scaled to 1028 m⁻² over 2 m this is 38–48 µmol O₂ kg⁻¹ h⁻¹ (CRIT G4-2). |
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
| Shell loss / dissolution rate in the TAZ | k_diss | yr⁻¹ | 0.105 (10% yr⁻¹ of live-shell stock; "integrated and conservative") | 0.069–0.231 (half-life 3–10 yr); 0.357 (30% yr⁻¹ shell loss, Mann et al. 2009a) | log-uniform(0.069, 0.357) | WAL p.896 [3], p.898 [5], p.899–900 [6–7]; ext:reef_carbon B3c [D] | **SS** (Delaware and Chesapeake). The 30% yr⁻¹ rate implies a half-life of 1.9 yr, shorter than the 3–10 yr range [D]. |
| Dissolution dependence on Ω, pH or T | – | – | MISSING (Waldbusser et al. 2011a is not in the folder) | – | – | ext:reef_carbon B6 | **MA.** Do not invent a kinetic law; do not trigger at Ω = 1 automatically. |
| Dissolution vs physical export of TAZ shell loss | f_diss | – | MISSING | 0–1 | uniform(0, 1) | ext:reef_carbon A7.3, B6 | **MA.** Decides whether a loss earns ψ credit. |
| Planted shell (cultch) inventory | C_cultch | Mg inorg-C ha⁻¹ | 102.8 (bottom 15 cm of FOD mounds) | bulk ≈650 kg shell m⁻³ [D]; shell density 1.825 kg L⁻¹; 12.9 kg shell per bushel; Shinnecock base layer 0.2–0.25 m thick, **mass not reported** | fixed per scenario | FOD p.6 (Fig. 1 on p.3); ext:reef_carbon A3c; WAL p.898 [5], p.899 [6]; T23 p.3 | **SS / MA** (MA for Shinnecock). FOD applies one cultch value to all reefs (ext:reef_carbon A7.4). |
| Reef vertical accretion | – | cm yr⁻¹ | up to 3.85 | sink reefs ≈ −0.7 to 0.8 [F]; 0.35 (reef in equilibrium with SLR, Chesapeake); SLR 0.25–0.30 | – | FOD p.6, p.5 Fig. 3e [F]; WAL p.898 [5] | **SS.** Thresholds in FOD: −70 cm NAVD88 elevation and about 1.0 cm yr⁻¹ accretion (FOD p.5). |

### C5. Macroalgae

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Cover difference, reef − control | – | % points | +21.3 (SR1), +42.0 (SR2) | 95% CI 6.9–46.9 and 25.3–58.8; during the juvenile deployment about 75% (SR1) and 90% (SR2) vs about 29% (SC) | – | T23-SI p.9 Table S3; CRIT G6a-3 (L610) | **SS.** Cover is a poor proxy for metabolic biomass (CRIT G9-10). Dominated by *Ulva* and *Gracilaria* (T23 p.9). |
| Macroalgal NPP | P_mac | mol C m⁻² d⁻¹ | MISSING | – | user | none | **MA.** |
| Macroalgal C:N:P | r_N, r_P | mol mol⁻¹ | MISSING | – | user presets | T23 p.5 (cites Atkinson & Smith 1983; no values) | **MA.** Sets P27. |
| DIC level that reduced macroalgal growth | – | µmol kg⁻¹ | 150 | – | – | HOO p.7 | **SS** (two studies; DOCCS context). |

### C6. Fodrie et al. 2017 accumulation and flux by setting (NC experimental reefs, 11–14 yr old in 2011)

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| Net inorganic-C accumulation, intertidal sandflat | B_inorg | Mg C ha⁻¹ yr⁻¹ | 15.2 (mean of per-reef readings) | 6.5–21.8 (n = 7) | empirical bootstrap over per-reef values (D2) | FOD p.5 Fig. 3b [F]; ext:reef_carbon A3b, A3c | **SS.** Equals ≈127 mol CaCO₃ m⁻² yr⁻¹ of footprint, **net** of dissolution [D]. |
| Net inorganic-C accumulation, subtidal sandflat | B_inorg | Mg C ha⁻¹ yr⁻¹ | −0.23 | −0.8 to 0.4 (n = 3) | bootstrap | same | **SS.** Net cultch loss on all 3 reefs (FOD p.6). |
| Net inorganic-C accumulation, saltmarsh-fringing | B_inorg | Mg C ha⁻¹ yr⁻¹ | −0.90 | −4.0 to 4.1 (n = 9) | bootstrap | same | **SS.** Net loss on 8 of 9 reefs (FOD p.6). |
| Organic-C accumulation by setting | B_org | Mg C ha⁻¹ yr⁻¹ | 2.02 / 0.90 / 0.74 (intertidal / subtidal / fringing) | 0.86–2.65 / 0.57–1.21 / 0.25–1.44 | bootstrap | same | **SS.** |
| "CO₂-related flux" (F = 0.6·B_inorg − B_org) | F_Fod | Mg C ha⁻¹ yr⁻¹ | +7.1 ± 1.2; −1.0 ± 0.4; −1.3 ± 0.4 (mean ± s.e.; n = 7 / 3 / 9) | printed "95% CI": 1.0 to 13.1; −2.4 to 0.3; −4.1 to 1.4. ≈ mean ± 2 SD of reefs [C]. t-based 95% CI of the **mean** from the printed s.e.: 4.2 to 10.0; −2.7 to +0.7; −2.2 to −0.4 [C] | reef-level bootstrap | FOD p.1, p.5 Fig. 3 caption, p.6 | **SS.** The two "sink" printed intervals include zero; the fringing **mean** CI does not (H2). |
| Composition of reef C by weight | – | % inorganic / % organic | 86 / 14 (intertidal); 32 / 68 (subtidal + fringing) | – | – | FOD p.6 | **SS.** |
| Natural reefs, lifetime F | – | Mg C ha⁻¹ yr⁻¹ | 0.5 ± 0.3 | 0.06–0.83 (n = 3; about 250 to about 4000 yr old) | – | FOD p.1, p.6 | **SS.** All three were slight sources. |

### C7. Accounting and policy parameters

| Parameter | Symbol | Units | Central value | Range | Suggested Monte Carlo distribution | Source (doc + page) | Notes |
|---|---|---|---|---|---|---|---|
| ψ | ψ | mol mol⁻¹ | computed (B4) | fixed presets: 0.6 (FOD p.3; HE24 p.2); 0.71 (PER p.12) | recompute in every draw | B4 | **WS** for the method. Never sampled independently of the water state. |
| Accounting horizon | – | yr | user | days–weeks / months / years (HAL p.7); ≥100 yr for climate relevance (PER p.7); "permanent" = at least several centuries (HAL p.2) | – | HAL p.2, p.7; PER p.7 | A policy input. |
| Counterfactual respiration fraction (bivalve respiration that is additional) | f_resp | – | MISSING | 0 (none additional) to 1 (all additional) | uniform(0, 1) | MOO p.9–10 (argues "irrelevant"); HES p.1180 [2]; ext:biomineralization C6, C7 E14 | **MA.** Report the result for each choice. |
| Shell fate after death or harvest | – | categorical | user | stays on reef (dissolves where Ω < 1); harvested and landfilled; incinerated or calcined (CO₂ release; unquantified); returned to the sea | categorical | PER p.7; WAL p.900 [7] | Book the CO₂ of formation (ψ) and of fate in the same ledger (ext:chem_fundamentals §6 M4). |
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
- F = ψ·B_inorg − B_org with ψ = 0.6 fixed (FOD p.3; Ware et al. 1992). Shell-to-C factor 0.95 × 0.111 (alternatives 0.111 or 0.114).
- Positive F = source.
- Show the same fluxes run through the full carbonate ledger (Modules 1–3) next to it (ext:reef_carbon A6).
- **NC water chemistry (T, S, TA, DIC) is MISSING**, so ψ cannot be computed for these sites. Sweep ψ over 0.6–0.82, the [C] range for estuarine water at 420 µatm.
  - The intertidal mean F moves from 7.10 (ψ 0.6) to 8.32 (0.68) to 10.44 (0.82).
  - Subtidal and fringing means become slightly *more* negative as ψ rises, because their net inorganic change is a loss credited as dissolution: −1.04 → −1.09 and −1.28 → −1.48 [C].

**Design:**
- 19 experimental reefs (5 × 3 × 0.15 m cultch mounds) built in 1997 or 2000 and cored in 2011, plus 3 natural reefs (FOD p.2).
- Sediment beneath each reef is the no-reef control.

**Setting summary:**

| Setting | n | Density (per 0.25 m²) | F (mean ± s.e.) | Printed "95% CI" | B_inorg range [F] | B_org range [F] | Accretion (cm yr⁻¹) [F] | Substrate (cm NAVD88) [F] |
|---|---|---|---|---|---|---|---|---|
| Intertidal sandflat | 7 | 874 ± 159 | +7.1 ± 1.2 | 1.0 to 13.1 | 6.5 to 21.8 | 0.86 to 2.65 | 1.1 to 3.85 | −68 to −50 |
| Subtidal sandflat | 3 | 111 ± 19 (pooled with fringing) | −1.0 ± 0.4 | −2.4 to 0.3 | −0.8 to 0.4 | 0.57 to 1.21 | −0.5 to 0.5 | −76 to −73 |
| Saltmarsh-fringing | 9 | 111 ± 19 (pooled) | −1.3 ± 0.4 | −4.1 to 1.4 | −4.0 to 4.1 | 0.25 to 1.44 | −0.7 to 0.8 | −69 to −38 |

Sources: FOD p.1, p.5–6; ext:reef_carbon A3a–A3b.

**Per-reef values for an empirical-bootstrap Monte Carlo** (read from Fig. 3 [F]; ext:reef_carbon A3b; get exact values from Dryad doi:10.5061/dryad.7nd95):

| Reef | B_inorg | B_org | F_calc | Elevation (cm NAVD88) | Accretion (cm yr⁻¹) |
|---|---|---|---|---|---|
| I-1 | 21.8 | 2.6 | 10.5 | −66 | 3.85 |
| I-2 | 21.0 | 2.65 | 9.95 | −55.5 | 3.85 |
| I-3 | 18.1 | 1.78 | 9.1 | −50 | 2.7 |
| I-4 | 17.2 | 2.45 | 7.9 | −50 | 3.35 |
| I-5 | 13.8 | 2.43 | 5.85 | −52 | 3.3 |
| I-6 | 8.1 | 1.39 | 3.5 | −67.5 | 2.5 |
| I-7 | 6.5 | 0.86 | 3.0 | −51.5 | 1.12 |
| S-1 | −0.8 | 1.21 | −1.7 | −73 | −0.5 |
| S-2 | −0.3 | 0.92 | −1.1 | −76 | 0.38 |
| S-3 | 0.4 | 0.57 | −0.3 | −73 | 0.5 |

Saltmarsh-fringing (B_inorg, B_org) pairs, which cannot be matched across panels: (−4.0, 0.25), (−3.0, 0.65), (−1.8, 0.54), (−1.6, 1.44), (−1.6, 0.99), (−0.6, 0.82), (0.2, 0.82), (0.2, 0.48), (4.1, 0.70). One fringing reef is a net source (F ≈ +1.7).

**Cultch:** 102.8 Mg inorg-C ha⁻¹ in the bottom 15 cm (FOD p.6).

**Natural reefs:** lifetime F 0.06–0.83 (0.5 ± 0.3); top-metre stocks ≈93 Mg org-C and ≈348 Mg inorg-C per ha [D] (FOD p.6; ext:reef_carbon A3c).

**Global disturbance scenario:**
- F_dist(f_diss) = C_org,mob − ψ·f_diss·C_inorg,mob, with C_org 3.71 × 10⁸ Mg (CI 2.91–4.51 × 10⁸) and C_inorg 1.39 × 10⁹ Mg (CI 1.22–1.55 × 10⁹) (FOD p.6).
- Break-even f_diss = 0.45 (mean), 0.49 (upper), 0.40 (lower) [D]. The text says ">50%".

**MISSING:** site chemistry, hydrodynamics, wind, k, densities for 9 of 19 reefs, ESM table S1.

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

| Farm | Density | Exchange | Implied depth [D] |
|---|---|---|---|
| "Sanggou Bay-like" | 59 ind m⁻² (3.9 ind m⁻³) | half-exchange 33 d (e-fold 47.6 d [D]) | ≈15.1 m |
| "Zhangzidao-like" | 9.6 ind m⁻² (0.63 ind m⁻³) | flushing 8.45 d | ≈15.2 m |

Source: CHEN p.6.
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

