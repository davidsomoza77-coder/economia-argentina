// v27 · estructura de trabajo (UX-27, UX-45 a UX-47): menú lateral agrupado, buscador global, asistente como panel lateral,
// Proyectos y Metodología y ayuda como secciones propias. No calcula nada: ordena lo que ya hacen los demás módulos.
{
const A = window.APP, { E, $, esc, SR } = A;
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const movil = () => matchMedia("(max-width:900px)").matches;

/* ---------- menú lateral ---------- */
$("menuBtn").addEventListener("click", () => {
  const c = movil() ? "menuabierto" : "sinmenu", on = document.body.classList.toggle(c);
  $("menuBtn").setAttribute("aria-expanded", String(movil() ? on : !on));
});
$("nav").addEventListener("click", e => { if (e.target.closest("a") && movil()) document.body.classList.remove("menuabierto"); });

/* ---------- barra: proyectos y fecha de los datos ---------- */
const bp = $("pjOpen"); if (bp) bp.textContent = "Guardar análisis";


/* ---------- asistente como panel lateral (UX-46) ---------- */
const asAbrir = v => { $("asDrawer").hidden = !v; $("asBtn").setAttribute("aria-expanded", String(!!v)); if (v) setTimeout(() => $("asQ").focus(), 0); };
$("asBtn").addEventListener("click", () => asAbrir($("asDrawer").hidden));
$("asCerrar").addEventListener("click", () => asAbrir(false));
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("asDrawer").hidden) asAbrir(false); $("gqRes").hidden = true; } });
A.abrirAsistente = asAbrir;

/* ---------- buscador global ---------- */
const VISTAS = [];
for (const [sec, sub] of [["observatorio", "obsSub"], ["finanzas", "finSub"], ["microdatos", "mdSub"]]) {
  const secN = document.querySelector(`#nav a[href="#${sec}"]`).textContent;
  $(sub).querySelectorAll("button[data-v]").forEach(b => VISTAS.push({ t: b.textContent, d: secN, ir: () => { location.hash = "#" + sec; b.click(); } }));
}
document.querySelectorAll("#ecoMenu option").forEach(o => VISTAS.push({ t: o.textContent, d: "Econometría", ir: () => { location.hash = "#econometria"; $("ecoMenu").value = o.value; $("ecoMenu").dispatchEvent(new Event("change")); } }));
document.querySelectorAll("#modSub button[data-v]").forEach(b => VISTAS.push({ t: b.textContent, d: "Modelos y simulación", ir: () => { location.hash = "#modelos"; if (A.abrirModelo) A.abrirModelo(b.dataset.v); else { document.querySelector(`#modGrp [data-g="${b.dataset.g}"]`).click(); b.click(); } } }));
for (const [h, t] of [["empresas", "Empresas"], ["informes", "Informes"], ["proyectos", "Proyectos"], ["ayuda", "Metodología y ayuda"]]) VISTAS.push({ t, d: "Sección", ir: () => { location.hash = "#" + h; } });
const SERIES = E.catalogoSeries(SR, window.ECO_DATA, window.ECO_CAT).filter(r => r.key);
const abrirSerie = k => {
  location.hash = "#observatorio"; document.querySelector('#obsSub [data-v="cat"]').click();
  const r = SERIES.find(x => x.key === k); $("xpQ").value = r ? r.nombre : k; $("xpQ").dispatchEvent(new Event("input"));
  setTimeout(() => { const c = document.querySelector(`#xpTab [data-fi="${CSS.escape(k)}"]`); if (c) c.click(); }, 50);
};
A.abrirSerie = abrirSerie;
let res = [], sel = -1;
const pintarRes = () => {
  const q = norm($("gq").value).split(/\s+/).filter(Boolean);
  if (!q.length) { $("gqRes").hidden = true; return; }
  const ok = txt => q.every(w => norm(txt).includes(w));
  const v = VISTAS.filter(x => ok(x.t + " " + x.d)).slice(0, 6), s = SERIES.filter(r => ok(r.nombre + " " + r.key + " " + (r.fuente || "") + " " + r.categoria)).slice(0, 10);
  res = v.map(x => x.ir).concat(s.map(r => () => abrirSerie(r.key))); sel = res.length ? 0 : -1;
  $("gqRes").innerHTML = (v.length ? '<div class="gt">Vistas y modelos</div>' + v.map((x, i) => `<button role="option" data-i="${i}">${esc(x.t)}<small>${esc(x.d)}</small></button>`).join("") : "")
    + (s.length ? '<div class="gt">Series</div>' + s.map((r, i) => `<button role="option" data-i="${v.length + i}">${esc(r.nombre)}<small>${esc(r.unidad || "")} · ${esc(r.categoria)}</small></button>`).join("") : "")
    + (!v.length && !s.length ? '<p class="small mute" style="margin:8px 10px">Sin resultados.</p>' : "");
  $("gqRes").hidden = false; marcar();
};
const marcar = () => $("gqRes").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.i === sel));
const ir = i => { if (res[i]) { $("gqRes").hidden = true; $("gq").value = ""; res[i](); } };
$("gq").addEventListener("input", pintarRes);
$("gq").addEventListener("keydown", e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, Math.min(res.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); marcar(); }
  else if (e.key === "Enter") { e.preventDefault(); ir(sel); }
});
$("gqRes").addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (b) ir(+b.dataset.i); });
document.addEventListener("click", e => { if (!e.target.closest(".gq")) $("gqRes").hidden = true; });

/* ---------- Proyectos: espacio de trabajo (UX-47) ---------- */
function espacio() {
  const L = (() => { try { return JSON.parse(localStorage.getItem("ecoarg.proyectos.v1") || "[]"); } catch (e) { return []; } })();
  const MOD = { "#observatorio": "Coyuntura", "#finanzas": "Mercados y finanzas", "#econometria": "Econometría", "#microdatos": "Microdatos EPH", "#modelos": "Modelos y simulación", "#empresas": "Empresas" };
  $("wsPj").innerHTML = L.length ? L.map((p, i) => `<li><span><b>${esc(p.nombre)}</b> <span class="small mute">${esc(MOD[p.hash] || p.hash || "")} · ${esc(String(p.fecha).slice(0, 16).replace("T", " "))}</span></span><button class="btn alt" data-ws="${i}">Abrir</button></li>`).join("") : '<li class="mute small">Todavía no guardaste análisis.</li>';
  const emp = A.empresasGuardadas ? A.empresasGuardadas() : [];
  $("wsEmp").innerHTML = emp.length ? emp.map(x => `<li><span><b>${esc(x.nombre)}</b> <span class="small mute">${esc(x.meses[0])} a ${esc(x.meses[x.meses.length - 1])}</span></span><a class="btn alt" href="#empresas">Ir a Empresas</a></li>`).join("") : '<li class="mute small">No hay presupuestos guardados.</li>';
  const inf = (() => { try { return JSON.parse(localStorage.getItem("ecoarg.informe.v1") || "null"); } catch (e) { return null; } })();
  $("wsInf").textContent = inf && (inf.secciones || inf.indicadores) ? "Hay un informe personalizado guardado: «" + (inf.titulo || "sin título") + "»." : "No hay informes personalizados guardados.";
}
$("wsPj").addEventListener("click", e => {
  const b = e.target.closest("[data-ws]"); if (!b) return;
  if (A.pjList) A.pjList(); const ab = document.querySelector(`#pjList [data-pj="${b.dataset.ws}"][data-a="abrir"]`); if (ab) ab.click();
});
$("wsPjAbrir").addEventListener("click", () => $("pjOpen").click());
const pm = A.MODS.proyectos; A.MODS.proyectos = () => { if (pm) pm(); espacio(); };

/* ---------- Metodología y ayuda ---------- */
const META = window.ECO_META || {}, MK = window.ECO_MERC || {}, f = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "No disponible";
$("ayudaCont").innerHTML = `
<div class="two">
  <div class="card"><h3>Cómo está organizada</h3>
    <p class="small"><b>Análisis profesional.</b> Coyuntura (panorama, explorador de series y vistas por tema), Mercados y finanzas (precios diarios de renta fija, dólar y calculadoras) y Empresas (presupuesto bajo escenarios).</p>
    <p class="small"><b>Investigación.</b> Econometría (regresión, pronósticos, dinámica multivariada y evaluación de impacto), Microdatos EPH (empleo, ingresos, pobreza y microsimulación) y Modelos y simulación (simulación de políticas y biblioteca de modelos).</p>
    <p class="small"><b>Espacio de trabajo.</b> Informes, Proyectos y el Asistente económico (botón de la barra superior), disponibles desde cualquier pantalla.</p></div>
  <div class="card"><h3>Cómo leer cada cifra</h3>
    <p class="small">Cada recuadro muestra el dato con su período y su fuente; debajo, una interpretación breve; y la metodología completa queda en «Metodología», que se despliega a pedido.</p>
    <p class="small"><b>Estados del dato:</b> <b>Publicado</b> (valor de la fuente identificada), <b>Calculado</b> (transformación reproducible de series publicadas; hereda sus estimaciones y faltantes), <b>Estimado</b> (modelo o aproximación no observada, con su método), <b>Simulado</b> (condicional a parámetros y escenario), <b>Parcial</b> (mes en curso con datos incompletos) y <b>No disponible</b> (sin dato válido para el período, con la causa).</p>
    <p class="small"><b>Fechas:</b> el encabezado muestra el release de datos (cuándo se armó el paquete). Cada indicador muestra su propio período observado: un IPC de octubre y unas reservas de noviembre pueden convivir en el mismo release.</p>
    <p class="small"><b>Formatos:</b> ARS 1.567; USD 47.434 millones; +2,7% (variación); +0,24 pp (diferencia de tasas); 450 pb (riesgo país); trimestres como 2T2026; un dato que falta figura como «No disponible».</p></div>
</div>
<div class="card" style="margin-top:16px"><h3>Estado de los datos</h3><div class="scroll"><table class="stack"><thead><tr><th style="text-align:left">Conjunto</th><th style="text-align:left">Fecha</th><th style="text-align:left">Origen</th></tr></thead><tbody>
  <tr><td>Series oficiales</td><td style="text-align:left">${META.generado ? "actualización del " + f(META.generado) : "carga del 11 y 12/12/2026"}</td><td style="text-align:left">datos.gob.ar, BCRA, ArgentinaDatos y FRED, con auditoría por release</td></tr>
  <tr><td>Tasa fija en pesos</td><td style="text-align:left">rueda del ${f(MK.fechaBonos)}</td><td style="text-align:left">${esc(MK.fijaAuto ? "actualización automática" : "carga manual")}; TIR con liquidación T+1 hábil y calendario de feriados ${esc(MK.calendario && MK.calendario.provisionales && MK.calendario.provisionales.length ? "(provisional para " + MK.calendario.provisionales.join(", ") + ")" : "")}</td></tr>
  <tr><td>Curvas CER y en dólares</td><td style="text-align:left">${f(MK.fechaManual || MK.fechaBonos)}</td><td style="text-align:left">carga manual</td></tr>
  <tr><td>Dólar futuro</td><td style="text-align:left">rueda del ${f(MK.fechaFut)}</td><td style="text-align:left">A3 Mercados</td></tr>
  <tr><td>Microdatos</td><td style="text-align:left">2T2016 a 2T2026</td><td style="text-align:left">EPH del INDEC (aglomerados urbanos)</td></tr>
</tbody></table></div></div>
<div class="card" style="margin-top:16px"><h3>Fuentes y derechos de uso</h3><p class="note">Matriz de cada fuente con su licencia y lo que permite. «A verificar» significa que no encontramos términos publicados que autoricen la redistribución comercial: hasta verificarlo, esos datos se muestran solo como referencia y no se redistribuyen.</p>
<div class="scroll"><table class="stack"><thead><tr><th style="text-align:left">Fuente</th><th style="text-align:left">Qué aporta</th><th style="text-align:left">Licencia o términos</th><th style="text-align:left">Redistribución comercial</th></tr></thead><tbody>
  <tr><td>datos.gob.ar (API de Series de Tiempo)</td><td style="text-align:left">INDEC, Ministerio de Economía y BCRA</td><td style="text-align:left">CC BY 4.0, citando la fuente</td><td style="text-align:left">Permitida con atribución</td></tr>
  <tr><td>BCRA (API de estadísticas)</td><td style="text-align:left">Variables monetarias y cambiarias, A3500</td><td style="text-align:left">Datos públicos, citando la fuente</td><td style="text-align:left">Permitida con atribución</td></tr>
  <tr><td>EPH del INDEC</td><td style="text-align:left">Microdatos de hogares</td><td style="text-align:left">Datos públicos, citando la fuente</td><td style="text-align:left">Permitida con atribución</td></tr>
  <tr><td>FRED (Reserva Federal de St. Louis)</td><td style="text-align:left">Tasa de la Fed e inflación de EE. UU.</td><td style="text-align:left">Términos de FRED; algunas series tienen derechos de terceros</td><td style="text-align:left">Permitida para las series usadas, con atribución</td></tr>
  <tr><td>ArgentinaDatos</td><td style="text-align:left">Riesgo país y cotizaciones</td><td style="text-align:left">API abierta; el riesgo país es un índice de JP Morgan</td><td style="text-align:left">A verificar</td></tr>
  <tr><td>data912.com</td><td style="text-align:left">Cierres de LECAP y BONCAP</td><td style="text-align:left">Sin términos formales publicados</td><td style="text-align:left">A verificar</td></tr>
  <tr><td>A3 Mercados</td><td style="text-align:left">Precios de ajuste del dólar futuro</td><td style="text-align:left">Servicio público de su visor de precios, sin licencia publicada</td><td style="text-align:left">A verificar</td></tr>
  <tr><td>Precios relevados a mano (BYMA)</td><td style="text-align:left">Curvas CER y en dólares</td><td style="text-align:left">Cotizaciones de mercado</td><td style="text-align:left">A verificar</td></tr>
</tbody></table></div></div>
<div class="card" style="margin-top:16px"><h3>Glosario</h3><div class="scroll"><table class="stack"><tbody>
  ${[["TNA y TEA", "Tasa nominal anual y tasa efectiva anual (con capitalización)."], ["pp y pb", "Puntos porcentuales (diferencia entre dos tasas) y puntos básicos (centésimas de punto porcentual)."], ["Valores reales", "Montos descontada la inflación con el IPC; se indica la base de precios."], ["Riesgo país (EMBI)", "Sobretasa de los bonos soberanos en dólares sobre los del Tesoro de EE. UU. (JP Morgan)."], ["Reservas brutas", "Activos externos del BCRA sin descontar swap, encajes ni repos."], ["REM", "Relevamiento de Expectativas de Mercado del BCRA (mediana de los participantes)."], ["Inflación implícita", "La que surge de comparar la tasa fija con la tasa real de un bono CER al mismo plazo; incluye primas."], ["Resultado primario y financiero", "Ingresos menos gastos sin intereses de la deuda, y después de pagarlos."], ["Escenario condicional", "Lo que pasaría si se cumplen ciertos supuestos; no es un pronóstico ni un efecto causal."], ["Pseudo fuera de muestra", "Evaluación de un pronóstico con datos revisados, como si se hubiera hecho en el pasado."]].map(([a, b]) => `<tr><td style="text-align:left;width:220px"><b>${a}</b></td><td style="text-align:left">${b}</td></tr>`).join("")}
</tbody></table></div></div>`;
A.MODS.ayuda = () => {};

// ruteo final, con todos los módulos registrados (antes, abrir la página directo en una sección podía correr una vista vieja)
A.route();
}
