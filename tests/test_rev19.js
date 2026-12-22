// Nuevos recorridos del motor. Usa las bases reales comprimidas del paquete, sin red.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.resolve(__dirname,'..'),ctx={console,Math,Date,JSON,Number,String,Array,Object,Map,Set,Intl,TextEncoder,crypto:require('crypto').webcrypto,Uint8Array,Uint32Array,DataView,ArrayBuffer,RegExp,Promise,Error,TypeError};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['data.js','catalogo.js','datos_meta.js','manifiesto_datos.js','eph_series.js','nucleo_series.js', 'core.js','core2.js','core3.js','core4.js','core5.js','core6.js','core7.js','busqueda.js','estructura_datos.js','micro_laboratorio.js','esquemas.js','contrato.js','informes.js','registro.js','asistente.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
const E=ctx.ECO,SR=E.buildSeries(ctx.ECO_DATA);E.registrarEPH(SR,ctx.EPH_SERIES);const X={SR,CAT:ctx.ECO_CAT,DATA:ctx.ECO_DATA,META:ctx.ECO_META,MANIF:ctx.ECO_MANIF};const B=Object.fromEntries(['2024T2','2024T3','2024T4','2025T1','2025T2','2025T3','2025T4','2026T1','2026T2'].map(k=>[k,JSON.parse(fs.readFileSync(path.join(root,'microdatos','eph_'+k+'.json'),'utf8'))]));
const sp={y:'logIngreso',x:['edad','edad2','educacion','mujer'],q:['2026T2'],region:0,sexo:0,edadMin:18,edadMax:65,peso:'auto',se:'hc1',macro:null};let ok=0,fail=0;
async function T(n,f){try{assert(await f(),n);console.log('ok',n);ok++;}catch(e){console.log('FALLA',n,e.message);fail++;}}
(async()=>{
const est=o=>E.microEstimar({...sp,...o},B,SR,ctx.ECO_CAT);
const logit=est({metodo:'logit',y:'desocupado'}),probit=est({metodo:'probit',y:'activo'});
const emit=(id,r)=>console.log('CONTRASTE '+id+' '+JSON.stringify(r));emit('logit',logit);emit('probit',probit);
await T('Logit desocupación, PEA, PONDERA',()=>!logit.error&&logit.n===20668&&logit.peso==='pondera'&&logit.inferencia&&logit.coeficientes.every(c=>Number.isFinite(c.b)&&Number.isFinite(c.ee))&&logit.extra.clase0+logit.extra.clase1===logit.n);
await T('Probit participación, población edad filtrada',()=>!probit.error&&probit.n===28197&&probit.inferencia&&probit.extra.proporcion>0&&probit.extra.proporcion<1);
await T('Marginal discreto mujer y derivada de edad; no reportar derivada aislada edad²',()=>Number.isFinite(logit.coeficientes[1].efectoMarginal)&&logit.coeficientes[2].efectoMarginal===undefined&&Number.isFinite(logit.coeficientes[4].efectoMarginal));
await T('Odds ratio logit exp(beta); no odds ratio probit',()=>Math.abs(logit.coeficientes[4].oddsRatio-Math.exp(logit.coeficientes[4].b))<1e-12&&probit.coeficientes.every(c=>c.oddsRatio===undefined));
await T('Predicción media de logit respeta proporción observada',()=>Math.abs(logit.trimestres[0].observado-logit.trimestres[0].ajustado)<1e-8);
await T('Rechaza dependiente continua para logit',()=>!!est({metodo:'logit'}).error);
await T('Rechaza dependiente binaria para cuantil',()=>!!est({metodo:'cuantil',y:'desocupado'}).error);
await T('Rechaza cuantil fuera de dominio',()=>!!est({metodo:'cuantil',tau:1}).error);
await T('Rechaza cuantiles agrupando cortes',()=>!!est({metodo:'cuantil',q:['2026T1','2026T2']}).error);
await T('No simula errores por aglomerado no implementados para logit',()=>!!est({metodo:'logit',y:'activo',se:'cluster'}).error);
await T('Rechaza variables laborales que definen resultado binario',()=>!!est({metodo:'logit',y:'desocupado',x:['activo','ocupado']}).error);
await T('Rechaza efectos fijos no implementados para probit',()=>!!est({metodo:'probit',y:'activo',efRegion:true}).error);
for(const tau of [.25,.5,.75]){const q=est({metodo:'cuantil',tau});emit('q'+tau,q);await T('Cuantil '+tau+' real: convergencia y sin inferencia',()=>!q.error&&q.n===15374&&q.extra.tau===tau&&q.extra.perdida>0&&!q.inferencia&&q.coeficientes.every(c=>c.ee===null&&c.p===null));}
const fe=est({q:['2025T4','2026T1','2026T2'],efRegion:true,efTrimestre:true,interaccion:true});emit('fe',fe);
await T('MCO cortes repetidos con efectos fijos e interacción',()=>!fe.error&&fe.n===45169&&fe.coeficientes.length===13&&fe.referencias['Región']===1&&fe.referencias['Trimestre']==='2025T4'&&!fe.inferencia);
await T('Macro nacional colineal con efectos fijos temporales',()=>/colineal/.test(est({macro:'infm',q:['2025T4','2026T1','2026T2'],efTrimestre:true}).error));
await T('Efectos fijos regionales no se estiman con una sola región',()=>!!est({region:1,efRegion:true}).error);
await T('Interacción requiere efectos principales',()=>!!est({interaccion:true,x:['edad','mujer']}).error);
const pool=est({metodo:'logit',y:'desocupado',q:['2025T4','2026T1','2026T2'],macro:'infm'});
await T('Logit en cortes repetidos: sin inferencia',()=>!pool.error&&!pool.inferencia&&pool.coeficientes.every(c=>c.ee===null&&c.p===null));
await T('Sin microfilas ni probabilidades individuales en la exportación',()=>JSON.stringify(pool).length<12000&&!('X'in pool)&&!('Y'in pool)&&!('fit'in pool));
await T('Separación sintética no produce coeficientes publicados',()=>{let b={};for(const k of Object.keys(B['2026T2']))b[k]=B['2026T2'][k].slice(0,100);b.ed=Array.from({length:100},(_,i)=>20+i%40);b.sx=Array.from({length:100},(_,i)=>i%2+1);b.es=b.sx.map(v=>v===1?1:2);b.w=Array(100).fill(1);return !!E.microEstimar({...sp,metodo:'logit',y:'desocupado',x:['mujer'],peso:'none'}, {'2026T2':b},SR,ctx.ECO_CAT).error;});
console.log(`${ok} pasaron, ${fail} fallaron`);process.exit(fail?1:0);
})();
