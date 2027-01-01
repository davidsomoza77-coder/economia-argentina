"""v76 · correcciones de prioridad media de la auditoría de experiencia de uso: UX05, UX06, UX08, UX12, UX13 y UX15.
UX05: el primer bloque del buscador responde a la intención (indicadores para «inflacion» e «IPC», herramientas para «ARDL»),
      y sin resultados se ofrece explorar el catálogo.
UX06: en un celular de 390 × 844, los dos accesos de la portada se ven sin desplazarse.
UX08: quien llega a Análisis sin series tiene un ejemplo para empezar, que deja el modelo estimado a la vista.
UX12: cada gráfico informativo se presenta como imagen con su título, su nota y sus series.
UX13: las vistas del explorador son un grupo de botones (no una lista de pestañas a medias) y las casillas miden 18 px.
UX15: el informe en PDF usa cuerpo de 10 pt y fuentes de 8,5 pt (antes 8,6 y 6,5).
Uso: python tests/test_v76_ux.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, re, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V76", "8775"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


def main():
    inf = open(os.path.join(ROOT, "informes.js"), encoding="utf-8").read()
    ok("UX15 · el informe en PDF usa cuerpo de 10 pt, notas de 9 y fuentes de 8,5", "vineta(h.texto, 10)" in inf and "parrafo(t, 10)" in inf and '".", 8.5, AN)' in inf and "vineta(h.texto, 8.6)" not in inf)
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
        def nueva(ancho, alto=900):
            ctx = b.new_context(viewport={"width": ancho, "height": alto}); ctx.route("**/*", local)
            pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
            return ctx, pg
        # ---- UX05
        ctx, pg = nueva(1440); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2500)
        def buscar(q):
            pg.evaluate("if(document.getElementById('gqPanel').hidden)document.getElementById('gqAbrir').click()"); pg.wait_for_timeout(200)
            pg.fill("#gq", q); pg.wait_for_timeout(900)
            return pg.evaluate("(()=>{const L=document.getElementById('gqRes');const g=L.querySelector('.gt'),b=L.querySelector('button[data-i]');return [g?g.textContent:'',b?b.firstChild.textContent:'',L.innerText.slice(0,200)]})()")
        r = buscar("inflacion"); ok("UX05 · «inflacion» abre con indicadores, encabezados por la inflación", r[0] == "Indicadores y series" and r[1].startswith("Inflación"), r)
        r = buscar("IPC"); ok("UX05 · «IPC» también abre con indicadores", r[0] == "Indicadores y series", r)
        r = buscar("ARDL"); ok("UX05 · «ARDL» abre con herramientas", r[0].startswith("Herramientas"), r)
        r = buscar("zzqqxx"); ok("UX05 · sin resultados, ofrece explorar el catálogo", "explorá el catálogo" in r[2], r)
        r = pg.evaluate("(()=>{document.getElementById('gq').value='inflacion';document.getElementById('gq').dispatchEvent(new Event('input'));const L=document.getElementById('gqRes');return [...L.querySelectorAll('button[data-i]')].map(x=>+x.dataset.i).every((v,i)=>v===i)})()")
        ok("UX05 · los números de las opciones siguen el orden en pantalla (Enter abre lo que se ve)", r)
        pg.keyboard.press("Escape")
        # ---- UX12 y UX13
        pg.evaluate("location.hash='#observatorio/mon'"); pg.wait_for_timeout(1800)
        r = pg.evaluate("[...document.querySelectorAll('main section.on canvas')].filter(c=>c.offsetParent&&!c.closest('.spark')).map(c=>[c.id,c.getAttribute('role'),(c.getAttribute('aria-label')||'').length])")
        ok("UX12 · cada gráfico de Monetario y externo se presenta como imagen con su descripción", r and all(x[1] == "img" and x[2] > 20 for x in r), r)
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(1800)
        pg.evaluate("APP.xpAgregar('ipc')"); pg.wait_for_timeout(600)  # v80 (V03): los controles del comparador se muestran con una serie
        r = pg.evaluate("(()=>{const t=document.getElementById('xpTabs'),h=document.getElementById('xpHist');const c=h?h.getBoundingClientRect():null;return [t.getAttribute('role'),c?Math.round(c.width):0,c?Math.round(c.height):0]})()")
        ok("UX13 · las vistas del explorador son un grupo de botones y la casilla de historia mide 18 px", r == ["group", 18, 18], r)
        # ---- UX08
        pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(1800)
        r = pg.evaluate("!!document.querySelector('#cmEjemplo:not([hidden]) [data-cm-ejemplo]')")  # v80: el ejemplo está junto al buscador de variables
        ok("UX08 · sin series, Análisis ofrece un ejemplo para empezar", r)
        if r:
            pg.click("#cmEjemplo [data-cm-ejemplo]"); pg.wait_for_timeout(2500)
            r = pg.evaluate("(()=>{const r=document.getElementById('cmRes');return r&&!r.hidden?(r.querySelector('[role=status]')||{}).textContent:''})()")
            ok("UX08 · el ejemplo deja estimado el MCO de desocupación e inflación", "MCO estimado" in (r or ""), r)
        ctx.close()
        # ---- UX06
        ctx, pg = nueva(390, 844); pg.goto(BASE); pg.wait_for_timeout(2500)
        r = pg.evaluate("(()=>{const a=document.querySelector('#inicio .por-prim').getBoundingClientRect(),b=document.querySelector('#inicio .por-sec').getBoundingClientRect();return [Math.round(a.bottom),Math.round(b.bottom),innerHeight]})()")
        ok("UX06 · en 390 × 844 se ven los dos accesos de la portada sin desplazarse", r[0] <= r[2] and r[1] <= r[2], r)
        ctx.close()
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
