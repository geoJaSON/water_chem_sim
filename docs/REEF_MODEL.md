# Module 4 — reef box model: specification

Source of every parameter value, range and evidence status: the literature synthesis
`docs/SCIENCE_SYNTHESIS.md` (sections A–C, D1–D2, D12, E16–E21, F). Keys like P1, C2, E18, F21 refer to it.
The model must stay **neutral**: it reports what each assumption implies; it never picks a side.

## 1. What the model answers

For a reef (and a control area under the same water and forcing), per m² of reef footprint and per reef, per year:

| Ledger | Meaning (synthesis B6) |
|---|---|
| L1 Stocks | gross CaCO₃ produced, net CaCO₃ accumulated, organic C buried, shell stock change (mol C m⁻² yr⁻¹) |
| L4 Committed | incremental (reef − control) CO₂ exchange with the atmosphere once all perturbed water re-equilibrates |
| L3 Realized locally | the part of L4 that happens inside the receiving water box |
| L5 Exported | the part carried out unequilibrated by flushing |
| L5b Realized downstream | the part of L5 that equilibrates within the accounting horizon |
| L6 Deferred | the remainder (subducted / beyond horizon) |
| Lheld Held in the box | the part of L4 in months when the box is closed (τ_res = ∞) and has no gas transfer (k = 0): it neither equilibrates nor leaves, so it is never realised; 0 in every other case (L3 + L5 + Lheld = L4) |
| L7 Durable | L4 restricted to effects that persist over the accounting horizon (buried OC after decay, permanently buried reduced S) |
| Accounting comparison | stock-based credit · Fodrie-style F = ψ_F·B_inorg − B_org · chemistry-based (this model) |

Sign: **positive atmospheric numbers = removal from the atmosphere (uptake)**, matching the app-wide convention.
Fodrie's F keeps his sign (positive = source) and is labelled as such.

## 2. Modes

1. **Mechanistic**: biology → fluxes (sections 3–4).
2. **Core accounting** (Fodrie mode): measured net inorganic and organic C accumulation (B_inorg, B_org, Mg C ha⁻¹ yr⁻¹)
   → fluxes. Per-reef bootstrap from FOD: the 19 per-reef values of the authors' Dryad workbook (doi:10.5061/dryad.7nd95;
   core stock ÷ reef age, the data of FOD Fig. 3b; synthesis D2 table). The cored inorganic C is on the workbook's
   shell-to-C basis, 0.11 of the CaCO₃ mass (FOD p.3 prints 0.95 × 0.111 = 0.1055); the shell-to-C switch rescales
   B_inorg and L_core from 0.11 to 0.111 (whole shell) or 0.114 (stoichiometric). A core records only the **net** inorganic change,
   B_inorg = new shell retained − shell lost (FOD p.3: construction "cultch" vs coring "new growth + cultch"). The
   chemistry needs both parts. The input is the shell lost behind the net change, **L_core** (Mg C ha⁻¹ yr⁻¹, same
   shell-to-C basis as B_inorg; MISSING in the corpus, MA), raised with a warning to max(0, −B_inorg) when set below it;
   the new shell retained in the cores is then **G_core = B_inorg + L_core** ≥ max(0, B_inorg). The ledger books
   - calcification of G_core (P1: a release of ψ per mol, −ψ in the app convention);
   - the shell lost, L_core, dissolved for the fraction f_diss (P2: an uptake of ψ per mol, +ψ), the rest physical
     export with no local vector. The cores cannot tell which shell was lost; it is booked as planted cultch (FOD p.6:
     "dissolution of cultch material slightly outpaced shell production and burial"), so the cultch provenance switch
     and f_cf,shell (section 3) apply to its dissolution.

   Timing: new shell follows the seasonal weights; the turnover part (G_core − max(0, B_inorg)) is lost in the same
   months, so at f_diss = 1 it cancels month by month; a net loss (−B_inorg > 0) is spread over the year. With
   f_diss = 1 and f_cf,shell = 0 the ledger is Fodrie's netting ψ·B_inorg whatever L_core is (Fodrie implicitly uses
   both). With f_diss < 1, forming the new shell is a release that the net change alone hides. Range of L_core [D]: 0
   (cultch that does not decay) to the average loss of the 102.8 Mg C ha⁻¹ of planted cultch at Waldbusser's 3-yr shell
   half-life over 14 yr, (1 − 0.5^(14/3))·102.8/14 = 7.05 Mg C ha⁻¹ yr⁻¹ (ext:reef_carbon D3: Fodrie's small net changes
   need either slower cultch loss or substantial new shell production). 14 yr is the oldest per-reef age in the Dryad
   workbook (5 reefs; the others are 13 yr (5), 11 yr (8) and 10 yr (1), where the same decay gives 7.52, 8.61 and 9.26),
   so 7.05 is the smallest per-reef cap and the range is admissible for every reef; it is kept for every reef pending the
   team's review (per-reef caps would raise it for the younger reefs). At 14 yr, losing all the cultch is only 7.34. The
   lower limit max(0, −B_inorg) is 0–4.02 in the Dryad data (SM6). An estimate of the planted cultch lost from the
   core sections (the bottom 15 cm of each reef as the planted layer; ext:reef_carbon D3) gives 0–6.29 per reef, inside
   the range and at or above each reef's net loss; it is reported, not used. The
   loss, not the new shell, is the input because its bound holds for every reef, whereas the admissible new shell depends
   on each reef's own B_inorg (an independent G_core range would draw impossible pairs in the per-reef bootstrap). If
   the gross new shell is known (e.g. from oyster growth), enter L_core = G_core − B_inorg.
   B_org is credited × (1 − f_cf) × permanence (Fodrie implicitly uses f_cf = 0, permanence 1).

## 3. Process fluxes (mechanistic), mol m⁻² yr⁻¹ of reef footprint

Monthly resolution (12 steps) with seasonal shapes; annual sums reported.

- **Calcification** G = N·f_live·G_ind/100.09 (G_ind in g CaCO₃ ind⁻¹ yr⁻¹; or from allometry a·H^b and growth dH/dt
  with f_CaCO₃). Seasonal weights from temperature (default: proportional to max(0, T − T_min), T_min = 10 °C,
  normalized to the annual total) or user weights. Vector P1 (−2, −1) per mol.
- **Shell loss** from the live-shell stock S_live and planted cultch C_cultch: L = k_diss·S_live + k_cultch·C_cultch,
  with k_diss and k_cultch the **fractions of the standing stock lost per year** (the stocks are held constant over
  the year), as Waldbusser applies "10% per year" to the live-shell stock (WAL p.899–900: 0.10 × stock); the half-life
  bounds are ln2/t½ (3–10 yr: 0.069–0.231) and the upper bound is 30% yr⁻¹ (Mann et al. 2009a via WAL p.898). The
  cohort conversion −ln(1 − f) is not used. Dissolved fraction f_diss → vector P2 (+2, +1) per mol dissolved; the rest
  is physical export, booked with no chemistry, i.e. as if it stays intact (e.g. buried elsewhere) over the horizon.
  Shell carried away that dissolves elsewhere belongs in f_diss (then valued at this water's ψ).
  - **Imported cultch** that would have dissolved without the project (fraction f_cf,shell: landfill → 0, returned to
    the sea → 1; synthesis F21(b), H-C question 6) earns no credit when it dissolves on the reef: its dissolution
    credit is an uptake of ψ·(1 − f_cf,shell) per mol dissolved (+ψ·(1 − f_cf,shell) in the app convention). The
    counterfactual dissolution is booked in the control (reef − control stays the incremental effect). The same
    f_cf,shell values buried imported shell in the team view. Fodrie implicitly uses f_cf,shell = 0.
  - **Shell provenance** switch: reef-formed vs imported/planted cultch, with two views. In-system: every dissolution
    in this water (what the atmosphere sees this year). Cycle: dissolution of planted shell (cultch) that formed
    earlier in this system gets no credit, since it only returns alkalinity removed before the accounting period;
    live-shell dissolution stays in, netted against the gross calcification charged in the same ledger; imported shell
    adds new alkalinity (synthesis F14). Report both views.
- **Respiration + NH₄⁺ excretion attributed to oysters**: R_ind is **not** the oysters' own respiration but the slope
  of the whole-reef dark O₂ flux (eddy covariance) on oyster density (Volaric et al. 2018 via CRIT G4-2 L494, G4-10
  L518): it includes oysters, associated fauna and sediment respiration, including the remineralisation of oyster
  biodeposits. The community respiration is R_C,comm = N·f_live·R_ind(T)·RQ (Q10 temperature scaling from a reference
  T). The on-reef biodeposit remineralisation, (1 − ε_bur)·B_dep, is booked in its own terms (below), so the part
  attributed to the oysters is R_C = max(0, R_C,comm − (1 − ε_bur)·B_dep) by month, with a warning when a month is
  clipped at 0; it is still an upper bound on the oysters' own respiration (it contains other fauna). E_N =
  2·R_O2/(O:N) of that part with the conventional **atomic** O:N ratio (R_O2 in mol O₂; use E_N = R_O2/(O₂:N) only if
  a molecular ratio is given). Vector per year: (+E_N, +R_C), multiplied by f_resp (fraction additional vs
  counterfactual, C7). Use the registry's `bivalve_respiration` process so the convention is shared.
- **Biodeposits**: B_dep = N·f_live·b_dep (mg C ind⁻¹ d⁻¹ → mol). Buried ε_bur·B_dep; remineralized (1 − ε_bur)·B_dep
  through the pathway mix {aerobic (P5), denitrification with external NO₃⁻ (P10), sulfate reduction (P13) with
  fraction f_pyr of sulfide permanently buried as FeS₂ (P15) or FeS (P16) and the rest re-oxidized (P14)},
  organic matter C:N from the biodeposit C:N parameter, released NH₄⁺ nitrified with fraction f_nit (P9).
  **Counterfactual** (no reef): the same organic C is buried with probability ε_bur·f_cf and otherwise remineralized
  aerobically with the same f_nit. Incremental = with − without (carbon balance: incremental remineralization equals
  minus the additional burial).
- **Macroalgae**: incremental NPP (reef − control) with N source (NO₃⁻/NH₄⁺ fraction), C:N:P, and fate fractions
  (respired within horizon / exported / buried; one partition of the production, normalised to sum 1 with a warning
  when they do not). Only the buried part has a net vector (production vector × buried).
- **Anything else** the user wants: a free "other benthic flux" (ΔTA, ΔDIC) row, labelled as user-specified.

## 4. Atmospheric consequence

For each process i and month m: committed outgassing F_out = ΔDIC − β_m·ΔTA (mol C), β_m = (∂DIC/∂TA) at constant
pCO₂ evaluated **at the equilibration state** (ambient TA and S, pCO₂ = atmospheric pCO₂ (water-vapour corrected),
T_eq = T of month m + optional lag). Removal = −F_out. ψ_m = 2β_m − 1 is reported. Fixed-ψ presets (0.6 Fodrie,
0.71 Pernet) are offered only as named overrides shown next to the computed value.

Realization (linear well-mixed box, synthesis B5): τ_eq,m = h·DIC/(k_m·RF·[CO₂*]) from the engine at the ambient state
with k from the selected gas-transfer parameterization; local fraction τ_res/(τ_res + τ_eq); exported fraction
τ_eq/(τ_res + τ_eq); downstream realized within horizon: exported × (1 − exp(−t_surface/τ_eq,down)); deferred: rest.
The limits, month by month:

| Box | Local | Exported | Held |
|---|---|---|---|
| flushed (τ_res finite), gas transfer (τ_eq finite) | τ_res/(τ_res + τ_eq) | τ_eq/(τ_res + τ_eq) | 0 |
| closed (τ_res = ∞), gas transfer | 1 | 0 | 0 |
| flushed, no gas transfer (k = 0, τ_eq = ∞) | 0 | 1 | 0 |
| closed, no gas transfer | 0 | 0 | 1 |

In the last case nothing equilibrates and nothing leaves: the month's committed flux is **held in the box** (Lheld),
never realised, and not part of L3, L5, L5b or L6, so L3 + L5 + Lheld = L4. Lheld is 0 in every other case; the CSV
and the Monte Carlo draws always carry it, while the ledger tables, the Monte Carlo percentile table and the Horizon &
months view list it only when it is not 0.
The Horizon & months view also shows the time-limited realisation within a time t of each monthly change: locally
L4_m·f_local,m·(1 − e^(−t(1/τ_eq,m + 1/τ_res))); downstream, the export convolved with the downstream equilibration
(rate 1/τ_eq,down, at most t_surface at the surface). The ledger's L3 and L5b (with min(t_surface, horizon)) are their
t → ∞ limits; the held part (Lheld) is never realised at any t. At the SR1 defaults about 42% of L4 is realised within
one week, while the ledger's L3 + L5b with a one-week horizon gives 82% (L3 is the steady split, independent of the
horizon).

L2, the box anomaly (display only, per kg of receiving-box water), integrates the same linear box exactly month by
month (TA relaxes with 1/τ_res, the potential uptake with 1/τ_eq,m + 1/τ_res). A flushed box reports its periodic state,
the annual cycle it settles into: the map over one year is linear, so one pass from zero gives the end-of-year value B
and the start of the year is B/(1 − e^(−Λ)), Λ = Σ_m λ_m·d_m. The periodic state takes about 3·τ_res to establish (the
table says so when e^(−365.25/τ_res) > 0.05, τ_res ≳ 122 d). A closed box has no periodic TA state (TA accumulates):
its first year from zero is reported (the reef starts on 1 January).

The deterministic run also integrates the Module 3 box model (reef and control boxes, same forcing) to show the time
course and to check the linear accounting (report the difference). The run starts from the ambient water; by default a
flushed box spins up for the fewest whole years after which less than 0.1% of the start-up transient is left,
e^(−years·365.25/τ_res) < 10⁻³ (TA, which only flushing removes, is the slowest part; 1 year up to τ_res ≈ 52.9 d),
at most 20 years (with a warning giving the share left when capped, or when a shorter spin-up is chosen); a closed box
reports its first year. The box's change of the potential held in it over the reported year is compared with Lheld.

## 5. Parameters

Every parameter object: `{ id, label, unit, group, value, dist, source, status: 'WS' | 'SS' | 'MA', note }` with
`dist` one of fixed | uniform(a,b) | loguniform(a,b) | normal(μ,σ, truncation) | lognormal(mean, sd) |
triangular(a,c,b) | beta(α,β) | empirical(values) | dirichlet(weights) (pathway split). MISSING (MA) parameters
default to wide uniform ranges and are visibly flagged; the UI shows which ones flip the sign of the result.
Groups: Site & water · Oysters · Metabolism & filtration · Sediment & burial · Shell & cultch · Macroalgae ·
Counterfactual & policy · Downstream & horizon. Values: synthesis C1–C7. Correlated draws: N and G_ind with ρ_NG
(Gaussian copula). Share groups (pathway split; macroalgal fates) are drawn jointly (Dirichlet) and sum to 1: a member
set to fixed keeps its value and the drawn members fill the remainder (fixed members summing to more than 1 stop the
Monte Carlo); the deterministic run applies the same rule, with a warning, to central values that do not sum to 1. The members of a joint empirical group (one Fodrie reef's B_inorg and B_org) must carry the same
`resample` n. Parameters that change displayed numbers without entering the per-m² ledger (A_reef: per-reef totals;
NO3_amb in mechanistic mode: the box-run inflow nitrate) are not sampled, but their MISSING values are flagged with the
others.

Temperature and salinity may be given as series over part of the year (Chen mesocosms): outside the sampled span
they are either interpolated across the gap to the next year ('periodic') or held at the last measured value ('hold');
months whose time (or equilibration time, t + lag) falls outside the span are flagged as not measured.

## 6. Monte Carlo and sensitivity

Seeded PRNG (documented algorithm), N runs (default 2000), executed in a Web Worker for the UI and synchronously in tests.
Per run: monthly engine calls for β, ψ, τ_eq (recomputed every draw — ψ is never sampled independently).
Outputs: distributions of every ledger term; percentiles 2.5/25/50/75/97.5; mean; P(net removal > 0); Spearman rank
correlation of each parameter with the net atmospheric effect; one-at-a-time tornado (p10 → p90 of each parameter with
the others at their medians); sign-flip table (P(removal) with the parameter in its bottom vs top quintile).

## 7. Anomaly tools (`src/models/reef/anomaly.ts`)

**Compare event explanations** uses the 18 Table 5 reef-minus-control contrasts. The two reaction budgets fit
nonnegative amounts of shell formation and either aerobic respiration (at fixed TA) or Redfield production
(on nitrate or ammonium). When an exact fit needs a negative amount, the view reports the nearest feasible
fit with equal weights for TA and DIC. Oxygen is held out of both fits. The displayed residual is observed
minus predicted. Conservative mixing uses control and independently supplied endmember salinities to solve
for the mass fraction. Its oxygen prediction requires both source waters' dissolved oxygen concentrations.

Each pair stores its own nutrient supply, mixing endmember and optional oxygen override. An estimated ΔAOU
from Tomasetti et al. Figure 8b can be replaced using local discrete `carbchem.csv` observations or a manual
entry. Estimated shell formation time uses the transit-time kernel's assumed calcification rate. The event
comparison assesses consistency with a sampling event and makes no estimate of annual air–sea carbon flux.

- Transit-time kernel (critique G4-1, synthesis E16): ΔTA = −2·G_season/(M_CaCO₃·h·ρ)·(L/u) and the matching ΔDIC,
  ΔpH, ΔΩ via the engine, over distributions of u, h, L, seasonal multiplier. Every input stays inside its physical
  limits, in the kernel and over the whole range of its Monte Carlo distribution (u, h, L, m_s > 0; G ≥ 0; the
  distribution editor and the core apply the same test, reading an untruncated normal as reaching mean ± 4 SD);
  "Fixed (central value)" uses the input's value in the point kernel. An anomaly that would remove all of the base
  water's TA or DIC is an error, never a result (the kernel is linear in L/u with no depletion limit); a Monte Carlo
  stops at the first such draw and names its inputs (no draw is dropped).
- Two-vector decomposition of reef − control pairs: CaCO₃-eq = −ΔTA/2; DIC_org = ΔDIC − ΔTA/2 (synthesis A3.5).
- Three-tracer closure (ΔTA, ΔDIC, ΔAOU with RQ) → calcification c, aerobic respiration r, anaerobic a (E16f).
- OLS / RMA / inverse-OLS slopes of ΔTA vs ΔDIC with CIs (E16g).
- Data: Tomasetti Table 5 (synthesis E1) bundled as a dataset.

## 8. Presets

Tomasetti Shinnecock SR1/SR2 vs SC (D1; MISSING fields flagged; the seasonal maximum temperature is drawn between the
SC summer mean of night/dawn-biased samples and the warmest sample, since the maximum of the daily-mean cycle cannot be
below the summer mean), Fodrie NC by setting (D2: intertidal sandflat, subtidal sandflat, saltmarsh-fringing;
core-accounting mode with a bootstrap over the Dryad per-reef values; the FOD p.6 count of reefs that lost inorganic C
(3 of 3 subtidal, 8 of 9 fringing) is the count of net-sink reefs, while the data show losses on 2 of 3 and 7 of 9, which
is flagged; so are SM6's construction year and the workbook's carbon basis, 0.11 g C per g CaCO₃ and sediment organic C
only), Team-site template (D12, runs as FOD subtidal/fringing analogue with computed ψ until site
data are entered), Chen mesocosm (D3) for the farm contrast (temperature and salinity measured 8 Jun–6 Oct only: held
at the last measured value outside it; no shell height, so no live-shell stock).

## 9. Required tests

Allometric calcification and live-shell stock through the model E4; Fodrie bookkeeping E18 exactly; Waldbusser TA
budget E19; Chen ledger E20; Moore conversions E21; critique reconciliation E16(a)–(e); carbon and TA conservation of
the incremental ledger; L3 + L5 + Lheld = L4 and L5b + L6 = L5 (bookkeeping identities, true by construction; a closed box
with no gas transfer realises and exports nothing, Lheld = L4); linear ledger vs
box-model integration agree within a few % for small perturbations; ψ_m equals the engine's ψ at an independently
re-solved equilibration state (T_eq from the lag, DIC in equilibrium with the air); f_cf = 1 and f_resp = 0 and no
anaerobic pathways ⇒ net effect = −ψ·G_net (G_net incremental: reef − control, so the counterfactual dissolution of
imported cultch counts); core and mechanistic modes give the same L4 for the same reef (fixed ψ), and at f_diss = 1
with f_cf,shell = 0 the core ledger is Fodrie's netting whatever L_core is; adding biodeposition to a reef whose
biodeposit block nets to 0 raises L4 by the deposited C when f_resp = 1 (no double booking with R_ind); reproducible MC
with a fixed seed; a fixed share keeps its value and the drawn shares fill the remainder.
