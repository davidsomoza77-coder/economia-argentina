/* v46 · Guía de diseño y UX, etapa 4: Empresas, Mis trabajos e Informes.
   Empresas usa la misma barra de pestañas que el resto (con su menú desplegable y la vista de celular), ordena el inicio
   como Crear, Importar, Probar con un ejemplo y Recientes, y con un trabajo abierto pone arriba el nombre, el ejercicio, la
   unidad, los escenarios y el resultado. Mis trabajos reúne lo guardado en una sola tabla con buscador, tipo y orden; el
   respaldo pasa al pie. Informes se elige entre Coyuntura y Personalizado. Los datos, los cálculos, los guardados y los
   identificadores son los de siempre: este archivo solo mueve y ordena elementos que ya existían. */
(function () {
  "use strict";
  const A = window.APP || (window.APP = {});
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const lista = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " y " + a[a.length - 1];
  const luego = (fn, ms) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(fn, ms || 60); }; };
  if (!document.documentElement.classList.contains("ux43")) return;

  /* ---------- 1. Empresas: pestañas como las demás secciones (desplegable del menú principal y conmutador en celular) ---------- */
  const emSec = $("empresas"), emSub = $("emSub");
  if (emSec && emSub) {
    const head = emSec.querySelector(":scope > .head");
    emSub.classList.remove("tabsr"); emSub.classList.add("sub");
    if (head) emSec.insertBefore(emSub, head);
    if (A.uxMontarPestanas) A.uxMontarPestanas(emSub, emSec);
  }

  /* ---------- 2. Empresas › inicio: Crear, Importar, Probar con un ejemplo y Recientes ---------- */
  const tarjeta = (raiz, re) => raiz ? [...raiz.querySelectorAll(":scope > .card")].find(c => re.test((c.querySelector("h3") || {}).textContent || "")) : null;
  const tilesPre = document.querySelector("#emInicio > .tiles");
  if (tilesPre) {
    const mis = tarjeta(tilesPre, /Mis presupuestos/), crear = tarjeta(tilesPre, /^Crear/), imp = tarjeta(tilesPre, /^Importar/), demo = tarjeta(tilesPre, /demostraci/i);
    if (demo) { demo.querySelector("h3").textContent = "Probar con un ejemplo"; const b = $("emEj"); if (b) b.textContent = "Abrir el ejemplo"; }
    if (mis) mis.querySelector("h3").textContent = "Recientes";
    [crear, imp, demo, mis].forEach(c => c && tilesPre.append(c));
  }
  const tilesVal = document.querySelector("#vaInicio > .tiles");
  if (tilesVal) { const ej = tarjeta(tilesVal, /Ver un ejemplo/); if (ej) ej.querySelector("h3").textContent = "Probar con un ejemplo"; }

  /* ---------- 3. Presupuesto abierto: nombre, ejercicio, unidad, escenarios y «Editar supuestos» en la primera fila ---------- */
  const emTrab = $("emTrabajo"), emInfo = $("emInfo");
  if (emTrab && emInfo) {
    const barraVieja = emInfo.closest(".prevbar");
    const cab = document.createElement("div"); cab.className = "em-cab"; cab.id = "emCab";
    cab.innerHTML = `<div class="em-cab-id"><p class="em-cab-sello" id="emCabSello" hidden></p><h3 id="emCabNom"></h3><p class="em-cab-meta" id="emCabMeta"></p></div>
      <div class="em-cab-acc"><button type="button" class="btn" id="emCabEditar">Editar supuestos</button></div>`;
    emTrab.prepend(cab);
    const acc = cab.querySelector(".em-cab-acc");
    ["emJson", "emVolver"].forEach(id => { const b = $(id); if (b) acc.append(b); });
    const guard = $("emGuard"); if (guard) cab.querySelector(".em-cab-id").append(guard);   // estado del guardado automático, a la vista en todos los pasos
    if (barraVieja) barraVieja.hidden = true;
    $("emCabEditar").addEventListener("click", () => { const b = document.querySelector('#emPasos button[data-p="esc"]'); if (b) { b.click(); b.focus(); } });
    const per = m => (A.E && A.E.periodo) ? A.E.periodo(m) : m;
    const pintarCab = () => {
      const x = A.empresaActual && A.empresaActual(); if (!x || !x.st) return;
      const st = x.st, P = st.presupuesto || {}, M = P.meses || [];
      const esc0 = (st.escenarios || []).map(e => e && e.nombre).filter(Boolean);
      $("emCabNom").textContent = P.nombre || "Presupuesto sin nombre";
      $("emCabMeta").innerHTML = [M.length ? "Ejercicio " + esc(per(M[0])) + " a " + esc(per(M[M.length - 1])) : "", P.unidad ? "Montos en " + esc(P.unidad) : "",
        (P.cuentas || []).length + ((P.cuentas || []).length === 1 ? " cuenta" : " cuentas"), esc0.length ? "Escenarios: " + esc(lista(esc0)) : ""].filter(Boolean).join(" · ");
      const s = $("emCabSello"); s.hidden = !st.demo; s.innerHTML = st.demo ? '<span class="sello supuesto">Ejemplo: empresa ficticia</span>' : "";
    };
    const pc = luego(pintarCab, 40);
    new MutationObserver(pc).observe(emInfo, { childList: true, subtree: true, characterData: true });
    emTrab.addEventListener("change", pc); emTrab.addEventListener("click", pc);
    pintarCab();

    /* resumen y resultados por indicador en celular: los escenarios quedan en columnas y la unidad a la vista */
    const transponer = tab => {
      const sc = tab.closest(".scroll") || tab; let box = sc.nextElementSibling;
      if (!box || !box.matches(".em-tr")) { box = document.createElement("div"); box.className = "em-tr"; box.dataset.de = tab.id; sc.after(box); }
      const ths = [...tab.tHead.rows[0].cells].map(c => c.textContent.trim()), filas = [...tab.tBodies[0].rows].filter(r => r.cells.length === ths.length);
      if (!filas.length) { box.innerHTML = ""; return; }
      const x = A.empresaActual && A.empresaActual(), u = x && x.st && x.st.presupuesto ? x.st.presupuesto.unidad : "";
      const cab = filas.map(r => r.cells[0].textContent.trim());
      box.innerHTML = `<p class="small mute em-tr-u">Por indicador${u ? " · montos en " + esc(u) : ""}</p><div class="scroll"><table class="em-tr-t"><thead><tr><th>Indicador</th>${cab.map(t => `<th>${esc(t)}</th>`).join("")}</tr></thead><tbody>` +
        ths.slice(1).map((t, j) => `<tr><th scope="row">${esc(t)}</th>${filas.map(r => `<td>${esc(r.cells[j + 1].textContent.trim())}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>";
    };
    ["emRes", "emCmp"].forEach(id => { const t = $(id); if (!t || !t.tBodies[0]) return; const f = luego(() => transponer(t), 30); new MutationObserver(f).observe(t.tBodies[0], { childList: true, subtree: true, characterData: true }); f(); });
  }

  /* ---------- 4. Valuación abierta: resultado arriba, guardado explícito y «Editar supuestos» ---------- */
  const vaTrab = $("vaTrabajo"), vaTiles = $("vaTiles"), vaForm = $("vaForm");
  if (vaTrab && vaTiles && vaForm) {
    const barra = vaTrab.querySelector(":scope > .prevbar"), grid = vaTrab.querySelector(".va-grid");
    if (barra) barra.classList.add("va-cab");
    if (grid) grid.before(vaTiles);
    vaTiles.classList.add("va-tiles");
    // flujo y sensibilidad: en celular, tabla con desplazamiento y la primera columna fija (cada línea sigue en una fila, con sus años)
    ["vaTabla", "vaSens"].forEach(id => { const t = $(id); if (t) { t.classList.remove("stack"); t.classList.add("va-t"); } });
    const acc = barra && barra.querySelector("span");
    const ed = document.createElement("button"); ed.type = "button"; ed.className = "btn alt"; ed.id = "vaEditar"; ed.textContent = "Editar supuestos"; ed.setAttribute("aria-expanded", "false"); ed.setAttribute("aria-controls", "vaForm");
    const gu = $("vaGuardar"), xl = $("vaXls"), vo = $("vaVolver");
    if (acc) { acc.classList.add("va-acc"); acc.replaceChildren(...[ed, gu, xl, vo].filter(Boolean)); }
    if (gu) gu.className = "btn";
    if (xl) xl.className = "btn alt";
    const est = document.createElement("p"); est.className = "small mute va-est"; est.id = "vaEstadoG"; est.setAttribute("role", "status");
    const base = "La valuación se guarda solo cuando tocás «Guardar en este navegador».";
    est.textContent = base; if (barra) barra.after(est);
    vaForm.addEventListener("input", () => { est.textContent = "Hay cambios sin guardar. " + base; });
    if (gu) gu.addEventListener("click", () => setTimeout(() => { const m = $("vaMsg"); if (m && !m.hidden && /guardada/i.test(m.textContent)) est.textContent = "Guardada en este navegador a las " + new Date().toTimeString().slice(0, 5) + "."; }, 0));
    const ej = $("vaEj"); if (ej) ej.addEventListener("click", () => { est.textContent = base; });
    // en celular los supuestos se pliegan debajo del resultado; en escritorio «Editar supuestos» lleva al formulario
    ed.addEventListener("click", () => {
      const cel = window.matchMedia("(max-width:900px)").matches;
      if (cel && grid) { const v = !grid.classList.contains("form-abierto"); grid.classList.toggle("form-abierto", v); ed.setAttribute("aria-expanded", String(v)); ed.textContent = v ? "Ocultar supuestos" : "Editar supuestos"; if (v) vaForm.scrollIntoView({ block: "start" }); }
      else { vaForm.scrollIntoView({ block: "start" }); const f = vaForm.querySelector("input, select"); if (f) f.focus({ preventScroll: true }); }
    });
  }

  /* ---------- 5. Mis trabajos › Guardados: una sola tabla con buscador, tipo y orden; el respaldo al pie ---------- */
  const pj = $("proyectos");
  if (pj && $("wsPj")) {
    const donde = pj.querySelector(".ws-donde"), grid = pj.querySelector(".ws-grid"), mco = $("wsCardMco"), rg = $("rgCard"), buscar = $("wsBuscar"), wsMsg = $("wsMsg");
    const caja = document.createElement("div"); caja.className = "ws-tabla-box"; caja.id = "wsTablaBox";
    caja.innerHTML = `<div class="ws-ult" id="wsUlt" hidden></div>
      <div class="ws-filtros"><label class="grow" id="wsBuscarLab">Buscar entre tus trabajos</label>
        <label>Tipo<select id="wsTipo"><option value="">Todos los tipos</option><option value="pj">Análisis</option><option value="em">Presupuesto</option><option value="va">Valuación</option><option value="in">Informe</option><option value="rf">Regresión de frecuencias</option></select></label>
        <label>Orden<select id="wsOrden"><option value="rec">Más recientes</option><option value="ant">Más antiguos</option><option value="nom">Nombre</option></select></label>
        <span class="ws-imp" id="wsImpHost"></span></div>
      <h3 class="ws-tit">Trabajos guardados</h3>
      <div class="scroll"><table class="ws-tabla" id="wsTabla"><thead><tr><th>Nombre</th><th>Tipo</th><th>Última modificación</th><th>Acciones</th></tr></thead><tbody></tbody></table></div>
      <p class="ws-nuevo small">Crear un trabajo nuevo: <a href="#econometria">Análisis</a> · <a href="#empresas">Presupuesto</a> · <a href="#empresas/valuacion">Valuación</a> · <a href="#informes">Informe</a></p>
      <p class="ws-links small"><a href="#rgCard" data-ir="rgTab">Estimaciones registradas</a> · <a href="#rgCard" data-ir="rgCompararSalida23">Comparar resultados</a> · <a href="#rgCard" data-ir="rgExp">Importar o exportar paquete</a> · <span id="wsMcoHost"></span></p>`;
    const h = pj.querySelector(":scope > .head");
    (h || pj.firstElementChild).after(caja);
    if (wsMsg) caja.prepend(wsMsg);
    if (buscar) { const vieja = buscar.closest("label"); $("wsBuscarLab").append(buscar); if (vieja && !vieja.querySelector("input, select")) vieja.remove(); }
    const impLab = $("wsPjImp") && $("wsPjImp").closest("label"); if (impLab) { impLab.className = "btn"; impLab.firstChild.textContent = "Importar análisis"; $("wsImpHost").append(impLab); }
    const vpa = $("varProyectosAbrir"); if (vpa) { vpa.className = "lnk"; vpa.textContent = "Regresiones del comparador de frecuencias (en Datos)"; $("wsMcoHost").append(vpa); }
    const cmp = $("wsCmpHost"); if (cmp) caja.append(cmp);
    if (grid) grid.hidden = true;
    if (mco) mco.hidden = true;
    if (rg) caja.after(rg);
    // respaldo al pie: texto breve y la explicación completa en un desplegable
    if (donde) {
      pj.append(donde); donde.classList.add("ws-pie");
      const t = donde.querySelector(".prevbar h3"); if (t) t.textContent = "Guardado local en este navegador";
      const largo = donde.querySelector("p.note");
      if (largo) { const d = document.createElement("details"); d.className = "ws-resp-det"; d.innerHTML = "<summary>Cómo funciona el respaldo</summary>"; largo.before(d); d.append(largo);
        const corto = document.createElement("p"); corto.className = "small"; corto.textContent = "No hay cuenta ni servidor: lo guardado queda en esta computadora y en este navegador. El respaldo completo es un archivo con todo lo de esta página; el análisis individual se descarga desde su fila."; d.before(corto); }
    }
    pj.querySelectorAll('.ws-links a[data-ir]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); if (rg) rg.open = true; const el = $(a.dataset.ir) || rg; el.scrollIntoView({ block: "center" }); if (el.matches("button, input, select")) el.focus({ preventScroll: true }); }));

    const SECC = { "#observatorio": "Panorama", "#finanzas": "Mercados", "#econometria": "Análisis", "#microdatos": "Empleo e ingresos", "#modelos": "Simulación", "#empresas": "Empresas" };
    const TIPO = { pj: "Análisis", em: "Presupuesto", va: "Valuación", in: "Informe", rf: "Regresión de frecuencias" };
    const fecha = f => { const d = new Date(f); if (!f || isNaN(d)) return ""; const z = n => String(n).padStart(2, "0"); return z(d.getDate()) + "/" + z(d.getMonth() + 1) + "/" + d.getFullYear() + (String(f).length > 10 ? " " + z(d.getHours()) + ":" + z(d.getMinutes()) : ""); };
    const leer = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
    const b = (t, attrs, cls) => `<button type="button" class="${cls || "lnk"}" ${attrs}>${t}</button>`;
    const mas = items => `<details class="ws-mas"><summary>Más</summary><div class="ws-mas-m">${items.join("")}</div></details>`;
    function filas() {
      const out = [];
      (A.pjTrabajos ? A.pjTrabajos() : []).forEach((p, i) => out.push({ k: "pj", nom: p.nombre, det: SECC[p.hash] || p.hash || "", f: p.fecha,
        acc: b("Abrir", `data-pj-ab="${i}"`) + b("Descargar", `data-pj-ba="${i}"`) + mas([b("Renombrar", `data-pj-re="${i}"`), b("Borrar", `data-pj-bo="${i}"`, "lnk peligro")]) }));
      (A.empresasGuardadas ? A.empresasGuardadas() : []).forEach(x => out.push({ k: "em", nom: x.nombre, det: x.meses && x.meses.length && A.E ? A.E.periodo(x.meses[0]) + " a " + A.E.periodo(x.meses[x.meses.length - 1]) : "", f: x.fecha,
        acc: b("Abrir", `data-em-ab="${esc(x.id)}"`) + mas([b("Borrar", `data-em-bo="${esc(x.id)}"`, "lnk peligro")]) }));
      (A.valuacionesGuardadas ? A.valuacionesGuardadas() : []).forEach(x => out.push({ k: "va", nom: x.nombre, det: x.unidad, f: x.fecha,
        acc: b("Abrir", `data-va-ab="${esc(x.id)}"`) + mas([b("Borrar", `data-va-bo="${esc(x.id)}"`, "lnk peligro")]) }));
      (A.informesGuardados ? A.informesGuardados() : []).forEach(x => out.push({ k: "in", nom: x.titulo, det: x.series + (x.series === 1 ? " serie" : " series"), f: x.fecha,
        acc: b("Abrir", `data-in-ab="${esc(x.id)}"`) + mas([b("Borrar", `data-in-bo="${esc(x.id)}"`, "lnk peligro")]) }));
      (leer("ecoarg.proyectos.temporales.v1") || []).forEach(x => x && x.datos && out.push({ k: "rf", nom: x.datos.nombre || "Proyecto sin nombre", det: "se reabre en Datos", f: "",
        acc: b("Abrir en Datos", 'data-ws-rf="1"') }));
      return out;
    }
    const VACIO = `<div class="ws-vacio"><p><b>Todavía no guardaste trabajos en este navegador.</b> Podés empezar con un ejemplo, importar un archivo o volver a una herramienta.</p>
      <p class="ws-vacio-acc"><button type="button" class="btn alt" data-ws-ej="em">Probar el presupuesto de ejemplo</button><button type="button" class="btn alt" data-ws-ej="va">Abrir la valuación de ejemplo</button><button type="button" class="btn alt" data-ws-imp="1">Importar un análisis</button><button type="button" class="btn alt" data-ws-resp="1">Importar respaldo</button><a class="btn alt" href="#econometria">Ir a Análisis</a></p></div>`;
    function pintar() {
      const F = filas(), tb = $("wsTabla").tBodies[0], q = (buscar && buscar.value.trim()) || "", tipo = $("wsTipo").value, orden = $("wsOrden").value;
      let L = F.filter(x => !tipo || x.k === tipo);
      if (q) { const nq = norm(q); L = A.E && A.E.buscar ? A.E.buscar(L.map(x => Object.assign({ nombre: x.nom + " " + TIPO[x.k] + " " + x.det + " " + fecha(x.f) }, x)), q) : L.filter(x => norm(x.nom + " " + TIPO[x.k] + " " + fecha(x.f)).includes(nq)); }
      const t = x => { const d = new Date(x.f); return isNaN(d) ? 0 : d.getTime(); };
      L = L.slice().sort(orden === "nom" ? (a, c) => norm(a.nom).localeCompare(norm(c.nom)) : orden === "ant" ? (a, c) => (t(a) || Infinity) - (t(c) || Infinity) : (a, c) => t(c) - t(a));
      tb.innerHTML = !F.length ? `<tr class="ws-fila-vacia"><td colspan="4">${VACIO}</td></tr>`
        : !L.length ? `<tr class="ws-fila-vacia"><td colspan="4" class="mute">Ningún trabajo coincide con la búsqueda o el tipo elegido.</td></tr>`
        : L.map(x => `<tr data-tipo="${x.k}"><td data-l="Nombre"><b>${esc(x.nom)}</b>${x.det ? ` <span class="small mute">${esc(x.det)}</span>` : ""}</td><td data-l="Tipo">${TIPO[x.k]}</td><td data-l="Última modificación">${x.f ? fecha(x.f) : '<span class="mute">sin fecha</span>'}</td><td data-l="Acciones" class="ws-acc2">${x.acc}</td></tr>`).join("");
      // el trabajo más reciente, primero
      const ult = F.filter(x => x.f).sort((a, c) => t(c) - t(a))[0], u = $("wsUlt");
      u.hidden = !ult;
      if (ult) u.innerHTML = `<span><span class="small mute">Seguir con el último trabajo</span> <b>${esc(ult.nom)}</b> <span class="small mute">${TIPO[ult.k]} · ${fecha(ult.f)}</span></span>` + ult.acc.replace(/<button type="button" class="lnk"([^>]*)>Abrir<\/button>.*/s, '<button type="button" class="btn"$1>Abrir</button>');
    }
    const pl = luego(pintar, 40);
    ["wsPj", "wsEmp", "wsVal", "wsInf", "wsMco"].forEach(id => { const el = $(id); if (el) new MutationObserver(pl).observe(el, { childList: true, subtree: true, characterData: true }); });
    if (buscar) buscar.addEventListener("input", pl);
    $("wsTipo").addEventListener("change", pl); $("wsOrden").addEventListener("change", pl);
    pj.addEventListener("click", e => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.wsRf && vpa) vpa.click();
      else if (t.dataset.wsImp) $("wsPjImp").click();
      else if (t.dataset.wsResp) $("wsRespCargar").click();
      else if (t.dataset.wsEj === "em") { location.hash = "#empresas"; setTimeout(() => { const x = $("emEj"); if (x) x.click(); }, 120); }
      else if (t.dataset.wsEj === "va") { location.hash = "#empresas/valuacion"; setTimeout(() => { const x = $("vaEj"); if (x) x.click(); }, 160); }
      const d = t.closest(".ws-mas"); if (d && t.closest(".ws-mas-m")) d.open = false;
    });
    document.addEventListener("click", e => { pj.querySelectorAll(".ws-mas[open]").forEach(d => { if (!d.contains(e.target)) d.open = false; }); });
    window.addEventListener("hashchange", pl);
    pintar(); A.uxGuardadosTabla = pintar;
  }

  /* ---------- 5b. «Guardar análisis»: Enter en el nombre guarda igual que el botón (prueba de aceptación de la guía) ---------- */
  const pjName = $("pjName"), pjSave = $("pjSave");
  if (pjName && pjSave) pjName.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && !pjSave.disabled) { e.preventDefault(); pjSave.click(); } });

  /* ---------- 6. Informes: Coyuntura o Personalizado, con el resultado y la siguiente acción a la vista ---------- */
  const inf = $("obsInf");
  if (inf && $("infCoyPdf") && $("ipTit")) {
    const cCoy = $("infCoyPdf").closest(".card"), cPer = $("ipTit").closest(".card");
    const sel = document.createElement("div"); sel.className = "inf-elegir"; sel.id = "infElegir"; sel.setAttribute("role", "group"); sel.setAttribute("aria-label", "Tipo de informe");
    sel.innerHTML = `<button type="button" data-inf="coy" aria-pressed="true"><b>Informe de Coyuntura</b><span>Listo para descargar: precios, actividad, empleo, dinero, sector externo y fiscal.</span></button>
      <button type="button" data-inf="per" aria-pressed="false"><b>Informe de seguimiento</b><span>Elegís hasta 12 series, el período, los gráficos y los resultados a sumar.</span></button>`;
    cCoy.before(sel);
    const tb = inf.querySelector(":scope > .rev23-taskbar");
    if (tb) tb.querySelectorAll("button").forEach(x => { if (/^Informe de coyuntura|^Personalizar informe/.test(x.textContent.trim())) x.hidden = true; });   // el selector hace lo mismo
    const elegir = k => {
      sel.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.inf === k)));
      cCoy.classList.toggle("inf-oculto", k !== "coy"); cPer.classList.toggle("inf-oculto", k !== "per");
      if (k === "coy") cifras();
    };
    sel.addEventListener("click", e => { const x = e.target.closest("button[data-inf]"); if (x) elegir(x.dataset.inf); });
    A.informeElegir = elegir;
    // Coyuntura: período y tres cifras principales (las mismas del Resumen del Panorama) e identificador de la publicación al final
    const cif = document.createElement("div"); cif.className = "inf-cifras"; cif.id = "infCifras"; cif.hidden = true;
    const acciones = $("infCoyPdf").parentElement; acciones.before(cif);
    const pie = document.createElement("p"); pie.className = "small mute inf-pub"; pie.id = "infPub"; cCoy.append(pie);
    function cifras() {
      // las mismas tres cifras del Resumen del Panorama (último dato de inflación mensual, EMAE interanual y desocupación),
      // leídas de las series ya cargadas: no se vuelve a armar el Panorama ni se consulta nada afuera
      const SR = A.SR, E = A.E, nf = A.nf, sg = A.sg, T = [];
      if (SR && SR.S && E && nf && sg) {
        const S = SR.S, idx = SR.idx, last = k => { if (!S[k]) return null; const v = S[k].v; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
        const im = last("infm"), ea = last("emaea"), de = last("desoc");
        if (im) T.push(["Inflación mensual, " + E.lab(im.t), nf(im.v) + "%", S.infm.v[im.i - 1] != null ? sg(im.v - S.infm.v[im.i - 1]) + " p.p. frente a " + E.lab(idx[im.i - 1]) : ""]);
        if (ea) T.push(["Actividad (EMAE), " + E.lab(ea.t), sg(ea.v) + "%", "Variación interanual, sin estacionalidad"]);
        if (de) T.push(["Desocupación, " + E.labQ(de.t - 1), nf(de.v) + "%", S.desoc.v[de.i - 12] != null ? sg(de.v - S.desoc.v[de.i - 12]) + " p.p. en un año" : ""]);
      }
      cif.hidden = !T.length;
      cif.innerHTML = T.length ? '<p class="small mute">Lo que muestra hoy</p><div class="inf-cifras-g">' + T.map(([l, v, d]) => `<div><span class="small">${esc(l)}</span><b>${esc(v)}</b><span class="small mute">${esc(d)}</span></div>`).join("") + "</div>" : "";
      const id = (window.ECO_MANIF || {}).id || "";
      pie.textContent = id ? "Identificador de la publicación de datos: " + id + ". Las notas de cada cifra van al final del PDF y del Excel." : "";
    }
    // Personalizado, paso 5: guardar primero; la especificación queda como acción secundaria
    const gu = $("ipGuardar"), pdf = $("ipPdf"), xls = $("ipXls"), ver = $("ipVer"), js = $("ipJson"), car = $("ipCargar") && $("ipCargar").closest("label");
    if (gu && pdf) {
      const fila = pdf.parentElement; fila.classList.add("inf-acc");
      gu.className = "btn"; pdf.className = "btn alt";
      fila.prepend(gu);
      const sec = document.createElement("p"); sec.className = "inf-sec small"; sec.append("Especificación del informe: ");
      if (js) { js.className = "lnk"; sec.append(js); }
      if (car) { sec.append(" · "); car.className = "lnk"; sec.append(car); }
      fila.after(sec);
      const t5 = fila.previousElementSibling; if (t5 && /Paso 5/.test(t5.textContent)) t5.innerHTML = "<b>Paso 5 · Guardar o descargar</b> <span class=\"mute\">Al abrir un informe guardado se arma con los datos del día; el PDF y el Excel son una copia con los datos de hoy.</span>";
      // después de guardar: abrir en Guardados
      const m = $("ipMsg");
      if (m) new MutationObserver(() => { if (!m.hidden && /guardado|Se actualizó/i.test(m.textContent) && !m.querySelector(".inf-abrir")) { const a = document.createElement("a"); a.href = "#proyectos"; a.className = "inf-abrir"; a.textContent = "Abrir en Guardados"; m.append(" ", a); } }).observe(m, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    }
    // sin resultados registrados: abrir Análisis o seguir sin ellos
    const pintarSinRes = () => { inf.querySelectorAll("h4").forEach(h => { if (!/Resultados registrados/.test(h.textContent)) return; const p = h.nextElementSibling;
      if (p && /Sin resultados registrados/.test(p.textContent) && !p.querySelector("a")) p.innerHTML = 'Sin resultados registrados. Para sumar una estimación, <a href="#econometria">abrí Análisis</a> y registrala; también podés seguir sin resultados.'; }); };
    new MutationObserver(luego(pintarSinRes, 40)).observe(cPer, { childList: true, subtree: true }); pintarSinRes();
    // si llegan series nuevas (desde Datos, «Preparar informe») se abre el personalizado con lo recibido
    const nSeries = () => $("ipLista") ? $("ipLista").querySelectorAll("li:not(.mute)").length : 0;
    let nAntes = nSeries();
    const actual = () => (sel.querySelector('[aria-pressed="true"]') || { dataset: { inf: "coy" } }).dataset.inf;
    const alEntrar = () => { if (location.hash.split("/")[0] !== "#informes") return; const n = nSeries(); elegir(n > nAntes || /personaliz/.test(location.hash) ? "per" : actual()); nAntes = n; };
    window.addEventListener("hashchange", () => setTimeout(alEntrar, 80));
    if ($("ipLista")) new MutationObserver(() => { if (location.hash.split("/")[0] !== "#informes") return; const n = nSeries(); if (n > nAntes && actual() !== "per") elegir("per"); nAntes = n; }).observe($("ipLista"), { childList: true });
    elegir("coy"); setTimeout(alEntrar, 0);
  }
})();
