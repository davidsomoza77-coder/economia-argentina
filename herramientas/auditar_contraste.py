"""Auditoría de contraste del texto visible, en modo día o noche.

Recorre las vistas principales y, para cada texto visible, compara su color con el fondo efectivo (el primer antecesor con color de
fondo opaco). Informa los textos por debajo de 4,5:1 (3:1 si es grande: 24 px, o 18,7 px en negrita). Los textos sobre imágenes o
degradados no se miden y se cuentan aparte.

Uso: python herramientas/auditar_contraste.py --puerto 8800 [--tema noche|dia] [--vistas inicio,observatorio] [--max 12]
Sale con código 1 si encuentra textos con poco contraste."""
import argparse, os, sys

VISTAS = ["inicio", "observatorio", "observatorio/act", "observatorio/cat", "finanzas", "finanzas/rf", "microdatos", "microdatos/pobreza",
          "econometria", "econometria/ts", "modelos", "empresas", "proyectos", "informes", "ayuda"]

JS = r"""((REGLAS)=>{
const lum=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return [p[0],p[1],p[2],p.length>3?p[3]:1]};
const mezcla=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3]));
const fondo=el=>{const capas=[];for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage&&cs.backgroundImage!=='none'&&!/gradient/.test(cs.backgroundImage))return null;
  if(/gradient/.test(cs.backgroundImage||''))return null;const c=parse(cs.backgroundColor);if(c&&c[3]>0){capas.push(c);if(c[3]>=.99)break}}
  let b=[255,255,255];if(document.documentElement.dataset.theme==='dark'&&!capas.some(c=>c[3]>=.99))b=[0,0,0];
  for(let i=capas.length-1;i>=0;i--)b=mezcla(capas[i],b);return b};
const REG=[];const junta=(rs)=>{for(const r of rs){if(r.cssRules&&!r.selectorText){if(!r.media||matchMedia(r.media.mediaText).matches)junta(r.cssRules)}else if(r.selectorText)REG.push(r)}};for(const sh of document.styleSheets){try{junta(sh.cssRules)}catch(e){}}
const regla=(el,prop)=>{let u=null;if(el.style&&el.style.getPropertyValue(prop))return 'style="'+prop+':'+el.style.getPropertyValue(prop)+'"';for(const r of REG){if(!r.style.getPropertyValue(prop))continue;try{if(el.matches(r.selectorText))u=r}catch(e){}}return u?u.selectorText.slice(0,90)+' {'+prop+':'+r2(u.style.getPropertyValue(prop))+'}':''};const r2=v=>v.slice(0,40);
const conFondo=el=>{for(let e=el;e;e=e.parentElement){const c=parse(getComputedStyle(e).backgroundColor);if(c&&c[3]>0)return e}return null};
const vistos=new Set(),malos=[];let n=0,sinMedir=0;
const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
while(tw.nextNode()){const t=tw.currentNode;if(!t.data.trim())continue;const el=t.parentElement;if(!el||vistos.has(el))continue;vistos.add(el);
  if(el.closest('[hidden],[aria-hidden=true],script,style,noscript,option,svg,canvas'))continue;
  const lab=el.closest('label');if(el.closest('[disabled],[aria-disabled=true]')||(lab&&lab.querySelector('input:disabled,select:disabled')))continue;  // los controles inactivos no se miden (WCAG 1.4.3)
  const r=el.getBoundingClientRect();if(!r.width||!r.height||r.bottom<0||r.top>innerHeight*3)continue;
  const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity===0||cs.display==='none')continue;
  let op=1;for(let e=el;e;e=e.parentElement)op*=+getComputedStyle(e).opacity;if(op<.05)continue;
  if(el.offsetParent===null&&cs.position!=='fixed')continue;
  const c=parse(cs.color);if(!c)continue;const b=fondo(el);if(!b){sinMedir++;continue}
  const f=mezcla([c[0],c[1],c[2],c[3]*op],b);const L1=lum(f),L2=lum(b),cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
  const px=parseFloat(cs.fontSize),w=+cs.fontWeight,grande=px>=24||(px>=18.66&&w>=700),min=grande?3:4.5;n++;
  if(cr<min){const sel=(e=>{const p=[];for(let k=0;e&&k<3;k++,e=e.parentElement)p.unshift(e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.classList.length?'.'+[...e.classList].slice(0,2).join('.'):''));return p.join(' > ')})(el);
    const fe=conFondo(el);malos.push({cr:+cr.toFixed(2),min,txt:t.data.trim().slice(0,50),sel,color:cs.color,fondo:'rgb('+b.map(Math.round).join(',')+')',rc:REGLAS?regla(el,'color'):'',rf:REGLAS&&fe?(fe.tagName.toLowerCase()+(fe.id?'#'+fe.id:'')+'.'+[...fe.classList].slice(0,2).join('.')+' ← '+regla(fe,'background-color')||regla(fe,'background')):''})}}
return {n,sinMedir,malos}})"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--puerto", type=int, default=8800)
    ap.add_argument("--tema", choices=["noche", "dia"], default="noche")
    ap.add_argument("--vistas", default=",".join(VISTAS))
    ap.add_argument("--max", type=int, default=12)
    ap.add_argument("--ancho", type=int, default=1344)
    ap.add_argument("--todas", action="store_true", help="recorre las vistas de tests/e2e.py")
    ap.add_argument("--reglas", action="store_true", help="muestra la regla que pone el color y el fondo")
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    total = 0
    with sync_playwright() as p:
        import os
        b = p.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("ECOARG_CHROMIUM") or None)
        ctx = b.new_context(viewport={"width": a.ancho, "height": 900}, color_scheme="dark" if a.tema == "noche" else "light")
        ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{a.puerto}/") else r.abort())
        ctx.add_init_script(f"try{{localStorage.setItem('ecoarg_tema','{a.tema}')}}catch(e){{}}")
        pg = ctx.new_page()
        if a.todas:  # las 82 vistas de tests/e2e.py, como la foto de referencia
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import foto_referencia as fr
            lista = [("inicio", None, None)] + [(m, s_, v) for m, s_, v in fr.vistas()]
            pg.goto(f"http://127.0.0.1:{a.puerto}/index.html"); pg.wait_for_timeout(3500)
        else:
            lista = [(v, None, None) for v in a.vistas.split(",")]
        for mod, sub, v in lista:
            if a.todas:
                pg.evaluate(f"location.hash='#{mod}{'/' + v if v else ''}'"); pg.wait_for_timeout(1300)
                if sub and v: pg.evaluate("([s,v])=>{const b=document.querySelector('#'+s+' button[data-v=\"'+v+'\"]');if(b&&b.getAttribute('aria-pressed')!=='true')b.click()}", [sub, v]); pg.wait_for_timeout(500)
                v = mod + ("/" + v if v else "")
            else:
                pg.goto(f"http://127.0.0.1:{a.puerto}/index.html#{mod}"); pg.wait_for_timeout(2500); v = mod
            r = pg.evaluate(JS, a.reglas)
            total += len(r["malos"])
            print(f"{v}: {r['n']} textos, {len(r['malos'])} con poco contraste, {r['sinMedir']} sobre imagen o degradado")
            vistos = set()
            for m in sorted(r["malos"], key=lambda m: m["cr"]):
                if m["sel"] in vistos: continue
                vistos.add(m["sel"])
                if len(vistos) > a.max: break
                print(f"   {m['cr']:>5} < {m['min']}  «{m['txt']}»  {m['sel']}  {m['color']} sobre {m['fondo']}")
                if a.reglas: print(f"          color: {m['rc']}\n          fondo: {m['rf']}")
        b.close()
    print(f"Total: {total} textos con poco contraste")
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
