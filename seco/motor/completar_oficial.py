"""Completado oficial del catálogo ampliado (v33).

Algunas series de datos.gob.ar dejaron de actualizarse aunque el organismo las sigue publicando. Para cada serie del mapa
herramientas/canal_oficial_masivo.json (emparejada por valores con la regla de la plataforma y revisada por concepto), se baja
la serie del organismo con los mismos lectores del actualizador y se completa la copia del catálogo ampliado: lo oficial
reemplaza a datos.gob.ar en los períodos que publica y la historia anterior se conserva. Si la consulta oficial falla, la serie
queda como estaba y la falla se anota. herramientas/terminadas_masivo.json marca las series que terminaron por diseño."""
import calendar, datetime as dt, json, os, pathlib, sqlite3, sys, tempfile

RAIZ = pathlib.Path(__file__).resolve().parent.parent
MAPA = RAIZ / "herramientas" / "canal_oficial_masivo.json"
TERMINADAS = RAIZ / "herramientas" / "terminadas_masivo.json"
PASO = {"R/P1M": 1, "R/P3M": 3, "R/P6M": 6, "R/P1Y": 12}


def _periodo(fecha, frecuencia):
    """Fecha de inicio del período que contiene «fecha» (formato del catálogo ampliado)."""
    if frecuencia == "R/P1D":
        return fecha[:10]
    y, m, p = int(fecha[:4]), int(fecha[5:7]), PASO[frecuencia]
    return f"{y:04d}-{(m - 1) // p * p + 1:02d}-01"


def _fin_periodo(inicio, frecuencia):
    y, m = int(inicio[:4]), int(inicio[5:7]) + PASO.get(frecuencia, 1) - 1
    y, m = y + (m - 1) // 12, (m - 1) % 12 + 1
    return dt.date(y, m, calendar.monthrange(y, m)[1])


def llevar(pares, frecuencia, variante, escala=1.0, hoy=None):
    """Pares oficiales → {fecha del catálogo ampliado: valor}. «directa»: misma frecuencia. «cierre», «promedio» y «suma»:
    observaciones diarias agregadas al período; el período en curso no se incluye."""
    hoy = hoy or dt.date.today()
    if variante == "directa":
        return {_periodo(f, frecuencia): float(v) * escala for f, v in pares if v is not None}
    grupos = {}
    for f, v in sorted(pares):
        if v is not None:
            grupos.setdefault(_periodo(f, frecuencia), []).append(float(v))
    out = {}
    for p, xs in grupos.items():
        if _fin_periodo(p, frecuencia) >= hoy:
            continue
        out[p] = (xs[-1] if variante == "cierre" else sum(xs) if variante == "suma" else sum(xs) / len(xs)) * escala
    return out


def completar(db_path, mapa=None, terminadas=None, simular=None, ahora=None, bajar=None):
    """Completa en la base unificada las series del mapa. Devuelve el informe {completadas, sin_cambios, fallas, terminadas}."""
    mapa = json.loads(MAPA.read_text(encoding="utf-8")) if mapa is None else mapa
    terminadas = (json.loads(TERMINADAS.read_text(encoding="utf-8")) if TERMINADAS.exists() else {}) if terminadas is None else terminadas
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    if bajar is None:
        sys.path.insert(0, str(RAIZ))
        import actualizar_datos as AD
        AD.CRUDOS = tempfile.mkdtemp(prefix="crudos_oficial_")
        AD.guardar_crudo = lambda clave, src, url, estado, body, ahora_, pagina, intentos, ms=None: {
            "fuente": src["fuente"], "url": url, "consulta": ahora_.isoformat(timespec="seconds"), "sha256": AD.sha(body) if body else None,
            "intentos": intentos, "ms": ms, "estado_http": estado}
        bajar = lambda sid, src, desde: AD.bajar("oficial", src, desde, simular, ahora)[0]
    informe = {"completadas": 0, "sin_cambios": 0, "fallas": [], "terminadas": 0}
    with sqlite3.connect(db_path) as db:
        for sid, spec in mapa.items():
            fila = db.execute("SELECT frecuencia, metadata FROM serie WHERE id=?", (sid,)).fetchone()
            if not fila:
                continue
            frecuencia, meta = fila[0], json.loads(fila[1])
            canal = {k: spec[k] for k in ("organismo", "fuente", "id", "regla") if k in spec}
            try:
                pares = bajar(sid, {"fuente": spec["fuente"], "id": spec["id"]}, spec.get("desde", "2016-01"))
                serie = llevar(pares, frecuencia, spec.get("variante", "directa"), spec.get("escala", 1.0), ahora.date())
                if not serie:
                    raise ValueError("la fuente oficial no trajo períodos cerrados")
            except Exception as e:  # noqa: BLE001 — la serie queda como estaba
                informe["fallas"].append([sid, str(e)[:160]])
                meta["canal_oficial"] = {**canal, "estado": "falló la última consulta; se conservan los datos de datos.gob.ar", "consulta": ahora.isoformat(timespec="seconds")}
                db.execute("UPDATE serie SET metadata=? WHERE id=?", (json.dumps(meta, ensure_ascii=False), sid))
                continue
            antes = dict(db.execute("SELECT fecha, valor FROM observacion WHERE id=?", (sid,)))
            nuevos = sum(1 for p in serie if p not in antes)
            for p, v in serie.items():
                db.execute("INSERT INTO observacion(id, fecha, valor) VALUES(?,?,?) ON CONFLICT(id, fecha) DO UPDATE SET valor=excluded.valor", (sid, p, v))
            meta["canal_oficial"] = {**canal, "estado": "completada", "desde": min(serie), "hasta": max(serie), "periodos_nuevos": nuevos,
                                     "difieren_de_datosgob": spec.get("difieren", []), "consulta": ahora.isoformat(timespec="seconds")}
            db.execute("UPDATE serie SET metadata=? WHERE id=?", (json.dumps(meta, ensure_ascii=False), sid))
            informe["completadas" if nuevos else "sin_cambios"] += 1
        for sid, motivo in terminadas.items():
            fila = db.execute("SELECT metadata FROM serie WHERE id=?", (sid,)).fetchone()
            if fila:
                meta = json.loads(fila[0]); meta["terminada"] = motivo
                db.execute("UPDATE serie SET metadata=? WHERE id=?", (json.dumps(meta, ensure_ascii=False), sid))
                informe["terminadas"] += 1
        db.commit()
    return informe


if __name__ == "__main__":
    print(json.dumps(completar(sys.argv[1]), ensure_ascii=False))
