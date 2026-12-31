{
const A = window.APP, { E, SR, $, nf, sg, esc, stars, PAL, chart, ds, tile, CH, loadQ, qLab, MQ, AE, RGN, EPQ, realQ, val, AGN, MON } = A;
const qOpts = MQ.slice().reverse().map(k => `<option value="${k}">${qLab(k)}</option>`).join("");
["mlQ", "hkQ", "dcQ", "rdQ", "exQ"].forEach(id => $(id).innerHTML = qOpts);
const outs = ids => ids.forEach(([i, d]) => { const o = $(i + "o"); if (o) o.textContent = nf(val(i), d); });
const hist = (vals, lo, hi, nb) => { const w = (hi - lo) / nb, b = Array(nb).fill(0); vals.forEach(v => { if (v >= lo && v < hi) b[Math.floor((v - lo) / w)]++; }); return { b, labs: b.map((_, i) => nf(lo + (i + 0.5) * w, 1)) }; };
const cell = (b, se, p) => `${nf(b, 3)}${stars(p)}<br><span class="mute small">(${nf(se, 3)})</span>`;
const yrs = (i) => AE[i];
const sub = (navId, boxes, runners, getCur, setCur) => $(navId).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; setCur(b.dataset.v); $(navId).querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); for (const k in boxes) $(boxes[k]).hidden = k !== getCur(); runners[getCur()](); });

/* ================= OBSERVATORIO: carry trade, deuda y expectativas, en panorama.js (v66) ================= */
window.ECO_PANORAMA.correr("carryDeuda", { $, A, E, MON, PAL, SR, chart, ds, lastOf: k => lastOf(k), nf, outs, sg, sub, tile, val });

/* ================= ECONOMETRÍA ================= */
/* ================= ECONOMETRÍA: en analisis.js (v65) ================= */
const { lastOf } = window.ECO_ANALISIS.correr("metodos", { $, A, AE, E, EPQ, MON, PAL, SR, cell, chart, ds, esc, hist, loadQ, nf, outs, realQ, sg, stars, tile, val });

/* ================= MICRODATOS: en empleo.js (v68) ================= */
window.ECO_EMPLEO.correr("metodosEPH", { $, A, AE, CH, E, RGN, cell, chart, ds, esc, loadQ, nf, qLab, sg, stars, tile });

/* ================= MODELOS: cuenta corriente → simulacion.js (v63) ================= */
window.ECO_SIM.correr("cuentaCorriente", { A, E, $, nf, sg, PAL, chart, ds, tile, val, outs });

/* ================= FINANZAS ================= */
function boRun() {
  outs([["boC", 2], ["boY", 2], ["boT", 1], ["boS", 2]]);
  const o = { face: 100, cpn: val("boC"), ytm: val("boY"), years: val("boT"), freq: +$("boF").value }, b = E.bond(o), dy = val("boS");
  const exact = (E.bond0(o, o.ytm + dy) / b.P - 1) * 100, approx = (-b.mod * dy / 100 + 0.5 * b.conv * (dy / 100) ** 2) * 100;
  $("boTiles").innerHTML = [tile("Precio cada 100 de valor nominal", nf(b.P, 2), (b.P > 100 ? "Sobre la par" : b.P < 100 ? "Bajo la par" : "A la par") + (b.fraccionario ? ". El plazo no es un múltiplo del período: el primer pago llega en " + nf(b.primerPago, 2) + " años y el precio es precio sucio (incluye el cupón entero)" : ""), true), tile("Duration de Macaulay", nf(b.mac, 2) + " años", "Modificada " + nf(b.mod, 2)), tile("Convexidad", nf(b.conv, 2), ""), tile("Cambio de precio si la tasa sube " + nf(dy, 2) + " pp", sg(exact, 2) + "%", "Duration y convexidad: " + sg(approx, 2) + "%")].join("");
  chart("boCh", { type: "line", data: { labels: b.curve.map(z => nf(z.y, 1)), datasets: [ds("Precio", b.curve.map(z => z.p), 0), ds("Aproximación por duration", b.curve.map(z => b.P * (1 - b.mod * (z.y - o.ytm) / 100)), 1, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Tasa interna de retorno (%)" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "Precio" } } } } });
}
document.querySelectorAll("#finBo input").forEach(i => i.addEventListener("input", boRun)); $("boF").addEventListener("change", boRun);
function pfRun() {
  outs([["pfM1", 1], ["pfS1", 0], ["pfM2", 1], ["pfS2", 0], ["pfM3", 1], ["pfS3", 0], ["pfC12", 2], ["pfC13", 2], ["pfC23", 2], ["pfRf", 2]]);
  const mu = [val("pfM1"), val("pfM2"), val("pfM3")], sd = [val("pfS1"), val("pfS2"), val("pfS3")], c = [[1, val("pfC12"), val("pfC13")], [val("pfC12"), 1, val("pfC23")], [val("pfC13"), val("pfC23"), 1]], rf = val("pfRf");
  const det = c[0][0] * (c[1][1] * c[2][2] - c[1][2] * c[2][1]) - c[0][1] * (c[1][0] * c[2][2] - c[1][2] * c[2][0]) + c[0][2] * (c[1][0] * c[2][1] - c[1][1] * c[2][0]);
  if (det <= 0) { $("pfTiles").innerHTML = '<p class="msg warn">Esa combinación de correlaciones no es posible (la matriz no es definida positiva).</p>'; return; }
  const F = E.frontier(mu, sd, c, rf);
  if (!F.tan.existe) {  // v37: sin portafolio tangente (la tasa libre de riesgo rinde más que la cartera de mínima varianza)
    $("pfTiles").innerHTML = [tile("Portafolio tangente", "No existe", "La tasa libre de riesgo (" + nf(rf, 1) + "%) supera el retorno de la cartera de mínima varianza (" + nf(F.mv.m, 1) + "%)", true), tile("Mínima varianza", nf(F.mv.s, 1) + "%", "Retorno " + nf(F.mv.m, 1) + "%"), tile("Ratio de Sharpe", F.sharpeSup != null ? "Hasta " + nf(F.sharpeSup, 2) : "–", F.sharpeSup != null ? "Las carteras eficientes se acercan a ese valor a medida que suben su riesgo, sin alcanzarlo" : "")].join("") +
      `<p class="msg warn" style="grid-column:1/-1;margin:0">Sin cartera tangente no hay una combinación de activos riesgosos que sea la mejor para todos: la optimización no da una recomendación. Hay activos riesgosos que rinden más que la tasa libre de riesgo; cuánto riesgo conviene tomar depende de cada inversor.</p>`;
    const smax0 = Math.max(...sd) * 1.4;
    chart("pfC", { type: "scatter", data: { datasets: [ds("Frontera", F.pts.filter(p => p.s <= smax0).map(p => ({ x: p.s, y: p.m })), 0, { showLine: true, pointRadius: 0 }), ds("Tasa libre de riesgo", [{ x: 0, y: rf }], 3, { pointRadius: 7 }), ds("Activos", mu.map((m, i) => ({ x: sd[i], y: m })), 2, { pointRadius: 6 }), ds("Mínima varianza", [{ x: F.mv.s, y: F.mv.m }], 4, { pointRadius: 6 })] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, title: { display: true, text: "Volatilidad (%)" } }, y: { title: { display: true, text: "Retorno esperado (%)" } } } } });
    return;
  }
  $("pfTiles").innerHTML = (F.degenerada ? '<p class="msg warn" style="grid-column:1/-1;margin:0">Los tres activos tienen el mismo retorno esperado: la frontera se reduce a la cartera de mínima varianza, que también es la tangente.</p>' : "") + [tile("Portafolio tangente", F.tan.w.map(v => nf(v * 100, 0) + "%").join(" / "), "Pesos de los activos 1, 2 y 3", true), tile("Retorno y volatilidad", nf(F.tan.m, 1) + "% / " + nf(F.tan.s, 1) + "%", "Del portafolio tangente"), tile("Ratio de Sharpe", nf(F.tan.sharpe, 2), ""), tile("Mínima varianza", nf(F.mv.s, 1) + "%", "Retorno " + nf(F.mv.m, 1) + "%")].join("");
  const smax = Math.max(...sd) * 1.4;
  chart("pfC", { type: "scatter", data: { datasets: [ds("Frontera", F.pts.filter(p => p.s <= smax).map(p => ({ x: p.s, y: p.m })), 0, { showLine: true, pointRadius: 0 }), ds("Recta del mercado de capitales", [{ x: 0, y: rf }, { x: smax, y: rf + F.tan.sharpe * smax }], 3, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Activos", mu.map((m, i) => ({ x: sd[i], y: m })), 2, { pointRadius: 6 }), ds("Tangente", [{ x: F.tan.s, y: F.tan.m }], 1, { pointRadius: 7 }), ds("Mínima varianza", [{ x: F.mv.s, y: F.mv.m }], 4, { pointRadius: 6 })] }, options: { interaction: { mode: "nearest", intersect: true }, scales: { x: { min: 0, max: smax, title: { display: true, text: "Volatilidad (%)" } }, y: { title: { display: true, text: "Retorno esperado (%)" } } } } });
}
document.querySelectorAll("#finPf input").forEach(i => i.addEventListener("input", pfRun));
function ddRun() {
  outs([["ddPi", 2], ["ddR", 2], ["ddL", 2], ["ddR1", 2]]);
  const o = { pi: val("ddPi"), R: val("ddR"), L: val("ddL"), r1: val("ddR1") }, r = E.diamondDybvig(o), ins = $("ddIns").checked;
  $("ddTiles").innerHTML = [tile("Pago a quien espera, sin corrida", nf(r.good, 3), r.goodOK ? "Mayor que " + nf(o.r1, 2) + ": nadie paciente retira" : "Menor que lo prometido en t = 1", true), tile("Umbral de corrida", r.th != null ? nf(r.th * 100, 1) + "% retira" : "No hay", r.th != null ? (r.goodOK ? "A partir de ahí conviene retirar" : "Aun sin corrida, esperar paga menos que lo prometido") : "Esperar paga al menos lo prometido con cualquier proporción que retire"), tile("Depositantes que cobran si todos retiran", nf(r.served * 100, 0) + "%", "Servicio secuencial"), tile("Equilibrio de corrida", ins && r.run ? "Eliminado" : r.run ? "Existe" : "No existe", ins && r.run ? "Con seguro de depósitos" : r.run ? "Lo prometido supera el valor de liquidación" : "El banco puede pagar a todos en t = 1")].join("");
  chart("ddC", { type: "line", data: { labels: r.curve.map(z => nf(z.f * 100, 0)), datasets: [ds("Pago a quien espera hasta t = 2", r.curve.map(z => z.c2), 0), ds("Pago prometido en t = 1", r.curve.map(() => o.r1), 1, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "% de depositantes que retira en t = 1" }, ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "Pago por unidad depositada" } } } } });
  // v42 (auditoría M05): los dos equilibrios dependen de los pagos y del seguro efectivo
  $("ddMsg").innerHTML = `<p class="msg">${!r.goodOK ? "Con estos pagos, aun si solo retiran los impacientes, quien espera cobra menos que lo prometido en t = 1: a todos les conviene retirar y la corrida es el único equilibrio." : !r.run ? "Con estos pagos no hay corrida que se autocumpla: el valor de liquidación alcanza para pagar lo prometido a todos en t = 1, así que esperar paga al menos eso aunque muchos retiren." : "Hay dos equilibrios: si solo retiran los impacientes, a los pacientes les conviene esperar; si creen que muchos van a retirar, el banco liquida inversiones a pérdida y a todos les conviene retirar primero."} ${r.run && r.goodOK ? (ins ? "El seguro de depósitos garantiza el pago, así que los pacientes no tienen motivos para correr y el equilibrio malo desaparece, a costa de más riesgo moral." : "Activá el seguro de depósitos para ver cómo elimina la corrida.") : ""}</p>`;
}
document.querySelectorAll("#finDd input").forEach(i => i.addEventListener(i.type === "checkbox" ? "change" : "input", ddRun));
function stRun() {
  outs([["stA", 0], ["stLq", 0], ["stRw", 0], ["stK", 0], ["stDp", 0], ["stNp", 1], ["stLg", 0], ["stRn", 0]]);
  const r = E.bankStress({ A: val("stA"), liq: val("stLq"), rwaD: val("stRw"), cap: val("stK"), dep: val("stDp"), npl: val("stNp"), lgd: val("stLg"), run: val("stRn") });
  if (r.err) { $("stTiles").innerHTML = `<p class="msg warn" style="grid-column:1/-1;margin:0">${r.err}</p>`; return; }
  // v42 (auditoría M06): balance estilizado; se compara con las referencias de Basilea sin certificar cumplimiento regulatorio
  const ok = (v, m) => v >= m ? "Por encima de la referencia de " : "Por debajo de la referencia de ";
  $("stTiles").innerHTML = [tile("Pérdida por mora", nf(r.loss, 1), "Capital tras la pérdida " + nf(r.capAfter, 1), true), tile("Capital sobre activos ponderados", nf(r.cet1_0, 1) + "% → " + nf(r.cet1, 1) + "%", ok(r.cet1, 7) + "7% (4,5% + colchón de 2,5%)"), tile("Apalancamiento", nf(r.lev, 1) + "%", ok(r.lev, 3) + "3%"), tile("Liquidez ante el retiro", r.lcr == null ? "Sin salidas" : nf(r.lcr, 0) + "%", r.lcr == null ? "Con retiro cero no hay salidas que cubrir" : r.gap > 0 ? "Faltan " + nf(r.gap, 1) + " de liquidez" : "Los activos líquidos alcanzan")].join("");
  $("stMsg").innerHTML = `<p class="msg">Un banco puede ser solvente y quedarse sin liquidez, o tener liquidez y ser insolvente. La regulación microprudencial mira las dos cosas: capital sobre activos ponderados por riesgo y apalancamiento para la solvencia, y activos líquidos frente a salidas posibles para la liquidez. Si la corrida obliga a vender préstamos a descuento, el problema de liquidez se convierte en uno de solvencia, el canal del modelo de Diamond y Dybvig. Es un balance estilizado: las comparaciones con 7% y 3% son referencias de Basilea, no una verificación de cumplimiento de la regulación del BCRA.</p>`;
}
document.querySelectorAll("#finSt input").forEach(i => i.addEventListener("input", stRun));
let finCur = "bo";
const FINR = { bo: boRun, pf: pfRun, dd: ddRun, st: stRun }, FINB = { bo: "finBo", pf: "finPf", dd: "finDd", st: "finSt" };
sub("finSub", FINB, FINR, () => finCur, v => finCur = v);
A.MODS.finanzas = () => FINR[finCur]();
A.FINR = FINR; A.FINB = FINB;

A.route();
}
