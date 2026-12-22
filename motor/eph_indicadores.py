"""Indicadores trimestrales de la EPH (v32) calculados desde los microdatos oficiales del INDEC.

Uso:
  python motor/eph_indicadores.py --zips DIR [--manifiesto herramientas/eph_fuentes.json] [--salida eph_indicadores.js]
  python motor/eph_indicadores.py --descargar --cache DIR   (baja de www.indec.gob.ar lo que falte, verificando la huella)

Cada trimestre se lee del archivo individual de su zip oficial (verificado contra la huella sha256 del manifiesto).
Las observaciones son de corte transversal: no se arma un panel. Universo: 31 aglomerados urbanos.

Convenciones:
- Tasas del mercado de trabajo: ponderador PONDERA, población con ESTADO 1 a 4 (como el resto de la plataforma).
- Ingreso de la ocupación principal (P21): ocupados con P21 > 0, ponderador PONDIIO (corrige la no respuesta de ingresos).
- Ingreso total familiar (ITF) e ingreso per cápita familiar (IPCF): ponderador PONDIH; ITF por hogar, IPCF por persona.
- Cuantiles ponderados: primer valor cuyo peso acumulado alcanza la proporción p del peso total.
- Moda aproximada: se agrupan los ingresos en tramos de ancho 10% de la mediana del grupo y se informa la mediana
  ponderada del tramo con más peso (los ingresos declarados se amontonan en números redondos y la moda cruda de
  valores exactos no es un estadístico estable).
- Para cada serie se publica también la cantidad de casos muestrales del denominador.
"""
import argparse, hashlib, io, json, math, re, sys, zipfile
from pathlib import Path

import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parent.parent
BASE = "https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/"
VERSION = 1
COLS = ["CODUSU", "NRO_HOGAR", "ANO4", "TRIMESTRE", "REGION", "AGLOMERADO", "PONDERA", "CH04", "CH06", "NIVEL_ED", "ESTADO",
        "CAT_OCUP", "INTENSI", "PP03J", "PP04A", "PP07H", "PP3E_TOT", "PP3F_TOT", "P21", "PONDIIO", "ITF", "IPCF", "PONDIH"]
GEOS = {"tot": ("Total 31 aglomerados", None), "gba": ("GBA", 1), "noa": ("Noroeste", 40), "nea": ("Noreste", 41),
        "cuy": ("Cuyo", 42), "pam": ("Pampeana", 43), "pat": ("Patagonia", 44)}
SEXOS = {"a": ("ambos sexos", None), "v": ("varones", 1), "m": ("mujeres", 2)}
# combinaciones publicadas: todas las regiones para ambos sexos y el total por sexo
COMBOS = [(g, "a") for g in GEOS] + [("tot", "v"), ("tot", "m")]
GRUPOS = {"ocu": "ocupados", "are": "asalariados registrados", "anr": "asalariados no registrados", "cpr": "cuentapropistas",
          "apu": "asalariados del sector público", "apr": "asalariados registrados del sector privado"}
STATS = {"media": "media", "mediana": "mediana", "p10": "percentil 10", "p25": "percentil 25", "p75": "percentil 75",
         "p90": "percentil 90", "moda": "moda aproximada (por tramos)"}


def num(s):
    return pd.to_numeric(s.astype(str).str.strip().str.replace(",", ".", regex=False), errors="coerce")


def leer(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        m = [i for i in z.infolist() if not i.is_dir() and re.search(r"individual|personas", Path(i.filename).name, re.I)]
        if len(m) != 1:
            raise ValueError("Archivo individual no identificado inequívocamente")
        with z.open(m[0]) as fh:
            d = pd.read_csv(fh, sep=";", dtype=str, encoding="latin1", usecols=lambda c: c.strip().strip('"').upper() in COLS)
    d.columns = [c.strip().strip('"').upper() for c in d.columns]
    falta = [c for c in COLS if c not in d]
    if falta:
        raise ValueError("Columnas faltantes: " + ", ".join(falta))
    for c in COLS:
        if c != "CODUSU":
            d[c] = num(d[c])
    return d


def wq(x, w, p):
    """Cuantil ponderado: primer valor cuyo peso acumulado alcanza p del total."""
    if len(x) == 0 or w.sum() <= 0:
        return None
    o = np.argsort(x, kind="mergesort"); xs, ws = x[o], w[o]; c = np.cumsum(ws)
    return float(xs[np.searchsorted(c, p * c[-1])])


def gini(x, w):
    if len(x) < 2 or w.sum() <= 0:
        return None
    o = np.argsort(x, kind="mergesort"); xs, ws = x[o], w[o]
    cw = np.cumsum(ws); cx = np.cumsum(xs * ws)
    if cx[-1] <= 0:
        return None
    # área bajo la curva de Lorenz por trapecios sobre la población ponderada
    P = np.concatenate([[0], cw / cw[-1]]); L = np.concatenate([[0], cx / cx[-1]])
    return float(1 - np.sum((P[1:] - P[:-1]) * (L[1:] + L[:-1])))


def moda(x, w):
    med = wq(x, w, 0.5)
    if not med or med <= 0:
        return None
    ancho = 0.1 * med
    b = np.floor(x / ancho).astype(np.int64)
    s = pd.Series(w).groupby(b).sum(); top = s.idxmax(); dentro = b == top
    # valor típico del tramo más pesado: su mediana ponderada (cae en el número redondo donde se amontonan las respuestas)
    return wq(x[dentro], w[dentro], 0.5)


def stats_ingreso(x, w):
    out = {"media": float(np.sum(x * w) / np.sum(w)) if len(x) and w.sum() > 0 else None}
    for k, p in (("mediana", .5), ("p10", .1), ("p25", .25), ("p75", .75), ("p90", .9)):
        out[k] = wq(x, w, p)
    out["moda"] = moda(x, w) if len(x) >= 30 else None
    return out


def indicadores(d):
    """{(id, geo, sexo): (valor, n)} de un trimestre."""
    res = {}
    for geo, sx in COMBOS:
        r, s = GEOS[geo][1], SEXOS[sx][1]
        m = d
        if r is not None:
            m = m[m.REGION == r]
        if s is not None:
            m = m[m.CH04 == s]
        put = lambda k, v, n: res.__setitem__((k, geo, sx), (None if v is None or not math.isfinite(v) else v, int(n)))
        pob = m[m.ESTADO.between(1, 4)]; W = pob.PONDERA
        pea = pob[pob.ESTADO.isin([1, 2])]; ocu = pob[pob.ESTADO == 1]
        sw = lambda q: float(q.PONDERA.sum())
        put("act", 100 * sw(pea) / W.sum() if W.sum() else None, len(pob))
        put("emp", 100 * sw(ocu) / W.sum() if W.sum() else None, len(pob))
        put("des", 100 * sw(pea[pea.ESTADO == 2]) / sw(pea) if sw(pea) else None, len(pea))
        put("sub", 100 * sw(ocu[ocu.INTENSI == 1]) / sw(pea) if sw(pea) else None, len(pea))
        put("subd", 100 * sw(ocu[(ocu.INTENSI == 1) & (ocu.PP03J == 1)]) / sw(pea) if sw(pea) else None, len(pea))
        put("subn", 100 * sw(ocu[(ocu.INTENSI == 1) & (ocu.PP03J == 2)]) / sw(pea) if sw(pea) else None, len(pea))
        put("sob", 100 * sw(ocu[ocu.INTENSI == 3]) / sw(ocu) if sw(ocu) else None, len(ocu))
        asal = ocu[ocu.CAT_OCUP == 3]; asal_d = asal[asal.PP07H.isin([1, 2])]
        put("inf", 100 * sw(asal_d[asal_d.PP07H == 2]) / sw(asal_d) if sw(asal_d) else None, len(asal_d))
        put("p_asal", 100 * sw(asal) / sw(ocu) if sw(ocu) else None, len(ocu))
        put("p_are", 100 * sw(asal[asal.PP07H == 1]) / sw(ocu) if sw(ocu) else None, len(ocu))
        put("p_cpr", 100 * sw(ocu[ocu.CAT_OCUP == 2]) / sw(ocu) if sw(ocu) else None, len(ocu))
        put("p_pat", 100 * sw(ocu[ocu.CAT_OCUP == 1]) / sw(ocu) if sw(ocu) else None, len(ocu))
        asal_s = asal[asal.PP04A.isin([1, 2])]
        put("p_pub", 100 * sw(asal_s[asal_s.PP04A == 1]) / sw(asal_s) if sw(asal_s) else None, len(asal_s))
        hrs = (ocu.PP3E_TOT.where((ocu.PP3E_TOT >= 0) & (ocu.PP3E_TOT < 999), np.nan).fillna(0)
               + ocu.PP3F_TOT.where((ocu.PP3F_TOT >= 0) & (ocu.PP3F_TOT < 999), np.nan).fillna(0))
        hv = ocu[(hrs > 0) & (ocu.PP3E_TOT < 999)]; hh = hrs[(hrs > 0) & (ocu.PP3E_TOT < 999)]
        put("horas", float(np.sum(hh * hv.PONDERA) / hv.PONDERA.sum()) if len(hv) else None, len(hv))
        # ingresos de la ocupación principal
        y = ocu[(ocu.P21 > 0) & (ocu.PONDIIO > 0)]
        g = {"ocu": y, "are": y[(y.CAT_OCUP == 3) & (y.PP07H == 1)], "anr": y[(y.CAT_OCUP == 3) & (y.PP07H == 2)],
             "cpr": y[y.CAT_OCUP == 2], "apu": y[(y.CAT_OCUP == 3) & (y.PP04A == 1)],
             "apr": y[(y.CAT_OCUP == 3) & (y.PP07H == 1) & (y.PP04A == 2)]}
        meds = {}
        for gk, q in g.items():
            st = stats_ingreso(q.P21.to_numpy(float), q.PONDIIO.to_numpy(float))
            meds[gk] = st["mediana"]
            for sk, v in st.items():
                put(f"y_{gk}_{sk}", v, len(q))
        # ingreso horario de la ocupación principal (horas semanales de la ocupación principal × 30/7)
        yh = y[(y.PP3E_TOT > 0) & (y.PP3E_TOT < 999)]
        for gk, q in (("ocu", yh), ("are", yh[(yh.CAT_OCUP == 3) & (yh.PP07H == 1)])):
            x = (q.P21 / (q.PP3E_TOT * 30 / 7)).to_numpy(float); w = q.PONDIIO.to_numpy(float)
            put(f"yh_{gk}_media", float(np.sum(x * w) / np.sum(w)) if len(q) else None, len(q))
            put(f"yh_{gk}_mediana", wq(x, w, .5), len(q))
        x, w = y.P21.to_numpy(float), y.PONDIIO.to_numpy(float)
        put("gini_ocu", gini(x, w), len(y))
        p10, p90 = wq(x, w, .1), wq(x, w, .9)
        put("r9010_ocu", p90 / p10 if p10 else None, len(y))
        put("brecha_reg", 100 * meds["anr"] / meds["are"] if meds.get("are") and meds.get("anr") is not None else None, len(g["anr"]))
        # hogares e ingreso per cápita familiar
        pe = m[(m.PONDIH > 0) & m.IPCF.notna() & (m.IPCF >= 0)]
        ho = pe.drop_duplicates(["CODUSU", "NRO_HOGAR"])
        xi, wi = ho.ITF.to_numpy(float), ho.PONDIH.to_numpy(float)
        if sx == "a":  # el ingreso del hogar no se reparte por sexo
            put("itf_media", float(np.sum(xi * wi) / np.sum(wi)) if len(ho) else None, len(ho))
            put("itf_mediana", wq(xi, wi, .5), len(ho))
        xp, wp = pe.IPCF.to_numpy(float), pe.PONDIH.to_numpy(float)
        put("ipcf_media", float(np.sum(xp * wp) / np.sum(wp)) if len(pe) else None, len(pe))
        put("ipcf_mediana", wq(xp, wp, .5), len(pe))
        put("gini_ipcf", gini(xp, wp), len(pe))
        if len(pe):
            o = np.argsort(xp, kind="mergesort"); cw = np.cumsum(wp[o]) / wp.sum(); cx = xp[o] * wp[o]
            tot = cx.sum(); d1 = cx[cw <= 0.1].sum(); d10 = cx[cw > 0.9].sum()
            put("dec10_ipcf", 100 * d10 / tot if tot else None, len(pe)); put("dec1_ipcf", 100 * d1 / tot if tot else None, len(pe))
            put("r101_ipcf", d10 / d1 if d1 else None, len(pe))
    # brecha de género (mediana de mujeres / varones, ocupados) para cada región
    for geo in GEOS:
        r = GEOS[geo][1]; m = d if r is None else d[d.REGION == r]
        y = m[(m.ESTADO == 1) & (m.P21 > 0) & (m.PONDIIO > 0)]
        mv = wq(y[y.CH04 == 1].P21.to_numpy(float), y[y.CH04 == 1].PONDIIO.to_numpy(float), .5)
        mm = wq(y[y.CH04 == 2].P21.to_numpy(float), y[y.CH04 == 2].PONDIIO.to_numpy(float), .5)
        res[("brecha_gen", geo, "a")] = (100 * mm / mv if mv and mm is not None else None, int(len(y)))
    return res


def definiciones():
    D = {}
    tasa = lambda k, n, uni, f: D.__setitem__(k, {"n": n, "u": "%", "tipo": "tasa", "universo": uni, "ponderador": "PONDERA", "formula": f, "grupo": "Mercado de trabajo"})
    tasa("act", "Tasa de actividad", "población con ESTADO 1 a 4", "activos (ESTADO 1 o 2) / población")
    tasa("emp", "Tasa de empleo", "población con ESTADO 1 a 4", "ocupados / población")
    tasa("des", "Tasa de desocupación", "población activa", "desocupados / activos")
    tasa("sub", "Tasa de subocupación", "población activa", "ocupados con INTENSI 1 / activos")
    tasa("subd", "Subocupación demandante", "población activa", "subocupados que buscan más horas (PP03J 1) / activos")
    tasa("subn", "Subocupación no demandante", "población activa", "subocupados que no buscan (PP03J 2) / activos")
    tasa("sob", "Sobreocupados (% de ocupados)", "ocupados", "ocupados con INTENSI 3 / ocupados")
    tasa("inf", "Asalariados sin descuento jubilatorio (informalidad)", "asalariados con PP07H 1 o 2", "PP07H 2 / asalariados")
    tasa("p_asal", "Asalariados (% de ocupados)", "ocupados", "CAT_OCUP 3 / ocupados")
    tasa("p_are", "Asalariados registrados (% de ocupados)", "ocupados", "CAT_OCUP 3 y PP07H 1 / ocupados")
    tasa("p_cpr", "Cuentapropistas (% de ocupados)", "ocupados", "CAT_OCUP 2 / ocupados")
    tasa("p_pat", "Patrones (% de ocupados)", "ocupados", "CAT_OCUP 1 / ocupados")
    tasa("p_pub", "Asalariados del sector público (% de asalariados)", "asalariados con PP04A 1 o 2", "PP04A 1 / asalariados")
    D["horas"] = {"n": "Horas semanales trabajadas (media)", "u": "horas", "tipo": "nivel", "universo": "ocupados con horas declaradas", "ponderador": "PONDERA", "formula": "PP3E_TOT + PP3F_TOT", "grupo": "Mercado de trabajo"}
    for gk, gn in GRUPOS.items():
        for sk, sn in STATS.items():
            D[f"y_{gk}_{sk}"] = {"n": f"Ingreso de la ocupación principal, {sn}, {gn}", "u": "ARS corrientes por mes", "tipo": "nivel", "monetaria": True,
                                 "universo": gn + " con ingreso declarado positivo", "ponderador": "PONDIIO", "formula": "P21 · " + sn, "grupo": "Ingresos"}
    for gk in ("ocu", "are"):
        for sk in ("media", "mediana"):
            D[f"yh_{gk}_{sk}"] = {"n": f"Ingreso horario de la ocupación principal, {STATS[sk]}, {GRUPOS[gk]}", "u": "ARS corrientes por hora", "tipo": "nivel", "monetaria": True,
                                  "universo": GRUPOS[gk] + " con ingreso y horas declarados", "ponderador": "PONDIIO", "formula": "P21 / (PP3E_TOT × 30/7)", "grupo": "Ingresos"}
    D["itf_media"] = {"n": "Ingreso total familiar, media", "u": "ARS corrientes por mes", "tipo": "nivel", "monetaria": True, "universo": "hogares", "ponderador": "PONDIH", "formula": "ITF por hogar", "grupo": "Ingresos"}
    D["itf_mediana"] = dict(D["itf_media"], n="Ingreso total familiar, mediana", formula="ITF por hogar · mediana")
    D["ipcf_media"] = {"n": "Ingreso per cápita familiar, media", "u": "ARS corrientes por mes", "tipo": "nivel", "monetaria": True, "universo": "personas", "ponderador": "PONDIH", "formula": "IPCF por persona", "grupo": "Ingresos"}
    D["ipcf_mediana"] = dict(D["ipcf_media"], n="Ingreso per cápita familiar, mediana", formula="IPCF por persona · mediana")
    dist = lambda k, n, u, uni, pond, f: D.__setitem__(k, {"n": n, "u": u, "tipo": "tasa" if u == "%" else "nivel", "universo": uni, "ponderador": pond, "formula": f, "grupo": "Distribución y brechas"})
    dist("gini_ocu", "Gini del ingreso de la ocupación principal", "coeficiente", "ocupados con ingreso positivo", "PONDIIO", "Gini sobre P21")
    dist("gini_ipcf", "Gini del ingreso per cápita familiar", "coeficiente", "personas", "PONDIH", "Gini sobre IPCF")
    dist("r9010_ocu", "Percentil 90 / percentil 10 del ingreso de la ocupación principal", "veces", "ocupados con ingreso positivo", "PONDIIO", "p90 / p10 de P21")
    dist("dec10_ipcf", "Participación del 10% más rico en el ingreso per cápita familiar", "%", "personas", "PONDIH", "suma del IPCF del décimo superior / total")
    dist("dec1_ipcf", "Participación del 10% más pobre en el ingreso per cápita familiar", "%", "personas", "PONDIH", "suma del IPCF del décimo inferior / total")
    dist("r101_ipcf", "Brecha entre el 10% más rico y el 10% más pobre (IPCF)", "veces", "personas", "PONDIH", "participación decil 10 / decil 1")
    dist("brecha_reg", "Mediana de no registrados / registrados (asalariados)", "%", "asalariados con ingreso positivo", "PONDIIO", "mediana P21 no registrados / registrados")
    dist("brecha_gen", "Mediana de mujeres / varones (ocupados)", "%", "ocupados con ingreso positivo", "PONDIIO", "mediana P21 mujeres / varones")
    return D


def redondear(k, v):
    if v is None:
        return None
    if k.startswith(("y_", "yh_", "itf", "ipcf")):
        return round(v, 0 if abs(v) >= 100 else 2)
    if k.startswith(("gini",)):
        return round(v, 4)
    return round(v, 3)


def trimestre_de(nombre):
    m = re.search(r"(\d)(?:do|er|to|_)?_?Trim_(\d{4})", nombre)
    if not m:
        raise ValueError("Nombre de archivo sin trimestre: " + nombre)
    return f"{m.group(2)}T{m.group(1)}"


def calcular(manifiesto, zips, salida, cache=None, descargar=False):
    M = json.loads(Path(manifiesto).read_text(encoding="utf8"))
    qs = sorted(M["archivos"], key=lambda k: (int(k[:4]), int(k[-1])))
    D = definiciones(); vals = {}; ns = {}
    for i, q in enumerate(qs):
        a = M["archivos"][q]; nombre = a["url"].rsplit("/", 1)[1]
        cand = [p for p in Path(zips).glob("*" + nombre)] if zips else []
        f = cand[0] if cand else (Path(cache) / nombre if cache else None)
        if f is not None and f.is_file():
            raw = f.read_bytes()
        elif descargar:
            from urllib.request import Request, urlopen
            from urllib.parse import urlsplit
            with urlopen(Request(a["url"], headers={"User-Agent": "EconomiaArgentina/1.0 (datos publicos INDEC)"}), timeout=60) as r:
                if urlsplit(r.geturl()).hostname not in ("indec.gob.ar", "www.indec.gob.ar"):
                    raise ValueError("Redirección no oficial")
                raw = r.read()
            if cache:
                Path(cache).mkdir(parents=True, exist_ok=True); (Path(cache) / nombre).write_bytes(raw)
        else:
            raise FileNotFoundError(f"{q}: falta {nombre}")
        if hashlib.sha256(raw).hexdigest() != a["sha256_zip"]:
            raise ValueError(f"{q}: el zip no coincide con la huella oficial del manifiesto")
        d = leer(raw)
        y, t = int(q[:4]), int(q[-1])
        if not ((d.ANO4 == y) & (d.TRIMESTRE == t)).all():
            raise ValueError(f"{q}: período de filas incompatible")
        for (k, geo, sx), (v, n) in indicadores(d).items():
            key = f"{k}|{geo}|{sx}"
            vals.setdefault(key, [None] * len(qs))[i] = redondear(k, v); ns.setdefault(key, [0] * len(qs))[i] = n
        print("EPH", q, len(d), flush=True)
    out = {"version": VERSION, "q": qs, "fuente": "INDEC · EPH, microdatos usuarios (archivo individual)",
           "manifiesto": hashlib.sha256(Path(manifiesto).read_bytes()).hexdigest(),
           "geos": {k: v[0] for k, v in GEOS.items()}, "sexos": {k: v[0] for k, v in SEXOS.items()},
           "definiciones": D, "series": vals, "n": ns}
    texto = "// Indicadores trimestrales de la EPH. Generado por motor/eph_indicadores.py; no editar a mano.\nwindow.ECO_EPH_IND = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
    Path(salida).write_text(texto, encoding="utf8")
    print("EPH_INDICADORES", len(qs), "trimestres", len(vals), "series", flush=True)
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--manifiesto", default=str(RAIZ / "herramientas/eph_fuentes.json"))
    p.add_argument("--zips", default=None)
    p.add_argument("--cache", default=None)
    p.add_argument("--descargar", action="store_true")
    p.add_argument("--salida", default=str(RAIZ / "eph_indicadores.js"))
    a = p.parse_args()
    calcular(a.manifiesto, a.zips, a.salida, a.cache, a.descargar)


if __name__ == "__main__":
    main()
