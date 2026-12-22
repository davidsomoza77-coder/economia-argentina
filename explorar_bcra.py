"""Exploración de la familia BCRA (corre en GitHub Actions): baja el listado y la historia completa de la API de estadísticas
monetarias v4.0 y las planillas públicas del BCRA, para emparejarlas por valores con las series de datos.gob.ar."""
import json, os, time, urllib.request, urllib.error, gzip, datetime as dt

OUT = "salida_bcra"
os.makedirs(OUT, exist_ok=True)
UA = {"User-Agent": "ECONOMIA-Argentina/actualizador", "Accept": "*/*"}
registro = []


def bajar(url, intentos=4, timeout=90):
    for k in range(intentos):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return e.code, e.read()
            time.sleep(2 * (k + 1))
        except Exception:
            time.sleep(2 * (k + 1))
    return None, b""


# 1. Listado de variables de la API v4
lista, off = [], 0
while True:  # el listado se pagina de a 1000
    st, body = bajar(f"https://api.bcra.gob.ar/estadisticas/v4.0/monetarias?limit=1000&offset={off}")
    registro.append(["listado", off, st, len(body)])
    pag = json.loads(body).get("results", []) if st == 200 else []
    vistos = {v.get("idVariable") for v in lista}
    nuevos = [v for v in pag if v.get("idVariable") not in vistos]
    lista += nuevos
    if len(pag) < 1000 or not nuevos or off >= 5000: break  # sin variables nuevas: la API no pagina el listado
    off += 1000
json.dump(lista, open(f"{OUT}/listado.json", "w"), ensure_ascii=False)

# 2. Historia completa de cada variable (paginada)
hoy = dt.date.today().isoformat()
series = {}
for v in lista:
    vid = v.get("idVariable")
    filas, off = [], 0
    while True:
        st, b = bajar(f"https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/{vid}?desde=1990-01-01&hasta={hoy}&limit=3000&offset={off}")
        if st != 200:
            registro.append([vid, st, len(b)]); break
        j = json.loads(b)
        res = j.get("results") or []
        det = res[0].get("detalle", []) if res and isinstance(res[0], dict) and "detalle" in res[0] else res
        filas += [[d.get("fecha"), d.get("valor")] for d in det]
        tot = (j.get("metadata") or {}).get("resultset", {}).get("count")
        off += 3000
        if not det or (tot is not None and off >= tot) or len(det) < 3000:
            break
        time.sleep(0.2)
    series[str(vid)] = filas
    time.sleep(0.2)
with gzip.open(f"{OUT}/series_api.json.gz", "wt", encoding="utf-8") as f:
    json.dump(series, f)

# 3. Planillas públicas del BCRA
PLANILLAS = {
    "series.xlsm": "https://www.bcra.gob.ar/Pdfs/PublicacionesEstadisticas/series.xlsm",
    "ITCRMSerie.xlsx": "https://www.bcra.gob.ar/Pdfs/PublicacionesEstadisticas/ITCRMSerie.xlsx",
    "historicorem.xlsx": "https://www.bcra.gob.ar/Pdfs/PublicacionesEstadisticas/historico-relevamiento-expectativas-mercado.xlsx",
    "Infsist.htm": "https://www.bcra.gob.ar/SistemasFinancierosYdePagos/Entidades_financieras_informacion_general.asp",
    "pagina_estadisticas.htm": "https://www.bcra.gob.ar/PublicacionesEstadisticas/Principales_variables.asp",
    "planillas.htm": "https://www.bcra.gob.ar/PublicacionesEstadisticas/Planillas_estadisticas.asp",
    "boletin_estadistico.htm": "https://www.bcra.gob.ar/PublicacionesEstadisticas/Boletin_estadistico.asp",
}
os.makedirs(f"{OUT}/planillas", exist_ok=True)
for n, u in PLANILLAS.items():
    st, b = bajar(u)
    registro.append([n, st, len(b)])
    if st == 200:
        open(f"{OUT}/planillas/{n}", "wb").write(b)

json.dump({"fecha": hoy, "variables": len(lista), "con_datos": sum(1 for x in series.values() if x), "registro": registro},
          open(f"{OUT}/registro.json", "w"), ensure_ascii=False, indent=1)
print("variables", len(lista), "con datos", sum(1 for x in series.values() if x))
