"""Empalme de series oficiales por concepto (v32, etapa 3b).

Junta en una sola serie larga los tramos que la fuente publica por separado: distintas bases (EMAE base 1993 y base 2004, PIB
a precios de 1993 y de 2004, EMI base 2004 y 2012...), distintos conjuntos de datos y distintas frecuencias. La serie principal
de la plataforma, cuando existe, es el tramo más reciente y el que se actualiza todos los días.

Método (el habitual de las cuentas nacionales para cambios de base):
- Las frecuencias se llevan a una común con agregación exacta (promedio para índices, precios, tasas y saldos; suma para
  flujos). Solo se usan períodos completos. No se desagrega: una serie anual no se convierte en mensual.
- Los tramos se encadenan hacia atrás, del más reciente al más antiguo. Para índices y niveles se aplica el coeficiente de
  empalme: el promedio del cociente entre el tramo nuevo y el viejo en el primer año de solapamiento. Así se conservan las
  variaciones del tramo viejo y el nivel del nuevo. Para tasas expresadas en porcentaje (desocupación, por ejemplo) se
  concatena sin reescalar.
- Antes de empalmar se controla que los dos tramos midan lo mismo cerca del punto de unión: el cociente tiene que ser estable
  en el primer año de solapamiento y las variaciones interanuales de los dos primeros años tienen que parecerse. Si no pasa,
  el tramo no se usa y queda anotado el motivo. Sin solapamiento no hay empalme.
- Cada tramo queda documentado (serie de origen, período, coeficiente y controles), para que se pueda auditar o rehacer.

Uso: python empalmes.py CARPETA_MASIVA CARPETA_DESTINO   (lo corre armar_sitio.py al publicar)
"""
import hashlib, json, math, os, re, statistics, sys, unicodedata
from collections import defaultdict

PPY = {"R/P1M": 12, "R/P3M": 4, "R/P6M": 2, "R/P1Y": 1}
FREC = {12: "R/P1M", 4: "R/P3M", 2: "R/P6M", 1: "R/P1Y"}
NOMBRE_FREC = {12: "mensual", 4: "trimestral", 2: "semestral", 1: "anual"}
MIN_SOLAPE = {12: 12, 4: 4, 2: 2, 1: 2}
TOL_COCIENTE = 0.03      # desvío relativo máximo del cociente en el primer año de solapamiento
TOL_VARIACION = 3.0      # diferencia media máxima de las variaciones interanuales (puntos porcentuales) en los primeros dos años
TOL_TASA = 1.0           # diferencia media máxima (puntos) para empalmar tasas sin reescalar
VERSION = "1.0.0"
MIN_OBS = {"R/P1D": 60, "R/P1W": 26, "R/P1M": 24, "R/P3M": 8, "R/P6M": 4, "R/P1Y": 5}

STOP = {"de", "del", "la", "las", "el", "los", "en", "y", "a", "al", "por", "para", "con", "serie", "series", "valores", "datos", "total",
        "mensual", "mensuales", "trimestral", "trimestrales", "anual", "anuales", "semestral", "semestrales", "diaria", "diario",
        "base", "precios", "pesos", "millones", "miles", "indice", "indices"}
BASE = re.compile(r"\b(?:base|precios de|pesos de)\s*(?:[a-z]{3,10}\.?\s+)?((?:19|20)\d\d)\b|\b((?:19|20)\d\d)\s*=\s*100\b")


def sin_tildes(s):
    s = unicodedata.normalize("NFD", str(s or "").lower())
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn")


def tipo_unidad(m):
    u = sin_tildes(m.get("unidad"))
    d = sin_tildes(m.get("descripcion"))
    if re.search(r"variaci|porcentual|tasa de variaci", u) or re.search(r"variacion (porcentual|%|interanual|mensual|trimestral)|var\.? ?%", d):
        return "variacion"
    if u.strip() in ("%", "porcentaje") or re.search(r"\btasa\b|porcentaje", u):
        return "tasa"
    if "indice" in u or re.search(r"\d{4}\s*=\s*100", u):
        return "indice"
    return "nivel"


def precio(m):
    t = sin_tildes(str(m.get("unidad")) + " " + str(m.get("descripcion")))
    if re.search(r"corriente", t):
        return "corriente"
    if re.search(r"(precios|pesos) de (19|20)\d\d|constante", t):
        return "constante"
    return ""


def base_de(m):
    t = sin_tildes(str(m.get("descripcion")) + " " + str(m.get("unidad")))
    b = [x for g in BASE.finditer(t) for x in g.groups() if x]
    return b[0] if b else None


def clave_concepto(m):
    """Mismo concepto = mismas palabras significativas, sin la base, la frecuencia ni la unidad (se compara la raíz de cada palabra)."""
    t = BASE.sub(" ", sin_tildes(m.get("descripcion")))
    t = re.sub(r"\b(19|20)\d\d\b", " ", t)
    pal = set()
    for w in re.findall(r"[a-z0-9]+", t):
        if w in STOP or len(w) < 2:
            continue
        w = re.sub(r"(es|as|os|a|o|s)$", "", w) if len(w) > 4 else w
        pal.add(w)
    return (" ".join(sorted(pal)), tipo_unidad(m), precio(m))


def es_flujo(m):
    u = sin_tildes(m.get("unidad"))
    return tipo_unidad(m) == "nivel" and bool(re.search(r"millones|miles|toneladas|unidades|cantidad|litros|m3|kwh|personas|puestos", u)) \
        and not re.search(r"saldo|stock|existencia|reservas|deuda|por |\$ por|precio", sin_tildes(str(m.get("descripcion")) + " " + u))


def periodo(fecha, ppy):
    y, mth = int(fecha[:4]), int(fecha[5:7])
    return y * ppy + (mth - 1) // (12 // ppy)


def fecha_de(p, ppy):
    y, k = divmod(p, ppy)
    return f"{y:04d}-{k * (12 // ppy) + 1:02d}-01"


def agregar(obs, ppy_origen, ppy_destino, flujo):
    """Agregación exacta a una frecuencia menor, solo con períodos completos."""
    if ppy_origen == ppy_destino:
        return {periodo(d, ppy_origen): v for d, v in obs if v is not None and math.isfinite(v)}
    if ppy_origen % ppy_destino:
        return {}
    k = ppy_origen // ppy_destino
    g = defaultdict(list)
    for d, v in obs:
        if v is not None and math.isfinite(v):
            g[periodo(d, ppy_origen) // k].append(v)
    return {p: (sum(xs) if flujo else sum(xs) / len(xs)) for p, xs in g.items() if len(xs) == k}


def variaciones(s, ppy, ps):
    return {p: 100 * (s[p] / s[p - ppy] - 1) for p in ps if p - ppy in s and s[p - ppy] and s[p] is not None}


def enlazar(nuevo, viejo, ppy, modo):
    """Devuelve (serie extendida, informe) o (None, motivo)."""
    comunes = sorted(set(nuevo) & set(viejo))
    if len(comunes) < MIN_SOLAPE[ppy]:
        return None, f"solapamiento insuficiente ({len(comunes)} períodos; se piden {MIN_SOLAPE[ppy]})"
    ini = min(nuevo)
    if min(viejo) >= ini:
        return None, "no agrega historia anterior"
    primer_anio = [p for p in comunes if p < comunes[0] + max(ppy, MIN_SOLAPE[ppy])]
    inf = {"solapamiento": len(comunes), "desde": comunes[0], "hasta": comunes[-1]}
    if modo == "tasa":
        dif = statistics.fmean(abs(nuevo[p] - viejo[p]) for p in primer_anio)
        inf["dif_media_puntos"] = round(dif, 3)
        if dif > TOL_TASA:
            return None, f"las tasas difieren en promedio {dif:.2f} puntos en el primer año de solapamiento"
        coef = 1.0
    else:
        if any(viejo[p] == 0 for p in primer_anio) or any((nuevo[p] > 0) != (viejo[p] > 0) for p in primer_anio):
            return None, "valores nulos o de signo distinto en el solapamiento"
        # Coeficiente con el total del primer año de solapamiento: no lo afectan las diferencias de estacionalidad entre bases.
        coef = sum(nuevo[p] for p in primer_anio) / sum(viejo[p] for p in primer_anio)
        cocientes = [nuevo[p] / viejo[p] for p in primer_anio]
        disp = max(abs(c / coef - 1) for c in cocientes)
        inf["dispersion_cociente"] = round(disp, 4)
        dos = [p for p in comunes if p < comunes[0] + 2 * ppy + ppy]
        vn, vv = variaciones(nuevo, ppy, dos), variaciones(viejo, ppy, dos)
        pares = [p for p in vn if p in vv]
        if pares:
            dif = statistics.fmean(abs(vn[p] - vv[p]) for p in pares)
            inf["dif_variacion_pp"] = round(dif, 3)
            if dif > TOL_VARIACION:
                return None, f"las variaciones interanuales difieren en promedio {dif:.1f} puntos cerca de la unión"
            if disp > 4 * TOL_COCIENTE:
                return None, f"el cociente entre tramos varía {100 * disp:.1f}% dentro del primer año de solapamiento"
        elif disp > TOL_COCIENTE:
            return None, f"el cociente entre tramos no es estable en el primer año de solapamiento (desvío {100 * disp:.1f}%) y el solapamiento no alcanza para comparar variaciones"
        todo_n, todo_v = variaciones(nuevo, ppy, comunes), variaciones(viejo, ppy, comunes)
        tp = [p for p in todo_n if p in todo_v]
        if tp:
            inf["dif_variacion_pp_solapamiento_completo"] = round(statistics.fmean(abs(todo_n[p] - todo_v[p]) for p in tp), 3)
    inf["coeficiente"] = coef
    out = dict(nuevo)
    agregados = 0
    for p, v in viejo.items():
        if p < ini:
            out[p] = v * coef
            agregados += 1
    inf["periodos_agregados"] = agregados
    return out, inf


def construir(segmentos, ppy, modo):
    """segmentos: lista de dicts {id, titulo, serie:{periodo: valor}, base}. El primero es el preferido como tramo reciente."""
    segs = [s for s in segmentos if len(s["serie"]) >= MIN_SOLAPE[ppy]]
    if len(segs) < 2:
        return None
    segs.sort(key=lambda s: (-(s.get("preferido") or 0), -max(s["serie"]), min(s["serie"])))
    actual = dict(segs[0]["serie"])
    tramos = [{"id": segs[0]["id"], "titulo": segs[0]["titulo"], "base": segs[0].get("base"), "desde": fecha_de(min(actual), ppy),
               "hasta": fecha_de(max(actual), ppy), "coeficiente": 1.0, "papel": "tramo más reciente"}]
    descartes = {}
    pendientes = segs[1:]
    while True:
        # En cada paso se prueban todos los tramos que agregan historia y se elige el que mejor coincide cerca de la unión
        # (menor dispersión del cociente y menor diferencia de variaciones). Así, entre una serie original y una
        # desestacionalizada de la misma base, se empalma la que tiene el mismo patrón que el tramo reciente.
        mejores = []
        for s in pendientes:
            if min(s["serie"]) >= min(actual):
                continue
            res, inf = enlazar(actual, s["serie"], ppy, modo)
            if res is None:
                descartes[s["id"]] = {"id": s["id"], "titulo": s["titulo"], "motivo": inf}
                continue
            descartes.pop(s["id"], None)
            mejores.append((inf.get("dispersion_cociente", 0) + inf.get("dif_variacion_pp", 0) / 10, min(s["serie"]), s, res, inf))
        if not mejores:
            break
        _, _, s, res, inf = min(mejores, key=lambda z: (round(z[0], 3), z[1]))
        ini_ant = min(actual)
        actual = res
        pendientes = [x for x in pendientes if x is not s]
        tramos.append({"id": s["id"], "titulo": s["titulo"], "base": s.get("base"), "desde": fecha_de(min(actual), ppy),
                       "hasta": fecha_de(ini_ant - 1, ppy), "coeficiente": inf["coeficiente"], "controles": {k: v for k, v in inf.items() if k != "coeficiente"},
                       "papel": "historia anterior empalmada"})
    descartes = [d for i, d in descartes.items() if not any(t["id"] == i for t in tramos)]
    if len(tramos) < 2:
        return None
    return {"serie": actual, "tramos": tramos, "descartes": descartes}


# Conceptos con una cadena definida a mano, cuando no hay una sucesión oficial con solapamiento. Cada tramo se usa desde
# su fecha "desde"; la unión con el tramo siguiente se calcula en los 12 meses anteriores ("antes") o posteriores ("despues")
# al corte, donde existen los dos tramos.
CURADOS = [{
    "id": "ipc_largo", "clave_original": "ipc", "ppy": 12,
    "titulo": "IPC nivel general, serie larga con fuentes alternativas",
    "unidad": "índice dic-2016=100",
    "nota": ("Empalme con fuentes alternativas para el período en que el IPC del INDEC fue intervenido (2007-2015) o no se "
             "publicó: INDEC hasta diciembre de 2006, IPC de San Luis de enero de 2007 a junio de 2012, IPC de la Ciudad de "
             "Buenos Aires de julio de 2012 a marzo de 2016, IPC-GBA del INDEC de abril a noviembre de 2016 e IPC nacional del "
             "INDEC desde diciembre de 2016. Las coberturas geográficas difieren entre tramos."),
    "tramos": [  # del más reciente al más antiguo
        {"id": "original:ipc", "desde": "2016-12"},
        {"id": "101.1_I2NG_2016_M_22", "desde": "2016-04", "ventana": "despues", "nombre": "IPC-GBA del INDEC (base dic. 2016)"},
        {"id": "193.1_NIVEL_GENERAL_JULI_0_13", "desde": "2012-07", "ventana": "despues", "nombre": "IPC de la Ciudad de Buenos Aires"},
        {"id": "197.1_NIVEL_GENERAL_2014_0_13", "desde": "2007-01", "ventana": "despues", "nombre": "IPC de la provincia de San Luis"},
        {"id": "178.1_NL_GENERAL_0_0_13", "desde": None, "ventana": "antes", "nombre": "IPC histórico del INDEC"}]}]
TOL_CURADO = 5.0


def cadena_curada(c, series):
    """series: {id: {periodo: valor}} en la frecuencia del concepto. Devuelve el resultado o (None, motivo)."""
    ppy = c["ppy"]
    t0 = c["tramos"][0]
    if t0["id"] not in series:
        return None, "falta el tramo más reciente " + t0["id"]
    corte = periodo(t0["desde"] + "-01", ppy)
    actual = {p: v for p, v in series[t0["id"]].items() if p >= corte}
    tramos = [{"id": t0["id"], "titulo": t0.get("nombre") or "IPC nacional del INDEC (serie principal de la plataforma)", "desde": fecha_de(min(actual), ppy), "hasta": fecha_de(max(actual), ppy),
               "coeficiente": 1.0, "papel": "tramo más reciente"}]
    for t, sig in zip(c["tramos"][1:], c["tramos"]):
        if t["id"] not in series:
            return None, "falta el tramo " + t["id"]
        viejo = series[t["id"]]
        nuevo_full = series[sig["id"]]
        corte = min(actual)
        if t["ventana"] == "antes":
            ventana = [p for p in range(corte - ppy, corte) if p in viejo and p in nuevo_full]
        else:
            ventana = [p for p in range(corte, corte + ppy) if p in viejo and p in actual]
        if len(ventana) < ppy:
            return None, f"la unión de {t['id']} no tiene un año completo de solapamiento"
        ref = nuevo_full if t["ventana"] == "antes" else actual
        escala = actual[corte] / nuevo_full[corte] if t["ventana"] == "antes" else 1.0
        coef = escala * sum(ref[p] for p in ventana) / sum(viejo[p] for p in ventana)
        control = ventana if t["ventana"] == "antes" else list(range(corte, corte + 3 * ppy))  # las variaciones interanuales necesitan un año previo
        vn = variaciones(nuevo_full, ppy, control)
        vv = variaciones(viejo, ppy, control)
        pares = [p for p in vn if p in vv]
        dif = statistics.fmean(abs(vn[p] - vv[p]) for p in pares) if pares else None
        if dif is not None and dif > TOL_CURADO:
            return None, f"en la unión con {t['id']} las variaciones interanuales difieren {dif:.1f} puntos"
        desde = periodo(t["desde"] + "-01", ppy) if t.get("desde") else min(viejo)
        agregados = 0
        for p, v in viejo.items():
            if desde <= p < corte:
                actual[p] = v * coef
                agregados += 1
        tramos.append({"id": t["id"], "titulo": t.get("nombre") or t["id"], "desde": fecha_de(desde if t.get("desde") else min(viejo), ppy), "hasta": fecha_de(corte - 1, ppy),
                       "coeficiente": coef, "papel": "tramo empalmado", "controles": {"ventana": t["ventana"], "periodos_union": len(ventana),
                       "dif_variacion_pp": None if dif is None else round(dif, 3), "periodos_agregados": agregados}})
    return {"serie": actual, "tramos": tramos, "descartes": []}, None


def leer_masivo(carpeta):
    cat = json.load(open(os.path.join(carpeta, "catalogo.json"), encoding="utf-8"))
    obs = {}
    for f in sorted(os.listdir(os.path.join(carpeta, "bloques"))):
        obs.update(json.load(open(os.path.join(carpeta, "bloques", f), encoding="utf-8")))
    alias = json.load(open(os.path.join(carpeta, "alias.json"), encoding="utf-8")) if os.path.exists(os.path.join(carpeta, "alias.json")) else {}
    return cat, obs, alias


def originales(raiz, claves):
    """Series principales de la plataforma (data.js publicado) como listas [(AAAA-MM-01, valor)]."""
    sys.path.insert(0, raiz)
    import actualizar_datos as ad
    cat = json.load(open(os.path.join(raiz, "catalogo_series.json"), encoding="utf-8"))["series"]
    out = {}
    for k in claves:
        try:
            s = ad.leer_publicado(k, os.path.join(raiz, "data.js"))[0]
        except Exception:  # noqa: BLE001
            continue
        if not s or not s.get("v"):
            continue
        ppy = {"M": 12, "T": 4, "A": 1}.get(cat.get(k, {}).get("f"))
        if not ppy:
            continue
        y, m = int(s["start"][:4]), int(s["start"][5:7])
        p0 = y * 12 + m - 1
        paso = 12 // ppy
        obs = [(f"{(p0 + i * paso) // 12:04d}-{(p0 + i * paso) % 12 + 1:02d}-01", v) for i, v in enumerate(s["v"]) if v is not None]
        out[k] = {"obs": obs, "ppy": ppy, "nombre": cat[k].get("nombre", k), "unidad": cat[k].get("unidad", ""), "fuente": cat[k].get("fuente_texto") or "INDEC"}
    return out


def calcular(carpeta_masiva, raiz):
    cat, obs, alias = leer_masivo(carpeta_masiva)
    meta = {m["id"]: m for m in cat}
    familias = defaultdict(list)
    for m in cat:
        if m["frecuencia"] not in PPY or tipo_unidad(m) == "variacion" or m["id"] not in obs:
            continue
        familias[clave_concepto(m)].append(m["id"])
    por_id = {i: k for k, ids in familias.items() for i in ids}
    orig = originales(raiz, list(alias))
    resultado, informe = [], {"familias": 0, "empalmadas": 0, "descartes": 0, "con_serie_principal": 0}
    usadas = set()

    def tramo_masivo(i, ppy, escala=1.0):
        m = meta[i]
        s = agregar(obs[i], PPY[m["frecuencia"]], ppy, es_flujo(m))
        if escala != 1.0:
            s = {p: v * escala for p, v in s.items()}
        return {"id": i, "titulo": m.get("titulo_legible") or m["descripcion"], "serie": s, "base": base_de(m)}

    # 1) Series principales con historia en el catálogo ampliado (vía el alias de la armonización)
    for k, a in alias.items():
        o = orig.get(k)
        if not o or a["id"] not in por_id:
            continue
        fam = familias[por_id[a["id"]]]
        ppy = o["ppy"]
        modo = "tasa" if tipo_unidad({"unidad": o["unidad"], "descripcion": o["nombre"]}) == "tasa" else "indice"
        principal = {"id": "original:" + k, "titulo": o["nombre"] + " (serie principal de la plataforma)", "serie": agregar(o["obs"], ppy, ppy, False), "preferido": 1, "base": None}
        segs = [principal] + [tramo_masivo(i, ppy, a.get("escala", 1.0)) for i in fam if PPY[meta[i]["frecuencia"]] % ppy == 0]
        r = construir(segs, ppy, modo)
        informe["familias"] += 1
        if not r:
            continue
        usadas.add(por_id[a["id"]])
        resultado.append({"clave_original": k, "titulo": o["nombre"], "unidad": o["unidad"], "ppy": ppy, "fuente": o["fuente"], **r})
        informe["con_serie_principal"] += 1
        # Convergencia de frecuencias: si la historia anterior solo existe en una frecuencia menor (por ejemplo, anual), se arma
        # también la versión anual, con la serie principal agregada a años completos.
        for menor in (4, 2, 1):
            if menor >= ppy or ppy % menor:
                continue
            fl = es_flujo({"unidad": o["unidad"], "descripcion": o["nombre"]})
            pm = {"id": "original:" + k, "titulo": principal["titulo"], "serie": agregar(o["obs"], ppy, menor, fl), "preferido": 1, "base": None}
            sm = [pm] + [tramo_masivo(i, menor, a.get("escala", 1.0)) for i in fam if PPY[meta[i]["frecuencia"]] % menor == 0]
            rm = construir(sm, menor, modo)
            if rm and min(rm["serie"]) * (ppy // menor) < min(r["serie"]):
                resultado.append({"clave_original": k, "titulo": o["nombre"], "unidad": o["unidad"] + (" (suma anual)" if fl and menor == 1 else " (promedio del período)" if menor == 1 else ""),
                                  "ppy": menor, "fuente": o["fuente"], "frecuencia_menor": True, **rm})
                break
    # 2) Conceptos que existen solo en el catálogo ampliado, con más de un tramo
    for key, ids in familias.items():
        if key in usadas or len(ids) < 2:
            continue
        ppys = sorted({PPY[meta[i]["frecuencia"]] for i in ids}, reverse=True)
        informe["familias"] += 1
        for ppy in ppys:
            modo = "tasa" if key[1] == "tasa" else "indice"
            segs = [tramo_masivo(i, ppy) for i in ids if PPY[meta[i]["frecuencia"]] % ppy == 0]
            segs = [s for s in segs if s["serie"]]
            r = construir(segs, ppy, modo)
            if not r:
                continue
            mejor = max(segs, key=lambda s: len(s["serie"]))
            if len(r["serie"]) <= len(mejor["serie"]):
                continue  # el empalme no agrega historia a la serie más larga
            nuevo = meta[r["tramos"][0]["id"]]
            resultado.append({"clave_original": None, "titulo": nuevo.get("titulo_legible") or nuevo["descripcion"], "unidad": nuevo["unidad"], "ppy": ppy,
                              "fuente": nuevo.get("fuente") or nuevo.get("catalogo"), **r})
    # 3) Conceptos con cadena definida a mano (reemplazan al empalme automático de la misma serie principal)
    for c in CURADOS:
        ppy = c["ppy"]
        series = {}
        for t in c["tramos"]:
            if t["id"].startswith("original:"):
                o = orig.get(t["id"][9:]) or originales(raiz, [t["id"][9:]]).get(t["id"][9:])
                if o:
                    series[t["id"]] = agregar(o["obs"], o["ppy"], ppy, False)
            elif t["id"] in obs:
                series[t["id"]] = agregar(obs[t["id"]], PPY[meta[t["id"]]["frecuencia"]], ppy, False)
        r, motivo = cadena_curada(c, series)
        informe.setdefault("curados", {})[c["id"]] = motivo or "aplicado"
        if r:
            resultado = [x for x in resultado if not (x["clave_original"] == c["clave_original"] and not x.get("frecuencia_menor"))]
            resultado.append({"clave_original": c["clave_original"], "id_fijo": "empalme:" + c["id"], "titulo": c["titulo"], "unidad": c["unidad"], "ppy": ppy,
                              "fuente": "INDEC y direcciones de estadística provinciales", "nota": c["nota"], **r})
    no_viables = {}
    for m in cat:
        q = m.get("calidad") or {}
        motivos = []
        if m["n"] < MIN_OBS.get(m["frecuencia"], 10):
            motivos.append("muy corta")
        if q.get("constante"):
            motivos.append("constante")
        if q.get("faltantes_pct") is not None and q["faltantes_pct"] > 30:
            motivos.append("más de 30% de faltantes")
        if q.get("calendario_valido") is False:
            motivos.append("fechas fuera de calendario")
        if motivos:
            no_viables[m["id"]] = motivos
    informe["no_viables"] = len(no_viables)
    informe["empalmadas"] = len(resultado)
    informe["descartes"] = sum(len(r["descartes"]) for r in resultado)
    return resultado, informe, no_viables


def legible(t):
    t = re.sub(r"\s+", " ", str(t)).strip()
    t = re.sub(r"[.,;]?\s*(base\s+[a-z]{0,4}\.?\s*\d{4}|\(base \d{4}\))", "", t, flags=re.I)
    t = re.sub(r",?\s+y\s+(mensual|trimestral|semestral|anual)\.?$|[.,]?\s*(mensual|trimestral|semestral|anual)\.?$", "", t, flags=re.I)
    return (t[:1].upper() + t[1:]).strip(" .,")


def exportar(resultado, informe, destino, utilidad):
    os.makedirs(os.path.join(destino, "bloques"), exist_ok=True)
    catalogo, bloques = [], defaultdict(dict)
    vistos = set()
    for r in resultado:
        ppy = r["ppy"]
        base = r["clave_original"] or r["tramos"][0]["id"]
        sid = "empalme:" + re.sub(r"[^A-Za-z0-9_.-]", "_", base) + ("" if r["clave_original"] and not r.get("frecuencia_menor") else "_" + NOMBRE_FREC[ppy][0])
        sid = r.get("id_fijo") or sid
        if sid in vistos:
            continue
        vistos.add(sid)
        ps = sorted(r["serie"])
        filas = [[fecha_de(p, ppy), round(r["serie"][p], 10)] for p in ps]
        bloque = hashlib.sha256(sid.encode()).hexdigest()[:2]
        bloques[bloque][sid] = filas
        titulo = r["titulo"] if r.get("id_fijo") else legible(r["titulo"])
        desde, hasta = filas[0][0], filas[-1][0]
        catalogo.append({"id": sid, "titulo": titulo + ("" if r.get("id_fijo") else " · serie larga empalmada"), "descripcion": titulo + ". Serie " + NOMBRE_FREC[ppy] + " que une " + str(len(r["tramos"])) + " tramos oficiales.",
                         "unidad": r["unidad"] + (" (nivel del tramo más reciente)" if r["tramos"][1]["coeficiente"] != 1.0 and not r.get("id_fijo") else ""), "frecuencia": FREC[ppy], "inicio": desde, "fin": hasta, "n": len(filas),
                         "fuente": r["fuente"], "catalogo": "empalmes", "bloque": bloque, "clave_original": r["clave_original"],
                         "tramos": r["tramos"], "descartes": r["descartes"], "nota": r.get("nota"), "metodo": {"version": VERSION, "tolerancias": {"cociente": TOL_COCIENTE, "variacion_pp": TOL_VARIACION, "tasa_puntos": TOL_TASA},
                         "descripcion": "Encadenamiento hacia atrás con el coeficiente promedio del primer año de solapamiento; agregación exacta de frecuencias; sin desagregar."}})
    utilidad = {"no_viables": utilidad, "absorbidas": {}}
    for x in catalogo:
        for t in x["tramos"]:
            if not t["id"].startswith("original:"):
                utilidad["absorbidas"].setdefault(t["id"], x["id"])
    archivos = {}
    for b, d in bloques.items():
        raw = json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode()
        open(os.path.join(destino, "bloques", b + ".json"), "wb").write(raw)
        archivos["bloques/" + b + ".json"] = {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
    catalogo.sort(key=lambda x: x["id"])
    raw = json.dumps(catalogo, ensure_ascii=False, separators=(",", ":")).encode()
    open(os.path.join(destino, "catalogo.json"), "wb").write(raw)
    archivos["catalogo.json"] = {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
    # Utilidad: los tramos usados en una serie empalmada quedan detrás de ella en la búsqueda; las series que no sirven para
    # analizar (muy cortas, constantes, con muchos faltantes o calendario inválido) salen de la búsqueda normal. Nada se borra.
    raw = json.dumps(utilidad, ensure_ascii=False, separators=(",", ":")).encode()
    open(os.path.join(destino, "utilidad.json"), "wb").write(raw)
    archivos["utilidad.json"] = {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
    ident = hashlib.sha256(json.dumps(archivos, sort_keys=True).encode()).hexdigest()
    man = {"version": 1, "id": ident, "series": len(catalogo), "metodo": VERSION, "informe": informe, "archivos": archivos}
    json.dump(man, open(os.path.join(destino, "manifiesto.json"), "w", encoding="utf-8"), ensure_ascii=False)
    return man


if __name__ == "__main__":
    r, inf, nv = calcular(sys.argv[1], os.path.dirname(os.path.abspath(__file__)))
    m = exportar(r, inf, sys.argv[2], nv)
    print("EMPALMES", json.dumps({"series": m["series"], **inf}, ensure_ascii=False))
