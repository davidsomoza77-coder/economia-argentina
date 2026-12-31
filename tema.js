// tema.js · v61: modo día y modo noche (guía de identidad visual, modo noche).
// El atributo data-theme de <html> ya viene puesto desde el <head> (la elección guardada o, si no hay, la del sistema), así la
// página se pinta de entrada en el modo correcto. Este archivo arma el botón de la barra, guarda la elección en el navegador
// («ecoarg_tema»: «dia» o «noche») y, mientras la persona no elija, sigue los cambios del sistema. Al cambiar el atributo,
// app.js vuelve a dibujar la vista abierta, así los gráficos toman sus colores del modo nuevo.
(() => {
  const d = document.documentElement, CLAVE = "ecoarg_tema";
  const leer = () => { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } };
  const guardar = v => { try { localStorage.setItem(CLAVE, v); } catch (e) { /* sin almacenamiento: vale para esta visita */ } };
  const sistema = () => !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  const noche = () => d.getAttribute("data-theme") === "dark";
  // noche.css queda inactivo de día (media «not all»): así no frena la carga, y se activa en el acto al pasar a noche
  const hoja = () => { const l = document.getElementById("estiloNoche"); if (l) { const m = noche() ? "all" : "not all"; if (l.media !== m) l.media = m; } };
  const poner = n => { if (noche() !== n) d.setAttribute("data-theme", n ? "dark" : "light"); hoja(); rotular(); };
  function rotular() {
    const b = document.getElementById("temaBtn"); if (!b) return;
    const n = noche();
    b.setAttribute("aria-pressed", String(n));
    b.setAttribute("aria-label", n ? "Volver al modo día" : "Activar el modo noche");
    b.title = n ? "Modo día" : "Modo noche";
  }
  // v75 · UX17: sin elección guardada, de día (antes seguía al sistema); la elección explícita se conserva
  if (!d.hasAttribute("data-theme")) { const t = leer(); d.setAttribute("data-theme", t === "noche" ? "dark" : "light"); }
  const b = document.getElementById("temaBtn");
  if (b) b.addEventListener("click", () => { const n = !noche(); guardar(n ? "noche" : "dia"); poner(n); });
  if (window.matchMedia) {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const seguir = () => {};  // v75 · UX17: el modo ya no cambia solo con el sistema; lo cambia la persona con el botón
    if (mq.addEventListener) mq.addEventListener("change", seguir); else if (mq.addListener) mq.addListener(seguir);
  }
  hoja(); rotular();
  window.ECO_TEMA = { noche, poner: n => { guardar(n ? "noche" : "dia"); poner(!!n); } };
})();
