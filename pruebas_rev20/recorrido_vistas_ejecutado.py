from pathlib import Path
import re,sys,json,time
from playwright.sync_api import sync_playwright
root=Path('/tmp/rev20/ecoarg');sys.path.insert(0,str(root/'tests'));from e2e import VISTAS
html=(root/'index.html').read_text();html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text().replace('</script','<\\/script')+'\n</script>',html)
# Original assets, in-memory HTML and original bases; no local HTTP/production claim.
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']); pg=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);pg.set_default_timeout(25000)
 errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('**/*',lambda r:r.abort())
 pg.evaluate('''()=>{let m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}});}''')
 pg.set_content(html,wait_until='domcontentloaded',timeout=30000)
 for path in [root/'microdatos/eph_2026T2.js',root/'microdatos/hog_2026T2.js']:pg.add_script_tag(content=path.read_text())
 pg.add_script_tag(content=(root/'cotizaciones.js').read_text());pg.wait_for_timeout(300)
 print('Inicialización, errores:',errs,flush=True)
 for h,nav,v in VISTAS:
  old=len(errs);t=time.monotonic(); result={}; error=None
  try:
   pg.evaluate('(h)=>location.hash="#"+h',h);pg.wait_for_timeout(100)
   if nav=='modSub':pg.select_option('#modSel',v)
   elif nav=='ecoSub':pg.select_option('#ecoMenu',v)
   elif nav:pg.click(f'#{nav} button[data-v={v}]')
   pg.wait_for_timeout(200)
   result=pg.evaluate('''()=>{const s=document.querySelector('main section.on');return {section:s.id,c:[...s.querySelectorAll('canvas')].filter(e=>e.offsetParent).length,t:[...s.querySelectorAll('.tiles .tile,table tbody tr,.msg,.card')].filter(e=>e.offsetParent).length,loads:[...s.querySelectorAll('[id$="Load"]')].filter(e=>!e.hidden&&e.offsetParent).map(e=>e.textContent.trim()).filter(Boolean),crypto:!!crypto.subtle}}''')
  except Exception as e:error=str(e)[:350]
  ok=not error and len(errs)==old and result.get('c',0)+result.get('t',0)>0 and not any('Cargando' in s or 'No se pudo cargar' in s for s in result.get('loads',[]))
  row={'vista':h+'/'+str(v or '-'),'ok':ok,'contenido':result,'errores':errs[old:],'excepcion':error,'segundos':round(time.monotonic()-t,2)};results.append(row); print(json.dumps(row,ensure_ascii=False),flush=True)
 b.close()
Path('/mnt/data/auditoria_rev20/vistas_inline.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print('Vistas:',sum(r['ok'] for r in results),'de',len(results),flush=True)
