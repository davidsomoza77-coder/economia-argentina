"""Etapa 5: contraste de los modelos que no tenían referencia independiente. AR(p) del pronóstico autorregresivo contra MCO de
statsmodels, regresión discontinua (nítida y difusa) contra MCP de statsmodels con kernel triangular y errores HC1, potencia y efecto
mínimo detectable contra la fórmula normal de scipy y contra statsmodels, y efectos fijos y aleatorios del panel contra NumPy y, si está instalado, contra linearmodels.
Uso: python pruebas_metodos/modelos_etapa5_reference.py"""
import json, os, subprocess, sys, warnings

import numpy as np
import statsmodels.api as sm
from scipy.stats import norm
from statsmodels.stats.power import NormalIndPower

warnings.simplefilter("ignore")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK, FAIL = [], []


def check(nombre, cond, detalle=""):
    (OK if cond else FAIL).append(nombre)
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else f"  → {str(detalle)[:500]}"))


def js(expr_calls):
    code = ("const fs=require('fs'),vm=require('vm');const ctx={};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);"
            "for(const f of ['core.js','core2.js','core3.js','core4.js','core5.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);"
            "const E=ctx.ECO,C=JSON.parse(fs.readFileSync(0,'utf8'));"
            "const out=C.map(c=>{try{const r=E[c.f](...c.a);return c.pick?Object.fromEntries(c.pick.map(k=>[k,k.split('.').reduce((o,x)=>o==null?o:o[x],r)])):r}catch(e){return {err:e.message}}});"
            "process.stdout.write(JSON.stringify(out));")
    p = subprocess.run(["node", "-e", code], cwd=ROOT, input=json.dumps(expr_calls), capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(p.stderr[:1500])
    return json.loads(p.stdout)


rng = np.random.default_rng(55)

# 1. AR(p): coeficientes, desvío de los residuos y pronóstico puntual
y = np.zeros(140)
for t in range(2, 140):
    y[t] = 0.8 + 0.5 * y[t - 1] + 0.2 * y[t - 2] + rng.normal() * 0.7
calls = [{"f": "arForecast", "a": [y.tolist(), p, 12], "pick": ["r.b", "sd", "pt", "mean", "stable"]} for p in (1, 2, 4)]
for p, o in zip((1, 2, 4), js(calls)):
    X = sm.add_constant(np.column_stack([y[p - l:len(y) - l] for l in range(1, p + 1)])); m = sm.OLS(y[p:], X).fit()
    z = list(y[-p:]); pt = []
    for _ in range(12):
        v = m.params[0] + sum(m.params[l] * z[-l] for l in range(1, p + 1)); z.append(v); pt.append(v)
    mean = m.params[0] / (1 - m.params[1:].sum())
    check(f"AR({p}): coeficientes, desvío residual, pronóstico puntual y media de largo plazo", np.allclose(o["r.b"], m.params, atol=1e-9) and abs(o["sd"] - np.sqrt(m.scale)) < 1e-9
          and np.allclose(o["pt"], pt, atol=1e-9) and abs(o["mean"] - mean) < 1e-9 and o["stable"], (o["r.b"], m.params))

# 2. Regresión discontinua local lineal con kernel triangular, errores HC1
n = 2500
rv = rng.uniform(-10, 10, n); T = (rv >= 0).astype(float)
d = (rng.uniform(size=n) < 0.2 + 0.6 * T).astype(float)              # tratamiento efectivo (difusa)
yy = 1 + 0.05 * rv + 2.0 * d + 0.03 * rv * T + rng.normal(size=n)
calls = [{"f": "rdd", "a": [rv.tolist(), yy.tolist(), None, h]} for h in (3, 6)] + [{"f": "rdd", "a": [rv.tolist(), yy.tolist(), d.tolist(), 5]}]
out = js(calls)
for h, o in zip((3, 6), out[:2]):
    s = np.abs(rv) <= h; w = 1 - np.abs(rv[s]) / (h + 1e-9); X = np.column_stack([np.ones(s.sum()), T[s], rv[s], T[s] * rv[s]])
    m = sm.WLS(yy[s], X, weights=w).fit(cov_type="HC1")
    check(f"regresión discontinua nítida (ancho {h}): salto y error HC1", o["n"] == int(s.sum()) and abs(o["rf"] - m.params[1]) < 1e-9 and abs(o["rfse"] - m.bse[1]) < 1e-9, (o, m.params[1], m.bse[1]))
o = out[2]; h = 5; s = np.abs(rv) <= h; w = 1 - np.abs(rv[s]) / (h + 1e-9); X = np.column_stack([np.ones(s.sum()), T[s], rv[s], T[s] * rv[s]])
rf = sm.WLS(yy[s], X, weights=w).fit(cov_type="HC1"); fs = sm.WLS(d[s], X, weights=w).fit(cov_type="HC1")
# LATE por variables instrumentales con las mismas ponderaciones: d instrumentado por T (Wald), igual al cociente de saltos
late = rf.params[1] / fs.params[1]
Xw = X * np.sqrt(w)[:, None]; B = np.linalg.inv(Xw.T @ Xw); Sg = (Xw * (rf.resid * np.sqrt(w))[:, None]).T @ (Xw * (fs.resid * np.sqrt(w))[:, None])
cov = (B @ Sg @ B)[1, 1] * len(w) / (len(w) - 4)
se = np.sqrt((rf.bse[1] / fs.params[1]) ** 2 + (rf.params[1] * fs.bse[1] / fs.params[1] ** 2) ** 2 - 2 * rf.params[1] / fs.params[1] ** 3 * cov)
check("regresión discontinua difusa: primera etapa, LATE y error por método delta con la covarianza conjunta", abs(o["fs"] - fs.params[1]) < 1e-9 and abs(o["late"] - late) < 1e-9
      and abs(o["latese"] - se) < 1e-6 * se, (o.get("late"), late, o.get("latese"), se))

# 3. Potencia y efecto mínimo detectable (v52, auditoría H03): prueba bilateral con sus dos colas, contra una referencia independiente
from scipy.optimize import brentq
casos = [dict(N=400, P=0.5, sd=1.0, alpha=0.05, power=0.8, icc=0, m=1), dict(N=1200, P=0.3, sd=2.5, alpha=0.01, power=0.9, icc=0.05, m=20)]
efectos = [0.0, 0.02, 0.10, 0.25, -0.25]
calls = [{"f": "mde", "a": [c]} for c in casos] + [{"f": "power", "a": [c, e]} for c in casos for e in efectos]
out = js(calls)
for i, c in enumerate(casos):
    deff = 1 + (c["m"] - 1) * c["icc"]; se = c["sd"] * np.sqrt(deff / (c["P"] * (1 - c["P"]) * c["N"])); z = norm.ppf(1 - c["alpha"] / 2)
    pot = lambda e: norm.cdf(abs(e) / se - z) + norm.cdf(-abs(e) / se - z)
    pw = out[2 + i * len(efectos): 2 + (i + 1) * len(efectos)]
    # la normal de la página (C.Phi) usa una aproximación de erf con error del orden de 1e-8: tolerancia 1e-6
    check(f"potencia bilateral con sus dos colas, caso {i + 1}", all(abs(pw[k] - pot(e)) < 1e-6 for k, e in enumerate(efectos)), (pw, [pot(e) for e in efectos]))
    check(f"bajo la nula la potencia es el nivel α, es simétrica y crece con el efecto, caso {i + 1}", abs(pw[0] - c["alpha"]) < 1e-6 and abs(pw[3] - pw[4]) < 1e-12 and pw[0] < pw[1] < pw[2] < pw[3], pw)
    mde = brentq(lambda e: pot(e) - c["power"], 1e-9, 10 * se * (z + 3))
    check(f"efecto mínimo detectable exacto (inversa de la potencia bilateral), caso {i + 1}", abs(out[i] - mde) < 1e-6 * max(1, mde), (out[i], mde))
    if c["icc"] == 0:
        ref = NormalIndPower().power(effect_size=0.25 / c["sd"], nobs1=c["N"] * c["P"], ratio=(1 - c["P"]) / c["P"], alpha=c["alpha"])
        check(f"potencia contra statsmodels (dos colas), caso {i + 1}", abs(pw[3] - ref) < 1e-6, (pw[3], ref))
        r0 = NormalIndPower().power(effect_size=0.02 / c["sd"], nobs1=c["N"] * c["P"], ratio=(1 - c["P"]) / c["P"], alpha=c["alpha"])
        check(f"cerca de cero coincide con statsmodels (el caso de la auditoría: 5,4595% para 0,02), caso {i + 1}", abs(pw[1] - r0) < 1e-6, (pw[1], r0))

# 4. Panel balanceado: efectos fijos y aleatorios (Swamy-Arora) contra NumPy y, si está instalado, contra linearmodels
U, Tt = 40, 10; rows = []; a = rng.normal(size=U)
for u in range(U):
    for t in range(Tt):
        x1 = rng.normal(); x2 = rng.normal() + 0.3 * t
        rows.append({"u": u, "s": t, "y": 1 + 0.6 * x1 - 0.3 * x2 + a[u] + rng.normal(), "x": [x1, x2]})
o = js([{"f": "panel", "a": [rows, ["x1", "x2"]], "pick": ["re.b", "fe.b", "theta", "s2e", "s2u"]}])[0]
uu = np.array([r["u"] for r in rows]); Y = np.array([r["y"] for r in rows]); X = np.array([r["x"] for r in rows]); k = X.shape[1]
my = np.array([Y[uu == g].mean() for g in range(U)]); mX = np.array([X[uu == g].mean(axis=0) for g in range(U)])
Yw, Xw = Y - my[uu], X - mX[uu]; bfe = np.linalg.lstsq(Xw, Yw, rcond=None)[0]
s2e = np.sum((Yw - Xw @ bfe) ** 2) / (len(Y) - U - k)
Xb = np.column_stack([np.ones(U), mX]); eb = my - Xb @ np.linalg.lstsq(Xb, my, rcond=None)[0]
s2u = max(0.0, np.sum(eb ** 2) / (U - k - 1) - s2e / Tt); th = 1 - np.sqrt(s2e / (s2e + Tt * s2u))
bre = np.linalg.lstsq(np.column_stack([np.full(len(Y), 1 - th), X - th * mX[uu]]), Y - th * my[uu], rcond=None)[0]
check("panel: efectos fijos contra NumPy", np.allclose(o["fe.b"], bfe, atol=1e-9), (o["fe.b"], bfe))
check("panel: efectos aleatorios (varianzas, θ y coeficientes) contra NumPy", abs(o["s2e"] - s2e) < 1e-9 and abs(o["s2u"] - s2u) < 1e-9 and abs(o["theta"] - th) < 1e-9 and np.allclose(o["re.b"], bre, atol=1e-9), (o, bre, th))
try:
    import pandas as pd
    from linearmodels.panel import RandomEffects, PanelOLS
except ImportError:
    print("  (linearmodels no está instalado: se omite el contraste adicional)")
else:
    df = pd.DataFrame([{"u": r["u"], "s": r["s"], "y": r["y"], "x1": r["x"][0], "x2": r["x"][1]} for r in rows]).set_index(["u", "s"])
    re = RandomEffects(df.y, sm.add_constant(df[["x1", "x2"]])).fit(); fe = PanelOLS(df.y, df[["x1", "x2"]], entity_effects=True).fit()
    check("panel: efectos fijos contra linearmodels", np.allclose(o["fe.b"], fe.params.values, atol=1e-9), (o["fe.b"], fe.params.values))
    check("panel: efectos aleatorios (θ y coeficientes) contra linearmodels", np.allclose(o["re.b"], re.params.values, atol=1e-6) and abs(o["theta"] - float(np.asarray(re.theta).ravel()[0])) < 1e-6,
          (o["re.b"], re.params.values, o["theta"], np.asarray(re.theta).ravel()[:1]))

print(f"{len(OK)} pasaron, {len(FAIL)} fallaron")
sys.exit(1 if FAIL else 0)
