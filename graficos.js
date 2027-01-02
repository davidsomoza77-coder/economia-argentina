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
    const av = [...card.querySelectorAll("[data-aviso-grafico]")].find(e => !e.hidden);   // v84: el aviso del gráfico viaja al ampliar y al bajar la imagen
    return { titulo: texto(h) || document.title, sub: av ? texto(av) : "", nota: texto(n), card };
  };
  const nombreArchivo = t => (t || "grafico").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "grafico";
  // copia independiente de la configuración (los arreglos de datos no se comparten entre gráficos)
  const copiar = (ch, extra) => {
    const c = ch.config, d = c.data;
    const data = { labels: Array.isArray(d.labels) ? d.labels.slice() : d.labels, datasets: d.datasets.map(s => Object.assign({}, s, { data: Array.isArray(s.data) ? s.data.map(p => p && typeof p === "object" ? Object.assign({}, p) : p) : s.data })) };
    // v44: la copia (ampliada o para el PNG) dibuja los mismos señaladores que el gráfico original
    const o = Object.assign({}, c.options, extra || {}); o.plugins = Object.assign({}, c.options && c.options.plugins, { ecoSenales: { clave: claveSen(ch) } });
    return { type: c.type, data, options: o, plugins: (c.plugins || []).slice() };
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
      const dark = oscuro(), fondo = dark ? "#10263A" : "#FFFFFF", tinta = dark ? "#E9EEF3" : "#0F2742", gris = dark ? "#B3C6D8" : "#5B6573", oro = "#D4A85A";  // v61: paleta nocturna de la guía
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
      y += 22 * E; g.fillStyle = dark ? "#34516A" : "#E3E8EF"; g.fillRect(M * E, y, W * E, 1 * E); y += 26 * E;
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
  window.ECO_GRAFICOS = { abrir, descargar, SOL };

  const ICONO_AMPLIAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const ICONO_BAJAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  /* v44 · señaladores: la persona marca en un gráfico una fecha (un shock, un cambio de política) o un período sombreado (un corte,
     una recesión) con un texto propio. Se guardan en este navegador por gráfico y por fecha del eje; si la fecha no está en el eje
     visible, no se dibujan. Aparecen también en el gráfico ampliado y en el PNG descargado. */
  const SEN_K = "ecoarg.senales.v1";
  const senLeer = () => { try { return JSON.parse(localStorage.getItem(SEN_K) || "{}") || {}; } catch (_) { return {}; } };
  const senGuardar = m => { try { localStorage.setItem(SEN_K, JSON.stringify(m)); } catch (_) {} };
  const claveSen = ch => (ch.options && ch.options.plugins && ch.options.plugins.ecoSenales && ch.options.plugins.ecoSenales.clave) || (ch.canvas && ch.canvas.id) || null;
  const senDe = ch => { const k = claveSen(ch); return k ? (senLeer()[k] || []) : []; };
  /* v81: «Señalar una fecha o un período» solo tiene sentido con un eje de tiempo. Los gráficos por categoría (provincias, sectores,
     barras horizontales) no lo llevan: el eje tiene que ser horizontal y la mayoría de los rótulos, fechas o períodos
     (un año de cuatro cifras, «2T2026», «dd/mm»). */
  const PERIODO = /(^|\D)(19|20)\d{2}(\D|$)|\b[1-4]T\d{2,4}\b|^\d{1,2}\/\d{1,2}/;
  const conEje = ch => { const t = ch.config.type, L = ch.data && ch.data.labels; if (!((t === "line" || t === "bar") && Array.isArray(L) && L.length > 1 && ch.scales && ch.scales.x) || ch.options.indexAxis === "y") return false;
    const muestra = L.filter((_, i) => i % Math.max(1, Math.floor(L.length / 12)) === 0).map(x => Array.isArray(x) ? x.join(" ") : String(x));
    return muestra.filter(x => PERIODO.test(x)).length >= muestra.length / 2; };
  Chart.register({
    id: "ecoSenales",
    defaults: { clave: null },
    afterDatasetsDraw(ch) {
      if (!conEje(ch)) return;
      const lista = senDe(ch); if (!lista.length) return;
      const L = ch.data.labels.map(String), x = ch.scales.x, a = ch.chartArea, g = ch.ctx, osc = oscuro();
      const px = i => x.getPixelForValue(i);
      const paso = L.length > 1 ? Math.abs(px(1) - px(0)) : 0;
      g.save(); g.font = "600 11px Manrope, system-ui, sans-serif"; g.textBaseline = "top";
      let fila = 0;
      for (const s of lista) {
        const i0 = L.indexOf(String(s.desde)); if (i0 < 0) continue;
        const i1 = s.tipo === "periodo" ? L.indexOf(String(s.hasta)) : i0;
        const color = s.tipo === "periodo" ? (osc ? "rgba(238,174,36,.22)" : "rgba(238,174,36,.18)") : null;
        let xa = px(i0), xb = px(i1 < 0 ? i0 : i1);
        if (s.tipo === "periodo") {
          if (xb < xa) [xa, xb] = [xb, xa];
          xa = Math.max(a.left, xa - paso / 2); xb = Math.min(a.right, xb + paso / 2);
          g.fillStyle = color; g.fillRect(xa, a.top, Math.max(2, xb - xa), a.bottom - a.top);
          g.strokeStyle = osc ? "rgba(238,174,36,.7)" : "rgba(176,122,0,.55)"; g.lineWidth = 1; g.setLineDash([]);
          g.beginPath(); g.moveTo(xa, a.top); g.lineTo(xa, a.bottom); g.moveTo(xb, a.top); g.lineTo(xb, a.bottom); g.stroke();
        } else {
          g.strokeStyle = osc ? "#EEAE24" : "#B07A00"; g.lineWidth = 1.6; g.setLineDash([5, 4]);
          g.beginPath(); g.moveTo(xa, a.top); g.lineTo(xa, a.bottom); g.stroke(); g.setLineDash([]);
        }
        if (s.texto) {
          const t = String(s.texto).slice(0, 48), w = g.measureText(t).width + 10, y = a.top + 4 + (fila++ % 3) * 18;
          let tx = (s.tipo === "periodo" ? xa : xa) + 4; if (tx + w > a.right) tx = Math.max(a.left, (s.tipo === "periodo" ? xb : xa) - w - 4);
          g.fillStyle = osc ? "rgba(6,35,68,.92)" : "rgba(255,255,255,.92)"; g.fillRect(tx, y, w, 16);
          g.fillStyle = osc ? "#F4D58A" : "#7A5200"; g.fillText(t, tx + 5, y + 2);
        }
      }
      g.restore();
    }
  });
  const ICONO_SENAL = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 21V4m0 0h11l-2.5 4L17 12H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const escH = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function panelSenales(ch, sede, boton) {
    let p = sede.querySelector(":scope > .gsen");
    if (p) { p.remove(); boton.setAttribute("aria-expanded", "false"); return; }
    const cvS = ch.canvas, actual = () => Chart.getChart(cvS) || ch;   // el gráfico se rehace al cambiar el período o las series
    const L = ch.data.labels.map(String), ops = L.map(l => `<option>${escH(l)}</option>`).join("");
    p = document.createElement("div"); p.className = "gsen"; p.setAttribute("role", "group"); p.setAttribute("aria-label", "Señaladores del gráfico");
    p.innerHTML = `<p class="gsen-tit">Señalar en el gráfico</p>
      <div class="gsen-fila"><label>Tipo<select data-s="tipo"><option value="linea">Una fecha (shock, anuncio)</option><option value="periodo">Un período sombreado</option></select></label>
      <label><span data-s="rot">Fecha</span><select data-s="desde">${ops}</select></label><label data-s="hl" hidden>Hasta<select data-s="hasta">${ops}</select></label>
      <label class="gsen-txt">Texto<input data-s="texto" maxlength="48" placeholder="Por ejemplo: salida del cepo"></label></div>
      <p class="gsen-acc"><button type="button" class="btn" data-s="ok">Agregar</button><button type="button" class="btn alt" data-s="cerrar">Cerrar</button><span class="small mute" data-s="msg" role="status"></span></p>
      <ul class="gsen-lista" data-s="lista"></ul>`;
    const q = k => p.querySelector(`[data-s="${k}"]`);
    q("desde").value = L[Math.floor(L.length * 0.7)] || L[0]; q("hasta").value = L[L.length - 1];
    q("tipo").addEventListener("change", () => { const per = q("tipo").value === "periodo"; q("hl").hidden = !per; q("rot").textContent = per ? "Desde" : "Fecha"; });
    const pintar = () => { const l = senDe(ch); q("lista").innerHTML = l.length ? l.map((s, i) => `<li><span>${s.tipo === "periodo" ? escH(s.desde + " a " + s.hasta) : escH(s.desde)}${s.texto ? " · " + escH(s.texto) : ""}${L.includes(String(s.desde)) ? "" : ' <span class="mute">(fuera del eje visible)</span>'}</span><button type="button" class="lnk" data-q="${i}" aria-label="Quitar el señalador">Quitar</button></li>`).join("") : '<li class="mute">Todavía no hay señaladores en este gráfico.</li>'; };
    q("ok").addEventListener("click", () => {
      const k = claveSen(ch); if (!k) return;
      const tipo = q("tipo").value, desde = q("desde").value, hasta = q("hasta").value;
      if (tipo === "periodo" && L.indexOf(hasta) < L.indexOf(desde)) { q("msg").textContent = "«Hasta» tiene que ser posterior a «Desde»."; return; }
      const m = senLeer(); (m[k] = m[k] || []).push(Object.assign({ tipo, desde, texto: q("texto").value.trim() }, tipo === "periodo" ? { hasta } : {})); senGuardar(m);
      q("texto").value = ""; q("msg").textContent = "Señalador agregado."; pintar(); actual().draw();
    });
    q("lista").addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (!b) return; const k = claveSen(ch), m = senLeer(); (m[k] || []).splice(+b.dataset.q, 1); if (m[k] && !m[k].length) delete m[k]; senGuardar(m); pintar(); actual().draw(); });
    q("cerrar").addEventListener("click", () => { p.remove(); boton.setAttribute("aria-expanded", "false"); boton.focus(); });
    p.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); p.remove(); boton.setAttribute("aria-expanded", "false"); boton.focus(); } });
    sede.append(p); boton.setAttribute("aria-expanded", "true"); pintar(); q("tipo").focus();
  }
  // v80 (UX12): la descripción dice también qué muestra el gráfico: el último dato de cada serie (hasta cuatro) o, en las barras por
  // categoría, el valor más alto y el más bajo. Se actualiza cuando cambian los datos.
  const lectura = ch => {
    const tipo = ch.config.type, L = ch.data.labels || [], D = (ch.data.datasets || []).filter(d => d.label && Array.isArray(d.data)).slice(0, 4);
    if (!D.length || tipo === "scatter" || tipo === "bubble") return "";
    const num = p => typeof p === "number" ? p : p && typeof p === "object" ? p.y : null, fmt = v => Number(v).toLocaleString("es-AR", { maximumFractionDigits: 2 }), et = i => String(L[i] == null ? "" : L[i]).replace(/,/g, " ");
    if (tipo === "bar" && (ch.options.indexAxis === "y" || (L.length && !/\d{4}|T\d|\d{2}\/\d{2}/.test(String(L[0]))))) {
      let mx = -Infinity, mn = Infinity, a = -1, b = -1; D[0].data.forEach((p, i) => { const v = num(p); if (v == null || !isFinite(v)) return; if (v > mx) { mx = v; a = i; } if (v < mn) { mn = v; b = i; } });
      return a < 0 ? "" : `Valor más alto: ${et(a)} (${fmt(mx)}); más bajo: ${et(b)} (${fmt(mn)}).`;
    }
    const partes = D.map(d => { for (let i = d.data.length - 1; i >= 0; i--) { const v = num(d.data[i]); if (v != null && isFinite(v)) return `${d.label}: ${fmt(v)}${L[i] != null ? " en " + et(i) : ""}`; } return null; }).filter(Boolean);
    return partes.length ? "Último dato. " + partes.join("; ") + "." : "";
  };
  const describir = ch => {
    const cv = ch.canvas; if (!cv || cv.dataset.ariaAuto !== "1") return;
    const k = contexto(cv), series = (ch.data.datasets || []).map(d => d.label).filter(Boolean).slice(0, 6).join(", ");
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", [k.titulo, k.nota, series ? "Series: " + series : "", lectura(ch)].filter(Boolean).join(". ").replace(/\.\./g, ".").slice(0, 600));
  };
  Chart.register({
    id: "ecoAcciones",
    afterUpdate(ch) { if (ch.canvas && ch.canvas.dataset.ariaAuto === "1") describir(ch);
      const card = ch.canvas && ch.canvas.closest(".card"), sb = card && card.querySelectorAll("canvas").length === 1 ? card.querySelector('.gacc [data-g="senalar"]') : null; if (sb) sb.hidden = !conEje(ch); },
    afterInit(ch) {
      const cv = ch.canvas, cont = cv && cv.parentElement;
      // v76 · UX12: el lienzo se presenta como imagen con su título, su nota y las series, si no trae una descripción propia
      if (cv && !cv.hasAttribute("aria-label") && !cv.closest(".spark")) { cv.dataset.ariaAuto = "1"; describir(ch); }
      if (!cont || cv.dataset.sinAcciones || cont.querySelector(":scope > .gacc")) return;
      // en una tarjeta con título y un solo gráfico, los botones van en la esquina de la tarjeta, al lado del título, para no tapar la leyenda
      const card = cont.closest(".card"), enCard = card && card.firstElementChild && card.firstElementChild.tagName === "H3" && card.querySelectorAll("canvas").length === 1;
      // v75 · UX01: sin título de tarjeta, los botones ya no van sobre el gráfico (tapaban la primera etiqueta de la leyenda):
      // tienen su propia fila antes del contenedor del lienzo. Si el lienzo se vuelve a crear, la fila se reutiliza.
      const sede = enCard ? card : cont;
      let fila = null;
      if (!enCard) {
        const prev = cont.previousElementSibling;
        if (prev && prev.classList.contains("gfila")) { prev.$cv = cv; return; }
        fila = document.createElement("div"); fila.className = "gfila"; fila.$cv = cv; cont.before(fila);
      } else if (sede.querySelector(":scope > .gacc")) return;
      if (getComputedStyle(sede).position === "static") sede.style.position = "relative";
      const lienzo = () => (fila && fila.$cv && document.contains(fila.$cv) ? fila.$cv : cv);
      const b = document.createElement("div"); b.className = "gacc";
      b.innerHTML = `<button type="button" data-g="ampliar" title="Ampliar gráfico" aria-label="Ampliar gráfico">${ICONO_AMPLIAR}</button><button type="button" data-g="bajar" title="Descargar imagen (PNG)" aria-label="Descargar imagen del gráfico">${ICONO_BAJAR}</button>`;
      // v44: «Señalar» agrega una fecha o un período destacado (solo en gráficos con eje de fechas o categorías)
      if (cv.id) { const sb = document.createElement("button"); sb.type = "button"; sb.dataset.g = "senalar"; sb.title = "Señalar una fecha o un período"; sb.setAttribute("aria-label", "Señalar una fecha o un período"); sb.setAttribute("aria-expanded", "false"); sb.innerHTML = ICONO_SENAL; b.prepend(sb); }
      b.addEventListener("click", e => { const x = e.target.closest("button[data-g]"); if (!x) return; const c = Chart.getChart(lienzo()); if (!c) return;
        if (x.dataset.g === "senalar") { if (!conEje(c)) { x.title = "Este gráfico no tiene un eje de fechas para señalar"; return; } panelSenales(c, sede, x); return; }
        x.dataset.g === "ampliar" ? abrir(c) : descargar(c); });
      if (cv.id) setTimeout(() => { const c = Chart.getChart(cv), sb = b.querySelector('[data-g="senalar"]'); if (sb && c) sb.hidden = !conEje(c); }, 0);
      // en la tarjeta con título, los botones quedan justo después del título: en escritorio van en su esquina y en celular
      // bajan a un renglón propio, sin tapar el título ni la leyenda
      if (fila) fila.append(b); else card.firstElementChild.after(b);
    }
  });
})();
