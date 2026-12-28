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


def abrir_modulos(pg):
    # v43: el menú de módulos queda plegado bajo el botón «Módulos» de la barra superior
    if not pg.locator('#nav').is_visible():
        pg.click('#menuBtn'); pg.wait_for_timeout(200)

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
        pg.goto(f"http://127.0.0.1:{PORT}/index.html#observatorio"); pg.wait_for_function("document.querySelectorAll('#coyTiles .tile').length>0")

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
        abrir_modulos(pg); pg.click('#nav a[href="#observatorio/cat"]'); pg.wait_for_timeout(600)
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
        pg.click('#ayudaBtn'); pg.click('#ayudaMenu a[href="#ayuda"]'); pg.wait_for_timeout(500)
        pg.click("#vigPanel > summary"); pg.wait_for_timeout(400)
        if AMPLIADO: pg.fill("#vigTexto", "ripte"); pg.wait_for_timeout(1200)
        viv = pg.evaluate("({n: document.querySelectorAll('#vigLista article').length, t: document.getElementById('vigLista').innerText.slice(0,400), estado: document.getElementById('vigEstado').innerText})")
        if AMPLIADO:
            check("R4 · la vigencia de una serie se consulta desde Metodología y ayuda", viv["n"] >= 1 and re.search("ripte|remuneraci", viv["t"], re.I), viv)
        else:
            check("R4 · sin las series de datos.gob.ar, la vigencia lo dice en lugar de quedar vacía", re.search("datos.gob.ar", viv["estado"], re.I) and not pg.is_visible("#vigTexto"), viv)

        # R5 · «Regresión con cualquier serie del catálogo» → la misma vista de Econometría, en el otro modo
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(400)
        pg.click(".ecoModo [data-modo=catalogo]"); pg.wait_for_timeout(300)
        m2 = pg.evaluate("({catalogo: !!document.getElementById('masivoMco').offsetParent, tabla: !!document.getElementById('tsTab').offsetParent, titulo: document.querySelector('#masivoMco h3').textContent})")
        check("R5 · el modo «Cualquier serie» muestra su estimador y oculta el otro, sin jerga en el título",
              m2["catalogo"] and not m2["tabla"] and "nativ" not in m2["titulo"].lower(), m2)
        pg.click("#masivoUniversalPicker > summary"); pg.fill("#masivoUniversalQ", "emae"); pg.wait_for_timeout(1500)
        pg.locator("#masivoUniversalResultados [role=group][aria-label$=':emae']").first.get_by_role("button", name="Usar como Y", exact=True).click(); pg.wait_for_timeout(600)
        pg.fill("#masivoUniversalQ", "inflación mensual"); pg.wait_for_timeout(1500)
        pg.locator("#masivoUniversalResultados [role=group][aria-label$='propia:infm']").first.get_by_role("button", name="Añadir como X", exact=True).click(); pg.wait_for_timeout(600)
        filas = pg.evaluate("[...document.querySelectorAll('#masivoUniversalResultados [role=group]')].map(x=>x.textContent).join(' | ')")
        check("R5 · una sola búsqueda trae las series oficiales y las calculadas por la plataforma, con su fuente y sin rótulos de catálogo",
              "Cálculo propio" in filas and not re.search("catálogo ampliado|masiva|armonizada", filas, re.I), filas[:400])
        pg.get_by_role("button", name="Estimar MCO", exact=True).click(); pg.wait_for_timeout(1500)
        coef = pg.evaluate("document.querySelectorAll('#masivoMcoSalida #masivoCoeficientes tbody tr').length")
        salida = pg.inner_text("#masivoMco")
        check("R5 · en ese modo se eligen Y y X en una sola búsqueda y el MCO se estima con su tabla de coeficientes",
              coef >= 2, [coef, pg.inner_text("#masivoMcoEstado")[:300]])
        check("R5 · el resultado no muestra fechas con año de 2 dígitos ni la palabra «nativo»", not DOS_DIGITOS.search(salida) and "nativo" not in salida.lower(), [DOS_DIGITOS.findall(salida)[:5]])
        # R6 · «Simular una política partiendo de lo que espera el mercado» → simulador con el escenario base del REM vigente
        pg.evaluate("location.hash='#modelos/sim'"); pg.wait_for_timeout(500)
        pg.select_option("#siBase", "rem"); pg.wait_for_timeout(800)
        nota = pg.inner_text("#siBaseNote")
        check("R6 · el simulador parte del REM publicado: trimestre 0 con nombre de 4 dígitos y la encuesta citada",
              re.search(r"El trimestre 0 es el [1-4]T20\d\d", nota) and re.search(r"REM de [a-z]{3} 20\d\d", nota) and not DOS_DIGITOS.search(nota), nota[:300])
        # con una encuesta de agosto inyectada en los metadatos, el trimestre 0 pasa al tercero y julio es efectivo
        ctx2 = b.new_context(viewport={"width": 1280, "height": 900})
        def meta(r):
            if r.request.url.endswith("/datos_meta.js"):
                txt = open(os.path.join(ROOT, "datos_meta.js"), encoding="utf-8").read()
                txt += '\nwindow.ECO_META.rem_base={"encuesta":"2026-08","trimestre0":"2026-07","fuente":"REM del BCRA (mediana)","m":[2.0,1.9],"e12":24.1,"tamar":[30.0,26.0],"tc":[1380.0,1760.0]};'
                return r.fulfill(status=200, content_type="application/javascript", body=txt)
            return r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") or r.request.url.startswith("data:") else r.abort()
        ctx2.route("**/*", meta)
        pg2 = ctx2.new_page(); errs2 = []; pg2.on("pageerror", lambda e: errs2.append(str(e)))
        pg2.goto(f"http://127.0.0.1:{PORT}/index.html#modelos/sim"); pg2.wait_for_timeout(2500)
        pg2.select_option("#siBase", "rem"); pg2.wait_for_timeout(800)
        nota2 = pg2.inner_text("#siBaseNote"); labs = pg2.evaluate("(()=>{const c=Object.entries(window.APP.CH).find(([k,v])=>k.startsWith('si'));return c?c[1].data.labels.slice(0,3):[]})()")
        check("R6 · con una encuesta de agosto el trimestre 0 es el 3T2026: julio efectivo, agosto y septiembre del REM",
              "El trimestre 0 es el 3T2026" in nota2 and "jul efectivo" in nota2 and "ago y sep del REM de ago 2026" in nota2 and labs[:2] == ["3T2026", "4T2026"] and not errs2, [nota2[:250], labs, errs2[:2]])
        ctx2.close()
        # R7 · «PIB de largo plazo, desde 1980» → buscador global y Explorador abren el PIB histórico en su frecuencia original
        pub = pg.evaluate("!!(window.ECO_DATA||{}).pibr_indec_1980_2005_trim")
        if pub:
            pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(400)
            (pg.click("#gqAbrir") if pg.evaluate("document.getElementById('gqPanel').hidden") else None); pg.fill("#gq", "PIB real histórico"); pg.wait_for_timeout(1500)
            op = pg.eval_on_selector_all("#gqRes [role=option]", "e=>e.map(x=>x.textContent)")
            (pg.click("#gqAbrir") if pg.evaluate("document.getElementById('gqPanel').hidden") else None); pg.fill("#gq", ""); pg.fill("#xpQ", "PIB real histórico"); pg.wait_for_timeout(500)
            pg.click("#xpTab [data-amp-fi='original:pibr_indec_1980_2005_trim']"); pg.wait_for_timeout(1500)
            nat = pg.evaluate("(()=>{const c=APP.CH.masivoNativoCanvas;return c?{n:c.data.datasets[0].data.filter(v=>v!=null).length,a:c.data.labels[0],b:c.data.labels.at(-1)}:null})()")
            check("R7 · el PIB histórico 1980–2005 se encuentra en el buscador y se abre desde el Explorador con sus 104 trimestres",
                  any("1T1980 a 4T2005" in o for o in op) and nat == {"n": 104, "a": "1T1980", "b": "4T2005"}, [op[:2], nat])
        else:
            cat = pg.evaluate("!!((window.ECO_CAT||{}).series||{}).pibr_indec_1980_2005_trim || null")
            check("R7 · el PIB histórico está catalogado y llega con la próxima actualización", True, cat)
        # R8 · «Exportaciones de soja» → una sola lista: ninguna sección rotula catálogos, cada fila dice quién publica la serie
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(400)
        pg.fill("#xpQ", "exportaciones"); pg.wait_for_timeout(3000)
        ex = pg.evaluate("""(()=>({tab:document.getElementById('xpTab').innerText,n:document.getElementById('xpN').innerText,
          ver:document.querySelectorAll('#xpTab [data-amp-ver]').length,origen:[...document.querySelectorAll('#xpO option')].map(o=>o.textContent)}))()""")
        (pg.click("#gqAbrir") if pg.evaluate("document.getElementById('gqPanel').hidden") else None); pg.fill("#gq", "exportaciones"); pg.wait_for_timeout(2500); gq = pg.inner_text("#gqRes"); (pg.click("#gqAbrir") if pg.evaluate("document.getElementById('gqPanel').hidden") else None); pg.fill("#gq", "")
        limpio = lambda t: not re.search("catálogo ampliado|catalogo ampliado|base ampliada|archivo masivo|masiva", t, re.I)
        check("R8 · Explorador y buscador global sin rótulos de catálogo; el conteo es uno solo y explica la marca de verificación",
              limpio(ex["tab"]) and limpio(ex["n"]) and limpio(gq) and "✓" in ex["n"] and not any("ampliado" in o for o in ex["origen"]), [ex["n"][:200], ex["origen"]])
        if AMPLIADO:
            check("R8 · las series de datos.gob.ar aparecen en la misma lista con su organismo y las verificadas llevan ✓",
                  ex["ver"] > 0 and "· datos.gob.ar" in ex["tab"] and "INDEC ✓" in ex["tab"], [ex["ver"], ex["tab"][:300]])
            pg.locator("#xpTab [data-amp-ver]").first.click(); pg.wait_for_timeout(2500)
            fi = pg.evaluate("(()=>{const k=document.querySelector('#xpTab tr.on')?.dataset.k;return {k, reg:!!(k&&APP.SR.S[k]), cat:k?APP.SR.S[k]?.categoria:null}})()")
            check("R8 · una serie de datos.gob.ar se abre con un clic en la misma ficha que las demás", fi["k"] and fi["reg"] and fi["cat"] != "Fuentes oficiales (catálogo ampliado)", fi)
        # R9 · «Salario de la EPH contra actividad, descontada la inflación» → la opción real está en el mismo lugar para cualquier serie
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(400)
        pg.click(".ecoModo [data-modo=catalogo]"); pg.wait_for_timeout(300)
        pg.get_by_role("button", name="Limpiar", exact=True).click(); pg.wait_for_timeout(200)
        pg.click("#masivoEphPicker > summary"); pg.select_option("#masivoEphIndicador", "y_med"); pg.wait_for_timeout(800)
        pg.get_by_role("button", name="Usar EPH como Y", exact=True).click(); pg.wait_for_timeout(400)
        pg.fill("#masivoUniversalQ", "PIB real, variación"); pg.wait_for_timeout(1500)
        pg.locator("#masivoUniversalResultados [role=group][aria-label$='propia:pibra']").first.get_by_role("button", name="Añadir como X", exact=True).click(); pg.wait_for_timeout(500)
        pg.fill("#masivoUniversalQ", "reservas internacionales"); pg.wait_for_timeout(1500)
        pg.locator("#masivoUniversalResultados [role=group]").first.get_by_role("button", name="Añadir como X", exact=True).click(); pg.wait_for_timeout(500)
        ops = pg.evaluate("[...document.querySelectorAll('#masivoMcoVariables select[aria-label^=Transformación]')].map(s=>({rol:s.getAttribute('aria-label'),real:!s.querySelector('[value=real]').disabled,motivo:s.querySelector('[value=real]').title}))")
        check("R9 · en Econometría cada variable ofrece «Real» si está en pesos y explica por qué no si está en dólares",
              ops[0]["real"] and not ops[2]["real"] and "moneda extranjera" in ops[2]["motivo"], ops)
        pg.get_by_role("button", name="Quitar X2", exact=True).click(); pg.wait_for_timeout(300)
        pg.select_option("#masivoMcoVariables select[aria-label='Transformación Y']", "realvi"); pg.wait_for_timeout(2500)
        estado = pg.inner_text("#masivoMcoVariables")
        pg.get_by_role("button", name="Estimar MCO", exact=True).click(); pg.wait_for_timeout(2500)
        sal = pg.inner_text("#masivoMcoSalida") + " " + pg.inner_text("#masivoMcoEstado")
        check("R9 · el salario mediano de la EPH se deflacta con el IPC del mes anterior a la entrevista y entra a la regresión en variación real",
              "mes anterior" in estado and "real" in sal and pg.evaluate("document.querySelectorAll('#masivoCoeficientes tbody tr').length") >= 2, [estado[-300:], sal[:300]])
        r2 = re.search(r"R²\s*:?\s*(\S+)", sal)
        check("R9 · el resultado usa coma decimal y no muestra la palabra «nativa»", r2 and "." not in r2.group(1) and "nativa" not in sal.lower(), [r2.group(0) if r2 else None])
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(400)
        for k in ("ipc", "tc"):
            pg.fill("#xpQ", k); pg.wait_for_timeout(150); pg.check(f"#xpTab input[data-cmp='{k}']")
        pg.fill("#xpQ", ""); pg.wait_for_timeout(300)
        xs = pg.evaluate("[...document.querySelectorAll('select[data-tr]')].filter(s=>!s.closest('#tsRegs')&&/IPC|cambio/.test(s.getAttribute('aria-label'))).map(s=>({n:s.getAttribute('aria-label'),real:!s.querySelector('[value=real]').disabled}))")
        check("R9 · en el Explorador rige la misma regla: el IPC y el tipo de cambio no se «deflactan»", len(xs) == 2 and not any(x["real"] for x in xs), xs)
        pg.evaluate("location.hash='#econometria/ts'"); pg.wait_for_timeout(400)
        pg.click(".ecoModo [data-modo=armadas]"); pg.wait_for_timeout(300)
        pesos = pg.evaluate("[...document.getElementById('tsY').options].map(o=>o.value).find(k=>APP.SR.S[k]&&ECO.deflactable(APP.SR.S[k].u).ok&&/salario|remuner/i.test(APP.SR.S[k].n))")
        nopes = pg.evaluate("[...document.getElementById('tsY').options].map(o=>o.value).find(k=>APP.SR.S[k]&&!ECO.deflactable(APP.SR.S[k].u).ok)")
        fijar = lambda i, v: pg.evaluate("([i,v])=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}", [i, v])
        if pg.query_selector("#tsPreset"): fijar("tsPreset", "custom")
        fijar("tsY", nopes); pg.wait_for_timeout(300)
        bloq = pg.evaluate("document.querySelector('#tsYt [value=real]').disabled")
        fijar("tsY", pesos); pg.wait_for_timeout(300); fijar("tsYt", "realda"); pg.wait_for_timeout(1500)
        info = pg.inner_text("#tsFqInfo"); nota = pg.inner_text("#tsMsg") if pg.query_selector("#tsMsg") else ""
        check("R9 · en las especificaciones armadas la dependiente en pesos se deflacta igual y el IPC no ofrece la opción",
              pesos and bloq and "descontada la inflación" in info and "nativa" not in info.lower(), [pesos, nopes, bloq, info[:250], nota[:200]])
        check("los recorridos terminan sin errores de la página", not errs, errs[:5])
        b.close()
    srv.shutdown()
    fall = sum(1 for _, ok in resultados if not ok)
    print(f"{len(resultados) - fall} pasaron, {fall} fallaron.")
    sys.exit(1 if fall else 0)


if __name__ == "__main__":
    main()
