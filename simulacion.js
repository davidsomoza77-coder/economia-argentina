// simulacion.js · v63: todo el código de Simulación en un solo archivo.
// Antes estaba repartido en app.js (modelos 04 y simulador 05), app2.js (cuenta corriente), app5.js (oligopolio, IS-LM, OA-DA,
// Dornbusch, Krugman, Cagan y economía dependiente), app6.js (comercio), app7.js (finanzas públicas), app16.js (biblioteca y deuda
// en capas), app22.js (calibración con datos de Argentina) y app27.js (pestañas y biblioteca). El código es el mismo, copiado tal
// cual; cada parte corre exactamente donde corría antes: app.js, app2.js, app5.js, app16.js y app27.js la llaman con
// ECO_SIM.correr(nombre, contexto) pasándole sus propias variables, y index.html llama en su lugar a las tres partes que eran
// archivos enteros (comercio, finanzas públicas y calibración). Así el orden de carga no cambia y Simulación queda en un solo lugar.
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_SIM = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Simulación: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* ======================================================================================================================
     base · modelos (04) y simulador de políticas (05) · antes app.js, dentro de su bloque principal
     ====================================================================================================================== */
  ETAPAS.base = function (c) {
    const { $, CH, E, PAL, SR, chart, ds, esc, nf, sg, sinGraf, state, tile, val, out } = c;
    function merRun() {
      [["m_a", 0], ["m_b", 1], ["m_c", 0], ["m_d", 1], ["m_t", 0], ["m_p", 0]].forEach(([i, d]) => out(i, d));
      const p = { a: val("m_a"), b: val("m_b"), c: val("m_c"), d: val("m_d"), t: val("m_t"), pmax: $("m_pm").checked ? val("m_p") : null };
      $("m_p").disabled = !$("m_pm").checked;
      const r = E.mercado(p);
      if (r.Q0 <= 0) { $("merTiles").innerHTML = '<p class="msg warn">Con estos parámetros no hay intercambio a precios positivos.</p>'; return; }
      if (r.sinMercado) {
        $("merTiles").innerHTML = `<p class="msg warn">${p.pmax != null && p.t < r.tmax ? "Con el precio máximo de " + nf(p.pmax) + " y el impuesto, los productores no ofrecen nada" : "El impuesto de " + nf(p.t) + " por unidad supera el máximo de " + nf(r.tmax) + ", la disposición a pagar de la primera unidad menos el precio mínimo al que se ofrece"}: no hay intercambio. La recaudación es cero y se pierde todo el excedente inicial.</p>` + [
          tile("Cantidad", "0", "Sin intervención " + nf(r.Q0), true), tile("Recaudación", nf(0), ""), tile("Pérdida de eficiencia", nf(r.PIM), "Todo el excedente inicial")].join("");
      } else $("merTiles").innerHTML = [
        tile("Precio que paga el consumidor", nf(r.Pc), "Sin impuesto " + nf(r.P0), true), tile("Precio que recibe el productor", nf(r.Pv), ""),
        tile("Cantidad", nf(r.Q), "Sin intervención " + nf(r.Q0)), tile("Recaudación", nf(r.rec), ""),
        tile("Pérdida de eficiencia", nf(r.PIM), "Excedente que nadie captura"), tile(r.esc ? "Escasez" : "Excedentes", r.esc ? nf(r.esc) : nf(r.EC, 0) + " / " + nf(r.EP, 0), r.esc ? "Demanda insatisfecha al precio máximo" : "Consumidor / productor")
      ].join("");
      const Qm = Math.max(p.a, r.Q0) * 1.05, N = 40, qs = Array.from({ length: N + 1 }, (_, i) => i * Qm / N);
      const dem = qs.filter(q => q <= p.a).map(q => ({ x: q, y: (p.a - q) / p.b }));
      const of = (t) => qs.map(q => ({ x: q, y: (q - p.c) / p.d + t })).filter(z => z.y >= 0 && z.y <= p.a / p.b * 1.1);
      const sets = [ds("Demanda", dem, 0, { showLine: true }), ds("Oferta", of(0), 1, { showLine: true })];
      if (p.t) sets.push(ds("Oferta con impuesto", of(p.t), 1, { showLine: true, borderDash: [5, 4] }));
      if (p.pmax != null) sets.push(ds("Precio máximo", [{ x: 0, y: p.pmax }, { x: Qm, y: p.pmax }], 3, { showLine: true }));
      if (!r.sinMercado) sets.push(ds("Equilibrio", [{ x: r.Q, y: r.Pc }], 4, { pointRadius: 6 }));
      chart("merChart", { type: "scatter", data: { datasets: sets }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, title: { display: true, text: "Cantidad" } }, y: { min: 0, title: { display: true, text: "Precio" } } } } });
    }
    function couRun() {
      [["c_a", 0], ["c_c", 0], ["c_n", 0]].forEach(([i, d]) => out(i, d));
      const p = { a: val("c_a"), b: 1, c: val("c_c"), n: val("c_n") }, r = E.cournot(p), m = E.cournot({ ...p, n: 1 });
      if (r.sinVentas) {   // v42 (auditoría M08): sin sustituir el costo pedido
        $("couTiles").innerHTML = `<p class="msg warn">El costo marginal (${nf(p.c)}) es igual o mayor que el precio máximo que paga la demanda (${nf(p.a)}): ninguna empresa vende con ganancia, así que no hay producción. No se calculan precio, índice de Lerner ni concentración.</p>`;
        chart("couChart", { type: "scatter", data: { datasets: [ds("Demanda", [{ x: 0, y: p.a }, { x: p.a, y: 0 }], 0, { showLine: true }), ds("Costo marginal", [{ x: 0, y: p.c }, { x: p.a, y: p.c }], 1, { showLine: true })] }, options: { scales: { x: { min: 0, title: { display: true, text: "Cantidad" } }, y: { min: 0, title: { display: true, text: "Precio" } } } } });
        return;
      }
      $("couTiles").innerHTML = [tile("Precio", nf(r.P), "Costo marginal " + nf(p.c), true), tile("Cantidad total", nf(r.Q), "Competencia perfecta " + nf(r.Qc)), tile("Índice de Lerner", nf(r.L, 2), "(P − CMg) / P"), tile("Índice HHI", nf(r.HHI, 0), p.n === 1 ? "Monopolio" : p.n + " empresas simétricas"), tile("Pérdida de eficiencia", nf(r.PIM), "Monopolio " + nf(m.PIM)), tile("Beneficio por empresa", nf(r.ben / p.n), "Total " + nf(r.ben))].join("");
      const qs = [0, p.a];
      chart("couChart", { type: "scatter", data: { datasets: [
        ds("Demanda", qs.map(q => ({ x: q, y: p.a - q })), 0, { showLine: true }),
        ds("Ingreso marginal del monopolista", [{ x: 0, y: p.a }, { x: p.a / 2, y: 0 }], 0, { showLine: true, borderDash: [5, 4] }),
        ds("Costo marginal", [{ x: 0, y: p.c }, { x: p.a, y: p.c }], 1, { showLine: true }),
        ds("Monopolio", [{ x: m.Q, y: m.P }], 4, { pointRadius: 6 }),
        ds("Cournot con " + p.n, [{ x: r.Q, y: r.P }], 3, { pointRadius: 7, pointStyle: "rectRot" }),
        ds("Competencia", [{ x: r.Qc, y: p.c }], 2, { pointRadius: 6 })
      ] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, title: { display: true, text: "Cantidad" } }, y: { min: 0, title: { display: true, text: "Precio" } } } } });
    }
    const MFB = { A: 60, G: 20, b: 2, n: 10, k: 0.5, h: 2, x: 10, m: 0.2, is: 5, e: 1 };
    function mfRun() {
      const reg = $("mfR").value, kap = +$("mfK").value, sk = $("mfS").value, z = val("mfZ");
      $("mfZo").textContent = nf(z, 1);
      const M0 = E.mfSolve({ ...MFB, kap, M: 0, regimen: "fijo" }).M;
      const p0 = { ...MFB, kap, M: M0, regimen: reg }, p1 = { ...p0 };
      if (sk === "G") p1.G += z; else if (sk === "M") p1.M += z; else if (sk === "is") p1.is += z / 5; else if (sk === "e") { if (reg === "flex") { $("mfMsg").innerHTML = '<p class="msg warn">Con tipo de cambio flexible no hay devaluación decidida por la política: elegí tipo de cambio fijo.</p>'; } p1.e = 1 + z / 20; }
      if (sk === "M" && reg === "fijo") { p1.M = M0 + z; }
      const a = E.mfSolve(p0);
      let b = E.mfSolve(p1);
      if (sk === "M" && reg === "fijo") b = E.mfSolve({ ...p0 }); // el banco central vende reservas y la base vuelve a su nivel
      const dY = b.Y - a.Y, di = b.i - a.i, de = b.e - a.e, dM = b.M - a.M;
      $("mfTiles").innerHTML = [tile("Producto", sg(dY, 2), "De " + nf(a.Y, 1) + " a " + nf(b.Y, 1), true), tile("Tasa de interés", sg(di, 2), "De " + nf(a.i, 2) + " a " + nf(b.i, 2)), tile("Tipo de cambio", sg(de * 100 / a.e, 1) + "%", reg === "flex" ? "Suba es depreciación" : "Fijado por el banco central"), tile("Cantidad de dinero", sg(dM, 2), reg === "fijo" ? "Se ajusta para sostener el tipo de cambio" : "La fija el banco central")].join("");
      const MSG = {
        flexG: "Con tipo de cambio flexible, la expansión fiscal sube la tasa, entra capital y el peso se aprecia. Cuanto más móvil es el capital, más se compensa el efecto sobre el producto; con movilidad perfecta el efecto es nulo.",
        flexM: "Con tipo de cambio flexible, la expansión monetaria baja la tasa, sale capital y el peso se deprecia, lo que suma exportaciones netas. Es la política más potente en este régimen.",
        flexis: "Una suba de la tasa internacional provoca salida de capitales y depreciación, que con este modelo expande el producto vía exportaciones netas.",
        fijoG: "Con tipo de cambio fijo, la expansión fiscal sube la tasa, entran divisas y el banco central emite para sostener el tipo de cambio. La política fiscal gana potencia.",
        fijoM: "Con tipo de cambio fijo, la emisión baja la tasa y genera salida de divisas. El banco central vende reservas hasta que la base vuelve a su nivel y el producto no cambia.",
        fijoe: "Una devaluación con tipo de cambio fijo abarata los bienes locales, suben las exportaciones netas y el producto. En este modelo es expansiva; el simulador permite ver el caso contractivo que plantea el estructuralismo.",
        fijois: "Una suba de la tasa internacional obliga a subir la tasa local para sostener el tipo de cambio, y el producto cae."
      };
      if (!(sk === "e" && reg === "flex")) $("mfMsg").innerHTML = `<p class="msg">${MSG[reg + sk] || ""}</p>`;
      const Ys = [40, 120];
      const line = (pp, f) => Ys.map(Y => ({ x: Y, y: f(pp, Y) }));
      const IS = (pp, Y) => (pp.A + pp.G + pp.n * (pp.e ?? 1) - Y) / pp.b, LM = (pp, Y) => (pp.k * Y - pp.M) / pp.h, BP = (pp, Y) => pp.is + (pp.m * Y - pp.x * (pp.e ?? 1)) / pp.kap;
      const q0 = { ...p0, e: a.e, M: a.M }, q1 = { ...p1, e: b.e, M: b.M };
      chart("mfChart", { type: "scatter", data: { datasets: [
        ds("IS inicial", line(q0, IS), 0, { showLine: true, borderDash: [5, 4], borderWidth: 1.5 }), ds("LM inicial", line(q0, LM), 1, { showLine: true, borderDash: [5, 4], borderWidth: 1.5 }), ds("BP inicial", line(q0, BP), 2, { showLine: true, borderDash: [5, 4], borderWidth: 1.5 }),
        ds("IS final", line(q1, IS), 0, { showLine: true }), ds("LM final", line(q1, LM), 1, { showLine: true }), ds("BP final", line(q1, BP), 2, { showLine: true }),
        ds("Equilibrio inicial", [{ x: a.Y, y: a.i }], 5, { pointRadius: 5 }), ds("Equilibrio final", [{ x: b.Y, y: b.i }], 4, { pointRadius: 7 })
      ] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 40, max: 120, title: { display: true, text: "Producto" } }, y: { min: 0, max: 16, title: { display: true, text: "Tasa de interés" } } } } });
    }
    ["mfR", "mfK", "mfS"].forEach(id => $(id).addEventListener("change", mfRun)); $("mfZ").addEventListener("input", mfRun);
    function solRun() {
      [["s_s", 2], ["s_n", 3], ["s_d", 3], ["s_g", 3], ["s_a", 2], ["s_k", 2], ["s_A", 2], ["s_sz", 0]].forEach(([i, d]) => out(i, d));
      const p = { s: val("s_s"), n: val("s_n"), d: val("s_d"), g: val("s_g"), a: val("s_a"), A: val("s_A"), k0: val("s_k") }, sh = $("s_sh").value, sz = val("s_sz"), du = +$("s_du").value;
      $("s_k").disabled = sh !== "none"; $("s_du").disabled = sh === "none" || sh === "k"; $("s_sz").disabled = sh === "none";
      $("s_szL").firstChild.textContent = sh === "k" ? "Capital destruido (%) " : "Tamaño del shock (% del valor actual) ";
      if (sh === "none") {
        const r = E.solow(p, 80), g1 = (1 + p.g) * r.path[1].y / r.path[0].y - 1;
        $("solTiles").innerHTML = [tile("Producto por trabajador efectivo en estado estacionario", nf(r.ys, 2), "Capital " + nf(r.ks, 2), true), tile("Consumo en estado estacionario", nf(r.cs, 2), "Máximo posible " + nf(r.cg, 2)), tile("Ahorro de la regla de oro", nf(p.a * 100, 0) + "%", p.s < p.a ? "Se ahorra menos que lo óptimo" : p.s > p.a ? "Se ahorra de más" : "Óptimo"), tile("Crecimiento del producto por trabajador, año 1", nf(g1 * 100, 2) + "%", "En el largo plazo " + nf(p.g * 100, 2) + "%")].join("");
        $("solT1").textContent = "Producto por trabajador efectivo"; $("solT2").textContent = "Crecimiento anual del producto por trabajador";
        chart("solChart", { type: "line", data: { labels: r.path.map(z => z.t), datasets: [ds("Producto por trabajador efectivo", r.path.map(z => z.y), 0), ds("Consumo", r.path.map(z => z.c), 2), ds("Estado estacionario", r.path.map(() => r.ys), 3, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Años" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "y = A·k^α" } } } } });
        const gr = r.path.slice(0, -1).map((z, t) => ((1 + p.g) * r.path[t + 1].y / z.y - 1) * 100);
        chart("solChart2", { type: "line", data: { labels: gr.map((_, t) => t), datasets: [ds("Crecimiento del producto por trabajador", gr, 0), ds("Progreso técnico (g)", gr.map(() => p.g * 100), 3, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Años" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "% anual" } } } } });
        $("solMsg").innerHTML = ""; return;
      }
      const p1 = { ...p }, o = { t0: 10, dur: du, T: 80 };
      if (sh === "k") { o.kdrop = Math.min(90, Math.max(0, sz)); o.dur = 0; } else p1[sh] = p[sh] * (1 + sz / 100);
      const r = E.solowShock(p, p1, o), P = r.path, L = P.map(z => z.t - 10);
      const peakG = Math.max(...P.slice(10, 30).map(z => z.gr)), minG = Math.min(...P.slice(10, 30).map(z => z.gr)), lr = P[P.length - 1].dev;
      $("solTiles").innerHTML = [tile("Efecto sobre el producto por trabajador a 70 años", sg(lr, 1) + "%", "Respecto de la tendencia sin shock", true), tile("Crecimiento en el año del shock", nf(P[10].gr, 2) + "%", "Tendencia " + nf(p.g * 100, 2) + "%"), tile("Crecimiento máximo y mínimo", nf(peakG, 2) + "% / " + nf(minG, 2) + "%", "Primeros 20 años"), tile("Nuevo capital de estado estacionario", nf(r.ks1, 2), "Antes " + nf(r.ks0, 2))].join("");
      $("solT1").textContent = "Producto y capital por trabajador efectivo"; $("solT2").textContent = "Producto por trabajador respecto de la tendencia previa y crecimiento";
      chart("solChart", { type: "line", data: { labels: L, datasets: [ds("Producto por trabajador efectivo", P.map(z => z.y), 0, { yAxisID: "y" }), ds("Capital por trabajador efectivo", P.map(z => z.k), 2, { yAxisID: "y1" })] }, options: { scales: { x: { title: { display: true, text: "Años desde el shock" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "y" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "k" } } } } });
      chart("solChart2", { type: "line", data: { labels: L, datasets: [ds("Desvío respecto de la tendencia previa", P.map(z => z.dev), 0, { yAxisID: "y" }), ds("Crecimiento anual", P.map(z => z.gr), 1, { yAxisID: "y1", borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Años desde el shock" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "% respecto de la tendencia" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "% anual" } } } } });
      const MSG = { s: "Más ahorro sube el nivel del producto de largo plazo pero no su tasa de crecimiento: el crecimiento se acelera durante la transición y vuelve a g.", A: "Más productividad sube el producto de inmediato y, además, induce acumulación de capital, que amplifica el efecto en la transición.", n: "Más crecimiento poblacional diluye el capital por trabajador y baja el nivel del producto por trabajador de largo plazo.", d: "Más depreciación exige más inversión solo para reponer capital, y el nivel de largo plazo cae.", g: "Más progreso técnico es lo único que cambia la tasa de crecimiento de largo plazo del producto por trabajador.", k: "La destrucción de capital baja el producto, pero el crecimiento se acelera porque el retorno del capital es más alto, y la economía vuelve a la misma senda." };
      $("solMsg").innerHTML = `<p class="msg">${MSG[sh]}${du && sh !== "k" ? " Al ser transitorio, la economía vuelve a la senda original una vez que el parámetro retoma su valor." : ""}</p>`;
    }
    ["s_s", "s_n", "s_d", "s_g", "s_a", "s_k", "s_A", "s_sz"].forEach(id => $(id).addEventListener("input", solRun)); ["s_sh", "s_du"].forEach(id => $(id).addEventListener("change", solRun));
    function csRun() {
      [["csZ", 1], ["csA", 1], ["csB", 1], ["csI", 1], ["csT", 1]].forEach(([i, d]) => out(i, d));
      const p = { al: val("csA"), be: val("csB"), a: val("csI"), piT: val("csT"), shock: $("csS").value, size: val("csZ") }, r = E.cs3(p, 12), P = r.path;
      const sac = P.reduce((s, z) => s + Math.min(0, z.y), 0), half = P.findIndex((z, t) => t > 0 && Math.abs(z.pi - r.piStar) < 0.1 * Math.abs(P[0].pi - r.piStar || p.size));
      $("csTiles").innerHTML = [tile("Inflación en el período del shock", nf(P[0].pi, 2) + "%", "Meta " + nf(r.piStar, 1) + "%", true), tile("Respuesta de la tasa real", sg(P[0].r - r.rs, 2) + " pp", "Tasa neutral " + nf(r.rsNew, 2) + "%"), tile("Producto perdido acumulado", nf(sac, 2), "Suma de brechas negativas"), tile("Períodos para cerrar el 90%", half > 0 ? half : "más de 12", "Del desvío inicial de la inflación")].join("");
      // v42 (auditoría M12): el eje de la brecha se ajusta a la trayectoria completa
      const yM = Math.max(4, Math.ceil(Math.max(...P.map(z => Math.abs(z.y))) * 1.15)), ys = [-yM, yM], MR = ps => ys.map(y => ({ x: y, y: ps - y / (p.al * p.be) }));
      const sets = [ds("Regla monetaria (MR)", MR(r.piStar), 4, { showLine: true, pointRadius: 0 })];
      if (p.shock === "meta") sets.push(ds("MR con la meta anterior", MR(p.piT), 4, { showLine: true, pointRadius: 0, borderDash: [5, 4] }));
      P.slice(0, 4).forEach((z, t) => sets.push(ds("PC del período " + t, ys.map(y => ({ x: y, y: z.piPrev + p.al * y + z.eps })), 2, { showLine: true, pointRadius: 0, borderWidth: 1, borderDash: t ? [3, 3] : [] })));
      sets.push(ds("Trayectoria", P.map(z => ({ x: z.y, y: z.pi })), 1, { showLine: true, pointRadius: 4, tension: 0 }));
      const piv = P.map(z => z.pi).concat([p.piT, r.piStar]);
      chart("csDia", { type: "scatter", data: { datasets: sets }, options: { plugins: { legend: { labels: { filter: i => !i.text.startsWith("PC del período 1") && !i.text.startsWith("PC del período 2") && !i.text.startsWith("PC del período 3") } } }, interaction: { mode: "nearest", intersect: true }, scales: { x: { min: -yM, max: yM, title: { display: true, text: "Brecha de producto (y)" } }, y: { min: Math.min(...piv) - 2, max: Math.max(...piv) + 2, title: { display: true, text: "Inflación (π, %)" } } } } });
      chart("csIrf", { type: "line", data: { labels: P.map(z => z.t), datasets: [ds("Inflación", P.map(z => z.pi), 1), ds("Brecha de producto", P.map(z => z.y), 0), ds("Tasa real", P.map(z => z.r), 3)] }, options: { scales: { x: { title: { display: true, text: "Período" } }, y: { title: { display: true, text: "%" } } } } });
      const MSG = { inf: "El shock de costos sube la inflación y desplaza la curva de Phillips hacia arriba. El banco central sube la tasa real para abrir una brecha negativa y la economía baja por la regla monetaria hasta volver a la meta.", dem: "La demanda sube el producto y, con un período de rezago, la inflación. Como el shock es permanente, la tasa neutral sube y el banco central tiene que llevar la tasa por encima de ese nuevo nivel para desinflar.", meta: "Con una meta más baja la regla monetaria se desplaza hacia abajo. El banco central sube la tasa y acepta una recesión transitoria hasta que la inflación converge a la nueva meta." };
      $("csMsg").innerHTML = `<p class="msg">${MSG[p.shock]} Con más aversión a la inflación (β) la regla se aplana: la desinflación es más rápida pero la recesión es más profunda.</p>`;
    }
    ["csS"].forEach(id => $(id).addEventListener("change", csRun)); ["csZ", "csA", "csB", "csI", "csT"].forEach(id => $(id).addEventListener("input", csRun));
    function ramRun() {
      [["r_al", 2], ["r_de", 3], ["r_th", 1], ["r_n", 3], ["r_g", 3], ["r_k", 2], ["r_sz", 0]].forEach(([i, d]) => out(i, d)); $("r_rho").textContent = nf(val("r_rh"), 3);
      const p = { al: val("r_al"), de: val("r_de"), rho: val("r_rh"), th: val("r_th"), n: val("r_n"), g: val("r_g"), A: 1, G: 0, k0: val("r_k") }, sh = $("r_sh").value, sz = val("r_sz");
      $("r_k").disabled = sh !== "none"; $("r_sz").disabled = sh === "none";
      const okP = q => q.rho + q.th * q.g > q.n + q.g;
      const ramNo = txt => { sinGraf(["ramPh", "ramT", "ramR"]); $("ramMsg").innerHTML = ""; $("ramTiles").innerHTML = '<p class="msg warn">' + txt + '</p>'; };
      if (!okP(p)) { sinGraf(["ramPh", "ramT", "ramR"]); $("ramMsg").innerHTML = ""; $("ramTiles").innerHTML = '<p class="msg warn">Hace falta ρ + θg mayor que n + g para que la utilidad sea acotada. Subí la tasa de descuento o la aversión al riesgo.</p>'; return; }
      const lineXY = (arr, kmax) => arr.filter(z => z.k <= kmax && z.c >= 0).map(z => ({ x: z.k, y: z.c }));
      const xT = t => ({ x: { title: { display: true, text: t }, ticks: { maxTicksLimit: 8 } } });
      if (sh === "none") {
        const r = E.ramsey(p); if (r.err) return ramNo(r.err);
        const ys = r.f(r.ks);
        $("ramTiles").innerHTML = [tile("Capital por trabajador efectivo", nf(r.ks, 2), "Regla de oro " + nf(r.kgold, 2), true), tile("Consumo de estado estacionario", nf(r.cs, 3), "Producto " + nf(ys, 3)), tile("Tasa de ahorro implícita", nf((1 - r.cs / ys) * 100) + "%", "Regla de oro: " + nf(p.al * 100, 0) + "%"), tile("Consumo inicial elegido", nf(r.path[0].c, 3), r.path[0].c < r.cs ? "Debajo del estacionario: se ahorra para acumular" : "Encima del estacionario: se desacumula")].join("");
        const cmax = Math.max(...r.loci.map(z => z.c)) * 1.15, kmax = Math.max(r.ks * 2.2, r.path[0].k * 1.1);
        chart("ramPh", { type: "scatter", data: { datasets: [ds("k̇ = 0", lineXY(r.loci, kmax), 2, { showLine: true, pointRadius: 0 }), ds("ċ = 0", [{ x: r.ks, y: 0 }, { x: r.ks, y: cmax }], 3, { showLine: true, pointRadius: 0 }), ds("Sendero de ensilladura", r.path.map(z => ({ x: z.k, y: z.c })), 0, { showLine: true, pointRadius: 0, borderWidth: 3 }), ds("Punto inicial", [{ x: r.path[0].k, y: r.path[0].c }], 1, { pointRadius: 6 }), ds("Estado estacionario", [{ x: r.ks, y: r.cs }], 4, { pointRadius: 6 })] }, options: { interaction: { mode: "nearest", intersect: true }, scales: { x: { min: 0, max: kmax, title: { display: true, text: "Capital por trabajador efectivo (k)" } }, y: { min: 0, max: cmax, title: { display: true, text: "Consumo por trabajador efectivo (c)" } } } } });
        const T = r.path.filter((_, i) => i % 2 === 0);
        chart("ramT", { type: "line", data: { labels: T.map(z => nf(z.t, 0)), datasets: [ds("Capital (k)", T.map(z => z.k), 0, { yAxisID: "y" }), ds("Consumo (c)", T.map(z => z.c), 1, { yAxisID: "y1" })] }, options: { scales: { ...xT("Años"), y: { title: { display: true, text: "k" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "c" } } } } });
        chart("ramR", { type: "line", data: { labels: T.map(z => nf(z.t, 0)), datasets: [ds("Tasa de interés real", T.map(z => z.r), 3)] }, options: { plugins: { legend: { display: false } }, scales: { ...xT("Años"), y: { title: { display: true, text: "% anual" } } } } });
        $("ramMsg").innerHTML = ""; return;
      }
      const p1 = { ...p };
      if (sh === "G") { if (sz < 0) return ramNo("El gasto público parte de cero: no se puede reducir. Elegí un aumento."); const r0 = E.ramsey(p); if (r0.err) return ramNo(r0.err); p1.G = sz / 100 * r0.f(r0.ks); } else p1[sh] = p[sh] * (1 + sz / 100);
      if (!okP(p1)) return ramNo("Con ese shock deja de cumplirse ρ + θg > n + g.");
      const R = E.ramseyShock(p, p1, 10); if (R.err) return ramNo(R.err);
      const r0 = R.r0, r1 = R.r1, jump = r1.path[0].c;
      $("ramTiles").innerHTML = [tile("Salto del consumo al anunciarse", sg((jump / r0.cs - 1) * 100) + "%", "De " + nf(r0.cs, 3) + " a " + nf(jump, 3), true), tile("Consumo de largo plazo", sg((r1.cs / r0.cs - 1) * 100) + "%", "Nuevo valor " + nf(r1.cs, 3)), tile("Capital de largo plazo", sg((r1.ks / r0.ks - 1) * 100) + "%", "Nuevo valor " + nf(r1.ks, 2)), tile("Tasa real de largo plazo", nf((r1.fp(r1.ks) - p1.de) * 100, 2) + "%", "Antes " + nf((r0.fp(r0.ks) - p.de) * 100, 2) + "%")].join("");
      const kmax = Math.max(r0.ks, r1.ks) * 2, cmax = Math.max(...r0.loci.concat(r1.loci).filter(z => z.k <= kmax).map(z => z.c)) * 1.2;
      chart("ramPh", { type: "scatter", data: { datasets: [
        ds("k̇ = 0 inicial", lineXY(r0.loci, kmax), 2, { showLine: true, pointRadius: 0, borderDash: [5, 4], borderWidth: 1.5 }), ds("ċ = 0 inicial", [{ x: r0.ks, y: 0 }, { x: r0.ks, y: cmax }], 3, { showLine: true, pointRadius: 0, borderDash: [5, 4], borderWidth: 1.5 }),
        ds("k̇ = 0 nueva", lineXY(r1.loci, kmax), 2, { showLine: true, pointRadius: 0 }), ds("ċ = 0 nueva", [{ x: r1.ks, y: 0 }, { x: r1.ks, y: cmax }], 3, { showLine: true, pointRadius: 0 }),
        ds("Salto y sendero", [{ x: r0.ks, y: r0.cs }].concat(r1.path.map(z => ({ x: z.k, y: z.c }))), 0, { showLine: true, pointRadius: 0, borderWidth: 3 }),
        ds("Estado inicial", [{ x: r0.ks, y: r0.cs }], 1, { pointRadius: 6 }), ds("Estado final", [{ x: r1.ks, y: r1.cs }], 4, { pointRadius: 6 })
      ] }, options: { interaction: { mode: "nearest", intersect: true }, scales: { x: { min: 0, max: kmax, title: { display: true, text: "Capital por trabajador efectivo (k)" } }, y: { min: 0, max: cmax, title: { display: true, text: "Consumo por trabajador efectivo (c)" } } } } });
      const T = R.path.filter((_, i) => i % 2 === 0);
      chart("ramT", { type: "line", data: { labels: T.map(z => nf(z.t, 0)), datasets: [ds("Capital (k)", T.map(z => z.k), 0, { yAxisID: "y", tension: 0 }), ds("Consumo (c)", T.map(z => z.c), 1, { yAxisID: "y1", tension: 0 })] }, options: { scales: { ...xT("Años desde el shock"), y: { title: { display: true, text: "k" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "c" } } } } });
      chart("ramR", { type: "line", data: { labels: T.map(z => nf(z.t, 0)), datasets: [ds("Tasa de interés real", T.map(z => z.r), 3, { tension: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { ...xT("Años desde el shock"), y: { title: { display: true, text: "% anual" } } } } });
      const MSG = { A: "Con más productividad sube el retorno del capital. Si θ es alto domina el efecto ingreso y el consumo salta hacia arriba; después capital y consumo crecen hacia el nuevo estado estacionario.", rho: "Hogares más impacientes consumen más hoy: el consumo salta, el capital se desacumula y el estado estacionario tiene menos capital y una tasa real más alta.", G: "Un aumento permanente del gasto financiado con impuestos de suma fija desplaza consumo uno a uno: el consumo cae de golpe y el capital no cambia.", g: "Más progreso técnico sube la tasa real de equilibrio y baja el capital por trabajador efectivo.", de: "Más depreciación baja el capital de estado estacionario; el consumo se ajusta en el momento del shock y después converge." };
      $("ramMsg").innerHTML = `<p class="msg">${MSG[sh]}</p>`;
    }
    ["r_al", "r_de", "r_rh", "r_th", "r_n", "r_g", "r_k", "r_sz"].forEach(id => $(id).addEventListener("input", ramRun)); $("r_sh").addEventListener("change", ramRun);
    function dgRun() {
      [["dgZ", 2], ["dgR", 2], ["dgB", 3], ["dgK", 2], ["dgP", 2], ["dgX", 3], ["dgI", 2]].forEach(([i, d]) => $(i + "o").textContent = nf(val(i), d)); $("dgSo").textContent = nf(val("dgSg"), 1);
      const sh = $("dgS").value, z = val("dgZ") / 4, rz = val("dgR");
      const q = { be: val("dgB"), sig: val("dgSg"), kap: val("dgK"), fpi: val("dgP"), fx: val("dgX"), ri: val("dgI"), rr: sh === "dem" ? rz : 0.5, ru: sh === "cos" ? rz : 0.5, rv: sh === "mon" ? rz : 0.5 };
      const r = E.dsgeIrf(q, sh, z, 16), r2 = $("dgCmp").checked ? E.dsgeIrf({ ...q, fpi: q.fpi * 2 }, sh, z, 16) : null;
      if (!r.ok) { sinGraf(["dg1", "dg2", "dg3", "dg4"]); $("dgMsg").innerHTML = ""; $("dgTiles").innerHTML = '<p class="msg warn">' + (r.det ? "El modelo no tiene una solución estable con estos parámetros." : "Con estos parámetros no se cumple el principio de Taylor (κ(φπ − 1) + (1 − β)φx ≤ 0): hay múltiples equilibrios y no se informa una solución.") + '</p>'; return; }
      const P = r.path;
      $("dgTiles").innerHTML = [tile("Brecha de producto al impacto", sg(P[0].x, 2) + "%", "Desvío respecto del potencial", true), tile("Inflación al impacto", sg(P[0].pi, 2) + " pp", "Anualizada"), tile("Tasa nominal al impacto", sg(P[0].i, 2) + " pp", "Anualizada"), tile("Determinación", r.det ? "Sí" : "No", r.det ? "Se cumple el principio de Taylor" : "Hay múltiples equilibrios")].join("");
      const L = P.map(z => z.t);
      [["dg1", "x"], ["dg2", "pi"], ["dg3", "i"], ["dg4", "r"]].forEach(([id, k], j) => chart(id, { type: "line", data: { labels: L, datasets: [ds("φπ = " + nf(q.fpi, 2), P.map(z => z[k]), 0)].concat(r2 && r2.ok ? [ds("φπ = " + nf(q.fpi * 2, 2), r2.path.map(z => z[k]), 1, { borderDash: [5, 4] })] : []) }, options: { plugins: { legend: { display: j === 0 } }, scales: { x: { title: { display: true, text: "Trimestres" } }, y: {} } } }));
      const MSG = { mon: "Una suba transitoria de la tasa sube la tasa real y baja la brecha de producto. Como las expectativas miran hacia adelante, la inflación cae en el mismo trimestre.", dem: "Una suba de la tasa natural expande la demanda; con una regla más agresiva el banco central la compensa mejor y la inflación sube menos.", cos: "Un shock de costos enfrenta al banco central con un dilema: para moderar la inflación tiene que abrir una brecha negativa. Con φπ más alto hay menos inflación y más recesión." };
      $("dgMsg").innerHTML = (r.det ? "" : '<p class="msg warn">No se cumple la condición de determinación κ(φπ − 1) + (1 − β)φx > 0 y el modelo admite infinitas soluciones; se muestra la de mínimo estado, que no es la única.</p>') + `<p class="msg">${MSG[sh]} Todas las respuestas son desvíos respecto del equilibrio.</p>`;
    }
    ["dgS", "dgCmp"].forEach(id => $(id).addEventListener("change", dgRun)); ["dgZ", "dgR", "dgB", "dgSg", "dgK", "dgP", "dgX", "dgI"].forEach(id => $(id).addEventListener("input", dgRun));
    function triRun() {
      csRun();
      $("triTab").tBodies[0].innerHTML = Object.values(E.ESCUELAS).map(s => `<tr><td>${esc(s.n)}</td><td>${nf(s.lam, 2)}</td><td>${nf(s.kap, 2)}</td><td>${nf(s.sig, 2)}</td><td>${nf(s.mul, 2)}</td><td>${nf(s.chi, 2)}</td><td>${nf(s.zet, 2)}</td><td>${nf(s.qe, 3)}</td><td>${nf(s.h, 2)}</td></tr>`).join("");
      $("triDesc").innerHTML = Object.values(E.ESCUELAS).map(s => `<p style="margin:0 0 8px"><b>${esc(s.n)}.</b> ${esc(s.d)}${s.thetaK !== 1 ? " Usa " + nf(s.thetaK, 1) + " veces el traspaso estimado." : ""}</p>`).join("");
    }
    ["m_a", "m_b", "m_c", "m_d", "m_t", "m_p"].forEach(id => $(id).addEventListener("input", merRun)); $("m_pm").addEventListener("change", merRun);
    ["c_a", "c_c", "c_n"].forEach(id => $(id).addEventListener("input", couRun));
    const MODR = { mer: merRun, cou: couRun, mf: mfRun, sol: solRun, ram: ramRun, tri: triRun, dsge: dgRun };
    let modCur = "mer";
    $("modSub").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; modCur = b.dataset.v; $("modSub").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); Object.keys(MODR).forEach(k => { const el = $("mod-" + k); if (el) el.hidden = k !== modCur; }); MODR[modCur](); });

    /* ============ 05 SIMULADOR ============ */
    const SH = { dev: { l: "Devaluación (%)", min: 1, max: 40, st: 0.5, v: 20, p: 0, np: true }, mon: { l: "Suba de tasa (puntos porcentuales)", min: 0.5, max: 10, st: 0.5, v: 2, p: 0.5 }, fis: { l: "Gasto adicional (% del PIB)", min: 0.25, max: 3, st: 0.25, v: 1, p: 0.7 }, cos: { l: "Aumento de costos (% en el trimestre)", min: 0.5, max: 10, st: 0.5, v: 3, p: 0 }, dem: { l: "Demanda externa (% del PIB)", min: 0.25, max: 5, st: 0.25, v: 1, p: 0.6 } };
    $("siEsc").innerHTML = Object.entries(E.ESCUELAS).map(([k, s]) => `<label><input type="checkbox" value="${k}" checked>${esc(s.n)}</label>`).join("");
    $("siReg").innerHTML = Object.entries(E.REGLAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
    $("siOne").innerHTML = Object.entries(E.ESCUELAS).map(([k, s]) => `<option value="${k}">${esc(s.n)}</option>`).join("");
    const CUS = [["lam", "Anclaje de expectativas (λ)", 0, 1, 0.05], ["kap", "Pendiente de la Phillips (κ)", 0, 1, 0.05], ["sig", "Efecto de la tasa real (σ)", 0, 1, 0.05], ["mul", "Multiplicador fiscal (μ)", 0, 2, 0.05], ["chi", "Indexación del tipo de cambio (χ)", 0, 1, 0.05], ["qe", "Efecto del tipo de cambio real (ω)", -0.1, 0.15, 0.005], ["h", "Histéresis (h)", 0, 0.3, 0.01], ["thetaK", "Traspaso, veces el estimado", 0, 3, 0.1]];
    $("siCusBox").innerHTML = CUS.map(([k, n, a, b, st]) => `<label>${n} <output id="cu_${k}o"></output><input type="range" id="cu_${k}" min="${a}" max="${b}" step="${st}" value="${E.ESCUELAS.nk[k]}"></label>`).join("");
    const cusP = () => Object.assign({}, E.ESCUELAS.nk, { n: "Personalizada" }, Object.fromEntries(CUS.map(([k]) => [k, val("cu_" + k)])));
    /* Escenario base del REM (BCRA, mediana): inflación del mes de la encuesta y del siguiente, inflación a 12 meses, TAMAR y
       tipo de cambio al cierre del trimestre de la encuesta y cuatro trimestres después.
       v33: sale de la última encuesta publicada (datos_meta.js, rem_base, lo arma el actualizador); el valor fijo de la
       encuesta de noviembre de 2026 queda solo como respaldo si el release no lo trae. */
    const REMB = (() => {
      const r = (window.ECO_META || {}).rem_base, ok = r && /^\d{4}-\d{2}$/.test(r.encuesta || "") && [r.e12, ...(r.m || []), ...(r.tamar || []), ...(r.tc || [])].every(Number.isFinite) && (r.m.length === 2 || r.m.length === 3) && r.tamar.length === 2 && r.tc.length === 2;
      return ok ? { enc: E.lab(E.mi(r.encuesta)), encuesta: r.encuesta, q0: r.trimestre0, m: r.m, e12: r.e12, tamar: r.tamar, tc: r.tc, fuente: r.fuente, fecha: r.fecha }
        : { enc: "nov 2026", encuesta: "2026-11", q0: "2026-10", m: [1.8, 1.9], e12: 23.5, tamar: [24.0, 22.5], tc: [1616, 2028], respaldo: true };
    })();
    const QL = ["I", "II", "III", "IV"];
    function remBase(H, anc) {
      // trimestre 0 = el de la encuesta: los meses anteriores a la encuesta con la inflación efectiva, el resto con el REM
      // v78 (auditoría técnica 08): cada mes toma el pronóstico de su propio horizonte (0, 1 o 2 meses desde la encuesta). Si la encuesta
      // no trae ese horizonte, se repite el último disponible y el mes queda marcado como imputado.
      const t0 = E.mi(REMB.q0), ts = E.mi(REMB.encuesta); let g = 1; const efectivos = [], imputados = [];
      for (let t = t0; t < t0 + 3; t++) {
        const k = SR.idx.indexOf(t), obs = t < ts && k >= 0 ? SR.S.infm.v[k] : null, h = Math.max(0, t - ts);
        if (obs != null) efectivos.push(t);
        else if (h >= REMB.m.length) imputados.push(t);
        g *= 1 + (obs ?? REMB.m[Math.min(h, REMB.m.length - 1)]) / 100;
      }
      const q0 = (Math.pow(g, 4) - 1) * 100, oct = efectivos.length ? SR.S.infm.v[SR.idx.indexOf(efectivos[0])] : null;
      const pi = [], i = [], tc = [], lab = [];
      for (let t = 0; t <= H; t++) {
        const p = t === 0 ? q0 : t <= 4 ? REMB.e12 : anc + (REMB.e12 - anc) * Math.pow(0.84, t - 4);
        pi.push(p);
        i.push(t <= 4 ? REMB.tamar[0] + (REMB.tamar[1] - REMB.tamar[0]) * t / 4 : REMB.tamar[1] + (p - REMB.e12));
        tc.push(t === 0 ? REMB.tc[0] : t <= 4 ? REMB.tc[0] * Math.pow(REMB.tc[1] / REMB.tc[0], t / 4) : tc[t - 1] * Math.pow(1 + p / 100, 0.25) * Math.pow(REMB.tc[1] / REMB.tc[0] / (1 + REMB.e12 / 100), 0.25));
        lab.push(E.labQ(t0 + 3 * t));
      }
      return { pi, i, tc, lab, q0, oct, t0, ts, efectivos, imputados };
    }
    const y1 = a => (a.slice(1, 5).reduce((acc, v) => acc * Math.pow(1 + v / 100, 0.25), 1) - 1) * 100;
    function siShock() { const s = SH[$("siK").value]; Object.assign($("siSz"), { min: s.min, max: s.max, step: s.st, value: s.v }); $("siP").value = s.p; $("siP").disabled = !!s.np; $("siSzL").textContent = s.l; }
    function siRun() {
      const s = SH[$("siK").value];
      $("siSzo").textContent = nf(val("siSz"), s.st < 1 ? 2 : 1); $("siPo").textContent = nf(val("siP"), 2); $("siThvo").textContent = nf(val("siThv"), 2);
      const mode = $("siMode").value;
      $("siEscBox").hidden = mode !== "esc"; $("siRegBox").hidden = mode !== "esc"; $("siOneBox").hidden = mode !== "reg";
      $("siThManBox").hidden = $("siTh").value !== "man";
      const man = $("siTh").value === "man";
      $("siThNote").textContent = man ? "Se usa el mismo traspaso para todas las variantes." : `θ = ${nf(state.theta, 3)}, ${state.thetaTxt}. La variante nueva clásica usa 0,8 veces ese valor y la estructuralista 1,5 veces.`;
      $("si2Box").hidden = !$("si2On").checked; $("siCusBox").hidden = !$("siCus").checked;
      $("si2Zo").textContent = nf(val("si2Z"), 1); $("si2To").textContent = val("si2T");
      CUS.forEach(([k, , , , st]) => $("cu_" + k + "o").textContent = nf(val("cu_" + k), st < 0.01 ? 3 : 2));
      const shock = [{ k: $("siK").value, size: val("siSz"), pers: val("siP") }];
      if ($("si2On").checked) shock.push({ k: $("si2K").value, size: val("si2Z"), pers: $("si2K").value === "dev" || $("si2K").value === "cos" ? 0 : 0.5, t0: val("si2T") });
      const getS = k => k === "cus" ? cusP() : E.ESCUELAS[k];
      const P = k => Object.assign({}, getS(k), { theta: man ? val("siThv") : state.theta * getS(k).thetaK });
      let sc = [];
      if (mode === "esc") { const rg = $("siReg").value; const keys = [...$("siEsc").querySelectorAll("input:checked")].map(i => i.value); if ($("siCus").checked) keys.push("cus"); sc = keys.map(k => ({ n: getS(k).n, c: k === "cus" ? 5 : Object.keys(E.ESCUELAS).indexOf(k), s: E.simular(P(k), rg, shock), diverge: E.diverge(P(k), rg, shock), P: P(k), regla: rg })); }
      else { const k = $("siOne").value; sc = Object.entries(E.REGLAS).map(([r, n], j) => ({ n, c: j, s: E.simular(P(k), r, shock), diverge: E.diverge(P(k), r, shock), P: P(k), regla: r })); }
      // v33: aviso cuando una variante no vuelve al equilibrio (la inflación y el dólar se retroalimentan más rápido de lo que la regla los frena)
      // v42 (auditoría M01): dos diagnósticos por separado y antes de los gráficos. El de estabilidad del sistema no depende del tamaño
      // del shock (radio espectral de la matriz de transición); el de divergencia mira la trayectoria con este shock a 160 trimestres.
      { const st = sc.map(x => ({ n: x.n, ...E.estabilidadSim(x.P, x.regla) })), ins = st.filter(x => !x.estable), lenta = st.filter(x => x.estable && x.vidaMedia > 16);
        $("siDiag").className = "msg" + (ins.length ? " warn" : "");
        $("siDiag").textContent = (ins.length ? "Estabilidad del sistema: " + ins.map(x => x.n + " (radio " + nf(x.radio, 3) + ")").join(", ") + (ins.length === 1 ? " es inestable" : " son inestables") + ": hay al menos una dirección en la que cualquier desvío crece, aunque no todos los shocks la activen. Esas trayectorias no son proyecciones. " : "Estabilidad del sistema: todas las variantes son estables (radio espectral menor que 1). ")
          + (lenta.length ? "Con persistencia alta: " + lenta.map(x => x.n + " (radio " + nf(x.radio, 3) + ", vida media de unos " + nf(x.vidaMedia, 0) + " trimestres)").join(", ") + "; en 16 trimestres el efecto todavía no se disipa y eso no prueba que sea permanente." : ""); }
      // v84 (auditoría 03): la conclusión del diagnóstico también va junto al título de cada gráfico (quien llega por «Ir a» la lee antes que la curva)
      { const ins = sc.map(x => ({ n: x.n, ...E.estabilidadSim(x.P, x.regla) })).filter(x => !x.estable), t = ins.length ? (ins.length === 1 ? "Variante inestable: " : "Variantes inestables: ") + ins.map(x => x.n + " (radio espectral " + nf(x.radio, 3) + ")").join(", ") + ". Esa trayectoria no debe leerse como una proyección." : "";
        [1, 2, 3, 4].forEach(i => { const e = $("si" + i + "a"), cv = $("si" + i); if (!e) return; e.hidden = !t; e.textContent = t; if (cv) { if (t) cv.setAttribute("aria-describedby", "si" + i + "a"); else cv.removeAttribute("aria-describedby"); } }); }
      { const dv = sc.filter(x => x.diverge); $("siEstab").hidden = !dv.length; $("siEstab").textContent = dv.length ? "Trayectoria con este shock, sin convergencia: " + dv.map(x => x.n).join(", ") + ". Con estos parámetros la inflación y el tipo de cambio se retroalimentan más rápido de lo que la política los frena, así que la trayectoria se aleja cada vez más del escenario base. Los valores del trimestre 16 no son un nuevo equilibrio: muestran una dinámica explosiva." : ""; }
      if (!sc.length) { $("siDiag").textContent = ""; $("siTab").tBodies[0].innerHTML = '<tr><td colspan="6">Elegí al menos una variante.</td></tr>'; Object.keys(CH).filter(k => k.startsWith("si")).forEach(k => { CH[k].destroy(); delete CH[k]; }); return; }
      const rem = $("siBase").value === "rem", H = sc[0].s.length - 1, B = rem ? remBase(H, val("siAnc")) : null;
      $("siAncL").hidden = !rem; $("siAnco").textContent = nf(val("siAnc"), 1);
      $("siBaseNote").textContent = rem ? `El trimestre 0 es el ${E.labQ(B.t0)} (${B.efectivos.length ? B.efectivos.map(t => E.lab(t).split(" ")[0]).join(" y ") + (B.efectivos.length > 1 ? " efectivos, " : " efectivo, ") : ""}${[0, 1, 2].map(k => B.t0 + k).filter(t => !B.efectivos.includes(t)).map(t => E.lab(t).split(" ")[0]).join(" y ")} del REM de ${REMB.enc}${B.imputados && B.imputados.length ? "; la encuesta no trae " + B.imputados.map(t => E.lab(t).split(" ")[0]).join(" ni ") + ", que repite el último pronóstico mensual (imputado)" : ""}). Durante el primer año el escenario base sigue al REM: ${nf(REMB.e12, 1)}% de inflación a 12 meses, TAMAR de ${nf(REMB.tamar[0], 1)}% a ${nf(REMB.tamar[1], 1)}% y dólar mayorista de $${nf(REMB.tc[0], 0)} a $${nf(REMB.tc[1], 0)}. Después la inflación converge al valor que elijas, con la tasa real constante. Los shocks se suman a ese escenario.` : "Todas las variables se miden como desvíos respecto de un equilibrio estable sin shocks.";
      const labs = rem ? B.lab : sc[0].s.map(z => z.t);
      const nom = x => { let lv = 1; return x.s.map((z, t) => { if (t > 0) lv *= 1 + z.de / 100; return B.tc[t] * lv; }); };
      const val4 = { pi: x => x.s.map((z, t) => rem ? B.pi[t] + z.pi : z.pi), Y: x => x.s.map(z => z.Y), i: x => x.s.map((z, t) => rem ? B.i[t] + z.i : z.i), q: x => rem ? nom(x) : x.s.map(z => z.q) };
      const baseL = { pi: B && B.pi, i: B && B.i, q: B && B.tc };
      $("si1n").textContent = rem ? "% anualizado, nivel" : "puntos porcentuales anualizados"; $("si3h").textContent = rem ? "Tasa de interés (TAMAR)" : "Tasa de interés nominal"; $("si3n").textContent = rem ? "% nominal anual, nivel" : "puntos porcentuales";
      $("si4h").textContent = rem ? "Tipo de cambio mayorista" : "Tipo de cambio real"; $("si4n").textContent = rem ? "$ por dólar, nivel" : "% (suba es depreciación real)";
      [["si1", "pi"], ["si2", "Y"], ["si3", "i"], ["si4", "q"]].forEach(([id, k], j) => chart(id, { type: "line", data: { labels: labs, datasets: sc.map(x => ds(x.n, val4[k](x), x.c, { tension: 0.2 })).concat(rem && baseL[k] ? [ds("REM sin shock", baseL[k], 7, { borderDash: [5, 4], tension: 0.2, borderColor: "#8a94a3", backgroundColor: "#8a94a3" })] : []) }, options: { plugins: { legend: { display: j === 0 } }, scales: { x: { title: { display: true, text: "Trimestres" }, ticks: { maxTicksLimit: 9 } }, y: {} } } }));
      const RF = { taylor: "i<sub>t</sub> = 0,5 i<sub>t−1</sub> + 0,5 (1,5 π<sub>t</sub> + 0,5 y<sub>t</sub>)", agreg: "i<sub>t</sub> = 0,5 i<sub>t−1</sub> + 0,5 · 1,2 (π<sub>t</sub> + 4 Δy<sub>t</sub>), la tasa sube cuando el ingreso nominal crece por encima de la meta de dinero", fija: "i<sub>t</sub> constante (solo se mueve con el shock de política)" };
      const SHN = { dev: "devaluación", mon: "suba de la tasa de política", fis: "expansión fiscal", cos: "shock de costos", dem: "shock de demanda externa" };
      const parRows = (mode === "esc" ? [...$("siEsc").querySelectorAll("input:checked")].map(i => i.value).concat($("siCus").checked ? ["cus"] : []) : [$("siOne").value]).map(k => { const q = P(k); return `<tr><td>${esc(getS(k).n)}</td><td>${nf(q.lam, 2)}</td><td>${nf(q.kap, 2)}</td><td>${nf(q.sig, 2)}</td><td>${nf(q.rho, 2)}</td><td>${nf(q.mul, 2)}</td><td>${nf(q.chi, 2)}</td><td>${nf(q.zet, 2)}</td><td>${nf(q.qe, 3)}</td><td>${nf(q.h, 2)}</td><td>${nf(q.theta, 3)}</td></tr>`; }).join("");
      $("siModel").innerHTML = `<p style="margin:0 0 10px">Modelo semi-estructural de economía abierta, trimestral, con las variables medidas como desvíos respecto de un escenario sin shock${rem ? ", que se suman al escenario base del REM" : ""}. Shock: ${SHN[shock[0].k]} de ${nf(shock[0].size, 2)} en el trimestre 1, persistencia ${nf(shock[0].pers, 2)}${shock[1] ? `; segundo shock: ${SHN[shock[1].k]} de ${nf(shock[1].size, 2)} desde el trimestre ${shock[1].t0}` : ""}.</p>
      <div class="eq">Demanda: y<sub>t</sub> = ρ y<sub>t−1</sub> − σ (i<sub>t−1</sub> − π<sup>e</sup><sub>t</sub>)/4 + ω q<sub>t−1</sub> + μ g<sub>t</sub> + d<sub>t</sub> − 0,4 c<sub>t</sub><br>Precios: π<sub>t</sub> = π<sup>e</sup><sub>t</sub> + κ y<sub>t</sub> + 4θ Δe<sub>t</sub> + 4 c<sub>t</sub> &nbsp;·&nbsp; Expectativas: π<sup>e</sup><sub>t</sub> = (1 − λ) π<sub>t−1</sub><br>Tipo de cambio: Δe<sub>t</sub> = χ π<sub>t−1</sub>/4 − ζ (i<sub>t−1</sub> − π<sup>e</sup><sub>t</sub>)/4 − 0,1 q<sub>t−1</sub> + e<sub>t</sub> &nbsp;·&nbsp; Tipo de cambio real: q<sub>t</sub> = q<sub>t−1</sub> + Δe<sub>t</sub> − π<sub>t</sub>/4<br>Histéresis: producto potencial<sub>t</sub> = potencial<sub>t−1</sub> + h y<sub>t−1</sub><br>Política: ${mode === "esc" ? RF[$("siReg").value] : "se comparan las tres reglas: " + Object.values(RF).join("; ")}</div>
      <div class="scroll" style="margin-top:10px"><table class="stack"><thead><tr><th>Escenario</th><th>λ</th><th>κ</th><th>σ</th><th>ρ</th><th>μ</th><th>χ</th><th>ζ</th><th>ω</th><th>h</th><th>θ</th></tr></thead><tbody>${parRows}</tbody></table></div>
      <p class="note">λ anclaje de expectativas, κ pendiente de la Phillips, σ efecto de la tasa real, ρ inercia de la demanda, μ multiplicador fiscal, χ indexación del tipo de cambio, ζ efecto de la tasa sobre el tipo de cambio, ω efecto del tipo de cambio real sobre la demanda, h histéresis, θ traspaso a precios. Para el modelo con expectativas racionales, ver DSGE en Modelos económicos.</p>`;
      const dot = c => `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${c};margin-right:6px"></span>`;
      if (rem) {
        $("siTabH").innerHTML = "<th>Escenario</th><th>Inflación del primer año</th><th>Pico de inflación anualizada</th><th>Inflación al trimestre 16</th><th>Producto acumulado</th><th>Dólar a fines del primer año</th>";
        $("siTab").tBodies[0].innerHTML = `<tr><td>${dot("#8a94a3")}REM sin shock</td><td>${nf(y1(B.pi), 1)}%</td><td>${nf(Math.max(...B.pi.slice(1)), 1)}%</td><td>${nf(B.pi[H], 1)}%</td><td>0,0</td><td>$${nf(B.tc[4], 0)}</td></tr>` + sc.map(x => { const p = val4.pi(x), r = E.resumen(x.s), tc = nom(x); return `<tr><td>${dot(PAL[x.c])}${esc(x.n)}</td><td>${nf(y1(p), 1)}%</td><td>${nf(Math.max(...p.slice(1)), 1)}%</td><td>${nf(p[H], 1)}%</td><td>${sg(r.cumY)}</td><td>$${nf(tc[4], 0)}</td></tr>`; }).join("");
      } else {
        $("siTabH").innerHTML = "<th>Escenario</th><th>Pico de inflación</th><th>Inflación al trimestre 16</th><th>Producto acumulado</th><th>Producto al trimestre 16</th><th>Tipo de cambio real al trimestre 16</th>";
        $("siTab").tBodies[0].innerHTML = sc.map(x => { const r = E.resumen(x.s), q = x.s[x.s.length - 1].q; return `<tr><td>${dot(PAL[x.c])}${esc(x.n)}</td><td>${sg(r.piMax)} pp</td><td>${sg(r.piFin)} pp</td><td>${sg(r.cumY)}</td><td>${sg(r.Yfin)}%</td><td>${sg(q)}%</td></tr>`; }).join("");
      }
      try { siEfecto(); } catch (e) { /* el resumen es accesorio */ }
    }
    // v77 · UX09: junto al supuesto, qué cambió: el escenario con el shock contra el de referencia, con la diferencia y su unidad,
    // y un acceso a las trayectorias; se lee de la misma tabla de resultados, así ambas dicen lo mismo
    function siEfecto() {
      const caja = $("siEfecto"), tb = $("siTab"); if (!caja || !tb) return;
      // el panel de supuestos se reordena al abrir: el resumen va justo después del campo del tamaño del shock, donde esté
      { const c = $("siSz").closest("label"); caja.classList.add("ctl-fija"); if (c && c.nextElementSibling !== caja) c.after(caja); }
      const H = [...tb.tHead.querySelectorAll("th")].map(t => t.textContent.trim()), F = [...tb.tBodies[0].rows].map(r => [...r.cells].map(c => c.textContent.trim()));
      if (F.length < 1 || H.length < 3) { caja.innerHTML = ""; return; }
      const conBase = /sin shock/i.test(F[0][0]) && F.length > 1, alt = conBase ? F[1] : F[0], base = conBase ? F[0] : null;
      const aNum = s => { const m = /-?\d[\d.]*(,\d+)?/.exec(String(s)); return m ? parseFloat(m[0].replace(/\./g, "").replace(",", ".")) : NaN; };
      const dif = (x, y) => { const a = aNum(x), b = aNum(y); if (!isFinite(a) || !isFinite(b)) return ""; if (/%\s*$/.test(x) && /%\s*$/.test(y)) return "diferencia: " + sg(a - b, 1) + " pp"; if (/^\$/.test(x) && b) return "diferencia: " + sg((a / b - 1) * 100, 1) + "%"; return ""; };
      const filas = [1, 2].map(j => { const d = base ? dif(alt[j], base[j]) : ""; return `<li><b>${esc(H[j])}:</b> ${esc(alt[j])}${base ? ` <span class="mute">(sin shock: ${esc(base[j])}${d ? "; " + d : ""})</span>` : ""}</li>`; }).join("");
      caja.innerHTML = `<p class="si-efecto-t">Con ${esc(alt[0])}${base ? ", frente al escenario sin shock" : ", en desvíos respecto del equilibrio"}:</p><ul>${filas}</ul><button type="button" class="lnk" data-si-tray>Ver trayectorias</button>`;
    }
    document.addEventListener("click", e => { if (e.target.closest("[data-si-tray]")) { const c = $("si1"); if (c) { const card = c.closest(".card") || c; window.scrollTo({ top: card.getBoundingClientRect().top + scrollY - 76 }); } } });
    $("siK").addEventListener("change", () => { siShock(); siRun(); });
    ["siSz", "siP", "siThv", "si2Z", "si2T"].forEach(id => $(id).addEventListener("input", siRun));
    ["si2On", "si2K", "siCus"].forEach(id => $(id).addEventListener("change", siRun));
    $("siCusBox").addEventListener("input", siRun);
    ["siMode", "siReg", "siOne", "siTh", "siBase"].forEach(id => $(id).addEventListener("change", siRun)); $("siAnc").addEventListener("input", siRun);
    $("siEsc").addEventListener("change", siRun);
    return { MODR, siRun, siShock, REMB, getMod: () => modCur, setMod: v => { modCur = v; } };
  };

  /* ======================================================================================================================
     cuentaCorriente · modelo intertemporal de la cuenta corriente · antes app2.js
     ====================================================================================================================== */
  ETAPAS.cuentaCorriente = function (c) {
    const { A, E, $, nf, sg, PAL, chart, ds, tile, val, outs } = c;
    function cuRun() {
      outs([["cuR", 2], ["cuSh", 0], ["cuRho", 2], ["cuB", 0], ["cuL", 0]]);
      const o = { r: val("cuR"), b0: val("cuB"), ybar: 100, shock: val("cuSh"), rho: val("cuRho"), t0: 2, H: 20, stop: $("cuSt").checked, limit: val("cuL"), tipo: $("cuTipo").value };
      $("cuTipo").disabled = !o.stop;
      const P = E.currentAccount(o), Q0 = E.currentAccount({ ...o, stop: false }), L = P.map(z => z.t - 2);
      const cDrop = (P[2].c / P[1].c - 1) * 100, cDrop0 = (Q0[2].c / Q0[1].c - 1) * 100, caMin = Math.min(...P.map(z => z.ca)), bMin = Math.min(...P.map(z => z.b));
      $("cuTiles").innerHTML = [tile("Cambio del consumo al impacto", sg(cDrop, 1) + "%", o.stop ? "Sin frenazo sería " + sg(cDrop0, 1) + "%" : o.shock ? "El ingreso " + (o.shock < 0 ? "cae " : "sube ") + nf(Math.abs(o.shock), 0) + "%" : "Sin shock al ingreso", true), tile("Cuenta corriente mínima", sg(caMin, 1) + "% del ingreso", ""), tile("Activos externos mínimos", sg(bMin, 1) + "% del ingreso", ""), tile("Restricción activa", P.some(z => z.bind) ? "Sí" : "No", o.stop ? "Límite de deuda " + nf(o.limit, 0) + "%" : "Sin límite")].join("");
      chart("cuC1", { type: "line", data: { labels: L, datasets: [ds("Ingreso", P.map(z => z.y), 3, { tension: 0 }), ds("Consumo", P.map(z => z.c), 0, { tension: 0 })].concat(o.stop ? [ds("Consumo sin frenazo", Q0.map(z => z.c), 0, { borderDash: [5, 4], tension: 0 })] : []) }, options: { scales: { x: { title: { display: true, text: "Períodos desde el shock" } }, y: { title: { display: true, text: "Nivel (ingreso permanente = 100)" } } } } });
      chart("cuC2", { type: "bar", data: { labels: L, datasets: [{ label: "Cuenta corriente", data: P.map(z => z.ca), backgroundColor: P.map(z => z.ca < 0 ? PAL[3] : PAL[0]) }, { type: "line", label: "Activos externos", data: P.map(z => z.b), borderColor: PAL[3], backgroundColor: PAL[3], pointRadius: 0, borderWidth: 2 }] }, options: { scales: { x: { title: { display: true, text: "Períodos desde el shock" } }, y: { title: { display: true, text: "% del ingreso" } } } } });
      // v42 (auditoría M19): el texto depende del signo del shock y del tipo de límite
      const neg = o.shock < 0, exceso = o.stop && o.tipo === "stock" && o.b0 < -o.limit ? -o.limit - o.b0 : 0;
      const base = !o.shock ? "Sin shock al ingreso, el consumo se mantiene en el ingreso permanente." : o.rho < 0.99
        ? (neg ? "Un shock transitorio se absorbe con la cuenta corriente: el país se endeuda afuera y el consumo cae mucho menos que el ingreso." : "Un aumento transitorio del ingreso se ahorra afuera: la cuenta corriente pasa a superávit y el consumo sube mucho menos que el ingreso.")
        : "Un shock permanente no se puede suavizar: el consumo se ajusta de una vez y la cuenta corriente casi no se mueve.";
      const fren = !o.stop ? "Activá el frenazo súbito para ver qué pasa cuando el mundo deja de prestar."
        : !P.some(z => z.bind) ? "Con estos datos el límite no llega a operar."
        : exceso > 0 ? "El límite es al stock: la deuda inicial supera el máximo en " + nf(exceso, 1) + "% del ingreso y ese exceso se cancela de inmediato, por eso el consumo cae mucho más que el ingreso. Con un límite a la deuda nueva, la existente se refinanciaría."
        : "Con el frenazo súbito el financiamiento externo desaparece justo cuando más se necesita y el consumo tiene que acompañar al ingreso, como pasó en Argentina en 2001 y 2018.";
      $("cuMsg").innerHTML = `<p class="msg">${base} ${fren}</p>`;
    }
    document.querySelectorAll("#mod-ca input").forEach(i => i.addEventListener(i.type === "checkbox" ? "change" : "input", cuRun)); $("cuTipo").addEventListener("change", cuRun);
    A.MODR.ca = cuRun;

  };

  /* ======================================================================================================================
     modelosMacro · Stackelberg, Bertrand y colusión; IS-LM; OA-DA; Dornbusch; crisis de balanza de pagos; Cagan; economía
     dependiente · antes app5.js
     ====================================================================================================================== */
  ETAPAS.modelosMacro = function (c) {
    const { A, E, $, S, idx, nf, sg, chart, ds, tile, val, outs } = c;
    function olRun() {
      outs([["olA", 0], ["olC1", 0], ["olC2", 0], ["olBA", 0], ["olBC", 0], ["olBD", 2], ["olN", 0], ["olR", 0]]);
      const m = $("olM").value; $("olStk").hidden = m !== "stk"; $("olBer").hidden = m !== "ber"; $("olCol").hidden = m !== "col";
      const sc = (x, y) => ({ interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, title: { display: true, text: x } }, y: { min: 0, title: { display: true, text: y } } } });
      if (m === "stk") {
        const a = val("olA"), p = { a, b: 1, c1: val("olC1"), c2: val("olC2") }, r = E.stackelberg(p), K = r.cour, qmx = Math.max(a - Math.min(p.c1, p.c2), 1);
        $("olEq").innerHTML = "Demanda: <i>P</i> = <i>a</i> − <i>Q</i> &nbsp;·&nbsp; seguidor: <i>q</i><sub>2</sub> = (<i>a</i> − <i>c</i><sub>2</sub> − <i>q</i><sub>1</sub>)/2 &nbsp;·&nbsp; líder: max (<i>P</i>(<i>q</i><sub>1</sub> + <i>q</i><sub>2</sub>(<i>q</i><sub>1</sub>)) − <i>c</i><sub>1</sub>) <i>q</i><sub>1</sub>";
        $("olTiles").innerHTML = [tile("Producción del líder y del seguidor", nf(r.q1) + " / " + nf(r.q2), "Cournot: " + nf(K.q1) + " / " + nf(K.q2), true), tile("Precio", nf(r.P), "Cournot " + nf(K.P)), tile("Beneficio del líder", nf(r.pi1, 0), "Cournot " + nf(K.pi1, 0)), tile("Beneficio del seguidor", nf(r.pi2, 0), "Cournot " + nf(K.pi2, 0))].join("");
        const grid = [0, qmx];
        chart("olChart", { type: "scatter", data: { datasets: [ds("Función de reacción del seguidor", grid.map(q => ({ x: q, y: r.br2(q) })), 0, { showLine: true }), ds("Función de reacción del líder (si jugara Cournot)", grid.map(q => ({ x: r.br1(q), y: q })), 1, { showLine: true, borderDash: [5, 4] }), ds("Cournot", [{ x: K.q1, y: K.q2 }], 3, { pointRadius: 7 }), ds("Stackelberg", [{ x: r.q1, y: r.q2 }], 4, { pointRadius: 8, pointStyle: "rectRot" })] }, options: sc("Producción del líder", "Producción del seguidor") });
        const esq = r.nadie ? "Con estos costos ninguna empresa cubre su costo marginal y nadie produce. " : r.q1 === 0 ? "El costo del líder es demasiado alto para producir con ganancia: se queda afuera y el seguidor actúa como monopolio. " : r.excl ? "El líder produce lo suficiente para que al seguidor no le convenga entrar (exclusión estratégica). " : "";
        // v78 (auditoría técnica 07): la comparación con Cournot sale de las diferencias calculadas (con tolerancia), no de un texto fijo
        const tolS = 1e-6 * Math.max(1, a), dif = (x, y) => Math.abs(x - y) <= tolS ? 0 : Math.sign(x - y);
        const dq1 = dif(r.q1, K.q1), dq2 = dif(r.q2, K.q2), dP = dif(r.P, K.P), dQ = dif(r.Q, K.Q), dPi = dif(r.pi1, K.pi1);
        let comp;
        if (r.nadie) comp = "No hay producción con estos costos, ni con un líder ni en Cournot.";
        else if (r.q1 === 0 && dq1 === 0 && dq2 === 0 && dP === 0) comp = `Como el líder no entra, mover primero no le da ninguna ventaja: el seguidor produce ${nf(r.q2)} como monopolio, igual que en Cournot, y el precio es ${nf(r.P)} en los dos casos.`;
        else if (dq1 === 0 && dq2 === 0) comp = "Con estos costos, el resultado coincide con Cournot: mover primero no cambia las cantidades ni el precio.";
        else {
          const tq1 = dq1 > 0 ? "produce más que en Cournot (" + nf(r.q1) + " contra " + nf(K.q1) + ")" : dq1 < 0 ? "produce menos que en Cournot (" + nf(r.q1) + " contra " + nf(K.q1) + ")" : "produce lo mismo que en Cournot";
          const tq2 = dq2 < 0 ? "el seguidor produce menos" + (r.q2 === 0 ? " (nada)" : "") : dq2 > 0 ? "el seguidor produce más" : "el seguidor produce lo mismo";
          const tP = dP < 0 ? "el precio baja de " + nf(K.P) + " a " + nf(r.P) : dP > 0 ? "el precio sube de " + nf(K.P) + " a " + nf(r.P) : "el precio no cambia";
          comp = `Mover primero da ventaja: el líder sabe cómo va a reaccionar el seguidor y ${tq1}; ${tq2} y ${tP}. El beneficio del líder ${dPi > 0 ? "sube" : dPi < 0 ? "baja" : "no cambia"} frente a Cournot.` + (dQ > 0 ? " La cantidad total queda entre Cournot y competencia perfecta." : "");
        }
        $("olMsg").innerHTML = (esq ? `<p class="msg warn">${esq}</p>` : "") + `<p class="msg">${comp} El compromiso del líder tiene que ser creíble, por ejemplo con capacidad instalada que ya no puede deshacer (Stackelberg, 1934).</p>`;
        $("olNote").textContent = "Elegí costos distintos para ver cómo una empresa más eficiente aprovecha el liderazgo.";
      } else if (m === "ber") {
        const p = { A: val("olBA"), c: val("olBC"), d: val("olBD") }, r = E.bertrandDiff(p);
        if (r.err || !r.viable) { $("olEq").innerHTML = "Demanda: <i>q</i><sub>i</sub> = máx(0, <i>A</i> − <i>p</i><sub>i</sub> + <i>d p</i><sub>j</sub>) &nbsp;·&nbsp; hay ventas rentables si <i>A</i> &gt; (1 − <i>d</i>) <i>c</i>"; $("olTiles").innerHTML = [tile("Cantidad vendida", "0", "Beneficio 0", true), tile("Precio", "–", "No hay transacciones"), tile("Índice de Lerner", "–", "No se informa sin ventas")].join(""); if (A.CH.olChart) { A.CH.olChart.destroy(); delete A.CH.olChart; } $("olMsg").innerHTML = `<p class="msg warn">${r.err || r.msg}</p>`; $("olNote").textContent = "Bajá el costo marginal o subí la demanda autónoma para que haya mercado."; return; }
        const pmx = Math.max(r.pM * 1.3, p.c * 2, 10), brp = (xs, f) => xs.map(f).filter(z => z.x != null && z.y != null);
        $("olEq").innerHTML = "Demanda: <i>q</i><sub>i</sub> = <i>A</i> − <i>p</i><sub>i</sub> + <i>d p</i><sub>j</sub> &nbsp;·&nbsp; reacción: <i>p</i><sub>i</sub> = (<i>A</i> + <i>c</i> + <i>d p</i><sub>j</sub>)/2 &nbsp;·&nbsp; equilibrio: <i>p</i> = (<i>A</i> + <i>c</i>)/(2 − <i>d</i>)";
        $("olTiles").innerHTML = [tile("Precio de equilibrio de Nash", nf(r.pN), "Costo marginal " + nf(p.c), true), tile("Índice de Lerner", nf(r.lerner, 2), "Con productos idénticos sería 0"), tile("Beneficio por empresa", nf(r.piN, 0), "Coludiendo " + nf(r.piM, 0)), tile("Precio si coluden", nf(r.pM), "Cantidad " + nf(r.qM) + " contra " + nf(r.qN))].join("");
        chart("olChart", { type: "scatter", data: { datasets: [ds("Reacción de la empresa 1", brp(Array.from({ length: 21 }, (_, j) => pmx * j / 20), q => ({ x: r.br(q), y: q })), 0, { showLine: true, pointRadius: 0 }), ds("Reacción de la empresa 2", brp(Array.from({ length: 21 }, (_, j) => pmx * j / 20), q => ({ x: q, y: r.br(q) })), 1, { showLine: true, pointRadius: 0 }), ds("Equilibrio de Nash", [{ x: r.pN, y: r.pN }], 3, { pointRadius: 7 }), ds("Colusión", [{ x: r.pM, y: r.pM }], 4, { pointRadius: 7, pointStyle: "rectRot" }), ds("Bertrand con productos idénticos (precio = costo)", [{ x: p.c, y: p.c }], 5, { pointRadius: 6, pointStyle: "triangle" })] }, options: sc("Precio de la empresa 1", "Precio de la empresa 2") });
        $("olMsg").innerHTML = `<p class="msg">Con productos idénticos, competir en precios lleva el precio al costo marginal aunque haya solo dos empresas, que es la paradoja de Bertrand (1883). Diferenciar el producto la resuelve, porque cada empresa conserva clientes aunque cobre algo más. Cuanto más sustitutos son los productos (d más alto), más agresiva es la competencia y más bajo el margen. Los precios son complementos estratégicos, así que si una empresa sube el suyo a la otra le conviene subir.</p>`;
        $("olNote").textContent = "Con d = 0 cada empresa es un monopolio en su propio mercado.";
      } else {
        const n = val("olN"), r = val("olR"), del = 1 / (1 + r / 100), c = E.collusion({ a: 100, b: 1, c: 20, n }), ns = Array.from({ length: 11 }, (_, j) => j + 2);
        $("olEq").innerHTML = "La colusión se sostiene si (π<sup>m</sup>/<i>n</i>)/(1 − δ) ≥ π<sup>d</sup> + δ π<sup>c</sup>/(1 − δ), es decir δ ≥ δ* = (π<sup>d</sup> − π<sup>m</sup>/<i>n</i>)/(π<sup>d</sup> − π<sup>c</sup>)";
        $("olTiles").innerHTML = [tile("Factor de descuento mínimo (Cournot)", nf(c.dC, 3), "Con precios (Bertrand): " + nf(c.dB, 3), true), tile("Factor de descuento de las empresas", nf(del, 3), "Tasa de " + nf(r, 0) + "% por período"), tile("¿Se sostiene la colusión?", del >= c.dC ? "Sí" : "No", del >= c.dB ? "También compitiendo en precios" : "No compitiendo en precios"), tile("Ganancia de desviarse un período", sg((c.pid / c.pim - 1) * 100, 0) + "%", "Sobre el beneficio colusivo por empresa")].join("");
        chart("olChart", { type: "line", data: { labels: ns, datasets: [ds("Mínimo con competencia en cantidades", ns.map(k => E.collusion({ a: 100, b: 1, c: 20, n: k }).dC), 0), ds("Mínimo con competencia en precios", ns.map(k => 1 - 1 / k), 1), ds("Factor de descuento de las empresas", ns.map(() => del), 3, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Cantidad de empresas" } }, y: { min: 0, max: 1, title: { display: true, text: "Factor de descuento" } } } } });
        $("olMsg").innerHTML = `<p class="msg">En un juego repetido sin final conocido, las empresas pueden sostener el precio de monopolio amenazando con volver a competir para siempre si alguien se desvía (estrategia de gatillo; Friedman, 1971). Funciona si valoran lo suficiente el futuro. Con más empresas la porción de cada una es más chica y la tentación de desviarse crece, por eso la colusión es más difícil en mercados atomizados. Tasas de interés altas, como en Argentina, también la dificultan, salvo que la interacción sea muy frecuente.</p>`;
        $("olNote").textContent = "La tasa es por período de interacción: si las empresas fijan precios cada mes, es una tasa mensual.";
      }
    }
    document.querySelectorAll("#mod-olig input").forEach(i => i.addEventListener("input", olRun)); $("olM").addEventListener("change", olRun);

    /* ================= MODELOS: IS-LM ================= */
    const ILB = { c0: 10, T: 20, I0: 30, G: 20, P: 1 };
    const ilPar = () => ({ ...ILB, c: val("ilC"), b: val("ilB"), k: val("ilK"), h: val("ilH"), M: val("ilM"), zlb: $("ilZ0").checked });
    function ilRun() {
      outs([["ilZ", 1], ["ilC", 2], ["ilB", 1], ["ilK", 2], ["ilH", 1], ["ilM", 0]]);
      const p0 = ilPar(), p1 = { ...p0 }, s = $("ilS").value, z = val("ilZ");
      if (s === "G") p1.G += z; else if (s === "T") p1.T -= z; else if (s === "M") p1.M += z; else p1.I0 -= z;
      const a = E.islm(p0), b = E.islm(p1);
      if (a.err) { $("ilTiles").innerHTML = `<p class="msg warn">${a.err}</p>`; return; }
      const dY = b.Y - a.Y, simple = s === "G" ? z / (1 - p0.c) : s === "T" ? p0.c * z / (1 - p0.c) : s === "I" ? -z / (1 - p0.c) : 0;
      $("ilTiles").innerHTML = [tile("Producto", sg(dY, 2), "De " + nf(a.Y, 1) + " a " + nf(b.Y, 1), true), tile("Tasa de interés", sg(b.i - a.i, 2) + " pp", "De " + nf(a.i, 2) + "% a " + nf(b.i, 2) + "%"), tile("Inversión", sg(b.I - a.I, 2), "Consumo " + sg(b.C - a.C, 2)), s === "M" ? tile("Multiplicador monetario", nf(b.mulM, 2), b.trap ? "Trampa de liquidez: la emisión no mueve la tasa" : "Efecto de cada unidad de dinero real") : tile("Efecto con la tasa fija", sg(simple, 2), "Desplazamiento de la inversión: " + nf(simple ? (1 - dY / simple) * 100 : 0, 0) + "%")].join("");
      const Ys = [Math.min(a.Y, b.Y) * 0.6, Math.max(a.Y, b.Y) * 1.4], c0 = E.islmCurves(p0, Ys), c1 = E.islmCurves(p1, Ys);
      const lmPts = (p, YY) => { const kink = (p.M / p.P) / p.k; return p.zlb && kink > YY[0] && kink < YY[1] ? [{ x: YY[0], y: 0 }, { x: kink, y: 0 }, { x: YY[1], y: (p.k * YY[1] - p.M / p.P) / p.h }] : E.islmCurves(p, YY).LM; };
      chart("ilChart", { type: "scatter", data: { datasets: [ds("IS inicial", c0.IS, 0, { showLine: true, borderDash: [5, 4], borderWidth: 1.5 }), ds("LM inicial", lmPts(p0, Ys), 1, { showLine: true, borderDash: [5, 4], borderWidth: 1.5 }), ds("IS final", c1.IS, 0, { showLine: true }), ds("LM final", lmPts(p1, Ys), 1, { showLine: true }), ds("Equilibrio inicial", [{ x: a.Y, y: a.i }], 5, { pointRadius: 5 }), ds("Equilibrio final", [{ x: b.Y, y: b.i }], 4, { pointRadius: 7 })] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: Ys[0], max: Ys[1], title: { display: true, text: "Producto" } }, y: { min: p0.zlb ? -0.5 : undefined, suggestedMax: Math.max(a.i, b.i) * 2 + 2, title: { display: true, text: "Tasa de interés (%)" } } } } });
      const M = { G: "La suba del gasto expande la demanda; como hace falta más dinero para las transacciones, la tasa sube y desplaza parte de la inversión. El desplazamiento es mayor cuanto más sensible es la inversión a la tasa (b) y menos sensible es la demanda de dinero a la tasa (h).", T: "La baja de impuestos actúa como la suba del gasto, pero con menos fuerza: una parte del ingreso disponible se ahorra.", M: "La emisión baja la tasa y estimula la inversión. Es más potente cuanto más sensible es la inversión a la tasa y menos sensible es la demanda de dinero a la tasa.", I: "Una caída de la confianza reduce la inversión autónoma; la tasa baja y amortigua parte de la caída." };
      $("ilMsg").innerHTML = `<p class="msg">${M[s]} ${b.trap ? "Con la tasa en cero, la economía está en una trampa de liquidez. La LM es horizontal, la política monetaria pierde efecto y la fiscal recupera el multiplicador completo." : a.i < 1.5 ? "La tasa está cerca de cero: probá una expansión monetaria grande para ver la trampa de liquidez." : ""}</p>`;
    }
    document.querySelectorAll("#mod-islm input").forEach(i => i.addEventListener(i.type === "checkbox" ? "change" : "input", ilRun)); $("ilS").addEventListener("change", ilRun);

    /* ================= MODELOS: oferta y demanda agregadas ================= */
    const OAB = { c0: 10, c: 0.6, T: 20, I0: 30, b: 2, G: 20, M: 42, k: 0.5, h: 2, Yn: 100 };
    function oaRun() {
      outs([["oaZ", 0], ["oaTh", 0]]);
      const sh = { k: $("oaS").value, z: val("oaZ"), temp: $("oaT").checked }, p = { ...OAB, theta: val("oaTh"), exp: $("oaE").value };
      const r = E.oada(p, sh, 30);
      if (r.err) { $("oaTiles").innerHTML = `<p class="msg warn">${r.err}</p>`; return; }
      const P = r.path, f = P[P.length - 1], m1 = P[1];
      $("oaTiles").innerHTML = [tile("Producto al impacto", sg((m1.Y / P[0].Y - 1) * 100, 1) + "%", "Potencial " + nf(m1.Yn, 1), true), tile("Precios al impacto", sg((m1.P / P[0].P - 1) * 100, 1) + "%", ""), tile("Producto a largo plazo", sg((f.Y / P[0].Y - 1) * 100, 1) + "%", "Período 30"), tile("Precios a largo plazo", sg((f.P / P[0].P - 1) * 100, 1) + "%", "")].join("");
      const qInit = { ...OAB }, qFin = { ...OAB };
      if (sh.k === "G") qFin.G += sh.z; if (sh.k === "M") qFin.M *= 1 + sh.z / 100; if (sh.k === "I") qFin.I0 -= sh.z;
      const Ps = Array.from({ length: 40 }, (_, j) => P[0].P * (0.55 + j * 0.03));
      const da = (q) => Ps.map(x => ({ x: E.daY(q, x), y: x }));
      // la OA es exponencial: se traza con 41 puntos (con dos extremos la recta desplazaba su cruce con la DA)
      const oa = (Pe, mk, Yn) => Array.from({ length: 41 }, (_, j) => Yn * (0.8 + j * 0.01)).map(Y => ({ x: Y, y: Pe * mk * Math.exp((Y - Yn) / p.theta) }));
      const mk1 = sh.k === "mu" ? 1 + sh.z / 100 : 1;
      chart("oaDia", { type: "scatter", data: { datasets: [ds("DA inicial", da(qInit), 0, { showLine: true, borderDash: [5, 4], borderWidth: 1.5 }), ds("DA con el shock", da(qFin), 0, { showLine: true }), ds("OA de corto plazo inicial", oa(P[0].P, 1, OAB.Yn), 1, { showLine: true, borderDash: [5, 4], borderWidth: 1.5 }), ds("OA de corto plazo al impacto", oa(m1.Pe, mk1, m1.Yn), 1, { showLine: true }), ds("OA de largo plazo", [{ x: f.Yn, y: Ps[0] }, { x: f.Yn, y: Ps[Ps.length - 1] }], 2, { showLine: true }), ds("Trayectoria", P.slice(0, 16).map(z => ({ x: z.Y, y: z.P })), 4, { showLine: true, pointRadius: 3, borderWidth: 1 })] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: OAB.Yn * 0.8, max: OAB.Yn * 1.2, title: { display: true, text: "Producto" } }, y: { title: { display: true, text: "Nivel de precios" } } } } });
      chart("oaPath", { type: "line", data: { labels: P.map(z => z.t), datasets: [ds("Producto (desvío % del potencial inicial)", P.map(z => (z.Y / OAB.Yn - 1) * 100), 0, { yAxisID: "y", tension: 0 }), ds("Precios (% sobre el inicial)", P.map(z => (z.P / P[0].P - 1) * 100), 1, { yAxisID: "y1", tension: 0 })] }, options: { scales: { x: { title: { display: true, text: "Período" } }, y: { position: "left", title: { display: true, text: "Producto, %" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "Precios, %" } } } } });
      // v42 (auditoría M11): el comentario sale del signo del shock y de la trayectoria calculada, no de un texto fijo
      const v = (a, b) => (a / b - 1) * 100, dY1 = v(m1.Y, P[0].Y), dP1 = v(m1.P, P[0].P), dYf = v(f.Y, P[0].Y), dPf = v(f.P, P[0].P), tol = 0.05;
      const mov = (x, sube, baja) => Math.abs(x) < tol ? "no cambia" : (x > 0 ? sube : baja) + " " + nf(Math.abs(x), 1) + "%";
      const lp = (x, que) => Math.abs(x) < tol ? que + " vuelve al nivel inicial" : que + " queda " + nf(Math.abs(x), 1) + "% " + (x > 0 ? "por encima" : "por debajo") + " del inicial";
      const sube = sh.k === "I" ? sh.z < 0 : sh.z > 0, nada = Math.abs(sh.z) < 1e-12;
      const MEC = { M: (sube ? "La expansión" : "La contracción") + " monetaria mueve la demanda agregada.", G: (sube ? "La suba" : "La baja") + " del gasto público mueve la demanda agregada.",
        I: (sube ? "La caída" : "La suba") + " de la inversión autónoma mueve la demanda agregada.", mu: (sube ? "La suba" : "La baja") + " del margen o de la energía desplaza la oferta de corto plazo.",
        Yn: (sube ? "La suba" : "La baja") + " del producto potencial desplaza la oferta de largo plazo." };
      let extra = "";
      if (sh.temp) extra = "El shock dura un período: desde el segundo, la economía vuelve a sus parámetros iniciales" + (p.exp === "rac" ? "." : ", pero con expectativas adaptativas los precios esperados se corrigen de a poco y la vuelta puede demorar.");
      else if (sh.k === "mu") extra = "Con un margen permanente, el producto que sostiene la oferta en equilibrio es el potencial menos θ × ln(1 + margen): " + nf(OAB.Yn - p.theta * Math.log(1 + sh.z / 100), 2) + " frente a " + nf(OAB.Yn, 0) + ", así que no vuelve al nivel inicial.";
      else if (sh.k === "Yn") extra = "El producto converge al nuevo potencial.";
      else extra = "A largo plazo el producto vuelve al potencial y el shock queda en los precios" + (sh.k === "M" ? ": el dinero es neutral en el largo plazo." : ".");
      $("oaMsg").innerHTML = `<p class="msg">${nada ? "Sin shock: la economía se queda en el punto de partida." : `${MEC[sh.k]} Al impacto el producto ${mov(dY1, "sube", "cae")} y los precios ${mov(dP1, "suben", "bajan")}. En el período 30 ${lp(dYf, "el producto")} y ${lp(dPf, "el nivel de precios")}. ${extra}`}</p>`;
    }
    document.querySelectorAll("#mod-oada input").forEach(i => i.addEventListener(i.type === "checkbox" ? "change" : "input", oaRun)); ["oaS", "oaE"].forEach(i => $(i).addEventListener("change", oaRun));

    /* ================= MODELOS: Dornbusch ================= */
    function doRun() {
      outs([["doZ", 1], ["doL", 1], ["doD", 2], ["doSi", 1], ["doP", 2]]);
      const sh = { k: $("doS").value, z: val("doZ") }, r = E.dornbusch({ lam: val("doL"), del: val("doD"), sig: val("doSi"), pi: val("doP"), phi: 1, y: 0, gam: 0, is0: 0.04 }, sh, 20, 0.25);
      const P = r.path, e0 = r.L0.eb, p0 = r.L0.pb, L = P.map(z => nf(z.t, 2));
      const unit = sh.k === "is" ? " pp" : "%";
      $("doTiles").innerHTML = [tile("Salto del tipo de cambio al impacto", sg(r.jump * 100, 1) + "%", "Movimiento de largo plazo " + sg(r.lrMove * 100, 1) + "%", true), tile("Sobrerreacción", sg(r.over * 100, 1) + " pp", Math.abs(r.over) > 1e-9 ? "El tipo de cambio pasa de largo y después vuelve" : "Sin sobrerreacción"), tile("Velocidad de convergencia (θ)", nf(r.th, 3), "Vida media del desvío " + nf(r.half, 1) + " períodos"), tile("Tasa de interés al impacto", sg((P.find(z => z.t === 0).i - 0.04) * 100, 2) + " pp", "Respecto de la internacional inicial")].join("");
      chart("doC1", { type: "line", data: { labels: L, datasets: [ds("Tipo de cambio", P.map(z => (z.e - e0) * 100), 0, { tension: 0 }), ds("Precios", P.map(z => (z.p - p0) * 100), 1, { tension: 0 }), ds("Tipo de cambio de largo plazo", P.map(() => r.lrMove * 100), 0, { borderDash: [5, 4], borderWidth: 1 })] }, options: { scales: { x: { title: { display: true, text: "Tiempo desde el shock" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "% respecto del inicio" } } } } });
      chart("doC2", { type: "line", data: { labels: L, datasets: [ds("Tasa de interés local (%)", P.map(z => z.i * 100), 2, { yAxisID: "y", tension: 0 }), ds("Tipo de cambio real (% respecto del inicio)", P.map(z => (z.q - (e0 - p0)) * 100), 3, { yAxisID: "y1", tension: 0 })] }, options: { scales: { x: { title: { display: true, text: "Tiempo desde el shock" }, ticks: { maxTicksLimit: 9 } }, y: { position: "left", title: { display: true, text: "Tasa, %" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "Tipo de cambio real, %" } } } } });
      const M = { m: "Con los precios fijos en el corto plazo, la emisión baja la tasa local. Para que los inversores acepten esa tasa más baja tienen que esperar una apreciación futura, y eso solo es posible si hoy el tipo de cambio se deprecia más que en el largo plazo. Después los precios suben, la tasa se recupera y el peso se aprecia hasta el nuevo equilibrio. La sobrerreacción es mayor cuando la demanda de dinero es poco sensible a la tasa (λ bajo) y los precios se ajustan lento.", is: "La suba de la tasa internacional deprecia la moneda y, a largo plazo, sube el nivel de precios porque baja la demanda de dinero. También aparece sobrerreacción.", u: "Un aumento permanente de la demanda de bienes locales aprecia el tipo de cambio real de largo plazo. Como no cambia el dinero ni la tasa, el tipo de cambio salta directo al nuevo valor y no hay sobrerreacción." };
      $("doMsg").innerHTML = `<p class="msg">${M[sh.k]} El modelo ayuda a entender por qué el tipo de cambio es mucho más volátil que los precios sin necesidad de suponer irracionalidad.</p>`;
    }
    document.querySelectorAll("#mod-dorn input").forEach(i => i.addEventListener("input", doRun)); $("doS").addEventListener("change", doRun);

    /* ================= MODELOS: crisis de balanza de pagos ================= */
    function krRun() {
      outs([["krR", 0], ["krMu", 1], ["krA", 2], ["krMin", 0]]);
      const R0 = val("krR") / 100, mu = val("krMu") / 100, al = val("krA"), Rmin = Math.min(val("krMin") / 100, R0), r = E.krugman({ S: 1, beta: 1, alpha: al, mu, R0, Rmin });
      const P = r.path, L = P.map(z => nf(z.t, 1));
      $("krTiles").innerHTML = [tile("El ataque especulativo ocurre en el período", nf(r.T, 1), r.T === 0 ? "Las reservas no alcanzan: el ataque es inmediato" : "Sin ataque, las reservas durarían " + nf(r.Tex, 1), true), tile("Reservas que se pierden en el ataque", nf(r.attack * 100, 1) + "% de la base", r.inmediato ? "Todas las utilizables: las reservas que exceden el mínimo (" + nf(r.usables * 100, 1) + "% de la base)" : "= α μ / β. Utilizables al inicio: " + nf(r.usables * 100, 1) + "% (reservas menos el mínimo)"), tile("Depreciación por período después del ataque", nf(r.deprec, 1) + "%", "El tipo de cambio sigue al crédito interno"), tile("Adelanto del ataque", nf(r.adelanto, 1) + " períodos", "Respecto del agotamiento gradual")].join("");
      chart("krC1", { type: "line", data: { labels: L, datasets: [ds("Reservas (% de la base inicial)", P.map(z => z.R * 100), 0, { tension: 0 }), ds("Reservas mínimas", P.map(() => Rmin * 100), 1, { borderDash: [5, 4], borderWidth: 1 })] }, options: { scales: { x: { title: { display: true, text: "Período" }, ticks: { maxTicksLimit: 9 } }, y: { min: 0, title: { display: true, text: "% de la base inicial" } } } } });
      chart("krC2", { type: "line", data: { labels: L, datasets: [ds("Tipo de cambio efectivo", P.map(z => z.S), 0, { tension: 0, borderWidth: 3 }), ds("Tipo de cambio sombra", P.map(z => z.Ssh), 1, { borderDash: [5, 4], tension: 0 })] }, options: { scales: { x: { title: { display: true, text: "Período" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "Tipo de cambio (fijo = 1)" } } } } });
      $("krMsg").innerHTML = `<p class="msg">Si el déficit se financia con emisión, el tipo de cambio fijo tiene fecha de vencimiento, porque las reservas caen período a período. Los inversores atacan antes de que se agoten, cuando el tipo de cambio que regiría después del abandono (el "sombra") alcanza al fijo, porque desde ese momento comprar dólares al banco central ya no implica pérdida. En ese ataque se pierden de golpe todas las reservas que quedaban. Cuanto más rápido crece el crédito interno y más sensible es la demanda de dinero a la depreciación esperada, antes llega el ataque. Es la lógica de las salidas de la convertibilidad en 2001 y del ajuste de 1981.</p>`;
    }
    document.querySelectorAll("#mod-kru input").forEach(i => i.addEventListener("input", krRun));

    /* ================= MODELOS: señoreaje (Cagan) ================= */
    const baseObs = (() => { const b = window.ECO_DATA.base; if (!b || !S.pib) return null; const t = E.mi(b.start) + b.v.length - 1, k = idx.indexOf(t); let j = k; while (j >= 0 && S.pib.v[j] == null) j--; if (j < 0) return null; const ia = S.infa.v[k]; return { t, pct: b.v[b.v.length - 1] * 1e6 / (S.pib.v[j] * 1e12) * 100, inf: ia }; })();
    if (baseObs) $("cgObs").textContent = `Referencia: en ${E.lab(baseObs.t)} la base monetaria equivalía a ${nf(baseObs.pct, 1)}% del PIB, con una inflación interanual de ${nf(baseObs.inf, 1)}%.`;
    function cgRun() {
      outs([["cgK", 1], ["cgA", 2], ["cgG", 1], ["cgD", 2]]);
      const p = { kap: val("cgK") / 100, alpha: val("cgA"), g: val("cgG") / 100, d: val("cgD") / 100 }, r = E.cagan(p);
      const xs = r.curve.map(z => z.inf);
      $("cgTiles").innerHTML = [tile("Inflación que maximiza el señoreaje", nf(r.infMax, 0) + "% anual", "Es π = 1/α − g en tasa continua, expresada como tasa anual", true), tile("Señoreaje máximo", nf(r.sMax * 100, 2) + "% del PIB", ""), tile("Equilibrio de inflación baja", r.infLo != null ? nf(r.infLo, 1) + "%" : "–", r.feasible ? "Estado estacionario; su estabilidad depende de cómo se forman las expectativas" : "No existe"), tile("Equilibrio de inflación alta", r.infHi != null ? nf(r.infHi, 0) + "%" : "–", r.feasible ? "Del lado “equivocado” de la curva" : "El déficit supera al máximo")].join("");
      const pts = [ds("Señoreaje de estado estacionario", r.curve.map(z => ({ x: z.inf, y: z.s * 100 })), 0, { showLine: true, pointRadius: 0 }), ds("Impuesto inflacionario (sin crecimiento)", r.curve.map(z => ({ x: z.inf, y: r.it(z.pi) * 100 })), 2, { showLine: true, pointRadius: 0, borderDash: [3, 3], borderWidth: 1.5 }), ds("Déficit a financiar", [{ x: Math.min(...xs), y: p.d * 100 }, { x: Math.max(...xs), y: p.d * 100 }], 1, { showLine: true, borderDash: [5, 4], pointRadius: 0 }), ds("Máximo", [{ x: r.infMax, y: r.sMax * 100 }], 3, { pointRadius: 6 })];
      if (r.infLo != null) pts.push(ds("Equilibrios", [{ x: r.infLo, y: p.d * 100 }, { x: r.infHi, y: p.d * 100 }], 4, { pointRadius: 7, pointStyle: "rectRot" }));
      chart("cgChart", { type: "scatter", data: { datasets: pts }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: Math.max(0, Math.min(...xs)), title: { display: true, text: "Inflación anual (%)" } }, y: { min: 0, title: { display: true, text: "% del PIB" } } } } });
      $("cgMsg").innerHTML = `<p class="msg">${r.feasible ? "Para financiar el mismo déficit hay dos inflaciones posibles. En la alta, la gente tiene tan poco dinero que hace falta mucha inflación para recaudar lo mismo; una economía que llega ahí puede bajar la inflación sin cambiar el déficit si coordina expectativas, que es la lógica de los planes de estabilización." : "El déficit supera lo máximo que se puede recaudar con inflación: no hay inflación estable que lo financie y, con expectativas que se ajustan, la inflación se acelera sin límite. Es la mecánica de las hiperinflaciones de 1989 y 1990."} La semielasticidad α determina dónde está el máximo. Cuanto más rápido se huye del peso, menor es la inflación a partir de la cual subirla recauda menos. El señoreaje incluye la parte que se obtiene sin inflación gracias al crecimiento de la demanda de dinero.</p>`;
    }
    document.querySelectorAll("#mod-cag input").forEach(i => i.addEventListener("input", cgRun));

    /* ================= MODELOS: economía dependiente y stop-and-go ================= */
    function depRun() {
      outs([["swA", 0], ["swE", 2], ["swM", 2], ["swX", 0], ["spG", 2], ["spM", 2], ["spD", 0], ["spI", 2], ["spW", 2], ["spEx", 2]]);
      const sp = { m: val("swM"), x0: -10, x1: val("swX"), Yp: 100, NXs: 0 }, w = E.swan(sp), q = { A: val("swA"), e: val("swE") }, Aa = [70, 130];
      const y = w.Y(q) - sp.Yp, nx = w.NX(q), dA = w.A - q.A, de = w.e - q.e;
      $("swTiles").innerHTML = [tile("Situación", w.zone(q).replace(/^./, c => c.toUpperCase()), "", true), tile("Brecha de producto", sg(y, 1), "Respecto del pleno empleo (100)"), tile("Exportaciones netas", sg(nx, 1), "Objetivo 0"), tile("Política que lleva al doble equilibrio", [Math.abs(dA) < 0.5 ? "" : (dA > 0 ? "Subir" : "Bajar") + " el gasto " + nf(Math.abs(dA), 0), Math.abs(de / q.e) < 0.005 ? "" : (de > 0 ? "depreciar " : "apreciar ") + nf(Math.abs(de / q.e) * 100, 0) + "%"].filter(Boolean).join(" y ").replace(/^./, c => c.toUpperCase()) || "Ninguna: ya está en el doble equilibrio", "Dos objetivos, dos instrumentos")].join("");
      chart("swChart", { type: "scatter", data: { datasets: [ds("Equilibrio interno (pleno empleo)", Aa.map(x => ({ x, y: w.IB(x) })), 0, { showLine: true }), ds("Equilibrio externo", Aa.map(x => ({ x, y: w.EB(x) })), 1, { showLine: true }), ds("Situación actual", [{ x: q.A, y: q.e }], 4, { pointRadius: 8 }), ds("Doble equilibrio", [{ x: w.A, y: w.e }], 3, { pointRadius: 6 })] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: Aa[0], max: Aa[1], title: { display: true, text: "Gasto interno (absorción)" } }, y: { min: 0, max: 4, title: { display: true, text: "Tipo de cambio real" } } } } });
      $("swMsg").innerHTML = `<p class="msg">A la derecha de la línea de equilibrio interno hay presión inflacionaria y a la izquierda desempleo; por encima de la línea externa hay superávit y por debajo déficit. Con un solo instrumento se puede alcanzar un objetivo a costa del otro. Devaluar sin bajar el gasto cierra el déficit pero recalienta la economía, y bajar el gasto sin devaluar cierra el déficit con desempleo. El punto de partida lo elegís vos: no es una estimación de la brecha de producto ni del desequilibrio externo de la Argentina.</p>`;
      const cp = 0.3, dif = val("spW"), l = 0.5, mm = val("spM"), g = { A0: 100 * (1 - cp - dif * l), R0: 10, cw: cp + dif, cp, l, th: 0.4, X: mm * 100, m: mm, ex: val("spEx"), em: 0.3, Rmin: 2, Rgo: 6, dev: val("spD"), cut: 3, g: val("spG"), idx: val("spI"), rec: 0.25 };
      const r = E.stopGo(g, 48), P = r.path, L = P.map(z => z.t);
      const gr = P.length > 1 ? (Math.pow(P[P.length - 1].Y / P[0].Y, 4 / (P.length - 1)) - 1) * 100 : 0;
      const falls = P.map((z, j) => j && P[j - 1].dev ? (z.Y / P[j - 1].Y - 1) * 100 : null).filter(v => v != null);
      $("spTiles").innerHTML = [tile("Devaluaciones en 12 años", nf(r.devs, 0), "Cada vez que las reservas tocan el mínimo", true), tile("Crecimiento anual promedio", sg(gr, 1) + "%", ""), tile("Caída del producto tras cada devaluación", falls.length ? sg(falls.reduce((a, b) => a + b, 0) / falls.length, 1) + "%" : "–", "Promedio, trimestre siguiente"), tile("Salario real al final", sg((P[P.length - 1].w - 1) * 100, 1) + "%", "Respecto del inicio")].join("");
      chart("spC1", { type: "line", data: { labels: L, datasets: [ds("Producto", P.map(z => z.Y), 0, { yAxisID: "y", tension: 0 }), ds("Reservas", P.map(z => z.R), 1, { yAxisID: "y1", tension: 0 }), ds("Devaluación", P.map(z => z.dev ? z.Y : null), 4, { yAxisID: "y", showLine: false, pointRadius: 6, pointStyle: "triangle" })] }, options: { scales: { x: { title: { display: true, text: "Trimestre" } }, y: { position: "left", title: { display: true, text: "Producto (inicio = 100)" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "Reservas" } } } } });
      chart("spC2", { type: "line", data: { labels: L, datasets: [ds("Salario real", P.map(z => z.w * 100), 2, { tension: 0 }), ds("Tipo de cambio real", P.map(z => z.q * 100), 3, { tension: 0 })] }, options: { scales: { x: { title: { display: true, text: "Trimestre" } }, y: { title: { display: true, text: "inicio = 100" } } } } });
      const racTxt = r.racionados ? `<p class="msg warn">En ${r.racionados === 1 ? "1 trimestre" : r.racionados + " trimestres"} (desde el ${r.primerRac}) las divisas no alcanzaron para pagar las importaciones: se racionaron a lo disponible y las reservas quedaron en cero. Seguir importando exigiría un financiamiento externo que el modelo no incluye.${r.racionados > 4 ? " Con estos parámetros ni la devaluación ni el ajuste del gasto recuperan las reservas: probá con más respuesta de las exportaciones, menos indexación o una devaluación mayor." : ""}</p>` : "";
      $("spMsg").innerHTML = racTxt + (r.racionados > 4 ? "" : `<p class="msg">En la fase expansiva la industria crece y demanda insumos importados, pero las exportaciones agropecuarias responden poco al tipo de cambio. Cuando se acaban las divisas, la devaluación encarece los bienes transables, baja el salario real y, como los asalariados gastan una proporción mayor de su ingreso, cae la demanda. La devaluación resulta contractiva. La recesión reduce las importaciones, se recuperan las reservas y el ciclo vuelve a empezar. Es la restricción externa que describieron Braun y Joy (1968) y Diamand (1972) para la Argentina de posguerra. Si las exportaciones fueran más elásticas o la indexación salarial más baja, el ciclo se suavizaría.</p>`);
    }
    document.querySelectorAll("#mod-dep input").forEach(i => i.addEventListener("input", depRun));

    Object.assign(A.MODR, { olig: olRun, islm: ilRun, oada: oaRun, dorn: doRun, kru: krRun, cag: cgRun, dep: depRun });
  };

  /* ======================================================================================================================
     comercio · v14: grupos del módulo de modelos, comercio internacional y condición de Marshall-Lerner.
     Antes app6.js (archivo entero, en su bloque).
     ====================================================================================================================== */
  ETAPAS.comercio = function () {
    const A = window.APP, { E, $, nf, sg, chart, ds, tile, val } = A;
    const outs = ids => ids.forEach(([i, d]) => { const o = $(i + "o"); if (o) o.textContent = nf(val(i), d); });
    const on = (sel, f) => document.querySelectorAll(sel).forEach(i => i.addEventListener(i.tagName === "SELECT" || i.type === "checkbox" ? "change" : "input", f));
    const pct = (a, b) => sg((a / b - 1) * 100, 1) + "%";
    // Cuando los parámetros quedan fuera del dominio del modelo no se ajustan en silencio: se informa el motivo y se borran los gráficos.
    const rechazo = (tiles, msg, charts, txt) => { $(tiles).innerHTML = ""; charts.forEach(id => { if (A.CH[id]) { A.CH[id].destroy(); delete A.CH[id]; } }); $(msg).innerHTML = `<p class="msg warn">${txt}</p>`; };

    /* ---------- grupos de modelos ---------- */
    const grpBtns = [...$("modGrp").querySelectorAll("button")], subBtns = [...$("modSub").querySelectorAll("button")];
    const showGroup = g => { grpBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.g === g)); subBtns.forEach(b => b.hidden = b.dataset.g !== g); };
    $("modGrp").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; showGroup(b.dataset.g); const cur = subBtns.find(x => x.getAttribute("aria-pressed") === "true"); if (!cur || cur.dataset.g !== b.dataset.g) subBtns.find(x => x.dataset.g === b.dataset.g).click(); });
    $("modSub").addEventListener("click", e => { const b = e.target.closest("button"); if (b) showGroup(b.dataset.g); });

    /* ================= Ricardiano ================= */
    function ricRun() {
      outs([["ricA", 2], ["ricM", 2], ["ricAx", 2], ["ricMx", 2], ["ricL", 0], ["ricLx", 0], ["ricB", 2]]);
      const q = { aA: val("ricA"), aM: val("ricM"), aAx: val("ricAx"), aMx: val("ricMx"), L: val("ricL"), Lx: val("ricLx"), beta: val("ricB") }, r = E.ricardo(q), H = r.c[0], F = r.c[1];
      const exp = r.caso === "igual" ? "Ninguno" : r.ca === 0 ? "Alimentos" : "Manufacturas";
      $("ricTiles").innerHTML = [tile("El país local exporta", exp, "Ventaja comparativa: costo de oportunidad de los alimentos " + nf(r.r[0], 2) + " contra " + nf(r.r[1], 2), true), tile("Precio relativo de los alimentos", nf(r.p, 2), "Autarquía: local " + nf(r.r[0], 2) + ", resto " + nf(r.r[1], 2)), tile("Ganancia del país local", sg(H.gain, 1) + "%", "Resto del mundo " + sg(F.gain, 1) + "%"), tile("Salario local sobre el del resto", nf(r.relW, 2), r.caso === "especialización completa" ? "Ambos países se especializan por completo" : r.caso === "igual" ? "Sin ventajas comparativas no hay comercio" : "Un país produce los dos bienes y no gana con el comercio")].join("");
      const xmax = Math.max(r.x * 2.5, 2), lo = r.lo, hi = r.hi, ymax = Math.max(hi * 1.6, r.p * 1.6);
      const RS = [{ x: 0, y: lo }, { x: r.x, y: lo }, { x: r.x, y: hi }, { x: xmax, y: hi }], RD = Array.from({ length: 60 }, (_, j) => { const x = xmax * (j + 1) / 60; return { x, y: q.beta / ((1 - q.beta) * x) }; }).filter(z => z.y <= ymax);
      chart("ricC1", { type: "scatter", data: { datasets: [ds("Oferta relativa", RS, 0, { showLine: true, tension: 0 }), ds("Demanda relativa", RD, 1, { showLine: true, pointRadius: 0 }), ds("Equilibrio", [{ x: (H.QA + F.QA) / (H.QM + F.QM), y: r.p }], 4, { pointRadius: 7 })] }, options: { scales: { x: { min: 0, max: xmax, title: { display: true, text: "Alimentos / manufacturas en el mundo" } }, y: { min: 0, max: ymax, title: { display: true, text: "Precio relativo de los alimentos" } } } } });
      const IA = q.L / q.aA, IM = q.L / q.aM, ctMax = H.I / r.p, cmMax = H.I;
      chart("ricC2", { type: "scatter", data: { datasets: [ds("Frontera de producción", [{ x: 0, y: IM }, { x: IA, y: 0 }], 0, { showLine: true, tension: 0 }), ds("Posibilidades de consumo con comercio", [{ x: 0, y: cmMax }, { x: ctMax, y: 0 }], 1, { showLine: true, borderDash: [5, 4], tension: 0 }), ds("Producción", [{ x: H.QA, y: H.QM }], 3, { pointRadius: 6 }), ds("Consumo con comercio", [{ x: H.CA, y: H.CM }], 4, { pointRadius: 7, pointStyle: "rectRot" }), ds("Consumo en autarquía", [{ x: q.beta * IA, y: (1 - q.beta) * IM }], 5, { pointRadius: 6, pointStyle: "triangle" })] }, options: { scales: { x: { min: 0, title: { display: true, text: "Alimentos" } }, y: { min: 0, title: { display: true, text: "Manufacturas" } } } } });
      $("ricMsg").innerHTML = `<p class="msg">Lo que decide el patrón de comercio es la ventaja comparativa. Un país menos productivo en todo igual gana exportando el bien en el que su desventaja es menor. Con comercio el precio relativo queda entre los de autarquía y los dos países pueden consumir más de lo que podrían producir solos. Si un país es muy grande respecto del otro, el precio mundial queda en su precio de autarquía y toda la ganancia va al país chico. El país con salario más bajo compite porque su productividad también es más baja, y la diferencia salarial refleja esa brecha de productividad.</p>`;
    }
    on("#mod-ric input", ricRun);

    /* ================= Heckscher-Ohlin ================= */
    function hoRun() {
      outs([["hoT", 2], ["hoTx", 2], ["hoLr", 2], ["hoAA", 2], ["hoAM", 2], ["hoB", 2]]);
      const aA = val("hoAA"), aM = val("hoAM");
      const L = 100, Lx = 100 * val("hoLr"), q = { aA, aM, beta: val("hoB"), T: val("hoT") * L, L, Tx: val("hoTx") * Lx, Lx }, r = E.ho(q);
      if (r.err) return rechazo("hoTiles", "hoMsg", ["hoC1", "hoC2"], r.err + " Ahora: alimentos " + nf(aA, 2) + ", manufacturas " + nf(aM, 2) + ".");
      const H = r.c[0], F = r.c[1];
      const ex = H.XA > 1e-9 ? "Alimentos" : H.XA < -1e-9 ? "Manufacturas" : "Nada";
      $("hoTiles").innerHTML = [tile("El país local exporta", ex, "Es " + (q.T / L > q.Tx / Lx ? "abundante" : "escaso") + " en tierra respecto del resto del mundo", true), tile("Precio relativo de los alimentos", nf(r.pt, 3), "Autarquía: local " + nf(r.pa[0], 3) + ", resto " + nf(r.pa[1], 3)), tile("Salario real local", sg(H.dW, 1) + "%", "Renta real de la tierra " + sg(H.dR, 1) + "%"), tile("Igualación de precios de factores", r.fpe ? "Sí" : "No", r.fpe ? "Los dos países pagan el mismo salario y la misma renta" : "Al menos un país se especializa por completo")].join("");
      const ps = Array.from({ length: 50 }, (_, j) => Math.exp(Math.log(Math.min(...r.pa, r.pt) * 0.6) + j / 49 * Math.log(Math.max(...r.pa, r.pt) / Math.min(...r.pa, r.pt) * 2.8)));
      const cu = p => { const Kc = Math.pow(1 / aA, aA) * Math.pow(1 / (1 - aA), 1 - aA) / (Math.pow(1 / aM, aM) * Math.pow(1 / (1 - aM), 1 - aM)); return Math.pow(p / Kc, 1 / (aM - aA)); };
      chart("hoC1", { type: "scatter", data: { datasets: [ds("Salario relativo a la renta de la tierra (w/r)", ps.map(p => ({ x: p, y: cu(p) })), 0, { showLine: true, pointRadius: 0 }), ds("Autarquía local", [{ x: r.pa[0], y: H.aut.om }], 3, { pointRadius: 6 }), ds("Autarquía del resto", [{ x: r.pa[1], y: F.aut.om }], 5, { pointRadius: 6, pointStyle: "triangle" }), ds("Libre comercio", [{ x: r.pt, y: H.tr.om }], 4, { pointRadius: 7, pointStyle: "rectRot" })] }, options: { scales: { x: { type: "logarithmic", title: { display: true, text: "Precio relativo de los alimentos" } }, y: { type: "logarithmic", title: { display: true, text: "w / r" } } } } });
      chart("hoC2", { type: "bar", data: { labels: ["Salario, país local", "Renta de la tierra, país local", "Salario, resto del mundo", "Renta de la tierra, resto"], datasets: [ds("En alimentos", [H.dWA, H.dRA, F.dWA, F.dRA], 0), ds("En manufacturas", [H.dWM, H.dRM, F.dWM, F.dRM], 1)] }, options: { scales: { y: { title: { display: true, text: "% respecto de la autarquía" } } } } });
      $("hoMsg").innerHTML = `<p class="msg">Cada país exporta el bien que usa en forma intensiva el factor que tiene en abundancia. Con comercio sube el precio relativo del bien exportado y, por el teorema de Stolper-Samuelson, el factor abundante gana en términos de los dos bienes mientras el escaso pierde en términos de los dos. Por eso la apertura tiene ganadores y perdedores dentro de cada país aunque el país en conjunto gane (local ${sg(H.gain, 1)}%, resto ${sg(F.gain, 1)}%). Para la Argentina, abundante en tierra, el modelo predice exportaciones agropecuarias y presión a la baja sobre el salario real, que es el conflicto distributivo detrás de muchos debates sobre retenciones y apertura.${r.fpe ? "" : " Con dotaciones muy distintas un país se especializa por completo y los precios de los factores dejan de igualarse."}</p>`;
    }
    on("#mod-ho input", hoRun);

    /* ================= Factores específicos ================= */
    function feRun() {
      outs([["feA", 0], ["feM", 0], ["feX", 0], ["feK", 0], ["feT", 0], ["feB", 2]]);
      const b = val("feB"), base = { K: val("feK"), T: val("feT"), L: 100, PM: 1, PA: 1, th: 0.5 };
      const PA1 = (1 + val("feA") / 100) * (1 - val("feX") / 100), PM1 = 1 + val("feM") / 100, z0 = E.fe(base), z1 = E.fe({ ...base, PA: PA1, PM: PM1 });
      if (z0.err || z1.err) return rechazo("feTiles", "feMsg", ["feC1", "feC2"], z0.err || z1.err);
      const P0 = 1, P1 = Math.pow(PA1, b) * Math.pow(PM1, 1 - b), rl = (a1, a0) => ((a1 / P1) / (a0 / P0) - 1) * 100;
      $("feTiles").innerHTML = [tile("Salario nominal", pct(z1.w, z0.w), "Precio interno de los alimentos " + pct(PA1, 1) + ", de las manufacturas " + pct(PM1, 1), true), tile("Salario real", sg(rl(z1.w, z0.w), 1) + "%", "En alimentos " + pct(z1.w / PA1, z0.w) + ", en manufacturas " + pct(z1.w / PM1, z0.w)), tile("Renta real de la tierra", sg(rl(z1.rT, z0.rT), 1) + "%", "Renta real del capital industrial " + sg(rl(z1.rK, z0.rK), 1) + "%"), tile("Empleo en la industria", sg(z1.LM - z0.LM, 1) + " trabajadores", "De " + nf(z0.LM, 1) + " a " + nf(z1.LM, 1) + " sobre 100")].join("");
      const Ls = Array.from({ length: 41 }, (_, j) => 2.5 * j).filter(x => x > 0 && x < 100);
      chart("feC1", { type: "scatter", data: { datasets: [ds("Valor del producto marginal en la industria, antes", Ls.map(x => ({ x, y: z0.vm(x) })), 0, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("En el agro, antes", Ls.map(x => ({ x, y: z0.va(100 - x) })), 1, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("En la industria, después", Ls.map(x => ({ x, y: z1.vm(x) })), 0, { showLine: true, pointRadius: 0 }), ds("En el agro, después", Ls.map(x => ({ x, y: z1.va(100 - x) })), 1, { showLine: true, pointRadius: 0 }), ds("Equilibrio inicial", [{ x: z0.LM, y: z0.w }], 5, { pointRadius: 6 }), ds("Equilibrio final", [{ x: z1.LM, y: z1.w }], 4, { pointRadius: 7 })] }, options: { scales: { x: { min: 0, max: 100, title: { display: true, text: "Trabajadores en la industria (el resto, en el agro)" } }, y: { min: 0, max: Math.max(z0.w, z1.w) * 2.5, title: { display: true, text: "Salario" } } } } });
      chart("feC2", { type: "bar", data: { labels: ["Trabajadores", "Dueños de la tierra", "Dueños del capital industrial"], datasets: [ds("Cambio del ingreso real (%)", [rl(z1.w, z0.w), rl(z1.rT, z0.rT), rl(z1.rK, z0.rK)], 0)] }, options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "% (con el índice de precios del consumidor)" } } } } });
      $("feMsg").innerHTML = `<p class="msg">Cuando sube el precio de los alimentos, el salario sube menos que ese precio porque los trabajadores se pasan del agro a la industria. El factor específico del sector que se beneficia gana en términos de los dos bienes y el del otro sector pierde. Lo que pasa con los trabajadores depende de cuánto pesan los alimentos en su consumo. Los derechos de exportación bajan el precio interno de los alimentos y tienen el efecto contrario, porque transfieren ingreso de los dueños de la tierra hacia los consumidores y la industria (Viner, 1931; Jones, 1971). El modelo se suele leer como el corto plazo de Heckscher-Ohlin, antes de que el capital pueda cambiar de sector.</p>`;
    }
    on("#mod-fe input", feRun);

    /* ================= Modelo estándar ================= */
    function esRun() {
      outs([["esZ", 0], ["esB", 2], ["esAH", 1], ["esMH", 1]]);
      const q = { AH: val("esAH"), MH: val("esMH"), AF: 6, MF: 10, beta: val("esB") }, sh = { k: $("esS").value, z: val("esZ") }, a = E.est(q), b = E.est(q, sh);
      if (a.err || b.err) return rechazo("esTiles", "esMsg", ["esC1", "esC2"], a.err || b.err);
      const bien = g => g === "expA" ? "alimentos" : g === "expM" ? "manufacturas" : "nada";
      const patron = r => r.reg === "cero" ? "No comercia" : "Exporta " + bien(r.reg);
      $("esTiles").innerHTML = [tile("Términos del intercambio locales", a.reg === "cero" || b.reg === "cero" ? "–" : pct(b.tot, a.tot), "Precio de lo que exporta sobre lo que importa. Precio relativo de los alimentos: de " + nf(a.p, 3) + " a " + nf(b.p, 3), true), tile("Bienestar del país local", pct(b.h.U, a.h.U), ""), tile("Bienestar del resto del mundo", pct(b.f.U, a.f.U), ""), tile("Patrón de comercio local", patron(b), "Antes: " + patron(a).toLowerCase() + (b.pol ? ". El " + (b.pol.k === "tar" ? "arancel" : "subsidio") + " se aplica a " + (b.pol.g === "A" ? "los alimentos" : "las manufacturas") : ""))].join("");
      const ps = Array.from({ length: 50 }, (_, j) => Math.exp(Math.log(Math.min(a.p, b.p) * 0.4) + j / 49 * Math.log(Math.max(a.p, b.p) / Math.min(a.p, b.p) * 6.25)));
      const ca = a.curves(ps), cb = b.curves(ps);
      chart("esC1", { type: "scatter", data: { datasets: [ds("Oferta relativa, antes", ca.map(z => ({ x: z.RS, y: z.p })), 0, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Demanda relativa, antes", ca.map(z => ({ x: z.RD, y: z.p })), 1, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Oferta relativa, después", cb.map(z => ({ x: z.RS, y: z.p })), 0, { showLine: true, pointRadius: 0 }), ds("Demanda relativa, después", cb.map(z => ({ x: z.RD, y: z.p })), 1, { showLine: true, pointRadius: 0 }), ds("Equilibrio inicial", [{ x: (a.h.QA + a.f.QA) / (a.h.QM + a.f.QM), y: a.p }], 5, { pointRadius: 6 }), ds("Equilibrio final", [{ x: (b.h.QA + b.f.QA) / (b.h.QM + b.f.QM), y: b.p }], 4, { pointRadius: 7 })] }, options: { scales: { x: { min: 0, max: 3, title: { display: true, text: "Alimentos / manufacturas en el mundo" } }, y: { min: 0, max: Math.max(a.p, b.p) * 2.5, title: { display: true, text: "Precio relativo de los alimentos" } } } } });
      const zs = Array.from({ length: 13 }, (_, j) => j * 5), path = zs.map(z => E.est(q, { k: sh.k, z })).map(r => r.err ? null : r);
      chart("esC2", { type: "line", data: { labels: zs, datasets: [ds("Bienestar local (%)", path.map(r => r && (r.h.U / a.h.U - 1) * 100), 0, { tension: 0 }), ds("Bienestar del resto (%)", path.map(r => r && (r.f.U / a.f.U - 1) * 100), 1, { tension: 0 }), ds("Precio relativo de los alimentos (%)", path.map(r => r && (r.p / a.p - 1) * 100), 3, { tension: 0, borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Tamaño del shock" } }, y: { title: { display: true, text: "% respecto del punto de partida" } } } } });
      const dU = b.h.U / a.h.U - 1, dT = a.reg === b.reg && b.reg !== "cero" ? b.tot / a.tot - 1 : 0, sube = x => x > 1e-6 ? "mejoran" : x < -1e-6 ? "empeoran" : "no cambian", bU = dU > 1e-6 ? "sube" : dU < -1e-6 ? "baja" : "no cambia";
      const M = {
        gA: () => `El crecimiento sesgado hacia los alimentos aumenta la oferta mundial de ese bien. Para el país local los términos del intercambio ${sube(dT)} y su bienestar ${bU}. Si exporta alimentos, el deterioro de los términos del intercambio resta parte de la ganancia del crecimiento; en el caso extremo del crecimiento empobrecedor (Bhagwati, 1958) la supera, algo que requiere una demanda mundial muy inelástica.`,
        gM: () => `El crecimiento sesgado hacia las manufacturas cambia la oferta relativa mundial en el otro sentido. Para el país local los términos del intercambio ${sube(dT)} y su bienestar ${bU}.`,
        fM: () => `El crecimiento del resto del mundo en manufacturas abarata ese bien en el mundo. Para el país local los términos del intercambio ${sube(dT)} y su bienestar ${bU}.`,
        fA: () => `El crecimiento del resto del mundo en alimentos abarata ese bien en el mundo. Para el país local los términos del intercambio ${sube(dT)} y su bienestar ${bU}.`,
        tar: () => b.aviso ? b.aviso : b.reg === "cero" ? `El arancel es prohibitivo: el país deja de importar y vuelve a la autarquía, sin recaudación. Su bienestar ${bU} respecto del libre comercio.` : `El arancel se aplica a ${b.pol.g === "A" ? "los alimentos" : "las manufacturas"}, que es lo que el país importa. Al reducir su demanda de importaciones, un país grande abarata en el mundo lo que compra: sus términos del intercambio ${sube(dT)}. Con este arancel su bienestar ${bU} y el del resto del mundo ${b.f.U > a.f.U ? "sube" : "baja"}. El bienestar local primero sube y después baja a medida que crece el arancel, por eso existe un arancel óptimo; para un país chico, sin influencia en los precios mundiales, cualquier arancel lo reduce.`,
        sub: () => b.aviso ? b.aviso : `El subsidio se aplica a ${b.pol.g === "A" ? "los alimentos" : "las manufacturas"}, que es lo que el país exporta. Expande la oferta de ese bien y lo abarata en el mundo: los términos del intercambio locales ${sube(dT)}, el bienestar local ${bU} y el del resto del mundo ${b.f.U > a.f.U ? "sube" : "baja"}.`
      };
      $("esMsg").innerHTML = `<p class="msg">${M[sh.k]()}</p>`;
    }
    on("#mod-est input, #mod-est select", esRun);

    /* ================= Nueva teoría del comercio ================= */
    function ntRun() {
      outs([["ntH", 0], ["ntF", 0], ["ntFc", 0], ["ntC", 0]]);
      const q = { SH: val("ntH") * 1000, SF: val("ntF") * 1000, F: val("ntFc") * 1e6, c: val("ntC"), b: 1 / 30000 }, r = E.krugmanMC(q);
      $("ntTiles").innerHTML = [tile("Variedades disponibles en el país local", nf(r.I.n, 1), "En autarquía " + nf(r.H.n, 1) + " (" + sg((r.I.n / r.H.n - 1) * 100, 0) + "%)", true), tile("Precio", "US$" + nf(r.I.P, 0), "Autarquía: local US$" + nf(r.H.P, 0) + ", resto US$" + nf(r.F.P, 0)), tile("Producción por empresa", nf(r.I.Q, 0) + " autos", "Autarquía local " + nf(r.H.Q, 0)), tile("Empresas locales que cierran", nf(r.exitH, 0) + "%", "En el resto " + nf(r.exitF, 0) + "%. Comercio intraindustrial: " + nf(r.gl, 0) + "%")].join("");
      const nmax = Math.max(r.H.n, r.F.n, r.I.n) * 2, ns = Array.from({ length: 60 }, (_, j) => nmax * (j + 1) / 60), cc = S => ns.map(n => ({ x: n, y: n * q.F / S + q.c }));
      chart("ntChart", { type: "scatter", data: { datasets: [ds("PP: precio según la cantidad de empresas", ns.map(n => ({ x: n, y: q.c + 1 / (q.b * n) })), 0, { showLine: true, pointRadius: 0 }), ds("CC con el mercado local", cc(q.SH), 1, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("CC con el mercado del resto", cc(q.SF), 2, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("CC con el mercado integrado", cc(q.SH + q.SF), 3, { showLine: true, pointRadius: 0 }), ds("Equilibrios", [r.H, r.F].map(z => ({ x: z.n, y: z.P })), 5, { pointRadius: 6 }), ds("Mercado integrado", [{ x: r.I.n, y: r.I.P }], 4, { pointRadius: 8, pointStyle: "rectRot" })] }, options: { scales: { x: { min: 0, max: nmax, title: { display: true, text: "Cantidad de empresas (variedades)" } }, y: { min: 0, max: Math.max(r.H.P, r.F.P) * 1.8, title: { display: true, text: "Precio y costo medio (US$)" } } } } });
      $("ntMsg").innerHTML = `<p class="msg">Con economías de escala, un mercado más grande permite más variedades y empresas más grandes con costo medio más bajo. La integración comercial agranda el mercado aunque los países sean idénticos, por eso explica el comercio de productos parecidos entre países parecidos, que las ventajas comparativas no explican. Ganan los consumidores de los dos países, por variedad y por precio, aunque desaparezcan empresas. El país más chico gana proporcionalmente más. En la versión de Krugman (1980) con costos de transporte aparece además el efecto mercado doméstico, por el que el país con más demanda concentra la producción del bien con economías de escala y lo exporta.</p>`;
    }
    on("#mod-ntc input", ntRun);

    /* ================= Empresas heterogéneas ================= */
    function meRun() {
      outs([["meT", 2], ["meF", 1], ["meN", 0], ["meS", 2], ["meK", 2]]);
      const sig = val("meS"), k = val("meK");
      const r = E.melitz({ sig, k, tau: val("meT"), fx: val("meF"), n: val("meN") });
      if (r.err) return rechazo("meTiles", "meMsg", ["meC1", "meC2"], r.err);
      const exp = val("meN") > 0;
      $("meTiles").innerHTML = [tile("Ganancia de bienestar del comercio", sg(r.gain, 2) + "%", "Coincide con λ^(−1/k) − 1, con λ = " + nf(r.lam * 100, 1) + "% de gasto en bienes locales", true), tile("Empresas que exportan", exp ? nf(r.expShare, 1) + "%" : "–", "De las que producen"), tile("Productividad mínima para producir", sg((r.pd / r.pa - 1) * 100, 1) + "%", "Salen " + nf(r.exitT, 1) + "% de las empresas que entran, contra " + nf(r.exitA, 1) + "% en autarquía"), tile("Ventas de las exportadoras", exp ? nf(r.expRev, 0) + "%" : "–", "Del total de la industria")].join("");
      const s1 = sig - 1, xs = Array.from({ length: 50 }, (_, j) => Math.pow(r.px * 1.6, s1) * j / 49), line = (fc, cut) => xs.map(x => ({ x, y: fc * (x / Math.pow(cut, s1) - 1) }));
      chart("meC1", { type: "scatter", data: { datasets: [ds("Beneficio en el mercado local, autarquía", line(1, r.pa), 0, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Beneficio en el mercado local, con comercio", line(1, r.pd), 0, { showLine: true, pointRadius: 0 }), ...(exp ? [ds("Beneficio por mercado de exportación", line(r.fx, r.px), 1, { showLine: true, pointRadius: 0 })] : []), ds("Cortes", [{ x: Math.pow(r.pd, s1), y: 0 }, ...(exp ? [{ x: Math.pow(r.px, s1), y: 0 }] : [])], 4, { pointRadius: 6 })] }, options: { scales: { x: { min: 0, title: { display: true, text: "Productividad elevada a σ − 1" } }, y: { min: -Math.max(1, r.fx) * 1.1, title: { display: true, text: "Beneficio (costo fijo local = 1)" } } } } });
      const prodShare = cx => cx ? Math.min(100, 100 * Math.pow(Math.max(cx / r.pd, 1), -k)) : 0, ex = exp ? prodShare(r.px) : 0;
      chart("meC2", { type: "bar", data: { labels: ["Autarquía", "Con comercio"], datasets: [ds("Venden solo en el mercado local", [100, 100 - ex], 0), ds("Exportan", [0, ex], 1)] }, options: { scales: { x: { stacked: true }, y: { stacked: true, max: 100, title: { display: true, text: "% de las empresas que producen" } } } } });
      $("meMsg").innerHTML = `<p class="msg">Al abrirse, las empresas más productivas empiezan a exportar y crecen, mientras las menos productivas cierran porque la competencia de las importaciones y la demanda de trabajo de las exportadoras les suben los costos. La productividad promedio de las que producen sube por reasignación entre empresas, aunque ninguna cambie su propia productividad: ${r.media.autarquia != null ? "el promedio simple pasa de " + nf(r.media.autarquia, 2) + " a " + nf(r.media.comercio, 2) + " y " : ""}el promedio que pesa a cada empresa por sus ventas (el que entra en el índice de precios) pasa de ${nf(r.ces.autarquia, 2)} a ${nf(r.ces.comercio, 2)}, con la productividad mínima de la distribución igual a 1. Exportar tiene un costo fijo, por eso solo una minoría exporta y concentra buena parte de las ventas, como muestran los datos de empresas de casi todos los países. Con productividades de Pareto, la ganancia total depende solo de la proporción del gasto en bienes locales y de k (Arkolakis, Costinot y Rodríguez-Clare, 2012).</p>`;
    }
    on("#mod-mel input", meRun);

    /* ================= Marshall-Lerner y curva J ================= */
    function mjRun() {
      outs([["mjD", 0], ["mjP", 2], ["mjXs", 2], ["mjMs", 2], ["mjXl", 2], ["mjMl", 2], ["mjL", 0], ["mjXM", 2]]);
      const q = { d: val("mjD"), pt: val("mjP"), exS: val("mjXs"), emS: val("mjMs"), exL: val("mjXl"), emL: val("mjMl"), lam: val("mjL"), xm: val("mjXM") }, r = E.marshallLerner(q, 36), P = r.path, last = P[P.length - 1];
      $("mjTiles").innerHTML = [tile("Balanza comercial al mes 1", sg(P[1].tb - r.tb0, 1) + " pp", "En % de las importaciones iniciales", true), tile("Balanza comercial a 3 años", sg(last.tb - r.tb0, 1) + " pp", r.condL ? "Se cumple Marshall-Lerner en el largo plazo" : "No se cumple Marshall-Lerner en el largo plazo"), tile("Mes en que supera el punto de partida", r.cross != null ? nf(r.cross, 0) : "No lo supera", "Fondo de la curva J en el mes " + nf(r.low.t, 0)), tile("Depreciación real que queda", sg((last.q - 1) * 100, 1) + "%", "De una devaluación nominal de " + nf(q.d, 0) + "%")].join("");
      chart("mjC1", { type: "line", data: { labels: P.map(z => z.t), datasets: [ds("Balanza comercial (% de las importaciones iniciales)", P.map(z => z.tb), 0, { yAxisID: "y", tension: 0 }), ds("Tipo de cambio real (% sobre el inicial)", P.map(z => (z.q - 1) * 100), 1, { yAxisID: "y1", tension: 0, borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Meses desde la devaluación" } }, y: { position: "left", title: { display: true, text: "Balanza, %" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "Tipo de cambio real, %" } } } } });
      const xm = q.xm, line = [0, Math.min(3, 1 / xm)].map(x => ({ x, y: Math.max(0, 1 - xm * x) }));
      chart("mjC2", { type: "scatter", data: { datasets: [ds("Límite: (X/M) εx + εm = 1", line, 0, { showLine: true, tension: 0 }), ds("Elasticidades de corto plazo", [{ x: q.exS, y: q.emS }], 5, { pointRadius: 7, pointStyle: "triangle" }), ds("Elasticidades de largo plazo", [{ x: q.exL, y: q.emL }], 4, { pointRadius: 8, pointStyle: "rectRot" })] }, options: { scales: { x: { min: 0, max: 3, title: { display: true, text: "Elasticidad de las exportaciones" } }, y: { min: 0, max: 3, title: { display: true, text: "Elasticidad de las importaciones" } } } } });
      $("mjMsg").innerHTML = `<p class="msg">Una depreciación real encarece las importaciones en moneda local, así que si las cantidades no responden la balanza empeora. Mejora solo si exportaciones e importaciones reaccionan lo suficiente, que es la condición de Marshall-Lerner (Marshall, 1923; Lerner, 1944; Robinson, 1937). Como los contratos y los pedidos tardan en ajustarse, las elasticidades son bajas al principio y altas después, y la balanza dibuja una curva J (Magee, 1973). Encima, el traspaso a precios internos erosiona la depreciación real, que en la Argentina suele ser la razón por la que las devaluaciones pierden efecto. Por encima de la línea del segundo gráfico la devaluación mejora la balanza.</p>`;
    }
    on("#mod-ml input", mjRun);

    Object.assign(A.MODR, { ric: ricRun, ho: hoRun, fe: feRun, est: esRun, ntc: ntRun, mel: meRun, ml: mjRun });
  };

  /* ======================================================================================================================
     finanzasPublicas · v15: finanzas públicas (bienes públicos y externalidades, tributación, federalismo fiscal y deuda).
     Antes app7.js (archivo entero, en su bloque).
     ====================================================================================================================== */
  ETAPAS.finanzasPublicas = function () {
    const A = window.APP, { E, SR, $, nf, sg, chart, ds, tile, val } = A;
    const outs = ids => ids.forEach(([i, d]) => { const o = $(i + "o"); if (o) o.textContent = nf(val(i), d); });
    const on = (sel, f) => document.querySelectorAll(sel).forEach(i => i.addEventListener(i.tagName === "SELECT" || i.type === "checkbox" ? "change" : "input", f));
    const rechazo = (tiles, msg, charts, txt) => { $(tiles).innerHTML = ""; charts.forEach(id => { if (A.CH[id]) { A.CH[id].destroy(); delete A.CH[id]; } }); $(msg).innerHTML = `<p class="msg warn">${txt}</p>`; };
    const grid = (lo, hi, n = 80) => Array.from({ length: n + 1 }, (_, j) => lo + (hi - lo) * j / n);
    const XY = (x, y, extra = {}) => ({ interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, title: { display: true, text: x } }, y: { min: 0, title: { display: true, text: y } }, ...extra } });

    /* ---------- Samuelson ---------- */
    function saRun() {
      outs([["saT1", 2], ["saT2", 2], ["saT3", 2], ["saM", 0], ["saC", 2]]);
      const th = [val("saT1"), val("saT2"), val("saT3")], m = val("saM"), c = val("saC"), r = E.samuelson({ th, m, c });
      if (r.err) return rechazo("saTiles", "saMsg", ["saChart"], r.err);
      $("saTiles").innerHTML = [tile("Cantidad óptima", nf(r.Gs, 1), "Donde la suma de los beneficios marginales iguala al costo", true), tile("Cantidad con aporte voluntario", nf(r.Gn, 1), nf(r.ratio * 100, 0) + "% del óptimo"), tile("Pérdida por free riding", nf(r.dwl, 1), "En unidades de consumo privado"), tile("Personas que aportan", "1 de " + nf(3 * m, 0), "Solo la que más lo valora; el resto aprovecha")].join("");
      const Gs = grid(Math.max(r.Gn, 0.05) * 0.4, r.Gs * 1.6, 120), ymax = c * 4;
      chart("saChart", { type: "scatter", data: { datasets: [...th.map((t, i) => ds("Beneficio marginal, tipo " + (i + 1), Gs.map(G => ({ x: G, y: t / G })).filter(z => z.y <= ymax), i + 1, { showLine: true, pointRadius: 0, borderWidth: 1.5 })), ds("Suma de beneficios marginales", Gs.map(G => ({ x: G, y: r.S / G })).filter(z => z.y <= ymax), 0, { showLine: true, pointRadius: 0, borderWidth: 3 }), ds("Costo marginal", [{ x: Gs[0], y: c }, { x: Gs[Gs.length - 1], y: c }], 5, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Óptimo", [{ x: r.Gs, y: c }], 4, { pointRadius: 7 }), ds("Aporte voluntario", [{ x: r.Gn, y: c }], 3, { pointRadius: 6, pointStyle: "triangle" })] }, options: XY("Cantidad del bien público", "Valor marginal", { y: { min: 0, max: ymax, title: { display: true, text: "Valor marginal" } } }) });
      $("saMsg").innerHTML = `<p class="msg">Como el bien lo consumen todos a la vez, el beneficio de una unidad más es la suma vertical de lo que vale para cada uno, y esa suma tiene que igualar al costo (condición de Samuelson). Cuando cada uno decide cuánto aportar, compara su propio beneficio con el costo completo y espera que pongan los demás: el aporte voluntario queda muy por debajo del óptimo, y más cuanto más grande es el grupo. Es el argumento clásico para financiar bienes públicos con impuestos.</p>`;
    }
    on("#mod-samu input", saRun);

    /* ---------- Lindahl ---------- */
    function liRun() {
      outs([["liA", 2], ["liB", 2], ["liS", 2], ["liC", 2]]);
      const q = { tA: val("liA"), tB: val("liB"), share: val("liS"), c: val("liC") }, r = E.lindahl(q);
      if (r.err) return rechazo("liTiles", "liMsg", ["liChart"], r.err);
      $("liTiles").innerHTML = [tile("Participación de Lindahl de A", nf(r.sL * 100, 1) + "%", "B paga " + nf((1 - r.sL) * 100, 1) + "%; cantidad " + nf(r.G, 2) + " (la óptima)", true), tile("Con la participación elegida", "A pide " + nf(r.GA, 2) + ", B pide " + nf(r.GB, 2), Math.abs(r.GA - r.GB) < 1e-9 ? "Coinciden: es el equilibrio de Lindahl" : "No coinciden: con unanimidad se provee " + nf(r.voto, 2)), tile("Mejor declaración de A", r.lam === 0 ? "Decir que no le interesa" : nf(r.lam * 100, 0) + "% de su valoración", "Se proveería " + nf(r.Gmis, 2) + " en lugar de " + nf(r.G, 2)), tile("Lo que gana A al mentir", nf(r.ganA, 3), "En unidades de consumo privado")].join("");
      const Gs = grid(r.G * 0.25, r.G * 2.5, 120);
      chart("liChart", { type: "scatter", data: { datasets: [ds("Precio que A está dispuesta a pagar", Gs.map(G => ({ x: G, y: r.dA(G) })).filter(z => z.y >= 0 && z.y <= 1), 0, { showLine: true, pointRadius: 0 }), ds("Precio de A que B acepta (1 − lo que paga B)", Gs.map(G => ({ x: G, y: r.dB(G) })).filter(z => z.y >= 0 && z.y <= 1), 1, { showLine: true, pointRadius: 0 }), ds("Participación elegida", [{ x: Gs[0], y: q.share }, { x: Gs[Gs.length - 1], y: q.share }], 5, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Equilibrio de Lindahl", [{ x: r.G, y: r.sL }], 4, { pointRadius: 8 }), ds("Lo que pide cada uno", [{ x: r.GA, y: q.share }, { x: r.GB, y: q.share }], 3, { pointRadius: 6, pointStyle: "triangle" })] }, options: XY("Cantidad del bien público", "Proporción del costo que paga A", { y: { min: 0, max: 1, title: { display: true, text: "Proporción del costo que paga A" } } }) });
      $("liMsg").innerHTML = `<p class="msg">Con precios personales iguales a lo que cada uno valora el bien en el margen, todos piden la misma cantidad y esa cantidad es la óptima. El problema es que esos precios dependen de valoraciones que nadie observa: a cada persona le conviene declarar menos para pagar menos, porque la cantidad provista cae poco. Por eso el equilibrio de Lindahl es una referencia normativa y no un mecanismo práctico; los mecanismos de revelación como el de Clarke-Groves resuelven el incentivo a costa de no cerrar el presupuesto.</p>`;
    }
    on("#mod-lind input", liRun);

    /* ---------- Pigou ---------- */
    function pgRun() {
      outs([["pgH", 0], ["pgK", 2], ["pgT", 0], ["pgB", 2], ["pgD", 2]]);
      const s = +$("pgS").value, q = { a: 100, b: val("pgB"), c: 10, d: val("pgD"), h: val("pgH"), k: val("pgK"), s, t: val("pgT") }, r = E.pigou(q);
      if (r.err) return rechazo("pgTiles", "pgMsg", ["pgChart"], r.err);
      const pal = s > 0 ? "Impuesto" : "Subsidio";
      $("pgTiles").innerHTML = [tile(pal + " pigouviano óptimo", "$" + nf(Math.abs(r.tStar), 1) + " por unidad", "Igual al " + (s > 0 ? "daño" : "beneficio") + " marginal externo en el óptimo", true), tile("Cantidad", "Mercado " + nf(r.Qm, 1) + ", óptimo " + nf(r.Qs, 1), "Con la medida elegida: " + nf(r.Qt, 1)), tile("Pérdida sin intervención", nf(r.dwlM, 1), "Con la medida elegida: " + nf(r.dwlT, 1)), tile(r.rec >= 0 ? "Recaudación" : "Costo fiscal", "$" + nf(Math.abs(r.rec), 0), "Con el " + (q.t >= 0 ? "impuesto" : "subsidio") + " elegido")].join("");
      const Qx = Math.max(r.Qm, r.Qs, r.Qt) * 1.4 || 10, Qs = grid(0, Qx, 60);
      const lo = Math.min(r.Qs, r.Qm), hi = Math.max(r.Qs, r.Qm), tri = grid(lo, hi, 30);
      chart("pgChart", { type: "scatter", data: { datasets: [ds("Demanda (beneficio marginal privado)", Qs.map(Q => ({ x: Q, y: r.D(Q) })), 0, { showLine: true, pointRadius: 0 }), ds("Costo marginal privado", Qs.map(Q => ({ x: Q, y: r.CMP(Q) })), 1, { showLine: true, pointRadius: 0 }), ds(s > 0 ? "Costo marginal social" : "Costo marginal neto del beneficio externo", Qs.map(Q => ({ x: Q, y: r.CMS(Q) })), 2, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Pérdida sin intervención", [...tri.map(Q => ({ x: Q, y: r.D(Q) })), ...tri.slice().reverse().map(Q => ({ x: Q, y: r.CMS(Q) }))], 5, { showLine: true, pointRadius: 0, fill: true, borderWidth: 0, backgroundColor: "rgba(214,69,80,.18)" }), ds("Mercado", [{ x: r.Qm, y: r.Pm }], 3, { pointRadius: 6 }), ds("Óptimo", [{ x: r.Qs, y: r.Ps }], 4, { pointRadius: 7 })] }, options: XY("Cantidad", "$ por unidad", { y: { title: { display: true, text: "$ por unidad" } } }) });
      $("pgMsg").innerHTML = `<p class="msg">${s > 0 ? "El productor no paga el daño que causa, así que el mercado produce de más." : "El que consume no recibe el beneficio que genera para otros, así que el mercado produce de menos."} Un ${s > 0 ? "impuesto" : "subsidio"} igual al ${s > 0 ? "daño" : "beneficio"} marginal externo en la cantidad óptima hace que el precio refleje el costo social y lleva al mercado al óptimo (Pigou, 1920). Requiere conocer el daño; cuando no se conoce, los permisos transables fijan la cantidad y dejan que el mercado ponga el precio. ${Math.abs(q.t - r.tStar) < 0.5 ? "" : "Con la medida elegida la pérdida " + (r.dwlT < r.dwlM ? "baja" : "no baja") + "; probá con " + nf(r.tStar, 1) + "."}</p>`;
    }
    on("#mod-pig input, #mod-pig select", pgRun);

    /* ---------- Coase ---------- */
    function coRun() {
      outs([["coA", 0], ["coB", 2], ["coG", 2], ["coT", 0], ["coP", 2]]);
      const q = { al: val("coA"), be: val("coB"), ga: val("coG"), T: val("coT"), phi: val("coP") }, r = E.coase(q);
      if (r.err) return rechazo("coTiles", "coMsg", ["coChart"], r.err);
      const F = r.fab, V = r.vec;
      $("coTiles").innerHTML = [tile("Emisión eficiente", nf(r.Es, 1), "Sin la fábrica pagando nada emitiría " + nf(r.E0, 1), true), tile("Derecho de la fábrica", "Emite " + nf(F.E, 1), F.trato ? "El vecino le paga $" + nf(F.pago, 0) + " para que reduzca" : "No hay acuerdo: negociar cuesta más que lo que se gana (" + nf(F.ganancia, 0) + ")"), tile("Derecho del vecino", "Emite " + nf(V.E, 1), V.trato ? "La fábrica le paga $" + nf(V.pago, 0) + " para poder emitir" : "No hay acuerdo: negociar cuesta más que lo que se gana (" + nf(V.ganancia, 0) + ")"), tile("Pérdida de eficiencia", "Fábrica: " + nf(F.perdida, 0) + " · Vecino: " + nf(V.perdida, 0), "Costo de negociar o ganancia que no se aprovecha")].join("");
      const Es = grid(0, r.E0 * 1.1, 60);
      chart("coChart", { type: "scatter", data: { datasets: [ds("Beneficio marginal de la fábrica", Es.map(e => ({ x: e, y: r.MB(e) })), 0, { showLine: true, pointRadius: 0 }), ds("Daño marginal al vecino", Es.map(e => ({ x: e, y: r.MD(e) })), 1, { showLine: true, pointRadius: 0 }), ds("Emisión eficiente", [{ x: r.Es, y: r.MB(r.Es) }], 4, { pointRadius: 8 }), ds("Resultado con derecho de la fábrica", [{ x: F.E, y: 0 }], 3, { pointRadius: 6, pointStyle: "triangle" }), ds("Resultado con derecho del vecino", [{ x: V.E, y: 0 }], 5, { pointRadius: 6, pointStyle: "rect" })] }, options: XY("Emisiones", "$ por unidad") });
      $("coMsg").innerHTML = `<p class="msg">Sin costos de negociación, la asignación del derecho no cambia cuánto se contamina, solo quién le paga a quién (Coase, 1960). Con costos de negociación, la asignación inicial sí importa: si nadie negocia, queda donde la dejó el derecho, y conviene darle el derecho a la parte que más lo valora. Con muchos afectados, como en la contaminación de una ciudad, negociar es casi imposible y vuelve a hacer falta una regulación o un impuesto. El modelo supone además que no hay efectos ingreso y que las dos partes conocen los costos de la otra.</p>`;
    }
    on("#mod-coa input", coRun);

    /* ---------- Monopolio natural ---------- */
    function moRun() {
      outs([["moF", 0], ["moC", 0], ["moA", 0], ["moL", 2]]);
      const q = { a: val("moA"), b: 1, c: val("moC"), F: val("moF"), lam: val("moL") }, r = E.monNat(q);
      if (r.err) return rechazo("moTiles", "moMsg", ["moChart"], r.err);
      const R = r.reg, T = (nm, z, extra) => tile(nm, z.ok ? "P = " + nf(z.P, 1) + ", Q = " + nf(z.Q, 1) : "No viable", z.ok ? "Bienestar neto " + nf(z.W, 0) + (z.conviene ? "" : ", peor que no operar (0)") + ". Pérdida respecto del óptimo " + nf(z.dwl, 0) + (extra ? ". " + extra : "") : z.msg);
      const NOM = { mon: "el monopolio sin regular", cmg: "el precio igual al costo marginal con subsidio", cme: "el precio igual al costo medio", dos: "la tarifa en dos partes" };
      const veredicto = r.mejor.k === "cierre" ? "Con estos costos ningún régimen viable da bienestar positivo: socialmente conviene no operar." : "Entre los regímenes viables, el de mayor bienestar neto es " + NOM[r.mejor.k] + " (" + nf(r.mejor.W, 0) + ", frente a 0 si no se opera).";
      $("moTiles").innerHTML = [T("Monopolio sin regular", R.mon, "Beneficio " + nf(R.mon.prof, 0)), T("Precio igual al costo marginal", R.cmg, "Subsidio " + nf(R.cmg.subsidio, 0) + ", que cuesta " + nf(R.cmg.subsidio * (1 + q.lam), 0)), T("Precio igual al costo medio", R.cme, "Sin subsidio ni beneficio"), T("Tarifa en dos partes", R.dos, R.dos.ok ? "Cargo fijo total " + nf(R.dos.cargo, 0) : "")].join("");
      const Qx = r.Qc * 1.3, Qs = grid(Qx / 60, Qx, 60), ymax = Math.ceil(q.a * 1.1);
      const pts = [["mon", "Monopolio", 3], ["cmg", "Costo marginal", 4], ["cme", "Costo medio", 5], ["dos", "Dos partes", 6]].filter(([k]) => R[k].ok);
      chart("moChart", { type: "scatter", data: { datasets: [ds("Demanda", Qs.map(Q => ({ x: Q, y: r.D(Q) })), 0, { showLine: true, pointRadius: 0 }), ds("Ingreso marginal", Qs.map(Q => ({ x: Q, y: r.IMg(Q) })).filter(z => z.y >= 0), 1, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Costo medio", Qs.map(Q => ({ x: Q, y: r.CMe(Q) })).filter(z => z.y <= ymax), 2, { showLine: true, pointRadius: 0 }), ds("Costo marginal", [{ x: 0, y: q.c }, { x: Qx, y: q.c }], 5, { showLine: true, pointRadius: 0 }), ...pts.map(([k, n, i]) => ds(n, [{ x: R[k].Q, y: R[k].P }], i, { pointRadius: 7, pointStyle: k === "dos" ? "rectRot" : "circle" }))] }, options: XY("Cantidad", "$ por unidad", { y: { min: 0, max: ymax, title: { display: true, text: "$ por unidad" } } }) });
      $("moMsg").innerHTML = `<p class="msg">Con costo medio decreciente, dos empresas producirían lo mismo a mayor costo (pagarían dos veces el costo fijo), así que el mercado tiende a una sola. Sin regulación, el monopolio restringe la cantidad. Cobrar el costo marginal es eficiente pero deja a la empresa con pérdida igual al costo fijo, y cubrirla con impuestos cuesta más que un peso por peso (λ). Cobrar el costo medio evita el subsidio con una pérdida menor. La tarifa en dos partes, con un cargo fijo y un precio por unidad igual al costo marginal, alcanza el óptimo si nadie deja de consumir por el cargo fijo. Es el dilema de las tarifas de luz, gas y agua.</p><p class="msg">${veredicto}</p>`;
    }
    on("#mod-mon input", moRun);

    /* ---------- Incidencia ---------- */
    function icRun() {
      const gen = $("icM").value === "gen"; $("icPar").hidden = gen; $("icGen").hidden = !gen;
      if (!gen) {
        outs([["icD", 2], ["icS", 2], ["icT", 0]]);
        const q = { eD: val("icD"), eS: val("icS"), t: val("icT") }, r = E.incidencia(q), leg = $("icL").value;
        if (r.err) return rechazo("icTiles", "icMsg", ["icChart"], r.err);
        $("icEq").innerHTML = "Parte del comprador = ε<sub>S</sub>/(ε<sub>S</sub> + ε<sub>D</sub>) &nbsp;·&nbsp; parte del vendedor = ε<sub>D</sub>/(ε<sub>S</sub> + ε<sub>D</sub>)";
        $("icTiles").innerHTML = [tile("Paga el comprador", nf(r.shC, 1) + "%", "El precio que paga sube de $100 a $" + nf(r.Pc, 2), true), tile("Paga el vendedor", nf(r.shV, 1) + "%", "El precio que recibe baja a $" + nf(r.Pv, 2)), tile("Recaudación", "$" + nf(r.rec, 0), "Cantidad de 100 a " + nf(r.Q, 1)), tile("Pérdida irrecuperable", "$" + nf(r.dwl, 1), "Igual sea quien sea el que lo paga legalmente")].join("");
        const Qs = grid(0, 160, 40), D = Q => (r.A - Q) / r.al, S = Q => (Q - r.B) / r.ga;
        const curvas = [ds("Demanda", r.al > 0 ? Qs.map(Q => ({ x: Q, y: D(Q) })) : [{ x: 100, y: 0 }, { x: 100, y: 200 }], 0, { showLine: true, pointRadius: 0 }), ds("Oferta", r.ga > 0 ? Qs.map(Q => ({ x: Q, y: S(Q) })) : [{ x: 100, y: 0 }, { x: 100, y: 200 }], 1, { showLine: true, pointRadius: 0 })];
        if (leg === "v") curvas.push(ds("Oferta con el impuesto", r.ga > 0 ? Qs.map(Q => ({ x: Q, y: S(Q) + q.t })) : [{ x: 100, y: 0 }, { x: 100, y: 200 }], 1, { showLine: true, pointRadius: 0, borderDash: [5, 4] }));
        else curvas.push(ds("Demanda neta del impuesto", r.al > 0 ? Qs.map(Q => ({ x: Q, y: D(Q) - q.t })) : [{ x: 100, y: 0 }, { x: 100, y: 200 }], 0, { showLine: true, pointRadius: 0, borderDash: [5, 4] }));
        chart("icChart", { type: "scatter", data: { datasets: [...curvas, ds("Precio que paga el comprador", [{ x: r.Q, y: r.Pc }], 4, { pointRadius: 7 }), ds("Precio que recibe el vendedor", [{ x: r.Q, y: r.Pv }], 3, { pointRadius: 7, pointStyle: "triangle" })] }, options: XY("Cantidad", "Precio ($)", { y: { min: 50, max: 150, title: { display: true, text: "Precio ($)" } } }) });
        $("icMsg").innerHTML = `<p class="msg">Quién paga un impuesto no depende de quién lo deposita sino de las elasticidades: carga más el lado del mercado que menos puede reaccionar. Cambiá quién lo paga legalmente y los precios finales quedan iguales. Por eso un impuesto a los combustibles, con demanda poco elástica, lo terminan pagando sobre todo los consumidores, y un impuesto a un bien con oferta rígida, como la tierra, lo paga el propietario.</p>`;
        return;
      }
      outs([["hgT", 0], ["hgX", 2], ["hgY", 2], ["hgE", 2], ["hgAX", 2], ["hgAY", 2]]);
      const q = { sX: val("hgX"), sY: val("hgY"), eps: val("hgE"), aX: val("hgAX"), aY: val("hgAY"), b: 0.5, K: 100, L: 100, tau: val("hgT") / 100 }, r = E.harberger(q);
      if (r.err) return rechazo("icTiles", "icMsg", ["icChart"], r.err);
      $("icEq").innerHTML = "Dos sectores con capital y trabajo móviles entre ellos e impuesto al capital del sector X; se resuelve el equilibrio general con el salario como numerario";
      const z0 = r.s0, z1 = r.s1;
      $("icTiles").innerHTML = [tile("Parte de la carga sobre el capital", r.shK != null ? nf(r.shK, 1) + "%" : "–", "Sobre el trabajo: " + (r.shL != null ? nf(r.shL, 1) + "%" : "–"), true), tile("Renta del capital relativa al salario", sg(r.dRW, 1) + "%", "El capital de todos los sectores pierde, no solo el gravado"), tile("Capital en el sector gravado", sg(r.dKX, 1) + "%", "Producción de X " + sg(r.dQX, 1) + "%"), tile("Exceso de carga", nf(r.eb, 2), "Pérdida total menos recaudación (" + nf(z1.revR, 2) + "), en términos reales")].join("");
      chart("icChart", { type: "bar", data: { labels: ["Ingreso real del trabajo", "Ingreso real del capital", "Recaudación", "Exceso de carga"], datasets: [ds("Cambio respecto de la situación sin impuesto", [z1.wL - z0.wL, z1.rK - z0.rK, z1.revR, -r.eb], 0)] }, options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "Unidades de consumo" } } } } });
      $("icMsg").innerHTML = `<p class="msg">Harberger (1962) mostró que un impuesto al capital de un solo sector se traslada a todo el capital de la economía: el capital sale del sector gravado, baja su rendimiento en el otro y todos los dueños del capital pierden. El trabajo puede ganar o perder según qué sector usa capital en forma más intensiva y cuánto se pueden sustituir los factores y los bienes. Con todas las elasticidades iguales a 1, el capital carga con casi todo el impuesto. Es la base para discutir quién paga el impuesto a las sociedades.</p>`;
    }
    on("#mod-inc input, #mod-inc select", icRun);

    /* ---------- Exceso de carga ---------- */
    function xcRun() {
      outs([["xcD", 2], ["xcS", 2], ["xcT", 0]]);
      const r = E.excesoCarga({ eD: val("xcD"), eS: val("xcS") });
      if (r.err) return rechazo("xcTiles", "xcMsg", ["xcC1", "xcC2"], r.err);
      const t = val("xcT") / 100, z = r.at(t), ts = grid(0, Math.min(1, r.tMax * 0.999), 100);
      $("xcTiles").innerHTML = [tile("Recaudación", nf(z.R, 2), z.sinMercado ? "La alícuota elegida (" + nf(z.pedida * 100, 0) + "%) supera la de " + nf(r.tMax * 100, 2) + "%, con la que el mercado desaparece" : "Sobre un mercado inicial de 100", true), tile("Pérdida irrecuperable", nf(z.D, 2), z.razon != null ? nf(z.razon * 100, 1) + "% de lo recaudado" : "Sin recaudación: la razón con lo recaudado no está definida"), tile("Costo marginal de recaudar un peso más", z.R > 0 && isFinite(z.meb) && z.meb >= 0 ? nf(z.meb * 100, 1) + " centavos" : "Más allá del máximo de recaudación", "De pérdida adicional por peso adicional"), tile("Alícuota que maximiza la recaudación", r.tLaffer <= 1 ? nf(r.tLaffer * 100, 0) + "%" : "Más de 100%", "Duplicar la alícuota cuadruplica la pérdida")].join("");
      chart("xcC1", { type: "line", data: { labels: ts.map(x => nf(x * 100, 0)), datasets: [ds("Recaudación", ts.map(x => r.at(x).R), 0, { tension: 0, pointRadius: 0 }), ds("Pérdida irrecuperable", ts.map(x => r.at(x).D), 1, { tension: 0, pointRadius: 0 })] }, options: { scales: { x: { title: { display: true, text: "Alícuota (%)" }, ticks: { maxTicksLimit: 11 } }, y: { title: { display: true, text: "Unidades monetarias" } } } } });
      const tm = ts.filter(x => x < r.tLaffer * 0.97);
      chart("xcC2", { type: "line", data: { labels: tm.map(x => nf(x * 100, 0)), datasets: [ds("Pérdida adicional por peso adicional recaudado", tm.map(x => r.at(x).meb), 2, { tension: 0, pointRadius: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "Alícuota (%)" }, ticks: { maxTicksLimit: 11 } }, y: { min: 0, suggestedMax: 2, title: { display: true, text: "Pesos de pérdida por peso" } } } } });
      $("xcMsg").innerHTML = `<p class="msg">La pérdida irrecuperable crece con el cuadrado de la alícuota y con las elasticidades: muchos impuestos chicos sobre bases amplias distorsionan menos que pocos impuestos altos sobre bases angostas. El costo marginal de recaudar sube rápido a medida que la alícuota se acerca al máximo de la curva de Laffer, y eso es lo que hay que comparar con el beneficio del gasto que se financia.</p>`;
    }
    on("#mod-exc input", xcRun);

    /* ---------- Ramsey ---------- */
    function rmRun() {
      outs([["rmE1", 2], ["rmE2", 2], ["rmE3", 2], ["rmR", 0]]);
      const eps = [val("rmE1"), val("rmE2"), val("rmE3")], r = E.ramseyTax({ eps, A: [100, 100, 100], R: 3 * val("rmR") });
      if (r.err) return rechazo("rmTiles", "rmMsg", ["rmC1", "rmC2"], r.err);
      const L = ["Alimentos", "Indumentaria", "Esparcimiento"];
      $("rmTiles").innerHTML = [tile("Alícuotas de Ramsey", r.tR.map((t, i) => L[i] + " " + nf(t * 100, 1) + "%").join(" · "), "Más alta donde la demanda es menos elástica", true), tile("Alícuota uniforme equivalente", r.tU != null ? nf(r.tU * 100, 1) + "%" : "–", "Recauda lo mismo"), tile("Pérdida con Ramsey", nf(r.dwlR, 2), r.dwlU != null ? "Con alícuota uniforme: " + nf(r.dwlU, 2) + " (" + sg((r.dwlU / r.dwlR - 1) * 100, 0) + "%)" : ""), tile("Pérdida marginal por peso", nf(r.marg[0] * 100, 2) + " centavos", "Igual en los tres bienes, que es la condición de óptimo")].join("");
      chart("rmC1", { type: "bar", data: { labels: L, datasets: [ds("Ramsey", r.tR.map(t => t * 100), 0), ds("Uniforme", r.tU != null ? [0, 1, 2].map(() => r.tU * 100) : [], 1)] }, options: { scales: { y: { title: { display: true, text: "Alícuota (%)" } } } } });
      chart("rmC2", { type: "bar", data: { labels: L, datasets: [ds("Ramsey", r.gR.map(g => g.dwl), 0), ds("Uniforme", r.gU ? r.gU.map(g => g.dwl) : [], 1)] }, options: { scales: { y: { title: { display: true, text: "Pérdida irrecuperable" } } } } });
      $("rmMsg").innerHTML = `<p class="msg">Para recaudar con la menor pérdida de eficiencia hay que gravar más los bienes cuya demanda reacciona menos, porque ahí el impuesto distorsiona poco las decisiones (Ramsey, 1927). El problema es de equidad: los bienes de demanda inelástica suelen ser necesidades, como los alimentos, que pesan más en el gasto de los hogares pobres. Diamond y Mirrlees (1971) agregan las ponderaciones distributivas, y por eso en la práctica se combinan alícuotas reducidas para la canasta básica con transferencias focalizadas.</p>`;
    }
    on("#mod-rms input", rmRun);

    /* ---------- Oates ---------- */
    function otRun() {
      outs([["oaT1", 2], ["oaT2", 2], ["oaS2", 2], ["oaE2", 2]]);
      const q = { t1: val("oaT1"), t2: val("oaT2"), c: 1, s: val("oaS2"), e: val("oaE2") }, r = E.oates(q);
      if (r.err) return rechazo("otTiles", "otMsg", ["otC1", "otC2"], r.err);
      $("otTiles").innerHTML = [tile("Conviene", r.gana === "descentralización" ? "Descentralizar" : "Centralizar", "Diferencia de bienestar " + sg(r.dif, 3), true), tile("Provisión descentralizada", nf(r.dec[0], 2) + " y " + nf(r.dec[1], 2), "Cada provincia provee lo que prefiere"), tile("Provisión central uniforme", nf(r.Gc, 2) + " en las dos", "Internaliza el derrame y aprovecha la escala"), tile("Distancia al óptimo", "Descentralizado " + nf(r.Wo - r.Wd, 3) + " · Central " + nf(r.Wo - r.Wc, 3), "Óptimo diferenciado con derrame internalizado")].join("");
      chart("otC1", { type: "bar", data: { labels: ["Provincia 1", "Provincia 2"], datasets: [ds("Descentralizado", r.dec, 0), ds("Central uniforme", [r.Gc, r.Gc], 1), ds("Óptimo", r.opt, 3)] }, options: { scales: { y: { title: { display: true, text: "Cantidad del bien público" } } } } });
      const tot = q.t1 + q.t2, xs = grid(0.1, 0.9, 40), ratio = x => (1 - x) / x;
      chart("otC2", { type: "line", data: { labels: xs.map(x => nf(ratio(x), 2)), datasets: [ds("Bienestar descentralizado menos central", xs.map(x => E.oates({ ...q, t1: tot * x, t2: tot * (1 - x) }).dif), 0, { tension: 0, pointRadius: 0 }), ds("Cero", xs.map(() => 0), 5, { borderDash: [5, 4], pointRadius: 0 })] }, options: { scales: { x: { title: { display: true, text: "Preferencia de la provincia 2 sobre la de la 1" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "Diferencia de bienestar" } } } } });
      $("otMsg").innerHTML = `<p class="msg">Sin derrames ni economías de escala, que cada gobierno local provea lo que prefieren sus habitantes es al menos tan bueno como una provisión uniforme, y mejor cuanto más distintas son las preferencias (Oates, 1972). Los derrames a otras jurisdicciones y las economías de escala juegan a favor de centralizar. El modelo no incluye la movilidad de las personas entre jurisdicciones (Tiebout, 1956) ni los problemas de financiamiento: en la Argentina, las provincias gastan mucho más de lo que recaudan y dependen de la coparticipación, lo que debilita el vínculo entre lo que se paga y lo que se recibe.</p>`;
    }
    on("#mod-oat input", otRun);

    /* ---------- Restricción intertemporal ---------- */
    const ibDatos = () => { const D = E.DEUDA, rp = SR.S.rprimp; let k = rp ? rp.v.length - 1 : -1; while (k >= 0 && rp.v[k] == null) k--; return { d: D && D.pct, s: k >= 0 ? rp.v[k] : null, ts: k >= 0 ? E.labQ(SR.idx[k]) : null, td: D ? E.lab(D.t) : null }; };
    $("ibDat").addEventListener("click", () => { const z = ibDatos(); if (z.d != null) $("ibD").value = Math.round(z.d); if (z.s != null) $("ibS").value = Math.round(z.s * 10) / 10; ibRun(); });
    function ibRun() {
      outs([["ibD", 0], ["ibR", 2], ["ibG", 2], ["ibS", 1], ["ibN", 0]]);
      const z = ibDatos(); $("ibNote").textContent = z.d != null ? `Últimos datos: deuda bruta de la Administración Central cerca de ${nf(z.d, 0)}% del PIB (${z.td}) y superávit primario de ${nf(z.s, 2)}% del PIB en los 12 meses a ${z.ts}. Las tasas y el crecimiento los elegís vos.` : "";
      const q = { d0: val("ibD"), r: val("ibR"), g: val("ibG"), s: val("ibS"), H: 30, N: val("ibN") }, r = E.ibc(q);
      if (r.err) return rechazo("ibTiles", "ibMsg", ["ibChart"], r.err);
      const rg = r.regimen === "mayor", ig = r.regimen === "igual";
      $("ibTiles").innerHTML = [tile("Superávit primario que estabiliza la deuda", sg(r.sStar, 2) + "% del PIB", rg ? "Con r > g es también el mínimo para ser solvente" : ig ? "Con r = g la deuda se mantiene con superávit cero y crece con cualquier déficit" : "Con r < g la deuda se estabiliza incluso con déficit", true), tile("Brecha con el superávit actual", sg(q.s - r.sStar, 2) + " pp", r.solvente ? "Alcanza" : ig ? "No alcanza: con r = g un déficit permanente sube la deuda año tras año" : "No alcanza: la deuda crece sin límite"), tile("Deuda en 30 años con el superávit actual", nf(r.dH, 1) + "% del PIB", rg ? "Valor presente de los superávits: " + (isFinite(r.pv) ? nf(r.pv, 1) + "% del PIB" : "–") : ig ? (q.s < 0 ? "Sube " + nf(-q.s, 1) + " puntos del PIB por año" : q.s > 0 ? "Baja " + nf(q.s, 1) + " puntos del PIB por año" : "Se mantiene constante") : r.lim != null ? "Converge a " + nf(r.lim, 1) + "% del PIB" : ""), tile("Si el ajuste tarda " + nf(q.N, 0) + " años", Number.isFinite(r.S) ? sg(r.S, 2) + "% del PIB" : "–", "Superávit necesario después, porque la deuda crece mientras tanto")].join("");
      const L = Array.from({ length: q.H + 1 }, (_, t) => t);
      chart("ibChart", { type: "line", data: { labels: L, datasets: [ds("Con el superávit actual", r.cur, 1, { tension: 0, pointRadius: 0 }), ds("Con el superávit que estabiliza", r.est, 0, { tension: 0, pointRadius: 0 }), ds("Con ajuste gradual en " + nf(q.N, 0) + " años", r.gradual, 3, { tension: 0, pointRadius: 0, borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Años" } }, y: { title: { display: true, text: "Deuda, % del PIB" } } } } });
      $("ibMsg").innerHTML = `<p class="msg">El sector público es solvente si el valor presente de sus superávits primarios futuros alcanza para pagar la deuda actual. Si la tasa de interés real supera al crecimiento, cada año sin el superávit suficiente agranda la deuda y el ajuste necesario. Si el crecimiento supera a la tasa, la deuda en proporción del PIB baja sola, pero esa situación puede revertirse rápido, como pasó en la Argentina cuando se cortó el acceso al crédito. El modelo no incluye el señoreaje, la deuda en moneda extranjera (que sube con cada devaluación) ni la prima de riesgo que depende de la propia deuda; para escenarios con esos elementos está la vista de sostenibilidad de la deuda del Observatorio.</p>`;
    }
    on("#mod-ibc input", ibRun);

    Object.assign(A.MODR, { samu: saRun, lind: liRun, pig: pgRun, coa: coRun, mon: moRun, inc: icRun, exc: xcRun, rms: rmRun, oat: otRun, ibc: ibRun });
    if (A.route) A.route();
  };

  /* ======================================================================================================================
     biblioteca · fichas de la biblioteca de modelos y sostenibilidad de la deuda en capas · antes app16.js (punto 5)
     ====================================================================================================================== */
  ETAPAS.biblioteca = function (c) {
    const { A, $, E, SR, esc, norm } = c;
      const F = { // pregunta que responde, autores y naturaleza: real (parte de datos observados), supuesto (calibrado con supuestos) o teórico (parámetros elegidos)
        sim: ["¿Qué pasa con la inflación, la actividad y las cuentas públicas ante un cambio de política, partiendo del escenario del REM?", "Mecanismos calibrados con estimaciones de la plataforma", "supuesto"],
        deu: ["¿La deuda pública se estabiliza con este resultado primario, crecimiento, tasas y tipo de cambio real?", "Dinámica de la deuda con abanico estocástico (FMI)", "supuesto"],
        pf: ["¿Cómo se arma una cartera eficiente y qué rendimiento exige el mercado según su riesgo?", "Markowitz; Sharpe; Lintner", "supuesto"], dd: ["¿Cuándo una corrida bancaria es un equilibrio posible?", "Diamond y Dybvig", "teorico"], st: ["¿Cuánto capital pierde un banco ante shocks de tasa, tipo de cambio y crédito?", "Prueba de estrés de balance", "teorico"],
        mer: ["¿Cómo cambian precio y cantidad de un mercado ante shocks de oferta, demanda o impuestos?", "Oferta y demanda parcial", "teorico"], cou: ["¿Cuánto produce y cobra un monopolio frente a empresas que compiten en cantidades?", "Cournot", "teorico"], olig: ["¿Qué cambia si una empresa lidera, si compiten en precios o si coluden?", "Stackelberg; Bertrand", "teorico"],
        islm: ["¿Cómo se determinan producto y tasa de interés con política fiscal y monetaria?", "Hicks; Hansen", "teorico"], oada: ["¿Cómo responden producto y precios a shocks de oferta y de demanda?", "Oferta y demanda agregadas", "teorico"], tri: ["¿Cómo reacciona el banco central a la inflación y qué costo tiene desinflar?", "Carlin y Soskice", "supuesto"], dsge: ["¿Cómo se propagan los shocks con expectativas racionales y precios rígidos?", "Galí; Woodford", "teorico"], cag: ["¿Cuánta inflación genera financiar el déficit con emisión?", "Cagan; Sargent y Wallace", "supuesto"],
        mf: ["¿Qué política es eficaz con tipo de cambio fijo o flexible y movilidad de capitales?", "Mundell; Fleming", "teorico"], ml: ["¿Una devaluación mejora la balanza comercial?", "Marshall; Lerner", "supuesto"], dorn: ["¿Por qué el tipo de cambio sobrerreacciona a un shock monetario?", "Dornbusch", "teorico"], kru: ["¿Cuándo se agotan las reservas y colapsa un tipo de cambio fijo?", "Krugman; Flood y Garber", "supuesto"], ca: ["¿Qué ocurre cuando se corta el financiamiento externo?", "Calvo", "teorico"], dep: ["¿Por qué la restricción externa genera ciclos de crecimiento y crisis?", "Diamand; Braun y Joy", "supuesto"],
        ric: ["¿Por qué conviene comerciar aun siendo menos productivo en todo?", "Ricardo", "teorico"], ho: ["¿Qué exporta un país según sus factores y a quién beneficia el comercio?", "Heckscher; Ohlin", "teorico"], fe: ["¿Quién gana y quién pierde con el comercio en el corto plazo?", "Viner; Jones", "teorico"], est: ["¿Cómo se determinan los términos de intercambio?", "Modelo estándar de comercio", "teorico"], ntc: ["¿Por qué comercian países parecidos?", "Krugman", "teorico"], mel: ["¿Por qué solo las empresas más productivas exportan?", "Melitz", "teorico"],
        sol: ["¿Qué determina el ingreso por habitante de largo plazo?", "Solow; Swan", "teorico"], ram: ["¿Cuánto ahorrar si los hogares optimizan en el tiempo?", "Ramsey; Cass; Koopmans", "teorico"],
        samu: ["¿Cuánto bien público es eficiente proveer?", "Samuelson", "teorico"], lind: ["¿Cómo repartir el costo de un bien público según la disposición a pagar?", "Lindahl", "teorico"], pig: ["¿Qué impuesto corrige una externalidad?", "Pigou", "teorico"], coa: ["¿Cuándo la negociación privada resuelve una externalidad?", "Coase", "teorico"], mon: ["¿Cómo regular un monopolio natural?", "Regulación de tarifas", "teorico"],
        inc: ["¿Quién paga realmente un impuesto?", "Incidencia impositiva", "teorico"], exc: ["¿Cuánta eficiencia se pierde por un impuesto?", "Harberger", "teorico"], rms: ["¿Cómo gravar bienes para recaudar con la menor distorsión?", "Ramsey", "teorico"], oat: ["¿Qué nivel de gobierno debe proveer cada bien?", "Oates", "teorico"], ibc: ["¿Qué superávits futuros exige la deuda actual?", "Restricción intertemporal", "supuesto"], tph: ["¿Cuánto bajaría la pobreza con una transferencia a los hogares?", "Microsimulación con la EPH", "supuesto"]
      };
      A.FICHAS_MODELOS = F;   // v42 (auditoría H12): el buscador global usa autores y preguntas como alias
      const NAT = { real: ["Datos observados", "real"], supuesto: ["Datos y supuestos", "supuesto"], teorico: ["Teórico: parámetros elegidos", "teorico"] };
      const grp = $("modGrp"), sub = $("modSub"), G = Object.fromEntries([...grp.querySelectorAll("button")].map(b => [b.dataset.g, b.textContent]));
      const M = [...sub.querySelectorAll("button[data-v]")].map(b => ({ v: b.dataset.v, g: b.dataset.g, t: b.textContent, f: F[b.dataset.v] || ["", "", "teorico"] }));
      const lib = document.createElement("div"); lib.className = "exbar"; lib.id = "modLib";
      lib.innerHTML = `<label class="grow">Buscar en la biblioteca (tema, autor o modelo)<input type="search" id="modQ" placeholder="Por ejemplo: deuda, Dornbusch, comercio" autocomplete="off"></label><label class="grow">Modelo<select id="modSel"></select></label>`;
      grp.before(lib); grp.hidden = true; sub.hidden = true;
      const ficha = document.createElement("div"); ficha.className = "ficha"; ficha.id = "modFicha"; lib.after(ficha);
      const pintarSel = () => {
        const t = norm($("modQ").value).split(/\s+/).filter(Boolean), cur = $("modSel").value || (sub.querySelector('[aria-pressed="true"]') || {}).dataset?.v || "sim";
        const ok = m => t.every(w => norm(m.t + " " + G[m.g] + " " + m.f[0] + " " + m.f[1]).includes(w)), por = new Map();
        M.forEach(m => { if (!por.has(m.g)) por.set(m.g, []); por.get(m.g).push(m); });
        $("modSel").innerHTML = [...por].map(([g, l]) => `<optgroup label="${esc(G[g])}">` + l.map(m => `<option value="${m.v}">${esc(m.t)}</option>`).join("") + "</optgroup>").join("");
        $("modSel").value = cur;
      };
      const pintarFicha = v => { const m = M.find(x => x.v === v); if (!m) return; const n = NAT[m.f[2]];
        ficha.innerHTML = `<p><span class="et">${esc(G[m.g])}</span><span class="sello ${n[1]}">${esc(n[0])}</span></p><p><b>Pregunta:</b> ${esc(m.f[0])}</p><div class="modelo-pasos">${m.v==="sim"?'<span><b>1. Datos de referencia</b><small>REM del BCRA y traspaso estimado</small></span><span><b>2. Supuestos</b><small>Shock y parámetros editables</small></span><span><b>3. Resultado</b><small>Simulación condicional, no pronóstico</small></span>':m.v==="tph"?'<span><b>1. Datos de referencia</b><small>Hogares de la EPH y canastas regionales del INDEC</small></span><span><b>2. Supuestos</b><small>Monto y población que recibe la transferencia</small></span><span><b>3. Resultado</b><small>Pobreza e indigencia simuladas, no observadas</small></span>':m.v==="deu"?'<span><b>Datos iniciales</b><small>Deuda publicada y resultado fiscal calculado (ver período y calidad)</small></span><span><b>Supuestos</b><small>Trayectoria de tasas y crecimiento</small></span><span><b>Resultado</b><small>Proyección condicional</small></span>':(A.PASOS_MODELO&&A.PASOS_MODELO[m.v])?A.PASOS_MODELO[m.v].map(([t,d])=>`<span><b>${esc(t)}</b><small>${esc(d)}</small></span>`).join(""):'<span><b>Parámetros teóricos</b><small>Valores elegidos por el usuario</small></span><span><b>Resultado del modelo</b><small>No es una observación de Argentina</small></span>'}</div>${m.f[1] ? `<details><summary class="small">Referencia metodológica</summary><p class="small mute">${esc(m.f[1])}</p></details>` : ""}`; };
      // v54: trabajos que desarrollan el modelo, al pie de su ficha
      const REFS = window.REFERENCIAS_MODELOS || {};
      const conRefs = pintarFicha, refsHTML = v => (REFS[v] && REFS[v].length) ? `<div class="modelo-refs"><p><b>Referencias</b></p><ul>${REFS[v].map(r => `<li>${esc(r[1])}</li>`).join("")}</ul></div>` : "";
      const pintarFicha2 = v => { conRefs(v); ficha.insertAdjacentHTML("beforeend", refsHTML(v)); };
      const abrir = v => { const m = M.find(x => x.v === v); if (!m) return; const gb = grp.querySelector(`[data-g="${m.g}"]`); if (gb.getAttribute("aria-pressed") !== "true") gb.click(); const b = sub.querySelector(`[data-v="${v}"]`); if (b.getAttribute("aria-pressed") !== "true") b.click(); $("modSel").value = v; pintarFicha2(v); };
      A.abrirModelo = (v, desdeRuta=false) => { if(desdeRuta){ abrir(v); A.MODS.modelos(); } else { location.hash = "#modelos/"+v; if (location.hash === "#modelos/"+v) setTimeout(() => abrir(v), 0); } };
      E.sugerencias($("modQ"),()=>M.map(m=>({key:m.v,nombre:m.t,categoria:G[m.g],alias:m.f[1]+" "+m.f[0]+(m.v==="islm"?" ISLM IS LM":""),detalle:G[m.g]+" · "+NAT[m.f[2]][0]})),m=>abrir(m.key));
      $("modSel").addEventListener("change", () => abrir($("modSel").value));
      sub.addEventListener("click", () => setTimeout(() => { const b = sub.querySelector('[aria-pressed="true"]'); if (b) { if ($("modSel").value !== b.dataset.v) pintarSel(); $("modSel").value = b.dataset.v; pintarFicha2(b.dataset.v); } }, 0));
      pintarSel(); pintarFicha2($("modSel").value);

      // Sostenibilidad de la deuda: punto de partida observado separado de los supuestos; el resultado primario sale de los datos
      const S = SR.S, lastv = k => { const v = S[k] && S[k].v; if (!v) return null; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { v: v[i], t: SR.idx[i] }; return null; };
      const ctl = $("obsDeu").querySelector(".ctl"), lab = id => $(id).closest("label"), rp = lastv("rprimp");
      if (rp) { $("dbPb").step = "0.01"; $("dbPb").value = String(Math.round(rp.v * 100) / 100); $("dbPb").defaultValue = $("dbPb").value; }
      // v42 (auditoría M02): una sola fecha de partida. La deuda inicial sale del mismo dato que usa el resto de la plataforma
      // (deuda bruta de la Administración Central en dólares sobre el PIB en dólares de los cuatro trimestres a esa fecha).
      const DD = E.DEUDA, nm = v => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(v);
      if (DD && Number.isFinite(DD.pct)) { $("dbD").step = "0.01"; $("dbD").value = String(Math.round(DD.pct * 100) / 100); $("dbD").defaultValue = $("dbD").value; }
      const corte = DD && Number.isFinite(DD.pct) ? `Deuda bruta de la Administración Central a ${esc(E.lab(DD.t))}: US$ ${nm(DD.usd)} millones sobre un PIB de US$ ${nm(DD.pibusd)} millones en los cuatro trimestres a esa fecha (Secretaría de Finanzas e INDEC)` : "Deuda bruta de la Administración Central a marzo de 2026 (Secretaría de Finanzas)";
      const obs = document.createElement("div"); obs.className = "ficha";
      obs.innerHTML = `<p class="small" style="margin:0 0 4px"><b>Punto de partida observado</b></p><p class="small mute" style="margin:0 0 6px">${corte}${rp ? " y resultado primario de los 12 meses a " + esc(E.labQ(rp.t)) + " (Secretaría de Hacienda, base caja)" : ""}. Se pueden mover para explorar, pero el valor inicial es el dato.</p>`;
      obs.appendChild(lab("dbD")); obs.appendChild(lab("dbPb"));
      ctl.querySelector("p.note").after(obs);
      const sup = document.createElement("p"); sup.className = "small"; sup.style.margin = "8px 0 0"; sup.innerHTML = "<b>Supuestos</b> <span class=\"mute\">(ilustrativos, ajustables)</span>"; obs.after(sup);
      const aviso = $("mod-deu").querySelector("p.msg"); if (aviso) aviso.textContent = "Proyección condicional: parte de la deuda y el resultado primario observados y aplica los supuestos de la izquierda. El escenario base es la trayectoria con esos supuestos, no una serie observada ni un pronóstico. Las bandas salen de shocks normales independientes y no incluyen el riesgo de una reestructuración.";
      const nota = ctl.querySelector("p.note"); if (nota) nota.textContent = "Dinámica de la deuda pública sobre el PIB, con una parte en moneda extranjera.";
      // Simulador de políticas: escenario de referencia con su fecha (UX-44)
      const op = $("siBaseRem"); if (op && A.REMB) op.textContent = "Escenario de referencia: REM de " + A.REMB.enc;
  };

  /* ======================================================================================================================
     calibracion · modelos calibrados con parámetros de Argentina · antes app22.js (archivo entero)
   v37 (Etapa 7) · Modelos de Simulación con parámetros de Argentina.
      Cada modelo calibrado muestra un selector «De manual / Argentina». En «Argentina» los parámetros salen de las
      estimaciones de calibracion.js y cada uno indica de dónde viene; si la persona mueve uno, pasa a figurar como
      supuesto propio. «De manual» devuelve los valores, rangos y pasos originales.
     ====================================================================================================================== */
  ETAPAS.calibracion = function () {
    "use strict";
    const A = window.APP; if (!A || !A.E || !A.E.calib) return;
    const { E, SR, $, nf, sg, esc, tile, ds } = A, K = E.calib;
    const css = document.createElement("style");
    css.textContent = ".calib{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 12px;background:var(--card)}.calib b{display:block;margin-bottom:6px}" +
      ".calib-sw{display:flex;gap:6px;margin:0 0 6px}.calib-sw button{flex:1;padding:6px 8px;border-radius:8px;border:1px solid var(--line);background:transparent;cursor:pointer;font:inherit;font-size:13px}" +
      ".calib-sw button[aria-pressed=true]{background:var(--brand,#1d3a5f);color:#fff;border-color:transparent}.calib-fuente{margin:-4px 0 10px;font-size:12px;color:var(--mute)}.calib-fuente.propio{color:var(--warn,#9a5b00)}" +
      ".calib select{width:100%;margin-top:4px}";
    document.head.append(css);
    A.CALIB = A.CALIB || {};
    const num = (v, d = 2) => nf(v, d);

    function calibrar(k, cfg) {
      const cont = $("mod-" + k); if (!cont) return null;
      const ctl = cont.querySelector(".ctl"), ids = Object.keys(cfg.params);
      const box = document.createElement("div"); box.className = "calib"; box.id = "calib-" + k;
      box.innerHTML = `<b>Parámetros</b><div class="calib-sw" role="group" aria-label="Origen de los parámetros"><button type="button" data-m="manual" aria-pressed="false">De manual</button><button type="button" data-m="arg" aria-pressed="false">Argentina</button></div><p class="small mute calib-nota" style="margin:0"></p><div class="calib-extra"></div>`;
      ctl.insertBefore(box, ctl.children[1] || null);
      const orig = {}, fuente = {};
      for (const id of ids) {
        const el = $(id); orig[id] = { v: el.getAttribute("value"), min: el.min, max: el.max, step: el.step, lab: cfg.etiquetas && cfg.etiquetas[id] ? el.closest("label").firstChild.textContent : null };
        const p = document.createElement("p"); p.className = "calib-fuente"; p.hidden = true; el.closest("label").after(p); fuente[id] = p;
      }
      const sel = cfg.selects || {}, origSel = {}; for (const id of Object.keys(sel)) origSel[id] = $(id).value;
      const st = { modo: "manual", est: null };
      A.CALIB[k] = st;
      const correr = () => { A.MODR[k](); if (cfg.extra) cfg.extra(st); };
      const marcarPropios = () => {
        if (st.modo !== "arg" || !st.vals) return;
        for (const id of ids) { const v = st.vals[id]; if (!v || v[0] == null) continue; const el = $(id), dif = Math.abs(+el.value - v[0]) > Math.max(1e-9, Math.abs(v[0]) * 0.005, (+orig[id].step || 0) / 2);
          fuente[id].className = "calib-fuente" + (dif ? " propio" : ""); fuente[id].textContent = dif ? "Supuesto tuyo · el estimado es " + num(v[0], v[2] ?? 2) : v[1]; }
      };
      function aplicar(modo) {
        box.querySelectorAll("[data-m]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.m === modo)));
        if (modo === "arg") {
          const est = cfg.estimar();
          if (est && typeof est.then === "function") { box.querySelector(".calib-nota").textContent = "Cargando los datos de mercado…"; est.then(() => aplicar("arg"), e => { aplicar("manual"); box.querySelector(".calib-nota").textContent = "No se pudieron cargar los datos de mercado (" + e.message + "). Quedan los valores de manual."; }); return; }
          if (est.err) { aplicar("manual"); box.querySelector(".calib-nota").textContent = "No se pudieron estimar los parámetros: " + est.err + " Quedan los valores de manual."; return; }
          st.est = est; st.vals = cfg.valores(est);
          for (const id of ids) {
            const el = $(id), v = st.vals[id];
            if (!v || v[0] == null) { fuente[id].hidden = false; fuente[id].textContent = (v && v[1]) || "Sin dato: queda el valor de manual."; continue; }
            el.step = "any"; el.min = String(Math.min(+orig[id].min, Math.floor(v[0] * 1.2 - 1))); el.max = String(Math.max(+orig[id].max, Math.ceil(v[0] * 1.2 + 1)));
            if (cfg.limites && cfg.limites[id]) { const [lo, hi] = cfg.limites[id]; if (lo != null) el.min = String(Math.max(lo, +el.min)); if (hi != null) el.max = String(Math.min(hi, +el.max)); }
            el.value = String(v[0]); fuente[id].hidden = false; fuente[id].textContent = v[1];
            if (cfg.etiquetas && cfg.etiquetas[id]) el.closest("label").firstChild.textContent = cfg.etiquetas[id] + " ";
          }
          for (const [id, v] of Object.entries(sel)) $(id).value = v;
          box.querySelector(".calib-nota").textContent = cfg.nota(est);
        } else {
          st.est = null; st.vals = null;
          for (const id of ids) { const el = $(id), o = orig[id]; el.min = o.min; el.max = o.max; el.step = o.step; el.value = o.v; fuente[id].hidden = true; if (o.lab != null) el.closest("label").firstChild.textContent = o.lab; }
          for (const [id, v] of Object.entries(origSel)) $(id).value = v;
          box.querySelector(".calib-nota").textContent = "Valores ilustrativos de manual, elegidos para mostrar el mecanismo.";
        }
        st.modo = modo; if (cfg.alCambiarModo) cfg.alCambiarModo(st); correr(); marcarPropios();
      }
      box.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => aplicar(b.dataset.m)));
      cont.addEventListener("input", e => { if (box.contains(e.target)) return; if (cfg.extra) cfg.extra(st); marcarPropios(); });
      cont.addEventListener("change", e => { if (box.contains(e.target)) return; if (cfg.extra) cfg.extra(st); });
      const run0 = A.MODR[k]; let primera = true;
      A.MODR[k] = () => { if (primera) { primera = false; aplicar(cfg.inicial || "arg"); return; } run0(); if (cfg.extra) cfg.extra(st); };
      return { st, aplicar, box, run0 };
    }

    /* ---------- Señoreaje e inflación ---------- */
    const cag = calibrar("cag", {
      params: { cgK: 1, cgA: 1, cgG: 1, cgD: 1 },
      estimar: () => K.cagan(SR),
      valores: c => ({ cgK: [c.kap, `Estimada: ln(base/PIB) contra la inflación, ${c.n} trimestres de ${c.desde} a ${c.hasta}.`, 1],
        cgA: [c.alpha, `Estimada en la misma regresión, con la inflación en tasa continua (error estándar ${num(c.alphaSe, 2)}${c.alphaHac != null ? "; robusto a autocorrelación, " + num(c.alphaHac, 2) : ""}).${c.sens && c.sens.length === 2 && c.sens.every(v => v != null) ? ` Sensible a la muestra: sin los primeros 8 trimestres da ${num(c.sens[0], 2)} y sin los últimos 8, ${num(c.sens[1], 2)}.` : ""}`, 2],
        cgG: [c.g, `Crecimiento promedio del PIB real desde ${c.gDesde}.`, 1],
        cgD: [c.d, `Señoreaje observado: suba de la base monetaria en los 12 meses a ${c.tSen}, sobre el PIB. Se usa como el déficit a financiar, pero no es el déficit monetizado: con crecimiento y demanda de dinero cambiantes, la suba de la base no lo identifica.`, 2] }),
      nota: c => `Parámetros estimados con la base monetaria, el PIB y el IPC de la plataforma. La inflación observada (${num(c.infObs, 1)}% interanual a ${c.tInf}) se marca en el gráfico para comparar.`,
      limites: { cgA: [0.05, null], cgK: [0.5, null], cgG: [-5, null], cgD: [0, null] },
      extra: st => {
        if (st.modo !== "arg" || !st.est) return;
        const c = st.est, p = { kap: +$("cgK").value / 100, alpha: +$("cgA").value, g: +$("cgG").value / 100, d: +$("cgD").value / 100 }, r = E.cagan(p);
        if (!$("cgTiles").querySelector("[data-obs]")) $("cgTiles").insertAdjacentHTML("beforeend", tile("Inflación observada", num(c.infObs, 1) + "%", "Interanual a " + c.tInf).replace('class="tile', 'data-obs="1" class="tile'));
        const ch = A.CH && A.CH.cgChart; if (ch && !ch.data.datasets.some(z => z.label && z.label.startsWith("Argentina"))) { ch.data.datasets.push(ds("Argentina: señoreaje e inflación observados", [{ x: c.infObs, y: c.d }], 5, { pointRadius: 8, pointStyle: "star" })); ch.update(); }
        const lo = r.infLo, txt = lo == null ? "Con estos parámetros el señoreaje actual supera el máximo: el modelo no tiene inflación estable que lo financie." :
          `Con el señoreaje actual, el equilibrio de inflación baja del modelo es ${num(lo, 1)}% anual, por debajo de la inflación observada. La diferencia refleja lo que el modelo deja afuera: inercia de precios y salarios, expectativas que tardan en bajar, el traspaso del tipo de cambio y que parte de la suba de la base fue remonetización después de la inflación alta de 2023-2024.`;
        const m = $("cgMsg"); if (m && !m.querySelector("[data-obs]")) m.insertAdjacentHTML("beforeend", `<p class="msg" data-obs="1">${esc(txt)}</p>`);
      }
    });

    /* ---------- Crisis de balanza de pagos ---------- */
    calibrar("kru", {
      params: { krR: 0 },
      estimar: () => K.krugman(SR),
      valores: c => ({ krR: [c.cobertura, `Reservas brutas en pesos al tipo de cambio oficial sobre la base monetaria, ${c.t}.`, 0] }),
      nota: c => `Arranca con la cobertura real de las reservas (${num(c.cobertura, 0)}% de la base a ${c.t}). El ritmo del crédito interno, la sensibilidad de la demanda de dinero y las reservas mínimas son supuestos tuyos. Con reservas brutas por encima de la base, el ataque solo llega si el crédito interno crece rápido y por mucho tiempo.`,
      limites: { krR: [5, 300] }
    });

    /* ---------- Macro de 3 ecuaciones ---------- */
    const META = 5;
    calibrar("tri", {
      params: { csT: 1, csZ: 1 },
      selects: { csS: "meta" },
      etiquetas: { csT: "Inflación de partida (%)", csZ: "Baja de la meta (puntos)" },
      estimar: () => K.tresEcuaciones(SR),
      valores: c => ({ csT: [c.pi0, `Inflación interanual a ${c.tPi}: el modelo arranca como si fuera la meta vigente.`, 1],
        csZ: [Math.max(0.5, c.pi0 - META), `Lleva la inflación a ${nf(META, 0)}%, una meta supuesta: movelo para elegir otra.`, 1] }),
      nota: c => `Desinflación desde la inflación de hoy (${num(c.pi0, 1)}% a ${c.tPi}). Las pendientes de la curva de Phillips, de la demanda y la aversión del banco central siguen siendo ilustrativas.${c.treal != null ? ` La tasa real ex ante de hoy (BADLAR descontada la inflación esperada del REM) es ${num(c.treal, 1)}%.` : ""}`,
      limites: { csT: [1, 80], csZ: [0.5, 80] },
      extra: st => {
        if (st.modo !== "arg" || !st.est || st.est.treal == null || $("csS").value !== "meta") return;
        if (!$("csTiles").querySelector("[data-obs]")) $("csTiles").insertAdjacentHTML("beforeend", tile("Tasa real ex ante hoy", num(st.est.treal, 1) + "%", "BADLAR descontada la inflación esperada (REM), " + st.est.tR).replace('class="tile', 'data-obs="1" class="tile'));
      }
    });

    /* ---------- Devaluación y Marshall-Lerner ---------- */
    const PT = (() => { try { const fin = Math.max(E.mi("2026-09"), E.finDatos(SR, ["infm", "dep"])); const r = E.passThrough(SR, E.mi("2017-02"), fin); return r.err ? null : r; } catch (_) { return null; } })();
    // v42 (auditoría M16): el coeficiente bruto se informa siempre, también cuando la simulación usa 0
    const fSig = (b, se, nombre) => Math.abs(b / se) < 1.96 ? `${nombre}: la estimación (${num(b, 2)}, error estándar ${num(se, 2)}) no es significativa, se usa 0.` : b < 0 ? `${nombre}: la estimación (${num(b, 2)}, error estándar ${num(se, 2)}) tiene el signo contrario al del modelo, se usa 0.` : `${nombre}: ${num(b, 2)} (error estándar ${num(se, 2)}).`;
    calibrar("ml", {
      params: { mjP: 2, mjXs: 2, mjMs: 2, mjXl: 2, mjMl: 2, mjXM: 2 },
      estimar: () => K.comercio(SR),
      valores: c => ({
        mjP: PT ? [Math.min(1, Math.max(0, PT.c12)), "Traspaso acumulado a 12 meses estimado con el IPC y el tipo de cambio (el mismo del Simulador de políticas).", 2] : [null, "Sin estimación del traspaso: queda el valor de manual."],
        mjXs: [c.exS, fSig(c.exSraw, c.exSse, "Variaciones de 3 meses, exportaciones contra tipo de cambio real"), 2],
        mjMs: [c.emS, fSig(c.emSraw, c.emSse, "Variaciones de 3 meses, importaciones contra tipo de cambio real y EMAE"), 2],
        mjXl: [c.exL, fSig(c.exLraw, c.exLse, "Variaciones interanuales, exportaciones contra tipo de cambio real"), 2],
        mjMl: [c.emL, fSig(c.emLraw, c.emLse, "Variaciones interanuales, importaciones contra tipo de cambio real y EMAE"), 2],
        mjXM: [c.xm, `Exportaciones sobre importaciones de los 12 meses a ${c.tXM}.`, 2] }),
      nota: c => `Elasticidades estimadas con las exportaciones e importaciones en dólares, el tipo de cambio real multilateral y el EMAE, de ${c.desde} a ${c.hasta}, con errores robustos a la autocorrelación. Los valores en dólares mezclan cantidades y precios, y el modelo las usa como elasticidades de cantidades: las exportaciones dependen más de los precios internacionales y de las cosechas que del tipo de cambio, y la estimación no incluye la actividad de los socios comerciales.${c.vol ? ` Con los índices de cantidades del INDEC (${c.vol.desde} a ${c.vol.hasta}) las elasticidades interanuales dan ${num(c.vol.x, 2)} para las exportaciones (error ${num(c.vol.xSe, 2)}) y ${num(c.vol.m, 2)} para las importaciones (error ${num(c.vol.mSe, 2)}).` : ""}${c.ml ? ` Condición de Marshall-Lerner con los coeficientes brutos y el saldo actual, (X/M)·εx + εm − 1: ${num(c.ml.c, 2)}, intervalo de 95% de ${num(c.ml.lo, 2)} a ${num(c.ml.hi, 2)} (supone independencia entre las dos estimaciones)${c.ml.lo > 0 ? "; se cumple" : c.ml.hi < 0 ? "; no se cumple" : "; los datos no permiten afirmar si se cumple"}.` : ""} El ajuste entre 3 y 12 meses, la devaluación y la velocidad de ajuste son supuestos tuyos.`,
      limites: { mjP: [0, 1], mjXs: [0, null], mjMs: [0, null], mjXl: [0, null], mjMl: [0, null], mjXM: [0.2, null] }
    });

    /* ---------- Economía dependiente ---------- */
    calibrar("dep", {
      params: { swM: 2, spM: 2, spEx: 2 },
      estimar: () => K.comercio(SR),
      valores: c => ({
        swM: c.mY != null ? [c.ey * c.mY / 100, `Elasticidad ingreso de las importaciones (${num(c.ey, 2)}, error estándar ${num(c.eySe, 2)}) por el peso de las importaciones en el PIB (${num(c.mY, 1)}%).`, 2] : [null, "Sin PIB en dólares: queda el valor de manual."],
        spM: c.insY != null ? [c.insY / 100, `Importaciones de insumos, combustibles, piezas y bienes de capital de los últimos 12 meses sobre el PIB (${c.tPib}).`, 2] : [null, "Sin dato: queda el valor de manual."],
        spEx: [c.exL, fSig(c.exLraw, c.exLse, "Variaciones interanuales, exportaciones contra tipo de cambio real"), 2] }),
      nota: c => `Parámetros de comercio estimados con datos de ${c.desde} a ${c.hasta}. La restricción externa aparece porque las importaciones crecen ${num(c.ey, 1)} veces más rápido que la actividad y las exportaciones casi no responden al tipo de cambio. El resto del ciclo (expansión del gasto, indexación, devaluación) son supuestos tuyos.`,
      limites: { swM: [0.02, 0.9], spM: [0.01, 0.6], spEx: [0, null] }
    });

    /* ---------- Portafolio con activos argentinos ---------- */
    const DEF = ["mep", "panel", "acc:YPFD"];
    const pfCal = calibrar("pf", {
      params: { pfM1: 1, pfS1: 0, pfM2: 1, pfS2: 0, pfM3: 1, pfS3: 0, pfC12: 2, pfC13: 2, pfC23: 2, pfRf: 2 },
      estimar: () => { if (!window.ECO_COT) return A.cargarCot().then(llenarActivos); if (llenarActivos && $("pfA1") && $("pfA1").options.length !== K.activosDisponibles(window.ECO_COT).length) llenarActivos();  /* v44: si las cotizaciones se cargaron antes (al abrir Mercados), la lista de activos se completa igual */ const ks = [1, 2, 3].map(i => $("pfA" + i) ? $("pfA" + i).value : DEF[i - 1]); if (new Set(ks).size < 3) return { err: "Elegí tres activos distintos." }; return K.portafolio(SR, window.ECO_COT, ks, +($("pfVen") ? $("pfVen").value : 0)); },
      valores: c => { const f = "Rendimiento mensual en pesos descontada la inflación, " + c.desde + " a " + c.hasta + " (" + c.n + " meses), anualizado.", o = {};
        [0, 1, 2].forEach(i => { o["pfM" + (i + 1)] = [c.mu[i], c.nombres[i] + ": promedio. " + f, 1]; o["pfS" + (i + 1)] = [c.sd[i], c.nombres[i] + ": desvío estándar anualizado.", 0]; });
        o.pfC12 = [c.cor[0][1], "Correlación histórica en la misma ventana.", 2]; o.pfC13 = [c.cor[0][2], "Correlación histórica en la misma ventana.", 2]; o.pfC23 = [c.cor[1][2], "Correlación histórica en la misma ventana.", 2];
        o.pfRf = [c.rfPf, "Tasa libre de riesgo: rendimiento real promedio del plazo fijo en la ventana (supuesto: movelo si preferís otra). En términos reales el plazo fijo también tiene riesgo, porque la inflación lo vuelve variable.", 2]; return o; },
      nota: c => `Rendimientos reales observados de ${c.desde} a ${c.hasta}. Son historia, no un pronóstico: con pocos años y un período de inflación muy alta al principio, los promedios cambian mucho según la ventana elegida.`,
      limites: { pfC12: [-0.99, 0.99], pfC13: [-0.99, 0.99], pfC23: [-0.99, 0.99], pfS1: [0.5, null], pfS2: [0.5, null], pfS3: [0.5, null] },
      alCambiarModo: st => { const ex = $("calib-pf").querySelector(".calib-extra"); ex.hidden = st.modo !== "arg"; renombrar(st); },
      extra: st => renombrar(st)
    });
    function renombrar(st) {
      const nom = st.modo === "arg" && st.est ? st.est.nombres : ["activo 1", "activo 2", "activo 3"];
      [1, 2, 3].forEach(i => { const l1 = $("pfM" + i).closest("label").firstChild, l2 = $("pfS" + i).closest("label").firstChild;
        l1.textContent = st.modo === "arg" ? "Retorno real anual · " + nom[i - 1] + " (%) " : "Retorno esperado activo " + i + " (%) ";
        l2.textContent = st.modo === "arg" ? "Volatilidad · " + nom[i - 1] + " (%) " : "Volatilidad activo " + i + " (%) "; });
      const t = $("pfTiles"); if (t && st.modo === "arg" && st.est) t.querySelectorAll(".tile").forEach(x => { x.innerHTML = x.innerHTML.replace("Pesos de los activos 1, 2 y 3", esc(nom.join(" / "))); });
    }
    if (pfCal) {
      const ex = pfCal.box.querySelector(".calib-extra"), opt = v => K.activosDisponibles(window.ECO_COT).map(([k, n]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(n)}</option>`).join("");
      ex.innerHTML = [1, 2, 3].map(i => `<label class="small">Activo ${i}<select id="pfA${i}">${opt(DEF[i - 1])}</select></label>`).join("") +
        `<label class="small">Ventana<select id="pfVen"><option value="0">Todo el período en común</option><option value="24">Últimos 24 meses</option><option value="12">Últimos 12 meses</option></select></label>`;
      ex.addEventListener("change", () => { if (pfCal.st.modo === "arg") pfCal.aplicar("arg"); });
      var llenarActivos = () => { [1, 2, 3].forEach(i => { const s = $("pfA" + i), v = s.value; s.innerHTML = opt(v); }); };
    }

    /* ---------- Fichas: datos y supuestos ---------- */
    A.PASOS_MODELO = Object.assign(A.PASOS_MODELO || {}, {
      cag: [["1. Datos de referencia", "Base monetaria, PIB e IPC: demanda de dinero y señoreaje estimados"], ["2. Supuestos", "Cualquier parámetro que muevas"], ["3. Resultado", "Equilibrios de estado estacionario, comparados con la inflación observada"]],
      pf: [["1. Datos de referencia", "Rendimientos reales de plazo fijo, dólar y acciones"], ["2. Supuestos", "Activos, ventana y tasa libre de riesgo"], ["3. Resultado", "Cartera eficiente con datos del pasado, no un pronóstico"]],
      ml: [["1. Datos de referencia", "Elasticidades de comercio, traspaso y peso de exportaciones e importaciones"], ["2. Supuestos", "Devaluación y velocidad de ajuste"], ["3. Resultado", "Trayectoria condicional de la balanza comercial"]],
      dep: [["1. Datos de referencia", "Elasticidades y contenido importado estimados"], ["2. Supuestos", "Gasto, indexación y devaluación"], ["3. Resultado", "Ciclo ilustrativo de restricción externa"]],
      tri: [["1. Datos de referencia", "Inflación de hoy, tasa real y traspaso estimado"], ["2. Supuestos", "Meta y pendientes del modelo"], ["3. Resultado", "Trayectoria de desinflación condicional"]],
      kru: [["1. Datos de referencia", "Reservas, base monetaria y tipo de cambio"], ["2. Supuestos", "Crecimiento del crédito interno y demanda de dinero"], ["3. Resultado", "Fecha condicional del ataque especulativo"]],
      ibc: [["1. Datos de referencia", "Deuda publicada y superávit primario de 12 meses (botón «Usar últimos datos»)"], ["2. Supuestos", "Tasa real y crecimiento"], ["3. Resultado", "Superávit que estabiliza la deuda"]]
    });
  };

  /* ======================================================================================================================
     finanzasTeoricas · paridad de tasas, deuda soberana dinámica y estrés bancario · antes app2.js (FINANZAS); se registran en el menú de Mercados y la parte «reubicacion» las lleva a Simulación
     ====================================================================================================================== */
  ETAPAS.finanzasTeoricas = function (c) {
    const { $, E, chart, ds, nf, outs, tile, val } = c;
    function pfRun() {
      outs([["pfM1", 1], ["pfS1", 0], ["pfM2", 1], ["pfS2", 0], ["pfM3", 1], ["pfS3", 0], ["pfC12", 2], ["pfC13", 2], ["pfC23", 2], ["pfRf", 2]]);
      const mu = [val("pfM1"), val("pfM2"), val("pfM3")], sd = [val("pfS1"), val("pfS2"), val("pfS3")], c = [[1, val("pfC12"), val("pfC13")], [val("pfC12"), 1, val("pfC23")], [val("pfC13"), val("pfC23"), 1]], rf = val("pfRf");
      const det = c[0][0] * (c[1][1] * c[2][2] - c[1][2] * c[2][1]) - c[0][1] * (c[1][0] * c[2][2] - c[1][2] * c[2][0]) + c[0][2] * (c[1][0] * c[2][1] - c[1][1] * c[2][0]);
      // v81 (auditoría técnica v80, N05): sin matriz utilizable no queda la frontera del caso anterior (gráfico, recta y captura).
      // Se distingue la matriz imposible (indefinida) de la singular, que es una correlación válida pero no se puede invertir.
      const sinFrontera = m => { const cv = $("pfC"), g = cv && window.Chart && Chart.getChart(cv); if (g) g.destroy(); if (window.APP && APP.CH && APP.CH.pfC) delete APP.CH.pfC; $("pfTiles").innerHTML = m; };
      if (det < -1e-12) { sinFrontera('<p class="msg warn" role="alert">Esa combinación de correlaciones no es posible: la matriz no es semidefinida positiva (determinante ' + nf(det, 3) + '). Ningún conjunto de tres activos tiene esas correlaciones a la vez.</p>'); return; }
      if (det <= 1e-12) { sinFrontera('<p class="msg warn" role="alert">La matriz es una correlación válida pero singular (determinante 0): un activo es una combinación exacta de los otros dos y la matriz de covarianzas no se puede invertir. Bajá alguna correlación para ver la frontera.</p>'); return; }
      const F = E.frontier(mu, sd, c, rf);
      if (!F.tan.existe) {  // v37: sin portafolio tangente (la tasa libre de riesgo rinde más que la cartera de mínima varianza)
        $("pfTiles").innerHTML = [tile("Portafolio tangente", "No existe", "La tasa libre de riesgo (" + nf(rf, 1) + "%) supera el retorno de la cartera de mínima varianza (" + nf(F.mv.m, 1) + "%)", true), tile("Mínima varianza", nf(F.mv.s, 1) + "%", "Retorno " + nf(F.mv.m, 1) + "%"), tile("Ratio de Sharpe", F.sharpeSup != null ? "Hasta " + nf(F.sharpeSup, 2) : "–", F.sharpeSup != null ? "Las carteras eficientes se acercan a ese valor a medida que suben su riesgo, sin alcanzarlo" : "")].join("") +
          `<p class="msg warn" style="grid-column:1/-1;margin:0">Sin cartera tangente no hay una combinación de activos riesgosos que sea la mejor para todos: la optimización no da una recomendación. Hay activos riesgosos que rinden más que la tasa libre de riesgo; cuánto riesgo conviene tomar depende de cada inversor.</p>`;
        const smax0 = Math.max(...sd) * 1.4;
        chart("pfC", { type: "scatter", data: { datasets: [ds("Frontera", F.pts.filter(p => p.s <= smax0).map(p => ({ x: p.s, y: p.m })), 0, { showLine: true, pointRadius: 0 }), ds("Tasa libre de riesgo", [{ x: 0, y: rf }], 3, { pointRadius: 7 }), ds("Activos", mu.map((m, i) => ({ x: sd[i], y: m })), 2, { pointRadius: 6 }), ds("Mínima varianza", [{ x: F.mv.s, y: F.mv.m }], 4, { pointRadius: 6 })] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, title: { display: true, text: "Volatilidad (%)" } }, y: { title: { display: true, text: "Retorno esperado (%)" } } } } });
        return;
      }
      $("pfTiles").innerHTML = (F.degenerada ? '<p class="msg warn" style="grid-column:1/-1;margin:0">Los tres activos tienen el mismo retorno esperado: la frontera se reduce a la cartera de mínima varianza, que también es la tangente.</p>' : "") + [tile("Portafolio tangente", F.tan.w.map(v => nf(v * 100, 0) + "%").join(" / "), "Pesos de los activos 1, 2 y 3", true), tile("Retorno y volatilidad", nf(F.tan.m, 1) + "% / " + nf(F.tan.s, 1) + "%", "Del portafolio tangente"), tile("Ratio de Sharpe", nf(F.tan.sharpe, 2), ""), tile("Mínima varianza", nf(F.mv.s, 1) + "%", "Retorno " + nf(F.mv.m, 1) + "%")].join("");
      const smax = Math.max(...sd) * 1.4;
      chart("pfC", { type: "scatter", data: { datasets: [ds("Frontera", F.pts.filter(p => p.s <= smax).map(p => ({ x: p.s, y: p.m })), 0, { showLine: true, pointRadius: 0 }), ds("Recta del mercado de capitales", [{ x: 0, y: rf }, { x: smax, y: rf + F.tan.sharpe * smax }], 3, { showLine: true, pointRadius: 0, borderDash: [5, 4] }), ds("Activos", mu.map((m, i) => ({ x: sd[i], y: m })), 2, { pointRadius: 6 }), ds("Tangente", [{ x: F.tan.s, y: F.tan.m }], 1, { pointRadius: 7 }), ds("Mínima varianza", [{ x: F.mv.s, y: F.mv.m }], 4, { pointRadius: 6 })] }, options: { interaction: { mode: "nearest", intersect: true }, scales: { x: { min: 0, max: smax, title: { display: true, text: "Volatilidad (%)" } }, y: { title: { display: true, text: "Retorno esperado (%)" } } } } });
    }
    document.querySelectorAll("#finPf input").forEach(i => i.addEventListener("input", pfRun));
    function ddRun() {
      outs([["ddPi", 2], ["ddR", 2], ["ddL", 2], ["ddR1", 2]]);
      const o = { pi: val("ddPi"), R: val("ddR"), L: val("ddL"), r1: val("ddR1") }, r = E.diamondDybvig(o), ins = $("ddIns").checked;
      $("ddTiles").innerHTML = [tile("Pago a quien espera, sin corrida", nf(r.good, 3), r.goodOK ? "Mayor que " + nf(o.r1, 2) + ": nadie paciente retira" : "Menor que lo prometido en t = 1", true), tile("Umbral de corrida", r.th != null ? nf(r.th * 100, 1) + "% retira" : "No hay", r.th != null ? (r.goodOK ? "A partir de ahí conviene retirar" : "Aun sin corrida, esperar paga menos que lo prometido") : "Esperar paga al menos lo prometido con cualquier proporción que retire"), tile("Depositantes que cobran si todos retiran", nf(r.served * 100, 0) + "%", "Servicio secuencial"), tile("Equilibrio de corrida", ins && r.run ? "Eliminado" : r.run ? "Existe" : "No existe", ins && r.run ? "Con seguro de depósitos" : r.run ? "Lo prometido supera el valor de liquidación" : "El banco puede pagar a todos en t = 1")].join("");
      chart("ddC", { type: "line", data: { labels: r.curve.map(z => nf(z.f * 100, 0)), datasets: [ds("Pago a quien espera hasta t = 2", r.curve.map(z => z.c2), 0), ds("Pago prometido en t = 1", r.curve.map(() => o.r1), 1, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "% de depositantes que retira en t = 1" }, ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "Pago por unidad depositada" } } } } });
      // v42 (auditoría M05): los dos equilibrios dependen de los pagos y del seguro efectivo
      $("ddMsg").innerHTML = `<p class="msg">${!r.goodOK ? "Con estos pagos, aun si solo retiran los impacientes, quien espera cobra menos que lo prometido en t = 1: a todos les conviene retirar y la corrida es el único equilibrio." : !r.run ? "Con estos pagos no hay corrida que se autocumpla: el valor de liquidación alcanza para pagar lo prometido a todos en t = 1, así que esperar paga al menos eso aunque muchos retiren." : "Hay dos equilibrios: si solo retiran los impacientes, a los pacientes les conviene esperar; si creen que muchos van a retirar, el banco liquida inversiones a pérdida y a todos les conviene retirar primero."} ${r.run && r.goodOK ? (ins ? "El seguro de depósitos garantiza el pago, así que los pacientes no tienen motivos para correr y el equilibrio malo desaparece, a costa de más riesgo moral." : "Activá el seguro de depósitos para ver cómo elimina la corrida.") : ""}</p>`;
    }
    document.querySelectorAll("#finDd input").forEach(i => i.addEventListener(i.type === "checkbox" ? "change" : "input", ddRun));
    function stRun() {
      outs([["stA", 0], ["stLq", 0], ["stRw", 0], ["stK", 0], ["stDp", 0], ["stNp", 1], ["stLg", 0], ["stRn", 0]]);
      const r = E.bankStress({ A: val("stA"), liq: val("stLq"), rwaD: val("stRw"), cap: val("stK"), dep: val("stDp"), npl: val("stNp"), lgd: val("stLg"), run: val("stRn") });
      if (r.err) { $("stTiles").innerHTML = `<p class="msg warn" style="grid-column:1/-1;margin:0">${r.err}</p>`; return; }
      // v42 (auditoría M06): balance estilizado; se compara con las referencias de Basilea sin certificar cumplimiento regulatorio
      const ok = (v, m) => v >= m ? "Por encima de la referencia de " : "Por debajo de la referencia de ";
      $("stTiles").innerHTML = [tile("Pérdida por mora", nf(r.loss, 1), "Capital tras la pérdida " + nf(r.capAfter, 1), true), tile("Capital sobre activos ponderados", nf(r.cet1_0, 1) + "% → " + nf(r.cet1, 1) + "%", ok(r.cet1, 7) + "7% (4,5% + colchón de 2,5%)"), tile("Apalancamiento", nf(r.lev, 1) + "%", ok(r.lev, 3) + "3%"), tile("Liquidez ante el retiro", r.lcr == null ? "Sin salidas" : nf(r.lcr, 0) + "%", r.lcr == null ? "Con retiro cero no hay salidas que cubrir" : r.gap > 0 ? "Faltan " + nf(r.gap, 1) + " de liquidez" : "Los activos líquidos alcanzan")].join("");
      $("stMsg").innerHTML = `<p class="msg">Un banco puede ser solvente y quedarse sin liquidez, o tener liquidez y ser insolvente. La regulación microprudencial mira las dos cosas: capital sobre activos ponderados por riesgo y apalancamiento para la solvencia, y activos líquidos frente a salidas posibles para la liquidez. Si la corrida obliga a vender préstamos a descuento, el problema de liquidez se convierte en uno de solvencia, el canal del modelo de Diamond y Dybvig. Es un balance estilizado: las comparaciones con 7% y 3% son referencias de Basilea, no una verificación de cumplimiento de la regulación del BCRA.</p>`;
    }
    document.querySelectorAll("#finSt input").forEach(i => i.addEventListener("input", stRun));
    return { pfRun, ddRun, stRun };
  };

  /* ======================================================================================================================
     reubicacion · Simulación recibe el simulador de políticas, la deuda y las finanzas teóricas; enlaces viejos a #simulador · antes app14.js (sección 1)
     ====================================================================================================================== */
  ETAPAS.reubicacion = function (c) {
    const { A, $, deuRun, teor } = c;
    // Modelos y simulación: simulador de políticas, deuda y finanzas teóricas
    const siRun = A.MODS.simulador; delete A.MODS.simulador;
    Object.assign(A.MODR, { sim: siRun, deu: deuRun }, teor);
    A.setMod("sim"); $("mod-sim").hidden = false;
    // enlaces viejos a #simulador
    const viejo = () => { if (location.hash === "#simulador") { history.replaceState(null, "", "#modelos"); A.route(); $("modGrp").querySelector('[data-g="sim"]').click(); $("modSub").querySelector('[data-v="sim"]').click(); } };
    window.addEventListener("hashchange", viejo); viejo();
  };

  /* ======================================================================================================================
     transferencias · «Transferencias y pobreza»: el bloque de pobreza de la EPH se muda entre Empleo e ingresos y Simulación
     · antes app21.js (sección «Transferencias y pobreza en Simulación»), corre donde corría, dentro de la organización de
     Empleo e ingresos (empleo.js)
     ====================================================================================================================== */
  ETAPAS.transferencias = function (c) {
    "use strict";
    const { A, $ } = c;
    /* ---------- Transferencias y pobreza en Simulación ---------- */
    const pob = $("mdPob"), marcaPob = document.createComment("mdPob"), tph = $("mod-tph"), ctlPob = pob.querySelector(".ctl");
    pob.before(marcaPob);
    if (tph) tph.innerHTML = `<p class="note" style="margin:0 0 8px">Microsimulación con los hogares de la EPH: elegí el trimestre, la transferencia y la población que la recibe; se recalculan la pobreza, la indigencia y el costo directo.</p><div class="estado" id="tphCtx"></div>`;
    const pobRun = A.MDR.pob, simRun = A.MDR.msim;
    // v54: el bloque es uno solo y se muda entre Empleo e ingresos (filtros arriba) y Simulación (supuestos a la izquierda); el
    // armado de columnas de Simulación no debe viajar con él, porque en Empleo dejaba la ficha debajo del gráfico
    A.MDR.pob = () => { if (pob.parentElement !== marcaPob.parentElement) marcaPob.after(pob); pob.classList.remove("grid-arriba", "dos-col"); pobRun(); };
    A.MODR.tph = () => { if (pob.parentElement !== tph) tph.append(pob); if (ctlPob && ctlPob.dataset.ux45) pob.classList.add("grid-arriba", "dos-col"); simRun(); A.pintarCtxEPH(); };
    if (ctlPob) { const p = document.createElement("p"); p.className = "tph-ir"; p.style.margin = "4px 0 0"; p.innerHTML = '<button type="button" class="btn alt" id="pbIrSim">Simular una transferencia</button>'; ctlPob.append(p); $("pbIrSim").addEventListener("click", () => A.abrirModelo("tph")); }

  };

  /* ======================================================================================================================
     interfaz · pestañas de Simulación con los tres destacados y la biblioteca de 38 modelos · antes app27.js (punto 2)
     ====================================================================================================================== */
  ETAPAS.interfaz = function (c) {
    "use strict";
    const { A, $, esc, norm, barra, marcar, ocultarCompat } = c;
    const sim = $("modelos"), modSub = $("modSub"), modLib = $("modLib");
    if (sim && modSub) {
      const FAM = [["Destacados", ["sim", "deu", "tph"]], ["Finanzas", ["pf", "dd", "st"]], ["Mercados y competencia", ["mer", "cou", "olig"]], ["Macroeconomía", ["islm", "oada", "tri", "dsge", "cag"]],
        ["Economía abierta", ["mf", "ml", "dorn", "kru", "ca", "dep"]], ["Comercio", ["ric", "ho", "fe", "est", "ntc", "mel"]], ["Crecimiento", ["sol", "ram"]],
        ["Sector público", ["samu", "lind", "pig", "coa", "mon", "inc", "exc", "rms", "oat", "ibc"]]];
      const FAM_DE = {}; FAM.forEach(([f, ks]) => ks.forEach(k => { FAM_DE[k] = f; }));
      // control prioritario y primera lectura de cada modelo (guía de UX, inventario de modelos)
      const GUIA = { sim: ["Shock y magnitud", "Inflación y producto"], deu: ["Deuda y resultado primario", "Trayectoria de deuda"], tph: ["Trimestre y transferencia", "Pobreza y brecha"], pf: ["Activos y origen de parámetros", "Frontera eficiente"], dd: ["Depositantes y retorno", "Pago según retiros"], st: ["Liquidez, mora y retiros", "Resumen de estrés en cifras"],
        mer: ["Demanda e impuesto", "Equilibrio de mercado"], cou: ["Costo y número de empresas", "Precio y cantidades"], olig: ["Costos de líder y seguidor", "Comparación de estrategias"], islm: ["Shock y magnitud", "Equilibrio y desplazamiento"], oada: ["Shock y duración", "Producto y precios"], tri: ["Origen y shock", "Desvíos frente a la base"], dsge: ["Shock y persistencia", "Producto, inflación y tasas"], cag: ["Base monetaria y escenario", "Curva de recaudación"],
        mf: ["Régimen y movilidad", "Efecto del shock"], ml: ["Devaluación y traspaso", "Balanza comercial"], dorn: ["Shock y sensibilidad", "Cambio y precios"], kru: ["Reservas iniciales", "Reservas y tipo sombra"], ca: ["Tasa externa e ingreso", "Consumo y cuenta corriente"], dep: ["Gasto interno y cambio real", "Producto y reservas"],
        ric: ["Horas por unidad y país", "Producción y consumo"], ho: ["Dotación relativa", "Remuneraciones reales"], fe: ["Precio internacional", "Ingresos por factor"], est: ["Shock y proporción de gasto", "Bienestar e intercambio"], ntc: ["Tamaño de mercados", "Precio y empresas"], mel: ["Transporte y costo fijo", "Participación exportadora"],
        sol: ["Ahorro y población", "Producto por trabajador"], ram: ["Capital y depreciación", "Fases y transición"], samu: ["Valoraciones y costo", "Beneficio y costo marginal"], lind: ["Valoraciones individuales", "Precios personales y cantidad"], pig: ["Tipo y daño externo", "Equilibrio y corrección"], coa: ["Beneficio, daño y derechos", "Negociación y emisiones"], mon: ["Costos y regulación", "Demanda y costos"], inc: ["Elasticidades y sujeto legal", "Reparto de la carga"], exc: ["Elasticidades y alícuota", "Costo marginal de recaudar"], rms: ["Elasticidad por bien", "Tasas y pérdidas por bien"], oat: ["Preferencias provinciales", "Ventaja de descentralizar"], ibc: ["Deuda y tasa real", "Deuda por superávit"] };
      const NOMBRE = k => { const b = modSub.querySelector(`button[data-v="${k}"]`); return b ? b.textContent.trim() : k; };
      // en la búsqueda y en los trabajos guardados, «Ramsey» de Crecimiento y la «Regla de Ramsey» de Sector público no se confunden
      const rot = k => k === "ram" ? "Ramsey · Crecimiento" : k === "rms" ? "Regla de Ramsey · Sector público" : NOMBRE(k);
      const DEST = ["sim", "deu", "tph"];
      const bar = barra(sim, "simTabs", [{ k: "sim", t: "Simulador de políticas", h: "#modelos/sim" }, { k: "deu", t: "Sostenibilidad de la deuda", h: "#modelos/deu" }, { k: "tph", t: "Transferencias y pobreza", h: "#modelos/tph" }, { k: "biblioteca", t: "Biblioteca de modelos", h: "#modelos/biblioteca" }]);
      const actualMod = () => { const b = modSub.querySelector("button[aria-pressed=true]"); return b ? b.dataset.v : "sim"; };
      // biblioteca: búsqueda, familia y una tarjeta por modelo
      const bib = document.createElement("div"); bib.id = "simBib"; bib.className = "sim-bib"; bib.hidden = true;
      const F = A.FICHAS_MODELOS || {};
      bib.innerHTML = `<div class="sim-bib-filtros"><label class="grow">Buscar por tema, nombre o autor<input type="search" id="simBibQ" data-efimero placeholder="Por ejemplo: Dornbusch, deuda, comercio" autocomplete="off"></label>
        <div class="sim-fam" role="group" aria-label="Familia">${["Todas"].concat(FAM.map(x => x[0])).map((f, i) => `<button type="button" data-fam="${esc(f)}" aria-pressed="${i === 0}">${esc(f)}</button>`).join("")}</div></div>
        <p class="small mute" id="simBibN" role="status"></p><ul class="sim-lista" id="simBibLista"></ul>`;
      const volver = document.createElement("p"); volver.className = "sim-volver"; volver.hidden = true;
      volver.innerHTML = '<button type="button" class="lnk" id="simVolver">← Volver a la biblioteca</button>';
      // el nombre del modelo y su familia encabezan la vista (guía: «Mostrar el nombre del modelo y la familia al abrirlo»)
      const cabM = document.createElement("div"); cabM.className = "sim-cab"; cabM.innerHTML = '<h2 id="simTitulo"></h2><p class="small mute" id="simFam"></p>';
      const ficha = $("modFicha");
      if (modLib) modLib.before(bib); else sim.append(bib);
      (ficha || bib).before(volver); volver.after(cabM);
      const ALIAS = { dorn: "dornbusch overshooting", islm: "is lm islm hicks hansen", mf: "mundell fleming", ml: "marshall lerner devaluacion", kru: "krugman", ca: "frenazo subito sudden stop", dep: "diamand stop and go", ram: "ramsey cass koopmans crecimiento", rms: "regla de ramsey impuestos optimos sector publico", sol: "solow swan", samu: "samuelson", lind: "lindahl", pig: "pigou", coa: "coase", oat: "oates", ho: "heckscher ohlin", ric: "ricardo ricardiano", mel: "melitz", ntc: "krugman nueva teoria", cag: "cagan senoreaje", dsge: "gali woodford nuevo keynesiano", tri: "carlin soskice", dd: "diamond dybvig", pf: "markowitz sharpe capm" };
      let fam = "Todas";
      const texto = k => norm([NOMBRE(k), rot(k), FAM_DE[k], (F[k] || [])[0], (F[k] || [])[1], ALIAS[k] || "", (GUIA[k] || []).join(" "), ((window.REFERENCIAS_MODELOS || {})[k] || []).map(r => r[0]).join(" ")].join(" "));
      function listar() {
        const q = norm($("simBibQ").value).split(/\s+/).filter(Boolean);
        const ks = FAM.flatMap(x => x[1]).filter(k => (fam === "Todas" || FAM_DE[k] === fam) && q.every(w => texto(k).includes(w)));
        $("simBibN").textContent = ks.length ? ks.length + (ks.length === 1 ? " modelo" : " modelos") + (fam !== "Todas" ? " en " + fam : "") + "." : "Ningún modelo coincide. Probá con otro tema o elegí «Todas».";
        $("simBibLista").innerHTML = ks.map(k => `<li><button type="button" data-v="${k}"><span class="sim-fam-et">${esc(FAM_DE[k])}</span><b>${esc(rot(k))}</b><small>${esc((F[k] || [])[0] || "")}</small>${(window.REFERENCIAS_MODELOS || {})[k] ? `<small class="sim-ref">${esc(window.REFERENCIAS_MODELOS[k].map(r => r[0]).join("; "))}</small>` : ""}${GUIA[k] ? `<small class="sim-lee">Primero se ve: ${esc(GUIA[k][1].toLowerCase())}</small>` : ""}</button></li>`).join("");
      }
      const abrirDesdeBib = k => { if (A.abrirModelo) A.abrirModelo(k); };
      $("simBibQ").addEventListener("input", listar);
      $("simBibQ").addEventListener("keydown", e => { if (e.key === "Enter") { const b = $("simBibLista").querySelector("button[data-v]"); if (b) { e.preventDefault(); abrirDesdeBib(b.dataset.v); } } });
      bib.querySelector(".sim-fam").addEventListener("click", e => { const b = e.target.closest("button[data-fam]"); if (!b) return; fam = b.dataset.fam; bib.querySelectorAll(".sim-fam button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); listar(); });
      $("simBibLista").addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (!b) return; DEST.includes(b.dataset.v) ? (location.hash = "#modelos/" + b.dataset.v) : abrirDesdeBib(b.dataset.v); });
      $("simVolver").addEventListener("click", () => { location.hash = "#modelos/biblioteca"; });
      A.simBiblioteca = () => { pintarSim(); setTimeout(() => $("simBibQ").focus({ preventScroll: true }), 0); };
      const contenido = () => [...sim.children].filter(c => c !== bar && c !== bib && c !== volver && c !== cabM && !c.matches(".head, .pest-toggle, #modLib, #modGrp, #modSub"));
      function pintarSim() {
        const v = actualMod(), lista = location.hash === "#modelos/biblioteca", enBib = lista || !DEST.includes(v);
        marcar(bar, enBib ? "biblioteca" : v);
        bib.hidden = !lista; volver.hidden = !(enBib && !lista);
        $("simTitulo").textContent = rot(v); $("simFam").textContent = FAM_DE[v] ? FAM_DE[v] + (GUIA[v] ? " · primero se ve: " + GUIA[v][1].toLowerCase() : "") : "";
        cabM.hidden = lista;
        const et = ficha && ficha.querySelector(".et"); if (et && FAM_DE[v]) et.textContent = FAM_DE[v];   // la familia de la guía también en la ficha
        contenido().forEach(c => c.classList.toggle("sim-oculto", lista));
        ocultarCompat(modLib, true);
        sim.dataset.pestana = enBib ? "biblioteca" : v;
        if (lista) listar();
      }
      A.simPintar = pintarSim;
      bar.addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (!b) return; location.hash = b.dataset.href; });
      new MutationObserver(() => setTimeout(pintarSim, 0)).observe(modSub, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
      window.addEventListener("hashchange", () => setTimeout(pintarSim, 30));
      pintarSim(); window.addEventListener("load", () => setTimeout(pintarSim, 0));
    }

  };
})();
