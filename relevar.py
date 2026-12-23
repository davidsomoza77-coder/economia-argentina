"""Tercera pasada (v34, Etapa 2): boletín mensual de deuda de la Secretaría de Finanzas y serie histórica del S&P Merval en BYMA."""
import json, re, ssl, time
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import Request, urlopen
OUT = Path("muestras3"); OUT.mkdir(exist_ok=True)
UA = {"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)", "Accept": "application/json, text/plain, */*"}
def get(u, data=None, headers=None, verify=True):
    ctx = None if verify else ssl._create_unverified_context()
    try:
        with urlopen(Request(u, data=data, headers={**UA, **(headers or {})}), timeout=60, context=ctx) as r: return r.status, r.read(40 * 1024 * 1024)
    except Exception as e: return "error " + str(e)[:200], None
log = []
# 1) deuda: página de datos mensuales y su planilla
st, b = get("https://www.argentina.gob.ar/datos-mensuales-de-la-deuda/datos"); log.append(["deuda_pagina", str(st)])
if b:
    h = b.decode("utf-8", "replace"); (OUT / "deuda_pagina.html").write_text(h, encoding="utf8")
    for x in sorted(set(re.findall(r'href="([^"]+\.xlsx?)"', h, re.I)))[:4]:
        st2, bb = get(urljoin("https://www.argentina.gob.ar/", x)); log.append(["deuda_xlsx", x, str(st2)])
        if bb: (OUT / ("deuda__" + x.rsplit("/", 1)[-1])).write_bytes(bb)
# 2) BYMA: serie histórica del S&P Merval (símbolo M) por la API pública
base = "https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free/"
hoy = int(time.time()); desde = hoy - 400 * 86400
for nombre, u in [("hist_M", base + f"chart/historical-series/history?symbol=M&resolution=D&from={desde}&to={hoy}"),
                  ("hist_M_largo", base + f"chart/historical-series/history?symbol=M&resolution=D&from=1104537600&to={hoy}")]:
    for verify in (True, False):
        st, b = get(u, verify=verify); log.append([nombre, "verify" if verify else "sin_verificar", str(st), len(b or b"")])
        if b: (OUT / f"byma_{nombre}_{'v' if verify else 'nv'}.json").write_bytes(b); break
for nombre, path, body in [("indices", "index-price", {"excludeZeroPxAndQty": False, "T2": True, "T1": False, "T0": False}), ("indices2", "index-price", {})]:
    for verify in (True, False):
        st, b = get(base + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}, verify=verify); log.append([nombre, "verify" if verify else "sin_verificar", str(st), len(b or b"")])
        if b: (OUT / f"byma_{nombre}.json").write_bytes(b); break
(OUT / "registro.json").write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf8")
print(json.dumps(log, ensure_ascii=False))
