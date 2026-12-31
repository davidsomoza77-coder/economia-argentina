{
const A = window.APP, { E, SR, $, nf, sg, esc, PAL, chart, ds, tile, qLab, RGN, val, AGN } = A;
const outs = ids => ids.forEach(([i, d]) => { const o = $(i + "o"); if (o) o.textContent = nf(val(i), d); });
const lastK = k => SR.S[k].v.map((v, i) => v != null ? i : -1).filter(i => i >= 0).pop();
const ma3 = a => a.map((v, k) => k >= 2 && [a[k], a[k - 1], a[k - 2]].every(x => x != null) ? (a[k] + a[k - 1] + a[k - 2]) / 3 : null);
const sub = (navId, boxes, runners, getCur, setCur) => $(navId).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; setCur(b.dataset.v); $(navId).querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); for (const k in boxes) $(boxes[k]).hidden = k !== getCur(); runners[getCur()](); });
const pesos = v => "$" + nf(v, 0);
const qNext = (q, d) => { let y = +q.slice(0, 4), t = +q.slice(-1) + d; while (t > 4) { t -= 4; y++; } while (t < 1) { t += 4; y--; } return y + "T" + t; };

/* ================= OBSERVATORIO: fiscal y monetario, PIB y provincias, en panorama.js (v66) ================= */
window.ECO_PANORAMA.correr("fiscal", { $, A, E, PAL, SR, chart, ds, esc, lastK, ma3, nf, qLab, qNext, sg, tile });

/* ================= MICRODATOS: POBREZA E INGRESOS ================= */
const P = window.EPH_POB, OFP = { "2016S2": 30.3, "2023S2": 41.7, "2024S1": 52.9, "2024S2": 38.1, "2025S1": 31.6, "2025S2": 28.2, "2026S1": 32.3 }, OFI = { "2023S1": 9.3, "2023S2": 11.9, "2024S1": 18.1, "2024S2": 8.2, "2025S1": 6.9, "2025S2": 6.3, "2026S1": 7.5 };
A.POB_OFICIAL = { p: OFP, i: OFI }; // v41 (auditoría H13): el asistente cita el dato oficial por separado
$("pbQ").innerHTML = P.micro.slice().reverse().map(q => `<option value="${q}">${qLab(q)}</option>`).join("");
const REGS = [1, 43, 42, 40, 41, 44];
// Carga de hogares con caché por trimestre y una ficha de solicitud: si llega tarde la respuesta de un trimestre
// que ya no está elegido, se descarta. Los datos de referencia (canasta, población cubierta) vienen en EPH_POB.meta,
// así que el cálculo no depende de qué trimestre se cargó antes.
let pbTok = 0;
function loadH(q, cb) {
  window.EPH_HOG = window.EPH_HOG || {}; const tok = ++pbTok;
  if (window.EPH_HOG[q]) { $("pbLoad").hidden = true; return cb(window.EPH_HOG[q], q); }
  $("pbLoad").hidden = false; $("pbLoad").textContent = "Cargando los hogares del " + qLab(q) + "…";
  const sc = document.createElement("script"); sc.src = "microdatos/hog_" + q + ".js";
  sc.onload = () => { if (tok !== pbTok) return; $("pbLoad").hidden = true; if (window.EPH_HOG[q]) cb(window.EPH_HOG[q], q); else $("pbLoad").textContent = "La base de hogares del " + qLab(q) + " no tiene el formato esperado."; };
  sc.onerror = () => { if (tok === pbTok) { $("pbLoad").hidden = false; $("pbLoad").textContent = "No se pudo cargar la base de hogares."; } };
  document.body.appendChild(sc);
}
function pobRun() { const q = $("pbQ").value; loadH(q, (H, qq) => { if (qq === $("pbQ").value) pobCalc(H, qq); }); }
// Simulación de primera ronda (sin respuestas de comportamiento ni de precios), separada del dibujo para poder probarla
A.pobSim = (H, q, o) => E.pobSim(H, q, o, P, REGS);
function pobCalc(H, q) {
  outs([["pbA", 0], ["pbUn", 0], ["pbJ", 0], ["pbI", 0]]);
  ["pbAo", "pbUo", "pbJo"].forEach(id => $(id).textContent = pesos(val({ pbAo: "pbA", pbUo: "pbUn", pbJo: "pbJ" }[id])));
  // v27 (UX-42): en la vista «Pobreza e indigencia» no se aplica ninguna política simulada; solo en «Microsimulación»
  const conSim = $("mdPob").dataset.modo === "sim", pv = id => conSim ? val(id) : 0;
  const perP = $("pbU").value === "p", S0 = A.pobSim(H, q, { auh: pv("pbA"), uni: pv("pbUn"), jub: pv("pbJ"), inc: pv("pbI"), unit: $("pbU").value });
  const { T, R, hist, histS, nA, ref, sim } = S0, r = (a, b) => a / b * 100;
  A.ctxEPH(conSim ? "msim" : "pob", { trimestre: q, unidad: "hogares", universo: (perP ? "personas" : "hogares") + " de los 31 aglomerados urbanos con ingreso total familiar (el INDEC imputa los no declarados)", filtros: [],
    n_original: H.itf.length, n_filtrado: H.itf.length, n_efectivo: H.itf.length, n_detalle: perP ? "las tasas se expresan en personas: " + H.n.reduce((a, b) => a + b, 0).toLocaleString("es-AR") + " personas en esos hogares" : "", ponderador: "PONDIH", poblacion: T.w, exclusiones: [] });
  $("pbTiles").innerHTML = [tile("Pobreza" + (perP ? "" : " (hogares)"), nf(r(T.p, T.w), 1) + "%" + (sim ? " → " + nf(r(T.ps, T.w), 1) + "%" : ""), qLab(q) + (sim ? ", con las políticas simuladas" : ""), true), tile("Indigencia", nf(r(T.i, T.w), 1) + "%" + (sim ? " → " + nf(r(T.is, T.w), 1) + "%" : ""), ""),
    tile("Pobreza de 0 a 14 años", nf(r(T.kp, T.kw), 1) + "%" + (sim ? " → " + nf(r(T.kps, T.kw), 1) + "%" : ""), "Personas en hogares pobres")].concat(conSim ? [  // v35.1: el costo solo tiene sentido en Transferencias hipotéticas
    tile("Costo directo anual, primera ronda", sim ? nf(S0.pctN, 2) + "% del PIB" : "0", sim ? "País, extrapolado (rango " + nf(S0.pctLo, 2) + "% a " + nf(S0.pctHi, 2) + "%). 31 aglomerados: $" + nf(S0.costA / 1e12, 2) + " billones de " + qLab(q) + " (" + nf(S0.pctU, 2) + "% del PIB)" : "Mové los controles para simular una política")] : []).join("");
  $("pbNote").textContent = `Los montos se fijan en pesos de ${qLab(ref)} y se llevan al trimestre elegido con la canasta básica total del GBA (factor ${nf(S0.sc, 4)}). Niños potencialmente alcanzados por la AUH: ${nf(nA / 1e6, 2)} millones (menores de 18 en hogares sin asalariados registrados ni patrones; beneficiarios potenciales, no efectivos). La EPH capta mal algunas transferencias, así que la pobreza simulada es una aproximación. El costo es la transferencia bruta de primera ronda, sin financiamiento ni respuestas de empleo o precios, dividida por el PIB anualizado del ${qLab(q)}${S0.gdpEst ? " (estimado)" : ""}. Se extrapola al país con el factor ${nf(S0.natF, 2)} = población proyectada (${nf(S0.pop / 1e6, 1)} millones) / población que representan los hogares de la EPH (${nf(S0.popE / 1e6, 1)} millones); el rango supone que fuera de los aglomerados el costo por habitante es entre 20% menor y 20% mayor.`;
  const f = (a, b) => b ? a / b * 100 : null, rowF = (lbl, a0, a1, d) => `<tr><td>${lbl}</td><td>${nf(a0, d)}</td><td>${sim ? nf(a1, d) : "–"}</td><td>${sim ? sg(a1 - a0, d) : "–"}</td></tr>`;
  $("pbFgt").tBodies[0].innerHTML = rowF("Incidencia de la pobreza (FGT0, %)", f(T.p, T.w), f(T.ps, T.w), 2) + rowF("Brecha de pobreza (FGT1, %)", f(T.f1, T.w), f(T.f1s, T.w), 2) + rowF("Severidad (FGT2, %)", f(T.f2, T.w), f(T.f2s, T.w), 3) + rowF("Incidencia de la indigencia (%)", f(T.i, T.w), f(T.is, T.w), 2);
  $("pbFn").textContent = (perP ? "Sobre personas" : "Sobre hogares") + ", " + qLab(q) + ". La brecha promedia cuánto le falta a cada hogar para llegar a la línea (cero si no es pobre) y la severidad eleva esa distancia al cuadrado, así que pesa más a los más pobres. Una transferencia que no saca a nadie de la pobreza baja la brecha y la severidad sin mover la incidencia (Foster, Greer y Thorbecke, 1984).";
  // Serie temporal
  const L = P.q.map(qLab), semAt = s => { const y = s.slice(0, 4), h = s.slice(-1); return P.q.indexOf(y + "T" + (h === "1" ? 2 : 4)); };
  const semP = P.q.map(() => null), semI = P.q.map(() => null), ofP = P.q.map(() => null), ofI = P.q.map(() => null);
  Object.entries(P.sem).forEach(([s, v]) => { const i = semAt(s); if (i >= 0) { semP[i] = v.p; semI[i] = v.i; } });
  Object.entries(OFP).forEach(([s, v]) => { const i = semAt(s); if (i >= 0) ofP[i] = v; }); Object.entries(OFI).forEach(([s, v]) => { const i = semAt(s); if (i >= 0) ofI[i] = v; });
  chart("pbC1", { type: "line", data: { labels: L, datasets: [ds("Pobreza, trimestral", P.nat.map(z => z.p), 1, { borderWidth: 1, borderDash: [3, 3] }), ds("Pobreza, semestral", semP, 1, { pointRadius: 3 }), ds("Pobreza, INDEC", ofP, 7, { showLine: false, pointRadius: 6, pointStyle: "rectRot", borderColor: "#111", backgroundColor: "#111" }),
    ds("Indigencia, semestral", semI, 0, { pointRadius: 3 }), ds("Indigencia, INDEC", ofI, 7, { showLine: false, pointRadius: 5, pointStyle: "rectRot", borderColor: "#555", backgroundColor: "#555" }), ds("Pobreza de 0 a 14 años, trimestral", P.nat.map(z => z.p014), 3, { borderWidth: 1.5 })] }, options: { scales: { x: { ticks: { maxTicksLimit: 11 } }, y: { title: { display: true, text: "% de las personas" } } } } });
  $("pbN2").textContent = qLab(q) + (sim ? ", sin y con las políticas simuladas." : ".");
  const ds2 = [{ label: "Actual", data: REGS.map(g => r(R[g].p, R[g].w)), backgroundColor: PAL[1] }]; if (sim) ds2.push({ label: "Con las políticas", data: REGS.map(g => r(R[g].ps, R[g].w)), backgroundColor: PAL[0] });
  chart("pbC2", { type: "bar", data: { labels: REGS.map(g => RGN[g]), datasets: ds2 }, options: { scales: { x: { ticks: { autoSkip: false, maxRotation: 0 } }, y: { title: { display: true, text: "% pobres" } } } } });
  // v44: el último tramo abierto (4 veces la línea o más) junta toda la cola de ingresos altos; dibujado como una barra de 0,1 deformaba
  // la escala (antes, «2,9 o más» llegaba al 15%). Se grafica hasta 4 y la cola se informa con su porcentaje debajo del gráfico.
  const hw = hist.reduce((a, b) => a + b, 0), NB = hist.length - 1, labs = hist.slice(0, NB).map((_, i) => nf(i / 10, 1));
  const ds3 = [{ label: "Actual", data: hist.slice(0, NB).map(v => v / hw * 100), backgroundColor: hist.slice(0, NB).map((_, i) => i < 10 ? PAL[1] : "rgba(45,121,192,.55)") }]; if (sim) ds3.push({ type: "line", label: "Con las políticas", data: histS.slice(0, NB).map(v => v / hw * 100), borderColor: "#111", backgroundColor: "#111", pointRadius: 0, borderWidth: 2 });
  chart("pbC3", { type: "bar", data: { labels: labs, datasets: ds3 }, options: { scales: { x: { title: { display: true, text: "Ingreso del hogar / línea de pobreza (tramos de 0,1)" }, ticks: { autoSkip: false, maxRotation: 0, callback: (v, i) => i % 5 === 0 ? labs[i] : "" } }, y: { title: { display: true, text: "% de las personas" } } } } });
  { let c = $("pbC3Cola"); if (!c) { c = document.createElement("p"); c.id = "pbC3Cola"; c.className = "small"; $("pbC3").closest(".cv").after(c); }
    const cola = hist[NB] / hw * 100, colaS = sim ? histS[NB] / hw * 100 : null;
    c.innerHTML = `Fuera del gráfico: <b>${nf(cola, 1)}%</b> de las personas vive en hogares con un ingreso de 4 veces la línea o más${sim ? " (" + nf(colaS, 1) + "% con las políticas)" : ""}.`; }
  const near = hist.slice(8, 10).reduce((a, b) => a + b, 0) / hw * 100, above = hist.slice(10, 12).reduce((a, b) => a + b, 0) / hw * 100;
  const qa = qNext(q, -4), ag = P.agl.filter(z => z.q === q).map(z => { const o = P.agl.find(x => x.q === qa && x.ag === z.ag); return { ag: z.ag, p: z.p, o: o ? o.p : null }; }).sort((a, z) => z.p - a.p);
  $("pbTab").tBodies[0].innerHTML = ag.map(z => `<tr><td>${esc(AGN[z.ag] || "Aglomerado " + z.ag)}</td><td>${nf(z.p, 1)}%</td><td>${z.o != null ? nf(z.o, 1) + "%" : "–"}</td><td>${z.o != null ? sg(z.p - z.o, 1) : "–"}</td></tr>`).join("");
  $("pbMsg").innerHTML = `<p class="msg">El cálculo replica el método del INDEC: ingreso total familiar contra la canasta básica regional multiplicada por los adultos equivalentes del hogar. La serie semestral queda entre 0,3 y 0,7 puntos por debajo del dato oficial; para igualarlo habría que subir la canasta entre 0,6% y 1,3%. Esa diferencia no crece con la inflación, así que no se explica solo por usar el promedio trimestral de la canasta: la causa exacta no está identificada y la réplica no es exacta. En el ${qLab(q)}, ${nf(near, 1)}% de las personas vive en hogares con ingresos entre 80% y 100% de su línea y ${nf(above, 1)}% entre 100% y 120%: por eso la pobreza reacciona tanto a pequeños cambios de ingreso o de canasta. Las tasas por aglomerado de un solo trimestre tienen error muestral alto.</p>`;
}
$("pbQ").addEventListener("change", pobRun); $("pbU").addEventListener("change", pobRun); ["pbA", "pbUn", "pbJ", "pbI"].forEach(id => $(id).addEventListener("input", pobRun));
Object.assign(A.MDR, { pob: pobRun }); Object.assign(A.MDB, { pob: "mdPob" });

/* ================= ECONOMETRÍA: NOWCAST CONTRA EL REM, en analisis.js (v65) ================= */
window.ECO_ANALISIS.correr("nowcast", { $, A, E, SR, chart, ds, esc, lastK, nf, sg, tile });

/* ================= FINANZAS: CURVA DE TASAS Y FUTUROS ================= */
const MK = window.ECO_MERC;
const fitLog = (pts) => { const o = E.ols(pts.map(r => r.y), pts.map(r => [1, Math.log(1 + r.x)]), { se: "clasico" }); return o ? (x => o.b[0] + o.b[1] * Math.log(1 + x)) : (() => null); };
const dDays = (a, b) => Math.round((Date.parse(b + (b.length === 7 ? "-15" : "")) - Date.parse(a)) / 864e5);
const fdt0 = x => x ? String(x).slice(0, 10).split("-").reverse().join("/") : "–";
function curRun() {
  const MK = window.ECO_MERC, d0 = MK.fechaBonos;
  // Tasa fija: LECAP y BONCAP son cero cupón, así que su TIR efectiva anual es la tasa de contado a su plazo
  const fx = MK.fija.map(r => ({ t: r[0], x: dDays(d0, r[1]) / 365, y: r[3], md: r[4] })), xMin = Math.min(...fx.map(z => z.x)), xMax = Math.max(...fx.map(z => z.x));
  const fF0 = fitLog(fx), fF = x => x >= xMin * 0.999 && x <= xMax * 1.001 ? fF0(x) : null;
  // CER: plazo equivalente = duration de Macaulay = duration modificada × (1 + TIR); se excluyen plazos menores a 0,05 años
  const cer = MK.cer.map(r => ({ t: r[0], x: r[4] * (1 + r[3] / 100), y: r[3], md: r[4] })), fC0 = fitLog(cer.filter(z => z.md >= 0.05));
  const sc = (title, xt) => ({ x: { title: { display: true, text: xt } }, y: { title: { display: true, text: title } } });
  const tt = xt => ({ tooltip: { callbacks: { label: c => (c.raw.t ? c.raw.t + ": " : "") + nf(c.raw.y, 1) + "% · " + xt + " " + nf(c.raw.x, 2) } } });
  const line = (f, a, b) => Array.from({ length: 31 }, (_, i) => { const x = a + (b - a) * i / 30; return { x, y: f(x) }; });
  chart("ycC1", { type: "scatter", data: { datasets: [ds("LECAP y BONCAP", fx.map(z => ({ x: z.x, y: z.y, t: z.t })), 0, { pointRadius: 5 }), ds("Ajuste (dentro del rango)", line(fF0, xMin, xMax), 3, { showLine: true, pointRadius: 0, borderDash: [5, 4] })] }, options: { plugins: tt("plazo"), scales: sc("TIR (% efectiva anual)", "Plazo al vencimiento (años)") } });
  chart("ycC2", { type: "scatter", data: { datasets: [ds("BONCER", MK.cer.map(r => ({ x: r[4], y: r[3], t: r[0] })), 2, { pointRadius: 5 })] }, options: { plugins: tt("duration"), scales: sc("TIR real (%)", "Duration modificada (años)") } });
  // v30: los Bonares y Globales del canje 2020 se calculan automáticamente con la rueda de cada día (MK.soberanos); la foto manual
  // queda solo para los bonos sin flujos cargados (AO27, AO28, AO29, AN29), rotulada con su fecha
  const SB = MK.soberanos && MK.soberanos.filas || [], enAuto = new Set(SB.map(r => r[0])), manual = MK.bonares.concat(MK.globales).filter(r => !enAuto.has(r[0]));
  const glo = SB.length ? SB.filter(r => r[1] === "Nueva York") : MK.globales, bon = SB.length ? SB.filter(r => r[1] !== "Nueva York") : MK.bonares;
  chart("ycC3", { type: "scatter", data: { datasets: [ds("Globales (ley Nueva York)" + (SB.length ? ", rueda del " + fdt0(MK.soberanos.rueda) : ""), glo.map(r => ({ x: r[4], y: r[3], t: r[0] })), 0, { pointRadius: 5 }), ds("Bonares (ley argentina)" + (SB.length ? ", rueda del " + fdt0(MK.soberanos.rueda) : ""), bon.map(r => ({ x: r[4], y: r[3], t: r[0] })), 1, { pointRadius: 5, pointStyle: "rectRot" })]
    .concat(SB.length && manual.length ? [ds("Otros Bonares, foto manual del " + fdt0(MK.fechaManual), manual.map(r => ({ x: r[4], y: r[3], t: r[0] })), 4, { pointRadius: 5, pointStyle: "triangle" })] : []) }, options: { plugins: tt("duration"), scales: sc("TIR en dólares (%)", "Duration modificada (años)") } });
  // Futuros: depreciación al vencimiento y tasas equivalentes. Revisión v27 (153): con un spot de otra rueda no se calcula
  // la depreciación, y el retorno cubierto exige tasa fija y futuros de fechas compatibles.
  const CM = E.compatMercado(MK), fdt = x => x ? String(x).slice(0, 10).split("-").reverse().join("/") : "No disponible";
  const S0 = MK.spot, df = MK.fechaFut, rows = MK.fut.map(([c, v, p, oi], i) => {
    const n = dDays(df, v), prevP = i ? MK.fut[i - 1][2] : S0, prevN = i ? dDays(df, MK.fut[i - 1][1]) : 0, fxr = fF(dDays(d0, v) / 365);
    const fr = E.futRow(p, S0, n), okD = !CM.devaluacion;
    return { c, v, n, p, oi, dev: okD ? fr.dev : null, tna: okD ? fr.tna : null, tea: okD ? fr.tea : null, mdev: i || okD ? (p / prevP - 1) * 100 : null, mdays: n - prevN, rem: MK.remTC[v.slice(0, 7)] ?? null, fx: fxr, usd: fxr != null && !CM.cubierto && okD ? E.coveredUSD(fxr, fr.dev, n) : null };
  });
  A.FUT_ROWS = rows; A.pintarFuturos();
  $("ycCubMsg").innerHTML = CM.cubierto ? `<p class="msg aviso">El retorno cubierto no se calcula: ${esc(CM.cubierto)}.</p>` : CM.devaluacion ? `<p class="msg aviso">La depreciación implícita no se calcula: ${esc(CM.devaluacion)}.</p>` : "";
  const labs = rows.map(r => r.c.replace("DLR/", ""));
  chart("ycC4", { type: "line", data: { labels: labs, datasets: [ds("Futuro, precio de ajuste ($)", rows.map(r => r.p), 0, { pointRadius: 3 }), ds("Expectativa REM, promedio del mes ($)", rows.map(r => r.rem), 7, { borderColor: "#111", backgroundColor: "#111", showLine: false, pointRadius: 5, pointStyle: "rectRot" })] }, options: { scales: { y: { title: { display: true, text: "$ por dólar" } } } } });
  // Inflación implícita: tasa fija al plazo equivalente del BONCER contra su TIR real (solo dentro del rango y con fechas compatibles)
  const be = CM.breakeven ? [] : cer.map(z => { const f = fF(z.x); return f == null ? null : { t: z.t, x: z.x, tr: z.y, fx: f, be: ((1 + f / 100) / (1 + z.y / 100) - 1) * 100 }; }).filter(Boolean);
  $("ycBeMsg").innerHTML = CM.breakeven ? `<p class="msg aviso">No se calcula: ${esc(CM.breakeven)}.</p>` : "";
  $("ycBe").tBodies[0].innerHTML = be.map(z => `<tr><td>${z.t}</td><td>${nf(z.x, 2)}</td><td>${nf(z.tr, 1)}</td><td>${nf(z.fx, 1)}</td><td>${nf(z.be, 1)}</td></tr>`).join("");
  const be6 = be.filter(z => z.x >= 0.3 && z.x <= 0.6), beAvg = be6.length ? be6.reduce((a, z) => a + z.be, 0) / be6.length : null, xAvg = be6.length ? be6.reduce((a, z) => a + z.x, 0) / be6.length : null;
  // Expectativa REM a horizonte comparable: los 2 meses que releva mes a mes y, después, el equivalente mensual de su expectativa a 12 meses
  const RB = A.REMB, mE = Math.pow(1 + RB.e12 / 100, 1 / 12) - 1, remH = xAvg ? (() => { const m = Math.round(xAvg * 12); let g = 1; for (let i = 0; i < m; i++) g *= 1 + (i < 2 ? RB.m[i] / 100 : mE); return (Math.pow(g, 12 / m) - 1) * 100; })() : null;
  const dec = rows[0], last = rows[rows.length - 1], gdL = MK.soberanos && MK.soberanos.filas ? MK.soberanos.filas.filter(r => r[1] === "Nueva York") : MK.globales, gdAvg = gdL.reduce((a, r) => a + r[3], 0) / gdL.length;
  const H = MK.historia || [], fh = H[H.length - 1] || {};
  // Revisión v27 (152): tasas a plazo constante solo dentro del rango con bonos; fuera, «No disponible»
  const tc = (m, x) => fF(x) != null ? nf(fF(x), 1) + "%" : "No disponible";
  const pend = fh.pendiente != null ? { v: fh.pendiente, l: "12 y 3 meses" } : fh.pendiente_6_3 != null ? { v: fh.pendiente_6_3, l: "6 y 3 meses" } : null;
  const plazoMax = Math.round(xMax * 12 * 10) / 10;
  const tPend = pend ? tile("Pendiente de la curva en pesos", (pend.v >= 0 ? "+" : "") + nf(pend.v, 2) + " pp", `Diferencia de tasa fija entre ${pend.l}.` + (fh.pendiente == null ? ` La pendiente entre 12 y 3 meses no está disponible: la curva llega a ${nf(plazoMax, 1)} meses.` : "") + " " + (pend.v > 1.5 ? "Los rendimientos aumentan con el plazo" : pend.v < -1.5 ? "Los plazos cortos rinden más que los largos" : "Rendimientos similares en los plazos comparados") + "; la forma combina expectativas de tasas, primas por plazo y liquidez.")
    : tile("Pendiente de la curva en pesos", "No disponible", "Faltan bonos para cubrir los plazos de 3 y 6 meses.");
  const tDev = d => d.dev != null ? "Depreciación al vencimiento " + sg(d.dev, 2) + "% en " + d.n + " días" : "Depreciación no disponible (spot de otra rueda)";
  $("ycTiles").innerHTML = [tile("Tasa fija a 3 meses", tc(3, 0.25) + (fF(0.25) != null ? " TEA" : ""), "Plazo constante, interpolado en la curva. A 6 meses: " + tc(6, 0.5) + "; a 12 meses: " + tc(12, 1)),
    tPend,
    tile("Inflación implícita a 4-7 meses", beAvg != null ? nf(beAvg, 1) + "% anual" : "No disponible", beAvg != null && remH != null ? "Expectativa REM a horizonte comparable: " + nf(remH, 1) + "% anual" : CM.breakeven ? "Tasa fija y CER de fechas distintas" : ""),
    tile("Dólar futuro " + dec.c.replace("DLR/", ""), "ARS " + nf(dec.p, 1), tDev(dec)),
    tile("Dólar futuro " + last.c.replace("DLR/", ""), "ARS " + nf(last.p, 0), last.tea != null ? tDev(last) + " (TEA " + nf(last.tea, 1) + "%)" : tDev(last)),
    tile("TIR promedio de los Globales", nf(gdAvg, 1) + "%", "Bonos en dólares, ley Nueva York" + (MK.soberanos ? ", rueda del " + fdt(MK.soberanos.rueda) : ", foto manual"))].join("");
  $("ycDolTiles").innerHTML = [tile("Dólar mayorista (spot)", "ARS " + nf(S0, 1), "Comunicación A3500 del " + fdt(MK.spotFecha)), tile("Dólar futuro " + dec.c.replace("DLR/", ""), "ARS " + nf(dec.p, 1), tDev(dec)), tile("Dólar futuro " + last.c.replace("DLR/", ""), "ARS " + nf(last.p, 0), tDev(last))].join("");
  $("ycFechas").innerHTML = `<span>Tasa fija: <b>rueda del ${fdt(d0)}</b></span><span>CER: <b>${fdt(MK.fechaManual || d0)}</b> (manual)</span><span>Soberanos en dólares: <b>${MK.soberanos ? "rueda del " + fdt(MK.soberanos.rueda) : fdt(MK.fechaManual || d0) + " (manual)"}</b></span><span>Dólar futuro: <b>rueda del ${fdt(df)}</b></span><span>Spot: <b>${fdt(MK.spotFecha)}</b></span>`;
  $("ycHistBox").hidden = H.length < 2;
  if (H.length >= 2) chart("ycC5", { type: "line", data: { labels: H.map(h => fdt(h.fecha)), datasets: [ds("Tasa fija a 3 meses (TEA %)", H.map(h => h.t3), 0), ds("Tasa fija a 6 meses (TEA %)", H.map(h => h.t6), 1), ds("Pendiente 6−3 meses (pp)", H.map(h => h.pendiente_6_3), 3, { yAxisID: "y1", borderDash: [5, 4] })] }, options: { scales: { y: { title: { display: true, text: "% anual" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "pp" } } } } });
  // Revisión v27 (150): la fecha del precio es la de la rueda, no la de la descarga; una foto vieja no se presenta como del día
  const age = Math.max(0, Math.floor((Date.now() - Date.parse(MK.fechaFut)) / 864e5)), ageB = Math.max(0, Math.floor((Date.now() - Date.parse(d0)) / 864e5));
  const vieja = Math.max(age, ageB) > 7;
  $("ycAge").className = vieja ? "msg aviso" : "msg info";
  // Revisión 14: «datos al cierre», «última rueda disponible» y «carga manual» se distinguen; el calendario provisional se declara
  const prov = (MK.calendario && MK.calendario.provisionales || []).join(", ");
  $("ycAge").innerHTML = `<b>Tasa fija:</b> datos al cierre de la rueda del ${fdt(d0)} (${MK.fijaAuto ? "última rueda disponible en la actualización automática" : "carga manual"}). <b>Curva CER:</b> carga manual del ${fdt(MK.fechaManual || d0)}. <b>Soberanos en dólares:</b> ${MK.soberanos ? "cierre de la rueda del " + fdt(MK.soberanos.rueda) + " (actualización automática)" : "carga manual del " + fdt(MK.fechaManual || d0)}. <b>Dólar futuro:</b> precios de ajuste de la rueda del ${fdt(df)} (A3 Mercados). <b>REM:</b> encuesta de ${esc(A.REMB.enc)}, no es una cotización.`
    + (prov ? ` Las TIR se calculan con liquidación T+1 hábil y pago el hábil siguiente si vence en feriado; para ${esc(prov)} el calendario es provisional (faltan los días no laborables turísticos), por eso no figuran como certificadas.` : "")
    + (vieja ? ` <b>Los precios tienen ${Math.max(age, ageB)} días: no son cotizaciones vigentes.</b>` : "");
  $("ycMsg").innerHTML = `<details class="meto"><summary>Metodología</summary><p class="small">La TIR de cada LECAP y BONCAP se calcula con su pago final verificado y liquidación al día hábil siguiente de la rueda. Las tasas a 3, 6 y 12 meses se interpolan con el ajuste TIR = a + b·ln(1 + plazo) solo dentro del rango de plazos con bonos. La inflación implícita es (1 + tasa fija)/(1 + tasa real) − 1: incluye primas por riesgo inflacionario y por liquidez, y el CER ajusta con unos 2 meses de rezago respecto del IPC. La depreciación implícita en los futuros incluye una prima de riesgo y el costo de cobertura: no es un pronóstico.</p></details>`;
}
/* Revisión v27 (UX-33): tabla de futuros configurable. Por defecto: contrato, precio, depreciación al vencimiento, TEA y
   expectativa REM del mes; el resto de las columnas se agrega a pedido, se ordena con el encabezado y se exporta a CSV. */
const FCOL = [
  { k: "c", t: "Contrato", base: true, txt: r => r.c },
  { k: "v", t: "Vencimiento", txt: r => r.v.split("-").reverse().join("/") },
  { k: "n", t: "Días", num: 0 },
  { k: "p", t: "Precio de ajuste (ARS)", base: true, num: 1 },
  { k: "dev", t: "Depreciación al vencimiento (%)", base: true, num: 2 },
  { k: "tna", t: "TNA equivalente (%)", num: 1 },
  { k: "tea", t: "TEA equivalente (%)", base: true, num: 1 },
  { k: "mdev", t: "Depreciación desde el contrato anterior (%)", num: 2 },
  { k: "rem", t: "Expectativa REM del mes (ARS, encuesta de " + A.REMB.enc + ")", base: true, num: 0 },
  { k: "fx", t: "Tasa fija al mismo plazo (TEA %)", num: 1 },
  { k: "usd", t: "Retorno de tasa fija cubierta, en dólares (%)", num: 2 }];
const fcOn = new Set(FCOL.filter(c => c.base).map(c => c.k)); let fcSort = null;
$("ycColsBox").innerHTML = FCOL.filter(c => !c.base).map(c => `<label class="row" style="gap:6px"><input type="checkbox" data-fc="${c.k}"> ${esc(c.t)}</label>`).join("");
$("ycColsBox").addEventListener("change", e => { const k = e.target.dataset.fc; if (!k) return; e.target.checked ? fcOn.add(k) : fcOn.delete(k); A.pintarFuturos(); });
const fcVal = (c, r) => c.txt ? c.txt(r) : r[c.k] == null ? "No disponible" : nf(r[c.k], c.num);
A.pintarFuturos = () => {
  const cols = FCOL.filter(c => fcOn.has(c.k)), rows = (A.FUT_ROWS || []).slice();
  if (fcSort) rows.sort((a, b) => { const x = a[fcSort.k], y = b[fcSort.k]; return (x == null) - (y == null) || (x < y ? -1 : x > y ? 1 : 0) * fcSort.d; });
  $("ycTab").tHead.innerHTML = "<tr>" + cols.map(c => `<th data-fs="${c.k}" style="cursor:pointer${c.txt ? ";text-align:left" : ""}" aria-sort="${fcSort && fcSort.k === c.k ? (fcSort.d > 0 ? "ascending" : "descending") : "none"}">${esc(c.t)}${fcSort && fcSort.k === c.k ? (fcSort.d > 0 ? " ▲" : " ▼") : ""}</th>`).join("") + "</tr>";
  $("ycTab").tBodies[0].innerHTML = rows.map(r => "<tr>" + cols.map(c => `<td${c.txt ? ' style="text-align:left"' : ""}>${esc(fcVal(c, r))}</td>`).join("") + "</tr>").join("");
};
$("ycTab").addEventListener("click", e => { const th = e.target.closest("th[data-fs]"); if (!th) return; const k = th.dataset.fs; k === "c" ? fcSort = null : fcSort = { k, d: fcSort && fcSort.k === k ? -fcSort.d : 1 }; A.pintarFuturos(); });
$("ycCsv").addEventListener("click", () => {
  const MK = window.ECO_MERC, cols = FCOL, q = v => /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const csv = ["# Dólar futuro, precios de ajuste de la rueda del " + MK.fechaFut.split("-").reverse().join("/") + "; spot " + (MK.spotFecha || "sin fecha") + "; fuente: " + MK.fuenteFut,
    cols.map(c => q(c.t)).join(";"), ...(A.FUT_ROWS || []).map(r => cols.map(c => q(c.txt ? c.txt(r) : r[c.k] == null ? "" : String(+r[c.k].toFixed(c.num + 2)).replace(".", ","))).join(";"))].join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = "dolar_futuro_" + MK.fechaFut + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
Object.assign(A.FINR, { cur: curRun, rf: curRun, dol: curRun }); Object.assign(A.FINB, { cur: "finCur", rf: "finRf", dol: "finDol" });

/* Ejercicios guiados nuevos */
const ej = $("ejList"), add = [["Pobreza y transferencias", "Simulá un aumento de la AUH o un bono por hijo y mirá cuánto baja la pobreza y cuánto cuesta.", () => A.abrirModelo("tph")],
  ["¿Le gana un modelo al REM?", "Pronóstico fuera de muestra de la inflación mensual con prueba de Diebold-Mariano.", () => { location.hash = "#econometria"; setTimeout(() => document.querySelector('#ecoSub button[data-v="now"]').click(), 30); }]];
const n0 = ej.children.length;
ej.insertAdjacentHTML("beforeend", add.map(([t, d], i) => `<div class="tile"><div class="l">Ejercicio ${n0 + i + 1}</div><h3 style="margin:4px 0 6px">${t}</h3><p class="small" style="margin:0 0 10px">${d}</p><button class="btn alt" data-ej3="${i}">Abrir</button></div>`).join(""));
ej.addEventListener("click", e => { const b = e.target.closest("button[data-ej3]"); if (b) add[+b.dataset.ej3][2](); });

A.route();
}
