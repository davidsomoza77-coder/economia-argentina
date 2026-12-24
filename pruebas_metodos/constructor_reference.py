"""Etapa 6 (v35): contraste del constructor de modelos (constructor_motor.js) contra statsmodels, NumPy y SciPy.
Series de tiempo: armado de la muestra (agregación trimestral compuesta, rezagos y dummies, recalculados acá desde los datos
publicados), MCO con HAC, ARDL con efecto de largo plazo por método delta, MC2E con HC1, Durbin-Watson, número de condición,
transformaciones del espacio (dif. log ×100, real, desestacionalizada), estadística descriptiva y correlaciones, y backtesting.
Microdatos (con una base sintética): MCO ponderado con errores agrupados por hogar, logit ponderado y sus efectos marginales,
regresión por cuantiles, dummies de categorías con su base e interacciones.
Uso: python pruebas_metodos/constructor_reference.py"""
import json, os, subprocess, sys, warnings
import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy import stats
from statsmodels.stats.stattools import durbin_watson
from statsmodels.tsa.seasonal import seasonal_decompose

warnings.simplefilter("ignore")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK, FAIL = [], []


def check(nombre, cond, detalle=""):
    (OK if cond else FAIL).append(nombre)
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else f"  → {str(detalle)[:600]}"))


CARGA = ("const fs=require('fs'),vm=require('vm');const ctx={console};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);"
         "for(const f of ['nucleo_series.js','estructura_datos.js','motor_nativo.js','core.js','core2.js','core3.js','core4.js','core5.js','series_pruebas.js','constructor_motor.js','data.js','catalogo.js','datos_meta.js','manifiesto_datos.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});"
         "const N=ctx.ECO_NATIVO,E=ctx.ECO,C=ctx.ECO_CONSTRUCTOR,ST=ctx.ECO_ST,NU=ctx.ECO_NUCLEO;"
         "const s=k=>N.desdeOriginal(k,ctx.ECO_DATA[k],ctx.ECO_CAT.series[k],ctx.ECO_META&&ctx.ECO_META.series[k],null);"
         "const IN=JSON.parse(fs.readFileSync(0,'utf8'));")


def node(cuerpo, entrada=None):
    p = subprocess.run(["node", "-e", CARGA + cuerpo], cwd=ROOT, input=json.dumps(entrada or {}), capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(p.stderr[-2000:])
    return json.loads(p.stdout)


close = lambda a, b, tol=1e-8: np.allclose(np.asarray(a, float), np.asarray(b, float), rtol=tol, atol=tol)

# ---------- 1. series de tiempo: MCO trimestral con HAC, dummies y estacionales ----------
R = node("""const sel=r=>({b:r.coef.map(c=>c.b),ee:r.coef.map(c=>c.ee),X:r.X,Z:r.Z,y:r.y,fechas:r.fechas,nombres:r.nombres,dw:r.dw,cond:r.cond,tipo:r.tipoErrores,lp:r.extra.largoPlazo||null,F:r.F,r2:r.r2});
const o={};
o.phc=sel(C.estimar(E,N,{metodo:'mco',frecuencia:'T',y:{serie:s('ipc'),tr:'vp',regla:'media'},x:[{serie:s('tc'),tr:'vp',regla:'media',rezagos:[0,1]}],ylags:1,dummies:[{tipo:'escalon',inicio:'2023-10-01'},{tipo:'pulso',inicio:'2020-04-01',fin:'2020-10-01'}],estacionales:true,constante:true,se:'hac',hacLags:3}));
o.ardl=sel(C.estimar(E,N,{metodo:'ardl',y:{serie:s('ipc'),tr:'vp'},x:[{serie:s('tc'),tr:'vp'}],ardl:{p:2,q:2},se:'hac',hacLags:4}));
o.iv=sel(C.estimar(E,N,{metodo:'mc2e',y:{serie:s('ipc'),tr:'vp'},x:[{serie:s('tc'),tr:'vp',rol:'en'},{serie:s('ccl'),tr:'vp',rol:'z'},{serie:s('mep'),tr:'vp',rol:'z'}],se:'hc1'}));
const ipc=ctx.ECO_DATA.ipc,tc=ctx.ECO_DATA.tc;o.raw={ipc,tc};
process.stdout.write(JSON.stringify(o));""")
phc = R["phc"]
X, y, nom = np.array(phc["X"]), np.array(phc["y"]), phc["nombres"]
# Y: inflación trimestral desde el IPC mensual publicado (promedio trimestral del nivel, variación contra el trimestre anterior)
ipc = R["raw"]["ipc"]; y0, m0 = map(int, ipc["start"].split("-")[:2]); lv = {}
for i, v in enumerate(ipc["v"]):
    mm = (y0 * 12 + m0 - 1) + i
    if v is not None: lv[mm] = v
q = {}
for mm in lv:
    t0 = mm - mm % 3
    if all(t0 + j in lv for j in range(3)): q[t0] = sum(lv[t0 + j] for j in range(3)) / 3
def mes(d): return int(d[:4]) * 12 + int(d[5:7]) - 1
yref = [100 * (q[mes(d)] / q[mes(d) - 3] - 1) for d in phc["fechas"]]
check("series · la dependiente trimestral coincide con la variación del IPC promedio de cada trimestre, recalculada desde los datos publicados", close(y, yref, 1e-9), (y[:3], yref[:3]))
iy = [i for i, n in enumerate(nom) if "(t−1)" in n and "IPC" in n][0]
check("series · el rezago de Y es la dependiente del trimestre anterior", close(X[1:, iy], y[:-1], 1e-12))
ie = [i for i, n in enumerate(nom) if n.startswith("Escalón")][0]; ip = [i for i, n in enumerate(nom) if n.startswith("Pulso")][0]
check("series · escalón y pulso valen 1 exactamente en sus trimestres", list(X[:, ie]) == [1.0 if mes(d) >= mes("2023-10-01") else 0.0 for d in phc["fechas"]] and list(X[:, ip]) == [1.0 if mes("2020-04-01") <= mes(d) <= mes("2020-10-01") else 0.0 for d in phc["fechas"]])
ref = sm.OLS(y, X).fit(cov_type="HAC", cov_kwds={"maxlags": 3, "use_correction": True})
check("series · MCO con HAC (Bartlett, 3 rezagos, corrección n/(n−k)) coincide con statsmodels", close(phc["b"], ref.params, 1e-8) and close(phc["ee"], ref.bse, 1e-7), (phc["ee"][:3], ref.bse[:3]))
check("series · R² coincide con statsmodels", abs(phc["r2"] - ref.rsquared) < 1e-10, (phc["r2"], ref.rsquared))
check("series · Durbin-Watson coincide con statsmodels", abs(phc["dw"] - durbin_watson(y - X @ ref.params)) < 1e-10)
Xn = X / np.linalg.norm(X, axis=0); ev = np.linalg.eigvalsh(Xn.T @ Xn)
check("series · número de condición de X normalizada coincide con NumPy", abs(phc["cond"] - np.sqrt(ev.max() / ev.min())) < 1e-6 * phc["cond"], (phc["cond"], np.sqrt(ev.max() / ev.min())))

# ---------- 2. ARDL: efecto de largo plazo con método delta ----------
a = R["ardl"]; Xa, ya = np.array(a["X"]), np.array(a["y"]); ra = sm.OLS(ya, Xa).fit(cov_type="HAC", cov_kwds={"maxlags": 4, "use_correction": True})
iyl = [i for i, n in enumerate(a["nombres"]) if "IPC" in n and "(t−" in n]; ixl = [i for i, n in enumerate(a["nombres"]) if "cambio" in n.lower() or "Tipo" in n]
b, V = ra.params, ra.cov_params(); den = 1 - b[iyl].sum(); lr = b[ixl].sum() / den
g = np.zeros(len(b)); g[ixl] = 1 / den; g[iyl] = b[ixl].sum() / den ** 2
check("series · ARDL: coeficientes y errores HAC coinciden con statsmodels", close(a["b"], ra.params, 1e-8) and close(a["ee"], ra.bse, 1e-7))
check("series · ARDL: efecto de largo plazo y su error estándar (método delta) coinciden con el cálculo de NumPy", a["lp"] and abs(a["lp"][0]["valor"] - lr) < 1e-9 and abs(a["lp"][0]["ee"] - np.sqrt(g @ V @ g)) < 1e-8, (a["lp"], lr, np.sqrt(g @ V @ g)))

# ---------- 3. MC2E con HC1 ----------
iv = R["iv"]; Xi, yi = np.array(iv["X"]), np.array(iv["y"])
Z = np.array(iv["Z"]); check("series · MC2E: constante y endógena en la ecuación; constante y dos instrumentos en la primera etapa", Xi.shape[1] == 2 and Z.shape[1] == 3, (Xi.shape, Z.shape))
Xs = Xi
Pz = Z @ np.linalg.pinv(Z.T @ Z) @ Z.T; Xh = Pz @ Xs; biv = np.linalg.solve(Xh.T @ Xs, Xh.T @ yi); e = yi - Xs @ biv
A_ = np.linalg.inv(Xh.T @ Xh); n, k = Xs.shape; Vh = A_ @ (Xh.T * e ** 2) @ Xh @ A_ * n / (n - k)
check("series · MC2E: coeficientes y errores HC1 coinciden con mínimos cuadrados en dos etapas de NumPy", close(iv["b"], biv, 1e-8) and close(iv["ee"], np.sqrt(np.diag(Vh)), 1e-7), (iv["b"], biv, iv["ee"], np.sqrt(np.diag(Vh))))

# ---------- 4. espacio de variables: transformaciones, real y desestacionalizada ----------
T = node("""const v=k=>({serie:s(k),nombre:k,origen:'plataforma'});const ipcN=s('ipc');
const e1=C.espacio(E,N,[{...v('emae'),base:'orig',tr:'dlog'},{...v('emae'),base:'desest',tr:'niv'},{...v('base'),base:'real',tr:'niv'}],{frec:'M',ipc:ipcN,NU});
const raw={emae:ctx.ECO_DATA.emae,ipc:ctx.ECO_DATA.ipc,sal:ctx.ECO_DATA.base};
const d=C.descriptiva(e1.columnas[0]),cr=C.correlaciones(E,[e1.columnas[0],e1.columnas[2]]);
process.stdout.write(JSON.stringify({e1:{fechas:e1.fechas,cols:e1.columnas,propias:e1.propias,receta:e1.receta},raw,d,cr}));""")
def serie(o):
    y0, m0 = map(int, o["start"].split("-")[:2]); return {y0 * 12 + m0 - 1 + i: v for i, v in enumerate(o["v"]) if v is not None}
em, ip, sa = serie(T["raw"]["emae"]), serie(T["raw"]["ipc"]), serie(T["raw"]["sal"])
fe = [mes(d) for d in T["e1"]["fechas"]]
check("espacio · diferencia logarítmica ×100 igual a 100·Δln x", close(T["e1"]["cols"][0], [100 * (np.log(em[t]) - np.log(em[t - 1])) for t in fe], 1e-10))
pe = T["e1"]["propias"][2]; ult = max(mes(d) for d in pe["fechas"])
check("espacio · real: x(t) · IPC(base) / IPC(t), con base en el último mes con dato", close(pe["valores"], [sa[mes(d)] * ip[ult] / ip[mes(d)] for d in pe["fechas"]], 1e-10))
ks = sorted(em); serie_em = np.array([em[t] for t in ks]); dec = seasonal_decompose(serie_em, model="multiplicative", period=12, two_sided=True)
mapa = dict(zip(ks, serie_em / dec.seasonal))
pd_ = T["e1"]["propias"][1]
check("espacio · desestacionalizada (clásica multiplicativa) coincide con seasonal_decompose de statsmodels", close(pd_["valores"], [mapa[mes(d)] for d in pd_["fechas"]], 1e-9))
check("espacio · la receta informa la transformación, la deflactación y la desestacionalización", any("logarítmica" in p for p in T["e1"]["receta"][0]["pasos"]) and any("inflación" in p for p in T["e1"]["receta"][2]["pasos"]) and any("Desestacionalizada" in p for p in T["e1"]["receta"][1]["pasos"]))
c0 = np.array(T["e1"]["cols"][0]); d = T["d"]
check("descriptiva · media, mediana, desvío, cuartiles, asimetría y curtosis coinciden con NumPy y SciPy", abs(d["media"] - c0.mean()) < 1e-12 and abs(d["mediana"] - np.median(c0)) < 1e-12 and abs(d["desvio"] - c0.std(ddof=1)) < 1e-12 and abs(d["p25"] - np.percentile(c0, 25)) < 1e-12 and abs(d["asimetria"] - stats.skew(c0)) < 1e-10 and abs(d["curtosis"] - stats.kurtosis(c0, fisher=False)) < 1e-10)
pr = stats.pearsonr(T["e1"]["cols"][0], T["e1"]["cols"][2])
check("descriptiva · correlación de Pearson y su valor p coinciden con SciPy", abs(T["cr"][0][1]["r"] - pr[0]) < 1e-12 and abs(T["cr"][0][1]["p"] - pr[1]) < 1e-8, (T["cr"][0][1], pr))

# ---------- 5. pronóstico: backtesting de origen móvil recalculado ----------
rng = np.random.default_rng(8); z = np.zeros(120)
for t in range(1, 120): z[t] = 0.5 + 0.6 * z[t - 1] + rng.normal()
P = node("const r=C.pronostico(E,IN.y,{p:1,h:4,hBt:3,origenes:20});process.stdout.write(JSON.stringify({bt:r.backtest,pt:r.pt}));", {"y": z.tolist()})
errs = {h: [] for h in range(3)}; nv = {h: [] for h in range(3)}
n = len(z); nb = min(20, n - max(30, 4) - 1)
for o in range(n - nb - 3 + 1, n):
    tr = z[:o]; r = sm.OLS(tr[1:], sm.add_constant(tr[:-1])).fit(); last = tr[-1]; pts = []
    for h in range(3): last = r.params[0] + r.params[1] * last; pts.append(last)
    for h in range(3):
        if o + h < n: errs[h].append(z[o + h] - pts[h]); nv[h].append(z[o + h] - tr[-1])
rm = lambda a: float(np.sqrt(np.mean(np.square(a))))
check("pronóstico · RMSE del backtesting por horizonte coincide con reestimar el AR(1) en cada origen con statsmodels", all(abs(P["bt"]["tabla"][h]["rmse"] - rm(errs[h])) < 1e-9 and abs(P["bt"]["tabla"][h]["rmseNaive"] - rm(nv[h])) < 1e-12 for h in range(3)), (P["bt"]["tabla"], [rm(errs[h]) for h in range(3)]))

# ---------- 6. microdatos: MCO ponderado con errores por hogar, logit, cuantiles, categorías e interacciones ----------
rng = np.random.default_rng(21); nobs = 3000; hog = rng.integers(1, 900, nobs)
ed = rng.integers(18, 65, nobs); sx = rng.integers(1, 3, nobs); ne = rng.integers(1, 7, nobs); rg = rng.choice([1, 40, 43], nobs)
lny = 10 + 0.08 * ne + 0.03 * ed - 0.0003 * ed ** 2 - 0.2 * (sx == 2) + 0.1 * (rg == 43) + rng.normal(0, .5, nobs) + 0.2 * rng.normal(0, 1, 900)[hog - 1]
es = np.where(rng.random(nobs) < .9, 1, 2); yv = np.where(es == 1, np.round(np.exp(lny)), 0); w = rng.integers(50, 400, nobs)
q = {"ed": ed.tolist(), "sx": sx.tolist(), "ne": ne.tolist(), "rg": rg.tolist(), "ag": rg.tolist(), "es": es.tolist(), "co": [3] * nobs, "fo": [1] * nobs, "y": yv.tolist(), "h": [40] * nobs, "w": w.tolist(), "wi": w.tolist()}
amp = {"hg": hog.tolist(), "jf": [0] * nobs, "ec": [1] * nobs, "ae": (ne * 2 + 3).tolist(), "rm": [7] * nobs, "cl": [3] * nobs, "tm": [3] * nobs, "pe": [2] * nobs, "cm": [1] * nobs, "ix": [3] * nobs, "mn": [0] * nobs}
M = node("""const B=[{k:'2026T2',q:IN.q,a:IN.a,factor:1}];const sel=r=>({b:r.coef.map(c=>c.b),ee:r.coef.map(c=>c.ee),n:r.coef.map(c=>c.nombre),mg:r.coef.map(c=>c.mg),cols:r.datos.columnas,y:r.datos.columnas[0],w:r.datos.w,hg:r.datos.hogar,r2:r.r2,bases:r.bases});
const x=[{k:'ne',forma:'cat',base:4},{k:'edad',forma:'cuadratica'},{k:'mujer'},{k:'rg',forma:'cat',base:1}];
const o={mco:sel(C.ephModelo(E,{y:'lny',metodo:'mco',x,inter:[[1,2]],se:'hogar',peso:'pondiio'},B)),
logit:sel(C.ephModelo(E,{y:'desocupado',metodo:'logit',x:[{k:'edad'},{k:'mujer'}],peso:'pondera',se:'hc1'},B)),
cu:sel(C.ephModelo(E,{y:'lny',metodo:'cuantil',tau:0.5,x:[{k:'ae'},{k:'mujer'}],peso:'none'},B))};
process.stdout.write(JSON.stringify(o));""", {"q": q, "a": amp})
m = M["mco"]; Xm = np.column_stack([np.ones(len(m["y"]))] + m["cols"][1:]); ym = np.array(m["y"]); wm = np.array(m["w"])
check("EPH · categóricas como dummies sin la base, edad con cuadrado e interacción edad × mujer", "Nivel educativo: Secundaria completa" not in m["n"] and any(n.startswith("Nivel educativo: ") for n in m["n"]) and "Edad² / 100" in m["n"] and "Edad × Mujer" in m["n"] and "Región: GBA" not in m["n"], m["n"])
wr = sm.WLS(ym, Xm, weights=wm).fit(cov_type="cluster", cov_kwds={"groups": np.array(m["hg"])})
check("EPH · MCO ponderado (PONDIIO) con errores agrupados por hogar coincide con statsmodels", close(m["b"], wr.params, 1e-8) and close(m["ee"], wr.bse, 1e-6), (m["ee"][:3], wr.bse[:3]))
lg = M["logit"]; Xl = np.column_stack([np.ones(len(lg["y"]))] + lg["cols"][1:]); yl = np.array(lg["y"]); wl = np.array(lg["w"])
gl = sm.GLM(yl, Xl, family=sm.families.Binomial(), freq_weights=wl).fit(tol=1e-12)
p_ = 1 / (1 + np.exp(-(Xl @ gl.params))); me_edad = np.sum(wl * p_ * (1 - p_) * gl.params[1]) / wl.sum()
x1 = Xl.copy(); x1[:, 2] = 1; x0 = Xl.copy(); x0[:, 2] = 0; me_m = np.sum(wl * (1 / (1 + np.exp(-(x1 @ gl.params))) - 1 / (1 + np.exp(-(x0 @ gl.params))))) / wl.sum()
check("EPH · logit ponderado: coeficientes iguales a los de statsmodels (GLM binomial con pesos)", close(lg["b"], gl.params, 1e-6), (lg["b"], gl.params))
check("EPH · logit: efectos marginales promedio (derivada para la edad, diferencia discreta para mujer) coinciden con el cálculo de NumPy", abs(lg["mg"][1] - me_edad) < 1e-7 and abs(lg["mg"][2] - me_m) < 1e-7, (lg["mg"], me_edad, me_m))
cu = M["cu"]; Xc = np.column_stack([np.ones(len(cu["y"]))] + cu["cols"][1:]); qr = sm.QuantReg(np.array(cu["y"]), Xc).fit(q=0.5)
check("EPH · regresión por cuantiles (mediana) cerca de QuantReg de statsmodels (aproximación IRLS)", np.max(np.abs(np.array(cu["b"]) - qr.params)) < 0.01, (cu["b"], qr.params))

# ---------- 7. microdatos con variable macro: un valor por trimestre y errores agrupados por trimestre ----------
ks7 = ["2025T1", "2025T2", "2025T3", "2025T4", "2026T1", "2026T2"]; infl = {"2025T1": 6.1, "2025T2": 4.8, "2025T3": 5.6, "2025T4": 7.9, "2026T1": 8.3, "2026T2": 6.9}
B7 = []
for j, k in enumerate(ks7):
    rq = np.random.default_rng(40 + j); n7 = 800; e7 = rq.integers(18, 65, n7); s7 = rq.integers(1, 3, n7); n_e = rq.integers(1, 7, n7)
    l7 = 10 + 0.08 * n_e - 0.2 * (s7 == 2) - 0.03 * infl[k] + rq.normal(0, .5, n7) + rq.normal(0, .08)
    w7 = rq.integers(50, 400, n7); h7 = (j * 1000 + rq.integers(1, 300, n7)).tolist()
    B7.append({"k": k, "q": {"ed": e7.tolist(), "sx": s7.tolist(), "ne": n_e.tolist(), "rg": [1] * n7, "ag": [32] * n7, "es": [1] * n7, "co": [3] * n7, "fo": [1] * n7, "y": np.round(np.exp(l7)).tolist(), "h": [40] * n7, "w": w7.tolist(), "wi": w7.tolist()},
               "a": {"hg": h7, "jf": [0] * n7, "ec": [1] * n7, "ae": (n_e * 2 + 3).tolist(), "rm": [7] * n7, "cl": [3] * n7, "tm": [3] * n7, "pe": [2] * n7, "cm": [1] * n7, "ix": [3] * n7, "mn": [0] * n7}, "factor": 1})
M7 = node("""const sp=se=>({y:'lny',metodo:'mco',x:[{k:'edad'},{k:'mujer'}],macro:[{titulo:'Inflación mensual',valores:IN.m}],se,peso:'pondiio'});
const r=C.ephModelo(E,sp('trimestre'),IN.B),rh=C.ephModelo(E,sp('hogar'),IN.B);let err1='',err2='';
try{C.ephModelo(E,sp('trimestre'),IN.B.slice(0,2))}catch(e){err1=e.message}
try{C.ephModelo(E,Object.assign(sp('trimestre'),{efTrimestre:true}),IN.B)}catch(e){err2=e.message}
process.stdout.write(JSON.stringify({b:r.coef.map(c=>c.b),ee:r.coef.map(c=>c.ee),n:r.coef.map(c=>c.nombre),cols:r.datos.columnas,w:r.datos.w,tq:r.datos.trimestre,avisos:r.avisos,tipo:r.tipoSE,avisoH:rh.avisos,err1,err2}));""", {"B": B7, "m": infl})
X7 = np.column_stack([np.ones(len(M7["cols"][0]))] + M7["cols"][1:]); g7 = np.array(M7["tq"])
check("EPH macro · la variable macro toma el valor de su trimestre para cada persona", "Inflación mensual" in M7["n"] and all(abs(M7["cols"][-1][i] - infl[g7[i]]) < 1e-12 for i in range(len(g7))))
w7r = sm.WLS(np.array(M7["cols"][0]), X7, weights=np.array(M7["w"])).fit(cov_type="cluster", cov_kwds={"groups": pd.factorize(g7)[0]})
check("EPH macro · MCO ponderado con errores agrupados por trimestre coincide con statsmodels", close(M7["b"], w7r.params, 1e-8) and close(M7["ee"], w7r.bse, 1e-6), (M7["ee"], w7r.bse.tolist()))
check("EPH macro · avisa los pocos grupos, rechaza menos de 3 trimestres y la colinealidad con efectos fijos de trimestre", any("6 grupos" in a and "poco confiable" in a for a in M7["avisos"]) and any("agrupá los errores por trimestre" in a for a in M7["avisoH"]) and "al menos 3 trimestres" in M7["err1"] and "colineal" in M7["err2"], (M7["avisos"], M7["err1"], M7["err2"]))

print(f"{len(OK)} pasaron, {len(FAIL)} fallaron.")
sys.exit(1 if FAIL else 0)
