/* v39 (Etapa 9) · Mis trabajos › Guardados.
   Una tarjeta por tipo de trabajo (análisis, presupuestos, valuaciones e informes) con su lista y las acciones de cada uno, más
   el respaldo completo del navegador. Todo vive en este navegador (localStorage e IndexedDB): no hay cuenta ni servidor, y el
   respaldo es la única forma de pasarlo a otra computadora. El respaldo (formato «ecoarg.respaldo», versión 2) suma a lo que ya
   tenía la versión 1 (presupuestos, análisis y fórmulas) las valuaciones, los informes guardados, el borrador del informe, las
   series favoritas y las estimaciones registradas sin datos propios; al importarlo se agrega sin pisar nada. */
(() => {
  "use strict";
  const A = window.APP; if (!A) return;
  const { E, $, nf, esc } = A;
  const css = document.createElement("style");
  css.textContent = ".ws-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:16px}@media (max-width:900px){.ws-grid{grid-template-columns:1fr}}" +
    ".ws-grid .prevbar h3,.ws-donde .prevbar h3{margin:0}.ws-acc{display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.ws-acc .btn{padding:4px 10px;font-size:13px}#wsBuscar{width:100%}";
  document.head.append(css);
  const bajar = (nombre, datos, tipo) => { const url = URL.createObjectURL(new Blob([datos], { type: tipo })), a = document.createElement("a"); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
  const msg = (t, mal) => { const m = $("wsMsg"); m.hidden = !t; m.textContent = t || ""; m.className = "msg" + (mal ? " warn" : " ok"); };
  const fecha = f => { const d = new Date(f); if (!f || isNaN(d)) return ""; const z = n => String(n).padStart(2, "0"); return z(d.getDate()) + "/" + z(d.getMonth() + 1) + "/" + d.getFullYear() + (String(f).length > 10 ? " " + z(d.getHours()) + ":" + z(d.getMinutes()) : ""); };
  const leerLS = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const SECC = { "#observatorio": "Panorama", "#finanzas": "Mercados", "#econometria": "Análisis", "#microdatos": "Empleo e ingresos", "#modelos": "Simulación", "#empresas": "Empresas" };
  const vacio = t => `<li class="mute small">${t}</li>`;
  const item = (nom, det, acc) => `<li><span><b>${esc(nom)}</b> <span class="small mute">${esc(det)}</span></span><span class="ws-acc">${acc}</span></li>`;
  const b = (txt, attrs) => `<button type="button" class="btn alt" ${attrs}>${txt}</button>`;

  function pintar() {
    const P = A.pjTrabajos ? A.pjTrabajos() : [];
    $("wsPj").innerHTML = P.length ? P.map((p, i) => item(p.nombre, (SECC[p.hash] || p.hash || "") + " · " + fecha(p.fecha), b("Abrir", `data-pj-ab="${i}"`) + b("Renombrar", `data-pj-re="${i}"`) + b("Descargar", `data-pj-ba="${i}"`) + b("Borrar", `data-pj-bo="${i}"`))).join("")
      : vacio("Todavía no guardaste análisis. Abrí una herramienta, armá el análisis y tocá «Guardar análisis» arriba.");
    const Em = A.empresasGuardadas ? A.empresasGuardadas() : [];
    $("wsEmp").innerHTML = Em.length ? Em.map(x => item(x.nombre, E.periodo(x.meses[0]) + " a " + E.periodo(x.meses[x.meses.length - 1]), b("Abrir", `data-em-ab="${esc(x.id)}"`) + b("Borrar", `data-em-bo="${esc(x.id)}"`))).join("")
      : vacio("Todavía no hay presupuestos. Se crean en Empresas › Presupuesto y escenarios.");
    const Va = A.valuacionesGuardadas ? A.valuacionesGuardadas() : [];
    $("wsVal").innerHTML = Va.length ? Va.map(x => item(x.nombre, x.unidad + " · " + fecha(x.fecha), b("Abrir", `data-va-ab="${esc(x.id)}"`) + b("Borrar", `data-va-bo="${esc(x.id)}"`))).join("")
      : vacio("Todavía no guardaste valuaciones. Se arman en Empresas › Valuación de empresas.");
    const In = A.informesGuardados ? A.informesGuardados() : [];
    $("wsInf").innerHTML = In.length ? In.map(x => item(x.titulo, x.series + (x.series === 1 ? " serie" : " series") + " · " + fecha(x.fecha), b("Abrir", `data-in-ab="${esc(x.id)}"`) + b("Borrar", `data-in-bo="${esc(x.id)}"`))).join("")
      : vacio("Todavía no guardaste informes. Se arman en la pestaña Informes y se guardan con «Guardar informe».");
    const mco = leerLS("ecoarg.proyectos.temporales.v1") || [];
    $("wsMco").textContent = (mco.length ? "Tenés " + mco.length + (mco.length === 1 ? " regresión guardada" : " regresiones guardadas") : "Todavía no guardaste regresiones") + " desde Datos › Comparar series de distintas frecuencias. Se reabren allí con sus variables, transformaciones e intervalo.";
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(q => { if (q && q.quota) $("wsCuota").textContent = "Este sitio usa " + nf((q.usage || 0) / 1048576, 1) + " MB de " + nf(q.quota / 1048576, 0) + " MB disponibles en este navegador."; }).catch(() => {});
    filtrar();
  }
  function filtrar() {
    const q = $("wsBuscar").value.trim();
    for (const id of ["wsPj", "wsEmp", "wsVal", "wsInf"]) {
      const L = [...$(id).querySelectorAll("li")].filter(li => !li.classList.contains("mute"));
      const ok = q && E.buscar ? new Set(E.buscar(L.map(el => ({ el, nombre: el.textContent })), q).map(x => x.el)) : null;
      for (const li of L) li.hidden = !!ok && !ok.has(li);
    }
  }
  $("wsBuscar").addEventListener("input", filtrar);

  const confirmar = t => window.confirm(t + " No se puede deshacer.");
  document.getElementById("proyectos").addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t) return; const d = t.dataset;
    if (d.pjAb != null) { const p = A.pjTrabajos()[+d.pjAb]; if (p && A.pjRestore) A.pjRestore(p).then(() => { const aviso = document.createElement("p"); aviso.className = "msg aviso-restauracion"; aviso.setAttribute("role", "status"); aviso.textContent = $("pjMsg").textContent; const sec = document.querySelector("main section:not([hidden])") || document.getElementById(location.hash.slice(1)); if (sec) { sec.querySelector(".aviso-restauracion")?.remove(); sec.prepend(aviso); } }).catch(er => msg("No se pudo abrir el análisis: " + er.message, true)); }
    else if (d.pjRe != null) { const p = A.pjTrabajos()[+d.pjRe]; const n = p && window.prompt("Nuevo nombre del análisis", p.nombre); if (n && n.trim()) { if (!A.pjRenombrar(+d.pjRe, n)) msg("No se pudo guardar el nombre.", true); pintar(); } }
    else if (d.pjBa != null) A.pjExportar(+d.pjBa);
    else if (d.pjBo != null) { const p = A.pjTrabajos()[+d.pjBo]; if (p && confirmar("¿Borrar el análisis «" + p.nombre + "» de este navegador?")) { A.pjBorrar(+d.pjBo); pintar(); msg("Análisis borrado."); } }
    else if (d.emAb != null) A.abrirPresupuesto(d.emAb);
    else if (d.emBo != null) { const x = (A.empresasGuardadas() || []).find(z => z.id === d.emBo); if (x && confirmar("¿Borrar el presupuesto «" + x.nombre + "» de este navegador?")) { const r = A.borrarPresupuesto(d.emBo); pintar(); msg(r.ok ? "Presupuesto borrado." : "No se pudo borrar: " + r.error + ".", !r.ok); } }
    else if (d.vaAb != null) A.abrirValuacion(d.vaAb);
    else if (d.vaBo != null) { const x = A.valuacionesGuardadas().find(z => z.id === d.vaBo); if (x && confirmar("¿Borrar la valuación «" + x.nombre + "» de este navegador?")) { A.borrarValuacion(d.vaBo); pintar(); msg("Valuación borrada."); } }
    else if (d.inAb != null) A.abrirInforme(d.inAb);
    else if (d.inBo != null) { const x = A.informesGuardados().find(z => z.id === d.inBo); if (x && confirmar("¿Borrar el informe «" + x.titulo + "» de este navegador?")) { A.borrarInforme(d.inBo); pintar(); msg("Informe borrado."); } }
  });
  $("wsPjImp").addEventListener("change", async ev => {
    const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
    if (f.size > 20 * 1024 * 1024) { msg("El archivo supera 20 MB.", true); return; }
    try { const p = JSON.parse(await f.text()); if (!A.pjImportar(p, f.name.replace(/\.json$/i, ""))) throw new Error("no es un análisis guardado de ECONOMÍA Argentina"); pintar(); msg("Análisis importado."); }
    catch (er) { msg("No se pudo importar: " + er.message + ".", true); }
  });

  /* ---------- respaldo completo ---------- */
  async function respaldo() {
    const base = A.empresasRespaldo ? A.empresasRespaldo() : { formato: "ecoarg.respaldo", presupuestos: [], proyectos: leerLS("ecoarg.proyectos.v1") || [], formulas: leerLS("ecoarg.formulas.v1") || [] };
    const o = Object.assign({}, base, { version: 2, fecha: new Date().toISOString(), valuaciones: A.valuacionesTodas ? A.valuacionesTodas() : [], informes: A.informesTodos ? A.informesTodos() : [],
      informe_borrador: leerLS("ecoarg.informe.v1"), favoritas: leerLS("ecoarg.favoritas.v1") || [], regresiones_comparador: leerLS("ecoarg.proyectos.temporales.v1") || [], estimaciones: null });
    try {
      if (E.registro) { const regs = await E.registro.listar(); if (regs.length) { const p = await E.registro.crearProyecto("Respaldo completo " + fecha(o.fecha), ""); for (const r of regs) await E.registro.agregarAProyecto(p.id, { registro: r.id }); o.estimaciones = await E.registro.exportarProyecto(p.id, { SR: A.SR, incluirPrivados: false }); } }
    } catch (er) { o.aviso_estimaciones = "no se pudieron incluir las estimaciones: " + er.message; }
    return o;
  }
  $("wsRespBajar").addEventListener("click", async () => {
    const o = await respaldo();
    bajar("respaldo_economia_argentina_" + o.fecha.slice(0, 10) + ".json", JSON.stringify(o, null, 1), "application/json");
    const n = (o.presupuestos || []).length, est = o.estimaciones ? o.estimaciones.registros.length : 0, om = o.estimaciones ? o.estimaciones.omitidos_por_datos_propios.length : 0;
    msg("Respaldo descargado: " + (o.proyectos || []).length + " análisis, " + n + " presupuestos, " + o.valuaciones.length + " valuaciones, " + o.informes.length + " informes y " + est + " estimaciones" + (om ? " (quedaron afuera " + om + " que usan datos propios)" : "") + ". Guardalo en un lugar seguro.");
  });
  $("wsRespCargar").addEventListener("change", async ev => {
    const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      const r = A.empresasImportarRespaldo ? A.empresasImportarRespaldo(o) : { presupuestos: 0, extra: [] };
      const partes = [r.presupuestos + " presupuestos" + (r.renombrados ? " (" + r.renombrados + " con otro identificador)" : "")].concat(r.extra || []);
      if (o.version === 2) {
        if (A.importarValuaciones) partes.push(A.importarValuaciones(o.valuaciones) + " valuaciones");
        if (A.importarInformes) partes.push(A.importarInformes(o.informes) + " informes");
        if (Array.isArray(o.favoritas) && o.favoritas.length) { const act = leerLS("ecoarg.favoritas.v1") || [], nu = o.favoritas.filter(x => typeof x === "string" && !act.includes(x)); if (nu.length) { try { localStorage.setItem("ecoarg.favoritas.v1", JSON.stringify(act.concat(nu))); partes.push(nu.length + " series favoritas"); } catch (er) { /* sin espacio */ } } }
        if (Array.isArray(o.regresiones_comparador) && o.regresiones_comparador.length) { const act = leerLS("ecoarg.proyectos.temporales.v1") || [], h = new Set(act.map(x => x.huella)), nu = o.regresiones_comparador.filter(x => x && x.datos && typeof x.huella === "string" && !h.has(x.huella)); if (nu.length) { try { localStorage.setItem("ecoarg.proyectos.temporales.v1", JSON.stringify(act.concat(nu))); partes.push(nu.length + " regresiones del comparador"); } catch (er) { /* sin espacio */ } } }
        if (o.estimaciones && E.registro) { try { const q = await E.registro.importarProyecto(E.revisarJSON ? E.revisarJSON(JSON.stringify(o.estimaciones)) : o.estimaciones); partes.push(q.importados.length + " estimaciones" + (q.rechazados.length ? " (" + q.rechazados.length + " rechazadas por no ser íntegras)" : "")); if (A.pintarRegistro) A.pintarRegistro(); } catch (er) { partes.push("estimaciones no importadas (" + er.message + ")"); } }
      }
      pintar(); msg("Respaldo importado, sin pisar nada de lo que ya tenías: " + partes.join(", ") + "." + (r.datos && r.datos !== ((window.ECO_MANIF || {}).id || null) ? " Se hizo con otra versión de los datos: al abrir cada trabajo se recalcula con los datos del día." : ""));
    } catch (er) { msg("No se importó el respaldo: " + er.message + ".", true); }
  });

  const pm = A.MODS.proyectos; A.MODS.proyectos = () => { if (pm) pm(); pintar(); };
  A.guardadosPintar = pintar;
  if (location.hash.split("/")[0] === "#proyectos") pintar();
})();
