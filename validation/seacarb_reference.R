# ======================================================================================================================
# seacarb reference fixtures for the TypeScript carbonate-system engine (src/engine)
#
# Run from the project root (writes validation/fixtures/seacarb_*.csv; ~2 min):
#   "C:/Program Files/R/R-4.5.0/bin/Rscript.exe" validation/seacarb_reference.R          (= npm run validate:seacarb)
# Then: npx vitest run tests/engine.seacarb.test.ts
#
# Sections 3-7 compare the engine's CO2SYS/PyCO2SYS-convention options with seacarb (every documented cause
# harmonized). Section 8 (seacarb_native_*.csv) compares the engine options that reproduce seacarb's own k1k2 = "x",
# "m10", "w14" and kf = "x" logic, where only the general causes (boron rounding, F and Ca atomic weights, fugacity
# term, gas constant) are harmonized.
#
# seacarb 3.4.3 (Gattuso, Epitalon, Lavigne, Orr et al., CRAN; Orr et al. 2015, Biogeosciences 12:1483-1510) is used
# purely as a black-box numerical oracle, in three configurations:
#
#   asis        stock seacarb 3.4.3, exactly as the team calls it in R;
#   harmonized  seacarb 3.4.3 with every documented convention difference (CAUSES below) switched to the engine's
#               convention, by editing only the named constant or expression inside seacarb's own functions, in this R
#               session only (the installed package is never modified). Everything else is seacarb's own code path.
#   variant_*   stock seacarb with ONE cause switched; asis - variant = size of that cause (seacarb_causes.csv).
#
# If the engine agrees with `harmonized` to round-off, the documented causes are the *whole* difference between the
# engine and stock seacarb. Every cause was found by reading seacarb's source (printed with deparse() from the
# installed namespace); each patch asserts that it matched the expected number of places, so a seacarb upgrade
# that changes the code makes this script stop instead of silently comparing something else.
#
# Conventions of the CSV files (header comment lines start with '#'):
#   T degC, S practical salinity, P_bar = seacarb hydrostatic pressure in BAR (engine pressure in dbar = 10 * P_bar),
#   Patm = 1 atm unless stated; concentrations umol/kg (seacarb returns mol/kg; multiplied by 1e6 here),
#   pCO2/fCO2 uatm, constants mol/kg (as seacarb; K's on the row's pH scale, Ks and Kf_free on the free scale),
#   buffesm factors mol/kg, buffer() factors in seacarb units. Numbers are written with 17 significant digits.
#   Option codes are seacarb's: k1k2 l r cw mp2 m02 m06 m10 w14 p18 s20 sb21 x; kf pf dg x; ks d k; b u74 l10 k18;
#   pHscale T SWS F. Columns k1k2_resolved / kf_resolved give the option that seacarb's "x" picks for that row.
#
# Inputs are deterministic (Mersenne-Twister, seed 20261202).
# ======================================================================================================================

suppressPackageStartupMessages(library(seacarb))
local({
  v <- as.character(packageVersion("seacarb"))
  if (v != "3.4.3") stop("This script documents seacarb 3.4.3 internals (found seacarb ", v, "). Re-read the seacarb ",
                         "sources and update the CAUSES before regenerating the fixtures.")
})
options(warn = 1, scipen = 0)
RNGkind("Mersenne-Twister", "Inversion", "Rejection")
set.seed(20261202L)

script_dir <- local({
  a <- commandArgs(trailingOnly = FALSE)
  f <- sub("^--file=", "", a[grep("^--file=", a)])
  if (length(f) == 1L) dirname(normalizePath(f)) else "validation"
})
OUT <- file.path(script_dir, "fixtures")
dir.create(OUT, showWarnings = FALSE, recursive = TRUE)

NS <- asNamespace("seacarb")
sc <- function(name) get(name, envir = NS) # always the namespace copy (patched when a cause is switched)

META <- c(
  "generator: validation/seacarb_reference.R",
  sprintf("seacarb %s (SolveSAPHE %s, oce %s); %s", packageVersion("seacarb"), packageVersion("SolveSAPHE"),
          packageVersion("oce"), R.version.string),
  "units: T degC, P_bar = seacarb hydrostatic pressure in bar (engine dbar = 10*P_bar), Patm atm, concentrations umol/kg, pCO2/fCO2 uatm",
  "columns asis.* = stock seacarb 3.4.3; harm.* = seacarb with the documented conventions switched to the engine's (see seacarb_causes.csv)"
)

# ======================================================================================================================
# 1. Patch machinery: walk a function body and replace exactly-matching sub-expressions
# ======================================================================================================================
walk <- function(e, f, counter) {
  r <- f(e)
  if (!is.null(r)) {
    counter$n <- counter$n + 1L
    return(r$value)
  }
  if (is.call(e)) {
    for (i in seq_along(e)) {
      if (identical(e[[i]], quote(expr = )) || is.null(e[[i]])) next
      e[[i]] <- walk(e[[i]], f, counter)
    }
  }
  e
}

#' Replace sub-expressions of `fun`'s body; stop unless exactly `expect` replacements were made.
edit_fun <- function(fun, f, expect, label) {
  counter <- new.env()
  counter$n <- 0L
  b <- walk(body(fun), f, counter)
  if (counter$n != expect) {
    stop(sprintf("patch '%s': expected %d match(es) in seacarb code, found %d", label, expect, counter$n))
  }
  body(fun) <- b
  fun
}
# numeric literal `from` -> `to`
lit <- function(from, to) {
  function(e) if (is.numeric(e) && length(e) == 1L && identical(as.numeric(e), from)) list(value = to) else NULL
}
# whole expression (given as source text) -> other expression
ceq <- function(from, to) {
  from <- str2lang(from)
  to <- str2lang(to)
  function(e) if (identical(e, from)) list(value = to) else NULL
}
# symbol -> constant value
sym_value <- function(sym, value) {
  s <- as.name(sym)
  function(e) if (is.symbol(e) && identical(e, s)) list(value = value) else NULL
}
# (1 - x)^2 -> 1 (the cross-virial mole-fraction factor of the Weiss 1974 fugacity factor)
one_minus_x_sq <- function(e) {
  if (is.call(e) && identical(e[[1]], as.name("^")) && identical(e[[3]], 2) && is.call(e[[2]]) &&
      identical(e[[2]][[1]], as.name("(")) && is.call(e[[2]][[2]]) && identical(e[[2]][[2]][[1]], as.name("-")) &&
      identical(e[[2]][[2]][[2]], 1)) list(value = 1) else NULL
}
# carb(...) / carbfull(...) without a gas argument -> same call with gas = "standard"
add_gas_standard <- function(e) {
  if (is.call(e) && (identical(e[[1]], as.name("carb")) || identical(e[[1]], as.name("carbfull"))) &&
      is.null(e[["gas"]])) {
    e[["gas"]] <- "standard"
    list(value = e)
  } else NULL
}

PATCHED <- c("Pcorrect", "calculate_carb", "Kf", "kconv", "buffer", "buffesm", "bor", "Ks", "K1", "K2", "Kn", "K2si",
             "pHconv", "derivnum")
ORIG <- mget(PATCHED, envir = NS)

#' Clegg & Whitfield (1995), GCA 59:2403-2421, eq. 18: pK of NH4+ on the total scale in mol/kg-H2O
#' (t -2 to 40 degC, S 0-40), converted to mol/kg-SW with (1 - 0.001005 S) (DOE 1994 ch. 5). This is the
#' CO2SYS v3 / PyCO2SYS 1.8 default used by the engine; seacarb's Kn() is Yao & Millero (1995), seawater scale.
#' The total->SWS factor at 1 atm, the pressure correction (Millero 1995, seacarb Pcoeffs row "Kn") and the
#' SWS->chosen-scale factor are seacarb's, exactly as in seacarb's own Kn()/Khs().
Kn_cw95 <- function(S = 35, T = 25, P = 0, pHscale = "T", kSWS2scale = "x", warn = "y") {
  nK <- max(length(S), length(T), length(P), length(pHscale))
  if (length(S) != nK) S <- rep(S[1], nK)
  if (length(T) != nK) T <- rep(T[1], nK)
  if (length(P) != nK) P <- rep(P[1], nK)
  TK <- T + 273.15
  pK <- 9.244605 - 2729.33 * (1 / 298.15 - 1 / TK) + (0.04203362 - 11.24742 / TK) * S^0.25 +
    (-13.6416 + 1.176949 * TK^0.5 - 0.02860785 * TK + 545.4834 / TK) * S^0.5 +
    (-0.1462507 + 0.0090226468 * TK^0.5 - 0.0001471361 * TK + 10.5425 / TK) * S^1.5 +
    (0.004669309 - 0.0001691742 * TK^0.5 - 0.5677934 / TK) * S^2 + (-2.354039e-05 + 0.009698623 / TK) * S^2.5
  Kn <- 10^(-pK) * (1 - 0.001005 * S)
  # carb()/carbfull(), buffer() and buffesm() all define ktotal2SWS_P0 (1-atm total->SWS factor of the call's
  # kf/ks options) before calling Kn().
  t2s <- get("ktotal2SWS_P0", envir = parent.frame())
  if (length(t2s) != nK) t2s <- rep(t2s[1], nK)
  Kn <- Pcorrect(Kvalue = Kn * t2s, Ktype = "Kn", T = T, S = S, P = P, pHscale = "SWS", warn = warn)
  if (missing(kSWS2scale) || kSWS2scale[1] == "x") stop("Kn_cw95 needs kSWS2scale (called from carb/buffer/buffesm)")
  f <- kSWS2scale
  if (length(f) != nK) f <- rep(f[1], nK)
  as.numeric(Kn * f)
}
environment(Kn_cw95) <- NS

K2si_zero <- function(S = 35, T = 25, P = 0, pHscale = "T", kSWS2scale = "x", ktotal2SWS_P0 = "x") {
  rep(0, max(length(S), length(T), length(P), length(pHscale)))
}

#' Exact d([H+]F + [HSO4-] (+ [HF]))/d[H+] for the species that buffesm()/buffer() lump into the [H+] term of the
#' working scale: on the total scale [H+]T stands for [H+]F + [HSO4-] (HF is explicit), on the seawater scale [H+]SWS
#' stands for [H+]F + [HSO4-] + [HF], on the free scale both are explicit (factor 1). seacarb uses 1 (i.e. it
#' differentiates [H+]T = [H+]F (1 + ST/KS) as if [HSO4-] = ST [H+]F / KS); the exact factor follows from
#' [HSO4-] = ST hF/(KS + hF), [HF] = FT hF/(KF + hF), hF = h/(1 + ST/KS [+ FT/KF]) (Dickson 1984; DOE 1994 ch. 2).
h_term_factor <- function(h, pHscale, ST, Ks, FT, Kff) {
  aT <- 1 + ST / Ks
  aS <- 1 + ST / Ks + FT / Kff
  fT <- (1 + ST * Ks / (Ks + h / aT)^2) / aT
  fS <- (1 + ST * Ks / (Ks + h / aS)^2 + FT * Kff / (Kff + h / aS)^2) / aS
  ifelse(pHscale == "T", fT, ifelse(pHscale == "SWS", fS, 1))
}
H_TERM <- as.call(list(h_term_factor, quote(h), quote(pHscale), quote(ST), quote(Ks), quote(FT), quote(Kff)))

# Pressure coefficients of KH2S used by CO2SYS/PyCO2SYS and the engine: Millero (1983) seawater values
# (Millero 1995 Table 9 lists fresh-water values with the sign of b0 flipped; CO2SYS.m comments).
PCOEFFS_ENGINE <- local({
  p <- seacarb::Pcoeffs
  i <- which(p$K == "Khs")
  if (length(i) != 1L) stop("Pcoeffs has no single Khs row")
  p[i, c("a0", "a1", "a2", "b0", "b1", "b2")] <- c(-11.07, -0.009, -0.000942, -0.00289, 0.000054, 0)
  p
})

# ----------------------------------------------------------------------------------------------------------------------
# Documented causes (seacarb 3.4.3 code -> engine convention). Each entry: id, where it acts, description.
# ----------------------------------------------------------------------------------------------------------------------
CAUSES <- data.frame(
  id = c("boron_u74", "boron_l10", "boron_k18", "total_fluoride", "total_calcium", "fugacity_xco2", "gas_constant",
         "khoo_molality", "khoo_ionic_strength", "m10_w14_scale_fits", "sb21_k1", "knh4", "kh2s_pressure", "k2si",
         "buffer_gas_potential", "buffer_h_terms", "derivnum_k_step"),
  description = c(
    "bor(b='u74'): 0.1284 mg/kg x S / 10.811 = 1.18768e-5 S mol/kg; engine (CO2SYS) 0.0004157 S/35 = 1.18771e-5 S (Uppstrom 1974): TB -2.94e-5 relative",
    "bor(b='l10'): 0.1336 mg/kg x S / 10.811; engine 0.0004326 S/35 (Lee et al. 2010, B/Cl = 0.2414 mg/g): TB -1.8e-4 relative",
    "bor(b='k18'): (11.405 S + 11.869) umol/kg; engine (10.838 S + 13.821) umol/kg as published by Kulinski et al. (2018, Mar. Chem. 204:11-19)",
    "total fluoride (Riley 1965, F/Cl = 6.7e-5): F atomic weight 18.9984 in seacarb, 18.998 in CO2SYS/PyCO2SYS/engine: TF +2.1e-5 relative",
    "total calcium (Riley & Tongudai 1967, Ca/Cl = 0.02128): Ca atomic weight 40.078 (IUPAC) in seacarb, 40.087 in CO2SYS/PyCO2SYS/engine: Ca and Omega +2.2456e-4 relative",
    "fugacity factor (Weiss 1974): seacarb keeps the (1 - xCO2)^2 factor of the cross-virial term with xCO2 ~ fCO2 or pCO2 (atm); CO2SYS/PyCO2SYS/engine drop it",
    "gas constant: seacarb Pcorrect R = 83.14472 cm3 bar/(K mol) (CODATA 2006) and 82.05736 cm3 atm/(K mol) in the fugacity factor; engine 83.14462618 (CODATA 2018)",
    "Ks(ks='k') (Khoo et al. 1977): seacarb omits the mol/kg-H2O -> mol/kg-SW factor (1 - 0.001005 S) applied by CO2SYS/PyCO2SYS/engine",
    "Ks(ks='k'): seacarb ionic strength 0.7227 x 27.57 S/(1000 - 1.0016 S); engine DOE (1994) 19.924 S/(1000 - 1.005 S)",
    "K1/K2 k1k2='m10','w14' (and 'x' -> 'w14'): at P = 0 on the total/free scale seacarb uses the separately published total-/free-scale fits; the engine options millero2010/waters2014 (CO2SYS/PyCO2SYS convention) always convert the seawater-scale fit (millero2010_seacarb/waters2014_seacarb/seacarb_auto reproduce seacarb: see the native fixtures)",
    "K1 k1k2='sb21': seacarb uses Waters et al. (2014) K1 with the 'w14' scale-dependent fit selection; engine (PyCO2SYS opt 17) always uses the WMW14 total-scale K1",
    "Kn(): seacarb Yao & Millero (1995) seawater scale; engine Clegg & Whitfield (1995) total scale (CO2SYS v3 / PyCO2SYS default)",
    "KH2S pressure correction: seacarb Pcoeffs a0..b1 = -14.80, 0.0020, -0.400e-3, +2.89e-3, 0.054e-3 (Millero 1995 Table 9); engine Millero (1983) -11.07, -0.009, -0.000942, -2.89e-3, 0.054e-3",
    "carbfull()/buffer()/buffesm() with NH4t or HSt > 0 include the 2nd dissociation of silicic acid (seacarb K2si()); the engine (as CO2SYS/PyCO2SYS) has only the first",
    "buffer()/buffesm() call carb() with its default gas = 'potential' (not selectable): at P > 0 an input pCO2 is read as potential pCO2; engine pCO2 is 'standard' (in-situ T, 1 atm)",
    "buffesm()/buffer(): on the total and seawater scales d([H+]F + [HSO4-] (+ [HF]))/dln[H+] is approximated by [H+]; the engine differentiates every alkalinity term exactly (difference ~2 hF^2 (ST/KS^2 + FT/KF^2); amplified at low pH by the cancellation in gammaDIC = DIC - Alkc^2/S)",
    "errors(): derivnum perturbs each K by +/- 1e-3 x a fixed typical value (K0 0.034, K1 1.2e-6, K2 8.3e-10, Kb 2.1e-9, Kw 3.1e-14, Kspa 6.7e-7, Kspc 4.3e-7, TB 4.157e-4 mol/kg): central-difference truncation grows where K << Kref; harmonized step factor 1e-5"
  ),
  stringsAsFactors = FALSE
)
CONVENTIONS <- setdiff(CAUSES$id, "derivnum_k_step") # physical/chemical conventions (all fixtures)

#' Restore stock seacarb, then switch the listed causes to the engine's convention.
apply_conventions <- function(causes = character(0)) {
  bad <- setdiff(causes, CAUSES$id)
  if (length(bad)) stop("unknown cause(s): ", paste(bad, collapse = ", "))
  F <- ORIG
  has <- function(id) id %in% causes
  if (has("boron_u74")) F$bor <- edit_fun(F$bor, ceq("bor_u74 <- 0.1284 * S", "bor_u74 <- 0.0004157 * S/35 * 10811"), 1, "boron_u74")
  if (has("boron_l10")) F$bor <- edit_fun(F$bor, ceq("bor_l10 <- 0.1336 * S", "bor_l10 <- 0.0004326 * S/35 * 10811"), 1, "boron_l10")
  if (has("boron_k18")) F$bor <- edit_fun(F$bor, ceq("bor_k18 <- (11.405 * S + 11.869) * 10.811 * 10^-3",
                                                     "bor_k18 <- (10.838 * S + 13.821) * 10.811 * 10^-3"), 1, "boron_k18")
  if (has("total_fluoride")) {
    n_ft <- c(calculate_carb = 1L, Kf = 1L, kconv = 1L, Pcorrect = 2L, buffer = 2L, buffesm = 2L, pHconv = 1L)
    for (nm in names(n_ft)) F[[nm]] <- edit_fun(F[[nm]], lit(18.9984, 18.998), n_ft[[nm]], paste0("total_fluoride/", nm))
  }
  if (has("total_calcium")) F$calculate_carb <- edit_fun(F$calculate_carb, lit(40.078, 40.087), 1, "total_calcium")
  if (has("fugacity_xco2")) F$calculate_carb <- edit_fun(F$calculate_carb, one_minus_x_sq, 12, "fugacity_xco2")
  if (has("gas_constant")) {
    F$Pcorrect <- edit_fun(F$Pcorrect, lit(83.14472, 83.14462618), 1, "gas_constant/Pcorrect")
    F$calculate_carb <- edit_fun(F$calculate_carb, lit(82.05736, 83.14462618 / 1.01325), 12, "gas_constant/fugacity")
  }
  if (has("khoo_molality")) F$Ks <- edit_fun(F$Ks, ceq("Ks_k <- 1/beta", "Ks_k <- (1 - 0.001005 * S)/beta"), 1, "khoo_molality")
  if (has("khoo_ionic_strength")) F$Ks <- edit_fun(F$Ks, ceq("I <- I35 * (27.57 * S)/(1000 - 1.0016 * S)", "I <- iom0"), 1, "khoo_ionic_strength")
  m10w14 <- has("m10_w14_scale_fits")
  sb21 <- has("sb21_k1")
  if (m10w14) {
    for (nm in c("K1", "K2")) {
      F[[nm]] <- edit_fun(F[[nm]], ceq('is_m10_SWS <- is_m10 & (pHscale == "SWS" | P > 0)', "is_m10_SWS <- is_m10"), 1, "m10/SWS")
      F[[nm]] <- edit_fun(F[[nm]], ceq('is_m10_T <- is_m10 & (pHscale == "T" & P == 0)', "is_m10_T <- is_m10 & FALSE"), 1, "m10/T")
      F[[nm]] <- edit_fun(F[[nm]], ceq('is_m10_F <- is_m10 & (pHscale == "F" & P == 0)', "is_m10_F <- is_m10 & FALSE"), 1, "m10/F")
    }
    F$K2 <- edit_fun(F$K2, ceq('is_w14_SWS <- is_w14 & (pHscale == "SWS" | P > 0)', "is_w14_SWS <- is_w14"), 1, "w14/SWS")
    F$K2 <- edit_fun(F$K2, ceq('is_w14_T <- is_w14 & (pHscale == "T" & P == 0)', "is_w14_T <- is_w14 & FALSE"), 1, "w14/T")
    F$K2 <- edit_fun(F$K2, ceq('is_w14_F <- is_w14 & (pHscale == "F" & P == 0)', "is_w14_F <- is_w14 & FALSE"), 1, "w14/F")
  }
  if (m10w14 || sb21) {
    # K1(): is_w14 covers 'w14' and 'sb21'; rebuild each selector as (w14 part) | (sb21 part)
    cond <- c(SWS = '(pHscale == "SWS" | P > 0)', T = '(pHscale == "T" & P == 0)', F = '(pHscale == "F" & P == 0)')
    for (sc_ in names(cond)) {
      w <- if (m10w14) (if (sc_ == "SWS") 'k1k2 == "w14"' else "FALSE") else sprintf('(k1k2 == "w14") & %s', cond[[sc_]])
      s <- if (sb21) (if (sc_ == "T") 'k1k2 == "sb21"' else "FALSE") else sprintf('(k1k2 == "sb21") & %s', cond[[sc_]])
      F$K1 <- edit_fun(F$K1, ceq(sprintf("is_w14_%s <- is_w14 & %s", sc_, cond[[sc_]]),
                                 sprintf("is_w14_%s <- (%s) | (%s)", sc_, w, s)), 1, paste0("K1 w14/sb21 ", sc_))
    }
  }
  if (has("knh4")) F$Kn <- Kn_cw95
  if (has("kh2s_pressure")) F$Pcorrect <- edit_fun(F$Pcorrect, sym_value("Pcoeffs", PCOEFFS_ENGINE), 14, "kh2s_pressure")
  if (has("k2si")) F$K2si <- K2si_zero
  if (has("buffer_gas_potential")) {
    F$buffer <- edit_fun(F$buffer, add_gas_standard, 2, "buffer_gas_potential/buffer")
    F$buffesm <- edit_fun(F$buffesm, add_gas_standard, 2, "buffer_gas_potential/buffesm")
  }
  if (has("buffer_h_terms")) {
    segle <- str2lang("SegleC = (HCO3 + 4 * CO3 + (h * Borate/(Kb + h)) + h + oh)")
    segle_exact <- segle
    segle_exact[[3]][[2]][[2]][[3]] <- call("*", quote(h), H_TERM) # ... + h * factor + oh
    F$buffesm <- edit_fun(F$buffesm, function(e) if (identical(e, segle)) list(value = segle_exact) else NULL, 1,
                          "buffer_h_terms/buffesm")
    wbw <- str2lang("wbw <- -((-Kb * BOR)/((h + Kb) * (h + Kb))) - (-Kw/((h) * (h))) + 1")
    wbw_exact <- wbw
    wbw_exact[[3]][[3]] <- as.call(list(h_term_factor, quote(h), quote(pHscale), quote(ST), quote(Ks), quote(FT), quote(Kff)))
    F$buffer <- edit_fun(F$buffer, function(e) if (identical(e, wbw)) list(value = wbw_exact) else NULL, 1,
                         "buffer_h_terms/buffer")
  }
  if (has("derivnum_k_step")) {
    F$derivnum <- edit_fun(F$derivnum, ceq("perturbation = K[index] * 0.001", "perturbation = K[index] * 1e-05"), 1, "derivnum_k_step")
  }
  for (nm in PATCHED) utils::assignInNamespace(nm, F[[nm]], ns = "seacarb")
  invisible(causes)
}

# ======================================================================================================================
# 2. Helpers: domains, sampling, running seacarb by groups, CSV output
# ======================================================================================================================
# Published validity ranges as encoded in seacarb 3.4.3's own warnings: c(Tmin, Tmax, Smin, Smax)
K1K2_DOMAIN <- list(
  l = c(2, 35, 19, 43), r = c(0, 45, 5, 45), cw = c(0.2, 30, 0, 40), mp2 = c(0, 45, 5, 42), m02 = c(-1.6, 35, 34, 37),
  m06 = c(1, 50, 0.1, 50), m10 = c(0, 50, 1, 50), w14 = c(0, 50, 1, 50), p18 = c(-6, 25, 33, 100),
  s20 = c(-1.7, 31.8, 30.7, 37.6), sb21 = c(15, 35, 19.6, 41), x = c(-Inf, Inf, -Inf, Inf)
)
KF_DOMAIN <- list(pf = c(9, 33, 10, 40), dg = c(-Inf, Inf, -Inf, Inf), x = c(-Inf, Inf, -Inf, Inf))
KS_DOMAIN <- list(d = c(0, 45, 5, 45), k = c(5, 40, 20, 45))
GLOBAL <- c(0, 35, 5, 40) # requested domain: T 0-35 degC, S 5-40
K1K2_OPTIONS <- c("l", "r", "cw", "mp2", "m02", "m06", "m10", "w14", "p18", "s20", "sb21", "x")
FLAGS <- c(15, 8, 9, 21, 24, 25)
FLAG_TYPES <- list(`15` = c("ALK", "DIC"), `8` = c("pH", "ALK"), `9` = c("pH", "DIC"), `21` = c("pCO2", "pH"),
                   `24` = c("pCO2", "ALK"), `25` = c("pCO2", "DIC"))

domain_of <- function(k1k2, kf, ks, lim = GLOBAL) {
  d <- lim
  for (r in list(K1K2_DOMAIN[[k1k2]], KF_DOMAIN[[kf]], KS_DOMAIN[[ks]])) {
    d <- c(max(d[1], r[1]), min(d[2], r[2]), max(d[3], r[3]), min(d[4], r[4]))
  }
  if (d[1] >= d[2] || d[3] >= d[4]) stop("empty T/S domain for ", k1k2, "/", kf, "/", ks)
  d
}
# seacarb's resolution of the "x" options (K1()/K2(): is_outrange; Kf(): is_outrange)
resolve_k1k2 <- function(k1k2, T, S) {
  k1k2 <- rep_len(k1k2, length(T))
  ifelse(k1k2 == "x", ifelse(T > 35 | T < 2 | S < 19 | S > 43, "w14", "l"), k1k2)
}
resolve_kf <- function(kf, T, S) {
  kf <- rep_len(kf, length(T))
  ifelse(kf == "x", ifelse(T > 33 | T < 10 | S < 10 | S > 40, "dg", "pf"), kf)
}

#' Sample T, S, P (bar) and water for a data frame of row specs (columns k1k2, kf, ks, pclass[, smax]).
sample_rows <- function(spec, ta = c(600, 3000), dic_ratio = c(0.80, 1.04), pt = c(0, 3), sit = c(0, 60)) {
  n <- nrow(spec)
  spec$T <- spec$S <- spec$P_bar <- numeric(n)
  for (i in seq_len(n)) {
    lim <- GLOBAL
    if (!is.null(spec$smax)) lim[4] <- spec$smax[i]
    d <- domain_of(spec$k1k2[i], spec$kf[i], spec$ks[i], lim)
    spec$T[i] <- runif(1, d[1], d[2])
    spec$S[i] <- runif(1, d[3], d[4])
    spec$P_bar[i] <- switch(spec$pclass[i], surface = 0, shallow = runif(1, 0.5, 20), deep = runif(1, 20, 500))
  }
  spec$TA <- runif(n, ta[1], ta[2])
  spec$DIC <- spec$TA * runif(n, dic_ratio[1], dic_ratio[2])
  spec$Pt <- runif(n, pt[1], pt[2])
  spec$Sit <- runif(n, sit[1], sit[2])
  spec$k1k2_resolved <- resolve_k1k2(spec$k1k2, spec$T, spec$S)
  spec$kf_resolved <- resolve_kf(spec$kf, spec$T, spec$S)
  spec
}

# engine units -> seacarb units (type is a scalar: not ifelse(), which would return a length-1 result)
to_sc <- function(type, v) {
  stopifnot(length(type) == 1L)
  if (type %in% c("ALK", "DIC")) v * 1e-6 else v
}

#' Run `fun(sub)` on groups of rows sharing k1k2 and flag (seacarb 3.4.3 K1()/K2() mis-index "cw" when a vector
#' call mixes k1k2 options; and derivnum() drops input columns per call), plus any extra keys. `fun` returns a data
#' frame with one row per input row.
by_group <- function(df, fun, keys = c("k1k2", "flag")) {
  key <- do.call(paste, c(df[keys], sep = "|"))
  res <- NULL
  for (k in unique(key)) {
    idx <- which(key == k)
    r <- fun(df[idx, , drop = FALSE])
    if (nrow(r) != length(idx)) stop("group ", k, ": ", nrow(r), " results for ", length(idx), " rows")
    if (is.null(res)) {
      res <- r[rep(NA_integer_, nrow(df)), , drop = FALSE]
      rownames(res) <- NULL
    }
    res[idx, ] <- r
  }
  res
}

CARB_OUT <- c("pH", "CO2", "fCO2", "pCO2", "HCO3", "CO3", "DIC", "ALK", "OmegaAragonite", "OmegaCalcite")
UMOL <- c("CO2", "HCO3", "CO3", "DIC", "ALK")

run_carb <- function(df) {
  by_group(df, function(g) {
    t <- FLAG_TYPES[[as.character(g$flag[1])]]
    r <- suppressWarnings(sc("carb")(
      flag = g$flag, var1 = to_sc(t[1], g$var1), var2 = to_sc(t[2], g$var2), S = g$S, T = g$T, Patm = 1, P = g$P_bar,
      Pt = g$Pt * 1e-6, Sit = g$Sit * 1e-6, k1k2 = g$k1k2, kf = g$kf, ks = g$ks, pHscale = g$pHscale, b = g$b,
      gas = "standard", warn = "n"
    ))
    out <- r[, CARB_OUT]
    for (q in UMOL) out[[q]] <- out[[q]] * 1e6
    out
  })
}

fmt <- function(x) {
  if (is.character(x)) return(x)
  if (is.logical(x)) x <- as.numeric(x)
  out <- sprintf("%.17g", x)
  out[is.na(x)] <- "NA"
  out
}
write_fixture <- function(df, name, notes = character(0)) {
  path <- file.path(OUT, name)
  bad <- vapply(df, function(col) is.character(col) && any(grepl("[,\"\n]", col)), logical(1))
  if (any(bad)) stop("CSV field with comma/quote/newline in ", name, ": ", paste(names(df)[bad], collapse = ", "))
  con <- file(path, open = "wb")
  on.exit(close(con))
  lines <- c(paste("#", c(META, notes)), paste(names(df), collapse = ","), do.call(paste, c(lapply(df, fmt), sep = ",")))
  writeLines(lines, con, sep = "\n")
  cat(sprintf("wrote %s (%d rows, %.2f MB) [%.0f s]\n", path, nrow(df), file.size(path) / 1e6,
              (proc.time() - T_START)[["elapsed"]]))
}
T_START <- proc.time()

prefix <- function(df, p) {
  names(df) <- paste0(p, ".", names(df))
  df
}

#' Logical matrix rows x causes: does switching that cause alone change any of `quantities` by more than `thr`
#' (relative; absolute for `absolute` quantities)? Used to list the causes active in each fixture row.
active_matrix <- function(asis, variants, quantities, absolute = character(0), thr = 1e-12) {
  act <- matrix(FALSE, nrow(asis), length(variants), dimnames = list(NULL, names(variants)))
  for (cid in names(variants)) {
    for (q in quantities) {
      a <- asis[[q]]
      d <- abs(variants[[cid]][[q]] - a)
      m <- if (q %in% absolute) d else ifelse(a != 0, d / abs(a), ifelse(d == 0, 0, Inf))
      m[is.na(m)] <- 0
      act[, cid] <- act[, cid] | m > thr
    }
  }
  act
}
active_list <- function(act) apply(act, 1, function(r) if (any(r)) paste(colnames(act)[r], collapse = ";") else "none")

#' Effect of every cause on every quantity: max |asis - variant| over rows (pH and pH-like quantities absolute).
cause_summary <- function(fixture, ids, asis, variants, quantities, absolute = character(0)) {
  rows <- list()
  for (cid in names(variants)) {
    v <- variants[[cid]]
    for (q in quantities) {
      a <- asis[[q]]
      d <- v[[q]] - a
      ok <- is.finite(d)
      rel <- ifelse(a != 0, abs(d) / abs(a), ifelse(d == 0, 0, Inf))
      metric <- if (q %in% absolute) abs(d) else rel
      affected <- ok & metric > (if (q %in% absolute) 1e-13 else 1e-13)
      w <- if (any(ok)) which.max(ifelse(ok, metric, -Inf)) else NA_integer_
      rows[[length(rows) + 1L]] <- data.frame(
        fixture = fixture, cause = cid, quantity = q, measure = if (q %in% absolute) "absolute" else "relative",
        rows = sum(ok), affected_rows = sum(affected), max_abs = if (any(ok)) max(abs(d[ok])) else NA_real_,
        max_rel = if (any(ok)) max(rel[ok]) else NA_real_, worst_id = if (is.na(w)) NA_integer_ else ids[w],
        stringsAsFactors = FALSE
      )
    }
  }
  do.call(rbind, rows)
}

# ======================================================================================================================
# 3. Systems: carb() for the six input pairs x every k1k2 option x pH scale, plus kf/ks/b variants and brackish water
# ======================================================================================================================
cat("== systems\n")
specA <- expand.grid(rep = 1:4, flag = FLAGS, pHscale = c("T", "SWS", "F"), k1k2 = K1K2_OPTIONS, stringsAsFactors = FALSE)
specA$kf <- "x"
specA$ks <- "d"
specA$b <- "u74"
specA$pclass <- c("surface", "surface", "shallow", "deep")[specA$rep]
specA$part <- "A_k1k2_scale"
specB <- expand.grid(flag = FLAGS, pHscale = c("T", "SWS", "F"), b = c("u74", "l10", "k18"), ks = c("d", "k"),
                     kf = c("pf", "dg"), stringsAsFactors = FALSE)
specB$k1k2 <- "l"
specB$rep <- 1L
specB$pclass <- rep(c("surface", "deep", "surface", "shallow"), length.out = nrow(specB))
specB$part <- "B_kf_ks_b"
specC <- expand.grid(rep = 1:2, flag = FLAGS, k1k2 = c("m10", "w14", "cw", "x", "r", "mp2", "m06"), stringsAsFactors = FALSE)
specC$pHscale <- "T"
specC$kf <- "x"
specC$ks <- "d"
specC$b <- ifelse(specC$rep == 1L, "u74", "l10")
specC$pclass <- "surface"
specC$smax <- 20
specC$part <- "C_brackish"

sys <- rbind(
  sample_rows(specA[, c("part", "rep", "flag", "k1k2", "kf", "ks", "b", "pHscale", "pclass")]),
  sample_rows(specB[, c("part", "rep", "flag", "k1k2", "kf", "ks", "b", "pHscale", "pclass")]),
  sample_rows(specC[, c("part", "rep", "flag", "k1k2", "kf", "ks", "b", "pHscale", "pclass", "smax")],
              ta = c(400, 2500), pt = c(0, 10), sit = c(0, 200))[, c("part", "rep", "flag", "k1k2", "kf", "ks", "b",
              "pHscale", "pclass", "T", "S", "P_bar", "TA", "DIC", "Pt", "Sit", "k1k2_resolved", "kf_resolved")]
)
sys$id <- seq_len(nrow(sys))

# "truth" state of each water from (TA, DIC) with stock seacarb; the row's input pair is taken from it
apply_conventions()
truth <- run_carb(transform(sys, flag = 15, var1 = TA, var2 = DIC))
src <- list(ALK = sys$TA, DIC = sys$DIC, pH = truth$pH, pCO2 = truth$pCO2)
sys$var1 <- mapply(function(f, i) src[[FLAG_TYPES[[as.character(f)]][1]]][i], sys$flag, seq_len(nrow(sys)))
sys$var2 <- mapply(function(f, i) src[[FLAG_TYPES[[as.character(f)]][2]]][i], sys$flag, seq_len(nrow(sys)))

sys_asis <- run_carb(sys)
apply_conventions(CONVENTIONS)
sys_harm <- run_carb(sys)
sys_var <- list()
for (cid in CONVENTIONS) {
  apply_conventions(cid)
  sys_var[[cid]] <- run_carb(sys)
}
apply_conventions()
if (any(!is.finite(as.matrix(sys_asis))) || any(!is.finite(as.matrix(sys_harm)))) stop("non-finite carb() output")

sys$active_causes <- active_list(active_matrix(sys_asis, sys_var, CARB_OUT, absolute = "pH"))
sys_cols <- c("id", "part", "flag", "k1k2", "k1k2_resolved", "kf", "kf_resolved", "ks", "b", "pHscale", "T", "S",
              "P_bar", "Pt", "Sit", "var1", "var2", "active_causes")
write_fixture(cbind(sys[, sys_cols], prefix(sys_asis, "asis"), prefix(sys_harm, "harm")), "seacarb_systems.csv", c(
  "carb(flag, var1, var2, S, T, Patm = 1, P = P_bar, Pt, Sit, k1k2, kf, ks, pHscale, b, gas = 'standard', warn = 'n')",
  "flags: 15 ALK&DIC, 8 pH&ALK, 9 pH&DIC, 21 pCO2&pH, 24 pCO2&ALK, 25 pCO2&DIC; var1/var2 in umol/kg, pH units or uatm",
  "inputs taken from a stock-seacarb flag-15 solution of the row's (TA, DIC); Pt, Sit umol/kg"
))
causes <- cause_summary("systems", sys$id, sys_asis, sys_var, CARB_OUT, absolute = "pH")

# ======================================================================================================================
# 4. Constants used by carb(): extracted from carbfull() species (so they are exactly the values carb() uses)
# ======================================================================================================================
cat("== constants\n")
cvar <- list(
  list(k1k2 = c("l", "r", "cw", "mp2", "m02", "m06", "m10", "w14", "p18", "s20", "sb21"), pHscale = "T", kf = "dg", ks = "d", b = "u74"),
  list(k1k2 = c("l", "r", "cw", "mp2", "m10", "w14", "sb21"), pHscale = c("SWS", "F"), kf = "dg", ks = "d", b = "u74"),
  list(k1k2 = "l", pHscale = c("T", "SWS"), kf = "pf", ks = "d", b = "u74"),
  list(k1k2 = "l", pHscale = c("T", "SWS", "F"), kf = "dg", ks = "k", b = "u74"),
  list(k1k2 = "l", pHscale = "T", kf = "dg", ks = "d", b = c("l10", "k18"))
)
cgrid <- do.call(rbind, lapply(cvar, function(v) {
  g <- expand.grid(P_bar = c(0, 50, 500), S = c(5, 15, 25, 33, 35, 38, 40), T = c(0, 8, 15, 25, 35), b = v$b, ks = v$ks,
                   kf = v$kf, pHscale = v$pHscale, k1k2 = v$k1k2, stringsAsFactors = FALSE)
  keep <- mapply(function(k, f, s, T, S) {
    d <- domain_of(k, f, s)
    T >= d[1] && T <= d[2] && S >= d[3] && S <= d[4]
  }, g$k1k2, g$kf, g$ks, g$T, g$S)
  g[keep, ]
}))
cgrid <- cgrid[!duplicated(cgrid[, c("k1k2", "pHscale", "kf", "ks", "b", "T", "S", "P_bar")]), ]
cgrid$id <- seq_len(nrow(cgrid))
cgrid$flag <- 15

CONST_OUT <- c("K0", "K1", "K2", "Kb", "Kw", "Ks", "Kf_free", "K1p", "K2p", "K3p", "Ksi", "K2si", "Kn", "Khs", "Kspa",
               "Kspc", "TB", "FT", "ST", "Ca")
run_constants <- function(df) {
  by_group(df, function(g) {
    r <- suppressWarnings(sc("carbfull")(
      flag = 15, var1 = 2300e-6, var2 = 2100e-6, S = g$S, T = g$T, Patm = 1, P = g$P_bar, Pt = 2e-6, Sit = 50e-6,
      k1k2 = g$k1k2, kf = g$kf, ks = g$ks, pHscale = g$pHscale, b = g$b, gas = "standard", NH4t = 10e-6, HSt = 5e-6
    ))
    H <- r$H
    Ks <- H * r$SO4 / r$HSO4 # carbfull: HSO4 = H/(H + Ks) ST with Ks free -> exact Ks
    Kf_scale <- H * r$F / r$HF
    Kf_free <- ifelse(g$pHscale == "T", Kf_scale / (1 + r$ST / Ks),
                      ifelse(g$pHscale == "SWS", (Kf_scale - r$FLUO) / (1 + r$ST / Ks), Kf_scale))
    Kspc <- sc("Kspc")(S = g$S, T = g$T, P = g$P_bar, warn = "n")
    data.frame(
      K0 = r$CO2 / (r$fCO2 * 1e-6), K1 = H * r$HCO3 / r$CO2, K2 = H * r$CO3 / r$HCO3, Kb = H * r$BOH4 / r$BOH3,
      Kw = H * r$OH, Ks = Ks, Kf_free = Kf_free, K1p = H * r$H2PO4 / r$H3PO4, K2p = H * r$HPO4 / r$H2PO4,
      K3p = H * r$PO4 / r$HPO4, Ksi = H * r$SiOOH3 / r$SiOH4, K2si = H * r$SiO2OH2 / r$SiOOH3, Kn = H * r$NH3 / r$NH4,
      Khs = H * r$HS / r$H2S, Kspa = as.numeric(sc("Kspa")(S = g$S, T = g$T, P = g$P_bar, warn = "n")),
      Kspc = as.numeric(Kspc), TB = r$BOR, FT = r$FLUO, ST = r$ST, Ca = r$OmegaCalcite * as.numeric(Kspc) / r$CO3
    )
  }, keys = "k1k2")
}
apply_conventions()
con_asis <- run_constants(cgrid)
# self-check: the extracted constants reproduce carb()'s own speciation
chk <- suppressWarnings(carb(15, 2300e-6, 2100e-6, S = cgrid$S[1], T = cgrid$T[1], P = cgrid$P_bar[1], k1k2 = cgrid$k1k2[1],
                             kf = cgrid$kf[1], ks = cgrid$ks[1], pHscale = cgrid$pHscale[1], b = cgrid$b[1], Pt = 2e-6,
                             Sit = 50e-6, gas = "standard", warn = "n"))
if (abs(chk$HCO3 * 10^(-chk$pH) / chk$CO2 / con_asis$K1[1] - 1) > 1e-13) stop("constant extraction self-check failed")
apply_conventions(CONVENTIONS)
con_harm <- run_constants(cgrid)
con_var <- list()
for (cid in CONVENTIONS) {
  apply_conventions(cid)
  con_var[[cid]] <- run_constants(cgrid)
}
apply_conventions()
cgrid$active_causes <- active_list(active_matrix(con_asis, con_var, CONST_OUT))
write_fixture(cbind(cgrid[, c("id", "k1k2", "kf", "ks", "b", "pHscale", "T", "S", "P_bar", "active_causes")], prefix(con_asis, "asis"),
                    prefix(con_harm, "harm")), "seacarb_constants.csv", c(
  "constants exactly as used inside carb(): extracted from carbfull(15, 2300e-6, 2100e-6, ..., Pt = 2e-6, Sit = 50e-6, NH4t = 10e-6, HSt = 5e-6) species ratios",
  "K1 = H*HCO3/CO2 etc. on the row's pH scale; Ks (from SO4/HSO4) and Kf_free on the free scale; Kspa/Kspc from Kspa()/Kspc(); K0 = CO2/fCO2",
  "TB, FT, ST = carbfull BOR, FLUO, ST (mol/kg); Ca = OmegaCalcite*Kspc/CO3 (mol/kg)"
))
causes <- rbind(causes, cause_summary("constants", cgrid$id, con_asis, con_var, CONST_OUT))

# ======================================================================================================================
# 5. Buffer factors: buffesm() (Egleston et al. 2010, with NH4t and HSt), buffer() (Frankignoulle 1994) and psi()
# ======================================================================================================================
cat("== buffers\n")
bcfg <- data.frame(
  k1k2 = c("l", "l", "m10", "w14", "cw", "sb21", "r", "s20", "x"),
  pHscale = c("T", "T", "T", "SWS", "F", "T", "SWS", "F", "T"),
  kf = c("x", "x", "dg", "dg", "dg", "pf", "pf", "dg", "x"),
  ks = c("d", "d", "d", "d", "k", "d", "d", "d", "d"),
  b = c("u74", "u74", "l10", "u74", "u74", "k18", "u74", "u74", "u74"),
  pclass = c("surface", "deep", "surface", "shallow", "surface", "deep", "deep", "surface", "surface"),
  nh4 = c(0, 0, 1, 0, 1, 0, 1, 0, 0), hs = c(0, 0, 1, 0, 0, 1, 1, 0, 0),
  stringsAsFactors = FALSE
)
bspec <- merge(expand.grid(rep = 1:4, flag = FLAGS, cfg = seq_len(nrow(bcfg))), cbind(cfg = seq_len(nrow(bcfg)), bcfg))
bspec <- bspec[order(bspec$cfg, bspec$flag, bspec$rep), ]
bspec$part <- paste0("cfg", bspec$cfg)
buf <- sample_rows(bspec, ta = c(800, 3000))
buf$NH4t <- ifelse(buf$nh4 == 1, runif(nrow(buf), 1, 30), 0)
buf$HSt <- ifelse(buf$hs == 1, runif(nrow(buf), 1, 30), 0)
buf$carbfull <- as.integer(buf$NH4t > 0 | buf$HSt > 0)
buf$id <- seq_len(nrow(buf))
apply_conventions()
btruth <- run_carb(transform(buf, flag = 15, var1 = TA, var2 = DIC))
bsrc <- list(ALK = buf$TA, DIC = buf$DIC, pH = btruth$pH, pCO2 = btruth$pCO2)
buf$var1 <- mapply(function(f, i) bsrc[[FLAG_TYPES[[as.character(f)]][1]]][i], buf$flag, seq_len(nrow(buf)))
buf$var2 <- mapply(function(f, i) bsrc[[FLAG_TYPES[[as.character(f)]][2]]][i], buf$flag, seq_len(nrow(buf)))

BUF_OUT <- c("gammaDIC", "betaDIC", "omegaDIC", "gammaALK", "betaALK", "omegaALK", "R", "PhiD", "BetaD", "PhiH",
             "psi_buffer", "psi")
run_buffers <- function(df) {
  by_group(df, function(g) {
    t <- FLAG_TYPES[[as.character(g$flag[1])]]
    a <- list(flag = g$flag, var1 = to_sc(t[1], g$var1), var2 = to_sc(t[2], g$var2), S = g$S, T = g$T, Patm = 1,
              P = g$P_bar, Pt = g$Pt * 1e-6, Sit = g$Sit * 1e-6)
    opt <- list(k1k2 = g$k1k2, kf = g$kf, ks = g$ks, pHscale = g$pHscale)
    e <- suppressWarnings(do.call(sc("buffesm"), c(a, list(NH4t = g$NH4t * 1e-6, HSt = g$HSt * 1e-6, b = g$b, warn = "n"), opt)))
    f <- suppressWarnings(do.call(sc("buffer"), c(a, list(NH4t = g$NH4t * 1e-6, HSt = g$HSt * 1e-6, b = g$b, warn = "n"), opt)))
    # psi() has no b, NH4t or HSt arguments (always b = "u74", carb() without NH4/H2S)
    p <- if (all(g$b == "u74") && all(g$carbfull == 0)) as.numeric(suppressWarnings(do.call(sc("psi"), c(a, opt)))) else NA_real_
    data.frame(gammaDIC = e$gammaDIC, betaDIC = e$betaDIC, omegaDIC = e$omegaDIC, gammaALK = e$gammaALK,
               betaALK = e$betaALK, omegaALK = e$omegaALK, R = e$R, PhiD = f$PhiD, BetaD = f$BetaD, PhiH = f$PhiH,
               psi_buffer = -f$PiC / f$PiD, psi = p)
  }, keys = c("k1k2", "flag", "carbfull", "b"))
}
apply_conventions()
buf_asis <- run_buffers(buf)
apply_conventions(CONVENTIONS)
buf_harm <- run_buffers(buf)
buf_var <- list()
for (cid in CONVENTIONS) {
  apply_conventions(cid)
  buf_var[[cid]] <- run_buffers(buf)
}
apply_conventions()
buf$active_causes <- active_list(active_matrix(buf_asis, buf_var, BUF_OUT))
write_fixture(cbind(buf[, c("id", "part", "flag", "k1k2", "k1k2_resolved", "kf", "kf_resolved", "ks", "b", "pHscale",
                            "T", "S", "P_bar", "Pt", "Sit", "NH4t", "HSt", "carbfull", "var1", "var2", "active_causes")],
                    prefix(buf_asis, "asis"), prefix(buf_harm, "harm")), "seacarb_buffers.csv", c(
  "buffesm(flag, var1, var2, S, T, Patm = 1, P, Pt, Sit, NH4t, HSt, k1k2, kf, ks, pHscale, b): gammaDIC..omegaALK in mol/kg, R = Revelle factor",
  "buffer(...): PhiD = dpH/dDIC (TA const), BetaD = dlnpCO2/dlnDIC, PhiH = dpH/d(strong acid), psi_buffer = -PiC/PiD; psi = psi() (rows with b = u74, NH4t = HSt = 0)",
  "carbfull = 1: NH4t or HSt > 0 (seacarb then uses carbfull(), which includes K2si)"
))
causes <- rbind(causes, cause_summary("buffers", buf$id, buf_asis, buf_var, BUF_OUT))

# ======================================================================================================================
# 6. Uncertainty propagation: errors(method = "ga"), one run per source plus all sources together
# ======================================================================================================================
cat("== errors\n")
ecfg <- data.frame(
  k1k2 = c("l", "m10", "w14", "r", "s20", "cw"), pHscale = c("T", "T", "SWS", "F", "T", "T"),
  kf = c("pf", "dg", "dg", "dg", "pf", "dg"), ks = c("d", "d", "d", "d", "d", "k"), b = c("u74", "l10", "u74", "u74", "u74", "u74"),
  pclass = c("surface", "surface", "surface", "surface", "deep", "surface"), smax = c(38, 30, 35, 40, 37, 35),
  stringsAsFactors = FALSE
)
espec <- merge(expand.grid(flag = FLAGS, cfg = seq_len(nrow(ecfg))), cbind(cfg = seq_len(nrow(ecfg)), ecfg))
espec <- espec[order(espec$cfg, espec$flag), ]
espec$part <- paste0("cfg", espec$cfg)
espec$rep <- 1L
ew <- sample_rows(espec, ta = c(1800, 2600), dic_ratio = c(0.85, 0.98), pt = c(0, 2), sit = c(0, 30))
ew$id <- seq_len(nrow(ew))
apply_conventions()
etruth <- run_carb(transform(ew, flag = 15, var1 = TA, var2 = DIC))
esrc <- list(ALK = ew$TA, DIC = ew$DIC, pH = etruth$pH, pCO2 = etruth$pCO2)
U_PAR <- c(ALK = 2, DIC = 2, pH = 0.01, pCO2 = 2) # standard uncertainties in engine units (umol/kg, pH, uatm)
ew$var1 <- mapply(function(f, i) esrc[[FLAG_TYPES[[as.character(f)]][1]]][i], ew$flag, seq_len(nrow(ew)))
ew$var2 <- mapply(function(f, i) esrc[[FLAG_TYPES[[as.character(f)]][2]]][i], ew$flag, seq_len(nrow(ew)))
ew$evar1 <- U_PAR[vapply(ew$flag, function(f) FLAG_TYPES[[as.character(f)]][1], "")]
ew$evar2 <- U_PAR[vapply(ew$flag, function(f) FLAG_TYPES[[as.character(f)]][2], "")]
EPK <- c(K0 = 0.002, K1 = 0.0075, K2 = 0.015, Kb = 0.01, Kw = 0.01, Kspa = 0.02, Kspc = 0.02) # Orr et al. (2018)
E_BT <- 0.02
E_T <- 0.01 # seacarb defaults eT, eS
E_S <- 0.01
COMPONENTS <- c("var1", "var2", names(EPK), "bor", "T", "S", "total")
ERR_OUT <- c("pH", "CO2", "fCO2", "pCO2", "HCO3", "CO3", "DIC", "ALK", "OmegaAragonite", "OmegaCalcite")

run_errors <- function(df) {
  long <- list()
  for (comp in COMPONENTS) {
    res <- by_group(df, function(g) {
      t <- FLAG_TYPES[[as.character(g$flag[1])]]
      on <- function(x) comp %in% c(x, "total")
      epk <- EPK
      epk[!(names(EPK) %in% comp) & comp != "total"] <- 0
      e <- suppressWarnings(sc("errors")(
        flag = g$flag, var1 = to_sc(t[1], g$var1), var2 = to_sc(t[2], g$var2), S = g$S, T = g$T, Patm = 1,
        P = g$P_bar, Pt = g$Pt * 1e-6, Sit = g$Sit * 1e-6,
        evar1 = if (on("var1")) to_sc(t[1], g$evar1) else 0, evar2 = if (on("var2")) to_sc(t[2], g$evar2) else 0,
        eS = if (on("S")) E_S else 0, eT = if (on("T")) E_T else 0, ePt = 0, eSit = 0, epK = unname(epk),
        eBt = if (on("bor")) E_BT else 0, method = "ga", k1k2 = g$k1k2, kf = g$kf, ks = g$ks, pHscale = g$pHscale,
        b = g$b, gas = "standard", warn = "n"
      ))
      out <- as.data.frame(matrix(NA_real_, nrow(g), length(ERR_OUT), dimnames = list(NULL, ERR_OUT)))
      for (q in intersect(ERR_OUT, names(e))) out[[q]] <- e[[q]] * (if (q %in% UMOL) 1e6 else 1)
      out
    })
    long[[comp]] <- res
  }
  long
}
apply_conventions()
err_asis <- run_errors(ew)
apply_conventions(c(CONVENTIONS, "derivnum_k_step"))
err_harm <- run_errors(ew)
err_var <- list()
for (cid in c(CONVENTIONS, "derivnum_k_step")) {
  apply_conventions(cid)
  err_var[[cid]] <- run_errors(ew)
}
apply_conventions()
err_long <- do.call(rbind, lapply(COMPONENTS, function(comp) {
  do.call(rbind, lapply(ERR_OUT, function(q) {
    data.frame(id = ew$id, component = comp, quantity = q, asis = err_asis[[comp]][[q]], harm = err_harm[[comp]][[q]],
               stringsAsFactors = FALSE)
  }))
}))
err_long <- err_long[!is.na(err_long$asis), ]
err_long <- err_long[order(err_long$id, match(err_long$component, COMPONENTS), match(err_long$quantity, ERR_OUT)), ]
err_act <- Reduce(`|`, lapply(COMPONENTS, function(comp) active_matrix(err_asis[[comp]], lapply(err_var, `[[`, comp), ERR_OUT)))
ew$active_causes <- active_list(err_act)
write_fixture(ew[, c("id", "part", "flag", "k1k2", "kf", "ks", "b", "pHscale", "T", "S", "P_bar", "Pt", "Sit", "var1",
                     "var2", "evar1", "evar2", "active_causes")], "seacarb_errors_inputs.csv", c(
  "errors(flag, var1, var2, S, T, Patm = 1, P, Pt, Sit, evar1, evar2, eS, eT, ePt = 0, eSit = 0, epK, eBt, method = 'ga', k1k2, kf, ks, pHscale, b, gas = 'standard')",
  sprintf("epK (pK0, pK1, pK2, pKb, pKw, pKspa, pKspc) = %s; eBt = %g (relative); eT = %g degC; eS = %g; evar1/evar2 in engine units (umol/kg, pH, uatm)",
          paste(EPK, collapse = ", "), E_BT, E_T, E_S)
))
write_fixture(err_long, "seacarb_errors.csv", c(
  "one errors() run per component (all other sources 0) and 'total' (all sources): standard uncertainty of each quantity",
  "units: umol/kg (CO2, HCO3, CO3, DIC, ALK), uatm (fCO2, pCO2), pH units, Omega dimensionless; input quantities of the pair are absent (seacarb drops them)"
))
causes <- rbind(causes, do.call(rbind, lapply(COMPONENTS, function(comp) {
  s <- cause_summary("errors", ew$id, err_asis[[comp]], lapply(err_var, `[[`, comp), ERR_OUT)
  s$quantity <- paste0(comp, ":", s$quantity)
  s
})))

# ======================================================================================================================
# 7. Small conventions: pH-scale conversion, vapour pressure / xCO2, and the Patm dependence of K0 and fCO2
# ======================================================================================================================
cat("== misc\n")
ph <- expand.grid(flag = 1:6, P_bar = c(0, 300), ks = c("d", "k"), T = c(5, 15, 25, 30), S = c(10, 20, 35),
                  stringsAsFactors = FALSE)
ph <- ph[!(ph$ks == "k" & ph$S < 20), ]
ph$pH <- 8
ph$kf_resolved <- resolve_kf("x", ph$T, ph$S)
run_phconv <- function(d) as.numeric(sc("pHconv")(flag = d$flag, pH = d$pH, S = d$S, T = d$T, P = d$P_bar, ks = d$ks))
apply_conventions()
ph$asis <- suppressWarnings(run_phconv(ph))
apply_conventions(CONVENTIONS)
ph$harm <- suppressWarnings(run_phconv(ph))
apply_conventions()

vp <- expand.grid(Patm = c(0.97, 1, 1.03), S = c(0, 5, 20, 35, 40), T = c(0, 5, 10, 15, 20, 25, 30, 35))
vp$vapress_wp1980 <- vapress(S = vp$S, T = vp$T, form = "wp1980")
vp$vapress_d2007 <- vapress(S = vp$S, T = vp$T, form = "d2007")
vp$x2pCO2_d2007 <- x2pCO2(S = vp$S, T = vp$T, Patm = vp$Patm, xCO2 = 420)

pa <- expand.grid(Patm = c(0.95, 1, 1.05), T = c(5, 25), S = c(20, 35))
pr <- suppressWarnings(carb(15, 2300e-6, 2100e-6, S = pa$S, T = pa$T, Patm = pa$Patm, P = 0, k1k2 = "l", kf = "dg",
                            ks = "d", pHscale = "T", b = "u74", gas = "standard", warn = "n"))
pa$pH <- pr$pH
pa$fCO2 <- pr$fCO2
pa$pCO2 <- pr$pCO2
pa$CO2 <- pr$CO2 * 1e6
pa$K0 <- as.numeric(K0(S = pa$S, T = pa$T, Patm = pa$Patm, P = 0))

misc <- rbind(
  data.frame(kind = "pHconv", id = seq_len(nrow(ph)), flag = ph$flag, ks = ph$ks, kf_resolved = ph$kf_resolved, T = ph$T,
             S = ph$S, P_bar = ph$P_bar, Patm = NA, x = ph$pH, asis = ph$asis, harm = ph$harm, value2 = NA, value3 = NA,
             value4 = NA, value5 = NA, stringsAsFactors = FALSE),
  data.frame(kind = "vapour", id = seq_len(nrow(vp)), flag = NA, ks = NA, kf_resolved = NA, T = vp$T, S = vp$S, P_bar = 0,
             Patm = vp$Patm, x = 420, asis = vp$x2pCO2_d2007, harm = NA, value2 = vp$vapress_wp1980,
             value3 = vp$vapress_d2007, value4 = NA, value5 = NA, stringsAsFactors = FALSE),
  data.frame(kind = "patm", id = seq_len(nrow(pa)), flag = 15, ks = "d", kf_resolved = "dg", T = pa$T, S = pa$S, P_bar = 0,
             Patm = pa$Patm, x = NA, asis = pa$pH, harm = NA, value2 = pa$fCO2, value3 = pa$pCO2, value4 = pa$CO2,
             value5 = pa$K0, stringsAsFactors = FALSE)
)
misc$ks[is.na(misc$ks)] <- "NA"
misc$kf_resolved[is.na(misc$kf_resolved)] <- "NA"
write_fixture(misc, "seacarb_misc.csv", c(
  "kind pHconv: x = input pH 8, asis/harm = pHconv(flag, pH, S, T, P, ks) (kf default 'x' -> kf_resolved); flags 1 SWS->T, 2 F->T, 3 T->SWS, 4 T->F, 5 SWS->F, 6 F->SWS",
  "kind vapour: asis = x2pCO2(S, T, Patm, xCO2 = x) (vapress form 'd2007'), value2 = vapress(form = 'wp1980') atm, value3 = vapress(form = 'd2007') atm",
  "kind patm: carb(15, 2300e-6, 2100e-6, S, T, Patm, P = 0, k1k2 = 'l', kf = 'dg', ks = 'd', b = 'u74'): asis = pH, value2 = fCO2, value3 = pCO2 (uatm), value4 = CO2 (umol/kg), value5 = K0(S, T, Patm, P = 0)"
))

# ======================================================================================================================
# 8. seacarb's own k1k2 / kf logic, for the engine options that reproduce it: k1k2 = "x" -> 'seacarb_auto',
#    "m10" -> 'millero2010_seacarb', "w14" -> 'waters2014_seacarb'; kf = "x" -> 'seacarb_auto'.
#    Here `harm` = stock seacarb with only the GENERAL causes switched (boron rounding, F and Ca atomic weights, the
#    (1 - xCO2)^2 fugacity term, the gas constant). The m10/w14 fit selection and the "x" switching stay exactly as
#    seacarb has them, so the engine must match `harm` to round-off and `asis` within the GENERAL causes alone.
#    This section runs after every other random draw, so the fixtures above do not change when it is edited.
# ======================================================================================================================
cat("== native k1k2/kf options\n")
GENERAL <- c("boron_u74", "boron_l10", "total_fluoride", "total_calcium", "fugacity_xco2", "gas_constant")
K1_METHOD <- c(l = "Luecker et al. (2000)", w14 = "Waters et al. (2014)", m10 = "Millero (2010)")
KF_METHOD <- c(pf = "Perez and Fraga (1987)", dg = "Dickson and Riley (1979 in Dickson and Goyet, 1994)")
NATIVE_META <- "native fixtures: harm.* = seacarb with only the GENERAL causes switched (boron_u74 boron_l10 total_fluoride total_calcium fugacity_xco2 gas_constant); k1k2 'x'/'m10'/'w14' and kf 'x' are left as seacarb evaluates them"

#' seacarb's own resolution of each row, read from the "method" attributes of K1() and Kf() (seacarb codes).
#' Called inside a function so that Kf()'s assignment of `kfg` lands in this frame, not in the global environment.
seacarb_methods <- function(df) {
  # (K1()'s internal kconv() calls Ks() with warn = "y": its range warnings for S < 5 are irrelevant here)
  k1 <- suppressWarnings(sc("K1")(S = df$S, T = df$T, P = df$P_bar, k1k2 = df$k1k2, pHscale = df$pHscale, warn = "n"))
  kf <- sc("Kf")(S = df$S, T = df$T, P = 0, kf = df$kf, pHscale = "F", warn = "n")
  k <- names(K1_METHOD)[match(attr(k1, "method"), K1_METHOD)]
  f <- names(KF_METHOD)[match(attr(kf, "method"), KF_METHOD)]
  if (anyNA(k) || anyNA(f)) stop("unexpected method attribute from K1() or Kf()")
  data.frame(k1k2_seacarb = k, kf_seacarb = f, stringsAsFactors = FALSE)
}

#' Waters for rows with fixed T and S (columns T, S) or a T zone tz (low 0-2, mid 2-35, high 35-38 degC: seacarb's
#' k1k2 = "x" switches outside 2-35 degC) and an S zone sz (low 2-19, high 19-40: it switches below 19); kf = "x"
#' switches outside 10-33 degC and S 10-40, which both zones cross.
sample_native <- function(spec, ta = c(400, 3000), dic_ratio = c(0.80, 1.04), pt = c(0, 3), sit = c(0, 60)) {
  n <- nrow(spec)
  if (is.null(spec[["T"]])) {
    t_lo <- c(low = 0, mid = 2, high = 35)
    t_hi <- c(low = 2, mid = 35, high = 38)
    s_lo <- c(low = 2, high = 19)
    s_hi <- c(low = 19, high = 40)
    spec$T <- runif(n, t_lo[spec$tz], t_hi[spec$tz])
    spec$S <- runif(n, s_lo[spec$sz], s_hi[spec$sz])
  }
  spec$P_bar <- ifelse(spec$pclass == "surface", 0, runif(n, 0.5, 500))
  spec$TA <- runif(n, ta[1], ta[2])
  spec$DIC <- spec$TA * runif(n, dic_ratio[1], dic_ratio[2])
  spec$Pt <- runif(n, pt[1], pt[2])
  spec$Sit <- runif(n, sit[1], sit[2])
  spec
}

# carb(): every input pair x k1k2 x/m10/w14 x pH scale x T zone x S zone x P = 0 / P > 0, kf = "x"
nspec <- expand.grid(pclass = c("surface", "deep"), sz = c("low", "high"), tz = c("low", "mid", "high"), flag = FLAGS,
                     pHscale = c("T", "SWS", "F"), k1k2 = c("x", "m10", "w14"), stringsAsFactors = FALSE)
nspec$kf <- "x"
nspec$b <- "u74"
nspec$part <- "N1_zones"
# the tomasetti2023_seacarb preset: carb(k1k2 = "m10", kf = "dg", ks = "d", b = "l10", pHscale = "T"), P = 0
tspec <- expand.grid(rep = 1:2, flag = FLAGS, stringsAsFactors = FALSE)
tspec$pclass <- "surface"
tspec$sz <- "high"
tspec$tz <- "mid"
tspec$pHscale <- "T"
tspec$k1k2 <- "m10"
tspec$kf <- "dg"
tspec$b <- "l10"
tspec$part <- "N2_tomasetti"
# the exact switch boundaries (inclusive inside the Lueker 2000 and Perez & Fraga 1987 ranges)
bpts <- data.frame(T = c(2, 35, 10, 33, 20, 20, 20, 20, 2, 35, 9.999, 33.001, 1.999, 35.001),
                   S = c(30, 30, 30, 30, 19, 43, 10, 40, 19, 43, 30, 30, 30, 30))
bspec <- merge(bpts, data.frame(pHscale = c("T", "SWS", "F"), stringsAsFactors = FALSE))
bspec$flag <- 15
bspec$pclass <- "surface"
bspec$k1k2 <- "x"
bspec$kf <- "x"
bspec$b <- "u74"
bspec$part <- "N3_boundaries"
NCOLS <- c("part", "flag", "k1k2", "kf", "b", "pHscale", "pclass", "T", "S", "P_bar", "TA", "DIC", "Pt", "Sit")
nsys <- rbind(
  sample_native(nspec)[, NCOLS],
  sample_native(tspec)[, NCOLS],
  sample_native(bspec)[, NCOLS]
)
nsys$ks <- "d"
nsys$id <- seq_len(nrow(nsys))

apply_conventions()
ntruth <- run_carb(transform(nsys, flag = 15, var1 = TA, var2 = DIC))
nsrc <- list(ALK = nsys$TA, DIC = nsys$DIC, pH = ntruth$pH, pCO2 = ntruth$pCO2)
nsys$var1 <- mapply(function(f, i) nsrc[[FLAG_TYPES[[as.character(f)]][1]]][i], nsys$flag, seq_len(nrow(nsys)))
nsys$var2 <- mapply(function(f, i) nsrc[[FLAG_TYPES[[as.character(f)]][2]]][i], nsys$flag, seq_len(nrow(nsys)))
nsys_asis <- run_carb(nsys)
apply_conventions(GENERAL)
nsys_harm <- run_carb(nsys)
nsys_var <- list()
for (cid in GENERAL) {
  apply_conventions(cid)
  nsys_var[[cid]] <- run_carb(nsys)
}
apply_conventions()
if (any(!is.finite(as.matrix(nsys_asis))) || any(!is.finite(as.matrix(nsys_harm)))) stop("non-finite native carb() output")
nsys <- cbind(nsys, seacarb_methods(nsys))
nsys$active_causes <- active_list(active_matrix(nsys_asis, nsys_var, CARB_OUT, absolute = "pH"))
write_fixture(cbind(nsys[, c("id", "part", "flag", "k1k2", "k1k2_seacarb", "kf", "kf_seacarb", "ks", "b", "pHscale", "T",
                             "S", "P_bar", "Pt", "Sit", "var1", "var2", "active_causes")],
                    prefix(nsys_asis, "asis"), prefix(nsys_harm, "harm")), "seacarb_native_systems.csv", c(
  NATIVE_META,
  "carb(flag, var1, var2, S, T, Patm = 1, P = P_bar, Pt, Sit, k1k2, kf, ks, pHscale, b, gas = 'standard', warn = 'n')",
  "k1k2_seacarb / kf_seacarb = the formulation seacarb itself used (method attributes of K1() and Kf())",
  "parts: N1_zones (T 0-2/2-35/35-38 degC x S 2-19/19-40 x P 0/0.5-500 bar), N2_tomasetti (m10, dg, l10), N3_boundaries (switch limits)"
))
causes <- rbind(causes, cause_summary("native_systems", nsys$id, nsys_asis, nsys_var, CARB_OUT, absolute = "pH"))

# Constants used inside carb() (carbfull() species ratios), on a T x S grid through and around the switch limits
ngrid <- expand.grid(P_bar = c(0, 50), S = c(2, 5, 9.5, 10, 15, 18.5, 19, 25, 35, 40, 41),
                     T = c(0, 1.5, 2, 9.5, 10, 20, 33, 33.5, 35, 35.5, 38), pHscale = c("T", "SWS", "F"),
                     k1k2 = c("x", "m10", "w14"), stringsAsFactors = FALSE)
ngrid$kf <- "x"
ngrid$ks <- "d"
ngrid$b <- "u74"
ngrid$flag <- 15
ngrid$id <- seq_len(nrow(ngrid))
CONST_NATIVE <- setdiff(CONST_OUT, c("Kn", "Khs", "K2si")) # NH4+, H2S and K2si are other options, not compared here
apply_conventions()
ncon_asis <- run_constants(ngrid)[, CONST_NATIVE]
apply_conventions(GENERAL)
ncon_harm <- run_constants(ngrid)[, CONST_NATIVE]
ncon_var <- list()
for (cid in GENERAL) {
  apply_conventions(cid)
  ncon_var[[cid]] <- run_constants(ngrid)[, CONST_NATIVE]
}
apply_conventions()
ngrid <- cbind(ngrid, seacarb_methods(ngrid))
ngrid$active_causes <- active_list(active_matrix(ncon_asis, ncon_var, CONST_NATIVE))
write_fixture(cbind(ngrid[, c("id", "k1k2", "k1k2_seacarb", "kf", "kf_seacarb", "ks", "b", "pHscale", "T", "S", "P_bar",
                              "active_causes")], prefix(ncon_asis, "asis"), prefix(ncon_harm, "harm")),
              "seacarb_native_constants.csv", c(
  NATIVE_META,
  "constants exactly as used inside carb(): extracted from carbfull(15, 2300e-6, 2100e-6, ..., Pt = 2e-6, Sit = 50e-6, NH4t = 10e-6, HSt = 5e-6) species ratios (as seacarb_constants.csv; Kn, Khs, K2si omitted)",
  "k1k2_seacarb / kf_seacarb = the formulation seacarb itself used (method attributes of K1() and Kf())"
))
causes <- rbind(causes, cause_summary("native_constants", ngrid$id, ncon_asis, ncon_var, CONST_NATIVE))

# ======================================================================================================================
# 9. Cause summary (size of each documented cause in stock seacarb, computed by seacarb itself)
# ======================================================================================================================
causes$description <- gsub(",", ";", CAUSES$description[match(causes$cause, CAUSES$id)], fixed = TRUE)
write_fixture(causes, "seacarb_causes.csv", c(
  "per fixture, cause and quantity: max |asis - variant| where variant = stock seacarb with only that cause switched to the engine's convention",
  "measure: relative (|d|/|asis|) except pH (absolute); affected_rows = rows with an effect > 1e-13; worst_id = fixture id of the largest effect",
  "errors quantities are 'component:quantity'"
))
cat("done\n")
