// empleo.js · v68: el código del módulo Empleo e ingresos en un solo archivo.
// Antes estaba repartido en app.js (Evolución, Mercado laboral e ingresos, carga de trimestres y contexto de la EPH), app2.js
// (estados laborales, selección, duración, transiciones y descomposición), app3.js (pobreza e ingresos), app16.js (microdatos
// por fenómeno), app19.js (modelos propios con microdatos), app21.js (organización de la sección) y app26.js (fila de
// filtros). El código es el mismo, copiado tal cual; cada parte corre exactamente donde corría antes: los archivos de origen
// la llaman con ECO_EMPLEO.correr(nombre, contexto) pasándole sus propias variables, e index.html llama a las que eran
// archivos enteros donde estaban. «Transferencias y pobreza», que app21.js armaba para Simulación, está en simulacion.js.
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_EMPLEO = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Empleo e ingresos: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* ======================================================================================================================
     microdatos · Evolución, Mercado laboral e ingresos, carga de los trimestres de la EPH, contexto de la EPH y menú de la sección · antes app.js, dentro de su bloque principal (03 MICRODATOS)
     ====================================================================================================================== */
  ETAPAS.microdatos = function (c) {
    const { $, A4, AE, CH, D, E, EPQ, EPS, MQ, SR, chart, ds, esc, nf, qLab, qMid, realQ, sg, stars, tile } = c;
    function evRun() {
      if (!EPS) return;
      const ind = $("evI").value, rg = $("evR").value, pick = i => rg ? (EPS.nat[i].reg[rg] || {}) : EPS.nat[i];
      if ($("evNotaIng")) { $("evNotaIng").hidden = ind !== "yr"; $("evNotaIng").textContent = "Ingresos en pesos del " + qLab(EPQ[EPQ.length - 1]) + ", deflactados con el IPC nacional. Antes de 2017 no hay IPC nacional y la serie real empieza en el 1T2017."; }  // solo para ingresos; la base es el último trimestre
      ctxEPH("ev", { trimestre: qLab(EPQ[0]) + " a " + qLab(EPQ[EPQ.length - 1]), unidad: "personas", universo: "población de los 31 aglomerados urbanos", aglomerado: rg ? $("evR").selectedOptions[0].textContent : null, agregado: true,
        cobertura: "series trimestrales calculadas con cada base completa de la EPH; se muestran indicadores agregados, sin N individual", ponderador: "PONDERA (y PONDIIO para ingresos)" });
      const L = EPQ.map(qLab), sets = []; let unit = "%", tl = [];
      const one = (name, vals, c, extra) => sets.push(ds(name, vals, c, extra));
      if (["des", "act", "emp", "inf"].includes(ind)) {
        const nm = { des: "Tasa de desocupación", act: "Tasa de actividad", emp: "Tasa de empleo", inf: "Informalidad de asalariados" }[ind];
        const v = EPQ.map((_, i) => pick(i)[ind] ?? null); one(nm + " (cálculo propio)", v, 0, { pointRadius: 2 });
        if (ind === "des" && !rg) { const off = EPQ.map(k => { const i = SR.idx.indexOf(qMid(k) + 1); return i < 0 ? null : SR.S.desoc.v[i]; }); /* la serie oficial vive en el cierre del trimestre */ one("Tasa oficial del INDEC", off, 3, { borderDash: [5, 4] }); const mx = Math.max(...off.map((o, i) => o == null ? 0 : Math.abs(o - v[i]))); $("evNote").textContent = "Validación: la diferencia máxima con la tasa publicada por el INDEC es de " + nf(mx, 2) + " puntos, atribuible al redondeo."; }
        else $("evNote").textContent = ind === "inf" ? "Asalariados sin descuento jubilatorio sobre el total de asalariados." : "Tasas sobre la población total de los aglomerados relevados.";
        const n = v.length - 1; tl = [tile(nm + ", " + L[n], nf(v[n]) + "%", "Un año antes " + nf(v[n - 4]) + "%", true), tile("Mínimo de la serie", nf(Math.min(...v.filter(x => x != null))) + "%", L[v.indexOf(Math.min(...v.filter(x => x != null)))]), tile("Máximo de la serie", nf(Math.max(...v.filter(x => x != null))) + "%", L[v.indexOf(Math.max(...v.filter(x => x != null)))])];
      } else if (ind === "yr") {
        unit = "$ del " + qLab(EPQ[EPQ.length - 1]);
        const F = [["y_oc", "Ocupados, media"], ["y_med", "Ocupados, mediana"], ["y_f", "Asalariados formales"], ["y_i", "Asalariados informales"], ["y_cp", "Cuenta propia"]];
        F.forEach(([k, n], j) => one(n, EPQ.map((q, i) => realQ(pick(i)[k], q)), j, { pointRadius: 1 }));
        const n = EPQ.length - 1, f = EPQ.indexOf("2017T4");
        const ch = k => (realQ(pick(n)[k], EPQ[n]) / realQ(pick(n - 4)[k], EPQ[n - 4]) - 1) * 100, ch17 = k => (realQ(pick(n)[k], EPQ[n]) / realQ(pick(f)[k], EPQ[f]) - 1) * 100;
        tl = [tile("Ingreso medio real de ocupados, " + L[n], "$" + nf(realQ(pick(n).y_oc, EPQ[n]) / 1000, 0) + " mil", sg(ch("y_oc")) + "% interanual", true), tile("Asalariados formales", sg(ch17("y_f")) + "%", "Variación real desde el 4T2017"), tile("Asalariados informales", sg(ch17("y_i")) + "%", "Variación real desde el 4T2017"), tile("Cuenta propia", sg(ch17("y_cp")) + "%", "Variación real desde el 4T2017")];
        $("evNote").textContent = "Ingreso de la ocupación principal (P21) expandido con PONDIIO. Las comparaciones antes y después del 4T2023 están afectadas por el cambio de cuestionario.";
      } else if (ind === "br") {
        unit = "veces"; const v = EPQ.map((_, i) => { const r = pick(i); return r.y_f && r.y_i ? r.y_f / r.y_i : null; }); one("Ingreso formal / informal", v, 0, { pointRadius: 2 });
        const n = v.length - 1; tl = [tile("Brecha, " + L[n], nf(v[n], 2) + " veces", "Un año antes " + nf(v[n - 4], 2), true), tile("Promedio 2016-2026", nf(v.filter(x => x).reduce((a, b) => a + b, 0) / v.filter(x => x).length, 2) + " veces", "Ingreso medio de asalariados")];
        $("evNote").textContent = "Cociente entre el ingreso medio de asalariados con y sin descuento jubilatorio.";
      } else if (ind === "gini") {
        unit = "índice"; const v = EPQ.map((_, i) => pick(i).gini ?? null); one("Gini del ingreso per cápita familiar", v, 0, { pointRadius: 2 });
        const n = v.length - 1; tl = [tile("Gini, " + L[n], nf(v[n], 3), "Un año antes " + nf(v[n - 4], 3), true), tile("Mínimo", nf(Math.min(...v.filter(x => x != null)), 3), L[v.indexOf(Math.min(...v.filter(x => x != null)))]), tile("Máximo", nf(Math.max(...v.filter(x => x != null)), 3), L[v.indexOf(Math.max(...v.filter(x => x != null)))])];
        $("evNote").textContent = "Ingreso per cápita familiar (IPCF) de las personas, expandido con PONDIH.";
      } else if (ind === "dec") {
        unit = "veces"; const v = EPQ.map((_, i) => { const d = pick(i).dec; return d ? d[9] / d[0] : null; }); one("Decil 10 / decil 1", v, 0, { pointRadius: 2 });
        const n = v.length - 1; tl = [tile("Brecha de deciles, " + L[n], nf(v[n], 1) + " veces", "Un año antes " + nf(v[n - 4], 1), true)];
        $("evNote").textContent = "Participación en el ingreso per cápita familiar del 10% más rico sobre la del 10% más pobre.";
      }
      $("evTiles").innerHTML = tl.join("");
      chart("evChart", { type: "line", data: { labels: L, datasets: sets }, options: { scales: { x: { ticks: { maxTicksLimit: 11 } }, y: { title: { display: true, text: unit } } } } });
    }
    ["evI", "evR"].forEach(id => $(id).addEventListener("change", evRun));

    $("mdQ").innerHTML = MQ.slice().reverse().map(k => `<option value="${k}">${qLab(k)}</option>`).join("");
    /* v81: además de los 9 trimestres que viajan con la página (microdatos/), Mercado laboral e Ingresos ofrecen los cortes
       históricos verificados (eph-historica/, desde el 2T2016), con las mismas columnas. Se listan en un grupo aparte del
       desplegable y se bajan al elegirlos, comprobando tamaño y huella (APP.cargarEPHVerificada). */
    const HIST = { lista: null, promesa: null };
    const historicos = () => HIST.promesa || (HIST.promesa = fetch("eph-historica/manifiesto.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(m => {
      HIST.lista = m && m.version === 1 && m.archivos ? Object.keys(m.archivos).filter(k => /^\d{4}T[1-4]$/.test(k) && !MQ.includes(k)).sort() : []; return HIST.lista; }).catch(() => (HIST.lista = [])));
    const sumarHistoricos = sel => historicos().then(L => { if (!sel || !L.length || sel.querySelector("optgroup[data-hist]")) return;
      const g = document.createElement("optgroup"); g.label = "Bases históricas (se bajan al elegirlas, 1,5 MB)"; g.dataset.hist = "1";
      L.slice().reverse().forEach(k => g.append(new Option(qLab(k), k))); sel.append(g); });
    window.ECO_EPH_HISTORICOS = sumarHistoricos;   // lo usa también «Comparar con» (se arma después, en la parte «organizacion»)
    sumarHistoricos($("mdQ"));
    function loadQ(k, cb, el = "mdLoad") {
      window.EPH_Q = window.EPH_Q || {};
      const ticket=Symbol(k);loadQ.tickets ||= {};loadQ.tickets[el]=ticket;
      if (window.EPH_Q[k]) { $(el).hidden = true; return cb(window.EPH_Q[k]); }
      if (!MQ.includes(k) && window.APP && window.APP.cargarEPHVerificada) {
        $(el).hidden = false; $(el).textContent = "Cargando la base histórica del " + qLab(k) + " (1,5 MB, se verifica su huella)…";
        window.APP.cargarEPHVerificada(k).then(r => { window.EPH_Q[k] = r.base; if (loadQ.tickets[el] !== ticket) return; $(el).hidden = true; cb(r.base); })
          .catch(e => { if (loadQ.tickets[el] === ticket) $(el).textContent = "No se pudo cargar la base del " + qLab(k) + ": " + e.message + "."; });
        return;
      }
      $(el).hidden = false; $(el).textContent = "Cargando la base del " + qLab(k) + " (1,2 MB)…";
      const sc = document.createElement("script"); sc.src = "microdatos/eph_" + k + ".js";
      sc.onload = () => { sc.remove(); if(loadQ.tickets[el]!==ticket)return; $(el).hidden = true; cb(window.EPH_Q[k]); }; sc.onerror = () => { sc.remove(); if(loadQ.tickets[el]===ticket)$(el).textContent = "No se pudo cargar la base del trimestre."; };
      document.body.appendChild(sc);
    }
    function mdRun() {
      E.invalidarComun?.("mdTr");
      E.limpiarDiagnosticosLineales("mdMinLineal");
      $("mdMin").tBodies[0].replaceChildren();
      $("mdMinMsg").textContent = "";
      $("mdMinRepro")?.closest("p")?.remove();
      loadQ($("mdQ").value, mdCalc);
    }
    mdCalc.intentado = {};
    function mdCalc(Q) {
      // v35.1 (Etapa 6): con las bases ampliadas, los años de educación salen de CH12, CH13 y CH14; si no, se aproximan con el nivel educativo
      const qk = $("mdQ").value, CE = window.APP && window.APP.constructorEPH, AMP = CE && CE.guardada ? CE.guardada(qk, Q) : null;
      const AEi = i => AMP && AMP.ae[i] >= 0 ? AMP.ae[i] : AE[Q.ne[i]];
      if (!AMP && CE && CE.cargar && !mdCalc.intentado[qk]) { mdCalc.intentado[qk] = 1; CE.cargar(qk, Q).then(a => { if (a && $("mdQ").value === qk) mdRun(); }).catch(() => {}); }
      const rg = $("mdReg").value ? +$("mdReg").value : 0, sx = $("mdSexo").value ? +$("mdSexo").value : 0, edv = $("mdEdad").value, wm = $("mdW").value, pop = $("mdPop").value;
      const [e0, e1] = edv ? edv.split("-").map(Number) : [14, 200], N = Q.ed.length, neG = NE_GRUPO($("mdNe") ? $("mdNe").value : "");
      let P = 0, A = 0, O = 0, D = 0, AS = 0, ASI = 0, nFil = 0, sinY = 0, sinW = 0, sinEstado=0, sinPeso=0; const inc = [], wts = [], mz = [];
      let sP = 0, wP = 0, sI = 0, wI = 0, sF = 0, wF = 0, sN = 0, wN = 0;
      const wsel = i => wm === "pondiio" ? Q.wi[i] : wm === "pondera" ? Q.w[i] : 1;
      for (let i = 0; i < N; i++) {
        if ((rg && Q.rg[i] !== rg) || (sx && Q.sx[i] !== sx) || Q.ed[i] < e0 || Q.ed[i] > e1 || (neG && !neG.includes(Q.ne[i]))) continue;
        nFil++; const w = Q.w[i], es = Q.es[i]; if(!E.ephEstadoValido(es)){sinEstado++;continue;} if(!E.ephPesoValido(w)){sinPeso++;continue;} P += w; if (es === 1 || es === 2) A += w; if (es === 1) O += w; if (es === 2) D += w;
        if (es !== 1) continue;
        const asal = Q.co[i] === 3; if (asal && (Q.fo[i] === 1 || Q.fo[i] === 2)) { AS += w; if (Q.fo[i] === 2) ASI += w; }
        const y = Q.y[i]; if (y <= 0) { sinY++; continue; }
        if (Q.wi[i] > 0) { sI += y * Q.wi[i]; wI += Q.wi[i]; } sP += y * w; wP += w;
        const ww = wsel(i); if (ww <= 0) { sinW++; continue; }
        if (asal && Q.fo[i] === 1) { sF += y * ww; wF += ww; } if (asal && Q.fo[i] === 2) { sN += y * ww; wN += ww; }
        const ok = pop === "oc" || (pop === "as" && asal) || (pop === "asf" && asal && Q.fo[i] === 1) || (pop === "asi" && asal && Q.fo[i] === 2) || (pop === "cp" && Q.co[i] === 2);
        if (ok) { inc.push(y); wts.push(ww); }
        if (Q.h[i] > 0 && AEi(i) != null) mz.push(i);
      }
      const POPS = { oc: "ocupados", as: "asalariados", asf: "asalariados formales", asi: "asalariados informales", cp: "cuentapropistas" };
      ctxEPH("tr", { trimestre: $("mdQ").value, unidad: "personas", universo: "población de " + (edv ? e0 + " a " + Math.min(e1, 99) : "14 y más") + " años de los 31 aglomerados urbanos", aglomerado: rg ? $("mdReg").selectedOptions[0].textContent : null,
        filtros: [rg ? "región " + $("mdReg").selectedOptions[0].textContent : null, sx ? (sx === 2 ? "mujeres" : "varones") : null, neG ? "nivel educativo: " + $("mdNe").selectedOptions[0].textContent.toLowerCase() : null, edv ? "edad " + e0 + " a " + Math.min(e1, 99) : "14 años y más", "distribución de ingresos: " + POPS[pop] + " con ingreso de la ocupación principal"].filter(Boolean),
        n_original: N, n_filtrado: nFil, n_efectivo: inc.length, ponderador: (wm === "pondiio" ? "PONDIIO" : wm === "pondera" ? "PONDERA" : "sin ponderar") + " para ingresos; PONDERA para tasas", poblacion: P,
        exclusiones: [sinEstado ? sinEstado+" con estado laboral no válido (excluidos de las tasas)" : null, sinPeso ? sinPeso+" con PONDERA no positivo" : null, sinY ? sinY + " ocupados sin ingreso declarado" : null, sinW ? sinW + " con ponderador de ingresos nulo" : null].filter(Boolean) });
      if (inc.length < 30) { for(const id of ["mdDec","mdLor","mdQr"])if(CH[id]){CH[id].destroy();delete CH[id];} $("mdMin").tBodies[0].replaceChildren(); $("mdOax").replaceChildren(); if($("mdMinRepro"))$("mdMinRepro").closest("p").remove(); $("mdTiles").innerHTML = '<p class="msg warn">Muy pocos casos con ese filtro (' + inc.length + " con ingreso).</p>"; if (window.APP && window.APP.trDespues) window.APP.trDespues(Q, { rg, sx, e0, e1, neG, wm, pop, inc, wts, poco: true }); return; }
      const med = E.wq(inc, wts, 0.5), mean = inc.reduce((s, x, i) => s + x * wts[i], 0) / wts.reduce((s, x) => s + x, 0), gi = E.gini(inc, wts), dec = E.deciles(inc, wts);
      $("mdTiles").innerHTML = [
        tile("Tasa de actividad", P?nf(A / P * 100) + "%":"–", "Población con estado válido · " + (edv ? e0 + " a " + Math.min(e1, 99) : "14 y más") + " años"),
        tile("Tasa de empleo", P?nf(O/P*100)+"%":"–", "Mismo universo y PONDERA"),
        tile("Tasa de desocupación", A?nf(D / A * 100) + "%":"–", "Sobre la población activa"),
        tile("Informalidad asalariada", nf(ASI / AS * 100) + "%", "Sin descuento jubilatorio"),
        tile("Ingreso mediano", "$" + nf(med / 1000, 0) + " mil", "Media $" + nf(mean / 1000, 0) + " mil, pesos del " + qLab($("mdQ").value), true),
        tile("Brecha formal / informal", nf((sF / wF) / (sN / wN), 2) + " veces", "Ingreso medio de asalariados"),
        tile("Coeficiente de Gini", nf(gi.g, 3), "Del ingreso de la ocupación principal. La media con PONDERA queda " + sg((sP / wP) / (sI / wI) * 100 - 100) + "% respecto de la de PONDIIO"),
        // v78: cuarta tarjeta de Ingresos y desigualdad, para completar la fila
        tile("Participación del 10% de mayores ingresos", nf(dec.sh[9], 1) + "%", "Del ingreso de la ocupación principal. El 10% de menores ingresos recibe " + nf(dec.sh[0], 1) + "%" + (dec.sh[0] > 0 ? ", o sea " + nf(dec.sh[9] / dec.sh[0], 1) + " veces menos" : "") + ".")
      ].join("");
      chart("mdDec", { type: "bar", data: { labels: dec.sh.map((_, i) => "D" + (i + 1)), datasets: [ds("% del ingreso total", dec.sh, 0, { borderWidth: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { x: {}, y: { title: { display: true, text: "%" } } } } });
      const lz = gi.lor, step = Math.max(1, Math.floor(lz.length / 80)), pts = lz.filter((_, i) => i % step === 0 || i === lz.length - 1);
      chart("mdLor", { type: "scatter", data: { datasets: [ds("Lorenz", pts.map(p => ({ x: p[0] * 100, y: p[1] * 100 })), 0, { showLine: true }), ds("Igualdad perfecta", [{ x: 0, y: 0 }, { x: 100, y: 100 }], 3, { showLine: true, borderDash: [5, 4] })] }, options: { interaction: { mode: "nearest", intersect: false }, scales: { x: { min: 0, max: 100, title: { display: true, text: "% acumulado de personas" } }, y: { min: 0, max: 100, title: { display: true, text: "% acumulado del ingreso" } } } } });
      if (window.APP && window.APP.trDespues) window.APP.trDespues(Q, { rg, sx, e0, e1, neG, wm, pop, inc, wts, gi, dec, med, mean, sF, wF, sN, wN });
      if ($("mdTr").dataset.modo) return;  // v36: Mercado laboral e Ingresos y desigualdad son descriptivas
      const DUM = ["Mujer", "Asalariado sin aportes", "Cuenta propia", "Patrón"];
      const names = ["Constante", "Años de educación", "Experiencia", "Experiencia² / 100", "Mujer", "Asalariado sin aportes", "Log de horas", "Cuenta propia", "Patrón"];
      const rows = mz.filter(i => wm === "none" || wsel(i) > 0);
      const X = rows.map(i => { const ex = Math.max(0, Q.ed[i] - AEi(i) - 6); return [1, AEi(i), ex, ex * ex / 100, Q.sx[i] === 2 ? 1 : 0, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Math.log(Q.h[i]), Q.co[i] === 2 ? 1 : 0, Q.co[i] === 1 ? 1 : 0]; });
      const keep = names.map((_, j) => j === 0 || X.some(x => x[j] !== X[0][j])), Xk = X.map(x => x.filter((_, j) => keep[j])), nk = names.filter((_, j) => keep[j]);
      const y = rows.map(i => Math.log(Q.y[i])), w = wm === "none" ? null : rows.map(wsel);
      const se = $("mdSe").value === "cl" ? "cluster" : "hc1", cl = se === "cluster" ? rows.map(i => Q.ag[i]) : null;
      const m = E.ols(y, Xk, { se, cl, w });
      const error = E.olsErr;
      const diag = { vif: E.vif(Xk, nk, { w }) };
      E.mostrarDiagnosticosLineales("mdMinLineal", diag, { eph: true });
      const trimestre = $("mdQ").value, metodo = w ? "MCP" : "MCO";
      $("mdMinMsg").textContent = (m ? m.warn.join(" ") : error) + (m ? " Años de educación " + (AMP ? "de las bases ampliadas (nivel más alto cursado, si lo terminó y años aprobados)." : "aproximados con el nivel educativo.") : "");
      if (m) {
        const especificacion = { trimestre, ponderador: w ? wm.toUpperCase() : null, covarianza: se, y: "Log de ingreso de la ocupación principal",
          x: nk, edad: edv || null, sexo: sx || null, region: rg || null, ...E.identidadLineal() };
        const avisos = [E.avisosLineales.eph, E.avisosLineales.vif, E.avisosLineales.inferencia];
        const muestra = E.muestraTrimestreComun(trimestre, m.n);
        E.capturarComun?.("mdTr", { metodo: metodo + " Mincer", nombre: "Ecuación de Mincer", especificacion, muestra,
          bloques: [E.bloqueComun("Ecuación de Mincer", m, nk)], insumos: [y, Xk, w, cl],
          diagnosticos: { ...diag, covarianza: m.V, gl: m.df }, avisos });
        if (A4().reproBtn) A4().reproBtn("mdMin", "ecuacion_mincer.py", () => ({
          titulo: "Ecuación de Mincer, " + qLab(trimestre), y, X: Xk, names: nk, se, cl, w,
          b: m.b, V: m.V, diagnostics: diag, metodo: metodo + " · " + m.tipo,
          metadata: { ...especificacion, muestra, avisos: [...avisos, ...m.warn] }
        }));
      }
      // Regresión por cuantiles sobre una submuestra fija para que sea rápida
      const R0 = E.rng(17), sub = rows.length > 5000 ? rows.filter(() => R0.u() < 5000 / rows.length) : rows;
      const Xs = sub.map(i => { const ex = Math.max(0, Q.ed[i] - AEi(i) - 6); return [1, AEi(i), ex, ex * ex / 100, Q.sx[i] === 2 ? 1 : 0, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Math.log(Q.h[i]), Q.co[i] === 2 ? 1 : 0, Q.co[i] === 1 ? 1 : 0]; });
      const ys = sub.map(i => Math.log(Q.y[i])), ws = wm === "none" ? null : sub.map(wsel), TAU = [0.1, 0.25, 0.5, 0.75, 0.9];
      const keepQ = (Xs[0] || []).map((_, j) => j === 0 || Xs.some(x => x[j] !== Xs[0][j])), XsK = Xs.map(x => x.filter((_, j) => keepQ[j])), pos = j => keepQ[j] ? keepQ.slice(0, j).filter(Boolean).length : -1;
      const qb = TAU.map(t => E.qreg(ys, XsK, t, ws));
      if (qb.some(b => !b)) { if (CH.mdQr) { CH.mdQr.destroy(); delete CH.mdQr; } }
      else { const dsq = [ds("Años de educación (% por año)", qb.map(b => b[pos(1)] * 100), 0, { pointRadius: 3 })]; if (pos(4) > 0) dsq.push(ds("Mujer (%)", qb.map(b => (Math.exp(b[pos(4)]) - 1) * 100), 1, { pointRadius: 3 })); if (pos(5) > 0) dsq.push(ds("Asalariado sin aportes (%)", qb.map(b => (Math.exp(b[pos(5)]) - 1) * 100), 3, { pointRadius: 3 }));
        chart("mdQr", { type: "line", data: { labels: TAU.map(t => "p" + Math.round(t * 100)), datasets: dsq }, options: { scales: { x: { title: { display: true, text: "Cuantil del ingreso" } }, y: { title: { display: true, text: "Efecto aproximado (%)" } } } } }); }
      // Oaxaca-Blinder del ingreso horario
      const ox = mz.filter(i => wm === "none" || wsel(i) > 0), XO = i => { const ex = Math.max(0, Q.ed[i] - AEi(i) - 6); return [1, AEi(i), ex, ex * ex / 100, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Q.co[i] === 2 ? 1 : 0, Q.co[i] === 1 ? 1 : 0]; };
      const lwh = i => Math.log(Q.y[i] / (Q.h[i] * 4.3)), gV = ox.filter(i => Q.sx[i] === 1), gM = ox.filter(i => Q.sx[i] === 2);
      const oa = gV.length > 50 && gM.length > 50 ? E.oaxaca(gV.map(lwh), gV.map(XO), gV.map(i => wm === "none" ? 1 : wsel(i)), gM.map(lwh), gM.map(XO), gM.map(i => wm === "none" ? 1 : wsel(i))) : null;
      const ON = ["Constante", "Educación", "Experiencia", "Experiencia²", "Sin aportes", "Cuenta propia", "Patrón"];
      const oaL = oa ? E.lecturaOaxaca(oa, "varones", "mujeres") : null;
      $("mdOax").innerHTML = oa ? `<div class="tiles" style="margin:6px 0 10px">${oaL.tiles.map((t, j) => `<div class="tile${j ? "" : " key"}"><div class="l">${t[0]}</div><div class="v">${t[1]}</div><div class="d">${t[2]}</div></div>`).join("")}</div><p>${esc(oaL.texto)}</p><table><thead><tr><th>Variable</th><th>Parte explicada</th><th>Media varones</th><th>Media mujeres</th></tr></thead><tbody>${ON.slice(1).map((n, j) => `<tr><td>${n}</td><td>${sg(oa.expl[j + 1], 3)}</td><td>${nf(oa.mA[j + 1], 2)}</td><td>${nf(oa.mB[j + 1], 2)}</td></tr>`).join("")}</tbody></table><p class="note">Parte explicada por variable, en puntos de log: un valor negativo indica que esa característica favorece a las mujeres (por ejemplo, más años de educación).</p>` : '<p class="msg warn">Pocos casos para la descomposición con este filtro.</p>';
      $("mdMin").tBodies[0].innerHTML = m ? nk.map((n, i) => `<tr><td>${esc(n)}</td><td>${nf(m.b[i], 3)}${stars(m.p[i])}</td><td>${nf(m.se[i], 3)}</td><td>${DUM.includes(n) ? sg((Math.exp(m.b[i]) - 1) * 100) + "%" : n === "Años de educación" ? sg(m.b[i] * 100) + "% por año" : n === "Log de horas" ? "elasticidad" : ""}</td><td>${m.p[i] < 0.001 ? "<0,001" : nf(m.p[i], 3)}</td></tr>`).join("") : "";
      if ($("mdMinN")) $("mdMinN").textContent = m ? nf(m.n, 0) + " observaciones · R² " + nf(m.r2, 3) + "." : "";
    }
    ["mdQ", "mdReg", "mdSexo", "mdEdad", "mdNe", "mdW", "mdPop", "mdSe"].forEach(id => $(id) && $(id).addEventListener("change", mdRun));
    // v36 (Etapa 6): filtro por nivel educativo; «pri» agrupa sin instrucción y primaria
    const NE_GRUPO = v => !v ? null : v === "pri" ? [7, 1, 2] : [+v];
    let mdCur = "ev";
    // Revisión 14 (158): cada vista de microdatos declara el contexto efectivo de su cálculo (universo, unidad, filtros, N original,
    // N filtrado, N efectivo, ponderador, población expandida y exclusiones). La barra de contexto lo muestra tal cual; no cuenta la base.
    const EPHCTX = {};
    const ctxEPH = (vista, c) => { EPHCTX[vista] = Object.assign({ vista, generado: Date.now() }, c); if (window.APP && window.APP.pintarCtxEPH) window.APP.pintarCtxEPH(); };
    const MDR = { ev: evRun, tr: mdRun }, MDB = { ev: "mdEv", tr: "mdTr" };
    $("mdSub").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; mdCur = b.dataset.v; $("mdSub").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); for (const k in MDB) $(MDB[k]).hidden = k !== mdCur; MDR[mdCur](); });
    return { EPHCTX, ctxEPH, MDR, MDB, loadQ, getMd: () => mdCur, setMd: v => { mdCur = v; } };
  };

  /* ======================================================================================================================
     metodosEPH · estados laborales, selección (Heckman), duración del desempleo, transiciones y descomposición de brechas · antes app2.js (MICRODATOS). Transiciones se ve en Empleo e ingresos; los otros cuatro, en Análisis › Aplicaciones empíricas (los ubica la parte «organizacion»)
     ====================================================================================================================== */
  ETAPAS.metodosEPH = function (c) {
    const { $, A, AE, CH, E, RGN, cell, chart, ds, esc, loadQ, nf, qLab, sg, stars, tile } = c;
    const RGS = [43, 40, 41, 42, 44];
    function mlRun() { E.invalidarComun?.("mdMl"); loadQ($("mlQ").value, mlCalc, "mlLoad"); }
    function mlCalc(Q) {
      const xs = [...$("mlX").querySelectorAll("input:checked")].map(i => i.value);
      const names = ["Constante"]; if (xs.includes("edu")) names.push("Años de educación"); if (xs.includes("edad")) names.push("Edad", "Edad² / 100"); if (xs.includes("mujer")) names.push("Mujer"); if (xs.includes("k5")) names.push("Hijos menores de 6"); if (xs.includes("reg")) RGS.forEach(r => names.push("Región " + RGN[r]));
      const row = i => { const r = [1]; if (xs.includes("edu")) r.push(AE[Q.ne[i]]); if (xs.includes("edad")) r.push(Q.ed[i], Q.ed[i] ** 2 / 100); if (xs.includes("mujer")) r.push(Q.sx[i] === 2 ? 1 : 0); if (xs.includes("k5")) r.push(Q.k5[i]); if (xs.includes("reg")) RGS.forEach(g => r.push(Q.rg[i] === g ? 1 : 0)); return r; };
      const X = [], y = [], w = [];
      for (let i = 0; i < Q.ed.length; i++) { if (Q.ed[i] < 25 || Q.ed[i] > 64 || AE[Q.ne[i]] == null || Q.es[i] < 1 || Q.es[i] > 3) continue; const s = Q.es[i] === 3 ? 0 : Q.es[i] === 2 ? 1 : (Q.co[i] === 3 && Q.fo[i] === 1 ? 2 : 3); X.push(row(i)); y.push(s); w.push(Q.w[i]); }
      A.ctxEPH("ml", { trimestre: $("mlQ").value, unidad: "personas", universo: "personas de 25 a 64 años de los 31 aglomerados urbanos", filtros: ["25 a 64 años", "nivel educativo informado", "condición de actividad informada"],
        n_original: Q.ed.length, n_filtrado: y.length, n_efectivo: y.length, ponderador: "PONDERA", poblacion: w.reduce((a, b) => a + b, 0), exclusiones: [] });
      const r = E.mlogit(y, X, w, 4);
      if (!r) { $("mlTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "revisá la muestra") + '</p>'; return; }
      const CAT = ["Inactivo", "Desocupado", "Asalariado formal", "Informal o independiente"];
      E.capturarComun?.('mdMl',{metodo:'Logit multinomial',nombre:'Estados laborales',especificacion:{trimestre:$("mlQ").value,x:xs,base:CAT[0],ponderador:'PONDERA'},muestra:E.muestraTrimestreComun($("mlQ").value,y.length),bloques:[...CAT.slice(1).map((c,j)=>E.bloqueComun(c,{b:r.b.slice(j*r.k,(j+1)*r.k),se:r.se.slice(j*r.k,(j+1)*r.k),p:r.p.slice(j*r.k,(j+1)*r.k)},names,y.length)),...CAT.map((c,j)=>E.bloqueComun('Efectos marginales · '+c,{b:r.ame[j]},names,y.length))],insumos:[y,X,w],diagnosticos:{r2:r.r2,convergio:r.conv},avisos:['EPH: inferencia exploratoria; efectos marginales en proporciones, no pp.',...(r.warn||[])]});
      $("mlTiles").innerHTML = [tile("Observaciones", nf(y.length, 0), "Personas de 25 a 64 años", true)].concat(CAT.map((c, j) => tile(c, nf(r.shares[j] * 100, 1) + "%", "Proporción ponderada")), [tile("Pseudo R² de McFadden", nf(r.r2, 3), "")]).join("");
      if (r.warn && r.warn.length) $("mlTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + r.warn.map(esc).join(" ") + '</p>');
      $("mlTab").tBodies[0].innerHTML = names.slice(1).map((n, a) => `<tr><td>${esc(n)}</td>${[0, 1, 2, 3].map(j => `<td>${sg(r.ame[j][a + 1] * 100, 2)}</td>`).join("")}</tr>`).join("");
      const mean = names.map((_, j) => X.reduce((s, row, i) => s + row[j] * w[i], 0) / w.reduce((s, v) => s + v, 0)), ie = names.indexOf("Años de educación");
      if (ie > 0) { const E0 = Array.from({ length: 18 }, (_, k) => k); const P = E0.map(e => { const x = mean.slice(); x[ie] = e; return r.probs(x); });
        chart("mlC", { type: "line", data: { labels: E0, datasets: CAT.map((c, j) => ds(c, P.map(p => p[j] * 100), [3, 1, 0, 2][j])) }, options: { scales: { x: { title: { display: true, text: "Años de educación" } }, y: { title: { display: true, text: "Probabilidad (%)" } } } } }); }
    }
    $("mlQ").addEventListener("change", mlRun); $("mlX").addEventListener("change", mlRun);

    function hkRun() { E.invalidarComun?.("mdHk"); loadQ($("hkQ").value, hkCalc, "hkLoad"); }
    function hkCalc(Q) {
      const Z = [], sel = [], wz = [], idx = [], yv = [], Xv = [];
      for (let i = 0; i < Q.ed.length; i++) { if (Q.sx[i] !== 2 || Q.ed[i] < 25 || Q.ed[i] > 60 || AE[Q.ne[i]] == null) continue; const ex = Math.max(0, Q.ed[i] - AE[Q.ne[i]] - 6), s = Q.es[i] === 1 && Q.y[i] > 0 && Q.h[i] > 0 && Q.wi[i] > 0 ? 1 : 0;
        Z.push([1, AE[Q.ne[i]], ex, ex * ex / 100, Q.k5[i], Q.k14[i], Q.pa[i] === 2 ? 1 : 0]); sel.push(s); wz.push(Q.w[i]); if (s) { idx.push(Z.length - 1); yv.push(Math.log(Q.y[i] / (Q.h[i] * 4.3))); Xv.push([1, AE[Q.ne[i]], ex, ex * ex / 100]); } }
      A.ctxEPH("hk", { trimestre: $("hkQ").value, unidad: "personas", universo: "Heckman: mujeres de 25 a 60 años; Tobit: personas de 18 a 64 años (31 aglomerados urbanos)", filtros: ["Heckman: mujeres de 25 a 60 años", "nivel educativo informado"],
        n_original: Q.ed.length, n_filtrado: Z.length, n_efectivo: Z.length, n_detalle: "ecuación de selección " + Z.length + "; ecuación de salarios " + idx.length + " ocupadas con ingreso y horas",
        ponderador: "PONDERA", poblacion: wz.reduce((a, b) => a + b, 0), exclusiones: [Z.length - idx.length + " sin ingreso u horas: entran solo a la ecuación de selección"] });
      const h = E.heckman(sel, Z, wz, yv, Xv, idx);
      if (!h || !h.ols) { $("hkTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "revisá la muestra") + '</p>'; return; }
      const ZN = ["Constante", "Años de educación", "Experiencia", "Experiencia² / 100", "Hijos menores de 6", "Hijos menores de 14", "Es cónyuge"], p = h.probit, o = h.ols, n0 = h.naive;
      $("hkTab").tBodies[0].innerHTML = ZN.map((n, j) => `<tr><td>${n}</td><td>${cell(p.b[j], p.se[j], p.p[j])}</td><td>${j < 4 ? cell(n0.b[j], n0.se[j], n0.p[j]) : ""}</td><td>${j < 4 ? cell(o.b[j], o.se[j], o.p[j]) : ""}</td></tr>`).join("") + `<tr><td>Razón inversa de Mills (λ)</td><td></td><td></td><td>${cell(o.b[4], o.se[4], o.p[4])}</td></tr>`;
      $("hkTiles").innerHTML = [tile("Participación con ingreso declarado", nf(p.ybar * 100, 1) + "%", "Mujeres de 25 a 60 años", true), tile("Retorno a la educación", nf(n0.b[1] * 100, 2) + "% → " + nf(o.b[1] * 100, 2) + "%", "Sin corregir → corregido"), tile("Coeficiente de λ", nf(o.b[4], 3), o.p[4] < 0.05 ? "Hay selección significativa" : "No se detecta selección (p = " + nf(o.p[4], 2) + ")")].join("");
      const Xt = [], yt = [], wt = [];
      for (let i = 0; i < Q.ed.length; i++) { if (Q.ed[i] < 18 || Q.ed[i] > 64 || AE[Q.ne[i]] == null || (Q.es[i] === 1 && Q.h[i] <= 0)) continue; Xt.push([1, AE[Q.ne[i]], Q.sx[i] === 2 ? 1 : 0, Q.k5[i], Q.ed[i], Q.ed[i] ** 2 / 100]); yt.push(Q.es[i] === 1 ? Math.min(Q.h[i], 98) : 0); wt.push(Q.w[i]); }
      const tb = E.tobit(yt, Xt, wt), ol = E.ols(yt, Xt, { w: wt, se: "hc1" }), pos = yt.map((v, i) => v > 0 ? i : -1).filter(i => i >= 0), op = E.ols(pos.map(i => yt[i]), pos.map(i => Xt[i]), { w: pos.map(i => wt[i]), se: "hc1" });
      if (tb && tb.warn.length) $("hkTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + tb.warn.map(esc).join(" ") + '</p>');
      const TN = ["Constante", "Años de educación", "Mujer", "Hijos menores de 6", "Edad", "Edad² / 100"];
      E.capturarComun?.('mdHk',{metodo:'Heckman / Tobit',nombre:'Selección salarial y horas trabajadas',especificacion:{trimestre:$("hkQ").value,seleccion:'mujeres 25–60',tobit:'personas 18–64',ponderador:'PONDERA'},muestra:{...E.muestraTrimestreComun($("hkQ").value,Q.ed.length),multiuniverso:true},bloques:[E.bloqueComun('Probit selección',p,ZN,Z.length),E.bloqueComun('Salario sin corregir',n0,ZN.slice(0,4),idx.length),E.bloqueComun('Salario corregido',o,[...ZN.slice(0,4),'Mills'],idx.length),...(tb?[E.bloqueComun('Tobit horas',tb,TN,yt.length)]:[]),...(ol?[E.bloqueComun('MCO horas con ceros',ol,TN,yt.length)]:[]),...(op?[E.bloqueComun('MCO horas positivas',op,TN,pos.length)]:[])],insumos:[sel,Z,wz,yv,Xv,idx,yt,Xt,wt],avisos:['Cada bloque tiene su propia muestra; exclusiones discutibles e inferencia EPH exploratoria.']});
      $("tbTab").tBodies[0].innerHTML = tb ? TN.map((n, j) => `<tr><td>${n}</td><td>${cell(tb.b[j], tb.se[j], tb.p[j])}</td><td>${j ? sg(tb.ame[j], 2) : ""}</td><td>${cell(ol.b[j], ol.se[j], ol.p[j])}</td><td>${cell(op.b[j], op.se[j], op.p[j])}</td></tr>`).join("") + `<tr><td>σ</td><td>${nf(tb.sigma, 2)}</td><td></td><td></td><td></td></tr>` : "";
      $("hkMsg").innerHTML = `<p class="msg">En Heckman, el signo de λ indica la dirección de la selección: si es positivo, las mujeres que trabajan tienen salarios potenciales más altos que las que no. Las restricciones de exclusión (hijos y ser cónyuge) tienen que afectar la participación pero no el salario, un supuesto discutible. Los errores de la segunda etapa son robustos y están corregidos por haber estimado λ en la primera etapa (varianza en dos etapas, al estilo de Murphy y Topel, 1985). En el Tobit, el coeficiente se refiere a la variable latente; el efecto marginal sobre las horas esperadas es más chico porque combina el margen extensivo y el intensivo. MCO con ceros y MCO solo con positivos están sesgados hacia cero en direcciones distintas.</p>`;
    }
    $("hkQ").addEventListener("change", hkRun);

    // v56: el panel de duración (eph_desoc.js) se carga a pedido; los selectores se arman cuando llega
    let D = null;
    ECO_DIFERIDO.alCargar("eph_desoc", () => {
      D = window.EPH_DESOC;
      $("duFrom").innerHTML = $("duTo").innerHTML = D.qs.slice(0, -1).map((q, i) => `<option value="${i}">${qLab(q)}</option>`).join("");
      $("duFrom").value = "0"; $("duTo").value = String(D.qs.length - 2);
    });
    const DUR = ["Menos de 1 mes", "1 a 3 meses", "3 a 6 meses", "6 a 12 meses", "Más de 1 año"];
    function durRun() { if (!D) { ECO_DIFERIDO.cargar("eph_desoc").then(durRun, e => { $("duTiles").innerHTML = '<p class="msg warn">' + esc(e.message) + '</p>'; }); return; }
      E.invalidarComun?.("mdDur");
      const f = +$("duFrom").value, t = +$("duTo").value, by = $("duBy").value;
      const ix = D.q.map((q, i) => q >= f && q <= t && D.out[i] !== 2 ? i : -1).filter(i => i >= 0); // salidas a inactividad: censuradas
      const nPer = D.q.filter(q => q >= f && q <= t).length;
      A.ctxEPH("dur", { trimestre: qLab(D.qs[f]) + " a " + qLab(D.qs[t + 1]), unidad: "desocupados seguidos en el panel rotativo", universo: "desocupados de los 31 aglomerados que vuelven a ser encuestados el trimestre siguiente", filtros: ["período elegido"],
        n_original: D.q.length, n_filtrado: nPer, n_efectivo: ix.length, ponderador: "PONDERA", poblacion: ix.reduce((s, i) => s + D.w[i], 0), exclusiones: [nPer - ix.length + " que pasan a la inactividad (censura)"] });
      if (ix.length < 200) { $("duTiles").innerHTML = '<p class="msg warn">Pocas observaciones en ese período (' + ix.length + ").</p>"; return; }
      const grp = i => by === "sx" ? (D.sx[i] === 2 ? "Mujeres" : "Varones") : by === "edu" ? (AE[D.ne[i]] != null && AE[D.ne[i]] >= 12 ? "Secundaria completa o más" : "Menos que secundaria") : (D.ed[i] < 30 ? "Menos de 30" : D.ed[i] < 50 ? "30 a 49" : "50 y más");
      const G = [...new Set(ix.map(grp))].sort();
      const haz = (sel) => DUR.map((_, d) => { let a = 0, b = 0; sel.forEach(i => { if (D.du[i] === d + 1) { b += D.w[i]; if (D.out[i] === 0) a += D.w[i]; } }); return b ? a / b : null; });
      const H = G.map(g => haz(ix.filter(i => grp(i) === g))), Hall = haz(ix);
      chart("duC1", { type: "line", data: { labels: DUR, datasets: G.map((g, j) => ds(g, H[j].map(v => v == null ? null : v * 100), j, { pointRadius: 3, tension: 0 })) }, options: { scales: { x: { title: { display: true, text: "Tiempo buscando trabajo" } }, y: { title: { display: true, text: "% que consigue empleo" } } } } });
      const surv = h => { const steps = [h[0] != null && h[1] != null ? (h[0] + h[1]) / 2 : h[1], h[2], h[3], h[3], h[4], h[4], h[4], h[4]]; let S = 1; return [100].concat(steps.map(x => (S *= 1 - (x || 0)) * 100)); };
      chart("duC2", { type: "line", data: { labels: ["0", "1", "2", "3", "4", "5", "6", "7", "8"], datasets: G.map((g, j) => ds(g, surv(H[j]), j, { tension: 0 })) }, options: { scales: { x: { title: { display: true, text: "Trimestres desde el inicio de la búsqueda" } }, y: { min: 0, max: 100, title: { display: true, text: "% que sigue desocupado" } } } } });
      const X = [], y = [], w = [], RG2 = [43, 40, 41, 42, 44];
      ix.forEach(i => { const r = [1]; for (let d = 2; d <= 5; d++) r.push(D.du[i] === d ? 1 : 0); r.push(D.sx[i] === 2 ? 1 : 0, D.ed[i] < 25 ? 1 : 0, D.ed[i] >= 50 ? 1 : 0, AE[D.ne[i]] != null && AE[D.ne[i]] >= 12 ? 1 : 0); RG2.forEach(g => r.push(D.rg[i] === g ? 1 : 0)); X.push(r); y.push(D.out[i] === 0 ? 1 : 0); w.push(D.w[i]); });
      const m = E.cloglog(y, X, w), NM = ["Constante", "Busca hace 1 a 3 meses", "Busca hace 3 a 6 meses", "Busca hace 6 a 12 meses", "Busca hace más de 1 año", "Mujer", "Menor de 25 años", "50 años o más", "Secundaria completa o más"].concat(RG2.map(g => "Región " + RGN[g]));
      if(m)E.capturarComun?.('mdDur',{metodo:'Cloglog',nombre:'Duración del desempleo',especificacion:{desde:D.qs[f],hasta:D.qs[t+1],ponderador:'PONDERA'},muestra:{n:ix.length,desde:E.qmesComun(D.qs[f]),hasta:E.qmesComun(D.qs[t+1]),frecuencia:'T'},bloques:[E.bloqueComun('Riesgo discreto',m,NM,ix.length)],insumos:[y,X,w,ix],avisos:['Duración agrupada, censura y diseño EPH: lectura exploratoria.']});
      $("duTab").tBodies[0].innerHTML = m ? NM.map((n, j) => `<tr><td>${n}</td><td>${nf(m.b[j], 3)}${stars(m.p[j])}</td><td>${j ? nf(Math.exp(m.b[j]), 2) : ""}</td><td>${nf(m.se[j], 3)}</td><td>${m.p[j] < 0.001 ? "<0,001" : nf(m.p[j], 3)}</td></tr>`).join("") + `<tr><td colspan="5" class="small mute">Categorías base: busca hace menos de 1 mes, varón, de 25 a 49 años, sin secundaria completa y en el GBA.</td></tr>` : "";
      const ex = y.reduce((s, v, i) => s + v * w[i], 0) / w.reduce((a, b) => a + b, 0), lt = ix.filter(i => D.du[i] === 5).reduce((s, i) => s + D.w[i], 0) / ix.reduce((s, i) => s + D.w[i], 0);
      $("duTiles").innerHTML = [tile("Desocupados seguidos", nf(ix.length, 0), qLab(D.qs[f]) + " a " + qLab(D.qs[t + 1]), true), tile("Consiguen empleo en un trimestre", nf(ex * 100, 1) + "%", "Promedio ponderado"), tile("Buscan hace más de un año", nf(lt * 100, 1) + "%", "Desempleo de larga duración"), tile("Razón de riesgos, más de 1 año", m ? nf(Math.exp(m.b[4]), 2) : "–", "Respecto de menos de 1 mes")].join("");
      if (m && m.warn && m.warn.length) $("duTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + m.warn.map(esc).join(" ") + '</p>');
      $("duMsg").innerHTML = `<p class="msg">La EPH pregunta cuánto hace que la persona busca trabajo, así que las duraciones están agrupadas en tramos y la supervivencia se aproxima encadenando las tasas de salida de cada tramo. Las salidas a la inactividad se tratan como censura. Una razón de riesgos menor que 1 en los tramos largos indica dependencia negativa de la duración: cuanto más tiempo se lleva buscando, más difícil es salir, aunque parte de ese patrón puede deberse a heterogeneidad no observada entre personas.</p>`;
    }
    ["duFrom", "duTo", "duBy"].forEach(id => $(id).addEventListener("change", durRun));

    const TR = window.EPH_TRANS, ST = ["Asalariado formal", "Asalariado informal", "Independiente", "Desocupado", "Inactivo"];
    $("trQ").innerHTML = TR.map((t, i) => `<option value="${i}">${qLab(t.q)} → ${qLab(TR[i + 1] ? TR[i + 1].q : (+t.q.slice(-1) === 4 ? (+t.q.slice(0, 4) + 1) + "T1" : t.q.slice(0, 5) + (+t.q.slice(-1) + 1)))}</option>`).join(""); $("trQ").value = String(TR.length - 1);
    function trnRun() {
      const T = TR[+$("trQ").value], g = $("trG").value, M = T[g], P = M.map(r => { const s = r.reduce((a, b) => a + b, 0); return r.map(v => s ? v / s * 100 : 0); });
      A.ctxEPH("trn", { trimestre: $("trQ").selectedOptions[0].textContent, unidad: "personas del panel", universo: "personas de 14 años y más de los 31 aglomerados encuestadas en dos trimestres seguidos", agregado: true,
        cobertura: "matrices de transición ponderadas ya agregadas por trimestre; el paquete no trae los registros individuales del panel", ponderador: "PONDERA", poblacion: M.flat().reduce((a, b) => a + b, 0) });
      $("trMat").innerHTML = `<table><thead><tr><th>Desde \\ hacia</th>${ST.map(s => `<th>${s}</th>`).join("")}</tr></thead><tbody>${P.map((r, i) => `<tr><td><b>${ST[i]}</b></td>${r.map((v, j) => `<td style="${i === j ? "font-weight:800" : ""}">${nf(v, 1)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      $("trTiles").innerHTML = [tile("Formales que siguen formales", nf(P[0][0], 1) + "%", "En el trimestre siguiente", true), tile("Informales que pasan a formales", nf(P[1][0], 1) + "%", ""), tile("Desocupados que consiguen empleo", nf(P[3][0] + P[3][1] + P[3][2], 1) + "%", "Formal " + nf(P[3][0], 1) + "%"), tile("Personas pareadas", nf(T.n, 0), "Total del par de trimestres")].join("");
      const [a, b] = $("trS").value.split("-").map(Number);
      $("trST").textContent = "Evolución: de " + ST[a].toLowerCase() + " a " + ST[b].toLowerCase();
      chart("trC", { type: "line", data: { labels: TR.map(t => qLab(t.q)), datasets: [ds("% de la fila", TR.map(t => { const r = t[g][a], s = r.reduce((x, y) => x + y, 0); return s ? r[b] / s * 100 : null; }), 0, { pointRadius: 2 })] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "%" } } } } });
    }
    ["trQ", "trG", "trS"].forEach(id => $(id).addEventListener("change", trnRun));

    function dcRun() { E.invalidarComun?.("mdDec2"); loadQ($("dcQ").value, dcCalc, "dcLoad"); }
    function dcCalc(Q) { $("dcTiles").replaceChildren(); $("dcNL").replaceChildren(); for(const id of ["dcC","dcC2"])if(CH[id]){CH[id].destroy();delete CH[id];} $("dcMsg").replaceChildren();
      const G = $("dcG").value, ref = $("dcR").value, ex = i => Math.max(0, Q.ed[i] - AE[Q.ne[i]] - 6);
      const inA = i => G === "sx" ? Q.sx[i] === 1 : G === "fo" ? Q.fo[i] === 1 : Q.rg[i] === 1;
      const base = i => Q.es[i] === 1 && Q.y[i] > 0 && Q.h[i] > 0 && Q.wi[i] > 0 && AE[Q.ne[i]] != null && (G !== "fo" || (Q.co[i] === 3 && (Q.fo[i] === 1 || Q.fo[i] === 2)));
      const Xf = i => G === "fo" ? [1, AE[Q.ne[i]], ex(i), ex(i) ** 2 / 100, Q.sx[i] === 2 ? 1 : 0] : [1, AE[Q.ne[i]], ex(i), ex(i) ** 2 / 100, Q.co[i] === 3 && Q.fo[i] === 2 ? 1 : 0, Q.co[i] === 2 ? 1 : 0].concat(G === "rg" ? [Q.sx[i] === 2 ? 1 : 0] : []);
      const ia = [], ib = []; for (let i = 0; i < Q.ed.length; i++) if (base(i)) (inA(i) ? ia : ib).push(i);
      const lw = i => Math.log(Q.y[i] / (Q.h[i] * 4.3)), W = i => Q.wi[i];
      A.ctxEPH("dec", { trimestre: $("dcQ").value, unidad: "personas", universo: "ocupados de los 31 aglomerados con ingreso, horas y nivel educativo informados" + (G === "fo" ? " (asalariados)" : ""), filtros: ["ocupados con ingreso y horas", "nivel educativo informado"],
        n_original: Q.ed.length, n_filtrado: ia.length + ib.length, n_efectivo: ia.length + ib.length, n_detalle: ia.length + " en el primer grupo y " + ib.length + " en el segundo", ponderador: "PONDIIO", poblacion: ia.concat(ib).reduce((s, i) => s + Q.wi[i], 0), exclusiones: [] });
      const o = E.oaxaca2(ia.map(lw), ia.map(Xf), ia.map(W), ib.map(lw), ib.map(Xf), ib.map(W), ref);
      const GN = { sx: ["varones", "mujeres"], fo: ["formales", "informales"], rg: ["GBA", "resto del país"] }[G];
      if (!o) { $("dcTiles").innerHTML = '<p class="msg warn">No se pudo estimar.</p>'; return; }
      const oL = E.lecturaOaxaca(o, GN[0], GN[1]); [...$("dcR").options].forEach((op, j) => { if (j < 2) op.textContent = "Los de " + GN[j]; });
      $("dcTiles").innerHTML = oL.tiles.map((t, j) => tile(t[0], t[1], t[2], !j)).join("") + tile("Tres partes: características, coeficientes e interacción", o.triple.map(v => nf(v, 3)).join(" / "), "puntos log, con los coeficientes de " + GN[1]) + `<p style="grid-column:1/-1;margin:4px 0 0">${oL.texto}</p>`;
      const TAU = [0.1, 0.25, 0.5, 0.75, 0.9], R0 = E.rng(5), sa = ia.length > 4000 ? ia.filter(() => R0.u() < 4000 / ia.length) : ia, sb = ib.length > 4000 ? ib.filter(() => R0.u() < 4000 / ib.length) : ib;
      const rq = TAU.map(t => { const ra = E.rif(sa.map(lw), sa.map(W), t), rb = E.rif(sb.map(lw), sb.map(W), t); const oa = E.ols(ra.rif, sa.map(Xf), { w: sa.map(W) }), ob = E.ols(rb.rif, sb.map(Xf), { w: sb.map(W) }); if (!oa || !ob) return null; const mean = (ix) => ix.length ? Xf(ix[0]).map((_, j) => ix.reduce((s, i) => s + Xf(i)[j] * W(i), 0) / ix.reduce((s, i) => s + W(i), 0)) : null; const mA = mean(sa), mB = mean(sb); const gap = ra.q - rb.q, Ex = mA.reduce((s, v, j) => s + (v - mB[j]) * oa.b[j], 0); return { gap, Ex, Un: gap - Ex }; });
      if (rq.every(Boolean)) chart("dcC", { type: "line", data: { labels: TAU.map(t => "p" + t * 100), datasets: [ds("Brecha", rq.map(z => z.gap), 1, { pointRadius: 3 }), ds("Explicada", rq.map(z => z.Ex), 0, { pointRadius: 3 }), ds("No explicada", rq.map(z => z.Un), 3, { pointRadius: 3, borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Cuantil" } }, y: { title: { display: true, text: "Diferencia en log" } } } } });
      const all = sa.concat(sb), Xp = i => [1, AE[Q.ne[i]], ex(i), ex(i) ** 2 / 100, Q.sx[i] === 2 ? 1 : 0];
      const uq = TAU.map(t => E.uqr(all.map(lw), all.map(Xp), all.map(W), t)), cq = TAU.map(t => E.qreg(all.map(lw), all.map(Xp), t, all.map(W)));
      chart("dcC2", { type: "line", data: { labels: TAU.map(t => "p" + t * 100), datasets: [ds("No condicional (RIF)", uq.map(u => u ? u.b[1] * 100 : null), 0, { pointRadius: 3 }), ds("Condicional", cq.map(b => b ? b[1] * 100 : null), 1, { pointRadius: 3, borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Cuantil" } }, y: { title: { display: true, text: "% por año de educación" } } } } });
      // Descomposición no lineal de la informalidad de asalariados
      const GA = G === "fo" ? "sx" : G, inA2 = i => GA === "sx" ? Q.sx[i] === 1 : Q.rg[i] === 1, GN2 = { sx: ["varones", "mujeres"], rg: ["GBA", "resto del país"] }[GA];
      const ja = [], jb = []; for (let i = 0; i < Q.ed.length; i++) if (Q.es[i] === 1 && Q.co[i] === 3 && (Q.fo[i] === 1 || Q.fo[i] === 2) && AE[Q.ne[i]] != null) (inA2(i) ? ja : jb).push(i);
      const Xn = i => [1, AE[Q.ne[i]], Q.ed[i], Q.ed[i] ** 2 / 100], yn = i => Q.fo[i] === 2 ? 1 : 0;
      const nl = E.oaxacaNL(ja.map(yn), ja.map(Xn), ja.map(i => Q.w[i]), jb.map(yn), jb.map(Xn), jb.map(i => Q.w[i]));
      $("dcNL").innerHTML = nl ? `<table><thead><tr><th>Informalidad de asalariados</th><th>${GN2[0]}</th><th>${GN2[1]}</th><th>Brecha</th><th>Explicada</th><th>No explicada</th></tr></thead><tbody><tr><td>Puntos porcentuales</td><td>${nf(nl.yA * 100, 1)}</td><td>${nf(nl.yB * 100, 1)}</td><td>${sg(nl.gap * 100, 1)}</td><td>${sg(nl.E * 100, 1)}</td><td>${sg(nl.U * 100, 1)}</td></tr></tbody></table>` : "";
      const vars=['Constante','Educación','Experiencia','Experiencia² / 100',...(G==='fo'?['Mujer']:['Sin aportes','Cuenta propia',...(G==='rg'?['Mujer']:[])])];
      E.capturarComun?.('mdDec2',{metodo:'Oaxaca-Blinder / RIF',nombre:'Descomposiciones EPH · '+GN.join(' / '),especificacion:{trimestre:$('dcQ').value,grupo:G,referencia:ref,ponderador:'PONDIIO',unidad:'log ingreso horario',cuantiles:TAU,semilla:5},muestra:{...E.muestraTrimestreComun($('dcQ').value,Q.ed.length),multiuniverso:true},bloques:[{...E.bloqueComun(GN[0],{b:o.bA},vars,ia.length),universo:GN[0]},{...E.bloqueComun(GN[1],{b:o.bB},vars,ib.length),universo:GN[1]},{...E.bloqueComun('Contribuciones explicadas',{b:o.expl},vars,ia.length+ib.length),universo:'ambos grupos'}],insumos:{a:ia.map(i=>[lw(i),Xf(i),W(i)]),b:ib.map(i=>[lw(i),Xf(i),W(i)]),aRIF:sa,bRIF:sb,aNL:ja.map(i=>[yn(i),Xn(i),Q.w[i]]),bNL:jb.map(i=>[yn(i),Xn(i),Q.w[i]])},diagnosticos:{gap:o.gap,explicada:o.E,no_explicada:o.U,triple:o.triple,rif:rq,cuantil_no_condicional:uq.map(u=>u?.b?.[1]??null),cuantil_condicional:cq.map(b=>b?.[1]??null),n_rif_a:sa.length,n_rif_b:sb.length,no_lineal:nl,n_nl_a:ja.length,n_nl_b:jb.length},avisos:['Descomposición descriptiva; inferencia de diseño complejo no certificada. N principal corresponde a base original; cada bloque informa su muestra.']});
      $("dcMsg").innerHTML = `<p class="msg">El grupo de referencia cambia el reparto entre parte explicada y no explicada, por eso conviene mirar las tres versiones. La versión por cuantiles usa regresiones RIF: muestra si la brecha es más grande abajo ("piso pegajoso") o arriba ("techo de cristal"). Para la informalidad, que es binaria, la descomposición usa un probit con los coeficientes de ${GN2[0]} como referencia.</p>`;
    }
    ["dcQ", "dcG", "dcR"].forEach(id => $(id).addEventListener("change", dcRun));
    Object.assign(A.MDR, { ml: mlRun, hk: hkRun, dur: durRun, trn: trnRun, dec: dcRun });
    Object.assign(A.MDB, { ml: "mdMl", hk: "mdHk", dur: "mdDur", trn: "mdTrn", dec: "mdDec2" });
  };

  /* ======================================================================================================================
     pobreza · pobreza e ingresos · antes app3.js (MICRODATOS: POBREZA E INGRESOS)
     ====================================================================================================================== */
  ETAPAS.pobreza = function (c) {
    const { $, A, AGN, E, PAL, RGN, chart, ds, esc, nf, outs, pesos, qLab, qNext, sg, tile, val } = c;
    const P = window.EPH_POB, OFP = { "2016S2": 30.3, "2023S2": 41.7, "2024S1": 52.9, "2024S2": 38.1, "2025S1": 31.6, "2025S2": 28.2, "2026S1": 32.3 }, OFI = { "2023S1": 9.3, "2023S2": 11.9, "2024S1": 18.1, "2024S2": 8.2, "2025S1": 6.9, "2025S2": 6.3, "2026S1": 7.5 };
    A.POB_OFICIAL = { p: OFP, i: OFI }; // v41 (auditoría H13): el asistente cita el dato oficial por separado
    $("pbQ").innerHTML = P.micro.slice().reverse().map(q => `<option value="${q}">${qLab(q)}</option>`).join("");
    const REGS = [1, 43, 42, 40, 41, 44];
    // Carga de hogares con caché por trimestre y una ficha de solicitud: si llega tarde la respuesta de un trimestre
    // que ya no está elegido, se descarta. Los datos de referencia (canasta, población cubierta) vienen en EPH_POB.meta,
    // así que el cálculo no depende de qué trimestre se cargó antes.
    let pbTok = 0;
    function loadH(q, cb) {
      window.EPH_HOG = window.EPH_HOG || {}; const tok = ++pbTok;
      if (window.EPH_HOG[q]) { $("pbLoad").hidden = true; return cb(window.EPH_HOG[q], q); }
      $("pbLoad").hidden = false; $("pbLoad").textContent = "Cargando los hogares del " + qLab(q) + "…";
      const sc = document.createElement("script"); sc.src = "microdatos/hog_" + q + ".js";
      sc.onload = () => { if (tok !== pbTok) return; $("pbLoad").hidden = true; if (window.EPH_HOG[q]) cb(window.EPH_HOG[q], q); else $("pbLoad").textContent = "La base de hogares del " + qLab(q) + " no tiene el formato esperado."; };
      sc.onerror = () => { if (tok === pbTok) { $("pbLoad").hidden = false; $("pbLoad").textContent = "No se pudo cargar la base de hogares."; } };
      document.body.appendChild(sc);
    }
    function pobRun() { const q = $("pbQ").value; loadH(q, (H, qq) => { if (qq === $("pbQ").value) pobCalc(H, qq); }); }
    // Simulación de primera ronda (sin respuestas de comportamiento ni de precios), separada del dibujo para poder probarla
    A.pobSim = (H, q, o) => E.pobSim(H, q, o, P, REGS);
    function pobCalc(H, q) {
      outs([["pbA", 0], ["pbUn", 0], ["pbJ", 0], ["pbI", 0]]);
      ["pbAo", "pbUo", "pbJo"].forEach(id => $(id).textContent = pesos(val({ pbAo: "pbA", pbUo: "pbUn", pbJo: "pbJ" }[id])));
      // v27 (UX-42): en la vista «Pobreza e indigencia» no se aplica ninguna política simulada; solo en «Microsimulación»
      const conSim = $("mdPob").dataset.modo === "sim", pv = id => conSim ? val(id) : 0;
      const perP = $("pbU").value === "p", S0 = A.pobSim(H, q, { auh: pv("pbA"), uni: pv("pbUn"), jub: pv("pbJ"), inc: pv("pbI"), unit: $("pbU").value });
      const { T, R, hist, histS, nA, ref, sim } = S0, r = (a, b) => a / b * 100;
      A.ctxEPH(conSim ? "msim" : "pob", { trimestre: q, unidad: "hogares", universo: (perP ? "personas" : "hogares") + " de los 31 aglomerados urbanos con ingreso total familiar (el INDEC imputa los no declarados)", filtros: [],
        n_original: H.itf.length, n_filtrado: H.itf.length, n_efectivo: H.itf.length, n_detalle: perP ? "las tasas se expresan en personas: " + H.n.reduce((a, b) => a + b, 0).toLocaleString("es-AR") + " personas en esos hogares" : "", ponderador: "PONDIH", poblacion: T.w, exclusiones: [] });
      $("pbTiles").innerHTML = [tile("Pobreza" + (perP ? "" : " (hogares)"), nf(r(T.p, T.w), 1) + "%" + (sim ? " → " + nf(r(T.ps, T.w), 1) + "%" : ""), qLab(q) + (sim ? ", con las políticas simuladas" : ""), true), tile("Indigencia", nf(r(T.i, T.w), 1) + "%" + (sim ? " → " + nf(r(T.is, T.w), 1) + "%" : ""), ""),
        tile("Pobreza de 0 a 14 años", nf(r(T.kp, T.kw), 1) + "%" + (sim ? " → " + nf(r(T.kps, T.kw), 1) + "%" : ""), "Personas en hogares pobres")].concat(conSim ? [  // v35.1: el costo solo tiene sentido en Transferencias hipotéticas
        tile("Costo directo anual, primera ronda", sim ? nf(S0.pctN, 2) + "% del PIB" : "0", sim ? "País, extrapolado (rango " + nf(S0.pctLo, 2) + "% a " + nf(S0.pctHi, 2) + "%). 31 aglomerados: $" + nf(S0.costA / 1e12, 2) + " billones de " + qLab(q) + " (" + nf(S0.pctU, 2) + "% del PIB)" : "Mové los controles para simular una política")] : []).join("");
      $("pbNote").textContent = `Los montos se fijan en pesos de ${qLab(ref)} y se llevan al trimestre elegido con la canasta básica total del GBA (factor ${nf(S0.sc, 4)}). Niños potencialmente alcanzados por la AUH: ${nf(nA / 1e6, 2)} millones (menores de 18 en hogares sin asalariados registrados ni patrones; beneficiarios potenciales, no efectivos). La EPH capta mal algunas transferencias, así que la pobreza simulada es una aproximación. El costo es la transferencia bruta de primera ronda, sin financiamiento ni respuestas de empleo o precios, dividida por el PIB anualizado del ${qLab(q)}${S0.gdpEst ? " (estimado)" : ""}. Se extrapola al país con el factor ${nf(S0.natF, 2)} = población proyectada (${nf(S0.pop / 1e6, 1)} millones) / población que representan los hogares de la EPH (${nf(S0.popE / 1e6, 1)} millones); el rango supone que fuera de los aglomerados el costo por habitante es entre 20% menor y 20% mayor.`;
      const f = (a, b) => b ? a / b * 100 : null, rowF = (lbl, a0, a1, d) => `<tr><td>${lbl}</td><td>${nf(a0, d)}</td><td>${sim ? nf(a1, d) : "–"}</td><td>${sim ? sg(a1 - a0, d) : "–"}</td></tr>`;
      $("pbFgt").tBodies[0].innerHTML = rowF("Incidencia de la pobreza (FGT0, %)", f(T.p, T.w), f(T.ps, T.w), 2) + rowF("Brecha de pobreza (FGT1, %)", f(T.f1, T.w), f(T.f1s, T.w), 2) + rowF("Severidad (FGT2, %)", f(T.f2, T.w), f(T.f2s, T.w), 3) + rowF("Incidencia de la indigencia (%)", f(T.i, T.w), f(T.is, T.w), 2);
      $("pbFn").textContent = (perP ? "Sobre personas" : "Sobre hogares") + ", " + qLab(q) + ". La brecha promedia cuánto le falta a cada hogar para llegar a la línea (cero si no es pobre) y la severidad eleva esa distancia al cuadrado, así que pesa más a los más pobres. Una transferencia que no saca a nadie de la pobreza baja la brecha y la severidad sin mover la incidencia (Foster, Greer y Thorbecke, 1984).";
      // Serie temporal
      const L = P.q.map(qLab), semAt = s => { const y = s.slice(0, 4), h = s.slice(-1); return P.q.indexOf(y + "T" + (h === "1" ? 2 : 4)); };
      const semP = P.q.map(() => null), semI = P.q.map(() => null), ofP = P.q.map(() => null), ofI = P.q.map(() => null);
      Object.entries(P.sem).forEach(([s, v]) => { const i = semAt(s); if (i >= 0) { semP[i] = v.p; semI[i] = v.i; } });
      Object.entries(OFP).forEach(([s, v]) => { const i = semAt(s); if (i >= 0) ofP[i] = v; }); Object.entries(OFI).forEach(([s, v]) => { const i = semAt(s); if (i >= 0) ofI[i] = v; });
      chart("pbC1", { type: "line", data: { labels: L, datasets: [ds("Pobreza, trimestral", P.nat.map(z => z.p), 1, { borderWidth: 1, borderDash: [3, 3] }), ds("Pobreza, semestral", semP, 1, { pointRadius: 3 }), ds("Pobreza, INDEC", ofP, 7, { showLine: false, pointRadius: 6, pointStyle: "rectRot", borderColor: "#111", backgroundColor: "#111" }),
        ds("Indigencia, semestral", semI, 0, { pointRadius: 3 }), ds("Indigencia, INDEC", ofI, 7, { showLine: false, pointRadius: 5, pointStyle: "rectRot", borderColor: "#555", backgroundColor: "#555" }), ds("Pobreza de 0 a 14 años, trimestral", P.nat.map(z => z.p014), 3, { borderWidth: 1.5 })] }, options: { scales: { x: { ticks: { maxTicksLimit: 11 } }, y: { title: { display: true, text: "% de las personas" } } } } });
      $("pbN2").textContent = qLab(q) + (sim ? ", sin y con las políticas simuladas." : ".");
      const ds2 = [{ label: "Actual", data: REGS.map(g => r(R[g].p, R[g].w)), backgroundColor: PAL[1] }]; if (sim) ds2.push({ label: "Con las políticas", data: REGS.map(g => r(R[g].ps, R[g].w)), backgroundColor: PAL[0] });
      chart("pbC2", { type: "bar", data: { labels: REGS.map(g => RGN[g]), datasets: ds2 }, options: { scales: { x: { ticks: { autoSkip: false, maxRotation: 0 } }, y: { title: { display: true, text: "% pobres" } } } } });
      // v44: el último tramo abierto (4 veces la línea o más) junta toda la cola de ingresos altos; dibujado como una barra de 0,1 deformaba
      // la escala (antes, «2,9 o más» llegaba al 15%). Se grafica hasta 4 y la cola se informa con su porcentaje debajo del gráfico.
      const hw = hist.reduce((a, b) => a + b, 0), NB = hist.length - 1, labs = hist.slice(0, NB).map((_, i) => nf(i / 10, 1));
      const ds3 = [{ label: "Actual", data: hist.slice(0, NB).map(v => v / hw * 100), backgroundColor: hist.slice(0, NB).map((_, i) => i < 10 ? PAL[1] : "rgba(45,121,192,.55)") }]; if (sim) ds3.push({ type: "line", label: "Con las políticas", data: histS.slice(0, NB).map(v => v / hw * 100), borderColor: "#111", backgroundColor: "#111", pointRadius: 0, borderWidth: 2 });
      chart("pbC3", { type: "bar", data: { labels: labs, datasets: ds3 }, options: { scales: { x: { title: { display: true, text: "Ingreso del hogar / línea de pobreza (tramos de 0,1)" }, ticks: { autoSkip: false, maxRotation: 0, callback: (v, i) => i % 5 === 0 ? labs[i] : "" } }, y: { title: { display: true, text: "% de las personas" } } } } });
      { let c = $("pbC3Cola"); if (!c) { c = document.createElement("p"); c.id = "pbC3Cola"; c.className = "small"; $("pbC3").closest(".cv").after(c); }
        const cola = hist[NB] / hw * 100, colaS = sim ? histS[NB] / hw * 100 : null;
        c.innerHTML = `Fuera del gráfico: <b>${nf(cola, 1)}%</b> de las personas vive en hogares con un ingreso de 4 veces la línea o más${sim ? " (" + nf(colaS, 1) + "% con las políticas)" : ""}.`; }
      const near = hist.slice(8, 10).reduce((a, b) => a + b, 0) / hw * 100, above = hist.slice(10, 12).reduce((a, b) => a + b, 0) / hw * 100;
      const qa = qNext(q, -4), ag = P.agl.filter(z => z.q === q).map(z => { const o = P.agl.find(x => x.q === qa && x.ag === z.ag); return { ag: z.ag, p: z.p, o: o ? o.p : null }; }).sort((a, z) => z.p - a.p);
      $("pbTab").tBodies[0].innerHTML = ag.map(z => `<tr><td>${esc(AGN[z.ag] || "Aglomerado " + z.ag)}</td><td>${nf(z.p, 1)}%</td><td>${z.o != null ? nf(z.o, 1) + "%" : "–"}</td><td>${z.o != null ? sg(z.p - z.o, 1) : "–"}</td></tr>`).join("");
      $("pbMsg").innerHTML = `<p class="msg">El cálculo replica el método del INDEC: ingreso total familiar contra la canasta básica regional multiplicada por los adultos equivalentes del hogar. La serie semestral queda entre 0,3 y 0,7 puntos por debajo del dato oficial; para igualarlo habría que subir la canasta entre 0,6% y 1,3%. Esa diferencia no crece con la inflación, así que no se explica solo por usar el promedio trimestral de la canasta: la causa exacta no está identificada y la réplica no es exacta. En el ${qLab(q)}, ${nf(near, 1)}% de las personas vive en hogares con ingresos entre 80% y 100% de su línea y ${nf(above, 1)}% entre 100% y 120%: por eso la pobreza reacciona tanto a pequeños cambios de ingreso o de canasta. Las tasas por aglomerado de un solo trimestre tienen error muestral alto.</p>`;
    }
    $("pbQ").addEventListener("change", pobRun); $("pbU").addEventListener("change", pobRun); ["pbA", "pbUn", "pbJ", "pbI"].forEach(id => $(id).addEventListener("input", pobRun));
    Object.assign(A.MDR, { pob: pobRun }); Object.assign(A.MDB, { pob: "mdPob" });
  };

  /* ======================================================================================================================
     fenomenos · microdatos por fenómeno, con el contexto a la vista, y microsimulación aparte · antes app16.js (sección 3)
     ====================================================================================================================== */
  ETAPAS.fenomenos = function (c) {
    const { $, A, esc, nf } = c;
    /* ---------- 3. Microdatos EPH por fenómeno, con el contexto siempre a la vista (UX-41) y microsimulación aparte (UX-42) ---------- */
    (() => {
      const sub = $("mdSub"), btn = v => sub.querySelector(`button[data-v="${v}"]`);
      const nb = document.createElement("button"); nb.dataset.v = "msim"; nb.setAttribute("aria-pressed", "false"); nb.textContent = "Transferencias hipotéticas"; sub.appendChild(nb);
      // v35.1 (Etapa 6): menú por tema; los modelos propios con microdatos se arman en el constructor de Econometría (app19 agrega los accesos)
      // v36: «Empleo e ingresos» reúne las vistas para mirar; las estimaciones (estados laborales, brechas, selección y censura,
      // duración) pasan a Análisis → Estimación de modelos → Aplicaciones empíricas y las transferencias a Simulación (app21)
      const FEN = [[null, ["ev", "lab", "trn", "ing", "pob"]]];
      const todos = [...sub.querySelectorAll("button[data-v]")]; sub.innerHTML = "";
      const dec = todos.find(b => b.dataset.v === "dec"); if (dec) dec.textContent = "Brechas y descomposiciones";
      for (const [g, ks] of FEN) { const l = ks.map(btn => todos.find(b => b.dataset.v === btn)).filter(Boolean); if (!l.length) continue; if (g) { const s = document.createElement("span"); s.className = "subl"; s.textContent = g; sub.appendChild(s); } l.forEach(b => { b.hidden = false; sub.appendChild(b); }); }
      const pob = A.MDR.pob, modo = m => { $("mdPob").dataset.modo = m; $("mdPob").hidden = false; };  // la caja es compartida: se vuelve a mostrar
      Object.assign(A.MDR, { pob: () => { modo("hist"); pob(); }, msim: () => { modo("sim"); pob(); } }); Object.assign(A.MDB, { msim: "mdPob" });
      // el registro de cajas oculta todas menos la elegida: mdPob se comparte entre dos vistas, así que se reordena el orden de ocultado
      const MDB = A.MDB; delete MDB.msim; MDB.msim = "mdPob";
      const ctx = document.createElement("div"); ctx.className = "estado"; ctx.id = "mdCtx"; $("mdDesc").after(ctx);
      const qlab = q => /^\d{4}T\d$/.test(q || "") ? q.slice(-1) + "T" + q.slice(0, 4) : q || "";
      // Revisión 14 (158): la barra muestra el contexto que declaró el cálculo de la vista (A.ctxEPH); no infiere N contando la base
      function pintarCtx() {
        const b = sub.querySelector('[aria-pressed="true"]'), v = b ? b.dataset.v : "ev", c = A.EPHCTX[v];
        if (!c) { ctx.innerHTML = '<span class="mute">Calculando…</span>'; return; }
        const n = x => x == null ? "No disponible" : nf(x, 0), u = c.unidad || "casos";
        const partes = [`<span>Trimestre: <b>${esc(qlab(c.trimestre))}</b></span>`, `<span>Cobertura geográfica: <b>${esc(c.aglomerado || "total de los 31 aglomerados urbanos")}</b></span>`, `<span>Universo: <b>${esc(c.universo)}</b></span>`];
        if (c.agregado) partes.push(`<span>Cobertura: <b>${esc(c.cobertura)}</b></span>`);
        else partes.push(`<span>N efectivo: <b>${n(c.n_efectivo)} ${esc(u)}</b>${c.n_filtrado != null && c.n_filtrado !== c.n_efectivo ? " de " + n(c.n_filtrado) + " que cumplen los filtros" : ""} (base: ${n(c.n_original)})</span>`);
        partes.push(`<span>Ponderador: <b>${esc(c.ponderador)}</b></span>`);
        if (c.poblacion) partes.push(`<span>Población expandida: <b>${n(c.poblacion)}</b></span>`);
        // v80 (V05): a la vista, el trimestre y el universo geográfico (con el aviso de que los 31 aglomerados no son todo el país);
        // el universo estadístico, la cobertura, el N, el ponderador y los filtros se despliegan debajo
        const geo = c.aglomerado || "total de los 31 aglomerados urbanos", pais = /31 aglomerados/.test(geo) ? ' <span class="mute">(no representan todo el país)</span>' : "";
        const filt = c.filtros && c.filtros.length ? `<span class="ctx-filt">Filtros: <b>${esc(c.filtros.join("; "))}</b></span>` : "";
        const resto = partes.slice(2).join("") + (c.n_detalle ? `<span>${esc(c.n_detalle)}</span>` : "") + (c.exclusiones && c.exclusiones.length ? `<span>Excluidos: ${esc(c.exclusiones.join("; "))}</span>` : "");
        const abierto = ctx.querySelector("details") && ctx.querySelector("details").open;
        ctx.innerHTML = `<span class="ctx-prin">Trimestre: <b>${esc(qlab(c.trimestre))}</b> · Cobertura geográfica: <b>${esc(geo)}</b>${pais}</span>${filt}<details class="ctx-det"${abierto ? " open" : ""}><summary>Universo, cobertura, ponderador y fuente</summary>${resto}<span>Fuente: <b>INDEC, Encuesta Permanente de Hogares (microdatos)</b></span></details>`;
        ctx.dataset.n = c.agregado ? "" : String(c.n_efectivo);
      }
      A.pintarCtxEPH = pintarCtx;
      const mdOrig = A.MODS.microdatos; A.MODS.microdatos = () => { if (mdOrig) mdOrig(); pintarCtx(); };
      sub.addEventListener("click", () => setTimeout(pintarCtx, 0));
    })();
  };

  /* ======================================================================================================================
     laboratorio · modelos propios con microdatos de la EPH, resultados y espacio de trabajo · antes app19.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.laboratorio = function () {
    /* Rev18 experimental: laboratorio EPH, resultados y espacio de trabajo. */
    const A=window.APP,{E,$,SR,esc,nf}=A;const MICRO_Q=[...new Set([...(window.EPH_SERIES?.q||[]),...A.MQ])].sort();const MICRO_RANGO=MICRO_Q[0]+'–'+MICRO_Q.at(-1),MICRO_COBERTURA=MICRO_Q.length+' bases individuales disponibles';
    const el=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls||''});
    const download=(name,content,type)=>{const u=URL.createObjectURL(new Blob([content],{type})),a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
    const num=v=>Number.isFinite(v)?nf(v,4):'—';
    const csv=rows=>'\ufeff'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
    const style=el('style');style.textContent=`.rev18-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:12px 0}.rev18-tabs button{padding:9px 12px;border:0;border-radius:6px 6px 0 0;background:transparent;color:var(--ink);cursor:pointer}.rev18-tabs button[aria-selected=true]{background:#102a43;color:white}.rev18-tabs button:focus-visible{outline:2px solid #3277aa;outline-offset:2px}.micro-grid{display:grid;grid-template-columns:minmax(250px,310px) minmax(0,1fr);gap:14px}.micro-grid [hidden]{display:none!important}.micro-grid label{display:block;margin:6px 0}.micro-grid .chk label{display:flex;gap:8px;align-items:center}.micro-grid select,.micro-grid input[type=number]{width:100%}.micro-grid .chk input{width:auto}.micro-grid details{margin:8px 0}#miLoad,#microLab{scroll-margin-top:76px}.micro-grid .tiles{grid-template-columns:repeat(auto-fit,minmax(135px,1fr))}.rev18-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.rev18-actions .btn{font-size:12px;padding:6px 10px}.rev18-status{font-size:13px;line-height:1.5}.rev18-card-title{font-weight:600;font-size:16px}.rev18-ts-panel[hidden],#microLab[hidden]{display:none!important}@media(max-width:820px){.micro-grid{grid-template-columns:1fr}}`;
    document.head.append(style);
    // EPH: un constructor independiente de las pantallas descriptivas, preservando las vistas existentes.
    const micro=el('details','card');micro.id='microLab';micro.style.margin='12px 0';micro.innerHTML=`<summary class="rev18-card-title" style="cursor:pointer">Constructor econométrico EPH · modelo personalizado</summary><p class="note">Datos individuales de ${MICRO_RANGO}. MCO, logit, probit y cuantiles sobre microdatos. Elegí una pregunta y ajustá la especificación. No es un panel individual.</p><div class="micro-grid"><div class="ctl"><label>Ejemplo de investigación<select id="miPreset" data-efimero><option value="">Personalizado</option><option value="wage">Ingresos y educación (MCO)</option><option value="unemp">Probabilidad de desocupación (logit)</option><option value="active">Participación laboral (probit)</option><option value="median">Ingresos: mediana condicional</option><option value="hetero">Ingresos: diferencias por sexo y región</option></select></label><label>Método<select id="miMetodo"><option value="mco">MCO / lineal de probabilidad</option><option value="logit">Logit · respuesta binaria</option><option value="probit">Probit · respuesta binaria</option><option value="cuantil">Regresión por cuantiles</option></select></label><label id="miTauWrap" hidden>Cuantil<select id="miTau"><option value="0.1">P10</option><option value="0.25">P25</option><option value="0.5" selected>P50 (mediana)</option><option value="0.75">P75</option><option value="0.9">P90</option></select></label><p class="note" id="miMethodNote"></p><label>Variable dependiente<select id="miY"></select></label><label>Regresores</label><div class="chk" id="miXs"></div><details open><summary>Período y población</summary><label>Desde<select id="miDesde"></select></label><label>Hasta<select id="miHasta"></select></label><label>Región<select id="miRegion"><option value="0">Todas las regiones</option>${Object.entries(A.RGN).filter(([k])=>[1,40,41,42,43,44].includes(+k)).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label><label>Sexo<select id="miSexo"><option value="0">Todos</option><option value="1">Varones</option><option value="2">Mujeres</option></select></label><div class="two"><label>Edad mínima<input id="miMin" type="number" min="14" max="120" value="18"></label><label>Edad máxima<input id="miMax" type="number" min="14" max="120" value="65"></label></div></details><details><summary>Agregar variable macroeconómica (opcional)</summary><p class="note">Solo para varios cortes. Se agrega por trimestre con su regla económica. Se omite inferencia en cortes repetidos.</p><label>Buscar serie<input type="search" id="miBuscar" data-efimero placeholder="Inflación, EMAE, tasas..."></label><label>Serie macro<select id="miMacro"><option value="">Sin variable macro</option></select></label></details><details><summary>Diseño de investigación</summary><div class="chk"><label><input type="checkbox" id="miEFRegion"> Controles fijos por región (MCO)</label><label><input type="checkbox" id="miEFTrimestre"> Controles fijos por trimestre (MCO)</label><label><input type="checkbox" id="miInter"> Interacción educación × mujer</label></div><p class="note">No identifica efectos causales. Una macro nacional y los efectos fijos de trimestre no pueden coexistir.</p></details><label>Unidad de ingresos<select id="miDeflactor"><option value="ipc" selected>Pesos reales · IPC, base último trimestre de la muestra</option><option value="nominal">Pesos corrientes (nominal)</option></select></label><label>Ponderación<select id="miPeso"><option value="auto">Automática según variable</option><option value="pondera">PONDERA</option><option value="pondiio">PONDIIO (ingresos)</option><option value="none">Sin ponderar</option></select></label><label>Errores (un solo trimestre)<select id="miSe"><option value="hc1">Robustos HC1</option><option value="cluster">Por código de aglomerado</option></select></label><button class="btn" id="miRun" type="button">Estimar modelo</button></div><div><div id="miLoad" class="msg" role="status">Configurá un modelo y presioná Estimar.</div><div id="miResults" hidden><div class="tiles" id="miTiles"></div><div class="scroll"><table class="stack" id="miTable"><thead><tr><th>Variable</th><th>Coeficiente</th><th>Error estándar</th><th>Valor p</th><th id="miOrHead" hidden>Odds ratio</th><th id="miAmeHead" hidden>Efecto marginal (pp)</th></tr></thead><tbody></tbody></table></div><p id="miCoefNote" class="note"></p><details open><summary>Muestra efectiva por trimestre</summary><div class="scroll"><table id="miSample" class="stack"><thead><tr><th>Trimestre</th><th>N inicial</th><th>N filtrado</th><th>N efectivo</th><th>Suma pesos</th><th>Macro</th></tr></thead><tbody></tbody></table></div></details><div class="card" id="miChartCard"><h3 id="miChartTitle">Media observada y ajustada por trimestre</h3><div class="cv sm"><canvas id="miChart"></canvas></div></div><details open><summary>Supuestos y advertencias</summary><ul id="miWarnings"></ul></details><div class="rev18-actions"><button type="button" class="btn alt" id="miCsv">CSV de resultados</button><button type="button" class="btn alt" id="miJson">Especificación y resultados JSON</button><button type="button" class="btn alt" id="miGuardar">Guardar análisis</button></div><p class="note">No se exportan filas individuales. Los archivos contienen especificación, coeficientes, cobertura y advertencias.</p></div></div></div>`;
    const acciones=el('div','micro-acciones');acciones.style.cssText='display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0';acciones.append(micro.querySelector('#miRun'));const resumen=el('span','note');resumen.id='miResumen';resumen.setAttribute('role','status');resumen.textContent='Configurá el modelo antes de estimar.';acciones.append(resumen);micro.querySelector('.micro-grid').before(acciones);
    const puente=$('ephPuenteEco').closest('.card');$('mdCtx').after(micro);micro.hidden=true;
    // Rev20: el rótulo de investigación es una vista seleccionable, no un encabezado inerte.
    const mb=el('button','micro-research-entry');mb.type='button';mb.dataset.v='micro';mb.setAttribute('aria-pressed','false');mb.setAttribute('aria-controls','microLab');mb.textContent='Constructor anterior';mb.title='Versión anterior del constructor de modelos con microdatos (se conserva mientras se valida el nuevo)';
    // v35.1 (Etapa 6): «Modelos propios» abre el constructor nuevo (Econometría → Constructor de modelos → Microdatos EPH); el anterior queda al lado
    const propios=[...$('mdSub').querySelectorAll('.subl')].find(x=>x.textContent.trim()==='Modelos propios');
    const nuevo=el('button','micro-new-entry');nuevo.type='button';nuevo.dataset.ir='constructor';nuevo.setAttribute('aria-pressed','false');nuevo.textContent='Constructor de modelos EPH';nuevo.title='Abre el constructor de Econometría en el modo Microdatos EPH: MCO, logit, probit y cuantiles, con variables categóricas, interacciones y variables macro';
    nuevo.addEventListener('click',e=>{e.stopPropagation();location.hash='#econometria';setTimeout(()=>{$('ecoMenu').value='mod';$('ecoMenu').dispatchEvent(new Event('change'));A.constructor?.modo('eph');document.getElementById('ecoMod')?.scrollIntoView({block:'start'});},0);});
    // v36: el constructor anterior se retiró del menú; sus botones ya no se insertan (Estimación de modelos lo reemplaza)
    // Se conserva data-v=micro para los proyectos y accesos existentes.
    style.textContent+=`#mdSub button.micro-research-entry{align-self:center;text-transform:none;letter-spacing:normal;font-size:15px;font-weight:700;margin:0;color:var(--ink);border-color:var(--skyd);background:var(--bg)}#mdSub button.micro-research-entry[aria-pressed=true]{color:var(--bg);background:var(--ink);border-color:var(--ink)}#mdSub button.micro-research-entry:hover:not([aria-pressed=true]){background:var(--soft);text-decoration:underline}`;

    A.MDR.micro=()=>{micro.hidden=false;micro.open=true;A.ctxEPH('micro',{agregado:true,trimestre:MICRO_RANGO,unidad:'personas',universo:'Personas de 14 años y más de los aglomerados disponibles',cobertura:MICRO_COBERTURA,ponderador:'Seleccionable en el constructor'});};
    $('mdSub').addEventListener('click',()=>setTimeout(()=>{const active=mb.getAttribute('aria-pressed')==='true';if(active){$('mdDesc').textContent='Configurá una regresión individual o cortes repetidos con variables macro trimestrales.';}else{micro.open=false;micro.hidden=true;}},0));

    $('miY').replaceChildren(...Object.entries(E.MICRO_VARS).filter(([,v])=>v.y).map(([k,v])=>new Option(v.n,k)));$('miY').value='logIngreso';
    $('miXs').innerHTML=Object.entries(E.MICRO_VARS).map(([k,v])=>`<label><input type="checkbox" id="miX_${k}" value="${k}" ${['edad','edad2','educacion','mujer'].includes(k)?'checked':''}>${esc(v.n)}</label>`).join('');
    for(const id of ['miDesde','miHasta']){$(id).replaceChildren(...MICRO_Q.map(k=>new Option(A.qLab(k),k)));$(id).value=MICRO_Q.at(-1);}
    const macroRows=()=>E.catalogoSeries(SR,window.ECO_DATA,window.ECO_CAT).filter(r=>r.key&&SR.S[r.key]&&!SR.S[r.key].propia&&!SR.S[r.key].csv&&!SR.S[r.key].virtual).map(r=>({...r,detalle:[r.unidad,r.fuente,r.f==='T'?'Trimestral':'Mensual'].filter(Boolean).join(' · ')}));
    $('miMacro').append(...macroRows().map(r=>new Option(r.nombre,r.key)));E.sugerencias($('miBuscar'),macroRows,r=>{$('miMacro').value=r.key;$('miMacro').dispatchEvent(new Event('change',{bubbles:true}));});
    // Universal macro picker: lazy search; no massive data loaded until requested.
    let macroUniversal=[],macroSearchTicket=0;
    const macroUI=el('details');macroUI.innerHTML='<summary>Buscar macro en todos los catálogos</summary><label>Nombre o identificador<input type="search" id="miMacroUQ"></label><label>Frecuencia<select id="miMacroUF"><option value="R/P1M">Mensual</option><option value="R/P3M">Trimestral</option></select></label><label>Regla trimestral<select id="miMacroUR"><option value="media">Promedio</option><option value="suma">Suma</option><option value="cierre">Cierre</option><option value="compuesta_pct">Variación compuesta (%)</option><option value="nativa">Ya es trimestral (sin convertir)</option></select></label><button type="button" class="btn alt" id="miMacroUSearch">Buscar en todo el catálogo</button><button type="button" class="btn alt" id="miMacroUClear">Quitar los indicadores agregados</button><p class="note" role="status" id="miMacroUStatus">Sin indicadores agregados.</p><div id="miMacroUResults"></div><p class="note">Seleccioná la regla según el significado económico del indicador. Solo valores trimestrales completos; no se imputan faltantes. Hasta tres indicadores nacionales comunes a todos los individuos. Elegí la regla antes de agregar cada serie.</p>';
    $('miMacro').closest('label').after(macroUI);
    function macroURefresh(){const host=$('miMacroUStatus');host.replaceChildren();if(!macroUniversal.length){host.textContent='Sin indicadores agregados.';return;}for(const m of macroUniversal){const row=el('span');row.style.display='block';row.textContent=m.titulo+' · '+m.id+' · '+m.regla+' ';const b=el('button','btn alt');b.type='button';b.textContent='Quitar '+m.id;b.onclick=()=>{macroUniversal=macroUniversal.filter(v=>v.id!==m.id);macroURefresh();actualizarResumen();dirty();};row.append(b);host.append(row);}}
    $('miMacroUF').onchange=()=>{macroSearchTicket++;$('miMacroUResults').replaceChildren();$('miMacroUR').value=$('miMacroUF').value==='R/P3M'?'nativa':'media';macroURefresh();};
    $('miMacroUR').onchange=macroURefresh;
    $('miMacroUClear').onclick=()=>{macroSearchTicket++;macroUniversal=[];$('miMacroUResults').replaceChildren();macroURefresh();actualizarResumen();dirty();};
    $('miMacro').addEventListener('change',()=>{if($('miMacro').value){macroUniversal=[];macroURefresh();}});
    $('miPreset').addEventListener('change',()=>{macroUniversal=[];macroURefresh();});
    $('miMacroUSearch').onclick=async()=>{const token=++macroSearchTicket,box=$('miMacroUResults');box.replaceChildren();try{if(!A.masivo?.api)throw Error('Catálogo universal no disponible');const q=$('miMacroUQ').value.trim();if(!q)throw Error('Ingresá un nombre o identificador.');const result=await A.masivo.api.buscarUniversal(q,{frecuencia:$('miMacroUF').value,limit:20});if(token!==macroSearchTicket)return;for(const m of result.items){const b=el('button','btn alt');b.type='button';b.textContent=m.titulo+' · '+m.id+' · '+(m.unidad||'');b.onclick=()=>{if(macroUniversal.some(v=>v.id===m.id)||macroUniversal.length>=3){$('miMacroUStatus').append(document.createTextNode(' · Serie repetida o máximo de tres.'));return;}const regla=$('miMacroUR').value;if((m.frecuencia==='R/P3M')!==(regla==='nativa')){$('miMacroUStatus').append(document.createTextNode(' · Regla incompatible con frecuencia.'));return;}macroUniversal.push({id:m.id,titulo:m.titulo,frecuencia:m.frecuencia,regla});$('miMacro').value='';macroURefresh();actualizarResumen();dirty();};box.append(b);}if(!result.items.length)$('miMacroUStatus').textContent='Sin coincidencias.';}catch(e){if(token===macroSearchTicket)$('miMacroUStatus').textContent=e.message;}};
    const binaryY=['activo','ocupado','desocupado','informal'],continuousY=['logIngreso','ingreso','horas'];
    function methodControls(){const m=$('miMetodo').value,bin=['logit','probit'].includes(m),quant=m==='cuantil',allowed=bin?binaryY:quant?continuousY:Object.keys(E.MICRO_VARS).filter(k=>E.MICRO_VARS[k].y);$('miTauWrap').hidden=!quant;for(const o of $('miY').options)o.disabled=!allowed.includes(o.value);if(!allowed.includes($('miY').value))$('miY').value=bin?'desocupado':'logIngreso';for(const i of $('miXs').querySelectorAll('input')){i.disabled=i.value===$('miY').value||(bin&&!['edad','edad2','educacion','mujer'].includes(i.value));if(i.disabled)i.checked=false;i.closest('label').hidden=i.disabled;}for(const id of ['miEFRegion','miEFTrimestre']){$(id).disabled=m!=='mco';if(m!=='mco')$(id).checked=false;}const c=$('miSe').querySelector('option[value=cluster]');c.disabled=bin||quant;if(c.disabled)$('miSe').value='hc1';$('miSe').disabled=quant;$('miMethodNote').textContent=bin?'Probabilidad de un resultado 0/1. HC1 exploratorio para un corte; efectos marginales en puntos porcentuales.':quant?'Cuantil condicional, no media. Un trimestre por estimación; sin inferencia.':'Media condicional; admite controles regionales y de trimestre. Para resultados binarios, modelo lineal de probabilidad.';}
    $('miMetodo').addEventListener('change',methodControls);$('miY').addEventListener('change',methodControls);$('miPreset').addEventListener('change',()=>{const k=$('miPreset').value;if(!k)return;$('miMetodo').value=k==='unemp'?'logit':k==='active'?'probit':k==='median'?'cuantil':'mco';$('miY').value=k==='unemp'?'desocupado':k==='active'?'activo':'logIngreso';$('miTau').value='0.5';for(const i of $('miXs').querySelectorAll('input'))i.checked=['edad','edad2','educacion','mujer'].includes(i.value);$('miSexo').value='0';$('miRegion').value='0';$('miPeso').value='auto';$('miSe').value='hc1';$('miMin').value='18';$('miMax').value='65';$('miDesde').value=$('miHasta').value=MICRO_Q.at(-1);$('miMacro').value='';$('miEFRegion').checked=k==='hetero';$('miEFTrimestre').checked=false;$('miInter').checked=k==='hetero';methodControls();});methodControls();
    function spec(){const a=MICRO_Q.indexOf($('miDesde').value),b=MICRO_Q.indexOf($('miHasta').value);return {metodo:$('miMetodo').value,tau:+$('miTau').value,efRegion:$('miEFRegion').checked,efTrimestre:$('miEFTrimestre').checked,interaccion:$('miInter').checked,y:$('miY').value,x:[...$('miXs').querySelectorAll('input:checked')].map(i=>i.value),q:a>=0&&b>=a?MICRO_Q.slice(a,b+1):[],region:+$('miRegion').value,sexo:+$('miSexo').value,edadMin:$('miMin').value===''?null:+$('miMin').value,edadMax:$('miMax').value===''?null:+$('miMax').value,peso:$('miPeso').value,se:$('miSe').value,macro:$('miMacro').value||null,macroUniversalesSeleccion:macroUniversal.map(m=>({...m})),macroUniversalSeleccion:macroUniversal.length===1?{...macroUniversal[0]}:null,deflactor:$('miDeflactor').value};}
    function actualizarResumen(){const s=spec(),nombre=k=>E.MICRO_VARS[k]?.n||k, opt=id=>$(id).selectedOptions[0]?.textContent||'—';resumen.textContent=[opt('miMetodo')+(s.metodo==='cuantil'?' (τ='+s.tau+')':''), nombre(s.y)+' ~ '+(s.x.map(nombre).join(' + ')||'sin regresores')+(s.macro?' + '+opt('miMacro'):s.macroUniversalesSeleccion.length?' + '+s.macroUniversalesSeleccion.map(m=>m.titulo).join(' + '):''),s.q.length?s.q.map(A.qLab).join(' · '):'período inválido','Edad '+(s.edadMin??'sin mínimo')+'–'+(s.edadMax??'sin máximo'),opt('miSexo'),opt('miRegion'),'Ponderación: '+opt('miPeso'),'Errores: '+opt('miSe'),'Ingresos: '+opt('miDeflactor')+(s.q.length>1&&s.deflactor==='nominal'&&[s.y,...s.x].some(k=>E.MICRO_VARS[k]?.income)?' (atención: mezcla pesos de distintos trimestres)':''),s.efRegion?'EF región':'',s.efTrimestre?'EF trimestre':'',s.interaccion?'Interacción':''].filter(Boolean).join(' | ');}
    micro.addEventListener('change',actualizarResumen);micro.addEventListener('input',actualizarResumen);actualizarResumen();
    let ticket=0;const clear=msg=>{ticket++;A.microResultado=null;if(mb.getAttribute('aria-pressed')==='true')A.ctxEPH('micro',{agregado:true,trimestre:MICRO_RANGO,unidad:'personas',universo:'Configuración pendiente de estimación',cobertura:MICRO_COBERTURA,ponderador:'Seleccionable'});$('miResults').hidden=true;$('miLoad').textContent=msg;for(const id of ['miTable','miSample'])$(id).tBodies[0].replaceChildren();if(A.CH.miChart){A.CH.miChart.destroy();delete A.CH.miChart;}};
    const dirty=()=>{clear('Especificación modificada. Presioná Estimar.');};micro.addEventListener('change',e=>{if(e.target.id!=='miBuscar'){if(e.target.id!=='miPreset')$('miPreset').value='';dirty();}});micro.addEventListener('input',e=>{if(e.target.type==='number')dirty();});micro.addEventListener('toggle',()=>{if(!micro.open){clear('Configurá un modelo y presioná Estimar.');}});
    function base(k){return new Promise((resolve,reject)=>{if(window.EPH_Q?.[k])return resolve(window.EPH_Q[k]);const sc=el('script');sc.src='microdatos/eph_'+k+'.js';sc.onload=()=>{sc.remove();window.EPH_Q?.[k]?resolve(window.EPH_Q[k]):reject(Error('Base sin contenido: '+k));};sc.onerror=()=>{sc.remove();reject(Error('No se pudo cargar '+k+'. Usá el ZIP extraído o el servidor local.'));};document.head.append(sc);});}
    async function run(){actualizarResumen();clear('Preparando estimación…');const t=ticket,s=spec();$('miRun').disabled=true;try{if(!s.q.length)throw Error('Período inválido.');if(s.macroUniversalesSeleccion.length){if(s.efTrimestre)throw Error('Una macro nacional es colineal con efectos fijos de trimestre.');s.macroUniversales=[];for(const sel of s.macroUniversalesSeleccion){const serie=await A.masivo.api.serieUniversal(sel.id);if(t!==ticket)return;if(serie.meta.ambito&&serie.meta.ambito!=='nacional')throw Error('Este constructor admite únicamente indicadores nacionales.');s.macroUniversales.push(window.ECO_NATIVO.macroEPH(serie,s.q,sel.regla));}if(s.macroUniversales.length===1)s.macroUniversal=s.macroUniversales[0];}const fuentes={};const r=await E.microEstimarSecuencial(s,async k=>{if(t!==ticket)throw Error('Cálculo cancelado');$('miLoad').textContent='Procesando '+A.qLab(k)+'…';if(typeof A.cargarEPHVerificada!=='function')throw Error('Acceso histórico no disponible');const z=await A.cargarEPHVerificada(k);if(t!==ticket)throw Error('Cálculo cancelado');fuentes[k]={vintage:z.vintage,sha256:z.sha256||null};return z.base;},SR,window.ECO_CAT);if(r.error)throw Error(r.error);if(t!==ticket)return;
     r.datos=window.ECO_MANIF?.id||E.dataId().id;r.fuentesEPH=fuentes;A.microResultado=r;A.ctxEPH('micro',{trimestre:r.spec.q.join(' a '),unidad:r.spec.q.length>1?'personas-trimestre':'personas',universo:'Muestra del constructor · '+r.nombre,n_original:r.nOriginal,n_filtrado:r.nFiltrado,n_efectivo:r.n,ponderador:r.peso.toUpperCase(),exclusiones:[r.excluidos+' casos después de filtrar']});$('miResults').hidden=false;$('miLoad').textContent=(r.inferencia?'Estimación exploratoria':'Estimación descriptiva · inferencia omitida')+' · '+r.nombre+' · '+r.peso.toUpperCase();
     $('miTiles').innerHTML=[A.tile('N efectivo',nf(r.n,0),'De '+nf(r.nOriginal,0)+' '+(r.estructura?.unidad||'filas')),A.tile(r.metrica||'R²',num(r.r2),r.metodo==='cuantil'?'Cuantil '+r.spec.tau:'Ajuste dentro de la muestra'),A.tile('Excluidos',nf(r.excluidos,0),'Tras aplicar los filtros'),A.tile('Cortes temporales',nf(r.estructura?.periodos||r.spec.q.length,0),r.estructura?.contexto_macro?'Realizaciones macro, no filas independientes':'Unidad: '+(r.estructura?.unidad||'persona'))].join('');
     const bin=['logit','probit'].includes(r.metodo),or=r.metodo==='logit',ame=bin&&r.coeficientes.some(c=>Number.isFinite(c.efectoMarginal));$('miOrHead').hidden=!or;$('miAmeHead').hidden=!ame;$('miTable').tBodies[0].innerHTML=r.coeficientes.map(c=>`<tr><td>${esc(c.nombre)}</td><td>${num(c.b)}</td><td>${num(c.ee)}</td><td>${num(c.p)}</td>${or?`<td>${num(c.oddsRatio)}</td>`:''}${ame?`<td>${num(c.efectoMarginal)}</td>`:''}</tr>`).join('');$('miCoefNote').textContent=bin?'Efectos marginales: derivada media ponderada (edad incluye edad² cuando corresponde) o cambio discreto 0→1. Odds ratios por componente del índice; no interpretar edad aisladamente si hay edad². '+(r.spec.interaccion?'Se omiten efectos marginales con interacción.':'')+' Proporción observada '+nf(r.extra.proporcion*100,2)+'%; aciertos dentro de muestra '+nf(r.extra.exactitud*100,2)+'%.':r.metodo==='cuantil'?'Cuantil '+r.spec.tau+' · pérdida ponderada '+num(r.extra.perdida)+'. Sin errores estándar ni p.':'Coeficientes de asociación condicional; no implica causalidad.';$('miSample').tBodies[0].innerHTML=r.trimestres.map(c=>`<tr><td>${esc(A.qLab(c.trimestre))}</td><td>${nf(c.original,0)}</td><td>${nf(c.filtrado,0)}</td><td>${nf(c.efectivo,0)}</td><td>${nf(c.peso,0)}</td><td>${c.macros?.length>1?c.macros.map(num).join(' · '):num(c.macro)}</td></tr>`).join('');$('miWarnings').innerHTML=r.warnings.map(w=>'<li>'+esc(w)+'</li>').join('');$('miChartCard').hidden=r.metodo==='cuantil';$('miChartTitle').textContent=bin?'Proporción observada y probabilidad media ajustada':'Media observada y ajustada por trimestre';if(r.metodo!=='cuantil')A.chart('miChart',{type:'bar',data:{labels:r.trimestres.map(c=>c.trimestre),datasets:[A.ds('Observado',r.trimestres.map(c=>c.observado),0),A.ds('Ajustado',r.trimestres.map(c=>c.ajustado),1)]}});$('miLoad').scrollIntoView({block:'start'});
     }catch(e){if(t===ticket)clear(e.message);}finally{$('miRun').disabled=false;}}
    $('miRun').onclick=()=>run();$('miCsv').onclick=()=>{const r=A.microResultado;if(!r)return;download('eph_coeficientes.csv',csv([['Tipo',r.tipo],['Datos',r.datos],['Especificación',JSON.stringify(r.spec)],['N',r.n],['Ponderador',r.peso],['Advertencias',r.warnings.join(' | ')],['Métrica',r.metrica,r.r2],['Variable','Coeficiente','EE','p','Odds ratio','Efecto marginal (pp)'],...r.coeficientes.map(c=>[c.nombre,c.b,c.ee,c.p,c.oddsRatio,c.efectoMarginal])]),'text/csv;charset=utf-8');};$('miJson').onclick=()=>{if(A.microResultado)download('eph_resultado.json',JSON.stringify(A.microResultado,null,2),'application/json');};$('miGuardar').onclick=()=>$('pjOpen').click();const regBtn=el('button','btn alt');regBtn.type='button';regBtn.textContent='Registrar para informes';regBtn.id='miRegistrar';$('miGuardar').after(regBtn);regBtn.onclick=async()=>{const r=A.microResultado;if(!r)return;regBtn.disabled=true;try{if(!E.registro)throw Error('Registro persistente no disponible');const x=JSON.parse(JSON.stringify(r));x.contrato='ecoarg-resultado-eph-v1';x.version_motor='micro_laboratorio Rev21';x.huella_resultado=await E.sha32(E.canon(x));const z=await E.registro.guardar('eph',x,{origen:'constructor EPH',etiqueta:r.metodo.toUpperCase()+' · '+r.nombre});$('miLoad').textContent='Resultado registrado para Informes y Proyectos: '+z.meta.etiqueta;}catch(e){$('miLoad').textContent='No se pudo registrar: '+e.message;}finally{regBtn.disabled=false;}};
    A.microRestaurar=async s=>{if(!s||!Array.isArray(s.q)||!s.q.length||s.q.some(k=>!MICRO_Q.includes(k))||s.q.some((k,i)=>i>0&&MICRO_Q.indexOf(k)!==MICRO_Q.indexOf(s.q[i-1])+1)||(s.macro&&![...$('miMacro').options].some(o=>o.value===s.macro)))throw Error('El proyecto contiene una base o serie que no está disponible.');if(mb.getAttribute('aria-pressed')!=='true')mb.click();micro.open=true;$('miPreset').value='';macroUniversal=(s.macroUniversalesSeleccion||(s.macroUniversalSeleccion?[s.macroUniversalSeleccion]:[])).map(m=>({...m}));if(macroUniversal.length){$('miMacroUF').value=macroUniversal[0].frecuencia;$('miMacroUR').value=macroUniversal[0].regla;}macroURefresh();for(const [id,v] of Object.entries({miMetodo:s.metodo||'mco',miTau:s.tau??0.5,miY:s.y,miDesde:s.q?.[0],miHasta:s.q?.at(-1),miRegion:s.region,miSexo:s.sexo,miMin:s.edadMin,miMax:s.edadMax,miPeso:s.peso,miSe:s.se,miMacro:s.macro||'',miDeflactor:s.deflactor||'nominal'}))if(v!=null)$(id).value=String(v);$('miXs').querySelectorAll('input').forEach(i=>i.checked=s.x.includes(i.value));$('miEFRegion').checked=!!s.efRegion;$('miEFTrimestre').checked=!!s.efTrimestre;$('miInter').checked=!!s.interaccion;methodControls();await run();};
    // MCO: separar lectura, gráficos, diagnósticos y reproducibilidad. Se conserva la autoestimación histórica.
    const host=$('tsTiles').parentElement,graph=$('tsChart').closest('.two'),table=$('tsTab').parentElement,interpret=$('tsMsg');
    const tabs=el('div','rev18-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Resultados de regresión');const panels={};for(const [k,n] of [['res','Resultados'],['graf','Gráficos'],['diag','Diagnósticos'],['repro','Reproducibilidad']]){const b=el('button');b.type='button';b.id='tsTabBtn_'+k;b.textContent=n;b.setAttribute('role','tab');b.dataset.tab=k;b.setAttribute('aria-controls','tsPanel_'+k);tabs.append(b);const p=el('div','rev18-ts-panel');p.id='tsPanel_'+k;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);panels[k]=p;}
    host.prepend(tabs);host.append(interpret,...Object.values(panels));panels.res.append($('tsTiles'),table);panels.graf.append(graph);const diag=el('div','tiles');diag.id='tsDiag';panels.diag.append(diag, $('tsLineal'));panels.diag.insertAdjacentHTML('beforeend','<p class="note">La interpretación y las advertencias metodológicas permanecen visibles arriba. No rechazar una raíz unitaria no demuestra que exista.</p>');panels.repro.innerHTML='<p class="note">Exportá la especificación y los coeficientes del último cálculo válido. El script de Python replica la regresión original.</p><div class="rev18-actions"><button class="btn alt" type="button" id="tsResumenCsv">Coeficientes CSV</button><button class="btn alt" type="button" id="tsResumenJson">Resultado JSON</button><button class="btn alt" type="button" id="tsScript">Script Python</button><button class="btn alt" type="button" id="tsGuardar">Guardar análisis</button></div>';
    const existing=$('tsTabRepro');if(existing)existing.closest('p').hidden=true;
    const observer=new MutationObserver(()=>{const b=$('tsTabRepro');if(b&&!b.closest('p').hidden)b.closest('p').hidden=true;for(const id of ['tsResumenCsv','tsResumenJson','tsGuardar'])$(id).disabled=!A.tsResultado;$('tsScript').disabled=!b;});observer.observe(host,{childList:true,subtree:true});
    function tab(k){for(const [v,p] of Object.entries(panels)){p.hidden=v!==k;const b=$('tsTabBtn_'+v);b.setAttribute('aria-selected',String(v===k));b.tabIndex=v===k?0:-1;}if(k==='graf')requestAnimationFrame(()=>['tsChart','tsSc'].forEach(id=>A.CH[id]?.resize()));if(k==='diag')requestAnimationFrame(()=>['tsLinealResiduos','tsLinealCook'].forEach(id=>A.CH[id]?.resize()));}
    tabs.addEventListener('click',e=>{if(e.target.dataset.tab)tab(e.target.dataset.tab);});tabs.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const a=[...tabs.children],i=a.indexOf(document.activeElement),j=e.key==='Home'?0:e.key==='End'?a.length-1:(i+(e.key==='ArrowRight'?1:-1)+a.length)%a.length;tab(a[j].dataset.tab);a[j].focus();});tab('res');
    $('tsResumenCsv').onclick=()=>{const r=A.tsResultado;if(r)download('regresion_coeficientes.csv',csv([['Dependiente',r.nombre],['Frecuencia',r.frecuencia],['Muestra',r.muestra.map(r.frecuencia==='T'?E.labQ:E.lab).join(',')],['Identificador de datos',r.datos],['Especificación',JSON.stringify(r.regresores)],['Errores',r.errores],['Métrica',r.metrica,r.r2],['Variable','Coeficiente','EE','p','Odds ratio','Efecto marginal (pp)'],...r.coeficientes.map(c=>[c.nombre,c.b,c.ee,c.p,c.oddsRatio,c.efectoMarginal])]),'text/csv;charset=utf-8');};$('tsResumenJson').onclick=()=>{if(A.tsResultado)download('regresion_resultado.json',JSON.stringify(A.tsResultado,null,2),'application/json');};$('tsScript').onclick=()=>$('tsTabRepro')?.click();$('tsGuardar').onclick=()=>$('pjOpen').click();
    // Espacio de trabajo: comparación de instantáneas solo si comparten muestra, variable y datos.
    const ws=el('div','card');ws.style.margin='12px 0';ws.innerHTML='<h3>Comparar análisis guardados</h3><p class="note">Elegí dos regresiones de series temporales guardadas. No se comparan métricas si cambian dependiente, transformación, frecuencia, muestra o identidad de datos.</p><div class="two"><label>Análisis A<select id="wsCmpA"></select></label><label>Análisis B<select id="wsCmpB"></select></label></div><button class="btn alt" id="wsCmp" type="button">Comparar resultados</button><div id="wsCmpOut" class="rev18-status" role="status"></div>';($('wsCmpHost')||$('wsPj').closest('.two')).append(ws);ws.style.margin='12px 0 0';
    function refresh(){const L=A.pjTrabajos();
     for(const id of ['wsCmpA','wsCmpB']){$(id).replaceChildren(new Option('Elegí un análisis',''),...L.flatMap((p,i)=>(p.resultado?.tipo==='series-mco-v1'||/^eph-(mco|logit|probit|cuantil)-v1$/.test(p.resultado?.tipo||''))?[new Option(p.nombre,String(i))]:[]));}$('wsCmpOut').textContent='';ws.hidden=$('wsCmpA').options.length<3;}
    $('wsCmp').onclick=()=>{const a=$('wsCmpA').value,b=$('wsCmpB').value,L=A.pjTrabajos(),p=L[+a],q=L[+b],o=$('wsCmpOut');if(a===''||b===''||a===b||!p?.resultado||!q?.resultado){o.textContent='Seleccioná dos análisis diferentes.';return;}const x=p.resultado,y=q.resultado;if(/^eph-/.test(x.tipo)||/^eph-/.test(y.tipo)){o.innerHTML='<p class="msg warn">Comparación descriptiva: no se ordenan modelos microeconométricos por ajuste sin verificar la identidad exacta de la muestra y el método.</p><div class="scroll"><table><thead><tr><th>Indicador</th><th>'+esc(p.nombre)+'</th><th>'+esc(q.nombre)+'</th></tr></thead><tbody>'+[['Método',x.metodo||x.tipo,y.metodo||y.tipo],['Dependiente',x.nombre,y.nombre],['N',x.n,y.n],['Métrica',x.metrica,y.metrica],['Ajuste',x.r2,y.r2],['Ponderador',x.peso||'—',y.peso||'—'],['Período',x.spec?.q?.join(', ')||'—',y.spec?.q?.join(', ')||'—']].map(a=>'<tr>'+a.map(v=>'<td>'+esc(String(v??'—'))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';return;}const compatible=p.idDatos?.id&&p.idDatos.id===q.idDatos?.id&&['dependiente','transformacion','frecuencia','unidad'].every(k=>x[k]===y[k])&&JSON.stringify(x.muestra)===JSON.stringify(y.muestra)&&x.estimador!=='mcpf'&&y.estimador!=='mcpf'&&!/factibles|ponderados/i.test(x.errores+' '+y.errores);o.innerHTML=`<p class="msg ${compatible?'':'warn'}">${compatible?'Muestra y variable compatibles. El R² no penaliza complejidad ni demuestra capacidad predictiva.':'Muestras, datos o especificaciones no comparables: no se ordenan por R².'}</p><div class="scroll"><table><thead><tr><th>Indicador</th><th>${esc(p.nombre)}</th><th>${esc(q.nombre)}</th></tr></thead><tbody><tr><td>Dependiente</td><td>${esc(x.nombre)}</td><td>${esc(y.nombre)}</td></tr><tr><td>N</td><td>${num(x.n)}</td><td>${num(y.n)}</td></tr><tr><td>R²</td><td>${compatible?num(x.r2):'—'}</td><td>${compatible?num(y.r2):'—'}</td></tr><tr><td>Errores</td><td>${esc(x.errores)}</td><td>${esc(y.errores)}</td></tr><tr><td>Regresores</td><td>${esc(x.regresores.map(z=>z.id+' ('+z.tr+', L='+z.L+')').join('; '))}</td><td>${esc(y.regresores.map(z=>z.id+' ('+z.tr+', L='+z.L+')').join('; '))}</td></tr></tbody></table></div>`;};
    const orig=A.MODS.proyectos;A.MODS.proyectos=()=>{orig();refresh();};
    // Ejemplos del asistente local: parámetros explícitos y herramientas existentes.
    // v40 (Etapa 10): los ejemplos y rutas del asistente anterior los reemplaza la conversación de app12.js (sugerencias clickeables)
    A.asAbrir=(dst,e)=>{const h={empresas:"empresas",eph:"econometria",solow:"modelos",ramsey:"modelos",observatorio:"observatorio",finanzas:"finanzas",econometria:"econometria",informes:"informes"}[dst];if(!h)return;A.abrirAsistente?.(false);location.hash="#"+h;setTimeout(()=>{if(dst==="finanzas"&&e.herramienta==="convertir_tna"){document.querySelector('#finSub [data-v="est"]')?.click();document.querySelector('#estSeg [data-e="ct"]')?.click();const a=e.argumentos;for(const [id,v] of Object.entries({ctV:a.tna,ctT:a.direccion==="tea_tna"?"tea":"tna",ctN:a.dias,ctP:a.dias,ctB:a.base}))$(id).value=String(v);$("ctB").dispatchEvent(new Event("change"));}if(dst==="eph"){A.abrirEstimacion?.("eph");}if(dst==="ramsey"){const opt=$("modSel");opt.value="ram";opt.dispatchEvent(new Event("change"));}if(dst==="solow"){const b=document.querySelector('#modSub [data-v="sol"]')||document.querySelector('#modSub [data-v="solow"]');if(b){const opt=$('modSel');if([...opt.options].some(o=>o.value===b.dataset.v)){opt.value=b.dataset.v;opt.dispatchEvent(new Event('change'));}else b.click();}}if(dst==="econometria"&&e.herramienta==="estimar_mco"){const a=e.argumentos;if(a.rezagos>6){alert("La especificación usa más de seis rezagos; consultá el resultado guardado en el asistente.");return;}if(!SR.S[a.y]||a.x.some(k=>!SR.S[k]))return;$('ecoMenu').value='ts';$('ecoMenu').dispatchEvent(new Event('change'));$('tsPreset').value='custom';$('tsY').value=a.y;$('tsYt').value='niv';$('tsXt').value='niv';$('tsFq').value='auto';$('tsXspec').value='{}';$('tsL').value=String(a.rezagos||0);$('tsYlag').checked=!!a.rezago_y;$('tsSe').value=a.errores==='robusto'?'hc1':a.errores||'hac';$('tsFrom').value=String(a.desde?E.mi(a.desde):SR.idx[0]);$('tsTo').value=String(a.hasta?E.mi(a.hasta):SR.idx.at(-1));$('tsX').querySelectorAll('input').forEach(i=>i.checked=a.x.includes(i.value));A.ECOR.ts();}},100);};
    // Persistir rutas de subvista para navegación directa y Atrás/Adelante sin reestimar dos veces.
    const navEco=el('div','row');navEco.className='rev22-eco-nav';navEco.innerHTML='<button type="button" class="btn alt" id="ecoConfig22">Configuración</button><button type="button" class="btn alt" id="ecoResultados22">Resultados</button><button type="button" class="btn alt" id="ecoGuardar22">Guardar especificación</button><span class="note" id="ecoNavMsg" role="status"></span>';$('ecoMenu').closest('.card').after(navEco);
    const ecoVisible=()=>[...$('econometria').querySelectorAll('.card')].filter(c=>c.getClientRects().length&&!c.contains($('ecoMenu')));
    $('ecoConfig22').onclick=()=>{const c=ecoVisible().find(c=>c.querySelector('input,select,textarea,button'));if(c)c.scrollIntoView({block:'start'});else $('ecoMenu').focus();};
    $('ecoResultados22').onclick=()=>{const c=ecoVisible().find(c=>[...c.querySelectorAll('canvas,table')].some(n=>n.getClientRects().length));if(c){c.scrollIntoView({block:'start'});$('ecoNavMsg').textContent='Sección de resultados; estimá primero si está vacía.';}else $('ecoNavMsg').textContent='No se encontró un resultado visible para esta vista.';};
    $('ecoGuardar22').onclick=()=> $('pjOpen').click();
    style.textContent+=' .rev22-eco-nav{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 12px}.rev22-eco-nav button{min-height:44px}@media(max-width:560px){#barra .gq{flex-basis:55px}#barra .top{max-width:100%}#barra .ib,#barra .bb{min-height:44px}#finanzas .tile{overflow-wrap:anywhere}}';
    const rutas={obsSub:'observatorio',ecoSub:'econometria',mdSub:'microdatos',modSub:'modelos',finSub:'finanzas'};
    for(const [id,section] of Object.entries(rutas))$(id)?.addEventListener('click',ev=>{const b=ev.target.closest('button[data-v]');if(!b||!ev.isTrusted)return;const h='#'+section+'/'+b.dataset.v;if(location.hash!==h)history.pushState(null,'',h);});

  };

  /* ======================================================================================================================
     organizacion · Empleo e ingresos organizado por lo que hace la persona (mirar, estimar o simular): pestañas, contexto, Mercado laboral, Ingresos, Evolución, Aplicaciones empíricas en Análisis y enlaces viejos · antes app21.js (archivo entero; «Transferencias y pobreza» pasó a simulacion.js)
     ====================================================================================================================== */
  ETAPAS.organizacion = function () {
    /* v36 (Etapa 6) · Organización por lo que hace el usuario: mirar, estimar o simular.
       - «Empleo e ingresos» (sección #microdatos): Evolución, Mercado laboral, Transiciones laborales, Ingresos y desigualdad y
         Pobreza e indigencia, con la especificación editable (trimestre, comparación, región, sexo, edad y nivel educativo).
       - Análisis → Estimación de modelos → Aplicaciones empíricas: las estimaciones armadas con la EPH que tienen su propio
         método (estados laborales, brechas y descomposiciones, selección y censura, duración del desempleo) conservan sus controles.
       - Simulación → Simulación de políticas: Transferencias y pobreza (EPH).
       - Los enlaces viejos (#microdatos/tr, /ml, /dec, /hk, /dur, /msim, /micro, /constructor) llevan al lugar nuevo. */
    (() => {
      "use strict";
      const A = window.APP; if (!A) return;
      const { E, $, esc, nf, sg, tile, chart, ds, qLab } = A;
      const NE_N = { pri: "Hasta primaria completa", 3: "Secundaria incompleta", 4: "Secundaria completa", 5: "Superior incompleta", 6: "Superior completa" };
      const NE_G = v => !v ? null : v === "pri" ? [7, 1, 2] : [+v];
      const EDADES = [["14-29", "14 a 29"], ["30-49", "30 a 49"], ["50-64", "50 a 64"], ["65-120", "65 y más"]];
      const RG = [[1, "GBA"], [43, "Pampeana"], [40, "NOA"], [41, "NEA"], [42, "Cuyo"], [44, "Patagonia"]];
      const pp = v => v == null || !isFinite(v) ? "–" : nf(v) + "%";
      const lbl = id => { const e = $(id); return e ? e.closest("label") : null; };
      const css = document.createElement("style");
      css.textContent = "#mdTr[data-modo] .tr-mincer{display:none}#mdTr[data-modo=lab] #mdTiles,#mdTr[data-modo=lab] .tr-dist,#mdTr[data-modo=lab] #mdIng{display:none}" +
        "#mdTr[data-modo=ing] #mdTiles>.tile:nth-child(-n+4){display:none}#mdPob[data-modo=sim] .tph-ir{display:none}#mod-tph #mdCtx{display:none!important}.ux43 #mod-tph .lienzo{display:block}.ux43 #mod-tph .lienzo>.tiles{flex-direction:row!important;flex-wrap:wrap;padding-left:0;border-left:0;border-top:1px solid var(--line,#D7DCE1);border-bottom:1px solid var(--line,#D7DCE1);margin:0 0 16px}.ux43 #mod-tph .lienzo>.tiles>.tile{flex:1 1 150px;border-bottom:0!important;border-left:1px solid var(--line,#D7DCE1)!important;padding:12px 18px!important}.ux43 #mod-tph .lienzo>.tiles>.tile:first-child{border-left:0!important}.ux43 #mod-tph .lienzo>.tiles>.tile:first-child .v{font-size:30px}" +
        ".lab-tabla td:first-child{text-align:left}.lab-tabla tr.grp td{font-weight:700;background:var(--soft);text-align:left}.apl-cab{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 6px}.apl-cab h4{margin:0;font-size:17px}";
      document.head.append(css);

      /* ---------- barra de contexto para vistas fuera de Empleo e ingresos ---------- */
      const qlab = q => /^\d{4}T\d$/.test(q || "") ? q.slice(-1) + "T" + q.slice(0, 4) : q || "";
      function ctxHTML(c) {
        if (!c) return '<span class="mute">Calculando…</span>';
        const n = x => x == null ? "No disponible" : nf(x, 0), u = c.unidad || "casos";
        const p = [`<span>Trimestre: <b>${esc(qlab(c.trimestre))}</b></span>`, `<span>Cobertura geográfica: <b>${esc(c.aglomerado || "total de los 31 aglomerados urbanos")}</b></span>`, `<span>Universo: <b>${esc(c.universo)}</b></span>`];
        if (c.agregado) p.push(`<span>Cobertura: <b>${esc(c.cobertura)}</b></span>`);
        else p.push(`<span>N efectivo: <b>${n(c.n_efectivo)} ${esc(u)}</b>${c.n_filtrado != null && c.n_filtrado !== c.n_efectivo ? " de " + n(c.n_filtrado) + " que cumplen los filtros" : ""} (base: ${n(c.n_original)})</span>`);
        p.push(`<span>Ponderador: <b>${esc(c.ponderador)}</b></span>`);
        if (c.poblacion) p.push(`<span>Población expandida: <b>${n(c.poblacion)}</b></span>`);
        return p.join("") + (c.filtros && c.filtros.length ? `<span>Filtros: ${esc(c.filtros.join("; "))}</span>` : "") + (c.n_detalle ? `<span>${esc(c.n_detalle)}</span>` : "") + (c.exclusiones && c.exclusiones.length ? `<span>Excluidos: ${esc(c.exclusiones.join("; "))}</span>` : "");
      }
      const activoMd = () => { const b = $("mdSub").querySelector('[aria-pressed="true"]'); return b ? b.dataset.v : "ev"; };
      const pintOrig = A.pintarCtxEPH;
      A.pintarCtxEPH = () => {
        const v = activoMd(); if (v === "ing" && A.EPHCTX.tr) A.EPHCTX.ing = A.EPHCTX.tr;
        if (pintOrig) pintOrig();
        if (A.__aplVista && $("aplCtx")) $("aplCtx").innerHTML = ctxHTML(A.EPHCTX[A.__aplVista]);
        if ($("tphCtx") && $("mdPob").parentElement === $("mod-tph")) $("tphCtx").innerHTML = ctxHTML(A.EPHCTX.msim);
      };

      /* ---------- registros: lo que se fue de Empleo e ingresos ---------- */
      for (const k of ["tr", "ml", "dec", "hk", "dur", "msim", "micro"]) delete A.MDB[k];
      delete A.MDR.micro;
      Object.assign(A.MDB, { lab: "mdTr", ing: "mdTr" });

      /* ---------- Estimación de modelos ---------- */
      const abrirEstimacion = (m = "series") => {
        const ir = () => { if ($("ecoMenu").value !== "mod") { $("ecoMenu").value = "mod"; $("ecoMenu").dispatchEvent(new Event("change")); } if (A.constructor && A.constructor.modo) A.constructor.modo(m); };
        if (location.hash.split("/")[0] !== "#econometria") { location.hash = "#econometria"; setTimeout(ir, 0); } else ir();
      };
      A.abrirEstimacion = abrirEstimacion;

      /* ---------- Aplicaciones empíricas con controles propios ---------- */
      const APL = [
        { k: "ml", box: "mdMl", tema: "Mercado de trabajo e ingresos", tag: "logit multinomial", n: "Estados laborales (logit multinomial)", d: "Cómo se reparte la población de 25 a 64 años entre inactivos, desocupados, asalariados formales y ocupados informales o independientes, y qué lo explica: educación, edad, sexo y la composición del hogar." },
        { k: "dec", box: "mdDec2", tema: "Mercado de trabajo e ingresos", tag: "descomposición", n: "Brechas y descomposiciones (Oaxaca-Blinder y RIF)", d: "Descompone brechas de ingreso (por ejemplo entre varones y mujeres, o entre formales e informales) en la parte que explican las características y la que no, también a lo largo de la distribución." },
        { k: "hk", box: "mdHk", tema: "Mercado de trabajo e ingresos", tag: "Heckman y Tobit", n: "Selección y censura (Heckman y Tobit)", d: "Corrige el sesgo de estimar salarios solo con quienes trabajan (Heckman en dos etapas) y modela las horas trabajadas censuradas en cero (Tobit)." },
        { k: "dur", box: "mdDur", tema: "Mercado de trabajo e ingresos", tag: "riesgo proporcional", n: "Duración del desempleo", d: "Probabilidad de conseguir empleo según el tiempo de búsqueda, curvas de supervivencia y un modelo de riesgo proporcional en tiempo discreto con el panel rotativo de la EPH." }
      ];
      A.APL_VISTAS = APL;
      const aplHost = $("cmAplVista");
      if (aplHost) {
        aplHost.innerHTML = `<div class="apl-cab"><h4 id="aplVT"></h4><button type="button" class="btn alt" id="aplVolver">Volver a las aplicaciones</button></div><p class="small mute" id="aplVD" style="margin:0 0 8px"></p><div class="estado" id="aplCtx"></div>`;
        for (const c of APL) { const b = $(c.box); if (b) { b.hidden = true; aplHost.append(b); } }
        $("aplVolver").addEventListener("click", () => { A.__aplVista = null; aplHost.hidden = true; $("cmAplLista").hidden = false; if (A.constructor && A.constructor.pintarApl) A.constructor.pintarApl(); $("cmApl").scrollIntoView({ block: "start" }); });
      }
      A.abrirAplVista = k => {
        const c = APL.find(x => x.k === k); if (!c || !aplHost) return;
        abrirEstimacion("apl");
        setTimeout(() => {
          A.__aplVista = k;
          for (const x of APL) { const b = $(x.box); if (b) b.hidden = x.k !== k; }
          $("aplVT").textContent = c.n; $("aplVD").textContent = c.d; $("cmAplLista").hidden = true; aplHost.hidden = false;
          $("aplCtx").innerHTML = ctxHTML(A.EPHCTX[k]);
          try { A.MDR[k](); } catch (er) { console.error(er); }
          aplHost.scrollIntoView({ block: "start" });
        }, 0);
      };

      /* ---------- Transferencias y pobreza en Simulación: en simulacion.js (v68) ---------- */
      window.ECO_SIM.correr("transferencias", { A, $ });

      /* ---------- Mercado laboral e Ingresos y desigualdad (comparten la base del trimestre) ---------- */
      const tr = $("mdTr"), der = $("mdTiles").parentElement;
      { let tras = false; [...der.children].forEach(ch => { if (ch.classList.contains("two") && !tras) { ch.classList.add("tr-dist"); tras = true; return; } if (tras) ch.classList.add("tr-mincer"); }); }
      const ing = document.createElement("div"); ing.id = "mdIng"; ing.innerHTML = `<div class="tiles" id="mdIngCmp"></div><p class="small mute" id="mdIngCmpN"></p><p><button type="button" class="btn alt" id="mdIngEst">Estimar un modelo con estos datos</button></p><p class="note">Abre Análisis → Estimación de modelos con la ecuación de Mincer del trimestre, la región, el sexo y la edad elegidos, lista para modificar (con diagnóstico de colinealidad, otros cuantiles y script de Python).</p>`;
      der.querySelector(".tr-dist").after(ing);
      $("mdLoad").insertAdjacentHTML("afterend", '<p class="msg" id="mdCmpLoad" style="margin:0 0 14px" hidden></p>');
      const modoTr = m => {
        tr.dataset.modo = m; tr.hidden = false;
        for (const id of ["mdW", "mdPop"]) { const l = lbl(id); if (l) l.hidden = m === "lab"; }
        const l = lbl("mdSe"); if (l) l.hidden = true;
        $("mdLab").hidden = m !== "lab";
      };
      A.MDR.lab = () => { modoTr("lab"); A.MDR.tr(); };
      A.MDR.ing = () => { modoTr("ing"); A.MDR.tr(); };
      const MQd = A.MQ.slice().reverse();
      $("mdCmp").innerHTML = '<option value="">Sin comparar</option>' + MQd.map(k => `<option value="${k}">${qLab(k)}</option>`).join("");
      if (window.ECO_EPH_HISTORICOS) window.ECO_EPH_HISTORICOS($("mdCmp"));
      { const q0 = $("mdQ").value, i = A.MQ.indexOf(q0); if (i >= 4) $("mdCmp").value = A.MQ[i - 4]; }
      $("mdCmp").addEventListener("change", () => A.MDR.tr());

      // filtros de la vista; cada fila del detalle cambia una dimensión y conserva las demás
      const filtrosTr = () => { const edv = $("mdEdad").value, [e0, e1] = edv ? edv.split("-").map(Number) : [14, 200]; return { rg: +$("mdReg").value || 0, sx: +$("mdSexo").value || 0, e0, e1, neG: NE_G($("mdNe").value) }; };
      function tasas(Q, f) {
        let P = 0, Ac = 0, O = 0, D = 0, AS = 0, ASI = 0, n = 0;
        for (let i = 0; i < Q.ed.length; i++) {
          if ((f.rg && Q.rg[i] !== f.rg) || (f.sx && Q.sx[i] !== f.sx) || Q.ed[i] < f.e0 || Q.ed[i] > f.e1 || (f.neG && !f.neG.includes(Q.ne[i]))) continue;
          const w = Q.w[i], es = Q.es[i]; if (!E.ephEstadoValido(es) || !E.ephPesoValido(w)) continue;
          n++; P += w; if (es === 1 || es === 2) Ac += w; if (es === 1) O += w; if (es === 2) D += w;
          if (es === 1 && Q.co[i] === 3 && (Q.fo[i] === 1 || Q.fo[i] === 2)) { AS += w; if (Q.fo[i] === 2) ASI += w; }
        }
        return { act: P ? Ac / P * 100 : null, emp: P ? O / P * 100 : null, des: Ac ? D / Ac * 100 : null, inf: AS ? ASI / AS * 100 : null, n, P };
      }
      function ingresos(Q, f, pop, wm) {
        const inc = [], wts = []; let sF = 0, wF = 0, sN = 0, wN = 0;
        for (let i = 0; i < Q.ed.length; i++) {
          if ((f.rg && Q.rg[i] !== f.rg) || (f.sx && Q.sx[i] !== f.sx) || Q.ed[i] < f.e0 || Q.ed[i] > f.e1 || (f.neG && !f.neG.includes(Q.ne[i]))) continue;
          if (!E.ephEstadoValido(Q.es[i]) || !E.ephPesoValido(Q.w[i]) || Q.es[i] !== 1 || !(Q.y[i] > 0)) continue;
          const ww = wm === "pondiio" ? Q.wi[i] : wm === "pondera" ? Q.w[i] : 1; if (!(ww > 0)) continue;
          const asal = Q.co[i] === 3; if (asal && Q.fo[i] === 1) { sF += Q.y[i] * ww; wF += ww; } if (asal && Q.fo[i] === 2) { sN += Q.y[i] * ww; wN += ww; }
          const ok = pop === "oc" || (pop === "as" && asal) || (pop === "asf" && asal && Q.fo[i] === 1) || (pop === "asi" && asal && Q.fo[i] === 2) || (pop === "cp" && Q.co[i] === 2);
          if (ok) { inc.push(Q.y[i]); wts.push(ww); }
        }
        if (inc.length < 30) return null;
        const d = E.deciles(inc, wts);
        return { med: E.wq(inc, wts, 0.5), gini: E.gini(inc, wts).g, brecha: wF && wN ? (sF / wF) / (sN / wN) : null, d10d1: d.sh[0] ? d.sh[9] / d.sh[0] : null, n: inc.length };
      }
      const qCmp = () => { const c = $("mdCmp").value; return c && c !== $("mdQ").value ? c : null; };
      const cargarCmp = (q, cb) => A.loadQ(q, cb, "mdCmpLoad");

      /* v81: la comparación con otro trimestre se ve: cada tarjeta abre con la diferencia en puntos (con color) y la tabla por grupo
         suma, para cada tasa, la diferencia con el trimestre elegido. Antes solo cambiaba una línea chica de las tarjetas. */
      function pintarLab(Q, Q2) {
        const f = filtrosTr(), t = tasas(Q, f), q = $("mdQ").value, qc = Q2 ? qCmp() : null, cmpT = Q2 ? tasas(Q2, f) : null, edT = f.e0 === 14 && f.e1 >= 120 ? "14 años y más" : f.e0 + " a " + Math.min(f.e1, 99) + " años";
        const base = () => [["act", "Tasa de actividad", "Activos sobre la población · " + edT], ["emp", "Tasa de empleo", "Ocupados sobre la población"], ["des", "Tasa de desocupación", "Desocupados sobre los activos"], ["inf", "Informalidad asalariada", "Asalariados sin descuento jubilatorio"]]
          .map(([k, n, s], j) => tile(n, pp(t[k]), cmpT && t[k] != null && cmpT[k] != null ? (Math.abs(t[k] - cmpT[k]) < 0.05 ? "Sin cambio" : sg(t[k] - cmpT[k]) + " p.p.") + " contra el " + qLab(qc) + " (" + pp(cmpT[k]) + ")" : s, !j)).join("");
        const dif = (a, b) => a != null && b != null ? `<td class="lab-dif">${sg(a - b)}</td>` : `<td class="lab-dif">–</td>`;
        const filas = (dim, lista, over) => [`<tr class="grp"><td colspan="${Q2 ? 10 : 6}">${dim}</td></tr>`].concat(lista.map(([v, n]) => { const r = tasas(Q, over(v)), r2 = Q2 ? tasas(Q2, over(v)) : null;
          return `<tr><td>${esc(n)}</td>` + ["act", "emp", "des", "inf"].map(k => `<td>${pp(r[k])}</td>` + (r2 ? dif(r[k], r2[k]) : "")).join("") + `<td>${nf(r.n, 0)}</td></tr>`; })).join("");
        const dH = Q2 ? `<th title="Diferencia con el ${esc(qLab(qc))}, en puntos porcentuales">Dif. p.p.</th>` : "";
        const tabla = `<div class="card" style="margin-top:14px"><h3>Tasas por grupo, ${esc(qLab(q))}${Q2 ? " y diferencia con el " + esc(qLab(qc)) : ""}</h3><div class="scroll"><table class="stack lab-tabla"><thead><tr><th>Grupo</th><th>Actividad</th>${dH}<th>Empleo</th>${dH}<th>Desocupación</th>${dH}<th>Informalidad asalariada</th>${dH}<th>Personas en la muestra</th></tr></thead><tbody>` +
          filas("Sexo", [[1, "Varones"], [2, "Mujeres"]], v => ({ ...f, sx: v })) +
          filas("Edad", EDADES, v => { const [a, b] = v.split("-").map(Number); return { ...f, e0: a, e1: b }; }) +
          filas("Nivel educativo", ["pri", "3", "4", "5", "6"].map(k => [k, NE_N[k]]), v => ({ ...f, neG: NE_G(v) })) +
          filas("Región", RG, v => ({ ...f, rg: v })) +
          `</tbody></table></div><p class="note">Cada fila cambia una dimensión y conserva los demás filtros elegidos. Tasas con PONDERA; la desocupación se calcula sobre los activos y la informalidad sobre los asalariados.</p></div>`;
        const pie = `<p><button type="button" class="btn alt" id="mdLabEst">Estimar un modelo con estos datos</button></p><p class="note">Abre Análisis → Estimación de modelos con la probabilidad de estar desocupado (logit con efectos marginales) para el trimestre, la región, el sexo y la edad elegidos, lista para modificar.</p>`;
        $("mdLab").innerHTML = `<div class="tiles" id="mdLabT">${base()}</div>${Q2 || !qCmp() ? "" : '<p class="note" id="mdLabCmpN">Cargando el ' + esc(qLab(qCmp())) + " para comparar…</p>"}${tabla}${pie}`;
        $("mdLabEst").addEventListener("click", () => estimarCon("desoc"));
        const c = A.EPHCTX.tr || {};
        A.ctxEPH("lab", { trimestre: q, unidad: "personas", universo: c.universo, aglomerado: c.aglomerado, filtros: (c.filtros || []).filter(x => !/^distribución de ingresos/.test(x)), n_original: Q.ed.length, n_filtrado: c.n_filtrado, n_efectivo: t.n, ponderador: "PONDERA", poblacion: t.P, exclusiones: (c.exclusiones || []).filter(x => /estado laboral|PONDERA/.test(x)) });
        const qq = qCmp(); if (qq && !Q2) cargarCmp(qq, B => { if ($("mdTr").dataset.modo !== "lab" || qCmp() !== qq || $("mdQ").value !== q) return; pintarLab(Q, B); });
      }
      function pintarIng(Q, o) {
        const qc = qCmp(); $("mdIngCmp").innerHTML = ""; $("mdIngCmpN").textContent = "";
        if (!qc || o.poco) return;
        $("mdIngCmpN").textContent = "Cargando el " + qLab(qc) + " para comparar…";
        cargarCmp(qc, Q2 => {
          if ($("mdTr").dataset.modo !== "ing" || qCmp() !== qc) return;
          const f = filtrosTr(), a = ingresos(Q, f, o.pop, o.wm), b = ingresos(Q2, f, o.pop, o.wm), q = $("mdQ").value;
          if (!a || !b) { $("mdIngCmpN").textContent = "Muy pocos casos con ingreso para comparar con el " + qLab(qc) + "."; return; }
          const i1 = A.ipcQ(q), i2 = A.ipcQ(qc), real = i1 && i2 ? ((a.med / i1) / (b.med / i2) - 1) * 100 : null;
          $("mdIngCmp").innerHTML = [tile("Mediana real contra el " + qLab(qc), real == null ? "–" : sg(real) + "%", "Descontada la inflación con el IPC promedio de cada trimestre", true),
            tile("Gini en el " + qLab(qc), nf(b.gini, 3), nf(a.gini, 3) + " en el " + qLab(q)),
            tile("Brecha formal / informal en el " + qLab(qc), b.brecha == null ? "–" : nf(b.brecha, 2) + " veces", a.brecha == null ? "" : nf(a.brecha, 2) + " veces en el " + qLab(q)),
            tile("Decil 10 / decil 1 en el " + qLab(qc), b.d10d1 == null ? "–" : nf(b.d10d1, 1) + " veces", a.d10d1 == null ? "" : nf(a.d10d1, 1) + " veces en el " + qLab(q))].join("");
          $("mdIngCmpN").textContent = "Mismos filtros, población y ponderador en los dos trimestres. Los ingresos se declaran en pesos de cada trimestre; la mediana se compara descontada la inflación.";
        });
      }
      A.tasasEPH = tasas;  // también la usa la prueba que la contrasta con las series publicadas
      A.trDespues = (Q, o) => { const m = $("mdTr").dataset.modo; if (m === "lab") pintarLab(Q); else if (m === "ing") pintarIng(Q, o); };
      $("mdIngEst").addEventListener("click", () => estimarCon("mincer"));
      function estimarCon(caso) {
        const f = filtrosTr(), q = $("mdQ").value, extra = { q0: q, q1: q, region: f.rg, sexo: f.sx, edadMin: f.e0, edadMax: Math.min(f.e1, 120) };
        abrirEstimacion("eph");
        setTimeout(() => { if (A.constructorEPH) A.constructorEPH.cargarCaso(caso, extra); document.getElementById("ecoMod")?.scrollIntoView({ block: "start" }); }, 50);
      }

      /* ---------- Evolución 2016-2026 con cortes por sexo, edad y nivel educativo ---------- */
      const EPQ = A.EPQ || [], EPS = window.EPH_SERIES, CACHE = {};
      let evTicket = 0;
      const cortesEv = () => { const sx = +$("evSx").value || 0, edv = $("evEd").value, ne = $("evNe").value; if (!sx && !edv && !ne) return null; const [e0, e1] = edv ? edv.split("-").map(Number) : [14, 200]; return { sx, e0, e1, neG: NE_G(ne), edv, ne }; };
      async function baseCompacta(k) {
        if (CACHE[k] !== undefined) return CACHE[k];
        try {
          const z = await A.cargarEPHVerificada(k), b = z.base, n = b.ed.length, c = { rg: new Int8Array(n), sx: new Int8Array(n), ed: new Uint8Array(n), ne: new Int8Array(n), es: new Int8Array(n), co: new Int8Array(n), fo: new Int8Array(n), w: new Float32Array(n) };
          for (let i = 0; i < n; i++) { c.rg[i] = b.rg[i]; c.sx[i] = b.sx[i]; c.ed[i] = Math.min(255, Math.max(0, b.ed[i])); c.ne[i] = b.ne[i]; c.es[i] = b.es[i]; c.co[i] = b.co[i]; c.fo[i] = b.fo[i]; c.w[i] = b.w[i]; }
          return (CACHE[k] = c);
        } catch (_) { return (CACHE[k] = null); }
      }
      async function evCortes() {
        const c = cortesEv(), ind = $("evI").value, nota = $("evNotaCorte"), t = ++evTicket;
        if (!c) { nota.hidden = true; return; }
        nota.hidden = false;
        if (!["des", "act", "emp", "inf"].includes(ind)) { nota.textContent = "Los cortes por sexo, edad y nivel educativo se aplican a las tasas del mercado de trabajo (actividad, empleo, desocupación e informalidad). Este indicador se muestra para el total."; return; }
        const rg = +$("evR").value || 0, f = { rg, sx: c.sx, e0: c.e0, e1: c.e1, neG: c.neG }, f0 = { rg, sx: 0, e0: 14, e1: 200, neG: null }, v = new Array(EPQ.length).fill(null), total = new Array(EPQ.length).fill(null);
        let hechos = 0, faltan = 0;
        const L = EPQ.map(qLab), nm = { des: "Tasa de desocupación", act: "Tasa de actividad", emp: "Tasa de empleo", inf: "Informalidad de asalariados" }[ind];
        const grupo = [c.sx ? (c.sx === 2 ? "mujeres" : "varones") : null, c.edv ? EDADES.find(x => x[0] === c.edv)[1] + " años" : null, c.ne ? NE_N[c.ne].toLowerCase() : null].filter(Boolean).join(", ");
        const dibujar = fin => {
          if (t !== evTicket) return;
          const n = v.length - 1, ult = v.map((x, i) => [x, i]).filter(z => z[0] != null), u = ult.length ? ult[ult.length - 1] : null, ua = u && u[1] >= 4 ? v[u[1] - 4] : null;
          chart("evChart", { type: "line", data: { labels: L, datasets: [ds(nm + " · " + grupo, v, 0, { pointRadius: 2, spanGaps: false }), ds(nm + " · total de 14 años y más", total, 3, { borderDash: [5, 4], pointRadius: 0 })] }, options: { scales: { x: { ticks: { maxTicksLimit: 11 } }, y: { title: { display: true, text: "%" } } } } });
          if (u) { const vals = v.filter(x => x != null), mn = Math.min(...vals), mx = Math.max(...vals);
            $("evTiles").innerHTML = [tile(nm + ", " + L[u[1]] + " · " + grupo, pp(u[0]), ua != null ? "Un año antes " + pp(ua) : "Total de 14 años y más: " + pp(total[u[1]]), true), tile("Mínimo de la serie", pp(mn), L[v.indexOf(mn)]), tile("Máximo de la serie", pp(mx), L[v.indexOf(mx)])].join(""); }
          nota.textContent = fin ? "Serie de " + grupo + " calculada con las bases individuales de la EPH (PONDERA)" + (faltan ? "; " + faltan + " trimestres sin base disponible quedan sin dato." : ".") + " Las bases individuales cubren a las personas de 14 años y más, así que las tasas de actividad y empleo se calculan sobre esa población (las del total publicadas usan toda la población). La línea punteada es el total de 14 años y más con la misma fuente." : "Calculando con las bases individuales de la EPH: " + hechos + " de " + EPQ.length + " trimestres…";
          $("evNote").textContent = ind === "inf" ? "Asalariados sin descuento jubilatorio sobre el total de asalariados del grupo." : "Tasas sobre la población del grupo en los aglomerados relevados.";
        };
        A.ctxEPH("ev", { trimestre: qLab(EPQ[0]) + " a " + qLab(EPQ[EPQ.length - 1]), unidad: "personas", universo: "población de los 31 aglomerados urbanos", aglomerado: rg ? $("evR").selectedOptions[0].textContent : null, agregado: true,
          cobertura: "series trimestrales calculadas con cada base individual de la EPH", ponderador: "PONDERA", filtros: [grupo] });
        dibujar(false);
        const cola = EPQ.map((k, i) => [k, i]).reverse(); let ultimoDibujo = 0;
        const trabajar = async () => { while (cola.length) { const [k, i] = cola.shift(); const b = await baseCompacta(k); if (t !== evTicket) return; if (b) { v[i] = tasas(b, f)[ind]; total[i] = tasas(b, f0)[ind]; } else faltan++; hechos++; if (hechos - ultimoDibujo >= 6) { ultimoDibujo = hechos; dibujar(false); } } };
        await Promise.all([trabajar(), trabajar(), trabajar()]);
        dibujar(true);
      }
      ["evI", "evR", "evSx", "evEd", "evNe"].forEach(id => $(id).addEventListener("change", () => { if (id === "evSx" || id === "evEd" || id === "evNe") A.MDR.ev(); else evCortes(); }));
      const evOrig = A.MDR.ev; A.MDR.ev = () => { evTicket++; evOrig(); evCortes(); };

      /* ---------- buscador global ---------- */
      for (const c of APL) A.registrarVistaGlobal?.({ t: c.n, d: "Análisis · Aplicaciones empíricas", ir: () => A.abrirAplVista(c.k) });
      A.registrarVistaGlobal?.({ t: "Estimación de modelos con microdatos de la EPH", d: "Análisis", ir: () => abrirEstimacion("eph") });
      A.registrarVistaGlobal?.({ t: "Aplicaciones empíricas", d: "Análisis · Estimación de modelos", ir: () => abrirEstimacion("apl") });

      /* ---------- enlaces viejos ---------- */
      function redirigir() {
        const [h, sub] = location.hash.slice(1).split("/"); if (h !== "microdatos" || !sub) return;
        const fuera = () => document.querySelector("#microdatos .ruta-invalida")?.remove();
        if (sub === "tr") { fuera(); history.replaceState(null, "", "#microdatos/ing"); A.route(); $("mdSub").querySelector('[data-v="ing"]').click(); }
        else if (APL.some(c => c.k === sub)) { fuera(); history.replaceState(null, "", "#econometria"); A.route(); A.abrirAplVista(sub); }
        else if (sub === "msim") { fuera(); history.replaceState(null, "", "#modelos/tph"); A.route(); A.abrirModelo("tph", true); }
        else if (sub === "micro" || sub === "constructor") { fuera(); history.replaceState(null, "", "#econometria"); A.route(); abrirEstimacion("eph"); }
      }
      window.addEventListener("hashchange", () => setTimeout(redirigir, 0));
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(redirigir, 0)); else setTimeout(redirigir, 0);
    })();
  };

  /* ======================================================================================================================
     filtros · fila de filtros de Empleo e ingresos, «Aplicar» y resumen del corte · antes app26.js (sección 5)
     ====================================================================================================================== */
  ETAPAS.filtros = function (c) {
    "use strict";
    const { A, $, esc, refrescarToggle } = c;
    /* ---------- 5. Empleo e ingresos: fila de filtros arriba, «Aplicar» confirma, resumen del corte debajo ----------
       Los cambios que hace la persona quedan pendientes hasta «Aplicar»: el resultado anterior sigue a la vista con «Cambios sin
       aplicar» y «Descartar». Los cambios que hace la propia página (enlaces, restaurar una configuración) se aplican como siempre. */
    const md = $("microdatos");
    if (md) {
      md.classList.add("filtros-arriba");
      const rotEmp = () => { const b = $("mdSub") && $("mdSub").querySelector('[data-v="ev"]'); if (b && b.textContent !== "Evolución") b.textContent = "Evolución"; refrescarToggle($("mdSub")); };
      rotEmp(); window.addEventListener("load", rotEmp);
      const CTRL = "select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=range])";
      const valor = el => el.value;
      md.querySelectorAll(".grid > .ctl").forEach(ctl => {
        const propios = () => [...ctl.querySelectorAll(":scope > label")].map(l => l.querySelector(CTRL)).filter(Boolean);
        const base = new Map();   // valor aplicado de cada control
        const tomar = () => propios().forEach(el => base.set(el, valor(el)));
        const pend = new Set();
        const acc = document.createElement("div"); acc.className = "ctl-acciones";
        acc.innerHTML = '<button type="button" class="btn ctl-aplicar">Aplicar</button><span class="ctl-pend" hidden role="status">Cambios sin aplicar</span><button type="button" class="lnk ctl-descartar" hidden>Descartar</button>';
        const labels = ctl.querySelectorAll(":scope > label");
        if (labels.length) labels[labels.length - 1].after(acc); else ctl.prepend(acc);
        const [bAp, sPend, bDes] = acc.children;
        const pintar = () => { const h = pend.size > 0; sPend.hidden = bDes.hidden = !h; ctl.classList.toggle("pendiente", h); bAp.classList.toggle("alt", !h); };
        const bloquear = e => {
          const el = e.target; if (!el.matches || !el.matches(CTRL) || el.parentElement.parentElement !== ctl) return;
          if (!e.isTrusted) { base.set(el, valor(el)); pend.delete(el); pintar(); return; }   // cambio hecho por la página: sigue su curso
          e.stopImmediatePropagation(); e.stopPropagation();
          if (!base.has(el)) base.set(el, valor(el));
          if (valor(el) === base.get(el)) pend.delete(el); else pend.add(el);
          pintar();
        };
        ctl.addEventListener("change", bloquear, true); ctl.addEventListener("input", bloquear, true);
        const aplicar = () => { const L = [...pend]; pend.clear(); pintar();
          // v84 (auditoría 10): al aplicar, los filtros se pliegan (en celular) para que el resultado quede cerca
          if (ctl.classList.contains("mas-abiertos") && window.matchMedia("(max-width:760px)").matches) { ctl.classList.remove("mas-abiertos"); const fb0 = ctl.querySelector(".ctl-mas") || (acc && acc.querySelector(".ctl-mas")); if (fb0) fb0.setAttribute("aria-expanded", "false"); } L.forEach(el => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }); setTimeout(() => md.dispatchEvent(new CustomEvent("eco:empleo-aplicado")), 0); };
        bAp.addEventListener("click", aplicar);
        bDes.addEventListener("click", () => { pend.forEach(el => { el.value = base.get(el); }); pend.clear(); pintar(); });
        ctl.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches && e.target.matches("input") && pend.size) { e.preventDefault(); aplicar(); } });
        tomar(); window.addEventListener("load", tomar);
        // en celular: el primer control a la vista y «Filtros», con la cantidad de filtros que difieren del valor inicial
        const inicial = new Map(); propios().forEach(el => inicial.set(el, el.value));
        if (propios().length > 2) {
          const fb = document.createElement("button"); fb.type = "button"; fb.className = "btn alt ctl-mas"; fb.setAttribute("aria-expanded", "false");
          const rot = () => { const n = propios().slice(1).filter(el => el.value !== inicial.get(el)).length; fb.textContent = "Filtros" + (n ? " (" + n + ")" : ""); };
          fb.addEventListener("click", () => { const v = !ctl.classList.contains("mas-abiertos"); ctl.classList.toggle("mas-abiertos", v); fb.setAttribute("aria-expanded", String(v)); });
          // v80 (auditoría visual V05): «Filtros» y «Aplicar» comparten la fila
          acc.prepend(fb);
          ctl.addEventListener("change", rot); md.addEventListener("eco:empleo-aplicado", rot); rot();
        }
      });
      // el resumen del corte (#mdCtx, compartido) va debajo de la fila de filtros de la pestaña visible
      const ctx = () => $("mdCtx");
      const ubicarCtx = () => { const c = ctx(); if (!c) return; const g = [...md.querySelectorAll(":scope > .grid")].find(x => !x.hidden && x.offsetParent !== null); const ctl = g && g.querySelector(":scope > .ctl"); if (ctl && c.previousElementSibling !== ctl) ctl.after(c); };
      if ($("mdSub")) $("mdSub").addEventListener("click", () => setTimeout(ubicarCtx, 0));
      window.addEventListener("hashchange", () => setTimeout(ubicarCtx, 30)); window.addEventListener("load", () => setTimeout(ubicarCtx, 0)); setTimeout(ubicarCtx, 0);

      // v80 (V05): el gráfico de Evolución lleva arriba el indicador, su universo geográfico y trimestre, y el último dato;
      // se arma con la primera tarjeta, así cambia con cada filtro aplicado
      const evT = $("evTiles"), evC = $("evChart");
      if (evT && evC) {
        const card = evC.closest(".card"), cab = document.createElement("div"); cab.className = "ev-cab"; cab.id = "evCab"; card.prepend(cab);
        const armar = () => { const t = evT.querySelector(".tile"); if (!t) { cab.hidden = true; return; }
          const l = t.querySelector(".l").textContent, v = t.querySelector(".v").textContent, i = l.lastIndexOf(", "), nom = i > 0 ? l.slice(0, i) : l, q = i > 0 ? l.slice(i + 2) : "";
          const r = $("evR"), geo = r && r.value ? r.selectedOptions[0].textContent.trim() + " (aglomerados de la región)" : "31 aglomerados urbanos";
          cab.hidden = false; cab.innerHTML = `<div><h3>${esc(nom)}</h3><p class="small mute">${esc(geo + (q ? " · " + q : ""))}</p><button type="button" class="lnk small" data-ev-editar>Editar filtros</button></div><b class="ev-cab-v">${esc(v)}</b>`; };
        new MutationObserver(armar).observe(evT, { childList: true }); armar();
        // v84 (auditoría 10): después de «Aplicar», la página va al resumen del resultado (cifra, región, trimestre y universo) con el
        // foco en su título, y desde ahí «Editar filtros» vuelve a los controles con la selección conservada
        const irResultado = () => { if (cab.hidden || cab.offsetParent === null) return; const b = $("barra"), bh = b ? Math.max(0, b.getBoundingClientRect().bottom) : 0;
          window.scrollTo({ top: Math.max(0, cab.getBoundingClientRect().top + window.scrollY - bh - 12) }); const h = cab.querySelector("h3"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
        md.addEventListener("eco:empleo-aplicado", () => { if (card.offsetParent === null) return; let hecho = false; const una = () => { if (hecho) return; hecho = true; mo.disconnect(); setTimeout(irResultado, 50); };
          const mo = new MutationObserver(una); mo.observe(cab, { childList: true, subtree: true, characterData: true }); setTimeout(una, 1500); });
        cab.addEventListener("click", e => { if (!e.target.closest("[data-ev-editar]")) return; const g = card.closest(".grid"), ctl = g && g.querySelector(":scope > .ctl"); if (!ctl) return;
          const b = $("barra"), bh = b ? Math.max(0, b.getBoundingClientRect().bottom) : 0; window.scrollTo({ top: Math.max(0, ctl.getBoundingClientRect().top + window.scrollY - bh - 12) });
          const mas = ctl.querySelector(".ctl-mas") || ctl.parentElement.querySelector(".ctl-mas"); if (mas && mas.getAttribute("aria-expanded") === "false" && window.matchMedia("(max-width:760px)").matches) mas.click();
          const f = $("evR") || ctl.querySelector("select"); if (f) f.focus({ preventScroll: true }); });
      }
      // Evolución: los cortes por sexo, edad y nivel educativo solo valen para las tasas del mercado de trabajo
      const evI = $("evI"), cortes = ["evSx", "evEd", "evNe"].map($).filter(Boolean);
      const compat = () => { if (!evI) return; const tasa = ["des", "act", "emp", "inf"].includes(evI.value); cortes.forEach(el => { el.disabled = !tasa; el.title = tasa ? "" : "Este corte se aplica solo a las tasas de actividad, empleo, desocupación e informalidad"; }); };
      if (evI) { evI.addEventListener("change", compat); compat(); }

      // envío a Análisis: qué serie se manda y si coincide con el corte elegido en Evolución
      const puente = md.querySelector(".eph-puente"), es = $("ephPuenteSerie");
      if (puente && es) {
        const res = document.createElement("div"); res.className = "envio-resumen"; res.id = "ephPuenteResumen"; res.setAttribute("role", "status");
        const nota = $("ephPuenteNota"); (nota || es.closest("label") || es).after(res);
        const txt = el => el && el.selectedOptions[0] ? el.selectedOptions[0].textContent.trim() : "";
        const corte = () => { const r = $("evR"), sx = $("evSx"), ed = $("evEd"), ne = $("evNe"), g = [];
          if (r && r.selectedIndex > 0) g.push(txt(r)); if (sx && sx.selectedIndex > 0 && !sx.disabled) g.push(txt(sx).toLowerCase()); if (ed && ed.selectedIndex > 0 && !ed.disabled) g.push(txt(ed) + " años"); if (ne && ne.selectedIndex > 0 && !ne.disabled) g.push(txt(ne).toLowerCase()); return g; };
        let confirmado = false;
        const pintarEnvio = () => {
          const g = corte(), sel = txt(es), q = (A.EPQ || []), per = q.length ? (A.qLab ? A.qLab(q[0]) + " a " + A.qLab(q[q.length - 1]) : "") : "";
          const base = `<p><b>Se envía una serie agregada</b>: ${esc(sel)}, total de los 31 aglomerados, ambos sexos, 14 años y más${per ? ", " + esc(per) : ""}, trimestral, junto con la inflación compuesta al trimestre.</p>`;
          res.innerHTML = g.length && !confirmado ? base + `<div class="msg warn envio-aviso"><p>El corte elegido arriba (${esc(g.join(", "))}) no tiene una serie agregada en Análisis. Si seguís, se envía el total de aglomerados para ambos sexos.</p><p class="envio-op"><button type="button" class="btn alt" data-envio="total">Enviar el total igual</button><button type="button" class="lnk" data-envio="cambiar">Cambiar la selección</button></p></div>` : base;
          res.classList.toggle("con-aviso", !!(g.length && !confirmado));
        };
        res.addEventListener("click", e => { const b = e.target.closest("[data-envio]"); if (!b) return;
          if (b.dataset.envio === "total") { confirmado = true; pintarEnvio(); }
          else { const c = $("evR"); const g = $("mdEv"); if (g) g.scrollIntoView({ block: "start", behavior: "smooth" }); if (c) setTimeout(() => c.focus({ preventScroll: true }), 250); } });
        ["ephPuenteEco", "ephPuenteExp"].forEach(id => { const b = $(id); if (b) b.addEventListener("click", e => { if (corte().length && !confirmado) { e.preventDefault(); e.stopImmediatePropagation(); pintarEnvio(); const w = res.querySelector("[data-envio=total]"); if (w) w.focus(); } }, true); });
        // el indicador del envío sigue al de Evolución cuando existe su serie agregada
        const seguir = () => { const k = evI && "eph_ag_" + evI.value; if (k && [...es.options].some(o => o.value === k) && es.value !== k) { es.value = k; es.dispatchEvent(new Event("change")); } confirmado = false; pintarEnvio(); };
        es.addEventListener("change", pintarEnvio); md.addEventListener("eco:empleo-aplicado", seguir); if (evI) evI.addEventListener("change", () => setTimeout(seguir, 0));
        seguir(); window.addEventListener("load", seguir);
      }
    }
  };
})();
