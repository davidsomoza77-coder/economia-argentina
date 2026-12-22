"""Completado oficial del catálogo ampliado (motor/completar_oficial.py) sin red: respuestas oficiales simuladas."""
import datetime as dt, json, pathlib, sqlite3, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT))
from motor.importacion_masiva import importar
from motor.exportar_masivo import exportar
from motor.completar_oficial import completar, llevar

res = []
def check(nombre, ok, det=None):
    res.append(ok); print(("  ok    " if ok else "  FALLA ") + nombre + ("" if ok else f" → {det}"))

# 1. Agregación de observaciones diarias al período (el período en curso no entra)
d = [("2026-01-02", 10), ("2026-01-30", 12), ("2026-02-02", 20), ("2026-02-27", 30), ("2026-03-02", 40)]
hoy = dt.date(2026, 3, 10)
check("cierre, promedio y suma mensual; marzo, todavía abierto, no se incluye",
      llevar(d, "R/P1M", "cierre", 1, hoy) == {"2026-01-01": 12, "2026-02-01": 30} and llevar(d, "R/P1M", "suma", 1, hoy)["2026-02-01"] == 50
      and llevar(d, "R/P1M", "promedio", 1, hoy)["2026-01-01"] == 11, llevar(d, "R/P1M", "cierre", 1, hoy))
check("directa trimestral con escala: la fecha es el inicio del trimestre", llevar([("2026-06-01", 2.0)], "R/P3M", "directa", 1000) == {"2026-04-01": 2000.0})

with tempfile.TemporaryDirectory() as t:
    d = pathlib.Path(t); m = d / "m.csv"; v = d / "v.csv"; o = d / "db.sqlite"; dest = d / "web"
    m.write_text("serie_id,serie_titulo,indice_tiempo_frecuencia,serie_unidades,catalogo_id\nmen,Base monetaria,R/P1M,Millones de pesos,bcra\n"
                 "dia,CER diario,R/P1D,Coeficiente,bcra\nfal,Serie que falla,R/P1M,Millones de pesos,bcra\nrem,REM 2020,R/P1M,Porcentaje,bcra\n", encoding="utf-8")
    filas = ["serie_id,indice_tiempo,valor"] + [f"men,2025-{k:02d}-01,{100 + k}" for k in range(1, 7)] + ["dia,2025-06-02,1.0", "dia,2025-06-03,1.1"] \
        + [f"fal,2025-{k:02d}-01,{k}" for k in range(1, 7)] + [f"rem,2020-{k:02d}-01,{k}" for k in range(1, 7)]
    v.write_text("\n".join(filas) + "\n", encoding="utf-8")
    importar(m, v, o, hoy=dt.date(2026, 12, 17))
    oficial = {"men": [(f"2025-{k:02d}-01", 100 + k + (5 if k == 6 else 0)) for k in range(1, 13)],
               "dia": [("2025-06-03", 1.2), ("2025-06-04", 1.3)]}

    def bajar(sid, src, desde):
        if sid == "fal": raise RuntimeError("la fuente respondió 503")
        return oficial[sid]
    mapa = {"men": {"fuente": "bcra", "id": "15", "variante": "directa", "organismo": "BCRA", "regla": "mayoritaria", "difieren": ["2025-06-01"]},
            "dia": {"fuente": "bcra", "id": "30", "variante": "directa", "organismo": "BCRA", "regla": "estricta"},
            "fal": {"fuente": "bcra", "id": "99", "variante": "directa", "organismo": "BCRA", "regla": "estricta"}}
    inf = completar(o, mapa, {"rem": "Pronóstico para un año cerrado"}, ahora=dt.datetime(2026, 12, 22, tzinfo=dt.timezone.utc), bajar=bajar)
    check("informe: 2 completadas, 1 falla y 1 terminada", inf["completadas"] == 2 and len(inf["fallas"]) == 1 and inf["terminadas"] == 1, inf)
    with sqlite3.connect(o) as db:
        men = dict(db.execute("SELECT fecha, valor FROM observacion WHERE id='men'"))
        dia = dict(db.execute("SELECT fecha, valor FROM observacion WHERE id='dia'"))
        fal = dict(db.execute("SELECT fecha, valor FROM observacion WHERE id='fal'"))
    check("lo oficial manda en los períodos comunes y extiende la serie hasta su último dato",
          men["2025-06-01"] == 111 and men["2025-12-01"] == 112 and len(men) == 12, men)
    check("diaria: se conserva el día que solo tiene datos.gob.ar y se agregan los oficiales", dia == {"2025-06-02": 1.0, "2025-06-03": 1.2, "2025-06-04": 1.3}, dia)
    check("si la consulta oficial falla, la serie queda como estaba", fal == {f"2025-{k:02d}-01": float(k) for k in range(1, 7)}, fal)
    exportar(o, dest)
    cat = {x["id"]: x for x in json.loads((dest / "catalogo.json").read_text(encoding="utf-8"))}
    co = cat["men"].get("canal_oficial") or {}
    check("el catálogo exportado declara el canal oficial, los períodos nuevos y los que difieren de datos.gob.ar",
          co.get("organismo") == "BCRA" and co.get("periodos_nuevos") == 6 and co.get("difieren_de_datosgob") == ["2025-06-01"] and cat["men"]["fin"] == "2025-12-01", co)
    check("una serie que falló queda con su aviso y sin períodos nuevos", "falló" in (cat["fal"].get("canal_oficial") or {}).get("estado", ""), cat["fal"].get("canal_oficial"))
    check("una serie terminada por diseño figura como «terminada» con su motivo",
          cat["rem"]["calidad"]["vigencia"] == "terminada" and "año cerrado" in cat["rem"]["calidad"]["motivo_terminada"], cat["rem"]["calidad"].get("vigencia"))

mapa = json.loads((ROOT / "herramientas" / "canal_oficial_masivo.json").read_text(encoding="utf-8"))
check(f"el mapa de canales oficiales es válido ({len(mapa)} series): fuente conocida, organismo y regla en cada entrada",
      all(x["fuente"] in ("bcra", "bcraxlsx", "bcraplanilla", "indec", "trabajo") and x.get("organismo") and x.get("regla") in ("estricta", "mayoritaria") for x in mapa.values()))
print(f"{sum(res)} pasaron, {len(res) - sum(res)} fallaron.")
sys.exit(0 if all(res) else 1)
