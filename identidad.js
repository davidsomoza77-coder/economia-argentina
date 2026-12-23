/* v34 · Identidad visual y menú de 7 secciones.
   Cada encabezado de sección lleva la ceja «Economía Argentina / <sección del menú>». «Análisis» reúne Econometría y
   Microdatos EPH, y «Mis trabajos» reúne Informes y Proyectos: las dos partes conservan sus rutas (los enlaces, proyectos
   guardados y pruebas no cambian) y se alternan con pestañas debajo del encabezado. */
(function () {
  "use strict";
  const nav = document.getElementById("nav");
  if (!nav) return;
  const PARTE = { "#econometria": "Econometría", "#microdatos": "Microdatos EPH", "#informes": "Informes", "#proyectos": "Proyectos" };
  const ceja = nombre => "Economía Argentina / " + nombre;
  const grupos = [...nav.querySelectorAll(":scope > a")].map(a => ({
    nombre: (a.querySelector("b") || a).textContent.trim(),
    rutas: [a.getAttribute("href").split("/")[0], ...(a.dataset.incluye || "").split(" ").filter(Boolean)]
  }));
  for (const g of grupos) {
    for (const r of g.rutas) {
      const sec = document.getElementById(r.slice(1)), head = sec && sec.querySelector(":scope > .head");
      if (!head) continue;
      if (!head.dataset.ceja) head.dataset.ceja = ceja(g.nombre);
      if (g.rutas.length > 1 && !sec.querySelector(":scope > .partes")) {
        const bar = document.createElement("nav");
        bar.className = "partes";
        bar.setAttribute("aria-label", "Partes de " + g.nombre);
        bar.innerHTML = g.rutas.map(x => `<a href="${x}"${x === r ? ' aria-current="page"' : ""}>${PARTE[x] || x}</a>`).join("");
        head.after(bar);
      }
    }
  }
  // Panorama y Datos comparten la sección del observatorio: la ceja sigue al título visible
  const titulo = document.getElementById("obsTitle"), headObs = titulo && titulo.closest(".head");
  if (headObs) {
    const ajustar = () => { const c = ceja(titulo.textContent.trim() === "Explorador de series" ? "Datos" : "Panorama"); if (headObs.dataset.ceja !== c) headObs.dataset.ceja = c; };
    new MutationObserver(ajustar).observe(titulo, { childList: true, characterData: true, subtree: true });
    ajustar();
  }
})();
