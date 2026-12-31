"""v48 · estética del catálogo de gráficos, cabeceras de la edición azul y animaciones de la plataforma.
Comprueba que la estética nueva no toca ningún dato de los gráficos, que la paleta y los rótulos del catálogo se aplican, que en
Simulación los gráficos se actualizan en el lugar con los valores nuevos, y que las animaciones respetan «reducir movimiento» y las
pruebas automáticas (sin animar) y funcionan cuando se activan: línea dorada de las pestañas, revelado de los gráficos, cierre del
menú desplegable y contadores que terminan en la cifra definitiva.
Uso: python tests/test_v48_visual.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V48", "8797"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:300]), flush=True)


# una copia profunda de los datos de cada gráfico visible, antes y después de pasar por la estética del catálogo
DATOS_IGUALES = """(()=>{const out=[];for(const k of Object.keys(APP.CH)){const c=APP.CH[k];if(!c||!c.canvas)continue;
  const cfg={type:c.config.type,data:{labels:JSON.parse(JSON.stringify(c.data.labels||[])),datasets:c.data.datasets.map(d=>({...d,data:JSON.parse(JSON.stringify(d.data))}))},options:{plugins:{}}};
  const antes=JSON.stringify([cfg.data.labels,cfg.data.datasets.map(d=>d.data)]);ECO_GRAF.preparar(cfg);
  const despues=JSON.stringify([cfg.data.labels,cfg.data.datasets.map(d=>d.data)]);if(antes!==despues)out.push(k)}return out})()"""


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
        # 1. sin animaciones (navegador de pruebas): todo se dibuja de una vez
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(20000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(3000)
        ok("todos los estilos están en la cabecera del documento (la primera pintura sale con estilo)",
           pg.evaluate("[...document.querySelectorAll('style')].every(e=>e.closest('head'))") and pg.evaluate("document.querySelectorAll('head style#identidad, head style#estilo-ux48').length") == 2)
        ok("en las pruebas automáticas la página no anima (sin la clase ecoanim)", "ecoanim" not in pg.evaluate("document.documentElement.className"))
        ok("la paleta de los gráficos es la del catálogo", pg.evaluate("APP.PAL.slice(0,5)") == ["#005872", "#B4610C", "#15704E", "#AC5434", "#83449D"], pg.evaluate("APP.PAL"))
        ok("los colores viejos escritos en los gráficos se llevan a su equivalente del catálogo",
           pg.evaluate("[ECO_GRAF.color('#2f7fb8'),ECO_GRAF.color('#c2382f'),ECO_GRAF.color('rgba(209,73,91,.12)')]") == ["#005872", "#AC5434", "rgba(172,84,52,0.12)"])
        vistos = []
        for v in ["#observatorio", "#observatorio/act", "#observatorio/fm", "#observatorio/prov", "#microdatos/ing", "#finanzas/rf", "#modelos"]:
            pg.evaluate(f"location.hash='{v}'"); pg.wait_for_timeout(1500)
            vistos.append((v, pg.evaluate(DATOS_IGUALES)))
        ok("la estética del catálogo no cambia ningún dato ni rótulo de los gráficos", all(not x for _, x in vistos), vistos)
        pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(1500)
        c = pg.evaluate("(()=>{const c=APP.CH.coyBanda;return {dash:c.data.datasets.map(d=>d.borderDash||null),fin:c.options.plugins.ecoEstilo.fin,ley:c.legend.legendItems.map(l=>l.lineDash||[])}})()")
        ok("las curvas alternan trazo lleno y rayado, y la leyenda muestra el mismo rayado", c["dash"][0] is None and c["dash"][1] and c["ley"][1] == c["dash"][1], c)
        ok("los gráficos de líneas llevan el valor al final de cada curva", c["fin"] is True, c)
        pg.evaluate("location.hash='#microdatos/ing'"); pg.wait_for_timeout(2000)
        bb = pg.evaluate("[APP.CH.mdDec.options.plugins.ecoEstilo.barras, APP.CH.provActC1 ? APP.CH.provActC1.options.plugins.ecoEstilo.barras : false]")
        # v73: en barras horizontales (una fila por rótulo) el valor entra hasta en 30 filas, así las 25 jurisdicciones lo muestran
        mu = pg.evaluate("(()=>{const mk=(n,h)=>!!ECO_GRAF.preparar({type:'bar',data:{labels:[...Array(n).keys()],datasets:[{data:[...Array(n)].map((_,i)=>i+1),backgroundColor:'#005872'}]},options:h?{indexAxis:'y'}:{}}).options.plugins.ecoEstilo.barras;return [mk(40,false),mk(31,true)]})()")
        ok("las barras pocas llevan su valor (también las 25 provincias, horizontales) y las muchas no", bb == [True, True] and mu == [False, False], [bb, mu])
        # 2. Simulación: el gráfico se actualiza en el lugar, con los valores nuevos al instante
        pg.evaluate("location.hash='#modelos'"); pg.wait_for_timeout(2500)
        a0 = pg.evaluate("(()=>{window.__c=APP.CH.si1;return JSON.stringify(APP.CH.si1.data.datasets.map(d=>d.data))})()")
        pg.evaluate("(()=>{const e=document.getElementById('siSz');e.value=String(+e.max);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()")
        pg.wait_for_timeout(400)
        a1 = pg.evaluate("[APP.CH.si1===window.__c, JSON.stringify(APP.CH.si1.data.datasets.map(d=>d.data)), APP.CH.si1.data.datasets.length]")
        ok("en Simulación el gráfico se actualiza en el lugar y ya tiene los valores del escenario nuevo", a1[0] and a1[1] != a0 and a1[2] == 6, a1[:1] + [a1[2]])
        pg.hover("#nav > a[href='#finanzas']"); pg.wait_for_timeout(400); pg.mouse.move(700, 800); pg.wait_for_timeout(260)
        ok("sin animaciones, el menú desplegable se oculta en el acto", pg.evaluate("document.getElementById('navMenu').hidden"))
        ctx.close()
        # 3. «reducir movimiento»: tampoco anima aunque se fuerce
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce"); ctx.route("**/*", local); ctx.add_init_script("window.__ecoAnimForzar=true")
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2500)
        ok("con «reducir movimiento» no hay animaciones", "ecoanim" not in pg.evaluate("document.documentElement.className") and pg.evaluate("!ECO_GRAF.animOn()"))
        ctx.close()
        # 4. con las animaciones activadas
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", local); ctx.add_init_script("window.__ecoAnimForzar=true")
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto(BASE); pg.wait_for_timeout(2000)
        ok("con movimiento permitido la página anima (clase ecoanim)", "ecoanim" in pg.evaluate("document.documentElement.className"))
        pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(2500)
        ind = "(()=>{const i=document.querySelector(SEL+' .ind-pest'),a=document.querySelector(ACT);if(!i||!a||i.hidden)return null;const r=i.getBoundingClientRect(),q=a.getBoundingClientRect();return [Math.round(r.left-q.left),Math.round(r.width-q.width),Math.round(r.bottom-q.bottom)]})()"
        n1 = pg.evaluate(ind.replace("SEL", "'#nav'").replace("ACT", "'#nav>a[aria-current=page]'"))
        s1 = pg.evaluate(ind.replace("SEL", "'#obsSub'").replace("ACT", "'#obsSub>button[aria-pressed=true]'"))
        ok("la línea dorada queda bajo la opción activa de la barra y de las subpestañas", n1 == [0, 0, 0] and s1 == [0, 0, 0], (n1, s1))
        pg.click("#obsSub button[data-v=act]"); pg.wait_for_timeout(500)
        s2 = pg.evaluate(ind.replace("SEL", "'#obsSub'").replace("ACT", "'#obsSub>button[aria-pressed=true]'"))
        ok("al cambiar de pestaña la línea se desliza a la nueva", s2 == [0, 0, 0], s2)
        pg.evaluate("location.hash='#finanzas'"); pg.wait_for_timeout(800); pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(1500)
        pend = pg.evaluate("(()=>{const c=APP.CH.coyBanda,r=c.canvas.getBoundingClientRect();return r.top<innerHeight||c.$rev!=null})()")
        pg.evaluate("document.getElementById('coyBanda').scrollIntoView({block:'center'})"); pg.wait_for_timeout(1500)
        rv = pg.evaluate("(()=>{const c=APP.CH.coyBanda;return [c.$rev==null, c.$ecoSello, c.canvas.dataset.rev!=null]})()")
        ok("un gráfico fuera de la pantalla espera a verse y, al llegar a él, termina su animación con el sello y los rótulos", pend and rv == [True, 1, True], (pend, rv))
        pg.hover("#nav > a[href='#finanzas']"); pg.wait_for_timeout(400); pg.mouse.move(700, 800); pg.wait_for_timeout(700)
        ok("con animaciones, el menú desplegable se cierra con su fundido y queda oculto", pg.evaluate("[document.getElementById('navMenu').hidden, document.getElementById('navMenu').classList.contains('cerrando')]") == [True, False])
        pg.evaluate("(()=>{const t=document.getElementById('coyTiles');if(t&&t.hidden)document.getElementById('coyVerTodos').click()})()"); pg.wait_for_timeout(300)   # v51: las tarjetas, a un clic
        cn = pg.evaluate("""(async()=>{const t=[...document.querySelectorAll('#observatorio .tile')].find(x=>x.offsetParent);const n=t.cloneNode(true);
          n.querySelector('.v').textContent='2,9%';t.replaceWith(n);await new Promise(r=>setTimeout(r,80));const v=n.querySelector('.v');const durante=[v.textContent,v.classList.contains('cuenta')];
          await new Promise(r=>setTimeout(r,600));return [durante,v.textContent,v.classList.contains('cuenta'),v.dataset.cuenta||null]})()""")
        ok("el contador anima sobre la cifra definitiva, que no cambia, y termina limpio", cn[0][0] == "2,9%" and cn[1] == "2,9%" and cn[2] is False and cn[3] is None, cn)
        ok("sin errores de página", not errs, errs)
        b.close()
    srv.shutdown()
    n = sum(c for c, _ in R)
    print(f"{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
