"""Lector general de planillas de organismos (v32) y emparejador con las series publicadas.

columnas(body, nombre) → lista de columnas con fechas: {"hoja", "col", "encabezado", "frecuencia", "serie": {AAAA-MM: valor}}
  Reconoce la fecha de cada fila en las formas habituales del INDEC y de otros organismos:
  celda fecha; "ene-17" / "enero 2017"; año en una columna y mes (nombre o número) en otra; "1º trimestre 2004",
  "I trim. 2004", año y trimestre en columnas separadas; y años sueltos para series anuales. Las filas de variación,
  notas o totales sin fecha se ignoran. Los trimestres viven en el primer mes del trimestre (convención de la plataforma).
extraer(body, nombre, hoja, col, encabezado) → serie de una columna, verificando que el encabezado siga diciendo lo mismo.
"""
import datetime as dt, io, re, unicodedata
import pandas as pd

MESES = {m: i + 1 for i, m in enumerate(["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"])}
MESES.update({"set": 9, "sept": 9})
ROMANOS = {"i": 1, "ii": 2, "iii": 3, "iv": 4}


class FormatoPlanilla(Exception):
    pass


def norm(s):
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s).strip()


def _html(body):
    """Tablas de una página HTML, con su fila de títulos como primera fila (la misma grilla que una planilla)."""
    texto = body.decode("utf-8", "replace")
    out = {}
    for i, t in enumerate(pd.read_html(io.StringIO(texto))):
        enc = [" | ".join(str(x) for x in c) if isinstance(c, tuple) else str(c) for c in t.columns]
        out[f"html_{i}"] = pd.DataFrame([enc] + t.astype(object).values.tolist())
    return out


def es_html(body):
    cabeza = body[:2000].lstrip().lower()
    return cabeza.startswith((b"<!doctype html", b"<html")) or b"<table" in body[:200000].lower() and not body.startswith(b"PK")


def hojas(body, nombre):
    n = nombre.lower()
    if n.endswith((".html", ".htm")) or es_html(body):
        return _html(body)
    if n.endswith(".csv"):
        for enc in ("utf-8-sig", "latin1"):
            for sep in (";", ","):
                try:
                    d = pd.read_csv(io.BytesIO(body), sep=sep, header=None, dtype=str, encoding=enc)
                    if d.shape[1] > 1:
                        return {"csv": d}
                except Exception:  # noqa: BLE001
                    continue
        raise FormatoPlanilla("CSV ilegible")
    motor = "xlrd" if n.endswith(".xls") else "openpyxl"
    x = pd.ExcelFile(io.BytesIO(body), engine=motor)
    return {h: pd.read_excel(x, h, header=None) for h in x.sheet_names}


def _anio(v):
    if v is None or isinstance(v, (pd.Timestamp, dt.datetime, dt.date)) or (isinstance(v, float) and pd.isna(v)):
        return None
    try:
        f = float(str(v).replace("*", "").strip())
    except ValueError:
        m = re.fullmatch(r"(?:ano |anio )?(\d{4})\s*\(?[a-z0-9*]*\)?\.?\*?", norm(v))
        return int(m.group(1)) if m else None
    return int(f) if f == int(f) and 1900 <= f <= 2100 else None


def _mes(v):
    if isinstance(v, (int, float)) and not pd.isna(v) and float(v).is_integer() and 1 <= v <= 12:
        return int(v)
    t = norm(v).rstrip(".*")
    for k, i in MESES.items():
        if t.startswith(k) and len(t) <= 12:
            return i
    return None


def _trim(v):
    t = norm(v)
    m = re.search(r"\b([1-4])\s*(?:o|°|º|er|do|to)?\s*trim", t) or re.search(r"\b(i{1,3}|iv)\s*trim", t) or re.fullmatch(r"t?([1-4])\s*(?:\(\d{1,2}\)|\*{1,3})?", t)  # «3°(1)», «3° (3)», «3°*»: trimestre con llamada a nota
    if not m:
        return None
    g = m.group(1)
    return ROMANOS.get(g, None) or int(g)


def _fecha_celda(v):
    """Fecha completa en una sola celda; devuelve (AAAA-MM, frecuencia) o None."""
    if isinstance(v, (pd.Timestamp, dt.datetime, dt.date)) and not pd.isna(v):
        return f"{v.year}-{v.month:02d}", "M"
    if isinstance(v, (int, float)) or v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    t = norm(v)
    m = re.fullmatch(r"(\d{4})-(\d{2})(?:-\d{2})?(?: 00:00:00)?", t)
    if m:
        return f"{m.group(1)}-{m.group(2)}", "M"
    m = re.fullmatch(r"(\d{4})\s*t([1-4])\*?", t)  # 2006T1
    if m:
        return f"{m.group(1)}-{3 * int(m.group(2)) - 2:02d}", "T"
    m = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})(?: 00:00(?::00)?)?", t)  # d/m/aaaa
    if m and 1 <= int(m.group(2)) <= 12:
        return f"{m.group(3)}-{int(m.group(2)):02d}", "M"
    m = re.fullmatch(r"([a-z]{3,10})\.?[-/ ](?:de )?(\d{2}|\d{4})\*?", t)
    if m and _mes(m.group(1)):
        y = int(m.group(2)); y += 2000 if y < 100 else 0
        return f"{y}-{_mes(m.group(1)):02d}", "M"
    m = re.search(r"(\d{4})", t)
    q = _trim(t)
    if m and q and "trim" in t:
        return f"{m.group(1)}-{3 * q - 2:02d}", "T"
    return None


def _num(v):
    if v is None or isinstance(v, (pd.Timestamp, dt.datetime, dt.date)):
        return None
    if isinstance(v, (int, float)):
        return None if pd.isna(v) else float(v)
    t = str(v).strip().replace("\u2212", "-").replace("$", "").replace("\xa0", " ").strip()
    if not t or t in ("-", "///", "s/d", "...", "x"):
        return None
    t = t.replace(".", "").replace(",", ".") if re.fullmatch(r"-?[\d.]+,\d+", t) else t
    try:
        return float(t)
    except ValueError:
        return None


def _fechas_hoja(d):
    """Para cada fila, (AAAA-MM, frecuencia) o None, y la cantidad de columnas usadas por la fecha."""
    n, best = len(d), None
    # 1) una columna con fechas completas
    for c in range(min(6, d.shape[1])):
        f = [_fecha_celda(d.iat[i, c]) for i in range(n)]
        k = sum(1 for x in f if x)
        if k >= 4 and (best is None or k > best[0]):
            best = (k, f, c + 1)
    # 2) año y mes / año y trimestre en columnas contiguas (el año puede figurar solo en la primera fila del año).
    #    Un mes numérico solo cuenta si continúa la secuencia (evita confundir valores chicos con meses).
    for c, sep in [(c, sep) for c in range(min(6, d.shape[1] - 1)) for sep in (1, 2) if c + sep < d.shape[1]]:
        f, anio, k, prev = [], None, 0, None
        for i in range(n):
            a = _anio(d.iat[i, c]); anio = a or anio
            celda = d.iat[i, c + sep]
            m = _mes(celda) if isinstance(celda, str) else None
            if m is None and isinstance(celda, (int, float)) and not pd.isna(celda) and float(celda).is_integer() and 1 <= celda <= 12 and (a or (prev and prev[1] == "M" and int(celda) == prev[0] % 12 + 1)):
                m = int(celda)
            q = _trim(celda) if isinstance(celda, str) else None
            if anio and m:
                f.append((f"{anio}-{m:02d}", "M")); k += 1; prev = (m, "M")
            elif anio and q:
                f.append((f"{anio}-{3 * q - 2:02d}", "T")); k += 1; prev = (q, "T")
            else:
                f.append(None)
        if k >= 4 and (best is None or k > best[0]):
            best = (k, f, c + sep + 1)
    # 2b) año en una fila y los meses (o trimestres) debajo, en la misma columna
    for c in range(min(3, d.shape[1])):
        f, anio, k = [], None, 0
        for i in range(n):
            v = d.iat[i, c]; a = _anio(v)
            if a:
                anio = a; f.append(None); continue
            m = _mes(v) if isinstance(v, str) else None
            q = _trim(v) if isinstance(v, str) and m is None else None
            if anio and m:
                f.append((f"{anio}-{m:02d}", "M")); k += 1
            elif anio and q:
                f.append((f"{anio}-{3 * q - 2:02d}", "T")); k += 1
            else:
                f.append(None)
        if k >= 4 and (best is None or k > best[0]):
            best = (k, f, c + 1)
    # 3) años sueltos (series anuales)
    if best is None:
        for c in range(min(3, d.shape[1])):
            f = [(f"{_anio(d.iat[i, c])}-01", "A") if _anio(d.iat[i, c]) else None for i in range(n)]
            k = sum(1 for x in f if x)
            if k >= 4:
                best = (k, f, c + 1); break
    return best


def columnas(body, nombre):
    """Columnas con fechas de cada hoja. Si las fechas van en una fila (cuadro transpuesto), la hoja se registra como
    «HOJA|t» y cada serie es una fila del cuadro original."""
    out = []
    for h0, d0 in hojas(body, nombre).items():
        if d0.empty:
            continue
        r = _fechas_hoja(d0) if d0.shape[0] >= 5 else None
        h, d = h0, d0
        if not r and d0.shape[1] >= 5:
            d = d0.T.reset_index(drop=True); d.columns = range(d.shape[1]); h = h0 + "|t"
            r = _fechas_hoja(d)
        if not r:
            continue
        _, f, c0 = r
        filas = [i for i, x in enumerate(f) if x]
        frec = max({x[1] for x in f if x}, key=lambda z: sum(1 for x in f if x and x[1] == z))
        primera = filas[0]
        for c in range(c0, d.shape[1]):
            s = {}
            for i in filas:
                if f[i][1] != frec:
                    continue
                v = _num(d.iat[i, c])
                if v is not None:
                    s[f[i][0]] = v
            if len(s) < 4:
                continue
            enc = " | ".join(norm(d.iat[i, c]) for i in range(max(0, primera - 10), primera) if isinstance(d.iat[i, c], str) and norm(d.iat[i, c]))
            out.append({"hoja": h, "col": c, "encabezado": enc, "frecuencia": frec, "serie": s})
    return out


def extraer(body, nombre, hoja, col, encabezado=None):
    for c in columnas(body, nombre):
        if c["hoja"] == hoja and c["col"] == col:
            if encabezado and norm(encabezado) not in c["encabezado"]:
                raise FormatoPlanilla(f"{nombre}: la columna {col} de «{hoja}» ya no dice «{encabezado}» (dice «{c['encabezado'][:80]}»)")
            return c["serie"]
    raise FormatoPlanilla(f"{nombre}: no se encontró la columna {col} de «{hoja}»")


def emparejar(cols, actuales, minimo=6, tol=0.005, excepciones=0, provisorios=0, tol_provisorios=0.03):
    """{clave: (AAAA-MM→valor)} actuales → {clave: mejor columna} si coincide en ≥ minimo períodos con error relativo máximo ≤ tol.
    excepciones: cantidad de períodos sueltos que pueden diferir más (revisiones puntuales), solo con 50 o más períodos comunes;
    se informan en «excepciones» para que la decisión quede a la vista.
    provisorios: los últimos N períodos publicados pueden diferir hasta tol_provisorios (datos provisorios que el organismo
    revisa); se informan en «revisados»."""
    res = {}
    for k, s in actuales.items():
        mejor = None
        for c in cols:
            comunes = [p for p in s if p in c["serie"] and s[p]]
            if len(comunes) < minimo:
                continue
            ultimos = set(sorted(s)[-provisorios:]) if provisorios else set()
            errs = sorted(((abs(c["serie"][p] / s[p] - 1), p) for p in comunes), reverse=True)
            revisados = [p for e, p in errs if e > tol and p in ultimos and e <= tol_provisorios]
            errs = [(e, p) for e, p in errs if p not in revisados]
            fuera = [p for e, p in errs if e > tol]
            if len(fuera) > (excepciones if len(comunes) >= 50 else 0):
                continue
            err = max([e for e, p in errs if p not in fuera] or [0])
            if mejor is None or (len(comunes) - len(fuera), -err) > (mejor[1] - len(mejor[3]), -mejor[2]):
                mejor = (c, len(comunes), err, fuera, revisados)
        if mejor:
            c, n, e, fuera, revisados = mejor
            ultimo = max(c["serie"]); res[k] = {"hoja": c["hoja"], "col": c["col"], "encabezado": c["encabezado"], "comunes": n, "error": e,
                                                "ultimo_fuente": ultimo, "ultimo_actual": max(s), "primero_fuente": min(c["serie"]), "excepciones": fuera, "revisados": revisados}
    return res
