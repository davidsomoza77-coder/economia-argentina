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

  /* ---------- 4. Datos: cinco pestañas propias (Explorador, Comparaciones frecuentes, Crear variables, Frecuencias, Empalmes) ----------
     Siguen en #observatorio/cat; cada pestaña tiene su dirección (#observatorio/cat/frecuencias…) y su entrada en el historial. */
  const sec = $("observatorio"), cat = $("obsCat");
  if (sec && cat && obsSub) {
    const xpw = cat.querySelector(":scope > .xpw"), freq = $("freqPanel"), vars = $("varPanel");
    const panel = (p, ...els) => { const d = document.createElement("div"); d.className = "datos-panel"; d.dataset.p = p; els.filter(Boolean).forEach(e => d.append(e)); return d; };
    const lead = (t) => { const x = document.createElement("p"); x.className = "datos-lead"; x.textContent = t; return x; };
    const P = {
      explorador: panel("explorador", xpw),
      comparaciones: panel("comparaciones", lead("Pares y temas habituales medidos en un mismo mes: elegí la comparación, el mes y la medida. «Ver series en el explorador» las lleva al comparador con su transformación.")),
      variables: panel("variables", lead("Armá una variable nueva a partir de una serie, una fórmula o un grupo de la EPH. Queda guardada en «Mis variables» y se puede usar en el explorador y en Análisis.")),
      frecuencias: panel("frecuencias", lead("Compará series publicadas en distintas frecuencias: elegí la frecuencia de destino y la regla de cada serie; antes de aplicar se ven la cobertura y los faltantes.")),
      empalmes: panel("empalmes", lead("Series largas que unen tramos oficiales con distinta base o frecuencia. Cada una muestra sus tramos, las fechas de enlace, la fuente y el criterio del empalme."))
    };
    if (vars) P.variables.append(vars);
    if (freq) { P.frecuencias.append(freq); const sm = freq.querySelector(":scope > summary"); if (sm && sm.firstChild && sm.firstChild.nodeType === 3) sm.firstChild.textContent = "Comparar series de distintas frecuencias "; }
    if (vars) { const sv = vars.querySelector(":scope > summary"); if (sv && sv.firstChild && sv.firstChild.nodeType === 3) sv.firstChild.textContent = "Crear variables y ver «Mis variables» "; }
    const emp = document.createElement("div"); emp.id = "datosEmpalmes"; emp.className = "card emp-card"; P.empalmes.append(emp);
    const moverCorte = () => { const c = $("obsCorte"); if (c && c.parentElement !== P.comparaciones) P.comparaciones.append(c); return !!c; };
    if (!moverCorte()) new MutationObserver((_, o) => { if (moverCorte()) o.disconnect(); }).observe(cat, { childList: true, subtree: true });
    cat.prepend(...Object.values(P));
    cat.classList.add("datos-tabs");
    // los desplegables pasan a ser el contenido de su pestaña: quedan abiertos y su título funciona como encabezado
    const fijos = () => [$("obsCorte"), freq, vars].filter(Boolean);
    const fijar = d => { if (!d.open) d.open = true; };
    document.addEventListener("click", e => { const s = e.target.closest("summary"); if (s && fijos().includes(s.parentElement) && cat.classList.contains("datos-tabs")) e.preventDefault(); }, true);
    fijos().forEach(fijar);
    window.addEventListener("load", () => fijos().forEach(d => { fijar(d); d.addEventListener("toggle", () => fijar(d)); }));

    // la barra de pestañas, con el mismo comportamiento que las de los demás módulos (en celular, «Ver pestañas»)
    const tabs = document.createElement("div"); tabs.className = "sub"; tabs.id = "datosSub";
    DATOS_TABS.forEach(([v, t]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.v = v || "explorador"; b.textContent = t; b.setAttribute("aria-pressed", "false"); tabs.append(b); });
    sec.insertBefore(tabs, obsSub.nextSibling);
    if (A.uxMontarPestanas) A.uxMontarPestanas(tabs, sec);
    const toggleDatos = tabs.previousElementSibling && tabs.previousElementSibling.matches(".pest-toggle") ? tabs.previousElementSibling : null;
    if (toggleDatos) toggleDatos.classList.add("datos-toggle");

    let actual = "explorador";
    const desdeHash = () => { const m = location.hash.match(/^#observatorio\/cat(?:\/([a-z]+))?/); return m ? (P[m[1]] ? m[1] : "explorador") : null; };
    function mostrar(p, empujar) {
      if (!P[p]) p = "explorador";
      actual = p;
      Object.entries(P).forEach(([k, d]) => { d.hidden = k !== p; });
      tabs.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === p)));
      if (p === "empalmes") pintarEmpalmes();
      if (p !== "explorador") fijos().forEach(fijar);
      const h = "#observatorio/cat" + (p === "explorador" ? "" : "/" + p);
      if (empujar && location.hash !== h) location.hash = h;
    }
    A.datosPestana = p => mostrar(p, true);
    tabs.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) mostrar(b.dataset.v, true); });
    const sincronizar = () => { const p = desdeHash(); if (p) mostrar(p, false); };
    window.addEventListener("hashchange", () => setTimeout(sincronizar, 0));
    setTimeout(sincronizar, 0);   // después de definir el resto del bloque (Empalmes)
    // una acción de otra pestaña que carga series en el comparador lleva al Explorador para ver el resultado
    let ultimoClic = 0;
    cat.addEventListener("click", e => { if (!e.target.closest('.datos-panel[data-p="explorador"]')) ultimoClic = Date.now(); }, true);
    const xpSel = $("xpSel"), nativo = $("masivoNativo");
    const alExplorador = () => { if (actual !== "explorador" && Date.now() - ultimoClic < 2500) mostrar("explorador", true); };
    if (xpSel) new MutationObserver(alExplorador).observe(xpSel, { childList: true, subtree: true });
    if (nativo) new MutationObserver(() => { if (!nativo.hidden) alExplorador(); }).observe(nativo, { attributes: true, attributeFilter: ["hidden"] });

    /* ---------- 4.1 Explorador: selector arriba, comparador y ficha 2 a 1, salida al pie ---------- */
    const aside = xpw && xpw.querySelector(":scope > aside.xpl"), xpm = xpw && xpw.querySelector(":scope > .xpm");
    if (aside && xpm) {
      aside.classList.add("xp-selector");
      const cab = document.createElement("div"); cab.className = "xp-selcab";
      cab.innerHTML = '<h3>Elegí las series</h3><button type="button" class="btn alt" id="xpLista" aria-expanded="true" aria-controls="xpTab">Ocultar la lista</button>';
      aside.prepend(cab);
      const fila = document.createElement("div"); fila.className = "xp-filtros";
      const buscar = $("xpQ") && $("xpQ").closest("label"), xpf = aside.querySelector(":scope > .xpf"), mas = $("masivoPanel");
      if (buscar) { buscar.classList.add("xp-buscar"); fila.append(buscar); }
      if (xpf) fila.append(xpf);
      cab.after(fila);
      if (mas) { const sm = mas.querySelector(":scope > summary"); if (sm) sm.textContent = "Más filtros: calidad, cobertura y vigencia"; fila.after(mas); }
      const listaBtn = $("xpLista"), lista = aside.querySelector(".xplist"), pag = $("xpPag");
      let listaAbierta = null;   // null: automática (abierta sin series elegidas o con una búsqueda escrita)
      const pintarLista = () => {
        // v51: la lista se abre desde el buscador (al escribir) o con «Ver el catálogo»; cerrada, la vista abre directo en el comparador
        const ver = listaAbierta != null ? listaAbierta : !!($("xpQ") && $("xpQ").value.trim());
        if (lista) lista.hidden = !ver; if (pag) pag.hidden = !ver;
        listaBtn.textContent = ver ? "Ocultar la lista" : "Ver el catálogo de series"; listaBtn.setAttribute("aria-expanded", String(ver));
      };
      listaBtn.addEventListener("click", () => { listaAbierta = !(lista && !lista.hidden); pintarLista(); });
      if ($("xpQ")) $("xpQ").addEventListener("input", () => { listaAbierta = null; pintarLista(); });

      // tarjeta del comparador: título según la selección, «Agregar serie» y «Guardar comparación» arriba
      const card = [...xpm.children].find(c => c.matches(".card") && c.querySelector("#xpSel"));
      const ficha = $("xpFicha");
      xpm.classList.add("xp-trabajo");
      if (card) {
        card.classList.add("xp-comparador");
        const barraT = card.querySelector(".prevbar"), h3 = barraT && barraT.querySelector("h3"), acc = barraT && barraT.querySelector(".xpacc");
        if (h3) h3.id = "xpTitulo";
        const agregar = document.createElement("button"); agregar.type = "button"; agregar.className = "btn alt"; agregar.id = "xpAgregar"; agregar.textContent = "+ Agregar serie";
        agregar.addEventListener("click", () => { listaAbierta = true; pintarLista(); aside.scrollIntoView({ block: "start", behavior: "smooth" }); setTimeout(() => $("xpQ") && $("xpQ").focus({ preventScroll: true }), 250); });
        const g = $("xpGuardar"); if (g) g.textContent = "Guardar comparación";
        const arriba = document.createElement("span"); arriba.className = "xpacc xp-arriba"; arriba.append(agregar); if (g) arriba.append(g);
        if (acc) acc.after(arriba); else if (barraT) barraT.append(arriba);
        const salida = document.createElement("div"); salida.className = "xp-salida";
        salida.innerHTML = '<p class="xp-vacio" id="xpVacio">Agregá una serie para continuar.</p><span class="xp-desc"><span class="small mute">Descargar</span></span><span class="xp-fin"></span>';
        const desc = salida.querySelector(".xp-desc"), fin = salida.querySelector(".xp-fin");
        ["xpCsv", "xpXls", "xpPng"].forEach(id => $(id) && desc.append($(id)));
        const inf = $("xpInf"), eco = $("xpEco");
        if (inf) { inf.classList.add("xp-link"); fin.append(inf); }
        if (eco) { eco.textContent = "Abrir en Análisis"; eco.classList.remove("alt"); eco.classList.add("xp-prim"); fin.append(eco); }
        card.append(salida);
        if (acc && !acc.children.length) acc.remove();
        const titular = () => {
          const ks = elegidas();
          if (h3) h3.textContent = ks.length === 1 ? ((S()[ks[0]] || {}).n || "Serie elegida") : "Comparador de series";
          salida.classList.toggle("sin-series", !ks.length); card.classList.toggle("sin-series", !ks.length);
          // la ficha muestra la serie activa: si la que estaba a la vista ya no está en el comparador, pasa a la primera elegida
          if (ks.length && A.xpVerFicha && A.xpFichaActual && !ks.includes(A.xpFichaActual())) A.xpVerFicha(ks[0]);
          pintarLista();
        };
        if (xpSel) new MutationObserver(titular).observe(xpSel, { childList: true, subtree: true, characterData: true });
        titular(); window.addEventListener("load", titular);
      }
      if (ficha) ficha.classList.add("xp-ficha");
      pintarLista();
    }

    /* ---------- 4.2 Empalmes: catálogo de series largas con sus tramos, fechas de enlace, fuente y criterio ---------- */
    const FREC = { "R/P1D": "Diaria", "R/P1W": "Semanal", "R/P1M": "Mensual", "R/P3M": "Trimestral", "R/P6M": "Semestral", "R/P1Y": "Anual" };
    const fecha = (d, fr) => { if (!/^\d{4}-\d{2}/.test(d || "")) return d || ""; const y = d.slice(0, 4), m = +d.slice(5, 7);
      if (fr === "R/P1Y") return y; if (fr === "R/P3M") return Math.ceil(m / 3) + "T" + y; if (fr === "R/P6M") return (m <= 6 ? "1S" : "2S") + y;
      return ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][m - 1] + " " + y; };
    const nfmt = (x, d) => x == null || !isFinite(x) ? "—" : Number(x).toLocaleString("es-AR", { maximumFractionDigits: d == null ? 4 : d });
    const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    let EMP = null, empSel = null, empPag = 0, empMontado = false;
    function pintarEmpalmes() {
      if (!empMontado) {
        empMontado = true;
        emp.innerHTML = `<div class="emp-filtros"><label class="emp-q">Buscar<input type="search" id="empQ" placeholder="Nombre, fuente o tema (IPC, salarios, exportaciones…)"></label>
          <label>Frecuencia<select id="empF"><option value="">Todas</option><option value="R/P1M">Mensual</option><option value="R/P3M">Trimestral</option><option value="R/P6M">Semestral</option><option value="R/P1Y">Anual</option></select></label>
          <label>Uso<select id="empO"><option value="">Todas</option><option value="amplia">Amplían una serie de la plataforma</option><option value="larga">Series largas del catálogo ampliado</option></select></label></div>
          <p class="small mute" id="empN" role="status">Cargando el catálogo de series empalmadas…</p>
          <div class="emp-cuerpo"><div class="emp-lista"><ul id="empLista"></ul><div class="xppag" id="empPag"></div></div><div class="emp-detalle" id="empDetalle"><p class="note">Elegí una serie de la lista para ver sus tramos y el criterio del empalme.</p></div></div>`;
        ["empQ", "empF", "empO"].forEach(id => $(id).addEventListener(id === "empQ" ? "input" : "change", () => { empPag = 0; listarEmp(); }));
        $("empLista").addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if (b) detalleEmp(b.dataset.id); });
        $("empPag").addEventListener("click", e => { const b = e.target.closest("button[data-pg]"); if (b) { empPag = +b.dataset.pg; listarEmp(); } });
        const api = A.masivo && A.masivo.api && A.masivo.api.empalmes;
        (api ? api() : Promise.resolve(null)).then(e => {
          EMP = e;
          if (!e) { $("empN").textContent = "El catálogo de series empalmadas se publica junto con el sitio y no está disponible en esta copia."; return; }
          listarEmp();
        });
      }
    }
    function filtradas() {
      if (!EMP) return [];
      const q = norm($("empQ").value).split(/\s+/).filter(Boolean), f = $("empF").value, o = $("empO").value;
      return EMP.lista.filter(m => (!f || m.frecuencia === f) && (!o || (o === "amplia" ? !!(m.clave_original && S()[m.clave_original]) : !(m.clave_original && S()[m.clave_original])))
        && q.every(w => norm(m.titulo + " " + (m.fuente || "") + " " + (m.descripcion || "") + " " + (m.clave_original || "")).includes(w)))
        .sort((a, b) => (b.clave_original && S()[b.clave_original] ? 1 : 0) - (a.clave_original && S()[a.clave_original] ? 1 : 0) || a.titulo.localeCompare(b.titulo, "es"));
    }
    const PAG = 25;
    function listarEmp() {
      const L = filtradas(), n = L.length, pags = Math.max(1, Math.ceil(n / PAG)); if (empPag >= pags) empPag = pags - 1;
      $("empN").textContent = n ? `${nfmt(n, 0)} series empalmadas${n !== EMP.lista.length ? " de " + nfmt(EMP.lista.length, 0) : ""}. Primero las que amplían la historia de una serie de la plataforma.` : "No hay series empalmadas con esos filtros. Probá con otro nombre o quitá un filtro.";
      $("empLista").innerHTML = L.slice(empPag * PAG, (empPag + 1) * PAG).map(m => {
        const amp = m.clave_original && S()[m.clave_original];
        return `<li><button type="button" data-id="${esc(m.id)}" aria-pressed="${m.id === empSel}"><b>${esc(m.titulo.replace(/ · serie larga empalmada$/, ""))}</b><small>${esc(FREC[m.frecuencia] || m.frecuencia)} · ${esc(fecha(m.inicio, m.frecuencia))} a ${esc(fecha(m.fin, m.frecuencia))} · ${(m.tramos || []).length} tramos${amp ? " · amplía «" + esc(S()[m.clave_original].n) + "»" : ""}</small><small class="mute">${esc(m.fuente || "")}</small></button></li>`;
      }).join("");
      $("empPag").innerHTML = pags > 1 ? `<button type="button" class="btn alt" data-pg="${Math.max(0, empPag - 1)}"${empPag ? "" : " disabled"}>‹ Anterior</button><span class="small mute">Página ${empPag + 1} de ${pags}</span><button type="button" class="btn alt" data-pg="${Math.min(pags - 1, empPag + 1)}"${empPag < pags - 1 ? "" : " disabled"}>Siguiente ›</button>` : "";
    }
    function detalleEmp(id) {
      const m = EMP && EMP.porId.get(id); if (!m) return;
      empSel = id; $("empLista").querySelectorAll("button[data-id]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.id === id)));
      const tr = (m.tramos || []).slice(), reciente = tr.find(t => /reciente/.test(t.papel || "")) || tr[0], amp = m.clave_original && S()[m.clave_original];
      const orig = reciente ? reciente.desde : m.inicio;
      const fila = t => { const c = t.controles; return `<tr><td>${esc(t.titulo || t.id)}<small class="mute">${esc(t.papel || "")}</small></td><td>${esc(t.base || "—")}</td><td>${esc(fecha(t.desde, m.frecuencia))}</td><td>${esc(fecha(t.hasta, m.frecuencia))}</td><td class="num">${nfmt(t.coeficiente, 4)}</td><td>${c ? esc(nfmt(c.solapamiento, 0) + " períodos en común; diferencia de variación " + nfmt(c.dif_variacion_pp, 2) + " p.p.") : "Tramo de referencia"}</td></tr>`; };
      const met = m.metodo || {};
      $("empDetalle").innerHTML = `<h3>${esc(m.titulo.replace(/ · serie larga empalmada$/, ""))}</h3>
        <p class="small">${esc(m.descripcion || "")}</p>
        <dl class="emp-datos"><div><dt>Fuente</dt><dd>${esc(m.fuente || "—")}</dd></div><div><dt>Unidad</dt><dd>${esc(m.unidad || "—")}</dd></div><div><dt>Frecuencia</dt><dd>${esc(FREC[m.frecuencia] || m.frecuencia)}</dd></div>
        <div><dt>Historia original</dt><dd>${esc(fecha(orig, m.frecuencia))} a ${esc(fecha(m.fin, m.frecuencia))}</dd></div><div><dt>Historia extendida</dt><dd>${esc(fecha(m.inicio, m.frecuencia))} a ${esc(fecha(m.fin, m.frecuencia))} · ${nfmt(m.n, 0)} datos</dd></div>
        ${amp ? `<div><dt>Serie de la plataforma</dt><dd>${esc(S()[m.clave_original].n)}</dd></div>` : ""}</dl>
        <div class="cv sm"><canvas id="empGrafico" aria-label="Serie empalmada: historia original y extendida"></canvas></div>
        <p class="small mute" id="empGrafNota"></p>
        <div class="scroll"><table class="stack emp-tramos"><thead><tr><th>Tramo</th><th>Base</th><th>Desde</th><th>Hasta</th><th>Coeficiente</th><th>Control del enlace</th></tr></thead><tbody>${tr.map(fila).join("")}</tbody></table></div>
        <details class="meto"><summary>Criterio del empalme</summary><p class="small">${esc(met.descripcion || "Encadenamiento de tramos oficiales.")}</p>${met.tolerancias ? `<p class="small mute">Tolerancias: cociente ${nfmt(met.tolerancias.cociente * 100, 1)}%, variación ${nfmt(met.tolerancias.variacion_pp, 1)} p.p.${met.tolerancias.tasa_puntos != null ? ", tasas " + nfmt(met.tolerancias.tasa_puntos, 1) + " puntos" : ""}. Método ${esc(met.version || "")}.</p>` : ""}${(m.descartes || []).length ? `<p class="small mute">${m.descartes.length} tramos descartados por no cumplir las tolerancias.</p>` : ""}<p class="small"><a href="#ayuda">Ver las guías de métodos</a></p></details>
        <p class="emp-acciones"><button type="button" class="btn xp-prim" id="empUsar">Usar esta versión</button><span class="small mute">${amp ? "Se agrega «" + esc(S()[m.clave_original].n) + "» al comparador con su historia empalmada." : "Se abre su ficha en el Explorador, desde donde se agrega al análisis."}</span></p>`;
      $("empUsar").addEventListener("click", () => {
        if (amp) { const h = $("xpHist"); if (h && !h.checked) { h.checked = true; h.dispatchEvent(new Event("change")); } mostrar("explorador", true); if (!elegidas().includes(m.clave_original) && A.xpAgregar) A.xpAgregar(m.clave_original); }
        else if (A.masivo && A.masivo.abrir) { mostrar("explorador", true); A.masivo.abrir(id); }
      });
      graficoEmp(m, orig);
    }
    function graficoEmp(m, orig) {
      const nota = $("empGrafNota"); if (!A.masivo || !A.masivo.api || !A.masivo.api.serie || !A.chart) return;
      nota.textContent = "Cargando la serie…";
      A.masivo.api.serie(m.id).then(z => {
        if (empSel !== m.id) return;
        const obs = (z.observaciones || []).filter(o => o && o[1] != null), L = obs.map(o => fecha(o[0], m.frecuencia));
        const ext = obs.map(o => o[0] < orig ? o[1] : null), ori = obs.map(o => o[0] >= orig ? o[1] : null);
        const i0 = ori.findIndex(v => v != null); if (i0 > 0) ext[i0] = ori[i0];   // la línea extendida llega hasta el primer dato original
        A.chart("empGrafico", { type: "line", data: { labels: L, datasets: [A.ds("Historia extendida (tramos anteriores encadenados)", ext, 1, { pointRadius: 0, borderDash: [5, 4] }), A.ds("Historia original (tramo más reciente)", ori, 0, { pointRadius: 0 })] }, options: { scales: { x: { ticks: { maxTicksLimit: 9 } } } } });
        nota.textContent = "La línea punteada es la historia agregada con los tramos anteriores; la continua, el tramo oficial más reciente.";
      }).catch(e => { if (empSel === m.id) nota.textContent = "No se pudo cargar la serie: " + e.message; });
    }
  }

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
