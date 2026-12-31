// v16: conversor de tasas. Desde la v64 las fórmulas propias y el Explorador de series están en datos.js; el conversor pasa a
// Mercados cuando se ordene ese módulo.
{
const A = window.APP, { E, SR, $, nf, sg, esc, PAL, chart, ds, tile } = A, S = SR.S, idx = SR.idx;
/* ================= Fórmulas propias y Explorador de series: en datos.js (v64) ================= */
window.ECO_DATOS.correr("explorador", { A, E, SR, $, nf, sg, esc, PAL, chart, ds, tile, S, idx });

/* ================= Conversor de tasas ================= */
const ult = k => { const x = S[k]; if (!x) return null; for (let i = x.v.length - 1; i >= 0; i--) if (x.v[i] != null) return { v: x.v[i], t: idx[i] }; return null; };
const M = window.ECO_MERC || {};
const devFut = (() => { const f = (M.fut || []).slice(-1)[0]; if (!f || !M.spot) return null; const d = (new Date(f[1]) - new Date(M.fechaFut)) / 864e5; return { v: (Math.pow(f[2] / M.spot, 365 / d) - 1) * 100, c: f[0], d }; })();
{ const r = ult("rem12"), u = ult("fed"); if (r) $("ctI").value = nf(r.v, 1).replace(",", "."); if (devFut) $("ctD").value = devFut.v.toFixed(1); if (u) $("ctUS").value = u.v.toFixed(2);
  $("ctFu").textContent = "Valores iniciales: " + [r ? `inflación esperada del REM de ${E.lab(r.t)}` : "", devFut ? `devaluación implícita en el futuro ${devFut.c} del ${M.fechaFut.split("-").reverse().join("/")}, anualizada (incluye la prima por riesgo cambiario)` : "", u ? `tasa de la Reserva Federal de ${E.lab(u.t)}` : ""].filter(Boolean).join("; ") + ". Podés cambiarlos."; }
function ctRun() {
  const T = E.tasas, v = parseFloat($("ctV").value), tipo = $("ctT").value, n = parseFloat($("ctN").value), P = parseFloat($("ctP").value), B = +$("ctB").value;
  const inf = parseFloat($("ctI").value), dev = parseFloat($("ctD").value), us = parseFloat($("ctUS").value), tea = T.aTEA(v, tipo, n, P, B);
  const dominio=Number.isInteger(n)&&n>0&&Number.isInteger(P)&&P>0&&[360,365].includes(B)&&[["ctI",inf],["ctD",dev],["ctUS",us]].every(([id,x])=>$(id).value===""||(Number.isFinite(x)&&x>-100));
  if (!dominio || !Number.isFinite(v) || !Number.isFinite(tea) || tea <= -1) { $("ctTiles").innerHTML = ""; $("ctTab").tBodies[0].innerHTML="";$("ctMk").tBodies[0].innerHTML="";if(A.CH.ctC1){A.CH.ctC1.destroy();delete A.CH.ctC1;} if(!dominio){$("ctMsg").textContent="Ingresá plazos enteros positivos y tasas esperadas mayores a −100%.";return;} $("ctMsg").innerHTML = `<p class="msg warn">${tipo === "tnad" ? "Con esa tasa adelantada y ese plazo el descuento supera el 100% del valor: no hay tasa equivalente." : "Ingresá una tasa válida."}</p>`; return; }
  $("ctMsg").innerHTML = "";
  const pc = x => nf(x * 100, Math.abs(x) < 0.01 ? 4 : 2) + "%", real = Number.isFinite(inf) ? (1 + tea) / (1 + inf / 100) - 1 : null, enUSD = Number.isFinite(dev) ? (1 + tea) / (1 + dev / 100) - 1 : null, brk = Number.isFinite(us) ? (1 + tea) / (1 + us / 100) - 1 : null;
  const ep = T.efPlazo(tea, P, B);
  $("ctTiles").innerHTML = [tile("Tasa efectiva anual", pc(tea), "Con año de " + B + " días", true), tile("Efectiva mensual", pc(T.efPlazo(tea, 30, B)), "TNA a 30 días " + pc(T.tna(tea, 30, B))), tile("Real esperada", real != null ? sg(real * 100, 2) + "%" : "–", "Descontada la inflación esperada de " + nf(inf, 1) + "%"), tile("Rendimiento en dólares esperado", enUSD != null ? sg(enUSD * 100, 2) + "%" : "–", brk != null ? "Gana a la tasa en dólares si la devaluación es menor que " + pc(brk) : "")].join("");
  const rows = [
    ["TNA con capitalización diaria", T.tna(tea, 1, B), "(1 + TEA)^(1/" + B + ") − 1, por " + B], ["TNA con capitalización semanal", T.tna(tea, 7, B), "Efectiva de 7 días por " + B + "/7"], ["TNA con capitalización cada 30 días", T.tna(tea, 30, B), "Efectiva de 30 días por " + B + "/30 (convención de plazos fijos y BADLAR)"],
    ...([1, 7, 30, B].includes(n) ? [] : [["TNA con capitalización cada " + n + " días", T.tna(tea, n, B), "Efectiva de " + n + " días por " + B + "/" + n]]), ["TNA sin capitalizar en el año", T.tna(tea, B, B), "Igual a la TEA"],
    ["Efectiva anual (TEA)", tea, "(1 + TNA·n/" + B + ")^(" + B + "/n) − 1"], ["Efectiva mensual (30 días)", T.efPlazo(tea, 30, B), "(1 + TEA)^(30/" + B + ") − 1"], ["Efectiva diaria", T.efPlazo(tea, 1, B), "(1 + TEA)^(1/" + B + ") − 1"],
    ["Efectiva por el plazo de " + P + " días", ep, "(1 + TEA)^(" + P + "/" + B + ") − 1. Interés por cada $100.000: $" + nf(ep * 1e5, 0)], ["TNA adelantada (descuento) a " + P + " días", T.adelantada(tea, P, B), "Descuento sobre el valor final que da la misma efectiva"],
    ["Continua anual", Math.log(1 + tea), "ln(1 + TEA)"], ["Real esperada (anual)", real, "(1 + TEA)/(1 + inflación esperada) − 1"], ["Real esperada (mensual)", real != null ? Math.pow(1 + real, 30 / B) - 1 : null, "Equivalente mensual de la real anual"],
    ["En dólares, con la devaluación esperada", enUSD, "(1 + TEA)/(1 + devaluación esperada) − 1"], ["Devaluación que la iguala con la tasa en dólares", brk, "(1 + TEA)/(1 + tasa en dólares) − 1"]
  ];
  $("ctTab").tBodies[0].innerHTML = rows.map(([a, x, c]) => `<tr><td style="text-align:left">${a}</td><td>${x == null || !Number.isFinite(x) ? "–" : pc(x)}</td><td style="text-align:left" class="small mute">${c}</td></tr>`).join("");
  const ns = [1, 7, 15, 30, 60, 90, 180, 365];
  chart("ctC1", { type: "bar", data: { labels: ns.map(d => d === 1 ? "diaria" : d + " días"), datasets: [ds("TNA equivalente", ns.map(d => T.tna(tea, d, B) * 100), 0)] }, options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "% nominal anual" } }, x: { title: { display: true, text: "Capitalización" } } } } });
  const mk = [];
  const add = (nombre, tna, teaM) => { const t = teaM != null ? teaM : Math.pow(1 + tna / 100 * 30 / 365, 365 / 30) - 1; mk.push([nombre, tna != null ? tna / 100 : T.tna(t, 30, 365), t, Number.isFinite(inf) ? (1 + t) / (1 + inf / 100) - 1 : null]); };
  const bd = ult("badlar"), pf = ult("pf30"), tm = ult("tamar"), td = ult("tdep30");
  if (bd) add(`BADLAR bancos privados (${E.lab(bd.t)})`, bd.v); if (tm) add(`TAMAR (${E.lab(tm.t)})`, tm.v); if (pf) add(`Plazo fijo de 30 a 59 días (${E.lab(pf.t)})`, pf.v); if (td) add(`Depósitos a 30 días (${E.lab(td.t)})`, td.v);
  (M.fija || []).slice(0, 3).forEach(f => mk.push([`LECAP/BONCAP ${f[0]}, TIR del ${M.fechaBonos.split("-").reverse().join("/")}`, T.tna(f[3] / 100, 30, 365), f[3] / 100, Number.isFinite(inf) ? (1 + f[3] / 100) / (1 + inf / 100) - 1 : null]));
  mk.push(["Tasa ingresada", T.tna(tea, 30, B), tea, real]);
  $("ctMk").tBodies[0].innerHTML = mk.map(([a, tna, t, r]) => `<tr${a === "Tasa ingresada" ? ' style="font-weight:700"' : ""}><td style="text-align:left">${esc(a)}</td><td>${pc(tna)}</td><td>${pc(t)}</td><td>${r == null ? "–" : sg(r * 100, 2) + "%"}</td></tr>`).join("");
}
["ctV", "ctT", "ctN", "ctP", "ctB", "ctI", "ctD", "ctUS"].forEach(id => $(id).addEventListener(id === "ctT" || id === "ctB" ? "change" : "input", ctRun));
Object.assign(A.FINR, { tas: ctRun }); Object.assign(A.FINB, { tas: "finTas" });
if (A.route) A.route();
}
