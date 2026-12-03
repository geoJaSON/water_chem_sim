# Extraction: CDR and MRV (key = `cdr_mrv`)

Documents covered:

- **A.** Halloran et al. 2025, *Frontiers in Climate*: MRV principles for abiotic marine CDR (OAE, DOCCS).
- **B.** Hooper et al. 2025, *Frontiers in Climate*: DIC removal (DOCCS) chemistry, dilution and ecological thresholds.
- **C.** Sharifian et al. 2022, *Chemical Engineering Journal*: in situ electrochemical (bipolar membrane) CaCO3 mineralization from seawater.
- **D.** Cross-document synthesis: TA:DIC comparison with oyster calcification, independent verification, simulator guidance, neutrality notes.

## 0. Conventions, provenance tags, and what is NOT in these papers

**Page numbers** are PDF pages, matching the `===== [page N] =====` markers in the text extractions. All three papers are open access under CC BY (Halloran p1, Hooper p1, Sharifian p1). Verbatim quotes are kept to short fragments that anchor a number or a contested claim.

**Provenance tags** used throughout:

| Tag | Meaning |
|---|---|
| [text] | Stated in the running text |
| [table] | Read from a table on the PDF page image (verified against the image, not just the text extraction) |
| [fig-read] | Read or digitized from a figure image. Approximate. The method is stated where used. |
| [derived] | Simple arithmetic using only numbers printed in that paper |
| [computed here] | Independent calculation made for this extraction with standard CO2SYS-type constants. **Not in the paper.** Method and inputs are in §D2. Re-run in PyCO2SYS or seacarb before use. |

**Gaps that matter for the simulator.** None of the three papers gives any of the following:

- an air–sea gas-transfer parameterization, gas-transfer velocities, wind speeds, mixed-layer depths, Schmidt numbers, Revelle/Egleston buffer factors, or ψ values;
- an equilibration-timescale formula. Halloran gives only qualitative time ranges.

None of the three contains oyster-specific rates (calcification, filtration, biodeposition, burial, respiration). Those must come from other documents. Where §D3 gives standard relations for these gaps, they are labelled as external and must be sourced from the primary literature.

---

## 0.1 Executive summary for the simulator team (neutral)

1. **Validation set for Module 1 (best in this folder).** Hooper et al. Table 1 (p4), Table 2 (p6) and Figure 4 (p6) give exact inputs: TA 2325.17, DIC 2095.78 or 209.58 µmol/kg, S 35.03, T 12.53 °C, P 0, total pH scale, seacarb. An independent solver reproduces them:
   - inflow: pH 8.102 vs 8.1, HCO3⁻ 1917.69 vs 1917.65, CO3²⁻ 164.10 vs 164.14;
   - outflow: pH 10.909 vs 10.91, HCO3⁻ 3.75 vs 3.75, CO3²⁻ 205.83 vs 205.83.

   Constants used: Lueker et al. 2000 K1/K2, Dickson 1990 KSO4, Uppström 1974 boron, Millero 1995 Kw on the seawater scale converted to total [computed here]. Two caveats:
   - The high-pH outflow is sensitive to the Kw scale convention.
   - The published "pCO2" (346.01) matches computed fCO2 (346.1) better than computed pCO2 (347.4).
2. **TA:DIC stoichiometry (core of the oyster debate).** Per mol of reaction or per mol of carbon removed:

   | Process | ΔTA : ΔDIC of water | Effect on the air at full re-equilibration |
   |---|---|---|
   | Biogenic (oyster) CaCO3 precipitation | −2 : −1 | Releases CO2: ψ = 2β − 1 per mol CaCO3 (≈ 0.70 for the Hooper/L4 water [computed here]) |
   | DOCCS (Halloran, Hooper) | 0 : −1 | Takes up ≈ 1 mol CO2 per mol DIC removed, less any alkalinity lost to precipitation |
   | Hydroxide OAE | +1 : 0 | Takes up β ≈ 0.85 mol CO2 per mol TA [computed here] |
   | Sharifian's electrochemically induced CaCO3 precipitation, acid stream recombined or reaching seawater | −2 : −1 (whole system) | Same release as oyster calcification |

   For the Sharifian route, the "captured" CaCO3 is not atmospheric removal unless the matching acid is kept out of the ocean–atmosphere carbonate system permanently. Halloran states this requirement for electrochemical acid (p4).
3. **Halloran's MRV logic** applies symmetrically to CO2 uptake (CDR) and to CO2 release (calcification):
   - The air–sea consequence of a TA/DIC perturbation is realized downstream over "several months to years" (p2).
   - Water can travel hundreds of km (p5).
   - If subducted, the consequence can be deferred for "hundreds of years" (p5).
   - Removal must be judged against a counterfactual "digital twin" (p6).
4. **Errors or imprecisions found:**
   - (i) Hooper Table 3 lists HCO3⁻ "↑" for unequilibrated OAE. This is wrong for hydroxide feedstocks: HCO3⁻ falls [computed here], and co-author Halloran's Fig. 2 shows it falling.
   - (ii) Hooper p9 says CO3²⁻ is elevated at "dilution factor of ~0–2". In fact, without gas exchange it stays >10% above ambient until DF ≈ 73 [computed here]. Hooper's own Fig. 4 shows CO3²⁻ ≈ 276 µmol/kg vs 164 ambient at DF 10.
   - (iii) Sharifian p2 claims that returning the base stream "brings net alkalinization". Their own numbers contradict this for 3 of 4 cases, including the energy-optimal upscaled cells: OH⁻ added is less than 2 × CaCO3 precipitated, so returned TA falls by 0.2–0.9 mM [derived].
   - (iv) Sharifian p3: CO2 hydroxylation (their Eq. 1) is not >10⁵ times faster than 10³ s. CO2 (de)hydration is the slow step of the carbonate system.
   - (v) Sharifian's area-normalized production (Fig. 5B, Fig. 7C cases 3–4, the conclusion's 0.64 kg CaCO3 h⁻¹ m⁻²) divides 10-cell-pair output by a single membrane's area. That is about ×10 relative to the total membrane area [derived].
5. **High-pH DOCCS discharge is vulnerable to alkalinity loss.**
   - Hooper's 90% removal outflow (pH 10.91) carries ≈1496 µmol/kg OH⁻ [computed here].
   - Brucite and artinite are expected above about pH 9.6–9.7 (Hooper p4 citing Aleta et al. 2023; Sharifian Fig. 2 [fig-read]).
   - Illustratively, precipitation that brought the outflow to pH 9.7 would cut eventual CO2 uptake from 1886 to about 583 µmol/kg [computed here; hypothetical].

---

# A. Halloran et al. 2025

## A1. Citation and summary

**Citation.** Halloran PR, Bell TG, Burt WJ, Chu SN, Gill S, Henderson C, Ho DT, Kitidis V, La Plante E, Larrazabal M, Loucaides S, Pearce CR, Redding T, Renforth P, Taylor F, Toome K, Torres R, Watson A (2025). *Seawater carbonate chemistry based carbon dioxide removal: towards commonly agreed principles for carbon monitoring, reporting, and verification.* Frontiers in Climate 7:1487138. doi:10.3389/fclim.2025.1487138. Type: Policy and Practice Review. Received 27 Aug 2024, accepted 23 Jan 2025, published 12 Feb 2025 (p1).

**Summary.** This is not an experimental or field study.
- **Design.** It reports the consensus of a single workshop held in March 2024, in London and online. There were 19 participants, 18 of whom are authors: credit suppliers, CDR programme developers, policymakers, verifiers and academics (p2). The workshop asked what "perfect" MRV looks like, what "acceptable" MRV looks like, and whether acceptable MRV is achievable today (p5–6).
- **Scope.** Deliberately restricted to abiotic marine CDR, i.e. Ocean Alkalinity Enhancement (OAE) and electrochemical Direct Ocean Carbon Capture and Storage (DOCCS), and to MRV of carbon removal only. Ecosystem impacts are excluded (p2). Biotic CDR was excluded because it needs extra factors: the fate of organic carbon, downstream nutrient effects, and non-CO2 greenhouse gases (p2).
- **Figures.** There are four conceptual figures:
  - Fig. 1: pool diagrams (p3).
  - Fig. 2: carbonate speciation before and after OAE/DOCCS at release pH 9.5, using "typical" Western English Channel conditions (Kitidis et al. 2012). The numeric inputs are not given (p4).
  - Fig. 3: schematic of verification challenges (p5).
  - Fig. 4: one-year surface particle tracks from coastlines, using a 1° NEMO model (p6).
- **Affiliations.** Five authors work for CDR or verification companies: Planetary Technologies, Captura, Isometric, Equatic, SeaO2 (p9). Funding: UK DESNZ (SeaCURE), UKRI EPSRC IAA, NERC CO2 Removal Hub (CREPE), QantX Blavatnik Prize (p8–9).

## A2. Key claims and the evidence behind each

| # | Claim | Evidence / basis | Page |
|---|---|---|---|
| A2.1 | Atmospheric CO2 removal by OAE and DOCCS happens downstream of the processing, "typically over several months to years" | Literature citation (Emerson et al. 2022 in text; Emerson & Hamme 2022 in the reference list). No new data. | p2 |
| A2.2 | CO2 removal "will typically take place over several months", during which water can travel hundreds of km | Citation plus Fig. 4 particle tracks | p5, p6 |
| A2.3 | Water subducted below the mixed layer stops removing CO2 until circulation returns it to the surface. "In some situations, this could take hundreds of years." | Assertion | p5 |
| A2.4 | The air–sea transfer rate is controlled primarily by the air–sea pCO2 gradient and wind/current turbulence. It is also influenced by temperature, bubbles and biological activity. | Citations: Wanninkhof et al. 2009; Deike 2022. No equation. | p5 |
| A2.5 | Efficiency is degraded by: (a) undissolved, buried or transported OAE minerals; (b) inorganic precipitation of Mg(OH)2 or CaCO3 at high TA/pH, which removes alkalinity and reduces CO2-removal capacity; (c) biological feedbacks, e.g. suppressing photosynthesis, *promoting biological formation of alkalinity-consuming minerals in shells*, altering nutrient cycling | Citations: Schulz et al. 2023; Bach 2024; Fakhraee et al. 2023 | p5 |
| A2.6 | DOCCS: acid lowers pH to ~4, where alkalinity is zero and all DIC becomes CO2. The CO2 is stripped and the base is recombined so TA returns to ambient. The released water's TA and final composition are unchanged; only DIC and speciation change until re-equilibration. | Process description; Fig. 1; Fig. 2 | p4–5 |
| A2.7 | For electrochemical OAE, the protons "must be disposed of" so they cannot return to surface seawater or release uncaptured CO2 | Assertion | p4 |
| A2.8 | OAE alters seawater chemistry permanently, whereas DOCCS water returns to ambient after re-equilibration. Perfect OAE MRV may need post-equilibration monitoring because feedbacks, e.g. "long-term increases in calcification", may continue. | Assertion; Fig. 2 | p7 |
| A2.9 | "Perfect" MRV is an exact measure of the total air–sea CO2 flux plus a perfect digital twin of the counterfactual. Even if achievable, it may not be desirable (cost; lifecycle emissions of intensive monitoring) | Workshop consensus | p6 |
| A2.10 | **Minimum practical MRV** (consensus): (1) continuous monitoring of discharged water, with high-quality measurement of two of DIC, TA, pCO2, pH, plus T and S, and caution about pH and/or pCO2 because their measurement uncertainty can exceed the perturbation; (2) a high-fidelity coupled physical–biogeochemical model of discharge, dilution and CO2 uptake to an agreed removal threshold; (3) near-field monitoring to verify the model, especially initial dilution, and to quantify uncertainty; (4) periodic repetition. MRV should preferably be done or overseen by an independent body. | Workshop consensus building on [C]Worthy's three pragmatic criteria | p7 |
| A2.11 | Repeat frequency is site-specific. A threshold for re-characterising a site would be valuable. Baselines depend on natural variability and background change. | Consensus | p7 |
| A2.12 | Uncertainty quantification is needed to judge validity and to *discount* credits. Biological feedbacks are the hardest part. This likely needs lab and field trials that generalize. | Consensus | p7 |
| A2.13 | Horizon matters. Over days to weeks, local ocean and atmosphere dynamics dominate uptake. Over months, vertical movement of water matters. Over years, it is "reasonable to assume" surface water has equilibrated. | Consensus | p7 |
| A2.14 | Acceptable MRV is achievable with today's tools but unlikely to be economically viable in a mature market. Needs: cheaper autonomous instruments, efficient models, a skilled workforce, and an ultimate regulator. The London Convention/Protocol may lead. | Consensus | p7–8 |
| A2.15 | Unequilibrated water crosses Exclusive Economic Zones (EEZs), which raises the question of who reports the removal | Fig. 4 caption; conclusion | p6, p8 |

## A3. Quantitative parameters

Halloran contains very few numbers. **There are no k, wind, depth, buffer-factor, ψ, flux or uncertainty values.**

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Warming limits motivating CDR | 1.5 and 2 | °C | — | Paris Agreement | p1 | Abstract |
| "Permanent" sequestration horizon | at least several centuries; in most cases millennia | yr | — | CO2 stored geologically or as alkalinity-stabilized DIC (EC 2022) | p2 | Aims, para 1 |
| Downstream removal timescale | several months to years | — | qualitative | OAE and DOCCS; cites Emerson et al. 2022 | p2 | "several months to years" |
| Typical removal duration | several months | — | qualitative | — | p5 | MRV challenges, para 1 |
| Transport distance during removal | hundreds | km | qualitative | Fig. 4 | p5 | — |
| Delay if subducted | up to hundreds of years | yr | "in some situations" | below mixed layer | p5 | — |
| DOCCS acidification endpoint | ~4 | pH | — | TA reaches zero; DIC converted to CO2 | p4 | — |
| Fig. 2 release pH | 9.5 | pH (scale not stated) | — | OAE and DOCCS; "typical" Western English Channel water; no undissolved particles or precipitates | p4 | Fig. 2 caption |
| Fig. 4 particle protocol | released monthly for 3 years; tracked 12 months | — | — | OceanParcels; NEMO 1°, 1976–2005 | p6 | Fig. 4 caption |
| MRV horizon classes | days–weeks / months / years | — | qualitative | local dynamics / vertical movement / assume equilibrated | p7 | — |
| Carbonate measurement requirement | 2 of {DIC, TA, pCO2, pH} + T + S | — | caution with pH and pCO2 | continuous, at discharge | p7 | — |
| Workshop | March 2024; 19 participants (18 authors) | — | — | London + online | p2 | — |

### A3b. What Figure 2 shows (p4) [fig-read]

**Design.** Nested squares share a bottom-left corner, and "Area of square is proportional to concentration". Pools shown: CO2 (orange), HCO3⁻ (light blue), CO3²⁻ (blue), total DIC (dark grey).
- Top row (OAE): natural state, then immediately after alkalinity enhancement, then re-equilibrated with atmospheric CO2.
- Bottom row (DOCCS): natural state, then immediately after dissolved-carbon removal, then re-equilibrated.
- Both perturbations release water at pH 9.5.

**Method.** I extracted the embedded image (1908 × 1684 px) and measured square sides from colour transitions. Horizontal and vertical scans agree within ~1 px. As an internal check, the sum of the species areas matches the DIC square within 0.4–2.3%. Squares smaller than ~40 px (the CO2 pools) are at the drawing's resolution limit and are unreliable.

| Panel | DIC (× natural DIC) | HCO3⁻ | CO3²⁻ | CO2 |
|---|---|---|---|---|
| Natural | 1.00 | 0.915 of DIC | 0.080 of DIC | ≈0.009 of DIC (unreliable, small square) |
| OAE, immediately after (pH 9.5) | 1.00 (DIC square unchanged) | 0.32 of DIC0 (× 0.35 of natural HCO3⁻) | 0.70 of DIC0 (× 8.7) | not readable (minimum-size square) |
| OAE, re-equilibrated | 1.61 (DIC square) / 1.64 (sum of species) | × 1.57 | × 2.52 | ≈ × 1.0 (same size as natural) |
| DOCCS, immediately after (pH 9.5) | 0.563 (DIC square) / 0.556 (sum) | × 0.197 | × 4.70 | not readable |
| DOCCS, re-equilibrated | 1.00 | × 1.00 | × 1.00 | × 1.00 |

**What it shows (qualitatively, and confirmed numerically above):**
- Hydroxide OAE leaves DIC unchanged at release but converts most HCO3⁻ to CO3²⁻. HCO3⁻ *decreases*.
- After re-equilibration, OAE water holds about 60% more DIC, mostly as HCO3⁻, with CO3²⁻ still about 2.5× natural and pCO2 back to atmospheric. The chemistry is permanently altered.
- DOCCS at release has about 44% less DIC. Its speciation shift resembles OAE (high CO3²⁻, low HCO3⁻ and CO2), but it returns *exactly* to the natural state after re-equilibration.
- Release pH alone (9.5 in both cases) does not identify the CDR mechanism or the amount of CO2 that will be taken up.

**Reproduction [computed here].** I used Hooper's L4 annual mean (TA 2325.17, DIC 2095.78, S 35.03, T 12.53 °C) as a stand-in for Halloran's unstated "typical WEC" inputs. Hooper and Halloran share authors and the same Kitidis et al. 2012 source, but the inputs are an assumption.
- **OAE to pH 9.5:** needs ΔTA = +1610 µmol/kg at constant DIC.
  - At release: CO3²⁻/DIC0 = 0.681, HCO3⁻/DIC0 = 0.319.
  - Re-equilibrated to the initial pCO2: DIC × 1.637, HCO3⁻ × 1.571, CO3²⁻ × 2.468, final pH 8.299.
  - Uptake 1336 µmol/kg, i.e. 0.83 mol CO2 per mol TA for this large perturbation.
- **DOCCS to pH 9.5 at constant TA:** removes 958 µmol/kg (45.7% of DIC), giving DIC × 0.543, CO3²⁻ × 4.72, HCO3⁻ × 0.189.

All of these are within ~2–4% of the digitized ratios.

### A3c. Other figures

- **Fig. 1 (p3).** Qualitative pool and arrow diagrams. The caption notes that before a perturbation, seawater pCO2 "may be slightly higher or lower than that of the atmosphere", and that this is omitted. This is a baseline/counterfactual caveat.
- **Fig. 3 (p5).** Lists the verification questions:
  - How long does the CO2 take to equilibrate?
  - Is the water staying in contact with the atmosphere?
  - Are there biological feedbacks?
  - Are there inorganic feedbacks, e.g. precipitate formation?
  - Are the minerals added for OAE dissolving?
- **Fig. 4 (p6).** One-year surface pathways from all coastlines. The caption warns that global models "do not yet represent shelf sea physics well". The figure gives the spatial scale only, not exact trajectories or EEZ crossings.

## A4. Equations and reaction stoichiometries (as written)

| Eq. | As written | Variables | Page | Assessment |
|---|---|---|---|---|
| (1) | H2CO3 + OH⁻ = HCO3⁻ + H2O | H2CO3 stands for dissolved CO2 (the text says "CO2 dissolved in seawater, present in the form of carbonic acid") | p3 | Correct. In TA:DIC terms, adding OH⁻ gives ΔTA = +1, ΔDIC = 0. Simulator: use CO2* = CO2(aq) + H2CO3. |
| (2) | H2CO3 ↔ H⁺ + HCO3⁻ ↔ 2H⁺ + CO3²⁻ | — | p3 | Correct (the K1, K2 equilibria) |
| text | H2O → OH⁻ + H⁺ (electrochemical water dissociation) | — | p4 | Correct. The acid and base must be accounted for separately (see A2.7). |

**No flux, equilibration-timescale, efficiency or uncertainty equations are given.**

**Simplification to note (p2).** Halloran says alkalinity converts CO2 "to a non-CO2 form so it can no longer exchange with the atmosphere". That is a simplification. HCO3⁻ and CO3²⁻ stay in rapid equilibrium with CO2*. Storage persists because the *alkalinity anomaly* persists. If TA is later removed (e.g. by CaCO3 formation), CO2 is released again. Halloran makes exactly that point on p5.

## A5. Carbonate-system methods

- **Software, constants, pH scale:** not stated. Fig. 2 rests on unspecified "underpinning calculations" with WEC-typical inputs (p4).
- **Gas exchange:** no parameterization. Only qualitative controls are listed (p5).
- **Modelling:** recommends a "high fidelity coupled physical-biogeochemical model" in line with Ho et al. 2023 (p7). Fig. 4 uses OceanParcels with NEMO 1° (GOSI9 eORCA1, Blaker 2023) (p6).
- **Measurement guidance:** two carbonate parameters plus T and S. Avoid relying on pH and/or pCO2 alone, because of uncertainty propagation (p7).

## A6. Guidance for simulator modules

**Module 1 (chemistry engine)**
- Show a warning, with uncertainty propagation, whenever the input pair includes pH or pCO2. Halloran specifically flags that pH/pCO2-based characterizations can carry uncertainty larger than the perturbation (p7).
- Offer TA–DIC as the default pair for MRV-type calculations.

**Module 2 (process lab)**
- Add presets "OAE → pH 9.5" and "DOCCS → pH 9.5", each with a "re-equilibrate" button. Validation: reproduce §A3b ratios within ~±4%. State that the initial chemistry is the L4 stand-in.
- The running CO2 total must separate four quantities, because Halloran's whole argument is that (b) ≠ (c) for months:
  - (a) carbon removed from or added to the water;
  - (b) realized air–sea flux to date;
  - (c) committed flux at full re-equilibration;
  - (d) committed-but-exported or deferred flux.
- Include alkalinity-loss feedbacks as separate vectors: inorganic CaCO3 (−2, −1), Mg(OH)2 (−2, 0), and *biogenic shell formation* (−2, −1). Halloran names the last as a feedback that reduces removal capacity (p5).

**Module 3 (time and exchange)**
- Report results at Halloran's horizons: days–weeks, months, years (p7).
- Track water that leaves the box unequilibrated (p5), with a user-set *subduction* fraction that defers flux for ≥ centuries (p5).
- Flag boundary or EEZ crossings (p6, p8).

**Module 4 (reef box model)**
Mirror the minimum MRV set (p7):
- inflow and outflow carbonate monitoring (two parameters plus T, S);
- a model of downstream equilibration to an agreed threshold;
- near-field verification;
- periodic re-verification;
- uncertainty large enough to discount credits;
- independent oversight.

The reef-vs-control design is the practical analogue of Halloran's "digital twin" counterfactual (p6).

## A7. Caveats, disputes, weaknesses

- It is the consensus of one workshop, and the authors call it "a starting point for further work" (p8). No data are presented. The "months to years" timescale is cited, not derived.
- Industry affiliations of five authors are declared (p9).
- Fig. 2 inputs are not disclosed, so it can be used only as a loose validation target (§A3b).
- Fig. 4 relies on a 1° model that does not resolve shelf physics (p6). Coastal residence and export are therefore not quantified.
- Explicitly abiotic in scope (p2). Applying it to oyster reefs requires the factors Halloran set aside: organic-carbon fate, nutrient effects, and non-CO2 GHGs.
- Reference inconsistency: the text cites "Emerson et al., 2022"; the reference list gives Emerson & Hamme (2022) (p9).
- The "non-CO2 form" simplification (A4).

---

# B. Hooper et al. 2025

## B1. Citation and summary

**Citation.** Hooper G, Findlay HS, Bell TG, Wilson RW, Halloran PR (2025). *Removal of dissolved inorganic carbon from seawater for climate mitigation: potential marine ecosystem impacts.* Frontiers in Climate 7:1528951. doi:10.3389/fclim.2025.1528951. Type: Perspective. Received 15 Nov 2024, accepted 9 Jul 2025, published 31 Jul 2025, corrected 6 Aug 2025 (p1).

**Summary.** A perspective and review with no new experiments.
- **DOCCS definition.** Electrochemically generated acid lowers seawater to ~pH 4. CO2 is vacuum-stripped. The base is recombined to restore TA. The low-DIC, high-pH discharge then re-equilibrates downstream over months to years (p2).
- **Illustrative calculations.** Run with seacarb (Gattuso et al. 2024, R package v3.3.0) for the Western English Channel L4 annual mean (Kitidis et al. 2012): S 35.03, T 12.53 °C, P 0 bar, TA 2325.17 and DIC 2095.78 µmol/kg. They assume 90% DIC removal (Table 1, p4) and model dilution with ambient water (Table 2, Fig. 4, p6).
- **Supplementary material** (tropical and polar waters) is referenced (p3–4) but not in the folder.
- **Ecology sections** review analogue evidence (ocean acidification, OAE, eutrophic high-pH systems) for low-DIC and high-pH thresholds (p7–9). They end with research gaps and recommendations (p9–11).
- **Funding:** DESNZ SeaCURE; UKRI. No conflicts declared (p11).

## B2. Key claims and evidence

| # | Claim | Evidence | Page |
|---|---|---|---|
| B2.1 | DOCCS discharge keeps ambient TA, because base added equals acid added. DIC is low, pH high, and speciation shifts toward CO3²⁻ | Table 1 (seacarb) | p3–4 |
| B2.2 | DIC and TA mix linearly; pCO2, HCO3⁻, CO3²⁻, pH and Ω do not | Table 2; Fig. 4; citations to Dickson et al. 2007 and Wolf-Gladrow et al. 2007 | p3–4, p6 |
| B2.3 | The calculations ignore high-pH precipitation. Per Aleta et al. 2023, dolomite dominates below pH 9.7 and artinite and brucite above 9.7. Precipitation could remove alkalinity and reduce CO2 uptake. Modelling without precipitation may mis-characterize chemistry at pH > ~9. | Citations | p4–5, p10 |
| B2.4 | Pre-equilibration (sparging, cascades) reduces the perturbation but "essentially turns DOCCS into DACCS" | Argument | p5 |
| B2.5 | DOCCS is the opposite of ocean acidification. OAE and DOCCS share the high-pH speciation shift, but DIC rises in OAE and falls in DOCCS | Table 3 | p5, p7 |
| B2.6 | Eutrophic high-pH environments are partial natural analogues, because there pH rises through DIC removal rather than alkalinity addition | Citations | p6 |
| B2.7 | Thresholds from analogue studies (B3) for phytoplankton, macroalgae, seagrass, non-phototrophs and fish | Citations | p7–8 |
| B2.8 | CCMs help only while the CO2 + HCO3⁻ pool remains. At DF < ~1, CCMs are "unlikely to provide much benefit" | Argument plus Fig. 4 | p8 |
| B2.9 | Ω is high near the outfall (DF ~0–2), which could locally reduce dissolution of existing CaCO3. Calcifier responses are "likely to be varied" (Bednaršek et al. 2025) | Fig. 4; citations | p9 |
| B2.10 | Recommended methods: DIC removal plus alkalinity addition (Hansen et al. 2007 style); closed systems or continuous supply; filter samples before DIC/TA analysis (Schulz et al. 2023); plume dilution modelling coupled to chemistry; context dependence (offshore vs coastal, diel, seasonal) | Recommendations | p9–11 |
| B2.11 | CO2 uptake takes months to years (citing Halloran 2025), while dilution is faster but scale-dependent. At point-source scale, the perturbation may persist only within "a few meters" | Citations | p10 |
| B2.12 | Impacts are likely more severe at high removal (ca. >90%) and large scale. Large-scale deployment relative to dilution rates would be "irresponsible" until more work is done | Conclusion | p11 |

## B3. Quantitative parameters

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Inflow pH | 8.1 | total scale | — | L4 annual mean; S 35.03, T 12.53 °C, P 0 | p4 | Table 1, "Inflow" row |
| Inflow DIC | 2095.78 | µmol/kg | — | same | p4 | Table 1 |
| Inflow TA | 2325.17 | µmol/kg | — | same | p4 | Table 1 |
| Inflow HCO3⁻ | 1917.65 | µmol/kg | — | same | p4 | Table 1 |
| Inflow CO3²⁻ | 164.14 | µmol/kg | — | same | p4 | Table 1 |
| Inflow pCO2 | 346.01 | µatm | — | same | p4 | Table 1 |
| Inflow CO2* (= DIC − HCO3⁻ − CO3²⁻) | 13.99 | µmol/kg | — | same | p4 | [derived] |
| Outflow pH | 10.91 | total scale | — | 90% DIC removal; same T, S | p4 | Table 1, "Outflow" row |
| Outflow DIC | 209.58 | µmol/kg | — | 90% removal | p4 | Table 1 |
| Outflow TA | 2325.17 | µmol/kg | — | unchanged | p4 | Table 1 |
| Outflow HCO3⁻ | 3.75 | µmol/kg | — | — | p4 | Table 1 |
| Outflow CO3²⁻ | 205.83 | µmol/kg | — | — | p4 | Table 1 |
| Outflow pCO2 | 0.001 | µatm | — | — | p4 | Table 1 |
| DIC removal efficiency (scenario) | 90 | % | — | Table 1; Fig. 2; Fig. 3 says "ca. 90%" | p4–5 | Table 1 title |
| DIC removed | 1886.20 | µmol/kg | — | 2095.78 − 209.58 | p4 | [derived] |
| Fig. 1 Bjerrum inputs | DIC 2095.78; S 35.03; T 12.53; P 0 | µmol/kg; psu; °C; bar | — | seacarb | p3 | Fig. 1 caption |
| Bjerrum crossover pH (CO2/HCO3⁻; HCO3⁻/CO3²⁻) | ≈6.0; ≈9.2 | pH | ±0.1 [fig-read] | Fig. 1 | p3 | [fig-read]; computed pK1* 5.966, pK2* 9.170 [computed here] |
| Fig. 2 pie labels | DIC = 210, pH = 10.9 (discharge); DIC = 2096, pH = 8.1 (ambient) | µmol/kg; pH | — | — | p4 | Fig. 2 labels |
| Mixed DIC, DF 0.1 (1:0.1) | 381.05 | µmol/kg | — | TA 2325.17 | p6 | Table 2 |
| Mixed DIC, DF 1 | 1152.68 | µmol/kg | — | TA 2325.17 | p6 | Table 2 |
| Mixed DIC, DF 10 | 1924.31 | µmol/kg | — | TA 2325.17 | p6 | Table 2 |
| Mixed DIC, DF 100 | 2077.1 | µmol/kg | — | TA 2325.17 | p6 | Table 2 |
| Mixed DIC, DF 1000 | 2093.9 | µmol/kg | — | TA 2325.17 | p6 | Table 2 |
| Peak CO3²⁻ during dilution | ≈820 | µmol/kg | ±10 [fig-read] | at DF ≈ 0.69 | p6 | Fig. 4 top [fig-read]; computed 818.9 at DF 0.69 [computed here] |
| Peak Ω calcite | ≈19.6 | — | ±0.2 [fig-read] | DF ≈ 0.70 | p6 | Fig. 4 bottom [fig-read]; computed 19.50 [computed here] |
| Peak Ω aragonite | ≈12.5 | — | ±0.2 [fig-read] | DF ≈ 0.69 | p6 | Fig. 4 [fig-read]; computed 12.46 [computed here] |
| Ω calcite / aragonite at DF→0 | ≈5 / ≈3.3 | — | steep, hard to read [fig-read] | outflow | p6 | computed 4.90 / 3.13 at DF 0 [computed here] |
| Fig. 4 at DF 0.5 | CO3²⁻ 769; HCO3⁻ 68; pH 10.16; Ωcal 18.4; Ωar 11.8 | µmol/kg; — | [fig-read] | — | p6 | — |
| Fig. 4 at DF 1.0 | CO3²⁻ 769; HCO3⁻ 385; Ωcal 18.3; Ωar 11.7; pH ≈9.42 (read at DF 1.05) | — | [fig-read] | — | p6 | — |
| Fig. 4 at DF 2.0 | CO3²⁻ 579; HCO3⁻ 889; pCO2 26 µatm; Ωcal 13.8; Ωar 8.9; pH 8.99 | — | [fig-read] | — | p6 | — |
| Fig. 4 at DF 2.5 | CO3²⁻ 520; HCO3⁻ 1037; pCO2 33; Ωcal 12.4; Ωar 8.0; pH 8.85 | — | [fig-read] | — | p6 | — |
| Fig. 4 at DF 5.0 | CO3²⁻ 371; HCO3⁻ 1409; pCO2 84; Ωcal 8.9; Ωar 5.7; pH 8.60 | — | [fig-read] | — | p6 | — |
| Fig. 4 at DF 7.5 | CO3²⁻ 309; HCO3⁻ 1561; pCO2 124; pH 8.47 | — | [fig-read] | — | p6 | — |
| Fig. 4 at DF 9.9 | CO3²⁻ 276; HCO3⁻ 1641; pCO2 153; Ωcal 6.6; Ωar 4.2; pH 8.41 | — | [fig-read] | — | p6 | — |
| Precipitate regimes in high-pH seawater | dolomite < pH 9.7; artinite and brucite > pH 9.7 | pH | — | Aleta et al. 2023 | p4 | text |
| pH above which ignoring precipitation may mis-characterize chemistry | ca. 9 | pH | — | — | p10 | text |
| Typical surface seawater pH | about 8.1 | pH | — | — | p5 | text |
| Phytoplankton DIC limitation | < 0.5 | mM | — | DIC manipulated at constant pH | p7 | text |
| Macroalgal growth reduction | 150 | µM DIC | — | two studies (Andría et al. 2001; Jiang et al. 2016) | p7 | text |
| Upper growth limit for primary producers (phytoplankton, macroalgae, seagrass) | ca. 9 | pH | — | review | p8 | text |
| Non-phototroph impacts | "above pH 8" | pH | vague (ambient is ~8.1) | review | p8 | text |
| Phytoplankton growth impacted when pCO2 falls below | ca. 100 | µatm | DIC > 1.3 mM in all those studies | high-pH studies | p8 | text |
| CCM benefit lost | DF < ~1 | — | — | DOCCS discharge | p8 | text |
| Ca²⁺ in seawater; median inland water | 10; 0.65 | mM | — | Pinheiro et al. 2021 | p8 | text |
| Elevated CO3²⁻ and Ω near outfall | DF ~0–2 (as stated) | — | **see B4/B7: understated** | — | p9 | "dilution factor of ~ 0 - 2" |
| Phosphate precipitated at pH 9 | up to 20 | % | — | photosynthesis-induced (Olsen et al. 2006) | p10 | text |
| Spatial extent at point-source scale | a few | m | — | comparable to sewage outfalls | p10 | text |
| Removal level at which impacts are more severe | ca. >90 | % | — | — | p11 | text |
| Re-equilibration timescale | months to years | — | — | citing Halloran 2025 | p2, p10 | text |
| Ocean inorganic carbon; ratio to atmosphere | ~38,000 Gt C; >60× | — | — | citations | p1 | text |
| Inorganic C per volume, seawater vs air | ~100–150× | — | — | Karunarathne et al. 2025 | p2 | text |
| DIC converted to CO2 at pH ~4 | 100 | % | approximation (≈99% [computed here]) | — | p2 | text |
| seacarb version | 3.3.0 | — | — | Gattuso et al. 2024 | p13 | reference list |

**Fig. 4 digitizing method.** I extracted the 3426 × 2688 px image. The y-axis was calibrated on the TA line (2325.17) and on Table 2 DIC at DF 9.9; the x-axis on the tick labels. As a check, the digitized DIC matches the Table 2 mixing equation within ±2 µmol/kg at DF 0.1–5, and pH at DF 0 reads 10.91. The digitized values match my independent mixing-line calculation within ~1% (§D2).

## B4. Equations and stoichiometries (as written)

| Item | As written / implied | Page | Assessment |
|---|---|---|---|
| Eq. (1) | Total DIC = CO2(aq) + HCO3⁻(aq) + CO3²⁻(aq) (µmol kg⁻¹) | p2 | Correct (CO2(aq) here means CO2*) |
| Mixing (Table 2 note, not written as an equation) | C_mix = (C_DD + DF·C_ASW)/(1 + DF) for C = DIC, TA; DF = parts of ambient seawater per part of discharge | p6 | Reproduces all five Table 2 rows exactly [derived]. Mass-weighted; densities assumed equal. |
| Ω (verbal) | supersaturated when >1, undersaturated when <1 | p8 | Correct |
| DOCCS path (Fig. 3) | (1) acid: TA ↓ at constant DIC, to ~0; (2) strip: DIC ↓ ~90% at constant TA; (3) base, "same molar quantities as the acid": TA ↑ back to ambient at constant DIC; (4) re-equilibration: DIC ↑ at constant TA back to ambient | p5 | Correct vector algebra. Net per cycle: ΔTA = 0, ΔDIC = −1886.2 µmol/kg, and full re-equilibration restores +1886.2 [derived]. |

**Errors and imprecisions:**

1. **Table 3, OAE "Uneq" HCO3⁻ = ↑ (p7). Wrong for hydroxide or oxide feedstocks.** At constant DIC, added OH⁻ converts HCO3⁻ to CO3²⁻ (Sharifian Eq. 2), so HCO3⁻ falls.
   - [computed here] for L4 water, +100 µmol/kg OH⁻ gives ΔHCO3⁻ −62.9, ΔCO3²⁻ +67.6, ΔCO2* −4.7 µmol/kg.
   - Halloran et al. 2025 Fig. 2 (same senior author) shows HCO3⁻ shrinking to ~0.35× (§A3b).
   - The entry is right only for carbonate or bicarbonate feedstocks. [computed here] dissolving 100 µmol/kg CaCO3 (+200 TA, +100 DIC) gives ΔHCO3⁻ +32.7.
   - Footnote b corrects only the DIC entry. Suggested fix: "↓ (hydroxide/oxide); ↑ (carbonate/bicarbonate)".
2. **p9 claim that CO3²⁻ is elevated at "dilution factor of ~0–2" understates the extent.**
   - Hooper's own Fig. 4 shows CO3²⁻ ≈ 276 µmol/kg at DF ≈ 10, against 164 ambient.
   - [computed here] without gas exchange, CO3²⁻ stays above ambient at every DF: it is 1.67× ambient at DF 10, within 10% only at DF ≈ 73, and within 1% at DF ≈ 725. Ω calcite is 6.54 at DF 10, 4.19 at DF 100, and 3.91 ambient.
   - Correct statement: CO3²⁻ and Ω are maximal at DF ≈ 0.5–1 (peak at DF ≈ 0.69) and remain elevated until dilution exceeds about two orders of magnitude or CO2 uptake occurs.
3. **Minor.** "converts 100% of seawater DIC into CO2" at pH ~4 (p2). [computed here] CO2* is 98.9% of DIC at pH 4.0 and 96.7% at pH 4.5 (L4 T, S). Harmless.
4. **Minor terminology.** The acid and base are "generated via seawater electrolysis" (Fig. 3 caption, p5). Sharifian uses bipolar-membrane electrodialysis, where water splits at the membrane rather than at the electrodes. No chemical consequence.

## B5. Carbonate-system methods

- **Software:** seacarb (Gattuso et al. 2024; R package 3.3.0) (p3–6, p13).
- **Scale:** pH on the total scale (Table 1 header; Fig. 3; Fig. 4).
- **Inputs:** DIC, TA, S = 35.03, T = 12.53 °C, P = 0 bar (Table 1 note). Phosphate and silicate are not mentioned (implicitly 0).
- **Constants: not stated.** [computed here] Table 1 is reproduced to the printed precision with:
  - K1/K2: Lueker et al. 2000
  - KSO4: Dickson 1990
  - KF: Perez & Fraga 1987
  - Total boron: Uppström 1974
  - Kw: Millero 1995, on the seawater scale converted to total, as in CO2SYS
  - K0: Weiss 1974

  With Lee et al. 2010 boron, inflow pH would be 8.097 and HCO3⁻ 1919.48, which does not match. That Table 1 matches these choices suggests (but does not prove) that seacarb's default constant choices were used.
- **pCO2 vs fCO2.** The published "pCO2" 346.01 matches computed fCO2 (346.1, 0.04% difference) better than computed pCO2 (347.4, 0.4%). Whether the column is pCO2 or fCO2 cannot be determined from the paper.
- **No gas-exchange model; no precipitation; no ecological dose–response model.**

## B6. Guidance for simulator modules

**Module 1:** Use Table 1 (both rows), Table 2, Fig. 1 and Fig. 4 as regression tests (§D3, V1–V5).
- Report fCO2 and pCO2 separately.
- Expose a Kw-convention switch, or document which convention is used. For the outflow, the two conventions give pH 10.909 vs 10.904 and HCO3⁻ 3.75 vs 3.80 [computed here].

**Module 2:**
- Add a "DOCCS (acid–strip–base)" preset, with removal fraction defaulting to 0.90 (Table 1), drawn as Fig. 3's rectangle path on the TA–DIC diagram.
- Add a "mix with ambient" operator using the Table 2 equation.
- Show that the total DIC deficit is conserved under mixing (deficit × mass = 1886.2 µmol at every DF, before any gas exchange [computed here]). Per-kg uptake "potential" falls with dilution (Fig. 2 arrows, p4), but the total does not.

**Module 3 (plume exposure overlays)** [computed here; assumes no gas exchange during dilution, so these are upper bounds on extent]:
- pH > 9 persists to DF ≈ 1.94.
- pCO2 < 100 µatm persists to DF ≈ 5.97.
- DIC < 0.5 mM persists to DF ≈ 0.18 [derived from the mixing equation].
- DIC < 1.3 mM persists to DF ≈ 1.37 [derived].
- The 150 µM macroalgal threshold is never reached: the undiluted outflow is 209.58 µmol/kg.

Model re-equilibration (months–years) separately from dilution (faster, scale-dependent) (p10).

**Module 4:** Hooper gives no oyster rates. The relevant points are:
- Near a DOCCS or OAE outfall, Ω can reach ~19.5 (calcite) and ~12.5 (aragonite) at DF ≈ 0.7.
- Bivalve calcification is reduced under DIC-limiting conditions (Thomsen et al. 2015, cited p7).
- Calcifier responses to high pH are "likely to be varied" (p9).

Flag these as evidence gaps if a project co-locates reefs with mCDR discharges.

## B7. Caveats, disputes, weaknesses

- Illustrative calculations for one site. The tropical and polar supplementary calculations are not in the folder.
- **Precipitation ignored** (acknowledged, p4, p10).
  - [computed here] the outflow at pH 10.91 holds ≈1496 µmol/kg OH⁻ and 413.5 µmol/kg B(OH)4⁻, so most of its TA is non-carbonate.
  - Brucite and artinite are expected above pH ~9.6–9.7 (Hooper p4; Sharifian Fig. 2 [fig-read]).
  - Table 1's outflow and Fig. 4's near field are therefore an upper bound on CO2-uptake capacity.
  - [computed here] illustrative sensitivity: if Mg(OH)2 precipitation lowered the outflow to pH 9.7 at constant DIC, TA would fall by ≈1487 µmol/kg (≈743 µmol/kg Mg(OH)2), and eventual uptake would be ≈583 instead of 1886 µmol/kg (31%). For pH 10.0: TA −1354, uptake ≈702 (37%). This is hypothetical; extent and kinetics are unknown.
- Thresholds come from analogue studies with different manipulations (DIC-only, pH-only, drift). Hooper says they should be used "only to generate hypotheses" (p9). "Impacts above pH 8" (p8) is vague.
- Table 3 HCO3⁻ sign error, and the "DF ~0–2" understatement (B4).
- Constants are not reported, and the pCO2/fCO2 column is ambiguous (B5).
- No time-dependent CO2 uptake is modelled, so the paper cannot say where or when the 1886 µmol/kg is taken up. That is the Halloran problem.

---

# C. Sharifian et al. 2022

## C1. Citation and summary

**Citation.** Sharifian R, Boer L, Wagterveld RM, Vermaas DA (2022). *Oceanic carbon capture through electrochemically induced in situ carbonate mineralization using bipolar membrane.* Chemical Engineering Journal 438:135326. doi:10.1016/j.cej.2022.135326. Available online 17 Feb 2022; CC BY (p1).

Note: the folder file name ("Oceanic carbon capture with membranes") is not the article title.

**Summary.** A laboratory electrochemical study (TU Delft / Wetsus).
- **Concept.** Bipolar-membrane electrodialysis (BPMED) creates an *in situ* pH swing in seawater flowing through the cell. CaCO3 (mainly aragonite, confirmed by Raman) precipitates from the alkaline (base) stream. This is the "alkalinization route" (Fig. 1B), as opposed to the "acid route" (Fig. 1A), in which CO2 gas is stripped from the acid stream through a membrane contactor.
- **Simulations.** Visual MINTEQ 3.1 was used to choose a base-pH window of 9.6–10 (Fig. 2, at 25 °C) and to estimate the thermodynamic minimum energy.
- **Conditions.** 23 ± 2 °C, ambient pressure, single-pass continuous flow.
  - Synthetic seawater (Table 1; DIC ~2.15 mM; no boron, Sr or Br).
  - Filtered (10 µm) real Wadden Sea water (DIC 2.7 mM, 35 mS/cm). Its full composition is in Table S7, which is not in the folder.
- **Cells.**
  - A six-compartment cell with one BPM (22 cm², 1 cm compartments): 10–50 mA/cm² for 15 min, plus 120 min runs at 10 and 40 mA/cm².
  - An upscaled REDstack cell with 10 BPM–CEM pairs (100 cm² each, 400 µm spacers): 5 mA/cm², 68 ml/min per compartment, 30 min.
- **Replication and analysis.** At least three replicates. DIC by HCl titration; Ca and Mg by ICP; SEM/EDS for fouling.
- **Headline results.**
  - DIC capture: 60% (real seawater) to 85% (synthetic).
  - Energy: 318 ± 29 kJ/mol CaCO3 (≈0.88 kWh/kg) for real seawater.
  - Thermodynamic minimum: ≈35 kJ/mol CaCO3.
- **Atmospheric CO2 removal is not quantified anywhere in the paper.**

## C2. Key claims and evidence

| # | Claim | Evidence | Page |
|---|---|---|---|
| C2.1 | In situ BPMED alkalinization precipitates aragonite at base pH 9.6–10, capturing 60% (real) to 85% (synthetic) of feed DIC, with minor Mg(OH)2 | Fig. 7; Raman (Fig. S2) | p1, p8 |
| C2.2 | The optimum base-pH window is < 10, to avoid hydroxide (especially brucite) precipitation. 9.6–10 is chosen because CaCO3 SI still rises slightly between 9.3 and 10 | MINTEQ, Fig. 2 | p3 |
| C2.3 | 318 ± 29 kJ/mol CaCO3 for real seawater in the 10-pair stack. Described as "less than half" of the previous lowest and the lowest ever for electrochemical carbonate removal | Fig. 6B; literature comparison | p1, p7, p9 |
| C2.4 | Thermodynamic minimum ≈35 kJ/mol CaCO3 for ΔpH = 5.5 (base 10.0, acid 4.5), from V_BPM = 0.059 ΔpH ≈ 0.3245 V. Ex situ ΔpH 14 needs 0.83 V | Eq. S4 (SI); text | p6, p10 |
| C2.5 | BPM overpotential is >55% of the energy; ~90% of electrical energy is used in the BPM (case 3). A thermodynamic water-dissociation voltage would cut energy by ×3 | Fig. 6 | p7–8, p10 |
| C2.6 | Raising DIC removal from 65% to 95% would cut energy by 59% | Model | p8 |
| C2.7 | Simulated removal range is 63% (open system) to 97% (closed system) | MINTEQ (Tables S10–S11) | p8 |
| C2.8 | The acid route is "more straightforward as negative emission technology". The alkalinization route "could act also as circular oceanic CO2 capture" when the acid is used elsewhere (desalination, industry). Returning only the base stream "brings net alkalinization to the ocean". | Assertion, no calculation. **Contested: see C7 and D1.** | p2 |
| C2.9 | At 0.46 kg CO2-eq/kWhe, energy must not exceed 344 kJe/mol CO2 | Arithmetic | p7 |
| C2.10 | Precipitation (Eq. 3) is rate-limiting: about 10³ s, ">10⁵ times slower" than Eqs. 1 and 2 | Citations [17, 25] | p3 |
| C2.11 | Real seawater precipitates less inorganically, because dissolved organic matter inhibits crystal growth | Citations [34–36] | p4 |
| C2.12 | Fouling: a mineral layer forms on the BPM within 120 min. Crystal morphology depends on current and flow | SEM (Fig. 8) | p9 |

## C3. Quantitative parameters

| Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor |
|---|---|---|---|---|---|---|
| Share of global CO2 emissions ending in the ocean | ~23 | % | — | citation [6] | p1 | text |
| Fraction of upper-50 m volume to process for 1 Gt CO2/yr (~2.7% of global emissions) | 0.0005 | — | — | citation [4] | p1 | text |
| Global CaCO3 market | ~116 Mt (~USD 43 billion, 2020); growth ~2.8%/yr; paper industry >50% | — | — | [12] | p2 | text |
| pH swing adequate for capture | ~4–10 | pH | — | [18] | p2 | text |
| Oceanic DIC (as stated) | ~2.3–2.5 | mmol/L | **high for surface water; see C7** | — | p2 | text |
| Speciation at pH ~8.2 (CO2 / HCO3⁻ / CO3²⁻) | 0.5 / 89 / 10.5 | % of DIC | — | typical surface seawater | p2 | text |
| Ca²⁺ and Mg²⁺ relative to DIC | ~4× and ~20× | — | — | — | p2 | text |
| Theoretical extraction | >97% of DIC, as ~2.13 mM CO2(g) at pH 4.5 or ~2.13 mM CaCO3 at pH ~10.0 | — | — | MINTEQ, Tables S1–S3 | p2 | text |
| CaCO3 precipitation timescale | 10³ | s | — | 25 °C, 1 atm, pH 6, well mixed | p3 | text |
| Base-pH window | 9.6–10 (upper limit < 10) | pH | — | synthetic seawater | p3 | text |
| Ca(OH)2 | undersaturated below pH 12 | — | — | — | p3 | Fig. 2 caption |
| SI = 0 crossing: calcite / aragonite / vaterite / CaCO3·H2O | ≈7.5 / ≈7.7 / ≈8.1 / ≈9.1 | base pH | ±0.05 [fig-read] | MINTEQ, 25 °C, synthetic seawater, closed system, no precipitation | p3 | Fig. 2 [fig-read] |
| SI = 0 crossing: magnesite / artinite / hydromagnesite / brucite / Mg-oxychloride | ≈7.9 / ≈9.1 / ≈9.3 / ≈9.6 / ≈10.2 | base pH | ±0.05 [fig-read] | same | p3 | Fig. 2 [fig-read] |
| SI at pH 10.0: calcite / aragonite / magnesite / vaterite / brucite / CaCO3·H2O | ≈1.68 / ≈1.53 / ≈1.34 / ≈1.11 / ≈0.82 / ≈0.33 | log units | [fig-read] | same | p3 | Fig. 2 [fig-read] |
| Synthetic seawater: Cl⁻ / Na⁺ / SO4²⁻ / K⁺ | 0.5363 / 0.4593 / 0.0275 / 0.0097 | mol/L | — | Table 1 | p3 | Table 1 |
| Synthetic seawater: Ca²⁺ / Mg²⁺ / DIC / "Proton (H⁺)" | 0.0102 / 0.0521 / 0.00215 / 0.002 | mol/L | "H⁺" is a MINTEQ component total, not free [H⁺] (my interpretation) | Table 1 | p3 | Table 1 |
| Simulated feed pH | 8.104 | pH | — | closed system | p3 | Table 1 caption |
| Feed tank 1 | ~47 NaCl; 0.385 NaHCO3; 1.45 KCl; 7.8 Na2SO4 | g/L | — | — | p4 | text |
| Feed tank 2 | 3 CaCl2·2H2O; 21.2 MgCl2·6H2O | g/L | — | — | p4 | text |
| Atmospheric CO2 used for equilibration | 420 | ppm | — | — | p4 | text |
| DIC after equilibration | ~2.15 (from 2.3 added) | mM | stated elsewhere as 2.1 (p4) and 2.3 (p9) | synthetic | p4 | text |
| Temperature | 23 ± 2 | °C | — | all experiments | p3 | text |
| Real seawater DIC; conductivity | 2.7; 35 (vs 50 synthetic) | mM; mS/cm | — | Wadden Sea, 10 µm filter | p4, p9 | text |
| pH probe accuracy | ±0.2 | pH units | logged every 2 s | Orbisit CPS11D | p4 | text |
| Six-compartment cell | Am 22 cm²; compartment 11×2×1 = 22 cm³; no spacers | — | — | Table 2 | p4 | Table 2 |
| Upscaled cell | Am 100 cm²; compartment 10×10×0.04 = 4 cm³; 400 µm spacers; 10 BPM–CEM pairs | — | — | Table 2 | p4 | Table 2 |
| Short runs (six-compartment cell) | 10, 20, 30, 40, 50 mA/cm² for 15 min; 120 ml/min; tr = 11 s; v = 1 cm/s | — | — | — | p4–5 | text; Fig. 4 caption |
| Long runs (six-compartment cell) | 120 min at 10 and 40 mA/cm² | — | — | — | p4 | text |
| Upscaled runs | 5 mA/cm²; 68 ml/min per compartment; tr = 3.53 s; 30 min | — | — | — | p4 | text |
| Replicates | ≥3 (Fig. 4: four) | — | — | — | p4–5 | text |
| Seeding | 0.5 g calcite (0.2–0.4 µm) or lime pellets (≤3 mm) per 50 ml (10 g/L); closed bottles; ≥72 h | — | — | — | p4 | text |
| Filtration before DIC/ICP | 0.22 | µm | — | — | p4 | text |
| BPM limiting current density (assumed) | 2.5 | mA/cm² | — | — | p5 | Fig. 4 caption |
| Measured feed pH | 7.9 (simulated 7.7–8.1) | pH | — | — | p6 | text |
| Measured base pH vs simulation without precipitation | 1.2–1.4 lower | pH units | ≤0.5 remains after accounting for precipitation, at ≤30 mA/cm² | — | p6 | text |
| Fig. 4A measured base pH at 20 / 30 / 40 / 50 mA/cm² | 8.64 / 8.90 / 9.40 / 9.49 | pH | error bars to ~±0.6 at 40 [fig-read] | six-compartment cell, tr 11 s | p5 | Fig. 4A [fig-read] |
| Fig. 4A measured acid pH at 20 / 30 / 40 / 50 mA/cm² | 4.44 / 3.13 / 2.80 / 2.58 | pH | [fig-read] | same | p5 | Fig. 4A [fig-read] |
| Fig. 4A measured feed pH | 7.89 / 7.81 / 7.89 / 7.82 | pH | [fig-read] | same | p5 | Fig. 4A [fig-read] |
| Fig. 4B Ca²⁺ removal at 20 / 30 / 40 / 50 mA/cm² | 10.0 / 10.8 / 21.3 / 25.5 | % | [fig-read] | same | p5 | Fig. 4B [fig-read] |
| Fig. 4B Mg²⁺ removal at 20 / 30 / 40 / 50 mA/cm² | 6.6 / 2.8 / −0.1 / 8.0 | % | [fig-read] | same | p5 | Fig. 4B [fig-read] |
| Fig. 4B DIC as CaCO3 (single point) | 77.6 | % | [fig-read] | 40 mA/cm² | p5 | Fig. 4B [fig-read] |
| CO2 solubility in seawater | 33 | mM | — | 3.5% salinity, 1 atm, 20 °C | p6 | text |
| CO3²⁻ solubility | ~0.0451 | mM | implies [Ca] ≈ 9.73 mM vs 10.2 in Table 1 [derived] | Ksp and Table 1 Ca | p6 | text |
| Calcite Ksp | 4.39 × 10⁻⁷ | (mol/kg SW)² | — | S 3.5%, 1 atm, 25 °C (Zhong & Mucci 1993) | p6 | text |
| Theoretical DIC-as-CaCO3 | ≥94 | % | — | i ≥ 20 mA/cm² | p6 | text |
| Ca removed at 40 mA/cm² | 2.079 mM (implies ~97% of DIC) | — | titration gives 74–81% | — | p6 | text |
| Maximum extractable CaCO3 | ~2.078 mM (= 208 mg/L) | — | — | synthetic seawater | p6 | text |
| Thermodynamic energy | 35 kJ/mol CaCO3 (0.097 kWh/kg) | — | — | ΔpH 5.5 | p6 | text |
| Thermodynamic BPM voltage | 0.059 × (10.0 − 4.5) ≈ 0.3245 V; 0.83 V for ΔpH 14 | V | — | — | p6 | text |
| Practical BPM voltage | ≥0.6 | V | — | i > 5 mA/cm² | p6 | text |
| Practical / thermodynamic energy | >5× | — | — | — | p6 | text |
| Optimum current density | 5–10 | mA/cm² | — | BPM–CEM model | p6 | text |
| Modelled energy minimum | ≈185 kJ/mol at ≈9 mA/cm²; ≈1135 at 200 mA/cm² | kJ/mol CaCO3 | [fig-read, pixel-calibrated] | base pH 10.0, 10 pairs | p7 | Fig. 5A [fig-read] |
| OH⁻ produced for base pH 10.0 | 0.0023 | M | — | Fig. 5 model (Table S1) | p7 | Fig. 5 caption |
| Charge per volume through BPM | 413 (case 1), 330 (case 2); all cases ~220–413 | C/L | — | — | p7 | text; Fig. 6 caption |
| OH⁻ added per litre of base stream (Q/F) | 4.28 / 3.42 / 2.28 / 2.28 for cases 1 / 2 / 3 / 4 | mM | assumes 100% coulombic efficiency above i_lim | Eq. 4; Fig. 7D | p3, p7 | [derived] |
| Measured base pH (Fig. 6 cases) | 9.6–9.8 | pH | — | — | p7 | Fig. 6 |
| Total cell voltage, cases 1 / 2 / 3 / 4 | ≈14.5 / 6.2 / 10.6 / 11.25 | V | [fig-read] | — | p7 | Fig. 6A [fig-read] |
| Thermodynamic and overpotential BPM voltage, case 4 (10 BPMs) | ≈3.55 / ≈6.0 | V | [fig-read] | — | p7 | Fig. 6A [fig-read] |
| Energy, cases 1 / 2 / 3 / 4 | ≈3900 / 1530 / 390 / 310 (text: 318 ± 29) | kJ/mol CaCO3 | error bars shown [fig-read] | — | p7 | Fig. 6B [fig-read] |
| **Energy, real seawater (headline)** | **318 ± 29** (≈0.88 kWh/kg) | kJ/mol CaCO3 | ± min–max of repetitions | 10 pairs, 5 mA/cm², 68 ml/min/compartment, pH swing ca. 3.2–9.75 | p1, p7, p10 | "318 ± 29 kJ mol−1" |
| Prior energies | ≥640 (ex situ, calculated) [4, 10]; 1080–2880 [16]; 1009–2162 [41] | kJ/mol CaCO3 | — | — | p7 | text |
| Electrochemical capture range | 56–6940 | kJe/mol CO2 | — | [6] | p7 | text |
| Grid emission factor | 0.46 kg CO2-eq/kWhe (= 0.0029 mol CO2-eq/kJe) | — | — | world average | p7 | text |
| Maximum allowable capture energy | 344 | kJe/mol CO2 | — | at that grid factor | p7 | text |
| Fossil-fuel combustion energy | 300–700 | kJ/mol CO2 emitted | — | [8] | p7 | text |
| Share of electrical energy used in BPM | ~90 | % | — | case 3; WDR 0.9 V; BPM 8 Ω cm² | p8 | text |
| Effect of DIC removal 65% → 95% | −59 | % energy | — | model | p8 | text |
| Simulated R_DIC range | 63 (open) – 97 (closed) | % | — | — | p8 | text |
| Measured R_DIC, cases 1 / 2 / 3 / 4 | ≈77.4 / 84.5 / 64.8 / 58.8 | % | error bars ≈73–81 / 83–86 / 56–71 / 55–66 [fig-read, pixel-calibrated] | Fig. 7A | p8 | Fig. 7A [fig-read] |
| Measured Ca²⁺ removal, cases 1 / 2 / 3 / 4 | 22 / 22 / 16 / 14 | % | printed labels; error bars ≈±3–5 | Fig. 7B | p8 | Fig. 7B labels |
| Measured Mg²⁺ removal, cases 1 / 2 / 3 / 4 | ≈0 / ≈0.5 / ≈4 / ≈0 | % | error bars ≈±3–8 [fig-read] | Fig. 7B | p8 | Fig. 7B [fig-read] |
| Simulated Ca removal | 20 (closed); 17–27 (open) | % | — | — | p8 | text |
| Simulated Mg removal, cases 1→3 | 2 → 0 | % | — | — | p8 | text |
| Current carried in BPM–CEM stack (Na⁺ / H⁺ / K⁺ / Mg²⁺ / Ca²⁺) | 83 / 2.5 / 2.5 / 10 / 2 | % | Nernst–Planck estimate | case 3 | p8 | text |
| Extra Mg²⁺ in base bulk | 0.2 | mM | — | case 3 | p9 | text |
| Ca removal that would equal 97% DIC removal | 20 | % | — | — | p9 | text |
| Local pH at BPM surface | ≥12 | pH | — | hydroxide formation | p9 | text |
| Normalized CaCO3 production, cases 1 / 2 / 3 / 4 (exp.) | ≈0.53 / 0.14 / 0.56 / 0.64 | kg h⁻¹ m⁻² | simulated ≈0.67 / 0.16 / 0.84 / — | **cases 3–4 per single-membrane area; see C7** | p8, p10 | Fig. 7C [fig-read]; "0.64 kg CaCO3 h−1 m−2" (p10) |
| SEM conditions | 40 mA/cm², 120 ml/min, v 1 cm/s, base pH ~9.8; and 10 mA/cm², 30 ml/min, v 0.25 cm/s, base pH 9.8 | — | — | 120 min | p9 | Fig. 8 caption |
| Conclusion values | >60% DIC; ≥16% Ca; 35 kJ/mol is <10% of achieved; BPM overpotential >55% | — | — | — | p9–10 | text |

## C4. Equations and stoichiometries (as written) plus assessment

| Eq. | As written | Page | TA:DIC implication (not stated by the authors) | Assessment |
|---|---|---|---|---|
| (1) | CO2(aq) + OH⁻(aq) ↔ HCO3⁻(aq) | p2 | adding OH⁻: ΔTA +1, ΔDIC 0 | Stoichiometry correct |
| (2) | HCO3⁻(aq) + OH⁻(aq) ↔ H2O + CO3²⁻(aq) | p2 | ΔTA +1, ΔDIC 0 | Correct |
| (3) | Ca²⁺(aq) + CO3²⁻(aq) ↔ CaCO3(s), governed by Ksp | p2 | **ΔTA −2, ΔDIC −1** per mol CaCO3: the same vector as biogenic calcification | Correct |
| (4) | [OH⁻produced] = [H⁺produced] = ((i − i_lim)/F)·(t_r/d), with t_r/d interchangeable with A_m/q | p3 | equal acid (−ΔTA) and base (+ΔTA) | Dimensionally consistent (mol m⁻³). Assumes 100% coulombic efficiency above i_lim (i_lim = 2.5 mA/cm² assumed, p5). With Fig. 7D settings it reproduces the charges quoted on p7 [derived]: 440 C/L total, and 413 / 330 / 220 C/L after subtracting i_lim. |
| (5) | E = ∫UI dt / m_DIC ≈ UIΔt / (qΔt·R_DIC·[DIC_i]); R_DIC = ([DIC_i] − [DIC_e])/[DIC_i] | p5–6 | — | Labelling slip: "I is the applied current density (A)". The formula needs current in A. Units otherwise give J/mol. Reconstruction for case 4: 11.25 V × 0.5 A ÷ (680 ml/min × 1.59 mM) ≈ 312 kJ/mol vs 318 ± 29 [derived; voltage fig-read]. |
| V_BPM | 0.059·ΔpH (Nernstian) | p6 | — | 0.059 V/pH is the 25 °C Nernst slope. Check: F × 0.3245 V = 31.3 kJ per mol OH⁻; × (2.3 mM OH⁻ / 2.078 mM CaCO3) = 34.7 ≈ 35 kJ/mol CaCO3 [derived]. Unit checks: 318 kJ/mol ÷ 100.09 g/mol = 0.883 kWh/kg; 35 kJ/mol = 0.097 kWh/kg; 1/0.0029 = 344 kJ/mol [derived]. All consistent. |
| SI | Eq. S1 (supplement only) | p3 | — | Not available in the folder |

**Errors and contested statements:**

1. **Kinetics (p3).** The paper says precipitation (~10³ s) is ">10⁵ times slower" than Eqs. 1–2, which would put Eq. 1 below 0.01 s.
   - Eq. 2 (proton transfer) is effectively instantaneous.
   - Eq. 1 (CO2 hydroxylation/hydration) is the slow step of the seawater carbonate system. Its timescale is seconds or longer, not milliseconds. This statement is not from this paper; take rate constants from Zeebe & Wolf-Gladrow 2001, the authors' own ref. [19].
   - At the stated pH 6, seawater [OH⁻] is only ≈6 × 10⁻⁸ mol/kg (from Kw at 25 °C, S 35 [computed here]), so the OH⁻ pathway of Eq. 1 is especially slow.
   - Practical consequence: with residence times of 3.5–44 s, CO2(aq)/HCO3⁻ conversion inside the cell need not reach equilibrium. That may contribute to the local pH heterogeneity the authors invoke (p6).
2. **"Net alkalinization" (p2).** Contradicted by the paper's own numbers for cases 2–4. See C7 and D1.

## C5. Carbonate-system methods

- **Software.** Visual MINTEQ 3.1 for speciation, SI, energy and removal simulations, in closed and open systems (p2, p8). No CO2SYS or seacarb. The SI definition is in Eq. S1 (supplement).
- **Ksp.** Calcite 4.39 × 10⁻⁷ (mol/kg SW)² at S 3.5%, 25 °C, from Zhong & Mucci 1993 (p6). [computed here] Mucci 1983 gives 4.27 × 10⁻⁷ at S 35, 25 °C, about 3% lower.
- **Analytics.**
  - DIC: titration with 0.1 M HCl (Fig. S1, Table S8). The authors say it is sensitive to atmospheric CO2 and prefer ICP-based estimates (p4, p6).
  - Ca and Mg: ICP after 0.22 µm filtration.
  - pH probes: ±0.2 units; scale not stated (p4).
- **TA is not reported** for any stream. The synthetic water has no boron, so its buffer chemistry differs from real seawater.
- **Gas exchange.** None is modelled. Open-system MINTEQ runs let the alkaline solution absorb atmospheric CO2 to equilibrium, which sets the 63% lower bound (p8).

## C6. Guidance for simulator modules

**Module 2 (process lab): electrochemical presets**
- **"Electrochemical acid route (DOCCS)":** identical to Hooper (B6).
- **"Electrochemical in situ mineralization (Sharifian)":** apply vectors per litre of each stream.
  - Base stream: +x OH⁻ (ΔTA +x), then CaCO3 precipitation (ΔTA −2p, ΔDIC −p).
  - Acid stream: ΔTA −x. Optionally strip CO2 (ΔDIC −c).
  - Presets [derived]:

    | Case | x (mM) | p (mM) | DIC_i (mM) |
    |---|---|---|---|
    | 1 | 4.28 | 1.66 | 2.15 |
    | 2 | 3.42 | 1.82 | 2.15 |
    | 3 | 2.28 | 1.39 | 2.15 |
    | 4 (real seawater) | 2.28 | 1.59 | 2.7 |

  - Add an **acid-fate switch:**
    - (a) returned to the sea, or eventually reaching seawater (e.g. desalination brine);
    - (b) permanently isolated or neutralized by a non-carbonate base;
    - (c) CO2 stripped and stored.
  - The running CO2 total must report "carbon stored as CaCO3" separately from "atmospheric CO2 change" (D1).
- **Precipitation triggers** (Fig. 2, 25 °C, synthetic seawater [fig-read]):
  - brucite SI > 0 above pH ≈ 9.6;
  - artinite above ≈ 9.1;
  - hydromagnesite above ≈ 9.3.

  Make these user-adjustable. They are temperature- and composition-dependent, and real seawater inhibits precipitation (p4).
- **Precipitation kinetics:** a 10³ s timescale (p3) as a default for a precipitation rate constant. Flag it as lab-specific.

**Module 1:** Note the Ksp choice (Zhong & Mucci vs Mucci 1983) as an option; Sharifian's Ω values are not directly comparable. Do not use Sharifian's synthetic seawater for seawater-constant validation: it lacks boron and its S and TA are not given.

**Module 3:** The 63% (open) vs 97% (closed) removal range shows that CO2 ingress during processing matters. Any tank or plant model should include air–water exchange.

**Module 4:** In TA:DIC terms, Sharifian's whole-system mineralization (acid returned) is the same vector as oyster calcification. The simulator should process both through the same ψ-based ledger. This is a useful teaching and neutrality check.

## C7. Caveats, disputes, weaknesses

1. **The "net alkalinization" claim (p2) is not supported by the paper's own stoichiometry in 3 of 4 cases** [derived].
   - Returned base-stream ΔTA = x − 2p. With x = Q/F from the p7 charge-per-volume values and p = R_DIC × DIC_i from Fig. 7A:

     | Case | ΔTA (mM) | ΔDIC (mM) | Notes |
     |---|---|---|---|
     | 1 | +0.95 | −1.66 | |
     | 2 | −0.21 | −1.82 | |
     | 3 | −0.51 | −1.39 | energy-optimal |
     | 4 | −0.90 | −1.59 | real seawater; headline energy |

     R_DIC values are read from Fig. 7A (77.4 / 84.5 / 64.8 / 58.8%). Their error bars (±3–8 percentage points) carry through to ΔTA.

   - Net alkalinization requires OH⁻ added > 2 × CaCO3 precipitated. At the paper's own design point (2.3 mM OH⁻ for base pH 10.0, Fig. 5, against up to 2.078 mM CaCO3, p6), returned TA falls by up to ≈1.9 mM.
   - Mg(OH)2 formation would lower TA further (−2 per mol).
2. **CDR is not assessed.** CaCO3 production is reported as "capture", and energy is normalized per mol CaCO3. The 344 kJe/mol CO2 threshold (p7) treats 1 mol CaCO3 as 1 mol CO2 removed. That holds only if the acid is permanently kept from releasing CO2, which is Halloran's requirement (p4).
   - If the acid's protons reach seawater, the whole system changes by ΔTA −2p, ΔDIC −p. That releases ψ·p CO2 at re-equilibration: a net source, as for calcification (D1).
   - The acid stream (pH ~2.6–4.5, Fig. 4A) also holds the feed DIC almost entirely as CO2(aq). Unless captured, it degasses.
3. **Kinetics statement on Eq. 1** (C4).
4. **Inconsistent DIC values.**
   - Synthetic seawater DIC is given as 2.1 mM (p4), ~2.15 mM (p3–4) and 2.3 mM (p9). The "0.6 mM higher" on p8 is consistent with 2.1.
   - "Oceanic-DIC ~2.3–2.5 mmol/L" (p2) is high for surface seawater. For comparison, Hooper's L4 annual mean is 2095.78 µmol/kg, and Sharifian's own synthetic water is 2.15 mM.
   - Units mix mol/L (composition) and mol/kg (Ksp). The 0.0451 mM CO3²⁻ solubility implies [Ca] ≈ 9.73 mM, not the Table 1 value of 10.2 mM (which would give ≈0.043 mM) [derived]. Minor.
5. **Area normalization** [derived].
   - Cases 1–2 production matches a per-single-BPM-area normalization: ≈0.545 and ≈0.149 kg h⁻¹ m⁻² recomputed vs ≈0.53 and 0.14 shown.
   - Cases 3–4 match total stack output (10 compartments × 68 ml/min) divided by *one* 100 cm² membrane: ≈0.57 and ≈0.65 recomputed vs ≈0.56 and 0.64 shown.
   - Per total BPM area (10 × 100 cm²), cases 3–4 are ≈0.057 and ≈0.065 kg CaCO3 h⁻¹ m⁻².
   - Fig. 5B's slope likewise corresponds to 10 pairs per 100 cm² footprint.
   - Energy per mol is unaffected.
6. **Ca removal in cases 1–2.** 22% of 10.2 mM is 2.24 mM, which exceeds DIC (2.15 mM). Some Ca must leave in non-carbonate phases; the authors acknowledge this (p9). Mg removals sit within ICP error bars (Fig. 7B).
7. **Scope of results.** Lab-scale runs at 23 °C lasting 15 min to 2 h. Fouling is unresolved. The energy figure excludes pumping, mineral harvesting and acid handling/neutralization. The supplementary tables needed to reproduce the simulations (S1–S12) and the real-seawater composition (S7) are not in the folder.

---

# D. Cross-document synthesis

## D1. TA:DIC comparison: oyster calcification vs DOCCS vs OAE vs electrochemical mineralization

**Linearized rule** (standard carbonate chemistry; not stated as an equation in these papers). For a parcel that ends up fully re-equilibrated with the same atmospheric pCO2, air-to-sea CO2 uptake per kg is approximately

β·ΔTA_returned − ΔDIC_returned, where β = (∂DIC/∂TA) at constant pCO2.

Positive values mean uptake; negative values mean release. For CaCO3 precipitation (−2, −1), this gives a release of ψ = 2β − 1 per mol: Frankignoulle et al.'s ψ, defined at constant pCO2.

[computed here] For Hooper's L4 water (TA 2325.17, DIC 2095.78, S 35.03, T 12.53 °C, pCO2 347 µatm):
- β = 0.851 and ψ = 0.702 for small perturbations;
- ψ_eff = 0.708 at 100 µmol/kg CaCO3 and 0.735 at 500 µmol/kg (nonlinear).

| Process | Operation | ΔTA : ΔDIC of water returned to sea | Immediate pCO2 | Atmospheric CO2 at full re-equilibration | L4 example [computed here] | Source |
|---|---|---|---|---|---|---|
| **Oyster / biogenic CaCO3 precipitation** | Ca²⁺ + CO3²⁻ → CaCO3 (net Ca²⁺ + 2HCO3⁻ → CaCO3 + CO2 + H2O) | **−2 : −1** | ↑ | **release ψ per mol CaCO3** | 0.70 mol CO2 released per mol CaCO3 | Sharifian Eq. 3 plus the TA definition; Halloran p5 treats shells as "alkalinity-consuming" |
| Shell / CaCO3 dissolution | reverse | +2 : +1 | ↓ | uptake ψ | 0.70 | same |
| **DOCCS** (Halloran p4–5; Hooper Fig. 3) | acid (−a, 0) → strip (0, −c) → base (+a, 0) | **0 : −c** | ↓↓ | uptake c (1 per mol DIC removed), minus any alkalinity lost to precipitation | 1886.2 µmol/kg for 90% removal; ≈583 if brucite drove pH to 9.7 (hypothetical) | Hooper Table 1 |
| Electrochemical OAE (acid isolated) | +x OH⁻ | +1 : 0 | ↓ | uptake β per mol | 0.851 (small); 0.829 for +1610 µmol/kg (pH 9.5 case) | Halloran p2–4 |
| **Sharifian mineralization, base stream only** (acid permanently isolated, no CO2 release) | +x OH⁻ then CaCO3 (−2p, −p) | (x − 2p) : −p | ↓ | uptake β(x − 2p) + p | case 3: ≈0.96 mM; case 4: ≈0.83 mM per L base stream (β = 0.851 used illustratively) | Sharifian Eqs. 1–4; derived values (C7) |
| **Sharifian mineralization, acid returned or reaching seawater** | sum of both streams | **−2p : −p** | ↑ after mixing | **release ψ·p** | case 3: ≈0.98 mM; case 4: ≈1.11 mM per L base (+1 L acid) | identical vector to oyster calcification |
| Acid route + base recombination | = DOCCS | 0 : −c | ↓↓ | uptake c | — | Sharifian Fig. 1A; Hooper |
| Photosynthesis / respiration (context) | organic C formation / remineralization | ≈0 (± nutrient effects) : ∓1 | ↓ / ↑ | ±1 only if the organic C is permanently removed or added | — | Hooper Table 3 footnote a |

**Interpretation (neutral):**

- **Storing carbon in CaCO3 is not removing CO2 from the atmosphere.** That holds whether the CaCO3 is an oyster shell or electrochemically induced aragonite. The atmospheric effect is set entirely by the ΔTA and ΔDIC of all water (and acid or base) that ends up in contact with the atmosphere. CaCO3 formation from seawater is a net CO2 *source*. For L4 water ψ = 0.70, rising to 0.735 for a 500 µmol/kg perturbation [computed here]. ψ varies with T, S, TA and pCO2, so compute it locally. It becomes part of a CDR scheme only if the corresponding acidity is permanently kept out of the ocean–atmosphere carbonate system, Halloran's requirement for electrochemical acid (p4), *and* extra base is returned (x > 2p).
- **Timing and place.** The ψ release from calcification, like DOCCS/OAE uptake, is a *committed* flux realized downstream over months (Halloran p2, p5). For a short-residence estuary, most of it occurs outside the reef footprint. If the water is subducted, part is deferred (p5).
- **Mixing does not reduce committed totals when the end-members share TA, T and S.** It lowers per-kg anomalies and the per-m² flux driving force. [computed here] The DOCCS deficit × mass stays at 1886.2 µmol at every dilution factor before gas exchange (the outflow has the inflow's TA, T and S). Mixing waters of different TA, T or S creates or removes disequilibrium by itself, because DIC_eq is non-linear (synthesis B6 rule 1; checked 2026-12 with PyCO2SYS).

## D2. Independent verification (computed here; not from the papers)

**Solver.** I wrote a minimal Python solver for this check (scratchpad file `C:\Users\jason\AppData\Local\Temp\claude\6eaa4b37fb6eb092\023a40c4-8e5d-4ab7-8a10-f276a9ea584e\scratchpad\scripts\carb.py`). It uses:
- K1/K2: Lueker et al. 2000 (total scale)
- KB: Dickson 1990
- Kw: Millero 1995 (seawater scale converted to total; switchable to a total-scale fit)
- KSO4: Dickson 1990
- KF: Perez & Fraga 1987
- Total boron: Uppström 1974 (option: Lee et al. 2010)
- K0 and fugacity: Weiss 1974
- Ksp: Mucci 1983
- [Ca]: Riley & Tongudai 1967
- P = 0; phosphate = silicate = 0

**Checks at 25 °C, S 35** against handbook values: pK1 5.8472, pK2 8.9660, lnKB −19.7964, lnKS −2.2996, lnK0 −3.5617, Ksp calcite 4.27 × 10⁻⁷, Ksp aragonite 6.48 × 10⁻⁷. lnKw (total) is −30.449 with the converted-SWS convention and −30.434 with the DOE total-scale fit.

**PyCO2SYS/seacarb were not available in this environment.** All results below should be re-run in PyCO2SYS, and in seacarb (the R package already used by the team), before being adopted as test fixtures.

| Check | Inputs | Result | Published / digitized | Verdict |
|---|---|---|---|---|
| Hooper Table 1 inflow | TA 2325.17, DIC 2095.78, S 35.03, T 12.53, P 0 | pH 8.102; CO2* 13.99; HCO3⁻ 1917.69; CO3²⁻ 164.10; pCO2 347.4 (fCO2 346.1); Ωcal 3.91; Ωar 2.50 | pH 8.1; 1917.65; 164.14; 346.01 | Reproduced. pCO2 is within 0.4%; the published value matches fCO2. |
| Hooper Table 1 outflow | TA 2325.17, DIC 209.58 | pH 10.909; HCO3⁻ 3.75; CO3²⁻ 205.83; pCO2 0.00106; OH⁻ 1496.3; B(OH)4⁻ 413.5; Ωcal 4.90; Ωar 3.13 | pH 10.91; 3.75; 205.83; 0.001 | Reproduced exactly. With the DOE total-scale Kw: 10.904 / 3.80 / 205.78. |
| Boron sensitivity | Lee et al. 2010 instead of Uppström | inflow pH 8.097; HCO3⁻ 1919.48 | — | Uppström matches; Lee does not |
| Hooper Fig. 1 crossovers | S 35.03, T 12.53 | pK1* 5.966; pK2* 9.170 | ≈6.0; ≈9.2 [fig-read] | Consistent |
| Hooper Table 2 | mixing equation | 381.05; 1152.68; 1924.31; 2077.10; 2093.90 | identical | Exact |
| Hooper Fig. 4 (mixing line) | TA 2325.17; DIC from Table 2 equation | peak Ωcal 19.50, Ωar 12.46, CO3²⁻ 818.9 at DF 0.69. DF 1: pH 9.470, CO3²⁻ 767.9, HCO3⁻ 384.6, pCO2 2.99. DF 2: 8.983, 577.8, 888.4, 21.18, Ωcal 13.76. DF 5: 8.589, 369.3, 1408.8, 83.31, 8.80. DF 10: 8.393, 274.7, 1643.5, 152.45, 6.54. DF 100: 8.139, 175.8, 1888.6, 314.5, 4.19. | digitized peak 19.56 / 12.51 / 820; DF 2: 579 / 889 / 26 / 13.81; DF 5: 371 / 1409 / 84 / 8.85; DF 9.9: 276 / 1641 / 153 / 6.62 | Agreement ~1% |
| Hooper threshold DFs | as above | pH 9.0 at DF 1.94; pH 8.5 at DF 6.63; pCO2 100 µatm at DF 5.97; DIC 0.5 mM at DF 0.182; DIC 1.3 mM at DF 1.370; CO3²⁻ within 10% / 5% / 1% of ambient at DF ≈ 73 / 145 / 725 | — | Shows the "DF ~0–2" statement is incomplete |
| Hooper Table 3 OAE sign | L4 + 100 µmol/kg OH⁻ at constant DIC | ΔHCO3⁻ −62.9; ΔCO3²⁻ +67.6; ΔCO2* −4.72 | Table 3 says HCO3⁻ ↑ | Table 3 wrong for hydroxide OAE |
| Same, carbonate feedstock | L4 + 100 µmol/kg CaCO3 dissolved (+200 TA, +100 DIC) | ΔHCO3⁻ +32.7; ΔCO3²⁻ +71.2; ΔCO2* −3.90 | — | ↑ correct only here |
| Halloran Fig. 2 | L4 stand-in; release pH 9.5 | OAE: ΔTA +1610; CO3²⁻/DIC0 0.681; HCO3⁻/DIC0 0.319. Re-equilibrated: DIC ×1.637, HCO3⁻ ×1.571, CO3²⁻ ×2.468, uptake 1336 µmol/kg (0.829 per TA), pH 8.299. DOCCS: DIC ×0.543 (958 removed, 45.7%), CO3²⁻ ×4.72, HCO3⁻ ×0.189. | digitized 0.70; 0.32; ×1.61–1.64; ×1.57; ×2.52; ×0.556–0.563; ×4.70; ×0.197 | Consistent within ~2–4% |
| Buffer metrics, L4 | — | Revelle factor 11.36; B = (∂DIC/∂CO2*) at constant TA = DIC/(RF·CO2*) = 13.19; β 0.851; ψ 0.702 | not in any of the three papers | For Module 1/3 tests; cross-check in PyCO2SYS |
| OAE uptake efficiency | L4 + 10 / 100 / 500 µmol/kg OH⁻ | η = 0.851 / 0.850 / 0.844 | — | — |
| DOCCS 90% full uptake | TA 2325.17; outflow DIC 209.58; pCO2 = inflow | 1886.2 µmol/kg | 2095.78 − 209.58 | Exact (TA unchanged) |
| Brucite sensitivity (hypothetical) | outflow lowered to pH 9.7 or 10.0 at constant DIC | TA lost 1487 / 1354; uptake 583 / 702 µmol/kg (31% / 37%) | — | Illustrative only |
| CO2* fraction at pH 4.0 / 4.5 | L4 T, S | 0.989 / 0.967 (at 25 °C, S 35: 0.986 / 0.957) | Hooper "100%" (p2); Sharifian ">97% … at pH 4.5" (p2, extractable) | Approximately consistent |

## D3. Consolidated simulator guidance

### Module 1: chemistry engine

**Regression tests (exact inputs):**

| ID | Inputs (µmol/kg; °C; S; P) | Expected (published) | Tolerance suggested | Source |
|---|---|---|---|---|
| V1 | TA 2325.17, DIC 2095.78; 12.53; 35.03; 0; PO4 = Si = 0; total scale | pH 8.1 (8.102); HCO3⁻ 1917.65; CO3²⁻ 164.14; pCO2 346.01 | pH ±0.005; species ±0.1%; pCO2 ±0.5% (convention) | Hooper Table 1, p4 |
| V2 | TA 2325.17, DIC 209.58; same | pH 10.91; HCO3⁻ 3.75; CO3²⁻ 205.83; pCO2 0.001 | pH ±0.006 (Kw convention); HCO3⁻ ±0.06 | Hooper Table 1, p4 |
| V3 | mixing of V1 and V2 at DF 0.1, 1, 10, 100, 1000 | DIC 381.05; 1152.68; 1924.31; 2077.1; 2093.9; TA constant | exact | Hooper Table 2, p6 |
| V4 | mixing line V1–V2 | peak Ωcal ≈19.5–19.6 and Ωar ≈12.5 at DF ≈0.69–0.70; CO3²⁻ peak ≈820; DF 9.9: pH ≈8.41, CO3²⁻ ≈276, HCO3⁻ ≈1641, pCO2 ≈153 | ±2% (digitized) | Hooper Fig. 4, p6 |
| V5 | DIC 2095.78; 12.53; 35.03 | Bjerrum crossovers at pH ≈6.0 and ≈9.2 | ±0.1 | Hooper Fig. 1, p3 |
| V6 | (L4 stand-in) OAE/DOCCS to pH 9.5 | §A3b ratios | ±4% | Halloran Fig. 2, p4 |
| V7 | L4 | ψ ≈ 0.70; β ≈ 0.85; RF ≈ 11.4 | to be confirmed in PyCO2SYS | [computed here] |

**Implementation notes:**
- Report pCO2 and fCO2 separately. The pCO2 in Hooper Table 1 is closer to computed fCO2.
- State the Kw convention. It matters only at high pH, i.e. in DOCCS/OAE plumes.
- Implement input-pair uncertainty propagation, with a warning for pH and/or pCO2 pairs (Halloran p7).
- Add **brucite saturation** as an output (Ksp from a primary source; not in these papers), because DOCCS/OAE states above pH ~9.5 are common in Module 2.

### Module 2: process lab

**Vectors (per mol), with presets:**

| Vector | ΔTA | ΔDIC | Notes |
|---|---|---|---|
| CaCO3 precipitation (oyster/biogenic, abiotic, electro-induced) | −2 | −1 | — |
| CaCO3 dissolution | +2 | +1 | — |
| OH⁻ addition | +1 | 0 | — |
| Acid addition | −1 | 0 | — |
| CO2 stripping / degassing | 0 | −1 | — |
| CO2 invasion | 0 | +1 | — |
| Mg(OH)2 precipitation | −2 | 0 | — |
| Mixing | linear in TA and DIC | linear | Hooper p3–4 |

**Presets:**
- "DOCCS 90% (Hooper)";
- "OAE → pH 9.5" and "DOCCS → pH 9.5" (Halloran Fig. 2);
- "Sharifian cases 1–4" with the acid-fate switch (C6);
- "Oyster calcification" (same vector as Sharifian with acid returned).

**Running total (ledger):** four columns:
1. C stored (CaCO3, captured gas);
2. realized air–sea flux;
3. committed flux at full re-equilibration (linear β·ΔTA − ΔDIC, or a full nonlinear solve);
4. exported or deferred flux.

These columns make the Halloran point visible and prevent the "storage = removal" confusion on both sides of the oyster debate.

### Module 3: time and exchange

The three papers provide no formulas or values here. The relations below are standard and must be cited from primary sources, e.g. Wanninkhof 2014 for k(U10, Sc) and He & Tyka 2023, which Halloran cites, for near-coast equilibration.

- **Box equation:** dDIC/dt = (k/h)·K0·(pCO2,air − pCO2,w(TA, DIC, T, S)) + (DIC_in − DIC)/τ_res + Σ(process sources). Use a full nonlinear speciation solve at each step. Gas exchange does not change TA.
- **Linearized e-folding time** for CO2 equilibration of a well-mixed layer: τ_eq ≈ h·B/k, where B = (∂DIC/∂CO2*) at constant TA = DIC/(RF·CO2*). B ≈ 13.2 for L4 water [computed here]. Buffering and depth lengthen τ; wind shortens it via k.
- **In-box vs exported fraction** of a committed flux (continuously stirred reactor, steady state, linear regime) [derived here]:
  - realized in box = τ_res/(τ_res + τ_eq);
  - exported unequilibrated = τ_eq/(τ_res + τ_eq).

  Apply the same split to DOCCS/OAE uptake and to calcification release.
- **Subduction:** a user-set fraction of exported water leaves the mixed layer and defers its flux for ≥ centuries (Halloran p5).
- **Report at horizons:** days–weeks, months, years (Halloran p7).
- **Plume dilution** (Hooper): DF(t) as user input; the ecological overlays of B6; total deficit conserved during dilution.
- **Not in these papers, but relevant at pH ≳ 10:** chemically enhanced CO2 transfer (OH⁻ reaction in the diffusive sublayer). Consider for DOCCS/OAE plume runs; cite a primary source.

### Module 4: reef box model

**What these three papers contribute:**
- (i) The ledger and MRV structure: Halloran's minimum MRV set (p7); counterfactual by digital twin (p6), implemented as the control area; uncertainty quantification for discounting (p7); independent oversight (p7).
- (ii) The ψ-based treatment of calcification as an alkalinity-consuming feedback (Halloran p5), realized downstream.
- (iii) The chemical equivalence with electrochemical mineralization (D1).

**Calcification and dissolution vectors:**
- G mol CaCO3 formed: (ΔTA, ΔDIC) = (−2G, −G). Committed release = ψ_local·G, with ψ computed from local T, S, TA and pCO2 rather than taken as a fixed literature default. Split between in-box and exported using τ_res/τ_eq.
- Shell dissolution D: (+2D, +D) and committed uptake ψ·D.
- Monte Carlo over G, D, ψ inputs, τ_res, k and h. Where published ranges include zero (e.g. Fodrie et al. 2017, from another extraction), the output distribution should be allowed to span zero.

**No oyster rates are available from these three documents.**

## D4. Neutrality notes: where each side may overreach

**Claims that reefs are CO2 sinks:**
- Counting shell CaCO3 carbon as atmospheric removal is the same accounting error as treating Sharifian's CaCO3 as CDR. In TA:DIC terms both are (−2, −1), a committed CO2 *release* to the atmosphere (D1). Halloran explicitly lists biogenic shell formation among feedbacks that reduce CO2-removal capacity (p5).
- Any reef sink claim must instead rest on other terms: organic-carbon burial, avoided dissolution, alkalinity export, all relative to a counterfactual. It must be verified downstream (Halloran's MRV principles).

**Critiques of reef claims:**
- ψ is a *committed, equilibrium* quantity. Measured local air–sea fluxes over a reef can be smaller than ψ·G without contradicting chemistry, because much of the release occurs downstream over months (Halloran p2, p5). It can be deferred by subduction (p5).
- ψ is state-dependent: ≈0.70 for L4 water [computed here]. Using a fixed open-ocean ψ in estuarine water (different T, S, TA, pCO2) can misstate the release in either direction.
- The relevant number is the *difference* from the counterfactual: calcification or dissolution that would occur without the reef (Halloran p6). That difference can be smaller than gross reef calcification.

**Both sides should use:**
- the same ledger categories (stored C / realized flux / committed flux / exported or deferred);
- two-parameter carbonate measurements with propagated uncertainty, avoiding pH-only or pCO2-only characterization (Halloran p7);
- independent verification (Halloran p7).
