# Validation of the carbonate-system engine

The engine (`src/engine`) is compared with two independent reference implementations. Each section has its own
reference generator in `validation/`, fixtures in `validation/fixtures/` and test in `tests/`.

## PyCO2SYS

Comparison with **PyCO2SYS 1.8.3.4** (Humphreys et al. 2022, GMD 15:15–43; Python 3.13, numpy 2.5.5, in
`validation/.venv`), the implementation the engine is written to match exactly (`docs/ARCHITECTURE.md`). PyCO2SYS is
used as a black-box numerical oracle: deterministic scripts write fixtures, and Vitest suites compare the engine with
them and write reports that the Validation tab summarises.

- Main suite: `validation/pyco2sys_reference.py` (`npm run validate:pyco2sys`) →
  `validation/fixtures/pyco2sys_{constants,systems,uncertainty}.json` → `tests/engine.pyco2sys.test.ts` →
  `validation/report_pyco2sys.json`.
- Extra coverage of the gaps the engine work listed: `validation/pyco2sys_extra.py` →
  `validation/fixtures/pyco2sys_extra_{totals,uncertainty,atmosphere}.json` → `tests/engine.pyco2sys_extra.test.ts` →
  `validation/fixtures/pyco2sys_extra_report.json`. The same script writes `pyco2sys_extra_targets.json`, the PyCO2SYS
  recomputation of the published-value targets (section "Published-value targets").
- Both generators use a fixed seed and write no time stamps: re-running them gives byte-identical files (checked for
  `pyco2sys_extra.py`).
- Reports: each suite writes its report from its file-level `afterAll` (`tests/helpers/validationReport.ts`, shared
  with the seacarb and target suites), and only after a complete run of the file: every test ran, and passed or
  failed. A run filtered by test name (`-t`, or an IDE's single-test run) skips the describe-level hooks that fill the
  report's sections; such a run, or one in which such a hook threw, leaves the previous report in place (with
  `--silent=false` the console shows `<report> not written: N of M tests of this file did not run`). A complete run
  that fails is written, with its failures. Besides the per-quantity statistics, each report holds:
  - `tests`: `total`, `passed`, `failed` and `failedNames` (each with its describe path), for every test of the file
    in that run;
  - `summary`: `comparisons`, `failures` (values outside tolerance), `solveErrors` (rows that raised an error instead
    of being compared), `forwardScheme` (values and failures of the supplementary comparison with PyCO2SYS's
    forward-difference steps) and `allWithinTolerance`, which is true only when no value is outside tolerance (the
    forward-step comparison included), no row raised an error and no test failed.

  The Validation tab warns when a report lacks a section it lists (a partial report), lists rows that could not be
  evaluated and failed tests, and says "all within tolerance" only when every listed section is present, the report
  records its tests and none failed, no row raised an error and no value is outside tolerance.

### What was compared

| Fixture | Rows | Coverage |
|---|---|---|
| `pyco2sys_constants.json` | 7344 | One option at a time: all 16 K1K2 options of the engine that PyCO2SYS has, the 3 KSO4, 2 KF and 3 total-boron options and the 4 pH scales; T 0–40 °C × S 1–40 (0 for freshwater) × P 0–5000 dbar; every constant, the fugacity and vapour-pressure factors, fH and the four salt totals |
| `pyco2sys_systems.json` | 4000 | Random option combinations; all nine input pairs (TA, DIC, pH, pCO2, fCO2); T 0–35 °C, S 5–40; P = 0 or up to 5000 dbar; phosphate, silicate, NH3, H2S; Ca override on 20 % of rows; output conditions on 30 %; every state quantity, alkalinity part, buffer factor and constant at input and output conditions |
| `pyco2sys_uncertainty.json` | 120 | Orr et al. (2018) pK uncertainties, 2 % total borate, par1 and par2, at input conditions; 5 K1K2 options, 6 input pairs |
| spot checks (in the test) | 5 | Overrides of total sulfate, fluoride, borate and calcium; freshwater constants at pressure |
| `pyco2sys_extra_totals.json` | 600 | Total sulfate (341 rows), fluoride (311), borate (303) and calcium (286) overridden alone or together (45 rows all four; 58 rows with a total of exactly 0), at 0.3–1.7 × the salinity value; random K1K2 (all but freshwater), KSO4, KF, boron and pH scale; all nine pairs; P up to 5000 dbar; output conditions on half the rows |
| `pyco2sys_extra_uncertainty.json` | 160 | 123 rows at output conditions (T_out 0–35 °C, P_out up to 4000 dbar) with par1, par2, every Orr et al. (2018) pK applied at input and output together (PyCO2SYS `pk_*_both`, the engine's convention), total borate 2 %, temperature 0.05 °C (input only) and salinity 0.02 (input and output); 37 rows at input conditions with temperature and salinity as sources. Salt totals not passed explicitly, so a salinity perturbation re-evaluates them in both codes |
| `pyco2sys_extra_atmosphere.json` | 240 | Barometric pressure 0.7–1.3 atm (39 rows at 1 atm), xCO2 100–3000 ppm (PyCO2SYS input type 9), T 0–35 °C, S 5–40, random constants: `atmosphericPCO2()` (vapour-pressure factor P_atm − pH2O), the process lab's `airCO2()` (fugacity factor at P_atm) and `equilibriumDIC()` |

**Tolerances** (`docs/ARCHITECTURE.md`): constants and totals relative 1e-10; pH |Δ| 1e-8 on every scale; TA, DIC,
pCO2, fCO2, xCO2, species, Ω and alkalinity parts relative 1e-7; buffer factors, Q and ψ relative 1e-6 (rows with a
null reference skipped); uncertainty relative 1e-3 per component and in total. A reference of exactly 0 requires
exactly 0. Uncertainty components below 1e-6 of their row's total are "numerically zero" (exactly zero in exact
arithmetic, round-off in PyCO2SYS) and pass when the engine's is too.

**Uncertainty derivatives.** The engine takes central differences (≈ exact); PyCO2SYS takes forward differences with
fixed steps (1e-4 for par1, par2 and pK; 1e-3 for T, S and, in µmol/kg, total borate). Each uncertainty comparison is
therefore run twice:

1. with the engine's own scheme, at relative 1e-3. In the extra suite, a component may in addition differ by
   PyCO2SYS's forward-difference truncation error, which the engine measures on the same row as |engine with
   PyCO2SYS's steps − engine central|, plus the round-off allowance of (2). This matters only for small or nearly
   cancelling components: 22 of 34 015 comparisons, each component below 0.9 % of its row's total uncertainty;
2. with PyCO2SYS's own forward steps (`'pyco2sys-forward'`), at relative 1e-5 (main suite) or 1e-5 plus the
   round-off of a forward difference, 16·ε·|y|·A·u/h (extra suite; ε = 2.2e-16, y the output, u the source
   uncertainty, h the step, A = DIC/species for quantities derived from a carbonate species because PyCO2SYS forms
   CO2* as DIC − HCO3 − CO3). This isolates the chemistry from the derivative scheme; 91 comparisons needed the
   round-off term (observed: at most 1.9·ε·|y|·A·u/h beyond the 1e-5 relative part).

The reports list comparisons that passed only through these allowances separately (`withinAllowance`,
`allowanceMaxRel`); they are excluded from the maxima below.

### Results: maximum differences

Reports of 2026-12-02. Every comparison is inside its tolerance (main suite 451 085 values plus 11 880 forward-scheme
values, 30 of 30 tests passed; extra suite 86 762 plus 34 015 forward-scheme values, 11 of 11 tests passed; 0 outside,
no row raised an error).

| Comparison (values) | Measure | Largest difference | Tolerance | Where |
|---|---|---|---|---|
| Constants and totals, constants grid (161 568) | relative | 6.6e-14 | 1e-10 | K2 |
| Constants at input and output conditions, systems (108 988) | relative | 2.6e-13 | 1e-10 | K2 at output conditions |
| pH on four scales, systems (25 830) | absolute | 9.8e-14 | 1e-8 | pH_NBS at output conditions |
| TA, DIC, pCO2, fCO2, xCO2, species, Ω, alkalinity parts, systems (95 822) | relative | 9.4e-13 | 1e-7 | CO2* |
| Revelle, Egleston factors, Q, ψ, systems (45 852) | relative | 9.8e-14 | 1e-6 | ω_Alk |
| Uncertainty totals and components, main (11 880; 5328 numerically zero) | relative | 9.4e-4 | 1e-3 | ∂HCO3/∂pK0 (PyCO2SYS forward-difference truncation) |
| same with PyCO2SYS's forward steps (11 880) | relative | 1.1e-6 | 1e-5 | CO2* from par1 |
| Spot checks (65) | relative / pH | 8.3e-15 / 3.6e-15 | as above | HSO4 |
| Salt-total overrides: constants and totals (18 708) | relative | 2.3e-13 | 1e-10 | KB |
| Salt-total overrides: pH (4530) | absolute | 5.5e-14 | 1e-8 | pH_NBS at output conditions |
| Salt-total overrides: state quantities (16 602) | relative | 5.1e-13 | 1e-7 | CO2* |
| Salt-total overrides: buffer factors, Q, ψ (8120) | relative | 4.9e-14 | 1e-6 | ω_DIC |
| Uncertainty at output conditions, T and S sources (34 015; 10 421 numerically zero) | relative | 1.0e-3 (strict; 22 within the truncation allowance, up to 7.8e-2 on components < 0.9 % of their total) | 1e-3 | Ω_calcite from salinity |
| same with PyCO2SYS's forward steps (34 015) | relative | 9.9e-6 (strict; 91 within the round-off allowance, up to 7.4e-4) | 1e-5 | CO2* at output conditions from par1 |
| Uncertainty values (2867) | relative / pH | 7.9e-14 / 2.0e-14 | 1e-7 / 1e-8 | — |
| Barometric pressure: pCO2, P_atm − pH2O, fugacity factor, fCO2 of the air, K0 (1200) | relative | 7.5e-15 | 1e-10 | K0 |
| Barometric pressure: equilibrium DIC and CO2* (480), pH (240) | relative / pH | 6.6e-14 / 7.1e-15 | 1e-7 / 1e-8 | CO2* |

### Known deviations and limits

- **Derivative scheme.** The only differences above round-off are in uncertainty components and come from
  PyCO2SYS's forward differences (truncation up to 9.4e-4 relative on the main fixture; larger, by the allowance
  above, on a few small components at output conditions or from T and S). The engine reproduces PyCO2SYS's numbers
  with its forward steps.
- **Barometric pressure.** PyCO2SYS's `pressure_atmosphere` changes its fugacity factor (f(P) = f(1 atm)^P for the
  Weiss 1974 form) and vapour-pressure factor; with `opt_pressured_kCO2 = 0` (the default) K0 does not change. The engine
  matches this in `atmosphericPCO2()` and `processes.airCO2At()`, which the process lab's `airCO2()` /
  `equilibriumDIC()`, the box model and the Carbonate system tab's air–sea comparison use; its `solve()` has no
  barometric input and reports fCO2 ↔ pCO2 and xCO2 at 1 atm (PyCO2SYS's default).
- **Not compared:** PyCO2SYS `opt_pressured_kCO2 = 1` (K0 at hydrostatic pressure), GEOSECS options 6 and 7, CO3²⁻,
  HCO3⁻, CO2* or Ω as input parameters (the engine does not offer them), and pK uncertainties at output conditions only
  (`pk_*_out`; the engine always applies them at input and output together).

### Reproducing

```
validation/.venv/Scripts/python.exe validation/pyco2sys_reference.py
validation/.venv/Scripts/python.exe validation/pyco2sys_extra.py
npx vitest run tests/engine.pyco2sys.test.ts tests/engine.pyco2sys_extra.test.ts   # whole files: rewrites both reports
```

## seacarb

Comparison with **seacarb 3.4.3** (R 4.5.0; SolveSAPHE 2.1.1, oce 1.8.4), the package the team uses in R.

The engine is compared with seacarb in two ways:

- **CO2SYS-convention options** (`lueker2000`, `millero2010`, `waters2014`, … with KF `perez_fraga1987` or
  `dickson_riley1979`). These follow CO2SYS/PyCO2SYS, as `docs/ARCHITECTURE.md` requires. seacarb's `"x"` codes are
  resolved by the test, and every documented difference (causes table below) is harmonized.
- **seacarb options**, which reproduce seacarb's own option logic:
  - `seacarb_auto` = `k1k2 = "x"`;
  - `millero2010_seacarb` = `"m10"`;
  - `waters2014_seacarb` = `"w14"`;
  - KF `seacarb_auto` = `kf = "x"`.

  They are compared with stock seacarb, harmonizing only the general causes (boron rounding, F and Ca atomic weights,
  the (1 − xCO2)² fugacity term, the gas constant). The application default (`DEFAULT_OPTIONS`, preset
  `seacarb_default`) is `k1k2 = "x"`, `kf = "x"`, `ks = "d"`, `b = "u74"`, total scale.

- Generator: `validation/seacarb_reference.R` (`npm run validate:seacarb`, about 90 s). Inputs use a fixed seed, and
  regenerating gives byte-identical files. The seacarb-option section runs after every other random draw. Adding it
  left the other fixtures byte-identical. `seacarb_causes.csv` gained the native rows, and the m10/w14 cause
  description now names the engine options it concerns; its numbers are unchanged.
- Fixtures: `validation/fixtures/seacarb_constants.csv`, `seacarb_systems.csv`, `seacarb_buffers.csv`,
  `seacarb_errors_inputs.csv` + `seacarb_errors.csv`, `seacarb_misc.csv`, `seacarb_native_constants.csv`,
  `seacarb_native_systems.csv`, and `seacarb_causes.csv` (size of each cause, computed by seacarb).
- Test: `tests/engine.seacarb.test.ts`, 30 tests, all passing:
  `npx vitest run tests/engine.seacarb.test.ts` (add `--silent=false` to print the result tables from the fixtures).
  The engine-side unit tests of the seacarb options (switch limits, fit selection, warnings) are in
  `tests/engine.review.test.ts`.
- Report: after every complete run (not a filtered one; the rule of the PyCO2SYS reports above) the test writes
  `validation/report_seacarb.json`, which the Validation tab's seacarb view summarises next to the PyCO2SYS reports.
  Its `summary.allWithinTolerance` is true only when no value is outside check 1 or 2, no row raised an error
  (`solveErrors`) and no test failed. Per fixture and quantity it holds the rows
  compared; the largest difference from harmonized seacarb (absolute, relative and in the quantity's measure, with
  the worst row) and that difference ÷ the row's numerical tolerance (check 1 below); the largest difference from
  stock seacarb, the largest documented-cause effect and the largest part of the difference the causes do not
  explain ÷ the numerical tolerance (check 2); the rows outside each check; and the pass/fail state of all 30 tests
  (checks 3–5 are tests, not per-value comparisons). Last run (2026-12-02): 105 891 values compared, 0 outside,
  30 of 30 tests passed.
- Units: seacarb's hydrostatic pressure `P` is in **bar** and the engine's in dbar (engine = 10 × seacarb). seacarb
  concentrations are mol/kg; the fixtures store µmol/kg.

### What was compared

| Fixture | Rows | seacarb function | Coverage |
|---|---|---|---|
| constants | 2295 | `carbfull()`; every K is recovered from its species ratios, so it is exactly the value `carb()` uses | All 11 `k1k2` options shared with the engine (`l r cw mp2 m02 m06 m10 w14 p18 s20 sb21`) on the total scale, 7 of them also on the seawater and free scales; `kf` pf/dg; `ks` d/k; `b` u74/l10/k18; T 0–35 °C and S 5–40 within each option's published range; P = 0, 50 and 500 bar |
| systems | 1164 | `carb()` | The six input pairs (flags 15 TA&DIC, 8 pH&TA, 9 pH&DIC, 21 pCO2&pH, 24 pCO2&TA, 25 pCO2&DIC); 12 `k1k2` codes including the default `"x"`; the three pH scales; `kf` x/pf/dg, `ks` d/k, `b` u74/l10/k18. 540 rows at P = 0.5–500 bar and 84 brackish rows (S 5–20, PO4 ≤ 10 and Si ≤ 200 µmol/kg). Overall range: T 0.04–35 °C, S 5.1–40, pH 6.97–9.08, pCO2 16–6850 µatm, TA 470–3000 µmol/kg |
| buffers | 216 | `buffesm()`, `buffer()`, `psi()` | Egleston et al. (2010) γ, β, ω for DIC and Alk plus the Revelle factor, with NH4+ (72 rows) and H2S (72 rows); Frankignoulle (1994) ΦD, βD, ΦH and ψ = −ΠC/ΠD; `psi()` on 120 rows; 96 rows at P > 0 |
| errors | 36 waters × 13 runs (3744 values) | `errors(method = "ga")` | One run per source (var1, var2, pK0, pK1, pK2, pKb, pKw, pKspa, pKspc, total boron, T, S) and one with all sources; Orr et al. (2018) standard uncertainties; option sets l, m10, w14, r, s20 (at depth) and cw with Khoo KSO4 |
| misc | 372 | `pHconv()`, `vapress()`/`x2pCO2()`, `carb(Patm)` | The six pH-scale conversions (`ks` d/k, P 0 and 300 bar); xCO2 → pCO2 at Patm 0.97–1.03; seacarb's Patm dependence |
| native_systems | 702 | `carb()` with seacarb's own options | `k1k2` x / m10 / w14 × the three pH scales × the six input pairs. Zones: T 0–2, 2–35 and 35–38 °C; S 2–19 and 19–40; P = 0 or 0.5–500 bar; `kf = "x"`, `b = "u74"` (648 rows). The `tomasetti2023_seacarb` set (m10, kf dg, b l10, total scale, P = 0; 12 rows). The exact switch limits, plus points just outside them (42 rows) |
| native_constants | 2178 | `carbfull()` species ratios (as for constants) | `k1k2` x / m10 / w14 × the three scales × T {0, 1.5, 2, 9.5, 10, 20, 33, 33.5, 35, 35.5, 38} °C × S {2, 5, 9.5, 10, 15, 18.5, 19, 25, 35, 40, 41} × P {0, 50 bar}; `kf = "x"`. Kn, Khs and K2si are omitted (other options) |

**Method.** Each fixture row holds two seacarb results for the same inputs. `asis` is stock seacarb. `harm` is
seacarb harmonized to the engine's conventions: in its own R session, the generator edits exactly the constant or
expression responsible for each documented difference in seacarb's code, and stops if an edit does not match the
expected number of places. In the two native fixtures only the general causes are switched
(`boron_u74 boron_l10 total_fluoride total_calcium fugacity_xco2 gas_constant`). The `"x"` switching and the
m10/w14 fit selection stay as seacarb has them. Those rows also record which formulation seacarb itself used
(`k1k2_seacarb`, `kf_seacarb`, read from the `method` attributes of `K1()` and `Kf()`). The test then checks five
things:

1. **Engine vs harmonized seacarb**, with numerical tolerances only: constants relative 1e-12; pH 1e-12; species and
   Ω relative 1e-11; buffer factors relative 1e-11; `errors()` within 1e-7 × total uncertainty + 1e-6 × component.
2. **Engine vs stock seacarb.** For each row and quantity, |engine − stock| ≤ |stock − harmonized| + the numerical
   tolerance. The first term is the combined effect of the documented causes, computed by seacarb itself.
3. **Attribution.** Every cause that changes a row when switched alone must be documented as applying to that row
   (for example, the Khoo cause only on `ks = "k"` rows). This rules out an undocumented difference hiding behind a
   documented one.
4. **No patching at all.** Where only the salinity-derived totals and the fugacity convention differ (P = 0; 454
   `carb()` rows and 535 constant rows), the engine reproduces *stock* seacarb to round-off: |ΔpH| ≤ 6e-14,
   ≤ 4.5e-13 relative, constants ≤ 1.1e-13. It is given seacarb's own total boron, fluoride and calcium through its
   `totalBorate`, `totalFluoride` and `totalCalcium` inputs, and seacarb's fugacity factor for pCO2.
5. **Closed-form checks** of the causes from seacarb's own output: atomic weights, boron coefficients, the Khoo
   factor, the (1 − xCO2)² fugacity term, and the Patm dependence of K0 and of the fugacity factor.

For the native fixtures, the test also checks that the engine's `resolveOptions()` picks the same formulation as
seacarb's `K1()` and `Kf()` on every row, including the switch limits themselves. Checks 1–4 apply with only the
general causes allowed.

### Results: maximum differences

| Quantity (rows) | Measure | Engine vs harmonized seacarb | Engine vs stock seacarb | Cause of the stock-seacarb maximum |
|---|---|---|---|---|
| K0 (2295) | relative | 1.1e-14 | 1.1e-14 | identical (Weiss 1974) |
| K1 / K2 | relative | 6.6e-14 | 0.12 / 0.26 | Millero (2010) free-scale fit (`k1k2 = "m10"`, `pHscale = "F"`, P = 0) |
| KB, KW, KP1–3, KSi | relative | 1.1e-13 | 1.3e-2 | Khoo KSO4 not converted to mol/kg-SW (free-scale constants) |
| KSO4 (free) | relative | 1.2e-15 | 4.0e-2 | Khoo KSO4 (factor 1 − 0.001005 S) |
| KF (free) | relative | 8.2e-16 | 2.4e-7 | gas constant (500 bar) |
| KNH4 | relative | 8.0e-16 | 7.6e-2 | Yao & Millero (1995) vs Clegg & Whitfield (1995) |
| KH2S | relative | 4.3e-14 | 0.11 | KH2S pressure coefficients (500 bar) |
| Ksp calcite, aragonite | relative | 2.4e-15 | 1.1e-6 | gas constant (500 bar) |
| total boron | relative | 1.3e-16 | 4.4e-2 | `b = "k18"` coefficients (`u74` 2.95e-5, `l10` 1.79e-4) |
| total fluoride / sulfate / calcium | relative | ≤ 3.1e-16 | 2.1e-5 / 2e-16 / 2.2451e-4 | atomic weights of F and Ca |
| pH (1164) | absolute | 8.0e-14 | 0.036 | `m10`, free scale |
| CO2*, fCO2, pCO2 | relative | 1.3e-13 | 8.1e-2 | `m10`, free scale |
| HCO3, DIC, TA | relative | 4.0e-14 | 6.5e-2 | `m10`, free scale |
| CO3, Ω aragonite, Ω calcite | relative | 5.4e-13 | 0.23 | `m10`, free scale |
| `buffesm()` γ, β, ω (DIC, Alk), Revelle (216) | relative | 5.2e-14 | 2.9e-2 | `k18` + `sb21` + KH2S + gas "potential" (429 bar) |
| `buffer()` ΦD, βD, ΦH | relative | 4.8e-14 | 3.0e-2 | same row |
| ψ (`buffer()`, `psi()`) | relative | 2.1e-14 | 7.0e-3 | gas "potential" at 450 bar (+ KNH4, KH2S) |
| `errors()` single components (3456) | fraction of total u | 5.7e-9 | 1.7e-2 | `m10` total-scale fit (through the state) |
| `errors()` total u (288) | fraction of total u | 4.6e-9 | 2.0e-2 | `m10` total-scale fit |
| `pHconv()` (240) | absolute pH | 1.8e-15 | 4.4e-3 | Khoo KSO4 (free ↔ total) |
| xCO2 → pCO2 (120) | relative | 1.5e-16 | 1.0e-4 | vapour pressure (`"d2007"` vs Weiss & Price 1980) |

The engine agrees with harmonized seacarb at round-off for every quantity (|ΔpH| ≤ 8e-14, ≤ 5.4e-13 relative), so
the causes below are the whole difference from stock seacarb. No undocumented difference and no engine error was
found. The large stock-seacarb maxima all come from option choices.

Some rows have only the general causes active: `b = "u74"`, `ks = "d"`, and none of the option-specific causes in the
table below (any K1K2 option except `m10`/`w14` on the total or free scale at P = 0 and `sb21` away from its total
scale). In those rows (394 at P = 0, 414 at P > 0), stock seacarb and the engine differ by:

- |ΔpH| ≤ 9.0e-6;
- ≤ 2.3e-5 relative in CO2*, fCO2, pCO2, HCO3, CO3, DIC and TA;
- ≤ 2.4e-4 relative in Ω (mostly the calcium atomic weight);
- ≤ 1.6e-5 in buffer factors and ≤ 5.3e-6 in ψ.

All of these are far below measurement uncertainty (Orr et al. 2018).

### Results: the seacarb options (`seacarb_auto`, `millero2010_seacarb`, `waters2014_seacarb`, KF `seacarb_auto`)

The engine resolves `"x"` exactly as seacarb 3.4.3 does on all 2880 native rows. The rows include the inclusive
limits and points just outside them:

- **`k1k2 = "x"`:** Lueker et al. (2000) when T ≤ 35 °C, T ≥ 2 °C, S ≥ 19 and S ≤ 43; Waters et al. (2014) `"w14"`
  otherwise.
- **`kf = "x"`:** Perez & Fraga (1987) when T ≤ 33 °C, T ≥ 10 °C, S ≥ 10 and S ≤ 40; Dickson & Riley (1979)
  otherwise.

**Which fit seacarb uses for `"m10"` and `"w14"`:**

- On the seawater scale, or when P > 0: the seawater-scale fit.
- At P = 0 on the total or free scale: the fit published on that scale.
- On the NBS scale, which seacarb does not offer: the engine uses the seawater-scale fit.

| Quantity (rows) | Measure | Engine vs seacarb, general causes harmonized | Engine vs stock seacarb, `b = "u74"` rows | Engine vs stock seacarb, `b = "l10"` rows (`tomasetti2023_seacarb`) |
|---|---|---|---|---|
| K1, K2 (2178) | relative | 6.6e-14 | 5.8e-7 (F atomic weight in the scale conversions; gas constant at 50 bar) | — |
| other constants, KSO4, KF (2178) | relative | ≤ 1.1e-13 | ≤ 6.0e-7 (same causes) | — |
| TB / TF / Ca (2178) | relative | ≤ 2.4e-16 | 3.0e-5 / 2.1e-5 / 2.2e-4 | — |
| pH (702) | absolute | 3.9e-14 | 9.1e-6 | 2.9e-5 |
| CO2*, fCO2, pCO2 | relative | 1.1e-13 | 2.2e-5 | 7.6e-5 |
| HCO3, DIC, TA | relative | 8.0e-14 | 1.9e-5 | 2.5e-5 |
| CO3 | relative | 3.7e-13 | 2.0e-5 | 5.8e-5 |
| Ω aragonite, calcite | relative | 3.7e-13 | 2.5e-4 (mostly the Ca atomic weight) | 2.8e-4 |

At P = 0 the engine reproduces **stock** seacarb to round-off through its public API alone. That covers 1089
constant rows and 378 `carb()` rows with every input pair. The engine is given seacarb's own TB, TF and Ca as
overrides, and seacarb's fugacity factor.

Examples (TA and DIC in µmol/kg, P = 0; seacarb's Ω is higher by its Ca atomic weight):

| Water | Stock seacarb | Engine |
|---|---|---|
| T 20 °C, S 10, TA 1500, DIC 1450, seacarb defaults | `carb(15, …)`: pH_T 7.9605, pCO2 453.2 µatm, ΩAr 0.8651 | `seacarb_default`: 7.9605, 453.2, 0.8649. `lueker_pf_fixed` (the previous default): 7.9507, 469.7, 0.8799 |
| T 20 °C, S 25, TA 2100, DIC 1950, `k1k2 = "m10"`, `kf = "dg"`, `b = "l10"` | pH_T 7.9617, pCO2 494.9, ΩAr 1.9083 | `tomasetti2023_seacarb`: 7.9617, 494.9, 1.9078. `tomasetti2023` (CO2SYS-style): 7.9631, 502.2, 1.9096 |

### Causes of the differences from stock seacarb

The engine column is the CO2SYS / PyCO2SYS 1.8.3.4 convention required by `docs/ARCHITECTURE.md`. "Largest effect"
is the effect of that cause alone, as measured over the fixtures by seacarb (`seacarb_causes.csv`). The general
causes are the first six rows: the boron rows for `u74` and `l10`, total fluoride, total calcium, fugacity factor
and gas constant. They also apply to the seacarb options. The m10/w14 fit row concerns only the CO2SYS-convention
options `millero2010` and `waters2014`: `millero2010_seacarb`, `waters2014_seacarb` and `seacarb_auto` reproduce
seacarb's choice.

| Cause | seacarb 3.4.3 | Engine | Rows affected | Largest effect |
|---|---|---|---|---|
| Total boron, `b = "u74"` | `bor()`: 0.1284 mg/kg × S / 10.811 | 0.0004157 S/35 mol/kg (Uppström 1974) | all `u74` | TB −2.95e-5 (seacarb lower); ΔpH 8.2e-6; pCO2 2.0e-5; CO3, Ω 1.8e-5 |
| Total boron, `b = "l10"` | 0.1336 mg/kg × S / 10.811 | 0.0004326 S/35 (Lee et al. 2010) | `l10` | TB −1.79e-4; ΔpH 4.7e-5; pCO2 1.2e-4; CO3, Ω 9.8e-5 |
| Total boron, `b = "k18"` | (11.405 S + 11.869) µmol/kg | (10.838 S + 13.821) µmol/kg, as published by Kuliński et al. (2018, Mar. Chem. 204:11–19) | `k18` | seacarb TB higher by 1.3 % (S 5) to 4.6 % (S 40); ΔpH 9.9e-3; pCO2 2.5 %; CO3, Ω 2.1 % |
| Total fluoride | 6.7e-5 Cl / 18.9984 | 6.7e-5 Cl / 18.998 (Riley 1965, as in CO2SYS) | all | TF ratio 18.9984/18.998 exactly; ΔpH 2.3e-7; others ≤ 1.0e-6 |
| Total calcium | (0.02128 / 40.078) S/1.80655 (IUPAC atomic weight) | 0.02128 / 40.087 · S/1.80655 (Riley & Tongudai 1967, as in CO2SYS) | every Ω | Ω exactly 1 − 40.078/40.087 = 2.2451e-4 (seacarb higher) |
| Fugacity factor | keeps the (1 − x)² factor of the cross-virial term (Weiss 1974), x = fCO2, or the input pCO2, in atm | drops it (x ≪ 1) | all | pCO2 output ≤ 2.0e-5; when pCO2 is an input, fCO2 and all species ≤ 2.3e-5 and ΔpH ≤ 8.7e-6. Grows with pCO2 (≈ 4δx/RT: 1.5e-6 at 400 µatm) |
| Gas constant | R = 83.14472 cm³ bar K⁻¹ mol⁻¹ (CODATA 2006) in `Pcorrect()` (Millero 1995); 82.05736 cm³ atm K⁻¹ mol⁻¹ in the fugacity factor | 83.14462618 (CODATA 2018) | P > 0; fugacity everywhere | ΔpH 2.4e-7; species and Ω ≤ 1.1e-6 (Ksp 1.1e-6 at 500 bar); ≈ 3e-10 at P = 0 |
| Khoo et al. (1977) KSO4, molality | `Ks(ks = "k")`: 10^−pKS, not converted | × (1 − 0.001005 S), mol/kg-H2O → mol/kg-SW (as CO2SYS) | `ks = "k"` | seacarb KSO4 higher by 1/(1 − 0.001005 S) (+4.2 % at S 40); ΔpH 4.8e-3; pCO2 1.2 %; CO3, Ω 1.4 %; `pHconv()` free ↔ total 4.4e-3 |
| Khoo KSO4, ionic strength | 0.7227 × 27.57 S/(1000 − 1.0016 S) | 19.924 S/(1000 − 1.005 S) (DOE 1994) | `ks = "k"` | KSO4 5.4e-5; ΔpH 6e-6 |
| Millero (2010) / Waters et al. (2014) K1, K2 | at P = 0 on the total or free scale, the separately published total- or free-scale fits | `millero2010`, `waters2014`: seawater-scale fit converted with KSO4 and KF (as CO2SYS). `millero2010_seacarb`, `waters2014_seacarb`, `seacarb_auto`: as seacarb (no difference) | `m10`, `w14` (also `"x"` → `w14`) with P = 0 and scale T or F, compared with the CO2SYS-convention options | log10 K: `m10` T: K1 0.011, K2 0.0022; `m10` F: K1 0.049, K2 0.10; `w14` T 0.0027; `w14` F 0.019. `carb()`: `m10` T ΔpH 9.7e-3, pCO2 1.7 %, Ω 1.8 %; `m10` F 0.036, 8.1 %, 23 %; `w14` T 1.9e-3, 0.36 %, 0.53 %; `w14` F 0.011, 3.4 %, 4.8 % |
| Schockman & Byrne (2021) K1 | `w14` K1 with the `w14` fit selection (seawater fit if P > 0 or SWS scale, free fit on F) | WMW14 total-scale K1 always (PyCO2SYS option 17) | `sb21` with P > 0 or scale SWS/F | log10 K1 0.002 (0.006 on F); ΔpH 5.8e-3; pCO2 1.4 %; Ω 1.3 % |
| KNH4 | `Kn()`: Yao & Millero (1995), seawater scale | Clegg & Whitfield (1995), total scale (CO2SYS v3) | NH4t > 0 | KNH4 7.6 %; Revelle, γ 4.2e-4 and ψ 1.2e-4 at NH4t ≤ 30 µmol/kg |
| KH2S pressure correction | `Pcoeffs` (Millero 1995 Table 9): a0..b1 = −14.80, 0.0020, −0.400e-3, +2.89e-3, 0.054e-3 | Millero (1983): −11.07, −0.009, −0.000942, −2.89e-3, 0.054e-3 (CO2SYS notes that the 1995 values are for fresh water) | H2S at P > 0 | KH2S 11 % at 500 bar; Revelle, γ 1.9e-3 and ψ 3.2e-4 at HSt ≤ 30 µmol/kg |
| Second silicic-acid dissociation | `carbfull()`, `buffer()` and `buffesm()` add H2SiO4²⁻ (`K2si()`) when NH4t or HSt > 0 | first dissociation only (as CO2SYS) | those rows | 3.7e-6 in buffer factors, 1.4e-6 in ψ |
| gas = "potential" | `buffer()`, `buffesm()` and `psi()` always call `carb()` with its default: at P > 0 an input pCO2 is potential pCO2 | pCO2 at in-situ T and 1 atm ("standard") | pCO2 input with P > 0 | γ 1.9e-2, Revelle 1.2e-2, ψ 8.1e-3 (20–500 bar) |
| Buffer-factor derivative | `buffesm()` and `buffer()` take d([H+]F + [HSO4−] (+[HF]))/d ln[H+] ≈ [H+] on the T and SWS scales | exact derivative of every alkalinity term | buffers on the T or SWS scale | 2.3e-9 (γ, Revelle), 4.5e-10 (ψ); largest at low pH, where γDIC = DIC − Alkc²/S cancels |
| `errors()` derivative steps | each K perturbed by ±1e-3 × a fixed typical value (K0 0.034, K1 1.2e-6, K2 8.3e-10, Kb 2.1e-9, Kw 3.1e-14, Kspa 6.7e-7, Kspc 4.3e-7 mol/kg) | central differences with small steps | `errors()` | ≤ 9.6e-6 of the uncertainty (Ω), ≤ 1.2e-6 elsewhere |
| Vapour pressure (xCO2 ↔ pCO2) | `x2pCO2()`/`p2xCO2()` default `vapress(form = "d2007")` | Weiss & Price (1980) = `vapress(form = "wp1980")` | `atmosphericPCO2()` | ≤ 1.0e-4 in pCO2 (35 °C); 4.6e-5 at 25 °C, S 35 |

**Patm** causes no difference in the comparisons, which all use Patm = 1. In seacarb's `carb()`, Patm enters K0 through
the Weiss (1974) total-pressure term exp[(1 − P)·v̄/RT] with v̄ = 32.3 cm³/mol, and it enters the fugacity factor.
pH and CO2* do not change; at 25 °C, S 35, Patm = 0.95 lowers pCO2 by 2.3e-4 relative. The engine's `solve()` takes
both terms at 1 atm (the CO2SYS/PyCO2SYS convention) and uses Patm only in `atmosphericPCO2()`. The test checks
seacarb's Patm dependence against these closed forms.

### Notes for R users: seacarb 3.4.3 behaviour found while reading its code

- **Mixed `k1k2` vectors containing `"cw"` fail.** `K1()` and `K2()` compute `fH` and `pK2` on the `"cw"` subset and
  then index them with full-length logical vectors. For example,
  `carb(15, rep(2300e-6, 3), rep(2000e-6, 3), S = 20, T = 15, k1k2 = c("l", "cw", "m10"), kf = "dg")` stops with
  "missing value where TRUE/FALSE needed". Call `carb()` once per `k1k2` option.
- **pCO2 at depth is "potential" by default.** `carb()`'s default `gas = "potential"` treats an input pCO2 at P > 0
  as potential pCO2. `buffer()`, `buffesm()` and `psi()` cannot change this; `carb()` and `errors()` can.
- **`psi()` takes no `b`, `NH4t` or `HSt` arguments.** It always uses `b = "u74"` and no NH4+ or H2S. For other cases,
  use `-buffer(...)$PiC / buffer(...)$PiD`.
- **`carbfull()`'s `HSO4`/`SO4` columns are not the values in its alkalinity.** They use [H+] on the working scale
  with the free-scale KS, whereas its alkalinity uses free [H+]. The `HSO4` column is therefore (1 + ST/KS) ≈ 1.28×
  the HSO4 in its TA on the total scale (1.31× on the seawater scale).
- **The default options change with T and S.** `k1k2 = "x"` becomes `"w14"` outside T 2–35 °C or S 19–43, which is
  common in estuaries. `kf = "x"` becomes `"dg"` outside T 10–33 °C or S 10–40. The engine's `seacarb_auto` options
  follow this switching, and each solved state's warnings name the formulation in use. The constants therefore
  change in a step when T or S crosses a limit, as they do in seacarb. This matters, for example, for a seasonal
  box-model run that crosses S = 19.
- **`k1k2 = "m10"` on the free scale (P = 0)** uses Millero (2010)'s free-scale fit. It differs from his
  seawater-scale fit converted to the free scale by up to 0.10 in log10 K2 (Ω up to 23 %). `"w14"` (Waters et al.
  2014) provides the corrected fits. In seacarb's `K2()`, the S² coefficient of that free-scale pK2 fit (−3.688e-4)
  is the same number as in the seawater-scale fit; `millero2010_seacarb` reproduces it as coded.
- **`b = "k18"`** does not use the published Kuliński et al. (2018) relationship (see the table above).

### Engine choices that differ from seacarb (to keep or revisit)

- **Calcium and fluoride.** On every point in the causes table the engine follows CO2SYS/PyCO2SYS, as
  `docs/ARCHITECTURE.md` requires. seacarb's Ca and F atomic weights (40.078, 18.9984) are the IUPAC values;
  CO2SYS's Ca value of 40.087 is a legacy number, so seacarb's Ω is 0.022 % higher.
- **The `seacarb_default` preset (the application default)** reproduces seacarb's defaults (`k1k2 = "x"`,
  `kf = "x"`) at every T and S, within the general causes (see the results above).
  - Before this change, the preset was the fixed Lueker (2000) and Perez & Fraga (1987) set; that set is kept as
    `lueker_pf_fixed`. It equals seacarb's defaults only for T 10–33 °C and S 19–40 (K1, K2 alone: T 2–35 °C and
    S 19–43). Its `validityWarnings()` flag the Lueker range.
  - The PyCO2SYS-style `waters2014` with the matching KF is close to seacarb's switch in the brackish example above
    (pH_T 7.9605, pCO2 453.2 µatm), but it is not identical in general. At P = 0 on the total or free scale, seacarb's
    `"w14"` evaluates separately published fits (causes table: up to 1.9e-3 pH on the total scale and 0.011 on the
    free scale). The KF choice also matters: with Dickson & Riley instead of Perez & Fraga, the same water gives
    pH_T 7.9613.
- **Millero (2010) on the total scale.** The presets `estuarine_millero2010` and `tomasetti2023` follow CO2SYS (the
  seawater fit converted). Tomasetti et al. (2023) Table 5 reproduces with this implementation
  (docs/SCIENCE_SYNTHESIS.md, E1). The preset `tomasetti2023_seacarb` (`millero2010_seacarb`) reproduces seacarb's
  `m10` instead (H27; example in the results above). The two presets coincide at P > 0.

### Reproducing

```
"C:/Program Files/R/R-4.5.0/bin/Rscript.exe" validation/seacarb_reference.R
npx vitest run tests/engine.seacarb.test.ts --silent=false   # writes validation/report_seacarb.json
```

## Published-value targets

The validation targets of `docs/SCIENCE_SYNTHESIS.md` section E: numbers printed in the papers (tables, worked
examples, figures) or reproduced by the extractions, which the simulator must reproduce.

- `src/validation/engineTargets.ts` (`ENGINE_TARGETS`, 27 targets): the engine, the process lab and the box model.
  `src/validation/reefTargets.ts` (`REEF_TARGETS`, 18 targets): the reef model and its accounting (written separately;
  E4 allometric calcification and live-shell stock through the reef model, E16, E18–E21 and reef-model checks).
- `tests/targets.test.ts` runs both lists and writes `validation/report_targets.json` (every check of every target,
  and the pass/fail state of every test of the file, `tests`) after every complete run of the file, as for the
  PyCO2SYS reports; a run filtered by test name leaves the report in place. The Validation tab runs the same targets
  live in a Web Worker.
- Every check holds the expected value, the computed value, the tolerance (absolute or relative), the unit and a note
  that names where the expected value comes from and gives the other reference.

**Pass rules.** Status R (reproduced) and P (published, constants unstated) must pass every check. Status X
(cross-check or diagnostic) is "not a pass/fail target" (synthesis E): it must run and give finite values, and checks
outside tolerance are reported, not failures. Tolerance boundaries are inclusive, with a 1e-9 relative allowance for
binary round-off (for example 3.42 − 2 × 1.82 against −0.21 ± 0.01).

**Where the expected values come from.**

- Published values ([P] printed, [F] read from a figure, [R] raw data archived by the authors, such as Fodrie's Dryad
  workbook) are used as printed, with the synthesis tolerance. Where a value is printed with fewer digits than that
  tolerance, the tolerance is half its last digit (8.03 cannot be checked to ±0.001); the note says so.
- Values that the synthesis computed with seacarb ([C]) or an extractor derived ([D]) are replaced by a PyCO2SYS
  1.8.3.4 recomputation with the same constants, as the synthesis requires before [C] values are frozen.
  `validation/pyco2sys_extra.py` writes them to `validation/fixtures/pyco2sys_extra_targets.json`; the note keeps
  the synthesis value. Exceptions: seacarb's native total-scale Millero (2010) fit, which PyCO2SYS does not have
  (E11b, H27, expected = synthesis/seacarb value), and E1c, which cross-checks the synthesis' own derived columns.
- "seacarb defaults" at the targets' T and S (15 °C/S 35, 12.53 °C/S 35.03, 25 °C/S 29, 25.9 °C/S 29) resolve to
  Lueker et al. (2000), Perez & Fraga (1987) KF, Dickson (1990) KSO4 and Uppström (1974) boron, which PyCO2SYS has
  (`opt_k_carbonic` 10, `opt_k_fluoride` 2). "CO2SYS-style Millero (2010)" is `opt_k_carbonic` 14.

### The engine, process-lab and box-model targets

| ID | What | Module | Status | Checks | Expected from |
|---|---|---|---|---|---|
| E1 | Tomasetti et al. (2023) Table 5: pH_T, pCO2, CO3²⁻, Ω_cal of 27 samples (preset "As Tomasetti et al. (2023), CO2SYS-style"), plus a check that the PyCO2SYS fixture inputs equal `src/data/tomasetti2023.ts` | engine | R | 109 | printed table |
| E1b | Table 5 summaries: Ω_cal < 1 in 4 samples, Ω_ar < 1 in 12, Ω_ar ranges per site, 7/27 06:15 Ω_ar, pH_NBS − pH_T range and mean, Revelle range, ψ in-situ range | engine | R | 18 | T23 p.14, team critique (ψ range: PyCO2SYS) |
| E1c | The synthesis' derived Table 5 columns (Ω_ar, Revelle factor, ψ in situ) | engine | X | 81 | synthesis [D] |
| E2 | Table 5 with 20 µmol/kg silicate and 2 µmol/kg phosphate: mean ΔpH_T and ΔΩ_cal | engine | R | 2 | team critique |
| E3 | SC water minus 41.15 µmol/kg CaCO3 (process "CaCO3 precipitation"), then +45.21 µmol/kg C-only respiration, lands on SR1 | processes | R | 10 | PyCO2SYS (synthesis [D]/[C]) and SR1's printed TA, DIC |
| E5 | Pernet et al. (2025) Table A1: five states, calcification and dissolution of 100 µmol/kg, re-equilibration with 397 µatm (process lab `equilibrate`), ψ = 0.71, uptake 70 | processes | R | 27 | printed |
| E6 | Pernet et al. (2025): speciation at pH_T 8.1; 280 → 420 µatm at TA 2300 | engine | R | 8 | printed |
| E7 | Hooper et al. (2025) Table 1: L4 inflow and the 90 % DOCCS outflow (the "pCO2" column compared with fCO2) | engine | R | 8 | printed |
| E8 | Hooper et al. (2025) Table 2: mixing (process lab `mixWaters`), TA unchanged, deficit × mass conserved | processes | R | 15 | printed |
| E9 | Hooper et al. (2025) Fig. 4: peak Ω and CO3²⁻ along the dilution line, values at DF 9.9, threshold DFs | processes | R | 16 | figure-read; thresholds PyCO2SYS |
| E10 | Halloran et al. (2025) Fig. 2 with the L4 stand-in: NaOH addition and DIC removal to pH 9.5, then re-equilibration | processes | R | 16 | figure-read; amounts PyCO2SYS |
| E11 | Zeebe (2012) worked examples V2–V7, Lueker (2000) | engine | R | 11 | printed |
| E11b | Same with seacarb's native Millero (2010) fit (the variant behind the synthesis' "Millero 2010" [C] values) | engine | R | 11 | printed |
| E11c | Same with the CO2SYS-style Millero (2010) | engine | R | 11 | printed |
| E11x | Zeebe's "ppmv" read as dry-air xCO2 instead of pCO2 | engine | X | 6 | printed |
| E12 | Zeebe V8: closed-system Δ[CO2*] per mol CaCO3 (process "CaCO3 precipitation"), borate-free value, ψ at the same state | processes | R | 4 | printed (≈ 0.03); others PyCO2SYS |
| E13 | β, s, ψ, RF at four waters; finite-difference checks: finite-step ψ (n → 0, re-solved at constant pCO2) = 2β − 1, s against the central difference 2/(DIC(TA + 1) − DIC(TA − 1)) at constant pCO2 (relative 1e-4), ψ(100 µmol/kg) ≥ ψ. ψ = 2β − 1 = 2/s − 1 are definitions, not checked against each other (deviation 10) | engine | R | 23 | PyCO2SYS (synthesis [C]); finite differences |
| H27 | Native 'm10' minus CO2SYS-style over Table 5 (ΔpH, ΔpCO2, ΔΩ ranges) and β, s, ψ of the SC-mean water with the native fit | engine | R | 9 | synthesis / critique (seacarb) |
| E14 | Egleston et al. (2010) factors and Revelle factor at four waters | engine | X | 28 | PyCO2SYS (synthesis [C], seacarb `buffesm`) |
| E15 | Team critique sensitivity runs (ΔpH for four TA/DIC vectors at pH 7.4/7.8/8.1; pH and Ω at given pCO2 or pH; NBS ↔ total) | engine | R | 27 | printed (critique) |
| E17 | Process-lab algebra: Marin and Moore forms of calcification from the species table, metabolic-C route, Redfield +17/−15, organic N chain = 0, sulfate reduction + reoxidation = aerobic, OH⁻, DOCCS, mixing | processes | R | 21 | exact algebra |
| E22 | Air–sea flux units: the process-lab flux function on a water whose T and S are solved so that K0 = 0.03 and ρ = 1025 exactly; 7.38 (SI) vs 7.20 (conventional), into the water | processes | R | 6 | synthesis B1 (exact) |
| E23 | Sharifian et al. (2022) cases 1–4 (process "base-assisted carbonate precipitation"): base-only ΔTA and uptake, release with the acid returned | processes | R | 13 | synthesis [D] |
| E24 | Linear CO2 equilibration time constants (process lab `equilibrationTimescale`), critique slow-down factors | processes | X | 17 | PyCO2SYS (synthesis [C]); critique factors printed |
| E24b | Box model: e-folding time of a 0.5 µmol/kg DIC excess in a closed 2 m box at k = 2 cm/h, against the linear τ; flux direction | box | X | 9 | PyCO2SYS linear τ |
| E25 | Minor-Point finite steps (registry vectors P1, P3, P4) at the SC mean and 420 µatm | processes | X | 7 | PyCO2SYS (synthesis [C]) |
| E26 | Chen et al. (2025) initial water; flux direction; computed pH_NBS − measured pH (data-quality flag) | engine | X | 6 | PyCO2SYS (synthesis [C]) |

E4, E16 and E18–E21 are in `REEF_TARGETS`. Each engine target also lists its constant set and its missing or assumed
inputs (`ENGINE_TARGET_INFO`, shown as flags in the Validation tab), e.g. "KF not stated by Tomasetti et al.: Dickson &
Riley (1979) assumed".

### The reef-model targets

| Target | What is checked | Module | Status | Checks | Reference |
|---|---|---|---|---|---|
| E4 | Allometric calcification and live-shell stock through the reef model (allometry input, M = 0.0007·H^2.4, CaCO₃ = 0.95·ΔM): per-oyster growth from the Fig. 1 heights (SR1, SR2) and the first QR year, the QR areal rate, live-shell stocks at the Table 1 heights, dM/dH from a 0.001 mm growth step | reef | R | 9 | CRIT G8-17, G3-1, G8-27; ext:critique M4 |
| E16a–e, g, i | Critique reconciliation: TA drawdown rate, residence time needed, ΔTA at realistic currents, slack-water residence, tidal-prism current; OLS/RMA/inverse-OLS slopes of the 18 Tomasetti pairs, two-vector decomposition, single-point deletions; salinity correction | reef | R | 3 + 4 + 2 + 2 + 1 + 12 + 2 = 26 | CRIT G4-1, G5a-1 to G5a-5; ext:critique E4, E7–E9, E14 |
| E18 | Fodrie et al. (2017) bookkeeping: F per setting (means of the Dryad per-reef values against the printed 7.1, −1.0, −1.3) and per reef (SF4, SF7, SM6 against the F column of the authors' Dryad workbook, ±0.0001), disturbance scenario, break-even dissolution 0.445/0.485/0.398 (±0.001), shell-to-C factors (the cores' 0.11 basis from the workbook; the stoichiometric 0.114), t-CIs of the setting means, ψ sweep | reef | R | 25 | FOD p.3, p.5–6; Dryad doi:10.5061/dryad.7nd95; ext:reef_carbon A3b, A3c, A6 |
| E19 | Waldbusser et al. (2013) Chesapeake TA budget: closure, calcification shares (to half the last printed digit), TA regeneration (also with the model's k_diss as a fraction of the standing stock), sea-level method, allometry, shell decay constants (the −ln(1 − f) cohort conversion is shown, not used) | reef | R | 14 | WAL p.898–899; ext:reef_carbon B3c, B6 |
| E20 | Chen et al. (2025) mesocosm ledger: CIM_F ratios, TA drop implied by shell growth, implied control CIM, break-even burial with computed ψ | reef | R | 24 | CHEN p.5 Table 1; ext:bivalve_debate C3, C6, C7 |
| E21 | Moore et al. (2023) conversions (gross stored carbon) | reef | R | 9 | MOO p.7, p.9, p.11 |
| REEF-PSI | ψ_m equals the engine's ψ at the equilibration state: T_eq and DIC_eq re-solved independently each month (lag 45 d), ψ = 2β − 1 against the engine's full-solve ψ there | reef | R | 36 | REEF_MODEL.md §4, §9 |
| REEF-NETPSI | f_cf = 1, f_resp = 0, aerobic only ⇒ committed = −ψ·G_net (incremental: the counterfactual dissolution of imported cultch counts) | reef | R | 1 | REEF_MODEL.md §9 |
| REEF-LEDGER | Carbon and explicit-conservative TA closure of the incremental ledger; terms = reef box − control box. L3 + L5 + Lheld = L4 and L5b + L6 = L5 are bookkeeping identities (true by construction), listed for completeness, with the closed box without gas transfer (everything held, nothing realised or exported) | reef | R | 17 | REEF_MODEL.md §9; synthesis B6 |
| REEF-FODRIE | Core ledger reproduces Fodrie's F under his assumptions (f_diss = 1, f_cf,shell = 0, f_cf = 0, permanence 1, ψ 0.6); at f_diss = 1 the shell turnover behind the net change (L_core) drops out with computed ψ | reef | R | 4 | FOD p.3; REEF_MODEL.md §2 |
| REEF-BOX | Linear ledger vs the Module 3 box model (small perturbation, year 2 of a 2-year run) | reef | R | 3 | REEF_MODEL.md §4, §9 |
| REEF-MC | Reproducible Monte Carlo (same seed, identical outputs; no draw fails) | reef | R | 2 | REEF_MODEL.md §6, §9 |

### Results

Run of 2026-12-02 (`validation/report_targets.json`): 45 targets (27 engine/process/box with 519 checks, 18 reef with
170, E4 included), 689 checks, 688 inside tolerance, 0 outside in R or P targets; all 50 tests of the file passed. By
status: R 38 targets with 535 checks (engine 11 with 237, process lab 9 with 128, reef 18 with 170), all inside; P
none; X 7 targets with 154 checks (engine 4 with 121, process lab 2 with 24, box model 1 with 9). The one check outside
is the diagnostic E11x V2: reading Zeebe's 280 "ppmv" as dry-air xCO2 gives xCO2 = 285.05 for his V2 water against
280 ± 5, while the pCO2 reading gives 280.34 (E11). Zeebe's values are therefore pCO2 (µatm); his other examples are
reproduced under either reading.

Checks that pass within 3 % of their tolerance edge, all because the reference value is rounded or read from a figure:
E1b Ω_ar minimum of SC (0.5151 vs printed 0.52), E1c Revelle factor SR1 8/20 (14.535 vs [D] 14.54), E10 DOCCS HCO3⁻
ratio at release (0.1891 vs figure 0.197, ±4 %), E15 pH_T at pCO2 3500 µatm (7.1650 vs printed 7.16; the critique
also prints 7.165), E23 case 3 base-only ΔTA (−0.50 from the printed x, p vs −0.51) and E24 B at 2000 µatm (2.037 vs
the critique's 2.1, ±3 %).

### Synthesis values re-run in PyCO2SYS

The synthesis flags its [C] values as not yet checked in PyCO2SYS. PyCO2SYS 1.8.3.4 reproduces them to the printed
digit, except:

| Target | Synthesis | PyCO2SYS / engine | Explanation |
|---|---|---|---|
| E9 DF at which CO3²⁻ comes within 10 % of ambient | ≈ 73 [D] | 71.26 | From an extractor's minimal solver (ext:cdr_mrv D2). Near DF 71 the CO3²⁻ excess over ambient (16.4 µmol/kg) shrinks by only ~1.4 % per unit of DF, so a 0.2 % difference in CO3²⁻ (0.39 µmol/kg) moves this DF from 71.3 to 73. The PyCO2SYS value is used. |
| E11 "Millero 2010" V2: pCO2 / pH_T / CO3²⁻ | 278.6 / 8.174 / 198.3 [C] | 278.58 / 8.1737 / 198.29 with seacarb's native 'm10'; 283.77 / 8.1741 / 198.40 CO2SYS-style | The synthesis used seacarb's native total-scale fit (H27). Both variants reproduce Zeebe's printed values within tolerance (E11b, E11c). |
| E5 ψ for the 100 µmol/kg step | 0.714 (finite) [C] | 0.7140 at the initial water's own pCO2 (397.32 µatm); 0.7153 re-equilibrating to exactly 397 µatm | Pernet's 0.71 comes from DIC printed to 1 µmol/kg; both round to 0.71. ψ is defined with pCO2 held at its initial value, which the target uses. |
| E12 borate-free Δ[CO2*] | "near 0.044" [D] | 0.0429 | Inside the ±0.003 tolerance. |
| E1c Ω_ar, ψ in situ | e.g. 2.662 (SC 7/26), ψ per row | 2.6608 | The [D] columns come from seacarb (Ca atomic weight +2.25e-4, `b = "l10"` boron rounding up to +1e-4 in Ω; `psi()` with Uppström boron, ≤ 0.001 in ψ). Within these documented differences. |

Recomputed values used as expected values (PyCO2SYS; synthesis in brackets): E2 mean ΔpH −0.00714 (−0.0071), ΔΩ
−0.0306 (−0.031); E3 7.7208 / 894.86 / 2.2965 (7.721 / 894.8 / 2.30) and at SR1 7.5832 / 1264.44 / 1.7089; E9 DFs
1.9404 / 5.9762 / 0.18199 / 1.3703 (1.94 / 5.97 / 0.182 / 1.370); E10 ΔTA 1610.2, DIC × 1.6373, uptake 1335.6
(0.8295 per TA), DOCCS 957.8 removed (45.70 %); E12 TA 2300.66, ψ 0.6311; E13 β 0.8539 / s 1.1711 / ψ 0.7078 (Pernet),
β 0.8510 / ψ 0.7020 / RF 11.356 (L4), β 0.8378 / s 1.1936 / ψ 0.6757 (SC mean at 420 µatm), s 1.2219 / ψ 0.6368
(Zeebe Fig. 1); E24 B 15.076 / 4.448 / 2.037, τ 62.82 / 18.53 / 8.488 d at k = 2 cm/h; E25 519.05 µatm and −33.96,
384.46 and 14.94, 378.80 and 17.34; E26 8.0381 / 8.1824 / 518.89 µatm / 5.885.

### Deviations from the synthesis tolerances and definitions

1. Printed values with fewer digits than the stated tolerance are checked to half their last digit (E5, E6, E9, E15,
   outflow "pCO2" of E7, E23 inputs).
2. E9: pH read from a figure is checked to ±0.02 (the synthesis' ±2 % would be ±0.17 in pH).
3. E11: for V6 and V7 (pH–pCO2 input pair) the synthesis asks for a looser tolerance without giving one: 4 % in Ω,
   from ln 10 · √(0.0075² + 0.015²) = 3.9 % (Orr et al. 2018 pK1, pK2 uncertainties). The "about 20 % above" Ω ratio
   is checked to ±0.02.
4. E3: Ω is evaluated with calcium from salinity, as the source did; with the 41.15 µmol/kg Ca removed by
   calcification tracked (as the process lab does) Ω_cal is 2.286, outside the ±0.01 of 2.30. The note gives both.
5. E5: ψ re-equilibrates to the initial water's own pCO2 (its definition; see the table above).
6. E23: computed from the printed x and p (0.01 mM). The synthesis derived cases 2 and 3 from unrounded values; they
   differ by exactly one unit of the last digit, inside the inclusive ±0.01.
7. E22: instead of checking the arithmetic of the formula, T and S are solved so that the engine's K0 is 0.03 and the
   EOS-80 density 1025 exactly, and the process-lab flux function is run on that water.
8. E24b is not in the synthesis list: it checks the box model (Module 3) against the linear time constant of E24. The
   box e-folding time is 0.12–0.16 % shorter than the linear τ, the expected effect of a finite 0.5 µmol/kg excess.
9. E25 applies the registry vectors exactly (net ΔTA −93.0893 and −108.2415 instead of the rounded −93.09 and
   −108.24); the PyCO2SYS recomputation uses the same vectors.
10. E13: the synthesis lists ψ = 2β − 1 = 2/s − 1 within 0.001 as an identity. The engine computes β = 1/s and
    ψ = 2/s − 1 from the closed-form s (`src/engine/buffers.ts`), so comparing ψ with 2/s − 1 could not fail. That
    check is replaced by an independent one: s against the central difference 2/(DIC(TA + 1) − DIC(TA − 1)), with DIC
    re-solved at constant pCO2 (relative 1e-4; observed ≤ 2.2e-9). Together with the finite-step ψ = 2β − 1 check and
    the PyCO2SYS values of β, s and ψ, this tests all three quantities.
11. E18: the inputs are the exact per-reef values of Fodrie's Dryad workbook (no longer Fig. 3b readings), so the
    per-reef F is checked against the workbook's own F column to ±0.0001 (stocks are stored to 0.0001 Mg C ha⁻¹) and the
    ψ-sweep values of synthesis D2 (two decimals) to half their last digit, ±0.005, instead of the synthesis' ±0.05. The
    setting means keep ±0.05 against the printed 7.1, −1.0 and −1.3 (half their last digit).

### Reproducing

```
validation/.venv/Scripts/python.exe validation/pyco2sys_extra.py   # PyCO2SYS recomputation of the targets
npx vitest run tests/targets.test.ts                               # writes validation/report_targets.json
```
