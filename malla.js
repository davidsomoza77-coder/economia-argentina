/* v32 · etapa 4: una sola malla para todo el análisis.
   La malla mensual de buildSeries arranca en enero de 2017. Cuando el análisis necesita una serie con historia anterior
   (una serie empalmada, una del catálogo ampliado o una conversión), la malla se extiende hacia atrás en el lugar:
   se agregan los meses que faltan al principio de SR.idx y la misma cantidad de nulos al principio de cada serie.
   Ningún dato existente cambia de valor ni de mes; los índices numéricos sí se corren, por eso todo el código de la
   página busca los meses por valor (SR.idx.indexOf) y no guarda posiciones entre una vista y otra.
   completarHistoria agrega a una serie de la plataforma los valores de su serie empalmada en los meses anteriores a su
   primer dato publicado, solo si en la superposición coinciden (diferencia media menor al 1%). Nunca pisa un dato. */
(function (root) {
  "use strict";
  const mesDe = d => { const a = /^(\d{4})-(\d{2})-01$/.exec(d); return a ? +a[1] * 12 + (+a[2]) - 1 : null; };
  function extender(SR, t0) {
    if (!SR || !Array.isArray(SR.idx) || !SR.idx.length || !Number.isInteger(t0) || t0 >= SR.idx[0]) return 0;
    const n = SR.idx.length, pad = SR.idx[0] - t0;
    if (pad > 12 * 200) throw Error("Extensión de la malla fuera de rango");
    SR.idx.unshift(...Array.from({ length: pad }, (_, k) => t0 + k));
    for (const s of Object.values(SR.S)) if (s && Array.isArray(s.v) && s.v.length === n) s.v.unshift(...Array(pad).fill(null));
    // otros vectores alineados a la malla (banda cambiaria, marcas de PIB estimado)
    const E = root.ECO || {};
    for (const x of [E.BANDA && E.BANDA.sup, E.BANDA && E.BANDA.inf, E.PIB_EST]) if (Array.isArray(x) && x.length === n) x.unshift(...Array(pad).fill(null));
    if (typeof root.dispatchEvent === "function" && typeof root.CustomEvent === "function") root.dispatchEvent(new root.CustomEvent("eco:malla", { detail: { pad, desde: t0 } }));
    return pad;
  }
  // observaciones [["AAAA-MM-01", valor]] de frecuencia M o T, en la convención de la malla (el trimestre vive en su mes de cierre)
  function aMalla(obs, f) {
    const m = new Map();
    for (const [d, v] of obs) { let t = mesDe(d); if (t == null) throw Error("Fecha no alineada: " + d); if (f === "T") { if (t % 3 !== 0) throw Error("Trimestre fuera de calendario"); t += 2; } if (v != null && Number.isFinite(v)) m.set(t, v); }
    return m;
  }
  function completarHistoria(SR, k, serie, op = {}) {
    const s = SR.S[k]; if (!s) throw Error("No existe la serie " + k);
    const f = s.f === "T" ? "T" : "M", fq = String(serie.meta.frecuencia || "");
    if ((f === "M" && fq !== "R/P1M") || (f === "T" && fq !== "R/P3M")) throw Error("La serie empalmada tiene otra frecuencia");
    const m = aMalla(serie.observaciones, f);
    const primero = s.v.findIndex(v => v != null); if (primero < 0) throw Error("La serie no tiene datos publicados");
    const t1 = SR.idx[primero], antes = [...m.keys()].filter(t => t < t1).sort((a, b) => a - b);
    if (!antes.length) return { agregados: 0, desde: t1 };
    // control de coincidencia en la superposición: la serie empalmada debe reproducir la publicada
    const comunes = SR.idx.map((t, i) => [t, i]).filter(([t, i]) => s.v[i] != null && m.has(t)).slice(0, 24);
    if (comunes.length < (f === "T" ? 2 : 6)) throw Error("Superposición insuficiente para controlar el empalme");
    const dif = comunes.reduce((a, [t, i]) => a + Math.abs(m.get(t) / s.v[i] - 1), 0) / comunes.length;
    const tol = op.tolerancia ?? 0.01;
    if (!(dif <= tol)) throw Error("La serie empalmada no coincide con la publicada en la superposición (" + (100 * dif).toFixed(2) + "%)");
    extender(SR, antes[0] - (f === "T" ? 2 : 0));
    let n = 0;
    for (const t of antes) { const i = SR.idx.indexOf(t); if (i >= 0 && s.v[i] == null) { s.v[i] = m.get(t); n++; } }
    s.hist = { id: serie.meta.id, desde: antes[0], hasta: t1 - (f === "T" ? 3 : 1), agregados: n, diferencia: dif,
      nota: "Antes de " + etiqueta(t1, f) + " la serie sigue con fuentes anteriores empalmadas (" + (serie.meta.titulo || serie.meta.id) + "; ver tramos en su ficha)." };
    return { agregados: n, desde: antes[0], diferencia: dif };
  }
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const etiqueta = (t, f) => f === "T" ? (Math.floor((t % 12) / 3) + 1) + "T" + Math.floor(t / 12) : MES[t % 12] + "-" + String(Math.floor(t / 12)).slice(-2);
  const api = { extender, completarHistoria, aMalla, mesDe };
  if (typeof module === "object" && module.exports) module.exports = api; else root.ECO_MALLA = api;
})(typeof window !== "undefined" ? window : globalThis);
