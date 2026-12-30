// carga_diferida.js · v56 (arquitectura, etapa 1): datos pesados que se cargan a pedido.
// Los microdatos agregados de la EPH por aglomerado (eph_aglo.js) y el panel de duración del desempleo (eph_desoc.js) pesan
// más de 800 KB y solo los usan cuatro herramientas de Análisis (panel por aglomerado, DiD con datos reales, panel propio y
// duración del desempleo). Ya no se cargan al abrir la página: se piden la primera vez que una de esas herramientas los
// necesita y, para que nadie espere, también se precargan en reposo poco después de que la página terminó de cargar.
//
// Uso:
//   ECO_DIFERIDO.cargar("eph_aglo").then(...)      // promesa; carga una sola vez aunque se pida varias
//   ECO_DIFERIDO.listo("eph_desoc")                // true si ya está en memoria
//   ECO_DIFERIDO.alCargar("eph_aglo", fn)          // corre fn cuando llegan los datos (o enseguida si ya estaban),
//                                                  // antes de resolver la promesa de cargar(): sirve para armar selectores
// Con ?sinprecarga en la dirección no se precarga en reposo (las pruebas lo usan para comprobar la carga a pedido).
(() => {
  const DEF = {
    eph_desoc: { src: "eph_desoc.js", global: "EPH_DESOC" },
    eph_aglo: { src: "eph_aglo.js", global: "EPH_AGLO" }
  };
  const promesas = {}, avisos = {};
  const listo = n => !!DEF[n] && window[DEF[n].global] !== undefined;
  const avisar = n => (avisos[n] || []).splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
  function una(n) {
    if (!DEF[n]) return Promise.reject(new Error("Dato diferido desconocido: " + n));
    if (listo(n)) return Promise.resolve();
    if (!promesas[n]) {
      promesas[n] = new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = DEF[n].src; s.async = false; s.dataset.diferido = n;
        s.onload = () => listo(n) ? res() : rej(new Error(DEF[n].src + " se cargó pero no trajo sus datos"));
        s.onerror = () => rej(new Error("No se pudo cargar " + DEF[n].src));
        document.head.append(s);
      }).then(() => avisar(n), e => { delete promesas[n]; throw e; });
    }
    return promesas[n];
  }
  const cargar = lista => Promise.all([].concat(lista).map(una));
  const alCargar = (n, f) => { if (listo(n)) { try { f(); } catch (e) { console.error(e); } } else (avisos[n] = avisos[n] || []).push(f); };
  const sinPrecarga = /[?&]sinprecarga\b/.test(location.search);
  const precargar = () => { if (!sinPrecarga) cargar(Object.keys(DEF)).catch(e => console.warn(e.message)); };
  window.addEventListener("load", () => window.requestIdleCallback ? requestIdleCallback(precargar, { timeout: 2500 }) : setTimeout(precargar, 1200), { once: true });
  window.ECO_DIFERIDO = { cargar, listo, alCargar, DEF };
})();
