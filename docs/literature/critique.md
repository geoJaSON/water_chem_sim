# Extraction: "Critique of Tomasetti et al. 2023" (team peer-review-style critique, Oct 2026)

**Assignment key:** `critique`

**Source:** `scratchpad/text/Critique_of_Tomasetti_et_al_2023.txt` (872 lines), extracted from `Oyster Chem/Our Positions Reponses and Data/Critique of Tomasetti et al. 2023.html`. I compared the extraction against the HTML. It is complete: the text content is essentially the same length (272,998 vs 272,469 characters after whitespace normalisation), nothing is hidden, and the chart tooltips repeat the 18-row data table.

**How locations are cited.** The critique is an HTML page with no page numbers, so locations are given in three ways:
- `L123` is a line number in the text extraction.
- `G4-1` is a claim ID from the critique's "Full verification log".
- `§Major issues` and similar are section headings.

Numbers taken from the Tomasetti paper itself are cited as `T23 p.6582 (PDF p.11)`. I read them from the PDF page image.

**Independent checks (not from the document).** I re-ran the critique's chemistry in **seacarb 3.4.3** (R 4.5.0) and its arithmetic in Python. The scripts and their outputs are in `C:\Users\jason\AppData\Local\Temp\claude\6eaa4b37fb6eb092\023a40c4-8e5d-4ab7-8a10-f276a9ea584e\scratchpad\verify\` (`recompute_sws.R`, `sensitivity.R`, `psi.R`, `psi_eq.R`, `jensen.R`, `arith.py`, `table5.csv`). Every result marked **Check:** is my computation and does not come from the critique.

---

## 1. Citation and summary

**Document.** *Critique of Tomasetti et al. 2023: Peer-review style critique, October 2026.* An internal team document in HTML, "Prepared with Claude (Anthropic), October 2026" (L871). It has not been peer reviewed or published.

**Subject paper.** Tomasetti, Doall, Hallinan, Kraemer & Gobler (2023). "Oyster reefs' control of carbonate chemistry: Implications for oyster reef restoration in estuaries subject to coastal ocean acidification." *Global Change Biology* 29: 6572–6590. doi:10.1111/gcb.16960 (L8–10). The critique covers the main text and the Supporting Information.

**Summary of the study design (as the critique describes it).**
- **Reefs.** Three 5 m × 10 m pilot reefs. Each has walls of spat-on-shell bags (57 × 24 cm; 2–4 rows) around a base of loose shell that lifts the bags about 0.2 m (Quogue reef bags: about 0.25 m).
- **Setting.** Western Shinnecock Bay, NY. Water about 2 m deep with a tidal range of about 1 m (G4-1, G1-3).
- **Sites.** The Quogue reef (QR, built 2017) was monitored 27 Jun–28 Aug 2018 against control QC. Sedge reefs SR1 (2018) and SR2 (2019) were monitored 2 Jul–30 Sep 2021 against a **single shared control, SC**. The paper says controls were "50 m" away; the critique measures about 70–90 m (L38, G1-3).
- **Continuous sensors.** YSI EXO sondes logged pH_NBS, DO, T and S every 15 min, about 0.25 m above sediment (controls) or above shell (reefs).
- **Bottle samples.** Nine discrete TA/DIC sampling events (18 reef–control pairs), 16 Jul–10 Sep 2021, described as surface samples.
- **Chemistry calculation.** CO2SYS with Millero (2010) K1/K2, Dickson (1990) KSO4 and Lee (2010) total boron.
- **Other data.** Weekly chlorophyll and macroalgae cover (2021). Juvenile-oyster trays 3 cm off the bottom (2020: 8 Jul–11 Oct; 2021: 2 Jul–4 Aug).

**How the critique was produced.**
- Read the paper in full, transcribed Table 5 and recomputed it in PyCO2SYS.
- Seven independent reviews (design, measurement, carbonate chemistry, statistics, biology, numerical consistency, literature) produced 91 findings. These were consolidated into **138 claims**, and each claim was handed to a checker told to refute it, plus a defender (L865, L385).
- After the first version, it added raw-data checks using:
  - the authors' Dryad files (doi:10.5061/dryad.37pvmcvrq; `environmental_hf.csv`, `carbchem.csv`);
  - USGS 01304746 (Ponquogue) water levels and KFOK weather;
  - two 2-D hydrodynamic models: the user's SFINCS model and an ANUGA model forced by Ponquogue levels and HRRR winds. Water-level error was 3–5 cm. Model currents were **not validated against current measurements** (L132, L867–869).
- The verification log was written before the raw-data checks. Where they differ, the raw-data section takes precedence (L867).

**Verdict.** The paper's observation that reef water had lower TA, pH and Ω holds. The critique finds that the following are not established:
- that the reefs caused the difference;
- that oyster calcification explains how large the anomalies are;
- that carbonate chemistry slowed juvenile growth (L38–48).

---

## 2. Key claims and the evidence behind them

| # | Claim made in the critique | Status assigned by the critique | Main evidence (location) |
|---|---|---|---|
| K1 | Reef water had lower TA, pH and Ω_cal than control water. | **Supported** (L42) | ΔTA < 0 in 15/18 pairs and 8/9 events (mean −30 µmol kg⁻¹, p ≈ 0.01). It survives salinity normalisation (14–16/18 negative, median ≈ −31). Bottle-derived ΔpH_T has median −0.05 (14/18 negative), close to the sonde offsets of −0.06 and −0.07. Daily-mean pH was lower at the reef on every complete day at both Sedge reefs, and SR1 does not differ from SR2 (L52–64, L141, G1-4, G2-5, G5a-5). Table 5 recomputes to within 0.005 (L52). |
| K2 | The design cannot separate a reef effect from a site effect. | **Not shown / Confirmed, major** (L44, L163–180) | One shared control and no BACI data. Within 15-min samplings, ΔS reached 0.84 and ΔT 1.17 °C. The control has its own TA variability (SD ≈ 30, CI 16–40) about as large as the median signal of −34 (G1-5). Raw data show the control water column was 1.5–2.3× SR1's (L151). |
| K3 | The anomalies are too large to come from the reef's own calcification. | **Confirmed, major** (L182–195; G4-1) | At 22.2–23.8 kg CaCO3 m⁻² yr⁻¹ over 2 m, the reef removes 25–60 µmol kg⁻¹ h⁻¹ of TA. A deficit of −34 would need 0.6–1.4 h of residence, i.e. 0.1–0.5 cm s⁻¹ through-flow. At 2–20 cm s⁻¹ the expected deficit is only 0.2–3. The largest anomaly (7/27 02:30, ΔTA −82/−52) came at **peak ebb**, with modelled currents of 2.8–3.8 cm/s, which predict only 1–6 µmol kg⁻¹. The critique's best defence for the authors still leaves a 2–4× gap (L194). |
| K4 | Oxygen contradicts TA/DIC sample by sample. | **Confirmed, moderate** (L197–208; G4-2, G5b-2) | 7/27 02:30 SR1: closing the budget needs +45 µmol kg⁻¹ of respired DIC, which implies ΔAOU +45 to +65, but Fig 8b shows about +7. Across 18 pairs, ΔAOU against C_org = ΔDIC − 0.5ΔTA has slope 0.59 (expected 1.0–1.3) and RMS mismatch 19–24. The DO at 02:30 came from the roving YSI; the near-bed sondes read SR1 about 14% sat **above** SC. |
| K5 | The TA deficit and "no chlorophyll difference" cannot both mean what the paper says. | **Confirmed, major** (L210–229; G4-3) | Food–TA coupling ΔTA = (g/F)·ln(C₀/C): an oyster-made −34 implies 21–100% particle depletion (central ≈ 77–84%), yet SR2 chl was within about 8–15% of the control. Either the deficit is not local oyster calcification, or chl does not represent the oysters' food. |
| K6 | The Quogue reef shows a similar pH offset with a small fraction of the oysters. | **Partly confirmed, moderate** (L231–250; G1-9, G3-1, G3-2) | QR had 58 oysters m⁻², about 0.9 kg CaCO3 m⁻² yr⁻¹ (about 4% of Sedge), and ΔpH_mean −0.05 against −0.06/−0.07 at Sedge. QR's DO was higher (+3.2% sat), which implies pH about +0.015. Closing the gap would need 45–49 µmol kg⁻¹ of calcification-like TA drawdown, but QR has no TA/DIC data. |
| K7 | The pH sondes were never cross-checked. | **Confirmed as a reporting gap; minor after raw-data checks** (L252–266) | Tolerance is ±0.1 against an effect of 0.05–0.07. Sonde and bottle reef−control differences agree on average, but the comparison can only detect offsets of about 0.09–0.13 or more. There were no jumps at the 10–11 service visits. SR2's daily min/max depression ratio is 1.0, against about 2 predicted by buffer chemistry, so part of SR2's offset may be instrumental. |
| K8 | Slower juvenile growth cannot be attributed to carbonate chemistry. | **Confirmed, major** (L268–281; G6a-1…12, G6b-1…17) | Chemistry is confounded with food, flow, macroalgae (75–100% vs about 29% cover) and site. The largest effect (2020) had no environmental data. Trays are pseudoreplicated. Keppel et al. 2016 saw cycling-pH effects only at Ω_cal ≤ 0.10, while reef Ω_cal stayed ≥ 1.02 during the deployment. |
| K9 | The statistics are fragile. | **Moderate/minor** (L283–303; G5a, G7) | The Table S4 "±" values are unlabelled 95% CIs. The ΔTA–ΔDIC regression has p = 0.043 but 0.047–0.18 once shared controls are respected (ICC ≈ 0.83). Salinity is dismissed using the mean. Six ΔTA values lie within about 5 µmol kg⁻¹ of zero. Chi-square and sign tests ignore autocorrelation. pH 7.5 is not an established threshold. Only Ω_cal is reported (Ω_ar < 1 in 12/27 samples, Ω_cal in 4). |
| K10 | The paper contains errors and inconsistencies (L305–333). | Confirmed, minor | The Table S1 CI excludes its own median. Section 3.2 swaps the SR2 and QR minima. Table 1 gives QR's October height. Table 2 QR growth does not match Fig 1. Fig S2 does not match its stated sample. "Exponential" should be power law. SR2's 23.8 kg figure is unexplained. "Mortality" should be survival. "14–39%" describes final height. The area basis is unstated. Gutiérrez (2003) is merged into one range. |
| K11 | Critiques that **failed** verification (L335–349). | Refuted | "11/18" leave-one-out (correct count 9/18). "4.3× is a rounding error". The SR2 calcification figure as an outright arithmetic error. Selective citation of Fodrie 2017. QR uniquely confounded by the canal. Spearman p-values meaningless. Percentages driven by predawn sampling. Positive ΔTA values over-interpreted. |
| K12 | What would resolve the open questions (L351–365). | Recommendations | Co-locate sondes. Report depth, flow and sonde height. Measure currents and residence time, and sample upstream and downstream. Use several controls or a BACI design. Express offsets per unit of biomass. Analyse trays with mixed models. Measure food at tray height. Partition processes experimentally (shell-only reefs, algae removal, benthic chambers). |
| K13 | Strengths of the paper (L367–381). | – | A novel question. A large dataset (36,535 timepoints, about 95% return). Bottle and sonde data agree in direction. Good analytical practice. Data published on Dryad. Discrete sampling deliberately covered tidal and diel phases. Inconvenient results were reported. |

**Raw-data findings that changed or sharpened the critique** (L134–157):
- **Sonde vs bottle.** SR1 sonde −0.07 vs bottle −0.05; SR2 −0.04 vs −0.05. Event SD is 0.09–0.12.
- **Service visits.** The offset changed by 0.019–0.031 at service visits, no more than at random times.
- **Offset over time.** The offset ranged −0.03 to −0.12 (SR1) and −0.04 to −0.10 (SR2), largest in August.
- **"205 of 207 days".** This reproduces with complete days (96 readings).
- **Missing data.** 1,767 of 38,304 timepoints lack pH. Every one has an assigned cause. The paper under-reports this, but nothing looks selective.
- **Exceedance ratios.** They survive autocorrelation but are sensitive to a 0.05–0.07 offset.
- **Control conductivity sensor.** It fouled between cleanings, reading about 1 psu low on 16 Jul and about 0.7 low on 10 Sep.
- **Source of bottle T/S/DO.** The roving YSI on 16 and 26–27 Jul; the moored sondes on the August and September dates.
- **Tidal phase.** 6 of 9 sample sets were within 22 min of local low-water slack.
- **Peak ebb.** At the 02:30 event the water was falling at 94% of the peak rate.
- **Control position.** In the 3 h before sampling, the control's water had passed the reefs only once (16 Jul 14:45, ebb).

---

## 3. Quantitative parameters

Columns follow the requested format. The "Page / location" column uses the conventions above. Every anchor quote is verbatim (15 words or fewer) and was checked by script against the source text (see §7).

### 3A. Site geometry, hydrodynamics and sampling design

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| Reef footprint | 5 × 10 (50 m²) | m | – | each pilot reef | G4-1 (L491) | "reefs 5 m × 10 m, ~2 m deep, ~1 m tidal range" |
| Regional water depth | ~2 | m | reef columns shallower than control (row below) | Sedge and Quogue regions | G4-1 (L491) | "reefs 5 m × 10 m, ~2 m deep, ~1 m tidal range" |
| Tidal range | ~1 | m | – | western Shinnecock Bay | G4-1 (L491) | "reefs 5 m × 10 m, ~2 m deep, ~1 m tidal range" |
| Shell base under the bags | ~0.2 | m | QR bags ~0.25 m | Sedge reefs | G1-3 (L395) | "elevate the shell bags ~0.2 m off the sediment" |
| Bag-wall height | 0.2–0.5 | m | – | – | L192 | "taken about 1.5 m above bag walls 0.2–0.5 m high" |
| Bottle sampling height above walls | ~1.5 | m | – | "surface" samples | L192 | "taken about 1.5 m above bag walls 0.2–0.5 m high" |
| Bag size | 57 × 24 (0.1368 m²) | cm (m²) | – | spat-on-shell bags | G4-5 (L502–503) | "If the basis is the bag footprint (0.1368 m²)" |
| Reef-wall construction | 2–4 parallel rows of bags around a rectangle | – | – | – | G4-5 (L503) | "2–4 parallel rows of spat-on-shell bags around a rectangular area" |
| Sonde height | 0.25 above sediment (controls) / above shell (reefs) | m | reef sondes ≈0.45–0.5 m above the original seabed | 2018, 2021 | G1-3 (L395) | "so ~0.45–0.5 m above the original seabed versus 0.25 m at controls" |
| Juvenile tray height | ~3 | cm above bottom | – | 2020, 2021 | G6a-1 (L604) | "elevated ~3 cm" |
| Reef–control distance stated in the paper | 50 | m | – | Sedge and Quogue | L38 | "a control site about 90 m away (the paper says 50 m)" |
| Reef–control distance in the critique's verdict | ~90 | m | conflicts with 70–79 m in G1-3/G8-29 | Sedge | L38 | "a control site about 90 m away (the paper says 50 m)" |
| Fig S1 distances (scale bar) | SR2–SC 70; SR1–SC 78; SR1–SR2 72 | m | the map is labelled "approximate" | Sedge inset | G1-3 (L395) | "SR2–SC 70 m, SR1–SC 78 m, SR1–SR2 72 m" |
| SR1–SR2 by latitude ticks | ~81 | m | the two calibrations differ by ~10% | Sedge inset | G8-29 (L816) | "~73 m centre-to-centre by the scale bar and ~81 m by the latitude ticks" |
| QR–QC distance; distance to shore | 47; QR 20, QC 23 | m | longitude ticks give ~16 and ~19 m | Quogue inset | G1-8 (L410) | "QR–QC 47 m; QR to shoreline 20 m; QC to shoreline 23 m" |
| Distance from SC to marsh islands | ~160–235 | m | – | Sedge | G1-7 (L407) | "the marsh landmasses are ~160–235 m away by scale bar" |
| Distance of site from the inlet | ~7 | km (west of Shinnecock Inlet) | – | – | G4-1 (L491) | "Fig S1 places the site ~7 km west of Shinnecock Inlet." |
| Control vs reef water-column depth | control = 1.5–2.3 × SR1; 1.2–1.6 × SR2 | ratio | the 2015 bathymetry model agrees on the order | at sample times; depth above sensor + 0.25 m | L151 | "a control water column 1.5–2.3× SR1’s and 1.2–1.6× SR2’s" |
| Afternoon reef−control ΔT | SR1 ≈ +0.3; SR2 ≈ +0.15 | °C | dawn: +0.06, +0.01 | 14:00–16:00 vs dawn, raw sondes | L151 | "SR1 about +0.3 °C, SR2 about +0.15 °C at 14:00–16:00" |
| Sampling relative to the tide | 6 of 9 sets within 22 min of local low-water slack | – | – | sonde depth record | L153 | "6 of 9 sample sets were taken within 22 min of local low-water slack" |
| Tidal phase on 26–27 July | 17:30 LW slack; 02:30 peak ebb; 06:15 LW slack | – | – | EDT | L153 | "fell at low-water slack (17:30), peak ebb (02:30) and low-water slack (06:15)" |
| Rate of water-level fall at 02:30, 27 Jul | 94% of peak rate | – | – | – | L155 | "the water was falling at 94% of the peak rate" |
| Modelled current at 02:30, 27 Jul | 2.8–3.8 | cm s⁻¹ | two 2-D models (SFINCS, ANUGA); not validated against current meters | depth-averaged | L155 | "put the current at 2.8–3.8 cm/s" |
| Modelled currents during sampling windows | 0.2–6 | cm s⁻¹ | per-window values not reported | 9 windows | L188 | "Two 2-D models put window currents at 0.2–6 cm/s." |
| Transit time over the reef at 02:30 | 2–6 | min | path 5–10 m | – | L155 | "Water crossed a 5–10 m reef in 2–6 min" |
| Model water-level error | 3–5 | cm | – | against sonde depth | L132 | "validated against the sondes’ depth record (water-level error 3–5 cm)" |
| Back-trajectory test | control water passed the reefs once in 3 h (16 Jul 14:45, ebb) | – | – | model velocities | L157 | "in the 3 h before sampling, except once (16 July 14:45, ebb)" |
| Mean current from the tidal prism | ~5–6 | cm s⁻¹ | rough estimate | ~5 km² of bay to the west, 1 m range, ~2 km × 2 m section | G4-1 (L491) | "mean current ~5–6 cm/s" |
| Current range assumed for the mass balance | 2–20 | cm s⁻¹ | – | – | L186 | "At 2–20 cm s⁻¹ the expected deficit is 0.2–3 µmol kg⁻¹." |
| Tidal current amplitude used in the slack-water calculation | 5 | cm s⁻¹ | M2 | – | G4-1 (L491) | "With an oscillating tidal current of 5 cm/s amplitude" |
| Full moon (spring-tide context) | 23 Jul 2021, 22:37 EDT | – | 7/16 event fell near neap tides | – | G4-9 (L515) | "full moon was 23 July 2021 at 22:37 EDT" |
| Sampling window per event | ≤15; order not reported | min | lag-error sizes in 3C | – | G1-6 (L403) | "'within a 15 min period' in an unreported order" |
| Gaps between discrete sampling dates | 10, 1, 14, 1, 9, 21 | d | 9 events on 7 dates, 16 Jul–10 Sep 2021 | – | G8-6 (L747) | "gaps between dates are 10, 1, 14, 1, 9 and 21 days" |
| Time zone | local = UTC−4 (EDT); Table 5 times are UTC | – | – | – | G5a-10 (L553) | "Local times (UTC−4)" |
| Sonde data coverage | 36,535 of 38,304 timepoints (95.4%) | – | – | 5 sondes, 15-min | G2-7 (L443) | "Possible coverage is 38,304 sonde-timepoints, so 36,535 is 95.4%" |
| Missing pH timepoints, by cause | 627 deployment edges; 588 user error; 439 battery; 112 cleaning; 1 QC flag | timepoints | total 1,767 | – | L143 | "1,767 of 38,304 timepoints lack pH" |
| Complete paired days | 205 of 207 lower at reef | days | 227 of 229 if days with ≥72 readings count; ~245 possible | – | L141 | "With days of at least 72 readings it is 227 of 229." |
| Monitoring windows | Sedge 91 d; Quogue 63 d | d | – | 2021; 2018 | G7-7 (L721) | "2021: Jul 2–Sep 30 (91 d) and 2018: Jun 27–Aug 28 (63 d)" |
| Service visits | 10–11 | visits | weekly to biweekly | 2021 | L137 | "at the 10–11 cleaning and calibration visits" |
| Anti-fouling | copper guards; wiper every 60 min | – | – | – | G2-8 (L446) | "brush over all sensors every 60 min" |

### 3B. Oyster population, allometry and calcification

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| Oyster density, SR1 | 1028 | oysters m⁻² | ±176 (SD); area basis unstated | 2021, counts in monitoring bags; reef age 3 | G3-1 (L471) | "SR1 1028±176, 116.8 mm" |
| Oyster density, SR2 | 1036 | oysters m⁻² | ±440 (SD) | 2021; reef age 2 | G3-1 (L471) | "SR2 1036±440, 91.1 mm" |
| Oyster density, QR | 58 | oysters m⁻² | ±78 (SD); upper 95% CI 96–102 (n = 12–16 bags); 17.7–17.9× fewer than Sedge | 2018; reef age 1 | G3-1 (L471); G1-9 (L413) | "QR 58±78 m-2, 66.4 mm" |
| Oysters per bag implied by a bag-footprint basis | 141 (SR1), 142 (SR2), 7.9 (QR) | oysters per bag | – | 0.1368 m² bag | G4-5 (L503) | "1028 × 0.57 × 0.24 = 141; 1036 → 142; 58 → 7.9" |
| Shell height, SR1 / SR2 (Table 1) | 116.8 / 91.1 (Fig 1 vector: 116.83 / 91.16) | mm | – | Jul/Aug 2021, inside the monitoring window | G8-13 (L768) | "Table 1 heights (116.8, 91.1) equal the Jul/Aug 2021 Fig 1 points" |
| Shell height, QR (Table 1) | 66.4 ± 6.0 | mm | this is the **October** 2018 value | after the window ended | G3-3 (L476) | "Its QR shell height (66.4±6.0 mm) is in fact the autumn (October) 2018 value" |
| QR height during monitoring | ~35 (early Jul) to ~50 (28 Aug); mid-window ~41 | mm | Fig 1 dates ±2 weeks | 2018 | G3-3 (L477) | "QR heights during monitoring ran from about 35 mm (early July) to about 50 mm" |
| Shell mass–height allometry | m = 0.0007·H^2.4 | g (H in mm) | R² = 0.7427; called "exponential" but is a power law | fitted to Sedge oysters only (Fig S2) | G8-20 (L789) | "'y = 0.0007x^2.4, R² = 0.7427' label" |
| Sensitivity to the allometric exponent | b = 2.35–2.45 gives 16.5–27.4 | g CaCO3 oyster⁻¹ yr⁻¹ | realistic, with a and b correlated: ~5% (G8-21) | SR1 | L319 | "an exponent of 2.35–2.45 gives 16.5–27.4 g per oyster per year" |
| Retransformation bias (if fitted log–log) | ~+10 | % | ln-residual SD ~0.43 | – | G8-21 (L792) | "(~+10% for an ln-residual SD of ~0.43)" |
| CaCO3 fraction of shell mass | 0.95 | – | – | from the paper (citing Fodrie 2017) | G1-9 (L413) | "mass = 0.0007·H^2.4; 95% CaCO3" |
| Per-oyster calcification, SR1 / SR2 | 21.3 / 20.1 | g CaCO3 oyster⁻¹ yr⁻¹ | ±8.7 / ±8.2 (bag-level SD) | summer 2020 → summer 2021 increment | G4-7 (L509) | "21.3 ± 8.7 and 20.1 ± 8.2 g per oyster per year" |
| Per-oyster calcification recomputed from Fig 1 heights | 21.25 (97.72 → 116.83 mm); 20.11 (62.32 → 91.16 mm) | g CaCO3 | – | rounded allometry | G8-17 (L780) | "0.95·0.0007·(116.83^2.4 − 97.72^2.4) = 21.25 g" |
| Areal calcification, SR1 / SR2 | 22.2 / 23.8 | kg CaCO3 m⁻² yr⁻¹ | ±10.8 / ±15.6 (SD); probably per **bag area**, footprint rate lower | 2021 | G1-9 (L413) | "Sec 3.1 calcification of 22.2 ± 10.8 and 23.8 ± 15.6 kg m-2 yr-1" |
| Product of means | 21.9 (SR1); 20.8 (SR2) | kg CaCO3 m⁻² yr⁻¹ | – | – | L321 | "20.1 g × 1036 oysters m⁻² = 20.8 kg" |
| Bag-level gain–density correlation needed to match the reported means | r ≈ 0.20 (SR1); r ≈ 0.82 (SR2) | – | predicted SD 10.5 (SR1) and ~17.2 (SR2); with r = 0, SR2 SD = 12.8 | correlated-product formula | G4-7, G8-17 (L509, L780) | "Matching 23.8 needs a correlation r ≈ 0.82" |
| QR calcification (critique's estimate) | 0.905 (≈0.9) | kg CaCO3 m⁻² yr⁻¹ | 4.1% of SR1, 3.8% of SR2; ≤7.2% at the upper density CI | 2018; Sedge allometry applied to QR | G3-1 (L471) | "giving 0.905 kg m-2 yr-1, which is 4.1% of SR1 and 3.8% of SR2" |
| QR per-oyster gain | 15.6 | g CaCO3 | – | 8 → 66.4 mm | G3-1 (L471) | "QR per-oyster gain 0.95·(m(66.4)−m(8)) = 15.6 g" |
| Standing shell stock | QR 0.21 (35 mm), 0.34 (43 mm), 0.96 (66.4 mm); SR1 65.9; SR2 36.6 | kg shell m⁻² | ratio 38–313× | – | G3-1 (L471) | "Shell stock: QR 0.21 kg m-2 (35 mm), 0.34 (43 mm), 0.96 (66.4 mm)" |
| Per-oyster shell mass | m(35.3) = 3.63; m(51) = 8.78; m(66.4) = 16.53; m(116.8) = 64.1 | g | – | – | G3-3 (L477); G2-12 (L458) | "m(35.3)=3.63 g, m(51)=8.78 g, m(66.4)=16.53 g" |
| Tissue-biomass ratio SR1/QR | 55–194 (b = 2); 73–642 (b = 2.5–3) | × | – | Powell et al.: b ≈ 2 for *C. virginica* | G3-1 (L471) | "b=2 gives 55 (66 mm) to 194 (35 mm)" |
| Daily areal calcification, QR Jul–Oct 2018 | 7.3 | g CaCO3 m⁻² d⁻¹ | – | – | G3-1 (L471) | "QR Jul–Oct 2018 is 7.3 g m-2 d-1" |
| SR1 Aug–Oct 2020 equivalent | 180 | g CaCO3 m⁻² d⁻¹ | 25× QR | – | G3-1 (L471) | "an SR1 Aug–Oct 2020 analogue is 180 g m-2 d-1 (25x)" |
| SR1 annual-mean daily rate | 61 | g CaCO3 m⁻² d⁻¹ | 8× QR | – | G3-1 (L471) | "the SR1 annual mean is 61 g m-2 d-1 (8x)" |
| Summer-to-annual calcification multiplier (assumed) | 1–3 (central 2; season-weighted 2.43; all calcification in 150 d) | × | – | used in the mass balance and food-depletion calculations | G4-3 (L497) | "with summer calcification at 1–3× the annual mean" |
| dM/dH | 0.55 at 62.7 mm; 1.32 at 116.8 mm | g mm⁻¹ | – | dM/dH = 0.00168·H^1.4 | G8-27 (L810) | "dM/dH rises from 0.55 g/mm at 62.7 mm to 1.32 g/mm at 116.8 mm" |
| Size of peak mass growth under von Bertalanffy | 0.583·L∞ | – | – | mass ∝ L^2.4 | G8-27 (L810) | "peaks at L = 0.583·L∞" |
| Share of the "2021" shell-mass increment laid down in autumn 2020 | 40–56 | % | – | the 2020 and 2021 windows overlap | G8-14 (L771) | "About 40–56% of the 2021 shell-mass increment fell in autumn 2020" |
| Increments counted twice by the overlapping windows | SR1 11.3; SR2 13.3; QR 3.4 | mm | non-overlapping 2021 growth: SR1 7.8, SR2 15.5, QR 2.0 | autumn 2020 | G8-14 (L771) | "SR1 11.3 mm (Aug 6→Oct 14 2020), SR2 13.3 mm (Sep 3→Nov 10)" |
| Adult growth, Table 2 | QR 58.3 (2018), 32.4 (2019; Fig 1 gives 27.7), 8.4 (2020), 4.5 ± 7.1 (2021; Fig 1 gives 5.4); SR1 34.0/30.0/19.1; SR2 44.2/28.4 | mm yr⁻¹ | QR bag SDs 7.4 and 7.1 | autumn-to-autumn, except 2021 (summer to summer) | G8-10, G8-12, G8-15 (L759–774) | "At reef age 1, growth was QR 58.3, SR1 34.0 and SR2 44.2 mm/yr" |
| Fig 1 heights (vector-extracted) | QR 7.8 (Nov 2017), 35.2 (9 Jul 2018), 66.39 (17 Oct 2018), 94.10 (24 Oct 2019), 99.07 (3 Aug 2020) → 104.51 (2021); SR1 97.72 (6 Aug 2020); SR2 62.32 → 91.16 | mm | – | – | G8-12/13/16/17, L821 | "QR was 99.07 mm (2020-08-03) and SR1 97.72 mm (2020-08-06)" |
| Fig S2 calibration sample | 86 points detected; heights 60.2–218.8 mm; median ≈132; ~32 above 150 mm | – | stated n = 90 from 1st–3rd-year reefs, which cannot match | – | G8-19 (L786) | "heights of 60.2–218.8 mm, median ≈ 132 mm, ~32 points above 150 mm" |
| Literature: mollusc shell production | 50–1000 (most molluscs); ~90,000 (oysters) | g CaCO3 m⁻² yr⁻¹ | – | Gutiérrez et al. 2003, via secondary sources | G4-6 (L506) | "50–1000 g CaCO3 m^-2 yr^-1 for most marine molluscs" |
| Coral reef-flat calcification (comparison) | ~4 | kg CaCO3 m⁻² yr⁻¹ | the paper's 22 kg is ~5× this | – | G4-6 (L506) | "~5× classic coral reef-flat calcification (~4 kg m^-2 yr^-1)" |

### 3C. Discrete carbonate chemistry, Sedge 2021 (Table 5-derived statistics)

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| ΔTA, median (reef − SC) | −34.35 | µmol kg⁻¹ | 15/18 pairs < 0 | 18 pairs (9 events × 2 reefs) | G4-1 (L491) | "median ΔTA −34.35, 15/18 negative" |
| ΔTA, mean | −30.4 | µmol kg⁻¹ | event t-test p = 0.0095; 8/9 events < 0 | – | G5a-4 (L535) | "Mean ΔTA is −30.4 µmol/kg" |
| Event-mean ΔTA, chronological | −59.4, +3.1, −40.9, −67.2, −52.8, −2.2, −0.1, −34.6, −19.2 | µmol kg⁻¹ | SD of event means ≈27 | 7/16 08:30 … 9/10 06:15 | G4-1 (L491) | "event means −59.4, 3.1, −40.9, −67.2, −52.8, −2.2, −0.1, −34.6, −19.2" |
| Event-mean ΔTA, 26–27 Jul triplet | −41, −67, −53 | µmol kg⁻¹ | – | 17:30, 02:30, 06:15 | L190 | "(event means −41, −67 and −53)" |
| ΔDIC, mean | −11.23 | µmol kg⁻¹ | – | – | G5a-11 (L556) | "Mean ΔDIC −11.23, mean ΔTA −30.38" |
| ΔpH_T from bottles | mean −0.052, SD 0.084, median −0.048 | pH_T | 14/18 < 0; 5 with \|Δ\| ≤ 0.03; event-level 95% CI for the mean ≈ −0.115 to +0.011 | PyCO2SYS, paper constants | G2-5 (L437) | "The 18 pairs have mean −0.052 (SD 0.084), median −0.048, 14 negative" |
| ΔpH_T from bottles, SR2 | −0.051 | pH_T | 95% CI −0.094 to −0.008 | – | L258 | "SR2: −0.051, 95% CI −0.094 to −0.008" |
| ΔΩ_cal | median −0.25; 14/18 (78%) < 0 | – | event level 7/9 (p = 0.18) | – | L56; L418 | "78% with ΔΩ < 0, median ΔΩ −0.25" |
| ΔTA by reef | SR1 mean −29.7; SR2 mean −31.1; SR2 negative in 7/9 (median −33.1) | µmol kg⁻¹ | median ΔTA/ΔDIC: SR1 −35.6/−9.8; SR2 −33.1/−14.2 | – | G3-2 (L474); G2-3 (L431); G2-5 | "Sedge reef mean ΔTA from anomalies.csv: SR1 −29.7, SR2 −31.1" |
| Bottle ΔpH_T by reef | SR2 negative in 8/9 (binomial p = 0.039; t p = 0.031); SR1 6/9 (p = 0.51; t p = 0.18) | – | – | – | G2-5 (L437) | "By reef: SR2 8/9 negative (binomial p = 0.039, t p = 0.031)" |
| Day vs dark/dawn pairs | ΔΩ < 0 in 7/8 (day) vs 7/10; ΔTA < 0 in 6/8 vs 9/10; mean ΔΩ −0.25 vs −0.28 | – | no diel bias in the sign fractions | 8 day pairs, 10 dark/dawn pairs | G5a-10 (L553) | "day pairs n = 8, ΔΩ < 0 = 7, ΔTA < 0 = 6" |
| Means during the deployment window | ΔpH_T SR1 −0.096, SR2 −0.078; ΔΩ SR1 −0.464, SR2 −0.444 | – | ΔTA < 0 in 8/10 window pairs | 2 Jul–4 Aug 2021 | G6a-6 (L619); G6a-8 (L625) | "Window mean ΔpH_T: SR1 −0.096, SR2 −0.078" |
| ΔΩ_cal during the juvenile deployment | 10/10 < 0, from −0.11 to −1.24; median −0.34 | – | after the window: median −0.005, 4/8 positive (Fisher p = 0.023) | 2 Jul–4 Aug 2021 | G6a-6 (L619) | "Within the window ΔΩ was negative in 10 of 10 pairs (median −0.34)" |
| Reef Ω_cal during the deployment | 1.62, 1.67, 3.76, 3.74, 3.96, 3.53, 1.71, 2.19, 1.02, 1.04 | – | minimum 1.02 | – | G5b-6b (L590) | "Reef Ω_cal in window: 1.62, 1.67, 3.76, 3.74, 3.96, 3.53, 1.71, 2.19, 1.02, 1.04" |
| Samples with Ω_cal < 1 | SR1 8/10 0.83; SR2 8/10 0.99; SC 9/10 0.81; SR2 9/10 0.93 | – | 4 of 27, all after the deployment | – | G5b-1 (L572) | "SR1 8/10 0.83, SR2 8/10 0.99, SC 9/10 0.81, SR2 9/10 0.93" |
| Samples with Ω_ar < 1 | 12 of 27 (4 per site) | – | ranges SC 0.52–2.66, SR1 0.53–2.59, SR2 0.59–2.45 | – | G5b-6a (L587) | "ranges SC 0.52–2.66, SR1 0.53–2.59, SR2 0.59–2.45" |
| Ω_ar on 7/27 06:15 | SC 0.84; SR1 0.66; SR2 0.67 | – | – | Table 5 row 10:15 UTC | G5b-6a (L587) | "On 7/27 10:15 UTC Ω_arag is SC 0.84, SR1 0.66, SR2 0.67" |
| Ω_ar / Ω_cal | ~0.65 | – | near-constant at given T and S | – | G5b-6a (L587) | "Ω_arag is a near-constant fraction (~0.65) of Ω_cal" |
| ΔpCO2 at dawn, SR1 | +551 (7/27 02:30), +411 (7/27 06:15), +869 (8/10) | µatm | – | local times | G6a-9 (L628) | "SR1 +551 (7/27 06:30 UTC), +411 (10:15), +869 (8/10)" |
| SC pCO2 overnight, 7/27 | 714 → 1913 | µatm | – | 02:30 → 06:15 EDT | G5a-10 (L553) | "SC pCO2 rising from 714 to 1913 µatm between 02:30 and 06:15 EDT" |
| Control TA change, 7/16 | 2138.7 → 2022.3 (−18.6 µmol kg⁻¹ h⁻¹) | µmol kg⁻¹ | salinity rose 0.50 over the same interval | 12:30 → 18:45 UTC | G1-5 (L401) | "SC TA 2138.7 → 2022.3 (7/16 12:30 → 18:45 UTC), −18.6 µmol/kg/h" |
| Rates of change at the control | DIC −40.5 (7/16) and +39.1 (7/27); TA −18.6 and +4.1; pH −0.10 | per h | 6-h averages | – | G1-6 (L404) | "DIC −40.5 and +39.1 µmol/kg/h; TA −18.6/h on 7/16 and +4.1/h on 7/27" |
| DIC rise on 7/27, 02:30 → 06:15 | SC 147 (39/h); SR1 133 (35/h); SR2 107 (28/h) | µmol kg⁻¹ | – | – | G5b-7 (L593) | "DIC rose 147, 133 and 107 µmol/kg at SC, SR1 and SR2" |
| Error from a 15-min sampling lag | ≤10 DIC; ~4.7 TA; ~0.025 pH (±0.025–0.034 pH, ±0.08–0.15 Ω_cal on 7/27) | µmol kg⁻¹ | upper bound, full 15-min lag | – | G1-6 (L404); G5b-7 | "a full 15-min lag gives at most ~10 µmol/kg DIC, ~4.7 TA and ~0.025 pH" |
| TA variability specific to SC | SD ~30 | µmol kg⁻¹ | bootstrap 95% CI 16–40 | covariance decomposition | G1-5 (L401) | "an SC-specific TA SD of ~30 µmol/kg (bootstrap 95% CI 16–40)" |
| Reef regressed on control | TA slope 0.66 ± 0.14 and 0.67 ± 0.15; DIC slope 1.01 and 0.91 | – | – | SR1, SR2 | G1-5 (L401) | "Reef-on-control TA slopes 0.66 ± 0.14 and 0.67 ± 0.15; DIC slopes 1.01 and 0.91" |
| Event-mean ΔTA vs TA at SC | r = −0.68 (p = 0.044) | – | bootstrap CI −0.94 to −0.33; noise alone (SD 32) gives median r −0.64 | – | G1-5 (L401) | "Event-mean ΔTA vs TA_SC: r = −0.68, p = 0.044" |
| SR1 − SR2 differences | TA SD 16.1 (−30.2 to +26.9); DIC SD 19.0 | µmol kg⁻¹ | r(ΔTA) = 0.84; r(ΔDIC) = 0.78; ICC ≈ 0.83 | shared SC bottle | G1-5 (L401); G5a-2 | "SR1−SR2 TA SD 16.1 (range −30.2 to +26.9); DIC SD 19.0" |
| TA–salinity slope within the bay | 25.6 | µmol kg⁻¹ psu⁻¹ | ±15.3; r² = 0.10; residual SD 45.6; p = 0.11 | all 27 samples | G1-5 (L401) | "TA–S over all 27 samples: slope 25.6 ± 15.3, r² 0.10, residual SD 45.6" |
| DIC–salinity slope | −60 | µmol kg⁻¹ psu⁻¹ | p = 0.08 (DIC is not conservative) | – | G5a-5 (L538) | "DIC rises as S falls (slope −60, p 0.08)" |
| Mixing line used as a reference | TA = 46.6·S + 670.6 | µmol kg⁻¹ | SC lies 57–137 above it in 8/9 samples; source of the line not stated | – | G1-5 (L401) | "Against a TA = 46.6S + 670.6 mixing line, SC is 57–137 µmol/kg above" |
| ΔTA after salinity correction | 14–16/18 negative; median ≈ −31 (−31 to −33); mean −30 to −37 | µmol kg⁻¹ | slopes 25.6–46.6 | – | G1-4 (L398); G5a-5 | "14–16/18 ΔTA stay negative (median ≈ −31)" |
| ΔS between paired samples | mean 0.001; SD 0.357; max \|ΔS\| 0.84 | psu | some ΔS biased by control-sonde fouling (L147) | – | G1-4 (L398) | "ΔS mean 0.001, SD 0.357, max \|ΔS\| 0.84" |
| ΔT between paired samples | mean −0.115; SD 0.444; max 1.17 | °C | – | – | G1-4 (L398) | "ΔT mean −0.115, SD 0.444, max 1.17" |
| Matched pairs only (\|ΔS\| ≤ 0.29, \|ΔT\| ≤ 0.3; n = 10) | ΔTA < 0 in 8/10 (median −41); ΔΩ < 0 in 9/10; ΔpH < 0 in 9/10 | – | – | – | G1-4 (L398) | "ΔTA is negative in 8/10 (median −41), ΔΩ in 9/10 and ΔpH in 9/10" |
| NCC/NCP decomposition | SD(NCC as DIC) 13.6; SD(NCP as DIC) 24.0; covariance −5.7 | µmol kg⁻¹ | 14.8 vs 18.5 without the water-mass-suspect pairs | NCC = −ΔTA/2; NCP = −ΔDIC − NCC | G5a-3 (L532) | "SD 13.6 vs 24.0, cov −5.7" |
| Mean NCC and NCP | NCC 15.19; NCP −3.96, so the NCP part of ΔDIC is +4.0 | µmol kg⁻¹ | pair-level p = 0.49; event-level p = 0.62 | – | G5a-11 (L556) | "NCC (DIC units) mean 15.19; NCP mean −3.96" |
| Pairs with positive ΔTA | +1.0, +5.2, +4.6 (mean 3.6 ± 2.3); their ΔDIC 16.59, 21.16, 11.45 (16.4 ± 4.9) | µmol kg⁻¹ | – | – | G5a-9 (L550) | "+ΔTA 1.0, 5.2, 4.6 (mean 3.60, SD 2.27)" |
| ΔTA in the four undersaturated pairs | −1.4, −3.1, −12.5, −26.0 | µmol kg⁻¹ | no TA gain, so no dissolution signal | 8/10 and 9/10 | L291 | "(−1.4, −3.1, −12.5, −26.0 µmol kg⁻¹)" |

### 3D. Per-pair anomaly data (verbatim from L110–128; reef minus control; local time = EDT)

| Date | Local time | Reef | ΔTA | ΔDIC | ΔS | ΔT °C | ΔpH_T | ΔΩ_cal | ΔpH_T unrounded (G2-5, L437) | ΔAOU, where the critique gives it |
|---|---|---|---|---|---|---|---|---|---|---|
| 7/16 | 08:30 | SR1 | −56.3 | −22.3 | −0.14 | +0.27 | −0.11 | −0.45 | −0.107 | ≈ −23 (G5b-2) |
| 7/16 | 08:30 | SR2 | −62.6 | −33.3 | −0.13 | +0.23 | −0.09 | −0.40 | −0.091 | ≈ −30 (G5b-2; −30.48 is the minimum) |
| 7/16 | 14:45 | SR1 | +1.0 | +16.6 | +0.02 | −0.11 | −0.03 | −0.25 | −0.033 | – |
| 7/16 | 14:45 | SR2 | +5.2 | +21.2 | +0.18 | −0.47 | −0.03 | −0.27 | −0.031 | – |
| 7/26 | 17:30 | SR1 | −35.6 | −30.6 | −0.02 | +0.05 | −0.01 | −0.11 | −0.006 | – |
| 7/26 | 17:30 | SR2 | −46.2 | −14.2 | −0.06 | +0.08 | −0.07 | −0.54 | −0.064 | – |
| 7/27 | 02:30 | SR1 | −82.3 | +4.1 | +0.08 | −0.28 | −0.24 | −1.23 | −0.241 | ≈ +7 (+6.7) |
| 7/27 | 02:30 | SR2 | −52.1 | −1.7 | −0.07 | −0.23 | −0.12 | −0.75 | −0.129 | ≈ +1 |
| 7/27 | 06:15 | SR1 | −39.3 | −9.7 | −0.28 | −0.84 | −0.09 | −0.28 | −0.089 | – |
| 7/27 | 06:15 | SR2 | −66.2 | −41.6 | −0.10 | −0.68 | −0.08 | −0.26 | −0.076 | – |
| 8/10 | 05:15 | SR1 | −1.4 | +47.2 | −0.29 | −0.38 | −0.15 | −0.37 | −0.158 | +49.05 |
| 8/10 | 05:15 | SR2 | −3.1 | +21.5 | +0.40 | +0.06 | −0.09 | −0.21 | −0.089 | +55.07 |
| 8/11 | 05:15 | SR1 | −4.8 | −9.8 | −0.02 | −0.02 | +0.01 | +0.05 | +0.018 | – |
| 8/11 | 05:15 | SR2 | +4.6 | +11.4 | +0.12 | −0.10 | −0.03 | −0.06 | −0.024 | opposite sign to C_org (G5b-2) |
| 8/20 | 13:45 | SR1 | −36.1 | −43.6 | −0.84 | +1.17 | +0.02 | +0.12 | +0.019 | – |
| 8/20 | 13:45 | SR2 | −33.1 | −25.0 | −0.23 | +0.07 | −0.02 | −0.12 | −0.020 | – |
| 9/10 | 06:15 | SR1 | −12.5 | −45.6 | +0.67 | −0.51 | +0.12 | +0.22 | +0.120 | −22.19 |
| 9/10 | 06:15 | SR2 | −26.0 | −46.6 | +0.73 | −0.37 | +0.07 | +0.12 | +0.071 | −22.57 |

Event-mean ΔpH_T (G2-5): −0.099, −0.032, −0.035, −0.185, −0.082, −0.124, −0.003, −0.000, +0.095. ΔTA, ΔDIC and ΔAOU are in µmol kg⁻¹.

**Check:** recomputing from Table 5 in seacarb with CO2SYS-style constants reproduces every unrounded ΔpH_T to within 0.001 and every ΔΩ to within 0.003.

### 3E. Oxygen, AOU and metabolism

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| ΔAOU at 02:30 on 7/27 | SR1 ≈ +7 (6.7); SR2 ≈ +1 | µmol kg⁻¹ | digitised from Fig 8b | DO from the roving YSI | L106; G4-2 (L494) | "7/27, 02:30: ΔTA −82, yet ΔAOU ≈ +7" |
| Respired DIC needed, 7/27 SR1 | ≈ +45 (**Check:** 45.25) | µmol kg⁻¹ | expected ΔAOU +45 (RQ 1) to +65 (RQ 0.7) | ΔTA −82.3, ΔDIC +4.1 | L201 | "so about +45 µmol kg⁻¹ of respired carbon is needed" |
| Respired DIC needed, 7/27 SR2 | ≈ +24 | µmol kg⁻¹ | expected ΔAOU +24 to +35; observed ≈ +1 | ΔTA −52.1, ΔDIC −1.7 | G4-2 (L494) | "respiratory DIC ≈ +24 and expected ΔAOU is +24 to +35" |
| ΔAOU against C_org = ΔDIC − 0.5ΔTA | slope 0.59 ± 0.18; r = 0.64 | – | expected slope 1.0–1.3; RMS 19.2 (RQ 1) and 23.7 (RQ 1.3); 10–11/18 pairs off by >15 | 18 pairs | G5b-2 (L575) | "r = 0.64 and slope 0.59±0.18, where 1.0–1.3 is expected" |
| ΔDIC against ΔAOU, all pairs | slope 0.91; intercept −12 | – | – | – | G5b-2 (L575) | "The aggregate ΔDIC–ΔAOU relation (slope 0.91, intercept −12)" |
| ΔAOU summary | median 1.17; 38.9% negative; range −30.48 to 55.07 | µmol kg⁻¹ | paper reports median 1.2, 39%, −30.4 to 55.2 | vector re-digitisation | G5b-2 (L575) | "range −30.48 to 55.07 vs −30.4 to 55.2" |
| Selected ΔAOU values | 8/10 SR2 +55.07; 8/10 SR1 +49.05; 9/10 SR1 −22.19; 9/10 SR2 −22.57 | µmol kg⁻¹ | – | – | G5b-1 (L572) | "8/10 SR2 +55.07, 8/10 SR1 +49.05, 9/10 SR1 −22.19, 9/10 SR2 −22.57" |
| Example C_org values | 7/27 02:30 SR1 +45; 7/16 08:30 SR1 +6, SR2 −2; 8/10 SR2 +23 | µmol kg⁻¹ | – | – | G5b-2 (L575) | "7/27 06:30 UTC SR1 (C_org +45 vs ΔAOU +6.7)" |
| Three-tracer closure, 7/27 SR1 | about 77 anaerobic DIC/TA (1:1) plus about 80 calcification | µmol kg⁻¹ | judged implausible for overlying water | – | G5b-2 (L575) | "roughly 77 µmol/kg anaerobic DIC/TA plus 80 µmol/kg calcification" |
| Near-bed sonde DO at 02:30 on 7/27 | SR1 ≈ 14% sat above SC | % sat | – | 0.25 m above shell | L208 | "read SR1 about 14% sat above SC, not below" |
| ΔDO, QR − QC | mean +3.2 (2.7, 4.7); min −6.5; max +14.0; range +26.5 | % sat | – | 2018, Table S2 | G3-2 (L474) | "QR−QC ΔDOmean +3.2 (2.7, 4.7), ΔDOmin −6.5, ΔDOmax +14.0, ΔDOrange +26.5" |
| Mean DO, QR vs QC | 99.5 vs 95.8; maxima 153.6 vs 134.0 | % sat | – | Table 4 | G3-2 (L474) | "Table 4 means: QR 99.5 vs QC 95.8; QR max 153.6 vs QC 134.0" |
| ΔDO, SR1 − SC | mean −1.9 (−2.9, −1.4; printed reversed); min −3.4 (−5.7, −0.8); max −2.0 (−3.2, −0.04) | % sat | – | 2021, Table S2 | G6a-11 (L634); G7-1; G9-7 | "ΔDOmin −3.4 (−5.7, −0.8)" |
| ΔDO, SR2 − SC | mean −0.6 (−1.1, 0.4); min −3.6 (−6.2, 0.3); none significant | % sat | – | – | G6a-11 (L634) | "SR2−SC ΔDOmean −0.6 (−1.1, 0.4)" |
| Mean daily minimum DO | SR1 48.3; SR2 48.6; SC 51.6 | % sat | – | Table 4 | G6a-11 (L634) | "mean daily minimum DO 48.3% (SR1), 48.6% (SR2), 51.6% (SC)" |
| DO differences in mg/L | 1.9–3.4% sat ≈ 0.13–0.23 | mg L⁻¹ | – | ~26 °C, S 29 | G6a-11 (L634) | "about 0.13–0.23 mg/L at ~26 °C, S 29" |
| O2 saturation | ≈211 µmol kg⁻¹; ≈6.9 mg L⁻¹ | – | – | S 29, ~26 °C | G3-2 (L474); G6a-11 | "O2 sat ≈211 µmol kg-1" |
| Photosynthetic quotient used | ~1.3 | mol O2 per mol C | – | Redfield, nitrate | G3-2 (L474) | "photosynthetic quotient ~1.3" |
| RQ range used | 0.7–1 | mol CO2 per mol O2 | – | – | G4-2 (L494) | "At RQ 0.7–1 that implies ΔAOU of +45 to +65" |
| C:O2 range used for the Fig 8 band test | 0.71 (PQ 1.4) to 1.0 | – | no point changes class | – | G5b-1 (L572); G5b-5 | "C:O2 from 0.71 (PQ 1.4) to 1.0" |
| PQ/RQ in the literature | ~1.0–1.4 for *Ulva* communities; <1 for oysters | – | – | – | G5b-5 (L583) | "(about 1.0–1.4 for Ulva-dominated communities, below 1 for oysters)" |
| Dark O2 flux per oyster | 1.8–2.3 | mmol O2 oyster⁻¹ d⁻¹ | – | Volaric et al. 2018, MEPS 599:75 (via WebSearch); summer | G4-2 (L494) | "(1.8–2.3 mmol O2 d^-1 per oyster; Volaric et al. 2018, MEPS 599:75)" |
| Respiration scaled to Sedge density | 38–48 | µmol O2 kg⁻¹ h⁻¹ | – | 1028 oysters m⁻², 2 m column | G4-2 (L494) | "gives 38–48 µmol O2/kg/h over 2 m" |
| Volaric summer fluxes | dark flux −300 to −488; NEM −157 to −298 | mmol O2 m⁻² d⁻¹ | – | Volaric 2018 reefs (lower density) | G4-10 (L518) | "summer FluxDARK −300 to −488, NEM −157 to −298 mmol m^-2 d^-1" |
| ΔDIC from reef-level NEM | 300 mmol m⁻² d⁻¹ gives 6.1 µmol kg⁻¹ h⁻¹, i.e. 0.17 (5 cm/s) or 0.85 (1 cm/s) over 5 m | µmol kg⁻¹ | per-oyster scaling gives ~1.2–6 | 2 m column | G4-10 (L518) | "300 mmol m^-2 d^-1 gives 6.1 µmol/kg/h over 2 m" |
| Seasonal NEM | summer −141; winter −11 | mmol O2 m⁻² d⁻¹ | – | Volaric et al. 2020, intertidal Virginia reef | G9-3 (L832) | "NEM −141 mmol m⁻² d⁻¹ in summer vs −11 in winter" |
| O2 gas-exchange e-folding time | 40–100 | h | – | k = 2–5 cm h⁻¹, 2 m depth | G5b-5 (L584) | "O2 e-folding 40–100 h for k = 2–5 cm/h at 2 m" |
| O2 vs CO2 equilibration | O2 ~10× faster | – | see the caveat in §7 (only ~2–4.5× at 1000–2000 µatm) | – | G3-2 (L474) | "O2 re-equilibrates about 10x faster than DIC" |
| QR pH implied by its DO | +3.2% sat → DIC −5.2 → pH +0.015; +14% → +29.5 µmol kg⁻¹ O2 → pH +0.063–0.067 | – | – | TA 2100, S 29, 25 °C, PQ 1.3 | G3-2 (L474) | "+14% is +29.5 µmol kg-1 O2, giving pH +0.063–0.067" |
| TA drawdown QR would need | 45–49 | µmol kg⁻¹ | – | to reproduce ΔpH −0.05 | L245 | "Closing the gap needs 45–49 µmol kg⁻¹ of calcification-like TA drawdown" |
| Effect of a larger diel range on mean pH (Jensen) | −0.006 to −0.007 | pH | – | diel range 0.45 → 0.56 | G3-2 (L474) | "from 0.45 to 0.56 is −0.006 to −0.007" |
| Nitrification needed to explain the mean deficit | ~15 µM NH4⁺ nitrified per pass | µmol kg⁻¹ | nitrification removes 2 TA per NO3⁻ | – | G5a-12 (L559) | "~15 µM NH4+ nitrified per pass for −30 µmol/kg" |

### 3F. Mass balance and residence time

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| TA drawdown by the reef | 24.8 (annual mean); 49.5 (summer = 2× annual) | µmol kg⁻¹ h⁻¹ | – | 22.2 kg CaCO3 m⁻² yr⁻¹ over a 2 m column | G4-1 (L491) | "24.8 µmol/kg/h at the annual mean, 49.5 if the summer rate is doubled" |
| TA drawdown if all calcification occurs in 150 days | 60.3 | µmol kg⁻¹ h⁻¹ | – | – | G4-1 (L491) | "60.3 if all calcification falls in 150 days" |
| Residence time needed | 0.57–1.39 h for −34.35; 1.37–3.32 h for −82.3 | h | – | – | G4-1 (L491) | "ΔTA of −34.35 then needs 0.57–1.39 h of residence" |
| Through-flow speed needed | 0.1–0.5 | cm s⁻¹ | – | 5–10 m path | L186 | "a current of only 0.1–0.5 cm s⁻¹" |
| Predicted ΔTA at 2–20 cm/s | 0.17–3.4 | µmol kg⁻¹ | – | 5 m path | G4-1 (L491) | "the predicted ΔTA is 0.17–3.4 µmol/kg" |
| Predicted ΔTA with depth 1.5–2.5 m | ~0.2–4.6 | µmol kg⁻¹ | – | 5–10 m path, 2–20 cm/s | G1-1 (L389) | "can draw down only ~0.2–4.6 µmol/kg of TA at 2–20 cm/s" |
| Residence of a parcel at slack water | 0.3–0.8 h, giving ΔTA ≈ 16–40 | h; µmol kg⁻¹ | – | U0 = 5 cm s⁻¹, M2 tide, summer rate doubled | G4-1 (L491) | "giving ΔTA of about 16–40 µmol/kg at the generous doubled rate" |
| Gap left by the near-bed confinement defence | ~2–4× | – | – | walled reef under an *Ulva* canopy | L194 | "which narrows the gap to about 2–4×" |

### 3G. Clearance, food depletion and chlorophyll

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| Particle depletion implied by ΔTA −34 (grid) | at 1 L h⁻¹: 51/30/21%; 2: 76/51/38%; 5: 97/84/70%; 10: 100/97/91% | % | columns: summer rate = 1×, 2×, 3× the annual mean | g = 21.3 g CaCO3 oyster⁻¹ yr⁻¹ | L216–224 | "Using the paper’s 21.3 g CaCO₃ per oyster per year" |
| Season-weighted central case | 77% (×2.43, 5 L/h); 84% (×2, 5 L/h) | % | the check in G4-3 gives 83% for ×2 | – | G4-3 (L497) | "Season-weighted (×2.43, 5 L/h): 77%" |
| Clearance that would keep depletion below 15% | ≲0.45–0.7 | L h⁻¹ oyster⁻¹ | – | 2–3× summer multiplier | G4-3 (L497) | "F would have to be ≲0.45–0.7 L/h" |
| Realised field clearance | ~1–2 | L h⁻¹ | gives 27–47% depletion | Grizzle et al. 2008 | L228 | "Realised field clearance is about 1–2 L h⁻¹ (Grizzle et al. 2008)" |
| ΔTA oysters could explain at a typical 13% depletion | 1–11 | µmol kg⁻¹ | not exactly reproducible (see §7) | – | L229 | "If depletion were a typical reef value of about 13%" |
| Reef chl removal (literature) | mean 12.9% | % | range −9.8 to 27.9% | Grizzle et al. 2008, Estuar Coasts 31:1208 | G6a-2 (L607) | "mean 12.9% chl removal (range −9.8 to 27.9%)" |
| Reef chl removal (second source) | 23–25% average; 68% maximum | % | – | Grizzle, Coen & Rybak; Sanibel, FL intertidal reef | G6a-2 (L607) | "The 23–25% average / 68% maximum comes from a later kayak mapping study" |
| SR2 chl vs SC | within 8–15%; geometric ratio CI 0.85–1.14 | – | power 0.85 to detect a 20% reduction | 12 weekly surface samples, 2021 | L226; G4-4 (L500) | "at SR2, within about 8–15% of control" |
| SR1 chl vs SC | geometric ratio CI 0.64–1.21 | – | power ≈0.28 to detect a 20% reduction | – | G4-4 (L500) | "the SR1/SC geometric ratio CI is 0.64–1.21" |
| Chl, digitised from Fig 6b (12 dates, ~7/2–9/21) | SC 7.7, 12.3, 5.1, 9.6, 3.7, 5.7, 5.8, 9.1, 5.6, 3.7, 1.9, 2.1; SR1 7.2, 3.1, 3.3, 12.5, 3.9, 4.3, 5.1, 4.8, 6.1, 4.6, 3.5, 2.4; SR2 5.8, 11.8, 4.4, 10.1, 4.0, 6.0, 6.3, 10.5, 6.6, 3.3, 2.8, 1.2 | µg L⁻¹ | error bars are triplicate filters of one grab | surface | G6a-2 (L607) | "SC: 7.7, 12.3, 5.1, 9.6, 3.7, 5.7, 5.8, 9.1, 5.6, 3.7, 1.9, 2.1" |
| Chl during the deployment window | SR1 5.72 vs SC 7.35 (−22%); without 7 Jul, 6.24 vs 6.36 (−2%); SR2 −5% | µg L⁻¹ | – | 6 dates | G6a-2 (L607) | "SR1 mean 5.72 vs SC 7.35 (−22%)" |
| Chl on 7 July | SR1 3.1; SC 12.3; SR2 11.8 | µg L⁻¹ | looks like a single-sample anomaly | – | G6a-2 (L607) | "7 July: SR1 3.1 vs SC 12.3 vs SR2 11.8 µg/L" |
| Wilcoxon p, chl | SR1 0.52–0.53; SR2 0.79–0.84 | – | – | – | G4-4 (L500); G6a-2 | "My Wilcoxon p: SR1 0.52, SR2 0.79" |

### 3H. Sonde (high-frequency) pH and DO metrics

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| ΔpH daily mean / min (Table S1) | mean QR −0.05, SR1 −0.07, SR2 −0.06; min −0.08, −0.12, −0.07 | pH_NBS | the SR2 min CI (−0.10, −0.09) excludes its own median; the text swaps SR2 and QR | medians of paired daily differences | G2-1 (L425) | "Table S1: Δmean −0.05/−0.07/−0.06; Δmin −0.08/−0.12/−0.07" |
| ΔpH daily max | QR −0.02; SR1 −0.06; SR2 −0.07 | pH_NBS | – | – | G9-9 (L855) | "SR1 min −0.12 / max −0.06 / range +0.05" |
| ΔpH daily range | QR +0.08 (significant); SR1 +0.05 (significant); SR2 +0.01 (n.s.; CI −0.01, 0.04) | pH | a constant calibration offset cannot change the range | – | G2-1 (L425) | "Δrange +0.08 (QR, significant), +0.05 (SR1, significant), +0.01 (SR2, n.s.)" |
| Daily-min ÷ daily-max depression | SR1 2.0; QR 4; SR2 1.0 | ratio | buffer chemistry predicts ~2 | – | L260 | "SR1 shows 2.0×, Quogue 4×, SR2 1.0×" |
| Mean daily minimum pH (Table 3) | SR1 7.38; SR2 7.42; SC 7.49; QR 7.49; QC 7.60 | pH_NBS | – | site means | G8-3 (L738) | "Table 3 minima: 7.38/7.42/7.49 (SR1/SR2/SC), 7.49/7.60 (QR/QC)" |
| Mean daily pH range | SC 0.62 (SR2 0.63); QC 0.45 | pH | – | – | G7-8 (L724) | "mean daily range SC 0.62 vs QC 0.45" |
| Reef offset as % of the control's daily range; regional contrast | SR1 11.3%, SR2 9.7%, QR 11.1%; SC − QC: mean +0.02, min −0.11, max +0.06, range +0.17 | % ; pH | – | Table 3, Table S1 | G9-4 (L835) | "Offset as % of control range: SR1 11.3%, SR2 9.7%, QR 11.1%." |
| Regional pH range | Sedge (SC) 7.23–8.49; Quogue (QC) 7.40–8.33; QR ~7.27–7.30 to ~8.43 | pH_NBS | – | – | L728 | "Quogue reef reached about 7.27–7.30 and about 8.43" |
| Time below pH 7.5 | SR1 12.0; SR2 10.5; SC 6.0; QR 6.2; QC 1.2 | % of readings | – | NBS scale; Fig S3 | G1-10 (L416) | "SR2 10.5%, SR1 12.0%, SC 6.0%, QR 6.2%, QC 1.2%" |
| Exceedance ratios and absolute excess | 2.0 (SR1), 1.75 (SR2), 5.17 (QR); excess +6.0, +4.5, +5.0 percentage points | – | whole-day resampling 95% CI: 1.8–2.3, 1.7–2.5, 3.3–10.5 | – | G1-10 (L416); L145 | "(+6.0, +4.5 and +5.0 percentage points)" |
| Ratios after removing an offset (raw data) | 0.05 → 1.5/1.3/2.0; 0.07 → 1.35/1.14/1.5 | – | normal approximation: SR1 1.58/1.34/1.13; SR2 1.38/1.16/0.98; QR 3.64/2.85/2.20 for 0.03/0.05/0.07 | SR1/SR2/QR | L145; G2-6 (L440) | "Removing a 0.05 reef-sonde offset gives 1.5×, 1.3× and 2.0×" |
| Fitted SD of daily-mean pH | SC 0.219; SR1 0.221; SR2 0.223; QC 0.142; QR 0.176 | pH | normal approximation | – | G2-6 (L440) | "Fitted σ: SC 0.219, SR1 0.221, SR2 0.223, QC 0.142, QR 0.176" |
| Autocorrelation | lag-1 (15 min) 0.69–0.89; 27–40 effective days | – | – | – | L145; L62 | "Readings are strongly autocorrelated (15-min lag 0.69–0.89)" |
| Implied SD of the daily anomaly | 0.021–0.030 (CV 0.43); reef–control r = 0.93–0.99 | pH | – | from 205/207 | G2-3 (L431) | "z = 2.339, σ = 0.0214–0.0299, CV 0.43" |
| Sonde vs bottle reef−control difference | SR1 −0.07 vs −0.05; SR2 −0.04 vs −0.05 | pH | event SD 0.09–0.12; offsets of ~0.09–0.13 or more are detectable | 27 sample times | L135 | "SR1 sonde −0.07 vs bottle −0.05; SR2 −0.04 vs −0.05" |
| Jump in the offset at service visits | 0.019 (SR2), 0.031 (SR1) | pH | random times: 0.025, 0.024 (p = 0.21–0.45) | 24-h means | L137 | "the 24-h mean difference changed by 0.019 (SR2) and 0.031 (SR1)" |
| Offset between visits | SR1 −0.03 to −0.12; SR2 −0.04 to −0.10 | pH | largest in August | – | L139 | "Varied from −0.03 to −0.12 at SR1 and from −0.04 to −0.10 at SR2" |
| Control conductivity fouling | reef − control salinity climbs by up to 1–3, resets at cleaning; SC ~1 low on 16 Jul and ~0.7 low on 10 Sep | psu | – | SC sonde | L147 | "reef-minus-control salinity climbs by up to 1–3 and drops back at each cleaning" |
| Fig 4c,d control-only spike day | SC max 8.49, range 1.02; reef max 8.05–8.06, range 0.66–0.69 | pH | – | one day of ~90 | G2-9 (L449) | "ambient max ≈ 8.49, reef ≈ 8.05/8.06; ambient range ≈ 1.02" |
| Share of readings below 7.25 | SR1 ~72–75%; SR2 ~25–27%; SC ~1% | % | null 66.7% vs observed 99.2% at reefs | Sedge only | G7-7 (L721); G8-24 | "the null reef share is 66.7% against 99.2% observed" |
| Share of readings above 8.25 | QC ≈39; SC ≈24–25; QR ≈20; SR1 ≈8; SR2 ≈9 | % | reefs total 36.4% | – | G7-7 (L721) | "QC ≈39%, SC ≈24–25%, QR ≈20%, SR1 ≈8% and SR2 ≈9%" |
| Exceedance ratio vs threshold | SR1/SC 4.2× (7.36), 2.1× (7.50), 1.4× (7.64) | – | – | moment model | G7-6 (L718) | "SR1/SC of about 4.2×, 2.1× and 1.4× at 7.36, 7.50 and 7.64" |
| QC readings below 7.5 | 1.2% ≈ 69 readings ≈ 17 h | – | 5–8 nights; ratio CI ~2–16× | – | G7-6 (L718) | "QC's 1.2% ≈ 69 readings ≈ 17 h" |
| Nominal χ² | 183 (SR1–SC), 111 (SR2–SC), 202 (QR–QC) | – | design effect 4–16 | – | G7-3 (L706) | "The nominal χ² values are about 183 (SR1 vs SC), 111 (SR2 vs SC)" |

### 3I. Carbonate-system sensitivity values (the critique's PyCO2SYS runs)

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| pH_NBS − pH_T | 0.137–0.148 (≈0.14) | pH | electrode-dependent in practice (ACT reports ≈0.13) | Table 5 conditions | G2-6 (L440); L295 | "the computed NBS−total offset for these waters is 0.137–0.148" |
| Converting the 7.5 threshold | NBS 7.5 → T 7.358; T 7.5 → NBS 7.642 | pH | – | S 29, T 25, TA 2100 | G7-5a (L712) | "S29 T25 TA2100 gives NBS 7.5→T 7.358 and T 7.5→NBS 7.642" |
| ΔpH for ΔTA −34, ΔDIC 0 | −0.117 (pH_T 7.4); −0.093 (7.8); −0.061 (8.1) | pH | – | S 28.8, T 25, TA 2100 | G2-3 (L431) | "a fixed ΔTA −34 / ΔDIC 0 at ΔpH −0.117 (pH 7.4)" |
| ΔpH for calcification only (ΔTA −34, ΔDIC −17) | −0.060; −0.043; −0.027 | pH | – | same, at pH 7.4/7.8/8.1 | G2-3 (L431) | "calcification alone gives −0.060/−0.043/−0.027" |
| ΔpH from the median pair anomalies | SR1 (−35.6/−9.8): −0.090/−0.069/−0.044; SR2 (−33.1/−14.2): −0.066/−0.049/−0.031 | pH | – | same, at pH 7.4/7.8/8.1 | G2-5 (L437) | "map to ΔpH −0.090/−0.069/−0.044 (SR1) and −0.066/−0.049/−0.031 (SR2)" |
| pH and Ω_cal at given pCO2 | 400 µatm: pH_T 8.03, Ω 4.28; 750: 7.80, 2.72; 2000 → 2400 µatm: Ω 1.19 → 1.01 | – | – | TA 2100, S 29, T 25 | G6a-9 (L628) | "400 µatm: pH_T 8.03, Ωca 4.28. 750 µatm: 7.80, 2.72" |
| Ω_cal at given pH | pH_T 7.1 → 0.61; 7.2 → 0.76 | – | – | TA 2100, S 29, T 25 | G6a-9 (L628) | "pH_T 7.1 → Ωca 0.61; 7.2 → 0.76" |
| pH at 3500 µatm | pH_T 7.16; pH_NBS 7.30 | – | – | TA 2100, S 30, 22 °C | G5b-8 (L596) | "PyCO2SYS at TA 2100, pCO2 3500, S 30, 22 °C: pH_T 7.16, pH_NBS 7.30" |
| Ries 2009 high treatment | 2856 ppm → pH_T 7.29, NBS 7.43, Ω_ar 0.69 | – | – | TA 2300, S 32, T 25 | G7-5b (L715) | "TA 2300, S32, T25 gives pH_T 7.29 / NBS 7.43 / Ωar 0.69" |
| 750 ppm | pH_NBS 7.92 (≈7.9) | – | input TA/S/T not stated | – | G7-5b (L715) | "750 ppm gives pH_NBS 7.92" |
| dpH/dDIC | −0.0028 to −0.0030 | pH per µmol kg⁻¹ | – | TA 2100, S 29, 25 °C | G3-2 (L474) | "dpH/dDIC is −0.0028 to −0.0030 per µmol kg-1" |
| Sensitivity to +10 µmol kg⁻¹ DIC | ΔpH −0.025 to −0.034; ΔΩ −0.075 to −0.149 | – | – | 7/27 sample conditions | G5b-7 (L593) | "ΔpH −0.025 to −0.034, ΔΩ −0.075 to −0.149" |
| Effect of adding nutrients | ΔpH −0.0071; ΔΩ −0.031 | – | mean across Table 5 | Si 20 µM, PO4 2 µM | G5a-12 (L559) | "Si 20 µM and PO4 2 µM shifts pH by −0.0071 and Ω by −0.031" |
| Effect of ΔS/ΔT on Ω | 2.383 (reef S/T) vs 2.340 (control S/T) | – | – | 8/20 SR1 TA/DIC | G5a-6 (L541) | "PyCO2SYS gives Ω 2.383 (reef S/T) vs 2.340 (control S/T)" |
| Revelle factor | 10.5–17.8 | – | – | Table 5 waters | G5b-5 (L584) | "O2 e-folding 40–100 h for k = 2–5 cm/h at 2 m; Revelle factors 10.5–17.8" |

### 3J. Macroalgae

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| Cover during the deployment | SC ~29%; SR1 ~75%; SR2 ~90% | % cover | SC in-window range 5–51% | 5 surveys, 2 Jul–4 Aug 2021 | G6a-3 (L610) | "mean cover was ~29% at SC, ~75% at SR1 and ~90% at SR2" |
| Median differences (Table S3) | SR1 − SC +21.3; SR2 − SC +42.0; SR2 − SR1 +21.9 (adj. p = .018) | % cover | Wilcoxon V = 71, 77, 55 (n = 12, 12, 10) | 2021 | G6a-3 (L610); G9-10 | "(Table S3: SR1−SC +21.3%, SR2−SC +42.0%)" |
| Fig 6a, digitised (≈7/2–8/5) | SC 5, 40, 17, 32, 51, (64); SR1 100, 70, 15, 90, 100, (76); SR2 100, 100, 49, 100, 100, (100) | % cover | – | – | G6a-3 (L610) | "SC: 5, 40, 17, 32, 51, (64)" |
| SR2 full series | 100, 100, 49, 100, 100, 100, 100, 100, 97, 41, 60, 72 | % cover | saturates at 100% | 12 surveys | G9-10 (L858) | "SR2 = 100, 100, 49, 100, 100, 100, 100, 100, 97, 41, 60, 72" |
| Cover at the juvenile trays | 75–100% on reefs vs ~29% at the control | % | – | mostly *Ulva* | L272 | "under 75–100% Ulva cover, compared with about 29% at the single control" |
| Survey method | visual cover of drift algae in haphazard 0.25 m² quadrats | – | Quogue 2018 qualitative only | – | G9-10 (L857) | "visual percent cover of mobile drift algae in haphazard 0.25 m² quadrats" |
| Macroalgal habitats in the region (literature) | pH_T down to ~6.9; pCO2 >2000 µatm | – | – | Wallace et al. 2021 | G9-7 (L844) | "pH_T down to ~6.9, pCO2 > 2000 µatm" |

### 3K. Juvenile-oyster experiment and acidification literature

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| Initial shell heights | 5.6 ± 1.0 (n = 450) in 2020; 9.6 ± 1.2 (n = 600) in 2021 | mm | pooled only | – | G6b-6 (L660) | "(5.6 ± 1.0 mm, n = 450; 9.6 ± 1.2 mm, n = 600)" |
| Deployment dates | 2020: 8 Jul–11 Oct (paper says 96 d; 95 elapsed); 2021: 2 Jul–4 Aug (33 d) | – | – | – | G5b-6b (L590); G8-28 | "(2021: Jul 2–Aug 4; 2020: Jul 8–Oct 11)" |
| Trays | 3 trays × 50 oysters (2020); 4 × 50 (2021) | per site | – | ~3 cm off the bottom | G6a-7 (L622) | "n = 3 trays × 50 oysters (2020); n = 4 × 50 (2021)" |
| Final median heights (Table S5) | 2020: SC 31.16, SR1 23.70, SR2 19.06; 2021: SC 20.88, SR1 18.00, SR2 17.87 | mm | – | – | G6a-5 (L616); G6a-3 | "Table S5 2020 medians: SC 31.16, SR1 23.70, SR2 19.06 mm" |
| Growth increments | 2020: SC 25.56, SR1 18.10, SR2 13.46; 2021: SC 11.28, SR1 8.40, SR2 8.27 | mm | – | final minus initial median | G6b-5 (L657) | "Control increments are 25.56 mm (2020) and 11.28 mm (2021)" |
| Reductions at the reefs | final height 23.9/38.8/13.8/14.4%; increment 29.2/47.3/25.5/26.7% | % | – | order: 2020 SR1, SR2; 2021 SR1, SR2 | G6b-5 (L657) | "reductions of 29.2% (2020 SR1), 47.3% (2020 SR2)" |
| 2021 median differences | SR1 2.88 (CI 1.60–4.07); SR2 3.01 (CI 2.08–3.97) | mm | – | – | G6a-8 (L625) | "2.88 (CI 1.60–4.07) vs 3.01 (CI 2.08–3.97)" |
| Survival | 2020: SR1 91.5 ± 13.1, SR2 94.7 ± 1.0, SC 86.0; 2021: 95.0, 95.0, 95.5 (± 2.5) | % | the 2020 SR1 and SR2 values cannot come from 3 trays of 50 | – | G8-5 (L744); G6b-9 | "2020: SR1 91.5, SR2 94.7, SC 86.0; 2021: 95.0/95.0/95.5" |
| Minimum detectable survival difference | 21–24 percentage points (2020); ~10 (2021) | % | 80% power | – | G6b-10 (L672) | "the minimum detectable difference is about 21–24 percentage points in 2020" |
| False-positive rate from pooling individuals | nominal 0.05 becomes 0.12 (ICC 0.02), 0.22–0.24 (0.05), 0.31–0.34 (0.10) | – | – | simulation | G6b-1 (L645) | "With ICC = 0.02 it is 0.125/0.122" |
| Keppel et al. 2016 effect threshold | Ω_cal ≤ 0.10 | – | effects only in the first weeks | cycling pH | L278 | "only when Ωcalcite fell to 0.10 or below" |
| Lab contrasts in the cited studies | Beniash 2010 ~3500 µatm (pH ~7.5); Talmage & Gobler 2011 ~250, 390, 750 ppm; Ries 2009 409/606/903/2856 ppm (Ω_ar 2.5/2.0/1.5/0.7); Stevens & Gobler 2018 pH_T 7.2–8.0 | – | – | – | G7-5b (L715); G6a-9 | "pCO2 409/606/903/2856 ppm, Ωar 2.5/2.0/1.5/0.7" |

### 3L. Instruments and analytical precision

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| EXO pH accuracy | ±0.1 within 10 °C of the calibration temperature; ±0.2 beyond | pH | – | YSI 599701 | L256 | "±0.1 (±0.2 beyond 10 °C of the calibration temperature)" |
| Paper's sensor-replacement tolerance | pH ±0.1; DO ±1% | – | – | Sec 2.3 | G2-1 (L425) | "(pH: ±0.1; DO: ±1%) sensors were replaced" |
| EXO DO accuracy | ±1% of reading or 1% sat, whichever is greater | – | 0–200% sat | – | G8-9 (L756) | "'±1% of reading or 1% saturation, whichever is greater'" |
| EXO temperature/conductivity accuracy | ±0.01 °C, ±1% S (standard CT); ±0.2 °C, ±2% S (wiped CT); salinity ±1.0% of reading or 0.1 ppt (≈±0.29 psu) | – | – | – | G1-4 (L398); G5a-5 (L538) | "standard EXO CT is ±0.01 °C and ±1% S (YSI 599870)" |
| Offsets between co-deployed EXO pH probes | +0.13 ± 0.04 and +0.29 ± 0.04 vs reference; ~0.16 apart | pH | – | ACT VS15-07, Kaneohe Bay (via WebSearch) | G2-1 (L425) | "+0.13±0.04 and +0.29±0.04, an inter-probe gap of about 0.16" |
| DIC CRM recovery | 99.84 ± 0.11% (SD ≈ 2.3 µmol kg⁻¹) | % | – | VINDTA 3D / UIC coulometer | G5a-7 (L544); G5a-9 | "a recovery of 99.84 ± 0.11% over the course of the study" |
| TA repeatability (AS-ALK2) | ±1–2 (≈0.1%) | µmol kg⁻¹ | TA CRM accuracy not reported | manufacturer | G5a-7 (L544) | "AS-ALK2 repeatability as ±1–2 µmol/kg (≈0.1%)" |
| Noise in a single-bottle ΔTA | σ ≈ 1.4–2.8; 2σ ≈ 2.8–5.7 | µmol kg⁻¹ | 2 to 6 of the 18 ΔTA lie within 2σ of zero | – | G5a-8 (L547) | "a single-bottle difference has σ ≈ 1.4–2.8 and 2σ ≈ 2.8–5.7" |

### 3M. Statistics on the discrete data

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| OLS fit of ΔTA on ΔDIC | slope 0.480 (SE 0.218; 95% CI 0.02–0.94); intercept −25.0 (SE 6.29); F = 4.85; r² = 0.233; p = 0.043 | – | Table S4 "±" values are 95% CI half-widths | n = 18 | L54; G5a-1 (L526) | "slope 0.480, intercept −25.0, F = 4.85, r² = 0.233, p = 0.043" |
| p-value respecting the shared control | 0.047–0.18 (ML mixed 0.047; cluster z 0.048; cluster t(8) 0.083; REML 0.063; event means 0.175) | – | cluster-bootstrap slope CI −0.32 to 0.98 | – | G5a-2 (L529) | "ML mixed model 0.047, cluster-robust z 0.048, cluster-robust t(8) 0.083" |
| Leave-one-out | 9/18 single-point deletions give p > 0.05 (p 0.0067–0.0952); 7/9 single-event deletions | – | – | – | G5a-2 (L529) | "Removing any one of 9 of the 18 points gives p > 0.05" |
| Subset slopes | SR1 0.24 (p 0.50); SR2 0.78 (p 0.024); within-event 0.31 (p 0.34); without 9/10: 0.70 (p 0.009); without \|ΔS\| ≥ 0.5: 0.80 (p 0.007) | – | – | – | G5a-2; G1-4; G5a-5 | "SR1 alone: slope 0.24, p 0.50. SR2 alone: slope 0.78, p 0.024." |
| Model II and inverse fits | RMA 0.995; major axis 0.990; inverse OLS 2.064 | – | SD(ΔTA)/SD(ΔDIC) = 27.2/27.4 | – | G5a-3 (L532) | "RMA 0.995, major axis 0.990, inverse OLS 2.064" |
| Attenuation by measurement error | reliability 0.995/0.988/0.979; corrected slope 0.483/0.486/0.491 | – | – | ΔDIC error SD 2/3/4 µmol kg⁻¹ | G5a-3 (L532) | "reliability is 0.995/0.988/0.979 and the corrected slope 0.483/0.486/0.491" |
| Slope after salinity normalisation | ratio, S0 = 35: 0.581 (r² 0.51); ratio to S_SC 0.579; freshwater end-member 500/1000/1500: 0.52/0.46/0.43; TA-only 0.49–0.50; TA and DIC: 0.28 (p 0.13) | – | the r² gain is largely an artefact | – | G5a-5 (L538) | "ratio S0 = 35: 0.581, r² 0.51" |
| Term added by ratio normalisation | ~70·ΔS added to both ΔTA and ΔDIC | µmol kg⁻¹ | variance ≈626 vs Var(ΔTA) ≈742 | – | G5a-5 (L538); L567 | "adds a nearly identical ~70·ΔS term to both anomalies" |
| Binomial sign tests | 15/18 one-sided p = 0.0038; events 8/9, p = 0.0195 | – | – | – | G5a-8 (L547) | "One-sided binomial p: 15/18 = 0.0038; events 8/9 = 0.0195" |
| False-positive rate of a sign test under AR(1) | 3.5, 9.1, 17, 30% at φ = 0, 0.3, 0.5, 0.7 | – | nominal 0.05; n = 91 | – | G7-1 (L700) | "n=91 gives 3.5%, 9.1%, 17%, 30% at φ=0, .3, .5, .7" |

### 3N. Other literature values quoted

| Parameter | Value | Units | Range / uncertainty | Conditions | Page / location | Anchor quote |
|---|---|---|---|---|---|---|
| Net carbon flux, Fodrie et al. 2017 | intertidal sandflat +7.1 ± 1.2 (source); subtidal −1.0 ± 0.4; marsh-fringing −1.3 ± 0.4 (sinks) | Mg C ha⁻¹ yr⁻¹ | ± is s.e. in Fodrie; the Fodrie text gives 95% CIs of which the subtidal and fringing ones include 0 | NC experimental reefs | G9-5 (L838) | "sandflat +7.1 ± 1.2; subtidal −1.0 ± 0.4; marsh-fringing −1.3 ± 0.4" |
| Oyster density on Fodrie's NC reefs | highest on intertidal reefs by more than an order of magnitude | – | – | via a search snippet | G9-5 (L838) | "oyster densities were ultimately highest on the shallowest (intertidal) reefs" |
| Oyster reef ecosystem-service value | $5,500–$99,000 (Grabowski 2012, excluding harvest) vs the paper's $17,700–$121,000 | US$ ha⁻¹ yr⁻¹ | marked unverifiable | – | G8-25 (L804) | "give $5,500–$99,000 ha−1 yr−1 excluding oyster harvesting" |
| Seasonal low pH in regional estuaries | pH < 7.4 in summer and fall | – | – | Wallace et al. 2014 | G9-3 (L832) | "Low pH conditions (<7.4) were detected in all systems" |

---

## 4. Equations and stoichiometries, as written, with a correctness check

| # | Equation as written in the critique | Variables | Location | Assessment |
|---|---|---|---|---|
| E1 | Calcification: "Ca²⁺ + 2HCO₃⁻ ↔ CaCO₃ + CO₂ + H₂O". The paper printed "Ca⁺". | – | G5a-13 (L561–562) | **Correct**, apart from the "Ca⁺" typo (I confirmed the typo on T23 p.6576, PDF p.5). In the water it gives ΔTA:ΔDIC = −2:−1. **Caution for the simulator:** this equation does **not** mean 1 mol of CO2 goes to the air per mol of CaCO3. The CO2 actually released to the air is ψ (below 1), and it depends on the buffer state. Neither the critique nor the paper, as quoted, computes air–sea flux. |
| E2 | Two-process model: ΔTA = −2C and ΔDIC = −C − P. Hence NCC = −ΔTA/2 and NCP = −ΔDIC − NCC. | C = net community calcification in DIC units; P = net community production | G5a-4 (L535); G5a-3 (L532); L568 | **Correct within the framework.** It leaves out nutrient TA terms (the critique bounds them at ≤0.15 × C_org, L575) and anaerobic pathways that change TA and DIC 1:1. |
| E3 | Organic-carbon signal C_org = ΔDIC − 0.5·ΔTA, expected to equal ΔAOU × RQ, so the expected slope of ΔAOU on C_org is 1.0–1.3. | RQ 0.77–1 | L203; G5b-2 (L575) | **Correct** for aerobic Redfield metabolism with no gas exchange. The critique shows gas exchange is negligible at reef residence times (O2 e-folding 40–100 h). |
| E4 | OLS slope of ΔTA on ΔDIC = 2Var(NCC)/(Var(NCC) + Var(NCP)) when cov(NCC, NCP) ≈ 0. | – | G5a-3 (L532) | **Correct.** The general form is [2Var(C) + 2Cov]/[Var(C) + Var(P) + 2Cov]. The slope measures relative variance, **not** an NCC:NCP ratio. **Check:** 2·13.6²/(13.6² + 24.0²) = 0.49 ≈ 0.48. |
| E5 | The intercept equals −2C only where ΔDIC = 0, i.e. P = −C. | – | G5a-4 (L535) | **Correct.** The intercept of a weak regression cannot tell calcification from a systematic TA offset. |
| E6 | Food–TA coupling: ΔTA = (g/F)·ln(C₀/C), with g the TA uptake per oyster and F the clearance rate. Equivalent form f = 1 − exp(−F·ΔTA·ρ/(2g)), with g in CaCO3 units. | C₀, C = particle concentration before and after; ρ = density | L214; G4-3 (L497) | **Correct for a single well-mixed parcel** with 100% particle retention and TA uptake from the same pumped water. It is independent of depth, density and geometry, as claimed. Note that g changes units between the two forms (TA in L214, CaCO3 in G4-3). **Limitation not stated in the critique:** ln(1/(1−f)) is convex, so if strongly depleted near-bed water (refiltration) mixes into surface samples, surface ΔTA can exceed the homogeneous prediction for the observed surface chl. That supports the critique's second option (chl not representing food at the oysters). **Check:** the grid in L216–224 reproduces (my value for ×2 at 5 L/h is 83.5%). |
| E7 | Transit-time mass balance: ΔTA = (2·G/M_CaCO3)/(h·ρ) × t, with t = L/u. | G = areal calcification (kg m⁻² yr⁻¹); h = depth; L = path length; u = current | G4-1 (L491) | **Correct.** It assumes complete vertical mixing, uniform flux along the path and h = 2 m. **Check:** 24.9 / 49.7 / 60.5 µmol kg⁻¹ h⁻¹ (ρ = 1.0185). |
| E8 | Slack-water residence: u = U0·sin(ωt), so residence ≈ √(2L/(U0·ω)), up to about 2.4× longer for a parcel that turns around over the reef. | ω = M2 angular frequency | G4-1 (L491) | **Correct** small-time approximation (displacement ≈ U0·ω·t²/2). **Check:** L = 5 m gives 0.33 h; ×2.4 gives 0.80 h. |
| E9 | Tidal-prism current: u ≈ A_bay × R / ((T/2) × A_section). | – | G4-1 (L491) | **Correct** order-of-magnitude estimate. **Check:** 5.6 cm/s. |
| E10 | Allometry m = 0.0007·H^2.4 (a power law, not exponential); CaCO3 gain = 0.95·[m(H₂) − m(H₁)]; dM/dt = 0.00168·H^1.4·dH/dt; von Bertalanffy mass growth ∝ L^1.4(L∞ − L), peaking at L = 0.583·L∞. | H = shell height in mm | G8-20, G8-27 (L789, L810); G1-9 | **Correct.** **Check:** 21.25 g, 20.11 g, 15.61 g and 0.905 kg m⁻² yr⁻¹ all reproduce. |
| E11 | Product of correlated variables: Var(XY) = μx²σy² + μy²σx² + 2ρμxμyσxσy + σx²σy²(1 + ρ²); mean E[XY] = μxμy + ρσxσy (implied). | – | G4-7 (L509) | **Correct for bivariate normal.** **Check:** ρ = 0.198 / 0.825; SD = 10.5 / 17.2 kg. |
| E12 | SD of the daily anomaly from the sign-test count: σ = μ/z, with z(205/207) = 2.339. | – | G2-3 (L431) | **Correct** under normality. |
| E13 | A point sensor's ΔpH scales as areal flux × residence time ÷ depth × buffer sensitivity. | – | G3-1 best counter-argument (L471) | **Correct**, and the core scaling for modules 3 and 4. |
| E14 | Salinity correction: ΔTA_corr = ΔTA − slope·ΔS (e.g. 8/20 SR1: −36.1 − 46.6 × (−0.84) = +3.0). Ratio normalisation nX = X·S0/S adds about 70·ΔS to both TA and DIC. | – | G5a-5 (L538) | **Correct.** The critique rightly warns that the choice of end-member decides the result, and that ΔS values from fouled sensors are unreliable (L147). |
| E15 | Redfield coupling: ΔDIC = ΔO2/PQ, with PQ ≈ 1.3. | – | G3-2 (L474) | **Correct** for nitrate-based production. **Caveat:** daily-mean DO is a poor integrator of net metabolism because O2 exchanges with the air faster than CO2 (the critique notes this). |
| E16 | Nitrification removes 2 mol TA per mol NO3⁻ formed (paper, quoted). | – | G5a-12 (L559); G9-8 | **Correct** (NH4⁺ + 2O2 → NO3⁻ + H2O + 2H⁺). |
| E17 | Error from a sampling lag: ΔX ≈ (dX/dt)·Δt. | – | G1-6 (L404) | **Correct.** |
| E18 | Tissue biomass ∝ H^b, with b ≈ 2 (Powell) or 2.5–3. | – | G3-1 (L471) | **Correct** as scaling. |
| E19 | Three-tracer closure (implied by G5b-2): ΔTA = −2c + a; ΔDIC = −c + r + a; ΔAOU = r/RQ. | c = calcification; r = aerobic respiration; a = anaerobic respiration with 1:1 TA:DIC | G5b-2 (L575) | **Check:** solving with RQ = 1 gives c = 79.7, r = 6.7, a = 77.1, matching "roughly 77 … plus 80". |
| E20 | *(From the paper, not the critique; T23 p.6576, read from the page image.)* Redfield production: "106 CO₂ + 140 H₂O + 16 NO₃⁻ + 1 HPO₄²⁻ ↔ (CH₂O)₁₀₆(NH₃)₁₆(H₃PO₄) + 18 OH⁻ + 138 O₂", and with NH₄⁺: "… + 16 H⁺ + 2 OH⁻ + 106 O₂". TA:DIC ratios 18:−106 and −14:−106. | – | T23 p.6576 | **Off by one unit; the critique does not flag this.** HPO₄²⁻ itself counts toward TA, so the net TA change is **+17** (nitrate) and **−15** (ammonium) per 106 C (Wolf-Gladrow et al. 2007), not +18 and −14. The effect is negligible (≈0.01 in slope), but the simulator should use +17/−15 (or +16/−16 if phosphate is ignored). |
| E21 | ψ (CO2 released per CaCO3 precipitated at constant pCO2). | – | – | **Not discussed anywhere in the critique.** See §5 and §6. |

---

## 5. Carbonate-system methods

**The paper's methods, as the critique reports them and as I confirmed on T23 p.6575:**
- CO2SYS with K1/K2 from Millero (2010), KSO4 from Dickson (1990) and total boron from Lee et al. (2010).
- **KF is not stated.** The CO2SYS and PyCO2SYS default is Dickson & Riley (1979).
- **Ksp is not stated.** The CO2SYS default is Mucci (1983).
- Table 5 pH is on the total scale. Sondes report pH_NBS, and the scale of the 7.5 threshold is never stated (G7-5a).
- Ω is reported for calcite only.
- Bottle T, S and DO came from the roving YSI on 16 and 26–27 Jul and from the moored sondes 0.25 m above the bed on 10–11 Aug, 20 Aug and 10 Sep (L149).
- AOU was computed from DO with the R package `oce` (paper Sec 2.5, as quoted in G4-2).

**The critique's own methods:**
- **PyCO2SYS "with the stated constants"** (L52, L865). No PyCO2SYS version is given.
- Outputs included Ω_ar, pH_NBS (the NBS conversion method is not stated; PyCO2SYS uses the Takahashi et al. 1982 activity coefficient fH), nutrient sensitivity and buffer sensitivities.
- ΔAOU was taken from the **vector paths of Fig 8b**, not recomputed (G5b-2).
- O2 saturation ≈211 µmol kg⁻¹ (the method is not stated). **Check:** Garcia & Gordon (1992) gives 211.1 at S 29 and 26 °C, and 214.6 at 25 °C.
- Gas exchange appears only as O2 e-folding times (k = 2–5 cm h⁻¹) and the rule "O2 ≈10× faster than DIC". **No air–sea CO2 flux and no ψ is computed anywhere.**
- Hydrodynamics come from SFINCS and ANUGA depth-averaged 2-D models, checked against water level only.

**Independent check of the critique's chemistry (seacarb 3.4.3; not from the document):**
1. **Table 5 reproduces when Millero (2010) is implemented as CO2SYS and PyCO2SYS do it.** That means using the SWS-scale coefficients and converting to the total scale with KS (Dickson 1990) and KF (Dickson & Riley 1979). In seacarb this is `carb(..., k1k2="m10", ks="d", kf="dg", b="l10", pHscale="SWS")` followed by a manual SWS→T conversion. Across all 27 rows, pCO2 matches to ≤0.01%, CO3²⁻ to ≤0.054 µmol kg⁻¹, pH_T to ≤0.0054 and Ω_cal to ≤0.0057. Table 5 is rounded to 0.01, so this is consistent with the critique's "within 0.005".
2. **Implementation pitfall.** seacarb's **native** `k1k2="m10"` with `pHscale="T"` uses Millero's separate total-scale fit, which is not consistent with the SWS fit. Against the CO2SYS-style result it gives **pH_T −0.0015 to −0.0057, pCO2 −0.62% to −1.71%, and Ω_cal 0 to −1.0%** across the Table 5 samples. "Millero 2010" therefore means two slightly different things in PyCO2SYS and in default seacarb.
3. Other sensitivities on the same 27 samples, relative to CO2SYS-style Millero 2010:
   - Lueker (2000): pH_T −0.0002 to −0.0014; pCO2 −0.28% to −0.47%.
   - Uppström (1974) boron instead of Lee (2010): pH +0.0018 to +0.0053; pCO2 −0.41% to −1.32%.
   - KF from Perez & Fraga instead of Dickson & Riley: pH_T −0.0003 to +0.0001 (KF enters the SWS→T conversion). The largest residual against Table 5 is 0.0054 with Dickson & Riley and 0.0057 with Perez & Fraga, consistent with the paper having used the CO2SYS default (Dickson & Riley).
4. All PyCO2SYS-based numbers in table 3I reproduce: −0.117/−0.093/−0.061; −0.060/−0.043/−0.027; 8.03/4.28; 7.80/2.72; Ω 1.19→1.01; 0.61/0.76; 7.16 (7.165)/7.30; 7.29/7.43/0.69; NBS−T 0.137–0.148; −0.0071/−0.031; Revelle factor 10.52–17.80; Ω_ar ranges and counts; ΔpH_T per pair.
   - The one partial exception is "750 ppm → pH_NBS 7.92". It reproduces only at TA ≈ 2000 µmol kg⁻¹. I get 7.94 at TA 2100/S 29 and 7.97 at TA 2300/S 32.
   - Small differences: the 8/20 Ω values come out 2.385/2.341 against the critique's 2.383/2.340. The DIC +10 sensitivity gives ΔΩ −0.072 to −0.148 against −0.075 to −0.149.
5. **ψ for the Table 5 waters.** The critique does not compute this; I did, as a module-1 validation option.
   - At **in-situ** pCO2, ψ = **0.674–0.926**. seacarb `psi()` and a numerical constant-pCO2 calculation agree within 0.001.
   - At **pCO2 = 420 µatm**, using the same TA, S and T, ψ = **0.657–0.714**.
   - Reference case (S 35, T 25, TA 2300, 400 µatm): ψ = 0.627.
   - Note that seacarb `psi()` does not accept a boron option (it uses Uppström). The Lee vs Uppström difference in ψ is ≤0.001 here.

---

## 6. Guidance for the simulator modules

### Module 1: chemistry engine

- **Implement Millero (2010) exactly as CO2SYS and PyCO2SYS do** (SWS-fit coefficients, then convert pH scale) as the default for these estuarine salinities.
  - Also offer seacarb's native total-scale "m10" as a named alternative, so the user can reproduce either tool. They differ by up to 0.006 pH and 1.7% pCO2 at Shinnecock conditions (§5).
  - Use KSO4 from Dickson (1990), KF from Dickson & Riley (1979) (switchable to Perez & Fraga), total boron from Lee (2010) (switchable to Uppström), Ksp from Mucci (1983), and Ca²⁺ scaled from salinity.
- **Inputs:** any two of TA, DIC, pH (with an explicit scale: T, SWS, free or NBS) and pCO2/fCO2, plus T, S, P, total phosphate and total silicate. Nutrients shift pH by about 0.007 and Ω by about 0.03 (G5a-12), so expose them.
- **Outputs:** pH on all four scales, with NBS conversion via Takahashi fH. Label it "PyCO2SYS-style NBS". Real electrodes differ (ACT reports ≈ +0.13, and probes differ by up to 0.16). Also output pCO2, CO2*, HCO3⁻, CO3²⁻, **Ω_cal and Ω_ar** (the critique asks for Ω_ar, G5b-6a), the Revelle factor, dpH/dDIC and ψ.
- **Show thresholds on both scales.** pH_NBS 7.5 ≈ pH_T 7.36 at S 29 and T 25 (G7-5a).
- **Show the buffer-state warning:** the same ΔTA/ΔDIC lowers pH about twice as much at pH 7.4 as at pH 8.1 (G2-3).
- **ψ:** report both ψ at the in-situ state and ψ at a user-set equilibrium pCO2 (default: atmospheric). For long-term air–sea accounting, ψ at the final equilibrium state (atmospheric pCO2) is the relevant one. At Table 5 conditions in-situ ψ (0.67–0.93) is larger than equilibrium ψ (0.66–0.71) (§5, my computation).

**Validation targets (inputs → expected outputs from the document).** Tolerances: ±0.005 pH and ±0.01 Ω for Table 5, which is rounded. Elsewhere, match the stated digits.

| ID | Inputs | Expected output (document) | Check (seacarb, CO2SYS-style) | Location |
|---|---|---|---|---|
| M1-V1 | The 27 Table 5 samples below (TA, DIC, S, T; P = 0; no nutrients) | Published pH_T, pCO2, CO3²⁻ and Ω_cal reproduce "to within 0.005" | pCO2 ≤0.01%; CO3 ≤0.054; pH ≤0.0054; Ω ≤0.0057 | L52; T23 p.6582 |
| M1-V2 | Same samples | Ω_ar < 1 in 12/27 (4 per site); ranges SC 0.52–2.66, SR1 0.53–2.59, SR2 0.59–2.45; 7/27 06:15 values 0.84/0.66/0.67 | identical | G5b-6a |
| M1-V3 | Same samples | pH_NBS − pH_T = 0.137–0.148, mean 0.143 | 0.1372–0.1484, mean 0.1431 | G2-6, G7-5a |
| M1-V4 | Same samples | Revelle factor 10.5–17.8 | 10.52–17.80 | G5b-5 |
| M1-V5 | Same samples plus Si 20 µM and PO4 2 µM | mean ΔpH −0.0071; ΔΩ_cal −0.031 | −0.00714; −0.0306 | G5a-12 |
| M1-V6 | TA 2100, S 28.8, T 25; start at pH_T 7.4 / 7.8 / 8.1; apply ΔTA −34, ΔDIC 0 | ΔpH −0.117 / −0.093 / −0.061 | −0.1173 / −0.0931 / −0.0615 | G2-3 |
| M1-V7 | Same starting points; apply ΔTA −34, ΔDIC −17 | −0.060 / −0.043 / −0.027 | −0.0597 / −0.0434 / −0.0272 | G2-3 |
| M1-V8 | Same starting points; apply (−35.6, −9.8) and (−33.1, −14.2) | −0.090/−0.069/−0.044 and −0.066/−0.049/−0.031 | −0.0898/−0.0687/−0.0445; −0.0661/−0.0489/−0.0311 | G2-5 |
| M1-V9 | TA 2100, S 29, T 25; pCO2 400 / 750 / 2000 / 2400 µatm | pH_T 8.03, Ω 4.28; 7.80, 2.72; Ω 1.19; Ω 1.01 | 8.033/4.284; 7.798/2.719; 1.191; 1.010 | G6a-9 |
| M1-V10 | TA 2100, S 29, T 25; pH_T 7.1 / 7.2 | Ω_cal 0.61 / 0.76 | 0.606 / 0.757 | G6a-9 |
| M1-V11 | TA 2100, pCO2 3500, S 30, T 22 | pH_T 7.16; pH_NBS 7.30 | 7.165; 7.301 | G5b-8 |
| M1-V12 | TA 2300, pCO2 2856, S 32, T 25 | pH_T 7.29; NBS 7.43; Ω_ar 0.69 | 7.290; 7.429; 0.690 | G7-5b |
| M1-V13 | S 29, T 25, TA 2100 | NBS 7.5 → T 7.358; T 7.5 → NBS 7.642 | identical | G7-5a |
| M1-V14 | TA 2072, DIC 1963.6 (8/20 SR1, from T23 Table 5) at S 28.42, T 27.883 vs S 29.26, T 26.717 | Ω_cal 2.383 vs 2.340 | 2.385 vs 2.341 | G5a-6 |
| M1-V15 | 7/27 Table 5 states; DIC +10 µmol kg⁻¹ | ΔpH −0.025 to −0.034; ΔΩ −0.075 to −0.149 | −0.026 to −0.034; −0.072 to −0.148 | G5b-7 |
| M1-V16 | TA 2100, S 29, 25 °C | dpH/dDIC −0.0028 to −0.0030 per µmol kg⁻¹ | −0.00297 at pH_T 7.7; −0.00268 at 7.8 | G3-2 |
| M1-V17 | O2 solubility (Garcia & Gordon 1992), S 29 | ≈211 µmol kg⁻¹ (≈6.9 mg L⁻¹ at 26 °C) | 211.1 at 26 °C; 214.6 at 25 °C | G3-2, G6a-11 |

**M1-V1 dataset.** Inputs and published outputs from Tomasetti et al. 2023 Table 5 (T23 p.6582, PDF p.11, read from the page image). The last two columns are **my computations, not published values**.

| Local time (EDT) | Site | TA | DIC | S | T °C | pH_T | pCO2 µatm | CO3²⁻ | Ω_cal | Ω_ar (computed here) | ψ in situ (computed here) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 7/16 08:30 | SC | 2138.7 | 2053.5 | 28.95 | 25.828 | 7.64 | 1140.9 | 81.7 | 2.07 | 1.345 | 0.829 |
| 7/16 08:30 | SR1 | 2082.4 | 2031.2 | 28.81 | 26.093 | 7.53 | 1454.3 | 63.8 | 1.62 | 1.052 | 0.860 |
| 7/16 08:30 | SR2 | 2076.1 | 2020.21 | 28.82 | 26.056 | 7.55 | 1392.5 | 65.7 | 1.67 | 1.084 | 0.856 |
| 7/16 14:45 | SC | 2022.3 | 1800.66 | 29.45 | 27.261 | 7.98 | 445.1 | 158.3 | 4.01 | 2.623 | 0.674 |
| 7/16 14:45 | SR1 | 2023.3 | 1817.25 | 29.47 | 27.149 | 7.95 | 486.8 | 148.6 | 3.76 | 2.460 | 0.691 |
| 7/16 14:45 | SR2 | 2027.5 | 1821.82 | 29.63 | 26.786 | 7.95 | 485.0 | 148.3 | 3.74 | 2.447 | 0.692 |
| 7/26 17:30 | SC | 2106.7 | 1888.73 | 28.8 | 27.712 | 7.96 | 492.0 | 159.8 | 4.07 | 2.662 | 0.686 |
| 7/26 17:30 | SR1 | 2071.1 | 1858.17 | 28.78 | 27.763 | 7.95 | 491.2 | 155.5 | 3.96 | 2.591 | 0.688 |
| 7/26 17:30 | SR2 | 2060.5 | 1874.5 | 28.74 | 27.796 | 7.89 | 572.6 | 138.4 | 3.53 | 2.307 | 0.716 |
| 7/27 02:30 | SC | 2146.1 | 1996.69 | 29.6 | 24.986 | 7.82 | 713.6 | 117.2 | 2.94 | 1.915 | 0.764 |
| 7/27 02:30 | SR1 | 2063.8 | 2000.75 | 29.68 | 24.708 | 7.58 | 1264.4 | 68.1 | 1.71 | 1.111 | 0.849 |
| 7/27 02:30 | SR2 | 2094 | 1994.97 | 29.53 | 24.757 | 7.70 | 970.3 | 87.2 | 2.19 | 1.423 | 0.814 |
| 7/27 06:15 | SC | 2161.3 | 2143.25 | 29.04 | 24.8 | 7.44 | 1913.0 | 51.5 | 1.30 | 0.843 | 0.890 |
| 7/27 06:15 | SR1 | 2122 | 2133.53 | 28.76 | 23.964 | 7.35 | 2323.7 | 40.3 | 1.02 | 0.657 | 0.911 |
| 7/27 06:15 | SR2 | 2095.1 | 2101.67 | 28.94 | 24.117 | 7.36 | 2225.7 | 41.2 | 1.04 | 0.672 | 0.908 |
| 8/10 05:15 | SC | 2106.4 | 2094.48 | 28.58 | 23.62 | 7.43 | 1874.1 | 47.5 | 1.20 | 0.773 | 0.895 |
| 8/10 05:15 | SR1 | 2105 | 2141.64 | 28.29 | 23.242 | 7.28 | 2742.8 | 32.9 | 0.83 | 0.535 | 0.926 |
| 8/10 05:15 | SR2 | 2103.3 | 2115.95 | 28.98 | 23.679 | 7.34 | 2315.4 | 39.4 | 0.99 | 0.641 | 0.912 |
| 8/11 05:15 | SC | 2095.7 | 2077.61 | 28.25 | 24.6 | 7.45 | 1819.2 | 49.8 | 1.26 | 0.817 | 0.890 |
| 8/11 05:15 | SR1 | 2090.9 | 2067.77 | 28.23 | 24.577 | 7.46 | 1737.1 | 51.6 | 1.31 | 0.846 | 0.886 |
| 8/11 05:15 | SR2 | 2100.3 | 2089.06 | 28.37 | 24.503 | 7.42 | 1929.2 | 47.4 | 1.20 | 0.776 | 0.895 |
| 8/20 13:45 | SC | 2108.1 | 2007.18 | 29.26 | 26.717 | 7.68 | 1031.9 | 89.4 | 2.26 | 1.477 | 0.811 |
| 8/20 13:45 | SR1 | 2072 | 1963.6 | 28.42 | 27.883 | 7.70 | 974.0 | 93.3 | 2.38 | 1.558 | 0.801 |
| 8/20 13:45 | SR2 | 2075 | 1982.19 | 29.03 | 26.787 | 7.66 | 1069.3 | 84.3 | 2.14 | 1.395 | 0.818 |
| 9/10 06:15 | SC | 1998.7 | 2028.56 | 27.27 | 22.218 | 7.31 | 2403.1 | 31.7 | 0.81 | 0.515 | 0.925 |
| 9/10 06:15 | SR1 | 1986.2 | 1982.92 | 27.94 | 21.704 | 7.43 | 1778.7 | 40.9 | 1.03 | 0.661 | 0.903 |
| 9/10 06:15 | SR2 | 1972.7 | 1981.97 | 28 | 21.849 | 7.38 | 1989.8 | 36.7 | 0.93 | 0.593 | 0.912 |

TA, DIC and CO3²⁻ are in µmol kg⁻¹. Table 5 lists UTC times: add 4 h to the times above to match.

### Module 2: process lab (TA–DIC diagram)

- **Process vectors** (ΔTA, ΔDIC, ΔO2) per mol of the reaction:
  - CaCO3 precipitation: (−2, −1, 0). Dissolution: (+2, +1, 0). The paper's Fig 8 caption, quoted in G3-2, confirms calcification does not change O2.
  - Aerobic production with nitrate: (+17, −106, +138), i.e. PQ ≈ 1.30.
  - Aerobic production with ammonium: (−15, −106, +106). Respiration is the reverse. Note the paper's +18/−14 (E20).
  - Nitrification: −2 TA per NO3⁻, using 2 O2.
  - Anaerobic respiration such as sulfate reduction: about 1:1 TA:DIC, no O2. This is used in the critique's closure test (G5b-2).
  - Pyrite burial and denitrification are not discussed in the critique.
- **Diagnostics the critique shows are needed:**
  - C_org = ΔDIC − 0.5ΔTA plotted against ΔAOU, with expected slope 1/RQ.
  - A three-tracer closure solver (E19) that reports when no positive combination closes TA, DIC and O2 (7/27 SR1).
  - The NCC/NCP decomposition (E2), with a warning that the OLS ΔTA–ΔDIC slope is a variance ratio (E4), not NCC:NCP, and that RMA of about 1 is only SD(ΔTA)/SD(ΔDIC) (G5a-3).
- **Salinity normalisation panel.** Offer ratio, end-member and regression corrections, and show how much each changes the slope (0.28–0.80 here, G5a-5). Flag that in-bay TA–S is weak (25.6 ± 15.3) and that DIC is not conservative (slope −60).
- **Presets from this critique (test cases):**
  - "Shinnecock 7/27 02:30 SR1": ΔTA −82.3, ΔDIC +4.1, ΔAOU +6.7. Expected: aerobic-only closure fails; respired DIC needed +45, implying ΔAOU +45 to +65; full closure needs about 80 calcification plus about 77 anaerobic.
  - "8/10 SR1, a respiration-dominated pair": ΔTA −1.4, ΔDIC +47.2, ΔAOU +49.05, which is close to 1:1.
  - "9/10, low DIC and high O2 before sunrise": ΔDIC −46, ΔAOU −22, ΔTA −12.5/−26. Water-mass mismatch is likely; ΔS may be instrumental (L147).
  - The full 18-pair set (3D) for the regression and decomposition demonstrations.
- **Validation targets:**
  - OLS ΔTA = 0.480·ΔDIC − 25.0 (SE 0.218 / 6.29; r² 0.233; p 0.0426).
  - Leave-one-out: 9/18 deletions give p > 0.05. Without 9/10: slope 0.70, p 0.009. SR1 alone 0.24 (p 0.50). SR2 alone 0.78 (p 0.024).
  - RMA 0.995; inverse OLS 2.064.
  - Decomposition SDs 13.6 and 24.0; covariance −5.7.
  - Salinity correction at 46.6 for 8/20 SR1: −36.1 → +3.0.
  - Matched subset: 8/10 negative ΔTA, median −41.
  - **Check:** all of these reproduce in `arith.py`.
- **Running CO2 to and from the air.** The critique supplies no flux numbers. Implement ψ-based accounting with ψ at equilibrium (Module 1). Never use the 1:1 "CO2 released" from E1.

### Module 3: time and exchange

- **Transit-time kernel (E7):** ΔC = F_areal·(L/u)/(h·ρ).
  - Defaults from the critique: L = 5–10 m; h = 2 m at the control, with reef water columns 1.5–2.3× (SR1) and 1.2–1.6× (SR2) shallower at sample times (L151); u = 0.2–6 cm/s (window currents), 2.8–3.8 cm/s at peak ebb, and 5–6 cm/s mean from the tidal prism.
  - Validation: 24.8 / 49.5 / 60.3 µmol kg⁻¹ h⁻¹; residence 0.57–1.39 h for −34.35 and 1.37–3.32 h for −82.3; 0.17–3.4 µmol kg⁻¹ at 2–20 cm/s over 5 m; 1–6 µmol kg⁻¹ over 2–6 min at 02:30.
- **Oscillating tide (E8):** u = U0·sin(ωt) with ω for M2. Report how long parcels stay near slack. Validation: U0 = 5 cm/s gives 0.3–0.8 h, i.e. ΔTA 16–40 at the doubled rate. Let the user set depth, because a 1 m reef column doubles these values.
- **Gas exchange.**
  - O2 relaxation time is h/k: 40–100 h for k = 2–5 cm/h at 2 m (G5b-5).
  - CO2 relaxation time is longer than O2's by about DIC/(RF·[CO2*]), assuming equal k (my derivation: linearise the CO2 flux using the Revelle factor). **Check (seacarb, TA 2100, S 29, T 25):** the factor is 15.2 at 400 µatm (RF 10.5, CO2* 11.7), 4.5 at 1000 µatm (RF 15.3), 2.1 at 2000 µatm (RF 17.4) and 1.6 at 2700 µatm. The critique's "about 10×" (G3-2) is a near-atmospheric rule of thumb; in the high-pCO2 water of this estuary CO2 relaxes only about 2–4.5× more slowly than O2.
  - A wind-driven k parameterisation is not given in the critique. Take it from the gas-exchange literature and cite it separately.
- **Tracking water that leaves (the Halloran problem).** The critique's raw-data analysis suggests the largest TA deficit was carried in with the water mass ("the deficit tracks the date, not the flow", L155), and that the reef's own footprint changes water by only µmol kg⁻¹ at realistic currents. The model should therefore:
  1. tag water parcels with their processing history (where and how long they were over the reef);
  2. integrate any CO2 the calcification signal owes the atmosphere over the downstream gas-exchange time (weeks), not over the reef transit (minutes);
  3. warn that paired point measurements close to the reef cannot measure reef fluxes without flow and residence-time data.

  This is my inference from the critique's results; the critique does not discuss Halloran.
- **Sampling-design helper.** Errors from sampling lag (≈10 µmol kg⁻¹ DIC, ≈4.7 TA, ≈0.025 pH over 15 min, G1-6) and analytical precision (TA ±1–2, DIC SD ≈2.3 µmol kg⁻¹; sonde pH ±0.1) set the minimum detectable reef signal. A planner could compare the expected ΔTA from E7 against these noise floors. This fits the critique's "what would resolve" list (L351–365).
- **Hydrodynamics source.** The team already has a **SFINCS model of western Shinnecock Bay** (L155) that could supply u(t) and h(t). Its currents are not validated against current-meter data (L869).

### Module 4: reef box model (reef vs control)

**Preset "Shinnecock Sedge pilot reef (2021)", all from the critique or the paper as quoted. Distributions are for Monte Carlo runs.**
- **Footprint:** 50 m² (5 × 10 m); depth about 2 m; tidal range about 1 m.
- **Density:** 1028 ± 176 (SR1) and 1036 ± 440 (SR2) oysters m⁻², **on a bag-area basis** (about 141 oysters per 0.1368 m² bag). Add a parameter for "fraction of the footprint covered by bags", which is not reported; the footprint rate is lower in proportion to it (G4-5).
- **Allometry:** m = 0.0007·H^2.4. Sample the exponent b with correlated a, or use about ±5% realistic uncertainty (G8-21). Independent b in 2.35–2.45 spans 16.5–27.4 g per oyster per year. Shell is 95% CaCO3. Optionally apply a +10% retransformation bias.
- **Per-oyster calcification:** 21.3 ± 8.7 and 20.1 ± 8.2 g CaCO3 yr⁻¹ (bag SDs). Gain and density are correlated at the bag level: ρ ≈ 0.2 (SR1) and ≈0.82 implied (SR2, judged implausible).
- **Seasonal pattern:** summer rate 1–3× the annual mean (central 2×; season-weighted 2.43×), or all calcification within 150 days.
- **Areal calcification for checking:** 22.2 ± 10.8 and 23.8 ± 15.6 kg CaCO3 m⁻² yr⁻¹ (product of means 21.9 / 20.8). **Check:** 22.2 kg CaCO3 m⁻² yr⁻¹ is 221.8 mol m⁻² yr⁻¹, or 2.66 kg C m⁻² yr⁻¹ (26.6 Mg C ha⁻¹ yr⁻¹) as carbonate carbon. Compare Fodrie's whole-reef net budgets of a few Mg C ha⁻¹ yr⁻¹.
- **Respiration:** 1.8–2.3 mmol O2 per oyster per day in summer (Volaric 2018, via the critique). Reef NEM −157 to −298 mmol m⁻² d⁻¹ in summer. Seasonal reference: summer −141 vs winter −11 (Volaric 2020).
- **Filtration:** clearance 1–10 L h⁻¹ per oyster; realised field rate 1–2 L h⁻¹ (Grizzle 2008). Typical reef chl removal 12.9% (−9.8 to 27.9%), up to 68% at a Florida intertidal reef.
- **Couple calcification and filtration through the same pumped water (E6):** f = 1 − exp(−F·ΔTA·ρ/(2g)). Use it as a consistency check whenever the model produces both a TA deficit and a chl depletion.
- **Macroalgae:** cover 21–42 points higher on the reefs than the control in 2021. Cover is a poor proxy for metabolic biomass (G9-10). Model macroalgae as their own compartment: daytime uptake, night respiration (Wallace 2021: pH_T down to ~6.9).
- **Sediment and nitrogen:** nitrification removes 2 TA per NO3⁻; about 15 µM NH4⁺ per pass would be needed to explain −30 µmol kg⁻¹ (G5a-12). Anaerobic 1:1 TA:DIC pathways are needed for three-tracer closure.
- **Quogue contrast preset:** 58 ± 78 oysters m⁻², about 35–50 mm during monitoring, about 0.9 kg CaCO3 m⁻² yr⁻¹. Its ΔpH_mean is −0.05 against −0.06/−0.07 at Sedge, which the box model should **not** be able to reproduce from oyster processes alone (G3-1/G3-2). This is a test that the model does not "explain everything".
- **Yearly totals with and without the reef.** Report calcification, respiration, burial and dissolution, and the CO2 owed to or from the atmosphere via equilibrium ψ (Module 1). Run Monte Carlo over the distributions above. The critique's main methodological point is that the uncertainties (allometry, area basis, seasonal timing, replication) are large relative to the signal, consistent with Fodrie's subtidal and fringing CIs that include zero (G9-5; Fodrie text).
- **Validation targets:** per-oyster 21.25 / 20.11 / 15.6 g; QR 0.905 kg m⁻² yr⁻¹; shell stocks 0.96 / 65.9 / 36.6 kg m⁻²; product SDs 10.5 / 17.2 (ρ = 0.198 / 0.825); dM/dH 0.551 → 1.317 g/mm; Volaric scaling 38–48 µmol O2 kg⁻¹ h⁻¹ (1028 m⁻², 2 m); NEM 300 → 6.1 µmol kg⁻¹ h⁻¹. **Check:** all reproduce in `arith.py`.

---

## 7. Caveats, disputes, weaknesses and conflicts

**Limits the critique states about itself.**
- Some literature was checked from abstracts only, or from WebSearch summaries: Volaric 2018/2020, Gutiérrez 2003, Grabowski 2012, and the ACT EXO report, whose PDF was blocked (L869, G2-1, G4-6).
- Figure values were digitised from the PDF.
- Model currents are not validated against current measurements (L869).
- The verification log predates the raw-data checks (L867).
- Verify literature numbers against the originals before using them as simulator defaults.

**Internal inconsistencies in the critique (neutral reporting).**
1. **Reef–control distance.** The verdict says the control is "about 90 m away" (L38). The figure measurements give SC 70–79 m from the reefs (G1-3, G8-29), and other sections say "50–80 m" and "50–100 m". The 90 m figure is never explained.
2. **Findings vs claims.** The method note says 91 findings were consolidated (L865), but the log lists 138 claims (L385). The group tallies sum to 138: 48 confirmed, 78 partly confirmed, 10 refuted, 2 unverifiable.
3. **SR2's uniform offset.** G1 "Further points" says a uniform offset "fits a constant chemical (TA-deficit) or calibration shift" (L421). G2-3 shows with PyCO2SYS that a constant chemical anomaly predicts the daily minimum falling about twice as much as the maximum. The G2-3 analysis is the more careful one.
4. **"About 1:1" on 8/10.** G4-2 says ΔDIC tracks ΔAOU about 1:1 on 8/10, citing "+21/+55" for SR2 (L494). That pair is 2.6×, and G5b-2 lists 8/10 SR2 among the worst mismatches. Only SR1 on 8/10 is about 1:1.
5. **ΔS on 9/10.** The verification log treats ΔS of +0.67/+0.73 on 9/10 as evidence of a water-mass mismatch (G1-4, G5a-6, G5b-1). The raw-data section later finds the control conductivity sensor read about 0.7 low that day (L147). Most of that ΔS is therefore probably instrumental. The 9/10 water-mass reading now rests on ΔDIC −46 and ΔAOU −22, and the "per-pair ΔS −0.84 to +0.73" line in §Moderate issues (L287) still uses the uncorrected values.
6. **Small numerical points.**
   - The depletion table gives 84% (×2, 5 L/h); G4-3 says the check gives 83%. **Check:** 83.5%.
   - The "13% depletion → 1–11 µmol kg⁻¹" statement (L229) does not reproduce exactly. **Check:** F = 1–10 L/h and a 1–3× summer rate give 0.7–20 µmol kg⁻¹, which is below −34 in every case.
   - G5a-4 lists event means as "−52.8, −67.2" in positions 4–5, which is not chronological. G4-1 has the correct order.
   - G8-13 says the QR height error "strengthens the paper's QR contrast". It appears to mean the reviewers' contrast.

**Where the critique may overreach or leave gaps.**
1. **The magnitude argument (K3) is decisive mainly for the 02:30 peak-ebb sample.**
   - The mass balance uses h = 2 m, but the critique's own raw data show the reef water columns were 1.5–2.3× (SR1) and 1.2–1.6× (SR2) shallower than the control's at sample times (L151). At about 1 m, predicted ΔTA doubles.
   - 6 of 9 sample sets were taken at local low-water slack (L153), and the critique's own slack calculation gives 16–40 µmol kg⁻¹ at 2 m, or about twice that at 1 m.
   - Modelled window currents go as low as 0.2 cm/s (L188). That is inside the "near-stagnant" 0.1–0.5 cm/s range the critique says is required, and per-window currents are not reported.
   - **Check:** at 0.2 cm/s over 5–10 m the reef's own calcification gives about 17–84 µmol kg⁻¹.
   - The 02:30 case is also undermined independently by oxygen (K4). For the slack-water anomalies, "several times too large" holds only if the surface samples were not influenced by near-bed water and the currents were in fact faster. The critique's own best-defence estimate is a 2–4× gap (L194).
   - The evidence "the deficit tracks the date, not the flow" rests on n = 2 weak-flow windows (10–11 Aug). Temperatures and conditions differed from late July.
2. **The food–TA coupling (E6)** assumes homogeneous exposure. With near-bed refiltration, surface chl can understate what the oysters processed. That does not rescue the paper, because it means food limitation near the bed cannot be excluded, which is the critique's alternative. But the depletion percentages in L216–224 are upper-bound illustrations, not predictions.
3. **"A 50 m² reef cannot cause either" ΔS or ΔT (L173).** This holds for salinity. A raised reef in shallower water **can** change temperature, and the critique itself reports the reefs running warmer in the afternoon "as shallower water does" (L151). Some ΔS values are also instrumental (point 5 above).
4. **The buffer-asymmetry diagnostic for SR2 (G2-3)** assumes the TA/DIC anomaly is the same at the time of the daily minimum and maximum. A diel-varying anomaly could also give a min/max ratio near 1. The critique states only "may be instrumental", which is appropriately hedged.
5. **"O2 ≈10× faster than DIC" (G3-2)** holds near atmospheric pCO2 (about 15×). At 1000–2000 µatm it is only about 4.5–2× (§6, Module 3). This does not change the critique's conclusions, but it matters for Module 3.
6. **No air–sea CO2 flux, ψ or carbon-storage numbers.** The critique evaluates local chemistry and attribution only. It neither supports nor refutes the "net CO2 sink vs source" question. Its main relevance to the carbon-credit debate is methodological: paired point anomalies near small reefs cannot quantify reef fluxes without hydrodynamics, whichever side cites them.

**Where the critique supports the paper.** These points matter for neutrality.
- The TA deficit is real (8/9 events).
- Table 5 and Table S4 reproduce exactly.
- Bottle pH independently matches the sondes in sign and approximate size at Sedge.
- Daily-mean pH was lower on every complete day at both Sedge reefs.
- Exceedance ratios survive autocorrelation.
- During the 2021 deployment ΔΩ was negative in 10 of 10 pairs.
- Contamination of the control by reef water would push results toward zero.
- Several reviewer critiques were refuted (K11), including the "selective citation" of Fodrie: the paper cites Fodrie only for calcification-driven CO2 release, which Fodrie supports (G9-5).

**Conflicts with other documents and literature.**
- **Tide phase vs the team's write-up.** `Tomasetti_Write_up_10_22_2026.txt` lists tide-table times that fall consistently about 1.6–2.2 h *after* each sample. Examples: 7/26 sample 17:30 with predicted low tide 19:31; 7/27 sample 06:15 with low tide 08:12; 7/27 02:30 with high tide 02:19. On that basis the write-up calls most samples "falling tide". The critique's sonde-depth analysis puts 6 of 9 within 22 min of **local** low-water slack and 02:30 at peak ebb (L153–155). The two agree if the tide-prediction station lags the reef site by about 2 h, but neither document states this. Module 3 should take tidal phase from local water levels (sonde depth, USGS 01304746), not from a distant prediction station.
- **Sign convention.** The write-up uses control − reef and computes per-pair ΔTA:ΔDIC ratios. These become unstable when ΔDIC ≈ 0 (e.g. −20.27 and 30.29 at 7/27 02:30). The critique uses reef − control together with regression and decomposition. The simulator should standardise on reef − control and avoid per-pair ratios.
- **Fodrie et al. 2017.** The values the critique quotes (+7.1 ± 1.2; −1.0 ± 0.4; −1.3 ± 0.4 Mg C ha⁻¹ yr⁻¹) match the Fodrie text. There the ± values are **s.e.** The 95% CIs, read from Fodrie p. 5, Fig 3 caption (page image), are 1.0–13.1 (intertidal sandflat), −2.4 to 0.3 (subtidal) and −4.1 to 1.4 (saltmarsh-fringing), so the latter two include zero. The same caption says Fodrie used "0.6 mol CO2 production for every mol of CaCO3 formation". For comparison, ψ computed here for the Shinnecock Table 5 waters is 0.66–0.71 at 420 µatm and 0.67–0.93 at in-situ pCO2 (§5). A module-4 preset should expose ψ as a variable rather than hard-code 0.6.
- **Gutiérrez et al. 2003.** The critique says the paper merged 50–1000 (typical molluscs) with about 90,000 (oysters), and that this partly holds (G4-6). It was confirmed from secondary sources only.
- **Volaric et al. 2018.** Reef-level NEM came from less dense reefs. The critique rescales it per oyster (38–48 µmol O2 kg⁻¹ h⁻¹), but the per-oyster slope also comes from an abstract or search result.

**Quality checks.**
- **Quotes:** all 246 anchor quotes in §3 are exact substrings of the source text and none exceeds 15 words (`verify/quote_check.py`).
- **Numbers:** every number in the Value, Units, Range and Conditions columns of §3 also appears in the source, except one value labelled **Check:** (`verify/num_check.py`).
- **Tables:** all Markdown tables have consistent column counts (`verify/table_check.py`).
