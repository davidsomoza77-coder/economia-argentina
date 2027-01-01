{
const E = window.ECO, D = window.ECO_DATA, SR = E.buildSeries(D);
const EPH_AG = [...new Set(E.registrarEPHInd(SR, window.ECO_EPH_IND).concat(E.registrarEPH(SR, window.EPH_SERIES)))];
const $ = id => document.getElementById(id);
// v59: un formateador por cantidad de decimales (mismo resultado que toLocaleString, sin crear uno nuevo por cada número)
const NF = new Map(), nf = (v, d = 1) => { if (v == null || !isFinite(v)) return "–"; let f = NF.get(d); if (!f) { f = new Intl.NumberFormat("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d }); NF.set(d, f); } return f.format(Number(v)); };
// v35.1 (Etapa 6): lectura de una descomposición de Oaxaca-Blinder en puntos de log y en palabras, sin porcentajes de la brecha
// cuando la parte explicada y la no explicada tienen signos opuestos (ahí «−64% explicado» confunde).
E.lecturaOaxaca = (o, gA, gB) => {
  const f = (v, d) => Number(v).toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d }), sg = (v, d) => (v > 0 ? "+" : v < 0 ? "−" : "") + f(Math.abs(v), d);
  const pc = v => (Math.exp(v) - 1) * 100, opuestos = o.E * o.U < 0, A_ = gA.charAt(0).toUpperCase() + gA.slice(1);
  const tiles = [["Brecha de ingreso horario", f(pc(o.gap), 1) + "%", gA + " sobre " + gB + " · " + f(o.gap, 3) + " puntos log"],
    ["Explicada por características", sg(o.E, 3) + " log", opuestos ? "las características favorecen a " + (o.E < 0 ? gB : gA) : f(o.E / o.gap * 100, 0) + "% de la brecha"],
    ["No explicada", sg(o.U, 3) + " log", opuestos ? "mayor que la brecha total" : f(o.U / o.gap * 100, 0) + "% de la brecha"]];
  const texto = opuestos && o.gap > 0 && o.E < 0
    ? A_ + " ganan " + f(pc(o.gap), 1) + "% más por hora. Por sus características (educación, experiencia, tipo de empleo), " + gB + " deberían ganar " + f(Math.abs(pc(o.E)), 1) + "% más que " + gA + "; la parte que esas características no explican (" + f(o.U, 3) + " puntos log) es mayor que la brecha observada."
    : A_ + " ganan " + f(pc(o.gap), 1) + "% más por hora (" + f(o.gap, 3) + " puntos log): " + f(o.E, 3) + " corresponden a diferencias de características y " + f(o.U, 3) + " a la parte no explicada.";
  return { tiles, texto: texto + " La parte no explicada incluye discriminación y variables omitidas (rama, ocupación): no es una medida directa de discriminación." };
};
const sg = (v, d = 1) => (v > 0 ? "+" : "") + nf(v, d);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const stars = p => p < 0.01 ? "***" : p < 0.05 ? "**" : p < 0.1 ? "*" : "";
const PAL = (window.ECO_GRAF && window.ECO_GRAF.PALETA) || ["#005872", "#B4610C", "#15704E", "#AC5434", "#83449D", "#617183", "#226FA7", "#C68113"];  // v48: paleta del catálogo de gráficos (antes celeste y oro, v34)
const probe = document.createElement("span"); probe.style.display = "none"; document.body.appendChild(probe);
const cv = n => { probe.style.color = "var(" + n + ")"; return getComputedStyle(probe).color; };
const CH = {};
/* v34 · estilo propio de los gráficos: líneas más finas y suaves, grilla horizontal tenue, sin grilla vertical, tooltip marino y
   el sello de agua de la plataforma (sol y nombre) dentro del área de cada gráfico, también en las descargas PNG. */
if (window.Chart && !window.Chart.__ecoMarca) {
  const Ch = window.Chart; Ch.__ecoMarca = true;
  Object.assign(Ch.defaults.elements.line, { borderWidth: 2.25, tension: 0, borderCapStyle: "round", borderJoinStyle: "round" });  // v48: trazos rectos, como el catálogo
  Object.assign(Ch.defaults.elements.point, { radius: 0, hoverRadius: 4, hitRadius: 6 });
  Object.assign(Ch.defaults.elements.bar, { borderRadius: 0, borderSkipped: "start" });
  Object.assign(Ch.defaults.plugins.tooltip, { backgroundColor: "rgba(8,46,75,.96)", titleColor: "#FFCF70", bodyColor: "#FFFFFF", borderColor: "rgba(216,158,50,.55)", borderWidth: 1, padding: 10, cornerRadius: 0, titleFont: { weight: "700" }, boxPadding: 4, usePointStyle: true });
  Ch.defaults.plugins.legend.labels.usePointStyle = true;
  Object.assign(Ch.defaults.scale.ticks, { maxRotation: 0, autoSkipPadding: 14 });  // etiquetas del eje horizontales, sin amontonarse
  Ch.register({
    id: "ecoMarcaAgua",
    // v34.2: el área del gráfico va sobre un gris claro para que resalte dentro de la tarjeta blanca
    beforeDraw(c) {
      const a = c.chartArea; if (!a) return;
      const oscuro = document.documentElement.dataset.theme === "dark" || (document.documentElement.dataset.theme !== "light" && matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
      const x = c.ctx; x.save(); x.fillStyle = oscuro ? "#10263A" : "#EFF2F5"; x.fillRect(a.left, a.top, a.width, a.height); x.restore();  // v61: de noche, el azul de panel de la guía
    },
    beforeDatasetsDraw(c) {
      const a = c.chartArea; if (!a || a.width < 160 || a.height < 90) return;
      const x = c.ctx, oscuro = matchMedia && matchMedia("(prefers-color-scheme: dark)").matches && document.documentElement.dataset.theme !== "light" || document.documentElement.dataset.theme === "dark";
      // v48: el sello va centrado en el área del gráfico, más grande y muy tenue, como en el catálogo
      // v49: en los gráficos chicos (área de dibujo de menos de 260 px de alto) va chico en el rincón inferior derecho, para no tapar las curvas
      const chico = a.height < 260, r = chico ? 6.5 : Math.max(8, Math.min(17, a.height / 13));
      x.save(); x.font = "600 " + Math.round(r * 1.5) + "px Faustina, Georgia, serif";
      const tw = x.measureText("Economía Argentina").width;
      const cy = chico ? a.bottom - r * 1.6 : a.top + a.height / 2, cx = chico ? a.right - tw - r * 2.6 : a.left + (a.width - tw - r * 2.9) / 2 + r * 1.25;
      // v61 · de noche, como en la guía: 24 % con una sola serie a la vista y 16 % al comparar, en gris azulado
      const unaSola = oscuro && c.data.datasets.filter((d, i) => c.isDatasetVisible(i) && d.label).length <= 1;
      x.globalAlpha = (oscuro ? (unaSola ? 0.24 : 0.16) : (chico ? 0.24 : 0.11)) * (c.$ecoSello == null ? 1 : c.$ecoSello); x.fillStyle = oscuro ? "#B3C6D8" : "#084256";
      x.beginPath(); x.arc(cx, cy, r * 0.55, 0, 2 * Math.PI); x.fill();
      for (let k = 0; k < 16; k++) { const t = k * Math.PI / 8 - Math.PI / 2, L = k % 2 ? r * 1.0 : r * 1.25, w = 0.13;
        x.beginPath(); x.moveTo(cx + r * 0.72 * Math.cos(t - w), cy + r * 0.72 * Math.sin(t - w)); x.lineTo(cx + L * Math.cos(t), cy + L * Math.sin(t)); x.lineTo(cx + r * 0.72 * Math.cos(t + w), cy + r * 0.72 * Math.sin(t + w)); x.closePath(); x.fill(); }
      x.textBaseline = "middle"; x.fillText("Economía Argentina", cx + r * 1.65, cy + 1);
      x.restore();
    }
  });
}
// v80 (auditoría visual V02): cada gráfico con ejes reserva al menos 150 px de trazado. Si la leyenda o los ejes ocupan más, el recuadro
// crece (hasta 260 px) y la leyenda entra completa; al ensancharse la ventana vuelve al alto de la hoja de estilo.
const ALTO_UTIL = { id: "ecoAltoUtil", afterLayout(ch) {
  const box = ch.canvas && ch.canvas.parentElement, a = ch.chartArea;
  if (!box || !box.classList.contains("cv") || !a || !ch.scales || !Object.keys(ch.scales).length) return;
  const prev = box.style.height; box.style.height = ""; const base = box.getBoundingClientRect().height; box.style.height = prev;
  if (base < 200 || !ch.height) return;
  const need = Math.min(Math.max(base, Math.ceil(ch.height - (a.bottom - a.top) + 152)), base + 260);
  if (Math.abs(need - ch.height) > 1) { box.style.height = need > base ? need + "px" : ""; box.dataset.altoUtil = need > base ? String(need) : ""; requestAnimationFrame(() => { if (ch.canvas) ch.resize(); }); }
} };
function chart(id, cfg) {
  if (!window.Chart) return;
  if (!chart.altoUtil) { Chart.register(ALTO_UTIL); chart.altoUtil = true; }
  const ink = cv("--mute"), line = cv("--line");
  Chart.defaults.locale = "es-AR"; Chart.defaults.font.family = "Manrope, system-ui, sans-serif"; Chart.defaults.font.size = 12; Chart.defaults.color = ink;
  cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: "index", intersect: false },
    plugins: { legend: { labels: {} }, tooltip: { callbacks: { label: c => (c.dataset.label ? c.dataset.label + ": " : "") + nf(c.parsed.y, 2) } } } }, cfg.options || {});
  if (window.ECO_GRAF) window.ECO_GRAF.preparar(cfg);
  // v48: grilla punteada del catálogo solo sobre el eje de valores, con la línea del cero entera y más marcada
  if (["line", "bar", "scatter", "bubble"].includes(cfg.type)) {
    cfg.options.scales = cfg.options.scales || {}; cfg.options.scales.x = cfg.options.scales.x || {};
    // v62: el eje «y» por defecto solo se agrega si alguna serie lo usa; un gráfico con ejes propios (y0, y1…) no muestra un eje vacío de 0 a 1
    const propios = Object.keys(cfg.options.scales).filter(k => k !== "x" && k !== "y"), usaY = ((cfg.data && cfg.data.datasets) || []).some(d => !d.yAxisID || d.yAxisID === "y");
    if (cfg.options.scales.y || usaY || !propios.length) cfg.options.scales.y = cfg.options.scales.y || {};
  }
  const sc = cfg.options.scales || {}, osc = document.documentElement.dataset.theme === "dark" || (document.documentElement.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  const grilla = osc ? "#34516A" : "#BDCCD6", cero = osc ? "#7795AE" : "#8A9EAE", cat = cfg.options.indexAxis === "y" ? "y" : "x";  // v61: pizarra y acero de la guía
  Chart.defaults.scale.title.color = osc ? "#E9EEF3" : "#082E4B"; Chart.defaults.scale.title.font = { weight: "700" };
  for (const k in sc) {
    const enCero = c => c.tick && c.tick.value === 0 && c.scale && c.scale.type !== "category";
    sc[k].grid = Object.assign(k === cat ? { display: false } : { color: c => enCero(c) ? cero : grilla, lineWidth: c => enCero(c) ? 1.25 : 1 }, sc[k].grid || {});
    sc[k].border = { color: line, display: k === cat, dash: k === cat ? [] : c => enCero(c) ? [] : [2, 3] };
  }
  // v48 (animaciones 15 y 16): en Simulación y en Empresas, si el gráfico sigue teniendo la misma forma (tipo, cantidad de series
  // y de períodos), se actualiza en el lugar y las curvas se desplazan 400 ms hacia los nuevos valores. Los datos quedan
  // definitivos al instante; solo se anima el dibujo. Con «reducir movimiento» o en las pruebas, el cambio es inmediato.
  const pv = CH[id], el = $(id), D = cfg.data || {};
  if (pv && pv.canvas === el && el && el.closest("#modelos, #empresas") && !cfg.plugins && pv.config.type === cfg.type && Array.isArray(D.datasets) && D.datasets.length === pv.data.datasets.length
      && (D.labels || []).length === (pv.data.labels || []).length && D.datasets.every((d, i) => (d.data || []).length === (pv.data.datasets[i].data || []).length && (d.type || null) === (pv.data.datasets[i].type || null))) {
    pv.data.labels = D.labels || [];  // igual que Chart.js al crear un gráfico sin rótulos
    pv.data.datasets.forEach((d, i) => { const n = D.datasets[i]; Object.keys(d).forEach(k => { if (!(k in n)) delete d[k]; }); Object.assign(d, n); });
    cfg.options.animation = window.ECO_GRAF && window.ECO_GRAF.animOn() ? { duration: 400, easing: "easeOutCubic" } : false;
    pv.options = cfg.options; pv.update();
    return;
  }
  if (pv) pv.destroy();
  CH[id] = new Chart(el, cfg);
}
// v42 (auditoría M13 y M28): al rechazar un cálculo se borran los gráficos anteriores para que no queden resultados viejos
const sinGraf = ids => ids.forEach(id => { if (CH[id]) { CH[id].destroy(); delete CH[id]; } });
const ds = (label, data, i, extra) => Object.assign({ label, data, borderColor: PAL[i % PAL.length], backgroundColor: PAL[i % PAL.length], borderWidth: 2, pointRadius: 0, tension: 0, spanGaps: true }, extra || {});
const tile = (l, v, d, key) => `<div class="tile${key ? " key" : ""}"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${d || ""}</div></div>`;
// v34: en la línea chica de cada tarjeta, las variaciones se pintan por su lectura económica (pedido de la dirección del proyecto):
// verde si el movimiento es bueno y rojo si es malo. La lectura sale del nombre de la tarjeta: en desocupación, pobreza, inflación,
// riesgo país, brecha o deuda subir es malo; en actividad, empleo, salarios, reservas o resultado fiscal subir es bueno.
// El dólar y las tasas no tienen una lectura única y quedan en el color del texto, resaltados.
// Se colorea un número con signo cuando abre la línea o cuando lo sigue una referencia de comparación ("en un año", "interanual", "frente a"...).
// Los niveles con signo que no son variaciones (tasa real, brecha) quedan sin color.
const VAR_RE = /(^|[\s(;>])([+\u2212-])(\d[\d.]*(?:,\d+)?\s*(?:%|p\.p\.|pp|puntos|millones|mil)?)/g, VAR_COMP = /^\s*(?:en un año|en el año|interanual|en el mes|mensual|frente|contra|respecto|vs\b)/;
const VAR_POLAR = [
  [/pr[eé]stamos|dep[oó]sitos/i, 1], [/\bM2\b|base monetaria|circulante|descontada la inflaci[oó]n/i, 0],  // v34.3: antes de la regla de la inflación
  [/desocupa|desemple|informalidad|pobreza|indigencia|riesgo pa[ií]s|embi|inflaci[oó]n|\bipc\b|precios|brecha|deuda|d[eé]ficit|cuasifiscal|intereses|vencimientos|volatilidad/i, -1],
  [/reservas|actividad|emae|\bpib\b|empleo|sipa|asalariad|salari|recaudaci|resultado|super[aá]vit|export|producci|industri|construcci|consumo|ventas|ocupaci|merval|msci|byma|acciones|\badr\b|t[eé]rminos del intercambio|cuenta corriente|balanza|saldo comercial|crecimiento|comercio|agro|miner/i, 1]
];
const varPolaridad = d => { const t = (d.closest(".tile")?.querySelector(".l")?.textContent || ""); for (const [re, p] of VAR_POLAR) if (re.test(t)) return p; return 0; };
const pintarVar = d => {
  if (!d || d.dataset.varOk === d.textContent) return;
  const tw = document.createTreeWalker(d, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(".var") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), nodos = [];
  while (tw.nextNode()) nodos.push(tw.currentNode);
  let primero = true; const pol = varPolaridad(d);
  for (const n of nodos) {
    const t = n.nodeValue; let m, ult = 0, frag = null; VAR_RE.lastIndex = 0;
    while ((m = VAR_RE.exec(t))) {
      const ini = m.index + m[1].length, abre = primero && !t.slice(0, ini).trim(), comp = VAR_COMP.test(t.slice(m.index + m[0].length));
      if (!(abre || comp)) continue;
      frag = frag || document.createDocumentFragment();
      frag.append(t.slice(ult, ini));
      const sp = document.createElement("span"); sp.className = "var " + (pol === 0 ? "neutro" : (m[2] === "+") === (pol > 0) ? "bueno" : "malo"); sp.textContent = m[2] + m[3]; frag.append(sp);
      ult = ini + m[2].length + m[3].length;
    }
    if (t.trim()) primero = false;
    if (frag) { frag.append(t.slice(ult)); n.replaceWith(frag); }
  }
  d.dataset.varOk = d.textContent;
  // v34.1: si la tarjeta informa una variación (lo dice su línea chica o su nombre), la cifra principal también va en verde o rojo
  const t = d.closest(".tile"), v = t && t.querySelector(".v");
  if (v && pol && !v.querySelector(".vv") && /variaci[oó]n|interanual/i.test(d.textContent + " " + (t.querySelector(".l")?.textContent || ""))) {
    const m = v.textContent.trim().match(/^([+\u2212-])?\d/); if (m && m[1]) v.classList.add("vv", (m[1] === "+") === (pol > 0) ? "bueno" : "malo");
  }
};
const pintarTodo = raiz => (raiz.matches && raiz.matches(".tile .d") ? [raiz] : []).concat([...(raiz.querySelectorAll ? raiz.querySelectorAll(".tile .d") : [])]).forEach(pintarVar);
if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
  new MutationObserver(ms => { const vistos = new Set(); for (const m of ms) { let el = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!el) continue; const d = el.closest(".tile .d"); if (d) vistos.add(d); else m.addedNodes.forEach(n => n.nodeType === 1 && pintarTodo(n)); } vistos.forEach(pintarVar); })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  pintarTodo(document);
}
const lastOf = k => { const v = SR.S[k].v; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: SR.idx[i] }; return null; };
const atLag = (k, L, l) => SR.S[k].v[L.i - l];
const state = { theta: null, thetaTxt: "" };
const A4 = () => window.APP || {};
const EPS = window.EPH_SERIES, EPQ = EPS ? EPS.q : [];
const RGN = { 1: "GBA", 43: "Pampeana", 40: "NOA", 41: "NEA", 42: "Cuyo", 44: "Patagonia" };
const qLab = k => k.slice(-1) + "T" + k.slice(0, 4);
const qMid = k => (+k.slice(0, 4)) * 12 + (+k.slice(-1) - 1) * 3 + 1;
const ipcQ = k => { const st = qMid(k) - 1, v = [0, 1, 2].map(j => { const i = SR.idx.indexOf(st + j); return i < 0 ? null : SR.S.ipc.v[i]; }); return v.every(x => x != null) ? (v[0] + v[1] + v[2]) / 3 : null; };
const IPC_REF = ipcQ(EPQ[EPQ.length - 1]);
const AE = { 7: 0, 1: 3, 2: 7, 3: 9.5, 4: 12, 5: 14, 6: 17 };
// v33: los trimestres del laboratorio salen del manifiesto de datos publicado, así un trimestre nuevo aparece solo
const MQ = (() => { const m = Object.keys((window.ECO_MANIF || {}).archivos || {}).map(f => (f.match(/^microdatos\/eph_(\d{4}T[1-4])\.js$/) || [])[1]).filter(Boolean).sort();
  return m.length ? m : Object.keys(window.EPH_Q || {}).length ? Object.keys(window.EPH_Q) : ["2024T2", "2024T3", "2024T4", "2025T1", "2025T2", "2025T3", "2025T4", "2026T1", "2026T2"]; })();
const realQ = (v, k) => { const d = ipcQ(k); return v == null || d == null ? null : v * IPC_REF / d; };

/* ============ 01 OBSERVATORIO: en panorama.js (v66) ============ */
// v67: la vista de series que quedó oculta en la v26 se retiró; quedan los rótulos de unidad y transformación, que usa Análisis
const UNIT = (k, t) => t === "log" ? "logaritmo" : t === "dm" || t === "da" || t === "realda" ? "%" : t === "b100" ? "índice" : t === "real" ? String(SR.S[k].u || "").replace(/corrientes?/i, "").trim() + ", pesos constantes" : SR.S[k].u;
const TFN = t => t === "niv" ? "" : ", " + E.TF[t].toLowerCase();

/* ============ 02 ECONOMETRÍA (series, VAR, pronóstico, probit y logit, DiD y menú de Análisis): en analisis.js (v65) ============ */
const ANB = window.ECO_ANALISIS.correr("series", { $, A4, AE, CH, E, EPH_AG, EPQ, MQ, PAL, RGN, SR, TFN, UNIT, chart, ds, esc, loadQ: (...a) => loadQ(...a), nf, qLab, realQ, sg, stars, state, tile });
const { TSV, TSL, TSALL, MON, AGN, DOUT, realRows, ECOR, ECOB, tsPreset } = ANB;

/* ============ 03 MICRODATOS (EPH real): en empleo.js (v68) ============ */
const EMP = window.ECO_EMPLEO.correr("microdatos", { $, A4, AE, CH, D, E, EPQ, EPS, MQ, SR, chart, ds, esc, nf, qLab, qMid, realQ, sg, stars, tile });
const { EPHCTX, ctxEPH, MDR, MDB, loadQ } = EMP;

/* ============ 04 MODELOS ============ */
const val = id => +$(id).value, out = (id, d) => $(id + "o").textContent = nf(val(id), d);
/* ============ 04 MODELOS y 05 SIMULADOR: en simulacion.js (v63) ============ */
const SIMB = window.ECO_SIM.correr("base", { $, CH, E, PAL, SR, chart, ds, esc, nf, sg, sinGraf, state, tile, val, out });
const { MODR, siRun, siShock, REMB } = SIMB;

/* ============ Navegación y tema ============ */
const PTfin = Math.max(E.mi("2026-09"), E.finDatos(SR, ["infm", "dep"])), PT = E.passThrough(SR, E.mi("2017-02"), PTfin); state.theta = PT.err ? 0.2 : PT.thetaQ; state.thetaTxt = "traspaso trimestral (depreciación repartida en el trimestre) estimado con inflación mensual y depreciación, " + E.lab(E.mi("2017-02")) + " a " + E.lab(PTfin) + "; la persistencia posterior la genera la indexación del modelo";  // v33: la ventana avanza con los datos
const MODS = { observatorio: () => {},   // v67: lo arma Panorama (panorama.js, parte «carryDeuda»)
  econometria: () => ECOR[ANB.getEco()](), microdatos: () => MDR[EMP.getMd()](), modelos: () => MODR[SIMB.getMod()](), simulador: siRun };
let routeReady = false;
function route() {
  if (!routeReady) return;
  // v43 (guía de UX, etapa 1): la dirección principal abre la portada, que es independiente de Panorama
  if (["", "#", "#inicio"].includes(location.hash) && document.getElementById("inicio")) { document.querySelectorAll("main section").forEach(s => s.classList.toggle("on", s.id === "inicio")); document.querySelectorAll("#nav a").forEach(a => a.setAttribute("aria-current", "false")); if (window.APP && window.APP.uxPintar) window.APP.uxPintar(); return; }
  let [h,sub] = location.hash.slice(1).split("/"); if (!MODS[h]) { h="observatorio"; sub=null; }
  document.querySelectorAll("main section").forEach(s => s.classList.toggle("on", s.id === h));
  // v34: «Análisis» y «Mis trabajos» reúnen dos secciones cada uno (data-incluye) y quedan marcados en las dos
  document.querySelectorAll("#nav a").forEach(a => a.setAttribute("aria-current", a.getAttribute("href") === "#" + h || (a.dataset.incluye || "").split(" ").includes("#" + h) ? "page" : "false"));
  try { MODS[h](); } catch (e) { console.error(e); }
  if (sub) aplicarSubruta(h, sub);
  // v33: «Coyuntura» (#observatorio sin subpestaña) abre siempre el Panorama; antes mostraba la última pestaña usada
  // (por ejemplo el Explorador), y la dirección no coincidía con lo que se veía.
  else if (h === "observatorio") { const b0 = document.querySelector("#obsSub button[data-v]"); if (b0 && b0.getAttribute("aria-pressed") !== "true") b0.click(); }
}
// v31: la subpestaña del enlace se aplica recién cuando terminaron de cargar todos los scripts,
// porque las herramientas de cada subpestaña se registran en archivos posteriores a éste.
let subrutaPendiente = null;
function aplicarSubruta(h, sub) {
  if (document.readyState === "loading") {
    if (!subrutaPendiente) document.addEventListener("DOMContentLoaded", () => { const [hh, ss] = location.hash.slice(1).split("/"); if (MODS[hh] && ss) aplicarSubruta(hh, ss); }, { once: true });
    subrutaPendiente = [h, sub]; return;
  }
  try {
    const map={observatorio:"obsSub",econometria:"ecoSub",microdatos:"mdSub",modelos:"modSub",finanzas:"finSub",empresas:"emSub"};const aliases={arima:"ari",mco:"ts",constructor:"micro",catalogo:"ts",eph:"mod",apl:"mod"};if(h==="econometria"&&sub==="catalogo")setTimeout(()=>window.APP?.ecoModo?.("catalogo"),0);
    // v45 (guía de UX, etapa 3): «Microdatos EPH» y «Aplicaciones empíricas» abren la estimación de modelos en su modo; la biblioteca de Simulación tiene su dirección
    if(h==="econometria"&&["mod","eph","apl"].includes(sub))setTimeout(()=>window.APP?.constructor?.modo?.(sub==="mod"?"series":sub),0);
    if(h==="modelos"&&sub==="biblioteca"){setTimeout(()=>window.APP?.simBiblioteca?.(),0);return;}const v=aliases[sub]||sub; const root=document.getElementById(map[h]);const b=root&&[...root.querySelectorAll("button[data-v]")].find(x=>x.dataset.v===v);
    const sec=$(h), nota=sec.querySelector(".ruta-invalida");
    if(b){ if(nota) nota.remove(); if(h==="modelos" && window.APP?.abrirModelo) window.APP.abrirModelo(v,true); else if(b.getAttribute("aria-pressed")!=="true") b.click(); if(h==="econometria"&&$("ecoMenu"))$("ecoMenu").value=v;if(h==="modelos"&&$("modSel"))$("modSel").value=v;}
    else {let note=nota;if(!note){note=document.createElement("p");note.className="msg warn ruta-invalida";sec.prepend(note);}note.textContent="La herramienta del enlace no está disponible; elegí una de esta sección.";sec.addEventListener("click",ev=>{if(ev.target.closest("button"))note.remove();},{once:true});}  // v33: el aviso se va al elegir otra herramienta
  } catch (e) { console.error(e); }
}
tsPreset(); siShock();
window.addEventListener("hashchange", () => { route(); window.scrollTo({ top: 0 }); });
new MutationObserver(route).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", route);
window.addEventListener("DOMContentLoaded", () => { routeReady = true; route(); }, {once:true});
window.APP = { EPHCTX, ctxEPH, REMB, E, SR, $, nf, sg, esc, stars, PAL, chart, ds, tile, CH, loadQ, qLab, qMid, MQ, AE, RGN, EPQ, realQ, ipcQ, val, out, AGN, DOUT, realRows, state, ECOR, ECOB, MODR, MDR, MDB, MODS, route, MON, TSL, TSALL, TSV, TSL, UNIT, TFN, setEco: ANB.setEco, setMd: EMP.setMd, setMod: SIMB.setMod };
}
