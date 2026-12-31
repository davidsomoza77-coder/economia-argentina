"""v77 · correcciones de prioridad media de la auditoría de experiencia de uso, segunda tanda: UX09, UX10, UX11, UX16 y UX18.
UX09: en el simulador de políticas, junto al tamaño del shock se lee qué cambió (escenario con shock contra el de referencia,
      con su unidad) y se actualiza al mover el supuesto.
UX11: en la valuación de ejemplo, si la tabla no entra se avisa hasta qué año llega, el área se recorre con el teclado y la
      marca de «hay más» desaparece al llegar al final.
UX16: el método de Análisis enlaza con su guía y la guía ofrece volver al mismo lugar.
UX10: cada bloque de Renta fija lleva su fecha de rueda, su moneda y el tipo de dato.
UX18: la ficha del riesgo país lleva el mismo pie (estado, fecha y procedencia) que las demás.
Uso: python tests/test_v77_ux.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V77", "8774"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


def main():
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
        # ---- UX09
        ctx, pg = nueva(1440); pg.goto(BASE + "#modelos"); pg.wait_for_timeout(3000)
        r = pg.evaluate("(()=>{const c=document.getElementById('siEfecto'),s=document.getElementById('siSz');if(!c)return null;return {txt:c.innerText,li:c.querySelectorAll('li').length,dist:Math.round(c.getBoundingClientRect().top-s.getBoundingClientRect().top)}})()")
        ok("UX09 · junto al tamaño del shock se lee el escenario con shock contra el de referencia", r and r["li"] == 2 and "sin shock" in r["txt"] and 0 < r["dist"] < 160, r)
        antes = r["txt"] if r else ""
        pg.evaluate("(()=>{const s=document.getElementById('siSz');s.value='30';s.dispatchEvent(new Event('input'))})()"); pg.wait_for_timeout(800)
        despues = pg.evaluate("document.getElementById('siEfecto').innerText")
        ok("UX09 · al mover el supuesto, el resumen cambia", despues != antes and "Ver trayectorias" in despues, [antes[:120], despues[:120]])
        # ---- UX10 · cada bloque de Renta fija con su fecha, moneda y tipo de dato
        pg.evaluate("location.hash='#finanzas/rf'"); pg.wait_for_timeout(2000)
        r = pg.evaluate("[...document.querySelectorAll('main section.on .card > h3')].filter(h=>h.offsetParent).map(h=>[h.textContent.trim().slice(0,30),h.nextElementSibling&&h.nextElementSibling.classList.contains('rf-fecha')?h.nextElementSibling.textContent:''])")
        con = [x for x in r if x[1]]
        ok("UX10 · los seis bloques de Renta fija dicen su fecha, su moneda y el tipo de dato", len(con) >= 6 and all(("pesos" in x[1] or "dólares" in x[1]) for x in con), r)
        # ---- UX18 · la ficha del riesgo país tiene el mismo pie que las demás
        pg.evaluate("location.hash='#observatorio/mon'"); pg.wait_for_timeout(1800)
        r = pg.evaluate("(()=>{const t=document.querySelector('main section.on [data-riesgo-diario]');const p=t&&t.querySelector('.pie');return p?p.textContent:''})()")
        ok("UX18 · la ficha del riesgo país muestra estado, fecha y procedencia en su pie", "Publicado" in r and "Fuente y frecuencia" in r, r)
        ctx.close()
        # ---- UX11
        ctx, pg = nueva(390, 844); pg.goto(BASE + "#empresas/valuacion"); pg.wait_for_timeout(2500)
        pg.evaluate("(()=>{const b=[...document.querySelectorAll('main section.on button')].find(x=>/ejemplo/i.test(x.textContent)&&x.offsetParent);b&&b.click()})()"); pg.wait_for_timeout(1500)
        r = pg.evaluate("(()=>{const h=document.querySelector('.va-desliza'),sc=document.getElementById('vaTabla').closest('.scroll');return h?[h.hidden,h.textContent,sc.tabIndex,sc.getAttribute('role'),sc.classList.contains('va-hay-mas')]:null})()")
        ok("UX11 · en 390 px se avisa hasta qué año llega la tabla y se la puede recorrer con el teclado", r and r[0] is False and "hasta 2022" in r[1] and r[2] == 0 and r[3] == "region" and r[4], r)
        pg.evaluate("(()=>{const sc=document.getElementById('vaTabla').closest('.scroll');sc.scrollLeft=sc.scrollWidth;sc.dispatchEvent(new Event('scroll'))})()"); pg.wait_for_timeout(300)
        ok("UX11 · al llegar al último año, la marca de «hay más» desaparece", pg.evaluate("!document.getElementById('vaTabla').closest('.scroll').classList.contains('va-hay-mas')"))
        ctx.close()
        # ---- UX16
        ctx, pg = nueva(1440); pg.goto(BASE + "#econometria"); pg.wait_for_timeout(2500)
        g = pg.query_selector("#cmModeloTxt .cm-guia")
        ok("UX16 · el método MCO enlaza con su guía", g is not None and "errores estándar en mco" in g.inner_text().lower(), g.inner_text() if g else None)
        if g:
            g.click(); pg.wait_for_timeout(1500)
            r = pg.evaluate("(()=>{const d=[...document.querySelectorAll('#ayuda details[open]')].find(x=>x.offsetParent);return [location.hash,d?d.querySelector('summary').textContent:'',!!(d&&d.querySelector('.blVolver'))]})()")
            ok("UX16 · se abre la guía correcta, con un botón para volver", r[0] == "#ayuda" and "errores estándar en MCO" in r[1] and r[2], r)
            pg.click("#ayuda details[open] .blVolver"); pg.wait_for_timeout(1200)
            ok("UX16 · «Volver» regresa a Análisis", pg.evaluate("location.hash") == "#econometria")
        ctx.close()
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
