"""v82 · detalles pedidos por la dirección antes de la tercera auditoría visual.
  1. Los gráficos por categoría se actualizan con el último dato: el empleo registrado por provincia sale de las 24 series mensuales
     del SIPA (antes, de una tabla fija en el 2T2026); sin la nota de la pesca; sin «Señalar una fecha» en gráficos sin eje de tiempo.
  2. «Ir a» (y los menús de agregar) muestran la indicación sin que sea una opción elegible.
  3. Datos: desestacionalizar una serie (nivel, variación contra el período anterior y real), con su aviso de método.
  4. Mercado laboral: los trimestres históricos verificados en el desplegable y la comparación con otro trimestre a la vista.
Uso: python tests/test_v82_detalles.py   (Playwright; ECOARG_CHROMIUM para un Chrome propio)"""
import os, sys, json, hashlib, threading, http.server, socketserver
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("ECOARG_PORT_V82", "8775"))
R = []


def ok(nombre, cond, det=""):
    R.append((bool(cond), nombre))
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else " → " + str(det)[:700]), flush=True)


def main():
    src = {f: open(os.path.join(ROOT, f), encoding="utf-8").read() for f in ("panorama.js", "app26.js", "analisis.js")}
    ok("1 · la nota del EMAE por rama ya no nombra la pesca como ejemplo", "la pesca es muy estacional" not in src["panorama.js"] and "como la pesca" not in src["panorama.js"])
    from playwright.sync_api import sync_playwright
    h = partial(type("S", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f"http://127.0.0.1:{PORT}/index.html"
    local = lambda q: q.continue_() if q.request.url.startswith(f"http://127.0.0.1:{PORT}/") or q.request.url.startswith(("data:", "blob:")) else q.abort()
    # un corte «histórico» de prueba (la carpeta eph-historica se arma al publicar): la misma base del 2T2024 servida como 4T2019
    raw = open(os.path.join(ROOT, "microdatos", "eph_2024T2.json"), "rb").read(); n = len(json.loads(raw)["ed"])
    man = {"version": 1, "id": "a" * 64, "archivos": {"2019T4": {"archivo": "eph-historica/eph_2019T4.json", "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw), "n": n}}}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1300, "height": 900}); ctx.route("**/*", local)
        ctx.route("**/eph-historica/manifiesto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(man)))
        ctx.route("**/eph-historica/eph_2019T4.json*", lambda r: r.fulfill(status=200, content_type="application/json", body=raw))
        pg = ctx.new_page(); pg.set_default_timeout(60000); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        # ---- 1
        pg.goto(BASE + "#observatorio/prov"); pg.wait_for_timeout(5000)
        pv = pg.evaluate("""(()=>{const S=APP.SR.S,ix=APP.SR.idx,ks=Object.keys(S).filter(k=>/^asal_/.test(k));
          // último trimestre con los tres meses en las 24 series
          const pos=new Map(ix.map((t,i)=>[t,i])),m0=APP.E.mi('2016-01');let q=0;const ok=(k,q)=>[0,1,2].every(j=>{const i=pos.get(m0+3*q+j);return i!=null&&S[k].v[i]!=null});
          while(q<200&&!ks.every(k=>ok(k,q)))q++;while(ks.every(k=>ok(k,q)))q++;const falta=ks.filter(k=>!ok(k,q)).map(k=>S[k].n.replace(/^Asalariados registrados del sector privado, /,'').replace(/, sin estacionalidad.*/,''));q--;const y=2016+Math.floor(q/4),t=q%4+1;
          return {n:ks.length,esperado:t+'T'+y,falta,titulo:document.getElementById('pvT1').textContent,msg:document.getElementById('pvMsg').textContent,caba:APP.CH.pvC1?APP.CH.pvC1.data.labels.length:0}})()""")
        ok("1 · el empleo registrado por provincia llega al último trimestre completo de las 24 series mensuales del SIPA (se actualiza solo)",
           pv["n"] == 24 and pv["titulo"].startswith("Variación del empleo registrado privado, " + pv["esperado"]) and pv["caba"] == 24
           and (len(pv["falta"]) in (0, 24) or len(pv["falta"]) > 3 or all(f in pv["msg"] for f in pv["falta"])), pv)
        sen = pg.evaluate("""(()=>{const e=id=>{const c=document.getElementById(id),b=c&&c.closest('.card').querySelector('.gacc [data-g=senalar]');return b?!b.hidden:null};return {pvC1:e('pvC1'),provActC1:e('provActC1'),pvC2:e('pvC2'),regC2:e('regC2')}})()""")
        pg.evaluate("location.hash='#observatorio/act'"); pg.wait_for_timeout(3000)
        sen2 = pg.evaluate("""(()=>{const e=id=>{const c=document.getElementById(id),b=c&&c.closest('.card').querySelector('.gacc [data-g=senalar]');return b?!b.hidden:null};return {actC3:e('actC3'),actC1:e('actC1'),nota:document.getElementById('actN3').textContent,tit:document.getElementById('actT3').textContent}})()""")
        ok("1 · «Señalar una fecha o un período» no aparece en los gráficos por provincia ni por sector, y sigue en los de series de tiempo",
           sen["pvC1"] is False and sen["provActC1"] is False and sen2["actC3"] is False and sen["pvC2"] and sen["regC2"] and sen2["actC1"], (sen, sen2))
        ok("1 · sectores del EMAE: el período es el último mes publicado de las ramas y la nota no menciona la pesca", "pesca" not in sen2["nota"] and " a " in sen2["tit"], sen2)
        # ---- 2
        sel = pg.evaluate("(()=>{const o=document.querySelector('#irA select option');return o?[o.disabled,o.hidden,o.selected,o.value]:null})()")
        pg.select_option("#irA select", index=1); pg.wait_for_timeout(300)
        tras = pg.evaluate("(()=>{const s=document.querySelector('#irA select');return [s.selectedIndex,s.selectedOptions[0].textContent]})()")
        ok("2 · «Ir a»: «Elegí un bloque» es la indicación del control, no una opción elegible, y vuelve a mostrarse después de saltar",
           sel == [True, True, True, ""] and tras[0] == 0 and tras[1].startswith("Elegí un bloque"), (sel, tras))
        ok("2 · los menús «Agregar dummy…» y «+ Agregar variable…» de Análisis siguen el mismo criterio",
           '<option value="" disabled selected hidden>Agregar dummy…</option>' in src["analisis.js"] and '<option value="" disabled selected hidden>+ Agregar variable…</option>' in src["analisis.js"])
        # ---- 3
        pg.evaluate("location.hash='#observatorio/cat'"); pg.wait_for_timeout(2500)
        sa = pg.evaluate("""(()=>{const sp={version:2,series:[{k:'emae_construccion',tr:'sa'}],frecuencia:'M'},spn={version:2,series:[{k:'emae_construccion',tr:'niv'}],frecuencia:'M'};
          const z=APP.E.aplicarEspec(sp,APP.SR,window.ECO_CAT),zn=APP.E.aplicarEspec(spn,APP.SR,window.ECO_CAT);
          // amplitud estacional: desvío de los promedios por mes del cociente contra el promedio móvil de 12 meses
          const amp=v=>{const r=[];for(let i=12;i<v.length-12;i++){if(v[i]==null)continue;let s=0,c=0;for(let j=i-6;j<=i+5;j++)if(v[j]!=null){s+=v[j];c++}if(c===12)r.push([APP.SR.idx[i]%12,v[i]/(s/12)])}
            const m=Array.from({length:12},(_,k)=>{const a=r.filter(x=>x[0]===k).map(x=>x[1]);return a.reduce((p,q)=>p+q,0)/a.length});const mu=m.reduce((p,q)=>p+q,0)/12;return Math.sqrt(m.reduce((p,q)=>p+(q-mu)**2,0)/12)};
          const emae=APP.E.aplicarEspec({version:2,series:[{k:'emae',tr:'sa'}],frecuencia:'M'},APP.SR,window.ECO_CAT);
          const real=APP.E.aplicarEspec({version:2,series:[{k:'smvm',tr:'realsa'}],frecuencia:'M'},APP.SR,window.ECO_CAT);
          return {antes:amp(zn.V[0]),despues:amp(z.V[0]),tipo:z.desest,ya:emae.noDesest,real:real.desest,def:real.deflactor!=null,n:z.V[0].filter(x=>x!=null).length}})()""")
        ok("3 · desestacionalizar el EMAE de la construcción baja la amplitud estacional a menos de la quinta parte y dice el método (multiplicativo)",
           sa["n"] > 100 and sa["despues"] < sa["antes"] / 5 and sa["tipo"] and sa["tipo"][0]["tipo"] == "multiplicativo", sa)
        ok("3 · una serie que ya es desestacionalizada no se vuelve a desestacionalizar, y la versión real se deflacta y después se desestacionaliza",
           sa["ya"] and "ya es una serie sin estacionalidad" in sa["ya"][0] and sa["real"] and sa["def"], sa)
        pg.evaluate("APP.xpRestaurar({version:2,series:[{k:'emae_construccion',tr:'sa'}],transformacion:'sa',frecuencia:'M',meses:60})"); pg.wait_for_timeout(1000)
        av = pg.evaluate("[document.getElementById('xpAvisoFrec').textContent,[...document.querySelectorAll('#xpSel [data-tr] option')].map(o=>o.value)]")
        ok("3 · en el comparador la opción está en el selector de cada serie y el aviso aclara que no es la serie oficial (X-13 del INDEC)",
           "sa" in av[1] and "savp" in av[1] and "realsa" in av[1] and "razón a la media móvil" in av[0] and "X-13" in av[0], av)
        # ---- 4
        pg.evaluate("location.hash='#microdatos/lab'"); pg.wait_for_timeout(5000)
        hq = pg.evaluate("[[...document.querySelectorAll('#mdQ optgroup option')].map(o=>o.value),[...document.querySelectorAll('#mdCmp optgroup option')].map(o=>o.value)]")
        ok("4 · Mercado laboral: «Trimestre» y «Comparar con» suman los cortes históricos verificados, en un grupo aparte", hq[0] == ["2019T4"] and hq[1] == ["2019T4"], hq)
        pg.evaluate("(()=>{const s=document.getElementById('mdCmp');s.value='2019T4';s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(3000)
        lab = pg.evaluate("[document.getElementById('mdLabT').innerText,document.querySelector('#mdLab h3').textContent,document.querySelector('#mdLab thead').innerText,document.querySelectorAll('#mdLab .lab-dif').length,[...document.querySelectorAll('#mdLabT .var')].length]")
        ok("4 · al comparar con otro trimestre (aquí uno histórico), cada tarjeta abre con la diferencia en puntos, con color, y la tabla suma la diferencia por grupo",
           "contra el 4T2019" in lab[0] and "diferencia con el 4T2019" in lab[1] and "Dif. p.p." in lab[2] and lab[3] > 20, lab)
        pg.evaluate("(()=>{const s=document.getElementById('mdQ');s.value='2019T4';s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(3000)
        ok("4 · elegir un trimestre histórico en «Trimestre» baja su base verificada y recalcula", "4T2019" in pg.evaluate("document.querySelector('#mdLab h3').textContent"), pg.evaluate("document.querySelector('#mdLab h3').textContent"))
        ok("sin errores de JavaScript en el recorrido", not errs, errs[:3])
        b.close()
    srv.shutdown()
    k = sum(1 for c, _ in R if c)
    print(f"\n{k} pasaron, {len(R) - k} fallaron")
    sys.exit(0 if k == len(R) else 1)


if __name__ == "__main__":
    main()
