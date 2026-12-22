"""Lectura directa de los cuadros que publica el INDEC (revisión 16, punto 193).

La API de Series de Tiempo de datos.gob.ar replica las series del INDEC con semanas de atraso. Para las series que el INDEC
publica en archivos estables, el actualizador lee primero el archivo del INDEC y deja la API como respaldo.

Cada fuente del catálogo se escribe {"fuente": "indec", "id": "ARCHIVO#SERIE"}:

- serie_ipc_divisiones.csv#CODIGO#REGION#indice   índice del IPC (dic-2016=100). CODIGO: 0 (nivel general), 01 a 12
  (divisiones), Núcleo, Regulados, Estacional, B (bienes) o S (servicios). REGION: Nacional, GBA, Pampeana, Noreste,
  Noroeste, Cuyo o Patagonia.
- serie_ipc_divisiones.csv#CODIGO#REGION#vm       variación mensual en %, calculada con el índice (más precisa que la columna
  redondeada a un decimal).
- sh_emae_mensual_base2004.xls#original | #desestacionalizada | #tendencia   EMAE, índice 2004=100.
- sh_emae_actividad_base2004.xls#LETRA            EMAE por sector de actividad (serie original), letra de la CLaNAE;
  #impuestos para los impuestos netos de subsidios.
- sh_ipi_manufacturero_AAAA.xls#original | #desestacionalizada | #tendencia   IPI manufacturero, índice 2016=100 (v32).
  El INDEC nombra el archivo con el año en curso: AAAA se reemplaza por el año de la corrida.

- Planillas generales (v32): CARPETA/ARCHIVO#HOJA#COLUMNA#ENCABEZADO. Lee cualquier planilla o CSV con planillas.columnas;
  la columna se identifica por hoja y posición, y el texto del encabezado se verifica en cada corrida (si el INDEC cambia
  el cuadro, la lectura falla y entra el respaldo). CARPETA es economia (por omisión) o sociedad.
  Si el nombre lleva MM_AA (por ejemplo sh_capacidad_MM_AA.xls@3-6-15), se busca en la página del tema 3-6-15 el archivo
  más reciente con ese patrón: el INDEC renombra estos cuadros en cada informe.

Devuelve pares (AAAA-MM-01, valor), el mismo formato que las demás fuentes del actualizador.
"""
import csv, io, json, math, re

URL = "https://www.indec.gob.ar/ftp/cuadros/economia/{archivo}"
URL_CARPETA = "https://www.indec.gob.ar/ftp/cuadros/{archivo}"
NIVEL4 = "https://www.indec.gob.ar/Nivel4/Tema/{tema}"
# v32: páginas de otros organismos donde se publican planillas con el período en el nombre (AAMM = año y mes de dos cifras)
PAGINAS = {"trabajo-registrado": ("https://www.argentina.gob.ar/trabajo/estadisticas/situacion-y-evolucion-del-trabajo-registrado",
                                  "https://www.argentina.gob.ar/sites/default/files/")}


def url(nombre):
    """URL del archivo; sin carpeta se asume economia/ (IPC, EMAE, IPI). Un nombre ya resuelto como URL se usa tal cual."""
    if nombre.startswith("https://"):
        return nombre
    return URL_CARPETA.format(archivo=nombre) if "/" in nombre else URL.format(archivo=nombre)


DESCARGAR = None  # el actualizador asigna su función de descarga (con simulación en las pruebas)
_NOMBRES = {}
MESES = {m: i + 1 for i, m in enumerate(["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
                                          "octubre", "noviembre", "diciembre"])}
REGIONES = {"Nacional", "GBA", "Pampeana", "Noreste", "Noroeste", "Cuyo", "Patagonia"}


class FormatoIndec(Exception):
    pass


def _num(x):
    if x is None:
        return None
    if isinstance(x, (int, float)):
        return float(x) if math.isfinite(x) else None
    s = str(x).strip().replace(".", "").replace(",", ".") if "," in str(x) else str(x).strip()
    if s in ("", "NA", "///", "-", "s", "..."):
        return None
    try:
        v = float(s)
    except ValueError:
        return None
    return v if math.isfinite(v) else None


def leer_ipc(body):
    """{(codigo, region): {AAAA-MM: índice}} desde serie_ipc_divisiones.csv (ISO-8859-1, separador ;)."""
    try:
        t = body.decode("utf-8-sig")
    except UnicodeDecodeError:
        t = body.decode("latin1")
    filas = list(csv.reader(io.StringIO(t), delimiter=";"))
    if not filas:
        raise FormatoIndec("el CSV del IPC está vacío")
    cab = [c.strip() for c in filas[0]]
    faltan = {"Codigo", "Periodo", "Indice_IPC", "Region"} - set(cab)
    if faltan:
        raise FormatoIndec(f"cambio de esquema en el CSV del IPC: faltan las columnas {sorted(faltan)}")
    ic, ip, ii, ir = (cab.index(k) for k in ("Codigo", "Periodo", "Indice_IPC", "Region"))
    out = {}
    for f in filas[1:]:
        if len(f) < len(cab):
            continue
        per = f[ip].strip()
        if not re.fullmatch(r"\d{6}", per):
            continue
        reg = f[ir].strip()
        if reg not in REGIONES:
            raise FormatoIndec(f"región desconocida en el CSV del IPC: {reg!r}")
        v = _num(f[ii])
        if v is not None:
            out.setdefault((f[ic].strip(), reg), {})[per[:4] + "-" + per[4:]] = v
    if ("0", "Nacional") not in out:
        raise FormatoIndec("el CSV del IPC no trae el nivel general nacional")
    return out


def _filas_mensuales(t, col_valores):
    """Recorre una planilla del EMAE: el año aparece solo en enero (columna 0) y el mes en la columna 1."""
    out, anio = {}, None
    for i in range(len(t)):
        a, m = t.iat[i, 0], t.iat[i, 1]
        if isinstance(a, (int, float)) and a == a and 1990 < float(a) < 2100:
            anio = int(a)
        elif isinstance(a, str) and re.fullmatch(r"\s*(19|20)\d\d\s*(\(\*+\)|\*+)?\s*", a):  # v32: el IPI marca los años provisorios con «2025*»
            anio = int(re.search(r"\d{4}", a).group())
        mes = MESES.get(str(m).strip().lower().rstrip("*").strip()) if isinstance(m, str) else None
        if anio and mes:
            per = f"{anio}-{mes:02d}"
            for k, j in col_valores.items():
                v = _num(t.iat[i, j])
                if v is not None:
                    out.setdefault(k, {})[per] = v
    return out


def leer_emae(body):
    import pandas as pd
    t = pd.read_excel(io.BytesIO(body), sheet_name=0, header=None)
    enc = next((i for i in range(min(10, len(t))) if str(t.iat[i, 0]).strip().lower().startswith("período")), None)
    if enc is None:
        raise FormatoIndec("cambio de esquema en la planilla del EMAE: no se encuentra la fila «Período»")
    cab = [str(x).lower() for x in t.iloc[enc]]
    col = {}
    for j, c in enumerate(cab):
        if "índice" in c and "original" in c:
            col["original"] = j
        elif "índice" in c and "desestacionalizada" in c:
            col["desestacionalizada"] = j
        elif "índice" in c and "tendencia" in c:
            col["tendencia"] = j
    if set(col) != {"original", "desestacionalizada", "tendencia"}:
        raise FormatoIndec(f"cambio de esquema en la planilla del EMAE: columnas encontradas {sorted(col)}")
    return _filas_mensuales(t.iloc[enc + 1:].reset_index(drop=True), col)


def leer_emae_actividad(body):
    import pandas as pd
    t = pd.read_excel(io.BytesIO(body), sheet_name=0, header=None)
    enc = next((i for i in range(min(10, len(t))) if str(t.iat[i, 0]).strip().lower().startswith("período")), None)
    if enc is None:
        raise FormatoIndec("cambio de esquema en la planilla del EMAE por sector: no se encuentra la fila «Período»")
    col = {}
    for j, c in enumerate(t.iloc[enc]):
        m = re.match(r"\s*([A-Z])\s*-", str(c))
        if m:
            col[m.group(1)] = j
        elif str(c).strip().lower().startswith("impuestos netos de subsidios"):
            col["impuestos"] = j
    if len(col) < 10:
        raise FormatoIndec(f"cambio de esquema en la planilla del EMAE por sector: solo {len(col)} sectores")
    return _filas_mensuales(t.iloc[enc + 1:].reset_index(drop=True), col)


def leer_ipi(body):
    """v32: IPI manufacturero (Cuadro 1). El año va en la columna 1 (solo en enero, a veces con asterisco) y el mes en la 2;
    los niveles de la serie original, la desestacionalizada y la tendencia-ciclo se ubican por sus títulos."""
    import pandas as pd
    hojas = pd.ExcelFile(io.BytesIO(body), engine="xlrd").sheet_names
    if "Cuadro 1" not in hojas:
        raise FormatoIndec("cambio de esquema en la planilla del IPI: no hay «Cuadro 1»")
    t = pd.read_excel(io.BytesIO(body), sheet_name="Cuadro 1", header=None, engine="xlrd")
    if "ipi manufacturero nivel general" not in str(t.iat[0, 0]).lower():
        raise FormatoIndec("cambio de esquema en la planilla del IPI: el Cuadro 1 no es el nivel general")
    enc = next((i for i in range(min(12, len(t))) if str(t.iat[i, 0]).strip().lower().startswith("período")), None)
    if enc is None:
        raise FormatoIndec("cambio de esquema en la planilla del IPI: no se encuentra la fila «Período»")
    col = {}
    for j in range(t.shape[1]):
        c = str(t.iat[enc, j]).lower()
        for k, palabra in (("original", "serie original"), ("desestacionalizada", "desestacionalizada"), ("tendencia", "tendencia")):
            if palabra in c and "índice" in str(t.iat[enc + 3, j]).lower():
                col[k] = j
    if set(col) != {"original", "desestacionalizada", "tendencia"}:
        raise FormatoIndec(f"cambio de esquema en la planilla del IPI: columnas encontradas {sorted(col)}")
    cuerpo = t.iloc[enc + 1:, 1:].reset_index(drop=True)  # año en la columna 0 y mes en la 1, como en el EMAE
    cuerpo.columns = range(cuerpo.shape[1])
    return _filas_mensuales(cuerpo, {k: j - 1 for k, j in col.items()})


def nombre_real(archivo, hoy=None):
    """sh_ipi_manufacturero_AAAA.xls → nombre con el año en curso (ECOARG_HOY en las pruebas).
    sh_capacidad_MM_AA.xls@3-6-15 → el archivo más reciente de ese patrón en la página del tema. Sin carpeta: economia/."""
    if "AAMM" in archivo and "@" in archivo:
        if archivo in _NOMBRES:
            return _NOMBRES[archivo]
        nombre, _, pagina = archivo.partition("@")
        if pagina not in PAGINAS or DESCARGAR is None:
            raise FormatoIndec(f"{archivo}: página desconocida o sin función de descarga")
        html = (DESCARGAR(PAGINAS[pagina][0]) or b"").decode("utf-8", "replace")
        patron = re.escape(nombre).replace("AAMM", r"(\d{2})(\d{2})")
        hall = sorted({(int(y), int(m)) for y, m in re.findall(patron, html) if 1 <= int(m) <= 12})
        if not hall:
            raise FormatoIndec(f"{archivo}: la página no lista un archivo con ese nombre")
        y, m = hall[-1]
        _NOMBRES[archivo] = PAGINAS[pagina][1] + nombre.replace("AAMM", f"{y:02d}{m:02d}")
        return _NOMBRES[archivo]
    if "TT_AAAA" in archivo:  # trimestre en números romanos y año: cin_II_2026.xls (cuentas internacionales)
        if archivo in _NOMBRES:
            return _NOMBRES[archivo]
        base, _, tema = archivo.partition("@")
        if not tema or DESCARGAR is None:
            raise FormatoIndec(f"{archivo}: falta el tema del INDEC o la función de descarga para resolver el nombre")
        html = (DESCARGAR(NIVEL4.format(tema=tema.replace("-", "/"))) or b"").decode("utf-8", "replace")
        carpeta, _, nombre = base.rpartition("/")
        patron = re.escape(nombre).replace("TT_AAAA", r"(IV|I{1,3})_(\d{4})")
        rom = {"I": 1, "II": 2, "III": 3, "IV": 4}
        hall = sorted({(int(y), rom[t]) for t, y in re.findall(patron, html)})
        if not hall:
            raise FormatoIndec(f"{archivo}: la página del tema {tema} no lista un archivo con ese nombre")
        y, t = hall[-1]
        _NOMBRES[archivo] = (carpeta + "/" if carpeta else "") + nombre.replace("TT_AAAA", f"{['I', 'II', 'III', 'IV'][t - 1]}_{y}")
        return _NOMBRES[archivo]
    if "DD_MM_AA" in archivo:  # v33: informes con fecha completa (intercambio comercial: ica_cuadros_18_12_26.xls)
        if archivo in _NOMBRES:
            return _NOMBRES[archivo]
        base, _, tema = archivo.partition("@")
        if not tema or DESCARGAR is None:
            raise FormatoIndec(f"{archivo}: falta el tema del INDEC o la función de descarga para resolver el nombre")
        html = (DESCARGAR(NIVEL4.format(tema=tema.replace("-", "/"))) or b"").decode("utf-8", "replace")
        carpeta, _, nombre = base.rpartition("/")
        patron = re.escape(nombre).replace("DD_MM_AA", r"(\d{2})_(\d{2})_(\d{2})")
        hall = sorted({(int(y), int(m), int(d)) for d, m, y in re.findall(patron, html) if 1 <= int(m) <= 12 and 1 <= int(d) <= 31})
        if not hall:
            raise FormatoIndec(f"{archivo}: la página del tema {tema} no lista un archivo con ese nombre")
        y, m, d = hall[-1]
        _NOMBRES[archivo] = (carpeta + "/" if carpeta else "") + nombre.replace("DD_MM_AA", f"{d:02d}_{m:02d}_{y:02d}")
        return _NOMBRES[archivo]
    if "MM_AA" in archivo:
        if archivo in _NOMBRES:
            return _NOMBRES[archivo]
        base, _, tema = archivo.partition("@")
        if not tema or DESCARGAR is None:
            raise FormatoIndec(f"{archivo}: falta el tema del INDEC o la función de descarga para resolver el nombre")
        html = (DESCARGAR(NIVEL4.format(tema=tema.replace("-", "/"))) or b"").decode("utf-8", "replace")
        carpeta, _, nombre = base.rpartition("/")
        patron = re.escape(nombre).replace("MM_AA", r"(\d{2})_(\d{2})")
        hall = sorted({(int(y), int(m)) for m, y in re.findall(patron, html)})
        if not hall:
            raise FormatoIndec(f"{archivo}: la página del tema {tema} no lista un archivo con ese nombre")
        y, m = hall[-1]
        _NOMBRES[archivo] = (carpeta + "/" if carpeta else "") + nombre.replace("MM_AA", f"{m:02d}_{y:02d}")
        return _NOMBRES[archivo]
    if "AAAA" not in archivo:
        return archivo
    import datetime as _dt, os as _os
    anio = (hoy or _os.environ.get("ECOARG_HOY") or _dt.date.today().isoformat())[:4]
    return archivo.replace("AAAA", anio)


def _general(archivo):
    import planillas as P
    return lambda body: {"__columnas__": P.columnas(body, archivo)}


REM_HISTORICO = "relevamiento-expectativas-mercado-historico.xlsx"


def leer_rem_completo(body):
    """v33: histórico del REM del BCRA. Además de las columnas (lector general) arma la tabla larga de la hoja «Base de Datos
    Completa»: (variable, referencia, horizonte) → {mes de la encuesta: mediana}. El horizonte es «hK» (K meses después del mes
    de la encuesta) o el período fijo del pronóstico (por ejemplo, un año)."""
    import io, datetime as _dt
    import planillas as P
    import openpyxl
    tabla = {"__columnas__": P.columnas(body, REM_HISTORICO), "__rem__": {}}
    wb = openpyxl.load_workbook(io.BytesIO(body), read_only=True, data_only=True)
    if "Base de Datos Completa" not in wb.sheetnames:
        raise FormatoIndec("el histórico del REM ya no trae la hoja «Base de Datos Completa»")
    filas = wb["Base de Datos Completa"].iter_rows(values_only=True)
    enc = None
    for fila in filas:
        if fila and fila[0] == "Fecha de pronóstico":
            enc = [str(x or "").strip() for x in fila]; break
    if not enc or enc[1:5] != ["Variable", "Referencia", "Período", "Mediana"]:
        raise FormatoIndec("cambió el encabezado de «Base de Datos Completa» del REM")
    rem = tabla["__rem__"]
    for fp, var, ref, per, med, *_ in filas:
        if not isinstance(fp, _dt.datetime) or not isinstance(med, (int, float)):
            continue
        mes = f"{fp.year:04d}-{fp.month:02d}"
        h = f"h{(per.year - fp.year) * 12 + per.month - fp.month}" if isinstance(per, _dt.datetime) else str(per)
        rem.setdefault((str(var).strip(), str(ref).strip(), h), {})[mes] = float(med)
    return tabla


def _lector(archivo, general=False):
    archivo = archivo.rsplit("/", 1)[-1]
    if archivo == REM_HISTORICO:
        return leer_rem_completo
    if general:
        return _general(archivo)
    if archivo in LECTORES:
        return LECTORES[archivo]
    if re.fullmatch(r"sh_ipi_manufacturero_(\d{4}|AAAA)\.xls", archivo):
        return leer_ipi
    return None


def leer_pib_historico(body):
    """v33: PIB empalmado 1980–2005 del INDEC (bases 1986 y 1993, edición cerrada). Solo se acepta el archivo cuya huella
    registró la ficha oficial (herramientas/cuentas_nacionales/archivo.json); lo lee cuentas_nacionales, que además exige
    que los trimestres promedien el total anual."""
    import hashlib, os
    import xlrd
    import cuentas_nacionales as cn
    ficha = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "herramientas", "cuentas_nacionales", "archivo.json"), encoding="utf-8"))["archivos"][cn.ARCHIVO]
    if len(body) != ficha["bytes"] or hashlib.sha256(body).hexdigest() != ficha["sha256"]:
        raise FormatoIndec("el archivo histórico del PIB (1980–2005) no coincide con la huella de su ficha oficial")
    trim, anual = cn.leer_historico(xlrd.open_workbook(file_contents=body))
    return {"__cn__": {"trim": trim, "anual": anual}}


LECTORES = {"pbi_80-05_cuadro1.xls": leer_pib_historico, "serie_ipc_divisiones.csv": leer_ipc, "sh_emae_mensual_base2004.xls": leer_emae, "sh_emae_actividad_base2004.xls": leer_emae_actividad}


def leer_archivo(archivo, body, general=False):
    """general=True: lectura con planillas.columnas (identificadores CARPETA/ARCHIVO#HOJA#COLUMNA#ENCABEZADO)."""
    lector = _lector(archivo, general)
    if lector is None:
        raise FormatoIndec(f"archivo del INDEC sin lector: {archivo}")
    if archivo.endswith(".xls") and not body.startswith(b"\xd0\xcf\x11\xe0"):
        raise FormatoIndec(f"cambio de formato: {archivo} no es una planilla xls")
    return lector(body)


def es_general(id_):
    """CARPETA/ARCHIVO#HOJA#COLUMNA#ENCABEZADO (la columna es un número; el IPC usa #CODIGO#REGION#indice)."""
    p = id_.split("#")
    return len(p) == 4 and p[2].isdigit() and not p[0].startswith("serie_ipc_divisiones")


def pares(id_, tabla):
    """Pares (AAAA-MM-01, valor) de una serie a partir de la tabla leída del archivo."""
    partes = id_.split("#")
    archivo = partes[0]
    if "__cn__" in tabla:  # v33: PIB histórico 1980–2005 (#trim o #anual)
        if len(partes) != 2 or partes[1] not in tabla["__cn__"]:
            raise FormatoIndec(f"identificador del PIB histórico mal formado: {id_}")
        return [(d[:7] + "-01", v) for d, v in tabla["__cn__"][partes[1]]]
    if "__rem__" in tabla and len(partes) == 5 and partes[1] == "Base de Datos Completa|rem":  # v33: REM, tabla larga
        s = tabla["__rem__"].get((partes[2], partes[3], partes[4]))
        if not s:
            raise FormatoIndec(f"el histórico del REM no trae {partes[2]} · {partes[3]} · {partes[4]}")
        return [(p + "-01", s[p]) for p in sorted(s)]
    if "__columnas__" in tabla:
        import planillas as P
        if len(partes) != 4 or not partes[2].isdigit():
            raise FormatoIndec(f"identificador de planilla mal formado: {id_}")
        for c in tabla["__columnas__"]:
            if c["hoja"] == partes[1] and c["col"] == int(partes[2]):
                if partes[3] and P.norm(partes[3]) not in c["encabezado"]:
                    raise FormatoIndec(f"{archivo}: la columna {partes[2]} de «{partes[1]}» ya no dice «{partes[3]}»")
                return [(p + "-01", c["serie"][p]) for p in sorted(c["serie"])]
        raise FormatoIndec(f"{archivo}: no se encontró la columna {partes[2]} de «{partes[1]}»")
    if archivo == "serie_ipc_divisiones.csv":
        if len(partes) != 4 or partes[3] not in ("indice", "vm"):
            raise FormatoIndec(f"identificador del IPC mal formado: {id_}")
        s = tabla.get((partes[1], partes[2]))
        if not s:
            raise FormatoIndec(f"el CSV del IPC no trae la serie {partes[1]} de {partes[2]}")
        per = sorted(s)
        if partes[3] == "indice":
            return [(p + "-01", s[p]) for p in per]
        out = []
        for a, b in zip(per, per[1:]):
            ya, ma = map(int, a.split("-")); yb, mb = map(int, b.split("-"))
            if yb * 12 + mb - (ya * 12 + ma) == 1 and s[a]:
                out.append((b + "-01", (s[b] / s[a] - 1) * 100))
        return out
    if len(partes) != 2 or partes[1] not in tabla:
        raise FormatoIndec(f"la planilla {archivo} no trae la serie {partes[-1]}")
    s = tabla[partes[1]]
    return [(p + "-01", s[p]) for p in sorted(s)]
