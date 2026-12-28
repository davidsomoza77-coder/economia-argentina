/* v33 · El Explorador de series como sección propia del menú.
   Sigue viviendo en #observatorio/cat (los enlaces, proyectos guardados y pruebas no cambian),
   pero se presenta como una sección aparte: entrada propia en el menú, título propio y sin la
   barra de vistas de Coyuntura. El enlace «Coyuntura» siempre abre el tablero. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const sub = $("obsSub"), titulo = $("obsTitle"), lead = $("obsLead"), sec = $("observatorio");
  if (!sub || !titulo || !lead || !sec) return;
  const btn = v => sub.querySelector(`button[data-v="${v}"]`);
  const LEAD = "Buscá cualquier serie por nombre, fuente o sinónimo; combiná hasta 8, cambiá su frecuencia o descontá la inflación, y descargalas en CSV, Excel o PNG. Cada serie tiene su ficha con fuente, unidad y período.";
  let leadCoyuntura = null;

  const enExplorador = () => btn("cat")?.getAttribute("aria-pressed") === "true";

  function marcarMenu() {
    const h = location.hash.split("/")[0] || "#observatorio", xp = h === "#observatorio" && enExplorador();
    document.querySelectorAll("#nav a").forEach(a => {
      const href = a.getAttribute("href");
      const actual = href === "#observatorio/cat" ? xp : href === "#observatorio" ? (h === "#observatorio" && !xp) : href === h || (a.dataset.incluye || "").split(" ").includes(h);
      a.setAttribute("aria-current", actual ? "page" : "false");
    });
  }

  function aplicar() {
    const xp = enExplorador();
    sec.classList.toggle("modo-explorador", xp);
    if (xp) {
      if (titulo.textContent !== "Explorador de series") { leadCoyuntura = lead.textContent; titulo.textContent = "Explorador de series"; }
      if (lead.textContent !== LEAD) lead.textContent = LEAD;
      // la ruta canónica del Explorador, sin agregar otra entrada al historial
      if (location.hash.split("/")[0] === "#observatorio" && !/^#observatorio\/cat(\/|$)/.test(location.hash)) history.replaceState(history.state, "", "#observatorio/cat");  // v44: conserva la pestaña de Datos (#observatorio/cat/…)
    } else if (titulo.textContent === "Explorador de series") {
      titulo.textContent = "Coyuntura";
      if (leadCoyuntura != null) lead.textContent = leadCoyuntura;
    }
    marcarMenu();
  }

  new MutationObserver(aplicar).observe(sub, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
  // el resumen de Coyuntura se recalcula al cargar datos: si llega estando en el Explorador, se guarda para la vuelta
  new MutationObserver(() => { if (enExplorador() && lead.textContent !== LEAD) { leadCoyuntura = lead.textContent; lead.textContent = LEAD; } }).observe(lead, { childList: true, characterData: true, subtree: true });

  window.addEventListener("hashchange", () => {
    // «#observatorio» a secas es el tablero de Coyuntura: si el Explorador estaba abierto, se vuelve al tablero
    if (location.hash === "#observatorio" && enExplorador()) btn("coy")?.click();
    aplicar();
  });
  document.addEventListener("click", e => {
    const a = e.target.closest?.('#nav a[href="#observatorio"]');
    if (a && location.hash === "#observatorio" && enExplorador()) btn("coy")?.click();
  });

  const st = document.createElement("style");
  st.textContent = "#observatorio.modo-explorador #obsSub{display:none}#obsSub button[data-v=cat]{display:none}";
  document.head.appendChild(st);
  aplicar();
})();
