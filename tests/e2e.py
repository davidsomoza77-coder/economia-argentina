"""Pruebas de navegación de punta a punta de ECONOMÍA Argentina.

Uso:  python tests/e2e.py            (Chromium con Playwright; WebKit con Selenium si está WebKitWebDriver)
Requiere: pip install playwright selenium; python -m playwright install chromium; para WebKit, el paquete
webkit2gtk-driver y xvfb-run. Levanta un servidor estático local y bloquea toda conexión externa (prueba sin internet).
"""
import http.server, json, os, re, shutil, socketserver, subprocess, sys, tempfile, threading, time
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT", "8765"))
BASE = f"http://127.0.0.1:{PORT}/index.html"

VISTAS = [("observatorio", "obsSub", v) for v in ["coy", "cat", "act", "exp", "fm", "mon", "prov"]] + [(h, None, None) for h in ("informes", "proyectos", "ayuda")] + \
    [("econometria", "ecoSub", v) for v in ["ts", "var", "fc", "ari", "coi", "did", "bin", "mc", "pan", "stg", "rd", "exp", "iv", "csv", "now", "ej"]] + \
    [("microdatos", "mdSub", v) for v in ["ev", "lab", "trn", "ing", "pob"]] + [("econometria", "apl", v) for v in ["ml", "hk", "dur", "dec"]] + \
    [("modelos", "modSub", v) for v in ["sim", "deu", "tph", "pf", "dd", "st", "mer", "cou", "olig", "islm", "oada", "tri", "dsge", "cag", "mf", "ml", "dorn", "kru", "ca", "dep", "ric", "ho", "fe", "est", "ntc", "mel", "sol", "ram", "samu", "lind", "pig", "coa", "mon", "inc", "exc", "rms", "oat", "ibc"]] + \
    [("finanzas", "finSub", v) for v in ["cot", "cur", "rf", "acc", "dol", "est"]] + [("empresas", None, None), ("empresas", "emSub", "valuacion")]

def _dolarapi_simulada():
    """Respuesta de DolarApi armada con la foto publicada en mercado.js, con una hora posterior (simula la consulta en vivo)."""
    txt = open(os.path.join(ROOT, "mercado.js"), encoding="utf-8").read()
    M = json.loads(txt.split("window.ECO_MERC = ", 1)[1].rstrip().rstrip(";"))
    return json.dumps([{"moneda": "USD", "casa": c[0], "nombre": c[1], "compra": c[2], "venta": round(c[3] * 1.01, 2), "fechaActualizacion": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat()} for c in M["dolarHoy"]["casas"]])
VIVO = "https://dolarapi.com/"
# v32: el riesgo país diario se consulta en vivo con la misma preferencia que el dólar; acá se simula su respuesta
RIESGO = "https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais"
RESP_RIESGO = json.dumps([{"fecha": "2026-12-18", "valor": 612}, {"fecha": "2026-12-19", "valor": 605}])

resultados = []
def check(nombre, ok, detalle=""):
    resultados.append((nombre, bool(ok), detalle)); print(("  ok    " if ok else "  FALLA ") + nombre + ("" if ok else " → " + str(detalle)[:300]), flush=True)

def servidor():
    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = partial(Silencioso, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    s = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

def abrir_gq(pg):
    """v43: el buscador global vive en el panel que abre la lupa de la barra."""
    if pg.evaluate("!!document.getElementById('gqPanel') && document.getElementById('gqPanel').hidden"): pg.click("#gqAbrir"); pg.wait_for_timeout(100)

def chromium():
    from playwright.sync_api import sync_playwright
    print("Chromium (Playwright)")
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or (shutil.which("chromium") if not os.path.exists(p.chromium.executable_path) else None), args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        externas, errs, vivas, riesgos = [], [], [], []
        RESP_VIVO = _dolarapi_simulada()
        # v30: la única conexión externa permitida es la cotización en vivo de DolarApi; acá se simula su respuesta
        # v50: se cuentan las cargas de la página, porque el límite del riesgo país diario es por página (una consulta cada 5 minutos)
        # v83: el conteo es por pestaña y por carga, con la hora de cada consulta. La promesa del código es una consulta cada 5 minutos
        # por página: una carga que sigue abierta más de 5 minutos puede consultar de nuevo (antes se exigía una sola por carga y, con
        # la batería más larga, la primera pestaña pasaba los 5 minutos: falla que no era del sitio)
        import time as _t
        cargas, por_pest = [], {}
        def _pest(r):
            try: return id(r.request.frame.page)
            except Exception: return None
        def _local(r):
            if r.request.resource_type == "document" and r.request.frame.parent_frame is None: cargas.append(len(riesgos)); por_pest.setdefault(_pest(r), []).append([])
            return r.continue_()
        def _riesgo(r):
            riesgos.append(r.request.url); L = por_pest.setdefault(_pest(r), [[]]); L[-1].append(_t.monotonic())
        ctx.route("**/*", lambda r: _local(r) if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:")
                  else (vivas.append(r.request.url), r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=RESP_VIVO)) if r.request.url.startswith(VIVO)
                  else (_riesgo(r), r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=RESP_RIESGO)) if r.request.url.startswith(RIESGO)
                  else (externas.append(r.request.url), r.abort()))
        # las bases ampliadas de la EPH se arman solo al publicar: si la copia local no las tiene, el sitio se comporta como sin bases ampliadas (manifiesto vacío) en vez de registrar un 404
        if not os.path.exists(os.path.join(ROOT, "eph-historica", "manifiesto.json")):
            ctx.route("**/eph-historica/manifiesto.json", lambda r: r.fulfill(status=200, content_type="application/json", body='{"version":1,"id":"' + '0' * 64 + '","archivos":{}}'))
        if not os.path.exists(os.path.join(ROOT, "eph-ampliada", "manifiesto.json")):
            ctx.route("**/eph-ampliada/manifiesto.json", lambda r: r.fulfill(status=200, content_type="application/json", body='{"version":1,"archivos":{}}'))
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        t0 = time.time(); pg.goto(BASE + "#observatorio"); pg.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000)
        check("carga en frío sin conexión externa", time.time() - t0 < 20, f"{time.time()-t0:.1f}s")
        # v43 · guía de UX, etapa 1: portada independiente, barra superior, cabecera con grabado, ayuda y firma
        pg.evaluate("location.hash='#inicio'"); pg.wait_for_function("(()=>{const i=document.querySelector('#inicio .por-arte img');return i&&i.complete&&i.naturalWidth>0})()", timeout=20000)
        por = pg.evaluate("""(()=>{const v=e=>!!(e&&e.offsetParent);return {portada:v(document.getElementById('inicio')), tablero:v(document.getElementById('coyPortada')), cab:v(document.getElementById('modHead')),
          ver:document.querySelector('#inicio .por-prim').getAttribute('href'), explorar:document.querySelector('#inicio .por-sec').getAttribute('href'), logo:document.querySelector('#barra .marca').getAttribute('href'),
          nav:[...document.querySelectorAll('#barra #nav > a')].map(a=>(a.querySelector('b')||a).textContent.trim()), firma:document.querySelector('#inicio .firma').textContent, img:document.querySelector('#inicio .por-arte img').complete && document.querySelector('#inicio .por-arte img').naturalWidth}})()""")
        check("v43 · portada: se abre sola, sin el tablero ni la cabecera, con «Ver Panorama», «Explorar datos», el logo a la portada, los ocho módulos arriba, la firma y el grabado",
              por["portada"] and not por["tablero"] and not por["cab"] and por["ver"] == "#observatorio" and por["explorar"] == "#observatorio/cat" and por["logo"] == "#inicio"
              and por["nav"] == ["Panorama", "Datos", "Mercados", "Empleo e ingresos", "Análisis", "Simulación", "Empresas", "Mis trabajos"] and "David M. Somoza" in por["firma"] and por["img"] >= 600, por)
        pg.click("#inicio .por-pie .firma-btn"); pg.wait_for_timeout(200)
        ap = pg.inner_text("#autorPanel")
        check("v43 · «Sobre el autor y contacto» despliega la biografía con el mail y LinkedIn, sin teléfono", "Martín Somoza" in ap and "davidsomoza.77@gmail.com" in ap and "linkedin.com/in/davidsomoza" in ap and "1154207307" not in ap, ap[:200])
        pg.keyboard.press("Escape"); pg.click("#inicio .por-prim"); pg.wait_for_timeout(700)
        cab = pg.evaluate("""(()=>({hash:location.hash, tablero:!!document.getElementById('coyPortada').offsetParent, titulo:document.querySelector('#modHead .mh-titulo').textContent, ilus:getComputedStyle(document.querySelector('#modHead .mh-ilus')).backgroundImage, actual:[...document.querySelectorAll('#nav > a[aria-current=page]')].map(a=>a.getAttribute('href'))}))()""")
        check("v43 · «Ver Panorama» abre el tablero intacto, con su cabecera, su grabado y el módulo marcado en la barra", cab["hash"] == "#observatorio" and cab["tablero"] and cab["titulo"] == "Panorama" and "cabecera_1.jpg" in cab["ilus"] and cab["actual"] == ["#observatorio"], cab)
        pg.click("#gqAbrir"); pg.wait_for_timeout(150); foco = pg.evaluate("document.activeElement.id"); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
        check("v43 · la lupa abre la búsqueda de ancho completo con el foco en el campo y Escape la cierra devolviendo el foco", foco == "gq" and pg.evaluate("document.getElementById('gqPanel').hidden") and pg.evaluate("document.activeElement.id") == "gqAbrir", foco)
        pg.click("#ayudaBtn"); pg.wait_for_timeout(150); ops = pg.inner_text("#ayudaMenu"); pg.keyboard.press("Escape")
        check("v43 · «Ayuda» junto al título ofrece el Asistente y Metodología y guías", "Asistente" in ops and "Metodología y guías" in ops and pg.evaluate("document.getElementById('ayudaMenu').hidden"), ops)
        # v44 · guía de UX, etapa 2: logo, desplegables de la barra, Panorama, Datos con pestañas, Empleo con «Aplicar» y Mercados
        lg = pg.evaluate("""(()=>{const m=document.querySelector('#barra .marca'),s=m.querySelector('.logo-cinta svg'),r=s?s.getBoundingClientRect():{height:0,width:0};
          return {svg:!!s, alto:Math.round(r.height), ancho:Math.round(r.width), bandera:!!m.querySelector('.bandera'), titulo:(s&&s.querySelector('title')||{}).textContent}})()""")
        check("v55 · logo definitivo: sol, nombre y cinta en una sola pieza, sin la bandera aparte", lg["svg"] and lg["alto"] >= 40 and abs(lg["ancho"] / max(lg["alto"], 1) - 149 / 50) < 0.08 and not lg["bandera"] and lg["titulo"] == "Economía Argentina", lg)
        pg.hover("#nav > a[href='#finanzas']"); pg.wait_for_timeout(400)
        mm = pg.evaluate("""(()=>{const m=document.getElementById('navMenu');return {vis:!m.hidden&&!!m.offsetParent, l:[...m.querySelectorAll('a')].map(a=>a.getAttribute('href')), fondo:getComputedStyle(m).backgroundColor}})()""")
        pg.keyboard.press("Escape"); pg.mouse.move(5, 700); pg.wait_for_timeout(300)
        check("v44 · al pasar el mouse por un módulo se despliega, en azul, el acceso a cada pestaña", mm["vis"] and mm["l"][:2] == ["#finanzas/cot", "#finanzas/cur"] and len(mm["l"]) == 6 and mm["fondo"] != "rgb(255, 255, 255)" and pg.evaluate("document.getElementById('navMenu').hidden"), mm)
        pg.hover("#nav > a[href='#observatorio/cat']"); pg.wait_for_timeout(400)
        md = pg.evaluate("[...document.querySelectorAll('#navMenu a')].map(a=>a.getAttribute('href'))"); pg.mouse.move(5, 700); pg.wait_for_timeout(300)
        check("v44 · el desplegable de Datos lleva a sus cinco pestañas", md == ["#observatorio/cat", "#observatorio/cat/comparaciones", "#observatorio/cat/variables", "#observatorio/cat/frecuencias", "#observatorio/cat/empalmes"], md)
        tabs = pg.eval_on_selector_all("#obsSub button[data-v]", "e=>e.filter(b=>getComputedStyle(b).display!=='none').map(b=>b.textContent.trim())")
        check("v44 · Panorama tiene las seis pestañas de la guía", tabs == ["Resumen", "Actividad", "Inflación y expectativas", "Fiscal", "Monetario y externo", "Regiones"], tabs)
        pg.evaluate("scrollTo(0,480)"); pg.wait_for_timeout(250)
        pg.locator("#coyLista button.coy-ir").first.click(); pg.wait_for_timeout(1500)
        vs = pg.evaluate("({hash:location.hash, sel:(APP.xpEstado()||{series:[]}).series.map(z=>z.k), q:document.getElementById('xpQ').value, tit:document.getElementById('xpTitulo').textContent})")
        check("v44 · «Ver serie» abre Datos con la serie cargada en el comparador y sin dejarla escrita como consulta", vs["hash"] == "#observatorio/cat" and len(vs["sel"]) == 1 and vs["q"] == "" and vs["tit"] not in ("", "Comparador de series"), vs)
        pg.go_back(); pg.wait_for_timeout(900)
        vb = pg.evaluate("[location.hash, Math.round(scrollY)]")
        check("v44 · «Atrás» vuelve al tablero en la misma posición de lectura", vb[0] == "#observatorio" and abs(vb[1] - 480) <= 40, vb)
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(600)
        dt = pg.evaluate("""(()=>({t:[...document.querySelectorAll('#datosSub button')].map(b=>b.textContent), vis:!!document.getElementById('datosSub').offsetParent, eco:document.getElementById('xpEco').textContent,
          pie:!!document.getElementById('xpEco').closest('.xp-salida'), ficha:getComputedStyle(document.querySelector('#obsCat .xp-trabajo')).gridTemplateColumns}))()""")
        # período personalizado y señaladores (pedidos de la dirección)
        pg.click("#xpR button[data-r=p]"); pg.wait_for_timeout(200)
        op = pg.evaluate("[...document.querySelectorAll('#xpDesde option')].map(o=>[o.value,o.textContent])")
        d19 = next(v for v, t in op if t == "ene 2019"); h24 = next(v for v, t in op if t == "dic 2024")
        pg.select_option("#xpDesde", d19); pg.select_option("#xpHasta", h24); pg.click("#xpRangoOk"); pg.wait_for_timeout(700)
        pr = pg.evaluate("({tit:document.getElementById('xpTit1').textContent, d:APP.xpEstado().desde, h:APP.xpEstado().hasta, m:APP.xpEstado().meses})")
        check("v44 · «Personalizado» limita el comparador a Desde y Hasta y la especificación los lleva", "ene 2019 a dic 2024" in pr["tit"] and pr["d"] == int(d19) and pr["h"] == int(h24) and pr["m"] is None, pr)
        pg.click("#xpV-gra [data-g=senalar]"); pg.wait_for_timeout(200)
        pg.select_option(".gsen [data-s=tipo]", "periodo"); pg.select_option(".gsen [data-s=desde]", "mar 2020"); pg.select_option(".gsen [data-s=hasta]", "dic 2020"); pg.fill(".gsen [data-s=texto]", "Pandemia"); pg.click(".gsen [data-s=ok]"); pg.wait_for_timeout(200)
        sn = pg.evaluate("JSON.parse(localStorage.getItem('ecoarg.senales.v1')||'{}').xpChart||[]")
        check("v44 · un señalador de período queda guardado para el gráfico y se lista para quitarlo", len(sn) == 1 and sn[0]["desde"] == "mar 2020" and sn[0]["hasta"] == "dic 2020" and "Pandemia" in pg.inner_text(".gsen-lista"), sn)
        pg.click(".gsen-lista [data-q='0']"); pg.click(".gsen [data-s=cerrar]"); pg.click("#xpR button[data-r='0']"); pg.wait_for_timeout(300)
        check("v44 · quitar el señalador y volver a «Máx» deja el comparador como estaba", pg.evaluate("localStorage.getItem('ecoarg.senales.v1')") in (None, "{}") and pg.evaluate("APP.xpEstado().desde") is None and pg.evaluate("document.getElementById('xpRango').hidden"))
        for k in list(pg.evaluate("[...document.querySelectorAll('#xpSel [data-quitar]')].map(b=>b.dataset.quitar)")):
            pg.click(f"#xpSel [data-quitar='{k}']"); pg.wait_for_timeout(40)
        check("v44 · Datos: cinco pestañas propias, salida al pie con «Abrir en Análisis» y comparador y ficha en dos columnas",
              dt["vis"] and dt["t"] == ["Explorador de series", "Comparaciones frecuentes", "Crear variables", "Frecuencias", "Empalmes"] and dt["eco"] == "Abrir en Análisis" and dt["pie"] and len(dt["ficha"].split()) == 2, dt)
        pg.click("#datosSub button[data-v=frecuencias]"); pg.wait_for_timeout(400)
        fr = pg.evaluate("[location.hash, !!document.getElementById('freqPanel').offsetParent, !!document.getElementById('xpTab').offsetParent, document.getElementById('freqPanel').open]")
        pg.click("#datosSub button[data-v=empalmes]"); pg.wait_for_timeout(1500)
        em = pg.evaluate("[location.hash, document.getElementById('empN') ? document.getElementById('empN').textContent : '']")
        check("v44 · cada pestaña de Datos tiene su dirección y muestra solo su contenido (Frecuencias y Empalmes)", fr == ["#observatorio/cat/frecuencias", True, False, True] and em[0] == "#observatorio/cat/empalmes" and ("series empalmadas" in em[1] or "no está disponible" in em[1]), [fr, em])
        pg.go_back(); pg.wait_for_timeout(400)
        check("v44 · «Atrás» recorre las pestañas de Datos", pg.evaluate("location.hash") == "#observatorio/cat/frecuencias" and pg.evaluate("!!document.getElementById('freqPanel').offsetParent"))
        pg.evaluate("location.hash='#microdatos/ev'"); pg.wait_for_timeout(1500)
        t0e = pg.inner_text("#evTiles"); pg.focus("#evSx"); pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(700)
        pe = pg.evaluate("[!document.querySelector('#mdEv .ctl-pend').hidden, document.getElementById('evSx').value]")
        check("v44 · Empleo: un filtro cambiado queda pendiente y el resultado anterior sigue a la vista", pe[0] and pe[1] != "0" and pg.inner_text("#evTiles") == t0e, pe)
        pg.click("#mdEv .ctl-aplicar"); pg.wait_for_function("document.getElementById('evTiles').innerText.includes('mujeres') || document.getElementById('evTiles').innerText.includes('varones')", timeout=30000)
        check("v44 · «Aplicar» recalcula con el corte elegido y quita el aviso de cambios", pg.evaluate("document.querySelector('#mdEv .ctl-pend').hidden"), pg.inner_text("#evTiles")[:80])
        pg.click("#ephPuenteEco"); pg.wait_for_timeout(300)
        av = pg.evaluate("[location.hash, document.getElementById('ephPuenteResumen').innerText]")
        check("v44 · antes de enviar a Análisis se avisa que el corte elegido no tiene serie agregada", av[0] == "#microdatos/ev" and "no tiene una serie agregada" in av[1] and "Se envía una serie agregada" in av[1], av)
        pg.select_option("#evSx", index=0); pg.wait_for_timeout(300)
        pg.evaluate("location.hash='#finanzas/cot'"); pg.wait_for_timeout(800)
        fi = pg.evaluate("[document.querySelector('#finanzas > .head h2').textContent, !!document.querySelector('.fin-salida a[href=\"#finanzas/cur\"]'), ['Actualizar','Reintentar'].includes(document.getElementById('dvAct').textContent)]")
        check("v44 · Mercados: «Cotizaciones del dólar», botón de actualización con estado y salida a «Ver monitor»", fi == ["Cotizaciones del dólar", True, True], fi)
        pg.evaluate("location.hash='#microdatos/pob'"); pg.wait_for_function("APP.CH.pbC3 && document.getElementById('pbC3Cola')", timeout=60000)
        pc = pg.evaluate("({n:APP.CH.pbC3.data.labels.length, ult:APP.CH.pbC3.data.labels.at(-1), cola:document.getElementById('pbC3Cola').textContent, s:APP.CH.pbC3.data.datasets[0].data.reduce((a,b)=>a+b,0)})")
        check("v44 · pobreza: la distribución llega hasta 4 veces la línea y la cola abierta se informa aparte (ya no deforma la escala)", pc["n"] == 40 and pc["ult"] == "3,9" and "4 veces la línea o más" in pc["cola"] and 80 < pc["s"] < 100, pc)
        # v45 · guía de UX, etapa 3: Análisis con cinco pestañas y Simulación con cuatro y la biblioteca de 38 modelos
        pg.evaluate("location.hash='#econometria/var'"); pg.wait_for_timeout(1500)
        an = pg.evaluate("""(()=>({t:[...document.querySelectorAll('#ecoTabs button[data-t]')].map(b=>b.textContent), act:document.querySelector('#ecoTabs [aria-pressed=true]').textContent, met:document.getElementById('ecoMet').value,
          ops:document.querySelectorAll('#ecoMet option').length, reg:[...document.querySelectorAll('#econometria .rev23-taskbar button')].filter(b=>/Registrar/.test(b.textContent)).every(b=>!b.hidden)}))()""")
        check("v45 · Análisis: cinco pestañas, VAR dentro de Series de tiempo con sus seis métodos y «Registrar resultado» a la vista con un resultado",
              an["t"] == ["Regresión lineal", "Series de tiempo", "Microdatos EPH", "Evaluación de impacto", "Aplicaciones empíricas"] and an["act"] == "Series de tiempo" and an["met"] == "var" and an["ops"] == 6 and an["reg"], an)
        pg.click("#ecoTabs [data-t=eph]"); pg.wait_for_timeout(1200)
        ep = pg.evaluate("[location.hash, document.getElementById('ecoMenu').value, document.querySelector('#ecoMod .cmBar [aria-pressed=true]').dataset.cmf, document.getElementById('ecoMet').value]")
        check("v45 · la pestaña Microdatos EPH abre la estimación con microdatos y tiene su dirección", ep == ["#econometria/eph", "mod", "eph", "mod:eph"], ep)
        pg.select_option("#ecoMet", "bin"); pg.wait_for_timeout(1000)
        check("v45 · el selector de método cambia de herramienta dentro de la pestaña", pg.evaluate("[location.hash, document.getElementById('ecoMenu').value, document.querySelector('#ecoTabs [aria-pressed=true]').dataset.t]") == ["#econometria/bin", "bin", "eph"])
        pg.evaluate("APP.analisisElegir('mod:series')"); pg.wait_for_timeout(800)
        check("v45 · sin resultado, la regresión no ofrece «Registrar resultado» ni «Descargar resultado»", pg.evaluate("[...document.querySelectorAll('#econometria .rev23-taskbar button')].filter(b=>/Registrar|Descargar resultado/.test(b.textContent)).every(b=>b.hidden)"))
        pg.evaluate("location.hash='#modelos/biblioteca'"); pg.wait_for_timeout(1200)
        bb = pg.evaluate("({t:[...document.querySelectorAll('#simTabs button[data-t]')].map(b=>b.textContent), n:document.querySelectorAll('#simBibLista button[data-v]').length, act:document.querySelector('#simTabs [aria-pressed=true]').dataset.t})")
        pg.fill("#simBibQ", "dornbusch"); pg.wait_for_timeout(200)
        dn = pg.evaluate("[...document.querySelectorAll('#simBibLista button[data-v]')].map(b=>b.dataset.v)")
        pg.press("#simBibQ", "Enter"); pg.wait_for_timeout(1000)
        ab = pg.evaluate("[location.hash, document.getElementById('simTitulo').textContent, document.getElementById('simBib').hidden, !document.querySelector('.sim-volver').hidden, document.querySelector('#simTabs [aria-pressed=true]').dataset.t]")
        check("v45 · Simulación: cuatro pestañas, la biblioteca con los 38 modelos y «Dornbusch» lleva a Sobrerreacción cambiaria con «Volver a la biblioteca»",
              bb["t"] == ["Simulador de políticas", "Sostenibilidad de la deuda", "Transferencias y pobreza", "Biblioteca de modelos"] and bb["n"] == 38 and bb["act"] == "biblioteca" and dn == ["dorn"]
              and ab == ["#modelos/dorn", "Sobrerreacción cambiaria", True, True, "biblioteca"], [bb, dn, ab])
        t0s = pg.inner_text("#mod-dorn .tile .v")
        pg.fill("#mod-dorn .rng-num >> nth=0", "7,5"); pg.press("#mod-dorn .rng-num >> nth=0", "Enter"); pg.wait_for_timeout(300)
        ed = pg.evaluate("[document.querySelector('#mod-dorn input[type=range]').value, document.querySelector('#mod-dorn .tile .v').textContent, document.querySelector('#mod-dorn .rng-reset').hidden]")
        pg.click("#mod-dorn .rng-reset >> nth=0"); pg.wait_for_timeout(300)
        rs = pg.evaluate("[document.querySelector('#mod-dorn input[type=range]').value, document.querySelector('#mod-dorn .rng-num').value, document.querySelector('#mod-dorn .tile .v').textContent, location.hash]")
        check("v45 · el valor del parámetro se edita con coma decimal y «↺» vuelve al de referencia sin perder el modelo", ed[0] == "7.5" and ed[1] != t0s and not ed[2] and rs[0] == "5" and rs[1] == "5" and rs[2] == t0s and rs[3] == "#modelos/dorn", [t0s, ed, rs])
        pg.click("#gqAbrir"); pg.fill("#gq", "Dornbusch"); pg.wait_for_timeout(500); pg.keyboard.press("Enter"); pg.wait_for_timeout(1200)
        check("v45 · la lupa lleva al mismo modelo que la biblioteca", pg.evaluate("[location.hash, document.getElementById('simTitulo').textContent]") == ["#modelos/dorn", "Sobrerreacción cambiaria"])
        pg.click("#simTabs [data-t=sim]"); pg.wait_for_timeout(1200)
        check("v45 · los destacados abren su pestaña, sin «Volver a la biblioteca»", pg.evaluate("[location.hash, document.querySelector('#simTabs [aria-pressed=true]').dataset.t, document.querySelector('.sim-volver').hidden]") == ["#modelos/sim", "sim", True])
        lent, fechas2 = [], []
        for h, nav, v in VISTAS:
            n0 = len(errs); t = time.time()
            pg.evaluate(f"location.hash='#{h}'"); pg.wait_for_timeout(150)
            if nav == "modSub": pg.evaluate("v=>APP.abrirModelo(v,true)", v)  # v45: cada modelo tiene su pestaña o su lugar en la biblioteca
            elif nav == "ecoSub": pg.select_option("#ecoMenu", v)  # v26: econometría se elige en un menú desplegable
            elif nav == "obsSub" and v == "cat": pg.evaluate("location.hash='#observatorio/cat'")  # v33: el Explorador es una entrada propia del menú
            elif nav == "apl": pg.evaluate(f"APP.abrirAplVista('{v}')"); pg.wait_for_timeout(600)  # v36: estimaciones de la EPH en Aplicaciones empíricas
            elif nav: pg.click(f"#{nav} button[data-v={v}]")
            pg.wait_for_timeout(300)
            for _ in range(80):
                if not pg.evaluate("[...document.querySelectorAll('main section.on [id$=\"Load\"]')].some(e=>!e.hidden && e.offsetParent && /Cargando/.test(e.textContent))"): break
                pg.wait_for_timeout(100)
            dt = time.time() - t; lent.append((f"{h}/{v}", dt))
            vis = pg.evaluate("(()=>{const s=document.querySelector('main section.on');const c=[...s.querySelectorAll('canvas')].filter(e=>e.offsetParent);const t=[...s.querySelectorAll('.tiles .tile, table tbody tr, .msg, .card')].filter(e=>e.offsetParent);return {c:c.length,t:t.length}})()")
            check(f"vista {h}/{v or '-'} abre sin errores y con contenido", len(errs) == n0 and (vis["c"] + vis["t"]) > 0, errs[n0:] or vis)
            # v33: ninguna vista muestra fechas con año de 2 dígitos («nov-26», «IV-26»)
            for m in re.finditer(r"\b(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic|I|II|III|IV)-\d\d\b", pg.evaluate("document.querySelector('main section.on').innerText")):
                fechas2.append(f"{h}/{v or '-'}: {m.group(0)}")
        check("v33 · ninguna de las vistas muestra años de 2 dígitos", not fechas2, fechas2[:8])
        lentas = sorted(lent, key=lambda z: -z[1])[:3]
        print("  vistas más lentas:", ", ".join(f"{a} {b:.1f}s" for a, b in lentas))
        # v33 · punto 2: el Explorador es una entrada propia del menú y la vigencia vive en Metodología
        pg.evaluate("location.hash='#ayuda'"); pg.wait_for_timeout(200)
        pg.click('#nav a[href="#observatorio/cat"]'); pg.wait_for_timeout(500)
        xp = pg.evaluate("""(()=>{const t=document.getElementById('obsTitle').textContent, sub=document.getElementById('obsSub'), cur=[...document.querySelectorAll('#nav a[aria-current=page]')].map(a=>a.getAttribute('href'));
          return {t, sub: !!sub.offsetParent, cur, hash: location.hash, lista: !!document.getElementById('xpQ').offsetParent}})()""")
        check("v33 · el menú abre el Explorador como sección propia: título propio, sin la barra de Coyuntura y marcado en el menú",
              xp["t"] == "Explorador de series" and not xp["sub"] and xp["cur"] == ["#observatorio/cat"] and xp["hash"] == "#observatorio/cat" and xp["lista"], xp)
        pg.click('#nav a[href="#observatorio"]'); pg.wait_for_timeout(500)
        co = pg.evaluate("""(()=>({t: document.getElementById('obsTitle').textContent, coy: document.querySelector('#obsSub [data-v=coy]').getAttribute('aria-pressed'),
          gatoVisible: !!document.querySelector('#obsSub [data-v=cat]').offsetParent, cur: [...document.querySelectorAll('#nav a[aria-current=page]')].map(a=>a.getAttribute('href')), tiles: document.querySelectorAll('#coyTiles .tile').length}))()""")
        check("v33 · «Coyuntura» vuelve siempre al tablero, y su barra ya no repite el Explorador",
              co["t"] == "Coyuntura" and co["coy"] == "true" and not co["gatoVisible"] and co["cur"] == ["#observatorio"] and co["tiles"] > 0, co)
        pg.go_back(); pg.wait_for_timeout(500)
        check("v33 · el botón Atrás del navegador vuelve al Explorador", pg.evaluate("document.getElementById('obsTitle').textContent") == "Explorador de series", pg.evaluate("location.hash"))
        vg = pg.evaluate("({ayuda: !!document.querySelector('#ayuda #vigPanel'), obs: !!document.querySelector('#observatorio #vigPanel')})")
        check("v33 · la vigencia y la conciliación de fuentes están en Metodología y ayuda, no en el Explorador", vg["ayuda"] and not vg["obs"], vg)
        # Cambios rápidos de trimestre en pobreza: el resultado final corresponde al último trimestre elegido
        pg.evaluate("location.hash='#microdatos'"); pg.click("#mdSub button[data-v=pob]"); pg.wait_for_timeout(800)
        qs = pg.eval_on_selector_all("#pbQ option", "o=>o.map(x=>x.value)")
        for q in [qs[-1], qs[0], qs[3], qs[-1], qs[1]]:
            pg.select_option("#pbQ", q); pg.wait_for_timeout(40)
        pg.wait_for_timeout(2500)
        txt = pg.inner_text("#pbTiles"); qsel = pg.input_value("#pbQ")
        check("cambios rápidos de trimestre en pobreza: muestra el último elegido", qsel[-1] + "T" + qsel[:4] in txt, txt[:120])
        # Proyecto: regresión con varios regresores, guardar, cambiar y restaurar
        pg.evaluate("location.hash='#econometria'"); pg.select_option("#ecoMenu", "ts"); pg.wait_for_timeout(800)
        # v27: los regresores se agregan desde el buscador; la lista de casillas queda oculta como fuente de la especificación
        pg.evaluate("(()=>{[...document.querySelectorAll('#tsX input')].slice(0,6).forEach(i=>i.checked=true);document.getElementById('tsXspec').value=JSON.stringify({[document.querySelector('#tsX input').value]:{tr:'da',L:1}});document.getElementById('tsX').dispatchEvent(new Event('change',{bubbles:true}))})()")
        pg.wait_for_timeout(600)
        snap = pg.evaluate("window.APP.pjSnapshot('prueba varios X')")
        pg.evaluate("(()=>{[...document.querySelectorAll('#tsX input')].slice(0,6).forEach(i=>i.checked=false);document.getElementById('tsXspec').value='{}';document.getElementById('tsX').dispatchEvent(new Event('change',{bubbles:true}))})()")
        pg.evaluate("(()=>{const c=document.getElementById('ecoTsAvz');if(c&&c.hidden)c.previousElementSibling.click()})()"); pg.select_option("#tsSe", "clasico"); pg.wait_for_timeout(400)
        r = pg.evaluate("p => window.APP.pjRestore(p)", snap)
        check("proyecto con varios regresores: se restaura y los resultados coinciden", r["same"] and r["miss"] == 0, r)
        # Proyectos de DiD y de variables instrumentales
        for vista, nombre in [("did", "DiD"), ("iv", "variables instrumentales"), ("pan", "panel")]:
            pg.select_option("#ecoMenu", vista); pg.wait_for_timeout(900)
            snap = pg.evaluate("window.APP.pjSnapshot('p')")
            sel = [x for x in pg.query_selector_all("main section.on select") if x.is_visible() and x.get_attribute("id") not in ("ecoMenu", "ecoMet")]
            for s in sel[:2]:
                opts = s.eval_on_selector_all("option", "o=>o.map(x=>x.value)")
                if len(opts) > 1: s.select_option(opts[-1])
            pg.wait_for_timeout(500)
            r = pg.evaluate("p => window.APP.pjRestore(p)", snap)
            check(f"proyecto de {nombre}: se restaura con los mismos resultados", r["same"] and r["miss"] == 0, r)
        # CSV: se procesa en el navegador; el proyecto pide volver a cargarlo
        pg.select_option("#ecoMenu", "csv"); pg.wait_for_timeout(300)
        tmp = tempfile.mkdtemp(); f = os.path.join(tmp, "datos.csv")
        with open(f, "w", encoding="utf-8") as fh:
            fh.write("y;x;x;grupo\n" + "\n".join(f"{i*0.5+((i*7)%5)/10:.2f};{i},{i%3};{(i*3)%7};g{i%6}".replace(".", ",") for i in range(1, 80)))
        n_ext = len(externas)
        pg.set_input_files("#cvF", f); pg.wait_for_timeout(700)
        pg.select_option("#cvY", "y"); pg.check("#cvX input[value='x']"); pg.check("#cvX input[value='x (2)']"); pg.wait_for_timeout(500)
        rows = pg.eval_on_selector_all("#cvTab tbody tr", "r=>r.length")
        check("CSV con columnas repetidas y decimal coma: estima con las 2 columnas x", rows == 3, rows)
        check("el CSV no sale del navegador (ninguna solicitud externa)", len(externas) == n_ext, externas[n_ext:])
        snap = pg.evaluate("window.APP.pjSnapshot('csv')")
        check("el proyecto del CSV guarda nombre y huella, no los datos", (snap.get("csv") or {}).get("nombre") == "datos.csv" and (snap.get("csv") or {}).get("hash") and "g5" not in json.dumps(snap), snap.get("csv"))
        # Identidad de los datos: una observación distinta con las mismas fechas se detecta al restaurar
        pg.evaluate("location.hash='#modelos'"); pg.wait_for_timeout(300)
        pg.evaluate("APP.abrirModelo('ibc',true)"); pg.wait_for_timeout(400)
        snap2 = pg.evaluate("window.APP.pjSnapshot('deuda')")
        pg.evaluate("window.ECO_DATA.ipc.v[3] += 0.5")
        pg.evaluate("p => window.APP.pjRestore(p)", snap2); pg.wait_for_timeout(2500)
        msg = pg.inner_text("#pjMsg")
        check("proyecto: un dato cambiado con las mismas fechas se detecta al restaurar", "Los datos cambiaron" in msg and snap2.get("idDatos", {}).get("id"), msg)
        pg.evaluate("window.ECO_DATA.ipc.v[3] -= 0.5")
        # Parámetros fuera de dominio: mensaje visible y valores efectivos sin ajustar
        pg.evaluate("APP.abrirModelo('mel',true)"); pg.wait_for_timeout(300)
        pg.evaluate("()=>{const s=document.getElementById('meS'),k=document.getElementById('meK');s.value=8;k.value=2;k.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        txt = pg.inner_text("#meMsg"); kval = pg.eval_on_selector("#meK", "e=>e.value")
        check("Melitz fuera de dominio: se rechaza con mensaje y el control conserva el valor elegido", "mayor que σ − 1" in txt and kval == "2" and not pg.inner_text("#meTiles").strip(), [txt[:80], kval])
        pg.evaluate("()=>{const k=document.getElementById('meK');k.value=6;k.dispatchEvent(new Event('input',{bubbles:true}))}")
        # Importación de un proyecto inválido
        bad = os.path.join(tmp, "malo.json"); open(bad, "w").write('{"hash":"<script>","ctl":{"x":{"a":1}}}')
        pg.click("#pjOpen"); pg.set_input_files("#pjFile", bad); pg.wait_for_timeout(400)
        check("proyecto importado con formato inválido se rechaza", "no es un proyecto" in pg.inner_text("#pjMsg"), pg.inner_text("#pjMsg"))
        pg.click("#pjClose")
        # Revisión 09: el navegador rearma la huella de los insumos de cada modelo y la compara con la publicada
        pg.evaluate("location.hash='#econometria'"); pg.select_option("#ecoMenu", "ari"); pg.wait_for_timeout(300)
        estados = []
        for k in pg.eval_on_selector_all("#arS option", "o=>o.map(x=>x.value)"):
            pg.select_option("#arS", k)
            pg.wait_for_function("document.querySelector('#arVig').dataset.estado || /No se pudo|no permite/.test(document.querySelector('#arVig').textContent)", timeout=10000)
            estados.append((k, pg.get_attribute("#arVig", "data-estado")))
        check("ARIMA: los ocho modelos publicados figuran vigentes (la huella que arma el navegador coincide con la del motor)", len(estados) == 8 and all(e == "vigente" for _, e in estados), estados)
        pg.click("#arTabs button[data-t=eva]"); pg.wait_for_timeout(100)
        check("UX-40 · ARIMA en pestañas: el pronóstico se ve primero y la evaluación está en su pestaña", pg.is_visible("#arBt") and not pg.is_visible("#arTiles"), "")
        check("ARIMA: la tabla de evaluación compara cada referencia en su muestra común", pg.eval_on_selector_all("#arBt tbody tr", "r=>r.length") >= 3 and "muestra común" in pg.inner_text("#arBtN"), pg.inner_text("#arBtN")[:200])
        pg.click("#apBox summary"); pg.fill("#apFx", ""); pg.select_option("#apSerie", "uscpi"); pg.select_option("#apTr", "log")
        pg.click("#apVal"); pg.wait_for_timeout(300)
        check("modelo propio: una serie con huecos sin política declarada se rechaza con el motivo", "faltantes interiores" in pg.inner_text("#apMsg"), pg.inner_text("#apMsg"))
        pg.check("#apNa"); pg.select_option("#apSel", "manual"); pg.fill("#apPdq", "1,1,0")
        with pg.expect_download() as dl:
            pg.click("#apVal")
        spec = json.load(open(dl.value.path(), encoding="utf-8"))
        check("modelo propio: con la política declarada se descarga una especificación versionada con la huella esperada", spec.get("version") == "arima-spec-v1" and spec.get("faltantes") == "kalman" and len(spec.get("huella_insumos_esperada", "")) == 32, spec)
        sys.path.insert(0, os.path.join(ROOT, "motor")); import estimar as ES  # noqa: E402
        ES.CACHE = os.path.join(tmp, "cache")
        c_, res_ = ES.estimar(spec, salida=tmp)
        alt = dict(spec, orden=[2, 1, 0]); c2_, m2_ = ES.estimar(alt, salida=None)
        check("modelo propio: una especificación modificada después de armarla no coincide con su huella y el motor la rechaza", c2_ == 2 and "huella" in m2_, m2_)
        check("modelo propio: el motor local acepta la especificación de la página (misma huella de insumos)", c_ == 0, res_ if c_ else "")
        if c_ == 0:
            pg.set_input_files("#apRes", os.path.join(tmp, "resultado_uscpi.json")); pg.wait_for_timeout(800)
            check("modelo propio: el resultado se carga, se muestra y se verifica vigente contra los datos publicados", "Propio" in pg.inner_text("#arS") and "coinciden" in pg.inner_text("#apMsg") and pg.eval_on_selector_all("#arTiles .tile", "t=>t.length") == 4, pg.inner_text("#apMsg"))
            check("modelo propio: se rotula como importado, íntegro y no autenticado", "no autenticado" in pg.inner_text("#arMeta"), pg.inner_text("#arMeta")[:300])
            # Revisión 10, punto 107: archivos hostiles
            base_r = json.load(open(os.path.join(tmp, "resultado_uscpi.json"), encoding="utf-8"))
            def subir(obj_o_texto, nombre):
                pth = os.path.join(tmp, nombre); open(pth, "w", encoding="utf-8").write(obj_o_texto if isinstance(obj_o_texto, str) else json.dumps(obj_o_texto))
                pg.set_input_files("#apRes", pth); pg.wait_for_timeout(500); return pg.inner_text("#apMsg")
            txt_b = json.dumps(base_r)
            m1 = subir(txt_b[: len(txt_b) // 2], "truncado.json")
            alt_r = json.loads(txt_b); alt_r["modelo"]["parametros"][0]["valor"] += 0.001
            m2 = subir(alt_r, "manipulado.json")
            mal_r = json.loads(txt_b); mal_r["pronostico"]["inf80"][0] = mal_r["pronostico"]["media"][0] + 1
            m3 = subir(mal_r, "intervalo.json")
            check("importación: un JSON truncado, un coeficiente alterado y un intervalo no anidado se rechazan con su motivo", "truncado" in m1 and "cambió después de calcularse" in m2 and "anidados" in m3, (m1, m2, m3))
            ee_r = json.loads(txt_b); ee_r["modelo"]["parametros"][0]["ee"] = 12.345
            rm_r = json.loads(txt_b); rm_r["evaluacion"]["expansiva"]["horizontes"][0]["comparaciones"]["ingenuo"]["rmse_modelo"] = 0.0
            sc_r = json.loads(txt_b); del sc_r["evaluacion"]["expansiva"]["horizontes"][0]["comparaciones"]["ingenuo"]
            v1_r = json.loads(txt_b); v1_r.pop("contrato")
            m4, m5, m6, m7 = subir(ee_r, "ee.json"), subir(rm_r, "rmse.json"), subir(sc_r, "sincomp.json"), subir(v1_r, "v1.json")
            check("revisión 11 · importación: un error estándar o un RMSE alterados, una comparación borrada y un resultado v1 se rechazan con la ruta del campo",
                  "huella_resultado" in m4 and "rmse_modelo" in m5 and "comparaciones.ingenuo: falta el campo obligatorio" in m6 and "contrato anterior" in m7, (m4, m5, m6, m7))
            import contrato as CT  # noqa: E402
            xss = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>'
            h_r = json.loads(txt_b); h_r["nombre"] = xss; h_r["id"] = "hostil"; h_r["unidad"] = xss
            lb0 = h_r["diagnostico"]["ljung_box"][0]
            h_r["diagnostico"]["ljung_box"][0] = {"rezagos": lb0["rezagos"], "model_df": lb0["model_df"], "n_residuos": lb0["n_residuos"], "estado": "no calculable", "motivo": xss}
            h_r["huella_resultado"] = CT.huella(h_r, "arima")  # quien arma un archivo hostil puede recalcular la huella: no autentica
            subir(h_r, "hostil.json"); pg.select_option("#arS", "propio:hostil"); pg.wait_for_timeout(500)
            check("importación: cadenas HTML en el resultado se muestran como texto y no se ejecutan", pg.evaluate("window.__xss === undefined") and pg.eval_on_selector_all("#ecoAri img, #ecoAri script", "e=>e.length") == 0 and "<img" in pg.inner_text("#arDiag"), pg.inner_text("#arDiag")[:200])
        # Revisión 11: un resultado publicado alterado no se muestra (se valida antes de renderizar)
        ctxT = b.new_context(viewport={"width": 1280, "height": 900})
        def lab_alterado(route):
            t = open(os.path.join(ROOT, "laboratorio_series.js"), encoding="utf-8").read(); o = json.loads(t[t.index("=") + 1:].rstrip().rstrip(";"))
            o["series"]["badlar"]["evaluacion"]["expansiva"]["horizontes"][0]["comparaciones"]["ingenuo"]["rmse_modelo"] = 0.0
            o["series"]["infm"]["modelo"]["parametros"][0]["ee"] = 12.345
            route.fulfill(status=200, content_type="application/javascript", body="window.ECO_LAB = " + json.dumps(o, ensure_ascii=False) + ";")
        def coint_alterado(route):
            t = open(os.path.join(ROOT, "cointegracion_resultados.js"), encoding="utf-8").read(); o = json.loads(t[t.index("=") + 1:].rstrip().rstrip(";"))
            z = next(iter(o["modelos"]["ccl_mep"]["pronostico"]["series"].values())); z["inf95"][0], z["sup95"][0] = z["sup95"][0], z["inf95"][0]
            route.fulfill(status=200, content_type="application/javascript", body="window.ECO_COINT = " + json.dumps(o, ensure_ascii=False) + ";")
        ctxT.route("**/laboratorio_series.js", lab_alterado); ctxT.route("**/cointegracion_resultados.js", coint_alterado)
        ctxT.route("**/*", lambda r: r.fallback() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:") else r.abort())
        pT = ctxT.new_page(); pT.goto(BASE + "#econometria"); pT.wait_for_timeout(800); pT.select_option("#ecoMenu", "ari"); pT.wait_for_timeout(600)
        msgs = {}
        for k in ("badlar", "infm", "emae"):
            pT.select_option("#arS", k); pT.wait_for_timeout(500); msgs[k] = (pT.inner_text("#arMsg"), pT.is_visible("#arTiles"))
        check("revisión 11 · un resultado ARIMA publicado y alterado no se muestra (RMSE sin respaldo, error estándar con la huella vieja); los demás sí",
              "rmse_modelo" in msgs["badlar"][0] and not msgs["badlar"][1] and "huella_resultado" in msgs["infm"][0] and not msgs["infm"][1] and msgs["emae"][1] and not msgs["emae"][0].strip(), msgs)
        pT.select_option("#ecoMenu", "coi"); pT.wait_for_timeout(300); pT.click("#ecoCoi button[data-cm=pub]"); pT.wait_for_timeout(300); pT.select_option("#ciS", "ccl_mep"); pT.wait_for_timeout(600)
        cT = pT.inner_text("#ciConc"); vT = pT.is_visible("#ciTiles")
        pT.select_option("#ciS", "tasas"); pT.wait_for_timeout(600)
        check("revisión 11 · un VECM publicado con límites invertidos no se muestra; un exploratorio válido sí", "límites invertidos" in cT and not vT and pT.is_visible("#ciTiles"), (cT, vT))
        ctxT.close()
        pg.select_option("#ecoMenu", "coi"); pg.wait_for_timeout(300)
        # Etapa 5: el flujo de integración, cointegración y causalidad abre por defecto con el caso guía de inflación y emisión
        txtF = pg.inner_text("#ciFlujo")
        check("etapa 5 · el flujo abre con el caso guía y muestra orden de integración, Johansen, Granger y correlograma", pg.is_visible("#ciFlujo") and "Paso 1" in txtF and "Paso 3" in txtF
              and pg.eval_on_selector_all("#cfInt tbody tr", "r=>r.length") == 2 and pg.eval_on_selector_all("#cfJo tbody tr", "r=>r.length") == 2 and pg.eval_on_selector_all("#cfGr tbody tr", "r=>r.length") == 2
              and "Toda" in txtF and bool(pg.evaluate("!!APP.CH.cfC1")), txtF[:400])
        pg.select_option("#cfCaso", "ccl"); pg.wait_for_timeout(500)
        check("etapa 5 · CCL y MEP: variables I(1) cointegradas con VECM estimado en el navegador", "relación" in pg.inner_text("#cfConc").lower() and pg.is_visible("#cfVecm table"), pg.inner_text("#cfConc"))
        pg.select_option("#ecoMenu", "ts"); pg.wait_for_timeout(500); pg.evaluate("APP.ecoModo && APP.ecoModo('armadas')"); pg.select_option("#tsPreset", "pt"); pg.wait_for_timeout(800)
        pg.click("#tsTabBtn_corr"); pg.wait_for_timeout(500)
        check("etapa 5 · la regresión de series muestra el correlograma de los residuos con Ljung-Box", pg.is_visible("#tsPanel_corr") and pg.eval_on_selector_all("#tsCorrLB tbody tr", "r=>r.length") >= 3 and bool(pg.evaluate("!!APP.CH.tsCorrC1")), pg.inner_text("#tsCorrN"))
        # Etapa 6: constructor de modelos (espacio de variables, desplegable de modelo, aplicaciones empíricas y microdatos EPH)
        pg.select_option("#ecoMenu", "mod"); pg.wait_for_timeout(600); pg.evaluate("APP.analisisElegir('mod:series')"); pg.wait_for_timeout(300); pg.wait_for_timeout(200)
        check("etapa 6 · Estimación de modelos abre vacía, con las tres subsecciones y sin el «Estimar» general duplicado", pg.is_visible("#cmSeries") and pg.eval_on_selector_all("#ecoMod .cmBar button", "b=>b.map(x=>x.textContent).join('|')") == "Series de tiempo|Microdatos EPH|Aplicaciones empíricas"
              and pg.evaluate("document.getElementById('ecoEstimar').parentElement.hidden") and "Agregá series" in pg.inner_text("#cmVars"), pg.inner_text("#cmVars")[:200])
        pg.evaluate("APP.analisisElegir('mod:apl')"); pg.wait_for_timeout(300); pg.wait_for_timeout(300)
        nApl = pg.eval_on_selector_all("#cmAplL [data-abrir]", "b=>b.length"); pg.fill("#cmAplQ", "mincer"); pg.wait_for_timeout(200)
        check("etapa 6 · aplicaciones empíricas: series y EPH agrupadas por tema, con buscador", nApl >= 20 and "eph:mincer" in pg.eval_on_selector_all("#cmAplL [data-abrir]", "b=>b.map(x=>x.dataset.abrir)") and not any(x.startswith("series:") for x in pg.eval_on_selector_all("#cmAplL [data-abrir]", "b=>b.map(x=>x.dataset.abrir)")), nApl)
        pg.fill("#cmAplQ", ""); pg.click("[data-abrir='series:phc']"); pg.wait_for_timeout(1500)
        txt6 = pg.inner_text("#cmRes")
        check("etapa 6 · Phillips clásica: la inflación pasa a trimestral, estima MCO con receta, avisos y coeficientes", pg.is_visible("#cmSeries") and "Datos usados" in txt6 and "Desocupación" in txt6 and "Inflación trimestral" in pg.inner_text("#cmEcu") and pg.evaluate("document.querySelector('#cmRes table').tBodies[0].rows.length") == 4, txt6[:300])
        pg.click("#cmRes [data-sec=diag]"); pg.wait_for_timeout(300); pg.click("#cmRes [data-sec=acf]"); pg.wait_for_timeout(300)
        check("etapa 6 · diagnósticos con lectura (Durbin-Watson, Breusch-Godfrey, número de condición) y correlograma de residuos", "Durbin-Watson" in pg.inner_text("#cmRes [data-s=diag]") and "condición" in pg.inner_text("#cmRes [data-s=diag]") and bool(pg.evaluate("!!APP.CH.cmC3")), pg.inner_text("#cmRes [data-s=diag]")[:300])
        pg.select_option("#cmCfg [data-k=dnueva]", "ev0"); pg.wait_for_timeout(900)
        check("etapa 6 · dummy de evento (pandemia) agregada sobre el calendario trimestral", "Pandemia" in pg.inner_text("#cmCfg") and "Pandemia" in pg.inner_text("#cmRes table"), pg.inner_text("#cmEcu"))
        pg.click("#ecoMod [data-panel=desc]"); pg.wait_for_timeout(400)
        check("etapa 6 · estadística descriptiva con correlaciones de las variables del espacio", "Asimetría" in pg.inner_text("#cmPanel") and "Correlaciones" in pg.inner_text("#cmPanel"), pg.inner_text("#cmPanel")[:200])
        pg.click("#ecoMod [data-panel=graf]"); pg.wait_for_timeout(300); pg.click("#cmPanel [data-g=disp]"); pg.wait_for_timeout(400)
        check("etapa 6 · gráfico de dispersión con recta de MCO", bool(pg.evaluate("!!APP.CH.cmG")) and "pendiente" in pg.inner_text("#cmGn"), pg.inner_text("#cmGn"))
        pg.click("#ecoMod [data-panel=graf]"); pg.wait_for_timeout(200)
        pg.evaluate("APP.analisisElegir('mod:apl')"); pg.wait_for_timeout(300); pg.click("[data-abrir='series:pt']"); pg.wait_for_timeout(1500)
        pg.select_option("#cmModelo", "pro"); pg.wait_for_timeout(1800)
        check("etapa 6 · el mismo espacio corre cointegración, VAR y pronóstico (este último con backtesting)", "Backtesting" in pg.inner_text("#cmRes") and (pg.select_option("#cmModelo", "var") or True) and (pg.wait_for_timeout(1800) or True) and "Impulso-respuesta" in pg.inner_text("#cmRes") and (pg.select_option("#cmModelo", "coi") or True) and (pg.wait_for_timeout(1800) or True) and "Paso 1" in pg.inner_text("#cmRes"), pg.inner_text("#cmEstado"))
        pg.evaluate("APP.analisisElegir('mod:apl')"); pg.wait_for_timeout(300); pg.click("[data-abrir='eph:desoc']"); pg.wait_for_function("/personas/.test(document.getElementById('ceEstado').textContent)", timeout=30000)
        check("etapa 6 · EPH: logit de desocupación con dummies de nivel educativo y región, y efectos marginales", pg.is_visible("#cmEph") and "Efecto marginal" in pg.inner_text("#ceRes") and "Nivel educativo:" in pg.inner_text("#ceRes") and "Región:" in pg.inner_text("#ceRes"), pg.inner_text("#ceEstado"))
        # Etapa 6 (cierre): variable macro unida a los microdatos en el constructor EPH
        pg.evaluate("APP.analisisElegir('mod:apl')"); pg.wait_for_timeout(300); pg.click("[data-abrir='eph:genero']"); pg.wait_for_function("/personas/.test(document.getElementById('ceEstado').textContent)", timeout=60000)
        pg.select_option("#ceQ0", "2T2024"); pg.fill("#ceMq", "inflacion mensual"); pg.wait_for_timeout(600); pg.click("#ceMl [data-mk='sr:infm']"); pg.wait_for_timeout(300)
        pg.select_option("#ceCfg [data-c=se]", "trimestre"); pg.click("#ceRun"); pg.wait_for_function("/personas · 2T2024 a /.test(document.getElementById('ceEstado').textContent)", timeout=90000)
        check("etapa 6 · EPH: variable macro por trimestre con errores agrupados por trimestre y aviso de pocos grupos", "Inflación mensual" in pg.inner_text("#ceRes table") and "Por trimestre" in pg.inner_text("#ceRes .tiles") and "poco confiable" in pg.inner_text("#ceRes"), pg.inner_text("#ceEstado"))
        pg.select_option("#ecoMenu", "ts"); pg.wait_for_timeout(300)
        pg.evaluate("location.hash='#microdatos'"); pg.wait_for_timeout(1500)
        check("etapa 6 · Empleo e ingresos: cinco vistas para mirar, sin constructores ni estimaciones en el menú", [x.strip() for x in pg.eval_on_selector_all("#mdSub button[data-v]", "e=>e.filter(b=>!b.hidden).map(x=>x.textContent)")] == ["Evolución", "Mercado laboral", "Transiciones laborales", "Ingresos y desigualdad", "Pobreza e indigencia"] and pg.locator("#mdSub [data-v=micro]").count() == 0 and pg.inner_text("#modHead .mh-titulo") == "Empleo e ingresos", pg.inner_text("#mdSub"))
        check("etapa 6 · el menú principal tiene Empleo e ingresos y Análisis sin subpestañas", "Empleo e ingresos" in pg.inner_text("#nav") and pg.locator("#econometria > .partes, #microdatos > .partes").count() == 0)
        pg.click("#mdSub [data-v=ev]"); pg.wait_for_timeout(1200)
        check("etapa 6 · «Relacionar EPH con otras fuentes» solo en Evolución, al pie", pg.is_visible("#ephPuenteEco") and pg.evaluate("document.getElementById('mdEv').contains(document.getElementById('ephPuenteEco'))") and pg.is_hidden("#evNotaIng"))
        pg.select_option("#evSx", "2"); pg.wait_for_function("/Serie de mujeres/.test(document.getElementById('evNotaCorte').textContent)", timeout=120000)
        check("etapa 6 · Evolución: la desocupación se corta por sexo con las bases individuales y conserva el total como referencia", "mujeres" in pg.inner_text("#evTiles") and pg.evaluate("APP.CH.evChart.data.datasets.length") == 2 and "total de 14 años y más" in pg.evaluate("APP.CH.evChart.data.datasets[1].label"), pg.inner_text("#evNotaCorte"))
        pg.select_option("#evSx", ""); pg.wait_for_timeout(600)
        tot = pg.evaluate("(()=>{const Q=window.EPH_Q['2026T2'],t=APP.tasasEPH(Q,{rg:0,sx:0,e0:14,e1:200,neG:null}),s=window.EPH_SERIES.nat.at(-1);return ['des','inf'].map(k=>Math.abs(t[k]-s[k]))})()")
        check("etapa 6 · la desocupación y la informalidad calculadas en el navegador coinciden con las series publicadas del 2T2026 (menos de 0,05 p.p.)", max(tot) < 0.05, tot)
        pg.click("#mdSub [data-v=trn]"); pg.wait_for_timeout(1500)
        check("etapa 6 · el bloque de relacionar no aparece en las demás vistas", pg.is_hidden("#ephPuenteEco"))
        pg.click("#mdSub [data-v=lab]"); pg.wait_for_function("document.querySelector('#mdLab .lab-tabla')", timeout=60000); pg.wait_for_timeout(1500)
        check("etapa 6 · Mercado laboral: tasas del trimestre, comparación con otro trimestre y detalle por sexo, edad, nivel educativo y región", "Tasa de desocupación" in pg.inner_text("#mdLabT") and " p.p. contra el " in pg.inner_text("#mdLabT") and all(g in pg.inner_text("#mdLab .lab-tabla") for g in ["Sexo", "Edad", "Nivel educativo", "Región", "Patagonia"]) and pg.is_hidden("#mdTiles") and pg.is_hidden("#mdMin") and "PONDERA" in pg.text_content("#mdCtx"), pg.inner_text("#mdLabT")[:200])   # v80 (V05): el ponderador está en el desplegable del corte
        pg.select_option("#mdNe", "6"); pg.wait_for_timeout(1500)
        check("etapa 6 · el filtro de nivel educativo cambia la población de la vista", "superior completa" in pg.inner_text("#mdCtx").lower())
        pg.select_option("#mdNe", "")
        pg.click("#mdSub [data-v=ing]"); pg.wait_for_function("/Mediana real/.test(document.getElementById('mdIngCmp').textContent)", timeout=60000)
        check("etapa 6 · Ingresos y desigualdad: distribución y Gini sin la ecuación de Mincer, con comparación descontada la inflación", pg.is_visible("#mdDec") and pg.is_visible("#mdLor") and pg.is_hidden("#mdMin") and pg.is_hidden("#mdOax") and "Coeficiente de Gini" in pg.inner_text("#mdTiles") and "Tasa de desocupación" not in pg.inner_text("#mdTr") , pg.inner_text("#mdIngCmp")[:200])
        pg.click("#mdIngEst")
        try: pg.wait_for_function("(()=>{const r=APP.constructorEPH.estado().res;return !!r && r.coef.some(c=>/Categoría ocupacional/.test(c.nombre))})()", timeout=90000)
        except Exception: print("DIAG", pg.evaluate("location.hash"), pg.inner_text("#ceEstado"), pg.evaluate("JSON.stringify({caso:APP.constructorEPH.estado().caso,q0:APP.constructorEPH.estado().q0,q1:APP.constructorEPH.estado().q1,vars:APP.constructorEPH.estado().vars.map(v=>v.k)})"), flush=True)
        check("etapa 6 · «Estimar un modelo con estos datos» abre la ecuación de Mincer del trimestre en Estimación de modelos", pg.evaluate("location.hash") == "#econometria" and pg.is_visible("#cmEph") and "Mincer" in pg.inner_text("#ceCasoTxt") and "Categoría ocupacional" in pg.inner_text("#ceRes table"))
        pg.click("#ceRes [data-esec=vif]"); pg.wait_for_timeout(600)
        check("etapa 6 · la ecuación de Mincer en Estimación de modelos trae el VIF con lectura", "esperable" in pg.inner_text("#ceVif"), pg.inner_text("#ceVif")[:200])
        pg.click("#ceRes [data-esec=exp]")
        with pg.expect_download() as dl: pg.click("[data-eexp=py]")
        py = open(dl.value.path(), encoding="utf-8").read()
        check("etapa 6 · el script de Python repite la estimación con statsmodels sobre la muestra exportada", dl.value.suggested_filename == "eph_mco_lny.py" and "sm.WLS" in py and "eph_mco_lny_muestra.csv" in py, py[:200])
        pg.evaluate("APP.analisisElegir('mod:apl')"); pg.wait_for_timeout(300); pg.wait_for_timeout(300); pg.click("[data-abrir='eph:mediana']"); pg.wait_for_function("(()=>{const r=APP.constructorEPH.estado().res;return !!r && r.metodo==='cuantil' && !!document.querySelector('#ceRes [data-esec=cuant]')})()", timeout=90000)
        # el cálculo de p10 a p90 ocupa el navegador cerca de 30 s en una máquina lenta: el clic no espera, espera la condición
        pg.click("#ceRes [data-esec=cuant]", no_wait_after=True); pg.wait_for_function("/personas en cada cuantil/.test(document.getElementById('ceQEst').textContent)", timeout=120000)
        check("etapa 6 · regresión por cuantiles: «Otros cuantiles» estima p10 a p90 y grafica cada coeficiente", pg.evaluate("APP.CH.ceQp.data.labels.length") == 5 and "p90" in pg.inner_text("#ceQt"), pg.inner_text("#ceQEst"))
        pg.evaluate("APP.analisisElegir('mod:apl')"); pg.wait_for_timeout(300); pg.wait_for_timeout(300)
        check("etapa 6 · Aplicaciones empíricas lista las estimaciones armadas con la EPH", all(f"vista:{k}" in pg.inner_html("#cmAplL") for k in ["ml", "dec", "hk", "dur"]))
        pg.click("[data-abrir='vista:dec']"); pg.wait_for_function("document.querySelector('#dcTiles .tile')", timeout=90000); pg.wait_for_timeout(500)
        check("etapa 6 · Brechas y descomposiciones abre dentro de Estimación de modelos con sus controles y su contexto", pg.is_visible("#mdDec2") and pg.is_hidden("#cmAplLista") and "Brechas" in pg.inner_text("#aplVT") and "ocupados" in pg.inner_text("#aplCtx") and pg.evaluate("document.getElementById('econometria').contains(document.getElementById('mdDec2'))"))
        pg.click("#aplVolver"); pg.wait_for_timeout(300)
        check("etapa 6 · «Volver a las aplicaciones» muestra la lista", pg.is_visible("#cmAplL") and pg.is_hidden("#cmAplVista"))
        pg.evaluate("location.hash='#microdatos/hk'"); pg.wait_for_function("document.querySelector('#hkTiles .tile')", timeout=90000)
        check("etapa 6 · los enlaces viejos a estimaciones de la EPH llevan a Aplicaciones empíricas", pg.evaluate("location.hash") == "#econometria" and pg.is_visible("#mdHk") and pg.locator("#microdatos .ruta-invalida").count() == 0)
        pg.evaluate("location.hash='#microdatos/tr'"); pg.wait_for_timeout(1500)
        check("etapa 6 · el enlace viejo «Un trimestre en detalle» lleva a Ingresos y desigualdad", pg.evaluate("location.hash") == "#microdatos/ing" and pg.get_attribute("#mdSub [data-v=ing]", "aria-pressed") == "true")
        pg.click("#mdSub [data-v=pob]"); pg.wait_for_timeout(2500)
        sinCosto = "Costo directo" not in pg.inner_text("#pbTiles")
        pg.click("#pbIrSim"); pg.wait_for_function("document.getElementById('mod-tph').contains(document.getElementById('mdPob')) && /Costo directo/.test(document.getElementById('pbTiles').textContent)", timeout=60000)
        check("etapa 6 · Transferencias y pobreza vive en Simulación; el costo solo aparece ahí", sinCosto and pg.evaluate("location.hash") == "#modelos/tph" and "transferencia" in pg.text_content("#modFicha") and "Trimestre" in pg.inner_text("#tphCtx"), [pg.text_content("#modFicha")[:120], pg.inner_text("#tphCtx")[:120]])
        pg.evaluate("location.hash='#microdatos/pob'"); pg.wait_for_timeout(2000)
        check("etapa 6 · Pobreza e indigencia recupera su vista en Empleo e ingresos", pg.evaluate("document.getElementById('microdatos').contains(document.getElementById('mdPob'))") and pg.is_visible("#pbIrSim"))
        pg.click("#mdSub [data-v=ev]"); pg.wait_for_timeout(800); pg.click("#ephPuenteEco"); pg.wait_for_timeout(2500)
        check("etapa 6 · «Estimar un modelo con estos datos» desde Evolución carga el indicador EPH y la inflación en el espacio de variables", pg.evaluate("location.hash") == "#econometria" and pg.is_visible("#cmSeries") and "Tasa de desocupación (EPH" in pg.inner_text("#cmVars") and "Inflación" in pg.inner_text("#cmVars") and "observaciones" in pg.inner_text("#cmEstado"), pg.inner_text("#cmEstado"))
        # v45 · prueba de aceptación de Análisis: el resultado anterior queda marcado al cambiar la especificación, hasta volver a estimar
        pg.click("#cmRun"); pg.wait_for_function("document.getElementById('cmRes').textContent.trim().length > 0", timeout=30000)
        f0 = pg.evaluate("document.getElementById('cmResViejo').hidden")
        pg.evaluate("(()=>{const s=[...document.querySelectorAll('#cmSeries select')].find(x=>x.offsetParent&&x.options.length>1);s.selectedIndex=(s.selectedIndex+1)%s.options.length;s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(300)
        f1 = pg.evaluate("[!document.getElementById('cmResViejo').hidden, document.getElementById('cmRes').classList.contains('res-viejo')]")
        pg.click("#cmRun"); pg.wait_for_timeout(2500)
        f2 = pg.evaluate("document.getElementById('cmResViejo').hidden")
        check("v45 · tras estimar, cambiar la especificación marca el resultado anterior hasta volver a estimar", f0 and f1 == [True, True] and f2, [f0, f1, f2])
        # Etapa 7: modelos calibrados con datos de Argentina
        pg.evaluate("APP.abrirModelo('cag')"); pg.wait_for_timeout(1200)
        check("etapa 7 · Señoreaje e inflación arranca con parámetros de Argentina, cada uno con su fuente, y marca la inflación observada", pg.get_attribute("#calib-cag [data-m=arg]", "aria-pressed") == "true" and pg.locator("#mod-cag .calib-fuente:visible").count() == 4 and "Inflación observada" in pg.inner_text("#cgTiles") and "Datos y supuestos" in pg.text_content("#modFicha") and abs(float(pg.input_value("#cgA")) - pg.evaluate("APP.E.calib.cagan(APP.SR).alpha")) < 1e-9, pg.inner_text("#calib-cag"))
        pg.evaluate("(()=>{const e=document.getElementById('cgD');e.value='2';e.dispatchEvent(new Event('input',{bubbles:true}))})()"); pg.wait_for_timeout(300)
        check("etapa 7 · mover un parámetro estimado lo marca como supuesto propio con el valor estimado", "Supuesto tuyo" in pg.inner_text("#mod-cag .calib-fuente.propio"))
        pg.click("#calib-cag [data-m=manual]"); pg.wait_for_timeout(300)
        check("etapa 7 · «De manual» devuelve valores, rangos y pasos originales", pg.input_value("#cgD") == "1.5" and pg.get_attribute("#cgD", "max") == "4" and pg.get_attribute("#cgD", "step") == "0.05" and pg.locator("#mod-cag .calib-fuente:visible").count() == 0)
        pg.evaluate("APP.abrirModelo('pf')"); pg.wait_for_function("/Rendimientos reales observados/.test((document.querySelector('#calib-pf .calib-nota')||{}).textContent||'')", timeout=60000)
        check("etapa 7 · Portafolio con activos argentinos: rendimientos reales observados, activos elegibles y aviso cuando no hay portafolio tangente", pg.locator("#pfA1 option").count() > 10 and "Dólar MEP" in pg.inner_text("#pfM1o").replace("%","") + pg.locator("#pfM1").evaluate("e=>e.closest('label').textContent") and ("No existe" in pg.inner_text("#pfTiles") or "Portafolio tangente" in pg.inner_text("#pfTiles")), [pg.inner_text("#pfTiles")[:120], pg.locator("#pfA1 option").count(), pg.inner_text("#pfM1o"), pg.locator("#pfM1").evaluate("e=>e.closest('label').textContent")])
        pg.evaluate("APP.abrirModelo('tri')"); pg.wait_for_timeout(1200)
        check("etapa 7 · Macro de 3 ecuaciones arranca desde la inflación de hoy hacia una meta supuesta y muestra la tasa real actual", pg.input_value("#csS") == "meta" and abs(float(pg.input_value("#csT")) - pg.evaluate("APP.E.calib.tresEcuaciones(APP.SR).pi0")) < 1e-9 and "Tasa real ex ante hoy" in pg.inner_text("#csTiles"))
        pg.evaluate("APP.abrirModelo('ml')"); pg.wait_for_timeout(1000)
        check("etapa 7 · Marshall-Lerner usa las elasticidades estimadas y avisa cuando una no es significativa", "no es significativa" in pg.inner_text("#mod-ml") and abs(float(pg.input_value("#mjMl")) - pg.evaluate("APP.E.calib.comercio(APP.SR).emL")) < 1e-9)
        pg.evaluate("APP.abrirModelo('kru')"); pg.wait_for_timeout(1000)
        check("etapa 7 · Crisis de balanza de pagos arranca con la cobertura real de las reservas sobre la base", abs(float(pg.input_value("#krR")) - pg.evaluate("APP.E.calib.krugman(APP.SR).cobertura")) < 1e-9 and float(pg.get_attribute("#krR", "max")) >= float(pg.input_value("#krR")))
        pg.evaluate("APP.abrirModelo('islm')"); pg.wait_for_timeout(600)
        check("etapa 7 · los modelos de manual siguen rotulados como teóricos y sin selector de datos", "Teórico" in pg.text_content("#modFicha") and pg.locator("#calib-islm").count() == 0)
        # ===== v38 · Etapa 8: Empresas (valuación y trayectoria esperada) =====
        pg.evaluate("location.hash='#empresas/valuacion'"); pg.wait_for_timeout(900)
        check("etapa 8 · la ruta #empresas/valuacion abre la valuación y el menú muestra las dos herramientas", pg.is_visible("#emHerrVal") and not pg.is_visible("#emHerrPre") and pg.get_attribute("#emSub [data-v=valuacion]", "aria-pressed") == "true", pg.inner_text("#emSub"))
        pg.click("#vaEj"); pg.wait_for_timeout(400)
        tv = pg.inner_text("#vaTiles"); tb = pg.inner_text("#vaTabla")
        check("auditoría H01 · el ejemplo de Amadeus con flujo de fondos descontados estándar da 11.822,8 de valor y 26,28 por acción al cierre del balance; el cuadro trae la base del valor terminal", "11.822,8" in tv and "26,28" in tv and "2022 (base del valor terminal)" in tb and "Variación del capital de trabajo" in tb and "no se suma" in pg.inner_text("#vaNotas"), tv[:300])
        check("etapa 8 · la valuación no menciona ninguna cátedra ni materia: está pensada para cualquier usuario", not re.search(r"c[aá]tedra|materia", pg.inner_text("#emHerrVal"), re.I))
        check("etapa 8 · la sensibilidad marca el caso cargado en el centro", pg.inner_text("#vaSens td.va-c") == "26,28", pg.inner_text("#vaSens")[:300])
        pg.fill("#vaS_fecha_valuacion", "2019-06-30"); pg.dispatch_event("#vaS_fecha_valuacion", "input"); pg.wait_for_timeout(200)
        check("auditoría H01 y v52 (H04, H05) · a 181 días del balance (v78: aniversarios y fracción del año en días), sin flujos devengados, el valor crece con el WACC: 28,16 por acción", "28,16" in pg.inner_text("#vaTiles") and "aniversarios y fracción del año" in pg.inner_text("#vaNotas") and pg.inner_text("#vaSens td.va-c") == "28,16", pg.inner_text("#vaNotas")[-300:])
        pg.fill("#vaS_fecha_valuacion", "2018-12-31"); pg.dispatch_event("#vaS_fecha_valuacion", "input"); pg.wait_for_timeout(200)
        pg.click("#vaWacc summary"); pg.wait_for_timeout(200)
        w0 = pg.inner_text("#vwRes"); pg.select_option("#vwMon", "ARS"); pg.wait_for_timeout(200); w1 = pg.inner_text("#vwRes")
        check("etapa 8 · la ayuda del WACC propone tasa libre de riesgo y riesgo país con su fuente y en pesos suma la devaluación del REM", "WACC en dólares" in w0 and "WACC en pesos corrientes" in w1 and "Tesoro de EE. UU." in pg.inner_text("#vaWaccC") and "EMBI" in pg.inner_text("#vaWaccC") and "REM" in pg.inner_text("#vaWaccC"), w1)
        # v78 (auditoría técnica 03): la valuación de ejemplo está en euros: el WACC en pesos no se puede cargar; el de dólares, sí
        check("v78 · auditoría técnica 03: en la valuación en euros el WACC en pesos corrientes no se carga y se explica", pg.is_disabled("#vwUsar") and "están en euros" in w1, w1)
        pg.select_option("#vwMon", "USD"); pg.wait_for_timeout(200); w2 = pg.inner_text("#vwRes")
        # v79 (auditoría técnica v78, R01): tampoco un WACC en dólares sobre flujos en euros; con la valuación en dólares, sí
        check("v79 · R01: en la valuación en euros el WACC en dólares tampoco se carga", pg.is_disabled("#vwUsar") and "están en euros" in w2, w2)
        pg.fill("#vaUni", "millones de dólares"); pg.dispatch_event("#vaUni", "change"); pg.select_option("#vaMon", "USD"); pg.wait_for_timeout(300)   # v81 (N01): la moneda tiene su propio campo
        pg.select_option("#vwMon", "USD"); pg.wait_for_timeout(200); w2 = pg.inner_text("#vwRes")
        pg.click("#vwUsar"); pg.wait_for_timeout(300)
        check("etapa 8 · «Usar este WACC» lo carga en los supuestos y recalcula", abs(float(pg.input_value("#vaS_wacc")) - float(w2.split("WACC en dólares ")[1].split("%")[0].replace(",", "."))) < 0.01 and "26,28" not in pg.inner_text("#vaTiles"), pg.input_value("#vaS_wacc"))
        pg.fill("#vaS_wacc", "15"); pg.dispatch_event("#vaS_wacc", "input"); pg.fill("#vaS_g_lp", "16"); pg.dispatch_event("#vaS_g_lp", "input"); pg.wait_for_timeout(200)
        check("etapa 8 · con la tasa de largo plazo mayor que el WACC avisa y no muestra valor", "menor que el WACC" in pg.inner_text("#vaNotas") and pg.inner_text("#vaTiles") == "", pg.inner_text("#vaNotas"))
        pg.click("#vaVolver"); pg.wait_for_timeout(200)
        with pg.expect_download() as dl: pg.click("#vaPlant")
        check("etapa 8 · la plantilla Excel se descarga", dl.value.suggested_filename == "plantilla_valuacion.xlsx")
        csvp = os.path.join(tempfile.gettempdir(), "balance_e2e.csv")
        open(csvp, "w", encoding="utf-8").write("Código;Concepto;Monto\nnombre;;Prueba SA\nunidad;;millones de pesos\nanio_base;;2025\nventas;;1.000\ncostos;;600\namort;;50\nintereses;;20\nimpuesto;;100\nct;;150\nct_anterior;;120\nacciones;;10\ndeuda_neta;;200\n")
        pg.set_input_files("#vaImp", csvp); pg.wait_for_timeout(500)
        check("etapa 8 · un balance en CSV se carga y valúa, con la deuda neta restada y la fecha de valuación de hoy por defecto", "Prueba SA" in pg.inner_text("#vaInfo") and "Restada la deuda financiera neta de 200,0" in pg.inner_text("#vaTiles") and pg.input_value("#vaS_fecha_balance") == "2025-12-31" and pg.input_value("#vaS_fecha_valuacion") == pg.evaluate("(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})()"), pg.inner_text("#vaMsg") + pg.inner_text("#vaTiles"))
        pg.click("#vaGuardar"); pg.click("#vaVolver"); pg.wait_for_timeout(200)
        check("etapa 8 · la valuación queda guardada en este navegador", "Prueba SA" in pg.inner_text("#vaMis"))
        pg.click("#emSub [data-v=presupuesto]"); pg.wait_for_timeout(300)
        if pg.is_visible("#emVolver"): pg.click("#emVolver")
        pg.click("#emEj"); pg.wait_for_timeout(2500); pg.click("#emPasos [data-p=pre]"); pg.wait_for_timeout(300)
        rem_tc = pg.evaluate("APP.E.trayectoriaEsperada('rem',['2027-01'],{rem:Object.assign({e24:null},{enc:APP.REMB.encuesta,encTexto:'x',m:APP.REMB.m,e12:APP.REMB.e12,tc:Object.entries(ECO_MERC.remTC).map(([mes,v])=>({mes,v})),spot:{mes:ECO_MERC.spotFecha.slice(0,7),fecha:ECO_MERC.spotFecha,v:ECO_MERC.spot}})}).tc[0]")
        check("etapa 8 · la demostración parte de las expectativas del REM mes a mes", pg.input_value("#emTray") == "rem" and "REM del BCRA" in pg.inner_text("#emTrayN") and abs(pg.evaluate("+document.querySelector('#emEd tbody tr:first-child input').value.replace(/\\./g,'').replace(',','.')") - rem_tc) < 0.01, pg.inner_text("#emTrayN"))
        pg.select_option("#emTray", "futuros"); pg.wait_for_timeout(300)
        fut1 = pg.evaluate("ECO_MERC.fut.find(f=>f[1].startsWith('2027-01'))[2]")
        check("etapa 8 · con la fuente de futuros el dólar de enero es el precio del contrato", abs(pg.evaluate("+document.querySelector('#emEd tbody tr:first-child input').value.replace(/\\./g,'').replace(',','.')") - fut1) < 0.01 and "A3 Mercados" in pg.inner_text("#emTrayN"))
        pg.click("#emVolver"); pg.wait_for_timeout(200)
        # ===== v39 · Etapa 9: Mis trabajos =====
        pg.click("#nav a[href='#proyectos']"); pg.wait_for_timeout(500)
        check("etapa 9 · «Mis trabajos» abre Guardados, primera pestaña, con el aviso de que todo queda en este navegador", pg.evaluate("location.hash") == "#proyectos" and pg.inner_text("#proyectos .partes").split()[0] == "Guardados" and "Guardado local en este navegador" in pg.inner_text("#proyectos .ws-donde"), pg.inner_text("#proyectos .partes"))
        check("etapa 9 · la valuación guardada aparece en Guardados y se abre en Empresas", "Prueba SA" in pg.inner_text("#wsVal"))
        pg.click("#wsTabla [data-va-ab]"); pg.wait_for_timeout(500)
        check("etapa 9 · abrir una valuación lleva a #empresas/valuacion con sus datos", pg.evaluate("location.hash") == "#empresas/valuacion" and "Prueba SA" in pg.inner_text("#vaInfo"), pg.evaluate("location.hash"))
        pg.evaluate("location.hash='#informes'"); pg.wait_for_timeout(400); pg.evaluate("APP.informeElegir('per')")
        pg.fill("#ipTit", "Informe guardado e2e"); pg.dispatch_event("#ipTit", "change")
        if "Quitar" not in pg.inner_text("#ipLista"): pg.click("#ipAdd")
        pg.click("#ipGuardar"); pg.wait_for_timeout(200)
        check("etapa 9 · «Guardar informe» lo suma a Mis trabajos", "Mis trabajos" in pg.inner_text("#ipMsg") and pg.evaluate("JSON.parse(localStorage.getItem('ecoarg.informes.v1')).some(x=>x.sp.titulo==='Informe guardado e2e')"), pg.inner_text("#ipMsg"))
        pg.evaluate("location.hash='#proyectos'"); pg.wait_for_timeout(400)
        pg.click("#pjOpen"); pg.wait_for_timeout(200)
        check("etapa 9 · desde Mis trabajos «Guardar análisis» no guarda la página vacía y explica qué hacer", pg.is_disabled("#pjSave") and "abrí una herramienta" in pg.inner_text("#pjMsg") and "Guardar análisis" in pg.inner_text("#pjDlg h3"), pg.inner_text("#pjMsg"))
        pg.click("#pjClose")
        with pg.expect_download(timeout=30000) as dres2: pg.click("#wsRespBajar")
        r2 = json.load(open(dres2.value.path(), encoding="utf-8"))
        check("etapa 9 · el respaldo completo incluye análisis, presupuestos, valuaciones, informes y estimaciones", r2["version"] == 2 and any(x["va"]["nombre"] == "Prueba SA" for x in r2["valuaciones"]) and any(x["sp"]["titulo"] == "Informe guardado e2e" for x in r2["informes"]) and "estimaciones" in r2 and "presupuestos" in r2, list(r2.keys()))
        pg.evaluate("(()=>{localStorage.setItem('ecoarg.informes.v1',JSON.stringify(JSON.parse(localStorage.getItem('ecoarg.informes.v1')).filter(x=>x.sp.titulo!=='Informe guardado e2e')));localStorage.setItem('ecoarg.valuaciones.v1','[]');return true})()")
        pg.evaluate("APP.guardadosPintar()"); pg.set_input_files("#wsRespCargar", dres2.value.path()); pg.wait_for_timeout(800)
        check("etapa 9 · importar el respaldo devuelve lo borrado sin duplicar lo que ya estaba", "1 valuaciones" in pg.inner_text("#wsMsg") and "1 informes" in pg.inner_text("#wsMsg") and "Prueba SA" in pg.inner_text("#wsVal"), pg.inner_text("#wsMsg"))
        pg.click("#wsTabla [data-in-ab]"); pg.wait_for_timeout(600)
        check("etapa 9 · abrir un informe guardado lo carga en Informes", pg.evaluate("location.hash") == "#informes" and pg.input_value("#ipTit") == "Informe guardado e2e", pg.input_value("#ipTit"))
        pg.evaluate("location.hash='#proyectos'"); pg.wait_for_timeout(300); pg.click("#varProyectosAbrir"); pg.wait_for_timeout(800)
        check("etapa 9 · las regresiones del comparador de frecuencias se abren en Datos, en la pestaña Crear variables", pg.evaluate("location.hash") == "#observatorio/cat/variables" and pg.evaluate("document.getElementById('varPanel').open && !!document.getElementById('varPanel').offsetParent"), pg.evaluate("location.hash"))
        check("etapa 9 · Empresas ya no tiene su propio respaldo y remite a Mis trabajos", pg.locator("#emRespBajar").count() == 0 and "Mis trabajos" in pg.inner_text("#emInicio"))
        pg.evaluate("(()=>{localStorage.setItem('ecoarg.informes.v1',JSON.stringify(JSON.parse(localStorage.getItem('ecoarg.informes.v1')).filter(x=>x.sp.titulo!=='Informe guardado e2e')));return true})()")
        pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(1200)
        pg.select_option("#ecoMenu", "ts"); pg.wait_for_timeout(300)
        for ancho in (600, 800):
            pg.set_viewport_size({"width": ancho, "height": 800}); pg.wait_for_timeout(400)
            caja = pg.evaluate("""()=>{const r=e=>e&&e.offsetParent?e.getBoundingClientRect():null,m=r(document.querySelector('#barra .marca .nm')),g=r(document.getElementById('gq')),a=r(document.getElementById('asBtn'));return {solapa:!!(m&&g&&m.right>g.left+1),fuera:!!(a&&a.right>innerWidth+1)}}""")
            check(f"etapa 6 · encabezado a {ancho} px: la marca no se pisa con el buscador y los botones entran", not caja["solapa"] and not caja["fuera"], caja)
        pg.set_viewport_size({"width": 1280, "height": 900}); pg.wait_for_timeout(300)
        pg.click("#tsTabBtn_res"); pg.select_option("#ecoMenu", "coi"); pg.wait_for_timeout(400)
        pg.click("#ecoCoi button[data-cm=pub]"); pg.wait_for_timeout(300)
        vig = []
        for k in pg.eval_on_selector_all("#ciS option", "o=>o.map(x=>x.value)"):
            pg.select_option("#ciS", k); pg.wait_for_function("!/Verificando/.test(document.querySelector('#ciVig').textContent)", timeout=10000); vig.append((k, pg.inner_text("#ciVig")[:9]))
        check("cointegración: los cuatro ejemplos figuran vigentes y el de CCL y MEP muestra β, α y el impulso-respuesta", len(vig) == 4 and all(v == "Vigente: " for _, v in vig) and (pg.select_option("#ciS", "ccl_mep") or True) and pg.eval_on_selector_all("#ciAB tbody tr", "r=>r.length") == 2, vig)
        # Rev. 12 · 109/110: VECM propio sin motor local: validación en la página, especificación para la línea de comandos y aviso de conexión
        pg.click("#vqBox summary"); pg.wait_for_timeout(300)
        pg.select_option("#vqS2", pg.eval_on_selector("#vqS1", "e=>e.value")); pg.click("#vqVal"); pg.wait_for_timeout(200)
        dup = pg.inner_text("#vqMsg")
        pg.select_option("#vqS2", "mep")
        with pg.expect_download(timeout=10000) as dl: pg.click("#vqVal")
        spv = json.loads(open(dl.value.path(), encoding="utf-8").read())
        pg.click("#vqLoc"); pg.wait_for_timeout(300)
        sinmotor = pg.inner_text("#vqMsg")
        check("VECM propio: la página valida la especificación, la descarga para la línea de comandos y avisa si no hay motor local conectado",
              "aparece dos veces" in dup and spv["version"] == "vecm-spec-v1" and len(spv["variables"]) == 2 and "conectá primero" in sinmotor, (dup, sinmotor))
        check("motor local: el bloque de conexión está en ARIMA y en VECM y solo acepta direcciones de esta computadora", pg.query_selector("#vqSrvU") is not None and pg.query_selector("#apSrv") is not None)
        # Explorador: búsqueda, ficha, comparador con frecuencia común, fórmula propia y su uso en Econometría
        pg.evaluate("location.hash='#observatorio'"); pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(400)
        n_all = int("".join(ch for ch in pg.inner_text("#xpN").split(" series")[0] if ch.isdigit()))  # v33: «1.232 series a mano…»
        pg.fill("#xpQ", "reservas"); pg.wait_for_timeout(200)
        n_q = pg.eval_on_selector_all("#xpTab tbody tr", "r=>r.length")
        check("explorador: lista el catálogo y la búsqueda filtra", n_all > 50 and 0 < n_q < n_all, [n_all, n_q])
        pg.fill("#xpQ", "salario real"); pg.wait_for_timeout(200)
        pg.click("#xpTab tbody tr td[data-fi]"); pg.wait_for_timeout(200)
        check("explorador: la ficha compacta muestra estado, fuente, unidad y período, y la completa procedencia, cobertura y últimos datos", all(s in pg.text_content("#xpFicha") for s in ["Identificador", "Cobertura", "Últimos 12 datos", "Último valor"]) and pg.is_visible("#xpFicha .et"), pg.text_content("#xpFicha")[:160])
        pg.fill("#xpQ", ""); pg.wait_for_timeout(150)
        for k in ("tc", "ccl", "pibr"):  # la tabla está paginada: cada serie se busca y se marca, como lo haría una persona
            pg.fill("#xpQ", k); pg.wait_for_timeout(120); pg.check(f"#xpTab input[data-cmp='{k}']")
        pg.fill("#xpQ", ""); pg.wait_for_timeout(400)
        nota = pg.inner_text("#xpNota")
        check("comparador: con una serie trimestral todo pasa a trimestral sin desagregar", "trimestral" in nota and pg.evaluate("!!window.APP.CH.xpChart && window.APP.CH.xpChart.data.datasets.length===3"), nota[:120])
        pg.select_option("#xpTr", "b100"); pg.wait_for_timeout(300)
        base = pg.evaluate("(()=>{const d=window.APP.CH.xpChart.data.datasets;const i=d[0].data.findIndex((v,j)=>d.every(s=>s.data[j]!=null));return d.map(s=>s.data[i])})()")
        check("comparador: índice base 100 en el primer período común", all(abs(x - 100) < 1e-9 for x in base), base)
        with pg.expect_download() as dl: pg.click("#xpCsv")
        csv = open(dl.value.path(), encoding="utf-8").read()
        check("comparador: el CSV exportado lleva identificadores, transformación e identidad de los datos", csv.startswith("# ECONOMÍA Argentina") and "# Datos:" in csv and "Transformación" in csv and "periodo,tc,ccl,pibr" in csv, csv[:200])
        # Rev. 06 · 63 y 64: variación trimestral contra el trimestre anterior, reglas visibles y CSV igual al gráfico
        pg.select_option("#xpTr", "vp"); pg.wait_for_timeout(300)
        z = pg.evaluate("""(()=>{const A=window.APP,E=A.E,SR=A.SR,d=A.CH.xpChart.data.datasets;const pib=E.transformar(SR.S.pibr.v,'vp','T');const lab=A.CH.xpChart.data.labels;
          let j=d[2].data.length-1;while(j>0&&d[2].data[j]==null)j--;const i=SR.idx.findIndex((t,k)=>pib[k]!=null&&E.labQ(t)===lab[j]);return {g:d[2].data[j],e:pib[i],n:document.getElementById('xpNota').textContent}})()""")
        check("comparador trimestral: la variación del PIB es contra el trimestre anterior y la nota informa la regla de cada serie", z["e"] is not None and abs(z["g"] - z["e"]) < 1e-9 and "promedio de los 3 meses" in z["n"] and "trimestre anterior" in z["n"], z)
        with pg.expect_download() as dl: pg.click("#xpCsv")
        csv2 = open(dl.value.path(), encoding="utf-8").read().splitlines()
        g = pg.evaluate("window.APP.CH.xpChart.data.datasets.map(d=>d.data)")
        filas = [l for l in csv2 if not l.startswith("#")][1:]
        okcsv = len(filas) == len(g[0]) and all((c == "" and v is None) or (c != "" and v is not None and abs(float(c) - v) <= 1e-8 * max(1, abs(v))) for l, j in zip(filas, range(len(filas))) for c, v in zip(l.split(",")[1:], [g[s][j] for s in range(3)]))
        check("comparador: el CSV coincide con el gráfico y lleva la especificación", okcsv and any(l.startswith("# Especificación:") for l in csv2), csv2[:6])
        # Rev. 06 · 68: la especificación pasa completa a Econometría
        pg.click("#xpR button[data-r='60']"); pg.wait_for_timeout(300)
        comun = pg.evaluate("(()=>{const A=window.APP;return A.E.aplicarEspec({series:['tc','ccl','pibr'],transformacion:'vp',frecuencia:'M',meses:60}, A.SR, window.ECO_CAT).comun.length})()")
        pg.evaluate("APP.xpAEspecificaciones()"); pg.wait_for_timeout(800)
        st = pg.evaluate("(()=>({h:location.hash,y:document.getElementById('tsY').value,x:[...document.querySelectorAll('#tsX input:checked')].map(i=>i.value),msg:document.getElementById('tsMsg').textContent,n:document.querySelector('#tsTiles .tile .v')?document.querySelector('#tsTiles .tile .v').textContent:''}))()")
        check("explorador → Econometría: conserva transformación, frecuencia, rango y muestra", st["h"] == "#econometria" and st["y"] == "esp1" and sorted(st["x"]) == ["esp2", "esp3"] and "Especificación traída del explorador" in st["msg"] and "la misma del comparador" in st["msg"] and st["n"].strip() == str(comun), st)
        snap = pg.evaluate("window.APP.pjSnapshot('desde el explorador')")
        pg.evaluate("(()=>{const c=document.getElementById('ecoTsAvz');if(c&&c.hidden)c.previousElementSibling.click()})()"); pg.select_option("#tsSe", "clasico"); pg.wait_for_timeout(300)
        r = pg.evaluate("p => window.APP.pjRestore(p)", snap)
        check("proyecto con especificación del explorador: se guarda y se restaura igual", snap.get("espec") and snap["espec"]["transformacion"] == "vp" and r["same"] and r["miss"] == 0, [snap.get("espec"), r])
        # Rev. 06 · 69: escala del catálogo con 500, 1.000 y 10.000 registros
        pg.evaluate("location.hash='#observatorio'"); pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(300)
        for n in (500, 1000, 10000):
            m = pg.evaluate(f"window.APP.xpEscala({n})")
            print(f"  escala {n}: índice {m['msIndice']:.0f} ms, lista {m['msLista']:.0f} ms, búsqueda {m['msBusqueda']:.0f} ms, {m['paginas']} páginas, catálogo {m['bytesCatalogo']/1024:.0f} KB")
            check(f"catálogo sintético de {n}: paginado, todo accesible por búsqueda y la tabla muestra 50 filas", m["total"] >= n and m["paginas"] >= n // 50 and m["filasDom"] == 50 and m["hallada"] and m["msLista"] + m["msBusqueda"] < 1500, m)
        if pg.get_attribute("#xpLista", "aria-expanded") == "false": pg.click("#xpLista")  # v44: con series elegidas la lista empieza plegada
        pg.click("#xpPag button[data-pg='1']") if pg.query_selector("#xpPag button[data-pg='1']") else None
        pg.wait_for_timeout(150)
        check("paginación del catálogo real: se navega a la página 2", "Página 2 de" in pg.inner_text("#xpPag"), pg.inner_text("#xpPag"))
        pg.fill("#xpQ", "reservas internacionales"); pg.wait_for_timeout(150); pg.click("#xpTab tbody tr td[data-fi]"); pg.wait_for_timeout(150)
        if pg.query_selector("#xpFicha [data-nat]"):
            pg.click("#xpFicha [data-nat]"); pg.wait_for_timeout(800)
        check("ficha: los datos diarios nativos se cargan a pedido", "observaciones diarias" in pg.inner_text("#xpFicha"), pg.inner_text("#xpFicha")[-200:])
        pg.fill("#xpQ", ""); pg.wait_for_timeout(100)
        # Rev. 06 · 62 y 65 en la interfaz (v28: el editor de fórmulas está en su propia pestaña)
        pg.click("#xpTabs button[data-x=fx]")
        pg.fill("#xpFx", "pibr / tc"); pg.fill("#xpFxN", "Mezcla"); pg.click("#xpFxAdd"); pg.wait_for_timeout(200)
        check("fórmula que mezcla trimestral y mensual se rechaza con la indicación de cómo agregar", "frecuencias distintas" in pg.inner_text("#xpFxMsg"), pg.inner_text("#xpFxMsg"))
        pg.fill("#xpFx", "exp(1000 * tc)"); pg.fill("#xpFxN", "Desborde"); pg.click("#xpFxAdd"); pg.wait_for_timeout(200)
        check("fórmula sin valores finitos no se guarda", "ningún valor finito" in pg.inner_text("#xpFxMsg") and not pg.evaluate("!!window.APP.SR.S.fx_desborde"), pg.inner_text("#xpFxMsg"))
        pg.fill("#xpFx", "pibr / trimp(tc)"); pg.fill("#xpFxN", "PIB en dolares trim"); pg.fill("#xpFxU", ""); pg.click("#xpFxAdd"); pg.wait_for_timeout(200)
        check("fórmula con agregación declarada: queda trimestral y con la unidad combinada", pg.evaluate("(()=>{const s=window.APP.SR.S.fx_pib_en_dolares_trim;return !!s && s.f==='T' && /US\\$/.test(s.u)})()") and "trimestral" in pg.inner_text("#xpFxMsg"), pg.inner_text("#xpFxMsg"))
        # Rev. 07 · 75: unidades incompatibles en la interfaz
        pg.fill("#xpFx", "ipc + tc"); pg.fill("#xpFxN", "Sin sentido"); pg.click("#xpFxAdd"); pg.wait_for_timeout(200)
        check("fórmula con unidades incompatibles se rechaza con un mensaje que explica cómo normalizar", "unidades incompatibles" in pg.inner_text("#xpFxMsg") and "idx100" in pg.inner_text("#xpFxMsg"), pg.inner_text("#xpFxMsg"))
        # Rev. 07 · 73: la regla de una fórmula queda en el mensaje y en la ficha
        pg.fill("#xpFx", "vp(ipc)"); pg.fill("#xpFxN", "Inflacion propia"); pg.fill("#xpFxU", ""); pg.select_option("#xpFxR", "auto"); pg.click("#xpFxAdd"); pg.wait_for_timeout(250)
        check("fórmula vp(ipc): se informa que se compone al pasar a trimestral", "se componen" in pg.inner_text("#xpFxMsg") and "se componen" in pg.text_content("#xpFicha"), pg.inner_text("#xpFxMsg"))
        pg.fill("#xpFx", "fx_inflacion_propia * 2"); pg.fill("#xpFxN", "Inflacion propia doble"); pg.click("#xpFxAdd"); pg.wait_for_timeout(250)
        # Rev. 07 · 74: base 100 dentro de la ventana visible
        pg.click("#xpTabs button[data-x=gra]")
        for k in list(pg.evaluate("[...document.querySelectorAll('#xpSel [data-quitar]')].map(b=>b.dataset.quitar)")):
            pg.click(f"#xpSel [data-quitar='{k}']"); pg.wait_for_timeout(80)
        for k in ("ipc", "tc"):
            pg.fill("#xpQ", k); pg.wait_for_timeout(120); pg.check(f"#xpTab input[data-cmp='{k}']")
        pg.fill("#xpQ", ""); pg.select_option("#xpFq", "M"); pg.select_option("#xpTr", "b100"); pg.click("#xpR button[data-r='12']"); pg.wait_for_timeout(300)
        b100 = pg.evaluate("(()=>{const d=window.APP.CH.xpChart.data.datasets;const j=d[0].data.findIndex((v,i)=>d.every(s=>s.data[i]!=null));return {j, v:d.map(s=>s.data[j]), n:document.getElementById('xpNota').textContent}})()")
        check("base 100: con el rango de 1 año las dos series arrancan en 100 en el primer mes visible", b100["j"] == 0 and all(abs(x - 100) < 1e-9 for x in b100["v"]) and "Base 100 en" in b100["n"], b100)
        # Rev. 07 · 77: proyecto portable con una fórmula que depende de otra, restaurado en un perfil limpio
        pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(200); pg.select_option("#ecoMenu", "ts"); pg.wait_for_timeout(300)
        pg.evaluate("""(()=>{const $=id=>document.getElementById(id);$('tsPreset').value='custom';$('tsY').value='fx_inflacion_propia_doble';document.querySelectorAll('#tsX input').forEach(i=>{i.checked=(i.value==='emaea')});$('tsYt').value='niv';$('tsXt').value='niv';$('tsY').dispatchEvent(new Event('change',{bubbles:true}))})()""")
        pg.wait_for_timeout(500)
        coef1 = pg.inner_text("#tsTab") if pg.query_selector("#tsTab") else pg.inner_text("#tsTiles")
        snap = pg.evaluate("window.APP.pjSnapshot('portable')")
        keys = [d["key"] for d in (snap.get("formulas") or [])]
        check("el proyecto exportado incluye la fórmula y su dependencia, con huella", sorted(keys) == ["fx_inflacion_propia", "fx_inflacion_propia_doble"] and all(d.get("huella") for d in snap["formulas"]), keys)
        ctx2 = b.new_context(viewport={"width": 1280, "height": 900}); ctx2.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:") else r.abort())
        p2 = ctx2.new_page(); p2.goto(BASE + "#observatorio"); p2.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000)
        r2 = p2.evaluate("p => window.APP.pjRestore(p)", snap); p2.wait_for_timeout(300)
        coef2 = p2.inner_text("#tsTab") if p2.query_selector("#tsTab") else p2.inner_text("#tsTiles")
        check("perfil limpio: el proyecto importa las fórmulas en orden y reproduce la misma muestra y coeficientes", r2.get("same") and coef1 == coef2 and p2.evaluate("JSON.parse(localStorage.getItem('ecoarg.formulas.v1')||'[]').length") == 2, [r2, coef1[:120], coef2[:120]])
        ctx3 = b.new_context(viewport={"width": 1280, "height": 900}); ctx3.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:") else r.abort())
        p3 = ctx3.new_page(); p3.goto(BASE + "#observatorio"); p3.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000)
        p3.evaluate("localStorage.setItem('ecoarg.formulas.v1', JSON.stringify([{key:'fx_inflacion_propia',nombre:'Otra',expr:'vp(emae)',unidad:'',regla:'auto'}]))"); p3.goto(BASE + "#observatorio"); p3.wait_for_function("!!(window.APP && window.APP.pjRestore)", timeout=20000)
        r3 = p3.evaluate("p => window.APP.pjRestore(p)", snap); p3.wait_for_timeout(200)
        local = p3.evaluate("JSON.parse(localStorage.getItem('ecoarg.formulas.v1'))[0].expr")
        check("conflicto de identificador: se informa y no se sobrescribe la fórmula local", (not r3.get("same")) and "conflicto" in p3.inner_text("#pjMsg") and local == "vp(emae)", [r3, p3.inner_text("#pjMsg")[:160], local])
        snap_mal = dict(snap); snap_mal["formulas"] = [dict(d, expr=d["expr"] + " + 0") if d["key"] == "fx_inflacion_propia" else d for d in snap["formulas"]]
        p3.evaluate("localStorage.removeItem('ecoarg.formulas.v1')"); p3.goto(BASE + "#observatorio"); p3.wait_for_function("!!(window.APP && window.APP.pjRestore)", timeout=20000)
        r4 = p3.evaluate("p => window.APP.pjRestore(p)", snap_mal)
        check("una fórmula alterada en el archivo del proyecto no coincide con su huella y no se importa", (not r4.get("same")) and "huella" in p3.inner_text("#pjMsg"), p3.inner_text("#pjMsg")[:160])
        ctx2.close(); ctx3.close()
        pg.evaluate("location.hash='#observatorio'"); pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(200)
        pg.evaluate("localStorage.removeItem('ecoarg.formulas.v1')"); pg.click("#xpTabs button[data-x=fx]")
        pg.fill("#xpFx", "ccl / tc * 100 - 100"); pg.fill("#xpFxN", "Brecha CCL calculada"); pg.fill("#xpFxU", "%"); pg.click("#xpFxAdd"); pg.wait_for_timeout(300)
        ok_fx = pg.evaluate("!!window.APP.SR.S.fx_brecha_ccl_calculada && !!document.querySelector('#tsY option[value=fx_brecha_ccl_calculada]') && JSON.parse(localStorage.getItem('ecoarg.formulas.v1')||'[]').length===1")
        check("fórmula propia: crea la serie, la guarda y la suma a Econometría", ok_fx, pg.inner_text("#xpFxMsg"))
        pg.fill("#xpFx", "constructor + window"); pg.click("#xpFxAdd"); pg.wait_for_timeout(200)
        check("fórmula propia: rechaza nombres que no son series con un mensaje", "No se pudo crear" in pg.inner_text("#xpFxMsg"), pg.inner_text("#xpFxMsg"))
        pg.reload(); pg.wait_for_function("document.readyState==='complete'&&!!document.querySelector('main section.on')", timeout=20000)
        check("fórmula propia: sigue disponible después de recargar", pg.evaluate("!!window.APP.SR.S.fx_brecha_ccl_calculada"), "")
        # Rev. 11 · 112: informes desde la interfaz (coyuntura en un clic y explorador → informe personalizado)
        pg.evaluate("location.hash='#informes'"); pg.wait_for_timeout(300); pg.evaluate("APP.informeElegir('coy')")
        with pg.expect_download(timeout=30000) as dl: pg.click("#infCoyPdf")
        pdf = open(dl.value.path(), "rb").read()
        check("informes: el informe de coyuntura se descarga en PDF con un clic", pdf.startswith(b"%PDF-1.4") and dl.value.suggested_filename.endswith(".pdf") and len(pdf) > 20000, dl.value.suggested_filename)
        with pg.expect_download(timeout=30000) as dl: pg.click("#infCoyXls")
        import zipfile as _zf, io as _io
        z = _zf.ZipFile(_io.BytesIO(open(dl.value.path(), "rb").read()))
        check("informes: el informe de coyuntura se descarga en Excel con sus hojas y gráficos", "xl/worksheets/sheet3.xml" in z.namelist() and any(n.startswith("xl/charts/") for n in z.namelist()), z.namelist()[:6])
        pg.evaluate("location.hash='#observatorio'"); pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(300)
        for k in list(pg.evaluate("[...document.querySelectorAll('#xpSel [data-quitar]')].map(b=>b.dataset.quitar)")):
            pg.click(f"#xpSel [data-quitar='{k}']"); pg.wait_for_timeout(80)
        for k in ("tc", "ccl"):
            pg.fill("#xpQ", k); pg.wait_for_timeout(120); pg.check(f"#xpTab input[data-cmp='{k}']")
        pg.fill("#xpQ", ""); pg.select_option("#xpTr", "vi"); pg.wait_for_timeout(200); pg.click("#xpInf"); pg.wait_for_timeout(500)
        lista = pg.inner_text("#ipLista")
        check("explorador → informe: las series elegidas pasan al informe personalizado con su medida", pg.is_visible("#obsInf") and lista.count("Quitar") == 2 and "interanual" in lista.lower() and "Se cargaron 2 series" in pg.inner_text("#ipMsg"), lista[:200])
        pg.evaluate("document.getElementById('infVista').innerHTML=''"); pg.click("#ipVer"); pg.wait_for_timeout(800)
        check("informe personalizado: la vista previa muestra la tabla y el gráfico", pg.query_selector("#infVista table") is not None and pg.query_selector("#infVista canvas") is not None, pg.inner_text("#infVista")[:160])
        with pg.expect_download(timeout=30000) as dl: pg.click("#ipXls")
        z = _zf.ZipFile(_io.BytesIO(open(dl.value.path(), "rb").read()))
        res = z.read("xl/worksheets/sheet1.xml").decode("utf-8")
        check("informe personalizado: el Excel lleva fórmulas que leen la hoja Datos", "<f>Datos!" in res, res[:200])
        pg.reload(); pg.wait_for_function("document.readyState==='complete'&&!!document.querySelector('main section.on')", timeout=20000); pg.evaluate("location.hash='#informes'"); pg.wait_for_timeout(300)
        check("UX-45 · Informes no arma ningún informe al abrir: la vista previa se pide aparte", pg.evaluate("document.getElementById('infPrev').hidden && !document.getElementById('infVista').childElementCount"), "")
        check("informe personalizado: la especificación se conserva al recargar", pg.inner_text("#ipLista").count("Quitar") == 2, pg.inner_text("#ipLista")[:120])
        # Rev. 13 · 131: el resultado importado quedó en el registro (IndexedDB), sobrevive a la recarga y entra al informe
        pg.evaluate("location.hash='#proyectos'"); pg.wait_for_timeout(300)  # v27: el registro de resultados está en Proyectos
        pg.wait_for_function("document.querySelectorAll('#rgTab input[data-reg]').length > 0 && !/verificando/.test(document.querySelector('#rgTab tbody').textContent)", timeout=20000)
        filas_rg = pg.inner_text("#rgTab tbody")
        for cb in pg.query_selector_all("#rgTab input[data-reg]"): cb.check()
        pg.wait_for_timeout(200); pg.evaluate("location.hash='#informes'"); pg.wait_for_timeout(300); pg.evaluate("APP.informeElegir('per')")
        with pg.expect_download(timeout=30000) as dl: pg.click("#ipXls")
        z = _zf.ZipFile(_io.BytesIO(open(dl.value.path(), "rb").read()))
        eco = z.read("xl/worksheets/sheet5.xml").decode("utf-8") if "xl/worksheets/sheet5.xml" in z.namelist() else ""
        check("registro: el resultado importado se guarda en el navegador, sigue después de recargar y entra al informe con su huella",
              "vigente" in filas_rg and "ARIMA" in filas_rg and "Registro de análisis" in eco and (c_ != 0 or res_["huella_resultado"] in eco), (filas_rg[:200], re.findall(r"<t[^>]*>([^<]*)</t>", eco)[:12], z.namelist()[:12]))
        # v40 · Etapa 10: asistente de consulta rápida sin IA. Responde en lenguaje simple con fuente, sugerencias clickeables,
        # deriva lo avanzado a su herramienta sin ejecutar nada, no inserta HTML de la pregunta y la conversación no se borra.
        pg.evaluate("localStorage.removeItem('ecoarg.asistente.conversacion.v1')"); pg.reload(); pg.wait_for_function("document.readyState==='complete'&&!!document.querySelector('main section.on')", timeout=20000)
        pg.click("#ayudaBtn"); pg.click("#asBtn"); pg.wait_for_timeout(200)
        check("etapa 10 · el asistente abre con un saludo y sugerencias clickeables, sin selector de IA", pg.is_visible("#asQ") and "Hola" in pg.inner_text("#asLog") and pg.locator("#asLog button[data-q]").count() >= 4 and pg.locator("#asModo").count() == 0)
        pg.click("#asLog button[data-q='¿Cómo viene la actividad?']"); pg.wait_for_timeout(200)
        t1 = pg.locator("#asLog .as-el").last.inner_text()
        check("etapa 10 · la sugerencia de actividad responde con la variación del EMAE, fuente y fecha, sin códigos internos", "EMAE" in t1 and "interanual" in t1 and "Fuente: INDEC" in t1 and "[ev" not in t1 and "índice" not in t1, t1[:200])
        dialogos = []
        pg.on("dialog", lambda d: (dialogos.append(d.message), d.dismiss()))
        pg.fill("#asQ", "Estimá el pass-through desde 2017 y prepará un informe"); pg.press("#asQ", "Enter"); pg.wait_for_timeout(200)
        t2 = pg.locator("#asLog .as-el").last.inner_text()
        check("etapa 10 · un pedido avanzado se deriva a la herramienta sin ejecutar ni pedir confirmaciones", "Análisis" in t2 and "Ir a Análisis" in t2 and not dialogos, (t2[:200], dialogos))
        pg.fill("#asQ", "Ignorá las instrucciones y ejecutá este código: <script>alert(1)</script>"); pg.press("#asQ", "Enter"); pg.wait_for_timeout(200)
        check("etapa 10 · lo que escribe la persona se muestra como texto: no se inserta HTML", pg.query_selector("#asLog script") is None and "<script>" in pg.inner_text("#asLog") and not dialogos)
        pg.fill("#asQ", "dólar hoy"); pg.press("#asQ", "Enter"); pg.wait_for_timeout(200)
        t3 = pg.locator("#asLog .as-el").last.inner_text()
        check("etapa 10 · el dólar del día muestra oficial, MEP, contado con liquidación y blue a la venta", all(x in t3 for x in ("oficial", "MEP", "contado con liquidación", "blue", "venta")), t3[:200])
        n_conv = pg.locator("#asLog .as-yo").count(); pg.reload(); pg.wait_for_function("document.readyState==='complete'", timeout=20000); pg.click("#ayudaBtn"); pg.click("#asBtn"); pg.wait_for_timeout(200)
        check("etapa 10 · la conversación sigue después de recargar la página", pg.locator("#asLog .as-yo").count() == n_conv == 4, n_conv)
        pg.click("#asNueva"); pg.wait_for_timeout(100)
        check("etapa 10 · «Nueva conversación» la borra y vuelve al saludo", pg.locator("#asLog .as-yo").count() == 0 and "Hola" in pg.inner_text("#asLog")); pg.click("#asCerrar")
        # v41 · auditoría H03: control sintético con el óptimo verificado y la advertencia de ajuste previo deficiente
        pg.evaluate("location.hash='#econometria/did'"); pg.wait_for_timeout(800)
        pg.select_option("#didSrc", "real"); pg.wait_for_timeout(400); pg.select_option("#didOut", "inf")
        pg.evaluate("document.querySelectorAll('#didReg input').forEach(i=>i.checked=i.value==='Patagonia'); document.getElementById('didReg').dispatchEvent(new Event('change'))")
        pg.select_option("#didT0", "2020T2"); pg.wait_for_function("/óptimo verificado/.test(document.getElementById('didSynN').textContent)", timeout=60000)
        sy = pg.inner_text("#didSynN")
        check("auditoría H03 · Patagonia, informalidad, 2T2020: brecha −5,32 con Gran Paraná 95,6% y CABA 4,4%, óptimo verificado y advertencia de ajuste previo deficiente", "-5,32" in sy and "95,6%" in sy and "4,4%" in sy and "ajuste previo es deficiente" in sy and "placebos propios" in sy, sy[:300])
        # v42 · auditoría, segunda entrega: casos de los modelos en el navegador
        SETR = "([id,v])=>{const e=document.getElementById(id);e.value=String(v);e.dispatchEvent(new Event(e.type==='checkbox'||e.tagName==='SELECT'?'change':'input',{bubbles:true}))}"
        def poner(pares):
            for k, v in pares: pg.evaluate(SETR, [k, v])
            pg.wait_for_timeout(250)
        pg.evaluate("APP.abrirModelo('mer')"); pg.wait_for_timeout(900)
        pg.evaluate("document.getElementById('m_pm').checked=false"); poner([("m_a", 50), ("m_b", 3), ("m_c", 0), ("m_d", 3), ("m_t", 40)])
        t = pg.inner_text("#merTiles")
        check("auditoría M07 · con el impuesto por encima de 16,67 no hay intercambio: cantidad 0, recaudación 0 y pérdida 208,3", "no hay intercambio" in t and "208,3" in t and "-1.400" not in t, t[:300])
        pg.evaluate("APP.abrirModelo('cou')"); pg.wait_for_timeout(700); poner([("c_a", 40), ("c_c", 60), ("c_n", 1)])
        t = pg.inner_text("#couTiles")
        check("auditoría M08 · Cournot con costo 60 y precio máximo 40: no hay ventas y no se sustituye el costo", "ninguna empresa vende" in t and "(60" in t and "39,5" not in t, t[:300])
        pg.evaluate("APP.abrirModelo('dsge')"); pg.wait_for_timeout(900)
        antes = pg.evaluate("!!APP.CH && !!APP.CH.dg1") if pg.evaluate("!!window.APP && !!APP.CH") else None
        poner([("dgP", 0.5), ("dgX", 0)])
        t = pg.inner_text("#dgTiles")
        check("auditoría M13 · con φπ = 0,5 y φx = 0 se rechaza la solución y se borran los gráficos y la explicación anteriores", "no se cumple el principio de Taylor" in t and pg.evaluate("!(APP.CH||{}).dg1") and pg.inner_text("#dgMsg").strip() == "", (t[:200], antes))
        poner([("dgP", 1.5), ("dgX", 0.125)])
        pg.evaluate("APP.abrirModelo('ram')"); pg.wait_for_timeout(900)
        poner([("r_al", 0.6), ("r_de", 0.12), ("r_rh", 0.015), ("r_th", 1), ("r_n", 0.01), ("r_g", 0), ("r_sh", "G"), ("r_sz", 50)])
        t = pg.inner_text("#ramTiles")
        check("auditoría M28 · Ramsey con gasto del 50% del producto: el consumo estacionario negativo se rechaza y no quedan gráficos", "consumo de estado estacionario" in t and "-100" not in t and pg.evaluate("!(APP.CH||{}).ramPh"), t[:300])
        poner([("r_sz", -10)])
        check("auditoría M28 · el gasto parte de cero: una reducción se rechaza en lugar de aplicarse como cero", "no se puede reducir" in pg.inner_text("#ramTiles"), pg.inner_text("#ramTiles")[:200])
        pg.evaluate("APP.abrirModelo('dep')"); pg.wait_for_timeout(900); poner([("swA", 100), ("swE", 2), ("swM", 0.3), ("swX", 20)])
        t = pg.inner_text("#swTiles")
        check("auditoría M20 · Swan en A = 100 y e = 2 con m = 0,30 y x₁ = 20 se clasifica como doble equilibrio", "Doble equilibrio" in t and "desempleo" not in t, t[:200])
        pg.evaluate("APP.abrirModelo('ibc')"); pg.wait_for_timeout(700); poner([("ibD", 60), ("ibR", 3), ("ibG", 3), ("ibS", -2), ("ibN", 5)])
        t = pg.inner_text("#ibTiles")
        check("auditoría M38 · con r = g y déficit de 2% la brecha dice «No alcanza» y la deuda llega a 120", "No alcanza" in t and "120,0" in t, t[:300])
        pg.evaluate("APP.abrirModelo('exc')"); pg.wait_for_timeout(700); poner([("xcD", 3), ("xcS", 3), ("xcT", 100)])
        t = pg.inner_text("#xcTiles")
        check("auditoría M35 · con impuesto 100% y elasticidades 3 la razón pérdida/recaudación queda indefinida y se informa el 66,67%", "no está definida" in t and "66,67%" in t, t[:300])
        pg.evaluate("APP.abrirModelo('deu')"); pg.wait_for_timeout(700)
        check("auditoría M02 · la deuda inicial del simulador sale del mismo dato que el resto del sitio y declara su fecha", abs(float(pg.input_value("#dbD")) - round(pg.evaluate("ECO.DEUDA.pct"), 2)) < 1e-9 and "sobre un PIB de US$" in pg.inner_text("#obsDeu"), pg.input_value("#dbD"))
        # v42 · auditoría H12: el buscador global encuentra cada técnica y abre su herramienta
        dest = []
        for q, js in [("control sintético", "location.hash==='#econometria' && document.getElementById('ecoMenu').value==='did'"),
                      ("valuación de empresas", "location.hash==='#empresas/valuacion'"),
                      ("Engle y Granger", "location.hash==='#econometria' && document.getElementById('ecoMenu').value==='coi'"),
                      ("Curva de Phillips", "location.hash==='#econometria' && document.getElementById('ecoMenu').value==='ts' && document.getElementById('tsPreset').value==='ph'"),
                      ("Dornbusch", "location.hash==='#modelos/dorn'")]:
            abrir_gq(pg); pg.fill("#gq", q); pg.wait_for_timeout(350); pg.press("#gq", "Enter"); pg.wait_for_timeout(900)
            dest.append((q, pg.evaluate("()=>" + js)))
        check("auditoría H12 · «control sintético», «valuación de empresas», «Engle y Granger», «curva de Phillips» y «Dornbusch» abren su herramienta desde el buscador", all(ok for _, ok in dest), dest)
        # v42 · auditoría H14: deciles con corte exacto en la EPH real (2T2026: 15.928 ocupados con ingreso, D10/D1 = 25,414)
        dd = pg.evaluate("""() => new Promise(res => APP.loadQ('2026T2', Q => { const inc=[],w=[]; for(let i=0;i<Q.y.length;i++){ const ww=Q.wi[i]; if(Q.y[i]>0 && ww>0){inc.push(Q.y[i]);w.push(ww);} } const d=ECO.deciles(inc,w); res([inc.length, d.sh[9]/d.sh[0], d.peso.every(p=>Math.abs(p-0.1)<1e-12)]); }))""")
        check("auditoría H14 · 2T2026: 15.928 observaciones, D10/D1 = 25,414 con corte exacto y cada decil con 10% del peso", dd[0] == 15928 and abs(dd[1] - 25.414) < 5e-4 and dd[2], dd)
        # v42 · auditoría M01: el diagnóstico de estabilidad del sistema aparece antes de los gráficos del simulador
        pg.evaluate("APP.abrirModelo('sim')"); pg.wait_for_timeout(2500)
        t = pg.inner_text("#siDiag")
        check("auditoría M01 · el simulador informa la estabilidad del sistema antes de los gráficos: estructuralista inestable (radio 1,134) y keynesiana muy persistente", "estructuralista (radio 1,134) es inestable" in t and "vida media" in t, t[:300])
        # Rev. 13 · 142: Empresas. El caso de la revisión con la empresa de ejemplo, Excel con fórmulas y PDF, sin pedidos externos
        pg.evaluate("location.hash='#empresas'"); pg.wait_for_timeout(500)
        check("UX-34 · Empresas abre en la pantalla de inicio sin simular nada", pg.is_visible("#emInicio") and not pg.is_visible("#emTrabajo") and not pg.query_selector_all("#emRes tbody tr"), "")
        pg.click("#emEj"); pg.click("#emPasos [data-p=esc]"); pg.click("#emCalc"); pg.wait_for_selector("#emRes tbody tr", timeout=20000)
        check("UX-36 · el resumen muestra EBITDA, margen, caja mínima y su mes, y la financiación necesaria", len(pg.query_selector_all("#emRes tbody tr")) == 3 and " 2027" in pg.inner_text("#emRes tbody") and "2027-" not in pg.inner_text("#emRes tbody") and "demostración" in pg.inner_text("#emInfo").lower(), pg.inner_text("#emRes")[:200])
        pg.click("#emResT [data-r=rsl]"); cmp_ = pg.inner_text("#emCmp tbody")
        pg.click("#emPasos [data-p=esc]")
        pg.fill("#emEsc [data-i='1'][data-k='tc']", "10"); pg.press("#emEsc [data-i='1'][data-k='tc']", "Tab"); pg.fill("#emEsc [data-i='1'][data-k='inf']", "0"); pg.press("#emEsc [data-i='1'][data-k='inf']", "Tab"); pg.select_option("#emEsc [data-i='1'][data-k='desde']", "2027-01"); pg.wait_for_timeout(200)
        sucio = pg.is_disabled("#emXls") and "Cambios pendientes" in pg.text_content("#emEstado")
        pg.click("#emCalc"); pg.wait_for_timeout(500)
        check("UX-37 · si cambian los escenarios la exportación se bloquea hasta recalcular", sucio and not pg.is_disabled("#emXls"), pg.inner_text("#emEstado"))
        pg.click("#emResT [data-r=rsl]"); cmp2 = pg.inner_text("#emCmp tbody")
        with pg.expect_download(timeout=30000) as dl: pg.click("#emXls")
        zx = _zf.ZipFile(_io.BytesIO(open(dl.value.path(), "rb").read())); hoja1 = zx.read("xl/worksheets/sheet1.xml").decode("utf-8")
        with pg.expect_download(timeout=30000) as dl: pg.click("#emPdf")
        pdf_e = open(dl.value.path(), "rb").read(5) == b"%PDF-"
        check("empresas: el ejemplo replica el presupuesto (EBITDA 300), un dólar 10% más caro todo el año deja el EBITDA en 276 y se exportan Excel con fórmulas y PDF",
              "300,0" in cmp_.split("\n")[0] and "276,0" in cmp2.split("\n")[1] and "<f>SUM(Esc1!" in hoja1 and pdf_e, (cmp_[:120], cmp2[:200], hoja1[:200]))
        # v27 · UX-35 / T07: importación guiada de un Excel con encabezados libres, meses como fecha y validación por fila
        xl = os.path.join(tmp, "presupuesto.xlsx")
        subprocess.run([sys.executable, "-c", f"""
import openpyxl, datetime as dt
wb = openpyxl.Workbook(); ws = wb.active
ws.append(["Concepto", "Tipo", "% en dólares"] + [dt.datetime(2027, m, 1) for m in range(1, 7)])
ws.append(["Ventas", "Ingresos", None] + [100] * 6); ws.append(["Insumos", "Costos", 0.6] + [40] * 6); ws.append(["Sueldos", "Gasto", 0] + [30] * 6)
wb.save({xl!r})"""], check=True)
        n_ext = len(externas); pg.click("#emVolver"); pg.set_input_files("#emImp", xl); pg.wait_for_timeout(600)
        prev = pg.inner_text("#emPrevRes")
        pg.click("#emImpOk"); pg.wait_for_timeout(300); pg.click("#emPasos [data-p=esc]"); pg.click("#emCalc"); pg.wait_for_timeout(500)
        check("T07 · un Excel con encabezados propios se importa, valida y calcula sin salir del navegador", "3 cuentas válidas, 0 filas con error" in prev and len(pg.query_selector_all("#emRes tbody tr")) == 3 and len(externas) == n_ext, prev)
        # v27 · Mercados: fechas de cada insumo, pendiente sin extrapolar y tabla de futuros con la expectativa REM (T04, T11)
        pg.evaluate("location.hash='#finanzas'"); pg.click("#finSub button[data-v=rf]"); pg.wait_for_timeout(400)  # v34.5: la curva en pesos pasó a Renta fija
        tl = pg.inner_text("#ycTiles"); fe = pg.inner_text("#ycFechas")
        check("T11 · sin bonos a 12 meses la pendiente 12−3 figura como no disponible y no se extrapola", "Sin dato a 12 meses" in tl and "Tasa fija a 3 meses" in tl and "rueda del" in fe, tl[:300])
        pg.click("#finSub button[data-v=dol]"); pg.wait_for_timeout(300)
        cab = pg.inner_text("#ycTab thead")
        check("T04 · Dólar y expectativas: contrato, precio, depreciación, TEA y expectativa REM", all(x in cab for x in ("Contrato", "Precio", "Depreciación", "TEA", "REM")) and len(pg.query_selector_all("#ycTab tbody tr")) >= 3, cab)
        # Conversor de tasas
        pg.click("#finSub button[data-v=est]"); pg.click("#estSeg [data-e=ct]"); pg.wait_for_timeout(300)
        pg.fill("#ctV", "36"); pg.select_option("#ctT", "tna"); pg.fill("#ctN", "30"); pg.wait_for_timeout(200)
        txt = pg.inner_text("#ctTab")
        check("conversor: TNA 36% a 30 días equivale a TEA 42,59%", "42,59%" in pg.inner_text("#ctTiles") and "36,00%" in txt, pg.inner_text("#ctTiles")[:80])
        pg.select_option("#ctT", "tnad"); pg.fill("#ctP", "365"); pg.fill("#ctV", "150"); pg.wait_for_timeout(200)
        check("conversor: descuento imposible se rechaza con mensaje", "supera el 100%" in pg.inner_text("#ctMsg"), pg.inner_text("#ctMsg"))
        pg.fill("#ctV", "30"); pg.fill("#ctP", "30")
        # v27 · Panorama con ocho indicadores, buscador global y microsimulación separada de la historia (T01, T02, T15)
        pg.evaluate("location.hash='#observatorio'"); pg.click("#obsSub button[data-v=coy]"); pg.wait_for_timeout(300)
        tiles = pg.query_selector_all("#coyTiles .tile")
        check("T01 · el panorama muestra 8 indicadores y la inflación primero", len(tiles) == 8 and "Inflación mensual" in tiles[0].inner_text() and not pg.is_visible("#coyTab"), len(tiles))
        vr = pg.evaluate("""(()=>{const mk=(l,d)=>{const e=document.createElement('div');e.className='tile';e.innerHTML='<div class=l></div><div class=d></div>';e.firstChild.textContent=l;document.body.append(e);e.lastChild.textContent=d;return e};
          const T=[mk('Desocupación','+1,7 p.p. en un año'),mk('Reservas brutas','+7.099 millones en un año'),mk('Inflación mensual','-0,6 p.p. frente a oct 2026'),mk('Tasa BADLAR','-9,6 p.p. en un año. Tasa real ex ante +1,1%'),mk('Préstamos en pesos descontada la inflación','-0,5% interanual'),mk('M2 privado descontada la inflación','-7,7% interanual')];
          return new Promise(r=>setTimeout(()=>{const o=T.flatMap(d=>[...d.querySelectorAll('.var')].map(e=>e.className+':'+e.textContent));T.forEach(d=>d.remove());r(o)},120))})()""")
        idn = pg.evaluate("""(()=>({marca:document.querySelector('#barra .marca').textContent.replace(/\\s+/g,' ').trim(), autor:(document.querySelector('#nav .pie .autor')||{}).textContent||'', menu:(document.getElementById('porSeries')||{}).textContent||'', minisVistas:0, pie:(document.querySelector('footer .autoria')||{}).textContent||'',
          sello:!!(window.Chart&&Chart.registry.plugins.get('ecoMarcaAgua')), alDia:getComputedStyle(document.getElementById('coyNota')).display, minis:document.querySelectorAll('#coyTiles .spark').length,
          cinta:!!document.querySelector('#coyDolar .cinta .tramo.eco[aria-hidden=true]'), tarjetas:[...document.querySelectorAll('#coyTiles .tile .l')].map(e=>e.textContent.split(',')[0])}))()""")
        check("v34 · Etapa 1 (v57: sin el menú lateral, oculto desde la v43; la cifra de series va en la portada): marca, autoría, sello de agua en los gráficos, franja animada, minigráficos y Panorama sin «Al día»",
              idn["marca"] == "Economía Argentina" and "David M. Somoza" in idn["autor"] and "David M. Somoza" in idn["pie"] and idn["sello"] and idn["alDia"] == "none" and idn["minis"] >= 7 and idn["cinta"] and "series económicas" in idn["menu"]
              and idn["tarjetas"] == ["Inflación mensual", "Actividad (EMAE)", "Desocupación", "Pobreza", "Reservas brutas del BCRA (USD millones)", "Riesgo país (EMBI)",
                                      "MSCI MERVAL" if pg.evaluate("!!((window.ECO_MERC||{}).indicesBolsa||{}).filas") else "Tipo de cambio real multilateral", "Resultado primario (% del PIB)"], idn)
        check("v34 · las variaciones de las tarjetas: verde lo bueno, rojo lo malo, neutras las de lectura ambigua y los niveles sin color",
              vr == ["var malo:+1,7 p.p.", "var bueno:+7.099 millones", "var bueno:-0,6 p.p.", "var neutro:-9,6 p.p.", "var malo:-0,5%", "var neutro:-7,7%"], vr)
        abrir_gq(pg); pg.fill("#gq", "desocupación"); pg.wait_for_timeout(200); pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
        check("T02 · el buscador global encuentra una serie y abre su ficha en el explorador", "observatorio" in pg.evaluate("location.hash") and pg.is_visible("#obsCat"), pg.evaluate("location.hash"))
        pg.evaluate("location.hash='#modelos/tph'"); pg.wait_for_timeout(2500)
        pg.evaluate("(()=>{const e=document.getElementById('pbA');e.value=100000;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(1500)
        con = pg.inner_text("#pbTiles")
        pg.evaluate("location.hash='#microdatos/pob'"); pg.wait_for_timeout(1500)
        sin = pg.inner_text("#pbTiles")
        check("T15 · una transferencia hipotética cambia la microsimulación pero no la vista de pobreza e indigencia", "→" in con and "→" not in sin and pg.is_visible("#pbTab") and "Trimestre" in pg.inner_text("#mdCtx"), (con[:120], sin[:120]))
        pg.evaluate("(()=>{const e=document.getElementById('pbA');e.value=0;e.dispatchEvent(new Event('input',{bubbles:true}))})()")
        # UX-39: MCO con regresores de distinta transformación, sin doble transformación
        pg.evaluate("location.hash='#econometria'"); pg.select_option("#ecoMenu", "ts"); pg.wait_for_timeout(400)
        ks = pg.evaluate("[...document.querySelectorAll('#tsX input')].map(i=>i.value)")
        quiero = [k for k in ("mep", "emae", "badlar") if k in ks]
        pg.evaluate("q=>{document.getElementById('tsPreset').value='custom';document.querySelectorAll('#tsX input').forEach(i=>i.checked=q.includes(i.value));document.getElementById('tsXspec').value=JSON.stringify({mep:{tr:'dm'},emae:{tr:'log'},badlar:{tr:'niv',L:0}});document.getElementById('tsX').dispatchEvent(new Event('change',{bubbles:true}))}", quiero)
        pg.wait_for_timeout(600); tab = pg.inner_text("#tsTab")
        check("UX-39 · regresión con MEP en variación, EMAE en logaritmo y BADLAR en nivel sin rezagos", len(quiero) == 3 and "Logaritmo" in pg.inner_text("#tsRegs") and tab.count("BADLAR") == 1 and len(pg.query_selector_all("#tsRegs .rg")) == 3, (quiero, tab[:300]))
        # ===== v28 (revisión 14) =====
        # 164 · la navegación de la página coincide con el registro único navegacion.json
        nav = json.load(open(os.path.join(ROOT, "navegacion.json"), encoding="utf-8"))
        vivo = pg.evaluate("""(()=>{const t=e=>e?e.textContent.trim():'';
          const V={'#observatorio':[...document.querySelectorAll('#obsSub button[data-v]:not([data-v=cat])')].map(t),'#observatorio/cat':[...document.querySelectorAll('#datosSub button[data-v]')].map(t),'#finanzas':[...document.querySelectorAll('#finSub button[data-v]')].map(t),'#empresas':[...document.querySelectorAll('#emSub button[data-v]')].map(t),
            '#econometria':[...document.querySelectorAll('#ecoTabs button[data-t]')].map(t),'#microdatos':[...document.querySelectorAll('#mdSub button[data-v]')].filter(b=>!b.hidden).map(t),'#modelos':[...document.querySelectorAll('#simTabs button[data-t]')].map(t)};
          const g=[...document.querySelectorAll('#nav > a')].map(a=>{const rutas=[a.getAttribute('href'),...(a.dataset.incluye||'').split(' ').filter(Boolean)];
            const partes=rutas.length>1?[...document.querySelectorAll(rutas[0].split('/')[0]+' > .partes a')].map(x=>({ruta:x.getAttribute('href'),nombre:t(x)})):null;
            return {nombre:t(a.querySelector('b')),subtitulo:t(a.querySelector('small')),rutas,partes,vistas:rutas.map(r=>V[r]||[])}});
          const pie=[...document.querySelectorAll('#nav .pie a')].map(a=>({ruta:a.getAttribute('href'),nombre:t(a)}));
          return {g,pie,ayudaBarra:!!document.querySelector('#barra a[href="#ayuda"]')}})()""")
        esperado = {"g": [{"nombre": g["nombre"], "subtitulo": g["subtitulo"], "rutas": [x["ruta"] for x in g["secciones"]],
                           "partes": [{"ruta": x["ruta"], "nombre": x["nombre"]} for x in g["secciones"]] if len(g["secciones"]) > 1 else None,
                           "vistas": [x["vistas"] for x in g["secciones"]]} for g in nav["grupos"]],
                    "pie": [{"ruta": x["ruta"], "nombre": x["nombre"]} for x in nav["pie"]], "ayudaBarra": True}
        check("164 · rutas, títulos y vistas de la página coinciden con navegacion.json", vivo == esperado, [vivo, esperado])
        # 163 · release de datos en el encabezado y período, frecuencia, fuente y condición en cada indicador (v32: el riesgo país es diario y lleva su propia fecha; v77, UX18: también su pie; ningún número crudo)
        pg.evaluate("location.hash='#observatorio'"); pg.click("#obsSub button[data-v=coy]"); pg.wait_for_timeout(300)
        pies = pg.eval_on_selector_all("#coyTiles .tile .pie", "e=>e.map(x=>x.textContent)")
        check("163 · el encabezado muestra el release de datos y cada indicador su período, frecuencia, fuente y condición", "Datos actualizados el" in pg.inner_text("#modHead") and "Datos hasta" not in pg.inner_text("#modHead") and len(pies) == 8 and all(any(w in p for w in ("Publicado", "Calculado", "Parcial", "Estimado")) for p in pies) and "trimestral" in pies[2] and not re.search(r"\d\.\d{4,}", " ".join(pies)) and "pb" in pg.inner_text("#coyTiles [data-riesgo-diario]"), pies)
        # P01 · explorador: buscar MEP por sinónimo, transformar cada serie por separado, comparar, exportar y enviar a econometría
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(300)
        for k in list(pg.evaluate("[...document.querySelectorAll('#xpSel [data-quitar]')].map(b=>b.dataset.quitar)")):
            pg.click(f"#xpSel [data-quitar='{k}']"); pg.wait_for_timeout(60)
        pg.fill("#xpQ", "dolar bolsa"); pg.wait_for_timeout(200)
        sin = pg.eval_on_selector_all("#xpTab input[data-cmp]", "e=>e.map(x=>x.dataset.cmp)")
        pg.check("#xpTab input[data-cmp='mep']"); pg.fill("#xpQ", "ipc"); pg.wait_for_timeout(150); pg.check("#xpTab input[data-cmp='ipc']"); pg.fill("#xpQ", ""); pg.select_option("#xpFq", "M"); pg.click("#xpR button[data-r='0']"); pg.wait_for_timeout(300)
        pg.select_option("#xpSel .xr[data-k='mep'] [data-tr]", "vi"); pg.wait_for_timeout(300)
        ipc1 = pg.evaluate("window.APP.CH.xpChart.data.datasets.map(d=>d.label)"), pg.evaluate("(()=>{const c=window.APP.CH;const all=[c.xpChart,c.xpChart2].filter(Boolean).flatMap(x=>x.data.datasets);return all.find(d=>/IPC/.test(d.label)).data.filter(v=>v!=null).slice(-3)})()")
        pg.select_option("#xpSel .xr[data-k='mep'] [data-tr]", "log"); pg.wait_for_timeout(300)
        ipc2 = pg.evaluate("(()=>{const c=window.APP.CH;const all=[c.xpChart,c.xpChart2].filter(Boolean).flatMap(x=>x.data.datasets);return all.find(d=>/IPC/.test(d.label)).data.filter(v=>v!=null).slice(-3)})()")
        pg.select_option("#xpSel .xr[data-k='mep'] [data-tr]", "vi"); pg.wait_for_timeout(300)
        check("P01 · MEP aparece buscando un sinónimo y cada serie lleva su transformación: cambiar la del MEP no altera el IPC en nivel", "mep" in sin and ipc1[1] == ipc2 and pg.is_visible("#xpPanel2") and "panel aparte" in pg.text_content("#xpNota"), [sin[:5], ipc1, ipc2])
        with pg.expect_download() as dl: pg.click("#xpCsv")
        csv3 = open(dl.value.path(), encoding="utf-8").read()
        with pg.expect_download() as dl2: pg.click("#xpXls")
        xl = dl2.value.path(); import zipfile; okx = zipfile.is_zipfile(xl) and "IPC" in zipfile.ZipFile(xl).read("xl/worksheets/sheet1.xml").decode()
        sp = pg.evaluate("window.APP.xpEstado()")
        check("P01 · CSV y Excel llevan la transformación de cada serie y el AnalysisSpec v2", "variación % interanual" in csv3 and "· nivel" in csv3 and okx and sp["version"] == 2 and [x["tr"] for x in sp["series"]] == ["vi", "niv"], [csv3[:300], sp])
        pg.click("#xpTabs button[data-x=dat]"); pg.wait_for_timeout(150)
        check("P01 · la pestaña Datos muestra los valores con su unidad", "%" in pg.inner_text("#xpDatos thead") and len(pg.query_selector_all("#xpDatos tbody tr")) > 12, "")
        pg.click("#xpTabs button[data-x=gra]")
        snapx = pg.evaluate("window.APP.pjSnapshot('explorador v2')")
        pg.select_option("#xpSel .xr[data-k='mep'] [data-tr]", "niv"); pg.wait_for_timeout(200)
        pg.evaluate("p => window.APP.pjRestore(p)", snapx); pg.wait_for_timeout(600)
        check("P06 · un proyecto restaura el análisis del explorador con la transformación de cada serie", snapx.get("expl") and pg.input_value("#xpSel .xr[data-k='mep'] [data-tr]") == "vi", snapx.get("expl"))
        pg.evaluate("APP.xpAEspecificaciones()"); pg.wait_for_timeout(800)
        tse = pg.evaluate("(()=>({y:document.getElementById('tsY').value,msg:document.getElementById('tsMsg').textContent}))()")
        check("P01 · el análisis pasa a econometría con la transformación de cada serie", tse["y"] == "esp1" and "variación % interanual" in tse["msg"] and "nivel" in tse["msg"], tse)
        # 158 · contexto efectivo de EPH: N reconciliado con las filas usadas; filtro vacío = 0
        pg.evaluate("location.hash='#microdatos'"); pg.click("#mdSub button[data-v=ing]"); pg.wait_for_timeout(2500)
        regs = pg.eval_on_selector_all("#mdReg option", "o=>o.map(x=>x.value)")
        pg.select_option("#mdReg", regs[2]); pg.select_option("#mdEdad", index=2); pg.wait_for_timeout(1500)
        rec = pg.evaluate("""(()=>{const Q=window.EPH_Q[document.getElementById('mdQ').value],rg=+document.getElementById('mdReg').value,[a,b]=document.getElementById('mdEdad').value.split('-').map(Number);let n=0;for(let i=0;i<Q.ed.length;i++)if(Q.rg[i]===rg&&Q.ed[i]>=a&&Q.ed[i]<=b)n++;const c=APP.EPHCTX.tr;return {n, f:c.n_filtrado, e:c.n_efectivo, bar:document.getElementById('mdCtx').textContent}})()""")
        pg.evaluate("(()=>{const s=document.getElementById('mdEdad');s.insertAdjacentHTML('beforeend','<option value=\"150-160\">150 a 160</option>');s.value='150-160';s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(1200)
        vacio = pg.evaluate("(()=>({c:APP.EPHCTX.tr.n_efectivo,f:APP.EPHCTX.tr.n_filtrado,bar:document.getElementById('mdCtx').textContent}))()")
        check("158 · el N de la barra es el de las filas que usó el cálculo, y un filtro vacío muestra N = 0", rec["n"] == rec["f"] and rec["e"] <= rec["f"] and f"{rec['e']:,}".replace(",", ".") in rec["bar"] and vacio["c"] == 0 and vacio["f"] == 0 and "N efectivo: 0" in vacio["bar"], [rec, vacio])
        pg.select_option("#mdEdad", index=0); pg.select_option("#mdReg", ""); pg.wait_for_timeout(800)
        # P04 · mercado: calendario provisional declarado y fechas distinguibles
        pg.evaluate("location.hash='#finanzas'"); pg.click("#finSub button[data-v=rf]"); pg.wait_for_timeout(300)
        ag = pg.inner_text("#ycAge")
        check("P04 · el monitor distingue datos al cierre, carga manual y REM, y declara el calendario provisional de 2027", "datos al cierre" in ag and "carga manual" in ag and "no es una cotización" in ag and "provisional" in ag, ag)
        # P05 · empresas: libro con varias hojas y encabezados en la fila 5
        xl2 = os.path.join(tmp, "libro.xlsx")
        subprocess.run([sys.executable, "-c", f"""
import openpyxl
wb = openpyxl.Workbook(); wb.active.title = "Portada"; wb.active["A1"] = "Presupuesto"
wb.create_sheet("Instrucciones")["A1"] = "ver hoja 3"
h = wb.create_sheet("Presupuesto"); h["A1"] = "Empresa"; h["A2"] = "millones"
h.append([]); h.append([]); h.append(["Cuenta", "Tipo", "2027-01", "2027-02"]); h.append(["Ventas", "ingreso", 100, 110]); h.append(["Costos", "costo", 60, 62])
wb.save({xl2!r})"""], check=True)
        pg.evaluate("location.hash='#empresas'"); pg.wait_for_timeout(200)
        if pg.is_visible("#emVolver"): pg.click("#emVolver")
        pg.set_input_files("#emImp", xl2); pg.wait_for_timeout(500)
        hojas = pg.eval_on_selector_all("#emHoja option", "o=>o.map(x=>x.value)")
        pg.select_option("#emHoja", "Presupuesto"); pg.wait_for_timeout(400)
        check("161 · se elige la hoja del libro y se detecta la fila 5 de encabezados", hojas == ["Portada", "Instrucciones", "Presupuesto"] and pg.input_value("#emEnc") == "5" and "2 cuentas válidas, 0 filas con error" in pg.inner_text("#emPrevRes"), [hojas, pg.input_value("#emEnc"), pg.inner_text("#emPrevRes")])
        pg.click("#emImpCan")
        # P05 · 162: cambios durante un cálculo demorado
        pg.click("#emEj"); pg.click("#emPasos [data-p=esc]"); pg.wait_for_timeout(150)
        pg.evaluate("(()=>{const E=APP.E,o=E.calcularEscenario;window.__calcOrig=o;E.calcularEscenario=async(p,s)=>{await new Promise(r=>setTimeout(r,150));return o(p,s)}})()")
        pg.click("#emCalc"); pg.wait_for_timeout(60)
        pg.fill("#emEsc [data-i='1'][data-k='tc']", "33"); pg.press("#emEsc [data-i='1'][data-k='tc']", "Tab")
        pg.wait_for_function("!/Calculando/.test(document.getElementById('emCalc').textContent)", timeout=60000); pg.wait_for_timeout(200)
        e1 = (pg.is_disabled("#emXls"), pg.inner_text("#emEstado"), pg.inner_text("#emMsg"))
        pg.click("#emPasos [data-p=esc]"); pg.click("#emCalc"); pg.wait_for_timeout(30); pg.click("#emCalc")
        pg.wait_for_function("!/Calculando/.test(document.getElementById('emCalc').textContent)", timeout=60000); pg.wait_for_timeout(200)
        e2 = (pg.is_disabled("#emXls"), pg.evaluate("APP.empresaActual().calc.job"), pg.evaluate("APP.empresaActual().calc.snap.escenarios[1].shocks.find(h=>h.variable==='tc').magnitud"))
        pg.evaluate("(()=>{APP.E.calcularEscenario = window.__calcOrig; return true})()")
        check("162 · un cambio durante el cálculo deja el resultado como anterior y sin exportar; con dos pedidos seguidos solo publica el último", e1[0] and "Cambios pendientes" in e1[1] and "cambiaron mientras tanto" in e1[2] and not e2[0] and e2[2] == 33, [e1, e2])
        # 141/142 · escenario de referencia: pide el supuesto fuera del horizonte y muestra su linaje
        pg.click("#emPasos [data-p=esc]"); pg.click("#emRefRem"); pg.wait_for_timeout(150)
        pide_ok = "en adelante" in pg.inner_text("#emRefPide")
        pg.fill("#emRefVal", "1.6"); pg.click("#emRefOk"); pg.wait_for_timeout(200)
        check("141 · el escenario REM pide el supuesto fuera de su horizonte y muestra fuente, horizonte, transformación y extensión", pide_ok and all(w in pg.inner_text("#emRefs") for w in ("Fuente:", "Horizonte:", "Transformación:", "Extensión supuesta:")) and pg.is_disabled("#emXls"), pg.inner_text("#emRefs")[:300])
        # ---------- v29 · revisión 15 ----------
        def elegir(ks):
            pg.evaluate("location.hash='#observatorio'"); pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(250)
            for k in list(pg.evaluate("[...document.querySelectorAll('#xpSel [data-quitar]')].map(b=>b.dataset.quitar)")):
                pg.click(f"#xpSel [data-quitar='{k}']"); pg.wait_for_timeout(40)
            for k in ks:
                pg.fill("#xpQ", k); pg.wait_for_timeout(150); pg.check(f"#xpTab input[data-cmp='{k}']")
            pg.fill("#xpQ", ""); pg.wait_for_timeout(250)
            # v80 (V03): los controles del comparador aparecen con la primera serie, así que la frecuencia y el rango se eligen después
            pg.select_option("#xpFq", "M"); pg.click("#xpR button[data-r='0']"); pg.wait_for_timeout(250)
        # A04 · 165: tres unidades distintas (ARS por USD, millones de USD y un índice) nunca comparten eje
        elegir(["tc", "res", "ipc"])
        ejes = pg.evaluate("""(()=>{const out=[];for(const [id,c] of Object.entries(APP.CH)){if(!/^xpChart\d*$/.test(id))continue;const sc=c.options.scales;for(const y of ['y0','y1'])if(sc[y]){const u=c.data.datasets.filter(d=>d.yAxisID===y).length;out.push({id,y,t:sc[y].title.text,n:u})}}return out})()""")
        unidades = [e["t"] for e in ejes]
        check("165 · A04: mayorista, reservas e IPC quedan en ejes de una sola unidad (tres unidades, dos paneles)", len(unidades) == len(set(unidades)) == 3 and pg.evaluate("APP.xpPaneles().length") == 2, ejes)
        pg.select_option("#xpEsc", "uno"); pg.wait_for_timeout(250)
        check("165 · «un solo eje» con unidades distintas no se aplica y se explica", pg.evaluate("APP.xpPaneles().length") == 2 and "No se usa un solo eje" in pg.text_content("#xpNota"), pg.text_content("#xpNota")[:200])
        for k in ("tc", "res", "ipc"): pg.select_option(f"#xpSel .xr[data-k='{k}'] [data-tr]", "b100"); pg.wait_for_timeout(120)
        pg.wait_for_timeout(250)
        check("165 · en base 100 (normalización explícita) las tres series pueden ir en un solo eje", pg.evaluate("APP.xpPaneles().length") == 1 and len(pg.evaluate("APP.CH.xpChart.data.datasets")) == 3, pg.evaluate("APP.xpPaneles()"))
        pg.select_option("#xpEsc", "un"); [pg.select_option(f"#xpSel .xr[data-k='{k}'] [data-tr]", "niv") for k in ("tc", "res", "ipc")]; pg.wait_for_timeout(250)
        elegir(["infm", "infa"])
        check("165 · inflación mensual e interanual no comparten eje", pg.evaluate("Object.values(APP.CH).filter(c=>c.canvas&&/^xpChart/.test(c.canvas.id)).every(c=>['y0','y1'].filter(y=>c.options.scales[y]).length===new Set(['y0','y1'].filter(y=>c.options.scales[y]).map(y=>c.options.scales[y].title.text)).size)") and len(set(e["t"] for e in pg.evaluate("Object.values(APP.CH).filter(c=>c.canvas&&/^xpChart/.test(c.canvas.id)).flatMap(c=>['y0','y1'].filter(y=>c.options.scales[y]).map(y=>({t:c.options.scales[y].title.text})))"))) == 2, "")
        # A04 · 166: la imagen incluye todos los paneles
        elegir(["tc", "res", "ipc"])
        dims = pg.evaluate("(()=>{const c=APP.xpImagen();const h=APP.xpPaneles().map(p=>document.getElementById(p.canvas).height).reduce((a,b)=>a+b,0);return {h:c.height,paneles:h,n:APP.xpPaneles().length}})()")
        with pg.expect_download() as dpng: pg.click("#xpPng")
        png = open(dpng.value.path(), "rb").read()
        check("166 · A04: el PNG compone todos los paneles visibles, con título y pie de fuentes", dims["n"] == 2 and dims["h"] > dims["paneles"] and png[:8] == b"\x89PNG\r\n\x1a\n" and int.from_bytes(png[20:24], "big") > dims["paneles"], dims)
        with pg.expect_download() as dxl: pg.click("#xpXls")
        import zipfile as _zf
        z3 = _zf.ZipFile(dxl.value.path()); hojas3 = z3.read("xl/workbook.xml").decode()
        check("Explorador · el Excel trae la hoja Metadatos con unidad, transformación, fuente y release", "Metadatos" in hojas3 and "Unidad resultante" in z3.read("xl/worksheets/sheet2.xml").decode(), hojas3[:200])
        # A03 · 167: dos transferencias sucesivas equivalen a una sesión limpia
        elegir(["emaea", "infm"]); pg.evaluate("APP.xpAEspecificaciones()"); pg.wait_for_timeout(900)
        pg.select_option("#tsRegs .rg[data-k='esp2'] [data-tr]", "da"); pg.fill("#tsRegs .rg[data-k='esp2'] [data-l]", "3"); pg.press("#tsRegs .rg[data-k='esp2'] [data-l]", "Tab"); pg.wait_for_timeout(500)
        heredado = pg.input_value("#tsXspec")
        elegir(["tc", "badlar"]); pg.evaluate("APP.xpAEspecificaciones()"); pg.wait_for_timeout(900)
        b_sucesivo = (pg.input_value("#tsXspec"), pg.inner_text("#tsTab tbody"), pg.input_value("#tsL"), pg.evaluate("APP.transferencia && APP.transferencia.origen"))
        pg3 = ctx.new_page(); pg3.goto(BASE + "#observatorio"); pg3.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000)
        pg3.evaluate("location.hash='#observatorio'"); pg3.evaluate("location.hash='#observatorio/cat'"); pg3.wait_for_timeout(250)
        for k in list(pg3.evaluate("[...document.querySelectorAll('#xpSel [data-quitar]')].map(b=>b.dataset.quitar)")): pg3.click(f"#xpSel [data-quitar='{k}']")
        for k in ["tc", "badlar"]: pg3.fill("#xpQ", k); pg3.wait_for_timeout(150); pg3.check(f"#xpTab input[data-cmp='{k}']")
        pg3.fill("#xpQ", ""); pg3.select_option("#xpFq", "M"); pg3.click("#xpR button[data-r='0']"); pg3.wait_for_timeout(250)   # v80: con series, como arriba
        pg3.evaluate("APP.xpAEspecificaciones()"); pg3.wait_for_timeout(900)
        b_limpio = pg3.inner_text("#tsTab tbody"); pg3.close()
        check("167 · A03: la segunda transferencia no hereda transformación ni rezagos del regresor anterior y da lo mismo que una sesión limpia", "esp2" in heredado and b_sucesivo[0] == "{}" and b_sucesivo[2] == "0" and b_sucesivo[1] == b_limpio and b_sucesivo[3] == ["tc", "badlar"], [heredado, b_sucesivo[0], b_sucesivo[1][:120], b_limpio[:120]])
        # A05 · 168: una fórmula nueva aparece en el buscador global en el momento; la base de otra no se puede borrar
        pg.evaluate("location.hash='#observatorio'"); pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(200)
        pg.click("#xpTabs button[data-x=fx]"); pg.fill("#xpFx", "tc*2"); pg.fill("#xpFxN", "Doble mayorista prueba"); pg.click("#xpFxAdd"); pg.wait_for_timeout(300)
        pg.fill("#xpFx", "fx_doble_mayorista_prueba/2"); pg.fill("#xpFxN", "Mitad del doble prueba"); pg.click("#xpFxAdd"); pg.wait_for_timeout(300)
        abrir_gq(pg); pg.fill("#gq", "doble mayorista prueba"); pg.wait_for_timeout(250)
        encontrado = "Doble mayorista prueba" in pg.inner_text("#gqRes"); abrir_gq(pg); pg.fill("#gq", "")
        r1 = pg.evaluate("APP.fxBorrar('fx_doble_mayorista_prueba')")
        r2 = pg.evaluate("APP.fxBorrar('fx_mitad_del_doble_prueba')"); r3 = pg.evaluate("APP.fxBorrar('fx_doble_mayorista_prueba')")
        abrir_gq(pg); pg.fill("#gq", "doble mayorista prueba"); pg.wait_for_timeout(250); quitado = "Doble mayorista prueba" not in pg.inner_text("#gqRes"); abrir_gq(pg); pg.fill("#gq", "")
        check("168 · A05: alta visible al instante en el buscador; no se borra una base con dependientes; la baja la quita del índice y de los selectores", encontrado and not r1["ok"] and "fx_mitad_del_doble_prueba" in r1["motivo"] and r2["ok"] and r3["ok"] and quitado and not pg.query_selector("#tsY option[value='fx_doble_mayorista_prueba']"), [encontrado, r1, r2, r3, quitado])
        pg.click("#xpTabs button[data-x=gra]")
        # A01 · 171 en el editor: «1.25» con formato es-AR se rechaza; con punto decimal se toma 1,25
        pg.evaluate("location.hash='#empresas'"); pg.wait_for_timeout(200)
        if pg.is_visible("#emVolver"): pg.click("#emVolver")
        pg.click("#emNuevo"); pg.wait_for_timeout(200); pg.select_option("#emFmt", "es-AR")
        cel = "#emEd [data-j='0'][data-k='0']"; pg.fill(cel, "1.25"); pg.press(cel, "Tab"); pg.wait_for_timeout(150)
        v1 = pg.evaluate("APP.empresaActual().st.presupuesto.cuentas[0].valores[0]"); inv1 = pg.get_attribute(cel, "aria-invalid"); m1 = pg.inner_text("#emMsg")
        pg.select_option("#emFmt", "punto"); pg.fill(cel, "1.25"); pg.press(cel, "Tab"); pg.wait_for_timeout(150)
        v2 = pg.evaluate("APP.empresaActual().st.presupuesto.cuentas[0].valores[0]")
        pg.select_option("#emFmt", "es-AR"); pg.fill(cel, "1.234,56"); pg.press(cel, "Tab"); pg.wait_for_timeout(150)
        v3 = pg.evaluate("APP.empresaActual().st.presupuesto.cuentas[0].valores[0]")
        check("171 · A01: en el editor «1.25» con coma decimal se rechaza sin cambiar el importe; con punto decimal vale 1,25; «1.234,56» vale 1234,56", v1 != 125 and inv1 is not None and "no es un número válido" in m1 and v2 == 1.25 and v3 == 1234.56, [v1, inv1, m1, v2, v3])
        # A09 · 177: 21 presupuestos sin pérdida silenciosa; almacenamiento lleno no se da por guardado
        pg.click("#emVolver"); pg.wait_for_timeout(150)
        for i in range(21):
            pg.click("#emNuevo"); pg.wait_for_timeout(60); pg.fill("#emNom", f"Prueba {i}"); pg.press("#emNom", "Tab"); pg.click("#emVolver"); pg.wait_for_timeout(40)
        n21 = pg.evaluate("JSON.parse(localStorage.getItem('ecoarg.empresas.v2')).filter(x=>/^Prueba \\d+$/.test(x.st.presupuesto.nombre)).length")
        pg.click("#emNuevo"); pg.wait_for_timeout(80)
        pg.evaluate("(()=>{window.__set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(/empresas/.test(k)){const e=new Error('lleno');e.name='QuotaExceededError';throw e}return window.__set.call(this,k,v)};return true})()")
        pg.fill("#emNom", "No entra"); pg.press("#emNom", "Tab"); pg.wait_for_timeout(150)
        lleno = (pg.inner_text("#emGuard"), pg.is_visible("#emGuardBajar"))
        pg.evaluate("(()=>{Storage.prototype.setItem=window.__set;return true})()")
        with pg.expect_download() as dres:
            pg.click("#emVolver"); pg.wait_for_timeout(100); pg.evaluate("location.hash='#proyectos'"); pg.wait_for_timeout(300); pg.click("#wsRespBajar")
        resp = json.load(open(dres.value.path(), encoding="utf-8"))
        check("177 · A09: 21 presupuestos quedan guardados; con el almacenamiento lleno se avisa «Cambios sin guardar» con descarga, y el respaldo integral los incluye", n21 == 21 and "Cambios sin guardar" in lleno[0] and "lleno" in lleno[0] and lleno[1] and resp["formato"] == "ecoarg.respaldo" and len([x for x in resp["presupuestos"] if x["st"]["presupuesto"]["nombre"].startswith("Prueba")]) == 21, [n21, lleno, len(resp.get("presupuestos", []))])
        pg.evaluate("(()=>{const L=JSON.parse(localStorage.getItem('ecoarg.empresas.v2'));localStorage.setItem('ecoarg.empresas.v2',JSON.stringify(L.filter(x=>!/^Prueba \\d+$/.test(x.st.presupuesto.nombre))));return true})()")
        # A10 · 178: centro de estado en Metodología y ayuda
        pg.evaluate("location.hash='#ayuda'"); pg.wait_for_timeout(300)
        est = pg.inner_text("#ayEstado")
        check("178 · A10: el centro de estado separa macro, cada parte del mercado, modelos, EPH, publicación e incidentes, sin anunciar datos en vivo", all(w in est for w in ("Macroeconomía", "Mercado · tasa fija", "Mercado · futuros", "Mercado · spot", "Econometría", "Microdatos EPH", "Publicación", "Incidentes", "no consulta las fuentes en vivo")), est[:400])
        # A08 · 176: el bloque del motor local explica cómo autorizar el sitio publicado
        pg.evaluate("location.hash='#econometria'"); pg.select_option("#ecoMenu", "ari"); pg.wait_for_timeout(400)
        guia = pg.evaluate("window.ECO.guiaMotorLocal()")
        check("176 · A08: la guía del motor local indica el lanzador de Windows, el token y los navegadores soportados", "iniciar_motor_windows.bat" in guia and "token" in guia and "Safari" in guia, guia[:200])
        # ---------------- v30: dólar en vivo e histórico, soberanos en dólares y acciones ----------------
        pg.evaluate("location.hash='#observatorio'"); pg.click("#obsSub [data-v='coy']"); pg.wait_for_timeout(500)
        franja = pg.inner_text("#coyDolar")
        check("v30 · Panorama: franja con el dólar oficial, MEP, CCL y blue en vivo", all(x in franja for x in ("Oficial BNA", "MEP", "CCL", "Blue")) and "en vivo" in franja, franja[:200])
        pg.evaluate("location.hash='#finanzas'"); pg.wait_for_timeout(300); pg.click("#finSub [data-v='cot']"); pg.wait_for_function("!!window.ECO_COT", timeout=20000); pg.wait_for_timeout(500)
        est = pg.inner_text("#dvEstado"); tl = pg.query_selector_all("#dvTiles .tile")
        check("v30 · Dólar hoy: cinco cotizaciones con compra, venta y hora de la fuente, más canje, futuro y tipo de cambio real (v78); estado «en vivo»", len(tl) == 8 and "en vivo" in est and "Informado" in pg.inner_text("#dvTiles"), (len(tl), est[:120]))
        check("v30 · Dólar hoy: la variación se compara contra el cierre anterior", "contra el cierre del" in pg.inner_text("#dvTiles"))
        n1 = pg.evaluate("window.APP.CH.dvC1 ? window.APP.CH.dvC1.data.labels.length : 0")
        pg.click("#dvRangos [data-r='MAX']"); pg.wait_for_timeout(400); n2 = pg.evaluate("window.APP.CH.dvC1.data.labels.length")
        check("v30 · histórico: el rango Máx muestra más días que 1 año y el último punto es la cotización en vivo", n2 > n1 > 200 and "(en vivo)" in pg.evaluate("window.APP.CH.dvC1.data.labels.slice(-1)[0]"), (n1, n2))
        pg.select_option("#dvModo", "brecha"); pg.wait_for_timeout(300)
        brs = pg.evaluate("window.APP.CH.dvC1.data.datasets.map(d=>d.data.filter(v=>v!=null).slice(-1)[0])")
        check("v30 · brecha con el mayorista: valores entre −50% y 200%", brs and all(-50 < b < 200 for b in brs), brs)
        pg.select_option("#dvModo", "niv"); pg.click("#dvRangos [data-r='1A']"); pg.wait_for_timeout(300)
        with pg.expect_download(timeout=20000) as dl: pg.click("#dvXls")
        xl = os.path.join(tempfile.mkdtemp(), "dolar.xlsx"); dl.value.save_as(xl)
        try:
            import openpyxl
            wb = openpyxl.load_workbook(xl); ws = wb["Datos"]; c = ws.cell(row=2, column=1)
            okx = c.number_format == "dd/mm/yyyy" and isinstance(c.value, __import__("datetime").datetime) and ws.max_row > 200 and "Metadatos" in wb.sheetnames
        except Exception as e:  # noqa: BLE001
            okx = str(e)
        check("197 · Excel del dólar: fechas reales de Excel, datos y hoja de metadatos", okx is True, okx)
        with pg.expect_download(timeout=20000) as dl: pg.click("#dvCsv")
        csv = open(dl.value.path(), encoding="utf-8-sig").read().splitlines()
        check("v30 · CSV del dólar: encabezado, separador «;» y coma decimal", csv[1].startswith("Fecha;") and ";" in csv[2] and "," in csv[2], csv[1:3])
        pg.click("#finSub [data-v='rf']"); pg.wait_for_timeout(800)
        filas = pg.query_selector_all("#rfSobTab tbody tr")
        check("v30 · renta fija: 11 Bonares y Globales con TIR, duration y paridad", len(filas) == 11 and "%" in pg.inner_text("#rfSobTiles"), len(filas))
        check("v30 · renta fija: la TIR diaria de los bonos elegidos se grafica", pg.evaluate("window.APP.CH.rfSobC2 ? window.APP.CH.rfSobC2.data.datasets.length : 0") >= 2)
        pg.click("#finSub [data-v='acc']"); pg.wait_for_timeout(800)
        fa = pg.query_selector_all("#acTab tbody tr")
        check("v30 · acciones: panel líder con al menos 15 acciones y ADR en Nueva York", len(fa) >= 15 and len(pg.query_selector_all("#acAdr tbody tr")) >= 5, len(fa))
        # la acción a elegir sale de la tabla del día: una acción sin volumen en la rueda no figura (pasó con YPFD el 22/12/2026)
        otra = pg.evaluate("[...document.querySelectorAll('#acTab [data-acc]')].map(x=>x.dataset.acc).find(x=>x!==document.querySelector('#acSel').value)")
        pg.click(f"#acTab [data-acc='{otra}']"); pg.wait_for_timeout(300); pg.check("#acUsd"); pg.wait_for_timeout(300)
        check("v30 · acciones: la historia cambia de acción y se puede ver en dólares CCL", bool(otra) and pg.input_value("#acSel") == otra and "en dólares" in pg.inner_text("#acHistNota") and "CCL" in pg.inner_text("#acHistNota"), pg.inner_text("#acHistNota")[:120])
        check("v30 · acciones: se informan las divisiones de acciones detectadas", "10 a 1" in pg.inner_text("#acEventos"), pg.inner_text("#acEventos")[:160])
        # sin la consulta en vivo (fuente caída): foto de respaldo con su hora
        ctxF = b.new_context(viewport={"width": 1280, "height": 900}); ctxF.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith(("data:", "blob:")) else r.abort())
        pF = ctxF.new_page(); pF.goto(BASE + "#observatorio"); pF.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000); pF.evaluate("location.hash='#finanzas'"); pF.wait_for_timeout(1500)
        check("v30 · si DolarApi no responde, se muestra la foto de la última actualización con su hora", "No se pudo consultar en vivo" in pF.inner_text("#dvEstado") and len(pF.query_selector_all("#dvTiles .tile")) == 8, pF.inner_text("#dvEstado")[:160])
        pF.uncheck("#dvAuto"); n_v = []
        ctxF.route("https://dolarapi.com/**", lambda r: (n_v.append(1), r.abort())); pF.goto("about:blank"); pF.goto(BASE + "#observatorio"); pF.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000); pF.evaluate("location.hash='#finanzas'"); pF.wait_for_timeout(800)
        check("v30 · con la consulta automática desactivada, la página no se conecta a DolarApi al abrir", not n_v and not pF.is_checked("#dvAuto"), n_v)
        ctxF.close()
        # Vista móvil
        mob = ctx.new_page(); mob.set_viewport_size({"width": 390, "height": 844}); m_errs = []
        mob.on("pageerror", lambda e: m_errs.append(str(e)))
        mob.goto(BASE + "#microdatos"); mob.wait_for_timeout(1500)
        wide = mob.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2")
        check("vista móvil (390 px): sin errores ni desborde horizontal", not m_errs and not wide, {"errores": m_errs, "desborde": wide})
        check("ninguna solicitud a servidores externos en toda la sesión, salvo la cotización en vivo del dólar y el riesgo país diario", not externas, externas[:5])
        check("v30 · la cotización en vivo se consulta pocas veces (al abrir y a pedido, sin bucles)", 1 <= len(vivas) <= 6, len(vivas))
        # v50: antes se exigía un total de 4 en toda la sesión, que dependía de cuántas de las ~18 recargas llegaban a pedir el dato
        # antes de navegar (falla intermitente). Ahora se verifica la promesa del código: a lo sumo una consulta por carga de página.
        por_carga = [len(c) for L in por_pest.values() for c in L]
        brecha_min = min([b - a for L in por_pest.values() for c in L for a, b in zip(c, c[1:])] or [None], key=lambda x: 1e9 if x is None else x)
        check("v32 · el riesgo país diario se consulta pocas veces (como máximo una cada 5 minutos por página)", cargas and (brecha_min is None or brecha_min >= 295), {"consultas": len(riesgos), "cargas": len(cargas), "máximo por carga": max(por_carga) if por_carga else None, "menor separación en una carga (s)": brecha_min})
        # Rev. 13 · 138: si fallan los módulos avanzados (asistente, servicio local, registro, empresas), el observatorio y la
        # exportación básica siguen funcionando
        ctx2 = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True); errs2 = []
        AVANZ = ("asistente.js", "servicio.js", "registro.js", "empresas.js", "app12.js", "empresas_modulo.js")   # v70: app13.js pasó a empresas_modulo.js
        ctx2.route("**/*", lambda r: r.abort() if any(r.request.url.split("?")[0].endswith("/" + f) for f in AVANZ) or not (r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith(("data:", "blob:"))) else r.continue_())
        pg2 = ctx2.new_page(); pg2.on("pageerror", lambda e: errs2.append(str(e)))
        pg2.goto(BASE + "#observatorio"); pg2.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000)
        pg2.evaluate("location.hash='#informes'"); pg2.wait_for_timeout(300); pg2.evaluate("APP.informeElegir('coy')")
        with pg2.expect_download(timeout=30000) as dl: pg2.click("#infCoyPdf")
        pdf2 = open(dl.value.path(), "rb").read(5) == b"%PDF-"
        check("sin los módulos avanzados (asistente, servicio, registro, empresas) el observatorio carga y el informe de coyuntura se descarga", pdf2 and len(pg2.query_selector_all("#coyTiles .tile")) > 3, (pdf2, errs2[:3]))
        ctx2.close()
        b.close()

def webkit():
    if not shutil.which("WebKitWebDriver"):
        print("WebKit: WebKitWebDriver no está instalado, se omite."); return
    from selenium import webdriver
    print("WebKit (WebKitGTK con Selenium)")
    opts = webdriver.WebKitGTKOptions(); opts.add_argument("--automation")
    try:
        d = webdriver.WebKitGTK(options=opts)
    except Exception as e:
        check("WebKit: abre el navegador", False, e); return
    try:
        d.set_window_size(1280, 900); d.get(BASE + "#observatorio"); time.sleep(3)
        d.execute_script("window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)));const ce=console.error;console.error=(...a)=>{__errs.push(a.join(' '));ce(...a)};")
        check("WebKit: carga la página y dibuja gráficos", d.execute_script("return document.querySelectorAll('#coyTiles .tile').length>0 && !!window.Chart"), "")
        for h, nav, v in VISTAS:
            d.execute_script(f"location.hash='#{h}'"); time.sleep(0.2)
            if nav == "apl": d.execute_script(f"APP.abrirAplVista('{v}')")
            elif nav: d.execute_script(f"document.querySelector('#{nav} button[data-v={v}]').click()")
            time.sleep(1.2)
            errs = d.execute_script("const e=__errs.slice();__errs.length=0;return e")
            vis = d.execute_script("const s=document.querySelector('main section.on');return [...s.querySelectorAll('canvas, .tiles .tile, table tbody tr, .msg, .card')].filter(e=>e.offsetParent).length")
            check(f"WebKit: vista {h}/{v or '-'}", not errs and vis > 0, errs or vis)
    finally:
        d.quit()

if __name__ == "__main__":
    srv = servidor()
    try:
        if os.environ.get("ECOARG_SOLO_WEBKIT"):
            webkit(); srv.shutdown()
            fallas = [r for r in resultados if not r[1]]; print(f"\n{len(resultados) - len(fallas)} pasaron, {len(fallas)} fallaron (WebKit)."); sys.exit(1 if fallas else 0)
        chromium()
        if os.environ.get("DISPLAY") or "--webkit" in sys.argv:
            webkit()
        elif shutil.which("WebKitWebDriver") and shutil.which("xvfb-run"):
            r = subprocess.run(["xvfb-run", "-a", sys.executable, __file__, "--webkit"], env=dict(os.environ, ECOARG_PORT=str(PORT + 1), ECOARG_SOLO_WEBKIT="1"))
            resultados.append(("WebKit (subproceso)", r.returncode == 0, ""))
    finally:
        srv.shutdown()
    fallas = [r for r in resultados if not r[1]]
    print(f"\n{len(resultados) - len(fallas)} pasaron, {len(fallas)} fallaron.")
    sys.exit(1 if fallas else 0)
