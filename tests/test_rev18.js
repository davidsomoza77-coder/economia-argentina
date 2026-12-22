// Nuevos recorridos del motor. Usa las bases reales comprimidas del paquete, sin red.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.resolve(__dirname,'..'),ctx={console,Math,Date,JSON,Number,String,Array,Object,Map,Set,Intl,TextEncoder,crypto:require('crypto').webcrypto,Uint8Array,Uint32Array,DataView,ArrayBuffer,RegExp,Promise,Error,TypeError};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['data.js','catalogo.js','datos_meta.js','manifiesto_datos.js','eph_series.js','nucleo_series.js', 'core.js','core2.js','core3.js','core4.js','core5.js','core6.js','core7.js','busqueda.js','estructura_datos.js','micro_laboratorio.js','esquemas.js','contrato.js','informes.js','registro.js','asistente.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
const E=ctx.ECO,SR=E.buildSeries(ctx.ECO_DATA);E.registrarEPH(SR,ctx.EPH_SERIES);const X={SR,CAT:ctx.ECO_CAT,DATA:ctx.ECO_DATA,META:ctx.ECO_META,MANIF:ctx.ECO_MANIF};const B=Object.fromEntries(['2024T2','2024T3','2024T4','2025T1','2025T2','2025T3','2025T4','2026T1','2026T2'].map(k=>[k,JSON.parse(fs.readFileSync(path.join(root,'microdatos','eph_'+k+'.json'),'utf8'))]));
const sp={y:'logIngreso',x:['edad','edad2','educacion','mujer'],q:['2026T2'],region:0,sexo:0,edadMin:18,edadMax:65,peso:'auto',se:'hc1',macro:null};let ok=0,fail=0;
async function T(n,f){try{assert(await f(),n);console.log('ok',n);ok++;}catch(e){console.log('FALLA',n,e.message);fail++;}}
(async()=>{
 const r=E.microEstimar(sp,B,SR,ctx.ECO_CAT);console.log('REAL EPH',JSON.stringify({error:r.error,n:r.n,nOriginal:r.nOriginal,nFiltrado:r.nFiltrado,r2:r.r2,coef:r.coeficientes}));
 await T('Mincer personalizado 2T2026: resultado finito y PONDIIO',()=>!r.error&&r.n>1000&&r.peso==='pondiio'&&r.inferencia&&r.coeficientes.length===5&&r.coeficientes.every(c=>Number.isFinite(c.b)&&Number.isFinite(c.ee)));
 await T('Contabilidad muestral',()=>r.nOriginal===B['2026T2'].ed.length&&r.nFiltrado-r.excluidos===r.n&&r.trimestres[0].efectivo===r.n);
 await T('Filtro región y sexo',()=>{const s={...sp,region:43,sexo:2,x:['edad','edad2','educacion']},z=E.microEstimar(s,B,SR,ctx.ECO_CAT);return !z.error&&z.n<r.n&&z.n>30});
 await T('Regresor constante se rechaza',()=>!!E.microEstimar({...sp,sexo:2},B,SR,ctx.ECO_CAT).error);
 await T('LPM de desocupación: universo PEA y PONDERA',()=>{const z=E.microEstimar({...sp,y:'desocupado',x:['edad','mujer']},B,SR,ctx.ECO_CAT);return !z.error&&z.peso==='pondera'&&z.warnings.some(w=>/probabilidad/.test(w));});
 await T('PONDIIO no se aplica silenciosamente a tasa laboral',()=>!!E.microEstimar({...sp,y:'desocupado',peso:'pondiio'},B,SR,ctx.ECO_CAT).error);
 await T('Macro con un corte se rechaza',()=>!!E.microEstimar({...sp,macro:'infm'},B,SR,ctx.ECO_CAT).error);
 const p=E.microEstimar({...sp,q:['2025T4','2026T1','2026T2'],macro:'infm'},B,SR,ctx.ECO_CAT);console.log('REAL POOL',JSON.stringify({error:p.error,n:p.n,r2:p.r2,coef:p.coeficientes,trimestres:p.trimestres}));
 await T('EPH + inflación trimestral: tres cortes reales y sin pseudo inferencia',()=>!p.error&&p.trimestres.length===3&&p.n>r.n&&!p.inferencia&&p.coeficientes.every(c=>c.ee===null&&c.p===null)&&p.trimestres.every(c=>Number.isFinite(c.macro)));
 await T('Macro faltante se rechaza',()=>!!E.microEstimar({...sp,q:['2025T4','2026T1','2026T2'],macro:'inexistente'},B,SR,ctx.ECO_CAT).error);
 await T('Filtro inválido',()=>!!E.microEstimar({...sp,edadMin:90,edadMax:20},B,SR,ctx.ECO_CAT).error);
 await T('Sin microfilas en salida',()=>!('X'in p)&&!('Y'in p)&&!('W'in p)&&JSON.stringify(p).length<10000);
 const query=async q=>E.asistente(q,X,{});
 await T('IPC acumulado: índice extremo con mes base',async()=>{const z=await query('inflación acumulada desde enero de 2026 hasta octubre de 2026'),s=z.evidencias[0]?.salida,i=SR.idx.indexOf(E.mi('2025-12')),j=SR.idx.indexOf(E.mi('2026-10'));console.log('IPC',z.estado,z.texto);return z.estado==='listo'&&Math.abs(s.valor-(SR.S.ipc.v[j]/SR.S.ipc.v[i]-1)*100)<1e-10});
 await T('IPC futuro no sustituye último dato',async()=>{const z=await query('inflación acumulada desde enero de 2026 hasta diciembre de 2027');return z.estado==='error'});
 await T('Conversión TNA: resultado independiente',async()=>{const z=await query('Convertir TNA 30% a TEA, 30 días, base 365'),s=z.evidencias[0]?.salida;console.log('TASA',z.estado,z.texto);return z.estado==='listo'&&Math.abs(s.tea-((1+.30*30/365)**(365/30)-1)*100)<1e-10});
 await T('TNA decimal',async()=>{const z=await query('Convertir TNA 30,5% a TEA, 30 días, base 365');return z.estado==='listo'&&z.evidencias[0].salida.tna===30.5});
 await T('Conversión sin plazo pide precisión',async()=> (await query('convertir TNA 30% a TEA')).estado==='pregunta');
 await T('Solow: valor independiente',async()=>{const z=await query('Calcular Solow ahorro 16% poblacion 1% depreciacion 5% tecnologia 1.5% capital 40%');console.log('SOLOW',z.estado,z.texto);return z.estado==='listo'&&Math.abs(z.evidencias[0].salida.ks-(.16/(.01+.05+.015+.01*.015))**(1/.6))<1e-10});
 await T('Presupuesto: guía sin acceso a datos privados',async()=>{const z=await query('simulá devaluación de 20% en mi presupuesto');return z.estado==='listo'&&z.evidencias[0].salida.destino==='empresas'&&/No se leyó/.test(z.texto)});
 await T('Constructor EPH: guía',async()=>{const z=await query('abrir constructor EPH');return z.estado==='listo'&&z.evidencias[0].salida.destino==='eph'});
 await T('Pronóstico respeta horizonte',()=>E.planificarReglas('pronosticá inflación por 3 meses',X).pasos[0].argumentos.horizonte===3);
 console.log(`${ok} pasaron, ${fail} fallaron`);process.exit(fail?1:0);
})();
