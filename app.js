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
  Object.assign(Ch.defaults.plugins.tooltip, { backgroundColor: "rgba(8,46,75,.96)", titleColor: "#FFCF70", bodyColor: "#FFFFFF", borderColor: "rgba(216,158,50,.55)", borderWidth: 1, padding: 10, cornerRadius: 6, titleFont: { weight: "700" }, boxPadding: 4, usePointStyle: true });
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
function chart(id, cfg) {
  if (!window.Chart) return;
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
  [/desocupa|desemple|pobreza|indigencia|riesgo pa[ií]s|embi|inflaci[oó]n|\bipc\b|precios|brecha|deuda|d[eé]ficit|cuasifiscal|intereses|vencimientos|volatilidad/i, -1],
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

/* ============ 01 OBSERVATORIO ============ */
const OBS = ["pib", "pibusd", "pibpc", "pibpcp", "pibpcr", "pibra", "rprimp", "rfinp", "intp", "cuasip", "recp", "ivap", "ganp", "dexp", "aporp", "infm", "infa", "tc", "dep", "ccl", "mep", "blue", "cclm", "mepm", "brccl", "brmep", "brblue", "tcr", "itcrm", "emae", "emaea", "ipi", "ipia", "sal", "salr", "salra", "salnrr", "salnra", "salpra", "salpua", "brecha", "sipa", "sipaa", "desoc", "tpm", "pf30", "pfreal", "badlar", "treal", "trealx", "embi", "bandsup", "bandinf", "bandpos", "infnuc", "infreg", "infest", "infnuca", "infrega", "infesta", "smvm", "smvmr", "smvmusd", "hmin", "hminr", "isac", "isaca", "iti", "fed", "usinf", "fedreal", "ustpend", "rem12", "rem24", "remn12", "remm1", "reme", "remerr", "rem12err", "utdt", "basea", "basera", "res", "resd", "recra", "expo", "impo", "saldo", "expoa", "impoa", "rprim12", "rfin12", "int12", "ivar", "ganr", "dexr", "aporr", "m2pr", "prestr", "deppr", "circr", "m2pi", "presti", "deppi", "depu", "prdep"].filter(k => SR.S[k]);
const NOTAS = {
  tpm: "El BCRA dejó de fijar una tasa de política en julio de 2025, al pasar a un esquema de control de agregados monetarios con pases referenciados en las tasas de las LECAP. La serie termina en junio de 2025; para el período posterior conviene usar la tasa de plazo fijo o la BADLAR.",
  pfreal: "Tasa efectiva anual del plazo fijo a 30 días renovado 12 veces, descontada la inflación esperada a 12 meses del REM.",
  embi: "Valor del último día hábil de cada mes. El salto de 2020 refleja el default y la reestructuración de la deuda en dólares.",
  bandsup: "Reconstruida con la regla oficial. Coincide con los valores publicados por el BCRA (techo de $1.989,12 y piso de $698,44 a fines de noviembre de 2026).",
  bandinf: "Reconstruida con la regla oficial. Coincide con los valores publicados por el BCRA (techo de $1.989,12 y piso de $698,44 a fines de noviembre de 2026).",
  bandpos: "Ubicación del tipo de cambio mayorista entre el piso (0) y el techo (100) de la banda. Por encima de 100 el BCRA vende dólares; por debajo de 0, compra.",
  iti: "Serie trimestral; cada valor se ubica en el último mes del trimestre.",
  smvmusd: "Convertido al tipo de cambio mayorista promedio del mes.",
  usinf: "El IPC de EE. UU. de octubre de 2025 no se publicó por el cierre del gobierno federal; se completó con la media geométrica de septiembre y noviembre.",
  infreg: "Bienes y servicios con precios regulados o con alto componente impositivo (combustibles, electricidad, gas, agua, transporte público, prepagas, educación formal, cigarrillos).",
  infest: "Bienes y servicios con comportamiento estacional (frutas, verduras, ropa exterior, turismo).",
  sipa: "En diciembre de 2024 la serie cae de golpe unos 395 mil trabajadores, un salto que parece de registro y conviene tratar como quiebre en cualquier regresión.",
  sipaa: "Las variaciones interanuales entre diciembre de 2024 y noviembre de 2025 están afectadas por el quiebre de diciembre de 2024.",
  salnrr: "El INDEC publica el componente no registrado con 5 meses de rezago, así que sus movimientos recientes reflejan salarios de meses anteriores.",
  salnra: "El INDEC publica el componente no registrado con 5 meses de rezago, así que sus movimientos recientes reflejan salarios de meses anteriores.",
  brecha: "El INDEC publica el componente no registrado con 5 meses de rezago, lo que distorsiona la brecha en los meses de inflación alta.",
  basea: "Falta el dato de diciembre de 2025 en la fuente.", basera: "Falta el dato de diciembre de 2025 en la fuente.",
  ccl: "Cotizaciones de mercado relevadas por ArgentinaDatos a partir de fuentes privadas; promedio mensual del precio de venta.", mep: "Cotizaciones de mercado relevadas por ArgentinaDatos; la serie empieza en noviembre de 2018.", blue: "Cotización informal relevada por ArgentinaDatos.",
  brccl: "La brecha llega hasta septiembre de 2026 porque ahí termina la serie del mayorista del BCRA.", brmep: "La brecha llega hasta septiembre de 2026 porque ahí termina la serie del mayorista del BCRA.", brblue: "La brecha llega hasta septiembre de 2026 porque ahí termina la serie del mayorista del BCRA.",
  itcrm: "La serie mensual publicada en datos.gob.ar termina en diciembre de 2024.",
  rem12: "Mediana del REM del BCRA. Hasta diciembre de 2025 es la serie oficial de datos.gob.ar; los meses de 2026 se tomaron de los informes mensuales del REM.", remm1: "Mediana del REM del BCRA. Hasta diciembre de 2025 es la serie oficial de datos.gob.ar; los meses de 2026 se tomaron de los informes mensuales del REM.",
  reme: "Es la inflación que el REM del mes anterior esperaba para cada mes, la comparación correcta con la inflación efectiva.", remerr: "Valores positivos indican que la inflación fue mayor que la esperada por el mercado.",
  rem12err: "Compara lo que el REM esperaba en cada mes con la inflación interanual efectiva 12 meses después; por eso termina en octubre de 2025.",
  rem24: "La publicación en datos.gob.ar llega hasta diciembre de 2025.", remn12: "La publicación en datos.gob.ar llega hasta diciembre de 2025.",
  utdt: "Encuesta de hogares de la Universidad Torcuato Di Tella. Las respuestas se concentran en números redondos, por eso la serie se mueve de a saltos.",
  pib: "Serie trimestral: un dato en el mes de cierre de cada trimestre. INDEC publica el PIB trimestral en valores anualizados; el anual es el promedio de los últimos 4 trimestres. El 3T2026 se estima con la inflación y el EMAE interanuales de los mismos meses hasta que salga el dato oficial.", pibusd: "Cada trimestre se convierte al tipo de cambio mayorista promedio del trimestre. El 3T2026 es estimado.", pibpc: "Población: proyecciones del INDEC 2010-2040, interpoladas entre el 1 de julio de cada año. El censo 2022 contó una población menor, lo que subiría el PIB per cápita cerca de 4%.", pibpcp: "Población: proyecciones del INDEC 2010-2040.", pibpcr: "PIB a precios de 2004 dividido por la población proyectada.",
  rprimp: "Serie trimestral: suma de los 12 meses que terminan en el cierre del trimestre, dividida por el PIB de esos mismos 4 trimestres. El 3T2026 usa PIB estimado.", rfinp: "Serie trimestral: suma de los 12 meses que terminan en el cierre del trimestre, dividida por el PIB de esos mismos 4 trimestres. El 3T2026 usa PIB estimado.", intp: "Primario menos financiero, en % del PIB.", recp: "Recaudación de ARCA, que incluye impuestos coparticipados con las provincias.",
  rprim12: "Base caja. Suma los últimos 12 meses llevando cada mes a pesos del último dato de inflación.", rfin12: "Base caja. Suma los últimos 12 meses llevando cada mes a pesos del último dato de inflación.", int12: "Se calcula como resultado primario menos financiero.",
  dexr: "Muy volátil: depende del calendario de liquidación de la cosecha y de los cambios de alícuotas.", ganr: "En mayo se concentra el pago del impuesto anual, por eso conviene mirarla en variación interanual.",
  trealx: "Usa la tasa efectiva anual de la BADLAR y la inflación esperada a 12 meses del REM, que es como se calcula la tasa real que decide un ahorrista."
};
const UNIT = (k, t) => t === "log" ? "logaritmo" : t === "dm" || t === "da" || t === "realda" ? "%" : t === "b100" ? "índice" : t === "real" ? String(SR.S[k].u || "").replace(/corrientes?/i, "").trim() + ", pesos constantes" : SR.S[k].u;
const TFN = t => t === "niv" ? "" : ", " + E.TF[t].toLowerCase();
Object.keys(SR.S).filter(k => SR.S[k].auto && !OBS.includes(k)).forEach(k => OBS.push(k));
$("obsA").innerHTML = OBS.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join("");
$("obsB").innerHTML = '<option value="">Ninguna</option>' + OBS.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join("");
$("obsA").value = "infa"; $("obsB").value = "salra";
const YRS = Array.from({ length: 10 }, (_, k) => 2017 + k);
$("obsFrom").innerHTML = YRS.map(y => `<option>${y}</option>`).join(""); $("obsTo").innerHTML = $("obsFrom").innerHTML;
$("obsFrom").value = "2017"; $("obsTo").value = "2026";
function obsTiles() {
  const im = lastOf("infm"), ia = lastOf("infa"), ea = lastOf("emaea"), sr = lastOf("salra"), de = lastOf("desoc"), tc = lastOf("tc"), tr = lastOf("treal");
  const tcA = atLag("tc", tc, 12), deA = atLag("desoc", de, 12);
  const qlab = t => E.labQ(t - 1);
  $("obsTiles").innerHTML = [
    tile("Inflación mensual, " + E.lab(im.t), nf(im.v) + "%", "Interanual " + nf(ia.v) + "%", true),
    tile("Actividad, " + E.lab(ea.t), sg(ea.v) + "%", "Variación interanual del EMAE"),
    tile("Salario real registrado, " + E.lab(sr.t), sg(sr.v) + "%", "Variación interanual, descontada la inflación"),
    tile("Desocupación, " + qlab(de.t), nf(de.v) + "%", "Un año antes " + nf(deA) + "%"),
    tile("Dólar mayorista, " + E.lab(tc.t), "$" + nf(tc.v, 0), sg((tc.v / tcA - 1) * 100) + "% interanual"),
    tile("Tasa BADLAR real, " + E.lab(tr.t), sg(tr.v) + "%", "Anualizada, ex post"),
    E.tarjetaRiesgoDiario(),
    ...(SR.S.res ? (() => { const rs = lastOf("res"), sa = lastOf("saldo"), ip = lastOf("ipia"), sp = lastOf("sipaa"); return [
      tile("Reservas del BCRA, " + E.lab(rs.t), "US$" + nf(rs.v / 1000) + " mil M", sg((rs.v - atLag("res", rs, 12)) / 1000) + " mil M en un año"),
      tile("Saldo comercial, " + E.lab(sa.t), "US$" + nf(sa.v, 0) + " M", "Exportaciones " + sg(lastOf("expoa").v) + "% interanual"),
      tile("Industria, " + E.lab(ip.t), sg(ip.v) + "%", "IPI manufacturero, variación interanual"),
      tile("Empleo registrado, " + E.lab(sp.t), sg(sp.v) + "%", "Trabajadores SIPA, variación interanual")]; })() : [])
  ].join("");
  E.actualizarRiesgoDiario();
  const iaA = atLag("infa", ia, 12);
  $("obsLead").textContent = `La inflación interanual fue ${nf(ia.v)}% en ${E.lab(ia.t)}, frente a ${nf(iaA)}% un año antes. La actividad ${ea.v < 0 ? "cae" : "crece"} ${nf(Math.abs(ea.v))}% interanual y el salario real registrado ${sr.v < 0 ? "retrocede" : "avanza"} ${nf(Math.abs(sr.v))}% (${E.lab(ea.t)}).`;
  $("obsFuentes").tBodies[0].innerHTML = Object.values(D).map(s => {
    const st = E.mi(s.start), endT = st + (s.v.length - 1) * (s.f === "T" ? 3 : 1);
    return `<tr><td>${esc(s.nombre)}</td><td>${esc(s.fuente)}</td><td><code>${esc(s.id)}</code></td><td>${s.f === "T" ? E.labQ(endT) : E.lab(endT)}</td></tr>`;
  }).join("");
}
function obsDraw() {
  const a = $("obsA").value, b = $("obsB").value, f = E.mi($("obsFrom").value + "-01"), t = E.mi($("obsTo").value + "-12");
  if (f > t) { $("obsTo").value = $("obsFrom").value; return obsDraw(); }
  const keep = SR.idx.map((x, k) => x >= f && x <= t ? k : -1).filter(k => k >= 0);
  const at = $("obsAt").value, bt = $("obsBt").value, same = $("obsSame").checked;
  const va = E.tfSerie(SR.S[a], at, keep[0]), vb = b ? E.tfSerie(SR.S[b], bt, keep[0]) : null;
  const sets = [ds(SR.S[a].n + TFN(at) + " (" + UNIT(a, at) + ")", keep.map(k => va[k]), 0, { yAxisID: "y" })];
  const scales = { x: { title: { display: true, text: "Mes" }, ticks: { maxTicksLimit: 10, autoSkip: true } }, y: { position: "left", title: { display: true, text: same && b ? UNIT(a, at) + " / " + UNIT(b, bt) : UNIT(a, at) } } };
  if (b) { sets.push(ds(SR.S[b].n + TFN(bt) + " (" + UNIT(b, bt) + ")", keep.map(k => vb[k]), 1, { yAxisID: same ? "y" : "y1" })); if (!same) scales.y1 = { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: UNIT(b, bt) } }; }
  if (b) {
    const A = keep.map(k => va[k]), B = keep.map(k => vb[k]), c0 = E.corr(A, B), xc = E.xcorr(A, B, 12).filter(z => z.r != null);
    const best = xc.reduce((m, z) => Math.abs(z.r) > Math.abs(m.r) ? z : m, { r: 0, l: 0 });
    const lead = best.l === 0 ? "en el mismo mes" : best.l > 0 ? "cuando la serie comparada se adelanta " + best.l + (best.l > 1 ? " meses" : " mes") : "cuando la serie comparada se atrasa " + (-best.l) + (best.l < -1 ? " meses" : " mes");
    const trend = ["niv", "log", "b100", "sm12", "pm12"].includes(at) && ["niv", "log", "b100", "sm12", "pm12"].includes(bt);
    $("obsCorr").innerHTML = c0.r == null ? "" : `<p class="msg">Correlación en el mismo mes: <b>${nf(c0.r, 2)}</b> (${c0.n} meses). La correlación más fuerte es ${nf(best.r, 2)}, ${lead}.${trend ? " Con las dos series en niveles la correlación puede ser espuria por la tendencia; conviene compararlas en variaciones." : ""}</p>`;
  } else $("obsCorr").innerHTML = "";
  chart("obsChart", { type: "line", data: { labels: keep.map(k => E.lab(SR.idx[k])), datasets: sets }, options: { scales } });
  const src = [...new Set([a, b].filter(Boolean).map(k => SR.S[k].src))];
  $("obsNote").textContent = [a, b].filter(k => k && NOTAS[k]).map(k => NOTAS[k]).join(" ");
  $("obsSrc").textContent = "Fuente: " + src.map(s => s.fuente + ", serie " + s.id).join(" y ") + ", vía datos.gob.ar.";
}
["obsA", "obsB", "obsFrom", "obsTo", "obsAt", "obsBt", "obsSame"].forEach(id => $(id).addEventListener("change", obsDraw));

/* ============ 02 ECONOMETRÍA (series, VAR, pronóstico, probit y logit, DiD y menú de Análisis): en analisis.js (v65) ============ */
const ANB = window.ECO_ANALISIS.correr("series", { $, A4, AE, CH, E, EPH_AG, EPQ, MQ, PAL, RGN, SR, TFN, UNIT, chart, ds, esc, loadQ, nf, qLab, realQ, sg, stars, state, tile });
const { TSV, TSL, TSALL, MON, AGN, DOUT, realRows, ECOR, ECOB, tsPreset } = ANB;

/* ============ 03 MICRODATOS (EPH real) ============ */
function evRun() {
  if (!EPS) return;
  const ind = $("evI").value, rg = $("evR").value, pick = i => rg ? (EPS.nat[i].reg[rg] || {}) : EPS.nat[i];
  if ($("evNotaIng")) { $("evNotaIng").hidden = ind !== "yr"; $("evNotaIng").textContent = "Ingresos en pesos del " + qLab(EPQ[EPQ.length - 1]) + ", deflactados con el IPC nacional. Antes de 2017 no hay IPC nacional y la serie real empieza en el 1T2017."; }  // solo para ingresos; la base es el último trimestre
  ctxEPH("ev", { trimestre: qLab(EPQ[0]) + " a " + qLab(EPQ[EPQ.length - 1]), unidad: "personas", universo: "población de los 31 aglomerados urbanos", aglomerado: rg ? $("evR").selectedOptions[0].textContent : null, agregado: true,
    cobertura: "series trimestrales calculadas con cada base completa de la EPH; se muestran indicadores agregados, sin N individual", ponderador: "PONDERA (y PONDIIO para ingresos)" });
  const L = EPQ.map(qLab), sets = []; let unit = "%", tl = [];
  const one = (name, vals, c, extra) => sets.push(ds(name, vals, c, extra));
  if (["des", "act", "emp", "inf"].includes(ind)) {
    const nm = { des: "Tasa de desocupación", act: "Tasa de actividad", emp: "Tasa de empleo", inf: "Informalidad de asalariados" }[ind];
    const v = EPQ.map((_, i) => pick(i)[ind] ?? null); one(nm + " (cálculo propio)", v, 0, { pointRadius: 2 });
    if (ind === "des" && !rg) { const off = EPQ.map(k => { const i = SR.idx.indexOf(qMid(k) + 1); return i < 0 ? null : SR.S.desoc.v[i]; }); /* la serie oficial vive en el cierre del trimestre */ one("Tasa oficial del INDEC", off, 3, { borderDash: [5, 4] }); const mx = Math.max(...off.map((o, i) => o == null ? 0 : Math.abs(o - v[i]))); $("evNote").textContent = "Validación: la diferencia máxima con la tasa publicada por el INDEC es de " + nf(mx, 2) + " puntos, atribuible al redondeo."; }
    else $("evNote").textContent = ind === "inf" ? "Asalariados sin descuento jubilatorio sobre el total de asalariados." : "Tasas sobre la población total de los aglomerados relevados.";
    const n = v.length - 1; tl = [tile(nm + ", " + L[n], nf(v[n]) + "%", "Un año antes " + nf(v[n - 4]) + "%", true), tile("Mínimo de la serie", nf(Math.min(...v.filter(x => x != null))) + "%", L[v.indexOf(Math.min(...v.filter(x => x != null)))]), tile("Máximo de la serie", nf(Math.max(...v.filter(x => x != null))) + "%", L[v.indexOf(Math.max(...v.filter(x => x != null)))])];
  } else if (ind === "yr") {
    unit = "$ del " + qLab(EPQ[EPQ.length - 1]);
    const F = [["y_oc", "Ocupados, media"], ["y_med", "Ocupados, mediana"], ["y_f", "Asalariados formales"], ["y_i", "Asalariados informales"], ["y_cp", "Cuenta propia"]];
    F.forEach(([k, n], j) => one(n, EPQ.map((q, i) => realQ(pick(i)[k], q)), j, { pointRadius: 1 }));
    const n = EPQ.length - 1, f = EPQ.indexOf("2017T4");
    const ch = k => (realQ(pick(n)[k], EPQ[n]) / realQ(pick(n - 4)[k], EPQ[n - 4]) - 1) * 100, ch17 = k => (realQ(pick(n)[k], EPQ[n]) / realQ(pick(f)[k], EPQ[f]) - 1) * 100;
    tl = [tile("Ingreso medio real de ocupados, " + L[n], "$" + nf(realQ(pick(n).y_oc, EPQ[n]) / 1000, 0) + " mil", sg(ch("y_oc")) + "% interanual", true), tile("Asalariados formales", sg(ch17("y_f")) + "%", "Variación real desde el 4T2017"), tile("Asalariados informales", sg(ch17("y_i")) + "%", "Variación real desde el 4T2017"), tile("Cuenta propia", sg(ch17("y_cp")) + "%", "Variación real desde el 4T2017")];
    $("evNote").textContent = "Ingreso de la ocupación principal (P21) expandido con PONDIIO. Las comparaciones antes y después del 4T2023 están afectadas por el cambio de cuestionario.";
  } else if (ind === "br") {
    unit = "veces"; const v = EPQ.map((_, i) => { const r = pick(i); return r.y_f && r.y_i ? r.y_f / r.y_i : null; }); one("Ingreso formal / informal", v, 0, { pointRadius: 2 });
    const n = v.length - 1; tl = [tile("Brecha, " + L[n], nf(v[n], 2) + " veces", "Un año antes " + nf(v[n - 4], 2), true), tile("Promedio 2016-2026", nf(v.filter(x => x).reduce((a, b) => a + b, 0) / v.filter(x => x).length, 2) + " veces", "Ingreso medio de asalariados")];
    $("evNote").textContent = "Cociente entre el ingreso medio de asalariados con y sin descuento jubilatorio.";
  } else if (ind === "gini") {
    unit = "índice"; const v = EPQ.map((_, i) => pick(i).gini ?? null); one("Gini del ingreso per cápita familiar", v, 0, { pointRadius: 2 });
    const n = v.length - 1; tl = [tile("Gini, " + L[n], nf(v[n], 3), "Un año antes " + nf(v[n - 4], 3), true), tile("Mínimo", nf(Math.min(...v.filter(x => x != null)), 3), L[v.indexOf(Math.min(...v.filter(x => x != null)))]), tile("Máximo", nf(Math.max(...v.filter(x => x != null)), 3), L[v.indexOf(Math.max(...v.filter(x => x != null)))])];
    $("evNote").textContent = "Ingreso per cápita familiar (IPCF) de las personas, expandido con PONDIH.";
  } else if (ind === "dec") {
    unit = "veces"; const v = EPQ.map((_, i) => { const d = pick(i).dec; return d ? d[9] / d[0] : null; }); one("Decil 10 / decil 1", v, 0, { pointRadius: 2 });
    const n = v.length - 1; tl = [tile("Brecha de deciles, " + L[n], nf(v[n], 1) + " veces", "Un año antes " + nf(v[n - 4], 1), true)];
    $("evNote").textContent = "Participación en el ingreso per cápita familiar del 10% más rico sobre la del 10% más pobre.";
  }
  $("evTiles").innerHTML = tl.join("");
  chart("evChart", { type: "line", data: { labels: L, datasets: sets }, options: { scales: { x: { ticks: { maxTicksLimit: 11 } }, y: { title: { display: true, text: unit } } } } });
}
["evI", "evR"].forEach(id => $(id).addEventListener("change", evRun));

$("mdQ").innerHTML = MQ.slice().reverse().map(k => `<option value="${k}">${qLab(k)}</option>`).join("");
function loadQ(k, cb, el = "mdLoad") {
  window.EPH_Q = window.EPH_Q || {};
  const ticket=Symbol(k);loadQ.tickets ||= {};loadQ.tickets[el]=ticket;
  if (window.EPH_Q[k]) { $(el).hidden = true; return cb(window.EPH_Q[k]); }
  $(el).hidden = false; $(el).textContent = "Cargando la base del " + qLab(k) + " (1,2 MB)…";
  const sc = document.createElement("script"); sc.src = "microdatos/eph_" + k + ".js";
  sc.onload = () => { sc.remove(); if(loadQ.tickets[el]!==ticket)return; $(el).hidden = true; cb(window.EPH_Q[k]); }; sc.onerror = () => { sc.remove(); if(loadQ.tickets[el]===ticket)$(el).textContent = "No se pudo cargar la base del trimestre."; };
  document.body.appendChild(sc);
}
function mdRun() {
  E.invalidarComun?.("mdTr");
  E.limpiarDiagnosticosLineales("mdMinLineal");
  $("mdMin").tBodies[0].replaceChildren();
  $("mdMinMsg").textContent = "";
  $("mdMinRepro")?.closest("p")?.remove();
  loadQ($("mdQ").value, mdCalc);
}
mdCalc.intentado = {};
function mdCalc(Q) {
  // v35.1 (Etapa 6): con las bases ampliadas, los años de educación salen de CH12, CH13 y CH14; si no, se aproximan con el nivel educativo
  const qk = $("mdQ").value, CE = window.APP && window.APP.constructorEPH, AMP = CE && CE.guardada ? CE.guardada(qk, Q) : null;
  const AEi = i => AMP && AMP.ae[i] >= 0 ? AMP.ae[i] : AE[Q.ne[i]];
  if (!AMP && CE && CE.cargar && !mdCalc.intentado[qk]) { mdCalc.intentado[qk] = 1; CE.cargar(qk, Q).then(a => { if (a && $("mdQ").value === qk) mdRun(); }).catch(() => {}); }
  const rg = $("mdReg").value ? +$("mdReg").value : 0, sx = $("mdSexo").value ? +$("mdSexo").value : 0, edv = $("mdEdad").value, wm = $("mdW").value, pop = $("mdPop").value;
  const [e0, e1] = edv ? edv.split("-").map(Number) : [14, 200], N = Q.ed.length, neG = NE_GRUPO($("mdNe") ? $("mdNe").value : "");
  let P = 0, A = 0, O = 0, D = 0, AS = 0, ASI = 0, nFil = 0, sinY = 0, sinW = 0, sinEstado=0, sinPeso=0; const inc = [], wts = [], mz = [];
  let sP = 0, wP = 0, sI = 0, wI = 0, sF = 0, wF = 0, sN = 0, wN = 0;
  const wsel = i => wm === "pondiio" ? Q.wi[i] : wm === "pondera" ? Q.w[i] : 1;
  for (let i = 0; i < N; i++) {
    if ((rg && Q.rg[i] !== rg) || (sx && Q.sx[i] !== sx) || Q.ed[i] < e0 || Q.ed[i] > e1 || (neG && !neG.includes(Q.ne[i]))) continue;
    nFil++; const w = Q.w[i], es = Q.es[i]; if(!E.ephEstadoValido(es)){sinEstado++;continue;} if(!E.ephPesoValido(w)){sinPeso++;continue;} P += w; if (es === 1 || es === 2) A += w; if (es === 1) O += w; if (es === 2) D += w;
    if (es !== 1) continue;
    const asal = Q.co[i] === 3; if (asal && (Q.fo[i] === 1 || Q.fo[i] === 2)) { AS += w; if (Q.fo[i] === 2) ASI += w; }
    const y = Q.y[i]; if (y <= 0) { sinY++; continue; }
    if (Q.wi[i] > 0) { sI += y * Q.wi[i]; wI += Q.wi[i]; } sP += y * w; wP += w;
    const ww = wsel(i); if (ww <= 0) { sinW++; continue; }
    if (asal && Q.fo[i] === 1) { sF += y * ww; wF += ww; } if (asal && Q.fo[i] === 2) { sN += y * ww; wN += ww; }
    const ok = pop === "oc" || (pop === "as" && asal) || (pop === "asf" && asal && Q.fo[i] === 1) || (pop === "asi" && asal && Q.fo[i] === 2) || (pop === "cp" && Q.co[i] === 2);
    if (ok) { inc.push(y); wts.push(ww); }
    if (Q.h[i] > 0 && AEi(i) != null) mz.push(i);
  }
  const POPS = { oc: "ocupados", as: "asalariados", asf: "asalariados formales", asi: "asalariados informales", cp: "cuentapropistas" };
  ctxEPH("tr", { trimestre: $("mdQ").value, unidad: "personas", universo: "población de " + (edv ? e0 + " a " + Math.min(e1, 99) : "14 y más") + " años de los 31 aglomerados urbanos", aglomerado: rg ? $("mdReg").selectedOptions[0].textContent : null,
    filtros: [rg ? "región " + $("mdReg").selectedOptions[0].textContent : null, sx ? (sx === 2 ? "mujeres" : "varones") : null, neG ? "nivel educativo: " + $("mdNe").selectedOptions[0].textContent.toLowerCase() : null, edv ? "edad " + e0 + " a " + Math.min(e1, 99) : "14 años y más", "distribución de ingresos: " + POPS[pop] + " con ingreso de la ocupación principal"].filter(Boolean),
    n_original: N, n_filtrado: nFil, n_efectivo: inc.length, ponderador: (wm === "pondiio" ? "PONDIIO" : wm === "pondera" ? "PONDERA" : "sin ponderar") + " para ingresos; PONDERA para tasas", poblacion: P,
    exclusiones: [sinEstado ? sinEstado+" con estado laboral no válido (excluidos de las tasas)" : null, sinPeso ? sinPeso+" con PONDERA no positivo" : null, sinY ? sinY + " ocupados sin ingreso declarado" : null, sinW ? sinW + " con ponderador de ingresos nulo" : null].filter(Boolean) });
  if (inc.length < 30) { for(const id of ["mdDec","mdLor","mdQr"])if(CH[id]){CH[id].destroy();delete CH[id];} $("mdMin").tBodies[0].replaceChildren(); $("mdOax").replaceChildren(); if($("mdMinRepro"))$("mdMinRepro").closest("p").remove(); $("mdTiles").innerHTML = '<p class="msg warn">Muy pocos casos con ese filtro (' + inc.length + " con ingreso).</p>"; if (window.APP && window.APP.trDespues) window.APP.trDespues(Q, { rg, sx, e0, e1, neG, wm, pop, inc, wts, poco: true }); return; }
  const med = E.wq(inc, wts, 0.5), mean = inc.reduce((s, x, i) => s + x * wts[i], 0) / wts.reduce((s, x) => s + x, 0), gi = E.gini(inc, wts), dec = E.deciles(inc, wts);
  $("mdTiles").innerHTML = [
    tile("Tasa de actividad", P?nf(A / P * 100) + "%":"–", "Población con estado válido · " + (edv ? e0 + " a " + Math.min(e1, 99) : "14 y más") + " años"),
    tile("Tasa de empleo", P?nf(O/P*100)+"%":"–", "Mismo universo y PONDERA"),
    tile("Tasa de desocupación", A?nf(D / A * 100) + "%":"–", "Sobre la población activa"),
    tile("Informalidad asalariada", nf(ASI / AS * 100) + "%", "Sin descuento jubilatorio"),
    tile("Ingreso mediano", "$" + nf(med / 1000, 0) + " mil", "Media $" + nf(mean / 1000, 0) + " mil, pesos del " + qLab($("mdQ").value), true),
    tile("Brecha formal / informal", nf((sF / wF) / (sN / wN), 2) + " veces", "Ingreso medio de asalariados"),
    tile("Coeficiente de Gini", nf(gi.g, 3), "Del ingreso de la ocupación principal. La media con PONDERA queda " + sg((sP / wP) / (sI / wI) * 100 - 100) + "% respecto de la de PONDIIO")
  ].join("");
  chart("mdDec", { type: "bar", data: { labels: dec.sh.map((_, i) => "D" + (i + 1)), datasets: [ds("% del ingreso total", dec.sh, 0, { borderWidth: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { x: {}, y: { title: { display: true, text: "%" } } } } });
  const lz = gi.lor, step = Math.max(1, Math.floor(lz.length / 80)), pts = lz.filter((_, i) => i % step === 0 || i === lz.length - 1);
  chart("mdLor", { type: "scatter", data: { datasets: [ds("Lorenz", pts.map(p => ({ x: p[0] * 100, y: p[1] * 100 })), 0, { showLine: true }), ds("Igualdad perfecta", [{ x: 0, y: 0 }, { x: 100, y: 100 }], 3, { showLine: true, borderDash: [5, 4] })] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, max: 100, title: { display: true, text: "% acumulado de personas" } }, y: { min: 0, max: 100, title: { display: true, text: "% acumulado del ingreso" } } } } });
  if (window.APP && window.APP.trDespues) window.APP.trDespues(Q, { rg, sx, e0, e1, neG, wm, pop, inc, wts, gi, dec, med, mean, sF, wF, sN, wN });
  if ($("mdTr").dataset.modo) return;  // v36: Mercado laboral e Ingresos y desigualdad son descriptivas
  const DUM = ["Mujer", "Asalariado sin aportes", "Cuenta propia", "Patrón"];
  const names = ["Constante", "Años de educación", "Experiencia", "Experiencia² / 100", "Mujer", "Asalariado sin aportes", "Log de horas", "Cuenta propia", "Patrón"];
  const rows = mz.filter(i => wm === "none" || wsel(i) > 0);
  const X = rows.map(i => { const ex = Math.max(0, Q.ed[i] - AEi(i) - 6); return [1, AEi(i), ex, ex * ex / 100, Q.sx[i] === 2 ? 1 : 0, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Math.log(Q.h[i]), Q.co[i] === 2 ? 1 : 0, Q.co[i] === 1 ? 1 : 0]; });
  const keep = names.map((_, j) => j === 0 || X.some(x => x[j] !== X[0][j])), Xk = X.map(x => x.filter((_, j) => keep[j])), nk = names.filter((_, j) => keep[j]);
  const y = rows.map(i => Math.log(Q.y[i])), w = wm === "none" ? null : rows.map(wsel);
  const se = $("mdSe").value === "cl" ? "cluster" : "hc1", cl = se === "cluster" ? rows.map(i => Q.ag[i]) : null;
  const m = E.ols(y, Xk, { se, cl, w });
  const error = E.olsErr;
  const diag = { vif: E.vif(Xk, nk, { w }) };
  E.mostrarDiagnosticosLineales("mdMinLineal", diag, { eph: true });
  const trimestre = $("mdQ").value, metodo = w ? "MCP" : "MCO";
  $("mdMinMsg").textContent = (m ? m.warn.join(" ") : error) + (m ? " Años de educación " + (AMP ? "de las bases ampliadas (nivel más alto cursado, si lo terminó y años aprobados)." : "aproximados con el nivel educativo.") : "");
  if (m) {
    const especificacion = { trimestre, ponderador: w ? wm.toUpperCase() : null, covarianza: se, y: "Log de ingreso de la ocupación principal",
      x: nk, edad: edv || null, sexo: sx || null, region: rg || null, ...E.identidadLineal() };
    const avisos = [E.avisosLineales.eph, E.avisosLineales.vif, E.avisosLineales.inferencia];
    const muestra = E.muestraTrimestreComun(trimestre, m.n);
    E.capturarComun?.("mdTr", { metodo: metodo + " Mincer", nombre: "Ecuación de Mincer", especificacion, muestra,
      bloques: [E.bloqueComun("Ecuación de Mincer", m, nk)], insumos: [y, Xk, w, cl],
      diagnosticos: { ...diag, covarianza: m.V, gl: m.df }, avisos });
    if (A4().reproBtn) A4().reproBtn("mdMin", "ecuacion_mincer.py", () => ({
      titulo: "Ecuación de Mincer, " + qLab(trimestre), y, X: Xk, names: nk, se, cl, w,
      b: m.b, V: m.V, diagnostics: diag, metodo: metodo + " · " + m.tipo,
      metadata: { ...especificacion, muestra, avisos: [...avisos, ...m.warn] }
    }));
  }
  // Regresión por cuantiles sobre una submuestra fija para que sea rápida
  const R0 = E.rng(17), sub = rows.length > 5000 ? rows.filter(() => R0.u() < 5000 / rows.length) : rows;
  const Xs = sub.map(i => { const ex = Math.max(0, Q.ed[i] - AEi(i) - 6); return [1, AEi(i), ex, ex * ex / 100, Q.sx[i] === 2 ? 1 : 0, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Math.log(Q.h[i]), Q.co[i] === 2 ? 1 : 0, Q.co[i] === 1 ? 1 : 0]; });
  const ys = sub.map(i => Math.log(Q.y[i])), ws = wm === "none" ? null : sub.map(wsel), TAU = [0.1, 0.25, 0.5, 0.75, 0.9];
  const keepQ = (Xs[0] || []).map((_, j) => j === 0 || Xs.some(x => x[j] !== Xs[0][j])), XsK = Xs.map(x => x.filter((_, j) => keepQ[j])), pos = j => keepQ[j] ? keepQ.slice(0, j).filter(Boolean).length : -1;
  const qb = TAU.map(t => E.qreg(ys, XsK, t, ws));
  if (qb.some(b => !b)) { if (CH.mdQr) { CH.mdQr.destroy(); delete CH.mdQr; } }
  else { const dsq = [ds("Años de educación (% por año)", qb.map(b => b[pos(1)] * 100), 0, { pointRadius: 3 })]; if (pos(4) > 0) dsq.push(ds("Mujer (%)", qb.map(b => (Math.exp(b[pos(4)]) - 1) * 100), 1, { pointRadius: 3 })); if (pos(5) > 0) dsq.push(ds("Asalariado sin aportes (%)", qb.map(b => (Math.exp(b[pos(5)]) - 1) * 100), 3, { pointRadius: 3 }));
    chart("mdQr", { type: "line", data: { labels: TAU.map(t => "p" + Math.round(t * 100)), datasets: dsq }, options: { scales: { x: { title: { display: true, text: "Cuantil del ingreso" } }, y: { title: { display: true, text: "Efecto aproximado (%)" } } } } }); }
  // Oaxaca-Blinder del ingreso horario
  const ox = mz.filter(i => wm === "none" || wsel(i) > 0), XO = i => { const ex = Math.max(0, Q.ed[i] - AEi(i) - 6); return [1, AEi(i), ex, ex * ex / 100, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Q.co[i] === 2 ? 1 : 0, Q.co[i] === 1 ? 1 : 0]; };
  const lwh = i => Math.log(Q.y[i] / (Q.h[i] * 4.3)), gV = ox.filter(i => Q.sx[i] === 1), gM = ox.filter(i => Q.sx[i] === 2);
  const oa = gV.length > 50 && gM.length > 50 ? E.oaxaca(gV.map(lwh), gV.map(XO), gV.map(i => wm === "none" ? 1 : wsel(i)), gM.map(lwh), gM.map(XO), gM.map(i => wm === "none" ? 1 : wsel(i))) : null;
  const ON = ["Constante", "Educación", "Experiencia", "Experiencia²", "Sin aportes", "Cuenta propia", "Patrón"];
  const oaL = oa ? E.lecturaOaxaca(oa, "varones", "mujeres") : null;
  $("mdOax").innerHTML = oa ? `<div class="tiles" style="margin:6px 0 10px">${oaL.tiles.map((t, j) => `<div class="tile${j ? "" : " key"}"><div class="l">${t[0]}</div><div class="v">${t[1]}</div><div class="d">${t[2]}</div></div>`).join("")}</div><p>${esc(oaL.texto)}</p><table><thead><tr><th>Variable</th><th>Parte explicada</th><th>Media varones</th><th>Media mujeres</th></tr></thead><tbody>${ON.slice(1).map((n, j) => `<tr><td>${n}</td><td>${sg(oa.expl[j + 1], 3)}</td><td>${nf(oa.mA[j + 1], 2)}</td><td>${nf(oa.mB[j + 1], 2)}</td></tr>`).join("")}</tbody></table><p class="note">Parte explicada por variable, en puntos de log: un valor negativo indica que esa característica favorece a las mujeres (por ejemplo, más años de educación).</p>` : '<p class="msg warn">Pocos casos para la descomposición con este filtro.</p>';
  $("mdMin").tBodies[0].innerHTML = m ? nk.map((n, i) => `<tr><td>${esc(n)}</td><td>${nf(m.b[i], 3)}${stars(m.p[i])}</td><td>${nf(m.se[i], 3)}</td><td>${DUM.includes(n) ? sg((Math.exp(m.b[i]) - 1) * 100) + "%" : n === "Años de educación" ? sg(m.b[i] * 100) + "% por año" : n === "Log de horas" ? "elasticidad" : ""}</td><td>${m.p[i] < 0.001 ? "<0,001" : nf(m.p[i], 3)}</td></tr>`).join("") : "";
  if ($("mdMinN")) $("mdMinN").textContent = m ? nf(m.n, 0) + " observaciones · R² " + nf(m.r2, 3) + "." : "";
}
["mdQ", "mdReg", "mdSexo", "mdEdad", "mdNe", "mdW", "mdPop", "mdSe"].forEach(id => $(id) && $(id).addEventListener("change", mdRun));
// v36 (Etapa 6): filtro por nivel educativo; «pri» agrupa sin instrucción y primaria
const NE_GRUPO = v => !v ? null : v === "pri" ? [7, 1, 2] : [+v];
let mdCur = "ev";
// Revisión 14 (158): cada vista de microdatos declara el contexto efectivo de su cálculo (universo, unidad, filtros, N original,
// N filtrado, N efectivo, ponderador, población expandida y exclusiones). La barra de contexto lo muestra tal cual; no cuenta la base.
const EPHCTX = {};
const ctxEPH = (vista, c) => { EPHCTX[vista] = Object.assign({ vista, generado: Date.now() }, c); if (window.APP && window.APP.pintarCtxEPH) window.APP.pintarCtxEPH(); };
const MDR = { ev: evRun, tr: mdRun }, MDB = { ev: "mdEv", tr: "mdTr" };
$("mdSub").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; mdCur = b.dataset.v; $("mdSub").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); for (const k in MDB) $(MDB[k]).hidden = k !== mdCur; MDR[mdCur](); });

/* ============ 04 MODELOS ============ */
const val = id => +$(id).value, out = (id, d) => $(id + "o").textContent = nf(val(id), d);
/* ============ 04 MODELOS y 05 SIMULADOR: en simulacion.js (v63) ============ */
const SIMB = window.ECO_SIM.correr("base", { $, CH, E, PAL, SR, chart, ds, esc, nf, sg, sinGraf, state, tile, val, out });
const { MODR, siRun, siShock, REMB } = SIMB;

/* ============ Navegación y tema ============ */
const PTfin = Math.max(E.mi("2026-09"), E.finDatos(SR, ["infm", "dep"])), PT = E.passThrough(SR, E.mi("2017-02"), PTfin); state.theta = PT.err ? 0.2 : PT.thetaQ; state.thetaTxt = "traspaso trimestral (depreciación repartida en el trimestre) estimado con inflación mensual y depreciación, " + E.lab(E.mi("2017-02")) + " a " + E.lab(PTfin) + "; la persistencia posterior la genera la indexación del modelo";  // v33: la ventana avanza con los datos
const MODS = { observatorio: () => { obsTiles(); obsDraw(); }, econometria: () => ECOR[ANB.getEco()](), microdatos: () => MDR[mdCur](), modelos: () => MODR[SIMB.getMod()](), simulador: siRun };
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
window.APP = { EPHCTX, ctxEPH, REMB, E, SR, $, nf, sg, esc, stars, PAL, chart, ds, tile, CH, loadQ, qLab, qMid, MQ, AE, RGN, EPQ, realQ, ipcQ, val, out, AGN, DOUT, realRows, state, ECOR, ECOB, MODR, MDR, MDB, MODS, route, MON, OBS, TSL, TSALL, TSV, TSL, UNIT, TFN, obsTiles, obsDraw, setEco: ANB.setEco, setMd: v => { mdCur = v; }, setMod: SIMB.setMod };
}
