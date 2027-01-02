// mercados.js · v69: el código del módulo Mercados en un solo archivo.
// Antes estaba repartido en app2.js (calculadora de bonos y menú), app3.js (curva de tasas y futuros), app8.js (conversor de
// tasas), app14.js («Estrategias y calculadoras»), app17.js (dólar, soberanos y acciones), monitor.js (Monitor de Mercados) y
// app26.js (títulos y fechas por pestaña). El código es el mismo, copiado tal cual; cada parte corre exactamente donde corría
// antes: los archivos de origen la llaman con ECO_MERCADOS.correr(nombre, contexto) pasándole sus propias variables, e
// index.html llama a las que eran archivos enteros donde estaban. Las finanzas teóricas (paridad, deuda soberana dinámica y
// estrés bancario), que se ven en Simulación, pasaron a simulacion.js. Carry trade sigue en panorama.js (parte «carryDeuda»),
// donde se registra antes de que app14.js lo lleve a «Estrategias y calculadoras».
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_MERCADOS = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Mercados: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* ======================================================================================================================
     bonos · calculadora de bonos · antes app2.js (FINANZAS)
     ====================================================================================================================== */
  ETAPAS.bonos = function (c) {
    const { $, E, chart, ds, nf, outs, sg, tile, val } = c;
    function boRun() {
      outs([["boC", 2], ["boY", 2], ["boT", 1], ["boS", 2]]);
      const o = { face: 100, cpn: val("boC"), ytm: val("boY"), years: val("boT"), freq: +$("boF").value }, b = E.bond(o), dy = val("boS");
      const exact = (E.bond0(o, o.ytm + dy) / b.P - 1) * 100, approx = (-b.mod * dy / 100 + 0.5 * b.conv * (dy / 100) ** 2) * 100;
      $("boTiles").innerHTML = [tile("Precio cada 100 de valor nominal", nf(b.P, 2), (b.P > 100 ? "Sobre la par" : b.P < 100 ? "Bajo la par" : "A la par") + (b.fraccionario ? ". El plazo no es un múltiplo del período: el primer pago llega en " + nf(b.primerPago, 2) + " años y el precio es precio sucio (incluye el cupón entero)" : ""), true), tile("Duration de Macaulay", nf(b.mac, 2) + " años", "Modificada " + nf(b.mod, 2)), tile("Convexidad", nf(b.conv, 2), ""), tile("Cambio de precio si la tasa sube " + nf(dy, 2) + " pp", sg(exact, 2) + "%", "Duration y convexidad: " + sg(approx, 2) + "%")].join("");
      chart("boCh", { type: "line", data: { labels: b.curve.map(z => nf(z.y, 1)), datasets: [ds("Precio", b.curve.map(z => z.p), 0), ds("Aproximación por duration", b.curve.map(z => b.P * (1 - b.mod * (z.y - o.ytm) / 100)), 1, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Tasa interna de retorno (%)" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "Precio" } } } } });
    }
    document.querySelectorAll("#finBo input").forEach(i => i.addEventListener("input", boRun)); $("boF").addEventListener("change", boRun);
    return { boRun };
  };

  /* ======================================================================================================================
     menu · menú de Mercados: pestaña actual y registro de cada vista (las finanzas teóricas las toma Simulación) · antes app2.js (FINANZAS)
     ====================================================================================================================== */
  ETAPAS.menu = function (c) {
    const { A, sub, boRun, pfRun, ddRun, stRun } = c;
    let finCur = "bo";
    const FINR = { bo: boRun, pf: pfRun, dd: ddRun, st: stRun }, FINB = { bo: "finBo", pf: "finPf", dd: "finDd", st: "finSt" };
    sub("finSub", FINB, FINR, () => finCur, v => finCur = v);
    A.MODS.finanzas = () => FINR[finCur]();
    A.FINR = FINR; A.FINB = FINB;
  };

  /* ======================================================================================================================
     curva · curva de tasas, futuros y su registro · antes app3.js (FINANZAS: CURVA DE TASAS Y FUTUROS)
     ====================================================================================================================== */
  ETAPAS.curva = function (c) {
    const { $, A, E, chart, ds, esc, nf, sg, tile } = c;
    const MK = window.ECO_MERC;
    const fitLog = (pts) => { const o = E.ols(pts.map(r => r.y), pts.map(r => [1, Math.log(1 + r.x)]), { se: "clasico" }); return o ? (x => o.b[0] + o.b[1] * Math.log(1 + x)) : (() => null); };
    const dDays = (a, b) => Math.round((Date.parse(b + (b.length === 7 ? "-15" : "")) - Date.parse(a)) / 864e5);
    const fdt0 = x => x ? String(x).slice(0, 10).split("-").reverse().join("/") : "–";
    function curRun() {
      const MK = window.ECO_MERC, d0 = MK.fechaBonos;
      // Tasa fija: LECAP y BONCAP son cero cupón, así que su TIR efectiva anual es la tasa de contado a su plazo
      const fx = MK.fija.map(r => ({ t: r[0], x: dDays(d0, r[1]) / 365, y: r[3], md: r[4] })), xMin = Math.min(...fx.map(z => z.x)), xMax = Math.max(...fx.map(z => z.x));
      // v79 (auditoría técnica v78, R02): las tasas a plazo constante, su diferencia, la inflación implícita y el retorno cubierto usan
      // la interpolación lineal entre bonos, la misma del historial (actualizar_mercado.py) y del Monitor, solo dentro del rango. El
      // ajuste logarítmico queda como curva descriptiva del gráfico, rotulada como tal.
      const pts = fx.map(z => [z.x, z.y]).sort((a, b) => a[0] - b[0]);
      const fLin = x => { if (pts.length < 2 || x < pts[0][0] || x > pts[pts.length - 1][0]) return null;
        for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; if (x0 <= x && x <= x1) return x1 > x0 ? y0 + (y1 - y0) * (x - x0) / (x1 - x0) : y0; } return null; };
      const fF0 = fitLog(fx), fF = fLin;
      // CER: plazo equivalente = duration de Macaulay = duration modificada × (1 + TIR); se excluyen plazos menores a 0,05 años
      const cer = MK.cer.map(r => ({ t: r[0], x: r[4] * (1 + r[3] / 100), y: r[3], md: r[4] })), fC0 = fitLog(cer.filter(z => z.md >= 0.05));
      const sc = (title, xt) => ({ x: { title: { display: true, text: xt } }, y: { title: { display: true, text: title } } });
      const tt = xt => ({ tooltip: { callbacks: { label: c => (c.raw.t ? c.raw.t + ": " : "") + nf(c.raw.y, 1) + "% · " + xt + " " + nf(c.raw.x, 2) } } });
      const line = (f, a, b) => Array.from({ length: 31 }, (_, i) => { const x = a + (b - a) * i / 30; return { x, y: f(x) }; });
      chart("ycC1", { type: "scatter", data: { datasets: [ds("LECAP y BONCAP", fx.map(z => ({ x: z.x, y: z.y, t: z.t })), 0, { pointRadius: 5 }), ds("Ajuste logarítmico (descriptivo, dentro del rango)", line(fF0, xMin, xMax), 3, { showLine: true, pointRadius: 0, borderDash: [5, 4] })] }, options: { plugins: tt("plazo"), scales: sc("TIR (% efectiva anual)", "Plazo al vencimiento (años)") } });
      chart("ycC2", { type: "scatter", data: { datasets: [ds("BONCER", MK.cer.map(r => ({ x: r[4], y: r[3], t: r[0] })), 2, { pointRadius: 5 })] }, options: { plugins: tt("duration"), scales: sc("TIR real (%)", "Duration modificada (años)") } });
      // v30: los Bonares y Globales del canje 2020 se calculan automáticamente con la rueda de cada día (MK.soberanos); la foto manual
      // queda solo para los bonos sin flujos cargados (AO27, AO28, AO29, AN29), rotulada con su fecha
      const SB = MK.soberanos && MK.soberanos.filas || [], enAuto = new Set(SB.map(r => r[0])), manual = MK.bonares.concat(MK.globales).filter(r => !enAuto.has(r[0]));
      const glo = SB.length ? SB.filter(r => r[1] === "Nueva York") : MK.globales, bon = SB.length ? SB.filter(r => r[1] !== "Nueva York") : MK.bonares;
      chart("ycC3", { type: "scatter", data: { datasets: [ds("Globales (ley Nueva York)" + (SB.length ? ", rueda del " + fdt0(MK.soberanos.rueda) : ""), glo.map(r => ({ x: r[4], y: r[3], t: r[0] })), 0, { pointRadius: 5 }), ds("Bonares (ley argentina)" + (SB.length ? ", rueda del " + fdt0(MK.soberanos.rueda) : ""), bon.map(r => ({ x: r[4], y: r[3], t: r[0] })), 1, { pointRadius: 5, pointStyle: "rectRot" })]
        .concat(SB.length && manual.length ? [ds("Otros Bonares, foto manual del " + fdt0(MK.fechaManual), manual.map(r => ({ x: r[4], y: r[3], t: r[0] })), 4, { pointRadius: 5, pointStyle: "triangle" })] : []) }, options: { plugins: tt("duration"), scales: sc("TIR en dólares (%)", "Duration modificada (años)") } });
      // Futuros: depreciación al vencimiento y tasas equivalentes. Revisión v27 (153): con un spot de otra rueda no se calcula
      // la depreciación, y el retorno cubierto exige tasa fija y futuros de fechas compatibles.
      const CM = E.compatMercado(MK), fdt = x => x ? String(x).slice(0, 10).split("-").reverse().join("/") : "No disponible";
      const S0 = MK.spot, df = MK.fechaFut, rows = MK.fut.map(([c, v, p, oi], i) => {
        const n = dDays(df, v), prevP = i ? MK.fut[i - 1][2] : S0, prevN = i ? dDays(df, MK.fut[i - 1][1]) : 0, fxr = fF(dDays(d0, v) / 365);
        const fr = E.futRow(p, S0, n), okD = !CM.devaluacion;
        return { c, v, n, p, oi, dev: okD ? fr.dev : null, tna: okD ? fr.tna : null, tea: okD ? fr.tea : null, mdev: i || okD ? (p / prevP - 1) * 100 : null, mdays: n - prevN, rem: MK.remTC[v.slice(0, 7)] ?? null, fx: fxr, usd: fxr != null && !CM.cubierto && okD ? E.coveredUSD(fxr, fr.dev, n) : null };
      });
      A.FUT_ROWS = rows; A.pintarFuturos();
      $("ycCubMsg").innerHTML = CM.cubierto ? `<p class="msg aviso">El retorno cubierto no se calcula: ${esc(CM.cubierto)}.</p>` : CM.devaluacion ? `<p class="msg aviso">La depreciación implícita no se calcula: ${esc(CM.devaluacion)}.</p>` : "";
      const labs = rows.map(r => r.c.replace("DLR/", ""));
      chart("ycC4", { type: "line", data: { labels: labs, datasets: [ds("Futuro, precio de ajuste ($)", rows.map(r => r.p), 0, { pointRadius: 3 }), ds("Expectativa REM, promedio del mes ($)", rows.map(r => r.rem), 7, { borderColor: "#111", backgroundColor: "#111", showLine: false, pointRadius: 5, pointStyle: "rectRot" })] }, options: { scales: { y: { title: { display: true, text: "$ por dólar" } } } } });
      // Inflación implícita: tasa fija al plazo equivalente del BONCER contra su TIR real (solo dentro del rango y con fechas compatibles)
      const be = CM.breakeven ? [] : cer.map(z => { const f = fF(z.x); return f == null ? null : { t: z.t, x: z.x, tr: z.y, fx: f, be: ((1 + f / 100) / (1 + z.y / 100) - 1) * 100 }; }).filter(Boolean);
      $("ycBeMsg").innerHTML = CM.breakeven ? `<p class="msg aviso">No se calcula: ${esc(CM.breakeven)}.</p>` : "";
      $("ycBe").tBodies[0].innerHTML = be.map(z => `<tr><td>${z.t}</td><td>${nf(z.x, 2)}</td><td>${nf(z.tr, 1)}</td><td>${nf(z.fx, 1)}</td><td>${nf(z.be, 1)}</td></tr>`).join("");
      const be6 = be.filter(z => z.x >= 0.3 && z.x <= 0.6), beAvg = be6.length ? be6.reduce((a, z) => a + z.be, 0) / be6.length : null, xAvg = be6.length ? be6.reduce((a, z) => a + z.x, 0) / be6.length : null;
      // Expectativa REM a horizonte comparable: los 2 meses que releva mes a mes y, después, el equivalente mensual de su expectativa a 12 meses
      const RB = A.REMB, mE = Math.pow(1 + RB.e12 / 100, 1 / 12) - 1, remH = xAvg ? (() => { const m = Math.round(xAvg * 12); let g = 1; for (let i = 0; i < m; i++) g *= 1 + (i < RB.m.length ? RB.m[i] / 100 : mE); return (Math.pow(g, 12 / m) - 1) * 100; })() : null;
      const dec = rows[0], last = rows[rows.length - 1], gdL = MK.soberanos && MK.soberanos.filas ? MK.soberanos.filas.filter(r => r[1] === "Nueva York") : MK.globales, gdAvg = gdL.reduce((a, r) => a + r[3], 0) / gdL.length;
      const H = MK.historia || [], fh = H[H.length - 1] || {};
      // Revisión v27 (152): tasas a plazo constante solo dentro del rango con bonos; fuera, «No disponible»
      const tc = (m, x) => fF(x) != null ? nf(fF(x), 1) + "%" : "No disponible";
      // la diferencia se calcula con las tasas sin redondear, de los mismos bonos de esta rueda
      const l3 = fLin(0.25), l6 = fLin(0.5), l12 = fLin(1);
      const pend = l12 != null && l3 != null ? { v: l12 - l3, l: "12 y 3 meses" } : l6 != null && l3 != null ? { v: l6 - l3, l: "6 y 3 meses" } : null;
      const plazoMax = Math.round(xMax * 12 * 10) / 10;
      const tPend = pend ? tile("Pendiente de la curva en pesos", (pend.v >= 0 ? "+" : "") + nf(pend.v, 2) + " pp", `Tasa fija a ${pend.l.split(" y ")[0]} meses menos la de 3 meses.` + (l12 == null ? ` Sin dato a 12 meses: la curva llega a ${nf(plazoMax, 1)}.` : "") + " " + (pend.v > 1.5 ? "Los rendimientos suben con el plazo." : pend.v < -1.5 ? "Los plazos cortos rinden más." : "Rendimientos similares entre plazos."))
        : tile("Pendiente de la curva en pesos", "No disponible", "Faltan bonos para cubrir los plazos de 3 y 6 meses.");
      // v81 (auditoría técnica v80): el plazo se cuenta desde la rueda del precio; si el contrato ya venció a la fecha de hoy, se dice
      const hoyAR = E.fechaAR ? E.fechaAR(new Date().toISOString()) : new Date().toISOString().slice(0, 10), vencido = d => d.v && hoyAR > d.v;
      const tDev = d => (d.dev != null ? "Depreciación al vencimiento " + sg(d.dev, 2) + "% en " + d.n + (d.n === 1 ? " día" : " días") : "Depreciación no disponible (spot de otra rueda)")
        + (vencido(d) ? ", contados desde la rueda del " + fdt(df) + ". El contrato venció el " + fdt(d.v) + ": es el precio de ajuste de esa rueda" : d.n <= 3 ? ", a " + d.n + (d.n === 1 ? " día" : " días") + " del vencimiento en la rueda del " + fdt(df) : "");
      const nomFut = d => "Dólar futuro " + d.c.replace("DLR/", "") + (vencido(d) ? " (vencido)" : "");
      $("ycTiles").innerHTML = [tile("Tasa fija a 3 meses", tc(3, 0.25) + (fF(0.25) != null ? " TEA" : ""), "Plazo constante, interpolado linealmente entre los bonos vecinos (como el historial y el Monitor). A 6 meses: " + tc(6, 0.5) + "; a 12 meses: " + tc(12, 1)),
        tPend,
        tile("Inflación implícita a 4-7 meses", beAvg != null ? nf(beAvg, 1) + "% anual" : "No disponible", beAvg != null && remH != null ? "Expectativa REM a horizonte comparable: " + nf(remH, 1) + "% anual" : CM.breakeven ? "Tasa fija y CER de fechas distintas" : ""),
        tile(nomFut(dec), "ARS " + nf(dec.p, 1), tDev(dec)),
        tile(nomFut(last), "ARS " + nf(last.p, 0), last.tea != null ? tDev(last) + " (TEA " + nf(last.tea, 1) + "%)" : tDev(last)),
        tile("TIR promedio de los Globales", nf(gdAvg, 1) + "%", "Bonos en dólares, ley Nueva York" + (MK.soberanos ? ", rueda del " + fdt(MK.soberanos.rueda) : ", foto manual")),
        // v78: dos tarjetas más para completar la fila: el riesgo país y la BADLAR, las referencias de la renta fija en dólares y en pesos
        // el riesgo país, con el dato diario (el mismo de Indicadores clave y del Monitor) si está; si no, el último mensual
        ...(E.tarjetaRiesgoDiario && E.tarjetaRiesgoDiario() ? [E.tarjetaRiesgoDiario()] : []),
        ...[["embi", "Riesgo país (EMBI)", v => nf(v, 0) + " pb", "Sobretasa de los bonos argentinos en dólares sobre los del Tesoro de EE. UU. (JP Morgan)"],
          ["badlar", "Tasa BADLAR de bancos privados", v => nf(v, 1) + "% TNA", "Plazos fijos de más de $1.000 millones a 30 días, la referencia de la tasa en pesos"]].filter(([k]) => k !== "embi" || !(E.tarjetaRiesgoDiario && E.tarjetaRiesgoDiario())).map(([k, n, f, d]) => {
          const S = (window.APP.SR || {}).S || {}, x = S[k], ix = window.APP.SR.idx; if (!x) return tile(n, "No disponible", d);
          let i = x.v.length - 1; while (i >= 0 && x.v[i] == null) i--;
          return i < 0 ? tile(n, "No disponible", d) : tile(n + ", " + E.lab(ix[i]), f(x.v[i]), d + ".");
        })].join("");
      // v79: el riesgo país diario se completa al llegar el dato (antes quedaba en «Consultando último dato disponible»)
      if (E.actualizarRiesgoDiario) E.actualizarRiesgoDiario().catch(() => {});
      $("ycDolTiles").innerHTML = [tile("Dólar mayorista (spot)", "ARS " + nf(S0, 1), "Comunicación A3500 del " + fdt(MK.spotFecha)), tile(nomFut(dec), "ARS " + nf(dec.p, 1), tDev(dec)), tile(nomFut(last), "ARS " + nf(last.p, 0), tDev(last))].join("");
      $("ycFechas").innerHTML = `<span>Tasa fija: <b>rueda del ${fdt(d0)}</b></span><span>CER: <b>${fdt(MK.fechaManual || d0)}</b> (manual)</span><span>Soberanos en dólares: <b>${MK.soberanos ? "rueda del " + fdt(MK.soberanos.rueda) : fdt(MK.fechaManual || d0) + " (manual)"}</b></span><span>Dólar futuro: <b>rueda del ${fdt(df)}</b></span><span>Spot: <b>${fdt(MK.spotFecha)}</b></span>`;
      // v77 · UX10: cada bloque de Renta fija lleva su fecha de rueda, su moneda y el tipo de dato, para no tener que volver arriba
      { const sob = MK.soberanos ? "rueda del " + fdt(MK.soberanos.rueda) : fdt(MK.fechaManual || d0) + ", carga manual", cer = fdt(MK.fechaManual || d0) + ", carga manual";
        const RF = [["Pendiente de rendimientos", "Serie diaria desde la actualización automática · pesos · tasa fija"], ["Soberanos en dólares", sob[0].toUpperCase() + sob.slice(1) + " · dólares · TIR anual"], ["Curva en pesos a tasa fija", "Rueda del " + fdt(d0) + (MK.fijaAuto ? "" : ", carga manual") + " · pesos · TEA"], ["Curva en pesos ajustada por CER", "Precios del " + cer + " · pesos ajustados por CER · TIR real"], ["Curva en dólares", sob[0].toUpperCase() + sob.slice(1) + " · dólares MEP · TIR"], ["Inflación implícita", "Tasa fija del " + fdt(d0) + " y CER del " + cer + " · pesos · cálculo propio"]];
        document.querySelectorAll("#finanzas .card > h3").forEach(h => { const x = RF.find(([p]) => h.textContent.trim().startsWith(p)); if (!x) return;
          let p = h.parentElement.querySelector(":scope > .rf-fecha");
          if (!p) { p = document.createElement("p"); p.className = "rf-fecha small"; h.after(p); } p.textContent = x[1]; }); }
      $("ycHistBox").hidden = H.length < 2;
      if (H.length >= 2) chart("ycC5", { type: "line", data: { labels: H.map(h => fdt(h.fecha)), datasets: [ds("Tasa fija a 3 meses (TEA %)", H.map(h => h.t3), 0), ds("Tasa fija a 6 meses (TEA %)", H.map(h => h.t6), 1), ds("Pendiente 6−3 meses (pp)", H.map(h => h.pendiente_6_3), 3, { yAxisID: "y1", borderDash: [5, 4] })] }, options: { scales: { y: { title: { display: true, text: "% anual" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "pp" } } } } });
      // Revisión v27 (150): la fecha del precio es la de la rueda, no la de la descarga; una foto vieja no se presenta como del día
      const age = Math.max(0, Math.floor((Date.now() - Date.parse(MK.fechaFut)) / 864e5)), ageB = Math.max(0, Math.floor((Date.now() - Date.parse(d0)) / 864e5));
      const vieja = Math.max(age, ageB) > 7;
      $("ycAge").className = vieja ? "msg aviso" : "msg info";
      // Revisión 14: «datos al cierre», «última rueda disponible» y «carga manual» se distinguen; el calendario provisional se declara
      const prov = (MK.calendario && MK.calendario.provisionales || []).join(", ");
      $("ycAge").innerHTML = `<b>Tasa fija:</b> datos al cierre de la rueda del ${fdt(d0)} (${MK.fijaAuto ? "última rueda disponible en la actualización automática" : "carga manual"}). <b>Curva CER:</b> carga manual del ${fdt(MK.fechaManual || d0)}. <b>Soberanos en dólares:</b> ${MK.soberanos ? "cierre de la rueda del " + fdt(MK.soberanos.rueda) + " (actualización automática)" : "carga manual del " + fdt(MK.fechaManual || d0)}. <b>Dólar futuro:</b> precios de ajuste de la rueda del ${fdt(df)} (A3 Mercados). <b>REM:</b> encuesta de ${esc(A.REMB.enc)}, no es una cotización.`
        + (prov ? ` Las TIR se calculan con liquidación T+1 hábil y pago el hábil siguiente si vence en feriado; para ${esc(prov)} el calendario es provisional (faltan los días no laborables turísticos), por eso no figuran como certificadas.` : "")
        + (vieja ? ` <b>Los precios tienen ${Math.max(age, ageB)} días: no son cotizaciones vigentes.</b>` : "");
      $("ycMsg").innerHTML = `<details class="meto"><summary>Metodología</summary><p class="small">La TIR de cada LECAP y BONCAP se calcula con su pago final verificado y liquidación al día hábil siguiente de la rueda. Las tasas a 3, 6 y 12 meses se interpolan con el ajuste TIR = a + b·ln(1 + plazo) solo dentro del rango de plazos con bonos. La inflación implícita es (1 + tasa fija)/(1 + tasa real) − 1: incluye primas por riesgo inflacionario y por liquidez, y el CER ajusta con unos 2 meses de rezago respecto del IPC. La depreciación implícita en los futuros incluye una prima de riesgo y el costo de cobertura: no es un pronóstico.</p></details>`;
    }
    /* Revisión v27 (UX-33): tabla de futuros configurable. Por defecto: contrato, precio, depreciación al vencimiento, TEA y
       expectativa REM del mes; el resto de las columnas se agrega a pedido, se ordena con el encabezado y se exporta a CSV. */
    const FCOL = [
      { k: "c", t: "Contrato", base: true, txt: r => r.c },
      { k: "v", t: "Vencimiento", txt: r => r.v.split("-").reverse().join("/") },
      { k: "n", t: "Días", num: 0 },
      { k: "p", t: "Precio de ajuste (ARS)", base: true, num: 1 },
      { k: "dev", t: "Depreciación al vencimiento (%)", base: true, num: 2 },
      { k: "tna", t: "TNA equivalente (%)", num: 1 },
      { k: "tea", t: "TEA equivalente (%)", base: true, num: 1 },
      { k: "mdev", t: "Depreciación desde el contrato anterior (%)", num: 2 },
      { k: "rem", t: "Expectativa REM del mes (ARS, encuesta de " + A.REMB.enc + ")", base: true, num: 0 },
      { k: "fx", t: "Tasa fija al mismo plazo (TEA %)", num: 1 },
      { k: "usd", t: "Retorno de tasa fija cubierta, en dólares (%)", num: 2 }];
    const fcOn = new Set(FCOL.filter(c => c.base).map(c => c.k)); let fcSort = null;
    $("ycColsBox").innerHTML = FCOL.filter(c => !c.base).map(c => `<label class="row" style="gap:6px"><input type="checkbox" data-fc="${c.k}"> ${esc(c.t)}</label>`).join("");
    $("ycColsBox").addEventListener("change", e => { const k = e.target.dataset.fc; if (!k) return; e.target.checked ? fcOn.add(k) : fcOn.delete(k); A.pintarFuturos(); });
    const fcVal = (c, r) => c.txt ? c.txt(r) : r[c.k] == null ? "No disponible" : nf(r[c.k], c.num);
    A.pintarFuturos = () => {
      const cols = FCOL.filter(c => fcOn.has(c.k)), rows = (A.FUT_ROWS || []).slice();
      if (fcSort) rows.sort((a, b) => { const x = a[fcSort.k], y = b[fcSort.k]; return (x == null) - (y == null) || (x < y ? -1 : x > y ? 1 : 0) * fcSort.d; });
      $("ycTab").tHead.innerHTML = "<tr>" + cols.map(c => `<th data-fs="${c.k}" style="cursor:pointer${c.txt ? ";text-align:left" : ""}" aria-sort="${fcSort && fcSort.k === c.k ? (fcSort.d > 0 ? "ascending" : "descending") : "none"}">${esc(c.t)}${fcSort && fcSort.k === c.k ? (fcSort.d > 0 ? " ▲" : " ▼") : ""}</th>`).join("") + "</tr>";
      $("ycTab").tBodies[0].innerHTML = rows.map(r => "<tr>" + cols.map(c => `<td${c.txt ? ' style="text-align:left"' : ""}>${esc(fcVal(c, r))}</td>`).join("") + "</tr>").join("");
    };
    $("ycTab").addEventListener("click", e => { const th = e.target.closest("th[data-fs]"); if (!th) return; const k = th.dataset.fs; k === "c" ? fcSort = null : fcSort = { k, d: fcSort && fcSort.k === k ? -fcSort.d : 1 }; A.pintarFuturos(); });
    $("ycCsv").addEventListener("click", () => {
      const MK = window.ECO_MERC, cols = FCOL, q = v => /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      const csv = ["# Dólar futuro, precios de ajuste de la rueda del " + MK.fechaFut.split("-").reverse().join("/") + "; spot " + (MK.spotFecha || "sin fecha") + "; fuente: " + MK.fuenteFut,
        cols.map(c => q(c.t)).join(";"), ...(A.FUT_ROWS || []).map(r => cols.map(c => q(c.txt ? c.txt(r) : r[c.k] == null ? "" : String(+r[c.k].toFixed(c.num + 2)).replace(".", ","))).join(";"))].join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = "dolar_futuro_" + MK.fechaFut + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    Object.assign(A.FINR, { cur: curRun, rf: curRun, dol: curRun }); Object.assign(A.FINB, { cur: "finCur", rf: "finRf", dol: "finDol" });
  };

  /* ======================================================================================================================
     conversor · conversor de tasas · antes app8.js (después del Explorador, que está en datos.js)
     ====================================================================================================================== */
  ETAPAS.conversor = function (c) {
    const { $, A, E, S, chart, ds, esc, idx, nf, sg, tile } = c;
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
  };

  /* ======================================================================================================================
     estrategias · «Estrategias y calculadoras» (carry, conversor y bonos) y menú de Mercados · antes app14.js (sección 1)
     ====================================================================================================================== */
  ETAPAS.estrategias = function (c) {
    const { A, $, carRun } = c;
    // Mercados y finanzas: coyuntura financiera primero, carry y conversor con la calculadora de bonos
    const boRun = A.FINR.bo, ctRun = A.FINR.tas, teor = { pf: A.FINR.pf, dd: A.FINR.dd, st: A.FINR.st };
    for (const k of ["bo", "pf", "dd", "st"]) { delete A.FINR[k]; delete A.FINB[k]; }
    // v27 (UX-32): carry, conversor y calculadora de bonos quedan en «Estrategias y calculadoras», con un selector interno
    delete A.FINR.tas; delete A.FINB.tas;
    const EST = { car: ["estCar", carRun], ct: ["estCt", ctRun], bo: ["estBo", boRun] };
    const estRun = () => { const b = $("estSeg").querySelector('[aria-pressed="true"]'), k = b ? b.dataset.e : "car"; for (const x in EST) $(EST[x][0]).hidden = x !== k; EST[k][1](); };
    $("estSeg").addEventListener("click", e => { const b = e.target.closest("button[data-e]"); if (!b) return; $("estSeg").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); estRun(); });
    Object.assign(A.FINR, { est: estRun }); Object.assign(A.FINB, { est: "finEst" });
    A.MODS.finanzas = () => { const b = $("finSub").querySelector('[aria-pressed="true"]'); A.FINR[b ? b.dataset.v : "cur"](); };
    return { teor };
  };

  /* ======================================================================================================================
     dolar · dólar en vivo e histórico, soberanos en dólares y acciones · antes app17.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.dolar = function () {
    // v30 · Mercados: dólar en vivo e histórico, soberanos en dólares y acciones (pedido del usuario sobre la versión 29).
    // La cotización en vivo se consulta a DolarApi desde el navegador al abrir la página y con «Actualizar» (sin consultas en bucle,
    // como pide la fuente); si no responde, se muestra la foto de la última actualización automática con su hora. El histórico
    // diario, la TIR diaria de los soberanos y los cierres de acciones están en cotizaciones.js, que se carga al entrar a Mercados.
    const A = window.APP, { E, $, esc, nf, chart, ds, tile } = A;
    const MK = () => window.ECO_MERC || {};
    const sg = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : "") + nf(v, d);
    const fdt = f => f ? String(f).slice(0, 10).split("-").reverse().join("/") : "–";
    const CASAS = E.COT_CASAS, CL = CASAS.map(c => c.k);
    const VIVO_URL = "https://dolarapi.com/v1/dolares", CLAVE = "ecoarg_dolar_vivo_v1", VIGENCIA = 5 * 60e3, MIN_REFRESCO = 60e3;

    /* ---------- consulta en vivo con caché corta y respaldo ---------- */
    const V = { datos: null, hora: null, origen: null, error: null, consultando: false, oyentes: [] };
    A.dolarVivo = V;
    const avisar = () => V.oyentes.forEach(f => { try { f(); } catch (e) { /* una vista que falla no corta a las demás */ } });
    const respaldo = () => { const h = MK().dolarHoy; if (h && h.casas) { V.datos = E.vivoDolar(h.casas); V.hora = h.descarga; V.origen = "foto"; } };
    V.cargar = async function (forzar) {
      const ahora = Date.now();
      if (!forzar) {
        try { const c = JSON.parse(localStorage.getItem(CLAVE) || "null"); if (c && ahora - c.t < VIGENCIA && Array.isArray(c.lista)) { V.datos = E.vivoDolar(c.lista); V.hora = new Date(c.t).toISOString(); V.origen = "vivo"; V.error = null; avisar(); return; } } catch (e) { /* almacenamiento no disponible */ }
      }
      if (V.consultando || (V.ultimaConsulta && ahora - V.ultimaConsulta < MIN_REFRESCO && V.origen === "vivo")) return;
      V.consultando = true; V.ultimaConsulta = ahora; avisar();
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
        const r = await fetch(VIVO_URL, { signal: ctl.signal, cache: "no-store", credentials:"omit", referrerPolicy:"no-referrer", redirect:"error" }); clearTimeout(to);
        if (!r.ok) throw new Error("respuesta " + r.status);
        const lista = await r.json(), d = E.vivoDolar(lista);
        if (Object.keys(d).length < 4) throw new Error("respuesta incompleta");
        V.datos = d; V.hora = new Date().toISOString(); V.origen = "vivo"; V.error = null;
        try { localStorage.setItem(CLAVE, JSON.stringify({ t: Date.now(), lista })); } catch (e) { /* sin almacenamiento */ }
      } catch (e) {
        V.error = e.name === "AbortError" ? "la fuente no respondió en 8 segundos" : /failed to fetch|networkerror|load failed/i.test(String(e.message || e)) ? "sin conexión con la fuente" : String(e.message || e);
        if (!V.datos || V.origen !== "vivo") respaldo(); else V.origen="ultimo";
      } finally { V.consultando = false; avisar(); }
    };
    respaldo();

    /* ---------- carga diferida de cotizaciones.js ---------- */
    let promCot = null;
    A.cargarCot = () => promCot || (promCot = new Promise((ok, mal) => {
      if (window.ECO_COT) return ok(window.ECO_COT);
      const s = document.createElement("script"), h = ((window.ECO_MANIF || {}).archivos || {})["cotizaciones.js"];
      s.src = "cotizaciones.js" + (h ? "?v=" + String(h).slice(0, 10) : ""); s.async = true;
      s.onload = () => window.ECO_COT ? ok(window.ECO_COT) : mal(new Error("archivo vacío"));
      s.onerror = () => { promCot = null; mal(new Error("no se pudo cargar cotizaciones.js")); };
      document.head.appendChild(s);
    }));
    const COT = () => window.ECO_COT || null;

    const lineaEstado = () => {
      const h = V.hora ? E.horaAR(V.hora) : null;
      if (V.consultando) return "Consultando cotizaciones…";
      // v84 (auditoría 14): una línea con el momento de la consulta; de cuándo es cada precio lo dice la primera línea de su ficha
      if (V.origen === "vivo") return `Consulta en vivo a DolarApi · ${esc(E.horaAR(V.hora, false))} h (hora de Argentina). Cada ficha dice de cuándo es su precio.`;
      if (V.origen === "ultimo") return `<b>Consulta fallida.</b> Se conservan los últimos valores recibidos. ${esc(V.error||"")}`;
      if (V.origen === "foto" && V.error) return `<b>No se pudo consultar en vivo (${esc(V.error)}).</b> Se muestra la foto de la actualización automática del ${esc(h || "–")}.`;
      if (V.origen === "foto") return `Se muestra la foto de la actualización automática del ${esc(h || "–")}. Tocá «Actualizar» para consultar en vivo.`;
      return "Sin cotizaciones disponibles.";
    };
    const dato = k => { const d = V.datos && V.datos[k]; return E.ultimoDolar(COT(), k, d); };
    const brechaCon = (k, ref) => { const a = dato(k), b = dato(ref); return E.brechaComparable(a,b); };

    /* ---------- Panorama: franja con el dólar del momento ---------- */
    function pintarFranja() {
      const box = $("coyDolar"); if (!box) return;
      const it = ["oficial", "bolsa", "contadoconliqui", "blue", "mayorista"].map(k => {
        const d = dato(k); if (!d) return "";
        const nom = k === "oficial" ? "Oficial BNA" : k === "bolsa" ? "MEP" : k === "contadoconliqui" ? "CCL" : E.COT_NOMBRE(k);
        const br = k === "mayorista" || k === "oficial" ? null : brechaCon(k, "mayorista");
        return `<span class="dch"><span class="l">${esc(nom)}</span><b>$${nf(d.venta, d.venta < 100 ? 2 : 0)}</b>${br != null ? `<small>brecha ${sg(br, 1)}%</small>` : ""}</span>`;
      }).join("");
      const h = V.origen === "vivo" ? "en vivo, " + E.horaAR(V.hora, false) + " h" : V.origen === "foto" ? "foto del " + (E.horaAR(V.hora) || "–") : "";
      // v34: franja de cotizaciones que corre de izquierda a derecha (se detiene al pasar el mouse y queda quieta si el sistema pide
      // menos movimiento). La copia que cierra el lazo de la animación está oculta para lectores de pantalla.
      box.innerHTML = it ? `<div class="dbar cinta ${V.origen === "vivo" ? "vivo" : "foto"}"><span class="dt">Dólar hoy<span class="est"><i aria-hidden="true"></i>${esc(h)}</span></span><div class="pista" tabindex="0" aria-label="Cotizaciones del dólar"><div class="rollo"><div class="tramo">${it}</div><div class="tramo eco" aria-hidden="true">${it}</div></div></div><button class="lnk" id="coyDolarIr">Cotizaciones y gráfico histórico</button></div>` : "";
      const b = $("coyDolarIr"); if (b) b.onclick = () => A.irFinanzas("cot");
    }
    A.irFinanzas = v => { location.hash = "#finanzas"; setTimeout(() => { const b = document.querySelector(`#finSub button[data-v="${v}"]`); if (b) b.click(); }, 30); };

    /* ---------- Mercados > Dólar hoy ---------- */
    const RANGOS = ["1M", "3M", "6M", "1A", "2A", "5A", "MAX"];
    const DC = { rango: "1A", modo: "niv", casas: new Set(["oficial", "bolsa", "contadoconliqui", "blue"]) };
    function tarjetasDolar() {
      const C0 = COT();
      // v78: el detalle va como lista (compra, variación, brecha y estado con la hora debajo), como pidió la dirección
      const li = (x, cls) => `<li${cls ? ` class="${cls}"` : ""}>${x}</li>`, lista = xs => `<ul class="t-lista">${xs.filter(Boolean).join("")}</ul>`;
      const out = CASAS.map(c => {
        const d = dato(c.k); if (!d) return tile(esc(c.n), "No disponible", "");
        const vd = E.variacionDia(C0, c.k, d);
        const br = c.k === "mayorista" ? null : brechaCon(c.k, "mayorista");
        const hora = d.origen === "vivo" && d.hora ? "Informado " + E.horaAR(d.hora) : fdt(d.fecha);
        // v84 (auditoría 14): el estado del precio (en vivo, cierre o respaldo) y su fecha van primero, junto al precio
        const det = lista([li(`<b>${esc(d.origen === "vivo" && V.origen === "foto" ? "Copia de respaldo" : E.estadoCotizacion(d))}</b><span class="t-sub">${esc(hora)}</span>`, "t-estado"), d.compra ? li("<b>Compra $" + nf(d.compra, 2) + "</b>") : "", vd ? li(esc(`${sg(vd.var, 2)}% contra el cierre del ${fdt(vd.fechaPrevio)}`)) : "",
          br != null ? li(`<b>Brecha con el mayorista</b> <span class="t-acento t-brecha">${esc(sg(br, 1))}%</span>`) : ""]);   // v81 (N07): mismo origen que el Monitor
        return tile(esc(c.n), "$" + nf(d.venta, 2) + ' <span class="v-tipo">venta</span>', det, c.k === "oficial");   // v80 (V10): el precio dice que es el de venta
      });
      // v78: tres tarjetas más para completar la fila: canje entre el contado con liquidación y el MEP, el primer dólar futuro y el
      // tipo de cambio real multilateral
      const ccl = dato("contadoconliqui"), mep = dato("bolsa");
      if (ccl && mep && ccl.venta > 0 && mep.venta > 0) {
        const canje = (ccl.venta / mep.venta - 1) * 100, mismo = ccl.fecha === mep.fecha;
        out.push(tile("Canje <span class=\"l-par\">(CCL contra MEP)</span>", sg(canje, 2) + "%", lista([li("<b>CCL $" + nf(ccl.venta, 2) + " · MEP $" + nf(mep.venta, 2) + "</b>"), li("Costo de pasar dólares del país al exterior"), li(`<b>${mismo ? "Mismo día" : "Fechas distintas"}</b><span class="t-sub">${esc(fdt(ccl.fecha))}${mismo ? "" : " y " + esc(fdt(mep.fecha))}</span>`)])));
      } else out.push(tile("Canje <span class=\"l-par\">(CCL contra MEP)</span>", "No disponible", ""));
      // el primer contrato con al menos una semana de plazo (el que vence en días no dice mucho de la depreciación esperada)
      const M = MK(), f0 = M.fut && (M.fut.find(r => (Date.parse(r[1]) - Date.parse(M.fechaFut)) / 864e5 >= 7) || M.fut[0]);
      if (f0 && M.spot > 0) {
        const dias = Math.round((Date.parse(f0[1]) - Date.parse(M.fechaFut)) / 864e5), ok = !E.compatMercado(M).devaluacion, fr = ok && dias > 0 ? E.futRow(f0[2], M.spot, dias) : null;
        out.push(tile("Dólar futuro <span class=\"l-par\">(" + esc(String(f0[0]).replace("DLR/", "")) + ")</span>", "$" + nf(f0[2], 2), lista([fr ? li("<b>Depreciación implícita " + esc(sg(fr.dev, 2)) + "%</b>") : li("<b>Depreciación no disponible</b> (mayorista de otra rueda)"), li(esc((dias > 0 ? dias + " días hasta el vencimiento" : "Vence hoy") + (fr && fr.tna != null ? "; TNA " + nf(fr.tna, 1) + "%" : ""))), li(`<b>Precio de ajuste</b><span class="t-sub">Rueda del ${esc(fdt(M.fechaFut))}; mayorista ${esc(fdt(M.spotFecha))}</span>`)])));
      } else out.push(tile("Dólar futuro", "No disponible", "Sin precios de ajuste cargados."));
      const S = A.SR && A.SR.S, it = S && S.itcrm, iU = it ? it.v.map((v, i) => v != null ? i : -1).filter(i => i >= 0).pop() : -1;
      if (iU >= 0) {
        const v = it.v[iU], v12 = iU >= 12 ? it.v[iU - 12] : null, va = v12 ? (v / v12 - 1) * 100 : null;
        out.push(tile("Tipo de cambio real multilateral", nf(v, 1), lista([va != null ? li(`<b>${esc(sg(va, 1))}% en un año</b>`) : "", li("Índice 17/12/2015 = 100; más alto, peso más barato"), li(`<b>Último dato</b><span class="t-sub">${esc(E.lab(A.SR.idx[iU]))} (BCRA)</span>`)])));
      } else out.push(tile("Tipo de cambio real multilateral", "No disponible", ""));
      return out.join("");
    }
    function datosGrafico() {
      const C0 = COT(); if (!C0 || !C0.dolar) return null;
      const casas = CL.filter(k => DC.casas.has(k) || (DC.modo === "brecha" && k === "mayorista"));
      const ult = CL.map(k => { const s = E.serieDolar(C0, k); return s.f[s.f.length - 1]; }).filter(Boolean).sort().pop();
      const al = E.alinearDolar(C0, casas, E.rangoDesde(ult, DC.rango));
      // el valor en vivo de una fecha posterior al último cierre se agrega como último punto, rotulado
      const vivoF = V.origen === "vivo" ? Object.values(V.datos || {}).map(d => d.fecha).filter(Boolean).sort().pop() : null;
      if(V.origen==="vivo"){const maps=Object.fromEntries(casas.map(k=>[k,new Map(al.fechas.map((f,i)=>[f,al.valores[k][i]]))]));const nuevas=new Set(al.fechas);for(const k of casas){const d=V.datos[k];const s=E.serieDolar(C0,k);if(d&&d.fecha&&d.fecha>(s.f.at(-1)||"")&&d.fecha>=(E.rangoDesde(ult,DC.rango)||"")){maps[k].set(d.fecha,d.venta);nuevas.add(d.fecha);}}al.fechas=[...nuevas].sort();casas.forEach(k=>al.valores[k]=al.fechas.map(f=>maps[k].get(f)??null));al.vivo=vivoF;}
      return { al, casas };
    }
    function pintarGrafico() {
      const z = datosGrafico(); if (!z) return;
      const { al } = z, labs = al.fechas.map(f => fdt(f) + (f === al.vivo ? " (en vivo)" : ""));
      const vis = CL.filter(k => DC.casas.has(k) && (DC.modo !== "brecha" || k !== "mayorista"));
      const serie = k => DC.modo === "brecha" ? E.brechaSerie(al.valores[k], al.valores.mayorista) : DC.modo === "b100" ? E.indiceBase100(al.valores[k]) : al.valores[k];
      const yt = DC.modo === "brecha" ? "Brecha con el mayorista (%)" : DC.modo === "b100" ? "Índice, inicio del rango = 100" : "Pesos por dólar (venta)";
      chart("dvC1", { type: "line", data: { labels: labs, datasets: vis.map(k => ds(E.COT_NOMBRE(k), serie(k), CL.indexOf(k))) },
        options: { scales: { x: { ticks: { maxTicksLimit: 8, autoSkip: true } }, y: { title: { display: true, text: yt } } } } });
      $("dvNota").textContent = `${al.fechas.length} días, del ${fdt(al.fechas[0])} al ${fdt(al.fechas[al.fechas.length - 1])}. Fuente del histórico: ArgentinaDatos (cotización de venta de cada día)${al.vivo ? "; incluye valores informados por DolarApi (ver fecha de cada observación)" : ""}. Los días sin operaciones (feriados, fines de semana) no tienen punto.`;
    }
    function pintarCot() {
      $("dvEstado").innerHTML = lineaEstado();
      $("dvTiles").innerHTML = tarjetasDolar();
      $("dvAct").disabled = V.consultando;
      if (!COT()) { $("dvNota").textContent = "Cargando el histórico diario…"; return; }
      pintarGrafico();
    }
    function filasExport() {
      const z = datosGrafico(); if (!z) return null;
      const vis = CL.filter(k => DC.casas.has(k) && (DC.modo !== "brecha" || k !== "mayorista")), al=z.al;
      const valores=Object.fromEntries(vis.map(k=>[k, DC.modo==="brecha"?E.brechaSerie(al.valores[k],al.valores.mayorista):DC.modo==="b100"?E.indiceBase100(al.valores[k]):al.valores[k]]));
      const unidad=DC.modo==="brecha"?"brecha mayorista (%)":DC.modo==="b100"?"índice base 100":"venta ARS/USD";
      const cab=["Fecha"].concat(vis.map(k=>E.COT_NOMBRE(k)+" ("+unidad+")"));
      const filas=al.fechas.map((f,i)=>[f,...vis.map(k=>valores[k][i]??null)]);
      return { cab, filas, al };
    }
    const bajar = (contenido, tipo, nombre) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([contenido], { type: tipo })); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    const num = (v, d) => v == null || !isFinite(v) ? "" : String(+v.toFixed(d)).replace(".", ",");
    function csvDolar() {
      const x = filasExport(); if (!x) return;
      const lin = ["# ECONOMÍA Argentina · dólar diario · fuente: ArgentinaDatos (histórico) y DolarApi (en vivo) · descargado " + new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC", x.cab.join(";")]
        .concat(x.filas.map(r => [fdt(r[0])].concat(r.slice(1).map(v => num(v, 4))).join(";")));
      bajar("﻿" + lin.join("\n"), "text/csv", "dolar_diario.csv");
    }
    function xlsDolar() {
      const x = filasExport(); if (!x || !E.libroXlsx || !E.hojaXlsx) return;
      const datos = [x.cab].concat(x.filas.map(r => [{ d: E.serieExcel(r[0]) }].concat(r.slice(1).map(v => v == null ? null : +v.toFixed(6)))));
      const meta = [["Serie", "Descripción", "Fuente"]].concat(CASAS.map(c => [c.n, c.c, c.k === "oficial" ? "DolarApi y ArgentinaDatos (Ámbito)" : "ArgentinaDatos"]))
        .concat([[], ["Brecha", "Cotización de venta dividida por la del mayorista del mismo día, menos 1", ""], ["Días faltantes", "Sin operaciones ese día: la celda queda vacía, no en cero", ""],
          ["Generado", new Date().toISOString(), "release " + ((window.ECO_META || {}).release || "")]]);
      bajar(E.libroXlsx([["Datos", E.hojaXlsx(datos, 12)], ["Metadatos", E.hojaXlsx(meta, 28)]]), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "dolar_diario.xlsx");
    }
    // PNG con título, rango y fuente sobre fondo blanco
    A.pngGrafico = function (idCanvas, titulo, pie, nombre) {
      const c = $(idCanvas); if (!c) return;
      const W = c.width, H = c.height, k = Math.max(1, W / 900), o = document.createElement("canvas"); o.width = W; o.height = H + Math.round(90 * k);
      const g = o.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height);
      g.fillStyle = "#111"; g.font = `bold ${Math.round(18 * k)}px Manrope, sans-serif`; g.fillText(titulo, 14 * k, 28 * k);
      g.drawImage(c, 0, Math.round(42 * k));
      g.fillStyle = "#555"; g.font = `${Math.round(11 * k)}px Manrope, sans-serif`; g.fillText(pie, 14 * k, H + Math.round(70 * k));
      o.toBlob(b => bajar(b, "image/png", nombre));
    };

    /* ---------- Renta fija: soberanos en dólares ---------- */
    const SOB = { sel: new Set(["GD30", "GD35", "GD41", "AL30"]) };
    function pintarSoberanos() {
      const S = MK().soberanos, box = $("rfSob"); if (!box) return;
      if (!S || !S.filas) { box.innerHTML = '<p class="msg aviso">Todavía no hay una rueda de soberanos procesada automáticamente.</p>'; return; }
      const F = S.filas, gd = F.filter(r => r[1] === "Nueva York"), al = F.filter(r => r[1] !== "Nueva York");
      const prom = a => a.length ? a.reduce((s, r) => s + r[3], 0) / a.length : null;
      $("rfSobTiles").innerHTML = [tile("TIR promedio de los Globales", nf(prom(gd), 1) + "%", "Ley Nueva York, " + gd.length + " bonos"),
        tile("TIR promedio de los Bonares", nf(prom(al), 1) + "%", "Ley argentina, " + al.length + " bonos"),
        tile("Diferencia por legislación", sg(prom(al) - prom(gd), 1) + " pp", "Bonares menos Globales (incluye liquidez y tenedores)"),
        tile("Rueda", fdt(S.rueda), "Cierre en dólares MEP; liquidación T+1")].join("");
      $("rfSobTab").tBodies[0].innerHTML = F.map(r => `<tr><td style="text-align:left"><label class="row" style="gap:6px"><input type="checkbox" data-sob="${esc(r[0])}"${SOB.sel.has(r[0]) ? " checked" : ""}> ${esc(r[0])}</label></td><td style="text-align:left">${esc(String(r[1]).charAt(0).toUpperCase() + String(r[1]).slice(1))}</td><td>${nf(r[2], 2)}</td><td>${nf(r[3], 2)}</td><td>${nf(r[4], 2)}</td><td>${nf(r[5], 1)}</td><td>${nf(r[6], 2)}</td><td>${nf(r[7], 2)}</td><td>${fdt(r[8])}</td><td>${fdt(r[9])}</td></tr>`).join("");
      $("rfSobFuente").textContent = "Fuente: " + S.fuente + ". Flujos por cada 100 de valor nominal original (cupones por tramo y amortizaciones del canje 2020); la paridad es el precio sobre el valor técnico (residual más interés corrido). Los bonos AO27, AO28, AO29 y AN29 siguen en la foto manual del gráfico de abajo.";
      const pts = l => l.map(r => ({ x: r[4], y: r[3], t: r[0] }));
      chart("rfSobC1", { type: "scatter", data: { datasets: [ds("Globales (ley Nueva York)", pts(gd), 0, { pointRadius: 5 }), ds("Bonares (ley argentina)", pts(al), 1, { pointRadius: 5 })] },
        options: { plugins: { tooltip: { callbacks: { label: c => c.raw.t + ": TIR " + nf(c.raw.y, 2) + "% · duration " + nf(c.raw.x, 2) } } }, scales: { x: { title: { display: true, text: "Duration modificada (años)" } }, y: { title: { display: true, text: "TIR (%)" } } } } });
      pintarSobHist();
    }
    function pintarSobHist() {
      const C0 = COT(); if (!C0 || !C0.soberanos) { $("rfSobHistNota").textContent = "Cargando la TIR diaria…"; return; }
      const sel = [...SOB.sel].filter(t => C0.soberanos[t]);
      const S = sel.map(t => E.serieCompacta(C0.base, C0.soberanos[t])), fechas = [...new Set(S.flatMap(s => s.f))].sort();
      const al = S.map(s => { const m = new Map(s.f.map((f, i) => [f, s.v[i]])); return fechas.map(f => m.has(f) ? m.get(f) : null); });
      chart("rfSobC2", { type: "line", data: { labels: fechas.map(fdt), datasets: sel.map((t, i) => ds(t, al[i], i)) }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "TIR (%)" } } } } });
      $("rfSobHistNota").textContent = fechas.length ? `TIR diaria calculada con el cierre de cada rueda, del ${fdt(fechas[0])} al ${fdt(fechas[fechas.length - 1])}. Marcá bonos en la tabla para compararlos.` : "Marcá al menos un bono en la tabla.";
    }

    /* ---------- Mercados > Acciones ---------- */
    const AC = { sel: "GGAL", rango: "1A", usd: false, orden: null };
    function pintarAcciones() {
      const Ac = MK().acciones, Ad = MK().adrs;
      if (!Ac || !Ac.filas) { $("acTiles").innerHTML = ""; $("acMsg").innerHTML = '<p class="msg aviso">Todavía no hay una rueda de acciones procesada automáticamente.</p>'; return; }
      const R = E.resumenPanel(Ac.filas);
      $("acMsg").innerHTML = `<p class="msg info">Panel líder de BYMA: <b>cierre de la rueda del ${fdt(Ac.rueda)}</b>. No son cotizaciones en tiempo real. Fuente: ${esc(Ac.fuente.replace(/^cierre de la rueda del [0-9/]+ /, ""))}.</p>`;
      const EV = Ac.eventos || [], aj = EV.filter(e => e[2] != null), sin = EV.filter(e => e[2] == null);
      $("acEventos").textContent = (aj.length ? "Precios ajustados por cambios en la cantidad de acciones: " + aj.map(e => `${e[0]} ${e[2] > 0 ? e[2] + " a 1" : "1 a " + -e[2]} el ${fdt(e[1])}`).join("; ") + ". " : "")
        + (sin.length ? "Saltos de precio sin evento societario confirmado (no se ajustan; el gráfico arranca en el salto y la variación anual no se calcula si lo incluye): " + sin.map(e => `${e[0]} ${sg(e[3], 1)}% el ${fdt(e[1])}`).join("; ") + ". " : "") + "No se ajustan dividendos.";
      $("acTiles").innerHTML = R ? [tile("Suben / bajan", R.suben + " / " + R.bajan, R.iguales ? R.iguales + " sin cambios" : "De " + Ac.filas.length + " acciones del panel líder"),
        tile("Mayor suba", R.mejor[0] + " " + sg(R.mejor[2], 2) + "%", "$" + nf(R.mejor[1], 2)), tile("Mayor baja", R.peor[0] + " " + sg(R.peor[2], 2) + "%", "$" + nf(R.peor[1], 2)),
        tile("Variación mediana", sg(R.mediana, 2) + "%", "Mitad del panel por encima, mitad por debajo")].join("") : "";
      const F = Ac.filas.slice();
      if (AC.orden) F.sort((a, b) => ((a[AC.orden.k] == null) - (b[AC.orden.k] == null)) || (a[AC.orden.k] < b[AC.orden.k] ? -1 : a[AC.orden.k] > b[AC.orden.k] ? 1 : 0) * AC.orden.d);
      $("acTab").tBodies[0].innerHTML = F.map(r => `<tr${r[0] === AC.sel ? ' class="sel"' : ""}><td style="text-align:left"><button class="lnk" data-acc="${esc(r[0])}">${esc(r[0])}</button></td><td>${nf(r[1], 2)}</td><td class="${r[2] > 0 ? "up" : r[2] < 0 ? "dn" : ""}">${sg(r[2], 2)}</td><td>${sg(r[3], 1)}</td><td>${nf(r[4], 2)}</td></tr>`).join("");
      $("acAdr").tBodies[0].innerHTML = Ad && Ad.filas ? Ad.filas.map(r => `<tr><td style="text-align:left">${esc(r[0])}</td><td style="text-align:left">${esc(r[1])}</td><td>${nf(r[2], 2)}</td><td class="${r[3] > 0 ? "up" : r[3] < 0 ? "dn" : ""}">${sg(r[3], 2)}</td></tr>`).join("") : '<tr><td colspan="4">Sin datos</td></tr>';
      $("acAdrNota").textContent = Ad ? Ad.fuente + "." : "";
      pintarAccionHist();
    }
    function pintarAccionHist() {
      const C0 = COT(); if (!C0 || !C0.acciones) { $("acHistNota").textContent = "Cargando cierres históricos…"; return; }
      const s = E.serieCompacta(C0.base, C0.acciones[AC.sel]); if (!s.f.length) return;
      const ccl = AC.usd ? E.serieDolar(C0, "contadoconliqui") : null, x = E.serieAccion(s, E.rangoDesde(s.f[s.f.length - 1], AC.rango), ccl);
      chart("acC1", { type: "line", data: { labels: x.f.map(fdt), datasets: [ds(AC.sel + (AC.usd ? " en dólares CCL" : " en pesos"), x.v, AC.usd ? 2 : 0)] },
        options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: AC.usd ? "Dólares por acción (CCL)" : "Pesos por acción" } } } } });
      const v0 = x.v.find(v => v != null), v1 = [...x.v].reverse().find(v => v != null);
      $("acHistNota").textContent = `${AC.sel}: ${x.f.length} ruedas del ${fdt(x.f[0])} al ${fdt(x.f[x.f.length - 1])}; variación en el rango ${sg((v1 / v0 - 1) * 100, 1)}%${AC.usd ? " en dólares (cada cierre dividido por el CCL del mismo día; sin CCL ese día no hay punto)" : " en pesos"}. Fuente: data912.com${AC.usd ? " y ArgentinaDatos" : ""}. Histórico de precios: los ajustes archivados requieren verificación; nuevos saltos sin confirmación no se ajustan. No incluye dividendos.`;
    }

    /* ---------- conexiones ---------- */
    const enRF = () => !$("finRf").hidden, enCot = () => !$("finCot").hidden, enAcc = () => !$("finAcc").hidden;
    V.oyentes.push(pintarFranja, () => { if ($("finCot") && enCot()) pintarCot(); });
    const conCot = f => () => { f(); A.cargarCot().then(f).catch(e => { const n = $("dvNota"); if (n) n.textContent = "No se pudo cargar el histórico: " + e.message; }); };
    const runCot = conCot(pintarCot), runAcc = conCot(pintarAcciones);
    const rfOrig = A.FINR.rf;
    A.FINR.rf = () => { rfOrig(); pintarSoberanos(); A.cargarCot().then(pintarSobHist).catch(() => {}); };
    Object.assign(A.FINR, { cot: () => { runCot(); if (auto()) V.cargar(false); }, acc: runAcc }); Object.assign(A.FINB, { cot: "finCot", acc: "finAcc" });
    $("dvAct").addEventListener("click", () => V.cargar(true));
    $("dvRangos").innerHTML = RANGOS.map(r => `<button aria-pressed="${r === DC.rango}" data-r="${r}">${r === "MAX" ? "Máx" : r}</button>`).join("");
    $("dvRangos").addEventListener("click", e => { const b = e.target.closest("button[data-r]"); if (!b) return; DC.rango = b.dataset.r; $("dvRangos").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); pintarGrafico(); });
    $("dvCasas").innerHTML = CASAS.map((c, i) => `<label class="row" style="gap:6px"><input type="checkbox" data-casa="${c.k}"${DC.casas.has(c.k) ? " checked" : ""}> <span style="color:${A.PAL[i % A.PAL.length]}">■</span> ${esc(c.n)}</label>`).join("");
    $("dvCasas").addEventListener("change", e => { const k = e.target.dataset.casa; if (!k) return; e.target.checked ? DC.casas.add(k) : DC.casas.delete(k); pintarGrafico(); });
    $("dvModo").addEventListener("change", e => { DC.modo = e.target.value; pintarGrafico(); });
    $("dvCsv").addEventListener("click", csvDolar); $("dvXls").addEventListener("click", xlsDolar);
    $("dvPng") && $("dvPng").addEventListener("click", () => { const z = datosGrafico(); A.pngGrafico("dvC1", "Dólar en Argentina · " + ($("dvModo").selectedOptions[0] || {}).textContent, z ? `Del ${fdt(z.al.fechas[0])} al ${fdt(z.al.fechas[z.al.fechas.length - 1])}. Fuente: ArgentinaDatos y DolarApi. ECONOMÍA Argentina.` : "", "dolar.png"); });
    $("rfSobTab").addEventListener("change", e => { const t = e.target.dataset.sob; if (!t) return; e.target.checked ? SOB.sel.add(t) : SOB.sel.delete(t); pintarSobHist(); });
    $("acTab").addEventListener("click", e => { const b = e.target.closest("[data-acc]"); if (b) { AC.sel = b.dataset.acc; $("acSel").value = AC.sel; pintarAcciones(); return; } const th = e.target.closest("th[data-ord]"); if (!th) return; const k = +th.dataset.ord; AC.orden = AC.orden && AC.orden.k === k ? (AC.orden.d > 0 ? { k, d: -1 } : null) : { k, d: k ? -1 : 1 }; pintarAcciones(); });
    $("acSel").innerHTML = ((MK().acciones || {}).filas || []).map(r => `<option>${esc(r[0])}</option>`).join(""); $("acSel").value = AC.sel;
    $("acSel").addEventListener("change", e => { AC.sel = e.target.value; pintarAcciones(); });
    $("acRangos").innerHTML = ["3M", "6M", "1A", "2A", "MAX"].map(r => `<button aria-pressed="${r === AC.rango}" data-r="${r}">${r === "MAX" ? "Máx" : r}</button>`).join("");
    $("acRangos").addEventListener("click", e => { const b = e.target.closest("button[data-r]"); if (!b) return; AC.rango = b.dataset.r; $("acRangos").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); pintarAccionHist(); });
    $("acUsd").addEventListener("change", e => { AC.usd = e.target.checked; pintarAccionHist(); });
    $("acCsv").addEventListener("click", () => {
      const Ac = MK().acciones; if (!Ac) return;
      const lin = ["# ECONOMÍA Argentina · panel líder · " + Ac.fuente, "Acción;Precio (ARS);Variación del día (%);Variación en un año (%);Precio en dólares CCL"].concat(Ac.filas.map(r => [r[0], num(r[1], 2), num(r[2], 2), num(r[3], 1), num(r[4], 4)].join(";")));
      bajar("﻿" + lin.join("\n"), "text/csv", "panel_lider_" + Ac.rueda + ".csv");
    });
    $("acPng") && $("acPng").addEventListener("click", () => A.pngGrafico("acC1", AC.sel + (AC.usd ? " en dólares CCL" : " en pesos"), $("acHistNota").textContent, AC.sel + ".png"));
    // la franja del Panorama y la consulta en vivo arrancan al abrir la página (una sola consulta; luego, a pedido). La consulta
    // automática se puede desactivar: queda la foto de la última actualización hasta que se toque «Actualizar»
    const AUTO = "ecoarg_dolar_vivo_auto", auto = () => { try { return localStorage.getItem(AUTO) !== "no"; } catch (e) { return true; } };
    $("dvAuto").checked = auto();
    $("dvAuto").addEventListener("change", e => { try { localStorage.setItem(AUTO, e.target.checked ? "si" : "no"); } catch (x) { /* sin almacenamiento */ } if (e.target.checked) V.cargar(false); });
    pintarFranja(); if (auto()) V.cargar(false);
    // Revisión 16 (E1 de la auditoría): el pie toma la fecha del release cargado en lugar de una fecha fija
    { const g = (window.ECO_META || {}).generado, h = g && E.horaAR(g); if (h && $("pieFecha")) $("pieFecha").textContent = ", actualizadas por última vez el " + h + " (hora de Argentina)"; }
  };

  /* ======================================================================================================================
     monitor · Monitor de Mercados: todos los mercados en una pantalla · antes monitor.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.monitor = function () {
    // monitor.js · v34.5 (Etapa 4): Monitor de Mercados como resumen de todos los mercados en una pantalla.
    // Dólar y brechas, MSCI MERVAL en pesos y en dólares, acciones que más suben y bajan, riesgo país y bonos en dólares, tasas en
    // pesos, tasas de EE. UU. (Fed y Treasuries) y volatilidad (VIX). Cada tarjeta lleva su minigráfico y su pie con fuente y fecha.
    // La curva en pesos detallada (tasa fija, pendiente, inflación implícita) pasa a Renta fija.
    const A = window.APP, { E, $, esc, SR, nf, chart, ds, PAL } = A, T = window.ECO_TARJETAS;
    if (!T || !$("finCur")) throw new Error("monitor: faltan piezas");
    const { tarjeta, sparkArr, pieTxt, vv, enlazar } = T, S = SR.S, idx = SR.idx;
    const MK = () => window.ECO_MERC || {}, COT = () => window.ECO_COT || null;
    const sg = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : "") + nf(v, d);
    const fdt = f => f ? String(f).slice(0, 10).split("-").reverse().join("/") : "–";
    const BASE = Date.UTC(2017, 0, 1), diaA = d => new Date(BASE + d * 864e5).toISOString().slice(0, 10);  // historias de cotizaciones.js: días desde 2017-01-01

    // series diarias del actualizador (nativas/<clave>.js), a pedido y una sola vez
    const pend = {};
    // solo se pide el archivo diario de una serie ya publicada en data.js (una serie nueva todavía no tiene archivo y daría error 404)
    const nat = k => (window.ECO_NAT || {})[k] ? Promise.resolve(window.ECO_NAT[k]) : !(window.ECO_DATA || {})[k] ? Promise.resolve(null) : pend[k] || (pend[k] = new Promise(ok => {
      const s = document.createElement("script"), h = ((window.ECO_MANIF || {}).archivos || {})["nativas/" + k + ".js"];
      s.src = "nativas/" + encodeURIComponent(k) + ".js" + (h ? "?v=" + String(h).slice(0, 10) : ""); s.async = true;
      s.onload = () => ok((window.ECO_NAT || {})[k] || null); s.onerror = () => ok(null); document.head.appendChild(s);
    }));
    const ultimos = (o, n) => { const v = (o && o.obs || []).filter(r => r[1] != null && isFinite(r[1])); return v.slice(-n); };

    // ---------- armado de la vista ----------
    const caja = $("finCur");
    // la curva en pesos de siempre pasa, entera, al principio de Renta fija
    (() => {
      const rf = $("finRf"); if (!rf || $("rfCurvaPesos")) return;
      const bloque = document.createElement("div"); bloque.id = "rfCurvaPesos";
      bloque.innerHTML = '<h3 class="subt" style="margin-top:0">Curva en pesos: resumen</h3>';
      ["ycAge", "ycFechas", "ycTiles", "ycHistBox"].forEach(id => { const el = $(id); if (el) bloque.append(el); });
      rf.prepend(bloque);
    })();
    caja.innerHTML = `
      <p class="note moEstado" id="moEstado"></p>
      <h3 class="subt">Dólar</h3><div class="tiles" id="moDol"></div>
      <h3 class="subt">Acciones</h3><div class="tiles" id="moAcc"></div>
      <div class="two">
        <div class="card"><h3>Las que más suben y más bajan en la rueda</h3><p class="note" id="moMovN">Panel líder de BYMA, variación del día en pesos, y ADR argentinos en Nueva York, en dólares.</p><div class="moMov" id="moMov"></div></div>
        <div class="card"><h3>MSCI MERVAL en pesos y en dólares</h3><p class="note" id="moC1N">Cierre de cada rueda. En dólares, al contado con liquidación del mismo día.</p><div class="cv"><canvas id="moC1"></canvas></div></div>
      </div>
      <h3 class="subt">Bonos y riesgo país</h3><div class="tiles" id="moBon"></div>
      <div class="two">
        <div class="card"><h3>Riesgo país, último año</h3><p class="note">EMBI de JP Morgan para la Argentina, puntos básicos, dato diario (ArgentinaDatos).</p><div class="cv"><canvas id="moC2"></canvas></div></div>
        <div class="card"><h3>TIR de los bonos en dólares</h3><p class="note">TIR efectiva anual en dólares al cierre de cada rueda: Global 2030 (ley Nueva York) y Bonar 2030 (ley argentina).</p><div class="cv"><canvas id="moC3"></canvas></div></div>
      </div>
      <h3 class="subt">Tasas en pesos</h3><div class="tiles" id="moTas"></div>
      <h3 class="subt">Tasas de EE. UU. y volatilidad</h3><div class="tiles" id="moUs"></div>
      <div class="two">
        <div class="card"><h3 id="moC4T">Curva del Tesoro de EE. UU.</h3><p class="note">Rendimiento de los bonos del Tesoro a 3 meses y 2, 5, 10 y 30 años, hoy, hace un mes y hace un año (Reserva Federal, vía FRED). Si los plazos cortos rinden más que los largos, la curva está invertida.</p><div class="cv"><canvas id="moC4"></canvas></div></div>
        <div class="card"><h3>Tasa de la Fed y bono a 10 años</h3><p class="note">Tasa de fondos federales efectiva y rendimiento del Tesoro a 10 años, dato diario desde 2019 (Reserva Federal, vía FRED).</p><div class="cv"><canvas id="moC5"></canvas></div></div>
      </div>
      <p class="note" id="moFuentes">Fuentes: DolarApi y BCRA (dólar), BYMA (índices MSCI, datos públicos de open.bymadata.com.ar), data912 (acciones, ADR y bonos), ArgentinaDatos (riesgo país), A3 Mercados (dólar futuro), BCRA (BADLAR) y FRED, del Banco de la Reserva Federal de St. Louis (tasas de EE. UU.; VIX: «Copyright, Chicago Board Options Exchange, Inc. Reprinted with permission»). El S&P 500 se suma cuando S&P Dow Jones Indices autorice su reproducción.</p>`;

    // ---------- tarjetas ----------
    const pieDe = (estado, cuando, fuente) => pieTxt(estado, cuando, fuente);
    function dolar() {
      const C = COT(), V = A.dolarVivo || {}, casas = [["mayorista", "Dólar mayorista"], ["bolsa", "Dólar MEP"], ["contadoconliqui", "Dólar contado con liquidación"], ["blue", "Dólar blue"]];
      const dato = k => E.ultimoDolar(C, k, V.datos && V.datos[k]);
      const may = dato("mayorista");
      $("moDol").innerHTML = casas.map(([k, n]) => {
        const d = dato(k); if (!d) return "";
        // v79 (auditoría técnica v78, R03): la variación sale del mismo dato que se muestra (en vivo o cierre), contra el último cierre
        // anterior a su fecha, igual que en Dólar hoy. Si no hay un cierre anterior comparable, no se informa variación.
        const h = C && C.dolar && C.dolar.casas && C.dolar.casas[k], vd = E.variacionDia(C, k, d), br = k === "mayorista" ? null : E.brechaComparable(d, may);
        const sub = (vd ? "Frente al cierre del " + fdt(vd.fechaPrevio) + ": " + sg(vd.var, 2) + "%. " : "Sin cierre anterior comparable. ") + (br != null ? "Brecha con el mayorista: " + sg(br, 1) + "%" : k === "mayorista" ? "Comunicación A 3500 del BCRA" : "");
        return tarjeta(n, "$" + nf(d.venta, 2), sub, { arr: h ? h.v.slice(-60) : [], pie: pieDe(E.origenCotizacion(d, V.origen), d.origen === "vivo" && d.hora && V.origen === "vivo" ? E.horaAR(d.hora) + " h" : d.fecha ? fdt(d.fecha) : "último dato", "diaria · " + (k === "mayorista" ? "BCRA" : "DolarApi") + "; historia de ArgentinaDatos") });
      }).join("");
    }
    function acciones() {
      const M = MK(), C = COT(), IB = M.indicesBolsa, out = [];
      const fila = s => IB && (IB.filas || []).find(f => f.simbolo === s && isFinite(f.cierre));
      const mm = fila("MMSCI"), gg = fila("GMSCI"), hist = s => IB && IB.hist && IB.hist[s];
      const ccl = C && C.dolar && C.dolar.casas && C.dolar.casas.contadoconliqui, cclEn = f => { if (!ccl) return null; for (let i = ccl.d.length - 1; i >= 0; i--) if (diaA(ccl.d[i]) <= f) return ccl.v[i]; return null; };
      const pieI = IB ? pieDe("Publicado", fdt(IB.rueda), "diaria · BYMA (datos públicos de open.bymadata.com.ar); la plataforma guarda el cierre de cada rueda desde diciembre de 2026") : "";
      if (mm) {
        out.push(tarjeta("MSCI MERVAL, cierre del " + fdt(IB.rueda), nf(mm.cierre, 0), (mm.variacion != null ? sg(mm.variacion, 1) + "% en la rueda. " : "") + "Acciones líderes de BYMA, en pesos", { arr: (hist("MMSCI") || {}).v, pie: pieI }));
        const h = hist("MMSCI"), usd = h ? h.d.map((f, j) => { const c = cclEn(f); return c ? h.v[j] / c : null; }) : [], c0 = cclEn(IB.rueda);
        if (c0) { const u = mm.cierre / c0, n = usd.length, vu = n > 1 && usd[n - 2] ? (usd[n - 1] / usd[n - 2] - 1) * 100 : null;
          out.push(tarjeta("MSCI MERVAL en dólares (CCL), " + fdt(IB.rueda), "US$ " + nf(u, 1), (vu != null ? sg(vu, 1) + "% en la rueda. " : "") + "El índice dividido por el contado con liquidación del mismo día", { arr: usd, pie: pieDe("Calculado", fdt(IB.rueda), "diaria · calculado con BYMA y el contado con liquidación") })); }
      } else out.push(tarjeta("MSCI MERVAL", "Sin cierre todavía", "La plataforma guarda el cierre de cada rueda a partir de la corrida de mercado de las 18:40.", { arr: [], pie: pieDe("Pendiente", "próxima rueda", "diaria · BYMA (datos públicos)") }));
      if (gg) out.push(tarjeta("MSCI BYMA Argentina General, " + fdt(IB.rueda), nf(gg.cierre, 0), (gg.variacion != null ? sg(gg.variacion, 1) + "% en la rueda. " : "") + "Índice amplio de las acciones de BYMA, en pesos", { arr: (hist("GMSCI") || {}).v, pie: pieI }));
      const P = (M.acciones && M.acciones.filas) || [];
      if (P.length) { const sub = P.filter(r => r[2] > 0).length, baj = P.filter(r => r[2] < 0).length;
        out.push(tarjeta("Acciones del panel líder que subieron, " + fdt(M.acciones.rueda), sub + " de " + P.length, baj + " bajaron. Variación del día en pesos", { arr: [], pie: pieDe("Publicado", fdt(M.acciones.rueda), "diaria · data912 (cierre de BYMA)") })); }
      $("moAcc").innerHTML = out.join("");
      // ranking del día
      const orden = (L, i) => L.slice().filter(r => r[i] != null).sort((a, b) => b[i] - a[i]);
      const lista = (titulo, L, fmt) => `<div><b class="small">${esc(titulo)}</b>${L.length ? `<ol>${L.map(fmt).join("")}</ol>` : '<p class="small mute" style="margin:6px 0 0">Ninguna en la rueda.</p>'}</div>`;
      const pr = orden(P, 2), ad = orden((M.adrs && M.adrs.filas) || [], 3), alzas = (L, i) => L.filter(r => r[i] > 0).slice(0, 5), bajas = (L, i) => L.filter(r => r[i] < 0).slice(-5).reverse();
      const fA = r => `<li><span>${esc(r[0])}</span><span class="var ${r[2] > 0 ? "bueno" : r[2] < 0 ? "malo" : "neutro"}">${sg(r[2], 1)}%</span></li>`;
      const fD = r => `<li><span title="${esc(r[1])}">${esc(r[0])}</span><span class="var ${r[3] > 0 ? "bueno" : r[3] < 0 ? "malo" : "neutro"}">${sg(r[3], 1)}%</span></li>`;
      $("moMov").innerHTML = P.length || ad.length ? [lista("Panel líder: mayores alzas", alzas(pr, 2), fA), lista("Panel líder: mayores bajas", bajas(pr, 2), fA), lista("ADR: mayores alzas", alzas(ad, 3), fD), lista("ADR: mayores bajas", bajas(ad, 3), fD)].join("") : '<p class="note">Sin datos de la rueda.</p>';
      $("moMovN").textContent = "Panel líder de BYMA (rueda del " + fdt(M.acciones && M.acciones.rueda) + "), variación del día en pesos, y ADR argentinos en Nueva York (rueda del " + fdt(M.adrs && M.adrs.rueda) + "), en dólares.";
      // gráfico del MERVAL
      const h = hist("MMSCI");
      if (h && h.d.length) {
        chart("moC1", { type: "line", data: { labels: h.d.map(fdt), datasets: [ds("En pesos", h.v, 0, { yAxisID: "y", pointRadius: h.d.length < 20 ? 3 : 0 }), ds("En dólares (CCL, eje derecho)", h.d.map((f, j) => { const c = cclEn(f); return c ? h.v[j] / c : null; }), 1, { yAxisID: "y1", pointRadius: h.d.length < 20 ? 3 : 0 })] },
          options: { scales: { y: { title: { display: true, text: "puntos" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "US$" } } } } });
        $("moC1N").textContent = "Cierre de cada rueda desde el " + fdt(h.d[0]) + ", cuando la plataforma empezó a guardarlo (BYMA no ofrece la historia del índice, que reemplazó al S&P Merval el 19/10/2026). En dólares, al contado con liquidación del mismo día.";
      }
    }
    function bonos() {
      const M = MK(), C = COT(), F = (M.soberanos && M.soberanos.filas) || [], out = [E.tarjetaRiesgoDiario ? E.tarjetaRiesgoDiario() : ""];
      const prom = ley => { const L = F.filter(r => String(r[1]).toLowerCase() === ley.toLowerCase() && isFinite(r[3])); return L.length ? L.reduce((a, r) => a + r[3], 0) / L.length : null; };
      const hProm = pref => { if (!C || !C.soberanos) return []; const ks = Object.keys(C.soberanos).filter(k => k.startsWith(pref)), m = new Map();
        ks.forEach(k => { const h = C.soberanos[k]; h.d.forEach((d, j) => { const z = m.get(d) || [0, 0]; z[0] += h.v[j]; z[1]++; m.set(d, z); }); });
        return [...m].sort((a, b) => a[0] - b[0]).slice(-60).map(([, z]) => z[0] / z[1]); };
      const pieB = pieDe("Publicado", fdt(M.soberanos && M.soberanos.rueda), "diaria · data912 (cierre de BYMA); TIR calculada por la plataforma con los flujos de cada bono");
      const g = prom("Nueva York"), b = prom("Argentina");
      if (g != null) out.push(tarjeta("TIR promedio de los Globales, rueda del " + fdt(M.soberanos.rueda), nf(g, 1) + "%", "Bonos en dólares, ley Nueva York. TIR efectiva anual", { arr: hProm("GD"), pie: pieB }));
      if (b != null) out.push(tarjeta("TIR promedio de los Bonares, rueda del " + fdt(M.soberanos.rueda), nf(b, 1) + "%", "Bonos en dólares, ley argentina. TIR efectiva anual", { arr: hProm("A"), pie: pieB }));
      $("moBon").innerHTML = out.join("");
      if (E.actualizarRiesgoDiario) E.actualizarRiesgoDiario();
      nat("embi").then(o => { const L = ultimos(o, 260); if (!L.length) return;
        chart("moC2", { type: "line", data: { labels: L.map(r => fdt(r[0])), datasets: [ds("Riesgo país (pb)", L.map(r => r[1]), 1)] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "puntos básicos" } } } } }); });
      if (C && C.soberanos) { const a = C.soberanos.GD30, c = C.soberanos.AL30; if (a) { const d = [...new Set(a.d.concat(c ? c.d : []))].sort((x, y) => x - y).slice(-250), va = new Map(a.d.map((x, j) => [x, a.v[j]])), vc = c ? new Map(c.d.map((x, j) => [x, c.v[j]])) : new Map();
        chart("moC3", { type: "line", data: { labels: d.map(x => fdt(diaA(x))), datasets: [ds("GD30 (ley Nueva York)", d.map(x => va.get(x) ?? null), 0), ds("AL30 (ley argentina)", d.map(x => vc.get(x) ?? null), 2)] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "TIR % anual" } } } } }); } }
    }
    function tasasPesos() {
      const M = MK(), H = M.historia || [], h = H[H.length - 1] || {}, out = [];
      const pieF = pieDe("Calculado", fdt(h.fecha), "diaria · calculado por la plataforma con los precios de LECAP y BONCAP (data912)");
      if (h.t3 != null) out.push(tarjeta("Tasa fija a 3 meses (TEA), rueda del " + fdt(h.fecha), nf(h.t3, 1) + "%", (H.length > 1 && H[H.length - 2].t3 != null ? sg(h.t3 - H[H.length - 2].t3, 2) + " pp frente a la rueda anterior. " : "") + "Plazo constante, interpolado en la curva de LECAP y BONCAP", { arr: H.map(r => r.t3), pie: pieF }));
      if (h.t6 != null) out.push(tarjeta("Tasa fija a 6 meses (TEA), rueda del " + fdt(h.fecha), nf(h.t6, 1) + "%", (h.pendiente_6_3 != null ? "Pendiente entre 6 y 3 meses: " + sg(h.pendiente_6_3, 2) + " pp" : ""), { arr: H.map(r => r.t6), pie: pieF }));
      nat("badlar").then(o => { const L = ultimos(o, 120); if (!L.length) return; const u = L[L.length - 1], p = L.length > 1 ? L[L.length - 2] : null;
        $("moTas").querySelectorAll("[data-mo=badlar]").forEach(x => x.remove());
        $("moTas").insertAdjacentHTML("beforeend", '<div data-mo="badlar" style="display:contents">' + tarjeta("Tasa BADLAR de bancos privados (TNA), " + fdt(u[0]), nf(u[1], 2) + "%", (p ? sg(u[1] - p[1], 2) + " pp frente al día anterior. " : "") + "Plazos fijos de más de $1.000 millones", { arr: L.map(r => r[1]), pie: pieDe("Publicado", fdt(u[0]), "diaria · BCRA") }) + "</div>"); enlazar($("moTas")); });
      const R = A.FUT_ROWS || [], lejos = R.filter(r => r.tea != null).pop();
      if (lejos) out.push(tarjeta("Dólar futuro " + lejos.c.replace("DLR/", "") + ", rueda del " + fdt(M.fechaFut), "$" + nf(lejos.p, 0), "Depreciación implícita al vencimiento: " + sg(lejos.dev, 1) + "% en " + lejos.n + " días (" + nf(lejos.tea, 1) + "% anual)", { arr: R.map(r => r.p), pie: pieDe("Publicado", fdt(M.fechaFut), "diaria · A3 Mercados, precios de ajuste") }));
      $("moTas").innerHTML = out.join("");
    }
    function eeuu() {
      const ks = ["fed_inf", "fed_sup", "fed_ef", "ust3m", "ust2", "ust5", "ust10", "ust30", "vix"];
      Promise.all(ks.map(nat)).then(os => {
        const O = Object.fromEntries(ks.map((k, j) => [k, os[j]])), out = [], u = k => ultimos(O[k], 400);
        const pieF = (k, f) => pieDe("Publicado", fdt(f), k === "vix" ? "diaria · Cboe Global Markets, vía FRED (Reprinted with permission)" : "diaria · Reserva Federal de EE. UU., vía FRED");
        const pb = (L) => L.length > 1 ? sg((L[L.length - 1][1] - L[L.length - 2][1]) * 100, 0) + " pb frente al día anterior. " : "";
        const fi = u("fed_inf"), fs = u("fed_sup"), fe = u("fed_ef");
        if (fi.length && fs.length) { const a = fi[fi.length - 1], b = fs[fs.length - 1]; out.push(tarjeta("Tasa de la Fed: rango objetivo, " + fdt(b[0]), nf(a[1], 2) + "% a " + nf(b[1], 2) + "%", (fe.length ? "Tasa efectiva: " + nf(fe[fe.length - 1][1], 2) + "%. " : "") + "Fondos federales, la tasa de política de EE. UU.", { arr: fs.map(r => r[1]), pie: pieF("fed", b[0]) })); }
        for (const [k, n] of [["ust2", "Bono del Tesoro de EE. UU. a 2 años"], ["ust10", "Bono del Tesoro de EE. UU. a 10 años"]]) { const L = u(k); if (!L.length) continue; const z = L[L.length - 1];
          out.push(tarjeta(n + ", " + fdt(z[0]), nf(z[1], 2) + "%", pb(L) + "Rendimiento anual", { arr: L.slice(-120).map(r => r[1]), pie: pieF(k, z[0]) })); }
        const L10 = u("ust10"), L2 = u("ust2");
        if (L10.length && L2.length) { const m2 = new Map(L2.map(r => [r[0], r[1]])), P = L10.filter(r => m2.has(r[0])).map(r => [r[0], r[1] - m2.get(r[0])]); if (P.length) { const z = P[P.length - 1];
          out.push(tarjeta("Pendiente de la curva de EE. UU. (10 años menos 2), " + fdt(z[0]), sg(z[1], 2) + " pp", z[1] < 0 ? "Curva invertida: el plazo corto rinde más que el largo" : "Curva con pendiente positiva", { arr: P.slice(-120).map(r => r[1]), pie: pieF("ust", z[0]) })); } }
        const V = u("vix"); if (V.length) { const z = V[V.length - 1]; out.push(tarjeta("Volatilidad esperada (VIX), " + fdt(z[0]), nf(z[1], 1), (V.length > 1 ? sg(z[1] - V[V.length - 2][1], 1) + " puntos frente al día anterior. " : "") + "Más alto, más aversión al riesgo en los mercados globales", { arr: V.slice(-120).map(r => r[1]), pie: pieF("vix", z[0]) })); }
        $("moUs").innerHTML = out.length ? out.join("") : '<p class="note">Las tasas de EE. UU. se incorporan con la próxima actualización de datos.</p>';
        // curva del Tesoro: hoy, hace un mes y hace un año
        const PL = [["ust3m", "3 meses", 0.25], ["ust2", "2 años", 2], ["ust5", "5 años", 5], ["ust10", "10 años", 10], ["ust30", "30 años", 30]];
        const en = (k, f) => { const L = (O[k] && O[k].obs || []).filter(r => r[1] != null && r[0] <= f); return L.length ? L[L.length - 1][1] : null; };
        const L3 = u("ust10"); if (L3.length) { const hoy = L3[L3.length - 1][0], d = new Date(hoy + "T12:00:00Z"), mes = new Date(d - 30 * 864e5).toISOString().slice(0, 10), anio = new Date(d - 365 * 864e5).toISOString().slice(0, 10);
          $("moC4T").textContent = "Curva del Tesoro de EE. UU., " + fdt(hoy);
          chart("moC4", { type: "line", data: { labels: PL.map(p => p[1]), datasets: [ds("Hoy (" + fdt(hoy) + ")", PL.map(p => en(p[0], hoy)), 0, { pointRadius: 4, tension: 0.2 }), ds("Hace un mes", PL.map(p => en(p[0], mes)), 2, { pointRadius: 3, borderDash: [5, 4], tension: 0.2 }), ds("Hace un año", PL.map(p => en(p[0], anio)), 7, { pointRadius: 3, borderDash: [2, 3], tension: 0.2 })] }, options: { scales: { y: { title: { display: true, text: "% anual" } } } } }); }
        const D = (O.fed_ef && O.fed_ef.obs || []).filter(r => r[0] >= "2019-01-01"), m10 = new Map((O.ust10 && O.ust10.obs || []).map(r => [r[0], r[1]]));
        if (D.length) chart("moC5", { type: "line", data: { labels: D.map(r => fdt(r[0])), datasets: [ds("Fondos federales, efectiva", D.map(r => r[1]), 0, { stepped: true }), ds("Tesoro a 10 años", D.map(r => m10.get(r[0]) ?? null), 1)] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "% anual" } } } } });
      });
    }
    function estado() {
      const M = MK(), IB = M.indicesBolsa;
      $("moEstado").innerHTML = [["Acciones e índices", IB ? IB.rueda : M.acciones && M.acciones.rueda], ["Bonos en dólares", M.soberanos && M.soberanos.rueda], ["Tasa fija", (M.historia || []).slice(-1)[0]?.fecha], ["Dólar futuro", M.fechaFut]]
        .filter(x => x[1]).map(([n, f]) => `<span>${esc(n)}: <b>rueda del ${fdt(f)}</b></span>`).join("") + '<span>Dólar: <b>' + (A.dolarVivo && A.dolarVivo.origen === "vivo" ? "en vivo" : "último dato") + "</b></span>";
    }

    function monitor() {
      caja.hidden = false;
      try { curRunOriginal(); } catch (e) { console.error(e); }  // calcula la curva en pesos y los futuros (y llena Renta fija)
      const pintar = () => { [estado, dolar, acciones, bonos, tasasPesos].forEach(f => { try { f(); } catch (e) { console.error(e); } }); ["moDol", "moAcc", "moBon", "moTas"].forEach(id => enlazar($(id))); };
      pintar(); eeuu();
      if (A.cargarCot) A.cargarCot().then(pintar).catch(() => {});
    }
    // las tarjetas de la curva en pesos (ahora en Renta fija) llevan el mismo armado que el resto: minigráfico y pie con fecha y fuente
    function decorarCurva() {
      const M = MK(), H = M.historia || [], h = H[H.length - 1] || {}, box = $("ycTiles"); if (!box) return;
      const spk = { "Tasa fija a 3 meses": H.map(r => r.t3), "Pendiente de la curva en pesos": H.map(r => r.pendiente_6_3) };
      box.querySelectorAll(".tile").forEach(t => {
        // v79: el riesgo país trae su propio pie (y lo completa riesgo_diario.js); la BADLAR es del BCRA, no de los bonos
        if (t.querySelector(".pie") || t.hasAttribute("data-riesgo-diario")) return;
        if (/^Tasa BADLAR/.test((t.querySelector(".l") || {}).textContent || "")) { t.insertAdjacentHTML("beforeend", pieTxt("Publicado", ((t.querySelector(".l").textContent.split(", ")[1]) || "último dato"), "mensual · BCRA")); return; }
        const l = (t.querySelector(".l") || {}).textContent || "", v = t.querySelector(".v"), k = Object.keys(spk).find(x => l.startsWith(x));
        if (v && k && !t.querySelector(".spark")) { const sp = sparkArr(spk[k]); if (sp) { const f = document.createElement("div"); f.className = "vfila"; v.before(f); f.append(v); f.insertAdjacentHTML("beforeend", sp); } }
        const fut = /^Dólar futuro/.test(l), glob = /Globales/.test(l);
        t.insertAdjacentHTML("beforeend", pieTxt(fut || glob ? "Publicado" : "Calculado", fut ? fdt(M.fechaFut) : glob ? fdt(M.soberanos && M.soberanos.rueda) : fdt(h.fecha),
          fut ? "diaria · A3 Mercados, precios de ajuste" : glob ? "diaria · data912 (cierre de BYMA); TIR calculada por la plataforma" : "diaria · calculado por la plataforma con los precios de LECAP, BONCAP y BONCER (data912)"));
      });
    }
    const rfRun = A.FINR.rf; A.FINR.rf = () => { rfRun(); try { decorarCurva(); } catch (e) { console.error(e); } };
    const curRunOriginal = A.FINR.cur;
    A.FINR.cur = monitor;
    if (A.dolarVivo && A.dolarVivo.oyentes) A.dolarVivo.oyentes.push(() => { if (!caja.hidden) { try { dolar(); estado(); } catch (e) { /* la vista sigue */ } } });
  };

  /* ======================================================================================================================
     titulos · título por pestaña, «Reintentar» si la consulta en vivo falla y fechas de cada mercado · antes app26.js (sección 6)
     ====================================================================================================================== */
  ETAPAS.titulos = function (c) {
    "use strict";
    const { $, esc } = c;
    /* ---------- 6. Mercados: título por pestaña, «Reintentar» si la consulta en vivo falla, fechas de cada mercado en su renglón ---------- */
    const fin = $("finanzas");
    if (fin) {
      const T = { cot: "Cotizaciones del dólar", cur: "Monitor de mercado", rf: "Renta fija", acc: "Acciones", dol: "Dólar futuro y expectativas", est: "Estrategias y calculadoras" };
      const h2 = fin.querySelector(":scope > .head h2"), finSub = $("finSub");
      const titulo = () => { const b = finSub && finSub.querySelector("button[aria-pressed=true]"); if (h2 && b && T[b.dataset.v]) h2.textContent = T[b.dataset.v]; };
      if (finSub) new MutationObserver(titulo).observe(finSub, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
      titulo();
      const est = $("dvEstado"), act = $("dvAct");
      if (est && act) { const r = () => { act.textContent = /No se pudo/.test(est.textContent) ? "Reintentar" : "Actualizar"; }; new MutationObserver(r).observe(est, { childList: true, subtree: true, characterData: true }); r(); }
      const hist = $("dvC1") && $("dvC1").closest(".card"), meto = hist && hist.parentElement.querySelector(":scope > details.meto");
      if (hist) { const bar = document.createElement("div"); bar.className = "xp-salida fin-salida"; bar.innerHTML = '<span class="xp-desc"><button type="button" class="lnk" id="dvMeto">Metodología y fuentes</button></span><span class="xp-fin"><a class="btn xp-prim" href="#finanzas/cur">Ver monitor <span aria-hidden="true">→</span></a></span>';
        (meto || hist).after(bar); const bm = $("dvMeto"); if (bm) bm.remove(); if (meto) { bar.querySelector(".xp-desc").append(meto); meto.classList.add("en-barra"); } }
      const age = $("ycAge");
      if (age) {
        const ul = document.createElement("ul"); ul.className = "cortes"; ul.id = "ycAgeLista"; age.after(ul);
        // la fecha de cada mercado ya está en su renglón (#ycFechas): del párrafo quedan las aclaraciones, una por línea
        const EN_FRANJA = /^(Tasa fija|Curva CER|Soberanos en dólares|Dólar futuro)$/;
        const partir = () => { const t = age.textContent.trim(); const fr = t.split(/\.\s+(?=[A-ZÁÉÍÓÚ])/).map(x => x.replace(/\.$/, "")).filter(Boolean), franja = !!$("ycFechas");
          ul.innerHTML = fr.map(x => { const i = x.indexOf(": "), et = i > 0 && i < 40 ? x.slice(0, i) : null; if (et && franja && EN_FRANJA.test(et)) return "";
            return et ? `<li><b>${esc(et)}</b> ${esc(x.slice(i + 2))}</li>` : `<li>${esc(x)}</li>`; }).join("");
          age.classList.add("visually-hidden-text"); };
        new MutationObserver(partir).observe(age, { childList: true, subtree: true, characterData: true }); partir();
      }
    }
  };
})();
