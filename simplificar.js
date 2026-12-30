// simplificar.js · v51: una estructura más simple en toda la plataforma, sin quitar ninguna herramienta.
// El esquema es el mismo en cada vista:
//   1. El encabezado de siempre, con las pestañas y, a su derecha, «Guardar análisis» y «Ayuda».
//   2. Una sola barra de control: los controles que definen la vista quedan a la vista y el resto pasa a «Más opciones»,
//      que dice cuántas hay y cuántas cambiaste, para que nada quede escondido sin aviso. En Simulación, los supuestos
//      van en una columna a la izquierda y el resultado a la derecha.
//   3. El resultado a la vista.
//   4. Una franja al pie con las acciones secundarias (registrar, descargar, guardar la configuración) y la ficha del modelo.
// Además: el Panorama abre con un titular armado con reglas sobre los datos y una lista de indicadores clave; en Datos, la lista
// de series se abre desde el buscador; en Empresas, el resultado del presupuesto abre con sus cifras clave.
// Los controles no se reemplazan ni se reescriben: solo se reubican o se pliegan, así el código que los usa sigue igual.
(() => {
  const $ = id => document.getElementById(id);
  const ESC = window.matchMedia("(min-width:1100px)");
  const nf = (v, d = 1) => Number(v).toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ---------- herramientas de Análisis con su propio criterio de esencial y avanzado ---------- */
  const HERR = {
    ecoTs: {
      avanzadas: ["tsYt", "tsFq", "tsFqInfo", "tsXt", "tsL", "tsYlag", "tsSe", "tsBgLabel", "tsBgRange", "tsHist", "tsFrom"],
      rebase: ["tsPreset"]
    },
    ecoDid: {
      variantes: [{ ancla: "dcPre", titulo: "Cortes transversales repetidos de la EPH", breve: "Contraste entre dos cortes independientes de la encuesta, por grupos regionales, sexo y edad." }]
    },
    // v53: cointegración (lo esencial: el caso y las variables) y DiD escalonado (la variante con datos propios, plegada)
    ciFlujo: { avanzadas: ["cfDet", "cfCrit", "cfRez", "cfDesde"], sinUx45: true },
    ecoStg: {
      variantes: [{ ancla: "deAcc", titulo: "DiD escalonado con datos propios", breve: "Un panel propio balanceado: estudio de eventos y efecto promedio por cohorte y período." }]
    },
    ecoPan: {
      variantes: [
        { ancla: "puMetodo", titulo: "Efectos fijos y aleatorios", breve: "Panel de aglomerados de la EPH o una tabla propia, con la prueba de Hausman." },
        { ancla: "duDatos", titulo: "Diferencias en diferencias en un panel 2 × 2", breve: "Con una tabla propia de unidades y períodos, tratados y controles." }
      ]
    }
  };
  const valor = el => el.type === "checkbox" || el.type === "radio" ? String(el.checked) : String(el.value);
  const hijoDe = (ctl, el) => el && [...ctl.children].find(c => c === el || c.contains(el));
  // controles de una caja: sin los números editables de los deslizadores (duplican el deslizador) ni los buscadores de series
  const campos = root => [...root.querySelectorAll("input, select, textarea")].filter(e => e.type !== "hidden" && !e.classList.contains("rng-num") && e.type !== "search" && !/buscar/i.test(e.placeholder || ""));

  // contador de opciones cambiadas respecto de cómo se abrió la vista (o de la última especificación armada elegida)
  function contador(ctrls, pintar) {
    let base = new Map();
    const fijar = () => { base = new Map(ctrls().map(e => [e, valor(e)])); pintar(); };
    const cambiadas = () => ctrls().filter(e => base.has(e) && base.get(e) !== valor(e)).length;
    setTimeout(fijar, 400);
    return { fijar, cambiadas };
  }
  const plural = (n, s, p) => n + " " + (n === 1 ? s : p);

  function avanzadas(g, cfg) {
    const ctl = g.querySelector(":scope > .ctl"); if (!ctl || ctl.querySelector(":scope > .ctl-avz")) return;
    // la nota del historial empalmado (un párrafo con enlace al final de los controles) también es una opción avanzada
    const hist = [...ctl.querySelectorAll(":scope > p.small")].find(p => p.querySelector("a, button")); if (hist && !hist.id) hist.id = "tsHist";
    const items = cfg.avanzadas.map(id => hijoDe(ctl, $(id))).filter((x, i, a) => x && a.indexOf(x) === i);
    if (!items.length) return;
    const mas = ctl.querySelector(":scope > .ctl-mas"); if (mas) mas.remove(); ctl.classList.remove("mas-abiertos"); ctl.classList.add("con-fijas");
    ctl.dataset.ux51 = "1";
    const caja = document.createElement("div"); caja.className = "ctl-avz"; caja.id = g.id + "Avz"; caja.hidden = true;
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "ctl-avz-btn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", caja.id);
    items[0].before(btn); btn.after(caja); items.forEach(x => caja.append(x));
    [...ctl.children].forEach(c => { if (c.matches("label, .two, div") && c !== caja) c.classList.add("ctl-fija"); });
    const ctrls = () => campos(caja);
    const pintar = () => {
      const n = ctrls().filter(e => !e.closest("[hidden]:not(.ctl-avz)")).length, c = k.cambiadas(), ab = !caja.hidden;
      btn.innerHTML = `<span>${ab ? "Ocultar opciones avanzadas" : "Opciones avanzadas"}</span><small>${n} opciones${c ? ` · ${plural(c, "cambiada", "cambiadas")}` : ""}</small>`;
      btn.classList.toggle("con-cambios", c > 0);
    };
    const k = contador(ctrls, pintar);
    btn.addEventListener("click", () => { caja.hidden = !caja.hidden; btn.setAttribute("aria-expanded", String(!caja.hidden)); pintar(); });
    caja.addEventListener("input", pintar); caja.addEventListener("change", pintar);
    (cfg.rebase || []).forEach(id => { const r = $(id); if (r) r.addEventListener("change", () => setTimeout(k.fijar, 250)); });
    g.addEventListener("click", e => { if (e.target.closest(".ecoModo")) setTimeout(k.fijar, 250); });
    pintar();
  }

  function variantes(g, cfg) {
    let box = g.querySelector(":scope > .variantes");
    for (const v of cfg.variantes) {
      const a = $(v.ancla), card = a && a.closest(".card"); if (!card || card.closest(".variante")) continue;
      if (!box) { box = document.createElement("div"); box.className = "variantes"; box.innerHTML = '<h3 class="variantes-tit">Variantes del método</h3>'; g.append(box); }
      const d = document.createElement("details"); d.className = "variante";
      d.innerHTML = `<summary><b></b><span></span></summary>`; d.querySelector("b").textContent = v.titulo; d.querySelector("span").textContent = v.breve;
      box.append(d); d.append(card);
    }
  }

  /* ---------- 2. barra de control: lo esencial a la vista, el resto en «Más opciones» ---------- */
  const esControl = c => c.matches("label, fieldset, .two, div, details") && !!c.querySelector("input:not([type=hidden]), select, textarea");
  const esAccion = c => c.matches(".ctl-acciones, button") || !!c.querySelector("button.btn:not(.alt):not(.rng-reset), .calib button");
  // donde los primeros controles no son los que definen la vista, se indican a mano
  const FIJAS = { ecoCsv: ["cvF", "cvY", "cvX", "cvM"] };
  // y donde hace falta uno más: el punto de partida del Simulador de políticas (el escenario de referencia del REM)
  const SUMAR = { "mod-sim": ["siBase", "siBaseNote"] };
  function plegar(ctl) {
    if (ctl.dataset.ux51 || !ctl.dataset.ux45 || ctl.querySelector(":scope > .ctl-avz")) return;
    const g = ctl.parentElement; if (!g) return;
    ctl.dataset.ux51 = "1";
    const enModelos = !!ctl.closest("#modelos"), LIM = g.classList.contains("dos-col") ? 5 : 4;
    const vieja = ctl.querySelector(":scope > .ctl-mas");
    const hijos = [...ctl.children].filter(c => c !== vieja && !c.matches("script, style"));
    let fijas;
    if (FIJAS[g.id]) fijas = FIJAS[g.id].map(id => hijoDe(ctl, $(id))).filter((x, i, a) => x && a.indexOf(x) === i).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
    else if (ctl.classList.contains("con-fijas")) fijas = hijos.filter(c => c.classList.contains("ctl-fija"));
    else fijas = hijos.filter(esControl).slice(0, LIM);
    const clave = g.id || (ctl.closest("[id^=mod-]") || {}).id;
    (SUMAR[clave] || []).forEach(id => { const x = hijoDe(ctl, $(id)); if (x && !fijas.includes(x)) fijas.push(x); });
    const plegables = hijos.filter(c => esControl(c) && !fijas.includes(c) && !esAccion(c));
    if (plegables.length < 2) return;          // plegar uno solo no simplifica: queda como estaba
    if (vieja) vieja.remove();
    hijos.forEach(c => { if (fijas.includes(c) || esAccion(c)) c.classList.add("ctl-fija"); });
    ctl.classList.remove("mas-abiertos"); ctl.classList.add("con-fijas", "plegar");
    const rot = enModelos ? "supuestos" : "opciones";
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "ctl-mas ctl-mas51"; btn.setAttribute("aria-expanded", "false");
    const ocultos = () => hijos.filter(c => !c.classList.contains("ctl-fija") && !c.hidden);
    const ctrls = () => ocultos().flatMap(campos);
    const pintar = () => {
      const n = ocultos().filter(esControl).length, c = k.cambiadas(), ab = ctl.classList.contains("mas-abiertos");
      btn.innerHTML = `<span>${ab ? "Menos " + rot : "Más " + rot + " (" + n + ")"}</span>${c ? `<small>${plural(c, "cambiado", "cambiados").replace(/o(s?)$/, rot === "opciones" ? "a$1" : "o$1")}</small>` : ""}`;
      btn.classList.toggle("con-cambios", c > 0);
    };
    const k = contador(ctrls, pintar);
    btn.addEventListener("click", () => { const v = !ctl.classList.contains("mas-abiertos"); ctl.classList.toggle("mas-abiertos", v); btn.setAttribute("aria-expanded", String(v)); pintar(); });
    ctl.addEventListener("input", pintar); ctl.addEventListener("change", pintar);
    // «Argentina», «De manual» y los modos cambian varios valores a la vez: pasan a ser la nueva referencia
    ctl.addEventListener("click", e => { if (e.target.closest(".calib button, .ecoModo button")) setTimeout(k.fijar, 300); });
    const ult = fijas.filter(c => !esAccion(c)).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1).pop() || fijas[fijas.length - 1];
    if (ult) ult.after(btn); else ctl.prepend(btn);
    pintar();
  }

  /* ---------- 1. «Guardar análisis» y «Ayuda» en la fila de pestañas de la vista activa ---------- */
  const acc = { pj: null, ay: null, casa: null, ancla: null };
  function acciones() {
    acc.pj = acc.pj || $("pjOpen"); acc.ay = acc.ay || document.querySelector(".mh-ayuda");
    if (!acc.pj || !acc.ay) return;
    if (!acc.casa) { acc.casa = acc.pj.parentElement; acc.ancla = acc.ay.parentElement; }
    const sec = document.querySelector("main section.on"), tabs = sec && [...sec.children].find(c => c.matches(".pestanas") && !c.hidden && c.offsetParent);
    let box = document.querySelector(".pest-acc");
    if (!ESC.matches || !tabs) {
      if (acc.pj.parentElement !== acc.casa) { acc.casa.append(acc.pj); acc.ancla.append(acc.ay); }
      if (box) box.remove(); document.documentElement.classList.remove("acc-en-pestanas"); return;
    }
    if (!box) { box = document.createElement("div"); box.className = "pest-acc"; box.innerHTML = '<div class="pest-acc-in"></div>'; }
    if (box.nextElementSibling !== tabs) tabs.before(box);
    const inn = box.firstElementChild; if (acc.pj.parentElement !== inn) inn.append(acc.pj, acc.ay);
    document.documentElement.classList.add("acc-en-pestanas");
  }

  /* ---------- 4. franja al pie: acciones secundarias y ficha del modelo ---------- */
  function franja() {
    ["econometria", "microdatos", "modelos"].forEach(id => {
      const sec = $(id), tb = sec && sec.querySelector(":scope > .rev23-taskbar"); if (!tb) return;
      tb.classList.add("franja-pie");
      if (sec.lastElementChild !== tb) sec.append(tb);
    });
    // la presentación general de Análisis y de Empleo e ingresos (con sus guías) pasa a la franja, plegada
    [["econometria", "Sobre Análisis y sus guías"], ["microdatos", "Sobre Empleo e ingresos y las guías de la EPH"], ["modelos", "Sobre Simulación y sus modelos"]].forEach(([id, t]) => {
      const sec = $(id), tb = sec && sec.querySelector(":scope > .rev23-taskbar"), head = sec && sec.querySelector(":scope > .head");
      if (!tb || !head) return;
      const d = document.createElement("details"); d.className = "modulo-pie"; d.innerHTML = "<summary></summary>"; d.firstChild.textContent = t;
      tb.prepend(d); d.append(head);
    });
    const ficha = $("modFicha"), tb = $("modelos") && $("modelos").querySelector(":scope > .rev23-taskbar");
    if (ficha && tb && !ficha.closest(".ficha-pie")) {
      const d = document.createElement("details"); d.className = "ficha-pie"; d.id = "modFichaPie";
      d.innerHTML = "<summary>Ficha del modelo y referencia metodológica</summary>";
      tb.prepend(d); d.append(ficha);
      const cab = document.querySelector("#modelos .sim-cab");
      if (cab && !$("simPreg")) {
        const p = document.createElement("p"); p.id = "simPreg"; p.className = "sim-preg"; cab.querySelector("h2").after(p);
        // el sello de la ficha (datos observados, datos y supuestos o teórico) también queda a la vista, junto a la familia
        const sello = document.createElement("span"); sello.className = "sim-sello"; const fam = $("simFam"); if (fam) fam.before(sello);
        const pintar = () => { const q = [...ficha.querySelectorAll("p")].find(x => /^Pregunta:/.test(x.textContent.trim())); p.textContent = q ? q.textContent.trim().replace(/^Pregunta:\s*/, "") : ""; p.hidden = !p.textContent;
          const s = ficha.querySelector(".sello"); sello.className = "sim-sello " + (s ? s.className.replace(/\bsello\b/, "").trim() : ""); sello.textContent = s ? s.textContent : ""; sello.hidden = !s; };
        new MutationObserver(pintar).observe(ficha, { childList: true, subtree: true, characterData: true }); pintar();
      }
    }
  }

  /* ---------- 3. resultado con panel lateral: cifras clave junto al gráfico principal ---------- */
  function lienzo() {
    document.querySelectorAll("#microdatos .tiles, #finanzas .tiles, #observatorio .tiles").forEach(t => {
      if (t.dataset.ux51 || t.id === "coyTiles" || t.closest(".lienzo, .two, .card")) return;
      const c = t.nextElementSibling;
      if (!c || !c.matches(".card") || !c.querySelector(":scope canvas") || c.querySelectorAll("canvas").length > 1) return;
      const n = t.querySelectorAll(":scope > .tile").length; if (n < 2 || n > 4) return;
      t.dataset.ux51 = "1";
      const w = document.createElement("div"); w.className = "lienzo"; t.before(w); w.append(c, t);
    });
  }

  /* ---------- Panorama: titular, indicadores clave y accesos a las herramientas ---------- */
  const MES = { ene: "enero", feb: "febrero", mar: "marzo", abr: "abril", may: "mayo", jun: "junio", jul: "julio", ago: "agosto", sep: "septiembre", oct: "octubre", nov: "noviembre", dic: "diciembre" };
  const mesLargo = l => { const m = String(l || "").match(/^([a-z]{3})\w* (\d{4})$/i); return m ? MES[m[1].toLowerCase()] || l : l; };
  function portada() {
    const coy = $("obsCoy"), tiles = $("coyTiles"), d = window.APP && window.APP.coyTitular; if (!coy || !tiles) return;
    let box = $("coyPortada");
    if (!box) {
      box = document.createElement("div"); box.id = "coyPortada"; box.className = "coy-portada";
      box.innerHTML = `<div class="coy-tit"><p class="coy-ceja">Precios · <span id="coyTitMes"></span></p><h2 id="coyTitular"></h2><p class="coy-baj" id="coyBajada"></p><div class="coy-barras" id="coyBarras"></div>
        <p class="coy-fte"><span>Fuente: INDEC · IPC nacional</span><a href="#observatorio/cat" class="coy-lnk">Explorar la serie</a></p></div>
        <div class="coy-ind"><h3>Indicadores clave</h3><ul id="coyLista"></ul><button type="button" class="lnk coy-lnk" id="coyVerTodos" aria-controls="coyTodas">Ver todas las variables clave</button></div>`;
      const dol = $("coyDolar"); (dol || tiles).before(box);
      const herr = document.createElement("nav"); herr.className = "coy-herr"; herr.setAttribute("aria-label", "Herramientas");
      herr.innerHTML = '<b>Herramientas</b><a href="#observatorio/cat">Explorar series</a><a href="#econometria">Estimar un modelo</a><a href="#modelos/sim">Simular escenarios</a>';
      (dol || box).after(herr);
      // v52: debajo del titular siguen las ocho tarjetas con sus gráficos; el enlace abre la tabla de todas las variables clave
      $("coyVerTodos").addEventListener("click", () => { const d = $("coyTodas"); if (!d) return; d.open = true; d.scrollIntoView({ block: "start", behavior: "smooth" }); });
      new MutationObserver(lista).observe(tiles, { childList: true, subtree: true, characterData: true });
    }
    lista();
    if (!d || !isFinite(d.v)) return;
    const mes = mesLargo(d.lab), dif = isFinite(d.prev) ? d.v - d.prev : null;
    const verbo = dif == null ? "fue de" : Math.abs(dif) < 0.05 ? "se mantuvo en" : dif < 0 ? "bajó al" : "subió al";
    $("coyTitMes").textContent = d.lab;
    $("coyTitular").textContent = `La inflación mensual ${verbo} ${nf(d.v)}% en ${mes}`;
    $("coyBajada").textContent = (dif != null ? `En ${mesLargo(d.prevLab)} había sido de ${nf(d.prev)}%. ` : "") + (isFinite(d.ia) ? `La variación interanual de ${mes} fue de ${nf(d.ia)}%.` : "");
    const mx = Math.max(d.v, isFinite(d.prev) ? d.prev : 0) || 1, barra = (l, v, c) => `<div class="coy-barra ${c}"><span>${l}</span><i style="width:${Math.max(2, v / mx * 100).toFixed(1)}%"></i><b>${nf(v)}%</b></div>`;
    $("coyBarras").innerHTML = (isFinite(d.prev) ? barra(mesLargo(d.prevLab).replace(/^./, c => c.toUpperCase()), d.prev, "ant") : "") + barra(mes.replace(/^./, c => c.toUpperCase()), d.v, "act");
  }
  function lista() {
    const ul = $("coyLista"), tiles = $("coyTiles"); if (!ul || !tiles) return;
    ul.innerHTML = "";
    tiles.querySelectorAll(".tile").forEach(t => {
      const l = t.querySelector(".l"), v = t.querySelector(".v"); if (!l || !v) return;
      const txt = l.textContent.trim(), i = txt.lastIndexOf(", ");
      const li = document.createElement("li");
      // el nombre lleva a la serie, igual que «Ver serie» en la tarjeta
      const ir = t.querySelector(".pie [data-indicador]") || t.querySelector(".pie button.lnk, .pie a[href], .d a[href], a.lnk[href]");
      li.innerHTML = (ir ? '<button type="button" class="n coy-ir"></button>' : '<span class="n"></span>') + '<span class="p"></span><span class="v"></span>';
      li.querySelector(".n").textContent = i > 0 ? txt.slice(0, i) : txt;
      if (ir) { const n = li.querySelector(".n"); n.title = "Ver la serie"; n.addEventListener("click", () => ir.click()); }
      li.querySelector(".p").textContent = i > 0 ? txt.slice(i + 2) : "";
      li.querySelector(".v").innerHTML = v.innerHTML;
      ul.append(li);
    });
  }

  /* ---------- Datos: la lista de series se abre desde el buscador ---------- */
  function datos() {
    const aside = document.querySelector("#obsCat aside.xp-selector"), lista = aside && aside.querySelector(".xplist");
    if (!aside || !lista || aside.dataset.ux51) return; aside.dataset.ux51 = "1";
    const pintar = () => aside.classList.toggle("lista-cerrada", !!lista.hidden);
    new MutationObserver(pintar).observe(lista, { attributes: true, attributeFilter: ["hidden"] }); pintar();
  }

  /* ---------- Empresas: el resultado abre con sus cifras clave (escenario base) ---------- */
  function empresas() {
    const t = [...document.querySelectorAll("#emTrabajo table")].find(x => [...x.querySelectorAll("thead th")].some(th => th.textContent.trim() === "EBITDA total"));
    let box = $("emCifras");
    if (!t) { if (box) box.hidden = true; return; }
    if (!t.dataset.ux51) { t.dataset.ux51 = "1"; new MutationObserver(() => setTimeout(empresas, 0)).observe(t, { childList: true, subtree: true, characterData: true }); }
    const filas = [...t.querySelectorAll("tbody tr")], cab = [...t.querySelectorAll("thead th")].map(th => th.textContent.trim());
    const base = filas.find(r => /^Base/.test((r.cells[0] || {}).textContent || "")) || filas[0]; if (!base) return;
    const items = ["EBITDA total", "Margen EBITDA", "Caja mínima", "Caja final"].map(q => { const j = cab.indexOf(q); return j >= 0 && base.cells[j] ? [q, base.cells[j].textContent.trim()] : null; }).filter(Boolean);
    if (items.length < 2) return;
    const host = t.parentElement.matches("div:not(#emTrabajo)") ? t.parentElement : t;
    if (!box) { box = document.createElement("div"); box.id = "emCifras"; box.className = "em-cifras"; }
    if (box.nextElementSibling !== host) host.before(box);
    box.hidden = false;
    const html = `<p class="em-cifras-t">Escenario ${(base.cells[0].textContent || "").trim().toLowerCase()}, en millones de pesos</p><dl>` + items.map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join("") + "</dl>";
    if (box.innerHTML !== html) box.innerHTML = html;
  }

  /* ---------- Mis trabajos: la tabla primero; las estimaciones registradas, plegadas mientras no haya ninguna ---------- */
  function misTrabajos() {
    const rg = $("rgCard"); if (!rg) return;
    if (!rg.dataset.ux53mo) { rg.dataset.ux53mo = "1"; new MutationObserver(() => setTimeout(misTrabajos, 0)).observe(rg, { childList: true, subtree: true }); }
    const n = rg.querySelectorAll("input[data-reg]").length;
    if (rg.dataset.ux53 !== String(n > 0)) { rg.dataset.ux53 = String(n > 0); rg.open = n > 0; }
  }

  /* ---------- montaje ---------- */
  function montar() {
    for (const [id, cfg] of Object.entries(HERR)) {
      const g = $(id); if (!g) continue;
      const ctl = g.querySelector(":scope > .ctl"); if (!ctl || (!ctl.dataset.ux45 && !cfg.sinUx45)) continue;   // se espera a que app27 arme los controles
      if (cfg.avanzadas) avanzadas(g, cfg);
      if (cfg.variantes) variantes(g, cfg);
    }
    // Simulación: supuestos en una columna a la izquierda y el resultado a la derecha
    document.querySelectorAll("#modelos .grid-arriba").forEach(g => { if (g.querySelector(":scope > .ctl-arriba")) g.classList.add("dos-col"); });
    document.querySelectorAll(".grid-arriba > .ctl-arriba").forEach(plegar);
    acciones(); franja(); datos(); empresas(); lienzo(); misTrabajos();
    if (window.APP && window.APP.coyTitular) portada();
  }
  let tm = 0; const luego = (ms = 160) => { clearTimeout(tm); tm = setTimeout(montar, ms); };
  window.addEventListener("load", () => luego(100)); window.addEventListener("hashchange", () => luego());
  document.addEventListener("click", e => { if (e.target.closest(".sub, .pestanas, #ecoMet, #ecoTabs, #emHerrPre, #simBibLista")) luego(220); });
  document.addEventListener("change", e => { if (e.target.id === "ecoMet" || e.target.id === "ecoMenu" || e.target.id === "modSel") luego(220); });
  document.addEventListener("eco:coy", () => setTimeout(portada, 0));
  ESC.addEventListener("change", () => acciones());
  // las vistas que se arman a pedido (herramientas, modelos y presupuestos) se pliegan apenas aparecen
  const main = document.querySelector("main");
  if (main) new MutationObserver(() => { if (document.querySelector(".grid-arriba > .ctl-arriba[data-ux45]:not([data-ux51])") || (document.querySelector("#emTrabajo table") && !$("emCifras"))) luego(250); })
    .observe(main, { childList: true, subtree: true });
  luego();
  window.ECO_SIMPLE = { HERR, montar };
})();
