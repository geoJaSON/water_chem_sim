# Engine review: `src/engine` (carbonate-system engine)

> **Status (2026-12-02, after the fix pass):** D1–D7, N1 and N2 are resolved, each with a regression test in
> `tests/engine.review.test.ts`. Not done: the optional user-supplied fH (D1), and validity ranges for Waters &
> Millero (2013) KSO₄ and Dickson & Riley (1979) KF (D6), for which no published range was found; `validity.ts` says
> so. The KW, phosphate, silicate and KH₂S ranges (T 0–45 °C, S 0–45) follow seacarb 3.4.3's own range warnings.
> The default constant set is now seacarb's switching defaults (`seacarb_auto`), which also resolves the S < 19
> mismatch with the team's R workflow described below.

Adversarial, read-only review of the CO2SYS-equivalent engine, 2026-12-02. No project file was changed apart from this
report. All probes ran from scratch scripts outside the project: the engine was bundled to a scratch ESM file with the
project's own `rolldown` and compared against PyCO2SYS 1.8.3.4 (`validation/.venv`, used as a black-box oracle) and,
where the question was about the team's R workflow, seacarb 3.4.3 (R 4.5.0).

## Verdict

The numerical core is accurate. Equilibrium constants, pH-scale conversions, pressure corrections, the alkalinity
equation, every input pair, output conditions, buffer factors, ψ and the uncertainty-propagation logic all reproduce
PyCO2SYS 1.8.3.4 well outside the fixture ranges. Agreement is typically ≤ 1e-12 relative and always ≤ 1e-9. The
exceptions are CO₂* at pH > 10, which agrees to ≤ 3e-8 because of round-off in PyCO2SYS itself, and relative errors
at TA = 0, which are meaningless. The solver converged everywhere it was
tried. I found **no wrong coefficient, sign, scale conversion or ordering error**.

The confirmed defects are at the edges of the engine:

- warnings that are missing where results depend on an empirical coefficient used outside the range it was fitted for
  (the NBS activity coefficient fH);
- a default preset that says it matches the team's seacarb workflow but does not, in low-salinity water;
- a few paths that return NaN, infinite or negative values without throwing an error.

Two of the defects (D1, D2) matter in practice for estuarine oyster-reef water. Both shift results by several
percent in pCO₂, or by more than 10 % for pH-based inputs, which can be as large as the reef-versus-control
differences being tested. Neither favours one side of the "are reefs a CO₂ sink?" question.

| # | Severity | Defect | Where |
|---|----------|--------|-------|
| D1 | Medium | fH-dependent results are not flagged: the NBS warning is suppressed at S = 0, and there is no warning at all for Cai & Wang (1998), whose K1 and K2 are always converted with fH | `state.ts:157`, `constants/index.ts:153` |
| D2 | Medium | "seacarb defaults" preset / `DEFAULT_OPTIONS` do not reproduce seacarb's T- and S-dependent defaults; at S < 19 seacarb switches to Waters et al. (2014) | `types.ts:57-68`, `presets.ts:12-18` |
| D3 | Low | Revelle factor is NaN at DIC = 0 (the limit is exactly 1) | `buffers.ts:51` |
| D4 | Low | Fast paths do not validate nutrients or salt overrides: negative or NaN Ω is returned without an error | `index.ts:126-160` |
| D5 | Low | No upper bound on S or T: `getConstants` returns Infinity/NaN without an error; negative xCO2 and negative `atmosphericPCO2` above about 100 °C | `state.ts:47-49`, `index.ts:258-264`, `constants/gas.ts:53-55` |
| D6 | Low | No warning on Ω for the freshwater option (concentration-based Ω against a thermodynamic Ksp; Ω ≡ 0 when Ca is not supplied) | `validity.ts:88-102` |
| D7 | Low | Unknown `UncertaintySpec` keys are silently ignored (a typo drops that source) | `uncertainty.ts:102-106` |
| N1, N2 | Nit | Documentation of `vpFactor` and of the Ca molar mass | `types.ts:137`, `constants/totals.ts:7-11` |

## 1. What was checked

| Probe | Cases | Result vs PyCO2SYS 1.8.3.4 |
|-------|-------|----------------------------|
| Project fixture test, run as a scratch copy that writes its report to scratch (the project `validation/report_pyco2sys.json` was not touched) | 451 085 comparisons | 0 failures |
| Constants and TA–DIC states at the edges the fixture grid omits: every K1K2 option at S = 0, 0.3, 45, 60, 100; T = −2, 0, 40, 45 °C; P = 0 and 10 000 dbar; every KSO4/KF/boron option on every pH scale | 1 044 | constants ≤ 1e-13 rel, pH ≤ 3e-14, buffers ≤ 2e-14 |
| Extreme chemistry, TA–DIC: TA from −200 to 10 000 µmol/kg (including TA < 300), DIC from 0.5 to 9 000, pH 3.7 to 12.3; NH₄ up to 3 000, H₂S up to 8 000, PO₄ 50, Si 500 µmol/kg; five option sets incl. freshwater, Cai & Wang/NBS, Waters/free | 2 200 | all within tolerance (worst: CO₂* 2.4e-8 rel at pH ≈ 10.5, which is PyCO2SYS's own subtraction round-off) |
| The same waters through the other 8 input pairs | 17 600 | all within tolerance; the only "fails" are relative errors at TA = 0 (absolute 1e-14 µmol/kg) |
| Output conditions T_out −2 to 45 °C, P_out up to 10 000 dbar | 2 515 | all within tolerance |
| Broad random fuzz: all options, T −2 to 42, S 0 to 60, P 0 to 10 000, TA 0 to 5 000, DIC/TA 0.2 to 1.4 (pH 4.5 to 12.2), random Ca/B/F/SO₄ overrides, 30 % with output conditions; TA–DIC plus another pair for each | 24 000 | 0 failures |
| Uncertainty propagation where the fixture does not go: SWS/free/NBS scales, KSO4/KF/boron options, freshwater, the fCO₂ pairs, xCO₂ and fCO₂ outputs, output conditions (`pk_*_both`), temperature and salinity sources | 270 | with the `pyco2sys-forward` scheme every component matches to ≤ 3e-4 (PyCO2SYS round-off; typically ≤ 1e-5); totals with the default central scheme ≤ 1.1e-4 (see V1) |
| Solver: 40 000 random and pathological TA–DIC inputs (TA from −1e4 to 1e5, DIC 0 to 1e5, all K1K2 options, all scales, S to 100, P to 10 000, big nutrients); size of the Newton step at the returned pH | 40 000 | no errors; largest step 5.4e-15 pH (the target is 1e-12) |
| Fast paths (`fromTADIC`, `isocapnicSlope`, `dicAtPCO2`) against `solve`, 20 000 random waters | 20 000 | identical, or ≤ 9e-15 rel |
| ψ against an exact finite re-equilibration built from `dicAtPCO2` | — | agree to 1e-4 at 1 µmol/kg of CaCO₃ (see note in section 5) |
| `seawaterDensity` against seacarb `rho()` (EOS-80) | 4 | ≤ 8e-5 kg m⁻³ (see V7) |
| `atmosphericPCO2` and the vapour pressure against Weiss & Price (1980) eq. 10 by hand (pH₂O at 0 °C, S = 0 = 6.10 hPa) | — | correct |
| `tsc --noEmit` (TS 7.0.2, strict) on the 25 engine files; `vitest run tests/engine.sanity.test.ts` | — | 0 errors; 52/52 pass |

## 2. Confirmed defects

### D1 (medium): results that depend on fH carry no fH warning

**What happens.** The pH-scale conversion that involves NBS uses the apparent H⁺ activity coefficient of Takahashi et al.
(1982), `fH = 1.2948 − 0.002036·T + (0.0004607 − 0.000001475·T)·S²` (T in K). That expression was derived for
open-ocean (GEOSECS) seawater. It hardly depends on S: fH is 0.688 at S = 0, 0.690 at S = 10 and 0.713 at S = 35
(25 °C). It does not tend to 1 as S → 0, although the H⁺ activity coefficient must approach 1 at zero ionic strength.
CO2SYS and PyCO2SYS behave the same way, and the engine reproduces them exactly, which is what is intended. The
defect is that the user is not told when a result depends on fH:

1. `stateWarnings` (`state.ts:157`) adds the NBS warning only when `pHScale === 'nbs'` **and S ≠ 0**. At S = 0 with
   any non-freshwater option, fH = 0.688 is still applied. That is where the error is largest.
2. Cai & Wang (1998) constants are published on the NBS scale. They are converted to the seawater scale by dividing by
   fH (`constants/index.ts:153`) whatever pH scale is chosen. With the total, SWS or free scale there is no fH warning
   at any salinity. On the NBS scale there is one only when S > 0. Cai & Wang is the estuarine option, and its
   published range is S 0 to 40.

**Reproduction** (engine; PyCO2SYS gives the same numbers, `opt_k_carbonic=9`):

```ts
solve({ temperature: 25, salinity: 0, par1: { type: 'alkalinity', value: 1000 }, par2: { type: 'pH', value: 7.5 } },
      { k1k2: 'cai_wang1998', kso4: 'dickson1990', kf: 'dickson_riley1979', totalBoron: 'uppstrom1974', pHScale: 'total' })
// pCO2 = 1431.1 µatm, pK1(total) = 6.1885, pH_NBS − pH_T = 0.1626
// warnings: only the KSO4, KB and Mucci salinity-range notes; nothing about fH
// Same input with k1k2 'millero1979_freshwater': pCO2 = 2085.5 µatm, pK1 = 6.3515
```

Cai & Wang's native constants at S = 0 equal the thermodynamic pure-water constants: pK1 6.3511 against Millero
(1979) 6.3515 at 25 °C, as they should. So the total-scale pK1 of 6.1885 is off by log₁₀ fH = 0.163.

Even TA–DIC results depend on fH, because fH changes where the NBS-native carbonate equilibria sit relative to KW and
KB. At S = 0, T = 25 °C, TA = DIC = 1000 µmol/kg, Cai & Wang gives pCO₂ = 317.37 µatm against 326.87 µatm with the
freshwater constants. Undoing the fH conversion (fH = 1) gives 326.74 µatm, so the whole 3 % difference comes from fH.

With Cai & Wang on the total scale at **S = 10**, `solve` returns **no warnings at all**.

**Sensitivity** (Cai & Wang, total scale, 20 °C): an error of 0.05 in log₁₀ fH changes pCO₂ from TA + pH_T by 12 to
13 % (S 2 to 20). It changes pCO₂ from TA + DIC by 0.4 % at S = 2, 1.5 % at S = 10 and 2.6 % at S = 20. Comparing
fH = 0.69 with the S → 0 limit of 1 is a difference of 0.16 in log₁₀ fH.

**Fix.**

- Emit the fH warning whenever fH enters a result and the option is not the freshwater one:
  `pHScale === 'nbs'` at **any** S, including 0, or a K1K2 option whose native scale is NBS (currently Cai & Wang 1998)
  on **any** scale.
- Give the size in the message: fH ≈ 0.69 to 0.71 means an offset of 0.15 to 0.16 pH units. The Takahashi relation
  was fitted to seawater and is an extrapolation at low S.
- Optionally let the user supply fH, or point pH-based estuarine work to the seawater-scale-native options
  (Millero 2010, Waters et al. 2014).

### D2 (medium): the "seacarb defaults" preset does not reproduce seacarb's defaults

**What happens.** `DEFAULT_OPTIONS` (`types.ts:57-68`) and the `seacarb_default` preset (`presets.ts:12-18`) are fixed
at Lueker et al. (2000) for K1, K2 and Perez & Fraga (1987) for KF. Their descriptions say this matches seacarb when T
and S are inside the Lueker range ("so results line up with the team's R workflow"; "Matches the team's R workflow").

seacarb 3.4.3 calls `carb()` with `k1k2 = "x"` and `kf = "x"` by default. Its source switches by T and S:

- `K1()`: `is_outrange <- T > 35 | T < 2 | S < 19 | S > 43`, which selects `"w14"` (Waters et al. 2014) instead of
  `"l"`;
- `Kf()`: `is_outrange <- T > 33 | T < 10 | S < 10 | S > 40`, which selects `"dg"` (Dickson & Riley form) instead of
  `"pf"`.

So the claim fails for S < 19 or T outside 2 to 35 °C. That is ordinary mesohaline oyster-reef water. The engine only
warns that S is outside Lueker's range; it does not say that seacarb would have changed constants.

**Reproduction** (TA = 2100, DIC = 2000 µmol/kg, P = 0):

| Water | seacarb `carb(15, …)` defaults | engine `DEFAULT_OPTIONS` | engine with `waters2014` + `dickson_riley1979` |
|-------|-------------------------------|--------------------------|-----------------------------------------------|
| S 8, T 12 °C | pH_T 8.27902, pCO₂ 291.48 µatm | pH 8.25033, pCO₂ 313.06 µatm (+7.4 %) | 8.27950, 291.52 |
| S 15, T 20 °C | pH_T 7.97887, pCO₂ 546.71, Ω_ar 1.5508 | 7.98878, 546.90, Ω_ar 1.5422 | 7.97947, 546.86 |
| S 30, T 5 °C (only kf switches) | 7.98557, 432.42 | 7.98558, 432.41 | — |

Inside Lueker's range the KF switch changes pH by about 1e-5, which is negligible. The K1K2 switch below S = 19 is
material.

**Fix.** Correct the two descriptions so they state the exact domain where the preset and seacarb agree. Also choose
one of:

- (a) add a warning that names the switch, for example "seacarb's default would use Waters et al. (2014) here";
- (b) add an automatic preset that copies seacarb's `"x"` switching.

If (b) is chosen, note that seacarb's `"w14"` uses the **total-scale** coefficients of Waters et al. (2014) when
pHscale = "T" and P = 0, whereas PyCO2SYS option 15 (and the engine) always uses the seawater-scale coefficients. A
residual difference of about 5e-4 pH (S 8, 12 °C) therefore remains (V6).

### D3 (low): Revelle factor is NaN at DIC = 0

`revelleFactor: DIC / gammaDIC` (`buffers.ts:51`) gives 0/0 when DIC = 0. That happens for TA + DIC = 0, TA + pCO₂ = 0
and pH + pCO₂ = 0.

- Repro: `stateFromTADIC(2300, 0, {temperature: 25, salinity: 35}, {}, DEFAULT_OPTIONS).buffers.revelleFactor` is
  NaN. Q is +∞ and ψ is −1, both of which are the correct limits.
- The exact limit of the Revelle factor is 1. It is 1.0021 at DIC = 1 µmol/kg and 1.000000002 at DIC = 1e-6.
- PyCO2SYS is inconsistent here too: it returns 0, 1 or NaN depending on the input pair.

**Fix:** `revelleFactor = 1 + DIC·dlnCO2dh·dhdC`. This is the same quantity without the division and is exact at
DIC = 0.

### D4 (low): fast paths skip nutrient and override validation

`solve()` validates nutrients and salt-total overrides (`validateNutrients`). `fastSetup` (`index.ts:126-160`), which
`fromTADIC`, `dicAtPCO2` and `isocapnicSlope` use, does not. The fast paths already feed the TA–DIC diagram, and they
are meant for the box and reef models.

- `fromTADIC(2300, 2000, {temperature: 25, salinity: 35}, {totalCalcium: -100}, DEFAULT_OPTIONS)` returns Ω_calcite
  = −0.0500 and Ω_aragonite = −0.0329 with no error. `solve` rejects the same input ("totalCalcium must be a finite
  number ≥ 0").
- `{totalCalcium: NaN}` gives Ω = NaN with no error.
- Negative `totalPhosphate` and `totalBorate` are also used silently.

A realistic trigger: Ca override = salinity-derived Ca + `calciumExcess`. In oligohaline water (S 0.5 gives Ca ≈ 147
µmol/kg) a calcification excess of −200 µmol/kg makes the override negative.

**Fix:** a finite, ≥ 0 check on the eight optional totals in `fastSetup`. That is eight comparisons and does not
affect the hot-loop budget. Alternatively, document that callers must validate.

### D5 (low): no upper bounds on S and T, so values go non-physical without an error

`validateConditions` (`state.ts:47-49`) allows any S ≥ 0 and −50 < T < 150 °C.

- **Salinity.** The ionic-strength expression 19.924·S/(1000 − 1.005·S) is singular at S ≈ 995.
  - `getConstants({temperature: 25, salinity: 500}, …)` returns KSO4 = Infinity and freeToTotal = 1 with no error.
  - At S = 995.5, 13 constants are NaN, including K1 and KW.
  - `solve` does throw, but only with the generic "non-finite alkalinity residual" message.
- **Temperature.** Above about 100.7 °C (S = 35) the Weiss & Price water vapour pressure exceeds 1 atm, so
  `vpFactor` ≤ 0.
  - `solve` at T = 101 °C returns xCO₂ = −563 231 ppm.
  - `atmosphericPCO2(420, 101, 35)` = −3.98 µatm.
  - The only signal is the range warnings, and `atmosphericPCO2` (`index.ts:258-264`) has no T check at all.

**Fix:**

- Reject S above a stated maximum. 100, the widest published K1K2 range (Papadimitriou et al. 2018), is the natural
  choice; at the least, stay below the singularity.
- Reject T where pH₂O(T, S) ≥ P_atm, or cap T at about 60 °C, the widest published range plus a margin.
- Apply the same checks in `atmosphericPCO2`.

### D6 (low): the freshwater option's Ω has no applicability warning

`computeValidityWarnings` returns early for `millero1979_freshwater` (`validity.ts:88-102`). Only the K1K2 and K0
temperature ranges are checked there, so the Mucci (1983) salinity range is never checked.

- With a calcium override, `solve({temperature: 15, salinity: 0, totalCalcium: 800, TA 1500, DIC 1520}, freshwater)`
  gives Ω_calcite = 1.641 and `warnings: []`.
- At S = 0, Mucci's stoichiometric Ksp reduces to the thermodynamic (activity) Ksp of Plummer & Busenberg (1982). Ω is
  then a concentration product divided by an activity-based Ksp.
- For a river-like ionic strength of 0.002 to 0.003 mol/kg, the Davies equation gives γ(2+) ≈ 0.79 to 0.82. The
  reported Ω is therefore about 1.5 to 1.6 times the activity-based value. This estimate is approximate; the exact
  factor depends on the water's composition.
- Without an override, Ω ≡ 0 because salinity-derived Ca = 0, again with no warning.

PyCO2SYS behaves the same, so this is a limitation of the method rather than a bug. It matters for shell-dissolution
modelling in low-salinity water.

**Fix:**

- In the freshwater branch, warn whenever Ω is non-zero (concentration-based Ω against the thermodynamic Ksp) or is 0
  because Ca was not supplied.
- For any option, add a note when Ca comes from salinity below about S = 5, because river calcium is ignored.

The rest of the validity list is also incomplete. It has no ranges for KW (Millero 1995), KNH₄ (Clegg & Whitfield
1995: T −2 to 40 °C, S 0 to 40; the range is stated in `ammonia.ts` but not checked), KH₂S, phosphate and silicate
(Yao & Millero 1995), Waters & Millero (2013) KSO4, Dickson & Riley (1979) KF, the water vapour pressure (Weiss & Price
1980: 0 to 40 °C) or fH.

### D7 (low): unknown uncertainty keys are silently ignored

`propagate` checks the values in `spec` (`uncertainty.ts:102-106`) but not the keys. So
`propagateUncertainty(input, opts, { pk1: 0.0075 })`, a typo for `pK1`, returns u(pCO₂) = 0 with empty components and
no error. A misspelt source makes the reported total too small without any sign of it.

**Fix:** reject keys that are not `keyof UncertaintySpec`.

### Nits

- **N1.** `types.ts:137` documents `vpFactor = 1 − pH₂O/P_atm`, but `gas.ts:53-55` computes `P_atm − pH₂O`. The code is
  the correct one for xCO₂ = pCO₂/(P_atm − pH₂O). The two agree at the 1 atm that is always used, so there is no
  numerical effect; correct the comment.
- **N2.** `constants/totals.ts:7-11` presents `0.02128 / 40.087` as if 40.087 g/mol were the molar mass of Ca. The
  IUPAC value is 40.078. 40.087 is the CO2SYS/PyCO2SYS constant and is kept for exact agreement. Its effect is 0.022 %
  in Ca and Ω. Say so in the comment.

## 3. Documented acceptable differences

- **V1. Uncertainty derivatives: central (engine default) against forward (PyCO2SYS).** In output-condition cases,
  single components differ from PyCO2SYS:
  - pCO₂_out ← pK2: 1.5 % (dic + pH, 5 → 25 °C);
  - pH_out ← pK2, a near-zero component: 18 %;
  - T and S sources: 0.2 to 0.3 %.

  A step-size study shows the engine's central values are converged, while PyCO2SYS's forward values move with the
  step. The engine's values are stable to ≤ 1e-6 relative, or ≤ 2e-4 for near-zero components, where round-off at
  the 1e-6 pK step dominates and which do not affect the total. For example, pH_out ← pK2 at steps 1e-3, 1e-4, 1e-5, 1e-6 gives forward
  2.41e-6, 9.24e-7, 7.74e-7, 7.59e-7 and central 7.58e-7 throughout. The engine is the more accurate. Totals agree to
  ≤ 1.1e-4. Run with `'pyco2sys-forward'`, the engine reproduces every component to ≤ 3e-4 (≤ 1e-5 except where
  PyCO2SYS's own round-off dominates).

  The fixture has no output-condition uncertainty rows. If some are added, the ARCHITECTURE target of "≤ 1e-3 per
  component" against PyCO2SYS will fail although the engine is right. Compare components through the forward scheme
  and totals directly.
- **V2. Omitted output pressure.** The engine assumes 0 dbar and warns. PyCO2SYS keeps the input pressure
  (`engine/nd.py:794`). This is documented in `index.ts`. The uncertainty path applies the same default without a
  warning.
- **V3. ω_DIC and ω_Alk when Ca = 0.** When TCa = 0 (Ω ≡ 0), the engine returns finite values, namely the
  [CO₃²⁻] sensitivities; PyCO2SYS returns NaN. This affects 615 of the 12 000 fuzz rows, all freshwater without a Ca
  override. The fixture test skips null references, so it does not show this.
- **V4. CO₂\* precision.** The engine computes CO₂* directly as DIC·h²/D. PyCO2SYS subtracts (DIC − HCO₃ − CO₃), so
  differences of up to 2.7e-8 relative at pH > 10 are PyCO2SYS round-off.
- **V5. Ca from salinity.** CO2SYS, PyCO2SYS and the engine use 0.02128/40.087·S/1.80655 (0.010285·S/35). seacarb uses
  0.01028·S/35. Ω differs from seacarb by about 0.02 to 0.05 % from this alone.
- **V6. seacarb against PyCO2SYS with the same named constants.** Example: seacarb `"w14"` uses the total-scale Waters
  et al. (2014) coefficients at P = 0, and PyCO2SYS option 15 uses the seawater-scale ones. This gives about 5e-4 pH at
  S 8. It belongs in the seacarb validation report and is not an engine defect.
- **V7. Density.** EOS-80 one-atmosphere density matches seacarb `rho()` to ≤ 8e-5 kg m⁻³ (1.5e-8 relative at 25 °C).
  The difference is the IPTS-68 conversion: the engine uses 1.00024·t₉₀ (Saunders 1990), seacarb uses
  (t − 0.0002)/0.99975. It is negligible.
- **V8. fH, Ω in freshwater, and salinity-derived Ca at low S.** These are physical limitations shared with
  CO2SYS/PyCO2SYS. Matching the reference is correct here; the remedy is better warnings (D1, D6).

## 4. Probed and found correct (no action)

- **Pressure corrections.** Every Millero (1995) coefficient was checked against CO2SYS, including the freshwater K1,
  K2 and KW (Millero 1983), H₂S, NH₄⁺, KSi via boric acid, and the Ksp corrections of Ingle (1975) with
  ΔV_ar = ΔV_cal + 2.8. All agree to ≤ 1e-13 at 10 000 dbar on every scale.
- **Order of operations.** Native scale → SWS at 1 atm → pressure correction (KSO4 and KF on the free scale) → output
  scale at pressure. This is correct for total-native (Lueker, Roy, Sulpis, KB, KNH₄, KH₂S), SWS-native and NBS-native
  (Cai & Wang) constants.
- **Solver.** The residual is monotone in pH for every contributor, including phosphate. The bracketed Newton and
  bisection step and the explicit errors for impossible pairs (CO₂* ≥ DIC, negative DIC from TA + pH) are correct. A
  pCO₂ of 0 with DIC throws. A pCO₂ of 0 with TA gives DIC = 0, which is correct.
- **Buffers.** γ, β and ω for DIC and Alk, Q and ψ are the exact implicit derivatives with every contributor, and
  ψ = 2/Q − 1. ψ also agrees with a finite re-equilibration computed with `dicAtPCO2`.
- **Uncertainty semantics.** The pK sign is K·10^(−ΔpK). The fractional borate component is |∂y/∂TB|·u_rel·TB. The pK
  perturbations at input and output conditions are fully correlated, equal to PyCO2SYS `pk_*_both`. T perturbs the
  input conditions only. S perturbs both conditions and re-derives the totals unless they were overridden. The
  freshwater option gives zero S and TB components.
- **Shared scratch state.** The `getKSet` cache and module scratch registers (`ncValue`, `resF`, `scratchN`) are
  re-entrancy-safe in single-threaded JS. Each Web Worker has its own module instance.
- **Validity ranges.** Every K1K2 range in `K1K2_VALIDITY` matches the published or CO2SYS-documented value.
- **Preset attribution.** The `tomasetti2023` preset matches the paper's methods: Millero (2010) K1, K2; Dickson (1990)
  KSO4; Lee et al. (2010) boron, computed in CO2SYS from TA and DIC. KF is not stated in the paper, as the preset says.

## 5. Notes for downstream modules (not engine defects)

- **ψ is a local derivative.** For a finite step it drifts. Starting at equilibrium (25 °C, S 35, TA 2300, 420 ppm),
  the exact CO₂ released per CaCO₃ is 0.6320 for 1 µmol/kg, 0.6353 for 50 and 0.6457 for 200, against ψ = 0.6320. At
  S 10 and TA 1200 it is 0.8826, 0.8860 and 0.8967 against ψ = 0.8825. Ledgers for finite extents should use exact
  `dicAtPCO2` differences, not ψ·extent.
- **Inputs that steer results.** For pH-based estuarine data (for example the pH_NBS sondes of Tomasetti et al. 2023),
  the choices of pH scale, fH and K1K2 option move pCO₂ by more than 10 % (D1, D2). This happens regardless of whether
  a reef is present. The UI should show these choices next to every result that depends on them.
