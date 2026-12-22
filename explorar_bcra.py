"""Exploración de la familia BCRA (GitHub Actions, en tandas paralelas): listado y historia desde 2018 de la API de estadísticas
monetarias v4.0, para emparejar por valores con las series de datos.gob.ar. Uso: explorar_bcra.py <tanda> <total_tandas>."""
import json, os, sys, time, urllib.request, urllib.error, gzip, datetime as dt

TANDA, TOTAL = int(sys.argv[1]), int(sys.argv[2])
OUT = "salida_bcra"; os.makedirs(OUT, exist_ok=True)
UA = {"User-Agent": "ECONOMIA-Argentina/actualizador", "Accept": "*/*"}
t0 = time.time(); log = open(f"{OUT}/avance_{TANDA}.txt", "w")


def bajar(url, intentos=3, timeout=30):
    for k in range(intentos):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): return e.code, b""
            if e.code == 429: time.sleep(10)
            else: time.sleep(1 + k)
        except Exception:
            time.sleep(1 + k)
    return None, b""


lista, off = [], 0
while True:
    st, body = bajar(f"https://api.bcra.gob.ar/estadisticas/v4.0/monetarias?limit=1000&offset={off}")
    pag = json.loads(body).get("results", []) if st == 200 else []
    vistos = {v.get("idVariable") for v in lista}
    nuevos = [v for v in pag if v.get("idVariable") not in vistos]
    lista += nuevos
    print("listado", off, st, len(pag), len(nuevos), file=log, flush=True)
    if len(pag) < 1000 or not nuevos or off >= 5000: break
    off += 1000
if TANDA == 0:
    json.dump(lista, open(f"{OUT}/listado.json", "w"), ensure_ascii=False)

hoy = dt.date.today().isoformat(); series = {}; fallas = []
mias = [v for i, v in enumerate(sorted(lista, key=lambda v: v.get("idVariable"))) if i % TOTAL == TANDA]
for j, v in enumerate(mias):
    vid = v.get("idVariable"); filas, off = [], 0
    while True:
        st, b = bajar(f"https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/{vid}?desde=2018-01-01&hasta={hoy}&limit=3000&offset={off}")
        if st != 200: fallas.append([vid, st]); break
        jj = json.loads(b); res = jj.get("results") or []
        det = res[0].get("detalle", []) if res and isinstance(res[0], dict) and "detalle" in res[0] else res
        filas += [[d.get("fecha"), d.get("valor")] for d in det]
        off += 3000
        if len(det) < 3000 or off > 12000: break
    series[str(vid)] = filas
    if j % 25 == 0: print(j, len(mias), vid, len(filas), round(time.time() - t0), file=log, flush=True)
    time.sleep(0.15)
with gzip.open(f"{OUT}/series_api_{TANDA}.json.gz", "wt", encoding="utf-8") as f:
    json.dump(series, f)
json.dump({"tanda": TANDA, "variables": len(mias), "listado": len(lista), "fallas": fallas, "segundos": round(time.time() - t0)}, open(f"{OUT}/registro_{TANDA}.json", "w"))
print("tanda", TANDA, "variables", len(mias), "fallas", len(fallas), "segundos", round(time.time() - t0))
