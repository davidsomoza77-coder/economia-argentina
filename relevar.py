"""Quinta pasada (v34, Etapa 2): planilla trimestral de la deuda con el perfil de vencimientos."""
import json, re
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import Request, urlopen
OUT = Path("muestras3"); OUT.mkdir(exist_ok=True)
UA = {"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)"}
def get(u):
    try:
        with urlopen(Request(u, headers=UA), timeout=60) as r: return r.status, r.read(40 * 1024 * 1024)
    except Exception as e: return "error " + str(e)[:150], None
log = []
for nombre, u in [("trim1", "https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda"), ("trim2", "https://www.argentina.gob.ar/datos-trimestrales-de-la-deuda/datos"),
                  ("trim3", "https://www.argentina.gob.ar/economia/finanzas/deuda-publica/datos-trimestrales"), ("deudapub", "https://www.argentina.gob.ar/economia/finanzas/deuda-publica"),
                  ("finanzas", "https://www.argentina.gob.ar/economia/finanzas")]:
    st, b = get(u); log.append([nombre, u, str(st)])
    if not b: continue
    h = b.decode("utf-8", "replace"); (OUT / f"pag_{nombre}.html").write_text(h, encoding="utf8")
    links = sorted(set(re.findall(r'href="([^"]+)"', h)))
    log.append([nombre + "_enlaces", [x for x in links if re.search(r'trimestr|vencim|deuda|\.xlsx?', x, re.I)][:60]])
    for x in [x for x in links if re.search(r'\.xlsx?$', x, re.I)][:6]:
        st2, bb = get(urljoin(u, x)); log.append([nombre + "_xlsx", x, str(st2)])
        if bb: (OUT / ("trim__" + x.rsplit("/", 1)[-1])).write_bytes(bb)
(OUT / "registro5.json").write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf8")
print("FIN")
