// Etapa 4 · un solo núcleo de cálculo. La malla mensual (core6.js) y la frecuencia original (motor_nativo.js) transforman y
// agregan las mismas series con nucleo_series.js: esta prueba compara sus resultados caso por caso y verifica que ambos lo usen.
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=process.argv[2]||path.resolve(__dirname,"..");
const ctx={console,Math,Date,JSON,Number,String,Array,Object,Map,Set,isFinite,isNaN,parseFloat,parseInt,Error,TypeError,RangeError,Intl,Symbol,Promise,Uint8Array,TextEncoder,TextDecoder,structuredClone};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
for(const f of (fs.existsSync(path.join(ROOT,"nucleo_series.js"))?["nucleo_series.js"]:[]).concat(["data.js","catalogo.js","core.js","core2.js","core3.js","core4.js","core5.js","core6.js"]))vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),ctx,{filename:f});
const E=ctx.ECO,N=require(path.join(ROOT,"motor_nativo.js")),NUn=require(path.join(ROOT,"nucleo_series.js")),NUm=ctx.ECO_NUCLEO;
// Los dos calendarios tienen que pasar por el núcleo: se cuentan las llamadas.
const usos={malla:0,nativo:0};for(const [nu,k] of [[NUm,"malla"],[NUn,"nativo"]])for(const fn of ["transformar","agregar"]){const o=nu[fn];nu[fn]=(...a)=>{usos[k]++;return o(...a)};}
let rnd=7;const r=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
const res=[];const near=(a,b)=>a===b||(a!=null&&b!=null&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)));
function caso(nombre,f,n,gen){
 const v=Array.from({length:n},(_,i)=>gen(i));
 // malla: mensual desde ene 2017; trimestral en los meses de cierre
 const malla=f==="M"?v:Array.from({length:n*3},(_,i)=>i%3===2?v[(i-2)/3]:null);
 const fechas=v.map((_,i)=>{const m=f==="M"?i:i*3;return `${2017+Math.floor(m/12)}-${String(m%12+1).padStart(2,"0")}-01`});
 const s={meta:{frecuencia:f==="M"?"R/P1M":"R/P3M",estructura:"serie_temporal"},observaciones:fechas.map((d,i)=>[d,v[i]])};
 for(const tr of ["niv","vp","vi","dif","dlog","log","b100"]){
  const a=E.transformar(malla,tr,f,{base:tr==="b100"?malla.findIndex(x=>x!=null&&Number.isFinite(x)&&x!==0):null});
  const am=f==="M"?a:a.filter((_,i)=>i%3===2);
  const b=N.transformar(s,tr).map(z=>z[1]);
  const dif=am.map((x,i)=>near(x,b[i])?null:[fechas[i],x,b[i]]).filter(Boolean);
  res.push([nombre+" · "+tr,dif.length,dif.slice(0,2)]);
 }
 if(f==="M"){ // agregación mensual → trimestral
  const idx=v.map((_,i)=>2017*12+i);
  for(const [rc,rn] of [["suma","suma"],["prom","media"],["fin","cierre"],["comp","compuesta_pct"]]){
   const SR={idx,S:{x:{v,f:"M",n:"x",u:"%",agg:rc}}};
   let a;try{a=E.aTrimestral("x",SR,{series:{}}).v.filter((_,i)=>i%3===2);}catch(e){a=String(e.message)}
   let b;try{b=N.convertir(s,"R/P3M",rn).observaciones.map(z=>z[1]);}catch(e){b=String(e.message)}
   const dif=Array.isArray(a)&&Array.isArray(b)?a.map((x,i)=>near(x,b[i])?null:[i,x,b[i]]).filter(Boolean):[[a,b]];
   res.push([nombre+" · M→T "+rn,dif.length,dif.slice(0,2)]);
  }
 }
}
caso("mensual positiva","M",60,i=>100*Math.exp(i*0.02)*(1+0.1*r()));
caso("mensual con faltantes","M",60,i=>i%11===5?null:100+10*r());
caso("mensual con ceros y negativos","M",48,i=>i%7===0?0:(r()-0.5)*20);
caso("trimestral","T",30,i=>200+i*3+5*r());
caso("trimestral con faltantes y ceros","T",30,i=>i%9===4?null:i%10===0?0:50+10*r());
// Deflactación: misma serie en pesos, mensual y trimestral, con y sin el rezago de un mes de los ingresos de la EPH.
{const n=48,ipcV=Array.from({length:n},(_,i)=>100*Math.exp(i*0.03)*(1+0.01*r())),idx=Array.from({length:n},(_,i)=>2017*12+i),SR={idx,S:{ipc:{v:ipcV}}};
 const fecha=i=>`${2017+Math.floor(i/12)}-${String(i%12+1).padStart(2,"0")}-01`;
 const ipcS={meta:{id:"ipc",frecuencia:"R/P1M"},observaciones:ipcV.map((v,i)=>[fecha(i),v])};
 for(const [f,rez] of [["M",0],["T",0],["T",1]]){
  const v=f==="M"?Array.from({length:n},()=>1000*(1+r())):Array.from({length:n},(_,i)=>i%3===2?1000*(1+r()):null);
  const a=E.deflactar(v,f,SR,{rezago:rez}).v,pos=f==="M"?v.map((_,i)=>i):v.map((_,i)=>i).filter(i=>i%3===2);
  const s={meta:{id:"x",frecuencia:f==="M"?"R/P1M":"R/P3M",unidad:"Millones de pesos"},observaciones:pos.map(i=>[fecha(f==="M"?i:i-2),v[i]])};
  const b=N.deflactar(s,ipcS,{rezagoMeses:rez}).observaciones.map(z=>z[1]);
  const dif=pos.map((i,k)=>near(a[i],b[k])?null:[i,a[i],b[k]]).filter(Boolean);
  res.push([`deflactación ${f==="M"?"mensual":"trimestral"}${rez?" con el rezago de los ingresos de la EPH":""}`,dif.length,dif.slice(0,2)]);
 }
 const regla=["Millones de pesos","$ por mes","Millones de dólares","$ por US$","Índice 2004=100","Millones de pesos a precios de 2004"].map(u=>E.deflactable(u).ok===N.deflactable(u).ok&&E.deflactable(u).ok===["Millones de pesos","$ por mes"].includes(u));
 res.push(["la misma regla decide qué series se deflactan en los dos calendarios",regla.every(Boolean)?0:1,[regla]]);
}
res.push(["los dos calendarios calculan con nucleo_series.js",usos.malla>0&&usos.nativo>0?0:1,[usos]]);
let malos=0;for(const [n,k,ej] of res){if(k)malos++;console.log((k?"  FALLA ":"  ok    ")+n+(k?" → "+k+" diferencias "+JSON.stringify(ej):""));}
console.log(`${res.length-malos} pasaron, ${malos} fallaron.`);
process.exit(malos?1:0);
