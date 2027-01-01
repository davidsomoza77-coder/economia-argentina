"""v46 · guía de diseño y UX, etapa 4: Empresas, Mis trabajos e Informes, con las pruebas de aceptación de la guía.
Desplegable de Empresas; inicio y cabecera del presupuesto; valuación con el valor por acción arriba y guardado explícito;
caja final de los tres escenarios en celular sin rotar; «Guardar análisis» con Enter y con el botón; tabla única de Guardados
(tipo, buscador, orden, Más, descarga individual frente al respaldo); Informes con Coyuntura o Personalizado, reordenar
series y «Abrir en Guardados» después de guardar.
Uso: python tests/test_v46_ui.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V46", "8796"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:300]), flush=True)


def main():
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True); pg = ctx.new_page(); pg.set_default_timeout(20000)
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept())
        ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") or r.request.url.startswith("blob:") else r.abort())
        pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(3000)
        # 1. desplegable de Empresas
        ent = pg.evaluate("APP.navEntradas('#empresas')")
        ok("Empresas tiene menú desplegable con sus dos pestañas", [x["t"] for x in ent] == ["Presupuesto y escenarios", "Valuación de empresas"], ent)
        pg.hover("#nav > a[href='#empresas']"); pg.wait_for_timeout(400)
        ok("al pasar el mouse por Empresas se despliega el menú", pg.is_visible("#navMenu") and "Valuación de empresas" in pg.inner_text("#navMenu"))
        pg.click("#navMenu a[href='#empresas/valuacion']"); pg.wait_for_timeout(700)
        ok("el desplegable abre Valuación", pg.is_visible("#vaInicio") and not pg.is_visible("#emHerrPre"))
        pg.evaluate("location.hash='#empresas/presupuesto'"); pg.wait_for_timeout(600)
        ok("#empresas/presupuesto abre Presupuesto", pg.is_visible("#emInicio") and not pg.is_visible("#emHerrVal"))
        tits = pg.eval_on_selector_all("#emInicio > .tiles > .card h3", "h=>h.map(x=>x.textContent.trim())")
        ok("inicio del presupuesto (v80, primera visita): Probar con un ejemplo, Crear, Importar y Recientes (oculta sin presupuestos)", tits == ["Probar con un ejemplo", "Crear", "Importar", "Recientes"], tits)
        # 2. presupuesto abierto
        pg.click("#emEj"); pg.wait_for_timeout(2500)
        cab = pg.inner_text("#emCab")
        ok("cabecera del presupuesto: nombre, ejercicio, unidad, escenarios y Editar supuestos", all(t in cab for t in ["Empresa de ejemplo", "Ejercicio", "millones de pesos", "Escenarios: Base, Adverso y Favorable", "Editar supuestos", "Descargar JSON", "Volver al inicio"]), cab)
        pg.click("#emCabEditar"); pg.wait_for_timeout(400)
        ok("«Editar supuestos» lleva al paso Escenarios", pg.get_attribute('#emPasos button[data-p="esc"]', "aria-pressed") == "true")
        # 3. valuación de ejemplo, valor por acción y regreso al presupuesto (aceptación)
        pg.click("#emSub button[data-v=valuacion]"); pg.wait_for_timeout(500); pg.click("#vaEj"); pg.wait_for_timeout(1200)
        vpa = pg.evaluate("(()=>{const t=[...document.querySelectorAll('#vaTiles .tile')].find(x=>/Valor por acción/.test(x.textContent));return t?{y:t.getBoundingClientRect().top+scrollY,v:t.querySelector('.v').textContent}:null})()")
        ok("valuación de ejemplo: el valor por acción queda arriba (antes del formulario)", vpa and vpa["v"].startswith("€") and vpa["y"] < pg.evaluate("document.getElementById('vaForm').getBoundingClientRect().top+scrollY"), vpa)
        pg.fill("#vaForm input[type=number]", "2019"); pg.wait_for_timeout(200)
        ok("al editar se avisa que hay cambios sin guardar", "sin guardar" in pg.inner_text("#vaEstadoG"))
        pg.click("#vaGuardar"); pg.wait_for_timeout(400)
        ok("guardado explícito de la valuación", "Guardada en este navegador" in pg.inner_text("#vaEstadoG"), pg.inner_text("#vaEstadoG"))
        pg.click("#emSub button[data-v=presupuesto]"); pg.wait_for_timeout(500)
        ok("se vuelve al presupuesto sin perderlo", pg.is_visible("#emTrabajo") and "Empresa de ejemplo" in pg.inner_text("#emCabNom"))
        # 4. celular: caja final de los tres escenarios sin rotar
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(400)
        pg.click('#emPasos button[data-p="res"]'); pg.wait_for_timeout(500)
        tr = pg.evaluate("(()=>{const t=document.querySelector('.em-tr[data-de=emRes] table');if(!t||!t.offsetParent)return null;const r=[...t.rows].find(x=>/Caja final/.test(x.cells[0].textContent));return {cel:[...r.cells].slice(1).map(c=>[c.textContent,Math.round(c.getBoundingClientRect().right)]),w:document.documentElement.scrollWidth}})()")
        ok("celular: la caja final de los tres escenarios entra en pantalla", tr and len(tr["cel"]) == 3 and all(r <= 390 for _, r in tr["cel"]) and tr["w"] <= 392, tr)
        pg.click("#emSub button[data-v=valuacion]") if pg.is_visible("#emSub button[data-v=valuacion]") else (pg.click("#empresas .pest-toggle"), pg.click("#emSub button[data-v=valuacion]"))
        pg.wait_for_timeout(500)
        y = pg.evaluate("(()=>{const t=[...document.querySelectorAll('#vaTiles .tile')].find(x=>/Valor por acción/.test(x.textContent));return t?Math.round(t.getBoundingClientRect().top+scrollY):null})()")
        ok("celular: el valor por acción aparece antes de los 1.200 px y el formulario está plegado", y and y < 1200 and not pg.is_visible("#vaForm"), y)
        pg.click("#vaEditar"); pg.wait_for_timeout(300)
        ok("celular: «Editar supuestos» despliega el formulario", pg.is_visible("#vaForm"))
        pg.set_viewport_size({"width": 1440, "height": 900}); pg.wait_for_timeout(300)
        # 5. guardar análisis con Enter y con el botón (aceptación)
        pg.evaluate("location.hash='#observatorio/act'"); pg.wait_for_timeout(1200)
        pg.click("#pjOpen"); pg.fill("#pjName", "Con Enter"); pg.press("#pjName", "Enter"); pg.wait_for_timeout(400)
        n1 = pg.evaluate("APP.pjTrabajos().map(p=>p.nombre)")
        ok("«Guardar análisis» con Enter", "Con Enter" in n1, n1)
        pg.fill("#pjName", "Con el botón"); pg.click("#pjSave"); pg.wait_for_timeout(400)
        n2 = pg.evaluate("APP.pjTrabajos().map(p=>p.nombre)")
        ok("«Guardar análisis» con el botón", "Con el botón" in n2, n2)
        pg.keyboard.press("Escape")
        # 6. Mis trabajos
        pg.evaluate("location.hash='#proyectos'"); pg.wait_for_timeout(900)
        filas = pg.eval_on_selector_all("#wsTabla tbody tr[data-tipo]", "r=>r.map(x=>[x.dataset.tipo,x.cells[0].innerText])")
        ok("Guardados: una sola tabla con análisis y valuación", {"pj", "va"} <= {t for t, _ in filas} and len(filas) >= 3, filas)
        ult = pg.inner_text("#wsUlt")
        ok("el último trabajo aparece primero con Abrir", "Seguir con el último trabajo" in ult and "Abrir" in ult, ult)
        pg.select_option("#wsTipo", "va"); pg.wait_for_timeout(200)
        ok("filtro por tipo", pg.eval_on_selector_all("#wsTabla tbody tr[data-tipo]", "r=>r.every(x=>x.dataset.tipo==='va')") and pg.eval_on_selector_all("#wsTabla tbody tr[data-tipo]", "r=>r.length") >= 1)
        pg.select_option("#wsTipo", ""); pg.fill("#wsBuscar", "Enter"); pg.wait_for_timeout(200)
        ok("buscador", [x for x in pg.eval_on_selector_all("#wsTabla tbody tr[data-tipo]", "r=>r.map(x=>x.cells[0].innerText)")] and all("Enter" in x for x in pg.eval_on_selector_all("#wsTabla tbody tr[data-tipo]", "r=>r.map(x=>x.cells[0].innerText)")))
        pg.fill("#wsBuscar", ""); pg.select_option("#wsOrden", "nom"); pg.wait_for_timeout(200)
        noms = pg.eval_on_selector_all("#wsTabla tbody tr[data-tipo] td:first-child b", "b=>b.map(x=>x.textContent)")
        ok("orden por nombre", noms == sorted(noms, key=lambda s: s.lower()), noms)
        pg.select_option("#wsOrden", "rec"); pg.wait_for_timeout(250)
        fila = pg.query_selector("#wsTabla tbody tr[data-tipo=pj]")
        fila.query_selector(".ws-mas > summary").click(); pg.wait_for_timeout(150)
        ok("«Más» muestra Renombrar y Borrar", fila.query_selector(".ws-mas-m").is_visible() and "Borrar" in fila.inner_text())
        with pg.expect_download(timeout=5000) as d: fila.query_selector("[data-pj-ba]").click()
        ok("Descargar el análisis desde su fila (archivo individual)", d.value.suggested_filename.endswith(".json"), d.value.suggested_filename)
        with pg.expect_download(timeout=8000) as d2: pg.click("#wsRespBajar")
        ok("el respaldo completo es otro archivo, al pie", "respaldo" in d2.value.suggested_filename and d2.value.suggested_filename != d.value.suggested_filename, d2.value.suggested_filename)
        pg.click("#wsTabla tbody tr[data-tipo=va] [data-va-ab]"); pg.wait_for_timeout(800)
        ok("Abrir la valuación desde la tabla", pg.is_visible("#vaTrabajo") and "Amadeus" in pg.inner_text("#vaInfo"))
        # 7. Informes
        pg.evaluate("location.hash='#informes'"); pg.wait_for_timeout(900)
        ok("Informes: se elige Coyuntura o Personalizado", pg.is_visible("#infElegir") and pg.is_visible("#infCoyPdf") and not pg.is_visible("#ipTit"))
        cif = pg.inner_text("#infCifras") if pg.is_visible("#infCifras") else ""
        ok("Coyuntura: período y tres cifras principales, con el identificador al final", cif.count("%") >= 3 and "Identificador" in pg.inner_text("#infPub"), cif)
        pg.click("#infElegir [data-inf=per]"); pg.wait_for_timeout(300)
        ok("Personalizado a la vista al elegirlo", pg.is_visible("#ipTit") and not pg.is_visible("#infCoyPdf"))
        for v in ("ipc", "emaea"):
            o = pg.evaluate("v=>[...document.querySelectorAll('#ipSerie option')].some(o=>o.value===v)", v)
            if o: pg.select_option("#ipSerie", v); pg.click("#ipAdd"); pg.wait_for_timeout(200)
        L0 = pg.eval_on_selector_all("#ipLista li:not(.mute)", "l=>l.map(x=>x.textContent.split(' · ')[0])")
        if len(L0) >= 2:
            pg.click("#ipLista [data-bajar='0']"); pg.wait_for_timeout(200)
            L1 = pg.eval_on_selector_all("#ipLista li:not(.mute)", "l=>l.map(x=>x.textContent.split(' · ')[0])")
            ok("se reordenan las series del informe", L1[:2] == [L0[1], L0[0]], [L0, L1])
        else: ok("hay dos series para reordenar", False, L0)
        pg.fill("#ipTit", "Prueba etapa 4"); pg.click("#ipGuardar"); pg.wait_for_timeout(500)
        ok("después de guardar el informe se ofrece Abrir en Guardados", pg.is_visible("#ipMsg a.inf-abrir"), pg.inner_text("#ipMsg"))
        pg.click("#ipMsg a.inf-abrir"); pg.wait_for_timeout(800)
        ok("el informe guardado está en la tabla", "Prueba etapa 4" in pg.inner_text("#wsTabla"))
        # etapa 5 (v47): pendientes resueltos
        pg.set_viewport_size({"width": 1440, "height": 900})
        pg.evaluate("location.hash='#modelos/sim'"); pg.wait_for_timeout(1500)
        fila = pg.evaluate("[...document.querySelector('#mod-sim .ctl').children].filter(e=>e.getClientRects().length&&e.matches('label')).slice(0,4).map(e=>(e.querySelector('select,input')||{}).id)")
        ok("etapa 5 · Simulador: shock, magnitud, traspaso y regla de política en la primera fila", fila == ["siK", "siSz", "siTh", "siReg"], fila)
        pg.evaluate("APP.abrirModelo('pf',true)"); pg.wait_for_timeout(1200)
        # v51: en Simulación los supuestos van en una columna a la izquierda: los activos y la ventana, uno debajo del otro y alineados
        ys = pg.evaluate("['pfA1','pfA2','pfA3','pfVen'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [Math.round(r.left),Math.round(r.top)]})")
        ok("etapa 5 · Portafolio: los selectores de activos y la ventana juntos, en la columna de supuestos", len({x for x, _ in ys}) == 1 and all(ys[i][1] < ys[i + 1][1] for i in range(3)) and ys[3][1] - ys[0][1] < 400, ys)
        ok("etapa 5 · las notas de fuente de los parámetros calibrados van dentro de su control", pg.evaluate("[...document.querySelectorAll('#mod-pf .ctl > p.calib-fuente')].length") == 0 and pg.evaluate("document.querySelectorAll('#mod-pf .ctl label.lab-rng > .calib-fuente').length") >= 5)
        pg.evaluate("APP.analisisElegir('mod:apl')"); pg.wait_for_timeout(1000); pg.click("[data-abrir='series:phc']"); pg.wait_for_timeout(3000)
        vis = lambda: pg.evaluate("[...document.querySelectorAll('#econometria > .rev23-taskbar button')].filter(b=>/^3 · Registrar/.test(b.textContent.trim())).some(b=>!b.hidden&&b.getClientRects().length)")
        modo = pg.evaluate("APP.ecoModoCaptura()"); r1 = vis()
        otro = "mod:eph" if modo != "eph" else "mod:series"
        pg.evaluate("o=>APP.analisisElegir(o)", otro); pg.wait_for_timeout(900); r2 = vis()
        pg.evaluate("m=>APP.analisisElegir('mod:'+m)", modo); pg.wait_for_timeout(900); r3 = vis()
        ok("etapa 5 · «Registrar» se ofrece en el modo estimado, no en otro modo de la estimación de modelos, y vuelve al regresar", modo and r1 and not r2 and r3, (modo, r1, r2, r3))
        pg.evaluate("location.hash='#observatorio/cat/comparaciones'"); pg.wait_for_timeout(1500)
        e0 = len(errs)
        pg.evaluate("()=>{const m=document.getElementById('obsMes');if(!m)return;const o=new Option('x','1900-01');m.add(o);m.value='1900-01';m.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(300)
        ok("etapa 5 · un mes inexistente en Comparaciones frecuentes se informa en pantalla sin error", len(errs) == e0 and "no está disponible" in pg.inner_text("#obsResultado"), (errs[e0:], pg.inner_text("#obsResultado")[:120]))
        ok("sin errores de página", not errs, errs)
        b.close()
    srv.shutdown()
    n = sum(c for c, _ in R)
    print(f"{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
