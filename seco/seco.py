"""Pasada en seco del completado oficial: baja cada serie del mapa con los lectores del actualizador y resume el resultado."""
import json, sys, datetime as dt, traceback, collections
sys.path.insert(0, ".")
import actualizar_datos as AD, tempfile
from motor.completar_oficial import llevar
AD.CRUDOS = tempfile.mkdtemp()
AD.guardar_crudo = lambda *a, **k: {"fuente": a[1]["fuente"], "url": a[2], "consulta": "", "sha256": None, "intentos": a[7], "ms": None, "estado_http": a[3]}
mapa = json.load(open("herramientas/canal_oficial_masivo.json"))
ahora = dt.datetime.now(dt.timezone.utc); out = {}
for sid, s in mapa.items():
    try:
        pares = AD.bajar("oficial", {"fuente": s["fuente"], "id": s["id"]}, s.get("desde", "2016-01"), None, ahora)[0]
        fr = "R/P1D" if s.get("variante") == "directa" and pares and len(pares[0][0]) == 10 and pares[0][0][8:] != "01" else None
        out[sid] = {"ok": True, "n": len(pares), "ultimo": pares[-1][0] if pares else None, "ultimo_valor": pares[-1][1] if pares else None}
    except Exception as e:
        out[sid] = {"ok": False, "error": str(e)[:200]}
json.dump(out, open("seco_resultado.json", "w"), ensure_ascii=False, indent=1)
c = collections.Counter((mapa[k]["organismo"], v["ok"]) for k, v in out.items()); print(c)
