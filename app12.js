// v40 (Etapa 10) · Asistente de consulta rápida, sin IA. La interfaz arma el contexto con los mismos datos de la página
// (series, pobreza, dólar del día, riesgo país, REM y futuros), le pasa la pregunta a consulta.js y muestra la respuesta como
// conversación, con fuente, botones para ir a la herramienta y sugerencias clickeables. La conversación se guarda en este
// navegador (localStorage) y se borra solo con «Nueva conversación». La pregunta nunca sale del navegador.
{
const A = window.APP, { E, $ } = A;
const LS = "ecoarg.asistente.conversacion.v1", MAX = 200;
const css = document.createElement("style");
css.textContent = ".sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0}" +
  "#asLog{display:flex;flex-direction:column;gap:12px;margin:0 0 12px}.as-m{max-width:94%;line-height:1.55;font-size:15px}.as-yo{align-self:flex-end;background:var(--card);border:1px solid var(--line);border-radius:14px 14px 4px 14px;padding:8px 12px}" +
  ".as-el{align-self:flex-start}.as-fu{color:var(--mute);font-size:12.5px;margin:4px 0 0}.as-ch{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}.as-ch button{font:inherit;font-size:13px;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:16px;padding:4px 11px;cursor:pointer}" +
  ".as-ch button.as-ir{border-color:var(--oro,#c9a227);font-weight:650}.as-ch button:hover{background:var(--card)}.as-form{display:flex;gap:8px;position:sticky;bottom:0;background:var(--bg);padding:8px 0 0}.as-form .grow{flex:1}.as-form input{width:100%}";
document.head.append(css);
const leer = () => { try { const x = JSON.parse(localStorage.getItem(LS) || "[]"); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
const escribir = L => { try { localStorage.setItem(LS, JSON.stringify(L.slice(-MAX))); } catch (e) { /* sin almacenamiento: la conversación dura mientras la página esté abierta */ } };
let conv = leer();

function contexto() {
  const M = window.ECO_MERC || {}, dolar = {}, V = A.dolarVivo;
  const casas = (M.dolarHoy && M.dolarHoy.casas) || [];
  for (const k of ["oficial", "mayorista", "bolsa", "contadoconliqui", "blue", "tarjeta", "cripto"]) {
    let x = null;
    try { if (window.ECO_COT && E.ultimoDolar) x = E.ultimoDolar(window.ECO_COT, k, V && V.datos && V.datos[k]); } catch (e) { x = null; }
    const c = casas.find(z => z[0] === k), foto = c ? { venta: c[3], compra: c[2], fecha: String(c[4]).slice(0, 10), origen: "foto" } : null;
    const vivo = V && V.datos && V.datos[k] && Number.isFinite(V.datos[k].venta) ? { venta: V.datos[k].venta, fecha: V.datos[k].fecha, origen: "vivo" } : null;
    const cand = [x, vivo, foto].filter(z => z && Number.isFinite(z.venta) && z.fecha).sort((a, b) => a.fecha < b.fecha ? 1 : -1)[0];
    // v41 (auditoría H08): la punta compradora, cuando la fuente la trae para la misma fecha, para quien vende dólares
    const compra = Number.isFinite(cand && cand.compra) ? cand.compra : foto && cand && foto.fecha === cand.fecha && Number.isFinite(foto.compra) ? foto.compra : vivo && cand && vivo.fecha === cand.fecha && V.datos[k] && Number.isFinite(V.datos[k].compra) ? V.datos[k].compra : null;
    if (cand) dolar[k] = { venta: cand.venta, compra, fecha: cand.fecha, fuente: cand.origen === "cierre" ? "ArgentinaDatos" : "DolarApi" };
  }
  return { SR: A.SR, POB: window.EPH_POB, POB_OF: A.POB_OFICIAL, MERC: M, dolar, riesgo: E.riesgoDiarioEstado ? E.riesgoDiarioEstado() : null };
}

const el = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
function pintarMensaje(m) {
  if (m.rol === "yo") return el("div", "as-m as-yo", m.texto);
  const d = el("div", "as-m as-el"); d.append(el("div", null, m.texto));
  if (m.fuente) d.append(el("p", "as-fu", "Fuente: " + m.fuente));
  const acc = m.acciones || [], sug = m.sugerencias || [];
  if (acc.length || sug.length) {
    const ch = el("div", "as-ch");
    for (const [t, dest] of acc) { const b = el("button", "as-ir", t); b.type = "button"; b.dataset.dest = JSON.stringify(dest); if (m.calc) b.dataset.calc = JSON.stringify(m.calc); ch.append(b); }
    for (const t of sug) { const b = el("button", null, t); b.type = "button"; b.dataset.q = t; ch.append(b); }
    d.append(ch);
  }
  return d;
}
function pintar() {
  const log = $("asLog"); log.replaceChildren();
  const L = conv.length ? conv : [{ rol: "el", texto: E.consulta.BIENVENIDA, sugerencias: E.consulta.SUGERENCIAS_INICIO }];
  for (const m of L) log.append(pintarMensaje(m));
  // v43: se desplaza solo la conversación, nunca la página (con el asistente cerrado, scrollIntoView movía la página al cargar)
  requestAnimationFrame(() => { const u = log.lastElementChild; if (!u || log.closest("[hidden]")) return; log.scrollTop = log.scrollHeight; });
}
function preguntar(q) {
  q = String(q || "").trim(); if (!q) { $("asQ").focus(); return; }
  let r; try { r = E.consulta.responder(q, contexto()); } catch (e) { r = { texto: "No pude responder esa consulta por un error interno. Probá con otra o avisanos.", sugerencias: E.consulta.SUGERENCIAS_INICIO }; }
  conv.push({ rol: "yo", texto: q, t: Date.now() }, { rol: "el", texto: r.texto, fuente: r.fuente, acciones: r.acciones, sugerencias: r.sugerencias, calc: r.calc, intencion: r.intencion, t: Date.now() });
  escribir(conv); $("asQ").value = ""; pintar();
}
$("asForm").addEventListener("submit", e => { e.preventDefault(); preguntar($("asQ").value); });
$("asNueva").addEventListener("click", () => { conv = []; escribir(conv); pintar(); $("asQ").focus(); });
$("asLog").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.q) { preguntar(b.dataset.q); return; }
  if (!b.dataset.dest) return;
  const d = JSON.parse(b.dataset.dest);
  if (typeof d === "string") {
    if (window.matchMedia("(max-width: 900px)").matches && A.abrirAsistente) A.abrirAsistente(false);
    location.hash = d;
    if (d === "#finanzas/est" && b.dataset.calc) setTimeout(() => { const c = JSON.parse(b.dataset.calc); document.querySelector('#estSeg [data-e="ct"]')?.click(); for (const [id, v] of Object.entries({ ctV: c.tna, ctT: "tna", ctN: c.dias, ctP: c.dias, ctB: c.base })) { const x = $(id); if (x) x.value = String(v); } $("ctB")?.dispatchEvent(new Event("change")); }, 300);
  } else if (d.serie && A.abrirSerie) A.abrirSerie(d.serie);
  else if (d.buscar) { location.hash = "#observatorio/cat"; setTimeout(() => { const x = $("xpQ"); if (x) { x.value = d.buscar; x.dispatchEvent(new Event("input", { bubbles: true })); x.focus(); } }, 300); }
});
A.asistenteConversacion = () => conv.slice();
pintar();
}
