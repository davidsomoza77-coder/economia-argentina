// graficos_estilo.js · v48: estética del catálogo de gráficos de Economía Argentina, aplicada a todos los gráficos de la plataforma.
// Solo cambia la forma de dibujar (colores, trazos, grilla, rótulos); nunca toca los datos. app.js llama a ECO_GRAF.preparar(cfg)
// antes de crear cada gráfico, y los complementos de este archivo dibujan los rótulos al final de las curvas, el máximo de una serie
// única, la trama grabada bajo una serie sola y los valores sobre las barras.
(() => {
  if (!window.Chart) return;
  const Ch = window.Chart;
  const oscuro = () => document.documentElement.dataset.theme === "dark" || (document.documentElement.dataset.theme !== "light" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  // paleta del catálogo, en el mismo orden de familias que la anterior (azul, oro, verde, rojo, violeta, gris) para no cambiar lecturas
  const PALETA = ["#005872", "#B4610C", "#15704E", "#AC5434", "#83449D", "#617183", "#226FA7", "#C68113"];
  const NEG = "#AC5434";
  // colores fijos que quedaron escritos en algunos gráficos: se llevan a su equivalente del catálogo
  const HEX = {
    "#2f7fb8": PALETA[0], "#2479c2": PALETA[0], "#2e6da4": PALETA[0], "#3277aa": PALETA[0],
    "#c9973a": PALETA[1], "#c15b17": PALETA[1], "#9e7312": "#A26319", "#9a5b00": "#A26319",
    "#2a9d8f": PALETA[2], "#158878": PALETA[2], "#c2382f": NEG, "#c0392b": NEG, "#d14a58": NEG,
    "#6b5ca5": PALETA[4], "#8e5abc": PALETA[4], "#7d8ea3": PALETA[5], "#65718c": PALETA[5], "#5b6573": PALETA[5], "#8a94a3": "#8A9EAE"
  };
  // v61 · modo noche (guía «Modo noche»): cada color del catálogo tiene su par nocturno. Las cuatro primeras series siguen la guía
  // (celeste, dorado, verde menta y coral); el resto se aclaró en la misma familia. generar_noche.py lee esta tabla para que los
  // cuadraditos de color de las leyendas escritas en la página coincidan con las curvas.
  const NOCHE_PAL = {"#005872": "#83BDE8", "#B4610C": "#D4AB55", "#15704E": "#76D7AC", "#AC5434": "#FFA697", "#83449D": "#C9A7EB", "#617183": "#B3C6D8", "#226FA7": "#5AA9E6", "#C68113": "#F0C36A", "#A26319": "#E0B060", "#8A9EAE": "#9FB3C8"};
  const hex6 = (r, g, b) => "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const deHex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const lumi = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  // un color de día que no está en la tabla: si es oscuro, se usa el de su familia en la paleta nocturna (o el gris azulado)
  const nocturno = h => {
    const k = h.toUpperCase(); if (NOCHE_PAL[k]) return NOCHE_PAL[k];
    const c = deHex(k), L = lumi(c); if (L >= 0.16) return h;
    const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); if (sat < 0.45) return L < 0.05 ? "#E9EEF3" : "#B3C6D8";
    let hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hu = (hu * 60 + 360) % 360;
    return hu < 18 || hu >= 335 ? "#FFA697" : hu < 65 ? "#D4AB55" : hu < 170 ? "#76D7AC" : hu < 255 ? "#83BDE8" : "#C9A7EB";
  };
  const RE_RGBA = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/;
  const fx = v => String(+v.toFixed(2));
  const color = c => { const d = colorDia(c); return oscuro() ? aNoche(d) : d; };
  const aNoche = c => {
    if (typeof c !== "string") return c;
    if (/^#[0-9a-f]{6}$/i.test(c)) return nocturno(c);
    const m = RE_RGBA.exec(c); if (!m) return c;
    const n = deHex(nocturno(hex6(+m[1], +m[2], +m[3])));
    return `rgba(${n[0]},${n[1]},${n[2]},${m[4]})`;
  };
  const colorDia = c => {
    if (typeof c !== "string") return c;
    const h = HEX[c.toLowerCase()]; if (h) return h;
    const m = RE_RGBA.exec(c); if (!m) return c;
    const k = m[1] + "," + m[2] + "," + m[3], a = +m[4];
    if (k === "45,121,192" || k === "47,127,184") return a < 0.35 ? `rgba(30,140,178,${fx(Math.min(0.42, a * 2.2))})` : `rgba(0,88,114,${fx(Math.min(0.85, a + 0.2))})`;
    if (k === "209,73,91" || k === "214,69,80" || k === "194,56,47" || k === "200,62,77") return `rgba(172,84,52,${fx(a)})`;
    if (k === "42,157,143") return `rgba(21,112,78,${fx(a)})`;
    if (k === "201,151,58") return `rgba(180,97,12,${fx(a)})`;
    return c;
  };
  const conAlfa = (c, a) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ""); if (!m) return null; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const CAMPOS = ["borderColor", "backgroundColor", "pointBackgroundColor", "pointBorderColor", "hoverBackgroundColor"];
  const tipoDe = (d, cfg) => d.type || cfg.type;
  const lineaSimple = (d, cfg) => tipoDe(d, cfg) === "line" && !d.fill && d.borderWidth !== 0 && !d.borderDash && !d.segment && !d.hidden;
  const num = v => typeof v === "number" && isFinite(v);
  const RE_TOTAL = /^(total|nacional|país|pais|argentina|nivel general|promedio nacional|promedio del país|todo el país)\b/i;
  const GRIS0 = "rgba(97,113,131,.42)", GRIS_N = "rgba(179,198,216,.34)";

  function preparar(cfg) {
    const D = (cfg.data && cfg.data.datasets) || [], o = cfg.options = cfg.options || {};
    if (o.plugins && o.plugins.ecoEstilo === false) return cfg;
    D.forEach(d => CAMPOS.forEach(k => { if (Array.isArray(d[k])) d[k] = d[k].map(color); else if (d[k] != null) d[k] = color(d[k]); }));
    // curvas: la primera más gruesa; las siguientes alternan lleno, rayado, lleno y punteado (como el catálogo)
    const lin = D.filter(d => lineaSimple(d, cfg));
    lin.forEach((d, k) => {
      if (d.borderWidth == null || d.borderWidth === 2) d.borderWidth = k === 0 ? 2.6 : 2.2;
      if (lin.length > 1 && k % 4 === 1) d.borderDash = [6, 4];
      if (lin.length > 1 && k % 4 === 3) d.borderDash = [1.5, 3.5];
    });
    // v49 · con 5 curvas o más se resaltan la primera y la del total (si la hay); las demás quedan en gris fino hasta que se las
    // elige en la leyenda (al pasar el cursor, o con un clic para dejarlas fijas). Solo cambia el trazo, nunca los datos.
    const curvas = D.filter(d => tipoDe(d, cfg) === "line" && !d.fill && d.borderWidth !== 0 && !d.hidden && d.label);
    // excepción acordada: los gráficos que comparan variantes de un modelo (Simulación) muestran todas en color, porque comparar es su objetivo
    const deVariantes = curvas.filter(d => /^variante\b/i.test(String(d.label).trim())).length >= 2;
    const conEnfasis = curvas.length >= 5 && !deVariantes && !D.some(d => tipoDe(d, cfg) === "bar");
    if (conEnfasis) {
      const total = curvas.find((d, k) => k > 0 && RE_TOTAL.test(String(d.label).trim()));
      curvas.forEach((d, k) => { d.$orig = { c: d.borderColor, w: d.borderWidth, dash: d.borderDash || null }; d.$resaltada = k === 0 || d === total; });
    }
    // puntos de dispersión: el color del catálogo con transparencia, sin borde
    D.forEach(d => { if (tipoDe(d, cfg) === "scatter" && !d.showLine && typeof d.backgroundColor === "string") { const a = conAlfa(d.backgroundColor, 0.62); if (a) { d.backgroundColor = a; if (d.borderWidth == null || d.borderWidth === 2) d.borderWidth = 0; } } });
    const sc = o.scales || {}, horiz = o.indexAxis === "y", apil = Object.values(sc).some(s => s && s.stacked);
    const barras = D.filter(d => tipoDe(d, cfg) === "bar");
    // una sola serie de barras con valores de ambos signos: positivos en su color y negativos en ladrillo
    if (barras.length === 1 && !apil && typeof barras[0].backgroundColor === "string" && Array.isArray(barras[0].data) && barras[0].data.every(v => v == null || num(v))) {
      const b = barras[0], c = b.backgroundColor;
      const neg = oscuro() ? aNoche(NEG) : NEG; if (b.data.some(v => v < 0) && b.data.some(v => v > 0) && c.toUpperCase() !== neg.toUpperCase()) b.backgroundColor = b.data.map(v => v < 0 ? neg : c);
    }
    const L = cfg.data && cfg.data.labels, xCat = Array.isArray(L) && (!sc.x || !sc.x.type || sc.x.type === "category");
    const ejeDer = Object.keys(sc).some(k => k !== "x" && k !== "y" && sc[k] && sc[k].display !== false && (sc[k].position === "right" || /^y/.test(k)));
    const e = {};
    // rótulos al final de las curvas (hasta 6) en gráficos de líneas con eje de fechas o categorías
    if (conEnfasis) e.enfasis = true;
    if (cfg.type === "line" && xCat && !ejeDer && lin.length >= 1 && (lin.length <= 6 || conEnfasis) && !barras.length) e.fin = true;
    // valores sobre las barras: pocas barras, sin apilar y con datos numéricos
    const nBar = barras.reduce((s, d) => s + (Array.isArray(d.data) ? d.data.length : 0), 0);
    // v73: en barras horizontales (un rótulo por fila, como las provincias) entran hasta 30 valores sin superponerse
    if (barras.length && barras.length === D.length && !apil && nBar <= (horiz ? 30 : 24) && barras.every(d => Array.isArray(d.data) && d.data.every(v => v == null || num(v)))) {
      e.barras = true;
      const ev = horiz ? "x" : "y"; sc[ev] = sc[ev] || {};
      if (sc[ev].grace == null && sc[ev].max == null && sc[ev].suggestedMax == null) sc[ev].grace = "8%";
      o.scales = sc;
    }
    if (e.fin || e.barras) {
      const p = o.layout && o.layout.padding, base = typeof p === "number" ? { top: p, right: p, bottom: p, left: p } : Object.assign({}, p || {});
      if (e.fin) base.right = Math.max(base.right || 0, 54);
      if (e.barras && !horiz) base.top = Math.max(base.top || 0, 16);
      if (e.barras && horiz) base.right = Math.max(base.right || 0, 40);
      if (e.barras && horiz && barras.some(d => d.data.some(v => v < 0))) base.left = Math.max(base.left || 0, 8);
      o.layout = Object.assign({}, o.layout, { padding: base });
    }
    o.plugins = Object.assign({}, o.plugins, { ecoEstilo: Object.assign({}, e, o.plugins && o.plugins.ecoEstilo) });
    return cfg;
  }

  // formato de los rótulos: separadores de Argentina y decimales según la magnitud
  const fmt = (v, d) => Number(v).toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const dec = v => { const a = Math.abs(v); return a >= 100 ? 0 : a >= 10 ? 1 : 2; };
  const unidad = ch => { const t = ch.options.scales && ch.options.scales.y && ch.options.scales.y.title; return t && t.display && /%|porcentaje/i.test(t.text || "") ? " %" : ""; };
  const tinta = () => oscuro() ? "#E9EEF3" : "#082E4B";
  const visibles = ch => ch.data.datasets.map((d, i) => ({ d, i, m: ch.getDatasetMeta(i) })).filter(z => ch.isDatasetVisible(z.i));
  const ultimo = m => { for (let j = m.data.length - 1; j >= 0; j--) { const p = m.data[j], v = m._parsed[j]; if (p && !p.skip && v && num(v.y) && num(p.x) && num(p.y)) return { p, v: v.y, j }; } return null; };

  // trama grabada: líneas onduladas finas bajo la curva, recortadas al área entre la curva y el cero
  function trama(ch, z) {
    const a = ch.chartArea, g = ch.ctx, y = ch.scales[z.m.yAxisID] || ch.scales.y; if (!y) return;
    const y0 = Math.min(a.bottom, Math.max(a.top, y.getPixelForValue(0)));
    const pts = z.m.data.filter((p, j) => p && !p.skip && z.m._parsed[j] && num(z.m._parsed[j].y));
    if (pts.length < 3) return;
    const osc = oscuro(), base = typeof z.d.borderColor === "string" ? z.d.borderColor : (osc ? "#83BDE8" : "#005872");
    const col = conAlfa(base, osc ? 0.30 : 0.34) || "rgba(0,88,114,.34)", fuerte = osc ? (conAlfa(base, 0.52) || col) : col;
    g.save(); g.beginPath(); g.rect(a.left, a.top, a.width, a.height); g.clip();
    g.beginPath(); g.moveTo(pts[0].x, y0); pts.forEach(p => g.lineTo(p.x, p.y)); g.lineTo(pts[pts.length - 1].x, y0); g.closePath(); g.clip();
    // v61 · de noche, como en la guía: ondas de 0,84 px separadas 3,4 px, una de cada cuatro más intensa
    const paso = osc ? 3.4 : 4.5; g.lineWidth = osc ? 0.84 : 0.75;
    for (let yy = a.top - 6, k = 0; yy <= a.bottom + 6; yy += paso, k++) {
      g.strokeStyle = k % 4 === 0 ? fuerte : col; g.beginPath();
      for (let x = a.left; x <= a.right + 6; x += 6) { const w = yy + 1.7 * Math.sin(x / 24 + yy / 37); x === a.left ? g.moveTo(x, w) : g.lineTo(x, w); }
      g.stroke();
    }
    g.restore();
    // de noche, un fino espacio del color del panel separa la curva del grabado, para que los picos y los valles se lean bien
    if (osc) { g.save(); g.beginPath(); g.rect(a.left, a.top, a.width, a.height); g.clip(); g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
      g.strokeStyle = "#10263A"; g.lineWidth = (typeof z.d.borderWidth === "number" ? z.d.borderWidth : 2.6) + 3.6; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); g.restore(); }
  }

  function rotulosFin(ch, lineas) {
    const a = ch.chartArea, g = ch.ctx, u = unidad(ch), osc = oscuro();
    const r = lineas.map(z => { const q = ultimo(z.m); return q && q.j >= z.m.data.length - 3 && q.p.x <= a.right + 1 ? { z, q, y: q.p.y, txt: fmt(q.v, dec(q.v)) + u } : null; }).filter(Boolean);
    if (!r.length) return;
    // se separan los rótulos que caerían encimados (mínimo 14 px entre sí)
    r.sort((p, q) => p.y - q.y);
    for (let k = 1; k < r.length; k++) if (r[k].y - r[k - 1].y < 14) r[k].y = r[k - 1].y + 14;
    // si el último se sale por abajo, se lo sube y solo se corren los que quedan encimados
    r[r.length - 1].y = Math.min(r[r.length - 1].y, a.bottom + 4);
    for (let k = r.length - 2; k >= 0; k--) if (r[k + 1].y - r[k].y < 14) r[k].y = r[k + 1].y - 14;
    g.save(); g.font = "700 11.5px Manrope, system-ui, sans-serif"; g.textBaseline = "middle";
    for (const x of r) {
      const c = typeof x.z.d.borderColor === "string" ? x.z.d.borderColor : tinta();
      g.fillStyle = c; g.strokeStyle = osc ? "#10263A" : "#FFFFFF"; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x.q.p.x, x.q.p.y, 3.2, 0, 2 * Math.PI); g.fill(); g.stroke();
      if (Math.abs(x.y - x.q.p.y) > 3) { g.strokeStyle = c; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x.q.p.x + 4, x.q.p.y); g.lineTo(x.q.p.x + 7, x.y); g.stroke(); }
      g.fillStyle = c; g.fillText(x.txt, x.q.p.x + 8, x.y);
    }
    g.restore();
  }

  // en una serie única, el máximo del período queda marcado con su valor y su fecha
  function maximo(ch, z) {
    const m = z.m, a = ch.chartArea; let jm = -1, vm = -Infinity;
    m.data.forEach((p, j) => { const v = m._parsed[j]; if (p && !p.skip && v && num(v.y) && v.y > vm) { vm = v.y; jm = j; } });
    const q = ultimo(m); if (jm < 0 || !q || m.data.length < 12 || q.j - jm < 3 || jm === 0) return;
    const p = m.data[jm], g = ch.ctx, c = typeof z.d.borderColor === "string" ? z.d.borderColor : tinta(), et = ch.data.labels && ch.data.labels[jm];
    const oro = oscuro() ? "#D4AB55" : "#C68113";
    g.save(); g.fillStyle = oro; g.beginPath(); g.arc(p.x, p.y, 3.2, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = oro; g.lineWidth = 0.9; g.beginPath(); g.moveTo(p.x, p.y - 4); g.lineTo(p.x, Math.max(a.top + 2, p.y - 14)); g.stroke();
    g.font = "700 11.5px Manrope, system-ui, sans-serif"; g.textBaseline = "alphabetic"; g.fillStyle = tinta();
    const t1 = fmt(vm, dec(vm)) + unidad(ch), t2 = et != null ? String(et).toUpperCase() : "", w = Math.max(g.measureText(t1).width, 60);
    let tx = p.x + 5; if (tx + w > a.right) tx = p.x - 5 - w;
    const ty = Math.max(a.top + 11, p.y - 16);
    g.fillText(t1, tx, ty); if (t2) { g.font = "600 9.5px Manrope, system-ui, sans-serif"; g.fillStyle = oscuro() ? "#B3C6D8" : "#455D73"; g.fillText(t2.slice(0, 16), tx, ty + 11); }
    void c; g.restore();
  }

  function valoresBarras(ch, bs) {
    const g = ch.ctx, horiz = ch.options.indexAxis === "y", a = ch.chartArea;
    const todos = bs.flatMap(z => z.m._parsed.map(v => v && (horiz ? v.x : v.y)).filter(num));
    const d = todos.every(v => Math.abs(v - Math.round(v)) < 1e-9) ? 0 : Math.max(...todos.map(Math.abs)) >= 100 ? 0 : 1;
    let ancho = Infinity; bs.forEach(z => z.m.data.forEach(e => { if (e) { const p = e.getProps(["width", "height"], true); ancho = Math.min(ancho, horiz ? p.height : p.width); } }));
    if (!(ancho >= (horiz ? 10 : 16))) return;
    g.save(); g.font = "700 11px Manrope, system-ui, sans-serif"; g.fillStyle = tinta();
    bs.forEach(z => z.m.data.forEach((e, j) => {
      const v = z.m._parsed[j] && (horiz ? z.m._parsed[j].x : z.m._parsed[j].y); if (!e || !num(v)) return;
      const t = fmt(v, d), p = e.getProps(["x", "y", "base"], true);
      if (horiz) { g.textBaseline = "middle"; g.textAlign = v < 0 ? "right" : "left"; g.fillText(t, Math.min(a.right + 36, Math.max(a.left - 30, p.x + (v < 0 ? -4 : 4))), p.y); }
      else { g.textAlign = "center"; g.textBaseline = v < 0 ? "top" : "bottom"; g.fillText(t, p.x, v < 0 ? p.y + 3 : p.y - 3); }
    }));
    g.restore();
  }

  // ---- v48 · animaciones de los gráficos (líneas de izquierda a derecha, barras desde el cero, puntos que aparecen, sello al final)
  // Solo cambian el dibujo: los datos del gráfico son los definitivos desde el primer momento. Se respetan «reducir movimiento»
  // y las pruebas automáticas (navigator.webdriver), donde todo se dibuja de una vez.
  const animOn = () => !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) && (!navigator.webdriver || window.__ecoAnimForzar === true);
  const AN = { visita: 1, mod: (location.hash.slice(1).split("/")[0] || "inicio") };
  const suave = t => 1 - Math.pow(1 - t, 3);
  const sinAnim = ch => !ch.canvas || ch.canvas.dataset.sinAcciones || ch.canvas.closest("dialog") || (ch.options.plugins && ch.options.plugins.ecoAnim === false);
  const duracion = ch => { const ts = ch.data.datasets.map((d, i) => ch.getDatasetMeta(i).type); return ts.includes("line") ? 600 : ts.includes("bar") ? 450 : 450; };
  const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; const ch = Ch.getChart(e.target); io.unobserve(e.target); if (ch && ch.$rev && ch.$rev.t0 == null) arrancar(ch);
  }), { threshold: 0.2 }) : null;
  function arrancar(ch) {
    const r = ch.$rev, cv = ch.canvas, dur = duracion(ch); r.t0 = performance.now(); ch.$ecoSello = 0;
    const paso = now => {
      if (!ch.ctx || ch.$rev !== r) return;
      const t = (now - r.t0) / dur; r.p = Math.min(1, Math.max(0, t)); ch.$ecoSello = t <= 1 ? 0 : Math.min(1, (now - r.t0 - dur) / 200);
      ch.draw();
      if (t < 1 + 200 / dur) requestAnimationFrame(paso); else { ch.$rev = null; ch.$ecoSello = 1; cv.dataset.rev = String(AN.visita); ch.draw(); }
    };
    requestAnimationFrame(paso);
  }
  function pendiente(ch) {
    if (!animOn() || sinAnim(ch) || ch.canvas.dataset.rev === String(AN.visita)) return;
    ch.$rev = { p: 0, t0: null }; ch.$ecoSello = 0;
    if (io) io.observe(ch.canvas); else { ch.$rev = null; ch.$ecoSello = 1; }
  }
  // al cambiar de módulo, los gráficos del módulo que se abre se vuelven a dibujar con su animación
  window.addEventListener("hashchange", () => {
    const m = location.hash.slice(1).split("/")[0] || "inicio"; if (m === AN.mod) return; AN.mod = m; AN.visita++;
    setTimeout(() => Object.values(Ch.instances || {}).forEach(ch => { if (ch && ch.canvas && ch.canvas.closest("main section.on") && !ch.$rev) { pendiente(ch); if (ch.$rev) ch.draw(); } }), 0);
  });
  Ch.register({
    id: "ecoAnim",
    afterInit(ch) { pendiente(ch); },
    beforeDatasetsDraw(ch) {
      const r = ch.$rev; if (!r || r.p >= 1 || !ch.chartArea) return;
      const a = ch.chartArea, g = ch.ctx, p = suave(r.p), ts = ch.data.datasets.map((d, i) => ch.getDatasetMeta(i).type);
      g.save(); ch.$recorte = true;
      if (ts.includes("line") || !ts.includes("bar")) {
        if (ts.includes("line")) { g.beginPath(); g.rect(a.left - 4, a.top - 8, (a.width + 8) * p, a.height + 16); g.clip(); }
        if (!ts.includes("line")) g.globalAlpha = p;   // dispersión: los puntos aparecen
      } else {
        const horiz = ch.options.indexAxis === "y", e = horiz ? ch.scales.x : (ch.scales.y || Object.values(ch.scales).find(q => q.axis === "y"));
        if (horiz) { const x0 = Math.min(a.right, Math.max(a.left, e.getPixelForValue(0))); g.beginPath(); g.rect(x0 - (x0 - a.left) * p, a.top - 2, (a.right - a.left) * p, a.height + 4); g.clip(); }
        else { const y0 = Math.min(a.bottom, Math.max(a.top, e.getPixelForValue(0))); g.beginPath(); g.rect(a.left - 2, y0 - (y0 - a.top) * p, a.width + 4, (a.bottom - a.top) * p); g.clip(); }
      }
    },
    afterDatasetsDraw(ch) { if (ch.$recorte) { ch.ctx.restore(); ch.$recorte = false; } },
    afterDestroy(ch) { if (io && ch.canvas) io.unobserve(ch.canvas); ch.$rev = null; }
  });

  // estado del resaltado: el elegido con un clic en la leyenda (fijos) y el que está bajo el cursor (hov)
  function aplicarEnfasis(ch) {
    if (ch.canvas && ch.canvas.dataset.sinAcciones) return;   // las copias para descargar conservan lo que se ve en pantalla
    const fijos = ch.$fijos && ch.$fijos.size ? ch.$fijos : null, hov = ch.$hov;
    ch.data.datasets.forEach(d => {
      if (!d.$orig) return;
      const on = (fijos ? fijos.has(d.label) : d.$resaltada) || (hov != null && d.label === hov);
      d.$on = on;
      if (on) { d.borderColor = d.$orig.c; d.borderWidth = Math.max(typeof d.$orig.w === "number" ? d.$orig.w : 2.2, 2.4); d.borderDash = d.$orig.dash || []; }
      else { d.borderColor = oscuro() ? GRIS_N : GRIS0; d.borderWidth = 1.3; d.borderDash = []; }
    });
  }
  const L1 = Ch.defaults.plugins.legend, click0 = L1.onClick;
  const conEnf = ch => !!(ch && ch.options.plugins && ch.options.plugins.ecoEstilo && ch.options.plugins.ecoEstilo.enfasis);
  L1.onClick = function (e, item, legend) {
    const ch = legend.chart; if (!conEnf(ch)) return click0.call(this, e, item, legend);
    const d = ch.data.datasets[item.datasetIndex]; if (!d || !d.$orig) return click0.call(this, e, item, legend);
    if (!ch.$fijos || !ch.$fijos.size) ch.$fijos = new Set(ch.data.datasets.filter(x => x.$orig && x.$resaltada).map(x => x.label));
    ch.$fijos.has(d.label) ? ch.$fijos.delete(d.label) : ch.$fijos.add(d.label);
    if (!ch.$fijos.size) ch.$fijos = null;
    ch.update("none");
  };
  L1.onHover = function (e, item, legend) { const ch = legend.chart; if (!conEnf(ch)) return; if (e.native && e.native.target) e.native.target.style.cursor = "pointer"; const d = ch.data.datasets[item.datasetIndex]; const l = d && d.$orig ? d.label : null; if (ch.$hov !== l) { ch.$hov = l; ch.update("none"); } };
  L1.onLeave = function (e, item, legend) { const ch = legend.chart; if (!conEnf(ch)) return; if (e.native && e.native.target) e.native.target.style.cursor = ""; if (ch.$hov != null) { ch.$hov = null; ch.update("none"); } };

  Ch.register({
    id: "ecoEstilo",
    defaults: { fin: false, barras: false, enfasis: false },
    beforeUpdate(ch, _a, op) { if (op && op.enfasis) aplicarEnfasis(ch); },
    beforeDatasetsDraw(ch, _a, op) {
      // v55 · la trama grabada va bajo la curva siempre que quede una sola visible: también en gráficos con eje derecho o con
      // muchas series, y cuando se apagan las demás desde la leyenda (antes dependía de los rótulos al final de las curvas)
      if (!op || !ch.chartArea || ch.chartArea.width < 240) return;
      const vs = visibles(ch);
      if (vs.length === 1 && vs[0].m.type === "line" && !vs[0].d.fill && vs[0].d.borderWidth !== 0 && vs[0].d.showLine !== false) trama(ch, vs[0]);
    },
    afterDatasetsDraw(ch, _a, op) {
      if (!op || !ch.chartArea || ch.chartArea.width < 240 || (ch.$rev && ch.$rev.p < 1)) return;
      const vs = visibles(ch), g = ch.ctx; g.save(); g.globalAlpha = ch.$ecoSello == null ? 1 : ch.$ecoSello;
      if (op.fin) {
        const ls = vs.filter(z => z.m.type === "line" && !z.d.fill && z.d.borderWidth !== 0 && z.d.label && (!op.enfasis || !z.d.$orig || z.d.$on));
        if (ls.length && ls.length <= 6) rotulosFin(ch, ls);
        if (ls.length === 1 && vs.length === 1) maximo(ch, ls[0]);
      }
      if (op.barras) { const bs = vs.filter(z => z.m.type === "bar"); if (bs.length) valoresBarras(ch, bs); }
      g.restore();
    }
  });

  // leyenda: trazo corto con el mismo rayado de la curva; cuadrado para barras y áreas; punto para dispersión
  const L0 = Ch.defaults.plugins.legend.labels, gen0 = L0.generateLabels, cuadros = {};
  const cuadro = (c, redondo) => { const k = String(c) + (redondo ? "o" : ""); if (cuadros[k]) return cuadros[k]; const cv = document.createElement("canvas"); cv.width = cv.height = 11; const x = cv.getContext("2d"); x.fillStyle = c;
    if (redondo) { x.beginPath(); x.arc(5.5, 5.5, 4.5, 0, 2 * Math.PI); x.fill(); } else x.fillRect(0, 0, 11, 11); return (cuadros[k] = cv); };
  Object.assign(L0, {
    usePointStyle: true, pointStyleWidth: 22, boxHeight: 8, padding: 14, font: { weight: "600" },
    generateLabels(c) {
      const it = gen0.call(this, c);
      it.forEach(l => {
        const d = c.data.datasets[l.datasetIndex]; if (!d) return; const m = c.getDatasetMeta(l.datasetIndex);
        if (m.type === "bar" || (d.fill && !(d.borderWidth > 0))) { const f = Array.isArray(d.backgroundColor) ? d.backgroundColor[0] : d.backgroundColor; l.pointStyle = cuadro(typeof f === "string" ? f : "#005872"); }
        else if (m.type === "scatter" && !d.showLine) { const f = Array.isArray(d.backgroundColor) ? d.backgroundColor[0] : d.backgroundColor; l.pointStyle = cuadro(typeof f === "string" ? f : "#005872", true); }
        else {  // con usePointStyle, Chart.js toma el estilo del primer punto: el trazo, el color y el rayado se leen de la curva
          l.pointStyle = "line"; l.lineCap = "butt"; l.lineDash = d.borderDash || [];
          l.lineWidth = Math.min(3, Math.max(1.5, typeof d.borderWidth === "number" ? d.borderWidth : 2.2));
          if (typeof d.borderColor === "string") l.strokeStyle = d.borderColor;
        }
      });
      return it;
    }
  });
  Ch.defaults.plugins.legend.align = "start";

  // v54 · correlogramas del catálogo (tipos 05 y 06): tallos finos con punto en la punta, banda del 95 % sombreada con borde
  // rayado, eje de valores ajustado a los datos y, arriba a la derecha, el ancho de la banda de ruido blanco. vals trae el
  // rezago 0 en la posición 0 (se omite); banda es un número o un vector por rezago (Bartlett).
  function correlograma(id, vals, banda, nombre) {
    const v = (vals || []).slice(1), L = v.length, labs = Array.from({ length: L }, (_, i) => String(i + 1));
    const sup = Array.isArray(banda) ? banda.slice(1, L + 1) : labs.map(() => banda);
    const osc = oscuro(), tallo = osc ? "#83BDE8" : PALETA[0], bordeBanda = osc ? "rgba(131,189,232,.6)" : "rgba(0,88,114,.42)", relleno = osc ? "rgba(131,189,232,.16)" : "rgba(30,140,178,.17)";
    const fija = !Array.isArray(banda) && num(banda);
    const nota = fija ? "Ruido blanco · ±" + fmt(banda, 3) : "Banda de Bartlett del 95 %";
    const bs = sup.filter(num), a0 = Math.max(0.1, ...v.filter(num), ...bs) * 1.08, b0 = Math.max(0.1, ...v.filter(num).map(x => -x), ...bs) * 1.08;
    // eje en múltiplos redondos con el cero siempre marcado (paso de 0,1, 0,2 o 0,5 según el rango, para no pasar de siete rótulos)
    const paso = a0 + b0 <= 0.62 ? 0.1 : a0 + b0 <= 1.22 ? 0.2 : 0.5, arriba = Math.min(1, Math.ceil(a0 / paso - 1e-9) * paso), abajo = Math.min(1, Math.ceil(b0 / paso - 1e-9) * paso);
    window.chart(id, { type: "bar", data: { labels: labs, datasets: [
      { type: "line", label: "Banda del 95 %", data: sup, borderColor: bordeBanda, borderWidth: 1, borderDash: [4, 3], pointRadius: 0, fill: false, order: 3, tension: 0 },
      { type: "line", label: "", data: sup.map(x => num(x) ? -x : null), borderColor: bordeBanda, borderWidth: 1, borderDash: [4, 3], pointRadius: 0, fill: "-1", backgroundColor: relleno, order: 3, tension: 0 },
      { type: "bar", label: nombre, data: v, backgroundColor: tallo, borderWidth: 0, barThickness: 2, order: 2 },
      { type: "line", label: nombre, data: v, showLine: false, pointRadius: 3.6, pointHoverRadius: 5, pointBackgroundColor: tallo, pointBorderWidth: 0, borderColor: tallo, order: 1 }] },
      options: { interaction: { mode: "index", intersect: false },
        plugins: { ecoEstilo: false, legend: { display: false },
          title: { display: true, position: "bottom", text: nota, align: "end", color: osc ? "#B3C6D8" : "#46566A", font: { size: 11.5, weight: "500" }, padding: { top: 6, bottom: 0 } },
          tooltip: { filter: c => c.datasetIndex === 3, callbacks: { title: it => "Rezago " + (it[0] ? it[0].label : ""), label: c => nombre + ": " + fmt(c.parsed.y, 3) } } },
        scales: { x: { title: { display: true, text: "Rezago" }, ticks: { autoSkip: true, maxRotation: 0 } }, y: { min: -abajo, max: arriba, ticks: { stepSize: paso, autoSkip: false, callback: x => fmt(Math.round(x * 10) / 10, 1) } } } } });
  }
  window.ECO_GRAF = { PALETA, NOCHE_PAL, preparar, color, animOn, GRIS: GRIS0, correlograma };
})();
