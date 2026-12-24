/* econometria_flujo.js · v35 (Etapa 5): integración, cointegración y causalidad en un mismo flujo, con cualquier serie.
   Paso 1: orden de integración de cada variable (ADF con rezagos por AIC y KPSS, en niveles, primeras y segundas diferencias).
   Paso 2: cointegración (Engle y Granger, y Johansen con traza y máximo autovalor).
   Paso 3: causalidad de Granger (Toda y Yamamoto en niveles, válida con cualquier orden de integración, y la prueba F del VAR estacionario).
   Paso 4: modelo de corrección de error (VECM) cuando hay cointegración entre variables I(1).
   Paso 5: correlograma de los residuos. Todo se calcula en el navegador con series_pruebas.js, contrastado con statsmodels.
   También agrega la pestaña «Correlograma» a la regresión de series de tiempo. */
(function () {
  "use strict";
  const A = window.APP, E = window.ECO, ST = window.ECO_ST;
  const host = document.getElementById("ecoCoi");
  if (!A || !E || !ST || !host) return;
  const { $, esc, nf, SR, chart, ds } = A, S = SR.S;
  const lab = t => E.lab(t), labQ = t => E.labQ ? E.labQ(t) : E.lab(t);
  const pTxt = p => p == null || !isFinite(p) ? "–" : p < 0.001 ? "<0,001" : nf(p, 3);
  const TR = { log: "Logaritmo", niv: "Nivel", dm: "Variación % mensual" };
  const CASOS = {
    guia: { n: "Caso guía: inflación y emisión monetaria", v: [["ipc", "log"], ["base", "log"]],
      d: "IPC nacional y base monetaria, ambos en logaritmo. La pregunta clásica: ¿la emisión anticipa a la inflación, la inflación a la emisión, o ninguna a la otra? El flujo primero mira el orden de integración de cada serie, después si comparten una tendencia de largo plazo y por último la causalidad en el sentido de Granger." },
    ccl: { n: "Dólares financieros: contado con liquidación y MEP", v: [["ccl", "log"], ["mep", "log"]], d: "Dos cotizaciones que deberían moverse juntas en el largo plazo: el caso típico de cointegración." },
    tci: { n: "Tipo de cambio mayorista e IPC", v: [["tc", "log"], ["ipc", "log"]], d: "Relación entre el dólar oficial y los precios, en niveles (logaritmos)." },
    m2i: { n: "M2 privado e IPC", v: [["m2p", "log"], ["ipc", "log"]], d: "El agregado monetario amplio y los precios, en logaritmos." }
  };

  // resultados del flujo: el mismo armado sirve para esta herramienta (prefijo cf) y para el constructor de modelos
  const plantilla = P => `
  <div>
    <div id="${P}Conc"></div>
    <div class="tiles" id="${P}Tiles"></div>
    <div class="card"><h3>Series del análisis</h3><p class="note" id="${P}SerN">Cada serie estandarizada (media 0 y desvío 1) para verlas juntas.</p><div class="cv sm"><canvas id="${P}C0"></canvas></div></div>
    <div class="card cfPaso"><h3>Paso 1 · Orden de integración</h3>
      <div class="scroll"><table class="stack" id="${P}Int"><thead><tr><th>Variable</th><th>ADF niveles (p)</th><th>KPSS niveles (p)</th><th>ADF 1.ª dif. (p)</th><th>KPSS 1.ª dif. (p)</th><th>ADF 2.ª dif. (p)</th><th>Orden</th></tr></thead><tbody></tbody></table></div>
      <p class="note">ADF: la hipótesis nula es raíz unitaria (p bajo: estacionaria). KPSS: la nula es estacionariedad (p bajo: no estacionaria). Rezagos del ADF elegidos por AIC y del KPSS por el método de Hobijn; valores p de MacKinnon. KPSS informa p entre 0,01 y 0,10: fuera de ese rango se muestra el extremo de la tabla.</p></div>
    <div class="card cfPaso"><h3>Paso 2 · Cointegración</h3><div id="${P}CoiN"></div>
      <div class="two"><div><h4 class="small">Engle y Granger</h4><div class="scroll"><table class="stack" id="${P}EG"><thead><tr><th>Relación</th><th>Estadístico</th><th>Crítico 5%</th><th>Valor p</th></tr></thead><tbody></tbody></table></div></div>
      <div><h4 class="small">Johansen</h4><div class="scroll"><table class="stack" id="${P}Jo"><thead><tr><th>Hipótesis nula</th><th>Traza</th><th>Crítico 5%</th><th>Máximo autovalor</th><th>Crítico 5%</th></tr></thead><tbody></tbody></table></div></div></div>
      <p class="note" id="${P}CoiNota"></p></div>
    <div class="card cfPaso"><h3>Paso 3 · Causalidad de Granger</h3><div id="${P}GrN"></div>
      <div class="scroll"><table class="stack" id="${P}Gr"><thead><tr><th>Hipótesis nula</th><th>Toda y Yamamoto: χ² (p)</th><th>VAR estacionario: F (p)</th><th>Lectura</th></tr></thead><tbody></tbody></table></div>
      <p class="note" id="${P}GrNota"></p></div>
    <div class="card cfPaso" id="${P}VecmCard"><h3>Paso 4 · Modelo de corrección de error (VECM)</h3><div id="${P}Vecm"></div></div>
    <div class="card cfPaso"><h3>Paso 5 · Correlograma de los residuos</h3>
      <div class="two"><label>Ecuación<select id="${P}ResV"></select></label><label>Rezagos del correlograma<input id="${P}ResL" type="number" min="4" max="36" value="18"></label></div>
      <div class="two"><div><h4 class="small">Autocorrelación (ACF)</h4><div class="cv sm"><canvas id="${P}C1"></canvas></div></div><div><h4 class="small">Autocorrelación parcial (PACF)</h4><div class="cv sm"><canvas id="${P}C2"></canvas></div></div></div>
      <p class="note" id="${P}LB"></p></div>
    <p class="note">Las pruebas replican statsmodels (adfuller, kpss, coint, coint_johansen, VAR y VECM) y se contrastan con él en cada actualización. La cointegración describe una relación de largo plazo y la causalidad de Granger dice si una serie ayuda a pronosticar a otra: ninguna de las dos identifica un efecto causal.</p>
  </div>`;

  /* ---------- armado de la vista ---------- */
  const bar = document.createElement("div");
  bar.className = "ecoModo"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Modo de cointegración");
  bar.innerHTML = '<span class="small mute">Trabajar con</span><button type="button" data-cm="flujo" aria-pressed="true">Cualquier serie: integración, cointegración y causalidad</button>' +
    '<button type="button" data-cm="pub" aria-pressed="false">Ejemplos publicados (Python)</button><p class="small mute" id="cfModoNota" style="margin:4px 0 0;flex-basis:100%"></p>';
  const caja = document.createElement("div"); caja.id = "ciFlujo"; caja.className = "grid";
  caja.innerHTML = `
  <div class="ctl">
    <label>Caso<select id="cfCaso">${Object.entries(CASOS).map(([k, c]) => `<option value="${k}">${esc(c.n)}</option>`).join("")}<option value="propio">Series propias</option></select></label>
    <div><b class="small">Variables (de 2 a 4)</b><div id="cfVars" class="regs"></div>
      <span class="pk" style="position:relative;display:block"><input type="search" id="cfAdd" placeholder="Agregar serie: buscar" aria-label="Agregar serie al análisis" autocomplete="off"><span class="gqres" id="cfAddRes" hidden style="top:44px"></span></span></div>
    <label>Términos determinísticos<select id="cfDet"><option value="co">Constante (recomendado)</option><option value="n">Ninguno</option><option value="lo">Constante y tendencia lineal</option></select></label>
    <label>Rezagos<select id="cfCrit"><option value="aic">Automático por AIC (recomendado)</option><option value="bic">Automático por BIC</option><option value="hqic">Automático por HQ</option><option value="fijo">Fijos</option></select></label>
    <label id="cfRezL" hidden>Rezagos en diferencias (VECM)<input id="cfRez" type="number" min="0" max="12" value="1"></label>
    <div class="two"><label>Desde<select id="cfDesde"></select></label><label>Hasta<select id="cfHasta"></select></label></div>
    <p class="small" style="margin:0"><button type="button" class="lnk" id="cfHist">Usar la historia empalmada de las series elegidas</button> <span class="mute" id="cfHistNota"></span></p>
    <p class="note" id="cfCasoTxt" style="margin:0"></p>
  </div>
  ${plantilla("cf")}`;
  host.prepend(caja); host.prepend(bar);
  const st = document.createElement("style");
  st.textContent = "#ecoCoi>#ciFlujo{grid-column:1/-1}#ecoCoi.modo-flujo>:not(#ciFlujo):not(.ecoModo){display:none}#ecoCoi:not(.modo-flujo)>#ciFlujo{display:none}" +
    ".cfPaso h4{margin:6px 0}.cfOrden{display:inline-block;padding:1px 8px;border-radius:10px;background:var(--panel);font-weight:600}.cfOrden.ok{background:rgba(25,135,84,.14)}.cfOrden.alerta{background:rgba(214,140,28,.18)}" +
    "#cfVars .rg{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;margin-bottom:6px}#cfVars .rg select{grid-column:1/-1}";
  document.head.appendChild(st);
  const NOTA = { flujo: "De 2 a 4 series de la misma frecuencia. Se calcula en el navegador: orden de integración, cointegración, causalidad de Granger y, si corresponde, el VECM.", pub: "Resultados versionados del motor Python (statsmodels) para especificaciones publicadas, con pronóstico e impulso-respuesta." };
  let modoAct = "flujo";
  function modo(m) {
    modoAct = m === "pub" ? "pub" : "flujo"; host.classList.toggle("modo-flujo", modoAct === "flujo");
    bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cm === modoAct))); $("cfModoNota").textContent = NOTA[modoAct];
    if (modoAct === "flujo") correr(); else origCoi && origCoi();
  }
  bar.addEventListener("click", e => { const b = e.target.closest("button[data-cm]"); if (b) modo(b.dataset.cm); });
  A.coiModo = modo;

  /* ---------- estado y controles ---------- */
  let vars = CASOS.guia.v.map(([k, tr]) => ({ k, tr }));
  const meses = () => SR.idx.slice();
  function llenarFechas() {
    const d = $("cfDesde"), h = $("cfHasta"), vd = d.value, vh = h.value, op = meses().map(t => `<option value="${t}">${esc(lab(t))}</option>`).join("");
    d.innerHTML = op; h.innerHTML = op; d.value = vd && [...d.options].some(o => o.value === vd) ? vd : d.options[0].value; h.value = vh && [...h.options].some(o => o.value === vh) ? vh : h.options[h.options.length - 1].value;
  }
  function pintarVars() {
    $("cfVars").innerHTML = vars.map((v, i) => `<div class="rg" data-i="${i}"><span class="small"><b>${i + 1}.</b> ${esc(S[v.k] ? S[v.k].n : v.k)}</span><button type="button" class="btn alt" data-q aria-label="Quitar ${esc(S[v.k] ? S[v.k].n : v.k)}" ${vars.length <= 2 ? "disabled" : ""}>✕</button><select data-tr aria-label="Transformación">${Object.entries(TR).map(([k, n]) => `<option value="${k}" ${k === v.tr ? "selected" : ""}>${n}</option>`).join("")}</select></div>`).join("");
    $("cfAdd").disabled = vars.length >= 4; $("cfAdd").placeholder = vars.length >= 4 ? "Máximo 4 series" : "Agregar serie: buscar";
  }
  $("cfVars").addEventListener("change", e => { const rg = e.target.closest(".rg"); if (rg && e.target.matches("[data-tr]")) { vars[+rg.dataset.i].tr = e.target.value; $("cfCaso").value = "propio"; correr(); } });
  $("cfVars").addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (!b || vars.length <= 2) return; vars.splice(+b.closest(".rg").dataset.i, 1); $("cfCaso").value = "propio"; pintarVars(); correr(); });
  const frec = k => (S[k] && S[k].f) || "M";
  const candidatos = () => Object.keys(S).filter(k => !vars.some(v => v.k === k) && S[k] && !S[k].csv && frec(k) === frec(vars[0].k) && (S[k].v || []).some(v => v != null))
    .map(k => ({ key: k, nombre: S[k].n, unidad: S[k].u, detalle: [frec(k) === "T" ? "Trimestral" : "Mensual", S[k].u, S[k].src && S[k].src.fuente].filter(Boolean).join(" · ") }));
  if (E.sugerencias) E.sugerencias($("cfAdd"), candidatos, x => { if (vars.length >= 4) return; vars.push({ k: x.key, tr: (S[x.key].u || "").includes("%") ? "niv" : "log" }); $("cfCaso").value = "propio"; $("cfAdd").value = ""; pintarVars(); correr(); }, { panel: $("cfAddRes") });
  $("cfCaso").addEventListener("change", () => { const c = CASOS[$("cfCaso").value]; if (c) { vars = c.v.filter(([k]) => S[k]).map(([k, tr]) => ({ k, tr })); pintarVars(); } correr(); });
  $("cfCrit").addEventListener("change", () => { $("cfRezL").hidden = $("cfCrit").value !== "fijo"; correr(); });
  ["cfDet", "cfRez", "cfDesde", "cfHasta"].forEach(id => $(id).addEventListener("change", correr));
  $("cfResV").addEventListener("change", () => ultimo && correlograma(ultimo)); $("cfResL").addEventListener("change", () => ultimo && correlograma(ultimo));
  $("cfHist").addEventListener("click", async () => {
    const nota = $("cfHistNota"); if (!A.historiaLarga) { nota.textContent = "No disponible."; return; }
    nota.textContent = "Cargando…"; const hs = await Promise.all(vars.map(v => A.historiaLarga(v.k).catch(() => null)));
    llenarFechas(); const ini = vars.map(v => SR.idx[S[v.k].v.findIndex(x => x != null)]).filter(Number.isFinite), t0 = Math.max(...ini);
    if ([...$("cfDesde").options].some(o => +o.value === t0)) $("cfDesde").value = t0;
    const con = vars.filter((v, i) => hs[i]); nota.textContent = (con.length ? con.map(v => S[v.k].n + " desde " + lab(S[v.k].hist.desde)).join("; ") + ". " : "Ninguna serie tiene historia empalmada. ") + "La muestra usa el período común.";
    correr();
  });
  window.addEventListener("eco:malla", () => llenarFechas());

  /* ---------- cálculo ---------- */
  function datos() {
    if (vars.length < 2) throw Error("Hacen falta al menos dos series.");
    const fs = new Set(vars.map(v => frec(v.k))); if (fs.size > 1) throw Error("Las series tienen distinta frecuencia: elegí series de la misma frecuencia.");
    const f = [...fs][0], d0 = +$("cfDesde").value, d1 = +$("cfHasta").value;
    const cols = vars.map(v => { const s = S[v.k]; if (!s) throw Error("Serie no disponible: " + v.k); if (v.tr === "log" && s.v.some(x => x != null && x <= 0)) throw Error(s.n + ": tiene valores negativos o cero, no admite logaritmo."); return E.tfSerie(s, v.tr); });
    const ok = SR.idx.map((t, i) => t >= d0 && t <= d1 && (f !== "T" || t % 3 === 2) && cols.every(c => c[i] != null && isFinite(c[i])));
    let best = [0, -1], s0 = null; for (let i = 0; i <= ok.length; i++) { if (i < ok.length && ok[i]) { if (s0 == null) s0 = i; } else if (s0 != null) { const largo = best[1] - best[0] + 1; if (i - s0 > largo) best = [s0, i - 1]; s0 = null; } }
    const filas = []; for (let i = best[0]; i <= best[1]; i++) if (ok[i]) filas.push(i);
    const minimo = f === "T" ? 40 : 60; if (filas.length < minimo) throw Error(`La muestra común continua tiene ${filas.length} períodos y hacen falta al menos ${minimo}: ampliá el rango o usá la historia empalmada.`);
    const conDato = ok.filter(Boolean).length;
    return { f, Y: filas.map(i => cols.map(c => c[i])), t: filas.map(i => SR.idx[i]), nombres: vars.map(v => S[v.k].n + (v.tr === "log" ? " (log)" : v.tr === "dm" ? " (var. % mensual)" : "")), cortos: vars.map(v => S[v.k].n), conDato };
  }
  function analizar(D, op = {}) {
    const det = op.det || $("cfDet").value, K = D.Y[0].length, T = D.Y.length, s = D.f === "T" ? 4 : 12;
    const col = j => D.Y.map(r => r[j]);
    const integ = D.nombres.map((n, j) => { try { return ST.integracion(col(j)); } catch (e) { return { clase: "sin dato", lectura: e.message, d: null, err: e.message }; } });
    const maxl = Math.max(1, Math.min(s === 12 ? 12 : 8, Math.floor(T / 10))), vs = ST.vecmSelectOrder(D.Y, maxl, det);
    const crit = op.crit || $("cfCrit").value, kAr = crit === "fijo" ? Math.max(0, Math.min(12, Math.round(+(op.rez != null ? op.rez : $("cfRez").value) || 0))) : vs.sel[crit];
    const detOrder = det === "n" ? -1 : det === "lo" ? 1 : 0, jo = ST.johansen(D.Y, detOrder, kAr), rg = ST.rango(jo);
    const egTrend = det === "lo" ? "ct" : "c", eg = []; // cada variable como dependiente de las demás
    for (let j = 0; j < K; j++) { try { eg.push({ j, r: ST.coint(col(j), D.Y.map(r => r.filter((_, c) => c !== j)), { trend: egTrend }) }); } catch (e) { eg.push({ j, err: e.message }); } }
    const clases = integ.map(x => x.clase), todasI1 = clases.every(c => c === "I(1)"), ds_ = integ.map(x => x.d), conocidos = ds_.filter(d => d != null);
    const dmax = Math.max(1, ...(conocidos.length ? conocidos : [1]), ds_.some(d => d == null) ? 2 : 0);
    const r = rg.traza, hayVecm = todasI1 && r >= 1 && r <= K - 1;
    // causalidad: Toda y Yamamoto en niveles (p = kAr + 1 rezagos, más dmax) y prueba F en el VAR estacionario (cada serie diferenciada según su orden)
    const pLev = kAr + 1, dEst = ds_.map(d => d == null ? 1 : Math.min(d, 2)), dmx = Math.max(...dEst);
    const Yest = []; for (let t = dmx; t < T; t++) Yest.push(dEst.map((d, j) => d === 0 ? D.Y[t][j] : d === 1 ? D.Y[t][j] - D.Y[t - 1][j] : D.Y[t][j] - 2 * D.Y[t - 1][j] + D.Y[t - 2][j]));
    const pEst = dEst.every(d => d === 0) ? pLev : Math.max(1, kAr), trendV = det === "lo" ? "ct" : det === "n" ? "n" : "c";
    const gr = []; for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) if (i !== j) {
      let ty = null, fv = null; try { ty = ST.todaYamamoto(D.Y, pLev, dmax, i, j, trendV === "n" ? "c" : trendV); } catch (e) { ty = { err: e.message }; }
      try { fv = ST.granger(Yest, pEst, i, j, trendV === "n" ? "c" : trendV); } catch (e) { fv = { err: e.message }; }
      gr.push({ caused: i, causing: j, ty, fv });
    }
    let vec = null; if (hayVecm) { try { vec = ST.vecm(D.Y, kAr, r, det); } catch (e) { vec = { err: e.message }; } }
    const resV = vec && !vec.err ? vec.residuos : ST.varFit(D.Y, pLev, { trend: trendV }).R;
    return { D, det, K, T, integ, vs, kAr, maxl, crit, jo, rg, eg, dmax, todasI1, r, hayVecm, gr, pLev, pEst, dEst, vec, resV, resOrigen: vec && !vec.err ? "VECM" : "VAR en niveles con " + pLev + (pLev === 1 ? " rezago" : " rezagos") };
  }

  /* ---------- presentación ---------- */
  let ultimo = null;
  const ordenTag = x => `<span class="cfOrden ${x.clase === "I(0)" || x.clase === "I(1)" ? "ok" : "alerta"}">${esc(x.clase)}</span>`;
  function pintar(R, P = "cf") {
    const { D, K, integ, jo, rg, eg, gr, vec } = R, n = D.nombres, nn = D.cortos, labT = D.f === "T" ? labQ : lab;
    const desc = { aic: "AIC", bic: "BIC", hqic: "HQ", fijo: "fijados" };
    $(P + "SerN").textContent = `Cada serie estandarizada (media 0 y desvío 1) para verlas juntas. Muestra común continua: ${labT(D.t[0])} a ${labT(D.t.at(-1))} (${R.T} períodos${D.conDato > R.T ? ", de " + D.conDato + " con dato en todas" : ""}).`;
    chart(P + "C0", { type: "line", data: { labels: D.t.map(labT), datasets: n.map((nm, j) => { const c = D.Y.map(r => r[j]), m = c.reduce((a, b) => a + b, 0) / c.length, sd = Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / c.length) || 1; return ds(nm, c.map(v => (v - m) / sd), j); }) },
      options: { plugins: { legend: { position: "top" } }, scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "desvíos respecto de la media" } } } } });
    // paso 1
    $(P + "Int").tBodies[0].innerHTML = integ.map((x, j) => x.err ? `<tr><td>${esc(n[j])}</td><td colspan="6">${esc(x.err)}</td></tr>` :
      `<tr><td>${esc(n[j])}</td><td>${pTxt(x.niveles.adf_p)}</td><td>${pTxt(x.niveles.kpss_p)}${x.niveles.kpss.fueraDeTabla ? (x.niveles.kpss.fueraDeTabla === "menor" ? " o menos" : " o más") : ""}</td><td>${pTxt(x.diferencias.adf_p)}</td><td>${pTxt(x.diferencias.kpss_p)}${x.diferencias.kpss.fueraDeTabla ? (x.diferencias.kpss.fueraDeTabla === "menor" ? " o menos" : " o más") : ""}</td><td>${pTxt(x.adf_p_segundas_diferencias)}</td><td>${ordenTag(x)}<br><span class="small mute">${esc(x.lectura.replace(/^[^:]+:\s*/, ""))}</span></td></tr>`).join("");
    // paso 2
    const exploratorio = !R.todasI1;
    $(P + "CoiN").innerHTML = exploratorio ? `<p class="msg warn">Los órdenes de integración no son todos I(1) (${esc(integ.map((x, j) => nn[j] + ": " + x.clase).join("; "))}). Las pruebas de cointegración suponen variables I(1): sus resultados se muestran como exploración y no definen un modelo.</p>` : "";
    $(P + "EG").tBodies[0].innerHTML = eg.map(e => e.err ? `<tr><td>${esc(nn[e.j])}</td><td colspan="3">${esc(e.err)}</td></tr>` : `<tr><td>${esc(nn[e.j])} sobre ${esc(nn.filter((_, c) => c !== e.j).join(" y "))}</td><td>${nf(e.r.stat, 2)}</td><td>${nf(e.r.crit["5%"], 2)}</td><td>${pTxt(e.r.p)}</td></tr>`).join("");
    $(P + "Jo").tBodies[0].innerHTML = jo.trace.map((t, i) => `<tr><td>r ≤ ${i}</td><td>${nf(t, 2)}${t > jo.cvt[i][1] ? " *" : ""}</td><td>${nf(jo.cvt[i][1], 2)}</td><td>${nf(jo.maxEig[i], 2)}${jo.maxEig[i] > jo.cvm[i][1] ? " *" : ""}</td><td>${nf(jo.cvm[i][1], 2)}</td></tr>`).join("");
    const detTxt = { co: "constante sin restringir (caso 3 de Johansen)", n: "sin términos determinísticos", lo: "constante y tendencia lineal" }[R.det];
    const egRej = eg.filter(e => e.r && e.r.p < 0.05).length;
    $(P + "CoiNota").innerHTML = `Johansen con ${R.kAr} ${R.kAr === 1 ? "rezago" : "rezagos"} en diferencias (${desc[R.crit]}${R.crit !== "fijo" ? `; AIC ${R.vs.sel.aic}, BIC ${R.vs.sel.bic}, HQ ${R.vs.sel.hqic}` : ""}) y ${detTxt}. * rechaza la hipótesis nula al 5%. Rango por traza: <b>${rg.traza}</b>; por máximo autovalor: <b>${rg.maxEig}</b>${rg.traza !== rg.maxEig ? " (no coinciden: conviene mirar la sensibilidad a los rezagos)" : ""}. Engle y Granger: ADF sin constante sobre los residuos de la regresión en niveles, con valores críticos de MacKinnon para ${K} variables; ${egRej ? `rechaza la ausencia de cointegración en ${egRej} de ${eg.length} normalizaciones` : "no rechaza la ausencia de cointegración en ninguna normalización"}.${R.det === "lo" ? " Con tendencia lineal el contraste de Johansen tiende a rechazar de más: no lo uses solo para decidir el rango." : ""}`;
    // paso 3
    const tyOk = gr.every(g => g.ty && !g.ty.err);
    $(P + "GrN").innerHTML = `<p class="note" style="margin-top:0">Toda y Yamamoto: VAR en niveles con ${R.pLev} ${R.pLev === 1 ? "rezago" : "rezagos"} más ${R.dmax} adicional${R.dmax > 1 ? "es" : ""} (el orden máximo de integración), y prueba de Wald solo sobre los primeros ${R.pLev}; es válida con series I(0), I(1) o I(2), cointegradas o no. VAR estacionario: cada serie diferenciada según su orden (${esc(nn.map((x, j) => x + " " + (R.dEst[j] === 0 ? "en niveles" : R.dEst[j] === 1 ? "en primera diferencia" : "en segunda diferencia")).join("; "))}), con ${R.pEst} ${R.pEst === 1 ? "rezago" : "rezagos"}.</p>`;
    const lee = g => { const p = g.ty && !g.ty.err ? g.ty.p : g.fv && !g.fv.err ? g.fv.p : null; if (p == null) return "–"; return p < 0.05 ? `<b>${esc(nn[g.causing])}</b> ayuda a anticipar a ${esc(nn[g.caused])}` : `No hay evidencia de que ${esc(nn[g.causing])} anticipe a ${esc(nn[g.caused])}`; };
    $(P + "Gr").tBodies[0].innerHTML = gr.map(g => `<tr><td>${esc(nn[g.causing])} no causa en el sentido de Granger a ${esc(nn[g.caused])}</td><td>${g.ty && !g.ty.err ? nf(g.ty.wald, 2) + " (" + pTxt(g.ty.p) + ")" : esc(g.ty && g.ty.err || "–")}</td><td>${g.fv && !g.fv.err ? nf(g.fv.F, 2) + " (" + pTxt(g.fv.p) + ")" : esc(g.fv && g.fv.err || "–")}</td><td>${lee(g)}</td></tr>`).join("");
    $(P + "GrNota").innerHTML = (R.hayVecm ? "Con cointegración, el VAR en diferencias omite el término de corrección de error y puede llevar a conclusiones erróneas: la columna de referencia es Toda y Yamamoto, y el ajuste α del VECM (paso 4) indica qué variable corrige los desvíos de largo plazo. " : "") +
      "Causalidad de Granger quiere decir que el pasado de una serie mejora el pronóstico de otra; no identifica un efecto causal y puede reflejar expectativas o una tercera variable." + (tyOk ? "" : " Alguna prueba no se pudo calcular por falta de observaciones.");
    // paso 4
    $(P + "VecmCard").hidden = false;
    if (!vec) $(P + "Vecm").innerHTML = `<p class="note" style="margin-top:0">${!R.todasI1 ? "No se estima: el VECM supone que todas las variables son I(1)." : R.r === 0 ? "No se estima: el contraste de Johansen no encuentra relaciones de largo plazo (rango 0). Para la dinámica de corto plazo, un VAR en diferencias es la alternativa." : "No se estima: el rango es igual al número de variables, lo que indica que las series serían estacionarias; un VAR en niveles es la alternativa."}</p>`;
    else if (vec.err) $(P + "Vecm").innerHTML = `<p class="msg warn">No se pudo estimar el VECM: ${esc(vec.err)}</p>`;
    else {
      const rel = j => vec.beta.map((b, i) => (i && b >= 0 ? "+ " : b < 0 ? "− " : "") + nf(Math.abs(b), 3) + "·" + nn[i]).join(" ");
      $(P + "Vecm").innerHTML = `<p class="note" style="margin-top:0">Rango ${R.r}, ${R.kAr} ${R.kAr === 1 ? "rezago" : "rezagos"} en diferencias, ${detTxt}. β normalizada con la identidad en las primeras ${R.r} filas.</p>` +
        Array.from({ length: R.r }, (_, j) => `<p><b>Relación de largo plazo${R.r > 1 ? " " + (j + 1) : ""}:</b> ${esc(vec.beta.map((rw, i) => (i && rw[j] >= 0 ? "+ " : rw[j] < 0 ? "− " : "") + nf(Math.abs(rw[j]), 3) + "·" + nn[i]).join(" "))} = 0</p>`).join("") +
        `<div class="scroll"><table class="stack"><thead><tr><th>Variable</th>${Array.from({ length: R.r }, (_, j) => `<th>β${R.r > 1 ? j + 1 : ""}</th><th>E.E.</th>`).join("")}${Array.from({ length: R.r }, (_, j) => `<th>α${R.r > 1 ? j + 1 : ""}</th><th>E.E.</th><th>p</th>`).join("")}</tr></thead><tbody>` +
        nn.map((nm, i) => `<tr><td>${esc(nm)}</td>${Array.from({ length: R.r }, (_, j) => `<td>${nf(vec.beta[i][j], 4)}</td><td>${i < R.r ? "–" : nf(vec.seBeta[i][j], 4)}</td>`).join("")}${Array.from({ length: R.r }, (_, j) => { const z = vec.alpha[i][j] / vec.seAlpha[i][j], p = 2 * (1 - ST.ncdf(Math.abs(z))); return `<td>${nf(vec.alpha[i][j], 4)}</td><td>${nf(vec.seAlpha[i][j], 4)}</td><td>${pTxt(p)}</td>`; }).join("")}</tr>`).join("") + `</tbody></table></div>` +
        `<p class="note">α mide cuánto corrige cada variable, por período, un desvío de la relación de largo plazo. Un α significativo indica que esa variable se ajusta hacia el equilibrio (causalidad de largo plazo en el sentido de Granger); uno no significativo, que es débilmente exógena. Para el pronóstico y el impulso-respuesta del VECM, el modo «Ejemplos publicados» y Python en tu computadora.</p>`;
    }
    // conclusión y tarjetas
    const sigs = gr.filter(g => g.ty && !g.ty.err && g.ty.p < 0.05).map(g => nn[g.causing] + " → " + nn[g.caused]);
    const txtI = integ.map((x, j) => nn[j] + " es " + x.clase).join(", ");
    const txtC = !R.todasI1 ? "Como no todas son I(1), la cointegración queda solo como exploración" : R.r === 0 ? "No hay evidencia de una relación de largo plazo entre los niveles (Johansen, rango 0)" : R.r < K ? `Hay ${R.r === 1 ? "una relación" : R.r + " relaciones"} de largo plazo entre los niveles (Johansen) y se estima el VECM` : "Johansen indica rango completo: las series se comportarían como estacionarias";
    const txtG = sigs.length ? "En el sentido de Granger, al 5%: " + sigs.join("; ") : "Ninguna serie ayuda a anticipar a otra al 5% (Toda y Yamamoto)";
    $(P + "Conc").innerHTML = `<div class="msg ok"><b>Resultado.</b> ${esc(txtI)}. ${esc(txtC)}. ${esc(txtG)}.</div>`;
    $(P + "Tiles").innerHTML = [A.tile("Orden de integración", esc(integ.map(x => x.clase).join(" · ")), esc(nn.join(" · "))), A.tile("Rango de cointegración", R.todasI1 ? String(rg.traza) : "exploratorio", "Johansen por traza al 5%" + (R.todasI1 ? "" : `; traza ${rg.traza}`)),
      A.tile("Rezagos", R.kAr + " en diferencias", `${desc[R.crit]}; VAR en niveles de orden ${R.pLev}`), A.tile("Causalidad de Granger", sigs.length ? sigs.length + " de " + gr.length : "ninguna", "relaciones significativas al 5% (Toda y Yamamoto)")].join("");
    // correlograma
    $(P + "ResV").innerHTML = nn.map((nm, j) => `<option value="${j}">${esc(nm)}</option>`).join(""); correlograma(R, P);
    if (P === "cf") captura(R);
  }
  function barras(id, vals, banda, titulo) {
    const L = vals.length - 1, labs = Array.from({ length: L }, (_, i) => String(i + 1)), sup = Array.isArray(banda) ? banda.slice(1) : labs.map(() => banda);
    chart(id, { type: "bar", data: { labels: labs, datasets: [Object.assign(ds(titulo, vals.slice(1), 0), { type: "bar", backgroundColor: vals.slice(1).map((v, i) => Math.abs(v) > sup[i] ? "#C0392B" : "#2E6DA4"), borderWidth: 0 }),
      Object.assign(ds("Banda del 95%", sup, 3, { borderDash: [5, 4], pointRadius: 0 }), { type: "line", fill: false }), Object.assign(ds("", sup.map(v => -v), 3, { borderDash: [5, 4], pointRadius: 0 }), { type: "line", fill: false })] },
      options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "rezago" } }, y: { suggestedMin: -1, suggestedMax: 1 } } } });
  }
  function correlograma(R, P = "cf") {
    const j = +$(P + "ResV").value || 0, e = R.resV.map(r => r[j]), L = Math.max(4, Math.min(36, Math.round(+$(P + "ResL").value || 18), Math.floor(e.length / 2) - 1));
    const a = ST.acf(e, L), p = ST.pacf(e, L); barras(P + "C1", a.acf, a.banda, "ACF"); barras(P + "C2", p.pacf, p.banda, "PACF");
    const ks = [6, 12, 24].filter(k => k <= L); const malos = ks.filter(k => a.p[k - 1] < 0.05);
    $(P + "LB").innerHTML = `Residuos del ${esc(R.resOrigen)}, ecuación de ${esc(R.D.cortos[j])} (${e.length} observaciones). Barras en rojo: fuera de la banda del 95% (Bartlett en la ACF, ±1,96/√n en la PACF). Ljung-Box: ` +
      ks.map(k => `Q(${k}) = ${nf(a.q[k - 1], 2)}, p ${pTxt(a.p[k - 1])}`).join("; ") + ". " + (malos.length ? "Queda autocorrelación en los residuos: conviene sumar rezagos." : "Sin autocorrelación significativa al 5% en esos rezagos.") + " Con residuos de un modelo estimado, los grados de libertad efectivos son menores y la prueba es aproximada.";
  }
  function captura(R) {
    if (!E.capturarComun || !E.bloqueComun) return;
    const nn = R.D.cortos, b = [{ nombre: "Causalidad de Granger (Toda y Yamamoto)", n: R.T, coeficientes: R.gr.map(g => ({ nombre: nn[g.causing] + " → " + nn[g.caused], b: g.ty && g.ty.wald, ee: null, t: null, p: g.ty && g.ty.p, efectoMarginal: null })), metricas: {}, avisos: [] }];
    if (R.vec && !R.vec.err) for (const k of ["alpha", "beta"]) b.push({ nombre: k, n: R.vec.nobs, coeficientes: R.vec[k].flatMap((row, i) => row.map((v, j) => ({ nombre: `${k}[${nn[i]},${j + 1}]`, b: v, ee: (k === "alpha" ? R.vec.seAlpha : R.vec.seBeta)[i][j], t: null, p: null, efectoMarginal: null }))), metricas: {}, avisos: [] });
    try { E.capturarComun("ecoCoi", { metodo: "Integración, cointegración y causalidad", nombre: nn.join(" y "), especificacion: { variables: vars.map(v => ({ serie: v.k, transformacion: v.tr })), deterministico: R.det, rezagos_diferencias: R.kAr, criterio: R.crit }, muestra: { n: R.T, desde: E.mesComun(R.D.t[0]), hasta: E.mesComun(R.D.t.at(-1)), frecuencia: R.D.f }, bloques: b, insumos: [R.D.t, R.D.Y], diagnosticos: { integracion: R.integ.map(x => ({ clase: x.clase, adf_p: x.niveles && x.niveles.adf_p, kpss_p: x.niveles && x.niveles.kpss_p })), johansen: { traza: R.jo.trace, max_autovalor: R.jo.maxEig, rango: R.rg } }, avisos: R.todasI1 ? [] : ["Órdenes de integración distintos de I(1): la cointegración es exploratoria."] }); } catch (_) {}
  }
  function correr() {
    if (modoAct !== "flujo" || host.hidden) return;
    const c = CASOS[$("cfCaso").value]; $("cfCasoTxt").textContent = c ? c.d : "Elegí de 2 a 4 series de la misma frecuencia. En logaritmo, los coeficientes de largo plazo se leen como elasticidades.";
    try { const D = datos(); ultimo = analizar(D); pintar(ultimo); }
    catch (e) { ultimo = null; $("cfConc").innerHTML = `<p class="msg warn">${esc(e.message)}</p>`; $("cfTiles").innerHTML = ""; ["cfInt", "cfEG", "cfJo", "cfGr"].forEach(id => $(id).tBodies[0].innerHTML = ""); $("cfVecm").innerHTML = ""; }
  }
  A.coiFlujo = { correr, analizar, datos, plantilla, pintar, correlograma, estado: () => ultimo, vars: () => vars, setVars: v => { vars = v.map(x => ({ ...x })); $("cfCaso").value = "propio"; pintarVars(); correr(); } };
  llenarFechas(); pintarVars();
  // «Estimar» y la apertura de la vista corren el modo elegido
  const origCoi = A.ECOR.coi; A.ECOR.coi = () => modoAct === "flujo" ? correr() : origCoi && origCoi();
  host.classList.add("modo-flujo"); $("cfModoNota").textContent = NOTA.flujo;
  new MutationObserver(() => { if (!host.hidden && modoAct === "flujo" && !ultimo) correr(); }).observe(host, { attributes: true, attributeFilter: ["hidden"] });

  /* ---------- Regresión de series de tiempo: pestaña «Correlograma» ---------- */
  (function correlogramaTs() {
    const tabs = document.querySelector("#ecoTs .rev18-tabs"), diag = document.getElementById("tsPanel_diag");
    if (!tabs || !diag) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "tsTabBtn_corr"; b.textContent = "Correlograma"; b.setAttribute("role", "tab"); b.dataset.tabc = "corr"; b.setAttribute("aria-controls", "tsPanel_corr"); b.setAttribute("aria-selected", "false"); b.tabIndex = -1;
    tabs.insertBefore(b, document.getElementById("tsTabBtn_repro"));
    const p = document.createElement("div"); p.className = "rev18-ts-panel"; p.id = "tsPanel_corr"; p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", b.id); p.hidden = true;
    p.innerHTML = `<div class="two"><label>Serie<select id="tsCorrV"><option value="res">Residuos de la regresión</option><option value="y">Variable dependiente (como entra al modelo)</option></select></label><label>Rezagos<input id="tsCorrL" type="number" min="4" max="36" value="18"></label></div>
      <div class="two"><div class="card"><h3>Autocorrelación (ACF)</h3><div class="cv sm"><canvas id="tsCorrC1"></canvas></div></div><div class="card"><h3>Autocorrelación parcial (PACF)</h3><div class="cv sm"><canvas id="tsCorrC2"></canvas></div></div></div>
      <div class="scroll"><table class="stack" id="tsCorrLB"><thead><tr><th>Rezagos</th><th>Ljung-Box Q</th><th>Valor p</th></tr></thead><tbody></tbody></table></div><p class="note" id="tsCorrN"></p>`;
    diag.parentElement.insertBefore(p, document.getElementById("tsPanel_repro"));
    const mostrar = on => { p.hidden = !on; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; if (on) { tabs.querySelectorAll("button[data-tab]").forEach(x => { x.setAttribute("aria-selected", "false"); x.tabIndex = -1; }); document.querySelectorAll("#ecoTs .rev18-ts-panel").forEach(x => { if (x !== p) x.hidden = true; }); pintarTs(); } };
    b.addEventListener("click", () => mostrar(true));
    tabs.addEventListener("click", e => { if (e.target.dataset.tab) mostrar(false); });
    tabs.addEventListener("keydown", e => { if (document.activeElement === b && ["ArrowLeft", "ArrowRight"].includes(e.key)) { e.stopPropagation(); e.preventDefault(); const t = document.getElementById(e.key === "ArrowLeft" ? "tsTabBtn_diag" : "tsTabBtn_repro"); mostrar(false); t.click(); t.focus(); } }, true);
    function pintarTs() {
      const u = A.tsUltimo; if (p.hidden) return;
      if (!u) { $("tsCorrN").textContent = "Estimá la regresión para ver el correlograma."; return; }
      const x = $("tsCorrV").value === "y" ? u.y : u.res, L = Math.max(4, Math.min(36, Math.round(+$("tsCorrL").value || 18), Math.floor(x.length / 2) - 1));
      if (x.length < 12) { $("tsCorrN").textContent = "Muy pocas observaciones para el correlograma."; return; }
      const a = ST.acf(x, L), q = ST.pacf(x, L); barras("tsCorrC1", a.acf, a.banda, "ACF"); barras("tsCorrC2", q.pacf, q.banda, "PACF");
      $("tsCorrLB").tBodies[0].innerHTML = [1, 4, 6, 12, 24].filter(k => k <= L).map(k => `<tr><td>${k}</td><td>${nf(a.q[k - 1], 2)}</td><td>${pTxt(a.p[k - 1])}</td></tr>`).join("");
      const paso = u.step === 3 ? 3 : 1, huecos = u.lab.some((t, i) => i && t - u.lab[i - 1] !== paso);
      $("tsCorrN").textContent = `${x.length} observaciones${huecos ? ", con períodos faltantes dentro de la muestra (el correlograma las encadena)" : ""}. Barras en rojo: fuera de la banda del 95% (Bartlett en la ACF, ±1,96/√n en la PACF). La ACF de los residuos que decae lento o muchas barras fuera de la banda indican autocorrelación: probá más rezagos o errores HAC. Para residuos con la dependiente rezagada entre los regresores, la prueba adecuada es Breusch-Godfrey (pestaña Diagnósticos).`;
    }
    ["tsCorrV", "tsCorrL"].forEach(id => $(id).addEventListener("change", pintarTs));
    document.addEventListener("eco:ts", pintarTs);
  })();
})();
