// v27 · módulos (UX-38 a UX-44): especificación econométrica por variable, menú de econometría por objetivo, EPH por fenómeno,
// biblioteca de modelos y simulador en capas. Reordena lo que ya calculan los demás archivos; no agrega estimadores.
{
const A = window.APP, { E, $, esc, SR, nf } = A;
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ---------- 1 y 2. Regresores con transformación propia y «Estimar»: en analisis.js (v65) ---------- */
window.ECO_ANALISIS.correr("regresores", { $, A, E, SR, esc });

/* ---------- 3. Microdatos EPH por fenómeno: en empleo.js (v68) ---------- */
window.ECO_EMPLEO.correr("fenomenos", { $, A, esc, nf });

/* ---------- 4. Coyuntura por temas: en panorama.js (v66) ---------- */
window.ECO_PANORAMA.correr("temas", { $, A, E, SR, nf });

/* ---------- 5. Biblioteca de modelos con fichas y deuda en capas → simulacion.js (v63) ---------- */
window.ECO_SIM.correr("biblioteca", { A, $, E, SR, esc, norm });

/* ---------- 6. Release de datos y ficha de cada indicador (revisión 14, punto 163) ----------
   El encabezado muestra la fecha del release (cuándo se armó el paquete), no el último período del índice. Cada indicador del
   panorama muestra su período observado, frecuencia, fuente y condición (publicado, calculado, estimado o parcial). */
(() => {
  const CAT = new Map(E.catalogoSeries(SR, window.ECO_DATA, window.ECO_CAT).filter(r => r.key).map(r => [r.key, r]));
  const ORG = { indec: "INDEC", datosgob: "datos.gob.ar", bcra: "BCRA", bcracamb: "BCRA", argdatos: "ArgentinaDatos", fred: "FRED", manual: "carga manual" };
  const fuenteRaw = k => { const m = ((window.ECO_META || {}).series || {})[k], r = CAT.get(k);
    if (m && m.origen && m.origen.length) return [...new Set(m.origen.map(o => { const p = String(o.fuente).split(":")[0]; return ORG[p] || (/^bcra/i.test(p) ? "BCRA" : /^indec/i.test(p) ? "INDEC" : /^(arca|afip)/i.test(p) ? "ARCA" : /^fred/i.test(p) ? "FRED" : p); }))].join(" y ");  // v34.1: nunca el nombre interno de un archivo
    return r && r.fuente ? r.fuente : "carga manual"; };
  A.fichaIndicador = k => {
    const r = CAT.get(k); if (!r) return { estado: "No disponible", periodo: "No disponible", frecuencia: "", fuente: "" };
    const deps = (r.dep ? [].concat(r.dep) : []).filter(d => SR.S[d] && SR.S[d].raw).map(d => SR.S[d].raw);
    const fuente = r.derivada ? (deps.length ? "calculado con " + [...new Set(deps.map(fuenteRaw))].join(" y ") : "calculado por la plataforma") : fuenteRaw(r.raw);
    const i=SR.idx.indexOf(r.hasta); const fiscal=/^(rprimp|rfinp|intp|ivap|ganp|dexp|aporp|recp|pib|pibusd|pibpc|pibpcp|pibpcr)$/.test(k); const estimado=fiscal&&[0,3,6,9].some(j=>E.PIB_EST?.[i-j]); const parcial=r.parcial&&r.parcial.per===Math.floor(r.hasta/12)+"-"+String(r.hasta%12+1).padStart(2,"0"); const estado = estimado||r.imp ? "Estimado" : parcial ? "Parcial" : r.derivada ? "Calculado" : "Publicado";
    return { estado, periodo: r.f === "T" ? E.labQ(r.hasta - 1) : E.lab(r.hasta), frecuencia: r.f === "T" ? "trimestral" : "mensual", fuente, parcial: r.parcial, estimado };
  };
  const pie = k => { const f = A.fichaIndicador(k); const p=f.parcial; const n=window.ECO_CAT?.[k]?.parcial?.n; return `<div class="pie" data-k="${esc(k)}"><b>${esc(f.estado)}</b> · ${esc(f.periodo)}${p&&f.estado!=="Parcial"?`<small>Dato parcial de ${esc(/^\d{4}-\d{2}$/.test(p.per)?E.lab(E.mi(p.per)):String(p.per))}: ${esc(Number.isFinite(p.v)?new Intl.NumberFormat("es-AR",{maximumFractionDigits:Math.abs(p.v)>=100?1:2}).format(p.v):"sin valor")}${/^\d{4}-\d{2}-\d{2}$/.test(String(p.corte||""))?esc(", con datos hasta el "+p.corte.slice(8,10)+"/"+p.corte.slice(5,7)):""}${Number.isInteger(n)?esc(" ("+n+(n===1?" observación)":" observaciones)")):""}</small>`:""}${f.estimado?"<small>Incluye PIB estimado; no es un cociente definitivo.</small>":""}<details><summary>Fuente y frecuencia</summary>${esc(f.frecuencia)} · ${esc(f.fuente)}</details><button type="button" class="lnk" data-indicador="${esc(k)}">Ver serie</button></div>`; };
  const IB = () => (window.ECO_MERC || {}).indicesBolsa, mvOk = () => { const x = IB(); return !!(x && (x.filas || []).some(f => f.simbolo === "MMSCI" && isFinite(f.cierre))); };
  let CLAVES = ["infm", "emaea", "desoc", "pob", "res", "embi", "merval", "rprimp"];  // v34.3: orden de las tarjetas del Panorama (sin cierre del MERVAL, va el tipo de cambio real)
  const pieMerval = () => { const x = IB(), r = x.rueda; return `<div class="pie" data-k="merval"><b>Publicado</b> · cierre del ${esc(r.slice(8, 10) + "/" + r.slice(5, 7) + "/" + r.slice(0, 4))}<details><summary>Fuente y frecuencia</summary>diaria · BYMA (datos públicos de open.bymadata.com.ar). La plataforma guarda el cierre de cada rueda desde diciembre de 2026.</details><button type="button" class="lnk" data-indicador="merval">Ver en Mercados</button></div>`; };
  // La pobreza sale de los microdatos de la EPH (cálculo de la plataforma): su pie y su enlace llevan a Microdatos.
  const piePob = () => { const P = window.EPH_POB, q = P && P.q ? P.q[P.q.length - 1] : ""; return `<div class="pie" data-k="pob"><b>Calculado</b> · ${esc(q.replace(/^(\d{4})T(\d)$/, "$2T$1"))}<details><summary>Fuente y frecuencia</summary>trimestral · calculado con los microdatos de la EPH (INDEC)</details><button type="button" class="lnk" data-indicador="pob">Ver en Empleo e ingresos</button></div>`; };
  // Minigráfico de los últimos 24 datos de cada indicador, para leer la tendencia de un vistazo.
  const spark = k => {
    let v = [];
    if (k === "pob") { const P = window.EPH_POB; v = P && P.nat ? P.nat.map(r => r.p).slice(-12) : []; }
    else if (k === "merval") { const h = ((IB() || {}).hist || {}).MMSCI; v = h ? h.v.slice(-24) : []; }
    else if (SR.S[k]) { const s = SR.S[k].v; for (let i = s.length - 1; i >= 0 && v.length < 24; i--) if (s[i] != null) v.unshift(s[i]); }
    if (v.length < 3) return "";
    const lo = Math.min(...v), hi = Math.max(...v), w = 88, h = 30, sx = w / (v.length - 1), sy = hi > lo ? (h - 6) / (hi - lo) : 0;
    const pts = v.map((y, j) => (j * sx).toFixed(1) + "," + (h - 3 - (y - lo) * sy).toFixed(1));
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="0,${h} ${pts.join(" ")} ${w},${h}" class="area"/><polyline points="${pts.join(" ")}" class="linea"/><circle cx="${w}" cy="${pts[pts.length - 1].split(",")[1]}" r="2.6" class="punto"/></svg>`;
  };
  A.sparkIndicador = k => spark(k); A.pieIndicador = k => k === "pob" ? piePob() : pie(k);  // v34.1: mismas piezas para todas las tarjetas
  const coy = A.OBR.coy;
  A.OBR.coy = () => { coy(); CLAVES[6] = mvOk() ? "merval" : "itcrm"; $("coyTiles").querySelectorAll(".tile").forEach((t, i) => { if (CLAVES[i] && !t.querySelector(".spark")) { const sp = spark(CLAVES[i]), v = t.querySelector(".v"); if (sp && v) { const fila = document.createElement("div"); fila.className = "vfila"; v.before(fila); fila.append(v); fila.insertAdjacentHTML("beforeend", sp); } }
    if (CLAVES[i] && !t.hasAttribute("data-riesgo-diario") && !t.querySelector(".pie")) t.insertAdjacentHTML("beforeend", CLAVES[i] === "pob" ? piePob() : CLAVES[i] === "merval" ? pieMerval() : pie(CLAVES[i])); else if (CLAVES[i] && t.hasAttribute("data-riesgo-diario") && !t.querySelector(".pie-diario")) t.insertAdjacentHTML("beforeend", `<div class="pie-diario"><button type="button" class="lnk" data-indicador="${esc(CLAVES[i])}">Ver serie mensual</button></div>`); }); const el=$("coyTiles"); el.querySelectorAll("[data-indicador]").forEach(b=>b.onclick=()=>b.dataset.indicador==="pob"?(location.hash="#microdatos/pob"):b.dataset.indicador==="merval"?(location.hash="#finanzas/acc"):A.abrirSerie(b.dataset.indicador)); let notice=$("rev21Publicaciones"); if(!notice){notice=document.createElement("details");notice.id="rev21Publicaciones";notice.className="msg warn";el.before(notice);}const pubs=[["infm","2026-11","IPC noviembre 2026 (INDEC, publicado el 15/12)"],["emaea","2026-09","EMAE septiembre 2026 (INDEC; titular serie original)"],["ipia","2026-10","IPI octubre 2026 (INDEC; titular serie original)"]].filter(([k,per])=>(CAT.get(k)?.hasta??-1)<E.mi(per));notice.hidden=!pubs.length;notice.innerHTML="<summary>"+(pubs.length===1?"1 publicación oficial reciente todavía no incorporada":pubs.length+" publicaciones oficiales recientes todavía no incorporadas")+"</summary><ul>"+pubs.map(([k,per,n])=>"<li>"+esc(n)+" · todavía no figura en la fuente de datos que usa la plataforma; se suma cuando aparezca.</li>").join("")+"</ul><a href=\"https://www.indec.gob.ar/indec/Portada\" target=\"_blank\" rel=\"noopener noreferrer\">Consultar INDEC</a>"; };
  const rel = String((window.ECO_META || {}).release || ""), mm = rel.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
  const relTxt = mm ? new Date(Date.UTC(+mm[1], +mm[2] - 1, +mm[3], +mm[4], +mm[5])).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", "") + " h" : "sin fecha";  // v33: hora de Buenos Aires
  const fd = document.querySelector("#modHead .top p");
  if (fd) { fd.innerHTML = `<a href="#ayuda" style="color:inherit">Datos actualizados el ${esc(relTxt)}</a>`; fd.title = "Fecha y hora en que se armó el paquete de datos. Cada indicador muestra su propio período observado."; }
  A.releaseTexto = relTxt;
})();

/* ---------- 7. ARIMA en pestañas: en analisis.js (v65) ---------- */
window.ECO_ANALISIS.correr("arima", { $ });
}
