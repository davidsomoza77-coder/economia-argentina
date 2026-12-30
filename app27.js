/* v45 · Guía de diseño y UX, etapa 3: herramientas (Análisis y Simulación).
   Análisis reúne sus 17 opciones en cinco pestañas con un selector de método; Simulación tiene cuatro pestañas, con los tres
   destacados y la biblioteca de 38 modelos. Los controles de cada modelo pasan a una fila arriba del resultado, con valor
   editable y restablecimiento. Las vistas, los identificadores y los cálculos son los de siempre. */
(function () {
  "use strict";
  const A = window.APP || (window.APP = {});
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!document.documentElement.classList.contains("ux43")) return;

  // un control que las demás partes de la página siguen usando, pero que ya no se muestra: fuera de la vista, del orden de
  // tabulación y del lector de pantalla
  const ocultarCompat = (el, si) => {
    if (!el) return;
    el.classList.toggle("ux-compat", si);
    if (si) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
    el.querySelectorAll("input, select, button, a, textarea").forEach(x => { if (si) { if (!x.hasAttribute("data-tab0")) x.setAttribute("data-tab0", x.getAttribute("tabindex") ?? ""); x.setAttribute("tabindex", "-1"); } else if (x.hasAttribute("data-tab0")) { const t = x.getAttribute("data-tab0"); if (t) x.setAttribute("tabindex", t); else x.removeAttribute("tabindex"); x.removeAttribute("data-tab0"); } });
  };
  // barra de pestañas propia, con el mismo comportamiento que las demás (en celular, «Ver pestañas»)
  function barra(sec, id, items) {
    const n = document.createElement("div"); n.className = "sub"; n.id = id; n.dataset.uxTabs = "1";
    items.forEach(it => { const b = document.createElement("button"); b.type = "button"; b.dataset.t = it.k; b.dataset.href = it.h; b.textContent = it.t; b.setAttribute("aria-pressed", "false"); n.append(b); });
    const head = sec.querySelector(":scope > .head");
    sec.insertBefore(n, head || sec.firstChild);
    if (A.uxMontarPestanas) A.uxMontarPestanas(n, sec);
    return n;
  }
  const marcar = (n, k) => { n.querySelectorAll("button[data-t]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.t === k))); A.uxRefrescarToggle && A.uxRefrescarToggle(n); };

  /* ---------- 1. Análisis: cinco pestañas y un selector de método ---------- */
  const eco = $("econometria"), menu = $("ecoMenu");
  if (eco && menu) {
    const T = [
      { k: "regresion", t: "Regresión lineal", m: [["mod:series", "Regresión con series (MCO, MCGF, MC2E y ARDL)"], ["pan", "Datos de panel"], ["csv", "Datos propios (CSV)"], ["ts", "Especificaciones armadas y catálogo de series"]] },
      { k: "series", t: "Series de tiempo", m: [["coi", "Integración, cointegración y causalidad"], ["var", "VAR e impulso-respuesta"], ["fc", "Pronóstico autorregresivo AR(p)"], ["ari", "ARIMA y SARIMA"], ["now", "Nowcast contra el REM"], ["mc", "Monte Carlo de inflación"]] },
      { k: "eph", t: "Microdatos EPH", m: [["mod:eph", "Modelos con los microdatos de la EPH"], ["bin", "Probit y logit"]] },
      { k: "impacto", t: "Evaluación de impacto", m: [["did", "Diferencias en diferencias"], ["stg", "DiD escalonado"], ["rd", "Regresión discontinua"], ["iv", "Variables instrumentales"], ["exp", "Experimentos: potencia y balance"]] },
      { k: "aplicaciones", t: "Aplicaciones empíricas", m: [["mod:apl", "Especificaciones conocidas y estimaciones con la EPH"], ["ej", "Ejercicios guiados"]] }
    ];
    const HASH = v => "#econometria/" + (v === "mod:series" ? "mod" : v === "mod:eph" ? "eph" : v === "mod:apl" ? "apl" : v);
    const modoCm = () => { const b = document.querySelector("#ecoMod .cmBar button[aria-pressed=true]"); return b ? b.dataset.cmf : "series"; };
    const actual = () => menu.value === "mod" ? "mod:" + modoCm() : menu.value;
    const tabDe = val => (T.find(t => t.m.some(x => x[0] === val)) || T[0]).k;
    const ultimo = {};
    const bar = barra(eco, "ecoTabs", T.map(t => ({ k: t.k, t: t.t, h: HASH(t.m[0][0]) })));
    // fila del método, arriba de la descripción; el selector de siempre sigue funcionando por detrás
    const card = menu.closest(".card"), exbarMenu = menu.closest(".exbar") || menu.closest("label");
    const fila = document.createElement("div"); fila.className = "eco-metodo";
    fila.innerHTML = '<label>Método<select id="ecoMet" data-efimero></select></label><p class="small mute" id="ecoMetN"></p>';
    if (card) card.prepend(fila);
    ocultarCompat(exbarMenu, true);
    const sel = $("ecoMet");
    let pintado = null;
    function pintar() {
      const val = actual(), k = tabDe(val), t = T.find(x => x.k === k);
      ultimo[k] = val; marcar(bar, k);
      if (pintado !== k) { sel.innerHTML = t.m.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join(""); pintado = k; }
      sel.value = val;
      $("ecoMetN").textContent = t.m.length > 1 ? t.m.length + " métodos en " + t.t + "." : "";
      eco.dataset.pestana = k;
    }
    function elegir(val) {
      const h = HASH(val);
      if (location.hash !== h) { location.hash = h; return; }
      if (val.startsWith("mod:")) A.abrirEstimacion ? A.abrirEstimacion(val.slice(4)) : null;
      else { menu.value = val; menu.dispatchEvent(new Event("change")); }
      setTimeout(pintar, 0);
    }
    A.analisisElegir = elegir;
    sel.addEventListener("change", () => elegir(sel.value));
    bar.addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (!b) return; const t = T.find(x => x.k === b.dataset.t); elegir(ultimo[t.k] || t.m[0][0]); });
    menu.addEventListener("change", () => setTimeout(pintar, 0));
    const ecoSub = $("ecoSub"); if (ecoSub) new MutationObserver(() => setTimeout(pintar, 0)).observe(ecoSub, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    const cmBar = document.querySelector("#ecoMod .cmBar"); if (cmBar) new MutationObserver(() => setTimeout(pintar, 0)).observe(cmBar, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    window.addEventListener("hashchange", () => setTimeout(pintar, 30));
    pintar(); window.addEventListener("load", () => setTimeout(pintar, 0));

    // el resultado anterior queda marcado hasta volver a estimar (regresión con series y con microdatos)
    const res = $("cmRes"), run = $("cmRun"), host = $("cmSeries");
    if (res && run && host) {
      const aviso = document.createElement("p"); aviso.className = "msg warn res-aviso"; aviso.id = "cmResViejo"; aviso.hidden = true; aviso.setAttribute("role", "status");
      aviso.textContent = "Cambiaste la especificación: el resultado de abajo corresponde a la anterior. Tocá «Estimar» para actualizarlo.";
      res.before(aviso);
      const hay = () => res.textContent.trim().length > 0;
      const viejo = v => { aviso.hidden = !v; res.classList.toggle("res-viejo", v); };
      const cambio = e => { if (e.target.closest("#cmRes") || !hay()) return; if (e.target.matches("input, select, textarea")) viejo(true); };
      host.addEventListener("change", cambio, true); host.addEventListener("input", cambio, true);
      host.addEventListener("click", e => { if (e.target.closest("[data-q], [data-quitar], .cmQuitar") && hay()) setTimeout(() => viejo(true), 0); }, true);
      run.addEventListener("click", () => viejo(false));
      new MutationObserver(() => viejo(false)).observe(res, { childList: true });
    }
  }

  /* ---------- 2. Simulación: tres destacados y la biblioteca de 38 modelos ---------- */
  const sim = $("modelos"), modSub = $("modSub"), modLib = $("modLib");
  if (sim && modSub) {
    const FAM = [["Destacados", ["sim", "deu", "tph"]], ["Finanzas", ["pf", "dd", "st"]], ["Mercados y competencia", ["mer", "cou", "olig"]], ["Macroeconomía", ["islm", "oada", "tri", "dsge", "cag"]],
      ["Economía abierta", ["mf", "ml", "dorn", "kru", "ca", "dep"]], ["Comercio", ["ric", "ho", "fe", "est", "ntc", "mel"]], ["Crecimiento", ["sol", "ram"]],
      ["Sector público", ["samu", "lind", "pig", "coa", "mon", "inc", "exc", "rms", "oat", "ibc"]]];
    const FAM_DE = {}; FAM.forEach(([f, ks]) => ks.forEach(k => { FAM_DE[k] = f; }));
    // control prioritario y primera lectura de cada modelo (guía de UX, inventario de modelos)
    const GUIA = { sim: ["Shock y magnitud", "Inflación y producto"], deu: ["Deuda y resultado primario", "Trayectoria de deuda"], tph: ["Trimestre y transferencia", "Pobreza y brecha"], pf: ["Activos y origen de parámetros", "Frontera eficiente"], dd: ["Depositantes y retorno", "Pago según retiros"], st: ["Liquidez, mora y retiros", "Resumen de estrés en cifras"],
      mer: ["Demanda e impuesto", "Equilibrio de mercado"], cou: ["Costo y número de empresas", "Precio y cantidades"], olig: ["Costos de líder y seguidor", "Comparación de estrategias"], islm: ["Shock y magnitud", "Equilibrio y desplazamiento"], oada: ["Shock y duración", "Producto y precios"], tri: ["Origen y shock", "Desvíos frente a la base"], dsge: ["Shock y persistencia", "Producto, inflación y tasas"], cag: ["Base monetaria y escenario", "Curva de recaudación"],
      mf: ["Régimen y movilidad", "Efecto del shock"], ml: ["Devaluación y traspaso", "Balanza comercial"], dorn: ["Shock y sensibilidad", "Cambio y precios"], kru: ["Reservas iniciales", "Reservas y tipo sombra"], ca: ["Tasa externa e ingreso", "Consumo y cuenta corriente"], dep: ["Gasto interno y cambio real", "Producto y reservas"],
      ric: ["Horas por unidad y país", "Producción y consumo"], ho: ["Dotación relativa", "Remuneraciones reales"], fe: ["Precio internacional", "Ingresos por factor"], est: ["Shock y proporción de gasto", "Bienestar e intercambio"], ntc: ["Tamaño de mercados", "Precio y empresas"], mel: ["Transporte y costo fijo", "Participación exportadora"],
      sol: ["Ahorro y población", "Producto por trabajador"], ram: ["Capital y depreciación", "Fases y transición"], samu: ["Valoraciones y costo", "Beneficio y costo marginal"], lind: ["Valoraciones individuales", "Precios personales y cantidad"], pig: ["Tipo y daño externo", "Equilibrio y corrección"], coa: ["Beneficio, daño y derechos", "Negociación y emisiones"], mon: ["Costos y regulación", "Demanda y costos"], inc: ["Elasticidades y sujeto legal", "Reparto de la carga"], exc: ["Elasticidades y alícuota", "Costo marginal de recaudar"], rms: ["Elasticidad por bien", "Tasas y pérdidas por bien"], oat: ["Preferencias provinciales", "Ventaja de descentralizar"], ibc: ["Deuda y tasa real", "Deuda por superávit"] };
    const NOMBRE = k => { const b = modSub.querySelector(`button[data-v="${k}"]`); return b ? b.textContent.trim() : k; };
    // en la búsqueda y en los trabajos guardados, «Ramsey» de Crecimiento y la «Regla de Ramsey» de Sector público no se confunden
    const rot = k => k === "ram" ? "Ramsey · Crecimiento" : k === "rms" ? "Regla de Ramsey · Sector público" : NOMBRE(k);
    const DEST = ["sim", "deu", "tph"];
    const bar = barra(sim, "simTabs", [{ k: "sim", t: "Simulador de políticas", h: "#modelos/sim" }, { k: "deu", t: "Sostenibilidad de la deuda", h: "#modelos/deu" }, { k: "tph", t: "Transferencias y pobreza", h: "#modelos/tph" }, { k: "biblioteca", t: "Biblioteca de modelos", h: "#modelos/biblioteca" }]);
    const actualMod = () => { const b = modSub.querySelector("button[aria-pressed=true]"); return b ? b.dataset.v : "sim"; };
    // biblioteca: búsqueda, familia y una tarjeta por modelo
    const bib = document.createElement("div"); bib.id = "simBib"; bib.className = "sim-bib"; bib.hidden = true;
    const F = A.FICHAS_MODELOS || {};
    bib.innerHTML = `<div class="sim-bib-filtros"><label class="grow">Buscar por tema, nombre o autor<input type="search" id="simBibQ" data-efimero placeholder="Por ejemplo: Dornbusch, deuda, comercio" autocomplete="off"></label>
      <div class="sim-fam" role="group" aria-label="Familia">${["Todas"].concat(FAM.map(x => x[0])).map((f, i) => `<button type="button" data-fam="${esc(f)}" aria-pressed="${i === 0}">${esc(f)}</button>`).join("")}</div></div>
      <p class="small mute" id="simBibN" role="status"></p><ul class="sim-lista" id="simBibLista"></ul>`;
    const volver = document.createElement("p"); volver.className = "sim-volver"; volver.hidden = true;
    volver.innerHTML = '<button type="button" class="lnk" id="simVolver">← Volver a la biblioteca</button>';
    // el nombre del modelo y su familia encabezan la vista (guía: «Mostrar el nombre del modelo y la familia al abrirlo»)
    const cabM = document.createElement("div"); cabM.className = "sim-cab"; cabM.innerHTML = '<h2 id="simTitulo"></h2><p class="small mute" id="simFam"></p>';
    const ficha = $("modFicha");
    if (modLib) modLib.before(bib); else sim.append(bib);
    (ficha || bib).before(volver); volver.after(cabM);
    const ALIAS = { dorn: "dornbusch overshooting", islm: "is lm islm hicks hansen", mf: "mundell fleming", ml: "marshall lerner devaluacion", kru: "krugman", ca: "frenazo subito sudden stop", dep: "diamand stop and go", ram: "ramsey cass koopmans crecimiento", rms: "regla de ramsey impuestos optimos sector publico", sol: "solow swan", samu: "samuelson", lind: "lindahl", pig: "pigou", coa: "coase", oat: "oates", ho: "heckscher ohlin", ric: "ricardo ricardiano", mel: "melitz", ntc: "krugman nueva teoria", cag: "cagan senoreaje", dsge: "gali woodford nuevo keynesiano", tri: "carlin soskice", dd: "diamond dybvig", pf: "markowitz sharpe capm" };
    let fam = "Todas";
    const texto = k => norm([NOMBRE(k), rot(k), FAM_DE[k], (F[k] || [])[0], (F[k] || [])[1], ALIAS[k] || "", (GUIA[k] || []).join(" "), ((window.REFERENCIAS_MODELOS || {})[k] || []).map(r => r[0]).join(" ")].join(" "));
    function listar() {
      const q = norm($("simBibQ").value).split(/\s+/).filter(Boolean);
      const ks = FAM.flatMap(x => x[1]).filter(k => (fam === "Todas" || FAM_DE[k] === fam) && q.every(w => texto(k).includes(w)));
      $("simBibN").textContent = ks.length ? ks.length + (ks.length === 1 ? " modelo" : " modelos") + (fam !== "Todas" ? " en " + fam : "") + "." : "Ningún modelo coincide. Probá con otro tema o elegí «Todas».";
      $("simBibLista").innerHTML = ks.map(k => `<li><button type="button" data-v="${k}"><span class="sim-fam-et">${esc(FAM_DE[k])}</span><b>${esc(rot(k))}</b><small>${esc((F[k] || [])[0] || "")}</small>${(window.REFERENCIAS_MODELOS || {})[k] ? `<small class="sim-ref">${esc(window.REFERENCIAS_MODELOS[k].map(r => r[0]).join("; "))}</small>` : ""}${GUIA[k] ? `<small class="sim-lee">Primero se ve: ${esc(GUIA[k][1].toLowerCase())}</small>` : ""}</button></li>`).join("");
    }
    const abrirDesdeBib = k => { if (A.abrirModelo) A.abrirModelo(k); };
    $("simBibQ").addEventListener("input", listar);
    $("simBibQ").addEventListener("keydown", e => { if (e.key === "Enter") { const b = $("simBibLista").querySelector("button[data-v]"); if (b) { e.preventDefault(); abrirDesdeBib(b.dataset.v); } } });
    bib.querySelector(".sim-fam").addEventListener("click", e => { const b = e.target.closest("button[data-fam]"); if (!b) return; fam = b.dataset.fam; bib.querySelectorAll(".sim-fam button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); listar(); });
    $("simBibLista").addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (!b) return; DEST.includes(b.dataset.v) ? (location.hash = "#modelos/" + b.dataset.v) : abrirDesdeBib(b.dataset.v); });
    $("simVolver").addEventListener("click", () => { location.hash = "#modelos/biblioteca"; });
    A.simBiblioteca = () => { pintarSim(); setTimeout(() => $("simBibQ").focus({ preventScroll: true }), 0); };
    const contenido = () => [...sim.children].filter(c => c !== bar && c !== bib && c !== volver && c !== cabM && !c.matches(".head, .pest-toggle, #modLib, #modGrp, #modSub"));
    function pintarSim() {
      const v = actualMod(), lista = location.hash === "#modelos/biblioteca", enBib = lista || !DEST.includes(v);
      marcar(bar, enBib ? "biblioteca" : v);
      bib.hidden = !lista; volver.hidden = !(enBib && !lista);
      $("simTitulo").textContent = rot(v); $("simFam").textContent = FAM_DE[v] ? FAM_DE[v] + (GUIA[v] ? " · primero se ve: " + GUIA[v][1].toLowerCase() : "") : "";
      cabM.hidden = lista;
      const et = ficha && ficha.querySelector(".et"); if (et && FAM_DE[v]) et.textContent = FAM_DE[v];   // la familia de la guía también en la ficha
      contenido().forEach(c => c.classList.toggle("sim-oculto", lista));
      ocultarCompat(modLib, true);
      sim.dataset.pestana = enBib ? "biblioteca" : v;
      if (lista) listar();
    }
    A.simPintar = pintarSim;
    bar.addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (!b) return; location.hash = b.dataset.href; });
    new MutationObserver(() => setTimeout(pintarSim, 0)).observe(modSub, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    window.addEventListener("hashchange", () => setTimeout(pintarSim, 30));
    pintarSim(); window.addEventListener("load", () => setTimeout(pintarSim, 0));
  }

  /* ---------- 2.1 Análisis: «Registrar resultado» y «Descargar resultado» solo cuando hay un resultado a la vista ---------- */
  if (eco) {
    const tb = eco.querySelector(":scope > .rev23-taskbar");
    const solo = tb ? [...tb.querySelectorAll("button")].filter(b => /^3 · Registrar|^Descargar resultado/.test(b.textContent.trim())) : [];
    // mismo criterio que usan los botones al guardar o descargar: hay un resultado capturado para la vista activa
    // v46 (etapa 5): la estimación de modelos comparte una sola captura entre sus modos (series, EPH y aplicaciones); se anota
    // el modo en que se estimó para no ofrecer registrar en un modo el resultado de otro
    const modoAct = () => { const b = document.querySelector("#ecoMod .cmBar button[aria-pressed=true]"); return b ? b.dataset.cmf : ""; };
    const modoCaptura = {};
    if (A.E) ["capturarComun", "capturarNativo"].forEach(f => { const o = A.E[f]; if (typeof o !== "function" || o._ux46) return;
      const w = function (id) { if (id === "ecoMod") modoCaptura[id] = modoAct(); return o.apply(this, arguments); }; w._ux46 = true; A.E[f] = w; });
    A.ecoModoCaptura = () => modoCaptura.ecoMod || null;
    const hayRes = () => { const E = A.E, m = $("ecoMenu"), id = m && A.ECOB ? A.ECOB[m.value] : null;
      if (id === "ecoMod" && modoCaptura.ecoMod && modoCaptura.ecoMod !== modoAct()) return false;
      return !!(id && E && E.nativoActual && (E.nativoActual(id) || E.comunActual(id))); };
    let tRes = 0;
    const revisar = () => { clearTimeout(tRes); tRes = setTimeout(() => { const h = hayRes(); solo.forEach(b => { b.hidden = !h; }); }, 120); };
    if (solo.length) { new MutationObserver(revisar).observe(eco, { childList: true, subtree: true }); eco.addEventListener("click", revisar); eco.addEventListener("change", revisar); window.addEventListener("hashchange", revisar); revisar(); }
    // en celular la descripción del método se resume en tres renglones y se despliega al tocarla
    const desc = $("ecoDesc");
    if (desc) { desc.classList.add("desc-resumible"); desc.setAttribute("tabindex", "0"); desc.title = "Tocá para ver la descripción completa";
      const alt = () => desc.classList.toggle("abierta"); desc.addEventListener("click", alt); desc.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alt(); } }); }
  }

  /* ---------- 3. Controles arriba del resultado, con valor editable, unidad y restablecimiento ----------
     Vale para los modelos de Simulación y para las vistas de Análisis con columna de controles. En celular, los dos primeros
     controles quedan a la vista y los demás en «Más supuestos». */
  const VISTAS_CTL = () => [...document.querySelectorAll("#modelos .grid > .ctl, #econometria > .grid > .ctl")];
  const dec = st => { const s = String(st || "1"); return s.includes(".") ? s.split(".")[1].length : 0; };
  // la guía fija la primera fila de trabajo del Simulador de políticas: shock, magnitud, traspaso a precios y regla de política
  const PRIMERA_FILA = { "mod-sim": { fila: ["siK", "siSz", "siTh", "siThv", "siReg"], notas: ["siThNote"] } };
  // v46 (etapa 5): la nota de fuente de cada parámetro calibrado («Argentina») va dentro de su control, para que los controles
  // sigan en fila en lugar de quedar uno por renglón
  const anidarNotas = ctl => ctl.querySelectorAll(":scope > p.calib-fuente").forEach(n => { let l = n.previousElementSibling; while (l && l.matches(".ctl-mas")) l = l.previousElementSibling; if (l && l.matches("label.lab-rng")) l.append(n); });
  // v59: un formateador por cantidad de decimales, en lugar de uno nuevo por cada número (mismo resultado que toLocaleString)
  const FMTS = new Map(), numFmt = d => { let f = FMTS.get(d); if (!f) { f = new Intl.NumberFormat("es-AR", { useGrouping: false, minimumFractionDigits: 0, maximumFractionDigits: d }); FMTS.set(d, f); } return f; };
  function montarCtl(ctl) {
    anidarNotas(ctl);
    if (ctl.dataset.ux45) return; ctl.dataset.ux45 = "1";
    ctl.classList.add("ctl-arriba"); if (ctl.parentElement) ctl.parentElement.classList.add("grid-arriba");
    const calib = !!ctl.closest("[id^=mod-]") && !!ctl.closest("[id^=mod-]").querySelector(".calib");
    ctl.querySelectorAll("input[type=range]").forEach(r => {
      if (r.dataset.ux45) return; r.dataset.ux45 = "1";
      const lab = r.closest("label"); if (!lab) return;
      lab.classList.add("lab-rng");
      // el rótulo va en su renglón y debajo, el deslizador con su valor editable
      [...lab.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).slice(0, 1).forEach(n => { const t = document.createElement("span"); t.className = "rng-tit"; n.before(t); t.append(n); });
      // valor editable con coma decimal, como en el resto de la plataforma
      const fmt = v => numFmt(Math.max(dec(r.step), 2)).format(Number(v));
      const num = document.createElement("input"); num.type = "text"; num.inputMode = "decimal"; num.className = "rng-num"; num.dataset.efimero = ""; num.value = fmt(r.value); num.autocomplete = "off";
      num.setAttribute("aria-label", "Valor de " + (lab.firstChild && lab.firstChild.textContent ? lab.firstChild.textContent.trim() : "el parámetro"));
      const caja = document.createElement("span"); caja.className = "rng-caja"; caja.append(num);
      if (!calib) { const rb = document.createElement("button"); rb.type = "button"; rb.className = "rng-reset"; rb.title = "Volver al valor inicial"; rb.setAttribute("aria-label", "Volver al valor inicial"); rb.textContent = "↺"; rb.hidden = true;
        rb.addEventListener("click", () => { r.value = r.defaultValue; r.dispatchEvent(new Event("input", { bubbles: true })); r.dispatchEvent(new Event("change", { bubbles: true })); sync(); }); caja.append(rb); }
      r.after(caja);
      const out = r.id && $(r.id + "o"); if (out && lab.contains(out)) out.classList.add("rng-out");
      const sync = () => { if (document.activeElement !== num) num.value = fmt(r.value); const rb = caja.querySelector(".rng-reset"); if (rb) rb.hidden = String(r.value) === String(r.defaultValue); };
      r.addEventListener("input", sync); r.addEventListener("change", sync);
      num.addEventListener("change", () => { let v = parseFloat(String(num.value).replace(/\./g, "").replace(",", ".")); if (/^\s*-?\d+(\.\d+)?\s*$/.test(num.value)) v = parseFloat(num.value);
        if (!isFinite(v)) { num.value = fmt(r.value); return; } v = Math.min(+r.max, Math.max(+r.min, v)); r.value = String(v); num.value = fmt(r.value);
        r.dispatchEvent(new Event("input", { bubbles: true })); r.dispatchEvent(new Event("change", { bubbles: true })); sync(); });
      num.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); num.dispatchEvent(new Event("change")); } });
      r._uxSync = sync;
    });
    // v46 (etapa 5): primera fila que pide la guía para algunos modelos; esos controles quedan fijos y el resto se pliega en celular
    const sec = ctl.closest("[id^=mod-]"), ord = sec && PRIMERA_FILA[sec.id];
    let fijas = [], ult = null;
    if (ord) {
      fijas = ord.fila.map(id => { const el = $(id); return el && [...ctl.children].find(c => c === el || c.contains(el)); }).filter(Boolean);
      fijas.slice().reverse().forEach(el => ctl.prepend(el));
      fijas.forEach(el => el.classList.add("ctl-fija")); ctl.classList.add("con-fijas");
      ult = fijas[fijas.length - 1];
      (ord.notas || []).forEach(id => { const n = $(id); if (n && ult) { ult.after(n); ult = n; } });
    }
    // celular: «Más supuestos» con la cantidad de controles plegados
    const labs = [...ctl.querySelectorAll(":scope > label")], plegadas = fijas.length ? labs.filter(l => !l.classList.contains("ctl-fija")).length : labs.length - 2;
    if (plegadas > 0) {
      const mb = document.createElement("button"); mb.type = "button"; mb.className = "btn alt ctl-mas"; mb.setAttribute("aria-expanded", "false"); mb.textContent = "Más supuestos (" + plegadas + ")";
      mb.addEventListener("click", () => { const v = !ctl.classList.contains("mas-abiertos"); ctl.classList.toggle("mas-abiertos", v); mb.setAttribute("aria-expanded", String(v)); mb.textContent = v ? "Menos supuestos" : "Más supuestos (" + plegadas + ")"; });
      (ult || labs[1]).after(mb);
    }
  }
  const montarTodo = () => VISTAS_CTL().forEach(montarCtl);
  // v46 (etapa 5): en celular las notas largas de los controles se resumen en dos renglones y se despliegan al tocarlas
  const NOTAS = ".ctl-arriba > p.note, .ctl-arriba .calib-nota, .ctl-arriba label.lab-rng > .calib-fuente, #modelos .ficha .note";
  const plegarNotas = () => document.querySelectorAll(NOTAS).forEach(n => { if (n.dataset.ux46n) return; n.dataset.ux46n = "1"; n.classList.add("nota-plegable"); n.title = "Tocá para ver la nota completa";
    n.addEventListener("click", e => { if (!window.matchMedia("(max-width:760px)").matches || e.target.closest("a, button, input, select")) return; e.preventDefault(); n.classList.toggle("abierta"); }); });
  const syncTodo = () => { document.querySelectorAll("#modelos input[type=range], #econometria input[type=range]").forEach(r => r._uxSync && r._uxSync()); document.querySelectorAll(".ctl-arriba").forEach(anidarNotas); plegarNotas(); };
  montarTodo(); window.addEventListener("load", () => { montarTodo(); syncTodo(); });
  // «Argentina», «De manual» y otros botones cambian valores sin pasar por el deslizador: se repone el número editable
  ["modelos", "econometria"].forEach(id => { const s = $(id); if (s) s.addEventListener("click", () => setTimeout(syncTodo, 60)); });
  window.addEventListener("hashchange", () => setTimeout(() => { montarTodo(); syncTodo(); }, 60));
  A.uxSyncControles = syncTodo;
})();
