"""v70 · arquitectura por módulo, Empresas: la pantalla vive en empresas_modulo.js (los motores siguen en empresas.js y valuacion.js).
Comprueba que app13.js y app23.js ya no están ni se cargan; que ningún otro archivo vuelve a definir piezas de la pantalla de
Empresas; que las tres partes corren una vez y en el orden de siempre; que el presupuesto y la valuación de ejemplo dan sus
resultados sin errores; y que si el archivo del módulo no llega, el resto de la página funciona igual.
Uso: python tests/test_v70_empresas.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V70", "8781"))
R = []
ORDEN = ["presupuesto", "valuacion", "pantalla"]


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    viejos = [f for f in ("app13.js", "app23.js") if os.path.exists(os.path.join(ROOT, f)) or f'src="{f}"' in html]
    ok("app13.js y app23.js ya no están ni se cargan", not viejos, viejos)
    ok("index.html carga empresas_modulo.js después de los motores y antes de app.js",
       0 <= html.find('src="empresas.js"') < html.find('src="empresas_modulo.js"') < html.find('src="app.js"') and 0 <= html.find('src="valuacion.js"'))
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f == "empresas_modulo.js": continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if re.search(r"function (pintarEditor|pintarResultados|pintarImportacion|pintarEscenarios|herramienta)\b|const (tilesPre|tilesVal|vaTiles)\b", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir piezas de la pantalla de Empresas", not otros, otros)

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
        pg.goto(BASE + "#empresas/presupuesto"); pg.wait_for_timeout(2500)
        r = pg.evaluate("[ECO_EMPRESAS.corridas(), ECO_EMPRESAS.partes()]")
        ok("las tres partes de Empresas corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r)
        pg.click("#emEj"); pg.wait_for_timeout(2500)
        pg.click('#emPasos button[data-p="res"]'); pg.wait_for_timeout(800)
        r = pg.evaluate("(()=>{const s=document.getElementById('empresas');return [document.getElementById('emCabNom').textContent, [...s.querySelectorAll('canvas')].filter(c=>c.offsetParent&&Chart.getChart(c)).length, [...s.querySelectorAll('table')].filter(t=>t.offsetParent).length]})()")
        ok("el presupuesto de ejemplo da sus resultados", "Empresa de ejemplo" in r[0] and (r[1] or r[2]), r)
        pg.click("#emSub button[data-v=valuacion]"); pg.wait_for_timeout(600); pg.click("#vaEj"); pg.wait_for_timeout(1500)
        r = pg.evaluate("[...document.querySelectorAll('#vaTiles .tile')].map(t=>t.textContent).join(' | ')")
        ok("la valuación de ejemplo da el valor por acción", "Valor por acción" in r, r[:200])
        ok("sin errores de JavaScript", not errs, errs[:3])
        # si el archivo del módulo no llega, el resto de la página sigue
        ctx2 = b.new_context(viewport={"width": 1280, "height": 900}); errs2 = []
        ctx2.route("**/*", lambda q: q.abort() if q.request.url.split("?")[0].endswith("/empresas_modulo.js") else local(q))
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
