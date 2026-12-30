"""Foto de referencia de las vistas de la plataforma, para refactorizar sin cambiar nada de lo que se ve.

Recorre todas las vistas de `tests/e2e.py` (VISTAS) en un sitio servido localmente y guarda, por vista: el texto visible de la
sección, las tarjetas, los datos de cada gráfico visible (tipo, rótulos, series, valores, eje y visibilidad), las tablas, los
controles con su valor y una captura. Después compara dos fotos y lista cada diferencia.

Uso:
  python herramientas/foto_referencia.py capturar --puerto 8801 --salida /tmp/foto_ref
  python herramientas/foto_referencia.py comparar /tmp/foto_ref /tmp/foto_nueva [--pixeles]

La foto se toma sin red externa (solo 127.0.0.1), con la misma ventana y sin animaciones (navigator.webdriver), así que dos
capturas del mismo sitio dan lo mismo. Requiere Playwright y, para --pixeles, Pillow.
"""
import argparse, json, os, sys, hashlib, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent

FOTO = r"""(()=>{const vis=e=>!!(e&&e.offsetParent);const sec=document.querySelector('main section.on')||document.querySelector('main');const o={};
const limpio=t=>String(t||'').replace(/en vivo, \d{2}:\d{2} h/g,'en vivo').replace(/\s+/g,' ').trim();
o.texto=limpio(sec?sec.innerText:'');
o.cabecera=limpio((document.getElementById('modHead')||{}).innerText);
o.tarjetas=[...sec.querySelectorAll('.tile')].filter(vis).map(t=>limpio(t.innerText));
o.graficos={};for(const k of Object.keys(APP.CH||{})){const c=APP.CH[k];if(!c||!c.canvas||!vis(c.canvas)||!sec.contains(c.canvas))continue;
  o.graficos[k]=JSON.stringify([c.config.type,c.data.labels,c.data.datasets.map((d,i)=>[d.label,d.data,d.type||null,d.yAxisID||null,c.isDatasetVisible(i)])])}
o.tablas=[...sec.querySelectorAll('table')].filter(vis).map(t=>limpio(t.innerText));
o.controles=[...sec.querySelectorAll('input,select,textarea')].filter(e=>e.id&&vis(e)).map(e=>e.id+'='+(e.type==='checkbox'||e.type==='radio'?e.checked:e.value));
// v57: estructura normalizada de las regiones comunes (barra, buscador, cabecera, portada y pie): etiqueta, atributos ordenados
// y texto, sin depender del orden en que se escribieron los atributos, para comprobar que el HTML de base da el mismo resultado
const norm=e=>{if(e.nodeType===3){const t=e.textContent.replace(/\s+/g,' ').trim();return t?JSON.stringify(t):''}if(e.nodeType!==1)return '';
  if(e.tagName==='svg'||e.tagName==='SVG')return '<svg '+[...e.attributes].map(a=>a.name+'='+a.value).sort().join(' ')+'>';
  const at=[...e.attributes].filter(a=>a.name!=='style'||e.style.length).map(a=>a.name+'='+(a.name==='class'?a.value.split(/\s+/).filter(Boolean).sort().join('.'):a.value)).sort().join(' ');
  return '<'+e.tagName.toLowerCase()+(at?' '+at:'')+'>'+[...e.childNodes].map(norm).join('')+'</'+e.tagName.toLowerCase()+'>'};
o.estructura={};for(const q of ['#barra','#gqPanel','#modHead','#inicio','main > footer','#lateral']){const e=document.querySelector(q);o.estructura[q]=e?norm(e):null}
o.clases=[document.documentElement.className.split(/\s+/).sort().join(' '),document.body.className.split(/\s+/).sort().join(' ')];
o.ids=[...sec.querySelectorAll('[id]')].filter(e=>e.matches('input,select,textarea,button,canvas,table')).map(e=>e.id).sort();
return o})()"""


def vistas():
    src = (RAIZ / "tests" / "e2e.py").read_text(encoding="utf-8")
    ns = {}
    exec("VISTAS =" + src.split("VISTAS =", 1)[1].split("\ndef _dolarapi_simulada")[0], ns)
    return ns["VISTAS"]


def capturar(puerto, salida, ancho=1440, alto=900):
    from playwright.sync_api import sync_playwright
    salida = pathlib.Path(salida); (salida / "capturas").mkdir(parents=True, exist_ok=True)
    out, errs = {}, []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("ECOARG_CHROMIUM") or None, args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": ancho, "height": alto})
        ctx.route("**/*", lambda r: r.abort() if not r.request.url.startswith("http://127.0.0.1") else r.continue_())
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://127.0.0.1:{puerto}/index.html"); pg.wait_for_timeout(3500)
        out["#inicio"] = pg.evaluate(FOTO.replace("document.querySelector('main section.on')||", "document.getElementById('inicio')||"))
        pg.screenshot(path=str(salida / "capturas" / "inicio.png"))
        for mod, sub, v in vistas():
            h = "#" + mod + ("/" + v if v else "")
            pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(1500)
            if sub and v:
                pg.evaluate("([s,v])=>{const b=document.querySelector('#'+s+' button[data-v=\"'+v+'\"]');if(b&&b.getAttribute('aria-pressed')!=='true')b.click()}", [sub, v])
                pg.wait_for_timeout(1300)
            pg.evaluate("(()=>{const b=document.getElementById('coyVerTodos'),t=document.getElementById('coyTiles');if(b&&t&&t.hidden)b.click()})()")
            pg.wait_for_timeout(250); pg.evaluate("scrollTo(0,0)")
            out[h] = pg.evaluate(FOTO)
            pg.screenshot(path=str(salida / "capturas" / (h[1:].replace("/", "_") + ".png")), full_page=True)
        out["_errores"] = errs
        b.close()
    (salida / "foto.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(f"Foto de {len(out) - 1} vistas en {salida} ({sum(len(x.get('graficos', {})) for k, x in out.items() if k != '_errores')} gráficos); errores de JavaScript: {len(errs)}")


def comparar(a, b, pixeles=False):
    A = json.loads((pathlib.Path(a) / "foto.json").read_text(encoding="utf-8"))
    B = json.loads((pathlib.Path(b) / "foto.json").read_text(encoding="utf-8"))
    dif = []
    for h in A:
        if h == "_errores": continue
        if h not in B: dif.append((h, "falta la vista")); continue
        x, y = A[h], B[h]
        for campo in ("texto", "cabecera", "tarjetas", "tablas", "controles", "clases"):
            if x.get(campo) != y.get(campo): dif.append((h, campo))
        if x.get("ids") is not None:
            faltan = sorted(set(x["ids"]) - set(y.get("ids", [])))
            if faltan: dif.append((h, "controles que faltan", faltan[:8]))
        ex, ey = x.get("estructura") or {}, y.get("estructura") or {}
        for q in ex:
            if ex[q] != ey.get(q):
                a_, b_ = ex[q] or "", ey.get(q) or ""
                k = next((i for i in range(min(len(a_), len(b_))) if a_[i] != b_[i]), min(len(a_), len(b_)))
                dif.append((h, "estructura de " + q, "…" + a_[max(0, k - 80):k + 80] + "  ≠  …" + b_[max(0, k - 80):k + 80]))
        gx, gy = x.get("graficos", {}), y.get("graficos", {})
        if set(gx) != set(gy): dif.append((h, "gráficos distintos", sorted(set(gx) ^ set(gy))[:8]))
        for k in gx:
            if k in gy and gx[k] != gy[k]: dif.append((h, "datos del gráfico", k))
    if pixeles:
        from PIL import Image, ImageChops
        for f in sorted((pathlib.Path(a) / "capturas").glob("*.png")):
            g = pathlib.Path(b) / "capturas" / f.name
            if not g.exists(): dif.append((f.stem, "falta la captura")); continue
            i1, i2 = Image.open(f).convert("RGB"), Image.open(g).convert("RGB")
            if i1.size != i2.size: dif.append((f.stem, "captura de otro tamaño", i1.size, i2.size)); continue
            caja = ImageChops.difference(i1, i2).getbbox()
            if caja: dif.append((f.stem, "píxeles distintos", caja))
    nv = len(A) - 1
    print(f"Vistas comparadas: {nv}. Errores de JavaScript: {len(A.get('_errores', []))} antes, {len(B.get('_errores', []))} después.")
    for d in dif: print("  DIFERENCIA", *d)
    print("Sin diferencias." if not dif else f"{len(dif)} diferencias.")
    return 0 if not dif and len(B.get("_errores", [])) <= len(A.get("_errores", [])) else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); s = ap.add_subparsers(dest="cmd", required=True)
    c = s.add_parser("capturar"); c.add_argument("--puerto", type=int, required=True); c.add_argument("--salida", required=True)
    c.add_argument("--ancho", type=int, default=1440); c.add_argument("--alto", type=int, default=900)
    k = s.add_parser("comparar"); k.add_argument("a"); k.add_argument("b"); k.add_argument("--pixeles", action="store_true")
    r = ap.parse_args()
    sys.exit(capturar(r.puerto, r.salida, r.ancho, r.alto) if r.cmd == "capturar" else comparar(r.a, r.b, r.pixeles))
