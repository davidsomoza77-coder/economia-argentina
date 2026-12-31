"""v73 · gráficos con el estilo de la plataforma y tarjetas sin textos que alarguen toda la fila.
Recorre las vistas de Panorama, la curva de Mercados y el nowcast de Análisis y comprueba que ningún gráfico de una sola curva
rellene el área (así lleva la trama, el rótulo final y el máximo); que las barras horizontales de una serie muestren sus valores
con los colores plenos del catálogo; que la nota de los depósitos en dólares describa la serie como es (suma de componentes en
dólares, sin conversión); y que ninguna tarjeta de Panorama tenga una explicación de más de 120 caracteres.
Uso: python tests/test_v73_graficos.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V73", "8778"))
R = []
VISTAS = ["#observatorio/coy", "#observatorio/act", "#observatorio/exp", "#observatorio/fm", "#observatorio/mon", "#observatorio/prov", "#finanzas/cur", "#econometria/now"]
J = r"""(()=>{const vis=e=>!!(e&&e.offsetParent);const sec=document.querySelector('main section.on');const out={areas:[],barras:[],largos:[]};
for(const k of Object.keys(APP.CH||{})){const c=APP.CH[k];if(!c||!c.canvas||!vis(c.canvas)||!sec.contains(c.canvas))continue;
 const t=c.config.type,ds=c.data.datasets,eo=(c.options.plugins&&c.options.plugins.ecoEstilo)||{};
 const lineas=ds.filter(d=>(d.type||t)==='line');
 if(lineas.length===1&&ds.length===1&&lineas[0].fill===true)out.areas.push(k);
 if(t==='bar'&&c.options.indexAxis==='y'&&ds.length===1&&ds[0].data.length<=30){const col=[].concat(ds[0].backgroundColor);
  out.barras.push([k,!!eo.barras,col.every(x=>!/^rgba/.test(String(x)))])}}
for(const d of sec.querySelectorAll('.tiles .tile .d')){if(vis(d)&&d.innerText.trim().length>120)out.largos.push(d.innerText.trim().slice(0,60))}
return out})()"""


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    ok("la nota de los depósitos en dólares no habla de una conversión que no se hace", "convertidos al tipo de cambio mayorista" not in html and "cuenta corriente, caja de ahorro, plazo fijo y otros depósitos" in html)
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []
        ctx = b.new_context(viewport={"width": 1440, "height": 900})
        ctx.route("**/*", lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith("data:") else q.abort())
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://127.0.0.1:{PORT}/index.html"); pg.wait_for_timeout(3000)
        areas, barras, largos = [], [], []
        for v in VISTAS:
            pg.evaluate(f"location.hash='{v}'"); pg.wait_for_timeout(1800)
            r = pg.evaluate(J)
            areas += [v + " " + x for x in r["areas"]]; barras += [[v] + x for x in r["barras"]]
            largos += [v + " " + x for x in r["largos"]] if v.startswith("#observatorio") else []
        ok("ningún gráfico de una sola curva rellena el área", not areas, areas)
        ok("las barras horizontales de una serie (sectores, divisiones, provincias) están a la vista", len(barras) >= 3 and any("provActC1" == x[1] for x in barras), barras)
        ok("y muestran sus valores con colores plenos del catálogo", all(x[2] and x[3] for x in barras), barras)
        ok("ninguna tarjeta de Panorama tiene una explicación de más de 120 caracteres", not largos, largos)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
