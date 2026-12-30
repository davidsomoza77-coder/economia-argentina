/* v34 · Identidad visual y menú de 7 secciones.
   Cada encabezado de sección lleva la ceja «Economía Argentina / <sección del menú>». «Análisis» reúne Econometría y
   Microdatos EPH, y «Mis trabajos» reúne Informes y Proyectos: las dos partes conservan sus rutas (los enlaces, proyectos
   guardados y pruebas no cambian) y se alternan con pestañas debajo del encabezado. */
(function () {
  "use strict";
  const nav = document.getElementById("nav");
  if (!nav) return;
  const PARTE = { "#econometria": "Econometría", "#microdatos": "Microdatos EPH", "#informes": "Informes", "#proyectos": "Guardados" };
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
  // v34.2: todas las tarjetas con el mismo armado. Si una tarjeta muestra un indicador con serie (lo reconoce por su nombre),
  // suma el minigráfico y el pie con período, fuente y enlace a la serie, igual que las del Panorama.
  const MAPA = [[/^Inflación mensual/, "infm"], [/^Actividad \(EMAE\)/, "emaea"], [/^Desocupaci/, "desoc"], [/^Pobreza/, "pob"], [/^Reservas brutas/, "res"],
    [/^Riesgo país/, "embi"], [/^Tipo de cambio real/, "itcrm"], [/^Resultado primario/, "rprimp"], [/^Resultado financiero/, "rfinp"], [/^Recaudación total/, "recp"],
    [/^Salario real registrado/, "salra"], [/^Asalariados privados registrados/, "sipa"], [/^PIB nominal/, "pib"], [/^Crecimiento económico/, "pibra"], [/^PIB en dólares/, "pibusd"], [/^PIB per cápita/, "pibpc"],
    [/^PIB real/, "pibra"], [/^M2 privado/, "m2pr"], [/^Préstamos en pesos/, "prestr"], [/^Depósitos privados en dólares/, "depu"], [/^Último REM a 12/, "rem12"], [/^Hogares \(UTDT\)/, "utdt"]];
  const A = window.APP || {}, SR = A.SR;
  const mejorar = t => {
    if (!A.sparkIndicador || t.closest("#coyTiles")) return;
    const l = t.querySelector(".l"), v = t.querySelector(".v"); if (!l || !v) return;
    const hit = MAPA.find(([re]) => re.test(l.textContent.trim())), k = hit && hit[1];
    if (!k || (k !== "pob" && !(SR && SR.S[k]))) return;
    if (!t.querySelector(".spark")) { const sp = A.sparkIndicador(k); if (sp) { const fila = document.createElement("div"); fila.className = "vfila"; v.before(fila); fila.append(v); fila.insertAdjacentHTML("beforeend", sp); } }
    if (!t.querySelector(".pie,.pie-diario") && !t.hasAttribute("data-riesgo-diario") && A.pieIndicador) {
      t.insertAdjacentHTML("beforeend", A.pieIndicador(k));
      const b = t.querySelector(".pie [data-indicador]"); if (b) b.onclick = () => k === "pob" ? (location.hash = "#microdatos/pob") : A.abrirSerie && A.abrirSerie(k);
    }
  };
  const revisar = raiz => (raiz.querySelectorAll ? raiz.querySelectorAll(".tile") : []).forEach(mejorar);
  let pend = false;
  new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; revisar(document); }); }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
  revisar(document);
  // Lema con la cantidad de series del catálogo completo (se redondea hacia abajo a la centena)
  // v57: el lema del menú lateral se fue con el menú; queda la cifra de la portada
  const lema = document.getElementById("lemaSeries") || document.getElementById("porSeries");
  const ponerLema = () => { const api = A.masivo && A.masivo.api; if (!api || !api.manifest || !lema) return false;
    api.manifest().then(m => { const n = Math.floor((+m.series || 0) / 100) * 100; if (n > 1000) { if (lema.id === "lemaSeries") lema.textContent = "Más de " + n.toLocaleString("es-AR") + " series, con actualización diaria"; const ps = document.getElementById("porSeries"); if (ps) ps.textContent = "Más de " + n.toLocaleString("es-AR") + " series económicas de fuentes oficiales"; } }).catch(() => {}); return true; };
  if (!ponerLema()) setTimeout(ponerLema, 2500);
  // Panorama y Datos comparten la sección del observatorio: la ceja sigue al título visible
  const titulo = document.getElementById("obsTitle"), headObs = titulo && titulo.closest(".head");
  if (headObs) {
    const ajustar = () => { const c = ceja(titulo.textContent.trim() === "Explorador de series" ? "Datos" : "Panorama"); if (headObs.dataset.ceja !== c) headObs.dataset.ceja = c; };
    new MutationObserver(ajustar).observe(titulo, { childList: true, characterData: true, subtree: true });
    ajustar();
  }
})();
