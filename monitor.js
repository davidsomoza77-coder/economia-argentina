// monitor.js · v34.5 (Etapa 4): Monitor de Mercados como resumen de todos los mercados en una pantalla.
// Dólar y brechas, MSCI MERVAL en pesos y en dólares, acciones que más suben y bajan, riesgo país y bonos en dólares, tasas en
// pesos, tasas de EE. UU. (Fed y Treasuries) y volatilidad (VIX). Cada tarjeta lleva su minigráfico y su pie con fuente y fecha.
// La curva en pesos detallada (tasa fija, pendiente, inflación implícita) pasa a Renta fija.
{
const A = window.APP, { E, $, esc, SR, nf, chart, ds, PAL } = A, T = window.ECO_TARJETAS;
if (!T || !$("finCur")) throw new Error("monitor: faltan piezas");
const { tarjeta, sparkArr, pieTxt, vv, enlazar } = T, S = SR.S, idx = SR.idx;
const MK = () => window.ECO_MERC || {}, COT = () => window.ECO_COT || null;
const sg = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : "") + nf(v, d);
const fdt = f => f ? String(f).slice(0, 10).split("-").reverse().join("/") : "–";
const BASE = Date.UTC(2017, 0, 1), diaA = d => new Date(BASE + d * 864e5).toISOString().slice(0, 10);  // historias de cotizaciones.js: días desde 2017-01-01

// series diarias del actualizador (nativas/<clave>.js), a pedido y una sola vez
const pend = {};
// solo se pide el archivo diario de una serie ya publicada en data.js (una serie nueva todavía no tiene archivo y daría error 404)
const nat = k => (window.ECO_NAT || {})[k] ? Promise.resolve(window.ECO_NAT[k]) : !(window.ECO_DATA || {})[k] ? Promise.resolve(null) : pend[k] || (pend[k] = new Promise(ok => {
  const s = document.createElement("script"), h = ((window.ECO_MANIF || {}).archivos || {})["nativas/" + k + ".js"];
  s.src = "nativas/" + encodeURIComponent(k) + ".js" + (h ? "?v=" + String(h).slice(0, 10) : ""); s.async = true;
  s.onload = () => ok((window.ECO_NAT || {})[k] || null); s.onerror = () => ok(null); document.head.appendChild(s);
}));
const ultimos = (o, n) => { const v = (o && o.obs || []).filter(r => r[1] != null && isFinite(r[1])); return v.slice(-n); };

// ---------- armado de la vista ----------
const caja = $("finCur");
// la curva en pesos de siempre pasa, entera, al principio de Renta fija
(() => {
  const rf = $("finRf"); if (!rf || $("rfCurvaPesos")) return;
  const bloque = document.createElement("div"); bloque.id = "rfCurvaPesos";
  bloque.innerHTML = '<h3 class="subt" style="margin-top:0">Curva en pesos: resumen</h3>';
  ["ycAge", "ycFechas", "ycTiles", "ycHistBox"].forEach(id => { const el = $(id); if (el) bloque.append(el); });
  rf.prepend(bloque);
})();
caja.innerHTML = `
  <p class="note moEstado" id="moEstado"></p>
  <h3 class="subt">Dólar</h3><div class="tiles" id="moDol"></div>
  <h3 class="subt">Acciones</h3><div class="tiles" id="moAcc"></div>
  <div class="two">
    <div class="card"><h3>Las que más suben y más bajan en la rueda</h3><p class="note" id="moMovN">Panel líder de BYMA, variación del día en pesos, y ADR argentinos en Nueva York, en dólares.</p><div class="moMov" id="moMov"></div></div>
    <div class="card"><h3>MSCI MERVAL en pesos y en dólares</h3><p class="note" id="moC1N">Cierre de cada rueda. En dólares, al contado con liquidación del mismo día.</p><div class="cv"><canvas id="moC1"></canvas></div></div>
  </div>
  <h3 class="subt">Bonos y riesgo país</h3><div class="tiles" id="moBon"></div>
  <div class="two">
    <div class="card"><h3>Riesgo país, último año</h3><p class="note">EMBI de JP Morgan para la Argentina, puntos básicos, dato diario (ArgentinaDatos).</p><div class="cv"><canvas id="moC2"></canvas></div></div>
    <div class="card"><h3>TIR de los bonos en dólares</h3><p class="note">TIR efectiva anual en dólares al cierre de cada rueda: Global 2030 (ley Nueva York) y Bonar 2030 (ley argentina).</p><div class="cv"><canvas id="moC3"></canvas></div></div>
  </div>
  <h3 class="subt">Tasas en pesos</h3><div class="tiles" id="moTas"></div>
  <h3 class="subt">Tasas de EE. UU. y volatilidad</h3><div class="tiles" id="moUs"></div>
  <div class="two">
    <div class="card"><h3 id="moC4T">Curva del Tesoro de EE. UU.</h3><p class="note">Rendimiento de los bonos del Tesoro a 3 meses y 2, 5, 10 y 30 años, hoy, hace un mes y hace un año (Reserva Federal, vía FRED). Si los plazos cortos rinden más que los largos, la curva está invertida.</p><div class="cv"><canvas id="moC4"></canvas></div></div>
    <div class="card"><h3>Tasa de la Fed y bono a 10 años</h3><p class="note">Tasa de fondos federales efectiva y rendimiento del Tesoro a 10 años, dato diario desde 2019 (Reserva Federal, vía FRED).</p><div class="cv"><canvas id="moC5"></canvas></div></div>
  </div>
  <p class="note" id="moFuentes">Fuentes: DolarApi y BCRA (dólar), BYMA (índices MSCI, datos públicos de open.bymadata.com.ar), data912 (acciones, ADR y bonos), ArgentinaDatos (riesgo país), A3 Mercados (dólar futuro), BCRA (BADLAR) y FRED, del Banco de la Reserva Federal de St. Louis (tasas de EE. UU.; VIX: «Copyright, Chicago Board Options Exchange, Inc. Reprinted with permission»). El S&P 500 se suma cuando S&P Dow Jones Indices autorice su reproducción.</p>`;

// ---------- tarjetas ----------
const varDia = h => { if (!h || !h.v || h.v.length < 2) return null; const n = h.v.length; return h.v[n - 2] ? (h.v[n - 1] / h.v[n - 2] - 1) * 100 : null; };
const pieDe = (estado, cuando, fuente) => pieTxt(estado, cuando, fuente);
function dolar() {
  const C = COT(), V = A.dolarVivo || {}, casas = [["mayorista", "Dólar mayorista"], ["bolsa", "Dólar MEP"], ["contadoconliqui", "Dólar contado con liquidación"], ["blue", "Dólar blue"]];
  const dato = k => E.ultimoDolar(C, k, V.datos && V.datos[k]);
  const may = dato("mayorista");
  $("moDol").innerHTML = casas.map(([k, n]) => {
    const d = dato(k); if (!d) return "";
    const h = C && C.dolar && C.dolar.casas && C.dolar.casas[k], vd = varDia(h), br = k === "mayorista" ? null : E.brechaComparable(d, may);
    const sub = (vd != null ? "Frente a la rueda anterior: " + sg(vd, 1) + "%. " : "") + (br != null ? "Brecha con el mayorista: " + sg(br, 1) + "%" : k === "mayorista" ? "Comunicación A 3500 del BCRA" : "");
    return tarjeta(n, "$" + nf(d.venta, 0), sub, { arr: h ? h.v.slice(-60) : [], pie: pieDe(V.origen === "vivo" ? "En vivo" : "Publicado", d.fecha ? fdt(d.fecha) : "último dato", "diaria · " + (k === "mayorista" ? "BCRA" : "DolarApi") + "; historia de ArgentinaDatos") });
  }).join("");
}
function acciones() {
  const M = MK(), C = COT(), IB = M.indicesBolsa, out = [];
  const fila = s => IB && (IB.filas || []).find(f => f.simbolo === s && isFinite(f.cierre));
  const mm = fila("MMSCI"), gg = fila("GMSCI"), hist = s => IB && IB.hist && IB.hist[s];
  const ccl = C && C.dolar && C.dolar.casas && C.dolar.casas.contadoconliqui, cclEn = f => { if (!ccl) return null; for (let i = ccl.d.length - 1; i >= 0; i--) if (diaA(ccl.d[i]) <= f) return ccl.v[i]; return null; };
  const pieI = IB ? pieDe("Publicado", fdt(IB.rueda), "diaria · BYMA (datos públicos de open.bymadata.com.ar); la plataforma guarda el cierre de cada rueda desde diciembre de 2026") : "";
  if (mm) {
    out.push(tarjeta("MSCI MERVAL, cierre del " + fdt(IB.rueda), nf(mm.cierre, 0), (mm.variacion != null ? sg(mm.variacion, 1) + "% en la rueda. " : "") + "Acciones líderes de BYMA, en pesos", { arr: (hist("MMSCI") || {}).v, pie: pieI }));
    const h = hist("MMSCI"), usd = h ? h.d.map((f, j) => { const c = cclEn(f); return c ? h.v[j] / c : null; }) : [], c0 = cclEn(IB.rueda);
    if (c0) { const u = mm.cierre / c0, n = usd.length, vu = n > 1 && usd[n - 2] ? (usd[n - 1] / usd[n - 2] - 1) * 100 : null;
      out.push(tarjeta("MSCI MERVAL en dólares (CCL), " + fdt(IB.rueda), "US$ " + nf(u, 1), (vu != null ? sg(vu, 1) + "% en la rueda. " : "") + "El índice dividido por el contado con liquidación del mismo día", { arr: usd, pie: pieDe("Calculado", fdt(IB.rueda), "diaria · calculado con BYMA y el contado con liquidación") })); }
  } else out.push(tarjeta("MSCI MERVAL", "Sin cierre todavía", "La plataforma guarda el cierre de cada rueda a partir de la corrida de mercado de las 18:40.", { arr: [], pie: pieDe("Pendiente", "próxima rueda", "diaria · BYMA (datos públicos)") }));
  if (gg) out.push(tarjeta("MSCI BYMA Argentina General, " + fdt(IB.rueda), nf(gg.cierre, 0), (gg.variacion != null ? sg(gg.variacion, 1) + "% en la rueda. " : "") + "Índice amplio de las acciones de BYMA, en pesos", { arr: (hist("GMSCI") || {}).v, pie: pieI }));
  const P = (M.acciones && M.acciones.filas) || [];
  if (P.length) { const sub = P.filter(r => r[2] > 0).length, baj = P.filter(r => r[2] < 0).length;
    out.push(tarjeta("Acciones del panel líder que subieron, " + fdt(M.acciones.rueda), sub + " de " + P.length, baj + " bajaron. Variación del día en pesos", { arr: [], pie: pieDe("Publicado", fdt(M.acciones.rueda), "diaria · data912 (cierre de BYMA)") })); }
  $("moAcc").innerHTML = out.join("");
  // ranking del día
  const orden = (L, i) => L.slice().filter(r => r[i] != null).sort((a, b) => b[i] - a[i]);
  const lista = (titulo, L, fmt) => `<div><b class="small">${esc(titulo)}</b>${L.length ? `<ol>${L.map(fmt).join("")}</ol>` : '<p class="small mute" style="margin:6px 0 0">Ninguna en la rueda.</p>'}</div>`;
  const pr = orden(P, 2), ad = orden((M.adrs && M.adrs.filas) || [], 3), alzas = (L, i) => L.filter(r => r[i] > 0).slice(0, 5), bajas = (L, i) => L.filter(r => r[i] < 0).slice(-5).reverse();
  const fA = r => `<li><span>${esc(r[0])}</span><span class="var ${r[2] > 0 ? "bueno" : r[2] < 0 ? "malo" : "neutro"}">${sg(r[2], 1)}%</span></li>`;
  const fD = r => `<li><span title="${esc(r[1])}">${esc(r[0])}</span><span class="var ${r[3] > 0 ? "bueno" : r[3] < 0 ? "malo" : "neutro"}">${sg(r[3], 1)}%</span></li>`;
  $("moMov").innerHTML = P.length || ad.length ? [lista("Panel líder: mayores alzas", alzas(pr, 2), fA), lista("Panel líder: mayores bajas", bajas(pr, 2), fA), lista("ADR: mayores alzas", alzas(ad, 3), fD), lista("ADR: mayores bajas", bajas(ad, 3), fD)].join("") : '<p class="note">Sin datos de la rueda.</p>';
  $("moMovN").textContent = "Panel líder de BYMA (rueda del " + fdt(M.acciones && M.acciones.rueda) + "), variación del día en pesos, y ADR argentinos en Nueva York (rueda del " + fdt(M.adrs && M.adrs.rueda) + "), en dólares.";
  // gráfico del MERVAL
  const h = hist("MMSCI");
  if (h && h.d.length) {
    chart("moC1", { type: "line", data: { labels: h.d.map(fdt), datasets: [ds("En pesos", h.v, 0, { yAxisID: "y", pointRadius: h.d.length < 20 ? 3 : 0 }), ds("En dólares (CCL, eje derecho)", h.d.map((f, j) => { const c = cclEn(f); return c ? h.v[j] / c : null; }), 1, { yAxisID: "y1", pointRadius: h.d.length < 20 ? 3 : 0 })] },
      options: { scales: { y: { title: { display: true, text: "puntos" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "US$" } } } } });
    $("moC1N").textContent = "Cierre de cada rueda desde el " + fdt(h.d[0]) + ", cuando la plataforma empezó a guardarlo (BYMA no ofrece la historia del índice, que reemplazó al S&P Merval el 19/10/2026). En dólares, al contado con liquidación del mismo día.";
  }
}
function bonos() {
  const M = MK(), C = COT(), F = (M.soberanos && M.soberanos.filas) || [], out = [E.tarjetaRiesgoDiario ? E.tarjetaRiesgoDiario() : ""];
  const prom = ley => { const L = F.filter(r => String(r[1]).toLowerCase() === ley.toLowerCase() && isFinite(r[3])); return L.length ? L.reduce((a, r) => a + r[3], 0) / L.length : null; };
  const hProm = pref => { if (!C || !C.soberanos) return []; const ks = Object.keys(C.soberanos).filter(k => k.startsWith(pref)), m = new Map();
    ks.forEach(k => { const h = C.soberanos[k]; h.d.forEach((d, j) => { const z = m.get(d) || [0, 0]; z[0] += h.v[j]; z[1]++; m.set(d, z); }); });
    return [...m].sort((a, b) => a[0] - b[0]).slice(-60).map(([, z]) => z[0] / z[1]); };
  const pieB = pieDe("Publicado", fdt(M.soberanos && M.soberanos.rueda), "diaria · data912 (cierre de BYMA); TIR calculada por la plataforma con los flujos de cada bono");
  const g = prom("Nueva York"), b = prom("Argentina");
  if (g != null) out.push(tarjeta("TIR promedio de los Globales, rueda del " + fdt(M.soberanos.rueda), nf(g, 1) + "%", "Bonos en dólares, ley Nueva York. TIR efectiva anual", { arr: hProm("GD"), pie: pieB }));
  if (b != null) out.push(tarjeta("TIR promedio de los Bonares, rueda del " + fdt(M.soberanos.rueda), nf(b, 1) + "%", "Bonos en dólares, ley argentina. TIR efectiva anual", { arr: hProm("A"), pie: pieB }));
  $("moBon").innerHTML = out.join("");
  if (E.actualizarRiesgoDiario) E.actualizarRiesgoDiario();
  nat("embi").then(o => { const L = ultimos(o, 260); if (!L.length) return;
    chart("moC2", { type: "line", data: { labels: L.map(r => fdt(r[0])), datasets: [ds("Riesgo país (pb)", L.map(r => r[1]), 1, { fill: true, backgroundColor: "rgba(200,62,77,.08)" })] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "puntos básicos" } } } } }); });
  if (C && C.soberanos) { const a = C.soberanos.GD30, c = C.soberanos.AL30; if (a) { const d = [...new Set(a.d.concat(c ? c.d : []))].sort((x, y) => x - y).slice(-250), va = new Map(a.d.map((x, j) => [x, a.v[j]])), vc = c ? new Map(c.d.map((x, j) => [x, c.v[j]])) : new Map();
    chart("moC3", { type: "line", data: { labels: d.map(x => fdt(diaA(x))), datasets: [ds("GD30 (ley Nueva York)", d.map(x => va.get(x) ?? null), 0), ds("AL30 (ley argentina)", d.map(x => vc.get(x) ?? null), 2)] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "TIR % anual" } } } } }); } }
}
function tasasPesos() {
  const M = MK(), H = M.historia || [], h = H[H.length - 1] || {}, out = [];
  const pieF = pieDe("Calculado", fdt(h.fecha), "diaria · calculado por la plataforma con los precios de LECAP y BONCAP (data912)");
  if (h.t3 != null) out.push(tarjeta("Tasa fija a 3 meses (TEA), rueda del " + fdt(h.fecha), nf(h.t3, 1) + "%", (H.length > 1 && H[H.length - 2].t3 != null ? sg(h.t3 - H[H.length - 2].t3, 2) + " pp frente a la rueda anterior. " : "") + "Plazo constante, interpolado en la curva de LECAP y BONCAP", { arr: H.map(r => r.t3), pie: pieF }));
  if (h.t6 != null) out.push(tarjeta("Tasa fija a 6 meses (TEA), rueda del " + fdt(h.fecha), nf(h.t6, 1) + "%", (h.pendiente_6_3 != null ? "Pendiente entre 6 y 3 meses: " + sg(h.pendiente_6_3, 2) + " pp" : ""), { arr: H.map(r => r.t6), pie: pieF }));
  nat("badlar").then(o => { const L = ultimos(o, 120); if (!L.length) return; const u = L[L.length - 1], p = L.length > 1 ? L[L.length - 2] : null;
    $("moTas").querySelectorAll("[data-mo=badlar]").forEach(x => x.remove());
    $("moTas").insertAdjacentHTML("beforeend", '<div data-mo="badlar" style="display:contents">' + tarjeta("Tasa BADLAR de bancos privados (TNA), " + fdt(u[0]), nf(u[1], 2) + "%", (p ? sg(u[1] - p[1], 2) + " pp frente al día anterior. " : "") + "Plazos fijos de más de $1.000 millones", { arr: L.map(r => r[1]), pie: pieDe("Publicado", fdt(u[0]), "diaria · BCRA") }) + "</div>"); enlazar($("moTas")); });
  const R = A.FUT_ROWS || [], lejos = R.filter(r => r.tea != null).pop();
  if (lejos) out.push(tarjeta("Dólar futuro " + lejos.c.replace("DLR/", "") + ", rueda del " + fdt(M.fechaFut), "$" + nf(lejos.p, 0), "Depreciación implícita al vencimiento: " + sg(lejos.dev, 1) + "% en " + lejos.n + " días (" + nf(lejos.tea, 1) + "% anual)", { arr: R.map(r => r.p), pie: pieDe("Publicado", fdt(M.fechaFut), "diaria · A3 Mercados, precios de ajuste") }));
  $("moTas").innerHTML = out.join("");
}
function eeuu() {
  const ks = ["fed_inf", "fed_sup", "fed_ef", "ust3m", "ust2", "ust5", "ust10", "ust30", "vix"];
  Promise.all(ks.map(nat)).then(os => {
    const O = Object.fromEntries(ks.map((k, j) => [k, os[j]])), out = [], u = k => ultimos(O[k], 400);
    const pieF = (k, f) => pieDe("Publicado", fdt(f), k === "vix" ? "diaria · Cboe Global Markets, vía FRED (Reprinted with permission)" : "diaria · Reserva Federal de EE. UU., vía FRED");
    const pb = (L) => L.length > 1 ? sg((L[L.length - 1][1] - L[L.length - 2][1]) * 100, 0) + " pb frente al día anterior. " : "";
    const fi = u("fed_inf"), fs = u("fed_sup"), fe = u("fed_ef");
    if (fi.length && fs.length) { const a = fi[fi.length - 1], b = fs[fs.length - 1]; out.push(tarjeta("Tasa de la Fed: rango objetivo, " + fdt(b[0]), nf(a[1], 2) + "% a " + nf(b[1], 2) + "%", (fe.length ? "Tasa efectiva: " + nf(fe[fe.length - 1][1], 2) + "%. " : "") + "Fondos federales, la tasa de política de EE. UU.", { arr: fs.map(r => r[1]), pie: pieF("fed", b[0]) })); }
    for (const [k, n] of [["ust2", "Bono del Tesoro de EE. UU. a 2 años"], ["ust10", "Bono del Tesoro de EE. UU. a 10 años"]]) { const L = u(k); if (!L.length) continue; const z = L[L.length - 1];
      out.push(tarjeta(n + ", " + fdt(z[0]), nf(z[1], 2) + "%", pb(L) + "Rendimiento anual", { arr: L.slice(-120).map(r => r[1]), pie: pieF(k, z[0]) })); }
    const L10 = u("ust10"), L2 = u("ust2");
    if (L10.length && L2.length) { const m2 = new Map(L2.map(r => [r[0], r[1]])), P = L10.filter(r => m2.has(r[0])).map(r => [r[0], r[1] - m2.get(r[0])]); if (P.length) { const z = P[P.length - 1];
      out.push(tarjeta("Pendiente de la curva de EE. UU. (10 años menos 2), " + fdt(z[0]), sg(z[1], 2) + " pp", z[1] < 0 ? "Curva invertida: el plazo corto rinde más que el largo" : "Curva con pendiente positiva", { arr: P.slice(-120).map(r => r[1]), pie: pieF("ust", z[0]) })); } }
    const V = u("vix"); if (V.length) { const z = V[V.length - 1]; out.push(tarjeta("Volatilidad esperada (VIX), " + fdt(z[0]), nf(z[1], 1), (V.length > 1 ? sg(z[1] - V[V.length - 2][1], 1) + " puntos frente al día anterior. " : "") + "Más alto, más aversión al riesgo en los mercados globales", { arr: V.slice(-120).map(r => r[1]), pie: pieF("vix", z[0]) })); }
    $("moUs").innerHTML = out.length ? out.join("") : '<p class="note">Las tasas de EE. UU. se incorporan con la próxima actualización de datos.</p>';
    // curva del Tesoro: hoy, hace un mes y hace un año
    const PL = [["ust3m", "3 meses", 0.25], ["ust2", "2 años", 2], ["ust5", "5 años", 5], ["ust10", "10 años", 10], ["ust30", "30 años", 30]];
    const en = (k, f) => { const L = (O[k] && O[k].obs || []).filter(r => r[1] != null && r[0] <= f); return L.length ? L[L.length - 1][1] : null; };
    const L3 = u("ust10"); if (L3.length) { const hoy = L3[L3.length - 1][0], d = new Date(hoy + "T12:00:00Z"), mes = new Date(d - 30 * 864e5).toISOString().slice(0, 10), anio = new Date(d - 365 * 864e5).toISOString().slice(0, 10);
      $("moC4T").textContent = "Curva del Tesoro de EE. UU., " + fdt(hoy);
      chart("moC4", { type: "line", data: { labels: PL.map(p => p[1]), datasets: [ds("Hoy (" + fdt(hoy) + ")", PL.map(p => en(p[0], hoy)), 0, { pointRadius: 4, tension: 0.2 }), ds("Hace un mes", PL.map(p => en(p[0], mes)), 2, { pointRadius: 3, borderDash: [5, 4], tension: 0.2 }), ds("Hace un año", PL.map(p => en(p[0], anio)), 7, { pointRadius: 3, borderDash: [2, 3], tension: 0.2 })] }, options: { scales: { y: { title: { display: true, text: "% anual" } } } } }); }
    const D = (O.fed_ef && O.fed_ef.obs || []).filter(r => r[0] >= "2019-01-01"), m10 = new Map((O.ust10 && O.ust10.obs || []).map(r => [r[0], r[1]]));
    if (D.length) chart("moC5", { type: "line", data: { labels: D.map(r => fdt(r[0])), datasets: [ds("Fondos federales, efectiva", D.map(r => r[1]), 0, { stepped: true }), ds("Tesoro a 10 años", D.map(r => m10.get(r[0]) ?? null), 1)] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "% anual" } } } } });
  });
}
function estado() {
  const M = MK(), IB = M.indicesBolsa;
  $("moEstado").innerHTML = [["Acciones e índices", IB ? IB.rueda : M.acciones && M.acciones.rueda], ["Bonos en dólares", M.soberanos && M.soberanos.rueda], ["Tasa fija", (M.historia || []).slice(-1)[0]?.fecha], ["Dólar futuro", M.fechaFut]]
    .filter(x => x[1]).map(([n, f]) => `<span>${esc(n)}: <b>rueda del ${fdt(f)}</b></span>`).join("") + '<span>Dólar: <b>' + (A.dolarVivo && A.dolarVivo.origen === "vivo" ? "en vivo" : "último dato") + "</b></span>";
}

function monitor() {
  caja.hidden = false;
  try { curRunOriginal(); } catch (e) { console.error(e); }  // calcula la curva en pesos y los futuros (y llena Renta fija)
  const pintar = () => { [estado, dolar, acciones, bonos, tasasPesos].forEach(f => { try { f(); } catch (e) { console.error(e); } }); ["moDol", "moAcc", "moBon", "moTas"].forEach(id => enlazar($(id))); };
  pintar(); eeuu();
  if (A.cargarCot) A.cargarCot().then(pintar).catch(() => {});
}
// las tarjetas de la curva en pesos (ahora en Renta fija) llevan el mismo armado que el resto: minigráfico y pie con fecha y fuente
function decorarCurva() {
  const M = MK(), H = M.historia || [], h = H[H.length - 1] || {}, box = $("ycTiles"); if (!box) return;
  const spk = { "Tasa fija a 3 meses": H.map(r => r.t3), "Pendiente de la curva en pesos": H.map(r => r.pendiente_6_3) };
  box.querySelectorAll(".tile").forEach(t => {
    if (t.querySelector(".pie")) return;
    const l = (t.querySelector(".l") || {}).textContent || "", v = t.querySelector(".v"), k = Object.keys(spk).find(x => l.startsWith(x));
    if (v && k && !t.querySelector(".spark")) { const sp = sparkArr(spk[k]); if (sp) { const f = document.createElement("div"); f.className = "vfila"; v.before(f); f.append(v); f.insertAdjacentHTML("beforeend", sp); } }
    const fut = /^Dólar futuro/.test(l), glob = /Globales/.test(l);
    t.insertAdjacentHTML("beforeend", pieTxt(fut || glob ? "Publicado" : "Calculado", fut ? fdt(M.fechaFut) : glob ? fdt(M.soberanos && M.soberanos.rueda) : fdt(h.fecha),
      fut ? "diaria · A3 Mercados, precios de ajuste" : glob ? "diaria · data912 (cierre de BYMA); TIR calculada por la plataforma" : "diaria · calculado por la plataforma con los precios de LECAP, BONCAP y BONCER (data912)"));
  });
}
const rfRun = A.FINR.rf; A.FINR.rf = () => { rfRun(); try { decorarCurva(); } catch (e) { console.error(e); } };
const curRunOriginal = A.FINR.cur;
A.FINR.cur = monitor;
if (A.dolarVivo && A.dolarVivo.oyentes) A.dolarVivo.oyentes.push(() => { if (!caja.hidden) { try { dolar(); estado(); } catch (e) { /* la vista sigue */ } } });
}
