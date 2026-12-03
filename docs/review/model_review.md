# Model and neutrality review, December 2026

A second review after the build, covering the process lab, the time-and-exchange box model, the reef model, the neutrality of claims and wording, and validation/UI/data handling. Method: one reviewer per area listed findings with file references; an independent verifier then tried to refute each one and could add findings of its own; confirmed and partly confirmed findings were fixed by agents that each owned separate files; an integration step re-ran everything and re-checked the main fixes with its own calculations (and, for the river-mix example, against seacarb 3.4.3 and PyCO2SYS 1.8.3.4). The engine review is in [engine_review.md](engine_review.md).

**Result:** 65 findings: 47 confirmed, 14 partly confirmed, 1 refuted, 3 added by the verifiers. All confirmed, partly confirmed and added findings were fixed; the refuted one (CHEM-15) only received an optional hint. After the fixes: typecheck clean, 37 test files / 846 tests passing, production build clean; validation 45 targets, 687 checks, every pass/fail check inside tolerance (one X diagnostic outside, as before); seacarb comparison 105,891 values, 0 outside tolerance.

## Changes to default results

Deterministic defaults, mol C m⁻² yr⁻¹ of reef footprint, + = removal, computed with each preset’s own constants and 420 ppm as the tests do. The Reef model tab uses the constants and atmosphere in Settings until “Use …” is pressed, so it shows slightly different values (e.g. SR1 −56.62 and Fodrie subtidal −11.07 with seacarb defaults at 425 ppm):

| Preset | L4 before | L4 after | Main causes |
|---|---|---|---|
| Tomasetti SR1 | −82.55 | −56.25 | REEF-1 (respiration no longer double-counts biodeposit remineralisation), REEF-4, REEF-3 |
| Tomasetti SR2 | −84.49 | −57.65 | as SR1 |
| Fodrie intertidal | −84.49 | −100.65 | REEF-SK-1 |
| Fodrie subtidal | +4.51 | −10.95 | REEF-SK-1 (shell turnover hidden by the net change), REEF-3 (counterfactual dissolution of imported shell) |
| Fodrie fringing | +5.97 | −7.50 | as subtidal |
| Team site template | +5.61 | −8.36 | as subtidal |

Later the same day the Fodrie presets switched from Fig. 3b readings to the exact per-reef values in the authors' Dryad workbook (doi:10.5061/dryad.7nd95). L4 after that change: intertidal −100.37, subtidal −11.08, fringing −7.00, team template −8.02 (Fodrie's F: 7.070, −1.037, −1.338, −1.263 Mg C ha⁻¹ yr⁻¹, + = source). No sign changed; the details are in the doc comments of `src/data/fodrie2017.ts`.

Monte Carlo P(L4 > 0), 1000 draws: subtidal 0.83 → 0.19, fringing 0.85 → 0.36, team template 0.84 → 0.32, SR1 0.30 → 0.36. Under Fodrie’s own assumptions (f_diss = 1, f_cf,shell = 0, f_cf = 0) the ledger gives +9.0 (subtidal) and +11.9 (fringing); Fodrie’s F itself is unchanged. The sign at the defaults is set by MISSING inputs held at the middle of their ranges, above all L_core (shell lost behind the net inorganic change, uniform 0–7.05 Mg C ha⁻¹ yr⁻¹ from ext:reef_carbon D3), with f_diss and f_cf,shell; the Sensitivity view names L_core as the input that flips the sign. **The L_core range is an assumption for the team to review before anyone quotes these defaults.**

## Open issues kept after the fixes

- REEF-1: the on-reef biodeposit remineralisation is subtracted from R_ind·RQ in carbon units, so its anaerobic share (which uses no O₂ directly) is also removed; the oysters’ own share of the community dark O₂ flux is still MISSING.
- REEF-5: the deterministic T_summer sits at the lower bound of its new range (the SC summer mean, 25.31 °C), so the deterministic SR1 L4 is about −56.2 against about −58 at the range median; the Monte Carlo uses the full range.
- Shell carried away physically is booked with no chemistry (as if it stays intact, e.g. buried elsewhere); shell that dissolves elsewhere belongs in f_diss. This is stated in the f_diss note, the stocks table, the Science tab and REEF_MODEL.md.
- Time & exchange: once a prescribed process exhausts DIC, the integration becomes stiff (Shinnecock at τ_res 30 d takes about 19 s); the preset list stops at 0.1 d and runs warn, but a user can still enter such a residence time. Sanitising stored sessions still resets invalid individual fields to defaults without a warning.
- Process lab: an end-member’s O₂ taken from air saturation is fixed when the step is created and does not follow a later change of barometric pressure (O₂ enters no carbonate number).
- docs/literature/verification/part1.md and part3.md are archived snapshots and keep superseded wording.

## Chemistry and process lab

### CHEM-1 (minor; partly)

Buried FeS₂/FeS cannot be re-oxidised correctly: the documented route is refused, and the only route that debits the buried-S stock also undoes the respiration CO₂

**Resolution (fixed):** process-lab. Re-verified on SC-mean water (T23, 420 µatm, O₂ 200): SR with pyrite burial of 20 CH₂O, then re-oxidation of 20/1.875 = 10.6667 S. Result: ΔTA 0, ΔDIC +20, ΔO₂ −20, ΔSO₄ 0, buried S 0, committed −20.000000, identical to aerobic respiration of 20 CH₂O (−20.000000). An extent of 11 is refused ('buried only 10.6667 µmol S').

### CHEM-2 (major; confirmed)

Field-data CSV pairs samples on only the first label-like column, so a Date + Time file pairs samples taken at different times

**Resolution (fixed):** process-lab. Label columns are chosen by priority, with Date + Time composite pairing, pairingBy, and ambiguous controls left out.

### CHEM-3 (major; confirmed)

Mixing end-members stored 'at air equilibrium' keep their old DIC (and label) after the lab atmosphere or constants change

**Resolution (fixed):** process-lab. The endMemberAtEquilibrium flag is re-equilibrated on replay.

### CHEM-4 (major; confirmed)

ElectroView attributes to Marin et al. (2012) 'p.14' a statement the paper does not make (calcification protons leave the animal)

**Resolution (fixed):** process-lab (ElectroView) and science-docs (claims, content, SCIENCE.md, synthesis, biomineralization.md).

### CHEM-5 (major; confirmed)

'Mixing does not change committed totals' is false when end-members differ in TA, T or S; the lab itself shows changes of tens of µmol/kg

**Resolution (fixed):** process-lab and science-docs. Re-verified by hand with the engine: the 50:50 mix of S30/TA2100 and S0/TA500 waters, both air-equilibrated (20 °C, 425 ppm, seacarb defaults), is DIC 1209.027 against DIC_eq 1244.994, i.e. +35.9668 per kg of mixture. The lab step shows importedDisequilibrium 0 and nonLinearity 71.9335 per kg initial (= 2 × 35.9668). seacarb 3.4.3 gives 35.9671. PyCO2SYS 1.8.3.4 with the same switching (Lueker at S 30, WMW14 opt 15 below S 19) gives 35.967. Single sets give Lueker 37.98, M10 36.30, WMW14 35.99, SLH20 37.93, so the docs' '35–38' holds.

### CHEM-6 (minor; confirmed)

No calcium input for the starting water or mixing end-members: Ω and the calcification limit assume Ca ∝ S, which fails for river water

**Resolution (fixed):** process-lab. Optional total Ca for the start water and end-members, with the ASSUMED flag below S 20.

### CHEM-7 (minor; partly)

The mixing card labels its dilution factor 'Hooper Table 2 convention', but in the preset workflow it is the reciprocal

**Resolution (fixed):** process-lab. mixFractionHint adds the Hooper DF only for the DOCCS end-member.

### CHEM-8 (minor; confirmed)

The app's own field-sample CSV export cannot be re-imported; common unit-suffixed headers are not recognised

**Resolution (fixed):** process-lab. normalizeHeader strips unit suffixes; the app's own export re-imports.

### CHEM-9 (minor; confirmed)

The scale-card hint misreads Zeebe (2012) p.146: his 3% example is water removal (≈ ×1.031), not 3% freshwater dilution (×0.97)

**Resolution (fixed):** process-lab. The scale hint now reads Zeebe as water removal (×1.031).

### CHEM-10 (minor; confirmed)

The Anderson (1995) preset displays C₁₀₆H₃₁₁O₁₁₀N₁₆P in every equation, not the labelled C₁₀₆H₁₇₅O₄₂N₁₆P

**Resolution (fixed):** process-lab added the optional O parameter (Anderson O 42). I added the ProcessList placeholder the agent asked for: the optional O shows 'C + 4P' instead of 110.

### CHEM-11 (minor; partly)

The combination builder lists 'no measured permanent offset' as refuting the Minor Point (lack of data counted as refutation)

**Resolution (fixed):** process-lab (BuilderView) and science-docs (claims F7, ConflictsSection, SCIENCE.md, synthesis). 'neither supported nor refuted' is present.

### CHEM-12 (minor; confirmed)

Field data: for a user CSV the control group defaults to whichever group appears first in the file

**Resolution (fixed):** process-lab. defaultControlGroup; 'Choose the control group'.

### CHEM-13 (minor; confirmed)

The DOCCS-outflow end-member (pH_T 10.9) has no mineral-precipitation caveat

**Resolution (fixed):** process-lab. Precipitation caveat on the DOCCS outflow and a pH_T > 9.6 note.

### CHEM-14 (minor; confirmed)

The Tomasetti caveat says '6 of 9 events at night or dawn'; the 08:30 EDT event was 3 h after sunrise

**Resolution (fixed):** process-lab, reef-ui and science-docs. All six FIX locations say '6 of 9 events between 02:30 and 08:30 EDT (night or early morning)'. Remaining 'biased to night and dawn' phrases are the general D1 caveat, not the event count.

### CHEM-15 (minor; refuted)

Evaporation and dilution scale O₂, unlike the synthesis spec (P25: O₂ not scaled)

**Resolution (fixed):** Refuted by the verifier; process-lab added the optional 'pure water carries no dissolved gases' hint.

### CHEM-S1 (minor; added by the verifier)

Mix and scale previews show 'Committed change' per kg of the water BEFORE the step, labelled only 'µmol/kg', next to ΔTA/ΔDIC that are per kg of the resulting water

**Resolution (fixed):** process-lab. committedChangePerKgAfter is 35.967 for the 50:50 river mix, equal to after.potentialUptake.

## Time & exchange box model

### BOX-1 (major; confirmed)

Shinnecock preset's comparison list drives the box to TA < 0 and Ω ≈ 0, and the comparison view hides every model warning

**Resolution (fixed):** box-time. Checks and warnings are in box.ts, SweepView has the warnings callout and marker, and the Shinnecock list is '0.02, 0.05, 0.1' with its provenance row and caveat.

### BOX-2 (major; confirmed)

Zhangzidao preset applies oyster calcification and labels to a scallop farm; Chen p.6 is mis-cited

**Resolution (fixed):** box-time relabelled the presets to scallop with a MISSING per-scallop row; science-docs added the organism column to synthesis D9.

### BOX-3 (major; confirmed)

Horizon ledger and downstream realisation are computed on the output grid, so values depend on the output step

**Resolution (fixed):** box-time. Re-verified pulse_flushing downstream at t = 30 d: −0.0220256 at a 0.25 d step and −0.0220295 at a 30 d step. My own convolution of a 0.01 d run gives −0.0220256 (rel. diff 1e-6 and 1.8e-4). OAE at a 30.4375 d step: the '1 day' row has local = exported = downstream = deferred = in box = committed = 0 and seen null; the release pulse starts at t = 1 d. 1-week downstream is 0.028341 at the monthly step vs 0.028293 on a fine run (own convolution 0.028293), +0.17%.

### BOX-4 (major; partly)

Counterfactual far from air equilibrium: the realised-share deviation is misattributed, and the downstream rate mixes in-situ and equilibrium bases (Shinnecock preset)

**Resolution (fixed):** box-time added basisFactor, the in-situ linear expectation, the receiving-background option and the qualifiers. I added the ψ_in/ψ_eq qualifier the agent asked for to SCIENCE.md §3.4 (≈1.22 for the Shinnecock SC mean).

### BOX-5 (minor; confirmed)

Closure KPI and ledger identities hold by construction, so they cannot detect a physics, unit or sign error

**Resolution (fixed):** box-time. KPI 'Bookkeeping closure' with no ok tone; the CaCO₃ consistency check is in place. ARCHITECTURE.md now documents both.

### BOX-6 (minor; confirmed)

Exported potential is booked at the undiluted box state, not at the receiving water's final mixed state (synthesis B6 L5)

**Resolution (fixed):** box-time, option A plus nutrient terms. Re-verified on OAE with a 0.05 d run: the model's attributable export is 12.086008. My β_amb·∫ΔTA/τ − ∫ΔDIC/τ trapezoid (β_amb 0.850976; T constant) gives 12.086008, rel. −6.6e-9. Committed is 14.06567 in the model and with the linear-ambient export. The verifier's 14.019 came from a 0.25 d trapezoid, which does not resolve the 0.05 d release pulse.

### BOX-7 (minor; confirmed)

SCIENCE.md claims the box bookkeeping is done 'without linearisation', but the downstream part is a linear kernel

**Resolution (fixed):** science-docs. SCIENCE.md §3.4 no longer says 'without linearisation'; it describes the L5 valuation and the linear L5b/L6 kernel.

### BOX-8 (minor; confirmed)

With 'Air–sea CO₂ exchange' off, the tab still shows τ_eq, a linear expectation and downstream air–sea realisation

**Resolution (fixed):** box-time. τ_eq is ∞ with exchange off, the linear expectation is 0, and the toggle is relabelled.

## Reef model

### REEF-1 (major; confirmed)

R_ind is a reef-community eddy-covariance dark O₂ flux per oyster but is labelled and used as the oysters' own respiration, overlapping the biodeposit block

**Resolution (fixed):** reef-core. Re-verified independently on SR1 with f_resp 1, eps_bur 0, f_cf 0, w_aer 1 (w_den = w_SR = 0) and f_nit 0.5: L4(b_dep 0) = −239.1715, L4(b_dep 15) = −107.0917. The difference, +132.0798, equals my own ΣB_dep (132.0798, from the month temperatures and Q10) to 1e-9. The old code gave 0. No month is clipped. SR1 defaults: respiration term −59.124, L4 −56.249 (community 184.29, oyster 118.25).

### REEF-2 (minor; partly)

Shell-provenance 'cycle view' still contains the live-shell dissolution credit that its label says it removes

**Resolution (fixed):** reef-core added the accounting fields; reef-ui changed the rows, lede and glossary. Checked that the ProvenanceCard rows and the CSV carry liveShellCredit and reefFormedCultchCredit, and that no old label ('Dissolution of shell formed in this system', 're-dissolving shell formed here') is left.

### REEF-3 (major; confirmed)

Imported-shell dissolution is credited in full in L4, while the same run applies the counterfactual f_shell_cf_diss to the same imported shell in the team view

**Resolution (fixed):** reef-core. Re-verified on fodrie2017-fringing: L4 is −2.0558 at f_cf,shell 0 and −12.9368 at 1, a difference of 10.8810. My own Σ_m ψ_m·d_m from the REEF_MODEL §2 schedule gives 10.8810 (Σd = 14.6819 = L1.dissolved). The f = 0 ledger equals the reef-formed provenance ledger exactly. Carbon, TA and decomposition residuals ≤ 8e-15. Default (f 0.5): −7.4963.

### REEF-4 (minor; confirmed)

Shell-loss rates: '10% yr⁻¹' and '30% yr⁻¹' are converted with −ln(1−f) but applied to a constant standing stock, overstating the cited loss

**Resolution (fixed):** reef-core and science-docs. k_diss is 0.10, loguniform(0.069, 0.30); k_cultch max 0.30. Synthesis C4 and reef_carbon B3c state the standing-stock convention. No stale 0.105 or 0.357 remains in the docs or the Science tab.

### REEF-5 (minor; confirmed)

Tomasetti presets sample the seasonal maximum temperature over the range of individual samples, so most draws fall below the measured summer mean

**Resolution (fixed):** reef-core. T_summer range is uniform(25.31, 27.9); the deterministic value stays at the SC mean, the lower bound (see open_issues).

### REEF-6 (minor; partly)

Chen presets invent 21–25 °C winter water by wrapping the 120-day temperature series, and lagged equilibration uses it

**Resolution (fixed):** reef-core added hold semantics, the outsideData flags and the Chen flag; reef-ui added the 'not measured' marks in MonthsTable, the ψ chart and the CSV. The Chen flag text and outside: 'hold' are present.

### REEF-7 (minor; confirmed)

Chen presets report a live-shell stock computed from Shinnecock SR1 shell height, contradicting their own flag

**Resolution (fixed):** reef-core. heightKnown excludes an inactive H.

### REEF-8 (minor; confirmed)

A_reef and NO3_amb change displayed results but are listed as 'Not used' and never flagged as MISSING

**Resolution (fixed):** reef-core added displayParamIds and the MA flags; reef-ui added the ParamPanel notes and counts.

### REEF-9 (minor; confirmed)

Fodrie per-reef readings contradict the paper's printed count of reefs that lost inorganic C; the conflict is not flagged

**Resolution (fixed):** reef-core (flags, fodrie2017.ts) and science-docs (synthesis C6 CONFLICT rows, reef_carbon A2).

### REEF-10 (minor; confirmed)

The horizon sweep counts all of L3 as realised within every horizon, roughly doubling the 'realised within 1 week' share

**Resolution (fixed):** reef-ui. Re-verified with my own numeric convolution (local part closed form; downstream by 20 000-step midpoint integration). SR1 1-week share is 41.77%, identical to realisedWithin; 1 month 81.6%. I added the time-limited realisation paragraph that reef-ui asked for to REEF_MODEL.md §4.

### REEF-11 (minor; confirmed)

Group-parameter edits behave inconsistently: macroalgal fate shares are not normalised as the help text claims, and resample set on B_org is ignored

**Resolution (fixed):** reef-core (sampler, medians, tornado, samplingProblems) and reef-ui (BuildProblems, KIND_NOTE). I also applied reef-ui's consistency request to model.ts. The deterministic run now uses the sampler's rule when central values do not sum to 1: non-Dirichlet members keep their values and the Dirichlet members fill the remainder, with a warning. Before, a fixed w_aer of 0.5 became 0.43 there while the MC used 0.5. KIND_NOTE and REEF_MODEL §5 are updated, with a regression test.

### REEF-SK-1 (major; added by the verifier)

Core mode applies f_diss to the net inorganic change: for f_diss < 1 it leaves out the formation release of shell that the cores record as new growth, which biases L4 toward removal

**Resolution (fixed):** reef-core (MA input L_core, with G_core = B_inorg + L_core derived). Re-verified: the same reef in mechanistic (SR1, direct G = 10, cultch loss 11) and core (fringing, B_inorg = −1/8.3257, L_core = 11/8.3257) modes with fixed ψ 0.6, f_cf,shell 0. f_diss 1: +0.600 in both; 0.5: −2.700 in both; 0: −6.000 in both; net gain G 12 at f_diss 0.5: −3.900 in both (to 1e-9). I corrected the Science tab and docs, which still described G_core as the input: ReefSection.tsx, content.ts MISSING_PARAMETERS, SCIENCE.md §4 and its MA list, and synthesis C6 row and D2 note now give L_core, range 0–7.05 [D].

## Neutrality of claims and wording

### NEUTRAL-1 (major; confirmed)

Claim F5 attributes 'calcification CO₂ goes to the air immediately and locally' to Pernet, whose same sentence says equilibration takes weeks to years

**Resolution (fixed):** box-time (ExplainPanel) and science-docs. Checked in source: the F5 claim has no 'locally', who is HE24 p.2 'simultaneously', status 'Direction right; timing overstated', and the evidence quotes PER p.4 'weeks to years'.

### NEUTRAL-2 (major; confirmed)

Marin et al. 2012 p.14 is cited for 'oyster protons leave the animal / every proton route ends in the external water', which Marin does not say

**Resolution (fixed):** process-lab and science-docs. Grep of src and the SCIENCE docs finds no /(ends? in the external water|leave the animal)[^.]*MAR p.14/. ConflictsSection, ElectroView, F6, F8 and INFORMATION_ONLY cite Marin only for the routes and label the export a mass-balance inference.

### NEUTRAL-3 (major; confirmed)

F3 and H7 attribute to TW1 a misreading of Zeebe's 0.03 that TW1 does not contain, and F3 is showcased as sink-side overreach

**Resolution (fixed):** science-docs. F3 claim, who and status follow the FIX (side stays sink). H7 says TW1 omits Zeebe's statement. The ClaimsSection overreach examples are F2/F5 and F1/F21, with F3 removed.

### NEUTRAL-4 (minor; partly)

HE24 p.2 is cited as a source of claims F1 and F2, which that page contradicts; F2 also cites the wrong page of Pernet

**Resolution (fixed):** science-docs. F2 who leads with POM p.9 [10] with PER p.2 and HE24 p.2; F2 evidence cites PER p.2, p.12; F1 cites HE24 Fig. 3.

### NEUTRAL-5 (major; confirmed)

F24 status declares 'Bivalve farming is not a CO₂ sink' established for harvested farms, beyond what the synthesis and Pernet say

**Resolution (fixed):** science-docs. F24 status matches the FIX; the evidence adds Pernet's own p.7–8 caveats.

### NEUTRAL-6 (minor; confirmed)

Signed ψ notation contradicts itself: '−ψ' means a release in some strings and an uptake or credit in others, including inside the team-algorithm table

**Resolution (fixed):** reef-core (f_diss note, REEF_MODEL), reef-ui (LedgersView:83 and note b) and science-docs (F14 supports, F21 test, SCIENCE.md). Grep finds no '+ψ at formation', '−ψ of dissolution', 'forgoes the −ψ' or '−ψ credit'.

### NEUTRAL-7 (minor; partly)

Shell-provenance row 'L4, cycle view (no credit for re-dissolving shell formed here)' still contains the credit for re-dissolving live shell formed here

**Resolution (fixed):** reef-core (REEF_MODEL §3) and reef-ui (cycle-view label, glossary).

### NEUTRAL-8 (major; confirmed)

F14 misstates both of its cited counter-sources: Tomasetti did not report 'no' alkalinity regeneration, and Waldbusser is not 'against' returning shell

**Resolution (fixed):** science-docs. The F14 claim, who (no 'against Waldbusser'), refutes (no 'net ≈ 0') and evidence ('no consistent dissolution signal', T23 p.14) match the FIX.

### NEUTRAL-9 (minor; confirmed)

F15 evidence says 'only the fringing mean excludes 0' right after listing an intertidal CI of 4.2–10.0

**Resolution (fixed):** science-docs. The F15 phrase is built from the CIs: 'of the two sink settings…'.

### NEUTRAL-10 (minor; confirmed)

F7 status dismisses the team's Minor Point with 'processes nobody has measured'

**Resolution (fixed):** science-docs. The F7 status no longer says 'nobody has measured'.

### NEUTRAL-11 (minor; partly)

F1 and F21 cite Zeebe p.146 as treating shell carbon only as a source or storage, omitting that the same page calls CaCO₃ burial a removal pathway on million-year timescales

**Resolution (fixed):** science-docs. F1 and F21 carry Zeebe's million-year qualifier.

### NEUTRAL-12 (minor; confirmed)

F21 overstates the team's algorithm: it omits 'part of' the elevated inorganic carbon

**Resolution (fixed):** science-docs. The F21 claim starts 'Part of the elevated inorganic carbon'.

### NEUTRAL-13 (minor; partly)

The ledger CSV labels the team-credit difference 'overstatement'; the UI uses the neutral 'Credit minus atmospheric value'

**Resolution (fixed):** reef-ui. The CSV row reads 'credit minus atmospheric value'; no 'overstatement' text.

### NEUTRAL-14 (minor; confirmed)

The Science tab says Fodrie's F is the only exception to + = into the water, but the Process lab shows committed F_out with + = to the air

**Resolution (fixed):** process-lab and science-docs, option b. Wherever the convention is stated, F_out is named as a labelled exception.

### NEUTRAL-15 (minor; confirmed)

The Science tab's reef-model summary omits that the biodeposit counterfactual is all-aerobic, the assumption behind a large default removal term

**Resolution (fixed):** science-docs. ReefSection and SCIENCE.md: 'otherwise remineralised aerobically… a structural assumption, not an input'.

### NEUTRAL-S1 (minor; added by the verifier)

F25 and F2's 'common shorthand among critics' are presented as source-side overreach, but no critic source is cited

**Resolution (fixed):** science-docs. F25 who is 'Not stated in this form'; 'critics' shorthand' is removed; every who carries a corpus key.

## Validation, UI and data handling

### VALUI-1 (major; confirmed)

Carbonate batch results are never invalidated: table and CSV pair old results with new constants, a new file or edited rows

**Resolution (fixed):** validation-carbonate. Batch run snapshot, batchInputKey and a stale callout.

### VALUI-2 (major; confirmed)

Synthesis target E4 (allometric calcification) is documented as validated but exists nowhere

**Resolution (fixed):** reef-core added E4 (9 checks, R) and validation-carbonate updated the docs. I made VALIDATION.md match the code: REEF_TARGETS 18 targets, a new reef-target table (E4 … REEF-MC, 168 checks), E4 statements consistent with SCIENCE_SYNTHESIS E4.

### VALUI-3 (major; confirmed)

Reef distribution editor accepts ranges outside a parameter's physical bounds; the auto-set central value then leaves the bounds without any warning

**Resolution (fixed):** reef-ui. distBoundsProblem in formToDist, sanitizeEdit and buildScenario.

### VALUI-4 (major; confirmed)

Decimal commas (or any third token) are silently mis-parsed in Time & exchange series and in reef empirical value lists

**Resolution (fixed):** box-time (parseSeriesText) and reef-ui (decimalCommaSuspect / parseNumberList).

### VALUI-5 (minor; partly)

Process-lab field-data CSV accepts TA fill values (−999) silently and they corrupt the anomaly means; batch mode treats −999 as missing

**Resolution (fixed):** process-lab. Fill values −999/−9999, TA > 0, T ≥ −2.5 °C.

### VALUI-6 (minor; partly)

R-status checks that cannot fail: E13 '2/s − 1 = ψ' and REEF-PSI compare the engine with itself

**Resolution (fixed):** validation-carbonate (E13 finite-difference s) and reef-core (REEF-PSI re-solves T_eq and DIC_eq, 36 checks; REEF-LEDGER split checks labelled bookkeeping identities). VALIDATION.md reflects both.

### VALUI-7 (minor; confirmed)

Validation tab says Zeebe's V4–V7 salinity is 'not printed: 35 assumed', but Zeebe prints S = 35

**Resolution (fixed):** validation-carbonate (ZEEBE_DESCRIPTION, flags) and science-docs (synthesis E11 S 35).

### VALUI-8 (minor; partly)

Reef bookkeeping checks: E19 uses ±1 percentage point on 0.7 % and 4 % shares; E18 break-even expected values are mis-rounded, and ±0.01 hides it

**Resolution (fixed):** reef-core (E18/E19 tolerances) and science-docs (docs). I updated the reefTargets.ts E18 note, which still said 'synthesis prints 0.45/0.49/0.40'.

### VALUI-9 (minor; partly)

CSV writer does not neutralise spreadsheet formulas in user-supplied labels

**Resolution (fixed):** validation-carbonate added the formula guard. I reworded the reef CSV sign cells ('+ = removal' → 'positive = removal', '+ = source (Fodrie)' → 'positive = source (Fodrie)') so the guard no longer prefixes them with an apostrophe. I documented the guard in ARCHITECTURE.md and added a test that no deterministic or percentile CSV text cell starts like a formula.

### VALUI-10 (minor; confirmed)

Reef Monte Carlo CSV and chart exports are named after the current preset even when the draws are stale and came from another preset

**Resolution (fixed):** reef-ui. Export tag from res.scenarioId, 'stale_' prefix, scenario column.

### VALUI-11 (minor; confirmed)

Outdated or invalid localStorage content is dropped or reverted silently on reload; sanitiser warnings are discarded

**Resolution (fixed):** process-lab (restoreLabState), reef-ui (restoreState), box-time (restore.ts) and science-docs (ATMOSPHERE_LIMITS). All four modules show 'Restored the last session with changes'.

### VALUI-12 (minor; confirmed)

Time & exchange all-series CSV has a bare 'pH' column with no scale and no constants

**Resolution (fixed):** box-time. run_pH_<scale>/twin_pH_<scale> plus constants columns.

### VALUI-13 (minor; confirmed)

Batch column guessing maps a 'pH_NBS' (or 'pH free') column onto the Settings pH scale without a warning

**Resolution (fixed):** validation-carbonate. headerPHScale and the unitHints pH-scale hint.


## Changes made after the fix round

- f_diss: the note, the stocks table, the Science tab, REEF_MODEL.md and synthesis C-table now state that shell carried away is booked as staying intact and that shell dissolving elsewhere belongs in f_diss.
- Time & exchange: the k(CO₂) forcing chart says “not applied” when air–sea CO₂ exchange in the box is off (box-model agent’s open issue).
