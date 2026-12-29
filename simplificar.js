// simplificar.js · v50 (prueba en tres herramientas de Análisis): menos controles a la vista, sin quitar ninguno.
// · Dos columnas en escritorio: controles a la izquierda (fijos al desplazarse) y el resultado a la derecha, a la vista desde el inicio.
// · Esencial y avanzado: quedan a la vista los controles que definen el análisis; el resto va a «Opciones avanzadas», que dice
//   cuántas hay y cuántas cambiaste, para que nada quede escondido sin aviso.
// · Variantes del método: las herramientas secundarias del mismo método (cortes repetidos, efectos fijos y aleatorios, panel 2 × 2)
//   bajan a «Variantes del método», plegadas, debajo del resultado.
// Los controles no se reemplazan ni se reescriben: solo se reubican, así el código que los usa sigue igual.
(() => {
  const $ = id => document.getElementById(id);
  const HERR = {
    ecoTs: {
      avanzadas: ["tsFq", "tsFqInfo", "tsXt", "tsL", "tsYlag", "tsSe", "tsBgLabel", "tsBgRange", "tsHist"],
      rebase: ["tsPreset"]
    },
    ecoDid: {
      variantes: [{ ancla: "dcPre", titulo: "Cortes transversales repetidos de la EPH", breve: "Contraste entre dos cortes independientes de la encuesta, por grupos regionales, sexo y edad." }]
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

  function avanzadas(g, cfg) {
    const ctl = g.querySelector(":scope > .ctl"); if (!ctl || ctl.querySelector(":scope > .ctl-avz")) return;
    // la nota del historial empalmado (un párrafo con enlace al final de los controles) también es una opción avanzada
    const hist = [...ctl.querySelectorAll(":scope > p.small")].find(p => p.querySelector("a, button")); if (hist && !hist.id) hist.id = "tsHist";
    const items = cfg.avanzadas.map(id => hijoDe(ctl, $(id))).filter((x, i, a) => x && a.indexOf(x) === i);
    if (!items.length) return;
    // en celular, el pliegue «Más supuestos» de la v46 deja de hacer falta: lo esencial queda fijo y lo demás va en «Opciones avanzadas»
    const mas = ctl.querySelector(":scope > .ctl-mas"); if (mas) mas.remove(); ctl.classList.remove("mas-abiertos"); ctl.classList.add("con-fijas");
    const caja = document.createElement("div"); caja.className = "ctl-avz"; caja.id = g.id + "Avz"; caja.hidden = true;
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "ctl-avz-btn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", caja.id);
    items[0].before(btn); btn.after(caja); items.forEach(x => caja.append(x));
    [...ctl.children].forEach(c => { if (c.matches("label, .two, div") && c !== caja) c.classList.add("ctl-fija"); });
    const ctrls = () => [...caja.querySelectorAll("input, select, textarea")].filter(e => e.type !== "hidden" && !e.classList.contains("rng-num"));
    let base = new Map();
    const fijarBase = () => { base = new Map(ctrls().map(e => [e, valor(e)])); pintar(); };
    const cambiadas = () => ctrls().filter(e => base.has(e) && base.get(e) !== valor(e)).length;
    const pintar = () => {
      const n = ctrls().filter(e => !e.closest("[hidden]:not(.ctl-avz)")).length, c = cambiadas(), ab = !caja.hidden;
      btn.innerHTML = `<span>${ab ? "Ocultar opciones avanzadas" : "Opciones avanzadas"}</span><small>${n} opciones${c ? ` · ${c} ${c === 1 ? "cambiada" : "cambiadas"}` : ""}</small>`;
      btn.classList.toggle("con-cambios", c > 0);
    };
    btn.addEventListener("click", () => { caja.hidden = !caja.hidden; btn.setAttribute("aria-expanded", String(!caja.hidden)); pintar(); });
    caja.addEventListener("input", pintar); caja.addEventListener("change", pintar);
    // al elegir otra especificación armada, sus valores pasan a ser la referencia
    (cfg.rebase || []).forEach(id => { const r = $(id); if (r) r.addEventListener("change", () => setTimeout(fijarBase, 250)); });
    g.addEventListener("click", e => { if (e.target.closest(".ecoModo")) setTimeout(fijarBase, 250); });
    setTimeout(fijarBase, 300);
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

  function montar() {
    let alguna = false;
    for (const [id, cfg] of Object.entries(HERR)) {
      const g = $(id); if (!g) continue;
      const ctl = g.querySelector(":scope > .ctl"); if (!ctl || !ctl.dataset.ux45) continue;   // se espera a que app27 arme los controles
      if (!g.dataset.ux50) { g.dataset.ux50 = "1"; g.classList.add("dos-col"); }
      if (cfg.avanzadas) avanzadas(g, cfg);
      if (cfg.variantes) variantes(g, cfg);
      if (!g.hidden && g.offsetParent) alguna = true;
    }
    const eco = $("econometria"); if (eco) eco.classList.toggle("con-dos-col", alguna);
  }
  const luego = () => setTimeout(montar, 150);
  window.addEventListener("load", luego); window.addEventListener("hashchange", luego);
  document.addEventListener("click", e => { if (e.target.closest("#econometria .sub, #ecoMet, #ecoTabs")) luego(); });
  document.addEventListener("change", e => { if (e.target.id === "ecoMet" || e.target.id === "ecoMenu") luego(); });
  luego();
  window.ECO_SIMPLE = { HERR, montar };
})();
