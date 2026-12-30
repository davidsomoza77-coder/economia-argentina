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

/* ================= OBSERVATORIO: tablero de coyuntura ================= */
// [clave, nombre, formato, tipo de variación, meses de rezago habitual de publicación]
// Tipos: "lvl" variación % contra el dato anterior; "pp" diferencia en puntos; "pb" diferencia en puntos básicos.
const COY = [
  ["Cambiario", [["tc", "Dólar mayorista (promedio mensual)", "$0", "lvl", 1], ["bandsup", "Techo de la banda cambiaria", "$0", "lvl", 1], ["bandinf", "Piso de la banda cambiaria", "$0", "lvl", 1], ["bandpos", "Ubicación del mayorista en la banda", "%0", "pp", 1], ["ccl", "Dólar contado con liquidación", "$0", "lvl", 1], ["mep", "Dólar MEP", "$0", "lvl", 1], ["blue", "Dólar blue", "$0", "lvl", 1], ["brccl", "Brecha con el contado con liquidación", "%1", "pp", 1], ["tcr", "Tipo de cambio real (ene 2017 = 100)", "1", "lvl", 2]]],
  ["Precios", [["infm", "Inflación mensual", "%1", "pp", 2], ["infnuc", "Inflación núcleo, mensual", "%1", "pp", 2], ["infreg", "Inflación de regulados, mensual", "%1", "pp", 2], ["infest", "Inflación de estacionales, mensual", "%1", "pp", 2], ["infa", "Inflación interanual", "%1", "pp", 2], ["rem12", "Inflación esperada a 12 meses (REM)", "%1", "pp", 1]]],
  ["Tasas y mercado", [["badlar", "Tasa BADLAR de bancos privados (TNA)", "%2", "pp", 1], ["pf30", "Tasa de plazo fijo de 30 a 59 días (TNA)", "%2", "pp", 1], ["trealx", "Tasa real ex ante (BADLAR menos REM)", "%1", "pp", 1], ["tpm", "Tasa de política monetaria del BCRA", "%2", "pp", null], ["embi", "Riesgo país", "pb", "pb", 1], ["fed", "Tasa de la Reserva Federal", "%2", "pp", 1], ["usinf", "Inflación de EE. UU., interanual", "%1", "pp", 1]]],
  ["Actividad y empleo", [["emaea", "Actividad (EMAE), variación interanual", "%1", "pp", 3], ["ipia", "Industria (IPI), variación interanual", "%1", "pp", 2], ["isaca", "Construcción (ISAC), variación interanual", "%1", "pp", 2], ["pibra", "PIB real, variación interanual", "%1", "pp", 6], ["desoc", "Desocupación", "%1", "pp", 5], ["sipaa", "Empleo registrado, variación interanual", "%1", "pp", 4]]],
  ["Ingresos", [["salra", "Salario real registrado, variación interanual", "%1", "pp", 3], ["smvm", "Salario mínimo, vital y móvil", "$0", "lvl", 1], ["smvmr", "Salario mínimo real (ene 2017 = 100)", "1", "lvl", 2], ["smvmusd", "Salario mínimo en dólares", "US$0", "lvl", 1], ["hminr", "Haber mínimo jubilatorio real (ene 2017 = 100)", "1", "lvl", 2]]],
  ["Fiscal, monetario y externo", [["rprimp", "Resultado primario, 12 meses, % del PIB", "%2", "pp", 3], ["rfinp", "Resultado financiero, 12 meses, % del PIB", "%2", "pp", 3], ["res", "Reservas internacionales brutas", "US$M", "lvl", 1], ["basera", "Base monetaria real, variación interanual", "%1", "pp", 2], ["saldo", "Saldo comercial", "US$M", "dif", 2], ["iti", "Términos del intercambio (2004 = 100)", "1", "lvl", 6], ["pibpc", "PIB per cápita en dólares", "US$0", "lvl", 6]]]
];
const fmtV = (f, v) => {
  if (v == null) return "–";
  if (f === "pb") return nf(v, 0) + " pb";
  if (f === "US$M") return "US$" + nf(v, 0) + " M";
  const m = f.match(/^(\$|%|US\$)?(\d)$/); const d = m ? +m[2] : 1, pre = m && m[1];
  return pre === "$" ? "$" + nf(v, d) : pre === "US$" ? "US$" + nf(v, d) : pre === "%" ? nf(v, d) + "%" : nf(v, d);
};
const varTxt = (kind, a, b) => a == null || b == null ? "–" : kind === "lvl" ? sg((a / b - 1) * 100, 1) + "%" : kind === "pb" ? sg(a - b, 0) + " pb" : kind === "dif" ? sg(a - b, 0) : sg(a - b, kind === "pp" ? 2 : 1) + " pp";
const spark = (k, L) => {
  const v = S[k].v, pts = []; for (let i = L.i; i >= 0 && pts.length < 24; i--) if (v[i] != null) pts.unshift(v[i]);
  if (pts.length < 3) return "";
  const lo = Math.min(...pts), hi = Math.max(...pts), w = 96, h = 24, sx = w / (pts.length - 1), sy = hi > lo ? (h - 4) / (hi - lo) : 0;
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${PAL[0]}" stroke-width="1.6" points="${pts.map((y, j) => (j * sx).toFixed(1) + "," + (h - 2 - (y - lo) * sy).toFixed(1)).join(" ")}"/></svg>`;
};
const estado = (k, L, lag) => {
  if (lag == null) return { t: "Discontinuada", c: "mute" };
  const mc = (((window.ECO_CAT || {}).series || {})[(S[k] && S[k].raw) || k]) || {};
  const ev = E.estadoSerie(mc, L.t - (S[k].f === "T" ? 2 : 0), S[k].f, NOW, lag);
  if (ev.indicador === "indicador discontinuado") return { t: "Indicador discontinuado", c: "mute" };
  if (ev.conector === "falla temporal") return { t: "Falló la última consulta a la fuente", c: "dn", d: 99 };
  if ((ev.conector === "canal discontinuado" || ev.conector === "sin conector") && ev.frescura === "demorada") return { t: "Demorada: sin canal de descarga activo", c: "dn", d: 99 };
  const per = S[k].f === "T" ? 3 : 1, dem = Math.max(0, NOW - L.t - lag - (per - 1));
  return dem <= 0 ? { t: "Al día", c: "up", d: 0 } : dem <= 2 ? { t: "Demora de " + dem + (dem > 1 ? " meses" : " mes"), c: "", d: dem } : { t: "Desactualizada (" + dem + " meses)", c: "dn", d: dem };
};
// v34.3: en la tarjeta del tipo de cambio real la cifra grande es la variación en un año (el valor del índice dice poco a quien no
// es especialista); la variación mensual y el índice van en el texto. Sin color: un peso más caro o más barato no es bueno ni malo en sí.
E.textoTcr = L => {
  const a = S.itcrm.v[L.i - 12], m = S.itcrm.v[L.i - 1]; if (!a) return null;
  const vy = (L.v / a - 1) * 100, vm = m ? (L.v / m - 1) * 100 : null;
  return { l: "Tipo de cambio real multilateral, variación en un año a " + E.lab(L.t), v: sg(vy, 1) + "%",
    d: (vm != null ? "Frente a " + E.lab(SR.idx[L.i - 1]) + ": " + sg(vm, 1) + "%. " : "") + "Una caída indica que el peso se encareció frente a los países con los que se comercia; una suba, que se abarató. Índice: " + nf(L.v, 1) + " (17/12/2015 = 100)" };
};
function coyRun() {
  const tc = last("tc"), bp = last("bandpos"), im = last("infm"), inu = last("infnuc"), ia = last("infa"), r12 = last("rem12"), bd = last("badlar"), tr = last("trealx"), em = last("embi"), rs = last("res"), ea = last("emaea"), de = last("desoc"), sr = last("salra"), rp = last("rprimp"), rf = last("rfinp");
  const D = E.DEUDA;
  // Las comparaciones de IPC usan el mismo mes que el nivel general.
  const ipcComparacion = (k, nombre) => {
    const v = S[k]?.v[im.i];
    if (v != null && Number.isFinite(v)) return nombre + " " + nf(v) + "%";
    const anterior = last(k);
    return nombre + " sin dato para " + E.lab(im.t) + (anterior ? " (último: " + E.lab(anterior.t) + ")" : "");
  };
  // v27 (UX-28 y UX-48): ocho indicadores esenciales, cifra con su formato, período y una línea de lectura
  // v34: el Panorama muestra ocho indicadores de la economía (la cotización del día ya está en la franja de arriba, así que sale el
  // dólar mayorista mensual y la BADLAR pasa a Monetario y externo). Entran el tipo de cambio real multilateral y la pobreza.
  // Cada tarjeta suma su variación; cuando la cifra principal es en sí una variación (EMAE), también va coloreada.
  const cv = (v, pol) => v == null || !isFinite(v) || v === 0 ? "" : ((v > 0) === (pol > 0) ? " bueno" : " malo");
  const em1 = last("emaem"), tcr = last("itcrm"), POB = window.EPH_POB, nP = POB && POB.q ? POB.q.length : 0;
  const pob = nP ? { v: POB.nat[nP - 1].p, q: POB.q[nP - 1], a: nP > 4 ? POB.nat[nP - 5].p : null, qa: nP > 4 ? POB.q[nP - 5] : null } : null;
  const qTxt = q => q ? q.replace(/^(\d{4})T(\d)$/, "$2T$1") : "";
  // v34.3: el MSCI MERVAL entra al tablero (el tipo de cambio real pasa a Monetario y externo). Si todavía no hay un cierre
  // guardado, la tarjeta vuelve a ser la del tipo de cambio real para que el tablero no quede con un hueco.
  const IB = (window.ECO_MERC || {}).indicesBolsa, mvF = IB && (IB.filas || []).find(f => f.simbolo === "MMSCI" && isFinite(f.cierre));
  const mvT = mvF ? Object.assign({ fecha: IB.rueda.slice(8, 10) + "/" + IB.rueda.slice(5, 7) + "/" + IB.rueda.slice(0, 4) }, mvF) : null;
  $("coyTiles").innerHTML = [
    tile("Inflación mensual, " + E.lab(im.t), nf(im.v) + "%", (S.infm.v[im.i - 1] != null ? sg(im.v - S.infm.v[im.i - 1]) + " p.p. frente a " + E.lab(SR.idx[im.i - 1]) + ". " : "") + ipcComparacion("infa", "Interanual") + ". Esperada a 12 meses: " + nf(r12.v) + "% (REM)"),
    tile("Actividad (EMAE), " + E.lab(ea.t), `<span class="vv${cv(ea.v, 1)}">${sg(ea.v)}%</span>`, "Variación interanual, sin estacionalidad." + (em1 && em1.t === ea.t ? (Math.abs(em1.v) < 0.05 ? " Sin cambios frente al mes anterior" : " Frente al mes anterior: " + sg(em1.v) + "%") : "")),
    tile("Desocupación, " + E.labQ(de.t - 1), nf(de.v) + "%", S.desoc.v[de.i - 12] != null ? sg(de.v - S.desoc.v[de.i - 12]) + " p.p. en un año (" + nf(S.desoc.v[de.i - 12]) + "% un año antes)" : "Sin dato del año anterior"),
    pob ? tile("Pobreza, " + qTxt(pob.q), nf(pob.v) + "%", (pob.a != null ? sg(pob.v - pob.a) + " p.p. en un año. " : "") + "Personas bajo la línea de pobreza, 31 aglomerados urbanos (EPH)") : "",
    tile("Reservas brutas del BCRA (USD millones), " + E.lab(rs.t), nf(rs.v, 0), sg(rs.v - S.res.v[rs.i - 12], 0) + " millones en un año; incluyen swap, encajes y repos"),
    E.tarjetaRiesgoDiario(),
    mvT ? tile("MSCI MERVAL, cierre del " + mvT.fecha, nf(mvT.cierre, 0), (mvT.variacion != null ? sg(mvT.variacion) + "% en la rueda. " : "") + "Índice de las acciones líderes de BYMA, en pesos. Reemplazó al S&P Merval desde el 19/10/2026") :
    tcr && E.textoTcr(tcr) ? tile(E.textoTcr(tcr).l, E.textoTcr(tcr).v, E.textoTcr(tcr).d) : "",
    tile("Resultado primario (% del PIB), 12 meses a " + E.labQ(rp.t), sg(rp.v, 2) + "%", (S.rprimp.v[rp.i - 12] != null ? sg(rp.v - S.rprimp.v[rp.i - 12], 2) + " p.p. en un año. " : "") + "Resultado financiero: " + sg(rf.v, 2) + "% del PIB. Sector Público Nacional, base caja")
  ].join("");
  // v51: datos del titular del Panorama (la inflación del último mes frente al anterior); lo arma simplificar.js
  A.coyTitular = { lab: E.lab(im.t), v: im.v, prev: S.infm.v[im.i - 1], prevLab: S.infm.v[im.i - 1] != null ? E.lab(SR.idx[im.i - 1]) : "", ia: ia && ia.v };
  document.dispatchEvent(new CustomEvent("eco:coy"));
  let nAl = 0, nTot = 0;
  $("coyTab").tBodies[0].innerHTML = COY.map(([g, rows]) => `<tr><th colspan="7" style="text-align:left;padding-top:16px">${esc(g)}</th></tr>` + rows.filter(r => S[r[0]]).map(([k, n, f, kind, lag]) => {
    const L = last(k); if (!L) return ""; const P = prevObs(k, L), Y = S[k].v[L.i - 12], st = estado(k, L, lag);
    if (lag != null) { nTot++; if (st.d === 0) nAl++; }
    return `<tr><td style="text-align:left">${esc(n)}</td><td>${fmtV(f, L.v)}</td><td>${labT(k, L.t)}</td><td>${varTxt(kind, L.v, P && P.v)}</td><td>${fmtV(f, Y)}</td><td>${spark(k, L)}</td><td class="${st.c}">${st.t}</td></tr>`;
  }).join("")).join("");
  const META = window.ECO_META || {}, idD = E.dataId();
  const act = META.generado ? `La última actualización automática corrió el ${(window.ECO.horaAR && window.ECO.horaAR(META.generado)) || META.generado} (hora de Argentina).` : "Todavía no hubo una actualización automática: los datos vienen de la carga del 11 y 12/12/2026.";
  $("coyNota").innerHTML = `<span>Al día: <b>${nAl} de ${nTot} variables</b></span><span>Fecha de consulta local: <b>${hoy.toLocaleDateString("es-AR")}</b></span><span>${esc(act)}</span>`;
  $("coyNotaL").textContent = `Las variables con demora son las que el organismo publicó y todavía no se incorporaron, o que dejó de publicar en la API. Identificador de los datos: ${idD.canon || idD.id}.`;
  const lead = `El dólar mayorista promedió ARS ${nf(tc.v, 0)} en ${E.lab(tc.t)} y la inflación mensual fue ${nf(im.v)}% en ${E.lab(im.t)} (${nf(ia.v)}% interanual).`;
  $("obsLead").textContent = lead;
  E.actualizarRiesgoDiario().then(()=>{const x=E.riesgoDiarioEstado();if(x&&$("obsLead").textContent===lead)$("obsLead").textContent=lead+` Último riesgo país disponible: ${nf(x.valor,0)} puntos básicos (${x.fecha.slice(8,10)}/${x.fecha.slice(5,7)}/${x.fecha.slice(0,4)}).`;});
  const kb = since("2025-01");
  chart("coyBanda", { type: "line", data: { labels: kb.map(k => E.lab(idx[k])), datasets: [ds("Mayorista", kb.map(k => S.tc.v[k]), 0, { borderWidth: 3 }), ds("Techo de la banda", kb.map(k => S.bandsup.v[k]), 1, { borderDash: [5, 4], spanGaps: false }), ds("Piso de la banda", kb.map(k => S.bandinf.v[k]), 2, { borderDash: [5, 4], spanGaps: false }), ds("Contado con liquidación", kb.map(k => S.ccl.v[k]), 3, { borderWidth: 1.5 })] }, options: { scales: { ...XL, y: { title: { display: true, text: "$ por US$" } } } } });
  const ki = []; for (let k = Math.max(0, im.i - 23); k <= im.i; k++) ki.push(k);
  chart("coyInf", { type: "line", data: { labels: ki.map(k => E.lab(idx[k])), datasets: [ds("Nivel general", ki.map(k => S.infm.v[k]), 0, { borderWidth: 3 }), ds("Núcleo", ki.map(k => S.infnuc.v[k]), 1), ds("Regulados", ki.map(k => S.infreg.v[k]), 2), ds("Estacionales", ki.map(k => S.infest.v[k]), 3, { borderDash: [3, 3] })] }, options: { scales: { ...XL, y: { title: { display: true, text: "% mensual" } } } } });
  const kt = since("2024-01");
  chart("coyTasas", { type: "line", data: { labels: kt.map(k => E.lab(idx[k])), datasets: [ds("BADLAR", kt.map(k => S.badlar.v[k]), 0), ds("Plazo fijo 30 a 59 días", kt.map(k => S.pf30.v[k]), 1), ds("Tasa de política (hasta jun 2025)", kt.map(k => S.tpm.v[k]), 2, { spanGaps: false, borderDash: [5, 4] }), ds("Inflación esperada a 12 meses", kt.map(k => S.rem12.v[k]), 3, { borderDash: [2, 3] })] }, options: { scales: { ...XL, y: { title: { display: true, text: "% anual" } } } } });
  const kr = since("2023-01");
  chart("coyRies", { type: "line", data: { labels: kr.map(k => E.lab(idx[k])), datasets: [ds("Riesgo país (pb)", kr.map(k => S.embi.v[k]), 1, { yAxisID: "y" }), ds("Reservas (miles de millones de US$)", kr.map(k => S.res.v[k] == null ? null : S.res.v[k] / 1000), 0, { yAxisID: "y1" })] }, options: { scales: { ...XL, y: { position: "left", title: { display: true, text: "puntos básicos" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "miles de millones de US$" } } } } });
}
Object.assign(A.OBR, { coy: () => coyRun() }); Object.assign(A.OBB, { coy: "obsCoy" });

/* ---------- coordinación con otros módulos ---------- */
// Carry trade: la tasa de referencia en dólares arranca en la tasa de la Fed del último mes.
{ const f = last("fed"); if (f && $("caRs")) { $("caRs").step = "0.01"; $("caRs").value = String(Math.round(f.v * 100) / 100); $("caRs").defaultValue = $("caRs").value; const n = $("caRs").closest("label"); if (n && !$("caRsN")) n.insertAdjacentHTML("afterend", `<p class="note" id="caRsN" style="margin:0">Valor inicial: tasa de la Reserva Federal de ${E.lab(f.t)} (${nf(f.v, 2)}%), sin redondear (v52, auditoría H07). El tipo de cambio real usa la inflación efectiva de EE. UU.</p>`); } }
// Deuda: referencia con el último dato oficial.
{ const D = E.DEUDA, el = $("dbD"); if (D && el && !$("dbDN")) el.closest("label").insertAdjacentHTML("afterend", `<p class="note" id="dbDN" style="margin:0">Último dato: deuda bruta de la Administración Central de US$${nf(D.usd / 1000, 1)} mil millones a ${E.lab(D.t)} (${D.fuente}), cerca de ${nf(D.pct, 0)}% del PIB de los últimos 4 trimestres en dólares. La deuda consolidada del Tesoro y el BCRA, que descuenta la que está en manos del sector público, era ${nf(D.cons, 1)}% del PIB.</p>`); }

/* ================= MODELOS: Stackelberg… economía dependiente → simulacion.js (v63) ================= */
window.ECO_SIM.correr("modelosMacro", { A, E, $, S, idx, nf, sg, chart, ds, tile, val, outs });
A.coyRun = coyRun;
}
