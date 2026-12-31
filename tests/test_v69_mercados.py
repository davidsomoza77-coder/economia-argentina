"""v69 · arquitectura por módulo, Mercados: el código del módulo vive en mercados.js.
Comprueba que app17.js y monitor.js ya no están ni se cargan; que ningún otro archivo vuelve a definir piezas de Mercados; que
las ocho partes corren una vez y en el orden de siempre; que las finanzas teóricas y la reubicación de Simulación corren desde
simulacion.js y los ejercicios guiados desde analisis.js, en el mismo lugar; que cada pestaña de Mercados y cada calculadora de
«Estrategias y calculadoras» abre con su contenido y sin errores; que las finanzas teóricas siguen en Simulación; y que el enlace
viejo #simulador lleva a Simulación.
Uso: python tests/test_v69_mercados.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V69", "8782"))
R = []
ORDEN = ["bonos", "menu", "curva", "conversor", "estrategias", "dolar", "monitor", "titulos"]


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    viejos = [f for f in ("app17.js", "monitor.js") if os.path.exists(os.path.join(ROOT, f)) or f'src="{f}"' in html]
    ok("app17.js y monitor.js ya no están ni se cargan", not viejos, viejos)
    ok("index.html carga mercados.js antes de app.js", 0 <= html.find('src="mercados.js"') < html.find('src="app.js"'))
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f in ("mercados.js", "simulacion.js"): continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if re.search(r"function (boRun|pfRun|curRun|ctRun|pintarSoberanos|pintarAcciones|tasasPesos)\b|A\.FINR\.cur\s*=|const estRun\b", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir piezas de Mercados", not otros, otros)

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
        r = pg.evaluate("[ECO_MERCADOS.corridas(), ECO_MERCADOS.partes(), ECO_SIM.corridas(), ECO_ANALISIS.corridas()]")
        ok("las ocho partes de Mercados corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r[:2])
        s, a = r[2], r[3]
        ok("finanzas teóricas y reubicación corren desde simulacion.js en su lugar; ejercicios guiados desde analisis.js",
           s.index("cuentaCorriente") < s.index("finanzasTeoricas") < s.index("modelosMacro") and s.index("finanzasPublicas") < s.index("reubicacion") < s.index("biblioteca")
           and a.index("nowcast") + 1 == a.index("ejerciciosGuiados"), [s, a])
        malos = []
        for v in pg.evaluate("[...document.querySelectorAll('#finSub button[data-v]')].map(b=>b.dataset.v)"):
            n = len(errs)
            pg.evaluate(f"location.hash='#finanzas/{v}'"); pg.wait_for_timeout(1800)
            segs = pg.evaluate("[...document.querySelectorAll('#estSeg button[data-e]')].map(b=>b.dataset.e)") if v == "est" else [None]
            for e in segs:
                if e: pg.click(f"#estSeg button[data-e='{e}']"); pg.wait_for_timeout(700)
                r = pg.evaluate("""(()=>{const s=document.getElementById('finanzas');return {g:[...s.querySelectorAll('canvas')].filter(c=>c.offsetParent&&Chart.getChart(c)).length,
                  t:[...s.querySelectorAll('table,.tile,.tarjeta,.mo-card')].filter(e=>e.offsetParent).length}})()""")
                if not (r["g"] or r["t"]) or len(errs) > n: malos.append((v, e, r, errs[n:][:1]))
        ok("cada pestaña de Mercados y cada calculadora de Estrategias abre con su contenido y sin errores", not malos, malos)
        malos = []
        for v in ("pf", "dd", "st"):
            pg.evaluate(f"location.hash='#modelos/{v}'"); pg.wait_for_timeout(900)
            r = pg.evaluate(f"(()=>{{const s=document.getElementById('finPf'.replace('Pf','{v[0].upper()+v[1:]}'));return !!s&&!!s.offsetParent&&s.querySelectorAll('.tile,canvas,.msg').length>0}})()")
            if not r: malos.append(v)
        ok("las finanzas teóricas (paridad, deuda soberana y estrés bancario) siguen en Simulación", not malos, malos)
        pg.evaluate("location.hash='#simulador'"); pg.wait_for_timeout(1200)
        ok("el enlace viejo #simulador lleva a Simulación", pg.evaluate("location.hash") == "#modelos", pg.evaluate("location.hash"))
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
