/* v33 · Una sola Econometría de series de tiempo.
   La vista de regresión tenía dos estimadores completos uno debajo del otro: el de las especificaciones
   armadas (traspaso, Phillips…) y el que acepta cualquier serie del catálogo con su frecuencia original.
   Ahora se elige con qué series trabajar y se ve un solo estimador por vez. Los dos usan el mismo E.ols. */
(function () {
  "use strict";
  const host = document.getElementById("ecoTs"), card = document.getElementById("masivoMco");
  if (!host || !card) return;
  const A = window.APP || (window.APP = {});
  const bar = document.createElement("div");
  bar.className = "ecoModo"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Series del modelo");
  bar.innerHTML = '<span class="small mute">Series del modelo</span>' +
    '<button type="button" data-modo="armadas" aria-pressed="true">Especificaciones armadas y series principales</button>' +
    '<button type="button" data-modo="catalogo" aria-pressed="false">Cualquier serie del catálogo</button>' +
    '<p class="small mute" id="ecoModoNota" style="margin:4px 0 0;flex-basis:100%"></p>';
  host.prepend(bar);
  const NOTA = {
    armadas: "Modelos listos (traspaso, Phillips, salarios…) o una especificación propia con las series principales, con rezagos, diagnósticos y pronóstico.",
    catalogo: "Elegí la dependiente y hasta seis regresores entre todas las series, en su frecuencia original. También MCO con instrumentos, VAR, ARDL y FGLS."
  };
  function modo(m) {
    m = m === "catalogo" ? "catalogo" : "armadas";
    host.classList.toggle("modo-catalogo", m === "catalogo");
    bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.modo === m)));
    document.getElementById("ecoModoNota").textContent = NOTA[m];
    if (m === "armadas") requestAnimationFrame(() => A.CH?.tsChart?.resize?.());
    return m;
  }
  A.ecoModo = modo;
  bar.addEventListener("click", e => { const b = e.target.closest("button[data-modo]"); if (b) modo(b.dataset.modo); });
  // cualquier camino que lleve al estimador del catálogo (Explorador, constructor EPH, guías) abre ese modo
  card.addEventListener("focusin", () => modo("catalogo"));
  const st = document.createElement("style");
  st.textContent = ".ecoModo{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 4px}" +
    ".ecoModo button{min-height:40px;border:1px solid var(--line);background:var(--panel);color:inherit;border-radius:20px;padding:6px 14px;cursor:pointer;font:inherit;font-size:14px}" +
    ".ecoModo button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}" +
    "#ecoTs:not(.modo-catalogo)>#masivoMco{display:none}#ecoTs.modo-catalogo>:not(#masivoMco):not(.ecoModo){display:none}";
  document.head.appendChild(st);
  modo("armadas");
})();
