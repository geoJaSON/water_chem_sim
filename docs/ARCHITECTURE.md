# Water Chemistry Simulator — architecture and contracts

Lab tool for exploring seawater carbonate chemistry around oyster reefs. **Accuracy is imperative; the tool is not
authoritative** (results for publication should be confirmed with PyCO2SYS or seacarb). It must be **neutral**: it exists
to test claims on both sides of the "are oyster reefs a net CO₂ sink?" question.

## Stack

- Vite 8 + React 19 + TypeScript 7 (strict). Runs entirely in the browser (static build, works offline).
- Charts: hand-written SVG React components using `d3-contour`, `d3-scale`, `d3-shape`, `d3-array` only.
- Tests: Vitest (`npm test`), Node environment. Type check: `npm run typecheck`. Build: `npm run build`.
- Validation references: PyCO2SYS 1.8.3.4 in `validation/.venv` (Python 3.13), seacarb 3.4.3 in R 4.5.0
  (`C:/Program Files/R/R-4.5.0/bin/Rscript.exe`).
- **No new runtime dependencies** without asking. Pure TS for all science code (no DOM in `src/engine`, `src/processes`, `src/models`).

## Layout

```
src/engine/        CO2SYS-equivalent carbonate system (pure TS)
  types.ts         public types (contract)
  index.ts         public API (contract) — everything outside the engine imports from here only
  presets.ts       named constant sets (seacarb defaults with switching, fixed Lueker + Perez & Fraga, CO2SYS defaults,
                   Lee 2010 boron, Millero 2010 and Waters 2014 estuarine, Tomasetti 2023 CO2SYS-style and seacarb m10, freshwater)
  constants/       one file per family: k0+fugacity+vapour pressure, carbonic (all K1K2 options), borate, water,
                   bisulfate, fluoride, phosphate, silicate, ammonia, sulfide, solubility (Mucci 1983), totals,
                   pressure corrections (Millero 1995), pH-scale conversions
  solve.ts         [H+] solvers for every input pair; alkalinity equation with all contributors
  buffers.ts       Revelle, Egleston buffer factors, isocapnic quotient, psi (exact implicit derivatives)
  uncertainty.ts   first-order propagation (Orr et al. 2018)
  density.ts       EOS-80 seawater density (unit conversions per volume/area)
src/processes/     water state, process stoichiometry registry, air–sea exchange, mixing
src/models/        time-dependent box model (box.ts, forcing.ts, integrate.ts: Module 3);
  reef/            reef ledger model, accounting views, parameters, presets, Monte Carlo, sensitivity, anomaly tools,
                   reef-vs-control box run and its Web Worker (Module 4)
src/data/          bundled published data (Tomasetti et al. 2023 Table 5, Fodrie et al. 2017)
src/validation/    published-value targets (engineTargets.ts, reefTargets.ts) run by tests and by the Validation tab
src/ui/            React app: App shell, settings, charts, one folder per module (src/ui/modules/<tab>)
validation/        reference generators (PyCO2SYS, seacarb), fixtures, reports
tests/             Vitest suites (tests/helpers/validationReport.ts writes the validation reports, only after a complete
                   run of the suite: a run filtered by test name leaves them in place)
docs/              ARCHITECTURE.md, REEF_MODEL.md (reef model spec), SCIENCE_SYNTHESIS.md (literature synthesis: every
                   parameter, claim and target traces to it), SCIENCE.md (equations, claims, sources),
                   VALIDATION.md (results), literature/ (per-paper extraction notes)
```

## Units and conventions (everywhere)

- Concentrations µmol/kg-seawater; pCO₂/fCO₂ µatm; xCO₂ ppm (dry air); T °C; S practical salinity; hydrostatic
  pressure dbar (0 at surface); atmospheric pressure atm; time in days in models; areal fluxes mmol m⁻² d⁻¹;
  depths m. Annual totals reported as mol C m⁻² yr⁻¹, g C m⁻² yr⁻¹ and t CO₂ ha⁻¹ yr⁻¹.
- **Sign convention for air–sea flux: positive = CO₂ into the water (uptake from the atmosphere).** Two labelled
  exceptions: Fodrie's F keeps his sign (+ = source), and the Process lab's builder, electrochemistry and process-card
  views show committed exchange as F_out = ΔDIC − β·ΔTA (+ = to the air, the synthesis' form); every such column says
  so. Values quoted from sources that use another sign are converted and labelled.
- ψ (psi) = mol CO₂ released to the atmosphere per mol CaCO₃ precipitated once pCO₂ re-equilibrates
  = 2·(∂DIC/∂TA)|pCO₂ − 1 = 2/Q − 1 (Frankignoulle et al. 1994; Humphreys et al. 2018). Signed in the app convention,
  formation is −ψ (a release) and dissolution +ψ (an uptake); the synthesis writes F_out = +ψ for formation.
- Conversion between concentration and areal quantities: mol m⁻² = µmol kg⁻¹ × ρ(kg m⁻³) × h(m) × 10⁻⁶.

## Module 1 — chemistry engine (`src/engine`)

Implements the CO2SYS algorithm family from the primary literature, matching PyCO2SYS 1.8.3.4 conventions exactly:
gas constant R = 83.14462618 cm³ bar K⁻¹ mol⁻¹ (CODATA 2018); K0 not pressure-corrected (PyCO2SYS default
`opt_pressured_kCO2 = 0`); fugacity factor at 1 atm total pressure (Weiss 1974); pressure corrections of Millero (1995)
applied on the seawater scale (free scale for KSO4/KF) as CO2SYS does; NH₃ and H₂S included in TA; Ca from salinity
(Riley & Tongudai 1967) unless overridden.

Required precision (enforced by `tests/engine.pyco2sys.test.ts` against `validation/fixtures/pyco2sys_*.json`):
- every equilibrium constant and total: relative difference ≤ 1e-10 (they are closed-form formulas);
- solved states: |ΔpH| ≤ 1e-8 on every scale; relative ≤ 1e-7 for TA, DIC, pCO₂, fCO₂, xCO₂, species, Ω,
  alkalinity parts; buffer factors, Q and ψ relative ≤ 1e-6 (skip rows where the reference is null);
- uncertainty propagation: relative ≤ 1e-3 per component and in total.
The solver must converge to |Δ pH| < 1e-12 and never silently fail: bracketed Newton/bisection in pH space with
explicit error if no root (e.g., impossible inputs).

Public API: see `src/engine/index.ts` (contract). `solve()` returns the full `CarbonateState` (all fields of
`types.ts`), optionally at output conditions (TA, DIC and totals conserved; recompute at T_out/P_out).
`validityWarnings()` encodes the published T/S ranges of each K1K2 option.

Default constants: seacarb 3.4.3's defaults including its switching (`k1k2 = 'seacarb_auto'`, `kf = 'seacarb_auto'`:
Lueker et al. 2000 for 2 ≤ T ≤ 35 °C and 19 ≤ S ≤ 43, otherwise Waters et al. 2014 as seacarb evaluates it; Perez &
Fraga 1987 KF for 10 ≤ T ≤ 33 °C and 10 ≤ S ≤ 40, otherwise Dickson & Riley 1979), so results match the team's R
workflow (`carb()` with default options). `resolveOptions()` returns the formulation actually evaluated; solved
states carry a note saying which one (`isConstantChoiceNote()` tells these notes apart from validity warnings).

## Module 2 — process lab (`src/processes`, `src/ui/modules/processLab`)

`WaterState` holds T, S, P, TA, DIC, nitrate, ammonium, phosphate, silicate, sulfide, oxygen, and
`calciumExcess`/`sulfateExcess` (µmol/kg relative to the salinity-derived totals, so that all tracked quantities mix
linearly). Processes are stoichiometric vectors per mol of reaction extent following the explicit conservative
alkalinity of Wolf-Gladrow et al. (2007) (registry in `src/processes/registry.ts`, every entry with reaction text,
parameters and references). Applying a process is closed-system: state + extent × vector. Air–sea exchange and
mixing are special processes. The air over the water (moist-air pCO₂ at the barometric pressure, its fugacity and the
pCO₂ of water in equilibrium with it, PyCO2SYS's `pressure_atmosphere` convention) has one implementation,
`processes.airCO2At`, used by the Process lab, the box model, the reef model and the Carbonate system tab's air–sea
comparison. The TA–DIC chart shows pCO₂, pH and Ω isolines computed with the engine at the current
T, S and nutrients, the state point, its path, and the vectors of the available processes. A running ledger tracks CO₂
exchanged with the air (realized) and the potential exchange if the current water equilibrated now.

The Process lab tab (`src/ui/modules/processLab`, pure logic in `logic/`) has five views: Lab bench (starting-water
presets with sources and MISSING flags, process palette with previews, ledger with undo/redo and CSV), Calcification
sequence (closed step, then equilibration: Δ[CO₂*], ψ and the stoichiometric 1 side by side), Combination builder (the
"Minor Point": offsets per mol CaCO₃ with linear and exact break-evens), Electrochemical vs oyster (Sharifian et al.
2022 cases) and Field data (Tomasetti et al. 2023 Table 5 or a user CSV; reef − control anomalies and the two-vector
decomposition). The lab may use its own atmosphere; nothing changes the global settings without a click. Loading a
scenario whose lab followed the Settings atmosphere, under a different one, shows both and offers to set the lab's own
xCO₂ and pressure to the saved values (Settings unchanged); a constant set that differs is named, or spelt out option
by option. A user CSV is kept whole in memory and in scenario files (the analysis reads its first 20,000 data rows);
browser storage keeps one of up to 400,000 characters, and the lab says when a CSV was not kept.

## Module 3 — time and exchange (`src/models/box.ts`, `src/ui/modules/timeExchange`)

Well-mixed box: depth h, area A, flushing/residence time τ (inflow end-member state), wind-driven gas transfer
(Wanninkhof 2014 default; other parameterizations selectable), atmosphere xCO₂ and pressure, process rates (constant,
pulse, diel, seasonal). Integrated with a mass-conserving ODE scheme. Every run is paired with a counterfactual run
(identical forcing, processes off) so that effects are attributable. Bookkeeping: local air–sea flux; potential flux
exported in outflowing water before it equilibrates; realization downstream in a receiving water parcel (depth, wind,
time at the surface before subduction) and the unrealized remainder — the MRV problem raised by Halloran (2025).
Shows the CO₂ equilibration timescale τ_eq = h·DIC/(k·RF·[CO₂*]). Runs execute in a Web Worker
(`timeExchange/box.worker.ts`, main-thread fallback); switches of the automatic seacarb constants during a run are
detected with `resolveOptions()` and reported; a flushing comparison reruns the scenario at several residence times.
Scenario files record the air the scenario ran with (`atmosphereUsed`: mode, xCO₂, pressure and air pCO₂ at t = 0) next
to the constants and atmosphere in Settings; importing a scenario that followed the Settings atmosphere under a
different one shows both and offers to switch the tab to its own xCO₂ with the saved values (Settings unchanged). The
saved Settings are validated, fields that cannot be used are listed by path, and forcing series are kept whatever their
length (over 200,000 characters is a field error wherever the text comes from).
Details of the bookkeeping (`box.ts` header):
- exports are valued at the receiving water's final state: the anomaly diluted into the twin water brought to air
  equilibrium, β_cf·ΔTA − ΔDIC plus the terms of the non-carbonate alkalinity contributors at fixed TA (synthesis B6
  L5 and rule 1); the potential still in the box stays at the box water's own finite step;
- the downstream kernel runs on its own grid (kernel stops plus centroid placement of each interval's export), so the
  downstream realisation does not depend on the output step; the reporting horizons (1 day, 1 week, 30 days, 3 months,
  1 year; those shorter than the run) are added as output times;
- the receiving-water background is the twin water in situ (default) or brought to air equilibrium (it sets the
  receiving water's τ_eq), or a fixed water;
- each run flags TA below zero and CaCO₃ precipitation continuing at Ω_aragonite < 1 (process rates are prescribed and
  do not respond to the chemistry);
- the closure KPI is labelled "Bookkeeping closure": it holds by construction for an explicit RK scheme and is not a
  test of the physics; a CaCO₃ consistency check (for CaCO₃-only runs, the committed release per mol of net CaCO₃
  precipitated within 5% of the range of ψ at air equilibrium over the run) can fail on sign or unit errors.

## Module 4 — reef box model (`src/models/reef/**`, `src/ui/modules/reef`)

Specification: `docs/REEF_MODEL.md`. Reef and control (counterfactual) under the same water and forcing; oyster
density → calcification, respiration, NH₄⁺ excretion; filtration → biodeposits → sediment remineralization pathways
(aerobic, denitrification, sulfate reduction with sulfide re-oxidation or FeS/FeS₂ burial) and organic C burial; live
shell and planted-cultch loss with a dissolved fraction (first-order rates; Ω-dependent dissolution is not modelled
because the corpus gives no rate law); macroalgae; a user-specified "other benthic flux". Monthly β, ψ and τ_eq come
from the engine at the equilibration state. Outputs: ledgers L1–L8 (`model.ts`), with Lheld, the part of L4 held in a
closed box with no gas transfer (never realised; 0 in every other case; L3 + L5 + Lheld = L4), and three accounting
views side by side (`accounting.ts`): stock-based credit (incl. the team-algorithm switch), Fodrie's F (his sign, + =
source) and the chemistry ledger (+ = removal). The L2 box anomaly of a flushed box is its periodic state. `boxrun.ts`
integrates reef and control boxes with the Module 3 box model (by default a flushed box spins up until less than 0.1%
of the start-up transient is left, at most 20 years) and reports the difference from the linear ledger. Monte Carlo (`montecarlo.ts`, seeded xoshiro128**, Gaussian
copula for N–G, Web Worker `worker.ts`), Spearman ranks, tornado and sign-flip tables (`sensitivity.ts`); anomaly tools
for reef − control pairs (`anomaly.ts`; the transit-time kernel keeps its inputs, and their Monte Carlo ranges, inside
their physical limits). Parameter registry with values, distributions, sources and WS/SS/MA status:
`src/models/reef/params.ts` (values from `docs/SCIENCE_SYNTHESIS.md` C1–C7); presets in `presets.ts`.

## UI

Tabs: Carbonate system · Process lab · Time & exchange · Reef model · Validation · Science & references.
The Validation tab runs the published-value targets (`src/validation`) in a Web Worker and summarises the PyCO2SYS and
seacarb comparisons (it warns when a report lacks a section, and lists failed tests and rows that could not be
evaluated); the Science tab documents equations, constants, process vectors, claims on both sides (F1–F25),
conflicts (H1–H30) and the bibliography, with live numbers from the engine.
A settings drawer holds the constant set (with presets), atmospheric xCO₂ and pressure; settings persist in
localStorage and scenarios export/import as JSON. The atmosphere's limits (xCO₂ 0–10⁶ ppm, pressure 0.05–10 atm;
`src/ui/settings/atmosphere.ts`) apply to the drawer, storage, `setAtmosphere` and the scenario importers of the Process
lab, Time & exchange and Reef model tabs (`sanitizeAtmosphere`; the Science tab's importer checks the same limits); the
buttons of those three tabs that change Settings say, in their label or tooltip, that the change applies to every tab.
The Carbonate system tab's batch mode reads only the chosen input pair and the conditions from each row, and its
Decimal comma option also steers the delimiter and header detection. Every chart can export SVG/PNG and its data as
CSV. CSV/TSV writers (`src/ui/lib/csv.ts`) give a text cell that starts with =, +, -, @, a tab or a carriage return
and is not a number a leading apostrophe, so spreadsheets do not evaluate it as a formula; R and pandas read the
apostrophe as part of the text, so label and sign cells the app writes avoid those first characters (e.g. "positive =
removal"). Every number the UI shows comes from the engine/models (no hard-coded results).
