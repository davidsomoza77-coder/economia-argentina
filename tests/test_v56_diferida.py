"""v56 · arquitectura, etapa 1: carga a pedido de los datos pesados de la EPH.
Comprueba que eph_aglo.js y eph_desoc.js ya no se cargan al abrir la página; que las cuatro herramientas que los usan (panel
por aglomerado, DiD con datos reales, panel propio y duración del desempleo) los piden solas y dan su resultado; que sin pedirlos
se precargan en reposo; que el Panorama muestra el identificador canónico de los datos (no depende de qué bloques estén en
memoria) y que un proyecto guardado no marca como cambiado un bloque que todavía no se cargó.
Uso: python tests/test_v56_diferida.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V56", "8793"))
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
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    ok("index.html ya no carga eph_aglo.js ni eph_desoc.js al abrir, y carga el cargador antes de app.js",
       'src="eph_aglo.js"' not in html and 'src="eph_desoc.js"' not in html and html.index('src="carga_diferida.js"') < html.index('src="app.js"'))
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []
        ctx = b.new_context(viewport={"width": 1286, "height": 900}); ctx.route("**/*", local)
        pedidos = []
        ctx.on("request", lambda r: pedidos.append(r.url.rsplit("/", 1)[-1]))
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "?sinprecarga#observatorio"); pg.wait_for_timeout(4000)
        r = pg.evaluate("[window.EPH_AGLO===undefined, window.EPH_DESOC===undefined]")
        ok("sin precarga, al abrir no están en memoria ni se pidieron", all(r) and "eph_aglo.js" not in pedidos and "eph_desoc.js" not in pedidos, [r, [x for x in pedidos if x.startswith("eph_")]])
        nota = pg.text_content("#coyNotaL") or ""
        canon = pg.evaluate("(window.ECO_MANIF||{}).id||''")
        ok("el Panorama muestra el identificador canónico de los datos", canon and canon in nota, [canon, nota[-120:]])
        pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(1500)
        pg.evaluate("(()=>{const m=document.getElementById('ecoMenu');m.value='pan';m.dispatchEvent(new Event('change'))})()"); pg.wait_for_timeout(2500)
        ok("panel por aglomerado: pide los datos y estima", pg.evaluate("document.querySelectorAll('#paTab tbody tr').length") >= 1 and "eph_aglo.js" in pedidos)
        pg.evaluate("(()=>{const m=document.getElementById('ecoMenu');m.value='did';m.dispatchEvent(new Event('change'))})()"); pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{const s=document.getElementById('didSrc');s.value='real';s.dispatchEvent(new Event('change'))})()"); pg.wait_for_timeout(3000)
        ok("DiD con datos reales: estima con el panel por aglomerado", "tendencias paralelas" in (pg.text_content("#didMsg") or ""))
        ok("panel propio: los trimestres del panel por aglomerado quedan en los selectores", pg.evaluate("document.getElementById('puDesde').options.length") >= 20)
        ok("eph_desoc.js todavía no se pidió", "eph_desoc.js" not in pedidos)
        pg.evaluate("APP.abrirAplVista('dur')"); pg.wait_for_timeout(3500)
        r = pg.evaluate("[document.getElementById('duFrom').options.length, document.getElementById('duTiles').innerText]")
        ok("duración del desempleo: pide sus datos, arma los selectores y estima", r[0] >= 20 and "Desocupados seguidos" in r[1] and "eph_desoc.js" in pedidos, r)
        ok("cada archivo se pidió una sola vez", pedidos.count("eph_aglo.js") == 1 and pedidos.count("eph_desoc.js") == 1, [pedidos.count("eph_aglo.js"), pedidos.count("eph_desoc.js")])
        # un proyecto guardado con todos los bloques no marca como cambiado el que todavía no se cargó
        ctx.close()
        ctx = b.new_context(viewport={"width": 1286, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "?sinprecarga#observatorio"); pg.wait_for_timeout(3500)
        r = pg.evaluate("""(()=>{const cur=APP.E.dataId();return [Object.keys(cur.partes).includes('eph_aglo'), Object.keys(cur.partes).includes('series')]})()""")
        ok("el identificador en memoria omite los bloques que no se cargaron y conserva los demás", r == [False, True], r)
        ctx.close()
        # con precarga: llegan solos poco después de cargar
        ctx = b.new_context(viewport={"width": 1286, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(5000)
        ok("con la precarga en reposo, los dos archivos llegan solos después de abrir", pg.evaluate("window.EPH_AGLO!==undefined && window.EPH_DESOC!==undefined"))
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
