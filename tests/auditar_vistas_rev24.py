import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,json,time
root=Path(__file__).resolve().parent.parent; logs=root/'pruebas_rev24'; html=(root/'index.html').read_text(); html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text().replace('</script','<\\/script')+'\n</script>',html)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('ECOARG_CHROMIUM') or None,args=['--no-sandbox','--disable-dev-shm-usage']); pg=b.new_page(viewport={'width':1440,'height':900}); pg.set_default_timeout(7000); err=[];pg.on('pageerror',lambda e:err.append(str(e))); pg.route('**/*',lambda r:r.abort());
 pg= b.new_page(viewport={'width':1440,'height':900}); pg.set_default_timeout(7000); pg.on('pageerror',lambda e:err.append(str(e))); pg.route('**/*',lambda r:r.abort()); pg.evaluate('''()=>{let m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}});}''');pg.set_content(html,wait_until='domcontentloaded',timeout=25000);pg.add_script_tag(content=(root/'microdatos/eph_2026T2.js').read_text());
 print('ENV',pg.evaluate('({secure:isSecureContext,crypto:!!crypto.subtle,app:!!window.APP})'),flush=True)
 # Inspect and exercise navigation at two widths; record errors/overflow and model capture state.
 routes=pg.evaluate('''()=>({observatorio:[...document.querySelectorAll('#obsSub button[data-v]')].map(x=>x.dataset.v),finanzas:[...document.querySelectorAll('#finSub button[data-v]')].map(x=>x.dataset.v),econometria:[...document.querySelectorAll('#ecoMenu option')].map(x=>x.value),microdatos:[...document.querySelectorAll('#mdSub button[data-v]')].map(x=>x.dataset.v),modelos:[...document.querySelectorAll('#modSub button[data-v]')].map(x=>x.dataset.v),empresas:[''],informes:[''],proyectos:[''],ayuda:['']})''');print('ROUTES',json.dumps(routes),flush=True)
 rows=[]
 for section,views in routes.items():
  for view in views:
   route='#'+section+('/'+view if view else '')
   try:
    pg.set_viewport_size({'width':390,'height':844}); pg.evaluate('(h)=>location.hash=h',route);pg.wait_for_timeout(150)
    z=pg.evaluate('''([s,v])=>{let e=document.getElementById(s),sub={observatorio:'obsSub',finanzas:'finSub',econometria:'ecoSub',microdatos:'mdSub',modelos:'modSub'}[s], active=sub?document.querySelector('#'+sub+' button[aria-pressed=true]')?.dataset.v:null;return {visible:!!e?.getClientRects().length,active,scroll:document.documentElement.scrollWidth,viewport:innerWidth,overflow:[...document.querySelectorAll('main section:not([hidden]) *')].filter(x=>x.getClientRects().length&&x.getBoundingClientRect().right>innerWidth+3).slice(0,4).map(x=>[x.tagName,x.id,Math.round(x.getBoundingClientRect().right)]),capture:!!window.ECO.comunActual?.(window.APP.ECOB[v]||window.APP.MDB[v])}}''',[section,view]);z.update(route=route,errors=err[:]);err.clear();rows.append(z);print(json.dumps(z),flush=True)
   except Exception as e:print('ERROR',route,str(e),flush=True)
 (logs/'ui_results.json').write_text(json.dumps(rows,indent=2));b.close()
