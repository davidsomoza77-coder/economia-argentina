/* v46 · Guía de diseño y UX, etapa 4: Empresas, Mis trabajos e Informes.
   Empresas usa la misma barra de pestañas que el resto (con su menú desplegable y la vista de celular), ordena el inicio
   como Crear, Importar, Probar con un ejemplo y Recientes, y con un trabajo abierto pone arriba el nombre, el ejercicio, la
   unidad, los escenarios y el resultado. Mis trabajos reúne lo guardado en una sola tabla con buscador, tipo y orden; el
   respaldo pasa al pie. Informes se elige entre Coyuntura y Personalizado. Los datos, los cálculos, los guardados y los
   identificadores son los de siempre: este archivo solo mueve y ordena elementos que ya existían. */
(function () {
  "use strict";
  const A = window.APP || (window.APP = {});
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const lista = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " y " + a[a.length - 1];
  const luego = (fn, ms) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(fn, ms || 60); }; };
  if (!document.documentElement.classList.contains("ux43")) return;

  /* ---------- 1 a 4. Empresas: pestañas, inicio y vistas abiertas, en empresas_modulo.js (v70) ---------- */
  if (window.ECO_EMPRESAS) window.ECO_EMPRESAS.correr("pantalla", { A, $, esc, lista, luego });

  /* ---------- 5 a 6. Mis trabajos: tabla de Guardados, Enter en «Guardar análisis» e Informes, en mis_trabajos.js (v71) ---------- */
  if (window.ECO_TRABAJOS) window.ECO_TRABAJOS.correr("pantalla", { A, $, esc, norm, luego });
})();
