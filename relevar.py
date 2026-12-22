"""Segunda pasada: baja los archivos de lista.txt (familias que se pasan a lectura directa) y las páginas indicadas."""
import re
from pathlib import Path
from urllib.parse import urlsplit, urljoin
from urllib.request import Request, urlopen
OUT = Path("muestras2"); OUT.mkdir(exist_ok=True)
UA = {"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)"}
def get(u):
    try:
        with urlopen(Request(u, headers=UA), timeout=60) as r: return r.read(40 * 1024 * 1024)
    except Exception as e: print("error", u, str(e)[:80]); return None
for u in [x.strip() for x in open("lista.txt") if x.strip()]:
    b = get(u)
    if b: (OUT / (urlsplit(u).hostname.replace("www.", "").split(".")[0] + "__" + Path(urlsplit(u).path).name)).write_bytes(b)
PAGINAS = {"ripte": "https://www.argentina.gob.ar/trabajo/seguridadsocial/ripte", "utdt": "https://www.utdt.edu/ver_contenido.php?id_contenido=2575&id_item_menu=4870",
           "sipa_boletin": "https://www.argentina.gob.ar/trabajo/estadisticas/situacion-y-evolucion-del-trabajo-registrado",
           "trabajo_estadisticas": "https://www.argentina.gob.ar/trabajo/estadisticas", "bcra_rem": "https://www.bcra.gob.ar/PublicacionesEstadisticas/Relevamiento_Expectativas_de_Mercado.asp",
           "bcra_principales": "https://www.bcra.gob.ar/PublicacionesEstadisticas/Principales_variables.asp"}
for k, u in PAGINAS.items():
    b = get(u)
    if not b: continue
    h = b.decode("utf-8", "replace"); (OUT / f"pagina_{k}.html").write_text(h, encoding="utf8")
    for x in sorted(set(re.findall(r'href="([^"]+\.(?:xlsx?|csv))"', h, re.I)))[:12]:
        bb = get(urljoin(u, x))
        if bb: (OUT / (k + "__" + Path(urlsplit(urljoin(u, x)).path).name)).write_bytes(bb)
print("FIN", len(list(OUT.iterdir())))
