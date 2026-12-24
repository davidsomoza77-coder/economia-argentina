"""Etapa 5: contraste de series_pruebas.js (orden de integración, correlograma, Engle y Granger, Johansen, causalidad de Granger,
Toda y Yamamoto y VECM) con statsmodels, sobre series simuladas y sobre el caso guía de inflación y emisión con los datos publicados.
El motor del navegador se ejecuta en Node con core.js cargado (mismo camino de mínimos cuadrados que en la página).
Uso: python pruebas_metodos/series_pruebas_reference.py"""
import json, os, subprocess, sys, warnings

import numpy as np
from statsmodels.tsa.stattools import adfuller, kpss, acf, pacf, coint
from statsmodels.tsa.vector_ar.vecm import coint_johansen, VECM, select_order as vecm_select_order
from statsmodels.tsa.api import VAR

warnings.simplefilter("ignore")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK, FAIL = [], []


def check(nombre, cond, detalle=""):
    (OK if cond else FAIL).append(nombre)
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else f"  → {str(detalle)[:500]}"))


def js(calls):
    """Ejecuta en Node una lista de llamadas {"f": nombre, "a": argumentos} y devuelve sus resultados."""
    code = ("const fs=require('fs'),vm=require('vm');const ctx={};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);"
            "for(const f of ['core.js','series_pruebas.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);"
            "const S=ctx.ECO.st,calls=JSON.parse(fs.readFileSync(0,'utf8'));"
            "const out=calls.map(c=>{try{return S[c.f](...c.a)}catch(e){return {err:e.message}}});"
            "process.stdout.write(JSON.stringify(out,(k,v)=>typeof v==='number'&&!isFinite(v)?String(v):v));")
    p = subprocess.run(["node", "-e", code], cwd=ROOT, input=json.dumps(calls), capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(p.stderr[:2000])
    return json.loads(p.stdout)


def cerca(a, b, tol=1e-6):
    a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
    return a.shape == b.shape and np.allclose(a, b, rtol=tol, atol=tol)


rng = np.random.default_rng(20261223)
n = 160
paseo = np.cumsum(rng.normal(size=n))
ar = np.zeros(n)
for t in range(1, n):
    ar[t] = 0.6 * ar[t - 1] + rng.normal()
tend = 0.05 * np.arange(n) + np.cumsum(rng.normal(size=n)) * 0.3
x1 = np.cumsum(rng.normal(size=n)); x2 = np.cumsum(rng.normal(size=n))
y_co = 1.5 + 0.8 * x1 - 0.4 * x2 + rng.normal(size=n) * 0.5       # cointegrada con x1 y x2
Ycoi = np.column_stack([y_co, x1, x2])
Yvar = np.zeros((n, 3))
A1 = np.array([[0.4, 0.2, 0.0], [0.0, 0.3, 0.0], [0.1, 0.0, 0.5]])
for t in range(1, n):
    Yvar[t] = A1 @ Yvar[t - 1] + rng.normal(size=3)

# Caso guía con los datos publicados: logaritmo del IPC y de la base monetaria
ctx_code = ("const fs=require('fs'),vm=require('vm');const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('data.js','utf8'),ctx);"
            "const D=ctx.ECO_DATA,f=k=>D[k];process.stdout.write(JSON.stringify({ipc:f('ipc'),base:f('base')}))")
raw = json.loads(subprocess.run(["node", "-e", ctx_code], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
guia = None
if raw["ipc"] and raw["base"]:
    a, b = raw["ipc"], raw["base"]
    va, vb = (a.get("v") if isinstance(a, dict) else a), (b.get("v") if isinstance(b, dict) else b)
    m = min(len(va), len(vb))
    par = [(x, y) for x, y in zip(va[-m:], vb[-m:]) if x and y]
    if len(par) > 80:
        guia = np.log(np.array(par[-110:], dtype=float))

series = {"paseo aleatorio": paseo, "autorregresivo estacionario": ar, "paseo con deriva": tend}
if guia is not None:
    series["log del IPC (datos publicados)"] = guia[:, 0]
    series["log de la base monetaria (datos publicados)"] = guia[:, 1]

# 1. ADF con selección de rezagos por AIC y BIC, y valores p de MacKinnon
calls, ref = [], []
for nom, x in series.items():
    for reg in ("c", "ct", "n"):
        for al in ("AIC", "BIC"):
            r = adfuller(x, regression=reg, autolag=al)
            calls.append({"f": "adf", "a": [x.tolist(), {"reg": reg, "autolag": al.lower()}]}); ref.append((nom, reg, al, r))
    r = adfuller(x, regression="c", autolag=None, maxlag=3)
    calls.append({"f": "adf", "a": [x.tolist(), {"reg": "c", "autolag": None, "maxlag": 3}]}); ref.append((nom, "c", "fijo 3", r))
out = js(calls)
for (nom, reg, al, r), o in zip(ref, out):
    check(f"ADF {nom} ({reg}, {al}): estadístico, p, rezagos y críticos",
          "err" not in o and abs(o["stat"] - r[0]) < 1e-8 and abs(o["p"] - r[1]) < 1e-8 and o["lags"] == r[2] and o["nobs"] == r[3]
          and all(abs(o["crit"][k] - r[4][k]) < 1e-8 for k in ("1%", "5%", "10%")), (o, r[:5]))

# 2. KPSS con rezagos automáticos (Hobijn) y fijos
calls, ref = [], []
for nom, x in series.items():
    for reg in ("c", "ct"):
        r = kpss(x, regression=reg, nlags="auto"); calls.append({"f": "kpss", "a": [x.tolist(), {"reg": reg}]}); ref.append((nom, reg, "auto", r))
    r = kpss(x, regression="c", nlags=4); calls.append({"f": "kpss", "a": [x.tolist(), {"reg": "c", "nlags": 4}]}); ref.append((nom, "c", "4", r))
for (nom, reg, nl, r), o in zip(ref, js(calls)):
    check(f"KPSS {nom} ({reg}, rezagos {nl})", "err" not in o and abs(o["stat"] - r[0]) < 1e-9 and abs(o["p"] - r[1]) < 1e-9 and o["lags"] == r[2], (o, r[:3]))

# 3. Orden de integración: mismas clases que motor/cointegracion.py
sys.path.insert(0, os.path.join(ROOT, "motor"))
import cointegracion as CI  # noqa: E402
calls = [{"f": "integracion", "a": [x.tolist()]} for x in series.values()]
for (nom, x), o in zip(series.items(), js(calls)):
    p = CI.integracion(x)
    check(f"orden de integración de {nom}: {p['clase']}", "err" not in o and o["clase"] == p["clase"] and abs(o["niveles"]["adf_p"] - p["niveles"]["adf_p"]) < 1e-8
          and abs(o["diferencias"]["kpss_p"] - p["diferencias"]["kpss_p"]) < 1e-9 and abs(o["adf_p_segundas_diferencias"] - p["adf_p_segundas_diferencias"]) < 1e-8, (o.get("clase"), p["clase"]))

# 4. Correlograma: ACF con bandas de Bartlett y Ljung-Box, PACF de Yule-Walker
calls = []
for x in (ar, paseo):
    calls += [{"f": "acf", "a": [x.tolist(), 20]}, {"f": "pacf", "a": [x.tolist(), 20]}]
o = js(calls)
for i, (nom, x) in enumerate((("autorregresivo", ar), ("paseo", paseo))):
    r, conf, q, p = acf(x, nlags=20, qstat=True, alpha=0.05)
    a, pa = o[2 * i], o[2 * i + 1]
    check(f"ACF, bandas de Bartlett y Ljung-Box ({nom})", cerca(a["acf"], r, 1e-10) and cerca(np.array(a["acf"]) + np.array(a["banda"]), conf[:, 1], 1e-9)
          and cerca(a["q"], q, 1e-8) and cerca(a["p"], p, 1e-8), (a["acf"][:3], r[:3], a["p"][:3], p[:3]))
    check(f"PACF de Yule-Walker ({nom})", cerca(pa["pacf"], pacf(x, nlags=20, method="ywadjusted"), 1e-9), (pa["pacf"][:4],))

# 5. Engle y Granger con 2 y 3 variables
calls = [{"f": "coint", "a": [y_co.tolist(), x1[:, None].tolist()]}, {"f": "coint", "a": [y_co.tolist(), np.column_stack([x1, x2]).tolist()]},
         {"f": "coint", "a": [paseo.tolist(), x2[:, None].tolist()]}]
refs = [coint(y_co, x1), coint(y_co, np.column_stack([x1, x2])), coint(paseo, x2)]
for nom, o, r in zip(("2 variables", "3 variables cointegradas", "paseos independientes"), js(calls), refs):
    check(f"Engle y Granger, {nom}", abs(o["stat"] - r[0]) < 1e-8 and abs(o["p"] - r[1]) < 1e-8 and cerca([o["crit"][k] for k in ("1%", "5%", "10%")], r[2], 1e-8), (o["stat"], o["p"], r))

# 6. Johansen: estadísticos de traza y máximo autovalor, autovalores y críticos, para cada término determinístico y rezago
calls, ref = [], []
for det in (-1, 0, 1):
    for k in (0, 1, 3):
        calls.append({"f": "johansen", "a": [Ycoi.tolist(), det, k]}); ref.append((det, k, coint_johansen(Ycoi, det, k)))
if guia is not None:
    for k in (1, 2):
        calls.append({"f": "johansen", "a": [guia.tolist(), 0, k]}); ref.append(("guía", k, coint_johansen(guia, 0, k)))
for (det, k, r), o in zip(ref, js(calls)):
    check(f"Johansen (determinístico {det}, {k} rezagos en diferencias)", "err" not in o and cerca(o["eig"], r.eig, 1e-8) and cerca(o["trace"], r.lr1, 1e-7)
          and cerca(o["maxEig"], r.lr2, 1e-7) and cerca(o["cvt"], r.cvt) and cerca(o["cvm"], r.cvm), (o.get("trace"), r.lr1, o.get("err")))

# 7. Rezagos del VAR y del VECM por criterios de información
calls = [{"f": "selectOrder", "a": [Yvar.tolist(), 8, "c"]}, {"f": "vecmSelectOrder", "a": [Ycoi.tolist(), 8, "co"]}, {"f": "vecmSelectOrder", "a": [Ycoi.tolist(), 6, "n"]}]
o = js(calls)
so = VAR(Yvar).select_order(8, trend="c")
check("rezagos del VAR por AIC, BIC y HQ (VAR.select_order)", all(o[0]["sel"][k] == so.selected_orders[k] for k in ("aic", "bic", "hqic"))
      and cerca(o[0]["ic"]["aic"], so.ics["aic"], 1e-9), (o[0]["sel"], so.selected_orders))
for i, (det, ml) in enumerate((("co", 8), ("n", 6)), start=1):
    vs = vecm_select_order(Ycoi, ml, deterministic=det)
    check(f"rezagos del VECM ({det}) por AIC, BIC y HQ (vecm.select_order)", all(o[i]["sel"][k] == vs.selected_orders[k] for k in ("aic", "bic", "hqic"))
          and cerca(o[i]["ic"]["aic"], vs.ics["aic"], 1e-9), (o[i]["sel"], vs.selected_orders, o[i]["ic"]["aic"][:3], vs.ics["aic"][:3]))

# 8. Causalidad de Granger (prueba F del VAR) y Toda-Yamamoto (Wald en niveles con p + dmax rezagos)
calls, ref = [], []
res = VAR(Yvar).fit(2, trend="c")
for caused in range(3):
    for causing in range(3):
        if caused == causing:
            continue
        t = res.test_causality(caused, causing, kind="f")
        calls.append({"f": "granger", "a": [Yvar.tolist(), 2, caused, causing]}); ref.append(("Granger", caused, causing, t.test_statistic, t.pvalue, t.df))
lev = VAR(Ycoi).fit(3, trend="c")   # Toda-Yamamoto con p = 2 y dmax = 1
for caused, causing in ((0, 1), (1, 0), (2, 0)):
    t = lev.test_causality(caused, causing, kind="wald")
    # restricción solo sobre los primeros 2 rezagos: se reconstruye con statsmodels
    K = 3; C = np.zeros((2, K + K * K * 3)); C[0, K + caused + K * causing] = 1; C[1, K + caused + K * causing + K * K] = 1
    b = C @ lev.params.reshape(-1); V = C @ lev.cov_params() @ C.T; w = float(b @ np.linalg.inv(V) @ b)
    from scipy.stats import chi2
    calls.append({"f": "todaYamamoto", "a": [Ycoi.tolist(), 2, 1, caused, causing]}); ref.append(("Toda-Yamamoto", caused, causing, w, chi2.sf(w, 2), 2))
for (tipo, ed, ing, st, pv, df), o in zip(ref, js(calls)):
    est = o.get("F", o.get("wald"))
    check(f"{tipo}: la variable {ing} causa a la {ed}", "err" not in o and abs(est - st) < 1e-8 * max(1, abs(st)) and abs(o["p"] - pv) < 1e-9
          and (list(o["gl"]) == list(df) if isinstance(df, tuple) else o["gl"] == df), (o, st, pv, df))

# 9. VECM: α, β normalizada, Γ, Σ y errores estándar
calls, ref = [], []
for det, k, r in (("co", 1, 1), ("co", 2, 2), ("n", 1, 1), ("lo", 1, 1)):
    m = VECM(Ycoi, k_ar_diff=k, coint_rank=r, deterministic=det).fit()
    calls.append({"f": "vecm", "a": [Ycoi.tolist(), k, r, det]}); ref.append((det, k, r, m))
if guia is not None:
    m = VECM(guia, k_ar_diff=1, coint_rank=1, deterministic="co").fit(); calls.append({"f": "vecm", "a": [guia.tolist(), 1, 1, "co"]}); ref.append(("guía", 1, 1, m))
for (det, k, r, m), o in zip(ref, js(calls)):
    g = np.hstack([m.gamma, m.det_coef]) if m.det_coef.size else m.gamma
    sg = np.hstack([m.stderr_gamma, m.stderr_det_coef]) if m.det_coef.size else m.stderr_gamma
    check(f"VECM ({det}, {k} rezagos, rango {r}): α, β, Γ y Σ", "err" not in o and cerca(o["alpha"], m.alpha, 1e-7) and cerca(o["beta"], m.beta, 1e-7)
          and cerca(o["gamma"], g, 1e-7) and cerca(o["sigma"], m.sigma_u, 1e-8), (o.get("err"), o.get("alpha"), m.alpha))
    check(f"VECM ({det}, {k} rezagos, rango {r}): errores estándar de α, β y Γ", "err" not in o and cerca(o["seAlpha"], m.stderr_alpha, 1e-6)
          and cerca(o["seBeta"], m.stderr_beta, 1e-6) and cerca(o["seGamma"], sg, 1e-6), (o.get("seAlpha"), m.stderr_alpha, o.get("seBeta"), m.stderr_beta))

print(f"{len(OK)} pasaron, {len(FAIL)} fallaron")
sys.exit(1 if FAIL else 0)
