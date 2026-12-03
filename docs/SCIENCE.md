# Science and references

Companion to the **Science & references** tab of the Water Chemistry Simulator. It sets out the equations the code
solves, the constants it can use, the process stoichiometry, the air–sea bookkeeping, the reef-model concepts, the
claims on both sides of the "are oyster reefs or bivalves a net CO₂ sink?" question, the conflicts found in the
literature, and every source.

**How this file relates to the app.** The tables here were written by hand. Every *computed* number in them was
produced by this project's own code (engine, process registry, models) on 2 December 2026, with the Science-tab
defaults listed in §0. The tab recomputes all of them live, so if the engine, the registry or the settings change, the
tab is authoritative and this file may lag. Literature values are quoted with document and page; keys such as `T23
p.11` are listed in §7. The literature synthesis behind this file is `docs/SCIENCE_SYNTHESIS.md` (section keys A–H
below refer to it); the reef model is specified in `docs/REEF_MODEL.md`.

---

## 0. How to read this

- **Neutral by design.** The simulator tests claims on both sides. Where a statement or an error favours one side,
  that is said, and overreach is flagged on both sides (§5).
- **Sign convention.** Every air–sea flux and atmospheric ledger: **positive = CO₂ into the water** (uptake from the
  atmosphere). Sources that use another sign are converted and labelled. Two labelled exceptions: Fodrie et al.'s F
  keeps its own sign (+ = source), and the Process lab shows committed exchange as F_out = ΔDIC − β·ΔTA (+ = to the
  air, the synthesis' form). In the app convention calcification is −ψ (a release) and dissolution +ψ (an uptake).
- **Stock versus removal.** Carbon in shell, buried organic matter or harvested tissue is a *stock*. It is reported in
  its own ledger (L1) and is never counted as removal from the atmosphere by itself.
- **Defaults behind the computed numbers in this file:** constants as documented by each source (§1.5); air pCO₂
  fixed at 420 µatm (the synthesis illustration value, C1); equilibration water = Shinnecock control mean (§1.5); box
  depth h = 2 m (T23 p.3); gas-transfer velocity k = 2 and 5 cm h⁻¹ (the critique's placeholder, CRIT G5b-5; k is
  MISSING in the corpus); residence time τ_res = 8.45 d (Zhangzidao analogue, CHEN p.6; MISSING for Shinnecock);
  accounting horizon 365 d, pulse G = 1 mol CaCO₃ m⁻², receiving-water depth 2 m (illustrations, [A]).
- **Tags** (synthesis §0.2): [P] printed in the source; [F] read from a figure; [D] derived by an extractor from
  printed numbers; [C] computed in the synthesis with seacarb (this project recomputes such values with its engine);
  [S] standard stoichiometry; [A] assumption; **MISSING** = no source in the corpus, must be an explicit user input.
  Evidence status: **WS** well supported, **SS** single study or analogue, **MA** missing.

---

## 1. Carbonate system

### 1.1 What the engine solves (`src/engine`)

**Total alkalinity** (Dickson 1981; NH₃ and HS⁻ included as in CO2SYS v1.21 and PyCO2SYS):

TA = [HCO₃⁻] + 2[CO₃²⁻] + [B(OH)₄⁻] + [OH⁻] + [HPO₄²⁻] + 2[PO₄³⁻] − [H₃PO₄] + [H₃SiO₄⁻] + [NH₃] + [HS⁻] − [H⁺]_F − [HSO₄⁻] − [HF]

**DIC and speciation** (h = [H⁺] on the scale of the constants, D = h² + K₁h + K₁K₂):

DIC = [CO₂*] + [HCO₃⁻] + [CO₃²⁻]; [CO₂*] = DIC·h²/D; [HCO₃⁻] = DIC·K₁h/D; [CO₃²⁻] = DIC·K₁K₂/D.

All concentrations are per kg of seawater, so TA and DIC mix linearly by mass (ZEE p.143 [3]).

**Gas phase.** [CO₂*] = K₀·fCO₂ with K₀ of Weiss (1974), not pressure-corrected; fCO₂ = pCO₂·exp[(B + 2δ)·P/(RT)]
at 1 atm total pressure (Weiss 1974); xCO₂ = pCO₂/(P_atm − pH₂O) with the vapour pressure of Weiss & Price (1980).
pCO₂, fCO₂ and xCO₂ are different quantities and are kept separate (ZEE p.143; synthesis §0.3).

**pH scales.** [H⁺]_T = [H⁺]_F(1 + S_T/K_S); [H⁺]_SWS = [H⁺]_F(1 + S_T/K_S + F_T/K_F); pH_NBS = pH_SWS − log₁₀ f_H
(f_H of Takahashi et al. 1982, approximate in seawater). The total scale was defined by Hansson (1973b); the
relations are set out by Dickson (1984). Values on different scales are never differenced.

**Saturation state.** Ω = [Ca²⁺][CO₃²⁻]/K*sp (Mucci 1983, with pressure correction); [Ca²⁺] from salinity (Riley &
Tongudai 1967) unless overridden. Adult oyster shell is calcite, larval shell aragonite (MAR p.6–7, p.11).

**Solver.** Any two of TA, DIC, pH, pCO₂ or fCO₂ fix the system. TA(pH) at fixed DIC (or fixed CO₂*) increases
strictly with pH, so there is one root, found by Newton's method in pH with a sign-change bracket and a bisection
fallback, converged at |ΔpH| < 10⁻¹² (`PH_TOLERANCE`); impossible inputs raise an error. Initial value after
Munhoven (2013). Constants are evaluated at 1 atm on their published scale, converted to the seawater scale,
pressure-corrected (Millero 1995; K_S and K_F on the free scale) and converted to the requested scale, in the order
of CO2SYS and PyCO2SYS 1.8.3.4. Gas constant R = 83.14462618 cm³ bar K⁻¹ mol⁻¹ (CODATA 2018). Agreement with
PyCO2SYS and seacarb: `docs/VALIDATION.md`.

### 1.2 Constant options and validity ranges

From `src/ui/settings/optionInfo.ts` (descriptions) and `src/engine/validity.ts` (`K1K2_VALIDITY`, the same table that
drives the warnings). The tab reads both tables directly.

| K₁, K₂ option | PyCO2SYS | Valid T (°C) | Valid S | Note |
|---|---|---|---|---|
| Roy et al. (1993) | 1 | 0 to 45 | 5 to 45 | total scale; artificial seawater |
| Goyet & Poisson (1989) | 2 | −1 to 40 | 10 to 50 | seawater scale; artificial seawater |
| Hansson (1973), refit by Dickson & Millero (1987) | 3 | 2 to 35 | 20 to 40 | seawater scale |
| Mehrbach et al. (1973), refit by Dickson & Millero (1987) | 4 | 2 to 35 | 20 to 40 | seawater scale |
| Hansson + Mehrbach, combined refit (Dickson & Millero 1987) | 5 | 2 to 35 | 20 to 40 | seawater scale |
| Millero (1979), freshwater | 8 | 0 to 50 | 0 | pure water only |
| Cai & Wang (1998) | 9 | 0.2 to 30 | 0 to 40 | NBS scale; estuarine |
| Lueker et al. (2000) | 10 | 2 to 35 | 19 to 43 | total scale; Mehrbach data refit |
| Mojica Prieto & Millero (2002) | 11 | 0 to 45 | 5 to 42 | seawater scale |
| Millero et al. (2002) | 12 | −1.6 to 35 | 34 to 37 | seawater scale; field data |
| Millero et al. (2006) | 13 | 0 to 50 | 1 to 50 | seawater scale |
| Millero (2010) | 14 | 0 to 50 | 1 to 50 | seawater scale; estuarine |
| Waters, Millero & Woosley (2014) | 15 | 0 to 50 | 1 to 50 | update of Millero (2010) |
| Sulpis et al. (2020) | 16 | −1.67 to 31.8 | 30.73 to 37.57 | total scale; field data |
| Schockman & Byrne (2021) | 17 | 15 to 35 | 19.6 to 41 | K₂ only, with Waters et al. K₁ |
| Papadimitriou et al. (2018) | 18 | −6 to 25 | 33 to 100 | sea-ice brines |
| Millero (2010) as seacarb `m10` | — | 0 to 50 | 1 to 50 | seacarb's own fits |
| Waters et al. (2014) as seacarb `w14` | — | 0 to 50 | 1 to 50 | seacarb's own fits |
| seacarb default (`k1k2 = 'x'`) | — | resolved | resolved | Lueker for 2–35 °C and S 19–43, else Waters (2014) |

Other options: **K_S** Dickson (1990) (0–45 °C, S 5–45), Khoo et al. (1977) (5–40 °C, S 20–45), Waters & Millero
(2013); **K_F** Dickson & Riley (1979), Perez & Fraga (1987) (9–33 °C, S 10–40), and the seacarb switch between them;
**total boron** Uppström (1974), Lee et al. (2010), Kuliński et al. (2018, Baltic); **pH scale** total, seawater,
free, NBS. The engine also checks K_B (Dickson 1990b, 0–45 °C, S 5–45), K_W (Millero 1995), K₀ (Weiss 1974),
Mucci (1983) (5–40 °C, S 5–44), the vapour pressure (Weiss & Price 1980) and, when nutrients are given, the nutrient
constants. The tab has a live validity probe for any T, S and P with the constants chosen in Settings. Named sets
(`src/engine/presets.ts`) include the seacarb defaults, CO2SYS/PyCO2SYS defaults, open-ocean and estuarine sets, and
two "as Tomasetti et al. (2023)" sets (CO2SYS-style and seacarb `m10`), which differ as described in synthesis H27.

### 1.3 Formulations that are not options

| Quantity | Formulation (from the engine source) | Reference |
|---|---|---|
| K₀ | eq. 12, Table I coefficients; not pressure-corrected | Weiss 1974 |
| Fugacity factor | eqs. 5–9 (B, δ) at 1 atm; (1 − xCO₂)² neglected | Weiss 1974 |
| Water vapour pressure | eq. 10 | Weiss & Price 1980 |
| K_B | eq. 23, total scale | Dickson 1990b |
| K_W | seawater; pure water for the freshwater option | Millero 1995; Millero 1979 |
| K_P1–3, K_Si | | Yao & Millero 1995 |
| K_NH4 | eq. 18, total scale | Clegg & Whitfield 1995 |
| K_H2S | treated as total scale (CO2SYS v1.21 convention) | Millero et al. 1988; Yao & Millero 1995 |
| K*sp calcite, aragonite | pressure correction via Ingle (1975), Millero (1979, 1995) | Mucci 1983 |
| Total Ca, SO₄, F | proportional to salinity | Riley & Tongudai 1967; Morris & Riley 1966; Riley 1965 |
| Pressure corrections | Table 9, eqs. 90–92 with CO2SYS typo corrections; Millero (1983) for H₂S and freshwater | Millero 1995 |
| Ionic strength; per-kg conversion | I = 19.924 S/(1000 − 1.005 S); × (1 − 0.001005 S) | DOE 1994 |
| Density | EOS-80 at 1 atm, t68 = 1.00024 t90 | Millero & Poisson 1981; Fofonoff & Millard 1983 |
| Buffer factors | exact implicit differentiation of the full TA equation | Egleston et al. 2010; Humphreys et al. 2018 |
| Uncertainty | first-order propagation | Orr et al. 2018 |
| O₂ solubility (box models) | fit to Benson & Krause (1984) data | Garcia & Gordon 1992 |
| Schmidt numbers (box models) | Table 1, linear in S between fresh and sea water | Wanninkhof 2014; Borges et al. 2004 |

### 1.4 Buffer factors and ψ

- Revelle factor RF = (∂ ln pCO₂/∂ ln DIC) at constant TA (Revelle & Suess 1957).
- Egleston et al. (2010): γ_DIC = (∂ ln[CO₂*]/∂DIC)⁻¹, β_DIC = (∂ ln[H⁺]/∂DIC)⁻¹, ω_DIC = (∂ ln Ω/∂DIC)⁻¹ at
  constant TA, and the same for TA at constant DIC (exact differentiation includes the corrections of Álvarez et al.
  2014 and Orr et al. 2018).
- Isocapnic quotient Q = (∂TA/∂DIC) at constant pCO₂ (Humphreys et al. 2018) = **s**, the slope of a pCO₂ isoline in
  TA–DIC space. **β = 1/Q = (∂DIC/∂TA) at constant pCO₂** (not Egleston's β_DIC).
- **ψ = 2β − 1 = 2/Q − 1** (Frankignoulle et al. 1994): mol CO₂ released to the air per mol CaCO₃ precipitated once
  the water returns to its initial pCO₂.
- **Committed exchange of any vector** (linear, synthesis A2): **uptake = β·ΔTA − ΔDIC** (+ = into the water). For
  precipitation (−2, −1) this is −ψ, a release of ψ. β must be evaluated where the water re-equilibrates (air pCO₂,
  equilibration temperature), not at the in-situ state; for steps of ≥ 100 µmol kg⁻¹ re-solve the system.
- Two different numbers describe calcification: the **closed-system rise of CO₂*** before any gas exchange (Zeebe's
  ≈0.03 mol per mol, ZEE p.146) and **ψ**. They answer different questions (claim F3).

### 1.5 Reference waters

Each reference water lists its source, the constants used, and the inputs the source does not give (**MISSING**).

- **Shinnecock Bay shared control (SC), summer 2021 mean.** Synthesis D1, B4; mean of the 9 SC rows of Tomasetti et
  al. 2023 Table 5 (T23 p.11): TA 2098.2 µmol kg⁻¹, DIC 2010.1, S 28.80, T 25.30 °C [D]. Constants: Millero (2010) as
  in CO2SYS, Dickson (1990) KSO₄, Lee et al. (2010) boron (T23 p.4); KF Dickson & Riley (1979) inferred (synthesis G2).
  MISSING: nutrients (not measured; 0 used); KF and Ksp not stated by the authors; no winter or spring chemistry (the
  5–20 °C states are hypothetical equilibration temperatures). Printed: every SC sample had pCO₂ 445–2403 µatm.
- **Pernet et al. (2025) App. A water.** Synthesis D4; PER p.12. 15 °C, S 35, TA 2300, DIC 2080. Constants not stated
  (seacarb 3.3.3 cited): Lueker et al. (2000) with Perez & Fraga (1987), which is what seacarb's defaults resolve to here
  and reproduces Table A1 (E5). Nutrients not given. Printed ψ = 0.71 for a 100 µmol kg⁻¹ step [P].
- **Western Channel L4 annual mean** (Hooper et al. 2025). Synthesis D5; HOO p.4 Table 1. 12.53 °C, S 35.03, TA 2325.17,
  DIC 2095.78. Constants not stated (seacarb 3.3.0 cited): same set as Pernet (reproduces E7). Nutrients not given.
- **Zeebe (2012) reference states.** Synthesis D8; ZEE p.145 [5] (Fig. 1 origin: TA 2350, DIC 2050) and p.146 [6]
  (DIC 2000, pH_T 8.2), both 15 °C, S 35. Constants not stated: Lueker reproduces the worked examples best (H28).
- **Chen et al. (2025) Bohai Bay mesocosm water.** Synthesis D3; CHEN p.2 (TA 2750 ± 27, DIC 2455 ± 19 [P]); T and S
  read from Fig. 1A [F]. No constants reported (seacarb defaults used). MISSING: nutrients (NH₄Cl and KH₂PO₄ added after
  each sampling, CHEN p.6); the measured pH is on an NBS-type electrode scale (E26); S varied 29.0–30.7 (29.0 used).
- **Illustrative estuarine water** (synthesis B3, B4, E24 [A]): TA 2100, S 29, 25 °C. Not a measured water.

**Computed values** (engine, constants as documented, air pCO₂ 420 µatm; DIC in µmol kg⁻¹; "ψ 100" = ψ for a
100 µmol kg⁻¹ precipitation step re-equilibrated at the starting pCO₂; "closed" = CO₂* rise per mol CaCO₃ before gas
exchange):

| State | T °C | S | TA | DIC | pCO₂ µatm | pH_T | RF | s = Q | β | ψ | ψ 100 | closed | Ω_ar | Ω_cal |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SC mean, air, 25.30 °C | 25.30 | 28.80 | 2098.2 | 1870.4 | 420.0 | 8.0160 | 10.67 | 1.194 | 0.838 | **0.676** | 0.683 | 0.0470 | 2.71 | 4.18 |
| SC mean, air, 20 °C | 20.00 | 28.80 | 2098.2 | 1905.8 | 420.0 | 8.0170 | 11.77 | 1.166 | 0.858 | **0.716** | 0.723 | 0.0620 | 2.25 | 3.52 |
| SC mean, air, 15 °C | 15.00 | 28.80 | 2098.2 | 1937.3 | 420.0 | 8.0153 | 12.99 | 1.141 | 0.876 | **0.752** | 0.759 | 0.0819 | 1.88 | 2.97 |
| SC mean, air, 5 °C | 5.00 | 28.80 | 2098.2 | 1995.0 | 420.0 | 8.0037 | 15.94 | 1.099 | 0.910 | **0.819** | 0.824 | 0.1481 | 1.28 | 2.05 |
| SC mean as sampled (in situ) | 25.30 | 28.80 | 2098.2 | 2010.1 | 1061.8 | 7.6626 | 15.56 | 1.096 | 0.913 | **0.825** | 0.830 | 0.1967 | 1.35 | 2.07 |
| Pernet App. A | 15.00 | 35.00 | 2300.0 | 2080.0 | 397.3 | 8.0491 | 11.49 | 1.171 | 0.854 | **0.708** | 0.714 | 0.0580 | 2.43 | 3.78 |
| Hooper L4 | 12.53 | 35.03 | 2325.2 | 2095.8 | 347.3 | 8.1026 | 11.36 | 1.175 | 0.851 | **0.702** | 0.708 | 0.0532 | 2.50 | 3.91 |
| Zeebe Fig. 1 origin | 15.00 | 35.00 | 2350.0 | 2050.0 | 274.7 | 8.1913 | 9.86 | 1.222 | 0.818 | **0.637** | 0.643 | 0.0314 | 3.23 | 5.03 |
| Zeebe p.146 state | 15.00 | 35.00 | 2300.6 | 2000.0 | 262.1 | 8.2000 | 9.72 | 1.226 | 0.816 | **0.631** | 0.638 | 0.0300 | 3.21 | 5.00 |
| Chen initial water | 25.90 | 29.00 | 2750.0 | 2455.0 | 518.9 | 8.0381 | 11.01 | 1.197 | 0.835 | **0.670** | 0.676 | 0.0445 | 3.83 | 5.88 |
| Chen TA, air, 20.6 °C | 20.60 | 29.00 | 2750.0 | 2456.3 | 420.0 | 8.1166 | 11.14 | 1.195 | 0.837 | **0.673** | 0.679 | 0.0421 | 3.68 | 5.74 |
| Chen TA, air, 25.9 °C | 25.90 | 29.00 | 2750.0 | 2406.4 | 420.0 | 8.1139 | 10.15 | 1.227 | 0.815 | **0.630** | 0.636 | 0.0319 | 4.39 | 6.75 |
| Chen TA, air, 29.2 °C | 29.20 | 29.00 | 2750.0 | 2374.0 | 420.0 | 8.1108 | 9.63 | 1.247 | 0.802 | **0.603** | 0.609 | 0.0271 | 4.89 | 7.43 |
| Illustrative, 280 µatm | 25.00 | 29.00 | 2100.0 | 1801.5 | 280.0 | 8.1586 | 9.27 | 1.248 | 0.801 | **0.602** | 0.610 | 0.0253 | 3.48 | 5.37 |
| Illustrative, 400 µatm | 25.00 | 29.00 | 2100.0 | 1867.7 | 400.0 | 8.0318 | 10.61 | 1.197 | 0.835 | **0.670** | 0.678 | 0.0445 | 2.78 | 4.28 |
| Illustrative, air | 25.00 | 29.00 | 2100.0 | 1876.2 | 420.0 | 8.0141 | 10.82 | 1.191 | 0.840 | **0.679** | 0.687 | 0.0480 | 2.69 | 4.14 |
| Illustrative, 1000 µatm | 25.00 | 29.00 | 2100.0 | 2006.6 | 1000.0 | 7.6838 | 15.45 | 1.099 | 0.910 | **0.820** | 0.825 | 0.1843 | 1.40 | 2.15 |
| Illustrative, 2000 µatm | 25.00 | 29.00 | 2100.0 | 2091.0 | 2000.0 | 7.4037 | 17.58 | 1.055 | 0.948 | **0.897** | 0.900 | 0.4401 | 0.77 | 1.19 |

These agree with the independent seacarb values of the synthesis (B3, B4, E5, E12–E14, E24, E26) to the decimals
printed there; `tests/ui.science.facts.test.ts` checks them. Egleston factors (mmol kg⁻¹; γ_DIC, β_DIC, ω_DIC,
γ_Alk, β_Alk, ω_Alk): SC mean at air 0.175, 0.209, −0.259, −0.209, −0.226, 0.246; Pernet 0.181, 0.212, −0.256,
−0.212, −0.227, 0.244; L4 0.185, 0.217, −0.263, −0.217, −0.232, 0.250 (matching synthesis E14).

**Tomasetti Table 5, all 27 samples** (same constants): ψ in situ 0.674–0.926 (mean 0.830); the same waters
re-equilibrated at 420 µatm 0.656–0.714. Ω_aragonite < 1 in 12 of 27 samples, Ω_calcite < 1 in 4. In-situ ψ of
high-pCO₂ night and dawn water is larger than the ψ that applies when the water re-equilibrates with the air (H8).

---

## 2. Process stoichiometry

### 2.1 Conservative alkalinity rule (synthesis A0)

Changes in TA follow the explicit conservative expression (Wolf-Gladrow et al. 2007; cited by T23 p.13 and PER ref.
102):

**ΔTA = 2ΔCa²⁺ + ΔNH₄ᵀ − ΔNO₃⁻ − ΔPO₄ᵀ − 2ΔSO₄ᵀ** (+ ΔNa⁺ − ΔCl⁻ for added base or acid).

Total sulfide and DIC do not appear (the engine still counts HS⁻ in Dickson TA at the current pH). Every one of the
23 registry processes satisfies the rule exactly (residual < 10⁻¹⁵ per unit extent, checked live in the tab and in
`tests/ui.science.logic.test.ts`). ΔSi is 0 for every process: silicic acid is a zero-level species.

Two printed coefficients are corrected: Tomasetti et al. printed +18 and −14 TA per 106 C for production on nitrate
and on ammonium; counting the phosphate taken up gives **+17 and −15** (T23 p.5; H4). Chen et al. applied the
nitrate coefficient although they added only NH₄Cl (CHEN p.6–7; H5).

### 2.2 Registry vectors (`src/processes/registry.ts`, default parameters, per unit of extent)

Organic matter is Redfield (CH₂O)₁₀₆(NH₃)₁₆(H₃PO₄) unless stated. Committed uptake is the linear committed exchange
at the Shinnecock equilibration state (β = 0.8378; + = into the water).

| Process | Per | ΔTA | ΔDIC | ΔNO₃⁻ | ΔNH₄ᵀ | ΔPO₄ᵀ | ΔO₂ | ΔCa | ΔSO₄ | ΔH₂S | Committed uptake |
|---|---|---|---|---|---|---|---|---|---|---|---|
| CaCO₃ precipitation | mol CaCO₃ | −2 | −1 | 0 | 0 | 0 | 0 | −1 | 0 | 0 | −0.676 |
| CaCO₃ dissolution | mol CaCO₃ | +2 | +1 | 0 | 0 | 0 | 0 | +1 | 0 | 0 | +0.676 |
| Photosynthesis on nitrate | mol C | +0.1604 | −1 | −0.1509 | 0 | −0.00943 | +1.302 | 0 | 0 | 0 | +1.134 |
| Photosynthesis on ammonium | mol C | −0.1415 | −1 | 0 | −0.1509 | −0.00943 | +1 | 0 | 0 | 0 | +0.881 |
| Aerobic respiration to NH₄⁺ | mol C | +0.1415 | +1 | 0 | +0.1509 | +0.00943 | −1 | 0 | 0 | 0 | −0.881 |
| Aerobic respiration + nitrification | mol C | −0.1604 | +1 | +0.1509 | 0 | +0.00943 | −1.302 | 0 | 0 | 0 | −1.134 |
| Bivalve respiration with NH₄⁺ excretion (RQ 0.85, O:N 20 [A]) | mol C | +0.1176 | +1 | 0 | +0.1176 | 0 | −1.176 | 0 | 0 | 0 | −0.901 |
| Ammonification / NH₄⁺ excretion | mol N | +1 | 0 | 0 | +1 | 0 | 0 | 0 | 0 | 0 | +0.838 |
| Nitrification | mol N | −2 | 0 | +1 | −1 | 0 | −2 | 0 | 0 | 0 | −1.676 |
| Denitrification (Redfield) | mol C | +0.9415 | +1 | −0.8 | +0.1509 | +0.00943 | 0 | 0 | 0 | 0 | −0.211 |
| DNRA (Redfield) | mol C | +1.1415 | +1 | −0.5 | +0.6509 | +0.00943 | 0 | 0 | 0 | 0 | −0.044 |
| Urea hydrolysis | mol urea | +2 | +1 | 0 | +2 | 0 | 0 | 0 | 0 | 0 | +0.676 |
| Sulfate reduction, sulfide dissolved (Redfield) | mol C | +1.1415 | +1 | 0 | +0.1509 | +0.00943 | 0 | 0 | −0.5 | +0.5 | −0.044 |
| Sulfide oxidation | mol S | −2 | 0 | 0 | 0 | 0 | −2 | 0 | +1 | −1 | −1.676 |
| Sulfate reduction + pyrite burial (Redfield) | mol C | +1.2082 | +1 | 0 | +0.1509 | +0.00943 | 0 | 0 | −0.5333 | 0 | +0.012 |
| Sulfate reduction + FeS burial (Redfield) | mol C | +1.0304 | +1 | 0 | +0.1509 | +0.00943 | 0 | 0 | −0.4444 | 0 | −0.137 |
| Re-oxidation of buried FeS₂ (default) or FeS | mol S | −2 | 0 | 0 | 0 | 0 | −1.875 (FeS₂; −2.25 FeS) | 0 | +1 | 0 | −1.676 |
| Air–sea CO₂ exchange | mol CO₂ in | 0 | +1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | (is itself exchange) |
| NaOH addition | mol NaOH | +1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | +0.838 |
| Ca(OH)₂ addition | mol Ca(OH)₂ | +2 | 0 | 0 | 0 | 0 | 0 | +1 | 0 | 0 | +1.676 |
| HCl addition | mol HCl | −1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | −0.838 |
| Electrochemical DIC removal | mol CO₂ | 0 | −1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | +1.000 |
| Base-assisted precipitation (2 OH⁻, acid not returned) | mol CaCO₃ | 0 | −1 | 0 | 0 | 0 | 0 | −1 | 0 | 0 | +1.000 |

Anaerobic pathways still release CO₂ in absolute terms because they oxidise organic carbon; their benefit exists only
relative to aerobic remineralisation of the same organic matter: +2β per S buried as pyrite and +β per external
nitrate denitrified (synthesis A2). The benefit lasts only while the sulfide stays buried: re-oxidation of re-exposed
FeS₂ or FeS (−2 TA, +1 SO₄²⁻, 0 DIC per S) reverses the TA gain but not the respired DIC, so burial followed by
re-oxidation leaves the vector of aerobic respiration (synthesis A1 P15, P16). A negative extent on a burial pathway
is the reverse reaction (it re-forms the organic matter), not re-exposure. The balanced reactions, literature forms (machine-checked for element, charge
and electron balance in `tests/processes.stoichiometry.test.ts`), parameters, notes and references of each process
are shown in the tab.

### 2.3 Synthesis A1 rows recomputed on their own basis

| Row | Basis | ΔTA | ΔDIC | other | Committed uptake |
|---|---|---|---|---|---|
| P1 precipitation | mol CaCO₃ | −2 | −1 | ΔCa −1 | −0.676 |
| P2 dissolution | mol CaCO₃ | +2 | +1 | ΔCa +1 | +0.676 |
| P3 production on NO₃⁻ | 106 mol C | +17 | −106 | NO₃ −16, PO₄ −1, O₂ +138 | +120.2 |
| P4 production on NH₄⁺ | 106 mol C | −15 | −106 | NH₄ −16, PO₄ −1, O₂ +106 | +93.4 |
| P5 respiration → NH₄⁺ | 106 mol C | +15 | +106 | | −93.4 |
| P6 respiration + nitrification | 106 mol C | −17 | +106 | | −120.2 |
| P7 C-only production | mol C | 0 | −1 | O₂ +1 | +1.000 |
| P8, P17 ammonification / excretion | mol N | +1 | 0 | NH₄ +1 | +0.838 |
| P9 nitrification | mol N | −2 | 0 | O₂ −2 | −1.676 |
| P10 denitrification (CH₂O) | mol NO₃⁻ | +1 | +1.25 | | −0.412 |
| P10b denitrification (Redfield) | 106 mol C | +99.8 | +106 | NO₃ −84.8, NH₄ +16 | −22.4 |
| P12 DNRA (CH₂O) | mol NO₃⁻ | +2 | +2 | NH₄ +1 | −0.324 |
| P13 sulfate reduction, sulfide kept | mol SO₄²⁻ | +2 | +2 | H₂S +1 | −0.324 |
| P14 sulfide oxidation | mol S | −2 | 0 | O₂ −2 | −1.676 |
| P15 SR + pyrite burial | mol S buried | +2 | +1.875 | | −0.199 |
| P16 SR + FeS burial | mol S buried | +2 | +2.25 | | −0.574 |
| P18 urea hydrolysis | mol urea | +2 | +1 | NH₄ +2 | +0.676 |
| P19 air–sea exchange | mol CO₂ | 0 | +1 | | (exchange) |
| P20 OH⁻ addition | mol OH⁻ | +1 | 0 | | +0.838 |
| P21 DIC removal | mol C | 0 | −1 | | +1.000 |
| P22 base-assisted precipitation | mol CaCO₃ | 0 | −1 | ΔCa −1 | +1.000 |

P11 (coupled nitrification–denitrification), P23 (brucite), P24–P26 (mixing, dilution, temperature), P27 (macroalgae:
production with the Atkinson & Smith 550:30:1 composition) and P28 (burial: no water vector) are not single registry
processes. The organic-N chain ammonification → nitrification → denitrification nets 0 TA per N; a TA gain needs
nitrate from outside the boundary (P11).

### 2.4 Information only: never moves a state on the TA–DIC chart

Carbonic anhydrase (MAR p.14–15; MOO p.8); the proton routes out of the calcifying fluid (MAR p.14 [j.1111]:
H⁺-ATPases moving protons into mantle cells; carbonic anhydrase converting HCO₃⁻ to CO₂, which diffuses into the
medium or into mantle tissue; NH₃ neutralisation), which are internal steps: at steady state the acid leaves the
animal (a mass-balance inference, synthesis F6; Marin does not state it); the share of metabolic carbon in shell (typically < 10 %, up to 37 %, 45–61 % in clams after
multigenerational acidification, PER p.4; 10–30 %, WAL p.896), which changes provenance and isotopes but not the
external vector (PER p.12–13 App. B); phosphate adsorption on CaCO₃ (POM p.9–10). The external vector of calcification
is (−2, −1) per mol CaCO₃ whatever the internal pathway.

---

## 3. Air–sea exchange and equilibration (synthesis B1–B6)

### 3.1 Flux equation and sign

**F = k · K₀ · ρ · (fCO₂,air − fCO₂,water)**, F > 0 = CO₂ into the water. With k in m d⁻¹ (1 cm h⁻¹ = 0.24 m d⁻¹),
K₀ in mol kg⁻¹ atm⁻¹, ρ in kg m⁻³ and fCO₂ in µatm, F is 10⁻³ × k·ρ·K₀·ΔfCO₂ mmol m⁻² d⁻¹
(`src/processes/airsea.ts`). Other signs in the sources: the synthesis writes F_out > 0 for release; Chen et al. use
negative = invasion; He et al. (2024) use + = sea-to-air.

Unit check (synthesis B1, E22; arbitrary inputs k = 10 cm h⁻¹, K₀ = 0.03, ΔpCO₂ = 100 µatm, ρ = 1025): SI form
**7.38** mmol m⁻² d⁻¹; conventional form 0.24·k·K₀·ΔpCO₂ = **7.20** (ρ = 1000 implied); He et al. (2024) Eq. 1 taken
literally = 7380 (a units error, HE24 p.2–3).

Example: the Shinnecock control mean as sampled (fCO₂ 1058.4 µatm against 418.7 µatm in air at 420 µatm pCO₂) gives
F = −9.10 (k = 2 cm h⁻¹) and −22.75 mmol m⁻² d⁻¹ (k = 5), a release. Six of the nine sampling events fell between
02:30 and 08:30 EDT (night or early morning; the 08:30 event was about 3 h after sunrise), so this is not a daily or
annual flux.

### 3.2 Gas-transfer velocity options (`GAS_TRANSFER_METHODS`)

k is scaled to the CO₂ Schmidt number of the water by (Sc/Sc_ref)^−n with the Wanninkhof (2014) Schmidt fits
(linear in salinity). Values at U₁₀ = 5 m s⁻¹, 25.30 °C, S 28.80 (Sc = 505.8), current 5 cm s⁻¹ and depth 2 m for
Borges et al.:

| Parameterisation | Formula (k in cm h⁻¹) | Sc ref, n | k at 5 m s⁻¹ | Environment |
|---|---|---|---|---|
| Wanninkhof (2014) | 0.251⟨U₁₀²⟩(Sc/660)^−0.5 | 660, 0.5 | 7.17 | open ocean, 3–15 m s⁻¹ |
| Wanninkhof (1992), short-term | 0.31 U₁₀² | 660, 0.5 | 8.85 | ocean, steady winds |
| Wanninkhof (1992), long-term | 0.39 ⟨U₁₀⟩² | 660, 0.5 | 11.14 | ocean, climatological winds |
| Nightingale et al. (2000) | k₆₀₀ = 0.222 U₁₀² + 0.333 U₁₀ | 600, 0.5 | 7.86 | dual tracer, North Sea |
| Ho et al. (2006) | k₆₀₀ = 0.266 U₁₀² | 600, 0.5 | 7.24 | Southern Ocean |
| Raymond & Cole (2001) | k₆₀₀ = 1.91 exp(0.35 U₁₀) | 600, 0.5 | 11.97 | rivers and estuaries |
| Cole & Caraco (1998) | k₆₀₀ = 2.07 + 0.215 U₁₀^1.7 | 600, 0.67 | 6.04 | low-wind lakes |
| Borges et al. (2004) | k₆₀₀ = 1.0 + 1.719 w^0.5 h^−0.5 + 2.58 U₁₀ | 600, 0.5 | 18.10 | macrotidal estuary |
| Fixed k₆₀₀ | user value | 600, 0.5 | — | site tracer or chamber |

The tab shows how each coefficient set was checked (`verification` field). The corpus gives no wind record or k for
Shinnecock (MISSING); the critique's 2–5 cm h⁻¹ is a placeholder (CRIT G5b-5). A single wind reading is not
representative, and wind-only k can misrepresent sheltered or current-dominated sites (synthesis B1).

### 3.3 Equilibration time

**τ_eq = h·DIC/(k·RF·[CO₂*]) = (h/k)·B**, B = DIC/(RF·[CO₂*]) (synthesis B3; `equilibrationTimescale`), from
dDIC/dt = (k/h)([CO₂*]_eq − [CO₂*]) and ∂[CO₂*]/∂DIC = RF·[CO₂*]/DIC at constant TA. For O₂, which does not react,
τ = h/k = 4.17 d (k = 2 cm h⁻¹) or 1.67 d (k = 5) at h = 2 m.

| State (h = 2 m) | B | τ_eq at k = 2 cm h⁻¹ (d) | τ_eq at k = 5 cm h⁻¹ (d) |
|---|---|---|---|
| SC mean at the air, 25.30 °C | 14.39 | 59.9 | 24.0 |
| SC mean at the air, 15 °C | 9.19 | 38.3 | 15.3 |
| SC mean at the air, 5 °C | 5.53 | 23.1 | 9.2 |
| Pernet App. A | 12.21 | 50.9 | 20.4 |
| Hooper L4 | 13.19 | 55.0 | 22.0 |
| Chen TA at the air, 25.9 °C | 19.77 | 82.4 | 32.9 |
| Illustrative, 400 µatm | 15.08 | 62.8 | 25.1 |
| Illustrative, 1000 µatm | 4.45 | 18.5 | 7.4 |
| Illustrative, 2000 µatm | 2.04 | 8.5 | 3.4 |

The critique's "O₂ about 10× faster than DIC" holds only near atmospheric pCO₂ (H13). The sources give weeks to years
(PER p.4, citing Jones et al. 2014), several months to years (HAL p.2) and months to years (HOO p.2, p.10); Zeebe's
10–100 yr (ZEE p.147) is a global reservoir time, not a local one. Real τ also depends on k(U₁₀), stratification and
the diel cycle.

### 3.4 Realised versus exported; the pulse ledger

For a pulse in a well-mixed, flushed box (synthesis B5), **realised in the box = τ_res/(τ_res + τ_eq)** and
**exported unequilibrated = τ_eq/(τ_res + τ_eq)**, with 1/τ_eff = 1/τ_eq + 1/τ_res, when the background water is at
air equilibrium. When it is not, the realised share of a CaCO₃ anomaly is scaled by ψ_in/ψ_eq, the ψ of the background
water in situ over its ψ at air equilibrium (synthesis B4: the in-situ ψ is a different quantity); ≈1.22 for the
Shinnecock SC mean (pCO₂ ≈ 1060 µatm), shown in the Time & exchange tab as the basis factor. Time course
(`src/ui/modules/science/equilibration.ts`): still in the box e^(−t/τ_eff); realised (τ_eff/τ_eq)(1 − e^(−t/τ_eff));
exported (τ_eff/τ_res)(1 − e^(−t/τ_eff)); each exported increment then relaxes in a receiving water with τ_r.

| τ_res (d) | Realised in the box, τ_eq = 59.9 d | Realised in the box, τ_eq = 24.0 d |
|---|---|---|
| 1 | 1.6 % | 4.0 % |
| 7 | 10.5 % | 22.6 % |
| 8.45 | 12.4 % | 26.1 % |
| 30 | 33.4 % | 55.6 % |
| 90 | 60.0 % | 79.0 % |

Pulse ledger at the defaults (G = 1 mol CaCO₃ m⁻², ψ = 0.676, k = 2 cm h⁻¹ so τ_eq = 59.9 d, τ_res = 8.45 d,
receiving water 2 m deep, horizon 365 d; + = into the water):

| Ledger | Value | Unit |
|---|---|---|
| L1 carbon stored as CaCO₃ (stock, not a removal) | +1 | mol C m⁻² |
| L4 committed exchange (−ψ·G) | −0.676 | mol CO₂ m⁻² |
| L3 realised in the box by 365 d | −0.083 | mol CO₂ m⁻² |
| L5 exported unequilibrated | −0.592 | mol CO₂ m⁻² |
| of which L5b realised downstream by 365 d | −0.591 | mol CO₂ m⁻² |
| of which L6 deferred | −0.002 | mol CO₂ m⁻² |
| still in the box | ≈ 0 | mol CO₂ m⁻² |

L3 + L5 + still-in-box = L4 exactly. The same split applies to an uptake as to a release (HAL p.2, p.5). The box model
(`src/models/box.ts`, Time & exchange tab) integrates L3 and the in-box potentials (L2, L4) with the full non-linear
carbonate chemistry and a counterfactual twin. The exported potential (L5) is valued at the receiving water's final
state: the anomaly is diluted into the background (twin) water, which then re-equilibrates with the air, so it is
weighted with that water's β (synthesis B6 L5 and rule 1); the potential still in the box stays at the box water's own
finite step. L5b (realised downstream) and L6 (deferred) use a linear relaxation of each exported increment with the
receiving water's linearised τ_eq evaluated at the time of export (accurate when the anomaly is diluted into a larger
receiving volume).

### 3.5 Halloran's horizons, rules and MRV set

- **Horizons** (HAL p.7): days–weeks, local dynamics dominate; months, vertical movement of the water matters;
  years, it is "reasonable to assume" equilibration is complete. Halloran gives no fixed durations.
- **Rules:** mixing conserves DIC deficit × mass exactly only when the end-members have the same TA, T and S (e.g.
  DOCCS outflow diluted into its own ambient water); mixing waters of different TA, T or S creates or removes
  disequilibrium by itself, because DIC_eq is non-linear (a 50:50 mix of two air-equilibrated waters at 20 °C,
  S 30/TA 2100 and S 0/TA 500, commits an uptake of ≈ 36 µmol per kg of mixture at 425 ppm; PyCO2SYS gives 35–38
  depending on K1/K2), and β at the final mixed state sets the realised ψ (synthesis B6 rule 1); release and
  uptake are treated symmetrically, and a small measured local flux does not contradict a larger committed exchange
  (HAL p.2, p.5); unequilibrated water crossing a boundary raises the question of who reports the flux (HAL p.6, p.8);
  Halloran's framework is abiotic, so reefs add organic-carbon fate, nutrient effects and non-CO₂ gases (HAL p.2).
- **Minimum MRV set** (HAL p.7): continuous high-quality measurement of two of DIC, TA, pCO₂ and pH plus T and S
  (caution with pH or pCO₂, whose uncertainty can exceed the perturbation); a high-fidelity coupled
  physical–biogeochemical model to an agreed removal threshold; near-field verification, especially of initial
  dilution; periodic repetition; uncertainty large enough to discount credits; independent oversight. The reef–control
  design is the practical analogue of the counterfactual twin.

---

## 4. Reef model concepts (`docs/REEF_MODEL.md`)

**Ledgers** (synthesis B6), per m² of reef footprint and per reef, per year, for a reef and a control area under the
same water and forcing:

| Ledger | Kind | Meaning |
|---|---|---|
| L1 Carbon stored | stock | CaCO₃ in shell and buried shell, buried organic C, harvested tissue, captured gas. Never a removal in itself (HES p.1185). |
| L2 Box anomaly | state | DIC and TA anomaly of the box now. |
| L3 Realised locally | atmosphere | Air–sea flux integrated to date inside the box. |
| L4 Committed | atmosphere | Exchange once all perturbed water has re-equilibrated (linear β-form or a full re-solve). |
| L5 Exported | atmosphere | Committed exchange carried out unequilibrated; L5b = part realised downstream within the horizon. |
| L6 Deferred | atmosphere | Exported remainder not realised within the horizon (HAL p.5: can be hundreds of years); default 0 for shallow estuaries. |
| L7 Durable | atmosphere | Buried organic C after f_cf and decay + alkalinity from anaerobic pathways with permanently buried reduced products − ψ-weighted net calcification ± shell-fate terms. |
| L8 Incremental | comparison | Scenario minus the no-reef counterfactual under identical forcing; needed because ambient Shinnecock water was already a source (every SC sample ≥ 445 µatm, T23 Table 5). |
| Accounting comparison | comparison | Stock-based credit · Fodrie-style F = ψ_F·B_inorg − B_org · chemistry-based, side by side. |

**Counterfactuals:** the control box (L8, Halloran's "digital twin", HAL p.6); counterfactual burial f_cf (Fodrie
implicitly 0, FOD p.2); respiration additionality f_resp (MOO p.9–10; HES p.1180); shell provenance (reef-formed versus
imported or planted, WAL p.896), with the counterfactual dissolution of imported shell f_cf,shell (landfill → 0,
returned to the sea → 1; PER p.7; synthesis H-C 6); the baseline (degraded, historical or alternative stable state;
PL03 p.304–305).

**Structure** (REEF_MODEL §2–6):

- Mechanistic and core-accounting ("Fodrie") modes. A core records only the net inorganic change B_inorg (new shell
  retained minus shell lost), so core mode takes the shell lost behind the net change, L_core (MISSING in the corpus;
  an explicit input of at least the net loss, range 0–7.05 Mg C ha⁻¹ yr⁻¹ [D] from the planted cultch, ext:reef_carbon
  D3), books the new shell retained in the cores, G_core = B_inorg + L_core, as calcification and the dissolved fraction
  f_diss of L_core as dissolution. The shell lost is booked as planted cultch, so with imported cultch the share
  f_cf,shell that would have dissolved anyway earns no credit. With Fodrie's implicit f_diss = 1 and f_cf,shell = 0 this
  reduces to his crediting of the net change, whatever L_core is.
- Calcification G = N·f_live·G_ind/M_CaCO₃ with vector (−2, −1).
- Shell loss with dissolved fraction f_diss (+2, +1); k_diss is a fraction of the standing live-shell stock per year,
  applied as WAL p.899–900 apply their 10 % yr⁻¹. Dissolving imported cultch is credited only for the part that would
  not have dissolved without the project (1 − f_cf,shell).
- Respiration and NH₄⁺ excretion with RQ and atomic O:N, × f_resp. The input is the reef's dark O₂ flux per oyster
  (eddy covariance, Volaric et al. 2018 via CRIT G4-2): a community flux that includes associated fauna and sediment,
  so an upper bound on the oysters' own respiration; the on-reef biodeposit remineralisation booked in the biodeposit
  block is taken out of it so that the same carbon is not counted twice.
- Biodeposits with burial ε_bur and a remineralisation pathway mix, against a counterfactual in which the same organic
  carbon is buried with probability ε_bur·f_cf and otherwise remineralised aerobically (REEF_MODEL §3; synthesis A2).
  The reef's denitrification and sulfate reduction with buried sulfide are therefore credited relative to aerobic
  remineralisation of the same carbon; this is a structural assumption, not an input.
- Macroalgae; monthly committed uptake β_m·ΔTA − ΔDIC at the equilibration state, with ψ recomputed in every Monte
  Carlo draw; fixed ψ (0.6 Fodrie, 0.71 Pernet) only as named overrides.
- Monte Carlo (seeded, Web Worker): percentiles 2.5/25/50/75/97.5, P(net removal > 0), Spearman correlations, tornado
  and a sign-flip table.

**MISSING in the corpus** (synthesis H-B; must be explicit user inputs, and the model reports which flip the sign):

- Gas exchange: site wind, reef k, O₂ solubility choice, chemical enhancement at pH ≳ 10. (The Wanninkhof 2014
  coefficients and Schmidt fits were missing from the corpus; the code uses the standard published forms.)
- Shinnecock hydrodynamics: residence over the reef and in the bay, validated currents, per-site depths.
- Seasonal chemistry: annual T and S, any non-summer TA/DIC, nutrients at every preset.
- Oyster physiology: NH₄⁺ excretion (O:N), biodeposition and its C content for *C. virginica* reefs, adult mortality,
  calcification versus Ω, T and size.
- Sediment: burial efficiency, pathway split, denitrification and sulfate-reduction rates, pyrite/FeS burial,
  decay below the taphonomically active zone, f_cf; the pathway mix of the counterfactual sediment (assumed aerobic).
- Shell: dissolution kinetics versus Ω, pH and T; dissolution versus export; planted-shell mass and mineralogy; the
  counterfactual fate of imported shell; gross shell production behind a core's net inorganic change.
- Macroalgae: NPP, C:N:P and fate (T23 cites Atkinson & Smith 1983 without values).
- Special phases: Ksp of amorphous CaCO₃ and brucite.
- Supplementary data not in the corpus: T23 Dryad doi:10.5061/dryad.37pvmcvrq; WAL Appendix A1; UNZ, CHEN, HOO,
  HE24 and SHA supplements. (FOD's Dryad workbook doi:10.5061/dryad.7nd95 and ESM table S1 now supply the per-reef
  values, ages and densities.)

Reef parameters with status MA (synthesis C1–C7): f_live; τ_res (Shinnecock); U₁₀ and k; nutrients; ρ_NG; m_s;
adult mortality; E_N; B_dep; ε_bur; f_cf; pathway split; D_N; SRR; f_pyr; dissolution versus Ω; f_diss; planted shell
at Shinnecock; f_cf,shell (counterfactual dissolution of imported shell); L_core (shell lost behind a core's net
change; new shell retained G_core = B_inorg + L_core); macroalgal NPP and C:N:P; f_resp.

**Parameter registry.** Every reef parameter with its value, range, suggested Monte Carlo distribution, source (document
and page) and evidence status is tabulated in synthesis C1–C7 (`docs/SCIENCE_SYNTHESIS.md`), which the reef model's
parameter definitions follow (`docs/REEF_MODEL.md` §5); it is not repeated here.

---

## 5. Claims to test (synthesis F1–F25)

Each claim: who makes it (document and page, or a note that no corpus document states it in that form), the simulator
test, what would support or refute it, and the state of the evidence now. "Side" says which conclusion a claim argues
for, not whether it is right. Numbers in *Evidence* are computed at the defaults of §0; the tab recomputes them.
Fodrie's F keeps his sign (+ = source); signed ψ is in the app convention (formation −ψ, dissolution +ψ).

**F1. Shell carbonate carbon is sequestered atmospheric CO₂.** Side: sink. Who: MOO p.1, 6–7, 9; PL03 p.299; HE24 p.2,
Fig. 3; CHEN p.1, p.6; HE25 ④. Test: P1 vector and ledgers L1 vs L4/L7 (Process lab, Carbonate system). Supports if
P1 commits an uptake at the equilibration state, or an external alkalinity source supplies the 2 TA per CaCO₃. Refutes
if ψ > 0. Evidence: **not supported as removal; the carbon is stored.** ψ = 0.602–0.926 > 0 in every state evaluated
here. Same conclusion on human timescales: PER p.4; ZEE p.146; FOD p.2; WAL p.896; HAL p.5; MOO's foraminifera example
exports protons (MOO p.3). Zeebe notes that CaCO₃ burial removes carbon from the ocean–atmosphere system only on a
million-year timescale, with silicate weathering supplying the alkalinity (ZEE p.146, p.150 Eq. 3).

**F2. Calcification releases 1 mol CO₂ per mol CaCO₃.** Side: source. Who: POM p.9 [10] (the second bicarbonate is
released "into the environment as CO₂"); the reaction as printed in PER p.2 Eq. 5 and HE24 p.2, both of which give a
smaller release on the same page (PER p.2 "<1 mole"; HE24 p.2 0.6 mol). Test: ψ at the equilibration state. Supports
if ψ → 1 (only in poorly buffered, high-pCO₂ water). Refutes if ψ < 1. Evidence: **overstated.** ψ < 1 everywhere,
0.602 (280 µatm) to 0.926 (Tomasetti SR1 8/10 05:15 in situ); 1 mol per mol overstates the release by 1/ψ =
1.08–1.66. PER itself states ψ < 1 (p.2, p.12).

**F3. Zeebe's closed-system rise of ≈0.03 mol CO₂* per mol CaCO₃ measures calcification's effect on atmospheric
CO₂.** Side: sink. Who: a possible reading of ZEE p.146; the figure is quoted in TW1 §1.1.4, which does not draw this
conclusion. Test: closed-system CO₂* rise vs ψ at the same state (E12). Evidence: **different quantities: 0.03 is
dissolved CO₂* before gas exchange; the CO₂ released is ψ.** At DIC 2000, pH_T 8.2, 15 °C, S 35: closed-system rise
0.0300 vs ψ 0.631 (21×). Zeebe states that CaCO₃ production raises atmospheric CO₂ (counter-pump, p.146). TW1 quotes
the 0.03 and the counter-pump sentence, but not that preceding sentence.

**F4. ψ = 0.6 is a usable constant.** Side: method. Who: FOD p.3 (after Ware et al. 1992); HE24 p.2. Test: ψ computed for
the site; Monte Carlo with ψ recomputed. Supports if site ψ ≈ 0.6. Refutes if it differs materially. Evidence: **0.6 is at
the low end.** Estuarine grid at 420 µatm (S 15–35, TA 1500–2300, 5–25 °C; Millero 2010): 0.638–0.893. Shinnecock water
0.676 (25.3 °C) to 0.819 (5 °C). Fodrie's F at ψ = 0.676 (Dryad per-reef means): intertidal 8.22 (7.07 at 0.6),
subtidal −1.05, fringing −1.41 Mg C ha⁻¹ yr⁻¹: a larger ψ enlarges the intertidal source and slightly deepens the other
two sinks.

**F5. Calcification CO₂ goes to the air at the same time as calcification.** Side: source. Who: HE24 p.2
("simultaneously releasing 0.6 mol of CO₂ into the atmosphere"). Test: pulse, realised vs exported (Time & exchange).
Supports if τ_eq is short compared with the accounting period and with τ_res. Refutes if τ_eq is weeks or longer.
Evidence: **direction right, timing overstated.** pCO₂ rises at once; release takes τ_eq = 24–60 d (h 2 m, k 2–5 cm
h⁻¹). Flushed water releases it downstream: displaced, not cancelled (HAL p.2, p.5). Pernet et al. call the emission
"immediate" but put air–sea equilibration at weeks to years (PER p.4), as computed here.

**F6. Calcifying-fluid regulation (pH, CA, urease, microbes, metabolic CO₂) offsets the external TA:DIC change.** Side:
sink. Who: TW1; TW2 items 1, 3, 4; MOO p.2–3, p.8. Test: vector invariance (E17a). Supports if a mass-balanced pathway
keeps the 2 acid equivalents permanently out of external water, or the animal exports TA beyond its N-excretion term.
Refutes if the animal is at steady state, so its acid must leave. Evidence: **no corpus source shows such a pathway.**
Internal pools are 5–6 orders of magnitude too small (ext:biomineralization §0.5). Marin lists the routes for the
calcification proton: uptake into mantle cells by H⁺-ATPases, conversion to CO₂ by carbonic anhydrase that diffuses
into the medium or into mantle tissue, and NH₃ neutralisation (MAR p.14 [j.1111]); none stores acid permanently, so at
steady state the acid must leave the animal (mass balance, synthesis F6; Marin does not state this). Unzueta's
calcifying-fluid CO₂ exceeds seawater's, so CO₂ diffuses out; that study reports gene expression, not fluxes, and only
assimilatory sulfate reduction.

**F7. "Minor Point": accompanying processes shift the net vector toward 1:1 and make a net sink.** Side: sink. Who: TW3.
Test: §6. Refutes if measured net vectors are at or steeper than s, or measured permanent offsets are below the
break-even; without such measurements the Minor Point is unverified (neither supported nor refuted). Evidence:
**chemistry partly right (threshold s, not 1); the outcome depends on permanent, additional offset rates (organic-C
burial, pyrite burial, denitrification of external nitrate) that the corpus does not give for these sites.** The
pCO₂-neutral slope is s = 1.194, not 1; offsetting needs per mol CaCO₃ 0.68 mol organic C kept out of the water (C
only), 0.40 mol S as pyrite, or 0.81 mol external nitrate denitrified. Tomasetti's mean anomaly ratio is 2.7, steeper
than s.

**F8. Oyster calcification is analogous to electrochemical precipitation followed by alkalinity treatment.** Side: sink.
Who: TW2 item 1; TW1; TW3. Test: base-assisted precipitation with the acid-fate switch (D6). Evidence: **equivalent only
to the acid-returned case**, a release of ψ per mol (L4: ψ 0.702; Sharifian case 4: 1.12 mM). Removal requires the acid
to be permanently isolated (HAL p.4). Marin's proton routes (MAR p.14 [j.1111]) are internal steps; at steady state the
calcification acid must still leave the animal (mass balance).

**F9. Using metabolic CO₂ for shell reduces the release.** Side: sink. Who: TW2 item 6 (values from PER p.4, WAL p.896).
Test: P1 + P7 summed vs P1 with the respired carbon returned (E17a). Evidence: **not an offset**; isotopes and
provenance change, the vector does not (PER p.12–13 App. B).

**F10. Bivalve respiration is a net emission (PER p.7–8) vs irrelevant (MOO p.9–10).** Side: method. Test: f_resp in the
Reef model. Evidence: **open**; neither side measured the counterfactual (HES p.1180; ext:ecosystem D5).

**F11. Biodeposition and burial make reefs or farms sinks (FOD; CHEN; HE24; HE25) vs only a small fraction is
sequestered (PER p.7).** Side: method. Test: ε_bur, f_cf, f_alloc, decay. Supports if additional, permanent burial is
≥ 0.68 (C only), 0.60 (nitrate-fuelled) or 0.77 (ammonium-fuelled) mol per mol net CaCO₃. Evidence: **open; burial
efficiency is MISSING.** FOD's 0.3–2.7 Mg C ha⁻¹ yr⁻¹ is decadal accumulation including the TAZ, not burial; Chen's
traps are gross deposition; HE24's RC/TC rise is explained by TC loss.

**F12. Co-located producers take up calcification CO₂ ("coupled autotrophy").** Side: sink. Who: TW1; TW2 item 2; POM
p.16–17. Test: production credited only if additional and its C stays out of the water. Evidence: **not supported as a
general offset**: production is rarely CO₂-limited and producers that use bivalve CO₂ do not take up the CO₂ they would
otherwise (PER p.7; HES p.1185); Chen's higher NCP was in fertilised closed mesocosms (CHEN p.3).

**F13. Denitrification and N excretion are indirect sinks.** Side: sink. Who: PER p.7; PL03 p.299; TW1 §1.1.5. Supports
if external nitrate denitrified ≥ 0.81 mol per mol CaCO₃ and the N loss does not cut C fixation by more (≈ 6.6 mol C per
mol N, Redfield). Refutes if coupled to local nitrification (0 TA, P11) or N loss suppresses production. Evidence:
**open; rates MISSING.**

**F14. Leaving or returning shell to the sea lets it dissolve, which compensates calcification CO₂ (PER p.7; TW2 item
7; WAL p.896, p.900); for shell formed in the same system this returns alkalinity removed earlier ("regeneration", WAL
p.896), and only shell formed outside the boundary adds new alkalinity.** Side: method. Who: PER p.7; TW2 item 7 (after
WAL p.895); WAL p.896, p.900. Test: P2 with k_diss, f_diss, shell provenance and the counterfactual dissolution of
imported shell f_cf,shell (Reef model). Supports if measured dissolution of shell formed outside the boundary (or whose
formation CO₂ is already booked) equilibrates in the water: an uptake of ψ per mol (+ψ), for the part that would not
have dissolved without the project. Refutes if the shell does not dissolve (Ω > 1, or it is buried below the
taphonomically active zone). Evidence: **open.** Tomasetti et al. found no consistent dissolution signal in overlying
water (T23 p.14); the instances they cite as possible regeneration had negative ΔTA (ext:tomasetti A7.12), although
Ω_ar < 1 in 12 of 27 samples. For the reef's own shell, dissolution only returns the system to its state before
calcification (net ≈ 0 over the cycle). Dissolution kinetics are MISSING; Pernet's proposal is unverified.

**F15. Subtidal and fringing reefs are net sinks; intertidal reefs are sources (FOD p.1, p.6).** Side: sink. Test: Fodrie
preset by setting (D2). Evidence: **mixed.** The printed "95% CI" of both sink settings include 0 (≈ ±2 SD of reefs);
t-based CI of the mean: intertidal 4.2 to 10.0, subtidal −2.7 to 0.7, fringing −2.2 to −0.4 (of the two sink settings
only the fringing mean excludes 0; the intertidal source mean excludes it too); about 44 % of the fringing
sink is cultch-loss credit (without it, −0.92 subtidal and −0.76 fringing; Dryad per-reef means); natural reefs were
slight sources (FOD p.6); ψ was fixed.

**F16. Reef calcification drives the T23 deficits (T23 p.1, p.10) vs too large for local calcification (critique §2).**
Side: method. Test: transit-time kernel, three-tracer closure. Evidence: **unresolved.** Mean ΔTA −30.4 µmol kg⁻¹ (18
pairs); kernel with 22.2 kg CaCO₃ m⁻² yr⁻¹ (T23 p.6), h 2 m, L 5 m: 0.17 (20 cm s⁻¹) to 3.4 µmol kg⁻¹ (2 cm s⁻¹, rate
doubled); the critique's best case leaves a 2–4× gap (CRIT L194); slack-water parcels reach 16–40 µmol kg⁻¹ (CRIT G4-1);
modelled currents are unvalidated; the 02:30 sample fails on oxygen.

**F17. Oyster farming is an mCDR hotspot; production sequesters 2.39× the shell C (CHEN p.1, p.5).** Side: sink. Test:
Chen preset (D3), f* = ψ/(SOC_F/C_shell). Refutes if 37–60 % of trap SOC would have to stay buried (ψ 0.60–0.67 for Chen
water at 420 µatm; 43–63 % with ψ 0.71). Evidence: **overstated as framed** (2.39 counts shell in its numerator; CIM is a
stock change; integrated FCO₂-C ≈ 35–40 % of CIM), but the treatments' influx relative to control was measured directly.

**F18. Mussel farming is "definitively blue-carbon positive" (HE24 p.2; HE25).** Side: sink. Evidence: **not supported by
its own data**: in this app's sign (+ = into water) the seasonal means are −13.09 (summer), −41.40 (autumn), +0.15
(spring) mmol m⁻² d⁻¹ (HE24 p.4), with no winter or control; critics cannot use them against farms either.

**F19. Sediment chemoautotrophy adds a sink (HE25 ②; HE24).** Side: sink. Evidence: **not removal**: it is fuelled by
reductants from organic-matter oxidation (internal recycling); gene abundance is not a rate (R² 0.06–0.07, HE24 p.7).

**F20. No measured efflux means no release.** Side: method (both sides). Evidence: **not a valid inference**: with
τ_res 8.45 d and τ_eq 24–60 d only 12–26 % is realised in the box (HAL p.2, p.5); the same applies to claimed uptake.

**F21. Part of the elevated inorganic C in sediment cores beneath restored reefs counts as removal (TW2 opening).**
Side: sink. Test: provenance switch (D12): (a) reef-formed shell, a release of ψ at formation (−ψ), whose burial only
forgoes the uptake (+ψ) that dissolution would bring; (b) imported shell, 0 at placement, burial versus dissolution
counterfactual; (c) avoided calcination; (d) authigenic carbonate (sulfate reduction + precipitation = (0, +1) per S, a
source). Evidence: **no corpus source supports it**; on project timescales FOD, ZEE p.146, PER p.4 and WAL p.896 treat
it as a source or storage. Zeebe notes that CaCO₃ burial removes carbon from the ocean–atmosphere system only on
million-year timescales, with silicate weathering supplying the alkalinity (ZEE p.146, p.150 Eq. 3).

**F22. Shallow subtidal, fine-sediment fringe sites yield sinks, following Fodrie (TW1 §1.0).** Side: sink. Evidence:
**untested extrapolation**: FOD's settings were sandy or mudflat (p.5, p.7); the team's are clay (H3).

**F23. Only ≈6 % of HCO₃⁻ is anthropogenic, so shell C is not atmospheric (PER p.4).** Side: source. Evidence: the
numbers reproduce (TA 2300, 15 °C, S 35: HCO₃⁻ share 89.50 % → 91.96 %, CO₂* +50.0 %, HCO₃⁻ +6.7 % from 280 to
420 µatm) but provenance does not decide the question; the vector and ψ do (F1).

**F24. Bivalve farming is not a CO₂ sink (PER).** Side: source. Evidence: **mixed**: shell and tissue of harvested
bivalves are not sinks (PER p.7); farm-level burial and ecosystem terms are open (F11, F17), and Pernet notes that
biodeposits can store carbon in suboxic or anoxic sediment (PER p.7) and that the net status depends on seasonality and
local factors (PER p.8); reefs are mixed (PER p.4 counts FOD as both); no reef study measured air–sea flux.

**F25. Calcification makes every reef a source.** Side: source. Who: not stated in this form in the corpus; closest is
PER p.8 (shellfish "are sources of CO₂, even when the whole ecosystem is considered"); Pernet also reports Fodrie's
reefs as either sources or sinks (PER p.4). Listed as an overreach to avoid (ext:reef_carbon A7.12;
ext:chem_fundamentals).
Evidence: **overreach**: with ψ = 0.676 Fodrie's subtidal and fringing means stay negative (−1.05 and −1.41,
+ = source).

---

## 6. Minor Point, electrochemistry, conflicts and open questions

### 6.1 The "Minor Point" (TW3) answered by mass balance (synthesis F2)

**Claim.** Calcification releases CO₂, but accompanying processes could shift the net ΔTA:ΔDIC from 2:1 toward 1:1,
lowering pCO₂ and drawing CO₂ down, which would make a net sink.

1. **The dividing line** is the slope of the pCO₂ isoline, s = 1/β = **1.194** for Shinnecock water at 420 µatm and
   25.3 °C (1.099 at 5 °C; 1.171 for Pernet's water; 1.222 at Zeebe's Fig. 1 origin), not 1. A net vector shallower
   than s lowers pCO₂; steeper raises it. A 1:1 vector already commits an uptake of 1 − β = 0.162 per unit. PER p.2 and
   CHEN p.3 put the threshold at about 1.
2. **Moving the ratio needs real processes.** Committed exchanges add (Σ nᵢ(β·ΔTAᵢ − ΔDICᵢ)); calcification contributes
   −ψ = −0.676 per mol. Offsets must be physically real, permanent within the horizon and additional to the no-reef
   counterfactual. Internal physiology contributes nothing.
3. **Break-even per mol CaCO₃** (registry vectors, β = 0.8378):

   | Candidate | Offset per unit | Break-even per mol CaCO₃ | Conditions |
   |---|---|---|---|
   | Organic C kept out of the water, C only | (0, −1) per mol C | 0.68 mol C | additional production, buried or exported beyond the horizon |
   | … nitrate-fuelled (Redfield) | (+0.160, −1) | 0.60 mol C | as above |
   | … ammonium-fuelled (Redfield) | (−0.142, −1) | 0.77 mol C | as above |
   | Pyrite burial instead of aerobic remineralisation | (+2, 0) per S | 0.40 mol S | sulfur stays buried; rates MISSING |
   | Denitrification of external nitrate instead of aerobic | (+1, 0) per N | 0.81 mol N | coupled nitrification–denitrification gives 0 |
   | NH₄⁺ excretion, if fully additional | (+1, 0) per N | 0.81 mol N | additionality MISSING (F10) |
   | External alkalinity | (+1, 0) per OH⁻ | 0.81 mol | attributable to the project |
   | Shell dissolution | (+2, +1) | reduces net CaCO₃ 1:1 | new alkalinity only for shell from outside |
   | Internal physiology | (0, 0) | cannot shift the vector | mass and charge balance (PER p.12–13 App. B); Marin's proton routes (MAR p.14 [j.1111]) are internal steps |

4. **Worked example** (E25): from Shinnecock water at 420 µatm (DIC 1870.4), precipitating 50 µmol kg⁻¹ CaCO₃ raises
   pCO₂ to 519.0 µatm and commits a release of 33.96 µmol kg⁻¹. Adding 43.09 µmol kg⁻¹ of nitrate-fuelled production
   gives exactly 1:1 (−93.09, −93.09): pCO₂ 384.5 µatm and an eventual uptake of 14.94. With ammonium-fuelled production
   (58.24 µmol kg⁻¹; −108.24, −108.24): 378.8 µatm and an uptake of 17.35. That uptake exists **only while** the organic
   carbon stays out of the water; respired in place, the result returns to the calcification-only release.
5. **The only reef dataset** (T23 Table 5, 18 pairs): mean ΔTA −30.4 and ΔDIC −11.2 µmol kg⁻¹, ratio 2.7 (steeper than
   s); CaCO₃-equivalent 15.2 µmol kg⁻¹ and DIC_org +4.0 (net respiration); printed pCO₂ differs by +141 µatm on average.
   Six of nine events fell between 02:30 and 08:30 EDT (night or early morning), all in summer; attribution is disputed
   (F16).
6. **What would settle it:** full-year, flow-aware reef − counterfactual vectors shallower than s plus an independently
   measured permanent offset at least as large as the break-even (dated burial below the TAZ, pyrite or AVS
   accumulation, N₂ flux on external nitrate) would support it; measured vectors at or steeper than s, or measured
   permanent offsets below the break-even, would refute it. Without such measurements the Minor Point is unverified
   (neither supported nor refuted).

### 6.2 Electrochemical precipitation versus oyster calcification (synthesis F3)

Precipitating CaCO₃ from seawater always generates two acid equivalents per mol, in an electrolyser or in an oyster.
What decides the atmospheric outcome is where the acid ends up. The electrochemical route removes CO₂ only because it
separates an acid stream that can be kept out of the ocean–atmosphere system (the protons "must be disposed of", HAL
p.4). An oyster has no such stream. Marin et al. list the routes that remove the calcification proton from the
calcifying fluid: reabsorption into mantle cells by H⁺-ATPases; reaction with HCO₃⁻ to CO₂ (carbonic anhydrase), which
diffuses into the medium or is taken up by mantle tissue; and NH₃ neutralisation (MAR p.14 [j.1111]). None of them
stores the acid permanently, and internal pools could hold only seconds to hours of production
(ext:biomineralization §0.5), so at steady state the acid ends in the surrounding water (a mass-balance inference;
Marin does not state it). Halloran lists biogenic shell formation among feedbacks that reduce removal (HAL p.5).

| Case | Net vector returned to the sea | Committed exchange (L4 water, β = 0.851, ψ = 0.702) |
|---|---|---|
| DOCCS (acidify, strip, re-basify) | (0, −c) | uptake c = 1886.2 µmol kg⁻¹ for 90 % removal (HOO p.4) |
| Hydroxide OAE | (+x, 0) | uptake 0.851 per OH⁻ |
| Electrochemical, acid permanently isolated | (x − 2p, −p) | uptake p − β(2p − x), positive when x > 0.825p |
| Electrochemical, acid returned | (−2p, −p) | release ψ·p |
| Oyster calcification | (−2, −1) per CaCO₃ | release ψ per mol |

Sharifian et al. cases (x, p in mM, from SHA p.7 and Fig. 7A [F]; ext:cdr_mrv C6): (4.28, 1.66), (3.42, 1.82), (2.28,
1.39), (2.28, 1.59). Base-stream ΔTA x − 2p = +0.96, −0.22, −0.50, −0.90 mM; acid isolated: uptake 2.48, 1.63, 0.96,
0.82 mM; acid returned: release 1.17, 1.28, 0.98, 1.12 mM. Oyster calcification is the acid-returned case. Sharifian's
claim of net alkalinisation from the returned base contradicts its own numbers in three of four cases (H17); the
correct removal condition is x > p(2 − 1/β), not x > 2p (H18).

### 6.3 Conflicts and errors found (synthesis H-A)

| # | Conflict or error | What the simulator does | Source |
|---|---|---|---|
| H1 | Shell allometries differ 2.0–2.6× (60–150 mm): T23 0.0007·H^2.4 gives 23.1 g at 76.4 mm and 64.1 g at 116.8 mm; WAL 0.00041·L^2.70 gives 49.8 and 156.6 g | categorical allometry with its own spread; prefer measured shell mass | T23 p.3; WAL p.899 |
| H2 | FOD "95% CI" ≈ mean ± 2 SD of reefs; t-CI of the mean 4.2–10.0, −2.7–0.7, −2.2–−0.4 | report mean ± s.e., reef-level interval and P(F < 0) | FOD p.5 |
| H3 | Team sites are clay; FOD sandy or mudflat, grain size unquantified | flag FOD presets as an extrapolation | FOD p.5, p.7; TW1 |
| H4 | T23 Redfield TA +18 / −14 vs +17 / −15 | registry uses +17 / −15 | T23 p.5 |
| H5 | CHEN applies the nitrate coefficient with NH₄Cl fertiliser | N-source switch, NH₄⁺ default for D3 | CHEN p.6–7 |
| H6 | FOD's printed carbon factor 0.111 × 0.95 understates inorganic C by 5–8 % (C/CaCO₃ = 0.1200); the Dryad workbook applies 0.11 of the CaCO₃ mass | cored values stay on 0.11; offer 0.111 and 0.114, rescaled from 0.11 | FOD p.3; Dryad |
| H7 | TW1 §1.1.4 quotes Zeebe's 0.03 (closed-system CO₂* rise) and the counter-pump sentence but omits Zeebe's statement that CaCO₃ production tends to increase atmospheric CO₂; the 0.03 must not be read as the CO₂ released (ψ) | closed-system rise and ψ shown side by side | ZEE p.146; TW1 §1.1.4 |
| H8 | Fixed ψ 0.6 vs computed 0.64–0.89 (estuarine, air); in-situ ψ (0.67–0.93) ≠ equilibrium ψ (0.66–0.71) for T23 waters | compute ψ at the equilibration state | synthesis B4 |
| H9 | pCO₂-neutral threshold stated as ≈1; computed s = 1.10–1.25 at the air | compute and draw s | A2, F2 |
| H10 | T23 density area basis not stated; SR2 areal 23.8 not reproduced by the means (20.8; SR1 21.9 vs 22.2) | f_live; density–growth correlation | T23 p.4, p.6 |
| H11 | TW4 tide-table timing vs sonde-depth slack; "LST" is EDT; control − reef; 0.48 vs 0.49 | local water levels; reef − control; EDT | ext:critique §7; TW4 |
| H12 | Reef–control distance 50 m / 70–79 m / "about 90 m" | use 70–79 m, note 50 m | T23 p.3; CRIT G1-3 |
| H13 | "O₂ 10× faster than DIC" only near atmospheric pCO₂ (B = 15.1, 4.5, 2.0 at 400, 1000, 2000 µatm) | compute B per state | CRIT G3-2; E24 |
| H14 | 9/10 ΔS (+0.67, +0.73) read as water-mass mismatch; control sensor ≈0.7 low | treat as mostly instrumental | CRIT L147 |
| H15 | UNZ: text vs Fig. 3B; assimilatory sulfate reduction; low CF pH; mixed thresholds | not evidence of alkalinity-generating fluxes | ext:biomineralization B4, B7 |
| H16 | HOO Table 3 HCO₃⁻ "↑" for OAE (falls); dilution extent understated; "pCO₂" is fCO₂ | computed values (E9) | ext:cdr_mrv B4 |
| H17 | SHA "net alkalinization" contradicted in 3 of 4 cases; area normalisation; DIC stated three ways | derived x, p; acid-fate switch | ext:cdr_mrv C4, C7 |
| H18 | Extraction condition x > 2p vs correct x > p(2 − 1/β) = 0.825p | corrected condition | ext:cdr_mrv D1 vs C7 |
| H19 | MOO: 50 % vs 36.5 % shell; 7.8 % vs 12 % C; meat fractions | gross-conversion tests only (E21) | ext:biomineralization C7 |
| H20 | CHEN data-quality flags (salinity, longitude, 2.39, "1.39", 47 % C, undefined "C released from NCC", which cuts in Chen's favour) | data-quality flags | ext:bivalve_debate C7 |
| H21 | HE24 Eq. 1 units error; RC/TC rises because TC falls; "2.45×" ≈ 3.4× control | E22 flux check; organic-only metrics | ext:ecosystem B4, B7 |
| H22 | HES stocks printed as fluxes; P = R threshold 16.0 vs 14; Fig. 8 equation | stock and flux kept separate | ext:ecosystem A4, A7 |
| H23 | WAL 30 % yr⁻¹ loss → t½ 1.9 yr, outside 3–10 yr; arithmetic and unit slips; 2 eq per CaCO₃ inferred | all three loss rates exposed | ext:reef_carbon B3c, B4 |
| H24 | FOD global: 4.51 × 10⁸ Mg C = 16.53 × 10⁸ Mg CO₂ (printed 16.88); break-even dissolution 40–48 %, not ">50 %" | derived values (E18) | FOD p.6 |
| H25 | PER 71 vs 70 µmol kg⁻¹; wording; xCO₂ conversion unstated | tolerances in E5 | ext:bivalve_debate A4 |
| H26 | CRIT minor arithmetic | extractor-checked values (E16) | ext:critique §7 |
| H27 | "Millero 2010" = CO2SYS SWS-fit form vs seacarb native total-scale fit (≤ 0.006 pH, 1.7 % pCO₂ apart) | both offered | ext:critique §5 |
| H28 | Zeebe's sidebar constants: V2 pCO₂ 286.8 (Mojica Prieto & Millero) vs 280.3 (Lueker) vs 280 printed | validate with Lueker or Millero 2010 | E11 |
| H29 | T23 internal issues (Table S1, minima, "mortality", Fig. S2, "exponential", QR heights and growth) | data-quality flags on D1 | ext:tomasetti A7.6, B7 |
| H30 | CHEN Table 1: two cells differ from recomputed means (1.09 vs 1.13; 1.62 vs 1.64) | tolerance ±0.02 on E20 | ext:bivalve_debate C3 |

### 6.4 Open questions (synthesis H-C)

1. Which "without reef" baseline (degraded, historical, alternative stable state)? Report each (PL03 p.304–305).
2. Which horizon and permanence threshold (centuries, HAL p.2; ≥ 100 yr, PER p.7)? How is buried-OC decay represented?
3. Where and at what temperature does Shinnecock outflow re-equilibrate? It sets ψ and the realised/exported split.
4. How much of the T23 anomaly is reef calcification versus water-mass, site, near-bed, macroalgal or anaerobic effects?
5. Do the team's sites accumulate organic C below the TAZ, and by which pathways? Decides F11, F13, F22.
6. What are the provenance and fate of the planted shell? Decides F14 and F21.
7. Are macroalgae a reef effect or a confounder?
8. Which default constants for brackish water (Lueker is fitted for S ≥ 19; Millero 2010 down to S 1)?
9. How to combine published group s.e. with reef-level spread in the Monte Carlo? Report both, with P(F < 0).
10. Neutral reporting: always show L1 next to L7, the break-even quantities, and which inputs flip the sign.

---

## 7. Bibliography

### 7.1 Literature corpus (synthesis §0.1 keys and page conventions)

- **T23** — Tomasetti, S. J., Doall, M. H., Hallinan, B. D., Kraemer, J. R., & Gobler, C. J. (2023). Oyster reefs'
  control of carbonate chemistry—Implications for oyster reef restoration in estuaries subject to coastal ocean
  acidification. *Global Change Biology*, 29(23), 6572–6590. doi:10.1111/gcb.16960. Pages: p.N (65xx) = PDF page
  (journal page). Data: Dryad doi:10.5061/dryad.37pvmcvrq. **T23-SI**: its Supporting Information (SI PDF page).
- **PER** — Pernet, F., Dupont, S., Gattuso, J.-P., Metian, M., & Gazeau, F. (2025). Cracking the myth: Bivalve farming
  is not a CO₂ sink. *Reviews in Aquaculture*, 17(1), e12954. doi:10.1111/raq.12954.
- **HE25** — He, J., Zhu, Z., & Yan, X. (2025). The legend continues: the critical evidence showing the bivalve farming
  is a carbon sink with a novel budget framework. *Reviews in Aquaculture*, 17, e70001. doi:10.1111/raq.70001.
- **CHEN** — Chen, X.-W.-J., Zhang, Z., Pan, M.-J., et al. (2025; 21 authors). Oyster farming acts as a marine carbon
  dioxide removal (mCDR) hotspot for climate change mitigation. *PNAS*, 122(36), e2504004122.
  doi:10.1073/pnas.2504004122.
- **FOD** — Fodrie, F. J., Rodriguez, A. B., Gittman, R. K., Grabowski, J. H., Lindquist, N. L., Peterson, C. H.,
  Piehler, M. F., & Ridge, J. T. (2017). Oyster reefs as carbon sources and sinks. *Proceedings of the Royal Society B*,
  284, 20170891. doi:10.1098/rspb.2017.0891. Data: Dryad doi:10.5061/dryad.7nd95.
- **WAL** — Waldbusser, G. G., Powell, E. N., & Mann, R. (2013). Ecosystem effects of shell aggregations and cycling in
  coastal waters: an example of Chesapeake Bay oyster reefs. *Ecology*, 94(4), 895–903. doi:10.1890/12-1179.1. Pages:
  journal page [PDF page].
- **PL03** — Peterson, C. H., & Lipcius, R. N. (2003). Conceptual progress towards predicting quantitative ecosystem
  benefits of ecological restorations. *Marine Ecology Progress Series*, 264, 297–307.
- **HAL** — Halloran, P. R., Bell, T. G., Burt, W. J., et al. (2025; 18 authors). Seawater carbonate chemistry based
  carbon dioxide removal: towards commonly agreed principles for carbon monitoring, reporting, and verification.
  *Frontiers in Climate*, 7, 1487138. doi:10.3389/fclim.2025.1487138.
- **HOO** — Hooper, G., Findlay, H. S., Bell, T. G., Wilson, R. W., & Halloran, P. R. (2025). Removal of dissolved
  inorganic carbon from seawater for climate mitigation: potential marine ecosystem impacts. *Frontiers in Climate*, 7,
  1528951. doi:10.3389/fclim.2025.1528951.
- **SHA** — Sharifian, R., Boer, L., Wagterveld, R. M., & Vermaas, D. A. (2022). Oceanic carbon capture through
  electrochemically induced in situ carbonate mineralization using bipolar membrane. *Chemical Engineering Journal*,
  438, 135326. doi:10.1016/j.cej.2022.135326.
- **ZEE** — Zeebe, R. E. (2012). History of seawater carbonate chemistry, atmospheric CO₂, and ocean acidification.
  *Annual Review of Earth and Planetary Sciences*, 40, 141–165. doi:10.1146/annurev-earth-042711-105521. Pages: journal
  page [PDF page].
- **POM** — Pomar, L., Hallock, P., Mateu-Vicens, G., & Baceta, J. I. (2022). Why do bio-carbonates exist? *Journal of
  Marine Science and Engineering*, 10(11), 1648. doi:10.3390/jmse10111648.
- **MAR** — Marin, F., Le Roy, N., & Marie, B. (2012). The formation and mineralization of mollusk shell. *Frontiers in
  Bioscience (Scholar ed.)*, S4, 1099–1125. Pages: PDF page [journal page].
- **UNZ** — Unzueta-Martínez, A., Delaney, J. A., Morkeski, K., Ross, A., Wang, Z. A., & Girguis, P. R. (2026).
  Coexpression among eastern oyster host and microbiome genes suggests coordinated regulation of calcifying fluid
  chemistry. *PNAS*, 123(11), e2521539123. doi:10.1073/pnas.2521539123.
- **MOO** — Moore, D., Heilweck, M., Fears, W. B., Petros, P., Squires, S. J., Tamburini, E., & Waldron, R. P. (2023).
  Potential of ocean calcifiers to sequester atmospheric carbon in quantity and even reverse climate change. *Journal of
  Fisheries Research*, 7(1), 132. doi:10.35841/aajfr-7.1.132.
- **HES** — Hessen, D. O., Ågren, G. I., Anderson, T. R., Elser, J. J., & De Ruiter, P. C. (2004). Carbon sequestration
  in ecosystems: the role of stoichiometry. *Ecology*, 85(5), 1179–1192.
- **HE24** — He, J., Tao, Y., Shao, S., et al. (2024; 15 authors). The hidden acceleration pump uncovers the role of
  shellfish in oceanic carbon sequestration. *Science of the Total Environment*, 951, 175699.
  doi:10.1016/j.scitotenv.2024.175699.
- **DIAS** — Dias, E., Morais, P., Antunes, C., & Hoffman, J. C. (2023). The benthic food web connects the estuarine
  habitat mosaic to adjacent ecosystems. *Food Webs*, 35, e00282. doi:10.1016/j.fooweb.2023.e00282.

### 7.2 Team documents (internal, not peer reviewed)

**CRIT** critique of Tomasetti et al. 2023 (HTML, October 2026; `Lnnn` = line, `Gx-y` = claim ID); **TW1** write-up of
8 October 2026; **TW2** write-up on seawater carbonate chemistry of 26 October 2026; **TW3** note "Minor Point"; **TW4**
table on Tomasetti et al. (22 October 2026); **SYN** `docs/SCIENCE_SYNTHESIS.md` with extractions in `docs/literature/`
(cited as `ext:xxx §y`).

### 7.3 Primary literature behind the code

Carbonate-system constants (options; full references in `src/ui/settings/optionInfo.ts`): Roy et al. (1993) *Mar.
Chem.* 44:249–267; Goyet & Poisson (1989) *Deep-Sea Res.* 36:1635–1654; Hansson (1973a) *Deep-Sea Res.* 20:461–478;
Mehrbach et al. (1973) *Limnol. Oceanogr.* 18:897–907; Dickson & Millero (1987) *Deep-Sea Res.* 34:1733–1743;
Millero (1979) *GCA* 43:1651–1661; Cai & Wang (1998) *Limnol. Oceanogr.* 43:657–668; Lueker, Dickson & Keeling (2000)
*Mar. Chem.* 70:105–119; Mojica Prieto & Millero (2002) *GCA* 66:2529–2540; Millero et al. (2002) *Deep-Sea Res. I*
49:1705–1723; Millero et al. (2006) *Mar. Chem.* 100:80–94; Millero (2010) *Mar. Freshwater Res.* 61:139–142; Waters,
Millero & Woosley (2014) *Mar. Chem.* 165:66–67; Sulpis, Lauvset & Hagens (2020) *Ocean Sci.* 16:847–862; Schockman &
Byrne (2021) *GCA* 300:231–245; Papadimitriou et al. (2018) *GCA* 220:55–70; Dickson (1990a) *J. Chem. Thermodyn.*
22:113–127; Khoo et al. (1977) *Anal. Chem.* 49:29–34; Waters & Millero (2013) *Mar. Chem.* 149:8–22; Dickson & Riley
(1979) *Mar. Chem.* 7:89–99; Perez & Fraga (1987) *Mar. Chem.* 21:161–168; Uppström (1974) *Deep-Sea Res.* 21:161–162;
Lee et al. (2010) *GCA* 74:1801–1811; Kuliński et al. (2018) *Mar. Chem.* 204:11–19; seacarb (R package on CRAN;
version 3.4.3 used for validation).

Fixed formulations: Weiss (1974) *Mar. Chem.* 2:203–215; Weiss & Price (1980) *Mar. Chem.* 8:347–359; Dickson (1990b)
*Deep-Sea Res.* 37:755–766; Millero (1995) *GCA* 59:661–677; Millero (1983) in *Chemical Oceanography* vol. 8 ch. 43;
Yao & Millero (1995) *Aquat. Geochem.* 1:53–88; Millero, Plese & Fernandez (1988) *Limnol. Oceanogr.* 33:269–274;
Clegg & Whitfield (1995) *GCA* 59:2403–2421; Mucci (1983) *Am. J. Sci.* 283:780–799; Ingle (1975) *Mar. Chem.*
3:301–319; Riley & Tongudai (1967) *Chem. Geol.* 2:263–269; Morris & Riley (1966) *Deep-Sea Res.* 13:699–705; Riley
(1965) *Deep-Sea Res.* 12:219–220; Hansson (1973b) *Deep-Sea Res.* 20:479–491; Dickson (1984) *GCA* 48:2299–2308;
Takahashi, Williams & Bos (1982) GEOSECS Pacific Expedition vol. 3; Tiesinga et al. (2021) *Rev. Mod. Phys.* 93:025010;
Millero & Poisson (1981) *Deep-Sea Res.* 28A:625–629; Fofonoff & Millard (1983) UNESCO Tech. Pap. Mar. Sci. 44;
Saunders (1990) *WOCE Newsl.* 10:10.

Methods and buffer factors: Dickson (1981) *Deep-Sea Res.* 28A:609–623; DOE (1994) ORNL/CDIAC-74; Dickson, Sabine &
Christian (2007) PICES Spec. Publ. 3; Zeebe & Wolf-Gladrow (2001) Elsevier Oceanogr. Ser. 65; Lewis & Wallace (1998)
ORNL/CDIAC-105; van Heuven et al. (2011) ORNL/CDIAC-105b; Humphreys et al. (2022) *GMD* 15:15–43; Orr et al. (2018)
*Mar. Chem.* 207:84–107; Munhoven (2013) *GMD* 6:1367–1388; Revelle & Suess (1957) *Tellus* 9:18–27; Egleston, Sabine &
Morel (2010) *GBC* 24:GB1002; Álvarez et al. (2014) *Ocean Sci.* 10:69–92; Frankignoulle, Canon & Gattuso (1994)
*Limnol. Oceanogr.* 39:458–462; Humphreys et al. (2018) *Mar. Chem.* 199:1–11; Ware, Smith & Reaka-Kudla (1992) *Coral
Reefs* 11:127–130.

Air–sea exchange (parameterisation references from `src/processes/airsea.ts`): Wanninkhof (2014) *Limnol. Oceanogr.:
Methods* 12:351–362; Wanninkhof (1992) *JGR* 97:7373–7382; Nightingale et al. (2000) *GBC* 14:373–387; Ho et al.
(2006) *GRL* 33:L16611; Raymond & Cole (2001) *Estuaries* 24:312–317; Cole & Caraco (1998) *Limnol. Oceanogr.*
43:647–656; Borges et al. (2004) *Estuaries* 27:593–603; O'Connor & Dobbins (1958) *Trans. ASCE* 123:641–684; Garcia &
Gordon (1992) *Limnol. Oceanogr.* 37:1307–1312; Benson & Krause (1984) *Limnol. Oceanogr.* 29:620–632; Jones et al.
(2014) *GBC* 28:1163–1178.

Stoichiometry: Wolf-Gladrow et al. (2007) *Mar. Chem.* 106:287–300; Redfield, Ketchum & Richards (1963) in *The Sea*
vol. 2; Froelich et al. (1979) *GCA* 43:1075–1090; Atkinson & Smith (1983) *Limnol. Oceanogr.* 28:568–574; Anderson
(1995) *Deep-Sea Res. I* 42:1675–1680.

Secondary citations that appear only through other papers (Wanninkhof et al. 2009 and Deike 2022 via HAL; Mann et al.
2009a and Waldbusser et al. 2011a via WAL; Galtsoff via FOD) are cited "as cited by" and are not listed.

---

## 8. Glossary

- **Total alkalinity (TA)** — excess of proton acceptors (bases of weak acids with pK ≥ 4.5 at 25 °C, zero ionic
  strength) over proton donors, in mol H⁺ equivalent per kg of seawater (Dickson 1981).
- **Explicit conservative alkalinity** — TA as a charge balance of conservative ions; a process changes TA by
  2ΔCa²⁺ + ΔNH₄ᵀ − ΔNO₃⁻ − ΔPO₄ᵀ − 2ΔSO₄ᵀ (Wolf-Gladrow et al. 2007).
- **DIC** — [CO₂*] + [HCO₃⁻] + [CO₃²⁻] per kg of seawater; conservative on mixing by mass.
- **CO₂*** — dissolved CO₂ plus H₂CO₃; [CO₂*] = K₀·fCO₂ (Weiss 1974).
- **pCO₂, fCO₂, xCO₂** — partial pressure, fugacity (non-ideal correction) and dry-air mole fraction; different
  quantities (Weiss 1974; Weiss & Price 1980).
- **Ω** — [Ca²⁺][CO₃²⁻]/K*sp for calcite or aragonite (Mucci 1983).
- **Revelle factor** — (∂ ln pCO₂/∂ ln DIC) at constant TA (Revelle & Suess 1957).
- **Egleston γ, β, ω** — inverse sensitivities of ln[CO₂*], ln[H⁺], ln Ω to DIC or TA (Egleston et al. 2010).
- **β (isocapnic)** — (∂DIC/∂TA) at constant pCO₂ = 1/Q; not Egleston's β_DIC (Humphreys et al. 2018).
- **s (isoline slope)** — ΔTA/ΔDIC along constant pCO₂ = Q = 1/β; ≈1.1–1.25 here, not 1.
- **ψ** — mol CO₂ released per mol CaCO₃ precipitated once pCO₂ returns to its initial value; 2β − 1 (Frankignoulle et
  al. 1994).
- **Closed-system CO₂* rise** — dissolved CO₂ increase per mol CaCO₃ before gas exchange (Zeebe's ≈0.03).
- **Committed / realised / exported / deferred exchange** — at full re-equilibration (L4); already happened (L3, L5b);
  carried out unequilibrated (L5); not realised within the horizon (L6) (synthesis B6; HAL p.5–7).
- **τ_eq, τ_res** — CO₂ equilibration time h·DIC/(k·RF·[CO₂*]); flushing time of the box.
- **k, k₆₀₀, Schmidt number** — gas-transfer velocity, its value at Sc = 600, and the viscosity-to-diffusivity ratio
  used to scale it (Wanninkhof 2014).
- **Counterfactual, incremental (L8)** — the same system without the reef; reef minus counterfactual.
- **Durable (L7)** — the part of the atmospheric effect that persists over the horizon.
- **Stock versus removal** — a carbon stock is a removal only if building it took up more CO₂ from the air than it
  released (HES p.1185).
- **Additionality, permanence** — would not have happened anyway; lasts long enough (≥ centuries, HAL p.2; ≥ 100 yr, PER
  p.7).
- **TAZ** — taphonomically active zone, where dead shell is still broken down and dissolved.
- **Biodeposition** — faeces and pseudofaeces of filter feeders; traps measure gross deposition, not burial.
- **NCC, NCP** — net community calcification and production; pairs split by CaCO₃-eq = −ΔTA/2 and DIC_org = ΔDIC − ΔTA/2.
- **AOU, RQ, PQ** — apparent oxygen utilisation; respiratory and photosynthetic quotients.
- **Redfield ratio** — C:N:P = 106:16:1 (Redfield et al. 1963); convenient but not mandated (HES p.1187).
- **Denitrification, DNRA, pyrite burial** — nitrate to N₂ (+1 TA per N); nitrate to NH₄⁺ (+2 TA per N while it stays
  NH₄⁺); sulfate reduction with FeS₂ burial (+2 TA per S while buried).
- **OAE, DOCCS, mCDR, MRV** — ocean alkalinity enhancement; direct ocean carbon capture and storage; marine CO₂ removal;
  monitoring, reporting and verification (HAL; HOO).
- **WS / SS / MA** — evidence status: well supported, single study or analogue, missing (synthesis §0.2).
