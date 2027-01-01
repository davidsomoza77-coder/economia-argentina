/* v30 experimental · recorridos de trabajo Rev17. Reutiliza los motores y registros existentes. */
{
const A=window.APP,{E,$,SR,esc}=A;
// Informe personalizado: selector normal + lista de sugerencias, sin una segunda especificación.
const ip=$("ipSerie");
const q=document.createElement("input");q.type="search";q.id="ipBuscar";q.placeholder="Buscar serie: PBI, inflación, MEP, EPH…";q.setAttribute("aria-label","Buscar serie para el informe");ip.before(q);
const proveedor=()=>E.catalogoSeries(SR,window.ECO_DATA,window.ECO_CAT).filter(r=>r.key&&!SR.S[r.key]?.virtual).map(r=>({...r,detalle:[r.f==="T"?"Trimestral":"Mensual",r.unidad,r.fuente].filter(Boolean).join(" · ")}));
E.sugerencias(q,proveedor,r=>{if(![...ip.options].some(o=>o.value===r.key))ip.add(new Option(r.nombre,r.key));ip.value=r.key;ip.dispatchEvent(new Event("change",{bubbles:true}));});
if(A.catalogo)A.catalogo.suscribir(()=>{const old=ip.value; if(!ip.options.length)return; ip.replaceChildren(...proveedor().map(r=>new Option(r.nombre,r.key)));if([...ip.options].some(o=>o.value===old))ip.value=old;});
// EPH: el investigador decide entre descriptivos, estimación con microdatos y series agregadas.
const eph=document.createElement("div");eph.className="card eph-puente";eph.innerHTML=`<h3>Relacionar EPH con otras fuentes</h3><p class="note">Indicadores trimestrales calculados de los 31 aglomerados urbanos. «Estimar un modelo con estos datos» lo carga en Análisis → Estimación de modelos junto con la inflación, para cruzarlo con la serie que quieras. No se emparejan personas ni se imputan meses.</p><div class="row" style="gap:10px"><label style="flex:1;min-width:220px">Indicador EPH<select id="ephPuenteSerie"></select></label><button type="button" class="btn" id="ephPuenteEco">Estimar un modelo con estos datos</button><button type="button" class="btn alt" id="ephPuenteExp">Comparar series</button></div><p class="small mute" id="ephPuenteNota"></p>`;eph.style.gridColumn="1 / -1";$("mdEv").append(eph);  // v35.1: solo en Evolución, al pie y a todo el ancho
const es=$("ephPuenteSerie");es.replaceChildren(...Object.keys(SR.S).filter(k=>SR.S[k].ephAgregado).map(k=>new Option(SR.S[k].n,k)));es.value="eph_ag_des";
const nota=()=>{$("ephPuenteNota").textContent=SR.S[es.value]?.nota||"";};es.addEventListener("change",nota);nota();
$("ephPuenteEco").addEventListener("click",()=>{location.hash="#econometria";setTimeout(()=>{$("ecoMenu").value="mod";$("ecoMenu").dispatchEvent(new Event("change"));if(A.constructor)A.constructor.cargarVariables([[es.value,"orig|niv"],["infm","orig|niv","compuesta_pct"]],"mco","0");/* v75 · UX03: con el modelo ya estimado, la pantalla va al resultado (con margen para la barra) y el foco queda en su título */const r=$("cmRes"),t=r&&!r.hidden&&r.querySelector("h3");if(t){const ir=()=>window.scrollTo({top:r.getBoundingClientRect().top+scrollY-76});ir();t.focus({preventScroll:true});setTimeout(ir,350);setTimeout(ir,900);/* lo que se arma arriba después (gráficos, listas) corre la página: se vuelve a ubicar */}else document.getElementById("ecoMod")?.scrollIntoView({block:"start"});},0);});
$("ephPuenteExp").addEventListener("click",()=>{location.hash="#observatorio";setTimeout(()=>{document.querySelector('#obsSub [data-v="cat"]').click();A.xpRestaurar({version:2,series:[{k:es.value,tr:"niv"},{k:"infm",tr:"niv"}],transformacion:"niv",frecuencia:"T",meses:0});},0);});
// En el comparador, al entrar sin series se ofrece una acción explícita.
// v80 (auditoría visual V03): sin series, la vista ofrece tres comparaciones de ejemplo en filas completas y el enlace a las frecuentes;
// los controles del comparador aparecen cuando hay una serie. Al elegir un ejemplo, la pantalla va al título del gráfico (con el foco ahí)
// y los controles de edición quedan plegados tras «Editar series»; las transformaciones del ejemplo se conservan.
const ayuda=document.createElement('div');ayuda.className='card xp-probar';ayuda.id='xpPrimeros';
const EJ=[["ipc:vi,tc:vi","120","Inflación y dólar","Variación interanual del IPC y del dólar mayorista, últimos 10 años"],["mep,ccl","","Dólar MEP y CCL","Los dos dólares financieros, últimos 3 años"],["eph_ag_des,infm","","Desocupación e inflación","Tasa de desocupación de la EPH e inflación mensual, por trimestre"]];
const nFrec=(()=>{try{return (window.ECO_COMPARACIONES&&window.ECO_COMPARACIONES.temas||[]).length||12}catch(_){return 12}})();
ayuda.innerHTML='<h3>Probá una comparación</h3><p class="note">Elegí un ejemplo para abrir el gráfico con las dos series, o buscá cualquier indicador arriba.</p><div class="xp-ejemplos ejemplos">'+EJ.map(([par,m,t,d])=>`<button type="button" class="xp-ej" data-par="${par}"${m?` data-meses="${m}"`:''}><span class="xp-ej-t">${t}</span><span class="xp-ej-d">${d}</span></button>`).join('')+`</div><p class="small" style="margin:10px 0 0"><a href="#observatorio/cat/comparaciones">Ver las ${nFrec} comparaciones frecuentes</a></p>`;
const tarjeta=$("xpSel").closest(".card");tarjeta.before(ayuda);
ayuda.addEventListener('click',e=>{const b=e.target.closest('[data-par]');if(!b)return;const ps=b.dataset.par.split(',').map(x=>x.split(':')),ks=ps.map(x=>x[0]);/* v33: «Inflación y dólar» compara las variaciones interanuales de los últimos 10 años, así el salto de dic-2023 no aplasta el resto */
  if(!A.xpRestaurar({version:2,series:ps.map(([k,tr])=>({k,tr:tr||'niv'})),transformacion:ps[0][1]||'niv',frecuencia:ks.some(k=>SR.S[k].f==='T')?'T':'M',meses:b.dataset.meses!=null?+b.dataset.meses:36}))return;
  if(A.xpPlegar)A.xpPlegar(true);
  requestAnimationFrame(()=>{const t=$("xpTitulo")||tarjeta.querySelector("h3");if(!t)return;t.tabIndex=-1;window.scrollTo({top:t.getBoundingClientRect().top+scrollY-76});t.focus({preventScroll:true});});});
const vacio=()=>{const sin=!A.xpEstado();ayuda.hidden=!sin;tarjeta.hidden=sin;const f=$("xpFicha");if(f)f.hidden=sin&&!(A.xpFichaActual&&A.xpFichaActual());};
new MutationObserver(vacio).observe($("xpSel"),{childList:true,subtree:true});if($("xpFicha"))new MutationObserver(vacio).observe($("xpFicha"),{childList:true,subtree:true});vacio();window.addEventListener("load",vacio);
// v80 (auditoría visual V09): Metodología y ayuda abre con un índice por tareas, antes de las guías largas
{const ay=$("ayuda"),cont=$("ayudaCont");if(ay&&cont&&!$("ayTareas")){
  const h3=t=>[...ay.querySelectorAll("h3")].find(h=>h.textContent.trim()===t);
  const T=[["Buscar o comparar una serie","Explorador de series, en Datos",()=>{location.hash="#observatorio/cat";}],
    ["Saber si un dato está al día","Estado de los datos y de la publicación",()=>$("ayEstadoCard")],
    ["Leer una cifra: período, estado y fuente","Cómo leer cada cifra",()=>h3("Cómo leer cada cifra")],
    ["Aprender a usar un método","Biblioteca metodológica: guías paso a paso",()=>$("bibliotecaBeta")],
    ["Citar o reutilizar los datos","Fuentes y derechos de uso",()=>h3("Fuentes y derechos de uso")],
    ["Buscar un término","Glosario",()=>h3("Glosario")]];
  const nav=document.createElement("nav");nav.id="ayTareas";nav.className="card ay-tareas";nav.setAttribute("aria-labelledby","ayTareasT");
  nav.innerHTML='<h3 id="ayTareasT">¿Qué querés hacer?</h3><div class="ay-tareas-l">'+T.map(([t,d],i)=>`<button type="button" class="ay-tarea" data-i="${i}"><span>${esc(t)}</span><small>${esc(d)}</small></button>`).join("")+"</div>";
  cont.before(nav);
  nav.addEventListener("click",e=>{const b=e.target.closest("[data-i]");if(!b)return;const el=T[+b.dataset.i][2]();if(!el||!el.getBoundingClientRect)return;const d=el.closest("details");if(d)d.open=true;window.scrollTo({top:el.getBoundingClientRect().top+scrollY-76});if(!el.matches("a,button,input,select,summary,[tabindex]"))el.tabIndex=-1;el.focus({preventScroll:true});});
}}
// Contrato claro de esta compilación: no hereda aprobación de la versión base.

}
