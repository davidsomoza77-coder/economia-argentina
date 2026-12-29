// breves.js · v49: descripción breve (hasta dos líneas) con «Más detalles» para los textos descriptivos largos.
// Alcance acordado con la dirección del proyecto: las descripciones de gráficos y las introducciones de módulos, modelos y
// herramientas que ocupan 3 líneas o más y tienen más de una oración. Las interpretaciones de resultados quedan siempre a la vista.
// El texto original no se mueve ni se reescribe: solo se oculta hasta que se pide el detalle, así el código que lo actualiza
// (fechas, pesos del control sintético, eventos de acciones) sigue funcionando igual. Al imprimir se muestra completo.
(() => {
  // en: dónde buscar · empieza: comienzo fijo del texto, para distinguir párrafos del mismo contenedor ·
  // breve: la descripción breve · primera: usar la primera oración del propio texto (textos que cambian con cada caso)
  const BREVES = [
    // Panorama
    { en: "#pbiMsg p", empieza: "INDEC publica el PIB", breve: "El PIB de cada trimestre se compara con el mismo trimestre del año anterior; el PIB de un año es el promedio de sus 4 trimestres." },
    { en: "#fmN1", breve: "Resultado primario y financiero del Sector Público Nacional en base caja, acumulado en 12 meses, con un punto por trimestre." },
    { en: "#fmN6", breve: "Capital e intereses que la Administración Central tiene que pagar cada año, en millones de dólares." },
    { en: "#observatorio .note", empieza: "Intereses que el Banco Central pagó", breve: "Intereses que pagó el Banco Central por sus pasivos en pesos, acumulados en 12 meses, en % del PIB." },
    { en: "#fmMsg p", empieza: "Todo está en términos reales", breve: "Los montos se muestran sin el efecto de la inflación y acumulados en 12 meses, para suavizar la estacionalidad." },
    { en: "#observatorio .note", empieza: "Riesgo país: EMBI de JP Morgan en puntos básicos al cierre", breve: "Riesgo país en puntos básicos y reservas brutas del BCRA en miles de millones de dólares, al cierre de cada mes." },
    { en: "#fmMsg p", empieza: "El dinero, los préstamos y los depósitos", breve: "Las series en pesos se muestran sin el efecto de la inflación; las del sector externo, en dólares corrientes." },
    { en: "#regIntro", breve: "Compara cada región y cada provincia con el promedio nacional en desocupación, inflación, pobreza, consumo y empleo." },
    { en: "#provActN", breve: "Ventas en supermercados de cada provincia en los últimos 3 meses, frente a los mismos meses del año anterior y sin el efecto de la inflación." },
    // Mercados
    { en: "#moC1N", breve: "Cierre diario del MSCI MERVAL en pesos y en dólares contado con liquidación, desde que la plataforma lo registra." },
    { en: "#finanzas .note", empieza: "Son bonos cero cupón", breve: "Tasa de cada LECAP y BONCAP según su plazo, con una curva ajustada dentro del rango de plazos que tiene bonos." },
    { en: "#acEventos", breve: "Los precios se ajustan por divisiones de acciones; el detalle lista cada evento y los saltos de precio sin confirmar." },
    { en: "#finanzas .note", empieza: "Carry teórico bruto", breve: "Rendimiento en dólares de un mes de pesos a tasa BADLAR." },
    // Empleo e ingresos
    { en: "#microdatos .head p", empieza: "Mercado laboral, ingresos y pobreza", breve: "Mercado laboral, ingresos y pobreza calculados con los microdatos de la EPH, para el trimestre, la región y el grupo que elijas." },
    { en: "#pbMsg p", empieza: "El cálculo replica el método", breve: "La pobreza se calcula con el método del INDEC sobre los microdatos de la EPH; el detalle explica la diferencia con el dato oficial." },
    // Análisis
    { en: "#econometria .head p", empieza: "Herramientas para estimar", breve: "Herramientas para estimar relaciones entre variables con datos oficiales o propios, con los diagnósticos de cada modelo a la vista." },
    { en: "#cfCasoTxt", primera: true, max: 80 },
    { en: "#didSynN", breve: "Compara los aglomerados tratados con un control sintético, armado con aglomerados no tratados que imitan su evolución previa." },
    // Simulación
    { en: "#modelos .head p", empieza: "El simulador de políticas", breve: "Simulaciones con datos reales y modelos teóricos con parámetros que elegís vos, para ver qué cambia con cada supuesto." },
    { en: "#mod-sim p.msg", empieza: "Parte de datos reales", breve: "Parte de las expectativas del mercado y de traspasos estimados con datos oficiales, y muestra qué implica cada supuesto. No es un pronóstico." },
    { en: "#mod-deu p.msg", empieza: "Proyección condicional", breve: "Proyecta la deuda desde los datos observados con los supuestos que elegís a la izquierda. No es un pronóstico." },
    { en: "#pbNote", breve: "Montos en pesos del trimestre elegido; el alcance y el costo se estiman con la EPH y se extienden al total del país." },
    { en: "#mod-pf p.msg", empieza: "Muestra cómo la diversificación", breve: "Frontera eficiente y recta del mercado de capitales con tres activos (plazo fijo, dólar y acciones)." },
    { en: "#mod-dd p.msg", empieza: "Modelo teórico de Diamond", breve: "Modelo de Diamond y Dybvig sobre por qué un banco solvente puede sufrir una corrida y cómo la evita un seguro de depósitos." },
    { en: "#mod-st p.msg", empieza: "Ejercicio con un balance", breve: "Prueba de estrés sobre un balance bancario estilizado, que mide cuánto capital y liquidez quedan ante mora y retiro de depósitos." },
    { en: "#mod-tri p.msg", empieza: "Todas las variantes son", breve: "Un mismo sistema de ecuaciones con parámetros distintos según cada tradición, para comparar la respuesta a un mismo shock." },
    // Empresas
    { en: "#empresas .head p", empieza: "Dos herramientas para tu empresa", breve: "Presupuesto mensual bajo escenarios de dólar e inflación y valuación por flujo de fondos. Todo se calcula en tu navegador." },
    // Pie de página
    { en: "#pieDatos", breve: "Datos del INDEC, el BCRA, datos.gob.ar, ArgentinaDatos, FRED y proveedores de mercado." }
  ];
  const MAX = 160;
  const primera = (t, max) => { const o = t.split(/(?<=[.?!])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/); let r = o[0]; for (let i = 1; i < o.length && (r + " " + o[i]).length <= (max || MAX); i++) r += " " + o[i]; return r; };

  function boton(txt, abierto) {
    const b = document.createElement("button"); b.type = "button"; b.className = "mas-det"; b.textContent = txt; b.setAttribute("aria-expanded", abierto ? "true" : "false"); return b;
  }
  function abrir(el) {
    el.$abierto = true; el.classList.add("det-abierto"); if (el.$breve) el.$breve.classList.add("breve-oculta");
    const m = boton("Menos detalles", true); m.classList.add("menos-det"); m.$obj = el; el.after(m);
    m.addEventListener("click", () => cerrar(el)); m.focus({ preventScroll: true });
  }
  function cerrar(el) {
    el.$abierto = false; el.classList.remove("det-abierto");
    const m = el.nextElementSibling; if (m && m.classList.contains("menos-det")) m.remove();
    if (el.$breve) { el.$breve.classList.remove("breve-oculta"); const b = el.$breve.querySelector(".mas-det"); if (b) b.focus({ preventScroll: true }); }
  }
  function textoBreve(el, r) { return r.primera ? primera(el.textContent.trim(), r.max) : r.breve; }
  function armar(el, r) {
    const tb = textoBreve(el, r); if (!tb || tb.length >= el.textContent.trim().length - 10) return;   // si el texto ya es breve, no se pliega
    const b = document.createElement(el.tagName === "SPAN" ? "span" : "p");
    b.className = (el.className || "").replace(/\b(det-plegado|det-abierto)\b/g, "").trim() + " breve";
    const t = document.createElement("span"); t.className = "breve-txt"; t.textContent = tb;
    const mas = boton("Más detalles", false); mas.addEventListener("click", () => abrir(el));
    b.append(t, mas); b.$obj = el; el.before(b); el.$breve = b; el.$regla = r;
    el.classList.add("det-plegado"); if (el.$abierto) abrir(el);
  }
  function procesar() {
    // se descartan las breves cuyo texto original desapareció o cambió de lugar
    document.querySelectorAll(".breve").forEach(b => { const el = b.$obj; if (!el || !el.isConnected || el.previousElementSibling !== b) b.remove(); });
    document.querySelectorAll(".menos-det").forEach(m => { const el = m.$obj; if (!el || !el.isConnected || el.nextElementSibling !== m || !el.$abierto) m.remove(); });
    for (const r of BREVES) document.querySelectorAll(r.en).forEach(el => {
      if (el.classList.contains("breve") || el.closest(".breve")) return;
      const txt = el.textContent.trim();
      const vale = txt && (!r.empieza || txt.startsWith(r.empieza));
      const tiene = el.$breve && el.$breve.isConnected && el.previousElementSibling === el.$breve;
      if (!vale) {   // solo se deshace lo que armó esta misma regla (otra regla puede corresponder a este elemento)
        if (el.$regla === r) { if (tiene) el.$breve.remove(); el.$breve = null; el.$regla = null; el.classList.remove("det-plegado", "det-abierto"); }
        return;
      }
      if (el.$regla && el.$regla !== r && tiene) return;
      if (tiene) {
        el.classList.add("det-plegado"); if (el.$abierto) el.classList.add("det-abierto");
        if (r.primera) { const s = el.$breve.querySelector(".breve-txt"), nt = textoBreve(el, r); if (s && s.textContent !== nt) s.textContent = nt; }
        return;
      }
      armar(el, r);
    });
  }
  let pend = 0;
  const luego = () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; procesar(); }); };
  new MutationObserver(luego).observe(document.body, { childList: true, subtree: true, characterData: true });
  window.addEventListener("hashchange", luego); window.addEventListener("load", luego); luego();
  window.ECO_BREVES = { BREVES, procesar };
})();
