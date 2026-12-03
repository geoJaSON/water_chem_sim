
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
| E11 | Zeebe worked examples (P = 1 atm; Zeebe gives "ppmv", so test both pCO₂ and xCO₂ readings). V2: TA 2284, DIC 2000, 15 °C, S 35. V3: TA 2353, DIC 2006, 12 °C, S 36. V4: DIC 2400, pCO₂ 2000, 15 °C, S 35. V5: DIC 4900, pCO₂ 2000. V6: pH_T 8.3, pCO₂ 200, 15 °C. V7: pH_T 8.0, pCO₂ 525, 19 °C | constants unstated; the sidebar uses Mojica Prieto & Millero pK* (5.94, 9.13 at 15 °C) | V2: pCO₂ 280, pH_T 8.17, CO₃²⁻ 198. V3: 200, 8.30, 238. V3 Ω about 20% above V2. Ω_cal: V4 1.1, V5 4.5, V6 6.1, V7 4.6 | pH ±0.01; pCO₂ ±5; CO₃ ±2; Ω ±0.1 (looser for V6/V7, which use the pH–pCO₂ pair) | ZEE p.145 [5], p.152 [12], p.153 [13]. [C] with Lueker: 280.3 / 8.173 / 198.4; 199.9 / 8.302 / 238.9; ratio 1.195; 1.07; 4.45; 6.04; 4.53. With Millero 2010: 278.6 / 8.174 / 198.3; 199.4 / 8.301 / 239.1. With Mojica Prieto 2002: V2 pCO₂ 286.8 (H28) | R (Lueker / Millero 2010) |
| E12 | Zeebe V8: DIC 2000, pH_T 8.2, 15 °C, S 35. Compute TA, then apply (ΔTA −2, ΔDIC −1) closed | any standard set with borate | Δ[CO₂] ≈ +0.03 µmol per µmol CaCO₃. A result near 0.044 means borate is missing from TA (ext:chem_fundamentals §3e item 3 [D]) | ±0.003 | ZEE p.146 [6]. [C] gives TA 2300.6; Δ[CO₂] 0.0301 (Lueker), 0.0300 (Millero 2010), 0.0295 (Mojica Prieto); ψ at the same state 0.631 | R |
| E13 | ψ / β identities at any state | engine | ψ(finite, n → 0) = 2β − 1 = 2/s − 1 within 0.001. ψ_finite(100 µmol) ≥ ψ_inst. Reference [C] values: Pernet initial β 0.8538, s 1.171, ψ 0.708; L4 β 0.851, ψ 0.702, RF 11.356; Shinnecock SC-mean at 420 µatm and 25.3 °C, T23-CO2SYS-M10 preset: β 0.838, s 1.194, ψ 0.676 (seacarb's native total-scale m10 gives 0.8395 / 1.191 / 0.679, H27); Zeebe Fig. 1 origin s 1.222, ψ 0.637 | 0.002 | ext:bivalve_debate A6; ext:reef_carbon A4; ext:biomineralization §0; [C] | R (internal) |
| E14 | Egleston et al. (2010) buffer factors (mmol kg⁻¹) | seacarb `buffesm` | Shinnecock SC-mean at 420 µatm: γ_DIC 0.175, β_DIC 0.209, ω_DIC −0.259, γ_ALK −0.209, β_ALK −0.226, ω_ALK 0.246, R 10.674. Pernet initial: 0.181, 0.212, −0.256, −0.212, −0.227, 0.244, R 11.487. L4: 0.185, 0.217, −0.263, −0.217, −0.232, 0.250, R 11.356. T23 SC 9/10 in situ: 0.119, 0.124, −0.129, −0.124, −0.121, 0.118, R 17.037 | 1% | [C] only; no published Egleston values in the corpus | X (cross-check) |
| E15 | Critique sensitivity runs: TA 2100, S 28.8, T 25 °C, starting at pH_T 7.4 / 7.8 / 8.1 | as E1 (CO2SYS-style Millero 2010) | Apply (ΔTA −34, ΔDIC 0): ΔpH −0.117 / −0.093 / −0.061. Apply (−34, −17): −0.060 / −0.043 / −0.027. Apply (−35.6, −9.8) and (−33.1, −14.2): −0.090 / −0.069 / −0.044 and −0.066 / −0.049 / −0.031. At TA 2100, S 29, T 25: pCO₂ 400 gives pH_T 8.03, Ω 4.28; 750 gives 7.80, 2.72; Ω 1.19 at 2000 and 1.01 at 2400; pH_T 7.1 / 7.2 give Ω 0.61 / 0.76; NBS 7.5 → total 7.358; total 7.5 → NBS 7.642. TA 2100, pCO₂ 3500, S 30, 22 °C: pH_T 7.16, NBS 7.30. TA 2300, pCO₂ 2856, S 32, 25 °C: pH_T 7.29, NBS 7.43, Ω_ar 0.69 | ±0.001 pH; ±0.01 Ω | CRIT G2-3, G2-5, G6a-9, G7-5a/b, G5b-8; ext:critique M1-V6 to V13 (all verified in seacarb). [C] repeats −0.1173 / −0.0931 / −0.0615 and −0.0597 / −0.0434 / −0.0272 | R |
| E16 | Critique reconciliation calculations | — | (a) 22.2 kg CaCO₃ m⁻² yr⁻¹ over 2 m at ρ 1018.5 = 24.8 µmol kg⁻¹ h⁻¹ TA (49.5 if doubled; 60.3 if all within 150 d). (b) Residence needed: 0.57–1.39 h for ΔTA −34.35; 1.37–3.32 h for −82.3. (c) ΔTA 0.17–3.4 µmol kg⁻¹ at 2–20 cm s⁻¹ over 5 m. (d) Slack-water residence 0.33 h (×2.4 = 0.80 h) for L = 5 m at U₀ = 5 cm s⁻¹. (e) Tidal-prism current 5.6 cm s⁻¹. (f) Three-tracer closure for 7/27 SR1 (ΔTA −82.3, ΔDIC +4.06, ΔAOU +6.7, RQ 1): c = 79.7, r = 6.7, a = 77.1. (g) OLS ΔTA = 0.480·ΔDIC − 25.0 (SE 0.218, 6.29; r² 0.233; p 0.0426); RMA 0.995; inverse OLS 2.064; decomposition SDs 13.6 / 24.0, covariance −5.7. (h) 9 of 18 single-point deletions give p > 0.05. (i) Salinity correction at 46.6 for 8/20 SR1: −36.1 → +3.0. (j) Food–TA coupling at 5 L h⁻¹ with ×2 summer rate: 83.5% depletion. (k) Product SDs 10.5 / 17.2 at ρ 0.198 / 0.825 | as printed | CRIT G4-1, E7–E9; G5b-2, E19; G5a-1 to G5a-5; G4-3; G4-7; ext:critique §6 (all reproduced in `arith.py`). [C] repeats (a) = 24.84 | R |
| E17 | Process-lab unit tests | engine | (a) Marin form Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺ and Moore form 2HCO₃⁻ + Ca²⁺ → CaCO₃ + CO₂ + H₂O give identical (−2, −1); the metabolic-C route (P1 + P7) equals the vector sum. (b) Redfield: +17 / −15 TA per 106 C (production on NO₃⁻ / NH₄⁺); +15 / −17 for respiration to NH₄⁺ / NO₃⁻. (c) Organic N → NH₄⁺ → NO₃⁻ → N₂ = 0 TA per N. (d) Sulfate reduction + reoxidation = aerobic vector. (e) OH⁻ (+1, 0); DOCCS (0, −1); mixing conserves deficit × mass | exact | MAR p.14; MOO p.2, 6; PER p.12–13; CHEN p.6 Fig. 4; T23 p.13; ext:biomineralization D2, D5; ext:ecosystem D4; ext:cdr_mrv D1 | R (algebra) |
| E18 | Fodrie bookkeeping: F = 0.6·B_inorg − B_org | ψ fixed 0.6 | (15.2, 2.02) → 7.1; (−0.23, 0.90) → −1.0; (−0.90, 0.74) → −1.3; (21.8, 2.6) → 10.5; (6.5, 0.86) → 3.0; (−4.0, 0.25) → −2.65. Disturbance: (3.71 × 10⁸, 1.39 × 10⁹, f_diss 1) → −4.6 × 10⁸ Mg C (printed −4.61 × 10⁸; −16.9 × 10⁸ Mg CO₂). f_diss 0 → +3.71 × 10⁸. Break-even 0.45 / 0.49 / 0.40. Shell-to-C factor 0.1055 vs 0.114 | ±0.05 | FOD p.5–6; ext:reef_carbon A6 V-F1 to V-F7 | R |
| E19 | Waldbusser TA budget | — | 6.49 − (11.83 − 10.29) = 4.95 × 10¹⁰ mol yr⁻¹. Calcification ÷ sink = 67%, 40%, 0.7%, 4%. 10% × 9.19 × 10¹⁰ = 14% of riverine input. SLR method ≈ half the biomass method (1.66 vs 3.34 × 10¹⁰). Allometry 76.4 mm → 49.4 g (computes 49.8) | ±1% | WAL p.899 [6]; ext:reef_carbon B6 V-W1 to V-W5 | R |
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
| F1 | Shell carbonate C is sequestered atmospheric CO₂ (MOO p.1, 6–7, 9; PL03 p.299 item 6; HE24 p.2 and Fig. 3a; CHEN p.1, p.6; HE25 component ④) | P1 in Module 2; ledgers L1 vs L4/L7 at any state | F_out(P1) ≤ 0 at the equilibration state, **or** an external alkalinity source is shown to have supplied the 2 TA per CaCO₃ (silicate weathering, ZEE p.150 Eq. 3; added hydroxide) | F_out(P1) = ψ > 0. Computed ψ is 0.60–0.93 for every seawater state in this corpus [C] | **Refuted as atmospheric removal; storage is real.** Agreement: PER p.4; ZEE p.146; FOD p.2; WAL p.896; HAL p.5 (shells listed as an alkalinity-consuming feedback); MOO's own foraminifera example exports protons (MOO p.3) |
| F2 | Calcification releases 1 mol CO₂ per mol CaCO₃ (literal reading of the reaction: PER p.2 Eq. 5; HE24 p.2; POM p.9 [10]; critics' shorthand) | Module 1 ψ; closed vs open states | ψ → 1 at the site's equilibration state (possible only in poorly buffered, high-pCO₂ water) | ψ < 1 | **Overstated.** ψ < 1 everywhere computed: 0.60 (280 µatm) to 0.93 (in-situ high-pCO₂ Shinnecock water). The 1:1 reading overstates the release by ≈1/ψ. PER itself says ψ < 1 (PER p.3, p.12) |
| F3 | Calcification raises CO₂ by only ≈0.03 mol per mol, so its CO₂ effect is small (TW1 §1.1.4, quoting ZEE p.146) | E12: closed-system Δ[CO₂] vs ψ at the same state | — (the two numbers answer different questions) | ψ at the same state = 0.631 vs Δ[CO₂] = 0.0301 [C], about 21× | **Misreading.** 0.03 is the closed-system rise in [CO₂] before gas exchange. Zeebe states CaCO₃ production raises atmospheric CO₂ (counterpump, ZEE p.146) |
| F4 | ψ = 0.6 is a usable constant (FOD p.3, after Ware et al. 1992; HE24 p.2) | ψ grid (B4); Monte Carlo with computed ψ | Site ψ ≈ 0.6 | Site ψ differs materially | 0.6 is at the low end. Estuarine water at 420 µatm gives 0.64–0.89 [C]; Shinnecock-type water 0.68 (25 °C) to 0.82 (5 °C). A higher ψ raises FOD's intertidal source (7.1 → 8.3 at ψ 0.68) and slightly deepens subtidal and fringing sinks [C] |
| F5 | Calcification CO₂ goes to the air immediately, simultaneously or locally (HE24 p.2 "simultaneously"; PER p.4 "the emission ... is immediate") | Module 3 pulse; realised vs exported (B5) | τ_eq ≪ τ_res (realised fraction → 1) | τ_eq ≳ τ_res | **Timing overstated, but direction right.** pCO₂ rises at once; gas release takes τ_eq ≈ 24–61 d (2 m, k 2–5 cm h⁻¹) [C]. Release is delayed and displaced, not cancelled (HAL p.2, p.5) |
| F6 | Oyster regulation of calcifying-fluid chemistry (CF pH control, CA, urease, microbial denitrification and sulfur metabolism, metabolic CO₂) offsets the external TA:DIC change, so oysters act like a buffered or treated system (TW1 discussion of Pernet Point 1; TW2 items 1, 3, 4; MOO p.2–3, p.8) | Mechanism dropdown with the vector-invariance unit test (E17a); internal-fluid mode | A mass-balanced pathway is shown in which the 2 acid equivalents per CaCO₃ are permanently kept from external water over the averaging period, **or** the animal exports TA beyond its N-excretion alkalinity (P17) | The animal is at steady state over the averaging period, so its acid must leave | **No corpus source shows such a pathway.** Internal pools are 5–6 orders of magnitude smaller than the shell they would buffer (ext:biomineralization §0.5). All of Marin's proton routes end in external water (MAR p.14). UNZ CF CO₂ (≈100–850 µmol kg⁻¹) exceeds seawater's (≈10–180), so CO₂ diffuses out. UNZ reports gene expression, no fluxes, and only *assimilatory* sulfate reduction (ext:biomineralization B4, B7) |
| F7 | **"Minor Point"** (TW3): accompanying processes shift the net ΔTA:ΔDIC from 2:1 toward 1:1, which lowers pCO₂ and draws CO₂ down, making a net sink | Box F2 below | See F2 | See F2 | Directionally correct chemistry with the wrong threshold. The answer depends entirely on which real, permanent, additional processes supply the offset |
| F8 | Oyster calcification is analogous to electrochemical carbonate precipitation followed by alkalinity treatment (TW2 item 1; TW1; TW3 question) | Box F3 below; D6 acid-fate switch | — | — | Equivalent **only** to the "acid returned" case |
| F9 | Using metabolic CO₂ in shell (<10%, up to 37%, 45–61% in some clams; "reabsorb up to 30%") reduces CO₂ release (TW2 item 6; PER p.4 values; WAL p.896 10–30%) | P1 + P7 summed vs P1 with P7 respired to the water (E17a) | Never, in the external budget | The two vectors are identical | **Refuted as an offset** (PER p.12–13 App. B; ext:biomineralization §0.4). It changes isotopes and provenance only |
| F10 | Bivalve respiration is a net emission (life-cycle and organism budgets; PER p.7–8) **vs** respiration is irrelevant (MOO p.9–10) | Counterfactual respiration fraction f_resp (C7) | Net emission: the filtered OM would otherwise have been buried or exported (f_resp → 1). Irrelevant: it would have been respired within the boundary anyway (f_resp → 0) | — | **Unresolved; MA.** Neither side measured the counterfactual (HES p.1180 heterotroph framework; ext:ecosystem D5) |
| F11 | Biodeposition followed by OC burial makes reefs or farms sinks (FOD p.4–6; CHEN p.3–5; HE24; HE25 ③) **vs** only a small fraction is sequestered and the fate must be assessed locally (PER p.7) | OC burial with ε_bur, f_cf, f_alloc and decay (permanence); compared with ψ·net CaCO₃ | Additional, permanently buried OC ≥ ψ/(1 + β·r_TA) per mol net CaCO₃: 0.68 (TA-neutral), 0.60 (NO₃⁻-fuelled), 0.77 (NH₄⁺-fuelled) [C] over the horizon | Burial is below break-even, or not additional (f_cf → 1), or decays within the horizon | **Open; MA.** FOD's 0.3–2.7 Mg C ha⁻¹ yr⁻¹ is decadal accumulation including the TAZ, not burial. CHEN traps measure gross deposition. HE24 shows faster label transfer with mussels (≈3.4× [D]), but its RC/TC rise is explained by TC loss (ext:ecosystem B4 item 6). Burial efficiency is MISSING |
| F12 | Co-located producers take up calcification and respiration CO₂ ("coupled autotrophy"), so it never reaches the air (TW1 discussion; TW2 item 2; POM p.16–17 diel coupling) | Add P3/P4/P27 production; credit only if (a) production is additional and (b) its C stays out of the water | Production is CO₂-limited or rises *because of* the reef (e.g. nutrient regeneration), **and** the extra OC is sequestered | Production is nutrient-limited and unchanged, or the OC is respired within the horizon; then the net equals calcification alone | **Unsupported as a general offset.** PER p.7: production is rarely CO₂-limited, and if phytoplankton use bivalve CO₂ they do not take up the CO₂ they otherwise would. HES p.1185 [7] makes the same point. CHEN p.3 found higher NCP at moderate densities, but in fertilised, closed mesocosms |
| F13 | Denitrification and N excretion are indirect sinks (PER p.7 "need local verification"; PL03 p.299; TW1 §1.1.5) | N-species tracking (P8–P12); N-limitation coupling | External NO₃⁻ denitrified ≥ ψ/β = 0.81 mol per mol CaCO₃ relative to aerobic remineralisation [C], **and** the lost N does not reduce C fixation by more (≈6.6 mol C per mol N at Redfield; ext:ecosystem A6) | Denitrification is coupled to local nitrification of ammonified N (0 TA net, P11), or N loss suppresses production | **Open; rates MISSING.** Both effects must be computed (ext:ecosystem D5) |
| F14 | Leaving or returning shell to the sea dissolves it and offsets calcification CO₂ (PER p.7; TW2 item 7) **vs** dissolution only regenerates TA removed earlier (WAL p.896) | P2 with k_diss, f_diss and shell provenance; Ω dependence (MISSING) | Measured dissolution of shell formed **outside** the boundary (or whose formation CO₂ is already booked) that equilibrates in the water: −ψ per mol | The shell does not dissolve (Ω > 1, buried below the TAZ), or it is the reef's own shell (net ≈0 over the cycle) | **Open.** T23 saw no TA-regeneration signal in overlying water (T23 p.14; ext:tomasetti A7.12) although Ω_ar < 1 in 12 of 27 samples. Dissolution kinetics vs Ω are MISSING. PER's proposal is itself unverified (ext:bivalve_debate A7.3) |
| F15 | Subtidal and saltmarsh-fringing reefs are net sinks; intertidal sandflat reefs are sources (FOD p.1, p.6); this underpins the team's method (TW1 §1.0) | D2 preset; reef-level bootstrap; computed ψ; f_diss for cultch loss; f_cf; organic-C decay | P(F < 0) is high for subtidal and fringing reefs across plausible ψ, f_diss, f_cf and decay | Results cross zero once the uncertainties are included | **Mixed.** Printed intervals for both sink settings include 0 (FOD p.5). The t-CI of the mean excludes 0 for fringing only (−2.2 to −0.4) [C]. About 40% of the fringing sink is cultch-loss credit (ext:reef_carbon A3c); with no dissolution credit F is −0.90 (subtidal) and −0.74 (fringing) [D]. Natural reefs are slight sources over their lifetime (FOD p.6). ψ is fixed, not measured |
| F16 | Reef community calcification drives the observed TA, pH and Ω deficits (T23 p.1, p.10) **vs** the deficits are too large for local calcification at realistic currents, oxygen is inconsistent, and a site effect cannot be excluded (CRIT K2–K5) | Transit-time kernel ΔTA = 2G/(M·h·ρ)·L/u with distributions for u, h, L and m_s; three-tracer closure (E16f); food–TA coupling | Calcification explains the deficits if u ≲ 0.5 cm s⁻¹ or water is confined near the bed with h ≈ 1 m (giving tens of µmol kg⁻¹), and AOU is consistent | u ≥ 2 cm s⁻¹ with full mixing at h = 2 m gives 0.2–3.4 µmol kg⁻¹, and the O₂ mismatch persists | **Unresolved.** The critique's best defence still leaves a 2–4× gap (CRIT L194). Slack-water parcels give 16–40 µmol kg⁻¹ at the doubled rate (CRIT G4-1). Modelled currents of 0.2–6 cm s⁻¹ are not validated. The 02:30 sample fails on oxygen independently (CRIT K4) |
| F17 | Oyster farming is an mCDR hotspot; organic production sequesters 2.39× the shell C (CHEN p.1, p.5) | D3 preset; stock ledger (CIM) vs durable ledger; N-source switch; f* = ψ / (SOC_F / C_shell) | The durable ledger is negative after charging ψ × CaCO₃ and crediting only buried OC | f* is not met. f* = 37–60% of trap SOC must be buried permanently, using ψ 0.60–0.67 computed for Chen water at 420 µatm over 29.2–20.6 °C [C]; 43–63% with PER's ψ 0.71 ([D]; ext:bivalve_debate C6). Or the TA-budget gap reflects bottom TA/DIC input | **Overstated as framed.** The 2.39 includes shell in its numerator, and CIM is a stock change. Integrated FCO₂-C is only 35–40% of CIM. But the oyster treatments' influx relative to control was measured directly in closed systems (ext:bivalve_debate C7(f)) |
| F18 | Mussel farming is "definitively blue-carbon positive" (HE24 p.2); the 3M framework (HE25 p.1–2) | D10; full annual integration; a control site required | Annual incremental flux (farm − control) < 0 | Sampled seasons: +13.09, +41.40 and −0.15 mmol m⁻² d⁻¹, no winter, no control | **Not supported by its own data.** Critics cannot use the summer and autumn sources against farms either, because there was no control (ext:ecosystem B7) |
| F19 | Sediment chemoautotrophic C fixation adds a sink (HE25 ②; HE24 gene data) | Model it as internal recycling, capped by reductants from OM oxidation | Reductants come from outside the boundary (none shown) | Always otherwise | **Refuted as atmospheric removal** (ext:ecosystem B6, D1). Gene abundance is not a rate; R² is 0.06–0.07 (HE24 p.7) |
| F20 | No measured efflux over a reef means no CO₂ release (implicit on both sides) | Module 3 ledgers L3–L6 | τ_eq ≪ τ_res and the local flux is measured over the full equilibration | Release is realised downstream (τ_eq ≳ τ_res) | **Refuted as an inference.** Local flux can be ≪ ψ·G (HAL p.2, p.5). The same applies to claimed uptake |
| F21 | Elevated inorganic C in sediment cores beneath restored reefs counts as atmospheric CO₂ removal (the team's algorithm, TW2 opening) | D12 switch with a provenance option for that C: (a) shell formed on the reef: +ψ at formation, and burial forgoes the −ψ of dissolution; (b) imported or planted shell: 0 at placement, burial vs dissolution counterfactual; (c) avoided calcination or incineration (PER p.7): avoided emission, unquantified in the corpus; (d) authigenic carbonate from anaerobic alkalinity: P13 + P1 = (0, +1) per S, a source | The inorganic C comes from an **external** alkalinity source or an avoided-emission counterfactual that is documented and quantified separately from removal | It is shell formed within the project. FOD's own accounting books inorganic accumulation as a **source** (+0.6 per mol C; FOD p.3) | **No corpus source supports counting it as removal.** FOD, ZEE p.146, PER p.4 and WAL p.896 all treat it as a source or as storage. The neutral path is to quantify any avoided-emission counterfactual separately |
| F22 | Siting on shallow subtidal, fine-sediment, saltmarsh-fringe reefs yields sinks, following FOD (TW1 §1.0) | D2 and D12; P(F < 0) with site data | Site data show B_org ≥ ψ·B_inorg plus incremental terms, with P(F < 0) high | Site data cross zero or show net inorganic accumulation | **Untested extrapolation.** FOD's settings were sandy or mudflat with grain size unquantified (FOD p.5, p.7); the team's sites are clay (H3) |
| F23 | Only about 6% of the HCO₃⁻ pool is anthropogenic, so shell C is not atmospheric (PER p.4) | None needed: the vector is independent of provenance | — | — | The numbers reproduce ([C] 89.50% → 91.96%; +50.0% CO₂; +6.7% HCO₃⁻) but provenance is **not** the deciding argument (ext:bivalve_debate A7.2). The team (TW1) agrees that provenance is irrelevant. The vector and ψ decide (F1) |
| F24 | Bivalve farming is not a CO₂ sink (PER title; supplier email quoted in TW1) | Farm preset (D3) vs reef presets (D1, D2); ledgers | Σ durable ≥ 0 in every setting | Any setting robustly < 0 | Farms with harvest: shell and tissue are not sinks (PER p.7). Reefs: FOD is mixed, and PER counts FOD as finding "both" outcomes (PER p.4). **No reef study in the corpus measured air–sea flux** |
| F25 | Calcification makes every reef a CO₂ source (critics' overreach: gross calcification, 1:1, ignoring dissolution and burial) | Net calcification G − D; computed ψ; OC burial | FOD-style budgets with computed ψ remain positive in every setting | FOD subtidal and fringing means are negative on the authors' own accounting | **Overreach** (ext:reef_carbon A7.12; ext:chem_fundamentals cross-document table). The sign depends on setting and unmeasured terms |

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
| Internal physiology (CF pH regulation, CA, urease, H⁺ pumps, microbiome inside the shell cavity, metabolic CO₂) | **No.** The external vector stays (−2, −1) at steady state | — | Mass and charge balance (MAR p.14; PER p.12–13 App. B; ext:biomineralization §0) |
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
- Caveats: the samples are biased toward night and dawn and summer only, and attribution is disputed (CRIT K2–K5).

**6. What would support or refute the Minor Point at a real site.**
- **Supports:** full-year, flow-aware measurements show reef − counterfactual net vectors shallower than s, **and** an independently measured permanent offset stock or flux of at least the break-even size. Examples: dated OC burial below the TAZ, pyrite or AVS accumulation, N₂ flux on external nitrate.
- **Refutes:** net vectors at or above s, or no measured permanent offset.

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
  - its calcification protons are exported to the surrounding water by H⁺-ATPases or as CO₂ via carbonic anhydrase (MAR p.14 [j.1111]);
  - the internal pools could hold only seconds to hours of production (ext:biomineralization §0.5);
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
3. **"seacarb default (v3.3–3.4)":** Lueker 2000 inside its range (otherwise Millero 2010), Perez & Fraga 1987 KF inside its range (otherwise Dickson & Riley), Dickson 1990 KSO₄, Uppström 1974 boron, total scale. Reproduces PER and HOO [C].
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
| H2 | The FOD Fig. 3 caption says "95% CI", but the intervals equal about mean ± 2 SD of individual reefs. The t-CI of the mean from the printed s.e. is 4.2–10.0 (intertidal), −2.7 to +0.7 (subtidal), −2.2 to −0.4 (fringing). So "includes zero" holds for the printed intervals of both sink settings, but for the CI of the **mean** only for subtidal | Report the group mean ± s.e., the reef-level interval, and P(F < 0) (ext:reef_carbon A6) | FOD p.5 Fig. 3 caption (checked in the text file); ext:reef_carbon A3c; [C] |
| H3 | Team sites are clay or fine sediment (TW1 §1.0); FOD's settings are described as "sandy environments" (FOD p.5) and "mudflats" (FOD p.7), with grain size not quantified | Flag FOD-based presets as an extrapolation for clay sites | FOD p.5, p.7; TW1 §1.0 |
| H4 | T23 Redfield TA coefficients +18 / −14 vs correct +17 / −15 per 106 C | Use +17 / −15 (A1). Offer T23's values only as a documented legacy option | T23 p.5; ext:tomasetti A4 |
| H5 | CHEN uses +0.16 TA per C (nitrate) although it fertilised with NH₄Cl | N-source switch; default NH₄⁺ for D3 | CHEN p.6–7; ext:bivalve_debate C4 |
| H6 | FOD's carbon factor 0.111 (labelled as the C fraction of CaCO₃) times 0.95 understates inorganic C by 5–8% (stoichiometric 0.120) | Offer 0.1055, 0.111 and 0.114 | FOD p.3; ext:reef_carbon A4 |
| H7 | Zeebe's 0.03 is used (TW1 §1.1.4) as if it were the CO₂ released | Display the closed-system Δ[CO₂] and ψ side by side (E12) | ZEE p.146; TW1 |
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
| H24 | FOD global estimate: 4.51 × 10⁸ Mg C converts to 16.53 × 10⁸ Mg CO₂, not the printed 16.88 × 10⁸; break-even dissolution is 40–49%, not ">50%"; asymmetric use of upper CI vs mean | Use derived values (E18) | ext:reef_carbon A3c, A7.9 |
| H25 | PER minor points: 71 (text) vs 70 (Table A1) µmol kg⁻¹ dissolution uptake; "TA-to-DIC ratio" wording; xCO₂ → pCO₂ conversion unstated | Tolerance in E5 | ext:bivalve_debate A4 |
| H26 | CRIT minor arithmetic: 84% vs 83.5% depletion; "13% depletion → 1–11 µmol kg⁻¹" not reproducible (0.7–20 [D]); event-mean order in G5a-4 | Use the extractor-checked values (E16) | ext:critique §7 |
| H27 | "Millero 2010" means two things: the CO2SYS / PyCO2SYS SWS-fit implementation vs seacarb's native total-scale fit (up to 0.006 pH and 1.7% pCO₂ apart at Shinnecock) | Presets 1 and 2 in G2 | ext:critique §5 |
| H28 | Zeebe's sidebar constants (Mojica Prieto & Millero) do not reproduce his own worked examples as well as Lueker or Millero 2010 do: for V2, mp2 gives pCO₂ 286.8 vs 280 printed, against 280.3 with Lueker [C] | Validate V2–V7 with Lueker or Millero 2010; use mp2 only for V1 | [C] E11 |
| H29 | T23 internal issues: Table S1 SR2 CI excludes its median; the text swaps the SR2 and QR minima; "mortality" means survival; Fig. S2 size range is inconsistent with the stated sample; "exponential" should be power law; Table 1 QR height is the October value; Table 2 QR growth ≠ Fig. 1 | Data-quality flags in the D1 preset | ext:tomasetti A7.6, B7; CRIT K10 |
| H30 | CHEN Table 1 ratios recompute from means except two cells (1.09 vs 1.13; 1.62 vs 1.64), suggesting per-replicate averaging | Tolerance ±0.02 on E20 | ext:bivalve_debate C3 |

### H-B. Gaps: inputs MISSING from the corpus (the simulator must take these as user inputs)

1. **Gas exchange.** Wanninkhof (2014) k(U₁₀, Sc) coefficients and the CO₂ Schmidt-number polynomial; site wind records; O₂ solubility formulation (the critique checked against Garcia & Gordon 1992, not stated in the corpus); chemical-enhancement treatment at pH ≳ 10.
2. **Shinnecock hydrodynamics.** Residence time over the reef and in the bay; validated currents (the team's SFINCS model is a candidate source); per-site depths.
3. **Seasonal water chemistry.** Annual T and S cycles; any non-summer TA/DIC; nutrients (NH₄⁺, NO₃⁻, PO₄, Si) at all presets.
4. **Oyster physiology.** NH₄⁺ excretion (O:N); biodeposition rate and biodeposit C content for *C. virginica* reefs; adult mortality; calcification as a function of Ω, T and size (WAL cites a constant only).
5. **Sediment.** Burial efficiency; remineralisation pathway split; denitrification and sulfate-reduction rates; pyrite and FeS burial fractions; OC decay below the TAZ; counterfactual burial f_cf.
6. **Shell.** Dissolution kinetics vs Ω, pH and T (Waldbusser et al. 2011a is not in the folder); dissolution vs export split; planted-shell mass and mineralogy at Shinnecock and team sites.
7. **Macroalgae.** NPP, C:N:P and fate (T23 cites Atkinson & Smith 1983 without values).
8. **Constants for special phases.** ACC and brucite Ksp.
9. **Supplementary material not in the folder.**
   - FOD ESM table S1 and Dryad doi:10.5061/dryad.7nd95 (per-reef exact values; densities).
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
