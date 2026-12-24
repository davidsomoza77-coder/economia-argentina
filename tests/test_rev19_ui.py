# Chromium sobre copia HTML inline y almacenamiento efímero; microdatos originales precargados.
# No se comprueba carga diferida por HTTP, origen seguro ni producción.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,json
root=Path(__file__).resolve().parent.parent
html=(root/'index.html').read_text();html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text().replace('</script','<\\/script')+'\n</script>',html)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('ECOARG_CHROMIUM') or None,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);page.set_default_timeout(12000)
 errs=[];page.on('pageerror',lambda e:errs.append(e.stack or str(e)));page.route('**/*',lambda r:r.abort())
 page.evaluate('''()=>{let m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}}});}''')
 page.set_content(html,wait_until='domcontentloaded',timeout=30000);page.wait_for_timeout(400)
 # Usar las bases completas del navegador (el JSON reducido omite hijos, pareja y hogar usados por Heckman).
 for k in ['2025T4','2026T1','2026T2']:page.add_script_tag(content=(root/f'microdatos/eph_{k}.js').read_text())
 def nav(h):page.evaluate('(h)=>location.hash=h',h);page.wait_for_timeout(350)
 checks=[]
 def check(c,name):assert c,name;checks.append(name);print('ok',name,flush=True)
 nav('#microdatos');research=page.get_by_role('button',name='Constructor anterior',exact=True)
 check(research.count()==1 and research.is_enabled() and research.is_visible(),'El constructor anterior sigue como botón activo y visible en Modelos propios')
 research.focus();page.keyboard.press('Enter');check(page.locator('#microLab').is_visible() and research.get_attribute('aria-pressed')=='true','Enter abre el constructor y marca el botón activo')
 page.locator('#mdSub [data-v=hk]').click();check(page.locator('#microLab').is_hidden() and research.get_attribute('aria-pressed')=='false','Heckman conserva su acceso independiente')
 page.locator('#gq').fill('constructor anterior');page.locator('#gqRes button').filter(has_text='Constructor anterior de microdatos').click();check(page.locator('#microLab').is_visible() and research.get_attribute('aria-pressed')=='true','Buscador global abre el constructor')
 page.locator('#miPreset').select_option('unemp');check(page.locator('#miMetodo').input_value()=='logit' and page.locator('#miY').input_value()=='desocupado','Ejemplo de investigación selecciona logit y desocupación')
 check(page.locator('#miY option[value=logIngreso]').evaluate('e=>e.disabled') and page.locator('#miSe option[value=cluster]').evaluate('e=>e.disabled'),'Opciones incompatibles deshabilitadas')
 page.locator('#miRun').click();page.wait_for_function('APP.microResultado?.metodo==="logit"');check(page.evaluate('APP.microResultado.n')==20668 and page.locator('#miTable tbody tr').count()==5,'Logit ejecutado con base real')
 check(page.locator('#miOrHead').is_visible() and page.locator('#miAmeHead').is_visible(),'Columnas odds ratio y marginales visibles')
 with page.expect_download() as d:page.locator('#miJson').click()
 data=json.loads(Path(d.value.path()).read_text());check(data['tipo']=='eph-logit-v1' and data['coeficientes'][4]['efectoMarginal']>0,'Exportación JSON no lineal con marginales')
 page.locator('#microLab summary').first.evaluate('e=>e.scrollIntoView({block:"start"})');page.screenshot(path='/tmp/rev19-logit.png',full_page=False)
 page.locator('#miGuardar').click();page.locator('#pjName').fill('Logit de desocupación');page.locator('#pjSave').click();page.locator('#pjClose').click()
 nav('#proyectos');
 with page.expect_download() as d:page.evaluate('APP.pjExportar(0)')
 exported=d.value.path();page.locator('#pjOpen').click();page.locator('#pjFile').set_input_files(str(exported));page.wait_for_function('document.querySelector("#pjMsg").textContent.includes("Proyecto importado")');check(page.evaluate('APP.pjTrabajos().length')==2,'Importación de proyecto logit exportado');page.locator('#pjClose').click();nav('#microdatos');nav('#proyectos');page.locator('#wsPj [data-ws]').last.click();page.wait_for_function('APP.microResultado?.metodo==="logit" && !document.querySelector("#miRun").disabled && !document.querySelector("#pjMsg").textContent.includes("Restaurando")',timeout=20000);check(page.locator('#miMetodo').input_value()=='logit' and page.evaluate('APP.microResultado.n')==20668,'Recuperación de proyecto logit')
 page.locator('#miPreset').select_option('active');check(page.locator('#miResults').is_hidden(),'Cambio de ejemplo limpia resultados previos');page.locator('#miRun').click();page.wait_for_function('APP.microResultado?.metodo==="probit"');check(page.evaluate('APP.microResultado.n')==28197 and page.locator('#miOrHead').is_hidden(),'Probit real, sin odds ratio')
 page.locator('#miPreset').select_option('median');check(page.locator('#miTau').is_visible(),'Selector de cuantiles visible');page.locator('#miTau').select_option('0.25');page.locator('#miRun').click();page.wait_for_function('APP.microResultado?.metodo==="cuantil"',timeout=30000);check(page.evaluate('APP.microResultado.spec.tau')==.25 and page.locator('#miChartCard').is_hidden(),'Cuantil P25 sin gráfico engañoso de media')
 check(page.evaluate('APP.microResultado.coeficientes.every(c=>c.ee===null&&c.p===null)'),'Cuantil sin inferencia')
 with page.expect_download() as d:page.locator('#miCsv').click()
 check('eph-cuantil-v1' in Path(d.value.path()).read_text(encoding='utf-8-sig'),'CSV de cuantil')
 page.locator('#miPreset').select_option('hetero');page.locator('#miDesde').evaluate('e=>e.closest("details").open=true');page.locator('#miDesde').select_option('2025T4');page.locator('#miDeflactor').select_option('ipc');page.locator('#miEFTrimestre').evaluate('e=>e.closest("details").open=true');page.locator('#miEFTrimestre').check();page.locator('#miRun').click();page.wait_for_function('APP.microResultado?.spec.efTrimestre===true',timeout=20000);check(page.evaluate('APP.microResultado.coeficientes.length')==13 and not page.evaluate('APP.microResultado.inferencia'),'MCO con controles de región, trimestre e interacción')
 page.locator('#miMacro').evaluate('e=>e.closest("details").open=true');page.locator('#miMacro').select_option('infm');page.locator('#miRun').click();page.wait_for_function('document.querySelector("#miLoad").textContent.includes("colineal")');check(page.locator('#miResults').is_hidden() and page.evaluate('APP.microResultado===null'),'Bloquea macro con efectos fijos trimestrales y no exporta resultado previo')
 check(not errs,'Sin excepciones JavaScript en el recorrido: '+repr(errs));print(f'{len(checks)} pasaron, 0 fallaron');b.close()
