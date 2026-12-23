"""Octava pasada: identificadores de datos.gob.ar de la desocupación por región (EPH)."""
import json
from urllib.request import Request, urlopen
UA = {"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)"}
for q in ["tasa desempleo region", "desempleo gran buenos aires", "desempleo noroeste", "desempleo pampeana"]:
    u = "https://apis.datos.gob.ar/series/api/search/?limit=40&q=" + q.replace(" ", "+")
    try:
        d = json.load(urlopen(Request(u, headers=UA), timeout=60))
        for r in d.get("data", []):
            f = r.get("field", {}); print(q, "|", f.get("id"), "|", f.get("description"), "|", f.get("time_index_end"))
    except Exception as e: print("error", u, e)
for i in ["45.2_ECTDTG_0_T_37", "45.2_ECTDTNO_0_T_42", "45.2_ECTDTPA_0_T_42"]:
    try:
        d = json.load(urlopen(Request("https://apis.datos.gob.ar/series/api/series/?last=2&ids=" + i, headers=UA), timeout=60)); print("ok", i, d["meta"][1]["field"]["description"], d["data"])
    except Exception as e: print("no", i, e)
print("FIN")
