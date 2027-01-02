// ayuda_contextual.js · v84 · botones de ayuda (?) junto a los controles.
// Un solo componente para toda la plataforma y todos los textos en un solo lugar (AYUDAS, abajo). Cada botón abre un recuadro con
// la explicación: se abre al tocarlo (no al pasar el mouse), con el teclado (Enter o Espacio) y se cierra con Escape, con «Cerrar»,
// tocando afuera o volviendo a tocar el botón; al cerrar, el foco vuelve al botón. Lo que cambia la lectura de un dato (fecha,
// unidad, universo, fuente, advertencias) sigue a la vista: acá va lo que es manual de uso (cómo se calcula, para qué sirve).
// Cuando una ayuda reemplaza una nota que antes estaba siempre a la vista, la nota se oculta y su texto queda en el recuadro.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const etiqueta = id => { const el = $(id); return el ? el.closest("label") : null; };
  const filaCm = texto => [...document.querySelectorAll("#cmCfg .cmFila > .cmEt")].find(e => e.firstChild && e.firstChild.nodeType === 3 && e.firstChild.textContent.trim() === texto) || null;

  /* ---------- textos: cada entrada dice dónde va el botón (ancla), el título, la explicación y, si corresponde, qué nota reemplaza ---------- */
  const AYUDAS = [
    // Datos · comparador
    { k: "xp-tr", ancla: () => etiqueta("xpTr"), t: "Aplicar a todas", x: "Aplica la misma transformación a todas las series del comparador. Después se puede cambiar cada una en su fila. Nivel es el dato publicado; las variaciones se calculan después de llevar la serie a la frecuencia común." },
    { k: "xp-fq", ancla: () => etiqueta("xpFq"), t: "Frecuencia común", x: "Todas las series se llevan a la misma frecuencia antes de compararlas. Si alguna es trimestral, todo se muestra trimestral con la regla de cada serie (promedio, suma o fin de período). Nunca se inventan meses intermedios." },
    { k: "xp-esc", ancla: () => etiqueta("xpEsc"), t: "Escalas", x: "«Tasas y niveles en paneles separados» arma cada panel con hasta dos unidades. «Todo en un gráfico» junta un nivel y una tasa, cada uno en su eje; en automático la tasa va en barras y el nivel en línea. «Un solo eje» solo vale si todas las series tienen la misma unidad, por ejemplo llevadas a base 100." },
    { k: "xp-log", ancla: () => etiqueta("xpLog"), t: "Escala logarítmica", x: "La misma distancia vertical representa la misma variación porcentual: sirve para series que crecen mucho, como los precios o el tipo de cambio en períodos largos. Se aplica solo a los ejes con todos los valores positivos y sin barras; debajo de la casilla se dice qué escala quedó en cada eje." },
    { k: "xp-hist", ancla: () => etiqueta("xpHist"), t: "Historia empalmada", x: "Antes del comienzo de la serie actual, la prolonga con fuentes anteriores empalmadas. Los tramos, las fuentes y la forma del empalme están en la ficha de cada serie." },
    { k: "xp-comb", ancla: () => { const c = $("xpComb"); return c && c.querySelector(":scope > span"); }, t: "Nueva serie con las elegidas", x: "Crea una serie a partir de dos de las elegidas: cociente, brecha porcentual ((A / B − 1) × 100), diferencia, suma o producto. El motor de fórmulas controla las unidades y la frecuencia. La serie queda en «Mis fórmulas» de este navegador y se puede usar en Análisis." },
    // Análisis · regresión con series
    { k: "cm-frec", ancla: () => etiqueta("cmFrec"), t: "Frecuencia común", x: "Cada serie se transforma, se lleva a la frecuencia común con la regla indicada (nunca a una frecuencia mayor) y se usan los períodos con datos en todas las que entran al modelo.",
      reemplaza: () => { const a = etiqueta("cmFrec"), w = a && a.closest("aside"); return w ? [...w.querySelectorAll("p.small.mute")].find(p => /^Cada serie se transforma/.test(p.textContent)) : null; } },
    { k: "cm-exp", ancla: () => filaCm("Explicativas"), t: "Explicativas y rezagos", x: "Marcá las series que entran como explicativas. En el recuadro de cada una se eligen los rezagos: 0 es el período actual, «0-3» suma del actual al tercero anterior y «0,3,6» elige períodos sueltos.",
      reemplaza: () => { const f = filaCm("Explicativas"); return f ? [...f.parentElement.querySelectorAll("p.small.mute")].find(p => /^Rezagos: 0 es el período actual/.test(p.textContent)) : null; } },
    { k: "cm-ylag", ancla: () => filaCm("Rezagos de Y"), t: "Rezagos de Y", x: "Suma la dependiente rezagada como explicativa, para captar la inercia. Con rezagos de Y, el efecto de largo plazo de cada explicativa es mayor que su coeficiente.",
      reemplaza: () => { const f = filaCm("Rezagos de Y"); return f ? [...f.parentElement.querySelectorAll("span.small.mute")].find(p => /dependiente rezagada/.test(p.textContent)) : null; } },
    { k: "cm-dum", ancla: () => filaCm("Dummies"), t: "Dummies", x: "Pulso: 1 en un período o un tramo y 0 en el resto. Escalón: 1 desde una fecha en adelante. Quiebre de tendencia: la pendiente cambia desde una fecha. Tendencia lineal: 1, 2, 3… Estacionales: una dummy por mes o trimestre (menos uno)." },
    { k: "cm-se", ancla: () => filaCm("Constante y errores"), t: "Errores estándar", x: "HAC (Newey-West) corrige los errores estándar por heterocedasticidad y autocorrelación: es lo recomendado en series de tiempo, y los rezagos se eligen solos si se deja «automático». Los robustos (HC1 a HC3) corrigen solo la heterocedasticidad. Los clásicos suponen residuos independientes y de varianza constante. Los coeficientes son los mismos en todos los casos; cambian los errores, los valores p y los intervalos." },
    // Empleo e ingresos
    { k: "md-q", ancla: () => etiqueta("mdQ"), t: "Trimestre", x: "Base de la EPH que se usa para el cálculo. Las del último año y medio viajan con la página; las anteriores, desde el 2T2016, se bajan al elegirlas y se verifica su huella." },
    { k: "md-cmp", ancla: () => etiqueta("mdCmp"), t: "Comparar con", x: "Calcula lo mismo con otra base y muestra la diferencia en puntos porcentuales en cada tarjeta y en la tabla por grupo. Las dos bases usan el mismo universo y los mismos filtros." },
    { k: "md-w", ancla: () => etiqueta("mdW"), t: "Ponderación de ingresos", x: "PONDIIO es el ponderador que el INDEC publica para los ingresos: corrige que parte de los encuestados no declare cuánto gana. PONDERA es el ponderador general de la encuesta; con ingresos, sesga los resultados hacia quienes sí responden." },
    // Mercados
    { k: "dv-auto", ancla: () => etiqueta("dvAuto"), t: "Consulta en vivo", x: "Con la casilla marcada, al abrir la página tu navegador pide una sola vez las cotizaciones a DolarApi; después, solo cuando tocás «Actualizar». Si la consulta falla, se muestra la foto de la última actualización automática, identificada como copia de respaldo." }
  ];

  /* ---------- recuadro único ---------- */
  let pop = null, abierto = null;
  function crearPop() {
    pop = document.createElement("div"); pop.id = "ayuPop"; pop.className = "ayu-pop"; pop.hidden = true; pop.tabIndex = -1;
    pop.setAttribute("role", "dialog"); pop.setAttribute("aria-modal", "false"); pop.setAttribute("aria-labelledby", "ayuPopT");
    pop.innerHTML = '<p class="ayu-t" id="ayuPopT"></p><p class="ayu-x" id="ayuPopX"></p><button type="button" class="lnk ayu-cerrar">Cerrar</button>';
    document.body.append(pop);
    pop.querySelector(".ayu-cerrar").addEventListener("click", () => cerrar(true));
    pop.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); cerrar(true); } });
    pop.addEventListener("focusout", e => { if (abierto && !pop.contains(e.relatedTarget) && e.relatedTarget !== abierto) cerrar(false); });
  }
  function ubicar() {
    if (!abierto || pop.hidden) return;
    const r = abierto.getBoundingClientRect(), w = Math.min(340, innerWidth - 24);
    pop.style.width = w + "px";
    let x = r.left + window.scrollX - 8; x = Math.max(window.scrollX + 12, Math.min(x, window.scrollX + innerWidth - w - 12));
    pop.style.left = x + "px"; pop.style.top = (r.bottom + window.scrollY + 6) + "px";
  }
  function abrir(btn) {
    if (!pop) crearPop();
    if (abierto === btn) { cerrar(true); return; }
    if (abierto) cerrar(false);
    const a = AYUDAS.find(z => z.k === btn.dataset.ayuda); if (!a) return;
    $("ayuPopT").textContent = a.t; $("ayuPopX").textContent = a.x;
    abierto = btn; btn.setAttribute("aria-expanded", "true"); pop.hidden = false; ubicar(); pop.focus({ preventScroll: true });
  }
  function cerrar(volver) {
    if (!pop || !abierto) return;
    const b = abierto; abierto = null; pop.hidden = true; b.setAttribute("aria-expanded", "false");
    if (volver && b.isConnected) b.focus({ preventScroll: true });
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button.ayu-btn");
    if (b) { e.preventDefault(); e.stopPropagation(); abrir(b); return; }
    if (abierto && pop && !pop.contains(e.target)) cerrar(false);
  }, true);
  addEventListener("resize", ubicar); addEventListener("hashchange", () => cerrar(false));

  /* ---------- montaje: se agrega el botón donde falte (los controles que se redibujan lo reciben de nuevo) ---------- */
  function montar() {
    for (const a of AYUDAS) {
      let el = null; try { el = a.ancla(); } catch (_) { el = null; }
      if (!el || el.querySelector(":scope > .ayu-btn[data-ayuda='" + a.k + "'], :scope > .ayu-rot > .ayu-btn[data-ayuda='" + a.k + "']")) continue;
      const b = document.createElement("button"); b.type = "button"; b.className = "ayu-btn"; b.dataset.ayuda = a.k;
      b.setAttribute("aria-label", "Ayuda: " + a.t); b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", "ayuPop"); b.textContent = "?";
      // en un rótulo, el botón va después del texto (antes del control); en los demás casos, al final del elemento
      const txt = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
      if (el.tagName === "LABEL" && txt) {   // rótulo y botón en la misma línea; el nombre del control sigue siendo solo el rótulo
        const r = document.createElement("span"), t = document.createElement("span"); r.className = "ayu-rot"; t.className = "ayu-txt"; t.id = "ayuTxt-" + a.k;
        txt.before(r); t.append(txt); r.append(t, b);
        const c = el.querySelector("select, input, textarea"); if (c && !c.hasAttribute("aria-label") && !c.hasAttribute("aria-labelledby")) c.setAttribute("aria-labelledby", t.id);
      }
      else el.append(b);
      if (a.reemplaza) { let n = null; try { n = a.reemplaza(); } catch (_) { n = null; } if (n) { n.hidden = true; n.dataset.ayudaReemplazada = a.k; } }
    }
  }
  // con un montaje pendiente no se reprograma (la página cambia seguido y un retardo que se reinicia nunca llegaría a correr)
  let tm = 0; const luego = (ms = 250) => { if (tm) return; tm = setTimeout(() => { tm = 0; montar(); }, ms); };
  const main = document.querySelector("main");
  if (main) new MutationObserver(ms => { if (ms.some(m => !(m.target.closest && m.target.closest(".ayu-pop")))) luego(); }).observe(main, { childList: true, subtree: true });
  addEventListener("load", () => luego(0)); addEventListener("hashchange", () => luego(300)); luego(0);
  window.ECO_AYUDA = { AYUDAS, montar, abrir, cerrar };
})();
