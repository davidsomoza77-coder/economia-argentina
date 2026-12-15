/* Escenarios de empresa y contratos de dominio (revisión 13, puntos 138, 141 y 142). Uso: node tests/test_empresas.js */
const fs = require("fs"), path = require("path"), vm = require("vm"), cp = require("child_process"), os = require("os");
const R = path.join(__dirname, "..");
const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Map, Set, isFinite, isNaN, parseFloat, parseInt, TextEncoder, TextDecoder, crypto: require("crypto").webcrypto, Uint8Array, Uint32Array, DataView, ArrayBuffer, RegExp, Promise, Error, TypeError, Blob, Response, DecompressionStream, ReadableStream };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["data.js", "catalogo.js", "datos_meta.js", "manifiesto_datos.js", "core.js", "core2.js", "core3.js", "core4.js", "core5.js", "core6.js", "esquemas.js", "contrato.js", "informes.js", "registro.js", "empresas.js"]) vm.runInContext(fs.readFileSync(path.join(R, f), "utf8"), ctx, { filename: f });
const E = ctx.ECO; let ok = 0; const fallos = [];
const T = async (n, f) => { try { const r = await f(); if (r !== true) throw new Error(typeof r === "string" ? r : JSON.stringify(r).slice(0, 300)); ok++; console.log("  ok    " + n); } catch (e) { fallos.push(n); console.log("  FALLA " + n + "  → " + e.message); } };
const cl = o => JSON.parse(JSON.stringify(o)), cerca = (a, b) => Math.abs(a - b) < 1e-9;
const ESC = (extra) => Object.assign({ version: "ecoarg-escenario-v1", nombre: "x", tipo: "escenario", clase: "supuesto de usuario", mecanismo: "m", fuente: "f", probabilidad: null }, extra || {});
// caso de la revisión: un mes, ventas 100, costo local 40, costo dolarizado 20, gastos 15, cobro 80%
const P1 = () => { const p = E.presupuestoEjemplo(); p.meses = ["2027-01"]; p.tipo_cambio = [1500]; p.inflacion = [2]; delete p.deuda; p.caja_inicial = 0; p.cuentas.forEach(c => { c.valores = [c.valores[0]]; }); return p; };
const shockTc = (m, desde) => ({ shocks: [{ variable: "tc", desde: desde || "2027-01", magnitud: m }] });
(async () => {
  await T("142 · caso base: EBITDA 25, caja operativa +5 y cuentas por cobrar +20", async () => { const r = await E.calcularEscenario(P1(), ESC()); return cerca(r.totales.ebitda, 25) && cerca(r.totales.caja_operativa, 5) && cerca(r.totales.cxc_final, 20) || r.totales; });
  await T("142 · depreciación de 10%: el costo dolarizado pasa a 22, el EBITDA a 23, la caja operativa a +3 y las cuentas por cobrar siguen en +20", async () => {
    const r = await E.calcularEscenario(P1(), ESC(shockTc(10))); const c = Object.fromEntries(r.cuentas.map(x => [x.id, x.valores[0]]));
    return cerca(c.costo_usd, 22) && cerca(c.costo_local, 40) && cerca(c.gastos, 15) && cerca(c.ventas, 100) && cerca(r.totales.ebitda, 23) && cerca(r.totales.caja_operativa, 3) && cerca(r.totales.cxc_final, 20) || [c, r.totales]; });
  await T("142 · exposición cero: el shock del tipo de cambio no cambia nada", async () => { const p = P1(); p.cuentas.forEach(c => { c.exposicion_fx = 0; }); const r = await E.calcularEscenario(p, ESC(shockTc(10))); return cerca(r.totales.ebitda, 25) || r.totales; });
  await T("142 · traspaso parcial: con 50% de traspaso al precio de venta las ventas suben 5 y el EBITDA queda en 28", async () => { const p = P1(); p.cuentas[0].traspaso_fx = 0.5; const r = await E.calcularEscenario(p, ESC(shockTc(10))); return cerca(r.totales.ingresos, 105) && cerca(r.totales.ebitda, 28) || r.totales; });
  await T("142 · elasticidad declarada: con traspaso total y elasticidad −0,5 la cantidad cae 5%", async () => { const p = P1(); p.cuentas[0].traspaso_fx = 1; p.cuentas[0].elasticidad = -0.5; const r = await E.calcularEscenario(p, ESC(shockTc(10))); return cerca(r.totales.ingresos, 110 * 0.95) || r.totales; });
  await T("142 · rezago de ajuste: el costo dolarizado con 2 meses de rezago sube recién en marzo", async () => { const p = E.presupuestoEjemplo(); p.cuentas[2].rezago_ajuste = 2; const r = await E.calcularEscenario(p, ESC(shockTc(10))); const v = r.cuentas[2].valores; return v[0] === 20 && v[1] === 20 && cerca(v[2], 22) && cerca(v[11], 22) || v.slice(0, 4); });
  await T("142 · rezago de cobro: con 80% contado y el resto al mes siguiente, desde febrero se cobra 100 por mes y las cuentas por cobrar quedan en 20", async () => { const r = await E.calcularEscenario(E.presupuestoEjemplo(), ESC()); return cerca(r.filas.cobros[0], 80) && cerca(r.filas.cobros[1], 100) && cerca(r.filas.cxc[11], 20) || r.filas.cobros.slice(0, 3); });
  await T("142 · rezago de pago: pagar 50% del costo local al mes siguiente deja 20 en cuentas por pagar", async () => { const p = E.presupuestoEjemplo(); p.cuentas[1].cobro_pago = { contado: 0.5, rezago: 1 }; const r = await E.calcularEscenario(p, ESC()); return cerca(r.totales.cxp_final, 20) && cerca(r.filas.pagos[1], 75) || [r.totales, r.filas.pagos.slice(0, 2)]; });
  await T("142 · el escenario base replica el presupuesto mes a mes en las 12 cuentas", async () => { const p = E.presupuestoEjemplo(), r = await E.calcularEscenario(p, E.escenariosDePartida(p)[0]); return r.cuentas.every((c, j) => c.valores.every((v, m) => v === p.cuentas[j].valores[m])) && cerca(r.totales.ebitda, 300); });
  await T("142 · identidades: caja final = caja inicial + cobros − pagos + financiamiento, mes a mes y con deuda e intereses", async () => {
    const p = E.presupuestoEjemplo(), r = await E.calcularEscenario(p, ESC(shockTc(25, "2027-04"))); let c = p.caja_inicial, deu = p.deuda.saldo_inicial;
    for (let m = 0; m < 12; m++) { const it = deu * p.deuda.tasa_mensual / 100; c += r.filas.cobros[m] - r.filas.pagos[m] - p.deuda.amortizacion[m] - it; deu -= p.deuda.amortizacion[m]; if (Math.abs(c - r.filas.caja_final[m]) > 1e-6 || Math.abs(it - r.filas.intereses[m]) > 1e-9) return [m, c, r.filas.caja_final[m]]; }
    return r.identidades.caja && r.identidades.cxc && r.identidades.cxp; });
  await T("142 · el IPC y el dólar no se aplican acumulativamente: una cuenta 60% dolarizada y 60% indexada se rechaza", async () => { const p = P1(); p.cuentas[1].exposicion_fx = 0.6; p.cuentas[1].indexacion = 0.6; return E.validarPresupuesto(p).some(e => /acumulativamente/.test(e)); });
  await T("142 · indexación: una inflación 2 puntos mayor solo mueve la parte indexada", async () => { const p = P1(); p.cuentas[1].indexacion = 0.5; const r = await E.calcularEscenario(p, ESC({ shocks: [{ variable: "inflacion", desde: "2027-01", magnitud: 2 }] })); return cerca(r.cuentas[1].valores[0], 40 * (1 + 0.5 * (1.04 / 1.02 - 1))) && cerca(r.cuentas[2].valores[0], 20) || r.cuentas.map(c => c.valores[0]); });
  await T("142 · resultados descontada la inflación y en dólares", async () => { const r = await E.calcularEscenario(P1(), ESC(shockTc(10))); return cerca(r.reales.ebitda[0], 23 / 1.02) && cerca(r.dolares.ebitda[0], 23 / 1650) || [r.reales, r.dolares]; });
  await T("142 · validación de saldos y unidades: meses no consecutivos, valores negativos, deuda que amortiza de más, tasa negativa y moneda distinta se rechazan", async () => {
    const casos = [p => { p.meses = ["2027-01", "2027-03"]; }, p => { p.cuentas[0].valores[0] = -1; }, p => { p.deuda.amortizacion[0] = 500; }, p => { p.deuda.tasa_mensual = -1; }, p => { p.moneda = "USD"; }, p => { p.cuentas[1].id = "ventas"; }, p => { p.cuentas[0].cobro_pago = { contado: 0.5, rezago: 0 }; }];
    return casos.every(f => { const p = E.presupuestoEjemplo(); f(p); return E.validarPresupuesto(p).length > 0; }); });
  await T("141 · shock cero reproduce la base exactamente", async () => { const p = E.presupuestoEjemplo(); const a = await E.calcularEscenario(p, ESC()), b = await E.calcularEscenario(p, ESC(shockTc(0))); return JSON.stringify(a.filas) === JSON.stringify(b.filas); });
  await T("141 · shocks extremos y caminos fuera de dominio se rechazan", async () => { const p = E.presupuestoEjemplo(); return [ESC(shockTc(500)), ESC(shockTc(-95)), ESC({ shocks: [{ variable: "tc", desde: "2027-01", magnitud: 200 }, { variable: "tc", desde: "2027-02", magnitud: 200 }] }), ESC({ shocks: [{ variable: "inflacion", desde: "2027-01", magnitud: 45 }] })].every(s => E.validarEscenario(s, p).length > 0); });
  await T("141 · un escenario manual no lleva probabilidad y un impacto causal exige identificación", async () => { const p = E.presupuestoEjemplo(); return E.validarEscenario(ESC({ probabilidad: 0.3 }), p).some(e => /probabilidad/.test(e)) && E.validarEscenario(ESC({ tipo: "causal" }), p).some(e => /identificaci/.test(e)) && E.validarEscenario(ESC({ tipo: "causal", clase: "estimación causal identificada", identificacion: "diferencias en diferencias con grupo de control" }), p).length === 0; });
  await T("141 · la sensibilidad al traspaso y al rezago depende de supuestos explícitos y no se rotula causal", async () => { const p = E.presupuestoEjemplo(), s = await E.sensibilidadEmpresa(p, ESC(shockTc(10)), {}); const e = s.filas.map(f => f.map(x => x.ebitda)); return e[2][0] > e[1][0] && e[1][0] > e[0][0] && e[2][0] > e[2][2] && /No es causal/.test(s.nota) || e; });
  await T("141 · un escenario condicional explica que no es un pronóstico ni un efecto causal", async () => { const r = await E.calcularEscenario(P1(), ESC(shockTc(10))); return /no es un pronóstico ni un efecto causal/.test(r.interpretacion) && r.supuestos.some(t => /escalón de 10%/.test(t)); });
  await T("142 · contrato del resultado: cumple esquema, coherencia y huella; un EBITDA alterado se detecta", async () => { const r = await E.calcularEscenario(E.presupuestoEjemplo(), ESC(shockTc(10))); if ((await E.verificarContrato(r, "escenario", true)).length) return "no verifica"; const x = cl(r); x.filas.ebitda[3] += 1; return E.validarContrato(x, "escenario").some(e => /ebitda/.test(e)) && (await E.verificarContrato(Object.assign(cl(r), { nombre: "otro" }), "escenario", true)).some(e => /huella/.test(e)); });
  await T("141 · pronósticos y escenarios se guardan por separado; un escenario de empresa es privado y no se exporta sin consentimiento", async () => {
    const reg = E.registroMemoria(); const r = await E.calcularEscenario(E.presupuestoEjemplo(), ESC(shockTc(10))); const rec = await reg.guardar("escenario", r, { origen: "prueba" });
    const p = await reg.crearProyecto("emp"); await reg.agregarAProyecto(p.id, { registro: rec.id });
    const SR = E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT), sin = await reg.exportarProyecto(p.id, { SR }), con = await reg.exportarProyecto(p.id, { SR, incluirPrivados: true });
    return rec.tipo === "escenario" && /escenario condicional/.test(rec.contenido.estado_cientifico) && sin.registros.length === 0 && con.registros.length === 1 || [sin.registros.length, con.registros.length]; });
  await T("142 · CSV de presupuesto con decimales con coma y punto y coma", async () => {
    const csv = "id;nombre;tipo;exposicion_fx;traspaso_fx;contado;rezago_cobro_pago;2027-01;2027-02\ncaja_inicial;;parametro;;;;;10;\ntipo_cambio;;parametro;;;;;1500;1550\ninflacion;;parametro;;;;;2,1;1,9\nventas;Ventas;ingreso;;0,3;0,8;1;100,5;110\ninsumos;Insumos;costo;1;;1;0;30;31\n";
    const p = E.presupuestoDesdeCsv(csv, "csv"); const r = await E.calcularEscenario(p, ESC({ shocks: [{ variable: "tc", desde: "2027-02", magnitud: 10 }] }));
    return p.cuentas.length === 2 && p.inflacion[0] === 2.1 && p.caja_inicial === 10 && cerca(r.cuentas[1].valores[1], 34.1) && cerca(r.cuentas[0].valores[1], 113.3) || [p, r.cuentas]; });
  await T("142 · Excel con fórmulas: lee el presupuesto, compara los tres escenarios y trae los valores calculados", async () => {
    const p = E.presupuestoEjemplo(), es = E.escenariosDePartida(p), rs = []; for (const s of es) rs.push(await E.calcularEscenario(p, s));
    const z = E.xlsxEmpresa(p, rs), txt = Buffer.from(z).toString("latin1"); const f = (txt.match(/<f>/g) || []).length;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "emp")); fs.writeFileSync(path.join(tmp, "e.xlsx"), z);
    let recalc = "sin LibreOffice";
    try { cp.execFileSync("soffice", ["--headless", "--calc", "--convert-to", "csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,false,false,false,1", "--outdir", tmp, path.join(tmp, "e.xlsx")], { timeout: 120000, stdio: "ignore" });
      const csv = fs.readFileSync(path.join(tmp, "e-Comparación.csv"), "utf8").split("\n").map(l => l.split(","));
      recalc = rs.every((r, i) => Math.abs(Number(csv[i + 1][3]) - r.totales.ebitda) < 1e-6 && Math.abs(Number(csv[i + 1][4]) - r.totales.caja_final) < 1e-6) ? "coincide" : "difiere: " + csv.slice(1, 4).map(l => l.slice(3, 5).join(" ")).join(" | ");
    } catch (e) { recalc = "sin LibreOffice"; }
    return f > 500 && /Presupuesto!/.test(txt) && /fullCalcOnLoad/.test(txt) && recalc !== "difiere" && !recalc.startsWith("difiere") || [f, recalc]; });
  await T("142 · PDF con supuestos, comparación y sensibilidad", async () => { const p = E.presupuestoEjemplo(), es = E.escenariosDePartida(p), rs = []; for (const s of es) rs.push(await E.calcularEscenario(p, s)); const b = E.pdfEmpresa(p, rs, await E.sensibilidadEmpresa(p, es[1], {})); const t = Buffer.from(b).toString("latin1"); return t.startsWith("%PDF-") && /Comparaci\\363n de escenarios/.test(t) && /Sensibilidad/.test(t) && /no llevan/.test(t) && /probabilidad/.test(t); });
  // 138: contratos de dominio
  const ESQ = ctx.ECO_ESQUEMAS;
  await T("138 · cada contrato de dominio apunta a un esquema existente", async () => { const d = ESQ.dominio; return Object.entries(d).filter(([k]) => k !== "_doc").every(([, v]) => [].concat(v).every(x => x.startsWith("solicitudes:") ? !!ESQ.solicitudes[x.slice(12)] : x.includes(":") ? !!ESQ.defs[x.split(":")[0]] : !!ESQ.defs[x])); });
  await T("138 · un registro guardado y un proyecto exportado cumplen ResultRecord y Project", async () => {
    const reg = E.registroMemoria(), SR = E.buildSeries(ctx.ECO_DATA, ctx.ECO_CAT); const r = await E.estimarMco({ version: "mco-spec-v1", y: "infm", x: ["dep"], rezagos: 3, rezago_y: true, desde: "2017-02", errores: "hac" }, SR, ctx.ECO_CAT);
    const rec = await reg.guardar("mco", r, {}); const p = await reg.crearProyecto("x"); await reg.agregarAProyecto(p.id, { registro: rec.id }); const pk = await reg.exportarProyecto(p.id, { SR });
    const e1 = E.validarEsquema(rec, ESQ.defs.registro_resultado), e2 = E.validarEsquema(pk, ESQ.defs.proyecto); return !e1.length && !e2.length || [e1, e2]; });
  await T("138 · DataSnapshot del release publicado", async () => { const m = ctx.ECO_MANIF, M = ctx.ECO_META, s = { version: "ecoarg-snapshot-v1", release: M.release, id_datos: m.id, corte: M.generado || "", series: Object.keys(ctx.ECO_DATA).length, vintage: "actual" }; const e = E.validarEsquema(s, ESQ.defs.data_snapshot); return !e.length || e; });
  await T("138 · el presupuesto de ejemplo y los escenarios de partida cumplen sus esquemas de dominio", async () => { const p = E.presupuestoEjemplo(); return !E.validarEsquema(p, ESQ.defs.presupuesto).length && E.escenariosDePartida(p).every(s => !E.validarEsquema(s, ESQ.defs.escenario_spec).length); });
  // v27 (UX-35): importador guiado
  const ejemplo = E.presupuestoEjemplo(), mismo = (a, b) => JSON.stringify(a.cuentas.map(c => [c.id, c.tipo, c.valores, c.exposicion_fx || 0, c.indexacion || 0])) === JSON.stringify(b.cuentas.map(c => [c.id, c.tipo, c.valores, c.exposicion_fx || 0, c.indexacion || 0])) && JSON.stringify(a.tipo_cambio) === JSON.stringify(b.tipo_cambio);
  await T("UX-35 · la plantilla Excel legible se vuelve a leer y reproduce el presupuesto de ejemplo", async () => {
    const F = await E.filasDeXlsx(E.plantillaXlsx()), m = E.mapearColumnas(F[0]); const p = E.presupuestoDesdeFilas(F, m, "x");
    return m.meses.length === 12 && m.campos.exposicion_fx === 3 && mismo(p, ejemplo) && p.caja_inicial === ejemplo.caja_inicial || [m, p.cuentas[0]]; });
  await T("UX-35 · un XLSX comprimido de Excel (deflate, textos compartidos, meses como fecha) se lee", async () => {
    const b = new Uint8Array(cp.execFileSync("python3", ["-c", `
import openpyxl, io, sys, datetime as dt
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Hoja1"
ws.append(["Concepto", "Tipo", "% en dólares"] + [dt.datetime(2027, m, 1) for m in (1, 2, 3)])
ws.append(["Ventas mostrador", "Ingresos", None, 100, 110.5, 120])
ws.append(["Insumos importados", "Costos", 0.6, 40, 44, 48])
ws.append(["Alquiler", "Gasto", 0, 15, 15, 15])
o = io.BytesIO(); wb.save(o); sys.stdout.buffer.write(o.getvalue())`]));
    const F = await E.filasDeXlsx(b), m = E.mapearColumnas(F[0]), p = E.presupuestoDesdeFilas(F, m, "y", { tipo_cambio: 1500, inflacion: 2 });
    return p.meses.join() === "2027-01,2027-02,2027-03" && p.cuentas[0].id === "ventas_mostrador" && p.cuentas[0].valores[1] === 110.5 && p.cuentas[1].exposicion_fx === 0.6 && p.tipo_cambio[2] === 1500 || [m, p]; });
  await T("UX-35 · validación por fila: tipo desconocido, mes sin número y exposición fuera de rango se informan con su fila", async () => {
    const F = E.filasDeCsv("cuenta;tipo;exposicion_fx;2027-01;2027-02\nVentas;ingreso;;100;100\nMercadería;compras;0;40;40\nFlete;costo;1,4;10;x\n;;;;\n");
    const V = E.validarFilas(F, E.mapearColumnas(F[0]), F.sep);
    return V[0].estado === "ok" && V[1].estado === "error" && /compras/.test(V[1].errores[0]) && V[2].errores.length === 2 && V[2].fila === 4 && V[3].estado === "vacía" || V; });
  await T("UX-35 · CSV con coma decimal y punto de miles o con punto decimal se leen igual", async () => {
    const a = E.filasDeCsv("cuenta;tipo;2027-01\nVentas;ingreso;1.234,5\nCosto;costo;0,25"), b = E.filasDeCsv("cuenta,tipo,2027-01\nVentas,ingreso,1234.5\nCosto,costo,0.25");
    const pa = E.presupuestoDesdeFilas(a, E.mapearColumnas(a[0]), "a", { tipo_cambio: 1, inflacion: 0 }, a.sep), pb = E.presupuestoDesdeFilas(b, E.mapearColumnas(b[0]), "b", { tipo_cambio: 1, inflacion: 0 }, b.sep);
    return pa.cuentas[0].valores[0] === 1234.5 && pb.cuentas[0].valores[0] === 1234.5 && pa.cuentas[1].valores[0] === 0.25 && pb.cuentas[1].valores[0] === 0.25 || [pa.cuentas, pb.cuentas]; });
  await T("UX-35 · sin tipo de cambio ni inflación en el archivo no se inventan: se piden", async () => {
    const F = E.filasDeCsv("cuenta;tipo;2027-01\nVentas;ingreso;100"); try { E.presupuestoDesdeFilas(F, E.mapearColumnas(F[0]), "z", {}, F.sep); return "no pidió el tipo de cambio"; } catch (e) { return /tipo de cambio/.test(e.message); } });
  await T("UX-35 · encabezados de mes en castellano (ene-27, 02/2027) se reconocen", async () => E.mesDeEncabezado("ene-27") === "2027-01" && E.mesDeEncabezado("Septiembre 2027") === "2027-09" && E.mesDeEncabezado("02/2027") === "2027-02" && E.mesDeEncabezado("Ventas") === null);
  // Revisión 14 (161): libro con portada, instrucciones y el presupuesto en la tercera hoja, con encabezados en la fila 5
  const libroPy = (extra) => new Uint8Array(cp.execFileSync("python3", ["-c", `
import openpyxl, io, sys
wb = openpyxl.Workbook(); p = wb.active; p.title = "Portada"; p["A1"] = "Presupuesto 2027 - Empresa"
i = wb.create_sheet("Instrucciones"); i["A1"] = "Completar la hoja Presupuesto"
o = wb.create_sheet("Oculta"); o.sheet_state = "hidden"; o["A1"] = "no mostrar"
h = wb.create_sheet("Presupuesto")
h["A1"] = "Empresa Ejemplo SA"; h["A2"] = "Montos en millones de pesos"
h.append([]); h.append([])
h.append(["Cuenta", "Tipo", "Parte en dólares", "2027-01", "2027-02", "2027-03"])
h.append(["Ventas", "ingreso", None, 100, 105, 110]); h.append(["Insumos", "costo", 0.5, 40, 42, 44]); h.append(["Alquiler", "gasto", 0, 15, 15, 15])
${extra || ""}
o2 = io.BytesIO(); wb.save(o2); sys.stdout.buffer.write(o2.getvalue())`]));
  await T("161 · se listan solo las hojas visibles y se lee la elegida, con encabezados en la fila 5", async () => {
    const b = libroPy(), hs = await E.hojasXlsx(b), F = await E.filasDeXlsx(b, "Presupuesto"), h = E.filaEncabezado(F), m = E.mapearColumnas(F[h]);
    const px = E.presupuestoDesdeFilas(F.slice(h), m, "x", { tipo_cambio: 1500, inflacion: 2 }, undefined, h);
    const C2 = E.filasDeCsv("cuenta;tipo;parte en dolares;2027-01;2027-02;2027-03\nVentas;ingreso;;100;105;110\nInsumos;costo;0,5;40;42;44\nAlquiler;gasto;0;15;15;15");
    const pc = E.presupuestoDesdeFilas(C2, E.mapearColumnas(C2[0]), "x", { tipo_cambio: 1500, inflacion: 2 }, C2.sep);
    return hs.join() === "Portada,Instrucciones,Presupuesto" && h === 4 && JSON.stringify(px.cuentas) === JSON.stringify(pc.cuentas) && JSON.stringify(px.meses) === JSON.stringify(pc.meses) || [hs, h, px.cuentas, pc.cuentas]; });
  await T("161 · sin la columna tipo la importación se bloquea con un mensaje específico y el número de fila real", async () => {
    const F = E.filasDeCsv("cuenta;2027-01\nVentas;100"), V = E.validarFilas(F, E.mapearColumnas(F[0]), F.sep, 4);
    return V[0].estado === "error" && /falta la columna tipo/.test(V[0].errores[0]) && V[0].fila === 5 || V; });
  await T("161 · fórmula sin valor guardado, error de Excel, moneda ambigua y encabezado repetido se informan por fila", async () => {
    const b = libroPy('h["E7"] = "=E6*0.4"\nh["F8"] = "#DIV/0!"\nh["G5"] = "Moneda"\nh["G6"] = "USD"');
    const F = await E.filasDeXlsx(b, "Presupuesto"), h = E.filaEncabezado(F), V = E.validarFilas(F.slice(h), E.mapearColumnas(F[h]), undefined, h);
    const D = E.filasDeCsv("cuenta;tipo;2027-01;2027-01\nVentas;ingreso;1;1"), VD = E.validarFilas(D, E.mapearColumnas(D[0]), D.sep);
    return /moneda «USD»/.test(V[0].errores.join()) && /fórmula sin valor/.test(V[1].errores.join()) && V[1].fila === 7 && /encabezados repetidos: 2027-01/.test(VD[0].errores[0]) || [V, VD]; });
  // Revisión 14 (141 y 142): escenarios de referencia con linaje, sin extrapolar en silencio
  const REM = { enc: "2026-11", encTexto: "nov-26", m: [1.8, 1.9], e12: 23.5, tc: [{ mes: "2026-12", v: 1616 }, { mes: "2027-12", v: 2028 }], spot: { mes: "2026-12", fecha: "2026-12-11", v: 1629 } };
  const FUT = { fecha: "2026-12-11", spot: { mes: "2026-12", fecha: "2026-12-11", v: 1629 }, fut: [["2026-12", 1642], ["2027-01", 1690], ["2027-02", 1740], ["2027-03", 1790], ["2027-04", 1840], ["2027-05", 1890], ["2027-06", 1940]].map(([mes, v]) => ({ mes, v })) };
  await T("141 · REM: si el presupuesto pasa el horizonte de la encuesta, se pide el supuesto y no se extrapola", async () => {
    const p = E.presupuestoEjemplo(), r = E.escenarioReferencia(p, "rem", REM, {});
    return r.escenario === null && r.faltan.length === 1 && r.faltan[0].variable === "infDespues" && /2027-12/.test(r.faltan[0].texto) || r; });
  await T("141 · REM con el supuesto dado: escenario válido, linaje completo y tipo de cambio de dic-27 igual al esperado", async () => {
    const p = E.presupuestoEjemplo(), r = E.escenarioReferencia(p, "rem", REM, { infDespues: 1.6 }), s = r.escenario, i = p.meses.indexOf("2027-12");
    const tcDic = p.tipo_cambio[i] * (1 + s.tc[i] / 100), ok1 = !E.validarEscenario(s, p).length && !E.validarEsquema(s, ESQ.defs.escenario_spec).length;
    const res = await E.calcularEscenario(p, s);
    return ok1 && Math.abs(tcDic - 2028) < 0.5 && s.inflacion[i] === 1.6 && /supuesto del usuario/.test(r.linaje.extension) && r.linaje.fuente && r.linaje.horizonte && r.linaje.transformacion && s.clase === "referencia de expectativas o mercado" && !!res.totales || [r, E.validarEscenario(s, p)]; });
  await T("141 · futuros: cada mes toma su contrato; después del último contrato se exige la devaluación supuesta", async () => {
    const p = E.presupuestoEjemplo(), r0 = E.escenarioReferencia(p, "mercado", FUT, {}), r = E.escenarioReferencia(p, "mercado", FUT, { devDespues: 2 }), s = r.escenario, i = p.meses.indexOf("2027-03");
    return r0.escenario === null && r0.faltan[0].variable === "devDespues" && Math.abs(p.tipo_cambio[i] * (1 + s.tc[i] / 100) - 1790) < 0.5 && !s.inflacion && !E.validarEscenario(s, p).length || [r0, r]; });
  await T("142 · cambiar un dato macro de la referencia cambia el resultado y su huella", async () => {
    const p = E.presupuestoEjemplo(), a = await E.calcularEscenario(p, E.escenarioReferencia(p, "mercado", FUT, { devDespues: 2 }).escenario);
    const F2 = cl(FUT); F2.fut[3].v = 1900; const b = await E.calcularEscenario(p, E.escenarioReferencia(p, "mercado", F2, { devDespues: 2 }).escenario);
    return a.totales.ebitda !== b.totales.ebitda && JSON.stringify(a.huellas || a.huella || a.totales) !== JSON.stringify(b.huellas || b.huella || b.totales); });
  console.log("\n" + ok + " pasaron, " + fallos.length + " fallaron.");
  process.exit(fallos.length ? 1 : 0);
})();
