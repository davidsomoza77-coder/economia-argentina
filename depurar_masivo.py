"""Base única del catálogo ampliado (v32): deja una sola serie por concepto en lo que se publica.

Se borran del catálogo publicado:
- las series que no sirven para analizar (muy cortas, constantes, con más de 30% de faltantes o fechas fuera de calendario);
- las copias idénticas (misma unidad, frecuencia, fechas y valores): queda una por grupo;
- las series que se derivan exactamente de otra que queda (por ejemplo, la anual que es la suma o el promedio de la mensual
  del mismo conjunto de datos, o la variación porcentual calculable desde el índice): se obtienen con la conversión de
  frecuencia o la transformación, sin diferencias;
- los tramos que ya forman parte de una serie empalmada (la serie larga los reemplaza).

Nunca se borra una serie que es el par de una serie principal de la plataforma (alias de la armonización). La rama de datos
conserva la descarga completa porque los empalmes se recalculan con ella en cada actualización; lo que ve el usuario es la base
depurada. El detalle de cada serie borrada, con su motivo, queda en depuracion.json.
"""
import hashlib, json, os, shutil
from collections import defaultdict

import empalmes as EM

TOL_AGREGADO = 1e-3     # diferencia relativa máxima para considerar que una serie es la agregación de otra
TOL_VARIACION = 0.06    # puntos porcentuales


def escribir(path, obj):
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    with open(path, "wb") as f:
        f.write(raw)
    return {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}


def derivables(meta, obs):
    """{id: (motivo, id_de_origen)} para series que se obtienen exactamente de otra del mismo conjunto de datos."""
    por_ds = defaultdict(list)
    for i, m in meta.items():
        if i in obs and m["frecuencia"] in EM.PPY:
            por_ds[i.split("_")[0].split(".")[0]].append(i)
    out = {}
    for ids in por_ds.values():
        S = {i: ({EM.periodo(d, EM.PPY[meta[i]["frecuencia"]]): v for d, v in obs[i] if v is not None}, EM.PPY[meta[i]["frecuencia"]]) for i in ids}
        for x in ids:
            sx, px = S[x]
            if len(sx) < 3:
                continue
            tx = EM.tipo_unidad(meta[x])
            for y in ids:
                if y == x:
                    continue
                sy, py = S[y]
                if len(sy) < 3 or py < px or py % px:
                    continue
                if py > px and tx != "variacion":
                    for flujo in (False, True):
                        a = EM.agregar(obs[y], py, px, flujo)
                        if len(sx) >= 3 and all(p in a and abs(sx[p] - a[p]) <= TOL_AGREGADO * max(1, abs(a[p])) for p in sx):
                            out[x] = ("se obtiene agregando " + ("con suma" if flujo else "con promedio") + " otra serie del mismo conjunto de datos", y)
                            break
                elif py == px and tx == "variacion" and EM.tipo_unidad(meta[y]) != "variacion":
                    for lag in sorted({1, py}):
                        v = {p: 100 * (sy[p] / sy[p - lag] - 1) for p in sy if p - lag in sy and sy[p - lag]}
                        com = [p for p in sx if p in v]
                        if len(com) >= 6 and len(com) >= len(sx) - 1 and all(abs(sx[p] - v[p]) <= TOL_VARIACION for p in com):
                            out[x] = ("es la variación porcentual de otra serie del mismo conjunto de datos", y)
                            break
                if x in out:
                    break
    return out


def depurar(origen, destino, utilidad, principales=None, empalmadas=None):
    cat, obs, alias = EM.leer_masivo(origen)
    meta = {m["id"]: m for m in cat}
    protegidas = {a["id"] for a in alias.values()}
    motivo = {}
    for i, ms in utilidad.get("no_viables", {}).items():
        if i in meta and i not in protegidas:
            motivo[i] = ("no sirve para análisis: " + ", ".join(ms), None)
    for i, e in utilidad.get("absorbidas", {}).items():
        if i in meta and i not in protegidas and i not in motivo:
            motivo[i] = ("forma parte de una serie empalmada", e)
    # Copias idénticas: queda una por grupo (la protegida, si hay; si no, la de numeración más baja que no se borre por otro motivo)
    grupos = defaultdict(list)
    for m in cat:
        g = (m.get("calidad") or {}).get("coincidencia_valores", {}) or {}
        if g.get("grupo"):
            grupos[g["grupo"]].append(m["id"])
    num = lambda i: ".".join(x.zfill(6) if x.isdigit() else x for x in i.replace("_", ".").split("."))
    for ids in grupos.values():
        vivos = [i for i in ids if i not in motivo]
        empalmada = next((motivo[i][1] for i in ids if i in motivo and motivo[i][0] == "forma parte de una serie empalmada"), None)
        if empalmada:
            for i in vivos:
                if i not in protegidas:
                    motivo[i] = ("forma parte de una serie empalmada (copia idéntica de un tramo)", empalmada)
            continue
        if len(vivos) < 2:
            continue
        queda = sorted(vivos, key=lambda i: (i not in protegidas, num(i)))[0]
        for i in vivos:
            if i != queda and i not in protegidas:
                motivo[i] = ("copia idéntica de otra serie", queda)
    # Misma serie en otra base: valores proporcionales en todas las fechas (mismas variaciones período a período)
    prop = defaultdict(list)
    for m in cat:
        i = m["id"]
        filas = [(d, v) for d, v in obs.get(i, []) if v is not None]
        if len(filas) < 3 or any(v <= 0 for _, v in filas) or EM.tipo_unidad(m) in ("variacion", "tasa"):
            continue
        clave = (m["frecuencia"], filas[0][0], filas[-1][0], len(filas), tuple(round(b / a, 6) for (_, a), (_, b) in zip(filas, filas[1:])))
        prop[hashlib.sha256(repr(clave).encode()).hexdigest()].append(i)
    for ids in prop.values():
        if len(ids) < 2:
            continue
        empalmada = next((motivo[i][1] for i in ids if i in motivo and motivo[i][0] == "forma parte de una serie empalmada"), None)
        vivos = [i for i in ids if i not in motivo]
        if empalmada:
            for i in vivos:
                if i not in protegidas:
                    motivo[i] = ("forma parte de una serie empalmada (misma serie con otro identificador o base)", empalmada)
            continue
        if len(vivos) < 2:
            continue
        queda = sorted(vivos, key=lambda i: (i not in protegidas, num(i)))[0]
        for i in vivos:
            if i != queda and i not in protegidas:
                motivo[i] = ("la misma serie con otra base o identificador (valores proporcionales)", queda)
    # Gemelas de una serie principal de la plataforma (mismos valores, o proporcionales, en todo el período común): la plataforma
    # ya la tiene. Si la gemela trae historia anterior, solo se borra cuando esa historia ya está en la serie empalmada.
    principales = principales or {}
    empalmadas = empalmadas or {}
    for m in cat:
        i = m["id"]
        if i in motivo or i in protegidas or m["frecuencia"] not in EM.PPY:
            continue
        ppy = EM.PPY[m["frecuencia"]]
        sv = {EM.periodo(d, ppy): v for d, v in obs.get(i, []) if v is not None}
        for k, (o, po) in principales.items():
            if po != ppy:
                continue
            com = [t for t in sv if t in o and o[t] and sv[t]]
            if len(com) < 24:
                continue
            r = [sv[t] / o[t] for t in com]
            mu = sum(r) / len(r)
            if mu > 0 and max(abs(x / mu - 1) for x in r) < 1e-3:
                if min(sv) >= min(o) or (k in empalmadas and empalmadas[k] <= min(sv)):
                    motivo[i] = ("misma serie que una serie principal de la plataforma", "original:" + k)
                break
    # Series derivables de otra que queda
    for i, (m, y) in derivables(meta, obs).items():
        if y in motivo and motivo[y][0].startswith(("copia idéntica", "la misma serie con otra base")):
            y = motivo[y][1]  # la serie de origen se borró por duplicada: la referencia es la que quedó
        if i not in motivo and i not in protegidas and y not in motivo:
            motivo[i] = (m, y)
    # Variaciones porcentuales (mensual, interanual o acumulada en el año) que se calculan con una serie que queda: la del
    # catálogo o una principal de la plataforma. Se comparan primero por una firma de 2018 y después período por período.
    def derivadas(sv, ppy):
        out = {}
        for nombre, f in (("mensual", lambda p: p - 1), ("interanual", lambda p: p - ppy), ("acumulada en el año", lambda p: p - p % ppy - 1)):
            d = {p: 100 * (sv[p] / sv[f(p)] - 1) for p in sv if f(p) in sv and sv[f(p)] and f(p) != p}
            if d:
                out[nombre] = d
        return out
    ancla = lambda ppy: [2018 * ppy + k for k in range(ppy)]
    firmas = defaultdict(list)
    fuentes = {("original:" + k): (o, po) for k, (o, po) in principales.items()}
    for m in cat:
        if m["id"] not in motivo and m["frecuencia"] in EM.PPY and EM.tipo_unidad(m) != "variacion":
            ppy = EM.PPY[m["frecuencia"]]
            fuentes[m["id"]] = ({EM.periodo(d, ppy): v for d, v in obs.get(m["id"], []) if v is not None}, ppy)
    for ref, (sv, ppy) in fuentes.items():
        for nombre, d in derivadas(sv, ppy).items():
            f = tuple(round(d[p], 1) for p in ancla(ppy) if p in d)
            if len(f) == ppy:
                firmas[(ppy, f)].append((ref, nombre, d))
    for m in cat:
        i = m["id"]
        if i in motivo or i in protegidas or m["frecuencia"] not in EM.PPY or EM.tipo_unidad(m) != "variacion":
            continue
        ppy = EM.PPY[m["frecuencia"]]
        for escala in (1, 100):  # algunas fuentes publican la variación como proporción (0,017) y no en porcentaje (1,7)
            sx = {EM.periodo(d, ppy): v * escala for d, v in obs.get(i, []) if v is not None}
            f = tuple(round(sx[p], 1) for p in ancla(ppy) if p in sx)
            for ref, nombre, d in firmas.get((ppy, f), []) if len(f) == ppy else []:
                com = [p for p in sx if p in d]
                if len(com) >= max(6, len(sx) - 1) and all(abs(sx[p] - d[p]) <= TOL_VARIACION for p in com):
                    motivo[i] = ("es la variación porcentual " + nombre + " de otra serie que se conserva", ref)
                    break
            if i in motivo:
                break
    quedan = [m for m in cat if m["id"] not in motivo]
    # Escritura de la base depurada con el mismo formato y sus huellas
    if os.path.exists(destino):
        shutil.rmtree(destino)
    os.makedirs(os.path.join(destino, "bloques"))
    man0 = json.load(open(os.path.join(origen, "manifiesto.json"), encoding="utf-8"))
    archivos = {}
    por_bloque = defaultdict(dict)
    for m in quedan:
        por_bloque[m["bloque"]][m["id"]] = obs[m["id"]]
    for b, d in sorted(por_bloque.items()):
        archivos["bloques/" + b + ".json"] = escribir(os.path.join(destino, "bloques", b + ".json"), d)
    q = json.load(open(os.path.join(origen, "calidad.json"), encoding="utf-8"))
    vig, frec = defaultdict(int), defaultdict(lambda: defaultdict(int))
    for m in quedan:
        v = (m.get("calidad") or {}).get("vigencia", "no_evaluable")
        vig[v] += 1
        frec[m["frecuencia"]][v] += 1
        frec[m["frecuencia"]]["total"] += 1
    q.update({"auditadas": len(quedan), "vigencia": dict(vig), "frecuencias": {f: dict(c) for f, c in frec.items()},
              "depuracion": {"borradas": len(motivo), "criterio": "base única: sin series inútiles, copias, derivables ni tramos de empalmes"}})
    archivos["calidad.json"] = escribir(os.path.join(destino, "calidad.json"), q)
    # v33: las coincidencias se recuentan sobre las series que quedan; si la copia se borró, la ficha ya no la anuncia
    for tipo in ("coincidencia_valores", "coincidencia_titulo"):
        n = defaultdict(int)
        for m in quedan:
            g = ((m.get("calidad") or {}).get(tipo) or {}).get("grupo")
            if g:
                n[g] += 1
        for m in quedan:
            c = (m.get("calidad") or {}).get(tipo)
            if c and c.get("grupo"):
                if n[c["grupo"]] > 1:
                    c["cantidad"] = n[c["grupo"]]
                else:
                    m["calidad"].pop(tipo)
                    if isinstance(m["calidad"].get("alertas"), list):
                        m["calidad"]["alertas"] = [x for x in m["calidad"]["alertas"] if x != tipo]
    archivos["catalogo.json"] = escribir(os.path.join(destino, "catalogo.json"), quedan)
    archivos["alias.json"] = escribir(os.path.join(destino, "alias.json"), alias)
    if os.path.exists(os.path.join(origen, "revisiones.json")) and "revisiones.json" in man0["archivos"]:
        shutil.copy(os.path.join(origen, "revisiones.json"), os.path.join(destino, "revisiones.json"))
        archivos["revisiones.json"] = man0["archivos"]["revisiones.json"]
    cuentas = defaultdict(int)
    for m, _ in motivo.values():
        cuentas[m.split(":")[0].split(" (")[0]] += 1
    detalle = {i: {"motivo": m, "referencia": r, "titulo": meta[i].get("descripcion")} for i, (m, r) in sorted(motivo.items())}
    archivos["depuracion.json"] = escribir(os.path.join(destino, "depuracion.json"), {"version": 1, "origen": man0["id"], "borradas": len(motivo), "por_motivo": dict(cuentas), "detalle": detalle})
    man = {"version": 2, "series": len(quedan), "archivos": archivos, "fuentes": man0.get("fuentes", {}), "estado": man0.get("estado"),
           "depuracion": {"origen": man0["id"], "series_origen": len(cat), "borradas": len(motivo), "por_motivo": dict(cuentas)}}
    man["id"] = hashlib.sha256(json.dumps({"archivos": man["archivos"], "fuentes": man["fuentes"]}, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()
    escribir(os.path.join(destino, "manifiesto.json"), man)
    return man
