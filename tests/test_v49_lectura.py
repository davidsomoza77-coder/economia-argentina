"""v49 · lectura más liviana: descripciones breves con «Más detalles», resaltado de series en los gráficos con 5 curvas o más,
tarjetas de gráficos sin el PNG repetido y sello chico en los gráficos chicos. Comprueba que nada de esto cambia textos ni datos:
el texto completo sigue en la página (solo se pliega) y el resaltado solo cambia el trazo.
Uso: python tests/test_v49_lectura.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V49", "8796"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:300]), flush=True)


VISTAS = ["observatorio/act", "observatorio/fm", "observatorio/mon", "observatorio/prov", "finanzas/cur", "finanzas/rf", "finanzas/acc", "finanzas/est",
          "microdatos/pob", "econometria/coi", "econometria/did", "modelos/sim", "modelos/deu", "modelos/tph", "modelos/pf", "modelos/dd", "modelos/st",
          "modelos/tri", "empresas"]
BREVES = """[...document.querySelectorAll('main section.on .breve, footer .breve')].filter(b=>b.offsetParent).map(b=>{const o=b.$obj,lh=parseFloat(getComputedStyle(b).lineHeight);
  return {k:b.querySelector('.breve-txt').textContent, lin:Math.round(b.getBoundingClientRect().height/lh), oculto:!!o&&!o.offsetParent, largo:o?o.textContent.trim().length:0, corto:b.querySelector('.breve-txt').textContent.length}})"""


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
        pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(3000)
        # 1. descripciones breves
        vistas = {}; ocultas = set()   # v51: la presentación de Panorama la reemplaza el titular; su breve sigue armada
        for v in VISTAS:
            pg.evaluate(f"location.hash='#{v}'"); pg.wait_for_timeout(1500 if v != "econometria/did" else 3000)
            pg.evaluate("document.querySelectorAll('.modulo-pie').forEach(d=>d.open=true)"); pg.wait_for_timeout(150)   # v51: la presentación del módulo va en la franja al pie
            for x in pg.evaluate(BREVES): vistas.setdefault(x["k"], x)
            for k in pg.evaluate("[...document.querySelectorAll('#observatorio > .head .breve-txt')].map(b=>b.textContent)"): ocultas.add(k)
        n_reglas = pg.evaluate("ECO_BREVES.BREVES.length")
        ok(f"se arman las {n_reglas} descripciones breves acordadas", len(set(vistas) | ocultas) == n_reglas, (len(vistas), len(ocultas), n_reglas))
        ok("cada descripción breve ocupa hasta dos líneas en escritorio", all(x["lin"] <= 2 for x in vistas.values()), [(x["k"][:40], x["lin"]) for x in vistas.values() if x["lin"] > 2])
        ok("el texto completo sigue en la página, plegado, y es más largo que la breve", all(x["oculto"] and x["largo"] > x["corto"] for x in vistas.values()),
           [x["k"][:40] for x in vistas.values() if not (x["oculto"] and x["largo"] > x["corto"])])
        pg.evaluate("location.hash='#observatorio/fm'"); pg.wait_for_timeout(1500)
        t0 = pg.evaluate("document.getElementById('fmN6').textContent")
        pg.locator("#fmN6").evaluate("e=>e.$breve.querySelector('.mas-det').click()"); pg.wait_for_timeout(200)
        ab = pg.evaluate("(()=>{const e=document.getElementById('fmN6'),m=e.nextElementSibling;return [!!e.offsetParent,!e.$breve.offsetParent,m&&m.classList.contains('menos-det'),document.activeElement===m]})()")
        ok("«Más detalles» muestra el texto completo, oculta la breve y deja el foco en «Menos detalles»", ab == [True, True, True, True], ab)
        pg.evaluate("document.querySelector('#fmN6 + .menos-det').click()"); pg.wait_for_timeout(200)
        ce = pg.evaluate("(()=>{const e=document.getElementById('fmN6');return [!e.offsetParent,!!e.$breve.offsetParent,!document.querySelector('#fmN6 + .menos-det'),e.textContent]})()")
        ok("«Menos detalles» vuelve a la breve y el texto original queda intacto", ce[:3] == [True, True, True] and ce[3] == t0, ce[:3])
        pg.evaluate("location.hash='#microdatos/pob'"); pg.wait_for_timeout(1500)
        ok("las interpretaciones de resultados no se pliegan (solo el método)", pg.evaluate("[...document.querySelectorAll('#microdatos .det-plegado')].every(e=>/^El cálculo replica|^Mercado laboral|^Los montos se fijan/.test(e.textContent.trim()))"))
        # 2. resaltado de series
        pg.evaluate("location.hash='#observatorio/prov'"); pg.wait_for_timeout(2000)
        d0 = pg.evaluate("JSON.stringify(APP.CH.pvC2.data.datasets.map(d=>d.data))")
        e0 = pg.evaluate("APP.CH.pvC2.data.datasets.filter(d=>d.$on).map(d=>d.label)")
        ok("con 5 curvas o más se resaltan la primera y la del total", e0 == ["CABA", "Total"], e0)
        pg.evaluate("document.getElementById('pvC2').scrollIntoView({block:'center'})"); pg.wait_for_timeout(300)
        box = pg.query_selector("#pvC2").bounding_box()
        hb = pg.evaluate("(()=>{const l=APP.CH.pvC2.legend,i=l.legendItems.findIndex(x=>x.text==='Neuquén');return l.legendHitBoxes[i]})()")
        pg.mouse.click(box["x"] + hb["left"] + hb["width"] / 2, box["y"] + hb["top"] + hb["height"] / 2); pg.mouse.move(box["x"] + 5, box["y"] + box["height"] - 5); pg.wait_for_timeout(300)
        e1 = pg.evaluate("[APP.CH.pvC2.data.datasets.filter(d=>d.$on).map(d=>d.label), APP.CH.pvC2.isDatasetVisible(4), JSON.stringify(APP.CH.pvC2.data.datasets.map(d=>d.data))]")
        ok("un clic en la leyenda suma la serie al resaltado, sin ocultarla ni cambiar los datos", e1[0] == ["CABA", "Neuquén", "Total"] and e1[1] and e1[2] == d0, e1[:2])
        ok("las series apagadas quedan en gris fino", pg.evaluate(f"APP.CH.pvC2.data.datasets.filter(d=>!d.$on).every(d=>d.borderColor===ECO_GRAF.GRIS&&d.borderWidth<1.5)"))
        # 2 bis. excepción acordada: los gráficos de variantes de Simulación muestran todas las series en color
        pg.evaluate("location.hash='#modelos/sim'"); pg.wait_for_timeout(2500)
        sv = pg.evaluate("(()=>{const c=APP.CH.si1;return [c.data.datasets.length, c.data.datasets.filter(d=>d.$orig).length, c.data.datasets.some(d=>d.borderColor===ECO_GRAF.GRIS)]})()")
        ok("en Simulación las variantes del modelo se ven todas en color (sin resaltado)", sv[0] >= 5 and sv[1] == 0 and not sv[2], sv)
        # 2 ter. carry: entrando directo a la pestaña se dibujan sus tres gráficos con todo el período
        pg.goto(BASE + "#finanzas/est"); pg.wait_for_timeout(3500)
        ca = pg.evaluate("[['caC1','caC2','caC3'].every(k=>!!Chart.getChart(document.getElementById(k))), +document.getElementById('caTo').value > +document.getElementById('caFrom').value + 24, /Pocos meses/.test(document.getElementById('caTiles').textContent)]")
        ok("el carry arranca con todo el período y dibuja sus tres gráficos (antes quedaban vacíos)", ca == [True, True, False], ca)
        pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(1500)
        sp = pg.evaluate("(()=>{const l=document.querySelector('main section.on .spark .linea');return l?getComputedStyle(l).stroke:null})()")
        ok("las líneas chicas de las tarjetas usan el petróleo del catálogo", sp == "rgb(0, 88, 114)", sp)
        # 2 quater. los gráficos del informe en PDF y en Excel usan la paleta y la grilla del catálogo
        inf = pg.evaluate("""(async()=>{const m=await ECO.armarInforme(ECO.ESPEC_COYUNTURA, APP.informeCtx());const pdf=new TextDecoder('latin1').decode(ECO.pdfInforme(m));
          const x=ECO.xlsxInforme(m);let s='';for(let i=0;i<x.length;i+=65536)s+=String.fromCharCode.apply(null,x.subarray(i,i+65536));
          return [/0(\\.0+)? 0\\.3[45]\\d* 0\\.4[45]\\d* RG/.test(pdf), /0\\.09 0\\.31 0\\.55/.test(pdf), /\\[0\\.8 1\\.6\\] 0 d/.test(pdf), x.length>1000]})()""")
        ok("el PDF del informe dibuja sus gráficos con la paleta y la grilla punteada del catálogo", inf[0] and not inf[1] and inf[2] and inf[3], inf)
        # 3. tarjetas: sin el PNG repetido; el Explorador conserva su PNG compuesto
        ok("Cotización histórica e Historia de una acción ya no repiten el PNG del ícono del gráfico", pg.evaluate("!document.getElementById('dvPng')&&!document.getElementById('acPng')"))
        ok("el Explorador conserva su PNG que une todos los paneles", pg.evaluate("!!document.getElementById('xpPng')"))
        ok("sin errores de página", not errs, errs)
        b.close()
    srv.shutdown()
    n = sum(c for c, _ in R)
    print(f"{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
