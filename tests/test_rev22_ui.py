"""Aceptación HTTP local, almacenamiento real, sin proveedor externo."""
import pathlib, threading, http.server, functools, os
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{srv.server_port}/index.html'
n=0;fail=0

def ck(c,s):
    global n,fail
    if c:n+=1;print('ok',s,flush=True)
    else:fail+=1;print('FALLA',s,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('ECOARG_CHROMIUM') or None,args=['--no-sandbox','--disable-dev-shm-usage']);ctx=b.new_context(viewport={'width':1440,'height':900});pg=ctx.new_page();pg.set_default_timeout(12000);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url.split('/index.html')[0]) else r.abort());pg.goto(url+'#microdatos/constructor',wait_until='load',timeout=30000);pg.wait_for_timeout(500)
 ck(pg.locator('#cmEph').is_visible() and pg.evaluate('location.hash')=='#econometria','enlace EPH directo en frío HTTP lleva a Estimación de modelos');ck(pg.evaluate('isSecureContext && !!crypto.subtle'),'origen seguro local y WebCrypto');pg.evaluate("APP.constructorEPH.cargarCaso('desoc')");pg.wait_for_function("/personas/.test(document.getElementById('ceEstado').textContent)",timeout=30000);ck('Efecto marginal' in pg.locator('#ceRes').inner_text(),'logit EPH con base real de carga diferida');pg.evaluate("(()=>{const s=document.getElementById('miMetodo');s.value='logit';s.dispatchEvent(new Event('change'));document.getElementById('miRun').click()})()");pg.wait_for_function('!!APP.microResultado',timeout=25000);ck(pg.evaluate('APP.microResultado.n>0'),'motor EPH heredado (proyectos guardados) estima con la base real');
 out=pg.evaluate('''async()=>{const E=window.ECO,r=structuredClone(APP.microResultado);r.contrato='ecoarg-resultado-eph-v1';r.version_motor='micro_laboratorio Rev22';delete r.huella_resultado;r.huella_resultado=await E.sha32(E.canon(r));const reg=await E.registro.guardar('eph',r,{etiqueta:'prueba HTTP'});const pr=await E.registro.crearProyecto('Prueba');await E.registro.agregarAProyecto(pr.id,{registro:reg.id});const paq=await E.registro.exportarProyecto(pr.id);const imp=await E.registro.importarProyecto(paq);return {id:reg.id,proyecto:imp.proyecto,repetidos:imp.repetidos.length,backend:E.registro.backend}}''');ck(out['backend']=='indexeddb' and out['repetidos']==1,'importación real IndexedDB con registro repetido');pg.reload(wait_until='load');pg.wait_for_timeout(300);ck(pg.evaluate('async id=>!!await ECO.registro.obtener(id)',out['id']),'persistencia real tras recarga');ck(pg.evaluate('async id=>(await ECO.registro.obtenerProyecto(id)).registros.length===1',out['proyecto']),'proyecto importado conserva referencia');
 pg.goto(url+'#econometria/arima',wait_until='load');pg.wait_for_timeout(300);ck(pg.locator('#ecoMenu').input_value()=='ari','enlace ARIMA en frío');ck(pg.locator('#ecoConfig22').is_visible() and pg.locator('#ecoGuardar22').is_visible(),'accesos comunes econometría');pg.goto(url+'#finanzas/cot',wait_until='load');pg.wait_for_timeout(400)
 for w in [320,360,390,430]:
    pg.set_viewport_size({'width':w,'height':844});pg.wait_for_timeout(150);z=pg.evaluate('({w:document.documentElement.scrollWidth,v:innerWidth})');ck(z['w']<=w+2,f'Dólar hoy {w}px ({z})');pg.screenshot(path=str(root/f'pruebas_rev22/dolar_{w}.png'))
 ck(not errs,'sin excepciones JS '+repr(errs));b.close()
srv.shutdown();print(f'{n} pasaron, {fail} fallaron',flush=True);raise SystemExit(bool(fail))
