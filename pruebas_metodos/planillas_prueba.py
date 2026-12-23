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
       "sociedad/indice_salarios.csv": "indice_salarios.csv", "sh_issp_AAAA.xls": "sh_issp_2026.xls",
       "sh_oferta_demanda_MM_AA.xls@3-9-47": "sh_oferta_demanda_12_26.xls",
       "ica_cuadros_DD_MM_AA.xls@3-2-40": "ica_cuadros_18_12_26.xls", "sociedad/serie_cba_cbt.xls": "serie_cba_cbt.xls", "serie_ipi_minero.xlsx": "serie_ipi_minero.xlsx",
       "sh_isac_AAAA.xls": "sh_isac_2026.xls", "sh_ipi_manufacturero_AAAA.xls": "sh_ipi_manufacturero_2026.xls",
       "trabajoregistrado_AAMM_estadisticas.xlsx@trabajo-registrado": "trabajoregistrado_2609_estadisticas.xlsx",
       "https://www.bcra.gob.ar/archivos/Pdfs/PublicacionesEstadisticas/informes/relevamiento-expectativas-mercado-historico.xlsx": "relevamiento-expectativas-mercado-historico.xlsx",
       "sociedad/cuadros_tasas_indicadores_eph_MM_AA.xls@4-31-58": "cuadros_tasas_indicadores_eph_12_26.xls", "cin_TT_AAAA.xls@3-35-45": "cin_III_2026.xls",
       "sociedad/cuadros_eph_informe_MM_AA.xls@4-31-58": "cuadros_eph_informe_12_26.xls"}
# 1. formatos de fecha
cols = {f: P.columnas((FIX / f).read_bytes(), f) for f in set(FIJ.values())}
T("celdas fecha (supermercados): meses consecutivos desde ene-2017", any(min(c["serie"]) == "2017-01" and c["frecuencia"] == "M" for c in cols["serie_supermercados.xlsx"]))
T("año en una fila y meses debajo («Año 2016», «Julio*»): capacidad instalada", any(min(c["serie"]) == "2016-01" and len(c["serie"]) >= 120 for c in cols["sh_capacidad_12_26.xls"]))
T("cuadro transpuesto con el año en una fila y los trimestres debajo (PIB, «2024 (1)»): llega al último trimestre", any(c["hoja"].endswith("|t") and max(c["serie"]) >= "2026-07" for c in cols["sh_oferta_demanda_12_26.xls"]))
T("las filas de notas y variaciones no se toman como datos", all(re.fullmatch(r"\d{4}-\d{2}", p) for v in cols.values() for c in v for p in c["serie"]))
# 2. cada serie migrada se lee de su planilla y reproduce lo publicado
C = json.loads((RAIZ / "catalogo_series.json").read_text(encoding="utf-8"))["series"]
gen = {k: c["fuentes"][0]["id"] for k, c in C.items() if c["fuentes"][0]["fuente"] in ("indec", "trabajo", "bcraplanilla") and FI.es_general(c["fuentes"][0]["id"]) and not c["fuentes"][0].get("historia_corta") and not str(c.get("origen", "")).startswith("incorporada de la BETA")}  # v33: las de la BETA tienen pruebas propias
T("hay series migradas a lectura directa con el organismo como principal y el respaldo declarado", len(gen) >= 25 and all(any(f.get("respaldo") for f in C[k]["fuentes"][1:]) or C[k]["fuentes"][0].get("sin_respaldo") for k in gen), len(gen))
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
    if o is None:  # v34.3: serie recién incorporada al catálogo, todavía sin publicar; la auditoría independiente igual tiene que leer lo mismo
        if dict(AH.obs_planilla(body, FIJ[archivo], i.split("#")[1], int(i.split("#")[2]))) != pares or not pares:
            peor = (9, f"{k}: la auditoría independiente no coincide o no hay datos"); break
        continue
    paso = 3 if re.search(r'\bf: "T"', cuerpo) else 1
    y, m = map(int, o["start"][:7].split("-"))
    errs = []
    for j, v in enumerate(o["v"]):
        t = y * 12 + m - 1 + j * paso; f = f"{t // 12}-{t % 12 + 1:02d}-01"
        if v and f in pares:
            errs.append((abs(pares[f] / v - 1), f"{k} {f}: {pares[f]} vs {v}"))
    ult = set(sorted(f for _, f in [(0, x.split(" ")[1].rstrip(":")) for _, x in errs])[-3:]) if errs else set()
    tolk = 0.01 if "desest" in k else 0.012 if k.startswith("desoc_") else 0.005  # desestacionalizadas; tasas regionales redondeadas a un decimal
    errs = [(e, x) for e, x in errs if not (x.split(" ")[1].rstrip(":") in ult and e <= 0.03)] if any(e > tolk for e, x in errs) else errs
    errs = [(e / tolk * 0.005, x) for e, x in errs]
    errs.sort(reverse=True)
    # la misma regla que la migración: a lo sumo una revisión puntual, y solo con 50 o más períodos comunes
    if len(errs) >= 50 and errs and errs[0][0] > 0.005 and (len(errs) < 2 or errs[1][0] <= 0.005):
        errs = errs[1:]
    if errs and errs[0][0] > peor[0]:
        peor = errs[0]
    aud = dict(AH.obs_planilla(body, FIJ[archivo], i.split("#")[1], int(i.split("#")[2])))
    if aud != pares:
        peor = (9, f"{k}: la auditoría independiente no coincide ({len(aud)} vs {len(pares)})"); break
T("las series migradas reproducen lo publicado (error ≤ 0,5%) y la auditoría independiente lee lo mismo", peor[0] <= 0.005, peor)
# trimestres con llamada a nota («3°(1)», «3° (3)», «3°*»): coincidir entre los dos lectores no alcanza, los dos deben leer todos
_inf = (FIX / "cuadros_eph_informe_12_26.xls").read_bytes(); _id = C["desoc_nea"]["fuentes"][0]["id"]
_p = dict(FI.pares(_id, FI.leer_archivo("cuadros_eph_informe_12_26.xls", _inf, True)))
_a = dict(AH.obs_planilla(_inf, "cuadros_eph_informe_12_26.xls", _id.split("#")[1], int(_id.split("#")[2])))
_q = [f"{y}-{m:02d}-01" for y in range(2016, 2027) for m in (1, 4, 7, 10) if "2016-04" <= f"{y}-{m:02d}" <= "2026-07"]
T("informe de la EPH: los dos lectores leen los 42 trimestres (2T2016 a 3T2026), incluidos los que llevan llamada a nota",
  sorted(_p) == _q and _a == _p and _p["2019-07-01"] is not None and _p["2026-07-01"] == 6.3, (len(_p), len(_a), sorted(set(_q) - set(_p))[:5]))
# una principal que arranca después de lo publicado se rechazaría («no se pierde historia»): tiene que declararse de historia corta
tarde = []
for k, c in C.items():
    f0 = c["fuentes"][0]
    if f0["fuente"] in ("indec", "trabajo", "bcraplanilla") and FI.es_general(f0["id"]) and f0["id"].split("#")[0] in FIJ and not f0.get("historia_corta"):
        fx = FIJ[f0["id"].split("#")[0]]
        p0 = FI.pares(f0["id"], FI.leer_archivo(fx, (FIX / fx).read_bytes(), True))[0][0][:7]
        pub0 = AD.leer_publicado(k, "data.js")[0]
        if pub0 and p0 > pub0["start"][:7]:  # una serie nueva todavía no publicada no tiene con qué compararse
            tarde.append(k)
T("ninguna fuente principal arranca después de lo publicado sin estar declarada de historia corta", not tarde, tarde)
# 3. un cuadro que cambia se rechaza (y entra el respaldo)
k0 = next(k for k, i in gen.items() if i.startswith("serie_supermercados"))
malo = re.sub(r"#[^#]*$", "#otro encabezado", gen[k0])
try:
    FI.pares(malo, FI.leer_archivo("serie_supermercados.xlsx", (FIX / "serie_supermercados.xlsx").read_bytes(), True)); T("un encabezado distinto se rechaza", False)
except FI.FormatoIndec:
    T("un encabezado distinto se rechaza", True)
# 3b. fuente principal con historia corta (RIPTE: tabla web de 22 meses que corrige un mes mal cargado en datos.gob.ar)
cat = C["ripte"]; body = (FIX / "ripte.html").read_bytes()
pag = {AD.mi(f[:7]): v for f, v in FI.pares(cat["fuentes"][0]["id"], FI.leer_archivo("ripte", body, True))}
o, _ = AD.leer_publicado("ripte", "data.js"); t0 = AD.mi(o["start"])
ago = AD.mi("2026-08")
hist = {t0 + i: v for i, v in enumerate(o["v"]) if v is not None and t0 + i <= ago}
hist[ago] = hist[AD.mi("2026-06")]  # el error real del portal: agosto de 2026 repetía junio (1.915.878,76)
k0 = f"{cat['fuentes'][0]['fuente']}:{cat['fuentes'][0]['id']}"; k1 = f"{cat['fuentes'][1]['fuente']}:{cat['fuentes'][1]['id']}"
per, origen = AD.combinar(cat, [(k0, pag), (k1, hist)])
ago = AD.mi("2026-08")
T("historia corta: la página manda en los meses que cubre (corrige el agosto repetido del portal) y la historia anterior se conserva",
  per[ago] == pag[ago] and hist[ago] != pag[ago] and min(per) == min(hist) and all(per[t] == hist[t] for t in hist if t < min(pag)) and origen[min(hist)] == k1 and origen[ago] == k0)
malo = dict(hist); malo[AD.mi("2025-06")] *= 1.05
try:
    AD.combinar(cat, [(k0, pag), (k1, malo)]); T("historia corta: una diferencia fuera de los últimos meses rechaza el empalme", False)
except ValueError:
    T("historia corta: una diferencia fuera de los últimos meses rechaza el empalme", True)
# 4. nombres con mes y año del informe
FI._NOMBRES.clear()
FI.DESCARGAR = lambda u: b'<a href="/ftp/cuadros/economia/sh_capacidad_11_26.xls">x</a> <a href="/ftp/cuadros/economia/sh_capacidad_12_26.xls">y</a> sh_capacidad_09_25.xls' if u.endswith("/3/6/15") else None
T("el nombre que cambia en cada informe se resuelve con la página del tema (el más reciente)", FI.nombre_real("sh_capacidad_MM_AA.xls@3-6-15") == "sh_capacidad_12_26.xls"
  and FI.url("sh_capacidad_12_26.xls").endswith("/ftp/cuadros/economia/sh_capacidad_12_26.xls") and FI.url("sociedad/indice_salarios.csv").endswith("/ftp/cuadros/sociedad/indice_salarios.csv"))
FI._NOMBRES.clear()
FI.DESCARGAR = lambda u: b'href="https://www.argentina.gob.ar/sites/default/files/trabajoregistrado_2608_estadisticas.xlsx" trabajoregistrado_2609_estadisticas.xlsx' if "trabajo-registrado" in u else None
T("Trabajo: el archivo mensual (AAMM) se resuelve en la página del ministerio y se baja de su carpeta de archivos",
  FI.url(FI.nombre_real("trabajoregistrado_AAMM_estadisticas.xlsx@trabajo-registrado")) == "https://www.argentina.gob.ar/sites/default/files/trabajoregistrado_2609_estadisticas.xlsx")
FI._NOMBRES.clear()
FI.DESCARGAR = lambda u: b"cin_I_2026.xls cin_II_2026.xls cin_IV_2025.xls" if u.endswith("/3/35/45") else None
T("balanza de pagos: el trimestre en números romanos se resuelve (el más reciente)", FI.nombre_real("cin_TT_AAAA.xls@3-35-45") == "cin_II_2026.xls")
FI._NOMBRES.clear(); FI.DESCARGAR = lambda u: b"sin archivos"
try:
    FI.nombre_real("sh_capacidad_MM_AA.xls@3-6-15"); T("si la página no lista el archivo, la lectura falla (entra el respaldo)", False)
except FI.FormatoIndec:
    T("si la página no lista el archivo, la lectura falla (entra el respaldo)", True)
FI.DESCARGAR = None; FI._NOMBRES.clear()
# v33 · cuentas nacionales de la BETA (DATA-002 y DATA-003): componentes de la demanda y PIB histórico 1980–2005
_of = (FIX / "sh_oferta_demanda_12_26.xls").read_bytes(); _ofl = FI.leer_archivo("sh_oferta_demanda_12_26.xls", _of, True)
_comp = {k: C[k]["fuentes"][0]["id"] for k in ("consumo_privado_real_indec", "consumo_publico_real_indec", "exportaciones_reales_indec", "capital_fijo_real_indec", "importaciones_reales_indec")}
_ok = all(len(FI.pares(i, _ofl)) == 91 and dict(AH.obs_planilla(_of, "sh_oferta_demanda_12_26.xls", i.split("#")[1], int(i.split("#")[2]))) == dict(FI.pares(i, _ofl)) for i in _comp.values())
T("componentes reales de la demanda (base 2004): 91 trimestres del cuadro 1 y la auditoría independiente lee lo mismo", _ok)
_ph = (FIX / "pbi_80-05_cuadro1.xls").read_bytes(); _id = C["pibr_indec_1980_2005_trim"]["fuentes"][0]["id"]
_p = FI.pares(_id, FI.leer_archivo(FI.nombre_real(_id.split("#")[0]), _ph))
import tempfile as _tf, hashlib as _hl
_d = _tf.mkdtemp(); os.makedirs(os.path.join(_d, "indec", "_archivos")); open(os.path.join(_d, "indec", "_archivos", "x_pbi.xls"), "wb").write(_ph)
_a = AH.obs_indec(_d, _id, {"archivo": "pbi_80-05_cuadro1.xls", "crudo": "x_pbi.xls", "sha256_archivo": _hl.sha256(_ph).hexdigest()})
T("PIB histórico 1980–2005: 104 trimestres del archivo con huella oficial, de 1T1980 a 4T2005, y la auditoría lee lo mismo",
  len(_p) == 104 and _p[0][0] == "1980-01-01" and _p[-1][0] == "2005-10-01" and dict(_a) == dict(_p), (len(_p), len(_a)))
try:
    FI.leer_archivo("pbi_80-05_cuadro1.xls", _ph[:-1] + b"x"); T("un archivo histórico distinto del de la ficha oficial se rechaza", False)
except FI.FormatoIndec:
    T("un archivo histórico distinto del de la ficha oficial se rechaza", True)
T("las series trimestrales anualizadas pasan a anual con el promedio (no con la suma)", all(v.get("agregacion") == "prom" for v in C.values() if "trimestral anualizado" in v.get("nombre", "").lower()))

print(f"{ok} pasaron, {len(mal)} fallaron")
sys.exit(1 if mal else 0)
