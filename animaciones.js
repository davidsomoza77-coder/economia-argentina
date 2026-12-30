// animaciones.js · v48: movimiento de la interfaz (listado de animaciones de la dirección del proyecto).
// La parte visual está en el CSS de «estilo-ux48» y solo actúa con la clase «ecoanim» en <html>, que se pone al cargar la página
// salvo con «reducir movimiento» o en las pruebas automáticas. Este archivo agrega lo que necesita código: la línea dorada que se
// desliza entre pestañas, el redibujo de la ilustración de cada cabecera, el cierre suave del menú desplegable, los contadores
// numéricos de las tarjetas y el aviso de carga. Ningún efecto cambia textos ni valores: los contadores dibujan la transición
// encima del número definitivo, que ya está escrito en la tarjeta.
(() => {
  const raiz = document.documentElement;
  const activo = () => raiz.classList.contains("ecoanim") && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  window.ECO_ANIM = { activo };

  // 05 · Pestañas superiores (200 ms): la línea dorada se desliza hasta la opción activa
  const indicadores = new Map();
  function ubicar(cont, sel) {
    let ind = indicadores.get(cont);
    const act = cont.querySelector(sel);
    const visible = act && act.offsetParent && act.offsetWidth > 0 && (cont.id !== "nav" || matchMedia("(min-width:1181px)").matches) && getComputedStyle(cont).flexDirection !== "column";
    if (!visible || !activo()) { if (ind) ind.hidden = true; cont.classList.remove("con-ind"); return; }
    if (!ind) {
      ind = document.createElement("span"); ind.className = "ind-pest"; ind.setAttribute("aria-hidden", "true");
      // las subpestañas quedan como referencia de su línea (así no se corre mientras entra el módulo); la barra superior no se toca
      if (cont.id !== "nav" && getComputedStyle(cont).position === "static") cont.style.position = "relative";
      cont.append(ind); indicadores.set(cont, ind);
    }
    const primera = ind.hidden || !ind.dataset.ok;
    ind.hidden = false; cont.classList.add("con-ind");
    // la posición se mide contra el contenedor de referencia de la línea, sin cambiar el posicionamiento de la barra
    const op = ind.offsetParent || document.body, ro = op.getBoundingClientRect(), ra = act.getBoundingClientRect();
    if (primera) ind.style.transition = "none";
    ind.dataset.ok = "1"; ind.style.width = ra.width + "px";
    ind.style.transform = `translate(${ra.left - ro.left - op.clientLeft + op.scrollLeft}px, ${ra.bottom - ro.top - op.clientTop + op.scrollTop - 3}px)`;
    if (primera) { void ind.offsetWidth; ind.style.transition = ""; }
  }
  const ubicarTodo = () => {
    const nav = document.getElementById("nav"); if (nav && nav.classList.contains("navsup")) ubicar(nav, ":scope > a[aria-current=page]");
    document.querySelectorAll("main section.on .sub").forEach(s => ubicar(s, ":scope > button[aria-pressed=true]"));
  };
  let pend = 0; const luego = () => { cancelAnimationFrame(pend); pend = requestAnimationFrame(ubicarTodo); };
  window.addEventListener("hashchange", () => { setTimeout(luego, 0); setTimeout(luego, 280); });
  document.addEventListener("animationend", e => { if (e.animationName === "ecoModulo") luego(); });
  window.addEventListener("resize", luego);
  window.addEventListener("load", luego);
  document.addEventListener("click", e => { if (e.target.closest(".sub button, #nav a")) setTimeout(luego, 0); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(luego);
  new MutationObserver(luego).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed"] });

  // 02 · Cabeceras (450 ms): la ilustración del módulo se revela de nuevo cada vez que cambia
  const revelar = el => { if (!activo()) return; el.classList.remove("revela"); void el.offsetWidth; el.classList.add("revela"); };
  const ilus = new MutationObserver(ms => ms.forEach(m => { const el = m.target; const bg = el.style.backgroundImage; if (bg && bg !== el.dataset.bg) { el.dataset.bg = bg; revelar(el); } }));
  const vigilarIlus = () => document.querySelectorAll(".mh-ilus").forEach(el => { if (!el.dataset.vig) { el.dataset.vig = "1"; ilus.observe(el, { attributes: true, attributeFilter: ["style"] }); if (el.style.backgroundImage) { el.dataset.bg = el.style.backgroundImage; revelar(el); } } });
  vigilarIlus(); window.addEventListener("load", vigilarIlus);

  // 06 · Menús desplegables (180 ms): el menú de cada módulo se cierra con un fundido antes de ocultarse
  const menu = () => document.getElementById("navMenu");
  const vigilarMenu = () => {
    const m = menu(); if (!m || m.dataset.vig) return; m.dataset.vig = "1";
    let cerrando = false;
    const obs = new MutationObserver(() => {
      if (cerrando || !activo()) return;
      if (m.hidden && m.dataset.abierto === "1") {   // se acaba de ocultar: se muestra un instante más con la animación de cierre
        cerrando = true; m.hidden = false; m.classList.add("cerrando"); cerrando = false;
        clearTimeout(m._t); m._t = setTimeout(() => { cerrando = true; m.classList.remove("cerrando"); m.hidden = true; m.dataset.abierto = ""; cerrando = false; }, 170);
      } else if (!m.hidden && !m.classList.contains("cerrando")) m.dataset.abierto = "1";
      else if (!m.hidden && m.classList.contains("cerrando") && m.dataset.reabre) { clearTimeout(m._t); m.classList.remove("cerrando"); m.dataset.reabre = ""; }
    });
    obs.observe(m, { attributes: true, attributeFilter: ["hidden"], childList: true });
    // si se vuelve a abrir mientras se cierra (otro módulo), se cancela el cierre
    m.addEventListener("mouseenter", () => { if (m.classList.contains("cerrando")) { clearTimeout(m._t); m.classList.remove("cerrando"); m.dataset.abierto = "1"; } });
    new MutationObserver(() => { if (m.classList.contains("cerrando")) { clearTimeout(m._t); m.classList.remove("cerrando"); m.dataset.abierto = "1"; } }).observe(m, { childList: true });
  };
  vigilarMenu(); window.addEventListener("load", vigilarMenu);

  // 11 · Contadores numéricos (350 ms): la cifra de una tarjeta pasa del valor anterior al nuevo.
  // El número definitivo se escribe en la tarjeta en el acto; la transición se dibuja encima (atributo data-cuenta).
  const previos = new Map();
  const leer = t => { const m = /^([^\d\u2212-]*)([\u2212-]?)([\d.]+(?:,\d+)?)(.*)$/.exec(t.trim()); if (!m) return null;
    const n = parseFloat(m[3].replace(/\./g, "").replace(",", ".")); if (!isFinite(n)) return null;
    const dec = (m[3].split(",")[1] || "").length; return { pre: m[1], sig: m[2] ? -1 : 1, n: (m[2] ? -1 : 1) * n, dec, suf: m[4], miles: /\.\d{3}/.test(m[3]) }; };
  const escribir = (q, v) => { const a = Math.abs(v), t = a.toLocaleString("es-AR", { minimumFractionDigits: q.dec, maximumFractionDigits: q.dec, useGrouping: q.miles || a >= 10000 }); return q.pre + (v < 0 ? (q.sig < 0 ? "\u2212" : "-") : "") + t + q.suf; };
  const clave = v => { const t = v.closest(".tile"), s = v.closest("section"); return (s ? s.id : "") + "|" + (t && t.querySelector(".l") ? t.querySelector(".l").textContent.trim() : ""); };
  function contar(v) {
    if (!v.isConnected) return;
    const k = clave(v), txt = v.textContent.trim(), prev = previos.get(k); previos.set(k, txt);
    if (!activo() || !prev || prev === txt || !v.offsetParent) return;
    const a = leer(prev), b = leer(txt); if (!a || !b || a.pre !== b.pre || a.suf !== b.suf) return;
    const t0 = performance.now(), dur = 350;
    v.classList.add("cuenta");
    const paso = now => {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      if (t < 1 && v.isConnected) { v.dataset.cuenta = escribir(b, a.n + (b.n - a.n) * e); requestAnimationFrame(paso); }
      else { v.classList.remove("cuenta"); delete v.dataset.cuenta; }
    };
    v.dataset.cuenta = prev; requestAnimationFrame(paso);
  }
  // 17 · Carga de datos (1.200 ms por ciclo): los avisos «Cargando…» llevan un brillo suave hasta que termina la carga
  const RE_CARGA = /^\s*Cargando/;
  const marcarCarga = el => { if (!el || el.nodeType !== 1 || el.children.length > 2) return; const si = RE_CARGA.test(el.textContent) && el.textContent.length < 160; el.classList.toggle("cargando-datos", si && activo()); };
  // v59: «texto de menos de 400 caracteres» sin armar el texto entero de un bloque grande (al cargar se agregan secciones completas)
  const corto = n => { const tw = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let l = 0; while (tw.nextNode()) if ((l += tw.currentNode.data.length) >= 400) return false; return true; };
  const revisar = n => {
    if (n.nodeType === 3) n = n.parentElement; if (!n || n.nodeType !== 1) return;
    if (n.matches(".tile .v")) contar(n); else n.querySelectorAll && n.querySelectorAll(".tile .v").forEach(contar);
    if (n.closest && n.closest(".tile .v")) contar(n.closest(".tile .v"));
    marcarCarga(n); if (n.querySelectorAll && corto(n)) n.querySelectorAll("p, span, div, small, td").forEach(marcarCarga);
  };
  new MutationObserver(ms => { const vistos = new Set(); ms.forEach(m => { if (m.type === "characterData") vistos.add(m.target); else { m.addedNodes.forEach(x => vistos.add(x)); if (m.target.classList && m.target.classList.contains("cargando-datos")) vistos.add(m.target); } }); vistos.forEach(revisar); })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  const sembrar = () => document.querySelectorAll(".tile .v").forEach(v => { const k = clave(v); if (!previos.has(k)) previos.set(k, v.textContent.trim()); });
  window.addEventListener("load", sembrar); setTimeout(sembrar, 0);
})();
