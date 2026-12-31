// v13: tablero de coyuntura, coordinación de los módulos con los datos y modelos nuevos.
{
const A = window.APP, { E, SR, $, nf, sg, esc, PAL, chart, ds, tile, val } = A, S = SR.S, idx = SR.idx;
const outs = ids => ids.forEach(([i, d]) => { const o = $(i + "o"); if (o) o.textContent = nf(val(i), d); });
const last = k => { if (!S[k]) return null; const v = S[k].v; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
const prevObs = (k, L) => { const v = S[k].v; for (let i = L.i - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
const labT = (k, t) => S[k].f === "T" ? E.labQ(t) : E.lab(t);
const since = t0 => idx.map((t, k) => t >= E.mi(t0) ? k : -1).filter(k => k >= 0);
const hoy = new Date(), NOW = hoy.getFullYear() * 12 + hoy.getMonth();
const XL = { x: { ticks: { maxTicksLimit: 8 } } };

/* ================= OBSERVATORIO: tablero de coyuntura, en panorama.js (v66) ================= */
const { coyRun } = window.ECO_PANORAMA.correr("resumen", { $, A, E, NOW, PAL, S, SR, XL, chart, ds, esc, hoy, idx, labT, last, nf, prevObs, sg, since, tile });

/* ================= MODELOS: Stackelberg… economía dependiente → simulacion.js (v63) ================= */
window.ECO_SIM.correr("modelosMacro", { A, E, $, S, idx, nf, sg, chart, ds, tile, val, outs });
A.coyRun = coyRun;
}
