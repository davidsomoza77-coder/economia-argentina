/* v44 · Guía de diseño y UX, etapa 2: módulos de consulta (Panorama, Datos, Mercados, Empleo e ingresos) y ajustes de la barra.
   Igual que app25, reordena y completa lo que ya existe sin duplicar cálculos: los controles, los identificadores y los
   eventos de cada vista son los de siempre. */
(function () {
  "use strict";
  const A = window.APP || (window.APP = {});
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const nav = $("nav"), barra = $("barra");
  if (!nav || !barra || !document.documentElement.classList.contains("ux43")) return;

  /* ---------- 1. menú desplegable de cada módulo: al pasar el mouse (o al llegar con el teclado) muestra sus pestañas ----------
     El panel vive fuera de #nav, así que el menú principal conserva sus ocho enlaces. Las pestañas se leen de cada sección
     cuando se abre el panel, de modo que siguen cualquier cambio de nombre u orden. */
  const SECC = { "#observatorio": "observatorio", "#finanzas": "finanzas", "#microdatos": "microdatos", "#econometria": "econometria", "#modelos": "modelos", "#empresas": "empresas", "#proyectos": "proyectos" };
  const DATOS_TABS = [["", "Explorador de series"], ["comparaciones", "Comparaciones frecuentes"], ["variables", "Crear variables"], ["frecuencias", "Frecuencias"], ["empalmes", "Empalmes"]];
  function entradas(href) {
    if (href === "#observatorio/cat") return DATOS_TABS.map(([v, t]) => ({ t, h: "#observatorio/cat" + (v ? "/" + v : "") }));
    const id = SECC[href]; const sec = id && $(id); if (!sec) return [];
    // v45: las barras de pestañas propias (Análisis, Simulación) declaran la dirección de cada pestaña
    const propia = sec.querySelector(":scope > [data-ux-tabs]");
    if (propia) return [...propia.querySelectorAll("button[data-href]")].map(b => ({ t: b.textContent.trim(), h: b.dataset.href }));
    const barraP = sec.querySelector(":scope > .pestanas, :scope > .sub, :scope > .partes");
    if (!barraP) return [];
    const out = [];
    barraP.querySelectorAll("button[data-v], a[href]").forEach(b => {
      if (b.hidden || b.closest("[hidden]")) return;
      if (id === "observatorio" && b.dataset.v === "cat") return;      // el Explorador es el módulo Datos
      const t = b.textContent.trim(); if (!t) return;
      const h = b.matches("a") ? b.getAttribute("href") : (id === "observatorio" && b.dataset.v === "coy" ? "#observatorio" : "#" + id + "/" + b.dataset.v);
      out.push({ t, h });
    });
    return out;
  }
  const menuMod = document.createElement("div");
  menuMod.id = "navMenu"; menuMod.className = "nav-menu"; menuMod.hidden = true; menuMod.setAttribute("role", "menu");
  barra.append(menuMod);
  let abiertoDe = null, tCierre = 0, tApertura = 0;
  const anchoEscritorio = () => window.matchMedia("(min-width:1181px)").matches;
  function abrirMenu(a) {
    clearTimeout(tCierre);
    if (!anchoEscritorio()) return;
    const L = entradas(a.getAttribute("href"));
    if (!L.length) { cerrarMenu(); return; }
    const actual = location.hash || "#observatorio";
    menuMod.innerHTML = `<p class="nav-menu-tit">${esc(a.querySelector("b") ? a.querySelector("b").textContent : a.textContent.trim())}</p>` +
      L.map(x => `<a role="menuitem" href="${esc(x.h)}"${x.h === actual ? ' aria-current="page"' : ""}>${esc(x.t)}</a>`).join("");
    const r = a.getBoundingClientRect(), rb = barra.getBoundingClientRect();
    menuMod.hidden = false;
    const w = menuMod.offsetWidth, x = Math.min(Math.max(8, r.left - rb.left), rb.width - w - 8);
    menuMod.style.left = x + "px";
    abiertoDe = a; a.setAttribute("aria-expanded", "true");
  }
  function cerrarMenu() { menuMod.hidden = true; if (abiertoDe) abiertoDe.setAttribute("aria-expanded", "false"); abiertoDe = null; }
  const cerrarLuego = () => { clearTimeout(tApertura); tCierre = setTimeout(cerrarMenu, 180); };
  nav.querySelectorAll(":scope > a").forEach(a => {
    a.setAttribute("aria-haspopup", "true"); a.setAttribute("aria-expanded", "false");
    a.addEventListener("mouseenter", () => { clearTimeout(tCierre); clearTimeout(tApertura); tApertura = setTimeout(() => abrirMenu(a), abiertoDe ? 0 : 120); });
    a.addEventListener("mouseleave", cerrarLuego);
    a.addEventListener("focus", () => { if (a.matches(":focus-visible")) abrirMenu(a); });
    a.addEventListener("keydown", e => { if (e.key === "ArrowDown" && !menuMod.hidden) { e.preventDefault(); const f = menuMod.querySelector("a"); f && f.focus(); } });
    a.addEventListener("click", cerrarMenu);
  });
  menuMod.addEventListener("mouseenter", () => clearTimeout(tCierre));
  menuMod.addEventListener("mouseleave", cerrarLuego);
  menuMod.addEventListener("click", e => { if (e.target.closest("a")) cerrarMenu(); });
  menuMod.addEventListener("keydown", e => {
    const ls = [...menuMod.querySelectorAll("a")], i = ls.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); (ls[i + 1] || ls[0]).focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) abiertoDe && abiertoDe.focus(); else ls[i - 1].focus(); }
    else if (e.key === "Escape") { e.preventDefault(); const a = abiertoDe; cerrarMenu(); a && a.focus(); }
  });
  document.addEventListener("focusin", e => { if (!menuMod.hidden && !e.target.closest("#navMenu, #nav")) cerrarMenu(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !menuMod.hidden) { const a = abiertoDe; cerrarMenu(); a && a.focus(); } });
  window.addEventListener("hashchange", cerrarMenu);
  window.addEventListener("resize", cerrarMenu);
  A.navEntradas = entradas;

  const S = () => (A.SR && A.SR.S) || {};
  const elegidas = () => ((A.xpEstado && A.xpEstado()) || { series: [] }).series.map(z => z.k);

  /* ---------- 2. volver al mismo punto: «Atrás» del navegador recupera la posición de lectura de cada vista ----------
     Cada entrada del historial recibe una marca; la posición se guarda mientras se lee y se repone al regresar a esa entrada.
     Una navegación nueva sigue empezando arriba, como hasta ahora. */
  const POS = {}; let marcaN = 0;
  const marcaHist = () => { let st = history.state; if (!st || st.eaPos == null) { st = Object.assign({}, st || {}, { eaPos: ++marcaN + "." + Date.now() }); try { history.replaceState(st, "", location.href); } catch (_) {} } return st.eaPos; };
  let rafPos = 0;
  window.addEventListener("scroll", () => { if (rafPos) return; rafPos = requestAnimationFrame(() => { rafPos = 0; POS[marcaHist()] = window.scrollY; }); }, { passive: true });
  window.addEventListener("hashchange", () => {
    const st = history.state, y = st && st.eaPos != null ? POS[st.eaPos] : null;
    if (y == null) { marcaHist(); return; }
    const reponer = () => window.scrollTo(0, y);
    setTimeout(reponer, 60); setTimeout(reponer, 450);
  });
  // v59: la entrada inicial se marca recién cuando hace falta (al leer o al volver a ella); marcarla al abrir costaba una
  // escritura del historial sin cambiar lo que pasa al ir «Atrás»

  /* ---------- 3. Panorama: pestañas con los nombres de la guía y pie de tarjeta ordenado ---------- */
  const obsSub = $("obsSub");
  const ROT = { coy: "Resumen", act: "Actividad", exp: "Inflación y expectativas", fm: "Fiscal", mon: "Monetario y externo", prov: "Regiones" };
  // en celular, «Ver pestañas» muestra el nombre de la pestaña actual: se actualiza si cambia el rótulo
  const refrescarToggle = barraP => { const t = barraP && barraP.previousElementSibling; if (!t || !t.matches(".pest-toggle")) return; const a = barraP.querySelector("button[aria-pressed=true]"), b = t.querySelector("b"); if (a && b && b.textContent !== a.textContent.trim()) b.textContent = a.textContent.trim(); };
  A.uxRefrescarToggle = refrescarToggle;
  const rotular = () => { if (!obsSub) return; for (const [v, t] of Object.entries(ROT)) { const b = obsSub.querySelector(`button[data-v="${v}"]`); if (b && b.textContent !== t) b.textContent = t; } refrescarToggle(obsSub); };
  rotular(); window.addEventListener("load", rotular);

  /* ---------- 4. Datos: pestañas, Explorador y Empalmes, en datos.js (v64) ---------- */
  window.ECO_DATOS.correr("pestanas", { A, $, esc, S, elegidas, obsSub, DATOS_TABS });

  /* ---------- 5. Empleo e ingresos: fila de filtros arriba, «Aplicar» confirma, resumen del corte debajo ----------
     Los cambios que hace la persona quedan pendientes hasta «Aplicar»: el resultado anterior sigue a la vista con «Cambios sin
     aplicar» y «Descartar». Los cambios que hace la propia página (enlaces, restaurar una configuración) se aplican como siempre. */
  const md = $("microdatos");
  if (md) {
    md.classList.add("filtros-arriba");
    const rotEmp = () => { const b = $("mdSub") && $("mdSub").querySelector('[data-v="ev"]'); if (b && b.textContent !== "Evolución") b.textContent = "Evolución"; refrescarToggle($("mdSub")); };
    rotEmp(); window.addEventListener("load", rotEmp);
    const CTRL = "select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=range])";
    const valor = el => el.value;
    md.querySelectorAll(".grid > .ctl").forEach(ctl => {
      const propios = () => [...ctl.querySelectorAll(":scope > label")].map(l => l.querySelector(CTRL)).filter(Boolean);
      const base = new Map();   // valor aplicado de cada control
      const tomar = () => propios().forEach(el => base.set(el, valor(el)));
      const pend = new Set();
      const acc = document.createElement("div"); acc.className = "ctl-acciones";
      acc.innerHTML = '<button type="button" class="btn ctl-aplicar">Aplicar</button><span class="ctl-pend" hidden role="status">Cambios sin aplicar</span><button type="button" class="lnk ctl-descartar" hidden>Descartar</button>';
      const labels = ctl.querySelectorAll(":scope > label");
      if (labels.length) labels[labels.length - 1].after(acc); else ctl.prepend(acc);
      const [bAp, sPend, bDes] = acc.children;
      const pintar = () => { const h = pend.size > 0; sPend.hidden = bDes.hidden = !h; ctl.classList.toggle("pendiente", h); bAp.classList.toggle("alt", !h); };
      const bloquear = e => {
        const el = e.target; if (!el.matches || !el.matches(CTRL) || el.parentElement.parentElement !== ctl) return;
        if (!e.isTrusted) { base.set(el, valor(el)); pend.delete(el); pintar(); return; }   // cambio hecho por la página: sigue su curso
        e.stopImmediatePropagation(); e.stopPropagation();
        if (!base.has(el)) base.set(el, valor(el));
        if (valor(el) === base.get(el)) pend.delete(el); else pend.add(el);
        pintar();
      };
      ctl.addEventListener("change", bloquear, true); ctl.addEventListener("input", bloquear, true);
      const aplicar = () => { const L = [...pend]; pend.clear(); pintar(); L.forEach(el => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }); setTimeout(() => md.dispatchEvent(new CustomEvent("eco:empleo-aplicado")), 0); };
      bAp.addEventListener("click", aplicar);
      bDes.addEventListener("click", () => { pend.forEach(el => { el.value = base.get(el); }); pend.clear(); pintar(); });
      ctl.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches && e.target.matches("input") && pend.size) { e.preventDefault(); aplicar(); } });
      tomar(); window.addEventListener("load", tomar);
      // en celular: el primer control a la vista y «Filtros», con la cantidad de filtros que difieren del valor inicial
      const inicial = new Map(); propios().forEach(el => inicial.set(el, el.value));
      if (propios().length > 2) {
        const fb = document.createElement("button"); fb.type = "button"; fb.className = "btn alt ctl-mas"; fb.setAttribute("aria-expanded", "false");
        const rot = () => { const n = propios().slice(1).filter(el => el.value !== inicial.get(el)).length; fb.textContent = "Filtros" + (n ? " (" + n + ")" : ""); };
        fb.addEventListener("click", () => { const v = !ctl.classList.contains("mas-abiertos"); ctl.classList.toggle("mas-abiertos", v); fb.setAttribute("aria-expanded", String(v)); });
        const primero = labels[0]; if (primero) primero.after(fb);
        ctl.addEventListener("change", rot); md.addEventListener("eco:empleo-aplicado", rot); rot();
      }
    });
    // el resumen del corte (#mdCtx, compartido) va debajo de la fila de filtros de la pestaña visible
    const ctx = () => $("mdCtx");
    const ubicarCtx = () => { const c = ctx(); if (!c) return; const g = [...md.querySelectorAll(":scope > .grid")].find(x => !x.hidden && x.offsetParent !== null); const ctl = g && g.querySelector(":scope > .ctl"); if (ctl && c.previousElementSibling !== ctl) ctl.after(c); };
    if ($("mdSub")) $("mdSub").addEventListener("click", () => setTimeout(ubicarCtx, 0));
    window.addEventListener("hashchange", () => setTimeout(ubicarCtx, 30)); window.addEventListener("load", () => setTimeout(ubicarCtx, 0)); setTimeout(ubicarCtx, 0);

    // Evolución: los cortes por sexo, edad y nivel educativo solo valen para las tasas del mercado de trabajo
    const evI = $("evI"), cortes = ["evSx", "evEd", "evNe"].map($).filter(Boolean);
    const compat = () => { if (!evI) return; const tasa = ["des", "act", "emp", "inf"].includes(evI.value); cortes.forEach(el => { el.disabled = !tasa; el.title = tasa ? "" : "Este corte se aplica solo a las tasas de actividad, empleo, desocupación e informalidad"; }); };
    if (evI) { evI.addEventListener("change", compat); compat(); }

    // envío a Análisis: qué serie se manda y si coincide con el corte elegido en Evolución
    const puente = md.querySelector(".eph-puente"), es = $("ephPuenteSerie");
    if (puente && es) {
      const res = document.createElement("div"); res.className = "envio-resumen"; res.id = "ephPuenteResumen"; res.setAttribute("role", "status");
      const nota = $("ephPuenteNota"); (nota || es.closest("label") || es).after(res);
      const txt = el => el && el.selectedOptions[0] ? el.selectedOptions[0].textContent.trim() : "";
      const corte = () => { const r = $("evR"), sx = $("evSx"), ed = $("evEd"), ne = $("evNe"), g = [];
        if (r && r.selectedIndex > 0) g.push(txt(r)); if (sx && sx.selectedIndex > 0 && !sx.disabled) g.push(txt(sx).toLowerCase()); if (ed && ed.selectedIndex > 0 && !ed.disabled) g.push(txt(ed) + " años"); if (ne && ne.selectedIndex > 0 && !ne.disabled) g.push(txt(ne).toLowerCase()); return g; };
      let confirmado = false;
      const pintarEnvio = () => {
        const g = corte(), sel = txt(es), q = (A.EPQ || []), per = q.length ? (A.qLab ? A.qLab(q[0]) + " a " + A.qLab(q[q.length - 1]) : "") : "";
        const base = `<p><b>Se envía una serie agregada</b>: ${esc(sel)}, total de los 31 aglomerados, ambos sexos, 14 años y más${per ? ", " + esc(per) : ""}, trimestral, junto con la inflación compuesta al trimestre.</p>`;
        res.innerHTML = g.length && !confirmado ? base + `<div class="msg warn envio-aviso"><p>El corte elegido arriba (${esc(g.join(", "))}) no tiene una serie agregada en Análisis. Si seguís, se envía el total de aglomerados para ambos sexos.</p><p class="envio-op"><button type="button" class="btn alt" data-envio="total">Enviar el total igual</button><button type="button" class="lnk" data-envio="cambiar">Cambiar la selección</button></p></div>` : base;
        res.classList.toggle("con-aviso", !!(g.length && !confirmado));
      };
      res.addEventListener("click", e => { const b = e.target.closest("[data-envio]"); if (!b) return;
        if (b.dataset.envio === "total") { confirmado = true; pintarEnvio(); }
        else { const c = $("evR"); const g = $("mdEv"); if (g) g.scrollIntoView({ block: "start", behavior: "smooth" }); if (c) setTimeout(() => c.focus({ preventScroll: true }), 250); } });
      ["ephPuenteEco", "ephPuenteExp"].forEach(id => { const b = $(id); if (b) b.addEventListener("click", e => { if (corte().length && !confirmado) { e.preventDefault(); e.stopImmediatePropagation(); pintarEnvio(); const w = res.querySelector("[data-envio=total]"); if (w) w.focus(); } }, true); });
      // el indicador del envío sigue al de Evolución cuando existe su serie agregada
      const seguir = () => { const k = evI && "eph_ag_" + evI.value; if (k && [...es.options].some(o => o.value === k) && es.value !== k) { es.value = k; es.dispatchEvent(new Event("change")); } confirmado = false; pintarEnvio(); };
      es.addEventListener("change", pintarEnvio); md.addEventListener("eco:empleo-aplicado", seguir); if (evI) evI.addEventListener("change", () => setTimeout(seguir, 0));
      seguir(); window.addEventListener("load", seguir);
    }
  }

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
})();
