"""
Reference values from PyCO2SYS (Humphreys et al. 2022, GMD 15:15-43) for validating the TypeScript engine.

Run from the project root:
    validation/.venv/Scripts/python.exe validation/pyco2sys_reference.py

Writes (deterministic, fixed RNG seed):
    validation/fixtures/pyco2sys_constants.json    one-option-at-a-time grid of every equilibrium constant
    validation/fixtures/pyco2sys_systems.json      random option combinations x all input pairs (+ output conditions)
    validation/fixtures/pyco2sys_uncertainty.json  Orr et al. (2018) uncertainty propagation

PyCO2SYS is used purely as a black-box numerical oracle.
"""
import json
import pathlib
import sys

import numpy as np
import PyCO2SYS as pyco2

OUT = pathlib.Path(__file__).parent / "fixtures"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(20261202)

K1K2 = {
    "roy1993": 1, "goyet_poisson1989": 2, "hansson_dm87": 3, "mehrbach_dm87": 4,
    "hansson_mehrbach_dm87": 5, "millero1979_freshwater": 8, "cai_wang1998": 9,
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

CONST_KEYS = [
    "k_CO2", "k_carbonic_1", "k_carbonic_2", "k_borate", "k_water", "k_bisulfate", "k_fluoride",
    "k_phosphoric_1", "k_phosphoric_2", "k_phosphoric_3", "k_silicate", "k_ammonia", "k_sulfide",
    "k_calcite", "k_aragonite", "fugacity_factor", "vp_factor", "fH",
    "total_borate", "total_fluoride", "total_sulfate", "total_calcium",
]
STATE_KEYS = [
    "alkalinity", "dic", "pH", "pH_total", "pH_sws", "pH_free", "pH_nbs", "pCO2", "fCO2", "xCO2",
    "aqueous_CO2", "bicarbonate", "carbonate", "saturation_calcite", "saturation_aragonite",
    "revelle_factor", "gamma_dic", "beta_dic", "omega_dic", "gamma_alk", "beta_alk", "omega_alk",
    "isocapnic_quotient", "psi",
    "alkalinity_borate", "hydroxide", "alkalinity_phosphate", "alkalinity_silicate",
    "alkalinity_ammonia", "alkalinity_sulfide", "hydrogen_free", "HSO4", "HF",
]


def tolist(a):
    a = np.asarray(a, dtype=float)
    return [None if not np.isfinite(x) else float(x) for x in a.ravel()]


def dump(name, meta, columns, data):
    """data: dict column -> array-like (all same length)."""
    n = len(next(iter(data.values())))
    cols = {c: (tolist(data[c]) if not isinstance(data[c][0], str) else list(data[c])) for c in columns}
    rows = [[cols[c][i] for c in columns] for i in range(n)]
    path = OUT / name
    path.write_text(json.dumps({"meta": meta, "columns": columns, "rows": rows}, separators=(",", ":")))
    print(f"wrote {path} ({n} rows, {path.stat().st_size/1e6:.2f} MB)")


META = {
    "generator": "validation/pyco2sys_reference.py",
    "PyCO2SYS": pyco2.__version__,
    "numpy": np.__version__,
    "python": sys.version.split()[0],
    "units": "µmol/kg, µatm, °C, dbar; constants mol/kg on the row's pH scale (KSO4, KF free scale)",
}

# ---------------------------------------------------------------------------------------------
# 1. Constants: one option dimension at a time over a T x S x P grid
# ---------------------------------------------------------------------------------------------
T_GRID = [0.0, 5.0, 10.0, 15.0, 20.0, 25.0, 30.0, 35.0, 40.0]
S_GRID = [1.0, 5.0, 10.0, 20.0, 30.0, 35.0, 40.0]
P_GRID = [0.0, 500.0, 2000.0, 5000.0]
BASE = dict(k1k2="lueker2000", kso4="dickson1990", kf="dickson_riley1979", boron="uppstrom1974", scale="total")

variants = []
for k in K1K2:
    variants.append(dict(BASE, k1k2=k))
for s in ["seawater", "free", "nbs"]:
    variants.append(dict(BASE, scale=s))
    variants.append(dict(BASE, scale=s, k1k2="millero2010"))
    variants.append(dict(BASE, scale=s, k1k2="cai_wang1998"))
for k in ["khoo1977", "waters_millero2013"]:
    variants.append(dict(BASE, kso4=k))
variants.append(dict(BASE, kf="perez_fraga1987"))
for b in ["lee2010", "kulinski2018"]:
    variants.append(dict(BASE, boron=b))

rows = {c: [] for c in ["k1k2", "kso4", "kf", "boron", "scale", "temperature", "salinity", "pressure"]}
for v in variants:
    s_grid = [0.0] if v["k1k2"] == "millero1979_freshwater" else S_GRID
    for T in T_GRID:
        for S in s_grid:
            for P in P_GRID:
                for key in ["k1k2", "kso4", "kf", "boron", "scale"]:
                    rows[key].append(v[key])
                rows["temperature"].append(T)
                rows["salinity"].append(S)
                rows["pressure"].append(P)

n = len(rows["temperature"])
r = pyco2.sys(
    par1=np.full(n, 2300.0), par2=np.full(n, 2100.0), par1_type=1, par2_type=2,
    temperature=np.array(rows["temperature"]), salinity=np.array(rows["salinity"]),
    pressure=np.array(rows["pressure"]),
    opt_k_carbonic=np.array([K1K2[x] for x in rows["k1k2"]]),
    opt_k_bisulfate=np.array([KSO4[x] for x in rows["kso4"]]),
    opt_k_fluoride=np.array([KF[x] for x in rows["kf"]]),
    opt_total_borate=np.array([TB[x] for x in rows["boron"]]),
    opt_pH_scale=np.array([SCALE[x] for x in rows["scale"]]),
)
data = dict(rows)
for k in CONST_KEYS:
    data[k] = np.broadcast_to(r[k], (n,))
dump("pyco2sys_constants.json", META, list(rows.keys()) + CONST_KEYS, data)

# ---------------------------------------------------------------------------------------------
# 2. Systems: random option combinations, random water, every input pair, some output conditions
# ---------------------------------------------------------------------------------------------
N = 4000
k1k2 = rng.choice(list(K1K2), N)
kso4 = rng.choice(list(KSO4), N)
kf = rng.choice(list(KF), N)
boron = rng.choice(list(TB), N)
scale = rng.choice(list(SCALE), N)
fresh = k1k2 == "millero1979_freshwater"
T = rng.uniform(0.0, 35.0, N)
S = np.where(fresh, 0.0, rng.uniform(5.0, 40.0, N))
P = np.where(rng.random(N) < 0.5, 0.0, rng.uniform(0.0, 5000.0, N))
TP = rng.uniform(0.0, 3.0, N)
TSi = rng.uniform(0.0, 60.0, N)
TNH4 = np.where(rng.random(N) < 0.5, 0.0, rng.uniform(0.0, 30.0, N))
TH2S = np.where(rng.random(N) < 0.5, 0.0, rng.uniform(0.0, 30.0, N))
TA = np.where(fresh, rng.uniform(300.0, 3000.0, N), rng.uniform(800.0, 3000.0, N))
DIC = TA * rng.uniform(0.80, 1.04, N)
# Calcium override on 20% of rows (NaN = use salinity default)
ca_default = 0.02128 / 40.087 * (S / 1.80655) * 1e6
Ca = np.where(rng.random(N) < 0.2, ca_default * rng.uniform(0.6, 1.4, N), np.nan)
Ca = np.where(fresh, np.nan, Ca)
has_out = rng.random(N) < 0.3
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


def with_calcium(kwargs, ca):
    # PyCO2SYS takes total_calcium in µmol/kg; rows without override get the salinity default explicitly
    out = dict(kwargs)
    out["total_calcium"] = np.where(np.isnan(ca), 0.02128 / 40.087 * (kwargs["salinity"] / 1.80655) * 1e6, ca)
    return out


truth = pyco2.sys(par1=TA, par2=DIC, par1_type=1, par2_type=2, **with_calcium(common, Ca))
pair_idx = rng.integers(0, len(PAIRS), N)
p1t = np.array([PAIRS[i][0] for i in pair_idx])
p2t = np.array([PAIRS[i][1] for i in pair_idx])
src = {"alkalinity": truth["alkalinity"], "dic": truth["dic"], "pH": truth["pH"], "pCO2": truth["pCO2"], "fCO2": truth["fCO2"]}
p1 = np.array([src[t][i] for i, t in enumerate(p1t)])
p2 = np.array([src[t][i] for i, t in enumerate(p2t)])

kw = with_calcium(common, Ca)
kw_out = dict(temperature_out=np.where(has_out, T_out, T), pressure_out=np.where(has_out, P_out, P))
res = pyco2.sys(
    par1=p1, par2=p2,
    par1_type=np.array([PTYPE[t] for t in p1t]), par2_type=np.array([PTYPE[t] for t in p2t]),
    **kw, **kw_out,
)

data = {
    "k1k2": k1k2, "kso4": kso4, "kf": kf, "boron": boron, "scale": scale,
    "par1_type": p1t, "par2_type": p2t, "par1": p1, "par2": p2,
    "temperature": T, "salinity": S, "pressure": P,
    "total_phosphate": TP, "total_silicate": TSi, "total_ammonia": TNH4, "total_sulfide": TH2S,
    "total_calcium_override": Ca,
    "has_output": has_out.astype(float), "temperature_out": T_out, "pressure_out": P_out,
}
for k in STATE_KEYS + CONST_KEYS:
    data[k] = np.broadcast_to(res[k], (N,))
for k in STATE_KEYS + CONST_KEYS:
    ko = k + "_out"
    if ko in res:
        data[ko] = np.where(has_out, np.broadcast_to(res[ko], (N,)), np.nan)
cols = list(data.keys())
dump("pyco2sys_systems.json", META, cols, data)

# ---------------------------------------------------------------------------------------------
# 3. Uncertainty propagation (Orr et al. 2018 standard uncertainties + par1/par2 uncertainties)
# ---------------------------------------------------------------------------------------------
M = 120
k1k2u = rng.choice(["lueker2000", "millero2010", "waters2014", "roy1993", "sulpis2020"], M)
Tu = rng.uniform(2.0, 32.0, M)
Su = rng.uniform(20.0, 38.0, M)
TAu = rng.uniform(1800.0, 2500.0, M)
DICu = TAu * rng.uniform(0.85, 0.98, M)
pidx = rng.integers(0, 6, M)
p1tu = np.array([PAIRS[i][0] for i in pidx])
p2tu = np.array([PAIRS[i][1] for i in pidx])
truth_u = pyco2.sys(par1=TAu, par2=DICu, par1_type=1, par2_type=2, temperature=Tu, salinity=Su,
                    opt_k_carbonic=np.array([K1K2[x] for x in k1k2u]))
srcu = {"alkalinity": truth_u["alkalinity"], "dic": truth_u["dic"], "pH": truth_u["pH"], "pCO2": truth_u["pCO2"]}
p1u = np.array([srcu[t][i] for i, t in enumerate(p1tu)])
p2u = np.array([srcu[t][i] for i, t in enumerate(p2tu)])
U_PAR = {"alkalinity": 2.0, "dic": 2.0, "pH": 0.01, "pCO2": 2.0}
u1 = np.array([U_PAR[t] for t in p1tu])
u2 = np.array([U_PAR[t] for t in p2tu])
INTO = ["alkalinity", "dic", "pH", "pCO2", "bicarbonate", "carbonate", "aqueous_CO2",
        "saturation_aragonite", "saturation_calcite"]
FROM = dict(pyco2.uncertainty_OEDG18)
FROM.update({"par1": u1, "par2": u2})
ru = pyco2.sys(par1=p1u, par2=p2u, par1_type=np.array([PTYPE[t] for t in p1tu]),
               par2_type=np.array([PTYPE[t] for t in p2tu]), temperature=Tu, salinity=Su,
               opt_k_carbonic=np.array([K1K2[x] for x in k1k2u]),
               uncertainty_into=INTO, uncertainty_from=FROM)
data = {"k1k2": k1k2u, "par1_type": p1tu, "par2_type": p2tu, "par1": p1u, "par2": p2u,
        "u_par1": u1, "u_par2": u2, "temperature": Tu, "salinity": Su}
for k in INTO:
    data[k] = np.broadcast_to(ru[k], (M,))
    for f in ["par1", "par2", "pk_CO2", "pk_carbonic_1", "pk_carbonic_2", "pk_borate", "pk_water",
              "pk_aragonite", "pk_calcite", "total_borate"]:
        key = f"u_{k}__{f}"
        if key in ru:
            data[key] = np.broadcast_to(ru[key], (M,))
    data[f"u_{k}"] = np.broadcast_to(ru[f"u_{k}"], (M,))
meta_u = dict(META, uncertainty_from={k: (v if np.isscalar(v) else "per-row") for k, v in FROM.items()},
              note="Defaults: KSO4 Dickson 1990, KF Dickson & Riley 1979, TB Uppstrom 1974, total scale")
dump("pyco2sys_uncertainty.json", meta_u, list(data.keys()), data)
print("done")
