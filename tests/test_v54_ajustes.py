"""v54 · ajustes de presentación: cabeceras de módulo más anchas, correlogramas del catálogo (tallos y banda sombreada), el bloque
de pobreza que se muda entre Empleo e ingresos y Simulación sin arrastrar columnas, el panel «Sobre…» con aire, referencias en la
Biblioteca de modelos, la leyenda de la portada, la biografía y la portada en celular.
Uso: python tests/test_v54_ajustes.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V54", "8794"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:300]), flush=True)


def pestana(pg, mod, v):
    pg.evaluate(f"location.hash='#{mod}'"); pg.wait_for_timeout(1500)
    pg.evaluate("v=>{const b=document.querySelector('main section.on .sub button[data-v='+JSON.stringify(v)+']');if(b&&b.getAttribute('aria-pressed')!=='true')b.click()}", v)
    pg.wait_for_timeout(2500)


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
        ctx = b.new_context(viewport={"width": 1286, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_timeout(3500)
        # portada
        lead = pg.inner_text(".por-texto")
        ok("la introducción de la portada nombra las series, la EPH, la valuación, los informes y el acceso gratuito", "series económicas de fuentes oficiales" in lead and "EPH" in lead and "valuá empresas" in lead and "informes profesionales" in lead and "Acceso libre y gratuito" in lead, lead)
        pg.click(".firma-btn"); pg.wait_for_timeout(300)
        bio = pg.inner_text("#autorPanel")
        ok("«Sobre el autor» en tercera persona y solo con el correo y LinkedIn como contacto", bio.startswith("Sobre el autor") and "David Martín Somoza es licenciado en Economía" in bio and "Soy " not in bio and "davidsomoza.77@gmail.com" in bio and "linkedin.com/in/davidsomoza" in bio, bio[:200])
        # cabecera de módulo
        pg.evaluate("location.hash='#observatorio'"); pg.wait_for_timeout(2500)
        r = pg.evaluate("(()=>{const t=document.querySelector('#modHead .mh-texto').getBoundingClientRect(),i=document.querySelector('#modHead .mh-ilus').getBoundingClientRect();h=document.getElementById('modHead').getBoundingClientRect();return [i.left-t.right,i.width,getComputedStyle(document.querySelector('#modHead .mh-ilus')).backgroundSize,h.right-i.right]})()")
        # v74 (Editorial A): grabado panorámico detrás del título, apoyado arriba; con la franja más ancha que 6 a 1 no se recorta arriba ni a los costados
        # v78: grabados nuevos de la dirección, enteros (contain), a la derecha, sin pasar por debajo del título
        ok("la imagen de cabecera es panorámica, entera y a la derecha, sin tapar el título (v78)", r[0] >= 0 and r[1] >= 600 and r[2] == "contain" and r[3] <= 1, r)
        # trama bajo una curva sola, también con eje derecho y al apagar las demás desde la leyenda
        r = pg.evaluate("""(()=>{const c=document.createElement('canvas');c.id='v55t';const d=document.createElement('div');d.style.cssText='width:700px;height:300px';d.append(c);document.querySelector('main').append(d);
          const L=[...Array(24)].map((_,i)=>String(i));window.chart('v55t',{type:'line',data:{labels:L,datasets:[{label:'A',data:L.map(i=>+i),borderColor:'#005872',borderWidth:2,pointRadius:0},{label:'B',data:L.map(i=>30-i),borderColor:'#B4610C',borderWidth:2,pointRadius:0,yAxisID:'y1'}]},options:{scales:{y1:{position:'right'}}}});
          const ch=APP.CH.v55t;const px=()=>{const a=ch.chartArea,g=ch.ctx.getImageData(Math.round(a.left+a.width*0.25),Math.round(a.bottom-14),6,10).data;let t=0;for(let i=0;i<g.length;i+=4)t+=765-(g[i]+g[i+1]+g[i+2]);return t};
          const antes=px();ch.setDatasetVisibility(0,false);ch.update('none');const despues=px();ch.destroy();d.remove();return [antes,despues]})()""")
        ok("con una sola curva visible (al apagar la otra en la leyenda, aun con eje derecho) se dibuja la trama grabada", r[1] > r[0], r)
        # correlogramas
        pestana(pg, "econometria", "ts")
        pg.evaluate("(()=>{const m=document.getElementById('ecoMenu');if(m&&m.value!=='ts'){m.value='ts';m.dispatchEvent(new Event('change'))}})()"); pg.wait_for_timeout(2500)
        pg.evaluate("(()=>{const b=document.querySelector('[data-p=corr],[aria-controls=tsPanel_corr],#tsTab_corr');if(b)b.click()})()"); pg.wait_for_timeout(2500)
        r = pg.evaluate("""(()=>{const c=APP.CH.tsCorrC1||APP.CH.tsCorrC2;if(!c)return null;const d=c.data.datasets;
          return {n:d.length,tallo:d[2].barThickness,punto:d[3].pointRadius,sinLinea:d[3].showLine===false,banda:d[1].fill,nota:c.options.plugins.title.text,cero:c.options.scales.y.min<0&&c.options.scales.y.max>0}})()""")
        ok("correlograma del catálogo: tallos finos con punto, banda del 95 % sombreada y el ancho de la banda al pie", r and r["n"] == 4 and r["tallo"] == 2 and r["punto"] > 3 and r["sinLinea"] and r["banda"] == "-1" and ("Ruido blanco" in r["nota"] or "Bartlett" in r["nota"]) and r["cero"], r)
        # pobreza: Simulación y Empleo e ingresos en los dos órdenes
        pestana(pg, "modelos", "tph"); pestana(pg, "microdatos", "pob")
        r = pg.evaluate("(()=>{const p=document.getElementById('mdPob'),c=document.getElementById('mdCtx').getBoundingClientRect(),g=p.querySelector('.card').getBoundingClientRect();return [p.classList.contains('dos-col'),getComputedStyle(p).display,c.bottom<=g.top+1]})()")
        ok("Empleo e ingresos › Pobreza después de Simulación: filtros arriba y la ficha encima del gráfico, sin superponerse", not r[0] and r[1] == "block" and r[2], r)
        pestana(pg, "modelos", "tph")
        r = pg.evaluate("(()=>{const p=document.getElementById('mdPob');const t=document.getElementById('pbTiles').getBoundingClientRect(),k=document.getElementById('tphCtx').getBoundingClientRect();return [p.classList.contains('dos-col'),getComputedStyle(document.getElementById('mdCtx')).display,t.top>=k.bottom-1]})()")
        ok("Simulación › Transferencias y pobreza después de Empleo: supuestos a la izquierda, una sola ficha y los resultados debajo", r[0] and r[1] == "none" and r[2], r)
        # biblioteca y referencias
        pg.evaluate("location.hash='#modelos/biblioteca'"); pg.wait_for_timeout(2000)
        r = pg.evaluate("[document.querySelectorAll('#simBibLista .sim-ref').length, (document.querySelector('#simBibLista button[data-v=dorn] .sim-ref')||{}).textContent]")
        ok("la Biblioteca de modelos cita los trabajos de origen de cada modelo", r[0] >= 30 and r[1] == "Dornbusch (1976)", r)
        pg.fill("#simBibQ", "Melitz 2003"); pg.wait_for_timeout(400)
        ok("la búsqueda de la biblioteca encuentra un modelo por su referencia", pg.evaluate("document.querySelectorAll('#simBibLista button[data-v]').length") == 1)
        pg.evaluate("location.hash='#modelos/dorn'"); pg.wait_for_timeout(2500)
        ok("la ficha del modelo lleva la referencia completa", "Journal of Political Economy, 84(6)" in (pg.text_content("#modFicha") or ""))
        r = pg.evaluate("(()=>{const h=document.querySelector('section.on details.modulo-pie > .head');if(!h)return null;const s=getComputedStyle(h);return [parseFloat(s.paddingLeft),parseFloat(s.paddingTop)]})()")
        ok("el panel «Sobre…» del módulo tiene relleno y no queda aplastado", r and r[0] >= 20 and r[1] >= 16, r)
        ctx.close()
        # celular
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_timeout(3000)
        r = pg.evaluate("(()=>{const a=document.querySelector('.por-arte img').getBoundingClientRect(),t=document.querySelector('.por-titulo').getBoundingClientRect();return [Math.round(a.width),Math.round(a.height),a.top<t.top,document.documentElement.scrollWidth<=390]})()")
        ok("celular: el grabado de la portada va arriba, a todo el ancho y bien visible", r[0] >= 380 and r[1] >= 220 and r[2] and r[3], r)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
