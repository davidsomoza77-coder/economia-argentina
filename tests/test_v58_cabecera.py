"""v58 · arquitectura, etapa 2b: la cabecera común de los módulos y las pestañas vienen escritas en index.html.
Comprueba que la cabecera (con la fecha de los datos, el menú «Ayuda» y el asistente adentro) y las barras de pestañas de Panorama,
Empleo e ingresos, Mercados, Empresas, Informes y Guardados, con su conmutador para celular, ya están en el HTML antes del título
de cada sección; que ningún script las crea ni las mueve; que cada barra tiene un solo conmutador; que siguen funcionando (Ayuda,
asistente, pestañas en celular) y que el grabado de la cabecera llena su columna sin recortarse.
Uso: python tests/test_v58_cabecera.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V58", "8791"))
R = []
BARRAS = {"observatorio": "#obsSub", "microdatos": "#mdSub", "finanzas": "#finSub", "empresas": "#emSub", "informes": "nav.partes", "proyectos": "nav.partes"}


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:400]), flush=True)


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
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("""window.__movidas=[];const vistos=new WeakSet(),Q='#modHead,#modHead .top,#ayudaBtn,#ayudaMenu,#asBtn,#obsSub,#mdSub,#finSub,#emSub,nav.partes,.pest-toggle';
          new MutationObserver(ms=>{for(const m of ms)for(const x of m.addedNodes){if(x.nodeType!==1||!x.matches(Q))continue;if(vistos.has(x))window.__movidas.push((x.id||x.className)+' (movido)');else vistos.add(x)}}).observe(document,{childList:true,subtree:true});""")
        pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(3500)
        r = pg.evaluate("""async (B)=>{const t=await (await fetch('index.html')).text();const d=new DOMParser().parseFromString(t,'text/html');const o={};
          const mh=d.querySelector('main > #modHead');o.cabecera=!!mh&&!!mh.querySelector('.mh-acciones > .top')&&!!mh.querySelector('#ayudaMenu > #asBtn')&&!!mh.querySelector('#ayudaMenu a[href="#ayuda"]')&&!d.querySelector('#barra .top,#barra .ayudaBtn,#barra #asBtn');
          o.barras={};for(const [s,q] of Object.entries(B)){const sec=d.getElementById(s),bar=sec&&sec.querySelector(':scope > '+q),head=sec&&sec.querySelector(':scope > .head');
            o.barras[s]=!!bar&&!!head&&bar.classList.contains('pestanas')&&!!(bar.compareDocumentPosition(head)&4)&&!!bar.previousElementSibling&&bar.previousElementSibling.matches('.pest-toggle')}
          return o}""", BARRAS)
        ok("index.html trae la cabecera común con la fecha, el menú «Ayuda» y el asistente, y la barra ya no los tiene", r["cabecera"])
        ok("index.html trae las pestañas antes del título, con su conmutador, en las seis secciones", all(r["barras"].values()), r["barras"])
        for s in ("microdatos", "finanzas", "empresas", "proyectos", "informes"):
            pg.evaluate(f"location.hash='#{s}'"); pg.wait_for_timeout(900)
        movidas = pg.evaluate("window.__movidas")
        ok("ningún script mueve la cabecera, sus botones, las pestañas ni sus conmutadores", not movidas, movidas)
        r = pg.evaluate("""(B)=>Object.entries(B).map(([s,q])=>{const bar=document.querySelector('#'+s+' > '+q);let n=0,e=bar&&bar.previousElementSibling;while(e&&e.matches('.pest-toggle,.pest-acc')){if(e.matches('.pest-toggle'))n++;e=e.previousElementSibling}return [s,n]})""", BARRAS)
        ok("cada barra tiene un solo conmutador (las acciones de la vista pueden ir entre los dos)", all(n == 1 for _, n in r), r)
        ok("la fecha de los datos está en la cabecera", "Datos actualizados" in (pg.text_content("#modHead .top") or ""))
        pg.evaluate("location.hash='#finanzas'"); pg.wait_for_timeout(1200)
        r = pg.evaluate("(()=>{const i=document.querySelector('#modHead .mh-ilus');const c=i.getBoundingClientRect();return [Math.round(c.width),Math.round(c.height),getComputedStyle(i).backgroundSize,getComputedStyle(i).backgroundPosition]})()")
        ok("el grabado de la cabecera es panorámico y bajo, entero y en su proporción (2435 × 400): de 100 a 125 px de alto, apoyado a la derecha (v78)", r[0] >= 600 and 100 <= r[1] <= 125 and abs(r[0] / r[1] - 2435 / 400) < 0.06 and r[2] == "contain" and r[3] == "100% 50%", r)
        pg.click("#ayudaBtn"); pg.wait_for_timeout(200)
        ok("«Ayuda» abre su menú con el asistente y las guías", pg.evaluate("!document.getElementById('ayudaMenu').hidden") and "Asistente" in pg.inner_text("#ayudaMenu") and "Metodología y guías" in pg.inner_text("#ayudaMenu"))
        pg.click("#asBtn"); pg.wait_for_timeout(300)
        ok("el asistente se abre desde el menú", pg.evaluate("!document.getElementById('asDrawer').hidden"))
        ctx.close()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#finanzas"); pg.wait_for_timeout(3000)
        t = pg.locator("#finanzas > .pest-toggle")
        ok("celular: el conmutador muestra la pestaña actual", "Dólar hoy" in t.inner_text())
        t.click(); pg.wait_for_timeout(200)
        ok("celular: «Ver pestañas» despliega la barra", pg.evaluate("document.getElementById('finSub').classList.contains('abiertas')"))
        pg.click("#finSub button[data-v=rf]"); pg.wait_for_timeout(800)
        ok("celular: elegir otra pestaña la abre, cierra la barra y actualiza el conmutador",
           pg.evaluate("!document.getElementById('finSub').classList.contains('abiertas')") and "Renta fija" in t.inner_text(), t.inner_text())
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
