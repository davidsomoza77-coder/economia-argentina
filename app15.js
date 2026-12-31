// v27 · estructura de trabajo (UX-27, UX-45 a UX-47): menú lateral agrupado, buscador global, asistente como panel lateral,
// Proyectos y Metodología y ayuda como secciones propias. No calcula nada: ordena lo que ya hacen los demás módulos.
{
const A = window.APP, { E, $, esc, SR } = A;
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const movil = () => matchMedia("(max-width:900px)").matches;

/* ---------- menú lateral: quitado en la v57 (el menú vive en la barra desde la v43; el botón «Módulos» lo maneja app25.js) ---------- */

/* ---------- barra: proyectos y fecha de los datos ---------- */
const bp = $("pjOpen"); if (bp) bp.textContent = "Guardar análisis";


/* ---------- asistente como panel lateral (UX-46) ---------- */
const asAbrir = v => { $("asDrawer").hidden = !v; $("asBtn").setAttribute("aria-expanded", String(!!v)); if (v) setTimeout(() => $("asQ").focus(), 0); };
$("asBtn").addEventListener("click", () => asAbrir($("asDrawer").hidden));
$("asCerrar").addEventListener("click", () => asAbrir(false));
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("asDrawer").hidden) asAbrir(false); $("gqRes").hidden = true; } });
A.abrirAsistente = asAbrir;
// v33: en pantallas angostas el panel tapa todo; al cambiar de sección se cierra para que se vea lo que se eligió
window.addEventListener("hashchange", () => { if (!$("asDrawer").hidden && window.matchMedia("(max-width: 900px)").matches) asAbrir(false); });

/* ---------- buscador global ---------- */
const VISTAS = [];
A.registrarVistaGlobal = v => { if(v && typeof v.t === "string" && typeof v.ir === "function" && !VISTAS.some(x=>x.t===v.t)) VISTAS.push(v); };
for (const [sec, sub] of [["observatorio", "obsSub"], ["finanzas", "finSub"], ["microdatos", "mdSub"]]) {
  const secN = { observatorio: "Coyuntura", finanzas: "Mercados y finanzas", microdatos: "Empleo e ingresos" }[sec];  // v34: el menú ya no tiene una entrada por sección
  $(sub).querySelectorAll("button[data-v]").forEach(b => VISTAS.push({ t: b.textContent, alias: sec==="finanzas"&&b.dataset.v==="rf"?"lecap letras capitalizables renta fija": "", d: secN, ir: () => { location.hash = "#" + sec; b.click(); } }));
}
// v42 (auditoría H12): alias por técnica, para que «control sintético», «Engle y Granger» o «curva de Phillips» lleven a su
// herramienta aunque no figuren en el nombre de la vista
const ALIAS_ECO = { coi: "engle granger johansen cointegracion raiz unitaria dickey fuller adf kpss causalidad granger", var: "vector autorregresivo impulso respuesta descomposicion varianza vecm",
  fc: "autorregresivo pronostico", ari: "arima sarima box jenkins pronostico", now: "nowcast rem", mc: "monte carlo simulacion inflacion", did: "control sintetico sintetico abadie diferencias en diferencias did",
  stg: "did escalonado callaway santanna sun abraham", rd: "regresion discontinua rdd", iv: "variables instrumentales mc2e 2sls minimos cuadrados en dos etapas", bin: "probit logit binaria",
  pan: "panel efectos fijos efectos aleatorios hausman", exp: "experimentos potencia aleatorizacion", ej: "ejercicios", csv: "datos propios csv", mod: "regresion mco minimos cuadrados ordinarios", ts: "regresion series de tiempo curva de phillips traspaso" };
const ALIAS_MOD = { tri: "curva de phillips regla monetaria", dsge: "curva de phillips nueva keynesiana galí gali", sim: "taylor regla monetaria curva de phillips", dorn: "dornbusch overshooting", mf: "mundell fleming",
  kru: "krugman flood garber ataque especulativo", ca: "frenazo subito sudden stop", oada: "oferta agregada demanda agregada", islm: "is lm hicks", ram: "ramsey cass koopmans", sol: "solow swan" };
document.querySelectorAll("#ecoMenu option").forEach(o => VISTAS.push({ t: o.textContent, v: o.value, alias: ALIAS_ECO[o.value] || "", d: "Econometría", ir: () => { location.hash = "#econometria"; $("ecoMenu").value = o.value; $("ecoMenu").dispatchEvent(new Event("change")); } }));
VISTAS.push({ t: "Curva de Phillips (estimación con las series)", alias: "phillips inflacion actividad", d: "Econometría", ir: () => { location.hash = "#econometria"; $("ecoMenu").value = "ts"; $("ecoMenu").dispatchEvent(new Event("change")); setTimeout(() => { const p = $("tsPreset"); if (p) { p.value = "ph"; p.dispatchEvent(new Event("change")); } }, 0); } });
VISTAS.push({ t: "Valuación de empresas", alias: "dcf flujo de fondos descontados wacc valor de la empresa valuacion", d: "Empresas", ir: () => { location.hash = "#empresas/valuacion"; } });
VISTAS.push({ t: "Presupuesto y escenarios", alias: "presupuesto empresa escenarios dolar inflacion rem", d: "Empresas", ir: () => { location.hash = "#empresas"; } });
document.querySelectorAll("#modSub button[data-v]").forEach(b => { const F = (A.FICHAS_MODELOS || {})[b.dataset.v]; VISTAS.push({ t: b.textContent, v: b.dataset.v, alias: [ALIAS_MOD[b.dataset.v] || "", F ? F[1] + " " + F[0] : ""].join(" "), d: "Modelos y simulación", ir: () => { location.hash = "#modelos"; if (A.abrirModelo) A.abrirModelo(b.dataset.v); else { document.querySelector(`#modGrp [data-g="${b.dataset.g}"]`).click(); b.click(); } } }); });
A.VISTAS_GLOBALES = VISTAS;
for (const [h, t] of [["empresas", "Empresas"], ["informes", "Informes"], ["proyectos", "Mis trabajos guardados"], ["ayuda", "Metodología y ayuda"]]) VISTAS.push({ t, d: "Sección", ir: () => { location.hash = "#" + h; } });
// Revisión 15 (168): el índice global se reconstruye cuando cambia el catálogo (fórmulas creadas, importadas o borradas)
let SERIES = E.catalogoSeries(SR, window.ECO_DATA, window.ECO_CAT).filter(r => r.key);
if (A.catalogo) A.catalogo.suscribir(() => { SERIES = E.catalogoSeries(SR, window.ECO_DATA, window.ECO_CAT).filter(r => r.key); if ($("gq") && $("gq").value.trim()) pintarRes(); });
// v44 (guía de UX, hallazgo de Datos): «Ver serie» abre el Explorador con la serie cargada en el comparador y su ficha, sin dejar
// el identificador escrito como consulta. La ruta nueva es otra entrada del historial: «Atrás» vuelve a la vista de origen.
const abrirSerie = k => {
  if (location.hash !== "#observatorio/cat") location.hash = "#observatorio/cat";
  document.querySelector('#obsSub [data-v="cat"]').click();
  for(const id of ["xpCat","xpF","xpO"]) $(id).value=""; $("xpFav").checked=false;
  $("xpQ").value = k; $("xpQ").dispatchEvent(new Event("input"));
  setTimeout(() => {
    const c = document.querySelector(`#xpTab [data-fi="${CSS.escape(k)}"]`); if (c) c.click();
    const elegidas = ((A.xpEstado && A.xpEstado()) || { series: [] }).series.map(z => z.k); if (A.xpAgregar && !elegidas.includes(k)) A.xpAgregar(k);
    $("xpQ").value = ""; $("xpQ").dispatchEvent(new Event("input"));
  }, 50);
};
A.abrirSerie = abrirSerie;
let res = [], sel = -1, consultaMasiva=0;
const pintarRes = () => {
  const q = norm($("gq").value).split(/\s+/).filter(Boolean);
  if (!q.length) { $("gqRes").hidden = true; return; }
  const ok = txt => q.every(w => norm(txt).includes(w));
  const v = E.buscar(VISTAS,$("gq").value,6), s = E.buscar(SERIES.filter(r=>!window.ECO_CAT?.series?.[r.raw||r.key]?.cuentas_nacionales),$("gq").value,10);
  const cuentas=Object.entries(window.ECO_CAT?.series||{}).filter(([k,c])=>c.cuentas_nacionales&&window.ECO_DATA?.[k]?.v?.some(Number.isFinite))
    .map(([key,c])=>({...c,key,desde:window.ECO_DATA[key].start}));
  const oficiales=E.buscar(cuentas,$("gq").value,7);
  const perCN=(p,f)=>/^\d{4}-\d{2}/.test(p||"")?(f==="T"?E.labQ:E.lab)(E.mi(String(p).slice(0,7))):String(p||"");  // v33: 1T1980, nov 2026
  // v75 · UX05: si la consulta nombra una serie (su nombre empieza con lo buscado: «inflacion», «IPC», «salario real»), los
  // indicadores van primero y las vistas y modelos después; si nombra un método («ARDL», «valuación»), primero las herramientas
  const qn = norm($("gq").value).trim(), datoPrimero = s.slice(0, 3).some(r => norm(r.nombre).startsWith(qn)) && !v.some(x => norm(x.t).startsWith(qn));
  const gV = { h: '<div class="gt">Herramientas, vistas y modelos</div>', it: v.map(x => ({ ir: x.ir, html: `${esc(x.t)}<small>${esc(x.d)}</small>` })) };
  const gC = { h: '<div class="gt">Cuentas nacionales · INDEC</div>', it: oficiales.map(r => ({ ir: () => A.masivo.abrir("original:" + r.key), html: `${esc(r.nombre)}<small>${esc(perCN(r.desde, r.f))} a ${esc(perCN(r.ultimo_periodo, r.f))} · ${esc(r.unidad)}</small>` })) };
  const gS = { h: '<div class="gt">Indicadores y series</div>', it: s.map(r => ({ ir: () => abrirSerie(r.key), html: `${esc(r.nombre)}<small>${esc(r.unidad || "")} · ${esc(r.categoria)}</small>` })) };
  const grupos = (datoPrimero ? [gS, gC, gV] : [gV, gC, gS]).filter(g => g.it.length);
  res = []; let html = "";
  for (const g of grupos) { html += g.h; for (const it of g.it) { html += `<button role="option" data-i="${res.length}">${it.html}</button>`; res.push(it.ir); } }
  sel = res.length ? 0 : -1;
  $("gqRes").innerHTML = html + (!res.length ? '<p class="small mute" style="margin:8px 10px">Sin resultados. Probá con otra palabra o <a href="#observatorio/cat" class="lnk">explorá el catálogo de series en Datos</a>.</p>' : "");
  $("gqRes").hidden = false; marcar();
  // El índice remoto se consulta sólo cuando el usuario busca; las respuestas viejas no pisan la búsqueda nueva.
  const consulta=$("gq").value;
  if(consulta.trim().length>=3 && A.masivo){
    const gen=++consultaMasiva;
    Promise.all([A.masivo.api.buscarUniversal(consulta,{limit:40,agrupar:true}).then(u=>({total:u.total,items:u.items.filter(x=>(x.origen==="empalmada"||x.origen==="masiva"||x.origen==="armonizada")&&!(x.clave_original&&window.ECO_DATA?.[x.clave_original])).map(x=>[x,(x.origen==="empalmada"?10:0)+norm(consulta).split(/\s+/).filter(w=>w&&norm(x.titulo).includes(w)).length*3]).sort((a,b)=>b[1]-a[1]).map(z=>z[0]).slice(0,8)})),A.masivo.api.armonizacion()]).then(([r,ar])=>{
      if(gen!==consultaMasiva||$("gq").value!==consulta||$("gqRes").hidden||!ar)return;
      for(const [j,item] of s.entries()){
        const k=item.key,id=ar.detalle.find(p=>p.clave===k&&p.estado==="piloto_habilitado")?.id||"original:"+k;
        const c=A.masivo.api.cobertura(id),node=[...$("gqRes").querySelectorAll('button[data-i] small')].find(sm=>sm.parentElement.firstChild&&sm.parentElement.firstChild.textContent===item.nombre);
        if(c&&node)node.textContent+=" · "+window.ECO_VIGENCIA.periodo(c.fin,window.ECO_CAT.series[k].f==="T"?"R/P3M":"R/P1M")+" · "+window.ECO_VIGENCIA.texto({fin:c.fin,frecuencia:window.ECO_CAT.series[k].f==="T"?"R/P3M":"R/P1M"},c);
      }
      if(!r.items.length)return;
      $("gqRes").querySelector("p.mute")?.remove();
      {const title=document.createElement("div");title.className="gt";title.textContent="Catálogo ampliado";$("gqRes").append(title);}
      for(const m of r.items){const i=res.length;res.push(()=>A.masivo.abrir(m.id));const b=document.createElement("button");b.setAttribute("role","option");b.dataset.i=i;b.textContent=m.titulo||m.id;const d=document.createElement("small");const c=A.masivo.api.cobertura(m.id);const status=ar.canonicas[m.id]?"":window.ECO_VIGENCIA.texto(m,c);d.textContent=[m.unidad,({"R/P1D":"diaria","R/P1M":"mensual","R/P3M":"trimestral","R/P6M":"semestral","R/P1Y":"anual"})[m.frecuencia]||m.frecuencia,(m.oficial?m.oficial+" ✓":(window.ECO.fuenteCorta(m.fuente||m.catalogo)||"")+" · datos.gob.ar"),window.ECO_VIGENCIA.periodo(ar.canonicas[m.id]?c.fin:m.fin,m.frecuencia),status].filter(Boolean).join(" · ");b.append(d);$("gqRes").append(b);}
      if(sel<0)sel=0;marcar();
    }).catch(()=>{});
  }
};
// v75 · UX02: la opción elegida con las flechas se desplaza a la vista dentro de la lista y se anuncia con aria-activedescendant,
// así lo que se abre con Enter es siempre lo que se ve
const marcar = () => {
  const L = $("gqRes"), q = $("gq"); let act = null;
  L.querySelectorAll("button[data-i]").forEach(b => { const on = +b.dataset.i === sel; b.classList.toggle("on", on); if (!b.id) b.id = "gqOp" + b.dataset.i; b.setAttribute("aria-selected", String(on)); if (on) act = b; });
  q.setAttribute("aria-expanded", String(!L.hidden));
  if (act) { q.setAttribute("aria-activedescendant", act.id); if (!L.hidden) act.scrollIntoView({ block: "nearest" }); } else q.removeAttribute("aria-activedescendant");
};
const ir = i => { if (res[i]) { $("gqRes").hidden = true; $("gq").value = ""; res[i](); } };
$("gq").addEventListener("input", pintarRes);
$("gq").addEventListener("keydown", e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, Math.min(res.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); marcar(); }
  else if (e.key === "Enter") { e.preventDefault(); ir(sel); }
});
$("gqRes").addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (b) ir(+b.dataset.i); });
document.addEventListener("click", e => { if (!e.target.closest(".gq")) $("gqRes").hidden = true; });

/* v39 (Etapa 9): la página Guardados de Mis trabajos la arma app24.js (desde la v71, en mis_trabajos.js) */

/* ---------- Metodología y ayuda ---------- */
const META = window.ECO_META || {}, MK = window.ECO_MERC || {}, f = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "No disponible";
$("ayudaCont").innerHTML = `
<div class="card" id="ayEstadoCard" style="margin-bottom:16px"><h3>Estado de los datos y de la publicación</h3><div id="ayEstado"></div></div>
<div class="two">
  <div class="card"><h3>Cómo está organizada</h3>
    <p class="small"><b>Análisis profesional.</b> Coyuntura (panorama, explorador de series y vistas por tema), Mercados y finanzas (precios diarios de renta fija, dólar y calculadoras) y Empresas (presupuesto bajo escenarios).</p>
    <p class="small"><b>Empleo e ingresos.</b> Mercado laboral, transiciones, ingresos, desigualdad y pobreza calculados con la EPH, con el trimestre, la región y el grupo de población editables.</p>
    <p class="small"><b>Investigación.</b> Análisis (Estimación de modelos con series de tiempo, microdatos de la EPH y aplicaciones empíricas listas para editar; pronósticos y evaluación de impacto) y Simulación (simulación de políticas, transferencias y pobreza, y biblioteca de modelos).</p>
    <p class="small"><b>Espacio de trabajo.</b> Informes, Proyectos y el Asistente económico (botón de la barra superior), disponibles desde cualquier pantalla.</p></div>
  <div class="card"><h3>Cómo leer cada cifra</h3>
    <p class="small">Cada recuadro muestra el dato con su período y su fuente; debajo, una interpretación breve; y la metodología completa queda en «Metodología», que se despliega a pedido.</p>
    <p class="small"><b>Estados del dato:</b> <b>Publicado</b> (valor de la fuente identificada), <b>Calculado</b> (transformación reproducible de series publicadas; hereda sus estimaciones y faltantes), <b>Estimado</b> (modelo o aproximación no observada, con su método), <b>Simulado</b> (condicional a parámetros y escenario), <b>Parcial</b> (mes en curso con datos incompletos) y <b>No disponible</b> (sin dato válido para el período, con la causa).</p>
    <p class="small"><b>Fechas:</b> el encabezado muestra cuándo se actualizaron los datos (en hora de Buenos Aires). Cada indicador muestra su propio período observado: un IPC de octubre y unas reservas de noviembre pueden convivir en el mismo release.</p>
    <p class="small"><b>Formatos:</b> ARS 1.567; USD 47.434 millones; +2,7% (variación); +0,24 pp (diferencia de tasas); 450 pb (riesgo país); trimestres como 2T2026; un dato que falta figura como «No disponible».</p></div>
</div>
<div class="card" style="margin-top:16px"><h3>Estado de los datos</h3><div class="scroll"><table class="stack"><thead><tr><th style="text-align:left">Conjunto</th><th style="text-align:left">Fecha</th><th style="text-align:left">Origen</th></tr></thead><tbody>
  <tr><td>Series oficiales</td><td style="text-align:left">${META.generado ? "actualización del " + f(META.generado) : "carga del 11 y 12/12/2026"}</td><td style="text-align:left">datos.gob.ar, BCRA, ArgentinaDatos y FRED, con auditoría por release</td></tr>
  <tr><td>Tasa fija en pesos</td><td style="text-align:left">rueda del ${f(MK.fechaBonos)}</td><td style="text-align:left">${esc(MK.fijaAuto ? "actualización automática" : "carga manual")}; TIR con liquidación T+1 hábil y calendario de feriados ${esc(MK.calendario && MK.calendario.provisionales && MK.calendario.provisionales.length ? "(provisional para " + MK.calendario.provisionales.join(", ") + ")" : "")}</td></tr>
  <tr><td>Curva CER</td><td style="text-align:left">${f(MK.fechaManual || MK.fechaBonos)}</td><td style="text-align:left">carga manual</td></tr>
  <tr><td>Soberanos en dólares (Bonares y Globales)</td><td style="text-align:left">${MK.soberanos ? "rueda del " + f(MK.soberanos.rueda) : f(MK.fechaManual)}</td><td style="text-align:left">${MK.soberanos ? "actualización automática (data912, flujos del canje 2020)" : "carga manual"}</td></tr>
  <tr><td>Acciones del panel líder y ADR</td><td style="text-align:left">${MK.acciones ? "rueda del " + f(MK.acciones.rueda) : "No disponible"}</td><td style="text-align:left">actualización automática (data912)</td></tr>
  <tr><td>Dólar oficial, MEP, CCL y blue</td><td style="text-align:left">en vivo al abrir la página; histórico diario desde 2017</td><td style="text-align:left">DolarApi (en vivo) y ArgentinaDatos (histórico)</td></tr>
  <tr><td>Dólar futuro</td><td style="text-align:left">rueda del ${f(MK.fechaFut)}</td><td style="text-align:left">A3 Mercados</td></tr>
  <tr><td>Microdatos</td><td style="text-align:left">2T2016 a 2T2026</td><td style="text-align:left">EPH del INDEC (aglomerados urbanos)</td></tr>
</tbody></table></div></div>
<div class="card" style="margin-top:16px"><h3>Fuentes y derechos de uso</h3><p class="note">Matriz de cada fuente con su licencia y lo que permite. «A verificar» significa que no encontramos términos publicados que autoricen la redistribución comercial: hasta verificarlo, esos datos se muestran solo como referencia y no se redistribuyen.</p>
<div class="scroll"><table class="stack"><thead><tr><th style="text-align:left">Fuente</th><th style="text-align:left">Qué aporta</th><th style="text-align:left">Licencia o términos</th><th style="text-align:left">Redistribución comercial</th></tr></thead><tbody>
  <tr><td>datos.gob.ar (API de Series de Tiempo)</td><td style="text-align:left">INDEC, Ministerio de Economía y BCRA</td><td style="text-align:left">CC BY 4.0, citando la fuente</td><td style="text-align:left">Permitida con atribución</td></tr>
  <tr><td>BCRA (API de estadísticas)</td><td style="text-align:left">Variables monetarias y cambiarias, A3500</td><td style="text-align:left">Datos públicos, citando la fuente</td><td style="text-align:left">Permitida con atribución</td></tr>
  <tr><td>EPH del INDEC</td><td style="text-align:left">Microdatos de hogares</td><td style="text-align:left">Datos públicos, citando la fuente</td><td style="text-align:left">Permitida con atribución</td></tr>
  <tr><td>FRED (Reserva Federal de St. Louis)</td><td style="text-align:left">Tasa de la Fed e inflación de EE. UU.</td><td style="text-align:left">Términos de FRED; algunas series tienen derechos de terceros</td><td style="text-align:left">Permitida para las series usadas, con atribución</td></tr>
  <tr><td>ArgentinaDatos</td><td style="text-align:left">Riesgo país y cotizaciones diarias del dólar</td><td style="text-align:left">API abierta; el riesgo país es un índice de JP Morgan</td><td style="text-align:left">A verificar</td></tr>
  <tr><td>DolarApi</td><td style="text-align:left">Cotización del dólar en vivo</td><td style="text-align:left">Permite usar y publicar los datos citando el servicio (dolarapi.com); pide no consultar en bucle</td><td style="text-align:left">Permitida citando la fuente; las series de terceros conservan su licencia</td></tr>
  <tr><td>data912.com</td><td style="text-align:left">Cierres de LECAP, BONCAP, Bonares, Globales, acciones y ADR</td><td style="text-align:left">Sin términos formales; el sitio declara uso libre de los datos con fines educativos</td><td style="text-align:left">A verificar</td></tr>
  <tr><td>A3 Mercados</td><td style="text-align:left">Precios de ajuste del dólar futuro</td><td style="text-align:left">Servicio público de su visor de precios, sin licencia publicada</td><td style="text-align:left">A verificar</td></tr>
  <tr><td>Precios relevados a mano (BYMA)</td><td style="text-align:left">Curvas CER y en dólares</td><td style="text-align:left">Cotizaciones de mercado</td><td style="text-align:left">A verificar</td></tr>
</tbody></table></div></div>
<div class="card" style="margin-top:16px"><h3>Glosario</h3><div class="scroll"><table class="stack"><tbody>
  ${[["TNA y TEA", "Tasa nominal anual y tasa efectiva anual (con capitalización)."], ["pp y pb", "Puntos porcentuales (diferencia entre dos tasas) y puntos básicos (centésimas de punto porcentual)."], ["Valores reales", "Montos descontada la inflación con el IPC; se indica la base de precios."], ["Riesgo país (EMBI)", "Sobretasa de los bonos soberanos en dólares sobre los del Tesoro de EE. UU. (JP Morgan)."], ["Reservas brutas", "Activos externos del BCRA sin descontar swap, encajes ni repos."], ["REM", "Relevamiento de Expectativas de Mercado del BCRA (mediana de los participantes)."], ["Inflación implícita", "La que surge de comparar la tasa fija con la tasa real de un bono CER al mismo plazo; incluye primas."], ["Resultado primario y financiero", "Ingresos menos gastos sin intereses de la deuda, y después de pagarlos."], ["Escenario condicional", "Lo que pasaría si se cumplen ciertos supuestos; no es un pronóstico ni un efecto causal."], ["Pseudo fuera de muestra", "Evaluación de un pronóstico con datos revisados, como si se hubiera hecho en el pasado."]].map(([a, b]) => `<tr><td style="text-align:left;width:220px"><b>${a}</b></td><td style="text-align:left">${b}</td></tr>`).join("")}
</tbody></table></div></div>`;
/* Revisión 15 (178): centro de estado público. Distingue la integridad del paquete de la vigencia de cada fuente, las pruebas
   archivadas de una ejecución actual y la carga manual de la automática. Lee el estado que genera la publicación
   (estado_publico.js, fuera del sello) y lo cruza con lo que la página tiene cargado; no anuncia actualización en vivo. */
const fechaHora = t => t ? String(t).slice(0, 16).replace("T", " ").replace(/^(\d{4})-(\d{2})-(\d{2})/, "$3/$2/$1") : "No disponible";
const sello = (t, cls) => `<span class="sello ${cls}">${esc(t)}</span>`;
const cortesEPH=window.EPH_SERIES?.q||[],ampliadas=window.ECO_ESTADO?.eph?.bases||[];
const coberturaEPH=cortesEPH.length?cortesEPH.length+" trimestres, de "+E.periodo(cortesEPH[0])+" a "+E.periodo(cortesEPH.at(-1))+(ampliadas.length?" · "+ampliadas.length+" bases recientes ampliadas.":"."):"Cobertura sin verificar.";
if($("coberturaEphBeta"))$("coberturaEphBeta").textContent=coberturaEPH;
function pintarEstado() {
  const EST = window.ECO_ESTADO || null, M = window.ECO_MANIF || {}, EM = (MK.estadoMercado || {}).partes || {}, EPHQ = (EST && EST.eph && EST.eph.bases) || [];
  const coincide = EST ? EST.datos === M.id : null;
  const parte = (nom, k, fuente) => { const p = EM[k]; if (!p) return `<tr><td>${nom}</td><td>${fuente}</td><td>${sello("Sin registro de estado", "supuesto")}</td><td>–</td><td style="text-align:left">Estos datos de mercado son anteriores al registro de estado por parte.</td></tr>`;
    const cls = p.codigo === 0 ? "ok" : p.codigo === 1 ? "supuesto" : "aviso";
    return `<tr><td>${nom}</td><td>${fuente}</td><td>${sello(p.estado, cls)}</td><td>${esc(f(p.ultimo_valido))}</td><td style="text-align:left">${esc(p.motivo || "")}${p.metodo_fecha ? " · fecha " + esc(p.metodo_fecha) : ""}</td></tr>`; };
  const mods = EST ? Object.entries(EST.modelos || {}).map(([k, v]) => `${k.toUpperCase()} ${esc(v.motor || "")} (${esc(v.clasificacion || "sin clasificar")})`).join(" · ") : "ARIMA y VECM precalculados con el release";
  const motor = window.ECO && window.ECO.motorLocal && window.ECO.motorLocal.conectado ? sello("Servicio local conectado", "ok") : sello("Servicio local no conectado", "supuesto");
  const inc = EST && EST.incidente;
  $("ayEstado").innerHTML = `<p class="small">${EST ? "Estado generado al publicar el " + esc(fechaHora(EST.generado)) + " UTC. " : "Esta copia no trae el registro de publicación (solo existe en el sitio publicado): se muestra lo que la página tiene cargado. "}Los datos se actualizan por corridas programadas; la página no consulta las fuentes en vivo.</p>
  ${EST ? `<p class="small">${coincide ? sello("El estado corresponde a los datos cargados", "ok") : sello("El estado no corresponde a los datos cargados", "aviso")} datos ${esc(M.id || "")}${coincide ? "" : " frente a " + esc(EST.datos || "")}.</p>` : ""}
  <div class="scroll"><table class="stack" id="ayEstTab"><thead><tr><th style="text-align:left">Componente</th><th style="text-align:left">Fuente</th><th style="text-align:left">Estado</th><th>Último válido</th><th style="text-align:left">Detalle</th></tr></thead><tbody>
    <tr><td>Macroeconomía</td><td>datos.gob.ar, BCRA, ArgentinaDatos, FRED</td><td>${EST && EST.macro.series ? sello(EST.macro.series.degradadas_ultimo_release ? "Con series degradadas" : "Datos certificados", EST.macro.series.degradadas_ultimo_release ? "supuesto" : "ok") : sello("Release " + (META.release || ""), "ok")}</td><td>${esc(META.release || (EST && EST.release) || "")}</td><td style="text-align:left">${EST && EST.macro.series ? EST.macro.series.certificadas_ultimo_release + " de " + EST.macro.series.actualizador + " series certificadas; " + EST.macro.series.degradadas_ultimo_release + " degradadas. Cada indicador tiene su propio período en la tabla de estado de datos." : "Cada indicador tiene su propio período en la tabla de estado de datos."}</td></tr>
    ${parte("Mercado · tasa fija", "tasa_fija", "data912 (BYMA)")}
    ${parte("Mercado · futuros", "futuros", "A3 Mercados")}
    ${parte("Mercado · spot", "spot", "BCRA (A3500)")}
    ${parte("Mercado · soberanos en dólares", "soberanos", "data912 (BYMA)")}
    ${parte("Mercado · acciones", "acciones", "data912 (BYMA)")}
    ${parte("Mercado · ADR", "adrs", "data912 (Nueva York)")}
    ${parte("Dólar · histórico diario", "dolar_historico", "ArgentinaDatos")}
    ${parte("Dólar · foto de respaldo", "dolar_hoy", "DolarApi")}
    <tr><td>Mercado · curva CER</td><td>relevamiento manual</td><td>${sello("Carga manual", "supuesto")}</td><td>${esc(f(MK.fechaManual || MK.fechaBonos))}</td><td style="text-align:left">No se actualiza automáticamente.</td></tr>
    <tr><td>Econometría</td><td>motores de la plataforma</td><td>${motor}</td><td>${esc(META.release || "")}</td><td style="text-align:left">${mods}. Las estimaciones propias en Python requieren el servicio local.</td></tr>
    ${EST && EST.vigencia ? (V => `<tr id="estadoVigenciaIntegrada"><td>Vigencia de las series</td><td>Catálogo integrado</td><td>${(V.total || 0).toLocaleString("es-AR")} series</td><td>${esc(V.fecha || "")}</td><td style="text-align:left">${(n => [["reciente","con datos recientes"],["confirmada","confirmadas con la fuente"],["historica","históricas (sin datos recientes)"],["terminada","terminadas por diseño"],["revision","en revisión"],["discontinuada","discontinuadas"]].filter(([k]) => n[k]).map(([k, t]) => n[k].toLocaleString("es-AR") + " " + t).join(" · "))(V.estados || {})}. <a id="irVigencia" href="#ayuda">Ver fechas y fuentes por serie</a></td></tr>`)(EST.vigencia) : ""}
    <tr><td>Microdatos EPH</td><td>INDEC</td><td>${sello("Publicado", "ok")}</td><td>${esc(EPHQ.length ? E.periodo(EPHQ[EPHQ.length - 1]) : "2T2026")}</td><td style="text-align:left">${EPHQ.length ? "Bases individuales " + esc(E.periodo(EPHQ[0])) + " a " + esc(E.periodo(EPHQ[EPHQ.length - 1])) + " (" + EPHQ.length + " trimestres); " : ""}31 aglomerados urbanos, que no equivalen a la población nacional.</td></tr>
    <tr><td>Publicación</td><td>GitHub Pages</td><td>${EST ? sello(EST.publicacion.codigo_despliegue === 0 ? "Último despliegue registrado: exitoso" : EST.publicacion.codigo_despliegue == null ? "Sin evidencia de despliegue" : "Último despliegue con falla", EST.publicacion.codigo_despliegue === 0 ? "ok" : "aviso") : sello("Sin registro en esta copia", "supuesto")}</td><td>${EST ? esc(fechaHora(EST.publicacion.despliegue)) : "–"}</td><td style="text-align:left">${EST ? "Candidato: " + esc(EST.publicacion.candidato || EST.publicacion.paquete || "sin identificar") + "; último paquete desplegado: " + esc(EST.publicacion.paquete_desplegado || "sin evidencia") + "; verificación posterior registrada: " + esc(typeof EST.publicacion.verificacion_posterior === "string" ? EST.publicacion.verificacion_posterior : "no disponible") + "; la integridad del paquete no implica que cada mercado tenga una rueda reciente." : ""}</td></tr>
    <tr><td>Incidentes</td><td>registro de corridas</td><td>${inc ? sello(inc.estado, inc.estado === "fallo" ? "aviso" : "supuesto") : sello(EST ? "Sin incidentes registrados" : "Sin registro", EST ? "ok" : "supuesto")}</td><td>${inc ? esc(fechaHora(inc.fecha)) : "–"}</td><td style="text-align:left">${inc ? esc(Object.entries(inc.causas || {}).map(([k, v]) => k + ": " + v).join("; ")) + ". Se conservó el último resultado válido." : ""}</td></tr>
  </tbody></table></div>
  <p class="small mute">${EST && EST.pruebas.total ? "Pruebas archivadas del " + esc(EST.pruebas.fecha) + ": " + EST.pruebas.total + " aprobadas y " + EST.pruebas.fallas + " fallidas. Son las del release, no una ejecución en este navegador." : ""}</p>`;
}
A.pintarEstadoPublico = pintarEstado;
// v33: el enlace de la fila «Vigencia de las series» abre el panel de vigencia, que está en esta misma sección
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("#irVigencia"); if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); if (location.hash !== "#ayuda") location.hash = "#ayuda";
  const p = $("vigPanel"); if (!p) return; p.open = true;
  requestAnimationFrame(() => { p.scrollIntoView({ block: "start" }); $("vigTexto")?.focus({ preventScroll: true }); });
});
A.MODS.ayuda = () => pintarEstado();

// ruteo final, con todos los módulos registrados (antes, abrir la página directo en una sección podía correr una vista vieja)
A.route();
}
