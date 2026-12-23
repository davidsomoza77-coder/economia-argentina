"""Controles de los indicadores trimestrales de la EPH (eph_indicadores.js).

1. Estimadores contra casos de resultado conocido (cuantil ponderado, Gini, moda por tramos).
2. Estructura: trimestres consecutivos, manifiesto vigente, longitudes, rangos.
3. Contraste con el cálculo anterior e independiente de la plataforma (eph_series.js) en los trimestres comunes.
Uso: python pruebas_metodos/eph_indicadores_prueba.py
"""
import hashlib, json, re, sys
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "motor"))
import eph_indicadores as EI  # noqa: E402

ok = 0; mal = []


def T(nombre, cond, det=""):
    global ok
    if cond:
        ok += 1; print("  ok    " + nombre)
    else:
        mal.append(nombre); print("  FALLA " + nombre + (" → " + str(det)[:200] if det else ""))


def js(path, var):
    t = Path(path).read_text(encoding="utf8")
    m = re.search(r"window\." + var + r"\s*=\s*(\{.*\});?\s*$", t, re.S)
    return json.loads(m.group(1).rstrip(";"))


# 1. estimadores
x = np.array([1, 2, 3, 4, 5], float); w = np.ones(5)
T("cuantil ponderado: mediana de 1..5 es 3 y el peso cuenta", EI.wq(x, w, .5) == 3 and EI.wq(x, np.array([1, 1, 1, 1, 10.]), .5) == 5)
T("Gini: igualdad perfecta da 0 y un solo perceptor de n=4 da 0,75", abs(EI.gini(np.ones(4), np.ones(4))) < 1e-12 and abs(EI.gini(np.array([0, 0, 0, 1.]), np.ones(4)) - 0.75) < 1e-12)
T("Gini: duplicar el peso de cada caso no cambia el resultado", abs(EI.gini(x, w) - EI.gini(x, 2 * w)) < 1e-12)
y = np.array([1000] * 50 + [1003, 997, 1010] + list(range(500, 2000, 37)), float)
T("moda por tramos: cae en el número redondo donde se amontonan las respuestas", EI.moda(y, np.ones(len(y))) == 1000)

sys.path.insert(0, str(RAIZ / "herramientas"))
import eph_nuevo as EN  # noqa: E402
T("actualización: busca el trimestre siguiente con los nombres que usa el INDEC", EN.siguiente("2026T2") == "2026T3" and EN.siguiente("2026T4") == "2027T1"
  and "EPH_usu_3_Trim_2026_txt.zip" in EN.candidatos("2026T3") and "EPH_usu_1er_Trim_2027_txt.zip" in EN.candidatos("2027T1"))
# v33: el INDEC responde con una página HTML cuando la base todavía no existe; eso es «no publicado», no una falla
import tempfile, io as _io, contextlib as _cl  # noqa: E402
with tempfile.TemporaryDirectory() as _d:
    _m = Path(_d) / "m.json"; _m.write_text(json.dumps({"archivos": {"2026T2": {}}}), encoding="utf8")
    _orig = EN.bajar; EN.bajar = lambda url: b"<!DOCTYPE html><html><body>No encontrado</body></html>"
    _argv = sys.argv; sys.argv = ["eph_nuevo.py", "--manifiesto", str(_m)]; _out = _io.StringIO()
    try:
        with _cl.redirect_stdout(_out): _rc = EN.main()
    finally:
        EN.bajar = _orig; sys.argv = _argv
    T("actualización: la página HTML del INDEC para una base aún no publicada se informa como pendiente, sin error",
      _rc == 0 and "todavía no publicado" in _out.getvalue() and "2026T3" not in json.loads(_m.read_text())["archivos"], _out.getvalue())

# 2. estructura
B = js(RAIZ / "eph_indicadores.js", "ECO_EPH_IND")
qs = B["q"]
cons = all(EI_sig == qs[i + 1] for i, EI_sig in enumerate([f"{int(q[:4]) + (q[-1] == '4')}T{1 if q[-1] == '4' else int(q[-1]) + 1}" for q in qs[:-1]]))
T("trimestres consecutivos desde 2T2016", qs[0] == "2016T2" and cons, qs[:3])
man = hashlib.sha256((RAIZ / "herramientas/eph_fuentes.json").read_bytes()).hexdigest()
F = json.loads((RAIZ / "herramientas/eph_fuentes.json").read_text(encoding="utf8"))
T("calculado con el manifiesto vigente y todos sus trimestres", B["manifiesto"] == man and sorted(F["archivos"]) == sorted(qs), (B["manifiesto"][:12], man[:12]))
T("cada serie y su conteo muestral tienen un valor por trimestre", all(len(v) == len(qs) and len(B["n"][k]) == len(qs) for k, v in B["series"].items()))
T("cada serie tiene su definición (universo, ponderador, fórmula)", all(k.split("|")[0] in B["definiciones"] and all(c in B["definiciones"][k.split("|")[0]] for c in ("universo", "ponderador", "formula")) for k in B["series"]))
tasas = [v for k, s in B["series"].items() if B["definiciones"][k.split("|")[0]]["u"] == "%" and not k.startswith("brecha") for v in s if v is not None]
T("tasas y participaciones entre 0 y 100", all(0 <= v <= 100 for v in tasas))
T("Gini entre 0 y 1", all(0 < v < 1 for k, s in B["series"].items() if k.startswith("gini") for v in s if v is not None))
mon = [k for k in B["series"] if B["definiciones"][k.split("|")[0]].get("monetaria")]
T("ingresos positivos y en orden p10 ≤ mediana ≤ p90", all(v > 0 for k in mon for v in B["series"][k] if v is not None)
  and all(a <= b <= c for g in EI.GRUPOS for geo, sx in EI.COMBOS
          for a, b, c in zip(B["series"][f"y_{g}_p10|{geo}|{sx}"], B["series"][f"y_{g}_mediana|{geo}|{sx}"], B["series"][f"y_{g}_p90|{geo}|{sx}"]) if None not in (a, b, c)))
T("las regiones suman la muestra total", all(sum(B["n"][f"des|{g}|a"][i] for g in EI.GEOS if g != "tot") == B["n"]["des|tot|a"][i] for i in range(len(qs))))
T("varones y mujeres suman la muestra total", all(B["n"]["des|tot|v"][i] + B["n"]["des|tot|m"][i] == B["n"]["des|tot|a"][i] for i in range(len(qs))))
# 3. contraste
A = js(RAIZ / "eph_series.js", "EPH_SERIES")
reg = {"1": "gba", "40": "noa", "41": "nea", "42": "cuy", "43": "pam", "44": "pat"}
pares = [("act", "act"), ("emp", "emp"), ("des", "des"), ("inf", "inf"), ("y_oc", "y_ocu_media"), ("y_med", "y_ocu_mediana"), ("ipcf_med", "ipcf_mediana"), ("gini", "gini_ipcf")]
peor = (0, "")
for i, q in enumerate(A["q"]):
    if q not in qs:
        continue
    j = qs.index(q)
    for a, b in pares:
        cmp = [(A["nat"][i].get(a), B["series"][f"{b}|tot|a"][j], "tot")] + [(A["nat"][i]["reg"].get(r, {}).get(a), B["series"][f"{b}|{g}|a"][j], g) for r, g in reg.items()]
        for u, v, g in cmp:
            if u is None or v is None:
                continue
            d = abs(u - v) / max(1e-9, abs(u))
            if d > peor[0]:
                peor = (d, f"{q} {a} {g}: {u} vs {v}")
T("coincide con el cálculo independiente anterior (8 indicadores, total y regiones) dentro del redondeo", peor[0] < 2e-4, peor)
print(f"{ok} pasaron, {len(mal)} fallaron")
sys.exit(1 if mal else 0)
