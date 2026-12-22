"""v33 · punto 2: cinco recorridos de investigación reales, de punta a punta, en Chromium.
Cada uno simula una consulta concreta de un investigador y comprueba que la plataforma la resuelve
sin errores, con fechas legibles (año de 4 dígitos, trimestres como 1T2017) y sin pasar por pantallas duplicadas.
Uso: python tests/test_recorridos.py [carpeta del sitio armado]   (requiere Playwright; ECOARG_CHROMIUM para un Chrome propio)
Sin carpeta usa el repositorio; la publicación lo corre además sobre el sitio armado, con el catálogo ampliado."""
import os, re, sys, json, threading, http.server, socketserver
from functools import partial

ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AMPLIADO = os.path.exists(os.path.join(ROOT, "armonizacion.json"))  # el sitio publicado incluye el catálogo ampliado
PORT = int(os.environ.get("ECOARG_PORT_RECORRIDOS", "8794"))
resultados = []


def check(nombre, ok, detalle=""):
    resultados.append((nombre, bool(ok)))
    print(("  ok    " if ok else "  FALLA ") + nombre + ("" if ok else " → " + str(detalle)[:400]), flush=True)


DOS_DIGITOS = re.compile(r"\b(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)-\d\d\b")


def main():
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None)
        ctx = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") else r.abort())
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.set_default_timeout(20000)
        pg.goto(f"http://127.0.0.1:{PORT}/index.html"); pg.wait_for_function("document.querySelectorAll('#coyTiles .tile').length>0")

        # R1 · «¿Cuánto del aumento del dólar pasa a la inflación?» → Econometría, especificación armada de traspaso
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(500)
        modo = pg.evaluate("({armadas: document.querySelector('.ecoModo [data-modo=armadas]').getAttribute('aria-pressed'), catalogoVisible: !!document.getElementById('masivoMco').offsetParent, tabla: !!document.getElementById('tsTab').offsetParent})")
        check("R1 · la regresión de series de tiempo muestra un solo estimador por vez (arranca en especificaciones armadas)",
              modo == {"armadas": "true", "catalogoVisible": False, "tabla": True}, modo)
        pg.select_option("#tsPreset", "pt"); pg.wait_for_timeout(1200)
        filas = pg.eval_on_selector_all("#tsTab tbody tr", "e=>e.map(r=>r.innerText)")
        tiles = pg.inner_text("#tsTiles")
        check("R1 · el traspaso se estima al elegir la especificación: coeficientes, precisión y resumen visibles",
              len(filas) >= 3 and any("Dólar" in f or "dólar" in f or "tipo de cambio" in f.lower() for f in filas) and len(tiles) > 20, [filas[:3], tiles[:200]])
        txt = pg.inner_text("#econometria")
        check("R1 · la vista no muestra fechas con año de 2 dígitos", not DOS_DIGITOS.search(txt), DOS_DIGITOS.findall(txt)[:5])

        # R2 · «Comparar la desocupación del Noreste con la de la Patagonia» → Explorador, series trimestrales del INDEC
        pg.click('#nav a[href="#observatorio/cat"]'); pg.wait_for_timeout(600)
        for k in pg.evaluate("[...document.querySelectorAll('#xpSel [data-quitar]')].map(b=>b.dataset.quitar)"):
            pg.click(f"#xpSel [data-quitar='{k}']"); pg.wait_for_timeout(60)
        pg.fill("#xpQ", "desocupación noreste"); pg.wait_for_timeout(300)
        fila_nea = pg.evaluate("(()=>{const i=document.querySelector(\"#xpTab input[data-cmp='desoc_nea']\");return i?i.closest('tr').innerText:null})()")
        pg.check("#xpTab input[data-cmp='desoc_nea']")
        pg.fill("#xpQ", "desocupación patagonia"); pg.wait_for_timeout(300); pg.check("#xpTab input[data-cmp='desoc_patagonia']")
        pg.fill("#xpQ", ""); pg.select_option("#xpFq", "T"); pg.click("#xpR button[data-r='0']"); pg.wait_for_timeout(600)
        ds = pg.evaluate("(()=>{const c=window.APP.CH;return [c.xpChart,c.xpChart2].filter(Boolean).flatMap(x=>x.data.datasets).map(d=>({l:d.label,n:d.data.filter(v=>v!=null).length}))})()")
        check("R2 · las tasas regionales se encuentran por nombre y la lista las fecha por trimestre (2T2016…), sin años de 2 dígitos",
              bool(fila_nea) and re.search(r"[1-4]T20\d\d a [1-4]T20\d\d", fila_nea) and not DOS_DIGITOS.search(fila_nea), fila_nea)
        check("R2 · el gráfico compara las dos regiones con al menos 38 trimestres cada una",
              len(ds) == 2 and all(d["n"] >= 38 for d in ds), ds)

        # R3 · «Ingreso mediano de los asalariados registrados, descontada la inflación» → Explorador, serie derivada de la EPH
        pg.fill("#xpQ", "mediana asalariados registrados"); pg.wait_for_timeout(300)
        k = "eph_y_are_mediana_tot_a"
        hay = pg.evaluate(f"!!document.querySelector(\"#xpTab input[data-cmp='{k}']\")")
        if hay:
            pg.check(f"#xpTab input[data-cmp='{k}']"); pg.fill("#xpQ", ""); pg.wait_for_timeout(400)
            pg.select_option(f"#xpSel .xr[data-k='{k}'] [data-tr]", "real"); pg.wait_for_timeout(700)
        aviso = pg.inner_text("#xpV-gra") if hay else ""
        serie = pg.evaluate(f"(()=>{{const c=window.APP.CH;const d=[c.xpChart,c.xpChart2].filter(Boolean).flatMap(x=>x.data.datasets).find(d=>/mediana/i.test(d.label));return d?d.data.filter(v=>v!=null).length:0}})()") if hay else 0
        check("R3 · el ingreso mediano de asalariados registrados de la EPH se encuentra, se deflacta y avisa con qué índice",
              hay and serie >= 30 and re.search(r"inflaci|IPC|deflact", aviso, re.I), [hay, serie, aviso[:300]])

        # R4 · «¿Está al día el RIPTE?» → Metodología y ayuda, vigencia de las series
        pg.click('#nav a[href="#ayuda"]'); pg.wait_for_timeout(500)
        pg.click("#vigPanel > summary"); pg.wait_for_timeout(400)
        if AMPLIADO: pg.fill("#vigTexto", "ripte"); pg.wait_for_timeout(1200)
        viv = pg.evaluate("({n: document.querySelectorAll('#vigLista article').length, t: document.getElementById('vigLista').innerText.slice(0,400), estado: document.getElementById('vigEstado').innerText})")
        if AMPLIADO:
            check("R4 · la vigencia de una serie se consulta desde Metodología y ayuda", viv["n"] >= 1 and re.search("ripte|remuneraci", viv["t"], re.I), viv)
        else:
            check("R4 · sin el catálogo ampliado, la vigencia lo dice en lugar de quedar vacía", re.search("catálogo ampliado", viv["estado"], re.I) and not pg.is_visible("#vigTexto"), viv)

        # R5 · «Regresión con cualquier serie del catálogo» → la misma vista de Econometría, en el otro modo
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(400)
        pg.click(".ecoModo [data-modo=catalogo]"); pg.wait_for_timeout(300)
        m2 = pg.evaluate("({catalogo: !!document.getElementById('masivoMco').offsetParent, tabla: !!document.getElementById('tsTab').offsetParent, titulo: document.querySelector('#masivoMco h3').textContent})")
        check("R5 · el modo «Cualquier serie del catálogo» muestra su estimador y oculta el otro, sin jerga en el título",
              m2["catalogo"] and not m2["tabla"] and "nativ" not in m2["titulo"].lower(), m2)
        pg.click("#masivoOriginalPicker > summary"); pg.fill("#masivoOriginalQ", "emae"); pg.wait_for_timeout(500)
        pg.locator("#masivoOriginalResultados .exbar").filter(has_text=": emae · M").first.get_by_role("button", name="Usar como Y", exact=True).click(); pg.wait_for_timeout(400)
        pg.fill("#masivoOriginalQ", "inflación mensual"); pg.wait_for_timeout(500)
        pg.locator("#masivoOriginalResultados .exbar").filter(has_text=": infm · M").first.get_by_role("button", name="Añadir como X", exact=True).click(); pg.wait_for_timeout(400)
        pg.get_by_role("button", name="Estimar MCO", exact=True).click(); pg.wait_for_timeout(1500)
        coef = pg.evaluate("document.querySelectorAll('#masivoMcoSalida #masivoCoeficientes tbody tr').length")
        salida = pg.inner_text("#masivoMco")
        check("R5 · en ese modo se eligen Y y X entre las series principales y el MCO se estima con su tabla de coeficientes",
              coef >= 2, [coef, pg.inner_text("#masivoMcoEstado")[:300]])
        check("R5 · el resultado no muestra fechas con año de 2 dígitos ni la palabra «nativo»", not DOS_DIGITOS.search(salida) and "nativo" not in salida.lower(), [DOS_DIGITOS.findall(salida)[:5]])
        check("los cinco recorridos terminan sin errores de la página", not errs, errs[:5])
        b.close()
    srv.shutdown()
    fall = sum(1 for _, ok in resultados if not ok)
    print(f"{len(resultados) - fall} pasaron, {fall} fallaron.")
    sys.exit(1 if fall else 0)


if __name__ == "__main__":
    main()
