/* Riesgo país diario: observación del proveedor, nunca cierre mensual ni dato de hoy inventado. */
(function(C){
"use strict";
const URL="https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais";
const hoy=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
C.riesgoDiarioUltimo=function(rows,fecha=hoy()){
  if(!Array.isArray(rows))return null;
  const m=new Map(),conflictos=new Set();
  for(const x of rows){const d=Array.isArray(x)?x[0]:x?.fecha,v=Array.isArray(x)?x[1]:x?.valor;
    if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>fecha||!Number.isFinite(v)||v<0||v>20000)continue;
    // v59: fecha de calendario válida sin crear un objeto Date por fila (la serie diaria tiene miles de observaciones)
    const y=+d.slice(0,4),mo=+d.slice(5,7),di=+d.slice(8,10);if(mo<1||mo>12||di<1||di>(mo===2?(y%4===0&&(y%100!==0||y%400===0)?29:28):[31,0,31,30,31,30,31,31,30,31,30,31][mo-1]))continue;
    if(m.has(d)&&m.get(d)!==v)conflictos.add(d);else m.set(d,v);
  }
  const ds=[...m.keys()].sort();const d=ds.at(-1);if(!d||conflictos.has(d))return null;
  return {fecha:d,valor:m.get(d),fuente:"ArgentinaDatos (EMBI de JP Morgan)"};
};
const base=()=>C.riesgoDiarioUltimo(window.ECO_NAT?.embi?.obs);
// v59: el último dato publicado se calcula la primera vez que se pide, no al cargar la página
let actual,calculado=false,intento=0,pendiente=null,estado="corte publicado";
const vigente=()=>{if(!calculado){actual=base();calculado=true;}return actual;};
C.riesgoDiarioEstado=()=>vigente()?{...actual,estado}:null;
// v32: la consulta en vivo sigue la misma preferencia que el dólar en vivo («Consultar la cotización en vivo al abrir la página»).
const vivoPermitido=()=>{try{return localStorage.getItem("ecoarg_dolar_vivo_auto")!=="no";}catch(e){return true;}};
C.riesgoDiarioConsultar=async function(forzar=false){
  if(pendiente)return pendiente;
  if(!forzar&&!vivoPermitido())return C.riesgoDiarioEstado();
  if(Date.now()-intento<300000)return C.riesgoDiarioEstado();
  intento=Date.now();
  pendiente=(async()=>{try{
    const res=await fetch(URL,{cache:"no-store",signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error("HTTP "+res.status);
    const x=C.riesgoDiarioUltimo(await res.json());
    if(!x||vigente()&&x.fecha<actual.fecha)throw Error("fuente incompleta o atrasada");
    actual=x;calculado=true;estado="último dato informado por la fuente";
  }catch(e){estado="consulta no disponible; último dato conservado";}
  return C.riesgoDiarioEstado();})();
  try{return await pendiente;}finally{pendiente=null;}
};
const fechaAR=d=>d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4);
C.pintarRiesgoDiario=function(){
  for(const e of document.querySelectorAll("[data-riesgo-diario]")){
    const v=C.riesgoDiarioEstado(),title=e.querySelector(".l"),num=e.querySelector(".v"),desc=e.querySelector(".d");
    if(!title||!num||!desc)continue;
    title.textContent="Riesgo país (EMBI)"+(v?", "+fechaAR(v.fecha):"");
    num.textContent=v?new Intl.NumberFormat("es-AR").format(v.valor)+" pb":"No disponible";
    // v34: texto corto en la tarjeta; el detalle de la fuente queda en el título emergente
    desc.textContent=v?(v.fecha===hoy()?"Dato de hoy. ":"Último dato informado. ")+"EMBI de JP Morgan, en puntos básicos":"No se sustituye por un cierre mensual.";
    desc.title=v?v.fuente+" · "+v.estado:"";
    // v77 · UX18: el mismo pie que las demás fichas (estado, fecha y procedencia), sin entrar al detalle
    let pie=e.querySelector(".pie"); if(!pie){pie=document.createElement("div");pie.className="pie";e.append(pie);}
    pie.innerHTML=v?'<b>Publicado</b> · '+fechaAR(v.fecha)+'<details><summary>Fuente y frecuencia</summary>diaria · ArgentinaDatos (EMBI de JP Morgan)</details>':"";
  }
};
C.tarjetaRiesgoDiario=()=>'<div class="tile extra" data-riesgo-diario><div class="l">Riesgo país (EMBI)</div><div class="v">–</div><div class="d">Consultando último dato disponible</div></div>';
C.actualizarRiesgoDiario=()=>{C.pintarRiesgoDiario();return C.riesgoDiarioConsultar().then(C.pintarRiesgoDiario);};
})(window.ECO);
