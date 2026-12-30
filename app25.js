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
  const marca = barra.querySelector(".marca");
  if (marca) { marca.setAttribute("href", "#inicio"); marca.title = "Economía Argentina · ir a la portada"; }
  const modBtn = $("menuBtn");
  if (modBtn) { modBtn.textContent = "Módulos"; modBtn.setAttribute("aria-label", "Ver los ocho módulos"); modBtn.setAttribute("aria-expanded", "false"); modBtn.setAttribute("aria-controls", "nav"); }
  if (marca) marca.after(nav); else barra.prepend(nav);
  nav.classList.add("navsup");
  const lupa = document.createElement("button");
  lupa.type = "button"; lupa.id = "gqAbrir"; lupa.className = "lupa"; lupa.setAttribute("aria-label", "Buscar en toda la plataforma"); lupa.setAttribute("aria-expanded", "false"); lupa.setAttribute("aria-controls", "gqPanel");
  lupa.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Buscar</span>';
  barra.append(lupa);

  // búsqueda de ancho completo bajo la barra (el campo y sus resultados son los de siempre: #gq y #gqRes)
  const gqBox = barra.querySelector(".gq"), panel = document.createElement("div");
  panel.id = "gqPanel"; panel.className = "gqpanel"; panel.hidden = true; panel.setAttribute("role", "search");
  panel.innerHTML = '<div class="gqfila"><label for="gq" class="gqlab">Buscar en toda la plataforma</label><div class="gqcampo"></div><button type="button" class="btn alt" id="gqCancelar">Cancelar</button></div><p class="small mute gqayuda">Series, herramientas, modelos y guías. Flechas para recorrer, Enter para abrir y Escape para cerrar.</p>';
  barra.after(panel);
  if (gqBox) panel.querySelector(".gqcampo").append(gqBox);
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
  const cab = document.createElement("header");
  cab.id = "modHead"; cab.className = "modhead";
  cab.innerHTML = `<div class="mh-texto"><p class="mh-ceja"></p><h1 class="mh-titulo"></h1><div class="mh-acciones"><div class="mh-ayuda"><button type="button" class="mh-ayudabtn" id="ayudaBtn" aria-expanded="false" aria-controls="ayudaMenu">Ayuda <span aria-hidden="true">▾</span></button><div class="mh-menu" id="ayudaMenu" hidden></div></div></div></div><div class="mh-ilus" aria-hidden="true"></div>`;
  main.prepend(cab);
  const top = barra.querySelector(".top"); if (top) cab.querySelector(".mh-acciones").prepend(top);
  const asBtn = $("asBtn"), ayudaLnk = barra.querySelector("a.ayudaBtn"), menu = $("ayudaMenu");
  if (asBtn) { asBtn.className = "mh-op"; asBtn.innerHTML = "<b>Asistente</b><small>Preguntas rápidas sobre datos y procedimientos</small>"; menu.append(asBtn); }
  const guias = document.createElement("a"); guias.href = "#ayuda"; guias.className = "mh-op"; guias.innerHTML = "<b>Metodología y guías</b><small>Fuentes, métodos y vigencia de cada resultado</small>"; menu.append(guias);
  if (ayudaLnk) ayudaLnk.remove();
  const ayudaBtn = $("ayudaBtn");
  const abrirAyuda = v => { menu.hidden = !v; ayudaBtn.setAttribute("aria-expanded", String(v)); if (v) (menu.querySelector(".mh-op") || ayudaBtn).focus(); };
  ayudaBtn.addEventListener("click", () => abrirAyuda(menu.hidden));
  menu.addEventListener("click", e => { if (e.target.closest(".mh-op")) abrirAyuda(false); });
  A.abrirAyuda = abrirAyuda;

  /* ---------- pestañas inmediatamente debajo de la cabecera: la fila de pestañas de cada sección pasa arriba del título de la vista
     (se mueve el mismo elemento, con sus botones y sus eventos) ---------- */
  main.querySelectorAll(":scope > section").forEach(sec => {
    const head = sec.querySelector(":scope > .head"); if (!head) return;
    let n = head.nextElementSibling;
    while (n && !n.matches(".sub, .partes") && n.matches("p.msg, .ruta-invalida")) n = n.nextElementSibling;
    if (n && n.matches(".sub, .partes")) { sec.insertBefore(n, head); montarPestanas(n, sec); }
  });
  // v44: también la usan las pestañas propias de Datos (app26)
  function montarPestanas(n, sec) {
    {
      n.classList.add("pestanas");
      // en celular: la pestaña actual y «Ver pestañas», que despliega las demás debajo (sin deslizar una tira a ciegas)
      const t = document.createElement("button"); t.type = "button"; t.className = "pest-toggle"; t.setAttribute("aria-expanded", "false");
      const nombre = () => { const a = n.querySelector("button[aria-pressed=true], a[aria-current=page]"); return a ? a.textContent.trim() : "Pestañas"; };
      const rot = () => { t.innerHTML = `<b>${esc(nombre())}</b><span>${n.classList.contains("abiertas") ? "Cerrar" : "Ver pestañas"} <span aria-hidden="true">▾</span></span>`; };
      t.addEventListener("click", () => { const v = !n.classList.contains("abiertas"); n.classList.toggle("abiertas", v); t.setAttribute("aria-expanded", String(v)); rot(); if (v) { const f = n.querySelector("button:not([hidden]), a"); f && f.focus(); } });
      n.addEventListener("click", e => { if (e.target.closest("button[data-v], a")) setTimeout(() => { n.classList.remove("abiertas"); t.setAttribute("aria-expanded", "false"); rot(); }, 0); });
      new MutationObserver(rot).observe(n, { subtree: true, attributes: true, attributeFilter: ["aria-pressed", "aria-current"] });
      sec.insertBefore(t, n); rot();
    }
  }
  A.uxMontarPestanas = montarPestanas;

  /* ---------- pie con la firma y «Sobre el autor y contacto» ---------- */
  const BIO = ["David Martín Somoza es licenciado en Economía por la Universidad de Buenos Aires, con mención Cum Laude, y maestrando en Economía Aplicada en la Facultad de Ciencias Económicas de la misma universidad.",
    "Se desempeña como líder de Finanzas en una empresa de tecnología y cuenta con experiencia en docencia universitaria en las asignaturas Macroeconomía II y Organización Industrial de la UBA.",
    "Es el creador de Economía Argentina, una plataforma independiente de acceso gratuito orientada al estudio y la investigación de la economía argentina. El proyecto surge con el propósito de facilitar el acceso a la información económica, las herramientas econométricas y los modelos de simulación, promoviendo el rigor metodológico, la transparencia de las fuentes y la reproducibilidad de los resultados."];
  const firma = () => `<div class="firma"><p class="firma-nom"><b>David M. Somoza</b><span>Economista · Universidad de Buenos Aires</span></p><button type="button" class="lnk firma-btn" aria-expanded="false" aria-controls="autorPanel">Sobre el autor y contacto <span aria-hidden="true">↗</span></button></div>`;
  const autor = document.createElement("div");
  autor.id = "autorPanel"; autor.className = "autor-panel"; autor.hidden = true; autor.setAttribute("role", "region"); autor.setAttribute("aria-label", "Sobre el autor y contacto");
  autor.innerHTML = `<div class="ap-in"><h2>Sobre el autor</h2>${BIO.map(t => `<p>${esc(t)}</p>`).join("")}<p class="ap-contacto"><a href="mailto:davidsomoza.77@gmail.com">davidsomoza.77@gmail.com</a><a href="https://www.linkedin.com/in/davidsomoza/" target="_blank" rel="noopener">linkedin.com/in/davidsomoza</a></p><button type="button" class="btn alt" id="autorCerrar">Cerrar</button></div>`;
  const pie = main.querySelector(":scope > footer");
  if (pie) { pie.insertAdjacentHTML("afterbegin", firma()); pie.querySelector(".firma").after(autor); }
  let autorVolver = null;
  const abrirAutor = (v, desde) => {
    autor.hidden = !v; document.querySelectorAll(".firma-btn").forEach(b => b.setAttribute("aria-expanded", String(v)));
    if (v) { autorVolver = desde || document.activeElement; const sec = autor.closest("section") || autor; if (desde && desde.closest("#inicio")) $("inicio").querySelector(".por-pie").after(autor); else if (pie) pie.querySelector(".firma").after(autor); autor.querySelector("h2").setAttribute("tabindex", "-1"); autor.querySelector("h2").focus(); autor.scrollIntoView({ block: "nearest" }); }
    else if (autorVolver && document.contains(autorVolver)) { autorVolver.focus(); autorVolver = null; }
  };
  document.addEventListener("click", e => { const b = e.target.closest(".firma-btn"); if (b) abrirAutor(autor.hidden, b); });
  $("autorCerrar").addEventListener("click", () => abrirAutor(false));

  /* ---------- portada: entrada independiente en la dirección principal ---------- */
  const por = document.createElement("section");
  por.id = "inicio"; por.className = "portada"; por.setAttribute("aria-label", "Portada");
  const ic = {
    datos: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path d="M6 6v36h36" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M13 36V26M20 36V20M27 36V24M34 36V14" stroke="#EEAE24" stroke-width="4" stroke-linecap="round"/><path d="M12 22l8-7 7 5 11-11" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M33 9h5v5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
    sim: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path d="M6 6v36h36" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M10 32c6-14 12-14 18-6s9 6 12-4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M10 36c8-6 14-2 20 2s8 0 10-4" fill="none" stroke="#EEAE24" stroke-width="2.4" stroke-dasharray="3 3"/><circle cx="28" cy="26" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    arch: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path d="M5 14h14l4 5h20v21H5z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M5 24h38" stroke="currentColor" stroke-width="2"/><path d="M11 19h7" stroke="#EEAE24" stroke-width="3" stroke-linecap="round"/></svg>'
  };
  const acceso = (href, icon, t, d) => `<a class="por-acc" href="${href}"><span class="por-ic">${icon}</span><span><b>${t} <span aria-hidden="true">→</span></b><small>${d}</small></span></a>`;
  por.innerHTML = `<div class="por-hero"><div class="por-texto"><p class="por-ceja">Datos e investigación económica</p><h1 class="por-titulo">Economía<br>Argentina</h1>
      <p class="por-lead"><b id="porSeries">Más de 12.400 series económicas de fuentes oficiales</b>, actualizadas diariamente.</p>
      <p class="por-lead por-lead2">Explorá datos, realizá análisis econométricos, investigá con microdatos de la EPH, simulá políticas económicas y valuá empresas. Generá informes profesionales con fuentes, métodos y resultados verificables.</p>
      <p class="por-libre">Acceso libre y gratuito</p>
      <p class="por-cta"><a class="btn por-prim" href="#observatorio">Ver Panorama <span aria-hidden="true">→</span></a><a class="por-sec" href="#observatorio/cat">Explorar datos</a></p></div>
      <div class="por-arte"><img src="img/portada.jpg" srcset="img/portada_780.jpg 780w, img/portada.jpg 1420w" sizes="(max-width: 900px) 100vw, 60vw" width="1420" height="960" alt="Grabado de Buenos Aires con el Congreso, el Obelisco, Puerto Madero, el Puente de la Mujer, el puerto, campos de trigo y el sol de la bandera"></div></div>
    <nav class="por-accesos" aria-label="Accesos principales">${acceso("#econometria", ic.datos, "Analizar datos", "Series de tiempo y microdatos de la EPH")}${acceso("#modelos", ic.sim, "Simular escenarios", "Políticas y modelos económicos")}${acceso("#proyectos", ic.arch, "Mis trabajos", "Análisis guardados e informes")}</nav>
    <div class="por-pie">${firma()}</div>`;
  main.insertBefore(por, cab.nextSibling);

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
})();
