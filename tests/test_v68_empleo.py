"""v68 · arquitectura por módulo, Empleo e ingresos: el código del módulo vive en empleo.js.
Comprueba que app19.js y app21.js ya no están ni se cargan; que ningún otro archivo vuelve a definir piezas de Empleo e
ingresos; que las siete partes corren una vez y en el orden de siempre; que «Transferencias y pobreza» corre desde
simulacion.js en el mismo lugar; que cada pestaña de Empleo e ingresos abre con su contenido y sin errores; que el bloque de
pobreza se muda a Simulación y vuelve; y que las aplicaciones empíricas siguen en Análisis.
Uso: python tests/test_v68_empleo.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V68", "8783"))
R = []
ORDEN = ["microdatos", "metodosEPH", "pobreza", "fenomenos", "laboratorio", "organizacion", "filtros"]


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    viejos = [f for f in ("app19.js", "app21.js") if os.path.exists(os.path.join(ROOT, f)) or f'src="{f}"' in html]
    ok("app19.js y app21.js ya no están ni se cargan", not viejos, viejos)
    ok("index.html carga empleo.js antes de app.js", 0 <= html.find('src="empleo.js"') < html.find('src="app.js"'))
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f in ("empleo.js", "simulacion.js"): continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if re.search(r"function (evRun|mdRun|loadQ|mlRun|hkRun|durRun|trnRun|dcRun|pobRun|pobCalc)\b|A\.MODR\.tph\s*=|A\.MDR\.lab\s*=", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir piezas de Empleo e ingresos", not otros, otros)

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
        pg.goto(BASE + "#inicio"); pg.wait_for_timeout(3000)
        r = pg.evaluate("[ECO_EMPLEO.corridas(), ECO_EMPLEO.partes(), ECO_SIM.corridas()]")
        ok("las siete partes de Empleo e ingresos corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r[:2])
        ok("«Transferencias y pobreza» corre desde simulacion.js, antes de la calibración", "transferencias" in r[2] and r[2].index("transferencias") + 1 == r[2].index("calibracion"), r[2])
        malos = []
        for v in pg.evaluate("[...document.querySelectorAll('#mdSub button[data-v]')].filter(b=>!b.hidden).map(b=>b.dataset.v)"):
            n = len(errs)
            pg.evaluate(f"location.hash='#microdatos/{v}'"); pg.wait_for_timeout(2500)
            r = pg.evaluate("""(()=>{const s=document.getElementById('microdatos');return {g:[...s.querySelectorAll('canvas')].filter(c=>c.offsetParent&&Chart.getChart(c)).length,
              t:[...s.querySelectorAll('table,.tile')].filter(e=>e.offsetParent).length}})()""")
            if not (r["g"] or r["t"]) or len(errs) > n: malos.append((v, r, errs[n:][:1]))
        ok("cada pestaña de Empleo e ingresos abre con gráficos o cifras y sin errores", not malos, malos)
        pg.evaluate("location.hash='#modelos/tph'"); pg.wait_for_timeout(2500)
        r = pg.evaluate("(()=>{const p=document.getElementById('mdPob');return [!!p&&!!p.closest('#mod-tph'), [...document.querySelectorAll('#mod-tph canvas')].some(c=>Chart.getChart(c))||document.querySelectorAll('#mod-tph .tile').length>0]})()")
        pg.evaluate("location.hash='#microdatos/pob'"); pg.wait_for_timeout(2000)
        r2 = pg.evaluate("(()=>{const p=document.getElementById('mdPob');return !!p&&!p.closest('#mod-tph')&&!!p.closest('#microdatos')})()")
        ok("el bloque de pobreza se muda a Simulación (Transferencias y pobreza) y vuelve a Empleo e ingresos", r[0] and r[1] and r2, [r, r2])
        r = pg.evaluate("[['ml','hk','dur','dec'].filter(k=>k in APP.MDB), ['ml','hk','dur','dec'].every(k=>typeof APP.MDR[k]==='function')]")
        ok("las aplicaciones empíricas siguen registradas y fuera de las pestañas de Empleo e ingresos", r[0] == [] and r[1], r)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
