"""v57 · arquitectura, etapa 2a: la barra superior, el panel de búsqueda, la portada y la firma vienen escritos en index.html.
Comprueba que el HTML de base ya trae esas piezas tal como se ven (su estructura leída del archivo coincide con la de la página
armada, salvo el estado que cambia con la navegación), que ningún script las vuelve a crear ni a mover, que el menú lateral oculto
desde la v43 ya no está, y que la búsqueda, el menú de módulos en celular, la portada y «Sobre el autor» siguen funcionando.
Uso: python tests/test_v57_base.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V57", "8792"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:400]), flush=True)


# estructura normalizada (etiqueta, atributos ordenados, texto), sin el estado que cambia al navegar
NORM = r"""(raiz)=>{const fuera=new Set(['aria-current','aria-expanded','aria-haspopup','hidden','data-vig']);
const n=e=>{if(e.nodeType===3){const t=e.textContent.replace(/\s+/g,' ').trim();return t?JSON.stringify(t):''}if(e.nodeType!==1)return '';
 if(e.id==='navMenu')return '';
 const at=[...e.attributes].filter(a=>!fuera.has(a.name)).map(a=>a.name+'='+(a.name==='class'?a.value.split(/\s+/).filter(c=>c&&c!=='on').sort().join('.'):a.value)).sort().join(' ');
 return '<'+e.tagName.toLowerCase()+(at?' '+at:'')+'>'+[...e.childNodes].map(n).join('')+'</'+e.tagName.toLowerCase()+'>'};
return n(raiz)}"""


def main():
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:") else r.abort()
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    ok("el menú lateral oculto desde la v43 ya no está en el HTML", 'id="lateral"' not in html and 'class="marcaMenu"' not in html)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        # cuenta cuántas veces se agrega a la página alguna de las piezas (si un script la crea o la mueve, aparece acá)
        # cada pieza se marca la primera vez que entra a la página (al leer el HTML); si un script la vuelve a insertar (la mueve)
        # o crea otra con el mismo id, queda registrado
        pg.add_init_script("""window.__movidas=[];const vistos=new WeakSet(),Q='#inicio,#gqPanel,#gqAbrir,#nav,.firma,#autorPanel,#menuBtn';
          new MutationObserver(ms=>{for(const m of ms)for(const x of m.addedNodes){if(x.nodeType!==1)continue;const es=x.matches(Q)?[x]:[];
            for(const e of es){if(vistos.has(e))window.__movidas.push((e.id||e.className)+' (movido)');else vistos.add(e)}}}).observe(document,{childList:true,subtree:true});
          document.addEventListener('DOMContentLoaded',()=>{window.__primeros={};for(const id of ['inicio','gqPanel','gqAbrir','nav','autorPanel','menuBtn'])window.__primeros[id]=document.getElementById(id)},{once:true,capture:true})""")
        pg.goto(BASE); pg.wait_for_timeout(3500)
        movidas = pg.evaluate("window.__movidas")
        ok("ningún script mueve la barra, la búsqueda, la portada ni la firma", not movidas, movidas)
        ok("ni las reemplaza por otras: son los mismos elementos que trajo el HTML", pg.evaluate("Object.entries(window.__primeros).every(([id,e])=>e&&document.getElementById(id)===e)"))
        ok("ni agrega otra firma: las dos que trae el HTML (portada y pie)", pg.evaluate("document.querySelectorAll('.firma').length") == html.count('class="firma"') == 2)
        for q in ("#barra", "#gqPanel", "#inicio", "main > footer > .firma", "#autorPanel"):
            r = pg.evaluate("""async ([q,N])=>{const f=eval(N);const t=await (await fetch('index.html')).text();const d=new DOMParser().parseFromString(t,'text/html');
              const a=d.querySelector(q),b=document.querySelector(q);if(!a||!b)return [!!a,!!b];
              if(q==='#barra'){for(const x of a.querySelectorAll('.top,.ayudaBtn,#asBtn'))x.remove()}
              return [f(a)===f(b), f(a).length, f(b).length]}""", [q, NORM])
            ok(f"{q}: el HTML de base ya es lo que se ve", r and r[0] is True, r)
        pg.click("#gqAbrir"); pg.wait_for_timeout(300)
        ok("la lupa abre la búsqueda", pg.evaluate("!document.getElementById('gqPanel').hidden && document.activeElement && document.activeElement.id==='gq'"))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        ok("Escape la cierra", pg.evaluate("document.getElementById('gqPanel').hidden"))
        pg.click(".por-pie .firma-btn"); pg.wait_for_timeout(300)
        ok("«Sobre el autor» se abre desde la portada", pg.evaluate("!document.getElementById('autorPanel').hidden && !!document.getElementById('autorPanel').closest('#inicio')"))
        pg.click("#autorCerrar"); pg.wait_for_timeout(200)
        pg.click(".por-prim"); pg.wait_for_timeout(2000)
        ok("«Ver Panorama» lleva al módulo con su cabecera y el menú marcado", pg.evaluate("location.hash==='#observatorio' && document.querySelector('#modHead .mh-titulo').textContent==='Panorama' && document.querySelector('#nav a[aria-current=page]').getAttribute('href')==='#observatorio'"))
        ok("la fecha de los datos y la ayuda pasan a la cabecera del módulo, y el asistente al menú de ayuda", pg.evaluate("!document.querySelector('#barra .top') && !!document.querySelector('#modHead .top') && !document.querySelector('#barra .ayudaBtn') && !!document.querySelector('#ayudaMenu #asBtn')"))
        ctx.close()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(3000)
        pg.click("#menuBtn"); pg.wait_for_timeout(300)
        r = pg.evaluate("[document.body.classList.contains('modulosabiertos'), document.getElementById('menuBtn').getAttribute('aria-expanded')]")
        pg.click("#nav a[href='#modelos']"); pg.wait_for_timeout(1500)
        r2 = pg.evaluate("[document.body.classList.contains('modulosabiertos'), document.querySelector('#modHead .mh-titulo').textContent]")
        ok("celular: «Módulos» abre el menú y elegir un módulo lo cierra", r == [True, "true"] and r2 == [False, "Simulación"], [r, r2])
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
