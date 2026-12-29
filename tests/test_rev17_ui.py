# Prueba de recorrido en copia HTML inline sin red (Chromium local, Playwright, almacenamiento efímero).
# No sustituye la navegación E2E por HTTP ni la validación del origen seguro del motor Python.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import re, json
root=Path(__file__).resolve().parent.parent; html=(root/'index.html').read_text()
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text().replace('</script','<\\/script')+'\n</script>',html)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('ECOARG_CHROMIUM') or None,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);page.set_default_timeout(5000)
 errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.route('**/*',lambda r:r.abort())
 page.evaluate('''()=>{let m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}});}''')
 page.set_content(html,wait_until='domcontentloaded',timeout=30000);page.wait_for_timeout(600)
 print('INIT',page.evaluate('({app:!!window.APP,ep: Object.keys(window.APP?.SR.S||{}).filter(k=>k.startsWith("eph_ag")),idx:window.APP?.SR.idx.length})'), 'ERRORS',errs,flush=True)
 def nav(h):page.evaluate('(h)=>location.hash=h',h);page.wait_for_timeout(250)
 def q(id,txt):
  loc=page.locator('#'+id);loc.fill(txt);page.wait_for_timeout(100);print(id,txt,loc.get_attribute('aria-controls'),page.locator('#'+loc.get_attribute('aria-controls')).inner_text()[:400],flush=True);return loc
 nav('#econometria');page.locator('#ecoMenu').select_option('ts');print('search inputs',page.locator('#eco-ts input[type=search], #tsAdd, input[id^=pk]').evaluate_all('(es)=>es.map(e=>[e.id,e.placeholder,e.offsetWidth])'),flush=True)
 id=page.locator('input[aria-controls]').evaluate_all('(es)=>es.map(e=>[e.id,e.placeholder,e.offsetWidth])');print('inputs',id,flush=True)
 # dependent input is generated with predictable base id; inspect first
 y=next((x[0] for x in id if 'tsY' in x[0]),None)
 if y:q(y,'inflasión').press('Enter');print('dep',page.locator('#tsY').input_value(),flush=True)
 q('tsAdd','dolar bolza').press('Enter');print('regs',page.locator('#tsX input:checked').evaluate_all('(es)=>es.map(e=>e.value)'),flush=True)
 nav('#modelos');q('modQ','islm').press('Enter');print('model',page.locator('#modSel').input_value(),flush=True)
 nav('#informes');print('ip visible',page.locator('#ipBuscar').is_visible(),flush=True)
 if not page.locator('#ipBuscar').is_visible():page.locator('#ipBuscar').evaluate('(e)=>{let p=e.closest("details");if(p)p.open=true}')
 if page.locator('#ipBuscar').is_visible():q('ipBuscar','pbi').press('Enter');print('report',page.locator('#ipSerie').input_value(),flush=True)
 nav('#microdatos');print('EPH visible',page.locator('#ephPuenteEco').is_visible(),flush=True);page.locator('#ephPuenteEco').click();page.wait_for_timeout(600);print('bridge',page.locator('#tsY').input_value(),page.locator('#tsFq').input_value(),page.locator('#tsTiles').inner_text()[:300],page.locator('#tsMsg').inner_text()[:300],flush=True)
 # invalid regression must clear the previous result
 page.evaluate("()=>{document.querySelectorAll('#tsX input:checked').forEach(i=>i.checked=false);window.APP.ECOR.ts()}")
 print('invalid regression',page.locator('#tsTab tbody tr').count(),page.locator('#tsTiles').inner_text(),page.locator('#tsMsg').inner_text(),flush=True)
 nav('#informes');page.evaluate("APP.informeElegir('per')");q('ipBuscar','pbi').press('Enter');page.locator('#ipAdd').click();print('report selected',page.locator('#ipLista').inner_text(),flush=True)
 page.locator('#ipVer').click();page.wait_for_timeout(700);print('report preview',page.locator('#ipMsg').inner_text(),flush=True)
 nav('#proyectos');print('projects onboarding',page.locator('#wsBuscar').is_visible(),page.locator('#wsPj').inner_text(),flush=True)
 nav('#empresas');page.locator('#emNuevo').click();page.wait_for_timeout(400);nav('#proyectos');print('saved budgets',page.locator('#wsEmp').inner_text(),flush=True)
 if page.locator('[data-wsemp]').count():page.locator('[data-wsemp]').first.click();page.wait_for_timeout(400);print('open exact budget',page.evaluate('location.hash'),page.locator('#emInfo').inner_text(),flush=True)
 assert not errs, errs
 print('ERRORS',errs,flush=True);b.close()
