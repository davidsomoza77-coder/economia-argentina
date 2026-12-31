{
const A = window.APP, { E, SR, $, nf, sg, esc, stars, PAL, chart, ds, tile, CH, loadQ, qLab, MQ, AE, RGN, EPQ, realQ, val, AGN, MON } = A;
const qOpts = MQ.slice().reverse().map(k => `<option value="${k}">${qLab(k)}</option>`).join("");
["mlQ", "hkQ", "dcQ", "rdQ", "exQ"].forEach(id => $(id).innerHTML = qOpts);
const outs = ids => ids.forEach(([i, d]) => { const o = $(i + "o"); if (o) o.textContent = nf(val(i), d); });
const hist = (vals, lo, hi, nb) => { const w = (hi - lo) / nb, b = Array(nb).fill(0); vals.forEach(v => { if (v >= lo && v < hi) b[Math.floor((v - lo) / w)]++; }); return { b, labs: b.map((_, i) => nf(lo + (i + 0.5) * w, 1)) }; };
const cell = (b, se, p) => `${nf(b, 3)}${stars(p)}<br><span class="mute small">(${nf(se, 3)})</span>`;
const yrs = (i) => AE[i];
const sub = (navId, boxes, runners, getCur, setCur) => $(navId).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; setCur(b.dataset.v); $(navId).querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); for (const k in boxes) $(boxes[k]).hidden = k !== getCur(); runners[getCur()](); });

/* ================= OBSERVATORIO: carry trade y deuda ================= */
$("caFrom").innerHTML = $("caTo").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join("");
$("caFrom").value = MON.includes(E.mi("2017-01")) ? E.mi("2017-01") : MON[0];  // v33: la lista empieza en feb 2017 (el carry necesita el mes anterior); antes quedaba vacío
// v49: esta asignación había quedado adentro del comentario de arriba y nunca corría, así que «hasta» quedaba en feb 2017 y el
// carry mostraba «Pocos meses con datos» sin gráficos. Ahora arranca en el último mes con datos (o en el último de la lista).
$("caTo").value = String(Math.max(E.mi("2026-09"), E.finDatos(SR, [$("caFx").value || "tc", "infm"])));
if (!$("caTo").value) $("caTo").value = String(MON[MON.length - 1]);
function carRun() {
  outs([["caRs", 2]]);
  const fx = $("caFx").value, lv = SR.S[fx].v, dep = lv.map((v, k) => k && v != null && lv[k - 1] != null ? (v / lv[k - 1] - 1) * 100 : null);
  const f = +$("caFrom").value, t = +$("caTo").value, ks = SR.idx.map((x, k) => x >= f && x <= t ? k : -1).filter(k => k >= 0);
  const rate = ks.map(k => SR.S.badlar.v[k]), dd = ks.map(k => dep[k]), c = E.carry(rate, dd, val("caRs")), ok = c.map((z, i) => z ? i : -1).filter(i => i >= 0);
  if (ok.length < 6) { $("caTiles").innerHTML = '<p class="msg warn">Pocos meses con datos en ese período.</p>'; return; }
  let idx = 100; const cum = c.map(z => { if (z) idx *= 1 + z.ret / 100; return z ? idx : null; });
  const rets = ok.map(i => c[i].ret), n = rets.length, ann = (Math.pow(idx / 100, 12 / n) - 1) * 100, worst = Math.min(...rets), pos = rets.filter(v => v > 0).length / n;
  const labs = ks.slice(0, -1).map(k => E.lab(SR.idx[k + 1]));
  $("caTiles").innerHTML = [tile("Carry teórico bruto acumulado, en dólares", sg(idx - 100, 1) + "%", n + " meses, antes de impuestos y costos", true), tile("Rendimiento anualizado", sg(ann, 1) + "%", "Contra " + nf(val("caRs"), 2) + "% de referencia en dólares"), tile("Meses con ganancia en dólares", nf(pos * 100, 0) + "%", ""), tile("Peor mes", sg(worst, 1) + "%", labs[ok[rets.indexOf(worst)]] || "")].join("");
  chart("caC1", { type: "bar", data: { labels: labs, datasets: [{ label: "Carry teórico bruto en dólares", data: c.map(z => z ? z.ret : null), backgroundColor: c.map(z => z && z.ret < 0 ? PAL[3] : PAL[0]) }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "% mensual" } } } } });
  chart("caC2", { type: "line", data: { labels: labs, datasets: [ds("Pesos a BADLAR, en dólares", cum, 0), ds("Referencia en dólares", labs.map((_, i) => 100 * Math.pow(1 + val("caRs") / 100, (i + 1) / 12)), 3, { borderDash: [5, 4] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "índice, inicio = 100" } } } } });
  const usK = k => SR.S.usinf && SR.S.usinf.v[k] != null ? SR.S.usinf.v[k] : 3, tcy = SR.S.tc.v.map((v, k) => k > 11 && v && SR.S.tc.v[k - 12] ? (v / SR.S.tc.v[k - 12] - 1) * 100 : null);
  const L3 = ks.map(k => E.lab(SR.idx[k])), nom = ks.map(k => tcy[k]), dif = ks.map(k => SR.S.infa.v[k] == null ? null : ((1 + SR.S.infa.v[k] / 100) / (1 + usK(k) / 100) - 1) * 100), real = ks.map((k, i) => nom[i] == null || dif[i] == null ? null : ((1 + nom[i] / 100) / (1 + dif[i] / 100) - 1) * 100);
  chart("caC3", { type: "line", data: { labels: L3, datasets: [ds("Tipo de cambio real", real, 0), ds("Depreciación nominal", nom, 3, { borderDash: [5, 4] }), ds("Diferencial de inflación", dif, 1, { borderDash: [2, 3] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "% interanual" } } } } });
  $("caMsg").innerHTML = `<p class="msg">Si la paridad descubierta de tasas se cumpliera, el rendimiento en dólares de quedarse en pesos sería en promedio igual a la tasa en dólares. Los períodos largos de ganancia son la "bicicleta financiera" y suelen terminar con un salto del tipo de cambio que se lleva buena parte de lo acumulado. La tasa en pesos usa la BADLAR de depósitos a 30 días y no descuenta impuestos ni costos. El tipo de cambio real usa la inflación interanual efectiva de Estados Unidos (IPC del BLS); antes de diciembre de 2017 se supone 3% anual.</p>`;
}
["caFx", "caFrom", "caTo"].forEach(id => $(id).addEventListener("change", carRun)); $("caRs").addEventListener("input", carRun);
function debtRun() {
  outs([["dbD", 1], ["dbS", 2], ["dbR", 2], ["dbRs", 2], ["dbG", 2], ["dbPb", 2], ["dbE", 1], ["dbF", 1], ["dbSg", 2], ["dbSr", 2], ["dbSe", 0], ["dbSp", 1]]);
  const o = { d0: val("dbD"), s: val("dbS"), r: val("dbR"), rstar: val("dbRs"), g: val("dbG"), pb: val("dbPb"), dep: val("dbE"), sfa: val("dbF"), H: 10, sd: { g: val("dbSg"), r: val("dbSr"), dep: val("dbSe"), pb: val("dbSp") }, reps: 2000 };
  const r = E.debt(o), L = r.base.map((_, t) => String(2026 + t));
  $("dbTiles").innerHTML = [tile("Deuda en 2036, escenario base", nf(r.base[10], 1) + "%", "Desde " + nf(o.d0, 1) + "% del PIB", true), tile("Superávit primario que estabiliza la deuda", nf(r.pbStar, 2) + "% del PIB", "Con un resultado primario de " + nf(o.pb, 2) + "%"), tile("Tasa efectiva contra crecimiento", nf(r.reff, 2) + "% / " + nf(o.g, 2) + "%", "r − g = " + sg(r.reff - o.g, 2) + " pp"), tile("Probabilidad de terminar más endeudado", nf(r.pAbove(o.d0) * 100, 0) + "%", "Deuda en 2036 mayor que la actual")].join("");
  const band = (lo, hi, a) => [ds("lo", lo, 0, { borderWidth: 0, pointRadius: 0 }), ds("hi", hi, 0, { borderWidth: 0, pointRadius: 0, fill: "-1", backgroundColor: `rgba(45,121,192,${a})` })];
  chart("dbC", { type: "line", data: { labels: L, datasets: [...band(r.p05, r.p95, 0.12), ...band(r.p10, r.p90, 0.18), ...band(r.p25, r.p75, 0.26), ds("Escenario base", r.base, 1, { borderWidth: 3 })] }, options: { plugins: { legend: { labels: { filter: i => i.text === "Escenario base" } } }, scales: { x: { title: { display: true, text: "Año" } }, y: { title: { display: true, text: "% del PIB" } } } } });
  $("dbMsg").innerHTML = `<p class="msg">La deuda baja cuando el resultado primario supera al estabilizador. Con ${nf(o.s * 100, 0)}% en moneda extranjera, una depreciación real aumenta la deuda medida en pesos: es el canal que explica los saltos de 2018 y 2019. El abanico solo refleja los shocks supuestos y no incluye reestructuraciones ni cambios de régimen.</p>`;
}
document.querySelectorAll("#obsDeu input").forEach(i => i.addEventListener("input", debtRun));
function expRun2() {
  const H = +$("exH").value, S = SR.S, idx = SR.idx;
  const ks = idx.map((_, k) => k).filter(k => idx[k] >= E.mi("2017-01"));
  const L = ks.map(k => E.lab(idx[k]));
  let expv, real, err, tit, sub;
  if (H === 12) { expv = ks.map(k => S.rem12.v[k]); real = ks.map(k => S.infa.v[k + 12] ?? null); err = ks.map(k => S.rem12err.v[k]); tit = "Inflación esperada para los próximos 12 meses y la que efectivamente ocurrió"; sub = "Cada punto se ubica en el mes de la encuesta. La línea efectiva es la inflación interanual 12 meses después, por eso termina antes."; }
  else { expv = ks.map(k => S.reme.v[k]); real = ks.map(k => S.infm.v[k]); err = ks.map(k => S.remerr.v[k]); tit = "Inflación esperada para cada mes y la efectiva"; sub = "La esperada es la que el REM del mes anterior proyectaba para ese mes."; }
  $("exT1").textContent = tit; $("exS1").textContent = sub;
  const dsets = [ds("Esperada (REM)", expv, 0, { tension: 0.2 }), ds("Efectiva", real, 1, { tension: 0.2 })];
  chart("exC1", { type: "line", data: { labels: L, datasets: dsets }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: H === 12 ? "% en 12 meses" : "% mensual" } } } } });
  chart("exC2", { type: "bar", data: { labels: L, datasets: [{ label: "Error", data: err, backgroundColor: err.map(v => v > 0 ? PAL[1] : PAL[0]) }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "puntos porcentuales" } } } } });
  const stat = (a, b) => { const e = ks.map((k, i) => idx[k] >= E.mi(a) && idx[k] <= E.mi(b) ? err[i] : null).filter(v => v != null); if (!e.length) return null; return { n: e.length, me: e.reduce((x, y) => x + y, 0) / e.length, mae: e.reduce((x, y) => x + Math.abs(y), 0) / e.length, sh: e.filter(v => v > 0).length / e.length }; };
  const P = [["2017 a 2019", "2017-01", "2019-12"], ["2020 a 2023", "2020-01", "2023-12"], ["2024 en adelante", "2024-01", null], ["Todo el período", "2017-01", null]].map(([n, a, b]) => [n, a, b || ((t => Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"))(SR.idx[SR.idx.length - 1]))]);
  $("exTab2").tBodies[0].innerHTML = P.map(([n, a, b]) => { const z = stat(a, b); return z ? `<tr><td>${n}</td><td>${z.n}</td><td>${sg(z.me, 2)}</td><td>${nf(z.mae, 2)}</td><td>${nf(z.sh * 100, 0)}%</td></tr>` : ""; }).join("");
  const all = stat("2017-01", "2026-12"), rec = stat(H === 12 ? "2024-01" : "2025-11", "2026-12");
  const kE = lastOf(H === 12 ? "rem12" : "remm1");
  $("exTiles2").innerHTML = [tile(H === 12 ? "Último REM a 12 meses" : "Último REM para el mes siguiente", nf(S[H === 12 ? "rem12" : "remm1"].v[kE], 1) + "%", "Encuesta de " + E.lab(idx[kE]), true), tile("Error medio", sg(all.me, 2) + " pp", all.n + " meses desde 2017"), tile("Meses con inflación mayor a la esperada", nf(all.sh * 100, 0) + "%", "La inflación superó lo esperado"), tile("Últimos 12 meses", sg(rec.me, 2) + " pp", "Error medio desde " + E.lab(E.mi("2025-11")))].join("");
  $("exMsg2").innerHTML = `<p class="msg">${H === 12 ? "A 12 meses, el REM subestimó la inflación de forma sistemática en los episodios de aceleración (2018, 2019, 2022 y 2023) y la sobreestimó durante la desinflación de 2024, porque las expectativas se mueven más lento que la inflación." : "Un error medio distinto de cero indica sesgo: si las expectativas fueran racionales, las sorpresas deberían promediar cero y no ser predecibles. Probalo en Econometría con la especificación \"Sorpresas inflacionarias y tipo de cambio\"."} Hasta diciembre de 2025 los datos son la serie oficial publicada en datos.gob.ar; los meses de 2026 se tomaron de los informes mensuales del REM, porque esa serie todavía no está actualizada. La mediana a 24 meses y la de inflación núcleo llegan hasta diciembre de 2025.</p>`;
}
$("exH").addEventListener("change", expRun2);
let obsCur = "coy";
const OBR = { ser: () => { A.obsTiles(); A.obsDraw(); }, car: carRun, deu: debtRun, exp: expRun2 }, OBB = { ser: "obsSer", car: "obsCar", deu: "obsDeu", exp: "obsExp" };
sub("obsSub", OBB, OBR, () => obsCur, v => obsCur = v);
A.MODS.observatorio = () => { if (OBR[obsCur]) OBR[obsCur](); };  // al cargar con #observatorio, las vistas de módulos posteriores todavía no se registraron
A.OBR = OBR; A.OBB = OBB;

/* ================= ECONOMETRÍA ================= */
/* ================= ECONOMETRÍA: en analisis.js (v65) ================= */
const { lastOf } = window.ECO_ANALISIS.correr("metodos", { $, A, AE, E, EPQ, MON, PAL, SR, cell, chart, ds, esc, hist, loadQ, nf, outs, realQ, sg, stars, tile, val });

/* ================= MICRODATOS ================= */
const RGS = [43, 40, 41, 42, 44];
function mlRun() { E.invalidarComun?.("mdMl"); loadQ($("mlQ").value, mlCalc, "mlLoad"); }
function mlCalc(Q) {
  const xs = [...$("mlX").querySelectorAll("input:checked")].map(i => i.value);
  const names = ["Constante"]; if (xs.includes("edu")) names.push("Años de educación"); if (xs.includes("edad")) names.push("Edad", "Edad² / 100"); if (xs.includes("mujer")) names.push("Mujer"); if (xs.includes("k5")) names.push("Hijos menores de 6"); if (xs.includes("reg")) RGS.forEach(r => names.push("Región " + RGN[r]));
  const row = i => { const r = [1]; if (xs.includes("edu")) r.push(AE[Q.ne[i]]); if (xs.includes("edad")) r.push(Q.ed[i], Q.ed[i] ** 2 / 100); if (xs.includes("mujer")) r.push(Q.sx[i] === 2 ? 1 : 0); if (xs.includes("k5")) r.push(Q.k5[i]); if (xs.includes("reg")) RGS.forEach(g => r.push(Q.rg[i] === g ? 1 : 0)); return r; };
  const X = [], y = [], w = [];
  for (let i = 0; i < Q.ed.length; i++) { if (Q.ed[i] < 25 || Q.ed[i] > 64 || AE[Q.ne[i]] == null || Q.es[i] < 1 || Q.es[i] > 3) continue; const s = Q.es[i] === 3 ? 0 : Q.es[i] === 2 ? 1 : (Q.co[i] === 3 && Q.fo[i] === 1 ? 2 : 3); X.push(row(i)); y.push(s); w.push(Q.w[i]); }
  A.ctxEPH("ml", { trimestre: $("mlQ").value, unidad: "personas", universo: "personas de 25 a 64 años de los 31 aglomerados urbanos", filtros: ["25 a 64 años", "nivel educativo informado", "condición de actividad informada"],
    n_original: Q.ed.length, n_filtrado: y.length, n_efectivo: y.length, ponderador: "PONDERA", poblacion: w.reduce((a, b) => a + b, 0), exclusiones: [] });
  const r = E.mlogit(y, X, w, 4);
  if (!r) { $("mlTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "revisá la muestra") + '</p>'; return; }
  const CAT = ["Inactivo", "Desocupado", "Asalariado formal", "Informal o independiente"];
  E.capturarComun?.('mdMl',{metodo:'Logit multinomial',nombre:'Estados laborales',especificacion:{trimestre:$("mlQ").value,x:xs,base:CAT[0],ponderador:'PONDERA'},muestra:E.muestraTrimestreComun($("mlQ").value,y.length),bloques:[...CAT.slice(1).map((c,j)=>E.bloqueComun(c,{b:r.b.slice(j*r.k,(j+1)*r.k),se:r.se.slice(j*r.k,(j+1)*r.k),p:r.p.slice(j*r.k,(j+1)*r.k)},names,y.length)),...CAT.map((c,j)=>E.bloqueComun('Efectos marginales · '+c,{b:r.ame[j]},names,y.length))],insumos:[y,X,w],diagnosticos:{r2:r.r2,convergio:r.conv},avisos:['EPH: inferencia exploratoria; efectos marginales en proporciones, no pp.',...(r.warn||[])]});
  $("mlTiles").innerHTML = [tile("Observaciones", nf(y.length, 0), "Personas de 25 a 64 años", true)].concat(CAT.map((c, j) => tile(c, nf(r.shares[j] * 100, 1) + "%", "Proporción ponderada")), [tile("Pseudo R² de McFadden", nf(r.r2, 3), "")]).join("");
  if (r.warn && r.warn.length) $("mlTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + r.warn.map(esc).join(" ") + '</p>');
  $("mlTab").tBodies[0].innerHTML = names.slice(1).map((n, a) => `<tr><td>${esc(n)}</td>${[0, 1, 2, 3].map(j => `<td>${sg(r.ame[j][a + 1] * 100, 2)}</td>`).join("")}</tr>`).join("");
  const mean = names.map((_, j) => X.reduce((s, row, i) => s + row[j] * w[i], 0) / w.reduce((s, v) => s + v, 0)), ie = names.indexOf("Años de educación");
  if (ie > 0) { const E0 = Array.from({ length: 18 }, (_, k) => k); const P = E0.map(e => { const x = mean.slice(); x[ie] = e; return r.probs(x); });
    chart("mlC", { type: "line", data: { labels: E0, datasets: CAT.map((c, j) => ds(c, P.map(p => p[j] * 100), [3, 1, 0, 2][j])) }, options: { scales: { x: { title: { display: true, text: "Años de educación" } }, y: { title: { display: true, text: "Probabilidad (%)" } } } } }); }
}
$("mlQ").addEventListener("change", mlRun); $("mlX").addEventListener("change", mlRun);

function hkRun() { E.invalidarComun?.("mdHk"); loadQ($("hkQ").value, hkCalc, "hkLoad"); }
function hkCalc(Q) {
  const Z = [], sel = [], wz = [], idx = [], yv = [], Xv = [];
  for (let i = 0; i < Q.ed.length; i++) { if (Q.sx[i] !== 2 || Q.ed[i] < 25 || Q.ed[i] > 60 || AE[Q.ne[i]] == null) continue; const ex = Math.max(0, Q.ed[i] - AE[Q.ne[i]] - 6), s = Q.es[i] === 1 && Q.y[i] > 0 && Q.h[i] > 0 && Q.wi[i] > 0 ? 1 : 0;
    Z.push([1, AE[Q.ne[i]], ex, ex * ex / 100, Q.k5[i], Q.k14[i], Q.pa[i] === 2 ? 1 : 0]); sel.push(s); wz.push(Q.w[i]); if (s) { idx.push(Z.length - 1); yv.push(Math.log(Q.y[i] / (Q.h[i] * 4.3))); Xv.push([1, AE[Q.ne[i]], ex, ex * ex / 100]); } }
  A.ctxEPH("hk", { trimestre: $("hkQ").value, unidad: "personas", universo: "Heckman: mujeres de 25 a 60 años; Tobit: personas de 18 a 64 años (31 aglomerados urbanos)", filtros: ["Heckman: mujeres de 25 a 60 años", "nivel educativo informado"],
    n_original: Q.ed.length, n_filtrado: Z.length, n_efectivo: Z.length, n_detalle: "ecuación de selección " + Z.length + "; ecuación de salarios " + idx.length + " ocupadas con ingreso y horas",
    ponderador: "PONDERA", poblacion: wz.reduce((a, b) => a + b, 0), exclusiones: [Z.length - idx.length + " sin ingreso u horas: entran solo a la ecuación de selección"] });
  const h = E.heckman(sel, Z, wz, yv, Xv, idx);
  if (!h || !h.ols) { $("hkTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "revisá la muestra") + '</p>'; return; }
  const ZN = ["Constante", "Años de educación", "Experiencia", "Experiencia² / 100", "Hijos menores de 6", "Hijos menores de 14", "Es cónyuge"], p = h.probit, o = h.ols, n0 = h.naive;
  $("hkTab").tBodies[0].innerHTML = ZN.map((n, j) => `<tr><td>${n}</td><td>${cell(p.b[j], p.se[j], p.p[j])}</td><td>${j < 4 ? cell(n0.b[j], n0.se[j], n0.p[j]) : ""}</td><td>${j < 4 ? cell(o.b[j], o.se[j], o.p[j]) : ""}</td></tr>`).join("") + `<tr><td>Razón inversa de Mills (λ)</td><td></td><td></td><td>${cell(o.b[4], o.se[4], o.p[4])}</td></tr>`;
  $("hkTiles").innerHTML = [tile("Participación con ingreso declarado", nf(p.ybar * 100, 1) + "%", "Mujeres de 25 a 60 años", true), tile("Retorno a la educación", nf(n0.b[1] * 100, 2) + "% → " + nf(o.b[1] * 100, 2) + "%", "Sin corregir → corregido"), tile("Coeficiente de λ", nf(o.b[4], 3), o.p[4] < 0.05 ? "Hay selección significativa" : "No se detecta selección (p = " + nf(o.p[4], 2) + ")")].join("");
  const Xt = [], yt = [], wt = [];
  for (let i = 0; i < Q.ed.length; i++) { if (Q.ed[i] < 18 || Q.ed[i] > 64 || AE[Q.ne[i]] == null || (Q.es[i] === 1 && Q.h[i] <= 0)) continue; Xt.push([1, AE[Q.ne[i]], Q.sx[i] === 2 ? 1 : 0, Q.k5[i], Q.ed[i], Q.ed[i] ** 2 / 100]); yt.push(Q.es[i] === 1 ? Math.min(Q.h[i], 98) : 0); wt.push(Q.w[i]); }
  const tb = E.tobit(yt, Xt, wt), ol = E.ols(yt, Xt, { w: wt, se: "hc1" }), pos = yt.map((v, i) => v > 0 ? i : -1).filter(i => i >= 0), op = E.ols(pos.map(i => yt[i]), pos.map(i => Xt[i]), { w: pos.map(i => wt[i]), se: "hc1" });
  if (tb && tb.warn.length) $("hkTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + tb.warn.map(esc).join(" ") + '</p>');
  const TN = ["Constante", "Años de educación", "Mujer", "Hijos menores de 6", "Edad", "Edad² / 100"];
  E.capturarComun?.('mdHk',{metodo:'Heckman / Tobit',nombre:'Selección salarial y horas trabajadas',especificacion:{trimestre:$("hkQ").value,seleccion:'mujeres 25–60',tobit:'personas 18–64',ponderador:'PONDERA'},muestra:{...E.muestraTrimestreComun($("hkQ").value,Q.ed.length),multiuniverso:true},bloques:[E.bloqueComun('Probit selección',p,ZN,Z.length),E.bloqueComun('Salario sin corregir',n0,ZN.slice(0,4),idx.length),E.bloqueComun('Salario corregido',o,[...ZN.slice(0,4),'Mills'],idx.length),...(tb?[E.bloqueComun('Tobit horas',tb,TN,yt.length)]:[]),...(ol?[E.bloqueComun('MCO horas con ceros',ol,TN,yt.length)]:[]),...(op?[E.bloqueComun('MCO horas positivas',op,TN,pos.length)]:[])],insumos:[sel,Z,wz,yv,Xv,idx,yt,Xt,wt],avisos:['Cada bloque tiene su propia muestra; exclusiones discutibles e inferencia EPH exploratoria.']});
  $("tbTab").tBodies[0].innerHTML = tb ? TN.map((n, j) => `<tr><td>${n}</td><td>${cell(tb.b[j], tb.se[j], tb.p[j])}</td><td>${j ? sg(tb.ame[j], 2) : ""}</td><td>${cell(ol.b[j], ol.se[j], ol.p[j])}</td><td>${cell(op.b[j], op.se[j], op.p[j])}</td></tr>`).join("") + `<tr><td>σ</td><td>${nf(tb.sigma, 2)}</td><td></td><td></td><td></td></tr>` : "";
  $("hkMsg").innerHTML = `<p class="msg">En Heckman, el signo de λ indica la dirección de la selección: si es positivo, las mujeres que trabajan tienen salarios potenciales más altos que las que no. Las restricciones de exclusión (hijos y ser cónyuge) tienen que afectar la participación pero no el salario, un supuesto discutible. Los errores de la segunda etapa son robustos y están corregidos por haber estimado λ en la primera etapa (varianza en dos etapas, al estilo de Murphy y Topel, 1985). En el Tobit, el coeficiente se refiere a la variable latente; el efecto marginal sobre las horas esperadas es más chico porque combina el margen extensivo y el intensivo. MCO con ceros y MCO solo con positivos están sesgados hacia cero en direcciones distintas.</p>`;
}
$("hkQ").addEventListener("change", hkRun);

// v56: el panel de duración (eph_desoc.js) se carga a pedido; los selectores se arman cuando llega
let D = null;
ECO_DIFERIDO.alCargar("eph_desoc", () => {
  D = window.EPH_DESOC;
  $("duFrom").innerHTML = $("duTo").innerHTML = D.qs.slice(0, -1).map((q, i) => `<option value="${i}">${qLab(q)}</option>`).join("");
  $("duFrom").value = "0"; $("duTo").value = String(D.qs.length - 2);
});
const DUR = ["Menos de 1 mes", "1 a 3 meses", "3 a 6 meses", "6 a 12 meses", "Más de 1 año"];
function durRun() { if (!D) { ECO_DIFERIDO.cargar("eph_desoc").then(durRun, e => { $("duTiles").innerHTML = '<p class="msg warn">' + esc(e.message) + '</p>'; }); return; }
  E.invalidarComun?.("mdDur");
  const f = +$("duFrom").value, t = +$("duTo").value, by = $("duBy").value;
  const ix = D.q.map((q, i) => q >= f && q <= t && D.out[i] !== 2 ? i : -1).filter(i => i >= 0); // salidas a inactividad: censuradas
  const nPer = D.q.filter(q => q >= f && q <= t).length;
  A.ctxEPH("dur", { trimestre: qLab(D.qs[f]) + " a " + qLab(D.qs[t + 1]), unidad: "desocupados seguidos en el panel rotativo", universo: "desocupados de los 31 aglomerados que vuelven a ser encuestados el trimestre siguiente", filtros: ["período elegido"],
    n_original: D.q.length, n_filtrado: nPer, n_efectivo: ix.length, ponderador: "PONDERA", poblacion: ix.reduce((s, i) => s + D.w[i], 0), exclusiones: [nPer - ix.length + " que pasan a la inactividad (censura)"] });
  if (ix.length < 200) { $("duTiles").innerHTML = '<p class="msg warn">Pocas observaciones en ese período (' + ix.length + ").</p>"; return; }
  const grp = i => by === "sx" ? (D.sx[i] === 2 ? "Mujeres" : "Varones") : by === "edu" ? (AE[D.ne[i]] != null && AE[D.ne[i]] >= 12 ? "Secundaria completa o más" : "Menos que secundaria") : (D.ed[i] < 30 ? "Menos de 30" : D.ed[i] < 50 ? "30 a 49" : "50 y más");
  const G = [...new Set(ix.map(grp))].sort();
  const haz = (sel) => DUR.map((_, d) => { let a = 0, b = 0; sel.forEach(i => { if (D.du[i] === d + 1) { b += D.w[i]; if (D.out[i] === 0) a += D.w[i]; } }); return b ? a / b : null; });
  const H = G.map(g => haz(ix.filter(i => grp(i) === g))), Hall = haz(ix);
  chart("duC1", { type: "line", data: { labels: DUR, datasets: G.map((g, j) => ds(g, H[j].map(v => v == null ? null : v * 100), j, { pointRadius: 3, tension: 0 })) }, options: { scales: { x: { title: { display: true, text: "Tiempo buscando trabajo" } }, y: { title: { display: true, text: "% que consigue empleo" } } } } });
  const surv = h => { const steps = [h[0] != null && h[1] != null ? (h[0] + h[1]) / 2 : h[1], h[2], h[3], h[3], h[4], h[4], h[4], h[4]]; let S = 1; return [100].concat(steps.map(x => (S *= 1 - (x || 0)) * 100)); };
  chart("duC2", { type: "line", data: { labels: ["0", "1", "2", "3", "4", "5", "6", "7", "8"], datasets: G.map((g, j) => ds(g, surv(H[j]), j, { tension: 0 })) }, options: { scales: { x: { title: { display: true, text: "Trimestres desde el inicio de la búsqueda" } }, y: { min: 0, max: 100, title: { display: true, text: "% que sigue desocupado" } } } } });
  const X = [], y = [], w = [], RG2 = [43, 40, 41, 42, 44];
  ix.forEach(i => { const r = [1]; for (let d = 2; d <= 5; d++) r.push(D.du[i] === d ? 1 : 0); r.push(D.sx[i] === 2 ? 1 : 0, D.ed[i] < 25 ? 1 : 0, D.ed[i] >= 50 ? 1 : 0, AE[D.ne[i]] != null && AE[D.ne[i]] >= 12 ? 1 : 0); RG2.forEach(g => r.push(D.rg[i] === g ? 1 : 0)); X.push(r); y.push(D.out[i] === 0 ? 1 : 0); w.push(D.w[i]); });
  const m = E.cloglog(y, X, w), NM = ["Constante", "Busca hace 1 a 3 meses", "Busca hace 3 a 6 meses", "Busca hace 6 a 12 meses", "Busca hace más de 1 año", "Mujer", "Menor de 25 años", "50 años o más", "Secundaria completa o más"].concat(RG2.map(g => "Región " + RGN[g]));
  if(m)E.capturarComun?.('mdDur',{metodo:'Cloglog',nombre:'Duración del desempleo',especificacion:{desde:D.qs[f],hasta:D.qs[t+1],ponderador:'PONDERA'},muestra:{n:ix.length,desde:E.qmesComun(D.qs[f]),hasta:E.qmesComun(D.qs[t+1]),frecuencia:'T'},bloques:[E.bloqueComun('Riesgo discreto',m,NM,ix.length)],insumos:[y,X,w,ix],avisos:['Duración agrupada, censura y diseño EPH: lectura exploratoria.']});
  $("duTab").tBodies[0].innerHTML = m ? NM.map((n, j) => `<tr><td>${n}</td><td>${nf(m.b[j], 3)}${stars(m.p[j])}</td><td>${j ? nf(Math.exp(m.b[j]), 2) : ""}</td><td>${nf(m.se[j], 3)}</td><td>${m.p[j] < 0.001 ? "<0,001" : nf(m.p[j], 3)}</td></tr>`).join("") + `<tr><td colspan="5" class="small mute">Categorías base: busca hace menos de 1 mes, varón, de 25 a 49 años, sin secundaria completa y en el GBA.</td></tr>` : "";
  const ex = y.reduce((s, v, i) => s + v * w[i], 0) / w.reduce((a, b) => a + b, 0), lt = ix.filter(i => D.du[i] === 5).reduce((s, i) => s + D.w[i], 0) / ix.reduce((s, i) => s + D.w[i], 0);
  $("duTiles").innerHTML = [tile("Desocupados seguidos", nf(ix.length, 0), qLab(D.qs[f]) + " a " + qLab(D.qs[t + 1]), true), tile("Consiguen empleo en un trimestre", nf(ex * 100, 1) + "%", "Promedio ponderado"), tile("Buscan hace más de un año", nf(lt * 100, 1) + "%", "Desempleo de larga duración"), tile("Razón de riesgos, más de 1 año", m ? nf(Math.exp(m.b[4]), 2) : "–", "Respecto de menos de 1 mes")].join("");
  if (m && m.warn && m.warn.length) $("duTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + m.warn.map(esc).join(" ") + '</p>');
  $("duMsg").innerHTML = `<p class="msg">La EPH pregunta cuánto hace que la persona busca trabajo, así que las duraciones están agrupadas en tramos y la supervivencia se aproxima encadenando las tasas de salida de cada tramo. Las salidas a la inactividad se tratan como censura. Una razón de riesgos menor que 1 en los tramos largos indica dependencia negativa de la duración: cuanto más tiempo se lleva buscando, más difícil es salir, aunque parte de ese patrón puede deberse a heterogeneidad no observada entre personas.</p>`;
}
["duFrom", "duTo", "duBy"].forEach(id => $(id).addEventListener("change", durRun));

const TR = window.EPH_TRANS, ST = ["Asalariado formal", "Asalariado informal", "Independiente", "Desocupado", "Inactivo"];
$("trQ").innerHTML = TR.map((t, i) => `<option value="${i}">${qLab(t.q)} → ${qLab(TR[i + 1] ? TR[i + 1].q : (+t.q.slice(-1) === 4 ? (+t.q.slice(0, 4) + 1) + "T1" : t.q.slice(0, 5) + (+t.q.slice(-1) + 1)))}</option>`).join(""); $("trQ").value = String(TR.length - 1);
function trnRun() {
  const T = TR[+$("trQ").value], g = $("trG").value, M = T[g], P = M.map(r => { const s = r.reduce((a, b) => a + b, 0); return r.map(v => s ? v / s * 100 : 0); });
  A.ctxEPH("trn", { trimestre: $("trQ").selectedOptions[0].textContent, unidad: "personas del panel", universo: "personas de 14 años y más de los 31 aglomerados encuestadas en dos trimestres seguidos", agregado: true,
    cobertura: "matrices de transición ponderadas ya agregadas por trimestre; el paquete no trae los registros individuales del panel", ponderador: "PONDERA", poblacion: M.flat().reduce((a, b) => a + b, 0) });
  $("trMat").innerHTML = `<table><thead><tr><th>Desde \\ hacia</th>${ST.map(s => `<th>${s}</th>`).join("")}</tr></thead><tbody>${P.map((r, i) => `<tr><td><b>${ST[i]}</b></td>${r.map((v, j) => `<td style="${i === j ? "font-weight:800" : ""}">${nf(v, 1)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  $("trTiles").innerHTML = [tile("Formales que siguen formales", nf(P[0][0], 1) + "%", "En el trimestre siguiente", true), tile("Informales que pasan a formales", nf(P[1][0], 1) + "%", ""), tile("Desocupados que consiguen empleo", nf(P[3][0] + P[3][1] + P[3][2], 1) + "%", "Formal " + nf(P[3][0], 1) + "%"), tile("Personas pareadas", nf(T.n, 0), "Total del par de trimestres")].join("");
  const [a, b] = $("trS").value.split("-").map(Number);
  $("trST").textContent = "Evolución: de " + ST[a].toLowerCase() + " a " + ST[b].toLowerCase();
  chart("trC", { type: "line", data: { labels: TR.map(t => qLab(t.q)), datasets: [ds("% de la fila", TR.map(t => { const r = t[g][a], s = r.reduce((x, y) => x + y, 0); return s ? r[b] / s * 100 : null; }), 0, { pointRadius: 2 })] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "%" } } } } });
}
["trQ", "trG", "trS"].forEach(id => $(id).addEventListener("change", trnRun));

function dcRun() { E.invalidarComun?.("mdDec2"); loadQ($("dcQ").value, dcCalc, "dcLoad"); }
function dcCalc(Q) { $("dcTiles").replaceChildren(); $("dcNL").replaceChildren(); for(const id of ["dcC","dcC2"])if(CH[id]){CH[id].destroy();delete CH[id];} $("dcMsg").replaceChildren();
  const G = $("dcG").value, ref = $("dcR").value, ex = i => Math.max(0, Q.ed[i] - AE[Q.ne[i]] - 6);
  const inA = i => G === "sx" ? Q.sx[i] === 1 : G === "fo" ? Q.fo[i] === 1 : Q.rg[i] === 1;
  const base = i => Q.es[i] === 1 && Q.y[i] > 0 && Q.h[i] > 0 && Q.wi[i] > 0 && AE[Q.ne[i]] != null && (G !== "fo" || (Q.co[i] === 3 && (Q.fo[i] === 1 || Q.fo[i] === 2)));
  const Xf = i => G === "fo" ? [1, AE[Q.ne[i]], ex(i), ex(i) ** 2 / 100, Q.sx[i] === 2 ? 1 : 0] : [1, AE[Q.ne[i]], ex(i), ex(i) ** 2 / 100, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Q.co[i] === 2 ? 1 : 0].concat(G === "rg" ? [Q.sx[i] === 2 ? 1 : 0] : []);
  const ia = [], ib = []; for (let i = 0; i < Q.ed.length; i++) if (base(i)) (inA(i) ? ia : ib).push(i);
  const lw = i => Math.log(Q.y[i] / (Q.h[i] * 4.3)), W = i => Q.wi[i];
  A.ctxEPH("dec", { trimestre: $("dcQ").value, unidad: "personas", universo: "ocupados de los 31 aglomerados con ingreso, horas y nivel educativo informados" + (G === "fo" ? " (asalariados)" : ""), filtros: ["ocupados con ingreso y horas", "nivel educativo informado"],
    n_original: Q.ed.length, n_filtrado: ia.length + ib.length, n_efectivo: ia.length + ib.length, n_detalle: ia.length + " en el primer grupo y " + ib.length + " en el segundo", ponderador: "PONDIIO", poblacion: ia.concat(ib).reduce((s, i) => s + Q.wi[i], 0), exclusiones: [] });
  const o = E.oaxaca2(ia.map(lw), ia.map(Xf), ia.map(W), ib.map(lw), ib.map(Xf), ib.map(W), ref);
  const GN = { sx: ["varones", "mujeres"], fo: ["formales", "informales"], rg: ["GBA", "resto del país"] }[G];
  if (!o) { $("dcTiles").innerHTML = '<p class="msg warn">No se pudo estimar.</p>'; return; }
  const oL = E.lecturaOaxaca(o, GN[0], GN[1]); [...$("dcR").options].forEach((op, j) => { if (j < 2) op.textContent = "Los de " + GN[j]; });
  $("dcTiles").innerHTML = oL.tiles.map((t, j) => tile(t[0], t[1], t[2], !j)).join("") + tile("Tres partes: características, coeficientes e interacción", o.triple.map(v => nf(v, 3)).join(" / "), "puntos log, con los coeficientes de " + GN[1]) + `<p style="grid-column:1/-1;margin:4px 0 0">${oL.texto}</p>`;
  const TAU = [0.1, 0.25, 0.5, 0.75, 0.9], R0 = E.rng(5), sa = ia.length > 4000 ? ia.filter(() => R0.u() < 4000 / ia.length) : ia, sb = ib.length > 4000 ? ib.filter(() => R0.u() < 4000 / ib.length) : ib;
  const rq = TAU.map(t => { const ra = E.rif(sa.map(lw), sa.map(W), t), rb = E.rif(sb.map(lw), sb.map(W), t); const oa = E.ols(ra.rif, sa.map(Xf), { w: sa.map(W) }), ob = E.ols(rb.rif, sb.map(Xf), { w: sb.map(W) }); if (!oa || !ob) return null; const mean = (ix) => ix.length ? Xf(ix[0]).map((_, j) => ix.reduce((s, i) => s + Xf(i)[j] * W(i), 0) / ix.reduce((s, i) => s + W(i), 0)) : null; const mA = mean(sa), mB = mean(sb); const gap = ra.q - rb.q, Ex = mA.reduce((s, v, j) => s + (v - mB[j]) * oa.b[j], 0); return { gap, Ex, Un: gap - Ex }; });
  if (rq.every(Boolean)) chart("dcC", { type: "line", data: { labels: TAU.map(t => "p" + t * 100), datasets: [ds("Brecha", rq.map(z => z.gap), 1, { pointRadius: 3 }), ds("Explicada", rq.map(z => z.Ex), 0, { pointRadius: 3 }), ds("No explicada", rq.map(z => z.Un), 3, { pointRadius: 3, borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Cuantil" } }, y: { title: { display: true, text: "Diferencia en log" } } } } });
  const all = sa.concat(sb), Xp = i => [1, AE[Q.ne[i]], ex(i), ex(i) ** 2 / 100, Q.sx[i] === 2 ? 1 : 0];
  const uq = TAU.map(t => E.uqr(all.map(lw), all.map(Xp), all.map(W), t)), cq = TAU.map(t => E.qreg(all.map(lw), all.map(Xp), t, all.map(W)));
  chart("dcC2", { type: "line", data: { labels: TAU.map(t => "p" + t * 100), datasets: [ds("No condicional (RIF)", uq.map(u => u ? u.b[1] * 100 : null), 0, { pointRadius: 3 }), ds("Condicional", cq.map(b => b ? b[1] * 100 : null), 1, { pointRadius: 3, borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Cuantil" } }, y: { title: { display: true, text: "% por año de educación" } } } } });
  // Descomposición no lineal de la informalidad de asalariados
  const GA = G === "fo" ? "sx" : G, inA2 = i => GA === "sx" ? Q.sx[i] === 1 : Q.rg[i] === 1, GN2 = { sx: ["varones", "mujeres"], rg: ["GBA", "resto del país"] }[GA];
  const ja = [], jb = []; for (let i = 0; i < Q.ed.length; i++) if (Q.es[i] === 1 && Q.co[i] === 3 && (Q.fo[i] === 1 || Q.fo[i] === 2) && AE[Q.ne[i]] != null) (inA2(i) ? ja : jb).push(i);
  const Xn = i => [1, AE[Q.ne[i]], Q.ed[i], Q.ed[i] ** 2 / 100], yn = i => Q.fo[i] === 2 ? 1 : 0;
  const nl = E.oaxacaNL(ja.map(yn), ja.map(Xn), ja.map(i => Q.w[i]), jb.map(yn), jb.map(Xn), jb.map(i => Q.w[i]));
  $("dcNL").innerHTML = nl ? `<table><thead><tr><th>Informalidad de asalariados</th><th>${GN2[0]}</th><th>${GN2[1]}</th><th>Brecha</th><th>Explicada</th><th>No explicada</th></tr></thead><tbody><tr><td>Puntos porcentuales</td><td>${nf(nl.yA * 100, 1)}</td><td>${nf(nl.yB * 100, 1)}</td><td>${sg(nl.gap * 100, 1)}</td><td>${sg(nl.E * 100, 1)}</td><td>${sg(nl.U * 100, 1)}</td></tr></tbody></table>` : "";
  const vars=['Constante','Educación','Experiencia','Experiencia² / 100',...(G==='fo'?['Mujer']:['Sin aportes','Cuenta propia',...(G==='rg'?['Mujer']:[])])];
  E.capturarComun?.('mdDec2',{metodo:'Oaxaca-Blinder / RIF',nombre:'Descomposiciones EPH · '+GN.join(' / '),especificacion:{trimestre:$('dcQ').value,grupo:G,referencia:ref,ponderador:'PONDIIO',unidad:'log ingreso horario',cuantiles:TAU,semilla:5},muestra:{...E.muestraTrimestreComun($('dcQ').value,Q.ed.length),multiuniverso:true},bloques:[{...E.bloqueComun(GN[0],{b:o.bA},vars,ia.length),universo:GN[0]},{...E.bloqueComun(GN[1],{b:o.bB},vars,ib.length),universo:GN[1]},{...E.bloqueComun('Contribuciones explicadas',{b:o.expl},vars,ia.length+ib.length),universo:'ambos grupos'}],insumos:{a:ia.map(i=>[lw(i),Xf(i),W(i)]),b:ib.map(i=>[lw(i),Xf(i),W(i)]),aRIF:sa,bRIF:sb,aNL:ja.map(i=>[yn(i),Xn(i),Q.w[i]]),bNL:jb.map(i=>[yn(i),Xn(i),Q.w[i]])},diagnosticos:{gap:o.gap,explicada:o.E,no_explicada:o.U,triple:o.triple,rif:rq,cuantil_no_condicional:uq.map(u=>u?.b?.[1]??null),cuantil_condicional:cq.map(b=>b?.[1]??null),n_rif_a:sa.length,n_rif_b:sb.length,no_lineal:nl,n_nl_a:ja.length,n_nl_b:jb.length},avisos:['Descomposición descriptiva; inferencia de diseño complejo no certificada. N principal corresponde a base original; cada bloque informa su muestra.']});
  $("dcMsg").innerHTML = `<p class="msg">El grupo de referencia cambia el reparto entre parte explicada y no explicada, por eso conviene mirar las tres versiones. La versión por cuantiles usa regresiones RIF: muestra si la brecha es más grande abajo ("piso pegajoso") o arriba ("techo de cristal"). Para la informalidad, que es binaria, la descomposición usa un probit con los coeficientes de ${GN2[0]} como referencia.</p>`;
}
["dcQ", "dcG", "dcR"].forEach(id => $(id).addEventListener("change", dcRun));
Object.assign(A.MDR, { ml: mlRun, hk: hkRun, dur: durRun, trn: trnRun, dec: dcRun });
Object.assign(A.MDB, { ml: "mdMl", hk: "mdHk", dur: "mdDur", trn: "mdTrn", dec: "mdDec2" });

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
