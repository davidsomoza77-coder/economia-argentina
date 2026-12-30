"""v52 · informes automáticos por módulo con carátula y cabecera, tipografía armonizada y correcciones de la auditoría técnica v48.
Comprueba que cada módulo ofrece su informe con título fijo (PDF, Excel y «Personalizar»), que el PDF lleva la carátula y la cabecera
como imágenes, que personalizar pasa las series al informe de seguimiento, que Empresas descarga el Informe de Valuación, que la
plataforma usa dos familias tipográficas, y los hallazgos H01 (nada exportable tras un error), H06 (raíz del ECM) y H07 (tasa sin
redondear) en el navegador. Uso: python tests/test_v52_informes.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V52", "8796"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:300]), flush=True)


def main():
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:") else r.abort()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []
        ctx = b.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio/coy"); pg.wait_for_timeout(4000)
        # 1. Panorama: el titular, las tarjetas con sus gráficos debajo y el informe del módulo
        r = pg.evaluate("[!document.getElementById('coyTiles').hidden, document.querySelectorAll('#coyTiles .tile').length, (document.querySelector('#infModObs b')||{}).textContent]")
        ok("Panorama: debajo del titular siguen las tarjetas con sus gráficos, y al pie el Informe de Coyuntura", r[0] and r[1] >= 6 and r[2] == "Informe de Coyuntura", r)
        with pg.expect_download(timeout=90000) as d: pg.click("#infModObs button[data-f=pdf]")
        raw = open(d.value.path(), "rb").read()
        ok("el Informe de Coyuntura se descarga en PDF con la carátula y la cabecera como imágenes", raw[:5] == b"%PDF-" and raw.count(b"/Filter /DCTDecode") == 2 and b"/ImP Do" in raw and d.value.suggested_filename.startswith("informe_coyuntura"), (d.value.suggested_filename, raw.count(b"DCTDecode")))
        vistos = {}
        for v in ("act", "exp", "fm", "mon"):
            pg.evaluate(f"location.hash='#observatorio/{v}'"); pg.wait_for_timeout(1200)
            pg.evaluate(f"(()=>{{const b=document.querySelector('#obsSub button[data-v={v}]');if(b&&b.getAttribute('aria-pressed')!=='true')b.click()}})()"); pg.wait_for_timeout(700)
            vistos[v] = pg.evaluate("(()=>{const d=document.getElementById('infModObs');return d&&!d.hidden?d.querySelector('b').textContent:null})()")
        ok("cada pestaña de Panorama ofrece su informe con título fijo", vistos == {"act": "Informe de Actividad", "exp": "Informe de Precios e Inflación", "fm": "Informe Fiscal", "mon": "Informe Monetario y del Sector Externo"}, vistos)
        pg.evaluate("location.hash='#finanzas/cot'"); pg.wait_for_timeout(2500)
        pg.evaluate("location.hash='#microdatos/ev'"); pg.wait_for_timeout(2500)
        mods = pg.evaluate("[(document.querySelector('#finanzas > .inf-mod b')||{}).textContent, (document.querySelector('#microdatos .inf-mod b')||{}).textContent]")
        ok("Mercados y Empleo e ingresos tienen su informe", mods == ["Informe de Mercados", "Informe de Empleo e Ingresos"], mods)
        with pg.expect_download(timeout=90000) as d: pg.click("#microdatos .inf-mod button[data-f=xlsx]")
        ok("el informe del módulo también se descarga en Excel", d.value.suggested_filename.endswith(".xlsx") and "empleo" in d.value.suggested_filename, d.value.suggested_filename)
        # 2. personalizar: las series pasan al informe de seguimiento, con otro título
        pg.click("#microdatos .inf-mod button[data-f=per]"); pg.wait_for_timeout(1800)
        pe = pg.evaluate("[location.hash, document.getElementById('ipTit').value, document.querySelectorAll('#ipLista li, #ipLista tr').length]")
        ok("«Personalizar» lleva sus series al informe de seguimiento, que no se llama «Informe personalizado»", pe[0] == "#informes" and pe[1].startswith("Informe de seguimiento") and pe[2] >= 6, pe)
        pg.click("#infElegir button[data-inf=tem]"); pg.wait_for_timeout(500)
        nt = pg.evaluate("[...document.querySelectorAll('#infTemas .inf-mod b')].map(b=>b.textContent)")
        ok("Mis trabajos › Informes reúne los seis informes por tema", len(nt) == 6 and "Informe de Mercados" in nt, nt)
        # 3. Empresas: Informe de Valuación en PDF
        pg.evaluate("location.hash='#empresas/valuacion'"); pg.wait_for_timeout(1800); pg.click("#emSub button[data-v=valuacion]"); pg.wait_for_timeout(800); pg.click("#vaEj"); pg.wait_for_timeout(1500)
        with pg.expect_download(timeout=90000) as d: pg.click("#vaPdf")
        raw = open(d.value.path(), "rb").read()
        ok("Empresas: el Informe de Valuación sale en PDF con la carátula", raw[:5] == b"%PDF-" and raw.count(b"/Filter /DCTDecode") == 2 and "valuacion" in d.value.suggested_filename, d.value.suggested_filename)
        ok("valuación: el criterio de los flujos ya devengados se elige (ex flujo por defecto)", pg.evaluate("document.getElementById('vaS_convencion_fechas').value") == "ex_flujo")
        # 4. tipografía: v61 · las cuatro familias de la guía de identidad visual (antes eran dos)
        f = pg.evaluate("""(()=>{const fams=new Set();document.querySelectorAll('body *').forEach(e=>{if(!e.offsetParent&&e.tagName!=='BODY')return;const f=getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g,'').trim();fams.add(f)});return [...fams]})()""")
        ok("la plataforma usa las cuatro familias de la guía: Faustina en títulos, Manrope en textos, Source Serif 4 en el menú e IBM Plex Sans en cifras (más la de código)", set(f) <= {"Faustina", "Manrope", "Source Serif 4", "IBM Plex Sans", "ui-monospace"} and {"Faustina", "Manrope", "Source Serif 4"} <= set(f), f)
        # 5. H01: tras un cambio inválido no queda nada para registrar ni descargar
        pg.evaluate("location.hash='#microdatos/ev'"); pg.wait_for_timeout(2500); pg.click("#ephPuenteEco"); pg.wait_for_timeout(5000)
        est = "(()=>{const E=APP.E,tb=[...document.querySelectorAll('#econometria > .rev23-taskbar button')].filter(b=>/^3 · Registrar|^Descargar resultado/.test(b.textContent.trim()));return [!!(E.comunActual('ecoMod')||E.nativoActual('ecoMod')), tb.length&&tb.every(b=>b.hidden)]})()"
        a0 = pg.evaluate(est); pg.select_option("#cmFrec", "M"); pg.wait_for_timeout(2500); a1 = pg.evaluate(est)
        pg.select_option("#cmFrec", "T"); pg.wait_for_timeout(3000); a2 = pg.evaluate(est)
        ok("H01 · éxito → cambio inválido → error → corrección: la estimación anterior deja de ser exportable y vuelve al corregir", a0 == [True, False] and a1 == [False, True] and a2 == [True, False], [a0, a1, a2])
        # 6. H06 y H07
        pg.evaluate("location.hash='#econometria/now'"); pg.wait_for_timeout(3500)
        tx = pg.evaluate("document.getElementById('nwTiles').textContent + ' | ' + document.getElementById('nwNote').textContent")
        ok("H06 · el nowcast nombra la raíz del error cuadrático medio y se describe como retrospectivo", "raíz del error cuadrático medio" in tx and "retrospectivo" in tx and "misma información que tenían" not in tx, tx[:200])
        pg.evaluate("location.hash='#finanzas/est'"); pg.wait_for_timeout(3000)
        c = pg.evaluate("[document.getElementById('caRs').step, document.getElementById('caRs').value, (document.getElementById('caRsN')||{}).textContent]")
        ok("H07 · la tasa de referencia del carry arranca en el valor publicado, sin redondear", c[0] == "0.01" and "sin redondear" in (c[2] or "") and "redondeada" not in (c[2] or ""), c)
        ok("sin errores de página", not errs, errs)
        b.close()
    srv.shutdown()
    n = sum(c for c, _ in R)
    print(f"{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
