suppressMessages(suppressWarnings(library(seacarb)))
options(width = 200, digits = 6)
sws2t <- function(pHSWS, S, T) {
  ST <- 0.14 / 96.062 * S / 1.80655; FT <- 0.000067 / 18.998 * S / 1.80655
  KS <- Ks(S = S, T = T, P = 0, ks = "d", warn = "n"); KF <- suppressWarnings(Kf(S = S, T = T, P = 0, kf = "dg", pHscale = "F", warn = "n"))
  pHSWS + log10((1 + ST / KS + FT / KF) / (1 + ST / KS))
}
mt <- function(flag, v1, v2, S, T) suppressWarnings(carb(flag, v1, v2, S = S, T = T, P = 0, k1k2 = "m10", kf = "dg", ks = "d", b = "l10", pHscale = "SWS", warn = "n"))

cat("== Tomasetti worked case 7/27 06:30 UTC: SC + 41.15 CaCO3 (closed) ==\n")
a <- mt(15, (2146.1 - 82.3) * 1e-6, (1996.69 - 41.15) * 1e-6, 29.60, 24.986)
cat("pH_T", round(sws2t(a$pH, 29.60, 24.986), 3), " pCO2", round(a$pCO2, 1), " OmCal", round(a$OmegaCalcite, 2), " (extraction: 7.721, 894.9, 2.30)\n")

cat("== Critique M1-V6/V7 (TA 2100, S 28.8, T 25; m10 SWS->T) ==\n")
for (pH0 in c(7.4, 7.8, 8.1)) {
  ## find DIC giving pH_T = pH0 at TA 2100
  f <- function(dc) sws2t(mt(15, 2100e-6, dc * 1e-6, 28.8, 25)$pH, 28.8, 25) - pH0
  dc <- uniroot(f, c(1500, 2400))$root
  p1 <- sws2t(mt(15, (2100 - 34) * 1e-6, dc * 1e-6, 28.8, 25)$pH, 28.8, 25)
  p2 <- sws2t(mt(15, (2100 - 34) * 1e-6, (dc - 17) * 1e-6, 28.8, 25)$pH, 28.8, 25)
  cat(sprintf("pH0 %.1f: dTA-34,dDIC0 -> %.4f ; dTA-34,dDIC-17 -> %.4f\n", pH0, p1 - pH0, p2 - pH0))
}

cat("== Egleston et al. 2010 buffer factors (seacarb buffesm), computed here ==\n")
bf <- function(lab, TA, DIC, S, T, ...) {
  b <- suppressWarnings(buffesm(flag = 15, var1 = TA * 1e-6, var2 = DIC * 1e-6, S = S, T = T, P = 0, warn = "n", ...))
  cat(sprintf("%-48s gammaDIC %.3f betaDIC %.3f omegaDIC %.3f gammaALK %.3f betaALK %.3f omegaALK %.3f R %.3f (mmol/kg)\n",
              lab, b$gammaDIC * 1e3, b$betaDIC * 1e3, b$omegaDIC * 1e3, b$gammaALK * 1e3, b$betaALK * 1e3, b$omegaALK * 1e3, b$R))
}
eq <- mt(24, 420, 2098.2e-6, 28.8, 25.3)
bf("Shinnecock SC-mean @420 (m10 SWS, Lee B)", 2098.2, eq$DIC * 1e6, 28.8, 25.3, k1k2 = "m10", kf = "dg", ks = "d", b = "l10", pHscale = "SWS")
bf("Pernet initial (15C S35, defaults)", 2300, 2080, 35, 15)
bf("Hooper L4 (12.53C S35.03, defaults)", 2325.17, 2095.78, 35.03, 12.53)
bf("Tomasetti SC 9/10 06:15 in situ (m10 SWS)", 1998.7, 2028.56, 27.27, 22.218, k1k2 = "m10", kf = "dg", ks = "d", b = "l10", pHscale = "SWS")

cat("== Fodrie t-based 95% CI of the MEAN from printed mean +/- s.e. ==\n")
fd <- data.frame(set = c("intertidal sandflat", "subtidal sandflat", "saltmarsh-fringing"), m = c(7.1, -1.0, -1.3), se = c(1.2, 0.4, 0.4), n = c(7, 3, 9))
fd$t <- qt(0.975, fd$n - 1); fd$lo <- fd$m - fd$t * fd$se; fd$hi <- fd$m + fd$t * fd$se; fd$sd <- fd$se * sqrt(fd$n)
fd$m_pm_1.96sd_lo <- fd$m - 1.96 * fd$sd; fd$m_pm_1.96sd_hi <- fd$m + 1.96 * fd$sd
print(fd, digits = 3)
cat("Printed intervals: 1.0-13.1; -2.4-0.3; -4.1-1.4\n")
cat("== Fodrie ratio check: B_org needed per B_inorg for F=0 at computed psi ==\n")
for (p in c(0.6, 0.66, 0.68, 0.71, 0.75, 0.82)) cat(sprintf("psi %.2f: F = psi*Binorg - Borg; intertidal mean (15.2, 2.02) -> %.2f; subtidal (-0.23,0.90) -> %.2f; fringing (-0.90,0.74) -> %.2f\n",
  p, p * 15.2 - 2.02, p * -0.23 - 0.90, p * -0.90 - 0.74))

cat("== Mass-balance checks ==\n")
cat("22.2 kg CaCO3/m2/yr over 2 m (rho 1018.5): ", 22.2e3 / 100.087 * 2 / 8766 / (2 * 1018.5) * 1e6, "umol/kg/h\n")
cat("Chen TA drop implied by shell C, h=1.5 m:", round(c(11.83, 22.32, 41.98, 60.48) * 120 / 1000 / 12.011 * 2 / 1.5 * 1e3, 1), "umol/L\n")
cat("Tomasetti potential CO2 SR1 (221.8 mol x psi 0.67..0.93 x 44.01 g):", round(221.8 * c(0.67, 0.93) * 44.01 / 1000, 2), "kg CO2/m2/yr\n")
cat("Waldbusser k: t1/2 3 yr", log(2) / 3, " 10 yr", log(2) / 10, "; 10%/yr k", -log(0.9), " t1/2", log(2) / -log(0.9), "; 30%/yr k", -log(0.7), " t1/2", log(2) / -log(0.7), "\n")
