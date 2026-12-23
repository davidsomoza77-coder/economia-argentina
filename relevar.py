"""Cuarta pasada (v34, Etapa 2): serie histórica del MSCI MERVAL en la API pública de BYMA."""
import json, time
from pathlib import Path
from urllib.request import Request, urlopen
OUT = Path("muestras3"); OUT.mkdir(exist_ok=True)
UA = {"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)", "Accept": "application/json, text/plain, */*"}
def get(u, data=None, headers=None):
    try:
        with urlopen(Request(u, data=data, headers={**UA, **(headers or {})}), timeout=60) as r: return r.status, r.read(20 * 1024 * 1024)
    except Exception as e: return "error " + str(e)[:200], None
base = "https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free/"
hoy = int(time.time()); log = []
for sym in ["MMSCI", "MMSCI ", "GMSCI", "MERVAL", "M ", "SPMERV"]:
    for res in ["D"]:
        u = base + f"chart/historical-series/history?symbol={sym.strip()}&resolution={res}&from=1104537600&to={hoy}"
        st, b = get(u); n = len(b or b""); log.append([sym, res, str(st), n])
        if b and n > 80: (OUT / f"byma_hist_{sym.strip()}_{res}.json").write_bytes(b)
st, b = get(base + "index-price", data=b"{}", headers={"Content-Type": "application/json"}); log.append(["index-price", str(st), len(b or b"")])
if b: (OUT / "byma_indices_hoy.json").write_bytes(b)
(OUT / "registro4.json").write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf8")
print(json.dumps(log, ensure_ascii=False))
