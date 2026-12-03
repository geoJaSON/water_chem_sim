"""
Extra PyCO2SYS reference values (Humphreys et al. 2022, GMD 15:15-43; PyCO2SYS 1.8.3.4) for the engine.

Run from the project root (about 20 s):
    validation/.venv/Scripts/python.exe validation/pyco2sys_extra.py

Deterministic (fixed RNG seed; no time stamps in the output, so a re-run gives byte-identical files). Writes:

  validation/fixtures/pyco2sys_extra_targets.json
      PyCO2SYS recomputation of the docs/SCIENCE_SYNTHESIS.md section E targets whose constants PyCO2SYS can
      reproduce. The synthesis computed many expected values with seacarb 3.4.3 ([C]); src/validation/engineTargets.ts
      records these PyCO2SYS values next to the seacarb ones and uses them as the expected value where the constants
      are CO2SYS-style (CO2SYS / PyCO2SYS Millero 2010, i.e. the seawater-scale fit converted to the total scale).
  validation/fixtures/pyco2sys_extra_totals.json
      Salt-total overrides (total sulfate, fluoride, borate, calcium, alone and together, including zero) with random
      constant options, all nine input pairs, hydrostatic pressure and output conditions.
  validation/fixtures/pyco2sys_extra_uncertainty.json
      Uncertainty propagation AT OUTPUT CONDITIONS with pK uncertainties applied at input and output together
      (PyCO2SYS "pk_*_both"), temperature and salinity as uncertainty sources, total borate (fractional), par1 and
      par2; plus rows without output conditions where temperature and salinity are the only sources.
  validation/fixtures/pyco2sys_extra_atmosphere.json
      Barometric pressure != 1 atm (PyCO2SYS `pressure_atmosphere`, with opt_pressured_kCO2 = 0, its default): xCO2
      (dry air) -> pCO2 via the vapour-pressure factor (P_atm - pH2O, Weiss & Price 1980), fugacity factor at P_atm
      (Weiss 1974) and the DIC of water at equilibrium with that air.

PyCO2SYS is used purely as a black-box numerical oracle (as in validation/pyco2sys_reference.py).
"""
import json
import pathlib
import sys

import numpy as np
import PyCO2SYS as pyco2

OUT = pathlib.Path(__file__).parent / "fixtures"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(20261203)

K1K2 = {
    "roy1993": 1, "goyet_poisson1989": 2, "hansson_dm87": 3, "mehrbach_dm87": 4,
    "hansson_mehrbach_dm87": 5, "cai_wang1998": 9,
    "lueker2000": 10, "mojica_prieto_millero2002": 11, "millero2002": 12,
    "millero2006": 13, "millero2010": 14, "waters2014": 15, "sulpis2020": 16,
    "schockman_byrne2021": 17, "papadimitriou2018": 18,
}
KSO4 = {"dickson1990": 1, "khoo1977": 2, "waters_millero2013": 3}
KF = {"dickson_riley1979": 1, "perez_fraga1987": 2}
TB = {"uppstrom1974": 1, "lee2010": 2, "kulinski2018": 3}
SCALE = {"total": 1, "seawater": 2, "free": 3, "nbs": 4}
PTYPE = {"alkalinity": 1, "dic": 2, "pH": 3, "pCO2": 4, "fCO2": 5}
PAIRS = [
    ("alkalinity", "dic"), ("alkalinity", "pH"), ("alkalinity", "pCO2"),
    ("dic", "pH"), ("dic", "pCO2"), ("pH", "pCO2"),
    ("alkalinity", "fCO2"), ("dic", "fCO2"), ("pH", "fCO2"),
]

META = {
    "generator": "validation/pyco2sys_extra.py",
    "PyCO2SYS": pyco2.__version__,
    "numpy": np.__version__,
    "python": sys.version.split()[0],
    "units": "µmol/kg, µatm, °C, dbar (hydrostatic), atm (barometric); constants mol/kg on the row's pH scale (KSO4, KF free scale)",
}


def f(x):
    """numpy scalar/0-d array -> float (None if not finite)."""
    v = float(np.asarray(x).ravel()[0])
    return v if np.isfinite(v) else None


def tolist(a):
    a = np.asarray(a, dtype=float)
    return [None if not np.isfinite(x) else float(x) for x in a.ravel()]


def dump_table(name, meta, columns, data):
    n = len(next(iter(data.values())))
    cols = {c: (tolist(data[c]) if not isinstance(data[c][0], str) else list(data[c])) for c in columns}
    rows = [[cols[c][i] for c in columns] for i in range(n)]
    path = OUT / name
    path.write_text(json.dumps({"meta": meta, "columns": columns, "rows": rows}, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {path} ({n} rows, {path.stat().st_size/1e6:.3f} MB)")


# =====================================================================================================================
# 1. Synthesis section E targets
# =====================================================================================================================
# Constant sets, as PyCO2SYS options. Engine equivalents in brackets.
SETS = {
    # T23 / CO2SYS-M10 (engine preset 'tomasetti2023'): Millero (2010) CO2SYS-style, Dickson KSO4, Dickson & Riley KF,
    # Lee (2010) boron, total scale.
    "co2sys_m10_lee": dict(opt_k_carbonic=14, opt_k_bisulfate=1, opt_k_fluoride=1, opt_total_borate=2, opt_pH_scale=1),
    # seacarb defaults where seacarb's switches resolve to Lueker (2000) + Perez & Fraga (1987) (2 <= T <= 35 °C and
    # 19 <= S <= 43 for K1K2; 10 <= T <= 33 °C and 10 <= S <= 40 for KF): engine preset 'seacarb_default'.
    "seacarb_default": dict(opt_k_carbonic=10, opt_k_bisulfate=1, opt_k_fluoride=2, opt_total_borate=1, opt_pH_scale=1),
    # CO2SYS / PyCO2SYS defaults (engine preset 'co2sys_default'): Lueker (2000), Dickson KSO4, Dickson & Riley KF,
    # Uppström boron.
    "co2sys_default": dict(opt_k_carbonic=10, opt_k_bisulfate=1, opt_k_fluoride=1, opt_total_borate=1, opt_pH_scale=1),
    # CO2SYS defaults with K1K2 = Millero (2010) (engine: k1k2 'millero2010', other options as co2sys_default)
    "co2sys_m10_uppstrom": dict(opt_k_carbonic=14, opt_k_bisulfate=1, opt_k_fluoride=1, opt_total_borate=1, opt_pH_scale=1),
    # CO2SYS defaults with K1K2 = Mojica Prieto & Millero (2002) (Zeebe's sidebar constants; record only)
    "co2sys_mp2002": dict(opt_k_carbonic=11, opt_k_bisulfate=1, opt_k_fluoride=1, opt_total_borate=1, opt_pH_scale=1),
}

STATE_OUT = [
    "alkalinity", "dic", "pH", "pH_total", "pH_nbs", "pCO2", "fCO2", "xCO2", "aqueous_CO2", "bicarbonate", "carbonate",
    "saturation_calcite", "saturation_aragonite", "revelle_factor", "psi", "isocapnic_quotient",
    "gamma_dic", "beta_dic", "omega_dic", "gamma_alk", "beta_alk", "omega_alk", "k_CO2",
]


def solve(set_name, t1, v1, t2, v2, T, S, **extra):
    """One PyCO2SYS solution at P = 0 (unless given); returns a dict of the STATE_OUT fields as floats."""
    pt = {"alkalinity": 1, "dic": 2, "pH": 3, "pCO2": 4, "fCO2": 5, "xCO2": 9}
    r = pyco2.sys(par1=v1, par2=v2, par1_type=pt[t1], par2_type=pt[t2], temperature=T, salinity=S, **SETS[set_name], **extra)
    out = {k: f(r[k]) for k in STATE_OUT}
    # Egleston et al. (2010) factors: PyCO2SYS gives mol/kg; the synthesis prints mmol/kg
    for k in ["gamma_dic", "beta_dic", "omega_dic", "gamma_alk", "beta_alk", "omega_alk"]:
        out[k + "_mmol"] = out[k] * 1e3
    out["beta_isocapnic"] = 1.0 / out["isocapnic_quotient"]
    return out


def dic_at(set_name, TA, pCO2, T, S, **extra):
    return solve(set_name, "alkalinity", TA, "pCO2", pCO2, T, S, **extra)["dic"]


targets = {"meta": dict(META, sets={k: v for k, v in SETS.items()})}

# ---- E1 / E2: Tomasetti et al. (2023) Table 5 (inputs as printed; T23 p.11 (6582)) --------------------------------
T23 = [
    ("7/16 08:30", "SC", 2138.7, 2053.5, 28.95, 25.828), ("7/16 08:30", "SR1", 2082.4, 2031.2, 28.81, 26.093),
    ("7/16 08:30", "SR2", 2076.1, 2020.21, 28.82, 26.056), ("7/16 14:45", "SC", 2022.3, 1800.66, 29.45, 27.261),
    ("7/16 14:45", "SR1", 2023.3, 1817.25, 29.47, 27.149), ("7/16 14:45", "SR2", 2027.5, 1821.82, 29.63, 26.786),
    ("7/26 17:30", "SC", 2106.7, 1888.73, 28.8, 27.712), ("7/26 17:30", "SR1", 2071.1, 1858.17, 28.78, 27.763),
    ("7/26 17:30", "SR2", 2060.5, 1874.5, 28.74, 27.796), ("7/27 02:30", "SC", 2146.1, 1996.69, 29.6, 24.986),
    ("7/27 02:30", "SR1", 2063.8, 2000.75, 29.68, 24.708), ("7/27 02:30", "SR2", 2094, 1994.97, 29.53, 24.757),
    ("7/27 06:15", "SC", 2161.3, 2143.25, 29.04, 24.8), ("7/27 06:15", "SR1", 2122, 2133.53, 28.76, 23.964),
    ("7/27 06:15", "SR2", 2095.1, 2101.67, 28.94, 24.117), ("8/10 05:15", "SC", 2106.4, 2094.48, 28.58, 23.62),
    ("8/10 05:15", "SR1", 2105, 2141.64, 28.29, 23.242), ("8/10 05:15", "SR2", 2103.3, 2115.95, 28.98, 23.679),
    ("8/11 05:15", "SC", 2095.7, 2077.61, 28.25, 24.6), ("8/11 05:15", "SR1", 2090.9, 2067.77, 28.23, 24.577),
    ("8/11 05:15", "SR2", 2100.3, 2089.06, 28.37, 24.503), ("8/20 13:45", "SC", 2108.1, 2007.18, 29.26, 26.717),
    ("8/20 13:45", "SR1", 2072, 1963.6, 28.42, 27.883), ("8/20 13:45", "SR2", 2075, 1982.19, 29.03, 26.787),
    ("9/10 06:15", "SC", 1998.7, 2028.56, 27.27, 22.218), ("9/10 06:15", "SR1", 1986.2, 1982.92, 27.94, 21.704),
    ("9/10 06:15", "SR2", 1972.7, 1981.97, 28, 21.849),
]
e1 = []
for ev, site, TA, DIC, S, T in T23:
    s = solve("co2sys_m10_lee", "alkalinity", TA, "dic", DIC, T, S)
    n = solve("co2sys_m10_lee", "alkalinity", TA, "dic", DIC, T, S, total_silicate=20, total_phosphate=2)
    e1.append({
        "event": ev, "site": site, "alkalinity": TA, "dic": DIC, "salinity": S, "temperature": T,
        "pH_total": s["pH_total"], "pCO2": s["pCO2"], "carbonate": s["carbonate"],
        "saturation_calcite": s["saturation_calcite"], "saturation_aragonite": s["saturation_aragonite"],
        "revelle_factor": s["revelle_factor"], "psi": s["psi"], "pH_nbs_minus_total": s["pH_nbs"] - s["pH_total"],
        "nutrients_pH_total": n["pH_total"], "nutrients_saturation_calcite": n["saturation_calcite"],
    })
targets["E1"] = {"set": "co2sys_m10_lee", "rows": e1}
targets["E2"] = {
    "set": "co2sys_m10_lee",
    "mean_dpH": float(np.mean([r["nutrients_pH_total"] - r["pH_total"] for r in e1])),
    "mean_dOmegaCalcite": float(np.mean([r["nutrients_saturation_calcite"] - r["saturation_calcite"] for r in e1])),
}

# ---- E3: T23 7/27 06:30 UTC SC minus 41.15 CaCO3 (closed), then +45.21 DIC at SR1's S and T ----------------------
s1 = solve("co2sys_m10_lee", "alkalinity", 2146.1 - 2 * 41.15, "dic", 1996.69 - 41.15, 24.986, 29.6)
s2 = solve("co2sys_m10_lee", "alkalinity", 2146.1 - 2 * 41.15, "dic", 1996.69 - 41.15 + 45.21, 24.708, 29.68)
targets["E3"] = {"set": "co2sys_m10_lee", "afterCalcification": {k: s1[k] for k in ["pH_total", "pCO2", "saturation_calcite"]},
                 "afterRespiration": {k: s2[k] for k in ["pH_total", "pCO2", "saturation_calcite"]}}

# ---- E5: Pernet et al. (2025) Table A1, 15 °C, S 35 ---------------------------------------------------------------
pernet_states = [(2300, 2080), (2100, 1980), (2100, 1909), (2500, 2180), (2500, 2250)]
e5 = [solve("seacarb_default", "alkalinity", TA, "dic", DIC, 15, 35) for TA, DIC in pernet_states]
p0 = e5[0]["pCO2"]
targets["E5"] = {
    "set": "seacarb_default",
    "states": [{k: s[k] for k in ["pH_total", "pCO2", "bicarbonate", "carbonate"]} for s in e5],
    "dicOpen397": [dic_at("seacarb_default", 2100, 397, 15, 35), dic_at("seacarb_default", 2500, 397, 15, 35)],
    "initialPCO2": p0,
    "psiFiniteAtInitialPCO2": (2080 - 100 - dic_at("seacarb_default", 2100, p0, 15, 35)) / 100,
    "psiFiniteAt397": (2080 - 100 - dic_at("seacarb_default", 2100, 397, 15, 35)) / 100,
    "psiInstantaneous": e5[0]["psi"],
}

# ---- E6: Pernet et al. (2025) p.2 and p.4, 15 °C, S 35 ------------------------------------------------------------
a = solve("seacarb_default", "dic", 2000, "pH", 8.1, 15, 35)
b280 = solve("seacarb_default", "alkalinity", 2300, "pCO2", 280, 15, 35)
b420 = solve("seacarb_default", "alkalinity", 2300, "pCO2", 420, 15, 35)
targets["E6"] = {
    "set": "seacarb_default",
    "fractionHCO3_pH81": a["bicarbonate"] / a["dic"], "fractionCO3_pH81": a["carbonate"] / a["dic"],
    "fractionCO2_pH81": a["aqueous_CO2"] / a["dic"],
    "hco3Share280": b280["bicarbonate"] / b280["dic"], "hco3Share420": b420["bicarbonate"] / b420["dic"],
    "co2Rise": b420["aqueous_CO2"] / b280["aqueous_CO2"] - 1, "hco3Rise": b420["bicarbonate"] / b280["bicarbonate"] - 1,
    "anthropogenicHCO3Share": 1 - b280["bicarbonate"] / b420["bicarbonate"],
}

# ---- E7: Hooper et al. (2025) Table 1, L4 annual mean, S 35.03, 12.53 °C ------------------------------------------
L4 = dict(T=12.53, S=35.03, TA=2325.17, DIC=2095.78)
inflow = solve("seacarb_default", "alkalinity", L4["TA"], "dic", L4["DIC"], L4["T"], L4["S"])
outflow = solve("seacarb_default", "alkalinity", L4["TA"], "dic", 209.58, L4["T"], L4["S"])
keys7 = ["pH_total", "bicarbonate", "carbonate", "pCO2", "fCO2", "saturation_calcite", "saturation_aragonite"]
targets["E7"] = {"set": "seacarb_default", "inflow": {k: inflow[k] for k in keys7}, "outflow": {k: outflow[k] for k in keys7}}


# ---- E9: dilution line of the DOCCS outflow with ambient L4 water, before gas exchange ------------------------------
def mix_dic(DF):
    return (209.58 + DF * L4["DIC"]) / (1 + DF)


def at_df(DF):
    return solve("seacarb_default", "alkalinity", L4["TA"], "dic", mix_dic(DF), L4["T"], L4["S"])


def golden_max(fun, lo, hi, iters=200):
    """Maximise fun(x) on [lo, hi] (unimodal) by golden-section search."""
    g = (np.sqrt(5) - 1) / 2
    a_, b_ = lo, hi
    c = b_ - g * (b_ - a_)
    d = a_ + g * (b_ - a_)
    fc, fd = fun(c), fun(d)
    for _ in range(iters):
        if fc > fd:
            b_, d, fd = d, c, fc
            c = b_ - g * (b_ - a_)
            fc = fun(c)
        else:
            a_, c, fc = c, d, fd
            d = a_ + g * (b_ - a_)
            fd = fun(d)
        if abs(b_ - a_) < 1e-12:
            break
    return (a_ + b_) / 2


def bisect(fun, lo, hi, iters=200):
    """Root of fun on [lo, hi] (sign change required)."""
    flo = fun(lo)
    for _ in range(iters):
        mid = 0.5 * (lo + hi)
        fm = fun(mid)
        if (fm > 0) == (flo > 0):
            lo, flo = mid, fm
        else:
            hi = mid
        if hi - lo < 1e-13 * max(1.0, abs(hi)):
            break
    return 0.5 * (lo + hi)


ln_peak = golden_max(lambda x: at_df(np.exp(x))["carbonate"], np.log(0.05), np.log(20))
df_peak = float(np.exp(ln_peak))
peak = at_df(df_peak)
ambient_co3 = inflow["carbonate"]
targets["E9"] = {
    "set": "seacarb_default",
    "dfAtPeak": df_peak,
    "peakCarbonate": peak["carbonate"], "peakOmegaCalcite": peak["saturation_calcite"],
    "peakOmegaAragonite": peak["saturation_aragonite"],
    "atDF9_9": {k: at_df(9.9)[k] for k in ["pH_total", "carbonate", "bicarbonate", "pCO2"]},
    "dfPH9": float(np.exp(bisect(lambda x: at_df(np.exp(x))["pH_total"] - 9.0, np.log(0.2), np.log(50)))),
    "dfPCO2_100": float(np.exp(bisect(lambda x: at_df(np.exp(x))["pCO2"] - 100.0, np.log(0.5), np.log(50)))),
    "dfDIC500": float(np.exp(bisect(lambda x: mix_dic(np.exp(x)) - 500.0, np.log(0.01), np.log(50)))),
    "dfDIC1300": float(np.exp(bisect(lambda x: mix_dic(np.exp(x)) - 1300.0, np.log(0.01), np.log(50)))),
    "dfCO3Within10pct": float(np.exp(bisect(lambda x: at_df(np.exp(x))["carbonate"] - 1.1 * ambient_co3, np.log(2), np.log(1000)))),
}

# ---- E10: Halloran et al. (2025) Fig. 2 with the L4 stand-in: OAE and DOCCS to pH 9.5, then re-equilibration ------
pco2_0 = inflow["pCO2"]
oae = solve("seacarb_default", "dic", L4["DIC"], "pH", 9.5, L4["T"], L4["S"])
oae_eq = solve("seacarb_default", "alkalinity", oae["alkalinity"], "pCO2", pco2_0, L4["T"], L4["S"])
doccs = solve("seacarb_default", "alkalinity", L4["TA"], "pH", 9.5, L4["T"], L4["S"])
doccs_eq = solve("seacarb_default", "alkalinity", L4["TA"], "pCO2", pco2_0, L4["T"], L4["S"])
targets["E10"] = {
    "set": "seacarb_default",
    "naturalPCO2": pco2_0,
    "oaeDeltaTA": oae["alkalinity"] - L4["TA"],
    "oaeReleaseHCO3Ratio": oae["bicarbonate"] / inflow["bicarbonate"],
    "oaeReleaseCO3Ratio": oae["carbonate"] / inflow["carbonate"],
    "oaeEqDICRatio": oae_eq["dic"] / L4["DIC"],
    "oaeEqHCO3Ratio": oae_eq["bicarbonate"] / inflow["bicarbonate"],
    "oaeEqCO3Ratio": oae_eq["carbonate"] / inflow["carbonate"],
    "oaeEqPH": oae_eq["pH_total"],
    "oaeUptake": oae_eq["dic"] - L4["DIC"],
    "oaeUptakePerTA": (oae_eq["dic"] - L4["DIC"]) / (oae["alkalinity"] - L4["TA"]),
    "doccsRemoved": L4["DIC"] - doccs["dic"],
    "doccsRemovedFraction": (L4["DIC"] - doccs["dic"]) / L4["DIC"],
    "doccsDICRatio": doccs["dic"] / L4["DIC"],
    "doccsHCO3Ratio": doccs["bicarbonate"] / inflow["bicarbonate"],
    "doccsCO3Ratio": doccs["carbonate"] / inflow["carbonate"],
    "doccsEqDICRatio": doccs_eq["dic"] / L4["DIC"],
}

# ---- E11 / E12: Zeebe (2012) worked examples ------------------------------------------------------------------------
def zeebe(set_name):
    out = {}
    v2 = solve(set_name, "alkalinity", 2284, "dic", 2000, 15, 35)
    v3 = solve(set_name, "alkalinity", 2353, "dic", 2006, 12, 36)
    for name, s in [("V2", v2), ("V3", v3)]:
        out[name] = {k: s[k] for k in ["pCO2", "xCO2", "pH_total", "carbonate", "saturation_calcite"]}
    out["V3overV2Omega"] = v3["saturation_calcite"] / v2["saturation_calcite"]
    cases = {"V4": ("dic", 2400, 2000, 15), "V5": ("dic", 4900, 2000, 15), "V6": ("pH", 8.3, 200, 15), "V7": ("pH", 8.0, 525, 19)}
    for name, (t1, v1, gas, T) in cases.items():
        p = solve(set_name, t1, v1, "pCO2", gas, T, 35)
        x = solve(set_name, t1, v1, "xCO2", gas, T, 35)
        out[name] = {"omegaPCO2Reading": p["saturation_calcite"], "omegaXCO2Reading": x["saturation_calcite"]}
    # V8 (E12): DIC 2000, pH_T 8.2, 15 °C, S 35 -> TA; then (ΔTA −2, ΔDIC −1) closed: Δ[CO2*] per mol CaCO3
    v8 = solve(set_name, "dic", 2000, "pH", 8.2, 15, 35)
    v8b = solve(set_name, "alkalinity", v8["alkalinity"] - 2, "dic", 1999, 15, 35)
    v8nb = solve(set_name, "dic", 2000, "pH", 8.2, 15, 35, total_borate=0)
    v8nbb = solve(set_name, "alkalinity", v8nb["alkalinity"] - 2, "dic", 1999, 15, 35, total_borate=0)
    out["V8"] = {
        "alkalinity": v8["alkalinity"], "dCO2perCaCO3": v8b["aqueous_CO2"] - v8["aqueous_CO2"], "psi": v8["psi"],
        "dCO2perCaCO3NoBorate": v8nbb["aqueous_CO2"] - v8nb["aqueous_CO2"],
    }
    return out


targets["E11"] = {"lueker": zeebe("co2sys_default"), "millero2010": zeebe("co2sys_m10_uppstrom"),
                  "mojicaPrieto2002": zeebe("co2sys_mp2002"),
                  "sets": {"lueker": "co2sys_default", "millero2010": "co2sys_m10_uppstrom", "mojicaPrieto2002": "co2sys_mp2002"}}

# ---- E13 / E14 / E24 / E25 reference states -------------------------------------------------------------------------
SC_MEAN = dict(TA=2098.2, S=28.8, T=25.3)
sc420 = solve("co2sys_m10_lee", "alkalinity", SC_MEAN["TA"], "pCO2", 420, SC_MEAN["T"], SC_MEAN["S"])
pernet0 = e5[0]
zeebe_fig1 = solve("seacarb_default", "alkalinity", 2350, "dic", 2050, 15, 35)
sc910 = solve("co2sys_m10_lee", "alkalinity", 1998.7, "dic", 2028.56, 22.218, 27.27)
buf_keys = ["beta_isocapnic", "isocapnic_quotient", "psi", "revelle_factor", "aqueous_CO2", "dic",
            "gamma_dic_mmol", "beta_dic_mmol", "omega_dic_mmol", "gamma_alk_mmol", "beta_alk_mmol", "omega_alk_mmol"]
targets["E13"] = {
    "pernetInitial": {"set": "seacarb_default", **{k: pernet0[k] for k in buf_keys}},
    "l4": {"set": "seacarb_default", **{k: inflow[k] for k in buf_keys}},
    "scMean420": {"set": "co2sys_m10_lee", **{k: sc420[k] for k in buf_keys}},
    "zeebeFig1": {"set": "seacarb_default", **{k: zeebe_fig1[k] for k in buf_keys}},
    "sc0910": {"set": "co2sys_m10_lee", **{k: sc910[k] for k in buf_keys}},
}

# E15: critique sensitivity runs (CO2SYS-style Millero 2010, Lee boron)
e15 = {"set": "co2sys_m10_lee", "vectors": {}}
starts = [7.4, 7.8, 8.1]
vectors = {"a": (-34, 0), "b": (-34, -17), "c": (-35.6, -9.8), "d": (-33.1, -14.2)}
for key, (dta, ddic) in vectors.items():
    dps = []
    for pH0 in starts:
        s0 = solve("co2sys_m10_lee", "alkalinity", 2100, "pH", pH0, 25, 28.8)
        s1_ = solve("co2sys_m10_lee", "alkalinity", 2100 + dta, "dic", s0["dic"] + ddic, 25, 28.8)
        dps.append(s1_["pH_total"] - pH0)
    e15["vectors"][key] = dps
gas = {}
for p in [400, 750, 2000, 2400]:
    s = solve("co2sys_m10_lee", "alkalinity", 2100, "pCO2", p, 25, 29)
    gas[str(p)] = {"pH_total": s["pH_total"], "saturation_calcite": s["saturation_calcite"]}
e15["pco2Runs"] = gas
e15["pHRuns"] = {str(p): solve("co2sys_m10_lee", "alkalinity", 2100, "pH", p, 25, 29)["saturation_calcite"] for p in [7.1, 7.2]}
nbs_in = pyco2.sys(par1=2100, par2=7.5, par1_type=1, par2_type=3, temperature=25, salinity=29,
                   **dict(SETS["co2sys_m10_lee"], opt_pH_scale=4))
tot_in = solve("co2sys_m10_lee", "alkalinity", 2100, "pH", 7.5, 25, 29)
e15["nbs75ToTotal"] = f(nbs_in["pH_total"])
e15["total75ToNBS"] = tot_in["pH_nbs"]
r11 = solve("co2sys_m10_lee", "alkalinity", 2100, "pCO2", 3500, 22, 30)
r12 = solve("co2sys_m10_lee", "alkalinity", 2300, "pCO2", 2856, 25, 32)
e15["v11"] = {"pH_total": r11["pH_total"], "pH_nbs": r11["pH_nbs"]}
e15["v12"] = {"pH_total": r12["pH_total"], "pH_nbs": r12["pH_nbs"], "saturation_aragonite": r12["saturation_aragonite"]}
targets["E15"] = e15

# E24: linear CO2 equilibration time constants
e24 = {"set": "seacarb_default", "states": {}}
for p in [400, 1000, 2000]:
    s = solve("seacarb_default", "alkalinity", 2100, "pCO2", p, 25, 29)
    e24["states"][str(p)] = {"dic": s["dic"], "revelle_factor": s["revelle_factor"], "aqueous_CO2": s["aqueous_CO2"],
                             "B": s["dic"] / (s["revelle_factor"] * s["aqueous_CO2"])}
e24["scMean420"] = {"set": "co2sys_m10_lee", "revelle_factor": sc420["revelle_factor"], "aqueous_CO2": sc420["aqueous_CO2"],
                    "B": sc420["dic"] / (sc420["revelle_factor"] * sc420["aqueous_CO2"])}
e24["l4"] = {"set": "seacarb_default", "revelle_factor": inflow["revelle_factor"], "aqueous_CO2": inflow["aqueous_CO2"],
             "B": inflow["dic"] / (inflow["revelle_factor"] * inflow["aqueous_CO2"])}
targets["E24"] = e24

# E25: Minor-Point finite-step check (CO2SYS-style Millero 2010, Lee boron), SC mean at 420 µatm, 25.3 °C, S 28.8.
# Redfield production per mol C: ΔTA = +17/106 on nitrate, −15/106 on ammonium, ΔDIC = −1 (synthesis A1 P3, P4);
# the synthesis rounds the net vectors to −93.09 and −108.24.
dic0 = sc420["dic"]
e25 = {"set": "co2sys_m10_lee", "dic0": dic0, "cases": {}}
for name, (dta, ddic) in {
    "calcification": (-100, -50),
    "plusNitrate": (-100 + 17 / 106 * 43.09, -50 - 43.09),
    "plusAmmonium": (-100 - 15 / 106 * 58.24, -50 - 58.24),
}.items():
    TA1 = SC_MEAN["TA"] + dta
    DIC1 = dic0 + ddic
    s = solve("co2sys_m10_lee", "alkalinity", TA1, "dic", DIC1, SC_MEAN["T"], SC_MEAN["S"])
    dic_eq = dic_at("co2sys_m10_lee", TA1, 420, SC_MEAN["T"], SC_MEAN["S"])
    e25["cases"][name] = {"pCO2": s["pCO2"], "uptake": dic_eq - DIC1}
targets["E25"] = e25

# E26: Chen et al. (2025) initial mesocosm water (seacarb defaults), TA 2750, DIC 2455, S 29.0, 25.9 °C
c = solve("seacarb_default", "alkalinity", 2750, "dic", 2455, 25.9, 29.0)
targets["E26"] = {"set": "seacarb_default", **{k: c[k] for k in ["pH_total", "pH_nbs", "pCO2", "saturation_calcite"]}}

path = OUT / "pyco2sys_extra_targets.json"
path.write_text(json.dumps(targets, indent=1), encoding="utf-8")
print(f"wrote {path} ({path.stat().st_size/1e3:.1f} kB)")

# =====================================================================================================================
# 2. Salt-total overrides (sulfate, fluoride, borate, calcium)
# =====================================================================================================================
STATE_KEYS = [
    "alkalinity", "dic", "pH", "pH_total", "pH_sws", "pH_free", "pH_nbs", "pCO2", "fCO2", "xCO2",
    "aqueous_CO2", "bicarbonate", "carbonate", "saturation_calcite", "saturation_aragonite",
    "revelle_factor", "gamma_dic", "beta_dic", "omega_dic", "gamma_alk", "beta_alk", "omega_alk",
    "isocapnic_quotient", "psi",
    "alkalinity_borate", "hydroxide", "alkalinity_phosphate", "alkalinity_silicate",
    "alkalinity_ammonia", "alkalinity_sulfide", "hydrogen_free", "HSO4", "HF",
]
CONST_KEYS = [
    "k_CO2", "k_carbonic_1", "k_carbonic_2", "k_borate", "k_water", "k_bisulfate", "k_fluoride",
    "k_phosphoric_1", "k_phosphoric_2", "k_phosphoric_3", "k_silicate", "k_ammonia", "k_sulfide",
    "k_calcite", "k_aragonite", "fugacity_factor", "vp_factor", "fH",
    "total_borate", "total_fluoride", "total_sulfate", "total_calcium",
]

N = 600
k1k2 = rng.choice(list(K1K2), N)
kso4 = rng.choice(list(KSO4), N)
kf = rng.choice(list(KF), N)
boron = rng.choice(list(TB), N)
scale = rng.choice(list(SCALE), N)
T = rng.uniform(0.0, 35.0, N)
S = rng.uniform(5.0, 40.0, N)
P = np.where(rng.random(N) < 0.5, 0.0, rng.uniform(0.0, 5000.0, N))
TP = rng.uniform(0.0, 3.0, N)
TSi = rng.uniform(0.0, 60.0, N)
TNH4 = np.where(rng.random(N) < 0.5, 0.0, rng.uniform(0.0, 30.0, N))
TH2S = np.where(rng.random(N) < 0.5, 0.0, rng.uniform(0.0, 30.0, N))
TA = rng.uniform(800.0, 3000.0, N)
DIC = TA * rng.uniform(0.80, 1.04, N)

# Salinity defaults (µmol/kg) as PyCO2SYS computes them for these options, then overrides on a random subset:
base = pyco2.sys(par1=TA, par2=DIC, par1_type=1, par2_type=2, temperature=T, salinity=S,
                 opt_total_borate=np.array([TB[x] for x in boron]))
over = {}
for key in ["total_sulfate", "total_fluoride", "total_borate", "total_calcium"]:
    default = np.broadcast_to(base[key], (N,)).astype(float)
    use = rng.random(N) < 0.5
    factor = rng.uniform(0.3, 1.7, N)
    value = np.where(rng.random(N) < 0.06, 0.0, default * factor)  # include exact zeros
    over[key] = np.where(use, value, np.nan)
# make sure every row overrides at least one total
none = np.all([np.isnan(over[k]) for k in over], axis=0)
over["total_sulfate"] = np.where(none, np.broadcast_to(base["total_sulfate"], (N,)) * 1.25, over["total_sulfate"])

has_out = rng.random(N) < 0.5
T_out = np.where(has_out, rng.uniform(0.0, 35.0, N), np.nan)
P_out = np.where(has_out, np.where(rng.random(N) < 0.5, 0.0, rng.uniform(0.0, 5000.0, N)), np.nan)

common = dict(
    temperature=T, salinity=S, pressure=P,
    total_phosphate=TP, total_silicate=TSi, total_ammonia=TNH4, total_sulfide=TH2S,
    opt_k_carbonic=np.array([K1K2[x] for x in k1k2]),
    opt_k_bisulfate=np.array([KSO4[x] for x in kso4]),
    opt_k_fluoride=np.array([KF[x] for x in kf]),
    opt_total_borate=np.array([TB[x] for x in boron]),
    opt_pH_scale=np.array([SCALE[x] for x in scale]),
)
# PyCO2SYS takes the totals as arrays; rows without an override get their own salinity default explicitly
kw_totals = {}
for key in over:
    default = np.broadcast_to(base[key], (N,)).astype(float)
    kw_totals[key] = np.where(np.isnan(over[key]), default, over[key])

truth = pyco2.sys(par1=TA, par2=DIC, par1_type=1, par2_type=2, **common, **kw_totals)
pair_idx = rng.integers(0, len(PAIRS), N)
p1t = np.array([PAIRS[i][0] for i in pair_idx])
p2t = np.array([PAIRS[i][1] for i in pair_idx])
src = {"alkalinity": truth["alkalinity"], "dic": truth["dic"], "pH": truth["pH"], "pCO2": truth["pCO2"], "fCO2": truth["fCO2"]}
p1 = np.array([np.broadcast_to(src[t], (N,))[i] for i, t in enumerate(p1t)])
p2 = np.array([np.broadcast_to(src[t], (N,))[i] for i, t in enumerate(p2t)])
kw_out = dict(temperature_out=np.where(has_out, T_out, T), pressure_out=np.where(has_out, P_out, P))
res = pyco2.sys(par1=p1, par2=p2, par1_type=np.array([PTYPE[t] for t in p1t]), par2_type=np.array([PTYPE[t] for t in p2t]),
                **common, **kw_totals, **kw_out)
data = {
    "k1k2": k1k2, "kso4": kso4, "kf": kf, "boron": boron, "scale": scale,
    "par1_type": p1t, "par2_type": p2t, "par1": p1, "par2": p2,
    "temperature": T, "salinity": S, "pressure": P,
    "total_phosphate": TP, "total_silicate": TSi, "total_ammonia": TNH4, "total_sulfide": TH2S,
    "total_sulfate_override": over["total_sulfate"], "total_fluoride_override": over["total_fluoride"],
    "total_borate_override": over["total_borate"], "total_calcium_override": over["total_calcium"],
    "has_output": has_out.astype(float), "temperature_out": T_out, "pressure_out": P_out,
}
for k in STATE_KEYS + CONST_KEYS:
    data[k] = np.broadcast_to(res[k], (N,))
for k in STATE_KEYS + CONST_KEYS:
    ko = k + "_out"
    if ko in res:
        data[ko] = np.where(has_out, np.broadcast_to(res[ko], (N,)), np.nan)
dump_table("pyco2sys_extra_totals.json",
           dict(META, note="*_override columns: null = salinity default (passed to PyCO2SYS explicitly); 0 allowed."),
           list(data.keys()), data)

# =====================================================================================================================
# 3. Uncertainty at output conditions (pk_*_both), temperature and salinity sources
# =====================================================================================================================
UNC_INTO = ["alkalinity", "dic", "pH", "pCO2", "fCO2", "xCO2", "bicarbonate", "carbonate", "aqueous_CO2",
            "saturation_aragonite", "saturation_calcite"]
PK = ["pk_CO2", "pk_carbonic_1", "pk_carbonic_2", "pk_borate", "pk_water", "pk_aragonite", "pk_calcite"]
U_PAR = {"alkalinity": 2.0, "dic": 2.0, "pH": 0.01, "pCO2": 2.0, "fCO2": 2.0}
U_T = 0.05  # °C
U_S = 0.02

M = 160
k1k2u = rng.choice(["lueker2000", "millero2010", "waters2014", "roy1993", "sulpis2020", "cai_wang1998"], M)
kso4u = rng.choice(list(KSO4), M)
kfu = rng.choice(list(KF), M)
boronu = rng.choice(list(TB), M)
scaleu = rng.choice(list(SCALE), M)
Tu = rng.uniform(2.0, 32.0, M)
Su = rng.uniform(20.0, 38.0, M)
Pu = np.where(rng.random(M) < 0.5, 0.0, rng.uniform(0.0, 3000.0, M))
TAu = rng.uniform(1800.0, 2500.0, M)
DICu = TAu * rng.uniform(0.85, 0.98, M)
TPu = np.where(rng.random(M) < 0.5, 0.0, rng.uniform(0.0, 2.5, M))
TSiu = np.where(rng.random(M) < 0.5, 0.0, rng.uniform(0.0, 40.0, M))
has_out_u = rng.random(M) < 0.75  # most rows at output conditions (the gap), the rest T/S sources at input only
T_out_u = np.where(has_out_u, rng.uniform(0.0, 35.0, M), Tu)
P_out_u = np.where(has_out_u, np.where(rng.random(M) < 0.5, 0.0, rng.uniform(0.0, 4000.0, M)), Pu)
optsu = dict(
    opt_k_carbonic=np.array([K1K2[x] for x in k1k2u]), opt_k_bisulfate=np.array([KSO4[x] for x in kso4u]),
    opt_k_fluoride=np.array([KF[x] for x in kfu]), opt_total_borate=np.array([TB[x] for x in boronu]),
    opt_pH_scale=np.array([SCALE[x] for x in scaleu]),
)
truth_u = pyco2.sys(par1=TAu, par2=DICu, par1_type=1, par2_type=2, temperature=Tu, salinity=Su, pressure=Pu,
                    total_phosphate=TPu, total_silicate=TSiu, **optsu)
pidx = rng.integers(0, 6, M)
p1tu = np.array([PAIRS[i][0] for i in pidx])
p2tu = np.array([PAIRS[i][1] for i in pidx])
srcu = {k: np.broadcast_to(truth_u[k], (M,)) for k in ["alkalinity", "dic", "pH", "pCO2"]}
p1u = np.array([srcu[t][i] for i, t in enumerate(p1tu)])
p2u = np.array([srcu[t][i] for i, t in enumerate(p2tu)])
u1 = np.array([U_PAR[t] for t in p1tu])
u2 = np.array([U_PAR[t] for t in p2tu])

data = {"k1k2": k1k2u, "kso4": kso4u, "kf": kfu, "boron": boronu, "scale": scaleu,
        "par1_type": p1tu, "par2_type": p2tu, "par1": p1u, "par2": p2u, "u_par1": u1, "u_par2": u2,
        "temperature": Tu, "salinity": Su, "pressure": Pu, "total_phosphate": TPu, "total_silicate": TSiu,
        "has_output": has_out_u.astype(float),
        "temperature_out": np.where(has_out_u, T_out_u, np.nan), "pressure_out": np.where(has_out_u, P_out_u, np.nan)}

# Rows with output conditions: every source; pK applied at input and output together ("_both").
FROM_OUT = {"par1": u1, "par2": u2, "temperature": U_T, "salinity": U_S, "total_borate__f": 0.02}
FROM_OUT.update({f"{k}_both": v for k, v in pyco2.uncertainty_OEDG18.items() if k.startswith("pk_")})
# TA and DIC are conserved between input and output conditions (PyCO2SYS has no alkalinity_out / dic_out)
into_out = UNC_INTO + [f"{k}_out" for k in UNC_INTO if k not in ("alkalinity", "dic")]
idx_o = np.where(has_out_u)[0]
idx_i = np.where(~has_out_u)[0]


def sub(arr, idx):
    return np.asarray(arr)[idx] if np.ndim(arr) else arr


def run_unc(idx, from_, into, with_out):
    kw = {k: sub(v, idx) for k, v in optsu.items()}
    extra = dict(temperature_out=T_out_u[idx], pressure_out=P_out_u[idx]) if with_out else {}
    fr = {k: sub(v, idx) for k, v in from_.items()}
    return pyco2.sys(par1=p1u[idx], par2=p2u[idx], par1_type=np.array([PTYPE[t] for t in p1tu[idx]]),
                     par2_type=np.array([PTYPE[t] for t in p2tu[idx]]), temperature=Tu[idx], salinity=Su[idx],
                     pressure=Pu[idx], total_phosphate=TPu[idx], total_silicate=TSiu[idx], **kw, **extra,
                     uncertainty_into=into, uncertainty_from=fr)


ro = run_unc(idx_o, FROM_OUT, into_out, True)
# Rows without output conditions: temperature and salinity only (plus par1/par2 for scale)
FROM_IN = {"par1": u1, "par2": u2, "temperature": U_T, "salinity": U_S}
ri = run_unc(idx_i, FROM_IN, UNC_INTO, False)
SOURCES = ["par1", "par2", "temperature", "salinity", "total_borate"] + [f"{k}_both" for k in PK]
for k in into_out:
    col = np.full(M, np.nan)
    col[idx_o] = np.broadcast_to(ro[k], (len(idx_o),))
    if not k.endswith("_out"):
        col[idx_i] = np.broadcast_to(ri[k], (len(idx_i),))
    data[k] = col
    ucol = np.full(M, np.nan)
    ucol[idx_o] = np.broadcast_to(ro[f"u_{k}"], (len(idx_o),))
    if not k.endswith("_out"):
        ucol[idx_i] = np.broadcast_to(ri[f"u_{k}"], (len(idx_i),))
    data[f"u_{k}"] = ucol
    for s in SOURCES:
        c = np.full(M, np.nan)
        key = f"u_{k}__{s}"
        if key in ro:
            c[idx_o] = np.broadcast_to(ro[key], (len(idx_o),))
        if key in ri and not k.endswith("_out"):
            c[idx_i] = np.broadcast_to(ri[key], (len(idx_i),))
        data[key] = c
meta_u = dict(
    META,
    uncertainty_from_with_output={k: (v if np.isscalar(v) else "per-row") for k, v in FROM_OUT.items()},
    uncertainty_from_without_output={k: (v if np.isscalar(v) else "per-row") for k, v in FROM_IN.items()},
    note=("Rows with has_output = 1: pK sources applied at input and output conditions together (pk_*_both); "
          "temperature perturbs the input temperature only (temperature_out fixed); salinity perturbs both (shared). "
          "Totals are not passed explicitly, so salinity perturbations re-evaluate every salinity-derived total. "
          "Null components = source not used on that row."),
)
dump_table("pyco2sys_extra_uncertainty.json", meta_u, list(data.keys()), data)

# =====================================================================================================================
# 4. Barometric pressure != 1 atm (pressure_atmosphere), xCO2 -> pCO2 -> fCO2 -> equilibrium DIC
# =====================================================================================================================
A = 240
k1k2a = rng.choice([k for k in K1K2 if k != "papadimitriou2018"], A)
kso4a = rng.choice(list(KSO4), A)
kfa = rng.choice(list(KF), A)
borona = rng.choice(list(TB), A)
Ta = rng.uniform(0.0, 35.0, A)
Sa = rng.uniform(5.0, 40.0, A)
Patm = np.where(rng.random(A) < 0.15, 1.0, rng.uniform(0.7, 1.3, A))
xCO2 = rng.uniform(100.0, 3000.0, A)
TAa = rng.uniform(1000.0, 2600.0, A)
ra = pyco2.sys(par1=TAa, par2=xCO2, par1_type=1, par2_type=9, temperature=Ta, salinity=Sa, pressure=0.0,
               pressure_atmosphere=Patm,
               opt_k_carbonic=np.array([K1K2[x] for x in k1k2a]), opt_k_bisulfate=np.array([KSO4[x] for x in kso4a]),
               opt_k_fluoride=np.array([KF[x] for x in kfa]), opt_total_borate=np.array([TB[x] for x in borona]),
               opt_pH_scale=1)
data = {"k1k2": k1k2a, "kso4": kso4a, "kf": kfa, "boron": borona, "temperature": Ta, "salinity": Sa,
        "pressure_atmosphere": Patm, "xCO2": xCO2, "alkalinity": TAa}
for k in ["pCO2", "fCO2", "dic", "pH_total", "vp_factor", "fugacity_factor", "k_CO2", "aqueous_CO2"]:
    data[k] = np.broadcast_to(ra[k], (A,))
dump_table("pyco2sys_extra_atmosphere.json",
           dict(META, note="par1 = TA (type 1), par2 = xCO2 dry air ppm (type 9), hydrostatic pressure 0, "
                           "opt_pressured_kCO2 = 0 (K0 at 1 atm), pH total scale."),
           list(data.keys()), data)
print("done")
