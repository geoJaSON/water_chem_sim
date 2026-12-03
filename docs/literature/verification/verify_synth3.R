suppressMessages(suppressWarnings(library(seacarb)))
options(width = 200, digits = 6)
## CO2SYS-style Millero 2010 (SWS fit), Dickson KSO4, Dickson & Riley KF, Lee 2010 boron
mt <- function(flag, v1, v2, S, T) suppressWarnings(carb(flag, v1, v2, S = S, T = T, P = 0, k1k2 = "m10", kf = "dg", ks = "d", b = "l10", pHscale = "SWS", warn = "n"))
beta_mt <- function(p, TA, S, T) { u <- mt(24, p, (TA + 1) * 1e-6, S, T); l <- mt(24, p, (TA - 1) * 1e-6, S, T); (u$DIC - l$DIC) * 1e6 / 2 }
rf_mt <- function(TA, DIC, S, T) { a <- mt(15, TA * 1e-6, (DIC + 0.5) * 1e-6, S, T); z <- mt(15, TA * 1e-6, (DIC - 0.5) * 1e-6, S, T)
  (log(a$pCO2) - log(z$pCO2)) / (log(DIC + 0.5) - log(DIC - 0.5)) }
vec <- data.frame(proc = c("P1 CaCO3", "1:1", "P3 prod NO3", "P4 prod NH4", "P5 resp NH4", "P9 nitrif", "P10 denit", "P13 SR", "P15 SR+pyr", "P16 SR+FeS", "P17 NH4 excr", "P20 OH", "P21 DIC rem"),
  dTA = c(-2, -1, 17/106, -15/106, 15/106, -2, 1, 2, 2, 2, 1, 1, 0), dDIC = c(-1, -1, -1, -1, 1, 0, 1.25, 2, 1.875, 2.25, 0, 0, -1))
for (st in list(c(420, 2098.2, 28.8, 25.3), c(2403.1, 1998.7, 27.27, 22.218))) {
  b <- beta_mt(st[1], st[2], st[3], st[4])
  cat(sprintf("\nstate pCO2 %.1f TA %.1f S %.2f T %.3f (CO2SYS-style m10 SWS): beta %.4f s %.4f psi %.4f\n", st[1], st[2], st[3], st[4], b, 1 / b, 2 * b - 1))
  print(data.frame(vec, F_out = round(vec$dDIC - b * vec$dTA, 4)))
  ps <- 2 * b - 1
  cat(sprintf("break-even per CaCO3: TA-neutral OC %.3f; NO3-fuelled %.3f; NH4-fuelled %.3f; pyrite S %.3f; external NO3 denit %.3f\n",
              ps, ps / (1 + b * 17/106), ps / (1 - b * 15/106), ps / (2 * b), ps / b))
}
e0 <- mt(24, 420, 2098.2e-6, 28.8, 25.3); DIC0 <- e0$DIC * 1e6
RF <- rf_mt(2098.2, DIC0, 28.8, 25.3); B <- DIC0 / (RF * e0$CO2 * 1e6)
cat(sprintf("\nShinnecock SC-mean @420 (CO2SYS-style): DIC %.1f RF %.3f CO2* %.3f B %.2f tauCO2 (h 2 m) k=2: %.1f d, k=5: %.1f d\n",
            DIC0, RF, e0$CO2 * 1e6, B, B * 2 / 0.02 / 24, B * 2 / 0.05 / 24))
## Chen psi at 420 uatm with TA 2750, S 29, over its T range (seacarb defaults)
cs <- function(flag, v1, v2, S, T) suppressWarnings(carb(flag, v1, v2, S = S, T = T, P = 0, warn = "n"))
for (TT in c(20.6, 25.9, 29.2)) { u <- cs(24, 420, 2751e-6, 29, TT); l <- cs(24, 420, 2749e-6, 29, TT); b <- (u$DIC - l$DIC) * 1e6 / 2
  cat(sprintf("Chen TA 2750 S 29 T %.1f @420: psi %.3f\n", TT, 2 * b - 1)) }
