/* Catálogo ampliado integrado al Explorador, sin cargar datos masivos al inicio. */
(function(){
"use strict";
const A=window.APP, E=window.ECO, $=id=>document.getElementById(id),panel=$("masivoPanel");
if(!panel||!window.ECO_MASIVO)return;
const api=window.ECO_MASIVO.crear(), q=$("masivoQ"), status=$("masivoEstado"), results=$("masivoResultados"), pag=$("masivoPag"), ficha=$("masivoFicha");
let page=0,seq=0,selSeq=0,selected=null,frequencySource=null,limit=12,timer;
const model={y:null,x:[],fit:null};
const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.className="btn alt";b.textContent=label;b.addEventListener("click",fn);return b;};
const line=(parent,label,value)=>{const p=document.createElement("p");p.className="small";const b=document.createElement("b");b.textContent=label+": ";p.append(b,document.createTextNode(value??"No disponible"));parent.append(p);};
// v32: frecuencias y fechas en castellano (la fuente usa ISO 8601: R/P1M, 2026-01-01).
const FREC={"R/P1D":"diaria","R/P1W":"semanal","R/P1M":"mensual","R/P3M":"trimestral","R/P6M":"semestral","R/P1Y":"anual"};
const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const fecha=(d,f)=>{if(!/^\d{4}-\d{2}/.test(d||""))return d||"";const y=d.slice(0,4),m=+d.slice(5,7);if(f==="R/P1Y")return y;if(f==="R/P3M")return Math.ceil(m/3)+"T"+y;if(f==="R/P6M")return (m<=6?"1S":"2S")+y;if(f==="R/P1D"||f==="R/P1W")return d.slice(8,10)+"/"+d.slice(5,7)+"/"+y;return MES[m-1]+"-"+y.slice(2);};
const VIG={historica:"histórica",terminada:"terminada",reciente:"vigente",revision:"en revisión",discontinuada:"discontinuada"};
async function buscar(){const n=++seq;status.textContent="Consultando catálogo…";try{
 const filtros={alerta:$("masivoAlerta")?.value,catalogo:$("masivoCat")?.value,frecuencia:$("masivoF")?.value,vigencia:$("masivoV")?.value,minObs:Math.max(0,+($("masivoMin")?.value||0)),maxFaltantes:$("masivoMax")?.value===""||!$("masivoMax")?null:+$("masivoMax").value,sinConstantes:!!$("masivoNC")?.checked,calendarioValido:!!$("masivoCV")?.checked};
 const [r]=await Promise.all([api.buscar(q.value,{offset:page*limit,limit,...filtros}),api.armonizacion()]);if(n!==seq)return;
 status.textContent=r.total.toLocaleString("es-AR")+" resultados · datos de fuente, validación estructural";results.replaceChildren();pag.replaceChildren();
 for(const m of r.items){const box=document.createElement("div");box.style.cssText="border-bottom:1px solid var(--line);padding:6px 0";
 const b=button(m.titulo||m.id,()=>detalle(m.id));b.style.cssText="text-align:left;white-space:normal;width:100%";box.append(b);line(box,"Datos",[m.unidad,FREC[m.frecuencia]||m.frecuencia,m.inicio&&m.fin?fecha(m.inicio,m.frecuencia)+" a "+fecha(m.fin,m.frecuencia):m.fin&&("hasta "+fecha(m.fin,m.frecuencia))].filter(Boolean).join(" · "));if(m.calidad)line(box,"Perfil de fuente",m.n.toLocaleString("es-AR")+" observaciones · "+(m.calidad.vigencia==="no_evaluable"?"calendario por validar":(VIG[m.calidad.vigencia]||m.calidad.vigencia)+" según su último dato")+" · "+(m.calidad.faltantes_pct==null?"faltantes no evaluables":String(m.calidad.faltantes_pct).replace(".",",")+"% faltantes"));const c=api.cobertura(m.id);if(!c?.fin||c.fin===m.fin)window.ECO_VIGENCIA?.aviso(box,m,c);else line(box,"Serie armonizada","Disponible hasta "+c.fin);results.append(box);}
 const prev=button("Anterior",()=>{page--;buscar()});prev.disabled=page===0;
 const next=button("Siguiente",()=>{page++;buscar()});next.disabled=(page+1)*limit>=r.total;
 const p=document.createElement("span");p.textContent=" "+(page+1)+" / "+Math.max(1,Math.ceil(r.total/limit))+" ";pag.append(prev,p,next);
}catch(e){if(n===seq){status.textContent="Búsqueda no disponible: "+e.message;results.replaceChildren();pag.replaceChildren();}}}
function fichaUtilidad(s,host){
 const d=document.createElement("details"),summary=document.createElement("summary"),body=document.createElement("div");summary.textContent="Utilizabilidad econométrica · diagnóstico por serie";d.append(summary,body);host.append(d);
 d.addEventListener("toggle",()=>{if(!d.open||body.dataset.loaded)return;body.dataset.loaded="1";try{
 const p=window.ECO_UTILIZABILIDAD.profile(s);line(body,"Calendario",p.frecuencia+(p.fase?" · fase propia "+p.fase:" · alineado"));line(body,"Versión",p.vintage||"Sin versión declarada");
 const table=(headers,rows)=>{const wrap=document.createElement("div"),t=document.createElement("table");wrap.style.overflowX="auto";t.className="stack";const h=t.createTHead().insertRow();for(const v of headers){const th=document.createElement("th");th.textContent=v;h.append(th);}const b=t.createTBody();for(const row of rows){const tr=b.insertRow();for(const v of row)tr.insertCell().textContent=String(v??"—");}wrap.append(t);body.append(wrap);};
 table(["Transformación","N","Valores distintos","Tramo continuo","Constante","Incidencia"],Object.entries(p.transformaciones).map(([k,v])=>[k,v.n,v.distintos,v.racha,v.error?"—":v.n===0?"Sin datos":v.constante?"Sí":v.casi_constante?"Casi":"No",v.error]));
 table(["Método","Resultado","Transformación","N","Motivo"],Object.entries(p.metodos).map(([k,v])=>[k,v.estado,v.tr,v.n,v.motivo]));
 line(body,"Alcance","Pruebas con regresores sintéticos sobre observaciones reales; no certifican estacionariedad, identificación causal, cointegración ni pertinencia de la especificación. ARIMA/VECM: preparación de solicitud, no ejecución de Python.");
 for(const a of p.advertencias)line(body,"Advertencia",a);body.append(button("Exportar diagnóstico JSON",()=>descargarJSON(p,"utilizabilidad_"+s.meta.id.replace(/[^a-z0-9_-]/gi,"_")+".json")));
 }catch(e){line(body,"Diagnóstico rechazado",e.message);}});return d;
}
function vincularReglas(fq,rule,origen,actual="",meta){
 const refresh=()=>{
  rule.replaceChildren();
  const lista=window.ECO_NATIVO.reglas(origen,fq.value,meta);
  rule.add(new Option(lista.length?"Elegí una regla":"Frecuencia de origen",""));
  for(const [k,label] of lista)rule.add(new Option(label,k));
  rule.disabled=!lista.length;
 };
 refresh();
 if(actual&&[...rule.options].some(o=>o.value===actual))rule.value=actual;
 fq.addEventListener("change",refresh);
}
async function detalle(id){const n=++selSeq;ficha.replaceChildren();line(ficha,"Serie","Cargando…");try{const original=id.startsWith("original:");
 const [s,ar]=await Promise.all(original?[api.serieUniversal(id),null]:[api.serie(id),api.armonizacion()]);if(n!==selSeq)return;selected=s;frequencySource=s;ficha.replaceChildren();
 const h=document.createElement("h4");h.textContent=s.meta.titulo||id;ficha.append(h);{const co=s.meta.canal_oficial;if(co?.estado==="completada")line(ficha,"Fuente","Leída directamente del "+co.organismo+" en cada actualización"+(co.periodos_nuevos?" ("+co.periodos_nuevos+" períodos más recientes que datos.gob.ar)":"")+".");else if(co?.estado)line(ficha,"Fuente","El "+co.organismo+" no respondió en la última consulta; se conservan los últimos datos leídos.");if(s.meta.calidad?.vigencia==="terminada")line(ficha,"Vigencia","Terminada: "+(s.meta.calidad.motivo_terminada||"la serie concluyó por diseño")+".");}if(s.meta.tramos){const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"],fr=s.meta.frecuencia,fe=d=>fr==="R/P1Y"?d.slice(0,4):fr==="R/P3M"?Math.ceil(+d.slice(5,7)/3)+"T"+d.slice(0,4):MES[+d.slice(5,7)-1]+"-"+d.slice(2,4),nf=x=>new Intl.NumberFormat("es-AR",{maximumSignificantDigits:5}).format(x);
 line(ficha,"Serie empalmada",s.meta.n+" períodos, de "+fe(s.meta.inicio)+" a "+fe(s.meta.fin)+". Los tramos más viejos se reescalan al nivel del más reciente con el coeficiente del primer año de solapamiento; se conservan sus variaciones.");
 const wrap=document.createElement("div");wrap.className="scroll";const tb=document.createElement("table");tb.className="stack";tb.style.fontSize="13px";tb.innerHTML="<thead><tr><th>Tramo</th><th>Período</th><th>Coeficiente</th><th>Control en la unión</th></tr></thead>";const body=document.createElement("tbody");
 for(const t of s.meta.tramos){const tr=document.createElement("tr"),c=t.controles||{};const a=document.createElement("td");const b=t.id.startsWith("original:")?document.createTextNode(t.titulo):button(t.titulo,()=>detalle(t.id));if(b.className!==undefined)b.className="lnk";a.append(b);
  const cells=[fe(t.desde)+" a "+fe(t.hasta),Math.abs(t.coeficiente-1)<1e-9?"—":nf(t.coeficiente),c.dif_variacion_pp!=null?"variaciones interanuales: diferencia media "+String(c.dif_variacion_pp).replace(".",",")+" pp":c.dif_media_puntos!=null?"diferencia media "+String(c.dif_media_puntos).replace(".",",")+" puntos":t.papel];
  tr.append(a,...cells.map(v=>{const td=document.createElement("td");td.textContent=v;return td;}));body.append(tr);}
 tb.append(body);wrap.append(tb);ficha.append(wrap);
 if(s.meta.nota)line(ficha,"Fuentes",s.meta.nota);
 if(s.meta.descartes?.length)line(ficha,"Tramos no usados",s.meta.descartes.map(d=>d.titulo+": "+d.motivo).join(" · "));}
else api.utilidadDe?.(id).then(u=>{if(n!==selSeq||!u)return;if(u.empalme){const p=document.createElement("p");p.className="small";const b=document.createElement("b");b.textContent="Forma parte de una serie empalmada: ";const x=button("ver la serie larga",()=>detalle(u.empalme));x.className="lnk";p.append(b,x);h.after(p);}if(u.no_viable)line(ficha,"Utilidad","No recomendada para análisis: "+u.no_viable.join(", ")+".");}).catch(()=>{});api.copiasDe?.(id).then(c=>{if(n!==selSeq||!c.variantes.length)return;const box=document.createElement("p");box.className="small";const b=document.createElement("b");b.textContent="Copias idénticas: ";box.append(b,document.createTextNode("la fuente publica esta misma serie (mismas fechas, valores y unidad) con "+(c.variantes.length===1?"otro identificador":c.variantes.length+" identificadores")+". "));for(const v of c.variantes){const x=button(v,()=>detalle(v));x.className="lnk";box.append(x," ");}h.after(box);}).catch(()=>{});
 const cuenta=s.meta.cuentas_nacionales;
 if(cuenta){
  line(ficha,"ID oficial",s.meta.identidad_fuente);
  line(ficha,"Fuente",s.meta.fuente+" · "+cuenta.variante+" · "+cuenta.estado);
  line(ficha,"Ajuste estacional",cuenta.ajuste);
  if(cuenta.anualizado)line(ficha,"Agregación anual","Promedio de los cuatro niveles trimestrales anualizados.");
 }else{
 if(s.meta.tramos){line(ficha,"Identificador",id);line(ficha,"Fuente","Empalme de series oficiales ("+(s.meta.fuente||"datos.gob.ar")+"), recalculado en cada actualización");}else{line(ficha,"ID oficial",id);}if(s.meta.dataset_titulo)line(ficha,"Conjunto de datos",s.meta.dataset_titulo);if(s.meta.distribucion_titulo)line(ficha,"Distribución",s.meta.distribucion_titulo);if(s.meta.responsable)line(ficha,"Responsable",s.meta.responsable);if(!s.meta.tramos)line(ficha,"Fuente",["datos.gob.ar",s.meta.fuente,s.meta.catalogo,s.meta.dataset].filter(Boolean).join(" · "));
 const fichaCierre=api.cobertura(id);
 if(fichaCierre&&!ar?.canonicas[id]){
  window.ECO_VIGENCIA?.aviso(ficha,s.meta,fichaCierre);
  const opcion=(label,key)=>ficha.append(button(label,async()=>{
   try{const opcion=await api.serieUniversal(key);if(n===selSeq)comparador.agregar(opcion)}
   catch(e){if(n===selSeq)line(ficha,"No se pudo cargar",e.message)}
  }));
  if(fichaCierre.par?.fin>s.meta.fin)opcion("Comparar la versión que llega a "+window.ECO_VIGENCIA?.periodo(fichaCierre.par.fin,s.meta.frecuencia),fichaCierre.par.id);
  if(fichaCierre.api?.nuevos)opcion("Comparar con los nuevos períodos de la API","api:"+id);
 }
 }
 const enlace=(url,nombre)=>{const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=nombre;ficha.append(a);};
 if(cuenta){
  enlace(cuenta.archivo||cuenta.fuente,"Descargar cuadro oficial del INDEC");
  if(cuenta.metodologia){ficha.append(document.createElement("br"));enlace(cuenta.metodologia,"Consultar metodología del empalme del INDEC");}
 }else if(!s.meta.tramos)enlace("https://apis.datos.gob.ar/series/api/series/?ids="+encodeURIComponent(id)+"&metadata=full","Consultar serie en la API oficial");
 line(ficha,"Versión del catálogo",s.meta.vintage);line(ficha,"Unidad",s.meta.unidad);line(ficha,"Frecuencia",FREC[s.meta.frecuencia]||s.meta.frecuencia);line(ficha,"Cobertura",fecha(s.meta.inicio,s.meta.frecuencia)+" a "+fecha(s.meta.fin,s.meta.frecuencia)+" · "+Number(s.meta.n).toLocaleString("es-AR")+" observaciones");
 if(s.meta.descripcion)line(ficha,"Descripción",s.meta.descripcion);if(s.meta.revision_frecuencia)line(ficha,"Frecuencia en revisión",s.meta.revision_frecuencia.nota);if(s.meta.correccion_frecuencia)line(ficha,"Frecuencia corregida",s.meta.frecuencia_declarada+" → "+s.meta.frecuencia+" · "+s.meta.correccion_frecuencia.observaciones+" valores reconciliados contra "+s.meta.correccion_frecuencia.referencia);fichaUtilidad(s,ficha);
 if(!original&&window.ECO_ESTADO?.armonizacion){
  const d=document.createElement("details");d.className="meto";const sum=document.createElement("summary");sum.textContent="Armonización con catálogo original";d.append(sum);
  const body=document.createElement("div");d.append(body);ficha.append(d);
  d.addEventListener("toggle",async()=>{if(!d.open||body.dataset.loaded)return;body.replaceChildren();try{
   const r=await api.armonizacion();if(!r){line(body,"Estado","Sin auditoría disponible");return;}
   const matches=r.detalle.filter(x=>x.id===id);if(!matches.length){line(body,"Estado","Sin correspondencia original registrada.");body.dataset.loaded="1";return;}
   for(const z of matches){line(body,"Correspondencia",z.nombre+" · "+z.estado.replaceAll("_"," "));line(body,"Escala",String(z.escala));
   if(z.dictamen)mostrarDictamen(body,z);
   else if(z.revision)line(body,"Revisión pendiente",z.revision);
   if(z.extension){
    const x=z.extension,reasons={canal_no_activo:"canal discontinuado o sin actividad verificada",sin_permiso_explicito:"política limitada al pasado",extremo_sin_contraste:"sin coincidencia en el último período original",indicador_no_vigente:"indicador discontinuado"};
    line(body,"Observaciones incorporadas",x.anteriores+" anteriores · "+x.posteriores+" posteriores");
    line(body,"Extensión posterior",x.permitida?"Sólo períodos cerrados al "+x.fecha_perfil:"Bloqueada por "+x.motivos.map(m=>reasons[m]||m).join(", "));
   }
   if(z.estadisticas){const e=z.estadisticas;line(body,"Solapamiento",e.comunes+" períodos · "+e.coinciden+" coincidencias a precisión 1e-6");if(e.diferencias>0)line(body,"Períodos con diferencias",e.diferencias+" · de "+e.primera_diferencia+" a "+e.ultima_diferencia+" · mayor diferencia relativa en "+e.fecha_max_rel);line(body,"Diferencia máxima relativa escalada",e.max_rel==null?"No evaluable":(100*e.max_rel).toPrecision(5)+"%");}}
   const z=r.canonicas[id];if(z){
    line(body,"Serie armonizada",z.meta.titulo+" · "+z.meta.inicio+" a "+z.meta.fin+" · "+z.meta.n+" observaciones · "+z.meta.unidad);
    line(body,"Regla","La serie armonizada conserva los datos y faltantes originales. datos.gob.ar solo aporta períodos autorizados fuera de esa ventana.");if(!matches.some(x=>x.dictamen)&&z.meta.armonizacion?.nota)line(body,"Nota de política",z.meta.armonizacion.nota);
    body.append(button("Graficar serie armonizada",()=>{selected=z;frequencySource=z;$("masivoNativoTitulo").textContent=z.meta.titulo+" · piloto armonizado";dibujarNativo()}),button("Volver al gráfico de fuente",()=>{selected=s;frequencySource=s;$("masivoNativoTitulo").textContent=s.meta.titulo;dibujarNativo()}));
    if(window.ECO_NATIVO)body.append(button("Usar armonizada como Y",()=>elegirModelo("y",z)),button("Añadir armonizada como X",()=>elegirModelo("x",z)));
    body.append(button("CSV armonizado con procedencia",()=>{const src=new Map(z.procedencia),cell=x=>'"'+String(x??"").replaceAll('"','""')+'"';const rows=[["fecha","valor","unidad","fuente","vintage"],...z.observaciones.map(([d,v])=>[d,v,z.meta.unidad,src.get(d),z.meta.vintage])];const blob=new Blob([rows.map(row=>row.map(cell).join(",")).join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="armonizada_"+z.meta.clave_original+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
   }else line(body,"Empalme","No habilitado; se conservan ambas series.");
   body.dataset.loaded="1";
  }catch(e){line(body,"Error",e.message);}});
 }
 const c=s.meta.calidad;if(c){const d=document.createElement("details");d.className="meto";const sum=document.createElement("summary");sum.textContent="Perfil estadístico y alertas";d.append(sum);
 line(d,"Vigencia orientativa",c.vigencia+" · "+c.dias_desde_ultimo+" días desde último dato");
 line(d,"Cobertura",c.n+" observaciones · "+c.dias_historia+" días de historia");line(d,"Faltantes",c.faltantes_pct==null?"No evaluables con calendario hábil desconocido o desalineado":c.faltantes_pct+"%");
 line(d,"Nulos explícitos",String(c.nulos_explicitos));line(d,"Calendario",c.calendario_valido?"Alineación estructural válida":"No validado");if(c.patron_fechas)line(d,"Patrones mes-día de la fuente",c.patron_fechas.join(", "));
 line(d,"Saltos atípicos",c.saltos_atipicos==null?"Muestra insuficiente":c.saltos_atipicos+" de "+c.cambios_evaluados+" cambios consecutivos");
 line(d,"Coincidencias", [c.coincidencia_valores?c.coincidencia_valores.cantidad+" series con valores iguales":null,c.coincidencia_titulo?c.coincidencia_titulo.cantidad+" títulos iguales":null].filter(Boolean).join(" · ")||"Sin coincidencias según reglas actuales");
 for(const [tipo,label] of [["coincidencia_valores","Ver series con valores coincidentes"],["coincidencia_titulo","Ver series con títulos coincidentes"]])if(c[tipo]){
  const cont=document.createElement("div");let off=0;
  const mostrar=async()=>{try{const r=await api.coincidencias(id,tipo,off,12);cont.replaceChildren();line(cont,"Coincidencias",r.total+" otras series; no implican equivalencia metodológica.");for(const m of r.items){cont.append(button(m.titulo||m.id,()=>detalle(m.id)));line(cont,"Identidad",[m.id,m.dataset_titulo,m.unidad].filter(Boolean).join(" · "));}const prev=button("Anterior",()=>{off-=12;mostrar()});prev.disabled=off===0;const next=button("Siguiente",()=>{off+=12;mostrar()});next.disabled=off+12>=r.total;cont.append(prev,next);}catch(e){line(cont,"Error",e.message);}};
  d.append(button(label,()=>{off=0;mostrar()}),cont);
 }
 const cambios=document.createElement("div");d.append(button("Consultar revisiones de la última descarga",async()=>{cambios.replaceChildren();try{const r=await api.revisiones();if(!r){line(cambios,"Revisiones","Sin comparación entre descargas publicada.");return;}const z=r.detalle.find(x=>x.id===id);line(cambios,"Descarga anterior",r.anterior);if(r.series_nuevas.includes(id))line(cambios,"Estado","Serie nueva respecto de la descarga anterior.");else if(!z)line(cambios,"Estado","Sin cambios detectados en observaciones ni metadatos comparados.");else for(const [k,n] of Object.entries(z.cambios))line(cambios,k.replaceAll("_"," "),String(n));if(z?.metadatos?.length)line(cambios,"Campos modificados",z.metadatos.join(", "));}catch(e){line(cambios,"Error",e.message);}}),cambios);
 line(d,"Alertas",c.alertas.join(" · ")||"Sin alertas de este perfil");line(d,"Alcance","Indicadores exploratorios, no certificación económica ni prueba de duplicación semántica.");ficha.append(d);}
 if(comparador)ficha.append(button("Comparar esta serie",()=>comparador.agregar(frequencySource,selected)));
 if(!cuenta||cuenta.anualizado){
  const d=document.createElement("details");d.className="meto";const h=document.createElement("summary");h.textContent="Cambiar periodicidad";d.append(h);
  line(d,"Alcance","Elegí una regla acorde al concepto económico. Los períodos incompletos quedan sin dato. Desagregación estimada, no observada. Diarias: calendario civil completo o media/último dato observado con cobertura no verificada.");
  const controls=document.createElement("div");controls.className="exbar";
  const fq=document.createElement("select"),rule=document.createElement("select");fq.id="masivoConvertF";rule.id="masivoConvertRegla";fq.setAttribute("aria-label","Periodicidad deseada");rule.setAttribute("aria-label","Regla de conversión");
  for(const [k,label] of [["R/P1M","Mensual"],["R/P3M","Trimestral"],["R/P6M","Semestral"],["R/P1Y","Anual"]])fq.add(new Option(label,k));
  if(s.meta.frecuencia==="R/P1D")fq.add(new Option("Diaria (origen)","R/P1D"));fq.value=s.meta.frecuencia;vincularReglas(fq,rule,s.meta.frecuencia,"",s.meta);controls.append(fq,rule);d.append(controls);
  const result=document.createElement("div");result.id="masivoConvertEstado";d.append(result);
  const view=()=>{const z=window.ECO_NATIVO.convertir(frequencySource,fq.value,rule.value);if(z===frequencySource)throw Error("Elegí una frecuencia distinta de la fuente");return z;};
  const run=fn=>{result.replaceChildren();try{const z=view();line(result,"Nota",window.ECO_NATIVO.notaConversion(z.meta.conversion));line(result,"Períodos",z.meta.n+" con dato");line(result,"Origen",z.meta.conversion.observaciones_origen+" observaciones disponibles; no cambia la identidad.");if(z.meta.conversion.cobertura_no_verificada)line(result,"Advertencia",z.meta.conversion.supuesto);fn(z);}catch(e){line(result,"Error",e.message);}};
  d.append(button("Graficar periodicidad elegida",()=>run(z=>{selected=z;$("masivoNativoTitulo").textContent=z.meta.titulo+" · "+z.meta.conversion.naturaleza;dibujarNativo()})),
   button("Usar conversión como Y",()=>run(z=>elegirModelo("y",z,ficha,frequencySource))),button("Añadir conversión como X",()=>run(z=>elegirModelo("x",z,ficha,frequencySource))),
   button("Comparar conversión",()=>run(z=>comparador.agregar(frequencySource,z))),
   button("Agregar conversión al análisis",()=>run(z=>{try{const p=prepararCompleta({...z,meta:{...z.meta,id:z.meta.id+"@"+z.meta.frecuencia+"@"+z.meta.conversion.regla,titulo:z.meta.titulo+" · "+({"R/P1M":"mensual","R/P3M":"trimestral"}[z.meta.frecuencia]||"")+(z.meta.conversion.naturaleza==="estimado"?" estimada":"")}},A.SR.idx);p.serie.nota=window.ECO_NATIVO.notaConversion(z.meta.conversion);const k=A.registrarMasiva(p);if(p.serie.f==="T")$("xpFq").value="T";A.xpAgregar(k);line(result,"Análisis","Serie convertida incorporada al Explorador, con su nota.");}catch(e){line(result,"No se pudo agregar",e.message);}})),
   button("CSV de periodicidad elegida",()=>run(z=>{const periods=new Map(z.periodos_origen),cell=x=>'"'+String(x??"").replaceAll('"','""')+'"';const nota=window.ECO_NATIVO.notaConversion(z.meta.conversion),rows=[["serie_id","fecha","valor","unidad","naturaleza","regla","periodos_origen","vintage","nota"],...z.observaciones.map(([d,v],i)=>[z.meta.id,d,v,z.meta.unidad,z.meta.conversion.naturaleza,z.meta.conversion.regla,periods.get(d).join(";"),z.meta.vintage,i?"":nota])];const blob=new Blob([rows.map(r=>r.map(cell).join(",")).join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="periodicidad_"+z.meta.id.replace(/[^a-z0-9_-]/gi,"_")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})),
   button("Restaurar frecuencia original",()=>{selected=frequencySource;$("masivoNativoTitulo").textContent=selected.meta.titulo;result.replaceChildren();dibujarNativo()}));ficha.append(d);
 }
 const csv=button("CSV histórico completo",()=>{const cell=x=>'"'+String(x??"").replaceAll('"','""')+'"';const m=s.meta;
 const body=[["serie_id","fecha","valor","unidad","frecuencia","fuente"],...s.observaciones.map(([d,v])=>[m.id,d,v,m.unidad,m.frecuencia,m.fuente||m.catalogo])].map(r=>r.map(cell).join(",")).join("\n");
 const u=URL.createObjectURL(new Blob([body],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="serie_"+m.id.replace(/[^a-z0-9_-]/gi,"_")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});ficha.append(csv);if(window.ECO_NATIVO){ficha.append(button("Usar como Y en Econometría",()=>elegirModelo("y",s)),button("Añadir como X en Econometría",()=>elegirModelo("x",s)),button("Abrir el modelo en Econometría",abrirModelo));}
 if(!cuenta)try{const fr=String(s.meta.frecuencia||"");if(fr!=="R/P1M"&&fr!=="R/P3M")window.ECO_MASIVO_PUENTE.preparar(s,A.SR.idx);line(ficha,"Ventana de análisis","Se incorpora con toda su historia, en su frecuencia original. Sin agregación implícita.");ficha.append(button("Agregar al análisis",()=>{try{const z=prepararCompleta(s),k=A.registrarMasiva(z);if(z.serie.f==="T")$("xpFq").value="T";if(!A.xpAgregar(k))line(ficha,"Análisis","La serie ya está seleccionada o se alcanzó el máximo de ocho.");else line(ficha,"Análisis","Serie incorporada al comparador.");}catch(e){line(ficha,"No se pudo agregar",e.message);}}));}catch(e){line(ficha,"Análisis",e.message);}
 const native=$("masivoNativo");if(native){native.hidden=false;$("masivoNativoTitulo").textContent=s.meta.titulo||id;$("masivoNativoTr").value="niv";$("masivoNativoInfo").textContent="Historia completa, sin convertir la frecuencia.";dibujarNativo();}
 const table=document.createElement("table");table.className="stack";const tbody=document.createElement("tbody");for(const [d,v] of s.observaciones.slice(-8).reverse()){const tr=document.createElement("tr");for(const val of [d,v==null?"Sin dato":String(v)]){const td=document.createElement("td");td.textContent=val;tr.append(td);}tbody.append(tr);}table.append(tbody);ficha.append(table);
}catch(e){if(n===selSeq){ficha.replaceChildren();line(ficha,"Error",e.message);}}}
function mostrarDictamen(host,par){
 const d=par.dictamen;if(!d)return;
 const fmt=n=>n==null?"sin dato":n.toLocaleString("es-AR",{maximumSignificantDigits:12});
 line(host,"Decisión",d.decision==="unir"?"Serie armonizada · "+d.familia:"Conservar por separado · "+d.familia);
 line(host,d.criterio,d.motivo);
 if(d.control_externo){const c=d.control_externo;line(host,"Contraste del "+c.fecha,"datos.gob.ar "+fmt(c.archivo)+" · Referencia "+fmt(c.referencia))}
 if(d.maximo&&par.estadisticas.diferencias){
  const m=d.maximo;
  line(host,"Mayor brecha · "+m.fecha,"Original "+fmt(m.original)+" · datos.gob.ar a escala "+fmt(m.masivo));
  line(host,"Coincidencias en los extremos",d.inicial+" al inicio y "+d.final+" al cierre de la ventana común");
  const tramos=document.createElement("details"),t=document.createElement("summary");
  t.textContent="Períodos con diferencias ("+d.tramos.length+" tramos)";tramos.append(t);
  for(const p of d.tramos)line(tramos,p.desde,p.n===1?"Un período":"Hasta "+p.hasta+" · "+p.n+" períodos");
  host.append(tramos);
 }
 if(d.pruebas?.length){
  const box=document.createElement("details"),t=document.createElement("summary");
  t.textContent="Contrastes con publicaciones oficiales";box.append(t);
  for(const p of d.pruebas)line(box,p.concepto,fmt(p.calculado)+" · Referencia "+fmt(p.publicado)+" ± "+fmt(p.margen)+(p.pasa?" · Verificado":" · Revisar"));
  host.append(box);
 }
 line(host,d.decision==="unir"?"Política":"Criterio de revisión",d.accion);
 if(d.relectura){
  const a=d.relectura;
  line(host,"Consulta directa del "+a.fecha.slice(0,10),"La API difiere del original en "+a.distintas_o+" de "+a.original+" fechas comunes y de datos.gob.ar en "+a.distintas_m+" de "+a.masiva+".");
 }
 if(d.historia_suspendida)line(host,"Historia no disponible",d.historia_suspendida);
 if(d.historia_api){
  const h=d.historia_api;
  line(host,"Historia opcional de la API",fmt(h.anteriores)+" observaciones desde "+h.desde+" hasta "+h.hasta+" · "+h.nulos+" faltantes conservados. Se conserva el original desde "+h.inicio_comun+". Sin incorporar datos de datos.gob.ar.");
  const usar=fn=>async()=>{try{const s=await api.serieUniversal("historia:"+par.clave);if(host.isConnected)fn(s)}catch(e){line(host,"Historia no disponible",e.message)}};
  if(comparador)host.append(button("Comparar con historia",usar(s=>comparador.agregar(s))));
  host.append(button("Descargar serie con historia",usar(s=>descargarJSON(s,"historia_"+par.clave+".json"))));
 }

 for(const [nombre,url] of d.referencias||[]){
  if(!/^https:\/\/(?:www\.)?(?:argentina|datos|bcra|indec|mecon)\.gob\.ar\//.test(url)&&!url.startsWith("https://www.mecon.gov.ar/"))continue;
  const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=nombre;a.style.cssText="display:block;margin:6px 0";host.append(a);
 }
}
function revisionEmpalmes(host,informe){
 const area=document.createElement("div");
 area.id="revisionEmpalmes";
 area.style.cssText="margin:12px 0;padding:12px;border:1px solid var(--line);border-radius:10px;overflow-wrap:anywhere";
 area.innerHTML=`
  <h4>Decisiones de empalme</h4>
  <p class="note">Por defecto se muestran los pares que siguen separados. Elegí «Series armonizadas» para consultar qué historia se incorporó. Las diferencias por sí solas no prueban su causa.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px">
   <label>Buscar pares<input type="search" placeholder="Nombre, código o fuente" id="revisionTexto"></label>
   <label>Estado y diferencia máxima<select id="revisionGrupo">
    <option value="todos">Pares separados</option><option value="unidos">Series armonizadas</option><option value="ambos">Todas las decisiones</option><option value="coincidencia">Coincidencia sin integrar</option>
    <option value="diferencias">Todas las diferencias</option><option value="minima">Hasta 0,1 % con diferencias</option>
    <option value="baja">Más de 0,1 % y hasta 1 %</option><option value="media">Más de 1 % y hasta 10 %</option>
    <option value="alta">Más de 10 %</option></select></label>
   <label>Familia<select id="revisionFamilia"><option value="">Todas las familias</option></select></label>
   <label>Diagnóstico<select id="revisionPatron"><option value="">Todos los diagnósticos</option>
    <option value="directa">Historia verificada en la API</option><option value="desfase">Posible desfase de fechas</option><option value="puntual">Una diferencia</option>
    <option value="total">Toda la ventana</option><option value="reciente">Últimos doce meses comunes</option>
    <option value="interior">Cierre coincidente</option><option value="dispersa">Diferencias repartidas</option>
    <option value="documental">Coincidencia sin integrar</option><option value="extendida">Historia incorporada</option></select></label>
   <label>Ordenar por<select id="revisionOrden"><option value="brecha">Mayor diferencia</option>
    <option value="historia">Más datos anteriores</option><option value="nombre">Nombre</option></select></label>
  </div>
  <p id="revisionTotales" role="status" tabindex="-1"></p>
  <div id="revisionAcciones" style="display:flex;gap:8px;flex-wrap:wrap"></div>
  <div id="revisionLista"></div>
  <div id="revisionPaginas" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"></div>
  <details><summary>Cómo se calcula la diferencia</summary>
   <p>En cada fecha con ambos valores se divide su diferencia absoluta por el máximo entre 1 y los dos valores absolutos. Se informa el máximo por par en porcentaje, después de aplicar la escala declarada. Hay coincidencia numérica si ese máximo no supera 0,0001 %.</p>
   <p>Un posible desfase requiere al menos tres fechas consecutivas con valores diferentes que coincidan con otra ventana del original a una distancia de hasta 24 períodos. Es una alerta y nunca cambia las fechas. Se prioriza esta alerta, luego las diferencias únicas, las que abarcan toda la ventana, las de los últimos doce meses y las restantes según su cierre.</p>
   <p>Los datos anteriores son observaciones de datos.gob.ar previas al primer dato válido del original. Los ejemplos muestran hasta cinco diferencias en orden de fecha. El archivo incluye todos los pares filtrados, sus fuentes, estadísticas y versiones.</p>
  </details>`;
 host.append(area);
 const texto=$("revisionTexto"),grupo=$("revisionGrupo"),orden=$("revisionOrden"),totales=$("revisionTotales");
 const familia=$("revisionFamilia"),patron=$("revisionPatron");
 const nombres=[...new Set(informe.detalle.map(x=>x.dictamen?.familia).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"));
 for(const nombre of nombres)familia.add(new Option(nombre,nombre));
 const lista=$("revisionLista"),paginas=$("revisionPaginas"),tam=6;
 const fmt=n=>n.toLocaleString("es-AR",{maximumSignificantDigits:12});
 let vista,indice=0;
 const bajar=button("Descargar selección JSON",()=>descargarJSON({...vista,sha256_informe:window.ECO_ESTADO.armonizacion.sha256},"decisiones_empalmes.json"));
 const limpiar=button("Limpiar selección",()=>{texto.value="";familia.value="";patron.value="";grupo.value="todos";orden.value="brecha";filtrar();texto.focus()});
 $("revisionAcciones").append(bajar,limpiar);
 function dibujar(){
  lista.replaceChildren();paginas.replaceChildren();
  const r=vista.resumen,total=Math.ceil(r.pares/tam);
  bajar.disabled=!r.pares;
  const sumados=vista.items.reduce((n,p)=>n+(p.extension?.anteriores||0),0);
  const directos=vista.items.reduce((n,p)=>n+(p.dictamen?.historia_api?.anteriores||0),0);
  totales.textContent=r.pares?fmt(r.pares)+" pares · "+fmt(r.comunes)+" observaciones comunes · "+fmt(r.anteriores)+" anteriores en datos.gob.ar · "+fmt(sumados)+" incorporados por empalme · "+fmt(directos)+" opcionales desde la API · Página "+(indice+1)+" de "+total:"Sin coincidencias. Probá otra búsqueda o limpiá la selección.";
  for(const par of vista.items.slice(indice*tam,(indice+1)*tam)){
   const s=par.estadisticas,h=par.evidencia,d=document.createElement("details"),titulo=document.createElement("summary");
   d.style.cssText="padding:10px 0;border-bottom:1px solid var(--line)";titulo.style.cssText="cursor:pointer;white-space:normal;overflow-wrap:anywhere";
   titulo.textContent=(par.dictamen?.titulo||par.nombre)+" · "+(par.extension?"Armonizada · "+fmt(par.extension.anteriores)+" incorporados":(par.dictamen?.criterio||"Separada")+(s.diferencias?" · "+fmt(100*s.max_rel)+" %":"")+" · "+fmt(h.extra_anteriores)+" anteriores");
   if(par.dictamen?.historia_api)titulo.textContent+=" · API desde "+par.dictamen.historia_api.desde.slice(0,4);
   d.append(titulo);
   mostrarDictamen(d,par);
   line(d,"Original",par.clave+" · "+par.unidad_original+" · "+par.frecuencia_original);
   line(d,"Serie en datos.gob.ar",par.id+" · "+par.unidad_masiva+" · "+par.frecuencia_masiva+" · Escala aplicada × "+par.escala);
   line(d,"Fuente",par.fuente);line(d,"Descripción de origen",h.descripcion_masiva);
   line(d,"Ventana común",s.inicio_comun+" a "+s.fin_comun+" · "+s.diferencias+" diferencias en "+s.comunes+" fechas");
   if(par.revision&&par.revision!==par.dictamen?.accion)line(d,"Qué revisar",par.revision);
   if(s.diferencias){
    line(d,"Máxima diferencia normalizada",fmt(100*s.max_rel)+" % el "+s.fecha_max_rel);
    for(const ej of s.ejemplos)line(d,ej.fecha,"Original "+fmt(ej.original)+" · datos.gob.ar a escala "+fmt(ej.masivo));
   }
   const abrir=button("Consultar ficha de fuente",async()=>{
    const request=detalle(par.id),ticket=selSeq;await request;
    if(ticket!==selSeq||!abrir.isConnected)return;
    const volver=button("Volver al par en revisión",()=>{abrir.focus();abrir.scrollIntoView({block:"center"});});
    ficha.prepend(volver);volver.focus();ficha.scrollIntoView({block:"start"});
   });
   d.append(abrir);lista.append(d);
  }
  if(total>1){
   const mover=paso=>{indice+=paso;dibujar();totales.focus();totales.scrollIntoView({block:"center"})};
   const ant=button("Pares anteriores",()=>mover(-1)),sig=button("Más pares",()=>mover(1));
   ant.disabled=indice===0;sig.disabled=indice+1===total;paginas.append(ant,sig);
  }
 }
 function filtrar(){
  indice=0;
  vista=window.ECO_MASIVO.revisarEmpalmes(informe,{texto:texto.value,grupo:grupo.value,orden:orden.value,familia:familia.value,patron:patron.value});
  dibujar();
 }
 texto.oninput=familia.onchange=orden.onchange=filtrar;
 grupo.onchange=()=>{patron.value="";filtrar()};
 patron.onchange=()=>{if(patron.value==="extendida")grupo.value="unidos";else if(patron.value)grupo.value="todos";filtrar()};
 filtrar();
}
if(window.ECO_ESTADO?.armonizacion){const audit=document.createElement("div");const summary=button("Auditoría de compatibilidad de catálogos",async()=>{audit.replaceChildren();try{const r=await api.armonizacion();line(audit,"Correspondencias",r.alias_registrados+" de "+r.universo_original+" claves originales");for(const [k,n] of Object.entries(r.conteos))line(audit,k.replaceAll("_"," "),String(n));if(r.extensiones){const x=r.extensiones;
 line(audit,"Historia recuperada",x.anteriores.toLocaleString("es-AR")+" observaciones anteriores a las series originales");
 line(audit,"Períodos posteriores",x.posteriores+" observaciones incorporadas · "+x.autorizadas+" series con extensión habilitada al "+x.fecha_perfil);
}if(r.balance_api){
 const b=r.balance_api;
 line(audit,"Historia directa opcional",b.verificadas+" series originales con "+b.anteriores.toLocaleString("es-AR")+" datos anteriores de su propia API. Elegí «Historia verificada en la API» en Diagnóstico para consultarlas.");
}line(audit,"Alcance",r.nota);const a=document.createElement("a");a.href="armonizacion.json?v="+window.ECO_ESTADO.armonizacion.sha256.slice(0,20);a.download="auditoria_armonizacion.json";a.textContent="Descargar auditoría completa";audit.append(a);revisionEmpalmes(audit,r);}catch(e){line(audit,"Error",e.message);}});status.before(summary,audit);}
panel.addEventListener("toggle",()=>{if(panel.open&&!results.childNodes.length)buscar();});
let resumenCargado=false;
$("masivoFiltros")?.addEventListener("toggle",async()=>{if(resumenCargado||!$("masivoFiltros").open)return;try{const v=await api.calidad();$("masivoResumen").textContent=v.auditadas.toLocaleString("es-AR")+" series auditadas al "+v.fecha+" · "+(v.vigencia.reciente||0).toLocaleString("es-AR")+" recientes · "+(v.vigencia.historica||0).toLocaleString("es-AR")+" históricas";const cat=$("masivoCat");if(cat&&v.catalogos){for(const [k,z] of Object.entries(v.catalogos).sort())cat.add(new Option(k+" ("+z.total.toLocaleString("es-AR")+")",k));}resumenCargado=true;}catch(e){$("masivoResumen").textContent="Perfil agregado no disponible: "+e.message;}});
const filterIds=["masivoAlerta","masivoCat","masivoF","masivoV","masivoMin","masivoMax","masivoNC","masivoCV"];
for(const id of filterIds)$(id)?.addEventListener("change",()=>{page=0;buscar();});
function resetFiltros(){for(const id of filterIds){const el=$(id);if(!el)continue;if(el.type==="checkbox")el.checked=false;else el.value=id==="masivoMin"?"0":"";}page=0;}
$("masivoReset")?.addEventListener("click",()=>{resetFiltros();buscar();});
$("masivoPreset")?.addEventListener("click",()=>{resetFiltros();$("masivoF").value="R/P1M";$("masivoV").value="reciente";$("masivoMin").value="120";$("masivoMax").value="5";$("masivoNC").checked=true;$("masivoCV").checked=true;buscar();});
q.addEventListener("input",()=>{clearTimeout(timer);seq++;page=0;timer=setTimeout(buscar,180);});
function dibujarNativo(){
 if(!selected||!window.ECO_NATIVO)return;
 const note=$("masivoNativoInfo"),tr=$("masivoNativoTr").value;
 try{const data=window.ECO_NATIVO.malla(selected,tr),windowN=+$("masivoNativoRango").value,visible=windowN?data.slice(-windowN):data;
 const unit=["vp","vi"].includes(tr)?"%":tr==="b100"?"índice base 100":tr==="log"?"logaritmo":selected.meta.unidad;
 A.chart("masivoNativoCanvas",{type:"line",data:{labels:visible.map(z=>fecha(z[0],selected.meta.frecuencia)),datasets:[A.ds(unit,visible.map(z=>z[1]),0,{spanGaps:false,pointRadius:0})]},options:{scales:{x:{ticks:{maxTicksLimit:10}},y:{title:{display:true,text:unit}}}}});
 note.textContent=visible.length+" de "+data.length+" períodos · "+(FREC[selected.meta.frecuencia]||selected.meta.frecuencia)+" · "+unit+" · "+(selected.meta.conversion?window.ECO_NATIVO.notaConversion(selected.meta.conversion):"Datos en su frecuencia de origen.");
 }catch(e){note.textContent=e.message;if(A.CH.masivoNativoCanvas){A.CH.masivoNativoCanvas.destroy();delete A.CH.masivoNativoCanvas;}}
}
$("masivoNativoTr")?.addEventListener("change",dibujarNativo);$("masivoNativoRango")?.addEventListener("change",dibujarNativo);
async function abrir(id){location.hash="#observatorio";document.querySelector('#obsSub [data-v="cat"]').click();panel.open=true;resetFiltros();q.value=id;page=0;if(!id.startsWith("original:")&&!id.startsWith("empalme:"))await buscar();else{status.textContent="";results.replaceChildren();pag.replaceChildren();}await detalle(id);$("masivoNativo")?.scrollIntoView({block:"nearest"});}
// Se utiliza el mismo E.ols de Econometría; no se mantiene otro estimador.
const host=$("ecoTs"),card=document.createElement("div");card.className="card";card.style.gridColumn="1/-1";card.id="masivoMco";
card.innerHTML='<h3>Modelo con cualquier serie</h3><label>Estimador<select id="masivoMetodo"><option value="mco">MCO</option><option value="iv">Variables instrumentales (2SLS)</option><option value="var">VAR reducido</option><option value="ardl">ARDL</option><option value="fgls">FGLS (heterocedasticidad)</option><option value="arima">ARIMA (Python externo)</option><option value="vecm">VECM (Python externo)</option></select></label><div id="masivoDinamico" hidden><label>Rezagos p<input id="masivoOrdenP" type="number" min="1" max="12" value="1"></label><label id="masivoOrdenQLabel">Rezagos q de X<input id="masivoOrdenQ" type="number" min="0" max="12" value="1"></label></div><div id="masivoPython" hidden><p class="note">Exportá la muestra y ejecutala con herramientas/estimar_universal.py en Python; GitHub Pages no ejecuta este motor. No se envían datos a servidores.</p><label id="masivoDLabel">Diferenciación d<input id="masivoOrdenD" type="number" min="0" max="2" value="0"></label><label id="masivoRankLabel">Rango de cointegración<input id="masivoRank" type="number" min="1" max="5" value="1"></label><label>Importar resultado Python<input id="masivoPythonResultado" type="file" accept=".json,application/json"></label></div><p id="masivoIvNota" hidden class="note">Asigná a cada X el rol de exógena, endógena o instrumento excluido. Elegí HC1 para errores heterocedásticos o HAC para contemplar también autocorrelación. La identificación causal requiere instrumentos válidos.</p><p class="note">Elegí Y y hasta seis X entre todas las series: las oficiales, las que calcula la plataforma y las de la EPH. Se alinean por fecha y frecuencia; las conversiones se eligen explícitamente en la ficha de cada serie.</p><details class="meto" id="masivoUniversalPicker"><summary>Buscar series</summary><div class="exbar"><label>Buscar indicador<input id="masivoUniversalQ" type="search" placeholder="Nombre, identificador o fuente" aria-controls="masivoUniversalResultados" aria-describedby="masivoAtajos"></label><label>Origen<select id="masivoOrigen"><option value="">Todas</option><option value="original">Actualizadas por la plataforma cada día</option><option value="historia">Con historia larga verificada</option><option value="propia">Calculadas por la plataforma</option><option value="masiva">Publicadas en datos.gob.ar</option><option value="armonizada">Unidas con una serie de la plataforma</option><option value="api">Con períodos más recientes en la API</option><option value="eph">EPH trimestral</option><option value="derivada">Mis series guardadas</option></select></label><label>Frecuencia<select id="masivoUniversalF"><option value="">Todas</option><option value="R/P1D">Diaria</option><option value="R/P1M">Mensual</option><option value="R/P3M">Trimestral</option><option value="R/P6M">Semestral</option><option value="R/P1Y">Anual</option></select></label></div><p class="small mute" id="masivoAtajos">Usá ↑ y ↓ para recorrer indicadores, Tab para elegir una acción y Esc para volver a la búsqueda.</p><p class="note" id="masivoUniversalEstado" role="status"></p><div id="masivoUniversalResultados"></div><div id="masivoUniversalPag"></div></details><details class="meto" id="masivoEphPicker"><summary>Construir serie trimestral desde EPH</summary><p class="note">Indicadores muestrales de los aglomerados urbanos EPH: una observación por trimestre. No son registros administrativos ni paneles individuales.</p><div class="exbar"><label>Indicador<select id="masivoEphIndicador"></select></label><label>Región<select id="masivoEphRegion"></select></label><label>Unidad monetaria<select id="masivoEphReal"><option value="nominal">Pesos corrientes / unidad original</option><option value="real">Pesos constantes (IPC)</option></select></label><label>Trimestre base<select id="masivoEphBase"></select></label></div><p id="masivoEphEstado" role="status" class="note"></p><details id="masivoEphCustom"><summary>Indicador personalizado de microdatos</summary><p class="note">Una observación por trimestre, calculada sobre las bases individuales disponibles (personas de 14 años y más). Ingresos con PONDIIO; horas y tasas con PONDERA. No se imputan cortes ni se reconstruye el diseño muestral.</p><div class="exbar"><label>Variable<select id="masivoEphVar"><option value="ingreso">Ingreso de la ocupación principal</option><option value="ingreso_horario">Ingreso horario de la ocupación principal</option><option value="horas">Horas semanales trabajadas</option><option value="desocupacion">Tasa de desocupación</option><option value="actividad">Tasa de actividad</option><option value="empleo">Tasa de empleo</option><option value="informalidad">Asalariados sin descuento jubilatorio</option></select></label><label>Nivel educativo<select id="masivoEphEdu"><option value="todos">Todos</option><option value="hasta_primario">Hasta primario completo</option><option value="sec_incompleto">Secundario incompleto</option><option value="sec_completo">Secundario completo</option><option value="sup_incompleto">Superior incompleto</option><option value="sup_completo">Superior completo</option></select></label><label>Cobertura<select id="masivoEphHistoria"><option value="reciente">Bases recientes</option><option value="historica">Toda la historia validada (incluye faltantes explícitos)</option></select></label><label>Estadístico<select id="masivoEphEst"><option value="media">Media</option><option value="mediana">Mediana</option><option value="percentil">Percentil</option><option value="moda">Moda aproximada (por tramos)</option><option value="gini">Gini</option></select></label><label>Percentil<input id="masivoEphPct" type="number" min="1" max="99" value="90"></label><label>Población<select id="masivoEphPop"><option value="ocupados">Ocupados</option><option value="formales">Asalariados formales</option><option value="informales">Asalariados informales</option><option value="asalariados">Asalariados</option><option value="cuentapropistas">Cuentapropistas</option></select></label><label>Sexo<select id="masivoEphSexo"><option value="0">Ambos</option><option value="1">Varones</option><option value="2">Mujeres</option></select></label><label>Edad mínima<input id="masivoEphEdadMin" type="number" min="14" max="120" value="18"></label><label>Edad máxima<input id="masivoEphEdadMax" type="number" min="14" max="120" value="65"></label></div><div id="masivoEphCustomAcc"></div></details><div id="masivoEphVista"></div><div id="masivoEphRegistro"></div><div id="masivoEphAcciones"></div></details><div id="masivoMcoVariables"></div><div class="exbar"><label>Errores estándar<select id="masivoMcoSe"><option value="hac">HAC (Newey-West)</option><option value="hc1">Robustos HC1</option><option value="clasico">Clásicos</option></select></label><label id="masivoIvLagsLabel" hidden>Rezagos HAC (calendario)<input id="masivoIvLags" type="number" min="0" max="120" step="1" placeholder="Automático" aria-describedby="masivoIvLagsHint"><small id="masivoIvLagsHint">Vacío para cálculo automático. De 0 a 120, menor que la muestra.</small></label><label>Desde<input type="date" id="masivoMcoDesde"></label><label>Hasta<input type="date" id="masivoMcoHasta"></label></div><div id="masivoMcoRiesgo" class="msg warn" hidden><strong>Advertencia metodológica: datos estimados, cobertura no verificada o frecuencia discrepante</strong><p>El aumento de frecuencia no crea observaciones independientes. Puede generar autocorrelación artificial, relaciones mecánicas e inferencia inválida; HC1 y HAC no garantizan corregirlo. Los agregados diarios sobre datos disponibles tampoco garantizan un calendario hábil completo ni un cierre exacto.</p><div id="masivoMcoRiesgoDetalle"></div><label class="chkl"><input type="checkbox" id="masivoMcoExploratorio">Comprendo las limitaciones y deseo estimar de todos modos.</label><label class="chkl"><input type="checkbox" id="masivoMcoInferencia" disabled>Mostrar también inferencia convencional condicional (errores estándar, t y p; validez no garantizada).</label></div><div id="masivoMcoAcciones"></div><p id="masivoMcoEstado" role="status" class="note"></p><div id="masivoMcoSalida"></div>';
if(host)host.prepend(card);
const variables=$("masivoMcoVariables"),out=$("masivoMcoSalida"),msg=$("masivoMcoEstado");
function invalidar(){
 if(A.CH?.masivoVarGrafico){A.CH.masivoVarGrafico.destroy();delete A.CH.masivoVarGrafico;}
 model.fit=null;model.solicitud=null;if(out)out.replaceChildren();if(msg)msg.textContent="Estimación pendiente.";
}
function actualizarRiesgo(reset=true){
 const panel=$("masivoMcoRiesgo"),acepta=$("masivoMcoExploratorio"),inf=$("masivoMcoInferencia"),detail=$("masivoMcoRiesgoDetalle");if(!panel)return;
 const items=[...(model.y?[["Y",model.y]]:[]),...model.x.map((v,i)=>["X"+(i+1),v])].filter(([,z])=>window.ECO_NATIVO.requiereAdvertencia(z.s));
 panel.hidden=items.length===0;detail.replaceChildren();
 for(const [rol,z] of items){const c=z.s.meta.conversion;if(z.s.meta.revision_frecuencia&&!c){line(detail,rol,z.s.meta.titulo+" · "+z.s.meta.revision_frecuencia.nota);continue;}line(detail,rol,z.s.meta.titulo+" · "+c.desde+" → "+c.hasta+" · "+c.regla+" · "+c.observaciones_origen+" observaciones de origen disponibles"+(c.cobertura_no_verificada?" · cobertura diaria no verificada":""));}
 const usados=[model.y,...model.x].filter(Boolean).map(z=>z.s.meta.id);
 for(const [rol,z] of items){
  const conjunto=z.s.meta.conversion?.indicadores?.filter(a=>usados.includes(a.id))||[];
  if(conjunto.length)line(detail,rol,"La especificación incluye también el auxiliar "+conjunto.map(a=>a.id).join(", ")+". Puede haber una relación mecánica.");
 }
 if(reset||!items.length){acepta.checked=false;inf.checked=false;}
 inf.disabled=!acepta.checked||$("masivoMetodo").value==="var";if(inf.disabled)inf.checked=false;
}
function cambiarEspecificacion(){invalidar();actualizarRiesgo(true);}
// El comparador y el editor de modelos comparten buscador y contrato de desagregación.
function auxiliares({row,origin,fq,role,serie,aplicar}){
  const aux=document.createElement("input");aux.type="search";aux.placeholder="Nombre o ID del indicador auxiliar";aux.setAttribute("aria-label","Indicador auxiliar "+role);
  const auxResults=document.createElement("div"),auxStatus=document.createElement("p");auxResults.setAttribute("aria-label","Resultados auxiliar "+role);auxStatus.setAttribute("role","status");auxStatus.className="small";
  let auxChoice=null,auxSeq=0,auxTimer,chosen=[];
  const chosenHost=document.createElement('div');chosenHost.setAttribute('aria-label','Auxiliares Chow-Lin '+role);
  const renderChosen=()=>{chosenHost.replaceChildren();for(const m of chosen){const p=document.createElement('div');line(p,'Auxiliar',m.titulo+' · '+m.id);p.append(button('Quitar auxiliar '+m.id,()=>{chosen=chosen.filter(a=>a.id!==m.id);renderChosen()}));chosenHost.append(p);}};
  const eligible=()=>window.ECO_NATIVO.reglas(origin.meta.frecuencia,fq.value).some(([k])=>k==="reparto_uniforme");
  async function searchAux(){const seq=++auxSeq,query=aux.value.trim(),dest=fq.value;auxResults.replaceChildren();if(!eligible()||!query){auxStatus.textContent="Elegí una frecuencia superior en detalle y buscá un indicador.";return;}
   auxStatus.textContent="Buscando…";try{const r=await api.buscarUniversal(query,{frecuencia:dest,limit:15});if(seq!==auxSeq||!row.isConnected)return;
    auxStatus.textContent=r.total+" coincidencias · se muestran hasta 15; verificá pertinencia y cobertura.";
    for(const m of r.items){if(m.id===origin.meta.id)continue;const choice=button(m.titulo+" · "+m.id,()=>{if(method.value==="chow_lin"){if(chosen.some(a=>a.id===m.id)||chosen.length>=5){auxStatus.textContent="Auxiliar repetido o máximo de cinco.";return;}chosen.push(m);renderChosen();auxChoice=null;aux.value="";}else{auxChoice=m;aux.value=m.titulo;}auxSeq++;auxResults.replaceChildren();auxStatus.textContent="Seleccionado: "+m.id+" · "+m.frecuencia+" · "+(m.unidad||"");});auxResults.append(choice);line(auxResults,"Fuente y cobertura",[m.origen,m.inicio,m.fin].filter(Boolean).join(" · "));}
   }catch(e){if(seq===auxSeq)auxStatus.textContent=e.message;}
  }
  aux.addEventListener("input",()=>{auxChoice=null;auxSeq++;auxResults.replaceChildren();clearTimeout(auxTimer);auxTimer=setTimeout(searchAux,180);});
  fq.addEventListener?.("change",()=>{chosen=[];renderChosen();auxChoice=null;aux.value="";auxSeq++;clearTimeout(auxTimer);auxResults.replaceChildren();auxStatus.textContent="Seleccioná un auxiliar de la nueva frecuencia.";});
  aux.addEventListener("keydown",e=>{if(e.key==="ArrowDown"&&auxResults.querySelector("button")){e.preventDefault();auxResults.querySelector("button").focus();}});
  const method=document.createElement("select");method.setAttribute("aria-label","Método Denton "+role);for(const [v,l] of [["cholette","Denton-Cholette"],["denton","Denton"],["chow_lin","Chow-Lin (GLS AR1)"]])method.add(new Option(l,v));
  const mode=document.createElement("select");mode.setAttribute("aria-label","Variante Denton "+role);for(const [v,l] of [["additive","Aditivo"],["proportional","Proporcional"]])mode.add(new Option(l,v));
  const agg=document.createElement("select");agg.setAttribute("aria-label","Restricción Denton "+role);for(const [v,l] of [["","Elegí restricción"],["sum","Suma"],["mean","Media"],["first","Inicio"],["last","Cierre"]])agg.add(new Option(l,v));
  const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent=fq.addEventListener?"Desagregar con indicador auxiliar (estimado)":"Denton o Chow-Lin con indicadores auxiliares";const rho=document.createElement("input");rho.type="number";rho.step="any";rho.min="-0.989";rho.max="0.989";rho.placeholder="rho automático (vacío)";rho.setAttribute("aria-label","Rho Chow-Lin "+role);
  const neg=document.createElement("input");neg.type="checkbox";const negLabel=document.createElement("label");negLabel.append(neg,document.createTextNode(" Permitir resultados negativos"));
  const help=document.createElement("p");help.className="note";
  help.textContent="Elegí el método y buscá indicadores que cubran todo el intervalo en la frecuencia de destino. La restricción define cómo recuperar cada dato de origen. El máximo es de 600 períodos de destino.";
  details.append(summary,help,method,mode,rho,agg,negLabel,aux,auxStatus,auxResults,chosenHost);
  const syncMethod=()=>{const chow=method.value==="chow_lin";mode.hidden=chow;rho.hidden=!chow;chosenHost.hidden=!chow;auxChoice=null;chosen=[];renderChosen();aux.value="";auxSeq++;auxResults.replaceChildren();auxStatus.textContent=chow?"Seleccioná de uno a cinco indicadores distintos.":"Seleccioná un indicador auxiliar.";};method.addEventListener("change",syncMethod);rho.hidden=true;chosenHost.hidden=true;
  const apply=button("Aplicar Denton "+role,async()=>{apply.disabled=true;try{const chow=method.value==="chow_lin",ids=chow?chosen.map(m=>m.id):[auxChoice?.id];if(!eligible()||!ids.length||ids.some(id=>!id)||!agg.value)throw Error("Elegí frecuencia, auxiliares y restricción");
   const dest=fq.value,options={method:method.value,mode:mode.value,aggregation:agg.value,rho:chow&&rho.value!==""?Number(rho.value):null,allowNegative:neg.checked};
   if(chow&&options.rho!==null&&(!Number.isFinite(options.rho)||Math.abs(options.rho)>.989))throw Error("rho fuera del intervalo permitido");
   const indicators=await Promise.all(ids.map(id=>api.serieUniversal(id)));
   if(!row.isConnected||fq.value!==dest||method.value!==options.method||mode.value!==options.mode||agg.value!==options.aggregation||neg.checked!==options.allowNegative||JSON.stringify(chow?chosen.map(m=>m.id):[auxChoice?.id])!==JSON.stringify(ids)||(chow&&(rho.value===""?null:Number(rho.value))!==options.rho))return;
   aplicar(window.ECO_NATIVO.desagregar(origin,dest,chow?indicators:indicators[0],options));
  }catch(e){if(row.isConnected)auxStatus.textContent=e.message}finally{apply.disabled=false}});
  method.addEventListener("change",()=>{apply.textContent=(method.value==="chow_lin"?"Aplicar Chow-Lin ":"Aplicar Denton ")+role;});
  if(serie?.meta.conversion?.ajuste){const fit=serie.meta.conversion.ajuste;line(row,"Chow-Lin","rho="+fit.rho.toFixed(5)+" · "+fit.modo_rho+(fit.limite_rho?" · cercano al límite":""));line(row,"Coeficientes GLS",fit.beta.map((v,i)=>(i?"X"+i:"Constante")+"="+v.toPrecision(6)).join(" · "));line(row,"Auxiliares",serie.meta.conversion.indicadores.map(x=>x.id).join(" · "));}
  details.append(apply);if(origin.meta.frecuencia!=="R/P1D"&&window.ECO_NATIVO.preparar(origin).fase===0)row.append(details);
}

// v33 · deflactación igual que en el Explorador: misma regla de qué series se deflactan y misma cuenta (nucleo_series.js), en cualquier
// frecuencia. «Real» usa la serie deflactada en niveles; «Var. % interanual real», su variación interanual.
const REALES=new Set(["real","realvi"]);let ipcNativo=null;
const esIngresoEPH=s=>s.meta.derivacion?.tipo==="estadistico_muestral_trimestral";
async function prepararReal(z){
 if(!REALES.has(z.tr)){z.real=null;z.realDe=null;return;}
 if(z.real&&z.realDe===z.s)return;
 z.real=null;const de=z.s;ipcNativo=ipcNativo||await originalNativo("ipc");
 const r=window.ECO_NATIVO.deflactar(de,ipcNativo,{rezagoMeses:esIngresoEPH(de)?window.ECO_NUCLEO.REZAGO_INGRESOS_EPH:0});
 if(z.s===de){z.real=r;z.realDe=de;}
}
function efectiva(z){
 if(!REALES.has(z.tr))return {serie:z.s,tr:z.tr};
 if(!z.real||z.realDe!==z.s)throw Error("Todavía se está descontando la inflación de «"+z.s.meta.titulo+"». Probá de nuevo en un momento.");
 return {serie:z.real,tr:z.tr==="realvi"?"vi":"niv"};
}
function pintarModelo(){if(!variables)return;variables.replaceChildren();const items=[...(model.y?[["Y",model.y]]:[]),...model.x.map((v,i)=>["X"+(i+1),v])];
 if($("masivoMetodo").value==="var"&&model.y&&model.x.length)controlesVAR(items);
 if(!items.length)line(variables,"Variables","Todavía no seleccionadas.");
 for(const [role,z] of items){const row=document.createElement("div");row.className="exbar";line(row,role,z.s.meta.titulo+" · "+z.s.meta.frecuencia+(z.s.meta.conversion?" · "+z.s.meta.conversion.naturaleza+" · "+z.s.meta.conversion.regla:""));const sel=document.createElement("select");sel.setAttribute("aria-label","Transformación "+role);
 for(const [k,label] of [["niv","Nivel"],["vp","Variación % período anterior"],["vi","Variación % interanual"],["real","Real (descontada la inflación)"],["realvi","Var. % interanual real"],["dif","Diferencia"],["log","Logaritmo"],["b100","Base 100"]])sel.add(new Option(label,k));
 {const apto=window.ECO_NUCLEO.deflactable(z.s.meta.unidad,z.s.meta.titulo);for(const k of REALES){const o=sel.querySelector('[value="'+k+'"]');if(!apto.ok){o.disabled=true;o.title=apto.motivo;o.textContent+=" · no aplica";}}}
 if(z.s.meta.derivacion?.tipo==="dummy"){sel.replaceChildren(new Option("Nivel · dummy","niv"));sel.disabled=true;}
 if(z.s.meta.base_comparacion)sel.querySelector('[value="b100"]').textContent="Base 100 · "+z.s.meta.base_comparacion;sel.value=z.tr;sel.onchange=async()=>{z.tr=sel.value;cambiarEspecificacion();if(REALES.has(z.tr)){msg.textContent="Descontando la inflación con el IPC…";try{await prepararReal(z);msg.textContent="Estimación pendiente.";}catch(e){z.tr="niv";msg.textContent=e.message;}}pintarModelo();};row.append(sel);
 if(REALES.has(z.tr)&&z.real&&z.realDe===z.s){const d=z.real.meta.deflactacion;line(row,"Inflación","descontada con el IPC · "+d.regla+" · pesos de "+d.base);}
 else if(REALES.has(z.tr))prepararReal(z).then(()=>pintarModelo()).catch(e=>{z.tr="niv";msg.textContent=e.message;pintarModelo();});if(role!=="Y"&&$("masivoMetodo").value==="iv"){const iv=document.createElement("select");iv.setAttribute("aria-label","Rol IV "+role);for(const [v,l] of [["ex","Exógena"],["en","Endógena"],["z","Instrumento excluido"]])iv.add(new Option(l,v));iv.value=z.iv||"ex";iv.onchange=()=>{z.iv=iv.value;cambiarEspecificacion()};row.append(iv);}
 const origin=z.origen||z.s;if(!origin.meta.conversion&&origin.meta.derivacion?.tipo!=="dummy"){
  const fq=document.createElement("select"),rule=document.createElement("select");fq.setAttribute("aria-label","Periodicidad "+role);rule.setAttribute("aria-label","Regla temporal "+role);
  for(const [k,label] of [["R/P1M","Mensual"],["R/P3M","Trimestral"],["R/P6M","Semestral"],["R/P1Y","Anual"]])fq.add(new Option(label,k));if(origin.meta.frecuencia==="R/P1D")fq.add(new Option("Diaria (origen)","R/P1D"));fq.value=z.s.meta.frecuencia;vincularReglas(fq,rule,origin.meta.frecuencia,z.s.meta.conversion?.regla,origin.meta);
  auxiliares({row,origin,fq,role,serie:z.s,aplicar:s=>{z.s=s;invalidar();pintarModelo();}});
  row.append(fq,rule,button("Aplicar frecuencia "+role,()=>{try{z.s=window.ECO_NATIVO.convertir(origin,fq.value,rule.value);invalidar();pintarModelo()}catch(e){msg.textContent=e.message}}));
 }
 window.ECO_VIGENCIA?.aviso(row,origin.meta,api.cobertura(origin.meta.id));
 row.append(button("Quitar "+role,()=>{if(role==="Y")model.y=null;else model.x=model.x.filter(x=>x!==z);invalidar();pintarModelo();}));variables.append(row);}
 actualizarRiesgo(true);
}
// v33: las series que calcula la plataforma (inflación mensual, salario real, brecha…) también entran al modelo.
// Se toman de la malla mensual con su frecuencia propia y pasan por el mismo desdeOriginal.
function derivadaCruda(k){
 const S=A.SR?.S?.[k],idx=A.SR?.idx;if(!S||!idx)return null;const f=S.f==="T"?"T":"M",paso=f==="T"?3:1;
 const pos=S.v.map((v,i)=>v!=null&&Number.isFinite(v)?i:-1).filter(i=>i>=0);if(!pos.length)return null;
 let t0=idx[pos[0]];if(f==="T")t0-=t0%3;const t1=idx[pos.at(-1)],v=[];
 for(let t=t0;t<=t1;t+=paso){const i=idx.indexOf(f==="T"?t+2:t);v.push(i>=0&&S.v[i]!=null&&Number.isFinite(S.v[i])?S.v[i]:null);}
 return {raw:{f,start:Math.floor(t0/12)+"-"+String(t0%12+1).padStart(2,"0"),v},cat:{f,nombre:S.n,unidad:S.u||"",categoria:S.cat||""}};
}
async function originalNativo(k,usarCanonica=true){
 if(!window.ECO_DATA?.[k]&&A.SR?.S?.[k]){const d=derivadaCruda(k);if(!d)throw Error("La serie no tiene datos");return window.ECO_NATIVO.desdeOriginal(k,d.raw,d.cat,null,window.ECO_MANIF?.id);}
 const raw=window.ECO_DATA?.[k],c=window.ECO_CAT?.series?.[k],m=window.ECO_META?.series?.[k];
 if(usarCanonica&&window.ECO_ESTADO?.armonizacion){const r=await api.armonizacion(),match=r?.detalle.find(z=>z.clave===k&&z.estado==="piloto_habilitado");if(match&&r.canonicas[match.id])return r.canonicas[match.id];}
 return window.ECO_NATIVO.desdeOriginal(k,raw,c,m,window.ECO_MANIF?.id);
}
function pintarOriginal(){
 const host=$("masivoOriginalResultados"),query=$("masivoOriginalQ");if(!host||!query)return;host.replaceChildren();const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();const terms=norm(query.value).trim().split(/\s+/).filter(Boolean);
 const items=Object.entries(window.ECO_CAT?.series||{}).filter(([k,c])=>window.ECO_DATA?.[k]?.v?.some(Number.isFinite)&&["M","T","A"].includes(c.f)&&terms.every(t=>norm([k,c.nombre,c.unidad,c.categoria,c.id,(c.etiquetas||[]).join(" ")].join(" ")).includes(t)));
 const propias=Object.entries(A.SR?.S||{}).filter(([k,S])=>!window.ECO_DATA?.[k]&&!/^(eph_|fx_|xp_)/.test(k)&&!S.formula&&!S.masiva&&S.v?.some(Number.isFinite)&&terms.every(t=>norm([k,S.n,S.u].join(" ")).includes(t))).map(([k,S])=>[k,{nombre:S.n,f:S.f==="T"?"T":"M",unidad:S.u||""}]);
 items.push(...propias);const q=norm(query.value).trim();items.sort((a,b)=>(norm(b[1].nombre).startsWith(q)?1:0)-(norm(a[1].nombre).startsWith(q)?1:0));
 line(host,"Resultados",items.length+" indicadores; se muestran hasta 15. Si la serie tiene historia empalmada, se usa completa.");
 for(const [k,c] of items.slice(0,15)){const row=document.createElement("div");row.className="exbar";line(row,c.nombre,k+" · "+c.f+" · "+c.unidad);for(const role of ["y","x"]){row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{const status=$("masivoOriginalEstado");try{const s=await originalNativo(k);elegirModelo(role,s,status); }catch(e){status.textContent=e.message;}}));}host.append(row);}
}
if(host){
 const N=window.ECO_NATIVO, data=window.EPH_SERIES, status=$("masivoEphEstado"),vista=$("masivoEphVista"),acciones=$("masivoEphAcciones");
 let ticketEPH=0,actualEPH=null;
 const guardadas=$("masivoEphRegistro");
 let lecturaRegistro=0;
 async function pintarGuardadas(aviso=""){
  const turno=++lecturaRegistro;
  const {series,excluidas,problema}=await api.estadoDerivadas();
  if(turno!==lecturaRegistro)return;
  guardadas.replaceChildren();
  line(guardadas,"Series guardadas",series.length+" verificadas en este navegador");
  const info=document.createElement("p"),acciones=document.createElement("div");
  info.className="small";info.setAttribute("role","status");info.textContent=problema||aviso;
  acciones.className="exbar";guardadas.append(info,acciones);
  if(series.length)acciones.append(button("Descargar copia JSON",()=>{
   descargarJSON({formato:"ecoarg.series.derivadas.v1",series},"series_eph.json");
  }));
  if(excluidas)acciones.append(button("Respaldar y reparar registro",()=>{
   if(!confirm("Se guardará una copia local del registro original y se conservarán solo las series verificadas. ¿Continuar?"))return;
   try{api.repararDerivadas();pintarGuardadas("Registro reparado. El respaldo original se conserva en este navegador.");}
   catch(e){info.textContent=e.message;}
  }));
  if(!problema){
   const archivo=document.createElement("input");
   archivo.type="file";archivo.accept=".json,application/json";archivo.hidden=true;
   archivo.setAttribute("aria-label","Copia de series EPH");
   archivo.onchange=async()=>{
    const f=archivo.files[0];if(!f)return;
    try{
     if(f.size>8*1024*1024)throw Error("La copia supera 8 MiB.");
     const n=await api.restaurarDerivadas(await f.text());
     pintarGuardadas("Series incorporadas: "+n+". Se conservaron las anteriores.");
    }catch(e){info.textContent=e.message;archivo.value="";}
   };
   acciones.append(button("Restaurar copia JSON",()=>archivo.click()),archivo);
   line(guardadas,"Copias locales","Solo abrí archivos propios o de confianza. La huella verifica integridad, no autoría.");
  }
  for(const z of series){
   const row=document.createElement("div");row.className="exbar";
   line(row,z.meta.titulo,z.meta.unidad+" · "+z.meta.n+" períodos de origen · "+window.ECO.periodo(z.meta.inicio,z.meta.frecuencia)+" a "+window.ECO.periodo(z.meta.fin,z.meta.frecuencia));
   const usar=async rol=>{
    try{elegirModelo(rol,await api.serieUniversal(z.meta.id),vista);}
    catch(e){info.textContent=e.message;}
   };
   row.append(button("Usar guardada como Y",()=>usar("y")),button("Añadir guardada como X",()=>usar("x")));
   if(!problema)row.append(button("Eliminar guardada",()=>{
    if(!confirm("¿Eliminar esta serie del registro local?"))return;
    try{api.eliminarDerivada(z.meta.id);pintarGuardadas("Serie eliminada.");}
    catch(e){info.textContent=e.message;}
   }));
   guardadas.append(row);
  }
 }
 window.addEventListener("storage",e=>{if(!e.key||e.key.endsWith(".series.derivadas.v1"))pintarGuardadas();});
 window.addEventListener("ecoarg-registro",()=>pintarGuardadas());
 let historiaPromise=null;
 async function manifiestoHistoria(){
  if(!historiaPromise)historiaPromise=(async()=>{const r=await fetch("eph-historica/manifiesto.json",{cache:"no-cache"});if(!r.ok)throw Error("Historia individual todavía no disponible en este despliegue");const m=await r.json();if(m.version!==1||!m.archivos||!/^[a-f0-9]{64}$/.test(m.id))throw Error("Manifiesto histórico inválido");return m;})().catch(e=>{historiaPromise=null;throw e});return historiaPromise;
 }
 async function corteHistorico(k,m){const a=m.archivos[k];if(!a)return null;if(a.archivo!=="eph-historica/eph_"+k+".json"||!/^[a-f0-9]{64}$/.test(a.sha256)||!Number.isInteger(a.bytes)||a.bytes<=0)throw Error("Entrada histórica inválida "+k);const r=await fetch(a.archivo+"?v="+a.sha256.slice(0,20));if(!r.ok)throw Error("No se pudo cargar "+k);const bytes=await r.arrayBuffer();if(bytes.byteLength!==a.bytes)throw Error("Tamaño histórico inválido "+k);const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("");if(hash!==a.sha256)throw Error("Huella histórica inválida "+k);const q=JSON.parse(new TextDecoder().decode(bytes));if(!q.ed||q.ed.length!==a.n||Object.values(q).some(v=>!Array.isArray(v)||v.length!==a.n))throw Error("Columnas históricas inválidas "+k);return q;}
 function cargarCorte(k){return new Promise((resolve,reject)=>{if(window.EPH_Q?.[k])return resolve(window.EPH_Q[k]);const sc=document.createElement("script");sc.src="microdatos/eph_"+k+".js";sc.onload=()=>{sc.remove();window.EPH_Q?.[k]?resolve(window.EPH_Q[k]):reject(Error("Base sin contenido: "+k));};sc.onerror=()=>{sc.remove();reject(Error("No se pudo cargar "+k));};document.head.append(sc);});}
 A.cargarEPHVerificada=async k=>{if(!/^\d{4}T[1-4]$/.test(k))throw Error("Trimestre inválido");if(A.MQ.includes(k))return {base:await cargarCorte(k),vintage:window.ECO_MANIF?.id||null};const m=await manifiestoHistoria(),base=await corteHistorico(k,m);if(!base)throw Error("Corte no disponible: "+k);return {base,vintage:m.id,sha256:m.archivos[k].sha256};};
 async function personalizada(){const t=++ticketEPH;actualEPH=null;vista.replaceChildren();for(const b of acciones.querySelectorAll("button"))b.disabled=true;try{const variable=$("masivoEphVar").value,tasaV=["desocupacion","actividad","empleo","informalidad"].includes(variable),spec={variable,educacion:$("masivoEphEdu").value,estadistico:tasaV?"tasa":$("masivoEphEst").value,percentil:Number($("masivoEphPct").value),poblacion:tasaV?"todos":$("masivoEphPop").value,sexo:Number($("masivoEphSexo").value),region:$("masivoEphRegion").value,edadMin:Number($("masivoEphEdadMin").value),edadMax:Number($("masivoEphEdadMax").value)},real=$("masivoEphReal").value==="real",base=$("masivoEphBase").value,historica=$("masivoEphHistoria").value==="historica",m=historica?await manifiestoHistoria():null,keys=historica?[...new Set([...(data?.q||[]),...A.MQ])].sort():A.MQ;if(t!==ticketEPH)return;let z=await N.serieEPHPersonalizadaSecuencial(keys,async k=>{if(t!==ticketEPH)throw Error("Cálculo cancelado");status.textContent="Cargando corte "+k+"…";const q=A.MQ.includes(k)?await cargarCorte(k):m?await corteHistorico(k,m):null;if(t!==ticketEPH)throw Error("Cálculo cancelado");return q;},spec,(window.ECO_MANIF?.id||"sin-version")+(m?":"+m.id:""));if(t!==ticketEPH)return;if(m)z.meta.derivacion.historia={manifest:m.id,auditoria:m.auditoria,archivos:Object.fromEntries(keys.filter(k=>m.archivos[k]).map(k=>[k,m.archivos[k].sha256])),advertencia:"Cambios de cobertura, ponderación y recolección (especialmente 2019 y pandemia) pueden afectar comparabilidad."};if(real){z=N.deflactarEPH(z,await originalNativo("ipc"),base);if(t!==ticketEPH)return;}actualEPH=z;status.textContent=z.meta.n+" trimestres válidos de "+z.observaciones.length+" · "+z.meta.unidad;line(vista,"Definición",z.meta.titulo);line(vista,"Ponderación",z.meta.derivacion.ponderador+" · se omiten cortes con N < 30"+(z.meta.derivacion.ponderador==="PONDIIO"?" o Kish < 20":"")+"; no equivale a inferencia de diseño complejo");line(vista,"Universo",z.meta.derivacion.universo);for(const d of z.meta.derivacion.diagnosticos)line(vista,d.trimestre,"N="+d.n+" · "+d.estado);for(const b of acciones.querySelectorAll("button"))b.disabled=false;}catch(e){if(t===ticketEPH)status.textContent=e.message;}}
 $("masivoEphCustomAcc").append(button("Calcular indicador personalizado",personalizada));
 $("masivoEphVar").addEventListener("change",()=>{const t=["desocupacion","actividad","empleo","informalidad"].includes($("masivoEphVar").value);$("masivoEphEst").disabled=t;$("masivoEphPop").disabled=t;$("masivoEphPct").disabled=t;});
 for(const id of ["masivoEphHistoria","masivoEphVar","masivoEphEdu","masivoEphEst","masivoEphPct","masivoEphPop","masivoEphSexo","masivoEphEdadMin","masivoEphEdadMax"])$(id).onchange=()=>{ticketEPH++;actualEPH=null;for(const b of acciones.querySelectorAll("button"))b.disabled=true;status.textContent="Configuración personalizada modificada; calculá nuevamente.";};

 for(const [k,v] of Object.entries(N.EPH_INDICADORES))$("masivoEphIndicador").add(new Option(v[0],k));
 for(const [k,v] of Object.entries(N.EPH_REGIONES))$("masivoEphRegion").add(new Option(v,k));
 $("masivoEphRegion").value="total";$("masivoEphIndicador").value="y_f";
 for(const q of data?.q||[]){$("masivoEphBase").add(new Option(q,q));}$("masivoEphBase").value=data?.q?.at(-1)||"";
 const refreshEPH=async()=>{const t=++ticketEPH;actualEPH=null;vista.replaceChildren();for(const b of acciones.querySelectorAll("button"))b.disabled=true;
 try{const indicador=$("masivoEphIndicador").value,monetario=N.EPH_INDICADORES[indicador][1]==="ARS corrientes";$("masivoEphReal").disabled=!monetario;if(!monetario)$("masivoEphReal").value="nominal";const real=$("masivoEphReal").value==="real";$("masivoEphBase").disabled=!real;
 let z=N.serieEPH(data,indicador,$("masivoEphRegion").value,window.ECO_MANIF?.id||null);
 if(real){status.textContent="Consultando IPC nacional…";const ipc=await originalNativo("ipc");if(t!==ticketEPH)return;z=N.deflactarEPH(z,ipc,$("masivoEphBase").value);}
 if(t!==ticketEPH)return;actualEPH=z;status.textContent=z.meta.n+" trimestres válidos de "+z.observaciones.length+" · "+z.meta.inicio+" a "+z.meta.fin+" · "+z.meta.unidad;
 if(real)line(vista,"Deflactor",z.meta.deflactacion.regla+" · "+z.meta.deflactacion.periodos_sin_ipc.length+" trimestres sin IPC completo (sin imputar)");
 line(vista,"Últimos valores",z.observaciones.filter(r=>r[1]!==null).slice(-4).map(([d,v])=>d.slice(0,7)+": "+v.toLocaleString("es-AR",{maximumFractionDigits:2})).join(" · "));
 for(const b of acciones.querySelectorAll("button"))b.disabled=false;
 }catch(e){if(t===ticketEPH)status.textContent=e.message;}};
 for(const role of ["y","x"])acciones.append(button(role==="y"?"Usar EPH como Y":"Añadir EPH como X",()=>{if(actualEPH)elegirModelo(role,actualEPH,vista);}));
 acciones.append(button("Agregar al Explorador y a Econometría",()=>{if(!actualEPH)return;try{const z=prepararCompleta(actualEPH);z.serie.n=actualEPH.meta.titulo.replace(/^EPH · /,"")+" (EPH, propia)";z.serie.categoria="EPH · indicadores propios";z.serie.src.fuente="INDEC · EPH, microdatos; indicador armado por el usuario";z.serie.nota="Universo: "+actualEPH.meta.derivacion.universo+". Ponderador: "+actualEPH.meta.derivacion.ponderador+". Una observación por trimestre; estimación muestral sin diseño complejo.";z.serie.ephN=(actualEPH.meta.derivacion.diagnosticos||[]).map(d=>d.n||0);const k=A.registrarMasiva(z);$("xpFq").value="T";A.xpAgregar(k);line(vista,"Análisis","Serie agregada al Explorador y disponible en Econometría.");}catch(e){line(vista,"No se pudo agregar",e.message);}}));
 acciones.append(button("Exportar serie EPH JSON",()=>{if(actualEPH)descargarJSON(actualEPH,"serie_eph.json");}));
 acciones.append(button("Guardar serie en catálogo universal",async()=>{if(!actualEPH)return;try{const z=await api.registrarDerivada(actualEPH);line(vista,"Guardada",z.meta.titulo+" · copia reproducible local");pintarGuardadas();}catch(e){line(vista,"Registro",e.message);}}));pintarGuardadas();

 function invalidarCustom(){ticketEPH++;actualEPH=null;vista.replaceChildren();for(const b of acciones.querySelectorAll("button"))b.disabled=true;$("masivoEphReal").disabled=false;$("masivoEphBase").disabled=$("masivoEphReal").value!=="real";status.textContent="Configuración personalizada: calculá nuevamente.";}
 for(const id of ["masivoEphIndicador","masivoEphRegion","masivoEphReal","masivoEphBase"])$(id).onchange=()=>{$("masivoEphCustom").open?invalidarCustom():refreshEPH();};
 $("masivoEphCustom").addEventListener("toggle",()=>{$("masivoEphCustom").open?invalidarCustom():refreshEPH();});
 $("masivoEphPicker").addEventListener("toggle",()=>{if($("masivoEphPicker").open)refreshEPH();});
}
function elegirModelo(role,s,feedback=ficha,origen=s){try{window.ECO_NATIVO.preparar(s);const z=s.meta.uso?window.ECO_VARIABLES.aplicar(s):{s,origen,tr:"niv"};
 const identidad=v=>v?.s.meta.id.replace(/^historia:/,"original:").replace(/^api:/,"");
 const repetida=v=>identidad(v)===identidad(z);
 if(role==="y"){if(model.x.some(repetida))throw Error("La variable ya se usa como regresor");model.y=z;}
 else{if(repetida(model.y)||model.x.some(repetida))throw Error("La variable ya está seleccionada");if(model.x.length>=6)throw Error("Máximo seis regresores");model.x.push(z);}
 invalidar();pintarModelo();line(feedback,"Modelo",role==="y"?"Dependiente seleccionada. Buscá al menos un regresor.":"Regresor añadido.");
 }catch(e){line(feedback,"Modelo",e.message);}}
function abrirModelo(){A.ecoModo?.("catalogo");if(A.irEconometria)A.irEconometria("ts");else{location.hash="#econometria";document.querySelector('#ecoSub [data-v="ts"]')?.click();}card.scrollIntoView({block:"start"});}
function descargarJSON(value,name){const blob=new Blob([JSON.stringify(value,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function controlesVAR(items){
 const box=document.createElement("div");box.className="meto";
 box.innerHTML='<label class="chkl"><input type="checkbox" id="masivoVarImpulsos"> Calcular impulso-respuesta (IRF) y descomposición de varianza (FEVD)</label><div id="masivoVarDetalle" hidden><p class="note">Elegí el orden de Cholesky. En el mismo período, cada innovación puede afectar a su propia variable y a las que siguen. Cambiar el orden modifica la interpretación. Todas las series del VAR son endógenas.</p><label>Horizonte en períodos<input type="number" id="masivoVarH" min="1" max="120" step="1" value="12"></label><ol id="masivoVarOrden"></ol></div>';
 variables.append(box);
 const orden=$("masivoVarOrden"),check=$("masivoVarImpulsos"),detail=$("masivoVarDetalle");
 check.onchange=()=>{detail.hidden=!check.checked;cambiarEspecificacion();};
 $("masivoVarH").oninput=cambiarEspecificacion;
 const permutation=items.map((_,i)=>i);
  function listar(){
   orden.replaceChildren();
   permutation.forEach((id,i)=>{
    const [role,z]=items[id],li=document.createElement("li");
    li.dataset.indice=String(id);li.style.overflowWrap="anywhere";
    li.append(document.createTextNode(role+" · "+(z.s.meta.titulo||z.s.meta.id)+" "));
    if(i>0){
     const mover=button("Subir "+role,()=>{
      [permutation[i-1],permutation[i]]=[id,permutation[i-1]];
      cambiarEspecificacion();listar();
      orden.children[i-1].focus();
     });
     li.append(mover);
    }
    li.tabIndex=-1;orden.append(li);
   });
  }
 listar();
}
function resultadoVAR(d,vars){
 const box=document.createElement("div");box.id="masivoVarResultados";
 box.innerHTML="<h4>Dinámica del VAR</h4>";out.append(box);
 const labels=d.orden.map(i=>(i?"X"+i:"Y")+" · "+(vars[i].s.meta.titulo||vars[i].s.meta.id));
 line(box,"Orden de Cholesky",labels.join(" → "));
 if(d.estado!=="calculada"){line(box,"IRF y FEVD omitidas",d.motivo);return;}
 line(box,"Interpretación",d.alcance);
 const bar=document.createElement("div");bar.className="exbar";
 function menu(label,id,options){
  const field=document.createElement("label"),sel=document.createElement("select");
  sel.style.maxWidth="100%";field.style.maxWidth="100%";
  sel.id=id;options.forEach((v,i)=>sel.add(new Option(v,String(i))));
  field.append(document.createTextNode(label),sel);bar.append(field);return sel;
 }
 const target=menu("Respuesta","masivoVarRespuesta",labels);
 const shock=menu("Innovación","masivoVarShock",labels);
 const view=menu("Vista","masivoVarVista",["Impulso-respuesta","Varianza del error de pronóstico (%)"]);
 const canvas=document.createElement("canvas"),cv=document.createElement("div");
 canvas.id="masivoVarGrafico";canvas.setAttribute("role","img");cv.className="cv sm";cv.append(canvas);
 const readout=document.createElement("p");readout.className="note";readout.setAttribute("role","status");
 const table=document.createElement("details");
 table.innerHTML='<summary>Valores por período</summary><div class="scroll"><table><thead><tr><th>Período</th><th>IRF</th><th>FEVD (%)</th></tr></thead><tbody></tbody></table></div>';
 box.append(bar,cv,readout,table);
 const fmt=x=>x.toLocaleString("es-AR",{maximumSignificantDigits:6});
 function draw(){
  const i=Number(target.value),j=Number(shock.value),fevd=view.value==="1",H=d.horizonte;
  const impact=d.irf.map(M=>M[i][j]),percent=d.fevd.map(M=>100*M[i][j]);
  const body=table.querySelector("tbody");body.replaceChildren();
  impact.forEach((value,h)=>{
   const row=body.insertRow();
   for(const x of [h,fmt(value),h?fmt(percent[h-1]):"—"])row.insertCell().textContent=String(x);
  });
  const m=vars[d.orden[i]],scale=({niv:m.s.meta.unidad||"nivel",vp:"variación porcentual",vi:"variación interanual (%)",log:"logaritmo",dif:"diferencia",b100:"índice base 100"})[m.tr];
  const title=fevd?"FEVD (%)":"Respuesta en "+scale;
  readout.textContent="Impacto inicial en "+scale+" · "+fmt(impact[0])+". A "+H+" períodos, la innovación explica el "+fmt(percent[H-1])+" % de la varianza del error de pronóstico. El impacto se mide desde 0 y la FEVD desde 1.";
  canvas.setAttribute("aria-label",title+" de "+labels[i]+" ante una innovación de "+labels[j]);
  const values=fevd?percent:impact;
  if(A.chart&&A.ds)A.chart(canvas.id,{type:"line",data:{labels:values.map((_,h)=>h+(fevd?1:0)),datasets:[A.ds(title,values,fevd?2:0,{tension:0,pointRadius:2})]},options:{scales:{x:{title:{display:true,text:"Períodos"}},y:fevd?{min:0,max:100}:{beginAtZero:true}},plugins:{tooltip:{callbacks:{label:c=>fmt(c.parsed.y)+(fevd?" %":"")}}}}});
  else cv.hidden=true;
 }
 shock.onchange=target.onchange=view.onchange=draw;draw();
}
function ejecutarModelo(){invalidar();try{if(!model.y||($("masivoMetodo").value!=="arima"&&!model.x.length))throw Error("Seleccioná una dependiente y al menos un regresor.");
 const method=$("masivoMetodo").value,iv=method==="iv",spec=z=>{const e=efectiva(z);return {serie:e.serie,transformacion:e.tr};},ex=model.x.filter(z=>(z.iv||"ex")==="ex"),en=model.x.filter(z=>z.iv==="en"),ins=model.x.filter(z=>z.iv==="z"),vars=iv?[model.y,...ex,...en]:[model.y,...model.x],vs=vars.map(efectiva),op={se:$("masivoMcoSe").value,desde:$("masivoMcoDesde").value||null,hasta:$("masivoMcoHasta").value||null,exploratorio:$("masivoMcoExploratorio").checked,inferenciaConvencional:$("masivoMcoInferencia").checked};
 if(method==="var"&&$("masivoVarImpulsos")?.checked){
  op.impulsos={horizonte:$("masivoVarH").valueAsNumber,orden:[...$("masivoVarOrden").children].map(li=>Number(li.dataset.indice))};
 }
 if(iv&&op.se==="hac"){
  const input=$("masivoIvLags");
  if(!input.validity.valid)throw Error("Elegí de 0 a 120 rezagos HAC enteros o dejá el campo vacío.");
  if(input.value!=="")op.lags=input.valueAsNumber;
 }
 if(["arima","vecm"].includes(method)){const req=window.ECO_NATIVO.solicitudPython(method.toUpperCase(),vars.map(z=>efectiva(z).serie),vars.map(z=>efectiva(z).tr),{...op,p:Number($("masivoOrdenP").value),q:Number($("masivoOrdenQ").value),d:Number($("masivoOrdenD").value),k_ar_diff:Number($("masivoOrdenP").value),rank:Number($("masivoRank").value)});model.solicitud=req;msg.textContent="Solicitud preparada: "+req.fechas.length+" períodos. Ejecutar Python externamente e importar el JSON resultante.";out.append(button("Descargar solicitud Python",()=>descargarJSON(req,"solicitud_"+method+".json")));line(out,"Comando","python herramientas/estimar_universal.py solicitud_"+method+".json resultado_"+method+".json");return;}const fit=method==="fgls"?window.ECO_NATIVO.estimarFGLS(E,vs.map(e=>e.serie),vs.map(e=>e.tr),op):method==="var"?window.ECO_NATIVO.estimarVAR(E,vs.map(e=>e.serie),vs.map(e=>e.tr),{...op,p:Number($("masivoOrdenP").value)}):method==="ardl"?window.ECO_NATIVO.estimarARDL(E,vs.map(e=>e.serie),vs.map(e=>e.tr),{...op,p:Number($("masivoOrdenP").value),q:Number($("masivoOrdenQ").value)}):iv?window.ECO_NATIVO.estimarIV(E,{y:spec(model.y),exogenas:ex.map(spec),endogenas:en.map(spec),instrumentos:ins.map(spec)},op):window.ECO_NATIVO.estimar(E,vs.map(e=>e.serie),vs.map(e=>e.tr),op);
 model.fit=fit;const r=fit.resultado;msg.textContent=fit.fechas.length+" observaciones completas · "+fit.fechas[0]+" a "+fit.fechas.at(-1)+" · "+fit.frecuencia+" · "+fit.interpretacion;
 if(fit.riesgo_metodologico){const w=document.createElement("div");w.className="msg warn";w.setAttribute("role","note");line(w,"Advertencia metodológica",fit.riesgo_metodologico.advertencia);line(w,"Inferencia",fit.riesgo_metodologico.inferencia==="omitida"?"Omitida":"Convencional condicional; validez no establecida");line(w,"Tamaño de muestra",fit.fechas.length+" filas de ajuste; no equivale al número de observaciones independientes.");for(const z of fit.riesgo_metodologico.variables)line(w,z.rol,z.titulo+" · "+z.frecuencia_origen+" → "+z.frecuencia_ajuste+" · "+z.observaciones_origen_disponibles+" datos de origen disponibles"+(z.periodos_origen_en_muestra===null?"":" · "+z.periodos_origen_en_muestra+" períodos de origen representados en la muestra"));out.append(w);}
 if(method==="var"&&r.dinamica)resultadoVAR(r.dinamica,vars);
 if(method==="ardl"&&r.largo_plazo){
  // La navegación reserva main section para las pantallas completas de la aplicación.
  const d=r.largo_plazo,box=document.createElement("div"),title=document.createElement("h4");
  box.id="masivoArdlLargo";title.id="masivoArdlTitulo";
  title.textContent="Multiplicadores condicionales de largo plazo";
  box.setAttribute("role","region");box.setAttribute("aria-labelledby",title.id);
  box.append(title);out.append(box);
  const fmt=v=>Number.isFinite(v)?v.toLocaleString("es-AR",{maximumSignificantDigits:7}):"No disponible";
  line(box,"Denominador",fmt(d.denominador)+" · 1 menos la suma de los coeficientes de los rezagos de Y");
  if(d.estado==="omitido")line(box,"Cálculo omitido",d.motivo);
  else{
   const escala=(k,s)=>({niv:s.meta.unidad||"nivel",vp:"variación porcentual",vi:"variación interanual (%)",log:"logaritmo",dif:"diferencia",b100:"índice base 100"})[k]||k;
   line(box,"Estabilidad","Schur · todas las raíces de la matriz compañera tienen módulo menor que 0,999.");
   line(box,"Y",vars[0].s.meta.titulo+" · "+escala(d.escala_y,vars[0].s));
   d.multiplicadores.forEach((x,i)=>{
    const s=vars[i+1].s;
    line(box,x.rol+" · "+s.meta.titulo+" ("+escala(x.escala_x,s)+")",fmt(x.valor)+" · suma de coeficientes de X = "+fmt(x.numerador));
   });
   line(box,"Cálculo",d.formula);line(box,"Interpretación",d.alcance);
  }
 }
 const table=document.createElement("table");table.className="stack";table.id="masivoCoeficientes";table.setAttribute("aria-label","Coeficientes del modelo");const th=document.createElement("thead"),hr=document.createElement("tr");
 for(const z of (method==="var"?["Ecuación y regresor","Coeficiente"]:fit.riesgo_metodologico?.inferencia==="convencional_condicional_no_validada"?["Variable","Coeficiente","Error estándar condicional","t condicional","p condicional"]:["Variable","Coeficiente","Error estándar","t","p"])){const c=document.createElement("th");c.textContent=z;hr.append(c);}th.append(hr);table.append(th);const tb=document.createElement("tbody");
 if(method==="var"){r.B.forEach((coef,j)=>{coef.forEach((v,i)=>{const row=document.createElement("tr"),name=vars[j].s.meta.titulo+" ← "+(i===0?"Constante":vars[(i-1)%vars.length].s.meta.titulo+" L"+(1+Math.floor((i-1)/vars.length)));for(const z of [name,v.toLocaleString("es-AR",{maximumSignificantDigits:7})]){const c=document.createElement("td");c.textContent=String(z);row.append(c)}tb.append(row)})});line(out,"Estabilidad",r.estado||String(r.stable));line(out,"Radio espectral",r.rho.toLocaleString("es-AR",{maximumSignificantDigits:7}));}else r.b.forEach((v,i)=>{const row=document.createElement("tr"),name=i===0?"Constante":method==="ardl"?fit.variables[i].rol+" · "+fit.variables[i].id:vs[i].serie.meta.titulo;for(const z of [name,v,r.se?.[i],r.t?.[i],r.p?.[i]]){const c=document.createElement("td");c.textContent=typeof z==="number"?(Number.isFinite(z)?z.toLocaleString("es-AR",{maximumSignificantDigits:7}):"No disponible"):String(z??"No disponible");row.append(c);}tb.append(row);});table.append(tb);out.append(table);if(!iv&&method!=="var")line(out,"R²",Number.isFinite(r.r2)?r.r2.toLocaleString("es-AR",{maximumFractionDigits:5}):"No disponible");for(const warning of r.warn||[])line(out,"Advertencia",warning.replace("en meses, no en filas","en períodos de la frecuencia original, no en filas"));
 if(iv&&r.covarianza){
  const c=r.covarianza,hac=c.tipo==="hac";
  const nombre=hac?"HAC Newey-West · Bartlett · "+c.rezagos+" rezagos de calendario ("+(c.automatico?"automático":"manual")+")":"HC1";
  line(out,"Covarianza",nombre+" · corrección "+c.correccion+" · "+c.referencia+" con "+r.df+" gl");
  if(hac&&c.rezagos){
   const d=document.createElement("details"),h=document.createElement("summary");
   h.textContent="Pares observados por rezago";d.append(h);
   if(c.automatico)line(d,"Selección automática","Parte entera de 4 × (n/100)^(2/9), con n igual al número de períodos completos.");
   line(d,"Distancia en períodos y cantidad de pares",c.pares_por_rezago.slice(1).map((n,i)=>(i+1)+" → "+n).join(" · "));
   out.append(d);
  }
 }
 if(iv&&r.primera_etapa){
  const h=document.createElement("h4");h.textContent="Relevancia de instrumentos · primera etapa";out.append(h);
  const fmt=v=>Number.isFinite(v)?v.toLocaleString("es-AR",{maximumSignificantDigits:6}):"No disponible";
  r.primera_etapa.forEach((d,i)=>{
   line(out,en[i].s.meta.titulo,"R² parcial: "+fmt(d.r2_parcial)+" · F clásico: "+fmt(d.F_clasico)+" · gl: "+(d.gl1??"—")+", "+(d.gl2??"—")+" · "+d.estado);
   const w=d.wald_exclusion;
   line(out,"Wald de exclusión",w?.estado==="calculado"?w.covarianza.toUpperCase()+" · χ²("+w.gl+") = "+fmt(w.chi2)+" · p "+(w.p<1e-12?"< 10⁻¹²":"= "+fmt(w.p)):"No estimable");
  });
  line(out,"Alcance",r.nota_primera_etapa);
 }
 if(method==="mco")window.ECO_VARIABLES_UI?.resultado({out,vars:vars.map(z=>{const e=efectiva(z);return REALES.has(z.tr)?{...z,s:e.serie,origen:e.serie,tr:e.tr}:z;}),op,fit,button,line});
 out.append(button("Exportar resultado JSON",()=>{const blob=new Blob([JSON.stringify(model.fit,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(iv?"2sls":method)+"_nativo.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
 return true;
 }catch(e){msg.textContent=e.message;return false;}}
if(host){
 const covSelector=$("masivoMcoSe"),ivLags=$("masivoIvLags");
 let enIV=false,previo=covSelector.value,preferidaIV="hc1";
 function actualizarRezagosIV(){
  const visible=enIV&&covSelector.value==="hac";
  $("masivoIvLagsLabel").hidden=!visible;ivLags.disabled=!visible;
 }
 ivLags.oninput=cambiarEspecificacion;
 covSelector.addEventListener("change",actualizarRezagosIV);
 actualizarRezagosIV();
 const ejecutar=button("Estimar MCO",ejecutarModelo);$("masivoMetodo").onchange=()=>{const method=$("masivoMetodo").value,iv=method==="iv";ejecutar.textContent="Estimar "+({iv:"2SLS",mco:"MCO",var:"VAR",ardl:"ARDL",fgls:"FGLS",arima:"ARIMA (preparar solicitud)",vecm:"VECM (preparar solicitud)"}[method]);$("masivoIvNota").hidden=!iv;const py=["arima","vecm"].includes(method);$("masivoDinamico").hidden=!["var","ardl","arima","vecm"].includes(method);$("masivoOrdenP").min=py?"0":"1";if(!py&&Number($("masivoOrdenP").value)<1)$("masivoOrdenP").value="1";$("masivoOrdenQLabel").hidden=!["ardl","arima"].includes(method);$("masivoPython").hidden=!py;$("masivoDLabel").hidden=method!=="arima";$("masivoRankLabel").hidden=method!=="vecm";covSelector.disabled=method==="var"||method==="fgls"||py;
 if(iv!==enIV){
  if(iv)previo=covSelector.value;else preferidaIV=covSelector.value;
  covSelector.querySelector('[value="clasico"]').disabled=iv;
  covSelector.value=iv?preferidaIV:previo;enIV=iv;
 }
 actualizarRezagosIV();invalidar();pintarModelo();};$("masivoMcoAcciones").append(ejecutar,button("Elegir otras series",()=>{location.hash="#observatorio";document.querySelector('#obsSub [data-v="cat"]')?.click();panel.open=true;q.focus();}),button("Limpiar",()=>{model.y=null;model.x=[];invalidar();pintarModelo();}));for(const id of ["masivoMcoSe","masivoMcoDesde","masivoMcoHasta","masivoOrdenP","masivoOrdenQ","masivoOrdenD","masivoRank"])$(id).onchange=cambiarEspecificacion;$("masivoMcoExploratorio").onchange=()=>{invalidar();actualizarRiesgo(false)};$("masivoMcoInferencia").onchange=invalidar;$("masivoPythonResultado").onchange=async e=>{const file=e.target.files?.[0],req=model.solicitud;e.target.value="";if(!file)return;try{if(!req||file.size>10000000)throw Error("Prepará primero la solicitud correspondiente.");const g=JSON.parse(await file.text());if(model.solicitud!==req)throw Error("Cambió la especificación.");if(g.version!==1||g.metodo!==req.metodo||JSON.stringify(g.solicitud)!==JSON.stringify(req)||!g.resultado||typeof g.motor!=="string")throw Error("Resultado incompatible con la solicitud actual.");if(req.riesgo_metodologico?.inferencia==="omitida"&&Object.keys(g.resultado).some(k=>/error|pvalue|stderr|interval/i.test(k)))throw Error("El resultado contiene inferencia no autorizada.");model.fit=g;out.replaceChildren();line(out,"Motor",g.motor);line(out,"Advertencia","Resultado importado localmente; procedencia no autenticada.");const pre=document.createElement("pre");pre.textContent=JSON.stringify(g.resultado,null,2);out.append(pre,button("Exportar resultado JSON",()=>descargarJSON(g,"resultado_"+req.metodo.toLowerCase()+".json")));msg.textContent="Resultado Python importado para la solicitud actual.";}catch(err){msg.textContent=err.message;}};pintarModelo();}
let universalSeq=0,universalPage=0,universalTimer;
const FRT={"R/P1D":"Diaria","R/P1M":"Mensual","R/P3M":"Trimestral","R/P6M":"Semestral","R/P1Y":"Anual"};
// v33 · una sola búsqueda: la fuente reemplaza al tipo técnico de cada resultado y las series que calcula la plataforma entran en la misma lista.
function fuenteUniversal(m){const k=m.clave_original;if(m.origen==="original"||m.origen==="historia")return A.fuenteDe?A.fuenteDe({raw:k,key:k,fuente:window.ECO_DATA?.[k]?.fuente}):"";if(m.origen==="eph")return "EPH · INDEC, cálculo de la plataforma";if(m.origen==="derivada")return "Mi serie guardada";return m.oficial?m.oficial+" ✓":(E.fuenteCorta(m.fuente)||"")+" · datos.gob.ar";}
function propiasUniversal(texto){const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(),terms=norm(texto).trim().split(/\s+/).filter(Boolean);if(!terms.length)return [];
 return Object.entries(A.SR?.S||{}).filter(([k,S])=>!window.ECO_DATA?.[k]&&!/^(eph_|fx_|xp_)/.test(k)&&!S.formula&&!S.masiva&&S.v?.some(Number.isFinite)&&terms.every(t=>norm([k,S.n,S.u].join(" ")).includes(t))).sort((a,b)=>(norm(b[1].n).startsWith(terms[0])?1:0)-(norm(a[1].n).startsWith(terms[0])?1:0));}
function filaPropia(host,k,S,state){const row=document.createElement("div");row.className="exbar";row.setAttribute("role","group");row.setAttribute("aria-label",S.n+" · propia:"+k);line(row,S.n,[A.fuenteDe?A.fuenteDe({key:k,derivada:true,dep:S.dep,fuente:S.src?.fuente}):"Cálculo de la plataforma",S.f==="T"?"Trimestral":"Mensual",S.u].filter(Boolean).join(" · "));
 for(const role of ["y","x"])row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{try{const s=await originalNativo(k);elegirModelo(role,s,state)}catch(e){state.textContent=e.message;}}));host.append(row);}
// Sin la búsqueda completa (copia local o falla de red) la lista sigue ofreciendo las series de la plataforma.
function filasLocales(host,state,texto){const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(),terms=norm(texto).trim().split(/\s+/).filter(Boolean);if(!terms.length)return 0;
 const items=Object.entries(window.ECO_CAT?.series||{}).filter(([k,c])=>window.ECO_DATA?.[k]?.v?.some(Number.isFinite)&&["M","T","A"].includes(c.f)&&terms.every(t=>norm([k,c.nombre,c.unidad,c.categoria,c.id,(c.etiquetas||[]).join(" ")].join(" ")).includes(t))).sort((a,b)=>(norm(b[1].nombre).startsWith(terms[0])?1:0)-(norm(a[1].nombre).startsWith(terms[0])?1:0));
 for(const [k,c] of items.slice(0,15)){const row=document.createElement("div");row.className="exbar";row.setAttribute("role","group");row.setAttribute("aria-label",c.nombre+" · original:"+k);line(row,c.nombre,[A.fuenteDe?A.fuenteDe({raw:k,key:k,fuente:window.ECO_DATA[k].fuente}):"",{M:"Mensual",T:"Trimestral",A:"Anual"}[c.f],c.unidad].filter(Boolean).join(" · "));
  for(const role of ["y","x"])row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{try{const z=await originalNativo(k);elegirModelo(role,z,state)}catch(e){state.textContent=e.message;}}));host.append(row);}
 const propias=propiasUniversal(texto);for(const [k,S] of propias.slice(0,15))filaPropia(host,k,S,state);return Math.min(15,items.length)+Math.min(15,propias.length);}
async function pintarUniversal(reset=false){if(reset)universalPage=0;const seq=++universalSeq,host=$("masivoUniversalResultados"),state=$("masivoUniversalEstado"),pag=$("masivoUniversalPag");if(!host)return;state.textContent="Buscando…";try{
 const origenSel=$("masivoOrigen").value,propias=["","propia"].includes(origenSel)&&!$("masivoUniversalF").value?propiasUniversal($("masivoUniversalQ").value):[];
 if(origenSel==="propia"){host.replaceChildren();pag.replaceChildren();state.textContent=propias.length?propias.length+" series calculadas por la plataforma"+(propias.length>15?"; se muestran 15":"")+".":"Escribí el nombre de una serie calculada por la plataforma (por ejemplo, inflación mensual o salario real).";for(const [k,S] of propias.slice(0,15))filaPropia(host,k,S,state);return;}
 const r=await api.buscarUniversal($("masivoUniversalQ").value,{agrupar:true,origen:origenSel,frecuencia:$("masivoUniversalF").value,offset:universalPage*15,limit:15});if(seq!==universalSeq)return;host.replaceChildren();pag.replaceChildren();state.textContent=(r.total+propias.length).toLocaleString("es-AR")+" resultados de "+(r.universo+(A.SR?Object.keys(A.SR.S).length:0)).toLocaleString("es-AR")+" series disponibles.";
 if(universalPage===0)for(const [k,S] of propias.slice(0,5))filaPropia(host,k,S,state);
 if(!r.total&&!propias.length){
   state.textContent=$("masivoOrigen").value==="derivada"&&r.origenes?.derivada===0?"Todavía no guardaste variables en este navegador.":"Sin coincidencias. Probá otra palabra o quitá los filtros.";
   pag.append(button("Restablecer búsqueda",()=>{for(const k of ["masivoUniversalQ","masivoOrigen","masivoUniversalF"])$(k).value="";$("masivoUniversalQ").focus();pintarUniversal(true)}));return;
 }
 for(const m of r.items){const row=document.createElement("div");row.className="exbar";row.setAttribute("role","group");row.setAttribute("aria-label",m.titulo+" · "+m.id);row.style.overflowWrap="anywhere";line(row,m.titulo,[fuenteUniversal(m),FRT[m.frecuencia]||m.frecuencia,m.unidad,m.fin?"último dato "+m.fin.slice(0,7):""].filter(Boolean).join(" · "));window.ECO_VIGENCIA?.aviso(row,m);for(const role of ["y","x"])row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{try{const s=await api.serieUniversal(m.id);elegirModelo(role,s,state)}catch(e){state.textContent=e.message;}}));row.append(button("Diagnóstico de serie",async()=>{try{const s=await api.serieUniversal(m.id);if(!row.isConnected)return;const prev=row.querySelector("details");if(prev)prev.remove();fichaUtilidad(s,row).open=true;}catch(e){state.textContent=e.message;}}));
 const alternativa=m.vigencia?.par?.fin>m.fin?m.vigencia.par.id:m.vigencia?.api?.nuevos&&!m.vigencia.ampliada?"api:"+m.id:null;
 if(alternativa)row.append(button(alternativa.startsWith("api:")?"Ver con los períodos más recientes":"Ver la otra versión",()=>{
  $("masivoOrigen").value=alternativa.startsWith("api:")?"api":"";
  $("masivoUniversalQ").value=alternativa.replace(/^api:/,"");pintarUniversal(true);
 }));
 host.append(row);}
 const prev=button("Anterior",()=>{universalPage--;pintarUniversal()});prev.disabled=universalPage===0;const next=button("Siguiente",()=>{universalPage++;pintarUniversal()});next.disabled=(universalPage+1)*15>=r.total;pag.append(prev,document.createTextNode(" "+(universalPage+1)+" / "+Math.max(1,Math.ceil(r.total/15))+" "),next);
 }catch(e){if(seq===universalSeq){host.replaceChildren();pag.replaceChildren();const n=filasLocales(host,state,$("masivoUniversalQ").value);state.textContent=n?n+" series de la plataforma para esta búsqueda.":e.message;}}}
$("masivoUniversalQ")?.addEventListener("input",()=>{clearTimeout(universalTimer);universalSeq++;universalTimer=setTimeout(()=>pintarUniversal(true),180)});
for(const id of ["masivoUniversalF","masivoOrigen"])$(id)?.addEventListener("change",()=>{clearTimeout(universalTimer);pintarUniversal(true)});
$("masivoUniversalPicker")?.addEventListener("keydown",e=>{
 const input=$("masivoUniversalQ"),list=$("masivoUniversalResultados");
 if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
 if(e.target!==input&&!list.contains(e.target))return;
 if(e.key==="Escape"&&e.target!==input){e.preventDefault();e.stopPropagation();input.focus();return}
 if(!["ArrowDown","ArrowUp"].includes(e.key)||e.target.closest("details")!==$("masivoUniversalPicker"))return;
 const rows=[...list.children],i=rows.indexOf(e.target.closest('[role="group"]'));
 const j=i<0?(e.key==="ArrowDown"?0:rows.length-1):i+(e.key==="ArrowDown"?1:-1);
 if(!rows.length)return;
 e.preventDefault();
 if(j<0){input.focus();return;}
 const target=rows[Math.min(j,rows.length-1)].querySelector("button");
 target?.focus();
});
$("masivoUniversalPicker")?.addEventListener("toggle",()=>{if($("masivoUniversalPicker").open)pintarUniversal(true)});
$("masivoOriginalQ")?.addEventListener("input",pintarOriginal);$("masivoOriginalPicker")?.addEventListener("toggle",()=>{if($("masivoOriginalPicker").open)pintarOriginal()});
const comparador=window.ECO_COMPARAR_UI?.montar({
 A,api,button,auxiliares,descargarJSON,
 hayModelo:()=>!!model.y||!!model.x.length,
 cargarModelo:({informe,columnas},{desde,hasta})=>{
  model.y={...columnas[0]};model.x=columnas.slice(1).map(c=>({...c}));
  $("masivoMcoDesde").value=desde;
  $("masivoMcoHasta").value=hasta;
  $("masivoMetodo").value="mco";$("masivoMetodo").onchange();
  msg.textContent="Comparación preparada · "+informe.comunes.length+" períodos en común. Revisá la especificación antes de estimar.";
  abrirModelo();requestAnimationFrame(()=>{card.scrollIntoView({block:"start"});$("masivoMetodo").focus({preventScroll:true});});
 }
});
if(comparador){
 const vista=button("Comparar las series del modelo",()=>{
  const vars=[model.y,...model.x].filter(Boolean);
  if(!vars.length){msg.textContent="Elegí al menos una serie para abrir la comparación.";return;}
  comparador.desdeModelo(vars,$("masivoMcoDesde").value,$("masivoMcoHasta").value);
 });
 vista.id="masivoCompararModelo";$("masivoMcoAcciones").append(vista);
}
if(host&&comparador)window.ECO_VARIABLES_UI?.montar({
 A,api,button,comparador,abrir(vars,op,muestra){
  comparador.desdeModelo(vars,op.desde||"",op.hasta||"",{abrir:false,muestra});
  model.y=vars[0];model.x=vars.slice(1);
  $("masivoMetodo").value="mco";$("masivoMetodo").onchange();
  $("masivoMcoSe").value=op.se;$("masivoMcoDesde").value=op.desde||"";$("masivoMcoHasta").value=op.hasta||"";
  $("masivoMcoExploratorio").checked=!!op.exploratorio;$("masivoMcoInferencia").checked=!!op.inferenciaConvencional;
  actualizarRiesgo(false);
  abrirModelo();
  if(!ejecutarModelo()) {
   msg.textContent="No se pudo reestimar el proyecto. "+msg.textContent;
   comparador.invalidarRestauracion(msg.textContent);
   throw Error(msg.textContent);
  }
  msg.textContent="Proyecto abierto. "+msg.textContent;
 }
});
window.ECO_VIGENCIA?.montar({api,button,comparador,descargarJSON});
// v32 · etapa 4: la serie entra al análisis con toda su historia; si empieza antes que la malla, la malla se extiende
function prepararCompleta(s){
 const fr=String(s.meta.frecuencia||""),f=fr==="R/P1M"?"M":fr==="R/P3M"?"T":null;
 if(f){const t=[...window.ECO_MALLA.aMalla(s.observaciones,f).keys()];if(t.length)window.ECO_MALLA.extender(A.SR,Math.min(...t)-(f==="T"?2:0));}
 return window.ECO_MASIVO_PUENTE.preparar(s,A.SR.idx);
}
A.masivo={buscar,detalle,api,abrir,modelo:model,originalNativo,preparar:prepararCompleta};
})();
