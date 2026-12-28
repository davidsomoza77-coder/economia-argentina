/* v38 (Etapa 8) · Valuación de empresas por flujo de fondos descontados, con la metodología del modelo Amadeus (planilla de referencia de David).
   Año base y N años proyectados (3 por defecto): cada línea crece a su tasa de corto plazo.
   Flujo = resultado neto + amortizaciones − inversiones en bienes de uso − variación del capital de trabajo + intereses − escudo fiscal.
   v41 (auditoría H01, decisión de David del 28/12/2026: flujo de fondos descontados estándar). El año N + 1 es el año N con todas las
   líneas creciendo a la tasa de largo plazo; el valor terminal al cierre del año N es Flujo_(N+1) / (WACC − g_largo) (Gordon) y se
   descuenta N períodos. El flujo del año base ya ocurrió y no se suma. Valor al cierre del balance = Σ Flujo_t / (1 + WACC)^t
   (t = 1 … N) + valor terminal / (1 + WACC)^N; ese valor se lleva a la fecha de valuación con (1 + WACC)^(años entre las dos fechas).
   Con un flujo constante de 100 y WACC de 10% el valor es 1.000 para cualquier N. La metodología anterior (la de la planilla: flujo
   del año base sumado, terminal de cada línea con (1 + g_corto)² descontado como el período N + 1) dejó de usarse.
   Decisiones de David (27/12/2026) sobre la planilla original: las amortizaciones tienen su propia tasa (en la planilla apuntaban al
   WACC), el capital de trabajo resta solo su variación (la planilla restaba el nivel), el escudo fiscal usa la tasa de Ganancias del
   mismo año (la planilla usaba 30% en 2019 aunque ese año tributaba 35%) y la deuda financiera neta se resta para el valor por acción.
   Todo se calcula en el navegador: los datos de la empresa no salen de esta página. */
(function (root) {
  "use strict";
  const E = root.ECO;
  if (!E) return;
  const VER = "ecoarg-valuacion-v1";
  const fin = v => typeof v === "number" && Number.isFinite(v);
  // AAAA-MM-DD → Date en UTC (null si no es una fecha válida)
  const fecha = x => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(x ?? "")); if (!m) return null; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null; };
  const LINEAS = [
    ["ventas", "Ventas"], ["costos", "Costos de operación"], ["ebitda", "EBITDA"], ["amort", "Amortizaciones"], ["ebit", "EBIT"],
    ["intereses", "Intereses"], ["ebt", "Resultado antes de impuestos"], ["impuesto", "Impuesto a las ganancias"], ["neto", "Resultado neto"],
    ["mas_amort", "(+) Amortizaciones"], ["capex", "(−) Inversiones en bienes de uso"], ["dct", "(−) Variación del capital de trabajo"],
    ["mas_int", "(+) Intereses"], ["escudo", "(−) Escudo fiscal de intereses"], ["flujo", "Flujo de fondos"]];

  /* Ejemplo: Amadeus, millones de euros, año base 2018 (sin mencionar su origen académico: la herramienta es para cualquier usuario) */
  const ejemplo = () => ({
    version: VER, nombre: "Amadeus (ejemplo)", unidad: "millones de euros", moneda: "EUR", anio_base: 2018,
    base: { ventas: 4935.7, costos: 1206.9 + 1382.1 + 318.4, amort: 635.5, intereses: 37.9 - 2 + 8.8 + 9.5, impuesto: 336.8, capex: 0, ct: null, ct_anterior: null },
    acciones: 449.9, deuda_neta: 0,
    supuestos: { g_ventas: 1, g_costos: 5, g_amort: 15, g_intereses: 10, g_capex: 1, g_lp: 3, wacc: 15, t_base: 35, t1: 35, t: 30, ct_pct: 6.6, anios: 3, fecha_balance: "2018-12-31", fecha_valuacion: "2018-12-31" }
  });

  /* meses entre dos fechas: meses calendario más la fracción de días del mes; dos fines de mes cuentan meses enteros (31/12 → 30/6 = 6) */
  function meses(a, b) {
    const fm = d => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(), finMes = d => d.getUTCDate() === fm(d);
    const m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
    return finMes(a) && finMes(b) ? m : m + (b.getUTCDate() - a.getUTCDate()) / fm(b);
  }

  function validar(v) {
    const e = [], q = (r, m) => e.push(r + ": " + m);
    if (!v || typeof v !== "object") return ["valuación: no es un objeto"];
    const b = v.base || {}, s = v.supuestos || {};
    for (const k of ["ventas", "costos", "amort", "intereses", "impuesto"]) if (!fin(b[k])) q("base." + k, "falta el monto del año base");
    if (fin(b.ventas) && b.ventas <= 0) q("base.ventas", "las ventas del año base tienen que ser positivas");
    for (const k of ["capex", "ct", "ct_anterior"]) if (b[k] != null && !fin(b[k])) q("base." + k, "no es un número");
    if (!fin(v.acciones) || v.acciones <= 0) q("acciones", "la cantidad de acciones tiene que ser positiva");
    if (v.deuda_neta != null && !fin(v.deuda_neta)) q("deuda_neta", "no es un número");
    for (const k of ["g_ventas", "g_costos", "g_amort", "g_intereses", "g_capex"]) if (!fin(s[k]) || s[k] <= -100 || s[k] > 500) q("supuestos." + k, "tasa de corto plazo en %, mayor que −100 y hasta 500");
    if (!fin(s.wacc) || s.wacc <= 0 || s.wacc > 500) q("supuestos.wacc", "WACC en %, mayor que 0 y hasta 500");
    if (!fin(s.g_lp) || s.g_lp <= -100) q("supuestos.g_lp", "tasa de largo plazo en %, mayor que −100");
    if (fin(s.wacc) && fin(s.g_lp) && s.g_lp >= s.wacc) q("supuestos.g_lp", "la tasa de largo plazo tiene que ser menor que el WACC (si no, el valor terminal no existe)");
    for (const k of ["t_base", "t1", "t"]) if (!fin(s[k]) || s[k] < 0 || s[k] >= 100) q("supuestos." + k, "tasa de Ganancias en %, de 0 a menos de 100");
    if (s.ct_pct != null && (!fin(s.ct_pct) || s.ct_pct < -100 || s.ct_pct > 300)) q("supuestos.ct_pct", "capital de trabajo en % de las ventas, entre −100 y 300");
    for (const k of ["fecha_balance", "fecha_valuacion"]) if (s[k] != null && s[k] !== "" && !fecha(s[k])) q("supuestos." + k, "fecha inválida (día, mes y año)");
    if (fecha(s.fecha_balance) && fecha(s.fecha_valuacion) && fecha(s.fecha_valuacion) < fecha(s.fecha_balance)) q("supuestos.fecha_valuacion", "la fecha de valuación no puede ser anterior al cierre del balance");
    if (!Number.isInteger(s.anios) || s.anios < 1 || s.anios > 10) q("supuestos.anios", "de 1 a 10 años proyectados");
    return e;
  }

  /* opc.hoy (AAAA-MM-DD): fecha que reemplaza a «hoy» cuando falta la fecha de valuación (para las pruebas) */
  function calcular(v, opc) {
    const err = validar(v); if (err.length) return { err };
    const b = v.base, s = v.supuestos, N = s.anios, W = s.wacc / 100, g = s.g_lp / 100;
    const r = { columnas: [], filas: {}, notas: [] }; for (const [k] of LINEAS) r.filas[k] = [];
    for (let t = 0; t <= N + 1; t++) r.columnas.push(t === 0 ? String(v.anio_base ?? "Año base") : t <= N ? String(fin(v.anio_base) ? v.anio_base + t : "Año " + t) : (fin(v.anio_base) ? (v.anio_base + N + 1) + " (base del valor terminal)" : "Año " + t + " (base del valor terminal)"));
    // el año N + 1 es el año N con cada línea creciendo a la tasa de largo plazo
    const serie = (x0, gc) => { const a = [x0]; for (let t = 1; t <= N; t++) a.push(a[t - 1] * (1 + gc)); a.push(a[N] * (1 + g)); return a; };
    const F = r.filas;
    F.ventas = serie(b.ventas, s.g_ventas / 100); F.costos = serie(b.costos, s.g_costos / 100);
    F.amort = serie(b.amort, s.g_amort / 100); F.intereses = serie(b.intereses, s.g_intereses / 100);
    F.capex = serie(b.capex || 0, s.g_capex / 100);
    const tasa = t => t === 0 ? s.t_base / 100 : t === 1 ? s.t1 / 100 : s.t / 100;
    const pct = fin(s.ct_pct) ? s.ct_pct / 100 : (fin(b.ct) ? b.ct / b.ventas : 0);
    const ct0 = fin(b.ct) ? b.ct : pct * b.ventas;
    for (let t = 0; t <= N + 1; t++) {
      F.ebitda[t] = F.ventas[t] - F.costos[t]; F.ebit[t] = F.ebitda[t] - F.amort[t]; F.ebt[t] = F.ebit[t] - F.intereses[t];
      F.impuesto[t] = t === 0 ? b.impuesto : F.ebt[t] * tasa(Math.min(t, 2));
      F.neto[t] = F.ebt[t] - F.impuesto[t]; F.mas_amort[t] = F.amort[t]; F.mas_int[t] = F.intereses[t];
      F.escudo[t] = F.intereses[t] * tasa(Math.min(t, 2));
    }
    F.dct[0] = fin(b.ct_anterior) ? ct0 - b.ct_anterior : 0;
    for (let t = 1; t <= N + 1; t++) F.dct[t] = (t === 1 ? pct * F.ventas[1] - ct0 : pct * (F.ventas[t] - F.ventas[t - 1]));
    if (!fin(b.ct_anterior)) r.notas.push("Sin el capital de trabajo del año anterior, la variación del año base se toma como cero.");
    if (!fin(b.ct)) r.notas.push("El capital de trabajo del año base se calcula como " + (pct * 100).toLocaleString("es-AR", { maximumFractionDigits: 2 }) + "% de las ventas.");
    for (let t = 0; t <= N + 1; t++) F.flujo[t] = F.neto[t] + F.mas_amort[t] - F.capex[t] - F.dct[t] + F.mas_int[t] - F.escudo[t];
    let vpn = 0; for (let t = 1; t <= N; t++) vpn += F.flujo[t] / Math.pow(1 + W, t);
    r.valor_terminal = F.flujo[N + 1] / (W - g); r.vp_terminal_balance = r.valor_terminal / Math.pow(1 + W, N);
    r.vp_explicitos_balance = vpn; r.valor_balance = vpn + r.vp_terminal_balance; r.flujo_base = F.flujo[0];
    // fechas: cierre del balance (por defecto, 31/12 del año base) y valuación (por defecto, hoy)
    const hoy = (opc && opc.hoy) || new Date().toISOString().slice(0, 10);
    const fb = fecha(s.fecha_balance) || (fin(v.anio_base) ? fecha(v.anio_base + "-12-31") : null), fv = fecha(s.fecha_valuacion) || fecha(hoy);
    if (!fecha(s.fecha_balance)) r.notas.push(fb ? "Sin la fecha de cierre del balance, se toma el 31 de diciembre de " + v.anio_base + "." : "Sin año base ni fecha de cierre del balance, el valor queda al cierre del balance.");
    r.anios_capitalizacion = fb && fv && fv > fb ? meses(fb, fv) / 12 : 0;
    r.fecha_balance = fb ? fb.toISOString().slice(0, 10) : null; r.fecha_valuacion = fb ? fv.toISOString().slice(0, 10) : null;
    if (fb && fv < fb) r.notas.push("La fecha de valuación es anterior al cierre del balance: el valor queda al cierre del balance.");
    if (r.anios_capitalizacion > 1) r.notas.push("Entre el cierre del balance y la fecha de valuación pasa más de un año: el primer año proyectado ya terminó y su flujo se trata como futuro. Conviene cargar un balance más reciente.");
    if (fin(s.medio_anio) && !s.fecha_balance) r.notas.push("Esta valuación se había guardado con el ajuste de medio año; ahora el valor se lleva desde el cierre del balance hasta la fecha de valuación.");
    const factor = Math.pow(1 + W, r.anios_capitalizacion);
    r.factor_fechas = factor; r.valor = r.valor_balance * factor; r.vp_terminal = r.vp_terminal_balance * factor;
    r.peso_terminal = r.valor ? r.vp_terminal / r.valor : null;
    r.deuda_neta = v.deuda_neta || 0; r.patrimonio = r.valor - r.deuda_neta; r.por_accion = r.patrimonio / v.acciones;
    r.ct_pct = pct * 100; r.lineas = LINEAS;
    return r;
  }

  function sensibilidad(v, waccs, gs, opc) {
    return waccs.map(w => gs.map(gl => { const x = JSON.parse(JSON.stringify(v)); x.supuestos.wacc = w; x.supuestos.g_lp = gl; const r = calcular(x, opc); return r.err ? null : r.por_accion; }));
  }

  /* Ayuda para el WACC (CAPM con riesgo país): Ke = rf + β·prima de mercado + riesgo país; WACC = E/(D+E)·Ke + D/(D+E)·Kd·(1 − t).
     En pesos corrientes se suma la devaluación esperada: WACC$ = (1 + WACC US$)·(1 + devaluación) − 1. */
  function wacc(a) {
    const req = ["rf", "beta", "prima", "riesgo_pais", "kd", "t", "deuda", "patrimonio"];
    for (const k of req) if (!fin(a[k])) return { err: "falta " + k };
    if (a.deuda < 0 || a.patrimonio < 0 || a.deuda + a.patrimonio <= 0) return { err: "la deuda y el patrimonio no pueden ser negativos y tienen que sumar más que cero" };
    // v41 (auditoría H11): mismos límites que el formulario principal
    if (a.t < 0 || a.t >= 100) return { err: "la tasa de Ganancias va de 0 a menos de 100%" };
    if (a.rf < -5 || a.rf > 100 || a.prima < 0 || a.prima > 50 || a.riesgo_pais < 0 || a.riesgo_pais > 100 || a.beta < -3 || a.beta > 5 || a.kd < 0 || a.kd > 300) return { err: "algún componente está fuera de rango (tasa libre de riesgo de −5 a 100%, prima de 0 a 50%, riesgo país de 0 a 100%, beta de −3 a 5 y costo de la deuda de 0 a 300%)" };
    if (a.moneda === "ARS" && fin(a.devaluacion) && (a.devaluacion <= -100 || a.devaluacion > 1000)) return { err: "la devaluación esperada va de más de −100% a 1.000% anual" };
    const ke = a.rf + a.beta * a.prima + a.riesgo_pais, wE = a.patrimonio / (a.deuda + a.patrimonio), wD = 1 - wE;
    const kdn = a.kd * (1 - a.t / 100), usd = wE * ke + wD * kdn;
    const out = { ke, kd_neto: kdn, peso_patrimonio: wE * 100, peso_deuda: wD * 100, wacc_usd: usd, wacc: usd };
    if (a.moneda === "ARS") { if (!fin(a.devaluacion)) return { err: "falta la devaluación esperada" }; out.wacc = ((1 + usd / 100) * (1 + a.devaluacion / 100) - 1) * 100; }
    return out;
  }

  /* Plantilla Excel modelo y lectura: hoja «Balance» con una fila por dato (código, concepto, monto) */
  const CAMPOS = [
    ["nombre", "Nombre de la empresa", "texto"], ["unidad", "Unidad de los montos (por ejemplo, millones de pesos)", "texto"],
    ["anio_base", "Año base (último balance cerrado)", "año"], ["ventas", "Ventas netas del año base", "monto"],
    ["costos", "Costos de operación del año base (sin amortizaciones)", "monto"], ["amort", "Amortizaciones del año base", "monto"],
    ["intereses", "Intereses financieros del año base", "monto"], ["impuesto", "Impuesto a las ganancias del año base", "monto"],
    ["capex", "Inversiones en bienes de uso del año base (opcional)", "monto"],
    ["ct", "Capital de trabajo del año base: activo corriente operativo − pasivo corriente operativo (opcional)", "monto"],
    ["ct_anterior", "Capital de trabajo del año anterior (opcional)", "monto"],
    ["deuda_neta", "Deuda financiera neta: préstamos − caja e inversiones (opcional)", "monto"], ["acciones", "Cantidad de acciones", "monto"]];
  function plantilla() {
    const X = ejemplo(), val = { nombre: "Mi empresa", unidad: "millones de pesos", anio_base: new Date().getFullYear() - 1 };
    const F = [[{ t: "Código", s: 2 }, { t: "Concepto", s: 2 }, { t: "Monto", s: 2 }]].concat(CAMPOS.map(([k, n]) => [k, n, val[k] != null ? val[k] : ""]));
    const I = [["Cómo completar la plantilla"], ["Completá la columna Monto con los datos del último balance cerrado, todos en la misma unidad. No cambies la columna Código."],
      ["Costos de operación: costo de ventas, gastos de comercialización y de administración, sin amortizaciones ni intereses."],
      ["Capital de trabajo: créditos por ventas + bienes de cambio + otros créditos operativos − deudas comerciales − otras deudas operativas. Con el del año anterior se calcula su variación en el año base; si falta, se toma cero."],
      ["Las tasas de crecimiento, el WACC y las tasas de Ganancias se cargan en la plataforma."],
      ["Ejemplo (Amadeus, millones de euros): ventas " + X.base.ventas + ", costos " + X.base.costos.toFixed(1) + ", amortizaciones " + X.base.amort + ", intereses " + X.base.intereses.toFixed(1) + ", impuesto " + X.base.impuesto + ", acciones " + X.acciones + "."]];
    return E.libroXlsx([["Balance", E.hojaXlsx(F, 70)], ["Instrucciones", E.hojaXlsx(I, 140)]]);
  }
  /* filas: matriz leída del Excel (E.filasDeXlsx) o del CSV; devuelve { valuacion, errores } */
  function desdeFilas(filas, formato) {
    const d = {}, errores = [];
    const num = (x, k) => { const r = E.leerNumero(x, formato || "es-AR", { guionVacio: true }); if (r.error) { errores.push(k + ": " + r.error); return NaN; } return r.v; };
    for (const f of filas || []) { const k = String(f[0] ?? "").trim(); if (CAMPOS.some(c => c[0] === k)) d[k] = f[2]; }
    const v = ejemplo(); v.nombre = String(d.nombre || "Empresa").slice(0, 80); v.unidad = String(d.unidad || "").slice(0, 40) || "millones de pesos"; v.moneda = /d[oó]lar|usd|us\$/i.test(v.unidad) ? "USD" : /euro/i.test(v.unidad) ? "EUR" : "ARS";
    const ab = num(d.anio_base, "anio_base"); v.anio_base = fin(ab) ? Math.round(ab) : null; if (ab == null) errores.push("anio_base: falta el año base");
    for (const k of ["ventas", "costos", "amort", "intereses", "impuesto", "capex", "ct", "ct_anterior"]) {
      const x = num(d[k], k); const opcional = ["capex", "ct", "ct_anterior"].includes(k);
      if (x == null || Number.isNaN(x)) { if (x == null && !opcional) errores.push(k + ": falta el monto"); v.base[k] = opcional ? (k === "capex" ? 0 : null) : null; } else v.base[k] = x;
    }
    const ac = num(d.acciones, "acciones"), dn = num(d.deuda_neta, "deuda_neta"); v.acciones = fin(ac) ? ac : null; if (ac == null) errores.push("acciones: falta la cantidad de acciones");
    v.deuda_neta = fin(dn) ? dn : 0;
    v.supuestos.ct_pct = fin(v.base.ct) && fin(v.base.ventas) && v.base.ventas ? Math.round(v.base.ct / v.base.ventas * 10000) / 100 : 0;
    v.supuestos.g_capex = v.supuestos.g_ventas;
    v.supuestos.fecha_balance = fin(v.anio_base) ? v.anio_base + "-12-31" : null; v.supuestos.fecha_valuacion = null;
    if (!errores.length) errores.push(...validar(v));
    return { valuacion: v, errores };
  }

  /* Excel con fórmulas: supuestos en la columna B y el cuadro desde la fila 22, con las mismas fórmulas que calcula la plataforma */
  function xlsx(v, r) {
    const s = v.supuestos, b = v.base, N = s.anios, col = j => { let t = ""; j++; while (j) { const q = (j - 1) % 26; t = String.fromCharCode(65 + q) + t; j = Math.floor((j - 1) / 26); } return t; };
    const SUP = [["Tasa de corto plazo de ventas", s.g_ventas / 100], ["Tasa de corto plazo de costos", s.g_costos / 100], ["Tasa de corto plazo de amortizaciones", s.g_amort / 100],
      ["Tasa de corto plazo de intereses", s.g_intereses / 100], ["Tasa de corto plazo de inversiones", s.g_capex / 100], ["Tasa de largo plazo", s.g_lp / 100], ["WACC", s.wacc / 100],
      ["Ganancias del año base (escudo)", s.t_base / 100], ["Ganancias del primer año", s.t1 / 100], ["Ganancias de los años siguientes", s.t / 100],
      ["Capital de trabajo (% de las ventas)", r.ct_pct / 100], ["Fecha de cierre del balance", r.fecha_balance || "sin fecha"], ["Fecha de valuación", r.fecha_valuacion || "sin fecha"],
      ["Años entre el balance y la valuación", r.anios_capitalizacion], ["Capital de trabajo del año base", fin(b.ct) ? b.ct : null],
      ["Capital de trabajo del año anterior", fin(b.ct_anterior) ? b.ct_anterior : null], ["Deuda financiera neta", v.deuda_neta || 0], ["Cantidad de acciones", v.acciones]];
    const R = {}; SUP.forEach((z, i) => { R[z[0]] = "$B$" + (i + 3); });
    const gv = R["Tasa de corto plazo de ventas"], W = R["WACC"], G = R["Tasa de largo plazo"], PCT = R["Capital de trabajo (% de las ventas)"];
    const filas = [[{ t: v.nombre + " · valuación por flujo de fondos descontados (" + v.unidad + ")", s: 2 }], [{ t: "Supuestos", s: 2 }, { t: "Valor", s: 2 }]].concat(SUP.map(z => [z[0], z[1] == null ? "" : z[1]]));
    while (filas.length < 21) filas.push([]);
    const F0 = 22, fila = {}; LINEAS.forEach(([k], i) => { fila[k] = F0 + 1 + i; });
    filas.push([{ t: "Concepto", s: 2 }].concat(r.columnas.map(t => ({ t, s: 2 }))));
    const c = t => col(1 + t), ref = (k, t) => c(t) + fila[k], T = N + 1;
    const crece = (k, g, x0) => t => t === 0 ? x0 : { f: ref(k, t - 1) + "*(1+" + (t <= N ? g : G) + ")" };   // el año N + 1 crece a la tasa de largo plazo
    const def = {
      ventas: crece("ventas", gv, b.ventas), costos: crece("costos", R["Tasa de corto plazo de costos"], b.costos), amort: crece("amort", R["Tasa de corto plazo de amortizaciones"], b.amort),
      intereses: crece("intereses", R["Tasa de corto plazo de intereses"], b.intereses), capex: crece("capex", R["Tasa de corto plazo de inversiones"], b.capex || 0),
      ebitda: t => ({ f: ref("ventas", t) + "-" + ref("costos", t) }), ebit: t => ({ f: ref("ebitda", t) + "-" + ref("amort", t) }), ebt: t => ({ f: ref("ebit", t) + "-" + ref("intereses", t) }),
      impuesto: t => t === 0 ? b.impuesto : { f: ref("ebt", t) + "*" + (t === 1 ? R["Ganancias del primer año"] : R["Ganancias de los años siguientes"]) },
      neto: t => ({ f: ref("ebt", t) + "-" + ref("impuesto", t) }), mas_amort: t => ({ f: ref("amort", t) }), mas_int: t => ({ f: ref("intereses", t) }),
      escudo: t => ({ f: ref("intereses", t) + "*" + (t === 0 ? R["Ganancias del año base (escudo)"] : t === 1 ? R["Ganancias del primer año"] : R["Ganancias de los años siguientes"]) }),
      dct: t => { const ct0 = "IF(ISNUMBER(" + R["Capital de trabajo del año base"] + ")," + R["Capital de trabajo del año base"] + "," + PCT + "*" + ref("ventas", 0) + ")";
        return t === 0 ? { f: "IF(ISNUMBER(" + R["Capital de trabajo del año anterior"] + ")," + ct0 + "-" + R["Capital de trabajo del año anterior"] + ",0)" }
          : t === 1 ? { f: PCT + "*" + ref("ventas", 1) + "-" + ct0 } : { f: PCT + "*(" + ref("ventas", t) + "-" + ref("ventas", t - 1) + ")" }; },
      flujo: t => ({ f: ref("neto", t) + "+" + ref("mas_amort", t) + "-" + ref("capex", t) + "-" + ref("dct", t) + "+" + ref("mas_int", t) + "-" + ref("escudo", t) })
    };
    LINEAS.forEach(([k, n]) => { filas.push([n].concat(r.columnas.map((_, t) => { const x = def[k](t); if (typeof x === "object") x.v = r.filas[k][t]; return x; }))); });
    const fv = fila.flujo + 2;
    filas.push([]);
    filas.push(["Valor terminal al cierre de " + r.columnas[N], { f: ref("flujo", T) + "/(" + W + "-" + G + ")", v: r.valor_terminal }]);
    filas.push(["Valor al cierre del balance", { f: "NPV(" + W + "," + c(1) + fila.flujo + ":" + c(N) + fila.flujo + ")+B" + fv + "/(1+" + W + ")^" + N, v: r.valor_balance }]);
    filas.push(["Valor a la fecha de valuación", { f: "B" + (fv + 1) + "*(1+" + W + ")^" + R["Años entre el balance y la valuación"], v: r.valor }]);
    filas.push(["Deuda financiera neta", { f: R["Deuda financiera neta"], v: r.deuda_neta }]);
    filas.push(["Valor del patrimonio", { f: "B" + (fv + 2) + "-B" + (fv + 3), v: r.patrimonio }]);
    filas.push(["Valor por acción", { f: "B" + (fv + 4) + "/" + R["Cantidad de acciones"], v: r.por_accion }]);
    filas.push([]); filas.push(["Flujo de fondos descontados estándar: la columna «" + r.columnas[T] + "» es el último año proyectado con todas las líneas creciendo a la tasa de largo plazo; el valor terminal es su flujo / (WACC − tasa de largo plazo) y se descuenta " + N + " períodos. El flujo del año base ya ocurrió y no se suma."]);
    return E.libroXlsx([["Valuación", E.hojaXlsx(filas, 44)]]);
  }

  E.valuacion = { VERSION: VER, LINEAS, CAMPOS, ejemplo, meses: (a, b) => meses(fecha(a), fecha(b)), validar, calcular, sensibilidad, wacc, plantilla, desdeFilas, xlsx };
})(typeof window !== "undefined" ? window : globalThis);
