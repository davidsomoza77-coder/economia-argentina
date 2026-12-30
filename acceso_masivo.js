/* Capa de acceso a series masivas. No altera ni duplica las series legacy. */
(function(root){
"use strict";
// Correcciones explícitas: el calendario y el flujo se reconcilian con la serie mensual
// del mismo informe. Si una revisión futura rompe el contraste, la carga falla de forma segura.
const correccionesFrecuencia={
 "452.2_DERECHOS_EION_0_T_20_60":{desde:"R/P1Y",hasta:"R/P3M",meses:3,min:42,ref:"452.2_DERECHOS_EION_0_T_20_42"},
 "452.2_JUBILACIONVAS_0_T_36_28":{desde:"R/P1Y",hasta:"R/P3M",meses:3,min:42,ref:"452.2_JUBILACIONVAS_0_T_36_18"},
 "452.1_DERECHOS_EION_0_A_20_86":{desde:"R/P3M",hasta:"R/P1Y",meses:12,min:10,ref:"452.2_DERECHOS_EION_0_T_20_42"},
 "452.1_JUBILACIONVAS_0_A_36_30":{desde:"R/P3M",hasta:"R/P1Y",meses:12,min:10,ref:"452.2_JUBILACIONVAS_0_T_36_18"}
};
function frecuenciaObservada(m){
 const p=correccionesFrecuencia[m.id];if(!p||m.frecuencia!==p.desde||m.catalogo!=="sspm"||String(m.dataset)!=="452"||m.fuente!=="Secretaría de Hacienda, Ministerio de Economía"||m.unidad!=="Millones de pesos")return m;
 return {...m,frecuencia:p.hasta,frecuencia_declarada:p.desde,correccion_frecuencia:{version:2,estado:"contrastar_con_mensual_al_cargar",referencia:p.ref,regla:"suma de meses completos",nota:"Frecuencia declarada inconsistente con el calendario. Corrección condicionada a reconciliación íntegra de los valores con el mismo informe mensual."}};
}
function verificarFrecuencia(m,rows,ref){
 const p=correccionesFrecuencia[m.id],rm=ref.meta;
 if(!p||rm.id!==p.ref||rm.frecuencia!=="R/P1M"||rm.fuente!==m.fuente||rm.unidad!==m.unidad||rm.catalogo!==m.catalogo||String(rm.dataset)!==String(m.dataset)||rm.titulo!==m.titulo)throw Error("Contraste de frecuencia: referencia incompatible");
 const map=new Map();for(const [d,v] of ref.observaciones){if(!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(d)||map.has(d))throw Error("Contraste de frecuencia: calendario mensual inválido");map.set(d,v);}
 let n=0,prev=-Infinity,maxRel=0;
 for(const [d,v] of rows){
  if(!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(d))throw Error("Contraste de frecuencia: fecha inválida");
  const y=Number(d.slice(0,4)),mo=Number(d.slice(5,7))-1,t=y*12+mo;
  if(t<=prev||mo%p.meses!==0)throw Error("Contraste de frecuencia: fechas no alineadas");prev=t;
  if(v===null)continue;if(!Number.isFinite(v))throw Error("Contraste de frecuencia: valor inválido");
  let sum=0;for(let k=0;k<p.meses;k++){const j=t+k,key=String(Math.floor(j/12)).padStart(4,"0")+"-"+String(j%12+1).padStart(2,"0")+"-01",x=map.get(key);if(!Number.isFinite(x))throw Error("Contraste de frecuencia: faltan meses de referencia para "+d);sum+=x;}
  const rel=Math.abs(v-sum)/Math.max(1,Math.abs(v),Math.abs(sum));if(rel>1e-7)throw Error("Contraste de frecuencia: valor no reconciliado "+d);maxRel=Math.max(maxRel,rel);n++;
 }
 if(n<p.min||n!==m.n)throw Error("Contraste de frecuencia: evidencia insuficiente");
 return {...m.correccion_frecuencia,estado:"verificada",observaciones:n,max_rel:maxRel,vintage_referencia:rm.vintage,nota:"Todos los flujos observados coinciden con la suma de meses completos del mismo informe. Se preservan fechas, valores y frecuencia declarada de origen."};
}
// Una sola copia verificada por página. Nunca exponer objetos mutables de la caché.
let registroVerificado=null;
// Trabaja sobre el informe de integridad ya verificado. No une ni reescala datos.
function revisarEmpalmes(informe,{texto="",grupo="todos",orden="brecha",familia="",patron=""}={}){
 const grupos=["todos","coincidencia","diferencias","minima","baja","media","alta","unidos","ambos"];
 if(!grupos.includes(grupo)||!["","desfase","puntual","total","reciente","interior","dispersa","documental","extendida","directa"].includes(patron)||!["brecha","historia","nombre"].includes(orden))throw Error("Filtro de revisión desconocido");
 const normal=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const palabras=normal(texto).trim().split(/\s+/).filter(Boolean);
 const items=[],claves=new Set();
 const resumen={pares:0,comunes:0,anteriores:0,posteriores:0,con_diferencias:0,coincidencias:0};
 const natural=x=>Number.isSafeInteger(x)&&x>=0;
 for(const par of informe.detalle){
  const unido=par.estado==="piloto_habilitado",d=par.dictamen;
  if(unido?!["unidos","ambos"].includes(grupo):grupo==="unidos"||!["diferencias","coincidencia_numerica"].includes(par.estado))continue;
  const e=par.estadisticas,h=par.evidencia,coincide=unido||par.estado==="coincidencia_numerica";
  if((d&&d.decision!==(unido?"unir":"separar"))||(unido&&(!natural(par.extension?.anteriores)||!natural(par.extension?.posteriores)))||
    !par.id||!par.clave||claves.has(par.clave)||!e||!h||!natural(e.comunes)||!e.comunes||
    !natural(e.diferencias)||e.diferencias>e.comunes||!natural(h.extra_anteriores)||!natural(h.extra_posteriores)||
    !Number.isFinite(e.max_rel)||e.max_rel<0||coincide!==(e.diferencias===0)||coincide!==(e.max_rel<=1e-6)){
    throw Error("Correspondencia incompleta o contradictoria en el informe de armonización");
  }
  claves.add(par.clave);
  const rango=coincide?"coincidencia":e.max_rel<=.001?"minima":e.max_rel<=.01?"baja":e.max_rel<=.1?"media":"alta";
  if(!["todos","ambos","unidos"].includes(grupo)&&grupo!==rango&&!(grupo==="diferencias"&&!coincide))continue;
  if(familia&&d?.familia!==familia)continue;
  if(patron==="directa"){if(!d?.historia_api)continue}
  else if(patron==="documental"){if(unido||!coincide)continue}
  else if(patron==="extendida"){if(!par.extension?.anteriores)continue}
  else if(patron&&patron!==d?.patron)continue;
  const campos=normal([par.nombre,par.clave,par.id,par.fuente,d?.criterio,d?.familia,d?.motivo,d?.titulo,d?.accion,h.titulo_masivo,h.descripcion_masiva,h.distribucion_masiva].join(" "));
  if(!palabras.every(p=>campos.includes(p)))continue;
  resumen.pares++;resumen.comunes+=e.comunes;
  resumen.anteriores+=h.extra_anteriores;resumen.posteriores+=h.extra_posteriores;
  if(coincide)resumen.coincidencias++;else resumen.con_diferencias++;
  items.push(par);
 }
 items.sort((a,b)=>(orden==="historia"?b.evidencia.extra_anteriores-a.evidencia.extra_anteriores:
   orden==="brecha"?b.estadisticas.max_rel-a.estadisticas.max_rel:0)||
   a.nombre.localeCompare(b.nombre,"es")||a.clave.localeCompare(b.clave,"es"));
 return {version:1,original:informe.original,masivo:informe.masivo,filtros:{texto,grupo,orden,familia,patron},resumen,
   formula:"Máximo de |a − b| / max(1, |a|, |b|) sobre fechas con dos datos, luego de aplicar la escala declarada.",
   alcance:"La historia disponible se contabiliza antes de aplicar la política. La extensión entre catálogos y la historia opcional de la API son vías separadas. La primera se informa en extension y la segunda en dictamen.historia_api. Una discrepancia no establece su causa.",
   items};
}
// v32: datos.gob.ar publica el título de cada serie como identificador (por ejemplo «demanda_global_consumo_priv»). Para mostrar
// se usa la descripción oficial, que es legible; el título de la fuente se conserva en titulo_fuente y sigue sirviendo para buscar.
function tituloLegible(x){
  if(!x||!/^[a-z0-9_]+$/.test(x.titulo||"")||!x.descripcion)return x;
  let t=String(x.descripcion).trim().replace(/\s+/g," ").replace(/,?\s+y\s+(mensual|trimestral|semestral|anual|diari[oa])\.?$/i,"");
  t=t.charAt(0).toUpperCase()+t.slice(1);
  if(t.length>160)t=t.slice(0,157).replace(/\s+\S*$/,"")+"…";
  return {...x,titulo:t,titulo_fuente:x.titulo};
}
// v52 (auditoría H02): en la familia de oferta y demanda global de las cuentas nacionales, el título de origen nombra el componente
// (consumo público, exportaciones, IBIF…). Si la descripción de origen nombra otro, no se sabe cuál de los dos corresponde a los valores:
// la serie queda «en revisión», se muestra con su título de origen, va al final de las búsquedas y no se elige sola. Se conservan los dos
// textos de origen para cotejarlos con el cuadro del INDEC. Los tres casos detectados: 1.2_DGCP_D_1993_T_30, 1.2_DGE_D_1993_T_26 y 1.2_DGI_D_1993_T_19.
const COMPONENTES=[[/ibif|inversion_bruta/,/inversion bruta interna fija|ibif/,"la inversión bruta interna fija"],[/consumo_pub/,/consumo publico|gasto publico|consumo del gobierno/,"el consumo público"],
  [/consumo_priv/,/consumo privado/,"el consumo privado"],[/export/,/exportac/,"las exportaciones"],[/import/,/importac/,"las importaciones"],[/pib/,/pib|producto interno bruto/,"el PIB"],[/existencia/,/existencias/,"la variación de existencias"]];
// v53 (cierre de H02): cotejo de los tres casos con los datos. Los valores corresponden al título de origen y la descripción de origen
// está cruzada entre series. Evidencia (1993T1 a 2013T3, 83 trimestres): la serie «exportación» no cumple ser la oferta global total
// (difiere hasta 94% de PIB + importaciones), pesa 11,7% del PIB y su variación interanual correlaciona 0,93 con las exportaciones de
// la base 2004; la serie «ibif» pesa 19,7% del PIB (el consumo privado ronda 65%), con mínimo en 2002 y máximo en 2008, y correlaciona
// 0,92 con la IBIF de la base 2004; la serie «consumo público» pesa 12,8% del PIB, con poca variación, y correlaciona solo 0,29 con la IBIF.
// Se publica el rótulo corregido y se conservan los dos textos de origen.
const CORRECCIONES_ROTULO={
  "1.2_DGCP_D_1993_T_30":{titulo:"Consumo público, en millones de pesos de 1993",evidencia:"Pesa 12,8% del PIB con poca variación; su variación interanual correlaciona 0,29 con la IBIF de la base 2004."},
  "1.2_DGE_D_1993_T_26":{titulo:"Exportaciones, en millones de pesos de 1993",evidencia:"No es la oferta global total (difiere hasta 94% de PIB + importaciones); pesa 11,7% del PIB y correlaciona 0,93 con las exportaciones de la base 2004."},
  "1.2_DGI_D_1993_T_19":{titulo:"Inversión bruta interna fija, en millones de pesos de 1993",evidencia:"Pesa 19,7% del PIB (el consumo privado ronda 65%) y correlaciona 0,92 con la IBIF de la base 2004."}};
function revisarConcepto(x){
  const cor=CORRECCIONES_ROTULO[x.id];
  if(cor)return {...x,titulo:cor.titulo,correccion:{estado:"corregido (v53)",motivo:"La descripción de origen («"+String(x.descripcion||"").trim()+"») no corresponde a los valores. "+cor.evidencia,titulo_fuente:x.titulo_fuente,descripcion_fuente:x.descripcion}};
  const t=x.titulo_fuente||"",d=String(x.descripcion||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  if(!/^(demanda|oferta)_global_/.test(t))return x;
  const c=COMPONENTES.find(([a])=>a.test(t));if(!c||c[1].test(d))return x;
  const legible=t.replace(/_/g," ").replace(/^./,m=>m.toUpperCase());
  return {...x,titulo:"En revisión: "+legible,revision:{estado:"en revisión",motivo:"El título de origen («"+t+"») indica "+c[2]+", pero la descripción de origen dice «"+String(x.descripcion).trim()+"». Hasta cotejarla con el cuadro original del INDEC (período, unidad y base), no se sabe cuál de los dos corresponde a los valores.",titulo_fuente:t,descripcion_fuente:x.descripcion}};
}
function crear(base="series-masivas",fetcher=globalThis.fetch){
  const path=base.replace(/\/$/,""),norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  let catalogo,aliases,manifestPromise,indiceUniversal;const cache=new Map();
  async function manifest(){if(!manifestPromise)manifestPromise=(async()=>{const r=await fetcher(path+"/manifiesto.json",{cache:"no-cache"});if(!r.ok)throw Error("Manifiesto no disponible: "+r.status);const m=await r.json();if(m.version!==2||!/^([a-f0-9]{64})$/.test(m.id)||!m.archivos)throw Error("Manifiesto incompatible");
    const version=root.ECO_ESTADO?.catalogo_ampliado?.id;
    if(version&&m.id!==version)throw Error("Cambió el catálogo durante la sesión. Recargá la página para trabajar con la nueva versión.");
    return m;})().catch(e=>{manifestPromise=null;throw e});return manifestPromise;}
  async function json(file){const m=await manifest(),expected=m.archivos[file];if(!expected)throw Error("Archivo no declarado: "+file);const res=await fetcher(path+"/"+file+"?v="+expected.sha256.slice(0,20));if(!res.ok)throw Error("No se pudo cargar "+file+": "+res.status);const raw=await res.arrayBuffer();if(raw.byteLength!==expected.bytes)throw Error("Tamaño inválido: "+file);const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",raw))).map(b=>b.toString(16).padStart(2,"0")).join("");if(hash!==expected.sha256)throw Error("Huella inválida: "+file);return JSON.parse(new TextDecoder().decode(raw));}
  async function catalog(){if(!catalogo)catalogo=(async()=>{const data=await json("catalogo.json");if(!Array.isArray(data))throw Error("Catálogo incompatible");return data.map(frecuenciaObservada).map(tituloLegible).map(revisarConcepto).map(x=>({...x,_texto:norm([x.id,x.titulo,x.titulo_fuente,x.descripcion,x.fuente,x.catalogo,x.dataset,x.unidad,x.dataset_titulo,x.distribucion_titulo,x.responsable].join(" "))}));})().catch(e=>{catalogo=null;throw e});return catalogo;}
  async function buscar(q="",opt={}){const all=await catalog(),terms=norm(q).trim().split(/\s+/).filter(Boolean);const items=all.filter(s=>terms.every(t=>s._texto.includes(t))&&(!opt.frecuencia||s.frecuencia===opt.frecuencia)&&(!opt.catalogo||s.catalogo===opt.catalogo)&&(!opt.minObs||s.n>=opt.minObs)&&(opt.maxFaltantes==null||(s.calidad?.faltantes_pct!=null&&s.calidad.faltantes_pct<=opt.maxFaltantes))&&(!opt.vigencia||s.calidad?.vigencia===opt.vigencia)&&(!opt.sinConstantes||s.calidad?.constante===false)&&(!opt.calendarioValido||s.calidad?.calendario_valido===true)&&(!opt.alerta||s.calidad?.alertas.includes(opt.alerta)));items.sort((a,b)=>(a.revision?1:0)-(b.revision?1:0));const off=Math.max(0,opt.offset||0),lim=Math.min(200,Math.max(1,opt.limit||40));return {total:items.length,items:items.slice(off,off+lim).map(({_texto,...s})=>s)};}
  async function serie(id){if(id.startsWith("empalme:"))return serieEmpalmada(id);const all=await catalog(),m=all.find(x=>x.id===id);if(!m)throw Error("Serie no disponible: "+id);if(!/^[a-f0-9]{2}$/.test(m.bloque))throw Error("Bloque inválido");if(!cache.has(m.bloque)){const v=await json("bloques/"+m.bloque+".json");cache.set(m.bloque,v);if(cache.size>8)cache.delete(cache.keys().next().value);}const data=cache.get(m.bloque)[id];if(!Array.isArray(data)||data.filter(x=>x[1]!=null).length!==m.n)throw Error("Serie incompleta");const correccion=m.correccion_frecuencia?verificarFrecuencia(m,data,await serie(m.correccion_frecuencia.referencia)):null;const {_texto,...meta}=m;return {meta:{...meta,...(correccion?{correccion_frecuencia:correccion,calidad_fuente:meta.calidad}:{}),vintage:(await manifest()).id},observaciones:data.map(x=>x.slice())};}
  async function legacy(clave){aliases??=await json("alias.json");const a=aliases[clave];if(!a)return null;return {...await serie(a.id),escalaLegacy:a.escala};}
  async function calidad(){return json('calidad.json');}
  // v32 · series empalmadas (empalmes.py): carpeta hermana del catálogo ampliado, con su propio manifiesto de huellas.
  const pathEmp=path.replace(/series-masivas$/,"series-empalmadas");let empPromise;
  async function bytesVerificados(file,info){const res=await fetcher(pathEmp+"/"+file+"?v="+info.sha256.slice(0,20));if(!res.ok)throw Error("No se pudo cargar "+file);const raw=await res.arrayBuffer();if(raw.byteLength!==info.bytes)throw Error("Tamaño inválido de "+file);const h=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",raw))).map(b=>b.toString(16).padStart(2,"0")).join("");if(h!==info.sha256)throw Error("Huella inválida de "+file);return JSON.parse(new TextDecoder().decode(raw));}
  function empalmes(){if(!empPromise)empPromise=(async()=>{try{const r=await fetcher(pathEmp+"/manifiesto.json",{cache:"no-cache"});if(!r.ok)return null;const m=await r.json();if(m.version!==1||!m.archivos?.["catalogo.json"])return null;
    const [lista,utilidad]=await Promise.all([bytesVerificados("catalogo.json",m.archivos["catalogo.json"]),m.archivos["utilidad.json"]?bytesVerificados("utilidad.json",m.archivos["utilidad.json"]):{no_viables:{},absorbidas:{}}]);
    return {manifiesto:m,lista,porId:new Map(lista.map(x=>[x.id,x])),utilidad,bloques:new Map()};}catch(e){return null;}})();return empPromise;}
  async function serieEmpalmada(id){const e=await empalmes(),m=e?.porId.get(id);if(!m)throw Error("Serie empalmada no disponible: "+id);
    if(!e.bloques.has(m.bloque)){const info=e.manifiesto.archivos["bloques/"+m.bloque+".json"];if(!info)throw Error("Bloque no declarado");e.bloques.set(m.bloque,await bytesVerificados("bloques/"+m.bloque+".json",info));}
    const data=e.bloques.get(m.bloque)[id];if(!Array.isArray(data)||data.length!==m.n)throw Error("Serie empalmada incompleta");
    return {meta:{...m,vintage:e.manifiesto.id,empalmada:true},observaciones:data.map(x=>x.slice())};}
  async function utilidadDe(id){const e=await empalmes();return e?{no_viable:e.utilidad.no_viables[id]||null,empalme:e.utilidad.absorbidas[id]||null}:null;}
  async function copiasDe(id){const [all,report]=await Promise.all([catalog(),armonizacion().catch(()=>null)]);const d=agruparCopias(all,new Set(Object.keys(report?.canonicas||{})));const canon=d.de.get(id)||id;return {canonica:canon,variantes:[canon,...(d.variantes.get(canon)||[])].filter(x=>x!==id)};}
  async function coincidencias(id,tipo,offset=0,limit=25){
    if(!["coincidencia_valores","coincidencia_titulo"].includes(tipo))throw Error("Tipo de coincidencia inválido");
    const all=await catalog(),m=all.find(x=>x.id===id),g=m?.calidad?.[tipo]?.grupo;
    if(!g)return {total:0,items:[]};
    const matches=all.filter(x=>x.id!==id&&x.calidad?.[tipo]?.grupo===g);
    return {total:matches.length,items:matches.slice(Math.max(0,offset),Math.max(0,offset)+Math.min(100,Math.max(1,limit))).map(({_texto,...x})=>x)};
  }
  let rev;
  async function revisiones(){const m=await manifest();if(!m.archivos["revisiones.json"])return null;rev??=await json("revisiones.json");return rev;}
  let armoniaPromise,vigencia;
  const baseId=id=>id.replace(/^historia:/,"original:").replace(/^api:/,"");
  function cobertura(id){
    if(!vigencia||!id)return null;
    const item=vigencia.series[baseId(id)];
    if(!item)return null;
    const c={...item};
    if(item.api){
      const {extra,...a}=item.api,proof=vigencia.lotes[a.lote];
      c.api={...a,fecha:proof.fecha,sha256:proof.sha256,nuevos:extra?.length||0};
      if(id.startsWith("api:")&&extra?.length){
        c.estado=a.sin_revalidar?"revision":"confirmada";
        c.ampliada=true;c.fin=a.hasta;
      }
    }
    return structuredClone(c);
  }
  async function ampliada(id){
    const r=await armonizacion(),k=baseId(id),rec=r?.vigencia?.series[k]?.api;
    if(!rec?.extra?.length||rec.control!=="ampliable"||r.canonicas[k]||r.detalle.some(x=>x.id===k))
      throw Error("La serie no tiene una ampliación vigente de la API.");
    const s=await serie(k),m=s.meta,proof=r.vigencia.lotes[rec.lote];
    const step=({"R/P1M":1,"R/P3M":3,"R/P1Y":12})[m.frecuencia];
    const rows=structuredClone(rec.extra);
    if(!step||m.vintage!==r.masivo||m.fin!==s.observaciones.at(-1)?.[0]||rec.hasta!==rows.at(-1)?.[0]||
       await huella([r.masivo,k,proof.sha256,rows])!==rec.vintage)throw Error("La actualización cambió. Recargá el catálogo.");
    const d=new Date(m.fin);
    for(const [date,value] of rows){
      d.setUTCMonth(d.getUTCMonth()+step);
      if(!Number.isFinite(value)||d.toISOString().slice(0,10)!==date)throw Error("Extensión de calendario inválida");
    }
    const detalle={politica:"continuidad-api-v1",id:k,consulta:proof.fecha,sha256:proof.sha256,masivo:r.masivo,
       hasta_archivo:m.fin,desde_api:rows[0][0],hasta_api:rec.hasta,observaciones:rows.length,comunes:rec.comunes,
       max_rel:rec.max_rel,sin_revalidar:!!rec.sin_revalidar,url:proof.url};
    const {calidad,...prev}=m;
    const z={meta:{...prev,id,titulo:m.titulo+" · API hasta "+rec.hasta.slice(0,7),fin:rec.hasta,n:m.n+rows.length,
       armonizacion:detalle,calidad_fuente:calidad,vintage:rec.vintage},
       observaciones:s.observaciones.concat(rows),
       procedencia:s.observaciones.map(([d])=>[d,"archivo:"+k]).concat(rows.map(([d])=>[d,"api:"+k]))};
    root.ECO_NATIVO.preparar(z);
    return z;
  }
  async function armonizacion(){
    const info=root.ECO_ESTADO?.armonizacion;if(!info)return null;
    if(!armoniaPromise)armoniaPromise=(async()=>{const m=await manifest();if(info.masivo!==m.id)throw Error("Versión masiva de armonización no coincide");
      const r=await fetcher("armonizacion.json?v="+info.sha256.slice(0,20));if(!r.ok)throw Error("Armonización no disponible");
      const raw=await r.arrayBuffer();if(raw.byteLength!==info.bytes)throw Error("Tamaño de armonización inválido");
      const h=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",raw))).map(b=>b.toString(16).padStart(2,"0")).join("");
      if(h!==info.sha256)throw Error("Huella de armonización inválida");const z=JSON.parse(new TextDecoder().decode(raw));if(z.original!==info.original||z.masivo!==m.id)throw Error("Identidad de armonización inválida");
      if(root.ECO_ESTADO?.vigencia&&(!z.vigencia||z.vigencia.version!==1||
         z.vigencia.resumen.total!==root.ECO_ESTADO.vigencia.total||
         Object.keys(z.vigencia.series).length!==z.vigencia.resumen.total))throw Error("Informe de vigencia incompleto");
      vigencia=z.vigencia;return z;
    })().catch(e=>{armoniaPromise=null;throw e});return armoniaPromise;
  }
  async function canonica(id){const r=await armonizacion();return r?.canonicas[id]??null;}
  const formato="ecoarg.series.derivadas.v1",registroKey="ecoarg.series.derivadas.registro.v1",respaldoKey=registroKey+".respaldo";
  function validarDerivada(z){
    if(z?.meta?.uso?.version===2){
      if(!root.ECO_VARIABLES)throw Error("Falta el adaptador de variables");
      root.ECO_VARIABLES.validar(z);return z;
    }
    if(!z?.meta||!Array.isArray(z.observaciones)||z.observaciones.length>10000||z.meta.derivacion?.tipo!=="estadistico_muestral_trimestral"||z.meta.estructura!=="serie_temporal"||z.meta.frecuencia!=="R/P3M"||typeof z.meta.titulo!=="string"||typeof z.meta.unidad!=="string")throw Error("Serie derivada incompatible");
    if(z.observaciones.some(r=>!Array.isArray(r)||r.length!==2||typeof r[0]!=="string")||
       !Array.isArray(z.procedencia)||z.procedencia.length!==z.observaciones.length||
       z.procedencia.some((r,i)=>!Array.isArray(r)||r.length!==2||r[0]!==z.observaciones[i][0]||typeof r[1]!=="string"||!r[1].startsWith("EPH:")))throw Error("Procedencia trimestral incompatible");
    root.ECO_NATIVO.preparar(z);
    const valid=z.observaciones.filter(r=>r[1]!==null);
    if(!valid.length||z.meta.n!==valid.length||z.meta.inicio!==valid[0][0]||z.meta.fin!==valid.at(-1)[0])throw Error("Cobertura derivada inconsistente");
    return z;
  }
  async function huella(z){
    const bytes=new TextEncoder().encode(JSON.stringify(z));
    const hash=await globalThis.crypto.subtle.digest("SHA-256",bytes);
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
  }
  async function verificarCopia(z){
    try{validarDerivada(z);}catch{return false;}
    const {registro,...meta}=z.meta;
    const tipo=meta.uso?.version===2?2:1;
    if(registro?.version!==tipo||typeof registro.id_origen!=="string"||!registro.id_origen||(tipo===1&&!registro.id_origen.startsWith("eph:"))||
       !/^derivada:[a-f0-9]{64}$/.test(meta.id)||meta.id!=="derivada:"+registro.huella_snapshot)return false;
    // V1 calculó la huella ANTES de sustituir el id y añadir meta.registro.
    meta.id=registro.id_origen;
    return await huella({...z,meta})===registro.huella_snapshot;
  }
  async function revisarLista(lista){
    if(!Array.isArray(lista)||lista.length>100)throw Error("Registro local incompatible");
    const checks=await Promise.all(lista.map(verificarCopia));
    const ids=new Set(),series=lista.filter((z,i)=>{
      if(!checks[i]||ids.has(z.meta.id))return false;
      ids.add(z.meta.id);
      return true;
    });
    return {series,excluidas:lista.length-series.length};
  }
  function leerRegistro(){
    if(!root.localStorage)throw Error("Almacenamiento local no disponible");
    // Lectura compatible con el primer registro. Al modificarlo se crea una
    // copia exclusiva de la BETA, sin escribir ni borrar la clave anterior.
    return root.localStorage.getItem(registroKey)??root.localStorage.getItem(formato);
  }
  function recordar(raw,estado){
    registroVerificado={raw,estado:JSON.stringify(estado)};
  }
  // Compatibilidad síncrona para consumidores que acaban de guardar o verificar.
  // Tras recargar, esperar estadoDerivadas() antes de consultar la vista síncrona.
  function derivadas(){
    try{return registroVerificado?.raw===leerRegistro()?JSON.parse(registroVerificado.estado).series:[];}
    catch{return [];}
  }
  async function estadoDerivadas(){
    try{
      const raw=leerRegistro();
      if(registroVerificado?.raw===raw)return JSON.parse(registroVerificado.estado);
      if(!globalThis.crypto?.subtle||!root.ECO_NATIVO?.preparar)throw Error("No se puede verificar la integridad del registro en este navegador");
      let lista;
      try{lista=raw===null?[]:JSON.parse(raw);}catch{lista=null;}
      const estado=Array.isArray(lista)&&lista.length<=100?await revisarLista(lista):
        {series:[],excluidas:1,problema:"No se pudo leer la estructura del registro local."};
      if(raw!==leerRegistro())throw Error("El registro cambió durante la lectura. Volvé a intentarlo.");
      if(estado.excluidas&&!estado.problema)estado.problema="Se omitieron "+estado.excluidas+" entradas dañadas o repetidas.";
      recordar(raw,estado);
      return estado;
    }catch(e){return {series:[],excluidas:0,problema:e.message};}
  }
  function escribir(raw,series){
    if(series.length>100)throw Error("Registro lleno. Se admiten hasta 100 series guardadas.");
    const next=JSON.stringify(series);
    if(raw!==leerRegistro())throw Error("El registro cambió en otra pestaña. Volvé a intentarlo.");
    try{root.localStorage.setItem(registroKey,next);}
    catch{throw Error("No se pudo guardar. Verificá el espacio y los permisos del navegador.");}
    recordar(next,{series,excluidas:0});
  }
  async function agregar(copias){
    const raw=leerRegistro();
    const {series,problema}=await estadoDerivadas();
    if(problema)throw Error(problema+" Revisá las series guardadas antes de continuar.");
    const ids=new Set(series.map(z=>z.meta.id)),nuevas=copias.filter(z=>!ids.has(z.meta.id));
    if(nuevas.length)escribir(raw,[...series,...nuevas]);
    return nuevas.length;
  }
  async function registrarDerivada(z){
    validarDerivada(z);
    const version=z.meta.uso?.version===2?2:1;
    if(z.meta.registro||typeof z.meta.id!=="string"||!z.meta.id||(version===1&&!z.meta.id.startsWith("eph:")))throw Error("Se requiere una serie de origen");
    const snapshot=JSON.parse(JSON.stringify(z)),hash=await huella(snapshot);
    snapshot.meta={...snapshot.meta,id:"derivada:"+hash,registro:{version,id_origen:snapshot.meta.id,huella_snapshot:hash}};
    await agregar([snapshot]);
    return snapshot;
  }
  function eliminarDerivada(id){
    const list=derivadas(),next=list.filter(z=>z.meta.id!==id);
    if(next.length===list.length)throw Error("Serie ausente o registro modificado. Volvé a consultarlo.");
    if(JSON.parse(registroVerificado.estado).problema)throw Error("Revisá las entradas dañadas antes de eliminar una serie.");
    escribir(registroVerificado.raw,next);
  }
  function repararDerivadas(){
    const raw=leerRegistro();
    if(!registroVerificado||registroVerificado.raw!==raw)throw Error("Verificá el registro actual antes de repararlo.");
    const {series,excluidas}=JSON.parse(registroVerificado.estado);
    if(!excluidas)throw Error("No hay entradas para aislar");
    let key=respaldoKey;
    for(let i=1;root.localStorage.getItem(key)!==null&&root.localStorage.getItem(key)!==raw;i++)key=respaldoKey+"."+i;
    try{root.localStorage.setItem(key,raw);}catch{throw Error("No hay espacio para respaldar. El registro original permanece intacto.");}
    escribir(raw,series);
  }
  async function restaurarDerivadas(texto){
    if(typeof texto!=="string"||texto.length>8*1024*1024)throw Error("La copia supera 8 MiB");
    let copia;
    try{copia=JSON.parse(texto);}catch{throw Error("El archivo no contiene JSON válido");}
    if(copia?.formato!==formato||!Array.isArray(copia.series)||!copia.series.length)throw Error("Copia de variables incompatible");
    const {series,excluidas}=await revisarLista(copia.series);
    if(excluidas)throw Error("La copia tiene series dañadas o repetidas. No se importó ninguna.");
    return agregar(series);
  }
  function ephCatalogo(){
    if(!root.ECO_NATIVO?.serieEPH||!root.EPH_SERIES)return [];
    const N=root.ECO_NATIVO,out=[];
    for(const k of Object.keys(N.EPH_INDICADORES))for(const rg of Object.keys(N.EPH_REGIONES)){
      try{out.push(N.serieEPH(root.EPH_SERIES,k,rg,root.ECO_MANIF?.id||null));}catch(e){/* Only candidates with data enter the catalog. */}
    }return out;
  }
  // Se ordena el catálogo grande una sola vez por versión. Se vuelven a leer
  // las series locales en cada consulta para reflejar cambios entre pestañas.
  const collator=new Intl.Collator("es");
  const order=(a,b)=>collator.compare(a.titulo,b.titulo)||a.id.localeCompare(b.id);
  const indexar=x=>({...x,_clave:norm(x.clave_original),_id:norm(x.id),_titulo:norm(x.titulo)});
  // v32 (catálogo único): copias idénticas del catálogo ampliado. calidad.coincidencia_valores agrupa series con la misma unidad,
  // la misma frecuencia y las mismas fechas y valores. En la búsqueda agrupada se muestra una sola, con las demás como variantes;
  // ninguna se borra y todas siguen disponibles por su identificador. Se prefiere la que está armonizada con una serie principal y,
  // si no hay, la de numeración más baja (el conjunto de datos más antiguo de la API).
  let copias;
  function agruparCopias(all,preferidas){
    if(copias?.all===all&&copias.preferidas===preferidas)return copias;
    const grupos=new Map();
    for(const m of all){const g=m.calidad?.coincidencia_valores?.grupo;if(g){if(!grupos.has(g))grupos.set(g,[]);grupos.get(g).push(m.id);}}
    const num=id=>id.split(/[._]/).map(x=>/^\d+$/.test(x)?x.padStart(6,"0"):x).join(".");
    const de=new Map(),variantes=new Map();
    for(const ids of grupos.values()){
      if(ids.length<2)continue;
      const orden=ids.slice().sort((a,b)=>(preferidas.has(b)-preferidas.has(a))||num(a).localeCompare(num(b)));
      variantes.set(orden[0],orden.slice(1));for(const id of orden.slice(1))de.set(id,orden[0]);
    }
    return copias={all,preferidas,de,variantes};
  }
  function indexarCatalogo(all,report,keys){
    if(indiceUniversal?.all===all&&indiceUniversal.report===report&&indiceUniversal.keys===keys)return indiceUniversal;
    const canonical=report?.canonicas||{},byKey=new Set(Object.values(canonical).map(z=>z.meta.clave_original));
    const porId=new Map(all.map(m=>[m.id,m]));
    const list=all.map(m=>{
      const z=canonical[m.id],meta=z?.meta||m,key=meta.clave_original;
      const texto=z?m._texto+" "+norm([meta.titulo,key,keys?.[key]?.nombre,(keys?.[key]?.etiquetas||[]).join(" ")].join(" ")):m._texto;
      return indexar({id:m.id,titulo:meta.titulo||m.id,unidad:meta.unidad,frecuencia:meta.frecuencia,n:meta.n,
        inicio:meta.inicio,fin:meta.fin,fuente:meta.fuente||m.fuente||m.responsable||m.catalogo,oficial:m.canal_oficial?.estado==="completada"?m.canal_oficial.organismo:null,origen:z?"armonizada":"masiva",clave_original:key||null,_texto:texto});
    }).sort(order);
    return indiceUniversal={all,report,keys,list,porId,byKey,armonizadas:Object.keys(canonical).length};
  }
  async function buscarUniversal(q="",opt={}){
    const [all,report,guardadas]=await Promise.all([catalog(),armonizacion(),estadoDerivadas()]);
    const keys=root.ECO_CAT?.series,raw=root.ECO_DATA||{},dynamic=[];
    const {list,porId,byKey,armonizadas}=indexarCatalogo(all,report,keys||null);
    const dup=opt.agrupar?agruparCopias(all,new Set(Object.keys(report?.canonicas||{}))):null;
    const emp=opt.agrupar?await empalmes():null;
    const pares=new Set((report?.detalle||[]).map(p=>p.id));
    if(emp)for(const m of emp.lista)if(!opt.frecuencia||m.frecuencia===opt.frecuencia)dynamic.push(indexar({id:m.id,titulo:m.titulo,unidad:m.unidad,frecuencia:m.frecuencia,n:m.n,inicio:m.inicio,fin:m.fin,
      fuente:m.fuente,origen:"empalmada",clave_original:m.clave_original||null,tramos:m.tramos.length,_texto:norm([m.id,m.titulo,m.descripcion,m.clave_original,keys?.[m.clave_original]?.nombre,keys?.[m.clave_original]?.categoria,(keys?.[m.clave_original]?.etiquetas||[]).join(" "),...m.tramos.map(t=>t.id+" "+t.titulo)].join(" "))}));
    const directas=opt.origen==="historia";
    const historiaPorClave=directas?new Map((report?.detalle||[]).filter(p=>p.dictamen?.historia_api).map(p=>[p.clave,p.dictamen.historia_api])):null;
    for(const [k,c] of Object.entries(keys||{})){
      const s=raw[k];
      const frecuencia=({M:"R/P1M",T:"R/P3M",A:"R/P1Y"})[c.f];
      if(byKey.has(k)||!s?.v?.some(Number.isFinite)||!frecuencia||s.f!==c.f||!c.unidad)continue;
      const h=historiaPorClave?.get(k),id=(h?"historia:":"original:")+k;
      const ficha=vigencia?.series["original:"+k];
      const titulo=(c.nombre||s.nombre||k)+(h?" · historia desde "+h.desde.slice(0,4):"");
      const cuenta=!ficha&&c.cuentas_nacionales&&root.ECO_NATIVO?.desdeOriginal(k,s,c,root.ECO_META?.series?.[k],root.ECO_MANIF?.id).meta;
      dynamic.push(indexar({id,titulo,unidad:c.unidad,frecuencia,origen:h?"historia":"original",
        clave_original:k,n:(ficha?.n??s.v.filter(Number.isFinite).length)+(h?.anteriores||0),inicio:h?.desde||ficha?.inicio||cuenta?.inicio,fin:ficha?.fin||cuenta?.fin,fuente:s.fuente||c.fuente,
        _texto:norm([id,titulo,s.id,h?.id,h?.fuente,c.unidad,c.categoria,(c.etiquetas||[]).join(" ")].join(" "))}));
    }
    const eph=ephCatalogo();
    for(const z of [...eph,...guardadas.series]){
      const m=z.meta;
      dynamic.push(indexar({id:m.id,titulo:m.titulo,unidad:m.unidad,frecuencia:m.frecuencia,n:m.n,inicio:m.inicio,fin:m.fin,
        uso:m.uso,origen:m.registro?"derivada":"eph",fuente:m.fuente,clave_original:null,_texto:norm([m.id,m.titulo,m.unidad,m.fuente,m.registro?.id_origen,m.uso?.titulo_origen,JSON.stringify(m.derivacion?.especificacion||{})].join(" "))}));
    }
    const query=norm(q).trim(),terms=query.split(/\s+/).filter(Boolean);
    const buckets=Array.from({length:13},()=>[]),vieja=new Date().getFullYear()-3;
    // v33: las series de otros países (IBGE, INE de Chile, BLS…) bajan en la lista salvo que la búsqueda nombre al país o al organismo
    const EXT=/\b(ibge|brasil|brazil|ine chile|chile|bls|eurostat|uruguay|paraguay|bolivia|m[eé]xico|inegi|dane|colombia|per[uú]|inei)\b/i;
    const extranjera=x=>EXT.test(String(x.fuente||"")+" "+String(x.catalogo||""))&&!/argentin|indec|bcra/i.test(String(x.fuente||""));
    const pideExterior=EXT.test(String(query||""));
    const conAPI=opt.origen==="api", usaCierre=opt.cierre||"";
    const auditoria=opt.inventario===true;
    const covered=x=>vigencia?.series[x.origen==="historia"?"original:"+x.clave_original:x.id];
    const incluir=(x,ficha)=>{
      if(auditoria&&x.origen==="derivada")return false;
      if(!usaCierre)return true;
      if(!ficha)return false;
      if(usaCierre==="alternativa")return ficha.par?.fin>x.fin;
      if(usaCierre==="nuevos")return !!ficha.api?.extra?.length;
      if(usaCierre==="revisadas")return ["revision","revision_previa"].includes(ficha.api?.control);
      if(usaCierre==="csv")return !!ficha.csv;
      if(usaCierre==="fob")return !!ficha.ica;
      if(usaCierre==="alertas_indec")return !!ficha.contraste_indec?.diferencias?.length;
      if(usaCierre==="suspendidas")return !!ficha.api?.suspendida;
      if(usaCierre.startsWith("csv_"))return ficha.csv?.resultado===usaCierre.slice(4);
      if(usaCierre==="fallo")return !!ficha.api?.sin_revalidar||ficha.api?.control==="sin_respuesta";
      if(usaCierre==="indec")return !!ficha.oficial;
      return ficha.estado===usaCierre;
    };
    dynamic.sort(order);
    // Fusión estable, con precedencia para identificadores y títulos exactos.
    for(let i=0,j=0;i<list.length||j<dynamic.length;){
      const x=j===dynamic.length||(i<list.length&&order(list[i],dynamic[j])<=0)?list[i++]:dynamic[j++];
      if(opt.frecuencia&&x.frecuencia!==opt.frecuencia&&x.uso?.destino!==opt.frecuencia)continue;
      if(conAPI?!covered(x)?.api?.extra?.length:opt.origen&&x.origen!==opt.origen)continue;
      if(query&&!terms.every(t=>x._texto.includes(t)))continue;
      if(dup?.de.has(x.id)&&x._id!==query)continue;
      if(emp&&x.origen==="masiva"&&(emp.utilidad.absorbidas[x.id]||emp.utilidad.no_viables[x.id])&&x._id!==query)continue;
      // Par de una serie principal (armonización): la plataforma ya la muestra; queda accesible por su identificador.
      if(opt.agrupar&&x.origen==="masiva"&&pares.has(x.id)&&x._id!==query)continue;
      const ficha=covered(x);
      if(!incluir(x,ficha))continue;
      // Los identificadores exactos conservan prioridad, incluso para una versión menos reciente.
      const mejor=ficha?.estado==="confirmada"||ficha?.par?.fin<x.fin;
      const anterior=ficha?.par?.fin>x.fin||ficha?.estado==="discontinuada";
      const inicial=auditoria&&!usaCierre&&!opt.origen&&!opt.frecuencia;
      const prioridad=inicial&&ficha?.oficial?(x.clave_original==="ipc"?0:1):inicial&&ficha?.api?.extra?.length?2:8;
      // v33: a igual coincidencia, las series con datos de los últimos 3 años van antes que las que terminaron hace décadas.
      const rank=!query?prioridad:x._id===query||x._clave===query?0:x._titulo===query?1:
        Math.min(12,(x._titulo.startsWith(query)?2:5)+(mejor?0:anterior?2:1)+(+String(x.fin||"").slice(0,4)>=vieja?0:4)+(extranjera(x)&&!pideExterior?3:0));
      buckets[rank].push(x);
    }
    const filtered=buckets[0].concat(...buckets.slice(1));
    const offset=Math.max(0,opt.offset||0),limit=Math.min(200,Math.max(1,opt.limit||20));
    const origenes={masiva:list.length-armonizadas,armonizada:armonizadas,original:dynamic.length-eph.length-guardadas.series.length,
      eph:eph.length,derivada:guardadas.series.length};
    if(directas){
      origenes.historia=dynamic.filter(x=>x.origen==="historia").length;
      origenes.original-=origenes.historia;
    }
    if(conAPI){origenes.api=vigencia?.resumen.ampliables||0;origenes.masiva-=origenes.api}
    const show=auditoria&&opt.todos?filtered:filtered.slice(offset,offset+limit);
    return {total:filtered.length,universo:list.length+dynamic.length-(auditoria?guardadas.series.length:0),armonizadas,origenes,
      items:show.map(({_texto,_titulo,_id,_clave,...x})=>{
        if(conAPI){const a=covered(x).api;x.origen="api";x.id="api:"+x.id;x.fin=a.hasta;x.n+=a.extra.length;}
        x.vigencia=cobertura(x.id);
        if(dup?.variantes.has(x.id))x.variantes=dup.variantes.get(x.id).slice();
        if(root.ECO_CLASIFICAR&&!auditoria&&x.origen!=="derivada"){
          const b=porId.get(x.id.replace(/^api:/,""));
          x.perfil=root.ECO_CLASIFICAR.ficha(x,b,keys?.[x.clave_original],report?.canonicas?.[x.id]?.meta?.vintage||(b?report?.masivo:report?.original));
        }
        return x;
      })};
  }
  async function serieUniversal(id){
    if(id.startsWith("api:"))return ampliada(id);
    if(id.startsWith("historia:")){
      const k=id.slice(9),r=await armonizacion(),z=r?.historia_api?.[k];
      const p=r?.detalle.find(x=>x.clave===k),h=p?.dictamen?.historia_api;
      if(!z||!h||!z.prefijo?.length||h.id!==p.id||r.original!==root.ECO_MANIF?.id||p.extension)throw Error("Historia directa sin certificación vigente");
      const original=await serieUniversal("original:"+k),m=original.meta;
      const filas=z.prefijo.map(([d,v])=>[d,v]);
      if(m.unidad!==p.unidad_original||m.frecuencia!==p.frecuencia_masiva||m.inicio!==h.inicio_comun||
         filas[0][0]!==h.desde||filas.at(-1)[0]!==h.hasta||h.hasta>=original.observaciones[0][0]||
         filas.length!==h.anteriores+h.nulos||filas.filter(x=>Number.isFinite(x[1])).length!==h.anteriores)
        throw Error("La historia y la serie original no corresponden a la misma ventana");
      const serie={meta:{...m,id,titulo:m.titulo+" · historia desde "+h.desde.slice(0,4),original:false,fuente:h.fuente,
        vintage:z.vintage,inicio:h.desde,n:m.n+h.anteriores,armonizacion:{politica:"api-directa-v1",clave:k,original:r.original,
          historia_api:{...h},nota:"Historia obtenida del mismo identificador de la API. Se preservan originales y faltantes. El archivo masivo se mantiene separado."}},
        observaciones:filas.concat(original.observaciones),procedencia:filas.map(([d])=>[d,"datosgob:"+h.id]).concat(original.procedencia)};
      root.ECO_NATIVO.preparar(serie);
      return serie;
    }
    if(id.startsWith("derivada:")){const {series,problema}=await estadoDerivadas(),z=series.find(z=>z.meta.id===id);if(!z)throw Error(problema||"Serie derivada no guardada en este navegador");return z;}
    if(id.startsWith("eph:")){const [prefix,k,rg,...rest]=id.split(":");if(rest.length||!root.ECO_NATIVO?.serieEPH||!root.EPH_SERIES)throw Error("Serie EPH no disponible");return root.ECO_NATIVO.serieEPH(root.EPH_SERIES,k,rg,root.ECO_MANIF?.id||null);}
    if(id.startsWith("original:")){const k=id.slice(9);if(!root.ECO_NATIVO?.desdeOriginal)throw Error("Adaptador original no disponible");return root.ECO_NATIVO.desdeOriginal(k,root.ECO_DATA?.[k],root.ECO_CAT?.series?.[k],root.ECO_META?.series?.[k],root.ECO_MANIF?.id);}
    return await canonica(id)||await serie(id);
  }
  return {buscar,serie,legacy,manifest,calidad,copiasDe,utilidadDe,empalmes,coincidencias,revisiones,armonizacion,canonica,cobertura,buscarUniversal,serieUniversal,registrarDerivada,derivadas,estadoDerivadas,eliminarDerivada,repararDerivadas,restaurarDerivadas};
}
if(typeof module==="object"&&module.exports)module.exports={crear,revisarEmpalmes,frecuenciaObservada,verificarFrecuencia,revisarConcepto,tituloLegible,CORRECCIONES_ROTULO};else root.ECO_MASIVO={crear,revisarEmpalmes};
})(typeof window!=="undefined"?window:globalThis);
