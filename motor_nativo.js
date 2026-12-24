/* Calendario nativo universal: conversiones explícitas, sin imputación implícita. */
(function(root){"use strict";
const estructura=root.ECO_ESTRUCTURA||(typeof module==="object"&&module.exports?require("./estructura_datos.js"):null);
// Etapa 4: transformaciones y agregación salen de nucleo_series.js, el mismo núcleo que usa la malla (core6.js).
const NU=root.ECO_NUCLEO||(typeof module==="object"&&module.exports?require("./nucleo_series.js"):null);
if(!NU)throw Error("Falta nucleo_series.js: se carga antes que motor_nativo.js");
const frec=x=>({"R/P1D":"D","R/P1M":"M","R/P3M":"T","R/P6M":"S","R/P1Y":"A"}[String(x).toUpperCase()]||null);
function fecha(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error("Fecha inválida");const d=new Date(s+"T00:00:00Z");if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error("Fecha inválida: "+s);return d;}
function prev(s,f,anual){
 const d=fecha(s),y=d.getUTCFullYear(),m=d.getUTCMonth(),day=d.getUTCDate();
 if(f==="D"){if(anual){d.setUTCFullYear(y-1);if(d.getUTCMonth()!==m||d.getUTCDate()!==day)return null;}else d.setUTCDate(day-1);return d.toISOString().slice(0,10);}
 if(!["M","T","S","A"].includes(f))throw Error("Frecuencia no compatible");
 const lag=anual?12:({M:1,T:3,S:6,A:12}[f]);
 d.setUTCDate(1);d.setUTCMonth(m-lag);return d.toISOString().slice(0,10);
}
function preparar(s){if(s?.meta?.estructura&&s.meta.estructura!=="serie_temporal"&&s.meta.estructura?.tipo!=="serie_temporal")throw Error("Se requieren series temporales, no microdatos ni paneles");const f=frec(s.meta.frecuencia);if(!f)throw Error("Frecuencia desconocida: "+s.meta.frecuencia);const seen=new Set();let prior="",fase=null;
 const obs=s.observaciones.map(([d,v])=>{const x=fecha(d),m=x.getUTCMonth();if(seen.has(d)||d<=prior)throw Error("Fechas duplicadas o desordenadas");if(f!=="D"){if(x.getUTCDate()!==1||(f==="T"&&m%3!==0))throw Error("Fecha no alineada al calendario de "+f);const phase=f==="S"?m%6:f==="A"?m:0;if(fase===null)fase=phase;else if(fase!==phase)throw Error("Fase de calendario variable en "+f);}if(v!==null&&!Number.isFinite(v))throw Error("Valor inválido");seen.add(d);prior=d;return [d,v]});
 return {f,obs,fase:fase??0};
}
function transformar(s,tr="niv"){
 if(s.meta.derivacion?.tipo==="dummy"&&tr!=="niv")throw Error("La dummy puntual debe mantenerse en niveles.");
 const {f,obs}=preparar(s),by=new Map(obs);
 const vals=obs.map(z=>z[1]),pos=new Map(obs.map(([d],i)=>[d,i]));
 const base=s.meta.base_comparacion?by.get(s.meta.base_comparacion):NU.baseIndice(vals);
 if(tr==="b100"&&s.meta.base_comparacion&&!(base>0))throw Error("Base común ausente o no positiva en "+s.meta.base_comparacion);
 if(!["niv","vp","vi","dif","dlog","log","b100"].includes(tr))throw Error("Transformación desconocida");
 const out=NU.transformar(vals,tr,(i,anual)=>{const p=prev(obs[i][0],f,anual);return p==null?-1:(pos.get(p)??-1);},{base});
 return obs.map(([d],i)=>[d,out[i]]);
}
function alinear(series,transformaciones=[]){if(!series.length)return {fechas:[],columnas:[]};const {f,fase}=preparar(series[0]);if(series.some(s=>preparar(s).f!==f))throw Error("Frecuencias distintas: declarar una agregación antes de combinar");if(series.some(s=>preparar(s).fase!==fase))throw Error("Fases de calendario distintas: no se alinean fechas de referencia diferentes.");const maps=series.map((s,i)=>new Map(transformar(s,transformaciones[i]||"niv")));const fechas=[...maps[0].keys()].filter(d=>maps.every(m=>m.get(d)!=null));return {f,fechas,columnas:maps.map(m=>fechas.map(d=>m.get(d)))};}
function malla(s,tr="niv"){
 const {f,obs}=preparar(s);if(!obs.length)return [];
 const values=new Map(transformar(s,tr)),end=obs.at(-1)[0],d=fecha(obs[0][0]),out=[];
 for(let k=0;k<200000;k++){
  const key=d.toISOString().slice(0,10);if(key>end)return out;out.push([key,values.get(key)??null]);
  if(f==="D")d.setUTCDate(d.getUTCDate()+1);else d.setUTCMonth(d.getUTCMonth()+({M:1,T:3,S:6,A:12}[f]));
 }
 throw Error("Historia excede límite de períodos para graficar");
}
function periodo(d,f){const x=fecha(d),m=x.getUTCFullYear()*12+x.getUTCMonth();return f==="D"?Math.floor(+x/86400000):Math.floor(m/({M:1,T:3,S:6,A:12}[f]));}
function capitalizarPorcentajes(valores){return NU.capitalizar(valores);}
/* Daily aggregation: only civil complete days or explicitly observed values.
   First/last buckets are accepted only if their civil days are fully covered; otherwise
   observed-only rules require surrounding observations to bracket the entire bucket. */
function agregarDiaria(s,dest,regla,obs,target){
 const step={M:1,T:3,S:6,A:12}[target];if(!step)throw Error("Destino diario incompatible");
 const observed=["media_observada","cierre_observado"].includes(regla),civil=["suma","media","cierre","compuesta_pct"].includes(regla);
 if(!observed&&!civil)throw Error("Diaria: elegí calendario civil completo o media/cierre de observaciones disponibles.");
 if(!obs.length)throw Error("Serie diaria vacía");
 const month=d=>{const x=fecha(d);return x.getUTCFullYear()*12+x.getUTCMonth()},label=t=>String(Math.floor(t/12)).padStart(4,"0")+"-"+String(t%12+1).padStart(2,"0")+"-01";
 const start=Math.floor(month(obs[0][0])/step)*step,end=Math.floor(month(obs.at(-1)[0])/step)*step,groups=new Map();
 for(const [d,v] of obs){const t=Math.floor(month(d)/step)*step;if(!groups.has(t))groups.set(t,[]);groups.get(t).push([d,v]);}
 const rows=[],origin=[],coverage=[];
 for(let t=start;t<=end;t+=step){
  const d=label(t),next=label(t+step),last=new Date(+fecha(next)-86400000).toISOString().slice(0,10),days=(+fecha(next)-+fecha(d))/86400000,g=groups.get(t)||[],valid=g.filter(x=>Number.isFinite(x[1]));
  const complete=g.length===days&&valid.length===days&&g[0]?.[0]===d&&g.at(-1)?.[0]===last;
  const bracketed=obs[0][0]<=d&&obs.at(-1)[0]>=last;
  let v=null;const vals=valid.map(x=>x[1]);if(complete||(observed&&bracketed&&valid.length===g.length&&valid.length>=(regla==="media_observada"?2:1))){
   v=NU.agregar(vals,{media_observada:"media",cierre_observado:"cierre"}[regla]||regla);
   if(!Number.isFinite(v))throw Error("Agregación diaria no finita");
  }
  rows.push([d,v]);origin.push([d,g.map(x=>x[0])]);coverage.push({periodo:d,dias_civiles:days,observaciones:valid.length,calendario_civil_completo:complete,ultima_observacion:valid.at(-1)?.[0]??null,periodo_acotado:bracketed});
 }
 const valid=rows.filter(x=>x[1]!==null),conversion={version:2,desde:s.meta.frecuencia,hasta:dest,regla,naturaleza:"agregado",observaciones_origen:obs.filter(x=>x[1]!==null).length,calendario:observed?"observaciones_disponibles":"civil_completo",cobertura_no_verificada:observed&&coverage.some((c,i)=>rows[i][1]!==null&&!c.calendario_civil_completo),politica_faltantes:"sin rellenar; períodos de borde no completos ni acotados se excluyen; nulos explícitos invalidan el grupo",supuesto:observed?"Media o último valor observado; no certifica cobertura hábil ni cierre exacto.":"Exige todos los días civiles del período.",vintage_origen:s.meta.vintage||null};
 return {meta:{...s.meta,frecuencia:dest,inicio:valid[0]?.[0]??null,fin:valid.at(-1)?.[0]??null,n:valid.length,calidad:null,conversion},observaciones:rows,periodos_origen:origin,cobertura_diaria:coverage};
}
// El concepto económico lo elige quien investiga. Sólo se filtra por calendario.
function reglas(origen,dest,meta){
 const f=frec(origen),target=frec(dest),step={D:0,M:1,T:3,S:6,A:12};
 if(!f||!target||target==="D"||f===target)return [];
 if(meta?.cuentas_nacionales)return meta.cuentas_nacionales.anualizado&&step[target]>step[f]?[["media","Media de los niveles anualizados"]]:[];
 if(step[f]>step[target])return [
  ["suave_media","Interpolación suave que conserva los promedios · niveles, índices y tasas"],
  ["suave_suma","Interpolación suave que conserva los totales · flujos"],
  ["reparto_uniforme","Reparto uniforme · flujo estimado"],
  ["nivel_constante","Nivel constante · estimado"],
  ["tasa_equivalente_pct","Tasa efectiva equivalente (%) · estimada"]
 ];
 const items=[["suma","Suma · flujos"],["media","Media simple · niveles"],["cierre","Cierre · stocks"],["compuesta_pct","Capitalización · variaciones periódicas (%)"]];
 if(f==="D")items.push(["media_observada","Media de días observados"],["cierre_observado","Último día observado"]);
 return items;
}
function convertir(s,dest,regla){
 if(s.meta.derivacion?.tipo==="dummy"&&dest!==s.meta.frecuencia)throw Error("Creá la dummy en el calendario de destino. No se convierte automáticamente.");
 const {f,obs,fase}=preparar(s),target=frec(dest),steps={M:1,T:3,S:6,A:12};
 if(!target)throw Error("Frecuencia destino desconocida");
 if(f===target)return s;if(s.meta.revision_frecuencia)throw Error("Definición económica de la frecuencia en revisión: no convertir esta serie.");
 if(s.meta.conversion)throw Error("Convertir desde la serie de origen, no desde una conversión anterior.");
 if(f==="D")return agregarDiaria(s,dest,regla,obs,target);
 if(!steps[f]||!steps[target])throw Error("No se desagrega a diaria sin calendario y metodología específicos.");
 if(fase!==0)throw Error("Calendario no civil: no convertir sin conocer el período económico de referencia.");
 const from=steps[f],to=steps[target],aggregate=to>from;
 if(Math.max(from,to)%Math.min(from,to)!==0)throw Error("Calendarios no anidados");
 const allowed=reglas(s.meta.frecuencia,dest,s.meta).map(([key])=>key);
 if(!allowed.includes(regla))throw Error("Seleccioná una regla económica compatible con la dirección de conversión.");
 const month=d=>{const x=fecha(d);return x.getUTCFullYear()*12+x.getUTCMonth()};
 const label=t=>String(Math.floor(t/12)).padStart(4,"0")+"-"+String(t%12+1).padStart(2,"0")+"-01";
 const by=new Map(obs.map(([d,v])=>[month(d),v])),rows=[],origin=[];
 if(obs.length){
  const first=month(obs[0][0]),last=month(obs.at(-1)[0]);
  if(aggregate){
   const start=Math.floor(first/to)*to,end=Math.floor(last/to)*to;
   for(let t=start;t<=end;t+=to){
    const slots=Array.from({length:to/from},(_,i)=>t+i*from),vals=slots.map(p=>by.get(p)??null);
    let v=null;
    v=NU.agregar(vals,regla);
    if(v!==null&&!Number.isFinite(v))throw Error("Resultado no finito");
    rows.push([label(t),v]);origin.push([label(t),slots.map(label)]);
   }
  }else{
   const n=from/to;
   if(regla==="suave_media"||regla==="suave_suma"){
    // v32: interpolación suave (Denton-Cholette aditiva con indicador constante): la trayectoria intraperíodo más pareja que
    // reproduce exactamente cada promedio (o total) de origen. Cada tramo sin huecos se resuelve aparte, en ventanas
    // solapadas de hasta 40 períodos de origen para no armar sistemas enormes.
    const kernel=typeof module==="object"&&module.exports?require("./denton.js"):root.ECO_DENTON;
    if(!kernel)throw Error("Motor de interpolación no disponible");
    const ts=[];for(let t=first;t<=last;t+=from)ts.push(t);
    const runs=[];let cur=[];for(const t of ts){const v=by.get(t);if(Number.isFinite(v))cur.push([t,v]);else{if(cur.length)runs.push(cur);cur=[];runs.push([[t,null]]);}}if(cur.length)runs.push(cur);
    for(const run of runs){
     if(run.length===1&&run[0][1]===null){for(let i=0;i<n;i++){rows.push([label(run[0][0]+i*to),null]);origin.push([label(run[0][0]+i*to),[label(run[0][0])]]);}continue;}
     const vals=run.map(x=>x[1]),out=new Array(vals.length*n);
     if(vals.length===1){for(let i=0;i<n;i++)out[i]=regla==="suave_suma"?vals[0]/n:vals[0];}
     else{const W=40,O=4;for(let a=0;a<vals.length;a+=W-2*O){const lo=Math.max(0,a-O),hi=Math.min(vals.length,a+W-O);
      const z=kernel.denton({benchmarks:vals.slice(lo,hi),indicator:Array((hi-lo)*n).fill(1),ratio:n,aggregation:regla==="suave_suma"?"sum":"mean",method:"cholette",mode:"additive",allowNegative:true});
      const from0=a===0?lo:a,to0=hi===vals.length?hi:Math.min(hi,a+W-2*O);for(let b=from0;b<to0;b++)for(let i=0;i<n;i++)out[b*n+i]=z.values[(b-lo)*n+i];if(hi===vals.length)break;}}
     run.forEach(([t],b)=>{for(let i=0;i<n;i++){rows.push([label(t+i*to),out[b*n+i]]);origin.push([label(t+i*to),[label(t)]]);}});
    }
   }else
   for(let t=first;t<=last;t+=from){
    const v=by.get(t)??null;
    let x=v;
    if(v!==null&&regla==="reparto_uniforme")x=v/n;
    if(v!==null&&regla==="tasa_equivalente_pct"){
     if(v< -100)throw Error("Variación inferior a -100%");
     x=v===-100?-100:100*Math.expm1(Math.log1p(v/100)/n);
     if(!Number.isFinite(x))throw Error("Tasa equivalente no finita");
    }
    for(let i=0;i<n;i++){
     rows.push([label(t+i*to),x]);origin.push([label(t+i*to),[label(t)]]);
    }
   }
  }
 }
 const valid=rows.filter(x=>x[1]!==null);
 const conversion={version:1,desde:s.meta.frecuencia,hasta:dest,regla,naturaleza:aggregate?"agregado":"estimado",observaciones_origen:obs.filter(x=>x[1]!==null).length,politica_faltantes:"estricta; sin rellenar ni extrapolar",supuesto:aggregate?"regla elegida por usuario":regla.startsWith("suave_")?"Interpolación suave (Denton-Cholette con indicador constante): conserva exactamente cada "+(regla==="suave_suma"?"total":"promedio")+" de origen; la trayectoria dentro del período es estimada.":regla==="tasa_equivalente_pct"?"Tasa efectiva constante por subperíodo. Capitalizarla reproduce la tasa de origen sin añadir información independiente.":"distribución intraperíodo supuesta; no observaciones independientes",vintage_origen:s.meta.vintage||null};
 return {meta:{...s.meta,frecuencia:dest,inicio:valid[0]?.[0]??null,fin:valid.at(-1)?.[0]??null,n:valid.length,calidad:null,conversion},observaciones:rows,periodos_origen:origin};
}
// v32: nota breve para el investigador cada vez que una serie se muestra en otra frecuencia.
function notaConversion(c){
 if(!c)return "";
 const N={"R/P1D":"diaria","R/P1M":"mensual","R/P3M":"trimestral","R/P6M":"semestral","R/P1Y":"anual"},R={suma:"suma de los subperíodos",media:"promedio de los subperíodos",cierre:"último subperíodo",compuesta_pct:"capitalización de las variaciones",media_observada:"promedio de los días observados",cierre_observado:"último día observado",suave_media:"interpolación suave que conserva los promedios",suave_suma:"interpolación suave que conserva los totales",reparto_uniforme:"reparto en partes iguales",nivel_constante:"repetición del nivel",tasa_equivalente_pct:"tasa equivalente"};
 const base="Frecuencia convertida de "+(N[c.desde]||c.desde)+" a "+(N[c.hasta]||c.hasta)+" ("+(R[c.regla]||String(c.regla).replaceAll("_"," "))+").";
 return base+(c.naturaleza==="estimado"?" Los valores en la nueva frecuencia son estimados, no observados: no agregan información y pueden sesgar regresiones.":" Agregación exacta de datos observados.");
}
function desagregar(s,dest,aux,op={}){
 if(s.meta.cuentas_nacionales)throw Error("Las series de cuentas nacionales se conservan en su frecuencia oficial.");
 if(s.meta.derivacion?.tipo==="dummy")throw Error("Una dummy puntual no se desagrega.");
 const {f,obs,fase}=preparar(s),auxs=Array.isArray(aux)?aux:[aux],chow=op.method==="chow_lin",target=frec(dest),steps={M:1,T:3,S:6,A:12};
 if(!auxs.length||auxs.length>(chow?5:1)||new Set(auxs.map(x=>x.meta.id)).size!==auxs.length)throw Error("Cantidad de auxiliares inválida o repetidos");
 if(s.meta.revision_frecuencia||auxs.some(a=>a.meta.revision_frecuencia))throw Error("Frecuencia de origen o auxiliar en revisión.");const aa=auxs.map(preparar);if(fase!==0||aa.some(a=>a.fase!==0))throw Error("Desagregación: calendario no civil sin período económico de referencia.");
 if(s.meta.conversion||auxs.some(x=>x.meta.conversion)||!steps[f]||!steps[target]||steps[f]<=steps[target]||aa.some(x=>x.f!==target))throw Error("Usar series de origen y un indicador auxiliar en la frecuencia destino");
 if(!obs.length||obs.some(x=>!Number.isFinite(x[1])))throw Error("La serie oficial debe ser completa");
 if(auxs.some(x=>s.meta.id===x.meta.id))throw Error("El indicador debe ser una serie distinta");
 const ratio=steps[f]/steps[target], dates=[], origins=[], maps=aa.map(a=>new Map(a.obs));
 const d=fecha(obs[0][0]);
 for(const [key] of obs){
  if(d.toISOString().slice(0,10)!==key)throw Error("Calendario oficial discontinuo");
  for(let j=0;j<ratio;j++){const k=d.toISOString().slice(0,10);dates.push(k);origins.push([k,[key]]);d.setUTCMonth(d.getUTCMonth()+steps[target]);}
 }
 const kernel=typeof module==="object"&&module.exports?(chow?require("./chow_lin.js"):require("./denton.js")):(chow?root.ECO_CHOW_LIN:root.ECO_DENTON);
 if(!kernel)throw Error("Motor de desagregación no disponible");
 const common={benchmarks:obs.map(x=>x[1]),ratio,aggregation:op.aggregation,allowNegative:op.allowNegative===true};
 const indicators=maps.map(by=>dates.map(k=>by.get(k)));
 const z=chow?kernel.chowLin({...common,indicators,rho:op.rho??null}):kernel.denton({...common,indicator:indicators[0],method:op.method,mode:op.mode});
 const refs=auxs.map(a=>({id:a.meta.id,vintage:a.meta.vintage||null,frecuencia:a.meta.frecuencia}));
 const conversion={version:2,desde:s.meta.frecuencia,hasta:dest,regla:chow?"chow_lin_"+z.aggregation:z.method+"_"+z.mode+"_"+z.aggregation,naturaleza:"estimado",observaciones_origen:obs.length,vintage_origen:s.meta.vintage||null,indicador:refs[0],indicadores:refs,politica_faltantes:"estricta; sin extrapolación",error_restriccion:z.maxError,supuesto:z.warning,...(chow?{ajuste:{rho:z.rho,modo_rho:z.rhoMode,limite_rho:z.rhoBoundary,beta:z.beta}}:{})};
 return {meta:{...s.meta,frecuencia:dest,inicio:dates[0],fin:dates.at(-1),n:dates.length,calidad:null,conversion},observaciones:dates.map((k,i)=>[k,z.values[i]]),periodos_origen:origins};
}
function desdeOriginal(key,raw,catalogo,meta,vintage){
 if(!raw||!catalogo||!["M","T","A"].includes(raw.f)||raw.f!==catalogo.f||!Array.isArray(raw.v)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(raw.start))throw Error("Serie original no disponible en calendario nativo");
 if(!catalogo.unidad)throw Error("Unidad original no declarada");
 const [y,m]=raw.start.split("-").map(Number),step=({M:1,T:3,A:12})[raw.f],t0=y*12+Math.floor((m-1)/step)*step;
 function referencia(d){
  if(!/^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.test(d))throw Error("Período parcial inválido");
  return +d.slice(0,4)*12+Math.floor((+d.slice(5,7)-1)/step)*step;
 }
 // Una marca en cualquiera de las tres fuentes excluye el período.
 const parciales=new Set([meta?.parcial?.periodo,catalogo.parcial?.periodo,raw.pp].filter(Boolean).map(referencia));
 const imputados=new Set(Object.keys(meta?.imputados||{}).map(referencia));
 const observations=[];
 raw.v.forEach((v,i)=>{
  const t=t0+i*step,d=String(Math.floor(t/12)).padStart(4,"0")+"-"+String(t%12+1).padStart(2,"0")+"-01";
  if(v!==null&&!Number.isFinite(v))throw Error("Dato original inválido");
  if(!parciales.has(t))observations.push([d,imputados.has(t)?null:v]);
 });
 const valid=observations.filter(x=>x[1]!==null);if(!valid.length)throw Error("Serie original sin observaciones completas");
 return {meta:{id:"original:"+key,clave_original:key,titulo:catalogo.nombre||raw.nombre||key,unidad:catalogo.unidad,frecuencia:({M:"R/P1M",T:"R/P3M",A:"R/P1Y"})[raw.f],inicio:valid[0][0],fin:valid.at(-1)[0],n:valid.length,vintage:vintage||null,fuente:raw.fuente||catalogo.fuente,identidad_fuente:raw.id||null,original:true,
  ...(catalogo.cuentas_nacionales?{cuentas_nacionales:catalogo.cuentas_nacionales,descripcion:catalogo.descripcion}:{})},observaciones:observations,procedencia:observations.map(([d])=>{const period=d.slice(0,7),cmp=period.slice(0,5)+String(Number(period.slice(5))+step-1).padStart(2,"0");const src=(meta?.origen||[]).find(x=>cmp>=x.desde&&cmp<=x.hasta);return [d,src?.fuente||"original:"+key]})};
}
/* Contrato común: cada columna declara fuente, transformación, rol y rezago calendario. */
function requiereAdvertencia(s){
 return s.meta.conversion?.naturaleza==="estimado"||s.meta.conversion?.cobertura_no_verificada===true||!!s.meta.revision_frecuencia;
}
function muestra(columnas,op={}){
 if(!Array.isArray(columnas)||!columnas.length||columnas.length>40)throw Error("Especificación de columnas inválida");
 const {f,fase}=preparar(columnas[0].serie);
 if(op.desde)fecha(op.desde);if(op.hasta)fecha(op.hasta);if(op.desde&&op.hasta&&op.desde>op.hasta)throw Error("Intervalo invertido");
 const roles=new Set(),spec=columnas.map((c,i)=>{
  const s=c.serie,lag=c.rezago??0,rol=c.rol||"V"+i,tr=c.transformacion||"niv";
  const calendario=preparar(s);if(calendario.f!==f)throw Error("Frecuencias distintas: declarar conversión antes de combinar");if(calendario.fase!==fase)throw Error("Fases de calendario distintas: no se alinean fechas de referencia diferentes.");
  if(!Number.isInteger(lag)||lag<0||lag>120)throw Error("Rezago calendario inválido");
  if(roles.has(rol))throw Error("Rol duplicado");roles.add(rol);
  return {s,lag,rol,tr,by:new Map(transformar(s,tr).map(([d,v])=>[periodo(d,f),v]))};
 });
 const incierta=c=>requiereAdvertencia(c.s);
 const estimadas=spec.some(incierta),diarias=spec.some(c=>c.s.meta.conversion?.cobertura_no_verificada===true);
 if(estimadas&&op.exploratorio!==true)throw Error("Datos desagregados estimados, agregaciones de cobertura no verificada o frecuencia declarada discrepante: aceptá expresamente la advertencia metodológica antes de estimar.");
 const inferenciaCondicional=estimadas&&op.inferenciaConvencional===true;
 const vinculos=spec.flatMap(c=>(c.s.meta.conversion?.indicadores||[]).filter(a=>spec.some(o=>o.s.meta.id===a.id)).map(a=>a.id));
 const advertencia="La desagregación no crea información independiente. Puede inducir autocorrelación, relaciones mecánicas, sesgo e inferencia inválida. HC1 y HAC no garantizan corregir estos problemas."+(diarias?" La agregación diaria de valores disponibles no certifica cobertura hábil ni cierre exacto; puede sesgar las comparaciones.":"")+(spec.some(c=>c.s.meta.revision_frecuencia)?" Frecuencia observada distinta de la declarada; definición económica pendiente de corroboración.":"")+(vinculos.length?" La especificación también incluye un auxiliar usado en la desagregación ("+[...new Set(vinculos)].join(", ")+"). Puede haber una relación mecánica.":"");
 const candidates=spec[0].s.observaciones.map(([d])=>d).filter(d=>(!op.desde||d>=op.desde)&&(!op.hasta||d<=op.hasta));
 const dates=[],time=[],rows=[];
 for(const d of candidates){const t=periodo(d,f),row=spec.map(c=>c.by.get(t-c.lag));if(row.every(Number.isFinite)){dates.push(d);time.push(t);rows.push(row);}}
 if(op.continua===true&&time.some((t,i)=>i>0&&t!==time[i-1]+1))throw Error("La muestra contiene huecos calendario; elegir un tramo continuo.");
 const variables=spec.map(c=>({rol:c.rol,id:c.s.meta.id,vintage:c.s.meta.vintage||null,armonizacion:c.s.meta.armonizacion||null,conversion:c.s.meta.conversion||null,revision_frecuencia:c.s.meta.revision_frecuencia||null,correccion_frecuencia:c.s.meta.correccion_frecuencia||null,derivacion:c.s.meta.derivacion||null,deflactacion:c.s.meta.deflactacion||null,transformacion:c.tr,...(c.tr==="b100"&&c.s.meta.base_comparacion?{base_comparacion:c.s.meta.base_comparacion}:{}),rezago:c.lag}));
 // Fechas de origen que corresponden a las filas completas de cada columna.
 // No se interpretan como grados de libertad ni como tamaño efectivo.
 function contarOrigen(c){
  if(c.s.meta.conversion?.naturaleza!=="estimado"||!c.s.periodos_origen)return null;
  const efectivos=new Set(time.map(t=>t-c.lag)),referencias=new Set();
  for(const [d,keys] of c.s.periodos_origen){
   if(efectivos.has(periodo(d,f)))for(const key of keys)referencias.add(key);
  }
  return referencias.size;
 }
 const riesgo=estimadas?{version:1,aceptacion_explicita:true,inferencia:inferenciaCondicional?"convencional_condicional_no_validada":"omitida",advertencia,filas_ajuste:dates.length,variables:spec.flatMap(c=>incierta(c)?[{rol:c.rol,id:c.s.meta.id,titulo:c.s.meta.titulo||c.s.meta.id,frecuencia_origen:c.s.meta.conversion?.desde||c.s.meta.frecuencia_declarada,frecuencia_ajuste:c.s.meta.frecuencia,regla:c.s.meta.conversion?.regla||"frecuencia_declarada_discrepante",periodos_origen_en_muestra:contarOrigen(c),observaciones_origen_disponibles:c.s.meta.conversion?.observaciones_origen??c.s.meta.n}]:[])}:null;
 return {contrato:"ecoarg-muestra-temporal-v1",estructura:estructura.temporal(dates,f),frecuencia:f,fechas:dates,time,filas:rows,columnas:spec.map((_,i)=>rows.map(r=>r[i])),variables,diagnostico:{candidatas:candidates.length,completas:dates.length,descartadas:candidates.length-dates.length,huecos:time.slice(1).reduce((n,t,i)=>n+t-time[i]-1,0),politica:"casos completos; rezagos por calendario; sin imputación"},exploratorio:estimadas,riesgo_metodologico:riesgo};
}
function estimar(E,series,transformaciones=[],op={}){
 if(series.length<2||series.length>7)throw Error("Elegir una dependiente y entre 1 y 6 regresores");
 const m=muestra(series.map((serie,i)=>({serie,rol:i===0?"Y":"X"+i,transformacion:transformaciones[i]})),op);
 estructura.validar(m.estructura,"MCO");
 const y=m.columnas[0],X=m.filas.map(r=>[1,...r.slice(1)]);
 if(y.length<series.length+5)throw Error("Muy pocas observaciones completas");
 for(let j=1;j<m.columnas.length;j++){
  const x=m.columnas[j];
  if(new Set(x).size===1)throw Error("X"+j+" es constante en la muestra efectiva. Ampliá el intervalo o quitá la columna.");
  for(let k=1;k<j;k++)if(x.every((v,i)=>v===m.columnas[k][i]))throw Error("Columna duplicada en la muestra efectiva. Quitá X"+j+" o X"+k+".");
 }
 const se=op.se||"hac";if(!["clasico","hc1","hac"].includes(se))throw Error("Tipo de error estándar no admitido");
 const fit=E.ols(y,X,{se,time:m.time});if(!fit)throw Error(E.olsErr||"No se pudo estimar");
 const risk=m.riesgo_metodologico,conditional=risk?.inferencia==="convencional_condicional_no_validada";
 const warn=risk?[...(fit.warn||[]),risk.advertencia,conditional?"Inferencia convencional condicional: validez no establecida.":"Errores estándar, t y p omitidos por defecto."]:null;
 const resultado=!risk?fit:conditional?{...fit,warn}:{b:fit.b,r2:fit.r2,warn};
 return {frecuencia:m.frecuencia,fechas:m.fechas,variables:m.variables,contrato_muestra:m.contrato,estructura:m.estructura,diagnostico_muestra:m.diagnostico,resultado,exploratorio:m.exploratorio,riesgo_metodologico:risk,interpretacion:risk?(conditional?"Ajuste de datos construidos con inferencia convencional condicional no validada.":"Ajuste exploratorio de datos construidos; sin inferencia convencional."):"Asociación estadística; no identifica causalidad."};
}
// H0 por ecuación de primera etapa. Normalizar la covarianza impide que la unidad
// elegida para un instrumento determine si se puede invertir la matriz.
function waldExclusionIV(E,full,desde,tipo){
 const fail={estado:"no_estimable"};
 if(!full.V||!E.wald)return fail;
 const sd=full.se.slice(desde);
 if(!sd.every(v=>Number.isFinite(v)&&v>0))return fail;
 const b=full.b.slice(desde).map((v,i)=>v/sd[i]);
 const V=full.V.slice(desde).map((row,i)=>row.slice(desde).map((v,j)=>v/sd[i]/sd[j]));
 if(!V.every(r=>r.every(Number.isFinite)))return fail;
 const w=E.wald({b,V},b.map((_,i)=>i));
 return w&&Number.isFinite(w.W)&&w.W>=0&&Number.isFinite(w.p)&&w.p>=0&&w.p<=1
  ?{estado:"calculado",covarianza:tipo,chi2:w.W,gl:w.df,p:w.p}:fail;
}
function estimarIV(E,spec,op={}){
 const ex=spec.exogenas||[],en=spec.endogenas||[],ins=spec.instrumentos||[];
 if(!spec.y||en.length<1||ins.length<en.length||ex.length+en.length>6||ins.length>12)throw Error("Especificación IV no identificada o fuera de límites");
 const arr=[spec.y,...ex,...en,...ins],key=c=>JSON.stringify([c.serie.meta.id,c.transformacion||"niv",c.rezago??0]);
 if(new Set(arr.map(key)).size!==arr.length)throw Error("Variables repetidas en la especificación IV");
 const roles=["Y",...ex.map((_,i)=>"EX"+(i+1)),...en.map((_,i)=>"EN"+(i+1)),...ins.map((_,i)=>"Z"+(i+1))];
 const m=muestra(arr.map((c,i)=>({...c,rol:roles[i]})),op),n=m.filas.length,k=1+ex.length+en.length,l=1+ex.length+ins.length;
 estructura.validar(m.estructura,"2SLS");
 if(n<Math.max(k,l)+5)throw Error("Muy pocas observaciones completas para 2SLS");
 const y=m.columnas[0],X=m.filas.map(r=>[1,...r.slice(1,k)]),Z=m.filas.map(r=>[1,...r.slice(1,1+ex.length),...r.slice(k)]);
 const cov={se:op.se??"hc1",time:m.time,lags:op.lags};
 const fit=E.tsls(y,X,Z,null,cov);if(!fit||!Array.isArray(fit.b)||fit.b.length!==k||!fit.b.every(Number.isFinite))throw Error(E.olsErr||"2SLS no identificado o numéricamente inválido");
 const risk=m.riesgo_metodologico,conditional=risk?.inferencia==="convencional_condicional_no_validada";
 const result={b:fit.b};
 if(!risk||conditional){
  for(const key of ["se","t","p","V","df","covarianza","warn"])result[key]=fit[key];
  if(cov.se==="hac"&&m.diagnostico.huecos)result.warn.push("Faltan "+m.diagnostico.huecos+" períodos. HAC usa la distancia de calendario entre observaciones completas.");
 }
 if(!risk){
  const R=Z.map(r=>r.slice(0,1+ex.length)),ss=v=>v.reduce((a,x)=>a+x*x,0);
  result.primera_etapa=en.map((_,j)=>{
   const v=m.columnas[1+ex.length+j],restricted=E.ols(v,R),full=E.ols(v,Z,cov);
   if(!restricted||!full)return {estado:"no_estimable"};
   const sr=ss(restricted.resid),su=ss(full.resid),gain=Math.max(0,sr-su);
   const regular=sr>0&&su>sr*(Number.EPSILON*n)**2;
   return {estado:regular?"calculado":"degenerado",r2_parcial:sr>0?gain/sr:null,F_clasico:regular?gain/ins.length/(su/(n-l)):null,gl1:ins.length,gl2:n-l,
    wald_exclusion:regular?waldExclusionIV(E,full,1+ex.length,cov.se):{estado:"no_estimable"}};
  });
  result.nota_primera_etapa="Cada ecuación contrasta si todos los coeficientes de los instrumentos excluidos son cero. El F clásico supone errores homocedásticos e independientes. El Wald usa la covarianza elegida y una referencia χ² asintótica. Estos contrastes no certifican identificación ni descartan instrumentos débiles.";
 }
 const alcance=risk&&!conditional?"Se omite la inferencia.":cov.se==="hac"?"HAC ajusta por heterocedasticidad y dependencia temporal bajo supuestos de dependencia débil.":"HC1 no corrige autocorrelación temporal.";
 return {metodo:"2SLS",frecuencia:m.frecuencia,fechas:m.fechas,variables:m.variables,contrato_muestra:m.contrato,estructura:m.estructura,diagnostico_muestra:m.diagnostico,resultado:result,exploratorio:m.exploratorio,riesgo_metodologico:risk,interpretacion:alcance+" La interpretación causal requiere instrumentos relevantes y exógenos que cumplan la restricción de exclusión."};
}
// IRF[h] es la respuesta al cabo de h períodos, incluido el impacto h=0.
// FEVD[H-1] usa las respuestas 0,...,H-1 para un error de predicción a H pasos.
function impulsosVAR(E,fit,variables,spec){
 const {K,p,Sig,B,n}=fit,{horizonte:H,orden}=spec;
 if(!Number.isInteger(H)||H<1||H>120)throw Error("VAR: elegí un horizonte entero de 1 a 120 períodos.");
 if(!Array.isArray(orden)||orden.length!==K||new Set(orden).size!==K||
    Array.from(orden).some(i=>!Number.isInteger(i)||i<0||i>=K))throw Error("VAR: el orden recursivo debe incluir cada variable una sola vez.");
 const info={
  identificacion:"Cholesky recursiva",orden:orden.slice(),horizonte:H,
  variables:orden.map(i=>variables[i].rol),gl:n-1-K*p,
  ejes:"[horizonte][respuesta][impulso] en orden recursivo. IRF desde 0, FEVD desde 1 en proporciones.",
  alcance:"Respuestas puntuales a una innovación ortogonal de un desvío estándar, en la escala transformada. El orden impone restricciones contemporáneas. Sin bandas ni interpretación causal automática."
 };
 const omitir=motivo=>({...info,estado:"omitida",motivo});
 if(!fit.stable||!Number.isFinite(fit.rho)||fit.rho>=.999)return omitir("El VAR no cumple el margen de estabilidad del motor (radio espectral menor que 0,999).");
 if(info.gl<K)return omitir("Grados de libertad insuficientes para identificar todas las innovaciones.");
 // Resolver en unidades de desvío residual evita que la cota absoluta del
 // Cholesky histórico altere un resultado al pasar de pesos a millones de pesos.
 const sd=orden.map(i=>Math.sqrt(Sig[i][i]));
 if(sd.some((x,i)=>!Number.isFinite(x)||x<=Number.EPSILON*n*Math.sqrt(fit.ys.reduce((s,y)=>s+y[orden[i]]**2,0)/n)))
  return omitir("Hay una ecuación sin variación residual identificable.");
 const cov=orden.map(a=>orden.map(b=>Sig[a][b]));
 const corr=cov.map((row,i)=>row.map((v,j)=>v/sd[i]/sd[j]));
 const coefs=orden.map((a,i)=>[0,...Array.from({length:p*K},(_,t)=>{
  const j=t%K;
  return B[a][1+(t-j)+orden[j]]*sd[j]/sd[i];
 })]);
 const z=E.irf({B:coefs,K,p,Sig:corr},H),L=z[0];
 // Rechazar matrices singulares (incluido cualquier pivote truncado por core).
 for(let i=0;i<K;i++){
  if(!(L[i][i]>1e-6))return omitir("Covarianza residual singular o casi singular. Revisá variables redundantes.");
  for(let j=0;j<=i;j++){
   const v=L[i].reduce((s,x,k)=>s+x*L[j][k],0);
   if(!Number.isFinite(v)||Math.abs(v-corr[i][j])>1e-10)return omitir("La factorización no reproduce la covarianza residual.");
  }
 }
 const irf=z.map(M=>M.map((row,i)=>row.map(x=>x*sd[i])));
 if(!irf.every(M=>M.every(row=>row.every(Number.isFinite))))return omitir("Respuestas no finitas. Revisá escalas y estabilidad.");
 const accum=Array.from({length:K},()=>Array(K).fill(0)),fevd=[];
 for(let h=0;h<H;h++){
  const shares=[];
  for(let i=0;i<K;i++){
   for(let j=0;j<K;j++)accum[i][j]+=z[h][i][j]**2;
   const total=accum[i].reduce((s,v)=>s+v,0);
   if(!(total>0&&Number.isFinite(total)))return omitir("Varianza de pronóstico inválida.");
   shares.push(accum[i].map(v=>v/total));
  }
  fevd.push(shares);
 }
 return {...info,estado:"calculada",covarianza_residual:cov,irf,fevd};
}
function estimarVAR(E,series,tr=[],op={}){
 const p=Number(op.p??1),K=series.length;
 if(K<2||K>6||!Number.isInteger(p)||p<1||p>12)throw Error("VAR: elegir 2 a 6 series y 1 a 12 rezagos");
 const m=muestra(series.map((serie,i)=>({serie,rol:"V"+(i+1),transformacion:tr[i]})),{...op,continua:true});
 estructura.validar(m.estructura,"VAR");
 if(m.filas.length-p<=1+K*p+4)throw Error("Muy pocas observaciones para el orden VAR");
 if(m.columnas.some(v=>new Set(v.slice(0,-p)).size<2||new Set(v.slice(p)).size<2))throw Error("VAR: al menos una variable es constante en la ventana continua efectiva de rezagos o respuestas.");const fit=E.varFit(m.filas,p);if(!fit||!fit.B?.every(row=>row.every(Number.isFinite)))throw Error(E.olsErr||"VAR no estimable");
 const risk=m.riesgo_metodologico;if(risk){risk.filas_ajuste=fit.n; risk.inferencia="omitida";}
 const resultado={B:fit.B,p,K,n:fit.n,rho:fit.rho,stable:fit.stable,estado:fit.estado,cond:fit.cond};
 if(op.impulsos!==undefined)resultado.dinamica=impulsosVAR(E,fit,m.variables,op.impulsos);
 return {metodo:"VAR",frecuencia:m.frecuencia,fechas:m.fechas.slice(p),variables:m.variables,contrato_muestra:m.contrato,estructura:m.estructura,diagnostico_muestra:m.diagnostico,resultado,exploratorio:m.exploratorio,riesgo_metodologico:risk,interpretacion:"VAR reducido. Comprobá estacionariedad, estabilidad y orden de rezagos. La identificación recursiva depende de los supuestos elegidos."};
}
// Schur para z^p − φ₁z^(p−1) − ... − φₚ. Escalar z por el radio
// admisible exige que TODAS las raíces estén dentro del disco elegido.
function largoPlazoARDL(fit,variables,p,q){
 const radio=0.999,phi=fit.b.slice(1,p+1),sum=a=>a.reduce((s,x)=>s+x,0);
 const den=1-sum(phi),tol=1e-6*(1+sum(phi.map(Math.abs)));
 const info={criterio:"Schur",radio_limite:radio,denominador:den,tolerancia:tol,
  escala_y:variables[0].transformacion,inferencia:"omitida"};
 const omitir=motivo=>({...info,estado:"omitido",motivo});
 if(!Number.isFinite(den)||!Number.isFinite(tol)||den<=tol)
  return omitir("El denominador de largo plazo es negativo, nulo o demasiado pequeño.");
 if(fit.cond>1e10)return omitir("La matriz de regresores está mal condicionada.");
 let ar=phi.map((v,i)=>v/radio**(i+1));
 while(ar.length){
  const k=ar.pop();
  if(!Number.isFinite(k)||Math.abs(k)>=1-1e-10)
   return omitir("No se pudo verificar la estabilidad de todos los rezagos de Y con radio menor que 0,999.");
  ar=ar.map((v,i)=>(v+k*ar[ar.length-1-i])/(1-k*k));
 }
 const multiplicadores=[];
 for(let j=p+1;j<variables.length;j+=q+1){
  const v=variables[j],numerador=sum(fit.b.slice(j,j+q+1)),valor=numerador/den;
  if(!Number.isFinite(valor))return omitir("El cociente de largo plazo no es finito.");
  multiplicadores.push({rol:v.rol.split(".")[0],id:v.id,escala_x:v.transformacion,numerador,valor});
 }
 return {...info,estado:"calculado",multiplicadores,
  formula:"Suma de coeficientes contemporáneo y rezagados de cada X dividida por uno menos la suma de coeficientes autorregresivos.",
  alcance:"Cambio puntual de equilibrio de Y ante un aumento permanente de una unidad de X, en la escala transformada y con los demás regresores fijos. Sin inferencia de largo plazo, prueba de límites ni identificación causal."};
}
function estimarARDL(E,series,tr=[],op={}){
 const p=Number(op.p??1),q=Number(op.q??1);
 if(series.length<2||series.length>7||!Number.isInteger(p)||p<1||p>12||!Number.isInteger(q)||q<0||q>12)throw Error("ARDL: orden inválido");
 const specs=[{serie:series[0],rol:"Y",transformacion:tr[0]}];
 for(let l=1;l<=p;l++)specs.push({serie:series[0],rol:"Y.L"+l,transformacion:tr[0],rezago:l});
 for(let j=1;j<series.length;j++)for(let l=0;l<=q;l++)specs.push({serie:series[j],rol:"X"+j+".L"+l,transformacion:tr[j],rezago:l});
 const m=muestra(specs,op);estructura.validar(m.estructura,"ARDL");if(m.filas.length<specs.length+5)throw Error("Muy pocas observaciones para ARDL");
 const se=op.se||"hac";if(!["clasico","hc1","hac"].includes(se))throw Error("Covarianza no admitida");
 if(new Set(m.columnas[0]).size<2)throw Error("ARDL: la dependiente es constante después de alinear los rezagos.");const fit=E.ols(m.columnas[0],m.filas.map(r=>[1,...r.slice(1)]),{se,time:m.time});if(!fit||!fit.b.every(Number.isFinite)||!Number.isFinite(fit.r2))throw Error(E.olsErr||"ARDL no estimable: resultado no finito");
 const risk=m.riesgo_metodologico,conditional=risk?.inferencia==="convencional_condicional_no_validada";
 const resultado=risk&&!conditional?{b:fit.b,r2:fit.r2}:{...fit};
 resultado.largo_plazo=largoPlazoARDL(fit,m.variables,p,q);
 return {metodo:"ARDL",frecuencia:m.frecuencia,fechas:m.fechas,variables:m.variables,contrato_muestra:m.contrato,estructura:m.estructura,diagnostico_muestra:m.diagnostico,resultado,orden:{p,q},exploratorio:m.exploratorio,riesgo_metodologico:risk,interpretacion:"ARDL en la escala elegida. La estabilidad de los rezagos de Y no demuestra cointegración ni exogeneidad."};
}
function estimarFGLS(E,series,tr=[],op={}){
 if(series.length<2||series.length>7)throw Error("FGLS: elegir Y y 1 a 6 regresores");
 const m=muestra(series.map((serie,i)=>({serie,rol:i===0?"Y":"X"+i,transformacion:tr[i]})),op);
 estructura.validar(m.estructura,"FGLS");
 if(m.filas.length<series.length+5)throw Error("Muy pocas observaciones completas para FGLS");
 const fit=E.fgls(m.columnas[0],m.filas.map(r=>[1,...r.slice(1)]));
 if(!fit||!fit.b?.every(Number.isFinite))throw Error(E.olsErr||"FGLS no estimable");
 const risk=m.riesgo_metodologico,conditional=risk?.inferencia==="convencional_condicional_no_validada";
 return {metodo:"FGLS",frecuencia:m.frecuencia,fechas:m.fechas,variables:m.variables,contrato_muestra:m.contrato,estructura:m.estructura,diagnostico_muestra:m.diagnostico,resultado:risk&&!conditional?{b:fit.b,r2:fit.r2}:fit,exploratorio:m.exploratorio,riesgo_metodologico:risk,interpretacion:"FGLS factible para heterocedasticidad log-lineal, con HC1 ponderada; no corrige autocorrelación ni endogeneidad."};
}
function solicitudPython(metodo,series,tr=[],op={}){
 if(!["ARIMA","VECM"].includes(metodo))throw Error("Método Python no admitido");
 if(metodo==="ARIMA"?series.length!==1:series.length<2||series.length>6)throw Error("Cantidad de series incompatible con el método");
 const m=muestra(series.map((serie,i)=>({serie,rol:"V"+(i+1),transformacion:tr[i]})),{...op,continua:true});
 estructura.validar(m.estructura,metodo);
 if(m.filas.length<30)throw Error("Se requieren al menos 30 períodos completos y continuos");
 if(m.filas.length>10000)throw Error("El ejecutor Python admite hasta 10000 períodos; acotá la ventana.");
 if(m.columnas.some(v=>new Set(v).size<2))throw Error("Python: alguna variable es constante en la muestra efectiva.");
 const integer=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error("Orden fuera de límites");return v};
 const parametros=metodo==="ARIMA"?{p:integer(op.p??1,0,12),d:integer(op.d??0,0,2),q:integer(op.q??0,0,12)}:{k_ar_diff:integer(op.k_ar_diff??1,0,12),rank:integer(op.rank??1,1,series.length-1),deterministic:"ci"};
 const minimo=metodo==="ARIMA"?5*(parametros.p+parametros.q+1):5*(series.length*(parametros.k_ar_diff+1)+1);if(m.filas.length<minimo)throw Error("Muestra insuficiente para el orden solicitado: mínimo "+Math.max(30,minimo)+" períodos.");
 const frecuencia=({M:"R/P1M",T:"R/P3M",S:"R/P6M",A:"R/P1Y"})[m.frecuencia];if(!frecuencia)throw Error("Frecuencia no admitida por el ejecutor Python");
 return {version:1,metodo,parametros,frecuencia,fechas:m.fechas,variables:m.variables,filas:m.filas,contrato_muestra:m.contrato,estructura:m.estructura,diagnostico_muestra:m.diagnostico,riesgo_metodologico:m.riesgo_metodologico};
}
function macroEPH(serie,trimestres,regla="nativa"){
 if(!Array.isArray(trimestres)||trimestres.length<3||new Set(trimestres).size!==trimestres.length||trimestres.some(k=>!/^\d{4}T[1-4]$/.test(k)))throw Error("EPH: elegir al menos tres cortes trimestrales");
 const f=preparar(serie).f;
 if(serie.meta.revision_frecuencia||serie.meta.conversion?.naturaleza==="estimado"||serie.meta.conversion?.cobertura_no_verificada)throw Error("EPH: no se admiten indicadores macro desagregados estimados ni agregados de cobertura no verificada");
 if(!["M","T"].includes(f))throw Error("EPH: solo series mensuales o trimestrales; no se imputan valores de otras frecuencias");
 if(f==="T"&&regla!=="nativa"||f==="M"&&!["suma","media","cierre","compuesta_pct"].includes(regla))throw Error("EPH: declarar una regla trimestral compatible");
 const q=f==="T"?serie:convertir(serie,"R/P3M",regla),by=new Map(q.observaciones),valores={};
 for(const k of trimestres){const d=k.slice(0,4)+"-"+String(1+3*(Number(k.at(-1))-1)).padStart(2,"0")+"-01",v=by.get(d);if(!Number.isFinite(v))throw Error("EPH: sin valor macro trimestral completo para "+k);valores[k]=v;}
 if(new Set(Object.values(valores)).size<2)throw Error("EPH: indicador constante en la ventana");
 return {contrato:"ecoarg-macro-eph-v1",id:serie.meta.id,titulo:serie.meta.titulo||serie.meta.id,unidad:serie.meta.unidad||null,vintage:serie.meta.vintage||null,armonizacion:serie.meta.armonizacion||null,frecuencia_origen:serie.meta.frecuencia,regla,valores};
}
const EPH_INDICADORES=Object.freeze({
 y_oc:["Ingreso medio de ocupados","ARS corrientes"],y_med:["Ingreso mediano de ocupados","ARS corrientes"],y_f:["Ingreso medio de asalariados formales","ARS corrientes"],y_i:["Ingreso medio de asalariados informales","ARS corrientes"],y_cp:["Ingreso medio de cuentapropistas","ARS corrientes"],ipcf_med:["Mediana del ingreso per cápita familiar","ARS corrientes"],act:["Tasa de actividad","%"],emp:["Tasa de empleo","%"],des:["Tasa de desocupación","%"],inf:["Informalidad de asalariados","%"],gini:["Coeficiente de Gini","coeficiente"]
});
const EPH_REGIONES=Object.freeze({total:"Total aglomerados EPH",1:"Gran Buenos Aires",40:"NOA",41:"NEA",42:"Cuyo",43:"Pampeana",44:"Patagonia"});
function fechaEPH(k){if(!/^\d{4}T[1-4]$/.test(k))throw Error("Trimestre EPH inválido");return k.slice(0,4)+"-"+String(1+3*(Number(k.at(-1))-1)).padStart(2,"0")+"-01";}
function serieEPH(data,indicador,region="total",vintage=null){
 const d=EPH_INDICADORES[indicador],rg=String(region);if(!d||!Object.hasOwn(EPH_REGIONES,rg))throw Error("Indicador o región EPH desconocido");
 if(!Array.isArray(data?.q)||!Array.isArray(data?.nat)||data.q.length!==data.nat.length)throw Error("Agregados EPH inválidos");
 const obs=data.q.map((k,i)=>{const r=rg==="total"?data.nat[i]:data.nat[i]?.reg?.[rg],v=r?.[indicador];return [fechaEPH(k),Number.isFinite(v)?v:null]});
 const valid=obs.filter(r=>r[1]!==null);if(!valid.length)throw Error("Indicador EPH sin datos");
 const s={meta:{id:"eph:"+indicador+":"+rg,titulo:"EPH · "+d[0]+" · "+EPH_REGIONES[rg],unidad:d[1],frecuencia:"R/P3M",estructura:"serie_temporal",inicio:valid[0][0],fin:valid.at(-1)[0],n:valid.length,vintage,fuente:"Agregados EPH calculados a partir de microdatos",derivacion:{tipo:"estadistico_muestral_trimestral",indicador,region:rg,universo:EPH_REGIONES[rg],origen:"eph_series.js",advertencia:"Estimaciones muestrales de aglomerados urbanos, no censo nacional ni observaciones individuales. No equivalen a registros administrativos."}},observaciones:obs,procedencia:obs.map(([d])=>[d,"EPH:agregados:"+rg])};
 preparar(s);return s;
}
/* Custom weighted income statistics, one independent temporal slot per available cut.
   Positive declared main-occupation income only; PONDIIO, no unweighted fallback. */
// v32: el constructor admite más variables, estadísticos y filtros. Lo que no se pide mantiene el comportamiento anterior.
const EPH_VARIABLES=Object.freeze({ingreso:["Ingreso de la ocupación principal","ARS corrientes","wi"],ingreso_horario:["Ingreso horario de la ocupación principal","ARS corrientes por hora","wi"],horas:["Horas semanales trabajadas","horas semanales","w"],
 actividad:["Tasa de actividad","%","w"],empleo:["Tasa de empleo","%","w"],desocupacion:["Tasa de desocupación","%","w"],informalidad:["Asalariados sin descuento jubilatorio","%","w"]});
const EPH_EDUCACION=Object.freeze({todos:["todos los niveles",null],hasta_primario:["hasta primario completo",[7,1,2]],sec_incompleto:["secundario incompleto",[3]],sec_completo:["secundario completo",[4]],sup_incompleto:["superior incompleto",[5]],sup_completo:["superior completo",[6]]});
function especificacionEPH(op={}){
 const variable=op.variable??"ingreso",tasa=["actividad","empleo","desocupacion","informalidad"].includes(variable);
 const spec={variable,estadistico:tasa?"tasa":(op.estadistico??"media"),percentil:op.percentil??50,poblacion:op.poblacion??(tasa?"todos":"ocupados"),region:String(op.region??"total"),sexo:op.sexo??0,edadMin:op.edadMin??18,edadMax:op.edadMax??65,educacion:op.educacion??"todos"};
 if(!Object.hasOwn(EPH_VARIABLES,spec.variable)||!Object.hasOwn(EPH_EDUCACION,spec.educacion))throw Error("Variable o nivel educativo inválido");
 if(!(tasa?["tasa"]:["media","mediana","percentil","moda","gini"]).includes(spec.estadistico)||spec.estadistico==="gini"&&spec.variable==="horas"||!Number.isFinite(spec.percentil)||spec.percentil<=0||spec.percentil>=100||!["todos","ocupados","formales","informales","asalariados","cuentapropistas"].includes(spec.poblacion)||tasa&&spec.poblacion!=="todos"||!tasa&&spec.poblacion==="todos"||!Object.hasOwn(EPH_REGIONES,spec.region)||![0,1,2].includes(spec.sexo)||!Number.isInteger(spec.edadMin)||!Number.isInteger(spec.edadMax)||spec.edadMin<14||spec.edadMax>120||spec.edadMin>spec.edadMax)throw Error("Parámetros EPH inválidos: especificación inválida");
 if(spec.estadistico!=="percentil")spec.percentil=spec.estadistico==="mediana"?50:null;
 return spec;
}
function corteEPHPersonalizado(k,q,spec){
  const d=fechaEPH(k);if(!q)return {obs:[d,null],diagnostico:{trimestre:k,estado:"base_ausente",n:0,peso:0}};
  const porVariable={ingreso:["y","wi"],ingreso_horario:["y","wi","h"],horas:["h","w"],actividad:["w"],empleo:["w"],desocupacion:["w"],informalidad:["w"]};
  const required=["ed","sx","rg","es","co","fo",...porVariable[spec.variable],...(spec.educacion!=="todos"?["ne"]:[])],n=q.ed?.length;
  if(!Number.isInteger(n)||required.some(v=>!q[v]||q[v].length!==n))throw Error("Columnas EPH incompatibles en "+k);
  const niveles=EPH_EDUCACION[spec.educacion][1],tasa=spec.estadistico==="tasa";
  const rows=[];let universo=0,sw=0,sw2=0,sy=0,num=0,den=0,nden=0;
  for(let i=0;i<n;i++){
   if(!Number.isFinite(q.ed[i])||q.ed[i]<spec.edadMin||q.ed[i]>spec.edadMax||![1,2].includes(q.sx[i])||spec.sexo&&q.sx[i]!==spec.sexo||spec.region!=="total"&&String(q.rg[i])!==spec.region)continue;
   if(niveles&&!niveles.includes(q.ne[i]))continue;
   if(tasa){
    if(!(q.es[i]>=1&&q.es[i]<=4))continue;const w=q.w[i];if(!Number.isFinite(w)||w<=0)continue;universo++;
    const ocu=q.es[i]===1,act=q.es[i]===1||q.es[i]===2,asal=ocu&&q.co[i]===3;
    if(spec.variable==="actividad"){den+=w;nden++;if(act)num+=w;}
    else if(spec.variable==="empleo"){den+=w;nden++;if(ocu)num+=w;}
    else if(spec.variable==="desocupacion"){if(act){den+=w;nden++;if(q.es[i]===2)num+=w;}}
    else if(asal&&(q.fo[i]===1||q.fo[i]===2)){den+=w;nden++;if(q.fo[i]===2)num+=w;}
    continue;
   }
   if(q.es[i]!==1)continue;
   const asal=q.co[i]===3;
   if(spec.poblacion==="formales"&&!(asal&&q.fo[i]===1)||spec.poblacion==="informales"&&!(asal&&q.fo[i]===2)||spec.poblacion==="asalariados"&&!asal||spec.poblacion==="cuentapropistas"&&q.co[i]!==2)continue;
   universo++;
   let x,w;
   if(spec.variable==="horas"){x=q.h[i];w=q.w[i];}
   else if(spec.variable==="ingreso_horario"){x=q.h[i]>0&&q.h[i]<999?q.y[i]/(q.h[i]*30/7):NaN;w=q.wi[i];}
   else {x=q.y[i];w=q.wi[i];}
   if(!Number.isFinite(x)||x<=0||!Number.isFinite(w)||w<=0)continue;
   rows.push([x,w]);sw+=w;sw2+=w*w;sy+=x*w;
  }
  let v=null;
  if(tasa){if(nden>=30&&den>0)v=100*num/den;return {obs:[d,v],diagnostico:{trimestre:k,estado:v===null?"muestra_insuficiente":"calculado",n:nden,universo,peso:den}};}
  const neff=sw2>0?sw*sw/sw2:0;
  if(rows.length>=30&&neff>=20&&Number.isFinite(sw)&&Number.isFinite(sy)){
   rows.sort((a,b)=>a[0]-b[0]);
   const cuantil=p=>{let cum=0;for(const [x,w] of rows){cum+=w;if(cum>=sw*p)return x;}return rows.at(-1)[0];};
   if(spec.estadistico==="media")v=sy/sw;
   else if(spec.estadistico==="gini"){let cw=0,cx=0,area=0;for(const [x,w] of rows){const w0=cw,x0=cx;cw+=w;cx+=x*w;area+=(cw-w0)/sw*((cx+x0)/sy);}v=1-area;}
   else if(spec.estadistico==="moda"){const med=cuantil(.5),ancho=.1*med,m=new Map();for(const [x,w] of rows){const b=Math.floor(x/ancho);m.set(b,(m.get(b)||0)+w);}let top=null,tw=-1;for(const [b,w] of m)if(w>tw){tw=w;top=b;}const dentro=rows.filter(([x])=>Math.floor(x/ancho)===top),s2=dentro.reduce((a,r)=>a+r[1],0);let cum=0;for(const [x,w] of dentro){cum+=w;if(cum>=s2/2){v=x;break;}}}
   else v=cuantil(spec.percentil/100);
  }
 return {obs:[d,Number.isFinite(v)?v:null],diagnostico:{trimestre:k,estado:v===null?"muestra_insuficiente":"calculado",n:rows.length,universo,peso:sw,n_kish:neff,excluidos:universo-rows.length}};
}
function finalizarEPHPersonalizada(obs,diagnosticos,spec,vintage){
 const valid=obs.filter(r=>r[1]!==null);if(!valid.length)throw Error("No hay trimestres con muestra suficiente");
 const extra=(spec.variable!=="ingreso"?[spec.variable]:[]).concat(spec.educacion!=="todos"?["edu-"+spec.educacion]:[]);
 const id="eph:personalizada:"+[spec.estadistico,spec.percentil??"-",spec.poblacion,spec.region,spec.sexo,spec.edadMin,spec.edadMax,...extra].join(":");
 const V=EPH_VARIABLES[spec.variable],est=spec.estadistico==="percentil"?"P"+spec.percentil:spec.estadistico==="tasa"?"":spec.estadistico==="moda"?"moda aproximada":spec.estadistico;
 const label=(spec.variable==="ingreso"&&est?est+" de ingreso":(est?est+" · ":"")+V[0])+(spec.poblacion!=="todos"?" · "+spec.poblacion:"")+" · "+EPH_REGIONES[spec.region]+" · "+(["ambos sexos","varones","mujeres"][spec.sexo])+" · "+spec.edadMin+"–"+spec.edadMax+" años"+(spec.educacion!=="todos"?" · "+EPH_EDUCACION[spec.educacion][0]:"");
 const unidadEPH=spec.estadistico==="gini"?"coeficiente":V[1];
 const result={meta:{id,titulo:"EPH · "+label,unidad:unidadEPH,frecuencia:"R/P3M",estructura:"serie_temporal",inicio:valid[0][0],fin:valid.at(-1)[0],n:valid.length,vintage,fuente:"Microdatos individuales EPH disponibles",derivacion:{tipo:"estadistico_muestral_trimestral",origen:"microdatos",especificacion:spec,ponderador:EPH_VARIABLES[spec.variable][2]==="wi"?"PONDIIO":"PONDERA",universo:spec.estadistico==="tasa"?(spec.variable==="desocupacion"?"población activa":spec.variable==="informalidad"?"asalariados con descuento jubilatorio declarado":"población con ESTADO 1 a 4")+" de "+spec.edadMin+" a "+spec.edadMax+" años de las bases disponibles (las bases compactas incluyen solo personas de 14 años y más)":(spec.variable==="horas"?"Ocupados con horas declaradas":"Ocupados con ingreso positivo de ocupación principal declarado y ponderador válido")+(spec.variable==="ingreso_horario"?"; horas de todas las ocupaciones (aproximación)":""),cuantil:"primer valor con peso acumulado mayor o igual a p",moda:spec.estadistico==="moda"?"mediana del tramo de mayor peso, tramos de 10% de la mediana":undefined,min_n:30,min_kish:20,diagnosticos,advertencia:"Estimaciones muestrales descriptivas; umbrales preventivos, no certifican precisión ni reconstruyen diseño complejo. Una observación por trimestre."}},observaciones:obs,procedencia:obs.map(([d])=>[d,"EPH:microdatos"])};
 preparar(result);return result;
}
function serieEPHPersonalizada(bases,op={},vintage=null){
 const spec=especificacionEPH(op),keys=Object.keys(bases||{}).sort();if(!keys.length)throw Error("No hay cortes EPH disponibles");
 const cortes=keys.map(k=>corteEPHPersonalizado(k,bases[k],spec));
 return finalizarEPHPersonalizada(cortes.map(c=>c.obs),cortes.map(c=>c.diagnostico),spec,vintage);
}
async function serieEPHPersonalizadaSecuencial(keys,cargar,op={},vintage=null){
 const spec=especificacionEPH(op);if(!Array.isArray(keys)||!keys.length||new Set(keys).size!==keys.length||typeof cargar!=="function")throw Error("Cortes EPH inválidos");
 const obs=[],diagnosticos=[];
 for(const k of [...keys].sort()){fechaEPH(k);const c=corteEPHPersonalizado(k,await cargar(k),spec);obs.push(c.obs);diagnosticos.push(c.diagnostico);}
 return finalizarEPHPersonalizada(obs,diagnosticos,spec,vintage);
}
/* Deflactación (v33), común a todas las frecuencias: cada período se divide por el promedio del IPC de sus meses (diaria: el mes
   del día) y se lleva a pesos del período base. La regla de qué series se pueden deflactar y la cuenta están en nucleo_series.js. */
function deflactar(s,ipc,opt={}){
 const apto=NU.deflactable(s.meta.unidad,s.meta.titulo);if(!apto.ok)throw Error(apto.motivo);
 if(frec(ipc.meta.frecuencia)!=="M"||ipc.meta.conversion?.naturaleza==="estimado")throw Error("Se requiere IPC de nivel mensual observado");
 if(ipc.observaciones.some(([,v])=>v!==null&&(!Number.isFinite(v)||v<=0)))throw Error("IPC de nivel debe ser positivo");
 const {f,obs}=preparar(s),largo={D:1,M:1,T:3,S:6,A:12}[f],rez=opt.rezagoMeses||0;
 const mes=d=>{const x=fecha(d);return x.getUTCFullYear()*12+x.getUTCMonth()};
 const ipcMes=new Map(ipc.observaciones.map(([d,v])=>[mes(d),v])),nivel=d=>NU.nivelPeriodo(m=>ipcMes.get(m)??null,NU.mesesDelPeriodo(mes(d),largo,rez));
 const D=obs.map(([d])=>nivel(d)),vals=obs.map(z=>z[1]);
 let pb=-1;if(opt.base){pb=obs.findIndex(([d])=>d===opt.base);if(pb<0||!(D[pb]>0))throw Error("IPC incompleto en el período base");}
 else for(let i=D.length-1;i>=0;i--)if(D[i]>0){pb=i;break;}
 if(pb<0)throw Error("No hay solapamiento con IPC completo");
 const out=NU.deflactar(vals,D,pb),rows=obs.map(([d],i)=>[d,out[i]]),valid=rows.filter(r=>r[1]!==null);if(!valid.length)throw Error("No hay solapamiento con IPC completo");
 const etiqueta=opt.etiquetaBase||obs[pb][0].slice(0,7);
 return {...s,meta:{...s.meta,id:s.meta.id+":real:"+ipc.meta.id+":"+etiqueta,titulo:s.meta.titulo+" · real ("+etiqueta+")",unidad:"ARS de "+etiqueta,inicio:valid[0][0],fin:valid.at(-1)[0],n:valid.length,
  deflactacion:{ipc:ipc.meta.id,vintage:ipc.meta.vintage||null,base:etiqueta,rezago_meses:rez,regla:(largo>1?"promedio de "+largo+" niveles mensuales completos":"nivel mensual")+(rez?", corrido "+rez+" mes hacia atrás (los ingresos se declaran por el mes anterior a la entrevista)":""),indice_base:D[pb],
   periodos_sin_ipc:obs.filter(([,v],i)=>v!==null&&!(D[i]>0)).map(([d])=>d)}},observaciones:rows};
}
function deflactarEPH(s,ipc,base){
 if(s.meta.derivacion?.tipo!=="estadistico_muestral_trimestral"||s.meta.unidad!=="ARS corrientes"||frec(s.meta.frecuencia)!=="T")throw Error("Se requiere un ingreso nominal trimestral EPH");
 if(!/^\d{4}T[1-4]$/.test(base))throw Error("Trimestre base inválido");
 try{return deflactar(s,ipc,{base:fechaEPH(base),etiquetaBase:base,rezagoMeses:NU.REZAGO_INGRESOS_EPH});}
 catch(e){throw Error(/período base/.test(e.message)?"IPC incompleto en trimestre base":e.message);}
}
const api={frec,reglas,notaConversion,EPH_VARIABLES,EPH_EDUCACION,anterior:prev,requiereAdvertencia,preparar,transformar,alinear,malla,convertir,desagregar,desdeOriginal,muestra,estimar,estimarIV,estimarVAR,estimarARDL,estimarFGLS,solicitudPython,macroEPH,EPH_INDICADORES,EPH_REGIONES,serieEPH,serieEPHPersonalizada,serieEPHPersonalizadaSecuencial,deflactarEPH,deflactar,deflactable:(u,t)=>NU.deflactable(u,t)};if(typeof module==="object"&&module.exports)module.exports=api;else root.ECO_NATIVO=api;
})(typeof window!=="undefined"?window:globalThis);
