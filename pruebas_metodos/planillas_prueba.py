"""Lectura directa de planillas del INDEC (v32): lector general, emparejamiento con lo publicado, auditoría independiente
y resolución de nombres que cambian en cada informe. Usa planillas oficiales guardadas en tests/datos_indec.
Uso: python pruebas_metodos/planillas_prueba.py
"""
import json, os, re, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ)); os.chdir(RAIZ)
import planillas as P  # noqa: E402
import fuentes_indec as FI  # noqa: E402
import auditar_historia as AH  # noqa: E402
import actualizar_datos as AD  # noqa: E402

ok = 0; mal = []


def T(n, c, d=""):
    global ok
    if c:
        ok += 1; print("  ok    " + n)
    else:
        mal.append(n); print("  FALLA " + n + (" → " + str(d)[:240] if d else ""))


FIX = RAIZ / "tests/datos_indec"
FIJ = {"serie_supermercados.xlsx": "serie_supermercados.xlsx", "serie_autoservicios_mayoristas.xlsx": "serie_autoservicios_mayoristas.xlsx",
       "sh_compras_MM_AA.xls@3-1-36": "sh_compras_11_26.xls", "sh_capacidad_MM_AA.xls@3-6-15": "sh_capacidad_12_26.xls",
       "sociedad/indice_salarios.csv": "indice_salarios.csv", "sh_issp_AAAA.xls": "sh_issp_2026.xls"}
# 1. formatos de fecha
cols = {f: P.columnas((FIX / f).read_bytes(), f) for f in set(FIJ.values())}
T("celdas fecha (supermercados): meses consecutivos desde ene-2017", any(min(c["serie"]) == "2017-01" and c["frecuencia"] == "M" for c in cols["serie_supermercados.xlsx"]))
T("año en una fila y meses debajo («Año 2016», «Julio*»): capacidad instalada", any(min(c["serie"]) == "2016-01" and len(c["serie"]) >= 120 for c in cols["sh_capacidad_12_26.xls"]))
T("las filas de notas y variaciones no se toman como datos", all(re.fullmatch(r"\d{4}-\d{2}", p) for v in cols.values() for c in v for p in c["serie"]))
# 2. cada serie migrada se lee de su planilla y reproduce lo publicado
C = json.loads((RAIZ / "catalogo_series.json").read_text(encoding="utf-8"))["series"]
gen = {k: c["fuentes"][0]["id"] for k, c in C.items() if c["fuentes"][0]["fuente"] == "indec" and FI.es_general(c["fuentes"][0]["id"])}
T("hay series migradas a lectura directa con el organismo como principal y el respaldo declarado", len(gen) >= 25 and all(any(f.get("respaldo") for f in C[k]["fuentes"][1:]) for k in gen), len(gen))
peor = (0, "")
for k, i in gen.items():
    archivo = i.split("#")[0]
    if archivo not in FIJ:
        continue
    body = (FIX / FIJ[archivo]).read_bytes()
    try:
        pares = dict(FI.pares(i, FI.leer_archivo(FIJ[archivo], body, True)))
    except Exception as e:  # noqa: BLE001
        peor = (9, f"{k}: {e}"); break
    o, cuerpo = AD.leer_publicado(k, "data.js")
    paso = 3 if re.search(r'\bf: "T"', cuerpo) else 1
    y, m = map(int, o["start"][:7].split("-"))
    for j, v in enumerate(o["v"]):
        t = y * 12 + m - 1 + j * paso; f = f"{t // 12}-{t % 12 + 1:02d}-01"
        if v and f in pares and abs(pares[f] / v - 1) > peor[0]:
            peor = (abs(pares[f] / v - 1), f"{k} {f}: {pares[f]} vs {v}")
    aud = dict(AH.obs_planilla(body, FIJ[archivo], i.split("#")[1], int(i.split("#")[2])))
    if aud != pares:
        peor = (9, f"{k}: la auditoría independiente no coincide ({len(aud)} vs {len(pares)})"); break
T("las series migradas reproducen lo publicado (error ≤ 0,5%) y la auditoría independiente lee lo mismo", peor[0] <= 0.005, peor)
# 3. un cuadro que cambia se rechaza (y entra el respaldo)
k0 = next(k for k, i in gen.items() if i.startswith("serie_supermercados"))
malo = re.sub(r"#[^#]*$", "#otro encabezado", gen[k0])
try:
    FI.pares(malo, FI.leer_archivo("serie_supermercados.xlsx", (FIX / "serie_supermercados.xlsx").read_bytes(), True)); T("un encabezado distinto se rechaza", False)
except FI.FormatoIndec:
    T("un encabezado distinto se rechaza", True)
# 4. nombres con mes y año del informe
FI._NOMBRES.clear()
FI.DESCARGAR = lambda u: b'<a href="/ftp/cuadros/economia/sh_capacidad_11_26.xls">x</a> <a href="/ftp/cuadros/economia/sh_capacidad_12_26.xls">y</a> sh_capacidad_09_25.xls' if u.endswith("/3/6/15") else None
T("el nombre que cambia en cada informe se resuelve con la página del tema (el más reciente)", FI.nombre_real("sh_capacidad_MM_AA.xls@3-6-15") == "sh_capacidad_12_26.xls"
  and FI.url("sh_capacidad_12_26.xls").endswith("/ftp/cuadros/economia/sh_capacidad_12_26.xls") and FI.url("sociedad/indice_salarios.csv").endswith("/ftp/cuadros/sociedad/indice_salarios.csv"))
FI._NOMBRES.clear(); FI.DESCARGAR = lambda u: b"sin archivos"
try:
    FI.nombre_real("sh_capacidad_MM_AA.xls@3-6-15"); T("si la página no lista el archivo, la lectura falla (entra el respaldo)", False)
except FI.FormatoIndec:
    T("si la página no lista el archivo, la lectura falla (entra el respaldo)", True)
FI.DESCARGAR = None; FI._NOMBRES.clear()
print(f"{ok} pasaron, {len(mal)} fallaron")
sys.exit(1 if mal else 0)
