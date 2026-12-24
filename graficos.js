// graficos.js · v34.4 (Etapa 3): todo gráfico de la plataforma se puede ampliar y descargar como imagen con la marca.
// Un complemento global de Chart.js agrega, al crearse cada gráfico, dos botones en la esquina: «Ampliar» abre el gráfico
// grande en un diálogo y «Descargar» arma un PNG con el título de la tarjeta, el gráfico (que ya trae el sello de agua), la
// nota de la tarjeta como fuente y el pie de Economía Argentina. Sirve igual para los gráficos fijos y para los que arma el usuario.
(() => {
  if (!window.Chart) return;
  const SOL = (x, cx, cy, r, color) => {  // el mismo sol de la marca, dibujado en el lienzo
    x.save(); x.fillStyle = color; x.beginPath(); x.arc(cx, cy, r * 0.55, 0, 2 * Math.PI); x.fill();
    for (let k = 0; k < 16; k++) { const t = k * Math.PI / 8 - Math.PI / 2, L = k % 2 ? r : r * 1.25, w = 0.13;
      x.beginPath(); x.moveTo(cx + r * 0.72 * Math.cos(t - w), cy + r * 0.72 * Math.sin(t - w)); x.lineTo(cx + L * Math.cos(t), cy + L * Math.sin(t)); x.lineTo(cx + r * 0.72 * Math.cos(t + w), cy + r * 0.72 * Math.sin(t + w)); x.closePath(); x.fill(); }
    x.restore();
  };
  const oscuro = () => document.documentElement.dataset.theme === "dark" || (document.documentElement.dataset.theme !== "light" && matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  const texto = el => (el ? el.textContent : "").replace(/\s+/g, " ").trim();
  // título y nota: el h3 y la nota de la tarjeta; en el explorador, también el rótulo del gráfico
  const contexto = canvas => {
    const card = canvas.closest(".card, .ctl + div, section") || document.body;
    const h = card.querySelector("h3"), n = card.querySelector("p.note"), x = canvas.closest("#xpV-gra") ? document.getElementById("xpTit1") : null;
    if (x) {  // explorador: el título son las series elegidas y la nota, sus unidades y el período
      const ns = [...document.querySelectorAll("#xpSel .xr")].map(r => texto(r.querySelector("b"))).filter(Boolean);
      return { titulo: ns.length ? ns.join(", ").slice(0, 110) : "Explorador de series", sub: texto(x), nota: "Explorador de series de Economía Argentina. Fuentes: las de cada serie, detalladas en la pestaña Metodología.", card };
    }
    return { titulo: texto(h) || document.title, sub: "", nota: texto(n), card };
  };
  const nombreArchivo = t => (t || "grafico").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "grafico";
  // copia independiente de la configuración (los arreglos de datos no se comparten entre gráficos)
  const copiar = (ch, extra) => {
    const c = ch.config, d = c.data;
    const data = { labels: Array.isArray(d.labels) ? d.labels.slice() : d.labels, datasets: d.datasets.map(s => Object.assign({}, s, { data: Array.isArray(s.data) ? s.data.map(p => p && typeof p === "object" ? Object.assign({}, p) : p) : s.data })) };
    return { type: c.type, data, options: Object.assign({}, c.options, extra || {}), plugins: (c.plugins || []).slice() };
  };
  const partir = (g, t, ancho) => { const ps = t.split(" "), out = []; let l = ""; for (const p of ps) { const z = l ? l + " " + p : p; if (g.measureText(z).width > ancho && l) { out.push(l); l = p; } else l = z; } if (l) out.push(l); return out; };

  // PNG con marca: se dibuja una copia del gráfico a 1200 × 640 con doble resolución, fuera de la pantalla
  async function descargar(ch) {
    const { titulo, sub, nota } = contexto(ch.canvas), W = 1200, H = 640, E = 2, M = 40;
    const caja = document.createElement("div"); caja.style.cssText = `position:fixed;left:-99999px;top:0;width:${W}px;height:${H}px`;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; cv.dataset.sinAcciones = "1"; caja.append(cv); document.body.append(caja);
    let copia;
    try {
      copia = new Chart(cv, copiar(ch, { responsive: false, maintainAspectRatio: false, animation: false, devicePixelRatio: E }));
      copia.update("none");
      const dark = oscuro(), fondo = dark ? "#0F2742" : "#FFFFFF", tinta = dark ? "#F3F6FA" : "#0F2742", gris = dark ? "#AFC0D3" : "#5B6573", oro = "#D4A85A";
      const g0 = document.createElement("canvas").getContext("2d"); g0.font = `${15 * E}px Manrope, system-ui, sans-serif`;
      const lineasNota = nota ? partir(g0, nota, (W - 2 * M) * E).slice(0, 3) : [];
      const alto = (M + 34 + (sub ? 24 : 0) + 18 + H + 18 + lineasNota.length * 21 + 46 + M) * E;
      const out = document.createElement("canvas"); out.width = (W + 2 * M) * E; out.height = Math.ceil(alto);
      const g = out.getContext("2d"); g.fillStyle = fondo; g.fillRect(0, 0, out.width, out.height);
      g.fillStyle = oro; g.fillRect(0, 0, out.width, 6 * E);
      let y = (M + 26) * E; g.fillStyle = tinta; g.font = `700 ${24 * E}px Faustina, Georgia, serif`; g.textBaseline = "alphabetic"; g.fillText(titulo.slice(0, 110), M * E, y);
      if (sub) { y += 24 * E; g.fillStyle = gris; g.font = `${15 * E}px Manrope, system-ui, sans-serif`; g.fillText(sub.slice(0, 140), M * E, y); }
      y += 18 * E; g.drawImage(copia.canvas, M * E, y, W * E, H * E); y += (H + 18) * E;
      g.fillStyle = gris; g.font = `${15 * E}px Manrope, system-ui, sans-serif`; for (const l of lineasNota) { y += 21 * E; g.fillText(l, M * E, y); }
      y += 22 * E; g.fillStyle = dark ? "#22385A" : "#E3E8EF"; g.fillRect(M * E, y, W * E, 1 * E); y += 26 * E;
      SOL(g, (M + 9) * E, y - 5 * E, 8 * E, oro);
      g.fillStyle = tinta; g.font = `600 ${16 * E}px Faustina, Georgia, serif`; g.fillText("Economía Argentina", (M + 24) * E, y);
      const hoy = new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
      g.fillStyle = gris; g.font = `${13 * E}px Manrope, system-ui, sans-serif`; const der = "Powered by David M. Somoza · descargado el " + hoy;
      g.fillText(der, (M + W) * E - g.measureText(der).width, y);
      const a = document.createElement("a"); a.href = out.toDataURL("image/png"); a.download = nombreArchivo(titulo) + ".png"; document.body.append(a); a.click(); a.remove();
      return out;
    } finally { if (copia) copia.destroy(); caja.remove(); }
  }

  // diálogo para ver el gráfico grande
  let dlg, grande, origen;
  const abrir = ch => {
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.id = "gModal"; dlg.className = "gModal";
      dlg.innerHTML = `<div class="gmCab"><div><h3 id="gmTit"></h3><p class="small mute" id="gmSub"></p></div><div class="gmAcc"><button type="button" class="btn alt" id="gmBajar">Descargar imagen</button><button type="button" class="btn" id="gmCerrar" aria-label="Cerrar">Cerrar</button></div></div><div class="gmCv"><canvas id="gmCanvas" data-sin-acciones="1"></canvas></div><p class="small mute" id="gmNota"></p>`;
      document.body.append(dlg);
      dlg.querySelector("#gmCerrar").onclick = () => dlg.close();
      dlg.querySelector("#gmBajar").onclick = () => origen && descargar(origen);
      dlg.addEventListener("close", () => { if (grande) { grande.destroy(); grande = null; } origen = null; });
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    }
    const { titulo, sub, nota } = contexto(ch.canvas); origen = ch;
    dlg.querySelector("#gmTit").textContent = titulo; dlg.querySelector("#gmSub").textContent = sub; dlg.querySelector("#gmNota").textContent = nota;
    if (grande) grande.destroy();
    dlg.showModal();
    grande = new Chart(dlg.querySelector("#gmCanvas"), copiar(ch, { responsive: true, maintainAspectRatio: false, animation: false }));
  };
  window.ECO_GRAFICOS = { abrir, descargar };

  const ICONO_AMPLIAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const ICONO_BAJAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  Chart.register({
    id: "ecoAcciones",
    afterInit(ch) {
      const cv = ch.canvas, cont = cv && cv.parentElement;
      if (!cont || cv.dataset.sinAcciones || cont.querySelector(":scope > .gacc")) return;
      // en una tarjeta con título y un solo gráfico, los botones van en la esquina de la tarjeta, al lado del título, para no tapar la leyenda
      const card = cont.closest(".card"), enCard = card && card.firstElementChild && card.firstElementChild.tagName === "H3" && card.querySelectorAll("canvas").length === 1;
      const sede = enCard ? card : cont;
      if (sede.querySelector(":scope > .gacc")) return;
      if (getComputedStyle(sede).position === "static") sede.style.position = "relative";
      const b = document.createElement("div"); b.className = "gacc";
      b.innerHTML = `<button type="button" data-g="ampliar" title="Ampliar gráfico" aria-label="Ampliar gráfico">${ICONO_AMPLIAR}</button><button type="button" data-g="bajar" title="Descargar imagen (PNG)" aria-label="Descargar imagen del gráfico">${ICONO_BAJAR}</button>`;
      b.addEventListener("click", e => { const x = e.target.closest("button[data-g]"); if (!x) return; const c = Chart.getChart(cv); if (!c) return; x.dataset.g === "ampliar" ? abrir(c) : descargar(c); });
      sede.append(b);
    }
  });
})();
