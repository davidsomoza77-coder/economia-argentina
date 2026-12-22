/* v32 · etapa 4: malla única extensible y series de la plataforma con su historia empalmada. */
"use strict";
const assert = require("node:assert/strict");
globalThis.ECO = { BANDA: { sup: [], inf: [] }, PIB_EST: [] };
const M = require("../malla.js");
let ok = 0; const T = (n, c) => { assert.ok(c, n); ok++; console.log("  ok    " + n); };
const mi = s => +s.slice(0, 4) * 12 + (+s.slice(5, 7)) - 1;
const fecha = t => `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}-01`;
const T0 = mi("2017-01"), n = 24, idx = Array.from({ length: n }, (_, k) => T0 + k);
const nuevo = () => {
  const SR = { idx: idx.slice(), S: {
    ipc: { n: "IPC", f: "M", v: idx.map((t, k) => 100 * 1.02 ** k) },
    infm: { n: "Inflación", f: "M", v: idx.map((t, k) => k ? 2 : null) },
    des: { n: "Desocupación", f: "T", v: idx.map(t => t % 3 === 2 ? 9 : null) } } };
  globalThis.ECO.BANDA.sup = Array(n).fill(1); globalThis.ECO.PIB_EST = Array(n).fill(false);
  return SR;
};
// 1. extender
let SR = nuevo(); const antes = JSON.stringify(SR.S.ipc.v);
const pad = M.extender(SR, mi("2015-01"));
T("la malla se extiende hacia atrás 24 meses y empieza en ene-2015", pad === 24 && SR.idx[0] === mi("2015-01") && SR.idx.length === 48);
T("cada serie recibe nulos al principio y ningún dato cambia de mes", SR.S.ipc.v.length === 48 && SR.S.ipc.v.slice(0, 24).every(v => v === null) && JSON.stringify(SR.S.ipc.v.slice(24)) === antes && SR.S.ipc.v[SR.idx.indexOf(mi("2017-01"))] === 100);
T("las trimestrales siguen en su mes de cierre", SR.idx.every((t, i) => SR.S.des.v[i] === null || t % 3 === 2));
T("la banda cambiaria y las marcas de PIB estimado se corren igual", globalThis.ECO.BANDA.sup.length === 48 && globalThis.ECO.BANDA.sup[0] === null && globalThis.ECO.PIB_EST.length === 48);
T("extender a un mes posterior al inicio no hace nada", M.extender(SR, mi("2016-01")) === 0 && SR.idx.length === 48);
// 2. completarHistoria: la empalmada reproduce la publicada desde 2017 y trae 2010-2016
SR = nuevo();
const emp = { meta: { id: "empalme:ipc_largo", titulo: "IPC largo", frecuencia: "R/P1M" }, observaciones: [] };
for (let t = mi("2010-01"); t <= T0 + n - 1; t++) emp.observaciones.push([fecha(t), 100 * 1.02 ** (t - T0)]);
const r = M.completarHistoria(SR, "ipc", emp);
const i10 = SR.idx.indexOf(mi("2010-01"));
T("la serie de la plataforma queda una sola, con historia desde ene-2010", r.agregados === 84 && SR.idx[0] === mi("2010-01") && Math.abs(SR.S.ipc.v[i10] - 100 * 1.02 ** -84) < 1e-9);
T("los datos publicados no cambian y la serie lleva una nota breve de la historia", SR.S.ipc.v[SR.idx.indexOf(T0)] === 100 && /fuentes anteriores empalmadas \(IPC largo/.test(SR.S.ipc.hist.nota));
T("las demás series quedan con nulos antes de 2017", SR.S.infm.v.slice(0, 84).every(v => v === null));
// 3. controles
SR = nuevo();
const mala = { meta: { id: "x", frecuencia: "R/P1M" }, observaciones: emp.observaciones.map(([d, v]) => [d, v * 1.05]) };
assert.throws(() => M.completarHistoria(SR, "ipc", mala), /no coincide/); ok++; console.log("  ok    una empalmada que no reproduce la publicada se rechaza y la malla no cambia");
T("…y la malla queda intacta", SR.idx.length === 24 && !SR.S.ipc.hist);
assert.throws(() => M.completarHistoria(SR, "ipc", { meta: { id: "x", frecuencia: "R/P3M" }, observaciones: [] }), /otra frecuencia/); ok++; console.log("  ok    una empalmada de otra frecuencia se rechaza");
const tri = { meta: { id: "empalme:des", titulo: "Desocupación larga", frecuencia: "R/P3M" }, observaciones: [] };
for (let t = mi("2014-01"); t <= T0 + n - 1; t += 3) tri.observaciones.push([fecha(t), 9]);
const rt = M.completarHistoria(SR, "des", tri);
T("trimestral: la historia entra en los meses de cierre", rt.agregados === 12 && SR.idx[0] === mi("2014-01") && SR.idx.every((t, i) => SR.S.des.v[i] === null || t % 3 === 2) && SR.S.des.v[SR.idx.indexOf(mi("2014-03"))] === 9);
console.log(`${ok} pasaron, 0 fallaron`);
