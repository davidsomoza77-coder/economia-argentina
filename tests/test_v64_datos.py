"""v64 · arquitectura por módulo, Datos: el código del módulo vive en datos.js.
Comprueba que los archivos que eran solo de Datos ya no están ni se cargan y que observatorio_beta.js quedó solo con el cálculo
(que siguen usando las pruebas en Node); que ningún otro archivo vuelve a definir piezas de Datos; que las seis partes corren una
vez y en el orden de siempre; que el índice del Explorador ya no se arma al abrir la página sino la primera vez que hace falta; que
una ficha pedida desde otro módulo antes de entrar a Datos se abre igual; y que las cinco pestañas de Datos funcionan sin errores.
Uso: python tests/test_v64_datos.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, json, subprocess, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V64", "8786"))
R = []
ORDEN = ["explorador", "variables", "frecuencias", "catalogoAmpliado", "comparaciones", "seccion", "pestanas"]   # v65: suma el catálogo ampliado
# cuenta las veces que se arma el índice del Explorador (la función «regs» de datos.js llama a E.catalogoSeries)
ESPIA = """(() => { window.__indice = 0;
  Object.defineProperty(window, "ECO", { configurable: true, get() { return undefined; }, set(v) {
    const f = v.catalogoSeries; v.catalogoSeries = function () { if (/\\bregs\\b/.test(new Error().stack || "")) window.__indice++; return f.apply(this, arguments); };
    Object.defineProperty(window, "ECO", { value: v, writable: true, configurable: true, enumerable: true }); } }); })();"""


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:500]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    viejos = [f for f in ("variables_ui.js", "comparador_ui.js", "explorador_seccion.js") if os.path.exists(os.path.join(ROOT, f)) or f'src="{f}"' in html]
    ok("los archivos que eran solo de Datos (variables_ui, comparador_ui y explorador_seccion) ya no están ni se cargan", not viejos, viejos)
    ok("index.html carga datos.js antes de app8.js", 0 <= html.find('src="datos.js"') < html.find('src="app8.js"'))
    ob = open(os.path.join(ROOT, "observatorio_beta.js"), encoding="utf-8").read()
    ok("observatorio_beta.js queda solo con el cálculo (sin pantalla)", "document." not in ob and "ECO_COMPARACIONES" in ob)
    r = subprocess.run(["node", "-e", "const m=require('./observatorio_beta.js');console.log(JSON.stringify([typeof m.preparar,Object.keys(m.temas)]))"], cwd=ROOT, capture_output=True, text=True)
    ok("el cálculo de Comparaciones frecuentes se sigue cargando en Node", r.returncode == 0 and json.loads(r.stdout or "null") == ["function", ["salarios", "industria", "cambio", "comercio", "privpub", "minimo", "credito", "dinero", "recaudacion", "construccion", "empleo", "financiero"]], r.stdout + r.stderr)
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f == "datos.js": continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if re.search(r"function (cdRun|pintarEmpalmes|fxLista|initFiltrosOnce)\b|ECO_VARIABLES_UI\s*=|ECO_COMPARAR_UI\s*=|A\.datosPestana\s*=|getElementById\(\"obsCorte\"\)\)\s*return", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir piezas de Datos", not otros, otros)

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
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", local); ctx.add_init_script(ESPIA)
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#inicio"); pg.wait_for_timeout(3000)
        r = pg.evaluate("[ECO_DATOS.corridas(), ECO_DATOS.partes()]")
        ok("las partes de Datos corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r)
        ok("el índice del Explorador no se arma al abrir la página", pg.evaluate("window.__indice") == 0, pg.evaluate("window.__indice"))
        # una ficha pedida desde otro módulo (buscador global, informes) antes de entrar a Datos
        r = pg.evaluate("(()=>{APP.xpVerFicha('ipc');return [APP.xpFichaActual(), window.__indice, (document.getElementById('xpFicha')||{}).textContent||'']})()")
        ok("una ficha pedida antes de entrar a Datos arma el índice y se abre", r[0] == "ipc" and r[1] >= 1 and "IPC" in r[2], [r[0], r[1], r[2][:120]])

        pg2 = ctx.new_page(); pg2.on("pageerror", lambda e: errs.append(str(e)))
        pg2.goto(BASE + "#observatorio/cat"); pg2.wait_for_timeout(3000)
        ok("al entrar a Datos el índice se arma", pg2.evaluate("window.__indice") >= 1, pg2.evaluate("window.__indice"))
        n = pg2.evaluate("document.querySelectorAll('#xpTab tbody tr').length")
        pg2.fill("#xpQ", "inflación"); pg2.dispatch_event("#xpQ", "input"); pg2.wait_for_timeout(500)
        r = pg2.evaluate("[...document.querySelectorAll('#xpTab tbody tr')].map(t=>t.textContent).slice(0,40)")
        ok("el Explorador lista series y su buscador filtra", n > 10 and r and all(("nflaci" in t) or ("IPC" in t) or ("precios" in t.lower()) for t in r[:5]), [n, r[:3]])
        r = pg2.evaluate("(()=>{const ok=APP.xpAgregar('ipc');return [ok, APP.xpEstado()&&APP.xpEstado().series.map(z=>z.k)]})()"); pg2.wait_for_timeout(800)
        g = pg2.evaluate("[...document.querySelectorAll('#obsCat canvas')].filter(c=>Chart.getChart(c)&&c.offsetParent).length")
        ok("una serie agregada se grafica en el comparador", r[1] and "ipc" in r[1] and g >= 1, [r, g])
        visto = {}
        for p_, sel in (("comparaciones", "#obsCorte"), ("variables", "#varPanel"), ("frecuencias", "#freqPanel"), ("empalmes", "#datosEmpalmes")):
            pg2.evaluate(f"APP.datosPestana('{p_}')"); pg2.wait_for_timeout(700)
            visto[p_] = pg2.evaluate(f"""(()=>{{const pan=document.querySelector('.datos-panel[data-p="{p_}"]'),el=document.querySelector('{sel}');
              return [location.hash, !!pan && !pan.hidden, !!el && !!el.offsetParent]}})()""")
        ok("las pestañas Comparaciones frecuentes, Crear variables, Frecuencias y Empalmes abren con su contenido",
           all(v[1] and v[2] and v[0].endswith("/" + k) for k, v in visto.items()), visto)
        pg2.evaluate("APP.datosPestana('explorador')"); pg2.wait_for_timeout(400)
        ok("volver al Explorador deja la dirección de Datos", pg2.evaluate("location.hash") == "#observatorio/cat")
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
