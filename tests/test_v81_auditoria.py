"""v81 · auditoría técnica de la versión 80 (N01 a N08).
  N01 Valuación: la moneda tiene su propio campo; un WACC cargado en otra moneda se quita al cambiarla y no hay precio ni PDF ni Excel.
  N02 Excel: ventas, costos, amortizaciones, intereses e impuesto del año base son obligatorios y numéricos (un cero escrito vale).
  N03 Excel: el cierre vacío se toma al 31/12 del año base; con texto o de otro año no hay precio.
  N04 Pronóstico AR: la muestra corta retira gráfico, bandas y captura; al ampliarla vuelve.
  N05 Portafolio: con una matriz imposible o singular no queda la frontera anterior.
  N06 AR y ARDL: el mismo criterio de estabilidad; cerca de 1 se aclara y no se lo presenta como contraste.
  N07 Monitor: el origen de cada casa es el de su dato (cierre, en vivo o copia de respaldo), igual que en Dólar hoy.
  N08 ARDL: el radio es preciso también con raíces repetidas.
Uso: python tests/test_v81_auditoria.py   (Node, LibreOffice y Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, json, glob, shutil, tempfile, subprocess, threading, http.server, socketserver, datetime as dt
from fractions import Fraction
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V81", "8774"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


NODE = r"""
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = process.argv[1], OUT = process.argv[2];
const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Map, Set, isFinite, isNaN, parseFloat, parseInt, TextEncoder, Intl, BigInt, DataView, ArrayBuffer, Uint8Array };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
["core.js", "core2.js", "core7.js", "informes.js", "empresas.js", "valuacion.js", "constructor_motor.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f }));
const E = ctx.ECO, V = E.valuacion, C = ctx.ECO_CONSTRUCTOR, out = {};
// N01: validación de la moneda del WACC
{ const v = V.ejemplo(); v.supuestos.wacc_moneda = "USD"; out.n01 = { choque: V.calcular(v).err || null };
  v.supuestos.wacc_moneda = "EUR"; out.n01.igual = V.calcular(v).por_accion; }
// N02 y N03: libro del ejemplo Amadeus
{ const v = V.ejemplo(); out.ref = V.calcular(v).por_accion; fs.writeFileSync(path.join(OUT, "amadeus.xlsx"), Buffer.from(V.xlsx(v, V.calcular(v))));
  const w = V.ejemplo(); w.supuestos.fecha_valuacion = "2020-06-30"; out.ref2020 = V.calcular(w).por_accion;
  const x = V.ejemplo(); x.supuestos.fecha_balance = null; x.supuestos.fecha_valuacion = "2020-06-30"; out.refInferido = V.calcular(x).por_accion; }
// N06: mismo vector, mismo diagnóstico (φ con radio 0,9995, 1 y 1,0005; y los tres casos con radio muy cercano a 1)
const ar1 = phi => { const e = C.estabilidadArdl(phi); return { estado: e.estado, radio: e.radio }; };
out.n06 = { a: ar1([0.9995]), b: ar1([1]), c: ar1([1.0005]) };
// AR: se arma una serie exacta y = c + φ y(-1) sin ruido no sirve (colineal); se compara el diagnóstico del motor AR con ARDL sobre
// los coeficientes estimados de una serie con ruido fijo
{ const R0 = E.rng(11), y = [0]; for (let t = 1; t < 160; t++) y.push(0.2 + 0.9993 * y[t - 1] + 0.3 * R0.n());
  const f = E.arForecast(y, 1, 6), e = C.estabilidadArdl(f.r.b.slice(1)); out.n06.ar = { estado: f.estado, rho: f.rho, cerca: f.cerca, ardl: e.estado, radio: e.radio }; }
// N08: radio con raíces repetidas (z − 15/16)^10 y otras
const pot = (r, n) => { let a = [1]; for (let k = 0; k < n; k++) a = a.concat([0]).map((v, j) => v - r * (j ? a[j - 1] : 0)); return a.slice(1).map(v => -v); };
out.n08 = [[15 / 16, 10], [0.984375, 8], [0.5, 6], [0.875, 4], [0.75, 12]].map(([r, n]) => { const e = C.estabilidadArdl(pot(r, n)); return { r, n, estado: e.estado, radio: e.radio }; });
fs.writeFileSync(path.join(OUT, "r.json"), JSON.stringify(out));
"""


def calculo():
    tmp = tempfile.mkdtemp(prefix="ecoarg_v81_")
    try:
        p = subprocess.run(["node", "-e", NODE, ROOT, tmp], capture_output=True, text=True, timeout=600)
        if p.returncode:
            ok("cálculo en Node", False, p.stderr[-1500:]); return
        o = json.load(open(os.path.join(tmp, "r.json")))
        ok("N01 · un WACC cargado en dólares sobre montos en euros no da precio (y en euros sí: €26,28)",
           o["n01"]["choque"] and any("WACC se cargó en dólares" in e for e in o["n01"]["choque"]) and abs(o["n01"]["igual"] - 26.278635) < 1e-5, o["n01"])
        n = o["n06"]
        ok("N06 · el clasificador común: φ = 0,9995 converge, φ = 1 raíz unitaria, φ = 1,0005 explosivo",
           n["a"]["estado"] == "converge" and n["b"]["estado"] == "raíz unitaria" and n["c"]["estado"] == "explosivo", n)
        a = n["ar"]
        ok("N06 · el pronóstico AR y ARDL dan el mismo diagnóstico y el mismo radio para los mismos coeficientes; cerca de 1 se marca",
           a["ardl"] == ("converge" if a["estado"] == "estacionario" else a["estado"]) and abs(a["rho"] - a["radio"]) < 1e-12 and a["cerca"] == (abs(a["rho"] - 1) < 1e-3), a)
        mal = [z for z in o["n08"] if z["estado"] != "converge" or abs(z["radio"] - z["r"]) >= 1e-5]
        ok("N08 · con raíces repetidas el radio es exacto hasta el quinto decimal: (z − 15/16)¹⁰ da 0,9375 (antes 0,975745) y cuatro casos más",
           not mal, [(z["r"], z["n"], z["radio"]) for z in o["n08"]])
        libre(tmp, o)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def libre(tmp, o):
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        ok("N02/N03 · LibreOffice disponible", False, "no hay soffice"); return
    import openpyxl
    D = dt.date
    wb0 = openpyxl.load_workbook(os.path.join(tmp, "amadeus.xlsx")); ws0 = wb0.active
    sup = {str(ws0.cell(r, 1).value): r for r in range(1, 30) if ws0.cell(r, 1).value}
    base = {}
    for r in range(1, ws0.max_row + 1):
        l = ws0.cell(r, 1).value
        if l in ("Ventas", "Costos de operación", "Amortizaciones", "Intereses", "Impuesto a las ganancias") and l not in base: base[l] = r
    orig = {k: ws0.cell(r, 2).value for k, r in base.items()}
    casos = {"base": {}, "sin_ventas": {"Ventas": None}, "sin_costos": {"Costos de operación": None}, "sin_amort": {"Amortizaciones": None}, "sin_int": {"Intereses": None},
             "sin_imp": {"Impuesto a las ganancias": None}, "ventas_cero": {"Ventas": 0}, "ventas_texto": {"Ventas": "mucho"}, "costos_cero": {"Costos de operación": 0},
             "repuesto": {"Costos de operación": orig["Costos de operación"]},
             "cierre2018": {"@Fecha de valuación": D(2020, 6, 30)}, "cierre_vacio": {"@Fecha de valuación": D(2020, 6, 30), "@Fecha de cierre del balance": None},
             "cierre_texto": {"@Fecha de valuación": D(2020, 6, 30), "@Fecha de cierre del balance": "31/12/2018"},
             "cierre2017": {"@Fecha de valuación": D(2020, 6, 30), "@Fecha de cierre del balance": D(2017, 12, 31)},
             "acciones_texto": {"@Cantidad de acciones": "muchas"}}
    ens = os.path.join(tmp, "ens"); cal = os.path.join(tmp, "calc"); os.makedirs(ens); os.makedirs(cal)
    for k, d in casos.items():
        b = openpyxl.load_workbook(os.path.join(tmp, "amadeus.xlsx")); ws = b.active
        for lab, v in d.items():
            ws.cell(sup[lab[1:]] if lab.startswith("@") else base[lab], 2).value = v
        b.save(os.path.join(ens, k + ".xlsx"))
    subprocess.run([soffice, "-env:UserInstallation=file://" + os.path.join(tmp, "perfil"), "--headless", "--calc", "--convert-to", "xlsx", "--outdir", cal] + sorted(glob.glob(os.path.join(ens, "*.xlsx"))), capture_output=True, timeout=600)
    res = {}
    for f in glob.glob(os.path.join(cal, "*.xlsx")):
        ws = openpyxl.load_workbook(f, data_only=True).active
        F = {str(ws.cell(r, 1).value): r for r in range(1, ws.max_row + 1) if ws.cell(r, 1).value}
        g = lambda p: next((ws.cell(r, 2).value for l, r in F.items() if l.startswith(p)), "sin fila")
        res[os.path.basename(f)[:-5]] = {k: g(p) for k, p in (("vt", "Valor terminal"), ("vb", "Valor al cierre"), ("vf", "Valor a la fecha"), ("pat", "Valor del patrimonio"), ("precio", "Valor por acción"), ("motivo", "Supuestos y fechas"), ("acc", "Cantidad de acciones positiva"), ("fechas", "Fechas:"), ("coincide", "Valor por acción igual"))}
    num = lambda x: isinstance(x, (int, float)) and not isinstance(x, bool)
    sinv = lambda r: r and not any(num(r[k]) for k in ("vt", "vb", "vf", "pat", "precio"))
    ok("N02 · el libro recalculado del ejemplo da €26,28 y «coincide»", res.get("base") and abs(res["base"]["precio"] - o["ref"]) < 1e-6 and res["base"]["coincide"] == "coincide", res.get("base"))
    mal = {k: res.get(k) for k in ("sin_ventas", "sin_costos", "sin_amort", "sin_int", "sin_imp", "ventas_cero", "ventas_texto") if not sinv(res.get(k)) or "celda B" not in str(res[k]["motivo"])}
    ok("N02 · sin ventas, costos, amortizaciones, intereses o impuesto (o con ventas en cero o texto) no hay valor terminal, valores, patrimonio ni precio, y el control nombra la celda", not mal, mal)
    ok("N02 · un cero escrito en costos sigue siendo admisible y al reponer los costos vuelve €26,28",
       num(res["costos_cero"]["precio"]) and res["costos_cero"]["motivo"] == "correcto" and abs(res["repuesto"]["precio"] - o["ref"]) < 1e-6, (res["costos_cero"], res["repuesto"]))
    ok("N03 · con la valuación al 30/06/2020: cierre 2018 y cierre vacío (31/12/2018, como la plataforma) dan €28,80",
       abs(res["cierre2018"]["precio"] - o["ref2020"]) < 1e-6 and abs(res["cierre_vacio"]["precio"] - o["ref2020"]) < 1e-6 and abs(o["refInferido"] - o["ref2020"]) < 1e-9 and round(o["ref2020"], 2) == 28.80,
       (res["cierre2018"], res["cierre_vacio"], o["ref2020"]))
    ok("N03 · un cierre con texto o de otro año (2017) no da precio y el control dice por qué",
       sinv(res["cierre_texto"]) and "no es una fecha" in str(res["cierre_texto"]["fechas"]) and sinv(res["cierre2017"]) and "año base" in str(res["cierre2017"]["fechas"]), (res["cierre_texto"], res["cierre2017"]))
    ok("N02 · acciones con texto: sin precio y el control lo dice (antes el texto pasaba la comparación «> 0»)", not num(res["acciones_texto"]["precio"]) and "no es un número" in str(res["acciones_texto"]["acc"]), res["acciones_texto"])


def navegador():
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith(("data:", "blob:")) else q.abort()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1300, "height": 900}, accept_downloads=True); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(60000); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        # ---- N01
        pg.goto(BASE + "#empresas/valuacion"); pg.wait_for_timeout(3500); pg.click("#vaEj"); pg.wait_for_timeout(1500)
        st = lambda: pg.evaluate("({w:document.getElementById('vaS_wacc').value,pdf:document.getElementById('vaPdf').disabled,xls:document.getElementById('vaXls').disabled,precio:document.getElementById('vaTiles').innerText,lab:document.getElementById('vaWaccLab').textContent})")
        ini = st()
        pg.select_option("#vaMon", "USD"); pg.wait_for_timeout(400)
        pg.evaluate("document.getElementById('vaWacc').open=true"); pg.select_option("#vwMon", "USD"); pg.wait_for_timeout(300); pg.click("#vwUsar"); pg.wait_for_timeout(400)
        usd = st(); pg.fill("#vaUni", "miles de dólares"); pg.dispatch_event("#vaUni", "change"); pg.wait_for_timeout(300); escala = st()
        pg.select_option("#vaMon", "EUR"); pg.wait_for_timeout(400); eur = st()
        ok("N01 · USD → EUR: el WACC calculado en dólares se quita; sin tasa en euros no hay precio, PDF ni Excel",
           ini["precio"] and "26,28" in ini["precio"] and usd["w"] and "US$" in usd["precio"] and escala["w"] == usd["w"] and eur["w"] == "" and eur["pdf"] and eur["xls"] and not eur["precio"] and "euros" in eur["lab"], (ini, usd, escala, eur))
        pg.fill("#vaS_wacc", "15"); pg.wait_for_timeout(400); nuevo = st()
        ok("N01 · una tasa escrita bajo «WACC en euros» vuelve a dar precio (€26,28) y habilita las descargas", "26,28" in nuevo["precio"] and not nuevo["pdf"], nuevo)
        pg.select_option("#vaMon", "ARS"); pg.wait_for_timeout(300); ars = st(); pg.select_option("#vaMon", "OTRA"); pg.wait_for_timeout(300); otra = st()
        ok("N01 · EUR → ARS y moneda desconocida también quitan la tasa", ars["w"] == "" and ars["pdf"] and otra["w"] == "" and "otra moneda" in otra["lab"], (ars, otra))
        pg.fill("#vaUni", "millones de reales brasileños"); pg.dispatch_event("#vaUni", "input"); pg.wait_for_timeout(300)
        ok("N01 · la unidad es una descripción libre: «reales brasileños» no hereda dólares ni cambia la moneda elegida", pg.evaluate("APP.valuacionActual().va.moneda") == "OTRA")
        # ---- N04
        pg.evaluate("location.hash='#econometria/fc'"); pg.wait_for_timeout(3000)
        g = lambda: pg.evaluate("({ch:!!Chart.getChart(document.getElementById('fChart')),t:document.getElementById('fTiles').innerText,cap:!!ECO.comunActual('ecoFc')})")
        a0 = g(); pg.evaluate("(()=>{const s=document.getElementById('fFrom');s.value=APP.E.mi('2026-06');s.dispatchEvent(new Event('change'))})()"); pg.wait_for_timeout(600); a1 = g()
        pg.evaluate("(()=>{const s=document.getElementById('fFrom');s.value=APP.E.mi('2024-07');s.dispatchEvent(new Event('change'))})()"); pg.wait_for_timeout(600); a2 = g()
        ok("N04 · válido → muestra corta → válido: el aviso aparece sin curva, bandas ni captura, y al ampliar vuelve el gráfico",
           a0["ch"] and a0["cap"] and not a1["ch"] and not a1["cap"] and "Muy pocas observaciones" in a1["t"] and a2["ch"] and a2["cap"], (a0["ch"], a1, a2["ch"]))
        # ---- N05
        pg.evaluate("location.hash='#modelos/pf'"); pg.wait_for_timeout(2500)
        def setc(i, v): pg.evaluate(f"(()=>{{const x=document.getElementById('{i}');x.value={v};x.dispatchEvent(new Event('input'))}})()"); pg.wait_for_timeout(250)
        h = lambda: pg.evaluate("({ch:!!Chart.getChart(document.getElementById('pfC')),t:document.getElementById('pfTiles').innerText})")
        p0 = h(); setc("pfC12", 0.95); setc("pfC13", 0.95); setc("pfC23", 0); p1 = h(); setc("pfC23", 0.95); p2 = h()
        setc("pfC12", 0.5); setc("pfC13", 0.5); setc("pfC23", -0.5); p3 = h(); setc("pfC23", 0); p4 = h()
        ok("N05 · válida → imposible (0,95; 0,95; 0) → válida: una frontera, ninguna y una nueva",
           p0["ch"] and not p1["ch"] and "no es posible" in p1["t"] and p2["ch"], (p0["ch"], p1, p2["ch"]))
        ok("N05 · una correlación válida pero singular (0,5; 0,5; −0,5, determinante 0) tampoco deja frontera y se explica distinto",
           not p3["ch"] and "singular" in p3["t"] and p4["ch"], (p3, p4["ch"]))
        # ---- N06 (pantalla)
        pg.evaluate("location.hash='#econometria/fc'"); pg.wait_for_timeout(1500)
        t = pg.evaluate("document.getElementById('fTiles').innerText")
        ok("N06 · el pronóstico habla de los coeficientes estimados, no de una raíz poblacional", "en los coeficientes estimados" in t, t[:300])
        casos = []
        for k, desde, pp, esperado in (("salnra", "2025-01", 2, "Explosivo"), ("prdep", "2019-01", 1, "Explosivo"), ("smvmr", "2024-01", 5, "Estacionario")):
            casos.append(pg.evaluate(f"""(()=>{{const S=APP.SR.S['{k}'];if(!S)return null;const s=document.getElementById('fS');s.value='{k}';s.dispatchEvent(new Event('change'));
              const f=document.getElementById('fFrom');f.value=APP.E.mi('{desde}');f.dispatchEvent(new Event('change'));const p=document.getElementById('fP');p.value={pp};p.dispatchEvent(new Event('input'));
              const t=[...document.querySelectorAll('#fTiles .tile')].find(x=>/Estabilidad/.test(x.innerText));return t?t.innerText:document.getElementById('fTiles').innerText}})()"""))
        cerca = [c for c in casos if c and "Muy próximo a la unidad" in c]
        ok("N06 · los tres casos de la auditoría (salario no registrado, préstamos sobre depósitos, salario mínimo real): ninguno se declara «raíz unitaria» por tolerancia; los que quedan cerca de 1 lo dicen, con cinco decimales",
           all(c for c in casos) and not any("Raíz unitaria" in c for c in casos) and all(len(__import__("re").search(r"Radio espectral ([\d,]+)", c).group(1).split(",")[1]) == 5 for c in cerca), casos)
        # ---- N07
        pg.evaluate("location.hash='#finanzas'"); pg.wait_for_timeout(1500); pg.click("#finSub button[data-v='cur']"); pg.wait_for_timeout(2500)
        mon = pg.evaluate("[...document.querySelectorAll('#moDol .pie > b')].map(b=>b.textContent)")
        pg.click("#finSub button[data-v='cot']"); pg.wait_for_timeout(2500)
        hoy = pg.evaluate("(()=>{const t=[...document.querySelectorAll('#dvTiles .tile')].find(t=>/mayorista/i.test(t.querySelector('.l').textContent));return t?t.innerText:''})()")
        ok("N07 · el mayorista del 31/12 es «Cierre» en el Monitor (antes «En vivo») y «Cierre histórico» en Dólar hoy; sin consulta en vivo, las demás casas dicen «Copia de respaldo»",
           mon and mon[0] == "Cierre" and "En vivo" not in mon and "Cierre histórico" in hoy and all(m in ("Cierre", "Copia de respaldo", "En vivo") for m in mon), (mon, hoy[:200]))
        pg.click("#finSub button[data-v='rf']"); pg.wait_for_timeout(2500)
        fut = pg.evaluate("[...document.querySelectorAll('#ycTiles .tile')].filter(t=>/futuro/i.test(t.innerText)).map(t=>t.innerText)")
        vencido = [f for f in fut if "(vencido)" in f]
        ok("Mercados · un contrato de futuros ya vencido a la fecha se marca como vencido y su plazo se cuenta desde la rueda",
           all("venció el" in f and "desde la rueda" in f for f in vencido) and all("vencido" not in f or "venció" in f for f in fut), fut)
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
