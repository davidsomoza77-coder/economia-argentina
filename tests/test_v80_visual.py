"""v80 · auditoría visual y de uso de la versión 78 (V01 a V12).
  V01 Cointegración: el logaritmo se valida en la muestra que usa el método; un error retira todas las salidas anteriores.
  V02 Gráficos: al menos 150 px de trazado y la leyenda completa (los nueve simuladores de la auditoría y todos los de Simulación).
  V03 Datos: sin series, tres ejemplos en filas; al elegir uno, el gráfico y los nombres quedan a la vista con «Editar series».
  V04 Análisis: «Regresión con series» como método y el ejemplo junto al buscador de variables.
  V05 Empleo e ingresos: «Filtros» y «Aplicar» en una fila; trimestre y universo junto al dato; el detalle, desplegable.
  V06 Empresas: el ejemplo de presupuesto, primero en la primera visita.
  V07 Mis trabajos: sin trabajos, crear y recuperar, sin títulos ni accesos repetidos.
  V08 Informes: tres opciones en columnas iguales y la elección escrita.
  V09 Buscador: las coincidencias ocupan la fila; Ayuda abre con un índice por tareas.
  V10 Mercados: nombre 19 px, brecha en azul (celeste de noche), precio de venta rotulado, «Fuente y frecuencia» más pulsable.
  V11 Pestañas largas: «Ir a» y «Volver a los controles».
  V12 Informe de Coyuntura: tres conclusiones fechadas en la página 2 y fuentes agrupadas por tema.
Uso: python tests/test_v80_visual.py   (Node y Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver, subprocess, tempfile, shutil, json
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V80", "8773"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


MEDIR = """[...document.querySelectorAll('#modelos canvas')].filter(c=>c.offsetParent).map(c=>{const ch=Chart.getChart(c);if(!ch||!ch.chartArea||!ch.scales||!Object.keys(ch.scales).length)return null;
  const it=ch.legend&&ch.options.plugins.legend.display!==false?(ch.legend.legendItems||[]).length:0,hb=ch.legend&&ch.legend.legendHitBoxes?ch.legend.legendHitBoxes.length:0;
  return [c.id,Math.round(ch.chartArea.bottom-ch.chartArea.top),it,hb]}).filter(Boolean)"""


def navegador():
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith(("data:", "blob:")) else q.abort()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        errs = []

        def nueva(w, hh, oscuro=False):
            ctx = b.new_context(viewport={"width": w, "height": hh}, has_touch=w < 700, is_mobile=w < 700, color_scheme="dark" if oscuro else "light"); ctx.route("**/*", local)
            pg = ctx.new_page(); pg.set_default_timeout(60000); pg.on("pageerror", lambda e: errs.append(str(e))); return ctx, pg

        # ---- V01 (escritorio)
        ctx, pg = nueva(1300, 900); pg.goto(BASE + "#econometria/coi"); pg.wait_for_timeout(4500)
        st = lambda: pg.evaluate("""({rows:document.querySelectorAll('#cfInt tbody tr').length,msg:(document.querySelector('#cfConc .msg.warn')||{}).textContent||null,
            lab:APP.CH.cfC0?APP.CH.cfC0.data.datasets.map(d=>d.label):null,chart:!!Chart.getChart(document.getElementById('cfC0')),cap:!!ECO.comunActual('ecoCoi'),lb:document.getElementById('cfLB').textContent})""")
        limpio = st()
        # un cero antes de la muestra (como la historia empalmada del IPC) no impide estimar desde enero de 2018
        pg.evaluate("""(()=>{const d=document.getElementById('cfDesde');const o=[...d.options].find(o=>o.textContent.trim()==='ene 2018');d.value=o.value;
            const v=APP.SR.S.ipc.v,i=APP.SR.idx.indexOf(+o.value);window.__ipc0=v[i-3];v[i-3]=0;APP.coiFlujo.correr()})()"""); pg.wait_for_timeout(1200)
        fuera = st()
        pg.select_option("#cfCaso", "ccl"); pg.wait_for_timeout(1500); pg.select_option("#cfCaso", "guia"); pg.wait_for_timeout(1500)
        vuelta = st()
        ok("V01 · el caso guía se estima aunque la historia tenga un cero fuera de la muestra, y al volver de «Dólares financieros» las curvas son IPC y base monetaria",
           limpio["rows"] == 2 and fuera["rows"] == 2 and not fuera["msg"] and vuelta["rows"] == 2 and vuelta["lab"] and "IPC" in vuelta["lab"][0] and "Base monetaria" in vuelta["lab"][1], (limpio, fuera, vuelta))
        pg.evaluate("""(()=>{const d=document.getElementById('cfDesde'),v=APP.SR.S.ipc.v,i=APP.SR.idx.indexOf(+d.value);window.__ipc1=v[i+30];v[i+30]=0;APP.coiFlujo.correr()})()"""); pg.wait_for_timeout(1200)
        mal = st()
        ok("V01 · un cero dentro de la muestra se informa con la serie y la fecha, y desaparecen gráfico, tablas, notas y la captura para Guardar y descargas",
           mal["rows"] == 0 and mal["msg"] and "IPC nivel general" in mal["msg"] and "2020" in mal["msg"] and not mal["chart"] and not mal["cap"] and not mal["lb"], mal)
        pg.evaluate("""(()=>{const d=document.getElementById('cfDesde'),v=APP.SR.S.ipc.v,i=APP.SR.idx.indexOf(+d.value);v[i+30]=window.__ipc1;v[i-3]=window.__ipc0;APP.coiFlujo.correr()})()"""); pg.wait_for_timeout(1500)
        ok("V01 · al corregir el dato vuelve el resultado completo", st()["rows"] == 2 and st()["chart"], st())
        ctx.close()

        # ---- V02 (390 px): todos los gráficos de Simulación, con leyenda completa y trazado útil
        ctx, pg = nueva(390, 844); pg.goto(BASE + "#modelos/sim"); pg.wait_for_timeout(4000)
        vs = pg.evaluate("[...new Set([...document.querySelectorAll('#modSub [data-v], #simBibLista [data-v]')].map(b=>b.dataset.v))]")
        vs = ["sim", "deu", "tph"] + [v for v in vs if v not in ("sim", "deu", "tph", "biblioteca")]
        malos, n, auditados = [], 0, {}
        for v in vs:
            pg.evaluate(f"location.hash='#modelos/{v}'"); pg.wait_for_timeout(1200)
            for c in pg.evaluate(MEDIR):
                n += 1
                if c[0] in ("si1", "oaDia", "mjC2", "ricC2", "hoC1", "feC1", "esC1", "esC2", "meC1"): auditados[c[0]] = c[1]
                if c[1] < 150 or c[3] < c[2]: malos.append([v] + c)
        ok(f"V02 · {n} gráficos de Simulación a 390 px: todos con 150 px o más de trazado y la leyenda completa", n > 40 and not malos, malos)
        ok("V02 · los nueve gráficos señalados por la auditoría (si1, oaDia, mjC2, ricC2, hoC1, feC1, esC1, esC2, meC1) pasan de 64–91 px a 150 o más",
           len(auditados) == 9 and min(auditados.values()) >= 150, auditados)
        ctx.close()
        ctx, pg = nueva(1440, 900); pg.goto(BASE + "#modelos/sim"); pg.wait_for_timeout(3500)
        alto = pg.evaluate("""[...document.querySelectorAll('#modelos canvas')].filter(c=>c.offsetParent&&Chart.getChart(c)&&Chart.getChart(c).chartArea).map(c=>{const ch=Chart.getChart(c);return [c.id,c.parentElement.style.height,Math.round(ch.chartArea.bottom-ch.chartArea.top)]})""")
        ok("V02 · en escritorio el recuadro crece solo lo necesario: sin cambio cuando sobra lugar y hasta unos 150 px de trazado cuando falta",
           alto and any(a[1] == "" for a in alto) and all(a[1] == "" or 150 <= a[2] <= 158 for a in alto), alto)
        ctx.close()

        # ---- V03, V04, V05, V06, V07, V09 y V11 (390 px)
        ctx, pg = nueva(390, 844); pg.goto(BASE + "#observatorio/cat"); pg.wait_for_timeout(4000)
        d = pg.evaluate("({ej:[...document.querySelectorAll('#xpPrimeros .xp-ej')].map(b=>Math.round(b.getBoundingClientRect().bottom)),comp:document.getElementById('xpSel').closest('.card').hidden,link:(document.querySelector('#xpPrimeros a[href=\"#observatorio/cat/comparaciones\"]')||{}).textContent})")
        ok("V03 · sin series, las tres comparaciones de ejemplo entran en la primera pantalla y los controles del comparador esperan a que haya una serie",
           len(d["ej"]) == 3 and max(d["ej"]) <= 844 and d["comp"] and d["link"] and "comparaciones frecuentes" in d["link"], d)
        pg.click("#xpPrimeros .xp-ej >> nth=0"); pg.wait_for_timeout(1500)
        d = pg.evaluate("({foco:document.activeElement.id,nom:document.getElementById('xpNombres').textContent,cv:Math.round(document.getElementById('xpChart').getBoundingClientRect().top),ed:!document.getElementById('xpEditar').hidden,tr:APP.xpEstado().series.map(s=>s.tr)})")
        ok("V03 · al elegir «Inflación y dólar» el foco va al título, se ven los nombres de las series y el gráfico empieza sin desplazar, con «Editar series»",
           d["foco"] == "xpTitulo" and "IPC" in d["nom"] and d["cv"] < 700 and d["ed"] and d["tr"] == ["vi", "vi"], d)
        pg.click("#xpEditar"); pg.wait_for_timeout(300)
        ok("V03 · «Editar series» despliega los controles con las transformaciones del ejemplo", pg.evaluate("getComputedStyle(document.getElementById('xpSel')).display!=='none'&&document.getElementById('xpEditar').hidden"))
        pg.evaluate("location.hash='#econometria/mod'"); pg.wait_for_timeout(2500)
        a = pg.evaluate("({m:document.getElementById('ecoMet').selectedOptions[0].textContent,n:document.getElementById('ecoMetN').textContent,ej:(()=>{const b=document.querySelector('#cmEjemplo:not([hidden]) [data-cm-ejemplo]');return b?Math.round(b.getBoundingClientRect().top+scrollY):null})()})")
        ok("V04 · el método se lee entero («Regresión con series») y el ejemplo queda junto al buscador, en la primera pantalla", a["m"] == "Regresión con series" and not a["n"] and a["ej"] and a["ej"] < 844, a)
        pg.click("#cmEjemplo [data-cm-ejemplo]"); pg.wait_for_timeout(2500)
        ok("V04 · el ejemplo estima el MCO y lleva al resultado", pg.evaluate("(()=>{const r=document.getElementById('cmRes');return !r.hidden&&/MCO/.test(r.textContent)&&document.getElementById('cmEjemplo').hidden})()"))
        pg.evaluate("location.hash='#microdatos'"); pg.wait_for_timeout(5000)
        e = pg.evaluate("""(()=>{const a=document.querySelector('#mdEv .ctl-aplicar'),f=document.querySelector('#mdEv .ctl-mas'),ra=a.getBoundingClientRect(),rf=f.getBoundingClientRect(),c=document.getElementById('mdCtx'),cab=document.getElementById('evCab');
          return {fila:Math.abs(ra.top-rf.top)<4,prin:c.querySelector('.ctx-prin').textContent,det:!!c.querySelector('details.ctx-det'),detTxt:c.querySelector('details.ctx-det').textContent,cab:cab&&cab.innerText,cabY:cab?Math.round(cab.getBoundingClientRect().bottom):9999}})()""")
        ok("V05 · «Filtros» y «Aplicar» en la misma fila; trimestre y universo geográfico a la vista, con el aviso de que no es todo el país",
           e["fila"] and "Trimestre" in e["prin"] and "31 aglomerados" in e["prin"] and "no representan todo el país" in e["prin"], e)
        ok("V05 · universo, cobertura, ponderador y fuente en un desplegable, y el dato con su universo y trimestre en la primera pantalla",
           e["det"] and "Ponderador" in e["detTxt"] and "Fuente" in e["detTxt"] and e["cab"] and "%" in e["cab"] and "aglomerados" in e["cab"] and e["cabY"] <= 844, e)
        pg.click("#mdEv .ctl-mas"); pg.wait_for_timeout(200); pg.select_option("#evR", "44"); pg.click("#mdEv .ctl-aplicar"); pg.wait_for_timeout(3000)
        ok("V05 · al aplicar otro filtro, el rótulo del dato cambia con él", "Patagonia" in pg.evaluate("document.getElementById('evCab').innerText"), pg.evaluate("document.getElementById('evCab').innerText"))
        pg.evaluate("location.hash='#empresas'"); pg.wait_for_timeout(2500)
        t = pg.evaluate("(()=>{const c=[...document.querySelectorAll('#emInicio > .tiles > .card')].filter(x=>!x.hidden);return {orden:c.map(x=>x.querySelector('h3').textContent.trim()),y:Math.round(document.getElementById('emEj').getBoundingClientRect().bottom+scrollY)}})()")
        ok("V06 · en la primera visita el ejemplo de presupuesto va primero y se abre desde la primera pantalla", t["orden"][:3] == ["Probar con un ejemplo", "Crear", "Importar"] and t["y"] <= 844, t)
        pg.click("#emNuevo"); pg.wait_for_timeout(2500); pg.evaluate("location.hash='#empresas/presupuesto'"); pg.wait_for_timeout(300)
        pg.evaluate("(()=>{const b=document.getElementById('emVolver');if(b)b.click()})()"); pg.wait_for_timeout(1200)
        t2 = pg.evaluate("(()=>{const c=[...document.querySelectorAll('#emInicio > .tiles > .card')].filter(x=>!x.hidden);return c.map(x=>x.querySelector('h3').textContent.trim())})()")
        ok("V06 · con un presupuesto guardado, «Continuar» encabeza y el ejemplo pasa al final", t2 and t2[0] == "Continuar" and t2[-1] == "Probar con un ejemplo", t2)
        ctx.close()
        ctx, pg = nueva(390, 844); pg.goto(BASE + "#proyectos"); pg.wait_for_timeout(3500)
        w = pg.evaluate("""(()=>{const p=document.getElementById('proyectos'),vis=s=>[...p.querySelectorAll(s)].filter(x=>x.offsetParent);
          return {h2:p.querySelector('.head h2').textContent,tit:vis('.ws-tit').length,nuevo:vis('.ws-nuevo, .ws-links').length,crear:vis('.ws-vacio a.ws-fila').map(a=>a.getAttribute('href')),imp:vis('.ws-vacio [data-ws-imp], .ws-vacio [data-ws-resp]').length,
            pieImp:vis('.ws-donde .prevbar label, #wsRespBajar').length,local:/navegador/.test(p.textContent)}})()""")
        ok("V07 · sin trabajos: un título, «Crear un trabajo» con un destino por fila y «Recuperar» con importar y restaurar, sin repetir accesos",
           w["h2"] == "Todavía no guardaste trabajos" and w["tit"] == 0 and w["nuevo"] == 0 and w["crear"] == ["#econometria", "#empresas", "#informes"] and w["imp"] == 2 and w["pieImp"] == 0 and w["local"], w)
        pg.click("button[aria-label='Buscar en toda la plataforma']"); pg.wait_for_timeout(400); pg.keyboard.type("inflación"); pg.wait_for_timeout(900)
        g = pg.evaluate("(()=>{const l=document.getElementById('gqRes'),f=document.querySelector('.gqfila');const a=l.getBoundingClientRect(),b=f.getBoundingClientRect();return [Math.round(a.width),Math.round(b.width),Math.round(a.bottom)]})()")
        ok("V09 · en celular, la lista de coincidencias ocupa todo el ancho de la fila y no pasa el alto de la pantalla", abs(g[0] - g[1]) <= 2 and g[2] <= 844, g)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        pg.evaluate("location.hash='#ayuda'"); pg.wait_for_timeout(2000)
        ay = pg.evaluate("(()=>{const n=document.getElementById('ayTareas');return n?{n:n.querySelectorAll('.ay-tarea').length,antes:!!(n.compareDocumentPosition(document.getElementById('ayudaCont'))&Node.DOCUMENT_POSITION_FOLLOWING)}:null})()")
        pg.click("#ayTareas .ay-tarea >> nth=5"); pg.wait_for_timeout(300)
        ok("V09 · Metodología y ayuda abre con un índice de seis tareas, antes de las guías; «Buscar un término» lleva al Glosario", ay and ay["n"] == 6 and ay["antes"] and pg.evaluate("document.activeElement.textContent.trim()") == "Glosario", ay)
        for hsh, nom in (("#observatorio/act", "Actividad"), ("#finanzas/rf", "Renta fija")):
            pg.evaluate(f"location.hash='{hsh}'"); pg.wait_for_timeout(4000)
            i = pg.evaluate("({n:document.querySelectorAll('#irA option').length-1,v:document.querySelectorAll('.ir-volver').length})")
            pg.select_option("#irA select", index=i["n"]); pg.wait_for_timeout(300); y1 = pg.evaluate("scrollY")
            pg.click(".ir-volver button >> nth=-1"); pg.wait_for_timeout(300)
            ok(f"V11 · {nom}: «Ir a» con {i['n']} bloques lleva al último y «Volver a los controles» regresa arriba con el foco en el selector",
               i["n"] >= 5 and i["v"] >= 2 and y1 > 3000 and pg.evaluate("scrollY") < 600 and pg.evaluate("document.activeElement.tagName") == "SELECT", (i, y1))
        pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(2500)
        ok("V11 · el Resumen de Panorama conserva arriba el titular y las fichas (sin «Ir a»)", not pg.evaluate("!!document.getElementById('irA')"))
        ctx.close()

        # ---- V08 y V10 (escritorio y noche)
        ctx, pg = nueva(1440, 900); pg.goto(BASE + "#informes"); pg.wait_for_timeout(3500)
        inf = pg.evaluate("""(()=>{const b=[...document.querySelectorAll('#infElegir button')],r=b.map(x=>x.getBoundingClientRect());
          return {n:b.length,fila:r.every(x=>Math.abs(x.top-r[0].top)<2),anchos:r.map(x=>Math.round(x.width)),marca:getComputedStyle(b[0],'::after').content,otra:getComputedStyle(b[1],'::after').content,
            tb:(()=>{const t=document.querySelector('#obsInf > .rev23-taskbar');return t?!!(document.getElementById('infElegir').compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING):null})()}})()""")
        ok("V08 · tres opciones en una fila con el mismo ancho, la elegida dice «Elegido ✓» y «Vista previa» y «Resultados guardados» quedan debajo",
           inf["n"] == 3 and inf["fila"] and max(inf["anchos"]) - min(inf["anchos"]) <= 2 and "Elegido" in inf["marca"] and "Elegir" in inf["otra"] and inf["tb"], inf)
        pg.evaluate("location.hash='#finanzas/cot'"); pg.wait_for_timeout(3000)
        m = pg.evaluate("""(()=>{const t=document.querySelector('#dvTiles .tile'),l=getComputedStyle(t.querySelector('.l')),li=getComputedStyle(t.querySelector('ul.t-lista li')),br=document.querySelector('#dvTiles .t-brecha');
          return {l:[l.fontSize,l.fontWeight],li:li.fontSize,br:br?getComputedStyle(br).color:null,venta:!!t.querySelector('.v .v-tipo')}})()""")
        ok("V10 · nombre en 19 px y peso 650, detalle en 15 px, brecha en azul #075B83 y el precio rotulado como de venta",
           m["l"] == ["19px", "650"] and m["li"] == "15px" and m["br"] == "rgb(7, 91, 131)" and m["venta"], m)
        pg.evaluate("location.hash='#finanzas/rf'"); pg.wait_for_timeout(3500)
        s = pg.evaluate("Math.round(document.querySelector('#ycTiles .tile .pie details > summary').getBoundingClientRect().height)")
        ok("V10 · «Fuente y frecuencia» tiene una zona pulsable más alta que los 18 px medidos (con la misma letra)", s >= 30, s)
        ctx.close()
        ctx, pg = nueva(1366, 768, oscuro=True); pg.goto(BASE + "#finanzas/cot"); pg.wait_for_timeout(1500)
        pg.evaluate("document.documentElement.dataset.theme='dark'"); pg.wait_for_timeout(600)
        c = pg.evaluate("(()=>{const br=document.querySelector('#dvTiles .t-brecha');return br?getComputedStyle(br).color:null})()")
        ok("V10 · de noche la brecha va en celeste #93D6FF", c == "rgb(147, 214, 255)", c)
        pg.evaluate("location.hash='#modelos/sim'"); pg.wait_for_timeout(2500)
        al = pg.evaluate("(()=>{const c=document.getElementById('si1');return c.getAttribute('aria-label')||''})()")
        ok("UX12 · la descripción del gráfico dice qué muestra (último dato de cada serie), no solo sus series", "Último dato" in al, al[:300])
        ctx.close()
        ok("sin errores de JavaScript en el recorrido", not errs, errs[:3])
        b.close()
    srv.shutdown()


NODE = r"""
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = process.argv[1], OUT = process.argv[2];
const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Map, Set, isFinite, isNaN, parseFloat, parseInt, TextEncoder, Intl, BigInt, DataView, ArrayBuffer, Uint8Array };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
"""


def pdf():
    """V12: se arma el informe de Coyuntura con el mismo camino que test_informes.py y se leen las páginas con pdftotext."""
    tmp = tempfile.mkdtemp(prefix="ecoarg_v80_")
    try:
        src = open(os.path.join(ROOT, "tests", "test_informes.py"), encoding="utf-8").read()
        cut = src.index('print("112/126')
        ns = {"__file__": os.path.join(ROOT, "tests", "test_informes.py"), "__name__": "v80"}
        exec(compile(src[:cut].replace("tmp = tempfile.mkdtemp(prefix=\"ecoarg_inf_\")", f"tmp = {tmp!r}"), "test_informes_prefijo", "exec"), ns)
        d, m = ns["generar"]("coyuntura")
        pdff = os.path.join(d, "informe.pdf")
        txt = lambda a, b=None: subprocess.run(["pdftotext", "-layout", "-f", str(a), "-l", str(b or a), pdff, "-"], capture_output=True, text=True).stdout
        p2 = txt(2)
        vin = [l.strip() for l in p2.splitlines() if l.strip().startswith(("Inflación mensual:", "Actividad", "PIB real", "Desocupación ("))]
        ok("V12 · la página 2 abre con tres conclusiones fechadas (inflación, actividad y desocupación) y los ocho indicadores; el detalle por tema va en la siguiente",
           "Resumen ejecutivo" in p2 and len(vin) >= 3 and all("2026" in l for l in vin) and "Resumen por tema" not in p2 and "Resumen por tema" in txt(3), vin)
        todo = txt(1, 99)
        i = todo.find("Fuentes originales"); j = todo.find("Linaje de los indicadores")
        bloque = todo[i:j] if i >= 0 and j > i else ""
        temas = [s["titulo"] for s in m["secciones"]]
        ok("V12 · las fuentes se agrupan por tema del informe", bloque and sum(1 for t in temas if t in bloque) >= 4, [t for t in temas if t in bloque])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    pdf()
    navegador()
    n = sum(1 for c, _ in R if c)
    print(f"\n{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
