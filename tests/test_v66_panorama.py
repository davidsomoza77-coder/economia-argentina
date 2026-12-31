"""v66 · arquitectura por módulo, Panorama: el código del módulo vive en panorama.js (v67: sin la vista de series oculta).
Comprueba que coyuntura_temas.js ya no está ni se carga; que ningún otro archivo vuelve a definir piezas de Panorama; que las
seis partes corren una vez y en el orden de siempre; que la vista de series que quedó oculta en la v26 ya no está (ni su HTML
ni sus listas) mientras carry trade y deuda siguen en Mercados y Simulación; que un trabajo guardado con sus controles se
restaura sin faltantes; y que cada pestaña de Panorama abre con su contenido y sin errores.
Uso: python tests/test_v66_panorama.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V66", "8784"))
R = []
ORDEN = ["carryDeuda", "fiscal", "resumen", "temas", "contenido", "pestanas"]   # v67: se retiró la vista de series


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    ok("coyuntura_temas.js ya no está ni se carga", not os.path.exists(os.path.join(ROOT, "coyuntura_temas.js")) and 'src="coyuntura_temas.js"' not in html)
    ok("index.html carga panorama.js antes de app.js", 0 <= html.find('src="panorama.js"') < html.find('src="app.js"'))
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f == "panorama.js": continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if re.search(r"function (coyRun|fmRun|pibRun|pvRun|carRun|debtRun|obsTiles|obsDraw|regional|sectores|actividadProvincial)\b|A\.uxRefrescarToggle\s*=", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir piezas de Panorama", not otros, otros)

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
        pg.goto(BASE + "#inicio"); pg.wait_for_timeout(3500)
        r = pg.evaluate("[ECO_PANORAMA.corridas(), ECO_PANORAMA.partes()]")
        ok("las seis partes de Panorama corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r)
        r = pg.evaluate("""(()=>{const A=APP;return {ser:['obsSer','obsA','obsB','obsChart','obsTiles'].filter(id=>document.getElementById(id)),
          api:['OBS','obsTiles','obsDraw'].filter(k=>k in A), car:!!document.getElementById('obsCar'), deu:!!document.getElementById('obsDeu'), mercados:!!A.OBR&&!('ser' in A.OBR)}})()""")
        ok("la vista de series oculta ya no está; carry trade y deuda siguen", not r["ser"] and not r["api"] and r["car"] and r["deu"], r)
        pg.evaluate("location.hash='#modelos/deu'"); pg.wait_for_timeout(900)
        r = pg.evaluate("(()=>{const s=document.getElementById('mod-deu');return !!s&&!s.hidden&&[...s.querySelectorAll('canvas')].some(c=>Chart.getChart(c))&&!!document.getElementById('dbD')})()")
        ok("la sostenibilidad de la deuda (Simulación) sigue funcionando", r, r)
        pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(900)
        r = pg.evaluate("""(async()=>{const p=APP.pjSnapshot('prueba');p.ctl=Object.assign({obsA:'infa',obsB:'salra',obsFrom:'2017',obsTo:'2026',obsAt:'niv',obsBt:'niv',obsSame:false},p.ctl);
          const r=await APP.pjRestore(p);return r})()""")
        ok("un trabajo de Panorama guardado con los controles retirados se restaura sin faltantes", r and not r.get("miss"), r)
        malos = []
        for v in pg.evaluate("[...document.querySelectorAll('#obsSub button[data-v]')].map(b=>b.dataset.v).filter(v=>v!=='cat')"):
            n = len(errs)
            pg.evaluate(f"location.hash='#observatorio/{v}'"); pg.wait_for_timeout(1200)
            r = pg.evaluate("""(()=>{const s=document.getElementById('observatorio');const vis=[...s.querySelectorAll('canvas')].filter(c=>c.offsetParent&&Chart.getChart(c)).length;
              return {g:vis, t:[...s.querySelectorAll('table,.tile')].filter(e=>e.offsetParent).length}})()""")
            if not (r["g"] or r["t"]) or len(errs) > n: malos.append((v, r, errs[n:][:1]))
        ok("cada pestaña de Panorama abre con gráficos o cifras y sin errores", not malos, malos)
        pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(1500)
        r = pg.evaluate("[document.querySelectorAll('#coyTab tbody tr, #observatorio table tbody tr').length, (document.getElementById('obsLead')||{}).textContent||'']")
        ok("el Resumen muestra su tabla de indicadores y el titular", r[0] > 10 and "dólar mayorista" in r[1], r)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
