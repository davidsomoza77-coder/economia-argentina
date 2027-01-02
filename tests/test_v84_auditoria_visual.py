"""v84 · tercera auditoría visual (sobre la v83) y botones de ayuda.
  01 vista previa del informe debajo de la barra, foco en el título y regreso al botón · 02 «Ir a» se rehace al cambiar de
  calculadora · 03 aviso de estabilidad junto a los gráficos de Simulación · 04 escala aplicada debajo de «Escala logarítmica» ·
  05 el diagnóstico de autocorrelación no recomienda HAC si ya está activo · 06 Datos → Análisis: rol de cada variable, serie
  recibida y mes de diferencia · 07 el foco sigue en el control al cambiar el tipo de gráfico · 08 editor de la valuación: foco
  en el primer campo, regreso al botón, Excel y PDF juntos · 09 la condición de placebo del DiD a la vista · 10 Evolución va al
  resultado después de aplicar · 11 Indicadores clave a 320 px · 12 el mismo resumen ejecutivo en pantalla y en el PDF ·
  13 sin «Guardar análisis» en Mis trabajos · 14 el estado del dólar en la primera línea de cada ficha · jerarquía de
  encabezados · botones de ayuda (?) accesibles.
Uso: python tests/test_v84_auditoria_visual.py   (Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V84", "8777"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


def main():
    src = {f: open(os.path.join(ROOT, f), encoding="utf-8").read() for f in ("informes.js", "mis_trabajos.js")}
    ok("12 · una sola regla para el resumen ejecutivo (PDF y pantalla)", "C.resumenEjecutivo = mod =>" in src["informes.js"] and "C.resumenEjecutivo(mod)" in src["informes.js"] and "E.resumenEjecutivo(m)" in src["mis_trabajos.js"])
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith(("data:", "blob:")) else q.abort()
    barra = "Math.max(0,document.getElementById('barra').getBoundingClientRect().bottom)"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1366, "height": 800}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(60000); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio/cat"); pg.wait_for_function("!!(window.APP && APP.xpRestaurar && APP.constructor && APP.constructor.desdeDatos && window.ECO_AYUDA)", timeout=60000); pg.wait_for_timeout(1200)
        # ---- 04 y 07
        pg.evaluate("APP.xpRestaurar({version:2,frecuencia:'M',meses:120,series:[{k:'tc',tr:'niv'},{k:'infa',tr:'niv'}]})"); pg.wait_for_timeout(600)
        pg.focus("#xpSel .xr[data-k='infa'] [data-tipo]"); pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(400)
        f1 = pg.evaluate("(()=>{const a=document.activeElement;return [a.hasAttribute('data-tipo'),a.closest('.xr')&&a.closest('.xr').dataset.k,a.value]})()")
        pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(400)
        f2 = pg.evaluate("(()=>{const a=document.activeElement;return [a.hasAttribute('data-tipo'),a.value,APP.CH.xpChart?1:0]})()")
        ok("07 · al cambiar el tipo de gráfico con el teclado, el foco sigue en el mismo control de la misma serie", f1[:2] == [True, "infa"] and f2[0] and f2[1] != f1[2], [f1, f2])
        pg.select_option("#xpSel .xr[data-k='infa'] [data-tipo]", "bar"); pg.select_option("#xpEsc", "comb"); pg.check("#xpLog"); pg.wait_for_timeout(500)
        e1 = pg.evaluate("[document.getElementById('xpLogEst').innerText, APP.CH.xpChart.options.scales.y0.type, APP.CH.xpChart.options.scales.y1.type, APP.CH.xpChart.options.scales.y0.title.text, !!document.querySelector('#xpLogEst [data-log-linea]')]")
        ok("04 · debajo de la casilla se dice la escala aplicada en cada eje, con el motivo y un atajo para pasar las barras a línea",
           "logarítmica en" in e1[0] and "lineal en" in e1[0] and "(tiene barras)" in e1[0] and e1[1] == "logarithmic" and e1[2] != "logarithmic" and "escala logarítmica" in e1[3] and e1[4], e1)
        pg.click("#xpLogEst [data-log-linea]"); pg.wait_for_timeout(500)
        e2 = pg.evaluate("[document.getElementById('xpLogEst').innerText, APP.CH.xpChart.options.scales.y1.type]")
        ok("04 · con el atajo, las barras pasan a línea y la escala declarada coincide con la del eje", e2[0].startswith("Escala aplicada: logarítmica") and e2[1] == "logarithmic", e2)
        # ---- botones de ayuda
        btns = pg.evaluate("[...document.querySelectorAll('.ayu-btn')].filter(b=>b.offsetParent).map(b=>b.dataset.ayuda)")
        pg.focus(".ayu-btn[data-ayuda=xp-esc]"); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
        a1 = pg.evaluate("[!document.getElementById('ayuPop').hidden, document.activeElement.id, document.getElementById('ayuPopT').textContent, document.querySelector('.ayu-btn[data-ayuda=xp-esc]').getAttribute('aria-expanded'), document.querySelector('.ayu-btn[data-ayuda=xp-esc]').getAttribute('aria-label')]")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
        a2 = pg.evaluate("[document.getElementById('ayuPop').hidden, document.activeElement.dataset.ayuda, document.querySelector('.ayu-btn[data-ayuda=xp-esc]').getAttribute('aria-expanded')]")
        pg.click(".ayu-btn[data-ayuda=xp-log]"); pg.wait_for_timeout(150); pg.mouse.click(5, 400); pg.wait_for_timeout(150)
        a3 = pg.evaluate("document.getElementById('ayuPop').hidden")
        ok("ayuda · hay botones (?) en el comparador; se abren con el teclado, llevan el foco al recuadro y Escape lo cierra y devuelve el foco",
           {"xp-tr", "xp-fq", "xp-esc", "xp-log", "xp-hist", "xp-comb"} <= set(btns) and a1 == [True, "ayuPop", "Escalas", "true", "Ayuda: Escalas"] and a2 == [True, "xp-esc", "false"] and a3, [btns, a1, a2, a3])
        # ---- 06
        pg.evaluate("APP.xpLimpiar()"); pg.evaluate("APP.xpRestaurar({version:2,frecuencia:'M',meses:120,series:[{k:'infa',tr:'niv'},{k:'tc',tr:'b100'}]})"); pg.wait_for_timeout(600)
        pg.click("#xpEco"); pg.wait_for_function("document.getElementById('cmDesdeDatos') && !document.getElementById('cmDesdeDatos').hidden", timeout=30000); pg.wait_for_timeout(1200)
        c6 = pg.evaluate("""(()=>{const vs=[...document.querySelectorAll('#cmVars .cmV')];return {nota:document.getElementById('cmDesdeDatos').innerText,rol:vs.map(v=>(v.querySelector('.cmRol')||{}).textContent),
          rec:vs.map(v=>(v.querySelector('.cmRec')||{}).textContent||''),ad:vs.map(v=>{const s=v.querySelector('select[data-tr]');return s?[s.getAttribute('aria-label'),s.selectedOptions[0].textContent,[...s.options].filter(o=>!o.disabled).length]:null})}})()""")
        ok("06 · cada variable dice su rol (Y o X); la que llega calculada dice cómo llegó y su selector es de transformación adicional",
           c6["rol"] == ["Y · dependiente", "X · explicativa"] and c6["rec"][0] == "" and "índice" in c6["rec"][1] and c6["ad"][1][0].startswith("Transformación adicional") and c6["ad"][1][1] == "Ninguna (conservar la serie recibida)" and c6["ad"][1][2] == 7, c6)
        ok("06 · si el gráfico llegaba más lejos que la muestra común, se dice qué serie corta el último período", ("El gráfico llegaba a" in c6["nota"] and "le falta ese período" in c6["nota"]) or "El gráfico llegaba" not in c6["nota"], c6["nota"])
        # ---- 05
        pg.evaluate("APP.constructor.cargarVariables([['tc','orig|niv'],['infa','orig|niv']])"); pg.wait_for_timeout(1500)
        w1 = pg.evaluate("(document.querySelector('#cmRes .msg.warn')||{}).innerText||''")
        pg.select_option("#cmCfg select[data-k=se]", "clasico"); pg.wait_for_timeout(300); pg.click("#cmRun"); pg.wait_for_timeout(1200)
        w2 = pg.evaluate("(document.querySelector('#cmRes .msg.warn')||{}).innerText||''")
        ok("05 · con HAC activo el aviso dice que ya se aplicó (con sus rezagos); con errores clásicos recomienda elegir HAC",
           ("ya aplicados" in w1 and "rezagos" in w1 and "elegí HAC" not in w1 and "elegí HAC" in w2 and "ya aplicados" not in w2) or ("Breusch" not in w1 and "Breusch" not in w2), [w1[:300], w2[:300]])
        cm_btn = pg.evaluate("[...document.querySelectorAll('#cmSeries .ayu-btn')].map(b=>b.dataset.ayuda)")
        oculta = pg.evaluate("[...document.querySelectorAll('[data-ayuda-reemplazada]')].map(e=>[e.dataset.ayudaReemplazada,e.hidden])")
        ok("ayuda · en la regresión con series, (?) en frecuencia, explicativas, rezagos de Y, dummies y errores; las notas que reemplaza quedan ocultas",
           {"cm-frec", "cm-exp", "cm-ylag", "cm-dum", "cm-se"} <= set(cm_btn) and all(h for _, h in oculta) and {"cm-frec", "cm-exp"} <= {k for k, _ in oculta}, [cm_btn, oculta])
        # ---- encabezados
        hdr = pg.evaluate("""(()=>{const sec=document.querySelector('main > section.on')||[...document.querySelectorAll('main > section')].find(s=>s.offsetParent);const hs=[...sec.querySelectorAll('h2,h3')].filter(h=>h.offsetParent||h.classList.contains('eco-h2-auto'));return hs.slice(0,3).map(h=>h.tagName+(h.classList.contains('eco-h2-auto')?'*':''))})()""")
        ok("encabezados · en Análisis, antes del primer h3 de la pestaña hay un h2 (para lectores de pantalla si hace falta)", hdr and hdr[0].startswith("H2"), hdr)
        # ---- 09
        pg.evaluate("location.hash='#econometria/did'"); pg.wait_for_timeout(1200); pg.select_option("#didSrc", "real"); pg.wait_for_timeout(600)
        d9 = pg.evaluate("(()=>{const n=document.getElementById('didSrcNote');return [n.innerText, n.classList.contains('nota-plegable'), !!n.querySelector('details summary')]})()")
        ok("09 · DiD con la EPH real: la condición de placebo se lee siempre y el armado del panel va en un desplegable", "prueba placebo" in d9[0] and not d9[1] and d9[2], d9)
        # ---- 02
        pg.evaluate("location.hash='#finanzas/est'"); pg.wait_for_timeout(2500)
        ia = lambda: pg.evaluate("(()=>{const s=document.querySelector('#irA select');return s?[...s.options].slice(1).map(o=>o.textContent):null})()")
        heads = lambda: pg.evaluate("[...document.querySelectorAll('#finanzas h3')].filter(h=>h.offsetParent).map(h=>h.textContent.trim().replace(/\\s+/g,' '))")
        i1 = ia(); pg.click("#estSeg [data-e=ct]"); pg.wait_for_timeout(1500); i2 = ia(); h2v = heads()
        pg.click("#estSeg [data-e=car]"); pg.wait_for_timeout(1500); i3 = ia()
        pos = pg.evaluate("(()=>{const c=document.getElementById('irA'),s=document.getElementById('estSeg');return c&&s?!!(s.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING):null})()")
        ok("02 · «Ir a» se rehace al cambiar de calculadora: sus destinos son de la herramienta activa y vuelve al volver", (i2 is None or all(x in h2v for x in i2)) and i3 == i1 and (i1 is None or pos in (True, None)), [i1, i2, i3, pos])
        # ---- 14
        pg.evaluate("location.hash='#finanzas/cot'"); pg.wait_for_function("!!window.ECO_COT", timeout=20000); pg.wait_for_timeout(1200)
        d14 = pg.evaluate("(()=>{const t=document.querySelector('#dvTiles .tile ul.t-lista li');return [t?t.className:'',t?t.innerText:'',!!document.querySelector('.dv-priv summary')]})()")
        ok("14 · el estado del precio y su fecha van en la primera línea de cada ficha; la privacidad, en un desplegable", d14[0] == "t-estado" and d14[1] and d14[2], d14)
        # ---- 13
        pg.evaluate("location.hash='#proyectos'"); pg.wait_for_timeout(900)
        p13 = pg.evaluate("document.getElementById('pjOpen').hidden")
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(900)
        p13b = pg.evaluate("document.getElementById('pjOpen').hidden")
        ok("13 · en Mis trabajos no se ofrece «Guardar análisis»; en las herramientas sí", p13 is True and p13b is False, [p13, p13b])
        # ---- 01 y 12 (390 px)
        mob = ctx.new_page(); mob.set_viewport_size({"width": 390, "height": 844})
        mob.goto(BASE + "#informes"); mob.wait_for_timeout(4000)
        mob.click("#infCoyVer"); mob.wait_for_selector("#infVista:not([hidden])", timeout=30000); mob.wait_for_timeout(1200)
        v1 = mob.evaluate(f"(()=>{{const c=document.getElementById('infPrevCerrar').getBoundingClientRect(),b={barra};const a=document.activeElement;return [Math.round(c.top),Math.round(b),a.tagName,a.closest('#infPrev')?1:0,!!document.getElementById('infPrevCerrar2'),[...document.querySelectorAll('#infVista > .card > h3')].slice(0,2).map(h=>h.textContent),document.querySelectorAll('#infVista > .card')[0].innerText]}})()")
        mob.click("#infPrevCerrar"); mob.wait_for_timeout(300)
        v2 = mob.evaluate("[document.getElementById('infPrev').hidden, document.activeElement.id]")
        ok("01 · la vista previa abre debajo de la barra fija, con el foco en su título, cierre también al final y, al cerrar, foco en «Ver en pantalla»",
           v1[0] >= v1[1] and v1[2] == "H3" and v1[3] == 1 and v1[4] and v2 == [True, "infCoyVer"], [v1[:5], v2])
        ok("12 · la vista en pantalla abre con el resumen ejecutivo (tres titulares) y sigue con el «Resumen por tema»", v1[5] == ["Resumen ejecutivo", "Resumen por tema"] and v1[6].count("•") == 3, v1[5:])
        # ---- 11 (320 px)
        m3 = ctx.new_page(); m3.set_viewport_size({"width": 320, "height": 640}); m3.goto(BASE + "#observatorio"); m3.wait_for_timeout(4500)
        ch = m3.evaluate("""(()=>{const out=[];document.querySelectorAll('#coyLista li, .coy-ind li').forEach(li=>{const n=li.querySelector('.n'),p=li.querySelector('.p'),v=li.querySelector('.v');if(!n||!p||!v||!li.offsetParent)return;
          const a=n.getBoundingClientRect(),b=p.getBoundingClientRect(),c=v.getBoundingClientRect();const cruza=(x,y)=>x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1;out.push([cruza(a,b)||cruza(a,c)||cruza(b,c),Math.round(c.height)])});return out})()""")
        ok("11 · a 320 px el período, el nombre y la cifra de Indicadores clave no se pisan", ch and not any(x[0] for x in ch), ch[:6])
        # ---- 03
        pg.evaluate("location.hash='#modelos/sim'"); pg.wait_for_timeout(2500)
        s3 = pg.evaluate("[document.getElementById('siDiag').textContent, [1,2,3,4].map(i=>{const e=document.getElementById('si'+i+'a');return e?[e.hidden,e.textContent]:null}), document.getElementById('si1').getAttribute('aria-describedby')]")
        inest = "inestable" in s3[0]
        ok("03 · si hay una variante inestable, el aviso va junto al título de cada gráfico y lo describe; si no, no aparece",
           all(x and x[0] == (not inest) for x in s3[1]) and ((inest and all("no debe leerse como una proyección" in x[1] for x in s3[1]) and s3[2] == "si1a") or (not inest and not s3[2])), s3)
        # ---- 08 (390 px)
        m8 = ctx.new_page(); m8.set_viewport_size({"width": 390, "height": 844}); m8.goto(BASE + "#empresas/valuacion"); m8.wait_for_timeout(3500); m8.click("#vaEj"); m8.wait_for_timeout(1500)
        acc = m8.evaluate("(()=>{const a=document.querySelector('.va-acc');return a?[...a.querySelectorAll('button')].map(b=>b.id):[]})()")
        m8.click("#vaEditar"); m8.wait_for_timeout(500)
        e8 = m8.evaluate(f"(()=>{{const a=document.activeElement,r=a.getBoundingClientRect();return [a.closest('#vaForm')?1:0,Math.round(r.top),Math.round({barra}),Math.round(r.bottom)<=innerHeight]}})()")
        m8.click("#vaVolverRes"); m8.wait_for_timeout(300)
        e8b = m8.evaluate("[document.activeElement.id, document.getElementById('vaEditar').getAttribute('aria-expanded')]")
        ok("08 · Excel y PDF juntos en las acciones; al editar, el foco va al primer campo visible y «Volver a la valuación» regresa al botón",
           "vaXls" in acc and "vaPdf" in acc and e8[0] == 1 and e8[1] >= e8[2] and e8[3] and e8b == ["vaEditar", "false"], [acc, e8, e8b])
        # ---- 10 (390 px)
        m10 = ctx.new_page(); m10.set_viewport_size({"width": 390, "height": 844}); m10.goto(BASE + "#microdatos/ev"); m10.wait_for_timeout(5000)
        try:
            m10.evaluate("(()=>{const c=document.getElementById('evR').closest('.ctl'),m=c&&c.querySelector('.ctl-mas');if(m&&m.getAttribute('aria-expanded')==='false')m.click()})()"); m10.wait_for_timeout(300)
            opts = m10.eval_on_selector_all("#evR option", "o=>o.map(x=>x.value)")
            m10.select_option("#evR", opts[-1]); m10.wait_for_timeout(200)
            m10.evaluate("document.getElementById('evR').closest('.ctl').querySelector('.ctl-aplicar').click()"); m10.wait_for_timeout(4000)
            r10 = m10.evaluate(f"(()=>{{const c=document.getElementById('evCab'),r=c.getBoundingClientRect(),a=document.activeElement;return [Math.round(r.top),Math.round({barra}),Math.round(r.top)<innerHeight,a.closest('#evCab')?1:0,c.innerText]}})()")
        except Exception as e:
            r10 = [str(e)]
        ok("10 · después de aplicar los filtros, la página muestra el resultado (cifra, región y trimestre) con el foco en su título y «Editar filtros»",
           len(r10) == 5 and r10[0] >= r10[1] - 2 and r10[2] and r10[3] == 1 and "Editar filtros" in r10[4], r10)
        ok("sin errores de página", not errs, errs[:3])
        b.close()
    srv.shutdown()
    fallas = sum(1 for c, _ in R if not c)
    print(f"{len(R) - fallas} pasaron, {fallas} fallaron")
    sys.exit(1 if fallas else 0)


if __name__ == "__main__":
    main()
