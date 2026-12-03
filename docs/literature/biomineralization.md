# Extraction: biomineralization and calcifier carbon claims (key = `biomineralization`)

Prepared for the water-chemistry simulator (Modules 1–4). Extraction date: 2026-12-02.

| Doc | Short cite | Type | Model relevance |
|---|---|---|---|
| A | Marin, Le Roy & Marie 2012, *Frontiers in Bioscience* S4:1099–1125 | Narrative review, no new data | Shell mineralogy and composition, calcifying-fluid (EPF) physiology, the calcification equation and where its proton goes |
| B | Unzueta-Martínez et al. 2026, *PNAS* 123(11):e2521539123 | Lab experiment plus host and microbe transcriptomics, *C. virginica* | Measured calcifying-fluid pH and DIC under a tidal pH cycle, the carbonate constants used, microbial N/S/urease/CA genes |
| C | Moore, Heilweck, Fears, Petros, Squires, Tamburini & Waldron 2023, *J. Fish. Res.* 7(1):132 (filed as "Moore and Heilweck 2023") | Perspective/advocacy, no new data | The claim that calcifiers sequester atmospheric CO₂. It has several chemistry errors, listed in §C7 |

## Conventions (read first)

- **Pages.** "p. N" means PDF page N, which matches the `===== [page N] =====` markers in the text extractions. For Marin the journal page is also given (journal page = PDF page + 1097; PDF p. 1 is a ResearchGate cover), e.g. "p. 14 [j. 1111]". For Unzueta and Moore the PDF page equals the article page.
- **Unzueta text layer.** The text layer of the Unzueta PDF is missing most of the Results and Discussion. Neither the supplied .txt nor a PyMuPDF re-extraction contains them. All Results/Discussion content and every figure value from that paper was read from page images rendered at 3.5–6× zoom.
- **≈** marks a value read from a figure. Reading precision is about ±0.03 pH units and ±100 µmol kg⁻¹ for DIC, and about ±0.3 for log2 fold-changes.
- **DERIVED** marks arithmetic done by this extractor on numbers printed in the document. The working is shown so it can be checked.
- **STANDARD** marks textbook stoichiometry obtained by element and charge balance. These three papers do *not* state it. Cross-check it against the team's Zeebe 2012, Hooper 2025 and Halloran 2025 extractions (and Wolf-Gladrow et al. 2007) before coding.
- **No recalled values.** No literature value of ψ, constants or rates is recalled here. The engine must compute ψ.
- **TA bookkeeping** uses Dickson's definition. Zero-level species are H₂O, CO₂\*, NH₄⁺, H₂S, SO₄²⁻, NO₃⁻, H₂PO₄⁻, N₂, organic matter and solids. ΔTA for a reaction = protons consumed − protons released + net change in counted bases (HCO₃⁻ = 1, CO₃²⁻ = 2, NH₃ = 1, HS⁻ = 1, …).
- **Quotation.** Verbatim quotation is kept to one short quote in the whole file to respect copyright limits. The "Anchor" column gives a section, figure or paragraph locator plus a paraphrase, so each number can be found on the cited page.

---

## 0. Cross-document answer to the KEY QUESTION

**Question.** Can internal regulation of the calcifying fluid change the NET effect on external seawater TA and DIC of precipitating 1 mol CaCO₃? Which accompanying processes should be separate vectors?

**Short answer: no.** Take CaCO₃ that stays in the shell, and assume the animal's internal pools return to their starting state. Then the external effect per mol is **ΔTA = −2, ΔDIC = −1**, whatever the internal carbon source, pumps, enzymes or fluid chemistry. Internal regulation changes *where, when and how fast* precipitation happens: the rate G, its sensitivity to external Ω, the polymorph and the time lags. It does not change the per-mol external vector.

**Why (mass and charge balance).** The control volume is the animal plus its fluids plus its shell.

1. **Conservation.** Ca and C are conserved, and alkalinity is conserved as a charge balance. Each mol of CaCO₃ added to the shell takes 1 mol Ca²⁺ (charge +2) and 1 mol inorganic C out of solution. In explicit-conservative form, losing Ca²⁺ lowers TA by 2. This holds whether the carbon was HCO₃⁻, CO₃²⁻, CO₂(aq) or respired CO₂.
2. **Both papers' equations give the same vector.**
   - Marin's Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺ (p. 14 [j. 1111]) removes one HCO₃⁻ (TA −1) and releases one H⁺ (TA −1). Result: (−2, −1).
   - Moore's 2HCO₃⁻ + Ca²⁺ ⇌ CaCO₃ + CO₂ + H₂O (p. 2, p. 6) removes two HCO₃⁻ (TA −2, DIC −2) and returns one CO₂ (DIC +1). Result: (−2, −1).
   - Writing the reaction a different way never changes the vector.
3. **The acid has to leave.** Marin lists where the calcification proton can go (p. 14 [j. 1111]):
   - reabsorption by mantle cells through H⁺-ATPases;
   - reaction with HCO₃⁻, catalysed by carbonic anhydrase (CA), to give CO₂ that may diffuse out into the medium or into mantle tissue;
   - neutralisation by NH₃ from urea via urease, which the authors say may be restricted to land snails.

   **Inference from mass balance, not stated by Marin:** all three routes end in the external water at steady state. Two of them first move the proton (or the CO₂) into mantle tissue, which cannot store acid indefinitely (item 5), so over an averaging period the acid leaves the animal. The NH₃ route only reallocates the alkalinity of nitrogen excretion (row P11 below). It is not extra alkalinity.
4. **"Metabolic carbon" is two vectors added together.** If respired organic C supplies the shell carbon, the external effect is calcification (−2, −1) plus respiration (0, +1 per C, plus N/P terms). Moore's point that both HCO₃⁻ "originally" came from the atmosphere (p. 6–7) is about history. It does not describe the change that calcification causes.
5. **Internal pools are far too small to hold the acid.** DERIVED from these documents:
   - Unzueta withdrew about 1.5 mL of calcifying fluid (CF) per oyster (p. 8), at DIC ≈ 3,000–6,300 µmol kg⁻¹ (Fig. 1C, p. 3). That is about 5–10 µmol C.
   - One mature *C. virginica* shell cited by Moore weighs 499 g (p. 7). At 95–99 % CaCO₃ (p. 9) that is ≈ 4.7–4.9 mol CaCO₃.
   - Internal fluid pools are therefore about 5–6 orders of magnitude smaller than the shell they would have to buffer. They can delay acid export by hours: Unzueta reports a short delay between external acidification and the internal DIC response (p. 7). They cannot change annual budgets.
6. **What internal regulation *can* do.** Represent these as rate, timing or display effects only:
   - (a) keep the CF or mineralisation front supersaturated so G continues at low external Ω (Marin p. 13–14 [j. 1110–1111]; no rate law is given in these documents);
   - (b) shift timing, e.g. dissolving shell to buffer acidosis and re-precipitating later (Unzueta p. 7, citing its refs 9, 42 and 48), which is net zero over a cycle;
   - (c) select the polymorph: ACC → aragonite or calcite (Marin p. 11 [j. 1108]);
   - (d) alter shell δ¹³C (not quantified here).
7. **Minor edge cases.**
   - Ca²⁺ from food rather than water (Marin p. 13 [j. 1110]) changes when and where the Ca left seawater, not the total.
   - Minor co-precipitated ions (Mg²⁺, Sr²⁺, Na⁺, SO₄²⁻; Marin p. 14 [j. 1111]) shift TA by their charge. The effect is negligible.
   - Organic matrix (0.01–5 wt %; Marin p. 16 [j. 1113]) belongs in the organic-carbon budget.

### 0.1 Accompanying processes to model as SEPARATE vectors

Each vector is per mol of the named species, with Δ in the same units as the event (e.g. µmol kg⁻¹).

| # | Process (per mol of …) | Balanced reaction | ΔTA | ΔDIC | Provenance | Notes for the simulator |
|---|---|---|---|---|---|---|
| P1 | CaCO₃ precipitation (CaCO₃) | Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺, ≡ Ca²⁺ + 2HCO₃⁻ → CaCO₃ + CO₂ + H₂O | −2 | −1 | Marin p. 14 [j. 1111]; Moore p. 2, p. 6 | Same for every internal pathway. Use Ω_calcite for adult oyster shell (foliated calcite, Marin p. 6–7) and Ω_aragonite for larvae |
| P2 | CaCO₃ dissolution (CaCO₃) | CaCO₃ + CO₂ + H₂O → Ca²⁺ + 2HCO₃⁻ | +2 | +1 | Moore p. 7 (Reaction 2) | Internal shell dissolution by the animal (Unzueta p. 7) is transient storage. Count it only if shell mass falls |
| P3 | Aerobic respiration, carbohydrate (C) | CH₂O + O₂ → CO₂ + H₂O | 0 | +1 | STANDARD | Default "respiration" vector |
| P4 | N released as NH₄⁺ during catabolism (N) | organic-N → NH₄⁺ (C goes via P3) | +1 | 0 per N (C via P3) | STANDARD | Bivalve ammonium excretion. Needs an excretion N:C (or O:N) parameter, which these documents do not give. For Redfield matter (106C:16N:1P), NH₄⁺ + PO₄ release gives ΔTA = +16 − 1 = +15 per 106 C |
| P4b | Organic P released as phosphate (P) | organic-P → H₂PO₄⁻/HPO₄²⁻ | −1 | 0 | STANDARD | Small |
| P5 | Nitrification (N) | NH₄⁺ + 2O₂ → NO₃⁻ + 2H⁺ + H₂O | −2 | 0 | STANDARD | P4 + P5 gives −1 per N relative to organic N. Redfield matter with N ending as NO₃⁻ gives ΔTA = −17 per 106 C |
| P6 | Denitrification (NO₃⁻, CH₂O donor) | 5CH₂O + 4NO₃⁻ + 4H⁺ → 2N₂ + 5CO₂ + 7H₂O | +1 | +1.25 | STANDARD; process named by Unzueta (M00529), p. 4–6 | Net TA source only for nitrate supplied from outside. Coupled nitrification–denitrification of excreted NH₄⁺ (P4 + P5 + P6) gives 0 TA per N |
| P7 | DNRA (NO₃⁻ → NH₄⁺) | NO₃⁻ + 2CH₂O + 2H⁺ → NH₄⁺ + 2CO₂ + H₂O | +2 | +2 | STANDARD; Unzueta M00530 | Retained only while N stays as NH₄⁺ |
| P8 | Dissimilatory sulfate reduction (SO₄²⁻) | 2CH₂O + SO₄²⁻ → H₂S + 2HCO₃⁻ | +2 | +2 | STANDARD | **Not shown by Unzueta**: only the *assimilatory* module (M00176) is reported (see B7) |
| P9 | Sulfide reoxidation (S) | H₂S + 2O₂ → SO₄²⁻ + 2H⁺ | −2 | 0 | STANDARD | P8 + P9 is the same as aerobic respiration |
| P10 | Sulfate reduction + pyrite burial, Fe from Fe(III) oxide (S buried) | 15CH₂O + 8SO₄²⁻ + 2Fe₂O₃ + 16H⁺ → 4FeS₂ + 15CO₂ + 23H₂O | +2 | +1.875 | STANDARD (checked: elements and charge balance) | Permanent only while FeS₂ stays buried |
| P11 | Urea hydrolysis (urea) | CO(NH₂)₂ + H₂O → 2NH₃ + CO₂ | +2 | +1 | STANDARD; urease named in Marin p. 14 and Unzueta p. 4–7 | If the urea came from the animal's own N, urea synthesis (2NH₄⁺ + HCO₃⁻ → CO(NH₂)₂ + 2H₂O + H⁺; ΔTA −2, ΔDIC −1) cancels it. The net is then P4 (+1 TA per N): urea is a carrier, not extra alkalinity |
| P12 | Thiosulfate oxidation, SOX (S₂O₃²⁻) | S₂O₃²⁻ + 2O₂ + H₂O → 2SO₄²⁻ + 2H⁺ | −2 | 0 | STANDARD; Unzueta M00595 | |
| P13 | Microbial assimilatory uptake | NO₃⁻ uptake +1 TA; SO₄²⁻ uptake +2 TA; NH₄⁺ uptake −1 TA (per mol) | see cell | 0 | STANDARD; Unzueta M00531 and M00176 | Limited by microbial growth, so tiny |
| P14 | Carbonic anhydrase | CO₂ + H₂O ⇌ HCO₃⁻ + H⁺ | 0 | 0 | Marin p. 14–15; Moore p. 8 | Affects rate only. Must never move a state on the TA–DIC chart |
| P15 | CO₂ gas exchange or bubbling (CO₂) | CO₂(g) ⇌ CO₂(aq) | 0 | ±1 | STANDARD; Unzueta p. 8 (CO₂ and O₂/N₂ bubbling) | Ocean acidification is this vector. TA does not change (contrast Moore's "decreasing alkalinity", §C7 E10) |

**Committed (equilibrium) air–sea flux for any vector (DERIVED from first principles; implement in Module 1).**

For a small perturbation (ΔTA, ΔDIC) to water initially at atmospheric pCO₂, the CO₂ that must leave the water to restore the same pCO₂ (at the same T and S) is

- **F_out = ΔDIC − β·ΔTA**, where **β = (∂DIC/∂TA) at constant pCO₂, T, S**, computed by the engine from its constants.

Applied to the vectors above:

- Calcification (−2, −1): F_out = 2β − 1 = **ψ**. In seawater β < 1, because added alkalinity is shared between HCO₃⁻, CO₃²⁻ and B(OH)₄⁻. So ψ < 1, and ψ approaches 1 only in poorly buffered, low-pH water. ψ is **state-dependent and computed, never a constant**.
- Dissolution: −ψ.
- Respiration: +1.
- Pure TA addition (+1, 0): −β.
- Pure DIC removal (0, −1): −1.

The same formula shows that "alkalinity-generating" anaerobic respiration (P6–P10) still releases CO₂ in absolute terms, e.g. denitrification F = 1.25 − β per N. It is a *benefit* only relative to the counterfactual aerobic respiration of the same organic carbon. For large perturbations, re-solve the carbonate system at the target pCO₂ rather than using the linear form.

**Who overreaches.** Moore et al. reject the (−2, −1) mass balance through arguments about membranes, enzymes and "two minus one" accounting; each is wrong (§C7, E1–E8). Critics can overstate their case by:

- equating the stoichiometric "1 CO₂" with the atmospheric flux (it is ψ < 1);
- treating the release as immediate and local, when it waits for air–sea equilibration and may happen downstream (Module 3);
- counting bivalve respiration without a counterfactual;
- ignoring later shell dissolution, which reverses the flux.

See §C7 for the full list.

---

## A. Marin, Le Roy & Marie (2012), The formation and mineralization of mollusk shell

### A1. Citation and summary

Marin F., Le Roy N., Marie B. (2012). *The formation and mineralization of mollusk shell.* Frontiers in Bioscience (Scholar ed.) S4: 1099–1125 (January 1, 2012). UMR CNRS 5561 Biogeosciences, Université de Bourgogne, Dijon.

This is a narrative review with no site, dates, experiments or carbonate-system measurements. It covers:

- mollusk phylogeny and CaCO₃ mineralogy by class;
- shell microstructures (prismatic, spherulitic, laminar including nacre and foliated, crossed, homogeneous);
- the ultrastructure and formation model of nacre;
- larval shell formation (ACC first);
- shell-forming physiology: mantle epithelium, periostracum, extrapallial space and fluid (EPF), transport of Ca²⁺ and HCO₃⁻, a synthetic cellular model with the calcification equation and proton-removal options;
- shell repair, and a critique of the standard model (existence of an EPF; role of haemocytes);
- the organic matrix (chitin, acidic polysaccharides, lipids, pigments, peptides, proteins, "shellome" proteomics).

Molecular content is dominated by *Pinctada* and *Haliotis*. Oyster-specific content is limited:

- foliated calcite;
- larval ACC in *Ostrea edulis* and *Crassostrea gigas*;
- haemocyte-carried calcite in *C. virginica*;
- *Crassostrea* shell proteins (Fig. 7).

### A2. Key claims and evidence

1. **Shell formation is biologically controlled mineralisation** in a delimited space not in direct contact with the environment, guided by an organic matrix (p. 3 [j. 1100]). Evidence: review synthesis following Mann 1983.
2. **Mineralogy.** Mollusks mainly use calcite (stable) and aragonite (metastable, which diagenesis turns into calcite); ACC appears transiently and vaterite only exceptionally (p. 5 [j. 1102]). Fig. 1 lists Bivalvia as "Aragonite, Calcite" (p. 3 [j. 1100]). Nacre is always aragonite (p. 5, p. 8). Foliated microstructure (thin calcitic laths) is extremely developed in edible oysters and scallops and is presumed to be a fast way to thicken the shell (p. 6–7 [j. 1103–1104]). **For the model: adult oyster shell is predominantly calcite.**
3. **Larval shells form ACC first** (prodissoconch I). The early layer below the periostracum is granular and probably amorphous; a thin prismatic layer develops later. Studies cited include *O. edulis* and *C. gigas* (p. 11 [j. 1108]). Ref. 66's title (p. 23 [j. 1120]) describes ACC as a precursor phase for aragonite.
4. **EPF.** The periostracum seals a minute space that can be easily supersaturated (p. 13 [j. 1110]). The EPF:
   - is supersaturated with respect to CaCO₃;
   - contains Ca²⁺, HCO₃⁻, Na⁺, K⁺, Mg²⁺, Cl⁻, SO₄²⁻, minor Sr and Fe;
   - has pH 7.4–8.3 (marine and freshwater mollusks);
   - contains acidic proteins and glycosaminoglycans (GAGs) thought to inhibit precipitation except where needed;
   - varies radially and seasonally;
   - is hard to sample: the authors were not confident they had sampled the right fluid (p. 13 [j. 1110]).
5. **Ion sources.** Ca²⁺ comes from water or food (food only for land snails), absorbed by the inner mantle epithelium, gills and gut. Shell carbonate comes from seawater bicarbonate **and** metabolism, with no quantitative split (p. 13 [j. 1110]).
6. **Ion transport.** Ca²⁺ and HCO₃⁻ travel dissolved in haemolymph or as ACC granules (p. 14 [j. 1111]). Soluble ER Ca storage covers only a small part of demand (p. 14). CO₂ hydration by CA may occur upstream, near the site of mineralisation, or in the EPF (p. 14). Ions are "massively extruded" into the EPF by Ca-ATPases and bicarbonate channels (p. 14), but this membrane machinery is presupposed more than established (p. 15 [j. 1112]).
7. **Calcification equation and proton fate** (p. 14 [j. 1111]); see A4. The H⁺-ATPase evidence is described as tenuous, with one *Pinctada fucata* mantle H⁺-ATPase identified (p. 14).
8. **CA modes** (p. 15 [j. 1112]):
   - secreted but not incorporated in the shell (*Haliotis tuberculata*);
   - secreted and incorporated in the shell matrix (*Unio pictorum*).

   Nacrein combines a CA domain with CaCO₃ interaction (p. 18 [j. 1115]). The title of ref. 140 describes nacrein as a **negative regulator** of calcification in *P. fucata* (p. 26 [j. 1123]).
9. **Critique of the standard model** (p. 15–16 [j. 1112–1113]):
   - NanoSIMS suggests mantle cells sit in extremely close contact with the mineralisation front, which questions whether a distinct EPF exists;
   - haemocytes may matter: in *C. virginica* they carry calcite crystals to the calcification site (Mount et al. 2004).
10. **Organic matrix.** It is 0.01–5 wt % of the shell, raises fracture toughness by 2–3 orders of magnitude, and is >1 wt % in nacre and prisms but low in crossed-lamellar shell (p. 16 [j. 1113]). Crossed-lamellar shell is a "cheap" way to calcify because it uses little matrix (p. 7 [j. 1104]).
11. **Periostracum** protects the shell against dissolution in acidic (mangrove) environments and against fouling (p. 13 [j. 1110]).

### A3. Quantitative parameters

| ID | Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor (locator + paraphrase) |
|---|---|---|---|---|---|---|---|
| M-01 | EPF pH | 7.4–8.3 | pH (scale not stated) | range only; no n or SD | marine and freshwater mollusks generally (not species-specific) | p. 13 [j. 1110] | §5.1.3, EPF-composition paragraph: pH described as slightly basic, range given |
| M-02 | EPF saturation state | supersaturated wrt CaCO₃ | – | qualitative, no Ω | generic | p. 13 [j. 1110] | §5.1.3, opening description of the fluid |
| M-03 | EPF ions | Ca²⁺, HCO₃⁻; also Na⁺, K⁺, Mg²⁺, Cl⁻, SO₄²⁻; minor Sr, Fe | – | no concentrations | generic | p. 13 [j. 1110] | §5.1.3, list of inorganic ions |
| M-04 | EPF organics | acidic proteins and GAGs that inhibit precipitation | – | qualitative | generic | p. 13 [j. 1110] | §5.1.3, role of macromolecules |
| M-05 | EPF variability | varies from shell centre to edge and with season | – | qualitative | generic | p. 13 [j. 1110] | §5.1.3, radial zonation and seasonal variation |
| M-06 | Carbon source of shell carbonate | seawater HCO₃⁻ and metabolic CO₂ | – | **no split given** | generic | p. 13 [j. 1110]; p. 14 [j. 1111] | §5.1.4 last sentence; §5.1.5 bicarbonate paragraph |
| M-07 | Ca source | water or food (marine); food only (terrestrial); via inner mantle epithelium, gills, gut | – | not quantified | generic | p. 13 [j. 1110] | §5.1.4, Ca uptake sites |
| M-08 | Protons released per CaCO₃ (as written) | 1 | mol H⁺ mol⁻¹ CaCO₃ | stoichiometric | EPF, ignoring macromolecules | p. 14 [j. 1111]; Fig. 6 p. 12 [j. 1109] | §5.1.5, equation and following paragraph |
| M-09 | Organic matrix in shell | 0.01–5 | wt % | range across microstructures | all mollusks | p. 16 [j. 1113] | §6.1, second paragraph |
| M-10 | Organic content of nacre and prisms | > 1 (typical) | wt % | – | nacreous and prismatic layers | p. 16 [j. 1113] | §6.1, nacre/prism generalisation |
| M-11 | Organic content of crossed-lamellar shell | "low" | – | no number | crossed-lamellar | p. 16 [j. 1113]; p. 7 [j. 1104] | §6.1; §3.2 crossed structures |
| M-12 | Toughness gain from organic matrix | 2–3 | orders of magnitude | – | generic | p. 16 [j. 1113] | §6.1, effect on fracture toughness |
| M-13 | Nacre fracture resistance vs geological aragonite | > 1,000 | × | – | nacre | p. 8 [j. 1105] | §3.3.1 |
| M-14 | Bivalve mineralogy (class) | aragonite + calcite (apatite in some periostraca) | – | – | Bivalvia | p. 3 [j. 1100] | Fig. 1, CaCO₃ mineralogy column |
| M-15 | Edible-oyster foliated layer | calcite (thin laths) | – | – | edible oysters and scallops | p. 6–7 [j. 1103–1104] | §3.2, laminar microstructures: foliated |
| M-16 | Polymorph stability | calcite stable; aragonite metastable; ACC transient; vaterite exceptional | – | – | mollusks | p. 5 [j. 1102] | §3.1, last paragraph |
| M-17 | First larval polymorph | ACC (prodissoconch I) | – | – | incl. *O. edulis*, *C. gigas*, *M. mercenaria* | p. 11 [j. 1108] | §4.1, third paragraph |
| M-18 | Calcified layers per shell | 2–5, plus 1 organic layer | count | – | all mollusks | p. 4 [j. 1101] | §3.1, first sentence |
| M-19 | Nacre share of shell thickness | ≈ 50 | % of thickness | single species | *Unio pictorum* | p. 5 [j. 1102] | §3.1, Unio example |
| M-20 | Nacre tablet thickness | 0.5–1 | µm | – | nacre | p. 8 [j. 1105] | §3.3.2 |
| M-21 | Interlamellar matrix thickness | 20–50 | nm | – | nacre | p. 9 [j. 1106] | §3.3.3 |
| M-22 | Nacre nanograin size | ≈ 45 | nm | – | pearl-oyster nacre | p. 9 [j. 1106] | §3.3.3, AFM result |
| M-23 | Possibly amorphous tablet–gel interface | 5 | nm | hypothesis | nacre | p. 10 [j. 1107] | §3.3.4, growth step |
| M-24 | Fine vs coarse homogeneous crystals | threshold 5 | µm | – | homogeneous microstructure | p. 8 [j. 1105] | §3.2 |
| M-25 | Soluble (ER) Ca storage | covers only a small part of Ca demand | – | qualitative | generic | p. 14 [j. 1111] | §5.1.5, storage modes |
| M-26 | CA localisation modes | (1) secreted, not incorporated; (2) secreted and incorporated | – | – | *H. tuberculata*; *U. pictorum* | p. 15 [j. 1112] | §5.3, CA paragraph |
| M-27 | Haemocyte crystal transport | haemocytes carry calcite to the calcification site | – | qualitative (Mount et al. 2004) | *C. virginica* | p. 16 [j. 1113] | §5.3, last paragraph |
| M-28 | *Crassostrea* shell proteins | Cgigas-IMSP-1 to 8 (gigasins), F18\*, MPP1 (F46), RP-1; non-nacreous | – | \* = transcript-only | *Crassostrea* | p. 18 [j. 1115] | Fig. 7, *Crassostrea* row |
| M-29 | Concentration of molecular knowledge | > 90 % from *Pinctada* and *Haliotis* | % | – | – | p. 17 [j. 1114] | §6.3.2 |

### A4. Equations and stoichiometries

1. **Ca²⁺ + HCO₃⁻ → CaCO₃ + H⁺** (p. 14 [j. 1111]; also the Fig. 6 header, p. 12 [j. 1109], written as HCO₃⁻ + Ca²⁺ → CaCO₃ + H⁺).
   - Terms are dissolved ions in the EPF; the paper notes it ignores interactions with organic macromolecules.
   - The text layer shows the arrow as "Æ"; this is a font artefact, checked on the page image.
   - **Assessment: correct.** It implies (ΔTA, ΔDIC) = (−2, −1) per mol where it occurs.
2. **Proton removal, described in words** (p. 14 [j. 1111]):
   - (a) H⁺ reabsorbed by mantle cells through H⁺-ATPases.
   - (b) H⁺ + HCO₃⁻ → CO₂ + H₂O, catalysed by EPF carbonic anhydrase (after Wilbur & Saleuddin); the CO₂ may diffuse into the medium or into mantle tissue. Correct. Note that (b) uses a second HCO₃⁻: equation 1 plus (b) is exactly Moore's Reaction 1.
   - (c) NH₃ + H⁺ → NH₄⁺, with NH₃ from urease hydrolysis of urea. The paper writes no urea equation; the balanced form is CO(NH₂)₂ + H₂O → 2NH₃ + CO₂ (STANDARD). The authors say this may be limited to land snails.
3. **Metabolic CO₂ hydrated by CA to supply HCO₃⁻** (p. 14 [j. 1111], in words). Correct but incomplete as stated: each CO₂ + H₂O → HCO₃⁻ step releases one H⁺, which must also be exported. This is not an error in Marin (it is implicit), but it is the step Moore's argument overlooks (§C7, E5).

### A5. Carbonate-system methods

None. This is a review: no measurements, constants, software or Ω. The pH scale and method behind the EPF pH range (7.4–8.3) are not given.

### A6. Guidance for the simulator

- **Module 2.**
  - Implement calcification as (−2, −1), citing Marin's equation and Moore's Reaction 1 as equivalent.
  - Add an information panel listing the internal proton exits (H⁺-ATPase; CA → CO₂ diffusing out; NH₃/urease). It must not change the external vector.
  - Mineral selector: adult oyster shell = calcite (Ω_calcite); larval shell = ACC → aragonite (Ω_aragonite). No ACC solubility is given here; make it user-supplied or leave it unsupported.
- **Module 1, internal-fluid mode.** Allow speciation from pH + DIC for EPF/CF with a warning banner about non-seawater ionic composition and unknown pH scale. Show reference ranges side by side: Marin's EPF pH 7.4–8.3 (generic) and the measured *C. virginica* CF pH ≈ 6.6–7.65 (Unzueta, B3).
- **Module 4, shell to CaCO₃.** CaCO₃ fraction = 1 − organic fraction − minor phases. Marin's organic range (0.01–5 wt %) bounds the uncertainty. Moore p. 9 gives 95–99 % CaCO₃. Neither gives an oyster-specific value; use 0.95–0.99 in Monte Carlo unless oyster data are added.
- **Module 4, internal compartments.** Do not model EPF or haemocyte compartments in the reef model: the EPF's reality is disputed and haemocytes may carry crystals (Marin p. 15–16). Organism-level net vectors (P1–P4) are both enough and correct.
- **Neutral teaching point.** Marin explicitly says CO₂ from the EPF reaction may diffuse into the medium, or may be taken up by the mantle tissues (p. 14). A biology review thus already describes a route by which calcification acidity can leave the calcifying fluid. That the acid finally reaches external water is a steady-state mass-balance inference (§0 item 3), not a statement in Marin.

### A7. Caveats and conflicts

- Review only. Oyster-specific information is sparse, more than 90 % of molecular data come from two genera (p. 17), and the authors call the cellular model speculative (p. 10 and p. 15).
- **EPF pH range (7.4–8.3)** has no species, method or pH scale, and the authors doubt EPF sampling (p. 13). It **conflicts** with the *C. virginica* CF pH measured by Unzueta (≈ 6.6–7.65, mostly below 7.4; B3, U-18 to U-20).
- The existence of a well-mixed EPF is itself questioned (p. 15). Bulk-fluid chemistry may not represent the mineralisation front.
- Minor internal inconsistency, not relevant to the model: cephalopods number about 900 species in the text (p. 4) but about 800 in Fig. 1 (p. 3).
- Published in 2012. The molecular sections predate later oyster CF microbiome work.

---

## B. Unzueta-Martínez et al. (2026), Coexpression among eastern oyster host and microbiome genes suggests coordinated regulation of calcifying fluid chemistry

### B1. Citation and summary

Unzueta-Martínez A., Delaney J.A., Morkeski K., Ross A., Wang Z.A., Girguis P.R. (2026). *PNAS* 123(11): e2521539123, doi:10.1073/pnas.2521539123. Received 4 Sep 2025, accepted 23 Jan 2026, published 10 Mar 2026. Open access (CC BY 4.0). Harvard OEB, WHOI and CU Boulder.

**Design** (p. 2, p. 7–8). Laboratory experiment; the experiment dates are not given in the main text.

- **Animals.** Adult diploid *Crassostrea virginica*, 88–100 mm shell length, n = 40, from Thatch Island Oysters, Barnstable MA (41°42′37.6″N 70°18′18.5″W).
- **Seawater.** Hampton State Pier NH, S = 34; UV-sterilised, 30-µm filtered, stored at 6 °C, warmed to 18 °C.
- **Sampling port.** 2-mm hole about 2 cm from the hinge, then 2 weeks' recovery.
- **Tanks.** Eight aerated 20-L aquaria, 5 oysters per tank.
  - Four "tidal pH" tanks: CO₂ at 1 mL min⁻¹ for 5 h 35 min, then O₂/N₂ (21/79 %) at 175 mL min⁻¹ for 5 h 35 min, a 12 h 50 min cycle.
  - Four constant-pH tanks bubbled with room air.
- **Sampling.** Five time points (06:25, 09:37, 12:50, 16:02, 19:14), every 3 h 12 min. One oyster per tank per time, so n = 4 per treatment per time and each oyster is sampled once.
- **Measurements.** Seawater pH, conductivity and DIC. CF pH, conductivity, temperature and DIC from about 1.5 mL of CF. CF metatranscriptomes (host and microbes) at the last three time points.
- **Conditions.** Oysters stayed submerged in oxygen-replete water throughout: no emersion and no hypoxia.

### B2. Key claims and evidence

1. **CF pH stayed relatively stable through the tidal pH cycle** (abstract p. 1; Results p. 2; Fig. 1B p. 3).
   - The only significant treatment difference was at 19:14 (t test, Benjamini–Hochberg, P_adj = 0.048).
   - Within the tidal treatment, 12:50 vs 19:14 differed modestly (P_adj = 0.032; SI Table S2).
2. **CF pH and DIC were decoupled** (p. 2, p. 7).
   - The 16:02 treatment difference was not significant after FDR correction (P_adj = 0.15).
   - Within the tidal treatment DIC_CF varied with time (one-way ANOVA, P = 0.0007), and 16:02 was higher than every other time point (P_adj < 0.005).
   - The peak came just after the lowest seawater pH, with no shift in CF pH.
3. **Most DIC_CF is HCO₃⁻**, with less CO₂(aq) and CO₃²⁻, consistently across treatments (p. 2; Fig. 1D; SI Tables S5–S6).
4. **Host genes** (p. 2; Fig. 2B p. 4).
   - Curated biomineralisation-toolkit genes were consistently lower in the tidal treatment at 16:02.
   - PMCA, H⁺-ATPase, Shematrin and FN3 proteins were higher in controls.
   - The Discussion (p. 7) says ion-transport and acid–base genes rose at 12:50 (low tide) and declined by 16:02 and 19:14. In Fig. 2B, SLC4 and H⁺-ATPase/NHE/VGHC are positive at 12:50, but PMCA and host CA are negative.
5. **Microbial genes** (p. 4; Fig. 3B p. 5).
   - Text: denitrification, nitrate-reduction and "sulfur reduction" genes rose in tidal pH, especially at 16:02 and 19:14; carbonic anhydrase and sulfur-oxidation genes were more abundant in controls.
   - The figure, read with its own legend, is not consistent with this; see B7 caveat 4.
6. **No microbial gene correlated with seawater pH, seawater DIC or CF pH.** rnfA, nirA and sir correlated with DIC_CF (p. 4; SI Fig. S5).
7. **Coexpression network (WGCNA)** (p. 4).
   - 67 host and 19 microbial modules; 19 host modules and 1 microbial module correlated with environmental variables (P < 0.01).
   - Host modules linked to microbial modules held more neuro-immune genes (Wilcoxon W = 475.5, P = 0.048).
8. **Microbial modules collectively encode** denitrification, nitrate and sulfate reduction, thiosulfate oxidation, urease and CA (p. 4; Fig. 4C p. 6). Modules enriched in these KEGG processes:
   - ME4 for denitrification;
   - ME1 for **assimilatory** sulfate reduction;
   - ME10 for thiosulfate oxidation.
9. **Interpretation** (p. 7).
   - The 16:02 DIC spike is likely a host compensatory response, possibly mobilising bicarbonate from shell dissolution to buffer internal pH, as closed-valve oysters do under hypoxia (citing its refs 9, 42, 48).
   - Microbial CA and urease may support host pH and DIC regulation.
   - Microbial metabolism may contribute to local pH buffering.
10. **Conclusion** (p. 1, p. 7). Oysters actively regulate CF pH over short timescales, and microbes may influence CF pH, alkalinity and calcification.
    - The paper makes **no claim about net CO₂ fluxes or carbon sequestration**.

### B3. Quantitative parameters

Figure values (≈) are medians of n = 4. Time points are in the order 06:25 / 09:37 / 12:50 / 16:02 / 19:14 unless stated.

| ID | Parameter | Value | Units | Range / uncertainty (n) | Conditions | Page | Anchor (locator + paraphrase) |
|---|---|---|---|---|---|---|---|
| U-01 | Oysters | adult diploid *C. virginica*, 88–100 mm shell length | mm | – | farmed, Barnstable MA | p. 7 | Methods, oyster collection |
| U-02 | Number of oysters | 40 (20 tidal, 20 control) | ind. | – | – | p. 2, p. 7 | Results first paragraph; Methods |
| U-03 | Source coordinates | 41°42′37.6″N 70°18′18.5″W | – | – | Thatch Island Oysters | p. 7 | Methods |
| U-04 | Salinity | 34 | PSU | – | Hampton State Pier NH water, UV-sterilised, 30-µm filtered | p. 7 | Methods, seawater source |
| U-05 | Temperature | 18 | °C | experimental T was measured but **not reported** in the main text | rearing water warmed to 18 °C | p. 7–8 | Methods |
| U-06 | Seawater storage | 6 °C, 7,500-L recirculating tank | °C, L | – | – | p. 7 | Methods |
| U-07 | Food during recovery | 20 mL of a 1 % Shellfish Diet 1800 solution | mL | feeding during the experiment not stated | recovery tank | p. 7 | Methods |
| U-08 | Sampling port | 2-mm hole about 2 cm from the hinge; 2-week recovery | mm, cm | – | glued luer-lock port | p. 8 | Methods, port installation |
| U-09 | Aquaria | 20-L polycarbonate; 4 tanks per treatment; 5 oysters per tank | L | – | aerated | p. 8 | Methods, tidal pH exposure |
| U-10 | CO₂ addition | 1 mL min⁻¹ for 5 h 35 min | mL min⁻¹ | – | mass-flow controlled | p. 8 | Methods, tidal pH exposure |
| U-11 | pH restoration | O₂/N₂ (21/79 %) at 175 mL min⁻¹ for 5 h 35 min | mL min⁻¹ | – | – | p. 8 | Methods, tidal pH exposure |
| U-12 | Cycle length | 12 h 50 min | h | – | "tidal" pH cycle | p. 8 | Methods |
| U-13 | Sampling schedule | every 3 h 12 min: 06:25, 09:37, 12:50, 16:02, 19:14 | clock time | – | – | p. 3 (Fig. 1 caption), p. 8 | Fig. 1A; Methods |
| U-14 | Replication | n = 4 per treatment per time (1 oyster per tank) | – | each oyster sampled once | – | p. 2, p. 8 | Results; statistics methods |
| U-15 | CF withdrawn per oyster | ≈ 1.5 (500 µL pH/conductivity/T; 500 µL DIC; 500 µL RNA) | mL | – | 20-gauge gavage needle via port | p. 8 | Methods, CF chemistry |
| U-16 | Seawater pH, control | ≈ 7.83 / 7.74 / 7.65 / 7.64 / 7.65 | pH (scale unclear) | points within ≈ ±0.05 of medians | constant pH | p. 3 | Fig. 1B, left panel |
| U-17 | Seawater pH, tidal | ≈ 7.86 / 7.25 / 6.92 / 7.48 / 7.62 | pH | minimum point ≈ 6.86 at 12:50 | CO₂ bubbling | p. 3 | Fig. 1B, left panel |
| U-18 | CF pH, control | ≈ 6.82 / 7.34 / 7.21 / 7.09 / 7.04 | pH | 06:25 points ≈ 6.62–7.23 | – | p. 3 | Fig. 1B, right panel |
| U-19 | CF pH, tidal | ≈ 7.26 / 7.35 / 7.05 / 7.19 / 7.42 | pH | 19:14 points ≈ 7.31–7.65 | – | p. 3 | Fig. 1B, right panel |
| U-20 | CF pH, all individuals | ≈ 6.62–7.65 | pH | 40 animals | – | p. 3 | Fig. 1B |
| U-21 | CF pH treatment effect | significant only at 19:14: P_adj = 0.048 | – | t test, BH-adjusted | – | p. 2 | Results, decoupling subsection |
| U-22 | CF pH within tidal | 12:50 vs 19:14: P_adj = 0.032 | – | Tukey HSD | – | p. 2 | Results (SI Table S2) |
| U-23 | Seawater DIC, all samples | ≈ 1,850–2,280 | µmol kg⁻¹ | – | – | p. 3 | Fig. 1C, left panel |
| U-24 | Seawater DIC medians | control ≈ 2,080 / 2,050 / 1,930 / 1,900 / 1,950; tidal ≈ 2,010 / 2,170 / 2,180 / 2,030 / 2,040 | µmol kg⁻¹ | – | – | p. 3 | Fig. 1C |
| U-25 | CF DIC, control | ≈ 4,150 / 3,770 / 3,520 / 3,980 / 3,140 | µmol kg⁻¹ | individuals ≈ 2,870–5,030 | – | p. 3 | Fig. 1C, right panel |
| U-26 | CF DIC, tidal | ≈ 3,080 / 3,390 / 3,350 / **6,300** / 3,530 | µmol kg⁻¹ | individuals ≈ 2,500–7,280 | – | p. 3 | Fig. 1C, right panel |
| U-27 | CF DIC, tidal 16:02 spread | box ≈ 5,440–6,960; points ≈ 4,470–7,280 | µmol kg⁻¹ | n = 4 | rising tide | p. 3 | Fig. 1C |
| U-28 | CF DIC statistics | 16:02 between treatments P_adj = 0.15 (n.s.); within tidal ANOVA P = 0.0007; 16:02 > all other times, P_adj < 0.005 | – | – | – | p. 2 | Results, decoupling subsection |
| U-29 | CF DIC species | mostly HCO₃⁻ (≈ 2,400–6,900); CO₂(aq) ≈ 100–850 (highest in controls at 06:25); CO₃²⁻ ≈ 20–110 | µmol kg⁻¹ | computed with seacarb, constants in B5 | – | p. 2–3 | Results; Fig. 1D, right panel |
| U-30 | Seawater DIC species | HCO₃⁻ ≈ 1,600–2,030; CO₂ ≈ 10–180; CO₃²⁻ ≈ 30–150 | µmol kg⁻¹ | – | – | p. 3 | Fig. 1D, left panel |
| U-31 | CF : seawater DIC ratio | ≈ 1.5–3.1 for same-time medians; ≈ 1.2–3.6 for individual extremes (DERIVED from U-23 to U-27) | – | – | – | p. 3 | Fig. 1C |
| U-32 | Host DE transcripts | control-enriched 403 / 642 / 114; tidal-enriched 203 / 149 / 458 (12:50 / 16:02 / 19:14) | count | – | – | p. 4 | Fig. 2 caption |
| U-33 | Host transcripts after filtering | 66,451 → 55,005 | count | ≥ 5 reads in ≥ 2 samples | – | p. 9 | Methods, oyster statistics |
| U-34 | Host toolkit log2FC at 16:02 | all 15 families negative, ≈ −1.5 to −3.9 (PMCA ≈ −3.9; CA ≈ −2.5; SLC4 ≈ −1.5; H⁺-ATPase/NHE/VGHC ≈ −1.9) | log2 (tidal/control) | negative = higher in control | – | p. 4 | Fig. 2B |
| U-35 | Host toolkit log2FC at 12:50 and 19:14 | 12:50: SLC4 ≈ +0.55; H⁺-ATPase/NHE/VGHC ≈ +0.5; PMCA ≈ −1.3; CA ≈ −0.15. 19:14: SLC4 ≈ +1.4; VDCC ≈ −2.4; CA ≈ −2.1; H⁺-ATPase ≈ −1.6 | log2 | – | – | p. 4 | Fig. 2B |
| U-36 | Microbial KEGG orthologs | 3,810 → 2,644 after filtering | count | – | – | p. 9 | Methods, microbiome statistics |
| U-37 | Microbial DE transcripts | control-enriched 87 / 200 / 150; tidal-enriched 63 / 62 / 168 (12:50 / 16:02 / 19:14) | count | – | – | p. 5 | Fig. 3 caption |
| U-38 | Microbial carbonate-related log2FC (selected) | 12:50: norB ≈ +7.3, norC ≈ +6.3, nosZ ≈ +6.5, soxA ≈ −4.1, ureC ≈ −6.2. 16:02: norB ≈ −7.6, norC ≈ −6.6, nosZ ≈ −8.7, nirD ≈ −5.8, nasC/nasA ≈ −6.6, cysNC ≈ −9.3, cah ≈ +4.0, cynT/can ≈ −6.6. 19:14: nirS ≈ −7.0, napB ≈ −5.6, nosZ ≈ −5.5, nrfH ≈ −3.8, napA ≈ −8.6, narH ≈ −3.9, nirD ≈ +6.4, nirB ≈ +6.3, sat/met3 ≈ −4.2, cysC ≈ +4.5, cysJ ≈ −6.8, soxY ≈ +3.4 | log2 | + = higher in tidal pH (per figure legend) | – | p. 5 | Fig. 3B |
| U-39 | Microbial genes associated with DIC_CF | rnfA, nirA, sir | – | DESeq2 regression on CF DIC | – | p. 4 | Results (SI Fig. S5) |
| U-40 | WGCNA settings and output | soft power 5 (host) and 6 (microbes); min module size 30; merge cut height 0.25; 67 host and 19 microbial modules | – | – | – | p. 9 | Methods, coexpression |
| U-41 | Environment-correlated modules | 19 host, 1 microbial | count | P < 0.01 | – | p. 4 | Results, coexpression |
| U-42 | Neuro-immune enrichment test | Wilcoxon W = 475.5, P = 0.048 | – | – | – | p. 4 | Results, coexpression |
| U-43 | Pathway completeness, pooled microbial modules | denitrification (M00529) ≈ 90 %; DNRA (M00530) ≈ 100 %; assimilatory nitrate reduction (M00531) ≈ 50 %; assimilatory sulfate reduction (M00176) ≈ 69 %; SOX thiosulfate oxidation (M00595) ≈ 63 %; urease ≈ 57 %; CA ≈ 67 % | % of KOs | – | – | p. 6 | Fig. 4C |
| U-44 | Enriched microbial modules | ME4 denitrification; ME1 assimilatory sulfate reduction; ME10 thiosulfate oxidation | – | stars in Fig. 4C | – | p. 4, p. 6 | Results; Fig. 4C |
| U-45 | Validity range of Roy et al. 1993 constants | S 5–45, T 0–45 °C | – | from the reference title | – | p. 9 (ref. 57) | Reference list |
| U-46 | DE significance threshold | Methods: P_adj < 0.01; figure captions: P_adj < 0.05 | – | **inconsistent** (B7) | – | p. 9 vs p. 4–5 | Methods vs Fig. 2 and 3 captions |

### B4. Equations and stoichiometries

- The paper contains **no chemical equations or stoichiometries**. It names processes that it says alter pH and alkalinity, without quantifying them.
- Statistical models (p. 9): DESeq2 design `~ Time point + Treatment + Time point:Treatment`; single-factor regressions `~CF pH`, `~CF DIC`, `~tank water pH`, `~tank water DIC`.
- Stoichiometry for each named microbial process is in table 0.1: denitrification P6, DNRA P7, assimilatory uptake P13, thiosulfate oxidation P12, urease P11, CA P14.
- **Critical reading.**
  - The sulfur pathway reported and enriched is **assimilatory** sulfate reduction (KEGG M00176; genes sat/met3, cysNC, cysC, cysJ). Assimilatory reduction builds S into biomass. Its TA effect is +2 per S assimilated and is limited by microbial growth.
  - No dissimilatory sulfate-reduction genes (e.g. dsrAB or aprAB) appear in Fig. 3B or 4C. So the paper does **not** demonstrate the alkalinity-generating dissimilatory sulfate reduction (P8) implied by the sulfate-reducing-bacteria hypotheses it cites (refs 16–18, 20–21).
  - In KEGG naming, the DIC_CF-associated genes nirA and sir are ferredoxin-dependent **assimilatory** nitrite and sulfite reductases.
  - Denitrification genes (nirS, norB/C, nosZ, napAB, narH) and DNRA genes (nirB/D, nrfH) are present. They would produce TA only by consuming nitrate (P6, P7), and the supply of nitrate to the CF is unknown.

### B5. Carbonate-system methods

- **Seawater pH.** Mettler-Toledo InLab Expert Pro-ISM electrode, calibrated with NBS buffers pH 7.01 and 10.01 (slope) and a Dickson seawater CRM (intercept) (p. 8). The resulting **pH scale is not stated**; the calibration is a hybrid.
- **CF pH.** Microelectrodes Inc. MI-406 flat-membrane electrode on a 500-µL aliquot in an open 1.5-mL tube, with an ATC NTC 30 kΩ temperature probe and a Mettler S470 meter (p. 8). **CF electrode calibration is not described.**
- **Conductivity.** InLab 731-ISM for seawater; MI-915 micro-electrode for CF (p. 8). CF salinity is not reported.
- **DIC.** Apollo SciTech DIC auto-analyzer at WHOI, calibrated with Dickson CRMs (p. 8).
  - Seawater: 250-mL borosilicate bottles poisoned with 500 µL saturated ZnCl₂, stored at 4 °C.
  - CF: 500 µL diluted in 2.5 mL RNase-free water, filtered through 0.22 µm into gas-tight glass syringes (Apiezon L grease), stored at 4 °C. **No poison is mentioned for CF**, even though CF microbes are the subject of the paper.
- **Speciation software and constants.** seacarb, version not stated (described as analogous to CO2SYS). K1 and K2 from Roy et al. 1993; KHSO₄ from Dickson 1990; total boron from Lee et al. 2010 (p. 8).
- **Not stated:** KF, pH scale, input pair (presumably pH + DIC), and the T and S used for CF.
- **Not reported in the main text:** TA, pCO₂ and Ω.
- **Gas exchange.** Not applicable (bubbled aquaria). No air–sea flux was computed.

### B6. Guidance for the simulator

- **Module 1.**
  - Provide the Unzueta constant set: Roy 1993 K1/K2, Dickson 1990 KHSO₄, Lee 2010 total boron. Enforce Roy's stated validity range (S 5–45, T 0–45 °C).
  - Record pH-scale metadata explicitly. This paper does not specify its scale, so imported CF and seawater pH must be flagged "scale unknown".
  - **Validation exercise V4 (needs SI Tables S1–S6, the measured T, and the authors' GitHub data):**
    1. Reproduce HCO₃⁻, CO₂ and CO₃²⁻ from each pH + DIC pair.
    2. Back-calculate TA for every seawater sample.
    3. Check that control and tidal tanks share one TA. CO₂ bubbling (P15) must not change TA, so a TA mismatch would point to pH-scale or calibration problems.
- **Module 1 internal-fluid demo (DERIVED, illustrative).**
  - Hold pH constant. Then ΔTA_carb/ΔDIC = (HCO₃⁻ + 2CO₃²⁻)/DIC, which is ≈ (5,800 + 2×70)/6,300 ≈ 0.94 at the tidal 16:02 point (Fig. 1D values).
  - So the ≈ +2,900 µmol kg⁻¹ DIC_CF spike (≈ 3,400 → 6,300) at unchanged pH implies roughly +2,700 µmol kg⁻¹ TA in the CF.
  - In vector terms this lies between pure CO₂ input (0:1) and CaCO₃ dissolution (2:1). For example, about 1,350 µmol kg⁻¹ of shell dissolution plus about 1,550 µmol kg⁻¹ of CO₂ input fits, which is consistent with the authors' shell-dissolution hypothesis.
  - Without measured TA the split cannot be determined; this is a teaching use of the vector chart only.
  - Scale: per kg of CF, i.e. µmol amounts per oyster. It is internal, transient and irrelevant to the external budget (§0, point 5).
- **Module 2.**
  - Add a "CO₂ bubbling" preset (0, ±x) mirroring the experiment's forcing.
  - Add optional CF-microbial vectors (P6, P7, P11, P12, P13) with **default rate 0**: the paper gives expression data, not rates.
  - Display the rule that alkalinity from nitrate consumption counts the same wherever it happens (CF, water column or sediment). The location of a process changes timing, not the external balance.
- **Module 3.** Nothing about air–sea exchange. The tidal forcing (12 h 50 min period; seawater pH swing ≈ 7.86 → 6.92) is a lab design, not field data.
- **Module 4.**
  - Do not include CF processes at reef scale.
  - Internal shell dissolution during acid stress is transient storage; exclude it from annual net totals unless shell mass declines.
  - This paper provides no calcification, respiration, excretion or burial rates.

### B7. Caveats, disputes, weaknesses

1. **Small, cross-sectional samples.**
   - n = 4 per treatment per time, and each oyster was sampled once, so "temporal dynamics" compare different animals.
   - Variation between animals is large. Before the treatments diverged (06:25, equal seawater pH), CF pH already ranged from ≈ 6.6 to 7.3 (Fig. 1B).
   - The treatment difference in DIC_CF at 16:02 is not significant after FDR (P_adj = 0.15). The spike rests on the within-treatment time effect.
2. **No CF TA, Ω, O₂ or pCO₂** was measured. The alkalinity effects of microbes are inferred from gene annotations, with **no rates**. The paper says nothing about net CO₂ fluxes or carbon sequestration and should not be cited as evidence that microbes make oyster calcification a CO₂ sink.
3. **"Sulfate reduction" is assimilatory** (M00176; nirA and sir are assimilatory reductases). This is not evidence of dissimilatory, alkalinity-generating sulfate reduction (B4).
4. **Apparent text–figure inconsistency (p. 4 vs Fig. 3B p. 5).**
   - The text says denitrification genes were higher in tidal pH, particularly at the 16:02 and 19:14 time points, and that CA and sulfur-oxidation genes were more abundant in controls.
   - Fig. 3B, read with its colour legend (negative log2FC = enriched in control, the same sign convention that matches the text for Fig. 2B), shows:
     - denitrification genes norB, norC and nosZ higher in tidal pH **only at 12:50**;
     - norB, norC, nosZ, nirS, napAB and narH higher in **controls** at 16:02 and 19:14;
     - CA mixed: cah higher in tidal pH at 16:02, cynT/can higher in controls;
     - sulfur oxidation mixed: soxA control-enriched at 12:50, soxY tidal-enriched at 19:14.
   - Check the authors' GitHub count matrices before relying on either version.
5. **Inconsistent significance threshold.** Methods give P_adj < 0.01 (p. 9); the Fig. 2 and 3 captions give P_adj < 0.05.
6. **Inconsistent valve.** The port is said to be in the "right valve" (p. 7) but drilled in the "left valve" (p. 8). Minor.
7. **CF sampling and handling artefacts** (direction and size not reported):
   - CF was drawn about 2 cm from the hinge. Marin warns that EPF composition varies radially and is hard to sample correctly (p. 13 [j. 1110]). About 1.5 mL was withdrawn and contamination by hemolymph or mantle-cavity water is not addressed.
   - CF pH was measured in an open tube even though CF CO₂(aq) (≈ 100–850 µmol kg⁻¹) exceeds seawater CO₂(aq) at every time point (≈ 10–180 µmol kg⁻¹; more than an order of magnitude higher under control conditions; Fig. 1D). Degassing would raise pH and lower DIC.
   - The CF DIC aliquot was diluted 1:5 with RNase-free water whose own DIC is not reported, filtered, and not poisoned.
8. **Constants and pH scale.** Seawater constants were applied to a fluid with a different ionic make-up and DIC ≈ 1.5–3.1× seawater (medians). The pH scale is unstated and the electrode calibration is hybrid. Treat CF speciation as approximate.
9. **Lab realism.** Submerged, oxygen-replete, 18 °C (assumed), S 34, UV-filtered seawater, with CO₂ bubbling that mimics a respiration-driven DIC rise without the O₂ decline. "Tidal" refers to the pH forcing only; there was no emersion.
10. **Conflict with Marin and Moore on CF chemistry.**
    - Measured CF pH (≈ 6.6–7.65) is below Marin's generic EPF range (7.4–8.3), and below seawater pH except at the most acidic tidal point.
    - The oyster CF as sampled is **CO₂-rich and not alkalinised**, unlike the calcifying fluids of foraminifera and corals that Moore et al. cite (Moore p. 3).
    - Precipitation may happen at the mineralisation front rather than in the bulk fluid (Marin p. 15 [j. 1112]).

---

## C. Moore, Heilweck, Fears, Petros, Squires, Tamburini & Waldron (2023), Potential of ocean calcifiers to sequester atmospheric carbon in quantity and even reverse climate change

### C1. Citation and summary

Moore D., Heilweck M., Fears W.B., Petros P., Squires S.J., Tamburini E., Waldron R.P. (2023). *Potential of ocean calcifiers to sequester atmospheric carbon in quantity and even reverse climate change.* Journal of Fisheries Research 7(1):132 (Allied Academies). DOI 10.35841/aajfr-7.1.132.

- Received 31 Dec 2022, reviewed 21 Jan 2023, published 30 Jan 2023. No external funding (p. 12).
- Affiliations include the University of Manchester, Kaapa Biotech Oy, University of Ferrara, and two independent researchers.
- Factual note: co-author Tamburini is an author of several of the life-cycle assessments (LCAs) cited in support (refs 58, 79–81).

This is a perspective/advocacy paper with **no new data and no carbonate-system calculations**. It rebuts two criticisms of shellfish-based carbon capture:

- (i) ocean acidification (OA) harms calcifiers;
- (ii) calcification returns CO₂ to the atmosphere.

It concludes that shellfish should be farmed for their shells, as a permanent carbon offset. Its evidence is:

- an anecdotal mussel meal (Fig. 1);
- EU aquaculture statistics (Aquaculture Advisory Council, AAC 2022);
- FAO harvest totals for 2010–2017;
- gross mass-ratio arithmetic (shell × 12 % C);
- qualitative cell-biology arguments: membranes, carbonic anhydrase, foraminiferal proton pumping.

### C2. Key claims, evidence offered, and assessment

| # | Claim | Page | Evidence offered | Assessment (details in C7) |
|---|---|---|---|---|
| 1 | Calcifiers convert atmospheric CO₂ into CaCO₃ shells | p. 1, 6, 7 | none (framing) | **Incorrect.** Shell C comes from seawater DIC and/or respired C. Precipitation raises pCO₂ (E1) |
| 2 | Calcification releases CO₂ only in open water in equilibrium with the atmosphere; living calcifiers calcify inside isolated compartments | p. 1–3, 8, 12 | cell-membrane biology; foraminiferal pH > 9 | **Incorrect** for the net effect. Compartments change rates, not mass balance (E3). Their own foraminifera example shows protons pumped out |
| 3 | "Two minus one": both HCO₃⁻ came from the atmosphere, so 1 precipitated C and 1 released C cannot be a net return | p. 7 | verbal arithmetic | **Incorrect accounting** (wrong baseline) (E2) |
| 4 | Carbonic anhydrase means there is no CO₂ return | p. 8 | CA families; nacrein | **Incorrect.** Enzymes do not shift equilibria (E4) |
| 5 | Released CO₂ is quickly re-hydrated and reused for calcification | p. 8 | dissolution kinetics | **Incorrect.** Each hydration releases H⁺ (E5) |
| 6 | Calcifiers make only controlled emissions to the surrounding water, none to the atmosphere | p. 8 | – | **Self-contradictory.** Local emissions reach the atmosphere through gas exchange unless the water is exported or subducted (E6) |
| 7 | Mussels would fizz if calcification emitted CO₂ | p. 8 | rhetorical | **Strawman** (E7) |
| 8 | Reaction 2 at depth: carbonate ion "remains intact"; pressure acts because gaseous CO₂ is the only compressible reactant | p. 7–8 | CCD description | **Chemically wrong** (E8) |
| 9 | CaCO₃ is effectively insoluble and fully stable in shallow water | p. 7 | – | **Overstated** (E9) |
| 10 | OA is better described as "decreasing alkalinity"; today's oceans are alkaline | p. 3–5 | Brewer 1997 table; Tanhua quote | **Terminology error.** CO₂ uptake leaves TA unchanged (E10) |
| 11 | OA experiments use pH levels not expected for about a century, so they are irrelevant now | p. 4–6 | *T. granosa*, *Mytilus*, Kroeker meta-analysis | **Partly fair** (responses vary), **but** nearshore pH already reaches these levels (E17) |
| 12 | Bivalves keep calcifying with closed valves during emersion | p. 5 | none | **Unsupported.** Literature cited by Unzueta describes shell *dissolution* during valve closure (E16) |
| 13 | Shell mass equals permanent CO₂ removal (≥ half of body weight; 1,606 t CO₂ per 10,000 t mussels; a quarter tonne of CO₂ per tonne harvested; 1.32 Mt C yr⁻¹ globally) | p. 6, 7, 9, 11 | mass ratios | **Gross mineral C mislabelled as net removal; internal inconsistencies** (E13) |
| 14 | Respiration is irrelevant to carbon sequestration | p. 9–10 | analogy to boat crew, trees | **Partly valid** (counterfactual) **and partly wrong** (E14) |
| 15 | Shells sequester atmospheric C "permanently" (500 million years) | p. 10 | fossil record, middens | **Confuses storage with removal** (E15) |
| 16 | A mussel farm sequesters 3× as much C per unit area as terrestrial ecosystems retain | p. 10 | none | **Unsupported** (E18) |
| 17 | Coccolithophores are "detoxifying" atmospheric CO₂ | p. 4 | 40 % coccolith mass increase | **Not demonstrated.** Calcification alone raises pCO₂ (E19) |

### C3. Quantitative parameters

| ID | Parameter | Value | Units | Range / uncertainty | Conditions | Page | Anchor (locator + paraphrase) |
|---|---|---|---|---|---|---|---|
| C-01 | Shell fraction of fresh weight (convention) | 50 | % | adopted for arithmetic convenience; authors call it an underestimate | bivalves, generic | p. 7 | paragraph adopting the 50 % convention |
| C-02 | Mussel meal | 810 g fresh → 296 g dry shell (DERIVED 36.5 % shell) | g | single anecdote | *Mytilus*, two servings | p. 6 (Fig. 1), p. 7 | Fig. 1 caption; lunch paragraph |
| C-03 | C in that shell | ≈ 36 (DERIVED 35.5 at 12.0 %) | g C | assumes 100 % CaCO₃ | – | p. 7 | lunch paragraph |
| C-04 | Weekly-meal global scenario | ≈ 7.5 (DERIVED: implies ≈ 8.0 × 10⁹ people) | Mt C yr⁻¹ | – | hypothetical | p. 7 | same paragraph |
| C-05 | *C. virginica* shell "armour" | 5–6 × body weight in shell | ratio | quoted from Waldron 2019 | Gulf oyster | p. 7 | Waldron quote |
| C-06 | Single oyster | flesh 85 g (3 oz); shell 499 g (1.1 lb). DERIVED: shell/flesh 5.87; shell share of flesh + shell 0.854 | g | n = 1 | dredge survey, Terrebonne Parish LA, Sep 2018 | p. 7 | Waldron example |
| C-07 | EU 2019 marketed shellfish | 580,044 | t live weight | – | oysters, mussels, clams | p. 7 | AAC paragraph |
| C-08 | EU 2019 shells (consumer level) | 458,700 | t | – | – | p. 7 | AAC paragraph |
| C-09 | Meat share of live weight | oysters 8.5; mussels 25; clams 14 | % | – | harvested bivalves (AAC) | p. 7 | AAC paragraph |
| C-10 | Farmed shell debris (mortality) | oysters 25; mussels 20; clams 4 | % of harvest live weight | – | – | p. 7 | AAC paragraph |
| C-11 | EU 2019 shell debris | 118,230 | t | – | – | p. 7 | AAC paragraph |
| C-12 | EU 2019 total farmed shell | 576,930 (DERIVED: equals C-08 + C-11) | t | – | – | p. 7 | AAC paragraph |
| C-13 | EU 2019 "sequestration" | 45,124 (DERIVED: 7.8 % of shell mass, vs the paper's own 12 %, which would give ≈ 69,200 t) | t C | method not given | AAC 2022 | p. 7 | AAC paragraph |
| C-14 | FAO crustacean aquaculture 2010–2017 | 53,512,850 | t | – | global | p. 9 | FAO paragraph |
| C-15 | FAO mollusc aquaculture 2010–2017 | 122,527,372 | t | – | global | p. 9 | FAO paragraph |
| C-16 | FAO total | 176,040,222 (DERIVED: checks) | t per 8 yr | – | – | p. 9 | FAO paragraph |
| C-17 | Global shell production | 88 Mt per 8 yr; 11 Mt yr⁻¹ | Mt | 50 % shell applied to **crustaceans as well** | – | p. 9 | FAO paragraph |
| C-18 | Mollusc shell CaCO₃ content | 95–99 | % | – | molluscs | p. 9 | shell-composition paragraph |
| C-19 | "Shellfish shell" crystalline carbonate | ≈ 95 | % | applied to crustaceans, although the paper calls them largely chitin | molluscs and crustaceans | p. 9 | same paragraph |
| C-20 | C mass fraction of CaCO₃ | 12 (DERIVED 12.0) | % | – | – | p. 9 | same paragraph |
| C-21 | Global aquaculture shell C | 1.32 Mt C yr⁻¹ = 4.84 Mt CO₂ yr⁻¹ (DERIVED: checks) | Mt | gross mineral C | – | p. 9 | same paragraph; Moore et al. 2022 quote |
| C-22 | Fossil emissions, 2014 | 9.8 Gt C = 35.9 Gt CO₂ (DERIVED: checks) | Gt | – | – | p. 9 | emissions sentence |
| C-23 | 10,000 t yr⁻¹ mussel farm | 1,606 t CO₂ yr⁻¹ (DERIVED: reproduced only with 36.5 % shell and 100 % CaCO₃, i.e. the meal ratio; 50 % shell would give ≈ 2,199 t) | t CO₂ yr⁻¹ | – | quoted from Moore et al. 2022 | p. 9 | quote on a single shellfish farm |
| C-24 | One million mussel farms | ≈ 4.5 % of global CO₂ emissions per year (DERIVED 4.47 %) | % | – | – | p. 9 | quote on a million farms |
| C-25 | Per tonne of live shellfish harvested | a quarter of a tonne of CO₂ (DERIVED 0.22 t at 50 % shell); also half a tonne of meat | t | inconsistent with C-09 and C-23 | – | p. 11 | Discussion, first paragraph |
| C-26 | Mussel farm vs terrestrial C per area | 3× | ratio | no data or method | – | p. 10 | blue-carbon farming paragraph |
| C-27 | Table 1, predicted surface-ocean pH (Brewer 1997) | 1800: 8.19; 1996: 8.10 (actual 8.2); 2020: 8.03 (actual 8.1); 2040: 7.97; 2060: 7.91; 2080: 7.85; 2100: 7.78 | pH (scale not stated) | – | IPCC IS92a business-as-usual | p. 3 | Table 1 |
| C-28 | pH decline by 2100 | 0.3–0.4 | pH units | – | IPCC business-as-usual | p. 4 | first paragraph |
| C-29 | Industrial-era pH fall | 8.2 → 8.1, stated as roughly 25 % more acidity (DERIVED: 10^0.1 − 1 = 25.9 %) | – | – | – | p. 3 | Tanhua/Universalis quote |
| C-30 | Foraminiferal calcification site | pH > 9; inside–outside difference up to 2 pH units | pH | – | Kawahata et al. 2019 | p. 3 | Kawahata paragraph |
| C-31 | Ocean DIC pools (quoted from Gattuso et al. 1999) | HCO₃⁻ 90 %; CO₃²⁻ 9 % (printed "CO3-"); CO₂ 1 %; pCO₂ ≈ 360 µatm | % ; µatm | – | open ocean, 1990s | p. 2 | quotation block |
| C-32 | Ocean uptake of emitted CO₂ | ≈ 30 | % | – | – | p. 7 | "two minus one" paragraph |
| C-33 | Calcite compensation depth | 3,500–5,000 | m | – | – | p. 7 | Reaction 2 paragraph |
| C-34 | Return time via thermohaline circulation | up to ≈ 1,000 | yr | – | – | p. 8 | Reaction 2 discussion |
| C-35 | OA experiments cited | *T. granosa* at pH 7.1 and 7.5 vs control 7.81 (Nithiyaa 2021); *Mytilus* at CO₂ 2.5× present (Fitzer 2016); Kroeker 2013: 155 studies, ≤ 0.5-unit pH drop | pH; × | – | – | p. 4–5 | Issue 1 paragraphs |
| C-36 | Coccolith trends | coccolith mass +40 % over 220 yr; coccolithophores make about half of oceanic CaCO₃ | % | – | – | p. 4 | coccolithophore paragraph |
| C-37 | Economic values (not used by the model) | > 25 € t⁻¹ fresh weight; 125–175 M€ yr⁻¹ for the EU (Alonso 2021); US$6.5 bn yr⁻¹ non-food services; US$5.2 bn oyster-shell potential | – | – | – | p. 8–9 | LCA paragraph |
| C-38 | Oyster beds lost to dredging | ≥ 85 | % | – | Europe and N. America | p. 11 | history paragraph |
| C-39 | Welsh marine sediment C | ≥ 113 Mt C in top 10 cm (≈ 170 % of Welsh forest C) | Mt C | – | Armstrong et al. 2020 | p. 11 | sediment sentence |
| C-40 | Cement | 1 t cement ≈ 1 t CO₂ | t t⁻¹ | – | quoted | p. 9 | cement quote |

### C4. Equations and stoichiometries (as written)

1. **Ca²⁺(aq) + 2HCO₃⁻(aq) ⇌ CaCO₃(s) + CO₂(g) + H₂O(l)** (p. 2, printed twice).
   - Mass- and charge-balanced, giving (ΔTA, ΔDIC) = (−2, −1).
   - **Misleading phase label:** the CO₂ is produced as CO₂(aq). After re-equilibration the atmosphere receives ψ < 1 mol per mol CaCO₃, not 1, because carbonate buffering absorbs part of it.
2. **CO₂ + H₂O ⇌ H₂CO₃ ⇌ H⁺ + HCO₃⁻ ⇌ 2H⁺ + CO₃²⁻** (p. 2). Correct acid–base chain; CO₂(aq) dominates H₂CO₃ in practice.
3. **Reaction 1: 2HCO₃⁻ + Ca²⁺ ⇌ CaCO₃ + CO₂ + H₂O** (p. 6). Identical to 1. The caption says both HCO₃⁻ ions came from the atmosphere through photosynthesis. That is irrelevant to the vector and is the root of the accounting error (E2).
4. **Verbal "equation"** (p. 7): 2 atmospheric carbons + calcium ⇌ 1 precipitated carbon + 1 potentially atmospheric carbon. **Wrong**; see E2. The section heading states the claim directly: "Two minus one cannot be a net return to atmosphere." (Moore et al. 2023, p. 7).
5. **Reaction 2: CaCO₃ + CO₂ + H₂O ⇌ Ca²⁺ + 2HCO₃⁻** (p. 7; printed "Ca2+2HCO3–", a typesetting error).
   - The equation is correct as written.
   - The caption claim that the carbonate ion "remains intact" is **wrong**: CO₃²⁻ is protonated to HCO₃⁻.
   - The accompanying text's mechanism (pressure acting because gaseous CO₂ is supposedly the only compressible reactant) is **wrong** (E8).
6. **pH = −log[H⁺]** (p. 3). A textbook simplification; seawater work needs a defined scale (total, free, seawater or NBS).
7. **Conversions.** C = 12 % of CaCO₃ by mass (p. 9), correct (DERIVED 12.0 %). Shell = 50 % of fresh weight (p. 7) is a convention, not data.

### C5. Carbonate-system methods

None. No constants, software, pH scale, TA/DIC data, gas-exchange parameterisation or flux calculation. Table 1 pH values are adapted from Brewer (1997) with no scale given.

### C6. Guidance for the simulator

- **Module 2, preset "Calcification claim tester".**
  - Apply Moore's Reaction 1 and Marin's equation to the same water and show identical vectors (−2, −1).
  - Show the pCO₂ rise and the committed release ψ = 2β − 1.
  - Toggle a "mechanism" dropdown (HCO₃⁻ route, CO₃²⁻ route, metabolic-CO₂ route, CA on/off) to show that the external result never changes.
- **Module 4 converter, gross vs net side by side.** Inputs:
  - harvest live weight;
  - shell fraction (0.365 for mussels from the meal example, DERIVED; 0.5 convention; about 0.85 for one oyster's shell share of flesh + shell, DERIVED; oyster meat 8.5 % of live weight per AAC);
  - CaCO₃ fraction 0.95–0.99 (p. 9);
  - C/CaCO₃ = 0.120 and CO₂/CaCO₃ = 0.4397 (DERIVED).

  Outputs:
  - **gross mineral C** (what Moore reports; label it "stored inorganic C, not removal");
  - **net committed atmospheric CO₂** = +ψ × mol CaCO₃ (a *release*), plus respiration, burial and other vectors;
  - **realised flux**, from Module 3 timing.
- **Restating Moore's farm example (DERIVED).** 10,000 t yr⁻¹ of mussels at 36.5 % shell is 3.65 × 10⁷ mol CaCO₃ yr⁻¹, which is 1,606 t CO₂-equivalent of gross mineral carbon. At full equilibration the shell-building term is **+ψ × 1,606 t CO₂ yr⁻¹ released**, not 1,606 t removed. Respiration and the other terms are added on top according to the counterfactual.
- **Module 2/4 counterfactual-respiration switch.** Responds to claim 14:
  - (a) all bivalve respiration is additional;
  - (b) none is (the filtered organic matter would have been respired anyway);
  - (c) a fraction f is additional. Sample f in Monte Carlo and report results separately.
- **Module 3.** Moore's emissions-to-local-water and thermohaline-deferral arguments are a timing and boundary question.
  - Implement committed vs realised flux, the export fraction before equilibration (Halloran), and an optional "subducted fraction" (default 0 for shallow estuaries).
  - Make clear that deferral is not cancellation unless the water stays isolated from the atmosphere.
- **Module 1.** Label ocean acidification as (ΔTA = 0, ΔDIC > 0) so users cannot confuse it with "decreasing alkalinity".

### C7. Errors, disputes, and where each side overreaches

**Chemistry and accounting errors in Moore et al.**

- **E1. Wrong framing: calcifiers do not turn atmospheric CO₂ into CaCO₃** (p. 1, 6, 7). Shell carbon comes from seawater DIC and/or respired organic C. Precipitation lowers seawater TA by 2 and DIC by 1 per mol, which raises pCO₂. After air–sea equilibration the atmosphere *gains* ψ mol CO₂ per mol CaCO₃, with ψ = 2β − 1 > 0 in seawater (computed, state-dependent). Shell C is a durable *store* of inorganic carbon, not a removal from air.
- **E2. "Two minus one" uses the wrong baseline** (p. 7). Where seawater HCO₃⁻ originally came from is irrelevant. What matters is the change in atmospheric CO₂ caused by the activity relative to the counterfactual. For calcification, F_out = ΔDIC − βΔTA = −1 + 2β = ψ > 0. Removing material with a TA:DIC ratio of 2:1 raises seawater pCO₂ even though DIC falls.
- **E3. The claim that isolated compartments prevent CO₂ return is false** (p. 2–3, 8, 12). Membranes and pumps control rates and pathways, not the steady-state mass balance: the acid must be exported.
  - Marin p. 14 [j. 1111] lists the exits from the calcifying fluid, including CO₂ diffusing into the medium (or into mantle tissue); the final export to the water is the mass-balance inference of §0 item 3.
  - Moore's own foraminifera example (p. 3), protons pumped out of the calcification site into the surrounding water, *is* that export.
  - Unzueta's *C. virginica* CF holds more CO₂ than seawater: CO₂(aq) ≈ 100–850 vs ≈ 10–180 µmol kg⁻¹ (Fig. 1D). CO₂ therefore diffuses outward.
- **E4. Carbonic anhydrase does not block the return** (p. 8). CA speeds CO₂ + H₂O ⇌ HCO₃⁻ + H⁺ in both directions. It changes neither equilibrium constants nor stoichiometry.
  - In Marin's account, EPF CA turns H⁺ + HCO₃⁻ into CO₂ that can leave (p. 14). CA is part of the release route.
  - The title of Marin's ref. 140 (p. 26 [j. 1123]) calls the CA-domain protein nacrein a *negative* regulator of calcification. That cuts against the paper's implied logic that more CA means more sequestration.
- **E5. Recycling CO₂ into another round of calcification** (p. 8). Hydrating CO₂ to HCO₃⁻ releases H⁺, and each later precipitation releases more. No loop avoids exporting 2 equivalents of acid per mol CaCO₃.
- **E6. Self-contradiction** (p. 8). The paper says there is no return to the open atmosphere, yet also says calcifiers make controlled emissions to their local water. Emissions to local water are the first step of the atmospheric return, completed on the gas-exchange timescale unless the water is exported or subducted first.
- **E7. Strawman** (p. 8). The paper says mussels would fizz if calcification released CO₂. The release works through raised dissolved pCO₂ and diffusive air–sea exchange; no bubble formation is involved.
- **E8. Deep dissolution chemistry** (p. 7–8).
  - Dissolution produces Ca²⁺ and CO₃²⁻ ions. With CO₂, the CO₃²⁻ becomes HCO₃⁻; it does not stay intact. Describing dissolution as solvation rather than dissociation is wrong.
  - Deep dissolution is driven by pressure-enhanced CaCO₃ solubility, low temperature and respiratory CO₂ (which lowers CO₃²⁻). It is not driven by gaseous CO₂ being the only compressible reactant: CO₂ at depth is dissolved. The paper does list low T and respiratory CO₂ correctly alongside the wrong mechanism.
  - The claim that the atmosphere plays no direct part ignores surface gas exchange.
- **E9. Shallow-water CaCO₃ is not "totally stable"** (p. 7). Contradicting evidence in these documents:
  - oysters dissolve their own shell to buffer acidosis (Unzueta p. 7);
  - the periostracum exists partly to protect shells from dissolution in acidic environments (Marin p. 13 [j. 1110]);
  - the paper itself cites pteropod shell dissolution (p. 4).

  Estuarine waters and sediment porewaters can be undersaturated; Module 4 must allow shell dissolution.
- **E10. "Decreasing alkalinity"** (p. 4–5) confuses pH (basicity) with total alkalinity. CO₂ uptake adds DIC at constant TA (vector P15). Ocean acidification lowers pH and CO₃²⁻, not TA.
- **E11. Seawater described as oversaturated with calcium ions** (p. 2). Saturation applies to the ion product [Ca²⁺][CO₃²⁻] relative to a mineral's K*sp (Ω), not to Ca²⁺ alone.
- **E12. Protons said to be available for forming more CaCO₃** (p. 2): this is backwards. Added H⁺ converts CO₃²⁻ to HCO₃⁻ and lowers Ω.
- **E13. Mass arithmetic.**
  - The claim that calcifiers sequester CO₂ equal to at least half their mature body weight (p. 6) confuses shell mass with CO₂ mass (the CO₂ equivalent of CaCO₃ is 0.44 by mass, DERIVED) and gross with net.
  - The 50 % shell convention (p. 7, 9, 11) is inconsistent with the 1,606 t per 10,000 t figure (p. 9), which needs 36.5 % (DERIVED).
  - A 95 % carbonate content is applied to crustaceans although the paper says their exoskeletons are largely chitin (p. 9).
  - The AAC figure (45,124 t C from 576,930 t of shell) implies 7.8 % C, not the paper's 12 % (p. 7 vs p. 9; the AAC method is not given).
  - Half a tonne of meat per tonne harvested (p. 11) contradicts the AAC oyster meat share of 8.5 % (p. 7).
  - All "removal" figures are gross mineral carbon. The net equilibrium effect of the same moles has the opposite sign (+ψ per mol), before respiration and other terms.
- **E14. Respiration "irrelevant"** (p. 9–10). Partly valid, partly wrong.
  - Valid: respiration of organic C that would have been respired anyway is not additional, and LCA boundaries matter.
  - Wrong as a default. Respiration in the same water adds DIC (0, +1 per C) and raises pCO₂. Whether it is additional depends on what would otherwise have happened to the filtered POC (burial or export vs remineralisation).
  - Calcification also costs energy (active Ca²⁺ and H⁺ transport; Marin p. 13–15). That respiratory CO₂ is attributable to building shell (no number in these documents).
- **E15. "Permanent" storage is not removal** (p. 10). Permanence also requires burial without dissolution (E9).
- **E16. Calcifying during emersion** (p. 5) is asserted without data. Literature cited by Unzueta (p. 7; refs 9, 42, 48) describes closed-valve oysters *dissolving* shell carbonate to buffer acidosis.
- **E17. OA relevance** (p. 4–6). Experiments at pH 7.1–7.5 are called irrelevant for a century. But:
  - nearshore natural variability already exposes calcifiers to pH beyond century projections (Unzueta p. 1);
  - Moore p. 5 itself describes CO₂-rich low-tide conditions.

  The paper's point that responses vary (Kroeker et al.) is fair.
- **E18. Mussel farm 3× terrestrial C per area** (p. 10): no data or calculation.
- **E19. Coccolithophores said to detoxify atmospheric CO₂** (p. 4): calcification alone raises pCO₂. The net effect depends on organic production relative to calcification, which the paper does not show.

**Where Moore et al. are right or partly right** (neutral note):

- **R1.** Calcification happens in physiologically controlled spaces, and organisms regulate fluid chemistry (Marin; Unzueta). This matters for calcification *rate* and resilience to OA, not for net stoichiometry.
- **R2.** Arguments about which carbonate species the shell "uses" are moot on both sides. The 2:1 boundary mass balance settles the question, so critics need not rely on the HCO₃⁻-pool mechanism in the Gattuso et al. quote (p. 2).
- **R3.** Calcification CO₂ goes first to local water, and the atmospheric release is delayed and can happen downstream (Module 3). This is a real timing and MRV nuance, but it does not mean "no return".
- **R4.** The counterfactual-respiration point (E14) is legitimate.
- **R5.** Buried shell is a durable inorganic-carbon store.

**Where critics of calcifier/oyster carbon claims can overreach** (test these in the simulator rather than assume them):

- **O1.** Treating the "1 CO₂" in the stoichiometric equation as the atmospheric flux. The real flux is ψ < 1 and depends on water chemistry; it rises toward 1 in poorly buffered, low-pH estuarine water.
- **O2.** Treating ψ as released immediately and locally. In reality it depends on equilibration time, residence time and export.
- **O3.** Ignoring later alkalinity return when shell dissolves (planted or dead shell in undersaturated sediments). Dissolution gives −ψ per mol, a CO₂ uptake.
- **O4.** Counting gross bivalve respiration as an emission without a counterfactual.
- **O5.** Moore paraphrases critics (p. 2) as saying shell precipitation is the main route by which CO₂ returns to the atmosphere. As a general statement that is overstated: it depends on context and scale. The same paraphrased critique also mixes OA effects on shell size with the carbon-accounting question, which are separate issues.

---

## D. Consolidated guidance for simulator Modules 1–4 (from these three papers)

### D1. Module 1: chemistry engine

1. **Constant sets.** Include Roy et al. 1993 K1/K2, Dickson 1990 KHSO₄ and Lee et al. 2010 total boron, as used by Unzueta with seacarb. Warn outside S 5–45 and T 0–45 °C (stated validity of Roy). Exact seacarb/PyCO2SYS option flags must be checked against the package documentation; they are not given in the paper.
2. **pH scale.** Make it a mandatory input field with conversions. None of the three papers states a scale for its pH values (Marin EPF range; Unzueta seawater and CF; Moore Table 1).
3. **Derived outputs.**
   - β = (∂DIC/∂TA) at constant pCO₂, T, S;
   - ψ = 2β − 1;
   - the committed flux F_out = ΔDIC − βΔTA for any user vector;
   - an exact finite-step solution by re-solving at atmospheric pCO₂.
4. **Internal-fluid mode** (pH + DIC → species, TA, Ω), behind a warning banner:
   - seawater constants used on a non-seawater fluid;
   - pH scale unknown;
   - possible CO₂-degassing bias in published CF data.
5. **Saturation.** Ω_calcite for adult oyster shell (Marin: foliated calcite) and Ω_aragonite for larvae. ACC is not supported unless the user supplies K*sp.

### D2. Module 2: process lab

1. **Calcification is fixed at (−2, −1) per mol.** Add a unit test: for every internal-mechanism setting (Marin form, Moore form, CO₃²⁻ form, metabolic-C form, CA on/off) the external vector must be identical to machine precision.
2. **Separate vectors P2–P15** (table 0.1), with explicit N and S bookkeeping so effects cancel correctly:
   - track NH₄⁺ and NO₃⁻ (excretion → nitrification → denitrification gives 0 TA per N);
   - track sulfide fate (reoxidised, escapes, or buried as pyrite).
3. **Running CO₂ total.** Show both the **committed** value (equilibrium, from F_out) and the **realised** value (gas-exchange kinetics, Module 3).
4. **Presets.**
   - "Moore Reaction 1 vs Marin equation" (equivalence).
   - "Calcification using metabolic carbon" (P1 + P3 summed).
   - "Oyster with NH₄⁺ excretion" (P1 + P3 + P4, with an N:C excretion parameter; no value in these documents).
   - "CF microbial denitrification/DNRA" (P6/P7, default rate 0, labelled "no rate data").
   - "CO₂ bubbling / tidal pH forcing" (P15, as in Unzueta).
   - "Shell dissolution" (P2).

### D3. Module 3: time and exchange

1. **Calcification causes a pCO₂ excess** that decays through gas exchange. Water leaving the box carries uncompleted release: the same downstream/MRV problem Halloran raises for CDR, here applying to an *emission*.
2. **Optional "subducted / isolated fraction"** (Moore's thermohaline deferral, p. 8). Default 0 for shallow estuaries. Report deferral separately from cancellation.
3. **Tidal forcing demo.** Unzueta's lab cycle: 12 h 50 min; CO₂ in for 5 h 35 min, then stripped for 5 h 35 min; seawater pH ≈ 7.86 → 6.92 → 7.62. Label it as a lab design, not field data.

### D4. Module 4: reef box model

1. **Shell production → mol CaCO₃.** Use a CaCO₃ mass fraction of 0.95–0.99 (Moore p. 9; Marin's organic 0.01–5 wt % bounds it). No oyster-specific value is in these documents; sample it in Monte Carlo.
2. **Harvest-based inputs** need a shell fraction. Sources: 0.365 for mussels (meal example, DERIVED); 0.5 convention; about 0.85 shell share of flesh + shell for one oyster (DERIVED); AAC oyster meat 8.5 % of live weight. All are weak, anecdotal or industry figures; prefer measured shell growth from the team's Fodrie/Waldbusser extractions.
3. **Always output both** gross stored inorganic C and net committed/realised atmospheric CO₂. Never label shell C as "removed".
4. **Dissolution of planted or dead shell** uses calcite (P2, −ψ committed), driven by the user's sediment/porewater Ω. No dissolution kinetics are in these documents.
5. **Exclude CF and internal processes** at reef scale. Internal shell dissolution under acid stress (Unzueta) is transient and excluded unless shell mass declines.
6. **Monte Carlo dimensions supported by these papers:**
   - ψ (water state × constant set);
   - shell fraction;
   - CaCO₃ fraction;
   - counterfactual-respiration fraction f;
   - N-excretion N:C (needs a value from outside these documents);
   - sulfide fate (reoxidised vs pyrite).

### D5. Validation targets (exact inputs → expected output)

| ID | Inputs | Expected output | Source |
|---|---|---|---|
| V1 | Any seawater state; apply 1 µmol kg⁻¹ CaCO₃ by Marin's equation and by Moore's Reaction 1 | identical (ΔTA, ΔDIC) = (−2, −1) µmol kg⁻¹; pCO₂ rises; committed release = ψ | Marin p. 14; Moore p. 2, 6 |
| V2 | 296 g shell, 100 % CaCO₃ | 35.5 g C (Moore states about 36 g) | Moore p. 7 |
| V3 | 11 Mt shell yr⁻¹, 100 % CaCO₃ | 1.32 Mt C yr⁻¹; 4.84 Mt CO₂-eq yr⁻¹ | Moore p. 9 |
| V4a | 10,000 t live mussels yr⁻¹, shell fraction 0.3654, 100 % CaCO₃ | 3.65 × 10⁷ mol CaCO₃; 1,606–1,607 t CO₂-eq gross; **net committed = +ψ × 1,606 t CO₂ released** | Moore p. 9 (gross); this file (net) |
| V4b | Same with shell fraction 0.5 | ≈ 2,199 t CO₂-eq gross, showing the paper's internal inconsistency | DERIVED |
| V5 | 1 t live shellfish, shell 0.5, 100 % CaCO₃ | 0.22 t CO₂-eq gross (Moore: a quarter of a tonne) | Moore p. 11 |
| V6 | 576,930 t shell at 12 % C | 69,232 t C. Do **not** expect 45,124 t (AAC method unknown) | Moore p. 7 |
| V7 | Unzueta seawater and CF pH + DIC (SI Tables S1–S6), measured T, S = 34, Roy/Dickson/Lee constants | Reproduce the CO₂/HCO₃⁻/CO₃²⁻ split of Fig. 1D; back-calculated seawater TA equal in control and tidal tanks | Unzueta p. 3, 8 (needs SI) |
| V8 | CF state ≈ pH 7.19, DIC 6,300 µmol kg⁻¹ (tidal 16:02), vs ≈ pH 7.2, DIC ≈ 3,400 | Constant-pH slope ΔTA/ΔDIC ≈ 0.94; illustrative decomposition only | DERIVED from Unzueta Fig. 1C–D |

### D6. Data gaps and what to obtain

- Unzueta SI (Tables S1–S6, Figs. S1–S6) and the GitHub count matrices (PRJNA1313129). Needed for exact CF and seawater chemistry, experimental temperature, CF salinity, the pH-scale and calibration details, and to resolve the Fig. 3B text–figure discrepancy.
- The method behind the AAC 2022 C-per-shell factor (Moore p. 7).
- Oyster-specific shell data: calcite vs aragonite proportions (myostracum, larval shell), organic fraction, chalky deposits.
- Organism rates, none of which are in these three papers: calcification per oyster, respiration, NH₄⁺ excretion (O:N), biodeposition, and the energetic overhead of calcification.
- Any measured CF TA or Ω for *C. virginica* (absent here). Needed to test whether bulk CF is supersaturated, as Marin asserts generically.
