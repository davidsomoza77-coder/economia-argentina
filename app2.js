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

/* ================= FINANZAS: en mercados.js (v69); las teóricas, en simulacion.js ================= */
const { boRun } = window.ECO_MERCADOS.correr("bonos", { $, E, chart, ds, nf, outs, sg, tile, val });
const { pfRun, ddRun, stRun } = window.ECO_SIM.correr("finanzasTeoricas", { $, E, chart, ds, nf, outs, tile, val });
window.ECO_MERCADOS.correr("menu", { A, sub, boRun, pfRun, ddRun, stRun });

A.route();
}
