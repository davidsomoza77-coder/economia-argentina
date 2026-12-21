# Chromium sobre copia HTML inline y almacenamiento efímero; microdatos originales precargados.
# No se comprueba carga diferida por HTTP, origen seguro ni producción.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,json
root=Path(__file__).resolve().parent.parent
html=(root/'index.html').read_text();html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text().replace('</script','<\\/script')+'\n</script>',html)
OK=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('ECOARG_CHROMIUM') or None,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);page.set_default_timeout(12000)
 errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.route('**/*',lambda r:r.abort())
 page.evaluate('''()=>{let m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}});}''')
 page.set_content(html,wait_until='domcontentloaded',timeout=30000);page.wait_for_timeout(400)
 for k in ['2025T4','2026T1','2026T2']:page.evaluate('(s)=>{window.EPH_Q=window.EPH_Q||{};window.EPH_Q[s.k]=s.base}',{'k':k,'base':json.loads((root/f'microdatos/eph_{k}.json').read_text())})
 def nav(h):page.evaluate('(h)=>location.hash=h',h);page.wait_for_timeout(350)
 def check(c,name):assert c,name;OK.append(name);print('ok',name,flush=True)
 nav('#microdatos');page.locator('#mdSub [data-v=micro]').click();page.locator('#miRun').click();page.wait_for_function('window.APP.microResultado?.n>0');check(page.locator('#miTable tbody tr').count()==5 and page.evaluate('APP.microResultado.n')==15374,'EPH real: MCO con 15374 casos y 5 coeficientes')
 with page.expect_download() as d:page.locator('#miCsv').click()
 check(d.value.suggested_filename=='eph_coeficientes.csv','Exportación CSV EPH')
 page.locator('#miDesde').select_option('2025T4');page.locator('#miMacro').evaluate('(e)=>e.closest("details").open=true');page.locator('#miMacro').select_option('infm');page.locator('#miRun').click();page.wait_for_function('window.APP.microResultado?.n>40000',timeout=90000);check(page.evaluate('APP.microResultado.n')==45169 and page.evaluate('APP.microResultado.coeficientes.every(c=>c.ee===null&&c.p===null)'),'EPH + macro, tres trimestres, inferencia omitida')
 page.screenshot(path='/tmp/rev18-micro.png',full_page=False)
 page.locator('#miMin').fill('90');check(page.locator('#miResults').is_hidden() and page.evaluate('APP.microResultado===null'),'Edición invalida resultados EPH')
 nav('#econometria');page.locator('#ecoMenu').select_option('ts');page.locator('#tsPreset').select_option('pt') if page.locator('#tsPreset option[value=pt]').count() else None
 page.wait_for_timeout(250);check(page.locator('#tsPanel_res').is_visible() and page.locator('#tsPanel_graf').is_hidden(),'Pestaña inicial resultados')
 page.locator('#tsTabBtn_graf').click();check(page.locator('#tsPanel_graf').is_visible(),'Gráficos accesibles por pestaña')
 page.locator('#tsTabBtn_diag').click();check(page.locator('#tsPanel_diag').is_visible(),'Diagnósticos accesibles por pestaña')
 page.locator('#tsTabBtn_repro').click();check(page.locator('#tsPanel_repro').is_visible(),'Reproducibilidad accesible por pestaña')
 check(page.evaluate('!!APP.tsResultado'),'Instantánea de regresión válida')
 with page.expect_download() as d:page.locator('#tsResumenJson').click()
 check(d.value.suggested_filename=='regresion_resultado.json','Resultado MCO JSON')
 page.locator('#tsTabBtn_res').click();page.locator('#pjOpen').click();page.locator('#pjName').fill('Modelo A');page.locator('#pjSave').click();page.locator('#pjClose').click()
 page.locator('#tsSe').select_option('hc1');page.locator('#pjOpen').click();page.locator('#pjName').fill('Modelo B');page.locator('#pjSave').click();page.locator('#pjClose').click()
 nav('#proyectos');check(page.locator('#wsCmpA option').count()>=3,'Dos regresiones guardadas en espacio de trabajo');page.locator('#wsCmpA').select_option('0');page.locator('#wsCmpB').select_option('1');page.locator('#wsCmp').click();check('compatibles' in page.locator('#wsCmpOut').inner_text(),'Comparación de regresiones sobre misma muestra')
 page.screenshot(path='/tmp/rev18-projects.png',full_page=False)
 page.locator('#wsPj [data-ws]').first.click();page.wait_for_timeout(2000);check(page.evaluate('location.hash')=='#econometria','Apertura desde proyectos')
 page.evaluate("()=>{document.querySelectorAll('#tsX input:checked').forEach(i=>i.checked=false);APP.ECOR.ts()}");page.wait_for_timeout(100);check(page.locator('#tsTab tbody tr').count()==0 and page.locator('#tsResumenJson').is_disabled(),'Regresión inválida: no exporta resultado anterior')
 # El panel del asistente se abre con el botón existente (si la vista está cerrada).
 page.evaluate("()=>{let d=document.querySelector('#asQ');for(let p=d;p;p=p.parentElement){if(p.tagName==='DETAILS')p.open=true;}let t=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Asistente');if(t)t.click()}")
 # ejecutar directamente por la interfaz, incluso si el drawer no se abre en copia inline
 page.locator('#asQ').evaluate("e=>{e.value='Convertir TNA 30% a TEA, 30 días, base 365';}");page.locator('#asIr').evaluate('e=>e.click()');page.wait_for_function("document.querySelector('#asOut').textContent.includes('34,5')");check('TEA' in page.locator('#asOut').inner_text() or 'TEA' in page.locator('#asOut').text_content(),'Asistente conversión de tasa')
 page.locator('#asRutas button').first.evaluate('e=>e.click()');page.wait_for_timeout(500);check(page.evaluate('location.hash')=='#finanzas' and page.locator('#ctV').input_value()=='30' and page.locator('#ctB').input_value()=='365' and page.locator('#estCt').is_visible(),'Asistente abre conversor con parámetros de la consulta');
 check(not errs,'Sin excepciones JavaScript en recorridos');print('ERRORS',errs,flush=True);b.close()
 print(f'{len(OK)} pasaron, 0 fallaron',flush=True)
