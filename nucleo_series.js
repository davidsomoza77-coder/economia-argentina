/* Núcleo único de cálculo de series (etapa 4 del plan de integración).
   Variaciones, diferencias, logaritmos, índices base 100, sumas y promedios móviles, capitalización de tasas y agregación de un
   grupo de períodos. Lo usan los dos calendarios de la plataforma: la malla mensual (core6.js) y la frecuencia original de cada
   serie (motor_nativo.js). Cada calendario solo resuelve qué observación es la anterior y qué períodos forman un grupo; la cuenta
   es siempre esta, así una misma transformación no puede dar resultados distintos según la sección. */
(function(root){"use strict";
const fin=x=>typeof x==="number"&&Number.isFinite(x);
const TRANSFORMACIONES=["niv","log","vp","vi","dif","difa","dlog","b100","sm12","pm12","pm3"];
const REGLAS=["suma","media","cierre","compuesta_pct"];

/* Base del índice = 100: el primer valor distinto de cero desde «desde». Tiene que ser positiva: con base negativa el índice
   invierte el signo y no se calcula. */
function baseIndice(valores,desde=0){for(let k=Math.max(0,desde);k<valores.length;k++)if(fin(valores[k])&&valores[k]!==0)return valores[k];return null;}

/* valores: observaciones en orden; anterior(i, anual) devuelve la posición del período anterior (o del mismo período del año
   anterior) o −1; ventana(i, meses) devuelve las posiciones que forman la ventana móvil o null. */
function transformar(valores,tr,anterior,opt={}){
 if(!TRANSFORMACIONES.includes(tr))throw Error("Transformación desconocida: "+tr);
 const base=opt.base;
 return valores.map((x,i)=>{
  if(!fin(x))return null;
  let r=null;
  if(tr==="niv")r=x;
  else if(tr==="log")r=x>0?Math.log(x):null;
  else if(tr==="vp"||tr==="vi"){const j=anterior(i,tr==="vi"),a=j>=0?valores[j]:null;r=fin(a)&&a!==0?(x/a-1)*100:null;}
  else if(tr==="dlog"){const j=anterior(i,false),a=j>=0?valores[j]:null;r=fin(a)&&a>0&&x>0?100*(Math.log(x)-Math.log(a)):null;}
  else if(tr==="dif"||tr==="difa"){const j=anterior(i,tr==="difa"),a=j>=0?valores[j]:null;r=fin(a)?x-a:null;}
  else if(tr==="b100")r=fin(base)&&base>0?x/base*100:null;
  else{
   const pos=opt.ventana?opt.ventana(i,tr==="pm3"?3:12):null;
   if(pos&&pos.length){let acc=0,ok=true;for(const j of pos){const z=valores[j];if(j<0||!fin(z)){ok=false;break;}acc+=z;}r=ok?(tr==="sm12"?acc:acc/pos.length):null;}
  }
  return fin(r)?r:null;
 });
}

/* Capitaliza variaciones porcentuales de períodos consecutivos. Los factores se multiplican sumando logaritmos con compensación,
   para no desbordar antes de compensarse. */
function capitalizar(valores){
 if(valores.some(v=>v< -100))throw Error("Variación inferior a -100%");
 if(valores.includes(-100))return -100;
 let suma=0,correccion=0;
 for(const v of valores){const log=v<=-50?Math.log((100+v)/100):Math.log1p(v/100),y=log-correccion,t=suma+y;correccion=(t-suma)-y;suma=t;}
 const r=Math.expm1(suma)*100;
 if(!Number.isFinite(r))throw Error("Capitalización no finita");
 return r;
}

/* Valor de un grupo de períodos (por ejemplo, los 3 meses de un trimestre). Si falta alguno, el grupo queda sin dato. */
function agregar(valores,regla){
 if(!REGLAS.includes(regla))throw Error("Regla de agregación desconocida: "+regla);
 if(!valores.length||!valores.every(fin))return null;
 const v=regla==="suma"?valores.reduce((a,b)=>a+b,0):regla==="media"?valores.reduce((a,b)=>a+b,0)/valores.length:regla==="cierre"?valores.at(-1):capitalizar(valores);
 if(!Number.isFinite(v))throw Error("Resultado no finito");
 return v;
}

/* ---------- Deflactación: una sola regla y un solo cálculo para toda la plataforma ---------- */
const sinTildes=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
/* Se descuenta la inflación solo de series en pesos corrientes. Devuelve {ok, motivo}. */
function deflactable(unidad,titulo){
 const u=sinTildes(unidad).replace(/us\$|u\$s/g,"usd");
 const EXT=/\busd\b|\bdolar(es)?\b|\beuros?\b|\b(eur|brl|clp|uyu|pyg|bob|pen|cop|mxp|mxn|cny|gbp|jpy|chf|cad|aud)\b/, PES=/\$|\bpesos?\b|\bars\b/;
 if(!u)return {ok:false,motivo:"La serie no declara su unidad."};
 if(/%|porcentaje|\btasa\b|\bpuntos?\b|\bpp\b|\bpb\b|indice|=\s*100|\bbase\b|coeficiente|ratio|logaritmo|variacion/.test(u))return {ok:false,motivo:"Es un índice, una tasa o un porcentaje: no está en pesos."};
 const [a,b]=u.split(/\s*(?:\/|\bpor\b)\s*/);
 if(b!==undefined&&(EXT.test(a)||PES.test(a))&&(EXT.test(b)||PES.test(b)))return {ok:false,motivo:"Es un precio entre monedas: para un tipo de cambio real usá el índice de tipo de cambio real multilateral."};
 if(EXT.test(u))return {ok:false,motivo:"Está en moneda extranjera: el IPC mide la inflación en pesos."};
 if(/constantes?|precios de \d{4}|\bde \d{4}\b|\bars de\b|\$ de\b/.test(u))return {ok:false,motivo:"Ya está en pesos constantes."};
 // Algunas fuentes declaran «pesos» en series que su propio título describe como variación o índice: se tratan como no monetarias.
 if(PES.test(u)&&/variacion (inter)?anual|variacion porcentual|\(%\)|en porcentaje|^indice|coeficiente de engel/.test(sinTildes(titulo)))return {ok:false,motivo:"La fuente declara pesos, pero el título indica una variación o un índice."};
 if(PES.test(u))return {ok:true,motivo:null};
 return {ok:false,motivo:"No es una serie en pesos."};
}
/* Los ingresos de la EPH se declaran por el mes anterior a la entrevista: su deflactor se corre un mes hacia atrás. */
const REZAGO_INGRESOS_EPH=1;
/* Meses (índice año·12+mes) que cubre un período que empieza en el mes «inicio», con «meses» de largo y el rezago dado. */
function mesesDelPeriodo(inicio,meses,rezago=0){return Array.from({length:Math.max(1,meses)},(_,k)=>inicio+k-rezago);}
/* Nivel del IPC del período: promedio de sus meses, solo si están todos y son positivos. */
function nivelPeriodo(ipcMes,meses){let acc=0;for(const m of meses){const x=ipcMes(m);if(!fin(x)||x<=0)return null;acc+=x;}return acc/meses.length;}
/* Valor en pesos del período base: x × IPC(base) / IPC(t). */
function deflactar(valores,deflactor,posBase){
 const b=deflactor[posBase];if(!fin(b)||b<=0)return valores.map(()=>null);
 return valores.map((x,i)=>fin(x)&&fin(deflactor[i])&&deflactor[i]>0?x*b/deflactor[i]:null);
}

/* ---------- Desestacionalización clásica (v35) ----------
   Método de razón (o diferencia) a la media móvil: media móvil centrada de orden s (2×s si s es par), factor estacional de cada
   período del año como promedio de las razones disponibles, normalizado para que promedien 1 (o 0 si es aditivo).
   Multiplicativo si todos los valores son positivos; si no, aditivo. Requiere al menos 3 años completos.
   valores: observaciones consecutivas; estacion(i): período del año (0..s-1) de la observación i; s: 12 o 4. */
function desestacionalizar(valores,estacion,s){
 if(s!==12&&s!==4)throw Error("La desestacionalización se aplica a series mensuales o trimestrales.");
 const n=valores.length,validos=valores.filter(fin);if(validos.length<3*s)throw Error("Hacen falta al menos "+(3*s)+" observaciones para desestacionalizar.");
 const mult=validos.every(v=>v>0),h=s/2,mm=valores.map((_,i)=>{if(i-h<0||i+h>=n)return null;let acc=0;for(let k=-h;k<=h;k++){const z=valores[i+k];if(!fin(z))return null;acc+=(k===-h||k===h)?z/2:z;}return acc/s;});
 const suma=Array(s).fill(0),cant=Array(s).fill(0);
 valores.forEach((x,i)=>{if(fin(x)&&fin(mm[i])&&(!mult||mm[i]>0)){const e=estacion(i);suma[e]+=mult?x/mm[i]:x-mm[i];cant[e]++;}});
 if(cant.some(c=>c===0))throw Error("No hay datos suficientes para estimar el factor de todos los períodos del año.");
 let f=suma.map((v,e)=>v/cant[e]);const prom=f.reduce((a,b)=>a+b,0)/s;f=f.map(v=>mult?v/prom:v-prom);
 return {tipo:mult?"multiplicativo":"aditivo",factores:f,valores:valores.map((x,i)=>fin(x)?(mult?x/f[estacion(i)]:x-f[estacion(i)]):null)};
}

const api={TRANSFORMACIONES,REGLAS,baseIndice,transformar,capitalizar,agregar,deflactable,REZAGO_INGRESOS_EPH,mesesDelPeriodo,nivelPeriodo,deflactar,desestacionalizar};
if(typeof module==="object"&&module.exports)module.exports=api;
root.ECO_NUCLEO=api;
})(typeof window!=="undefined"?window:globalThis);
