"""Deuda de la Administración Central desde la planilla trimestral de la Secretaría de Finanzas (v34, Etapa 2).

Fuente: https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda (planilla «deuda_publica_DD-MM-AAAA.xlsx»).
Se toman tres cuadros:
  · A.3.6  Perfil anual de vencimientos de capital e interés de la deuda en situación de pago normal (miles de US$);
  · A.4.7  Indicadores de sostenibilidad (deuda, intereses y servicios en % del PIB y otros cocientes, anuales y trimestrales);
  · A.2.1  Saldos trimestrales de la deuda bruta (miles de US$).
La página se lee una vez por corrida y se baja solo la planilla más reciente. Si algo falla se conserva el último archivo válido
(deuda.js) y el código de salida lo informa: 0 actualizado o sin cambios, 1 se conserva el anterior, 2 sin dato válido.

Uso: python deuda_publica.py [--archivo planilla.xlsx] [--salida deuda.js]
"""
import datetime as dt, io, json, os, re, sys
from urllib.parse import urljoin
from urllib.request import Request, urlopen

HERE = os.path.dirname(os.path.abspath(__file__))
PAGINA = "https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda"
SALIDA = os.path.join(HERE, "deuda.js")
UA = {"User-Agent": "EconomiaArgentina/1.0 (actualizacion de datos publicos)"}


def _num(x):
    return float(x) if isinstance(x, (int, float)) and not isinstance(x, bool) else None


def _filas(ws):
    return [list(r) for r in ws.iter_rows(values_only=True)]


def _txt(x):
    return re.sub(r"\s+", " ", str(x or "")).strip()


def perfil_anual(ws):
    """A.3.6: totales de capital e interés por año (miles de US$ → millones). Devuelve {'anios', 'capital', 'interes', 'tc'}."""
    F = _filas(ws); tc = None; cab = None
    for r in F:
        for x in r:
            m = re.search(r"Tipo de cambio\s+(\d{2}/\d{2}/\d{4})", _txt(x))
            if m: tc = m.group(1)
        if cab is None and any(_txt(x).upper().startswith("TIPO DE ACREEDOR") for x in r):
            cab = r
    if not cab:
        raise ValueError("A.3.6: no se encontró la fila de encabezado")
    cols = [(j, _txt(x)) for j, x in enumerate(cab) if re.fullmatch(r"\d{4}(/\d{4})?", _txt(x).replace(".0", ""))]
    if len(cols) < 5:
        raise ValueError("A.3.6: menos de 5 años en el encabezado")
    # el bloque TOTAL: la fila «TOTAL» y las siguientes «CAPITAL» e «INTERÉS»
    i0 = next((i for i, r in enumerate(F) if any(_txt(x).upper() == "TOTAL" for x in r[:3])), None)
    if i0 is None:
        raise ValueError("A.3.6: no se encontró la fila TOTAL")
    cap = intr = None
    for r in F[i0 + 1:i0 + 6]:
        et = next((_txt(x).upper() for x in r[:3] if _txt(x)), "")
        if et.startswith("CAPITAL"): cap = r
        elif et.startswith("INTER"): intr = r
    if not cap or not intr:
        raise ValueError("A.3.6: faltan las filas de capital o interés del total")
    anios = [t.replace(".0", "") for _, t in cols]
    capital = [round(_num(cap[j]) / 1000, 1) if _num(cap[j]) is not None else None for j, _ in cols]
    interes = [round(_num(intr[j]) / 1000, 1) if _num(intr[j]) is not None else None for j, _ in cols]
    if sum(1 for v in capital if v) < 5:
        raise ValueError("A.3.6: capital vacío")
    return {"anios": anios, "capital": capital, "interes": interes, "tc": tc}


INDICADORES = [  # (clave, grupo, comienzo del rótulo)
    ("deuda_pib", "Como % del PIB", "Deuda Bruta de la Administración Central (Excluida"),
    ("deuda_pib_total", "Como % del PIB", "Deuda Bruta de la Administración Central"),
    ("externa_pib", "Como % del PIB", "Deuda Externa de la Administración Central"),
    ("intereses_pib", "Como % del PIB", "Intereses Totales Pagados"),
    ("servicios_pib", "Como % del PIB", "Servicios Totales Pagados"),
    ("me_deuda", "Como % Deuda Bruta", "Deuda en Moneda Extranjera"),
    ("cer_deuda", "Como % Deuda Bruta", "Deuda Ajustable por CER"),
    ("vida_promedio", "Como % Deuda Bruta", "Vida Promedio de la Deuda Bruta"),
    ("intereses_recursos", "Como % de los Recursos Tributarios", "Intereses Totales Pagados"),
]


def sostenibilidad(ws):
    """A.4.7: cada indicador como lista alineada con los períodos del encabezado (años y trimestres del año en curso)."""
    F = _filas(ws)
    ic = next((i for i, r in enumerate(F) if r and _txt(next((x for x in r if x is not None), "")).upper().startswith("INDICADORES")
               and sum(1 for x in r if re.match(r"^\d{4}\b", _txt(x))) >= 5), None)
    if ic is None:
        raise ValueError("A.4.7: no se encontró el encabezado")
    cab = F[ic]; cols = []
    for j, x in enumerate(cab):
        t = _txt(x).replace(".0", "")
        m = re.match(r"^(\d{4})\b", t); mt = re.match(r"^(\d)\w*\.?\s*Trim\.?\s*(\d{4})", t, re.I)
        if mt: cols.append((j, mt.group(2) + "T" + mt.group(1)))
        elif m: cols.append((j, m.group(1)))
    out, grupo = {"periodos": [p for _, p in cols]}, ""
    usadas = set()
    for r in F[ic + 1:]:
        textos = [(_j, _txt(x)) for _j, x in enumerate(r[:4]) if isinstance(x, str) and _txt(x)]
        if not textos: continue
        if len(textos) >= 2 and textos[0][1].lower().startswith("como %"): grupo = textos[0][1]; rot = textos[1][1]
        else: rot = textos[-1][1]
        if textos[0][1].lower().startswith("como %") and len(textos) == 1: grupo = textos[0][1]; continue
        for clave, g, ini in INDICADORES:
            if clave in usadas or not grupo.lower().startswith(g.lower()) or not rot.lower().startswith(ini.lower()): continue
            if clave == "deuda_pib_total" and "excluida" in rot.lower(): continue
            vals = []
            for j, _ in cols:
                v = _num(r[j]) if j < len(r) else None
                vals.append(None if v is None else round(v if clave == "vida_promedio" else v * 100, 2))
            out[clave] = vals; usadas.add(clave); break
    if "deuda_pib" not in out and "deuda_pib_total" not in out:
        raise ValueError("A.4.7: falta la deuda en % del PIB")
    return out


def saldos(ws):
    """A.2.1: saldos trimestrales de la deuda bruta (fila «II- DEUDA BRUTA»), en millones de US$."""
    F = _filas(ws); per = None
    for r in F:
        cs = [(j, _txt(x)) for j, x in enumerate(r) if re.match(r"Saldo al \d{2}/\d{2}/\d{4}", _txt(x))]
        if cs: per = cs; break
    fila = next((r for r in F if any(_txt(x).upper().startswith("II- DEUDA BRUTA") for x in r[:3])), None)
    if not per or not fila:
        raise ValueError("A.2.1: no se encontraron los saldos")
    fechas = [re.search(r"(\d{2})/(\d{2})/(\d{4})", t).groups() for _, t in per]
    return {"fechas": [f"{a}-{m}-{d}" for d, m, a in fechas], "deuda_bruta": [round(_num(fila[j]) / 1000, 1) if _num(fila[j]) is not None else None for j, _ in per]}


def leer_planilla(contenido, nombre=""):
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
    m = re.search(r"(\d{2})-(\d{2})-(\d{4})", nombre)
    return {"version": 1, "fuente": "Secretaría de Finanzas, datos trimestrales de la deuda", "archivo": nombre,
            "corte": f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None,
            "perfil": perfil_anual(wb["A.3.6"]), "sostenibilidad": sostenibilidad(wb["A.4.7"]), "saldos": saldos(wb["A.2.1"])}


def ultima_planilla(html):
    """El enlace a la planilla con la fecha de corte más reciente."""
    cands = []
    for href in set(re.findall(r'href="([^"]+deuda_publica_(\d{2})-(\d{2})-(\d{4})[^"/]*\.xlsx)"', html, re.I)):
        u, d, m, a = href
        cands.append(((int(a), int(m), int(d)), u))
    if not cands:
        raise ValueError("la página no enlaza ninguna planilla trimestral")
    return max(cands)[1]


def _get(u):
    with urlopen(Request(u, headers=UA), timeout=90) as r:
        return r.read(60 * 1024 * 1024)


def escribir(datos, ruta=SALIDA):
    cab = "/* Deuda de la Administración Central: perfil de vencimientos e indicadores de sostenibilidad (Secretaría de Finanzas). Generado por deuda_publica.py. */\n"
    tmp = ruta + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(cab + "window.ECO_DEUDA_TRIM = " + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n")
    os.replace(tmp, ruta)


def main(argv):
    archivo = salida = None
    if "--archivo" in argv: archivo = argv[argv.index("--archivo") + 1]
    salida = argv[argv.index("--salida") + 1] if "--salida" in argv else SALIDA
    try:
        if archivo:
            nombre = os.path.basename(archivo); contenido = open(archivo, "rb").read()
        else:
            html = _get(PAGINA).decode("utf-8", "replace"); u = urljoin(PAGINA, ultima_planilla(html))
            nombre = u.rsplit("/", 1)[-1]; contenido = _get(u)
        datos = leer_planilla(contenido, nombre)
        datos["consultado"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    except Exception as e:  # se conserva el último archivo válido
        print("deuda: se conserva el último dato válido:", str(e)[:200])
        return 1 if os.path.exists(salida) else 2
    escribir(datos, salida)
    print("deuda: planilla", datos["archivo"], "· perfil", datos["perfil"]["anios"][0], "a", datos["perfil"]["anios"][-1])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
