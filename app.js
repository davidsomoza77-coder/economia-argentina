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

/* ============ 02 ECONOMETRÍA: SERIES ============ */
const TSV = ["pibra", "rprimp", "rfinp", "recp", "infm", "infa", "reme", "remerr", "rem12", "remn12", "utdt", "trealx", "dep", "cclm", "mepm", "brccl", "brmep", "brblue", "emaem", "emaea", "ipia", "salra", "salnra", "salpra", "salpua", "sipaa", "treal", "badlar", "basea", "basera", "recra", "expoa", "impoa", "resd", "saldo", "ivar", "ganr", "dexr", "aporr", "m2pr", "prestr", "deppr", "circr", "prdep", "rprim12", "rfin12", "tpm", "pf30", "pfreal", "embi", "bandpos", "infnuc", "infreg", "infest", "infnuca", "infrega", "infesta", "smvmr", "hminr", "isaca", "iti", "fed", "usinf", "fedreal"].filter(k => SR.S[k]);
const TSL = ["ipc", "tc", "ccl", "mep", "blue", "tcr", "itcrm", "emae", "ipi", "sal", "salr", "salnrr", "sipa", "res", "expo", "impo"].filter(k => SR.S[k]);
// Catálogo universal: las series publicadas que entran solas (sin estar en las listas de arriba) se suman a los selectores.
Object.keys(SR.S).filter(k => SR.S[k].auto && !TSV.includes(k) && !TSL.includes(k)).forEach(k => (SR.S[k].tipo === "tasa" ? TSV : TSL).push(k));
EPH_AG.forEach(k => (SR.S[k].tipo === "tasa" ? TSV : TSL).push(k));
const TSALL = TSV.concat(TSL);
const optG = (arr, lab) => `<optgroup label="${lab}">` + arr.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join("") + "</optgroup>";
$("tsY").innerHTML = optG(TSV, "Variaciones y tasas") + optG(TSL, "Niveles (conviene transformarlos)");
$("tsX").innerHTML = [...new Set(TSALL.concat(Object.keys(SR.S)))].map(k => `<label><input type="checkbox" value="${k}">${esc(SR.S[k].n)}</label>`).join("");
const MON = SR.idx.filter((_, k) => k > 0);
$("tsFrom").innerHTML = $("tsTo").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join("");
const PRE = { pt: { y: "infm", x: ["dep"], L: 3, yl: true, f: "2017-02", t: "2026-09" }, ph: { y: "infm", x: ["emaea"], L: 2, yl: true, f: "2018-01", t: "2026-08" }, tr: { y: "emaea", x: ["treal"], L: 3, yl: true, f: "2018-01", t: "2026-08" }, sr: { y: "salra", x: ["infa"], L: 2, yl: true, f: "2018-01", t: "2026-08" }, nr: { y: "salnra", x: ["salpra", "infa"], L: 0, yl: true, f: "2018-01", t: "2026-08" }, din: { y: "infa", x: ["basea"], L: 6, yl: true, f: "2018-01", t: "2026-05" }, rec: { y: "recra", x: ["emaea"], L: 0, yl: true, f: "2018-01", t: "2026-08" }, emp: { y: "sipaa", x: ["emaea"], L: 3, yl: true, f: "2018-01", t: "2024-11" }, tcx: { y: "expo", yt: "da", x: ["tcr"], xt: "da", L: 6, yl: true, f: "2018-01", t: "2026-09" }, brc: { y: "infm", x: ["brccl"], L: 3, yl: true, f: "2017-02", t: "2026-09" }, phe: { y: "infm", x: ["reme", "emaea", "dep"], L: 0, yl: true, f: "2017-02", t: "2026-08" }, adp: { y: "rem12", x: ["infa"], L: 1, yl: true, f: "2017-02", t: "2026-09" }, sor: { y: "remerr", x: ["dep"], L: 1, yl: false, f: "2017-02", t: "2026-09" }, trx: { y: "emaea", x: ["trealx"], L: 3, yl: true, f: "2017-04", t: "2026-08" } };
function tsPreset() {
  const p = PRE[$("tsPreset").value]; if (!p) return;
  if ($("tsXspec")) $("tsXspec").value = "{}"; if($("tsFq")) $("tsFq").value="auto";
  $("tsY").value = p.y; $("tsX").querySelectorAll("input").forEach(i => i.checked = p.x.includes(i.value));
  $("tsL").value = p.L; $("tsYlag").checked = p.yl; $("tsSe").value = "hac"; $("tsYt").value = p.yt || "niv"; $("tsXt").value = p.xt || "niv";
  $("tsFrom").value = E.mi(p.f); { const ft = E.finDatos(SR, [p.y, ...p.x]); $("tsTo").value = MON.includes(ft) && ft >= E.mi(p.t) ? ft : E.mi(p.t); }  // v33: hasta el último dato común
}
function tsRun() {
  E.invalidarComun?.("ecoTs");
  window.APP && (window.APP.tsResultado=null); window.APP && (window.APP.tsUltimo=null);
  if($("tsDiag"))$("tsDiag").replaceChildren();
  E.limpiarDiagnosticosLineales("tsLineal");
  const se = $("tsSe").value, ponderado = se === "mcpf", orden = $("tsBgOrder");
  $("tsBgLabel").hidden = $("tsBgRange").hidden = ponderado;
  orden.disabled = true;
  orden.removeAttribute("max");
  $("tsBgSuggested").replaceChildren();
  $("tsBgRange").textContent = "";
  $("tsLo").textContent = $("tsL").value;
  const x = [...$("tsX").querySelectorAll("input:checked")].map(i => i.value).filter(v => v !== $("tsY").value);
  const msg = $("tsMsg");
  $("tsTiles").innerHTML = ""; $("tsTab").tBodies[0].innerHTML = "";
  for(const id of ["tsChart","tsSc"]) if(CH[id]){CH[id].destroy();delete CH[id];}
  if($("tsTabRepro")) $("tsTabRepro").closest("p").remove();
  state.cand=null;
  if (!x.length) { msg.innerHTML = '<p class="msg warn">Elegí al menos un regresor distinto de la variable dependiente.</p>'; return; }
  const yk = $("tsY").value, yt = $("tsYt").value, xt0 = $("tsXt").value, S2 = {};
  // v27 (155 y UX-39): una sola transformación por variable. Cada regresor puede tener su transformación y sus rezagos
  // (#tsXspec); los que no los declaran usan los valores por defecto. La serie se transforma una vez, desde su nivel.
  const spec = (() => { try { return JSON.parse(($("tsXspec") || {}).value || "{}") || {}; } catch (e) { return {}; } })();
  const trOf = k => (spec[k] && spec[k].tr) || xt0, LOf = k => spec[k] && Number.isInteger(spec[k].L) ? spec[k].L : +$("tsL").value, xt = x.length === 1 ? trOf(x[0]) : xt0;
  const trimestre = $("tsFq").value === "T", reglas=[];
  function preparar(k,tr){const s=SR.S[k];let v=s.v,f=s.f,n=s.n,u=UNIT(k,tr);if(trimestre){const q=E.aTrimestral(k,SR,window.ECO_CAT);if(q.regla==="sinregla")throw Error("La serie "+s.n+" no tiene regla de agregación trimestral.");v=q.v;f="T";reglas.push(s.n+": "+q.etiqueta);if(q.regla==="comp"){n=n.replace(/mensual/gi,"trimestral");if(n===s.n)n+=" (acumulado trimestral)";if(tr==="niv")u="% trimestral";}}if(tr==="real"||tr==="realda"){/* v33: misma regla y misma cuenta que el Explorador y el resto de Econometría */const apto=E.deflactable(s.u,s.n);if(!apto.ok)throw Error(s.n+": no se puede descontar la inflación. "+apto.motivo);const d=E.deflactar(v,f,SR,{rezago:s.ephAgregado?E.nucleo.REZAGO_INGRESOS_EPH:0});reglas.push(s.n+": descontada la inflación con el IPC, en pesos de "+(f==="T"?E.labQ(d.ref):E.lab(d.ref))+(s.ephAgregado?" (IPC del mes anterior a la entrevista)":""));return {n:n+TFN(tr),u,v:tr==="real"?d.v:E.tfSerie({...s,v:d.v,f},"da"),f};}
  return {n:n+TFN(tr),u,v:E.tfSerie({...s,v,f},tr),f};}
  try {S2.Y=preparar(yk,yt);x.forEach(k=>S2["X:"+k]=preparar(k,trOf(k)));}catch(e){msg.textContent=e.message;return;}
  $("tsFqInfo").textContent = (trimestre ? "Trimestral. Se agregan antes de transformar. " : "Cada serie en su frecuencia. Para combinar EPH con series mensuales, elegí trimestral. ") + reglas.join("; ");
  const r = E.tsReg({ idx: SR.idx, S: S2 }, { y: "Y", x: x.map(k => "X:" + k), lags: +$("tsL").value, lagsBy: Object.fromEntries(x.map(k => ["X:" + k, LOf(k)])), ylag: $("tsYlag").checked, from: +$("tsFrom").value, to: +$("tsTo").value, se, influence: true });
  const privado = [yk, ...x].some(k => SR.S[k].propia || SR.S[k].csv || SR.S[k].virtual || SR.S[k].fx);
  $("tsLineal").toggleAttribute("data-privado", privado);
  if (r.err) {
    msg.innerHTML = `<p class="msg warn">${esc(r.err)}</p>`;
    if (r.X && !ponderado) {
      E.mostrarDiagnosticosLineales("tsLineal", { vif: E.vif(r.X, r.names) });
      msg.insertAdjacentHTML("beforeend", '<p class="note">La pestaña Diagnósticos muestra el VIF de la matriz disponible.</p>');
    }
    return;
  }
  const ids = r.lab.map(r.step === 3 ? E.labQ : E.lab);
  // v35: residuos y dependiente para el correlograma (econometria_flujo.js)
  window.APP.tsUltimo = { lab: r.lab.slice(), step: r.step, y: r.yv.slice(), res: r.yv.map((v, i) => v - r.X[i].reduce((s, x, j) => s + x * r.b[j], 0)) }; document.dispatchEvent(new Event("eco:ts"));
  const diag = { vif: E.vif(r.X, r.names, { w: r.w }) };
  if (!ponderado) {
    const maxOrder = E.bgMaxOrder(r.lab, r.step, r.k);
    orden.disabled = !maxOrder;
    if (maxOrder) {
      orden.max = maxOrder;
      $("tsBgSuggested").replaceChildren(...[1, 4, 12].filter(p => p <= maxOrder).map(p => new Option(p, p)));
      $("tsBgRange").textContent = "Orden disponible: 1 a " + maxOrder + " " + (r.step === 3 ? "trimestres." : "meses.");
    }
    diag.bg = E.bgTest(r, r.X, r.lab, r.step, orden.valueAsNumber);
    diag.influence = E.influence(r, r.yv, ids);
  }
  E.mostrarDiagnosticosLineales("tsLineal", diag);
  const frecuencia = r.step === 3 ? "T" : "M", regresores = x.map(k => ({ id: k, tr: trOf(k), L: LOf(k) }));
  const avisos = ["Asociación estadística. La estimación no identifica causalidad.", E.avisosLineales.inferencia, E.avisosLineales.vif,
    ...(!ponderado ? [E.avisosLineales.bg, E.avisosLineales.influencia] : [])];
  const identidad = E.identidadLineal();
  const especificacion = { y: yk, x: regresores, transformacion: yt, frecuencia, rezago_y: $("tsYlag").checked,
    errores: r.tipo, covarianza: ponderado ? "hc1" : se, unidad: S2.Y.u, orden_bg: diag.bg?.order ?? null, ...identidad };
  const muestra = { n: r.n, desde: E.mesComun(r.lab[0]), hasta: E.mesComun(r.lab.at(-1)), frecuencia };
  const diagnosticos = privado && diag.influence ? { ...diag, influence: { err: diag.influence.err, limits: diag.influence.limits } } : diag;
  E.capturarComun?.("ecoTs", { metodo: "MCO/MCP series", nombre: S2.Y.n, especificacion, muestra,
    bloques: [E.bloqueComun("Regresión", r, r.names)], insumos: [r.lab, r.yv, r.X, r.w || null],
    privado, avisos, diagnosticos: { ...diagnosticos, covarianza: r.V, gl: r.df, periodos: r.lab } });
  $("tsTab").tBodies[0].innerHTML = r.names.map((n, i) => `<tr><td>${esc(n)}</td><td>${nf(r.b[i], 3)}${stars(r.p[i])}</td><td>${nf(r.se[i], 3)}</td><td>${nf(r.t[i], 2)}</td><td>${nf(r.p[i], 3)}</td></tr>`).join("");
  const T = [tile("Observaciones", nf(r.n, 0), (r.step===3?E.labQ:E.lab)(r.lab[0]) + " a " + (r.step===3?E.labQ:E.lab)(r.lab[r.lab.length - 1])), tile("R²", nf(r.r2, 3), "Errores " + esc(r.tipo))];
  const r0 = E.ols(r.yv, r.X, { se: "clasico" }), bp = r0 && E.bpTest ? E.bpTest(r0, r.X) : null, wh = r0 && E.whiteTest ? E.whiteTest(r0, r.X) : null;
  if (bp && wh) T.push(tile("Heterocedasticidad", "p = " + nf(bp.p, 3) + " / " + nf(wh.p, 3), "Breusch-Pagan / White" + (wh.cross ? " con productos cruzados" : " sin productos cruzados") + (Math.min(bp.p, wh.p) < 0.05 ? ": hay heterocedasticidad, usá errores robustos" : "")));
  // Raíz unitaria de cada variable del modelo (ADF con constante y KPSS) sobre el mismo período, sin comprimir huecos
  const inP = v => v.map((z, k) => SR.idx[k] >= +$("tsFrom").value && SR.idx[k] <= +$("tsTo").value ? z : null).filter((z,k)=>r.step!==3 || SR.idx[k]%3===2);
  const vars = [["Y", S2.Y]].concat(x.map(k => ["X:" + k, S2["X:" + k]])), ur = vars.map(([kk, o]) => ({ n: o.n, a: E.adf(inP(o.v), 2), k: E.kpss(inP(o.v)) }));
  const nonSt = ur.filter(u => u.a && !u.a.rej5), yNon = ur[0].a && !ur[0].a.rej5;
  if (ur[0].a) T.push(tile("Raíz unitaria de la dependiente", "ADF t = " + nf(ur[0].a.t, 2) + (ur[0].k ? " · KPSS " + nf(ur[0].k.stat, 2) : ""), ur[0].a.rej5 ? "ADF rechaza la raíz unitaria al 5%" + (ur[0].k && ur[0].k.rej5 ? ", pero KPSS rechaza estacionariedad: resultado ambiguo" : "") : "ADF no rechaza: posible raíz unitaria"));
  let urTxt = "";
  if (nonSt.length) {
    const eg = yNon && nonSt.length > 1 ? E.engleGranger(inP(S2.Y.v), x.filter(k => { const u = ur[1 + x.indexOf(k)]; return u.a && !u.a.rej5; }).map(k => inP(S2["X:" + k].v))) : null;
    urTxt = ` Posible raíz unitaria (ADF no rechaza al 5%) en: ${esc(nonSt.map(u => u.n).join(", "))}. ${eg ? (eg.rej5 ? `La prueba de Engle y Granger rechaza la ausencia de cointegración (t = ${nf(eg.t, 2)}, crítico al 5% ${nf(eg.cv5, 2)}, p = ${nf(eg.p, 3)}, ${eg.n} observaciones): la relación en niveles puede no ser espuria.` : `La prueba de Engle y Granger no rechaza la ausencia de cointegración (t = ${nf(eg.t, 2)}, crítico al 5% ${nf(eg.cv5, 2)}, p = ${nf(eg.p, 3)}, ${eg.n} observaciones): con variables integradas no cointegradas la regresión puede ser espuria; conviene usar diferencias o variaciones.`) : yNon ? "Con la dependiente integrada y regresores estacionarios, la inferencia habitual no es válida." : "Mezclar variables integradas y estacionarias complica la inferencia; conviene transformarlas."}`;
  }
  if (r.warn && r.warn.length) urTxt += " " + r.warn.map(esc).join(" ");
  let txt = "";
  const isPT = r.step !== 3 && yk === "infm" && yt === "niv" && xt === "niv" && x.length === 1 && x[0] === "dep" && $("tsYlag").checked && LOf("dep") >= 2;
  if (isPT) {
    const L = LOf("dep"), P = E.ptDyn(r.b.slice(1, L + 2), r.b[L + 2]);
    T.unshift(tile("Traspaso acumulado a 3 meses", nf(P.c3 * 100, 0) + "%", "Incluye la inflación que se arrastra mes a mes", true), tile("A 6 y 12 meses", nf(P.c6 * 100, 0) + "% / " + nf(P.c12 * 100, 0) + "%", "Respuesta acumulada"), tile("Largo plazo", P.lr != null ? nf(P.lr * 100, 0) + "%" : "no definido", P.stable ? "Solo existe porque |ρ| < 1" : "La inercia estimada no es menor que 1"));
    txt = `<div class="msg ok">La respuesta se calcula mes a mes: ψ<sub>0</sub> = β<sub>0</sub> y ψ<sub>h</sub> = β<sub>h</sub> + ρ·ψ<sub>h−1</sub>, con inercia ρ = ${nf(P.rho, 2)}. Con esta muestra, una depreciación de 10% sube los precios ${nf(P.c1 * 10)}% en el mes, ${nf(P.c3 * 10)}% acumulado a 3 meses y ${nf(P.c12 * 10)}% a 12 meses. La suma de los coeficientes de la depreciación sin la inercia da ${nf(P.sumB3 * 10)}%: omitir la inflación rezagada subestima el traspaso. Es una respuesta condicional a esta especificación, no un efecto causal: la depreciación también responde a los mismos shocks que la inflación.${urTxt} <button class="btn" id="tsUse" style="margin-top:10px;display:block">Usar este traspaso en el simulador (θ trimestral = ${nf(P.thetaQ, 3)})</button></div>`;
    state.cand = { v: P.thetaQ, txt: "traspaso trimestral de una depreciación repartida en el trimestre, estimado con inflación mensual y depreciación, " + E.lab(r.lab[0]) + " a " + E.lab(r.lab[r.lab.length - 1]) + "; la persistencia posterior la genera la indexación del modelo" };
  } else {
    const sig = r.names.map((n, i) => ({ n, p: r.p[i] })).filter((z, i) => i > 0 && z.p < 0.05).map(z => z.n);
    txt = `<p class="msg">${sig.length ? "Significativos al 5%: " + esc(sig.join(", ")) + "." : "Ningún regresor es significativo al 5%."} Una correlación entre series no identifica causalidad; para eso está el módulo de diseños causales.${urTxt}</p>`;
  }
  $("tsTiles").innerHTML = T.filter(t=>!$("tsDiag")||!/(Heterocedasticidad|Raíz unitaria de la dependiente)/.test(t)).join(""); if($("tsDiag"))$("tsDiag").innerHTML=T.filter(t=>/(Heterocedasticidad|Raíz unitaria de la dependiente)/.test(t)).join(""); msg.innerHTML = txt;
  if (!privado) window.APP.tsResultado = { tipo: "series-mco-v1", ...identidad, estimador: se, nombre: S2.Y.n, unidad: S2.Y.u,
    dependiente: yk, transformacion: yt, frecuencia, muestra: r.lab.slice(), n: r.n, r2: Number.isFinite(r.r2) ? r.r2 : null,
    errores: r.tipo, regresores, ylag: especificacion.rezago_y, gl: r.df, covarianza: r.V, diagnosticos, avisos: [...avisos, ...r.warn],
    coeficientes: r.names.map((nombre, i) => ({ nombre, b: r.b[i], ee: r.se[i], p: r.p[i] })) };
  if (A4().tsNota) msg.insertAdjacentHTML("afterbegin", A4().tsNota(r, yk, x));
  if (A4().reproBtn) A4().reproBtn("tsTab", "regresion_series.py", () => ({
    titulo: "Regresión de series de tiempo: " + S2.Y.n, y: r.yv, X: r.X, names: r.names, se: especificacion.covarianza, w: r.w,
    lags: +(r.tipo.match(/(\d+) rezagos/)?.[1] || 0), time: r.lab, timeStep: r.step, ids, diagnostics: diag,
    b: r.b, V: r.V, metodo: (ponderado ? "MCP factible con los pesos finales 1/ĥ · " : "MCO · ") + r.tipo,
    metadata: { ...especificacion, muestra, periodos: r.lab, avisos: [...avisos, ...r.warn] }
  }));
  if ($("tsUse")) $("tsUse").onclick = () => { state.theta = state.cand.v; state.thetaTxt = state.cand.txt; $("siTh").value = "est"; location.hash = "#simulador"; };
  chart("tsChart", { type: "line", data: { labels: r.lab.map(r.step===3?E.labQ:E.lab), datasets: [ds("Observado", r.yv, 0), ds("Ajustado", r.fit, 1, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: r.step === 3 ? "Trimestre" : "Mes" }, ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: S2.Y.n + " (" + S2.Y.u + ")" } } } } });
  const x0 = S2["X:" + x[0]], pts = [];
  SR.idx.forEach((t, k) => { if (t < +$("tsFrom").value || t > +$("tsTo").value) return; if (S2.Y.v[k] != null && x0.v[k] != null) pts.push({ x: x0.v[k], y: S2.Y.v[k] }); });
  const sr = pts.length > 5 ? E.ols(pts.map(p => p.y), pts.map(p => [1, p.x]), { se: "clasico" }) : null, xs = pts.map(p => p.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
  $("tsScT").textContent = "Dispersión con " + x0.n.toLowerCase() + (r.step === 3 ? " (mismo trimestre)" : " (mismo mes)");
  chart("tsSc", { type: "scatter", data: { datasets: [ds(r.step===3?"Trimestres":"Meses", pts, 0, { pointRadius: 3, backgroundColor: "rgba(45,121,192,.45)", borderWidth: 0 }), ...(sr ? [ds("Recta simple (pendiente " + nf(sr.b[1], 3) + ")", [{ x: xmin, y: sr.b[0] + sr.b[1] * xmin }, { x: xmax, y: sr.b[0] + sr.b[1] * xmax }], 1, { showLine: true, pointRadius: 0 })] : [])] }, options: { interaction: { mode: "nearest", intersect: true }, scales: { x: { title: { display: true, text: x0.n + " (" + x0.u + ")" } }, y: { title: { display: true, text: S2.Y.n + " (" + S2.Y.u + ")" } } } } });
}
$("tsPreset").addEventListener("change", () => { tsPreset(); tsRun(); });
// v33: «Real» solo para una dependiente en pesos corrientes, con la misma regla que el resto de la plataforma
const realY = () => { const k = $("tsY").value, apto = SR.S[k] ? E.deflactable(SR.S[k].u, SR.S[k].n) : { ok: false, motivo: "" }; for (const v of ["real", "realda"]) { const o = $("tsYt").querySelector(`[value="${v}"]`); if (!o) continue; o.disabled = !apto.ok; o.title = apto.ok ? "" : apto.motivo; o.textContent = E.TF[v] + (apto.ok ? "" : " · no aplica"); } if (!apto.ok && /^real/.test($("tsYt").value)) $("tsYt").value = "niv"; };
$("tsY").addEventListener("change", realY); setTimeout(realY, 0);
["tsY", "tsL", "tsYlag", "tsSe", "tsBgOrder", "tsFrom", "tsTo", "tsYt", "tsXt", "tsFq"].forEach(id => $(id).addEventListener(id === "tsL" ? "input" : "change", () => { $("tsPreset").value = "custom"; tsRun(); }));
$("tsX").addEventListener("change", () => { $("tsPreset").value = "custom"; tsRun(); });


/* ============ 02 ECONOMETRÍA: VAR ============ */
const vOpts = TSV.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join("");
["vV1", "vV2", "vV3", "vV4"].forEach((id, j) => $(id).innerHTML = (j >= 2 ? '<option value="">Ninguna</option>' : "") + vOpts);
$("vV1").value = "dep"; $("vV2").value = "infm"; $("vV3").value = "emaem"; $("vV4").value = "";
$("vFrom").innerHTML = $("vTo").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join("");
$("vFrom").value = E.mi("2017-02"); $("vTo").value = Math.max(E.mi("2026-08"), E.finDatos(SR, ["dep", "infm", "emaem"]));
function varRun() {
  E.invalidarComun?.("ecoVar");
  $("vLo").textContent = $("vL").value;
  const ks = [...new Set(["vV1", "vV2", "vV3", "vV4"].map(id => $(id).value).filter(Boolean))];
  const prev = $("vImp").value;
  $("vImp").innerHTML = ks.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join(""); if (ks.includes(prev)) $("vImp").value = prev;
  if (ks.length < 2) { $("vTiles").innerHTML = '<p class="msg warn">Elegí al menos 2 variables distintas.</p>'; $("vCharts").innerHTML = ""; return; }
  // Frecuencia nativa y calendario: no se mezclan series mensuales y trimestrales, y no se comprimen los huecos
  const fq = ks.map(k => SR.S[k].f === "T" ? "T" : "M");
  if (new Set(fq).size > 1) { $("vTiles").innerHTML = '<p class="msg warn">Las variables tienen frecuencias distintas (' + esc(ks.filter((k, i) => fq[i] === "T").map(k => SR.S[k].n).join(", ")) + ' es trimestral). Un VAR necesita que todas tengan la misma frecuencia.</p>'; $("vCharts").innerHTML = ""; return; }
  const st = fq[0] === "T" ? 3 : 1, unitV = st === 3 ? "Trimestres" : "Meses";
  const f = +$("vFrom").value, t = +$("vTo").value, all = [], allT = [];
  SR.idx.forEach((x, k) => { if (x < f || x > t) return; const r = ks.map(v => SR.S[v].v[k]); if (r.every(v => E.isNum(v))) { all.push(r); allT.push(x); } });
  const run = E.longestRun(allT, st), rows = all.slice(run.from, run.to + 1), labs = allT.slice(run.from, run.to + 1), dropped = all.length - rows.length;
  const p = +$("vL").value;
  if (rows.length < 12 + p * ks.length) { $("vTiles").innerHTML = '<p class="msg warn">Muy pocas observaciones para ese VAR.</p>'; $("vCharts").innerHTML = ""; return; }
  const v = E.varRun(rows, p, 12, 300);
  if (!v) { $("vTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "variables colineales") + '</p>'; return; }
  const j = ks.indexOf($("vImp").value) < 0 ? 0 : ks.indexOf($("vImp").value);
  E.capturarComun?.('ecoVar',{metodo:'VAR',nombre:'VAR · '+ks.join(', '),especificacion:{series:ks,rezagos:p,impulso:ks[j],horizonte:12,replicas:300},muestra:{n:v.m.n,desde:E.mesComun(labs[p]),hasta:E.mesComun(labs.at(-1)),frecuencia:st===3?'T':'M'},bloques:ks.map((k,i)=>E.bloqueComun('Ecuación '+k,{b:v.m.B[i]},['Constante',...Array.from({length:p},(_,l)=>ks.map(k=>k+' L'+(l+1))).flat()],v.m.n)),insumos:[labs,rows],diagnosticos:{rho:v.rho,estable:v.stable,granger:v.gr},pronostico:null,privado:ks.some(k=>SR.S[k].propia||SR.S[k].csv||SR.S[k].virtual||SR.S[k].fx),avisos:['Orden de Cholesky; no acredita causalidad estructural.',...(!v.stable?['VAR no estable.']:[])]});
  $("vTiles").innerHTML = [tile("Observaciones", nf(v.m.n, 0), E.lab(labs[p]) + " a " + E.lab(labs[labs.length - 1])), tile("Variables y rezagos", ks.length + " × " + p + (st === 3 ? " trimestres" : " meses"), "Orden de Cholesky según la lista"), tile("Shock en", esc(SR.S[ks[j]].n), "Un desvío estándar = " + nf(v.irf[0][j][j], 2) + " " + esc(SR.S[ks[j]].u), true), tile("Estabilidad", "Radio espectral " + nf(v.rho, 3), v.stable ? "Estable: todas las raíces de la matriz compañera tienen módulo menor que 1" : (v.estado === "raíz unitaria" ? "Raíz unitaria: las respuestas no se disipan" : "Explosivo: las respuestas crecen sin límite") + ". Bandas con " + v.reps + " réplicas estables de 300" + (v.bad ? " (" + v.bad + " descartadas)" : ""))].join("") + (v.stable ? "" : '<p class="msg warn">El VAR estimado no es estable: las funciones de impulso-respuesta no se pueden interpretar como efectos que se disipan. Probá con variables estacionarias (variaciones en lugar de niveles).</p>');
  $("vCharts").innerHTML = ks.map((k, i) => `<div class="card"><h3>${esc(SR.S[k].n)}</h3><div class="cv sm"><canvas id="vC${i}"></canvas></div></div>`).join("");
  ks.forEach((k, i) => {
    const H = v.irf.map((_, h) => h), mid = H.map(h => v.irf[h][i][j]), lo = H.map(h => v.band(h, i, j, 0.05)), hi = H.map(h => v.band(h, i, j, 0.95));
    chart("vC" + i, { type: "line", data: { labels: H, datasets: [ds("Banda inferior", lo, 0, { borderWidth: 0 }), ds("Banda del 90%", hi, 0, { borderWidth: 0, fill: "-1", backgroundColor: "rgba(45,121,192,.18)" }), ds("Respuesta", mid, 0, { pointRadius: 2 }), ds("Cero", H.map(() => 0), 2, { borderWidth: 1, borderDash: [3, 3] })] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: unitV } }, y: {} } } });
  });
  if (dropped > 0) $("vTiles").insertAdjacentHTML("beforeend", `<p class="msg warn">Se usa el tramo continuo más largo con todas las variables (${E.lab(labs[0])} a ${E.lab(labs[labs.length - 1])}); se descartaron ${dropped} ${st === 3 ? "trimestres" : "meses"} fuera de ese tramo para no unir períodos separados por huecos.</p>`);
  const gr = [];
  ks.forEach((a, i) => ks.forEach((b, jj) => { const g = v.gr[i][jj]; if (g) gr.push(`<tr><td>${esc(SR.S[a].n)}</td><td>${esc(SR.S[b].n)}</td><td>${nf(g.W, 2)}</td><td>${nf(g.p, 3)}${stars(g.p)}</td></tr>`); }));
  $("vGr").tBodies[0].innerHTML = gr.join("");
}
["vV1", "vV2", "vV3", "vV4", "vImp", "vFrom", "vTo"].forEach(id => $(id).addEventListener("change", varRun)); $("vL").addEventListener("change", varRun);
$("vL").addEventListener("input", () => $("vLo").textContent = $("vL").value);

/* ============ 02 ECONOMETRÍA: PRONÓSTICO ============ */
$("fS").innerHTML = TSV.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join(""); $("fS").value = "infm";
$("fFrom").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join(""); $("fFrom").value = E.mi("2024-07");
function fcRun() {
  E.invalidarComun?.("ecoFc");
  $("fPo").textContent = $("fP").value; $("fHo").textContent = $("fH").value;
  const k = $("fS").value, f = +$("fFrom").value, p = +$("fP").value, h = +$("fH").value, S = SR.S[k];
  // Frecuencia nativa: una serie trimestral se pronostica en trimestres; se usa el último tramo sin huecos
  const st = S.f === "T" ? 3 : 1, onCal = i => st === 1 || SR.idx[i] % 3 === 2;
  const ix = SR.idx.map((t, i) => i).filter(i => SR.idx[i] >= f && onCal(i) && E.isNum(S.v[i]));
  let lastI = ix[ix.length - 1]; const y = []; const tt = [];
  for (let i = ix[0]; i <= lastI; i++) { if (!onCal(i)) continue; if (!E.isNum(S.v[i])) { y.length = 0; tt.length = 0; continue; } y.push(S.v[i]); tt.push(SR.idx[i]); }
  if (y.length < p + 12) { $("fTiles").innerHTML = '<p class="msg warn">Muy pocas observaciones; corré el inicio de la muestra hacia atrás.</p>'; return; }
  const r = E.arForecast(y, p, h);
  if (r.error) { $("fTiles").innerHTML = '<p class="msg warn">No se estima el AR(' + p + "): " + esc(r.error) + ".</p>"; if (CH.fChart) { CH.fChart.destroy(); delete CH.fChart; } return; }
  const lb = st === 3 ? E.labQ : E.lab, t0 = tt[tt.length - 1], futL = Array.from({ length: h }, (_, j) => lb(t0 + (j + 1) * st));
  E.capturarComun?.('ecoFc',{metodo:'AR',nombre:'AR('+p+') · '+S.n,especificacion:{serie:k,rezagos:p,horizonte:h,unidad:S.u,semilla:5},muestra:{n:r.r.n,desde:E.mesComun(tt[p]),hasta:E.mesComun(t0),frecuencia:st===3?'T':'M'},bloques:[E.bloqueComun('AR',r.r,['Constante',...Array.from({length:p},(_,i)=>'L'+(i+1))])],insumos:[tt,y],diagnosticos:{rho:r.rho,estable:r.stable},pronostico:r.pt.map((b,i)=>({periodo:E.mesComun(t0+(i+1)*st),b,inf80:r.lo80[i],sup80:r.hi80[i],inf95:r.lo95[i],sup95:r.hi95[i]})),privado:!!(S.propia||S.csv||S.virtual||S.fx),avisos:['Pronóstico estadístico; no es proyección causal.']});
  const histN = Math.min(36, y.length), hist = y.slice(-histN), histL = tt.slice(-histN).map(lb);
  const pad = a => Array(histN - 1).fill(null).concat([hist[histN - 1]], a);
  const T = [tile((st === 3 ? "Próximo trimestre (" : "Próximo mes (") + futL[0] + ")", nf(r.pt[0], 2) + " " + (S.u === "%" ? "%" : ""), "Intervalo 80%: " + nf(r.lo80[0], 2) + " a " + nf(r.hi80[0], 2), true),
    tile("Dentro de " + h + (st === 3 ? " trimestres" : " meses"), nf(r.pt[h - 1], 2), "Intervalo 95%: " + nf(r.lo95[h - 1], 2) + " a " + nf(r.hi95[h - 1], 2)),
    tile("Estabilidad del AR(" + p + ")", "Radio espectral " + nf(r.rho, 3), r.stable ? "Estacionario. Media de largo plazo " + nf(r.mean, 2) : r.estado === "raíz unitaria" ? "Raíz unitaria: el pronóstico no vuelve a una media" : "Explosivo: el pronóstico diverge")];
  if (k === "infm") { const acc = (r.pt.slice(0, Math.min(12, h)).reduce((a, v) => a * (1 + v / 100), 1) - 1) * 100; T.push(tile("Inflación acumulada próximos " + Math.min(12, h) + " meses", nf(acc) + "%", "Compuesta con el pronóstico central")); }
  $("fTiles").innerHTML = T.join("");
  chart("fChart", { type: "line", data: { labels: histL.concat(futL), datasets: [
    ds("Observado", hist.concat(Array(h).fill(null)), 0, { spanGaps: false }),
    ds("Banda 95% inf", pad(r.lo95), 1, { borderWidth: 0 }), ds("Banda 95%", pad(r.hi95), 1, { borderWidth: 0, fill: "-1", backgroundColor: "rgba(209,73,91,.12)" }),
    ds("Banda 80% inf", pad(r.lo80), 1, { borderWidth: 0 }), ds("Banda 80%", pad(r.hi80), 1, { borderWidth: 0, fill: "-1", backgroundColor: "rgba(209,73,91,.22)" }),
    ds("Pronóstico", pad(r.pt), 1, { borderDash: [5, 4] })
  ] }, options: { plugins: { legend: { labels: { filter: i => !i.text.includes("inf") } } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: S.u } } } } });
}
["fS", "fFrom"].forEach(id => $(id).addEventListener("change", fcRun)); ["fP", "fH"].forEach(id => $(id).addEventListener("input", fcRun));


/* ============ 02 ECONOMETRÍA: PROBIT Y LOGIT ============ */
$("bQ").innerHTML = MQ.slice().reverse().map(k => `<option value="${k}">${qLab(k)}</option>`).join("");
function binRun() { E.invalidarComun?.("ecoBin"); loadQ($("bQ").value, binCalc, "bLoad"); }
function binCalc(Q) {
  const dv = $("bY").value, xs = [...$("bX").querySelectorAll("input:checked")].map(i => i.value), wm = $("bW").value;
  const names = ["Constante"]; if (xs.includes("edu")) names.push("Años de educación"); if (xs.includes("univ")) names.push("Universitario completo"); if (xs.includes("edad")) names.push("Edad", "Edad² / 100"); if (xs.includes("mujer")) names.push("Mujer");
  const RG = [43, 40, 41, 42, 44]; if (xs.includes("reg")) RG.forEach(r => names.push("Región " + RGN[r]));
  const row = i => { const r = [1]; if (xs.includes("edu")) r.push(AE[Q.ne[i]]); if (xs.includes("univ")) r.push(Q.ne[i] === 6 ? 1 : 0); if (xs.includes("edad")) r.push(Q.ed[i], Q.ed[i] * Q.ed[i] / 100); if (xs.includes("mujer")) r.push(Q.sx[i] === 2 ? 1 : 0); if (xs.includes("reg")) RG.forEach(g => r.push(Q.rg[i] === g ? 1 : 0)); return r; };
  const X = [], y = [], w = [];
  for (let i = 0; i < Q.ed.length; i++) {
    if ((xs.includes("edu") || xs.includes("univ")) && AE[Q.ne[i]] == null) continue;
    let yi = null, es = Q.es[i];
    if (dv === "inf") { if (es === 1 && Q.co[i] === 3 && (Q.fo[i] === 1 || Q.fo[i] === 2)) yi = Q.fo[i] === 2 ? 1 : 0; }
    else if (dv === "des") { if (es === 1 || es === 2) yi = es === 2 ? 1 : 0; }
    else if (dv === "act") { if (Q.ed[i] <= 65 && es >= 1 && es <= 3) yi = es <= 2 ? 1 : 0; }
    else if (dv === "cp") { if (es === 1 && Q.co[i] >= 1 && Q.co[i] <= 4) yi = Q.co[i] === 2 ? 1 : 0; }
    if (yi == null || Q.w[i] <= 0) continue;
    X.push(row(i)); y.push(yi); w.push(wm === "w" ? Q.w[i] : 1);
  }
  const L = E.binary(y, X, w, "logit"), P = E.binary(y, X, w, "probit"), M = E.ols(y, X, { se: "hc1", w });
  if (!L || !P || !M) { $("bTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "revisá la combinación de variables") + '</p>'; return; }
  const bw = [...new Set(L.warn.concat(P.warn))];
  E.capturarComun?.('ecoBin',{metodo:'Respuesta binaria',nombre:'Logit, Probit y MPL · '+dv,especificacion:{trimestre:$("bQ").value,y:dv,x:xs,ponderador:wm},muestra:E.muestraTrimestreComun($("bQ").value,y.length),bloques:[E.bloqueComun('Logit',L,names,y.length),E.bloqueComun('Probit',P,names,y.length),E.bloqueComun('MPL',M,names,y.length)],insumos:[y,X,w],avisos:['EPH: inferencia exploratoria, no reconstruye el diseño muestral completo.']});
  const cell = (r, i) => `${nf(r.b[i], 3)}${stars(r.p[i])}<br><span class="mute small">(${nf(r.se[i], 3)})</span>`;
  $("bTab").tBodies[0].innerHTML = names.map((n, i) => `<tr><td>${esc(n)}</td><td>${cell(L, i)}</td><td>${cell(P, i)}</td><td>${i ? sg(L.ame[i] * 100, 2) + " pp" : ""}</td><td>${i ? sg(P.ame[i] * 100, 2) + " pp" : ""}</td><td>${i ? sg(M.b[i] * 100, 2) + " pp" : nf(M.b[0], 3)}${stars(M.p[i])}</td></tr>`).join("");
  $("bTiles").innerHTML = [tile("Observaciones", nf(y.length, 0), qLab($("bQ").value)), tile("Proporción con valor 1", nf(P.ybar * 100) + "%", wm === "w" ? "Ponderada con PONDERA" : "Sin ponderar", true), tile("Pseudo R² de McFadden", nf(L.r2, 3) + " / " + nf(P.r2, 3), "Logit / probit"), tile("Bien clasificados", nf(P.hit * 100) + "%", "Probit, umbral 0,5")].join("");
  if (bw.length) $("bTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + bw.map(esc).join(" ") + '</p>');
  const mean = names.map((_, j) => X.reduce((s, r, i) => s + r[j] * w[i], 0) / w.reduce((s, v) => s + v, 0));
  const ie = names.indexOf("Edad"), im = names.indexOf("Mujer");
  if (ie > 0) {
    const ages = Array.from({ length: 48 }, (_, k) => 18 + k), pr = sx => ages.map(a => { const r = mean.slice(); r[ie] = a; r[ie + 1] = a * a / 100; if (im > 0) r[im] = sx; return P.F(r.reduce((s, v, j) => s + v * P.b[j], 0)) * 100; });
    chart("bChart", { type: "line", data: { labels: ages, datasets: im > 0 ? [ds("Mujeres", pr(1), 1), ds("Varones", pr(0), 0)] : [ds("Probabilidad predicha", pr(mean[im] || 0), 0)] }, options: { scales: { x: { title: { display: true, text: "Edad" }, ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "Probabilidad (%)" } } } } });
  } else if (CH.bChart) { CH.bChart.destroy(); delete CH.bChart; }
}
["bQ", "bY", "bW"].forEach(id => $(id).addEventListener("change", binRun)); $("bX").addEventListener("change", binRun);

/* ============ 02 ECONOMETRÍA: DiD ============ */
const REG = ["GBA", "Pampeana", "Cuyo", "NOA", "NEA", "Patagonia"];
$("didReg").innerHTML = REG.map(r => `<label><input type="checkbox" value="${r}" ${r === "NOA" || r === "NEA" ? "checked" : ""}>${r}</label>`).join("");
const DOUT = { real: [["des", "Tasa de desocupación (%)"], ["inf", "Informalidad de asalariados (%)"], ["act", "Tasa de actividad (%)"], ["ly_f", "Ingreso real de asalariados formales (log × 100)"], ["ly_i", "Ingreso real de asalariados informales (log × 100)"], ["ly_cp", "Ingreso real de cuentapropistas (log × 100)"]], sim: [["formal", "Ingreso real, asalariados formales (índice)"], ["informal", "Ingreso real, asalariados informales (índice)"], ["cp", "Ingreso real, cuentapropistas (índice)"]] };
function didSetup(keep) {
  const src = $("didSrc").value, prevO = $("didOut").value, prevT = $("didT0").value;
  $("didOut").innerHTML = DOUT[src].map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  $("didT0").innerHTML = src === "sim" ? E.QS.map((q, k) => k >= 5 && k <= 14 ? `<option value="${k}">${E.labQ(q)}</option>` : "").join("") : EPQ.map((q, k) => k >= 5 && k <= EPQ.length - 3 ? `<option value="${q}">${qLab(q)}</option>` : "").join("");
  if (keep && [...$("didOut").options].some(o => o.value === prevO)) $("didOut").value = prevO;
  if (keep && [...$("didT0").options].some(o => o.value === prevT)) $("didT0").value = prevT; else $("didT0").value = src === "sim" ? "10" : "2020T2";
  $("didSimBox").hidden = src !== "sim"; $("didEx").hidden = src !== "real";
  $("didSrcNote").textContent = src === "sim" ? "Panel sintético para practicar el diseño: se conoce el efecto verdadero y se puede comparar con lo estimado." : "Panel real de 32 códigos de aglomerado por trimestre, armado con las bases de la EPH. El tratamiento lo definís vos; sin una política real detrás, funciona como prueba placebo.";
}
didSetup(false);
let didSeed = 7;
function realRows(out, treat, t0) {
  const A = window.EPH_AGLO || [], ags = [...new Set(A.map(r => r.ag))].sort((x, y) => x - y);
  const val = r => { if (out.startsWith("ly_")) { const v = realQ(r["y_" + out.slice(3)], r.q); return v ? Math.log(v) * 100 : null; } return r[out] ?? null; };
  const ok = A.filter(r => val(r) != null), qs = EPQ.filter(q => ok.some(r => r.q === q));
  const s0 = qs.indexOf(t0);
  return { s0, qs, rows: ok.map(r => { const tr = treat.includes(RGN[r.rg]) ? 1 : 0, s = qs.indexOf(r.q); return { u: ags.indexOf(r.ag), s, tr, post: tr && s >= s0 ? 1 : 0, ev: tr ? s - s0 : null, y: val(r), rg: r.rg }; }) };
}
function didRun() {
  if ($("didSrc").value === "real" && !ECO_DIFERIDO.listo("eph_aglo")) { ECO_DIFERIDO.cargar("eph_aglo").then(didRun, e => { $("didMsg").innerHTML = '<p class="msg warn">' + esc(e.message) + '</p>'; }); return; }
  E.invalidarComun?.("ecoDid");
  ["E", "P", "S", "R"].forEach(k => $("did" + k + "o").textContent = nf(+$("did" + k).value, k === "R" ? 0 : 2));
  const src = $("didSrc").value, treat = [...$("didReg").querySelectorAll("input:checked")].map(i => i.value);
  if (!treat.length || treat.length === REG.length) { $("didMsg").innerHTML = '<p class="msg warn">Hace falta al menos una región tratada y una de control.</p>'; return; }
  let rows, o, nTr, qsReal=null;
  if (src === "sim") { o = { out: $("didOut").value, treat, t0: +$("didT0").value, eff: +$("didE").value, pre: +$("didP").value, sd: +$("didS").value, ramp: +$("didR").value, seed: didSeed }; rows = E.synthPanel(o); nTr = new Set(rows.filter(r => r.tr).map(r => r.u)).size; }
  else { const R = realRows($("didOut").value, treat, $("didT0").value); if (R.s0 < 4) { $("didMsg").innerHTML = '<p class="msg warn">Con este resultado no hay al menos 4 trimestres previos al tratamiento (los ingresos reales empiezan en el 1T2017).</p>'; return; } rows = R.rows; qsReal=R.qs; nTr = new Set(rows.filter(r => r.tr).map(r => r.u)).size; }
  const es = E.twfe(rows), dd = E.twfe(rows, -4, 6, false);
  if (!es || !dd) { $("didMsg").innerHTML = '<p class="msg warn">No se pudo estimar con esta configuración.</p>'; return; }
  const lo = dd.b[0] - 1.96 * dd.se[0], hi = dd.b[0] + 1.96 * dd.se[0], pt = es.pretest;
  E.capturarComun?.('ecoDid',{metodo:'DiD / TWFE',nombre:'Diferencias en diferencias',especificacion:{fuente:src,tratados:treat,y:$("didOut").value,t0:$("didT0").value,simulacion:o||null},muestra:{n:rows.length,desde:qsReal?E.muestraTrimestreComun(qsReal[0],1).desde:null,hasta:qsReal?E.qmesComun(qsReal.at(-1)):null,frecuencia:'T'},bloques:[E.bloqueComun('TWFE estático',dd,['Tratamiento']),E.bloqueComun('Estudio de eventos',es,es.evs.map(x=>'Evento '+x))],insumos:rows,diagnosticos:{pretest:pt,nTratados:nTr},naturaleza:src==='sim'?'simulado':'observado',avisos:['No se acredita tendencias paralelas ni identificación causal.']});
  const T = [tile("Efecto estimado (DiD)", sg(dd.b[0], 2), "E.E. " + nf(dd.se[0], 2) + " · IC 95% [" + nf(lo, 2) + "; " + nf(hi, 2) + "]", true)];
  let truth = null;
  if (src === "sim") { const post = rows.filter(r => r.tr && r.post); truth = post.reduce((a, r) => a + r.truth, 0) / post.length; T.push(tile("Efecto verdadero promedio", sg(truth, 2), "Promedio de los trimestres posteriores")); }
  T.push(tile("Prueba de tendencias previas", "p = " + nf(pt.p, 3), "Wald conjunta, " + pt.df + " adelantos"), tile("Aglomerados tratados", nTr + " de " + new Set(rows.map(r => r.u)).size, nf(rows.length, 0) + " observaciones"));
  $("didTiles").innerHTML = T.join("");
  const labs = es.evs.slice(); labs.splice(labs.indexOf(0), 0, -1);
  const pos = e => es.evs.indexOf(e), co = labs.map(e => e === -1 ? 0 : es.b[pos(e)]), se = labs.map(e => e === -1 ? 0 : es.se[pos(e)]);
  const lab = labs.map(e => e === -4 ? "≤−4" : e === 6 ? "≥6" : (e > 0 ? "+" : "") + e);
  const sets = [ds("Límite inferior", co.map((v, i) => v - 1.96 * se[i]), 0, { borderWidth: 0, pointRadius: 0 }), ds("IC 95%", co.map((v, i) => v + 1.96 * se[i]), 0, { borderWidth: 0, pointRadius: 0, fill: "-1", backgroundColor: "rgba(45,121,192,.18)" }), ds("Estimado", co, 0, { pointRadius: 4, tension: 0 })];
  if (src === "sim") sets.push(ds("Efecto verdadero", labs.map(e => e < 0 ? 0 : o.eff * Math.min(1, (e + 1) / (o.ramp + 1))), 3, { borderDash: [6, 4], tension: 0 }));
  else sets.push(ds("Cero", labs.map(() => 0), 2, { borderWidth: 1, borderDash: [3, 3] }));
  chart("didChart", { type: "line", data: { labels: lab, datasets: sets }, options: { plugins: { legend: { labels: { filter: i => i.text !== "Límite inferior" && i.text !== "IC 95%" && i.text !== "Cero" } } }, scales: { x: { title: { display: true, text: "Trimestres desde la política" } }, y: {} } } });
  const msgs = [];
  if (pt.p < 0.1) msgs.push(`<p class="msg warn">Los adelantos son conjuntamente distintos de cero (p = ${nf(pt.p, 3)}). El grupo tratado ya venía con otra tendencia, así que el supuesto de tendencias paralelas no se sostiene y el coeficiente DiD no debería leerse como efecto causal.${truth != null ? " El desvío respecto del efecto verdadero es " + sg(dd.b[0] - truth, 2) + "." : ""}</p>`);
  else msgs.push(`<p class="msg ok">No se rechazan tendencias paralelas (p = ${nf(pt.p, 3)}).${src === "sim" && Math.abs(o.pre) > 0.001 ? " Aun así hay una tendencia previa simulada y el estimador se desvía " + sg(dd.b[0] - truth, 2) + " del efecto verdadero, lo que muestra la poca potencia de esta prueba." : src === "sim" ? " El estimador recupera el efecto verdadero dentro del margen de error esperable." : " Que no se rechace no prueba que las tendencias sean paralelas; la prueba tiene poca potencia."}</p>`);
  if (nTr < 6) msgs.push(`<p class="msg warn">Hay solo ${nTr} aglomerado${nTr > 1 ? "s" : ""} tratado${nTr > 1 ? "s" : ""}. Con tan pocos clusters tratados los errores clusterizados subestiman la incertidumbre: conviene mirar la inferencia por permutación y el control sintético de abajo.</p>`);
  $("didMsg").innerHTML = msgs.join("");
  $("didExtra").hidden = src !== "real";
  if (src === "real") {
    const R = realRows($("didOut").value, treat, $("didT0").value), pm = E.permTest(R.rows, nTr, 300);
    const lo = Math.min(...pm.draws, pm.obs), hi = Math.max(...pm.draws, pm.obs), nb = 24, w = (hi - lo) / nb || 1, bins = Array(nb).fill(0);
    pm.draws.forEach(v => bins[Math.min(nb - 1, Math.floor((v - lo) / w))]++); const ob = Math.min(nb - 1, Math.floor((pm.obs - lo) / w));
    $("didPermN").textContent = `Efecto de reasignar el tratamiento al azar entre ${nTr} de ${new Set(R.rows.map(r => r.u)).size} aglomerados, 300 veces. Valor p de permutación: ${nf(pm.p, 3)}.`;
    chart("didPerm", { type: "bar", data: { labels: bins.map((_, i) => nf(lo + (i + 0.5) * w, 1)), datasets: [{ label: "Placebos", data: bins, backgroundColor: bins.map((_, i) => i === ob ? PAL[1] : "rgba(45,121,192,.55)") }] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "Efecto estimado (rojo: el observado)" }, ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "Frecuencia" } } } } });
    const sy = E.synth(R.rows, R.s0);
    if (sy && sy.donors.length > 2) {
      const top = sy.w.map((v, i) => ({ v, n: E.AGLO ? sy.donors[i] : i })).sort((a, b) => b.v - a.v).slice(0, 3).filter(z => z.v > 0.01);
      const agName = u => { const A = window.EPH_AGLO || [], ags = [...new Set(A.map(r => r.ag))].sort((x, y) => x - y); return AGN[ags[u]] || ("aglomerado " + ags[u]); };
      // v41 (auditoría H03): óptimo verificado, ajuste previo y límites de la inferencia
      const avisoS = !sy.conv ? " No se pudo verificar que las ponderaciones sean las óptimas (condiciones de optimalidad no cumplidas): la brecha no es una estimación final."
        : sy.ajusteDeficiente ? ` El ajuste previo es deficiente: el error previo (${nf(sy.preR, 2)}) supera la mitad del desvío de la serie tratada antes del tratamiento (${nf(sy.sdPre, 2)}), así que el sintético no reproduce bien la trayectoria previa y la brecha no puede leerse como efecto.` : "";
      $("didSynN").textContent = `Promedio de los tratados contra una combinación de ${sy.donors.length} aglomerados de control, con ponderaciones no negativas que suman 1 y óptimo verificado${sy.conv ? "" : " sin éxito"}. Error previo ${nf(sy.preR, 2)} en ${sy.nPre} trimestres; brecha promedio posterior ${sg(sy.postGap, 2)}. Pesos principales: ${top.map(z => agName(z.n) + " " + nf(z.v * 100, 1) + "%").join(", ")}.${avisoS} El valor p de permutación de arriba corresponde a diferencias en diferencias; la inferencia del control sintético requiere placebos propios y pruebas de sensibilidad a donantes y períodos.`;
      $("didSynN").classList.toggle("warn", !sy.conv || sy.ajusteDeficiente);
      chart("didSyn", { type: "line", data: { labels: sy.qs.map(i => qLab(R.qs[i])), datasets: [ds("Tratados", sy.Y1, 1), ds("Control sintético", sy.syn, 0, { borderDash: [5, 4] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: DOUT.real.find(d => d[0] === $("didOut").value)[1] } } } } });
    } else $("didSynN").textContent = "No hay suficientes aglomerados de control con datos completos.";
  }
}
const AGN = { 2: "Gran La Plata", 3: "Bahía Blanca", 4: "Gran Rosario", 5: "Gran Santa Fe", 6: "Gran Paraná", 7: "Posadas", 8: "Gran Resistencia", 9: "Comodoro Rivadavia", 10: "Gran Mendoza", 12: "Corrientes", 13: "Gran Córdoba", 14: "Concordia", 15: "Formosa", 17: "Neuquén-Plottier", 18: "Santiago del Estero", 19: "Jujuy-Palpalá", 20: "Río Gallegos", 22: "Gran Catamarca", 23: "Gran Salta", 25: "La Rioja", 26: "Gran San Luis", 27: "Gran San Juan", 29: "Gran Tucumán", 30: "Santa Rosa-Toay", 31: "Ushuaia-Río Grande", 32: "CABA", 33: "Partidos del GBA", 34: "Mar del Plata", 36: "Río Cuarto", 38: "San Nicolás-Villa Constitución", 91: "Rawson-Trelew", 93: "Viedma-Carmen de Patagones" };
$("didSrc").addEventListener("change", () => { didSetup(true); didRun(); });
$("didEx").addEventListener("click", () => { $("didSrc").value = "real"; didSetup(false); $("didOut").value = "des"; $("didReg").querySelectorAll("input").forEach(i => i.checked = i.value === "GBA"); $("didT0").value = "2020T2"; didRun(); });
["didOut", "didT0"].forEach(id => $(id).addEventListener("change", didRun));
["didE", "didP", "didS", "didR"].forEach(id => $(id).addEventListener("input", didRun));
$("didReg").addEventListener("change", didRun);
$("didNew").addEventListener("click", () => { didSeed = Math.floor(Math.random() * 1e6); didRun(); });
const ECOR = { mod: () => {}, ts: () => tsRun(), var: () => varRun(), fc: () => fcRun(), did: () => didRun(), bin: () => binRun() }, ECOB = { mod: "ecoMod", ts: "ecoTs", var: "ecoVar", fc: "ecoFc", did: "ecoDid", bin: "ecoBin" };
let ecoCur = "mod";  // v35: el constructor de modelos es la vista inicial (constructor.js define ECOR.mod)
$("ecoSub").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; ecoCur = b.dataset.v; $("ecoSub").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); for (const k in ECOB) $(ECOB[k]).hidden = k !== ecoCur; ECOR[ecoCur](); });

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
const MODS = { observatorio: () => { obsTiles(); obsDraw(); }, econometria: () => ECOR[ecoCur](), microdatos: () => MDR[mdCur](), modelos: () => MODR[SIMB.getMod()](), simulador: siRun };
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
window.APP = { EPHCTX, ctxEPH, REMB, E, SR, $, nf, sg, esc, stars, PAL, chart, ds, tile, CH, loadQ, qLab, qMid, MQ, AE, RGN, EPQ, realQ, ipcQ, val, out, AGN, DOUT, realRows, state, ECOR, ECOB, MODR, MDR, MDB, MODS, route, MON, OBS, TSL, TSALL, TSV, TSL, UNIT, TFN, obsTiles, obsDraw, setEco: v => { ecoCur = v; }, setMd: v => { mdCur = v; }, setMod: SIMB.setMod };
}
