## Synthesis verification runs (seacarb 3.4.3). Every number printed here is "computed here",
## not a published value. Published targets are compared where they exist.
suppressMessages(suppressWarnings(library(seacarb)))
options(width = 220, digits = 6)
cs <- function(flag, v1, v2, S, T, k1k2 = "x", kf = "x", ks = "d", b = "u74", pHscale = "T", Pt = 0, Sit = 0)
  suppressWarnings(carb(flag, v1, v2, S = S, T = T, P = 0, Pt = Pt, Sit = Sit, k1k2 = k1k2, kf = kf, ks = ks,
                        b = b, pHscale = pHscale, warn = "n"))
## beta = dDIC/dTA at constant pCO2 (numerical), psi = 2*beta - 1
beta_at <- function(pco2, TA, S, T, ...) {
  d <- 1
  up <- cs(24, pco2, (TA + d) * 1e-6, S, T, ...); dn <- cs(24, pco2, (TA - d) * 1e-6, S, T, ...)
  (up$DIC - dn$DIC) * 1e6 / (2 * d)
}
## finite-step psi: precipitate n umol/kg CaCO3, re-equilibrate to starting pCO2
psi_step <- function(TA, DIC, S, T, n = 1, ...) {
  r0 <- cs(15, TA * 1e-6, DIC * 1e-6, S, T, ...)
  r1 <- cs(24, r0$pCO2, (TA - 2 * n) * 1e-6, S, T, ...)
  ((DIC - n) - r1$DIC * 1e6) / n
}
revelle <- function(TA, DIC, S, T, ...) {
  d <- 0.5
  a <- cs(15, TA * 1e-6, (DIC + d) * 1e-6, S, T, ...); z <- cs(15, TA * 1e-6, (DIC - d) * 1e-6, S, T, ...)
  (log(a$pCO2) - log(z$pCO2)) / (log(DIC + d) - log(DIC - d))
}

cat("\n######## 1. Pernet et al. Appendix A / Table A1 (15 C, S 35, seacarb defaults) ########\n")
pairs <- data.frame(lab = c("Initial", "Prod closed", "Prod open", "Diss closed", "Diss open"),
                    TA = c(2300, 2100, 2100, 2500, 2500), DIC = c(2080, 1980, 1909, 2180, 2250),
                    pH_pub = c(8.05, 7.83, 8.01, 8.20, 8.08), pCO2_pub = c(397, 638, 397, 284, 397),
                    HCO3_pub = c(1907, 1862, 1759, 1940, 2052), CO3_pub = c(159, 94, 135, 230, 184))
r <- cs(15, pairs$TA * 1e-6, pairs$DIC * 1e-6, 35, 15)
print(data.frame(pairs, pH_calc = round(r$pH, 3), pCO2_calc = round(r$pCO2, 1), HCO3_calc = round(r$HCO3 * 1e6, 1),
                 CO3_calc = round(r$CO3 * 1e6, 1)))
o <- cs(24, c(397, 397), c(2100, 2500) * 1e-6, 35, 15)
cat("Open states from TA + pCO2 397: DIC =", round(o$DIC * 1e6, 1), "(published 1909, 2250)\n")
cat("Finite-step psi (100 umol/kg) from computed initial pCO2:", round(psi_step(2300, 2080, 35, 15, n = 100), 4), "\n")
cat("Finite-step psi using published 397 uatm: ", round(((2080 - 100) - o$DIC[1] * 1e6) / 100, 4), "\n")
cat("Instantaneous psi (numerical):", round(psi_step(2300, 2080, 35, 15, n = 0.01), 4),
    "  seacarb psi():", round(psi(15, 2300e-6, 2080e-6, S = 35, T = 15), 4), "\n")
cat("beta at initial pCO2:", round(beta_at(r$pCO2[1], 2300, 35, 15), 4), " => isoline slope s = 1/beta =",
    round(1 / beta_at(r$pCO2[1], 2300, 35, 15), 4), "\n")
cat("Pernet p.4 speciation check: pH_T 8.1, 15 C, S35 fractions (HCO3, CO3, CO2) %:\n")
sp <- cs(9, 8.1, 2300e-6, 35, 15); print(round(100 * c(sp$HCO3, sp$CO3, sp$CO2) / sp$DIC, 2))
for (xc in c(280, 420)) { e <- cs(24, xc, 2300e-6, 35, 15)
  cat("TA 2300, 15C, S35, pCO2", xc, ": HCO3 share", round(100 * e$HCO3 / e$DIC, 2), "%  CO2", round(e$CO2 * 1e6, 3),
      " HCO3", round(e$HCO3 * 1e6, 1), "\n") }

cat("\n######## 2. Hooper et al. Table 1 (L4: S 35.03, T 12.53, seacarb defaults) ########\n")
h <- cs(15, 2325.17e-6, c(2095.78, 209.58) * 1e-6, 35.03, 12.53)
print(data.frame(row = c("inflow", "outflow"), pH = round(h$pH, 4), HCO3 = round(h$HCO3 * 1e6, 2), CO3 = round(h$CO3 * 1e6, 2),
                 pCO2 = signif(h$pCO2, 6), fCO2 = signif(h$fCO2, 6), OmCal = round(h$OmegaCalcite, 3), OmAr = round(h$OmegaAragonite, 3)))
cat("Published: inflow pH 8.1, HCO3 1917.65, CO3 164.14, pCO2 346.01; outflow pH 10.91, HCO3 3.75, CO3 205.83, pCO2 0.001\n")
cat("L4 beta:", round(beta_at(h$pCO2[1], 2325.17, 35.03, 12.53), 4), " psi(inst):", round(psi_step(2325.17, 2095.78, 35.03, 12.53, n = 0.01), 4),
    " psi(100):", round(psi_step(2325.17, 2095.78, 35.03, 12.53, n = 100), 4), " RF:", round(revelle(2325.17, 2095.78, 35.03, 12.53), 3), "\n")
for (bb in c("u74", "l10")) { hh <- cs(15, 2325.17e-6, 2095.78e-6, 35.03, 12.53, b = bb)
  cat("boron", bb, ": inflow pH", round(hh$pH, 4), " HCO3", round(hh$HCO3 * 1e6, 2), "\n") }
cat("DOCCS full re-equilibration uptake (TA const, back to inflow pCO2):",
    round(cs(24, h$pCO2[1], 2325.17e-6, 35.03, 12.53)$DIC * 1e6 - 209.58, 2), "umol/kg\n")
## Halloran Fig 2 stand-in (OAE / DOCCS to pH 9.5)
ta95 <- uniroot(function(ta) cs(15, ta * 1e-6, 2095.78e-6, 35.03, 12.53)$pH - 9.5, c(2400, 6000))$root
dic95 <- uniroot(function(dc) cs(15, 2325.17e-6, dc * 1e-6, 35.03, 12.53)$pH - 9.5, c(300, 2000))$root
oae_eq <- cs(24, h$pCO2[1], ta95 * 1e-6, 35.03, 12.53)
cat("OAE to pH 9.5: dTA =", round(ta95 - 2325.17, 1), "; re-equilibrated DIC x", round(oae_eq$DIC * 1e6 / 2095.78, 3),
    "; uptake", round(oae_eq$DIC * 1e6 - 2095.78, 1), "=> per TA", round((oae_eq$DIC * 1e6 - 2095.78) / (ta95 - 2325.17), 3), "\n")
cat("DOCCS to pH 9.5: DIC removed =", round(2095.78 - dic95, 1), " (", round(100 * (2095.78 - dic95) / 2095.78, 1), "% )\n")

cat("\n######## 3. Zeebe (2012) worked examples, several K1K2 sets ########\n")
for (kk in c("l", "m10", "mp2", "r")) {
  v2 <- cs(15, 2284e-6, 2000e-6, 35, 15, k1k2 = kk); v3 <- cs(15, 2353e-6, 2006e-6, 36, 12, k1k2 = kk)
  v4 <- cs(25, 2000, 2400e-6, 35, 15, k1k2 = kk); v5 <- cs(25, 2000, 4900e-6, 35, 15, k1k2 = kk)
  v6 <- cs(21, 200, 8.3, 35, 15, k1k2 = kk); v7 <- cs(21, 525, 8.0, 35, 19, k1k2 = kk)
  cat(sprintf("%-4s V2 pCO2 %6.1f pH %5.3f CO3 %5.1f | V3 pCO2 %6.1f pH %5.3f CO3 %5.1f | V4 Om %4.2f V5 Om %4.2f | V6 Om %4.2f V7 Om %4.2f | OmV3/OmV2 %4.3f\n",
              kk, v2$pCO2, v2$pH, v2$CO3 * 1e6, v3$pCO2, v3$pH, v3$CO3 * 1e6, v4$OmegaCalcite, v5$OmegaCalcite,
              v6$OmegaCalcite, v7$OmegaCalcite, v3$OmegaCalcite / v2$OmegaCalcite))
}
cat("Published: V2 280/8.17/198; V3 200/8.30/238; V4 1.1; V5 4.5; V6 6.1; V7 4.6; V3 ~20% above V2\n")
for (kk in c("l", "m10", "mp2")) {
  z0 <- cs(9, 8.2, 2000e-6, 35, 15, k1k2 = kk); TA0 <- z0$ALK * 1e6
  z1 <- cs(15, (TA0 - 2) * 1e-6, (2000 - 1) * 1e-6, 35, 15, k1k2 = kk)
  cat(sprintf("%-4s V8: TA(DIC2000,pH8.2)=%7.1f  d[CO2]/dCaCO3 closed = %6.4f  psi(inst) = %5.3f  psi(100) = %5.3f\n", kk, TA0,
              (z1$CO2 - z0$CO2) * 1e6, psi_step(TA0, 2000, 35, 15, n = 0.01, k1k2 = kk), psi_step(TA0, 2000, 35, 15, n = 100, k1k2 = kk)))
}
zf <- cs(15, 2350e-6, 2050e-6, 35, 15)
cat("Zeebe Fig.1 origin (TA 2350, DIC 2050, 15C, S35): [CO2] =", round(zf$CO2 * 1e6, 2), " psi =", round(psi_step(2350, 2050, 35, 15, n = 0.01), 3),
    " isoline slope 1/beta =", round(1 / beta_at(zf$pCO2, 2350, 35, 15), 3), "\n")
zc <- cs(15, (2350 - 70) * 1e-6, (2050 - 35) * 1e-6, 35, 15)
cat("After -35 DIC/-70 TA (closed): [CO2] =", round(zc$CO2 * 1e6, 2), " per mol =", round((zc$CO2 - zf$CO2) * 1e6 / 35, 4), "\n")

cat("\n######## 4. Tomasetti Table 5: CO2SYS-style Millero 2010 (SWS fit -> total) ########\n")
d <- read.csv("C:/Users/jason/AppData/Local/Temp/claude/6eaa4b37fb6eb092/023a40c4-8e5d-4ab7-8a10-f276a9ea584e/scratchpad/verify/table5.csv", stringsAsFactors = FALSE)
sws2t <- function(pHSWS, S, T) {
  ST <- 0.14 / 96.062 * S / 1.80655; FT <- 0.000067 / 18.998 * S / 1.80655
  KS <- Ks(S = S, T = T, P = 0, ks = "d", warn = "n"); KF <- suppressWarnings(Kf(S = S, T = T, P = 0, kf = "dg", pHscale = "F", warn = "n"))
  pHSWS + log10((1 + ST / KS + FT / KF) / (1 + ST / KS))
}
mt <- function(flag, v1, v2, S, T) cs(flag, v1, v2, S, T, k1k2 = "m10", kf = "dg", ks = "d", b = "l10", pHscale = "SWS")
r5 <- mt(15, d$TA * 1e-6, d$DIC * 1e-6, d$S, d$T)
d$pHT_c <- sws2t(r5$pH, d$S, d$T); d$pCO2_c <- r5$pCO2; d$CO3_c <- r5$CO3 * 1e6; d$Om_c <- r5$OmegaCalcite; d$OmAr_c <- r5$OmegaAragonite
d$psi_c <- sapply(seq_len(nrow(d)), function(i) {
  a <- mt(24, r5$pCO2[i], (d$TA[i] - 0.02) * 1e-6, d$S[i], d$T[i]); ((d$DIC[i] - 0.01) - a$DIC * 1e6) / 0.01 })
cat("max|dpH_T|", round(max(abs(d$pHT - d$pHT_c)), 4), " max rel dpCO2", signif(max(abs(d$pCO2 / d$pCO2_c - 1)), 3),
    " max|dCO3|", round(max(abs(d$CO3 - d$CO3_c)), 3), " max|dOm|", round(max(abs(d$OmCal - d$Om_c)), 4), "\n")
cat("psi in situ range", round(range(d$psi_c), 3), " mean", round(mean(d$psi_c), 3), "; OmAr<1 count", sum(d$OmAr_c < 1), "\n")
## psi at 420 uatm for SC-mean TA/S over T
for (TT in c(5, 15, 20, 25.3)) {
  e <- mt(24, 420, 2098.2e-6, 28.80, TT); bb <- {u <- mt(24, 420, 2099.2e-6, 28.80, TT); l <- mt(24, 420, 2097.2e-6, 28.80, TT); (u$DIC - l$DIC) * 1e6 / 2}
  cat(sprintf("SC-mean TA 2098.2, S 28.8, 420 uatm, T %4.1f: psi = %5.3f  beta = %5.3f  s = %5.3f  DIC_eq = %6.1f  RF = %5.2f\n",
              TT, 2 * bb - 1, bb, 1 / bb, e$DIC * 1e6, {
                aa <- mt(15, 2098.2e-6, (e$DIC * 1e6 + 0.5) * 1e-6, 28.8, TT); zz <- mt(15, 2098.2e-6, (e$DIC * 1e6 - 0.5) * 1e-6, 28.8, TT)
                (log(aa$pCO2) - log(zz$pCO2)) / (log(e$DIC * 1e6 + 0.5) - log(e$DIC * 1e6 - 0.5)) }))
}

cat("\n######## 5. Committed (equilibrium) flux per unit of each process vector: F_out = dDIC - beta*dTA ########\n")
states <- list(
  list(name = "Shinnecock SC-mean @420uatm, 25.3C, S28.8 (m10/l10)", TA = 2098.2, S = 28.8, T = 25.3, p = 420, k = "m10", b = "l10"),
  list(name = "Pernet App.A, 15C, S35 (defaults)", TA = 2300, S = 35, T = 15, p = 397, k = "x", b = "u74"),
  list(name = "Hooper L4, 12.53C, S35.03 (defaults)", TA = 2325.17, S = 35.03, T = 12.53, p = 347.4, k = "x", b = "u74"),
  list(name = "Shinnecock SC 9/10 in situ 2403uatm, 22.2C, S27.27", TA = 1998.7, S = 27.27, T = 22.218, p = 2403.1, k = "m10", b = "l10"))
vec <- data.frame(proc = c("CaCO3 precip (per CaCO3)", "1:1 vector (-1 TA,-1 DIC)", "Org. production on NO3 (per C)",
                           "Org. production on NH4 (per C)", "Aerobic resp -> NH4 (per C)", "Aerobic resp + nitrif (per C)",
                           "Nitrification (per N)", "Denitrification CH2O (per N)", "SR, sulfide kept (per S)",
                           "SR + pyrite burial (per S)", "SR + FeS burial (per S)", "Sulfide reoxidation (per S)",
                           "NH4 excretion, org-N (per N)", "OH- addition (per OH)", "DIC removal (per C)"),
                  dTA = c(-2, -1, 17/106, -15/106, 15/106, -17/106, -2, 1, 2, 2, 2, -2, 1, 1, 0),
                  dDIC = c(-1, -1, -1, -1, 1, 1, 0, 1.25, 2, 1.875, 2.25, 0, 0, 0, -1))
for (st in states) {
  bt <- beta_at(st$p, st$TA, st$S, st$T, k1k2 = st$k, b = st$b, kf = ifelse(st$k == "m10", "dg", "x"))
  cat(sprintf("\n%s: beta = %.4f, s = 1/beta = %.4f, psi = %.4f\n", st$name, bt, 1 / bt, 2 * bt - 1))
  print(data.frame(vec, F_out = round(vec$dDIC - bt * vec$dTA, 4), per_C_if_SR = NA)[, 1:4])
}

cat("\n######## 6. Minor Point: calcification + organic production mixed to reach a 1:1 vector (finite step) ########\n")
## Start: Shinnecock SC-mean at 420 uatm (m10 SWS, l10). Calcify G=50; production P chosen so dTA/dDIC = 1.
e0 <- mt(24, 420, 2098.2e-6, 28.8, 25.3); DIC0 <- e0$DIC * 1e6; TA0 <- 2098.2
for (src in c("NO3", "NH4")) {
  rN <- ifelse(src == "NO3", 17/106, -15/106); G <- 50
  P <- G / (1 + rN)   # -2G + rN*P = -G - P  => P(1 + rN) = G
  dTA <- -2 * G + rN * P; dDIC <- -G - P
  s1 <- mt(15, (TA0 + dTA) * 1e-6, (DIC0 + dDIC) * 1e-6, 28.8, 25.3); eq <- mt(24, 420, (TA0 + dTA) * 1e-6, 28.8, 25.3)
  cat(sprintf("N source %s: G = %.1f CaCO3, P = %.2f C fixed; dTA = %.2f dDIC = %.2f (ratio %.3f); pCO2 420 -> %.1f; uptake at re-equilibration = %.2f umol/kg\n",
              src, G, P, dTA, dDIC, dTA / dDIC, s1$pCO2, eq$DIC * 1e6 - (DIC0 + dDIC)))
  cat(sprintf("   ... same calcification alone: pCO2 -> %.1f, release = %.2f;  organic C that must stay out of the water (burial/export) = %.2f per %.0f CaCO3\n",
              mt(15, (TA0 - 2 * G) * 1e-6, (DIC0 - G) * 1e-6, 28.8, 25.3)$pCO2,
              (DIC0 - G) - mt(24, 420, (TA0 - 2 * G) * 1e-6, 28.8, 25.3)$DIC * 1e6, P, G))
}
## Break-even organic burial per CaCO3 (linear): psi / (1 + beta*rN)
bt0 <- beta_at(420, 2098.2, 28.8, 25.3, k1k2 = "m10", kf = "dg", b = "l10"); ps0 <- 2 * bt0 - 1
cat(sprintf("Linear break-even organic C sequestered per CaCO3: NO3-based %.3f, NH4-based %.3f, TA-neutral %.3f\n",
            ps0 / (1 + bt0 * 17/106), ps0 / (1 - bt0 * 15/106), ps0))
cat(sprintf("Pyrite burial (closed N/P cycles; net +2 TA, +1.875 DIC per S) per CaCO3 needed for TA balance: 1 S; committed flux of that pairing = %.3f per CaCO3\n",
            (-1 + 1.875) - bt0 * (-2 + 2)))

cat("\n######## 7. Equilibration time constants (linearized) ########\n")
tau <- function(TA, DIC, S, T, h, k_cmh, ...) {
  r <- cs(15, TA * 1e-6, DIC * 1e-6, S, T, ...); RF <- revelle(TA, DIC, S, T, ...)
  fac <- DIC / (RF * r$CO2 * 1e6); tO2_h <- h / (k_cmh / 100)
  c(RF = RF, CO2 = r$CO2 * 1e6, factor = fac, tauO2_d = tO2_h / 24, tauCO2_d = fac * tO2_h / 24)
}
cat("TA 2100, S 29, T 25 (Lueker/defaults) at pCO2 400, 1000, 2000 uatm; h = 2 m; k = 2 and 5 cm/h\n")
for (pc in c(400, 1000, 2000)) { dc <- cs(24, pc, 2100e-6, 29, 25)$DIC * 1e6
  for (kk in c(2, 5)) { x <- tau(2100, dc, 29, 25, 2, kk); cat(sprintf("pCO2 %5.0f DIC %6.1f k %d: RF %5.2f CO2* %6.2f factor %5.2f tauO2 %5.2f d tauCO2 %6.2f d\n", pc, dc, kk, x[1], x[2], x[3], x[4], x[5])) } }
x <- tau(2098.2, e0$DIC * 1e6, 28.8, 25.3, 2, 2, k1k2 = "m10", kf = "dg", b = "l10"); y <- tau(2098.2, e0$DIC * 1e6, 28.8, 25.3, 2, 5, k1k2 = "m10", kf = "dg", b = "l10")
cat(sprintf("Shinnecock SC-mean @420: RF %.2f factor %.2f; tauCO2 = %.1f d (k=2 cm/h) .. %.1f d (k=5 cm/h), h = 2 m\n", x[1], x[3], x[5], y[5]))
x1 <- tau(2325.17, 2095.78, 35.03, 12.53, 1, 1)
cat(sprintf("L4: RF %.3f, B = DIC/(RF*CO2*) = %.2f\n", x1[1], x1[3]))
for (tr in c(1, 7, 30, 90)) for (te in c(20, 50)) cat(sprintf("tau_res %3d d, tau_eq %3d d: realized in box %.2f, exported %.2f\n", tr, te, tr / (tr + te), te / (tr + te)))

cat("\n######## 8. Chen et al. 2025 initial state consistency (seacarb defaults) ########\n")
ch <- cs(15, 2750e-6, 2455e-6, 29.0, 25.9)
fH <- function(S, T) { TK <- T + 273.15; 1.2948 - 0.002036 * TK + (0.0004607 - 0.000001475 * TK) * S^2 }
chs <- cs(15, 2750e-6, 2455e-6, 29.0, 25.9, pHscale = "SWS")
cat(sprintf("TA 2750, DIC 2455, S 29.0, T 25.9: pH_T %.3f  pH_NBS(approx, Takahashi fH) %.3f  pCO2 %.1f  OmCal %.2f  psi %.3f\n",
            ch$pH, chs$pH - log10(fH(29.0, 25.9)), ch$pCO2, ch$OmegaCalcite, psi_step(2750, 2455, 29.0, 25.9, n = 0.01)))

cat("\n######## 9. psi sensitivity grid at 420 uatm (defaults: Lueker K1K2 inside its range, else Millero 2010) ########\n")
for (S in c(15, 25, 30, 35)) for (TA in c(1500, 2000, 2300)) {
  out <- sapply(c(5, 15, 25), function(TT) { bt <- beta_at(420, TA, S, TT); 2 * bt - 1 })
  cat(sprintf("S %2d TA %4d: psi(5C) %.3f psi(15C) %.3f psi(25C) %.3f\n", S, TA, out[1], out[2], out[3]))
}
for (pc in c(280, 420, 1000, 2000)) cat(sprintf("S 29 TA 2100 25C pCO2 %4d: psi %.3f\n", pc, 2 * beta_at(pc, 2100, 29, 25) - 1))

cat("\n######## 10. Sharifian vs oyster: committed flux with L4 beta and with Shinnecock beta ########\n")
btL4 <- beta_at(h$pCO2[1], 2325.17, 35.03, 12.53)
cases <- data.frame(case = 1:4, x = c(4.28, 3.42, 2.28, 2.28), p = c(1.66, 1.82, 1.39, 1.59))
for (bb in c(btL4, bt0)) {
  cat(sprintf("beta = %.3f\n", bb))
  print(data.frame(cases, base_only_dTA = cases$x - 2 * cases$p, base_only_uptake_mM = round(bb * (cases$x - 2 * cases$p) + cases$p, 3),
                   acid_returned_release_mM = round(-cases$p + bb * 2 * cases$p, 3)))
}
