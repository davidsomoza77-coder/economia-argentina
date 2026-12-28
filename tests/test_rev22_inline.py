import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,json
root=Path(__file__).resolve().parent.parent;html=(root/'index.html').read_text();html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text().replace('</script','<\\/script')+'\n</script>',html)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('ECOARG_CHROMIUM') or None,args=['--no-sandbox','--disable-dev-shm-usage']);pg=b.new_page(viewport={'width':1440,'height':900});pg.set_default_timeout(10000);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.route('**/*',lambda r:r.abort());pg.evaluate('''()=>{let m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}});}''');pg.set_content(html,wait_until='domcontentloaded',timeout=30000)
 pg.add_script_tag(content=(root/'microdatos/eph_2026T2.js').read_text());pg.wait_for_timeout(200)
 def nav(h):pg.evaluate('(h)=>location.hash=h',h);pg.wait_for_timeout(300)
 def check(c,n):print(('ok ' if c else 'FAIL ')+n,flush=True);return int(bool(c))
 tests=[];nav('#observatorio/coy');tests.append(check(pg.locator('#coyTiles [data-indicador]').count()==8,'8 accesos de indicadores'));tests.append(check(pg.evaluate("(()=>{const n=document.getElementById('rev21Publicaciones');return !!n&&n.hidden===(n.querySelectorAll('li').length===0)})()"),'avisos de publicaciones: visibles solo si hay publicaciones pendientes'));pg.locator('#coyTiles [data-indicador]').first.click();pg.wait_for_timeout(500);tests.append(check(pg.locator('#xpQ').input_value()=='' and pg.evaluate("(APP.xpEstado()||{series:[]}).series.map(z=>z.k).includes('infm')"),'indicador abre ficha (v44: con la serie cargada en el comparador)'))
 nav('#econometria/arima');tests.append(check(pg.locator('#econometria').is_visible() and pg.locator('#ecoMenu').input_value()=='ari','enlace directo ARIMA'))
 nav('#microdatos/constructor');tests.append(check(pg.locator('#cmEph').is_visible() and pg.evaluate("location.hash")=='#econometria','enlace directo EPH'));tests.append(check(pg.locator('#ceRun').is_visible(),'acción de estimar visible'));pg.screenshot(path=str(root/'pruebas_rev22/constructor_1440.png'))
 nav('#observatorio/coy');pg.screenshot(path=str(root/'pruebas_rev22/panorama_1440.png'))
 pg.set_viewport_size({'width':390,'height':844});nav('#finanzas/cot');pg.wait_for_timeout(500);z=pg.evaluate('''()=>({w:document.documentElement.scrollWidth,viewport:innerWidth,botones:[...document.querySelectorAll('#barra button, #modHead button')].filter(e=>e.offsetWidth).map(e=>({id:e.id,t:e.textContent.trim(),right:e.getBoundingClientRect().right}))})''');print(json.dumps(z),flush=True);tests.append(check(z['w']<=392,'ancho móvil Dólar hoy'));tests.append(check(any(v['id']=='pjOpen' for v in z['botones']) and all(v['right']<=392 for v in z['botones']),'acciones visibles en ancho móvil'));pg.screenshot(path=str(root/'pruebas_rev22/dolar_390.png'));
 for w in [320,360,430]:
  pg.set_viewport_size({'width':w,'height':844});pg.wait_for_timeout(150);z=pg.evaluate('({w:document.documentElement.scrollWidth,v:innerWidth})');tests.append(check(z['w']<=w+2,'ancho móvil '+str(w)+' '+str(z)));
  if z['w']>w+2: print(pg.evaluate('''()=>[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+2).map(e=>[e.tagName,e.id,e.className,e.getBoundingClientRect().right]).slice(0,35)'''),flush=True)
  pg.screenshot(path=str(root/f'pruebas_rev22/dolar_{w}.png'))
 tests.append(check('Edad' in pg.locator('#miResumen').text_content(),'resumen EPH generado'));tests.append(check(not errs,'sin excepciones JS: '+repr(errs)));print(f'{sum(tests)} pasaron, {len(tests)-sum(tests)} fallaron',flush=True);b.close()
