/* v32 · catálogo único: agrupación de copias idénticas del catálogo ampliado y títulos legibles.
   Catálogo sintético en memoria, sin red. */
"use strict";
const assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const g=globalThis;g.window=g;g.crypto??=require("node:crypto").webcrypto;
const {crear}=require("../acceso_masivo.js");
const sha=s=>createHash("sha256").update(s).digest("hex");
const serie=(id,titulo,grupo,extra={})=>({id,titulo,descripcion:extra.descripcion||titulo,frecuencia:"R/P1M",unidad:"Índice",n:120,inicio:"2016-04-01",fin:"2026-03-01",fuente:"INDEC",catalogo:"sspm",
  calidad:grupo?{coincidencia_valores:{grupo,cantidad:3}}:{},...extra});
const all=[
  serie("104.1_I2NG_2016_M_20","IPC-GBA. Nivel General. Base abr 2016","g1"),
  serie("101.1_I2NG_2016_M_22","IPC-GBA. Nivel General. Base dic 2016","g1"),
  serie("103.1_I2N_2016_M_19","IPC-GBA. Nivel General. Base abr 2016","g1"),
  serie("200.1_OTRA_M_1","IPC-GBA. Alimentos",null),
  serie("300.1_ID_M_1","demanda_global_consumo_priv",null,{descripcion:"consumo privado desestacionalizado, en millones de pesos de 1993 y Trimestral"})];
const raw=JSON.stringify(all),manifest={version:2,id:"b".repeat(64),archivos:{"catalogo.json":{bytes:Buffer.byteLength(raw),sha256:sha(raw)}}};
const fetcher=async url=>url.endsWith("manifiesto.json")?Response.json(manifest):new Response(raw);
(async()=>{
  let ok=0;const T=(nombre,cond)=>{assert.ok(cond,nombre);ok++;console.log("  ok    "+nombre);};
  const api=crear(undefined,fetcher);
  const sin=await api.buscarUniversal("ipc gba nivel"),con=await api.buscarUniversal("ipc gba nivel",{agrupar:true});
  T("sin agrupar se ven las 3 copias; agrupadas, una sola",sin.total===3&&con.total===1);
  T("la copia que queda es la de numeración más baja y lista las otras como variantes",con.items[0].id==="101.1_I2NG_2016_M_22"&&con.items[0].variantes.join()==="103.1_I2N_2016_M_19,104.1_I2NG_2016_M_20");
  T("una copia se sigue encontrando por su identificador exacto",(await api.buscarUniversal("104.1_i2ng_2016_m_20",{agrupar:true})).items.some(x=>x.id==="104.1_I2NG_2016_M_20"));
  const c=await api.copiasDe("103.1_I2N_2016_M_19");
  T("la ficha de una copia lleva a la canónica y a la otra variante",c.canonica==="101.1_I2NG_2016_M_22"&&c.variantes.length===2&&!c.variantes.includes("103.1_I2N_2016_M_19"));
  T("las series sin copias no cambian",(await api.buscarUniversal("alimentos",{agrupar:true})).total===1);
  const leg=(await api.buscar("consumo")).items[0];
  T("un título que es un identificador se muestra con la descripción oficial, sin la frecuencia pegada al final",leg.titulo==="Consumo privado desestacionalizado, en millones de pesos de 1993"&&leg.titulo_fuente==="demanda_global_consumo_priv");
  T("el identificador de la fuente sigue sirviendo para buscar",(await api.buscar("demanda_global_consumo_priv")).total===1);
  console.log(`${ok} pasaron, 0 fallaron`);
})().catch(e=>{console.error("FALLA",e.message);console.log("0 pasaron, 1 fallaron");process.exit(1);});
