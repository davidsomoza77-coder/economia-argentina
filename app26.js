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
