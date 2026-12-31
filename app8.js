// Desde la v64 las fórmulas propias y el Explorador de series están en datos.js, y desde la v69 el conversor de tasas en
// mercados.js. Queda la llamada a cada uno, en el mismo lugar de la carga.
{
const A = window.APP, { E, SR, $, nf, sg, esc, PAL, chart, ds, tile } = A, S = SR.S, idx = SR.idx;
/* ================= Fórmulas propias y Explorador de series: en datos.js (v64) ================= */
window.ECO_DATOS.correr("explorador", { A, E, SR, $, nf, sg, esc, PAL, chart, ds, tile, S, idx });

/* ================= Conversor de tasas: en mercados.js (v69) ================= */
window.ECO_MERCADOS.correr("conversor", { $, A, E, S, chart, ds, esc, idx, nf, sg, tile });
if (A.route) A.route();
}
