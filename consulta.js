/* v40 (Etapa 10) · Asistente de consulta rápida, sin IA.
   Reconoce la intención de la pregunta con reglas (saludo, ayuda, indicadores, dólar del día, definiciones, calculadoras,
   expectativas y pedidos que se hacen en otra herramienta) y responde con los datos de la plataforma en una o dos oraciones,
   con la cifra que entiende cualquiera (variaciones en lugar de índices), fuente y fecha. Si no sabe, lo dice y ofrece buscar.
   Función pura: recibe el texto y el contexto (series, pobreza, dólar del día, riesgo país, REM y futuros) y devuelve
   { texto, fuente, acciones, sugerencias, intencion }. No usa eval, no consulta la red y no guarda nada. */
(function (root) {
  "use strict";
  const E = root.ECO; if (!E) return;
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const ORD = ["primer", "segundo", "tercer", "cuarto"];
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿?¡!,;:()"«»]/g, " ").replace(/\s+/g, " ").trim();
  const fmt = (v, d = 1) => new Intl.NumberFormat("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  const fmt0 = v => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(v);
  const abs = (v, d) => fmt(Math.abs(v), d);
  const mesTxt = t => MESES[((t % 12) + 12) % 12] + " de " + Math.floor(t / 12);
  const trimTxt = t => ORD[Math.floor((((t % 12) + 12) % 12) / 3)] + " trimestre de " + Math.floor(t / 12);
  const dmy = f => String(f || "").slice(0, 10).split("-").reverse().join("/");
  const lista = a => a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " y " + a[a.length - 1];
  const fmtN = v => Number.isInteger(v) ? fmt0(v) : fmt(v, Math.abs(v * 10 % 1) > 1e-9 ? 2 : 1);
  const verbo = (v, sube = "creció", baja = "cayó", d = 1) => Math.abs(v) < 0.05 ? "se mantuvo sin cambios" : (v > 0 ? sube : baja) + " " + abs(v, d) + "%";

  function datos(ctx, per) {
    const SR = ctx.SR, lo = per ? per.desde : -Infinity, hi = per ? per.hasta : Infinity;
    const ult = k => { const s = SR && SR.S[k]; if (!s) return null; for (let i = s.v.length - 1; i >= 0; i--) { const t = SR.idx[i]; if (t > hi) continue; if (t < lo) return null; if (s.v[i] != null && Number.isFinite(s.v[i])) return { i, v: s.v[i], t, s }; } return null; };
    const en = (k, t) => { const s = SR && SR.S[k]; if (!s) return null; const i = SR.idx.indexOf(t); return i >= 0 && s.v[i] != null && Number.isFinite(s.v[i]) ? s.v[i] : null; };
    const fuente = k => { const s = SR && SR.S[k]; if (!s) return ""; const src = s.src || {}; const f = src.fuente || (Array.isArray(s.dep) && s.dep.length && SR.S[s.dep[0]] && (SR.S[s.dep[0]].src || {}).fuente) || ""; return String(f).replace(/\s*\(.*$/, "").replace(/^Instituto Nacional de Estad[ií]stica y Censos$/, "INDEC").replace(/, API de estad[ií]sticas.*$/, "").replace(/^datosgob$/, "datos.gob.ar"); };
    return { ult, en, fuente, SR };
  }
  const R = (texto, o) => Object.assign({ texto, fuente: "", acciones: [], sugerencias: [], intencion: "" }, o || {});

  /* ---------- definiciones ---------- */
  const GLOSARIO = [
    [/\bemae\b|estimador mensual/, "emae", "El EMAE (Estimador Mensual de Actividad Económica) es el indicador del INDEC que anticipa mes a mes cómo evoluciona el PIB. Se mira sobre todo su variación interanual y, en la serie sin estacionalidad, la variación contra el mes anterior."],
    [/riesgo pais|\bembi\b/, "riesgo", "El riesgo país (EMBI, de JP Morgan) mide cuánto más rinden los bonos argentinos en dólares que los del Tesoro de EE. UU. Se expresa en puntos básicos: 800 puntos son 8 puntos porcentuales de tasa extra."],
    [/brecha/, "brecha", "La brecha cambiaria es cuánto más caro está un dólar financiero o paralelo (MEP, contado con liquidación o blue) que el oficial, en porcentaje."],
    [/\btna\b|tasa nominal/, "tna", "La TNA (tasa nominal anual) es la tasa que anuncian los bancos sin contar la reinversión de intereses. La TEA (tasa efectiva anual) sí la cuenta: con una TNA de 30% a 30 días, la TEA es cerca de 34,5%."],
    [/\btea\b|tasa efectiva/, "tea", "La TEA (tasa efectiva anual) es lo que rinde una colocación en un año si se reinvierten los intereses en cada plazo. Siempre es mayor o igual que la TNA."],
    [/nucleo|core/, "nucleo", "La inflación núcleo es la inflación sin los precios estacionales (como frutas, verduras y ropa) ni los regulados (como tarifas y combustibles). Muestra la tendencia de fondo de los precios."],
    [/\brem\b|relevamiento de expectativas/, "rem", "El REM (Relevamiento de Expectativas de Mercado) es una encuesta mensual del BCRA a consultoras y bancos sobre inflación, dólar, tasas y actividad. Se usa la mediana de las respuestas."],
    [/canasta basica|\bcbt\b|\bcba\b/, "canasta", "La canasta básica total (CBT) es el ingreso mínimo para cubrir alimentos, ropa, transporte, salud y otros gastos; quien vive en un hogar con ingresos por debajo de ella es pobre. La canasta básica alimentaria (CBA) solo cubre alimentos y marca la indigencia."],
    [/pobreza|indigencia/, "pobreza_def", "La pobreza mide el porcentaje de personas que viven en hogares cuyos ingresos no alcanzan la canasta básica total. La indigencia, el de quienes no cubren ni la canasta alimentaria. Se calculan con la Encuesta Permanente de Hogares (EPH) del INDEC."],
    [/\bipc\b|indice de precios/, "ipc", "El IPC (Índice de Precios al Consumidor) del INDEC mide cómo cambian los precios de una canasta de bienes y servicios que consumen los hogares. Su variación es la inflación."],
    [/\bmep\b|dolar bolsa/, "mep", "El dólar MEP (o dólar bolsa) es el que surge de comprar un bono en pesos y venderlo en dólares en el mercado local. Es legal y queda depositado en una cuenta en el país."],
    [/contado con liqui|\bccl\b/, "ccl", "El contado con liquidación (CCL) es el dólar que surge de comprar un bono o acción en pesos y venderlo en dólares en el exterior. Es el que usan las empresas para girar divisas afuera."],
    [/\bblue\b|paralelo|informal/, "blue", "El dólar blue es el que se compra y vende en el mercado informal, fuera de bancos y casas de cambio autorizadas."],
    [/reservas/, "reservas_def", "Las reservas internacionales son los activos en moneda extranjera y oro que tiene el BCRA. Las brutas incluyen todo; las netas descuentan deudas de corto plazo, encajes y swaps."],
    [/base monetaria/, "base_def", "La base monetaria es el dinero que emite el BCRA: billetes y monedas en circulación más los depósitos de los bancos en el Banco Central."],
    [/badlar/, "badlar", "La BADLAR es la tasa que pagan los bancos por plazos fijos de más de un millón de pesos a 30 a 35 días. Se usa como referencia para préstamos y bonos."],
    [/tamar/, "tamar", "La TAMAR es la tasa que pagan los bancos por plazos fijos de más de mil millones de pesos. Reemplaza a la BADLAR como referencia para muchos instrumentos."],
    [/desocupacion|desempleo/, "desoc_def", "La tasa de desocupación es el porcentaje de personas que buscan trabajo y no lo consiguen, sobre el total de la población económicamente activa. La mide el INDEC con la EPH en los 31 aglomerados urbanos."],
    [/\bpbi\b|\bpib\b|producto bruto/, "pib_def", "El PIB (producto interno bruto) es el valor de todos los bienes y servicios finales que produce el país en un período. Para ver si la economía crece se mira el PIB real, es decir, descontada la inflación."],
    [/tipo de cambio real|\bitcrm\b/, "tcr_def", "El tipo de cambio real multilateral compara el dólar con los precios de Argentina y de sus socios comerciales. Si sube, el país se abarata frente al mundo; si baja, se encarece."],
    [/inflacion/, "inflacion_def", "La inflación es el aumento general y sostenido de los precios. En Argentina se mide con el IPC del INDEC: la mensual compara con el mes anterior y la interanual con el mismo mes del año anterior."],
    [/dolar futuro|futuros/, "futuro_def", "El dólar futuro es el precio al que se pacta hoy comprar o vender dólares en una fecha futura, en A3 Mercados (ex ROFEX). Refleja expectativas de devaluación y también una prima por cobertura."]
  ];

  /* ---------- números en el texto ---------- */
  const numero = s => { const t = String(s).replace(/\$/g, ""); const m = t.match(/([-−–]\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/); if (!m) return null; const neg = !!m[1]; m[1] = m[2]; let x = m[1]; x = /\.\d{3}(\.|,|$)/.test(x) && !/^\d+\.\d{1,2}$/.test(x) ? x.replace(/\./g, "").replace(",", ".") : x.replace(",", "."); let v = Number(x); const resto = t.slice(m.index + m[0].length, m.index + m[0].length + 12); if (/^\s*(mil\b|k\b)/i.test(resto)) v *= 1e3; else if (/^\s*(millon|millones|palo|palos)/i.test(resto)) v *= 1e6; if (neg) v = -v; return Number.isFinite(v) ? v : null; };
  // v41 (auditoría H08): un mes sin año toma el año del mes siguiente que lo tenga («entre enero y marzo de 2025»)
  const mesDe = q => { const re = new RegExp("\\b(" + MESES.join("|") + "|setiembre)\\b(?:\\s*(?:de|del)?\\s*((?:19|20)\\d\\d))?", "g"); const raw = []; let m; while ((m = re.exec(q))) raw.push([m[1] === "setiembre" ? 8 : MESES.indexOf(m[1]), m[2] ? +m[2] : null]);
    for (let i = raw.length - 1; i >= 0; i--) if (raw[i][1] == null) { const sig = raw.slice(i + 1).find(x => x[1] != null); if (sig) raw[i][1] = sig[1]; }
    return raw.filter(x => x[1] != null).map(x => x[1] * 12 + x[0]); };
  const periodoDe = q => { const ms = mesDe(q); if (ms.length === 1) return { desde: ms[0], hasta: ms[0], txt: mesTxt(ms[0]) }; const y = (q.match(/\b((?:19|20)\d\d)\b/) || [])[1]; if (y) return { desde: +y * 12, hasta: +y * 12 + 11, txt: y, anio: +y }; return null; };

  /* ---------- respuestas por tema ---------- */
  function actividad(D) {
    const a = D.ult("emae"), ya = D.en("emaea", a && a.t); if (!a) return null;
    const prev = D.en("emae", a.t - 1), mm = prev ? (a.v / prev - 1) * 100 : null;
    const txt = "La actividad económica (EMAE) " + (ya != null ? verbo(ya) + " interanual" : "") + " en " + mesTxt(a.t) + (mm != null ? (ya != null ? " y " : " ") + (Math.abs(mm) < 0.05 ? "quedó igual que" : (mm > 0 ? "subió " : "bajó ") + abs(mm) + "% contra") + " " + MESES[(a.t - 1 + 12) % 12] + " en la serie sin estacionalidad" : "") + ".";
    return R(txt, { fuente: "INDEC · dato de " + mesTxt(a.t), acciones: [["Ver en Panorama", "#observatorio/act"]], sugerencias: ["¿Qué es el EMAE?", "Industria", "Construcción", "PIB"], intencion: "actividad" });
  }
  function porIndice(D, k, nombre, intencion, sug) {
    const a = D.ult(k); if (!a) return null; const y = D.en(k, a.t - 12), p = D.en(k, a.t - 1);
    const txt = nombre + " " + (y ? verbo((a.v / y - 1) * 100) + " interanual" : "") + " en " + mesTxt(a.t) + (p ? (y ? " y " : " ") + (Math.abs(a.v / p - 1) < 5e-4 ? "quedó igual que" : ((a.v > p ? "subió " : "bajó ") + abs((a.v / p - 1) * 100) + "% contra")) + " " + MESES[(a.t - 1 + 12) % 12] + " (sin estacionalidad)" : "") + ".";
    return R(txt, { fuente: (D.fuente(k) || "INDEC") + " · dato de " + mesTxt(a.t), acciones: [["Ver en Panorama", "#observatorio/act"]], sugerencias: sug, intencion });
  }
  function pib(D) {
    const a = D.ult("pibra"); if (!a) return null;
    return R("El PIB real " + verbo(a.v) + " interanual en el " + trimTxt(a.t) + ".", { fuente: "INDEC · " + trimTxt(a.t), acciones: [["Ver en Panorama", "#observatorio/act"]], sugerencias: ["¿Cómo viene la actividad?", "¿Qué es el PIB?", "Desocupación"], intencion: "pib" });
  }
  function pibpc(D) {
    const a = D.ult("pibpc"); if (!a) return null; const p = D.en("pibpcp", a.t), r_ = D.en("pibpcr", a.t), ry = D.en("pibpcr", a.t - 12);
    const txt = "En los cuatro trimestres al " + trimTxt(a.t) + ", el PIB por habitante fue US$ " + fmt0(a.v) + (p ? " ($ " + fmt0(p * 1000) + " a precios corrientes)" : "") + (r_ && ry ? "; descontada la inflación, " + verbo((r_ / ry - 1) * 100, "creció", "cayó") + " en un año" : "") + ".";
    return R(txt, { fuente: "Cálculo de la plataforma con datos del INDEC · 4 trimestres al " + trimTxt(a.t), acciones: [["Ver en Panorama", "#observatorio/act"]], sugerencias: ["PIB", "¿Cómo viene la actividad?", "Dólar hoy"], intencion: "pibpc" });
  }
  function inflacion(D) {
    const m = D.ult("infm"); if (!m) return null;
    const a = D.en("infa", m.t), n = D.en("infnuc", m.t), ipc = D.en("ipc", m.t), dic = D.en("ipc", Math.floor(m.t / 12) * 12 - 1);
    const acum = ipc && dic && m.t % 12 !== 0 ? (ipc / dic - 1) * 100 : null;
    let txt = "La inflación de " + mesTxt(m.t) + " fue " + fmt(m.v) + "% mensual";
    if (a != null) txt += (acum != null ? "; en los últimos 12 meses acumula " : " y en los últimos 12 meses acumula ") + fmt(a) + "%";
    if (acum != null) txt += (m.t % 12 === 11 ? " y en todo " + Math.floor(m.t / 12) + ", " : " y en lo que va del año, ") + fmt(acum) + "%";
    txt += "." + (n != null ? " La inflación núcleo, sin estacionales ni regulados, fue " + fmt(n) + "%." : "");
    return R(txt, { fuente: "INDEC (IPC nacional) · dato de " + mesTxt(m.t), acciones: [["Ver en Panorama", "#observatorio/exp"]], sugerencias: ["¿Qué espera el REM?", "Inflación acumulada entre dos meses", "¿Qué es la inflación núcleo?"], intencion: "inflacion" });
  }
  function pobreza(ctx, per) {
    const P = ctx.POB; if (!P || !P.q || !P.q.length) return null;
    let n = P.q.length; if (per) { const ok = P.q.map((q, i) => { const m = /^(\d{4})T(\d)$/.exec(q), t = m ? +m[1] * 12 + (+m[2]) * 3 - 1 : NaN; return t >= per.desde && t <= per.hasta ? i : -1; }).filter(i => i >= 0); if (!ok.length) return null; n = ok[ok.length - 1] + 1; }
    const x = P.nat[n - 1], q = P.q[n - 1], ya = n > 4 ? P.nat[n - 5] : null;
    const qT = s => { const m = /^(\d{4})T(\d)$/.exec(s); return m ? ORD[+m[2] - 1] + " trimestre de " + m[1] : s; };
    const sT = k => { const m = /^(\d{4})S(\d)$/.exec(k); return m ? (m[2] === "1" ? "primer" : "segundo") + " semestre de " + m[1] : k; };
    let txt = "Según el cálculo propio de la plataforma con la EPH, en el " + qT(q) + " " + fmt(x.p) + "% de las personas estaba bajo la línea de pobreza y " + fmt(x.i) + "% bajo la de indigencia, en los 31 aglomerados urbanos" + (ya ? " (un año antes, " + fmt(ya.p) + "% de pobreza)" : "") + ".";
    // v41 (auditoría H13): el dato oficial del INDEC (semestral) y el cálculo propio de la plataforma se citan por separado
    const OF = ctx.POB_OF || {}, okS = k => { if (!per) return true; const m = /^(\d{4})S(\d)$/.exec(k), t = m ? +m[1] * 12 + (m[2] === "1" ? 5 : 11) : NaN; return t >= per.desde && t <= per.hasta + 5; };
    const sOf = Object.keys(OF.p || {}).sort().filter(okS).pop();
    if (sOf) txt += " El dato oficial del INDEC, que se publica por semestre, fue " + fmt(OF.p[sOf]) + "% de pobreza" + (OF.i && OF.i[sOf] != null ? " y " + fmt(OF.i[sOf]) + "% de indigencia" : "") + " en el " + sT(sOf) + (P.sem && P.sem[sOf] ? "; el cálculo propio de la plataforma para ese semestre da " + fmt(P.sem[sOf].p) + "%" : "") + ".";
    return R(txt, { fuente: "Cálculo trimestral de la plataforma con la EPH del INDEC · " + qT(q) + (sOf ? "; dato oficial: INDEC, Incidencia de la pobreza y la indigencia · " + sT(sOf) : ""), acciones: [["Ver en Empleo e ingresos", "#microdatos/pob"]], sugerencias: ["¿Qué es la canasta básica?", "Desocupación", "Salario real"], intencion: "pobreza" });
  }
  const CASAS = [["oficial", "oficial", /\boficial\b|banco nacion|minorista/], ["bolsa", "MEP", /\bmep\b|bolsa/], ["contadoconliqui", "contado con liquidación", /contado|\bccl\b/], ["blue", "blue", /\bblue\b|paralelo|informal/], ["mayorista", "mayorista", /mayorista|a3500/], ["tarjeta", "tarjeta", /tarjeta/], ["cripto", "cripto", /cripto|usdt/]];
  function dolar(ctx, q) {
    const Dl = ctx.dolar || {}, pide = CASAS.filter(c => c[2].test(q)), elegidas = pide.length ? pide : CASAS.filter(c => ["oficial", "bolsa", "contadoconliqui", "blue"].includes(c[0]));
    const hay = elegidas.filter(c => Dl[c[0]] && Number.isFinite(Dl[c[0]].venta)); if (!hay.length) return R("No tengo una cotización del día cargada en este momento. Podés verla en Mercados.", { acciones: [["Ver en Mercados", "#finanzas/cot"]], intencion: "dolar" });
    const fechas = [...new Set(hay.map(c => Dl[c[0]].fecha))].sort(), f = fechas[fechas.length - 1];
    const pr = c => "$ " + fmt(Dl[c[0]].venta, Dl[c[0]].venta < 100 ? 2 : 0);
    let txt;
    if (hay.length === 1) txt = "Al " + dmy(f) + ", el dólar " + hay[0][1] + " cotiza " + pr(hay[0]) + " a la venta.";
    else if (fechas.length === 1) txt = "Al " + dmy(f) + ", a la venta: " + lista(hay.map(c => c[1] + " " + pr(c))) + ".";
    else txt = "A la venta: " + fechas.map(fe => lista(hay.filter(c => Dl[c[0]].fecha === fe).map(c => c[1] + " " + pr(c))) + " (" + dmy(fe) + ")").join("; ") + ".";
    const of = Dl.oficial, ref = pide.length === 1 && pide[0][0] !== "oficial" ? Dl[pide[0][0]] : Dl.contadoconliqui, refN = pide.length === 1 && pide[0][0] !== "oficial" ? pide[0][1] : "contado con liquidación";
    if (of && ref && of.fecha === ref.fecha && ref !== of && hay.length > 0) txt += " La brecha del " + refN + " con el oficial es de " + fmt((ref.venta / of.venta - 1) * 100) + "%.";
    txt = txt.charAt(0).toUpperCase() + txt.slice(1);
    const fu = [...new Set(hay.map(c => Dl[c[0]].fuente).filter(Boolean))].join(" y ");
    return R(txt, { fuente: (fu || "Cotizaciones de mercado") + (fechas.length === 1 ? " · " + dmy(f) : ""), acciones: [["Ver en Mercados", "#finanzas/cot"]], sugerencias: ["Riesgo país", "Dólar futuro", "Convertí 100.000 pesos a dólares", "¿Qué es la brecha?"], intencion: "dolar" });
  }
  function riesgo(ctx, D) {
    const r = ctx.riesgo;
    if (r && Number.isFinite(r.valor)) return R("El riesgo país está en " + fmt0(r.valor) + " puntos básicos, según el último dato del " + dmy(r.fecha) + ".", { fuente: (r.fuente || "ArgentinaDatos (EMBI de JP Morgan)") + " · " + dmy(r.fecha), acciones: [["Ver en Mercados", "#finanzas/rf"]], sugerencias: ["¿Qué es el riesgo país?", "Dólar hoy", "Reservas"], intencion: "riesgo" });
    const a = D.ult("embi"); if (!a) return null;
    return R("El riesgo país cerró " + mesTxt(a.t) + " en " + fmt0(a.v) + " puntos básicos.", { fuente: "JP Morgan (EMBI) · cierre de " + mesTxt(a.t), acciones: [["Ver en Mercados", "#finanzas/rf"]], sugerencias: ["¿Qué es el riesgo país?", "Dólar hoy"], intencion: "riesgo" });
  }
  function simple(D, k, armar, o) { const a = D.ult(k); if (!a) return null; return R(armar(a), Object.assign({ fuente: (D.fuente(k) || "") + " · " + (a.s.f === "T" ? trimTxt(a.t) : "dato de " + mesTxt(a.t)) }, o)); }
  function desocupacion(D) {
    return simple(D, "desoc", a => { const y = D.en("desoc", a.t - 12); return "La desocupación fue " + fmt(a.v) + "% en el " + trimTxt(a.t) + (y != null ? " (" + fmt(y) + "% un año antes)" : "") + ", en los 31 aglomerados urbanos de la EPH."; },
      { acciones: [["Ver en Empleo e ingresos", "#microdatos/lab"]], sugerencias: ["Empleo registrado", "Salario real", "Pobreza"], intencion: "desocupacion" });
  }
  function empleo(D) {
    return simple(D, "sipa", a => { const y = D.en("sipa", a.t - 12); return "En " + mesTxt(a.t) + " había " + fmt0(a.v * 1000) + " trabajadores registrados (SIPA)" + (y ? ", " + (a.v >= y ? fmt0((a.v - y) * 1000) + " más" : fmt0((y - a.v) * 1000) + " menos") + " que un año antes (" + (a.v >= y ? "+" : "−") + abs((a.v / y - 1) * 100) + "%)" : "") + "."; },
      { acciones: [["Ver en Panorama", "#observatorio/act"]], sugerencias: ["Desocupación", "Salario real"], intencion: "empleo" });
  }
  function reservas(D) {
    return simple(D, "res", a => { const p = D.en("res", a.t - 1); return "Las reservas internacionales brutas del BCRA cerraron " + mesTxt(a.t) + " en US$ " + fmt0(a.v) + " millones" + (p ? (a.v >= p ? ", US$ " + fmt0(a.v - p) + " millones más" : ", US$ " + fmt0(p - a.v) + " millones menos") + " que el mes anterior" : "") + "."; },
      { acciones: [["Ver en Panorama", "#observatorio/mon"]], sugerencias: ["¿Qué son las reservas?", "Base monetaria", "Dólar hoy"], intencion: "reservas" });
  }
  function salarios(D) {
    const r = D.ult("salra"); if (!r) return null; const s = D.en("sal", r.t), sy = D.en("sal", r.t - 12);
    const txt = "El salario real de los trabajadores registrados, es decir, descontada la inflación, " + verbo(r.v, "subió", "bajó") + " interanual en " + mesTxt(r.t) + (s && sy ? "; en pesos aumentó " + fmt((s / sy - 1) * 100) + "% en el año" : "") + ".";
    return R(txt, { fuente: "INDEC (índice de salarios e IPC) · dato de " + mesTxt(r.t), acciones: [["Ver en Panorama", "#observatorio/act"]], sugerencias: ["Inflación", "Empleo registrado", "Pobreza"], intencion: "salarios" });
  }
  function tasas(D) {
    const b = D.ult("badlar"), t = D.ult("tamar"), p = D.ult("pf30"); if (!b && !t && !p) return null;
    const partes = []; if (p) partes.push("el plazo fijo a 30 días pagó en promedio " + fmt(p.v) + "% de TNA en " + mesTxt(p.t)); if (b) partes.push("la BADLAR fue " + fmt(b.v) + "% en " + mesTxt(b.t)); if (t) partes.push("la TAMAR, " + fmt(t.v) + "%");
    let txt = partes.length > 1 ? partes.slice(0, -1).join("; ") + " y " + partes[partes.length - 1] : partes[0]; txt = txt.charAt(0).toUpperCase() + txt.slice(1) + ".";
    return R(txt, { fuente: "BCRA · promedios mensuales", acciones: [["Ver en Mercados", "#finanzas/rf"]], sugerencias: ["Convertí TNA 30% a TEA", "¿Qué es la BADLAR?", "Inflación"], intencion: "tasas" });
  }
  function base(D) {
    return simple(D, "base", a => { const y = D.en("base", a.t - 12), i = D.en("ipc", a.t), iy = D.en("ipc", a.t - 12); const nom = y ? (a.v / y - 1) * 100 : null, real = nom != null && i && iy ? ((a.v / y) / (i / iy) - 1) * 100 : null; return "La base monetaria fue $ " + fmt((a.v / 1e6), 1) + " billones en " + mesTxt(a.t) + (nom != null ? ": " + (nom >= 0 ? "creció " : "cayó ") + abs(nom) + "% en el año" + (real != null ? " y " + verbo(real, "creció", "cayó").replace(/^se mantuvo sin cambios/, "no cambió") + " descontada la inflación" : "") : "") + "."; },
      { acciones: [["Ver en Panorama", "#observatorio/mon"]], sugerencias: ["¿Qué es la base monetaria?", "Reservas", "Tasas"], intencion: "base" });
  }
  function comercio(D) {
    const x = D.ult("expo"); if (!x) return null; const m = D.en("impo", x.t), s = D.en("saldo", x.t);
    const txt = "En " + mesTxt(x.t) + " se exportaron US$ " + fmt0(x.v) + " millones" + (m != null ? " y se importaron US$ " + fmt0(m) + " millones" : "") + (s != null ? ": la balanza comercial dio un " + (s >= 0 ? "superávit" : "déficit") + " de US$ " + fmt0(Math.abs(s)) + " millones" : "") + ".";
    return R(txt, { fuente: "INDEC (intercambio comercial) · dato de " + mesTxt(x.t), acciones: [["Ver en Panorama", "#observatorio/mon"]], sugerencias: ["Tipo de cambio real", "Reservas"], intencion: "comercio" });
  }
  function fiscal(D) {
    const p = D.ult("rprimp"); if (!p) return null; const f = D.en("rfinp", p.t);
    const txt = "En los 12 meses al " + trimTxt(p.t) + ", el resultado primario del sector público fue un " + (p.v >= 0 ? "superávit" : "déficit") + " de " + abs(p.v) + "% del PIB" + (f != null ? " y, después de pagar intereses, el financiero fue un " + (f >= 0 ? "superávit" : "déficit") + " de " + abs(f) + "% del PIB" : "") + ".";
    return R(txt, { fuente: "Ministerio de Economía e INDEC · 12 meses al " + trimTxt(p.t), acciones: [["Ver en Panorama", "#observatorio/fm"]], sugerencias: ["Recaudación", "Riesgo país"], intencion: "fiscal" });
  }
  function tcr(D) {
    return simple(D, "itcrm", a => { const y = D.en("itcrm", a.t - 12); return "El tipo de cambio real multilateral estaba en " + fmt(a.v) + " puntos en " + mesTxt(a.t) + " (base 17/12/2015 = 100)" + (y ? ": " + (a.v < y ? "se apreció " + abs((a.v / y - 1) * 100) + "% en el año, es decir, el país se encareció frente a sus socios" : "se depreció " + abs((a.v / y - 1) * 100) + "% en el año, es decir, el país se abarató frente a sus socios") : "") + "."; },
      { acciones: [["Ver en Panorama", "#observatorio/mon"]], sugerencias: ["¿Qué es el tipo de cambio real?", "Balanza comercial", "Dólar hoy"], intencion: "tcr" });
  }
  function expectativas(ctx, D) {
    const m1 = D.ult("remm1"), a12 = D.ult("rem12"), RT = (ctx.MERC || {}).remTC || {}, ks = Object.keys(RT).sort(), kd = ks.filter(k => /-12$/.test(k)).pop() || ks[ks.length - 1];
    if (!m1 && !a12) return null;
    const enc = a12 || m1;
    let txt = "Según el REM del BCRA de " + mesTxt(enc.t) + ", el mercado espera " + (m1 ? "una inflación de " + fmt(m1.v) + "% para el mes siguiente" : "") + (m1 && a12 ? " y de " : "") + (a12 ? fmt(a12.v) + "% en los próximos 12 meses" : "") + ".";
    if (kd) { const [y, mm] = kd.split("-"); txt += " Para el dólar mayorista espera $ " + fmt0(RT[kd]) + " en " + MESES[+mm - 1] + " de " + y + "."; }
    return R(txt, { fuente: "BCRA, Relevamiento de Expectativas de Mercado · encuesta de " + mesTxt(enc.t), acciones: [["Ver en Panorama", "#observatorio/exp"]], sugerencias: ["Dólar futuro", "Inflación", "¿Qué es el REM?"], intencion: "expectativas" });
  }
  function futuro(ctx) {
    const M = ctx.MERC || {}, F = M.fut || []; if (!F.length) return null;
    const vivos = F.filter(f => (new Date(f[1]) - new Date(M.fechaFut)) / 864e5 > 10), pri = vivos[0] || F[0], fin = vivos[vivos.length - 1] || F[F.length - 1];
    const mes = f => { const [y, m] = f[1].split("-"); return MESES[+m - 1] + " de " + y; };
    let txt = "En la rueda del " + dmy(M.fechaFut) + ", el dólar futuro para fin de " + mes(pri) + " cotizó $ " + fmt(pri[2], pri[2] % 1 ? 1 : 0) + (fin !== pri ? " y para fin de " + mes(fin) + ", $ " + fmt(fin[2], fin[2] % 1 ? 1 : 0) : "") + ".";
    if (M.spot && fin !== pri) txt += " Con el mayorista de ese día en $ " + fmt(M.spot, 0) + ", el contrato más lejano implica una suba de " + fmt((fin[2] / M.spot - 1) * 100) + "%.";
    return R(txt, { fuente: "A3 Mercados · rueda del " + dmy(M.fechaFut), acciones: [["Ver en Mercados", "#finanzas/dol"]], sugerencias: ["¿Qué espera el REM?", "Dólar hoy", "¿Qué es el dólar futuro?"], intencion: "futuro" });
  }

  function recaudacion(D) {
    const p = D.ult("recp"); if (!p) return null;
    return R("En los 12 meses al " + trimTxt(p.t) + ", la recaudación tributaria nacional equivalió a " + fmt(p.v) + "% del PIB.", { fuente: "Ministerio de Economía e INDEC · 12 meses al " + trimTxt(p.t), acciones: [["Ver en Panorama", "#observatorio/fm"]], sugerencias: ["Déficit fiscal", "Recaudación de IVA"], intencion: "recaudacion" });
  }
  const conUnidad = (v, u) => { u = String(u || ""); const d = Math.abs(v) >= 1000 ? 0 : 1;
    if (/^US\$ millones/.test(u)) return "US$ " + fmt(v, d) + " millones"; if (/^\$ millones/.test(u)) return "$ " + fmt(v, d) + " millones";
    if (/^%/.test(u)) return fmt(v, 1) + "%"; if (/^\$\/US\$/.test(u)) return "$ " + fmt(v, d); if (/^puntos b/.test(u)) return fmt0(v) + " puntos básicos";
    if (/^miles/.test(u)) return fmt0(v * 1000); if (/índice|=100|^$/.test(u)) return fmt(v, d) + " puntos"; return fmt(v, d) + " " + u; };

  /* ---------- calculadoras ---------- */
  function acumulada(q, D) {
    const ms = mesDe(q), ipcU = D.ult("ipc"); if (!ipcU) return null;
    let desde, hasta;
    if (ms.length >= 2) { desde = Math.min(ms[0], ms[1]); hasta = Math.max(ms[0], ms[1]); }
    else if (ms.length === 1 && /desde/.test(q)) { desde = ms[0]; hasta = ipcU.t; }
    else { const y = (q.match(/\b(20\d\d)\b/) || [])[1]; if (y) { desde = +y * 12; hasta = Math.min(+y * 12 + 11, ipcU.t); } else if (/en lo que va|este ano|del ano/.test(q)) { desde = Math.floor(ipcU.t / 12) * 12; hasta = ipcU.t; } }
    if (desde == null) return R("Para calcular la inflación acumulada decime desde qué mes hasta qué mes, por ejemplo: «inflación acumulada desde enero de 2025 hasta octubre de 2026» o «inflación acumulada en 2025».", { sugerencias: ["Inflación acumulada en 2025", "Inflación acumulada en lo que va del año"], intencion: "acumulada" });
    if (hasta > ipcU.t) hasta = ipcU.t;
    const a = D.en("ipc", desde - 1), b = D.en("ipc", hasta);
    if (!a || !b || hasta < desde) return R("No tengo el IPC para todo ese período: el último dato es de " + mesTxt(ipcU.t) + " y la serie empieza en enero de 2017.", { intencion: "acumulada" });
    return R("La inflación acumulada de " + mesTxt(desde) + " a " + mesTxt(hasta) + ", inclusive, fue " + fmt((b / a - 1) * 100) + "%.", { fuente: "INDEC (IPC nacional) · cálculo con los índices de " + mesTxt(desde - 1) + " y " + mesTxt(hasta), acciones: [["Ver en Panorama", "#observatorio/exp"]], sugerencias: ["Inflación", "¿Qué espera el REM?"], intencion: "acumulada" });
  }
  function tasa(q) {
    const v = numero(q.replace(/[-−–]?\s*\d+(?:[.,]\d+)?\s*dias?/, "").replace(/base\s*\d+/, "")), dm = q.match(/([-−–]?\s*\d+(?:[.,]\d+)?)\s*dias?/), bm = q.match(/base\s*(360|365)/), d = dm ? Number(dm[1].replace(/[−–\s]/g, m => m === " " ? "" : "-").replace(",", ".")) : 30, base = bm ? +bm[1] : 365;
    if (v == null) return R("Decime la tasa, por ejemplo: «convertí TNA 30% a TEA a 30 días».", { intencion: "tasa" });
    if (!Number.isInteger(d) || d <= 0 || d > 3650) return R("El plazo tiene que ser una cantidad entera de días mayor que cero, por ejemplo «a 30 días».", { sugerencias: ["Convertí TNA 30% a TEA a 30 días"], intencion: "tasa" });
    if (v / 100 * d / base <= -1) return R("Con esa tasa negativa el capital se perdería entero en el plazo: la conversión no tiene sentido.", { intencion: "tasa" });
    const aTna = /tea.*\ba tna\b|tea a tna|de tea|tea\s*\d/.test(q) && !/tna\s*\d/.test(q);
    if (aTna) { const tna = (Math.pow(1 + v / 100, d / base) - 1) * base / d * 100; return R("Una TEA de " + fmtN(v) + "% equivale a una TNA de " + fmt(tna, 2) + "% con capitalización cada " + d + " días (base " + base + ").", { sugerencias: ["Convertí TNA 30% a TEA", "Tasas de interés"], acciones: [["Abrir la calculadora", "#finanzas/est"]], intencion: "tasa" }); }
    const ef = v / 100 * d / base, tea = (Math.pow(1 + ef, base / d) - 1) * 100;
    return R("Una TNA de " + fmtN(v) + "% a " + d + " días (base " + base + ") equivale a una TEA de " + fmt(tea, 2) + "%: rinde " + fmt(ef * 100, 2) + "% en cada plazo de " + d + " días si se reinvierten los intereses.", { sugerencias: ["Tasas de interés", "Inflación", "¿Qué es la TNA?"], acciones: [["Abrir la calculadora", "#finanzas/est"]], intencion: "tasa", calc: { tna: v, dias: d, base } });
  }
  function conversion(q, ctx) {
    const v = numero(q); const Dl = ctx.dolar || {};
    if (v == null) return R("Decime el monto, por ejemplo: «convertí 100.000 pesos a dólares» o «cuántos pesos son 500 dólares».", { intencion: "conversion" });
    const aPesos = /(dolares?|usd|u\$s)\s*(a|en)\s*pesos|cuantos pesos|\d[\d.,]*\s*(mil\s*)?(dolares|usd|u\$s)\b(?!.*a dolares)/.test(q) && !/pesos?\s*(a|en)\s*dolares/.test(q);
    const pide = CASAS.filter(c => c[2].test(q)), cs = (pide.length ? pide : CASAS.filter(c => ["oficial", "bolsa", "blue"].includes(c[0]))).filter(c => Dl[c[0]] && Number.isFinite(Dl[c[0]].venta));
    if (!cs.length) return R("No tengo una cotización del día cargada para convertir. Podés verla en Mercados.", { acciones: [["Ver en Mercados", "#finanzas/cot"]], intencion: "conversion" });
    const fe = [...new Set(cs.map(c => Dl[c[0]].fecha))].sort().pop();
    // v41 (auditoría H08): si la persona vende dólares, la entidad le paga el precio de compra; si compra, el de venta
    if (v <= 0) return R("Decime un monto positivo para convertir.", { intencion: "conversion" });
    const usaCompra = aPesos, conPunta = cs.filter(c => !usaCompra || Number.isFinite(Dl[c[0]].compra));
    if (usaCompra && !conPunta.length) return R("Para convertir dólares que vendés hace falta el precio de compra, y no lo tengo cargado para hoy. Podés verlo en Mercados.", { acciones: [["Ver en Mercados", "#finanzas/cot"]], intencion: "conversion" });
    const partes = conPunta.map(c => usaCompra ? "$ " + fmt0(v * Dl[c[0]].compra) + " al " + c[1] : "US$ " + fmt(v / Dl[c[0]].venta, v / Dl[c[0]].venta < 1000 ? 2 : 0) + " al " + c[1]);
    const txt = (usaCompra ? "Si vendés US$ " + fmt(v, v % 1 ? 2 : 0) + ", recibís " : "Con $ " + fmt0(v) + " comprás ") + lista(partes) + (usaCompra ? ", con el precio de compra" : ", con el precio de venta") + " del " + dmy(fe) + ", sin comisiones ni impuestos.";
    return R(txt, { fuente: "Cotizaciones de mercado · " + dmy(fe), acciones: [["Ver en Mercados", "#finanzas/cot"]], sugerencias: ["Dólar hoy", "¿Qué es la brecha?"], intencion: "conversion" });
  }

  /* ---------- ayuda y conversación ---------- */
  const SUG_INICIO = ["¿Cómo viene la actividad?", "Dólar hoy", "Inflación", "Pobreza", "¿Qué podés hacer?"];
  const AYUDA = R("Te respondo con los datos de la plataforma, sin inteligencia artificial: inflación, actividad, PIB, dólar del día, riesgo país, pobreza, desocupación, salarios, reservas, tasas, base monetaria, balanza comercial, cuentas públicas y lo que espera el REM. También explico conceptos («¿qué es el riesgo país?») y hago cuentas: inflación acumulada entre dos meses, TNA a TEA y pesos a dólares. Para estimar modelos, armar informes o presupuestos te llevo a la herramienta.",
    { sugerencias: ["Inflación acumulada en 2025", "Convertí TNA 30% a TEA", "¿Qué es el EMAE?", "Dólar hoy", "Lo que espera el REM"], intencion: "ayuda" });
  const HERR = [
    [/regresion|\bmco\b|estimar|estima|econometr|cointegra|granger|\bvar\b|\bvecm\b/, "Las estimaciones se arman en Análisis › Estimación de modelos: elegís las series, el modelo y las transformaciones, y ves los resultados con sus pruebas.", [["Ir a Análisis", "#econometria"]]],
    [/arima|pronostic|predec|proyecci/, "Los pronósticos estadísticos (ARIMA y SARIMA) están en Análisis › Pronósticos, comparados con un pronóstico ingenuo y con el REM.", [["Ir a Pronósticos", "#econometria/ari"]]],
    [/informe|reporte|\bpdf\b/, "Los informes se arman en Mis trabajos › Informes: el de coyuntura sale con un clic y el personalizado con las series que elijas, en PDF o Excel.", [["Ir a Informes", "#informes"]]],
    [/presupuesto/, "El presupuesto de una empresa con escenarios de dólar e inflación se arma en Empresas › Presupuesto y escenarios.", [["Ir a Empresas", "#empresas"]]],
    [/valua|valor de (la|mi) empresa|\bdcf\b|\bwacc\b|flujo de fondos/, "La valuación por flujo de fondos descontados está en Empresas › Valuación de empresas, con una ayuda para calcular el WACC.", [["Ir a Valuación", "#empresas/valuacion"]]],
    [/simul|modelo (de|is)|solow|mundell|is-lm|islm/, "Los modelos económicos y el simulador de políticas están en Simulación.", [["Ir a Simulación", "#modelos"]]],
    [/guardar|mis trabajos|respaldo/, "Lo que guardás queda en este navegador y lo encontrás en Mis trabajos › Guardados, donde también podés descargar un respaldo completo.", [["Ir a Mis trabajos", "#proyectos"]]],
    [/grafic|descargar (la |una )?serie|excel de|comparar series/, "Para graficar, comparar o descargar series usá Datos, el explorador: buscás la serie, elegís la transformación y la bajás en CSV, Excel o PNG.", [["Ir a Datos", "#observatorio/cat"]]]
  ];
  const STOP = new Set("el la los las de del en y a que cual cuanto cuanta como esta es son fue un una por para con me decime dame quiero saber sobre al lo hoy actual ultimo ultima dato valor".split(" "));

  function responder(texto, ctx) {
    const q = norm(texto); ctx = ctx || {};
    if (!q) return R("Escribí una pregunta, por ejemplo «¿cómo viene la actividad?».", { sugerencias: SUG_INICIO, intencion: "vacio" });
    const D = datos(ctx);
    const corto = q.split(" ").length <= 4;
    if (/^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|que tal)\b/.test(q) && corto) return R("Hola. Te respondo con los datos de la plataforma: inflación, actividad, dólar, pobreza, empleo y más. ¿Qué querés saber?", { sugerencias: SUG_INICIO, intencion: "saludo" });
    if (/^(gracias|muchas gracias|genial|perfecto|buenisimo|excelente|ok|dale)\b/.test(q) && corto) return R("De nada. Si querés, seguimos con otra consulta.", { sugerencias: SUG_INICIO, intencion: "gracias" });
    if (/^(chau|adios|hasta luego|nos vemos)\b/.test(q)) return R("Hasta luego. La conversación queda guardada en este navegador para cuando vuelvas.", { intencion: "despedida" });
    if (/^(ayuda|help)$|que (podes|puedes|sabes) hacer|que (podes|puedes) responder|como (te uso|funciona(s)?)|que preguntas|sobre que/.test(q)) return AYUDA;
    // calculadoras
    if (/acumulad/.test(q) && /inflacion|precios|ipc/.test(q)) return acumulada(q, D) || AYUDA;
    if (/\b(tna|tea)\b/.test(q) && /\d/.test(q)) return tasa(q);
    if (/\d/.test(q) && /(pesos|dolares|usd|u\$s)/.test(q) && /(convert|pasa|cuant|son|equival|a dolares|a pesos|en dolares|en pesos)/.test(q)) return conversion(q, ctx);
    // definiciones
    if (/(que es|que son|que significa|que mide|significado|definicion|explica|explicame)\b/.test(q)) { const g = GLOSARIO.find(x => x[0].test(q)); if (g) return R(g[2], { sugerencias: { emae: ["¿Cómo viene la actividad?"], riesgo: ["Riesgo país"], brecha: ["Dólar hoy"], nucleo: ["Inflación"], rem: ["¿Qué espera el REM?"], canasta: ["Pobreza"], pobreza_def: ["Pobreza"], reservas_def: ["Reservas"], tna: ["Convertí TNA 30% a TEA"], futuro_def: ["Dólar futuro"] }[g[1]] || SUG_INICIO.slice(0, 3), intencion: "definicion" }); }
    // pedidos que se hacen en otra herramienta
    for (const [re, txt, acc] of HERR) if (re.test(q)) return R(txt, { acciones: acc, sugerencias: ["¿Qué podés hacer?"], intencion: "herramienta" });
    // temas. v41 (auditoría H08): si la pregunta nombra un año o un mes, se responde para ese período
    const per = periodoDe(q), DP = per ? datos(ctx, per) : D;
    const diario = /dolar|cotizacion|\bmep\b|\bccl\b|contado con|\bblue\b|brecha|riesgo pais|\bembi\b|futuro|\brem\b|expectativa|que espera/.test(q);
    if (per && diario && per.hasta < (ctx.SR ? Math.max(...ctx.SR.idx) - 1 : Infinity)) return R("Las cotizaciones del día, el riesgo país diario y las expectativas las doy al día de hoy. Para " + per.txt + " mirá la serie mensual en Datos.", { acciones: [["Buscar en Datos", { buscar: /riesgo|embi/.test(q) ? "riesgo país" : /rem|expectativa|espera/.test(q) ? "REM" : "dólar" }]], sugerencias: ["Dólar hoy", "Riesgo país"], intencion: "periodo" });
    const T = [
      [/dolar futuro|futuros?\b/, () => futuro(ctx)],
      [/expectativa|\brem\b|que espera|esperan|espera el mercado|consultoras/, () => expectativas(ctx, D)],
      [/riesgo pais|\bembi\b/, () => riesgo(ctx, D)],
      [/\bdolar|cotizacion|\bmep\b|\bccl\b|contado con|\bblue\b|brecha|tipo de cambio(?! real)|divisa/, () => dolar(ctx, q)],
      [/pobreza|pobres|indigencia|indigentes/, () => pobreza(ctx, per)],
      [/inflacion|precios|\bipc\b|nucleo/, () => inflacion(DP)],
      [/industria|industrial|\bipi\b|fabric/, () => porIndice(DP, "ipi", "La producción industrial (IPI manufacturero)", "industria", ["¿Cómo viene la actividad?", "Construcción"])],
      [/construccion|\bisac\b/, () => porIndice(DP, "isac", "La actividad de la construcción (ISAC)", "construccion", ["¿Cómo viene la actividad?", "Industria"])],
      [/per capita|por habitante|percapita/, () => pibpc(DP)],
      [/\bpbi\b|\bpib\b|producto bruto|crecimiento economico|crece la economia/, () => pib(DP)],
      [/actividad|\bemae\b|economia|recesion|crece|crecimiento/, () => actividad(DP)],
      [/desocupacion|desempleo|desocupad|desemplead/, () => desocupacion(DP)],
      [/empleo|trabajadores registrados|\bsipa\b|puestos de trabajo/, () => empleo(DP)],
      [/salario|sueldo|ingresos? real/, () => salarios(DP)],
      [/reservas/, () => reservas(DP)],
      [/tasa|plazo fijo|badlar|tamar|interes/, () => tasas(DP)],
      [/base monetaria|emision|\bemite\b/, () => base(DP)],
      [/exporta|importa|balanza comercial|comercio exterior|saldo comercial/, () => comercio(DP)],
      [/^recaudacion$|recaudacion (total|tributaria|nacional)|cuanto se recauda|impuestos recaud/, () => recaudacion(DP)],
      [/deficit|superavit|fiscal|resultado primario|cuentas publicas|gasto publico/, () => fiscal(DP)],
      [/tipo de cambio real|\bitcrm\b|competitividad/, () => tcr(DP)]
    ];
    const pal = q.split(" ").filter(w => w.length > 2 && !STOP.has(w));
    const ESPEC = /exporta|importa|empleo|industria|construccion|recaudacion|gasto|deficit|superavit|reservas|prestamos|depositos/;
    if (pal.length >= 2 && ESPEC.test(q)) { const sr = porSerie(); if (sr) return sr; }
    for (const [re, f] of T) if (re.test(q)) { const r = f(); if (r) return r; if (per) return R("No tengo ese dato para " + per.txt + ". Probá con otro período o mirá la serie completa en Datos.", { acciones: [["Buscar en Datos", { buscar: String(texto).replace(/\b(en|de|del)?\s*((?:19|20)\d\d)\b/g, "").trim().slice(0, 60) }]], sugerencias: SUG_INICIO.slice(0, 3), intencion: "periodo" }); }
    // última opción: una serie cuyo nombre contenga todas las palabras de la pregunta
    const sr = porSerie(); if (sr) return sr;
    return R("No tengo una respuesta preparada para esa pregunta. Puedo contarte cómo vienen la inflación, la actividad, el dólar, la pobreza, el empleo o las reservas, explicar conceptos y hacer algunas cuentas. También podés buscar la serie en Datos.",
      { acciones: [["Buscar «" + String(texto).trim().slice(0, 40) + "» en Datos", { buscar: String(texto).trim().slice(0, 60) }]], sugerencias: ["¿Qué podés hacer?", "Inflación", "Dólar hoy", "Pobreza"], intencion: "desconocida" });
    function porSerie() {
    if (pal.length && ctx.SR) {
      const cand = Object.keys(ctx.SR.S).filter(k => { const s = ctx.SR.S[k]; if (!s || !s.n || s.csv || s.propia || s.fx) return false; const n = norm(s.n); return pal.every(w => new RegExp("\\b" + w).test(n)); }).sort((a, b) => ctx.SR.S[a].n.length - ctx.SR.S[b].n.length);
      if (cand.length) {
        const k = cand[0], a = D.ult(k);
        if (a) { const u = a.s.u || "", per = a.s.f === "T" ? "el " + trimTxt(a.t) : mesTxt(a.t), y = D.en(k, a.t - 12), esPct = /%/.test(u);
          const var_ = y && !esPct && y > 0 && a.v > 0 ? " (" + ((a.v / y - 1) * 100 >= 0 ? "+" : "−") + abs((a.v / y - 1) * 100) + "% interanual)" : "";
          return R(a.s.n.replace(/\s*\((millones de dólares|millones de pesos|en %|%)\)\s*$/i, "") + ": " + conUnidad(a.v, u) + " en " + per + var_ + ".", { fuente: (D.fuente(k) || "") + " · " + per, acciones: [["Ver la serie en Datos", { serie: k }]], sugerencias: cand.length > 1 ? ["¿Qué podés hacer?"] : SUG_INICIO.slice(0, 3), intencion: "serie" }); }
      }
    }
    return null;
    }
  }

  E.consulta = { responder, norm, SUGERENCIAS_INICIO: SUG_INICIO, BIENVENIDA: "Hola. Te respondo con los datos de la plataforma: inflación, actividad, dólar, pobreza, empleo y más. ¿Qué querés saber?" };
})(typeof window !== "undefined" ? window : globalThis);
