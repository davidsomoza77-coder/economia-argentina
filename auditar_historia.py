"""Auditoría histórica independiente de las series publicadas (revisión 07, punto 76).

Recalcula con pandas TODA la historia de cada serie a partir de los crudos guardados en una corrida, sin usar el código del
actualizador, y la compara período por período con lo publicado en data.js. Lo publicado se lee ejecutando data.js con Node,
también sin pasar por el actualizador.

Reglas documentadas que se aplican (las mismas que declara el catálogo, implementadas de nuevo):
- escala de la fuente; frecuencia nativa; agregación por tipo (stock: cierre, flujo: suma, resto: promedio) o la que declare
  la fuente (end_of_period, avg, sum);
- cobertura: con fuente diaria, o trimestral armada con meses, un período cerrado necesita al menos la cobertura mínima de
  observaciones (75% de los días hábiles o de los meses); el período abierto queda fuera (dato parcial);
- solo períodos cerrados: nada del mes en curso ni posterior;
- empalme: la primera fuente manda; las siguientes solo agregan períodos posteriores al último de la principal;
- hueco interior (v35.1): un período que le falta a la principal se toma de otra fuente declarada solo si sus dos vecinos
  están en la principal y en esa fuente, y coinciden dentro de la tolerancia del empalme del catálogo. Dos faltantes seguidos no.

Cada período publicado queda en una de estas clases: coincide, tramo manual declarado, valor retenido por la protección de la
historia, retiro oficial, anterior a la cobertura de la fuente, o SIN EXPLICAR. Una diferencia numérica o un período sin
explicar bloquea el release (lo usa actualizar_datos.py antes de publicar) y su evidencia va a cuarentena.

Uso: python auditar_historia.py CARPETA_BASE ARCHIVO_DATA_JS [CORRIDA] [--series a,b,c] [--salida informe.json]
"""
import calendar, datetime as dt, glob, io, json, os, subprocess, sys
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
TOL = 1e-8  # lo publicado se guarda con 10 cifras significativas


def leer_data_js(path):
    """Evalúa data.js con Node y devuelve el objeto ECO_DATA (independiente del parser del actualizador)."""
    js = "global.window={};eval(require('fs').readFileSync(process.argv[1],'utf8'));process.stdout.write(JSON.stringify(window.ECO_DATA))"
    return json.loads(subprocess.run(["node", "-e", js, path], capture_output=True, text=True, check=True).stdout)


def per_m(ts):
    return ts.year * 12 + ts.month - 1


def lab(t):
    return f"{t // 12:04d}-{t % 12 + 1:02d}"


def habiles(t):
    y, m = t // 12, t % 12 + 1
    return len(pd.bdate_range(dt.date(y, m, 1), dt.date(y, m, calendar.monthrange(y, m)[1])))


MESES_ES = {m: i + 1 for i, m in enumerate(["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"])}


def obs_planilla(b, archivo, hoja, col):
    """Lectura independiente de planillas.py: arrastra el año visto en las primeras columnas y reconoce el mes o el
    trimestre por su nombre (o una celda fecha). Los trimestres van al primer mes del trimestre."""
    import datetime as _dt, re as _re, unicodedata as _u
    nombre = archivo.rsplit("/", 1)[-1].lower()
    if hoja.startswith("html_"):  # tabla de una página web: se relee con pandas.read_html, sin el lector del actualizador
        tablas = pd.read_html(io.StringIO(b.decode("utf-8", "replace")))
        x = tablas[int(hoja[5:])]
        t = pd.DataFrame([[str(c) for c in x.columns]] + x.astype(object).values.tolist())
        t.columns = range(t.shape[1])
    elif nombre.endswith(".csv"):
        t = None
        for enc in ("utf-8-sig", "latin1"):
            for sep in (";", ","):
                try:
                    x = pd.read_csv(io.BytesIO(b), sep=sep, header=None, dtype=str, encoding=enc)
                    if x.shape[1] > col:
                        t = x; break
                except Exception:  # noqa: BLE001
                    pass
            if t is not None:
                break
    else:
        t = pd.read_excel(io.BytesIO(b), sheet_name=hoja[:-2] if hoja.endswith("|t") else hoja, header=None, engine="xlrd" if nombre.endswith(".xls") else "openpyxl")
    if hoja.endswith("|t"):  # cuadro transpuesto: las fechas van en una fila
        t = t.T.reset_index(drop=True); t.columns = range(t.shape[1])
    limpio = lambda v: _re.sub(r"\s+", " ", _u.normalize("NFD", str(v)).encode("ascii", "ignore").decode().lower()).strip()
    meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
    anio, out = None, []
    for i in range(len(t)):
        fecha = None
        for j in range(min(col, 6)):
            v = t.iat[i, j]
            if isinstance(v, (pd.Timestamp, _dt.datetime)):
                fecha = f"{v.year}-{v.month:02d}"; break
            c = limpio(v)
            m4 = _re.search(r"(19|20)\d\d", c)
            if m4 and not _re.search(r"[a-z]{3}", c.replace("ano", "")) or (m4 and "trim" in c):
                anio = int(m4.group(0))
            if _re.fullmatch(r"(19|20)\d\d-\d\d(-\d\d.*)?", c):
                fecha = c[:7]; break
            mt = _re.fullmatch(r"((?:19|20)\d\d)\s*t([1-4])\*?", c)
            if mt:
                fecha = f"{mt.group(1)}-{3 * int(mt.group(2)) - 2:02d}"; break
            md = _re.fullmatch(r"(\d{1,2})/(\d{1,2})/((?:19|20)\d\d)", c)
            if md:
                fecha = f"{md.group(3)}-{int(md.group(2)):02d}"; break
            mo = _re.fullmatch(r"\s*([1-4])\s*[°º]\s*(?:\(\d{1,2}\)|\*{1,3})?\s*", str(v)) if isinstance(v, str) else None  # trimestre «2°» bajo una fila de año
            if mo and anio:
                fecha = f"{anio}-{3 * int(mo.group(1)) - 2:02d}"; break
            mq = _re.search(r"\b([1-4]|i{1,3}|iv)\s*(o|°|º|er|do|to)?\s*trim", c)
            if mq and anio:
                q = {"i": 1, "ii": 2, "iii": 3, "iv": 4}.get(mq.group(1)) or int(mq.group(1)); fecha = f"{anio}-{3 * q - 2:02d}"; break
            mm = _re.match(r"([a-z]{3})[a-z]*\.?\*?(?:[-/ ](\d{2,4}))?\s*\*?(?:\(\w+\))?$", c)
            if mm and mm.group(1) in meses + ["set"]:
                y = int(mm.group(2)) + (2000 if len(mm.group(2)) == 2 else 0) if mm.group(2) else anio
                if y:
                    fecha = f"{y}-{(meses.index(mm.group(1)) if mm.group(1) != 'set' else 8) + 1:02d}"; break
        if not fecha:
            continue
        v = t.iat[i, col]
        try:
            if isinstance(v, (int, float)):
                x = float(v)
            else:
                tv = str(v).replace("$", "").replace("\xa0", "").strip()
                tv = tv.replace(".", "").replace(",", ".") if _re.fullmatch(r"-?[\d.]+,\d+", tv) else tv.replace(",", ".")
                x = float(tv)
        except ValueError:
            continue
        if x == x:
            out.append((fecha + "-01", x))
    return out


def obs_indec(crudos, id_, extracto):
    """Observaciones de un archivo del INDEC guardado en crudos/indec/_archivos, leído de forma independiente del actualizador.
    Verifica la huella del archivo contra la que anotó el extracto de la serie."""
    archivo, *resto = id_.split("#")
    archivo = extracto.get("archivo") or archivo  # v32: el IPI lleva el año en el nombre (AAAA en el catálogo)
    ruta = os.path.join(crudos, "indec", "_archivos", extracto.get("crudo") or "")
    if not extracto.get("crudo") or not os.path.exists(ruta):
        raise ValueError(f"falta el archivo del INDEC {extracto.get('crudo')}")
    b = open(ruta, "rb").read()
    import hashlib
    if hashlib.sha256(b).hexdigest() != extracto.get("sha256_archivo"):
        raise ValueError(f"el archivo del INDEC {extracto.get('crudo')} no coincide con su huella")
    if archivo.rsplit("/", 1)[-1] == "pbi_80-05_cuadro1.xls":  # v33: PIB histórico 1980–2005, edición cerrada con huella oficial
        import json as _json, xlrd, cuentas_nacionales as cn
        ficha = _json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "herramientas", "cuentas_nacionales", "archivo.json"), encoding="utf-8"))["archivos"][cn.ARCHIVO]
        if hashlib.sha256(b).hexdigest() != ficha["sha256"]:
            raise ValueError("el archivo histórico del PIB no coincide con la huella de su ficha oficial")
        trim, anual = cn.leer_historico(xlrd.open_workbook(file_contents=b))
        return [(d[:10], float(v)) for d, v in {"trim": trim, "anual": anual}[resto[0]]]
    if len(resto) == 3 and resto[1].isdigit():  # v32: planilla general HOJA#COLUMNA#ENCABEZADO, con lectura propia
        return obs_planilla(b, archivo, resto[0], int(resto[1]))
    if archivo == "serie_ipc_divisiones.csv":
        codigo, region, campo = resto
        t = pd.read_csv(io.BytesIO(b), sep=";", decimal=",", encoding="latin1", dtype={"Codigo": str, "Periodo": str})
        t = t[(t["Codigo"].str.strip() == codigo) & (t["Region"].str.strip() == region)].copy()
        t["Indice_IPC"] = pd.to_numeric(t["Indice_IPC"], errors="coerce")
        t = t.dropna(subset=["Indice_IPC"]).sort_values("Periodo")
        fechas = pd.to_datetime(t["Periodo"].str.strip(), format="%Y%m")
        serie = pd.Series(t["Indice_IPC"].values, index=fechas)
        if campo == "vm":
            mes = serie.index.year * 12 + serie.index.month
            serie = (serie / serie.shift(1) - 1) * 100
            serie = serie[pd.Series(mes, index=serie.index).diff() == 1]
        return [(str(d)[:10], float(v)) for d, v in serie.items() if pd.notna(v)]
    if archivo.startswith("sh_ipi_manufacturero_"):  # v32: IPI manufacturero, Cuadro 1 (año en la columna 1 y mes en la 2)
        t = pd.read_excel(io.BytesIO(b), sheet_name="Cuadro 1", header=None)
        enc = [i for i in range(12) if str(t.iloc[i, 0]).strip().lower().startswith("período")][0]
        palabra = {"original": "original", "desestacionalizada": "desestacionalizada", "tendencia": "tendencia"}[resto[0]]
        j = [k for k in range(t.shape[1]) if palabra in str(t.iloc[enc, k]).lower()][0]
        cuerpo = t.iloc[enc + 1:, [1, 2, j]].copy()
        cuerpo.columns = ["anio", "mes", "v"]
        cuerpo["anio"] = pd.to_numeric(cuerpo["anio"].astype(str).str.extract(r"((?:19|20)\d\d)")[0], errors="coerce").ffill()
        cuerpo["mes"] = cuerpo["mes"].astype(str).str.strip().str.lower().str.rstrip("*").str.strip().map(MESES_ES)
        cuerpo["v"] = pd.to_numeric(cuerpo["v"], errors="coerce")
        cuerpo = cuerpo.dropna()
        return [(f"{int(a)}-{int(m):02d}-01", float(v)) for a, m, v in cuerpo.itertuples(index=False)]
    t = pd.read_excel(io.BytesIO(b), sheet_name=0, header=None)
    enc = [i for i in range(10) if str(t.iloc[i, 0]).strip().lower().startswith("período")][0]
    cab = [str(x) for x in t.iloc[enc]]
    clave = resto[0]
    if archivo == "sh_emae_mensual_base2004.xls":
        palabra = {"original": "original", "desestacionalizada": "desestacionalizada", "tendencia": "tendencia"}[clave]
        j = [k for k, x in enumerate(cab) if "índice" in x.lower() and palabra in x.lower()][0]
    else:
        j = [k for k, x in enumerate(cab) if (x.strip().startswith(clave + " ") or x.strip().startswith(clave + "-")) or (clave == "impuestos" and x.lower().startswith("impuestos netos"))][0]
    cuerpo = t.iloc[enc + 1:, [0, 1, j]].copy()
    cuerpo.columns = ["anio", "mes", "v"]
    cuerpo["anio"] = pd.to_numeric(cuerpo["anio"].astype(str).str.extract(r"((?:19|20)\d\d)")[0], errors="coerce").ffill()
    cuerpo["mes"] = cuerpo["mes"].astype(str).str.strip().str.lower().str.rstrip("*").str.strip().map(MESES_ES)
    cuerpo["v"] = pd.to_numeric(cuerpo["v"], errors="coerce")
    cuerpo = cuerpo.dropna()
    return [(f"{int(a)}-{int(m):02d}-01", float(v)) for a, m, v in cuerpo.itertuples(index=False)]


def obs_de_crudos(crudos, rid, clave, src):
    if rid == "ultima":  # reconstrucción sin conexión: los crudos de la última corrida guardada de esa serie (como hace el actualizador)
        metas = sorted(glob.glob(os.path.join(crudos, src["fuente"], clave, "*.meta.json")))
        if not metas:
            return pd.Series(dtype="float64")
        rid = os.path.basename(metas[-1]).split("_")[0]
    pat = os.path.join(crudos, src["fuente"], clave, f"{rid}_{src['fuente']}_*")
    obs = []
    for f in sorted(x for x in glob.glob(pat) if not x.endswith(".meta.json")):
        mf = f.rsplit(".", 1)[0] + ".meta.json"
        meta = json.load(open(mf, encoding="utf-8")) if os.path.exists(mf) else {}
        if meta.get("estado_http") not in (None, 200):
            continue  # respuestas de error (se reintentó): no son datos
        if f.endswith(".xlsx"):  # planilla del BCRA: se lee con pandas, de forma independiente del actualizador
            archivo, hoja, col = src["id"].split("#")
            t = pd.read_excel(f, sheet_name=hoja, header=None)
            enc = [i for i in range(10) if str(t.iloc[i, 0]).strip().lower().startswith("período")][0]
            j = [str(x).strip() for x in t.iloc[enc]].index(col)
            fechas = pd.to_datetime(t.iloc[enc + 1:, 0], errors="coerce")
            obs += [(str(d)[:10], float(v)) for d, v in zip(fechas, t.iloc[enc + 1:, j]) if pd.notna(d) and pd.notna(v)]
            continue
        txt = open(f, encoding="utf-8").read()
        if not txt.strip():
            continue
        if src["fuente"] in ("indec", "trabajo", "bcraplanilla"):  # se vuelve a leer el archivo completo del INDEC, con pandas y sin el lector del actualizador
            obs += obs_indec(crudos, src["id"], json.loads(txt))
            continue
        if txt.lstrip().startswith(("{", "[")):
            j = json.loads(txt)
        else:  # CSV de FRED (fredgraph): fecha,valor
            filas = [l.split(",") for l in txt.strip().splitlines()[1:]]
            obs += [(a, None if b.strip() in (".", "") else float(b)) for a, b in filas]
            continue
        if src["fuente"] == "datosgob":
            obs += [(r[0], r[1]) for r in j["data"]]
        elif src["fuente"] == "bcra":
            obs += [(x["fecha"], x["valor"]) for x in j["results"][0]["detalle"]]
        elif src["fuente"] == "argdatos":
            obs += [(x["fecha"], x.get("venta", x.get("valor"))) for x in j]
        elif src["fuente"] == "bcracamb":  # cotizaciones del BCRA por moneda: pase (US$ por unidad) o cotización ($ por unidad)
            mon, campo = src["id"].split("#"); cv = "tipoPase" if campo == "pase" else "tipoCotizacion"
            for r in j["results"]:  # misma regla que el actualizador: un día con cotizaciones distintas se descarta
                vs = {d.get(cv) or None for d in r["detalle"] if d.get("codigoMoneda") == mon}
                if vs:
                    obs.append((r["fecha"], vs.pop() if len(vs) == 1 else None))
        elif src["fuente"] == "fred":
            obs += [(x["date"], None if x["value"] in (".", "") else float(x["value"])) for x in j.get("observations", [])]
    s = pd.Series({pd.Timestamp(d): (None if v is None else float(v) * src.get("escala", 1)) for d, v in obs}, dtype="float64").sort_index().dropna()
    return s


def recalcular(cat, s, src, corte):
    """Serie nativa → {período (mes de cierre): valor} con la regla documentada. corte: fecha de la consulta."""
    f = cat.get("f", "M")
    agg = src.get("agregacion") or cat.get("agregacion") or {"stock": "fin", "flujo": "suma"}.get(cat.get("tipo"), "prom")
    agg = {"end_of_period": "fin", "avg": "prom", "sum": "suma"}.get(agg, agg)
    nat = src.get("frecuencia_nativa", cat.get("frecuencia_nativa", "auto"))
    if nat not in ("D", "M", "T") and len(s) > 1:  # "auto": se deduce del espaciado de las fechas
        gap = pd.Series(s.index).diff().dt.days.median()
        nat = "D" if gap <= 7 else "M" if gap <= 45 else "T"
    minc = cat.get("cobertura_minima", 0.75)
    tope = corte.year * 12 + corte.month - 2  # último mes cerrado
    if s.empty:
        return {}
    k = s.index.map(lambda d: per_m(d) - (per_m(d) % 3) + 2 if f == "T" else per_m(d))
    out = {}
    for t, g in s.groupby(k):
        if t > tope:
            continue
        g = g.sort_index()
        val = g.iloc[-1] if agg == "fin" else g.sum() if agg == "suma" else g.mean()
        if nat == "D" or (f == "T" and nat == "M"):
            meses = [t] if f == "M" else [t - 2, t - 1, t]
            esp = sum(habiles(mm) for mm in meses) if nat == "D" else 3
            if len(g) / esp < minc:
                continue
        out[int(t)] = float(val)
    return out


def unir_fuentes(partes, paso, tol):
    """partes: [(nombre, {período: valor})], la principal primero. Devuelve (valores, origen) con la regla documentada:
    las demás fuentes extienden después del último período de la principal y completan sus huecos interiores aislados."""
    nombre0, principal = partes[0]
    rec, origen = dict(principal), dict.fromkeys(principal, nombre0)
    for nombre, extra in partes[1:]:
        if principal:
            lo, hi = min(principal), max(principal)
            huecos = sorted(set(range(lo, hi + 1, paso)) - set(principal))
            for t in huecos:
                a, b = t - paso, t + paso
                if t in rec or t not in extra or not {a, b} <= set(principal) or not {a, b} <= set(extra):
                    continue
                if all(abs(extra[u] - principal[u]) <= tol * max(1.0, abs(principal[u])) for u in (a, b)):
                    rec[t], origen[t] = extra[t], nombre
        u = max(rec) if rec else -1
        for t, v in extra.items():
            if t > u:
                rec[t], origen[t] = v, nombre
    return rec, origen


def auditar(crudos, data_js, rid, series=None, revs=None, ahora=None, catalogo=None, fallidas=None, plan=None, rechazadas=None):
    """Revisión 08, punto 86: separa exactitud (los valores coinciden) de completitud (no falta ningún período que la fuente
    ya tiene). Una omisión al final o un hueco interior sin excepción declarada bloquean; una serie cuya fuente falló queda
    degradada (se conserva la versión previa) y no se certifica."""
    cat = json.load(open(catalogo or os.path.join(HERE, "catalogo_series.json"), encoding="utf-8"))["series"]
    D = leer_data_js(data_js)
    corte = (ahora or dt.datetime.now()).date()
    base = os.path.dirname(os.path.abspath(crudos))
    revs = revs if revs is not None else ([json.loads(l) for l in open(os.path.join(base, "revisiones.jsonl"), encoding="utf-8")] if os.path.exists(os.path.join(base, "revisiones.jsonl")) else [])
    retenidos = {(r["serie"], r["periodo"]) for r in revs if r.get("decision") == "retenido"}
    informe, bloqueo = {}, []
    # Revisión 09, punto 90: el universo esperado sale del plan de la corrida y del catálogo, nunca de lo que ya está publicado.
    # Una serie esperada que falta en data.js sin un retiro autorizado bloquea; los conjuntos tienen que reconciliar.
    fallidas, rechazadas = set(fallidas or []), set(rechazadas or [])
    retiradas = sorted(k for k, c in cat.items() if c.get("retirada"))
    if plan is not None:
        esperadas = [k for k in plan if k not in retiradas]
    elif series is not None:  # las series pedidas más las que fallaron o se rechazaron en la misma corrida
        esperadas = list(series) + sorted(fallidas) + sorted(rechazadas)
    else:
        esperadas = [k for k in cat if k not in retiradas]
    esperadas = list(dict.fromkeys(esperadas))
    if not esperadas:
        bloqueo.append("universo")
        informe["universo"] = {"estado": "universo vacío", "certificada": False, "sin_explicar": [{"motivo": "no hay ninguna serie esperada: catálogo o plan vacío"}]}
    a_verificar = []
    for clave in esperadas:
        if clave not in cat:
            informe[clave] = {"estado": "fuera del catálogo", "certificada": False, "sin_explicar": [{"motivo": "se pidió una serie que no está en el catálogo"}]}
            bloqueo.append(clave); continue
        if clave not in D:
            motivo = ("la fuente falló y no hay una versión previa publicada" if clave in fallidas else "la serie fue rechazada y no hay una versión previa publicada" if clave in rechazadas
                      else "la serie está en el catálogo y en el plan de la corrida pero no aparece en data.js, sin un retiro autorizado")
            informe[clave] = {"estado": "ausente", "certificada": False, "sin_explicar": [{"motivo": motivo}]}
            bloqueo.append(clave); continue
        if clave in fallidas:
            informe[clave] = {"estado": "degradada", "certificada": False, "motivo": "la fuente falló en esta corrida; se conserva la última versión válida, que no se vuelve a certificar"}
            continue
        if clave in rechazadas:
            informe[clave] = {"estado": "rechazada", "certificada": False, "motivo": "la validación rechazó los datos nuevos; se conserva la última versión válida, que no se vuelve a certificar"}
            continue
        a_verificar.append(clave)
    for clave in a_verificar:
        c, p = cat[clave], D[clave]
        f = c.get("f", "M"); paso = 3 if f == "T" else 1
        t0 = int(p["start"][:4]) * 12 + int(p["start"][5:7]) - 1 + (2 if f == "T" else 0)
        pub = {t0 + paso * j: v for j, v in enumerate(p["v"])}
        partes = []
        for src in c["fuentes"]:
            s = obs_de_crudos(crudos, rid, clave, src)
            if not s.empty:
                partes.append((f"{src['fuente']}:{src['id']}", recalcular(c, s, src, corte), s.index.min()))
        if not partes:
            # la serie figura como procesada pero no hay crudos que la respalden: no se puede certificar y bloquea
            informe[clave] = {"estado": "sin crudos en esta corrida", "certificada": False, "sin_explicar": [{"motivo": "serie procesada sin crudos que la respalden"}]}
            bloqueo.append(clave)
            continue
        # contraste de las fuentes de empalme en su superposición con la principal (informativo; el actualizador ya lo exige)
        empalmes = []
        for nombre, extra, _ in partes[1:]:
            com = [t for t in extra if t in partes[0][1]]
            if com:
                mx = max(abs(extra[t] - partes[0][1][t]) / max(1.0, abs(partes[0][1][t])) for t in com)
                empalmes.append({"fuente": nombre, "periodos_superpuestos": len(com), "max_dif_relativa": mx})
        rec, origen = unir_fuentes([(n, x) for n, x, _ in partes], paso, (c.get("empalme") or {}).get("tolerancia", 0.01))
        ini_fuente = min(rec) if rec else None
        fin_fuente = max(rec) if rec else None
        retiros = {k: v for k, v in (c.get("retiros") or {}).items()}
        excep = {k: v for k, v in (c.get("excepciones_completitud") or {}).items()}  # período → motivo, declarado en el catálogo
        excep_usadas = []
        manual = c.get("manual_desde")
        md = int(manual[:4]) * 12 + int(manual[5:7]) - 1 if manual else None
        clases, difs, sinexp = {}, [], []
        for t in sorted(set(pub) | set(rec)):
            a, b = pub.get(t), rec.get(t)
            if a is not None and b is not None:
                d = abs(a - b) / max(1.0, abs(b))
                if d <= TOL:
                    cl = "coincide"
                else:
                    cl = "diferencia"; difs.append({"periodo": lab(t), "publicado": a, "recalculado": b, "dif_relativa": d, "fuente": origen.get(t)})
            elif a is not None:
                if (clave, lab(t)) in retenidos:
                    cl = "retenido por protección de la historia"
                elif md is not None and t >= md and t > fin_fuente:
                    cl = "tramo manual declarado"
                elif ini_fuente is not None and t < ini_fuente:
                    cl = "anterior a la cobertura de la fuente"
                else:
                    cl = "sin explicar"; sinexp.append({"periodo": lab(t), "publicado": a, "recalculado": None})
            elif b is not None:
                if lab(t) in retiros:
                    cl = "retiro oficial"
                elif t0 > t:
                    cl = "anterior al inicio publicado"
                elif lab(t) in excep:
                    cl = "excepción declarada"; excep_usadas.append({"periodo": lab(t), "motivo": excep[lab(t)], "corrida": rid})
                elif t > max(pub):
                    cl = "omitido al final"; sinexp.append({"periodo": lab(t), "publicado": None, "recalculado": b, "motivo": "la fuente ya tiene este período y no se publicó"})
                else:
                    cl = "hueco interior"; sinexp.append({"periodo": lab(t), "publicado": None, "recalculado": b, "motivo": "la fuente tiene el período y lo publicado está vacío"})
            else:
                cl = "faltante en ambos"
            clases[cl] = clases.get(cl, 0) + 1
        excl = sum(clases.get(k, 0) for k in ("anterior al inicio publicado", "anterior a la cobertura de la fuente", "tramo manual declarado", "retiro oficial", "excepción declarada"))
        denominadores = {"esperados": len([t for t in rec if t >= t0]) + sum(1 for t, v in pub.items() if v is not None and t not in rec),
                         "comparados": clases.get("coincide", 0) + clases.get("diferencia", 0), "omitidos": clases.get("omitido al final", 0) + clases.get("hueco interior", 0),
                         "retenidos": clases.get("retenido por protección de la historia", 0), "excluidos": excl, "sin_explicar": len(sinexp) + len(difs)}
        fila = {"estado": "certificada" if not (difs or sinexp) else "bloqueada", "certificada": not (difs or sinexp), "denominadores": denominadores, "empalmes": empalmes, "excepciones": excep_usadas,
                "periodos_publicados": sum(1 for v in pub.values() if v is not None), "periodos_recalculados": len(rec), "clases": clases,
                "max_dif_relativa": max([x["dif_relativa"] for x in difs], default=0.0), "diferencias": difs[:20], "sin_explicar": sinexp[:20],
                "fuentes": [x[0] for x in partes], "desde_fuente": lab(ini_fuente) if ini_fuente is not None else None, "hasta_fuente": lab(fin_fuente) if fin_fuente is not None else None}
        informe[clave] = fila
        if difs or sinexp:
            bloqueo.append(clave)
    tot = {k: sum((v.get("denominadores") or {}).get(k, 0) for v in informe.values()) for k in ("esperados", "comparados", "omitidos", "retenidos", "excluidos", "sin_explicar")}
    grupos = {"certificadas": sorted(k for k in esperadas if informe.get(k, {}).get("certificada")),
              "degradadas": sorted(k for k in esperadas if informe.get(k, {}).get("estado") == "degradada"),
              "rechazadas": sorted(k for k in esperadas if informe.get(k, {}).get("estado") == "rechazada"),
              "ausentes": sorted(k for k in esperadas if informe.get(k, {}).get("estado") == "ausente"),
              "fuera_del_catalogo": sorted(k for k in esperadas if informe.get(k, {}).get("estado") == "fuera del catálogo"),
              "bloqueadas": sorted(k for k in esperadas if informe.get(k, {}).get("estado") in ("bloqueada", "sin crudos en esta corrida"))}
    asignadas = [k for g in grupos.values() for k in g]
    reconcilia = bool(esperadas) and sorted(asignadas) == sorted(esperadas)
    if not reconcilia and "universo" not in bloqueo:
        bloqueo.append("universo")
    universo = {"esperadas": len(esperadas), **{k: len(v) for k, v in grupos.items()}, "retiradas": retiradas, "reconcilia": reconcilia,
                "listas": {k: v for k, v in grupos.items() if k != "certificadas"},
                "origen": "plan de la corrida" if plan is not None else "series pedidas" if series is not None else "catálogo"}
    return {"corrida": rid, "corte": corte.isoformat(), "series": len(informe), "bloqueantes": bloqueo, "detalle": informe, "universo": universo,
            "certificadas": sorted(k for k, v in informe.items() if v.get("certificada")), "degradadas": sorted(k for k, v in informe.items() if v.get("estado") == "degradada"),
            "denominadores": tot, "periodos_comparados": sum(v.get("clases", {}).get("coincide", 0) for v in informe.values())}


if __name__ == "__main__":
    a = sys.argv[1:]
    base, data_js = a[0], a[1]
    rid = a[2] if len(a) > 2 and not a[2].startswith("--") else json.loads(open(os.path.join(base, "registro_actualizaciones.jsonl"), encoding="utf-8").readlines()[-1])["corrida"]
    series = a[a.index("--series") + 1].split(",") if "--series" in a else None
    salida = a[a.index("--salida") + 1] if "--salida" in a else os.path.join(base, "auditoria_historica.json")
    ahora = dt.datetime.fromisoformat(rid[:4] + "-" + rid[4:6] + "-" + rid[6:8] + "T12:00:00") if len(rid) >= 8 and rid[:8].isdigit() else None
    fall = None
    reg = os.path.join(base, "registro_actualizaciones.jsonl")
    if series is None and os.path.exists(reg):  # por defecto, las series de esa corrida: procesadas y fallidas por separado
        L = [json.loads(l) for l in open(reg, encoding="utf-8") if json.loads(l).get("corrida") == rid]
        series = [l["serie"] for l in L if l["resultado"].startswith(("publicada", "sin cambios"))] or None
        fall = [l["serie"] for l in L if l["resultado"].startswith("falla")]
        rech = [l["serie"] for l in L if l["resultado"].startswith("rechazada")]
        plan = [l["serie"] for l in L] or None
    else:
        rech = plan = None
    r = auditar(os.environ.get("ECOARG_CRUDOS", os.path.join(base, "crudos")), data_js, rid, None if plan else series, ahora=ahora, fallidas=fall, plan=plan, rechazadas=rech)
    json.dump(r, open(salida, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    tot = {}
    for v in r["detalle"].values():
        for k, n in v.get("clases", {}).items():
            tot[k] = tot.get(k, 0) + n
    print(f"Corrida {rid}: {r['series']} series ({len(r['certificadas'])} certificadas, {len(r['degradadas'])} degradadas), {r['periodos_comparados']} períodos coinciden. Denominadores: {r['denominadores']}. Clases: {tot}. Bloqueantes: {r['bloqueantes'] or 'ninguna'}.")
    sys.exit(1 if r["bloqueantes"] else 0)
