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

  /* ---------- 2. Simulación: pestañas y biblioteca de 38 modelos → simulacion.js (v63) ---------- */
  window.ECO_SIM.correr("interfaz", { A, $, esc, norm, barra, marcar, ocultarCompat });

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
