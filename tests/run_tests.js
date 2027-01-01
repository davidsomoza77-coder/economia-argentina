// Pruebas automáticas de ECONOMÍA Argentina. Uso: node tests/run_tests.js
// No requiere dependencias: carga los motores de cálculo y los datos como lo hace el navegador.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Map, Set, isFinite, isNaN, parseFloat, parseInt, TextEncoder, crypto: require("crypto").webcrypto };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
["data.js", "catalogo.js", "nucleo_series.js", "core.js", "core2.js", "core3.js", "core4.js", "core5.js", "core6.js", "esquemas.js", "contrato.js", "informes.js", "registro.js", "datos_meta.js", "manifiesto_datos.js", "eph_pobreza.js", "mercado.js", "cotizaciones.js", "calibracion.js", "empresas.js", "valuacion.js", "series_pruebas.js"].forEach(load);
const E = ctx.ECO, SR = E.buildSeries(ctx.ECO_DATA), G = JSON.parse(fs.readFileSync(path.join(__dirname, "golden.json"), "utf8"));

let pass = 0, fail = 0; const out = [];
const t = (id, name, fn) => { try { const r = fn(); if (r === true) { pass++; out.push("  ok    " + id + " · " + name); } else { fail++; out.push("  FALLA " + id + " · " + name + (r ? " → " + r : "")); } } catch (e) { fail++; out.push("  FALLA " + id + " · " + name + " → excepción: " + e.message); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const allNear = (a, b, tol) => a.length === b.length && a.every((v, i) => near(v, b[i], tol)) || `${JSON.stringify(a.map(v => +v.toPrecision(8)))} vs ${JSON.stringify(b.map(v => +v.toPrecision(8)))}`;
const at = s => SR.idx.indexOf(E.mi(s));

/* ---------- 01 · Importación de CSV ---------- */
t("01", "punto y coma con decimal punto: 1.25 sigue siendo 1,25", () => { const r = E.parseCSV("x;y\n1.25;2.50"); return r.cols.x.v[0] === 1.25 && r.cols.y.v[0] === 2.5 || JSON.stringify(r.cols); });
t("01", "formato argentino: 1.234,5 → 1234,5", () => { const r = E.parseCSV("x;y\n1.234,5;2,5\n3;4"); return r.cols.x.v[0] === 1234.5 && r.cols.y.v[0] === 2.5 && r.dec === "," || JSON.stringify(r.cols); });
t("01", "formato anglosajón con miles entre comillas", () => { const r = E.parseCSV('x,y\n1.25,"1,234.5"\n3,4'); return r.cols.y.v[0] === 1234.5 && r.cols.x.v[0] === 1.25 || JSON.stringify(r.cols); });
t("01", "tabulado", () => { const r = E.parseCSV("a\tb\n1.5\t2\n3\t4"); return r.sep === "\t" && r.cols.a.v[0] === 1.5; });
t("01", "comillas escapadas y celdas multilínea", () => { const r = E.parseCSV('a,b\n"dijo ""hola""",2\n"dos\nlíneas",3'); return r.cols.a.v[0] === 'dijo "hola"' && r.cols.a.v[1] === "dos\nlíneas" && r.cols.b.v[1] === 3 && r.n === 2; });
t("01", "columnas repetidas se renombran", () => { const r = E.parseCSV("x,x\n1,2\n3,4"); return r.head.join("|") === "x|x (2)" && r.dupCols.length === 1; });
t("01", "filas con más campos se descartan y se informan", () => { const r = E.parseCSV("x,y\n1,2\n3,4,5\n6,7"); return r.n === 2 && r.badRows.length === 1 && r.badRows[0].line === 3; });
t("01", "decimal forzado por el usuario", () => { const r = E.parseCSV("x;y\n1,5;2\n3;4", { sep: ";", dec: "," }); return r.cols.x.v[0] === 1.5; });
t("01", "faltantes y valores no numéricos se cuentan", () => { const r = E.parseCSV("x,y\n1,2\n,3\nabc,4\n5,6\n7,8\n9,10"); return r.missing.x === 1 && r.invalid.x === 1 && r.cols.x.num; });

/* ---------- N08 · Colisiones de encabezados ---------- */
t("N08", "x,x,x (2): tres columnas sin pisarse", () => { const r = E.parseCSV("x,x,x (2)\n1,2,3\n4,5,6"); const vals = r.head.map(h => r.cols[h].v.join("|")); return r.head.length === 3 && new Set(r.head).size === 3 && vals.join(";") === "1|4;2|5;3|6" || JSON.stringify({ head: r.head, vals }); });
t("N08", "duplicados múltiples y encabezados vacíos", () => { const r = E.parseCSV("a,a,a,,a (2),\n1,2,3,4,5,6"); return r.head.length === 6 && new Set(r.head).size === 6 && r.head.map(h => r.cols[h].v[0]).join(",") === "1,2,3,4,5,6" || JSON.stringify(r.head); });
t("N08", "nombres reservados (__proto__, constructor, toString)", () => { const r = E.parseCSV("__proto__;constructor;toString\n1,5;2;3"); return r.head.length === 3 && r.cols["__proto__"].v[0] === 1.5 && r.cols["constructor"].v[0] === 2 && r.cols["toString"].v[0] === 3 || JSON.stringify(r.head); });
t("N08", "correspondencia columna original → identificador", () => { const r = E.parseCSV("x,x\n1,2"); return Array.isArray(r.map) && r.map.length === 2 && r.map[1].orig === "x" && r.map[1].id !== "x" && r.map[1].col === 2; });
t("N08", "duplicados con decimal coma y con decimal punto", () => { const a = E.parseCSV("v;v\n1,5;2,5"), b = E.parseCSV("v,v\n1.5,2.5"); return a.cols[a.head[1]].v[0] === 2.5 && b.cols[b.head[1]].v[0] === 2.5; });

/* ---------- N09 · Nulos, tipos y ponderadores ---------- */
const XT = [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5]];
t("N09", "null en y se rechaza (no se toma como 0)", () => E.ols([1, 2, null, 4, 6], XT) === null && /faltantes|no numéricos/.test(E.olsErr));
t("N09", "null, NaN, Infinity, string y booleano en X se rechazan", () => [null, NaN, Infinity, "3", true].every(bad => { const X = XT.map(r => r.slice()); X[2][1] = bad; return E.ols([1, 2, 3, 4, 6], X) === null; }));
t("N09", "ponderadores nulos, negativos, string o booleanos se rechazan", () => [null, -1, "2", true, NaN].every(bad => E.ols([1, 2, 3, 4, 6], XT, { w: [1, 1, bad, 1, 1] }) === null));
t("N09", "conglomerado faltante se rechaza", () => E.ols([1, 2, 3, 4, 6, 7], XT.concat([[1, 6]]), { se: "cluster", cl: ["a", "a", null, "b", "b", "b"] }) === null && /conglomerado/.test(E.olsErr));
t("N09", "matriz no rectangular se rechaza", () => E.ols([1, 2, 3, 4], [[1, 1], [1, 2, 9], [1, 3], [1, 4]]) === null);
t("N09", "logit y probit rechazan null en y o X", () => { const X = [], y = []; for (let i = 0; i < 40; i++) { X.push([1, i / 10]); y.push(i % 3 === 0 ? 1 : 0); } const y2 = y.slice(); y2[5] = null; const X2 = X.map(r => r.slice()); X2[7][1] = null; return E.binary(y2, X, null, "logit") === null && E.binary(y, X2, null, "probit") === null; });
t("N09", "logit multinomial rechaza categorías no enteras o nulas", () => E.mlogit([0, 1, null, 2, 1, 0], [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6]], null, 3) === null);
t("N09", "regresión de series: valores no numéricos no entran como cero", () => { const idx = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => i + E.mi("2020-01")); const S = { Y: { n: "y", v: [1, 2, NaN, 4, 5, 6, 8, 8, 9, 11] }, X: { n: "x", v: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] } }; const r = E.tsReg({ idx, S }, { y: "Y", x: ["X"], lags: 0, from: idx[0], to: idx[9], se: "clasico" }); return r.err ? true : r.n === 9; });

/* ---------- N11 · Ajustados con ponderadores ---------- */
t("N11", "MCP: el ajustado es Xβ (2,3 en x = 2), no y − residuo ponderado", () => { const r = E.ols([1, 2, 4, 8], [[1, 1], [1, 2], [1, 3], [1, 4]], { w: [1, 2, 3, 4] }); return near(r.b[0], -2.9) && near(r.b[1], 2.6) && near(r.fitted[1], 2.3) && near(r.resid[1], 2 - 2.3) || [r.b, r.fitted]; });
t("N11", "con pesos unitarios, residuo ponderado y sin ponderar coinciden", () => { const r = E.ols([1, 2, 4, 8], [[1, 1], [1, 2], [1, 3], [1, 4]], { w: [1, 1, 1, 1] }); return r.resid.every((v, i) => near(v, r.e[i])); });

/* ---------- N12 · Calendario y frecuencias ---------- */
t("N12", "tramo continuo más largo: un hueco corta la serie", () => { const t0 = [0, 1, 3, 4, 5, 6]; const r = E.longestRun(t0, 1); return r.from === 2 && r.to === 5; });
t("N12", "mensual con febrero faltante: enero no es el rezago de marzo", () => { const idx = []; for (let i = 0; i < 40; i++) idx.push(E.mi("2020-01") + i); const y = idx.map((_, i) => Math.sin(i) + i * 0.1), x = idx.map((_, i) => Math.cos(i)); y[1] = null; const r = E.tsReg({ idx, S: { Y: { n: "y", v: y }, X: { n: "x", v: x } } }, { y: "Y", x: ["X"], lags: 1, ylag: true, from: idx[0], to: idx[39], se: "clasico" }); return !r.lab.includes(idx[2]) && !r.lab.includes(idx[1]); });
t("N12", "series trimestrales: los rezagos se cuentan en trimestres", () => { const idx = []; for (let i = 0; i < 60; i++) idx.push(E.mi("2015-01") + i); const q = v => idx.map((t, i) => t % 3 === 2 ? v(i) : null); const S = { Y: { n: "y", f: "T", v: q(i => Math.sin(i / 3) + i / 30) }, X: { n: "x", f: "T", v: q(i => Math.cos(i / 3)) } }; const r = E.tsReg({ idx, S }, { y: "Y", x: ["X"], lags: 1, ylag: true, from: idx[0], to: idx[59], se: "clasico" }); return !r.err && r.step === 3 && r.n >= 15 && /t−1 trim/.test(r.names.join("|")) || r.err || r.names; });
t("N12", "frecuencias mixtas en una regresión se bloquean", () => { const idx = []; for (let i = 0; i < 60; i++) idx.push(E.mi("2015-01") + i); const S = { Y: { n: "y", v: idx.map((_, i) => i % 7) }, X: { n: "x", f: "T", v: idx.map((t, i) => t % 3 === 2 ? i : null) } }; const r = E.tsReg({ idx, S }, { y: "Y", x: ["X"], lags: 0, from: idx[0], to: idx[59], se: "clasico" }); return !!r.err && /frecuencia/.test(r.err); });

/* ---------- 02 · Traspaso dinámico ---------- */
const PT = E.passThrough(SR);
// Valor con los datos del primer release real (13/12/2026); con los datos redondeados de la v16 era 30,5789%
t("02", "traspaso acumulado a 3 meses = 30,5775%", () => near(PT.c3 * 100, 30.5775, 1e-5) || PT.c3 * 100);
t("02", "largo plazo = 56,14% y solo con |ρ| < 1", () => PT.stable && near(PT.lr * 100, 56.142, 1e-4) || PT.lr);
t("02", "con ρ = 0 el acumulado es la suma de los β", () => { const d = E.ptDyn([0.1, 0.05, 0.02, 0.01], 0); return near(d.c3, 0.17) && near(d.c12, 0.18); });
t("02", "choque transitorio con inercia: ψh = ρ ψh−1 fuera de los rezagos", () => { const d = E.ptDyn([0.2, 0, 0, 0], 0.5); return near(d.psi[3], 0.2 * 0.125) && near(d.c3, 0.2 * 1.75) && near(d.lr, 0.4); });
t("02", "sin largo plazo si la inercia no es menor que 1", () => { const d = E.ptDyn([0.1, 0, 0, 0], 1.02); return d.lr === null && !d.stable; });
t("02", "θ trimestral del simulador = promedio del acumulado a 1, 2 y 3 meses", () => near(PT.thetaQ, (PT.cum[0] + PT.cum[1] + PT.cum[2]) / 3));

/* ---------- 03 · Simulación de pobreza sin depender del orden de carga ---------- */
ctx.EPH_HOG = {}; load("microdatos/hog_2024T2.js"); const H24 = ctx.EPH_HOG["2024T2"]; ctx.EPH_HOG = {}; load("microdatos/hog_2026T2.js"); const H26 = ctx.EPH_HOG["2026T2"];
const REGS = [1, 43, 42, 40, 41, 44], P = ctx.EPH_POB, pol = { auh: 50000, uni: 0, jub: 0, inc: 0, unit: "p" };
t("03", "factor de canasta 2T2024 sin cargar 2T2026: $50.000 × 0,5672644 = $28.363,22", () => { const s = E.pobSim(H24, "2024T2", pol, P, REGS); return near(s.sc, 0.5672644, 1e-6) && near(50000 * s.sc, 28363.22, 1e-6) || s.sc; });
t("03", "mismo resultado en cualquier orden de carga", () => { const a1 = E.pobSim(H24, "2024T2", pol, P, REGS), b1 = E.pobSim(H26, "2026T2", pol, P, REGS), b2 = E.pobSim(H26, "2026T2", pol, P, REGS), a2 = E.pobSim(H24, "2024T2", pol, P, REGS); return near(a1.T.ps, a2.T.ps) && near(b1.T.ps, b2.T.ps) && near(a1.pctN, a2.pctN); });
t("03", "escenario cero implica costo cero", () => { const s = E.pobSim(H26, "2026T2", { auh: 0, uni: 0, jub: 0, inc: 0, unit: "p" }, P, REGS); return s.costA === 0 && !s.sim; });
t("N03", "costo lineal en la transferencia", () => { const a = E.pobSim(H26, "2026T2", pol, P, REGS), b = E.pobSim(H26, "2026T2", { ...pol, auh: 100000 }, P, REGS); return near(b.costA, 2 * a.costA) && near(b.pctN, 2 * a.pctN); });
t("N03", "denominador positivo y factor de extrapolación informado", () => { const s = E.pobSim(H26, "2026T2", pol, P, REGS); return s.gdp > 0 && s.natF > 1.4 && s.natF < 1.8 && s.pctLo < s.pctN && s.pctN < s.pctHi; });
t("17", "FGT: una transferencia que no cruza la línea baja FGT1 y FGT2 pero no FGT0", () => {
  const H = { itf: [500, 900], ae: [100, 100], rg: [1, 1], w: [1, 1], n: [1, 1], k: [1, 1], k14: [1, 1], el: [1, 1], jub: [0, 0], cbt: H26.cbt, cba: H26.cba };
  const lp = H26.cbt[1], Hs = { ...H, itf: [lp * 0.5, lp * 0.6] }, s = E.pobSim(Hs, "2026T2", { auh: lp * 0.1, uni: 0, jub: 0, inc: 0, unit: "p" }, P, REGS);
  return s.T.ps === s.T.p && s.T.f1s < s.T.f1 && s.T.f2s < s.T.f2;
});

/* ---------- 05 · Conglomerado único y grados de libertad ---------- */
t("05", "un solo conglomerado se rechaza con un mensaje", () => { const r = E.ols([1, 2, 3, 4, 5], [[1, 1], [1, 2], [1, 3], [1, 4], [1, 6]], { se: "cluster", cl: ["a", "a", "a", "a", "a"] }); return r === null && /al menos 2 conglomerados/.test(E.olsErr); });
t("05", "grados de libertad no positivos se rechazan", () => E.ols([1, 2], [[1, 1], [1, 2]]) === null && /grados de libertad/.test(E.olsErr));
t("05", "valores faltantes en regresores se rechazan", () => E.ols([1, 2, 3, 4], [[1, 1], [1, NaN], [1, 3], [1, 4]]) === null);
const O = G.ols;
t("05", "MCO: coeficientes y errores clásicos = statsmodels", () => { const r = E.ols(O.y, O.X); return allNear(r.b, O.b, 1e-8) === true && allNear(r.se, O.se_cl, 1e-8); });
t("05", "MCO: errores HC1 = statsmodels", () => allNear(E.ols(O.y, O.X, { se: "hc1" }).se, O.se_hc1, 1e-8));
t("05", "MCO: clusterizados (25 grupos, gl = G − 1) = statsmodels", () => { const r = E.ols(O.y, O.X, { se: "cluster", cl: O.g }); return r.df === 24 && allNear(r.se, O.se_cluster, 1e-8); });
t("05", "MCO: HAC con 3 rezagos = statsmodels", () => allNear(E.ols(O.y, O.X, { se: "hac", lags: 3 }).se, O.se_hac3, 1e-8));
t("05", "coherencia diag(V) = EE²", () => { const r = E.ols(O.y, O.X, { se: "cluster", cl: O.g }); return r.V.every((row, i) => near(row[i], r.se[i] ** 2)); });

/* ---------- 06 · Estabilidad AR y VAR ---------- */
t("06", "AR(1) con φ = −1,2 no se rotula estacionario", () => { const s = E.stability(E.specRad(E.companion([[[-1.2]]]))); return !s.stable && s.estado === "explosivo"; });
t("06", "AR(2) con φ = (1,5; −1,2): suma < 1 pero explosivo", () => { const s = E.stability(E.specRad(E.companion([[[1.5]], [[-1.2]]]))); return !s.stable && near(s.rho, Math.sqrt(1.2), 1e-3) || s.rho; });
t("06", "paseo aleatorio: raíz unitaria", () => E.stability(E.specRad(E.companion([[[1]]]))).estado === "raíz unitaria");
t("06", "AR(2) estacionario con φ = (0,5; 0,3)", () => E.stability(E.specRad(E.companion([[[0.5]], [[0.3]]]))).stable);
t("06", "VAR(2): coeficientes y radio espectral = statsmodels", () => { const m = E.varFit(G.var.Y, 2); const ok = G.var.coefs.every((row, j) => allNear(m.B[j], row, 1e-7) === true); return ok && near(m.rho, G.var.rho, 2e-3) && m.stable === G.var.stable || [m.rho, G.var.rho]; });
t("06", "T12 · mercado: un spot de otra rueda bloquea la devaluación implícita y el retorno cubierto, con las fechas a la vista", () => { const c = E.compatMercado({ fechaBonos: "2026-12-10", fechaManual: "2026-12-10", fechaFut: "2026-12-11", spotFecha: "2026-12-04" }); return c.devaluacion && c.cubierto && /04\/12\/2026/.test(c.cubierto) && c.breakeven === null; });
t("06", "T12 · mercado: una curva CER de otra semana bloquea la inflación implícita", () => { const c = E.compatMercado({ fechaBonos: "2026-12-10", fechaManual: "2026-11-27", fechaFut: "2026-12-11", spotFecha: "2026-12-11" }); return /27\/11\/2026/.test(c.breakeven) && c.cubierto === null && c.devaluacion === null; });
t("06", "mercado: un spot sin fecha no se da por bueno", () => E.compatMercado({ fechaBonos: "2026-12-10", fechaFut: "2026-12-11" }).devaluacion !== null);
t("06", "T09 · AR(1) sobre una serie constante: no hay excepción ni pronóstico falso, se explica el motivo", () => { const f = E.arForecast(Array(40).fill(2.5), 1, 6); return f && !f.pt && /constante/.test(f.error); });
t("06", "AR(2) sobre una serie con solo dos valores distintos se rechaza con motivo", () => { const f = E.arForecast(Array.from({ length: 40 }, (_, i) => i % 2), 2, 3); return f && !f.pt && /valores distintos/.test(f.error); });
t("06", "AR con faltantes en la muestra se rechaza con motivo", () => { const y = Array.from({ length: 40 }, (_, i) => Math.sin(i)); y[10] = NaN; return /faltantes/.test(E.arForecast(y, 1, 3).error); });
t("06", "pronóstico AR: sin media de largo plazo si no es estacionario", () => { const y = [0]; for (let i = 1; i < 80; i++) y.push(y[i - 1] * 1.05 + Math.sin(i)); const f = E.arForecast(y, 1, 3); return f.mean === null && !f.stable; });

/* ---------- 04 · Álgebra lineal robusta ---------- */
t("04", "diseño mal condicionado: coincide con la descomposición de numpy", () => { const r = E.lsq(G.illcond.X, G.illcond.y); return allNear(r.b, G.illcond.b, 1e-5); });
t("04", "rango deficiente: falla controlada", () => { const r = E.ols([1, 2, 3, 4, 5], [[1, 1, 2], [1, 2, 4], [1, 3, 6], [1, 4, 8], [1, 5, 10]]); return r === null && /colineales/.test(E.olsErr); });

/* ---------- 07 · Convergencia no lineal ---------- */
// statsmodels informa el sándwich sin corrección (HC0); la plataforma lo multiplica por n/(n − k)
const scB = Math.sqrt(G.binary.y.length / (G.binary.y.length - 3));
t("07", "logit: coeficientes y errores robustos = statsmodels", () => { const r = E.binary(G.binary.y, G.binary.X, null, "logit"); return r.conv && allNear(r.b, G.binary.logit_b, 1e-6) === true && allNear(r.se.map(v => v / scB), G.binary.logit_se, 1e-5); });
t("07", "probit: coeficientes y errores robustos = statsmodels", () => { const r = E.binary(G.binary.y, G.binary.X, null, "probit"); return r.conv && allNear(r.b, G.binary.probit_b, 1e-5) === true && allNear(r.se.map(v => v / scB), G.binary.probit_se, 1e-4); });
t("07", "separación perfecta: advertencia y sin inferencia", () => { const X = [], y = []; for (let i = 0; i < 60; i++) { const x = i / 10 - 3; X.push([1, x]); y.push(x > 0 ? 1 : 0); } const r = E.binary(y, X, null, "logit"); return r && r.warn.length > 0 && r.se.every(v => !isFinite(v)); });
t("07", "logit multinomial: categoría vacía se rechaza", () => E.mlogit([0, 1, 1, 0, 1], [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5]], null, 3) === null && /categorías sin observaciones/.test(E.olsErr));
t("07", "logit multinomial: probabilidades estables con índices grandes", () => { const y = [], X = []; for (let i = 0; i < 300; i++) { const x = (i % 30) / 3; X.push([1, x]); y.push(i % 3); } const r = E.mlogit(y, X, null, 3); const p = r.probs([1, 800]); return p.every(isFinite) && near(p.reduce((a, b) => a + b, 0), 1); });

/* ---------- 09 · Panel ---------- */
t("09", "efectos fijos: coeficientes = linearmodels", () => { const r = E.panel(G.panel.rows, ["x1", "x2"]); return allNear(r.fe.b, G.panel.fe_b, 1e-8); });
t("09", "efectos fijos: V, EE, t y p coherentes", () => { const r = E.panel(G.panel.rows, ["x1", "x2"]); return r.fe.V.every((row, i) => near(row[i], r.fe.se[i] ** 2)) && r.fe.t.every((v, i) => near(v, r.fe.b[i] / r.fe.se[i])); });
t("09", "Hausman: estadístico definido o marcado como no válido; Mundlak informado", () => { const r = E.panel(G.panel.rows, ["x1", "x2"]); return (r.haus.valid ? r.haus.H > 0 && r.haus.p < 0.05 : r.haus.H === null) && r.mundlak && r.mundlak.p < 0.05; });
t("09", "con efectos de tiempo, los tres estimadores usan los mismos períodos", () => { const r = E.panel(G.panel.rows, ["x1", "x2"], { time: true }); return r.pooled.b.length === 1 + 2 + 11 && r.re.b.length === 1 + 2 + 11 && r.fe.b.length === 2; });

/* ---------- 11 · Diebold-Mariano ---------- */
t("11", "pérdidas idénticas: sin estadístico", () => { const e = [1, -1, 2, 0.5, -0.3, 1, 2, -1, 0.2, 0.1]; return E.dmTest(e, e).p === null; });
t("11", "pérdidas muy distintas: rechaza", () => { const a = [], b = []; for (let i = 0; i < 60; i++) { a.push(Math.sin(i) * 0.1); b.push(Math.sin(i) * 2 + 1); } return E.dmTest(a, b).p < 0.01; });

/* ---------- 12 · Diagnósticos de series ---------- */
t("12", "ADF = statsmodels (paseo aleatorio y AR estacionario)", () => near(E.adf(G.ur.walk, 2).t, G.ur.adf_walk, 1e-6) && near(E.adf(G.ur.stat, 2).t, G.ur.adf_stat, 1e-6) || [E.adf(G.ur.walk, 2).t, G.ur.adf_walk]);
t("12", "KPSS = statsmodels", () => near(E.kpss(G.ur.walk).stat, G.ur.kpss_walk, 1e-6) && near(E.kpss(G.ur.stat).stat, G.ur.kpss_stat, 1e-6) || [E.kpss(G.ur.walk).stat, G.ur.kpss_walk]);
t("12", "ADF no comprime huecos de calendario", () => { const y = G.ur.stat.slice(), z = y.slice(); z[100] = null; const a = E.adf(y, 2), b = E.adf(z, 2); return b.n === a.n - 4; });
t("12", "HAC: los rezagos se cuentan en meses cuando hay huecos", () => { const y = O.y.slice(0, 60), X = O.X.slice(0, 60), tt = y.map((_, i) => i < 30 ? i : i + 5); const r = E.ols(y, X, { se: "hac", lags: 2, time: tt }); return r.warn.some(w => /huecos/.test(w)); });
t("12", "Engle-Granger: paseos independientes no cointegran y una relación cointegrada sí", () => { const R = E.rng(7), a = [0], b = [0], c = []; for (let i = 1; i < 200; i++) { a.push(a[i - 1] + R.n()); b.push(b[i - 1] + R.n()); } a.forEach(v => c.push(2 * v + R.n())); const r1 = E.engleGranger(a, [b]), r2 = E.engleGranger(c, [a]); return r1 && !r1.rej5 && r2 && r2.rej5 || [r1 && r1.t, r2 && r2.t]; });

/* ---------- N01 y N02 · PIB y cocientes fiscales ---------- */
t("N01", "el PIB trimestral no se replica en los 3 meses", () => SR.S.pib.v[at("2025-11")] === null && SR.S.pib.v[at("2025-12")] != null && SR.S.pibra.v[at("2025-10")] === null);
// La cobertura y el nowcast cambian con cada release: verificar contra observaciones, no contra la foto anterior.
const comparablesPIB = (serie, fin) => { const d=ctx.ECO_DATA[serie], ini=E.mi(d.start); return [fin-2,fin-1,fin].filter(t=>d.v[t-ini]!=null&&d.v[t-ini-12]!=null); };
t("N01", "PIB estimado: cobertura de meses comparables y sensibilidad coherentes con los insumos", () => { const infos=Object.entries(E.PIB_INFO); const q0=E.mi(ctx.ECO_DATA.pibn.start); return infos.every(([q,z])=>{const fin=q0+3*Number(q)+2, a=comparablesPIB("emae",fin), b=comparablesPIB("ipc",fin);return z.q===E.labQ(fin)&&z.emae.join()===a.map(E.lab).join()&&z.ipc.join()===b.map(E.lab).join()&&z.partial===(a.length<3||b.length<3)&&Number.isFinite(z.sens)&&(a.length<3||Math.abs(z.sens)<1e-9);}); });
t("N02", "2024: resultado primario 1,7807% y financiero 0,3020% del PIB", () => near(SR.S.rprimp.v[at("2024-12")], 1.7807, 1e-4) && near(SR.S.rfinp.v[at("2024-12")], 0.3020, 1e-3) || [SR.S.rprimp.v[at("2024-12")], SR.S.rfinp.v[at("2024-12")]]);
t("N02", "2019: primario −0,4412% y financiero −3,8009%", () => near(SR.S.rprimp.v[at("2019-12")], -0.4412, 1e-3) && near(SR.S.rfinp.v[at("2019-12")], -3.8009, 1e-4));
t("N02", "cocientes solo al cierre de trimestre", () => SR.S.rprimp.v[at("2024-11")] === null);
// v79: el horizonte avanza con cada release (el 01/01/2027 se cerró diciembre): se compara con las observaciones, no con una fecha fija
t("22", "el horizonte termina en el último mes con datos", () => { const fin = Math.max(...Object.keys(SR.S).filter(k => ctx.ECO_DATA[k] && ctx.ECO_DATA[k].f === "M").map(k => { const d = ctx.ECO_DATA[k]; let n = d.v.length; while (n && d.v[n - 1] == null) n--; return E.mi(d.start) + n - 1; })); return SR.idx[SR.idx.length - 1] === fin || [E.lab(SR.idx[SR.idx.length - 1]), E.lab(fin)]; });

/* ---------- N05 · Futuros ---------- */
t("N05", "F = 1.642, S = 1.629, n = 20: devaluación 0,798%", () => near(E.futRow(1642, 1629, 20).dev, 0.79804, 1e-4));
t("N05", "F = S: devaluación y tasas nulas", () => { const r = E.futRow(1629, 1629, 30); return r.dev === 0 && r.tea === 0; });
t("N05", "vencimiento pasado: no se calcula", () => E.futRow(1642, 1629, 0) === null && E.futRow(1642, 1629, -3) === null);
t("N05", "misma tasa fija que devaluación: retorno cubierto nulo", () => { const r = E.futRow(1700, 1629, 90); return near(E.coveredUSD(r.tea, r.dev, 90), 0, 1e-9); });

/* ---------- 13 · RDD difusa ---------- */
t("13", "error del LATE incluye la covarianza entre etapas", () => { const rv = [], y = [], d = []; for (let i = 0; i < 400; i++) { const v = (i % 41) - 20, T = v >= 0 ? 1 : 0, di = (Math.sin(i * 7.1) > 0.4 - 0.8 * T) ? 1 : 0; rv.push(v); d.push(di); y.push(0.5 * di + 0.01 * v + Math.sin(i * 3.3) * 0.2); } const r = E.rdd(rv, y, d, 10); return r && isFinite(r.cov) && r.cov !== 0 && isFinite(r.latese); });

/* ---------- 20 · Soluciones de los modelos ---------- */
t("20", "Solow: el estado estacionario es punto fijo y la trayectoria converge", () => { const p = { s: 0.25, n: 0.01, d: 0.05, g: 0.02, a: 0.33, k0: 0.5 }, r = E.solow(p, 400), k = r.ks; const next = (p.s * Math.pow(k, p.a) + (1 - p.d) * k) / ((1 + p.n) * (1 + p.g)); return near(next, k, 1e-10) && near(r.path[400].k, k, 1e-4); });
t("20", "Solow: la regla de oro maximiza el consumo de estado estacionario (s = α)", () => { const base = { n: 0.01, d: 0.05, g: 0.02, a: 0.33, k0: 1 }; let best = 0, sb = 0; for (let s = 0.05; s < 0.95; s += 0.01) { const c = E.solow({ ...base, s }, 1).cs; if (c > best) { best = c; sb = s; } } return Math.abs(sb - 0.33) < 0.011 || sb; });
t("20", "Ramsey: f′(k*) = δ + ρ + θg y la trayectoria de silla converge", () => { const p = { al: 0.33, de: 0.05, rho: 0.03, th: 2, n: 0.01, g: 0.02, A: 1, k0: 0.5 }, r = E.ramsey(p); const last = r.path[r.path.length - 1]; return near(r.fp(r.ks), p.de + p.rho + p.th * p.g, 1e-10) && Math.abs(last.k / r.ks - 1) < 0.03 || last.k / r.ks; });
const NK = { be: 0.99, sig: 1, kap: 0.172, fpi: 1.5, fx: 0.125, ri: 0, rr: 0.5, ru: 0.5, rv: 0.5 };
t("20", "nuevo keynesiano: la solución cumple las ecuaciones (residuo < 1e−8)", () => { const S = E.dsgeSolve(NK), F = S.F, mm = E.mm; const A0 = [[1, 0, 1 / NK.sig], [-NK.kap, 1, 0], [-(1 - NK.ri) * NK.fx, -(1 - NK.ri) * NK.fpi, 1]], A1 = [[-1, -1 / NK.sig, 0], [0, -NK.be, 0], [0, 0, 0]], B = [[0, -1 / NK.sig, 0, 0], [0, 0, -1, 0], [-NK.ri, 0, 0, -1]], P = [[0, 0, 0, 0], [0, NK.rr, 0, 0], [0, 0, NK.ru, 0], [0, 0, 0, NK.rv]], Q = [[0, 0, 1], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const L = mm(A0, F), R1 = mm(A1, mm(F, mm(Q, F))), R2 = mm(A1, mm(F, P)); let mx = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) mx = Math.max(mx, Math.abs(L[i][j] + R1[i][j] + R2[i][j] + B[i][j])); return S.ok && S.det && mx < 1e-8 || mx; });
t("20", "nuevo keynesiano: sin principio de Taylor no se informa solución", () => { const r = E.dsgeIrf({ ...NK, fpi: 0.8, fx: 0 }, "mon", 0.25, 8); return !r.ok && !r.det; });
t("20", "nuevo keynesiano: con suavizamiento también se verifica la determinación", () => { const S = E.dsgeSolve({ ...NK, ri: 0.7 }); return S && S.ok && S.det; });
t("20", "simulador: la variante keynesiana converge con Taylor y con agregados; la estructuralista muestra la espiral y se avisa", () => { const sh = [{ k: "dev", size: 20, pers: 0 }], th = 0.244;
  const K = { ...E.ESCUELAS.key, theta: th * E.ESCUELAS.key.thetaK }, S = { ...E.ESCUELAS.est, theta: th * E.ESCUELAS.est.thetaK };
  return !E.diverge(K, "taylor", sh) && !E.diverge(K, "agreg", sh) && E.diverge(S, "taylor", sh) && Math.abs(E.simular(K, "taylor", sh, 16)[16].pi) < 3; });
t("20", "Cournot: con n → ∞ el precio tiende al costo marginal", () => { const r = E.cournot({ a: 100, b: 1, c: 20, n: 10000 }); return Math.abs(r.P - 20) < 0.01 && near(E.cournot({ a: 100, b: 1, c: 20, n: 1 }).P, 60); });

/* ---------- N10 · Los scripts de Python exportados replican coeficientes y covarianzas ---------- */
{
  const cp = require("child_process"), os = require("os");
  const py = cp.spawnSync("python3", ["-c", "import statsmodels, pandas, numpy"], { encoding: "utf8" });
  const hasPy = py.status === 0;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ecoarg-export-"));
  const R = E.rng(21), n = 120, X = [], y = [], w = [], cl = [], per = [];
  for (let i = 0; i < n; i++) { const x1 = R.n(), x2 = R.n() * 2 + 1; X.push([1, x1, x2]); y.push(1 + 0.5 * x1 - 0.2 * x2 + R.n() * (1 + Math.abs(x1))); w.push(0.5 + R.u() * 2); cl.push("g" + (i % 15)); per.push(i < 60 ? i : i + 4); }
  const casos = [
    ["MCO clásico", E.ols(y, X), { se: "clasico" }],
    ["MCP (WLS) clásico", E.ols(y, X, { w }), { se: "clasico", w }],
    ["MCO con HC1", E.ols(y, X, { se: "hc1" }), { se: "hc1" }],
    ["MCO clusterizado", E.ols(y, X, { se: "cluster", cl }), { se: "cluster", cl }],
    ["MCP clusterizado", E.ols(y, X, { se: "cluster", cl, w }), { se: "cluster", cl, w }],
    ["HAC con huecos de calendario", E.ols(y, X, { se: "hac", lags: 3, time: per }), { se: "hac", lags: 3, time: per }],
    ["MCGF", E.fgls(y, X), null]
  ];
  for (const [nm, r, o] of casos) t("N10", "script exportado replica: " + nm, () => {
    const spec = Object.assign({ titulo: nm, y, X, names: ["Constante", "x1", "x2"], b: r.b, seV: r.se, V: r.V }, o || { se: "hc1", w: r.w });
    const f = path.join(dir, nm.replace(/[^a-z]/gi, "_") + ".py"); fs.writeFileSync(f, E.reproScript(spec));
    if (!hasPy) return true; // sin Python con statsmodels solo se verifica que el script se genere
    const run = cp.spawnSync("python3", [f], { encoding: "utf8" });
    return run.status === 0 || (run.stdout + run.stderr).slice(-300);
  });
  if (!hasPy) out.push("  (aviso) Python con statsmodels no está disponible: los scripts de N10 se generaron pero no se ejecutaron.");
}

/* ---------- N13 · Series nuevas y modelos agregados en la v13 ---------- */
t("N13", "banda cambiaria: techo y piso de nov-26 iguales a los publicados por el BCRA", () => { const k = at("2026-11"); return near(SR.S.bandsup.v[k], 1989.12, 1e-5) && near(SR.S.bandinf.v[k], 698.44, 1e-5) || [SR.S.bandsup.v[k], SR.S.bandinf.v[k]].join(" / "); });
t("N13", "banda cambiaria: 1% mensual en 2025 (techo de dic-25 = 1.400 × 1,01^(261/30))", () => { const k = at("2025-12"); return near(SR.S.bandsup.v[k], 1400 * Math.pow(1.01, 261 / 30), 1e-9) || SR.S.bandsup.v[k]; });
t("N13", "inflación núcleo interanual compone 12 variaciones mensuales", () => { const k = at("2026-10"), v = SR.S.infnuc.v.slice(k - 11, k + 1), c = (v.reduce((g, x) => g * (1 + x / 100), 1) - 1) * 100; return near(SR.S.infnuca.v[k], c, 1e-12) || SR.S.infnuca.v[k]; });
t("N13", "series extendidas con la API del BCRA empalman (mayorista y BADLAR hasta nov-26, reservas a fin de mes)", () => { const k = at("2026-11"); return near(SR.S.tc.v[k], 1566.91, 1e-5) && near(SR.S.badlar.v[k], 22.38, 2e-4) && near(SR.S.res.v[k], 47434) || [SR.S.tc.v[k], SR.S.badlar.v[k], SR.S.res.v[k]].join(" "); });
t("N13", "IS-LM: multiplicadores contra la fórmula cerrada y diferencia finita", () => { const p = { c0: 10, c: 0.6, T: 20, I0: 30, b: 2, G: 20, M: 42, P: 1, k: 0.5, h: 2, zlb: true }, a = E.islm(p), b = E.islm({ ...p, G: 21 }), m = E.islm({ ...p, M: 43 }); return near(a.Y, 100) && near(a.i, 4) && near(b.Y - a.Y, a.mulG) && near(m.Y - a.Y, a.mulM) && near(a.mulG, 2 / 1.8) || JSON.stringify(a); });
t("N13", "IS-LM: trampa de liquidez (con tasa en cero la emisión no mueve el producto)", () => { const p = { c0: 10, c: 0.6, T: 20, I0: 30, b: 2, G: 20, M: 70, P: 1, k: 0.5, h: 2, zlb: true }, a = E.islm(p), b = E.islm({ ...p, M: 90 }); return a.trap && a.i === 0 && near(a.Y, b.Y) && near(a.Y, 48 / 0.4) || JSON.stringify(a); });
t("N13", "OA-DA: con expectativas racionales una emisión anunciada es neutral; con adaptativas converge al potencial", () => { const p = { c0: 10, c: 0.6, T: 20, I0: 30, b: 2, G: 20, M: 42, k: 0.5, h: 2, Yn: 100, theta: 20 }; const r = E.oada({ ...p, exp: "rac" }, { k: "M", z: 10 }), a = E.oada({ ...p, exp: "ada" }, { k: "M", z: 10 }); return near(r.P0, 1) && near(r.path[1].Y, 100, 1e-8) && near(r.path[1].P, 1.1, 1e-8) && a.path[1].Y > 100.5 && near(a.path[30].Y, 100, 1e-3) && near(a.path[30].P, 1.1, 1e-3) || JSON.stringify([r.path[1], a.path[1], a.path[30]]); });
t("N13", "Stackelberg y Cournot con demanda lineal: (a − c)/2b y (a − c)/4b contra (a − c)/3b", () => { const r = E.stackelberg({ a: 100, b: 1, c1: 20, c2: 20 }); return near(r.q1, 40) && near(r.q2, 20) && near(r.cour.q1, 80 / 3) && near(r.P, 40) || JSON.stringify(r); });
t("N13", "Bertrand diferenciado: p = (A + c)/(2 − d) y precio de colusión mayor", () => { const r = E.bertrandDiff({ A: 100, c: 20, d: 0.5 }); return near(r.pN, 80) && near(r.pM, 110) && near(r.br(r.pN), r.pN) || JSON.stringify(r); });
t("N13", "colusión con gatillo: δ* = 9/17 en duopolio de Cournot y 1 − 1/n con precios", () => { const c = E.collusion({ a: 100, b: 1, c: 20, n: 2 }); return near(c.dC, 9 / 17) && near(c.dB, 0.5) && E.collusion({ a: 100, b: 1, c: 20, n: 6 }).dC > c.dC || JSON.stringify(c); });
t("N13", "Dornbusch: salto al impacto = dm (1 + 1/(λθ)) y θ cumple su ecuación característica", () => { const p = { lam: 2, del: 0.5, sig: 1, pi: 0.5, phi: 1, y: 0, gam: 0, is0: 0.04 }, r = E.dornbusch(p, { k: "m", z: 10 }), a = p.pi * (p.del + p.sig / p.lam); return near(r.th * r.th - a * r.th - p.pi * p.del / p.lam, 0, 1e-12) && near(r.jump, 0.1 * (1 + 1 / (p.lam * r.th)), 1e-12) && near(r.lrMove, 0.1, 1e-12) && near(E.dornbusch(p, { k: "u", z: 5 }).over, 0, 1e-12) || JSON.stringify([r.th, r.jump]); });
t("N13", "Krugman-Flood-Garber: reservas en el ataque = αμ/β y fecha T = (R0 − αμ/β)/μ", () => { const r = E.krugman({ S: 1, beta: 1, alpha: 2, mu: 0.05, R0: 0.5, Rmin: 0 }); return near(r.Ratk, 0.1) && near(r.T, 8) && near(r.Tex, 10) && near(r.path.find(z => z.t >= r.T).S, 1, 2e-2) || JSON.stringify(r); });
t("N13", "Cagan: señoreaje máximo en π = 1/α − g y los dos equilibrios recaudan el déficit", () => { const p = { kap: 0.1, alpha: 2, g: 0.02, d: 0.015 }, r = E.cagan(p); return near(r.piMax, 0.48) && near(r.s(r.lo), 0.015, 1e-9) && near(r.s(r.hi), 0.015, 1e-9) && r.lo < r.piMax && r.hi > r.piMax && !E.cagan({ ...p, d: 0.03 }).feasible || JSON.stringify(r); });
t("N13", "Swan: el doble equilibrio cumple pleno empleo y exportaciones netas nulas", () => { const w = E.swan({ m: 0.3, x0: -10, x1: 20, Yp: 100, NXs: 0 }), q = { A: w.A, e: w.e }; return near(w.Y(q), 100) && near(w.NX(q), 0, 1e-12) && w.zone({ A: 110, e: w.e }) === "inflación y déficit externo" || w.zone(q); });
t("N13", "stop-and-go: hay devaluaciones recurrentes y cada una baja el salario real", () => { const r = E.stopGo({ A0: 40, R0: 10, cw: 0.9, cp: 0.3, l: 0.5, th: 0.4, X: 20, m: 0.2, ex: 0.3, em: 0.3, Rmin: 2, Rgo: 6, dev: 30, cut: 3, g: 1.5, idx: 0.6, rec: 0.25 }, 48), P = r.path; const ok = P.every((z, j) => !z.dev || P[j + 1] == null || P[j + 1].w < z.w); return r.devs >= 2 && ok || r.devs; });

/* ---------- N14 · Comercio internacional y Marshall-Lerner (v14) ---------- */
t("N14", "Ricardo: con especialización completa el precio sale de la demanda relativa y queda entre los de autarquía", () => { const r = E.ricardo({ aA: 1, aM: 2, L: 100, aAx: 6, aMx: 3, Lx: 200, beta: 0.5 }); return r.caso === "especialización completa" && near(r.p, 2 / 3) && r.p > 0.5 && r.p < 2 && r.c[0].gain > 0 && r.c[1].gain > 0 && near(r.relW, (2 / 3) * 3 / 1) || JSON.stringify(r); });
t("N14", "Ricardo: un país muy grande comercia a su precio de autarquía y no gana", () => { const r = E.ricardo({ aA: 1, aM: 2, L: 100, aAx: 6, aMx: 3, Lx: 4000, beta: 0.5 }); return near(r.p, 2) && near(r.c[1].gain, 0, 1e-9) && r.c[0].gain > 0 && near(r.c[0].XA + r.c[1].XA, 0, 1e-9) || JSON.stringify(r); });
t("N14", "Heckscher-Ohlin: el país abundante en tierra exporta alimentos, se igualan los precios de factores y vale Stolper-Samuelson", () => { const r = E.ho({ aA: 0.6, aM: 0.2, beta: 0.5, T: 150, L: 100, Tx: 60, Lx: 100 }), H = r.c[0], F = r.c[1]; return H.XA > 0 && near(H.XA + F.XA, 0, 1e-6) && r.fpe && r.pa[0] < r.pt && r.pt < r.pa[1] && H.dRA > 0 && H.dRM > 0 && H.dWA < 0 && H.dWM < 0 && F.dWA > 0 && F.dRM < 0 && H.gain > 0 && F.gain > 0 || JSON.stringify(r.c.map(z => [z.XA, z.dW, z.dR])); });
t("N14", "Heckscher-Ohlin: precio = costo unitario en los dos sectores cuando el país diversifica", () => { const q = { aA: 0.6, aM: 0.2 }, z = E.hoProd(q, 1.2, 120, 100), cu = (a, w, r) => Math.pow(r / a, a) * Math.pow(w / (1 - a), 1 - a); return z.esp === null && near(cu(0.6, z.w, z.r), 1.2, 1e-9) && near(cu(0.2, z.w, z.r), 1, 1e-9) && near(z.I, z.w * 100 + z.r * 120, 1e-9) || JSON.stringify(z); });
t("N14", "factores específicos: el salario sube menos que el precio de los alimentos; gana la tierra y pierde el capital", () => { const b = { K: 100, T: 100, L: 100, PM: 1, PA: 1, th: 0.5 }, a = E.fe(b), c = E.fe({ ...b, PA: 1.2 }); return near(a.LM, 50, 1e-6) && c.w / a.w > 1 && c.w / a.w < 1.2 && c.rT / a.rT > 1.2 && c.rK < a.rK && near(c.vm(c.LM), c.va(c.LA), 1e-9) || JSON.stringify([a, c]); });
t("N14", "modelo estándar: simétrico da precio 1; el arancel mejora los términos del intercambio y el crecimiento exportador los empeora", () => { const q = { AH: 10, MH: 6, AF: 6, MF: 10, beta: 0.5 }, a = E.est(q), g = E.est(q, { k: "gA", z: 20 }), t2 = E.est(q, { k: "tar", z: 20 }), s = E.est(q, { k: "sub", z: 20 }); return near(a.p, 1, 1e-9) && g.p < a.p && t2.p > a.p && t2.f.U < a.f.U && s.p < a.p && s.h.U < a.h.U || [a.p, g.p, t2.p, s.p].join(" "); });
t("N14", "modelo estándar: con arancel cierra la restricción presupuestaria del país a precios mundiales", () => { const q = { AH: 10, MH: 6, AF: 6, MF: 10, beta: 0.5 }, r = E.est(q, { k: "tar", z: 25 }), h = r.h; return near(r.p * (h.QA - h.CA), h.CM - h.QM, 1e-8) || [r.p * (h.QA - h.CA), h.CM - h.QM].join(" "); });
t("N14", "Krugman: ejemplo de autos de Krugman, Obstfeld y Melitz (6, 8 y 10 empresas; US$10.000, 8.750 y 8.000)", () => { const r = E.krugmanMC({ SH: 900000, SF: 1600000, F: 750e6, c: 5000, b: 1 / 30000 }); return near(r.H.n, 6) && near(r.F.n, 8) && near(r.I.n, 10) && near(r.H.P, 10000) && near(r.F.P, 8750) && near(r.I.P, 8000) && near(r.I.AC, r.I.P) || JSON.stringify(r); });
t("N14", "Melitz: la ganancia coincide con la fórmula de Arkolakis, Costinot y Rodríguez-Clare y crece al bajar τ", () => { const a = E.melitz({ sig: 4, k: 6, tau: 1.5, fx: 1.5, n: 3 }), b = E.melitz({ sig: 4, k: 6, tau: 1.2, fx: 1.5, n: 3 }), z = E.melitz({ sig: 4, k: 6, tau: 1.5, fx: 1.5, n: 0 }); return near(a.gain, a.acr, 1e-9) && b.gain > a.gain && near(z.gain, 0, 1e-12) && a.px > a.pd && near(a.px / a.pd, 1.5 * Math.pow(1.5, 1 / 3), 1e-12) || JSON.stringify(a); });
t("N14", "Marshall-Lerner: con elasticidades bajas la balanza empeora y con altas mejora (curva J)", () => { const r = E.marshallLerner({ d: 30, pt: 0, exS: 0.2, emS: 0.1, exL: 0.9, emL: 0.7, lam: 6, xm: 1 }, 36), P = r.path; return !r.condS && r.condL && P[1].tb < r.tb0 && P[36].tb > r.tb0 && r.cross > 1 && near(P[1].tb, (Math.pow(1.3, 0.2) - Math.pow(1.3, 0.9)) * 100, 1e-9) || JSON.stringify([P[1], P[36]]); });
t("N14", "la página no repite identificadores de elementos", () => { const s = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), ids = [...s.matchAll(/id="([^"]+)"/g)].map(m => m[1]), d = ids.filter((x, i) => ids.indexOf(x) !== i); return d.length === 0 || d.join(", "); });

/* ---------- N15 · Fronteras y dominios (Rev. 04: 44 a 49 y 52) ---------- */
// Raíces (48)
t("N15", "raíz: x² + 1 en [−1, 1] se rechaza y x² − 2 en [0, 2] da √2", () => { const a = E.root(x => x * x + 1, -1, 1), b = E.root(x => x * x - 2, 0, 2); return !a.ok && Number.isNaN(a.x) && Number.isNaN(E.bisect(x => x * x + 1, -1, 1)) && b.ok && near(b.x, Math.SQRT2, 1e-10) || JSON.stringify([a, b]); });
t("N15", "raíz: extremos exactos, intervalo invertido, NaN, discontinuidad y extremos no finitos", () => { const ext = E.root(x => x - 1, 1, 3), inv = E.root(x => x - 0.5, 1, 0), nan = E.root(x => (x > 0.3 ? NaN : x - 1), 0, 1), dis = E.root(x => (x < 0.5 ? -1 : 1), 0, 1), inf = E.root(x => x, -Infinity, 1); return ext.ok && ext.x === 1 && inv.ok && near(inv.x, 0.5, 1e-10) && !nan.ok && !dis.ok && !inf.ok || JSON.stringify([ext, inv, nan, dis, inf]); });
t("N15", "raíz: sin convergencia en pocas iteraciones se informa como fallo", () => { const r = E.root(x => x - 0.123456789, 0, 1, { maxIt: 3 }); return !r.ok && /iteraciones/.test(r.msg) || JSON.stringify(r); });
// Stackelberg (44)
const gridLeader = p => { const { a, b, c1, c2 } = p, br2 = q => Math.max(0, (a - c2 - b * q) / (2 * b)); let best = 0, qb = 0; const top = Math.max(a / b, 1) * 1.2; for (let i = 0; i <= 60000; i++) { const q = top * i / 60000, v = (a - b * (q + br2(q)) - c1) * q; if (v > best) { best = v; qb = q; } } return { q: qb, v: best }; };
t("N15", "Stackelberg (40; 1; 39; 0): líder 0, seguidor 20, beneficio del líder 0", () => { const r = E.stackelberg({ a: 40, b: 1, c1: 39, c2: 0 }); return r.q1 === 0 && near(r.q2, 20) && r.pi1 === 0 && r.q1 >= 0 && r.q2 >= 0 || JSON.stringify(r); });
t("N15", "Stackelberg: ambos costos sobre la disposición a pagar, seguidor excluido, simetría y continuidad en el quiebre", () => { const none = E.stackelberg({ a: 40, b: 1, c1: 50, c2: 45 }), ex = E.stackelberg({ a: 100, b: 1, c1: 0, c2: 70 }), sim = E.stackelberg({ a: 100, b: 1, c1: 20, c2: 20 }); const k1 = E.stackelberg({ a: 100, b: 1, c1: 10, c2: 54.999 }), k2 = E.stackelberg({ a: 100, b: 1, c1: 10, c2: 55.001 }); return none.Q === 0 && none.nadie && ex.q2 === 0 && ex.q1 > 0 && ex.excl && near(sim.q1, 40) && near(sim.q2, 20) && Math.abs(k1.q1 - k2.q1) < 0.01 && Math.abs(k1.pi1 - k2.pi1) < 0.1 || JSON.stringify([none, ex, k1.q1, k2.q1]); });
t("N15", "Stackelberg: barrido de 400 casos contra búsqueda en grilla independiente (sin cantidades negativas ni desvío rentable)", () => { const R = E.rng(15); for (let i = 0; i < 400; i++) { const p = { a: 10 + 190 * R.u(), b: 0.2 + 3 * R.u(), c1: 120 * R.u(), c2: 120 * R.u() }, r = E.stackelberg(p), g = gridLeader(p); if (r.q1 < 0 || r.q2 < 0 || r.pi1 < -1e-9 || r.pi1 + 1e-6 < g.v - Math.max(1e-6, 1e-4 * g.v) || r.cour.q1 < 0 || r.cour.q2 < 0) return "caso " + i + ": " + JSON.stringify([p, r.q1, r.q2, r.pi1, g]); } return true; });
t("N15", "Cournot con esquinas: cada cantidad es la mejor respuesta a la otra", () => { const R = E.rng(151); for (let i = 0; i < 300; i++) { const p = { a: 10 + 190 * R.u(), b: 0.2 + 3 * R.u(), c1: 150 * R.u(), c2: 150 * R.u() }, r = E.cournot2(p); if (!near(r.q1, Math.max(0, (p.a - p.c1 - p.b * r.q2) / (2 * p.b)), 1e-9) || !near(r.q2, Math.max(0, (p.a - p.c2 - p.b * r.q1) / (2 * p.b)), 1e-9)) return JSON.stringify([p, r]); } return true; });
// Bertrand (45)
t("N15", "Bertrand (40; 60; 0): sin ventas rentables, cantidades y beneficios cero, sin índice de Lerner", () => { const r = E.bertrandDiff({ A: 40, c: 60, d: 0 }); return r.viable === false && r.qN === 0 && r.piN === 0 && r.lerner === null && r.pN === null || JSON.stringify(r); });
t("N15", "Bertrand: d fuera de [0, 1) se rechaza y en el dominio no hay desvío de precio rentable ni cantidades negativas", () => { if (!E.bertrandDiff({ A: 50, c: 10, d: 1 }).err || !E.bertrandDiff({ A: 50, c: 10, d: -0.1 }).err) return "d sin validar"; const R = E.rng(45); for (let i = 0; i < 300; i++) { const p = { A: 1 + 150 * R.u(), c: 100 * R.u(), d: 0.99 * R.u() }, r = E.bertrandDiff(p); if (!r.viable) { if (p.A > (1 - p.d) * p.c + 1e-9) return "rechazo indebido " + JSON.stringify(p); continue; } if (r.qN < 0 || r.qM < 0 || r.piN < 0) return JSON.stringify([p, r]); const prof = pi => (pi - p.c) * Math.max(0, p.A - pi + p.d * r.pN); for (let j = 0; j <= 400; j++) { const pi = p.c + (r.pM * 3 - p.c) * j / 400; if (prof(pi) > r.piN + 1e-7 * (1 + r.piN)) return "desvío rentable " + JSON.stringify([p, pi]); } } return true; });
// Melitz (46, 49)
t("N15", "Melitz (2; 12; 1; 0,2; 1) se rechaza con explicación; k = σ − 1 también; en el dominio las dos expresiones de bienestar coinciden", () => { const a = E.melitz({ sig: 2, k: 12, tau: 1, fx: 0.2, n: 1 }), b = E.melitz({ sig: 4, k: 3, tau: 1.5, fx: 1.5, n: 3 }), c = E.melitz({ sig: 8, k: 2, tau: 1.5, fx: 1.5, n: 3 }); if (!a.err || !b.err || !c.err) return "sin rechazo"; const R = E.rng(46); for (let i = 0; i < 400; i++) { const sig = 2 + 6 * R.u(), k = sig - 1 + 0.25 + 8 * R.u(), q = { sig, k, tau: 1 + 2 * R.u(), fx: 0.2 + 4.8 * R.u(), n: Math.floor(11 * R.u()) }, r = E.melitz(q); if (r.err) continue; if (!(r.pa >= 1 && r.pd >= r.pa - 1e-12 && (q.n === 0 || r.px >= r.pd)) || Math.abs(r.gain - r.acr) > 1e-8 * (1 + Math.abs(r.gain))) return JSON.stringify([q, r]); } return true; });
t("N15", "Melitz con τ = 1 y costo fijo de exportar alto queda en el régimen interior", () => { const r = E.melitz({ sig: 4, k: 6, tau: 1, fx: 3, n: 2 }); return !r.err && r.px > r.pd && near(r.gain, r.acr, 1e-10) || JSON.stringify(r); });
// Modelo estándar (47)
t("N15", "modelo estándar: el arancel nunca invierte el comercio; vacían los mercados, cierra el presupuesto público y la balanza comercial", () => { const R = E.rng(47); for (let i = 0; i < 250; i++) { const q = { AH: 4 + 16 * R.u(), MH: 4 + 16 * R.u(), AF: 4 + 16 * R.u(), MF: 4 + 16 * R.u(), beta: 0.2 + 0.6 * R.u() }, f = E.est(q), sh = { k: R.u() < 0.5 ? "tar" : "sub", z: 200 * R.u() }, r = E.est(q, sh); if (f.err || r.err) return "sin equilibrio " + JSON.stringify(q); const h = r.h, ff = r.f; if (Math.abs(h.CA + ff.CA - h.QA - ff.QA) > 1e-7 || Math.abs(h.CM + ff.CM - h.QM - ff.QM) > 1e-7) return "mercados " + i; if (Math.abs(r.p * h.XA + h.XM) > 1e-7) return "balanza " + i; if (Math.abs(h.E - (h.a * h.QA + h.m * h.QM + h.R)) > 1e-7 * (1 + h.E)) return "presupuesto " + i; if (sh.k === "tar" && f.reg !== "cero" && r.reg !== "cero" && r.reg !== f.reg) return "inversión del comercio " + JSON.stringify([q, sh, f.reg, r.reg]); if (r.pol && sh.k === "tar" && r.reg !== "cero" && Math.sign(r.pol.g === "M" ? h.CM - h.QM : h.CA - h.QA) !== 1) return "arancel sobre un flujo que no se importa " + i; } return true; });
t("N15", "modelo estándar: patrón invertido (el país local exporta manufacturas) y flujo cero sin instrumento aplicable", () => { const r = E.est({ AH: 6, MH: 10, AF: 10, MF: 6, beta: 0.5 }, { k: "tar", z: 30 }), z = E.est({ AH: 8, MH: 8, AF: 8, MF: 8, beta: 0.5 }, { k: "sub", z: 30 }); return r.reg === "expM" && r.pol.g === "A" && r.tot > 1 / E.est({ AH: 6, MH: 10, AF: 10, MF: 6, beta: 0.5 }).p - 1e-12 && z.reg === "cero" && z.aviso.length > 0 || JSON.stringify([r.reg, r.pol, z.reg, z.aviso]); });
t("N15", "Heckscher-Ohlin: con la tierra menos intensiva en alimentos se rechaza en vez de ajustar los parámetros", () => { const r = E.ho({ aA: 0.3, aM: 0.35, beta: 0.5, T: 150, L: 100, Tx: 60, Lx: 100 }); return !!r.err || JSON.stringify(r); });
t("N15", "la interfaz de comercio no ajusta parámetros en silencio", () => { const s = fs.readFileSync(path.join(ROOT, "simulacion.js"), "utf8"); return !/if \(aM >= aA/.test(s) && !/if \(k <= sig/.test(s) || "quedan ajustes silenciosos"; });
// Barridos de motores existentes (52)
t("N15", "barridos: IS-LM, OA-DA, Cagan, Ricardo y Heckscher-Ohlin cumplen sus condiciones de equilibrio", () => { const R = E.rng(52); for (let i = 0; i < 150; i++) { const p = { c0: 10, c: 0.3 + 0.6 * R.u(), T: 20, I0: 30, b: 0.2 + 7 * R.u(), G: 20, M: 20 + 60 * R.u(), P: 1, k: 0.1 + 1.4 * R.u(), h: 0.2 + 19 * R.u(), zlb: false }, r = E.islm(p); if (Math.abs(r.Y - (p.c0 + p.c * (r.Y - p.T) + p.I0 - p.b * r.i + p.G)) > 1e-8 || Math.abs(p.M - (p.k * r.Y - p.h * r.i)) > 1e-8) return "IS-LM " + i; } for (let i = 0; i < 60; i++) { const th = 5 + 60 * R.u(), o = E.oada({ c0: 10, c: 0.6, T: 20, I0: 30, b: 2, G: 20, M: 42, k: 0.5, h: 2, Yn: 100, theta: th, exp: "ada" }, { k: ["M", "G", "mu", "Yn"][i % 4], z: -15 + 30 * R.u() }); if (o.err) return "OA-DA sin equilibrio " + i; if (o.path.some(z => !(Math.abs(z.res) < 1e-8))) return "OA-DA residuo " + i; } for (let i = 0; i < 100; i++) { const p = { kap: 0.02 + 0.18 * R.u(), alpha: 0.3 + 5 * R.u(), g: 0.05 * R.u(), d: 0.03 * R.u() }, r = E.cagan(p); if (r.lo != null && (Math.abs(r.s(r.lo) - p.d) > 1e-9 || Math.abs(r.s(r.hi) - p.d) > 1e-9)) return "Cagan " + i; if (p.d <= r.sMax && r.lo == null) return "Cagan sin raíz " + i; } for (let i = 0; i < 150; i++) { const q = { aA: 0.5 + 7 * R.u(), aM: 0.5 + 7 * R.u(), aAx: 0.5 + 7 * R.u(), aMx: 0.5 + 7 * R.u(), L: 20 + 380 * R.u(), Lx: 20 + 380 * R.u(), beta: 0.1 + 0.8 * R.u() }, r = E.ricardo(q); if (Math.abs(r.c[0].XA + r.c[1].XA) > 1e-8 * (1 + Math.abs(r.c[0].XA)) || r.c.some(z => z.QA < -1e-9 || z.QM < -1e-9 || z.gain < -1e-9)) return "Ricardo " + JSON.stringify(q); } for (let i = 0; i < 60; i++) { const aA = 0.35 + 0.5 * R.u(), q = { aA, aM: 0.05 + (aA - 0.1) * R.u(), beta: 0.2 + 0.6 * R.u(), T: 20 + 380 * R.u(), L: 100, Tx: 20 + 380 * R.u(), Lx: 50 + 300 * R.u() }, r = E.ho(q); if (r.err) return "HO sin equilibrio " + JSON.stringify(q); if (Math.abs(r.c[0].XA + r.c[1].XA) > 1e-6 * (1 + Math.abs(r.c[0].XA))) return "HO mercado " + JSON.stringify(q); } return true; });

t("N15", "identidad de datos: cambiar una observación sin cambiar fechas cambia el identificador", () => { const W = { ECO_DATA: JSON.parse(JSON.stringify(ctx.ECO_DATA)), ECO_MERC: ctx.ECO_MERC }, a = E.dataId(W); W.ECO_DATA.ipc.v[5] += 0.01; const b = E.dataId(W); W.ECO_DATA.ipc.v[5] -= 0.01; const c = E.dataId(W); return a.id !== b.id && a.partes.series !== b.partes.series && a.partes.mercado === b.partes.mercado && c.id === a.id || JSON.stringify([a, b]); });

/* ---------- N16 · Finanzas públicas (v15) ---------- */
t("N16", "Samuelson: la suma de beneficios marginales iguala al costo en G*; el aporte voluntario es θmáx/c y la pérdida crece con el grupo", () => { const a = E.samuelson({ th: [3, 2, 1], m: 5, c: 1 }), b = E.samuelson({ th: [3, 2, 1], m: 20, c: 1 }); return near(a.Gs, 30) && near(a.sumMB(a.Gs), 1) && near(a.Gn, 3) && b.ratio < a.ratio && b.dwl > a.dwl && near(a.dwl, 30 * Math.log(10) - 27, 1e-9) || JSON.stringify(a); });
t("N16", "Lindahl: participaciones θ/Σθ, cantidad igual a la de Samuelson e incentivo a subdeclarar", () => { const r = E.lindahl({ tA: 6, tB: 4, c: 1, share: 0.5 }), s = E.lindahl({ tA: 6, tB: 4, c: 1, share: 0.6 }); return near(r.sL, 0.6) && near(r.G, E.samuelson({ th: [6, 4, 0], m: 1, c: 1 }).Gs) && near(s.GA, s.GB) && near(s.GA, 10) && near(r.lam, 1 / 3) && r.ganA > 0 && E.lindahl({ tA: 3, tB: 5, c: 1, share: 0.5 }).lam === 0 || JSON.stringify(r); });
t("N16", "Pigou: con el impuesto óptimo la cantidad es la social y la pérdida es cero; también con externalidad positiva y subsidio", () => { const q = { a: 100, b: 1, c: 10, d: 1, h: 20, k: 0.5, s: 1, t: 0 }, r = E.pigou(q), o = E.pigou({ ...q, t: r.tStar }), p = E.pigou({ ...q, s: -1, k: 0.2 }), po = E.pigou({ ...q, s: -1, k: 0.2, t: p.tStar }); return near(r.Qs, 28) && near(r.tStar, 34) && near(o.Qt, r.Qs) && near(o.dwlT, 0, 1e-9) && r.dwlM > 0 && p.tStar < 0 && p.Qs > p.Qm && near(po.Qt, p.Qs, 1e-9) && near(po.dwlT, 0, 1e-9) || JSON.stringify([r.Qs, r.tStar, p]); });
t("N16", "Coase: sin costos de negociar la emisión es α/(β+γ) con cualquier derecho; con costos altos depende del derecho", () => { const a = E.coase({ al: 100, be: 1, ga: 3, T: 0, phi: 0.5 }), b = E.coase({ al: 100, be: 1, ga: 3, T: 5000, phi: 0.5 }); return near(a.fab.E, 25) && near(a.vec.E, 25) && near(a.fab.ganancia, 0.5 * 4 * 75 * 75) && b.fab.E === 25 && b.vec.E === 0 && near(b.vec.perdida, b.vec.ganancia) && a.fab.pago > 0 && a.vec.pago > 0 || JSON.stringify([a, b]); });
t("N16", "monopolio natural: costo medio por la raíz mayor; la tarifa en dos partes alcanza el primer óptimo; con λ = 0 el precio igual al costo marginal también", () => { const r = E.monNat({ a: 100, b: 1, c: 20, F: 1000, lam: 0.3 }), R = r.reg, z = E.monNat({ a: 100, b: 1, c: 20, F: 1000, lam: 0 }); const Q = R.cme.Q; return near((R.cme.P - 20) * Q, 1000, 1e-9) && near(R.dos.dwl, 0) && near(z.reg.cmg.dwl, 0) && R.mon.W < R.cme.W && near(R.mon.Q, 40) && !E.monNat({ a: 100, b: 1, c: 20, F: 2000, lam: 0 }).reg.cme.ok || JSON.stringify(R); });
t("N16", "incidencia parcial: la parte del comprador es εS/(εS + εD) y no depende de quién paga legalmente", () => { const r = E.incidencia({ eD: 0.5, eS: 1.5, t: 10 }), z = E.incidencia({ eD: 0, eS: 1, t: 10 }); return near(r.shC, 75) && near(r.Pc - r.Pv, 10) && near((r.Pc - 100) / 10 * 100, r.shC) && near(r.dwl, 18.75) && near(z.shC, 100) && near(z.Q, 100) || JSON.stringify(r); });
t("N16", "Harberger: sin impuesto no cambia nada; con impuesto vacían los mercados y el ingreso iguala al gasto; con elasticidades unitarias el capital carga casi todo", () => { const q = { sX: 1, sY: 1, eps: 1, aX: 0.5, aY: 0.2, b: 0.5, K: 100, L: 100 }, a = E.harberger({ ...q, tau: 0 }), r = E.harberger({ ...q, tau: 0.25 }); if (a.err || r.err) return "sin equilibrio"; const z = r.s1; return near(a.s1.r, a.s0.r, 1e-9) && near(z.inc, z.gasto, 1e-8) && Math.abs(z.res) < 1e-8 && r.shK > 90 && r.dRW < 0 && r.eb >= -1e-9 && r.eb < 0.05 * z.revR || JSON.stringify(r); });
t("N16", "Harberger con CES distintas de 1: equilibrio con residuo nulo y recursos agotados", () => { const R = E.rng(16); for (let i = 0; i < 40; i++) { const q = { sX: 0.3 + 1.6 * R.u(), sY: 0.3 + 1.6 * R.u(), eps: 0.3 + 2.5 * R.u(), aX: 0.15 + 0.7 * R.u(), aY: 0.15 + 0.7 * R.u(), b: 0.5, K: 100, L: 100, tau: R.u() }, r = E.harberger(q); if (r.err) continue; const z = r.s1; if (Math.abs(z.res) > 1e-8 || Math.abs(z.inc - z.gasto) > 1e-7 * z.inc || z.QX <= 0 || z.QY <= 0) return JSON.stringify([q, z]); } return true; });
t("N16", "exceso de carga: coincide con ½ τ² PQ εD εS/(εD + εS) y la recaudación es máxima en Q₀/(2m)", () => { const r = E.excesoCarga({ eD: 0.5, eS: 1 }), z = r.at(0.2), m = 50 * 100 / 150; return near(z.D, r.harb(0.2), 1e-9) && near(r.tLaffer, 100 / (2 * m)) && r.at(r.tLaffer).R >= r.at(r.tLaffer * 0.9).R && r.at(r.tLaffer).R >= r.at(r.tLaffer * 1.1).R || JSON.stringify(z); });
t("N16", "Ramsey: recauda lo pedido, iguala la pérdida marginal por peso, grava más lo inelástico y pierde menos que la alícuota uniforme", () => { const r = E.ramseyTax({ eps: [0.3, 0.8, 1.6], A: [100, 100, 100], R: 30 }); const rev = r.gR.reduce((a, g) => a + g.rev, 0); return near(rev, 30, 1e-7) && Math.max(...r.marg) - Math.min(...r.marg) < 1e-4 && r.tR[0] > r.tR[1] && r.tR[1] > r.tR[2] && r.dwlR < r.dwlU && near(r.tR[0] / (1 + r.tR[0]) * 0.3, r.k, 1e-12) || JSON.stringify(r); });
t("N16", "Ramsey: una recaudación imposible se rechaza", () => { const r = E.ramseyTax({ eps: [1.5, 2, 3], A: [100, 100, 100], R: 500 }); return !!r.err || JSON.stringify(r); });
t("N16", "Oates: sin derrames ni escala descentralizar es al menos tan bueno (igual con preferencias iguales); con derrame y escala grandes gana centralizar", () => { const a = E.oates({ t1: 3, t2: 1, c: 1, s: 0, e: 0 }), b = E.oates({ t1: 2, t2: 2, c: 1, s: 0, e: 0 }), c = E.oates({ t1: 3, t2: 1, c: 1, s: 0.6, e: 0.2 }); return a.dif > 0 && near(b.dif, 0, 1e-12) && c.dif < 0 && a.Wo >= a.Wd - 1e-12 && a.Wo >= a.Wc - 1e-12 || JSON.stringify([a, b, c]); });
t("N16", "restricción intertemporal: con s* la deuda queda constante; el ajuste gradual la estabiliza al final; con r < g converge a −s/(1 − ρ)", () => { const r = E.ibc({ d0: 60, r: 6, g: 3, s: 1.3, H: 30, N: 5 }), u = E.ibc({ d0: 60, r: 2, g: 4, s: -1, H: 400, N: 0 }); return r.est.every(d => near(d, 60, 1e-9)) && near(r.gradual[30], r.gradual[5], 1e-8) && r.S > r.sStar && !r.solvente && near(r.sStar, 60 * (1.06 / 1.03 - 1), 1e-12) && near(u.cur[400], u.lim, 1e-3) && u.solvente || JSON.stringify([r.sStar, r.S, u.lim, u.cur[400]]); });

/* ---------- N17 · Revisión 05 (56, 57, 60, 61) ---------- */
t("N17", "Harberger con tecnologías iguales: r = 1, precios 2, QX = QY = 50; vacían los dos factores y es continuo cerca", () => { const q = { sX: 1, sY: 1, eps: 1, aX: 0.5, aY: 0.5, b: 0.5, K: 100, L: 100, tau: 0 }, r = E.harberger(q); if (r.err) return r.err; const z = r.s0, a = E.harberger({ ...q, aY: 0.4999, tau: 0.3 }), b = E.harberger({ ...q, tau: 0.3 }), c = E.harberger({ ...q, aY: 0.5001, tau: 0.3 }); return near(z.r, 1) && near(z.pX, 2) && near(z.QX, 50, 1e-9) && near(z.QY, 50, 1e-9) && Math.abs(z.res) < 1e-9 && Math.abs(z.resL) < 1e-9 && Math.abs(a.shK - b.shK) < 0.01 && Math.abs(c.shK - b.shK) < 0.01 && near(b.s1.inc, b.s1.gasto, 1e-9) || JSON.stringify(z); });
t("N17", "Harberger con impuesto: vacían capital y trabajo y el presupuesto con recaudación devuelta cierra", () => { const R = E.rng(56); for (let i = 0; i < 60; i++) { const q = { sX: 0.3 + 1.6 * R.u(), sY: 0.3 + 1.6 * R.u(), eps: 0.3 + 2.5 * R.u(), aX: 0.15 + 0.7 * R.u(), aY: 0.15 + 0.7 * R.u(), b: 0.5, K: 100, L: 100, tau: R.u() }, r = E.harberger(q); if (r.err) return "sin equilibrio " + JSON.stringify(q); const z = r.s1; if (Math.abs(z.res) > 1e-8 || Math.abs(z.resL) > 1e-7 || Math.abs(z.inc - z.gasto) > 1e-8 * z.inc) return JSON.stringify([q, z]); } return true; });
t("N17", "identidad de datos: cambiar una celda de hogares cambia la huella; el orden de carga de trimestres no la altera", () => { const W1 = { ECO_DATA: ctx.ECO_DATA, EPH_HOG: { "2026T1": { x: [1, 2] }, "2026T2": { x: [3] } } }, W2 = { ECO_DATA: ctx.ECO_DATA, EPH_HOG: { "2026T2": { x: [3] }, "2026T1": { x: [1, 2] } } }; const a = E.dataId(W1), b = E.dataId(W2); W1.EPH_HOG["2026T1"].x[1] = 9; const c = E.dataId(W1); return JSON.stringify(a.hog) === JSON.stringify(b.hog) && a.hog["2026T1"] !== c.hog["2026T1"] && a.hog["2026T2"] === c.hog["2026T2"] || JSON.stringify([a.hog, b.hog, c.hog]); });
t("N17", "identidad canónica: si hay manifiesto de datos publicado, el proyecto guarda su identificador y la huella de cada archivo", () => { const W = { ECO_DATA: ctx.ECO_DATA, ECO_MANIF: { id: "abc", archivos: { "microdatos/hog_2026T2.js": "h1" } } }, a = E.dataId(W); return a.canon === "abc" && a.archivos["microdatos/hog_2026T2.js"] === "h1" || JSON.stringify(a); });
t("N17", "faltantes: el IPC de EE. UU. de oct-25 queda como faltante y solo la inflación de EE. UU. usa la imputación declarada", () => { const u = ctx.ECO_DATA.uscpi, k = at("2025-10"); return u.v[106] === null && u.ik[0] === "2025-10" && SR.S.usinf.v[k] != null && SR.S.usinf.imp && SR.S.usinf.imp[0] === "2025-10" && SR.S.uscpi.v[k] === null || [u.v[106], SR.S.usinf.v[k]].join(" "); });
t("N17", "catálogo universal: una serie nueva en los datos entra sola con unidad, frecuencia y procedencia, y se puede usar en una regresión", () => { const D = JSON.parse(JSON.stringify(ctx.ECO_DATA)); D.zzz = { id: "999", nombre: "Serie de prueba", fuente: "BCRA", start: "2017-01", f: "M", v: Array.from({ length: 110 }, (_, i) => 100 + i + Math.sin(i)) }; const CAT = { series: { zzz: { id: "bcra:999", fuente: "bcra", unidad: "$ por mes", tipo: "precio", categoria: "Prueba", etiquetas: ["prueba"], licencia: "x", fn: "D" } } }; const S2 = E.buildSeries(D, CAT), rec = E.catalogoSeries(S2, D, CAT).find(r => r.key === "zzz"); if (!S2.S.zzz || !rec) return "no entró"; const r = E.tsReg(S2, { y: "zzz", x: ["infm"], lags: 0 }); return S2.S.zzz.u === "$ por mes" && S2.S.zzz.auto && rec.id === "bcra:999" && rec.fuente === "BCRA" && rec.categoria === "Prueba" && rec.f === "M" && rec.fn === "D" && r && !r.err || JSON.stringify([S2.S.zzz && S2.S.zzz.u, rec, r && r.err]); });
t("N17", "catálogo universal: una serie publicada no se duplica si ya existe una derivada con su mismo nivel", () => { const CAT = { series: Object.assign({}, ctx.ECO_CAT.series, { zzz_sin: { nombre: "Catalogada sin datos", fuente: "bcra", id: "bcra:0" } }) }, rec = E.catalogoSeries(SR, ctx.ECO_DATA, CAT); return !rec.some(r => r.key === "reservas") && rec.find(r => r.key === "res").raw === "reservas" && rec.some(r => r.sinDatos && r.catKey === "zzz_sin") || "duplicada o sin registro de la catalogada"; });
// v79: el mes parcial es el siguiente al último con dato (antes era diciembre de 2026 fijo, que ya se cerró)
t("N17", "parciales: un dato parcial publicado no entra en los motores y queda disponible aparte", () => { const D = JSON.parse(JSON.stringify(ctx.ECO_DATA)); let n = D.tc.v.length; while (n && D.tc.v[n - 1] == null) n--; const tp = E.mi(D.tc.start) + n, per = Math.floor(tp / 12) + "-" + String(tp % 12 + 1).padStart(2, "0"); D.tc.pp = per; D.tc.pv = 1600; D.tc.pc = per + "-12"; const S2 = E.buildSeries(D); const k = S2.idx.indexOf(tp); return (k < 0 || S2.S.tc.v[k] == null) && S2.S.tc.parcial && S2.S.tc.parcial.per === per || JSON.stringify(S2.S.tc.parcial); });

/* ---------- N18 · Conversor de tasas y fórmulas propias (v16) ---------- */
t("N18", "tasas: TNA 30 días ↔ TEA ↔ TEM ↔ diaria ↔ plazo ↔ continua ida y vuelta exactos (365 y 360)", () => { const T = E.tasas; for (const B of [365, 360]) for (const v of [5, 30, 120]) { const tea = T.aTEA(v, "tna", 30, 30, B); const vuelta = [["tea", tea * 100], ["tem", T.efPlazo(tea, 30, B) * 100], ["ted", T.efPlazo(tea, 1, B) * 100], ["tep", T.efPlazo(tea, 45, B) * 100], ["cont", Math.log(1 + tea) * 100], ["tnad", T.adelantada(tea, 45, B) * 100]]; for (const [tp, x] of vuelta) { const z = T.aTEA(x, tp, 30, 45, B); if (Math.abs(z - tea) > 1e-12) return [B, v, tp, z, tea].join(" "); } if (Math.abs(T.tna(tea, 30, B) * 100 - v) > 1e-10) return "tna"; } return true; });
t("N18", "tasas: casos de manual (TNA 36% a 30 días = TEA 42,59%; TEM 2% = TEA 26,82% con año de 360; 10% continua = TEA 10,517%)", () => { const T = E.tasas; return near(T.aTEA(36, "tna", 30, 30, 365), Math.pow(1 + 0.36 * 30 / 365, 365 / 30) - 1, 1e-14) && near(T.aTEA(36, "tna", 30, 30, 365), 0.425862, 1e-5) && near(T.aTEA(2, "tem", 30, 30, 360), Math.pow(1.02, 12) - 1, 1e-14) && near(T.aTEA(10, "cont", 30, 30, 365), Math.exp(0.1) - 1, 1e-14) && near(T.tna(0.2, 365, 365), 0.2, 1e-14) || "no"; });
t("N18", "tasas: una tasa adelantada con descuento mayor al 100% del valor no tiene equivalente", () => Number.isNaN(E.tasas.aTEA(500, "tnad", 30, 90, 365)) || "debería rechazar");
t("N18", "fórmulas: precedencia, potencia asociativa a la derecha, funciones y faltantes", () => { const F = E.formula, S = { a: { v: [1, 2, 4, null, 16] }, b: { v: [2, 2, 2, 2, 2] } }, ev = s => F.evaluar(F.parse(s, S), S, 5).v; const r1 = ev("a + b * 2 ^ 2 ^ 1"), r2 = ev("-(a - b) / b"), r3 = ev("dif(a)"), r4 = ev("lag(a, 1)"), r5 = ev("vp(a)"), r6 = ev("log(a)"); return JSON.stringify(r1) === JSON.stringify([9, 10, 12, null, 24]) && JSON.stringify(r2) === JSON.stringify([0.5, -0, -1, null, -7]) && JSON.stringify(r3) === JSON.stringify([null, 1, 2, null, null]) && r4[1] === 1 && r4[0] === null && r5[1] === 100 && r5[4] === null && near(r6[2], Math.log(4)) || JSON.stringify([r1, r2, r3, r4, r5]); });
t("N18", "fórmulas: rechaza código, nombres del prototipo, series inexistentes y argumentos mal puestos (sin eval)", () => { const F = E.formula, S = { a: { v: [1, 2] } }; const malas = ["a; alert(1)", "constructor", "__proto__ + 1", "toString(a)", "a.b", "window", "zz + 1", "lag(a)", "lag(a, 1.5)", "a +", "(a", "a b", "'a'", "a[0]", "`a`", "a => a"]; for (const m of malas) { let ok = false; try { F.parse(m, S); if (m === "lag(a, 1.5)") F.evaluar(F.parse(m, S), S, 2); } catch (e) { ok = true; } if (!ok) return "aceptó: " + m; } return !/\beval\(|new Function|Function\(/.test(fs.readFileSync(path.join(ROOT, "core6.js"), "utf8")) || "usa eval"; });
t("N18", "fórmulas: con las series reales, la brecha del CCL escrita como fórmula coincide con la derivada de la plataforma en el último dato", () => { const F = E.formula, S = SR.S; if (!S.ccl || !S.tc || !S.brccl) return "faltan series"; const v = F.evaluar(F.parse("ccl / tc * 100 - 100", S), S, SR.idx.length).v; let k = SR.idx.length - 1; while (k > 0 && (S.brccl.v[k] == null || v[k] == null)) k--; return Math.abs(v[k] - S.brccl.v[k]) < 1e-9 || [v[k], S.brccl.v[k]].join(" "); });

/* ---------- N19 · Revisión 06: períodos, fórmulas y agregación (62 a 65) ---------- */
// Malla mensual sintética: 2026-01 a 2027-12; una serie trimestral vive en los cierres (mar, jun, sep, dic)
const malla = () => { const i0 = E.mi("2026-01"), idx = Array.from({ length: 24 }, (_, i) => i0 + i); return idx; };
const trim = (vals, desde = 2) => { const v = Array(24).fill(null); vals.forEach((x, j) => { v[desde + 3 * j] = x; }); return v; };
t("62", "fórmulas: dif y lag de una serie trimestral operan por trimestres y no crean valores entre cierres", () => { const F = E.formula, S = { pib: { v: trim([100, 110, 121]), f: "T", u: "$" } }; const d = F.evaluar(F.parse("dif(pib)", S), S, 24), l = F.evaluar(F.parse("lag(pib, 1)", S), S, 24); const nn = a => a.v.map((x, i) => x == null ? null : [i, x]).filter(Boolean); return JSON.stringify(nn(d)) === JSON.stringify([[5, 10], [8, 11]]) && JSON.stringify(nn(l)) === JSON.stringify([[5, 100], [8, 110], [11, 121]]) && d.f === "T" && l.f === "T" && d.u === "$" || JSON.stringify([nn(d), nn(l), d.f]); });
t("62", "fórmulas: mezclar una trimestral con una mensual se rechaza hasta declarar la agregación", () => { const F = E.formula, S = { pib: { v: trim([100, 110, 121]), f: "T", u: "$" }, tc: { v: Array.from({ length: 24 }, (_, i) => 10 + i), u: "$/US$" } }; let err = ""; try { F.evaluar(F.parse("pib / tc", S), S, 24); } catch (e) { err = e.message; } if (!/frecuencia/i.test(err)) return "aceptó la mezcla: " + err; const r = F.evaluar(F.parse("pib / trimp(tc)", S), S, 24); return r.f === "T" && near(r.v[2], 100 / 11) && r.v[3] == null && r.u === "US$" || JSON.stringify([r.f, r.v.slice(0, 6), r.u]); });
t("62", "fórmulas: el resultado hereda frecuencia, unidad y linaje", () => { const F = E.formula, S = SR.S, r = F.evaluar(F.parse("via(pibr)", S), S, SR.idx.length); const k = SR.idx.findIndex((t, i) => r.v[i] != null); return r.f === "T" && r.u === "%" && r.deps.join() === "pibr" && SR.idx[k] % 3 === 2 && r.v.every((x, i) => x == null || SR.idx[i] % 3 === 2) || JSON.stringify([r.f, r.u, r.deps]); });
t("63", "comparador: 100, 110 y 121 trimestrales dan 10% y 10% contra el trimestre anterior", () => { const v = E.transformar(trim([100, 110, 121]), "vp", "T"); return near(v[5], 10) && near(v[8], 10) && v.filter(x => x != null).length === 2 || JSON.stringify(v); });
t("63", "comparador: la variación interanual trimestral usa cuatro trimestres, respeta huecos y no divide por cero", () => { const base = trim([100, 0, 120, null, 110, 99, 132, 143]); const v = E.transformar(base, "vi", "T"); return near(v[14], 10) && v[17] == null && near(v[20], 10) && v[23] == null && v[2] == null && v.filter(x => x != null).length === 2 || JSON.stringify(v); });
t("63", "comparador: diferencia trimestral y variación mensual usan el paso de su frecuencia", () => { const a = E.transformar(trim([100, 110, 121]), "dif", "T"), m = E.transformar([100, 110, 121].concat(Array(21).fill(null)), "vp", "M"); return a[5] === 10 && a[8] === 11 && near(m[1], 10) && near(m[2], 10) || JSON.stringify([a.slice(0, 9), m.slice(0, 3)]); });
t("64", "agregación: inflación mensual de 3%, 4% y 5% se compone a 12,476% en el trimestre", () => { const SRx = { idx: malla(), S: { infm: { v: [3, 4, 5].concat(Array(21).fill(null)), u: "%", n: "Inflación mensual" } } }; const r = E.aTrimestral("infm", SRx, null); return r.regla === "comp" && near(r.v[2], (1.03 * 1.04 * 1.05 - 1) * 100, 1e-12) && /acumulada/.test(r.etiqueta) || JSON.stringify([r.regla, r.v[2], r.etiqueta]); });
t("64", "agregación: IPC y BADLAR promedian, reservas toman el cierre, la recaudación suma y el PIB ya es trimestral", () => { const R = k => E.reglaAgreg(k, SR, ctx.ECO_CAT).regla; const got = ["ipc", "badlar", "res", "recaud", "pibr", "infa", "emaem", "resd", "rprim12"].map(R); return got.join() === "prom,prom,fin,suma,ya,rec,comp,suma,fin" || got.join(); });
t("64", "agregación: la interanual trimestral de la inflación se recalcula desde el IPC promedio del trimestre", () => { const r = E.aTrimestral("infa", SR, ctx.ECO_CAT), ip = E.aTrimestral("ipc", SR, ctx.ECO_CAT); let j = SR.idx.length - 1; while (SR.idx[j] % 3 !== 2) j--; while (j > 12 && (r.v[j] == null || ip.v[j - 12] == null)) j -= 3; return near(r.v[j], (ip.v[j] / ip.v[j - 12] - 1) * 100, 1e-9) && /índice/.test(r.etiqueta) || [r.v[j], ip.v[j], ip.v[j - 12]].join(" "); });
t("64", "agregación: un trimestre con un mes faltante queda vacío y la regla se informa", () => { const SRx = { idx: malla(), S: { res: { v: [1, null, 3, 4, 5, 6].concat(Array(18).fill(null)), u: "US$ millones", n: "Reservas" } } }; const r = E.aTrimestral("res", SRx, { series: { res: { tipo: "stock" } } }); return r.v[2] == null && r.v[5] === 6 && r.regla === "fin" && /cierre/.test(r.etiqueta) || JSON.stringify([r.v.slice(0, 6), r.etiqueta]); });
t("65", "intérprete: -2^2 = −4, (-2)^2 = 4, 2^3^2 = 512 y 2^-2 = 0,25", () => { const F = E.formula, S = {}, ev = s => F.evaluar(F.parse(s, S), S, 1).v[0]; const g = ["-2^2", "(-2)^2", "2^3^2", "2^-2", "-2^-2", "2*-3"].map(ev); return JSON.stringify(g) === JSON.stringify([-4, 4, 512, 0.25, -0.25, -6]) || JSON.stringify(g); });
t("65", "intérprete: exp(1000), log(0), 1/0 y potencias no reales no dejan valores y se informan", () => { const F = E.formula, S = { a: { v: [1, 2, 3], u: "" } }; const r = ["exp(1000 * a)", "log(a - 1)", "1 / (a - 2)", "(a - 3)^0.5", "(-1)^(1/3) + a"].map(s => F.evaluar(F.parse(s, S), S, 3)); const ok = r[0].v.every(x => x == null) && r[0].invalidos === 3 && r[1].v[0] == null && r[1].invalidos === 1 && r[2].v[1] == null && r[2].invalidos === 1 && near(r[3].v[2], 0) && r[3].invalidos === 2 && r[4].v.every(x => x == null); return ok && r.flat ? true : JSON.stringify(r.map(z => [z.v, z.invalidos])); });
t("65", "intérprete: una fórmula sin datos finitos no se puede guardar y hay límites de tamaño y profundidad", () => { const F = E.formula, S = { a: { v: [1, 2, 3], u: "" } }; let e1 = "", e2 = "", e3 = ""; try { F.crear("exp(1000 * a)", S, 3); } catch (e) { e1 = e.message; } try { F.parse("(".repeat(60) + "a" + ")".repeat(60), S); } catch (e) { e2 = e.message; } try { F.parse(Array(300).fill("a").join(" + "), S); } catch (e) { e3 = e.message; } return /finit|válid/.test(e1) && /profund|anid/.test(e2) && /larga|tamaño/.test(e3) || [e1, e2, e3].join(" | "); });

/* ---------- N20 · Revisión 07: calendario, motor único, semántica, base 100, unidades (71 a 75) ---------- */
const cnt = a => a.filter(x => x != null && Number.isFinite(x)).length;
t("71", "desocupación: f=T, cierre de trimestre y todas las observaciones publicadas dentro de la malla (38 o más) sobreviven a la trimestralización", () => { const s = SR.S.desoc, q = E.aTrimestral("desoc", SR, ctx.ECO_CAT), D = ctx.ECO_DATA.desoc, i0 = E.mi(D.start), n = D.v.filter((x, j) => x != null && Number.isFinite(x) && i0 + 3 * j >= SR.idx[0]).length; /* los trimestres anteriores a la malla quedan como historia previa */ const pos = SR.idx.map((t, i) => (s.v[i] != null ? t % 12 : null)).filter(x => x != null); return s.f === "T" && n >= 38 && cnt(s.v) === n && cnt(q.v) === n && pos.every(m => m % 3 === 2) || JSON.stringify([s.f, cnt(s.v), cnt(q.v), [...new Set(pos)]]); });
t("71", "desocupación: 4T2025, 1T2026 y 2T2026 quedan en diciembre, marzo y junio, con el valor publicado", () => { const s = SR.S.desoc, D = ctx.ECO_DATA.desoc, i0 = E.mi(D.start); const ok = ["2025-12", "2026-03", "2026-06"].every(m => { const t = E.mi(m), i = SR.idx.indexOf(t); return i >= 0 && s.v[i] === D.v[(t - 2 - i0) / 3]; }); return ok && E.labQ(E.mi("2025-12")) === "4T2025" || "fechas"; });
t("71", "ninguna serie trimestral queda marcada solo con q:true ni fechada fuera del cierre", () => { const bad = Object.entries(SR.S).filter(([k, s]) => (s.q || /trimestral/i.test(s.n)) && s.f !== "T" && !/variación|interanual/i.test(s.n)).map(([k]) => k); const off = Object.entries(SR.S).filter(([k, s]) => s.f === "T" && s.v.some((x, i) => x != null && SR.idx[i] % 3 !== 2)).map(([k]) => k); return !bad.length && !off.length || JSON.stringify([bad, off]); });
t("72", "motor único: la variación del PIB trimestral coincide con los pares observados consecutivos y ambas rutas", () => { const v=SR.S.pibr.v, a = E.tf(v, "dm", null, "T"), b = E.transformar(v, "vp", "T"), ref=v.map((x,i)=>i>=3&&x!=null&&v[i-3]!=null&&v[i-3]!==0?(x/v[i-3]-1)*100:null); return cnt(ref)>30 && cnt(a)===cnt(ref)&&cnt(b)===cnt(ref)&&ref.every((x,i)=>x==null?a[i]==null&&b[i]==null:near(a[i],x,1e-10)&&near(b[i],x,1e-10)) || JSON.stringify([cnt(a),cnt(b),cnt(ref)]); });
t("72", "motor único: E.tf toma la frecuencia de la serie cuando no se indica (observatorio y regresión)", () => { const a = E.tfSerie(SR.S.pibr, "da"), b = E.transformar(SR.S.pibr.v, "vi", "T"); return cnt(a) > 30 && a.every((x, i) => x === b[i]) || "distintas"; });
t("72", "motor único: sumas y promedios móviles cuentan períodos de la frecuencia y respetan huecos", () => { const m = Array.from({ length: 24 }, (_, i) => i + 1); m[13] = null; const s = E.transformar(m, "sm12", "M"), p = E.transformar(m, "pm3", "M"); const T = Array(24).fill(null); [2, 5, 8, 11, 14, 17].forEach((k, j) => { T[k] = 10 * (j + 1); }); const st = E.transformar(T, "sm12", "T"), pt = E.transformar(T, "pm12", "T"); return s[11] === 78 && s[12] === 90 && s[13] == null && s[24 - 1] == null && near(p[2], 2) && st[11] === 100 && st[14] === 140 && near(pt[17], 45) && st[8] == null || JSON.stringify([s.slice(10, 15), st.filter(x => x != null), pt.filter(x => x != null)]); });
t("72", "motor único: las transformaciones viejas siguen dando lo mismo con series mensuales completas", () => { const v = SR.S.ipc.v; return ["niv", "log", "dm", "da", "dif", "sm12", "pm3", "pm12"].every(m => { const a = E.tf(v, m), b = E.tfVieja(v, m); return a.every((x, i) => (x == null && b[i] == null) || Math.abs(x - b[i]) < 1e-12); }) || "cambió una transformación mensual"; });
t("73", "fórmulas: vp(ipc) coincide con la inflación mensual mes a mes y trimestralmente (9,44% en 1T2026)", () => { const F = E.formula, r = F.crear("vp(ipc)", SR.S, SR.idx.length, { idx: SR.idx, SR, CAT: ctx.ECO_CAT }); const SRx = { idx: SR.idx, S: Object.assign({}, SR.S, { fxv: Object.assign({ n: "vp(ipc)", deriv: true, fx: true }, F.serie(r)) }) }; const a = E.aTrimestral("fxv", SRx, ctx.ECO_CAT), b = E.aTrimestral("infm", SR, ctx.ECO_CAT); const i = SR.idx.indexOf(E.mi("2026-03")); const mes = r.v.every((x, k) => k === 0 || (x == null && SR.S.infm.v[k] == null) || Math.abs(x - SR.S.infm.v[k]) < 1e-9); /* ene-17: la serie oficial usa dic-16 = 100, que está fuera de la malla */ return mes && r.agg === "comp" && Math.abs(a.v[i] - b.v[i]) < 1e-9 && Math.abs(a.v[i] - 9.44) < 0.05 || JSON.stringify([mes, r.agg, a.v[i], b.v[i]]); });
t("73", "fórmulas: tasas de 3%, 4% y 5% calculadas con vp se componen a 12,476%", () => { const F = E.formula, p = [100, 103, 103 * 1.04, 103 * 1.04 * 1.05].concat(Array(20).fill(null)), S = { p: { v: p, u: "índice" } }; const r = F.crear("vp(p)", S, 24, {}); const SRx = { idx: malla().map(t => t - 1), S: { x: Object.assign({ n: "x", deriv: true }, F.serie(r)) } }; const q = E.aTrimestral("x", SRx, null); return near(q.v[3], 12.476, 1e-3) && r.agg === "comp" || JSON.stringify([r.agg, q.v.slice(0, 6)]); });
t("73", "fórmulas: la regla se propaga en flujos, stocks, índices, diferencias, cocientes y fórmulas encadenadas", () => { const F = E.formula, o = { idx: SR.idx, SR, CAT: ctx.ECO_CAT }, S = SR.S, L = SR.idx.length; const g = s => F.crear(s, S, L, o).agg; const got = ["expo * 2", "res - 0", "ipc * 1", "dif(res)", "recaud / tc", "log(ipc)", "via(ipc)"].map(g); const r1 = F.crear("vp(ipc)", S, L, o), S2 = Object.assign({}, S, { fx_a: Object.assign({ n: "a", fx: true, deriv: true }, F.serie(r1)) }); const r2 = F.crear("lag(fx_a, 1)", S2, L, Object.assign({}, o, { SR: { idx: SR.idx, S: S2 } })); return got.join() === "suma,fin,prom,suma,cociente,,rec" && r2.agg === "comp" || got.join() + " | " + r2.agg; });
t("73", "fórmulas: un cociente se trimestraliza como cociente de agregados y la regla queda escrita", () => { const F = E.formula, o = { idx: SR.idx, SR, CAT: ctx.ECO_CAT }, r = F.crear("recaud / tc", SR.S, SR.idx.length, o); const SRx = { idx: SR.idx, S: Object.assign({}, SR.S, { fxq: Object.assign({ n: "q", deriv: true }, F.serie(r)) }) }; const q = E.aTrimestral("fxq", SRx, ctx.ECO_CAT), a = E.aTrimestral("recaud", SR, ctx.ECO_CAT), b = E.aTrimestral("tc", SR, ctx.ECO_CAT); const i = SR.idx.indexOf(E.mi("2026-06")); return Math.abs(q.v[i] - a.v[i] / b.v[i]) < 1e-9 && /cociente/.test(q.etiqueta) || JSON.stringify([q.v[i], a.v[i] / b.v[i], q.etiqueta]); });
t("73", "fórmulas: sin regla deducible no se trimestraliza en silencio", () => { const F = E.formula, r = F.crear("log(ipc)", SR.S, SR.idx.length, { idx: SR.idx, SR, CAT: ctx.ECO_CAT }); const SRx = { idx: SR.idx, S: Object.assign({}, SR.S, { fxl: Object.assign({ n: "l", deriv: true }, F.serie(r)) }) }; const q = E.aTrimestral("fxl", SRx, ctx.ECO_CAT); return q.v.every(x => x == null) && q.regla === "sinregla" && /declar/.test(q.etiqueta) || JSON.stringify([q.regla, q.etiqueta]); });
t("74", "base 100: con los tres últimos meses, A y B arrancan en 100", () => { const SRx = { idx: malla().slice(0, 6), S: { A: { v: [100, 110, 120, 130, 140, 150], u: "x", n: "A" }, B: { v: [100, 120, 140, 160, 180, 200], u: "x", n: "B" } } }; const z = E.aplicarEspec({ series: ["A", "B"], transformacion: "b100", frecuencia: "M", meses: 3 }, SRx, null); return z.I.length === 3 && z.V[0][z.I[0]] === 100 && z.V[1][z.I[0]] === 100 && near(z.V[1][z.I[2]], 125) && z.base === SRx.idx[3] || JSON.stringify([z.I, z.V.map(a => z.I.map(i => a[i])), z.base]); });
t("74", "base 100: con hueco o cero en el primer período visible se usa el siguiente común válido; sin solapamiento se avisa", () => { const id = malla().slice(0, 6); const S1 = { A: { v: [100, 110, null, 130, 140, 150], u: "x" }, B: { v: [100, 120, 140, 0, 180, 200], u: "x" } }; const z = E.aplicarEspec({ series: ["A", "B"], transformacion: "b100", frecuencia: "M", desde: id[2] }, { idx: id, S: S1 }, null); const S2 = { A: { v: [1, 2, 3, null, null, null], u: "x" }, B: { v: [null, null, null, 4, 5, 6], u: "x" } }; const w = E.aplicarEspec({ series: ["A", "B"], transformacion: "b100", frecuencia: "M" }, { idx: id, S: S2 }, null); return z.base === id[4] && z.V[0][4] === 100 && z.V[1][4] === 100 && w.sinBase === true && w.V.every(a => a.every(x => x == null)) || JSON.stringify([z.base, id, w.sinBase]); });
t("75", "unidades: índice + $/US$ se rechaza", () => { const F = E.formula; let e = ""; try { F.crear("ipc + tc", SR.S, SR.idx.length, { idx: SR.idx }); } catch (x) { e = x.message; } return /unidad|dimensi/i.test(e) || "aceptó: " + e; });
t("75", "unidades: pesos divididos por pesos por dólar dan dólares, y la escala se conserva", () => { const r = E.formula.crear("recaud / tc", SR.S, SR.idx.length, { idx: SR.idx }); return r.u === "US$ millones" || r.u; });
t("75", "unidades: millones y miles de pesos se convierten en forma declarada", () => { const r = E.formula.crear("base + bcra_base_monetaria", SR.S, SR.idx.length, { idx: SR.idx }); const i = SR.idx.findIndex((t, j) => SR.S.base.v[j] != null && SR.S.bcra_base_monetaria.v[j] != null); return i >= 0 && r.u === "$ millones" && near(r.v[i], SR.S.base.v[i] + SR.S.bcra_base_monetaria.v[i] / 1000, 1e-12) && r.avisos.some(a => /convirti/.test(a)) || JSON.stringify([r.u, r.avisos, i]); });
t("75", "unidades: tasas de distinta naturaleza no se suman; un índice normalizado sí, con aviso", () => { const F = E.formula, o = { idx: SR.idx, SR, CAT: ctx.ECO_CAT }; let e1 = "", e2 = ""; try { F.crear("infnuc + tpm", SR.S, SR.idx.length, o); } catch (x) { e1 = x.message; } try { F.crear("infm + infa", SR.S, SR.idx.length, o); } catch (x) { e2 = x.message; } const r = F.crear("idx100(ipc, 201701) + idx100(tc, 201701)", SR.S, SR.idx.length, o), r2 = F.crear("infm + 1", SR.S, SR.idx.length, o); return /unidad|dimensi|tasa/i.test(e1) && /tasa|naturaleza/i.test(e2) && r.avisos.some(a => /compuesto/.test(a)) && r2.u === "%" || [e1, e2, r.avisos].join(" | "); });

t("75", "unidades: un stock más un flujo en la misma moneda se acepta con aviso, y el PIB anualizado se rotula bien", () => { const F = E.formula, o = { idx: SR.idx, SR, CAT: ctx.ECO_CAT }, r = F.crear("res + expo", SR.S, SR.idx.length, o); let e = ""; try { F.crear("pibr + pibn", SR.S, SR.idx.length, o); } catch (x) { e = x.message; } return r.avisos.some(a => /stock/.test(a)) && /anualizado\)/.test(e) && !/×anualizado/.test(e) || JSON.stringify([r.avisos, e]); });
t("77", "portabilidad: las fórmulas se ordenan por dependencias y un ciclo se detecta", () => { const F = E.formula; const o = F.ordenar([{ key: "fx_c", expr: "fx_b + 1" }, { key: "fx_b", expr: "fx_a * 2" }, { key: "fx_a", expr: "vp(ipc)" }]).map(d => d.key).join(); let e = ""; try { F.ordenar([{ key: "fx_a", expr: "fx_b" }, { key: "fx_b", expr: "fx_a" }]); } catch (x) { e = x.message; } const h1 = F.huella({ expr: "vp(ipc)", unidad: "", regla: "auto" }), h2 = F.huella({ expr: "vp(ipc) ", unidad: "", regla: "auto" }); return o === "fx_a,fx_b,fx_c" && /circular/.test(e) && h1 && h1 !== h2 || [o, e].join(" | "); });

/* ---------- N21 · Revisión 08: semántica temporal, dominio de funciones y bases de índice (83 a 85) ---------- */
const OPX = () => ({ idx: SR.idx, SR, CAT: ctx.ECO_CAT });
const trimDe = (expr, S0 = SR.S, o = OPX()) => { const r = E.formula.crear(expr, S0, SR.idx.length, o); const SRx = { idx: SR.idx, S: Object.assign({}, S0, { zz: Object.assign({ n: "zz", deriv: true }, E.formula.serie(r)) }) }; return { r, q: E.aTrimestral("zz", SRx, ctx.ECO_CAT) }; };
const enM = (a, m) => a[SR.idx.indexOf(E.mi(m))];
t("83", "lag(via(ipc), 3) trimestral da 32,6911% en 2T2026, igual a via(ipc) del trimestre anterior", () => { const a = trimDe("via(ipc)").q, b = trimDe("lag(via(ipc), 3)").q; return near(enM(a.v, "2026-06"), 33.0377, 1e-4) && near(enM(b.v, "2026-06"), 32.6911, 1e-4) && near(enM(b.v, "2026-06"), enM(a.v, "2026-03"), 1e-12) || [enM(a.v, "2026-06"), enM(b.v, "2026-06")].join(" "); });
t("83", "lag de un cociente rezaga también sus componentes: lag(recaud/tc, 3) en el trimestre es el cociente de agregados del trimestre anterior", () => { const a = trimDe("recaud / tc").q, b = trimDe("lag(recaud / tc, 3)").q; let ok = 0, n = 0; SR.idx.forEach((t, i) => { if (i >= 3 && a.v[i - 3] != null) { n++; if (b.v[i] != null && Math.abs(b.v[i] - a.v[i - 3]) < 1e-9 * Math.abs(a.v[i - 3])) ok++; } }); return n > 20 && ok === n || [ok, n].join("/"); });
t("83", "lag de 12 y de 1 mes: el de 12 equivale al año anterior; el de 1 agrega ventanas desplazadas y lo avisa", () => { const a = trimDe("via(ipc)").q, b = trimDe("lag(via(ipc), 12)").q, c = trimDe("lag(ipc, 1)"); const i = SR.idx.indexOf(E.mi("2026-06")); const ip = SR.S.ipc.v, win = (ip[i - 1] + ip[i - 2] + ip[i - 3]) / 3; return near(b.v[i], a.v[i - 12], 1e-12) && near(c.q.v[i], win, 1e-12) && c.r.avisos.some(x => /desplazad/.test(x)) || JSON.stringify([b.v[i], a.v[i - 12], c.q.v[i], win, c.r.avisos]); });
t("83", "fórmulas encadenadas, sumas, huecos y denominadores cero conservan la semántica al rezagar", () => { const F = E.formula, o = OPX(), r1 = F.crear("via(ipc)", SR.S, SR.idx.length, o), S2 = Object.assign({}, SR.S, { fx_v: Object.assign({ n: "v", fx: true, deriv: true }, F.serie(r1)) }); const a = trimDe("lag(fx_v, 3)", S2, Object.assign({}, o, { SR: { idx: SR.idx, S: S2 } })).q, b = trimDe("via(ipc)").q; const i = SR.idx.indexOf(E.mi("2026-06")); const s = trimDe("lag(expo + impo, 3)").q, s0 = trimDe("expo + impo").q; const Sz = { n: { v: [1, 2, 3, 4, 5, 6, 7, 8, 9], u: "$" }, d: { v: [1, 1, 0, 1, 1, 1, 1, 1, 1], u: "$" } }; const z = F.crear("lag(n / d, 3)", Sz, 9, { idx: SR.idx.slice(0, 9) }); return near(a.v[i], b.v[i - 3], 1e-12) && near(s.v[i], s0.v[i - 3], 1e-12) && z.v[5] == null && z.v[6] === 4 || JSON.stringify([a.v[i], b.v[i - 3], s.v[i], s0.v[i - 3], z.v]); });
t("84", "trimc solo acepta tasas de variación del período: trimc(tc), trimc(infa) y trimc(badlar) se rechazan", () => { const F = E.formula, o = OPX(); const err = s => { try { F.crear(s, SR.S, SR.idx.length, o); return ""; } catch (e) { return e.message; } }; const e = ["trimc(tc)", "trimc(infa)", "trimc(badlar)", "trimc(via(ipc))"].map(err); return e.every(m => /trimc/.test(m) && /tasa/.test(m)) || JSON.stringify(e); });
t("84", "trimc(vp(ipc)) da la inflación trimestral (9,4423% en 1T2026) y 3%, 4%, 5% dan 12,476%; −100% y faltantes", () => { const a = trimDe("trimc(vp(ipc))").r, b = E.aTrimestral("infm", SR, ctx.ECO_CAT); const i = SR.idx.indexOf(E.mi("2026-03")); const S1 = { p: { v: [100, 103, 103 * 1.04, 103 * 1.04 * 1.05, 0, 1, null, 2, 3], u: "índice" } }; const c = E.formula.crear("trimc(vp(p))", S1, 9, { idx: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => SR.idx[0] + k + 2) }); return near(a.v[i], 9.4423, 1e-4) && near(a.v[i], b.v[i], 1e-12) && near(c.v[3], 12.476, 1e-3) && c.v[6] == null && c.v[5] == null || JSON.stringify([a.v[i], b.v[i], c.v]); });
t("84", "las reglas declaradas trims, trimf y trimp avisan usos ambiguos (sumar un stock, cerrar un flujo)", () => { const F = E.formula, o = OPX(), a = F.crear("trims(res)", SR.S, SR.idx.length, o), b = F.crear("trimf(expo)", SR.S, SR.idx.length, o), c = F.crear("trims(expo)", SR.S, SR.idx.length, o); return a.avisos.some(x => /stock/.test(x)) && b.avisos.some(x => /flujo/.test(x)) && !c.avisos.length || JSON.stringify([a.avisos, b.avisos, c.avisos]); });
t("85", "ipc + idx100(tc) se rechaza; dos índices normalizados con bases distintas también", () => { const F = E.formula, o = OPX(); const err = s => { try { F.crear(s, SR.S, SR.idx.length, o); return ""; } catch (e) { return e.message; } }; const e1 = err("ipc + idx100(tc)"), e2 = err("idx100(ipc) + idx100(mep)"); return /unidades incompatibles|base/.test(e1) && /base/.test(e2) || JSON.stringify([e1, e2]); });
t("85", "dos índices a una base común explícita se combinan, con los pesos a la vista", () => { const F = E.formula, o = OPX(), r = F.crear("0.6 * idx100(ipc, 202001) + 0.4 * idx100(tc, 202001)", SR.S, SR.idx.length, o); const i = SR.idx.indexOf(E.mi("2020-01")), j = SR.idx.indexOf(E.mi("2026-06")); const ip = SR.S.ipc.v, tc = SR.S.tc.v; return near(r.v[i], 100, 1e-12) && near(r.v[j], 0.6 * ip[j] / ip[i] * 100 + 0.4 * tc[j] / tc[i] * 100, 1e-12) && /ene 2020|2020-01/.test(r.u) && r.avisos.some(a => /pesos/.test(a) && /0,6|0\.6/.test(a)) || JSON.stringify([r.v[i], r.u, r.avisos]); });
t("85", "una constante sigue siendo escalar y las conversiones de dimensión se conservan", () => { const F = E.formula, o = OPX(); const a = F.crear("recaud / tc", SR.S, SR.idx.length, o), b = F.crear("ipc * 2 + 1", SR.S, SR.idx.length, o); let e = ""; try { F.crear("idx100(ipc, 209912)", SR.S, SR.idx.length, o); } catch (x) { e = x.message; } return a.u === "US$ millones" && /índice/.test(b.u) && /base/.test(e) || JSON.stringify([a.u, b.u, e]); });

t("88", "vigencia: una falla temporal del conector no cambia el estado del indicador", () => { const m = { vigencia: { indicador: "vigente" }, error: { detalle: "HTTP 503", fecha: "20261213" } }; const a = E.estadoSerie(m, E.mi("2026-10"), "M", E.mi("2026-12")), b = E.estadoSerie({ vigencia: { indicador: "vigente" } }, E.mi("2026-10"), "M", E.mi("2026-12")); return a.indicador === "vigente" && a.conector === "falla temporal" && b.conector === "activo" && a.frescura === "al día" && /falló/.test(a.texto) || JSON.stringify([a, b]); });
t("88", "vigencia: ITCRM y UTDT siguen vigentes con su canal documentado; la tasa de política figura como indicador discontinuado", () => { const C = ctx.ECO_CAT.series, it = C.itcrm, ut = C.utdt, tp = C.tpm; const cat = JSON.parse(fs.readFileSync(path.join(ROOT, "catalogo_series.json"), "utf8")).series; const ei = E.estadoSerie(cat.itcrm, E.mi("2026-09"), "M", E.mi("2026-12")), eu = E.estadoSerie(cat.utdt, E.mi("2026-01"), "M", E.mi("2026-12")), ep = E.estadoSerie(cat.tpm, E.mi("2025-06"), "M", E.mi("2026-12")); return ei.indicador === "vigente" && ei.conector === "activo" && cat.itcrm.fuentes.some(f => f.fuente === "bcraxlsx") && eu.indicador === "vigente" && eu.conector === "sin conector" && eu.frescura === "demorada" && ep.indicador === "indicador discontinuado" && ep.frescura === "histórica" && !Object.values(cat).some(c => c.discontinuada) || JSON.stringify([ei, eu, ep]); });

t("80", "catálogo publicado: ninguna serie es toda cero y ninguna repite a otra en los meses comunes (diferencia máxima menor a 0,5%; los IPC regionales de bienes difieren del nacional hasta 1,2%)", () => { const D = ctx.ECO_DATA, ks = Object.keys(D).filter(k => D[k] && D[k].f === "M" && Array.isArray(D[k].v)); const mapa = k => { const s = D[k], t0 = E.mi(s.start), m = new Map(); s.v.forEach((x, i) => { if (x != null && Number.isFinite(x)) m.set(t0 + i, x); }); return m; }; const M = Object.fromEntries(ks.map(k => [k, mapa(k)])); const ceros = ks.filter(k => M[k].size && [...M[k].values()].every(x => x === 0)); const dup = []; for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const A = M[ks[i]], B = M[ks[j]]; let n = 0, mx = 0; for (const [t, x] of A) { const y = B.get(t); if (y == null || y === 0) continue; n++; mx = Math.max(mx, Math.abs(x - y) / Math.abs(y)); if (mx >= 0.005) break; } if (n >= 24 && mx < 0.005) dup.push(ks[i] + "=" + ks[j]); } return !ceros.length && !dup.length || JSON.stringify({ ceros, dup }); });
t("96", "huella de insumos: una serie ajena no la cambia; un valor, las fechas, la transformación o la frecuencia sí", () => { const sp = { serie: "badlar", transformacion: "niv", estacional: false }, base = E.insumoModelo(sp, SR, ctx.ECO_CAT), t0 = E.textoInsumos(base.id, base.s, SR.idx, sp, "2.0.0"); const S2 = Object.assign({}, SR.S, { ajena: { n: "x", u: "", v: SR.S.badlar.v.map(() => 1) } }), b2 = E.insumoModelo(sp, { idx: SR.idx, S: S2 }, ctx.ECO_CAT); const v3 = base.s.v.slice(); const j = v3.findIndex(x => x != null) + 3; v3[j] += 0.01; const c1 = E.textoInsumos(b2.id, b2.s, SR.idx, sp, "2.0.0") === t0, c2 = E.textoInsumos("badlar", Object.assign({}, base.s, { v: v3 }), SR.idx, sp, "2.0.0") !== t0, c3 = E.textoInsumos("badlar", base.s, SR.idx.map(t => t + 1), sp, "2.0.0") !== t0, c4 = E.textoInsumos(base.id, base.s, SR.idx, Object.assign({}, sp, { transformacion: "log" }), "2.0.0") !== t0, q = E.insumoModelo(Object.assign({}, sp, { frecuencia: "T" }), SR, ctx.ECO_CAT), c5 = E.textoInsumos(q.id, q.s, SR.idx, Object.assign({}, sp, { frecuencia: "T" }), "2.0.0") !== t0; return c1 && c2 && c3 && c4 && c5 || JSON.stringify([c1, c2, c3, c4, c5]); });
t("96", "las huellas publicadas de los ocho modelos coinciden con las que arma la página con los datos vigentes", () => { const L = ctx.ECO_LAB || (vm.runInContext(fs.readFileSync(path.join(ROOT, "laboratorio_series.js"), "utf8"), ctx), ctx.ECO_LAB), cr = require("crypto"), mal = []; for (const k in L.series) { const r = L.series[k], sp = Object.assign({}, r.especificacion, { serie: r.serie }), b = E.insumoModelo(sp, E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT), ctx.ECO_CAT), h = cr.createHash("sha256").update(E.textoInsumos(b.id, b.s, SR.idx, sp, L.version_motor)).digest("hex").slice(0, 32); if (h !== r.huella_insumos) mal.push(k); } return !mal.length || JSON.stringify(mal); });
const LABR = () => ctx.ECO_LAB || (vm.runInContext(fs.readFileSync(path.join(ROOT, "laboratorio_series.js"), "utf8"), ctx), ctx.ECO_LAB);
t("102", "validación de un resultado ARIMA: rechaza cada límite fuera de orden, fechas, longitudes, campos, NaN e infinitos", () => {
  const base = LABR().series.badlar, cp = () => JSON.parse(JSON.stringify(base)), P = r => r.pronostico, mal = [];
  const mut = { "L80 sobre el pronóstico": r => { P(r).inf80[0] = P(r).media[0] + 1; }, "U80 bajo el pronóstico": r => { P(r).sup80[1] = P(r).media[1] - 1; }, "L95 sobre L80": r => { P(r).inf95[2] = P(r).inf80[2] + 0.01; },
    "U95 bajo U80": r => { P(r).sup95[0] = P(r).sup80[0] - 0.01; }, "períodos desordenados": r => { const p = P(r).periodos; [p[0], p[1]] = [p[1], p[0]]; }, "período ilegible": r => { P(r).periodos[0] = "dic-26"; },
    "longitud distinta": r => { P(r).media.pop(); }, "falta un campo": r => { delete r.diagnostico; }, "NaN": r => { P(r).media[3] = NaN; }, "infinito": r => { r.modelo.parametros[0].valor = Infinity; },
    "valor como texto": r => { P(r).sup80[0] = "1"; }, "no convergió": r => { r.modelo.convergio = false; }, "orden con texto": r => { r.seleccion.modelo.orden = ["<b>1</b>", 0, 0]; },
    "Ljung-Box no calculable con p": r => { r.diagnostico.ljung_box[0] = { estado: "no calculable", motivo: "x", p: 0.5 }; }, "p fuera de [0, 1]": r => { r.diagnostico.ljung_box[0].p = 1.5; },
    "horizonte declarado distinto": r => { r.especificacion.horizonte = 99; }, "no empieza después del último dato": r => { r.muestra.hasta = "2020-01"; } };
  if (E.validarContrato(cp(), "arima").length) return "el resultado publicado no valida: " + E.validarContrato(cp(), "arima").join("; ");
  for (const [n, f] of Object.entries(mut)) { const r = cp(); f(r); if (!E.validarContrato(r, "arima").length) mal.push(n); }
  return !mal.length || "aceptó: " + mal.join(", ");
});
t("107", "importación: JSON truncado, anidado de más o demasiado grande se rechaza antes de validar", () => {
  const txt = fs.readFileSync(path.join(ROOT, "laboratorio_series.js"), "utf8"), uno = JSON.stringify(LABR().series.badlar), err = s => { try { E.revisarJSON(s); return null; } catch (e) { return e.message; } };
  const prof = "[".repeat(20) + "]".repeat(20);
  return !err(uno) && /truncado/.test(err(uno.slice(0, uno.length / 2))) && /profundo/.test(err(prof)) && /tamaño/.test(err("x".repeat(5e6 + 1))) || JSON.stringify([err(uno), err(uno.slice(0, 99)), err(prof)]);
});
t("107", "huella del resultado: coincide con la del motor Python y cambia si se altera un coeficiente o un pronóstico", () => {
  const cr = require("crypto"), h = r => cr.createHash("sha256").update(E.textoCanonico(r, "arima")).digest("hex").slice(0, 32), L = LABR(), mal = [];
  for (const k in L.series) if (h(L.series[k]) !== L.series[k].huella_resultado) mal.push(k);
  const r = JSON.parse(JSON.stringify(L.series.badlar)); r.modelo.parametros[0].valor *= 1 + 1e-12; const r2 = JSON.parse(JSON.stringify(L.series.badlar)); r2.pronostico.media[0] += 1e-9;
  return !mal.length && h(r) !== L.series.badlar.huella_resultado && h(r2) !== L.series.badlar.huella_resultado || JSON.stringify(mal);
});
const COR = () => ctx.ECO_COINT || (vm.runInContext(fs.readFileSync(path.join(ROOT, "cointegracion_resultados.js"), "utf8"), ctx), ctx.ECO_COINT);
const hC = (r, tipo) => require("crypto").createHash("sha256").update(E.textoCanonico(r, tipo)).digest("hex").slice(0, 32);
const rechaza = (r, tipo) => E.validarContrato(r, tipo).length > 0 || hC(r, tipo) !== r.huella_resultado;
t("113", "huella integral: cambiar un error estándar, un RMSE, un valor p, un registro o el código con la huella original se rechaza", () => {
  const b = LABR().series.badlar, cp = () => JSON.parse(JSON.stringify(b)), mal = [];
  const mut = { "error estándar 12.345": r => { r.modelo.parametros[0].ee = 12.345; }, "RMSE a cero": r => { r.evaluacion.expansiva.horizontes[0].comparaciones.ingenuo.rmse_modelo = 0; },
    "valor p": r => { r.modelo.parametros[0].p = 0.5; }, "registro": r => { r.evaluacion.movil.registros[4][5] += 1; }, "código": r => { r.codigo += "\nimport os"; }, "versión": r => { r.versiones.statsmodels = "0.13"; },
    "comparación borrada": r => { delete r.evaluacion.expansiva.horizontes[0].comparaciones.ingenuo; }, "candidato": r => { r.seleccion.top[0].aic -= 1; } };
  for (const [n, f] of Object.entries(mut)) { const r = cp(); f(r); if (!rechaza(r, "arima")) mal.push(n); }
  return !mal.length && !rechaza(cp(), "arima") || "aceptó: " + mal.join(", ");
});
t("113", "los metadatos operativos declarados y el orden de las claves no cambian la huella; un resultado v1 se rechaza visiblemente", () => {
  const b = LABR().series.badlar, r = Object.assign(JSON.parse(JSON.stringify(b)), { calculado: "2030-01-01", segundos: 9, estado_publicacion: "último válido" });
  const inv = {}; Object.keys(b).reverse().forEach(k => { inv[k] = b[k]; });
  const v1 = JSON.parse(JSON.stringify(b)); delete v1.contrato; const e = E.validarContrato(v1, "arima");
  return hC(r, "arima") === b.huella_resultado && hC(inv, "arima") === b.huella_resultado && e.length === 1 && /contrato anterior/.test(e[0]) && /volver a calcularlo/.test(e[0]) || JSON.stringify(e);
});
t("114", "esquema completo: borrar cada campo obligatorio de primer y segundo nivel se rechaza con su ruta", () => {
  const b = LABR().series.badlar, D = ctx.ECO_ESQUEMAS.defs, nodo = n => n.t === "ref" ? nodo(D[n.r]) : n, A = D.arima, mal = []; let n = 0;
  for (const k of Object.keys(A.c)) {
    if ((A.opc || []).includes(k) || k === "contrato" || !(k in b)) continue;
    const r = JSON.parse(JSON.stringify(b)); delete r[k]; n++; if (!E.validarContrato(r, "arima").includes(k + ": falta el campo obligatorio")) mal.push(k);
    const sub = nodo(A.c[k]);
    if (sub.t === "obj") for (const k2 of Object.keys(sub.c)) { if ((sub.opc || []).includes(k2) || !(k2 in b[k])) continue; const r2 = JSON.parse(JSON.stringify(b)); delete r2[k][k2]; n++; if (!E.validarContrato(r2, "arima").includes(k + "." + k2 + ": falta el campo obligatorio")) mal.push(k + "." + k2); }
  }
  return !mal.length && n > 50 || mal.join(", ") || n;
});
t("114", "un RMSE o un n que no salen de los registros, un MAE negativo y un nulo en el pronóstico se rechazan con su ruta", () => {
  const b = LABR().series.badlar, cp = () => JSON.parse(JSON.stringify(b)), e = f => { const r = cp(); f(r); return E.validarContrato(r, "arima").join(" | "); };
  const a = e(r => { r.evaluacion.expansiva.horizontes[1].comparaciones.estacional.rmse_referencia *= 1.01; }), c = e(r => { r.evaluacion.movil.horizontes[0].comparaciones.ingenuo.n = 2; }),
    d = e(r => { r.evaluacion.movil.horizontes[0].comparaciones.ingenuo.mae_modelo = -1; }), f = e(r => { r.pronostico.sup80[2] = null; });
  return /expansiva\.horizontes\[1\]\.comparaciones\.estacional\.rmse_referencia: no coincide/.test(a) && /movil\.horizontes\[0\]\.comparaciones\.ingenuo\.n: declara 2/.test(c) && /mae_modelo: menor que el mínimo 0/.test(d) && /pronostico\.sup80\[2\]: falta el valor/.test(f) || [a, c, d, f].join(" ## ");
});
t("115", "VECM: los cuatro resultados publicados cumplen su contrato y su huella coincide con la de Python", () => { const M = COR().modelos, mal = Object.keys(M).filter(k => E.validarContrato(M[k], "vecm").length || hC(M[k], "vecm") !== M[k].huella_resultado); return !mal.length || mal.join(", "); });
t("115", "VECM: límites invertidos, una variable menos, α de otra dimensión, rango K, fechas duplicadas y un exploratorio con pronóstico se rechazan", () => {
  const M = COR().modelos, v = Object.values(M).find(m => m.modelo), x = Object.values(M).find(m => !m.modelo), cp = o => JSON.parse(JSON.stringify(o)), s0 = v.variables[0].serie, mal = [];
  const mut = { "límites invertidos": r => { const z = r.pronostico.series[s0]; [z.inf95[0], z.sup95[0]] = [z.sup95[0], z.inf95[0]]; }, "variable menos": r => { delete r.pronostico.series[s0]; },
    "α": r => { r.modelo.alpha.pop(); }, "rango K": r => { r.rango.elegido = r.variables.length; }, "fechas duplicadas": r => { r.pronostico.periodos[1] = r.pronostico.periodos[0]; }, "NaN": r => { r.modelo.beta[0][0] = NaN; } };
  for (const [n, f] of Object.entries(mut)) { const r = cp(v); f(r); if (!E.validarContrato(r, "vecm").length) mal.push(n); }
  const xe = cp(x); xe.pronostico = cp(v.pronostico); if (!E.validarContrato(xe, "vecm").some(e => /no puede traer estimaciones/.test(e))) mal.push("exploratorio con pronóstico");
  return !mal.length && !E.validarContrato(x, "vecm").length || "aceptó: " + mal.join(", ");
});
t("103", "depu: unidad canónica única ($ millones) y depósitos en dólares observados como suma de sus componentes", () => {
  const S = E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT).S, C = ctx.ECO_CAT.series;
  return C.depu.unidad === "$ millones" && S.depu.u === "$ millones" && /millones de pesos/.test(ctx.ECO_DATA.depu.nombre || ctx.ECO_DATA.depu.n || "") && S.depuusd && S.depuusd.u === "US$ millones" && ["depucc", "depuca", "depupf", "depuot"].every(k => C[k] && C[k].unidad === "US$ millones") || JSON.stringify([C.depu.unidad, S.depu.u, S.depuusd && S.depuusd.u]);
});
t("103", "depu: cálculo manual en tres fechas (suma de los componentes publicados por la fuente) y magnitudes", () => {
  const SR2 = E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT), S = SR2.S, at = (k, f) => S[k].v[SR2.idx.indexOf(E.mi(f))];
  const esperado = { "2017-01": 22764.612903225807, "2026-09": 41548.833333333336 }, mal = [];
  for (const [f, v] of Object.entries(esperado)) if (Math.abs(at("depuusd", f) - v) > 1e-6 * v) mal.push(f + ": " + at("depuusd", f));
  const f3 = "2021-06", suma = ["depucc", "depuca", "depupf", "depuot"].reduce((a, k) => a + at(k, f3), 0); if (Math.abs(at("depuusd", f3) - suma) > 1e-9) mal.push(f3);
  S.depuusd.v.forEach((v, i) => { if (v != null && (v < 5000 || v > 200000)) mal.push("magnitud " + E.lab(SR2.idx[i]) + " " + v); });
  return !mal.length || mal.slice(0, 5).join("; ");
});
t("103", "depu: el tipo de cambio implícito (pesos / dólares) coincide con el mayorista promedio dentro de 2% en todos los meses", () => {
  const SR2 = E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT), S = SR2.S, mal = []; let n = 0;
  S.depu.v.forEach((p, i) => { const u = S.depuusd.v[i], tc = S.tc.v[i]; if (p != null && u != null && tc) { n++; if (Math.abs(p / u / tc - 1) > 0.02) mal.push(E.lab(SR2.idx[i])); } });
  return n > 100 && !mal.length || JSON.stringify({ n, mal: mal.slice(0, 5) });
});
t("111", "ninguna serie tiene un error de unidad crítico: el motor y el catálogo coinciden en moneda y escala", () => {
  const S = E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT).S, C = ctx.ECO_CAT.series, mal = [];
  const mon = u => /US\$|dólar|USD/i.test(u) ? "USD" : /\$|peso/i.test(u) ? "ARS" : null, esc = u => /miles de millones/i.test(u) ? 9 : /millones/i.test(u) ? 6 : /miles/i.test(u) ? 3 : 0;
  for (const k in C) { const s = S[k]; if (!s) continue; const a = C[k].unidad || "", b = s.u || ""; if (mon(a) && mon(b) && (mon(a) !== mon(b) || esc(a) !== esc(b))) mal.push(k + " (" + a + " / " + b + ")"); }
  return !mal.length || mal.join("; ");
});

/* ---------- Sintaxis de todos los archivos ---------- */
for (const f of ["nucleo_series.js", "core.js", "core2.js", "core3.js", "core4.js", "core5.js", "core6.js", "app.js", "app2.js", "app3.js", "app5.js", "simulacion.js", "datos.js", "analisis.js", "panorama.js", "empleo.js", "mercados.js", "empresas_modulo.js", "mis_trabajos.js", "app8.js", "app12.js", "app14.js", "informes.js", "registro.js", "asistente.js", "empresas.js", "servicio.js", "contrato.js", "esquemas.js", "laboratorio_series.js", "cointegracion_resultados.js", "datos_meta.js", "catalogo.js", "manifiesto_datos.js", "data.js", "mercado.js", "valuacion.js", "consulta.js"]) t("30", "sintaxis de " + f, () => { new vm.Script(fs.readFileSync(path.join(ROOT, f), "utf8")); return true; });

t("111", "el nombre de cada serie no contradice su unidad en moneda o escala, y la unidad coincide con la que informa la fuente", () => {
  const C = ctx.ECO_CAT.series, cat = JSON.parse(fs.readFileSync(path.join(ROOT, "catalogo_series.json"), "utf8")).series, mal = [];
  const mon = u => /US\$|dólar|USD/i.test(u) && !/por (US\$|dólar)/i.test(u) ? "USD" : /\$|pesos/i.test(u) && !/por (US\$|dólar|mes|unidad)/i.test(u) ? "ARS" : null, esc = u => /miles de millones/i.test(u) ? 9 : /millones/i.test(u) ? 6 : /\bmiles\b/i.test(u) ? 3 : 0;
  for (const k in cat) {
    const c = cat[k], u = c.unidad || "", par = (c.nombre.match(/\(([^)]*(pesos|dólares|US\$|\$)[^)]*)\)/i) || [])[1];
    if (par && mon(par) && mon(u) && esc(par) !== esc(u) && /miles|millones/.test(par)) mal.push(k + ": nombre «" + par + "», unidad «" + u + "»");
    if (c.unidad_fuente && !c.auditoria_semantica && mon(c.unidad_fuente) && mon(u) && (mon(c.unidad_fuente) !== mon(u) || esc(c.unidad_fuente) !== esc(u))) mal.push(k + ": fuente «" + c.unidad_fuente + "», catálogo «" + u + "»");
  }
  return !mal.length || mal.join("; ");
});

/* ---------- 112 · Informes (asíncronas: se corren al final) ---------- */
const asinc = [];
const ta = (id, name, fn) => asinc.push([id, name, fn]);
const CTXI = () => ({ SR: E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT), META: ctx.ECO_META, CAT: ctx.ECO_CAT, MANIF: ctx.ECO_MANIF, LAB: LABR(), COINT: COR(), PIB_EST: E.PIB_EST, DATA: ctx.ECO_DATA, ahora: "2026-12-14T15:00:00" });
ta("112", "coyuntura: cada cifra de la tabla es la de la serie en su último período, con su período anterior y su año anterior", async () => {
  const c = CTXI(), m = await E.armarInforme(E.ESPEC_COYUNTURA, c), mal = [];
  for (const s of m.secciones) for (const r of s.filas) {
    if (r.falta || r.analisis.transformacion !== "niv") continue;
    const S = c.SR.S[r.clave], i = c.SR.idx.indexOf(E.mi(r.periodo));
    if (S.v[i] !== r.valor) mal.push(r.clave + " valor");
    let j = S.v.length - 1; while (j >= 0 && (S.v[j] == null || (S.f === "T" && c.SR.idx[j] % 12 % 3 !== 2))) j--;
    if (j !== i) mal.push(r.clave + " no es el último dato");
    if (r.anterior !== S.v[i - (S.f === "T" ? 3 : 1)] && r.anterior != null) mal.push(r.clave + " anterior");
    if (r.hace_un_anio !== S.v[i - 12] && r.hace_un_anio != null) mal.push(r.clave + " año anterior");
  }
  return !mal.length || mal.join(", ");
});
ta("112", "coyuntura: serie trimestral con su trimestre, dato estimado rotulado y serie inexistente informada como sin dato", async () => {
  const c = CTXI(), sp = JSON.parse(JSON.stringify(E.ESPEC_COYUNTURA)); sp.secciones[0].indicadores.push({ serie: "no_existe_xyz" });
  const m = await E.armarInforme(sp, c), F = m.secciones.flatMap(s => s.filas), d = F.find(r => r.clave === "desoc"), r = F.find(r => r.clave === "rprimp"), x = F.find(r => r.clave === "no_existe_xyz");
  const kEst = c.SR.idx.indexOf(E.mi(r.periodo));
  return d.f === "T" && E.mi(d.periodo) % 12 % 3 === 2 && /T20/.test(d.etiqueta) && r.estado === (E.PIB_EST[kEst] ? "estimado" : "calculado") && x.falta && /no existe/.test(x.motivo) && m.avisos.some(a => /no_existe_xyz/.test(a)) || JSON.stringify([d, r.estado, x]);
});
ta("112", "personalizado: fórmula, variación interanual, frecuencia trimestral y un modelo exploratorio sin estimaciones inventadas", async () => {
  const c = CTXI(), x = Object.values(COR().modelos).find(z => !z.modelo);
  const sp = { version: E.INFORME_VERSION, tipo: "personalizado", titulo: "Prueba", periodo: { meses: 24 }, frecuencia: "T", incluir_datos_propios: false,
    secciones: [{ id: "s", titulo: "S", indicadores: [{ formula: "ccl / tc * 100 - 100", nombre: "Brecha" }, { serie: "emae", transformacion: "vi" }], graficos: [{ titulo: "G", indicadores: [{ serie: "emae", transformacion: "vi" }] }] }],
    modelos: [{ tipo: "vecm", id: x.id }] };
  const m = await E.armarInforme(sp, c), F = m.secciones[0].filas, q = E.insumoModelo({ serie: "emae", frecuencia: "T" }, c.SR, c.CAT).s, i = c.SR.idx.indexOf(E.mi(F[1].periodo));
  const via = (q.v[i] / q.v[i - 12] - 1) * 100, e = m.econometria[0];
  const mM = await E.armarInforme(Object.assign({}, sp, { frecuencia: null, modelos: [] }), c), fM = mM.secciones[0].filas[0];
  return F[0].falta && /regla/.test(F[0].motivo) && fM.estado === "calculado" && !fM.falta && F[1].f === "T" && Math.abs(F[1].valor - via) < 1e-9 && F[1].unidad === "%" && e.incluido && e.exploratorio && e.relacion === null && !("alpha" in e) || JSON.stringify([F, e]);
});
ta("112", "la especificación se valida: transformación desconocida, serie y fórmula a la vez y versión equivocada se rechazan con su ruta", async () => {
  const b = { version: E.INFORME_VERSION, tipo: "personalizado", titulo: "x", secciones: [{ id: "s", titulo: "S", indicadores: [{ serie: "emae", transformacion: "trimestral" }] }] };
  const e1 = E.validarEspecInforme(b), b2 = JSON.parse(JSON.stringify(b)); b2.secciones[0].indicadores = [{ serie: "emae", formula: "emae*2" }];
  const e2 = E.validarEspecInforme(b2), e3 = E.validarEspecInforme(Object.assign({}, b, { version: "otra" }));
  return e1.some(x => /secciones\[0\]\.indicadores\[0\]\.transformacion/.test(x)) && e2.some(x => /serie o una fórmula/.test(x)) && /version/.test(e3[0]) || JSON.stringify([e1, e2, e3]);
});
ta("112", "datos propios: una serie importada no entra en el informe sin autorización explícita", async () => {
  const c = CTXI(); c.SR.S.csv_mio = { n: "Mis ventas", u: "$", v: c.SR.S.emae.v.slice(), propia: true };
  const sp = { version: E.INFORME_VERSION, tipo: "personalizado", titulo: "x", secciones: [{ id: "s", titulo: "S", indicadores: [{ serie: "csv_mio" }] }] };
  const a = await E.armarInforme(sp, c), b = await E.armarInforme(Object.assign({}, sp, { incluir_datos_propios: true }), c);
  return a.secciones[0].filas[0].falta && /autorización/.test(a.secciones[0].filas[0].motivo) && !b.secciones[0].filas[0].falta || JSON.stringify([a.secciones[0].filas[0], b.secciones[0].filas[0]]);
});
ta("112", "cambio de release: el informe toma la identidad, la fecha de corte y los valores del release vigente", async () => {
  const c = CTXI(), m1 = await E.armarInforme(E.ESPEC_COYUNTURA, c);
  const D2 = JSON.parse(JSON.stringify(ctx.ECO_DATA)); D2.badlar.v[D2.badlar.v.length - 1] += 1;
  const c2 = Object.assign(CTXI(), { SR: E.buildSeries(D2, ctx.ECO_CAT), META: Object.assign({}, ctx.ECO_META, { release: "20991231T000000", generado: "2099-12-31T00:00:00" }), MANIF: { id: "otro" } });
  const m2 = await E.armarInforme(E.ESPEC_COYUNTURA, c2), v = m => m.secciones.flatMap(s => s.filas).find(r => r.clave === "badlar").valor;
  return m2.release === "20991231T000000" && m2.id_datos === "otro" && Math.abs(v(m2) - v(m1) - 1) < 1e-9 && m1.release === ctx.ECO_META.release || JSON.stringify([m1.release, m2.release, v(m1), v(m2)]);
});
ta("112", "PDF y Excel: el mismo modelo produce un PDF válido y un XLSX cuyos valores y fórmulas apuntan a la hoja Datos", async () => {
  const c = CTXI(), m = await E.armarInforme(E.ESPEC_COYUNTURA, c), pdf = E.pdfInforme(m), x = E.xlsxInforme(m);
  const tp = Buffer.from(pdf).toString("latin1"), tx = Buffer.from(x).toString("utf8");
  const ok = tp.startsWith("%PDF-1.4") && /startxref\s+\d+\s+%%EOF\s*$/.test(tp) && tp.includes("Precios) Tj") && x[0] === 0x50 && x[1] === 0x4b && tx.includes("<f>Datos!C") && tx.includes("xl/charts/chart1.xml") && tx.includes("mmm\\-yyyy");
  return ok || "estructura inesperada";
});

/* ---------- Revisión 12: informes (119 a 127) ---------- */
const INF = (secciones, extra) => Object.assign({ version: E.INFORME_VERSION, tipo: "personalizado", titulo: "Prueba", periodo: { meses: 36 }, incluir_datos_propios: false, secciones, modelos: [] }, extra || {});
const filasDe = m => m.secciones.flatMap(s => s.filas);
const SP2022 = () => { const sp = JSON.parse(JSON.stringify(E.ESPEC_COYUNTURA)); sp.periodo = { desde: "2022-01", hasta: "2022-12", meses: null }; return sp; };
ta("119", "informe 2022: el último IPC es dic-2022 (5,12%), ninguna cifra ni fecha de gráfico pasa de dic-2022 y los modelos posteriores quedan afuera con su causa", async () => {
  const m = await E.armarInforme(SP2022(), CTXI()), F = filasDe(m), infm = F.find(r => r.clave === "infm");
  const tarde = F.filter(r => !r.falta && r.periodo > "2022-12").map(r => r.clave), ptsTarde = m.secciones.flatMap(s => s.graficos.flatMap(g => g.series.flatMap(x => (x.puntos || []).filter(p => p[0] > "2022-12" || p[0] < "2022-01"))));
  const cols = m.datos.periodos.filter(p => p > "2022-12");
  return infm.periodo === "2022-12" && E.fmtInforme(infm.valor, "%") === "5,12" && !tarde.length && !ptsTarde.length && !cols.length && m.ventana.retrospectivo && /no es una versión histórica/.test(m.ventana.nota_retrospectiva) &&
    m.econometria.every(e => !e.incluido && /después del final del período del informe \(2022-12\)/.test(e.motivo)) || JSON.stringify([infm.periodo, infm.valor, tarde, ptsTarde.length, cols, m.econometria.map(e => e.motivo)]);
});
ta("119", "ventana: rango vacío y fechas invertidas se rechazan; un trimestre incompleto no se informa; cada serie informa su propio final", async () => {
  const c = CTXI(); let e1 = null, e2 = null;
  try { await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "emae" }] }], { periodo: { desde: "1990-01", hasta: "1990-12" } }), c); } catch (e) { e1 = e.message; }
  try { await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "emae" }] }], { periodo: { desde: "2023-05", hasta: "2022-12" } }), c); } catch (e) { e2 = e.message; }
  const q = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "emae" }, { serie: "desoc" }] }], { periodo: { desde: "2021-01", hasta: "2022-11" }, frecuencia: "T" }), c);
  const d = await E.armarInforme(E.ESPEC_COYUNTURA, c), fines = new Set(filasDe(d).filter(r => !r.falta).map(r => r.periodo));
  const [qe, qd] = q.secciones[0].filas;
  return /período vacío/.test(e1) && /invertidas/.test(e2) && qe.periodo === "2022-09" && qd.periodo === "2022-09" && fines.size >= 3 && [...fines].every(p => p <= d.periodo.hasta) || JSON.stringify([e1, e2, qe.periodo, qd.periodo, [...fines]]);
});
const mutarLab = (fn) => { const L = LABR(), r = JSON.parse(JSON.stringify(L.series.infm)); fn(r); return Object.assign({}, L, { series: Object.assign({}, L.series, { infm: r }) }); };
ta("121", "vigencia: cambiar el último dato de la inflación (2,17 → 12,17) excluye el ARIMA con causa en la vista, el PDF y el Excel; agregar una serie ajena no lo invalida", async () => {
  const c = CTXI(), sp = INF([{ id: "s", titulo: "S", indicadores: [{ serie: "infm" }] }], { modelos: [{ tipo: "arima", id: "infm" }, { tipo: "arima", id: "emae" }] });
  const base = await E.armarInforme(sp, c);
  const S = c.SR.S.infm, k = S.v.length - 1 - [...S.v].reverse().findIndex(v => v != null); S.v[k] += 10;
  const m = await E.armarInforme(sp, c), e = m.econometria[0], pdf = Buffer.from(E.pdfInforme(m)).toString("latin1"), xl = Buffer.from(E.xlsxInforme(m)).toString("utf8");
  const c2 = CTXI(); c2.SR.S.serie_ajena = { n: "Ajena", u: "x", v: c2.SR.S.emae.v.map(v => v == null ? null : v * 2) };
  const m2 = await E.armarInforme(sp, c2);
  return base.econometria[0].incluido && base.econometria[0].vigencia === "vigente" && !e.incluido && e.vigencia === "obsoleto" && /desactualizado/.test(e.motivo) && m.econometria[1].incluido &&
    /desactualizado/.test(pdf) && /No se incluye: desactualizado/.test(xl) && m2.econometria.every(x => x.incluido) || JSON.stringify([base.econometria[0].motivo, e, m2.econometria.map(x => x.motivo)]);
});
ta("121", "vigencia: mutar la fecha de inicio, la dependencia (IPC), la transformación y la frecuencia del resultado excluye el modelo con causa", async () => {
  const sp = INF([{ id: "s", titulo: "S", indicadores: [{ serie: "infm" }] }], { modelos: [{ tipo: "arima", id: "infm" }] }), mot = [];
  const D1 = JSON.parse(JSON.stringify(ctx.ECO_DATA)); const [y, mm] = D1.ipc.start.split("-").map(Number); D1.ipc.start = (mm === 12 ? y + 1 : y) + "-" + String(mm === 12 ? 1 : mm + 1).padStart(2, "0");
  mot.push((await E.armarInforme(sp, Object.assign(CTXI(), { SR: E.buildSeries(D1, ctx.ECO_CAT) }))).econometria[0]);
  const D2 = JSON.parse(JSON.stringify(ctx.ECO_DATA)); D2.ipc.v[D2.ipc.v.length - 1] *= 1.05;
  mot.push((await E.armarInforme(sp, Object.assign(CTXI(), { SR: E.buildSeries(D2, ctx.ECO_CAT) }))).econometria[0]);
  mot.push((await E.armarInforme(sp, Object.assign(CTXI(), { LAB: mutarLab(r => { r.transformacion = r.transformacion === "log" ? "niv" : "log"; r.especificacion.transformacion = r.transformacion; }) }))).econometria[0]);
  mot.push((await E.armarInforme(sp, Object.assign(CTXI(), { LAB: mutarLab(r => { r.frecuencia = r.frecuencia === "T" ? "M" : "T"; }) }))).econometria[0]);
  return mot.every(e => !e.incluido && e.motivo) && /desactualizado/.test(mot[0].motivo) && /desactualizado/.test(mot[1].motivo) && /contrato/.test(mot[2].motivo) && /contrato/.test(mot[3].motivo) || JSON.stringify(mot.map(e => [e.incluido, e.motivo]));
});
ta("121", "vigencia del VECM: un cambio en una de sus series lo excluye; vigente con los datos publicados; un modelo válido fuera del período queda afuera", async () => {
  const k = Object.keys(COR().modelos)[0], M = COR().modelos[k], sp = INF([{ id: "s", titulo: "S", indicadores: [{ serie: M.variables[0].serie }] }], { modelos: [{ tipo: "vecm", id: k }] });
  const a = (await E.armarInforme(sp, CTXI())).econometria[0];
  const c = CTXI(), S = c.SR.S[M.variables[1].serie], j = S.v.length - 1 - [...S.v].reverse().findIndex(v => v != null); S.v[j] *= 1.1;
  const b = (await E.armarInforme(sp, c)).econometria[0];
  const d = (await E.armarInforme(Object.assign({}, sp, { periodo: { desde: "2019-01", hasta: "2020-12" } }), CTXI())).econometria[0];
  return a.incluido && a.vigencia === "vigente" && !b.incluido && /desactualizado/.test(b.motivo) && !d.incluido && /después del final/.test(d.motivo) || JSON.stringify([a.motivo, b.motivo, d.motivo]);
});
ta("122", "escalas: el EMAE informa RMSE en logaritmos (0,01200 contra 0,01159) y en la escala original (1,7825 contra 1,7171), con la escala del DM y la mediana retransformada", async () => {
  const m = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "emae" }] }], { modelos: [{ tipo: "arima", id: "emae" }, { tipo: "arima", id: "infm" }] }), CTXI());
  const e = m.econometria[0], [lg, nv] = e.evaluacion.metricas, i = m.econometria[1], r = LABR().series.emae.evaluacion.expansiva.horizontes[0].comparaciones.ingenuo;
  const pdf = Buffer.from(E.pdfInforme(m)).toString("latin1");
  return lg.escala === "logaritmo" && lg.rmse_modelo === r.rmse_modelo && nv.escala === "original" && nv.rmse_modelo === r.rmse_modelo_nivel && nv.unidad === LABR().series.emae.unidad && e.evaluacion.dm.escala === "logaritmo" && /mediana/.test(e.pronostico_tipo) &&
    (i.transformacion === "log" || (i.evaluacion.metricas.length === 1 && i.evaluacion.metricas[0].escala === "original")) && /Escala logaritmo/.test(pdf) && /Escala original/.test(pdf) && /pseudo fuera de muestra/.test(e.evaluacion.tipo) || JSON.stringify(e.evaluacion);
});
t("UX-30", "AnalysisSpec v2: cada serie con su transformación; cambiar la de una no altera la otra", () => {
  const ks = ["mep", "ipc"].filter(k => SR.S[k]); if (ks.length < 2) return "faltan series";
  const a = E.aplicarEspec({ version: 2, series: [{ k: "mep", tr: "vi" }, { k: "ipc", tr: "niv" }], frecuencia: "M" }, SR), b = E.aplicarEspec({ version: 2, series: [{ k: "mep", tr: "log" }, { k: "ipc", tr: "niv" }], frecuencia: "M" }, SR);
  const ipcNiv = SR.S.ipc.v; return JSON.stringify(a.V[1]) === JSON.stringify(b.V[1]) && a.V[1].every((v, i) => v === null || v === ipcNiv[i]) && JSON.stringify(a.V[0]) !== JSON.stringify(b.V[0]) && a.trs.join() === "vi,niv" && a.tr === "mixta"; });
t("UX-30", "AnalysisSpec v1 se migra a v2 sin cambiar valores", () => { const v1 = { series: ["tc", "ccl"], transformacion: "vp", frecuencia: "M" }, n = E.normalizarEspec(v1), a = E.aplicarEspec(v1, SR), b = E.aplicarEspec(n, SR);
  return n.version === 2 && n.series.every(z => z.tr === "vp") && JSON.stringify(a.V) === JSON.stringify(b.V); });
t("UX-30", "PIB trimestral con IPC mensual: todo pasa a trimestral, sin meses intermedios inventados", () => { const k = ["pibr", "pib", "pibn"].find(x => SR.S[x] && SR.S[x].f === "T"); if (!k) return "sin PIB trimestral";
  const z = E.aplicarEspec({ version: 2, series: [{ k, tr: "vi" }, { k: "ipc", tr: "vi" }] }, SR); return z.fq === "T" && z.I.every(i => (SR.idx[i] % 3) === 2) && z.comun.length > 8; });
t("UX-30", "sin muestra común se informa la causa", () => { const z = E.aplicarEspec({ version: 2, series: [{ k: "tc", tr: "niv" }], frecuencia: "M", desde: 999999 }, SR); return z.sinComun && /ventana/.test(z.sinComun); });
ta("123", "AnalysisSpec: nivel, vp, vi, log, dif y base 100 dan en el informe los mismos valores, fechas, NA, unidades y base que el comparador (aplicarEspec)", async () => {
  const c = CTXI(), mal = [], desde = E.mi("2023-01"), hasta = c.SR.idx[c.SR.idx.length - 1];
  for (const tr of ["niv", "vp", "vi", "log", "dif", "b100"]) {
    const m = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "emae", transformacion: tr }, { serie: "infa", transformacion: tr }] }], { periodo: { desde: "2023-01" } }), c);
    for (const k of ["emae", "infa"]) {
      const z = E.aplicarEspec({ series: [k], transformacion: tr, frecuencia: "M", desde, hasta }, c.SR, c.CAT), col = m.datos.columnas.find(x => x.clave === k);
      m.datos.periodos.forEach((p, j) => { const i = c.SR.idx.indexOf(E.mi(p)); if (E.mi(p) < desde) return; const a = z.V[0][i], b = col.valores[j]; if (!((a == null && b == null) || Math.abs(a - b) < 1e-12)) mal.push(tr + " " + k + " " + p + " " + a + " " + b); });
      const r = filasDe(m).find(x => x.clave === k);
      if (tr === "b100" && r.analisis.base !== E.lab(z.base).replace(/^/, "") && r.analisis.base !== (Math.floor(z.base / 12) + "-" + String(z.base % 12 + 1).padStart(2, "0"))) mal.push("base " + k);
      if ((tr === "vp" || tr === "vi") && r.unidad !== "%") mal.push("unidad " + tr + " " + k);
      if (tr === "dif" && k === "infa" && r.unidad !== "pp") mal.push("unidad dif infa");
    }
  }
  return !mal.length || mal.slice(0, 5).join("; ");
});
ta("123", "AnalysisSpec: mezcla mensual y trimestral, fórmula propia, rechazo explícito de lo incompatible y conversión de una especificación v1 sin cambiar el significado", async () => {
  const c = CTXI(), m = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "emae" }, { serie: "desoc" }, { formula: "ccl / tc", nombre: "Relación CCL/oficial" }, { serie: "desoc", frecuencia: "M" }] }]), c);
  const [a, b, f, x] = m.secciones[0].filas;
  const v1 = { version: "ecoarg-informe-v1", tipo: "personalizado", titulo: "v1", secciones: [{ id: "s", titulo: "S", indicadores: [{ serie: "infa", medida: "via" }, { serie: "emae", medida: "vm" }] }] };
  const mg = E.migrarInforme(v1, c.SR), t = mg.sp.secciones[0].indicadores.map(i => i.transformacion);
  return a.f === "M" && b.f === "T" && f.estado === "calculado" && !f.falta && x.falta && /no se desagrega/.test(x.motivo) && t[0] === "difa" && t[1] === "vp" && mg.avisos.length === 2 && E.validarEspecInforme(mg.sp).length === 0 || JSON.stringify([a.f, b.f, f, x, t, mg.avisos]);
});
ta("124", "gráficos: reservas e inflación van en paneles separados; dos tasas comparten panel; dos ejes solo con dos unidades; base 100 común; la trimestral no inventa meses", async () => {
  const c = CTXI(), G = (inds, ejes) => ({ id: "s", titulo: "S", indicadores: [], graficos: [Object.assign({ titulo: "G", indicadores: inds.map(k => ({ serie: k })) }, ejes ? { ejes } : {})] });
  const g = async (inds, ejes) => (await E.armarInforme(INF([G(inds, ejes)]), c)).secciones[0].graficos[0];
  const a = await g(["res", "infm"]), b = await g(["badlar", "pf30"]), d = await g(["res", "infm"], "dos_ejes"), d3 = await g(["res", "infm", "tc"], "dos_ejes"), e = await g(["emae", "ipi"], "base100"), q = await g(["desoc"]);
  const mesesQ = q.series[0].puntos.map(p => E.mi(p[0]) % 12 % 3);
  return a.paneles.length === 2 && a.paneles[0].unidad !== a.paneles[1].unidad && b.paneles.length === 1 && d.ejes === "dos_ejes" && d.paneles[0].unidad2 && d3.ejes === "paneles" && /unidades distintas/.test(d3.aviso) &&
    e.ejes === "base100" && e.base && e.paneles.length === 1 && e.series.every(s => Math.abs(s.puntos.find(p => p[0] === e.base)[1] - 100) < 1e-9) && mesesQ.every(m => m === 2) || JSON.stringify([a.paneles.map(p => p.unidad), b.paneles.length, d.ejes, d3.ejes, e.base, e.paneles.length]);
});
ta("125", "linaje: el saldo cita exportaciones e importaciones; el resultado fiscal sobre el PIB cita la fuente fiscal, el PIB y, si es estimado, el IPC y el EMAE", async () => {
  const m = await E.armarInforme(E.ESPEC_COYUNTURA, CTXI()), F = filasDe(m), s = F.find(r => r.clave === "saldo"), r = F.find(r => r.clave === "rprimp");
  const fs = x => x.linaje.fuentes.map(h => h.clave);
  return ["expo", "impo"].every(k => fs(s).includes(k)) && /74\.3_IIT|ica_cuadros/.test(s.fuente) /* v33: el intercambio comercial se lee del INDEC */ && ["rprim", "pibn", "ipc", "emae"].every(k => fs(r).includes(k)) && r.linaje.nodos.some(n => n.clave === "pib" && /estimado/.test(n.nota || "")) && m.fuentes.some(h => h.clave === "impo") || JSON.stringify([fs(s), fs(r)]);
});
ta("125", "linaje: fórmula encadenada, ciclo, fuente inexistente, dato estimado propagado y dependencia privada excluida por defecto", async () => {
  const c = CTXI(); c.SR.S.csv_mio = { n: "Mis ventas", u: "$", v: c.SR.S.emae.v.slice(), propia: true };
  c.SR.S.fx_a = { n: "A", u: "x", fx: true, expr: "fx_b * 2", v: c.SR.S.emae.v.slice() }; c.SR.S.fx_b = { n: "B", u: "x", fx: true, expr: "fx_a + 1", v: c.SR.S.emae.v.slice() };
  const m = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ formula: "saldo / expo * 100", nombre: "Saldo sobre exportaciones" }, { formula: "fx_a + 0" }, { formula: "csv_mio / emae" }, { formula: "rprimp * 2", nombre: "Doble" }] }]), c);
  const [enc, ci, pr, est] = m.secciones[0].filas, kEst = c.SR.idx.indexOf(E.mi(est.periodo));
  const conPriv = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ formula: "csv_mio / emae" }] }], { incluir_datos_propios: true }), c);
  const L = E.linajeIndicador({ formula: "nada_xyz * 2" }, c);
  return ["expo", "impo"].every(k => enc.linaje.fuentes.some(h => h.clave === k)) && ci.falta && /circular/.test(ci.motivo) && pr.falta && /datos propios/.test(pr.motivo) && !conPriv.secciones[0].filas[0].falta &&
    est.estado === (E.PIB_EST[kEst] ? "estimado" : "calculado") && L.sin_fuente.includes("nada_xyz") || JSON.stringify([enc.linaje && enc.linaje.fuentes.map(h => h.clave), ci.motivo, pr.motivo, est.estado, L.sin_fuente]);
});
ta("127", "resumen ejecutivo: cada cifra y cada fecha de los hechos está en sus filas de respaldo; tensiones con movimientos opuestos; alertas de faltantes y estimados", async () => {
  const c = CTXI(), sp = JSON.parse(JSON.stringify(E.ESPEC_COYUNTURA)); sp.secciones[0].indicadores.push({ serie: "no_existe_xyz" });
  const m = await E.armarInforme(sp, c), F = filasDe(m), porCol = new Map(F.filter(r => r.columna).map(r => [r.columna, r])), mal = [];
  const lab = (p, f) => { const t = E.mi(p); return f === "T" ? (Math.floor((t % 12) / 3) + 1) + "° trimestre de " + Math.floor(t / 12) : ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][t % 12] + " de " + Math.floor(t / 12); };
  for (const b of m.resumen) for (const h of b.hechos.concat(b.tension ? [b.tension] : [])) {
    const rs = h.respaldo.map(x => porCol.get(x.indicador)).filter(Boolean); if (!rs.length) { mal.push("sin respaldo: " + h.texto); continue; }
    const cand = new Set();
    for (const r of rs) for (const v of [r.valor, r.anterior, r.hace_un_anio]) if (v != null) { for (const d of [0, 1, 2, 3]) cand.add(E.fmtInforme(v, r.unidad)), cand.add(Math.abs(v).toFixed(d).replace(".", ",")); }
    for (const r of rs) for (const w of [r.anterior, r.hace_un_anio]) if (w != null) cand.add(E.fmtInforme(Math.abs(r.valor - w), r.unidad));
    for (const r of rs) if (r.anterior != null) for (const d of [0, 1, 2]) { cand.add(Math.abs(r.valor - r.anterior).toFixed(d).replace(".", ",")); if (r.anterior) cand.add(Math.abs((r.valor / r.anterior - 1) * 100).toFixed(d).replace(".", ",")); }
    for (const r of rs) if (r.hace_un_anio) for (const d of [1, 2]) { cand.add(Math.abs((r.valor / r.hace_un_anio - 1) * 100).toFixed(d).replace(".", ",")); cand.add(Math.abs(r.valor - r.hace_un_anio).toFixed(d).replace(".", ",")); }
    const nums = (h.texto.replace(/\([^)]*=100\)|\(dic[^)]*\)|20\d\d=100|ene-17=100|ene 2017=100|dic-2015=100|\d+T20\d\d|ene-\d\d|[a-z]{3} 20\d\d|\b(?=[A-Z0-9_]*[A-Z])[A-Z0-9_.]{3,}\b/g, "").match(/\d[\d.]*(,\d+)?/g) || []).filter(x => !/^20\d\d$/.test(x) && !/^\d{1,2}$/.test(x) && !/^1\d{3}$/.test(x));
    for (const n of nums) if (!cand.has(n) && !cand.has(n.replace(/\./g, ""))) mal.push(n + " en «" + h.texto.slice(0, 70) + "»");
    const fechas = (h.texto.match(/(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) de 20\d\d|\d° trimestre de 20\d\d/g) || []);
    for (const f of fechas) if (!rs.some(r => [r.periodo, r.periodo_anterior].filter(Boolean).some(p => lab(p, r.f) === f))) mal.push("fecha " + f);
  }
  const tens = m.resumen.filter(b => b.tension).map(b => b.tension.respaldo.map(x => porCol.get(x.indicador)));
  const tOk = tens.every(([a, b]) => (a.valor - a.anterior) * (b.valor - b.anterior) < 0);
  const al = m.resumen.flatMap(b => b.alertas);
  return !mal.length && tOk && al.some(a => a.tipo === "sin dato" && /no_existe_xyz/.test(a.texto)) && al.some(a => /dato estimado/.test(a.tipo)) === F.some(r => !r.falta && (r.calidad || []).includes("estimado")) || JSON.stringify([mal.slice(0, 6), tOk, al.map(a => a.tipo)]);
});

/* ---------- Revisión 13: calidad por ventana (128) y lectura económica del resumen (132) ---------- */
ta("128", "PIB oficial y escenario sin publicación: cálculo y calidad coherentes en vista, PDF y Excel", async () => {
  const c=CTXI(), m=await E.armarInforme(E.ESPEC_COYUNTURA,c), r=filasDe(m).find(x=>x.clave==="pibra");
  const t=E.mi(r.periodo), d0=ctx.ECO_DATA.pibr, q=(t-2-E.mi(d0.start))/3;
  const oficial=Number.isInteger(q)&&q>=4&&q<d0.v.length&&d0.v[q]!=null&&d0.v[q-4]!=null;
  if(oficial && !(near(r.valor,100*(d0.v[q]/d0.v[q-4]-1),1e-8)&&r.estado==="calculado"&&!(r.calidad||[]).includes("estimado")))return JSON.stringify(["oficial",r.periodo,r.valor,r.estado]);
  const D=JSON.parse(JSON.stringify(ctx.ECO_DATA));
  for(const k of ["pibn","pibr"]){const s=D[k],fin=E.mi("2026-04"),n=(fin-E.mi(s.start))/3+1;s.v=s.v.slice(0,n);}
  try {
    const SRx=E.buildSeries(D,ctx.ECO_CAT), cx=Object.assign({},c,{SR:SRx,DATA:D,PIB_EST:E.PIB_EST});
    const mx=await E.armarInforme(E.ESPEC_COYUNTURA,cx),F=filasDe(mx),z=F.find(x=>x.clave==="pibra"),e=F.find(x=>x.clave==="emae");
    const t=E.mi(z.periodo),d=D.emae,i0=E.mi(d.start),meses=comparablesPIB("emae",t);
    const sum=(lag)=>meses.reduce((s,k)=>s+d.v[k-i0-lag],0), esperado=(sum(0)/sum(12)-1)*100;
    const pdf=Buffer.from(E.pdfInforme(mx)).toString("latin1"),xl=Buffer.from(E.xlsxInforme(mx)).toString("utf8"),cifra=E.fmtInforme(z.valor,"%");
    return meses.length>0&&near(z.valor,esperado,1e-8)&&z.estado==="estimado"&&z.origen==="calculado"&&z.calidad.includes("estimado")&&e.estado==="observado"&&pdf.includes("("+cifra+") Tj")&&pdf.includes("(estimado) Tj")&&/PIB real, variación interanual del trimestre[\s\S]{0,1600}estimado/.test(xl)||JSON.stringify([z.periodo,z.valor,esperado,z.estado,e.estado]);
  } finally { E.buildSeries(ctx.ECO_DATA,ctx.ECO_CAT); }
});
ta("128", "la calidad se propaga por la ventana: estimado solo en el denominador (t−4), imputación en t−12 y combinación de condiciones", async () => {
  const c = CTXI(), k = c.SR.idx.indexOf(E.mi("2025-09")), est = c.SR.idx.map((_, i) => i === k - 12 || i === k - 13 || i === k - 14);
  const c1 = Object.assign(CTXI(), { PIB_EST: est });
  const q1 = E.calidadInforme({ serie: "pibra" }, E.mi("2025-09"), c1), q0 = E.calidadInforme({ serie: "pibra" }, E.mi("2025-06"), c1);
  const im = E.calidadInforme({ serie: "usinf" }, E.mi("2026-10"), c), im2 = E.calidadInforme({ serie: "usinf" }, E.mi("2025-11"), c);
  const META = JSON.parse(JSON.stringify(c.META)); META.series.ipc = Object.assign({}, META.series.ipc, { parcial: { periodo: "2025-09" } });
  const c2 = Object.assign(CTXI(), { PIB_EST: est, META });
  const m = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "rprimp" }] }], { periodo: { desde: "2024-01", hasta: "2025-09" } }), c2), r = m.secciones[0].filas[0];
  return q1.join() === "estimado" && q0.length === 0 && im.join() === "imputado" && im2.length === 0 && r.estado === "estimado y parcial" && r.calidad.join() === "estimado,parcial" || JSON.stringify([q1, q0, im, im2, r.estado]);
});
const tensionesValidas = m => m.resumen.flatMap(b => b.tensiones || []).every(t => {
  const F = new Map(filasDe(m).filter(r => r.columna).map(r => [r.columna, r])), [a, b] = t.respaldo.map(x => F.get(x.indicador));
  return E.PARES_RESUMEN.some(([x, y]) => [x, y].includes(a.analisis.serie) && [x, y].includes(b.analisis.serie)) && Math.abs(E.mi(a.periodo) - E.mi(b.periodo)) <= 3 && (a.valor - a.anterior) * (b.valor - b.anterior) < 0;
});
ta("132", "2022: el SIPA sube mientras su crecimiento se desacelera y no se marca como contradicción; las tensiones solo aparecen entre pares declarados", async () => {
  const m = await E.armarInforme(SP2022(), CTXI()), T = m.resumen.flatMap(b => b.tensiones || []).map(t => t.texto).join(" ");
  const m2 = await E.armarInforme(E.ESPEC_COYUNTURA, CTXI());
  return !/SIPA\)? sube[^.]*mientras[^.]*Trabajadores registrados, variación/.test(T) && tensionesValidas(m) && tensionesValidas(m2) || T;
});
ta("132", "desinflación con precios al alza: la interanual baja como desaceleración y la mensual frente a la interanual no es una contradicción", async () => {
  const m = await E.armarInforme(INF([{ id: "p", titulo: "Precios", indicadores: [{ serie: "ipc" }, { serie: "infa" }, { serie: "infm" }] }], { periodo: { desde: "2024-01", hasta: "2024-12" } }), CTXI());
  const F = filasDe(m), infa = F.find(r => r.clave === "infa"), b = m.resumen[0], h = b.hechos.find(x => x.respaldo[0].indicador === infa.columna);
  const des = infa.valor > 0 && infa.valor < infa.anterior;
  return des && !(b.tensiones || []).length && (!h || /desaceleración/.test(h.texto)) || JSON.stringify([infa.valor, infa.anterior, b.tensiones, h]);
});
ta("132", "un par declarado con movimientos opuestos fuertes sí se marca, con sus períodos y sin causa; con cortes alejados no", async () => {
  const c = CTXI(), S = c.SR.S, k = S.infnuc.v.length - 1 - [...S.infnuc.v].reverse().findIndex(v => v != null);
  S.infnuc = Object.assign({}, S.infnuc, { v: S.infnuc.v.slice() }); S.infm = Object.assign({}, S.infm, { v: S.infm.v.slice() });
  S.infnuc.v[k] = S.infnuc.v[k - 1] - 3; S.infm.v[k] = S.infm.v[k - 1] + 3;
  const sp = INF([{ id: "p", titulo: "Precios", indicadores: [{ serie: "infm" }, { serie: "infnuc" }] }], {periodo:{desde:"2017-01",hasta:`${Math.floor(c.SR.idx[k]/12)}-${String(c.SR.idx[k]%12+1).padStart(2,"0")}`}});
  const m = await E.armarInforme(sp, c), t = m.resumen[0].tension;
  const c2 = CTXI(), S2 = c2.SR.S; S2.infnuc = Object.assign({}, S2.infnuc, { v: S2.infnuc.v.map((v, i) => i > k - 6 ? null : v) }); S2.infm = Object.assign({}, S2.infm, { v: S2.infm.v.slice() }); S2.infm.v[k] = S2.infm.v[k - 1] + 3;
  const m2 = await E.armarInforme(sp, c2);
  return t && /Señales contrapuestas entre la inflación general y la núcleo/.test(t.texto) && /no permiten atribuir una causa/.test(t.texto) && t.respaldo.length === 2 && tensionesValidas(m) && !m2.resumen[0].tension || JSON.stringify([t, m2.resumen[0].tension]);
});

/* ---------- Revisión 13, punto 131: registro de resultados y proyectos ---------- */
const conRegistro = (c, regs) => Object.assign(c, { REGISTROS: new Map(regs.map(r => [r.id, r])) });
ta("131", "ARIMA propio: se guarda, el proyecto se exporta, se reabre en un registro nuevo y el informe PDF/XLSX lleva el mismo resultado y huella", async () => {
  const L = LABR(), r = JSON.parse(JSON.stringify(L.series.emae)), R1 = E.registroMemoria();
  const rec = await R1.guardar("arima", r, { origen: "motor local", etiqueta: "EMAE propio" }), p = await R1.crearProyecto("Mi proyecto");
  await R1.agregarAProyecto(p.id, { registro: rec.id });
  const paq = JSON.parse(JSON.stringify(await R1.exportarProyecto(p.id)));
  const R2 = E.registroMemoria(), imp = await R2.importarProyecto(paq), rec2 = await R2.obtener(rec.id);
  const sp = INF([{ id: "s", titulo: "S", indicadores: [{ serie: "emae" }] }], { modelos: [{ tipo: "registro", id: rec.id }] });
  const m = await E.armarInforme(sp, conRegistro(CTXI(), await R2.listar())), e = m.econometria[0];
  const pdf = Buffer.from(E.pdfInforme(m)).toString("latin1"), xl = Buffer.from(E.xlsxInforme(m)).toString("utf8");
  return imp.importados.length === 1 && rec2.huella_registro === rec.huella_registro && e.incluido && e.origen === "registro" && e.huella_resultado === r.huella_resultado && pdf.includes(r.huella_resultado) && xl.includes(r.huella_resultado) && /no autenticado/.test(e.autenticacion) || JSON.stringify([imp, e]);
});
ta("131", "VECM en el registro: un insumo modificado advierte la obsolescencia sin borrar el registro; un registro alterado no se usa", async () => {
  const M = COR().modelos.ccl_mep, R = E.registroMemoria(), rec = await R.guardar("vecm", JSON.parse(JSON.stringify(M)), { origen: "motor local" });
  const c = CTXI(), S = c.SR.S.mep, j = S.v.length - 1 - [...S.v].reverse().findIndex(v => v != null); S.v = S.v.slice(); S.v[j] *= 1.1;
  const sp = INF([{ id: "s", titulo: "S", indicadores: [{ serie: "ccl" }] }], { modelos: [{ tipo: "registro", id: rec.id }] });
  const a = (await E.armarInforme(sp, conRegistro(CTXI(), [rec]))).econometria[0], b = (await E.armarInforme(sp, conRegistro(c, [rec]))).econometria[0];
  const v = await R.verificar(await R.obtener(rec.id), c.SR, c.CAT, { COINT: COR() });
  const alt = JSON.parse(JSON.stringify(rec)); alt.contenido.resultado.rango.elegido = 0;
  const d = (await E.armarInforme(sp, conRegistro(CTXI(), [alt]))).econometria[0];
  return a.incluido && !b.incluido && /desactualizado/.test(b.motivo) && v.integro && v.vigencia.estado === "obsoleto" && (await R.obtener(rec.id)) && !d.incluido && /modificado/.test(d.motivo) || JSON.stringify([a.motivo, b.motivo, v, d.motivo]);
});
ta("131", "MCO con HAC (traspaso desde 2017): el registro reproduce el módulo de la plataforma, cumple su contrato y entra al informe; dos análisis con la misma etiqueta no chocan", async () => {
  const c = CTXI(), r = await E.estimarMco({ version: "mco-spec-v1", y: "infm", x: ["dep"], rezagos: 3, rezago_y: true, desde: "2017-02" }, c.SR, c.CAT), pt = E.passThrough(c.SR, E.mi("2017-02"));
  const R = E.registroMemoria(), a = await R.guardar("mco", r, { etiqueta: "Traspaso" }), b = await R.guardar("mco", r, { etiqueta: "Traspaso" });
  const m = await E.armarInforme(INF([{ id: "s", titulo: "S", indicadores: [{ serie: "infm" }] }], { modelos: [{ tipo: "registro", id: a.id }] }), conRegistro(CTXI(), await R.listar()));
  const e = m.econometria[0], ed = await R.editar(a.id, { etiqueta: "Traspaso 2017-2026", notas: "nota" }), v = await R.verificar(ed, c.SR, c.CAT);
  return Math.abs(r.traspaso.acumulado_3 - pt.c3) < 1e-12 && r.coeficientes.every((x, i) => Math.abs(x.b - pt.b[i]) < 1e-12) && !(await E.verificarContrato(r, "mco", true)).length && e.incluido && e.coeficientes.length === 6 &&
    a.id !== b.id && (await R.listar()).length === 2 && v.integro && v.vigencia.estado === "vigente" && ed.huella_registro === a.huella_registro || JSON.stringify([r.traspaso, e.motivo, v]);
});
ta("131", "proyecto con datos propios: el análisis que depende de un CSV importado solo se exporta con consentimiento; un paquete alterado se rechaza", async () => {
  const c = CTXI(); c.SR.S.csv_ventas = { n: "Ventas", u: "$", f: "M", v: c.SR.S.emae.v.slice(), propia: true };
  const R = E.registroMemoria(), r0 = JSON.parse(JSON.stringify(LABR().series.emae)), rec = await R.guardar("arima", r0, {}), p = await R.crearProyecto("P");
  const r1 = JSON.parse(JSON.stringify(r0)); r1.serie = "csv_ventas"; r1.id = "csv_ventas"; r1.especificacion.serie = "csv_ventas"; r1.huella_resultado = await E.huellaContrato(r1, "arima");
  const priv = await R.guardar("arima", r1, {});
  await R.agregarAProyecto(p.id, { registro: rec.id }); await R.agregarAProyecto(p.id, { registro: priv.id });
  const sin = await R.exportarProyecto(p.id, { SR: c.SR }), con = await R.exportarProyecto(p.id, { SR: c.SR, incluirPrivados: true });
  const paq = JSON.parse(JSON.stringify(sin)); paq.registros[0].contenido.resultado.modelo.aic += 1;
  const imp = await E.registroMemoria().importarProyecto(paq);
  return sin.registros.length === 1 && sin.omitidos_por_datos_propios[0] === priv.id && !sin.privados_incluidos && con.registros.length === 2 && con.privados_incluidos && imp.rechazados.length === 1 && imp.importados.length === 0 || JSON.stringify([sin.omitidos_por_datos_propios, con.registros.length, imp]);
});

/* ---------- N37 · Etapa 7: modelos sin contraste propio y calibración con datos ---------- */
const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
t("N37", "mercado sectorial: precios, cantidad, recaudación y pérdida de eficiencia coinciden con las fórmulas lineales; el precio máximo genera la escasez exacta", () => {
  const p = { a: 100, b: 1.5, c: 10, d: 0.8, t: 6, pmax: null }, r = E.mercado(p), P0 = (p.a - p.c) / (p.b + p.d), Q0 = p.a - p.b * P0, Pc = (p.a - p.c + p.d * p.t) / (p.b + p.d), Q = p.a - p.b * Pc;
  if (![cerca(r.P0, P0), cerca(r.Q0, Q0), cerca(r.Pc, Pc), cerca(r.Pv, Pc - p.t), cerca(r.Q, Q), cerca(r.rec, p.t * Q), cerca(r.PIM, p.t * (Q0 - Q) / 2, 1e-7)].every(Boolean)) return JSON.stringify(r);
  const m = E.mercado({ ...p, t: 0, pmax: 20 }), esc = (p.a - p.b * 20) - (p.c + p.d * 20);
  return cerca(m.esc, esc) && cerca(m.Q, p.c + p.d * 20) || JSON.stringify(m);
});
t("N37", "macro de 3 ecuaciones: desde el período 1 vale la regla monetaria y = −αβ(π − π*) y la curva de Phillips π = π₋₁ + α y; la inflación converge a la meta", () => {
  for (const shock of ["inf", "dem", "meta"]) { const p = { al: 0.8, be: 1.5, a: 1, piT: 4, shock, size: 3 }, r = E.cs3(p, 40), P = r.path;
    for (let k = 1; k < P.length; k++) { const z = P[k]; if (!cerca(z.y, -p.al * p.be * (z.pi - r.piStar), 1e-9) || !cerca(z.pi, z.piPrev + p.al * z.y, 1e-9)) return shock + " período " + k; }
    if (Math.abs(P[P.length - 1].pi - r.piStar) > 1e-3) return shock + " no converge"; }
  return true;
});
t("N37", "Mundell-Fleming: las soluciones cumplen las tres ecuaciones; con movilidad perfecta la política fiscal no mueve el producto con cambio flexible y la monetaria no lo mueve con cambio fijo", () => {
  const B = { A: 60, G: 20, b: 2, n: 10, k: 0.5, h: 2, x: 10, m: 0.2, is: 5, e: 1, M: 30 };
  for (const regimen of ["flex", "fijo"]) for (const kap of [1, 50]) { const p = { ...B, kap, regimen }, r = E.mfSolve(p);
    const IS = r.Y - (p.A + p.G - p.b * r.i + p.n * r.e), LM = p.k * r.Y - p.h * r.i - r.M, BP = p.x * r.e - p.m * r.Y + p.kap * (r.i - p.is);
    if (![IS, LM, BP].every(v => Math.abs(v) < 1e-8)) return regimen + " " + kap + " residuos " + [IS, LM, BP].map(v => v.toExponential(1)); }
  const big = 1e7, f0 = E.mfSolve({ ...B, kap: big, regimen: "flex" }), f1 = E.mfSolve({ ...B, kap: big, regimen: "flex", G: B.G + 5 });
  const x0 = E.mfSolve({ ...B, kap: big, regimen: "fijo" }), x1 = E.mfSolve({ ...B, kap: big, regimen: "fijo", M: B.M + 5 });
  return Math.abs(f1.Y - f0.Y) < 1e-4 && Math.abs(x1.Y - x0.Y) < 1e-9 || [f1.Y - f0.Y, x1.Y - x0.Y].join(" ");
});
t("N37", "frontera eficiente: el portafolio tangente maximiza el ratio de Sharpe y el de mínima varianza minimiza la varianza frente a 3000 carteras al azar; con rf ≥ retorno de mínima varianza no hay tangente", () => {
  const mu = [8, 12, 15], sd = [10, 18, 25], cor = [[1, 0.3, 0.1], [0.3, 1, 0.4], [0.1, 0.4, 1]], rf = 3, F = E.frontier(mu, sd, cor, rf), R = E.rng(37);
  const S = sd.map((a, i) => sd.map((b, j) => a * b * cor[i][j])), st = w => Math.sqrt(w.reduce((s, wi, i) => s + w.reduce((u, wj, j) => u + wi * wj * S[i][j], 0), 0)), mm = w => w.reduce((s, v, i) => s + v * mu[i], 0);
  if (!F.tan.existe) return "debería existir";
  for (let k = 0; k < 3000; k++) { const a = [R.u() * 4 - 1.5, R.u() * 4 - 1.5], w = [a[0], a[1], 1 - a[0] - a[1]];
    if ((mm(w) - rf) / st(w) > F.tan.sharpe + 1e-9) return "Sharpe mayor en " + w; if (st(w) < F.mv.s - 1e-9) return "varianza menor en " + w; }
  const G = E.frontier(mu, sd, cor, F.mv.m + 0.5);
  return !G.tan.existe && G.tan.w === null && cerca(G.mv.m, F.mv.m) || "con rf alto informa tangente";
});
t("N37", "Diamond-Dybvig: pago a quien espera = (1 − f r₁/L) R/(1 − f), el umbral de corrida cruza el pago prometido y se atiende L/r₁ de los depósitos", () => {
  const o = { pi: 0.25, R: 1.5, L: 1, r1: 1.1 }, r = E.diamondDybvig(o), c2 = f => (1 - f * o.r1 / o.L) * o.R / (1 - f);
  if (!cerca(r.good, c2(o.pi))) return "pago " + r.good;
  // v42 (auditoría M05): el umbral es el cruce analítico c2(f*) = r1, no el punto de grilla siguiente
  const th = r.th; if (th == null) return "sin umbral";
  return cerca(c2(th), o.r1, 1e-12) && c2(th - 1e-6) > o.r1 && c2(th + 1e-6) < o.r1 && r.curve.every(z => z.f < 1) && cerca(r.served, Math.min(1, o.L / o.r1)) || "umbral o servicio " + th;
});
t("N37", "estrés bancario: pérdida, capital sobre activos ponderados, apalancamiento y liquidez con las fórmulas del balance estilizado", () => {
  const o = { A: 1000, liq: 20, rwaD: 70, cap: 90, dep: 800, npl: 8, lgd: 45, run: 30 }, r = E.bankStress(o), pres = o.A * (1 - o.liq / 100), loss = pres * o.npl / 100 * o.lgd / 100, rwa = pres * o.rwaD / 100;
  return [cerca(r.loss, loss), cerca(r.cet1, (o.cap - loss) / rwa * 100), cerca(r.lev, (o.cap - loss) / o.A * 100), cerca(r.gap, Math.max(0, o.dep * o.run / 100 - o.A * o.liq / 100)), cerca(r.lcr, o.A * o.liq / (o.dep * o.run) * 100)].every(Boolean) || JSON.stringify(r);
});
t("N37", "cuenta corriente: cierra la restricción b' = (1 + r) b + y − c; un shock transitorio se suaviza con la cuenta corriente y uno permanente baja el consumo de una vez; el frenazo respeta el límite de deuda", () => {
  const base = { r: 4, b0: 0, ybar: 100, shock: -10, t0: 2, H: 20, stop: false, limit: 5 };
  for (const rho of [0.5, 1]) { const P = E.currentAccount({ ...base, rho }); let b = base.b0;
    for (const z of P) { const bn = (1 + base.r / 100) * b + z.y - z.c; if (!cerca(z.b, bn, 1e-9)) return "restricción en t=" + z.t; b = z.b; }
    const dc = P[2].c / P[1].c - 1; if (rho === 1 && Math.abs(dc + 0.10) > 1e-6) return "permanente: cae " + dc; if (rho === 0.5 && !(Math.abs(dc) < 0.05 && P[2].ca < 0)) return "transitorio: " + dc; }
  const Q = E.currentAccount({ ...base, rho: 0.5, stop: true });
  return Q.every(z => z.t < base.t0 || z.b >= -base.limit - 1e-9) && Q.some(z => z.bind) || "frenazo";
});
t("N37", "calibración del señoreaje: κ y α coinciden con una regresión independiente de ln(base/PIB) contra la inflación continua, y el señoreaje es la suba de la base en 12 meses sobre el PIB", () => {
  const c = E.calib.cagan(SR); if (c.err) return c.err; const S = SR.S, x = [], y = [];
  SR.idx.forEach((tt, i) => { const b = S.base.v[i], p = S.pibn.v[i], f = S.infa.v[i]; if (b > 0 && p > 0 && f != null) { x.push(Math.log(1 + f / 100)); y.push(Math.log(b / p)); } });
  const n = x.length, mx = x.reduce((a, v) => a + v, 0) / n, my = y.reduce((a, v) => a + v, 0) / n, bb = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
  let k = S.base.v.length - 1; while (S.base.v[k] == null) k--; let q = S.pibn.v.length - 1; while (S.pibn.v[q] == null) q--;
  const d = (S.base.v[k] - S.base.v[k - 12]) / S.pibn.v[q] * 100;
  return n === c.n && cerca(c.alpha, -bb, 1e-9) && cerca(c.kap, Math.exp(my - bb * mx) * 100, 1e-9) && cerca(c.d, d, 1e-12) && c.alpha > 0 || JSON.stringify(c);
});
t("N37", "calibración del comercio: la elasticidad interanual de las importaciones coincide con MCO y una elasticidad no significativa se informa como 0; X/M usa los últimos 12 meses", () => {
  const c = E.calib.comercio(SR); if (c.err) return c.err; const S = SR.S, Y = [], X = [];
  for (let i = 12; i < SR.idx.length; i++) { const g = k => S[k].v[i] > 0 && S[k].v[i - 12] > 0 ? Math.log(S[k].v[i] / S[k].v[i - 12]) : null, m = g("impo"), q = g("itcrm"), yy = g("emae"); if (m != null && q != null && yy != null) { Y.push(m); X.push([1, q, yy]); } }
  const r = E.ols(Y, X); if (!cerca(c.emLraw, -r.b[1], 1e-9) || !cerca(c.ey, r.b[2], 1e-9)) return "elasticidades " + c.emLraw + " " + c.ey;
  const sig = (b, se) => Math.abs(b / se) >= 1.96;
  if ((sig(c.exLraw, c.exLse) && c.exLraw > 0) !== (c.exL > 0)) return "regla de significatividad";
  let k = S.expo.v.length - 1; while (S.expo.v[k] == null) k--; let sx = 0, sm = 0; for (let j = 0; j < 12; j++) { sx += S.expo.v[k - j]; sm += S.impo.v[k - j]; }
  return cerca(c.xm, sx / sm, 1e-12) || "X/M " + c.xm;
});
t("N37", "calibración del portafolio: rendimiento real del dólar MEP = cierre de cada mes sobre el anterior, descontado el IPC, anualizado ×12; la ventana recorta los últimos meses", () => {
  const C = ctx.ECO_COT, c = E.calib.portafolio(SR, C, ["mep", "panel", "pf"]), c12 = E.calib.portafolio(SR, C, ["mep", "panel", "pf"], 12); if (c.err) return c.err;
  const b = Date.parse(C.base + "T00:00:00Z"), m = {}, d = C.dolar.casas.bolsa.d, v = C.dolar.casas.bolsa.v;
  for (let j = 0; j < d.length; j++) { const f = new Date(b + d[j] * 864e5); if (v[j] > 0) m[f.getUTCFullYear() * 12 + f.getUTCMonth()] = v[j]; }
  const inf = {}; SR.idx.forEach((tt, i) => { if (SR.S.infm.v[i] != null) inf[tt] = SR.S.infm.v[i] / 100; });
  const desde = E.mi(c.desde.replace(/^(\w+) (\d+)$/, (_, mes, a) => a + "-" + String(["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"].indexOf(mes) + 1).padStart(2, "0")));
  const rr = []; for (let t2 = desde; rr.length < c.n; t2++) rr.push((m[t2] / m[t2 - 1]) / (1 + inf[t2]) - 1);
  return c12.n === 12 && cerca(c.mu[0], rr.reduce((a, x) => a + x, 0) / rr.length * 1200, 1e-9) && c.cor[0][0] > 0.999999 || [c.mu[0], c12.n].join(" ");
});
t("N37", "calibración de la crisis de balanza de pagos: la cobertura es reservas × tipo de cambio / base monetaria del mismo mes", () => {
  const c = E.calib.krugman(SR); if (c.err) return c.err; return cerca(c.cobertura, c.reservas * c.tc / c.base * 100, 1e-12) && c.cobertura > 0 || JSON.stringify(c);
});

/* ---------- N38 · Etapa 8: valuación de empresas con la metodología del modelo Amadeus ---------- */
{
const V = E.valuacion, AM = V.ejemplo();
// v41 (auditoría H01): flujo de fondos descontados estándar, decisión de David del 28/12/2026
const igual = (a, b, tol) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= (tol || 1e-6) * Math.max(1, Math.abs(b[i])));
// empresa de flujo constante 100: sin impuestos, intereses, amortizaciones, inversiones ni capital de trabajo
const plano = (N, w, g) => ({ version: V.VERSION, nombre: "Plana", unidad: "pesos", anio_base: 2025, acciones: 1, deuda_neta: 0,
  base: { ventas: 300, costos: 200, amort: 0, intereses: 0, impuesto: 0, capex: 0, ct: 0, ct_anterior: 0 },
  supuestos: { g_ventas: g, g_costos: g, g_amort: 0, g_intereses: 0, g_capex: 0, g_lp: g, wacc: w, t_base: 0, t1: 0, t: 0, ct_pct: 0, anios: N, fecha_balance: "2025-12-31", fecha_valuacion: "2025-12-31" } });
t("N38", "auditoría H01 · perpetuidad plana de 100 al 10%: el valor es 1.000 para cualquier horizonte (de 1 a 10 años); el flujo del año base no se suma", () => {
  const v = Array.from({ length: 10 }, (_, k) => V.calcular(plano(k + 1, 10, 0)).valor);
  return v.every(x => cerca(x, 1000, 1e-9)) || JSON.stringify(v);
});
t("N38", "auditoría H01 · perpetuidad creciente: con flujo 100 creciendo 3% y WACC 10% el valor es 100 · 1,03 / 0,07 para cualquier horizonte (Gordon)", () => {
  const v = [1, 3, 7].map(N => V.calcular(plano(N, 10, 3)).valor);
  return v.every(x => cerca(x, 103 / 0.07, 1e-9)) || JSON.stringify(v);
});
t("N38", "Amadeus a mano: flujos 2019 a 2021 al 15% más el valor terminal (flujo 2022 / (15% − 3%)) descontado 3 años; el año 2022 crece al 3% en cada línea", () => {
  const r = V.calcular(AM), f = r.filas.flujo; let v = 0; for (let k = 1; k <= 3; k++) v += f[k] / Math.pow(1.15, k);
  const vt = f[4] / 0.12, ok22 = ["ventas", "costos", "amort", "intereses"].every(k => cerca(r.filas[k][4], r.filas[k][3] * 1.03, 1e-12));
  return cerca(r.valor_terminal, vt, 1e-12) && cerca(r.valor, v + vt / Math.pow(1.15, 3), 1e-9) && ok22 && cerca(r.filas.dct[4], 0.066 * (r.filas.ventas[4] - r.filas.ventas[3]), 1e-9)
    && cerca(r.valor, 11822.758, 1e-6) && cerca(r.por_accion, 26.2786, 1e-4) && cerca(r.peso_terminal, vt / Math.pow(1.15, 3) / r.valor, 1e-12) || JSON.stringify([r.valor, r.por_accion]);
});
t("N38", "v52 (auditoría H04) · el plazo se mide en días sobre 365: cero con la misma fecha, positivo y creciente al día siguiente (31/01 → 01/02 ya no da negativo)", () => {
  const a = V.anios("2021-01-31", "2021-02-01"), m = V.anios("2018-12-31", "2019-06-30"), seq = ["2021-01-31", "2021-02-01", "2021-02-28", "2021-03-01", "2021-03-31", "2024-02-29", "2024-03-01"].map(d => V.anios("2021-01-31", d));
  const x = plano(3, 10, 0); x.supuestos.convencion_fechas = "acumulada"; x.supuestos.fecha_valuacion = "2026-01-01"; const r1 = V.calcular(x);
  return V.anios("2021-01-31", "2021-01-31") === 0 && cerca(a, 1 / 365, 1e-12) && cerca(m, 181 / 365, 1e-12) && seq.every((v, k) => k === 0 || v > seq[k - 1]) && cerca(r1.valor, 1000 * Math.pow(1.1, 1 / 365), 1e-9) && r1.valor > 1000
    || JSON.stringify([a, m, seq, r1.valor]);
});
t("N38", "v52 (auditoría H05) · ex flujo: la perpetuidad plana de 100 al 10% vale 1.000 justo después de cada pago anual; con «acumulada», 1.100 y 1.210", () => {
  const ex = [1, 2].map(k => { const x = plano(3, 10, 0); x.supuestos.fecha_valuacion = (2025 + k) + "-12-31"; return V.calcular(x); });
  const ac = [1, 2].map(k => { const x = plano(3, 10, 0); x.supuestos.fecha_valuacion = (2025 + k) + "-12-31"; x.supuestos.convencion_fechas = "acumulada"; return V.calcular(x).valor; });
  const lejos = plano(3, 10, 0); lejos.supuestos.fecha_valuacion = "2030-12-31"; const rl = V.calcular(lejos);
  const medio = plano(3, 10, 0); medio.supuestos.fecha_valuacion = "2026-07-02"; const rm = V.calcular(medio);
  return ex.every(r => cerca(r.valor, 1000, 1e-9) && r.convencion === "ex_flujo") && cerca(ac[0], 1100, 1e-9) && cerca(ac[1], 1210, 1e-9) && cerca(rl.valor, 1000 * Math.pow(1.1, rl.anios_capitalizacion - 5), 1e-9)
    && cerca(rm.valor, 1100 / Math.pow(1.1, 1 - rm.anios_capitalizacion), 1e-9) && ex[0].notas.some(n => /ex flujo/.test(n)) || JSON.stringify([ex.map(r => r.valor), ac, rl.valor, rm.valor]);
});
t("N38", "v52 (auditoría H05) · quebrantos: con EBIT negativo no hay crédito fiscal inmediato; la pérdida se compensa con las ganancias siguientes", () => {
  const x = plano(4, 10, 0); x.supuestos.t1 = 30; x.supuestos.t = 30; x.supuestos.g_ventas = 0; x.base.costos = 200;
  // ventas 300 y costos que dan EBIT −50 en el año 1 y +100 después: se simula con costos crecientes y luego ventas
  x.base.ventas = 150; x.supuestos.g_ventas = 100; x.supuestos.g_costos = 0;   // ventas 300, 600, 1200…; costos 200 → EBIT 100, 400, 1000…
  const y = plano(3, 10, 0); y.base.ventas = 150; y.supuestos.t1 = 30; y.supuestos.t = 30; y.supuestos.g_ventas = 0;   // EBIT −50 todos los años
  const z = plano(3, 10, 0); z.base.ventas = 150; z.supuestos.g_ventas = 120; z.supuestos.t1 = 30; z.supuestos.t = 30;   // ventas 330, 726…: EBIT 130 desde el año 1
  const z2 = plano(3, 10, 0); z2.base.ventas = 150; z2.supuestos.g_ventas = 20; z2.supuestos.t1 = 30; z2.supuestos.t = 30;   // EBIT −20, 16, 59,2…
  const ry = V.calcular(y), r2 = V.calcular(z2), F = r2.filas;
  const imp2 = 0.3 * Math.max(0, F.ebt[2] - 20), imp3 = 0.3 * Math.max(0, F.ebt[3] - Math.max(0, 20 - F.ebt[2]));
  return ry.filas.impuesto.slice(1, 4).every(v => v === 0) && ry.filas.escudo.slice(1).every(v => Math.abs(v) < 1e-12) && cerca(ry.filas.flujo[1], -50, 1e-12)
    && F.impuesto[1] === 0 && cerca(F.impuesto[2], imp2, 1e-9) && cerca(F.impuesto[3], imp3, 1e-9) && r2.notas.some(n => /quebranto/.test(n)) || JSON.stringify([ry.filas.impuesto, F.ebt, F.impuesto]);
});

t("N38", "v53 · los quebrantos vencen a los cinco años, primero el más antiguo (contraste con una cuenta independiente)", () => {
  const x = plano(10, 10, 1); x.base.ventas = 190; x.supuestos.g_costos = 0; x.supuestos.g_lp = 1; x.supuestos.t1 = 30; x.supuestos.t = 30;
  const r = V.calcular(x), E_ = r.filas.ebt;
  // cuenta independiente: lista de pérdidas por año, cada una usable del año siguiente al quinto
  const perd = []; const imp = [];
  for (let t = 1; t <= 10; t++) { let base = E_[t];
    if (base > 0) { for (const p of perd) { if (t - p.t > 5 || p.v <= 0) continue; const u = Math.min(p.v, base); p.v -= u; base -= u; } imp[t] = 0.3 * base; }
    else { imp[t] = 0; perd.push({ t, v: -E_[t] }); } }
  const ok = imp.slice(1).every((v, i) => Math.abs(v - r.filas.impuesto[i + 1]) < 1e-9);
  return ok && E_[1] < 0 && E_[10] > 0 && r.notas.some(n => /venció/.test(n)) || JSON.stringify([E_.map(v => +v.toFixed(2)), r.filas.impuesto.map(v => +v.toFixed(3)), imp]);
});
// v52 (auditoría H02): títulos y descripciones de origen que nombran componentes distintos de la oferta y demanda global
{ const M = require(path.join(ROOT, "acceso_masivo.js")), R = x => M.revisarConcepto(M.tituloLegible(x));
  t("H02", "v53 · los tres ID cotejados con los datos publican el rótulo corregido y conservan los textos de origen; los consistentes no cambian", () => {
    const a = R({ id: "1.2_DGCP_D_1993_T_30", titulo: "demanda_global_consumo_publico", descripcion: "Inversion bruta interna fija, en millones de pesos de 1993 y Anual." });
    const b = R({ id: "1.2_DGE_D_1993_T_26", titulo: "demanda_global_exportacion", descripcion: "Oferta global total a precios de comprador, en millones de pesos de 1993 y Anual." });
    const c = R({ id: "1.2_DGI_D_1993_T_19", titulo: "demanda_global_ibif", descripcion: "Consumo privado, en millones de pesos de 1993 y Anual." });
    const nuevo = R({ id: "9.9_DGCP_X", titulo: "demanda_global_consumo_publico", descripcion: "Exportaciones, en millones de pesos." });
    const ok1 = R({ id: "3.2_DGI_D_2004_T_19", titulo: "demanda_global_ibif", descripcion: "Inversion bruta interna fija, en millones de pesos de 2004 y Anual." });
    const ok2 = R({ id: "x", titulo: "demanda_global_ibif_equipo_durable_produccion_importado", descripcion: "Inversion bruta interna fija de equipo durable de produccion importado" });
    return a.titulo === "Consumo público, en millones de pesos de 1993" && b.titulo === "Exportaciones, en millones de pesos de 1993" && /^Inversión bruta interna fija/.test(c.titulo)
      && [a, b, c].every(z => z.correccion && !z.revision && z.correccion.descripcion_fuente && z.correccion.titulo_fuente) && nuevo.revision && /^En revisión/.test(nuevo.titulo)
      && [ok1, ok2].every(z => !z.revision && !z.correccion) || JSON.stringify([a.titulo, b.titulo, c.titulo, nuevo.titulo]);
  });

}
t("N38", "fechas: sin fecha de valuación se usa hoy, sin fecha de balance el 31/12 del año base; la valuación anterior al balance se rechaza y a más de un año se advierte", () => {
  const x = JSON.parse(JSON.stringify(AM)); x.supuestos.fecha_valuacion = null; delete x.supuestos.fecha_balance;
  const r = V.calcular(x, { hoy: "2019-03-31" }), y = JSON.parse(JSON.stringify(AM)); y.supuestos.fecha_valuacion = "2018-06-30";
  const z = JSON.parse(JSON.stringify(AM)); z.supuestos.fecha_valuacion = "2020-06-30"; const rz = V.calcular(z);
  const w = JSON.parse(JSON.stringify(AM)); w.supuestos.fecha_balance = "2018-02-30";
  return cerca(r.anios_capitalizacion, 90 / 365, 1e-12) && r.notas.some(n => /31 de diciembre de 2018/.test(n)) && V.calcular(y).err.some(e => /anterior al cierre/.test(e))
    && rz.notas.some(n => /más de un año/.test(n)) && V.calcular(w).err.some(e => /fecha inválida/.test(e)) || JSON.stringify([r.anios_capitalizacion, r.notas]);
});
t("N38", "escudo fiscal con la tasa de Ganancias de cada año (35% en el base y el primero, 30% después) y capital de trabajo por su variación", () => {
  const r = V.calcular(AM), V0 = r.filas.ventas;
  const dct = [0, 0.066 * (V0[1] - V0[0]), 0.066 * (V0[2] - V0[1]), 0.066 * (V0[3] - V0[2]), 0.066 * (V0[4] - V0[3])];
  return igual(r.filas.dct, dct, 1e-9) && cerca(r.filas.escudo[1], 59.62 * 0.35, 1e-9) && cerca(r.filas.escudo[2], 65.582 * 0.30, 1e-9) && cerca(r.filas.escudo[0], 54.2 * 0.35, 1e-9) || JSON.stringify(r.filas.dct);
});
t("N38", "la deuda financiera neta se resta para el valor por acción y las amortizaciones tienen su propia tasa (cambiar el WACC no las mueve en los años proyectados)", () => {
  const x = JSON.parse(JSON.stringify(AM)); x.deuda_neta = 1000; const r = V.calcular(x), r0 = V.calcular(AM);
  const y = JSON.parse(JSON.stringify(AM)); y.supuestos.wacc = 12; const r2 = V.calcular(y);
  return cerca(r.por_accion, (r0.valor - 1000) / 449.9, 1e-12) && igual(r2.filas.amort.slice(0, 4), r0.filas.amort.slice(0, 4), 1e-12) && r2.valor > r0.valor || "falla";
});
t("N38", "validaciones: la tasa de largo plazo tiene que ser menor que el WACC y faltan datos obligatorios", () => {
  const x = JSON.parse(JSON.stringify(AM)); x.supuestos.g_lp = 15; const y = JSON.parse(JSON.stringify(AM)); delete y.base.ventas; y.acciones = 0;
  return V.calcular(x).err.some(e => /menor que el WACC/.test(e)) && V.validar(y).length === 2 || JSON.stringify(V.validar(y));
});
t("N38", "sensibilidad: el valor por acción cae al subir el WACC y sube con la tasa de largo plazo; la celda central coincide con el caso base", () => {
  const S = V.sensibilidad(AM, [13, 15, 17], [2, 3, 4]); const c = V.calcular(AM).por_accion;
  return cerca(S[1][1], c, 1e-12) && S[0][1] > S[1][1] && S[1][1] > S[2][1] && S[1][0] < S[1][1] && S[1][1] < S[1][2] || JSON.stringify(S);
});
t("N38", "ayuda del WACC: Ke = rf + β·prima + riesgo país, Kd después de impuestos, ponderado por deuda y patrimonio; en pesos suma la devaluación esperada", () => {
  const w = V.wacc({ rf: 4, beta: 1.2, prima: 5, riesgo_pais: 8, kd: 10, t: 35, deuda: 40, patrimonio: 60, moneda: "ARS", devaluacion: 20 });
  const ke = 4 + 6 + 8, usd = 0.6 * ke + 0.4 * 6.5;
  return cerca(w.ke, ke, 1e-12) && cerca(w.wacc_usd, usd, 1e-12) && cerca(w.wacc, ((1 + usd / 100) * 1.2 - 1) * 100, 1e-10) && !!V.wacc({ rf: 4, beta: 1, prima: 5, riesgo_pais: 8, kd: 10, t: 35, deuda: 0, patrimonio: 0 }).err || JSON.stringify(w);
});
{
  const MK = ctx.ECO_MERC, rb = ctx.ECO_META.rem_base, sp = { mes: MK.spotFecha.slice(0, 7), fecha: MK.spotFecha, v: MK.spot };
  const REM = { enc: rb.encuesta, encTexto: "x", m: rb.m, e12: rb.e12, e24: 17.6, tc: Object.entries(MK.remTC).map(([mes, v]) => ({ mes, v })), spot: sp };
  const FUT = { fecha: MK.fechaFut, spot: sp, fut: MK.fut.map(f => ({ mes: f[1].slice(0, 7), v: f[2] })) };
  const mesK = (m, k) => { const t = E.mi(m) + k; return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); };
  const ini = mesK(rb.encuesta, 1), meses = Array.from({ length: 24 }, (_, i) => mesK(ini, i));
  t("N38", "trayectoria del REM: inflación de la encuesta en los 12 meses, la del segundo año como tasa mensual equivalente y dólar igual a los nodos del REM; después del último nodo acompaña a la inflación", () => {
    const r = E.trayectoriaEsperada("rem", meses, { rem: REM }), I = E.inflacionRem(REM); if (r.error) return r.error;
    const okInf = meses.slice(0, 12).every((m, i) => cerca(r.inf[i], I.mes(m), 1e-12)) && meses.slice(12).every((m, i) => cerca(r.inf[12 + i], (Math.pow(1.176, 1 / 12) - 1) * 100, 1e-12));
    const nodos = Object.entries(MK.remTC).filter(([m]) => meses.includes(m)), okTc = nodos.every(([m, v]) => cerca(r.tc[meses.indexOf(m)], v, 1e-9));
    const last = nodos[nodos.length - 1][0], k = meses.indexOf(last) + 1, okExt = k < 24 ? cerca(r.tc[k], r.tc[k - 1] * (1 + r.inf[k] / 100), 1e-9) : true;
    return okInf && okTc && okExt && !r.faltan.length || JSON.stringify([okInf, okTc, okExt, r.faltan]);
  });
  t("N38", "trayectoria de futuros: el dólar de cada mes con contrato es su precio de ajuste; la proyección sin inflación para todos los meses pide el supuesto y con él el dólar sigue a la inflación desde el spot", () => {
    const f = E.trayectoriaEsperada("futuros", meses.slice(0, 12), { rem: REM, fut: FUT }); if (f.error) return f.error;
    const okF = MK.fut.filter(x => meses.slice(0, 12).includes(x[1].slice(0, 7))).every(x => cerca(f.tc[meses.indexOf(x[1].slice(0, 7))], x[2], 1e-9));
    const PR = { periodos: meses.slice(0, 6), media: [2, 2, 2, 2, 2, 2] };
    const a = E.trayectoriaEsperada("proyeccion", meses.slice(0, 8), { rem: REM, proy: PR }), b = E.trayectoriaEsperada("proyeccion", meses.slice(0, 8), { rem: REM, proy: PR }, { infDespues: 1 });
    let v = MK.spot; for (let t = E.mi(sp.mes) + 1; t <= E.mi(meses[7]); t++) { const m = Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); v *= 1 + (PR.periodos.includes(m) ? 2 : 1) / 100; }
    return okF && a.faltan.length === 1 && a.faltan[0].variable === "infDespues" && !b.faltan.length && cerca(b.tc[7], v, 1e-9) && b.usaDespues || JSON.stringify([okF, a.faltan, b.tc, v]);
  });
}
t("N38", "plantilla Excel: los datos leídos de la hoja Balance arman una valuación válida y la plantilla trae todos los códigos", () => {
  const filas = [["Código", "Concepto", "Monto"], ["nombre", "", "Prueba SA"], ["unidad", "", "millones de pesos"], ["anio_base", "", 2025], ["ventas", "", "1.000,5"], ["costos", "", 600], ["amort", "", 50], ["intereses", "", 20], ["impuesto", "", 100], ["ct", "", 150], ["ct_anterior", "", 120], ["acciones", "", 10], ["deuda_neta", "", 200]];
  const d = V.desdeFilas(filas, "es-AR"); if (d.errores.length) return d.errores.join("; ");
  const r = V.calcular(d.valuacion); const pl = V.plantilla(); const txt = new TextDecoder().decode(pl);
  return d.valuacion.base.ventas === 1000.5 && cerca(r.filas.dct[0], 30, 1e-12) && cerca(d.valuacion.supuestos.ct_pct, 14.99, 1e-9) && d.valuacion.moneda === "ARS" && V.CAMPOS.every(c => txt.includes(">" + c[0] + "<")) || JSON.stringify(d.valuacion.supuestos);
});
}

/* ---------- N41 · Auditoría integral del 27/12/2026: cada caso que falló queda como prueba de regresión ---------- */
{
const ST = ctx.ECO_ST;
t("N41", "H02 · Engle y Granger usa una sola rutina: el diagnóstico coincide con el motor especializado (réplica de statsmodels.coint) en estadístico, crítico y decisión", () => {
  const a = 2023 * 12, b = 2026 * 12 + 10, inP = v => v.map((z, k) => SR.idx[k] >= a && SR.idx[k] <= b ? z : null);
  const r = E.engleGranger(inP(SR.S.ipc.v), [inP(SR.S.res.v)]), idx = SR.idx.map((t, k) => t >= a && t <= b ? k : -1).filter(k => k >= 0);
  const c = ST.coint(idx.map(k => SR.S.ipc.v[k]), idx.map(k => [SR.S.res.v[k]]), { trend: "c" });
  return r && cerca(r.t, c.stat, 1e-12) && cerca(r.cv5, c.crit["5%"], 1e-12) && r.rej5 === (c.stat < c.crit["5%"]) && r.n === 47 && /finita/.test(r.metodo) || JSON.stringify([r, c.stat]);
});
t("N41", "H02 relacionado · el ADF del diagnóstico usa el crítico de MacKinnon para la muestra (IPI ene-2020 a oct-2026: t = −2,8702 contra −2,8989, no rechaza) y lo identifica", () => {
  const v = SR.S.ipi.v.map((z, k) => SR.idx[k] >= 2020 * 12 && SR.idx[k] <= 2026 * 12 + 9 ? z : null), a = E.adf(v, 2);
  return a && cerca(a.t, -2.8702, 1e-3) && cerca(a.cv[1], -2.8989, 1e-3) && !a.rej5 && a.critico === "muestra finita" || JSON.stringify(a);
});
t("N41", "H03 · las ponderaciones del control sintético resuelven el problema en el simplex: suman 1, no son negativas, cumplen KKT y no las mejora una perturbación factible", () => {
  let sd = 11; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; let ok = true, peor = 0;
  for (let c = 0; c < 25; c++) { const n = 10 + Math.floor(rn() * 15), J = 4 + Math.floor(rn() * 22), A = Array.from({ length: n }, () => Array.from({ length: J }, () => rn() * 10)), b = A.map(r => r.reduce((a, v) => a + v * rn() / J * 2, 0) + rn() * 2 - 1);
    const q = E.simplexLS(A, b), f = w => A.reduce((a, r, i) => a + (r.reduce((s, v, j) => s + v * w[j], 0) - b[i]) ** 2, 0), f0 = f(q.w);
    if (!q.conv || Math.abs(q.w.reduce((a, v) => a + v, 0) - 1) > 1e-12 || Math.min(...q.w) < 0) ok = false;
    for (let k = 0; k < 200; k++) { const i = Math.floor(rn() * J), j = Math.floor(rn() * J), d = Math.min(q.w[i], 0.01 * rn()); if (i === j || d <= 0) continue; const w = q.w.slice(); w[i] -= d; w[j] += d; peor = Math.min(peor, f(w) - f0); } }
  return ok && peor > -1e-9 || "peor mejora " + peor;
});
t("N41", "H04 · el presupuesto rechaza un escenario que lleva el precio de una venta a cero o negativo y el traspaso más la indexación por encima de 1", () => {
  const p = E.presupuestoEjemplo(), v = p.cuentas.find(c => c.tipo === "ingreso"); v.traspaso_fx = 1; v.indexacion = 1; v.elasticidad = 0;
  const e1 = E.validarPresupuesto(p); v.indexacion = 0;
  const s = { version: "ecoarg-escenario-v1", nombre: "estrés", tipo: "escenario", clase: "supuesto de usuario", mecanismo: "prueba", fuente: "auditoría", tc: p.meses.map(() => -60), inflacion: p.meses.map(() => -5), parametros: { traspaso_fx: 1 } };
  const p2 = E.presupuestoEjemplo(), v2 = p2.cuentas.find(c => c.tipo === "ingreso"); v2.traspaso_fx = 0; v2.indexacion = 1; v2.elasticidad = 0;
  const e2 = E.validarEscenario(s, p2);
  // con los componentes sin superponerse (traspaso + indexación ≤ 1) el factor de precio no baja de 1 − t − x ≥ 0: el caso extremo da precio positivo
  const s3 = Object.assign({}, s, { parametros: {} }); v2.traspaso_fx = 0.6; v2.indexacion = 0.4; const e3 = E.validarEscenario(s3, p2);
  return e1.some(x => /traspaso al precio más la parte indexada supera 1/.test(x)) && e2.some(x => /traspaso al precio más la indexación supera 1/.test(x)) && !e3.length || JSON.stringify([e1, e2, e3]);
});
t("N41", "H07 · bono cupón cero a 0,5 años con pago anual y TIR 10%: precio 100/√1,1 = 95,3463 y duración 0,5; con plazos enteros coincide con el descuento directo", () => {
  const b = E.bond({ face: 100, cpn: 0, ytm: 10, years: 0.5, freq: 1 }); let ok = cerca(b.P, 100 / Math.sqrt(1.1), 1e-10) && cerca(b.mac, 0.5, 1e-12) && b.fraccionario;
  for (const [cpn, y, T, f] of [[8, 10, 5, 2], [5, 4, 10, 1], [12, 15, 3, 4]]) { let P = 0; for (let k = 1; k <= T * f; k++) P += (100 * cpn / 100 / f + (k === T * f ? 100 : 0)) / Math.pow(1 + y / 100 / f, k); ok = ok && cerca(E.bond({ face: 100, cpn, ytm: y, years: T, freq: f }).P, P, 1e-10); }
  const b2 = E.bond({ face: 100, cpn: 10, ytm: 10, years: 1.25, freq: 1 }); ok = ok && cerca(b2.P, 10 / Math.pow(1.1, 0.25) + 110 / Math.pow(1.1, 1.25), 1e-10) && b2.pagos === 2;
  return ok || JSON.stringify(b);
});
t("N41", "H11 · la ayuda del WACC rechaza un impuesto de 150% y acepta el control positivo (Ke 13%, WACC en dólares 10,04%, en pesos 32,048% con devaluación 20%)", () => {
  const V = E.valuacion, a = { rf: 4, beta: 1.2, prima: 5, riesgo_pais: 3, kd: 8, deuda: 40, patrimonio: 60, moneda: "ARS", devaluacion: 20 };
  const mal = V.wacc(Object.assign({}, a, { t: 150 })), bien = V.wacc(Object.assign({}, a, { t: 30 }));
  return !!mal.err && cerca(bien.ke, 13, 1e-12) && cerca(bien.wacc_usd, 10.04, 1e-12) && cerca(bien.wacc, 32.048, 1e-10) || JSON.stringify([mal, bien]);
});
}

/* ---------- N42 · Auditoría integral, segunda entrega: cada caso de los modelos que falló queda como prueba ---------- */
{
const OAB = { c0: 10, c: 0.6, T: 20, I0: 30, b: 2, G: 20, M: 42, k: 0.5, h: 2, Yn: 100 };
t("N42", "M07 · mercado con impuesto mayor que a/b + c/d (a = 50, b = d = 3, c = 0, t = 40): Q = 0, recaudación 0 y pérdida igual al excedente inicial 208,33; el interior no cambia", () => {
  const r = E.mercado({ a: 50, b: 3, c: 0, d: 3, t: 40, pmax: null }), i = E.mercado({ a: 50, b: 3, c: 0, d: 3, t: 6, pmax: null });
  const Pc = (50 + 18) / 6, Q = 50 - 3 * Pc;
  return r.sinMercado && r.Q === 0 && r.rec === 0 && cerca(r.PIM, 625 / 3, 1e-9) && cerca(r.tmax, 50 / 3, 1e-12) && cerca(i.Q, Q, 1e-12) && cerca(i.rec, 6 * Q, 1e-12) && cerca(i.PIM, 3 * 6 * 6 / 4, 1e-9) || JSON.stringify(r);
});
t("N42", "M07 · precio máximo vinculante con impuesto: la cantidad es la oferta al precio neto y los excedentes cierran con la pérdida", () => {
  const p = { a: 100, b: 1, c: 0, d: 1, t: 10, pmax: 40 }, r = E.mercado(p), Qs = 40 - 10, W0 = 50 * 100 / 2;
  const EC = Qs * ((100 + (100 - Qs)) / 2 - 40), EP = Qs * (30 - Qs / 2);
  return cerca(r.Q, Qs, 1e-12) && cerca(r.esc, 60 - 30, 1e-12) && cerca(r.EC, EC, 1e-9) && cerca(r.EP, EP, 1e-9) && cerca(r.PIM, W0 - EC - EP - 10 * Qs, 1e-9) || JSON.stringify(r);
});
t("N42", "M08 · Cournot con a = 40 y costo 60: se conserva el costo pedido, Q = 0 y no se informan Lerner ni HHI", () => {
  const r = E.cournot({ a: 40, b: 1, c: 60, n: 1 });
  return r.sinVentas && r.Q === 0 && r.Pc === 60 && r.L == null && r.HHI == null || JSON.stringify(r);
});
t("N42", "M11 · con shock transitorio los cinco shocks salen desde t = 2 y la economía vuelve al punto de partida; el margen permanente deja Y = 100 − 20·ln(1,1) = 98,09", () => {
  let ok = true; const L = [];
  for (const k of ["M", "G", "I", "mu", "Yn"]) { const P = E.oada({ ...OAB, theta: 20, exp: "ada" }, { k, z: 10, temp: true }, 30).path; const dY = P[30].Y / P[0].Y - 1, dP = P[30].P / P[0].P - 1; L.push(k, dY, dP); ok = ok && Math.abs(dY) < 1e-3 && Math.abs(dP) < 1e-3; }
  const m = E.oada({ ...OAB, theta: 20, exp: "ada" }, { k: "mu", z: 10, temp: false }, 30).path;
  return ok && cerca(m[30].Y, 100 - 20 * Math.log(1.1), 1e-3) || JSON.stringify(L);
});
t("N42", "M12 · tres ecuaciones con inflación 31,899%, meta 5%, α = 0,2, a = β = 1: π₁₂ = 21,801%, r₁₂ = 5,231% (no 2%) y la tasa no depende del horizonte", () => {
  const p = { al: 0.2, be: 1, a: 1, piT: 5, shock: "inf", size: 26.899 }, r = E.cs3(p, 12), r2 = E.cs3(p, 40);
  return cerca(r.path[12].pi, 21.801, 1e-4) && cerca(r.path[12].r, 5.231, 1e-3) && cerca(r.path[1].y, -5.173, 1e-3) && r.path.length === 13 && r.path.every((z, t) => cerca(z.r, r2.path[t].r, 1e-12)) || JSON.stringify(r.path[12]);
});
t("N42", "M18 · el tipo sombra con piso es (D + Rmín)/β + αμ/β²: con reservas 60%, piso 20%, μ = 5% y α = 2 el ataque es en t = 6, sin salto, y en t = 12 el tipo es 1,30", () => {
  const r = E.krugman({ S: 1, beta: 1, alpha: 2, mu: 0.05, R0: 0.6, Rmin: 0.2 }), k12 = r.path.find(z => Math.abs(z.t - 12) < 1e-6), kT = r.path.filter(z => z.t >= r.T)[0];
  const r2 = E.krugman({ S: 1, beta: 1, alpha: 2, mu: 0.05, R0: 0.05, Rmin: 0 });
  return cerca(r.T, 6, 1e-12) && cerca(k12.S, 1.3, 1e-9) && Math.abs(kT.S - 1) < 0.01 && cerca(r2.attack, 0.05, 1e-12) && r2.T === 0 || JSON.stringify([r.T, k12, kT, r2.attack]);
});
t("N42", "M19 · cuenta corriente con cola analítica: sin shock ni activos el consumo es 100 y los activos 0; al impacto c = Y + rB + rΔY/(1 + r − ρ); límite al stock frente a límite a la deuda nueva", () => {
  const a = E.currentAccount({ r: 1, b0: 0, ybar: 100, shock: 0, rho: 0.5, t0: 2, H: 20, stop: false, limit: 0 });
  const b = E.currentAccount({ r: 4, b0: 30, ybar: 100, shock: -10, rho: 0.5, t0: 2, H: 20, stop: false, limit: 0 });
  const s = E.currentAccount({ r: 4, b0: -60, ybar: 100, shock: -20, rho: 0.5, t0: 2, H: 20, stop: true, limit: 0 }), n = E.currentAccount({ r: 4, b0: -60, ybar: 100, shock: -20, rho: 0.5, t0: 2, H: 20, stop: true, limit: 0, tipo: "nueva" });
  return a.every(z => cerca(z.c, 100, 1e-9) && cerca(z.b, 0, 1e-9)) && cerca(b[2].c, 100 + 0.04 * 30 + 0.04 * (-10) / (1.04 - 0.5), 1e-9)
    && cerca(s[2].c, 17.6, 1e-9) && cerca(n[2].c, 80 - 2.4, 1e-9) && cerca(n[2].b, -60, 1e-9) || JSON.stringify([a[19], b[2], s[2], n[2]]);
});
t("N42", "M20 · Swan con A = 100, e = 2, m = 0,30, x₀ = −10, x₁ = 20: doble equilibrio (antes decía desempleo y superávit); el ciclo nunca tiene reservas negativas", () => {
  const w = E.swan({ m: 0.3, x0: -10, x1: 20, Yp: 100, NXs: 0 }), cp = 0.3, dif = 0.6, l = 0.5;
  const r = E.stopGo({ A0: 100 * (1 - cp - dif * l), R0: 10, cw: cp + dif, cp, l, th: 0.4, X: 60, m: 0.6, ex: 0, em: 0.3, Rmin: 2, Rgo: 6, dev: 5, cut: 3, g: 5, idx: 1, rec: 0.25 }, 48);
  return /^doble equilibrio/.test(w.zone({ A: 100, e: 2 })) && r.path.every(z => z.R >= 0) && r.racionados > 0 && r.path.every(z => z.M <= z.X + z.R + 1e-9) || JSON.stringify([w.zone({ A: 100, e: 2 }), r.racionados]);
});
t("N42", "M28 · Ramsey con α = 0,60, δ = 0,12, ρ = 0,015, θ = 1, n = 0,01, g = 0 y gasto igual al 50% del producto: c* negativo se rechaza (antes daba −0,729)", () => {
  const p = { al: 0.6, de: 0.12, rho: 0.015, th: 1, n: 0.01, g: 0, A: 1, G: 0, k0: 0.5 }, r0 = E.ramsey(p), y = r0.f(r0.ks);
  const r = E.ramsey({ ...p, G: 0.5 * y }), R = E.ramseyShock(p, { ...p, G: 0.5 * y });
  return !r0.err && !!r.err && r.cs < 0 && !!R.err || JSON.stringify([r.cs, r.err]);
});
t("N42", "M38 · deuda 60, r = g = 3% y s = −2%: con r = g un déficit permanente no es sostenible (antes «Alcanza»); la deuda llega a 120 en 30 años", () => {
  const r = E.ibc({ d0: 60, r: 3, g: 3, s: -2, H: 30, N: 5 }), r0 = E.ibc({ d0: 60, r: 3, g: 3, s: 0, H: 30, N: 5 }), rm = E.ibc({ d0: 60, r: 2, g: 3, s: -1, H: 30, N: 5 });
  return r.regimen === "igual" && !r.solvente && cerca(r.dH, 120, 1e-9) && r0.solvente && rm.regimen === "menor" && rm.solvente || JSON.stringify([r.regimen, r.solvente, r.dH]);
});
t("N42", "M04 · medias iguales: la frontera se reduce a la mínima varianza (sin puntos con menos riesgo); sin tangente no hay recomendación y se informa la cota del Sharpe", () => {
  const cor = [[1, 0.3, 0.1], [0.3, 1, 0.2], [0.1, 0.2, 1]], F = E.frontier([10, 10, 10], [12, 20, 30], cor, 2);
  const G = E.frontier([2, 14, 2], [20, 20, 20], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 10);
  return F.degenerada && F.pts.length === 1 && F.pts.every(z => z.s >= F.mv.s - 1e-12) && !G.tan.existe && cerca(G.mv.m, 6, 1e-12) && G.sharpeSup > 0.2 && G.pts.every(z => z.s >= G.mv.s - 1e-12) || JSON.stringify([F.pts, G.sharpeSup]);
});
t("N42", "M05 · Diamond y Dybvig con L = r₁ = 1 y R = 1,5: no hay corrida ni umbral; el umbral es el cruce analítico y la curva excluye f = 1", () => {
  const a = E.diamondDybvig({ pi: 0.25, R: 1.5, L: 1, r1: 1 }), b = E.diamondDybvig({ pi: 0.25, R: 1.5, L: 0.8, r1: 1.1 });
  return !a.run && a.th == null && a.curve.every(z => z.f < 1 && cerca(z.c2, 1.5, 1e-12)) && cerca(b.th, 0.4 * 0.8 / (1.1 * 0.7), 1e-12) || JSON.stringify([a.th, b.th]);
});
t("N42", "M06 · estrés bancario: activos 100 con depósitos 9.000 y capital 90 se rechazan; con retiro cero la liquidez dice «sin salidas» en lugar de 20 billones %", () => {
  const a = E.bankStress({ A: 100, liq: 20, rwaD: 75, cap: 90, dep: 9000, npl: 5, lgd: 45, run: 10 }), b = E.bankStress({ A: 1000, liq: 20, rwaD: 75, cap: 90, dep: 800, npl: 5, lgd: 45, run: 0 });
  return !!a.err && b.lcr === null && cerca(b.otros, 110, 1e-12) || JSON.stringify([a, b.lcr]);
});
t("N42", "M33 · monopolio natural con a = 100, b = 1, c = 20, F = 2.500 y λ = 1: el precio igual al costo marginal es viable pero su bienestar (−1.800) es peor que no operar", () => {
  const r = E.monNat({ a: 100, b: 1, c: 20, F: 2500, lam: 1 });
  return cerca(r.fb, 700, 1e-9) && cerca(r.reg.cmg.W, -1800, 1e-9) && !r.reg.cmg.conviene && r.mejor.k !== "cmg" && (r.mejor.k === "cierre" || r.mejor.W > 0) || JSON.stringify(r.mejor);
});
t("N42", "M35 · exceso de carga con elasticidades 3 y 3 e impuesto 100%: el mercado desaparece al 66,67%, la pérdida es 33,33 y la razón con lo recaudado queda indefinida", () => {
  const r = E.excesoCarga({ eD: 3, eS: 3 }), z = r.at(1);
  return cerca(r.tMax, 2 / 3, 1e-12) && z.sinMercado && z.R === 0 && cerca(z.D, 100 / 3, 1e-9) && z.razon === null && cerca(r.at(0.2).razon, r.at(0.2).D / r.at(0.2).R, 1e-12) || JSON.stringify(z);
});
}

/* ---------- N43 · Auditoría integral, tercera entrega ---------- */
t("N43", "M01 · estabilidad del simulador sin depender del shock: radios espectrales de la auditoría (nueva keynesiana 0,9150; keynesiana con tasa fija 1,0156; estructuralista con Taylor 1,1337)", () => {
  const th = 0.24438, P = k => Object.assign({}, E.ESCUELAS[k], { theta: th * (E.ESCUELAS[k].thetaK ?? 1) });
  const a = E.estabilidadSim(P("nk"), "taylor"), b = E.estabilidadSim(P("key"), "fija"), c = E.estabilidadSim(P("est"), "taylor"), d = E.estabilidadSim(P("key"), "taylor");
  const M = [[0.5, 0.2], [-0.3, 0.9]], r2 = E.radioEspectral(M).radio, ex = Math.sqrt(0.5 * 0.9 + 0.2 * 0.3);   // autovalores complejos de módulo √det
  return cerca(a.radio, 0.9150, 5e-5) && a.estable && cerca(b.radio, 1.0156, 5e-5) && !b.estable && cerca(c.radio, 1.1337, 5e-5) && !c.estable && cerca(d.vidaMedia, Math.log(0.5) / Math.log(d.radio), 1e-12) && d.vidaMedia > 170 && cerca(r2, ex, 1e-10) || JSON.stringify([a.radio, b.radio, c.radio, d.vidaMedia, r2]);
});
t("N43", "M26 · Melitz: promedio simple k φ*/(k − 1) y promedio CES [k/(k − σ + 1)]^(1/(σ−1)) φ* por separado; ambos suben en la proporción del corte", () => {
  const r = E.melitz({ sig: 4, k: 4.5, tau: 1.3, fx: 1.5, n: 1 }); if (r.err) return r.err;
  return cerca(r.media.autarquia, 4.5 * r.pa / 3.5, 1e-12) && cerca(r.ces.comercio, Math.pow(4.5 / 1.5, 1 / 3) * r.pd, 1e-12) && cerca(r.ces.comercio / r.ces.autarquia, r.pd / r.pa, 1e-12) && r.ces.autarquia !== r.media.autarquia || JSON.stringify([r.media, r.ces]);
});
t("N43", "M16 · Marshall-Lerner: condición conjunta (X/M)·εx + εm − 1 con intervalo de 95% y contraste con los índices de cantidades del INDEC", () => {
  const c = E.calib.comercio(SR); if (c.err) return c.err;
  return !!c.ml && !!c.vol && c.vol.n >= 20 && c.ml.lo < c.ml.c && c.ml.c < c.ml.hi && cerca(c.ml.c, c.xm * c.exLraw + c.emLraw - 1, 1e-12) || JSON.stringify([c.ml, c.vol]);
});
t("N43", "M14 · señoreaje: además del error estándar clásico se informa el robusto a autocorrelación (4 rezagos) y la sensibilidad a la muestra", () => {
  const c = E.calib.cagan(SR); if (c.err) return c.err;
  return c.n >= 24 && c.alphaHac > 0 && c.alphaHac > c.alphaSe && c.sens.length === 2 && c.sens.every(v => Number.isFinite(v)) || JSON.stringify([c.n, c.alpha, c.alphaSe, c.alphaHac, c.sens]);
});
t("N43", "H14 · deciles con corte exacto: cada decil tiene exactamente 10% del peso, las participaciones suman 100 y una observación que cruza un corte se reparte", () => {
  let sd = 5; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const v = Array.from({ length: 997 }, () => Math.exp(rn() * 4)), w = v.map(() => 1 + Math.floor(rn() * 300)), d = E.deciles(v, w);
  const dos = E.deciles([1, 2], [3, 7]);   // 30% en 1 y 70% en 2: los deciles 1 a 3 valen 1 y del 4 al 10 valen 2
  return d.peso.every(p => cerca(p, 0.1, 1e-12)) && cerca(d.sh.reduce((a, b) => a + b, 0), 100, 1e-9) && d.regla === "corte exacto"
    && dos.mean.every((m, i) => m === (i < 3 ? 1 : 2)) && cerca(dos.sh[0], 100 / 17, 1e-12) || JSON.stringify([d.peso, dos]);
});

(async () => {
  for (const [id, name, fn] of asinc) {
    try { const r = await fn(); if (r === true) { pass++; out.push("  ok    " + id + " · " + name); } else { fail++; out.push("  FALLA " + id + " · " + name + (r ? " → " + r : "")); } }
    catch (e) { fail++; out.push("  FALLA " + id + " · " + name + " → excepción: " + e.message); }
  }
  console.log("ECONOMÍA Argentina · pruebas automáticas\n" + out.join("\n") + `\n\n${pass} pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})();
