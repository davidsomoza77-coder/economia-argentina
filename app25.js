/* v43 · Guía integrada de diseño y experiencia de usuario, versión 2 (28/12/2026), etapa 1: estructura común.
   Barra superior con los ocho módulos y la lupa, cabecera de cada módulo con su título y su grabado, pestañas con marca dorada,
   búsqueda de ancho completo bajo la barra, menú «Ayuda» junto al título (asistente y guías), firma con «Sobre el autor y
   contacto» en el pie y portada independiente en la dirección principal. No cambia ningún cálculo: reubica los elementos que
   ya existen (el menú, el buscador, el asistente, la fecha de los datos y «Guardar análisis») conservando sus identificadores,
   así cada función sigue respondiendo igual. Un enlace directo a un módulo, una pestaña o un trabajo salta la portada. */
(() => {
  "use strict";
  const A = window.APP; if (!A) return;
  const $ = id => document.getElementById(id), barra = $("barra"), nav = $("nav"), main = $("contenido");
  if (!barra || !nav || !main) return;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  document.documentElement.classList.add("ux43");

  /* ---------- módulos: título, ceja e ilustración (Recursos del kit) ---------- */
  const MOD = {
    panorama: { t: "Panorama", c: "Coyuntura e indicadores", i: 1, href: "#observatorio" },
    datos: { t: "Datos", c: "Series económicas", i: 2, href: "#observatorio/cat" },
    mercados: { t: "Mercados", c: "Cotizaciones y finanzas", i: 3, href: "#finanzas" },
    empleo: { t: "Empleo e ingresos", c: "Encuesta Permanente de Hogares", i: 4, href: "#microdatos" },
    analisis: { t: "Análisis", c: "Econometría aplicada", i: 5, href: "#econometria" },
    simulacion: { t: "Simulación", c: "Políticas y modelos económicos", i: 6, href: "#modelos" },
    empresas: { t: "Empresas", c: "Planeamiento financiero", i: 7, href: "#empresas" },
    trabajos: { t: "Mis trabajos", c: "Archivo de investigación", i: 8, href: "#proyectos" },
    ayuda: { t: "Metodología y ayuda", c: "Guías y fuentes", i: 2, href: "#ayuda" }
  };
  const SECCION = { observatorio: "panorama", finanzas: "mercados", microdatos: "empleo", econometria: "analisis", modelos: "simulacion", simulador: "simulacion", empresas: "empresas", proyectos: "trabajos", informes: "trabajos", ayuda: "ayuda" };
  const enPortada = () => { const h = location.hash; return h === "" || h === "#" || h === "#inicio"; };
  function moduloActual() {
    const [h, sub] = location.hash.slice(1).split("/");
    if (h === "observatorio") { const b = document.querySelector("#obsSub button[aria-pressed=true]"); return sub === "cat" || (b && b.dataset.v === "cat") ? "datos" : "panorama"; }
    return SECCION[h] || "panorama";
  }

  /* ---------- barra superior: logo a la portada, ocho destinos y lupa ---------- */
  // v57 (arquitectura, etapa 2a): el logo, el botón «Módulos», el menú dentro de la barra, la lupa y el panel de búsqueda
  // vienen escritos en index.html; acá solo se les da comportamiento
  const modBtn = $("menuBtn"), lupa = $("gqAbrir"), panel = $("gqPanel");
  let volverFoco = null;
  const abrirBusqueda = v => {
    if (v) { volverFoco = document.activeElement; panel.hidden = false; lupa.setAttribute("aria-expanded", "true"); setTimeout(() => $("gq") && $("gq").focus(), 0); }
    else { panel.hidden = true; lupa.setAttribute("aria-expanded", "false"); if ($("gqRes")) $("gqRes").hidden = true; if (volverFoco && document.contains(volverFoco)) volverFoco.focus(); volverFoco = null; }
  };
  A.abrirBusqueda = abrirBusqueda;
  lupa.addEventListener("click", () => abrirBusqueda(panel.hidden));
  $("gqCancelar").addEventListener("click", () => { if ($("gq")) $("gq").value = ""; abrirBusqueda(false); });
  // al elegir un resultado (Enter o clic) la búsqueda se cierra sola
  if ($("gqRes")) $("gqRes").addEventListener("click", () => setTimeout(() => { if (!$("gq").value) abrirBusqueda(false); }, 0));
  if ($("gq")) $("gq").addEventListener("keydown", e => { if (e.key === "Enter") setTimeout(() => { if (!$("gq").value) abrirBusqueda(false); }, 0); });

  // menú de módulos en pantallas angostas: el mismo #nav se despliega como grilla desde arriba
  const angosto = () => matchMedia("(max-width:1180px)").matches;
  const abrirModulos = v => { document.body.classList.toggle("modulosabiertos", v); if (modBtn) modBtn.setAttribute("aria-expanded", String(v)); if (v) { const a = nav.querySelector("a[aria-current=page]") || nav.querySelector("a"); a && a.focus(); } };
  if (modBtn) modBtn.addEventListener("click", e => { e.stopImmediatePropagation(); abrirModulos(!document.body.classList.contains("modulosabiertos")); }, true);
  nav.addEventListener("click", e => { if (e.target.closest("a")) abrirModulos(false); });

  /* ---------- cabecera del módulo: ceja, título, acciones (fecha de datos, guardar, ayuda) e ilustración ---------- */
  // v58 (etapa 2b): la cabecera, con la fecha de los datos, el menú «Ayuda» y el asistente adentro, viene escrita en index.html
  const cab = $("modHead"), menu = $("ayudaMenu");
  const ayudaBtn = $("ayudaBtn");
  const abrirAyuda = v => { menu.hidden = !v; ayudaBtn.setAttribute("aria-expanded", String(v)); if (v) (menu.querySelector(".mh-op") || ayudaBtn).focus(); };
  ayudaBtn.addEventListener("click", () => abrirAyuda(menu.hidden));
  menu.addEventListener("click", e => { if (e.target.closest(".mh-op")) abrirAyuda(false); });
  A.abrirAyuda = abrirAyuda;

  /* ---------- pestañas inmediatamente debajo de la cabecera: la fila de pestañas de cada sección pasa arriba del título de la vista
     (se mueve el mismo elemento, con sus botones y sus eventos) ---------- */
  main.querySelectorAll(":scope > section").forEach(sec => {
    // v58: Panorama, Empleo e ingresos, Mercados, Empresas e Informes y Guardados traen sus pestañas escritas antes del título
    const ya = sec.querySelector(":scope > .pestanas"); if (ya) { montarPestanas(ya, sec); return; }
    const head = sec.querySelector(":scope > .head"); if (!head) return;
    let n = head.nextElementSibling;
    while (n && !n.matches(".sub, .partes") && n.matches("p.msg, .ruta-invalida")) n = n.nextElementSibling;
    if (n && n.matches(".sub, .partes")) { sec.insertBefore(n, head); montarPestanas(n, sec); }
  });
  // v44: también la usan las pestañas propias de Datos (app26)
  function montarPestanas(n, sec) {
    {
      if (n.dataset.montada) return; n.dataset.montada = "1";
      n.classList.add("pestanas");
      // en celular: la pestaña actual y «Ver pestañas», que despliega las demás debajo (sin deslizar una tira a ciegas).
      // v58: si el conmutador ya viene escrito en el HTML, justo antes de la barra, se usa ese
      const previo = n.previousElementSibling, escrito = previo && previo.matches(".pest-toggle") && !previo.matches(".datos-toggle");
      const t = escrito ? previo : document.createElement("button"); if (!escrito) { t.type = "button"; t.className = "pest-toggle"; t.setAttribute("aria-expanded", "false"); }
      const nombre = () => { const a = n.querySelector("button[aria-pressed=true], a[aria-current=page]"); return a ? a.textContent.trim() : "Pestañas"; };
      const rot = () => { t.innerHTML = `<b>${esc(nombre())}</b><span>${n.classList.contains("abiertas") ? "Cerrar" : "Ver pestañas"} <span aria-hidden="true">▾</span></span>`; };
      t.addEventListener("click", () => { const v = !n.classList.contains("abiertas"); n.classList.toggle("abiertas", v); t.setAttribute("aria-expanded", String(v)); rot(); if (v) { const f = n.querySelector("button:not([hidden]), a"); f && f.focus(); } });
      n.addEventListener("click", e => { if (e.target.closest("button[data-v], a")) setTimeout(() => { n.classList.remove("abiertas"); t.setAttribute("aria-expanded", "false"); rot(); }, 0); });
      // v75 · UX07: como en el menú de módulos, Escape cierra la lista (una sola capa) y vuelve al botón
      const cerrarEsc = e => { if (e.key !== "Escape" || !n.classList.contains("abiertas")) return; e.stopPropagation(); n.classList.remove("abiertas"); t.setAttribute("aria-expanded", "false"); rot(); t.focus(); };
      n.addEventListener("keydown", cerrarEsc); t.addEventListener("keydown", cerrarEsc);
      new MutationObserver(rot).observe(n, { subtree: true, attributes: true, attributeFilter: ["aria-pressed", "aria-current"] });
      if (!escrito) sec.insertBefore(t, n); rot();
    }
  }
  A.uxMontarPestanas = montarPestanas;

  /* ---------- pie con la firma y «Sobre el autor y contacto» ---------- */
  // v57: la firma y el panel «Sobre el autor» vienen escritos en index.html, en el pie y en la portada
  const autor = $("autorPanel"), pie = main.querySelector(":scope > footer");
  let autorVolver = null;
  const abrirAutor = (v, desde) => {
    autor.hidden = !v; document.querySelectorAll(".firma-btn").forEach(b => b.setAttribute("aria-expanded", String(v)));
    if (v) { autorVolver = desde || document.activeElement; const sec = autor.closest("section") || autor; if (desde && desde.closest("#inicio")) $("inicio").querySelector(".por-pie").after(autor); else if (pie) pie.querySelector(".firma").after(autor); autor.querySelector("h2").setAttribute("tabindex", "-1"); autor.querySelector("h2").focus(); autor.scrollIntoView({ block: "nearest" }); }
    else if (autorVolver && document.contains(autorVolver)) { autorVolver.focus(); autorVolver = null; }
  };
  document.addEventListener("click", e => { const b = e.target.closest(".firma-btn"); if (b) abrirAutor(autor.hidden, b); });
  $("autorCerrar").addEventListener("click", () => abrirAutor(false));

  /* ---------- portada: entrada independiente en la dirección principal (v57: escrita en index.html) ---------- */
  const por = $("inicio");

  /* ---------- estado: portada o módulo, cabecera y menú marcados ---------- */
  function pintar() {
    const p = enPortada();
    document.body.classList.toggle("en-portada", p);
    por.classList.toggle("on", p);
    if (p) { main.querySelectorAll(":scope > section").forEach(s => { if (s !== por) s.classList.remove("on"); }); nav.querySelectorAll("a").forEach(a => a.setAttribute("aria-current", "false")); document.title = "Economía Argentina"; return; }
    const k = moduloActual(), m = MOD[k];
    cab.querySelector(".mh-ceja").textContent = m.c; cab.querySelector(".mh-titulo").textContent = m.t;
    cab.querySelector(".mh-ilus").style.backgroundImage = `image-set(url("img/cabecera_${m.i}.jpg") 1x, url("img/cabecera_${m.i}_2x.jpg") 2x)`;  // v48: edición azul, con versión para pantallas de alta densidad
    cab.dataset.modulo = k;
    // el título de la vista no repite el nombre del módulo
    main.querySelectorAll(":scope > section > .head h2").forEach(h => h.classList.toggle("repite-modulo", h.textContent.trim() === m.t));
    // el menú marca el módulo visible (Datos y Panorama comparten la sección #observatorio)
    nav.querySelectorAll(":scope > a").forEach(a => { const h = a.getAttribute("href"), es = h === m.href || (k === "trabajos" && h === "#proyectos"); a.setAttribute("aria-current", es ? "page" : "false"); });
    document.title = m.t + " · Economía Argentina";
  }
  A.uxPintar = pintar;
  // el enrutador existente manda a Panorama cuando no hay dirección; la portada se resuelve después, en el mismo evento
  window.addEventListener("hashchange", () => setTimeout(pintar, 0));
  document.addEventListener("click", e => { if (e.target.closest("#obsSub button, #nav a, .partes a")) setTimeout(pintar, 0); });
  if (enPortada()) setTimeout(pintar, 0); else pintar();
  if (location.hash === "#inicio") history.replaceState(null, "", location.pathname + location.search);

  // la dirección es una ruta (#observatorio, #modelos…) que coincide con el id de una sección: al cargar, el navegador saltaba a ella
  // y dejaba la cabecera del módulo fuera de la pantalla. La página arranca arriba, igual que al cambiar de ruta.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.addEventListener("load", () => { if (document.getElementById(location.hash.slice(1).split("/")[0])) window.scrollTo(0, 0); }, { once: true });

  /* ---------- teclado: Escape cierra el desplegable abierto y devuelve el foco ---------- */
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!panel.hidden) { abrirBusqueda(false); return; }
    if (!menu.hidden) { abrirAyuda(false); ayudaBtn.focus(); return; }
    if (document.body.classList.contains("modulosabiertos")) { abrirModulos(false); modBtn && modBtn.focus(); return; }
    if (!autor.hidden) abrirAutor(false);
  });
  document.addEventListener("click", e => {
    if (!menu.hidden && !e.target.closest(".mh-ayuda")) abrirAyuda(false);
    if (document.body.classList.contains("modulosabiertos") && !e.target.closest("#nav, #menuBtn")) abrirModulos(false);
  });

  /* ---------- v78: grillas de tarjetas sin huecos ----------
     Cada grilla de tarjetas elige su cantidad de columnas según el ancho disponible y la cantidad de tarjetas: entre las que entran
     (tarjetas de 195 px como mínimo), la que deja menos lugares vacíos en la última fila, sin bajar del 60 % de las que entran.
     Con 4 u 8 tarjetas quedan filas completas en escritorio; con 6, dos filas de 3; en el celular, una columna. También separa la
     aclaración entre paréntesis del título de cada tarjeta, que va más liviana. */
  const MINW = 195;
  function columnas(g) {
    if (!g.isConnected || g.id === "coyTiles" || (g.parentElement && g.parentElement.classList.contains("lienzo"))) return;
    const cs = getComputedStyle(g); if (cs.display !== "grid") return;
    const kids = [...g.children].flatMap(k => getComputedStyle(k).display === "contents" ? [...k.children] : [k]).filter(k => !k.hidden && k.getClientRects().length), n = kids.length, w = g.clientWidth; if (!n || !w) return;
    const gap = parseFloat(cs.columnGap) || 14, max = Math.max(1, Math.min(n, Math.floor((w + gap) / (MINW + gap))));
    let best = max, vac = Infinity;
    for (let c = max; c >= Math.max(1, Math.ceil(max * 0.6)); c--) { const e = Math.ceil(n / c) * c - n; if (e < vac) { vac = e; best = c; } }
    const v = "repeat(" + best + ", minmax(0, 1fr))";
    if (g.style.getPropertyValue("grid-template-columns") !== v) g.style.setProperty("grid-template-columns", v, "important");
    g.dataset.cols = best;
  }
  function parentesis(l) {
    if (l.dataset.par || l.children.length) return; l.dataset.par = "1";
    const m = /^(.*\S)\s+(\([^()]+\))$/.exec(l.textContent.trim()); if (!m) return;
    l.textContent = m[1] + " "; const sp = document.createElement("span"); sp.className = "l-par"; sp.textContent = m[2]; l.append(sp);
  }
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(es => es.forEach(e => columnas(e.target))) : null, vistas = new WeakSet();
  let pend = false;
  function repasar() {
    pend = false;
    main.querySelectorAll(".tiles").forEach(g => { if (ro && !vistas.has(g)) { vistas.add(g); ro.observe(g); } columnas(g); });
    main.querySelectorAll(".tile > .l").forEach(parentesis);
  }
  const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(repasar); } };
  new MutationObserver(pedir).observe(main, { childList: true, subtree: true });
  window.addEventListener("hashchange", () => setTimeout(pedir, 60));
  pedir();
  A.acomodarTarjetas = repasar;
})();
