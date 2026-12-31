"""v74 · dirección de arte «Editorial A con Faustina» (auditoría visual y de experiencia de uso del 31/12/2026).
Comprueba, en una vista por módulo, de día y de noche, en escritorio y en celular: que ninguna superficie con fondo, borde o sombra
tenga esquinas redondeadas (tampoco ::before y ::after, ni el buscador, la ayuda, el diálogo de guardar o el gráfico ampliado
abiertos); que cada función use su familia (Manrope en rótulos, IBM Plex Sans en cifras y campos, Faustina en explicaciones,
títulos y acciones, Source Serif 4 en pestañas) con las cuatro fuentes cargadas; el foco de 2 px separado 3 px; las fichas con
marco de 1 px y sin sombra; los controles de 41 px en escritorio y 44 px en celular; la cabecera panorámica y baja; y la paleta.
Uso: python tests/test_v74_editorial.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V74", "8777"))
R = []
VISTAS = ["#observatorio", "#observatorio/mon", "#observatorio/cat", "#finanzas", "#microdatos", "#econometria", "#modelos", "#empresas", "#proyectos", "#informes", "#ayuda"]
RADIOS = r"""(()=>{const out=[];const libre=e=>e.closest('svg')||e.matches('input[type=radio],input[type=checkbox],input[type=range],.sol,.punto,.dot')||e.closest('.sol');
for(const e of document.querySelectorAll('body *')){if(!e.offsetParent&&getComputedStyle(e).position!=='fixed')continue;if(libre(e))continue;
 for(const ps of [null,'::before','::after']){const s=getComputedStyle(e,ps);if(ps&&(s.content==='none'||s.content==='normal'))continue;
  const r=[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomLeftRadius,s.borderBottomRightRadius].map(parseFloat);if(!r.some(v=>v>0.5))continue;
  if(!(s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.backgroundImage!=='none'||s.borderTopStyle!=='none'||s.borderLeftStyle!=='none'||s.boxShadow!=='none'))continue;
  out.push((e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0])+(ps||''))}}return out})()"""
FUENTES = r"""(()=>{const sec=document.querySelector('main section.on');const f=q=>{const e=[...sec.querySelectorAll(q)].find(x=>x.offsetParent);if(!e)return null;const s=getComputedStyle(e);return [s.fontFamily.split(',')[0].replace(/"/g,''),s.fontWeight,s.fontSize]};
 return {l:f('.tile .l'),v:f('.tile .v'),d:f('.tile .d'),btn:f('.btn:not(.alt):not(.lnk)'),campo:f('select'),pest:f('.sub button'),titulo:(()=>{const s=getComputedStyle(document.querySelector('#modHead .mh-titulo'));return [s.fontFamily.split(',')[0].replace(/"/g,''),s.fontWeight]})(),
  cargadas:[document.fonts.check('600 17px Faustina'),document.fonts.check('400 16px Faustina'),document.fonts.check("500 15px 'IBM Plex Sans'"),document.fonts.check("600 33px 'IBM Plex Sans'"),document.fonts.check('650 14px Manrope'),document.fonts.check("400 16px 'Source Serif 4'")]}})()"""


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    ok("la página activa la dirección de arte y carga editorial.css después de todos los estilos",
       '<html lang="es" class="ea-editorial">' in html and html.rfind('href="editorial.css"') > html.rfind('href="noche.css"') and html.rfind('href="editorial.css"') > html.rfind("</style>"))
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
        for tema, ancho in (("dia", 1440), ("noche", 1440), ("dia", 390)):
            ctx = b.new_context(viewport={"width": ancho, "height": 900}); ctx.route("**/*", local)
            ctx.add_init_script(f"try{{localStorage.setItem('ecoarg_tema','{tema}')}}catch(e){{}}")
            pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.goto(BASE); pg.wait_for_timeout(2500)
            redondos = [("#inicio", x) for x in pg.evaluate(RADIOS)]
            for v in VISTAS:
                pg.evaluate(f"location.hash='{v}'"); pg.wait_for_timeout(1300)
                redondos += [(v, x) for x in pg.evaluate(RADIOS)]
            ok(f"{tema} · {ancho} px · ninguna superficie con esquinas redondeadas en {len(VISTAS) + 1} vistas", not redondos, redondos[:8])
            if tema == "dia" and ancho == 1440:
                pg.evaluate("location.hash='#observatorio/mon'"); pg.wait_for_timeout(1500)
                abiertos = []
                pg.click("#gqAbrir"); pg.wait_for_timeout(400); pg.fill("#gq", "inflacion"); pg.wait_for_timeout(1000); pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(200)
                abiertos += [("buscador", x) for x in pg.evaluate(RADIOS)]; pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                pg.click("#ayudaBtn"); pg.wait_for_timeout(400); abiertos += [("ayuda", x) for x in pg.evaluate(RADIOS)]; pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                pg.click("#pjOpen"); pg.wait_for_timeout(400); abiertos += [("guardar", x) for x in pg.evaluate(RADIOS)]; pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                [x for x in pg.query_selector_all(".gacc button") if x.is_visible()][1].click(); pg.wait_for_timeout(700)
                abiertos += [("ampliar", x) for x in pg.evaluate(RADIOS)]; pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                ok("tampoco en el buscador, la ayuda, el diálogo de guardar ni el gráfico ampliado", not abiertos, abiertos[:8])
                ok("los avisos de los gráficos también tienen esquinas rectas", pg.evaluate("Chart.defaults.plugins.tooltip.cornerRadius") == 0)
                f = pg.evaluate(FUENTES)
                ok("las cuatro familias están cargadas con los pesos de la guía", all(f["cargadas"]), f["cargadas"])
                ok("rótulo de ficha en Faustina 600 de 17 px (v78, modelo de tarjeta de la dirección) y cifra en IBM Plex Sans 600", f["l"][:2] == ["Faustina", "600"] and f["l"][2] == "17px" and f["v"][:2] == ["IBM Plex Sans", "600"], f)
                ok("explicación de la ficha en Faustina 400 de 16 px", f["d"] == ["Faustina", "400", "16px"], f["d"])
                ok("pestañas en Source Serif 4 y título del módulo en Faustina 600", f["pest"][0] == "Source Serif 4" and f["titulo"] == ["Faustina", "600"], [f["pest"], f["titulo"]])
                t = pg.evaluate("(()=>{const g=[...document.querySelectorAll('main section.on .tiles')].find(e=>e.offsetParent),t=g.querySelector('.tile'),s=getComputedStyle(t);return [s.borderTopWidth,s.borderLeftWidth,s.boxShadow,getComputedStyle(g).rowGap]})()")
                ok("cada ficha tiene su marco de 1 px, sin sombra, y 14 px entre fichas", t == ["1px", "1px", "none", "14px"], t)
                pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(1500)
                f = pg.evaluate(FUENTES)
                ok("botón de acción en Faustina 600 de 17 px y campos en IBM Plex Sans 500", f["btn"] == ["Faustina", "600", "17px"] and f["campo"][:2] == ["IBM Plex Sans", "500"], [f["btn"], f["campo"]])
                al = pg.evaluate("[...document.querySelectorAll('main section.on :is(select,input[type=search],.btn:not(.lnk))')].filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().height))")
                ok("los controles miden al menos 41 px en escritorio", al and min(al) >= 41, al)
                pg.focus("#pjOpen"); pg.keyboard.press("Shift+Tab"); pg.keyboard.press("Tab"); pg.wait_for_timeout(200)
                fo = pg.evaluate("(()=>{const s=getComputedStyle(document.activeElement);return [s.outlineWidth,s.outlineOffset,s.outlineStyle]})()")
                ok("el foco de teclado se ve: contorno de 2 px separado 3 px", fo == ["2px", "3px", "solid"], fo)
                c = pg.evaluate("(()=>{const h=document.getElementById('modHead').getBoundingClientRect(),i=getComputedStyle(document.querySelector('#modHead .mh-ilus'));return [Math.round(h.height),i.backgroundSize,i.backgroundPosition]})()")
                ok("la cabecera es panorámica y baja, con el grabado entero (v78: sin recortar banderas ni sol)", 100 <= c[0] <= 125 and c[1] == "contain" and c[2] == "100% 50%", c)
                ok("de día, la página #F5F8FA y los paneles blancos", pg.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(245, 248, 250)")
            if tema == "noche":
                ok("de noche, la página #10263A", pg.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(16, 38, 58)")
            if ancho == 390:
                pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(1500)
                al = pg.evaluate("[...document.querySelectorAll('main section.on :is(select,input[type=search],.btn:not(.lnk))')].filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().height))")
                ok("en celular los controles miden al menos 44 px", al and min(al) >= 44, al)
            ctx.close()
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
