/* v40 (Etapa 10) · Batería de preguntas típicas del asistente de consulta rápida (sin IA). Uso: node tests/test_consulta.js
   Cada caso fija la intención esperada y lo que la respuesta tiene que decir (y no decir). Además, ninguna respuesta puede
   mostrar códigos internos (identificadores de series, evidencias [evN], guiones bajos) ni índices crudos donde corresponde
   una variación. Las cifras se contrastan con un cálculo independiente sobre las mismas series. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const R = path.join(__dirname, "..");
const ctx = { console, Intl, Math, Date, JSON, Number, String, Array, Object, Map, Set, RegExp, isFinite };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["data.js", "catalogo.js", "datos_meta.js", "nucleo_series.js", "core.js", "mercado.js", "eph_pobreza.js", "consulta.js"]) vm.runInContext(fs.readFileSync(path.join(R, f), "utf8"), ctx, { filename: f });
const E = ctx.ECO, SR = E.buildSeries(ctx.ECO_DATA), M = ctx.ECO_MERC;
const dolar = {}; for (const c of M.dolarHoy.casas) dolar[c[0]] = { venta: c[3], compra: c[2], fecha: String(c[4]).slice(0, 10), fuente: "DolarApi" };
const C = { SR, POB: ctx.EPH_POB, POB_OF: { p: { "2025S2": 28.2, "2026S1": 32.3 }, i: { "2026S1": 7.5 } }, MERC: M, dolar, riesgo: { valor: 791, fecha: "2026-12-25", fuente: "ArgentinaDatos (EMBI de JP Morgan)" } };
const nf = (v, d = 1) => new Intl.NumberFormat("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const ult = k => { const s = SR.S[k]; for (let i = s.v.length - 1; i >= 0; i--) if (s.v[i] != null) return { v: s.v[i], t: SR.idx[i], i }; };
const en = (k, t) => { const i = SR.idx.indexOf(t); return SR.S[k].v[i]; };
const ipcU = ult("ipc"), acum2025 = (en("ipc", 2025 * 12 + 11) / en("ipc", 2024 * 12 + 11) - 1) * 100;
const emae = ult("emaea"), infm = ult("infm"), desoc = ult("desoc"), pobQ = ctx.EPH_POB.nat[ctx.EPH_POB.nat.length - 1];
const CASOS = [
  // saludo, ayuda, cierre
  ["hola", "saludo", ["Hola"]], ["Buenas tardes", "saludo", ["Hola"]], ["gracias", "gracias", ["De nada"]], ["chau", "despedida", ["Hasta luego"]],
  ["ayuda", "ayuda", ["inflación", "dólar", "pobreza"]], ["¿Qué podés hacer?", "ayuda", ["sin inteligencia artificial"]],
  // indicadores
  ["¿Cómo viene la actividad?", "actividad", ["EMAE", "interanual", nf(Math.abs(emae.v))], ["índice"]],
  ["¿La economía está creciendo?", "actividad", ["interanual"]],
  ["¿Cuánto es la pobreza?", "pobreza", [nf(pobQ.p) + "%", "indigencia"]], ["indigencia", "pobreza", ["indigencia"]],
  ["¿A cuánto está el dólar hoy?", "dolar", ["oficial", "MEP", "blue", "venta"]], ["dólar blue", "dolar", ["blue", "$ " + new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(dolar.blue.venta)]],
  ["cotización del MEP", "dolar", ["MEP"]], ["contado con liqui", "dolar", ["contado con liquidación"]],
  ["¿Cuál es la inflación?", "inflacion", [nf(infm.v) + "% mensual", "12 meses", "núcleo"]], ["inflación de este mes", "inflacion", ["mensual"]],
  ["riesgo país", "riesgo", ["791 puntos básicos", "25/12/2026"]], ["desempleo", "desocupacion", [nf(desoc.v) + "%", "trimestre"]],
  ["empleo registrado", "empleo", ["trabajadores registrados"]], ["reservas del BCRA", "reservas", ["US$", "millones"]],
  ["salario real", "salarios", ["descontada la inflación", "interanual"]], ["¿cuánto paga un plazo fijo?", "tasas", ["plazo fijo", "TNA"]],
  ["base monetaria", "base", ["billones"]], ["balanza comercial", "comercio", ["exportaron", "importaron"]],
  ["déficit fiscal", "fiscal", ["resultado primario", "% del PIB"]], ["PIB", "pib", ["PIB real", "trimestre"]],
  ["industria", "industria", ["IPI", "interanual"]], ["construcción", "construccion", ["ISAC"]], ["tipo de cambio real", "tcr", ["multilateral"]],
  ["recaudación", "recaudacion", ["% del PIB"]],
  // expectativas
  ["¿Qué espera el REM?", "expectativas", ["REM", "12 meses", "dólar"]], ["expectativas de inflación", "expectativas", ["REM"]], ["dólar futuro", "futuro", ["A3", "contrato"]],
  // definiciones
  ["¿Qué es el EMAE?", "definicion", ["Estimador Mensual"]], ["¿qué es el riesgo país?", "definicion", ["puntos básicos"]], ["¿qué significa la brecha?", "definicion", ["brecha"]],
  ["¿Qué es la TNA?", "definicion", ["tasa nominal"]], ["¿qué es la inflación núcleo?", "definicion", ["estacionales"]], ["¿qué es el REM?", "definicion", ["encuesta"]],
  ["¿qué es la canasta básica?", "definicion", ["canasta básica total"]], ["¿qué es el dólar MEP?", "definicion", ["bono"]],
  // calculadoras
  ["inflación acumulada en 2025", "acumulada", [nf(acum2025) + "%", "enero de 2025", "diciembre de 2025"]],
  ["inflación acumulada desde enero de 2024 hasta junio de 2026", "acumulada", [nf((en("ipc", 2026 * 12 + 5) / en("ipc", 2023 * 12 + 11) - 1) * 100) + "%"]],
  ["inflación acumulada", "acumulada", ["desde qué mes"]],
  ["Convertí TNA 30% a TEA a 30 días", "tasa", ["34,50%"]], ["Convertir TNA 30% a TEA, 30 días, base 365", "tasa", ["34,50%"]], ["TEA 40% a TNA", "tasa", ["TNA de"]],
  ["convertí 100.000 pesos a dólares", "conversion", ["US$", "oficial", "blue"]], ["cuántos pesos son 500 dólares", "conversion", ["$ ", "al oficial"]],
  // pedidos que se hacen en otra herramienta
  ["Estimá el traspaso desde 2017", "herramienta", ["Análisis"]], ["armame un informe", "herramienta", ["Informes"]], ["quiero valuar mi empresa", "herramienta", ["Valuación"]],
  ["hacé un pronóstico ARIMA de la inflación", "herramienta", ["Pronósticos"]], ["dónde están mis trabajos guardados", "herramienta", ["Mis trabajos"]],
  // series puntuales y lo que no sabe
  // v41 · casos de la auditoría (H08 y H13)
  ["Inflación acumulada entre enero y marzo de 2025", "acumulada", [nf((en("ipc", 2025 * 12 + 2) / en("ipc", 2024 * 12 + 11) - 1) * 100) + "%", "enero de 2025 a marzo de 2025"]],
  ["inflación en 2020", "inflacion", ["diciembre de 2020", "en todo 2020"], [String(ultimo2026 = "2026")]],
  ["desocupación en 2019", "desocupacion", ["cuarto trimestre de 2019"], ["2026"]],
  ["Convertí TNA −10% a TEA", "tasa", ["TNA de -10%", "TEA de -9,55%"]], ["TNA 30% a TEA a 0 días", "tasa", ["entera de días"]],
  ["cuántos pesos recibo si vendo 100 dólares al oficial", "conversion", ["$ " + new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(100 * dolar.oficial.compra), "precio de compra"]],
  ["PIB per cápita", "pibpc", ["por habitante", "US$"]], ["inflación en 2035", "periodo", ["No tengo ese dato para 2035"]], ["dólar blue en 2020", "periodo", ["Datos"]],
  ["pobreza", "pobreza", ["dato oficial del INDEC", "32,3%", "cálculo propio"]],
  ["exportaciones de cereales", "serie", ["Exportaciones de cereales", "US$"]], ["¿quién ganó el mundial?", "desconocida", ["No tengo una respuesta preparada"]], ["asdfgh", "desconocida", ["Buscar"]]
];
let ok = 0; const fallos = []; var ultimo2026;
for (const [q, intencion, debe, noDebe] of CASOS) {
  const r = E.consulta.responder(q, C), txt = r.texto + " " + (r.fuente || ""), prob = [];
  if (r.intencion !== intencion) prob.push("intención " + r.intencion + " en lugar de " + intencion);
  for (const d of debe || []) if (!txt.includes(d) && !(r.acciones || []).some(a => a[0].includes(d))) prob.push("falta «" + d + "»");
  for (const d of noDebe || []) if (txt.includes(d)) prob.push("no debería decir «" + d + "»");
  if (/\[ev\d|_[a-z]|\bbcra_|\bundefined\b|\bNaN\b|null/.test(txt)) prob.push("muestra códigos internos o valores vacíos");
  if (!r.sugerencias.length && !r.acciones.length && !["despedida"].includes(r.intencion)) prob.push("sin sugerencias ni acciones para seguir");
  if (prob.length) fallos.push(q + " → " + prob.join("; ") + "\n      " + r.texto); else ok++;
  console.log((prob.length ? "  FALLA " : "  ok    ") + q);
}
// propiedades generales
const extra = [
  ["la respuesta es una función pura: la misma pregunta da el mismo texto", () => E.consulta.responder("inflación", C).texto === E.consulta.responder("inflación", C).texto],
  ["sin eval, sin red y sin escribir almacenamiento en el motor", () => { const s = fs.readFileSync(path.join(R, "consulta.js"), "utf8"); return !/\beval\s*\(|new Function|fetch\s*\(|XMLHttpRequest|localStorage|innerHTML/.test(s); }],
  ["sin dólar del día cargado no inventa una cotización", () => /No tengo una cotización/.test(E.consulta.responder("dólar hoy", Object.assign({}, C, { dolar: {} })).texto)],
  ["el riesgo país sin dato diario usa el cierre mensual y lo dice", () => /cerró .* en .* puntos básicos/.test(E.consulta.responder("riesgo país", Object.assign({}, C, { riesgo: null })).texto)]
];
for (const [n, f] of extra) { let r = false; try { r = f(); } catch (e) { r = false; } if (r) { ok++; console.log("  ok    " + n); } else { fallos.push(n); console.log("  FALLA " + n); } }
if (fallos.length) console.log("\n" + fallos.join("\n"));
console.log(`\n${ok} pasaron, ${fallos.length} fallaron.`);
process.exit(fallos.length ? 1 : 0);
