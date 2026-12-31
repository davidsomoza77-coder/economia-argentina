"""v72 · el catálogo de series se arma una sola vez mientras carga la página.
Comprueba que durante la carga el catálogo se arma una vez aunque lo pidan varias pantallas; que cada pantalla recibe las mismas
filas que daría armarlo de nuevo, en copias propias; que después de la carga se vuelve a armar en cada pedido y refleja los
cambios en las series; y que con una fórmula propia guardada en el navegador el resultado sigue siendo el mismo.
Uso: python tests/test_v72_catalogo.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V72", "8779"))
R = []
# registra lo que recibe cada pantalla durante la carga (se agrega al final de core.js solo en esta prueba)
ESPIA = r"""
;(function(){const C=window.ECO,o=C.catalogoSeries;window.__cat=[];
C.catalogoSeries=function(){const r=o.apply(this,arguments);if(document.readyState==="loading")window.__cat.push(r);return r;};})();
"""
FRESCO = "JSON.stringify(ECO.catalogoSeries(APP.SR, window.ECO_DATA, window.ECO_CAT))"


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    src = open(os.path.join(ROOT, "core.js"), encoding="utf-8").read()
    ok("core.js arma el catálogo en una sola función y guarda la copia solo durante la carga",
       src.count("const armarCatalogo = (SR, D, CATP) =>") == 1 and 'document.readyState === "loading"' in src)
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"

    def ruta(q):
        u = q.request.url
        if not (u.startswith(f"http://127.0.0.1:{PORT}/") or u.startswith("data:") or u.startswith("blob:")): return q.abort()
        if u.split("?")[0].endswith("/core.js"):
            r = q.fetch(); return q.fulfill(response=r, body=r.text() + ESPIA)
        q.continue_()

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", ruta)
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio", wait_until="load"); pg.wait_for_timeout(1500)
        r = pg.evaluate("[window.__cat.length, ECO.catalogoArmados()]")
        ok("durante la carga lo piden varias pantallas y se arma una sola vez", r[0] >= 4 and r[1] == 1, r)
        r = pg.evaluate(f"(()=>{{const f={FRESCO};return [window.__cat.every(x=>JSON.stringify(x)===f), window.__cat.length]}})()")
        ok("cada pantalla recibe las mismas filas que daría armarlo de nuevo", r[0], r)
        r = pg.evaluate("(()=>{const a=window.__cat; const filas=new Set(); let rep=0; a.forEach(x=>x.forEach(f=>{if(filas.has(f))rep++;filas.add(f);})); return [rep, new Set(a).size===a.length]})()")
        ok("cada pantalla recibe su propia copia de las filas", r[0] == 0 and r[1], r)
        r = pg.evaluate("""(()=>{const n0=ECO.catalogoArmados(), SR=APP.SR, k=Object.keys(SR.S).find(k=>SR.S[k].raw&&SR.S[k].v[SR.S[k].v.length-1]!=null);
          const v=SR.S[k].v, i=v.length-1, antes=v[i], h1=ECO.catalogoSeries(SR,window.ECO_DATA,window.ECO_CAT).find(r=>r.key===k).hasta;
          v[i]=null; const h2=ECO.catalogoSeries(SR,window.ECO_DATA,window.ECO_CAT).find(r=>r.key===k).hasta; v[i]=antes;
          return [ECO.catalogoArmados()-n0, h1!==h2, k]})()""")
        ok("después de la carga se arma en cada pedido y refleja los cambios en las series", r[0] == 2 and r[1], r)
        # con una fórmula propia guardada, el catálogo de la carga la incluye y coincide con uno nuevo
        k = pg.evaluate("Object.keys(APP.SR.S).find(k=>APP.SR.S[k].raw&&!APP.SR.S[k].virtual&&APP.SR.S[k].f!=='T')")
        pg.evaluate(f"localStorage.setItem('ecoarg.formulas.v1', JSON.stringify([{{key:'fx_prueba_v72',nombre:'Prueba v72',expr:'{k} * 2',unidad:'',regla:'auto'}}]))")
        pg.reload(wait_until="load"); pg.wait_for_timeout(1500)
        r = pg.evaluate(f"(()=>{{const f={FRESCO};return [!!APP.SR.S.fx_prueba_v72, window.__cat.length>=4 && window.__cat.every(x=>JSON.stringify(x)===f), f.includes('fx_prueba_v72')]}})()")
        ok("con una fórmula propia guardada, el resultado es el mismo e incluye la fórmula", all(r), r)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
