"""v63 · arquitectura por módulo, Simulación: todo su código vive en simulacion.js.
Comprueba que los archivos que eran solo de Simulación ya no están ni se cargan; que ningún otro archivo vuelve a definir modelos
de Simulación (solo los llaman con ECO_SIM.correr); que las ocho partes corren una vez y en el orden de siempre (el mismo lugar de la
carga que tenían antes); que cada uno de los 38 modelos de la biblioteca está registrado, se abre y dibuja su resultado sin errores;
y que los modelos calibrados siguen arrancando con los parámetros de Argentina.
Uso: python tests/test_v63_simulacion.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V63", "8788"))
R = []
ORDEN = ["base", "cuentaCorriente", "finanzasTeoricas", "modelosMacro", "comercio", "finanzasPublicas", "reubicacion", "biblioteca", "transferencias", "calibracion", "interfaz"]   # v68: «Transferencias y pobreza»; v69: finanzas teóricas y reubicación


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:500]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    viejos = [f for f in ("app6.js", "app7.js", "app22.js") if os.path.exists(os.path.join(ROOT, f)) or f'src="{f}"' in html]
    ok("los archivos que eran solo de Simulación (app6, app7 y app22) ya no están ni se cargan", not viejos, viejos)
    ok("index.html carga simulacion.js antes de app.js", 0 <= html.find('src="simulacion.js"') < html.find('src="app.js"'))
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f == "simulacion.js": continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        # registrar modelos nuevos en A.MODR solo puede hacerse desde simulacion.js; app14 y app21 traen piezas de otros módulos
        if re.search(r"Object\.assign\(A\.MODR,\s*\{\s*(olig|ric|samu)\b", t) or re.search(r"function (merRun|siRun|cuRun|ricRun|saRun|olRun)\b", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir los modelos de Simulación", not otros, otros)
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
        pg.goto(BASE + "#modelos"); pg.wait_for_timeout(3500)
        r = pg.evaluate("[ECO_SIM.corridas(), ECO_SIM.partes()]")
        ok("las partes de Simulación corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r)
        mods = pg.evaluate("[...document.querySelectorAll('#modSub button[data-v]')].map(b=>b.dataset.v)")
        sin = pg.evaluate("v=>v.filter(k=>typeof APP.MODR[k]!=='function')", mods)
        ok("los 38 modelos de la biblioteca están registrados", len(mods) == 38 and not sin, [len(mods), sin])
        malos = []
        for v in mods:
            n = len(errs)
            pg.evaluate(f"location.hash='#modelos/{v}'"); pg.wait_for_timeout(450)
            r = pg.evaluate(f"""(()=>{{const s=document.getElementById('mod-{v}');if(!s)return {{falta:true}};
              const cs=[...s.querySelectorAll('canvas')].filter(c=>Chart.getChart(c)),tiles=s.querySelectorAll('.tile,.msg,table').length;
              return {{visible:!s.hidden,graficos:cs.length,tiles}}}})()""")
            if r.get("falta") or not r.get("visible") or not (r.get("graficos") or r.get("tiles")) or len(errs) > n: malos.append((v, r, errs[n:][:1]))
        ok("cada modelo se abre y dibuja su resultado (gráficos, cifras o aviso) sin errores", not malos, malos[:5])
        pg.evaluate("location.hash='#modelos/cag'"); pg.wait_for_timeout(600)
        r = pg.evaluate("(()=>{const s=document.getElementById('mod-cag'),b=s&&s.querySelector('.calib-sw button[aria-pressed=true]');return b?b.textContent.trim():null})()")
        ok("los modelos calibrados siguen arrancando con los parámetros de Argentina", r and "Argentina" in r, r)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
