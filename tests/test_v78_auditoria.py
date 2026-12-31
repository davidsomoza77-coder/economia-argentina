"""v78 · auditoría técnica v61 (casos 01 a 10) y pedidos de la dirección del 31/12/2026.
Cálculo (Node y LibreOffice):
  01 ARDL: la estabilidad se juzga con el radio de la matriz compañera, no con |Σφ| < 1; sin convergencia no hay efecto de largo plazo.
  02 Valuación en Excel: con g ≥ WACC (o WACC cero) el valor a la fecha, el patrimonio y el precio quedan bloqueados.
  04 Fechas: cada flujo se cobra en el aniversario del cierre; el día anterior está pendiente, el mismo día ya se cobró.
  05 Informes: una brecha cambiaria que baja se describe como reducción en puntos porcentuales, no como «el nivel sigue subiendo».
  06 Oferta y demanda agregadas con expectativas racionales: precio esperado igual al realizado y producto Yn − θ·ln(1 + margen).
  08 REM: la base toma el tercer mes de la encuesta si viene.
  09 Valuación: el año base tiene que coincidir con el año del cierre del balance.
  10 Carátula de la valuación: la fecha efectiva de la valuación, y la emisión aparte.
Navegador:
  03 El WACC en pesos no se puede cargar en una valuación en euros.  07 Stackelberg en el caso de esquina.
  Botones secundarios con fondo celeste, tarjetas con fondo propio y título con aclaración liviana, filas de tarjetas sin huecos,
  ocho tarjetas en Dólar hoy, doce comparaciones frecuentes, negativos en rojo en Indicadores clave, cabecera más baja con el
  grabado entero, dispersión con la recta después de estimar y regresión por cuantiles en un hilo aparte.
Uso: python tests/test_v78_auditoria.py   (requiere Node, Playwright y LibreOffice; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, json, subprocess, tempfile, shutil, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V78", "8773"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


NODE = r"""
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = process.argv[1], OUT = process.argv[2];
const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Map, Set, isFinite, isNaN, parseFloat, parseInt, TextEncoder, Intl, crypto: require("crypto").webcrypto };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
["data.js", "catalogo.js", "nucleo_series.js", "core.js", "core2.js", "core3.js", "core4.js", "core5.js", "core6.js", "esquemas.js", "contrato.js", "informes.js", "datos_meta.js", "manifiesto_datos.js", "empresas.js", "valuacion.js", "constructor_motor.js"].forEach(load);
const E = ctx.ECO, V = E.valuacion, C = ctx.ECO_CONSTRUCTOR, out = {};
// 01
out.ardl = [[-0.9, -0.6], [-0.8, 0.4], [0.5, 0.5], [0.95]].map(p => { const e = C.estabilidadArdl(p); return { radio: e.radio, estado: e.estado, estable: e.estable, suma: p.reduce((a, b) => a + b, 0) }; });
// 04 y 09
const plano = () => { const v = V.ejemplo(); v.anio_base = 2023; v.base = { ventas: 200, costos: 100, amort: 0, intereses: 0, impuesto: 0, capex: 0, ct: null, ct_anterior: null };
  Object.assign(v.supuestos, { g_ventas: 0, g_costos: 0, g_amort: 0, g_intereses: 0, g_capex: 0, g_lp: 0, wacc: 10, t_base: 0, t1: 0, t: 0, ct_pct: 0, anios: 3, fecha_balance: "2023-12-31" }); v.acciones = 1; v.moneda = "ARS"; v.unidad = "millones de pesos"; return v; };
out.fechas = ["2023-12-31", "2024-12-29", "2024-12-30", "2024-12-31", "2025-01-01"].map(d => { const v = plano(); v.supuestos.fecha_valuacion = d; const r = V.calcular(v); return { d, valor: r.valor, dev: r.flujos_devengados }; });
{ const v = plano(); v.anio_base = 2024; v.supuestos.fecha_balance = "2024-02-29"; out.bisiesto = ["2025-02-27", "2025-02-28"].map(d => { v.supuestos.fecha_valuacion = d; const r = V.calcular(v); return { d, valor: r.valor, cobro: r.fechas_cobro[0] }; }); }
{ const a = V.ejemplo(); a.anio_base = 2024; out.anio = V.validar(a); }
// planillas para LibreOffice: la válida (cierre 31/12/2023, valuación 30/12/2024) y la misma para editar
{ const v = plano(); v.supuestos.fecha_valuacion = "2024-12-30"; const r = V.calcular(v); fs.writeFileSync(path.join(OUT, "valida.xlsx"), Buffer.from(V.xlsx(v, r))); out.xlsValor = r.valor; out.xlsPrecio = r.por_accion; }
// 10
{ const v = V.ejemplo(), r = V.calcular(v); const pdf = Buffer.from(V.pdf(v, r, null)).toString("latin1"); out.caratula = { val: pdf.includes("Valuaci\\363n al 31 de diciembre de 2018") || pdf.includes("Valuaci\xf3n al 31 de diciembre de 2018"), emi: pdf.includes("Emitido el "), datos: /Datos al \d+ de [a-z]+ de 2026/.test(pdf) }; }
// 05
const fila = (serie, a, v) => ({ nombre: "Brecha con el contado con liquidación", analisis: { serie, transformacion: "niv" }, valor: v, anterior: a });
out.brecha = E.lecturaResumen(fila("brccl", 6.4521, 4.6624));
out.brechaCruce = E.lecturaResumen(fila("brccl", 1.2, -0.8));
out.crec = [[2, -1], [-1, 2], [2, 1]].map(([a, v]) => E.lecturaResumen({ nombre: "X", analisis: { serie: "infa", transformacion: "niv" }, valor: v, anterior: a }));
// 06
{ const OAB = { c0: 10, c: 0.6, T: 20, I0: 30, b: 2, G: 20, M: 42, k: 0.5, h: 2, Yn: 100 }; const r = E.oada({ ...OAB, theta: 20, exp: "rac" }, { k: "mu", z: 10, temp: false }, 30), f = r.path[30], m = r.path[1];
  out.oada = { Y30: f.Y, Pe30: f.Pe, P30: f.P, Y1: m.Y, Pe1: m.Pe, P1: m.P }; }
fs.writeFileSync(path.join(OUT, "r.json"), JSON.stringify(out));
"""


def calculo():
    tmp = tempfile.mkdtemp(prefix="ecoarg_v78_")
    try:
        p = subprocess.run(["node", "-e", NODE, ROOT, tmp], capture_output=True, text=True, timeout=300)
        if p.returncode:
            ok("cálculo en Node", False, p.stderr[-1500:]); return
        o = json.load(open(os.path.join(tmp, "r.json")))
        a = o["ardl"]
        ok("01 · ARDL (−0,9; −0,6): suma −1,5 pero raíces de módulo 0,7746, converge", abs(a[0]["radio"] - 0.6 ** 0.5) < 1e-9 and a[0]["estable"], a[0])
        ok("01 · ARDL (−0,8; 0,4): suma −0,4 con |Σφ| < 1, pero radio 1,1483: explosivo y sin equilibrio", abs(a[1]["radio"] - (0.8 + (0.64 + 1.6) ** 0.5) / 2) < 1e-9 and a[1]["estado"] == "explosivo" and not a[1]["estable"], a[1])
        ok("01 · ARDL (0,5; 0,5): raíz unitaria", a[2]["estado"] == "raíz unitaria" and not a[2]["estable"], a[2])
        f = {x["d"]: x for x in o["fechas"]}
        ok("04 · cierre 31/12/2023, flujo 100 y WACC 10%: al cierre vale 1.000 aunque 2024 sea bisiesto", abs(f["2023-12-31"]["valor"] - 1000) < 1e-9, f["2023-12-31"])
        ok("04 · el 30/12/2024 el cobro del 31/12 sigue pendiente (1.099,71) y el 31/12 ya se cobró (1.000); el 01/01 da 1.000,26",
           abs(f["2024-12-30"]["valor"] - 1100 / 1.1 ** (1 / 366)) < 1e-6 and f["2024-12-30"]["dev"] == 0 and abs(f["2024-12-31"]["valor"] - 1000) < 1e-9 and f["2024-12-31"]["dev"] == 1
           and abs(f["2025-01-01"]["valor"] - 1000 * 1.1 ** (1 / 365)) < 1e-6 and f["2024-12-29"]["valor"] < f["2024-12-30"]["valor"], o["fechas"])
        b = o["bisiesto"]
        ok("04 · cierre al 29/02/2024: el primer cobro es el 28/02/2025 (como FECHA.MES); el día anterior está pendiente y ese día ya se cobró",
           b[0]["cobro"] == "2025-02-28" and b[0]["valor"] > 1099 and abs(b[1]["valor"] - 1000) < 1e-9, b)
        ok("09 · el año base 2024 con el cierre al 31/12/2018 no se acepta", any("no coincide con el año del cierre" in e for e in o["anio"]), o["anio"])
        c = o["caratula"]
        ok("10 · la carátula de la valuación de ejemplo dice «Valuación al 31 de diciembre de 2018» y la emisión aparte, sin «Datos al» de hoy", c["val"] and c["emi"] and not c["datos"], c)
        ok("05 · la brecha CCL que baja de 6,45% a 4,66% se lee «se redujo 1,79 puntos porcentuales», sin «el nivel sigue subiendo»",
           "se redujo 1,79 puntos porcentuales, de 6,45% a 4,66%" in o["brecha"] and "sigue subiendo" not in o["brecha"], o["brecha"])
        ok("05 · una brecha que cruza cero lo dice", "quedó por debajo del oficial" in o["brechaCruce"], o["brechaCruce"])
        ok("05 · tasas de crecimiento: los cambios de signo se describen como tales", "Pasa de crecer a caer" in o["crec"][0] and "Pasa de caer a crecer" in o["crec"][1] and "desaceleración" in o["crec"][2], o["crec"])
        d = o["oada"]
        import math
        ok("06 · margen permanente de +10%, θ = 20, expectativas racionales: Y30 = 100 − 20·ln(1,10) y precio esperado igual al realizado, desde el impacto",
           abs(d["Y30"] - (100 - 20 * math.log(1.1))) < 1e-6 and abs(d["Pe30"] - d["P30"]) < 1e-9 and abs(d["Pe1"] - d["P1"]) < 1e-9 and abs(d["Y1"] - d["Y30"]) < 1e-6, d)
        sys.path.insert(0, ROOT)
        import rem_base
        rb = rem_base.desde_planilla(open(os.path.join(ROOT, "tests/datos_indec/rem_encuestas_ago_nov_2026.xlsx"), "rb").read())
        ok("08 · la base del REM trae el tercer mes de la encuesta cuando viene (tres pronósticos mensuales)", len(rb["m"]) == 3 and rb["m"][0] == 1.8, rb["m"])
        libre(tmp, o)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def libre(tmp, o):
    """02 y 04 en la planilla: se recalcula con LibreOffice la válida y una con g = WACC."""
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        ok("02 · LibreOffice disponible para recalcular la planilla", False, "no hay soffice"); return
    import openpyxl
    src = os.path.join(tmp, "valida.xlsx"); wb = openpyxl.load_workbook(src); ws = wb.active
    fila = {str(ws.cell(r, 1).value): r for r in range(1, ws.max_row + 1) if ws.cell(r, 1).value}
    rG, rW = fila["Tasa de largo plazo"], fila["WACC"]
    ws.cell(rG, 2).value = 0.10; wb.save(os.path.join(tmp, "g_igual.xlsx"))
    wb = openpyxl.load_workbook(src); wb.active.cell(rW, 2).value = 0; wb.save(os.path.join(tmp, "wacc_cero.xlsx"))
    sal = os.path.join(tmp, "calc"); os.makedirs(sal, exist_ok=True)
    perfil = "file://" + os.path.join(tmp, "perfil")
    p = subprocess.run([soffice, "-env:UserInstallation=" + perfil, "--headless", "--calc", "--convert-to", "xlsx", "--outdir", sal] + [os.path.join(tmp, f) for f in ("valida.xlsx", "g_igual.xlsx", "wacc_cero.xlsx")],
                       capture_output=True, text=True, timeout=240)
    def val(nombre, etiqueta):
        w = openpyxl.load_workbook(os.path.join(sal, nombre), data_only=True).active
        for r in range(1, w.max_row + 1):
            if str(w.cell(r, 1).value or "").startswith(etiqueta): return w.cell(r, 2).value
        return "sin fila"
    try:
        v0, p0 = val("valida.xlsx", "Valor a la fecha de valuación"), val("valida.xlsx", "Valor por acción")
        ok("04 · la planilla recalculada con LibreOffice da el mismo valor que la plataforma con un cobro pendiente al día siguiente (1.099,71)",
           isinstance(v0, (int, float)) and abs(v0 - o["xlsValor"]) < 1e-6 and abs(p0 - o["xlsPrecio"]) < 1e-6, (v0, o["xlsValor"], p.stderr[-300:]))
        for f, que in (("g_igual.xlsx", "g = WACC"), ("wacc_cero.xlsx", "WACC cero")):
            v, pa, pt, ctl = val(f, "Valor a la fecha de valuación"), val(f, "Valor por acción"), val(f, "Valor del patrimonio"), val(f, "Valor por acción igual al de la plataforma")
            ok(f"02 · con {que} la planilla no da valor, patrimonio ni precio, y el control lo avisa",
               not isinstance(v, (int, float)) and not isinstance(pa, (int, float)) and not isinstance(pt, (int, float)) and str(ctl).startswith("sin valor"), (v, pt, pa, ctl))
    except Exception as e:  # noqa: BLE001
        ok("02 · lectura de las planillas recalculadas", False, repr(e) + " " + p.stderr[-400:])


def navegador():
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
            pg = ctx.new_page(); pg.set_default_timeout(60000); pg.on("pageerror", lambda e: errs.append(str(e)))
            return ctx, pg
        ctx, pg = nueva(1300); pg.goto(BASE + "#observatorio"); pg.wait_for_timeout(3500)
        # cabecera
        hd = pg.evaluate("(()=>{const h=document.getElementById('modHead'),i=h.querySelector('.mh-ilus'),s=getComputedStyle(i),r=i.getBoundingClientRect();return {alto:Math.round(h.getBoundingClientRect().height),size:s.backgroundSize,ratio:r.width/r.height,img:s.backgroundImage}})()")
        ok("cabecera · más baja (hasta 125 px a 1300 de ancho) y el grabado entero, en su proporción (2435 × 400)", hd["alto"] <= 125 and hd["size"] == "contain" and abs(hd["ratio"] - 2435 / 400) < 0.05 and "cabecera_1" in hd["img"], hd)
        neg = pg.evaluate("(()=>{const v=[...document.querySelectorAll('#coyLista .vv.malo')];return v.map(x=>getComputedStyle(x).color)})()")
        ok("Indicadores clave · los valores negativos (marcados como en el modo noche) van en rojo de día", all(c == "rgb(179, 38, 30)" for c in neg), neg)
        # botones y tarjetas
        bt = pg.evaluate("(()=>{const b=document.getElementById('pjOpen'),a=document.getElementById('ayudaBtn'),t=document.querySelector('main section.on .tile:not(.lienzo .tile)');const g=e=>e?getComputedStyle(e):{};return {pj:g(b).backgroundColor,ay:g(a).backgroundColor,rad:g(b).borderRadius,tile:t?g(t).backgroundColor:null}})()")
        ok("botones secundarios con fondo celeste claro y esquinas rectas; tarjetas con fondo propio, distinto del blanco", bt["pj"] == "rgb(227, 237, 245)" and bt["ay"] == "rgb(227, 237, 245)" and bt["rad"] == "0px" and bt["tile"] == "rgb(237, 244, 249)", bt)
        # Dólar hoy
        pg.evaluate("location.hash='#finanzas/cot'"); pg.wait_for_timeout(3000)
        dv = pg.evaluate("(()=>{const g=document.getElementById('dvTiles'),t=[...g.querySelectorAll(':scope > .tile')];return {n:t.length,cols:+g.dataset.cols,par:!!g.querySelector('.l .l-par'),lista:g.querySelectorAll('ul.t-lista').length,tit:t.map(x=>x.querySelector('.l').textContent.trim())}})()")
        ok("Dólar hoy · ocho tarjetas en dos filas completas (cinco cotizaciones, canje, dólar futuro y tipo de cambio real), con el detalle en lista y la aclaración entre paréntesis aparte",
           dv["n"] == 8 and dv["cols"] == 4 and dv["par"] and dv["lista"] >= 7 and any(t.startswith("Canje") for t in dv["tit"]) and any(t.startswith("Dólar futuro") for t in dv["tit"]), dv)
        # grillas sin huecos en vistas con tarjetas
        hue = []
        for hsh in ("#finanzas/rf", "#finanzas/cur", "#microdatos/ing", "#observatorio/fm", "#observatorio/prov", "#modelos/islm", "#empresas/valuacion"):
            pg.evaluate(f"location.hash='{hsh}'"); pg.wait_for_timeout(2200)
            hue += pg.evaluate("""(h=>[...document.querySelectorAll('main section.on .tiles')].filter(g=>g.offsetParent&&getComputedStyle(g).display==='grid'&&!(g.parentElement&&g.parentElement.classList.contains('lienzo'))&&g.id!=='coyTiles').map(g=>{const k=[...g.children].flatMap(x=>getComputedStyle(x).display==='contents'?[...x.children]:[x]).filter(x=>x.getClientRects().length).length,c=getComputedStyle(g).gridTemplateColumns.split(' ').length;return {h,id:g.id,k,c,vac:(c-k%c)%c}}).filter(x=>x.k>1&&x.vac>0&&x.vac>=x.c/2))""", hsh)
        ok("filas de tarjetas · en Renta fija, Monitor, Ingresos, Fiscal, Regiones, IS-LM y Valuación no queda media fila vacía", not hue, hue)
        pg.evaluate("location.hash='#finanzas/rf'"); pg.wait_for_timeout(2200)
        ok("Renta fija · ocho tarjetas en el resumen de la curva", pg.evaluate("document.querySelectorAll('#ycTiles > .tile').length") == 8, pg.evaluate("document.querySelectorAll('#ycTiles > .tile').length"))
        pg.evaluate("location.hash='#microdatos/ing'"); pg.wait_for_timeout(3500)
        ni = pg.evaluate("[...document.querySelectorAll('#mdTiles > .tile')].filter(x=>x.getClientRects().length).map(x=>x.querySelector('.l').textContent.trim())")
        ok("Ingresos y desigualdad · cuatro tarjetas, con la participación del 10% de mayores ingresos", len(ni) == 4 and any("10% de mayores ingresos" in t for t in ni), ni)
        # comparaciones frecuentes
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(2500)
        nc = pg.evaluate("(()=>{const s=document.getElementById('obsTema');return s?[...s.options].map(o=>o.textContent):[]})()")
        ok("Comparaciones frecuentes · doce comparaciones (antes cuatro)", len(nc) == 12 and "Empleo registrado y actividad" in nc, nc)
        # Stackelberg en la esquina
        pg.evaluate("location.hash='#modelos/olig'"); pg.wait_for_timeout(2500)
        pg.evaluate("(()=>{const s=document.getElementById('olM');s.value='stk';s.dispatchEvent(new Event('change',{bubbles:true}));for(const [i,v] of [['olA',40],['olC1',60],['olC2',0]]){const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}})()"); pg.wait_for_timeout(600)
        tx = pg.inner_text("#olMsg")
        ok("07 · Stackelberg con el líder afuera (a = 40, c1 = 60, c2 = 0): dice que mover primero no da ventaja y no que el líder produce más", "no le da ninguna ventaja" in tx and "produce más que en Cournot" not in tx, tx[:400])
        pg.evaluate("(()=>{for(const [i,v] of [['olA',100],['olC1',10],['olC2',10]]){const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}})()"); pg.wait_for_timeout(600)
        tx = pg.inner_text("#olMsg")
        ok("07 · con costos iguales e interior se conserva la explicación habitual", "produce más que en Cournot" in tx and "el precio baja" in tx, tx[:400])
        # Análisis: dispersión
        pg.evaluate("location.hash='#econometria'"); pg.wait_for_timeout(3000)
        pg.click("[data-cm-ejemplo]"); pg.wait_for_function("!!(window.APP.CH&&APP.CH.cmDisp)", timeout=60000)
        ds = pg.evaluate("(()=>{const c=APP.CH.cmDisp,d=c.data.datasets,h=document.querySelector('[data-cm-disp] .cm-disp');const r=h.getBoundingClientRect();return {n:d[0].data.length,l:d[1].data.length,vis:!!h.offsetParent&&r.height>200,t:h.querySelector('h4').textContent}})()")
        ok("e · al estimar, el gráfico de dispersión con la recta de la regresión aparece sin desplegar nada", ds["n"] >= 30 and ds["l"] == 2 and ds["vis"] and "Dispersión" in ds["t"], ds)
        # cuantiles en un hilo aparte
        ok("cuantiles · la regresión por cuantiles tiene un hilo propio (Web Worker) para no congelar la página", pg.evaluate("(()=>{const w=APP.trabajadorCuantiles&&APP.trabajadorCuantiles();return !!w&&typeof w.postMessage==='function'})()"))
        # 03 moneda
        pg.evaluate("location.hash='#empresas/valuacion'"); pg.wait_for_timeout(2500)
        pg.evaluate("(()=>{const b=[...document.querySelectorAll('#vaInicio button, #vaInicio .tile, #vaInicio [data-va]')].find(x=>/ejemplo/i.test(x.textContent));if(b)(b.querySelector('button')||b).click()})()"); pg.wait_for_timeout(1500)
        mon = pg.evaluate("(()=>{const s=document.getElementById('vwMon');if(!s)return null;const d=s.closest('details');if(d)d.open=true;s.value='ARS';s.dispatchEvent(new Event('change',{bubbles:true}));return {dis:document.getElementById('vwUsar').disabled,txt:document.getElementById('vwRes').innerText}})()")
        ok("03 · en la valuación en euros, el WACC en pesos corrientes no se puede cargar y se explica por qué", bool(mon) and mon["dis"] and "están en euros" in mon["txt"], mon)
        ok("sin errores de JavaScript en el recorrido", not errs, errs[:3])
        b.close()
    srv.shutdown()


def main():
    calculo()
    navegador()
    n = sum(1 for c, _ in R if c)
    print(f"\n{n} pasaron, {len(R) - n} fallaron")
    sys.exit(0 if n == len(R) else 1)


if __name__ == "__main__":
    main()
