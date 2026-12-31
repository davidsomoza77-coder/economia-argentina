"""v65 · arquitectura por módulo, Análisis: el código del módulo vive en analisis.js y las listas ocultas se llenan después.
Comprueba que los archivos que eran solo de Análisis ya no están ni se cargan; que ningún otro archivo vuelve a definir piezas de
Análisis; que las 17 partes corren una vez y en el orden de siempre; que masivo_ui.js quedó repartido entre el catálogo ampliado
(datos.js) y el modelo con cualquier serie (analisis.js) y APP.masivo sigue igual; que las siete listas ocultas abren livianas y
quedan completas después de cargar, iguales a las de antes (cantidad, orden y la casilla marcada por la especificación inicial);
que llenado_diferido.js se comporta como una lista completa (valores admitidos y no admitidos, casillas marcadas en su lugar,
consultas que la completan, opciones agregadas por otro código); que un trabajo guardado incluye todas las casillas; y que cada
método de Análisis abre sin errores.
Uso: python tests/test_v65_analisis.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V65", "8785"))
R = []
ORDEN = ["series", "metodos", "nowcast", "ejerciciosGuiados", "laboratorio", "cointegracion", "regresores", "arima", "flujo", "cualquierSerie", "panel",
         "didCortes", "didEscalonado", "modo", "constructor", "constructorEph", "barra", "registrar"]
VIEJOS = ["app9.js", "app10.js", "econometria_flujo.js", "econometria_modo.js", "constructor.js", "constructor_eph.js",
          "did_cortes_ui.js", "did_escalonado_ui.js", "panel_universal_ui.js", "masivo_ui.js"]
OCULTAS = ["tsY", "tsX", "vV1", "vV2", "vV3", "vV4", "fS"]
# prueba de llenado_diferido.js con listas propias, sin depender de los datos
UNIDAD = r"""(()=>{const L=ECO_LLENADO,out={},mk=(t,h)=>{const e=document.createElement(t);e.id='prueba'+Math.random().toString(36).slice(2);document.body.append(e);return e};
 const s=mk('select'),full='<option value="">Ninguna</option><optgroup label="g"><option value="a">A</option><option value="b">B</option><option value="c">C</option></optgroup>';
 L.seleccion(s,full,{inicial:'<option value="">Ninguna</option>',admite:k=>['a','b','c'].includes(k),texto:k=>k.toUpperCase()});
 out.liviana=s.options.length===1; s.value='b'; out.admitido=s.value==='b'&&s.options.length===2&&s.selectedOptions[0].text==='B';
 s.value='z'; out.rechazado=s.value===''; s.value='c';
 const x=document.createElement('option');x.value='otro';x.text='Otro';s.add(x);
 const q=s.querySelector('option[value="a"]'); out.consultaCompleta=!!q&&!L.pendientes().includes(s.id)&&s.options.length===5&&s.value==='c'&&!!s.querySelector('option[value="otro"]');
 const c=mk('div'),orden=['k1','k2','k3','k4','k5'],et=orden.map(k=>`<label><input type="checkbox" value="${k}">${k}</label>`);
 L.casillas(c,et.join(''),{orden,etiquetas:et}); L.marcar(c,['k4','k2','zz']);
 out.marcadasLivianas=c.children.length===2&&[...c.querySelectorAll('input:checked')].map(i=>i.value).join()==='k2,k4'&&L.pendientes().includes(c.id);
 L.completar(c); out.casillasCompletas=[...c.querySelectorAll('input')].map(i=>i.value).join()==='k1,k2,k3,k4,k5'&&[...c.querySelectorAll('input:checked')].map(i=>i.value).join()==='k2,k4';
 L.marcar(c,['k1']); out.marcarCompleta=[...c.querySelectorAll('input:checked')].map(i=>i.value).join()==='k1';
 return out})()"""


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:600]), flush=True)


def main():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    viejos = [f for f in VIEJOS if os.path.exists(os.path.join(ROOT, f)) or f'src="{f}"' in html]
    ok("los archivos que eran solo de Análisis ya no están ni se cargan", not viejos, viejos)
    pos = lambda f: html.find(f'src="{f}"')
    ok("index.html carga llenado_diferido.js y analisis.js antes de app.js", 0 <= pos("llenado_diferido.js") < pos("analisis.js") < pos("app.js"))
    otros = []
    for f in sorted(os.listdir(ROOT)):
        if not f.endswith(".js") or f in ("analisis.js", "datos.js"): continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if re.search(r"function (tsRun|varRun|mcRun|ivRun|nwRun|arRun|ciRun|pintarRegs)\b|A\.masivo\s*=|A\.constructor\s*=|A\.didCortes\s*=|A\.panelUniversal\s*=", t): otros.append(f)
    ok("ningún otro archivo vuelve a definir piezas de Análisis", not otros, otros)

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
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); ctx.route("**/*", local)
        ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{window.__dcl=ECO_LLENADO.pendientes();window.__dclN=['tsY','vV1'].map(id=>document.getElementById(id).options.length)})")
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#inicio"); pg.wait_for_timeout(3500)
        r = pg.evaluate("[ECO_ANALISIS.corridas(), ECO_ANALISIS.partes()]")
        ok("las partes de Análisis corren una vez y en el orden de siempre", r[0] == ORDEN and sorted(r[1]) == sorted(ORDEN), r)
        r = pg.evaluate("(()=>{const m=APP.masivo||{};return [Object.keys(m).sort().join(), typeof m.originalNativo, typeof m.preparar, !!document.querySelector('#ecoTs #masivoMco'), ECO_DATOS.corridas().includes('catalogoAmpliado')]})()")
        ok("masivo_ui.js quedó repartido: catálogo en Datos, modelo con cualquier serie en Análisis, APP.masivo igual que antes",
           r[0] == "abrir,api,buscar,detalle,modelo,originalNativo,preparar" and r[1] == r[2] == "function" and r[3] and r[4], r)
        r = pg.evaluate("[window.__dcl, window.__dclN]")
        ok("las siete listas ocultas abren livianas", set(OCULTAS) <= set(r[0]) and max(r[1]) <= 2, r)   # v66: Panorama suma obsA y obsB
        r = pg.evaluate("""(()=>{const A=APP,c=id=>document.getElementById(id).querySelectorAll(id==='tsX'?'input':'option').length,
          orden=[...new Set(A.TSALL.concat(Object.keys(A.SR.S)))];
          return {pend:ECO_LLENADO.pendientes(), tsY:[c('tsY'),A.TSV.length+A.TSL.length], tsX:[c('tsX'),orden.length], vV1:[c('vV1'),A.TSV.length], vV3:[c('vV3'),A.TSV.length+1], fS:[c('fS'),A.TSV.length],
            ordenX:[...document.querySelectorAll('#tsX input')].map(i=>i.value).join()===orden.join(),
            marcadas:[...document.querySelectorAll('#tsX input:checked')].map(i=>i.value), valores:['tsY','vV1','vV2','vV3','vV4','fS'].map(id=>document.getElementById(id).value)}})()""")
        ok("después de cargar quedan completas, con las mismas opciones y casillas en el mismo orden",
           not r["pend"] and all(r[k][0] == r[k][1] for k in ("tsY", "tsX", "vV1", "vV3", "fS")) and r["ordenX"], r)
        ok("la especificación inicial queda igual: regresor marcado y series elegidas", r["marcadas"] == ["dep"] and r["valores"] == ["infm", "dep", "infm", "emaem", "", "infm"], [r["marcadas"], r["valores"]])
        r = pg.evaluate(UNIDAD)
        ok("llenado_diferido.js se comporta como la lista completa", all(r.values()), r)
        pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(800)
        r = pg.evaluate("(()=>{const s=APP.pjSnapshot?APP.pjSnapshot('prueba'):null;return s?[Object.keys(s.ctl).filter(k=>k.startsWith('tsX::')).length, document.querySelectorAll('#tsX input').length]:null})()")
        ok("un trabajo guardado incluye todas las casillas de regresores", r and r[0] == r[1] and r[0] > 100, r)

        # cada método abre sin errores, en una página nueva (con las listas todavía livianas si se entra enseguida)
        pg2 = ctx.new_page(); pg2.on("pageerror", lambda e: errs.append(str(e)))
        pg2.goto(BASE + "#econometria"); pg2.wait_for_timeout(1200)
        malos = []
        for v in pg2.evaluate("[...document.querySelectorAll('#ecoMenu option')].map(o=>o.value).filter(Boolean)"):
            n = len(errs)
            pg2.select_option("#ecoMenu", v); pg2.wait_for_timeout(700)
            vis = pg2.evaluate(f"(()=>{{const id=APP.ECOB['{v}'],e=id&&document.getElementById(id);return !!e&&!e.hidden}})()")
            if not vis or len(errs) > n: malos.append((v, vis, errs[n:][:1]))
        ok("cada método de Análisis abre sin errores", not malos, malos)
        pg3 = ctx.new_page(); pg3.on("pageerror", lambda e: errs.append(str(e)))
        pg3.goto(BASE + "#econometria/ts"); pg3.wait_for_timeout(2500)
        r = pg3.evaluate("[document.getElementById('tsY').value, [...document.querySelectorAll('#tsX input:checked')].map(i=>i.value), document.querySelectorAll('#tsTab tbody tr').length]")
        ok("entrar directo a la regresión de series estima con la especificación inicial", r[0] == "infm" and r[1] == ["dep"] and r[2] > 0, r)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
