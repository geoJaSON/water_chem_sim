# Tomasetti et al. 2023 (Global Change Biology): extraction for the water-chemistry simulator

**Key:** `tomasetti` | **Prepared:** 2026-12-02 | **Use:** source for a "Shinnecock Bay constructed oyster reef (summer 2021)" preset and for module 1-4 validation targets.

## Sources read

| Document | How it was read |
|---|---|
| Main article (`Global_Change_Biology_2023_Tomasetti_Oyster_reefs_control_of_carbonate_chemistry.txt`; 19 PDF pages) | Text read in full, references included. PDF page images checked for Tables 1-5, the three printed reactions, the allometry equation, and Figs 1, 3-9 (high-zoom renders for equations, Table 5, Figs 1, 6, 7, 8b). |
| Supporting Information (`Tomasetti 2023-supinfo.pdf`; 11 pages) | Every page viewed as an image. The text file holds only captions plus garbled table text. Tables S1 and S2 were re-read at high zoom. |
| Team write-up (`Tomasetti_Write_up_10_22_2026.txt`) | Read in full. Every number recomputed from the paper's Table 5. |

## Conventions

- `p.N (65xx)` is PDF page N of the article, with the journal page in brackets: p.1 = 6572 through p.19 = 6590. `SI p.N` is a page of the SI PDF.
- **Anchors are locations** (section, paragraph, table, figure) with a short paraphrase. The article is CC BY-NC-ND, so verbatim text is not reproduced; equations and numeric tables are reproduced as data.
- Tags:
  - **[D]** = derived here from the paper's own numbers; the authors did not report it.
  - **[F≈]** = read off a figure; approximate.
  - **[A]** = an assumption that is not in the paper.
  - Untagged numbers are as printed.
- **Independent carbonate check.** A CO2SYS-equivalent Python implementation using the paper's constant choices (Section A5) reproduces all 27 rows of Table 5 within the table's rounding. Buffer numbers tagged [D] (Revelle factor, ψ, Ω_aragonite) come from that implementation. Re-verify them with PyCO2SYS or seacarb before freezing them as test values. Scripts: `scratchpad/tools/co2calc.py`, `table5_check.py`, `derived.py` (see Section D).
- A separate team file `Critique_of_Tomasetti_et_al_2023.txt` exists in the text folder. It was not part of this assignment and was not reviewed here.

---

# A. Main article

## A1. Citation and summary

Tomasetti, S. J., Doall, M. H., Hallinan, B. D., Kraemer, J. R. Jr., & Gobler, C. J. (2023). Oyster reefs' control of carbonate chemistry—Implications for oyster reef restoration in estuaries subject to coastal ocean acidification. *Global Change Biology* 29(23): 6572-6590. doi:10.1111/gcb.16960.

- Received 14 Jun 2023, revised 31 Aug 2023, accepted 5 Sep 2023 (p.1).
- Open access (CC BY-NC-ND).
- Data: Dryad doi:10.5061/dryad.37pvmcvrq (p.15). The high-frequency sonde data should be there and could be used for re-analysis.

**Summary.** This was a four-year field study (2018-2021) of three pilot-scale (5 m × 10 m) constructed subtidal eastern-oyster (*Crassostrea virginica*) reefs in western Shinnecock Bay, Long Island, NY.

- **Site.** Shinnecock Bay is a 39 km² eutrophic tidal lagoon. The reefs are Quogue reef (QR, built 2017) and Sedge reefs 1 and 2 (SR1 built 2018, SR2 built 2019; 50 m apart). Each region was paired with a control site about 50 m away (QC, SC). Water depth is about 2 m and tidal range about 1 m.
- **Reef construction.** Spat were remotely set on surf-clam shell in mesh bags. The bags were laid in 2-4 rows around a rectangle on a loose-shell base raised about 0.2-0.25 m.
- **Oyster measurements.**
  - Oyster shell heights were tracked seasonally in 12-16 monitoring bags per reef.
  - 2021 densities and a shell-mass allometry (n = 90) gave per-oyster and per-area calcification for SR1 and SR2 in 2021.
- **Continuous sensors.** YSI EXO3 sondes logged pH (NBS scale), dissolved oxygen (DO), temperature and salinity every 15 min at reef-control pairs:
  - QR/QC: 27 Jun-28 Aug 2018.
  - SR1/SR2/SC: 2 Jul-30 Sep 2021.
- **Additional 2021 measurements.**
  - Weekly macroalgae cover and chlorophyll a.
  - Nine discrete TA/DIC sampling events (16 Jul-10 Sep 2021; 18 reef-control pairs), speciated with CO2SYS.
- **Juvenile experiments.** Juvenile oysters were held in trays on SR1, SR2 and SC for 96 days (2020) and 33 days (2021).

**Main results.**

- Reef water had lower daily mean pH (by 0.05-0.07) and lower daily minimum pH (by 0.07-0.12).
- Reef water spent 1.8-5.2× more time below pH 7.5.
- Reef water had lower TA in 83% and lower Ω_calcite in 78% of discrete pairs.
- Juveniles on the reefs reached 14-39% smaller median height, with no detectable difference in survival.

**What the paper does not do.** It is an acidification-exposure study, not a carbon-accounting study. It computes no air-sea CO₂ flux and no ψ. It does not measure organic-carbon burial, sediment fluxes, nutrients, currents or residence times. It makes no carbon-sequestration claim.

## A2. Key claims with evidence

| # | Claim (paraphrased) | Evidence in paper | Pages | Neutral assessment |
|---|---|---|---|---|
| 1 | Reef-modified water has lower daily mean and daily minimum pH than ambient water. | Sign tests on daily reef-minus-control values. Median Δmean: SR1 −0.07, SR2 −0.06, QR −0.05. Reef daily mean pH was lower on 205 of 207 days (p < .0001). | p.1, p.7 (6578), Table 3, Table S1 | Discrete total-scale pH (pH_T) independently agrees: lower on the reef in 14 of 18 pairs, median −0.05 [D]. However, the sensor anomalies (0.05-0.07) are smaller than the stated pH drift tolerance (±0.1), and no side-by-side sensor intercalibration is reported. The text and Table S1 disagree on the SR2 and QR minimum values (Section A7). |
| 2 | The share of pH < 7.5 readings is 1.8-5.2× higher in reef water. | SR1 12.0% and SR2 10.5% vs SC 6.0%; QR 6.2% vs QC 1.2%. Chi-square p < .0001. | p.1, p.7, SI p.4 (Fig S3) | Arithmetic checks: 10.5/6.0 = 1.75 and 6.2/1.2 = 5.17 [D]. The threshold is applied to NBS-scale electrode pH. |
| 3 | Severe lows are an early-morning, reef-dominated phenomenon. | 92.1% of pH < 7.25 readings fell between 04:00-08:00; 85.0% of pH > 8.25 readings fell between 14:00-18:00. Reef sites held 99.2% of the < 7.25 readings and 36.4% of the > 8.25 readings. | p.7-8, SI p.5 (Fig S4) | Descriptive. The time zone of these hours is not stated. |
| 4 | Community calcification is a key driver of reef chemistry, because 83% of reef samples were TA-depleted. | 15 of 18 pairs have ΔTA < 0 (Table 5, Fig 7). | p.1, p.10 (6581) | Reproduced: 15/18 [D]. 12 pairs have ΔTA ≤ −12.5 µmol kg⁻¹; 6 pairs have \|ΔTA\| ≤ 5.2, which is comparable to typical TA analytical noise (the paper does not report TA precision). Deficits of −35 to −82 µmol kg⁻¹ cannot plausibly come from the nitrogen cycle alone. Nitrification would need about \|ΔTA\|/2 of NO₃⁻ formed and about \|ΔTA\| of O₂ consumed (for −82: 41 µmol kg⁻¹ NO₃⁻ and 82 µmol kg⁻¹ O₂), whereas ΔAOU is about +7 for that pair [D, F≈]. So calcification is the most parsimonious explanation for the large deficits. Individual pairs are sensitive to salinity offsets (Section A7). |
| 5 | Positive-ΔTA cases reflect differences in net community production (NCP), not CaCO₃ dissolution. | The three +ΔTA pairs average 3.6 ± 2.3 µmol kg⁻¹, against ΔDIC 16.4 ± 4.9. | p.10 | Reproduced exactly [D]. These ΔTA values are at noise level. A ΔTA/ΔDIC of about 0.22 is compatible with respiration that releases ammonium (+15/106 = 0.14) or with noise. |
| 6 | Reef Ω_calcite is lower than ambient in 78% of pairs. | Median ΔΩ −0.25; range −1.24 to +0.23 (Fig 8). | p.10 | Reproduced from the rounded Table 5 values: 14/18 negative, median −0.255, range −1.23 to +0.22 [D]. |
| 7 | The ΔTA-ΔDIC regression slope of 0.48 means NCP dominated variability; the intercept of −25 means calcification acted all summer. | Table S4: slope 0.48 ± 0.46, intercept −25.0 ± 13.3, F 4.85, r² 0.23, p 0.043. | p.11 (6582), SI p.10 | Reproduced exactly. The ± values are **95% confidence-interval half-widths** (SE 0.218 and 6.29) [D]. The slope depends on the regression model: reduced major axis gives 0.995 and inverse OLS gives 2.06 [D], so it does not pin down the ratio of net community calcification to net community production (NCC:NCP). The qualitative reading of the intercept is reasonable. |
| 8 | Reef calcification is among the highest reported for molluscs (about 22 kg CaCO₃ m⁻² yr⁻¹; about 21 g per oyster per year). | Allometry plus growth plus density. | p.6 (6577), p.13 (6584) | Per-oyster values are reproducible from Tables 1-2 and the allometry [D]. For SR2 the areal value is not reproducible from the product of the means (20.8 vs 23.8). The area basis (bag area vs reef footprint) is undefined. These are young, fast-growing reefs (the authors say so). |
| 9 | Juveniles grew more slowly in reef water, with no difference in survival. | Shift-function quantiles (Table S5, Fig 9) and ANOVA on survival. | p.10, SI p.11 | Statistically supported. Attributing the slowdown to lower TA and Ω is an inference: 2020 had no chemistry monitoring, and near-bed food depletion, flow and macroalgal mats were not measured (Section A7). |
| 10 | Macroalgae cover is higher on reefs; chlorophyll a does not differ. | Wilcoxon tests (Table S3, Fig 6). | p.9 (6580) | Supported. |
| 11 | DO responses vary by reef. | Table 4, Table S2. | p.9 | Supported. QR shows a larger DO range, SR1 slightly lower DO, SR2 no difference. |
| 12 | There is no consistent dissolution (TA regeneration) signal in overlying water; regeneration may be confined to mm scales or porewater. | 4 samples had Ω < 1. In 2 of these the reef Ω was higher than control, and in 1 (SR2) reef Ω was above the value predicted from AOU. | p.14 (6585) | In those cases TA did **not** rise (ΔTA −3.1, −12.5, −26.0) [D]. The "above AOU prediction" point (8/10 SR2, ΔAOU ≈ +55 [F≈]) has ΔDIC/ΔAOU ≈ 0.39. That fits equally well with non-Redfield O₂ use, faster gas exchange for O₂ than CO₂, or a mismatch between sonde and bottle sampling. |
| 13 | Coupled nitrification-denitrification removes 1 mol TA per N. | Cites Wolf-Gladrow et al. 2007. | p.13 | Correct for the NH₄⁺ → N₂ step. If the NH₄⁺ came from ammonifying organic N (+1 TA), the full chain is TA-neutral per N (Section A4). |
| 14 | Restoration site selection should consider carbonate chemistry, depth, residence time and SAV; controlling eutrophication may reduce maladaptive outcomes. | Discussion. | p.14-15 | A recommendation; not tested in the study. |

## A3. Quantitative parameters

### A3.1 Site, reef construction, design

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Shinnecock Bay area | 39 | km² | — | Shallow tidal lagoon, south shore of Long Island, NY | p.3 (6574) | §2.1 ¶1, bay description |
| Water depth, reef regions | ~2 | m | Approximate; no per-site depths | Quogue and Sedge regions, western bay | p.3; p.13 | §2.1 ¶2; §4.1 ¶2 (shallow 2 m region) |
| Tidal range | ~1 | m | Approximate | Same | p.3; p.13 | §2.1 ¶2; §4.1 ¶2 |
| Reef plan dimensions | 5 × 10 | m | — | Each pilot reef (QR, SR1, SR2) | p.3 | §2.1 ¶2 |
| Survey / deployment area per site | 50 | m² | — | "Center 50 m²" of SR1 and SR2; equal area at SC | p.4 (6575); p.5 (6576) | §2.3 quadrats; §2.6 trays |
| Installation year | QR 2017; SR1 2018; SR2 2019 | yr | — | — | p.3 | §2.1 ¶2 |
| Reef age during monitoring | QR 1 (2018); SR1 3, SR2 2 (2021) | yr | — | — | p.4 | Table 1 |
| SR1-SR2 separation | 50 | m | — | Sedge region | p.3 | §2.1 ¶2 |
| Reef-control separation | ~50 | m | — | Controls (SC, QC) near outer reef edge; away from inlets, freshwater inputs and bathymetric features | p.1; p.3 | Abstract; §2.1 ¶2 |
| Pre-construction reef vs control difference | None in water quality or sediment type | — | — | Permitting surveys | p.3 | §2.1 ¶2 |
| Approximate coordinates | SR1 ≈ 40.8239 N, 72.5662 W; SR2 ≈ 40.8245 N, 72.5663 W; SC ≈ 40.8244 N, 72.5657 W; QR ≈ 40.8120 N, 72.5899 W; QC ≈ 40.8122 N, 72.5895 W | ° | [F≈] about ±0.0003°; axis labels partly duplicated in figure | Map insets | SI p.2 | Fig S1 |
| Setting tank volume | 2000 | L | Several tanks | Remote setting of eyed pediveligers (Aeros Cultured Oyster Co.) | p.3 | §2.1 ¶2 |
| Shell bag size | 57 × 24 | cm | — | Mesh bags of air-cured surf clam shell (setting substrate) | p.3 | §2.1 ¶2 |
| Bag footprint | 0.137 | m² | — | 0.57 m × 0.24 m | — | [D] |
| Spat size when bags deployed | 3-10 | mm | — | Spat-on-shell | p.3 | §2.1 ¶2 |
| Reef wall structure | 2-4 parallel rows of bags around a rectangle | — | — | On a base layer of loose mixed surf clam and oyster shell | p.3 | §2.1 ¶2 |
| Bag elevation above sediment (SR) | ~0.2 | m | — | Base layer of loose shell | p.3 | §2.1 ¶2 |
| Bag elevation (QR) | ~0.25 | m | — | Spat bags stacked on shell-only bags | p.3 | §2.1 ¶2 |
| Mass, volume or mineralogy of planted shell substrate | Not reported | — | — | — | — | — |
| Currents, residence or flushing time, wind, gas-transfer velocity | **Not reported** | — | — | Residence-time differences mentioned only as a possible DO driver | p.9 (6580) | §3.2, last ¶ |
| Restoration programme start | 2012 | yr | — | Spawner sanctuaries, eelgrass, seaweed harvest, remotely set reefs | p.3 | §2.1 ¶1 |

### A3.2 Oysters (*C. virginica*): density, size, growth, calcification

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Density SR1 | 1028 | oysters m⁻² | ±176 SD | 2021, reef age 3. Counts of live oysters in monitoring bags; **area basis not defined** (bag vs footprint) | p.4 | Table 1 |
| Density SR2 | 1036 | oysters m⁻² | ±440 SD | 2021, reef age 2 | p.4 | Table 1 |
| Density QR | 58 | oysters m⁻² | ±78 SD | 2018, reef age 1 | p.4 | Table 1 |
| Shell height SR1 | 116.8 | mm | ±8.4 SD (probably among bags) | 2021 monitoring period | p.4 | Table 1 |
| Shell height SR2 | 91.1 | mm | ±9.1 SD | 2021 | p.4 | Table 1 |
| Shell height QR | 66.4 | mm | ±6.0 SD | 2018 | p.4 | Table 1 |
| Monitoring bags per reef | 12 or 16 | bags | — | Same individuals re-measured by caliper (umbo to margin) | p.3 | §2.2 ¶1 |
| Growth QR 2018 (age 1) | 58.3 | mm yr⁻¹ | ±5.8 SD | Autumn to autumn | p.6 | Table 2 |
| Growth QR 2019 (age 2) | 32.4 | mm yr⁻¹ | ±1.3 | Autumn to autumn | p.6 | Table 2 |
| Growth QR 2020 (age 3) | 8.4 | mm yr⁻¹ | ±7.4 | Autumn to autumn | p.6 | Table 2 |
| Growth QR 2021 (age 4) | 4.5 | mm yr⁻¹ | ±7.1 | Summer 2020 to summer 2021 | p.6; p.3 | Table 2; §2.2 |
| Growth SR1 2019 (age 1) | 34.0 | mm yr⁻¹ | ±4.7 | Autumn to autumn | p.6 | Table 2 |
| Growth SR1 2020 (age 2) | 30.0 | mm yr⁻¹ | ±5.6 | Autumn to autumn | p.6 | Table 2 |
| Growth SR1 2021 (age 3) | 19.1 | mm yr⁻¹ | ±7.2 | Summer to summer | p.6 | Table 2; §3.1 |
| Growth SR2 2020 (age 1) | 44.2 | mm yr⁻¹ | ±3.9 | Autumn to autumn | p.6 | Table 2 |
| Growth SR2 2021 (age 2) | 28.4 | mm yr⁻¹ | ±11.2 | Summer to summer | p.6 | Table 2; §3.1 |
| SR vs QR growth ratio, 2021 | 4.3-6.3 | × | — | 28.4/4.5 = 6.3; 19.1/4.5 = 4.2 [D] (paper prints 4.3) | p.6 | §3.1 ¶1 |
| Shell-mass allometry | M = 0.0007·H^2.4 | M in g, H in mm | R² = .74 (SI: 0.7427), p < .0001, n = 90 | 30 oysters each from SR1 (yr 3), SR2 (yr 2) and a new third SR (yr 1). Fitted H range ≈ 60-220 mm, M ≈ 11-288 g [F≈] | p.3; SI p.3 | §2.2 ¶2; Fig S2 |
| CaCO₃ mass fraction of shell | 0.95 | g g⁻¹ | — | Cited from Fodrie et al. 2017 | p.3 | §2.2 ¶2 |
| Per-oyster calcification SR1 | 21.3 | g CaCO₃ ind⁻¹ yr⁻¹ | ±8.7 SD | 2021; yr-3 oysters | p.6 | §3.1 ¶1 |
| Per-oyster calcification SR2 | 20.1 | g CaCO₃ ind⁻¹ yr⁻¹ | ±8.2 SD | 2021; yr-2 oysters | p.6 | §3.1 ¶1 |
| Areal calcification SR1 | 22.2 | kg CaCO₃ m⁻² yr⁻¹ | ±10.8 SD | 2021 per-oyster value × 2021 density | p.6 | §3.1 ¶1 |
| Areal calcification SR2 | 23.8 | kg CaCO₃ m⁻² yr⁻¹ | ±15.6 SD | Same | p.6 | §3.1 ¶1 |
| Rounded values in Discussion | ~21 g ind⁻¹ yr⁻¹; ~22,000 g CaCO₃ m⁻² yr⁻¹ | — | — | Growth mostly in summer and fall | p.13 | §4.1 ¶2 |
| Literature range cited (Gutiérrez et al. 2003) | 50.0-90,000 | g CaCO₃ m⁻² yr⁻¹ | — | Mollusc shell production | p.13 | §4.1 ¶2 |
| Allometry check, SR1 | 21.2 | g CaCO₃ ind⁻¹ yr⁻¹ | — | M(116.8) − M(116.8 − 19.1 = 97.7) = 64.1 − 41.8 = 22.3 g shell, × 0.95 | — | [D] |
| Allometry check, SR2 | 19.9 | g CaCO₃ ind⁻¹ yr⁻¹ | — | M(91.1) − M(62.7) = 35.3 − 14.4 = 20.9 g shell, × 0.95 | — | [D] |
| Product of means (per-oyster × density) | SR1 21.9; SR2 20.8 | kg CaCO₃ m⁻² yr⁻¹ | Reported 22.2 and 23.8 | Mismatch for SR2; per-bag products presumably used but not shown | — | [D] |
| Sensitivity to rounding of the allometry coefficient | ±7 | % | Coefficient 0.00065-0.00075 | Passes through linearly to calcification | — | [D] |
| Molar areal calcification | SR1 221.8; SR2 237.8 | mol CaCO₃ m⁻² yr⁻¹ | Same CV as above | M(CaCO₃) = 100.087 g mol⁻¹ | — | [D] |
| Carbonate carbon fixed in shell | SR1 2.66; SR2 2.86 | kg C m⁻² yr⁻¹ | — | Inorganic C only | — | [D] |
| TA removed by calcification | SR1 443.6; SR2 475.6 | mol eq m⁻² yr⁻¹ | — | 2 eq per mol CaCO₃ | — | [D] |
| Per-oyster molar calcification | SR1 0.213 (2.56 g C); SR2 0.201 (2.41 g C) | mol CaCO₃ ind⁻¹ yr⁻¹ | — | — | — | [D] |
| Potential CO₂ release from calcification | SR1 6.5-9.1; SR2 7.0-9.7 (per oyster: 6.3-8.7 and 5.9-8.2 g CO₂) | kg CO₂ m⁻² yr⁻¹ | ψ = 0.67-0.93 (the in-situ range in Table A3.5) | Potential only: assumes full equilibration at constant pCO₂ and no other process. Area basis is uncertain. | — | [D] |
| Shell-height trajectory, QR | ≈8 (late 2017), ≈66 (Oct 2018), ≈94 (Oct 2019), ≈102 (Oct 2020), ≈104 (Aug 2021) | mm | Error bars ≈ ±3-9 | Seasonal measurements | p.6 | Fig 1 [F≈] |
| Shell-height trajectory, SR1 | ≈3 (Aug 2018), ≈45 (late 2018), ≈79 (Oct 2019), ≈109 (Oct 2020), ≈117 (Aug 2021) | mm | — | Same | p.6 | Fig 1 [F≈] |
| Shell-height trajectory, SR2 | ≈7 (Aug 2019), ≈31 (Oct 2019), ≈42 (Jun 2020), ≈62 (Aug 2020), ≈75 (Oct 2020), ≈91 (Aug 2021) | mm | — | Same | p.6 | Fig 1 [F≈] |

### A3.3 Sensors, sampling and QA

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Sonde | YSI EXO3 (pH_NBS, DO in mg L⁻¹ and % sat, salinity, temperature) | — | — | Reef and control centres | p.4 | §2.3 |
| Logging interval | 15 | min | — | ~Jul to ~Sep, 2018 and 2021 | p.4 | §2.3 |
| Deployment QR/QC | 27 Jun-28 Aug 2018 | dates | — | — | p.4 | Table 1 |
| Deployment SR1/SR2 (and SC) | 2 Jul-30 Sep 2021 | dates | — | — | p.4 | Table 1 |
| Sensor height | ~0.25 | m | — | Above sediment (controls) or above shell (reefs); on a latticed polycarbonate crate | p.4 | §2.3 |
| Anti-fouling | Copper wraps; wiper every 60 min; visits weekly to biweekly | — | — | — | p.4 | §2.3 |
| Drift tolerance before replacement | pH ±0.1; DO ±1% | pH units; % | — | Data from the failing interval removed | p.4 | §2.3 |
| QC procedure | IOOS 2015 gross-range/climatology and spike/rate-of-change tests | — | — | All variables removed at a flagged timepoint | p.4 | §2.3 |
| Timepoints | 36,535 (5 removed = 0.014%) | count | — | 5 sensor arrays; removed for salinity spikes > 3 psu per 15 min | p.4 | §2.3 |
| pH observations | > 36,000 | count | — | 5 sites | p.7 | §3.2 |
| Paired daily assessments | 207 | days | — | All three reef-control pairs | p.7 | §3.2 ¶1 |
| Macroalgae quadrats | 0.25 m² × 8 per site per sampling day | — | — | Weekly in 2021, within 50 m² areas, one observer | p.4 | §2.3 |
| Discrete sampling window | 16 Jul-10 Sep 2021 | dates | — | 9 events, 18 reef-control pairs, all 3 sites within 15 min. Stated as at least every other week; actual gap 20 Aug → 10 Sep = 21 d [D] | p.4, p.10 | §2.4; §3.3 |
| Sample depth | Surface | — | — | 2-L Van Dorn or peristaltic pump with Tygon tubing | p.4 | §2.4 |
| Bottles and preservation | 330 mL borosilicate, overflowed; 100 µL saturated HgCl₂; glass stopper with Apiezon L grease | — | — | — | p.4 | §2.4 |
| DIC analysis | VINDTA 3D extraction + UIC CM5017O coulometer | — | CRM recovery 99.84 ± 0.11% | Dickson CRMs before each run | p.4 | §2.4 |
| TA analysis | Apollo SciTech AS-ALK2 open-cell Gran titrator | — | **Precision not reported** | Standardized with Dickson CRMs | p.4 | §2.4 |
| T, S and DO paired with bottles | Hand-held YSI EXO at collection, or fixed sondes | — | — | Sondes are at ~0.25 m above the bed; bottles are surface samples | p.4 | §2.4 |
| Chlorophyll a | Weekly, triplicate, glass-fibre filters, Turner Designs fluorometer | µg L⁻¹ | — | Parsons et al. 1984 | p.4 | §2.4 |
| Statistics software | R v4.1.2; package rogme for shift functions | — | — | Sign tests, chi-square, Spearman, Wilcoxon, Harrell-Davis quantiles (bootstrap N = 1000, Hochberg correction), ANOVA on arcsine-sqrt survival | p.5-6 | §2.7 |

### A3.4 High-frequency pH (NBS scale) and DO

**Table 3 (p.7, 6578): daily pH_NBS dynamics, mean ± SD of daily statistics.**

| Statistic | SR1 (2021) | SR2 (2021) | SC (2021) | QR (2018) | QC (2018) |
|---|---|---|---|---|---|
| Mean daily mean | 7.76 ± 0.08 | 7.78 ± 0.09 | 7.84 ± 0.08 | 7.77 ± 0.11 | 7.82 ± 0.12 |
| Mean daily minimum | 7.38 ± 0.14 | 7.42 ± 0.13 | 7.49 ± 0.12 | 7.49 ± 0.12 | 7.60 ± 0.13 |
| Mean daily maximum | 8.04 ± 0.07 | 8.05 ± 0.10 | 8.11 ± 0.09 | 8.05 ± 0.14 | 8.05 ± 0.13 |
| Mean daily range | 0.66 ± 0.15 | 0.63 ± 0.15 | 0.62 ± 0.14 | 0.56 ± 0.13 | 0.45 ± 0.11 |

**Table 4 (p.9, 6580): daily DO dynamics (% air saturation), mean ± SD.**

| Statistic | SR1 | SR2 | SC | QR | QC |
|---|---|---|---|---|---|
| Mean daily minimum | 48.3 ± 15.7 | 48.6 ± 16.7 | 51.6 ± 13.4 | 48.3 ± 19.0 | 58.7 ± 13.9 |
| Mean daily mean | 90.9 ± 7.5 | 92.5 ± 9.2 | 93.0 ± 8.4 | 99.5 ± 11.2 | 95.8 ± 9.3 |
| Mean daily maximum | 133.3 ± 19.2 | 137.2 ± 25.0 | 137.5 ± 22.9 | 153.6 ± 21.9 | 134.0 ± 14.8 |
| Mean daily range | 85.0 ± 28.8 | 88.5 ± 32.1 | 85.9 ± 27.9 | 105.4 ± 29.3 | 75.3 ± 18.2 |

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| pH range, Sedge ambient | 7.23-8.49 | pH_NBS | — | SC, summer 2021 | p.6 | §3.2 ¶1; Fig 2b |
| pH range, Quogue ambient | 7.40-8.33 | pH_NBS | — | QC, summer 2018 | p.6 | §3.2 ¶1; Fig 2a |
| Lowest control pH and DO | 7.23; 8.6 | pH_NBS; % sat | — | Background (control) extremes | p.14 | §4.3 ¶1 |
| SC daily pH range minus QC daily pH range | 0.17 | pH units | — | Means from Table 3 | p.6 | §3.2 ¶1 |
| Spearman ρ, pH vs DO | 0.86 (QC); 0.91 (SC) | — | p < .0001 | Ambient water | p.6 | §3.2 ¶1 |
| Share of pH < 7.5 readings | SR1 12.0; SR2 10.5; SC 6.0; QR 6.2; QC 1.2 | % | Chi-square p < .0001 | Summer distributions | p.7; SI p.4 | §3.2 ¶2; Fig S3 |
| Share of pH < 7.25 readings between 04:00-08:00 | 92.1 | % | — | All sites | p.7 | §3.2 ¶3 |
| Share of pH > 8.25 readings between 14:00-18:00 | 85.0 | % | — | All sites | p.8 | §3.2 ¶3 |
| Share of pH < 7.25 readings at reef sites | 99.2 | % | — | 3 reef vs 2 control sites | p.8 | §3.2 ¶3; Fig S4 |
| Share of pH > 8.25 readings at reef sites | 36.4 | % | — | Same | p.8 | §3.2 ¶3; Fig S4 |
| Days with lower reef daily-mean pH | 205 of 207 | days | — | Sign tests p < .0001 | p.7 | §3.2 ¶1 |
| Median daily anomalies (pH and DO) | See Tables S1 and S2 (Section B3) | — | — | — | SI p.7-8 | — |
| DO anomaly, QR − QC | Daily mean +3.2; daily minimum −6.5; daily range +26.5 | % sat | Sign tests p < .0001 | 2018 | p.9 | §3.2 ¶4 |
| DO anomaly, SR1 − SC | Daily mean −1.9 (p < .0001); daily minimum −3.4 (p < .05); daily maximum lower (p < .05) | % sat | — | 2021 | p.9 | §3.2 ¶4 |
| DO anomaly, SR2 − SC | No metric significant | — | — | 2021 | p.9 | §3.2 ¶4 |

### A3.5 Discrete carbonate chemistry: Table 5 (complete) with independent recomputation

The first nine numeric columns (TA through Ω_cal) are **as printed** in Table 5 (p.11, 6582). The table gives time in UTC; the EDT column is UTC − 4 h [D]. The right-hand columns are [D], computed from TA, DIC, S and T with the paper's constants (Section A5), with KF from Dickson & Riley (1979), nutrients = 0 and pressure = 0:

- Ω_ar: aragonite saturation state.
- RF: Revelle factor, ∂ln pCO₂/∂ln DIC at constant TA.
- ψ: mol CO₂ released per mol CaCO₃ precipitated with pCO₂ held at its in-situ value (Frankignoulle et al. 1994 definition, ψ = 2(∂DIC/∂TA) at constant pCO₂, minus 1).
- "calc" columns: the independent recomputation of pH_T and pCO₂.

| Date, UTC (EDT) | Site | TA µmol kg⁻¹ | DIC µmol kg⁻¹ | S psu | T °C | pH_T | pCO₂ µatm | CO₃²⁻ µmol kg⁻¹ | Ω_cal | calc pH_T | calc pCO₂ | Ω_ar [D] | RF [D] | ψ [D] |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 7/16/21 12:30-12:45 (08:30) | SC | 2138.7 | 2053.5 | 28.95 | 25.828 | 7.64 | 1140.9 | 81.7 | 2.07 | 7.642 | 1140.9 | 1.34 | 15.73 | 0.829 |
| 7/16/21 12:30-12:45 | SR1 | 2082.4 | 2031.2 | 28.81 | 26.093 | 7.53 | 1454.3 | 63.8 | 1.62 | 7.534 | 1454.3 | 1.05 | 16.77 | 0.860 |
| 7/16/21 12:30-12:45 | SR2 | 2076.1 | 2020.21 | 28.82 | 26.056 | 7.55 | 1392.5 | 65.7 | 1.67 | 7.551 | 1392.5 | 1.08 | 16.62 | 0.856 |
| 7/16/21 18:45-19:00 (14:45) | SC | 2022.3 | 1800.66 | 29.45 | 27.261 | 7.98 | 445.1 | 158.3 | 4.01 | 7.977 | 445.1 | 2.62 | 10.52 | 0.674 |
| 7/16/21 18:45-19:00 | SR1 | 2023.3 | 1817.25 | 29.47 | 27.149 | 7.95 | 486.8 | 148.6 | 3.76 | 7.945 | 486.8 | 2.46 | 10.93 | 0.691 |
| 7/16/21 18:45-19:00 | SR2 | 2027.5 | 1821.82 | 29.63 | 26.786 | 7.95 | 485.0 | 148.3 | 3.74 | 7.947 | 485.0 | 2.45 | 10.95 | 0.692 |
| 7/26/21 21:30-21:45 (17:30) | SC | 2106.7 | 1888.73 | 28.8 | 27.712 | 7.96 | 492.0 | 159.8 | 4.07 | 7.959 | 492.0 | 2.66 | 10.90 | 0.686 |
| 7/26/21 21:30-21:45 | SR1 | 2071.1 | 1858.17 | 28.78 | 27.763 | 7.95 | 491.2 | 155.5 | 3.96 | 7.953 | 491.2 | 2.59 | 10.92 | 0.688 |
| 7/26/21 21:30-21:45 | SR2 | 2060.5 | 1874.5 | 28.74 | 27.796 | 7.89 | 572.6 | 138.4 | 3.53 | 7.894 | 572.6 | 2.31 | 11.65 | 0.716 |
| 7/27/21 6:30-6:45 (02:30) | SC | 2146.1 | 1996.69 | 29.6 | 24.986 | 7.82 | 713.6 | 117.2 | 2.94 | 7.824 | 713.6 | 1.91 | 13.21 | 0.764 |
| 7/27/21 6:30-6:45 | SR1 | 2063.8 | 2000.75 | 29.68 | 24.708 | 7.58 | 1264.4 | 68.1 | 1.71 | 7.583 | 1264.4 | 1.11 | 16.36 | 0.849 |
| 7/27/21 6:30-6:45 | SR2 | 2094 | 1994.97 | 29.53 | 24.757 | 7.70 | 970.3 | 87.2 | 2.19 | 7.695 | 970.3 | 1.42 | 15.07 | 0.814 |
| 7/27/21 10:15-10:30 (06:15) | SC | 2161.3 | 2143.25 | 29.04 | 24.8 | 7.44 | 1913.0 | 51.5 | 1.30 | 7.436 | 1913.0 | 0.84 | 17.53 | 0.890 |
| 7/27/21 10:15-10:30 | SR1 | 2122 | 2133.53 | 28.76 | 23.964 | 7.35 | 2323.7 | 40.3 | 1.02 | 7.347 | 2323.7 | 0.66 | 17.35 | 0.911 |
| 7/27/21 10:15-10:30 | SR2 | 2095.1 | 2101.67 | 28.94 | 24.117 | 7.36 | 2225.7 | 41.2 | 1.04 | 7.360 | 2225.7 | 0.67 | 17.37 | 0.908 |
| 8/10/21 9:15-9:30 (05:15) | SC | 2106.4 | 2094.48 | 28.58 | 23.62 | 7.43 | 1874.1 | 47.5 | 1.20 | 7.433 | 1874.1 | 0.77 | 17.68 | 0.895 |
| 8/10/21 9:15-9:30 | SR1 | 2105 | 2141.64 | 28.29 | 23.242 | 7.28 | 2742.8 | 32.9 | 0.83 | 7.275 | 2742.8 | 0.53 | 16.70 | 0.926 |
| 8/10/21 9:15-9:30 | SR2 | 2103.3 | 2115.95 | 28.98 | 23.679 | 7.34 | 2315.4 | 39.4 | 0.99 | 7.344 | 2315.4 | 0.64 | 17.30 | 0.912 |
| 8/11/21 9:15-9:30 (05:15) | SC | 2095.7 | 2077.61 | 28.25 | 24.6 | 7.45 | 1819.2 | 49.8 | 1.26 | 7.445 | 1819.2 | 0.82 | 17.60 | 0.890 |
| 8/11/21 9:15-9:30 | SR1 | 2090.9 | 2067.77 | 28.23 | 24.577 | 7.46 | 1737.1 | 51.6 | 1.31 | 7.463 | 1737.1 | 0.85 | 17.57 | 0.886 |
| 8/11/21 9:15-9:30 | SR2 | 2100.3 | 2089.06 | 28.37 | 24.503 | 7.42 | 1929.2 | 47.4 | 1.20 | 7.422 | 1929.2 | 0.78 | 17.60 | 0.895 |
| 8/20/21 17:45-18:00 (13:45) | SC | 2108.1 | 2007.18 | 29.26 | 26.717 | 7.68 | 1031.9 | 89.4 | 2.26 | 7.675 | 1031.9 | 1.48 | 14.93 | 0.811 |
| 8/20/21 17:45-18:00 | SR1 | 2072 | 1963.6 | 28.42 | 27.883 | 7.70 | 974.0 | 93.3 | 2.38 | 7.695 | 974.0 | 1.56 | 14.54 | 0.801 |
| 8/20/21 17:45-18:00 | SR2 | 2075 | 1982.19 | 29.03 | 26.787 | 7.66 | 1069.3 | 84.3 | 2.14 | 7.656 | 1069.3 | 1.39 | 15.18 | 0.818 |
| 9/10/21 10:15-10:30 (06:15) | SC | 1998.7 | 2028.56 | 27.27 | 22.218 | 7.31 | 2403.1 | 31.7 | 0.81 | 7.309 | 2403.1 | 0.52 | 17.04 | 0.925 |
| 9/10/21 10:15-10:30 | SR1 | 1986.2 | 1982.92 | 27.94 | 21.704 | 7.43 | 1778.7 | 40.9 | 1.03 | 7.428 | 1778.7 | 0.66 | 17.80 | 0.903 |
| 9/10/21 10:15-10:30 | SR2 | 1972.7 | 1981.97 | 28 | 21.849 | 7.38 | 1989.8 | 36.7 | 0.93 | 7.379 | 1989.8 | 0.59 | 17.55 | 0.912 |

**Ranges and means [D].**

| Quantity | SC (n = 9): min / mean / max | Reefs (n = 18): min / mean / max |
|---|---|---|
| TA (µmol kg⁻¹) | 1998.7 / 2098.2 / 2161.3 | 1972.7 / 2067.8 / 2122.0 |
| DIC (µmol kg⁻¹) | 1800.66 / 2010.1 / 2143.25 | 1817.25 / 1998.8 / 2141.64 |
| S (psu) | 27.27 / 28.80 / 29.60 | 27.94 / 28.80 / 29.68 |
| T (°C) | 22.218 / 25.31 / 27.712 | 21.704 / 25.19 / 27.883 |
| pH_T | 7.31 / 7.63 / 7.98 | 7.28 / 7.58 / 7.95 |
| pCO₂ (µatm) | 445.1 / 1315 / 2403.1 | 485.0 / 1456 / 2742.8 |
| CO₃²⁻ (µmol kg⁻¹) | 31.7 / 87.4 / 159.8 | 32.9 / 76.9 / 155.5 |
| Ω_cal | 0.81 / 2.21 / 4.07 | 0.83 / 1.95 / 3.96 |

- Ω_cal < 1 in 4 of 27 samples (matches the paper's statement on p.14).
- Ω_ar < 1 in 12 of 27 [D], including 4 of 9 control samples.
- In-situ ψ ranges 0.674-0.926 (mean 0.830) and RF ranges 10.5-17.8 [D].
- Every SC sample had pCO₂ > 440 µatm. The paper reports no atmospheric pCO₂ or air-sea flux.

### A3.6 Reef-control anomalies for the 18 discrete pairs [D]

Conventions:

- Δ = reef − control, the paper's convention.
- "CaCO₃-eq" = −ΔTA/2. This is the CaCO₃ precipitation that would explain ΔTA if nutrient and anaerobic TA terms are ignored.
- "DIC_org" = ΔDIC − ΔTA/2. This is the DIC change not explained by CaCO₃ (net respiration minus production).
- ΔAOU is read from Fig 8b [F≈], about ±3 µmol kg⁻¹. Points in the cluster near ΔAOU ≈ 0 to +7 cannot be individually resolved.

| Event (UTC) | Reef | ΔTA | ΔDIC | ΔS | ΔT °C | ΔpH_T | ΔpCO₂ µatm | ΔΩ_cal | CaCO₃-eq | DIC_org | ΔAOU [F≈] |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 7/16 12:30 | SR1 | −56.3 | −22.30 | −0.14 | +0.265 | −0.11 | +313.4 | −0.45 | +28.15 | +5.85 | ≈ −23 |
| 7/16 12:30 | SR2 | −62.6 | −33.29 | −0.13 | +0.228 | −0.09 | +251.6 | −0.40 | +31.30 | −1.99 | ≈ −30 (paper min −30.4) |
| 7/16 18:45 | SR1 | +1.0 | +16.59 | +0.02 | −0.112 | −0.03 | +41.7 | −0.25 | −0.50 | +16.09 | ≈ 0 to +7 |
| 7/16 18:45 | SR2 | +5.2 | +21.16 | +0.18 | −0.475 | −0.03 | +39.9 | −0.27 | −2.60 | +18.56 | ≈ 0 to +7 |
| 7/26 21:30 | SR1 | −35.6 | −30.56 | −0.02 | +0.051 | −0.01 | −0.8 | −0.11 | +17.80 | −12.76 | ≈ +4 |
| 7/26 21:30 | SR2 | −46.2 | −14.23 | −0.06 | +0.084 | −0.07 | +80.6 | −0.54 | +23.10 | +8.87 | ≈ +1 |
| 7/27 06:30 | SR1 | −82.3 | +4.06 | +0.08 | −0.278 | −0.24 | +550.8 | −1.23 | +41.15 | +45.21 | ≈ +7 |
| 7/27 06:30 | SR2 | −52.1 | −1.72 | −0.07 | −0.229 | −0.12 | +256.7 | −0.75 | +26.05 | +24.33 | ≈ +1 |
| 7/27 10:15 | SR1 | −39.3 | −9.72 | −0.28 | −0.836 | −0.09 | +410.7 | −0.28 | +19.65 | +9.93 | ≈ 0 to +7 |
| 7/27 10:15 | SR2 | −66.2 | −41.58 | −0.10 | −0.683 | −0.08 | +312.7 | −0.26 | +33.10 | −8.48 | ≈ 0 to +7 |
| 8/10 09:15 | SR1 | −1.4 | +47.16 | −0.29 | −0.378 | −0.15 | +868.7 | −0.37 | +0.70 | +47.86 | ≈ +49 |
| 8/10 09:15 | SR2 | −3.1 | +21.47 | +0.40 | +0.059 | −0.09 | +441.3 | −0.21 | +1.55 | +23.02 | ≈ +55 (paper max 55.2) |
| 8/11 09:15 | SR1 | −4.8 | −9.84 | −0.02 | −0.023 | +0.01 | −82.1 | +0.05 | +2.40 | −7.44 | ≈ −1 |
| 8/11 09:15 | SR2 | +4.6 | +11.45 | +0.12 | −0.097 | −0.03 | +110.0 | −0.06 | −2.30 | +9.15 | ≈ −10 |
| 8/20 17:45 | SR1 | −36.1 | −43.58 | −0.84 | +1.166 | +0.02 | −57.9 | +0.12 | +18.05 | −25.53 | ≈ −9 |
| 8/20 17:45 | SR2 | −33.1 | −24.99 | −0.23 | +0.070 | −0.02 | +37.4 | −0.12 | +16.55 | −8.44 | ≈ +2 |
| 9/10 10:15 | SR1 | −12.5 | −45.64 | +0.67 | −0.514 | +0.12 | −624.4 | +0.22 | +6.25 | −39.39 | ≈ −23 |
| 9/10 10:15 | SR2 | −26.0 | −46.59 | +0.73 | −0.369 | +0.07 | −413.3 | +0.12 | +13.00 | −33.59 | ≈ −23 |

TA, DIC, CaCO₃-eq and DIC_org are in µmol kg⁻¹.

### A3.7 Anomaly statistics reported by the paper, and their reproduction

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor / reproduction |
|---|---|---|---|---|---|---|
| Salinity difference, SR − SC | 0.00 | psu | ±0.36 (SD) | 18 discrete pairs | p.5 | §2.5 ¶1. Reproduced 0.001 ± 0.357 [D]; per-pair range −0.84 to +0.73 |
| Temperature difference, SR − SC | −0.11 | °C | — | Same | p.12 | Fig 8 caption. Reproduced −0.115 ± 0.444; range −0.84 to +1.17 [D] |
| Pairs with ΔTA < 0 | 83 | % | 15 of 18 | — | p.10 | §3.3 ¶1. Reproduced [D] |
| Positive ΔTA | 3.6 | µmol kg⁻¹ | ±2.3 (SD, n = 3) | — | p.10 | Reproduced 3.60 ± 2.27 [D] |
| ΔDIC in the positive-ΔTA pairs | 16.4 | µmol kg⁻¹ | ±4.9 (SD, n = 3) | — | p.10 | Reproduced 16.40 ± 4.86 [D] |
| ΔTA-ΔDIC OLS regression | ΔTA = 0.48·ΔDIC − 25.0 | µmol kg⁻¹ | Slope ±0.46, intercept ±13.3 (95% CI half-widths [D]); F = 4.85; r² = 0.23; p = 0.043; n = 18 | Summer 2021 | p.11; SI p.10 | §4.1 ¶1; Table S4. Reproduced: slope 0.480 (SE 0.218), intercept −24.99 (SE 6.29), p = 0.0426 [D] |
| Same regression, other estimators | RMA slope 0.995 (intercept −19.2); inverse-OLS slope 2.06 | — | — | Same data | — | [D] |
| Same regression, salinity-normalised | Slope 0.58; intercept −23.7; r² 0.48; p 0.001; 16/18 ΔTA < 0 | — | Upper bound: assumes a zero-TA freshwater end-member [A] | Same data | — | [D] |
| Empirical TA-S slope | 25.6 (SE 15.3, r² 0.10, all 27 samples); 41.2 (SE 24.5, r² 0.29, SC only); mean TA/S = 72.2 | µmol kg⁻¹ psu⁻¹ | — | Brackets the salinity effect on TA | — | [D] |
| ΔAOU | Median 1.2; range −30.4 to 55.2 | µmol kg⁻¹ | 39% of pairs negative, 61% positive | Sonde DO at collection | p.10 | §3.3 ¶2 |
| ΔΩ_cal | Median −0.25; range −1.24 to 0.23 | — | 78% of pairs negative | — | p.10 | §3.3 ¶2. Reproduced [D] |
| Samples with Ω_cal < 1 | 4 | count | Reef Ω augmented in 2 of them; 1 (SR2) above the AOU prediction | — | p.14 | §4.2 ¶3 |
| ΔpH_T (discrete) | Median −0.05; mean −0.052 | pH units | Range −0.24 to +0.12; 14/18 negative | — | — | [D] |
| ΔpCO₂ (discrete) | Mean +141 (SR1 +158, SR2 +124); median +95 | µatm | Range −624 to +869; 13/18 positive | Biased toward early morning (see A7) | — | [D] |
| Mean ΔTA; mean ΔDIC | −30.4; −11.2 | µmol kg⁻¹ | Medians −34.4 and −12.0; ΔDIC > 0 in 6/18 | — | — | [D] |

### A3.8 Macroalgae, chlorophyll a, O₂

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Macroalgae cover, SR1 − SC | 21.3 | % cover (median pseudo-difference) | 95% CI 6.9-46.9; V = 71; Bonferroni p = 0.028 | Weekly, summer 2021 | p.9; SI p.9 | §3.2 ¶5; Table S3 |
| Macroalgae cover, SR2 − SC | 42.0 | % cover | 95% CI 25.3-58.8; V = 77; p = 0.003 | Same | p.9; SI p.9 | Same |
| Macroalgae cover, SR2 − SR1 | 21.9 | % cover | 95% CI 11.9-29.1; V = 55; p = 0.018 | Same | SI p.9 | Table S3 |
| Macroalgae cover ranges | SC ≈ 4-74; SR1 ≈ 15-100; SR2 ≈ 41-100 | % | [F≈] | 30 Jun-20 Sep 2021 | p.10 | Fig 6a |
| Dominant macroalgae | *Ulva* (most abundant) and *Gracilaria* spp. | — | Personal observation | — | p.9 | §3.2 ¶5 |
| Quogue macroalgae | Qualitative differences noticed in 2018 | — | — | Not quantified | p.4 | §2.3 end |
| Chlorophyll a | 1.2-12.5 | µg L⁻¹ | No site differences (Wilcoxon p > .5) | Weekly, summer 2021 | p.9 | §3.2 ¶5; Fig 6b |
| DO statistics | See Table 4, Table S2 | % sat | — | — | — | — |
| AOU method | mg L⁻¹ → µmol L⁻¹ via 1/molar mass of O₂; then ÷ potential density (R package oce) → µmol kg⁻¹ | — | — | In-situ T, S, DO | p.5 | §2.5 ¶3 |

### A3.9 Juvenile oyster field experiments

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| 2020 initial height | 5.6 | mm | ±1.0 SD; n = 450 | 8 Jul-11 Oct 2020 (96 d); 3 trays × 50 per site (SR1, SR2, SC) | p.5 | §2.6 |
| 2021 initial height | 9.6 | mm | ±1.2 SD; n = 600 | 2 Jul-4 Aug 2021 (33 d); 4 trays × 50 per site | p.5 | §2.6 |
| Tray size and elevation | 43 × 28 cm; ~3 cm above the bottom | cm | — | HDPE mesh bag in a stack-nest crate | p.5 | §2.6 |
| Height measurement | Photographs; ImageJ 1.8.0_112 | — | — | Final heights only | p.5 | §2.6 |
| Median final height reduction, 2020 | SR1 24; SR2 39 | % vs SC | All quantiles significant | — | p.10 | §3.4 |
| Median final height reduction, 2021 | SR1 14; SR2 14 | % vs SC | All quantiles significant except SR1 q0.9 | — | p.10 | §3.4 |
| Median difference (Fig 9 labels) | 7.5; 12.1; 2.9; 3.0 | mm | — | SR1 2020; SR2 2020; SR1 2021; SR2 2021 | p.12 | Fig 9 |
| Survival (printed as "mortality"; values are almost certainly survival) | 2020: SR1 91.5 ± 13.1, SR2 94.7 ± 1.0, SC 86.0 ± 3.5. 2021: SR1 95.0 ± 6.2, SR2 95.0 ± 3.5, SC 95.5 ± 2.5 | % | Not significantly different (ANOVA) | — | p.10 | §3.4 end |
| Quantiles of final height | See Table S5 (Section B3) | mm | — | — | SI p.11 | — |
| Shell growth (median final − mean initial) | 2020: SC 25.56 (0.266 mm d⁻¹), SR1 18.10 (0.189), SR2 13.46 (0.140). 2021: SC 11.28 (0.342), SR1 8.40 (0.255), SR2 8.27 (0.251) | mm | — | Growth reduction vs SC: 2020 SR1 29%, SR2 47%; 2021 SR1 26%, SR2 27% | — | [D] |
| Range of growth reduction quoted | 14-39 | % | — | Final-height basis | p.14 | §4.2 ¶2 |

### A3.10 Context numbers quoted from other literature

These are not to be used as model inputs without checking the primary source.

| Item | Value | Page |
|---|---|---|
| Global loss of oyster reefs since the late 1800s (Beck et al. 2011) | 85% | p.2 |
| Economic loss from reef collapse (Grabowski et al. 2012) | US$17,700-121,000 ha⁻¹ yr⁻¹ | p.2 |
| Restoration projects worldwide (Duarte et al. 2020) | > 1600 | p.2 |
| US constructed reef area (Bersoza Hernández et al. 2018) | ~35 km² (Chesapeake ~18; Gulf ~15) | p.2; p.14 |
| Chesapeake model (Cerco & Noel 2007): 10-fold oyster biomass increase | ~1 µg L⁻¹ less chlorophyll | p.14 |
| pH thresholds used | < 7.5 harmful to post-larvae; < 7.25 "severely acidified"; > 8.25 "highly basified" | p.6, p.7 |

## A4. Equations and reaction stoichiometries

**As printed** (checked on the page images).

| ID | Equation exactly as written | Variables / meaning | Page | Check |
|---|---|---|---|---|
| E1 | `Ca+ + 2HCO3− ↔ CaCO3 + CO2 + H2O` (printed with **Ca⁺**) | Calcification and dissolution; the text states that NCC alters TA:DIC in a 2:1 ratio | p.5 (6576) §2.5 | **Typo: Ca⁺ should be Ca²⁺.** As printed the charge does not balance (−1 left, 0 right). ΔTA:ΔDIC = −2:−1 is correct. Caution: the 1 CO₂ on the right is closed-system bookkeeping. The CO₂ that actually goes to air at constant pCO₂ is ψ < 1 (0.67-0.93 for Table 5 states [D]). The paper does not misuse this. |
| E2 | `106 CO2 + 140 H2O + 16 NO3− + 1 HPO4²− ↔ (CH2O)106(NH3)16(H3PO4) + 18 OH− + 138 O2` | Redfield production on nitrate | p.5 | Atoms and charge balance (C 106, H 281, O 404, N 16, P 1, charge −18) [D]. **The TA coefficient is wrong.** The paper takes ΔTA:ΔDIC = 18:−106 by counting the OH⁻. Under the Dickson (1981) TA definition HPO₄²⁻ itself carries +1 TA; equivalently, in the explicit conservative TA of Wolf-Gladrow et al. 2007 (which the paper cites), TA rises by 1 per NO₃⁻ and by 1 per PO₄ taken up. So ΔTA = +16 + 1 = **+17 per 106 C**, and the slope is −0.160, not −0.170. |
| E3 | `106 CO2 + 108 H2O + 16 NH4+ + 1 HPO4²− ↔ (CH2O)106(NH3)16(H3PO4) + 16 H+ + 2 OH− + 106 O2` | Redfield production on ammonium | p.5 | Balances (C 106, H 281, O 324, charge +14) [D]. Unusual to show H⁺ and OH⁻ on the same side. **TA:** paper −14:−106; correct value −16 + 1 = **−15 per 106 C**, slope +0.142 (paper +0.13). |
| E4 | ΔTA = TA_SR − TA_SC; ΔDIC = DIC_SR − DIC_SC | Anomaly definitions (paired samples within 15 min) | p.5 | — |
| E5 | ΔΩ = Ω_SR − Ω_SC; ΔAOU = AOU_SR − AOU_SC | Ω here is calcite | p.5 | — |
| E6 | NCP slope "−0.17 to 0.13" (by N form and algal group); NCC slope approaches 2 | Interpretation of the ΔTA-ΔDIC slope (Cyronak et al. 2018) | p.5 | With correct TA bookkeeping the Redfield bounds are **−0.160 to +0.142** [D]; macroalgal C:N:P narrows them. The paper does not list the macroalgal ratios. |
| E7 | mass = 0.0007 × height^2.4 (g, mm) | Shell-mass allometry; R² = .74 | p.3; SI p.3 | Called "exponential" in the text, but it is a power law. The coefficient is given to 1 significant figure. |
| E8 | ΔTA = 0.48(ΔDIC) − 25.0 | OLS fit to 18 pairs | p.11 | Reproduced; see A3.7 for the ± meaning and model dependence. |
| E9 | Per-oyster CaCO₃ = 0.95 × [M(H₂₀₂₁) − M(H₂₀₂₀)]; areal rate = per-oyster × 2021 density | Calcification procedure | p.3 | Per-oyster values reproduced; SR2 areal value not reproduced (A3.2). |
| E10 | Nitrification −2 TA per NO₃⁻ formed; denitrification +1 TA per NO₃⁻ consumed; coupled −1 TA | Cites Wolf-Gladrow et al. 2007 | p.13 | Correct for the NH₄⁺ → N₂ step. Starting from organic N, the chain (ammonification +1, nitrification −2, denitrification +1) is **0 per N**. |

**Process vectors for the simulator [D].** These follow from the TA definition the paper cites. Units are mol per mol of process.

| Process | ΔDIC | ΔTA | ΔO₂ | Slope ΔTA/ΔDIC | Note |
|---|---|---|---|---|---|
| CaCO₃ precipitation (dissolution: signs reversed) | −1 | −2 | 0 | 2 | E1 corrected |
| Production on NO₃⁻ (Redfield 106:16:1) | −106 | +17 | +138 | −0.160 | Paper: +18 |
| Production on NH₄⁺ | −106 | −15 | +106 | +0.142 | Paper: −14 |
| Aerobic respiration releasing NH₄⁺ | +106 | +15 | −106 | +0.142 | Reverse of the row above |
| Aerobic respiration plus full nitrification | +106 | −17 | −138 | −0.160 | Reverse of production on NO₃⁻ |
| Nitrification (NH₄⁺ + 2 O₂ → NO₃⁻ + H₂O + 2 H⁺) | 0 | −2 per N | −2 per N | — | Matches p.13 |
| Denitrification (5 CH₂O + 4 NO₃⁻ + 4 H⁺ → 2 N₂ + 5 CO₂ + 7 H₂O) | +5 per 4 N | +4 per 4 N | 0 | 0.8 | +1 TA per NO₃⁻ (p.13) |
| Sulfate reduction and pyrite burial | — | — | — | — | Not addressed in this paper |

Implementation note: let the user pick the N source for photosynthesis and respiration. The paper's ±1 offsets change the slopes by about 0.01 and are immaterial to its conclusions, but should not be hard-coded.

## A5. Carbonate-system methods

| Item | What the paper states | Page | Notes / reproduction |
|---|---|---|---|
| Measured pair | DIC and TA, plus T and S | p.4 | — |
| Software | CO2SYS (CDIAC ftp URL). **Version not stated** (Excel vs MATLAB, v1 vs v2/v3). | p.4 | — |
| K1, K2 | Millero (2010) | p.4 | CO2SYS option 14; fit on the seawater (SWS) scale; designed for estuarine S. |
| KSO4 | Dickson (1990) | p.4 | Called a "disassociation coefficient" in the text. |
| Total boron | Lee et al. (2010) | p.4 | — |
| KF | **Not stated** | — | Dickson & Riley (1979), the CO2SYS v1/v2 default, matches marginally better than Perez & Fraga (1987): pCO₂ within ≤0.01% vs ≤0.02% [D]. |
| Nutrients (P, Si) | **Not stated; not measured** | — | Zero nutrients reproduces Table 5 [D]. |
| pH scale | Total (Table 5 header "pH_T") | p.11 | Confirmed by reproduction [D]. Sensor pH is on the **NBS** scale (p.4); the two are not directly comparable, and the offset is electrode-specific and not reported. |
| pCO₂ vs fCO₂ | pCO₂ (µatm) at in-situ T | p.11 | Reproduced as pCO₂ (fugacity converted per Weiss 1974) [D]. |
| Ω | Calcite only; Ca from salinity | p.5, p.11 | Mucci (1983) Ksp reproduces Ω_cal within ±0.005 [D]. |
| Air-sea flux, gas exchange, wind | **None** | — | No CO₂ release, ψ, or flux was computed anywhere in the paper. |
| O₂ | AOU from sonde DO, % saturation and density (oce) | p.5 | The O₂ solubility formulation is not stated (sonde-derived saturation). |

**Independent reproduction result [D].** The implementation used:

- Millero (2010) K1/K2 (SWS, converted to total scale).
- KSO4 from Dickson (1990).
- Total boron from Lee et al. (2010).
- KF from Dickson & Riley (1979).
- KB from Dickson (1990), KW from Millero (1995), K0 and the fugacity factor from Weiss (1974).
- Ksp from Mucci (1983), with Ca = 0.02128/40.087 × S/1.80655.
- Pressure 0 and nutrients 0.

Across all 27 rows of Table 5 the maximum deviations were:

- |ΔpH_T| ≤ 0.0055 (the table rounds to 0.01).
- pCO₂ within 0.044 µatm (≤ 0.01%), so exact to the printed 0.1 µatm.
- CO₃²⁻ within 0.047 µmol kg⁻¹.
- Ω_cal within 0.005.

Table 5 is therefore internally consistent with the stated constants and is a clean module-1 validation set.

**Equivalent settings in other tools** (the option codes come from memory; check them against current documentation):

- **PyCO2SYS:** `par1_type=1` (TA), `par2_type=2` (DIC), `opt_k_carbonic=14`, `opt_k_bisulfate=1`, `opt_total_borate=2`, `opt_k_fluoride=1`, `opt_pH_scale=1`, pressure 0, nutrients 0.
- **seacarb:** `carb(flag=15, var1=TA·1e-6, var2=DIC·1e-6, S, T, P=0, Pt=0, Sit=0, k1k2="m10", ks="d", b="l10", kf="dg", pHscale="T")`.

## A6. Actionable guidance for the simulator

### Module 1: chemistry engine

1. **Validation suite "Tomasetti2023_Table5".**
   - Inputs: the 27 rows of (TA, DIC, S, T), pressure 0, nutrients 0, with the constant set above.
   - Expected outputs: pH_T, pCO₂, CO₃²⁻ and Ω_cal as printed.
   - Tolerances: pH ±0.006 (table rounding), pCO₂ ±0.1 µatm (the independent check achieved ≤ 0.044), CO₃²⁻ ±0.06 µmol kg⁻¹, Ω ±0.006.
   - Add a **"CO2SYS-Millero2010 / Dickson1990 / Lee2010 / KF Dickson-Riley"** constants preset named after this paper.
2. **Secondary targets [D] for cross-checking the buffer-factor code** (verify with PyCO2SYS first). Use the Ω_ar, RF and ψ columns of A3.5. Sanity anchors:
   - SC 7/16 18:45 (TA 2022.3, DIC 1800.66, S 29.45, T 27.261): RF ≈ 10.5, ψ ≈ 0.674.
   - SC 9/10 10:15 (TA 1998.7, DIC 2028.56, S 27.27, T 22.218): RF ≈ 17.0, ψ ≈ 0.925.
   - RF is not monotonic in pCO₂ here: it peaks near DIC ≈ TA. Do not clamp it.
3. **Round-trip tests.** TA plus rounded pH_T (2 decimal places) recovers DIC within about ±2.5 µmol kg⁻¹ [D]. Use TA-DIC as the canonical pair. The pH-pCO₂ pair is ill-conditioned at this rounding.
4. **Brackish salinities (27-30).** The choice of K1/K2 matters here. Expose it, and show a warning when a seawater-only constant set (for example Lueker 2000) is used outside its validated salinity range.
5. **Two pH scales in one dataset.** Sonde pH is NBS and discrete pH is total-scale. Require scale metadata on every pH input and never difference values across scales.

### Module 2: process lab (TA-DIC diagram)

1. **Use the corrected vectors in A4.** Offer the paper's 18:−106 and −14:−106 only as a documented legacy option, if at all.
2. **Overlay dataset.** Plot the 9 SC states and 18 reef states from Table 5 on the TA-DIC chart, with pCO₂, pH and Ω isolines at about S 28.8 and T 25 °C. Also plot the anomaly cloud (Fig 7 equivalent) with the regression line and its 95% CI. Show the RMA and salinity-normalised alternatives as a sensitivity toggle.
3. **Worked validation case [D]: 7/27 06:30 UTC.**
   - Start from SC: TA 2146.1, DIC 1996.69, S 29.60, T 24.986, giving pH_T 7.824, pCO₂ 713.6, Ω 2.94.
   - Apply 41.15 µmol kg⁻¹ CaCO₃ precipitation alone: pH_T 7.721, pCO₂ 894.9, Ω_cal 2.30.
   - Then add 45.21 µmol kg⁻¹ net aerobic respiration (ignoring its small TA term), recomputed at SR1's S 29.68 and T 24.708: TA 2063.8, DIC 2000.75, pH_T 7.583, pCO₂ 1264.4, Ω 1.71. This matches Table 5 SR1 exactly.
   - This shows a vector sum of calcification plus respiration landing on an observed state.
4. **Running CO₂ tally.** For calcification, accumulate ψ × moles of CaCO₃ as *potential* atmospheric CO₂ (realised only on equilibration; see Module 3). Compute ψ at the state where equilibration actually happens, not at the reef. Example [D, A]: with SC-mean TA 2098.2 and S 28.80 re-equilibrated to an assumed pCO₂ of 420 µatm [A], ψ is
   - 0.676 at 25.3 °C
   - 0.716 at 20 °C
   - 0.752 at 15 °C
   - 0.819 at 5 °C

   The corresponding RF values are 10.7, 11.8, 13.0 and 15.9.
5. **Ω-AOU diagnostic (Fig 8 equivalent).** Flag pairs where the DIC_org and AOU signals disagree (A3.6). This reveals non-Redfield or anaerobic processes and gas-exchange asymmetry. Several Tomasetti pairs disagree by 20-40 µmol kg⁻¹ (A7, item 11).

### Module 3: time and exchange

1. **Preset "Shinnecock western bay, summer".**
   - Depth 2 m, tidal range 1 m, bay area 39 km².
   - T 21.7-27.9 °C and S 27.3-29.7 (discrete samples).
   - Initial states from the SC rows of Table 5.
   - Diel forcing amplitude targets (control site SC):
     - pH_NBS: daily mean 7.84, min 7.49, max 8.11, range 0.62.
     - DO % sat: daily min 51.6, mean 93.0, max 137.5.
     - Lows at 04:00-08:00 and highs at 14:00-18:00.
   - For QC (2018): pH_NBS mean 7.82, range 0.45.
2. **Not in the paper; must be user inputs.** Currents, residence time over the reef and in the bay, wind speed, and gas-transfer velocity k. Give sensitivity sliders and do not pre-fill them from this paper.
3. **Local residence-time consistency check [D].** With the annual-mean calcification (22.2-23.8 kg CaCO₃ m⁻² yr⁻¹, which is 0.025-0.027 mol m⁻² h⁻¹), producing the mean ΔTA of −30.4 µmol kg⁻¹ (15.2 µmol kg⁻¹ CaCO₃) in a 2 m column at ρ ≈ 1018 kg m⁻³ [A] needs about **1.1-1.2 h** of water contact over the reef. Summer rates above the annual mean would shorten this. A model reproducing these anomalies must resolve sub-tidal residence over the reef, not bay-scale flushing.
4. **Equilibration timescale [D formula].** For a well-mixed layer near equilibrium:

   τ_eq ≈ h·DIC / (k·RF·[CO₂*])

   For h = 2 m, DIC ≈ 1900-2100 µmol kg⁻¹, RF ≈ 10.5-17.8 and [CO₂*] at the chosen state, τ_eq scales as 1/k. Compare it with the bay flushing time to decide what fraction of ψ·ΔCaCO₃ is realised in the bay versus exported (the Halloran-type downstream problem).
5. **Ambient water is already a CO₂ source.** All nine SC samples had pCO₂ ≥ 445 µatm (up to 2403 at dawn). A reef perturbation adds to an outgassing flux rather than reversing an uptake. The simulator should report the *incremental* flux relative to a no-reef counterfactual, not the total flux.

### Module 4: reef box model

1. **Calcification sub-model, from this paper.**
   - Shell mass M = 0.0007·H^2.4 (g, mm); CaCO₃ = 0.95·ΔM.
   - Growth from Table 2: declining with age, roughly von Bertalanffy. The paper invokes VB but does not fit it, so fit per reef from Fig 1 or the Dryad data.
   - Validation targets:
     - SR1 (H 97.7 → 116.8 mm in 2021): 21.3 ± 8.7 g CaCO₃ per oyster per year.
     - SR2 (62.7 → 91.1 mm): 20.1 ± 8.2 g.
     - Areal: 22.2 ± 10.8 and 23.8 ± 15.6 kg CaCO₃ m⁻² yr⁻¹ at 1028 and 1036 oysters m⁻².
2. **Area basis.**
   - Add a parameter "fraction of reef footprint occupied by live-oyster bags or structure". The paper does not define whether density is per m² of bag or per m² of the 5 × 10 m footprint.
   - The default should be a user choice with a warning. Using a fraction of 1.0 is an upper bound.
3. **Monte Carlo** (Fodrie-style uncertainty).
   - Draw density and per-oyster calcification from distributions truncated at zero: CV about 17-42% for density (134% for QR) and about 41% for per-oyster rates. Lognormal is a reasonable shape [A].
   - The density-growth correlation is unknown, so test both independence and positive correlation. That correlation is the likely reason the SR2 areal mean exceeds the product of the means.
   - These calcification ranges exclude zero. Whether a net carbon budget includes zero (as noted for Fodrie et al. 2017) depends on the other terms, which this paper does not measure.
4. **Not measured here; take from other sources.** Filtration and clearance, biodeposition, burial, sediment remineralisation pathways (denitrification, sulfate reduction, pyrite), and planted-shell dissolution. The planted surf clam / oyster shell base has no reported mass or mineralogy. Surf clam shell is generally aragonitic, which should be verified. Ω_ar < 1 occurred in 12 of 27 samples [D], so substrate dissolution is a plausible, unquantified TA source.
5. **Macroalgae on reef structure.**
   - Cover was a median 21-42 percentage points higher than at the control.
   - *Ulva* dominated: it takes up CO₂ by day and respires at night.
   - Include it as a reef-associated NCP term, because the diel pH amplitude on reefs was larger.
6. **Reef vs control validation.**
   - Daily-mean pH_NBS anomaly −0.05 to −0.07 and daily-minimum anomaly −0.07 to −0.12 (Table S1).
   - Discrete ΔTA median −34 and mean −30 µmol kg⁻¹; ΔΩ_cal median −0.25 (summer, mostly morning samples).
   - Caution: QR showed a similar pH anomaly (−0.05) at about 18× lower oyster density (58 m⁻²). The pH effect does not scale simply with oyster density, so do not tune density alone to hit pH anomalies.
7. **Preset JSON skeleton**:

```json
{
  "id": "tomasetti2023_sedge_2021",
  "citation": "Tomasetti et al. 2023 GCB 29:6572-6590 doi:10.1111/gcb.16960",
  "constants": {"k1k2": "Millero2010", "kso4": "Dickson1990", "totalBoron": "Lee2010", "kf": "DicksonRiley1979", "pHScale": "total", "pressure_dbar": 0, "nutrients_umolkg": {"PO4": 0, "Si": 0}},
  "site": {"depth_m": 2, "tidalRange_m": 1, "bayArea_km2": 39, "reefFootprint_m2": 50, "reefControlDistance_m": 50,
           "currents": null, "residenceTime_h": null, "wind_ms": null, "k_gas": null},
  "oysters": {"SR1": {"density_m2": [1028, 176], "height_mm": [116.8, 8.4], "growth2021_mm": [19.1, 7.2], "calc_gCaCO3_ind_yr": [21.3, 8.7], "calc_kgCaCO3_m2_yr": [22.2, 10.8]},
              "SR2": {"density_m2": [1036, 440], "height_mm": [91.1, 9.1], "growth2021_mm": [28.4, 11.2], "calc_gCaCO3_ind_yr": [20.1, 8.2], "calc_kgCaCO3_m2_yr": [23.8, 15.6]},
              "allometry": {"a": 0.0007, "b": 2.4, "units": "g, mm", "caco3Fraction": 0.95},
              "densityBasis": "UNDEFINED (bag vs footprint)"},
  "discreteStates": "Table 5 (27 rows, A3.5)",
  "diel_pHNBS_SC": {"mean": 7.84, "min": 7.49, "max": 8.11, "range": 0.62},
  "diel_DOsat_SC": {"min": 51.6, "mean": 93.0, "max": 137.5}
}
```

## A7. Caveats, disputes and weaknesses

Each point is stated neutrally. Where a point cuts toward one side of the oyster-carbon debate, that is noted.

1. **The area basis of "per m²" is undefined.** Densities come from counts in monitoring bags (57 × 24 cm). The paper never says whether m⁻² refers to bag area or to the 50 m² reef footprint, or what fraction of the footprint the bag walls cover. Scaling 22 kg CaCO₃ m⁻² yr⁻¹ to the whole footprint could overstate reef-level calcification several-fold.
2. **Areal calcification is not reproducible from the summary statistics.** For SR2, 20.1 g × 1036 m⁻² = 20.8 kg, not the reported 23.8 [D]. The per-bag computation is not shown.
3. **Allometry issues.**
   - The Fig S2 data span shell heights of about 60-220 mm [F≈]. That is inconsistent with the stated sample (30 oysters each of 1st-, 2nd- and 3rd-year animals) and with the reef means (SR1 117 mm, SR2 91 mm). First-year growth was 34-58 mm (Table 2), yet only about one plotted point lies below about 80 mm.
   - The coefficient is given to 1 significant figure (±7%).
   - The relation is called "exponential" but is a power law.
   - The SR2 2020 height (about 63 mm [D]) lies at the edge of the fitted range.
4. **Gross calcification by young, fast-growing reefs.** The calcification is shell accretion by live oysters on 2-3-year-old subtidal reefs. It is not net reef CaCO₃ accumulation: there is no accounting for mortality, dead-shell dissolution, taphonomic loss or burial. The authors note that older reefs would show less influence (p.13). The rates should not be generalised to mature or intertidal reefs.
5. **The sensor pH anomalies are smaller than the QA tolerance.**
   - pH drift tolerance was ±0.1 NBS, while the reported reef effects are 0.05-0.07.
   - No co-located intercalibration of the reef and control sondes is reported.
   - The discrete total-scale pH supports the sign of the effect (14 of 18 pairs negative, median −0.05 [D]). The precise magnitude of the high-frequency anomalies depends on sensor offsets.
6. **Internal inconsistencies.**
   - The text says minimum-pH depressions were 0.12, 0.08 and 0.07 for SR1, SR2 and QR (p.7), but Table S1 gives −0.12, −0.07 and −0.08 (SR2 and QR swapped).
   - In Table S1, the SR2 ΔpH_min CI (−0.10, −0.09) does not contain the median −0.07.
   - In Table S2, the SR1 ΔDO_mean CI is printed with its bounds reversed (−1.4, −2.9).
   - Survival values are labelled "mortality" (p.10).
   - The SR:QR growth ratio is printed as 4.3 where 4.2 follows from the means.
   - Sampling was stated as "at least every other week" but had a 21-day gap.
7. **The pH effect does not scale with oyster density.**
   - QR (58 ± 78 oysters m⁻², 66 mm) showed a daily-mean pH depression (−0.05) comparable to the SR reefs at about 1030 m⁻².
   - The authors treat this as evidence for similar outcomes across reefs (p.13). It equally suggests that reef structure, macroalgae, sediment, local hydrodynamics or sensor offsets contribute independently of oyster metabolism.
   - There was no discrete chemistry at Quogue.
8. **Water-mass heterogeneity between sites 50 m apart.**
   - The mean ΔS is 0.00, but individual pairs reach |ΔS| = 0.84 psu and |ΔT| = 1.17 °C (8/20 SR1) [D].
   - With an empirical TA-S slope of 26-72 µmol kg⁻¹ psu⁻¹ [D], the salinity effect on single-pair ΔTA can reach tens of µmol kg⁻¹. Under zero-end-member normalisation, 8/20 SR1 changes from −36 to +25 and 9/10 SR1 from −13 to −60.
   - The overall majority-negative conclusion survives (16/18 negative) [D].
   - Flow direction between reef and control at each sampling time is not reported. The control could have been downstream of the reef (contaminated) on some tides. The team's tide notes put 7 of 9 events on an ebb tide.
9. **TA precision is not reported.** 6 of 18 |ΔTA| values are ≤ 5.2 µmol kg⁻¹. Only 12 pairs show unambiguous TA depletion. The DIC certified-reference-material recovery of 99.84% implies about −3 µmol kg⁻¹ bias if uncorrected; this cancels in the anomalies.
10. **The regression slope is not robust.** The ± values are 95% CIs (slope 0.02-0.94). OLS (0.48), reduced major axis (1.0) and inverse OLS (2.06) differ greatly, and r² is 0.23 [D]. An NCC:NCP ratio should not be inferred from 0.48. Diel sampling mixes NCP of different signs with near-constant calcification, which explains the large negative intercept better than a single slope does.
11. **O₂ and DIC are decoupled in several pairs [D, F≈].**
    - 7/27 06:30 UTC, SR1: DIC_org +45 µmol kg⁻¹ but ΔAOU ≈ +7.
    - 7/16 12:30 UTC: ΔAOU ≈ −23 to −30 (reef O₂ higher) with DIC_org ≈ 0.
    - Possible causes:
      - Anaerobic respiration, which adds DIC and TA without O₂ use and so makes −ΔTA/2 an underestimate of calcification.
      - Re-oxidation of reduced species.
      - Faster O₂ than CO₂ gas exchange.
      - Mismatch between sonde DO (near the bed, about 0.25 m up) and surface bottle samples.
    - Nutrients (NH₄⁺, NO₃⁻, PO₄) were not measured, so the N-cycle TA terms are unconstrained for small anomalies.
12. **The dissolution inference is weak.** The cases cited as possible alkalinity regeneration (Ω < 1 samples) had negative ΔTA. Their departure from AOU-predicted Ω is explained just as well by the O₂-DIC decoupling in item 11.
13. **Sampling bias by time of day and season.** Six of nine discrete events were at night or early morning (02:30-08:30 EDT) [D], when respiration signals peak, and all fell in a summer window. Mean ΔpCO₂ (+141 µatm) and ΔTA are therefore not daily or annual means and must not be annualised.
14. **Attribution of the juvenile growth slowdown.**
    - The 2020 experiment had no chemistry or sonde monitoring.
    - The trays were about 3 cm above the bed: a different microhabitat from the sondes (about 0.25 m) and from the reef interstices.
    - Near-bed seston depletion by dense adults, reduced flow, biodeposit loading and smothering by macroalgal mats (up to 100% cover) were not measured. Chlorophyll was measured weekly and showed no site differences.
    - "Reduced TA and Ω" is the authors' inference, not an isolated mechanism. Reef Ω_cal was ≥ 1 in 16 of 18 samples.
15. **Relevance to the oyster carbon-credit debate. This paper makes no carbon claim.**
    - **Against "shell = carbon storage" claims.** The data show calcification depleting TA in overlying water and raising pCO₂ (13 of 18 pairs). This is consistent with calcification acting as a CO₂ *source* term, with in-situ ψ of 0.67-0.93 [D]. Counting shell carbonate carbon as sequestered would be chemically wrong.
    - **Against using this paper to assert large reef CO₂ emissions.**
      - The study measured no air-sea flux, no organic burial and no counterfactual.
      - Its calcification rates come from young, dense, fast-growing pilot reefs with an undefined area basis.
      - Its anomalies are local, summer and mostly early-morning values.
      - The "potential" CO₂ release (6.5-9.7 kg CO₂ m⁻² yr⁻¹ on the paper's undefined per-m² basis [D]) is realised only on equilibration: downstream, over the CO₂ equilibration timescale τ_eq (Module 3, item 4), which this paper cannot constrain. It depends on temperature at equilibration (ψ falls from about 0.82 at 5 °C to 0.68 at 25 °C at 420 µatm [D, A]), and is offset or augmented by sediment TA generation and shell dissolution, neither of which was measured.
16. **Mixed pH scales.** pH thresholds (7.5, 7.25, 8.25) are applied to NBS-scale electrode data. Thresholds from laboratory studies may have been defined on other scales. Discrete pH is total scale.
17. **Re-analysis is possible.** The Dryad dataset (doi:10.5061/dryad.37pvmcvrq) would allow re-analysis of the sensor offsets, the daily statistics and the regressions.

---

# B. Supporting Information (`Tomasetti 2023-supinfo.pdf`)

## B1. Citation and summary

The Supporting Information for Tomasetti et al. (2023) is 11 pages with no new methods text. It contains:

- Fig S1: site map.
- Fig S2: shell mass-height allometry.
- Fig S3: summer pH frequency distributions with the share below 7.5.
- Fig S4: diel scatter of pH coloured by DO, with pie charts of extremes.
- Fig S5: one-month DO time series.
- Table S1: median daily pH anomalies.
- Table S2: median daily DO anomalies.
- Table S3: Wilcoxon tests on macroalgae.
- Table S4: the ΔTA-ΔDIC regression.
- Table S5: shift-function quantiles of juvenile final heights.

## B2. Key claims with evidence

The SI provides the statistical detail behind main-text claims 1-3, 7, 9 and 10 (Section A2). In Table S1, the reef-minus-control differences in daily mean, minimum and maximum pH are negative and significant at all three reefs. The daily pH range is significantly larger at QR and SR1 but not at SR2. DO effects are significant at QR (all metrics) and SR1 (mean, minimum, maximum) but not at SR2 (Table S2). Macroalgae differ among all three Sedge sites (Table S3). The regression is significant at p = 0.043 (Table S4). Juveniles were shorter on reefs at every quantile except SR1's 0.90 quantile in 2021 (Table S5).

## B3. Quantitative content (complete tables)

**Table S1 (SI p.7).** Median difference (reef − control) in daily pH statistics (pH_NBS), with CI. Bold in the original means significant by sign test; "(n.s.)" marks the one non-bold cell.

| Pair | ΔpH_mean | ΔpH_min | ΔpH_max | ΔpH_range |
|---|---|---|---|---|
| QR − QC | −0.05 (−0.06, −0.04) | −0.08 (−0.10, −0.06) | −0.02 (−0.04, −0.01) | 0.08 (0.05, 0.13) |
| SR1 − SC | −0.07 (−0.08, −0.07) | −0.12 (−0.14, −0.09) | −0.06 (−0.07, −0.05) | 0.05 (0.01, 0.08) |
| SR2 − SC | −0.06 (−0.07, −0.06) | −0.07 (−0.10, −0.09) [CI excludes median; typo] | −0.07 (−0.08, −0.05) | 0.01 (−0.01, 0.04) (n.s.) |

**Table S2 (SI p.8).** Median difference in daily DO statistics (% air saturation), with CI. Bold in the original is significant; "(n.s.)" marks non-bold cells.

| Pair | ΔDO_mean | ΔDO_min | ΔDO_max | ΔDO_range |
|---|---|---|---|---|
| QR − QC | 3.2 (2.7, 4.7) | −6.5 (−11.6, −3.5) | 14.0 (10.4, 21.2) | 26.5 (18.3, 34.7) |
| SR1 − SC | −1.9 (−1.4, −2.9) [bounds reversed] | −3.4 (−5.7, −0.8) | −2.0 (−3.2, −0.04) | 1.7 (−1.1, 6.0) (n.s.) |
| SR2 − SC | −0.6 (−1.1, 0.4) (n.s.) | −3.6 (−6.2, 0.3) (n.s.) | −0.1 (−1.8, 1.6) (n.s.) | 3.0 (−2.6, 6.1) (n.s.) |

**Table S3 (SI p.9).** Wilcoxon signed-rank tests on weekly macroalgae cover.

| Comparison | V | Median (pseudo) | 95% CI | Adjusted p (Bonferroni) |
|---|---|---|---|---|
| SR1 − SC | 71 | 21.3% | 6.9%-46.9% | 0.028 |
| SR2 − SC | 77 | 42.0% | 25.3%-58.8% | 0.003 |
| SR2 − SR1 | 55 | 21.9% | 11.9%-29.1% | 0.018 |

**Table S4 (SI p.10).** Linear regression of ΔTA on ΔDIC.

| Statistic | Value |
|---|---|
| Slope | 0.48 ± 0.46 (95% CI half-width [D]) |
| Intercept | −25.0 ± 13.3 (95% CI half-width [D]) |
| F | 4.85 |
| r² | 0.23 |
| p | 0.043 |

**Table S5 (SI p.11).** Shift-function quantiles of juvenile final shell height (mm). "Difference" = control − reef. "CI" = 95% CI of the difference.

| Year (deployment) | Reef | Quantile | Control | Reef | Difference | CI lower | CI upper | p |
|---|---|---|---|---|---|---|---|---|
| 2020 (96 d) | SR1 | 0.10 | 21.54 | 16.78 | 4.76 | 2.41 | 7.08 | 0.000 |
| 2020 | SR1 | 0.25 | 25.30 | 19.78 | 5.52 | 3.02 | 8.45 | 0.000 |
| 2020 | SR1 | 0.50 | 31.16 | 23.70 | 7.46 | 5.18 | 9.75 | 0.000 |
| 2020 | SR1 | 0.75 | 36.74 | 27.89 | 8.85 | 5.89 | 12.09 | 0.000 |
| 2020 | SR1 | 0.90 | 41.32 | 31.90 | 9.42 | 6.70 | 12.49 | 0.000 |
| 2020 | SR2 | 0.10 | 21.54 | 12.69 | 8.85 | 6.91 | 10.65 | 0.000 |
| 2020 | SR2 | 0.25 | 25.30 | 14.78 | 10.53 | 8.42 | 13.10 | 0.000 |
| 2020 | SR2 | 0.50 | 31.16 | 19.06 | 12.10 | 9.66 | 14.48 | 0.000 |
| 2020 | SR2 | 0.75 | 36.74 | 22.78 | 13.96 | 10.90 | 17.20 | 0.000 |
| 2020 | SR2 | 0.90 | 41.32 | 26.21 | 15.11 | 12.90 | 18.13 | 0.000 |
| 2021 (33 d) | SR1 | 0.10 | 16.22 | 13.14 | 3.07 | 1.70 | 4.13 | 0.000 |
| 2021 | SR1 | 0.25 | 18.40 | 15.49 | 2.92 | 1.87 | 4.15 | 0.000 |
| 2021 | SR1 | 0.50 | 20.88 | 18.00 | 2.88 | 1.60 | 4.07 | 0.000 |
| 2021 | SR1 | 0.75 | 23.61 | 21.03 | 2.58 | 0.73 | 4.11 | 0.000 |
| 2021 | SR1 | 0.90 | 26.00 | 24.89 | 1.11 | −1.45 | 3.27 | 0.402 |
| 2021 | SR2 | 0.10 | 16.22 | 14.39 | 1.82 | 0.93 | 2.76 | 0.000 |
| 2021 | SR2 | 0.25 | 18.40 | 15.85 | 2.55 | 1.64 | 3.61 | 0.000 |
| 2021 | SR2 | 0.50 | 20.88 | 17.87 | 3.01 | 2.08 | 3.97 | 0.000 |
| 2021 | SR2 | 0.75 | 23.61 | 20.51 | 3.10 | 1.45 | 4.70 | 0.000 |
| 2021 | SR2 | 0.90 | 26.00 | 22.78 | 3.22 | 1.65 | 4.92 | 0.000 |

**SI figures: quantitative content.**

| Item | Value | Units | Notes | Page |
|---|---|---|---|---|
| Fig S1 map | Coordinates as in A3.1 [F≈]; scale bars 100 m (Sedge) and 80 m (Quogue) | ° | Stars are reefs; circles are approximate control locations | SI p.2 |
| Fig S2 allometry | y = 0.0007x^2.4; R² = 0.7427; x ≈ 60-220 mm, y ≈ 11-288 g [F≈] | g, mm | Sedge-region oysters; heteroscedastic, with large scatter above 120 mm | SI p.3 |
| Fig S3 share of pH < 7.5 | SR2 10.5; SR1 12.0; SC 6.0; QR 6.2; QC 1.2 | % | All summer observations; pH axis 7.0-8.5 | SI p.4 |
| Fig S4 diel pattern | pH minima around dawn and maxima mid-to-late afternoon at all sites; pie charts give the share of observations above 8.25 and below 7.25 by site | — | Pie for < 7.25 is dominated by SR1 (about three-quarters [F≈]) and SR2 | SI p.5 |
| Fig S5 DO series | DO spans about 0-205% saturation [F≈]. QR shows the largest swings (near 0% minima in mid-July 2018 [F≈]) | % sat | One-month windows: QR Jun-Jul 2018; SR1 Jul 2021; SR2 Aug 2021 | SI p.6 |

## B4. Equations

- The only equation in the SI is Fig S2's power law, y = 0.0007x^2.4 (R² = 0.7427). It is the same as main-text E7; see A4 for the issues.
- Table S4 restates E8.

## B5. Carbonate-system and statistical methods in the SI

There are no carbonate-system methods in the SI. Statistical conventions:

- Tables S1 and S2: medians of daily anomalies with CIs; significance by sign tests, shown in bold.
- Table S3: Wilcoxon signed-rank with Bonferroni adjustment.
- Table S5: shift function with Harrell-Davis quantiles. The p-values are presumably Hochberg-adjusted as described in the main text (p.6); the SI does not restate this.

## B6. Guidance for the simulator (SI-specific)

- **Tables S1 and S2 as targets.** Use them as reef-minus-control targets for any diel reef/control model (modules 3-4). They are medians of *daily statistics*, so compare like with like: compute daily mean, minimum, maximum and range from simulated 15-min series before differencing.
- **Fig S2 for the allometry.** Use it to define the valid range of the shell-mass allometry (about 60-220 mm). Warn when it is applied below about 60 mm. Note that the scatter is large: R² = 0.74.
- **Table S5 for juvenile growth.** If a growth-response module is built, it can use Table S5 to validate juvenile growth differences. Convert to growth increments (A3.9 [D]) rather than final heights.

## B7. Caveats specific to the SI

- Table S1 SR2 ΔpH_min: the CI excludes the point estimate. Also, the main text swaps the SR2 and QR minimum-pH values.
- Table S2 SR1 ΔDO_mean: the CI bounds are reversed.
- Table S5's "Difference" is control − reef (positive means the reef oysters were smaller). The paper's chemistry anomalies use reef − control. Do not mix the conventions.
- Fig S2's size range does not match the stated sample composition (A7, item 3).
- The Fig S4 hour axis has no time zone (the discrete-sample table uses UTC).

---

# C. Team write-up (`Tomasetti_Write_up_10_22_2026.txt`)

## C1. Citation and summary

This is an internal team document dated 10/22/2026, with no title or authors in the file. It re-tabulates the nine discrete sampling events of Tomasetti et al. (2023) Table 5. For each event it gives:

- TA and DIC for SC, SR1 and SR2.
- ∆TA and ∆DIC computed as **control − reef** (the opposite sign to the paper).
- The per-pair ratio ∆TA:∆DIC.
- Sample time in UTC and in "LST" (UTC − 4 h).
- A tide-stage note with high- and low-tide times.

The source of the tide times is not given.

## C2. Key claims

The write-up makes no explicit claims. It appears intended to compare per-event ∆TA:∆DIC ratios with the 2:1 calcification stoichiometry and to attach diel and tidal context to each event.

## C3. Quantitative content and verification

Every TA, DIC and ∆ value matches Table 5 of the paper. ∆DIC is rounded in five pairs (8/10 SR1 and SR2, 8/20 SR1 and SR2, 9/10 SR1). The ratios match, with one exception: 8/11 SR1, where 4.8/9.84 = 0.488 is printed as 0.48 (0.49 when rounded).

| Event (UTC; "LST") | Tide note in write-up | SR1 ∆TA / ∆DIC / ratio | SR2 ∆TA / ∆DIC / ratio | Verified |
|---|---|---|---|---|
| 7/16 12:30; 08:30 | Morning, falling tide (HT 04:37, LT 10:18) | 56.3 / 22.3 / 2.52 | 62.6 / 33.29 / 1.88 | Yes |
| 7/16 18:45; 14:45 | Afternoon, rising tide (LT 10:46, HT 17:15) | −1 / −16.59 / 0.06 | −5.2 / −21.16 / 0.25 | Yes |
| 7/26 21:30; 17:30 | Late afternoon, falling (HT 14:00, LT 19:31) | 35.6 / 30.56 / 1.16 | 46.2 / 14.23 / 3.24 | Yes |
| 7/27 06:30; 02:30 | Night, near high tide (HT 02:19, LT 08:12) | 82.3 / −4.06 / −20.27 | 52.1 / 1.72 / 30.29 | Yes |
| 7/27 10:15; 06:15 | Morning, falling (HT 02:19, LT 08:12) | 39.3 / 9.72 / 4.04 | 66.2 / 41.58 / 1.59 | Yes |
| 8/10 09:15; 05:15 | Pre-dawn, falling (HT 01:11, LT 06:55) | 1.4 / −47.2 / −0.03 | 3.1 / −21.5 / −0.14 | Yes (rounded) |
| 8/11 09:15; 05:15 | Pre-dawn, falling (HT 01:54, LT 07:36) | 4.8 / 9.84 / 0.48 | −4.6 / −11.45 / 0.40 | SR1 ratio should be 0.49 |
| 8/20 17:45; 13:45 | Afternoon, falling (HT 10:23, LT 15:58) | 36.1 / 43.6 / 0.83 | 33.1 / 25 / 1.32 | Yes (rounded) |
| 9/10 10:15; 06:15 | Morning, falling (HT 02:15, LT 07:52) | 12.5 / 45.6 / 0.27 | 26 / 46.59 / 0.56 | Yes (rounded) |

In this table ∆ = SC − SR, in µmol kg⁻¹.

## C4. Equations

- ∆TA = TA_SC − TA_SR and ∆DIC = DIC_SC − DIC_SR (the sign is inverted relative to the paper's E4).
- Ratio = ∆TA/∆DIC, which is invariant to the sign convention.

## C5. Carbonate-system methods

None of its own: the TA/DIC values are taken from the paper's Table 5, and no speciation or constants are applied.

## C6. Guidance for the simulator

1. **Do not use per-pair ∆TA:∆DIC ratios as process diagnostics.**
   - They are unstable when ∆DIC ≈ 0: −20.27 and +30.29 on 7/27 02:30 LST come from ∆DIC of −4.06 and +1.72.
   - They conflate calcification with net respiration.
   - Use the two-vector decomposition instead: CaCO₃-eq = −ΔTA/2 and DIC_org = ΔDIC − ΔTA/2 (A3.6). This can be shown directly as vectors on the module-2 TA-DIC chart.
2. **Keep the tide and diel metadata** (tide stage, hours from high or low water, local time) as fields on each event in the preset. That allows filtering and tests of whether flow direction (control upstream vs downstream) biases the anomalies.
3. **Standardise on one sign convention** (the paper's reef − control) across the simulator, and label every Δ.

## C7. Caveats

1. **"LST" is mislabelled.** UTC − 4 h is EDT (local daylight time). Local *standard* time (EST) would be UTC − 5. Relabel the column EDT, or shift it by an hour if standard time was intended.
2. **Tide-time inconsistency on 7/16.** One note gives low tide at 10:18 and the other at 10:46. The reference station, the source and the time base of the tide predictions should be stated.
3. **Ratio rounding.** 8/11 SR1 should be 0.49.
4. **Salinity offsets are not flagged.** The table omits salinity. Pairs with |ΔS| ≥ 0.28 psu are 7/27 10:15 SR1, 8/10 SR1 and SR2, 8/20 SR1, and 9/10 SR1 and SR2 [D]; for these, ΔTA could be strongly affected by water-mass differences (A7, item 8). Add S and T columns, and a salinity-normalised variant.
5. **The tide stages are not neutral.** Seven of nine events were on a falling tide. If ebb flow ran systematically from reef to control or the reverse, anomalies could be biased (attenuated or contaminated). The paper does not report current direction.

---

# D. Reproducibility notes for derived values

- **Scripts** (in the session scratchpad, which may be cleared; copy them if needed): `C:/Users/jason/AppData/Local/Temp/claude/6eaa4b37fb6eb092/023a40c4-8e5d-4ab7-8a10-f276a9ea584e/scratchpad/tools/`.
  - `co2calc.py`: a CO2SYS-style solver with the constants listed in A5. Solves TA-DIC by bisection on [H⁺]. Computes the Revelle factor by central difference and ψ by isocapnic re-equilibration after a 1 µmol kg⁻¹ CaCO₃ step.
  - `table5_check.py`: Table 5 reproduction, anomaly statistics, regressions (OLS, RMA, inverse), and salinity-sensitivity analysis.
  - `derived.py`: allometry checks, molar and CO₂ conversions, juvenile growth, ψ at the assumed 420 µatm equilibrium, residence-time check, and the decomposition example.
- **ψ definition.** ψ = moles of CO₂ released per mole of CaCO₃ precipitated with pCO₂ held at the starting value (Frankignoulle et al. 1994). Equivalently, ψ = 2·(∂DIC/∂TA) at constant pCO₂, minus 1. This was computed at the in-situ state for each Table 5 row. The atmospheric outcome requires ψ at the equilibration state; see A6, Module 2 item 4.
- **Assumptions [A] used in derived values:**
  - Atmospheric pCO₂ of 420 µatm (illustration only).
  - Seawater density 1018 kg m⁻³ for the residence-time estimate.
  - Zero-TA freshwater end-member for the salinity-normalisation upper bound.
  - Lognormal distributions for the Monte Carlo suggestion.
  - The water depth of 2 m is the paper's value.
