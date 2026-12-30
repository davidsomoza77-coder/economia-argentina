"""v59 · arquitectura, etapa 2c: menos trabajo al abrir la página, con el mismo resultado.
Comprueba que los selectores de series de Análisis y del Explorador arrancan con la serie elegida y arman la lista completa
recién cuando se los abre, sin perder la selección; que el último riesgo país publicado se calcula igual que antes (la fecha se
valida sin crear un objeto por fila); que en celular cada celda de las tablas apiladas lleva el título de su columna; que los
avisos «Cargando…» siguen marcándose solo en bloques chicos; y que el catálogo de series no cambia.
Uso: python tests/test_v59_arranque.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V59", "8790"))
R = []
PICKERS = ["fS", "vV1", "vV2", "vV3", "vV4", "tsY"]
# la validación anterior del riesgo país, para comparar
VIEJO = """rows=>{const fecha=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const m=new Map(),conf=new Set();for(const x of rows){const d=Array.isArray(x)?x[0]:x?.fecha,v=Array.isArray(x)?x[1]:x?.valor;
  if(typeof d!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(d)||d>fecha||!Number.isFinite(v)||v<0||v>20000)continue;
  const t=new Date(d+"T00:00:00Z");if(!Number.isFinite(+t)||t.toISOString().slice(0,10)!==d)continue;if(m.has(d)&&m.get(d)!==v)conf.add(d);else m.set(d,v);}
  const ds=[...m.keys()].sort();const d=ds.at(-1);if(!d||conf.has(d))return null;return {fecha:d,valor:m.get(d)};}"""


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
        pg.goto(BASE + "#econometria/ts"); pg.wait_for_timeout(3500)
        est = pg.evaluate("""ids=>ids.map(id=>{const o=document.getElementById(id),bx=o&&o.nextElementSibling,s=bx&&bx.querySelector('select[aria-label=Serie]');
          const v=o&&o.value,sv=window.APP.SR.S[v],b0=sv&&sv.virtual?sv.virtual.base:v;return {id,hay:!!s,n:s?s.options.length:0,igual:!!s&&s.value===b0}})""", PICKERS)
        ok("los seis selectores de series se arman", all(x["hay"] for x in est), est)
        ok("al abrir la página cada selector trae solo la serie elegida, ya seleccionada", all(x["n"] <= 3 and x["igual"] for x in est), est)
        s = pg.locator("#tsY + .pk select[aria-label=Serie]")
        antes = s.input_value()
        s.focus(); pg.wait_for_timeout(100)
        r = pg.evaluate("(()=>{const s=document.querySelector('#tsY + .pk select[aria-label=Serie]');return {n:s.options.length,g:s.querySelectorAll('optgroup').length,v:s.value}})()")
        ok("al abrir el selector aparece la lista completa, agrupada por categoría, sin perder la serie elegida", r["n"] > 200 and r["g"] > 3 and r["v"] == antes, r)
        otra = pg.evaluate("(()=>{const s=document.querySelector('#tsY + .pk select[aria-label=Serie]');return [...s.options].map(o=>o.value).find(v=>v&&v!==s.value&&window.APP.SR.S[v])})()")
        s.select_option(otra); pg.wait_for_timeout(300)
        ok("elegir otra serie en la lista cambia la variable del análisis", pg.evaluate("document.getElementById('tsY').value") == otra)
        r = pg.evaluate("""(()=>{const o=document.getElementById('vV1'),s=o.nextElementSibling.querySelector('select[aria-label=Serie]'),
          v=[...o.options].map(x=>x.value).find(x=>x&&x!==o.value&&window.APP.SR.S[x]);if(!v)return {sin:true};o.value=v;o.dispatchEvent(new Event('change',{bubbles:true}));
          return {n:s.options.length,v:s.value,esp:v}})()""")
        ok("un cambio hecho desde otro lado se refleja en el selector aunque la lista todavía no esté armada", r.get("sin") or (r["v"] == r["esp"] and r["n"] <= 3), r)
        r = pg.evaluate("(()=>{const s=document.querySelector('#vV2 + .pk select[aria-label=Serie]');s.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));return s.options.length})()")
        ok("tocar el selector también arma la lista completa", r > 200, r)
        r = pg.evaluate("(V)=>{const viejo=eval(V),obs=window.ECO_NAT?.embi?.obs,a=viejo(obs||[]),x=window.ECO.riesgoDiarioEstado();return {a,x:x&&{fecha:x.fecha,valor:x.valor},n:(obs||[]).length}}", VIEJO)
        ok("el último riesgo país publicado es el mismo que calculaba la versión anterior", r["n"] > 100 and r["a"] and r["x"] and r["a"]["fecha"] == r["x"]["fecha"] and r["a"]["valor"] == r["x"]["valor"], r)
        casos = [["2024-02-29", 10], ["2023-02-29", 11], ["2026-04-31", 12], ["2026-13-01", 13], ["2026-00-05", 14], ["2000-02-29", 15], ["1900-02-29", 16], ["2026-11-30", 17]]
        r = pg.evaluate("([V,c])=>{const viejo=eval(V);return c.map(x=>[x[0],JSON.stringify(viejo([x])),JSON.stringify((y=>y&&{fecha:y.fecha,valor:y.valor})(window.ECO.riesgoDiarioUltimo([x])))])}", [VIEJO, casos])
        ok("fechas imposibles (30 de febrero, mes 13, bisiestos de siglo) se descartan igual que antes", all(a == c for _, a, c in r), r)
        r = pg.evaluate("""(()=>{const P=window.ECO_CAT,c=window.ECO.catalogoSeries(window.APP.SR,window.ECO_DATA,P);const k=new Set();let dup=0;
          for(const x of c){const q=x.key||('cat:'+x.catKey);if(k.has(q))dup++;k.add(q)}return {n:c.length,dup,hist:c.filter(x=>x.historica).length,sin:c.filter(x=>x.sinDatos).length}})()""")
        ok("el catálogo de series no repite registros", r["n"] > 500 and r["dup"] == 0, r)
        r = pg.evaluate("""(()=>{const html=document.documentElement;html.classList.add('ecoanim');const caja=document.createElement('div'),p=document.createElement('p');p.textContent='Cargando datos de la serie';caja.append(p);
          const largo=document.createElement('div'),q=document.createElement('p');q.textContent='Cargando otra cosa';largo.append(q,document.createTextNode('x'.repeat(500)));
          document.querySelector('main').append(caja,largo);return new Promise(res=>setTimeout(()=>{res({chico:p.classList.contains('cargando-datos'),largo:q.classList.contains('cargando-datos')});caja.remove();largo.remove();},50))})()""")
        ok("«Cargando…» se marca dentro de un bloque chico y no dentro de uno con más de 400 caracteres, como antes", r["chico"] and not r["largo"], r)
        ctx.close()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#proyectos"); pg.wait_for_timeout(3500)
        r = pg.evaluate("""(()=>{const t=document.createElement('table');t.className='stack';t.innerHTML='<thead><tr><th>Año</th><th colspan=2>Valor</th><th>Nota</th></tr></thead><tbody><tr><td>2026</td><td>1</td><td>2</td><td>x</td></tr></tbody>';
          document.querySelector('main').append(t);return new Promise(res=>setTimeout(()=>{const v=[...t.querySelectorAll('td')].map(c=>c.dataset.l);t.remove();
          const malas=[...document.querySelectorAll('.stack td')].filter(c=>{const tb=c.closest('table');if(!tb.tHead)return false;let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;return c.dataset.l!==(tb.rows[0].cells[i]?.textContent||'')}).length;
          res({v,malas,todas:document.querySelectorAll('.stack td').length})},50))})()""")
        ok("celular: una tabla apilada agregada después lleva el título de cada columna", r["v"] == ["Año", "Valor", "Nota", ""], r)
        ok("celular: las tablas apiladas que ya estaban también tienen sus títulos", r["malas"] == 0, r)
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
