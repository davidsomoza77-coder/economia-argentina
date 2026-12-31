"""v51 · esquema común en toda la plataforma, sin quitar herramientas.
Comprueba que «Guardar análisis» y «Ayuda» quedan en la fila de pestañas; que cada barra de control muestra lo esencial y pliega el
resto en «Más opciones» o «Más supuestos» con su contador, y que al abrirlo todos los controles se pueden usar; que en Simulación los
supuestos van a la izquierda y el resultado a la derecha; que las acciones secundarias y la ficha del modelo pasan a la franja al pie;
que el Panorama abre con un titular armado con los datos y la lista de indicadores clave (las tarjetas, a un clic); que en Datos la
lista de series se abre desde el buscador; que Empresas muestra las cifras clave del presupuesto; que las opciones avanzadas y las
variantes de Análisis siguen disponibles, y que campos, buscadores y menús mantienen el contraste acordado.
Uso: python tests/test_v51_esquema.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V51", "8795"))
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
        vis = "e=>!!e&&!!e.offsetParent&&e.getBoundingClientRect().height>0"
        # 1. «Guardar análisis» y «Ayuda» a la derecha de las pestañas de la vista activa
        for h in ("#econometria/ts", "#observatorio/coy", "#modelos/sim", "#finanzas/cot"):
            pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(2500); pg.evaluate("scrollTo(0,0)")
            r = pg.evaluate("""(()=>{const b=document.getElementById('pjOpen'),t=document.querySelector('main section.on .pest-acc + .pestanas');if(!b||!t)return null;
              const x=b.getBoundingClientRect(),y=t.getBoundingClientRect();return [Math.round(x.top-y.top),Math.round(y.bottom-x.bottom),!!document.querySelector('.pest-acc .mh-ayuda')]})()""")
            ok(f"{h}: «Guardar análisis» y «Ayuda» en la fila de pestañas", r and r[0] >= -2 and r[1] >= -2 and r[2], r)
        # 2. barra de control: lo esencial a la vista y el resto plegado, con contador; al abrir, todo se puede usar
        pg.evaluate("location.hash='#modelos/islm'"); pg.wait_for_timeout(3000)
        m0 = pg.evaluate(f"""(()=>{{const c=document.querySelector('#mod-islm .ctl-arriba'),b=c&&c.querySelector('.ctl-mas51'),v={vis};
          const ocultos=[...c.children].filter(x=>!x.classList.contains('ctl-fija')&&x.querySelector('input,select'));
          return [!!b&&b.textContent, ocultos.length, ocultos.every(x=>!v(x)), c.closest('.grid-arriba').classList.contains('dos-col')]}})()""")
        ok("IS-LM: los supuestos secundarios quedan en «Más supuestos», con su cantidad", m0[0] and "Más supuestos (" in m0[0] and m0[1] >= 2 and m0[2], m0)
        res = pg.evaluate("""(()=>{const g=document.getElementById('mod-islm'),c=g.querySelector(':scope > .ctl-arriba').getBoundingClientRect(),
          r=[...g.querySelectorAll('canvas, .tile')].filter(e=>e.offsetParent&&!e.closest('.ctl')).map(e=>e.getBoundingClientRect())[0];return r?[Math.round(r.left-c.right),Math.round(r.top+scrollY)]:null})()""")
        ok("Simulación: supuestos a la izquierda y resultado a la derecha, desde la primera pantalla", m0[3] and res and res[0] > 0 and res[1] < 900, [m0[3], res])
        pg.click("#mod-islm .ctl-mas51"); pg.wait_for_timeout(300)
        m1 = pg.evaluate(f"""(()=>{{const c=document.querySelector('#mod-islm .ctl-arriba'),v={vis};return [...c.querySelectorAll('input:not([type=hidden]),select')].filter(e=>!e.closest('[hidden]')).every(v)}})()""")
        ok("al abrir «Más supuestos», todos los controles se ven y se pueden usar", m1, m1)
        pg.evaluate("""(()=>{const c=document.querySelector('#mod-islm .ctl-arriba'),x=[...c.children].find(y=>!y.classList.contains('ctl-fija')&&y.querySelector('input[type=range]'));
          const r=x.querySelector('input[type=range]');r.value=String(+r.value+ +(r.step||1));r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))})()"""); pg.wait_for_timeout(500)
        ok("el botón avisa cuántos supuestos plegados cambiaste", "1 cambiado" in pg.evaluate("document.querySelector('#mod-islm .ctl-mas51').textContent"), pg.evaluate("document.querySelector('#mod-islm .ctl-mas51').textContent"))
        # en todas las vistas con barra plegada: al abrirla no queda ningún control inaccesible
        malos = []
        for h in ("#econometria/var", "#econometria/mc", "#econometria/exp", "#modelos/sim", "#modelos/deu", "#modelos/pf", "#modelos/dsge", "#modelos/sol", "#modelos/tri"):
            pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(2600)
            r = pg.evaluate(f"""(()=>{{const v={vis},out=[];document.querySelectorAll('main section.on .ctl-arriba.plegar').forEach(c=>{{if(!v(c))return;const b=c.querySelector(':scope > .ctl-mas51');
              if(!c.classList.contains('mas-abiertos'))b.click();const no=[...c.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(e=>!e.closest('[hidden]')&&getComputedStyle(e).display!=='none'&&!v(e));
              if(no.length)out.push(no.map(e=>e.id||e.name).join(','));b.click()}});return out}})()""")
            if r: malos.append((h, r))
        ok("en las barras plegadas de Análisis y Simulación, todos los controles quedan a un clic", not malos, malos)
        pg.evaluate("location.hash='#econometria/var'"); pg.wait_for_timeout(2500); pg.evaluate("scrollTo(0,0)")
        rv = pg.evaluate("""(()=>{const g=document.getElementById('ecoVar'),r=[...g.querySelectorAll('canvas, .tile')].filter(e=>e.offsetParent&&!e.closest('.ctl')).map(e=>e.getBoundingClientRect())[0];
          return [g.classList.contains('dos-col'), r?Math.round(r.top+scrollY):null]})()""")
        ok("Análisis: barra horizontal arriba y el resultado debajo, en la primera pantalla", not rv[0] and rv[1] is not None and rv[1] < 1000, rv)
        # 3. franja al pie: acciones secundarias, presentación del módulo y ficha del modelo
        fp = pg.evaluate("""(()=>{const e=document.querySelector('#econometria > .rev23-taskbar');return [e===document.getElementById('econometria').lastElementChild, e.classList.contains('franja-pie'), !!e.querySelector('.modulo-pie > .head')]})()""")
        ok("Análisis: las acciones secundarias y la presentación del módulo van en la franja al pie", all(fp), fp)
        pg.evaluate("location.hash='#modelos/islm'"); pg.wait_for_timeout(2500)
        fm = pg.evaluate("[!!document.querySelector('#modelos > .rev23-taskbar #modFichaPie #modFicha'), (document.getElementById('simPreg')||{}).textContent||'']")
        ok("Simulación: la ficha del modelo va en la franja y su pregunta encabeza la vista", fm[0] and "producto" in fm[1], fm)
        # 4. Panorama: titular con los datos, indicadores clave y las tarjetas a un clic
        pg.evaluate("location.hash='#observatorio/coy'"); pg.wait_for_timeout(3000)
        pc = pg.evaluate("""[document.getElementById('coyTitular').textContent, document.querySelectorAll('#coyLista li').length, document.querySelectorAll('#coyTiles .tile').length, document.getElementById('coyTiles').hidden]""")
        import re as _re
        ok("Panorama: el titular dice cómo cambió la inflación del último mes", _re.match(r"La inflación mensual (bajó al|subió al|se mantuvo en|fue de) [\d,]+% en [a-z]+$", pc[0]), pc)
        ok("Panorama: un indicador clave por cada tarjeta, y debajo las tarjetas con sus gráficos, a la vista", pc[1] == pc[2] and pc[2] >= 6 and not pc[3] and pg.evaluate("!!document.querySelector('#coyTiles .tile .spark, #coyTiles .tile svg, #coyTiles .tile canvas') && !!document.querySelector('#coyTiles .tile').offsetParent"), pc)
        pg.click("#coyVerTodos"); pg.wait_for_timeout(600)
        ok("«Ver todas las variables clave» abre la tabla completa", pg.evaluate("document.getElementById('coyTodas').open"))
        # 5. Datos: la lista de series se abre desde el buscador
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(3000)
        d0 = pg.evaluate("[document.querySelector('#obsCat aside.xp-selector').classList.contains('lista-cerrada'), !!document.getElementById('xpQ').offsetParent]")
        pg.fill("#xpQ", "dólar"); pg.wait_for_timeout(700)
        d1 = pg.evaluate("[!document.querySelector('#obsCat aside.xp-selector').classList.contains('lista-cerrada'), document.querySelectorAll('#obsCat .xplist tbody tr, #obsCat .xplist li').length]")
        ok("Datos: la vista abre en el comparador, con el buscador a la vista y la lista cerrada", d0[0] and d0[1], d0)
        ok("Datos: al escribir en el buscador se abre la lista de series", d1[0] and d1[1] > 0, d1)
        pg.fill("#xpQ", ""); pg.wait_for_timeout(300)
        # 6. Empresas: cifras clave del presupuesto
        pg.evaluate("location.hash='#empresas'"); pg.wait_for_timeout(2500); pg.click("#emEj"); pg.wait_for_timeout(3000)
        em = pg.evaluate("[...document.querySelectorAll('#emCifras dd')].map(d=>d.textContent)")
        ok("Empresas: el resultado abre con las cifras clave del escenario base", len(em) == 4 and all(em), em)
        # 2. opciones avanzadas: plegadas, con contador, y siguen funcionando
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(3000)
        a0 = pg.evaluate("(()=>{const c=document.getElementById('ecoTsAvz'),b=c.previousElementSibling;return [c.hidden, b.textContent, !!document.getElementById('tsSe')&&c.contains(document.getElementById('tsSe'))]})()")
        ok("las opciones de especialista (errores, Breusch-Godfrey, frecuencia…) quedan en «Opciones avanzadas», plegadas", a0[0] and "Opciones avanzadas" in a0[1] and a0[2], a0)
        import re as _r; mm = _r.search(r"(\d+) opciones", a0[1])
        ok("el botón dice cuántas opciones avanzadas hay (v53: no cuenta cero)", mm and int(mm.group(1)) >= 6, a0[1])
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(2500); pg.click("#ecoTs .ctl-avz-btn"); pg.select_option("#tsSe", "clasico"); pg.wait_for_timeout(800)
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
        # v74 (Editorial A): el campo de búsqueda es blanco como todo campo, con marco propio de 1 px y la lupa
        ok("los buscadores tienen marco propio y lupa", cr[2] and cr[0] >= 3, cr)
        ok("sin errores de página", not errs, errs)
        b.close()
    srv.shutdown()
    n = sum(c for c, _ in R)
    print(f"{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
