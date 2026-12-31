"""v71 · arquitectura por módulo, Mis trabajos: Guardados e Informes viven en mis_trabajos.js (el motor sigue en informes.js).
Comprueba que app4.js, app11.js, app24.js e informes_modulos.js ya no están ni se cargan; que ningún otro archivo vuelve a
definir piezas de Mis trabajos; que las cinco partes corren una vez y en el orden de siempre; que «Guardar análisis» guarda
y la tabla de Guardados lo muestra; que el informe de coyuntura se ve en pantalla y el personalizado se abre; que los
informes de cada módulo siguen en su lugar; y que si el archivo del módulo no llega, el resto de la página funciona igual.
Uso: python tests/test_v71_trabajos.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V71", "8780"))
R = []
ORDEN = ["proyectos", "informes", "guardados", "pantalla", "informesModulos"]
VIEJOS = ("app4.js", "app11.js", "app24.js", "informes_modulos.js")


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    viejos = [f for f in VIEJOS if os.path.exists(os.path.join(ROOT, f)) or f'src="{f}"' in html]
    ok("app4.js, app11.js, app24.js e informes_modulos.js ya no están ni se cargan", not viejos, viejos)
    ok("index.html carga mis_trabajos.js después del motor de informes y antes de app.js",
       0 <= html.find('src="informes.js"') < html.find('src="mis_trabajos.js"') < html.find('src="app.js"'))
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f == "mis_trabajos.js": continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if re.search(r"function (infRun|infInit|cargarEspec|pintarRegistro|reproScript)\b|A\.(pjTrabajos|pjImportar|uxGuardadosTabla) *=|id=\"pjDlg\"", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir piezas de Mis trabajos", not otros, otros)

    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith("data:") or q.request.url.startswith("blob:") else q.abort()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio"); pg.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000); pg.wait_for_timeout(1500)
        r = pg.evaluate("[ECO_TRABAJOS.corridas(), ECO_TRABAJOS.partes()]")
        ok("las cinco partes de Mis trabajos corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r)
        ok("los informes de cada módulo siguen en su lugar", pg.evaluate("document.querySelectorAll('.inf-mod').length") >= 3)
        pg.click("#pjOpen"); pg.fill("#pjName", "Prueba v71"); pg.press("#pjName", "Enter"); pg.wait_for_timeout(500)
        r = pg.evaluate("APP.pjTrabajos().map(p => p.nombre)")
        ok("«Guardar análisis» guarda el análisis en el navegador", "Prueba v71" in r, r)
        pg.evaluate("document.getElementById('pjDlg').close && document.getElementById('pjDlg').close()")
        pg.goto(BASE + "#proyectos"); pg.wait_for_timeout(1500)
        ok("la tabla de Guardados muestra el análisis", "Prueba v71" in pg.inner_text("#wsTabla"))
        pg.goto(BASE + "#informes"); pg.wait_for_timeout(1500)
        pg.click("#infCoyVer"); pg.wait_for_selector("#infVista:not([hidden])", timeout=30000); pg.wait_for_timeout(800)
        ok("el informe de coyuntura se ve en pantalla", len(pg.inner_text("#infVista")) > 300)
        pg.click("#infElegir [data-inf=per]"); pg.wait_for_timeout(500)
        ok("el informe personalizado se abre", pg.is_visible("#ipTit"))
        ok("sin errores de JavaScript", not errs, errs[:3])
        # si el archivo del módulo no llega, el resto de la página sigue
        ctx2 = b.new_context(viewport={"width": 1280, "height": 900}); errs2 = []
        ctx2.route("**/*", lambda q: q.abort() if q.request.url.split("?")[0].endswith("/mis_trabajos.js") else local(q))
        pg2 = ctx2.new_page(); pg2.on("pageerror", lambda e: errs2.append(str(e)))
        pg2.goto(BASE + "#observatorio"); pg2.wait_for_selector("#coyTiles .tile", state="attached", timeout=20000); pg2.wait_for_timeout(1000)
        ok("sin el archivo del módulo, Panorama carga igual y sin errores", len(pg2.query_selector_all("#coyTiles .tile")) > 3 and not errs2, errs2[:2])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
