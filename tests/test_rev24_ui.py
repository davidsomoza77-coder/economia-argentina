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
 tests=[];measure=[]
 for route in ['#microdatos/dec','#modelos/fe','#modelos/oat']:
  nav(route)
  for w in (320,360,390,430,768,1024,1440):
   pg.set_viewport_size({'width':w,'height':844});pg.wait_for_timeout(100);s=pg.evaluate('document.documentElement.scrollWidth');measure.append(dict(route=route,width=w,scroll=s));tests.append(check(s<=w,f'{route} {w}px → {s}px'))
 nav('#microdatos/constructor');tests.append(check(pg.locator('#ceQ0').is_visible(),'período visible en Estimación de modelos con microdatos'))
 nav('#econometria/csv');pg.set_viewport_size({'width':1200,'height':900});pg.locator('#cvF').set_input_files({'name':'ok.csv','mimeType':'text/csv','buffer':('y,x\n'+'\n'.join(f'{2+3*i+(i%2)},{i}' for i in range(1,25))).encode()});pg.wait_for_timeout(350)
 pg.locator('#cvY').select_option('y');pg.locator('#cvX input[value="x"]').check();pg.wait_for_timeout(300);tests.append(check(pg.locator('#cvTab tbody tr').count()==2,'CSV válido genera tabla'));tests.append(check(pg.locator('#cvTabRepro').count()==1,'CSV válido ofrece script'))
 pg.locator('#cvF').set_input_files({'name':'bad.csv','mimeType':'text/csv','buffer':b'bad'});pg.wait_for_timeout(350);tests.append(check(pg.locator('#cvTab tbody tr').count()==0,'CSV inválido borra tabla'));tests.append(check(pg.locator('#cvTabRepro').count()==0,'CSV inválido retira script'));tests.append(check(pg.evaluate('!ECO.comunActual("ecoCsv")'),'CSV inválido invalida captura'));tests.append(check(not errs,'sin excepciones JS: '+repr(errs)));
 (root/'pruebas_rev24'/'medidas_ui.json').write_text(json.dumps(measure,indent=2));print(f'{sum(tests)} pasaron, {len(tests)-sum(tests)} fallaron',flush=True);b.close();assert all(tests)
