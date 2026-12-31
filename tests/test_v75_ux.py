"""v75 · correcciones de prioridad alta de la auditoría de experiencia de uso (UX01 a UX04), más UX07, UX14 y UX17.
UX01: los botones de un gráfico no tapan ninguna etiqueta de la leyenda, en celular y en escritorio, de día y de noche.
UX02: al recorrer el buscador con las flechas, la opción activa se ve entera y se anuncia (aria-activedescendant).
UX03: desde Empleo, «Estimar un modelo con estos datos» deja a la vista el resultado ya estimado, con el foco en su título.
UX04: un guardado de Datos se muestra igual (fecha en hora argentina y «Datos · Comparación») en el diálogo y en Mis trabajos.
UX07: Escape cierra las pestañas desplegadas en celular y devuelve el foco al botón.
UX14: sin trabajos guardados, Mis trabajos muestra primero los caminos para empezar; con trabajos, vuelven los filtros.
UX17: sin elección guardada la plataforma abre de día, aunque el sistema esté oscuro; la elección guardada se respeta.
Uso: python tests/test_v75_ux.py   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V75", "8776"))
R = []
# rectángulo de cada botón de acciones contra cada caja de la leyenda (en coordenadas de la página)
CRUCES = r"""(()=>{const out=[];const sec=document.querySelector('main section.on');
for(const k of Object.keys(APP.CH||{})){const c=APP.CH[k];if(!c||!c.canvas||!c.canvas.offsetParent||!sec.contains(c.canvas)||!c.legend||!c.legend.legendHitBoxes)continue;
 const cr=c.canvas.getBoundingClientRect(),sx=cr.width/c.width*(c.currentDevicePixelRatio||1),sy=cr.height/c.height*(c.currentDevicePixelRatio||1);
 const cajas=c.legend.legendHitBoxes.map(h=>({l:cr.left+h.left,t:cr.top+h.top,r:cr.left+h.left+h.width,b:cr.top+h.top+h.height}));
 const card=c.canvas.closest('.card')||c.canvas.parentElement.parentElement;
 for(const b of (card?card.querySelectorAll('.gacc button'):[])){if(!b.offsetParent)continue;const r=b.getBoundingClientRect();
  for(const h of cajas){const x=Math.min(r.right,h.r)-Math.max(r.left,h.l),y=Math.min(r.bottom,h.b)-Math.max(r.top,h.t);if(x>0.5&&y>0.5)out.push(k+' '+Math.round(x)+'x'+Math.round(y))}}}
return out})()"""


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
        def nueva(ancho, tema=None, esquema="light"):
            ctx = b.new_context(viewport={"width": ancho, "height": 844 if ancho < 900 else 900}, color_scheme=esquema); ctx.route("**/*", local)
            if tema: ctx.add_init_script(f"try{{localStorage.setItem('ecoarg_tema','{tema}')}}catch(e){{}}")
            pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
            return ctx, pg
        # ---- UX01 · leyenda libre de botones
        for ancho, tema in ((390, "dia"), (390, "noche"), (768, "dia"), (1440, "dia")):
            ctx, pg = nueva(ancho, tema); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2500)
            cruces = []
            pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(1500)
            pg.evaluate("APP.xpRestaurar({version:2,series:[{k:'infm',tr:'niv'},{k:'tc',tr:'vp'}],transformacion:'niv',frecuencia:'M',meses:0})"); pg.wait_for_timeout(1500)
            cruces += ["Datos " + x for x in pg.evaluate(CRUCES)]
            pg.evaluate("location.hash='#microdatos'"); pg.wait_for_timeout(2500)
            cruces += ["Empleo " + x for x in pg.evaluate(CRUCES)]
            pg.evaluate("location.hash='#observatorio/mon'"); pg.wait_for_timeout(1500)
            cruces += ["Monetario " + x for x in pg.evaluate(CRUCES)]
            pg.evaluate("location.hash='#modelos/islm'"); pg.wait_for_timeout(1500)
            cruces += ["IS-LM " + x for x in pg.evaluate(CRUCES)]
            ok(f"UX01 · {ancho} px, {tema}: ningún botón de un gráfico se cruza con la leyenda", not cruces, cruces[:6])
            if ancho == 390 and tema == "dia":
                # ---- UX07 · Escape en las pestañas desplegadas
                pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(1500)
                t = [x for x in pg.query_selector_all("main section.on .pest-toggle") if x.is_visible()][0]
                t.click(); pg.wait_for_timeout(300); abierta = t.get_attribute("aria-expanded")
                pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                r = pg.evaluate("(()=>{const t=[...document.querySelectorAll('main section.on .pest-toggle')].find(x=>x.offsetParent);const n=t.nextElementSibling;return [t.getAttribute('aria-expanded'),document.activeElement===t,n.classList.contains('abiertas')]})()")
                ok("UX07 · Escape cierra las pestañas desplegadas y vuelve al botón", abierta == "true" and r == ["false", True, False], [abierta, r])
            ctx.close()
        # ---- UX02 · la opción activa del buscador se ve entera
        ctx, pg = nueva(390, "dia"); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(2500)
        pg.click("#gqAbrir"); pg.wait_for_timeout(300); pg.fill("#gq", "inflacion"); pg.wait_for_timeout(1800)
        for _ in range(18): pg.keyboard.press("ArrowDown")
        pg.wait_for_timeout(400)
        r = pg.evaluate("(()=>{const L=document.getElementById('gqRes'),a=L.querySelector('button.on'),q=document.getElementById('gq');if(!a)return null;const lr=L.getBoundingClientRect(),ar=a.getBoundingClientRect();return {dentro:ar.top>=lr.top-1&&ar.bottom<=lr.bottom+1&&ar.bottom<=innerHeight,ad:q.getAttribute('aria-activedescendant')===a.id,sel:a.getAttribute('aria-selected'),rol:q.getAttribute('role'),i:+a.dataset.i}})()")
        ok("UX02 · tras 18 flechas la opción activa se ve entera dentro de la lista", r and r["dentro"] and r["i"] >= 10, r)
        ok("UX02 · el campo anuncia la opción activa (combobox con aria-activedescendant)", r and r["ad"] and r["sel"] == "true" and r["rol"] == "combobox", r)
        for _ in range(18): pg.keyboard.press("ArrowUp")
        pg.wait_for_timeout(300)
        r = pg.evaluate("(()=>{const L=document.getElementById('gqRes'),a=L.querySelector('button.on');const lr=L.getBoundingClientRect(),ar=a.getBoundingClientRect();return [ar.top>=lr.top-1&&ar.bottom<=lr.bottom+1,+a.dataset.i]})()")
        ok("UX02 · y al volver con las flechas, la primera también", r == [True, 0], r)
        ctx.close()
        # ---- UX03 · el resultado estimado desde Empleo queda a la vista
        ctx, pg = nueva(390, "dia"); pg.goto(BASE + "#microdatos"); pg.wait_for_timeout(3500)
        pg.click("#ephPuenteEco"); pg.wait_for_timeout(3000)
        r = pg.evaluate("(()=>{const r=document.getElementById('cmRes'),h=r&&r.querySelector('h3');if(!h||r.hidden)return null;const b=h.getBoundingClientRect();return {top:Math.round(b.top),foco:document.activeElement===h,estado:(r.querySelector('[role=status]')||{}).textContent||''}})()")
        ok("UX03 · desde Empleo, el resultado queda en pantalla con el foco en su título", r and 40 <= r["top"] <= 300 and r["foco"], r)
        ok("UX03 · una línea de estado dice qué se estimó y con cuántas observaciones", r and "MCO estimado" in r["estado"] and "observaciones" in r["estado"], r)
        ctx.close()
        # ---- UX04 · el mismo guardado en todas las pantallas
        # ---- UX14 · sin trabajos, primero los caminos para empezar
        ctx, pg = nueva(1440, "dia"); pg.goto(BASE + "#proyectos"); pg.wait_for_timeout(2500)
        r = pg.evaluate("[document.querySelector('#proyectos .ws-filtros').offsetParent===null, !!document.querySelector('#wsTabla .ws-vacio')&&!!document.querySelector('#wsTabla .ws-vacio').offsetParent]")
        ok("UX14 · sin trabajos guardados no hay filtros: se ven primero los caminos para empezar", r == [True, True], r)
        pg.goto(BASE + "#observatorio/cat"); pg.wait_for_timeout(3000)
        pg.evaluate("APP.xpRestaurar({version:2,series:[{k:'infm',tr:'niv'},{k:'tc',tr:'vp'}],transformacion:'niv',frecuencia:'M',meses:0})"); pg.wait_for_timeout(1200)
        pg.click("#pjOpen"); pg.fill("#pjName", "Prueba IPC y dólar"); pg.press("#pjName", "Enter"); pg.wait_for_timeout(600)
        dlg = pg.evaluate("(()=>{const li=[...document.querySelectorAll('#pjList li')].find(l=>l.textContent.includes('Prueba IPC y dólar'));return li?li.querySelector('.small').textContent:''})()")
        p0 = pg.evaluate("APP.pjTrabajos().find(p=>p.nombre==='Prueba IPC y dólar')")
        esperada = pg.evaluate(f"new Intl.DateTimeFormat('es-AR',{{timeZone:'America/Argentina/Buenos_Aires',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}}).format(new Date('{p0['fecha']}')).replace(',','')")
        pg.keyboard.press("Escape"); pg.goto(BASE + "#proyectos"); pg.wait_for_timeout(2000)
        fila = pg.evaluate("(()=>{const tr=[...document.querySelectorAll('#wsTabla tr')].find(t=>t.textContent.includes('Prueba IPC y dólar'));return tr?tr.textContent:''})()")
        ok("UX04 · el diálogo muestra la fecha en hora argentina y «Datos · Comparación»", dlg == esperada + " · Datos · Comparación", [dlg, esperada])
        ok("UX04 · Mis trabajos muestra la misma fecha y el mismo lugar", esperada in fila and "Datos · Comparación" in fila, fila[:200])
        ok("UX14 · con un trabajo guardado vuelven los filtros", pg.evaluate("document.querySelector('#proyectos .ws-filtros').offsetParent!==null"))
        ok("UX04 · el guardado conserva la ruta completa", p0.get("ruta") == "#observatorio/cat" and p0.get("hash") == "#observatorio", [p0.get("ruta"), p0.get("hash")])
        ctx.close()
        # ---- UX17 · de día por defecto
        ctx, pg = nueva(1440, None, "dark"); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(1500)
        r1 = pg.evaluate("document.documentElement.dataset.theme"); ctx.close()
        ctx, pg = nueva(1440, "noche", "light"); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(1500)
        r2 = pg.evaluate("document.documentElement.dataset.theme"); ctx.close()
        ok("UX17 · sin elección guardada abre de día aunque el sistema esté oscuro; la noche elegida se respeta", r1 == "light" and r2 == "dark", [r1, r2])
        ok("sin errores de JavaScript", not errs, errs[:3])
        b.close()
    srv.shutdown()
    f = sum(1 for c, _ in R if not c)
    print(f"{len(R) - f} pasaron, {f} fallaron")
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
