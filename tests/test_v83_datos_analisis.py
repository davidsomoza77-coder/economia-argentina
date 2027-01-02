"""v83 · Datos para graficar y armar variables, y el pase a Análisis.
  1. Tipo de gráfico por serie (línea, barras o área), «Todo en un gráfico, con dos ejes» (barras y líneas combinadas), escala
     logarítmica con su aviso; todo queda en la especificación y vuelve al restaurarla.
  2. Comparaciones frecuentes abren en 10 años (la hiperinflación de 1989 no aplasta el gráfico).
  3. Nueva serie con dos de las elegidas (brecha, cociente, diferencia...) con el motor de fórmulas.
  4. «Abrir en Análisis» lleva a la regresión con series (la misma que se arma desde Análisis): series, transformación, frecuencia
     y muestra del comparador; las transformaciones que Análisis no calcula igual entran ya calculadas.
  5. «Limpiar» en el comparador y en la regresión con series, sin recargar la página.
Uso: python tests/test_v83_datos_analisis.py   (Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V83", "8776"))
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
    local = lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith(("data:", "blob:")) else q.abort()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1300, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(60000); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#observatorio/cat"); pg.wait_for_function("!!(window.APP && APP.xpRestaurar && APP.constructor && APP.constructor.desdeDatos)", timeout=60000); pg.wait_for_timeout(1500)
        ds = "APP.CH.xpChart.data.datasets.map(d=>({l:d.label,t:d.type||'line',a:d.yAxisID,f:!!d.fill}))"
        # ---- 1
        pg.evaluate("APP.xpRestaurar({version:2,frecuencia:'M',meses:120,series:[{k:'tc',tr:'niv'},{k:'infa',tr:'niv'}]})"); pg.wait_for_timeout(500)
        sep = pg.evaluate("[" + ds + ", document.getElementById('xpPaneles').children.length]")
        pg.select_option("#xpEsc", "comb"); pg.wait_for_timeout(500)
        comb = pg.evaluate("[" + ds + ", document.getElementById('xpPaneles').children.length, APP.CH.xpChart.options.scales.x.offset]")
        ok("1 · «Todo en un gráfico»: el nivel y la tasa van juntos, cada uno en su eje, la tasa en barras y el nivel en línea",
           sep[1] == 1 and comb[1] == 0 and [d["t"] for d in comb[0]] == ["line", "bar"] and {d["a"] for d in comb[0]} == {"y0", "y1"} and comb[2] is True, [sep, comb])
        pg.select_option("#xpSel .xr[data-k='tc'] [data-tipo]", "area"); pg.select_option("#xpSel .xr[data-k='infa'] [data-tipo]", "line"); pg.wait_for_timeout(400)
        tipos = pg.evaluate(ds)
        ok("1 · el tipo de gráfico se elige por serie (área y línea)", tipos[0]["f"] and tipos[0]["t"] == "line" and tipos[1]["t"] == "line" and not tipos[1]["f"], tipos)
        pg.select_option("#xpSel .xr[data-k='infa'] [data-tipo]", "bar"); pg.check("#xpLog"); pg.wait_for_timeout(500)
        lg = pg.evaluate("[APP.CH.xpChart.options.scales.y0.type, APP.CH.xpChart.options.scales.y1.type, document.getElementById('xpLogEst').textContent, document.getElementById('xpLogEst').hidden]")   # v84: la escala aplicada se dice debajo de la casilla
        ok("1 · escala logarítmica en el eje de la línea; el eje con barras queda lineal y el aviso lo explica a la vista",
           lg[0] == "logarithmic" and lg[1] != "logarithmic" and "(tiene barras)" in lg[2] and "logarítmica en" in lg[2] and not lg[3], lg)
        sp = pg.evaluate("APP.xpEstado()")
        pg.evaluate("APP.xpLimpiar()"); pg.wait_for_timeout(300)
        pg.evaluate("sp => APP.xpRestaurar(sp)", sp); pg.wait_for_timeout(500)
        back = pg.evaluate("[" + ds + ", document.getElementById('xpEsc').value, document.getElementById('xpLog').checked, document.querySelector(\"#xpSel .xr[data-k='tc'] [data-tipo]\").value]")
        ok("1 · tipos, escalas y logaritmo quedan en la especificación y vuelven al restaurarla",
           sp.get("grafico") == {"tipos": {"tc": "area", "infa": "bar"}, "escalas": "comb", "log": True} and back[1] == "comb" and back[2] is True and back[3] == "area" and back[0][1]["t"] == "bar", [sp.get("grafico"), back])
        # ---- 5 (comparador)
        pg.click("#xpLimpiar"); pg.wait_for_timeout(400)
        lim = pg.evaluate("[APP.xpEstado(), document.getElementById('xpEsc').value, document.getElementById('xpLog').checked, document.getElementById('xpLimpiar').hidden, !!APP.CH.xpChart, document.getElementById('xpSel').textContent]")
        ok("5 · «Limpiar» deja el comparador vacío y con los valores de siempre, sin recargar", lim[0] is None and lim[1] == "un" and lim[2] is False and lim[3] and not lim[4] and "Agregá" in lim[5], lim)
        # ---- 3
        pg.evaluate("APP.xpRestaurar({version:2,frecuencia:'M',meses:60,series:[{k:'ccl',tr:'niv'},{k:'tc',tr:'niv'}]})"); pg.wait_for_timeout(500)
        vis = pg.evaluate("[!document.getElementById('xpComb').hidden, [...document.querySelectorAll('#xpCombOp option')].map(o=>o.value)]")
        pg.select_option("#xpCombOp", "brecha"); pg.click("#xpCombOk"); pg.wait_for_timeout(700)
        br = pg.evaluate("""(()=>{const S=APP.SR.S,k='fx_brecha_ccl_tc',s=S[k];if(!s)return {msg:document.getElementById('xpCombMsg').textContent,ks:Object.keys(S).filter(x=>/^fx_/.test(x))};let i=s.v.length-1;while(i>0&&(s.v[i]==null||S.ccl.v[i]==null||S.tc.v[i]==null))i--;
          return {u:s.u,en:APP.xpEstado().series.map(z=>z.k).includes(k),v:s.v[i],esp:(S.ccl.v[i]/S.tc.v[i]-1)*100,msg:document.getElementById('xpCombMsg').textContent}})()""")
        ok("3 · «Nueva serie con las elegidas»: la brecha del CCL contra el mayorista se crea, se agrega al comparador y coincide con la cuenta",
           vis[0] and vis[1] == ["div", "brecha", "resta", "suma", "prod"] and br and br.get("en") and br["u"] == "%" and abs(br["v"] - br["esp"]) < 1e-9 and "Mis fórmulas" in br["msg"], [vis, br])
        # ---- 4
        pg.evaluate("APP.xpLimpiar()")
        pg.evaluate("APP.xpRestaurar({version:2,frecuencia:'T',meses:0,series:[{k:'pibr',tr:'vi'},{k:'capital_fijo_real_indec',tr:'b100'}]})"); pg.wait_for_timeout(600)
        comun = pg.evaluate("(()=>{const z=APP.E.aplicarEspec(APP.xpEstado(),APP.SR,window.ECO_CAT);return z.comun.length})()")
        pg.click("#xpEco"); pg.wait_for_function("document.getElementById('cmDesdeDatos') && !document.getElementById('cmDesdeDatos').hidden", timeout=30000); pg.wait_for_timeout(1500)
        an = pg.evaluate("""(()=>{const st=APP.constructor.estado();return {h:location.hash,met:document.getElementById('ecoMet').value,vars:st.vars.map(v=>v.base+'|'+v.tr),y:st.reg.y,x:Object.keys(st.reg.x).length,frec:st.frec,
          est:document.getElementById('cmEstado').textContent,rec:[...document.querySelectorAll('#cmVars .cmRec')].map(e=>e.textContent).join(' '),nota:document.getElementById('cmDesdeDatos').textContent,res:!document.getElementById('cmRes').hidden,se:st.reg.se,limpiar:!document.getElementById('cmLimpiar').hidden}})()""")
        ok("4 · «Abrir en Análisis» abre la regresión con series (la misma de Análisis) con la dependiente, la explicativa y la frecuencia del comparador",
           an["h"] == "#econometria/mod" and an["met"] == "mod:series" and len(an["vars"]) == 2 and an["x"] == 1 and an["frec"] == "T" and an["res"] and an["se"] == "hac", an)
        ok("4 · la variación interanual entra como transformación de Análisis y el índice 100 entra ya calculado, con aviso",
           an["vars"][0] == "orig|vi" and an["vars"][1] == "orig|niv" and "ya aplicada" in an["nota"] and "índice" in an["rec"], an)   # v84: cómo llegó cada serie se dice en su fila
        ok("4 · la muestra es la común del comparador", an["est"].startswith(str(comun) + " observaciones"), [comun, an["est"]])
        # desde Análisis se cambian los errores y el modelo como siempre
        pg.select_option("#cmSe", "clasico") if pg.locator("#cmSe").count() else None
        # ---- 5 (Análisis)
        pg.click("#cmLimpiar"); pg.wait_for_timeout(500)
        la = pg.evaluate("(()=>{const st=APP.constructor.estado();return [st.vars.length,document.getElementById('cmRes').hidden,document.getElementById('cmEstado').textContent,document.getElementById('cmLimpiar').hidden,document.getElementById('cmDesdeDatos').hidden,st.frec]})()")
        ok("5 · «Limpiar» en la regresión con series vuelve a foja cero sin recargar", la == [0, True, "", True, True, "auto"], la)
        pg.evaluate("APP.constructor.cargarVariables([['infm','orig|niv'],['dep','orig|niv']])"); pg.wait_for_timeout(1200)
        ok("5 · después de limpiar se arma otro modelo normalmente", pg.evaluate("APP.constructor.estado().vars.length") == 2 and "observaciones" in pg.inner_text("#cmEstado"), pg.inner_text("#cmEstado"))
        # ---- 2
        pg.goto(BASE + "#observatorio/cat/comparaciones"); pg.wait_for_timeout(4000)
        bt = pg.locator("button", has_text="Ver series en el explorador")
        if bt.count():
            bt.first.click(); pg.wait_for_timeout(1200)
            r10 = pg.evaluate("[...document.querySelectorAll('#xpR button[aria-pressed=true]')].map(b=>b.dataset.r)")
        else:
            r10 = None
        ok("2 · una comparación frecuente abre en el comparador con la ventana de 10 años", r10 == ["120"], r10)
        ok("sin errores de página", not errs, errs[:3])
        b.close()
    srv.shutdown()
    fallas = sum(1 for c, _ in R if not c)
    print(f"{len(R) - fallas} pasaron, {fallas} fallaron")
    sys.exit(1 if fallas else 0)


if __name__ == "__main__":
    main()
