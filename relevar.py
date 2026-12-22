"""Relevamiento de fuentes primarias (rama muestras-fuentes; no toca el sitio).
Recorre los temas del INDEC (Nivel3 → Nivel4), lista los archivos de datos de cada tema y baja una muestra de cada uno.
También baja las páginas de estadísticas de Trabajo, BCRA (REM) y UTDT para ubicar sus planillas.
Salida: muestras/indice.json y muestras/<archivo>.
"""
import json, re, sys, time
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

OUT = Path("muestras"); OUT.mkdir(exist_ok=True)
UA = {"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)"}
LIM = 30 * 1024 * 1024


def get(url, binario=False):
    try:
        with urlopen(Request(url, headers=UA), timeout=40) as r:
            b = r.read(LIM + 1)
        return b if binario else b.decode("utf-8", "replace")
    except Exception as e:  # noqa: BLE001
        print("  error", url, str(e)[:80], flush=True)
        return None


ind = {"indec": {}, "otras": {}}
# 1. INDEC
for a in (3, 4):
    for b in range(1, 61):
        h = get(f"https://www.indec.gob.ar/Nivel3/Tema/{a}/{b}")
        if not h or len(h) < 500:
            continue
        ids = sorted(set(re.findall(rf"Nivel4[-/]Tema[-/]{a}[-/]{b}[-/](\d+)", h)))
        titulo = (re.search(r"<title>(.*?)</title>", h, re.S) or [None, ""])[1].strip()[:120] if re.search(r"<title>", h) else ""
        for c in ids:
            h4 = get(f"https://www.indec.gob.ar/Nivel4/Tema/{a}/{b}/{c}")
            if not h4:
                continue
            links = sorted(set(urljoin("https://www.indec.gob.ar/", x) for x in re.findall(r'href="([^"]+\.(?:xlsx?|csv|zip))"', h4, re.I)))
            nombres = re.findall(r"<h\d[^>]*>([^<]{4,120})</h\d>", h4)
            ind["indec"][f"{a}-{b}-{c}"] = {"titulos": nombres[:6], "archivos": links}
            print(f"{a}-{b}-{c}", nombres[:1], len(links), flush=True)
            time.sleep(0.3)
# 2. otras fuentes: páginas índice
OTRAS = {
    "trabajo": "https://www.argentina.gob.ar/trabajo/estadisticas",
    "trabajo_sipa": "https://www.argentina.gob.ar/trabajo/estadisticas/situacion-y-evolucion-del-trabajo-registrado",
    "trabajo_ripte": "https://www.argentina.gob.ar/trabajo/seguridadsocial/ripte",
    "bcra_rem": "https://www.bcra.gob.ar/PublicacionesEstadisticas/Relevamiento_Expectativas_de_Mercado.asp",
    "utdt": "https://www.utdt.edu/ver_contenido.php?id_contenido=2575&id_item_menu=4870",
    "bcra_series": "https://www.bcra.gob.ar/PublicacionesEstadisticas/Planilla_cierre_de_cotizaciones.asp",
    "arca_recaudacion": "https://www.afip.gob.ar/institucional/estudios/recaudacion/",
    "enargas": "https://www.enargas.gob.ar/secciones/transporte-y-distribucion/datos-operativos.php",
}
for k, u in OTRAS.items():
    h = get(u)
    if not h:
        continue
    (OUT / f"pagina_{k}.html").write_text(h, encoding="utf8")
    links = sorted(set(urljoin(u, x) for x in re.findall(r'href="([^"]+\.(?:xlsx?|xls|csv|zip))"', h, re.I)))
    ind["otras"][k] = {"url": u, "archivos": links}
    print(k, len(links), flush=True)
# 3. muestras de los archivos (los primeros 400; los zip no)
todos = [x for t in ind["indec"].values() for x in t["archivos"]] + [x for t in ind["otras"].values() for x in t["archivos"]]
vistos = set()
for u in todos:
    if u in vistos or u.lower().endswith(".zip"):
        continue
    vistos.add(u)
    if len(vistos) > 400:
        break
    b = get(u, binario=True)
    if not b or len(b) > LIM:
        continue
    nombre = urlsplit(u).hostname.split(".")[-3 if urlsplit(u).hostname.count(".") >= 2 else 0] + "__" + Path(urlsplit(u).path).name
    (OUT / nombre).write_bytes(b)
(OUT / "indice.json").write_text(json.dumps(ind, ensure_ascii=False, indent=1), encoding="utf8")
print("FIN", len(ind["indec"]), "temas INDEC,", len(vistos), "archivos", flush=True)
