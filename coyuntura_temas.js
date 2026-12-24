// coyuntura_temas.js · v34.3 · Etapa 2 de la revisión general: contenido de las vistas de Coyuntura.
// Actividad económica (PIB, sectores y guía de lectura), Inflación y expectativas (categorías, regiones y rubros), Fiscal
// (vencimientos, sostenibilidad y déficit cuasifiscal), Monetario y externo (tipo de cambio real, comercio exterior,
// balanza de pagos y términos del intercambio) y Economía regional (desocupación, inflación y pobreza por región, y
// ventas en supermercados por provincia descontada la inflación).
// Usa las series que ya carga la página; si una serie todavía no llegó, su tarjeta o su gráfico no se muestran.
{
const A = window.APP, { E, $, esc, SR, nf, sg, tile, chart, ds, PAL } = A, S = SR.S, idx = SR.idx;
const VERDE = "rgba(42,157,143,.78)", ROJO = "rgba(200,62,77,.78)";
const last = k => { const v = S[k] && S[k].v; if (!v) return null; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
const at = (k, i) => S[k] && i >= 0 ? S[k].v[i] : null;
const ia = (k, i) => { const a = at(k, i), b = at(k, i - 12); return a != null && b ? (a / b - 1) * 100 : null; };
const desde = m => idx.map((t, k) => t >= E.mi(m) ? k : -1).filter(k => k >= 0);
const conDato = (k, ks) => ks.filter(i => at(k, i) != null);
const lab = t => E.lab(t), labQ = t => E.labQ(t - 1);
const color = (v, pol = 1) => v == null || v === 0 ? "" : (v > 0) === (pol > 0) ? " bueno" : " malo";
const vv = (v, txt, pol = 1) => `<span class="vv${color(v, pol)}">${txt}</span>`;
const extra = html => html.replace(/class="tile( key)?"/g, 'class="tile$1 extra"');

// Minigráfico y pie para las tarjetas que no salen de una serie del catálogo (mismo armado que el resto).
const sparkArr = v => {
  v = (v || []).filter(x => x != null && isFinite(x)).slice(-24); if (v.length < 3) return "";
  const lo = Math.min(...v), hi = Math.max(...v), w = 88, h = 30, sx = w / (v.length - 1), sy = hi > lo ? (h - 6) / (hi - lo) : 0;
  const pts = v.map((y, j) => (j * sx).toFixed(1) + "," + (h - 3 - (y - lo) * sy).toFixed(1));
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="0,${h} ${pts.join(" ")} ${w},${h}" class="area"/><polyline points="${pts.join(" ")}" class="linea"/><circle cx="${w}" cy="${pts[pts.length - 1].split(",")[1]}" r="2.6" class="punto"/></svg>`;
};
const pieTxt = (estado, periodo, fuente, boton) => `<div class="pie"><b>${esc(estado)}</b> · ${esc(periodo)}<details><summary>Fuente y frecuencia</summary>${esc(fuente)}</details>${boton || ""}</div>`;
// tarjeta con serie del catálogo (k) o con un arreglo propio (arr + pie)
const tarjeta = (l, v, d, o = {}) => {
  const sp = o.k ? (A.sparkIndicador ? A.sparkIndicador(o.k) : "") : sparkArr(o.arr);
  const pie = o.k ? (A.pieIndicador ? A.pieIndicador(o.k) : "") : (o.pie || "");
  return `<div class="tile${o.key ? " key" : ""}"><div class="l">${l}</div><div class="vfila"><div class="v">${v}</div>${sp}</div><div class="d">${d || ""}</div>${pie}</div>`;
};
const enlazar = el => el && el.querySelectorAll(".pie [data-indicador]").forEach(b => { const k = b.dataset.indicador; b.onclick = () => k === "pob" ? (location.hash = "#microdatos/pob") : A.abrirSerie && A.abrirSerie(k); });
window.ECO_TARJETAS = { tarjeta, sparkArr, pieTxt, vv, color, enlazar };  // v34.5: las mismas piezas para el Monitor de Mercados
const opt = (yt, extraOpt = {}) => Object.assign({ scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: yt } } } }, extraOpt);

// nombres de las vistas
const os = $("obsSub"), btn = v => os.querySelector(`button[data-v="${v}"]`);
if (btn("act")) btn("act").textContent = "Actividad económica";
if (btn("exp")) btn("exp").textContent = "Inflación y expectativas";

/* ---------- Actividad económica: sectores (últimos 3 meses contra los mismos del año anterior) ---------- */
const SECT = [["emae_agricultura_ganaderia_caza_y_silvicultur", "Agro"], ["emae_pesca", "Pesca"], ["emae_explotacion_de_minas_y_canteras", "Minería"], ["emae_industria_manufacturera", "Industria"],
  ["emae_electricidad_gas_y_agua", "Electricidad, gas y agua"], ["emae_construccion", "Construcción"], ["emae_comercio_mayorista_y_minorista_y_reparac", "Comercio"], ["emae_hoteles_y_restaurantes", "Hoteles y restaurantes"],
  ["emae_transporte_almacenamiento_y_comunicacion", "Transporte y comunicaciones"], ["emae_intermediacion_financiera", "Intermediación financiera"], ["emae_inmobiliarias_empresariales_y_alquiler", "Inmobiliarias y servicios a empresas"],
  ["emae_administracion_publica_defensa_y_segurid", "Administración pública"], ["emae_ensenanza", "Enseñanza"], ["emae_servicios_sociales_salud", "Salud"], ["emae_servicios_comunitarios", "Otros servicios comunitarios"]];
function sectores() {
  const disp = SECT.filter(([k]) => S[k]); if (!disp.length) return;
  const iL = Math.min(...disp.map(([k]) => last(k).i)), t = idx[iL];
  // v34.4: un solo mes de una rama muy estacional (pesca) aplastaba la escala; se compara el trimestre móvil
  const N = window.ECO_NUCLEO, ant = (i, anual) => i - (anual ? 12 : 1), ven = (i, m) => i - m + 1 < 0 ? null : Array.from({ length: m }, (_, j) => i - m + 1 + j);
  const ia3 = (k, i) => N.transformar(N.transformar(S[k].v, "pm3", ant, { ventana: ven }), "vi", ant)[i];
  // selector: interanual del último mes o de los últimos 3 meses (las ramas del EMAE no tienen serie desestacionalizada oficial,
  // así que una variación contra el mes anterior mediría sobre todo estacionalidad y no se ofrece)
  const modo = (($("actModo") || {}).querySelector ? $("actModo").querySelector('[aria-pressed="true"]') : null)?.dataset.m === "1" ? 1 : 3;
  const ia1 = (k, i) => N.transformar(S[k].v, "vi", ant)[i];
  const filas = disp.map(([k, n]) => ({ k, n, v: modo === 1 ? ia1(k, iL) : ia3(k, iL) })).filter(f => f.v != null).sort((a, b) => b.v - a.v);
  $("actT3").textContent = "Variación interanual por sector, " + (modo === 1 ? lab(t) : lab(idx[iL - 2]) + " a " + lab(t));
  $("actN3").textContent = modo === 1 ? "EMAE por rama de actividad, serie original: el último mes contra el mismo mes del año anterior. Las ramas muy estacionales, como la pesca, pueden saltar mucho de un mes a otro." : "EMAE por rama de actividad, serie original. Suma de los últimos 3 meses contra los mismos meses del año anterior, para que un mes atípico (la pesca es muy estacional) no domine la lectura.";
  const ip = last("ipia"), is = last("isaca");
  const per3 = lab(idx[iL - 2]) + " a " + lab(t);
  const sec = (k, n) => { const v = ia3(k, iL); return v == null ? "" : tarjeta(n + ", " + per3, vv(v, sg(v, 1) + "%"), "Últimos 3 meses contra los mismos del año anterior, EMAE por rama (serie original)", { arr: conDato(k, desde("2023-01")).map(i => ia3(k, i)), pie: pieTxt("Calculado", per3, "mensual · calculado con el EMAE por rama de actividad (INDEC)") }); };
  $("actSecTiles").innerHTML = [
    ip && tarjeta("Industria manufacturera (IPI), " + lab(ip.t), vv(ip.v, sg(ip.v, 1) + "%"), "Variación interanual del índice de producción industrial", { k: "ipia" }),
    is && tarjeta("Construcción (ISAC), " + lab(is.t), vv(is.v, sg(is.v, 1) + "%"), "Variación interanual del indicador de la actividad de la construcción", { k: "isaca" }),
    sec("emae_comercio_mayorista_y_minorista_y_reparac", "Comercio"), sec("emae_agricultura_ganaderia_caza_y_silvicultur", "Agro"), sec("emae_explotacion_de_minas_y_canteras", "Minería")
  ].filter(Boolean).join("");
  enlazar($("actSecTiles"));
  chart("actC3", { type: "bar", data: { labels: filas.map(f => f.n), datasets: [{ label: "Variación interanual (%)", data: filas.map(f => f.v), backgroundColor: filas.map(f => f.v < 0 ? ROJO : VERDE) }] },
    options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "% interanual" } }, y: { ticks: { autoSkip: false } } } } });
  const ks = desde("2017-01"), b0 = k => at(k, ks[0]);
  const ind = k => ks.map(i => at(k, i) == null || !b0(k) ? null : at(k, i) / b0(k) * 100);
  chart("actC4", { type: "line", data: { labels: ks.map(i => lab(idx[i])), datasets: [ds("Industria (IPI)", ind("ipi"), 0, { pointRadius: 0 }), ds("Construcción (ISAC)", ind("isac"), 2, { pointRadius: 0 }), ds("Actividad general (EMAE)", ind("emae"), 5, { pointRadius: 0, borderDash: [5, 4] })] }, options: opt("ene-2017 = 100") });
}
const actRun = A.OBR.act;
if ($("actModo")) $("actModo").addEventListener("click", e => { const b = e.target.closest("button[data-m]"); if (!b) return; $("actModo").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); try { sectores(); } catch (er) { console.error(er); } });
A.OBR.act = () => { actRun(); try { sectores(); } catch (e) { console.error(e); } };

/* ---------- Inflación y expectativas ---------- */
const REG = [["Gran Buenos Aires", "gba", "desoc_gba", 1], ["Pampeana", "ana", "desoc_pampeana", 43], ["Noreste", "nea", "desoc_nea", 41], ["Noroeste", "noa", "desoc_noa", 40], ["Cuyo", "uyo", "desoc_cuyo", 42], ["Patagonia", "nia", "desoc_patagonia", 44]];
const DIV = [["ipc_div_alim", "Alimentos y bebidas"], ["ipc_div_bebi", "Bebidas alcohólicas y tabaco"], ["ipc_div_pren", "Prendas y calzado"], ["ipc_div_viv", "Vivienda, agua, electricidad y gas"], ["ipc_div_equi", "Equipamiento del hogar"],
  ["ipc_div_salud", "Salud"], ["ipc_div_transp", "Transporte"], ["ipc_div_comun", "Comunicación"], ["ipc_div_recre", "Recreación y cultura"], ["ipc_div_educ", "Educación"], ["ipc_div_rest", "Restaurantes y hoteles"], ["ipc_div_varios", "Bienes y servicios varios"]];
function inflacion() {
  const im = last("infm"), ya = last("infa"), nu = last("infnuca"), rg = last("infrega"), es = last("infesta");
  const pp = (k, L) => at(k, L.i - 1) != null ? sg(L.v - at(k, L.i - 1), 1) + " p.p. frente a " + lab(idx[L.i - 1]) : "";
  $("infTiles").innerHTML = [
    im && tarjeta("Inflación mensual, " + lab(im.t), nf(im.v, 1) + "%", "Nivel general del IPC nacional. " + pp("infm", im), { k: "infm", key: true }),
    ya && tarjeta("Inflación interanual, " + lab(ya.t), nf(ya.v, 1) + "%", "Suba de precios de los últimos 12 meses. " + pp("infa", ya), { k: "infa" }),
    nu && tarjeta("Inflación núcleo interanual, " + lab(nu.t), nf(nu.v, 1) + "%", "Sin precios regulados ni estacionales. " + pp("infnuca", nu), { k: "infnuca" }),
    rg && tarjeta("Precios regulados, interanual, " + lab(rg.t), nf(rg.v, 1) + "%", "Tarifas, combustibles, transporte, prepagas y otros precios con intervención oficial. " + pp("infrega", rg), { k: "infrega" }),
    es && tarjeta("Precios estacionales, interanual, " + lab(es.t), nf(es.v, 1) + "%", "Frutas, verduras, ropa exterior, turismo y otros bienes con estacionalidad. " + pp("infesta", es), { k: "infesta" })
  ].filter(Boolean).join("");
  enlazar($("infTiles"));
  const ks = desde("2021-01"), L = ks.map(i => lab(idx[i])), c = k => ks.map(i => at(k, i));
  chart("infC1", { type: "line", data: { labels: L, datasets: [ds("Nivel general", c("infa"), 0, { pointRadius: 0, borderWidth: 3 }), ds("Núcleo", c("infnuca"), 1, { pointRadius: 0 }), ds("Regulados", c("infrega"), 2, { pointRadius: 0 }), ds("Estacionales", c("infesta"), 3, { pointRadius: 0 })] }, options: opt("% interanual") });
  const km = desde("2023-01");
  chart("infC4", { type: "bar", data: { labels: km.map(i => lab(idx[i])), datasets: [ds("Nivel general", km.map(i => at("infm", i)), 0), ds("Núcleo", km.map(i => at("infnuc", i)), 1, { type: "line", pointRadius: 0 })] }, options: opt("% mensual") });
  const ir = Math.min(...REG.map(r => (last("ipc_ng_" + r[1]) || { i: -1 }).i).filter(i => i >= 0));
  if (isFinite(ir)) {
    const rr = REG.map(r => ({ n: r[0], v: ia("ipc_ng_" + r[1], ir) })).filter(r => r.v != null).concat([{ n: "Total del país", v: at("infa", ir), tot: true }]).filter(r => r.v != null);
    $("infT2").textContent = "Inflación por región, " + lab(idx[ir]);
    chart("infC2", { type: "bar", data: { labels: rr.map(r => r.n), datasets: [{ label: "Variación interanual (%)", data: rr.map(r => r.v), backgroundColor: rr.map(r => r.tot ? "#5b6573" : PAL[0]) }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { autoSkip: false, maxRotation: 40 } }, y: { title: { display: true, text: "% interanual" } } } } });
  }
  const dv = DIV.filter(([k]) => S[k]), id = dv.length ? Math.min(...dv.map(([k]) => last(k).i)) : -1;
  if (id >= 0) {
    const ff = dv.map(([k, n]) => ({ n, v: ia(k, id) })).filter(f => f.v != null).sort((a, b) => b.v - a.v);
    $("infT3").textContent = "Inflación por rubro, " + lab(idx[id]);
    chart("infC3", { type: "bar", data: { labels: ff.map(f => f.n), datasets: [{ label: "Variación interanual (%)", data: ff.map(f => f.v), backgroundColor: ff.map(f => f.v > (at("infa", id) || 0) ? ROJO : PAL[0]) }] },
      options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "% interanual (en rojo, los rubros que subieron más que el nivel general)" } }, y: { ticks: { autoSkip: false } } } } });
  }
}
const expRun = A.OBR.exp;
A.OBR.exp = () => { expRun(); try { inflacion(); } catch (e) { console.error(e); } };

/* ---------- Fiscal: vencimientos, sostenibilidad y déficit cuasifiscal ---------- */
const DT = window.ECO_DEUDA_TRIM;
const fechaDMA = f => f ? f.slice(8, 10) + "/" + f.slice(5, 7) + "/" + f.slice(0, 4) : "";
function fiscalExtra() {
  const T = [], cu = last("cuasip");
  if (cu) { const cv = Math.abs(cu.v) < 0.005 ? 0 : cu.v, ci = last("cuasi_int");
    T.push(tarjeta("Déficit cuasifiscal del BCRA (% del PIB), 12 meses a " + labQ(cu.t), nf(cv, 2) + "%", (at("cuasip", cu.i - 12) != null ? sg(cv - at("cuasip", cu.i - 12), 2) + " p.p. en un año. " : "") + "Intereses del BCRA por pases, primas y cuentas corrientes remuneradas" + (ci ? ". Último mes publicado por el BCRA: " + lab(ci.t) : ""), { k: "cuasip" })); }
  const vidaTxt = () => { const Sx = DT.sostenibilidad || {}, n = (Sx.periodos || []).length - 1, vp = n >= 0 && Sx.vida_promedio ? Sx.vida_promedio[n] : null; return vp != null ? ". Vida promedio de la deuda: " + nf(vp, 1) + " años" : ""; };
  if (DT && DT.perfil) {
    const P = DT.perfil, j = P.anios.findIndex(a => +a === +DT.corte.slice(0, 4) + 1);
    if (j >= 0) T.push(tarjeta("Vencimientos de deuda en " + P.anios[j] + " (USD millones)", nf(P.capital[j] + P.interes[j], 0), "Capital " + nf(P.capital[j], 0) + " e intereses " + nf(P.interes[j], 0) + ". Administración Central, perfil al " + fechaDMA(DT.corte) + vidaTxt(),
      { arr: P.capital.slice(0, 10).map((c, k) => c + P.interes[k]), pie: pieTxt("Vigente", "corte al " + fechaDMA(DT.corte), "trimestral · Secretaría de Finanzas (Ministerio de Economía), datos trimestrales de la deuda", `<a class="lnk" href="https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda" target="_blank" rel="noopener">Ver planilla oficial</a>`) }));
  }
  $("fmTiles").insertAdjacentHTML("beforeend", extra(T.join("")));
  // v34.4: la deuda bruta sale de la planilla trimestral de Finanzas (se actualiza sola), con su % del PIB oficial
  const sa = DT && DT.saldos, viejo = [...$("fmTiles").querySelectorAll(".tile")].find(t => /^Deuda bruta/.test((t.querySelector(".l") || {}).textContent || ""));
  if (sa && sa.deuda_bruta && sa.deuda_bruta.length) {
    const n = sa.deuda_bruta.length - 1, v = sa.deuda_bruta[n], a = n >= 4 ? sa.deuda_bruta[n - 4] : null, Sx = DT.sostenibilidad || {}, dp = Sx.deuda_pib ? Sx.deuda_pib[Sx.deuda_pib.length - 1] : null;
    const html = extra(tarjeta("Deuda bruta de la Administración Central (USD millones), " + fechaDMA(sa.fechas[n]), nf(v, 0), (a != null ? sg(v - a, 0) + " millones en un año. " : "") + (dp != null ? nf(dp, 1) + "% del PIB según la Secretaría de Finanzas (sin la deuda elegible pendiente de reestructuración)" : ""),
      { arr: sa.deuda_bruta, pie: pieTxt("Vigente", "corte al " + fechaDMA(sa.fechas[n]), "trimestral · Secretaría de Finanzas (Ministerio de Economía), datos trimestrales de la deuda", `<a class="lnk" href="https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda" target="_blank" rel="noopener">Ver planilla oficial</a>`) }));
    if (viejo) viejo.outerHTML = html; else $("fmTiles").insertAdjacentHTML("beforeend", html);
  }
  enlazar($("fmTiles"));
  // vencimientos por año
  const c6 = $("fmC6").closest(".card"), c7 = $("fmC7").closest(".card"), c8 = $("fmC8").closest(".card");
  c6.hidden = c7.hidden = !(DT && DT.perfil);
  if (DT && DT.perfil) {
    const P = DT.perfil, cy = DT.corte.slice(0, 4), labs = P.anios.map(a => a === cy ? "Resto de " + a : /\//.test(a) ? a.split("/")[0] + " en adelante" : a);
    $("fmN6").textContent = `Capital e intereses de la deuda de la Administración Central en situación de pago normal, millones de US$, al tipo de cambio del ${P.tc || fechaDMA(DT.corte)}. Incluye títulos, letras, préstamos de organismos internacionales y adelantos transitorios del BCRA; no incluye el pago eventual de los valores vinculados al PIB. Perfil al ${fechaDMA(DT.corte)} (Secretaría de Finanzas).`;
    chart("fmC6", { type: "bar", data: { labels: labs, datasets: [ds("Capital", P.capital, 0, { stack: "s" }), ds("Intereses", P.interes, 3, { stack: "s" })] }, options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: "US$ millones" } } } } });
    const Sx = DT.sostenibilidad, k0 = Math.max(0, Sx.periodos.indexOf("2017")), cut = a => a.slice(k0), pl = cut(Sx.periodos).map(p => p.replace(/^(\d{4})T(\d)$/, "$2T$1"));
    chart("fmC7", { type: "line", data: { labels: pl, datasets: [ds("Deuda bruta (% del PIB)", cut(Sx.deuda_pib), 0, { yAxisID: "y" }), ds("Intereses pagados (% del PIB, eje derecho)", cut(Sx.intereses_pib), 3, { yAxisID: "y1" })] },
      options: { scales: { y: { title: { display: true, text: "deuda, % del PIB" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "intereses, % del PIB" } } } } });
  }
  c8.hidden = !cu;
  if (cu) { const ks = conDato("cuasip", desde("2017-12")); chart("fmC8", { type: "bar", data: { labels: ks.map(i => labQ(idx[i])), datasets: [ds("Déficit cuasifiscal, 12 meses (% del PIB)", ks.map(i => at("cuasip", i)), 1)] }, options: Object.assign(opt("% del PIB"), { plugins: { legend: { display: false } } }) }); }
}
const fisRun = A.OBR.fm;
A.OBR.fm = () => { fisRun(); try { fiscalExtra(); } catch (e) { console.error(e); } };

/* ---------- Monetario y externo ---------- */
const sumaQ = (k, i, n = 4) => { let s = 0, c = 0; for (let j = i; j >= 0 && c < n; j--) { const x = at(k, j); if (x != null) { s += x; c++; } } return c === n ? s : null; };
function monExtra() {
  const T = [], tc = last("itcrm"), sa = last("saldo"), cc = last("bp_cuenta_corriente"), rv = last("bp_reservas"), ti = last("iti"), bd = last("badlar");
  if (tc) { const x = E.textoTcr(tc); if (x) T.push(tarjeta(x.l, x.v, x.d, { k: "itcrm" })); }
  if (sa) { let s12 = 0; for (let j = sa.i - 11; j <= sa.i; j++) s12 += at("saldo", j) || 0;
    T.push(tarjeta("Balanza comercial (USD millones), " + lab(sa.t), nf(sa.v, 0), "Exportaciones: " + nf(at("expo", sa.i), 0) + " (" + sg(ia("expo", sa.i), 1) + "% interanual). Importaciones: " + nf(at("impo", sa.i), 0) + ". Saldo de 12 meses: " + nf(s12, 0), { k: "saldo" })); }
  if (cc) T.push(tarjeta("Cuenta corriente (USD millones), " + labQ(cc.t), nf(cc.v, 0), "Bienes " + nf(at("bp_bienes", cc.i), 0) + ", servicios " + nf(at("bp_servicios", cc.i), 0) + ". Últimos 4 trimestres: " + nf(sumaQ("bp_cuenta_corriente", cc.i), 0), { k: "bp_cuenta_corriente" }));
  if (rv) T.push(tarjeta("Resultado del balance de pagos (USD millones), " + labQ(rv.t), nf(rv.v, 0), "Variación de los activos de reserva en el trimestre. Últimos 4 trimestres: " + nf(sumaQ("bp_reservas", rv.i), 0), { k: "bp_reservas" }));
  if (ti) T.push(tarjeta("Términos del intercambio, " + labQ(ti.t), nf(ti.v, 1), (at("iti", ti.i - 12) ? sg((ti.v / at("iti", ti.i - 12) - 1) * 100, 1) + "% en un año. " : "") + "Precios de exportación sobre precios de importación, 2004 = 100", { k: "iti" }));
  if (bd) T.push(tarjeta("Tasa BADLAR de bancos privados (TNA), " + lab(bd.t), nf(bd.v, 1) + "%", (at("treal", bd.i) != null ? "Descontada la inflación: " + nf(at("treal", bd.i), 1) + "% anual. " : "") + "Tasa de los plazos fijos de más de $1.000 millones", { k: "badlar" }));
  $("fmTiles").insertAdjacentHTML("beforeend", extra(T.join("")));
  enlazar($("fmTiles"));
  $("fmMsg").innerHTML = '<p class="msg">El dinero, los préstamos y los depósitos en pesos se descuentan con el IPC. El comercio exterior y el balance de pagos están en dólares corrientes del INDEC, y el tipo de cambio real es el índice multilateral del BCRA. Las series también están disponibles en el explorador y como variables de las regresiones.</p>';
  const ks = desde("2017-01"), L = ks.map(i => lab(idx[i]));
  if (S.itcrm) { const v = ks.map(i => at("itcrm", i)), ok = v.filter(x => x != null), m = ok.reduce((a, b) => a + b, 0) / ok.length;
    chart("monC2", { type: "line", data: { labels: L, datasets: [ds("Tipo de cambio real multilateral", v, 0, { pointRadius: 0 }), ds("Promedio desde 2017", v.map(() => m), 5, { pointRadius: 0, borderDash: [6, 4], borderWidth: 1.5 })] }, options: opt("índice 17/12/2015 = 100") }); }
  const k3 = desde("2023-01").filter(i => at("expo", i) != null || at("impo", i) != null);
  chart("monC3", { type: "bar", data: { labels: k3.map(i => lab(idx[i])), datasets: [ds("Exportaciones", k3.map(i => at("expo", i)), 0, { order: 2 }), ds("Importaciones", k3.map(i => at("impo", i)), 3, { order: 2 }), ds("Saldo comercial", k3.map(i => at("saldo", i)), 0, { type: "line", order: 0, pointRadius: 0, borderWidth: 2.5, borderColor: "#0f2b4c", backgroundColor: "#0f2b4c" })] }, options: opt("US$ millones") });
  const kq = conDato("bp_cuenta_corriente", desde("2017-01")), qL = kq.map(i => labQ(idx[i]));
  chart("monC4", { type: "bar", data: { labels: qL, datasets: [ds("Cuenta corriente", kq.map(i => at("bp_cuenta_corriente", i)), 0, { order: 2, backgroundColor: kq.map(i => (at("bp_cuenta_corriente", i) || 0) < 0 ? ROJO : VERDE) }), ds("Resultado del balance de pagos (variación de reservas)", kq.map(i => at("bp_reservas", i)), 0, { type: "line", order: 0, pointRadius: 2, borderColor: "#0f2b4c", backgroundColor: "#0f2b4c" })] }, options: opt("US$ millones por trimestre") });
  const kt = conDato("iti", desde("2016-01"));
  chart("monC5", { type: "line", data: { labels: kt.map(i => labQ(idx[i])), datasets: [ds("Términos del intercambio", kt.map(i => at("iti", i)), 0)] }, options: Object.assign(opt("2004 = 100"), { plugins: { legend: { display: false } } }) });
}
const monRun = A.OBR.mon;
A.OBR.mon = () => { monRun(); try { monExtra(); } catch (e) { console.error(e); } };

/* ---------- Economía regional ---------- */
function regional() {
  const P = window.EPH_POB, nP = P && P.q ? P.q.length : 0, qTxt = q => q ? q.replace(/^(\d{4})T(\d)$/, "$2T$1") : "";
  const ir = Math.min(...REG.map(r => (last("ipc_ng_" + r[1]) || { i: 1e9 }).i)), dq = last("desoc");
  const fila = r => {
    const d = S[r[2]] && dq ? at(r[2], dq.i) : null, d1 = S[r[2]] && dq ? at(r[2], dq.i - 12) : null, inf = isFinite(ir) && ir < 1e9 ? ia("ipc_ng_" + r[1], ir) : null;
    const pb = nP && P.reg[nP - 1] && P.reg[nP - 1][r[3]] ? P.reg[nP - 1][r[3]].p : null, pb1 = nP > 4 && P.reg[nP - 5] && P.reg[nP - 5][r[3]] ? P.reg[nP - 5][r[3]].p : null;
    return { n: r[0], d, d1, inf, pb, pb1, r };
  };
  const F = REG.map(fila), tot = { n: "Total del país", d: dq ? dq.v : null, d1: dq ? at("desoc", dq.i - 12) : null, inf: isFinite(ir) && ir < 1e9 ? at("infa", ir) : null, pb: nP ? P.nat[nP - 1].p : null, pb1: nP > 4 ? P.nat[nP - 5].p : null };
  const c = (x, d = 1) => x == null ? "–" : nf(x, d) + "%";
  $("regTab").tBodies[0].innerHTML = F.concat([tot]).map(f => `<tr${f === tot ? ' style="font-weight:700"' : ""}><td>${esc(f.n)}</td><td>${c(f.d)}</td><td>${c(f.d1)}</td><td>${c(f.inf)}</td><td>${c(f.pb)}</td><td>${c(f.pb1)}</td></tr>`).join("");
  $("regTab").tHead.rows[0].cells[1].textContent = "Desocupación" + (dq ? ", " + labQ(dq.t) : "");
  $("regTab").tHead.rows[0].cells[3].textContent = "Inflación interanual" + (isFinite(ir) && ir < 1e9 ? ", " + lab(idx[ir]) : "");
  $("regTab").tHead.rows[0].cells[4].textContent = "Pobreza (personas)" + (nP ? ", " + qTxt(P.q[nP - 1]) : "");
  const faltan = F.filter(f => f.d == null).map(f => f.n);
  $("regNota").textContent = "Desocupación: tasas de la EPH que publica el INDEC por región. Inflación: IPC del INDEC por región. Pobreza: porcentaje de personas bajo la línea de pobreza, calculado por la plataforma con los microdatos trimestrales de la EPH (el INDEC publica la cifra oficial por semestre)." + (faltan.length ? " Todavía sin la desocupación de: " + faltan.join(", ") + "." : "");
  // tarjetas: la región más alejada del total en cada indicador
  const max = key => F.filter(f => f[key] != null).sort((a, b) => b[key] - a[key])[0];
  const mD = max("d"), mP = max("pb"), mI = max("inf"), T = [];
  if (mD) T.push(tarjeta("Desocupación más alta: " + mD.n + ", " + labQ(dq.t), nf(mD.d, 1) + "%", (mD.d1 != null ? sg(mD.d - mD.d1, 1) + " p.p. en un año. " : "") + "Total del país: " + c(tot.d), { k: mD.r[2] }));
  if (mP) T.push(tarjeta("Pobreza más alta: " + mP.n + ", " + qTxt(P.q[nP - 1]), nf(mP.pb, 1) + "%", (mP.pb1 != null ? sg(mP.pb - mP.pb1, 1) + " p.p. en un año. " : "") + "Total del país: " + c(tot.pb),
    { arr: P.reg.map(o => o && o[mP.r[3]] ? o[mP.r[3]].p : null), pie: pieTxt("Calculado", qTxt(P.q[nP - 1]), "trimestral · calculado con los microdatos de la EPH (INDEC)", `<button type="button" class="lnk" data-indicador="pob">Ver en Empleo e ingresos</button>`) }));
  if (mI) T.push(tarjeta("Inflación interanual más alta: " + mI.n + ", " + lab(idx[ir]), nf(mI.inf, 1) + "%", "Total del país: " + c(tot.inf), { k: "ipc_ng_" + mI.r[1], arr: null }));
  $("regTiles").innerHTML = T.join(""); enlazar($("regTiles"));
  const qp = (($("pvT1") || {}).textContent || "").match(/\d T\d{4}|\dT\d{4}/);
  $("pvTiles").querySelectorAll(".tile").forEach(t => { if (!t.querySelector(".pie")) t.insertAdjacentHTML("beforeend", pieTxt("Publicado", qp ? qp[0] : "último trimestre", "trimestral · SIPA, asalariados registrados del sector privado por provincia, desestacionalizados (Secretaría de Trabajo)")); });
  if (mI) { const t = $("regTiles").lastElementChild, sp = t.querySelector(".spark"); if (sp) sp.outerHTML = sparkArr(conDato("ipc_ng_" + mI.r[1], desde("2023-01")).map(i => ia("ipc_ng_" + mI.r[1], i))); }
  if (nP) chart("regC1", { type: "bar", data: { labels: F.map(f => f.n), datasets: [ds(qTxt(P.q[nP - 1]), F.map(f => f.pb), 0), ds(nP > 4 ? qTxt(P.q[nP - 5]) : "Un año antes", F.map(f => f.pb1), 7)] }, options: { scales: { x: { ticks: { autoSkip: false, maxRotation: 40 } }, y: { title: { display: true, text: "% de personas" } } } } });
  const kq = dq ? conDato("desoc", desde("2017-01")) : [];
  chart("regC2", { type: "line", data: { labels: kq.map(i => labQ(idx[i])), datasets: REG.filter(r => S[r[2]]).map((r, j) => ds(r[0], kq.map(i => at(r[2], i)), j, { pointRadius: 0 })).concat([ds("Total del país", kq.map(i => at("desoc", i)), 7, { pointRadius: 0, borderDash: [5, 4], borderWidth: 2.5, borderColor: "#0f2b4c", backgroundColor: "#0f2b4c" })]) }, options: opt("% de la población activa") });
}
/* Actividad por provincia: ventas en supermercados del INDEC por jurisdicción, descontada la inflación de bienes de su región
   (IPC de bienes: con el nivel general, que incluye servicios, la caída nacional salía unos 3,5 puntos mayor que la que publica
   el INDEC a precios constantes; con el de bienes la diferencia queda en alrededor de 1 punto).
   Se comparan los últimos 3 meses contra los mismos 3 meses del año anterior, para que un mes atípico no domine la lectura. */
const JUR = [["caba", "Ciudad de Buenos Aires", "gba"], ["gba24", "24 partidos del GBA", "gba"], ["resto_ba", "Resto de Buenos Aires", "ana"], ["catamarca", "Catamarca", "noa"], ["chaco", "Chaco", "nea"], ["chubut", "Chubut", "nia"],
  ["cordoba", "Córdoba", "ana"], ["corrientes", "Corrientes", "nea"], ["entre_rios", "Entre Ríos", "ana"], ["formosa", "Formosa", "nea"], ["jujuy", "Jujuy", "noa"], ["la_pampa", "La Pampa", "ana"], ["la_rioja", "La Rioja", "noa"],
  ["mendoza", "Mendoza", "uyo"], ["misiones", "Misiones", "nea"], ["neuquen", "Neuquén", "nia"], ["rio_negro", "Río Negro", "nia"], ["salta", "Salta", "noa"], ["san_juan", "San Juan", "uyo"], ["san_luis", "San Luis", "uyo"],
  ["santa_cruz", "Santa Cruz", "nia"], ["santa_fe", "Santa Fe", "ana"], ["santiago", "Santiago del Estero", "noa"], ["tierra_del_fuego", "Tierra del Fuego", "nia"], ["tucuman", "Tucumán", "noa"]];
const ventasReales = (k, reg) => {
  const N = window.ECO_NUCLEO, v = S[k] && S[k].v, p = S["ipc_bien_" + reg] && S["ipc_bien_" + reg].v; if (!N || !v || !p) return null;
  const real = N.deflactar(v, p, p.length - 1), ant = (i, anual) => i - (anual ? 12 : 1), ven = (i, m) => i - m + 1 < 0 ? null : Array.from({ length: m }, (_, j) => i - m + 1 + j);
  return N.transformar(N.transformar(real, "pm3", ant, { ventana: ven }), "vi", ant);
};
function actividadProvincial() {
  const caja = $("provAct"), F = JUR.map(([s, n, r]) => ({ n, r, ser: ventasReales("super_prov_" + s, r) })).filter(f => f.ser);
  caja.hidden = F.length < 20; if (caja.hidden) return;
  let iL = Math.min(...F.map(f => { let i = f.ser.length - 1; while (i >= 0 && f.ser[i] == null) i--; return i; }));
  const filas = F.map(f => ({ n: f.n, v: f.ser[iL] })).filter(f => f.v != null).sort((a, b) => b.v - a.v), t = idx[iL], per = lab(idx[iL - 2]) + " a " + lab(t);
  $("provActT").textContent = "Ventas en supermercados por provincia, descontada la inflación, " + per;
  $("provActN").textContent = `Variación de los últimos 3 meses (${per}) contra los mismos meses del año anterior. Ventas a precios corrientes de la Encuesta de supermercados del INDEC por jurisdicción, descontadas con el IPC de bienes de la región de cada provincia. Es un indicador del consumo en grandes cadenas, no de toda la actividad provincial. En verde, las jurisdicciones donde las ventas crecieron; en rojo, donde cayeron.`;
  const sube = filas.filter(f => f.v > 0).length, nac = last("super_const"), ianac = nac ? ia("super_const", nac.i) : null;
  const pie = pieTxt("Calculado", per, "mensual · calculado con la Encuesta de supermercados (INDEC, cuadro 6) y el IPC de bienes regional del INDEC");
  const arrJ = nombre => { const f = F.find(x => x.n === nombre); return f ? f.ser.slice(-24) : []; };
  $("provActTiles").innerHTML = [
    nac && ianac != null && tarjeta("Ventas en supermercados, total del país, " + lab(nac.t), vv(ianac, sg(ianac, 1) + "%"), "Variación interanual a precios constantes (INDEC)", { arr: conDato("super_const", desde("2024-01")).map(i => ia("super_const", i)), pie: pieTxt("Publicado", lab(nac.t), "mensual · INDEC, Encuesta de supermercados") }),
    tarjeta("Provincias con más ventas que un año antes", sube + " de " + filas.length, "Últimos 3 meses contra el mismo período del año anterior, descontada la inflación", { arr: [], pie }),
    tarjeta("Mayor suba: " + filas[0].n, vv(filas[0].v, sg(filas[0].v, 1) + "%"), "Ventas en supermercados, descontada la inflación", { arr: arrJ(filas[0].n), pie }),
    tarjeta("Mayor caída: " + filas[filas.length - 1].n, vv(filas[filas.length - 1].v, sg(filas[filas.length - 1].v, 1) + "%"), "Ventas en supermercados, descontada la inflación", { arr: arrJ(filas[filas.length - 1].n), pie })
  ].filter(Boolean).join("");
  chart("provActC1", { type: "bar", data: { labels: filas.map(f => f.n), datasets: [{ label: "Variación interanual real (%)", data: filas.map(f => f.v), backgroundColor: filas.map(f => f.v < 0 ? ROJO : VERDE) }] },
    options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "% interanual, descontada la inflación" } }, y: { ticks: { autoSkip: false } } } } });
}
const provRun = A.OBR.prov;
A.OBR.prov = () => { provRun(); try { regional(); } catch (e) { console.error(e); } try { actividadProvincial(); } catch (e) { console.error(e); } };
}
