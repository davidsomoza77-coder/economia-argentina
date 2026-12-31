"""v61 · guía de identidad visual: modo día alineado con la guía y modo noche nuevo.
Comprueba que el modo sale de la elección guardada o, si no hay, es el día (v75, UX17); que noche.css se activa solo de noche y está al día con
los estilos; que el botón de la barra cambia de modo, lo recuerda y avisa su estado; la paleta de la guía (barra, opción activa,
fondo, paneles, cabecera al 84 %); las familias tipográficas (Source Serif 4 en el menú, IBM Plex Sans en tablas y cifras); los
colores de los gráficos de noche (y que de día no cambian); y que de noche ningún texto de las vistas principales queda con poco
contraste.
Uso: python tests/test_v61_temas.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, subprocess, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V61", "8789"))
R = []
sys.path.insert(0, os.path.join(ROOT, "herramientas"))
import auditar_contraste as AC  # noqa: E402


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:500]), flush=True)


def main():
    from playwright.sync_api import sync_playwright
    r = subprocess.run([sys.executable, os.path.join(ROOT, "herramientas", "generar_noche.py"), "--verificar"], capture_output=True, text=True)
    ok("noche.css está al día con los estilos de index.html y los ajustes a mano", r.returncode == 0, r.stdout + r.stderr)
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith("data:") or q.request.url.startswith("blob:") else q.abort()
    estado = "(()=>{const d=document.documentElement,l=document.getElementById('estiloNoche');return {tema:d.dataset.theme,media:l&&l.media,guardado:localStorage.getItem('ecoarg_tema')}})()"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []

        def pagina(esquema="light", guardado=None, ancho=1440, alto=900):
            ctx = b.new_context(viewport={"width": ancho, "height": alto}, color_scheme=esquema); ctx.route("**/*", local)
            if guardado: ctx.add_init_script(f"try{{localStorage.setItem('ecoarg_tema','{guardado}')}}catch(e){{}}")
            pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
            return ctx, pg

        # ---- de dónde sale el modo
        ctx, pg = pagina("light"); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2500)
        e = pg.evaluate(estado)
        ok("con el sistema en modo claro y sin elección guardada, la página abre de día y noche.css queda inactivo", e["tema"] == "light" and e["media"] == "not all", e)
        pg.evaluate("Promise.all([document.fonts.load('500 16px \"Source Serif 4\"'),document.fonts.load('500 16px \"IBM Plex Sans\"')])")
        dia = pg.evaluate("""(()=>{const bar=getComputedStyle(document.getElementById('barra')),a=document.querySelector('#nav a[aria-current=page]'),ca=getComputedStyle(a),
          td=document.querySelector('main section.on td'),v=document.querySelector('.coy-ind li .v');
          return {barra:bar.backgroundColor,alto:Math.round(document.getElementById('barra').getBoundingClientRect().height),activo:[ca.color,ca.fontWeight,ca.borderBottomColor,ca.borderBottomWidth,ca.backgroundColor],
            menu:ca.fontFamily,cifra:v?getComputedStyle(v).fontFamily:'',tabla:td?getComputedStyle(td).fontFamily:'',
            fuentes:[document.fonts.check('500 16px "Source Serif 4"'),document.fonts.check('500 16px "IBM Plex Sans"')],
            gc:window.ECO_GRAF.color('#005872'),ilus:getComputedStyle(document.querySelector('#modHead .mh-ilus')).mixBlendMode}})()""")
        ok("de día la barra es azul tinta #09233D y mide 60 px", dia["barra"] == "rgb(9, 35, 61)" and 58 <= dia["alto"] <= 62, dia)
        ok("de día la opción activa del menú va en blanco, peso 600 y línea dorada #D4AB55 de 2 px, sin fondo", dia["activo"] == ["rgb(255, 255, 255)", "600", "rgb(212, 171, 85)", "2px", "rgba(0, 0, 0, 0)"], dia["activo"])
        ok("el menú usa Source Serif 4 y las cifras y tablas, IBM Plex Sans (las dos fuentes están cargadas)", "Source Serif 4" in dia["menu"] and "IBM Plex Sans" in dia["cifra"] and (not dia["tabla"] or "IBM Plex Sans" in dia["tabla"]) and all(dia["fuentes"]), dia)
        ok("de día los colores de los gráficos y la cabecera no cambian", dia["gc"] == "#005872" and dia["ilus"] == "multiply", dia)
        # ---- el botón
        bt = pg.locator("#temaBtn")
        ok("el botón de la barra ofrece el modo noche", bt.get_attribute("aria-pressed") == "false" and "noche" in (bt.get_attribute("aria-label") or ""))
        bt.click(); pg.wait_for_timeout(1200)
        e = pg.evaluate(estado)
        ok("al tocarlo pasa a noche, activa noche.css y guarda la elección", e == {"tema": "dark", "media": "all", "guardado": "noche"}, e)
        ok("el botón avisa que ahora vuelve al modo día", bt.get_attribute("aria-pressed") == "true" and "día" in (bt.get_attribute("aria-label") or ""), bt.get_attribute("aria-label"))
        n = pg.evaluate("""(()=>{const cs=getComputedStyle(document.body),card=document.querySelector('main section.on .card, main section.on .tile'),il=getComputedStyle(document.querySelector('#modHead .mh-ilus'));
          const ch=Object.values(Chart.instances||{}).find(c=>c.canvas&&c.canvas.closest('section.on')&&c.data.datasets.length);
          return {fondo:cs.backgroundColor,texto:cs.color,panel:card?getComputedStyle(card).backgroundColor:'',ilus:[il.opacity,il.filter,il.mixBlendMode],gc:window.ECO_GRAF.color('#005872'),gc2:window.ECO_GRAF.color('#B4610C'),
            curva:ch?ch.data.datasets[0].borderColor:null}})()""")
        # v74 (Editorial A): página #10263A y paneles #172F45; el grabado al 84 %, sin invertir, en modo trama sobre el azul
        # v78: las tarjetas de indicadores tienen su propio fondo (#1B3650 de noche); los paneles de gráficos siguen en #172F45
        ok("de noche el fondo es azul #10263A, el texto gris azulado #E9EEF3 y los paneles #172F45 o, en las tarjetas, #1B3650 (Editorial A, v78)", n["fondo"] == "rgb(16, 38, 58)" and n["texto"] == "rgb(233, 238, 243)" and n["panel"] in ("rgb(23, 47, 69)", "rgb(27, 54, 80)"), n)
        ok("de noche la cabecera va al 84 % sin invertir el grabado", n["ilus"] == ["0.84", "none", "screen"], n["ilus"])
        ok("de noche la primera serie de los gráficos es celeste #83BDE8 y la segunda dorada #D4AB55", n["gc"] == "#83BDE8" and n["gc2"] == "#D4AB55", n)
        bt.click(); pg.wait_for_timeout(800)
        e = pg.evaluate(estado)
        ok("al tocarlo de nuevo vuelve al día y lo recuerda", e == {"tema": "light", "media": "not all", "guardado": "dia"}, e)
        ctx.close()
        # ---- sistema en modo oscuro
        ctx, pg = pagina("dark"); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2000)
        e = pg.evaluate(estado)
        # v75 · UX17: sin elección guardada abre de día aunque el sistema esté oscuro
        ok("con el sistema en modo oscuro y sin elección guardada, la página abre de día (UX17)", e["tema"] == "light" and e["media"] == "not all", e)
        ctx.close()
        ctx, pg = pagina("dark", guardado="dia"); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2000)
        e = pg.evaluate(estado)
        ok("si la persona eligió el día, se respeta aunque el sistema esté oscuro", e["tema"] == "light" and e["media"] == "not all", e)
        ctx.close()
        # ---- contraste de noche en las vistas principales
        ctx, pg = pagina("dark", guardado="noche")
        malos = []
        for v in ["inicio", "observatorio", "observatorio/cat", "finanzas", "microdatos", "econometria/ts", "modelos", "empresas", "proyectos", "informes"]:
            pg.goto(BASE + "#" + v); pg.wait_for_timeout(2200)
            r = pg.evaluate(AC.JS, False)
            malos += [(v, m["txt"], m["cr"]) for m in r["malos"]]
        ok("de noche ningún texto de las vistas principales queda con poco contraste (4,5:1, o 3:1 si es grande)", not malos, malos[:6])
        # un gráfico de una sola serie dibuja la trama sin errores
        pg.goto(BASE + "#observatorio/cat"); pg.wait_for_timeout(2500)
        pg.click("text=Inflación y dólar"); pg.wait_for_timeout(1500)
        r = pg.evaluate("(()=>{const c=Object.values(Chart.instances).find(c=>c.canvas.id==='xpChart');return c?c.data.datasets.map(d=>d.borderColor):null})()")
        ok("de noche el comparador de Datos dibuja sus curvas con la paleta nocturna", r and r[0] == "#83BDE8", r)
        # v62 · el comparador no muestra un eje vacío de 0 a 1: solo los ejes que usan sus series
        r = pg.evaluate("(()=>{const c=Object.values(Chart.instances).find(c=>c.canvas.id==='xpChart');return c?{ejes:Object.keys(c.scales).sort(),usados:[...new Set(c.data.datasets.map(d=>d.yAxisID||'y'))].sort()}:null})()")
        ok("v62 · el comparador de Datos no agrega un eje vacío: cada eje vertical lo usa alguna serie", r and sorted(e for e in r["ejes"] if e != "x") == r["usados"], r)
        ctx.close()
        # ---- celular
        ctx, pg = pagina("light", ancho=390, alto=844); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2500)
        r = pg.evaluate("(()=>{const t=document.getElementById('temaBtn').getBoundingClientRect(),l=document.getElementById('gqAbrir').getBoundingClientRect();return {t:[t.width,t.height,t.top],l:[l.left,t.right]}})()")
        ok("celular: el botón de modo queda en la barra, junto a la lupa, con al menos 44 px", r["t"][0] >= 44 and r["t"][1] >= 44 and r["t"][2] < 60 and r["l"][0] >= r["l"][1] - 1, r)
        ctx.close()
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
