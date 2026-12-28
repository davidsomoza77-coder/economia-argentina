"""Cotizaciones de mercado de la versión 30: dólar (histórico diario y foto del día), soberanos en dólares y acciones.

Fuentes públicas, sin clave:
  · dólar histórico diario (oficial minorista, mayorista, MEP, contado con liquidación y blue): ArgentinaDatos
    (api.argentinadatos.com, cotizaciones de venta por día). Se guarda desde 2017 en cotizaciones.js;
  · foto del dólar al momento de la corrida: DolarApi (dolarapi.com). La página consulta la misma fuente al abrirse; esta foto
    es el respaldo cuando la consulta en vivo no responde, y lleva la hora de cada cotización;
  · Bonares y Globales del canje de 2020: cierres diarios de data912.com (/historical/bonds/{ticker}D, precio en dólares MEP),
    con la fecha de cada rueda. TIR, duration, paridad y valor técnico se calculan con los flujos de motor/flujos_soberanos.json
    (cupones por tramo y amortizaciones), liquidación T+1 hábil y convención 30/360 para el interés corrido;
  · acciones del panel líder: cierres diarios de data912.com (/historical/stocks/{ticker}), con la fecha de cada rueda;
  · ADR argentinos en Nueva York: cotización de data912.com sin fecha; se toman solo después del cierre de un día hábil y con
    volumen operado ese día (la fecha la asigna la descarga, como en la tasa fija).
Cada parte se valida por separado; si falla, conserva la última foto válida con su fecha. Escribe de forma atómica.

Uso: python actualizar_cotizaciones.py [--simular DIR] [--ahora AAAA-MM-DDTHH:MM] [--archivo mercado.js] [--cotizaciones cotizaciones.js]
Código de salida: 0 todo actualizado o sin rueda nueva, 1 alguna parte conserva la foto anterior, 2 ninguna parte con dato válido.
"""
import datetime as dt, json, os, sys, math

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import actualizar_mercado as AM  # noqa: E402

COT = os.path.join(HERE, "cotizaciones.js")
FLUJOS = os.path.join(HERE, "motor", "flujos_soberanos.json")
AD = "https://api.argentinadatos.com/v1/cotizaciones/dolares/{casa}"
DOLARAPI = "https://dolarapi.com/v1/dolares"
D912_BONO = "https://data912.com/historical/bonds/{ticker}"
D912_ACCION = "https://data912.com/historical/stocks/{ticker}"
D912_ADRS = "https://data912.com/live/usa_adrs"
CASAS = ["oficial", "mayorista", "bolsa", "contadoconliqui", "blue"]
DESDE = dt.date(2017, 1, 1)
PANEL = ["ALUA", "BBAR", "BMA", "BYMA", "CEPU", "COME", "CRES", "CVH", "EDN", "GGAL", "LOMA", "MIRG", "PAMP", "SUPV", "TECO2",
         "TGNO4", "TGSU2", "TRAN", "TXAR", "VALO", "YPFD"]
ADRS = {"GGAL": "Grupo Financiero Galicia", "YPF": "YPF", "PAM": "Pampa Energía", "BMA": "Banco Macro", "BBAR": "BBVA Argentina",
        "SUPV": "Grupo Supervielle", "CEPU": "Central Puerto", "EDN": "Edenor", "TEO": "Telecom Argentina", "TGS": "Transportadora de Gas del Sur",
        "LOMA": "Loma Negra", "CRESY": "Cresud", "IRS": "IRSA"}
from motor.calendario_ny import poscierre  # horario local de Nueva York; contempla DST
DIAS_ACCIONES = 760  # unos tres años de ruedas para el gráfico histórico
# v34: índices de BYMA (MSCI MERVAL desde el 19/10/2026, antes S&P Merval). La API pública devuelve el cierre sin fecha: se toma
# solo después del cierre de una rueda hábil (17:30 de Buenos Aires) y la serie se arma con cada corrida de la tarde.
BYMA_INDICES = "https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free/index-price"
INDICES_BYMA = {"MMSCI": "MSCI MERVAL", "GMSCI": "MSCI BYMA Argentina General"}


def json_post(url, cuerpo, simular, intentos=3):
    """POST con cuerpo JSON (la API de índices de BYMA no acepta GET). En simulación se busca la clave «POST <url>» del mapa."""
    if simular:
        import actualizar_datos as AD_
        est, body, _ = AD_.descargar("POST " + url, simular)
        if est != 200:
            raise RuntimeError(f"respuesta {est}")
        return json.loads(body.decode("utf-8"))
    import time, urllib.request
    for k in range(intentos):
        try:
            req = urllib.request.Request(url, data=json.dumps(cuerpo).encode(), headers={"Content-Type": "application/json", "Accept": "application/json", "User-Agent": "ECONOMIA-Argentina/actualizador"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            if k == intentos - 1:
                raise RuntimeError(str(e)[:160])
            time.sleep(2 * (k + 1))


def indices_byma(respuesta):
    """Filas {símbolo, nombre, cierre, anterior, variación %} de los índices de interés, validadas."""
    datos = respuesta.get("data") if isinstance(respuesta, dict) else None
    if not isinstance(datos, list):
        raise RuntimeError("cambio de esquema: la respuesta de BYMA no trae 'data'")
    filas = []
    for r in datos:
        if not isinstance(r, dict) or r.get("symbol") not in INDICES_BYMA:
            continue
        c, a = r.get("closingPrice") or r.get("price"), r.get("previousClosingPrice")
        if not isinstance(c, (int, float)) or c <= 0:
            continue
        filas.append({"simbolo": r["symbol"], "nombre": INDICES_BYMA[r["symbol"]], "cierre": round(float(c), 2),
                      "anterior": round(float(a), 2) if isinstance(a, (int, float)) and a > 0 else None,
                      "variacion": round((float(c) / float(a) - 1) * 100, 2) if isinstance(a, (int, float)) and a > 0 else None})
    if not any(f["simbolo"] == "MMSCI" for f in filas):
        raise RuntimeError("BYMA no informó el MSCI MERVAL")
    return filas


def sumar_cierre(hist, fecha, valor, max_dias=3000):
    """Agrega (o reemplaza) el cierre de una fecha en una historia {'d': [fechas ISO], 'v': [valores]} ordenada."""
    d = dict(zip(hist.get("d") or [], hist.get("v") or [])); d[fecha] = valor
    ks = sorted(d)[-max_dias:]
    return {"d": ks, "v": [d[k] for k in ks]}


# ---------------------------------------------------------------- dólar
# v42: misma regla que el catálogo de series para el MEP: un día con compra y venta separadas más de 5% se descarta (el percentil
# 99 histórico es 1,75%; ArgentinaDatos informó el 24/12/2026 compra 1.597 y venta 1.928,80, por encima del contado con liquidación)
DIFERENCIA_MAX = {"bolsa": 0.05}
DESCARTADOS = []


def serie_dolar(registros, hasta, casa=None):
    """Lista ordenada de (fecha, venta) desde 2017, sin fechas futuras ni precios no positivos; un valor por día (el último)."""
    por_dia, dm = {}, DIFERENCIA_MAX.get(casa)
    for r in registros if isinstance(registros, list) else []:
        if not isinstance(r, dict):
            continue
        f = AM._fecha(r.get("fecha")); v = r.get("venta"); c = r.get("compra")
        if f and DESDE <= f <= hasta and isinstance(v, (int, float)) and v > 0:
            if dm is not None and isinstance(c, (int, float)) and c > 0 and (v - c) / v > dm:
                DESCARTADOS.append({"casa": casa, "fecha": f.isoformat(), "compra": c, "venta": v}); por_dia.pop(f, None); continue
            por_dia[f] = float(v)
    return sorted(por_dia.items())


def validar_dolar(casa, serie, hoy):
    if len(serie) < 200:
        raise RuntimeError(f"{casa}: solo {len(serie)} días")
    ult = serie[-1][0]
    if (hoy - ult).days > 10:
        raise RuntimeError(f"{casa}: el último dato es del {ult.isoformat()}")
    for (f0, v0), (f1, v1) in zip(serie[-60:], serie[-59:]):
        if v1 > v0 * 1.6 or v1 < v0 / 1.6:
            raise RuntimeError(f"{casa}: salto de {v0} a {v1} entre {f0} y {f1}")


def compactar(serie, dec=4):
    """{"d": días desde 2017-01-01, "v": valores}: formato compacto para el navegador."""
    return {"d": [(f - DESDE).days for f, _ in serie], "v": [round(v, dec) for _, v in serie]}


def foto_dolarapi(registros):
    """Lista de [casa, nombre, compra, venta, fechaActualizacion] de las casas válidas."""
    out = []
    for r in registros if isinstance(registros, list) else []:
        if isinstance(r, dict) and r.get("casa") in CASAS + ["tarjeta", "cripto"] and isinstance(r.get("venta"), (int, float)) and r["venta"] > 0:
            out.append([r["casa"], r.get("nombre") or r["casa"], r.get("compra"), r["venta"], r.get("fechaActualizacion")])
    return out


# ---------------------------------------------------------------- soberanos en dólares
def cargar_flujos(ruta=FLUJOS):
    return json.load(open(ruta, encoding="utf-8"))


def _fechas_pago(b):
    y, m = b["primer_pago"]; fy, fm = b["ultimo_pago"]; out = []
    while (y, m) <= (fy, fm):
        out.append(dt.date(y, m, b["dia_pago"])); m, y = (7, y) if m == 1 else (1, y + 1)
    return out


def _tasa(b, pago):
    """Cupón anual del período que termina en «pago»: el tramo vigente al inicio del período."""
    ini = dt.date(pago.year - (pago.month == 1), 7 if pago.month == 1 else 1, b["dia_pago"])
    for hasta, t in b["cupones"]:
        if ini < dt.date.fromisoformat(hasta):
            return t
    return b["cupones"][-1][1]


def flujos(b):
    """[(fecha de pago, interés, amortización, residual al inicio)] por cada 100 de valor nominal original."""
    am = {dt.date.fromisoformat(f): a for f, a in b["amortizaciones"]}; res = 100.0; out = []
    for d in _fechas_pago(b):
        c = res * _tasa(b, d) / 100 / 2; a = am.get(d, 0.0)
        out.append((d, c, a, res)); res = round(res - a, 10)
    return out


def d30360(a, b):
    d1 = min(a.day, 30); d2 = min(b.day, 30) if d1 == 30 else b.day
    return (b.year - a.year) * 360 + (b.month - a.month) * 30 + (d2 - d1)


def metricas(b, precio, liq):
    """TIR efectiva anual (base 365), duration de Macaulay y modificada, valor técnico, paridad y residual a la liquidación."""
    F = [f for f in flujos(b) if f[0] > liq]
    if not F or not isinstance(precio,(int,float)) or not math.isfinite(precio) or precio <= 0:
        return None
    sig = F[0][0]; ant = dt.date(sig.year - (sig.month == 1), 7 if sig.month == 1 else 1, b["dia_pago"])
    res = F[0][3]; corrido = res * _tasa(b, sig) / 100 * d30360(ant, liq) / 360; vt = res + corrido
    cf = [((d - liq).days / 365, c + a) for d, c, a, _ in F]
    # Resolver en log(1+TIR): permite rendimientos nulos y negativos sin cruzar -100%.
    pv_log = lambda z: sum(v * math.exp(max(-745, min(709, -z*t))) for t,v in cf)
    lo, hi = -1.0, 1.0
    while pv_log(lo)<precio and lo>-1024: lo*=2
    while pv_log(hi)>precio and hi<1024: hi*=2
    if not pv_log(hi)<=precio<=pv_log(lo): return None
    for _ in range(200):
        m=(lo+hi)/2
        lo,hi=(m,hi) if pv_log(m)>precio else (lo,m)
    try: y=math.expm1((lo+hi)/2)
    except OverflowError: return None
    if not math.isfinite(y) or y<=-1: return None
    mac = sum(t * v * math.exp(max(-745,min(709,-(lo+hi)/2*t))) for t, v in cf) / precio
    if not math.isfinite(mac) or abs(pv_log(math.log1p(y))/precio-1)>1e-7: return None
    return {"tir": y * 100, "mac": mac, "md": mac / (1 + y), "vt": vt, "paridad": precio / vt * 100, "residual": res, "corrido": corrido,
            "proximo_pago": sig.isoformat(), "vencimiento": F[-1][0].isoformat()}


def historial_cierres(registros):
    """{fecha: cierre} con fecha y precio válidos."""
    out = {}
    for r in registros if isinstance(registros, list) else []:
        if isinstance(r, dict):
            f = AM._fecha(r.get("date")); c = r.get("c")
            if f and isinstance(c, (int, float)) and c > 0:
                out[f] = float(c)
    return out


def soberanos(cierres, tabla, cal, hoy, dias_hist=260):
    """cierres: {ticker: {fecha: precio}}. Devuelve (rueda, filas, historia, avisos). Solo entran los bonos con precio en la
    rueda más reciente común (no se mezclan fechas); la historia guarda la TIR diaria de cada bono para el gráfico."""
    avisos = []; cierres={t:{f:p for f,p in h.items() if isinstance(f,dt.date) and f<=hoy and isinstance(p,(int,float)) and not isinstance(p,bool) and math.isfinite(p) and p>0} for t,h in cierres.items()}; ult = {t: max(h) for t, h in cierres.items() if h}
    if not ult:
        return None, [], {}, ["ningún bono con precio y fecha"]
    rueda = max(f for f in ult.values() if f <= hoy)
    viejos = sorted(t for t, f in ult.items() if f != rueda)
    if viejos:
        avisos.append(f"sin precio en la rueda del {rueda.strftime('%d/%m/%Y')} (no se mezclan fechas): " + ", ".join(viejos))
    filas = []
    for t, h in sorted(cierres.items()):
        b = tabla["bonos"].get(t[:-1] if t.endswith("D") else t)
        if not b or ult.get(t) != rueda:
            continue
        liq = cal.siguiente(rueda, 1); m = metricas(b, h[rueda], liq)
        if not m or not (-5 < m["tir"] < 80):
            avisos.append(f"{t}: TIR fuera de rango con precio {h[rueda]}; no se publica")
            continue
        filas.append([t[:-1], b["ley"], round(h[rueda], 3), round(m["tir"], 2), round(m["md"], 3), round(m["paridad"], 2), round(m["vt"], 3),
                      round(m["residual"], 4), m["proximo_pago"], m["vencimiento"], round(m["mac"], 3)])
    filas.sort(key=lambda r: (r[1], r[4]))
    # historia diaria de TIR (últimas ~dias_hist ruedas comunes a cada bono)
    hist = {}
    for t, h in cierres.items():
        b = tabla["bonos"].get(t[:-1] if t.endswith("D") else t)
        if not b:
            continue
        pts = []
        for f in sorted(h)[-dias_hist:]:
            if not cal.habil(f) and cal.estado(f) != "ausente":
                continue
            m = metricas(b, h[f], cal.siguiente(f, 1))
            if m and -5 < m["tir"] < 80:
                pts.append((f, m["tir"]))
        hist[t[:-1]] = compactar(pts, 2)
    return rueda, filas, hist, avisos


# ---------------------------------------------------------------- acciones
FACTORES = [2, 3, 4, 5, 10, 20, 25, 50, 100]


def ajustar_divisiones(h, tol=0.05, confirmados=None):
    """Ajusta los cierres anteriores a un cambio en la cantidad de acciones (división o agrupamiento). Solo se ajusta si el salto
    de un día está respaldado por confirmados[fecha] (factor documentado). Los saltos sin confirmar quedan sin ajustar y se informan.
    Devuelve (cierres ajustados, eventos [fecha, factor o None, variación del día en %])."""
    fechas = sorted(h); adj = dict(h); eventos = []; confirmados = confirmados or {}
    for a, b in zip(fechas, fechas[1:]):
        r = h[b] / h[a]
        if 0.6 <= r <= 1.6 and b.isoformat() not in confirmados:
            continue
        # Un salto compatible no acredita el hecho societario. Solo se ajustan confirmaciones explícitas.
        confirmado=confirmados.get(b.isoformat())
        f=float(confirmado) if isinstance(confirmado,(int,float)) and not isinstance(confirmado,bool) and math.isfinite(confirmado) and confirmado>0 and confirmado!=1 else None
        eventos.append([b.isoformat(), None if f is None else (round(f) if f >= 1 else round(1 / f) * -1), round((r - 1) * 100, 1)])
        if f is not None:
            for d in fechas:
                if d <= a:
                    adj[d] = adj[d] / f  # división k:1 → f = k; agrupamiento 1:k → f = 1/k
    return adj, eventos


def cargar_eventos(ruta=None):
    """Eventos societarios confirmados: {ticker: {fecha: factor}} desde motor/eventos_societarios.json."""
    ruta = ruta or os.path.join(os.path.dirname(os.path.abspath(__file__)), "motor", "eventos_societarios.json")
    try:
        d = json.load(open(ruta, encoding="utf-8")).get("eventos", {})
    except (OSError, ValueError):
        return {}
    return {t: {f: v.get("factor") for f, v in fs.items() if isinstance(v, dict)} for t, fs in d.items() if isinstance(fs, dict)}


def ccl_con_foto(ccl, foto):
    """Agrega a {fecha: venta} el CCL de la foto de DolarApi para su fecha local (UTC-3), solo si esa fecha no está."""
    z = dict(ccl)
    for f in foto:
        try:
            if f[0] != "contadoconliqui" or not isinstance(f[3], (int, float)) or f[3] <= 0:
                continue
            d = (dt.datetime.fromisoformat(str(f[4]).replace("Z", "+00:00")) - dt.timedelta(hours=3)).date()
            z.setdefault(d, f[3])
        except (IndexError, ValueError, TypeError):
            continue
    return z


def acciones(cierres, ccl, hoy):
    """cierres: {ticker: {fecha: precio}}; ccl: {fecha: venta}. Filas del panel líder en la rueda más reciente común y su historia."""
    avisos = []; ult = {t: max(h) for t, h in cierres.items() if h}
    if len(ult) < 10:
        return None, [], {}, [f"solo {len(ult)} acciones con precio"]
    rueda = max(f for f in ult.values() if f <= hoy)
    filas, hist, eventos = [], {}, []
    conf = cargar_eventos()
    for t in PANEL:
        h, ev = ajustar_divisiones(cierres.get(t) or {}, confirmados=conf.get(t))
        for e in ev:
            eventos.append([t] + e)
        fechas = sorted(f for f in h if f <= hoy)
        if not fechas:
            continue
        # v31: un salto sin confirmar no se ajusta con un factor supuesto; la historia del gráfico arranca en el salto
        ventana = fechas[-DIAS_ACCIONES:]
        corte = max((dt.date.fromisoformat(e[0]) for e in ev if e[1] is None and dt.date.fromisoformat(e[0]) > ventana[0]), default=None)
        if corte:
            avisos.append(f"{t}: salto de precio sin evento societario confirmado el {corte.strftime('%d/%m/%Y')}; la historia se muestra desde esa rueda")
        hist[t] = compactar([(f, h[f]) for f in ventana if not corte or f >= corte], 4)
        if fechas[-1] != rueda:
            avisos.append(f"{t}: sin precio en la rueda del {rueda.strftime('%d/%m/%Y')}")
            continue
        p = h[rueda]; prev = h[fechas[-2]] if len(fechas) > 1 else None
        hace = [f for f in fechas if f <= rueda - dt.timedelta(days=365)]
        p_anio = h[hace[-1]] if hace else None
        c = ccl.get(rueda)
        sin_confirmar = [e[0] for e in ev if e[1] is None]
        dia_dudoso=rueda.isoformat() in sin_confirmar
        anio_dudoso=bool(hace) and any(hace[-1].isoformat()<f<=rueda.isoformat() for f in sin_confirmar)
        filas.append([t, round(p, 4), None if not prev or dia_dudoso else round((p / prev - 1) * 100, 2), None if not p_anio or anio_dudoso else round((p / p_anio - 1) * 100, 1),
                      None if not isinstance(c,(int,float)) or isinstance(c,bool) or not math.isfinite(c) or c<=0 else round(p / c, 4)])
    if len(filas) < 10:
        return None, [], hist, avisos + [f"solo {len(filas)} acciones con precio en la última rueda"]
    acciones.eventos = [e for e in eventos if e[1] >= (rueda - dt.timedelta(days=3 * 366)).isoformat()]
    return rueda, filas, hist, avisos


def adrs_en_vivo(registros, ahora, cal):
    rueda=poscierre(ahora)
    if rueda is None:
        return None, []
    filas = []
    for r in registros if isinstance(registros, list) else []:
        if isinstance(r, dict) and r.get("symbol") in ADRS and isinstance(r.get("c"), (int, float)) and not isinstance(r["c"],bool) and math.isfinite(r["c"]) and r["c"] > 0 and isinstance(r.get("v"),(int,float)) and not isinstance(r["v"],bool) and math.isfinite(r["v"]) and r["v"] > 0:
            filas.append([r["symbol"], ADRS[r["symbol"]], round(float(r["c"]), 4), r.get("pct_change")])
    filas.sort(key=lambda r: r[0])
    return (rueda, filas) if len(filas) >= 5 else (None, [])


# ---------------------------------------------------------------- escritura
def leer_cot(ruta):
    if not os.path.exists(ruta):
        return {}
    code = "global.window={};eval(require('fs').readFileSync(process.argv[1],'utf8'));process.stdout.write(JSON.stringify(window.ECO_COT||{}))"
    import subprocess
    return json.loads(subprocess.run(["node", "-e", code, ruta], capture_output=True, text=True, check=True).stdout)


def escribir_cot(C, ruta):
    cab = ("// Cotizaciones diarias (versión 30): dólar desde 2017 (ArgentinaDatos), TIR diaria de Bonares y Globales y cierres del panel líder\n"
           "// (data912.com). Lo genera actualizar_cotizaciones.py; la página lo carga al abrir Mercados y finanzas.\n")
    txt = cab + "window.ECO_COT = " + json.dumps(C, ensure_ascii=False, separators=(",", ":")) + ";\n"
    tmp = ruta + ".tmp"; open(tmp, "w", encoding="utf-8").write(txt); os.replace(tmp, ruta)


def main(argv):
    simular = argv[argv.index("--simular") + 1] if "--simular" in argv else None
    if "--ahora" in argv:
        ahora = dt.datetime.fromisoformat(argv[argv.index("--ahora") + 1])
    else:
        try:
            from zoneinfo import ZoneInfo
            ahora = dt.datetime.now(ZoneInfo("America/Argentina/Buenos_Aires")).replace(tzinfo=None)
        except Exception:  # noqa: BLE001
            ahora = dt.datetime.utcnow() - dt.timedelta(hours=3)
    hoy = ahora.date()
    ruta = argv[argv.index("--archivo") + 1] if "--archivo" in argv else AM.ARCH
    ruta_cot = argv[argv.index("--cotizaciones") + 1] if "--cotizaciones" in argv else COT
    M = AM.leer_actual(ruta); C = leer_cot(ruta_cot); tabla = cargar_flujos(); cal = AM.Calendario(); est = {}; avisos = []
    desc = ahora.isoformat(timespec="minutes"); desc_tz = desc + "-03:00"  # hora de Buenos Aires con su zona explícita (revisión 16, 181)
    # dólar histórico
    try:
        nuevo = {}
        for casa in CASAS:
            s = serie_dolar(AM.json_de(AD.format(casa=casa), simular), hoy, casa); validar_dolar(casa, s, hoy); nuevo[casa] = s
        C["dolar"] = {"base": DESDE.isoformat(), "fuente": "ArgentinaDatos (api.argentinadatos.com), cotización de venta por día", "descarga": desc_tz,
                      "casas": {c: compactar(s) for c, s in nuevo.items()}}
        if DESCARTADOS: avisos.append("dólar histórico: se descartaron " + ", ".join(f"{d['casa']} {d['fecha']} (compra {d['compra']}, venta {d['venta']})" for d in DESCARTADOS) + " porque compra y venta difieren más de 5%")
        u = min(s[-1][0] for s in nuevo.values())
        est["dolar_historico"] = AM._estado(0, f"{sum(len(s) for s in nuevo.values())} cotizaciones diarias", u.isoformat(), desc, "informada por la fuente", u.isoformat())
    except Exception as e:  # noqa: BLE001
        ult = (C.get("dolar") or {}).get("descarga")
        avisos.append("dólar histórico: queda la serie anterior (" + str(e)[:160] + ")")
        est["dolar_historico"] = AM._estado(1 if ult else 2, str(e)[:200], None, desc, None, ult)
    # foto del dólar (respaldo de la consulta en vivo)
    try:
        foto = foto_dolarapi(AM.json_de(DOLARAPI, simular))
        if len(foto) < 4:
            raise RuntimeError(f"solo {len(foto)} cotizaciones")
        M["dolarHoy"] = {"descarga": desc_tz, "fuente": "DolarApi (dolarapi.com)", "casas": foto}
        est["dolar_hoy"] = AM._estado(0, f"{len(foto)} cotizaciones", desc[:10], desc, "hora informada por la fuente", desc[:10])
    except Exception as e:  # noqa: BLE001
        ult = (M.get("dolarHoy") or {}).get("descarga")
        avisos.append("foto del dólar: queda la anterior (" + str(e)[:160] + ")")
        est["dolar_hoy"] = AM._estado(1 if ult else 2, str(e)[:200], None, desc, None, ult)
    # soberanos en dólares
    try:
        cierres = {}
        for t in tabla["bonos"]:
            try:
                cierres[t + "D"] = historial_cierres(AM.json_de(D912_BONO.format(ticker=t + "D"), simular))
            except Exception as e:  # noqa: BLE001
                avisos.append(f"{t}D: sin precios ({str(e)[:80]})")
        rueda, filas, hist, av = soberanos(cierres, tabla, cal, hoy); avisos += ["soberanos: " + a for a in av]
        if len(filas) < 6:
            raise RuntimeError(f"solo {len(filas)} bonos con precio de la misma rueda (mínimo 6)")
        M["soberanos"] = {"rueda": rueda.isoformat(), "descarga": desc_tz, "filas": filas,
                          "columnas": ["bono", "ley", "precio (USD por 100 VN original)", "TIR (%)", "duration modificada", "paridad (%)", "valor técnico", "residual", "próximo pago", "vencimiento", "duration de Macaulay"],
                          "fuente": f"cierre de la rueda del {rueda.strftime('%d/%m/%Y')} (data912.com, precio en dólares MEP); TIR con los flujos del canje 2020, liquidación T+1 hábil"}
        C["base"] = DESDE.isoformat(); C["soberanos"] = hist
        est["soberanos"] = AM._estado(0, f"{len(filas)} bonos", rueda.isoformat(), desc, "informada por la fuente", rueda.isoformat())
    except Exception as e:  # noqa: BLE001
        ult = (M.get("soberanos") or {}).get("rueda")
        avisos.append("soberanos: queda la foto anterior (" + str(e)[:160] + ")")
        est["soberanos"] = AM._estado(1 if ult else 2, str(e)[:200], None, desc, None, ult)
    # acciones del panel líder
    try:
        cierres = {}
        for t in PANEL:
            try:
                cierres[t] = historial_cierres(AM.json_de(D912_ACCION.format(ticker=t), simular))
            except Exception as e:  # noqa: BLE001
                avisos.append(f"{t}: sin precios ({str(e)[:80]})")
        ccl = {}
        cas = ((C.get("dolar") or {}).get("casas") or {}).get("contadoconliqui")
        if cas:
            ccl = {DESDE + dt.timedelta(days=d): v for d, v in zip(cas["d"], cas["v"])}
        # v32: la historia diaria del CCL suele publicarse con un día de atraso; si falta el día de la rueda, se usa el CCL
        # de ese mismo día que informa la foto de DolarApi (nunca el de otro día)
        ccl = ccl_con_foto(ccl, (M.get("dolarHoy") or {}).get("casas") or [])
        rueda, filas, hist, av = acciones(cierres, ccl, hoy); avisos += ["acciones: " + a for a in av]
        if not rueda:
            raise RuntimeError("; ".join(av)[:200] or "sin acciones")
        M["acciones"] = {"rueda": rueda.isoformat(), "descarga": desc_tz, "filas": filas, "eventos": getattr(acciones, "eventos", []),
                         "columnas": ["acción", "precio (ARS)", "variación del día (%)", "variación en un año (%)", "precio en dólares CCL"],
                         "fuente": f"cierre de la rueda del {rueda.strftime('%d/%m/%Y')} en BYMA (data912.com); en dólares, al contado con liquidación del mismo día (ArgentinaDatos)"}
        C["base"] = DESDE.isoformat(); C["acciones"] = hist
        est["acciones"] = AM._estado(0, f"{len(filas)} acciones del panel líder", rueda.isoformat(), desc, "informada por la fuente", rueda.isoformat())
    except Exception as e:  # noqa: BLE001
        ult = (M.get("acciones") or {}).get("rueda")
        avisos.append("acciones: queda la foto anterior (" + str(e)[:160] + ")")
        est["acciones"] = AM._estado(1 if ult else 2, str(e)[:200], None, desc, None, ult)
    # ADR
    try:
        rueda, filas = adrs_en_vivo(AM.json_de(D912_ADRS, simular), ahora, cal)
        if rueda:
            M["adrs"] = {"rueda": rueda.isoformat(), "descarga": desc_tz, "filas": filas,
                         "fuente": f"último precio de la rueda del {rueda.strftime('%d/%m/%Y')} en Nueva York (data912.com, descargado a las {ahora.strftime('%H:%M')}, después del cierre; solo con volumen operado)"}
            est["adrs"] = AM._estado(0, f"{len(filas)} ADR con volumen", rueda.isoformat(), desc, "inferida por descarga poscierre NY; fuente sin fecha", rueda.isoformat())
        else:
            ult = (M.get("adrs") or {}).get("rueda")
            est["adrs"] = AM._estado(0, f"descarga fuera del horario poscierre NY o sin volumen: sigue la rueda del {ult}", None, desc, None, ult)
    except Exception as e:  # noqa: BLE001
        ult = (M.get("adrs") or {}).get("rueda")
        est["adrs"] = AM._estado(1 if ult else 2, str(e)[:200], None, desc, None, ult)
    # índices de BYMA (MSCI MERVAL): cierre de la rueda, solo después de las 17:30 de un día hábil
    try:
        filas = indices_byma(json_post(BYMA_INDICES, {}, simular))
        rueda = hoy if cal.habil(hoy) and ahora.time() >= dt.time(17, 30) else None
        if rueda:
            hist = C.get("indices") or {}
            for f in filas:
                h = hist.get(f["simbolo"]) or {"nombre": f["nombre"]}
                h.update(sumar_cierre(h, rueda.isoformat(), f["cierre"])); h["nombre"] = f["nombre"]
                if f["anterior"] and len(h["d"]) == 1:  # primera corrida: el cierre anterior queda como punto de partida, con su fecha hábil previa
                    prev = rueda - dt.timedelta(days=1)
                    while not cal.habil(prev): prev -= dt.timedelta(days=1)
                    h.update(sumar_cierre(h, prev.isoformat(), f["anterior"]))
                hist[f["simbolo"]] = h
            C["indices"] = hist
            M["indicesBolsa"] = {"rueda": rueda.isoformat(), "descarga": desc_tz, "filas": filas,
                                 "fuente": f"cierre de la rueda del {rueda.strftime('%d/%m/%Y')} (BYMA, datos públicos de open.bymadata.com.ar)",
                                 # los últimos 60 cierres viajan con el mercado para el minigráfico del Panorama (la historia completa está en cotizaciones.js)
                                 "hist": {s: {"d": h["d"][-60:], "v": h["v"][-60:]} for s, h in hist.items()}}
            est["indices"] = AM._estado(0, f"{len(filas)} índices", rueda.isoformat(), desc, "inferida por descarga poscierre", rueda.isoformat())
        else:
            ult = (M.get("indicesBolsa") or {}).get("rueda")
            est["indices"] = AM._estado(0, f"descarga fuera del horario poscierre: sigue la rueda del {ult}", None, desc, None, ult)
    except Exception as e:  # noqa: BLE001
        ult = (M.get("indicesBolsa") or {}).get("rueda")
        avisos.append("índices de BYMA: queda el dato anterior (" + str(e)[:160] + ")")
        est["indices"] = AM._estado(1 if ult else 2, str(e)[:200], None, desc, None, ult)
    em = M.get("estadoMercado") or {"partes": {}}
    em.setdefault("partes", {}).update(est); em["cotizaciones"] = desc; M["estadoMercado"] = em
    M["avisosCotizaciones"] = avisos
    AM.escribir(M, ruta); C["generado"] = desc_tz; escribir_cot(C, ruta_cot)
    if os.path.abspath(ruta) == os.path.abspath(AM.ARCH):
        import reconstruir
        reconstruir.escribir_manifiesto_datos()
    codigo = max(v["codigo"] for v in est.values())
    print("Cotizaciones: " + "; ".join(f"{k} {v['estado']}" + (f" ({v['motivo']})" if v["motivo"] else "") for k, v in est.items()) + (" | " + " | ".join(avisos[:8]) if avisos else ""))
    if os.environ.get("GITHUB_OUTPUT") and not simular:
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"cotizaciones={codigo}\n")
    return codigo


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
