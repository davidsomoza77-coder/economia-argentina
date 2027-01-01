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

  /* v52 (auditoría H04): el plazo entre dos fechas se mide en días efectivos sobre una base declarada, ACT/365: años = días / 365.
     Vale cero con la misma fecha, nunca es negativo para una fecha posterior y crece día a día (antes, 31/01 → 01/02 daba −0,07 meses).
     La misma fórmula va al Excel: (valuación − cierre) / 365. «meses» se conserva por compatibilidad: años × 12. */
  const BASE_DIAS = 365;
  /* v78 (auditoría técnica 04): cada flujo se cobra en el aniversario de calendario del cierre (el año t, el mismo día y mes t años
     después; un cierre al 29 de febrero cobra el 28 en los años no bisiestos, como FECHA.MES de Excel). El plazo se cuenta desde esas
     fechas efectivas (ver plazoCal). Antes el vencimiento se asociaba a bloques de 365 días y en los años
     bisiestos un cobro del 31/12 se daba por cobrado el 30/12. */
  /* plazo entre el cierre y una fecha posterior: aniversarios completos más la fracción del año en curso (días transcurridos desde el
     último aniversario sobre los días hasta el siguiente). En un año de 365 días es exactamente ACT/365; en uno que incluye un 29 de
     febrero divide por 366. Así el plazo vale un entero justo en cada fecha de cobro: el día anterior el flujo está pendiente y se
     descuenta, el mismo día ya se cobró («ex flujo») y el valor no salta por el año bisiesto. */
  const plazoCal = (fb, fv) => { if (!(fv > fb)) return 0; let n = fv.getUTCFullYear() - fb.getUTCFullYear(); while (n > 0 && aniversario(fb, n) > fv) n--; while (aniversario(fb, n + 1) <= fv) n++;
    const a = aniversario(fb, n), b = aniversario(fb, n + 1); return n + (fv - a) / (b - a); };
  const aniversario = (d, t) => { const y = d.getUTCFullYear() + t, m = d.getUTCMonth(), dd = d.getUTCDate(), ult = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m, Math.min(dd, ult))); };
  const anios = (a, b) => (Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()) - Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate())) / 864e5 / BASE_DIAS;
  const meses = (a, b) => anios(a, b) * 12;
  const serial = d => Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(1899, 11, 30)) / 864e5);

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
    // v81 (auditoría técnica v80, N01): el WACC vale solo en la moneda en que se cargó; si los montos cambiaron de moneda, no hay precio
    { const NOMB = { ARS: "pesos", USD: "dólares", EUR: "euros", OTRA: "otra moneda" }; if (fin(s.wacc) && s.wacc_moneda && v.moneda && s.wacc_moneda !== v.moneda) q("supuestos.wacc", "el WACC se cargó en " + (NOMB[s.wacc_moneda] || s.wacc_moneda) + " y los montos están en " + (NOMB[v.moneda] || v.moneda) + ": cargá una tasa en la moneda de los montos"); }
    if (fin(s.wacc) && fin(s.g_lp) && s.g_lp >= s.wacc) q("supuestos.g_lp", "la tasa de largo plazo tiene que ser menor que el WACC (si no, el valor terminal no existe)");
    for (const k of ["t_base", "t1", "t"]) if (!fin(s[k]) || s[k] < 0 || s[k] >= 100) q("supuestos." + k, "tasa de Ganancias en %, de 0 a menos de 100");
    if (s.ct_pct != null && (!fin(s.ct_pct) || s.ct_pct < -100 || s.ct_pct > 300)) q("supuestos.ct_pct", "capital de trabajo en % de las ventas, entre −100 y 300");
    for (const k of ["fecha_balance", "fecha_valuacion"]) if (s[k] != null && s[k] !== "" && !fecha(s[k])) q("supuestos." + k, "fecha inválida (día, mes y año)");
    // v78 (auditoría técnica 09): las columnas se rotulan con el año base y el descuento parte del cierre del balance: tienen que ser el mismo año
    if (fecha(s.fecha_balance) && fin(v.anio_base) && fecha(s.fecha_balance).getUTCFullYear() !== v.anio_base) q("anio_base", "el año base (" + v.anio_base + ") no coincide con el año del cierre del balance (" + s.fecha_balance.slice(8, 10) + "/" + s.fecha_balance.slice(5, 7) + "/" + s.fecha_balance.slice(0, 4) + "); las columnas se rotulan con el año del cierre, así que cambiá uno de los dos");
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
    // v52 (auditoría H05, criterio de la dirección): con resultado negativo no hay crédito fiscal inmediato. La pérdida se acumula como
    // quebranto y se compensa con las ganancias de los años siguientes. Se llevan dos cuentas: la de la empresa (sobre el resultado
    // antes de impuestos, con intereses) y la de la empresa sin deuda (sobre el EBIT), porque el flujo de fondos es el de la empresa
    // sin deuda: el escudo fiscal es la diferencia entre los dos impuestos, y vale intereses × tasa cuando no hay quebrantos.
    // El año de base del valor terminal (N + 1) es un año normal y perpetuo: no usa quebrantos (si los usara, el ahorro se repetiría
    // en todos los años de la perpetuidad) y con resultado negativo paga cero.
    // v53: los quebrantos vencen a los cinco años (ley de Ganancias): la pérdida del año s compensa ganancias de los años s + 1 a s + 5,
    // primero la más antigua. Matriz R[s][t]: lo que queda del quebranto del año s al cierre del año t (la misma que arma el Excel).
    const VENCE = 5;
    const pozo = X => {   // X[1..N]: resultado de cada año; devuelve el uso de quebrantos por año y la matriz de saldos
      const R = Array.from({ length: N + 1 }, () => Array(N + 1).fill(0)), uso = Array(N + 2).fill(0);
      for (let t = 1; t <= N; t++) {
        let disp = 0; for (let k = Math.max(1, t - VENCE); k < t; k++) disp += R[k][t - 1];
        uso[t] = Math.min(Math.max(0, X[t]), disp);
        let resto = uso[t];
        for (let k = Math.max(1, t - VENCE); k < t; k++) { const u = Math.min(R[k][t - 1], resto); resto -= u; R[k][t] = t - k >= VENCE ? 0 : R[k][t - 1] - u; }
        R[t][t] = Math.max(0, -X[t]);
      }
      return { uso, R, sobrante: R.reduce((a, fila) => a + fila[N], 0) };
    };
    for (let t = 0; t <= N + 1; t++) { F.ebitda[t] = F.ventas[t] - F.costos[t]; F.ebit[t] = F.ebitda[t] - F.amort[t]; F.ebt[t] = F.ebit[t] - F.intereses[t]; }
    const PL = pozo(F.ebt), PU = pozo(F.ebit);
    const A = r.aux = { uso_quebranto: PL.uso, uso_quebranto_sin_deuda: PU.uso, saldos: PL.R, saldos_sin_deuda: PU.R, impuesto_sin_deuda: [] };
    for (let t = 0; t <= N + 1; t++) {
      const tx = tasa(Math.min(t, 2));
      if (t === 0) { F.impuesto[0] = b.impuesto; A.impuesto_sin_deuda[0] = b.impuesto + F.intereses[0] * tx; F.escudo[0] = F.intereses[0] * tx; }
      else { const ul = t <= N ? PL.uso[t] : 0, uu = t <= N ? PU.uso[t] : 0;
        F.impuesto[t] = tx * Math.max(0, F.ebt[t] - ul); A.impuesto_sin_deuda[t] = tx * Math.max(0, F.ebit[t] - uu); F.escudo[t] = A.impuesto_sin_deuda[t] - F.impuesto[t]; }
      F.neto[t] = F.ebt[t] - F.impuesto[t]; F.mas_amort[t] = F.amort[t]; F.mas_int[t] = F.intereses[t];
    }
    const vencidos = [PL, PU].some(P => { for (let k = 1; k <= N; k++) for (let t = k + 1; t <= N; t++) if (t - k === VENCE && P.R[k][t - 1] > (P.uso[t] || 0) + 1e-9) return true; return false; });
    const Q = PL.sobrante, QU = PU.sobrante;
    if (F.ebt.slice(1, N + 1).some(x => x < 0) || F.ebit.slice(1, N + 1).some(x => x < 0)) r.notas.push("Hay años con resultado negativo: no pagan impuesto y la pérdida se compensa como quebranto con las ganancias de los años siguientes (sin crédito fiscal inmediato).");
    if (vencidos) r.notas.push("Algún quebranto venció sin compensarse: la ley de Ganancias permite usarlo durante los cinco años siguientes, y en la proyección vence igual.");
    if (Q > 0 || QU > 0) r.notas.push("Al final del horizonte quedan quebrantos sin compensar: no se cuentan en el valor terminal.");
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
    r.anios_capitalizacion = fb && fv && fv > fb ? plazoCal(fb, fv) : 0; r.base_dias = "ACT/ACT por aniversario";
    r.fecha_balance = fb ? fb.toISOString().slice(0, 10) : null; r.fecha_valuacion = fb ? fv.toISOString().slice(0, 10) : null;
    if (fb && fv < fb) r.notas.push("La fecha de valuación es anterior al cierre del balance: el valor queda al cierre del balance.");
    if (r.anios_capitalizacion > 1) r.notas.push("Entre el cierre del balance y la fecha de valuación pasa más de un año. Conviene cargar un balance más reciente.");
    if (fin(s.medio_anio) && !s.fecha_balance) r.notas.push("Esta valuación se había guardado con el ajuste de medio año; ahora el valor se lleva desde el cierre del balance hasta la fecha de valuación.");
    // v52 (auditoría H05, criterio de la dirección): por defecto se valúa el negocio sin los flujos ya devengados («ex flujo»): cada flujo
    // ocurre al cierre de su año y, a la fecha de valuación τ, se descuentan solo los pendientes, Σ F(t) / (1 + WACC)^(t − τ) con t > τ, más
    // la perpetuidad desde el primer año pendiente. Con τ = 0 es el valor al cierre. La opción «acumulada» mantiene el criterio anterior:
    // todo el valor al cierre capitalizado al WACC, como si los flujos devengados se hubieran retenido y reinvertido a esa tasa.
    const tau = r.anios_capitalizacion; r.convencion = s.convencion_fechas === "acumulada" ? "acumulada" : "ex_flujo";
    if (r.convencion === "acumulada") {
      const factor = Math.pow(1 + W, tau);
      r.factor_fechas = factor; r.valor = r.valor_balance * factor; r.vp_terminal = r.vp_terminal_balance * factor;
    } else {
      let ex = 0; for (let t = 1; t <= N; t++) if (t > tau) ex += F.flujo[t] / Math.pow(1 + W, t - tau);
      const k0 = Math.max(N + 1, Math.floor(tau) + 1);
      r.vp_terminal = F.flujo[N + 1] * Math.pow(1 + g, k0 - N - 1) / Math.pow(1 + W, k0 - tau) * (1 + W) / (W - g);
      r.valor = ex + r.vp_terminal; r.factor_fechas = r.valor_balance ? r.valor / r.valor_balance : null;
      r.fechas_cobro = fb ? Array.from({ length: N }, (_, i) => aniversario(fb, i + 1).toISOString().slice(0, 10)) : null;
      r.flujos_devengados = F.flujo.slice(1, N + 1).filter((_, i) => i + 1 <= tau).length;
      if (r.flujos_devengados) r.notas.push("Entre el cierre y la fecha de valuación ya se devengaron " + r.flujos_devengados + (r.flujos_devengados === 1 ? " flujo anual" : " flujos anuales") + ": no se cuentan en el valor (criterio «ex flujo»). Conciliá la caja y la deuda neta a la misma fecha.");
    }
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

  /* Excel con fórmulas: supuestos en la columna B y el cuadro debajo, con las mismas fórmulas que calcula la plataforma.
     v52 (auditoría H08): las fechas son fechas de Excel y el plazo se calcula de ellas (aniversarios del cierre, v78), así que cambiar una fecha cambia el valor;
     el valor a la fecha de valuación sigue el criterio elegido (ex flujo o acumulado); los impuestos llevan los quebrantos; el valor terminal
     solo existe con WACC mayor que la tasa de largo plazo, y unos controles al pie avisan si la hoja deja de coincidir con la plataforma. */
  function xlsx(v, r) {
    const s = v.supuestos, b = v.base, N = s.anios, col = j => { let t = ""; j++; while (j) { const q = (j - 1) % 26; t = String.fromCharCode(65 + q) + t; j = Math.floor((j - 1) / 26); } return t; };
    const fb = fecha(r.fecha_balance), fv = fecha(r.fecha_valuacion);
    const SUP = [["Tasa de corto plazo de ventas", s.g_ventas / 100], ["Tasa de corto plazo de costos", s.g_costos / 100], ["Tasa de corto plazo de amortizaciones", s.g_amort / 100],
      ["Tasa de corto plazo de intereses", s.g_intereses / 100], ["Tasa de corto plazo de inversiones", s.g_capex / 100], ["Tasa de largo plazo", s.g_lp / 100], ["WACC", s.wacc / 100],
      ["Ganancias del año base (escudo)", s.t_base / 100], ["Ganancias del primer año", s.t1 / 100], ["Ganancias de los años siguientes", s.t / 100],
      ["Capital de trabajo (% de las ventas)", r.ct_pct / 100], ["Fecha de cierre del balance", fb ? { d: serial(fb) } : "sin fecha"], ["Fecha de valuación", fv ? { d: serial(fv) } : "sin fecha"],
      ["Años entre el balance y la valuación (aniversarios y fracción del año)", null], ["Flujos ya devengados (escribí «ex flujo» o «acumulada»)", r.convencion === "acumulada" ? "acumulada" : "ex flujo"],
      ["Capital de trabajo del año base", fin(b.ct) ? b.ct : null], ["Capital de trabajo del año anterior", fin(b.ct_anterior) ? b.ct_anterior : null], ["Deuda financiera neta", v.deuda_neta || 0], ["Cantidad de acciones", v.acciones]];
    const R = {}; SUP.forEach((z, i) => { R[z[0]] = "$B$" + (i + 3); });
    const FB0 = R["Fecha de cierre del balance"], FV = R["Fecha de valuación"], TAU = R["Años entre el balance y la valuación (aniversarios y fracción del año)"], CONV = R["Flujos ya devengados (escribí «ex flujo» o «acumulada»)"];
    /* v81 (auditoría técnica v80, N03): el cierre efectivo sigue la regla de la plataforma. Si la celda está vacía, es el 31 de
       diciembre del año base; si tiene texto, no hay cierre válido (el precio queda sin número); si es una fecha, tiene que ser del
       año base, porque las columnas se rotulan con ese año. Antes, vacía o con texto, el plazo valía cero y se valuaba al año base. */
    const AB = fin(v.anio_base) ? v.anio_base : null;
    const FB = AB != null ? "IF(ISBLANK(" + FB0 + "),DATE(" + AB + ",12,31)," + FB0 + ")" : FB0;
    // v78 (auditoría técnica 04): aniversarios completos (FECHA.MES) más la fracción del año en curso, igual que la plataforma
    const NA_ = "(DATEDIF(" + FB + "," + FV + ",\"y\")+(EDATE(" + FB + ",12*(DATEDIF(" + FB + "," + FV + ",\"y\")+1))<=" + FV + "))";
    SUP[13][1] = { f: "IF(AND(ISNUMBER(" + FB + "),ISNUMBER(" + FV + ")),IF(" + FV + ">" + FB + "," + NA_ + "+(" + FV + "-EDATE(" + FB + ",12*" + NA_ + "))/(EDATE(" + FB + ",12*(" + NA_ + "+1))-EDATE(" + FB + ",12*" + NA_ + ")),0),0)", v: r.anios_capitalizacion };
    const gv = R["Tasa de corto plazo de ventas"], W = R["WACC"], G = R["Tasa de largo plazo"], PCT = R["Capital de trabajo (% de las ventas)"];
    const filas = [[{ t: v.nombre + " · valuación por flujo de fondos descontados (" + v.unidad + ")", s: 2 }], [{ t: "Supuestos", s: 2 }, { t: "Valor", s: 2 }]].concat(SUP.map(z => [z[0], z[1] == null ? "" : z[1]]));
    const F0 = SUP.length + 5; while (filas.length < F0 - 1) filas.push([]);
    const fila = {}; LINEAS.forEach(([k], i) => { fila[k] = F0 + 1 + i; });
    const QS = k => Array.from({ length: N }, (_, i) => k + (i + 1));
    const AUX = ["periodo", "uso"].concat(QS("q"), ["imp_sd", "uso_sd"], QS("qs")); AUX.forEach((k, i) => { fila[k] = F0 + LINEAS.length + 2 + i; });
    filas.push([{ t: "Concepto", s: 2 }].concat(r.columnas.map(t => ({ t, s: 2 }))));
    const c = t => col(1 + t), ref = (k, t) => c(t) + fila[k], T = N + 1;
    const tasaRef = t => t === 0 ? R["Ganancias del año base (escudo)"] : t === 1 ? R["Ganancias del primer año"] : R["Ganancias de los años siguientes"];
    const crece = (k, g, x0) => t => t === 0 ? x0 : { f: ref(k, t - 1) + "*(1+" + (t <= N ? g : G) + ")" };   // el año N + 1 crece a la tasa de largo plazo
    const def = {
      ventas: crece("ventas", gv, b.ventas), costos: crece("costos", R["Tasa de corto plazo de costos"], b.costos), amort: crece("amort", R["Tasa de corto plazo de amortizaciones"], b.amort),
      intereses: crece("intereses", R["Tasa de corto plazo de intereses"], b.intereses), capex: crece("capex", R["Tasa de corto plazo de inversiones"], b.capex || 0),
      ebitda: t => ({ f: ref("ventas", t) + "-" + ref("costos", t) }), ebit: t => ({ f: ref("ebitda", t) + "-" + ref("amort", t) }), ebt: t => ({ f: ref("ebit", t) + "-" + ref("intereses", t) }),
      // con quebrantos: se paga sobre el resultado menos el quebranto acumulado hasta el año anterior; el año N + 1 no usa quebrantos
      impuesto: t => t === 0 ? b.impuesto : { f: tasaRef(t) + "*MAX(0," + ref("ebt", t) + (t <= N ? "-" + ref("uso", t) : "") + ")" },
      neto: t => ({ f: ref("ebt", t) + "-" + ref("impuesto", t) }), mas_amort: t => ({ f: ref("amort", t) }), mas_int: t => ({ f: ref("intereses", t) }),
      escudo: t => t === 0 ? { f: ref("intereses", 0) + "*" + tasaRef(0) } : { f: ref("imp_sd", t) + "-" + ref("impuesto", t) },
      dct: t => { const ct0 = "IF(ISNUMBER(" + R["Capital de trabajo del año base"] + ")," + R["Capital de trabajo del año base"] + "," + PCT + "*" + ref("ventas", 0) + ")";
        return t === 0 ? { f: "IF(ISNUMBER(" + R["Capital de trabajo del año anterior"] + ")," + ct0 + "-" + R["Capital de trabajo del año anterior"] + ",0)" }
          : t === 1 ? { f: PCT + "*" + ref("ventas", 1) + "-" + ct0 } : { f: PCT + "*(" + ref("ventas", t) + "-" + ref("ventas", t - 1) + ")" }; },
      flujo: t => ({ f: ref("neto", t) + "+" + ref("mas_amort", t) + "-" + ref("capex", t) + "-" + ref("dct", t) + "+" + ref("mas_int", t) + "-" + ref("escudo", t) })
    };
    LINEAS.forEach(([k, n]) => { filas.push([n].concat(r.columnas.map((_, t) => { const x = def[k](t); if (typeof x === "object") x.v = r.filas[k][t]; return x; }))); });
    filas.push([{ t: "Cálculos auxiliares", s: 2 }]);
    const A = r.aux;
    filas.push(["Período (años desde el cierre del balance)"].concat(r.columnas.map((_, t) => t)));
    // quebrantos con vencimiento a cinco años, el más antiguo primero: uso de cada año y saldo de cada quebranto por año de origen
    const pozoXl = (X, uso, q, usoV, R) => {
      const suma = (t, k0, k1) => k1 < k0 ? "0" : "SUM(" + c(t) + fila[q + k0] + ":" + c(t) + fila[q + k1] + ")";
      filas.push([uso === "uso" ? "Uso de quebrantos de la empresa" : "Uso de quebrantos de la empresa sin deuda"].concat(r.columnas.map((_, t) => t === 0 || t > N ? 0 : t === 1 ? { f: "0", v: usoV[1] } : { f: "MIN(MAX(0," + ref(X, t) + ")," + suma(t - 1, Math.max(1, t - 5), t - 1) + ")", v: usoV[t] })));
      for (let k = 1; k <= N; k++) filas.push(["Quebranto de " + r.columnas[k] + " pendiente" + (uso === "uso" ? "" : " (sin deuda)")].concat(r.columnas.map((_, t) => t === 0 || t > N || t < k ? 0
        : t === k ? { f: "MAX(0,-" + ref(X, k) + ")", v: R[k][t] }
        : { f: t - k >= 5 ? "0" : "MAX(0," + c(t - 1) + fila[q + k] + "-MAX(0," + ref(uso, t) + "-" + suma(t - 1, Math.max(1, t - 5), k - 1) + "))", v: R[k][t] })));
    };
    pozoXl("ebt", "uso", "q", A.uso_quebranto, A.saldos);
    filas.push(["Impuesto de la empresa sin deuda (sobre el EBIT)"].concat(r.columnas.map((_, t) => ({ f: t === 0 ? ref("impuesto", 0) + "+" + ref("intereses", 0) + "*" + tasaRef(0) : tasaRef(t) + "*MAX(0," + ref("ebit", t) + (t <= N ? "-" + ref("uso_sd", t) : "") + ")", v: A.impuesto_sin_deuda[t] }))));
    pozoXl("ebit", "uso_sd", "qs", A.uso_quebranto_sin_deuda, A.saldos_sin_deuda);
    const fv0 = fila["qs" + N] + 2;
    filas.push([]);
    const rng = k => c(1) + fila[k] + ":" + c(N) + fila[k], K0 = "MAX(" + (N + 1) + ",INT(" + TAU + ")+1)";
    /* v79 (auditoría técnica v78, R04): las mismas validaciones que la plataforma. Tasas de corto plazo numéricas, mayores que −100%
       y hasta 500%; WACC mayor que 0 y hasta 500%; tasa de largo plazo mayor que −100% y menor que el WACC; Ganancias de 0 a menos
       de 100%; capital de trabajo entre −100% y 300%; con fecha de cierre, una fecha de valuación igual o posterior; el criterio
       «ex flujo» o «acumulada». Una celda vacía no cuenta como cero. Si algo falla, el valor terminal, los valores, el patrimonio y
       el precio quedan sin número y el control dice qué revisar. */
    const TASAS = ["Tasa de corto plazo de ventas", "Tasa de corto plazo de costos", "Tasa de corto plazo de amortizaciones", "Tasa de corto plazo de intereses", "Tasa de corto plazo de inversiones"].map(k => R[k]);
    const IMP = ["Ganancias del año base (escudo)", "Ganancias del primer año", "Ganancias de los años siguientes"].map(k => R[k]);
    const okTasas = "AND(" + TASAS.map(x => "ISNUMBER(" + x + ")").join(",") + ")", rTasas = "AND(" + TASAS.map(x => x + ">-1," + x + "<=5").join(",") + ")";
    const okImp = "AND(" + IMP.map(x => "ISNUMBER(" + x + ")").join(",") + ")", rImp = "AND(" + IMP.map(x => x + ">=0," + x + "<1").join(",") + ")";
    const okW = "AND(ISNUMBER(" + W + "),ISNUMBER(" + G + "))", rW = "AND(" + W + ">0," + W + "<=5," + G + ">-1," + G + "<" + W + ")";
    // cierre: vacío (se toma el 31/12 del año base) o una fecha del año base; la valuación, una fecha igual o posterior
    const fbOk = AB != null ? "OR(ISBLANK(" + FB0 + "),ISNUMBER(" + FB0 + "))" : "ISNUMBER(" + FB0 + ")";
    const okF = AB != null ? "IF(" + fbOk + ",IF(ISNUMBER(" + FV + "),AND(YEAR(" + FB + ")=" + AB + "," + FV + ">=" + FB + "),FALSE),FALSE)"
      : "IF(ISNUMBER(" + FB0 + "),AND(ISNUMBER(" + FV + ")," + FV + ">=" + FB0 + "),TRUE)";
    /* v81 (N02): los montos del año base son obligatorios y tienen que ser números: una celda vacía no es cero (un cero escrito
       en costos sí vale). Las ventas, positivas. */
    const B0 = k => "$B$" + fila[k], BASE_OB = [["ventas", "las ventas"], ["costos", "los costos de operación"], ["amort", "las amortizaciones"], ["intereses", "los intereses"], ["impuesto", "el impuesto a las ganancias"]];
    const okBase = "AND(" + BASE_OB.map(([k]) => "ISNUMBER(" + B0(k) + ")").join(",") + ")";
    const motBase = fin_ => BASE_OB.reduceRight((acc, [k, n]) => "IF(NOT(ISNUMBER(" + B0(k) + ")),\"revisar: falta " + n + " del año base (celda " + B0(k).replace(/\$/g, "") + "; una celda vacía no es cero)\"," + acc + ")", "IF(" + B0("ventas") + "<=0,\"revisar: las ventas del año base tienen que ser positivas (celda " + B0("ventas").replace(/\$/g, "") + ")\"," + fin_ + ")");
    const motF = AB != null ? "IF(NOT(" + fbOk + "),\"revisar: el cierre del balance (" + FB0.replace(/\$/g, "") + ") no es una fecha; dejalo vacío para usar el 31/12/" + AB + "\",IF(YEAR(" + FB + ")<>" + AB + ",\"revisar: el cierre del balance no es del año base (" + AB + "), que rotula las columnas\",IF(NOT(ISNUMBER(" + FV + ")),\"revisar: la fecha de valuación falta o no es una fecha\",IF(" + FV + "<" + FB + ",\"revisar: la fecha de valuación es anterior al cierre\",\"correcto\"))))"
      : "IF(NOT(" + okF + "),\"revisar: la fecha de valuación falta, no es una fecha o es anterior al cierre\",\"correcto\")";
    const okC = "OR(" + CONV + "=\"ex flujo\"," + CONV + "=\"acumulada\")", okPct = "AND(ISNUMBER(" + PCT + ")," + PCT + ">=-1," + PCT + "<=3)";
    // las condiciones de rango se evalúan solo si las celdas son números (IF anidado: Excel y LibreOffice no cortan AND)
    const OK = "IF(AND(" + okTasas + "," + okImp + "," + okW + "," + okPct + "," + okBase + "),AND(" + rTasas + "," + rImp + "," + rW + "," + okF + "," + okC + "," + B0("ventas") + ">0),FALSE)";
    const MOTIVO0 = "IF(NOT(" + okW + "),\"revisar: falta el WACC o la tasa de largo plazo (una celda vacía no es cero)\",IF(OR(" + W + "<=0," + W + ">5),\"revisar: el WACC tiene que ser mayor que 0 y hasta 500%\",IF(" + G + "<=-1,\"revisar: la tasa de largo plazo tiene que ser mayor que −100%\",IF(" + G + ">=" + W + ",\"revisar: el valor terminal no existe con WACC menor o igual que la tasa de largo plazo\",IF(NOT(" + okTasas + "),\"revisar: falta una tasa de corto plazo\",IF(NOT(" + rTasas + "),\"revisar: las tasas de corto plazo van de más de −100% a 500%\",IF(NOT(" + okImp + "),\"revisar: falta una tasa de Ganancias\",IF(NOT(" + rImp + "),\"revisar: las tasas de Ganancias van de 0 a menos de 100%\",IF(NOT(" + okPct + "),\"revisar: el capital de trabajo va de −100% a 300% de las ventas\",IF(NOT(" + okC + "),\"revisar: escribí «ex flujo» o «acumulada»\"," + motF + ")))))))))";
    const MOTIVO = motBase(MOTIVO0);
    filas.push(["Valor terminal al cierre de " + r.columnas[N], { f: "IF(" + OK + "," + ref("flujo", T) + "/(" + W + "-" + G + "),NA())", v: r.valor_terminal }]);
    filas.push(["Valor al cierre del balance", { f: "IF(" + OK + ",NPV(" + W + "," + rng("flujo") + ")+B" + fv0 + "/(1+" + W + ")^" + N + ",NA())", v: r.valor_balance }]);
    filas.push(["Valor a la fecha de valuación", { f: "IF(NOT(" + OK + "),NA(),IF(" + CONV + "=\"acumulada\",B" + (fv0 + 1) + "*(1+" + W + ")^" + TAU + ",SUMPRODUCT((" + rng("periodo") + ">" + TAU + ")*" + rng("flujo") + "/(1+" + W + ")^(" + rng("periodo") + "-" + TAU + "))+" + ref("flujo", T) + "*(1+" + G + ")^(" + K0 + "-" + (N + 1) + ")/(1+" + W + ")^(" + K0 + "-" + TAU + ")*(1+" + W + ")/(" + W + "-" + G + ")))", v: r.valor }]);
    filas.push(["Deuda financiera neta", { f: R["Deuda financiera neta"], v: r.deuda_neta }]);
    filas.push(["Valor del patrimonio", { f: "B" + (fv0 + 2) + "-B" + (fv0 + 3), v: r.patrimonio }]);
    filas.push(["Valor por acción", { f: "IF(ISNUMBER(" + R["Cantidad de acciones"] + "),IF(" + R["Cantidad de acciones"] + ">0,B" + (fv0 + 4) + "/" + R["Cantidad de acciones"] + ",NA()),NA())", v: r.por_accion }]);
    filas.push([]);
    filas.push([{ t: "Controles", s: 2 }]);
    filas.push(["Supuestos y fechas dentro de los rangos de la plataforma", { f: MOTIVO }]);
    filas.push(["Cantidad de acciones positiva", { f: "IF(ISNUMBER(" + R["Cantidad de acciones"] + "),IF(" + R["Cantidad de acciones"] + ">0,\"correcto\",\"revisar: la cantidad de acciones tiene que ser positiva\"),\"revisar: falta la cantidad de acciones o no es un número\")" }]);
    filas.push(["Fechas: cierre del año base y valuación igual o posterior", { f: motF }]);
    filas.push(["Moneda de los flujos y del WACC", v.moneda === "OTRA" ? "otra moneda" : v.moneda || "sin moneda"]);
    filas.push(["Origen del WACC", origenWacc(v)]);
    filas.push(["Valor por acción igual al de la plataforma (" + (Math.round(r.por_accion * 100) / 100).toLocaleString("es-AR") + ")", { f: "IF(ISERROR(B" + (fv0 + 5) + "),\"sin valor: revisá los controles de arriba\",IF(ABS(B" + (fv0 + 5) + "-" + r.por_accion + ")<=1E-6*MAX(1,ABS(" + r.por_accion + ")),\"coincide\",\"cambió respecto de la plataforma: editaste supuestos en la hoja\"))" }]);
    filas.push([]); filas.push(["Flujo de fondos descontados estándar: la columna «" + r.columnas[T] + "» es el último año proyectado con todas las líneas creciendo a la tasa de largo plazo; el valor terminal es su flujo / (WACC − tasa de largo plazo) y se descuenta " + N + " períodos. El flujo del año base ya ocurrió y no se suma. Cada flujo ocurre al cierre de su año; con «ex flujo», a la fecha de valuación se descuentan solo los pendientes. Los años con resultado negativo no pagan impuesto y su pérdida se compensa después como quebranto, durante los cinco años siguientes y primero la más antigua."]);
    return E.libroXlsx([["Valuación", E.hojaXlsx(filas, 44)]]);
  }

  /* v79 (auditoría técnica v78, R01): de dónde salió el WACC. Solo se informa si la tasa vigente es la que cargó la calculadora. */
  function origenWacc(v) {
    const o = v.wacc_origen, w = v.supuestos && v.supuestos.wacc, NOM = { ARS: "pesos corrientes", USD: "dólares", EUR: "euros", OTRA: "otra moneda (la de los montos)" };
    const mon = "Flujos y WACC en " + (NOM[v.moneda] || v.moneda || "la moneda de la valuación");
    if (!o || !fin(w) || Math.abs(o.valor - w) > 1e-9 || o.moneda !== v.moneda) return mon + ". WACC cargado como supuesto.";
    const ins = [o.insumos && o.insumos.rf ? "tasa libre de riesgo de " + o.insumos.rf : "", o.insumos && o.insumos.rp ? "riesgo país de " + o.insumos.rp : ""].filter(Boolean).join(" y ");
    const fb = v.supuestos.fecha_balance ? v.supuestos.fecha_balance.split("-").reverse().join("/") : null;
    return mon + ". WACC calculado el " + o.calculado.split("-").reverse().join("/") + " con la calculadora (CAPM con riesgo país), en " + NOM[o.moneda] + (ins ? ", con " + ins : "") + (fb ? "; el cierre del balance es del " + fb + ", así que los insumos de mercado pueden no corresponder a esa fecha" : "") + ".";
  }
  /* v52: Informe de Valuación en PDF, con la carátula y la cabecera de los informes; las mismas cifras que la pantalla y el Excel */
  function pdf(v, r, sens) {
    const n1 = x => fin(x) ? x.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "–", n2 = x => fin(x) ? x.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "–";
    const s = v.supuestos, N = s.anios, fd = d => d ? d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "sin fecha";
    // v52: el valor final de la empresa, destacado al comienzo; el patrimonio, la deuda, el valor por acción y el peso del terminal, al lado
    const bloques = [{ destacado: { titulo: "Valor de la empresa al " + fd(r.fecha_valuacion), valor: n1(r.valor), nota: "En " + v.unidad + " · WACC " + n2(s.wacc) + "%",
        items: [["Deuda financiera neta", n1(r.deuda_neta)], ["Valor del patrimonio", n1(r.patrimonio)], ["Valor por acción", n2(r.por_accion)], ["Peso del valor terminal", fin(r.peso_terminal) ? n1(r.peso_terminal * 100) + "%" : "–"]] } },
      { p: "Montos en " + v.unidad + ". Cierre del balance: " + fd(r.fecha_balance) + "; fecha de valuación: " + fd(r.fecha_valuacion) + " (" + n2(r.anios_capitalizacion) + " años; cada flujo se cobra en el aniversario del cierre). Criterio para los flujos ya devengados: " + (r.convencion === "acumulada" ? "se suman reinvertidos al WACC (riqueza acumulada)" : "se descuentan solo los pendientes (ex flujo)") + "." },
      { h: "Supuestos" }, { p: origenWacc(v) }, { tabla: { cols: ["Supuesto", "Valor"], anchos: [300, 203], filas: [["Ventas, costos, amortizaciones, intereses e inversiones (% anual)", [s.g_ventas, s.g_costos, s.g_amort, s.g_intereses, s.g_capex].map(n2).join(" · ")], ["Tasa de largo plazo (%)", n2(s.g_lp)], ["WACC (%)", n2(s.wacc)], ["Ganancias: año base, primer año y siguientes (%)", [s.t_base, s.t1, s.t].map(n2).join(" · ")], ["Capital de trabajo (% de las ventas)", n2(r.ct_pct)], ["Años proyectados", String(N)], ["Cantidad de acciones", n1(v.acciones)]] } },
      { h: "Flujo de fondos" }, { tabla: { cols: ["Concepto"].concat(r.columnas.map(c => String(c).replace(/ \(.*/, ""))), filas: r.lineas.map(([k, nm]) => [nm].concat(r.filas[k].map(n1))) } },
      { p: "Valor terminal al cierre de " + r.columnas[N] + ": " + n1(r.valor_terminal) + " (flujo del año siguiente / (WACC − tasa de largo plazo)). Valor al cierre del balance: " + n1(r.valor_balance) + "." }];
    if (r.notas.length) bloques.push({ h: "Notas" }, { vinetas: r.notas });
    if (sens) bloques.push({ h: "Sensibilidad del valor por acción" }, { tabla: { cols: ["WACC \\ largo plazo"].concat(sens.gs.map(g => n2(g) + "%")), filas: sens.ws.map((w, i) => [n2(w) + "%"].concat(sens.S[i].map(x => x == null ? "–" : n2(x)))) } });
    bloques.push({ h: "Alcance" }, { p: "Valuación por flujo de fondos descontados con los supuestos cargados. No es una recomendación de inversión. Los datos de la empresa se procesaron en el navegador y no se enviaron a ningún servidor." });
    return E.pdfSimple({ titulo: "Informe de Valuación", generado: new Date().toISOString(), fechaDatos: r.fecha_valuacion || r.fecha_balance || null, rotuloFecha: "Valuación al", subtitulo: v.nombre + " · valuación al " + fd(r.fecha_valuacion), pie: "Valuación por flujo de fondos descontados · " + VER, bloques });
  }

  E.valuacion = { VERSION: VER, LINEAS, CAMPOS, ejemplo, BASE_DIAS, anios: (a, b) => anios(fecha(a), fecha(b)), meses: (a, b) => meses(fecha(a), fecha(b)), validar, calcular, sensibilidad, wacc, plantilla, desdeFilas, xlsx, pdf };
})(typeof window !== "undefined" ? window : globalThis);
