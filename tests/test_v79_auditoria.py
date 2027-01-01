"""v79 · auditoría técnica de la versión 78 (R01 a R08).
  R01 El WACC de la calculadora solo se carga si está en la moneda de los flujos (la diagonal de ARS, USD y EUR); el PDF y el libro
      dicen la moneda y de dónde salió la tasa.
  R02 Renta fija: las tasas a plazo constante y su diferencia usan la interpolación lineal del historial; la diferencia se calcula
      antes de redondear.
  R03 Monitor: la variación del dólar sale del mismo dato que se muestra, igual que en Dólar hoy.
  R04 Planilla de valuación: las validaciones de la plataforma; una fecha imposible o una tasa fuera de rango nunca dan precio.
  R05 Carry: al acortar la muestra no quedan gráficos del período anterior.
  R06 Tipo de cambio real: la descomposición multiplicativa, con el mayorista y el aviso de meses imputados.
  R07 ARDL: raíces repetidas bien clasificadas (prueba exacta de Schur–Cohn).
  R08 Informes: corte y emisión en hora de Argentina, con su zona.
Uso: python tests/test_v79_auditoria.py   (Node, Playwright y LibreOffice; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, json, subprocess, tempfile, shutil, threading, http.server, socketserver, datetime as dt, glob
from fractions import Fraction
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V79", "8772"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


NODE = r"""
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = process.argv[1], OUT = process.argv[2];
const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Map, Set, isFinite, isNaN, parseFloat, parseInt, TextEncoder, Intl, BigInt, DataView, ArrayBuffer };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
["core.js", "core2.js", "core7.js", "informes.js", "empresas.js", "valuacion.js", "constructor_motor.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f }));
const E = ctx.ECO, V = E.valuacion, C = ctx.ECO_CONSTRUCTOR, out = {};
// R07: raíces repetidas como las del auditor (se guardan los coeficientes para comprobar en Python que son exactos)
out.rep = [];
for (const r of [1, .9990234375, .99609375, .984375, .96875, .9375, -1]) for (let n = 2; n <= 12; n++) {
  let a = [1]; for (let i = 0; i < n; i++) a = [...a, 0].map((v, j) => v - r * (a[j - 1] || 0));
  const phi = a.slice(1).map(x => -x), t = C.estabilidadArdl(phi); out.rep.push({ n, r, phi, radio: t.radio, estado: t.estado }); }
const est = phi => { const t = C.estabilidadArdl(phi); return { radio: t.radio, estado: t.estado, metodo: t.metodo }; }, e = 2 ** -10;
out.casos = { cubo: est([3, -3, 1]), ocho: est(out.rep.find(x => x.r === .984375 && x.n === 8).phi),
  ambos: est([(1 - e) + (1 + e), -(1 - e) * (1 + e)]), doble: est([2 * (1 - e), -(1 - e) * (1 - e)]), v61: est([-0.8, 0.4]),
  largo: est(Array.from({ length: 24 }, (_, i) => i === 0 ? 0.5 : i === 23 ? 0.2 : 0)) };
// R01: origen del WACC en el PDF y en el libro
{ const v = V.ejemplo(); v.unidad = "millones de dólares"; v.moneda = "USD"; v.supuestos.wacc = 16.99; v.wacc_origen = { moneda: "USD", valor: 16.99, insumos: { rf: "nov 2026", rp: "dic 2026" }, calculado: "2026-12-31" };
  const r = V.calcular(v), pdf = Buffer.from(V.pdf(v, r, null)).toString("latin1"), xl = Buffer.from(V.xlsx(v, r));
  fs.writeFileSync(path.join(OUT, "origen.xlsx"), xl); out.origenPdf = /WACC calculado el 31\/12\/2026/.test(pdf) && /en d\\363lares|en dólares/.test(pdf);
  v.supuestos.wacc = 15; out.origenEditado = Buffer.from(V.pdf(v, V.calcular(v), null)).toString("latin1").includes("WACC cargado como supuesto"); }
// R04: planillas base para recalcular
const plano = () => { const v = V.ejemplo(); v.anio_base = 2018; v.base = { ventas: 200, costos: 100, amort: 0, intereses: 0, impuesto: 0, capex: 0, ct: null, ct_anterior: null };
  Object.assign(v.supuestos, { g_ventas: 0, g_costos: 0, g_amort: 0, g_intereses: 0, g_capex: 0, g_lp: 0, wacc: 10, t_base: 0, t1: 0, t: 0, ct_pct: 0, anios: 3, fecha_balance: "2018-12-31", fecha_valuacion: "2019-12-31" }); v.acciones = 1; v.moneda = "ARS"; v.unidad = "millones de pesos"; return v; };
{ const v = plano(); fs.writeFileSync(path.join(OUT, "prueba.xlsx"), Buffer.from(V.xlsx(v, V.calcular(v)))); }
{ const v = plano(); v.anio_base = 2024; Object.assign(v.supuestos, { fecha_balance: "2024-02-29", fecha_valuacion: "2024-02-29" }); fs.writeFileSync(path.join(OUT, "prueba24.xlsx"), Buffer.from(V.xlsx(v, V.calcular(v)))); }
{ const v = V.ejemplo(); fs.writeFileSync(path.join(OUT, "amadeus.xlsx"), Buffer.from(V.xlsx(v, V.calcular(v)))); }
// R08
out.hora = [E.horaInformeBA("2026-12-31T23:47:05"), E.horaInformeBA("2026-12-31T22:52:00-03:00"), E.horaInformeBA("2026-12-31T20:47:05-03:00")];
fs.writeFileSync(path.join(OUT, "r.json"), JSON.stringify(out));
"""


def calculo():
    tmp = tempfile.mkdtemp(prefix="ecoarg_v79_")
    try:
        p = subprocess.run(["node", "-e", NODE, ROOT, tmp], capture_output=True, text=True, timeout=300)
        if p.returncode:
            ok("cálculo en Node", False, p.stderr[-1500:]); return
        o = json.load(open(os.path.join(tmp, "r.json")))
        # R07
        exactos, bien = 0, 0
        for t in o["rep"]:
            a, q = [Fraction(1)], Fraction(t["r"])
            for _ in range(t["n"]):
                a = [v - q * (a[j - 1] if j else 0) for j, v in enumerate(a + [Fraction(0)])]
            if any(-v != Fraction(z) for v, z in zip(a[1:], t["phi"])):
                continue
            exactos += 1; ref = "raíz unitaria" if abs(q) == 1 else "converge"; bien += t["estado"] == ref
        ok(f"R07 · raíces repetidas con coeficientes exactos: {bien} de {exactos} bien clasificadas (raíz unitaria o converge)", exactos >= 50 and bien == exactos, (bien, exactos))
        c = o["casos"]
        ok("R07 · (z − 1)³, coeficientes AR [3, −3, 1]: raíz unitaria con radio 1 (antes «explosivo», 1,000006842)", c["cubo"]["estado"] == "raíz unitaria" and c["cubo"]["radio"] == 1, c["cubo"])
        ok("R07 · (z − 0,984375)⁸: converge con radio 0,984375 (antes 1,007505 y «explosivo»)", c["ocho"]["estado"] == "converge" and abs(c["ocho"]["radio"] - 0.984375) < 1e-6, c["ocho"])
        ok("R07 · raíces a ambos lados de 1 (1 ± 2⁻¹⁰): explosivo; doble en 1 − 2⁻¹⁰: converge", c["ambos"]["estado"] == "explosivo" and c["doble"]["estado"] == "converge", (c["ambos"], c["doble"]))
        ok("R07 · el caso de la v61 (−0,8; 0,4) sigue explosivo y con más de 20 rezagos se usa el cálculo numérico con su incertidumbre", c["v61"]["estado"] == "explosivo" and c["largo"]["metodo"] == "numérico" and c["largo"]["estado"] in ("converge", "indeterminado"), (c["v61"], c["largo"]))
        # R01
        ok("R01 · el PDF dice que el WACC se calculó en dólares con la calculadora, y la fecha; si después se edita, dice que es un supuesto", o["origenPdf"] and o["origenEditado"], (o["origenPdf"], o["origenEditado"]))
        import openpyxl
        ws = openpyxl.load_workbook(os.path.join(tmp, "origen.xlsx")).active
        filas = {str(ws.cell(r, 1).value): ws.cell(r, 2).value for r in range(1, ws.max_row + 1) if ws.cell(r, 1).value}
        ok("R01 · el libro guarda la moneda (USD) y el origen del WACC", filas.get("Moneda de los flujos y del WACC") == "USD" and "calculado el 31/12/2026" in str(filas.get("Origen del WACC")), (filas.get("Moneda de los flujos y del WACC"), filas.get("Origen del WACC")))
        # R08
        h = o["hora"]
        ok("R08 · el corte sin zona (UTC, 23:47) se muestra como 20:47 de Argentina y una emisión de las 22:52 queda después", h[0] == "31/12/2026 20:47 (hora de Argentina)" and h[1] == "31/12/2026 22:52 (hora de Argentina)" and h[2] == h[0], h)
        src = open(os.path.join(ROOT, "actualizar_datos.py"), encoding="utf-8").read()
        ok("R08 · el actualizador guarda el corte con su zona (−03:00)", 'estado["generado"] = ahora.astimezone(dt.timezone(dt.timedelta(hours=-3))).isoformat(timespec="seconds")' in src)
        # R02 (Python): la diferencia se calcula antes de redondear
        sys.path.insert(0, ROOT)
        import actualizar_mercado as AM
        f0 = dt.date(2026, 12, 31)
        fija = [["A", (f0 + dt.timedelta(days=15)).isoformat(), 0, 31.0], ["B", (f0 + dt.timedelta(days=int(0.25 * 365) * 2 - 15)).isoformat(), 0, 30.668], ["C", (f0 + dt.timedelta(days=200)).isoformat(), 0, 30.6]]
        fc = AM.forma_curva(fija, f0)
        pts = sorted(((dt.date.fromisoformat(x[1]) - f0).days / 365, x[3]) for x in fija)
        def lin(x):
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                if x0 <= x <= x1: return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
        ok("R02 · la pendiente de 6 y 3 meses sale de las tasas sin redondear", fc["pendiente_6_3"] == round(lin(0.5) - lin(0.25), 2), (fc, lin(0.25), lin(0.5)))
        libre(tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def libre(tmp):
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        ok("R04 · LibreOffice disponible", False, "no hay soffice"); return
    import openpyxl
    fila = lambda ws: {str(ws.cell(r, 1).value): r for r in range(1, ws.max_row + 1) if ws.cell(r, 1).value}
    D = dt.date
    casos = {"base": {}, "anterior": {"Fecha de valuación": D(2018, 12, 30)}, "bisiesto": {"Fecha de valuación": D(2020, 12, 30)}, "g_mayor": {"Tasa de largo plazo": .12},
             "g_igual": {"Tasa de largo plazo": .10}, "acciones": {"Cantidad de acciones": 0}, "acumulada": {"Flujos ya devengados (escribí «ex flujo» o «acumulada»)": "acumulada"},
             "wacc_cero": {"WACC": 0.0, "Tasa de largo plazo": -.01}, "cambia_fecha": {"Fecha de valuación": D(2019, 1, 1)}, "g_invalida": {"Tasa de largo plazo": -1.1},
             "falta_g": {"Tasa de largo plazo": None}, "wacc_excesivo": {"WACC": 6}, "bisiesto_feb": {"Fecha de cierre del balance": D(2024, 2, 29), "Fecha de valuación": D(2025, 2, 28)},
             "anterior_amadeus": {"Fecha de valuación": D(2018, 11, 30)}, "fecha_texto": {"Fecha de valuación": "30/11/2019"}, "falta_tasa": {"Tasa de corto plazo de ventas": None}}
    ens = os.path.join(tmp, "ens"); cal = os.path.join(tmp, "calc"); os.makedirs(ens); os.makedirs(cal)
    for k, d in casos.items():
        b = openpyxl.load_workbook(os.path.join(tmp, "amadeus.xlsx" if "amadeus" in k else "prueba24.xlsx" if k == "bisiesto_feb" else "prueba.xlsx")); ws = b.active; F = fila(ws)   # v81: el cierre del 29/02/2024 va con año base 2024
        for lab, v in d.items(): ws.cell(F[lab], 2).value = v
        b.save(os.path.join(ens, k + ".xlsx"))
    subprocess.run([soffice, "-env:UserInstallation=file://" + os.path.join(tmp, "perfil"), "--headless", "--calc", "--convert-to", "xlsx", "--outdir", cal] + sorted(glob.glob(os.path.join(ens, "*.xlsx"))), capture_output=True, timeout=300)
    res = {}
    for f in glob.glob(os.path.join(cal, "*.xlsx")):
        ws = openpyxl.load_workbook(f, data_only=True).active; F = fila(ws)
        g = lambda p: next((ws.cell(r, 2).value for l, r in F.items() if l.startswith(p)), "sin fila")
        res[os.path.basename(f)[:-5]] = {"vf": g("Valor a la fecha"), "precio": g("Valor por acción"), "motivo": g("Supuestos y fechas"), "coincide": g("Valor por acción igual")}
    num = lambda x: isinstance(x, (int, float))
    invalidos = ["anterior", "anterior_amadeus", "fecha_texto", "g_mayor", "g_igual", "wacc_cero", "g_invalida", "falta_g", "wacc_excesivo", "falta_tasa"]
    mal = {k: res.get(k) for k in invalidos if not res.get(k) or num(res[k]["precio"]) or num(res[k]["vf"]) or not str(res[k]["motivo"]).startswith("revisar") or not str(res[k]["coincide"]).startswith("sin valor")}
    ok(f"R04 · {len(invalidos)} variantes inválidas recalculadas en LibreOffice (fecha anterior o de texto, g ≥ WACC, g ≤ −100%, WACC cero o de 600%, celdas vacías): ninguna da precio y el control dice qué revisar", not mal, mal)
    v = res
    ok("R04 · las válidas siguen: base 1.000 y «coincide», bisiesto 1.099,71, 29/02 → 28/02 da 1.000, acumulada 1.100, sin acciones no hay precio",
       v["base"]["precio"] == 1000 and v["base"]["coincide"] == "coincide" and abs(v["bisiesto"]["vf"] - 1099.71358593414) < 1e-6 and v["bisiesto_feb"]["vf"] == 1000 and v["acumulada"]["vf"] == 1100
       and not num(v["acciones"]["precio"]) and v["acciones"]["motivo"] == "correcto", {k: v[k] for k in ("base", "bisiesto", "bisiesto_feb", "acumulada", "acciones")})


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
        ctx = b.new_context(viewport={"width": 1300, "height": 900}); ctx.route("**/*", local)
        pg = ctx.new_page(); pg.set_default_timeout(60000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "#finanzas/rf"); pg.wait_for_timeout(3500)
        # R02
        rf = pg.evaluate("""(()=>{const M=window.ECO_MERC,H=M.historia||[],h=H[H.length-1]||{},t=document.getElementById('ycTiles').innerText;
          const m3=/Tasa fija a 3 meses\\s*([\\d.,]+)%/.exec(t),m6=/A 6 meses: ([\\d.,]+)%/.exec(t),mp=/Pendiente de la curva en pesos\\s*([+\\-−]?[\\d.,]+) pp/.exec(t);
          const n=s=>s?+s.replace('−','-').replace(/\\./g,'').replace(',','.'):null;return {fecha:M.fechaBonos,hf:h.fecha,h3:h.t3,h6:h.t6,hp:h.pendiente_6_3,t3:n(m3&&m3[1]),t6:n(m6&&m6[1]),tp:n(mp&&mp[1])}})()""")
        ok("R02 · Renta fija muestra las mismas tasas a 3 y 6 meses que el historial y el Monitor (interpolación lineal) y una pendiente con el mismo signo",
           rf["fecha"] != rf["hf"] or (rf["t3"] == round(rf["h3"], 1) and rf["t6"] == round(rf["h6"], 1) and (rf["tp"] > 0) == (rf["hp"] > 0) and abs(rf["tp"] - rf["hp"]) <= 0.011), rf)
        pg.wait_for_timeout(1500)
        rp = pg.evaluate("""(()=>{const t=document.querySelector('#ycTiles [data-riesgo-diario]'),b=[...document.querySelectorAll('#ycTiles .tile')].find(x=>/^Tasa BADLAR/.test(x.querySelector('.l').textContent));
          return {d:t&&t.querySelector('.d').textContent,pie:t&&t.querySelector('.pie')?t.querySelector('.pie').textContent:'',bpie:b&&b.querySelector('.pie')?b.querySelector('.pie').textContent:''}})()""")
        ok("Renta fija · la tarjeta de riesgo país se completa (no queda «Consultando…») y su pie y el de la BADLAR citan su propia fuente", rp["d"] and "Consultando" not in rp["d"] and "data912" not in rp["pie"] and "BCRA" in rp["bpie"] and "data912" not in rp["bpie"], rp)
        # R03
        pg.evaluate("location.hash='#finanzas/cur'"); pg.wait_for_timeout(2500)
        mo = pg.evaluate("""(()=>{const o={};for(const t of document.querySelectorAll('#moDol > .tile')){const l=t.querySelector('.l').textContent,m=/Frente al cierre del (\\S+): ([+\\-−]?[\\d,]+)%/.exec(t.innerText);o[l]=m?[m[1],m[2]]:null}return o})()""")
        pg.evaluate("location.hash='#finanzas/cot'"); pg.wait_for_timeout(2500)
        dh = pg.evaluate("""(()=>{const o={};for(const t of document.querySelectorAll('#dvTiles > .tile')){const l=t.querySelector('.l').textContent,m=/([+\\-−]?[\\d,]+)% contra el cierre del (\\S+)/.exec(t.innerText);o[l]=m?[m[2],m[1]]:null}return o})()""")
        par = [("Dólar MEP", "MEP (bolsa)"), ("Dólar contado con liquidación", "Contado con liquidación"), ("Dólar blue", "Blue"), ("Dólar mayorista", "Mayorista")]
        dif = [(a, mo.get(a), dh.get(c)) for a, c in par if mo.get(a) is not None or dh.get(c) is not None]
        ok("R03 · el Monitor y Dólar hoy informan la misma variación y contra el mismo cierre para cada dólar", dif and all(x and y and x[0] == y[0] and float(x[1].replace(",", ".").replace("−", "-")) == float(y[1].replace(",", ".").replace("−", "-")) for _, x, y in dif), dif)
        # R05 y R06
        pg.evaluate("location.hash='#finanzas/est'"); pg.wait_for_timeout(1500); pg.click("#estSeg [data-e=car]"); pg.wait_for_timeout(800)
        largo = pg.evaluate("[APP.CH.caC1?APP.CH.caC1.data.labels.length:0, document.getElementById('caTo').selectedOptions[0].textContent]")
        pg.evaluate("(()=>{const s=document.getElementById('caTo');const o=[...s.options].find(o=>o.textContent.trim()==='abr 2017');s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(600)
        corto = pg.evaluate("({ch:['caC1','caC2','caC3'].map(id=>!!(APP.CH&&APP.CH[id])),oculto:['caC1','caC2','caC3'].map(id=>document.getElementById(id).closest('.card').hidden),msg:document.getElementById('caTiles').innerText})")
        ok("R05 · al acortar la muestra a feb–abr 2017 no quedan gráficos ni descargas del período anterior y se explica por qué", largo[0] > 100 and not any(corto["ch"]) and all(corto["oculto"]) and "Pocos meses" in corto["msg"], (largo, corto))
        pg.evaluate("(()=>{const s=document.getElementById('caTo');s.value=s.options[s.options.length-1].value;s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(600)
        tcr = pg.evaluate("""(()=>{const c=APP.CH.caC3;if(!c)return null;const [r,n,d]=c.data.datasets.map(x=>x.data);let mx=0,k=0;for(let i=0;i<r.length;i++)if(r[i]!=null&&n[i]!=null&&d[i]!=null){k++;mx=Math.max(mx,Math.abs(r[i]-((1+n[i]/100)/(1+d[i]/100)-1)*100))}
          return {k,mx,nota:document.getElementById('caC3Nota').textContent,msg:document.getElementById('caMsg').textContent,vis:!document.getElementById('caC1').closest('.card').hidden}})()""")
        ok("R06 · la explicación del tipo de cambio real es multiplicativa, con el mayorista, y coincide con la curva; avisa si hay meses imputados",
           tcr and tcr["vis"] and tcr["k"] > 100 and tcr["mx"] < 1e-9 and "× (1 + inflación de EE. UU.) / (1 + inflación local)" in tcr["nota"] and "mayorista" in tcr["nota"] and ("se supone 3%" in tcr["msg"] or "sin meses imputados" in tcr["msg"]), tcr)
        # R01: la matriz de monedas
        pg.evaluate("location.hash='#empresas/valuacion'"); pg.wait_for_timeout(2500)
        pg.evaluate("(()=>{const b=[...document.querySelectorAll('#vaInicio button, #vaInicio .tile, #vaInicio [data-va]')].find(x=>/ejemplo/i.test(x.textContent));if(b)(b.querySelector('button')||b).click()})()"); pg.wait_for_timeout(1500)
        pg.evaluate("(()=>{const d=document.getElementById('vaWacc');if(d)d.open=true})()"); pg.wait_for_timeout(300)
        mat = {}
        for uni, cod in (("millones de euros", "EUR"), ("millones de dólares", "USD"), ("millones de pesos", "ARS")):
            pg.fill("#vaUni", uni); pg.dispatch_event("#vaUni", "change"); pg.select_option("#vaMon", cod); pg.wait_for_timeout(250)   # v81 (N01): la moneda tiene su propio campo
            for m in ("USD", "ARS"):
                pg.select_option("#vwMon", m); pg.wait_for_timeout(200); mat[(cod, m)] = not pg.is_disabled("#vwUsar")
        esperado = {(c, m): c == m for c in ("EUR", "USD", "ARS") for m in ("USD", "ARS")}
        ok("R01 · solo la diagonal se carga: WACC en dólares con flujos en dólares y en pesos con flujos en pesos; con euros, ninguno (la calculadora no arma euros)", mat == esperado, {f"{k[0]}/{k[1]}": v for k, v in mat.items()})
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
