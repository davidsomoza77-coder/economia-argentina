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

/* ================= MICRODATOS: POBREZA E INGRESOS, en empleo.js (v68) ================= */
window.ECO_EMPLEO.correr("pobreza", { $, A, AGN, E, PAL, RGN, chart, ds, esc, nf, outs, pesos, qLab, qNext, sg, tile, val });

/* ================= ECONOMETRÍA: NOWCAST CONTRA EL REM, en analisis.js (v65) ================= */
window.ECO_ANALISIS.correr("nowcast", { $, A, E, SR, chart, ds, esc, lastK, nf, sg, tile });

/* ================= FINANZAS: CURVA DE TASAS Y FUTUROS, en mercados.js (v69) ================= */
window.ECO_MERCADOS.correr("curva", { $, A, E, chart, ds, esc, nf, sg, tile });

/* Ejercicios guiados nuevos: en analisis.js (v69) */
window.ECO_ANALISIS.correr("ejerciciosGuiados", { $, A });

A.route();
}
