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

  /* ---------- 3. Panorama: nombres de las pestañas, en panorama.js (v66) ---------- */
  const { obsSub, refrescarToggle } = window.ECO_PANORAMA.correr("pestanas", { A, $ });

  /* ---------- 4. Datos: pestañas, Explorador y Empalmes, en datos.js (v64) ---------- */
  window.ECO_DATOS.correr("pestanas", { A, $, esc, S, elegidas, obsSub, DATOS_TABS });

  /* ---------- 5. Empleo e ingresos: fila de filtros, en empleo.js (v68) ---------- */
  window.ECO_EMPLEO.correr("filtros", { A, $, esc, refrescarToggle });

  /* ---------- 6. Mercados: títulos y fechas por pestaña, en mercados.js (v69) ---------- */
  window.ECO_MERCADOS.correr("titulos", { $, esc });

  /* ---------- 7. v80 (auditoría visual V11): en las pestañas largas, «Ir a» con los títulos reales de cada bloque y «Volver a
     los controles» cada tres bloques y al final. No es una barra fija: no le resta alto a los gráficos. ---------- */
  (function irA() {
    let tm = 0;
    const visible = el => !!el && el.offsetParent !== null;
    /* v84 (auditoría, jerarquía de encabezados): si en la pestaña visible el primer encabezado después del título del módulo (h1) es
       un h3, se agrega un h2 solo para lectores de pantalla con el nombre de la pestaña; el aspecto no cambia */
    function encabezar() {
      const sec = [...document.querySelectorAll("main > section")].find(visible); if (!sec) return;
      const hs = [...sec.querySelectorAll("h2, h3, h4, h5, h6")].filter(h => (visible(h) || h.classList.contains("eco-h2-auto")) && !h.closest("dialog, .tile"));
      const primero = hs.find(h => !h.classList.contains("eco-h2-auto") && visible(h)); if (!primero) return;
      const antes = hs.slice(0, hs.indexOf(primero)).some(h => h.tagName === "H2" && (visible(h) || (h.classList.contains("eco-h2-auto") && h.parentElement && visible(h.parentElement))));
      if (primero.tagName === "H2" || antes) return;
      let panel = primero; while (panel.parentElement && panel.parentElement !== sec) panel = panel.parentElement;
      const tab = sec.querySelector(".sub button[aria-pressed=true], .pestanas button[aria-pressed=true], [data-ux-tabs] button[aria-pressed=true]");
      const nombre = ((tab && tab.textContent) || (document.querySelector("#modHead h1") || {}).textContent || sec.id).trim();
      let h2 = panel.querySelector(":scope > .eco-h2-auto");
      if (!h2) { h2 = document.createElement("h2"); h2.className = "visually-hidden-text eco-h2-auto"; panel.prepend(h2); }
      h2.textContent = nombre;
    }
    function armar() { try { encabezar(); } catch (e) { /* accesorio */ } armar0(); }
    function armar0() {
      if (document.activeElement && document.activeElement.closest(".ir-a")) { luegoArmar(1500); return; }   // no se rehace mientras se usa
      const viejo = document.getElementById("irA"), limpiar = () => document.querySelectorAll(".ir-a, .ir-volver").forEach(x => x.remove());
      const sec = [...document.querySelectorAll("main > section")].find(visible); if (!sec) { limpiar(); return; }
      const paneles = [...sec.children].filter(c => c.tagName === "DIV" && visible(c));
      const panel = paneles.sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0];
      if (!panel || panel.getBoundingClientRect().height < innerHeight * 3) { limpiar(); return; }
      const vistos = new Set();
      const heads = [...panel.querySelectorAll("h3")].filter(h => visible(h) && !h.closest(".tile, dialog, details:not([open]), .inf-mod, .ir-a") && h.textContent.trim() && !vistos.has(h.textContent.trim()) && vistos.add(h.textContent.trim()));
      if (heads.length < 3 || sec.id === "ayuda" || panel.querySelector("#coyTiles")) { limpiar(); return; }   // Resumen: el titular y las fichas quedan arriba
      const firma = sec.id + "|" + heads.map(h => h.textContent.trim()).join("|");
      if (viejo && viejo.dataset.firma === firma && viejo.isConnected) return;   // mismo índice: no se toca
      limpiar();
      const caja = document.createElement("div"); caja.className = "ir-a"; caja.id = "irA"; caja.dataset.firma = firma;
      caja.innerHTML = `<label>Ir a<select aria-label="Ir a un bloque de esta pestaña"><option value="" disabled selected hidden>Elegí un bloque (${heads.length})</option>${heads.map((h, i) => `<option value="${i}">${esc(h.textContent.trim().replace(/\s+/g, " "))}</option>`).join("")}</select></label>`;
      // v84 (auditoría 02): si la pestaña tiene un selector de herramienta (calculadoras), el índice va debajo de él
      const segm = [...panel.querySelectorAll(".segm")].find(x => visible(x) && x.getBoundingClientRect().top <= heads[0].getBoundingClientRect().top);
      if (segm) segm.after(caja); else panel.before(caja);
      const sel = caja.querySelector("select");
      sel.addEventListener("change", () => { const h = heads[+sel.value]; sel.selectedIndex = 0;   // v81: el rótulo vuelve a ser la indicación, que no es una opción elegible
        if (!h) return; h.tabIndex = -1; window.scrollTo({ top: h.getBoundingClientRect().top + scrollY - 76 }); h.focus({ preventScroll: true }); });
      const volver = () => { const p = document.createElement("p"); p.className = "ir-volver"; p.innerHTML = '<button type="button" class="lnk">Volver a los controles</button>';
        p.firstChild.addEventListener("click", () => { const barra = sec.querySelector(".pest-toggle, [data-ux-tabs], .sub, .pestanas") || caja; window.scrollTo({ top: Math.max(0, (visible(barra) ? barra : caja).getBoundingClientRect().top + scrollY - 76) }); sel.focus({ preventScroll: true }); }); return p; };
      const bloque = h => { const c = h.closest(".card, .lienzo") || h; return c.parentElement && c.parentElement.closest(".two, .four, .tiles") && panel.contains(c.parentElement.closest(".two, .four, .tiles")) ? c.parentElement.closest(".two, .four, .tiles") : c; };
      const hechos = new Set();
      heads.forEach((h, i) => { if ((i + 1) % 3 && i !== heads.length - 1) return; const b = bloque(h); if (hechos.has(b)) return; hechos.add(b); b.after(volver()); });
    }
    const luegoArmar = (ms = 900) => { clearTimeout(tm); tm = setTimeout(() => { tm = 0; armar(); }, ms); };
    window.addEventListener("hashchange", () => luegoArmar());
    window.addEventListener("load", () => luegoArmar(1200));
    document.addEventListener("click", e => { if (e.target.closest("main > section > .sub button, main > section [data-ux-tabs] button, #nav a, .pest-menu a, .nav-menu a")) luegoArmar(); else if (e.target.closest("main .segm button")) luegoArmar(350); });
    // v84 (auditoría 02): cualquier bloque que se muestra u oculta dentro de la página (otra calculadora, otro modelo) rehace el índice
    { const main = document.querySelector("main"); if (main) new MutationObserver(ms => { if (ms.some(m => m.attributeName === "hidden" && !m.target.closest(".ir-a, .ir-volver, dialog")) && !tm) luegoArmar(500); }).observe(main, { subtree: true, attributes: true, attributeFilter: ["hidden"] }); }
    let ancho = innerWidth; window.addEventListener("resize", () => { if (Math.abs(innerWidth - ancho) > 80) { ancho = innerWidth; luegoArmar(600); } });
    luegoArmar(1500);
  })();
})();
