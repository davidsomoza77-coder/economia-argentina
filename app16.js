// v27 · módulos (UX-38 a UX-44): especificación econométrica por variable, menú de econometría por objetivo, EPH por fenómeno,
// biblioteca de modelos y simulador en capas. Reordena lo que ya calculan los demás archivos; no agrega estimadores.
{
const A = window.APP, { E, $, esc, SR, nf } = A;
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ---------- 1. Regresión de series de tiempo: regresores con transformación y rezagos propios (UX-39, 155) ---------- */
const TRS = [...$("tsXt").options].map(o => [o.value, o.textContent]);
const spec = () => { try { return JSON.parse($("tsXspec").value || "{}") || {}; } catch (e) { return {}; } };
const ponerSpec = s => { $("tsXspec").value = JSON.stringify(s); };
function pintarRegs() {
  const sp = spec(), ch = [...$("tsX").querySelectorAll("input:checked")].map(i => i.value).filter(k => SR.S[k]);
  const defTr = (TRS.find(t => t[0] === $("tsXt").value) || ["", ""])[1], defL = $("tsL").value;
  $("tsRegs").innerHTML = ch.length ? ch.map(k => `<div class="rg" data-k="${esc(k)}"><b>${esc(SR.S[k].n)}</b>${SR.S[k].espec ? ' <span class="small mute">(ya transformada en el explorador: elegir otra transformación la aplica sobre ese resultado)</span>' : ""}<button class="btn alt" data-q aria-label="Quitar ${esc(SR.S[k].n)}">✕</button>
    <span class="rgc"><select data-tr aria-label="Transformación de ${esc(SR.S[k].n)}"><option value="">${esc(defTr)} (por defecto)</option>${TRS.map(([v, t]) => { const no = (v === "real" || v === "realda") && !E.deflactable(SR.S[k].u, SR.S[k].n).ok; return `<option value="${v}"${sp[k] && sp[k].tr === v ? " selected" : ""}${no ? ` disabled title="${esc(E.deflactable(SR.S[k].u, SR.S[k].n).motivo)}"` : ""}>${esc(t)}${no ? " · no aplica" : ""}</option>`; }).join("")}</select>
    <label class="small" style="display:flex;align-items:center;gap:4px;margin:0">Rezagos<input type="number" min="0" max="12" step="1" data-l value="${sp[k] && Number.isInteger(sp[k].L) ? sp[k].L : ""}" placeholder="${defL}" style="width:64px"></label></span></div>`).join("")
    : '<p class="small mute" style="margin:0">Sin regresores: agregá al menos uno.</p>';
}
const reestimar = () => $("tsX").dispatchEvent(new Event("change", { bubbles: true }));
$("tsRegs").addEventListener("change", e => {
  const rg = e.target.closest(".rg"); if (!rg) return; const k = rg.dataset.k, sp = spec(), o = sp[k] || {};
  if (e.target.matches("[data-tr]")) { if (e.target.value) o.tr = e.target.value; else delete o.tr; }
  if (e.target.matches("[data-l]")) { const v = e.target.value.trim(); if (v === "") delete o.L; else o.L = Math.max(0, Math.min(12, Math.round(+v))); }
  if (Object.keys(o).length) sp[k] = o; else delete sp[k]; ponerSpec(sp); reestimar();
});
$("tsRegs").addEventListener("click", e => {
  const b = e.target.closest("[data-q]"); if (!b) return; const k = b.closest(".rg").dataset.k, sp = spec(); delete sp[k]; ponerSpec(sp);
  const i = $("tsX").querySelector(`input[value="${CSS.escape(k)}"]`); if (i) i.checked = false; reestimar(); pintarRegs();
});
const candidatos = () => [...$("tsX").querySelectorAll("input")].filter(i => !i.checked && i.value!==$("tsY").value && SR.S[i.value]).map(i => ({key:i.value,nombre:SR.S[i.value].n,unidad:SR.S[i.value].u,fuente:SR.S[i.value].src?.fuente,detalle:[SR.S[i.value].f==="T"?"Trimestral":"Mensual",SR.S[i.value].u,SR.S[i.value].src?.fuente].filter(Boolean).join(" · ")}));
E.sugerencias($("tsAdd"),candidatos,x=>{const c=$("tsX").querySelector(`input[value="${CSS.escape(x.key)}"]`);if(c)c.checked=true;reestimar();pintarRegs();},{panel:$("tsAddRes")});
for (const id of ["tsX", "tsPreset", "tsXt", "tsL"]) $(id).addEventListener(id === "tsL" ? "input" : "change", pintarRegs);
const tsOrig = A.ECOR.ts; A.ECOR.ts = () => { pintarRegs(); tsOrig(); };
pintarRegs();

/* ---------- 2. Econometría: «Estimar» como acción principal (UX-40); los grupos por objetivo están en app14.js (UX-38) ---------- */
// «Estimar» como acción principal: vuelve a correr la vista abierta con la especificación actual (UX-40)
(() => {
  const box = $("ecoDesc"); if (!box || $("ecoEstimar")) return;
  box.insertAdjacentHTML("afterend", '<p style="margin:8px 0 14px"><button class="btn" id="ecoEstimar">Estimar</button> <span class="small mute">Las estimaciones también se actualizan al cambiar la especificación.</span></p>');
  $("ecoEstimar").addEventListener("click", () => { const k = $("ecoMenu").value; if (A.ECOR[k]) A.ECOR[k](); });
})();

/* ---------- 3. Microdatos EPH por fenómeno, con el contexto siempre a la vista (UX-41) y microsimulación aparte (UX-42) ---------- */
(() => {
  const sub = $("mdSub"), btn = v => sub.querySelector(`button[data-v="${v}"]`);
  const nb = document.createElement("button"); nb.dataset.v = "msim"; nb.setAttribute("aria-pressed", "false"); nb.textContent = "Transferencias hipotéticas"; sub.appendChild(nb);
  // v35.1 (Etapa 6): menú por tema; los modelos propios con microdatos se arman en el constructor de Econometría (app19 agrega los accesos)
  // v36: «Empleo e ingresos» reúne las vistas para mirar; las estimaciones (estados laborales, brechas, selección y censura,
  // duración) pasan a Análisis → Estimación de modelos → Aplicaciones empíricas y las transferencias a Simulación (app21)
  const FEN = [[null, ["ev", "lab", "trn", "ing", "pob"]]];
  const todos = [...sub.querySelectorAll("button[data-v]")]; sub.innerHTML = "";
  const dec = todos.find(b => b.dataset.v === "dec"); if (dec) dec.textContent = "Brechas y descomposiciones";
  for (const [g, ks] of FEN) { const l = ks.map(btn => todos.find(b => b.dataset.v === btn)).filter(Boolean); if (!l.length) continue; if (g) { const s = document.createElement("span"); s.className = "subl"; s.textContent = g; sub.appendChild(s); } l.forEach(b => { b.hidden = false; sub.appendChild(b); }); }
  const pob = A.MDR.pob, modo = m => { $("mdPob").dataset.modo = m; $("mdPob").hidden = false; };  // la caja es compartida: se vuelve a mostrar
  Object.assign(A.MDR, { pob: () => { modo("hist"); pob(); }, msim: () => { modo("sim"); pob(); } }); Object.assign(A.MDB, { msim: "mdPob" });
  // el registro de cajas oculta todas menos la elegida: mdPob se comparte entre dos vistas, así que se reordena el orden de ocultado
  const MDB = A.MDB; delete MDB.msim; MDB.msim = "mdPob";
  const ctx = document.createElement("div"); ctx.className = "estado"; ctx.id = "mdCtx"; $("mdDesc").after(ctx);
  const qlab = q => /^\d{4}T\d$/.test(q || "") ? q.slice(-1) + "T" + q.slice(0, 4) : q || "";
  // Revisión 14 (158): la barra muestra el contexto que declaró el cálculo de la vista (A.ctxEPH); no infiere N contando la base
  function pintarCtx() {
    const b = sub.querySelector('[aria-pressed="true"]'), v = b ? b.dataset.v : "ev", c = A.EPHCTX[v];
    if (!c) { ctx.innerHTML = '<span class="mute">Calculando…</span>'; return; }
    const n = x => x == null ? "No disponible" : nf(x, 0), u = c.unidad || "casos";
    const partes = [`<span>Trimestre: <b>${esc(qlab(c.trimestre))}</b></span>`, `<span>Cobertura geográfica: <b>${esc(c.aglomerado || "total de los 31 aglomerados urbanos")}</b></span>`, `<span>Universo: <b>${esc(c.universo)}</b></span>`];
    if (c.agregado) partes.push(`<span>Cobertura: <b>${esc(c.cobertura)}</b></span>`);
    else partes.push(`<span>N efectivo: <b>${n(c.n_efectivo)} ${esc(u)}</b>${c.n_filtrado != null && c.n_filtrado !== c.n_efectivo ? " de " + n(c.n_filtrado) + " que cumplen los filtros" : ""} (base: ${n(c.n_original)})</span>`);
    partes.push(`<span>Ponderador: <b>${esc(c.ponderador)}</b></span>`);
    if (c.poblacion) partes.push(`<span>Población expandida: <b>${n(c.poblacion)}</b></span>`);
    ctx.innerHTML = partes.join("") + (c.filtros && c.filtros.length ? `<span>Filtros: ${esc(c.filtros.join("; "))}</span>` : "") + (c.n_detalle ? `<span>${esc(c.n_detalle)}</span>` : "") + (c.exclusiones && c.exclusiones.length ? `<span>Excluidos: ${esc(c.exclusiones.join("; "))}</span>` : "");
    ctx.dataset.n = c.agregado ? "" : String(c.n_efectivo);
  }
  A.pintarCtxEPH = pintarCtx;
  const mdOrig = A.MODS.microdatos; A.MODS.microdatos = () => { if (mdOrig) mdOrig(); pintarCtx(); };
  sub.addEventListener("click", () => setTimeout(pintarCtx, 0));
})();

/* ---------- 4. Coyuntura por temas (UX-31): Panorama, Explorador, Actividad e ingresos, Precios y expectativas, Fiscal,
   Monetario y externo, Economía regional. El PIB nominal, real y por habitante vive en Actividad e ingresos. ---------- */
(() => {
  const os = $("obsSub"), b = v => os.querySelector(`button[data-v="${v}"]`), S = SR.S, idx = SR.idx;
  const nuevo = (v, t) => { const x = document.createElement("button"); x.dataset.v = v; x.setAttribute("aria-pressed", "false"); x.textContent = t; return x; };
  const ROT = { coy: "Panorama", cat: "Explorador", exp: "Precios y expectativas", fm: "Fiscal", prov: "Economía regional" };
  for (const [v, t] of Object.entries(ROT)) if (b(v)) b(v).textContent = t;
  const orden = ["coy", "cat", "act", "exp", "fm", "mon", "prov"], extra = { act: nuevo("act", "Actividad e ingresos"), mon: nuevo("mon", "Monetario y externo") };
  const bs = orden.map(v => b(v) || extra[v]).filter(Boolean), resto = [...os.querySelectorAll("button[data-v]")].filter(x => !orden.includes(x.dataset.v));
  os.innerHTML = ""; bs.concat(resto).forEach(x => os.appendChild(x));
  const last = k => { const v = S[k] && S[k].v; if (!v) return null; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
  const pibRun = A.OBR.pib; delete A.OBR.pib;
  const since = m => idx.map((t, k) => t >= E.mi(m) ? k : -1).filter(k => k >= 0);
  function actRun() {
    $("obsAct").hidden = false;
    const ea = last("emaea"), de = last("desoc"), sr = last("salra"), sp = last("sipa_asal_priv");
    $("actTiles").innerHTML = [ea && A.tile("Actividad (EMAE), " + E.lab(ea.t), A.sg(ea.v) + "%", "Variación interanual", true), de && A.tile("Desocupación, " + E.labQ(de.t - 1), nf(de.v) + "%", "Un año antes " + nf(S.desoc.v[de.i - 12]) + "%"),
      sr && A.tile("Salario real registrado, " + E.lab(sr.t), A.sg(sr.v) + "%", "Variación interanual"), sp && A.tile("Asalariados privados registrados, " + E.lab(sp.t), nf(sp.v, 0) + " mil", "SIPA, total del país, mensual; " + A.sg((sp.v / S.sipa_asal_priv.v[sp.i - 12] - 1) * 100) + "% en un año")].filter(Boolean).join("");
    const k = since("2019-01"), L = k.map(i => E.lab(idx[i]));
    if (S.emae) A.chart("actC1", { type: "bar", data: { labels: L, datasets: [A.ds("EMAE desestacionalizado", k.map(i => S.emae.v[i]), 0, { type: "line", yAxisID: "y", pointRadius: 0 }), A.ds("Variación interanual (%)", k.map(i => S.emaea ? S.emaea.v[i] : null), 1, { yAxisID: "y1" })] }, options: { scales: { y: { title: { display: true, text: "índice" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "%" } } } } });
    const b0 = S.sipa_asal_priv ? S.sipa_asal_priv.v[idx.indexOf(E.mi("2017-01"))] : null;
    A.chart("actC2", { type: "line", data: { labels: L, datasets: [A.ds("Asalariados privados (índice)", k.map(i => S.sipa_asal_priv && b0 ? (S.sipa_asal_priv.v[i] == null ? null : S.sipa_asal_priv.v[i] / b0 * 100) : null), 0, { yAxisID: "y" }), A.ds("Salario real, variación interanual (%)", k.map(i => S.salra ? S.salra.v[i] : null), 3, { yAxisID: "y1", borderDash: [5, 4] })] }, options: { scales: { y: { title: { display: true, text: "ene-2017 = 100" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "%" } } } } });
    if (pibRun) pibRun();
  }
  const fmRun = A.OBR.fm, D = E.DEUDA;
  const fis = () => { $("obsFm").dataset.modo = "fis"; $("obsFm").hidden = false; fmRun(); if (D) $("fmTiles").insertAdjacentHTML("beforeend", A.tile("Deuda bruta de la Administración Central, " + E.lab(D.t), "USD " + nf(D.usd, 0) + " millones", "≈ " + nf(D.pct, 0) + "% del PIB en dólares; consolidada con el BCRA, " + nf(D.cons, 1) + "% (oficial)").replace('class="tile', 'class="tile extra')); };
  const mon = () => {
    $("obsFm").dataset.modo = "mon"; $("obsFm").hidden = false; fmRun();
    const rs = last("res"), em = last("embi"), kr = since("2023-01");
    $("fmTiles").insertAdjacentHTML("beforeend", [E.tarjetaRiesgoDiario(), rs && A.tile("Reservas brutas del BCRA, " + E.lab(rs.t), "USD " + nf(rs.v, 0) + " millones", A.sg(rs.v - S.res.v[rs.i - 12], 0) + " millones en un año")].filter(Boolean).join("").replace(/class="tile/g, 'class="tile extra'));
    E.actualizarRiesgoDiario();
    A.chart("monC1", { type: "line", data: { labels: kr.map(k => E.lab(idx[k])), datasets: [A.ds("Riesgo país (pb)", kr.map(k => S.embi.v[k]), 1, { yAxisID: "y" }), A.ds("Reservas brutas (miles de millones de USD)", kr.map(k => S.res.v[k] == null ? null : S.res.v[k] / 1000), 0, { yAxisID: "y1" })] }, options: { scales: { y: { title: { display: true, text: "puntos básicos" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "miles de millones de USD" } } } } });
  };
  Object.assign(A.OBR, { act: actRun, fm: fis, mon }); Object.assign(A.OBB, { act: "obsAct", mon: "obsFm" });
})();

/* ---------- 5. Biblioteca de modelos con fichas (UX-43) y sostenibilidad de la deuda en capas (UX-44) ---------- */
(() => {
  const F = { // pregunta que responde, autores y naturaleza: real (parte de datos observados), supuesto (calibrado con supuestos) o teórico (parámetros elegidos)
    sim: ["¿Qué pasa con la inflación, la actividad y las cuentas públicas ante un cambio de política, partiendo del escenario del REM?", "Mecanismos calibrados con estimaciones de la plataforma", "supuesto"],
    deu: ["¿La deuda pública se estabiliza con este resultado primario, crecimiento, tasas y tipo de cambio real?", "Dinámica de la deuda con abanico estocástico (FMI)", "supuesto"],
    pf: ["¿Cómo se arma una cartera eficiente y qué rendimiento exige el mercado según su riesgo?", "Markowitz; Sharpe; Lintner", "supuesto"], dd: ["¿Cuándo una corrida bancaria es un equilibrio posible?", "Diamond y Dybvig", "teorico"], st: ["¿Cuánto capital pierde un banco ante shocks de tasa, tipo de cambio y crédito?", "Prueba de estrés de balance", "teorico"],
    mer: ["¿Cómo cambian precio y cantidad de un mercado ante shocks de oferta, demanda o impuestos?", "Oferta y demanda parcial", "teorico"], cou: ["¿Cuánto produce y cobra un monopolio frente a empresas que compiten en cantidades?", "Cournot", "teorico"], olig: ["¿Qué cambia si una empresa lidera, si compiten en precios o si coluden?", "Stackelberg; Bertrand", "teorico"],
    islm: ["¿Cómo se determinan producto y tasa de interés con política fiscal y monetaria?", "Hicks; Hansen", "teorico"], oada: ["¿Cómo responden producto y precios a shocks de oferta y de demanda?", "Oferta y demanda agregadas", "teorico"], tri: ["¿Cómo reacciona el banco central a la inflación y qué costo tiene desinflar?", "Carlin y Soskice", "supuesto"], dsge: ["¿Cómo se propagan los shocks con expectativas racionales y precios rígidos?", "Galí; Woodford", "teorico"], cag: ["¿Cuánta inflación genera financiar el déficit con emisión?", "Cagan; Sargent y Wallace", "supuesto"],
    mf: ["¿Qué política es eficaz con tipo de cambio fijo o flexible y movilidad de capitales?", "Mundell; Fleming", "teorico"], ml: ["¿Una devaluación mejora la balanza comercial?", "Marshall; Lerner", "supuesto"], dorn: ["¿Por qué el tipo de cambio sobrerreacciona a un shock monetario?", "Dornbusch", "teorico"], kru: ["¿Cuándo se agotan las reservas y colapsa un tipo de cambio fijo?", "Krugman; Flood y Garber", "supuesto"], ca: ["¿Qué ocurre cuando se corta el financiamiento externo?", "Calvo", "teorico"], dep: ["¿Por qué la restricción externa genera ciclos de crecimiento y crisis?", "Diamand; Braun y Joy", "supuesto"],
    ric: ["¿Por qué conviene comerciar aun siendo menos productivo en todo?", "Ricardo", "teorico"], ho: ["¿Qué exporta un país según sus factores y a quién beneficia el comercio?", "Heckscher; Ohlin", "teorico"], fe: ["¿Quién gana y quién pierde con el comercio en el corto plazo?", "Viner; Jones", "teorico"], est: ["¿Cómo se determinan los términos de intercambio?", "Modelo estándar de comercio", "teorico"], ntc: ["¿Por qué comercian países parecidos?", "Krugman", "teorico"], mel: ["¿Por qué solo las empresas más productivas exportan?", "Melitz", "teorico"],
    sol: ["¿Qué determina el ingreso por habitante de largo plazo?", "Solow; Swan", "teorico"], ram: ["¿Cuánto ahorrar si los hogares optimizan en el tiempo?", "Ramsey; Cass; Koopmans", "teorico"],
    samu: ["¿Cuánto bien público es eficiente proveer?", "Samuelson", "teorico"], lind: ["¿Cómo repartir el costo de un bien público según la disposición a pagar?", "Lindahl", "teorico"], pig: ["¿Qué impuesto corrige una externalidad?", "Pigou", "teorico"], coa: ["¿Cuándo la negociación privada resuelve una externalidad?", "Coase", "teorico"], mon: ["¿Cómo regular un monopolio natural?", "Regulación de tarifas", "teorico"],
    inc: ["¿Quién paga realmente un impuesto?", "Incidencia impositiva", "teorico"], exc: ["¿Cuánta eficiencia se pierde por un impuesto?", "Harberger", "teorico"], rms: ["¿Cómo gravar bienes para recaudar con la menor distorsión?", "Ramsey", "teorico"], oat: ["¿Qué nivel de gobierno debe proveer cada bien?", "Oates", "teorico"], ibc: ["¿Qué superávits futuros exige la deuda actual?", "Restricción intertemporal", "supuesto"], tph: ["¿Cuánto bajaría la pobreza con una transferencia a los hogares?", "Microsimulación con la EPH", "supuesto"]
  };
  A.FICHAS_MODELOS = F;   // v42 (auditoría H12): el buscador global usa autores y preguntas como alias
  const NAT = { real: ["Datos observados", "real"], supuesto: ["Datos y supuestos", "supuesto"], teorico: ["Teórico: parámetros elegidos", "teorico"] };
  const grp = $("modGrp"), sub = $("modSub"), G = Object.fromEntries([...grp.querySelectorAll("button")].map(b => [b.dataset.g, b.textContent]));
  const M = [...sub.querySelectorAll("button[data-v]")].map(b => ({ v: b.dataset.v, g: b.dataset.g, t: b.textContent, f: F[b.dataset.v] || ["", "", "teorico"] }));
  const lib = document.createElement("div"); lib.className = "exbar"; lib.id = "modLib";
  lib.innerHTML = `<label class="grow">Buscar en la biblioteca (tema, autor o modelo)<input type="search" id="modQ" placeholder="Por ejemplo: deuda, Dornbusch, comercio" autocomplete="off"></label><label class="grow">Modelo<select id="modSel"></select></label>`;
  grp.before(lib); grp.hidden = true; sub.hidden = true;
  const ficha = document.createElement("div"); ficha.className = "ficha"; ficha.id = "modFicha"; lib.after(ficha);
  const pintarSel = () => {
    const t = norm($("modQ").value).split(/\s+/).filter(Boolean), cur = $("modSel").value || (sub.querySelector('[aria-pressed="true"]') || {}).dataset?.v || "sim";
    const ok = m => t.every(w => norm(m.t + " " + G[m.g] + " " + m.f[0] + " " + m.f[1]).includes(w)), por = new Map();
    M.forEach(m => { if (!por.has(m.g)) por.set(m.g, []); por.get(m.g).push(m); });
    $("modSel").innerHTML = [...por].map(([g, l]) => `<optgroup label="${esc(G[g])}">` + l.map(m => `<option value="${m.v}">${esc(m.t)}</option>`).join("") + "</optgroup>").join("");
    $("modSel").value = cur;
  };
  const pintarFicha = v => { const m = M.find(x => x.v === v); if (!m) return; const n = NAT[m.f[2]];
    ficha.innerHTML = `<p><span class="et">${esc(G[m.g])}</span><span class="sello ${n[1]}">${esc(n[0])}</span></p><p><b>Pregunta:</b> ${esc(m.f[0])}</p><div class="modelo-pasos">${m.v==="sim"?'<span><b>1. Datos de referencia</b><small>REM del BCRA y traspaso estimado</small></span><span><b>2. Supuestos</b><small>Shock y parámetros editables</small></span><span><b>3. Resultado</b><small>Simulación condicional, no pronóstico</small></span>':m.v==="tph"?'<span><b>1. Datos de referencia</b><small>Hogares de la EPH y canastas regionales del INDEC</small></span><span><b>2. Supuestos</b><small>Monto y población que recibe la transferencia</small></span><span><b>3. Resultado</b><small>Pobreza e indigencia simuladas, no observadas</small></span>':m.v==="deu"?'<span><b>Datos iniciales</b><small>Deuda publicada y resultado fiscal calculado (ver período y calidad)</small></span><span><b>Supuestos</b><small>Trayectoria de tasas y crecimiento</small></span><span><b>Resultado</b><small>Proyección condicional</small></span>':(A.PASOS_MODELO&&A.PASOS_MODELO[m.v])?A.PASOS_MODELO[m.v].map(([t,d])=>`<span><b>${esc(t)}</b><small>${esc(d)}</small></span>`).join(""):'<span><b>Parámetros teóricos</b><small>Valores elegidos por el usuario</small></span><span><b>Resultado del modelo</b><small>No es una observación de Argentina</small></span>'}</div>${m.f[1] ? `<details><summary class="small">Referencia metodológica</summary><p class="small mute">${esc(m.f[1])}</p></details>` : ""}`; };
  // v54: trabajos que desarrollan el modelo, al pie de su ficha
  const REFS = window.REFERENCIAS_MODELOS || {};
  const conRefs = pintarFicha, refsHTML = v => (REFS[v] && REFS[v].length) ? `<div class="modelo-refs"><p><b>Referencias</b></p><ul>${REFS[v].map(r => `<li>${esc(r[1])}</li>`).join("")}</ul></div>` : "";
  const pintarFicha2 = v => { conRefs(v); ficha.insertAdjacentHTML("beforeend", refsHTML(v)); };
  const abrir = v => { const m = M.find(x => x.v === v); if (!m) return; const gb = grp.querySelector(`[data-g="${m.g}"]`); if (gb.getAttribute("aria-pressed") !== "true") gb.click(); const b = sub.querySelector(`[data-v="${v}"]`); if (b.getAttribute("aria-pressed") !== "true") b.click(); $("modSel").value = v; pintarFicha2(v); };
  A.abrirModelo = (v, desdeRuta=false) => { if(desdeRuta){ abrir(v); A.MODS.modelos(); } else { location.hash = "#modelos/"+v; if (location.hash === "#modelos/"+v) setTimeout(() => abrir(v), 0); } };
  E.sugerencias($("modQ"),()=>M.map(m=>({key:m.v,nombre:m.t,categoria:G[m.g],alias:m.f[1]+" "+m.f[0]+(m.v==="islm"?" ISLM IS LM":""),detalle:G[m.g]+" · "+NAT[m.f[2]][0]})),m=>abrir(m.key));
  $("modSel").addEventListener("change", () => abrir($("modSel").value));
  sub.addEventListener("click", () => setTimeout(() => { const b = sub.querySelector('[aria-pressed="true"]'); if (b) { if ($("modSel").value !== b.dataset.v) pintarSel(); $("modSel").value = b.dataset.v; pintarFicha2(b.dataset.v); } }, 0));
  pintarSel(); pintarFicha2($("modSel").value);

  // Sostenibilidad de la deuda: punto de partida observado separado de los supuestos; el resultado primario sale de los datos
  const S = SR.S, lastv = k => { const v = S[k] && S[k].v; if (!v) return null; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { v: v[i], t: SR.idx[i] }; return null; };
  const ctl = $("obsDeu").querySelector(".ctl"), lab = id => $(id).closest("label"), rp = lastv("rprimp");
  if (rp) { $("dbPb").step = "0.01"; $("dbPb").value = String(Math.round(rp.v * 100) / 100); $("dbPb").defaultValue = $("dbPb").value; }
  // v42 (auditoría M02): una sola fecha de partida. La deuda inicial sale del mismo dato que usa el resto de la plataforma
  // (deuda bruta de la Administración Central en dólares sobre el PIB en dólares de los cuatro trimestres a esa fecha).
  const DD = E.DEUDA, nm = v => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(v);
  if (DD && Number.isFinite(DD.pct)) { $("dbD").step = "0.01"; $("dbD").value = String(Math.round(DD.pct * 100) / 100); $("dbD").defaultValue = $("dbD").value; }
  const corte = DD && Number.isFinite(DD.pct) ? `Deuda bruta de la Administración Central a ${esc(E.lab(DD.t))}: US$ ${nm(DD.usd)} millones sobre un PIB de US$ ${nm(DD.pibusd)} millones en los cuatro trimestres a esa fecha (Secretaría de Finanzas e INDEC)` : "Deuda bruta de la Administración Central a marzo de 2026 (Secretaría de Finanzas)";
  const obs = document.createElement("div"); obs.className = "ficha";
  obs.innerHTML = `<p class="small" style="margin:0 0 4px"><b>Punto de partida observado</b></p><p class="small mute" style="margin:0 0 6px">${corte}${rp ? " y resultado primario de los 12 meses a " + esc(E.labQ(rp.t)) + " (Secretaría de Hacienda, base caja)" : ""}. Se pueden mover para explorar, pero el valor inicial es el dato.</p>`;
  obs.appendChild(lab("dbD")); obs.appendChild(lab("dbPb"));
  ctl.querySelector("p.note").after(obs);
  const sup = document.createElement("p"); sup.className = "small"; sup.style.margin = "8px 0 0"; sup.innerHTML = "<b>Supuestos</b> <span class=\"mute\">(ilustrativos, ajustables)</span>"; obs.after(sup);
  const aviso = $("mod-deu").querySelector("p.msg"); if (aviso) aviso.textContent = "Proyección condicional: parte de la deuda y el resultado primario observados y aplica los supuestos de la izquierda. El escenario base es la trayectoria con esos supuestos, no una serie observada ni un pronóstico. Las bandas salen de shocks normales independientes y no incluyen el riesgo de una reestructuración.";
  const nota = ctl.querySelector("p.note"); if (nota) nota.textContent = "Dinámica de la deuda pública sobre el PIB, con una parte en moneda extranjera.";
  // Simulador de políticas: escenario de referencia con su fecha (UX-44)
  const op = $("siBaseRem"); if (op && A.REMB) op.textContent = "Escenario de referencia: REM de " + A.REMB.enc;
})();

/* ---------- 6. Release de datos y ficha de cada indicador (revisión 14, punto 163) ----------
   El encabezado muestra la fecha del release (cuándo se armó el paquete), no el último período del índice. Cada indicador del
   panorama muestra su período observado, frecuencia, fuente y condición (publicado, calculado, estimado o parcial). */
(() => {
  const CAT = new Map(E.catalogoSeries(SR, window.ECO_DATA, window.ECO_CAT).filter(r => r.key).map(r => [r.key, r]));
  const ORG = { indec: "INDEC", datosgob: "datos.gob.ar", bcra: "BCRA", bcracamb: "BCRA", argdatos: "ArgentinaDatos", fred: "FRED", manual: "carga manual" };
  const fuenteRaw = k => { const m = ((window.ECO_META || {}).series || {})[k], r = CAT.get(k);
    if (m && m.origen && m.origen.length) return [...new Set(m.origen.map(o => { const p = String(o.fuente).split(":")[0]; return ORG[p] || (/^bcra/i.test(p) ? "BCRA" : /^indec/i.test(p) ? "INDEC" : /^(arca|afip)/i.test(p) ? "ARCA" : /^fred/i.test(p) ? "FRED" : p); }))].join(" y ");  // v34.1: nunca el nombre interno de un archivo
    return r && r.fuente ? r.fuente : "carga manual"; };
  A.fichaIndicador = k => {
    const r = CAT.get(k); if (!r) return { estado: "No disponible", periodo: "No disponible", frecuencia: "", fuente: "" };
    const deps = (r.dep ? [].concat(r.dep) : []).filter(d => SR.S[d] && SR.S[d].raw).map(d => SR.S[d].raw);
    const fuente = r.derivada ? (deps.length ? "calculado con " + [...new Set(deps.map(fuenteRaw))].join(" y ") : "calculado por la plataforma") : fuenteRaw(r.raw);
    const i=SR.idx.indexOf(r.hasta); const fiscal=/^(rprimp|rfinp|intp|ivap|ganp|dexp|aporp|recp|pib|pibusd|pibpc|pibpcp|pibpcr)$/.test(k); const estimado=fiscal&&[0,3,6,9].some(j=>E.PIB_EST?.[i-j]); const parcial=r.parcial&&r.parcial.per===Math.floor(r.hasta/12)+"-"+String(r.hasta%12+1).padStart(2,"0"); const estado = estimado||r.imp ? "Estimado" : parcial ? "Parcial" : r.derivada ? "Calculado" : "Publicado";
    return { estado, periodo: r.f === "T" ? E.labQ(r.hasta - 1) : E.lab(r.hasta), frecuencia: r.f === "T" ? "trimestral" : "mensual", fuente, parcial: r.parcial, estimado };
  };
  const pie = k => { const f = A.fichaIndicador(k); const p=f.parcial; const n=window.ECO_CAT?.[k]?.parcial?.n; return `<div class="pie" data-k="${esc(k)}"><b>${esc(f.estado)}</b> · ${esc(f.periodo)}${p&&f.estado!=="Parcial"?`<small>Dato parcial de ${esc(/^\d{4}-\d{2}$/.test(p.per)?E.lab(E.mi(p.per)):String(p.per))}: ${esc(Number.isFinite(p.v)?new Intl.NumberFormat("es-AR",{maximumFractionDigits:Math.abs(p.v)>=100?1:2}).format(p.v):"sin valor")}${/^\d{4}-\d{2}-\d{2}$/.test(String(p.corte||""))?esc(", con datos hasta el "+p.corte.slice(8,10)+"/"+p.corte.slice(5,7)):""}${Number.isInteger(n)?esc(" ("+n+(n===1?" observación)":" observaciones)")):""}</small>`:""}${f.estimado?"<small>Incluye PIB estimado; no es un cociente definitivo.</small>":""}<details><summary>Fuente y frecuencia</summary>${esc(f.frecuencia)} · ${esc(f.fuente)}</details><button type="button" class="lnk" data-indicador="${esc(k)}">Ver serie</button></div>`; };
  const IB = () => (window.ECO_MERC || {}).indicesBolsa, mvOk = () => { const x = IB(); return !!(x && (x.filas || []).some(f => f.simbolo === "MMSCI" && isFinite(f.cierre))); };
  let CLAVES = ["infm", "emaea", "desoc", "pob", "res", "embi", "merval", "rprimp"];  // v34.3: orden de las tarjetas del Panorama (sin cierre del MERVAL, va el tipo de cambio real)
  const pieMerval = () => { const x = IB(), r = x.rueda; return `<div class="pie" data-k="merval"><b>Publicado</b> · cierre del ${esc(r.slice(8, 10) + "/" + r.slice(5, 7) + "/" + r.slice(0, 4))}<details><summary>Fuente y frecuencia</summary>diaria · BYMA (datos públicos de open.bymadata.com.ar). La plataforma guarda el cierre de cada rueda desde diciembre de 2026.</details><button type="button" class="lnk" data-indicador="merval">Ver en Mercados</button></div>`; };
  // La pobreza sale de los microdatos de la EPH (cálculo de la plataforma): su pie y su enlace llevan a Microdatos.
  const piePob = () => { const P = window.EPH_POB, q = P && P.q ? P.q[P.q.length - 1] : ""; return `<div class="pie" data-k="pob"><b>Calculado</b> · ${esc(q.replace(/^(\d{4})T(\d)$/, "$2T$1"))}<details><summary>Fuente y frecuencia</summary>trimestral · calculado con los microdatos de la EPH (INDEC)</details><button type="button" class="lnk" data-indicador="pob">Ver en Empleo e ingresos</button></div>`; };
  // Minigráfico de los últimos 24 datos de cada indicador, para leer la tendencia de un vistazo.
  const spark = k => {
    let v = [];
    if (k === "pob") { const P = window.EPH_POB; v = P && P.nat ? P.nat.map(r => r.p).slice(-12) : []; }
    else if (k === "merval") { const h = ((IB() || {}).hist || {}).MMSCI; v = h ? h.v.slice(-24) : []; }
    else if (SR.S[k]) { const s = SR.S[k].v; for (let i = s.length - 1; i >= 0 && v.length < 24; i--) if (s[i] != null) v.unshift(s[i]); }
    if (v.length < 3) return "";
    const lo = Math.min(...v), hi = Math.max(...v), w = 88, h = 30, sx = w / (v.length - 1), sy = hi > lo ? (h - 6) / (hi - lo) : 0;
    const pts = v.map((y, j) => (j * sx).toFixed(1) + "," + (h - 3 - (y - lo) * sy).toFixed(1));
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="0,${h} ${pts.join(" ")} ${w},${h}" class="area"/><polyline points="${pts.join(" ")}" class="linea"/><circle cx="${w}" cy="${pts[pts.length - 1].split(",")[1]}" r="2.6" class="punto"/></svg>`;
  };
  A.sparkIndicador = k => spark(k); A.pieIndicador = k => k === "pob" ? piePob() : pie(k);  // v34.1: mismas piezas para todas las tarjetas
  const coy = A.OBR.coy;
  A.OBR.coy = () => { coy(); CLAVES[6] = mvOk() ? "merval" : "itcrm"; $("coyTiles").querySelectorAll(".tile").forEach((t, i) => { if (CLAVES[i] && !t.querySelector(".spark")) { const sp = spark(CLAVES[i]), v = t.querySelector(".v"); if (sp && v) { const fila = document.createElement("div"); fila.className = "vfila"; v.before(fila); fila.append(v); fila.insertAdjacentHTML("beforeend", sp); } }
    if (CLAVES[i] && !t.hasAttribute("data-riesgo-diario") && !t.querySelector(".pie")) t.insertAdjacentHTML("beforeend", CLAVES[i] === "pob" ? piePob() : CLAVES[i] === "merval" ? pieMerval() : pie(CLAVES[i])); else if (CLAVES[i] && t.hasAttribute("data-riesgo-diario") && !t.querySelector(".pie-diario")) t.insertAdjacentHTML("beforeend", `<div class="pie-diario"><button type="button" class="lnk" data-indicador="${esc(CLAVES[i])}">Ver serie mensual</button></div>`); }); const el=$("coyTiles"); el.querySelectorAll("[data-indicador]").forEach(b=>b.onclick=()=>b.dataset.indicador==="pob"?(location.hash="#microdatos/pob"):b.dataset.indicador==="merval"?(location.hash="#finanzas/acc"):A.abrirSerie(b.dataset.indicador)); let notice=$("rev21Publicaciones"); if(!notice){notice=document.createElement("details");notice.id="rev21Publicaciones";notice.className="msg warn";el.before(notice);}const pubs=[["infm","2026-11","IPC noviembre 2026 (INDEC, publicado el 15/12)"],["emaea","2026-09","EMAE septiembre 2026 (INDEC; titular serie original)"],["ipia","2026-10","IPI octubre 2026 (INDEC; titular serie original)"]].filter(([k,per])=>(CAT.get(k)?.hasta??-1)<E.mi(per));notice.hidden=!pubs.length;notice.innerHTML="<summary>"+(pubs.length===1?"1 publicación oficial reciente todavía no incorporada":pubs.length+" publicaciones oficiales recientes todavía no incorporadas")+"</summary><ul>"+pubs.map(([k,per,n])=>"<li>"+esc(n)+" · todavía no figura en la fuente de datos que usa la plataforma; se suma cuando aparezca.</li>").join("")+"</ul><a href=\"https://www.indec.gob.ar/indec/Portada\" target=\"_blank\" rel=\"noopener noreferrer\">Consultar INDEC</a>"; };
  const rel = String((window.ECO_META || {}).release || ""), mm = rel.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
  const relTxt = mm ? new Date(Date.UTC(+mm[1], +mm[2] - 1, +mm[3], +mm[4], +mm[5])).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", "") + " h" : "sin fecha";  // v33: hora de Buenos Aires
  const fd = document.querySelector("#modHead .top p");
  if (fd) { fd.innerHTML = `<a href="#ayuda" style="color:inherit">Datos actualizados el ${esc(relTxt)}</a>`; fd.title = "Fecha y hora en que se armó el paquete de datos. Cada indicador muestra su propio período observado."; }
  A.releaseTexto = relTxt;
})();

/* ---------- 7. ARIMA en pestañas (UX-40): pronóstico primero; modelo, diagnósticos, evaluación y reproducibilidad aparte.
   Las advertencias quedan arriba de las pestañas, siempre visibles. Cambiar de pestaña no vuelve a estimar. ---------- */
(() => {
  const T = $("arTabs"); if (!T) return;
  T.addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (!b) return; T.querySelectorAll("button").forEach(x => { const on = x === b; x.setAttribute("aria-pressed", String(on)); $("arT-" + x.dataset.t).hidden = !on; }); });
  const rep = () => { const m = $("arMeta").textContent, v = $("arVig").textContent; $("arRep").textContent = [m, v].filter(Boolean).join(" ") || "Elegí una serie para ver con qué motor, versiones y datos se estimó."; };
  new MutationObserver(rep).observe($("arVig"), { childList: true, characterData: true, subtree: true }); rep();
})();
}
