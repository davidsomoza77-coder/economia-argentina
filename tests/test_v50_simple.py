"""v50 · prueba de simplificación en Análisis y contraste de campos en toda la plataforma.
Comprueba que en Regresión (especificaciones armadas), Evaluación de impacto y Datos de panel el resultado queda a la vista al lado
de los controles, que las opciones avanzadas y las variantes del método siguen disponibles (plegadas, no quitadas), que el contador
avisa cuántas opciones avanzadas cambiaste, y que campos, buscadores y menús tienen el contraste acordado.
Uso: python tests/test_v50_simple.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V50", "8795"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:300]), flush=True)


LUM = """(()=>{window.__ratio=(a,b)=>{const L=c=>{const m=c.match(/[\\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};})()"""


def main():
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:") else r.abort()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(20000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#econometria/ts"); pg.wait_for_timeout(4000)
        # 1. dos columnas: el resultado empieza a la altura de los controles
        for v, g in (("ts", "ecoTs"), ("did", "ecoDid"), ("pan", "ecoPan")):
            pg.evaluate(f"location.hash='#econometria/{v}'"); pg.wait_for_timeout(3500); pg.evaluate("scrollTo(0,0)")
            r = pg.evaluate(f"""(()=>{{const g=document.getElementById('{g}'),c=g.querySelector(':scope > .ctl').getBoundingClientRect();
              const res=[...g.querySelectorAll('.tile, canvas, table')].filter(e=>e.offsetParent&&!e.closest('.ctl')&&!e.closest('.variantes')).map(e=>e.getBoundingClientRect())[0];
              return [g.classList.contains('dos-col'), res?Math.round(res.left-c.right):null, res?Math.round(res.top+scrollY):null]}})()""")
            ok(f"{v}: controles a la izquierda y resultado a la derecha, desde la primera pantalla", r[0] and r[1] is not None and r[1] > 0 and r[2] < 1100, r)
        # 2. opciones avanzadas: plegadas, con contador, y siguen funcionando
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(3000)
        a0 = pg.evaluate("(()=>{const c=document.getElementById('ecoTsAvz'),b=c.previousElementSibling;return [c.hidden, b.textContent, !!document.getElementById('tsSe')&&c.contains(document.getElementById('tsSe'))]})()")
        ok("las opciones de especialista (errores, Breusch-Godfrey, frecuencia…) quedan en «Opciones avanzadas», plegadas", a0[0] and "Opciones avanzadas" in a0[1] and a0[2], a0)
        pg.click("#ecoTs .ctl-avz-btn"); pg.select_option("#tsSe", "clasico"); pg.wait_for_timeout(800)
        a1 = pg.evaluate("[document.querySelector('#ecoTs .ctl-avz-btn').textContent, document.getElementById('tsTiles').textContent.length > 0]")
        ok("al cambiar una opción avanzada, el contador lo avisa y la estimación se actualiza", "1 cambiada" in a1[0] and a1[1], a1)
        # 3. variantes del método: plegadas debajo del resultado, completas
        pg.evaluate("location.hash='#econometria/did'"); pg.wait_for_timeout(3000)
        vd = pg.evaluate("(()=>{const d=document.getElementById('dcPre').closest('details.variante');return [!!d, d&&!d.open, d&&d.querySelectorAll('select,input').length]})()")
        ok("los cortes transversales repetidos pasan a «Variantes del método», plegados y con todos sus controles", vd[0] and vd[1] and vd[2] >= 12, vd)
        pg.evaluate("location.hash='#econometria/pan'"); pg.wait_for_timeout(3000)
        vp = pg.evaluate("['puMetodo','duDatos'].map(id=>{const d=document.getElementById(id).closest('details.variante');return !!d})")
        ok("en Datos de panel, efectos fijos y aleatorios y el panel 2 × 2 quedan como variantes", vp == [True, True], vp)
        pg.evaluate("document.getElementById('puMetodo').closest('details').open=true"); pg.wait_for_timeout(300)
        ok("al abrir una variante, sus controles se pueden usar", pg.evaluate("!!document.getElementById('puMetodo').offsetParent"))
        ok("el método clásico de regresión ya no se llama «Versión anterior»", pg.evaluate("![...document.querySelectorAll('#ecoMet option, #ecoMenu option')].some(o=>/Versión anterior/.test(o.textContent))"))
        # 4. contraste
        pg.evaluate(LUM)
        cr = pg.evaluate("""(()=>{const f=document.getElementById('tsYBuscar')||document.querySelector('input[type=search]'), s=document.querySelector('#econometria select');
          const fondo=e=>{while(e){const c=getComputedStyle(e).backgroundColor;if(!/rgba\\(0, 0, 0, 0\\)/.test(c))return c;e=e.parentElement}return 'rgb(255,255,255)'};
          return [__ratio(getComputedStyle(s).borderTopColor, fondo(s.parentElement)), __ratio(getComputedStyle(f,'::placeholder').color, getComputedStyle(f).backgroundColor), getComputedStyle(f).backgroundImage.includes('svg'), getComputedStyle(f).backgroundColor]})()""")
        ok("el borde de los campos contrasta al menos 3 a 1 con la tarjeta", cr[0] >= 3, cr)
        ok("el texto de ejemplo de los campos contrasta al menos 4,5 a 1", cr[1] >= 4.5, cr)
        ok("los buscadores tienen fondo propio y lupa", cr[2] and cr[3] != "rgb(255, 255, 255)", cr)
        ok("sin errores de página", not errs, errs)
        b.close()
    srv.shutdown()
    n = sum(c for c, _ in R)
    print(f"{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
