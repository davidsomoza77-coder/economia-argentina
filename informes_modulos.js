// informes_modulos.js · v52: informes automáticos en cada módulo, con título fijo, y su versión personalizable.
// · Panorama: Informe de Coyuntura (Resumen), de Actividad, de Precios e Inflación, Fiscal y Monetario y del Sector Externo.
// · Mercados: Informe de Mercados. Empleo e ingresos: Informe de Empleo e Ingresos. Empresas ya tiene sus dos informes
//   (Presupuesto y Escenarios, y Valuación). Datos manda las series del comparador al informe de seguimiento.
// · «Personalizar» pasa las series del informe al informe de seguimiento, donde se agregan, quitan o reordenan.
// Todos usan el mismo motor de informes.js (mismas cifras que la página) y salen con la carátula y la cabecera de la marca.
(() => {
  const A = window.APP, E = A && A.E, $ = id => document.getElementById(id);
  if (!A || !E || !E.INFORMES_TEMATICOS) return;
  const T = E.INFORMES_TEMATICOS;
  const espec = k => k === "coyuntura" ? E.ESPEC_COYUNTURA : T[k];
  const titulo = k => E.tituloInforme(espec(k));
  // pestaña de Panorama → informe (Regiones y Datos no tienen uno propio)
  const POR_PESTANA = { coy: "coyuntura", act: "actividad", exp: "precios", fm: "fiscal", mon: "externo" };

  function franja(k, extra) {
    const d = document.createElement("div"); d.className = "inf-mod"; d.dataset.informe = k; d.dataset.extra = extra || "";
    const id = "infMod_" + k + (extra || "");
    d.innerHTML = `<p class="inf-mod-t"><b></b><span>En PDF, con carátula, cifras clave, gráficos, lectura y fuentes; o en Excel con los datos.</span></p>
      <div class="inf-mod-b"><button type="button" class="btn" data-f="pdf">Descargar PDF</button><button type="button" class="btn alt" data-f="xlsx">Excel</button><button type="button" class="btn alt" data-f="per">Personalizar</button></div>
      <p class="msg" id="${id}" hidden role="status"></p>`;
    d.querySelector("b").textContent = titulo(k);
    d.addEventListener("click", e => { const b = e.target.closest("button[data-f]"); if (!b) return; const kk = d.dataset.informe;
      if (b.dataset.f === "per") { A.personalizarInforme && A.personalizarInforme(espec(kk)); return; }
      A.generarInforme && A.generarInforme(espec(kk), b.dataset.f, id); });
    return d;
  }
  // Panorama: una franja al pie que sigue a la pestaña activa
  function panorama() {
    const obs = $("observatorio"); if (!obs) return;
    let d = $("infModObs"); if (!d) { d = franja("coyuntura", "_obs"); d.id = "infModObs"; obs.append(d); }
    const b = document.querySelector("#obsSub button[aria-pressed=true]"), k = b && POR_PESTANA[b.dataset.v], enDatos = $("obsCat") && !$("obsCat").hidden && !!$("obsCat").offsetParent;
    d.hidden = !k || enDatos;
    if (k && d.dataset.informe !== k) { d.dataset.informe = k; d.querySelector("b").textContent = titulo(k); const m = d.querySelector(".msg"); if (m) m.hidden = true; }
  }
  function montar() {
    panorama();
    const fin = $("finanzas"); if (fin && !fin.querySelector(":scope > .inf-mod")) fin.append(franja("mercados"));
    const md = $("microdatos"); if (md && !md.querySelector(".inf-mod")) { const tb = md.querySelector(":scope > .rev23-taskbar"); (tb ? tb.before.bind(tb) : md.append.bind(md))(franja("empleo")); }
    // Mis trabajos › Informes: los temáticos, junto al de Coyuntura y al de seguimiento
    const sel = $("infElegir");
    if (sel && !sel.querySelector("[data-inf=tem]")) {
      const coy = sel.querySelector("[data-inf=coy]"), per = sel.querySelector("[data-inf=per]");
      if (coy) coy.innerHTML = "<b>Informe de Coyuntura</b><span>Listo para descargar: precios, actividad, empleo, dinero, sector externo y fiscal.</span>";
      if (per) per.innerHTML = "<b>Informe de seguimiento</b><span>Elegís hasta 12 series, el período, los gráficos y los resultados a sumar.</span>";
      const b = document.createElement("button"); b.type = "button"; b.dataset.inf = "tem"; b.setAttribute("aria-pressed", "false");
      b.innerHTML = "<b>Informes por tema</b><span>Actividad, precios, fiscal, sector externo, mercados y empleo: listos para descargar o personalizar.</span>";
      (per || coy).after(b);
      const card = document.createElement("div"); card.className = "card inf-oculto"; card.id = "infTemas";
      card.innerHTML = "<h3>Informes por tema</h3><p class=\"note\">Cada uno también se descarga desde su módulo. «Personalizar» pasa sus series al informe de seguimiento.</p>";
      const L = document.createElement("div"); L.className = "inf-temas";
      for (const k of Object.keys(T)) { const f = franja(k, "_t"); const m = document.createElement("small"); m.className = "inf-mod-donde"; m.textContent = E.MODULO_INFORME[k] || ""; f.querySelector(".inf-mod-t").append(m); L.append(f); }
      card.append(L);
      const cPer = $("ipTit") && $("ipTit").closest(".card"); (cPer || sel).after(card);
      sel.addEventListener("click", e => { const x = e.target.closest("button[data-inf]"); if (!x) return; const tem = x.dataset.inf === "tem";
        card.classList.toggle("inf-oculto", !tem);
        if (tem) { sel.querySelectorAll("button[data-inf]").forEach(z => z.setAttribute("aria-pressed", String(z === x))); const cc = $("infCoyPdf") && $("infCoyPdf").closest(".card"); if (cc) cc.classList.add("inf-oculto"); if (cPer) cPer.classList.add("inf-oculto"); } });
    }
    const h = $("ipTit") && $("ipTit").closest(".card") && $("ipTit").closest(".card").querySelector("h3");
    if (h && /personalizado/i.test(h.textContent)) h.textContent = "Informe de seguimiento";
    if ($("ipTit")) $("ipTit").placeholder = E.TITULO_SEGUIMIENTO;
  }
  window.addEventListener("load", () => setTimeout(montar, 50));
  window.addEventListener("hashchange", () => setTimeout(montar, 120));
  document.addEventListener("click", e => { if (e.target.closest("#obsSub, #datosSub, #nav")) setTimeout(panorama, 80); });
  setTimeout(montar, 0);
  // las imágenes de la carátula y la cabecera se piden una vez, sin apuro, para que el primer PDF salga completo
  window.addEventListener("load", () => setTimeout(() => E.cargarImagenesInforme && E.cargarImagenesInforme(), 2500));
})();
