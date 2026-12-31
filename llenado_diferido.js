/* llenado_diferido.js · v65: listas ocultas que se llenan después de cargar la página.
   Algunos selectores guardan el valor que eligen otros controles visibles (los buscadores de series de app14.js, las casillas
   de regresores de app16.js) y tienen cientos o miles de opciones que nadie ve. Armarlas al abrir costaba más de un décimo del
   arranque en un celular. Con este módulo la página abre con lo mínimo (la opción elegida) y la lista completa se arma:
     · en reposo, después del evento «load», de a una lista por vez;
     · antes, si algún código la consulta con querySelector o querySelectorAll (por ejemplo, al registrar una fórmula propia);
     · o cuando se pide con completar(el), completarEn(raiz) o completarTodo() (por ejemplo, al guardar o restaurar un trabajo).
   Mientras tanto se comporta igual que la lista completa para quien la usa:
     · seleccion(el, html, {inicial, admite}): un <select>. Asignar .value a un valor que la lista completa tendría agrega esa
       opción y la elige; un valor que no tendría deja el selector vacío, igual que antes.
     · casillas(el, html, {orden, etiquetas}): un contenedor de casillas. marcar(el, claves) marca esas casillas y desmarca las
       demás; «input:checked» se responde sin armar la lista, porque solo hay marcadas las que se marcaron; al completarla, cada
       casilla queda en el mismo lugar que tenía en la lista completa, con su estado.
   La lista completa es exactamente el HTML que se armaba antes, calculado al abrir (es texto: lo caro es convertirlo en nodos). */
(function (root) {
  "use strict";
  if (!root.document) return;
  const pend = new Map();          // elemento → función que lo completa
  const PSEL = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  const QS = Element.prototype.querySelector, QSA = Element.prototype.querySelectorAll;
  let programado = false;

  function programar() {
    if (programado) return;
    programado = true;
    const ric = root.requestIdleCallback ? (f, o) => root.requestIdleCallback(f, o) : f => setTimeout(() => f({ timeRemaining: () => 10, didTimeout: true }), 60);
    const paso = d => {
      for (const el of [...pend.keys()]) { completar(el); if (!d || d.timeRemaining() < 6) break; }   // al menos una lista por turno
      if (pend.size) ric(paso, { timeout: 1000 });
    };
    const empezar = () => ric(paso, { timeout: 1500 });
    if (document.readyState === "complete") empezar(); else root.addEventListener("load", empezar, { once: true });
  }
  function consultas(el, exento) {
    el.querySelector = function (s) { if (pend.has(this) && s !== exento) completar(this); return QS.call(this, s); };
    el.querySelectorAll = function (s) { if (pend.has(this) && s !== exento) completar(this); return QSA.call(this, s); };
  }
  function soltar(el) { delete el.querySelector; delete el.querySelectorAll; delete el.value; pend.delete(el); }
  function completar(el) { const f = pend.get(el); if (f) { soltar(el); f(); } }

  function seleccion(el, html, o) {
    if (!el) return;
    el.innerHTML = o.inicial || "";
    Object.defineProperty(el, "value", {
      configurable: true, enumerable: true,
      get() { return PSEL.get.call(this); },
      set(v) {
        v = String(v);
        if (v !== "" && o.admite(v) && !QS.call(this, 'option[value="' + CSS.escape(v) + '"]')) this.add(new Option(o.texto(v), v));
        PSEL.set.call(this, v);
      }
    });
    consultas(el, null);
    pend.set(el, () => {
      const v = PSEL.get.call(el), antes = [...el.options];
      el.innerHTML = html;
      const hay = new Set([...el.options].map(op => op.value));
      antes.filter(op => !hay.has(op.value)).forEach(op => el.add(op));   // las que agregó otro código y la lista no trae
      PSEL.set.call(el, v);
    });
    programar();
  }

  function casillas(el, html, o) {
    if (!el) return;
    const pos = new Map(o.orden.map((k, i) => [k, i]));
    el.innerHTML = "";
    el._llenado = { pos, etiquetas: o.etiquetas };
    consultas(el, "input:checked");
    pend.set(el, () => {
      const t = document.createElement("template"); t.innerHTML = html;
      const por = new Map(); for (const i of t.content.querySelectorAll("input")) if (!por.has(i.value)) por.set(i.value, i);
      const extra = [];
      for (const lab of [...el.children]) {
        const i = lab.querySelector("input"), d = i && por.get(i.value);
        if (d) d.parentElement.replaceWith(lab); else extra.push(lab);
      }
      el.replaceChildren(t.content, ...extra);
      delete el._llenado;
    });
    programar();
  }
  // marca las casillas de «claves» y desmarca las demás, como recorrer todas las casillas de la lista completa
  function marcar(el, claves) {
    if (!el) return;
    if (!pend.has(el)) { QSA.call(el, "input").forEach(i => { i.checked = claves.includes(i.value); }); return; }
    const { pos, etiquetas } = el._llenado;
    QSA.call(el, "input").forEach(i => { i.checked = claves.includes(i.value); });
    for (const k of claves) {
      if (!pos.has(k) || QS.call(el, 'input[value="' + CSS.escape(k) + '"]')) continue;
      const t = document.createElement("template"); t.innerHTML = etiquetas[pos.get(k)];
      const lab = t.content.firstElementChild; lab.querySelector("input").checked = true;
      const sig = [...el.children].find(x => { const i = x.querySelector("input"); return i && (pos.get(i.value) ?? Infinity) > pos.get(k); });
      el.insertBefore(lab, sig || null);
    }
  }
  const completarEn = raiz => { for (const el of [...pend.keys()]) if (!raiz || raiz.contains(el)) completar(el); };

  root.ECO_LLENADO = { seleccion, casillas, marcar, completar, completarEn, completarTodo: () => completarEn(null), pendientes: () => [...pend.keys()].map(e => e.id) };
})(typeof window !== "undefined" ? window : globalThis);
