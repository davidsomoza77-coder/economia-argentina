// analisis.js · v65: el código del módulo Análisis en un solo archivo.
// Antes estaba repartido en app.js (series de tiempo, VAR, pronóstico, probit y logit, DiD y el menú), app2.js (Monte Carlo,
// panel, DiD escalonado, RD, experimentos, IV, CSV propio y ejemplos), app3.js (nowcast), app9.js (laboratorio de series),
// app10.js (cointegración), app16.js (regresores y ARIMA en pestañas), econometria_flujo.js, masivo_ui.js (modelo con cualquier
// serie), panel_universal_ui.js, did_cortes_ui.js, did_escalonado_ui.js, econometria_modo.js, constructor.js,
// constructor_eph.js y app27.js (pestañas y registro del resultado). El código es el mismo, copiado tal cual; cada parte corre
// exactamente donde corría antes: los archivos de origen la llaman con ECO_ANALISIS.correr(nombre, contexto) pasándole sus
// propias variables, e index.html llama a las demás donde estaban sus archivos. Los motores (constructor_motor.js,
// did_cortes.js, did_escalonado.js, panel_universal.js, motor_nativo.js…) siguen aparte: también los usan las pruebas en Node.
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_ANALISIS = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Análisis: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* v78: gráfico de dispersión con la recta de la regresión, a la vista apenas se estima.
     Con una sola explicativa (más la constante): Y contra X y la recta ajustada b0 + b1·X. Con varias: gráfico de regresión parcial
     (Frisch, Waugh y Lovell): los residuos de Y y de la explicativa elegida, cada uno regresado contra las demás; la pendiente de esa
     nube es exactamente el coeficiente de la regresión múltiple. Vale para MCO (con o sin ponderadores). Para los métodos donde esa
     igualdad no vale (MCGF, variables instrumentales), se muestra observado contra ajustado con la recta de 45°. */
  function resolverMC(M, v) { const n = M.length, A = M.map((r, i) => r.concat([v[i]]));
    for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-12) return null; [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; } }
    return A.map((r, i) => r[n] / r[i]); }
  function residuosMC(y, Z, w) {   // residuos de y regresada contra las columnas de Z (filas), con ponderadores w
    if (!Z.length || !Z[0].length) return y.slice(); const k = Z[0].length, M = Array.from({ length: k }, () => Array(k).fill(0)), v = Array(k).fill(0);
    y.forEach((yi, i) => { const wi = w ? w[i] : 1, z = Z[i]; for (let a = 0; a < k; a++) { v[a] += wi * z[a] * yi; for (let b = 0; b < k; b++) M[a][b] += wi * z[a] * z[b]; } });
    const b = resolverMC(M, v); if (!b) return null; return y.map((yi, i) => yi - Z[i].reduce((s, z, j) => s + z * b[j], 0)); }
  window.ECO_DISPERSION = function (o) {
    // o: { cont, y, X (filas, con la constante si la hay), nombres, coef (b por columna), w, metodo, yNombre, fitted, id }
    const { cont, y, X, nombres, w } = o, A = window.APP; if (!cont || !y || !X || !X.length) return;
    const esc = A.esc, nf = A.nf, iC = nombres.indexOf("Constante"), cand = nombres.map((n, j) => j).filter(j => j !== iC && X.some(r => r[j] !== X[0][j]));
    const lineal = ["mco", "ardl", "ols"].includes(o.metodo), id = o.id || "cmDisp";
    const def = cand.find(j => !/\(t−\d+\)$/.test(nombres[j])) ?? cand[0];
    const sel = lineal && cand.length > 1 ? `<label class="small">Explicativa <select data-disp-x>${cand.map(j => `<option value="${j}"${j === def ? " selected" : ""}>${esc(nombres[j])}</option>`).join("")}</select></label>` : "";
    // data-efimero: el selector del gráfico no es un control del análisis y no se guarda en los trabajos
    cont.innerHTML = `<div class="cm-disp" data-efimero><div class="cm-disp-cab"><h4 data-disp-t></h4>${sel}</div><div class="cv"><canvas id="${id}"></canvas></div><p class="note" data-disp-n></p></div>`;
    const MAXP = 2500, paso = Math.max(1, Math.ceil(y.length / MAXP));
    function dibujar(j) {
      let pts, linea, tit, nota, ex, ey;
      if (lineal && j != null && cand.length === 1 && iC >= 0 && nombres.length === 2) {
        const b0 = o.coef[iC], b1 = o.coef[j], xs = X.map(r => r[j]); pts = xs.map((x, i) => ({ x, y: y[i] }));
        const lo = Math.min(...xs), hi = Math.max(...xs); linea = [{ x: lo, y: b0 + b1 * lo }, { x: hi, y: b0 + b1 * hi }];
        tit = "Dispersión y recta de la regresión"; ex = nombres[j]; ey = o.yNombre || "Y";
        nota = "Cada punto es una observación de la muestra. La recta es la ajustada: pendiente " + nf(b1, 4) + (o.r2 != null ? ", R² " + nf(o.r2, 3) : "") + ".";
      } else if (lineal && j != null) {
        const otras = X.map(r => r.filter((_, k) => k !== j)), ry = residuosMC(y, otras, w), rx = residuosMC(X.map(r => r[j]), otras, w);
        if (!ry || !rx) { cont.querySelector("[data-disp-n]").textContent = "No se pudo armar el gráfico de regresión parcial con esta especificación."; return; }
        const b = o.coef[j]; pts = rx.map((x, i) => ({ x, y: ry[i] })); const lo = Math.min(...rx), hi = Math.max(...rx); linea = [{ x: lo, y: b * lo }, { x: hi, y: b * hi }];
        tit = "Dispersión y recta de la regresión (parcial)"; ex = nombres[j] + ", sin lo que explican las demás"; ey = (o.yNombre || "Y") + ", sin lo que explican las demás";
        nota = "Gráfico de regresión parcial: cada eje muestra lo que queda de la variable después de descontar el resto de las explicativas. La pendiente de la recta, " + nf(b, 4) + ", es el coeficiente de " + nombres[j] + " en el modelo completo.";
      } else {
        const f = o.fitted; if (!f) return; pts = f.map((x, i) => ({ x, y: y[i] })); const lo = Math.min(...f, ...y), hi = Math.max(...f, ...y); linea = [{ x: lo, y: lo }, { x: hi, y: hi }];
        tit = "Observado contra ajustado"; ex = "Ajustado"; ey = "Observado"; nota = "Cuanto más cerca de la recta de 45° quedan los puntos, mejor el ajuste. Con este método la recta de una regresión simple no representa el coeficiente estimado.";
      }
      if (paso > 1) { pts = pts.filter((_, i) => i % paso === 0); nota += " Se muestran " + nf(pts.length, 0) + " de " + nf(y.length, 0) + " observaciones (una de cada " + paso + "); la recta usa todas."; }
      cont.querySelector("[data-disp-t]").textContent = tit; cont.querySelector("[data-disp-n]").textContent = nota;
      A.chart(id, { type: "scatter", data: { datasets: [A.ds("Observaciones", pts, 0, { showLine: false, pointRadius: paso > 1 || pts.length > 400 ? 2 : 3.5, pointHoverRadius: 5 }), A.ds(lineal ? "Recta de la regresión" : "Recta de 45°", linea, 3, { showLine: true, pointRadius: 0, borderWidth: 2.5 })] },
        options: { interaction: { mode: "nearest", intersect: true }, scales: { x: { type: "linear", title: { display: true, text: ex } }, y: { title: { display: true, text: ey } } } } });
    }
    dibujar(def);
    const s = cont.querySelector("[data-disp-x]"); if (s) s.addEventListener("change", () => dibujar(+s.value));
  };

  /* ======================================================================================================================
     series · regresión de series de tiempo, VAR, pronóstico, probit y logit, diferencias en diferencias y el menú de Análisis · antes app.js, dentro de su bloque principal (02 ECONOMETRÍA)
     ====================================================================================================================== */
  ETAPAS.series = function (c) {
    const { $, A4, AE, CH, E, EPH_AG, EPQ, MQ, PAL, RGN, SR, TFN, UNIT, chart, ds, esc, loadQ, nf, qLab, realQ, sg, stars, state, tile } = c;
    const TSV = ["pibra", "rprimp", "rfinp", "recp", "infm", "infa", "reme", "remerr", "rem12", "remn12", "utdt", "trealx", "dep", "cclm", "mepm", "brccl", "brmep", "brblue", "emaem", "emaea", "ipia", "salra", "salnra", "salpra", "salpua", "sipaa", "treal", "badlar", "basea", "basera", "recra", "expoa", "impoa", "resd", "saldo", "ivar", "ganr", "dexr", "aporr", "m2pr", "prestr", "deppr", "circr", "prdep", "rprim12", "rfin12", "tpm", "pf30", "pfreal", "embi", "bandpos", "infnuc", "infreg", "infest", "infnuca", "infrega", "infesta", "smvmr", "hminr", "isaca", "iti", "fed", "usinf", "fedreal"].filter(k => SR.S[k]);
    const TSL = ["ipc", "tc", "ccl", "mep", "blue", "tcr", "itcrm", "emae", "ipi", "sal", "salr", "salnrr", "sipa", "res", "expo", "impo"].filter(k => SR.S[k]);
    // Catálogo universal: las series publicadas que entran solas (sin estar en las listas de arriba) se suman a los selectores.
    Object.keys(SR.S).filter(k => SR.S[k].auto && !TSV.includes(k) && !TSL.includes(k)).forEach(k => (SR.S[k].tipo === "tasa" ? TSV : TSL).push(k));
    EPH_AG.forEach(k => (SR.S[k].tipo === "tasa" ? TSV : TSL).push(k));
    const TSALL = TSV.concat(TSL);
    const optG = (arr, lab) => `<optgroup label="${lab}">` + arr.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join("") + "</optgroup>";
    // v65: tsY, tsX, vV1 a vV4 y fS guardan lo que eligen los buscadores de series (app14.js) y las casillas de regresores
    // (app16.js); están ocultos y suman más de 5.000 opciones. Abren con la opción elegida y la lista completa se arma después
    // de cargar o cuando algún código la consulta (llenado_diferido.js). El HTML de cada lista es el mismo de antes.
    const opc1 = k => `<option value="${k}">${esc(SR.S[k].n)}</option>`, enLista = L => k => L.includes(k) && !!SR.S[k], nombre = k => SR.S[k].n;
    ECO_LLENADO.seleccion($("tsY"), optG(TSV, "Variaciones y tasas") + optG(TSL, "Niveles (conviene transformarlos)"), { inicial: opc1(TSV[0]), admite: k => (TSV.includes(k) || TSL.includes(k)) && !!SR.S[k], texto: nombre });
    { const orden = [...new Set(TSALL.concat(Object.keys(SR.S)))], etiquetas = orden.map(k => `<label><input type="checkbox" value="${k}">${esc(SR.S[k].n)}</label>`);
      ECO_LLENADO.casillas($("tsX"), etiquetas.join(""), { orden, etiquetas }); }
    const MON = SR.idx.filter((_, k) => k > 0);
    $("tsFrom").innerHTML = $("tsTo").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join("");
    const PRE = { pt: { y: "infm", x: ["dep"], L: 3, yl: true, f: "2017-02", t: "2026-09" }, ph: { y: "infm", x: ["emaea"], L: 2, yl: true, f: "2018-01", t: "2026-08" }, tr: { y: "emaea", x: ["treal"], L: 3, yl: true, f: "2018-01", t: "2026-08" }, sr: { y: "salra", x: ["infa"], L: 2, yl: true, f: "2018-01", t: "2026-08" }, nr: { y: "salnra", x: ["salpra", "infa"], L: 0, yl: true, f: "2018-01", t: "2026-08" }, din: { y: "infa", x: ["basea"], L: 6, yl: true, f: "2018-01", t: "2026-05" }, rec: { y: "recra", x: ["emaea"], L: 0, yl: true, f: "2018-01", t: "2026-08" }, emp: { y: "sipaa", x: ["emaea"], L: 3, yl: true, f: "2018-01", t: "2024-11" }, tcx: { y: "expo", yt: "da", x: ["tcr"], xt: "da", L: 6, yl: true, f: "2018-01", t: "2026-09" }, brc: { y: "infm", x: ["brccl"], L: 3, yl: true, f: "2017-02", t: "2026-09" }, phe: { y: "infm", x: ["reme", "emaea", "dep"], L: 0, yl: true, f: "2017-02", t: "2026-08" }, adp: { y: "rem12", x: ["infa"], L: 1, yl: true, f: "2017-02", t: "2026-09" }, sor: { y: "remerr", x: ["dep"], L: 1, yl: false, f: "2017-02", t: "2026-09" }, trx: { y: "emaea", x: ["trealx"], L: 3, yl: true, f: "2017-04", t: "2026-08" } };
    function tsPreset() {
      const p = PRE[$("tsPreset").value]; if (!p) return;
      if ($("tsXspec")) $("tsXspec").value = "{}"; if($("tsFq")) $("tsFq").value="auto";
      $("tsY").value = p.y; ECO_LLENADO.marcar($("tsX"), p.x);   // v65: igual que recorrer todas las casillas
      $("tsL").value = p.L; $("tsYlag").checked = p.yl; $("tsSe").value = "hac"; $("tsYt").value = p.yt || "niv"; $("tsXt").value = p.xt || "niv";
      $("tsFrom").value = E.mi(p.f); { const ft = E.finDatos(SR, [p.y, ...p.x]); $("tsTo").value = MON.includes(ft) && ft >= E.mi(p.t) ? ft : E.mi(p.t); }  // v33: hasta el último dato común
    }
    function tsRun() {
      E.invalidarComun?.("ecoTs");
      window.APP && (window.APP.tsResultado=null); window.APP && (window.APP.tsUltimo=null);
      if($("tsDiag"))$("tsDiag").replaceChildren();
      E.limpiarDiagnosticosLineales("tsLineal");
      const se = $("tsSe").value, ponderado = se === "mcpf", orden = $("tsBgOrder");
      $("tsBgLabel").hidden = $("tsBgRange").hidden = ponderado;
      orden.disabled = true;
      orden.removeAttribute("max");
      $("tsBgSuggested").replaceChildren();
      $("tsBgRange").textContent = "";
      $("tsLo").textContent = $("tsL").value;
      const x = [...$("tsX").querySelectorAll("input:checked")].map(i => i.value).filter(v => v !== $("tsY").value);
      const msg = $("tsMsg");
      $("tsTiles").innerHTML = ""; $("tsTab").tBodies[0].innerHTML = "";
      for(const id of ["tsChart","tsSc"]) if(CH[id]){CH[id].destroy();delete CH[id];}
      if($("tsTabRepro")) $("tsTabRepro").closest("p").remove();
      state.cand=null;
      if (!x.length) { msg.innerHTML = '<p class="msg warn">Elegí al menos un regresor distinto de la variable dependiente.</p>'; return; }
      const yk = $("tsY").value, yt = $("tsYt").value, xt0 = $("tsXt").value, S2 = {};
      // v27 (155 y UX-39): una sola transformación por variable. Cada regresor puede tener su transformación y sus rezagos
      // (#tsXspec); los que no los declaran usan los valores por defecto. La serie se transforma una vez, desde su nivel.
      const spec = (() => { try { return JSON.parse(($("tsXspec") || {}).value || "{}") || {}; } catch (e) { return {}; } })();
      const trOf = k => (spec[k] && spec[k].tr) || xt0, LOf = k => spec[k] && Number.isInteger(spec[k].L) ? spec[k].L : +$("tsL").value, xt = x.length === 1 ? trOf(x[0]) : xt0;
      const trimestre = $("tsFq").value === "T", reglas=[];
      function preparar(k,tr){const s=SR.S[k];let v=s.v,f=s.f,n=s.n,u=UNIT(k,tr);if(trimestre){const q=E.aTrimestral(k,SR,window.ECO_CAT);if(q.regla==="sinregla")throw Error("La serie "+s.n+" no tiene regla de agregación trimestral.");v=q.v;f="T";reglas.push(s.n+": "+q.etiqueta);if(q.regla==="comp"){n=n.replace(/mensual/gi,"trimestral");if(n===s.n)n+=" (acumulado trimestral)";if(tr==="niv")u="% trimestral";}}if(tr==="real"||tr==="realda"){/* v33: misma regla y misma cuenta que el Explorador y el resto de Econometría */const apto=E.deflactable(s.u,s.n);if(!apto.ok)throw Error(s.n+": no se puede descontar la inflación. "+apto.motivo);const d=E.deflactar(v,f,SR,{rezago:s.ephAgregado?E.nucleo.REZAGO_INGRESOS_EPH:0});reglas.push(s.n+": descontada la inflación con el IPC, en pesos de "+(f==="T"?E.labQ(d.ref):E.lab(d.ref))+(s.ephAgregado?" (IPC del mes anterior a la entrevista)":""));return {n:n+TFN(tr),u,v:tr==="real"?d.v:E.tfSerie({...s,v:d.v,f},"da"),f};}
      return {n:n+TFN(tr),u,v:E.tfSerie({...s,v,f},tr),f};}
      try {S2.Y=preparar(yk,yt);x.forEach(k=>S2["X:"+k]=preparar(k,trOf(k)));}catch(e){msg.textContent=e.message;return;}
      $("tsFqInfo").textContent = (trimestre ? "Trimestral. Se agregan antes de transformar. " : "Cada serie en su frecuencia. Para combinar EPH con series mensuales, elegí trimestral. ") + reglas.join("; ");
      const r = E.tsReg({ idx: SR.idx, S: S2 }, { y: "Y", x: x.map(k => "X:" + k), lags: +$("tsL").value, lagsBy: Object.fromEntries(x.map(k => ["X:" + k, LOf(k)])), ylag: $("tsYlag").checked, from: +$("tsFrom").value, to: +$("tsTo").value, se, influence: true });
      const privado = [yk, ...x].some(k => SR.S[k].propia || SR.S[k].csv || SR.S[k].virtual || SR.S[k].fx);
      $("tsLineal").toggleAttribute("data-privado", privado);
      if (r.err) {
        msg.innerHTML = `<p class="msg warn">${esc(r.err)}</p>`;
        if (r.X && !ponderado) {
          E.mostrarDiagnosticosLineales("tsLineal", { vif: E.vif(r.X, r.names) });
          msg.insertAdjacentHTML("beforeend", '<p class="note">La pestaña Diagnósticos muestra el VIF de la matriz disponible.</p>');
        }
        return;
      }
      const ids = r.lab.map(r.step === 3 ? E.labQ : E.lab);
      // v35: residuos y dependiente para el correlograma (econometria_flujo.js)
      window.APP.tsUltimo = { lab: r.lab.slice(), step: r.step, y: r.yv.slice(), res: r.yv.map((v, i) => v - r.X[i].reduce((s, x, j) => s + x * r.b[j], 0)) }; document.dispatchEvent(new Event("eco:ts"));
      const diag = { vif: E.vif(r.X, r.names, { w: r.w }) };
      if (!ponderado) {
        const maxOrder = E.bgMaxOrder(r.lab, r.step, r.k);
        orden.disabled = !maxOrder;
        if (maxOrder) {
          orden.max = maxOrder;
          $("tsBgSuggested").replaceChildren(...[1, 4, 12].filter(p => p <= maxOrder).map(p => new Option(p, p)));
          $("tsBgRange").textContent = "Orden disponible: 1 a " + maxOrder + " " + (r.step === 3 ? "trimestres." : "meses.");
        }
        diag.bg = E.bgTest(r, r.X, r.lab, r.step, orden.valueAsNumber);
        diag.influence = E.influence(r, r.yv, ids);
      }
      E.mostrarDiagnosticosLineales("tsLineal", diag);
      const frecuencia = r.step === 3 ? "T" : "M", regresores = x.map(k => ({ id: k, tr: trOf(k), L: LOf(k) }));
      const avisos = ["Asociación estadística. La estimación no identifica causalidad.", E.avisosLineales.inferencia, E.avisosLineales.vif,
        ...(!ponderado ? [E.avisosLineales.bg, E.avisosLineales.influencia] : [])];
      const identidad = E.identidadLineal();
      const especificacion = { y: yk, x: regresores, transformacion: yt, frecuencia, rezago_y: $("tsYlag").checked,
        errores: r.tipo, covarianza: ponderado ? "hc1" : se, unidad: S2.Y.u, orden_bg: diag.bg?.order ?? null, ...identidad };
      const muestra = { n: r.n, desde: E.mesComun(r.lab[0]), hasta: E.mesComun(r.lab.at(-1)), frecuencia };
      const diagnosticos = privado && diag.influence ? { ...diag, influence: { err: diag.influence.err, limits: diag.influence.limits } } : diag;
      E.capturarComun?.("ecoTs", { metodo: "MCO/MCP series", nombre: S2.Y.n, especificacion, muestra,
        bloques: [E.bloqueComun("Regresión", r, r.names)], insumos: [r.lab, r.yv, r.X, r.w || null],
        privado, avisos, diagnosticos: { ...diagnosticos, covarianza: r.V, gl: r.df, periodos: r.lab } });
      $("tsTab").tBodies[0].innerHTML = r.names.map((n, i) => `<tr><td>${esc(n)}</td><td>${nf(r.b[i], 3)}${stars(r.p[i])}</td><td>${nf(r.se[i], 3)}</td><td>${nf(r.t[i], 2)}</td><td>${nf(r.p[i], 3)}</td></tr>`).join("");
      const T = [tile("Observaciones", nf(r.n, 0), (r.step===3?E.labQ:E.lab)(r.lab[0]) + " a " + (r.step===3?E.labQ:E.lab)(r.lab[r.lab.length - 1])), tile("R²", nf(r.r2, 3), "Errores " + esc(r.tipo))];
      const r0 = E.ols(r.yv, r.X, { se: "clasico" }), bp = r0 && E.bpTest ? E.bpTest(r0, r.X) : null, wh = r0 && E.whiteTest ? E.whiteTest(r0, r.X) : null;
      if (bp && wh) T.push(tile("Heterocedasticidad", "p = " + nf(bp.p, 3) + " / " + nf(wh.p, 3), "Breusch-Pagan / White" + (wh.cross ? " con productos cruzados" : " sin productos cruzados") + (Math.min(bp.p, wh.p) < 0.05 ? ": hay heterocedasticidad, usá errores robustos" : "")));
      // Raíz unitaria de cada variable del modelo (ADF con constante y KPSS) sobre el mismo período, sin comprimir huecos
      const inP = v => v.map((z, k) => SR.idx[k] >= +$("tsFrom").value && SR.idx[k] <= +$("tsTo").value ? z : null).filter((z,k)=>r.step!==3 || SR.idx[k]%3===2);
      const vars = [["Y", S2.Y]].concat(x.map(k => ["X:" + k, S2["X:" + k]])), ur = vars.map(([kk, o]) => ({ n: o.n, a: E.adf(inP(o.v), 2), k: E.kpss(inP(o.v)) }));
      const nonSt = ur.filter(u => u.a && !u.a.rej5), yNon = ur[0].a && !ur[0].a.rej5;
      if (ur[0].a) T.push(tile("Raíz unitaria de la dependiente", "ADF t = " + nf(ur[0].a.t, 2) + (ur[0].k ? " · KPSS " + nf(ur[0].k.stat, 2) : ""), ur[0].a.rej5 ? "ADF rechaza la raíz unitaria al 5%" + (ur[0].k && ur[0].k.rej5 ? ", pero KPSS rechaza estacionariedad: resultado ambiguo" : "") : "ADF no rechaza: posible raíz unitaria"));
      let urTxt = "";
      if (nonSt.length) {
        const eg = yNon && nonSt.length > 1 ? E.engleGranger(inP(S2.Y.v), x.filter(k => { const u = ur[1 + x.indexOf(k)]; return u.a && !u.a.rej5; }).map(k => inP(S2["X:" + k].v))) : null;
        urTxt = ` Posible raíz unitaria (ADF no rechaza al 5%) en: ${esc(nonSt.map(u => u.n).join(", "))}. ${eg ? (eg.rej5 ? `La prueba de Engle y Granger rechaza la ausencia de cointegración (t = ${nf(eg.t, 2)}, crítico al 5% ${nf(eg.cv5, 2)}, p = ${nf(eg.p, 3)}, ${eg.n} observaciones): la relación en niveles puede no ser espuria.` : `La prueba de Engle y Granger no rechaza la ausencia de cointegración (t = ${nf(eg.t, 2)}, crítico al 5% ${nf(eg.cv5, 2)}, p = ${nf(eg.p, 3)}, ${eg.n} observaciones): con variables integradas no cointegradas la regresión puede ser espuria; conviene usar diferencias o variaciones.`) : yNon ? "Con la dependiente integrada y regresores estacionarios, la inferencia habitual no es válida." : "Mezclar variables integradas y estacionarias complica la inferencia; conviene transformarlas."}`;
      }
      if (r.warn && r.warn.length) urTxt += " " + r.warn.map(esc).join(" ");
      let txt = "";
      const isPT = r.step !== 3 && yk === "infm" && yt === "niv" && xt === "niv" && x.length === 1 && x[0] === "dep" && $("tsYlag").checked && LOf("dep") >= 2;
      if (isPT) {
        const L = LOf("dep"), P = E.ptDyn(r.b.slice(1, L + 2), r.b[L + 2]);
        T.unshift(tile("Traspaso acumulado a 3 meses", nf(P.c3 * 100, 0) + "%", "Incluye la inflación que se arrastra mes a mes", true), tile("A 6 y 12 meses", nf(P.c6 * 100, 0) + "% / " + nf(P.c12 * 100, 0) + "%", "Respuesta acumulada"), tile("Largo plazo", P.lr != null ? nf(P.lr * 100, 0) + "%" : "no definido", P.stable ? "Solo existe porque |ρ| < 1" : "La inercia estimada no es menor que 1"));
        txt = `<div class="msg ok">La respuesta se calcula mes a mes: ψ<sub>0</sub> = β<sub>0</sub> y ψ<sub>h</sub> = β<sub>h</sub> + ρ·ψ<sub>h−1</sub>, con inercia ρ = ${nf(P.rho, 2)}. Con esta muestra, una depreciación de 10% sube los precios ${nf(P.c1 * 10)}% en el mes, ${nf(P.c3 * 10)}% acumulado a 3 meses y ${nf(P.c12 * 10)}% a 12 meses. La suma de los coeficientes de la depreciación sin la inercia da ${nf(P.sumB3 * 10)}%: omitir la inflación rezagada subestima el traspaso. Es una respuesta condicional a esta especificación, no un efecto causal: la depreciación también responde a los mismos shocks que la inflación.${urTxt} <button class="btn" id="tsUse" style="margin-top:10px;display:block">Usar este traspaso en el simulador (θ trimestral = ${nf(P.thetaQ, 3)})</button></div>`;
        state.cand = { v: P.thetaQ, txt: "traspaso trimestral de una depreciación repartida en el trimestre, estimado con inflación mensual y depreciación, " + E.lab(r.lab[0]) + " a " + E.lab(r.lab[r.lab.length - 1]) + "; la persistencia posterior la genera la indexación del modelo" };
      } else {
        const sig = r.names.map((n, i) => ({ n, p: r.p[i] })).filter((z, i) => i > 0 && z.p < 0.05).map(z => z.n);
        txt = `<p class="msg">${sig.length ? "Significativos al 5%: " + esc(sig.join(", ")) + "." : "Ningún regresor es significativo al 5%."} Una correlación entre series no identifica causalidad; para eso está el módulo de diseños causales.${urTxt}</p>`;
      }
      $("tsTiles").innerHTML = T.filter(t=>!$("tsDiag")||!/(Heterocedasticidad|Raíz unitaria de la dependiente)/.test(t)).join(""); if($("tsDiag"))$("tsDiag").innerHTML=T.filter(t=>/(Heterocedasticidad|Raíz unitaria de la dependiente)/.test(t)).join(""); msg.innerHTML = txt;
      if (!privado) window.APP.tsResultado = { tipo: "series-mco-v1", ...identidad, estimador: se, nombre: S2.Y.n, unidad: S2.Y.u,
        dependiente: yk, transformacion: yt, frecuencia, muestra: r.lab.slice(), n: r.n, r2: Number.isFinite(r.r2) ? r.r2 : null,
        errores: r.tipo, regresores, ylag: especificacion.rezago_y, gl: r.df, covarianza: r.V, diagnosticos, avisos: [...avisos, ...r.warn],
        coeficientes: r.names.map((nombre, i) => ({ nombre, b: r.b[i], ee: r.se[i], p: r.p[i] })) };
      if (A4().tsNota) msg.insertAdjacentHTML("afterbegin", A4().tsNota(r, yk, x));
      if (A4().reproBtn) A4().reproBtn("tsTab", "regresion_series.py", () => ({
        titulo: "Regresión de series de tiempo: " + S2.Y.n, y: r.yv, X: r.X, names: r.names, se: especificacion.covarianza, w: r.w,
        lags: +(r.tipo.match(/(\d+) rezagos/)?.[1] || 0), time: r.lab, timeStep: r.step, ids, diagnostics: diag,
        b: r.b, V: r.V, metodo: (ponderado ? "MCP factible con los pesos finales 1/ĥ · " : "MCO · ") + r.tipo,
        metadata: { ...especificacion, muestra, periodos: r.lab, avisos: [...avisos, ...r.warn] }
      }));
      if ($("tsUse")) $("tsUse").onclick = () => { state.theta = state.cand.v; state.thetaTxt = state.cand.txt; $("siTh").value = "est"; location.hash = "#simulador"; };
      chart("tsChart", { type: "line", data: { labels: r.lab.map(r.step===3?E.labQ:E.lab), datasets: [ds("Observado", r.yv, 0), ds("Ajustado", r.fit, 1, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: r.step === 3 ? "Trimestre" : "Mes" }, ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: S2.Y.n + " (" + S2.Y.u + ")" } } } } });
      const x0 = S2["X:" + x[0]], pts = [];
      SR.idx.forEach((t, k) => { if (t < +$("tsFrom").value || t > +$("tsTo").value) return; if (S2.Y.v[k] != null && x0.v[k] != null) pts.push({ x: x0.v[k], y: S2.Y.v[k] }); });
      const sr = pts.length > 5 ? E.ols(pts.map(p => p.y), pts.map(p => [1, p.x]), { se: "clasico" }) : null, xs = pts.map(p => p.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
      $("tsScT").textContent = "Dispersión con " + x0.n.toLowerCase() + (r.step === 3 ? " (mismo trimestre)" : " (mismo mes)");
      chart("tsSc", { type: "scatter", data: { datasets: [ds(r.step===3?"Trimestres":"Meses", pts, 0, { pointRadius: 3, backgroundColor: "rgba(45,121,192,.45)", borderWidth: 0 }), ...(sr ? [ds("Recta simple (pendiente " + nf(sr.b[1], 3) + ")", [{ x: xmin, y: sr.b[0] + sr.b[1] * xmin }, { x: xmax, y: sr.b[0] + sr.b[1] * xmax }], 1, { showLine: true, pointRadius: 0 })] : [])] }, options: { interaction: { mode: "nearest", intersect: true }, scales: { x: { title: { display: true, text: x0.n + " (" + x0.u + ")" } }, y: { title: { display: true, text: S2.Y.n + " (" + S2.Y.u + ")" } } } } });
    }
    $("tsPreset").addEventListener("change", () => { tsPreset(); tsRun(); });
    // v33: «Real» solo para una dependiente en pesos corrientes, con la misma regla que el resto de la plataforma
    const realY = () => { const k = $("tsY").value, apto = SR.S[k] ? E.deflactable(SR.S[k].u, SR.S[k].n) : { ok: false, motivo: "" }; for (const v of ["real", "realda"]) { const o = $("tsYt").querySelector(`[value="${v}"]`); if (!o) continue; o.disabled = !apto.ok; o.title = apto.ok ? "" : apto.motivo; o.textContent = E.TF[v] + (apto.ok ? "" : " · no aplica"); } if (!apto.ok && /^real/.test($("tsYt").value)) $("tsYt").value = "niv"; };
    $("tsY").addEventListener("change", realY); setTimeout(realY, 0);
    ["tsY", "tsL", "tsYlag", "tsSe", "tsBgOrder", "tsFrom", "tsTo", "tsYt", "tsXt", "tsFq"].forEach(id => $(id).addEventListener(id === "tsL" ? "input" : "change", () => { $("tsPreset").value = "custom"; tsRun(); }));
    $("tsX").addEventListener("change", () => { $("tsPreset").value = "custom"; tsRun(); });


    /* ============ 02 ECONOMETRÍA: VAR ============ */
    const vOpts = TSV.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join("");
    ["vV1", "vV2", "vV3", "vV4"].forEach((id, j) => ECO_LLENADO.seleccion($(id), (j >= 2 ? '<option value="">Ninguna</option>' : "") + vOpts, { inicial: j >= 2 ? '<option value="">Ninguna</option>' : opc1(TSV[0]), admite: enLista(TSV), texto: nombre }));
    $("vV1").value = "dep"; $("vV2").value = "infm"; $("vV3").value = "emaem"; $("vV4").value = "";
    $("vFrom").innerHTML = $("vTo").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join("");
    $("vFrom").value = E.mi("2017-02"); $("vTo").value = Math.max(E.mi("2026-08"), E.finDatos(SR, ["dep", "infm", "emaem"]));
    function varRun() {
      E.invalidarComun?.("ecoVar");
      $("vLo").textContent = $("vL").value;
      const ks = [...new Set(["vV1", "vV2", "vV3", "vV4"].map(id => $(id).value).filter(Boolean))];
      const prev = $("vImp").value;
      $("vImp").innerHTML = ks.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join(""); if (ks.includes(prev)) $("vImp").value = prev;
      if (ks.length < 2) { $("vTiles").innerHTML = '<p class="msg warn">Elegí al menos 2 variables distintas.</p>'; $("vCharts").innerHTML = ""; return; }
      // Frecuencia nativa y calendario: no se mezclan series mensuales y trimestrales, y no se comprimen los huecos
      const fq = ks.map(k => SR.S[k].f === "T" ? "T" : "M");
      if (new Set(fq).size > 1) { $("vTiles").innerHTML = '<p class="msg warn">Las variables tienen frecuencias distintas (' + esc(ks.filter((k, i) => fq[i] === "T").map(k => SR.S[k].n).join(", ")) + ' es trimestral). Un VAR necesita que todas tengan la misma frecuencia.</p>'; $("vCharts").innerHTML = ""; return; }
      const st = fq[0] === "T" ? 3 : 1, unitV = st === 3 ? "Trimestres" : "Meses";
      const f = +$("vFrom").value, t = +$("vTo").value, all = [], allT = [];
      SR.idx.forEach((x, k) => { if (x < f || x > t) return; const r = ks.map(v => SR.S[v].v[k]); if (r.every(v => E.isNum(v))) { all.push(r); allT.push(x); } });
      const run = E.longestRun(allT, st), rows = all.slice(run.from, run.to + 1), labs = allT.slice(run.from, run.to + 1), dropped = all.length - rows.length;
      const p = +$("vL").value;
      if (rows.length < 12 + p * ks.length) { $("vTiles").innerHTML = '<p class="msg warn">Muy pocas observaciones para ese VAR.</p>'; $("vCharts").innerHTML = ""; return; }
      const v = E.varRun(rows, p, 12, 300);
      if (!v) { $("vTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "variables colineales") + '</p>'; return; }
      const j = ks.indexOf($("vImp").value) < 0 ? 0 : ks.indexOf($("vImp").value);
      E.capturarComun?.('ecoVar',{metodo:'VAR',nombre:'VAR · '+ks.join(', '),especificacion:{series:ks,rezagos:p,impulso:ks[j],horizonte:12,replicas:300},muestra:{n:v.m.n,desde:E.mesComun(labs[p]),hasta:E.mesComun(labs.at(-1)),frecuencia:st===3?'T':'M'},bloques:ks.map((k,i)=>E.bloqueComun('Ecuación '+k,{b:v.m.B[i]},['Constante',...Array.from({length:p},(_,l)=>ks.map(k=>k+' L'+(l+1))).flat()],v.m.n)),insumos:[labs,rows],diagnosticos:{rho:v.rho,estable:v.stable,granger:v.gr},pronostico:null,privado:ks.some(k=>SR.S[k].propia||SR.S[k].csv||SR.S[k].virtual||SR.S[k].fx),avisos:['Orden de Cholesky; no acredita causalidad estructural.',...(!v.stable?['VAR no estable.']:[])]});
      $("vTiles").innerHTML = [tile("Observaciones", nf(v.m.n, 0), E.lab(labs[p]) + " a " + E.lab(labs[labs.length - 1])), tile("Variables y rezagos", ks.length + " × " + p + (st === 3 ? " trimestres" : " meses"), "Orden de Cholesky según la lista"), tile("Shock en", esc(SR.S[ks[j]].n), "Un desvío estándar = " + nf(v.irf[0][j][j], 2) + " " + esc(SR.S[ks[j]].u), true), tile("Estabilidad", "Radio espectral " + nf(v.rho, 3), v.stable ? "Estable: todas las raíces de la matriz compañera tienen módulo menor que 1" : (v.estado === "raíz unitaria" ? "Raíz unitaria: las respuestas no se disipan" : "Explosivo: las respuestas crecen sin límite") + ". Bandas con " + v.reps + " réplicas estables de 300" + (v.bad ? " (" + v.bad + " descartadas)" : ""))].join("") + (v.stable ? "" : '<p class="msg warn">El VAR estimado no es estable: las funciones de impulso-respuesta no se pueden interpretar como efectos que se disipan. Probá con variables estacionarias (variaciones en lugar de niveles).</p>');
      $("vCharts").innerHTML = ks.map((k, i) => `<div class="card"><h3>${esc(SR.S[k].n)}</h3><div class="cv sm"><canvas id="vC${i}"></canvas></div></div>`).join("");
      ks.forEach((k, i) => {
        const H = v.irf.map((_, h) => h), mid = H.map(h => v.irf[h][i][j]), lo = H.map(h => v.band(h, i, j, 0.05)), hi = H.map(h => v.band(h, i, j, 0.95));
        chart("vC" + i, { type: "line", data: { labels: H, datasets: [ds("Banda inferior", lo, 0, { borderWidth: 0 }), ds("Banda del 90%", hi, 0, { borderWidth: 0, fill: "-1", backgroundColor: "rgba(45,121,192,.18)" }), ds("Respuesta", mid, 0, { pointRadius: 2 }), ds("Cero", H.map(() => 0), 2, { borderWidth: 1, borderDash: [3, 3] })] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: unitV } }, y: {} } } });
      });
      if (dropped > 0) $("vTiles").insertAdjacentHTML("beforeend", `<p class="msg warn">Se usa el tramo continuo más largo con todas las variables (${E.lab(labs[0])} a ${E.lab(labs[labs.length - 1])}); se descartaron ${dropped} ${st === 3 ? "trimestres" : "meses"} fuera de ese tramo para no unir períodos separados por huecos.</p>`);
      const gr = [];
      ks.forEach((a, i) => ks.forEach((b, jj) => { const g = v.gr[i][jj]; if (g) gr.push(`<tr><td>${esc(SR.S[a].n)}</td><td>${esc(SR.S[b].n)}</td><td>${nf(g.W, 2)}</td><td>${nf(g.p, 3)}${stars(g.p)}</td></tr>`); }));
      $("vGr").tBodies[0].innerHTML = gr.join("");
    }
    ["vV1", "vV2", "vV3", "vV4", "vImp", "vFrom", "vTo"].forEach(id => $(id).addEventListener("change", varRun)); $("vL").addEventListener("change", varRun);
    $("vL").addEventListener("input", () => $("vLo").textContent = $("vL").value);

    /* ============ 02 ECONOMETRÍA: PRONÓSTICO ============ */
    ECO_LLENADO.seleccion($("fS"), TSV.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join(""), { inicial: opc1(TSV[0]), admite: enLista(TSV), texto: nombre }); $("fS").value = "infm";
    $("fFrom").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join(""); $("fFrom").value = E.mi("2024-07");
    function fcRun() {
      E.invalidarComun?.("ecoFc");
      $("fPo").textContent = $("fP").value; $("fHo").textContent = $("fH").value;
      const k = $("fS").value, f = +$("fFrom").value, p = +$("fP").value, h = +$("fH").value, S = SR.S[k];
      // Frecuencia nativa: una serie trimestral se pronostica en trimestres; se usa el último tramo sin huecos
      const st = S.f === "T" ? 3 : 1, onCal = i => st === 1 || SR.idx[i] % 3 === 2;
      const ix = SR.idx.map((t, i) => i).filter(i => SR.idx[i] >= f && onCal(i) && E.isNum(S.v[i]));
      let lastI = ix[ix.length - 1]; const y = []; const tt = [];
      for (let i = ix[0]; i <= lastI; i++) { if (!onCal(i)) continue; if (!E.isNum(S.v[i])) { y.length = 0; tt.length = 0; continue; } y.push(S.v[i]); tt.push(SR.idx[i]); }
      // v81 (auditoría técnica v80, N04): toda salida anticipada retira el gráfico, las bandas y la captura del pronóstico anterior
      const limpiarF = aviso => { const c = $("fChart"), g = c && window.Chart && Chart.getChart(c); if (g) g.destroy(); if (CH.fChart) delete CH.fChart; $("fTiles").innerHTML = aviso; E.invalidarComun?.("ecoFc"); };
      if (y.length < p + 12) { limpiarF('<p class="msg warn" role="alert">Muy pocas observaciones (' + y.length + " desde " + esc(E.lab(f)) + "; hacen falta al menos " + (p + 12) + " para un AR(" + p + ")). Corré el inicio de la muestra hacia atrás.</p>"); return; }
      const r = E.arForecast(y, p, h);
      if (r.error) { limpiarF('<p class="msg warn" role="alert">No se estima el AR(' + p + "): " + esc(r.error) + ".</p>"); return; }
      const lb = st === 3 ? E.labQ : E.lab, t0 = tt[tt.length - 1], futL = Array.from({ length: h }, (_, j) => lb(t0 + (j + 1) * st));
      E.capturarComun?.('ecoFc',{metodo:'AR',nombre:'AR('+p+') · '+S.n,especificacion:{serie:k,rezagos:p,horizonte:h,unidad:S.u,semilla:5},muestra:{n:r.r.n,desde:E.mesComun(tt[p]),hasta:E.mesComun(t0),frecuencia:st===3?'T':'M'},bloques:[E.bloqueComun('AR',r.r,['Constante',...Array.from({length:p},(_,i)=>'L'+(i+1))])],insumos:[tt,y],diagnosticos:{rho:r.rho,estable:r.stable},pronostico:r.pt.map((b,i)=>({periodo:E.mesComun(t0+(i+1)*st),b,inf80:r.lo80[i],sup80:r.hi80[i],inf95:r.lo95[i],sup95:r.hi95[i]})),privado:!!(S.propia||S.csv||S.virtual||S.fx),avisos:['Pronóstico estadístico; no es proyección causal.']});
      const histN = Math.min(36, y.length), hist = y.slice(-histN), histL = tt.slice(-histN).map(lb);
      const pad = a => Array(histN - 1).fill(null).concat([hist[histN - 1]], a);
      const T = [tile((st === 3 ? "Próximo trimestre (" : "Próximo mes (") + futL[0] + ")", nf(r.pt[0], 2) + " " + (S.u === "%" ? "%" : ""), "Intervalo 80%: " + nf(r.lo80[0], 2) + " a " + nf(r.hi80[0], 2), true),
        tile("Dentro de " + h + (st === 3 ? " trimestres" : " meses"), nf(r.pt[h - 1], 2), "Intervalo 95%: " + nf(r.lo95[h - 1], 2) + " a " + nf(r.hi95[h - 1], 2)),
        // v81 (N06): mismo criterio que ARDL; cerca de 1, más decimales y la aclaración de que no es un contraste de raíz unitaria
        tile("Estabilidad del AR(" + p + ")", "Radio espectral " + nf(r.rho, r.cerca ? 5 : 3), (r.stable ? "Estacionario en los coeficientes estimados" + (r.cerca ? "" : ". Media de largo plazo " + nf(r.mean, 2)) : r.estado === "raíz unitaria" ? "Raíz unitaria en los coeficientes estimados: el pronóstico no vuelve a una media" : r.estado === "indeterminado" ? "Sin decisión: el radio queda en la franja de incertidumbre del cálculo" : "Explosivo en los coeficientes estimados: el pronóstico diverge")
          + (r.cerca ? ". Muy próximo a la unidad: con la incertidumbre de la estimación no se distingue de una raíz unitaria (para eso, el contraste ADF o KPSS en Integración)." : ""))];
      if (k === "infm") { const acc = (r.pt.slice(0, Math.min(12, h)).reduce((a, v) => a * (1 + v / 100), 1) - 1) * 100; T.push(tile("Inflación acumulada próximos " + Math.min(12, h) + " meses", nf(acc) + "%", "Compuesta con el pronóstico central")); }
      $("fTiles").innerHTML = T.join("");
      chart("fChart", { type: "line", data: { labels: histL.concat(futL), datasets: [
        ds("Observado", hist.concat(Array(h).fill(null)), 0, { spanGaps: false }),
        ds("Banda 95% inf", pad(r.lo95), 1, { borderWidth: 0 }), ds("Banda 95%", pad(r.hi95), 1, { borderWidth: 0, fill: "-1", backgroundColor: "rgba(209,73,91,.12)" }),
        ds("Banda 80% inf", pad(r.lo80), 1, { borderWidth: 0 }), ds("Banda 80%", pad(r.hi80), 1, { borderWidth: 0, fill: "-1", backgroundColor: "rgba(209,73,91,.22)" }),
        ds("Pronóstico", pad(r.pt), 1, { borderDash: [5, 4] })
      ] }, options: { plugins: { legend: { labels: { filter: i => !i.text.includes("inf") } } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: S.u } } } } });
    }
    ["fS", "fFrom"].forEach(id => $(id).addEventListener("change", fcRun)); ["fP", "fH"].forEach(id => $(id).addEventListener("input", fcRun));


    /* ============ 02 ECONOMETRÍA: PROBIT Y LOGIT ============ */
    $("bQ").innerHTML = MQ.slice().reverse().map(k => `<option value="${k}">${qLab(k)}</option>`).join("");
    function binRun() { E.invalidarComun?.("ecoBin"); loadQ($("bQ").value, binCalc, "bLoad"); }
    function binCalc(Q) {
      const dv = $("bY").value, xs = [...$("bX").querySelectorAll("input:checked")].map(i => i.value), wm = $("bW").value;
      const names = ["Constante"]; if (xs.includes("edu")) names.push("Años de educación"); if (xs.includes("univ")) names.push("Universitario completo"); if (xs.includes("edad")) names.push("Edad", "Edad² / 100"); if (xs.includes("mujer")) names.push("Mujer");
      const RG = [43, 40, 41, 42, 44]; if (xs.includes("reg")) RG.forEach(r => names.push("Región " + RGN[r]));
      const row = i => { const r = [1]; if (xs.includes("edu")) r.push(AE[Q.ne[i]]); if (xs.includes("univ")) r.push(Q.ne[i] === 6 ? 1 : 0); if (xs.includes("edad")) r.push(Q.ed[i], Q.ed[i] * Q.ed[i] / 100); if (xs.includes("mujer")) r.push(Q.sx[i] === 2 ? 1 : 0); if (xs.includes("reg")) RG.forEach(g => r.push(Q.rg[i] === g ? 1 : 0)); return r; };
      const X = [], y = [], w = [];
      for (let i = 0; i < Q.ed.length; i++) {
        if ((xs.includes("edu") || xs.includes("univ")) && AE[Q.ne[i]] == null) continue;
        let yi = null, es = Q.es[i];
        if (dv === "inf") { if (es === 1 && Q.co[i] === 3 && (Q.fo[i] === 1 || Q.fo[i] === 2)) yi = Q.fo[i] === 2 ? 1 : 0; }
        else if (dv === "des") { if (es === 1 || es === 2) yi = es === 2 ? 1 : 0; }
        else if (dv === "act") { if (Q.ed[i] <= 65 && es >= 1 && es <= 3) yi = es <= 2 ? 1 : 0; }
        else if (dv === "cp") { if (es === 1 && Q.co[i] >= 1 && Q.co[i] <= 4) yi = Q.co[i] === 2 ? 1 : 0; }
        if (yi == null || Q.w[i] <= 0) continue;
        X.push(row(i)); y.push(yi); w.push(wm === "w" ? Q.w[i] : 1);
      }
      const L = E.binary(y, X, w, "logit"), P = E.binary(y, X, w, "probit"), M = E.ols(y, X, { se: "hc1", w });
      if (!L || !P || !M) { $("bTiles").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "revisá la combinación de variables") + '</p>'; return; }
      const bw = [...new Set(L.warn.concat(P.warn))];
      E.capturarComun?.('ecoBin',{metodo:'Respuesta binaria',nombre:'Logit, Probit y MPL · '+dv,especificacion:{trimestre:$("bQ").value,y:dv,x:xs,ponderador:wm},muestra:E.muestraTrimestreComun($("bQ").value,y.length),bloques:[E.bloqueComun('Logit',L,names,y.length),E.bloqueComun('Probit',P,names,y.length),E.bloqueComun('MPL',M,names,y.length)],insumos:[y,X,w],avisos:['EPH: inferencia exploratoria, no reconstruye el diseño muestral completo.']});
      const cell = (r, i) => `${nf(r.b[i], 3)}${stars(r.p[i])}<br><span class="mute small">(${nf(r.se[i], 3)})</span>`;
      $("bTab").tBodies[0].innerHTML = names.map((n, i) => `<tr><td>${esc(n)}</td><td>${cell(L, i)}</td><td>${cell(P, i)}</td><td>${i ? sg(L.ame[i] * 100, 2) + " pp" : ""}</td><td>${i ? sg(P.ame[i] * 100, 2) + " pp" : ""}</td><td>${i ? sg(M.b[i] * 100, 2) + " pp" : nf(M.b[0], 3)}${stars(M.p[i])}</td></tr>`).join("");
      $("bTiles").innerHTML = [tile("Observaciones", nf(y.length, 0), qLab($("bQ").value)), tile("Proporción con valor 1", nf(P.ybar * 100) + "%", wm === "w" ? "Ponderada con PONDERA" : "Sin ponderar", true), tile("Pseudo R² de McFadden", nf(L.r2, 3) + " / " + nf(P.r2, 3), "Logit / probit"), tile("Bien clasificados", nf(P.hit * 100) + "%", "Probit, umbral 0,5")].join("");
      if (bw.length) $("bTiles").insertAdjacentHTML("beforeend", '<p class="msg warn">' + bw.map(esc).join(" ") + '</p>');
      const mean = names.map((_, j) => X.reduce((s, r, i) => s + r[j] * w[i], 0) / w.reduce((s, v) => s + v, 0));
      const ie = names.indexOf("Edad"), im = names.indexOf("Mujer");
      if (ie > 0) {
        const ages = Array.from({ length: 48 }, (_, k) => 18 + k), pr = sx => ages.map(a => { const r = mean.slice(); r[ie] = a; r[ie + 1] = a * a / 100; if (im > 0) r[im] = sx; return P.F(r.reduce((s, v, j) => s + v * P.b[j], 0)) * 100; });
        chart("bChart", { type: "line", data: { labels: ages, datasets: im > 0 ? [ds("Mujeres", pr(1), 1), ds("Varones", pr(0), 0)] : [ds("Probabilidad predicha", pr(mean[im] || 0), 0)] }, options: { scales: { x: { title: { display: true, text: "Edad" }, ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "Probabilidad (%)" } } } } });
      } else if (CH.bChart) { CH.bChart.destroy(); delete CH.bChart; }
    }
    ["bQ", "bY", "bW"].forEach(id => $(id).addEventListener("change", binRun)); $("bX").addEventListener("change", binRun);

    /* ============ 02 ECONOMETRÍA: DiD ============ */
    const REG = ["GBA", "Pampeana", "Cuyo", "NOA", "NEA", "Patagonia"];
    $("didReg").innerHTML = REG.map(r => `<label><input type="checkbox" value="${r}" ${r === "NOA" || r === "NEA" ? "checked" : ""}>${r}</label>`).join("");
    const DOUT = { real: [["des", "Tasa de desocupación (%)"], ["inf", "Informalidad de asalariados (%)"], ["act", "Tasa de actividad (%)"], ["ly_f", "Ingreso real de asalariados formales (log × 100)"], ["ly_i", "Ingreso real de asalariados informales (log × 100)"], ["ly_cp", "Ingreso real de cuentapropistas (log × 100)"]], sim: [["formal", "Ingreso real, asalariados formales (índice)"], ["informal", "Ingreso real, asalariados informales (índice)"], ["cp", "Ingreso real, cuentapropistas (índice)"]] };
    function didSetup(keep) {
      const src = $("didSrc").value, prevO = $("didOut").value, prevT = $("didT0").value;
      $("didOut").innerHTML = DOUT[src].map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
      $("didT0").innerHTML = src === "sim" ? E.QS.map((q, k) => k >= 5 && k <= 14 ? `<option value="${k}">${E.labQ(q)}</option>` : "").join("") : EPQ.map((q, k) => k >= 5 && k <= EPQ.length - 3 ? `<option value="${q}">${qLab(q)}</option>` : "").join("");
      if (keep && [...$("didOut").options].some(o => o.value === prevO)) $("didOut").value = prevO;
      if (keep && [...$("didT0").options].some(o => o.value === prevT)) $("didT0").value = prevT; else $("didT0").value = src === "sim" ? "10" : "2020T2";
      $("didSimBox").hidden = src !== "sim"; $("didEx").hidden = src !== "real";
      // v84 (auditoría 09): la interpretación indispensable queda siempre a la vista; cómo se armó el panel, en un desplegable accesible
      $("didSrcNote").classList.add("nota-fija");
      $("didSrcNote").innerHTML = src === "sim" ? "Panel sintético para practicar el diseño: se conoce el efecto verdadero y se puede comparar con lo estimado."
        : "<b>Vos definís el tratamiento.</b> Si no corresponde a una política real, interpretá el ejercicio como una prueba placebo.<details class=\"did-panel\"><summary>Cómo se armó el panel</summary>Panel real de 32 códigos de aglomerado por trimestre, armado con las bases de la EPH: cada fila es un aglomerado en un trimestre, con la tasa calculada con los ponderadores de la encuesta.</details>";
    }
    didSetup(false);
    let didSeed = 7;
    function realRows(out, treat, t0) {
      const A = window.EPH_AGLO || [], ags = [...new Set(A.map(r => r.ag))].sort((x, y) => x - y);
      const val = r => { if (out.startsWith("ly_")) { const v = realQ(r["y_" + out.slice(3)], r.q); return v ? Math.log(v) * 100 : null; } return r[out] ?? null; };
      const ok = A.filter(r => val(r) != null), qs = EPQ.filter(q => ok.some(r => r.q === q));
      const s0 = qs.indexOf(t0);
      return { s0, qs, rows: ok.map(r => { const tr = treat.includes(RGN[r.rg]) ? 1 : 0, s = qs.indexOf(r.q); return { u: ags.indexOf(r.ag), s, tr, post: tr && s >= s0 ? 1 : 0, ev: tr ? s - s0 : null, y: val(r), rg: r.rg }; }) };
    }
    function didRun() {
      if ($("didSrc").value === "real" && !ECO_DIFERIDO.listo("eph_aglo")) { ECO_DIFERIDO.cargar("eph_aglo").then(didRun, e => { $("didMsg").innerHTML = '<p class="msg warn">' + esc(e.message) + '</p>'; }); return; }
      E.invalidarComun?.("ecoDid");
      ["E", "P", "S", "R"].forEach(k => $("did" + k + "o").textContent = nf(+$("did" + k).value, k === "R" ? 0 : 2));
      const src = $("didSrc").value, treat = [...$("didReg").querySelectorAll("input:checked")].map(i => i.value);
      if (!treat.length || treat.length === REG.length) { $("didMsg").innerHTML = '<p class="msg warn">Hace falta al menos una región tratada y una de control.</p>'; return; }
      let rows, o, nTr, qsReal=null;
      if (src === "sim") { o = { out: $("didOut").value, treat, t0: +$("didT0").value, eff: +$("didE").value, pre: +$("didP").value, sd: +$("didS").value, ramp: +$("didR").value, seed: didSeed }; rows = E.synthPanel(o); nTr = new Set(rows.filter(r => r.tr).map(r => r.u)).size; }
      else { const R = realRows($("didOut").value, treat, $("didT0").value); if (R.s0 < 4) { $("didMsg").innerHTML = '<p class="msg warn">Con este resultado no hay al menos 4 trimestres previos al tratamiento (los ingresos reales empiezan en el 1T2017).</p>'; return; } rows = R.rows; qsReal=R.qs; nTr = new Set(rows.filter(r => r.tr).map(r => r.u)).size; }
      const es = E.twfe(rows), dd = E.twfe(rows, -4, 6, false);
      if (!es || !dd) { $("didMsg").innerHTML = '<p class="msg warn">No se pudo estimar con esta configuración.</p>'; return; }
      const lo = dd.b[0] - 1.96 * dd.se[0], hi = dd.b[0] + 1.96 * dd.se[0], pt = es.pretest;
      E.capturarComun?.('ecoDid',{metodo:'DiD / TWFE',nombre:'Diferencias en diferencias',especificacion:{fuente:src,tratados:treat,y:$("didOut").value,t0:$("didT0").value,simulacion:o||null},muestra:{n:rows.length,desde:qsReal?E.muestraTrimestreComun(qsReal[0],1).desde:null,hasta:qsReal?E.qmesComun(qsReal.at(-1)):null,frecuencia:'T'},bloques:[E.bloqueComun('TWFE estático',dd,['Tratamiento']),E.bloqueComun('Estudio de eventos',es,es.evs.map(x=>'Evento '+x))],insumos:rows,diagnosticos:{pretest:pt,nTratados:nTr},naturaleza:src==='sim'?'simulado':'observado',avisos:['No se acredita tendencias paralelas ni identificación causal.']});
      const T = [tile("Efecto estimado (DiD)", sg(dd.b[0], 2), "E.E. " + nf(dd.se[0], 2) + " · IC 95% [" + nf(lo, 2) + "; " + nf(hi, 2) + "]", true)];
      let truth = null;
      if (src === "sim") { const post = rows.filter(r => r.tr && r.post); truth = post.reduce((a, r) => a + r.truth, 0) / post.length; T.push(tile("Efecto verdadero promedio", sg(truth, 2), "Promedio de los trimestres posteriores")); }
      T.push(tile("Prueba de tendencias previas", "p = " + nf(pt.p, 3), "Wald conjunta, " + pt.df + " adelantos"), tile("Aglomerados tratados", nTr + " de " + new Set(rows.map(r => r.u)).size, nf(rows.length, 0) + " observaciones"));
      $("didTiles").innerHTML = T.join("");
      const labs = es.evs.slice(); labs.splice(labs.indexOf(0), 0, -1);
      const pos = e => es.evs.indexOf(e), co = labs.map(e => e === -1 ? 0 : es.b[pos(e)]), se = labs.map(e => e === -1 ? 0 : es.se[pos(e)]);
      const lab = labs.map(e => e === -4 ? "≤−4" : e === 6 ? "≥6" : (e > 0 ? "+" : "") + e);
      const sets = [ds("Límite inferior", co.map((v, i) => v - 1.96 * se[i]), 0, { borderWidth: 0, pointRadius: 0 }), ds("IC 95%", co.map((v, i) => v + 1.96 * se[i]), 0, { borderWidth: 0, pointRadius: 0, fill: "-1", backgroundColor: "rgba(45,121,192,.18)" }), ds("Estimado", co, 0, { pointRadius: 4, tension: 0 })];
      if (src === "sim") sets.push(ds("Efecto verdadero", labs.map(e => e < 0 ? 0 : o.eff * Math.min(1, (e + 1) / (o.ramp + 1))), 3, { borderDash: [6, 4], tension: 0 }));
      else sets.push(ds("Cero", labs.map(() => 0), 2, { borderWidth: 1, borderDash: [3, 3] }));
      chart("didChart", { type: "line", data: { labels: lab, datasets: sets }, options: { plugins: { legend: { labels: { filter: i => i.text !== "Límite inferior" && i.text !== "IC 95%" && i.text !== "Cero" } } }, scales: { x: { title: { display: true, text: "Trimestres desde la política" } }, y: {} } } });
      const msgs = [];
      if (pt.p < 0.1) msgs.push(`<p class="msg warn">Los adelantos son conjuntamente distintos de cero (p = ${nf(pt.p, 3)}). El grupo tratado ya venía con otra tendencia, así que el supuesto de tendencias paralelas no se sostiene y el coeficiente DiD no debería leerse como efecto causal.${truth != null ? " El desvío respecto del efecto verdadero es " + sg(dd.b[0] - truth, 2) + "." : ""}</p>`);
      else msgs.push(`<p class="msg ok">No se rechazan tendencias paralelas (p = ${nf(pt.p, 3)}).${src === "sim" && Math.abs(o.pre) > 0.001 ? " Aun así hay una tendencia previa simulada y el estimador se desvía " + sg(dd.b[0] - truth, 2) + " del efecto verdadero, lo que muestra la poca potencia de esta prueba." : src === "sim" ? " El estimador recupera el efecto verdadero dentro del margen de error esperable." : " Que no se rechace no prueba que las tendencias sean paralelas; la prueba tiene poca potencia."}</p>`);
      if (nTr < 6) msgs.push(`<p class="msg warn">Hay solo ${nTr} aglomerado${nTr > 1 ? "s" : ""} tratado${nTr > 1 ? "s" : ""}. Con tan pocos clusters tratados los errores clusterizados subestiman la incertidumbre: conviene mirar la inferencia por permutación y el control sintético de abajo.</p>`);
      $("didMsg").innerHTML = msgs.join("");
      $("didExtra").hidden = src !== "real";
      if (src === "real") {
        const R = realRows($("didOut").value, treat, $("didT0").value), pm = E.permTest(R.rows, nTr, 300);
        const lo = Math.min(...pm.draws, pm.obs), hi = Math.max(...pm.draws, pm.obs), nb = 24, w = (hi - lo) / nb || 1, bins = Array(nb).fill(0);
        pm.draws.forEach(v => bins[Math.min(nb - 1, Math.floor((v - lo) / w))]++); const ob = Math.min(nb - 1, Math.floor((pm.obs - lo) / w));
        $("didPermN").textContent = `Efecto de reasignar el tratamiento al azar entre ${nTr} de ${new Set(R.rows.map(r => r.u)).size} aglomerados, 300 veces. Valor p de permutación: ${nf(pm.p, 3)}.`;
        chart("didPerm", { type: "bar", data: { labels: bins.map((_, i) => nf(lo + (i + 0.5) * w, 1)), datasets: [{ label: "Placebos", data: bins, backgroundColor: bins.map((_, i) => i === ob ? PAL[1] : "rgba(45,121,192,.55)") }] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "Efecto estimado (rojo: el observado)" }, ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "Frecuencia" } } } } });
        const sy = E.synth(R.rows, R.s0);
        if (sy && sy.donors.length > 2) {
          const top = sy.w.map((v, i) => ({ v, n: E.AGLO ? sy.donors[i] : i })).sort((a, b) => b.v - a.v).slice(0, 3).filter(z => z.v > 0.01);
          const agName = u => { const A = window.EPH_AGLO || [], ags = [...new Set(A.map(r => r.ag))].sort((x, y) => x - y); return AGN[ags[u]] || ("aglomerado " + ags[u]); };
          // v41 (auditoría H03): óptimo verificado, ajuste previo y límites de la inferencia
          const avisoS = !sy.conv ? " No se pudo verificar que las ponderaciones sean las óptimas (condiciones de optimalidad no cumplidas): la brecha no es una estimación final."
            : sy.ajusteDeficiente ? ` El ajuste previo es deficiente: el error previo (${nf(sy.preR, 2)}) supera la mitad del desvío de la serie tratada antes del tratamiento (${nf(sy.sdPre, 2)}), así que el sintético no reproduce bien la trayectoria previa y la brecha no puede leerse como efecto.` : "";
          $("didSynN").textContent = `Promedio de los tratados contra una combinación de ${sy.donors.length} aglomerados de control, con ponderaciones no negativas que suman 1 y óptimo verificado${sy.conv ? "" : " sin éxito"}. Error previo ${nf(sy.preR, 2)} en ${sy.nPre} trimestres; brecha promedio posterior ${sg(sy.postGap, 2)}. Pesos principales: ${top.map(z => agName(z.n) + " " + nf(z.v * 100, 1) + "%").join(", ")}.${avisoS} El valor p de permutación de arriba corresponde a diferencias en diferencias; la inferencia del control sintético requiere placebos propios y pruebas de sensibilidad a donantes y períodos.`;
          $("didSynN").classList.toggle("warn", !sy.conv || sy.ajusteDeficiente);
          chart("didSyn", { type: "line", data: { labels: sy.qs.map(i => qLab(R.qs[i])), datasets: [ds("Tratados", sy.Y1, 1), ds("Control sintético", sy.syn, 0, { borderDash: [5, 4] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: DOUT.real.find(d => d[0] === $("didOut").value)[1] } } } } });
        } else $("didSynN").textContent = "No hay suficientes aglomerados de control con datos completos.";
      }
    }
    const AGN = { 2: "Gran La Plata", 3: "Bahía Blanca", 4: "Gran Rosario", 5: "Gran Santa Fe", 6: "Gran Paraná", 7: "Posadas", 8: "Gran Resistencia", 9: "Comodoro Rivadavia", 10: "Gran Mendoza", 12: "Corrientes", 13: "Gran Córdoba", 14: "Concordia", 15: "Formosa", 17: "Neuquén-Plottier", 18: "Santiago del Estero", 19: "Jujuy-Palpalá", 20: "Río Gallegos", 22: "Gran Catamarca", 23: "Gran Salta", 25: "La Rioja", 26: "Gran San Luis", 27: "Gran San Juan", 29: "Gran Tucumán", 30: "Santa Rosa-Toay", 31: "Ushuaia-Río Grande", 32: "CABA", 33: "Partidos del GBA", 34: "Mar del Plata", 36: "Río Cuarto", 38: "San Nicolás-Villa Constitución", 91: "Rawson-Trelew", 93: "Viedma-Carmen de Patagones" };
    $("didSrc").addEventListener("change", () => { didSetup(true); didRun(); });
    $("didEx").addEventListener("click", () => { $("didSrc").value = "real"; didSetup(false); $("didOut").value = "des"; $("didReg").querySelectorAll("input").forEach(i => i.checked = i.value === "GBA"); $("didT0").value = "2020T2"; didRun(); });
    ["didOut", "didT0"].forEach(id => $(id).addEventListener("change", didRun));
    ["didE", "didP", "didS", "didR"].forEach(id => $(id).addEventListener("input", didRun));
    $("didReg").addEventListener("change", didRun);
    $("didNew").addEventListener("click", () => { didSeed = Math.floor(Math.random() * 1e6); didRun(); });
    const ECOR = { mod: () => {}, ts: () => tsRun(), var: () => varRun(), fc: () => fcRun(), did: () => didRun(), bin: () => binRun() }, ECOB = { mod: "ecoMod", ts: "ecoTs", var: "ecoVar", fc: "ecoFc", did: "ecoDid", bin: "ecoBin" };
    let ecoCur = "mod";  // v35: el constructor de modelos es la vista inicial (constructor.js define ECOR.mod)
    $("ecoSub").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; ecoCur = b.dataset.v; $("ecoSub").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); for (const k in ECOB) $(ECOB[k]).hidden = k !== ecoCur; ECOR[ecoCur](); });

    return { TSV, TSL, TSALL, MON, AGN, DOUT, realRows, ECOR, ECOB, tsPreset, getEco: () => ecoCur, setEco: v => { ecoCur = v; } };
  };

  /* ======================================================================================================================
     metodos · Monte Carlo, panel, DiD escalonado, regresión discontinua, experimentos, variables instrumentales, CSV propio y ejemplos · antes app2.js (ECONOMETRÍA)
     ====================================================================================================================== */
  ETAPAS.metodos = function (c) {
    const { $, A, AE, E, EPQ, MON, PAL, SR, cell, chart, ds, esc, hist, loadQ, nf, outs, realQ, sg, stars, tile, val } = c;
    // --- Monte Carlo de inflación
    $("mcFrom").innerHTML = $("mcTo").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join("");
    $("mcFrom").value = E.mi("2017-02"); $("mcTo").value = Math.max(E.mi("2026-09"), E.finDatos(SR, ["infm", "dep"]));
    let mcInit = false;
    const lastOf = k => SR.S[k].v.map((v, i) => v != null ? i : -1).filter(i => i >= 0).pop();
    function mcReg(ex) {
      const f = +$("mcFrom").value, t = +$("mcTo").value, S = SR.S, y = [], X = [], lab = [];
      SR.idx.forEach((m, k) => { if (m < f || m > t || k < 1) return; const row = [1, S.dep.v[k], S.dep.v[k - 1], S.infm.v[k - 1]].concat(ex ? [S.reme.v[k]] : []); if (S.infm.v[k] == null || row.some(v => v == null)) return; y.push(S.infm.v[k]); X.push(row); lab.push(m); });
      if (y.length < X[0]?.length + 8) return { err: "Pocos meses con datos en ese período." };
      const o = E.ols(y, X, { se: "clasico" }); if (!o) return { err: "No se pudo estimar (regresores colineales)." };
      return Object.assign(o, { lab });
    }
    function mcRun() {
      const ex = $("mcEx").checked; $("mcE12L").hidden = !ex;
      $("mcEq").innerHTML = "Se estima π<sub>t</sub> = α + β dev<sub>t</sub> + γ dev<sub>t−1</sub> + δ π<sub>t−1</sub>" + (ex ? " + θ π<sup>e</sup><sub>t</sub>, donde π<sup>e</sup><sub>t</sub> es la inflación que el REM del mes anterior esperaba para ese mes," : "") + " con datos oficiales y se simulan 10.000 trayectorias de 12 meses.";
      const r = mcReg(ex);
      if (r.err) { $("mcTiles").innerHTML = `<p class="msg warn">${esc(r.err)}</p>`; return; }
      if (!mcInit) { const d = SR.S.dep.v.filter(v => v != null).slice(-12), m = d.reduce((a, b) => a + b, 0) / d.length, s = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / (d.length - 1)); $("mcDm").value = m.toFixed(1); $("mcDs").value = s.toFixed(1); $("mcE12").value = SR.S.rem12.v[lastOf("rem12")]; mcInit = true; }
      outs([["mcDm", 1], ["mcDs", 1], ["mcTh", 0], ["mcE12", 1]]);
      const lastI = lastOf("infm"), lastD = lastOf("dep"), kR = lastOf("remm1"), rem12 = SR.S.rem12.v[lastOf("rem12")], remLab = E.lab(SR.idx[lastOf("rem12")]);
      const pm = (Math.pow(1 + val("mcE12") / 100, 1 / 12) - 1) * 100, pe = Array.from({ length: 12 }, (_, m) => m === 0 ? SR.S.remm1.v[kR] : pm);
      const base = { b: r.b, V: r.V, resid: r.e, pi0: SR.S.infm.v[lastI], dep0: SR.S.dep.v[lastD], depMean: val("mcDm"), depSd: val("mcDs"), reps: 10000, pe };
      const m1 = E.mcInflation({ ...base, paramUnc: $("mcPu").checked }), m0 = E.mcInflation({ ...base, paramUnc: false, depSd: 0, resid: [0] }), th = val("mcTh");
      $("mcTiles").innerHTML = [tile("Inflación esperada a 12 meses", nf(m1.mean, 1) + "%", "Mediana " + nf(m1.med, 1) + "%", true), tile("80% de los escenarios", nf(m1.p10, 1) + "% a " + nf(m1.p90, 1) + "%", "Percentiles 10 y 90"), tile("Probabilidad de superar " + nf(th, 0) + "%", nf(m1.prob(th) * 100, 0) + "%", "10.000 simulaciones"), tile("REM de " + remLab, nf(rem12, 1) + "%", "Mediana del mercado a 12 meses")].join("");
      const lo = Math.max(0, m1.p05 - 10), hi = m1.p95 + 10, h = hist(m1.sims, lo, hi, 40);
      chart("mcC", { type: "bar", data: { labels: h.labs, datasets: [{ label: "Simulaciones", data: h.b, backgroundColor: h.labs.map(l => parseFloat(l.replace(".", "").replace(",", ".")) > th ? PAL[1] : "rgba(45,121,192,.6)") }] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "Inflación de los próximos 12 meses (%)" }, ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "Frecuencia" } } } } });
      const m2 = E.mcInflation({ ...base, paramUnc: !$("mcPu").checked }), wA = m1.p90 - m1.p10, wB = m2.p90 - m2.p10, pv = i => " (p = " + nf(r.p[i], 3) + ")";
      const coef = `depreciación del mes ${nf(r.b[1], 3)}${pv(1)}, del mes anterior ${nf(r.b[2], 3)}${pv(2)}, inercia ${nf(r.b[3], 2)}${pv(3)}` + (ex ? ` y expectativas ${nf(r.b[4], 2)}${pv(4)}` : "");
      const sum = ex ? r.b[3] + r.b[4] : r.b[3];
      $("mcMsg").innerHTML = `<p class="msg">Coeficientes estimados (${E.lab(r.lab[0])} a ${E.lab(r.lab[r.lab.length - 1])}): ${coef}. ` +
        (ex ? `La inercia más las expectativas suman ${nf(sum, 2)}: cuanto más cerca de 1, más se parece a una curva de Phillips con verticalidad de largo plazo. Para el primer mes se usa lo que el último REM espera (${nf(pe[0], 1)}%) y para los siguientes, el equivalente mensual de la inflación a 12 meses que elijas (${nf(pm, 2)}% por mes). ` : `Sin expectativas, todo el peso cae en la inercia. `) +
        `El escenario central sin shocks da ${nf(m0.mean, 1)}%. El rango entre los percentiles 10 y 90 mide ${nf(wA, 1)} puntos ${$("mcPu").checked ? "con" : "sin"} incertidumbre de parámetros y ${nf(wB, 1)} ${$("mcPu").checked ? "sin" : "con"} ella. Es un intervalo de predicción, que suma la incertidumbre sobre los shocks futuros a la de los parámetros.</p>`;
    }
    ["mcFrom", "mcTo", "mcPu", "mcEx"].forEach(id => $(id).addEventListener("change", mcRun)); ["mcDm", "mcDs", "mcTh", "mcE12"].forEach(id => $(id).addEventListener("input", mcRun));

    // --- Datos de panel por aglomerado
    const PV = [["des", "Tasa de desocupación"], ["inf", "Informalidad de asalariados"], ["act", "Tasa de actividad"], ["ly_f", "Log ingreso real formales × 100"], ["ly_i", "Log ingreso real informales × 100"], ["ly_cp", "Log ingreso real cuentapropistas × 100"]];
    $("paY").innerHTML = PV.map(([k, n]) => `<option value="${k}">${n}</option>`).join(""); $("paY").value = "ly_i";
    $("paX").innerHTML = PV.map(([k, n]) => `<label><input type="checkbox" value="${k}" ${k === "des" || k === "inf" ? "checked" : ""}>${n}</label>`).join("");
    const aglVal = (r, k) => { if (k.startsWith("ly_")) { const v = realQ(r["y_" + k.slice(3)], r.q); return v ? Math.log(v) * 100 : null; } return r[k] ?? null; };
    function panRun() { if (!window.EPH_AGLO) { ECO_DIFERIDO.cargar("eph_aglo").then(panRun, e => { $("paTiles").innerHTML = '<p class="msg warn">' + esc(e.message) + '</p>'; }); return; }
      E.invalidarComun?.("ecoPan");
      const yk = $("paY").value, xs = [...$("paX").querySelectorAll("input:checked")].map(i => i.value).filter(k => k !== yk);
      if (!xs.length) { $("paTiles").innerHTML = '<p class="msg warn">Elegí al menos un regresor distinto de la dependiente.</p>'; return; }
      const AG = window.EPH_AGLO, ags = [...new Set(AG.map(r => r.ag))].sort((a, b) => a - b);
      const rows = AG.map(r => ({ u: ags.indexOf(r.ag), s: EPQ.indexOf(r.q), y: aglVal(r, yk), x: xs.map(k => aglVal(r, k)) })).filter(r => r.y != null && r.x.every(v => v != null));
      const P = E.panel(rows, xs, { time: $("paT").checked });
      if (!P.fe) { $("paTiles").innerHTML = '<p class="msg warn">No se pudo estimar.</p>'; return; }
      const nm = k => PV.find(p => p[0] === k)[1];
      $("paTab").tBodies[0].innerHTML = xs.map((k, j) => `<tr><td>${esc(nm(k))}</td><td>${cell(P.pooled.b[j + 1], P.pooled.se[j + 1], P.pooled.p[j + 1])}</td><td>${cell(P.fe.b[j], P.fe.se[j], P.fe.p[j])}</td><td>${P.re ? cell(P.re.b[j + 1], P.re.se[j + 1], P.re.p[j + 1]) : "–"}</td></tr>`).join("");
      const H = P.haus, Mu = P.mundlak;
      E.capturarComun?.('ecoPan',{metodo:'Panel',nombre:'Panel por aglomerado',especificacion:{y:yk,x:xs,efectos_tiempo:$("paT").checked},muestra:{n:rows.length,desde:E.qmesComun(EPQ[Math.min(...rows.map(r=>r.s))]),hasta:E.qmesComun(EPQ[Math.max(...rows.map(r=>r.s))]),frecuencia:'T'},bloques:[E.bloqueComun('MCO agrupado',P.pooled,['Constante',...xs],rows.length),E.bloqueComun('Efectos fijos',P.fe,xs,rows.length),...(P.re?[E.bloqueComun('Efectos aleatorios',P.re,['Constante',...xs],rows.length)]:[])],insumos:rows,diagnosticos:{hausman:H,mundlak:Mu,aglomerados:P.nU},avisos:['Asociaciones; errores clusterizados por aglomerado. Se registran regresores principales, no dummies temporales.']});
      $("paTiles").innerHTML = [tile("Observaciones", nf(rows.length, 0), P.nU + " aglomerados" + ($("paT").checked ? ", " + P.nT + " trimestres" : ""), true),
        tile("Hausman clásico", H && H.valid ? "p = " + nf(H.p, 3) : "no válido", H && H.valid ? "Efectos fijos contra aleatorios, varianzas clásicas" : "La diferencia de varianzas no es definida positiva"),
        tile("Versión robusta (Mundlak)", Mu ? "p = " + nf(Mu.p, 3) : "–", "Promedios por aglomerado conjuntamente cero, errores clusterizados"), tile("Peso del componente individual", nf(P.theta, 2), "θ de efectos aleatorios")].join("");
      const dec = Mu ? (Mu.p < 0.05 ? "La prueba de Mundlak rechaza: los efectos de cada aglomerado están correlacionados con los regresores y conviene efectos fijos." : "La prueba de Mundlak no rechaza: efectos aleatorios es consistente.") : "";
      $("paMsg").innerHTML = `<p class="msg">${dec} ${H && H.valid ? "El Hausman clásico supone que efectos aleatorios es eficiente (errores homocedásticos y sin correlación serial); con datos de aglomerados eso rara vez se cumple, por eso conviene mirar la versión de Mundlak, que es robusta." : "El Hausman clásico no se informa porque la diferencia de varianzas no es definida positiva."} Los tres estimadores usan la misma muestra${$("paT").checked ? " y los mismos efectos de tiempo" : ""}, con errores clusterizados por aglomerado (${P.nU} grupos). Cada aglomerado se identifica con su variación en el tiempo, así que los efectos fijos eliminan las diferencias permanentes entre ciudades.</p>`;
    }
    ["paY", "paT"].forEach(id => $(id).addEventListener("change", panRun)); $("paX").addEventListener("change", panRun);

    // --- DiD escalonado
    let sgSeed = 3;
    function stgRun() { E.invalidarComun?.("ecoStg");
      outs([["sgB", 1], ["sgH", 1], ["sgD", 0], ["sgS", 1]]);
      const rows = E.staggered({ U: 80, T: 16, cohorts: [4, 7, 10], base: val("sgB"), het: val("sgH"), dyn: val("sgD") / 100, sd: val("sgS"), seed: sgSeed });
      const tw = E.twfe(rows, -4, 6, true), tws = E.twfe(rows, -4, 6, false), cs = E.csATT(rows, 6, 4);
      const evs = []; for (let e = -4; e <= 6; e++) evs.push(e);
      const truth = evs.map(e => { const z = rows.filter(r => r.ev === e); return z.length ? z.reduce((a, r) => a + r.te, 0) / z.length : 0; });
      const twv = evs.map(e => e === -1 ? 0 : (tw.evs.indexOf(e) >= 0 ? tw.b[tw.evs.indexOf(e)] : null)), csv = evs.map(e => { const z = cs.find(c => c.e === e); return e === -1 ? 0 : z ? z.att : null; });
      const post = rows.filter(r => r.post), att = post.reduce((a, r) => a + r.te, 0) / post.length;
      const csPost = cs.filter(c => c.e >= 0), csAvg = csPost.reduce((a, c) => a + c.att, 0) / csPost.length, trPost = evs.filter(e => e >= 0).map(e => truth[evs.indexOf(e)]), trAvg = trPost.reduce((a, b) => a + b, 0) / trPost.length;
      E.capturarComun?.('ecoStg',{metodo:'DiD escalonado',nombre:'TWFE y Callaway-Sant’Anna (simulación)',especificacion:{semilla:sgSeed,base:val('sgB'),heterogeneidad:val('sgH'),dinamica:val('sgD'),sd:val('sgS')},muestra:{n:rows.length,desde:null,hasta:null,frecuencia:null},bloques:[E.bloqueComun('TWFE estático',tws,['Tratamiento']),E.bloqueComun('TWFE eventos',tw,tw.evs.map(e=>'Evento '+e)),E.bloqueComun('Callaway-Sant’Anna',{b:cs.map(c=>c.att)},cs.map(c=>'Evento '+c.e),rows.length)],insumos:rows,naturaleza:'simulado',avisos:['Simulación, no evidencia observada. No se calculan errores de Callaway-Sant’Anna en esta vista.']});
      $("sgTiles").innerHTML = [tile("TWFE estático", nf(tws.b[0], 2), "ATT verdadero promedio " + nf(att, 2), true), tile("Callaway-Sant'Anna, promedio de eventos", nf(csAvg, 2), "Verdadero " + nf(trAvg, 2)), tile("Sesgo del TWFE", sg(tws.b[0] - att, 2), "Respecto del ATT verdadero")].join("");
      chart("sgC", { type: "line", data: { labels: evs.map(e => (e > 0 ? "+" : "") + e), datasets: [ds("Efecto verdadero", truth, 3, { borderDash: [6, 4], tension: 0 }), ds("TWFE (estudio de eventos)", twv, 1, { pointRadius: 3, tension: 0 }), ds("Callaway-Sant'Anna", csv, 0, { pointRadius: 3, tension: 0 })] }, options: { scales: { x: { title: { display: true, text: "Períodos desde la adopción" } }, y: { title: { display: true, text: "Efecto" } } } } });
      $("sgMsg").innerHTML = `<p class="msg">Cuando el efecto crece con el tiempo o difiere entre cohortes, el TWFE usa a las cohortes ya tratadas como control de las que se tratan después ("comparaciones prohibidas") y el estimador queda sesgado, incluso con el signo cambiado en casos extremos. Callaway y Sant'Anna estima cada efecto por cohorte y período contra los que nunca se tratan y después los agrega. Con efectos homogéneos y constantes (diferencia y crecimiento en cero) los dos coinciden.</p>`;
    }
    ["sgB", "sgH", "sgD", "sgS"].forEach(id => $(id).addEventListener("input", stgRun)); $("sgNew").addEventListener("click", () => { sgSeed = Math.floor(Math.random() * 1e6); stgRun(); });

    // --- Regresión discontinua
    function rdRun() { E.invalidarComun?.("ecoRd"); loadQ($("rdQ").value, rdCalc, "rdLoad"); }
    function rdCalc(Q) {
      outs([["rdH", 0]]);
      const yk = $("rdY").value, sx = $("rdS").value ? +$("rdS").value : 0, h = val("rdH");
      const rv = [], y = [], d = [], w = [], ed = [], fem = [], gba = [];
      for (let i = 0; i < Q.ed.length; i++) { if (sx && Q.sx[i] !== sx) continue; const c = Q.sx[i] === 2 ? 60 : 65, r = Q.ed[i] - c; if (Math.abs(r) > 12) continue;
        rv.push(r); y.push(yk === "act" ? (Q.es[i] === 1 || Q.es[i] === 2 ? 1 : 0) : yk === "oc" ? (Q.es[i] === 1 ? 1 : 0) : (Q.es[i] === 1 ? Q.h[i] : 0)); d.push(Q.jb[i]); w.push(Q.w[i]); ed.push(AE[Q.ne[i]] ?? null); fem.push(Q.sx[i] === 2 ? 1 : 0); gba.push(Q.rg[i] === 1 ? 1 : 0); }
      const r = E.rdd(rv, y, d, h, w);
      if (!r) { $("rdTiles").innerHTML = '<p class="msg warn">Pocas observaciones con ese ancho de banda.</p>'; return; }
      const unit = yk === "h" ? " horas" : " pp", sc = yk === "h" ? 1 : 100;
      E.capturarComun?.('ecoRd',{metodo:'RDD',nombre:'Regresión discontinua',especificacion:{y:yk,sexo:sx,ancho:h,trimestre:$("rdQ").value,unidad:'escala original (no pp)'},muestra:E.muestraTrimestreComun($("rdQ").value,r.n),bloques:[E.bloqueComun('Forma reducida',{b:[r.rf],se:[r.rfse],p:[r.rfp]},['Salto'],r.n),...(!r.weak&&Number.isFinite(r.late)?[E.bloqueComun('RDD difusa',{b:[r.late],se:[r.latese],p:[r.latep]},['LATE'],r.n)]:[])],insumos:[rv,y,d,w],diagnosticos:{primera_etapa:r.fs??null,F:r.fsF??null,debil:r.weak??null},avisos:['Diseño exploratorio EPH; no certifica identificación ni inferencia compleja.',...(r.weak?['LATE omitido por primera etapa débil.']:[])]});
      $("rdTiles").innerHTML = [tile("Salto en el resultado (forma reducida)", sg(r.rf * sc, 1) + unit, "E.E. " + nf(r.rfse * sc, 1) + " · p = " + nf(r.rfp, 3), true), tile("Salto en cobrar jubilación (primera etapa)", sg(r.fs * 100, 1) + " pp", "F = " + nf(r.fsF, 1)), tile("Efecto de cobrar jubilación (LATE)", r.weak ? "no informado" : sg(r.late * sc, 1) + unit, r.weak ? "Primera etapa débil (F < 10): el cociente de Wald no es confiable" : "E.E. " + nf(r.latese * sc, 1) + " (método delta con covarianza) · p = " + nf(r.latep, 3)), tile("Observaciones en la ventana", nf(r.n, 0), "±" + h + " años del umbral")].join("");
      const bins = []; for (let a = -12; a <= 12; a++) { let s = 0, sd = 0, ww = 0; rv.forEach((v, i) => { if (v === a) { s += y[i] * w[i]; sd += d[i] * w[i]; ww += w[i]; } }); bins.push({ a, m: ww ? s / ww * sc : null, md: ww ? sd / ww * 100 : null }); }
      const side = (vals, neg) => { const pts = rv.map((v, i) => ({ v, y: vals[i], w: w[i] * (1 - Math.abs(v) / (h + 1e-9)) })).filter(p => Math.abs(p.v) <= h && (neg ? p.v < 0 : p.v >= 0) && p.w > 0); if (pts.length < 10) return []; const o = E.ols(pts.map(p => p.y), pts.map(p => [1, p.v]), { w: pts.map(p => p.w) }); if (!o) return []; const xs = neg ? [-h, -0.0001] : [0, h]; return xs.map(x => ({ x, y: (o.b[0] + o.b[1] * x) })); };
      const plot = (id, key, vals, k) => chart(id, { type: "scatter", data: { datasets: [ds("Promedio por edad", bins.map(b => ({ x: b.a, y: b[key] })), 0, { pointRadius: 4 }), ds("Ajuste a la izquierda", side(vals, true).map(p => ({ x: p.x, y: p.y * k })), 1, { showLine: true, pointRadius: 0 }), ds("Ajuste a la derecha", side(vals, false).map(p => ({ x: p.x, y: p.y * k })), 1, { showLine: true, pointRadius: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "Años respecto de la edad jubilatoria" } }, y: { title: { display: true, text: key === "m" ? (yk === "h" ? "horas" : "%") : "%" } } } } });
      plot("rdC1", "m", y, sc); plot("rdC2", "md", d, 100);
      const rows = [];
      const bal = (vals, lab, k) => { const ok = vals.map((v, i) => v == null ? -1 : i).filter(i => i >= 0); const rr = E.rdd(ok.map(i => rv[i]), ok.map(i => vals[i]), null, h, ok.map(i => w[i])); if (rr) rows.push(`<tr><td>Balance: ${lab}</td><td>${sg(rr.rf * k, 2)}</td><td>${nf(rr.rfse * k, 2)}</td><td>${nf(rr.rfp, 3)}</td></tr>`); };
      bal(ed, "años de educación", 1); if (!sx) bal(fem, "mujer (pp)", 100); bal(gba, "vive en el GBA (pp)", 100);
      [3, 5, 8, 10].forEach(hh => { const rr = E.rdd(rv, y, d, hh, w); if (rr) rows.push(`<tr><td>Ancho de banda ${hh} años: forma reducida</td><td>${sg(rr.rf * sc, 2)}</td><td>${nf(rr.rfse * sc, 2)}</td><td>${nf(rr.rfp, 3)}</td></tr>`); });
      $("rdTab").tBodies[0].innerHTML = rows.join("");
      $("rdMsg").innerHTML = `<p class="msg">La edad se mide en años enteros, así que la variable de asignación tiene pocos valores y el ajuste local es más grueso que en un diseño con variable continua. Además, al cumplir la edad jubilatoria cambian otras cosas a la vez (por ejemplo, reglas de moratorias y de retiro en el empleo público), por lo que el LATE mide el efecto de cobrar el beneficio entre quienes lo empiezan a cobrar justo en el umbral, bajo el supuesto de que nada más salta ahí. Las pruebas de balance deberían dar saltos cercanos a cero. Supuestos del diseño: continuidad de los resultados potenciales en el umbral, ausencia de manipulación de la edad, que el umbral solo cambie el cobro del beneficio (exclusión) y monotonía. El error estándar del LATE incluye la covarianza entre la forma reducida y la primera etapa, pero con una variable de asignación discreta los intervalos pueden quedar cortos (Kolesár y Rothe, 2018).</p>`;
    }
    ["rdQ", "rdY", "rdS"].forEach(id => $(id).addEventListener("change", rdRun)); $("rdH").addEventListener("change", rdRun); $("rdH").addEventListener("input", () => outs([["rdH", 0]]));

    // --- Experimentos
    let exSeed = 1;
    function expRun() {
      outs([["exN", 0], ["exP", 2], ["exSd", 1], ["exA", 2], ["exPw", 2], ["exM", 0], ["exIcc", 2]]);
      const o = { N: val("exN"), P: val("exP"), sd: val("exSd"), alpha: val("exA"), power: val("exPw"), m: val("exM"), icc: val("exIcc") };
      const mde = E.mde(o), deff = 1 + (o.m - 1) * o.icc;
      $("exTiles").innerHTML = [tile("Efecto mínimo detectable", nf(mde, 3), nf(mde / o.sd, 3) + " desvíos estándar", true), tile("Efecto de diseño", nf(deff, 2), "Por la correlación dentro de los conglomerados"), tile("Muestra efectiva", nf(o.N / deff, 0), "De " + nf(o.N, 0) + " personas")].join("");
      const effs = Array.from({ length: 31 }, (_, i) => i * mde * 2 / 30);
      chart("exC", { type: "line", data: { labels: effs.map(v => nf(v, 2)), datasets: [ds("Potencia", effs.map(e => E.power(o, e) * 100), 0), ds("Potencia deseada", effs.map(() => o.power * 100), 3, { borderDash: [5, 4] })] }, options: { scales: { x: { title: { display: true, text: "Tamaño del efecto" }, ticks: { maxTicksLimit: 8 } }, y: { min: 0, max: 100, title: { display: true, text: "%" } } } } });
      loadQ($("exQ").value, Q => {
        const R = E.rng(exSeed), idx = []; for (let i = 0; i < Q.ed.length; i++) if (Q.ed[i] >= 18 && Q.ed[i] <= 64 && AE[Q.ne[i]] != null) idx.push(i);
        const T = idx.map(() => R.u() < o.P ? 1 : 0);
        const vars = [["Edad", i => Q.ed[i]], ["Mujer", i => Q.sx[i] === 2 ? 1 : 0], ["Años de educación", i => AE[Q.ne[i]]], ["Ocupado", i => Q.es[i] === 1 ? 1 : 0], ["Desocupado", i => Q.es[i] === 2 ? 1 : 0], ["Vive en el GBA", i => Q.rg[i] === 1 ? 1 : 0], ["Hijos menores de 6", i => Q.k5[i]]];
        const rows = vars.map(([n, f]) => { const a = [], b = []; idx.forEach((i, j) => (T[j] ? a : b).push(f(i))); const m = x => x.reduce((s, v) => s + v, 0) / x.length, v = x => { const mu = m(x); return x.reduce((s, z) => s + (z - mu) ** 2, 0) / (x.length - 1); }; const d = m(a) - m(b), se = Math.sqrt(v(a) / a.length + v(b) / b.length); return { n, ma: m(a), mb: m(b), d, p: C2p(d / se) }; });
        const Xr = idx.map(i => [1].concat(vars.map(([, f]) => f(i)))), reg = E.ols(T, Xr, { se: "clasico" }), k = vars.length, F = reg ? (reg.r2 / k) / ((1 - reg.r2) / (idx.length - k - 1)) : null;
        $("exTab").tBodies[0].innerHTML = rows.map(r => `<tr><td>${r.n}</td><td>${nf(r.ma, 3)}</td><td>${nf(r.mb, 3)}</td><td>${sg(r.d, 3)}</td><td>${nf(r.p, 3)}</td></tr>`).join("");
        const pF = F != null ? E.pChi2(F * k, k) : null;
        $("exMsg").innerHTML = `<p class="msg">Prueba F conjunta de que las características no predicen el tratamiento: F = ${nf(F, 2)}, p = ${nf(pF, 3)}. Con asignación aleatoria se espera no rechazar; aun así, en promedio 1 de cada 20 variables va a mostrar una diferencia significativa al 5% por azar.</p>`;
      }, "exLoad");
    }
    const C2p = z => 2 * (1 - E.Phi(Math.abs(z)));
    document.querySelectorAll("#ecoExp input[type=range]").forEach(i => i.addEventListener("input", expRun)); $("exQ").addEventListener("change", expRun); $("exNew").addEventListener("click", () => { exSeed = Math.floor(Math.random() * 1e6); expRun(); });

    // --- Variables instrumentales (Monte Carlo)
    function ivRun() { E.invalidarComun?.("ecoIv");
      outs([["ivPi", 2], ["ivR", 2], ["ivN", 0]]);
      const r = E.ivMC({ N: val("ivN"), pi: val("ivPi"), rho: val("ivR"), beta: 1, reps: 500 });
      E.capturarComun?.('ecoIv',{metodo:'Monte Carlo IV',nombre:'Instrumentos débiles · simulación',especificacion:{N:val('ivN'),pi:val('ivPi'),rho:val('ivR'),beta:1,replicas:500},muestra:{n:500,desde:null,hasta:null,frecuencia:null},bloques:[E.bloqueComun('Medianas de 500 réplicas',{b:[r.medOLS,r.medIV]},['MCO','2SLS'],500)],insumos:{N:val('ivN'),pi:val('ivPi'),rho:val('ivR'),beta:1,reps:500,ols:r.ols,iv:r.iv},diagnosticos:{F_mediana:r.medF,cobertura_95:r.cov},naturaleza:'simulado',avisos:['Simulación Monte Carlo. N del bloque = réplicas, no individuos.']});
      $("ivTiles").innerHTML = [tile("Mediana de MCO", nf(r.medOLS, 2), "Sesgada por la endogeneidad", true), tile("Mediana de 2SLS", nf(r.medIV, 2), "Verdadero = 1"), tile("F de primera etapa (mediana)", nf(r.medF, 1), r.medF < 10 ? "Instrumento débil (F < 10)" : "Instrumento fuerte"), tile("Cobertura del IC 95% de 2SLS", nf(r.cov * 100, 0) + "%", "Debería ser 95%")].join("");
      const h1 = hist(r.ols, -1, 3, 40), h2 = hist(r.iv, -1, 3, 40);
      chart("ivC", { type: "line", data: { labels: h1.labs, datasets: [ds("MCO", h1.b, 1, { fill: true, backgroundColor: "rgba(209,73,91,.15)", tension: 0.3 }), ds("2SLS", h2.b, 0, { fill: true, backgroundColor: "rgba(45,121,192,.15)", tension: 0.3 })] }, options: { scales: { x: { title: { display: true, text: "Estimación de β" }, ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "Frecuencia" } } } } });
      $("ivMsg").innerHTML = `<p class="msg">Con un instrumento fuerte, 2SLS se centra en el valor verdadero aunque MCO esté sesgado. Con un instrumento débil, 2SLS se acerca al sesgo de MCO, tiene colas muy anchas y los intervalos de confianza dejan de tener la cobertura nominal. En las bases públicas que usa la plataforma no hay un instrumento creíble; para aplicaciones reales podés cargar tus datos en la pestaña "Tus datos".</p>`;
    }
    ["ivPi", "ivR", "ivN"].forEach(id => $(id).addEventListener("change", ivRun)); ["ivPi", "ivR", "ivN"].forEach(id => $(id).addEventListener("input", () => outs([["ivPi", 2], ["ivR", 2], ["ivN", 0]])));

    // --- Tus datos (CSV)
    let CSV = null;
    let CSVTXT = null, CSVNAME = "", csvTicket=0;
    function csvLimpiarResultado() {
      E.invalidarComun?.("ecoCsv");
      E.invalidarNativo?.("ecoCsv");
      E.limpiarDiagnosticosLineales("cvLineal");
      $("cvTab").tBodies[0].replaceChildren();
      $("cvTiles").replaceChildren();
      $("cvTabRepro")?.closest("p")?.remove();
      const dp = $("cvDisp"); if (dp) dp.replaceChildren();
    }
    function csvLimpiarArchivo(){CSV=null;CSVTXT=null;CSVNAME='';csvLimpiarResultado();$("cvDiag").replaceChildren();for(const id of ['cvY','cvE','cvG','cvX','cvZ'])$(id).replaceChildren();}
    // Huella del archivo (FNV-1a de 32 bits) para reconocer si el usuario vuelve a cargar el mismo CSV
    const fnv = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0") + "-" + t.length; };
    window.APP.csvInfo = () => CSVTXT == null ? null : { nombre: CSVNAME, hash: fnv(CSVTXT) };
    const csvParse = () => { csvLimpiarResultado(); if (CSVTXT == null) return; try { CSV = E.parseCSV(CSVTXT, { sep: $("cvSep").value, dec: $("cvDec").value }); csvSetup(); csvDiag(); csvRun(); } catch (err) { CSV = null; csvLimpiarResultado(); for(const id of ["cvY","cvE","cvG","cvX","cvZ"])$(id).replaceChildren(); $("cvDiag").innerHTML = ""; $("cvMsg").innerHTML = '<p class="msg warn">No se pudo leer el archivo: ' + esc(err.message || "formato no reconocido") + '.</p>'; } };
    $("cvF").addEventListener("change", e => { const f = e.target.files[0],ticket=++csvTicket; csvLimpiarArchivo(); if (!f){$("cvMsg").textContent='Seleccioná un archivo CSV.';return;} if(f.size>25*1024*1024){$("cvMsg").textContent='El CSV supera el límite local de 25 MiB.';return;} $("cvMsg").textContent='Leyendo archivo…'; const rd = new FileReader(); rd.onload = () => { if(ticket!==csvTicket)return; CSVTXT = String(rd.result); CSVNAME = f.name; csvParse(); }; rd.onerror=rd.onabort=()=>{if(ticket!==csvTicket)return;csvLimpiarArchivo();$("cvMsg").textContent='No se pudo leer el archivo.';}; rd.readAsText(f); });
    ["cvSep", "cvDec"].forEach(id => $(id).addEventListener("change", csvParse));
    function csvDiag() {
      const SEPN = { ",": "coma", ";": "punto y coma", "\t": "tabulación", "|": "barra vertical" }, w = [];
      w.push(`Separador de campos: <b>${SEPN[CSV.sep] || esc(CSV.sep)}</b>. Decimal: <b>${CSV.dec === "," ? "coma" : "punto"}</b>${CSV.thou ? `, miles con <b>${CSV.thou === "." ? "punto" : "coma"}</b>` : ""}${CSV.evidence ? ` (detectado: ${CSV.evidence.coma} valores con coma decimal y ${CSV.evidence.punto} con punto decimal)` : ""}. Si no coincide con tu archivo, cambialo arriba.`);
      const ren = CSV.map.filter(m => m.orig !== m.id); if (ren.length) w.push("Columnas renombradas para que cada una tenga un identificador único: " + ren.map(m => `columna ${m.col} (${m.orig ? "«" + esc(m.orig) + "»" : "sin nombre"}) → «${esc(m.id)}»`).join(", ") + ".");
      if (CSV.badRows.length) w.push(`${CSV.badRows.length} filas con una cantidad de campos distinta del encabezado (primera: línea ${CSV.badRows[0].line}). Las filas con menos campos se completaron con vacíos y las que tienen más se descartaron.`);
      if (CSV.openQuote) w.push("El archivo termina con una comilla abierta: revisá que las celdas con comillas estén bien cerradas.");
      const inv = CSV.head.filter(h => CSV.invalid[h] > 0); if (inv.length) w.push("Valores no numéricos en columnas numéricas (se tratan como faltantes): " + inv.map(h => esc(h) + " (" + CSV.invalid[h] + ")").join(", ") + ".");
      const mis = CSV.head.filter(h => CSV.missing[h] > 0); if (mis.length) w.push("Celdas vacías: " + mis.map(h => esc(h) + " (" + CSV.missing[h] + ")").join(", ") + ".");
      const prev = `<div class="scroll"><table class="stack"><thead><tr>${CSV.head.map(h => `<th>${esc(h)}${CSV.cols[h].num ? "" : " (texto)"}</th>`).join("")}</tr></thead><tbody>${CSV.preview.map((r, i) => `<tr>${CSV.head.map(h => { const v = CSV.cols[h].v[i]; return `<td>${CSV.cols[h].num ? (v == null ? "–" : esc(String(v).replace(".", ","))) : esc(v)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
      $("cvDiag").innerHTML = `<p class="note"><b>Cómo se leyó el archivo.</b> ${w.join(" ")}</p><p class="note">Primeras filas, tal como se interpretaron:</p>` + prev;
    }
    function csvSetup() {
      const nums = CSV.head.filter(h => CSV.cols[h].num), all = CSV.head;
      const opt = a => a.map(h => `<option value="${esc(h)}">${esc(h)}</option>`).join("");
      $("cvY").innerHTML = opt(nums); $("cvE").innerHTML = opt(nums); $("cvG").innerHTML = opt(all);
      $("cvX").innerHTML = nums.map(h => `<label><input type="checkbox" value="${esc(h)}">${esc(h)}</label>`).join(""); $("cvZ").innerHTML = $("cvX").innerHTML;
      $("cvTiles").innerHTML = tile("Archivo cargado", nf(CSV.n, 0) + " filas", CSV.head.length + " columnas, " + nums.length + " numéricas", true);
    }
    function csvRun() { csvLimpiarResultado();
      const m = $("cvM").value; $("cvSeLabel").hidden = m !== "ols"; $("cvEL").hidden = $("cvZL").hidden = m !== "iv"; $("cvGL").hidden = !(m === "cl" || m === "fe");
      if (!CSV) return;
      const yk = $("cvY").value, xs = [...$("cvX").querySelectorAll("input:checked")].map(i => i.value).filter(k => k !== yk), ek = $("cvE").value, zs = [...$("cvZ").querySelectorAll("input:checked")].map(i => i.value), gk = $("cvG").value;
      if (!xs.length && m !== "iv") { $("cvMsg").innerHTML = '<p class="msg">Elegí la variable dependiente y al menos un regresor.</p>'; $("cvTab").tBodies[0].innerHTML = ""; return; }
      const col = k => CSV.cols[k].v, need = [yk].concat(xs, m === "iv" ? [ek].concat(zs) : []);
      const ok = Array.from({ length: CSV.n }, (_, i) => i).filter(i => need.every(k => col(k)[i] != null) && ((m !== "cl" && m !== "fe") || (col(gk)[i] != null && col(gk)[i] !== "")));
      if (ok.length < xs.length + 5) { $("cvMsg").innerHTML = '<p class="msg warn">Muy pocas filas completas.</p>'; return; }
      const y = ok.map(i => col(yk)[i]), X = ok.map(i => [1].concat(xs.map(k => col(k)[i])));
      let names = ["Constante"].concat(xs), r = null, extra = [];
      const se = m === "cl" ? "cluster" : $("cvSe").value, cl = m === "cl" ? ok.map(i => String(col(gk)[i])) : null;
      if (m === "ols" || m === "cl") r = E.ols(y, X, { se, cl, influence: true });
      else if (m === "logit" || m === "probit") { if (!y.every(v => v === 0 || v === 1)) { $("cvMsg").innerHTML = '<p class="msg warn">Para logit o probit la dependiente tiene que valer 0 o 1.</p>'; return; } r = E.binary(y, X, null, m); if (r) extra.push(tile("Pseudo R² de McFadden", nf(r.r2, 3), "")); }
      else if (m === "iv") { if (!zs.length) { $("cvMsg").innerHTML = '<p class="msg">Elegí la variable endógena y al menos un instrumento.</p>'; return; } const Xi = ok.map((i, j) => X[j].concat([col(ek)[i]])), Z = ok.map((i, j) => X[j].concat(zs.map(k => col(k)[i]))); r = E.tsls(y, Xi, Z); names = names.concat([ek + " (endógena)"]); if (r) { const fsr = r.fs, q = zs.length, Fz = fsr ? (() => { const idx = zs.map((_, j) => X[0].length + j); const W = E.wald(E.ols(ok.map(i => col(ek)[i]), Z, { se: "hc1" }), idx); return W ? W.W / q : null; })() : null; extra.push(tile("F de primera etapa", nf(Fz, 1), Fz != null && Fz < 10 ? "Instrumentos débiles" : "")); } }
      else if (m === "fe") { const g = ok.map(i => String(col(gk)[i])), ids = [...new Set(g)]; const P = E.panel(ok.map((i, j) => ({ u: ids.indexOf(g[j]), s: 0, y: y[j], x: xs.map(k => col(k)[i]) })), xs); r = P.fe; names = xs; extra.push(tile("Unidades", nf(ids.length, 0), "Efectos fijos por " + esc(gk))); }
      else if (m === "qr") { const b = E.qreg(y, X, 0.5); r = b ? { b, se: b.map(() => NaN), p: b.map(() => NaN), n: y.length, warn: b.conv ? [] : ["La regresión mediana no convergió en 200 iteraciones: los coeficientes son aproximados."] } : null; }
      const lineal = m === "ols" || m === "cl", ids = ok.map(i => CSV.rowLines[i]);
      const diag = lineal ? { vif: E.vif(X, names) } : null;
      if (lineal && r) diag.influence = E.influence(r, y, ids);
      if (diag) E.mostrarDiagnosticosLineales("cvLineal", diag, { idLabel: "Línea del CSV" });
      if (!r) { $("cvMsg").innerHTML = '<p class="msg warn">No se pudo estimar: ' + esc(E.olsErr || "variables colineales o sin variación") + '</p>'; return; }
      const especificacion = { y: yk, x: xs, metodo: m, endogena: m === "iv" ? ek : null, instrumentos: m === "iv" ? zs : [],
        grupo: ["cl", "fe"].includes(m) ? gk : null, cuantil: m === "qr" ? 0.5 : null,
        ...(lineal ? { covarianza: se, ...E.identidadLineal() } : {}) };
      const muestra = { n: r.n || y.length, desde: null, hasta: null, frecuencia: null };
      const avisos = ["Datos propios sin cobertura temporal acreditada. La captura común contiene resultados agregados.",
        ...(lineal ? [E.avisosLineales.inferencia, E.avisosLineales.vif, E.avisosLineales.influencia] : [])];
      E.capturarComun?.("ecoCsv", { metodo: "CSV · " + m, nombre: "Estimación de datos propios", especificacion, muestra,
        bloques: [E.bloqueComun(m, r, names, r.n || y.length)], insumos: [CSVTXT, ok, yk, xs, m, ek, zs, gk],
        privado: true, naturaleza: "privado", avisos, diagnosticos: diag ? { vif: diag.vif, covarianza: r.V, gl: r.df,
          influence: { err: diag.influence.err, limits: diag.influence.limits } } : null });
      $("cvTab").tBodies[0].innerHTML = names.map((n, i) => `<tr><td>${esc(n)}</td><td>${nf(r.b[i], 4)}${isFinite(r.p[i]) ? stars(r.p[i]) : ""}</td><td>${isFinite(r.se[i]) ? nf(r.se[i], 4) : "–"}</td><td>${isFinite(r.p[i]) ? nf(r.p[i], 3) : "–"}</td></tr>`).join("");
      $("cvTiles").innerHTML = [tile("Observaciones usadas", nf(ok.length, 0), "De " + nf(CSV.n, 0) + " filas", true)].concat(r.r2 != null && m !== "logit" && m !== "probit" ? [tile("R²", nf(r.r2, 3), "")] : [], extra).join("");
      if (window.APP.reproBtn && lineal) window.APP.reproBtn("cvTab", "regresion_mis_datos.py", () => ({
        titulo: "Regresión con datos propios: " + yk, y, X, names, se, cl, b: r.b, V: r.V, metodo: "MCO · " + r.tipo,
        ids, diagnostics: diag, metadata: { ...especificacion, muestra, avisos: [...avisos, ...r.warn] }
      }));
      $("cvMsg").innerHTML = (m === "qr" ? '<p class="msg">La regresión mediana se muestra sin errores estándar en esta versión.</p>' : "") + (r.warn && r.warn.length ? '<p class="msg warn">' + r.warn.map(esc).join(" ") + '</p>' : "");
      // v78: dispersión con la recta de la regresión (MCO; los datos no salen del navegador)
      if (lineal) try { let dp = $("cvDisp"); if (!dp) { dp = document.createElement("div"); dp.id = "cvDisp"; dp.dataset.privado = ""; $("cvMsg").after(dp); }
        window.ECO_DISPERSION({ cont: dp, y, X, nombres: names, coef: r.b, w: null, metodo: "ols", yNombre: $("cvY").selectedOptions[0] ? $("cvY").selectedOptions[0].textContent : "Y", fitted: X.map(f => f.reduce((a, x, k) => a + x * r.b[k], 0)), r2: r.r2, id: "cvDispC" }); } catch (er) { /* sin gráfico */ }
    }
    ["cvM", "cvSe", "cvY", "cvE", "cvG"].forEach(id => $(id).addEventListener("change", csvRun)); ["cvX", "cvZ"].forEach(id => $(id).addEventListener("change", csvRun));

    // --- Ejercicios guiados
    const goTo = (hash, navId, v, after) => { location.hash = hash; setTimeout(() => { const b = document.querySelector(`#${navId} button[data-v="${v}"]`); if (b) b.click(); if (after) setTimeout(after, 50); window.scrollTo({ top: 0 }); }, 30); };
    const setV = (id, v, ev = "change") => { const el = $(id); if (!el) return; if (el.type === "checkbox") el.checked = v; else el.value = v; el.dispatchEvent(new Event(ev)); };
    const EJ = [
      ["Logit y probit de participación laboral", "Estimá con la EPH la probabilidad de participar del mercado laboral y compará coeficientes, efectos marginales y el modelo de probabilidad lineal.", () => goTo("#econometria", "ecoSub", "bin", () => setV("bY", "act"))],
      ["Brecha salarial de género", "Descomposición de Oaxaca-Blinder con distintos grupos de referencia, versión triple y por cuantiles.", () => { A.abrirAplVista("dec"); setTimeout(() => setV("dcG", "sx"), 120); }],
      ["Inflación esperada por Monte Carlo", "Simulá 10.000 trayectorias de inflación con un modelo estimado con datos oficiales y compará intervalos de confianza y de predicción.", () => goTo("#econometria", "ecoSub", "mc")],
      ["Traspaso del tipo de cambio a precios", "Regresión con rezagos distribuidos e inercia, errores HAC y traspaso de largo plazo.", () => goTo("#econometria", "ecoSub", "ts", () => setV("tsPreset", "pt"))],
      ["Tendencias paralelas en diferencias en diferencias", "Simulá una tendencia previa y mirá cómo se sesga el estimador y cuánta potencia tiene la prueba de adelantos.", () => goTo("#econometria", "ecoSub", "did", () => { setV("didSrc", "sim"); setV("didP", 0.3, "input"); })],
      ["Control sintético y permutación: el AMBA en 2020", "Un caso con solo 2 aglomerados tratados donde los errores clusterizados engañan.", () => goTo("#econometria", "ecoSub", "did", () => $("didEx").click())],
      ["DiD con adopción escalonada", "TWFE contra Callaway y Sant'Anna cuando el efecto crece con el tiempo.", () => goTo("#econometria", "ecoSub", "stg")],
      ["Regresión discontinua en la edad jubilatoria", "Forma reducida, primera etapa, LATE y pruebas de balance con la EPH.", () => goTo("#econometria", "ecoSub", "rd")],
      ["Instrumentos débiles", "Monte Carlo con un instrumento débil: sesgo, colas y cobertura.", () => goTo("#econometria", "ecoSub", "iv", () => { setV("ivPi", 0.04); })],
      ["Selección muestral: salarios de mujeres", "Heckman en dos etapas y Tobit de horas trabajadas.", () => A.abrirAplVista("hk")],
      ["Duración del desempleo", "Tasas de salida por tiempo de búsqueda, supervivencia y modelo de riesgo proporcional con el panel de la EPH.", () => A.abrirAplVista("dur")],
      ["Datos de panel", "MCO agrupado, efectos fijos y aleatorios con el panel de aglomerados, y prueba de Hausman.", () => goTo("#econometria", "ecoSub", "pan")]
    ];
    $("ejList").innerHTML = EJ.map(([t, d], i) => `<div class="tile"><div class="l">Ejercicio ${i + 1}</div><h3 style="margin:4px 0 6px">${t}</h3><p class="small" style="margin:0 0 10px">${d}</p><button class="btn alt" data-ej="${i}">Abrir</button></div>`).join("");
    $("ejList").addEventListener("click", e => { const b = e.target.closest("button[data-ej]"); if (b) EJ[+b.dataset.ej][2](); });

    Object.assign(A.ECOR, { mc: mcRun, pan: panRun, stg: stgRun, rd: rdRun, exp: expRun, iv: ivRun, csv: csvRun, ej: () => {} });
    Object.assign(A.ECOB, { mc: "ecoMc", pan: "ecoPan", stg: "ecoStg", rd: "ecoRd", exp: "ecoExp", iv: "ecoIv", csv: "ecoCsv", ej: "ecoEj" });

    return { lastOf };
  };

  /* ======================================================================================================================
     nowcast · nowcast contra el REM · antes app3.js (ECONOMETRÍA: NOWCAST CONTRA EL REM)
     ====================================================================================================================== */
  ETAPAS.nowcast = function (c) {
    const { $, A, E, SR, chart, ds, esc, lastK, nf, sg, tile } = c;
    const NWX = {
      inf: [["lag", "Inflación del mes anterior", "infm", 1, true], ["reme", "Lo que esperaba el REM para el mes", "reme", 0, true], ["ccl1", "Variación del CCL del mes anterior", "cclm", 1, true], ["dep1", "Variación del mayorista del mes anterior", "dep", 1, false], ["br1", "Brecha CCL del mes anterior", "brccl", 1, false]],
      act: [["ipi", "Producción industrial del mes", "ipia", 0, true], ["rec", "Recaudación real del mes", "recra", 0, true], ["imp", "Importaciones del mes", "impoa", 0, true], ["sipa", "Empleo registrado del mes", "sipaa", 0, false], ["lag", "EMAE del mes anterior", "emaea", 1, true]]
    };
    const MONS = SR.idx.filter(t => t >= E.mi("2019-01") && t <= Math.max(E.mi("2026-06"), SR.idx[SR.idx.length - 1] - 5));  // v33: el inicio puede llegar hasta 6 meses antes del último dato
    $("nwFrom").innerHTML = MONS.map(t => `<option value="${t}">${E.lab(t)}</option>`).join(""); $("nwFrom").value = E.mi("2019-01");
    function nwSetX() { const v = $("nwV").value; $("nwX").innerHTML = NWX[v].map(([k, n, , , on]) => `<label><input type="checkbox" value="${k}" ${on ? "checked" : ""}>${n}</label>`).join(""); }
    nwSetX();
    function nwRun() {
      const v = $("nwV").value, S = SR.S, yk = v === "inf" ? "infm" : "emaea", ch = [...$("nwX").querySelectorAll("input:checked")].map(i => i.value), spec = NWX[v].filter(x => ch.includes(x[0]));
      if (!spec.length) { $("nwTiles").innerHTML = '<p class="msg warn">Elegí al menos una variable.</p>'; return; }
      const yv = k => S[yk].v[k], xv = (k, pred) => spec.map(([key, , s, lag]) => { const kk = k - lag; if (s === yk && pred && pred[kk] != null && S[s].v[kk] == null) return pred[kk]; return S[s].v[kk] ?? null; });
      const N = SR.idx.length, f0 = SR.idx.indexOf(+$("nwFrom").value), fc = [], rem = [], rw = [], act = [], lab = [];
      for (let t = f0; t < N; t++) {
        if (yv(t) == null) continue; const xt = xv(t); if (xt.some(z => z == null)) continue;
        const Y = [], X = []; for (let s = 1; s < t; s++) { const xs = xv(s); if (yv(s) == null || xs.some(z => z == null)) continue; Y.push(yv(s)); X.push([1].concat(xs)); }
        if (Y.length < 24) continue; const o = E.ols(Y, X, { se: "clasico" }); if (!o) continue;
        fc.push(o.b.reduce((a, b, i) => a + b * ([1].concat(xt))[i], 0)); act.push(yv(t)); lab.push(SR.idx[t]);
        rem.push(v === "inf" ? S.reme.v[t] : null); rw.push(yv(t - 1) ?? null);
      }
      if (fc.length < 12) { $("nwTiles").innerHTML = '<p class="msg warn">Muy pocos meses para evaluar con esa combinación.</p>'; return; }
      const comb = fc.map((f, i) => rem[i] != null ? (f + rem[i]) / 2 : null);
      const C = [["Modelo", fc, 0], ...(v === "inf" ? [["REM", rem, 1], ["Promedio modelo y REM", comb, 2]] : []), ["Mes anterior (paseo aleatorio)", rw, 3]];
      // Muestra común: solo los meses en que todos los pronósticos y el dato existen, para comparar sobre los mismos meses
      const keep = act.map((a, i) => a != null && C.every(([, arr]) => arr[i] != null));
      const err = a => a.map((f, i) => keep[i] ? act[i] - f : null);
      const stat = a => { const e = err(a).filter(z => z != null); return { n: e.length, rmse: Math.sqrt(e.reduce((s, z) => s + z * z, 0) / e.length), mae: e.reduce((s, z) => s + Math.abs(z), 0) / e.length, bias: e.reduce((s, z) => s + z, 0) / e.length }; };
      const dm = a => E.dmTest(err(fc).filter(z => z != null), err(a).filter(z => z != null), 1);
      const St = C.map(([n, a]) => ({ n, s: stat(a) })), best = St.reduce((a, z) => z.s.rmse < a.s.rmse ? z : a);
      $("nwTab").tBodies[0].innerHTML = St.map(({ n, s }, j) => { const d = j ? dm(C[j][1]) : null; return `<tr><td>${n}</td><td>${nf(s.n, 0)}</td><td>${nf(s.rmse, 2)}</td><td>${nf(s.mae, 2)}</td><td>${sg(s.bias, 2)}</td><td>${j ? (d && d.p != null ? nf(d.p, 3) : "pérdidas idénticas") : "–"}</td></tr>`; }).join("");
      const L = lab.map(t => E.lab(t)), unit = v === "inf" ? "% mensual" : "% interanual";
      chart("nwC1", { type: "line", data: { labels: L, datasets: [ds("Efectivo", act, 7, { borderColor: "#111", backgroundColor: "#111", borderWidth: 2.5 })].concat(C.slice(0, v === "inf" ? 2 : 1).map(([n, a, c]) => ds(n, a, c, { borderDash: c ? [5, 4] : [] }))) }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: unit } } } } });
      const other = v === "inf" ? rem : rw, eM = err(fc), eO = err(other); let cum = 0; const cs = eM.map((z, i) => { if (z != null && eO[i] != null) cum += eO[i] * eO[i] - z * z; return cum; });
      $("nwS2").textContent = `Suma acumulada de (error del ${v === "inf" ? "REM" : "paseo aleatorio"})² − (error del modelo)². Si sube, el modelo pronostica mejor en ese tramo.`;
      chart("nwC2", { type: "line", data: { labels: L, datasets: [ds("Ventaja del modelo", cs, 0)] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "puntos²" } } } } });
      // Nowcast de los meses sin dato
      const kY = lastK(yk), pred = {}, fut = [];
      for (let t = kY + 1; t < N && t <= kY + 3; t++) {
        const xt = xv(t, pred); if (xt.some(z => z == null)) break;
        const Y = [], X = []; for (let s = 1; s <= kY; s++) { const xs = xv(s); if (yv(s) == null || xs.some(z => z == null)) continue; Y.push(yv(s)); X.push([1].concat(xs)); }
        const o = E.ols(Y, X, { se: "clasico" }); if (!o) break; const p = o.b.reduce((a, b, i) => a + b * ([1].concat(xt))[i], 0); pred[t] = p; fut.push([t, p]);
      }
      const sM = St[0].s, sR = v === "inf" ? St[1].s : St[St.length - 1].s, gain = (1 - sM.rmse / sR.rmse) * 100;
      $("nwT1").textContent = v === "inf" ? "Inflación mensual: efectiva, modelo y REM" : "Actividad: efectiva y modelo";
      $("nwS1").textContent = `Cada mes se reestima el modelo con los meses anteriores (ventana creciente) y se pronostica el siguiente. Es un ejercicio pseudo fuera de muestra: usa las series tal como están publicadas hoy, con sus revisiones, y no los datos que se conocían en cada fecha, así que no reproduce la información que tenía el REM. Las comparaciones usan los ${St[0].s.n} meses en que existen todos los pronósticos.`;
      $("nwTiles").innerHTML = [tile("Mejor pronóstico", esc(best.n), "Menor raíz del error cuadrático medio (RECM)", true), tile(v === "inf" ? "Modelo contra REM" : "Modelo contra el mes anterior", (gain >= 0 ? "" : "+") + nf(Math.abs(gain), 0) + "% " + (gain >= 0 ? "menos error" : "más error"), "Diferencia relativa de la raíz del error cuadrático medio (RECM)")]
        .concat(fut.map(([t, p]) => tile("Nowcast de " + E.lab(SR.idx[t]), nf(p, 1) + "%", v === "inf" && S.reme.v[t] != null ? "El REM esperaba " + nf(S.reme.v[t], 1) + "%" : "Todavía sin dato oficial"))).join("");
      $("nwNote").textContent = v === "inf" ? "Es un ejercicio retrospectivo, con ventana creciente y series revisadas: el modelo usa los datos tal como se publican hoy, mientras que el REM se releva en los últimos días del mes anterior con la información de ese momento. Para una comparación en tiempo real habría que congelar los datos disponibles al cierre de cada encuesta. El CCL llega hasta noviembre y permite pronosticar meses donde el mayorista todavía no tiene dato." : "La producción industrial, la recaudación y las importaciones se publican antes que el EMAE, por eso sirven para anticiparlo. El REM no releva actividad mensual, así que la comparación es contra el dato del mes anterior.";
      $("nwMsg").innerHTML = `<p class="msg">La prueba de Diebold-Mariano compara el error cuadrático de cada pronóstico contra el del modelo; un p menor a 0,05 indica que la diferencia es significativa; con un p mayor, la muestra no alcanza para afirmar que un pronóstico es mejor que el otro. Con muestras de pocos años y episodios extremos como diciembre de 2023, un solo mes puede mover mucho el resultado: el gráfico de ventaja acumulada muestra dónde se gana o se pierde.</p>`;
    }
    $("nwV").addEventListener("change", () => { nwSetX(); nwRun(); }); $("nwX").addEventListener("change", nwRun); $("nwFrom").addEventListener("change", nwRun);
    Object.assign(A.ECOR, { now: nwRun }); Object.assign(A.ECOB, { now: "ecoNow" });

  };

  /* ======================================================================================================================
     laboratorio · laboratorio de series temporales (ARIMA del motor Python y modelo propio) · antes app9.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.laboratorio = function () {
    // Laboratorio de series temporales (revisión 08, punto 81; revisión 09, puntos 91 a 97). Muestra los resultados del motor Python
    // (motor/series_temporales.py): la página no reestima nada, así cada cifra es la que produjo statsmodels y se puede reproducir con
    // el código publicado. Para cada modelo verifica su huella de insumos contra los datos publicados (punto 96) y muestra su estado
    // de publicación (punto 91). Desde el panel "Modelo propio" se arma una especificación para estimar cualquier serie, fórmula o
    // frecuencia con el motor local (motor/estimar.py) y se carga su resultado (punto 97).
    const A = window.APP, { E, $, nf, esc, chart, ds } = A, LAB = window.ECO_LAB;
    const tile = (l, v, d, key) => A.tile(esc(l), esc(v), esc(d || ""), key);  // todo el texto de un resultado se escapa (revisión 10, punto 107)
    const PROPIOS = {};
    let SRc = null;
    const SRC = () => SRc || (SRc = E.buildSeries(window.ECO_DATA, window.ECO_CAT));  // el mismo armado que usa el exportador del motor
    const pctxt = p => p == null ? "–" : p < 0.001 ? "<0,001" : nf(p, 3);
    const nomMod = z => "ARIMA(" + z.orden.join(",") + ")" + (z.estacional ? "×(" + z.estacional.slice(0, 3).join(",") + ")" + z.estacional[3] : "");
    const todos = () => Object.assign({}, LAB ? LAB.series : {}, PROPIOS);
    const VIG = {};
    const sha32 = E.sha32;
    const especDe = r => Object.assign({}, r.especificacion || {}, r.formula ? { formula: r.formula } : { serie: r.serie });
    const vigencia = (r, version) => E.vigenciaArima(r, SRC(), window.ECO_CAT, version);  // compartida con los informes (core6)
    function arInit() {
      if (!LAB) { $("arMsg").innerHTML = '<p class="msg warn">No están los resultados del laboratorio (laboratorio_series.js).</p>'; return false; }
      const T = todos(), ks = Object.keys(T).filter(k => T[k].modelo), act = $("arS").value;
      $("arS").innerHTML = ks.map(k => `<option value="${esc(k)}">${PROPIOS[k] ? "Propio: " : ""}${esc(T[k].nombre)}${T[k].estado_publicacion === "último válido" ? " (último modelo válido)" : ""}</option>`).join("");
      if (ks.includes(act)) $("arS").value = act;
      if (!$("apSerie").options.length) {
        const S = SRC().S, k2 = Object.keys(S).filter(k => S[k].v && S[k].v.some(v => v != null)).sort((a, b) => String(S[a].n).localeCompare(String(S[b].n), "es"));
        $("apSerie").innerHTML = k2.map(k => `<option value="${esc(k)}">${esc(S[k].n)}</option>`).join("");
      }
      return true;
    }
    const ocultar = si => Array.from($("arTiles").parentElement.children).forEach(c => { if (c.id !== "arMsg") c.style.display = si ? "none" : ""; });
    const VAL = {};  // revisión 11, puntos 113 y 114: cada resultado se valida contra su contrato (esquema, coherencia y huella) antes de mostrarse
    async function arRun() {
      E.invalidarNativo?.("ecoAri");
      if (!arInit()) return;
      const k = $("arS").value, r = todos()[k];
      if (!r || !r.modelo) { $("arMsg").innerHTML = '<p class="msg warn">Esta especificación no tiene un modelo válido publicado.</p>'; return; }
      if (!(k in VAL)) { try { VAL[k] = await E.verificarContrato(r, "arima", true); } catch (e) { VAL[k] = ["no se pudo verificar: " + e.message]; } }
      if ($("arS").value !== k) return;
      if (VAL[k].length) {
        $("arMsg").innerHTML = '<p class="msg warn">Este resultado no se muestra porque no cumple su contrato: ' + VAL[k].slice(0, 5).map(esc).join("; ") + (VAL[k].length > 5 ? " (y " + (VAL[k].length - 5) + " más)" : "") + ".</p>";
        ocultar(true); $("arMeta").textContent = ""; $("arVig").textContent = ""; return;
      }
      E.capturarNativo?.("ecoAri","arima",r);
      ocultar(false); $("arMsg").innerHTML = "";
      const T = r.frecuencia === "T", ver = (PROPIOS[k] ? r.version_motor : LAB.version_motor), vers = r.versiones || LAB.versiones;
      const hs = r.evaluacion.expansiva.horizontes.map(h => h.h), hv = $("arH").value;
      $("arH").innerHTML = hs.map(h => `<option value="${h}">${h} ${T ? (h > 1 ? "trimestres" : "trimestre") : (h > 1 ? "meses" : "mes")}</option>`).join(""); if (hs.includes(+hv)) $("arH").value = hv;
      const m = r.seleccion.modelo, ev = r.evaluacion[$("arV").value], M = r.muestra;
      const pub = r.estado_publicacion === "último válido" ? ` Se muestra el último modelo válido, calculado el ${r.calculado}: la corrida del ${r.fallo.fecha} falló (${r.fallo.motivos.join("; ")}).` : "";
      const origen = PROPIOS[k] ? " Resultado importado: íntegro (su huella coincide con su contenido) pero no autenticado; la huella detecta cambios, no certifica quién lo calculó." : "";
      $("arMeta").textContent = `Motor ${ver} · statsmodels ${vers.statsmodels} · Python ${vers.python} · calculado el ${r.calculado || LAB.generado}${PROPIOS[k] ? " fuera de la plataforma" : ""}.${origen}${pub} Muestra ${M.desde} a ${M.hasta} (${M.n} observaciones${M.faltantes ? ", " + M.faltantes + " faltantes tratados como no observados, sin imputar" : ""}), en ${r.transformacion === "log" ? "logaritmo" : "nivel"}${r.regla_trimestral ? "; trimestral con la regla " + r.regla_trimestral : ""}.`;
      $("arVig").textContent = "Verificando los insumos contra los datos publicados…";
      vigencia(r, ver).then(v => { VIG[k] = v.estado; if ($("arS").value === k) { $("arVig").textContent = (v.estado === "vigente" ? "Vigente. " : v.estado === "obsoleto" ? "Desactualizado. " : "") + v.texto; $("arVig").dataset.estado = v.estado; } });
      const lb = r.diagnostico.ljung_box, lbC = lb.filter(z => z.estado === "calculado"), lbU = lbC[lbC.length - 1];
      const fila = ev.horizontes.find(h => h.h === +$("arH").value) || ev.horizontes[0], ci = fila.comparaciones.ingenuo, dmi = ci.dm || {};
      const veredicto = dmi.estado !== "calculado" ? "No calculable" : dmi.p < 0.05 ? (ci.rmse_modelo < ci.rmse_referencia ? "Mejor" : "Peor") : "Sin diferencia significativa";
      $("arTiles").innerHTML = [tile(r.seleccion.tipo === "manual" ? "Modelo indicado" : "Modelo elegido por AIC", nomMod(m), r.seleccion.tipo === "manual" ? "Orden manual" : r.seleccion.coinciden ? "El BIC elige el mismo" : "El BIC elige " + nomMod(r.seleccion.mejor_bic), true),
        tile("Residuos (Ljung-Box" + (lbU ? ", " + lbU.rezagos + " rezagos, " + lbU.gl + " g.l." : "") + ")", lbU ? "p = " + pctxt(lbU.p) : "No calculable", lbU ? (lbU.p < 0.05 ? "Queda autocorrelación sin explicar" : "Sin autocorrelación detectable") : (lb[0] && lb[0].motivo) || ""),
        tile("Contra el ingenuo a " + fila.h + (T ? " trim." : " mes" + (fila.h > 1 ? "es" : "")), veredicto, ci.n ? "RMSE " + nf(ci.rmse_modelo, 3) + " contra " + nf(ci.rmse_referencia, 3) + " en " + ci.n + " pronósticos comunes; " + (dmi.estado === "calculado" ? "Diebold-Mariano p = " + pctxt(dmi.p) : dmi.causa) : (dmi.causa || "sin pronósticos comunes")),
        tile("Próximo período", nf(r.pronostico.media[0], 2), "Entre " + nf(r.pronostico.inf95[0], 2) + " y " + nf(r.pronostico.sup95[0], 2) + " con 95% de probabilidad (" + r.pronostico.periodos[0] + ")")].join("");
      const H = r.historia, P = r.pronostico, labs = H.periodos.concat(P.periodos), nH = H.periodos.length, pad = a => Array(nH).fill(null).concat(a);
      chart("arC1", { type: "line", data: { labels: labs, datasets: [ds("Observado", H.valores.concat(P.media.map(() => null)), 0, { pointRadius: 0 }), ds("Pronóstico", pad(P.media).map((v, i) => (i === nH - 1 ? H.valores[nH - 1] : v)), 1, { borderDash: [5, 4], pointRadius: 0 }),
        ds("95% inferior", pad(P.inf95), 2, { pointRadius: 0, borderWidth: 1, borderDash: [2, 3] }), ds("95% superior", pad(P.sup95), 2, { pointRadius: 0, borderWidth: 1, borderDash: [2, 3] }),
        ds("80% inferior", pad(P.inf80), 3, { pointRadius: 0, borderWidth: 1 }), ds("80% superior", pad(P.sup80), 3, { pointRadius: 0, borderWidth: 1 })] }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: r.unidad } } } } });
      $("arN1").textContent = (P.nota ? "El pronóstico es la " + P.nota + ". " : "") + "Los intervalos suponen que el modelo es correcto y no incluyen la incertidumbre de la elección del modelo ni de los parámetros. No es un pronóstico profesional: es un modelo estadístico univariado.";
      const barras = (id, v, nom) => window.ECO_GRAF.correlograma(id, v, r.banda, nom);
      barras("arC2", r.acf, "ACF"); barras("arC3", r.pacf, "PACF");
      $("arSel").tBodies[0].innerHTML = r.seleccion.top.map(z => `<tr${nomMod(z) === nomMod(m) ? ' style="font-weight:700"' : ""}><td style="text-align:left">${esc(nomMod(z))}</td><td>${nf(z.aic, 1)}</td><td>${nf(z.bic, 1)}</td></tr>`).join("");
      const df = r.seleccion.diferencias || {};
      $("arSelN").textContent = r.seleccion.tipo === "manual" ? "Orden indicado en la especificación; no hubo búsqueda." : `Se ajustaron ${r.seleccion.ajustes} modelos${r.seleccion.no_convergieron ? " (" + r.seleccion.no_convergieron + " no convergieron o no eran estacionarios e invertibles y se descartaron)" : ""}. El orden de diferenciación se fija antes de comparar, porque el AIC no es comparable entre distintos órdenes: d = ${df.d} (ADF p = ${pctxt(df.adf_p_nivel)}, KPSS p = ${pctxt(df.kpss_p_nivel)})${r.estacional ? ", D = " + df.D + (df.acf_estacional != null ? " (autocorrelación estacional " + nf(df.acf_estacional, 2) + ")" : "") : ""}.`;
      $("arPar").tBodies[0].innerHTML = r.modelo.parametros.map(p => `<tr><td style="text-align:left">${esc(p.nombre)}</td><td>${nf(p.valor, 4)}</td><td>${p.ee == null ? "–" : nf(p.ee, 4)}</td><td>${pctxt(p.p)}</td></tr>`).join("");
      $("arDiag").innerHTML = `<p class="note">Ljung-Box sobre los residuos de innovación (se descartan los primeros ${r.diagnostico.residuos_descartados}, d + D·s), con grados de libertad = rezagos − (p + q + P + Q): ${esc(lb.map(z => z.estado === "calculado" ? z.rezagos + " rezagos, " + z.gl + " g.l., p = " + pctxt(z.p) : z.rezagos + " rezagos, no calculable (" + z.motivo + ")").join("; "))}. Jarque-Bera p = ${pctxt(r.diagnostico.jarque_bera.p)}${r.diagnostico.jarque_bera.p < 0.05 ? " (los residuos no son normales: los intervalos pueden quedar cortos)" : ""}. Log-verosimilitud ${nf(r.modelo.loglik, 1)}.</p>`;
      const dmT = c => !c.dm ? "–" : c.dm.estado === "calculado" ? pctxt(c.dm.p) + (c.dm.hln ? "" : "*") : "n/c";
      $("arBt").tBodies[0].innerHTML = ev.horizontes.map(h => { const a = h.comparaciones.ingenuo, b = h.comparaciones.estacional; return `<tr><td>${h.h}</td><td>${a.n}</td><td>${a.n ? nf(a.rmse_modelo, 4) : "–"}</td><td>${a.n ? nf(a.rmse_referencia, 4) : "–"}</td><td>${dmT(a)}</td><td>${b.n}</td><td>${b.n ? nf(b.rmse_modelo, 4) : "–"}</td><td>${b.n ? nf(b.rmse_referencia, 4) : "–"}</td><td>${dmT(b)}</td></tr>`; }).join("");
      const est = fila.por_estado || {}, niv = ci.rmse_modelo_nivel != null ? ` En la escala original, a ${fila.h} ${T ? "trimestre(s)" : "mes(es)"}: RMSE ${nf(ci.rmse_modelo_nivel, 3)} del modelo contra ${nf(ci.rmse_referencia_nivel, 3)} del ingenuo.` : "";
      $("arBtN").textContent = `${r.evaluacion.tipo.charAt(0).toUpperCase() + r.evaluacion.tipo.slice(1)}. El orden (${nomMod(r.evaluacion.orden_fijo)}) se eligió con datos hasta ${r.evaluacion.orden_fijo.elegido_hasta}, antes del período evaluado, y los parámetros se reestiman en cada origen sin usar nada posterior${$("arV").value === "movil" ? ", con una ventana móvil de " + ev.ventana + " períodos" : ""}. ${ev.origenes} orígenes; a este horizonte: ${est.ok || 0} pronósticos válidos, ${est["fallo de ajuste"] || 0} con fallo de ajuste y ${est["objetivo faltante"] || 0} sin dato observado. Cada referencia se compara en su muestra común. Diebold-Mariano con varianza HAC de Bartlett sobre el calendario de orígenes (ancho h − 1); la corrección de Harvey, Leybourne y Newbold se aplica solo con orígenes consecutivos (* = sin corrección por huecos; n/c = no calculable). Errores en ${r.evaluacion.escala}.${niv}`;
    }
    const bajar = (nombre, txt, tipo) => { const url = URL.createObjectURL(new Blob([txt], { type: tipo })), a = document.createElement("a"); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500); };
    $("arCod").addEventListener("click", () => { const r = todos()[$("arS").value]; if (r) bajar("arima_" + String(r.serie).replace(/[^\w-]+/g, "_") + ".py", r.codigo, "text/x-python"); });
    $("arCsv").addEventListener("click", () => {
      const r = todos()[$("arS").value]; if (!r) return;
      const filas = []; for (const v of ["expansiva", "movil"]) for (const g of r.evaluacion[v].registros || []) filas.push([v].concat(g.map(x => x == null ? "" : x)).join(","));
      bajar("evaluacion_" + String(r.serie).replace(/[^\w-]+/g, "_") + ".csv", "# huella de insumos " + r.huella_insumos + "; escala " + r.evaluacion.escala + "\nventana," + r.evaluacion.columnas_registros.join(",") + "\n" + filas.join("\n") + "\n", "text/csv");
    });
    ["arS", "arH", "arV"].forEach(id => $(id).addEventListener("change", arRun));

    /* ---------- Modelo propio (punto 97) ---------- */
    const msgAp = (t, cls) => { $("apMsg").innerHTML = `<p class="msg ${cls || ""}">${t}</p>`; };
    function especPropia() {
      const fx = $("apFx").value.trim(), sel = $("apSel").value, nums = t => t.trim() === "" ? null : t.split(",").map(x => Number(x.trim()));
      const sp = { version: "arima-spec-v1", transformacion: $("apTr").value, estacional: $("apEst").checked, seleccion: sel, tendencia: $("apTend").value, horizonte: Number($("apH").value) };
      if (fx) sp.formula = fx; else sp.serie = $("apSerie").value;
      if ($("apFrec").value) sp.frecuencia = $("apFrec").value;
      if ($("apDesde").value) sp.desde = $("apDesde").value;
      if ($("apHasta").value) sp.hasta = $("apHasta").value;
      if ($("apNa").checked) sp.faltantes = "kalman";
      if (sel === "manual") { sp.orden = nums($("apPdq").value); const e = nums($("apPdqE").value); if (e) sp.orden_estacional = e; }
      return sp;
    }
    function validarPropia(sp) {
      const err = [];
      const { id, s } = E.insumoModelo(sp, SRC(), window.ECO_CAT), T = s.f === "T", per = T ? 4 : 12;
      const pos = SRC().idx.map((t, i) => i).filter(i => !T || SRC().idx[i] % 12 % 3 === 2), ok = i => s.v[i] != null && Number.isFinite(s.v[i]);
      const a = pos.findIndex(ok); let b = pos.length - 1; while (b >= 0 && !ok(pos[b])) b--;
      const tramo = a < 0 ? [] : pos.slice(a, b + 1), n = tramo.filter(ok).length, falt = tramo.length - n, minimo = Math.max(30, 3 * per + 12);
      if (n < minimo) err.push(`muestra insuficiente: ${n} observaciones (mínimo ${minimo})`);
      if (falt && sp.faltantes !== "kalman") err.push(`la serie tiene ${falt} faltantes interiores y no se declaró cómo tratarlos`);
      if (sp.transformacion === "log" && tramo.some(i => ok(i) && s.v[i] <= 0)) err.push("logaritmo de valores no positivos");
      if (sp.seleccion === "manual") {
        const o = sp.orden || [];
        if (o.length !== 3 || o.some(x => !Number.isInteger(x) || x < 0) || o[0] > 6 || o[2] > 6 || o[1] > 2) err.push("orden (p, d, q) inválido: tres enteros, p y q hasta 6 y d hasta 2");
        if (sp.orden_estacional && (sp.orden_estacional.length !== 3 || sp.orden_estacional.some(x => !Number.isInteger(x) || x < 0 || x > 2))) err.push("orden estacional (P, D, Q) inválido: tres enteros de 0 a 2");
      }
      if (!Number.isInteger(sp.horizonte) || sp.horizonte < 1 || sp.horizonte > 36) err.push("el horizonte va de 1 a 36 períodos");
      return { err, id, s, n, falt, T };
    }
    async function armarPropia() {
      const sp = especPropia(), v = validarPropia(sp);
      if (v.err.length) throw new Error(v.err.join("; "));
      sp.huella_insumos_esperada = await sha32(E.textoInsumos(v.id, v.s, SRC().idx, sp, (LAB && LAB.version_motor) || ""));
      sp.datos = (window.ECO_MANIF || {}).id || null; sp.nombre = sp.formula || v.s.n; sp.creada = new Date().toISOString().slice(0, 16);
      return { sp, v };
    }
    $("apVal").addEventListener("click", async () => {
      try {
        let sp, v; try { ({ sp, v } = await armarPropia()); } catch (e) { msgAp("No se puede estimar: " + esc(e.message) + ".", "warn"); return; }
        const nom = "especificacion_" + (sp.serie || "formula").replace(/[^\w-]+/g, "_") + ".json";
        bajar(nom, JSON.stringify(sp, null, 1), "application/json");
        msgAp(`Especificación lista (${v.n} observaciones${v.falt ? ", " + v.falt + " faltantes como no observados" : ""}${v.T ? ", trimestral" : ""}). Estimala con <code>python motor/estimar.py ${esc(nom)}</code> y cargá acá el resultado.`);
      } catch (e) { msgAp("No se puede estimar: " + esc(e.message), "warn"); }
    });
    $("apRes").addEventListener("change", async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        if (f.size > E.LIMITES_RESULTADO.bytes) throw new Error("el archivo supera el tamaño máximo (5 MB)");
        const r = E.revisarJSON(await f.text()), mot = await E.verificarContrato(r, "arima", true);
        if (mot.length) throw new Error("el resultado no pasa la validación: " + mot.slice(0, 6).join("; ") + (mot.length > 6 ? " (y " + (mot.length - 6) + " más)" : ""));
        if (typeof r.version_motor !== "string") throw new Error("el archivo no trae la versión del motor");
        const k = "propio:" + (r.id || r.serie); PROPIOS[k] = r; VAL[k] = []; arInit(); $("arS").value = k; await arRun();
        const v = await vigencia(r, r.version_motor);
        const rg = A.guardarEnRegistro ? await A.guardarEnRegistro("arima", r, "importado") : null;
        msgAp("Resultado cargado: " + esc(v.texto) + (rg ? " Guardado en el registro (Observatorio → Informes)." : ""), v.estado === "vigente" ? "" : "warn");
      } catch (e) { msgAp("No se pudo cargar: " + esc(e.message), "warn"); }
      ev.target.value = "";
    });
    // Revisión 12, punto 110: estimación directa con el motor local (misma especificación que la línea de comandos)
    E.widgetMotorLocal($("apSrv"));
    let apCtl = null;
    $("apLoc").addEventListener("click", async () => {
      let sp; try { ({ sp } = await armarPropia()); } catch (e) { msgAp("No se puede estimar: " + esc(e.message) + ".", "warn"); return; }
      apCtl = new AbortController(); $("apCan").hidden = false; $("apLoc").disabled = true;
      try {
        const { resultado: r, vigencia: vg } = await E.motorLocal.estimar("arima", sp, { senal: apCtl.signal, progreso: t => msgAp("Motor local: " + esc(t) + "…") });
        const k = "propio:" + (r.id || r.serie); PROPIOS[k] = r; VAL[k] = []; arInit(); $("arS").value = k; await arRun();
        const rg = A.guardarEnRegistro ? await A.guardarEnRegistro("arima", r, "Python en tu computadora") : null;
        msgAp("Estimado con Python en tu computadora" + (r.desde_cache ? " (desde la caché)" : "") + ". " + esc(vg.texto) + (rg ? " Guardado en el registro (Observatorio → Informes)." : ""));
      } catch (e) { msgAp((e.message === "cancelado" ? "Estimación cancelada." : "No se pudo estimar con Python en tu computadora: " + esc(e.message) + ".") + " Si había un resultado válido, se conserva. También podés usar la línea de comandos.", "warn"); }
      finally { $("apCan").hidden = true; $("apLoc").disabled = false; apCtl = null; }
    });
    $("apCan").addEventListener("click", () => { if (apCtl) apCtl.abort(); });
    Object.assign(A.ECOR, { ari: arRun }); Object.assign(A.ECOB, { ari: "ecoAri" });
    if (A.route) A.route();
  };

  /* ======================================================================================================================
     cointegracion · Johansen y VECM · antes app10.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.cointegracion = function () {
    // Cointegración de Johansen y VECM (revisión 09, punto 98). Muestra los resultados del motor Python (motor/cointegracion.py),
    // verifica la huella combinada de los insumos contra los datos publicados y no reestima nada en el navegador.
    // Revisión 12, punto 109: VECM configurable (2 a 4 variables) estimado por el motor local o por la línea de comandos.
    const A = window.APP, { E, $, nf, esc, chart, ds } = A, CO = window.ECO_COINT;
    const tile = (l, v, d, key) => A.tile(esc(l), esc(v), esc(d || ""), key);
    let SRc = null;
    const SRC = () => SRc || (SRc = E.buildSeries(window.ECO_DATA, window.ECO_CAT));
    const pctxt = p => p == null ? "–" : p < 0.001 ? "<0,001" : nf(p, 3);
    async function sha32(t) { if (!(window.crypto && crypto.subtle)) throw new Error("este navegador no permite calcular huellas en esta página"); const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32); }
    const esp = v => v == null ? "" : typeof v === "boolean" ? (v ? 1 : 0) : Array.isArray(v) ? v.join(",") : v;
    function ciInit() {
      if (!CO) { $("ciConc").innerHTML = '<span class="msg warn">No están los resultados de cointegración (cointegracion_resultados.js).</span>'; return false; }
      if (!$("ciS").options.length || $("ciS").options.length !== Object.keys(CO.modelos).length + Object.keys(PROPIOS).length) {
        const v = $("ciS").value;
        $("ciS").innerHTML = Object.keys(CO.modelos).map(k => `<option value="${esc(k)}">${esc(CO.modelos[k].nombre)}</option>`).join("") + Object.keys(PROPIOS).map(k => `<option value="${esc(k)}">Propio: ${esc(PROPIOS[k].nombre)}</option>`).join("");
        if (v) $("ciS").value = v;
      }
      return true;
    }
    const PROPIOS = {};
    const modelo = k => (CO && CO.modelos[k]) || PROPIOS[k];
    const verificar = (k, m) => E.vigenciaVecm(m, SRC(), window.ECO_CAT, CO);  // compartida con los informes (core6)
    const ocultar = si => Array.from($("ciTiles").parentElement.children).forEach(c => { if (c.id !== "ciConc") c.style.display = si ? "none" : ""; });
    const VAL = {};  // revisión 11, punto 115: cada resultado se valida contra su contrato antes de mostrarse
    async function ciRun() {
      E.invalidarNativo?.("ecoCoi");
      if (!ciInit()) return;
      const k = $("ciS").value, m = modelo(k);
      if (!m || !m.rango) { $("ciConc").textContent = "Este ejemplo no tiene un resultado válido publicado."; return; }
      if (!(k in VAL)) { try { VAL[k] = await E.verificarContrato(m, "vecm", true); } catch (e) { VAL[k] = ["no se pudo verificar: " + e.message]; } }
      if ($("ciS").value !== k) return;
      if (VAL[k].length) {
        ocultar(true); $("ciMeta").textContent = ""; $("ciVig").textContent = "";
        $("ciConc").innerHTML = '<span class="msg warn">Este resultado no se muestra porque no cumple su contrato: ' + VAL[k].slice(0, 5).map(esc).join("; ") + ".</span>"; return;
      }
      E.capturarNativo?.("ecoCoi","vecm",m);
      ocultar(false);
      const V = m.variables.map(v => v.serie), vv = $("ciV").value, vi = $("ciI").value;
      $("ciV").innerHTML = m.variables.map(v => `<option value="${esc(v.serie)}">${esc(v.nombre)}</option>`).join(""); if (V.includes(vv)) $("ciV").value = vv;
      $("ciI").innerHTML = m.variables.map(v => `<option value="${esc(v.serie)}">${esc(v.nombre)}</option>`).join(""); if (V.includes(vi)) $("ciI").value = vi;
      const pub = m.estado_publicacion === "último válido" ? ` Se muestra el último resultado válido: la corrida del ${m.fallo.fecha} falló (${m.fallo.motivos.join("; ")}).` : "";
      $("ciMeta").textContent = (PROPIOS[k] ? "Resultado propio (Python en tu computadora o importado: íntegro, no autenticado). " + (m.justificacion ? "Justificación declarada: " + m.justificacion + ". " : "") : "") + `Cointegración ${CO.version} · statsmodels ${m.versiones.statsmodels} · Python ${m.versiones.python} · calculado el ${m.calculado}.${pub} Muestra común continua ${m.muestra.desde} a ${m.muestra.hasta} (${m.muestra.n} períodos). ${m.deterministico.charAt(0).toUpperCase() + m.deterministico.slice(1)}.`;
      $("ciVig").textContent = "Verificando los insumos…"; verificar(k, m).then(v => { if ($("ciS").value === k) $("ciVig").textContent = v.texto; });
      const R = m.rango, sens = R.sensibilidad_rezagos || {};
      $("ciTiles").innerHTML = [tile("Rango (traza al 5%)", String(R.traza_5), R.coinciden ? "El máximo autovalor da el mismo" : "El máximo autovalor da " + R.max_autovalor_5, true),
        tile("Rezagos del VECM", String(m.rezagos.k_ar_diff), "Por " + m.rezagos.criterio + " (BIC " + m.rezagos.bic + ", HQ " + m.rezagos.hqic + ")"),
        tile("Robustez a los rezagos", R.robusto ? "Mismo rango" : "Cambia el rango", Object.entries(sens).map(([c, x]) => c + " " + x.k_ar_diff + " → " + x.rango_traza).join(" · ")),
        tile("Diagnóstico de residuos", m.diagnostico ? "p = " + pctxt(m.diagnostico.blancura.p) : "–", m.diagnostico ? "Blancura (Portmanteau, " + m.diagnostico.blancura.rezagos + " rezagos); normalidad p = " + pctxt(m.diagnostico.normalidad.p) : "Sin VECM")].join("");
      const ori = m.orientacion || {};
      $("ciAvisos").innerHTML = (ori.tipo === "exploratorio" ? `<p class="msg warn"><b>Resultado exploratorio.</b> ${esc(ori.texto)}</p>` : "") + (m.avisos || []).map(a => `<p class="msg warn">${esc(a)}</p>`).join("");
      $("ciRango").tBodies[0].innerHTML = R.tabla.map(f => `<tr><td>r ≤ ${f.r0}</td><td>${nf(f.traza, 2)}</td><td>${nf(f.traza_crit[1], 2)}</td><td>${nf(f.max_autovalor, 2)}</td><td>${nf(f.max_crit[1], 2)}</td></tr>`).join("");
      const alt = m.alternativa_experimental;
      $("ciRangoN").textContent = "Resultado estándar: valores críticos tabulados del 95% (" + m.deterministico + "). Se rechaza la hipótesis nula cuando el estadístico supera el valor crítico." + (R.robusto ? "" : " El rango cambia con el número de rezagos: la conclusión no es robusta.") + (alt ? " Alternativa experimental, informada aparte: con valores críticos simulados para series sin deriva (" + alt.criticos.replicas + " réplicas, traza crítica " + nf(alt.criticos.traza, 2) + "), el rango sería " + alt.traza_5 + "." : "");
      $("ciInt").tBodies[0].innerHTML = m.variables.map(v => { const I = m.integracion[v.serie]; return `<tr><td style="text-align:left">${esc(v.nombre)}${v.transformacion === "log" ? " (log)" : ""}</td><td>${pctxt(I.niveles.adf_p)}</td><td>${pctxt(I.niveles.kpss_p)}</td><td>${pctxt(I.diferencias.adf_p)}</td><td style="text-align:left">${esc(I.lectura)}</td></tr>`; }).join("");
      $("ciConc").textContent = "Orientación: " + (ori.tipo || "–") + ". " + m.conclusion + " " + m.interpretacion;
      $("ciModelo").hidden = !m.modelo;
      if (!m.modelo) return;
      const M = m.modelo, r = M.beta[0].length;
      $("ciAB").tBodies[0].innerHTML = m.variables.map((v, i) => `<tr><td style="text-align:left">${esc(v.nombre)}</td><td>${M.beta[i].map(b => nf(b, 4)).join(" / ")}</td><td>${M.beta_ee[i].map(b => b ? nf(b, 4) : "–").join(" / ")}</td><td>${M.alpha[i].map(a => nf(a, 4)).join(" / ")}</td><td>${M.alpha_ee[i].map(a => nf(a, 4)).join(" / ")}</td></tr>`).join("");
      $("ciABN").textContent = `Relación${r > 1 ? "es" : ""} de largo plazo: ${M.relacion.join("; ")} (${M.normalizacion}). α mide cuánto corrige cada variable un desvío de esa relación por período: un α negativo y significativo en la variable normalizada indica que vuelve al equilibrio.`;
      const P = m.pronostico, h = P.historia, c = $("ciV").value, n = h.periodos.length, pad = a => Array(n).fill(null).concat(a);
      chart("ciC1", { type: "line", data: { labels: h.periodos.concat(P.periodos), datasets: [ds("Observado", h.series[c].concat(P.periodos.map(() => null)), 0, { pointRadius: 0 }), ds("Pronóstico", pad(P.series[c].media), 1, { borderDash: [5, 4], pointRadius: 0 }),
        ds("95% inferior", pad(P.series[c].inf95), 2, { pointRadius: 0, borderWidth: 1, borderDash: [2, 3] }), ds("95% superior", pad(P.series[c].sup95), 2, { pointRadius: 0, borderWidth: 1, borderDash: [2, 3] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } } } } });
      $("ciN1").textContent = P.nota;
      const I = m.impulso_respuesta, imp = $("ciI").value;
      chart("ciC2", { type: "line", data: { labels: Array.from({ length: I.periodos }, (_, i) => i), datasets: V.map((resp, j) => ds("Respuesta de " + resp, I.respuestas[resp + "←" + imp], j, { pointRadius: 0 })) }, options: { scales: { x: { title: { display: true, text: m.frecuencia === "T" ? "Trimestres" : "Meses" } } } } });
      $("ciIrfN").textContent = I.identificacion + " Es una descripción de la dinámica bajo esa identificación, no un efecto causal.";
    }
    $("ciCod").addEventListener("click", () => { const m = modelo($("ciS").value); if (!m) return; const url = URL.createObjectURL(new Blob([m.codigo], { type: "text/x-python" })), a = document.createElement("a"); a.href = url; a.download = "vecm_" + m.id + ".py"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500); });
    ["ciS", "ciV", "ciI"].forEach(id => $(id).addEventListener("change", ciRun));
    /* ---------- VECM propio (punto 109) ---------- */
    const cvMsg = (t, warn) => { $("vqMsg").innerHTML = t ? `<p class="msg${warn ? " warn" : ""}">${t}</p>` : ""; };
    function cvInit() {
      if ($("vqS1").options.length) return;
      const S = SRC().S, ks = Object.keys(S).filter(k => S[k].v && S[k].v.filter(v => v != null).length >= 40).sort((a, b) => String(S[a].n).localeCompare(String(S[b].n), "es"));
      const ops = ks.map(k => `<option value="${esc(k)}">${esc(S[k].n)}</option>`).join("");
      ["vqS1", "vqS2"].forEach((id, i) => { $(id).innerHTML = ops; $(id).value = ["ccl", "mep"][i]; });
      ["vqS3", "vqS4"].forEach(id => { $(id).innerHTML = '<option value="">—</option>' + ops; });
    }
    function cvEspec() {
      const vs = [1, 2, 3, 4].map(i => ({ serie: $("vqS" + i).value, transformacion: $("vqT" + i).value })).filter(v => v.serie);
      const ent = id => $(id).value === "" ? null : Number($(id).value);
      const sp = { version: "vecm-spec-v1", variables: vs, desde: $("vqDesde").value || null, hasta: $("vqHasta").value || null, frecuencia: $("vqFq").value || null,
                   rezagos: ent("vqRez"), rango: ent("vqRan"), deterministico: $("vqDet").value, horizonte: ent("vqH") || 12, justificacion: $("vqJus").value.trim() || null };
      const err = [];
      if (vs.length < 2) err.push("hacen falta al menos dos variables");
      if (new Set(vs.map(v => v.serie)).size !== vs.length) err.push("una variable aparece dos veces");
      if (sp.rezagos != null && !(Number.isInteger(sp.rezagos) && sp.rezagos >= 0 && sp.rezagos <= 12)) err.push("rezagos: entero de 0 a 12");
      if (sp.rango != null && !(Number.isInteger(sp.rango) && sp.rango >= 0 && sp.rango <= vs.length)) err.push("rango: entero de 0 a " + vs.length);
      if (!(Number.isInteger(sp.horizonte) && sp.horizonte >= 1 && sp.horizonte <= 36)) err.push("horizonte: de 1 a 36");
      if (sp.desde && sp.hasta && sp.desde > sp.hasta) err.push("las fechas están invertidas");
      if (sp.justificacion && (sp.justificacion.length < 20 || sp.justificacion.length > 600)) err.push("la justificación va de 20 a 600 caracteres");
      for (const v of vs) { try { E.insumoModelo(Object.assign({}, v, sp.frecuencia ? { frecuencia: sp.frecuencia } : {}), SRC(), window.ECO_CAT); } catch (e) { err.push(v.serie + ": " + e.message); } }
      if (err.length) throw new Error(err.join("; "));
      sp.datos = (window.ECO_MANIF || {}).id || null; sp.creada = new Date().toISOString().slice(0, 16);
      return sp;
    }
    async function cvMostrar(r, origen) {
      const mot = await E.verificarContrato(r, "vecm", true);
      if (mot.length) throw new Error("el resultado no pasa la validación: " + mot.slice(0, 4).join("; "));
      const k = "propio:" + r.id; PROPIOS[k] = r; VAL[k] = []; ciInit(); $("ciS").value = k; await ciRun();
      return k;
    }
    let cvCtl = null;
    $("vqLoc").addEventListener("click", async () => {
      cvInit(); let sp; try { sp = cvEspec(); } catch (e) { cvMsg("No se puede estimar: " + esc(e.message) + ".", true); return; }
      cvCtl = new AbortController(); $("vqCan").hidden = false; $("vqLoc").disabled = true;
      try {
        const { resultado: r, vigencia: vg } = await E.motorLocal.estimar("vecm", sp, { senal: cvCtl.signal, progreso: t => cvMsg("Motor local: " + esc(t) + "…") });
        await cvMostrar(r); if (A.guardarEnRegistro) await A.guardarEnRegistro("vecm", r, "Python en tu computadora"); cvMsg("Estimado con Python en tu computadora" + (r.desde_cache ? " (desde la caché)" : "") + ". Orientación: " + esc(r.orientacion.tipo) + ". " + esc(vg.texto));
      } catch (e) { cvMsg((e.message === "cancelado" ? "Estimación cancelada." : "No se pudo estimar con Python en tu computadora: " + esc(e.message) + ".") + " Si había un resultado válido, se conserva.", true); }
      finally { $("vqCan").hidden = true; $("vqLoc").disabled = false; cvCtl = null; }
    });
    $("vqCan").addEventListener("click", () => { if (cvCtl) cvCtl.abort(); });
    $("vqVal").addEventListener("click", () => {
      cvInit(); let sp; try { sp = cvEspec(); } catch (e) { cvMsg("No se puede estimar: " + esc(e.message) + ".", true); return; }
      const nom = "especificacion_vecm_" + sp.variables.map(v => v.serie).join("_").replace(/[^\w-]+/g, "_") + ".json";
      const url = URL.createObjectURL(new Blob([JSON.stringify(sp, null, 1)], { type: "application/json" })), a = document.createElement("a"); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
      cvMsg("Especificación lista. Estimala con <code>python motor/estimar_vecm.py " + esc(nom) + "</code> y cargá acá el resultado.");
    });
    $("vqRes").addEventListener("change", async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        if (f.size > E.LIMITES_RESULTADO.bytes) throw new Error("el archivo supera el tamaño máximo (5 MB)");
        const r = E.revisarJSON(await f.text()); await cvMostrar(r); if (A.guardarEnRegistro) await A.guardarEnRegistro("vecm", r, "importado");
        const v = await verificar(null, r); cvMsg("Resultado cargado: " + esc(v.texto), v.estado !== "vigente");
      } catch (e) { cvMsg("No se pudo cargar: " + esc(e.message), true); }
      ev.target.value = "";
    });
    $("vqBox").addEventListener("toggle", () => { if ($("vqBox").open) { cvInit(); if (!$("vqSrv").childElementCount) E.widgetMotorLocal($("vqSrv")); } });
    Object.assign(A.ECOR, { coi: ciRun }); Object.assign(A.ECOB, { coi: "ecoCoi" });
    if (A.route) A.route();
  };

  /* ======================================================================================================================
     regresores · regresores con transformación y rezagos propios, «Estimar» como acción principal · antes app16.js (secciones 1 y 2)
     ====================================================================================================================== */
  ETAPAS.regresores = function (c) {
    const { $, A, E, SR, esc } = c;
    /* ---------- 1. Regresión de series de tiempo: regresores con transformación y rezagos propios (UX-39, 155) ---------- */
    const TRS = [...$("tsXt").options].map(o => [o.value, o.textContent]);
    const spec = () => { try { return JSON.parse($("tsXspec").value || "{}") || {}; } catch (e) { return {}; } };
    const ponerSpec = s => { $("tsXspec").value = JSON.stringify(s); };
    function pintarRegs() {
      const sp = spec(), ch = [...$("tsX").querySelectorAll("input:checked")].map(i => i.value).filter(k => SR.S[k]);
      const defTr = (TRS.find(t => t[0] === $("tsXt").value) || ["", ""])[1], defL = $("tsL").value;
      $("tsRegs").innerHTML = ch.length ? ch.map(k => `<div class="rg" data-k="${esc(k)}"><b>${esc(SR.S[k].n)}</b>${SR.S[k].espec ? ' <span class="small mute">(ya transformada en el explorador: elegir otra transformación la aplica sobre ese resultado)</span>' : ""}<button class="btn alt" data-q aria-label="Quitar ${esc(SR.S[k].n)}">✕</button>
        <span class="rgc"><select data-tr aria-label="Transformación de ${esc(SR.S[k].n)}"><option value="">${esc(defTr)} (por defecto)</option>${TRS.map(([v, t]) => { const no = (v === "real" || v === "realda") && !E.deflactable(SR.S[k].u, SR.S[k].n).ok; return `<option value="${v}"${sp[k] && sp[k].tr === v ? " selected" : ""}${no ? ` disabled title="${esc(E.deflactable(SR.S[k].u, SR.S[k].n).motivo)}"` : ""}>${esc(t)}${no ? " · no aplica" : ""}</option>`; }).join("")}</select>
        <label class="small" style="display:flex;align-items:center;gap:4px;margin:0">Rezagos<input type="number" min="0" max="12" step="1" data-l value="${sp[k] && Number.isInteger(sp[k].L) ? sp[k].L : ""}" placeholder="${defL}" style="width:64px"></label></span></div>`).join("")
        : '<p class="small mute" style="margin:0">Sin regresores: agregá al menos uno.</p>';
    }
    const reestimar = () => $("tsX").dispatchEvent(new Event("change", { bubbles: true }));
    $("tsRegs").addEventListener("change", e => {
      const rg = e.target.closest(".rg"); if (!rg) return; const k = rg.dataset.k, sp = spec(), o = sp[k] || {};
      if (e.target.matches("[data-tr]")) { if (e.target.value) o.tr = e.target.value; else delete o.tr; }
      if (e.target.matches("[data-l]")) { const v = e.target.value.trim(); if (v === "") delete o.L; else o.L = Math.max(0, Math.min(12, Math.round(+v))); }
      if (Object.keys(o).length) sp[k] = o; else delete sp[k]; ponerSpec(sp); reestimar();
    });
    $("tsRegs").addEventListener("click", e => {
      const b = e.target.closest("[data-q]"); if (!b) return; const k = b.closest(".rg").dataset.k, sp = spec(); delete sp[k]; ponerSpec(sp);
      const i = $("tsX").querySelector(`input[value="${CSS.escape(k)}"]`); if (i) i.checked = false; reestimar(); pintarRegs();
    });
    const candidatos = () => [...$("tsX").querySelectorAll("input")].filter(i => !i.checked && i.value!==$("tsY").value && SR.S[i.value]).map(i => ({key:i.value,nombre:SR.S[i.value].n,unidad:SR.S[i.value].u,fuente:SR.S[i.value].src?.fuente,detalle:[SR.S[i.value].f==="T"?"Trimestral":"Mensual",SR.S[i.value].u,SR.S[i.value].src?.fuente].filter(Boolean).join(" · ")}));
    E.sugerencias($("tsAdd"),candidatos,x=>{const c=$("tsX").querySelector(`input[value="${CSS.escape(x.key)}"]`);if(c)c.checked=true;reestimar();pintarRegs();},{panel:$("tsAddRes")});
    for (const id of ["tsX", "tsPreset", "tsXt", "tsL"]) $(id).addEventListener(id === "tsL" ? "input" : "change", pintarRegs);
    const tsOrig = A.ECOR.ts; A.ECOR.ts = () => { pintarRegs(); tsOrig(); };
    pintarRegs();

    /* ---------- 2. Econometría: «Estimar» como acción principal (UX-40); los grupos por objetivo están en app14.js (UX-38) ---------- */
    // «Estimar» como acción principal: vuelve a correr la vista abierta con la especificación actual (UX-40)
    (() => {
      const box = $("ecoDesc"); if (!box || $("ecoEstimar")) return;
      box.insertAdjacentHTML("afterend", '<p style="margin:8px 0 14px"><button class="btn" id="ecoEstimar">Estimar</button> <span class="small mute">Las estimaciones también se actualizan al cambiar la especificación.</span></p>');
      $("ecoEstimar").addEventListener("click", () => { const k = $("ecoMenu").value; if (A.ECOR[k]) A.ECOR[k](); });
    })();

  };

  /* ======================================================================================================================
     flujo · integración, cointegración y causalidad en un mismo flujo · antes econometria_flujo.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.flujo = function () {
    /* econometria_flujo.js · v35 (Etapa 5): integración, cointegración y causalidad en un mismo flujo, con cualquier serie.
       Paso 1: orden de integración de cada variable (ADF con rezagos por AIC y KPSS, en niveles, primeras y segundas diferencias).
       Paso 2: cointegración (Engle y Granger, y Johansen con traza y máximo autovalor).
       Paso 3: causalidad de Granger (Toda y Yamamoto en niveles, válida con cualquier orden de integración, y la prueba F del VAR estacionario).
       Paso 4: modelo de corrección de error (VECM) cuando hay cointegración entre variables I(1).
       Paso 5: correlograma de los residuos. Todo se calcula en el navegador con series_pruebas.js, contrastado con statsmodels.
       También agrega la pestaña «Correlograma» a la regresión de series de tiempo. */
    (function () {
      "use strict";
      const A = window.APP, E = window.ECO, ST = window.ECO_ST;
      const host = document.getElementById("ecoCoi");
      if (!A || !E || !ST || !host) return;
      const { $, esc, nf, SR, chart, ds } = A, S = SR.S;
      const lab = t => E.lab(t), labQ = t => E.labQ ? E.labQ(t) : E.lab(t);
      const pTxt = p => p == null || !isFinite(p) ? "–" : p < 0.001 ? "<0,001" : nf(p, 3);
      const TR = { log: "Logaritmo", niv: "Nivel", dm: "Variación % mensual" };
      const CASOS = {
        guia: { n: "Caso guía: inflación y emisión monetaria", v: [["ipc", "log"], ["base", "log"]],
          d: "IPC nacional y base monetaria, ambos en logaritmo. La pregunta clásica: ¿la emisión anticipa a la inflación, la inflación a la emisión, o ninguna a la otra? El flujo primero mira el orden de integración de cada serie, después si comparten una tendencia de largo plazo y por último la causalidad en el sentido de Granger." },
        ccl: { n: "Dólares financieros: contado con liquidación y MEP", v: [["ccl", "log"], ["mep", "log"]], d: "Dos cotizaciones que deberían moverse juntas en el largo plazo: el caso típico de cointegración." },
        tci: { n: "Tipo de cambio mayorista e IPC", v: [["tc", "log"], ["ipc", "log"]], d: "Relación entre el dólar oficial y los precios, en niveles (logaritmos)." },
        m2i: { n: "M2 privado e IPC", v: [["m2p", "log"], ["ipc", "log"]], d: "El agregado monetario amplio y los precios, en logaritmos." }
      };

      // resultados del flujo: el mismo armado sirve para esta herramienta (prefijo cf) y para el constructor de modelos
      const plantilla = P => `
      <div>
        <div id="${P}Conc"></div>
        <div class="tiles" id="${P}Tiles"></div>
        <div class="card"><h3>Series del análisis</h3><p class="note" id="${P}SerN">Cada serie estandarizada (media 0 y desvío 1) para verlas juntas.</p><div class="cv sm"><canvas id="${P}C0"></canvas></div></div>
        <div class="card cfPaso"><h3>Paso 1 · Orden de integración</h3>
          <div class="scroll"><table class="stack" id="${P}Int"><thead><tr><th>Variable</th><th>ADF niveles (p)</th><th>KPSS niveles (p)</th><th>ADF 1.ª dif. (p)</th><th>KPSS 1.ª dif. (p)</th><th>ADF 2.ª dif. (p)</th><th>Orden</th></tr></thead><tbody></tbody></table></div>
          <p class="note">ADF: la hipótesis nula es raíz unitaria (p bajo: estacionaria). KPSS: la nula es estacionariedad (p bajo: no estacionaria). Rezagos del ADF elegidos por AIC y del KPSS por el método de Hobijn; valores p de MacKinnon. KPSS informa p entre 0,01 y 0,10: fuera de ese rango se muestra el extremo de la tabla.</p></div>
        <div class="card cfPaso"><h3>Paso 2 · Cointegración</h3><div id="${P}CoiN"></div>
          <div class="two"><div><h4 class="small">Engle y Granger</h4><div class="scroll"><table class="stack" id="${P}EG"><thead><tr><th>Relación</th><th>Estadístico</th><th>Crítico 5%</th><th>Valor p</th></tr></thead><tbody></tbody></table></div></div>
          <div><h4 class="small">Johansen</h4><div class="scroll"><table class="stack" id="${P}Jo"><thead><tr><th>Hipótesis nula</th><th>Traza</th><th>Crítico 5%</th><th>Máximo autovalor</th><th>Crítico 5%</th></tr></thead><tbody></tbody></table></div></div></div>
          <p class="note" id="${P}CoiNota"></p></div>
        <div class="card cfPaso"><h3>Paso 3 · Causalidad de Granger</h3><div id="${P}GrN"></div>
          <div class="scroll"><table class="stack" id="${P}Gr"><thead><tr><th>Hipótesis nula</th><th>Toda y Yamamoto: χ² (p)</th><th>VAR estacionario: F (p)</th><th>Lectura</th></tr></thead><tbody></tbody></table></div>
          <p class="note" id="${P}GrNota"></p></div>
        <div class="card cfPaso" id="${P}VecmCard"><h3>Paso 4 · Modelo de corrección de error (VECM)</h3><div id="${P}Vecm"></div></div>
        <div class="card cfPaso"><h3>Paso 5 · Correlograma de los residuos</h3>
          <div class="two"><label>Ecuación<select id="${P}ResV"></select></label><label>Rezagos del correlograma<input id="${P}ResL" type="number" min="4" max="36" value="18"></label></div>
          <div class="two"><div><h4 class="small">Autocorrelación (ACF)</h4><div class="cv sm"><canvas id="${P}C1"></canvas></div></div><div><h4 class="small">Autocorrelación parcial (PACF)</h4><div class="cv sm"><canvas id="${P}C2"></canvas></div></div></div>
          <p class="note" id="${P}LB"></p></div>
        <p class="note">Las pruebas replican statsmodels (adfuller, kpss, coint, coint_johansen, VAR y VECM) y se contrastan con él en cada actualización. La cointegración describe una relación de largo plazo y la causalidad de Granger dice si una serie ayuda a pronosticar a otra: ninguna de las dos identifica un efecto causal.</p>
      </div>`;

      /* ---------- armado de la vista ---------- */
      const bar = document.createElement("div");
      bar.className = "ecoModo"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Modo de cointegración");
      bar.innerHTML = '<span class="small mute">Trabajar con</span><button type="button" data-cm="flujo" aria-pressed="true">Cualquier serie: integración, cointegración y causalidad</button>' +
        '<button type="button" data-cm="pub" aria-pressed="false">Ejemplos publicados (Python)</button><p class="small mute" id="cfModoNota" style="margin:4px 0 0;flex-basis:100%"></p>';
      const caja = document.createElement("div"); caja.id = "ciFlujo"; caja.className = "grid";
      caja.innerHTML = `
      <div class="ctl">
        <label>Caso<select id="cfCaso">${Object.entries(CASOS).map(([k, c]) => `<option value="${k}">${esc(c.n)}</option>`).join("")}<option value="propio">Series propias</option></select></label>
        <div><b class="small">Variables (de 2 a 4)</b><div id="cfVars" class="regs"></div>
          <span class="pk" style="position:relative;display:block"><input type="search" id="cfAdd" placeholder="Agregar serie: buscar" aria-label="Agregar serie al análisis" autocomplete="off"><span class="gqres" id="cfAddRes" hidden style="top:44px"></span></span></div>
        <label>Términos determinísticos<select id="cfDet"><option value="co">Constante (recomendado)</option><option value="n">Ninguno</option><option value="lo">Constante y tendencia lineal</option></select></label>
        <label>Rezagos<select id="cfCrit"><option value="aic">Automático por AIC (recomendado)</option><option value="bic">Automático por BIC</option><option value="hqic">Automático por HQ</option><option value="fijo">Fijos</option></select></label>
        <label id="cfRezL" hidden>Rezagos en diferencias (VECM)<input id="cfRez" type="number" min="0" max="12" value="1"></label>
        <div class="two"><label>Desde<select id="cfDesde"></select></label><label>Hasta<select id="cfHasta"></select></label></div>
        <p class="small" style="margin:0"><button type="button" class="lnk" id="cfHist">Usar la historia empalmada de las series elegidas</button> <span class="mute" id="cfHistNota"></span></p>
        <p class="note" id="cfCasoTxt" style="margin:0"></p>
      </div>
      ${plantilla("cf")}`;
      host.prepend(caja); host.prepend(bar);
      const st = document.createElement("style");
      st.textContent = "#ecoCoi>#ciFlujo{grid-column:1/-1}#ecoCoi.modo-flujo>:not(#ciFlujo):not(.ecoModo){display:none}#ecoCoi:not(.modo-flujo)>#ciFlujo{display:none}" +
        ".cfPaso h4{margin:6px 0}.cfOrden{display:inline-block;padding:1px 8px;border-radius:10px;background:var(--panel);font-weight:600}.cfOrden.ok{background:rgba(25,135,84,.14)}.cfOrden.alerta{background:rgba(214,140,28,.18)}" +
        "#cfVars .rg{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;margin-bottom:6px}#cfVars .rg select{grid-column:1/-1}";
      document.head.appendChild(st);
      const NOTA = { flujo: "De 2 a 4 series de la misma frecuencia. Se calcula en el navegador: orden de integración, cointegración, causalidad de Granger y, si corresponde, el VECM.", pub: "Resultados versionados del motor Python (statsmodels) para especificaciones publicadas, con pronóstico e impulso-respuesta." };
      let modoAct = "flujo";
      function modo(m) {
        modoAct = m === "pub" ? "pub" : "flujo"; host.classList.toggle("modo-flujo", modoAct === "flujo");
        bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cm === modoAct))); $("cfModoNota").textContent = NOTA[modoAct];
        if (modoAct === "flujo") correr(); else origCoi && origCoi();
      }
      bar.addEventListener("click", e => { const b = e.target.closest("button[data-cm]"); if (b) modo(b.dataset.cm); });
      A.coiModo = modo;

      /* ---------- estado y controles ---------- */
      let vars = CASOS.guia.v.map(([k, tr]) => ({ k, tr }));
      const meses = () => SR.idx.slice();
      function llenarFechas() {
        const d = $("cfDesde"), h = $("cfHasta"), vd = d.value, vh = h.value, op = meses().map(t => `<option value="${t}">${esc(lab(t))}</option>`).join("");
        d.innerHTML = op; h.innerHTML = op; d.value = vd && [...d.options].some(o => o.value === vd) ? vd : d.options[0].value; h.value = vh && [...h.options].some(o => o.value === vh) ? vh : h.options[h.options.length - 1].value;
      }
      function pintarVars() {
        $("cfVars").innerHTML = vars.map((v, i) => `<div class="rg" data-i="${i}"><span class="small"><b>${i + 1}.</b> ${esc(S[v.k] ? S[v.k].n : v.k)}</span><button type="button" class="btn alt" data-q aria-label="Quitar ${esc(S[v.k] ? S[v.k].n : v.k)}" ${vars.length <= 2 ? "disabled" : ""}>✕</button><select data-tr aria-label="Transformación">${Object.entries(TR).map(([k, n]) => `<option value="${k}" ${k === v.tr ? "selected" : ""}>${n}</option>`).join("")}</select></div>`).join("");
        $("cfAdd").disabled = vars.length >= 4; $("cfAdd").placeholder = vars.length >= 4 ? "Máximo 4 series" : "Agregar serie: buscar";
      }
      $("cfVars").addEventListener("change", e => { const rg = e.target.closest(".rg"); if (rg && e.target.matches("[data-tr]")) { vars[+rg.dataset.i].tr = e.target.value; $("cfCaso").value = "propio"; correr(); } });
      $("cfVars").addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (!b || vars.length <= 2) return; vars.splice(+b.closest(".rg").dataset.i, 1); $("cfCaso").value = "propio"; pintarVars(); correr(); });
      const frec = k => (S[k] && S[k].f) || "M";
      const candidatos = () => Object.keys(S).filter(k => !vars.some(v => v.k === k) && S[k] && !S[k].csv && frec(k) === frec(vars[0].k) && (S[k].v || []).some(v => v != null))
        .map(k => ({ key: k, nombre: S[k].n, unidad: S[k].u, detalle: [frec(k) === "T" ? "Trimestral" : "Mensual", S[k].u, S[k].src && S[k].src.fuente].filter(Boolean).join(" · ") }));
      if (E.sugerencias) E.sugerencias($("cfAdd"), candidatos, x => { if (vars.length >= 4) return; vars.push({ k: x.key, tr: (S[x.key].u || "").includes("%") ? "niv" : "log" }); $("cfCaso").value = "propio"; $("cfAdd").value = ""; pintarVars(); correr(); }, { panel: $("cfAddRes") });
      $("cfCaso").addEventListener("change", () => { const c = CASOS[$("cfCaso").value]; if (c) { vars = c.v.filter(([k]) => S[k]).map(([k, tr]) => ({ k, tr })); pintarVars(); } correr(); });
      $("cfCrit").addEventListener("change", () => { $("cfRezL").hidden = $("cfCrit").value !== "fijo"; correr(); });
      ["cfDet", "cfRez", "cfDesde", "cfHasta"].forEach(id => $(id).addEventListener("change", correr));
      $("cfResV").addEventListener("change", () => ultimo && correlograma(ultimo)); $("cfResL").addEventListener("change", () => ultimo && correlograma(ultimo));
      $("cfHist").addEventListener("click", async () => {
        const nota = $("cfHistNota"); if (!A.historiaLarga) { nota.textContent = "No disponible."; return; }
        nota.textContent = "Cargando…"; const hs = await Promise.all(vars.map(v => A.historiaLarga(v.k).catch(() => null)));
        llenarFechas(); const ini = vars.map(v => SR.idx[S[v.k].v.findIndex(x => x != null)]).filter(Number.isFinite), t0 = Math.max(...ini);
        if ([...$("cfDesde").options].some(o => +o.value === t0)) $("cfDesde").value = t0;
        const con = vars.filter((v, i) => hs[i]); nota.textContent = (con.length ? con.map(v => S[v.k].n + " desde " + lab(S[v.k].hist.desde)).join("; ") + ". " : "Ninguna serie tiene historia empalmada. ") + "La muestra usa el período común.";
        correr();
      });
      window.addEventListener("eco:malla", () => llenarFechas());

      /* ---------- cálculo ---------- */
      function datos() {
        if (vars.length < 2) throw Error("Hacen falta al menos dos series.");
        const fs = new Set(vars.map(v => frec(v.k))); if (fs.size > 1) throw Error("Las series tienen distinta frecuencia: elegí series de la misma frecuencia.");
        const f = [...fs][0], d0 = +$("cfDesde").value, d1 = +$("cfHasta").value;
        // v80 (auditoría visual V01): la positividad para el logaritmo se comprueba en la muestra que usa el método, no en toda la historia.
        // La muestra se arma con los datos disponibles (en logaritmo, con el nivel); si adentro hay un valor negativo o cero se informa la serie y la primera fecha, sin reemplazar el valor.
        const cols = vars.map(v => { const s = S[v.k]; if (!s) throw Error("Serie no disponible: " + v.k); return v.tr === "log" ? s.v : E.tfSerie(s, v.tr); });
        const ok = SR.idx.map((t, i) => t >= d0 && t <= d1 && (f !== "T" || t % 3 === 2) && cols.every(c => c[i] != null && isFinite(c[i])));
        let best = [0, -1], s0 = null; for (let i = 0; i <= ok.length; i++) { if (i < ok.length && ok[i]) { if (s0 == null) s0 = i; } else if (s0 != null) { const largo = best[1] - best[0] + 1; if (i - s0 > largo) best = [s0, i - 1]; s0 = null; } }
        const filas = []; for (let i = best[0]; i <= best[1]; i++) if (ok[i]) filas.push(i);
        vars.forEach((v, j) => { if (v.tr !== "log") return; const i = filas.find(i => !(cols[j][i] > 0)); if (i != null) throw Error(`${S[v.k].n}: tiene un valor negativo o cero en ${(f === "T" ? labQ : lab)(SR.idx[i])}, dentro de la muestra elegida, y no admite logaritmo. Elegí otra transformación o empezá la muestra después de esa fecha.`); });
        vars.forEach((v, j) => { if (v.tr === "log") cols[j] = cols[j].map(x => x > 0 ? Math.log(x) : null); });
        const minimo = f === "T" ? 40 : 60; if (filas.length < minimo) throw Error(`La muestra común continua tiene ${filas.length} períodos y hacen falta al menos ${minimo}: ampliá el rango o usá la historia empalmada.`);
        const conDato = ok.filter(Boolean).length;
        return { f, Y: filas.map(i => cols.map(c => c[i])), t: filas.map(i => SR.idx[i]), nombres: vars.map(v => S[v.k].n + (v.tr === "log" ? " (log)" : v.tr === "dm" ? " (var. % mensual)" : "")), cortos: vars.map(v => S[v.k].n), conDato };
      }
      function analizar(D, op = {}) {
        const det = op.det || $("cfDet").value, K = D.Y[0].length, T = D.Y.length, s = D.f === "T" ? 4 : 12;
        const col = j => D.Y.map(r => r[j]);
        const integ = D.nombres.map((n, j) => { try { return ST.integracion(col(j)); } catch (e) { return { clase: "sin dato", lectura: e.message, d: null, err: e.message }; } });
        const maxl = Math.max(1, Math.min(s === 12 ? 12 : 8, Math.floor(T / 10))), vs = ST.vecmSelectOrder(D.Y, maxl, det);
        const crit = op.crit || $("cfCrit").value, kAr = crit === "fijo" ? Math.max(0, Math.min(12, Math.round(+(op.rez != null ? op.rez : $("cfRez").value) || 0))) : vs.sel[crit];
        const detOrder = det === "n" ? -1 : det === "lo" ? 1 : 0, jo = ST.johansen(D.Y, detOrder, kAr), rg = ST.rango(jo);
        const egTrend = det === "lo" ? "ct" : "c", eg = []; // cada variable como dependiente de las demás
        for (let j = 0; j < K; j++) { try { eg.push({ j, r: ST.coint(col(j), D.Y.map(r => r.filter((_, c) => c !== j)), { trend: egTrend }) }); } catch (e) { eg.push({ j, err: e.message }); } }
        const clases = integ.map(x => x.clase), todasI1 = clases.every(c => c === "I(1)"), ds_ = integ.map(x => x.d), conocidos = ds_.filter(d => d != null);
        const dmax = Math.max(1, ...(conocidos.length ? conocidos : [1]), ds_.some(d => d == null) ? 2 : 0);
        const r = rg.traza, hayVecm = todasI1 && r >= 1 && r <= K - 1;
        // causalidad: Toda y Yamamoto en niveles (p = kAr + 1 rezagos, más dmax) y prueba F en el VAR estacionario (cada serie diferenciada según su orden)
        const pLev = kAr + 1, dEst = ds_.map(d => d == null ? 1 : Math.min(d, 2)), dmx = Math.max(...dEst);
        const Yest = []; for (let t = dmx; t < T; t++) Yest.push(dEst.map((d, j) => d === 0 ? D.Y[t][j] : d === 1 ? D.Y[t][j] - D.Y[t - 1][j] : D.Y[t][j] - 2 * D.Y[t - 1][j] + D.Y[t - 2][j]));
        const pEst = dEst.every(d => d === 0) ? pLev : Math.max(1, kAr), trendV = det === "lo" ? "ct" : det === "n" ? "n" : "c";
        const gr = []; for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) if (i !== j) {
          let ty = null, fv = null; try { ty = ST.todaYamamoto(D.Y, pLev, dmax, i, j, trendV === "n" ? "c" : trendV); } catch (e) { ty = { err: e.message }; }
          try { fv = ST.granger(Yest, pEst, i, j, trendV === "n" ? "c" : trendV); } catch (e) { fv = { err: e.message }; }
          gr.push({ caused: i, causing: j, ty, fv });
        }
        let vec = null; if (hayVecm) { try { vec = ST.vecm(D.Y, kAr, r, det); } catch (e) { vec = { err: e.message }; } }
        const resV = vec && !vec.err ? vec.residuos : ST.varFit(D.Y, pLev, { trend: trendV }).R;
        return { D, det, K, T, integ, vs, kAr, maxl, crit, jo, rg, eg, dmax, todasI1, r, hayVecm, gr, pLev, pEst, dEst, vec, resV, resOrigen: vec && !vec.err ? "VECM" : "VAR en niveles con " + pLev + (pLev === 1 ? " rezago" : " rezagos") };
      }

      /* ---------- presentación ---------- */
      let ultimo = null;
      const ordenTag = x => `<span class="cfOrden ${x.clase === "I(0)" || x.clase === "I(1)" ? "ok" : "alerta"}">${esc(x.clase)}</span>`;
      function pintar(R, P = "cf") {
        const { D, K, integ, jo, rg, eg, gr, vec } = R, n = D.nombres, nn = D.cortos, labT = D.f === "T" ? labQ : lab;
        const desc = { aic: "AIC", bic: "BIC", hqic: "HQ", fijo: "fijados" };
        $(P + "SerN").textContent = `Cada serie estandarizada (media 0 y desvío 1) para verlas juntas. Muestra común continua: ${labT(D.t[0])} a ${labT(D.t.at(-1))} (${R.T} períodos${D.conDato > R.T ? ", de " + D.conDato + " con dato en todas" : ""}).`;
        chart(P + "C0", { type: "line", data: { labels: D.t.map(labT), datasets: n.map((nm, j) => { const c = D.Y.map(r => r[j]), m = c.reduce((a, b) => a + b, 0) / c.length, sd = Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / c.length) || 1; return ds(nm, c.map(v => (v - m) / sd), j); }) },
          options: { plugins: { legend: { position: "top" } }, scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "desvíos respecto de la media" } } } } });
        // paso 1
        $(P + "Int").tBodies[0].innerHTML = integ.map((x, j) => x.err ? `<tr><td>${esc(n[j])}</td><td colspan="6">${esc(x.err)}</td></tr>` :
          `<tr><td>${esc(n[j])}</td><td>${pTxt(x.niveles.adf_p)}</td><td>${pTxt(x.niveles.kpss_p)}${x.niveles.kpss.fueraDeTabla ? (x.niveles.kpss.fueraDeTabla === "menor" ? " o menos" : " o más") : ""}</td><td>${pTxt(x.diferencias.adf_p)}</td><td>${pTxt(x.diferencias.kpss_p)}${x.diferencias.kpss.fueraDeTabla ? (x.diferencias.kpss.fueraDeTabla === "menor" ? " o menos" : " o más") : ""}</td><td>${pTxt(x.adf_p_segundas_diferencias)}</td><td>${ordenTag(x)}<br><span class="small mute">${esc(x.lectura.replace(/^[^:]+:\s*/, ""))}</span></td></tr>`).join("");
        // paso 2
        const exploratorio = !R.todasI1;
        $(P + "CoiN").innerHTML = exploratorio ? `<p class="msg warn">Los órdenes de integración no son todos I(1) (${esc(integ.map((x, j) => nn[j] + ": " + x.clase).join("; "))}). Las pruebas de cointegración suponen variables I(1): sus resultados se muestran como exploración y no definen un modelo.</p>` : "";
        $(P + "EG").tBodies[0].innerHTML = eg.map(e => e.err ? `<tr><td>${esc(nn[e.j])}</td><td colspan="3">${esc(e.err)}</td></tr>` : `<tr><td>${esc(nn[e.j])} sobre ${esc(nn.filter((_, c) => c !== e.j).join(" y "))}</td><td>${nf(e.r.stat, 2)}</td><td>${nf(e.r.crit["5%"], 2)}</td><td>${pTxt(e.r.p)}</td></tr>`).join("");
        $(P + "Jo").tBodies[0].innerHTML = jo.trace.map((t, i) => `<tr><td>r ≤ ${i}</td><td>${nf(t, 2)}${t > jo.cvt[i][1] ? " *" : ""}</td><td>${nf(jo.cvt[i][1], 2)}</td><td>${nf(jo.maxEig[i], 2)}${jo.maxEig[i] > jo.cvm[i][1] ? " *" : ""}</td><td>${nf(jo.cvm[i][1], 2)}</td></tr>`).join("");
        const detTxt = { co: "constante sin restringir (caso 3 de Johansen)", n: "sin términos determinísticos", lo: "constante y tendencia lineal" }[R.det];
        const egRej = eg.filter(e => e.r && e.r.p < 0.05).length;
        $(P + "CoiNota").innerHTML = `Johansen con ${R.kAr} ${R.kAr === 1 ? "rezago" : "rezagos"} en diferencias (${desc[R.crit]}${R.crit !== "fijo" ? `; AIC ${R.vs.sel.aic}, BIC ${R.vs.sel.bic}, HQ ${R.vs.sel.hqic}` : ""}) y ${detTxt}. * rechaza la hipótesis nula al 5%. Rango por traza: <b>${rg.traza}</b>; por máximo autovalor: <b>${rg.maxEig}</b>${rg.traza !== rg.maxEig ? " (no coinciden: conviene mirar la sensibilidad a los rezagos)" : ""}. Engle y Granger: ADF sin constante sobre los residuos de la regresión en niveles, con valores críticos de MacKinnon para ${K} variables; ${egRej ? `rechaza la ausencia de cointegración en ${egRej} de ${eg.length} normalizaciones` : "no rechaza la ausencia de cointegración en ninguna normalización"}.${R.det === "lo" ? " Con tendencia lineal el contraste de Johansen tiende a rechazar de más: no lo uses solo para decidir el rango." : ""}`;
        // paso 3
        const tyOk = gr.every(g => g.ty && !g.ty.err);
        $(P + "GrN").innerHTML = `<p class="note" style="margin-top:0">Toda y Yamamoto: VAR en niveles con ${R.pLev} ${R.pLev === 1 ? "rezago" : "rezagos"} más ${R.dmax} adicional${R.dmax > 1 ? "es" : ""} (el orden máximo de integración), y prueba de Wald solo sobre los primeros ${R.pLev}; es válida con series I(0), I(1) o I(2), cointegradas o no. VAR estacionario: cada serie diferenciada según su orden (${esc(nn.map((x, j) => x + " " + (R.dEst[j] === 0 ? "en niveles" : R.dEst[j] === 1 ? "en primera diferencia" : "en segunda diferencia")).join("; "))}), con ${R.pEst} ${R.pEst === 1 ? "rezago" : "rezagos"}.</p>`;
        const lee = g => { const p = g.ty && !g.ty.err ? g.ty.p : g.fv && !g.fv.err ? g.fv.p : null; if (p == null) return "–"; return p < 0.05 ? `<b>${esc(nn[g.causing])}</b> ayuda a anticipar a ${esc(nn[g.caused])}` : `No hay evidencia de que ${esc(nn[g.causing])} anticipe a ${esc(nn[g.caused])}`; };
        $(P + "Gr").tBodies[0].innerHTML = gr.map(g => `<tr><td>${esc(nn[g.causing])} no causa en el sentido de Granger a ${esc(nn[g.caused])}</td><td>${g.ty && !g.ty.err ? nf(g.ty.wald, 2) + " (" + pTxt(g.ty.p) + ")" : esc(g.ty && g.ty.err || "–")}</td><td>${g.fv && !g.fv.err ? nf(g.fv.F, 2) + " (" + pTxt(g.fv.p) + ")" : esc(g.fv && g.fv.err || "–")}</td><td>${lee(g)}</td></tr>`).join("");
        $(P + "GrNota").innerHTML = (R.hayVecm ? "Con cointegración, el VAR en diferencias omite el término de corrección de error y puede llevar a conclusiones erróneas: la columna de referencia es Toda y Yamamoto, y el ajuste α del VECM (paso 4) indica qué variable corrige los desvíos de largo plazo. " : "") +
          "Causalidad de Granger quiere decir que el pasado de una serie mejora el pronóstico de otra; no identifica un efecto causal y puede reflejar expectativas o una tercera variable." + (tyOk ? "" : " Alguna prueba no se pudo calcular por falta de observaciones.");
        // paso 4
        $(P + "VecmCard").hidden = false;
        if (!vec) $(P + "Vecm").innerHTML = `<p class="note" style="margin-top:0">${!R.todasI1 ? "No se estima: el VECM supone que todas las variables son I(1)." : R.r === 0 ? "No se estima: el contraste de Johansen no encuentra relaciones de largo plazo (rango 0). Para la dinámica de corto plazo, un VAR en diferencias es la alternativa." : "No se estima: el rango es igual al número de variables, lo que indica que las series serían estacionarias; un VAR en niveles es la alternativa."}</p>`;
        else if (vec.err) $(P + "Vecm").innerHTML = `<p class="msg warn">No se pudo estimar el VECM: ${esc(vec.err)}</p>`;
        else {
          const rel = j => vec.beta.map((b, i) => (i && b >= 0 ? "+ " : b < 0 ? "− " : "") + nf(Math.abs(b), 3) + "·" + nn[i]).join(" ");
          $(P + "Vecm").innerHTML = `<p class="note" style="margin-top:0">Rango ${R.r}, ${R.kAr} ${R.kAr === 1 ? "rezago" : "rezagos"} en diferencias, ${detTxt}. β normalizada con la identidad en las primeras ${R.r} filas.</p>` +
            Array.from({ length: R.r }, (_, j) => `<p><b>Relación de largo plazo${R.r > 1 ? " " + (j + 1) : ""}:</b> ${esc(vec.beta.map((rw, i) => (i && rw[j] >= 0 ? "+ " : rw[j] < 0 ? "− " : "") + nf(Math.abs(rw[j]), 3) + "·" + nn[i]).join(" "))} = 0</p>`).join("") +
            `<div class="scroll"><table class="stack"><thead><tr><th>Variable</th>${Array.from({ length: R.r }, (_, j) => `<th>β${R.r > 1 ? j + 1 : ""}</th><th>E.E.</th>`).join("")}${Array.from({ length: R.r }, (_, j) => `<th>α${R.r > 1 ? j + 1 : ""}</th><th>E.E.</th><th>p</th>`).join("")}</tr></thead><tbody>` +
            nn.map((nm, i) => `<tr><td>${esc(nm)}</td>${Array.from({ length: R.r }, (_, j) => `<td>${nf(vec.beta[i][j], 4)}</td><td>${i < R.r ? "–" : nf(vec.seBeta[i][j], 4)}</td>`).join("")}${Array.from({ length: R.r }, (_, j) => { const z = vec.alpha[i][j] / vec.seAlpha[i][j], p = 2 * (1 - ST.ncdf(Math.abs(z))); return `<td>${nf(vec.alpha[i][j], 4)}</td><td>${nf(vec.seAlpha[i][j], 4)}</td><td>${pTxt(p)}</td>`; }).join("")}</tr>`).join("") + `</tbody></table></div>` +
            `<p class="note">α mide cuánto corrige cada variable, por período, un desvío de la relación de largo plazo. Un α significativo indica que esa variable se ajusta hacia el equilibrio (causalidad de largo plazo en el sentido de Granger); uno no significativo, que es débilmente exógena. Para el pronóstico y el impulso-respuesta del VECM, el modo «Ejemplos publicados» y Python en tu computadora.</p>`;
        }
        // conclusión y tarjetas
        const sigs = gr.filter(g => g.ty && !g.ty.err && g.ty.p < 0.05).map(g => nn[g.causing] + " → " + nn[g.caused]);
        const txtI = integ.map((x, j) => nn[j] + " es " + x.clase).join(", ");
        const txtC = !R.todasI1 ? "Como no todas son I(1), la cointegración queda solo como exploración" : R.r === 0 ? "No hay evidencia de una relación de largo plazo entre los niveles (Johansen, rango 0)" : R.r < K ? `Hay ${R.r === 1 ? "una relación" : R.r + " relaciones"} de largo plazo entre los niveles (Johansen) y se estima el VECM` : "Johansen indica rango completo: las series se comportarían como estacionarias";
        const txtG = sigs.length ? "En el sentido de Granger, al 5%: " + sigs.join("; ") : "Ninguna serie ayuda a anticipar a otra al 5% (Toda y Yamamoto)";
        $(P + "Conc").innerHTML = `<div class="msg ok"><b>Resultado.</b> ${esc(txtI)}. ${esc(txtC)}. ${esc(txtG)}.</div>`;
        $(P + "Tiles").innerHTML = [A.tile("Orden de integración", esc(integ.map(x => x.clase).join(" · ")), esc(nn.join(" · "))), A.tile("Rango de cointegración", R.todasI1 ? String(rg.traza) : "exploratorio", "Johansen por traza al 5%" + (R.todasI1 ? "" : `; traza ${rg.traza}`)),
          A.tile("Rezagos", R.kAr + " en diferencias", `${desc[R.crit]}; VAR en niveles de orden ${R.pLev}`), A.tile("Causalidad de Granger", sigs.length ? sigs.length + " de " + gr.length : "ninguna", "relaciones significativas al 5% (Toda y Yamamoto)")].join("");
        // correlograma
        $(P + "ResV").innerHTML = nn.map((nm, j) => `<option value="${j}">${esc(nm)}</option>`).join(""); correlograma(R, P);
        if (P === "cf") captura(R);
      }
      function barras(id, vals, banda, titulo) { window.ECO_GRAF.correlograma(id, vals, banda, titulo); }

      function correlograma(R, P = "cf") {
        const j = +$(P + "ResV").value || 0, e = R.resV.map(r => r[j]), L = Math.max(4, Math.min(36, Math.round(+$(P + "ResL").value || 18), Math.floor(e.length / 2) - 1));
        const a = ST.acf(e, L), p = ST.pacf(e, L); barras(P + "C1", a.acf, a.banda, "ACF"); barras(P + "C2", p.pacf, p.banda, "PACF");
        const ks = [6, 12, 24].filter(k => k <= L); const malos = ks.filter(k => a.p[k - 1] < 0.05);
        $(P + "LB").innerHTML = `Residuos del ${esc(R.resOrigen)}, ecuación de ${esc(R.D.cortos[j])} (${e.length} observaciones). Los tallos que salen de la banda sombreada son significativos al 95% (Bartlett en la ACF, ±1,96/√n en la PACF). Ljung-Box: ` +
          ks.map(k => `Q(${k}) = ${nf(a.q[k - 1], 2)}, p ${pTxt(a.p[k - 1])}`).join("; ") + ". " + (malos.length ? "Queda autocorrelación en los residuos: conviene sumar rezagos." : "Sin autocorrelación significativa al 5% en esos rezagos.") + " Con residuos de un modelo estimado, los grados de libertad efectivos son menores y la prueba es aproximada.";
      }
      function captura(R) {
        if (!E.capturarComun || !E.bloqueComun) return;
        const nn = R.D.cortos, b = [{ nombre: "Causalidad de Granger (Toda y Yamamoto)", n: R.T, coeficientes: R.gr.map(g => ({ nombre: nn[g.causing] + " → " + nn[g.caused], b: g.ty && g.ty.wald, ee: null, t: null, p: g.ty && g.ty.p, efectoMarginal: null })), metricas: {}, avisos: [] }];
        if (R.vec && !R.vec.err) for (const k of ["alpha", "beta"]) b.push({ nombre: k, n: R.vec.nobs, coeficientes: R.vec[k].flatMap((row, i) => row.map((v, j) => ({ nombre: `${k}[${nn[i]},${j + 1}]`, b: v, ee: (k === "alpha" ? R.vec.seAlpha : R.vec.seBeta)[i][j], t: null, p: null, efectoMarginal: null }))), metricas: {}, avisos: [] });
        try { E.capturarComun("ecoCoi", { metodo: "Integración, cointegración y causalidad", nombre: nn.join(" y "), especificacion: { variables: vars.map(v => ({ serie: v.k, transformacion: v.tr })), deterministico: R.det, rezagos_diferencias: R.kAr, criterio: R.crit }, muestra: { n: R.T, desde: E.mesComun(R.D.t[0]), hasta: E.mesComun(R.D.t.at(-1)), frecuencia: R.D.f }, bloques: b, insumos: [R.D.t, R.D.Y], diagnosticos: { integracion: R.integ.map(x => ({ clase: x.clase, adf_p: x.niveles && x.niveles.adf_p, kpss_p: x.niveles && x.niveles.kpss_p })), johansen: { traza: R.jo.trace, max_autovalor: R.jo.maxEig, rango: R.rg } }, avisos: R.todasI1 ? [] : ["Órdenes de integración distintos de I(1): la cointegración es exploratoria."] }); } catch (_) {}
      }
      function correr() {
        if (modoAct !== "flujo" || host.hidden) return;
        const c = CASOS[$("cfCaso").value]; $("cfCasoTxt").textContent = c ? c.d : "Elegí de 2 a 4 series de la misma frecuencia. En logaritmo, los coeficientes de largo plazo se leen como elasticidades.";
        try { const D = datos(); ultimo = analizar(D); pintar(ultimo); }
        catch (e) { ultimo = null; limpiarSalidas("cf"); $("cfConc").innerHTML = `<p class="msg warn" role="alert">${esc(e.message)}</p>`; }
      }
      // v80 (V01): un error retira todas las salidas del resultado anterior (gráficos, tablas, notas y la captura que usan Guardar y las descargas)
      function limpiarSalidas(P) {
        ["C0", "C1", "C2"].forEach(c => { const el = $(P + c), g = el && window.Chart && Chart.getChart(el); if (g) g.destroy(); if (A.CH && A.CH[P + c]) delete A.CH[P + c]; });
        $(P + "Tiles").innerHTML = ""; ["Int", "EG", "Jo", "Gr"].forEach(id => $(P + id).tBodies[0].innerHTML = "");
        ["CoiN", "GrN", "Vecm"].forEach(id => $(P + id).innerHTML = ""); ["CoiNota", "GrNota", "LB"].forEach(id => $(P + id).textContent = "");
        $(P + "SerN").textContent = "Sin resultado: revisá el aviso de arriba."; $(P + "ResV").innerHTML = ""; $(P + "VecmCard").hidden = true;
        if (P === "cf" && E.invalidarComun) E.invalidarComun("ecoCoi");
      }
      A.coiFlujo = { correr, analizar, datos, plantilla, pintar, correlograma, limpiarSalidas, estado: () => ultimo, vars: () => vars, setVars: v => { vars = v.map(x => ({ ...x })); $("cfCaso").value = "propio"; pintarVars(); correr(); } };
      llenarFechas(); pintarVars();
      // «Estimar» y la apertura de la vista corren el modo elegido
      const origCoi = A.ECOR.coi; A.ECOR.coi = () => modoAct === "flujo" ? correr() : origCoi && origCoi();
      host.classList.add("modo-flujo"); $("cfModoNota").textContent = NOTA.flujo;
      new MutationObserver(() => { if (!host.hidden && modoAct === "flujo" && !ultimo) correr(); }).observe(host, { attributes: true, attributeFilter: ["hidden"] });

      /* ---------- Regresión de series de tiempo: pestaña «Correlograma» ---------- */
      (function correlogramaTs() {
        const tabs = document.querySelector("#ecoTs .rev18-tabs"), diag = document.getElementById("tsPanel_diag");
        if (!tabs || !diag) return;
        const b = document.createElement("button"); b.type = "button"; b.id = "tsTabBtn_corr"; b.textContent = "Correlograma"; b.setAttribute("role", "tab"); b.dataset.tabc = "corr"; b.setAttribute("aria-controls", "tsPanel_corr"); b.setAttribute("aria-selected", "false"); b.tabIndex = -1;
        tabs.insertBefore(b, document.getElementById("tsTabBtn_repro"));
        const p = document.createElement("div"); p.className = "rev18-ts-panel"; p.id = "tsPanel_corr"; p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", b.id); p.hidden = true;
        p.innerHTML = `<div class="two"><label>Serie<select id="tsCorrV"><option value="res">Residuos de la regresión</option><option value="y">Variable dependiente (como entra al modelo)</option></select></label><label>Rezagos<input id="tsCorrL" type="number" min="4" max="36" value="18"></label></div>
          <div class="two"><div class="card"><h3>Autocorrelación (ACF)</h3><div class="cv sm"><canvas id="tsCorrC1"></canvas></div></div><div class="card"><h3>Autocorrelación parcial (PACF)</h3><div class="cv sm"><canvas id="tsCorrC2"></canvas></div></div></div>
          <div class="scroll"><table class="stack" id="tsCorrLB"><thead><tr><th>Rezagos</th><th>Ljung-Box Q</th><th>Valor p</th></tr></thead><tbody></tbody></table></div><p class="note" id="tsCorrN"></p>`;
        diag.parentElement.insertBefore(p, document.getElementById("tsPanel_repro"));
        const mostrar = on => { p.hidden = !on; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; if (on) { tabs.querySelectorAll("button[data-tab]").forEach(x => { x.setAttribute("aria-selected", "false"); x.tabIndex = -1; }); document.querySelectorAll("#ecoTs .rev18-ts-panel").forEach(x => { if (x !== p) x.hidden = true; }); pintarTs(); } };
        b.addEventListener("click", () => mostrar(true));
        tabs.addEventListener("click", e => { if (e.target.dataset.tab) mostrar(false); });
        tabs.addEventListener("keydown", e => { if (document.activeElement === b && ["ArrowLeft", "ArrowRight"].includes(e.key)) { e.stopPropagation(); e.preventDefault(); const t = document.getElementById(e.key === "ArrowLeft" ? "tsTabBtn_diag" : "tsTabBtn_repro"); mostrar(false); t.click(); t.focus(); } }, true);
        function pintarTs() {
          const u = A.tsUltimo; if (p.hidden) return;
          if (!u) { $("tsCorrN").textContent = "Estimá la regresión para ver el correlograma."; return; }
          const x = $("tsCorrV").value === "y" ? u.y : u.res, L = Math.max(4, Math.min(36, Math.round(+$("tsCorrL").value || 18), Math.floor(x.length / 2) - 1));
          if (x.length < 12) { $("tsCorrN").textContent = "Muy pocas observaciones para el correlograma."; return; }
          const a = ST.acf(x, L), q = ST.pacf(x, L); barras("tsCorrC1", a.acf, a.banda, "ACF"); barras("tsCorrC2", q.pacf, q.banda, "PACF");
          $("tsCorrLB").tBodies[0].innerHTML = [1, 4, 6, 12, 24].filter(k => k <= L).map(k => `<tr><td>${k}</td><td>${nf(a.q[k - 1], 2)}</td><td>${pTxt(a.p[k - 1])}</td></tr>`).join("");
          const paso = u.step === 3 ? 3 : 1, huecos = u.lab.some((t, i) => i && t - u.lab[i - 1] !== paso);
          $("tsCorrN").textContent = `${x.length} observaciones${huecos ? ", con períodos faltantes dentro de la muestra (el correlograma las encadena)" : ""}. Los tallos que salen de la banda sombreada son significativos al 95% (Bartlett en la ACF, ±1,96/√n en la PACF). La ACF de los residuos que decae lento o muchos tallos fuera de la banda indican autocorrelación: probá más rezagos o errores HAC. Para residuos con la dependiente rezagada entre los regresores, la prueba adecuada es Breusch-Godfrey (pestaña Diagnósticos).`;
        }
        ["tsCorrV", "tsCorrL"].forEach(id => $(id).addEventListener("change", pintarTs));
        document.addEventListener("eco:ts", pintarTs);
      })();
    })();
  };

  /* ======================================================================================================================
     cualquierSerie · modelo con cualquier serie (MCO e IV), indicadores de la EPH, comparación y variables del modelo · antes masivo_ui.js desde su línea 307 (el catálogo ampliado pasó a datos.js)
     ====================================================================================================================== */
  ETAPAS.cualquierSerie = function (c) {
    "use strict";
    const { A, E, $, api, model, panel, line, button, vincularReglas, q, status, ficha, pag, fichaUtilidad, buscar, detalle, abrir } = c;
  // Se utiliza el mismo E.ols de Econometría; no se mantiene otro estimador.
  const host=$("ecoTs"),card=document.createElement("div");card.className="card";card.style.gridColumn="1/-1";card.id="masivoMco";
  card.innerHTML='<h3>Modelo con cualquier serie</h3><label>Estimador<select id="masivoMetodo"><option value="mco">MCO</option><option value="iv">Variables instrumentales (2SLS)</option><option value="var">VAR reducido</option><option value="ardl">ARDL</option><option value="fgls">FGLS (heterocedasticidad)</option><option value="arima">ARIMA (Python externo)</option><option value="vecm">VECM (Python externo)</option></select></label><div id="masivoDinamico" hidden><label>Rezagos p<input id="masivoOrdenP" type="number" min="1" max="12" value="1"></label><label id="masivoOrdenQLabel">Rezagos q de X<input id="masivoOrdenQ" type="number" min="0" max="12" value="1"></label></div><div id="masivoPython" hidden><p class="note">Exportá la muestra y ejecutala con herramientas/estimar_universal.py en Python; GitHub Pages no ejecuta este motor. No se envían datos a servidores.</p><label id="masivoDLabel">Diferenciación d<input id="masivoOrdenD" type="number" min="0" max="2" value="0"></label><label id="masivoRankLabel">Rango de cointegración<input id="masivoRank" type="number" min="1" max="5" value="1"></label><label>Importar resultado Python<input id="masivoPythonResultado" type="file" accept=".json,application/json"></label></div><p id="masivoIvNota" hidden class="note">Asigná a cada X el rol de exógena, endógena o instrumento excluido. Elegí HC1 para errores heterocedásticos o HAC para contemplar también autocorrelación. La identificación causal requiere instrumentos válidos.</p><p class="note">Elegí Y y hasta seis X entre todas las series: las oficiales, las que calcula la plataforma y las de la EPH. Se alinean por fecha y frecuencia; las conversiones se eligen explícitamente en la ficha de cada serie.</p><details class="meto" id="masivoUniversalPicker"><summary>Buscar series</summary><div class="exbar"><label>Buscar indicador<input id="masivoUniversalQ" type="search" placeholder="Nombre, identificador o fuente" aria-controls="masivoUniversalResultados" aria-describedby="masivoAtajos"></label><label>Origen<select id="masivoOrigen"><option value="">Todas</option><option value="original">Actualizadas por la plataforma cada día</option><option value="historia">Con historia larga verificada</option><option value="propia">Calculadas por la plataforma</option><option value="masiva">Publicadas en datos.gob.ar</option><option value="armonizada">Unidas con una serie de la plataforma</option><option value="api">Con períodos más recientes en la API</option><option value="eph">EPH trimestral</option><option value="derivada">Mis series guardadas</option></select></label><label>Frecuencia<select id="masivoUniversalF"><option value="">Todas</option><option value="R/P1D">Diaria</option><option value="R/P1M">Mensual</option><option value="R/P3M">Trimestral</option><option value="R/P6M">Semestral</option><option value="R/P1Y">Anual</option></select></label></div><p class="small mute" id="masivoAtajos">Usá ↑ y ↓ para recorrer indicadores, Tab para elegir una acción y Esc para volver a la búsqueda.</p><p class="note" id="masivoUniversalEstado" role="status"></p><div id="masivoUniversalResultados"></div><div id="masivoUniversalPag"></div></details><details class="meto" id="masivoEphPicker"><summary>Construir serie trimestral desde EPH</summary><p class="note">Indicadores muestrales de los aglomerados urbanos EPH: una observación por trimestre. No son registros administrativos ni paneles individuales.</p><div class="exbar"><label>Indicador<select id="masivoEphIndicador"></select></label><label>Región<select id="masivoEphRegion"></select></label><label>Unidad monetaria<select id="masivoEphReal"><option value="nominal">Pesos corrientes / unidad original</option><option value="real">Pesos constantes (IPC)</option></select></label><label>Trimestre base<select id="masivoEphBase"></select></label></div><p id="masivoEphEstado" role="status" class="note"></p><details id="masivoEphCustom"><summary>Indicador personalizado de microdatos</summary><p class="note">Una observación por trimestre, calculada sobre las bases individuales disponibles (personas de 14 años y más). Ingresos con PONDIIO; horas y tasas con PONDERA. No se imputan cortes ni se reconstruye el diseño muestral.</p><div class="exbar"><label>Variable<select id="masivoEphVar"><option value="ingreso">Ingreso de la ocupación principal</option><option value="ingreso_horario">Ingreso horario de la ocupación principal</option><option value="horas">Horas semanales trabajadas</option><option value="desocupacion">Tasa de desocupación</option><option value="actividad">Tasa de actividad</option><option value="empleo">Tasa de empleo</option><option value="informalidad">Asalariados sin descuento jubilatorio</option></select></label><label>Nivel educativo<select id="masivoEphEdu"><option value="todos">Todos</option><option value="hasta_primario">Hasta primario completo</option><option value="sec_incompleto">Secundario incompleto</option><option value="sec_completo">Secundario completo</option><option value="sup_incompleto">Superior incompleto</option><option value="sup_completo">Superior completo</option></select></label><label>Cobertura<select id="masivoEphHistoria"><option value="reciente">Bases recientes</option><option value="historica">Toda la historia validada (incluye faltantes explícitos)</option></select></label><label>Estadístico<select id="masivoEphEst"><option value="media">Media</option><option value="mediana">Mediana</option><option value="percentil">Percentil</option><option value="moda">Moda aproximada (por tramos)</option><option value="gini">Gini</option></select></label><label>Percentil<input id="masivoEphPct" type="number" min="1" max="99" value="90"></label><label>Población<select id="masivoEphPop"><option value="ocupados">Ocupados</option><option value="formales">Asalariados formales</option><option value="informales">Asalariados informales</option><option value="asalariados">Asalariados</option><option value="cuentapropistas">Cuentapropistas</option></select></label><label>Sexo<select id="masivoEphSexo"><option value="0">Ambos</option><option value="1">Varones</option><option value="2">Mujeres</option></select></label><label>Edad mínima<input id="masivoEphEdadMin" type="number" min="14" max="120" value="18"></label><label>Edad máxima<input id="masivoEphEdadMax" type="number" min="14" max="120" value="65"></label></div><div id="masivoEphCustomAcc"></div></details><div id="masivoEphVista"></div><div id="masivoEphRegistro"></div><div id="masivoEphAcciones"></div></details><div id="masivoMcoVariables"></div><div class="exbar"><label>Errores estándar<select id="masivoMcoSe"><option value="hac">HAC (Newey-West)</option><option value="hc1">Robustos HC1</option><option value="clasico">Clásicos</option></select></label><label id="masivoIvLagsLabel" hidden>Rezagos HAC (calendario)<input id="masivoIvLags" type="number" min="0" max="120" step="1" placeholder="Automático" aria-describedby="masivoIvLagsHint"><small id="masivoIvLagsHint">Vacío para cálculo automático. De 0 a 120, menor que la muestra.</small></label><label>Desde<input type="date" id="masivoMcoDesde"></label><label>Hasta<input type="date" id="masivoMcoHasta"></label></div><div id="masivoMcoRiesgo" class="msg warn" hidden><strong>Advertencia metodológica: datos estimados, cobertura no verificada o frecuencia discrepante</strong><p>El aumento de frecuencia no crea observaciones independientes. Puede generar autocorrelación artificial, relaciones mecánicas e inferencia inválida; HC1 y HAC no garantizan corregirlo. Los agregados diarios sobre datos disponibles tampoco garantizan un calendario hábil completo ni un cierre exacto.</p><div id="masivoMcoRiesgoDetalle"></div><label class="chkl"><input type="checkbox" id="masivoMcoExploratorio">Comprendo las limitaciones y deseo estimar de todos modos.</label><label class="chkl"><input type="checkbox" id="masivoMcoInferencia" disabled>Mostrar también inferencia convencional condicional (errores estándar, t y p; validez no garantizada).</label></div><div id="masivoMcoAcciones"></div><p id="masivoMcoEstado" role="status" class="note"></p><div id="masivoMcoSalida"></div>';
  if(host)host.prepend(card);
  const variables=$("masivoMcoVariables"),out=$("masivoMcoSalida"),msg=$("masivoMcoEstado");
  function invalidar(){
   if(A.CH?.masivoVarGrafico){A.CH.masivoVarGrafico.destroy();delete A.CH.masivoVarGrafico;}
   model.fit=null;model.solicitud=null;if(out)out.replaceChildren();if(msg)msg.textContent="Estimación pendiente.";
  }
  function actualizarRiesgo(reset=true){
   const panel=$("masivoMcoRiesgo"),acepta=$("masivoMcoExploratorio"),inf=$("masivoMcoInferencia"),detail=$("masivoMcoRiesgoDetalle");if(!panel)return;
   const items=[...(model.y?[["Y",model.y]]:[]),...model.x.map((v,i)=>["X"+(i+1),v])].filter(([,z])=>window.ECO_NATIVO.requiereAdvertencia(z.s));
   panel.hidden=items.length===0;detail.replaceChildren();
   for(const [rol,z] of items){const c=z.s.meta.conversion;if(z.s.meta.revision_frecuencia&&!c){line(detail,rol,z.s.meta.titulo+" · "+z.s.meta.revision_frecuencia.nota);continue;}line(detail,rol,z.s.meta.titulo+" · "+c.desde+" → "+c.hasta+" · "+c.regla+" · "+c.observaciones_origen+" observaciones de origen disponibles"+(c.cobertura_no_verificada?" · cobertura diaria no verificada":""));}
   const usados=[model.y,...model.x].filter(Boolean).map(z=>z.s.meta.id);
   for(const [rol,z] of items){
    const conjunto=z.s.meta.conversion?.indicadores?.filter(a=>usados.includes(a.id))||[];
    if(conjunto.length)line(detail,rol,"La especificación incluye también el auxiliar "+conjunto.map(a=>a.id).join(", ")+". Puede haber una relación mecánica.");
   }
   if(reset||!items.length){acepta.checked=false;inf.checked=false;}
   inf.disabled=!acepta.checked||$("masivoMetodo").value==="var";if(inf.disabled)inf.checked=false;
  }
  function cambiarEspecificacion(){invalidar();actualizarRiesgo(true);}
  // El comparador y el editor de modelos comparten buscador y contrato de desagregación.
  function auxiliares({row,origin,fq,role,serie,aplicar}){
    const aux=document.createElement("input");aux.type="search";aux.placeholder="Nombre o ID del indicador auxiliar";aux.setAttribute("aria-label","Indicador auxiliar "+role);
    const auxResults=document.createElement("div"),auxStatus=document.createElement("p");auxResults.setAttribute("aria-label","Resultados auxiliar "+role);auxStatus.setAttribute("role","status");auxStatus.className="small";
    let auxChoice=null,auxSeq=0,auxTimer,chosen=[];
    const chosenHost=document.createElement('div');chosenHost.setAttribute('aria-label','Auxiliares Chow-Lin '+role);
    const renderChosen=()=>{chosenHost.replaceChildren();for(const m of chosen){const p=document.createElement('div');line(p,'Auxiliar',m.titulo+' · '+m.id);p.append(button('Quitar auxiliar '+m.id,()=>{chosen=chosen.filter(a=>a.id!==m.id);renderChosen()}));chosenHost.append(p);}};
    const eligible=()=>window.ECO_NATIVO.reglas(origin.meta.frecuencia,fq.value).some(([k])=>k==="reparto_uniforme");
    async function searchAux(){const seq=++auxSeq,query=aux.value.trim(),dest=fq.value;auxResults.replaceChildren();if(!eligible()||!query){auxStatus.textContent="Elegí una frecuencia superior en detalle y buscá un indicador.";return;}
     auxStatus.textContent="Buscando…";try{const r=await api.buscarUniversal(query,{frecuencia:dest,limit:15});if(seq!==auxSeq||!row.isConnected)return;
      auxStatus.textContent=r.total+" coincidencias · se muestran hasta 15; verificá pertinencia y cobertura.";
      for(const m of r.items){if(m.id===origin.meta.id)continue;const choice=button(m.titulo+" · "+m.id,()=>{if(method.value==="chow_lin"){if(chosen.some(a=>a.id===m.id)||chosen.length>=5){auxStatus.textContent="Auxiliar repetido o máximo de cinco.";return;}chosen.push(m);renderChosen();auxChoice=null;aux.value="";}else{auxChoice=m;aux.value=m.titulo;}auxSeq++;auxResults.replaceChildren();auxStatus.textContent="Seleccionado: "+m.id+" · "+m.frecuencia+" · "+(m.unidad||"");});auxResults.append(choice);line(auxResults,"Fuente y cobertura",[m.origen,m.inicio,m.fin].filter(Boolean).join(" · "));}
     }catch(e){if(seq===auxSeq)auxStatus.textContent=e.message;}
    }
    aux.addEventListener("input",()=>{auxChoice=null;auxSeq++;auxResults.replaceChildren();clearTimeout(auxTimer);auxTimer=setTimeout(searchAux,180);});
    fq.addEventListener?.("change",()=>{chosen=[];renderChosen();auxChoice=null;aux.value="";auxSeq++;clearTimeout(auxTimer);auxResults.replaceChildren();auxStatus.textContent="Seleccioná un auxiliar de la nueva frecuencia.";});
    aux.addEventListener("keydown",e=>{if(e.key==="ArrowDown"&&auxResults.querySelector("button")){e.preventDefault();auxResults.querySelector("button").focus();}});
    const method=document.createElement("select");method.setAttribute("aria-label","Método Denton "+role);for(const [v,l] of [["cholette","Denton-Cholette"],["denton","Denton"],["chow_lin","Chow-Lin (GLS AR1)"]])method.add(new Option(l,v));
    const mode=document.createElement("select");mode.setAttribute("aria-label","Variante Denton "+role);for(const [v,l] of [["additive","Aditivo"],["proportional","Proporcional"]])mode.add(new Option(l,v));
    const agg=document.createElement("select");agg.setAttribute("aria-label","Restricción Denton "+role);for(const [v,l] of [["","Elegí restricción"],["sum","Suma"],["mean","Media"],["first","Inicio"],["last","Cierre"]])agg.add(new Option(l,v));
    const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent=fq.addEventListener?"Desagregar con indicador auxiliar (estimado)":"Denton o Chow-Lin con indicadores auxiliares";const rho=document.createElement("input");rho.type="number";rho.step="any";rho.min="-0.989";rho.max="0.989";rho.placeholder="rho automático (vacío)";rho.setAttribute("aria-label","Rho Chow-Lin "+role);
    const neg=document.createElement("input");neg.type="checkbox";const negLabel=document.createElement("label");negLabel.append(neg,document.createTextNode(" Permitir resultados negativos"));
    const help=document.createElement("p");help.className="note";
    help.textContent="Elegí el método y buscá indicadores que cubran todo el intervalo en la frecuencia de destino. La restricción define cómo recuperar cada dato de origen. El máximo es de 600 períodos de destino.";
    details.append(summary,help,method,mode,rho,agg,negLabel,aux,auxStatus,auxResults,chosenHost);
    const syncMethod=()=>{const chow=method.value==="chow_lin";mode.hidden=chow;rho.hidden=!chow;chosenHost.hidden=!chow;auxChoice=null;chosen=[];renderChosen();aux.value="";auxSeq++;auxResults.replaceChildren();auxStatus.textContent=chow?"Seleccioná de uno a cinco indicadores distintos.":"Seleccioná un indicador auxiliar.";};method.addEventListener("change",syncMethod);rho.hidden=true;chosenHost.hidden=true;
    const apply=button("Aplicar Denton "+role,async()=>{apply.disabled=true;try{const chow=method.value==="chow_lin",ids=chow?chosen.map(m=>m.id):[auxChoice?.id];if(!eligible()||!ids.length||ids.some(id=>!id)||!agg.value)throw Error("Elegí frecuencia, auxiliares y restricción");
     const dest=fq.value,options={method:method.value,mode:mode.value,aggregation:agg.value,rho:chow&&rho.value!==""?Number(rho.value):null,allowNegative:neg.checked};
     if(chow&&options.rho!==null&&(!Number.isFinite(options.rho)||Math.abs(options.rho)>.989))throw Error("rho fuera del intervalo permitido");
     const indicators=await Promise.all(ids.map(id=>api.serieUniversal(id)));
     if(!row.isConnected||fq.value!==dest||method.value!==options.method||mode.value!==options.mode||agg.value!==options.aggregation||neg.checked!==options.allowNegative||JSON.stringify(chow?chosen.map(m=>m.id):[auxChoice?.id])!==JSON.stringify(ids)||(chow&&(rho.value===""?null:Number(rho.value))!==options.rho))return;
     aplicar(window.ECO_NATIVO.desagregar(origin,dest,chow?indicators:indicators[0],options));
    }catch(e){if(row.isConnected)auxStatus.textContent=e.message}finally{apply.disabled=false}});
    method.addEventListener("change",()=>{apply.textContent=(method.value==="chow_lin"?"Aplicar Chow-Lin ":"Aplicar Denton ")+role;});
    if(serie?.meta.conversion?.ajuste){const fit=serie.meta.conversion.ajuste;line(row,"Chow-Lin","rho="+fit.rho.toFixed(5)+" · "+fit.modo_rho+(fit.limite_rho?" · cercano al límite":""));line(row,"Coeficientes GLS",fit.beta.map((v,i)=>(i?"X"+i:"Constante")+"="+v.toPrecision(6)).join(" · "));line(row,"Auxiliares",serie.meta.conversion.indicadores.map(x=>x.id).join(" · "));}
    details.append(apply);if(origin.meta.frecuencia!=="R/P1D"&&window.ECO_NATIVO.preparar(origin).fase===0)row.append(details);
  }

  // v33 · deflactación igual que en el Explorador: misma regla de qué series se deflactan y misma cuenta (nucleo_series.js), en cualquier
  // frecuencia. «Real» usa la serie deflactada en niveles; «Var. % interanual real», su variación interanual.
  const REALES=new Set(["real","realvi"]);let ipcNativo=null;
  const esIngresoEPH=s=>s.meta.derivacion?.tipo==="estadistico_muestral_trimestral";
  async function prepararReal(z){
   if(!REALES.has(z.tr)){z.real=null;z.realDe=null;return;}
   if(z.real&&z.realDe===z.s)return;
   z.real=null;const de=z.s;ipcNativo=ipcNativo||await originalNativo("ipc");
   const r=window.ECO_NATIVO.deflactar(de,ipcNativo,{rezagoMeses:esIngresoEPH(de)?window.ECO_NUCLEO.REZAGO_INGRESOS_EPH:0});
   if(z.s===de){z.real=r;z.realDe=de;}
  }
  function efectiva(z){
   if(!REALES.has(z.tr))return {serie:z.s,tr:z.tr};
   if(!z.real||z.realDe!==z.s)throw Error("Todavía se está descontando la inflación de «"+z.s.meta.titulo+"». Probá de nuevo en un momento.");
   return {serie:z.real,tr:z.tr==="realvi"?"vi":"niv"};
  }
  function pintarModelo(){if(!variables)return;variables.replaceChildren();const items=[...(model.y?[["Y",model.y]]:[]),...model.x.map((v,i)=>["X"+(i+1),v])];
   if($("masivoMetodo").value==="var"&&model.y&&model.x.length)controlesVAR(items);
   if(!items.length)line(variables,"Variables","Todavía no seleccionadas.");
   for(const [role,z] of items){const row=document.createElement("div");row.className="exbar";line(row,role,z.s.meta.titulo+" · "+z.s.meta.frecuencia+(z.s.meta.conversion?" · "+z.s.meta.conversion.naturaleza+" · "+z.s.meta.conversion.regla:""));const sel=document.createElement("select");sel.setAttribute("aria-label","Transformación "+role);
   for(const [k,label] of [["niv","Nivel"],["vp","Variación % período anterior"],["vi","Variación % interanual"],["real","Real (descontada la inflación)"],["realvi","Var. % interanual real"],["dif","Diferencia"],["log","Logaritmo"],["b100","Base 100"]])sel.add(new Option(label,k));
   {const apto=window.ECO_NUCLEO.deflactable(z.s.meta.unidad,z.s.meta.titulo);for(const k of REALES){const o=sel.querySelector('[value="'+k+'"]');if(!apto.ok){o.disabled=true;o.title=apto.motivo;o.textContent+=" · no aplica";}}}
   if(z.s.meta.derivacion?.tipo==="dummy"){sel.replaceChildren(new Option("Nivel · dummy","niv"));sel.disabled=true;}
   if(z.s.meta.base_comparacion)sel.querySelector('[value="b100"]').textContent="Base 100 · "+z.s.meta.base_comparacion;sel.value=z.tr;sel.onchange=async()=>{z.tr=sel.value;cambiarEspecificacion();if(REALES.has(z.tr)){msg.textContent="Descontando la inflación con el IPC…";try{await prepararReal(z);msg.textContent="Estimación pendiente.";}catch(e){z.tr="niv";msg.textContent=e.message;}}pintarModelo();};row.append(sel);
   if(REALES.has(z.tr)&&z.real&&z.realDe===z.s){const d=z.real.meta.deflactacion;line(row,"Inflación","descontada con el IPC · "+d.regla+" · pesos de "+d.base);}
   else if(REALES.has(z.tr))prepararReal(z).then(()=>pintarModelo()).catch(e=>{z.tr="niv";msg.textContent=e.message;pintarModelo();});if(role!=="Y"&&$("masivoMetodo").value==="iv"){const iv=document.createElement("select");iv.setAttribute("aria-label","Rol IV "+role);for(const [v,l] of [["ex","Exógena"],["en","Endógena"],["z","Instrumento excluido"]])iv.add(new Option(l,v));iv.value=z.iv||"ex";iv.onchange=()=>{z.iv=iv.value;cambiarEspecificacion()};row.append(iv);}
   const origin=z.origen||z.s;if(!origin.meta.conversion&&origin.meta.derivacion?.tipo!=="dummy"){
    const fq=document.createElement("select"),rule=document.createElement("select");fq.setAttribute("aria-label","Periodicidad "+role);rule.setAttribute("aria-label","Regla temporal "+role);
    for(const [k,label] of [["R/P1M","Mensual"],["R/P3M","Trimestral"],["R/P6M","Semestral"],["R/P1Y","Anual"]])fq.add(new Option(label,k));if(origin.meta.frecuencia==="R/P1D")fq.add(new Option("Diaria (origen)","R/P1D"));fq.value=z.s.meta.frecuencia;vincularReglas(fq,rule,origin.meta.frecuencia,z.s.meta.conversion?.regla,origin.meta);
    auxiliares({row,origin,fq,role,serie:z.s,aplicar:s=>{z.s=s;invalidar();pintarModelo();}});
    row.append(fq,rule,button("Aplicar frecuencia "+role,()=>{try{z.s=window.ECO_NATIVO.convertir(origin,fq.value,rule.value);invalidar();pintarModelo()}catch(e){msg.textContent=e.message}}));
   }
   window.ECO_VIGENCIA?.aviso(row,origin.meta,api.cobertura(origin.meta.id));
   row.append(button("Quitar "+role,()=>{if(role==="Y")model.y=null;else model.x=model.x.filter(x=>x!==z);invalidar();pintarModelo();}));variables.append(row);}
   actualizarRiesgo(true);
  }
  // v33: las series que calcula la plataforma (inflación mensual, salario real, brecha…) también entran al modelo.
  // Se toman de la malla mensual con su frecuencia propia y pasan por el mismo desdeOriginal.
  function derivadaCruda(k){
   const S=A.SR?.S?.[k],idx=A.SR?.idx;if(!S||!idx)return null;const f=S.f==="T"?"T":"M",paso=f==="T"?3:1;
   const pos=S.v.map((v,i)=>v!=null&&Number.isFinite(v)?i:-1).filter(i=>i>=0);if(!pos.length)return null;
   let t0=idx[pos[0]];if(f==="T")t0-=t0%3;const t1=idx[pos.at(-1)],v=[];
   for(let t=t0;t<=t1;t+=paso){const i=idx.indexOf(f==="T"?t+2:t);v.push(i>=0&&S.v[i]!=null&&Number.isFinite(S.v[i])?S.v[i]:null);}
   return {raw:{f,start:Math.floor(t0/12)+"-"+String(t0%12+1).padStart(2,"0"),v},cat:{f,nombre:S.n,unidad:S.u||"",categoria:S.cat||""}};
  }
  async function originalNativo(k,usarCanonica=true){
   if(!window.ECO_DATA?.[k]&&A.SR?.S?.[k]){const d=derivadaCruda(k);if(!d)throw Error("La serie no tiene datos");return window.ECO_NATIVO.desdeOriginal(k,d.raw,d.cat,null,window.ECO_MANIF?.id);}
   const raw=window.ECO_DATA?.[k],c=window.ECO_CAT?.series?.[k],m=window.ECO_META?.series?.[k];
   if(usarCanonica&&window.ECO_ESTADO?.armonizacion){const r=await api.armonizacion(),match=r?.detalle.find(z=>z.clave===k&&z.estado==="piloto_habilitado");if(match&&r.canonicas[match.id])return r.canonicas[match.id];}
   return window.ECO_NATIVO.desdeOriginal(k,raw,c,m,window.ECO_MANIF?.id);
  }
  function pintarOriginal(){
   const host=$("masivoOriginalResultados"),query=$("masivoOriginalQ");if(!host||!query)return;host.replaceChildren();const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();const terms=norm(query.value).trim().split(/\s+/).filter(Boolean);
   const items=Object.entries(window.ECO_CAT?.series||{}).filter(([k,c])=>window.ECO_DATA?.[k]?.v?.some(Number.isFinite)&&["M","T","A"].includes(c.f)&&terms.every(t=>norm([k,c.nombre,c.unidad,c.categoria,c.id,(c.etiquetas||[]).join(" ")].join(" ")).includes(t)));
   const propias=Object.entries(A.SR?.S||{}).filter(([k,S])=>!window.ECO_DATA?.[k]&&!/^(eph_|fx_|xp_)/.test(k)&&!S.formula&&!S.masiva&&S.v?.some(Number.isFinite)&&terms.every(t=>norm([k,S.n,S.u].join(" ")).includes(t))).map(([k,S])=>[k,{nombre:S.n,f:S.f==="T"?"T":"M",unidad:S.u||""}]);
   items.push(...propias);const q=norm(query.value).trim();items.sort((a,b)=>(norm(b[1].nombre).startsWith(q)?1:0)-(norm(a[1].nombre).startsWith(q)?1:0));
   line(host,"Resultados",items.length+" indicadores; se muestran hasta 15. Si la serie tiene historia empalmada, se usa completa.");
   for(const [k,c] of items.slice(0,15)){const row=document.createElement("div");row.className="exbar";line(row,c.nombre,k+" · "+c.f+" · "+c.unidad);for(const role of ["y","x"]){row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{const status=$("masivoOriginalEstado");try{const s=await originalNativo(k);elegirModelo(role,s,status); }catch(e){status.textContent=e.message;}}));}host.append(row);}
  }
  if(host){
   const N=window.ECO_NATIVO, data=window.EPH_SERIES, status=$("masivoEphEstado"),vista=$("masivoEphVista"),acciones=$("masivoEphAcciones");
   let ticketEPH=0,actualEPH=null;
   const guardadas=$("masivoEphRegistro");
   let lecturaRegistro=0;
   async function pintarGuardadas(aviso=""){
    const turno=++lecturaRegistro;
    const {series,excluidas,problema}=await api.estadoDerivadas();
    if(turno!==lecturaRegistro)return;
    guardadas.replaceChildren();
    line(guardadas,"Series guardadas",series.length+" verificadas en este navegador");
    const info=document.createElement("p"),acciones=document.createElement("div");
    info.className="small";info.setAttribute("role","status");info.textContent=problema||aviso;
    acciones.className="exbar";guardadas.append(info,acciones);
    if(series.length)acciones.append(button("Descargar copia JSON",()=>{
     descargarJSON({formato:"ecoarg.series.derivadas.v1",series},"series_eph.json");
    }));
    if(excluidas)acciones.append(button("Respaldar y reparar registro",()=>{
     if(!confirm("Se guardará una copia local del registro original y se conservarán solo las series verificadas. ¿Continuar?"))return;
     try{api.repararDerivadas();pintarGuardadas("Registro reparado. El respaldo original se conserva en este navegador.");}
     catch(e){info.textContent=e.message;}
    }));
    if(!problema){
     const archivo=document.createElement("input");
     archivo.type="file";archivo.accept=".json,application/json";archivo.hidden=true;
     archivo.setAttribute("aria-label","Copia de series EPH");
     archivo.onchange=async()=>{
      const f=archivo.files[0];if(!f)return;
      try{
       if(f.size>8*1024*1024)throw Error("La copia supera 8 MiB.");
       const n=await api.restaurarDerivadas(await f.text());
       pintarGuardadas("Series incorporadas: "+n+". Se conservaron las anteriores.");
      }catch(e){info.textContent=e.message;archivo.value="";}
     };
     acciones.append(button("Restaurar copia JSON",()=>archivo.click()),archivo);
     line(guardadas,"Copias locales","Solo abrí archivos propios o de confianza. La huella verifica integridad, no autoría.");
    }
    for(const z of series){
     const row=document.createElement("div");row.className="exbar";
     line(row,z.meta.titulo,z.meta.unidad+" · "+z.meta.n+" períodos de origen · "+window.ECO.periodo(z.meta.inicio,z.meta.frecuencia)+" a "+window.ECO.periodo(z.meta.fin,z.meta.frecuencia));
     const usar=async rol=>{
      try{elegirModelo(rol,await api.serieUniversal(z.meta.id),vista);}
      catch(e){info.textContent=e.message;}
     };
     row.append(button("Usar guardada como Y",()=>usar("y")),button("Añadir guardada como X",()=>usar("x")));
     if(!problema)row.append(button("Eliminar guardada",()=>{
      if(!confirm("¿Eliminar esta serie del registro local?"))return;
      try{api.eliminarDerivada(z.meta.id);pintarGuardadas("Serie eliminada.");}
      catch(e){info.textContent=e.message;}
     }));
     guardadas.append(row);
    }
   }
   window.addEventListener("storage",e=>{if(!e.key||e.key.endsWith(".series.derivadas.v1"))pintarGuardadas();});
   window.addEventListener("ecoarg-registro",()=>pintarGuardadas());
   let historiaPromise=null;
   async function manifiestoHistoria(){
    if(!historiaPromise)historiaPromise=(async()=>{const r=await fetch("eph-historica/manifiesto.json",{cache:"no-cache"});if(!r.ok)throw Error("Historia individual todavía no disponible en este despliegue");const m=await r.json();if(m.version!==1||!m.archivos||!/^[a-f0-9]{64}$/.test(m.id))throw Error("Manifiesto histórico inválido");return m;})().catch(e=>{historiaPromise=null;throw e});return historiaPromise;
   }
   async function corteHistorico(k,m){const a=m.archivos[k];if(!a)return null;if(a.archivo!=="eph-historica/eph_"+k+".json"||!/^[a-f0-9]{64}$/.test(a.sha256)||!Number.isInteger(a.bytes)||a.bytes<=0)throw Error("Entrada histórica inválida "+k);const r=await fetch(a.archivo+"?v="+a.sha256.slice(0,20));if(!r.ok)throw Error("No se pudo cargar "+k);const bytes=await r.arrayBuffer();if(bytes.byteLength!==a.bytes)throw Error("Tamaño histórico inválido "+k);const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("");if(hash!==a.sha256)throw Error("Huella histórica inválida "+k);const q=JSON.parse(new TextDecoder().decode(bytes));if(!q.ed||q.ed.length!==a.n||Object.values(q).some(v=>!Array.isArray(v)||v.length!==a.n))throw Error("Columnas históricas inválidas "+k);return q;}
   function cargarCorte(k){return new Promise((resolve,reject)=>{if(window.EPH_Q?.[k])return resolve(window.EPH_Q[k]);const sc=document.createElement("script");sc.src="microdatos/eph_"+k+".js";sc.onload=()=>{sc.remove();window.EPH_Q?.[k]?resolve(window.EPH_Q[k]):reject(Error("Base sin contenido: "+k));};sc.onerror=()=>{sc.remove();reject(Error("No se pudo cargar "+k));};document.head.append(sc);});}
   A.cargarEPHVerificada=async k=>{if(!/^\d{4}T[1-4]$/.test(k))throw Error("Trimestre inválido");if(A.MQ.includes(k))return {base:await cargarCorte(k),vintage:window.ECO_MANIF?.id||null};const m=await manifiestoHistoria(),base=await corteHistorico(k,m);if(!base)throw Error("Corte no disponible: "+k);return {base,vintage:m.id,sha256:m.archivos[k].sha256};};
   async function personalizada(){const t=++ticketEPH;actualEPH=null;vista.replaceChildren();for(const b of acciones.querySelectorAll("button"))b.disabled=true;try{const variable=$("masivoEphVar").value,tasaV=["desocupacion","actividad","empleo","informalidad"].includes(variable),spec={variable,educacion:$("masivoEphEdu").value,estadistico:tasaV?"tasa":$("masivoEphEst").value,percentil:Number($("masivoEphPct").value),poblacion:tasaV?"todos":$("masivoEphPop").value,sexo:Number($("masivoEphSexo").value),region:$("masivoEphRegion").value,edadMin:Number($("masivoEphEdadMin").value),edadMax:Number($("masivoEphEdadMax").value)},real=$("masivoEphReal").value==="real",base=$("masivoEphBase").value,historica=$("masivoEphHistoria").value==="historica",m=historica?await manifiestoHistoria():null,keys=historica?[...new Set([...(data?.q||[]),...A.MQ])].sort():A.MQ;if(t!==ticketEPH)return;let z=await N.serieEPHPersonalizadaSecuencial(keys,async k=>{if(t!==ticketEPH)throw Error("Cálculo cancelado");status.textContent="Cargando corte "+k+"…";const q=A.MQ.includes(k)?await cargarCorte(k):m?await corteHistorico(k,m):null;if(t!==ticketEPH)throw Error("Cálculo cancelado");return q;},spec,(window.ECO_MANIF?.id||"sin-version")+(m?":"+m.id:""));if(t!==ticketEPH)return;if(m)z.meta.derivacion.historia={manifest:m.id,auditoria:m.auditoria,archivos:Object.fromEntries(keys.filter(k=>m.archivos[k]).map(k=>[k,m.archivos[k].sha256])),advertencia:"Cambios de cobertura, ponderación y recolección (especialmente 2019 y pandemia) pueden afectar comparabilidad."};if(real){z=N.deflactarEPH(z,await originalNativo("ipc"),base);if(t!==ticketEPH)return;}actualEPH=z;status.textContent=z.meta.n+" trimestres válidos de "+z.observaciones.length+" · "+z.meta.unidad;line(vista,"Definición",z.meta.titulo);line(vista,"Ponderación",z.meta.derivacion.ponderador+" · se omiten cortes con N < 30"+(z.meta.derivacion.ponderador==="PONDIIO"?" o Kish < 20":"")+"; no equivale a inferencia de diseño complejo");line(vista,"Universo",z.meta.derivacion.universo);for(const d of z.meta.derivacion.diagnosticos)line(vista,d.trimestre,"N="+d.n+" · "+d.estado);for(const b of acciones.querySelectorAll("button"))b.disabled=false;}catch(e){if(t===ticketEPH)status.textContent=e.message;}}
   $("masivoEphCustomAcc").append(button("Calcular indicador personalizado",personalizada));
   $("masivoEphVar").addEventListener("change",()=>{const t=["desocupacion","actividad","empleo","informalidad"].includes($("masivoEphVar").value);$("masivoEphEst").disabled=t;$("masivoEphPop").disabled=t;$("masivoEphPct").disabled=t;});
   for(const id of ["masivoEphHistoria","masivoEphVar","masivoEphEdu","masivoEphEst","masivoEphPct","masivoEphPop","masivoEphSexo","masivoEphEdadMin","masivoEphEdadMax"])$(id).onchange=()=>{ticketEPH++;actualEPH=null;for(const b of acciones.querySelectorAll("button"))b.disabled=true;status.textContent="Configuración personalizada modificada; calculá nuevamente.";};

   for(const [k,v] of Object.entries(N.EPH_INDICADORES))$("masivoEphIndicador").add(new Option(v[0],k));
   for(const [k,v] of Object.entries(N.EPH_REGIONES))$("masivoEphRegion").add(new Option(v,k));
   $("masivoEphRegion").value="total";$("masivoEphIndicador").value="y_f";
   for(const q of data?.q||[]){$("masivoEphBase").add(new Option(q,q));}$("masivoEphBase").value=data?.q?.at(-1)||"";
   const refreshEPH=async()=>{const t=++ticketEPH;actualEPH=null;vista.replaceChildren();for(const b of acciones.querySelectorAll("button"))b.disabled=true;
   try{const indicador=$("masivoEphIndicador").value,monetario=N.EPH_INDICADORES[indicador][1]==="ARS corrientes";$("masivoEphReal").disabled=!monetario;if(!monetario)$("masivoEphReal").value="nominal";const real=$("masivoEphReal").value==="real";$("masivoEphBase").disabled=!real;
   let z=N.serieEPH(data,indicador,$("masivoEphRegion").value,window.ECO_MANIF?.id||null);
   if(real){status.textContent="Consultando IPC nacional…";const ipc=await originalNativo("ipc");if(t!==ticketEPH)return;z=N.deflactarEPH(z,ipc,$("masivoEphBase").value);}
   if(t!==ticketEPH)return;actualEPH=z;status.textContent=z.meta.n+" trimestres válidos de "+z.observaciones.length+" · "+z.meta.inicio+" a "+z.meta.fin+" · "+z.meta.unidad;
   if(real)line(vista,"Deflactor",z.meta.deflactacion.regla+" · "+z.meta.deflactacion.periodos_sin_ipc.length+" trimestres sin IPC completo (sin imputar)");
   line(vista,"Últimos valores",z.observaciones.filter(r=>r[1]!==null).slice(-4).map(([d,v])=>d.slice(0,7)+": "+v.toLocaleString("es-AR",{maximumFractionDigits:2})).join(" · "));
   for(const b of acciones.querySelectorAll("button"))b.disabled=false;
   }catch(e){if(t===ticketEPH)status.textContent=e.message;}};
   for(const role of ["y","x"])acciones.append(button(role==="y"?"Usar EPH como Y":"Añadir EPH como X",()=>{if(actualEPH)elegirModelo(role,actualEPH,vista);}));
   acciones.append(button("Agregar al Explorador y a Econometría",()=>{if(!actualEPH)return;try{const z=prepararCompleta(actualEPH);z.serie.n=actualEPH.meta.titulo.replace(/^EPH · /,"")+" (EPH, propia)";z.serie.categoria="EPH · indicadores propios";z.serie.src.fuente="INDEC · EPH, microdatos; indicador armado por el usuario";z.serie.nota="Universo: "+actualEPH.meta.derivacion.universo+". Ponderador: "+actualEPH.meta.derivacion.ponderador+". Una observación por trimestre; estimación muestral sin diseño complejo.";z.serie.ephN=(actualEPH.meta.derivacion.diagnosticos||[]).map(d=>d.n||0);const k=A.registrarMasiva(z);$("xpFq").value="T";A.xpAgregar(k);line(vista,"Análisis","Serie agregada al Explorador y disponible en Econometría.");}catch(e){line(vista,"No se pudo agregar",e.message);}}));
   acciones.append(button("Exportar serie EPH JSON",()=>{if(actualEPH)descargarJSON(actualEPH,"serie_eph.json");}));
   acciones.append(button("Guardar serie en catálogo universal",async()=>{if(!actualEPH)return;try{const z=await api.registrarDerivada(actualEPH);line(vista,"Guardada",z.meta.titulo+" · copia reproducible local");pintarGuardadas();}catch(e){line(vista,"Registro",e.message);}}));pintarGuardadas();

   function invalidarCustom(){ticketEPH++;actualEPH=null;vista.replaceChildren();for(const b of acciones.querySelectorAll("button"))b.disabled=true;$("masivoEphReal").disabled=false;$("masivoEphBase").disabled=$("masivoEphReal").value!=="real";status.textContent="Configuración personalizada: calculá nuevamente.";}
   for(const id of ["masivoEphIndicador","masivoEphRegion","masivoEphReal","masivoEphBase"])$(id).onchange=()=>{$("masivoEphCustom").open?invalidarCustom():refreshEPH();};
   $("masivoEphCustom").addEventListener("toggle",()=>{$("masivoEphCustom").open?invalidarCustom():refreshEPH();});
   $("masivoEphPicker").addEventListener("toggle",()=>{if($("masivoEphPicker").open)refreshEPH();});
  }
  function elegirModelo(role,s,feedback=ficha,origen=s){try{window.ECO_NATIVO.preparar(s);const z=s.meta.uso?window.ECO_VARIABLES.aplicar(s):{s,origen,tr:"niv"};
   const identidad=v=>v?.s.meta.id.replace(/^historia:/,"original:").replace(/^api:/,"");
   const repetida=v=>identidad(v)===identidad(z);
   if(role==="y"){if(model.x.some(repetida))throw Error("La variable ya se usa como regresor");model.y=z;}
   else{if(repetida(model.y)||model.x.some(repetida))throw Error("La variable ya está seleccionada");if(model.x.length>=6)throw Error("Máximo seis regresores");model.x.push(z);}
   invalidar();pintarModelo();line(feedback,"Modelo",role==="y"?"Dependiente seleccionada. Buscá al menos un regresor.":"Regresor añadido.");
   }catch(e){line(feedback,"Modelo",e.message);}}
  function abrirModelo(){A.ecoModo?.("catalogo");if(A.irEconometria)A.irEconometria("ts");else{location.hash="#econometria";document.querySelector('#ecoSub [data-v="ts"]')?.click();}card.scrollIntoView({block:"start"});}
  function descargarJSON(value,name){const blob=new Blob([JSON.stringify(value,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function controlesVAR(items){
   const box=document.createElement("div");box.className="meto";
   box.innerHTML='<label class="chkl"><input type="checkbox" id="masivoVarImpulsos"> Calcular impulso-respuesta (IRF) y descomposición de varianza (FEVD)</label><div id="masivoVarDetalle" hidden><p class="note">Elegí el orden de Cholesky. En el mismo período, cada innovación puede afectar a su propia variable y a las que siguen. Cambiar el orden modifica la interpretación. Todas las series del VAR son endógenas.</p><label>Horizonte en períodos<input type="number" id="masivoVarH" min="1" max="120" step="1" value="12"></label><ol id="masivoVarOrden"></ol></div>';
   variables.append(box);
   const orden=$("masivoVarOrden"),check=$("masivoVarImpulsos"),detail=$("masivoVarDetalle");
   check.onchange=()=>{detail.hidden=!check.checked;cambiarEspecificacion();};
   $("masivoVarH").oninput=cambiarEspecificacion;
   const permutation=items.map((_,i)=>i);
    function listar(){
     orden.replaceChildren();
     permutation.forEach((id,i)=>{
      const [role,z]=items[id],li=document.createElement("li");
      li.dataset.indice=String(id);li.style.overflowWrap="anywhere";
      li.append(document.createTextNode(role+" · "+(z.s.meta.titulo||z.s.meta.id)+" "));
      if(i>0){
       const mover=button("Subir "+role,()=>{
        [permutation[i-1],permutation[i]]=[id,permutation[i-1]];
        cambiarEspecificacion();listar();
        orden.children[i-1].focus();
       });
       li.append(mover);
      }
      li.tabIndex=-1;orden.append(li);
     });
    }
   listar();
  }
  function resultadoVAR(d,vars){
   const box=document.createElement("div");box.id="masivoVarResultados";
   box.innerHTML="<h4>Dinámica del VAR</h4>";out.append(box);
   const labels=d.orden.map(i=>(i?"X"+i:"Y")+" · "+(vars[i].s.meta.titulo||vars[i].s.meta.id));
   line(box,"Orden de Cholesky",labels.join(" → "));
   if(d.estado!=="calculada"){line(box,"IRF y FEVD omitidas",d.motivo);return;}
   line(box,"Interpretación",d.alcance);
   const bar=document.createElement("div");bar.className="exbar";
   function menu(label,id,options){
    const field=document.createElement("label"),sel=document.createElement("select");
    sel.style.maxWidth="100%";field.style.maxWidth="100%";
    sel.id=id;options.forEach((v,i)=>sel.add(new Option(v,String(i))));
    field.append(document.createTextNode(label),sel);bar.append(field);return sel;
   }
   const target=menu("Respuesta","masivoVarRespuesta",labels);
   const shock=menu("Innovación","masivoVarShock",labels);
   const view=menu("Vista","masivoVarVista",["Impulso-respuesta","Varianza del error de pronóstico (%)"]);
   const canvas=document.createElement("canvas"),cv=document.createElement("div");
   canvas.id="masivoVarGrafico";canvas.setAttribute("role","img");cv.className="cv sm";cv.append(canvas);
   const readout=document.createElement("p");readout.className="note";readout.setAttribute("role","status");
   const table=document.createElement("details");
   table.innerHTML='<summary>Valores por período</summary><div class="scroll"><table><thead><tr><th>Período</th><th>IRF</th><th>FEVD (%)</th></tr></thead><tbody></tbody></table></div>';
   box.append(bar,cv,readout,table);
   const fmt=x=>x.toLocaleString("es-AR",{maximumSignificantDigits:6});
   function draw(){
    const i=Number(target.value),j=Number(shock.value),fevd=view.value==="1",H=d.horizonte;
    const impact=d.irf.map(M=>M[i][j]),percent=d.fevd.map(M=>100*M[i][j]);
    const body=table.querySelector("tbody");body.replaceChildren();
    impact.forEach((value,h)=>{
     const row=body.insertRow();
     for(const x of [h,fmt(value),h?fmt(percent[h-1]):"—"])row.insertCell().textContent=String(x);
    });
    const m=vars[d.orden[i]],scale=({niv:m.s.meta.unidad||"nivel",vp:"variación porcentual",vi:"variación interanual (%)",log:"logaritmo",dif:"diferencia",b100:"índice base 100"})[m.tr];
    const title=fevd?"FEVD (%)":"Respuesta en "+scale;
    readout.textContent="Impacto inicial en "+scale+" · "+fmt(impact[0])+". A "+H+" períodos, la innovación explica el "+fmt(percent[H-1])+" % de la varianza del error de pronóstico. El impacto se mide desde 0 y la FEVD desde 1.";
    canvas.setAttribute("aria-label",title+" de "+labels[i]+" ante una innovación de "+labels[j]);
    const values=fevd?percent:impact;
    if(A.chart&&A.ds)A.chart(canvas.id,{type:"line",data:{labels:values.map((_,h)=>h+(fevd?1:0)),datasets:[A.ds(title,values,fevd?2:0,{tension:0,pointRadius:2})]},options:{scales:{x:{title:{display:true,text:"Períodos"}},y:fevd?{min:0,max:100}:{beginAtZero:true}},plugins:{tooltip:{callbacks:{label:c=>fmt(c.parsed.y)+(fevd?" %":"")}}}}});
    else cv.hidden=true;
   }
   shock.onchange=target.onchange=view.onchange=draw;draw();
  }
  function ejecutarModelo(){invalidar();try{if(!model.y||($("masivoMetodo").value!=="arima"&&!model.x.length))throw Error("Seleccioná una dependiente y al menos un regresor.");
   const method=$("masivoMetodo").value,iv=method==="iv",spec=z=>{const e=efectiva(z);return {serie:e.serie,transformacion:e.tr};},ex=model.x.filter(z=>(z.iv||"ex")==="ex"),en=model.x.filter(z=>z.iv==="en"),ins=model.x.filter(z=>z.iv==="z"),vars=iv?[model.y,...ex,...en]:[model.y,...model.x],vs=vars.map(efectiva),op={se:$("masivoMcoSe").value,desde:$("masivoMcoDesde").value||null,hasta:$("masivoMcoHasta").value||null,exploratorio:$("masivoMcoExploratorio").checked,inferenciaConvencional:$("masivoMcoInferencia").checked};
   if(method==="var"&&$("masivoVarImpulsos")?.checked){
    op.impulsos={horizonte:$("masivoVarH").valueAsNumber,orden:[...$("masivoVarOrden").children].map(li=>Number(li.dataset.indice))};
   }
   if(iv&&op.se==="hac"){
    const input=$("masivoIvLags");
    if(!input.validity.valid)throw Error("Elegí de 0 a 120 rezagos HAC enteros o dejá el campo vacío.");
    if(input.value!=="")op.lags=input.valueAsNumber;
   }
   if(["arima","vecm"].includes(method)){const req=window.ECO_NATIVO.solicitudPython(method.toUpperCase(),vars.map(z=>efectiva(z).serie),vars.map(z=>efectiva(z).tr),{...op,p:Number($("masivoOrdenP").value),q:Number($("masivoOrdenQ").value),d:Number($("masivoOrdenD").value),k_ar_diff:Number($("masivoOrdenP").value),rank:Number($("masivoRank").value)});model.solicitud=req;msg.textContent="Solicitud preparada: "+req.fechas.length+" períodos. Ejecutar Python externamente e importar el JSON resultante.";out.append(button("Descargar solicitud Python",()=>descargarJSON(req,"solicitud_"+method+".json")));line(out,"Comando","python herramientas/estimar_universal.py solicitud_"+method+".json resultado_"+method+".json");return;}const fit=method==="fgls"?window.ECO_NATIVO.estimarFGLS(E,vs.map(e=>e.serie),vs.map(e=>e.tr),op):method==="var"?window.ECO_NATIVO.estimarVAR(E,vs.map(e=>e.serie),vs.map(e=>e.tr),{...op,p:Number($("masivoOrdenP").value)}):method==="ardl"?window.ECO_NATIVO.estimarARDL(E,vs.map(e=>e.serie),vs.map(e=>e.tr),{...op,p:Number($("masivoOrdenP").value),q:Number($("masivoOrdenQ").value)}):iv?window.ECO_NATIVO.estimarIV(E,{y:spec(model.y),exogenas:ex.map(spec),endogenas:en.map(spec),instrumentos:ins.map(spec)},op):window.ECO_NATIVO.estimar(E,vs.map(e=>e.serie),vs.map(e=>e.tr),op);
   model.fit=fit;const r=fit.resultado;msg.textContent=fit.fechas.length+" observaciones completas · "+fit.fechas[0]+" a "+fit.fechas.at(-1)+" · "+fit.frecuencia+" · "+fit.interpretacion;
   if(fit.riesgo_metodologico){const w=document.createElement("div");w.className="msg warn";w.setAttribute("role","note");line(w,"Advertencia metodológica",fit.riesgo_metodologico.advertencia);line(w,"Inferencia",fit.riesgo_metodologico.inferencia==="omitida"?"Omitida":"Convencional condicional; validez no establecida");line(w,"Tamaño de muestra",fit.fechas.length+" filas de ajuste; no equivale al número de observaciones independientes.");for(const z of fit.riesgo_metodologico.variables)line(w,z.rol,z.titulo+" · "+z.frecuencia_origen+" → "+z.frecuencia_ajuste+" · "+z.observaciones_origen_disponibles+" datos de origen disponibles"+(z.periodos_origen_en_muestra===null?"":" · "+z.periodos_origen_en_muestra+" períodos de origen representados en la muestra"));out.append(w);}
   if(method==="var"&&r.dinamica)resultadoVAR(r.dinamica,vars);
   if(method==="ardl"&&r.largo_plazo){
    // La navegación reserva main section para las pantallas completas de la aplicación.
    const d=r.largo_plazo,box=document.createElement("div"),title=document.createElement("h4");
    box.id="masivoArdlLargo";title.id="masivoArdlTitulo";
    title.textContent="Multiplicadores condicionales de largo plazo";
    box.setAttribute("role","region");box.setAttribute("aria-labelledby",title.id);
    box.append(title);out.append(box);
    const fmt=v=>Number.isFinite(v)?v.toLocaleString("es-AR",{maximumSignificantDigits:7}):"No disponible";
    line(box,"Denominador",fmt(d.denominador)+" · 1 menos la suma de los coeficientes de los rezagos de Y");
    if(d.estado==="omitido")line(box,"Cálculo omitido",d.motivo);
    else{
     const escala=(k,s)=>({niv:s.meta.unidad||"nivel",vp:"variación porcentual",vi:"variación interanual (%)",log:"logaritmo",dif:"diferencia",b100:"índice base 100"})[k]||k;
     line(box,"Estabilidad","Schur · todas las raíces de la matriz compañera tienen módulo menor que 0,999.");
     line(box,"Y",vars[0].s.meta.titulo+" · "+escala(d.escala_y,vars[0].s));
     d.multiplicadores.forEach((x,i)=>{
      const s=vars[i+1].s;
      line(box,x.rol+" · "+s.meta.titulo+" ("+escala(x.escala_x,s)+")",fmt(x.valor)+" · suma de coeficientes de X = "+fmt(x.numerador));
     });
     line(box,"Cálculo",d.formula);line(box,"Interpretación",d.alcance);
    }
   }
   const table=document.createElement("table");table.className="stack";table.id="masivoCoeficientes";table.setAttribute("aria-label","Coeficientes del modelo");const th=document.createElement("thead"),hr=document.createElement("tr");
   for(const z of (method==="var"?["Ecuación y regresor","Coeficiente"]:fit.riesgo_metodologico?.inferencia==="convencional_condicional_no_validada"?["Variable","Coeficiente","Error estándar condicional","t condicional","p condicional"]:["Variable","Coeficiente","Error estándar","t","p"])){const c=document.createElement("th");c.textContent=z;hr.append(c);}th.append(hr);table.append(th);const tb=document.createElement("tbody");
   if(method==="var"){r.B.forEach((coef,j)=>{coef.forEach((v,i)=>{const row=document.createElement("tr"),name=vars[j].s.meta.titulo+" ← "+(i===0?"Constante":vars[(i-1)%vars.length].s.meta.titulo+" L"+(1+Math.floor((i-1)/vars.length)));for(const z of [name,v.toLocaleString("es-AR",{maximumSignificantDigits:7})]){const c=document.createElement("td");c.textContent=String(z);row.append(c)}tb.append(row)})});line(out,"Estabilidad",r.estado||String(r.stable));line(out,"Radio espectral",r.rho.toLocaleString("es-AR",{maximumSignificantDigits:7}));}else r.b.forEach((v,i)=>{const row=document.createElement("tr"),name=i===0?"Constante":method==="ardl"?fit.variables[i].rol+" · "+fit.variables[i].id:vs[i].serie.meta.titulo;for(const z of [name,v,r.se?.[i],r.t?.[i],r.p?.[i]]){const c=document.createElement("td");c.textContent=typeof z==="number"?(Number.isFinite(z)?z.toLocaleString("es-AR",{maximumSignificantDigits:7}):"No disponible"):String(z??"No disponible");row.append(c);}tb.append(row);});table.append(tb);out.append(table);if(!iv&&method!=="var")line(out,"R²",Number.isFinite(r.r2)?r.r2.toLocaleString("es-AR",{maximumFractionDigits:5}):"No disponible");for(const warning of r.warn||[])line(out,"Advertencia",warning.replace("en meses, no en filas","en períodos de la frecuencia original, no en filas"));
   if(iv&&r.covarianza){
    const c=r.covarianza,hac=c.tipo==="hac";
    const nombre=hac?"HAC Newey-West · Bartlett · "+c.rezagos+" rezagos de calendario ("+(c.automatico?"automático":"manual")+")":"HC1";
    line(out,"Covarianza",nombre+" · corrección "+c.correccion+" · "+c.referencia+" con "+r.df+" gl");
    if(hac&&c.rezagos){
     const d=document.createElement("details"),h=document.createElement("summary");
     h.textContent="Pares observados por rezago";d.append(h);
     if(c.automatico)line(d,"Selección automática","Parte entera de 4 × (n/100)^(2/9), con n igual al número de períodos completos.");
     line(d,"Distancia en períodos y cantidad de pares",c.pares_por_rezago.slice(1).map((n,i)=>(i+1)+" → "+n).join(" · "));
     out.append(d);
    }
   }
   if(iv&&r.primera_etapa){
    const h=document.createElement("h4");h.textContent="Relevancia de instrumentos · primera etapa";out.append(h);
    const fmt=v=>Number.isFinite(v)?v.toLocaleString("es-AR",{maximumSignificantDigits:6}):"No disponible";
    r.primera_etapa.forEach((d,i)=>{
     line(out,en[i].s.meta.titulo,"R² parcial: "+fmt(d.r2_parcial)+" · F clásico: "+fmt(d.F_clasico)+" · gl: "+(d.gl1??"—")+", "+(d.gl2??"—")+" · "+d.estado);
     const w=d.wald_exclusion;
     line(out,"Wald de exclusión",w?.estado==="calculado"?w.covarianza.toUpperCase()+" · χ²("+w.gl+") = "+fmt(w.chi2)+" · p "+(w.p<1e-12?"< 10⁻¹²":"= "+fmt(w.p)):"No estimable");
    });
    line(out,"Alcance",r.nota_primera_etapa);
   }
   if(method==="mco")window.ECO_VARIABLES_UI?.resultado({out,vars:vars.map(z=>{const e=efectiva(z);return REALES.has(z.tr)?{...z,s:e.serie,origen:e.serie,tr:e.tr}:z;}),op,fit,button,line});
   out.append(button("Exportar resultado JSON",()=>{const blob=new Blob([JSON.stringify(model.fit,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(iv?"2sls":method)+"_nativo.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
   return true;
   }catch(e){msg.textContent=e.message;return false;}}
  if(host){
   const covSelector=$("masivoMcoSe"),ivLags=$("masivoIvLags");
   let enIV=false,previo=covSelector.value,preferidaIV="hc1";
   function actualizarRezagosIV(){
    const visible=enIV&&covSelector.value==="hac";
    $("masivoIvLagsLabel").hidden=!visible;ivLags.disabled=!visible;
   }
   ivLags.oninput=cambiarEspecificacion;
   covSelector.addEventListener("change",actualizarRezagosIV);
   actualizarRezagosIV();
   const ejecutar=button("Estimar MCO",ejecutarModelo);$("masivoMetodo").onchange=()=>{const method=$("masivoMetodo").value,iv=method==="iv";ejecutar.textContent="Estimar "+({iv:"2SLS",mco:"MCO",var:"VAR",ardl:"ARDL",fgls:"FGLS",arima:"ARIMA (preparar solicitud)",vecm:"VECM (preparar solicitud)"}[method]);$("masivoIvNota").hidden=!iv;const py=["arima","vecm"].includes(method);$("masivoDinamico").hidden=!["var","ardl","arima","vecm"].includes(method);$("masivoOrdenP").min=py?"0":"1";if(!py&&Number($("masivoOrdenP").value)<1)$("masivoOrdenP").value="1";$("masivoOrdenQLabel").hidden=!["ardl","arima"].includes(method);$("masivoPython").hidden=!py;$("masivoDLabel").hidden=method!=="arima";$("masivoRankLabel").hidden=method!=="vecm";covSelector.disabled=method==="var"||method==="fgls"||py;
   if(iv!==enIV){
    if(iv)previo=covSelector.value;else preferidaIV=covSelector.value;
    covSelector.querySelector('[value="clasico"]').disabled=iv;
    covSelector.value=iv?preferidaIV:previo;enIV=iv;
   }
   actualizarRezagosIV();invalidar();pintarModelo();};$("masivoMcoAcciones").append(ejecutar,button("Elegir otras series",()=>{location.hash="#observatorio";document.querySelector('#obsSub [data-v="cat"]')?.click();panel.open=true;q.focus();}),button("Limpiar",()=>{model.y=null;model.x=[];invalidar();pintarModelo();}));for(const id of ["masivoMcoSe","masivoMcoDesde","masivoMcoHasta","masivoOrdenP","masivoOrdenQ","masivoOrdenD","masivoRank"])$(id).onchange=cambiarEspecificacion;$("masivoMcoExploratorio").onchange=()=>{invalidar();actualizarRiesgo(false)};$("masivoMcoInferencia").onchange=invalidar;$("masivoPythonResultado").onchange=async e=>{const file=e.target.files?.[0],req=model.solicitud;e.target.value="";if(!file)return;try{if(!req||file.size>10000000)throw Error("Prepará primero la solicitud correspondiente.");const g=JSON.parse(await file.text());if(model.solicitud!==req)throw Error("Cambió la especificación.");if(g.version!==1||g.metodo!==req.metodo||JSON.stringify(g.solicitud)!==JSON.stringify(req)||!g.resultado||typeof g.motor!=="string")throw Error("Resultado incompatible con la solicitud actual.");if(req.riesgo_metodologico?.inferencia==="omitida"&&Object.keys(g.resultado).some(k=>/error|pvalue|stderr|interval/i.test(k)))throw Error("El resultado contiene inferencia no autorizada.");model.fit=g;out.replaceChildren();line(out,"Motor",g.motor);line(out,"Advertencia","Resultado importado localmente; procedencia no autenticada.");const pre=document.createElement("pre");pre.textContent=JSON.stringify(g.resultado,null,2);out.append(pre,button("Exportar resultado JSON",()=>descargarJSON(g,"resultado_"+req.metodo.toLowerCase()+".json")));msg.textContent="Resultado Python importado para la solicitud actual.";}catch(err){msg.textContent=err.message;}};pintarModelo();}
  let universalSeq=0,universalPage=0,universalTimer;
  const FRT={"R/P1D":"Diaria","R/P1M":"Mensual","R/P3M":"Trimestral","R/P6M":"Semestral","R/P1Y":"Anual"};
  // v33 · una sola búsqueda: la fuente reemplaza al tipo técnico de cada resultado y las series que calcula la plataforma entran en la misma lista.
  function fuenteUniversal(m){const k=m.clave_original;if(m.origen==="original"||m.origen==="historia")return A.fuenteDe?A.fuenteDe({raw:k,key:k,fuente:window.ECO_DATA?.[k]?.fuente}):"";if(m.origen==="eph")return "EPH · INDEC, cálculo de la plataforma";if(m.origen==="derivada")return "Mi serie guardada";return m.oficial?m.oficial+" ✓":(E.fuenteCorta(m.fuente)||"")+" · datos.gob.ar";}
  function propiasUniversal(texto){const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(),terms=norm(texto).trim().split(/\s+/).filter(Boolean);if(!terms.length)return [];
   return Object.entries(A.SR?.S||{}).filter(([k,S])=>!window.ECO_DATA?.[k]&&!/^(eph_|fx_|xp_)/.test(k)&&!S.formula&&!S.masiva&&S.v?.some(Number.isFinite)&&terms.every(t=>norm([k,S.n,S.u].join(" ")).includes(t))).sort((a,b)=>(norm(b[1].n).startsWith(terms[0])?1:0)-(norm(a[1].n).startsWith(terms[0])?1:0));}
  function filaPropia(host,k,S,state){const row=document.createElement("div");row.className="exbar";row.setAttribute("role","group");row.setAttribute("aria-label",S.n+" · propia:"+k);line(row,S.n,[A.fuenteDe?A.fuenteDe({key:k,derivada:true,dep:S.dep,fuente:S.src?.fuente}):"Cálculo de la plataforma",S.f==="T"?"Trimestral":"Mensual",S.u].filter(Boolean).join(" · "));
   for(const role of ["y","x"])row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{try{const s=await originalNativo(k);elegirModelo(role,s,state)}catch(e){state.textContent=e.message;}}));host.append(row);}
  // Sin la búsqueda completa (copia local o falla de red) la lista sigue ofreciendo las series de la plataforma.
  function filasLocales(host,state,texto){const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(),terms=norm(texto).trim().split(/\s+/).filter(Boolean);if(!terms.length)return 0;
   const items=Object.entries(window.ECO_CAT?.series||{}).filter(([k,c])=>window.ECO_DATA?.[k]?.v?.some(Number.isFinite)&&["M","T","A"].includes(c.f)&&terms.every(t=>norm([k,c.nombre,c.unidad,c.categoria,c.id,(c.etiquetas||[]).join(" ")].join(" ")).includes(t))).sort((a,b)=>(norm(b[1].nombre).startsWith(terms[0])?1:0)-(norm(a[1].nombre).startsWith(terms[0])?1:0));
   for(const [k,c] of items.slice(0,15)){const row=document.createElement("div");row.className="exbar";row.setAttribute("role","group");row.setAttribute("aria-label",c.nombre+" · original:"+k);line(row,c.nombre,[A.fuenteDe?A.fuenteDe({raw:k,key:k,fuente:window.ECO_DATA[k].fuente}):"",{M:"Mensual",T:"Trimestral",A:"Anual"}[c.f],c.unidad].filter(Boolean).join(" · "));
    for(const role of ["y","x"])row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{try{const z=await originalNativo(k);elegirModelo(role,z,state)}catch(e){state.textContent=e.message;}}));host.append(row);}
   const propias=propiasUniversal(texto);for(const [k,S] of propias.slice(0,15))filaPropia(host,k,S,state);return Math.min(15,items.length)+Math.min(15,propias.length);}
  async function pintarUniversal(reset=false){if(reset)universalPage=0;const seq=++universalSeq,host=$("masivoUniversalResultados"),state=$("masivoUniversalEstado"),pag=$("masivoUniversalPag");if(!host)return;state.textContent="Buscando…";try{
   const origenSel=$("masivoOrigen").value,propias=["","propia"].includes(origenSel)&&!$("masivoUniversalF").value?propiasUniversal($("masivoUniversalQ").value):[];
   if(origenSel==="propia"){host.replaceChildren();pag.replaceChildren();state.textContent=propias.length?propias.length+" series calculadas por la plataforma"+(propias.length>15?"; se muestran 15":"")+".":"Escribí el nombre de una serie calculada por la plataforma (por ejemplo, inflación mensual o salario real).";for(const [k,S] of propias.slice(0,15))filaPropia(host,k,S,state);return;}
   const r=await api.buscarUniversal($("masivoUniversalQ").value,{agrupar:true,origen:origenSel,frecuencia:$("masivoUniversalF").value,offset:universalPage*15,limit:15});if(seq!==universalSeq)return;host.replaceChildren();pag.replaceChildren();state.textContent=(r.total+propias.length).toLocaleString("es-AR")+" resultados de "+(r.universo+(A.SR?Object.keys(A.SR.S).length:0)).toLocaleString("es-AR")+" series disponibles.";
   if(universalPage===0)for(const [k,S] of propias.slice(0,5))filaPropia(host,k,S,state);
   if(!r.total&&!propias.length){
     state.textContent=$("masivoOrigen").value==="derivada"&&r.origenes?.derivada===0?"Todavía no guardaste variables en este navegador.":"Sin coincidencias. Probá otra palabra o quitá los filtros.";
     pag.append(button("Restablecer búsqueda",()=>{for(const k of ["masivoUniversalQ","masivoOrigen","masivoUniversalF"])$(k).value="";$("masivoUniversalQ").focus();pintarUniversal(true)}));return;
   }
   for(const m of r.items){const row=document.createElement("div");row.className="exbar";row.setAttribute("role","group");row.setAttribute("aria-label",m.titulo+" · "+m.id);row.style.overflowWrap="anywhere";line(row,m.titulo,[fuenteUniversal(m),FRT[m.frecuencia]||m.frecuencia,m.unidad,m.fin?"último dato "+m.fin.slice(0,7):""].filter(Boolean).join(" · "));window.ECO_VIGENCIA?.aviso(row,m);for(const role of ["y","x"])row.append(button(role==="y"?"Usar como Y":"Añadir como X",async()=>{try{const s=await api.serieUniversal(m.id);elegirModelo(role,s,state)}catch(e){state.textContent=e.message;}}));row.append(button("Diagnóstico de serie",async()=>{try{const s=await api.serieUniversal(m.id);if(!row.isConnected)return;const prev=row.querySelector("details");if(prev)prev.remove();fichaUtilidad(s,row).open=true;}catch(e){state.textContent=e.message;}}));
   const alternativa=m.vigencia?.par?.fin>m.fin?m.vigencia.par.id:m.vigencia?.api?.nuevos&&!m.vigencia.ampliada?"api:"+m.id:null;
   if(alternativa)row.append(button(alternativa.startsWith("api:")?"Ver con los períodos más recientes":"Ver la otra versión",()=>{
    $("masivoOrigen").value=alternativa.startsWith("api:")?"api":"";
    $("masivoUniversalQ").value=alternativa.replace(/^api:/,"");pintarUniversal(true);
   }));
   host.append(row);}
   const prev=button("Anterior",()=>{universalPage--;pintarUniversal()});prev.disabled=universalPage===0;const next=button("Siguiente",()=>{universalPage++;pintarUniversal()});next.disabled=(universalPage+1)*15>=r.total;pag.append(prev,document.createTextNode(" "+(universalPage+1)+" / "+Math.max(1,Math.ceil(r.total/15))+" "),next);
   }catch(e){if(seq===universalSeq){host.replaceChildren();pag.replaceChildren();const n=filasLocales(host,state,$("masivoUniversalQ").value);state.textContent=n?n+" series de la plataforma para esta búsqueda.":e.message;}}}
  $("masivoUniversalQ")?.addEventListener("input",()=>{clearTimeout(universalTimer);universalSeq++;universalTimer=setTimeout(()=>pintarUniversal(true),180)});
  for(const id of ["masivoUniversalF","masivoOrigen"])$(id)?.addEventListener("change",()=>{clearTimeout(universalTimer);pintarUniversal(true)});
  $("masivoUniversalPicker")?.addEventListener("keydown",e=>{
   const input=$("masivoUniversalQ"),list=$("masivoUniversalResultados");
   if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
   if(e.target!==input&&!list.contains(e.target))return;
   if(e.key==="Escape"&&e.target!==input){e.preventDefault();e.stopPropagation();input.focus();return}
   if(!["ArrowDown","ArrowUp"].includes(e.key)||e.target.closest("details")!==$("masivoUniversalPicker"))return;
   const rows=[...list.children],i=rows.indexOf(e.target.closest('[role="group"]'));
   const j=i<0?(e.key==="ArrowDown"?0:rows.length-1):i+(e.key==="ArrowDown"?1:-1);
   if(!rows.length)return;
   e.preventDefault();
   if(j<0){input.focus();return;}
   const target=rows[Math.min(j,rows.length-1)].querySelector("button");
   target?.focus();
  });
  $("masivoUniversalPicker")?.addEventListener("toggle",()=>{if($("masivoUniversalPicker").open)pintarUniversal(true)});
  $("masivoOriginalQ")?.addEventListener("input",pintarOriginal);$("masivoOriginalPicker")?.addEventListener("toggle",()=>{if($("masivoOriginalPicker").open)pintarOriginal()});
  const comparador=window.ECO_COMPARAR_UI?.montar({
   A,api,button,auxiliares,descargarJSON,
   hayModelo:()=>!!model.y||!!model.x.length,
   cargarModelo:({informe,columnas},{desde,hasta})=>{
    model.y={...columnas[0]};model.x=columnas.slice(1).map(c=>({...c}));
    $("masivoMcoDesde").value=desde;
    $("masivoMcoHasta").value=hasta;
    $("masivoMetodo").value="mco";$("masivoMetodo").onchange();
    msg.textContent="Comparación preparada · "+informe.comunes.length+" períodos en común. Revisá la especificación antes de estimar.";
    abrirModelo();requestAnimationFrame(()=>{card.scrollIntoView({block:"start"});$("masivoMetodo").focus({preventScroll:true});});
   }
  });
  if(comparador){
   const vista=button("Comparar las series del modelo",()=>{
    const vars=[model.y,...model.x].filter(Boolean);
    if(!vars.length){msg.textContent="Elegí al menos una serie para abrir la comparación.";return;}
    comparador.desdeModelo(vars,$("masivoMcoDesde").value,$("masivoMcoHasta").value);
   });
   vista.id="masivoCompararModelo";$("masivoMcoAcciones").append(vista);
  }
  if(host&&comparador)window.ECO_VARIABLES_UI?.montar({
   A,api,button,comparador,abrir(vars,op,muestra){
    comparador.desdeModelo(vars,op.desde||"",op.hasta||"",{abrir:false,muestra});
    model.y=vars[0];model.x=vars.slice(1);
    $("masivoMetodo").value="mco";$("masivoMetodo").onchange();
    $("masivoMcoSe").value=op.se;$("masivoMcoDesde").value=op.desde||"";$("masivoMcoHasta").value=op.hasta||"";
    $("masivoMcoExploratorio").checked=!!op.exploratorio;$("masivoMcoInferencia").checked=!!op.inferenciaConvencional;
    actualizarRiesgo(false);
    abrirModelo();
    if(!ejecutarModelo()) {
     msg.textContent="No se pudo reestimar el proyecto. "+msg.textContent;
     comparador.invalidarRestauracion(msg.textContent);
     throw Error(msg.textContent);
    }
    msg.textContent="Proyecto abierto. "+msg.textContent;
   }
  });
  window.ECO_VIGENCIA?.montar({api,button,comparador,descargarJSON});
  // v32 · etapa 4: la serie entra al análisis con toda su historia; si empieza antes que la malla, la malla se extiende
  function prepararCompleta(s){
   const fr=String(s.meta.frecuencia||""),f=fr==="R/P1M"?"M":fr==="R/P3M"?"T":null;
   if(f){const t=[...window.ECO_MALLA.aMalla(s.observaciones,f).keys()];if(t.length)window.ECO_MALLA.extender(A.SR,Math.min(...t)-(f==="T"?2:0));}
   return window.ECO_MASIVO_PUENTE.preparar(s,A.SR.idx);
  }
    return { abrirModelo, comparador, descargarJSON, elegirModelo, host, prepararCompleta, originalNativo };
  };

  /* ======================================================================================================================
     panel · constructor de paneles con unidad, procedencia y muestra explícitas · antes panel_universal_ui.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.panel = function () {
    /* Independent panel builder: explicit observational unit, provenance and sample. */
    (function(){"use strict";
    const host=document.getElementById("ecoPan"),P=window.ECO_PANEL,E=window.ECO,N=window.ECO_NATIVO;
    if(!host||!P||!N)return;
    const card=document.createElement("div");card.className="card";card.style.gridColumn="1/-1";
    card.innerHTML='<h3>Panel con efectos fijos y aleatorios</h3><p class="note">Panel geográfico EPH o tabla propia de unidades identificadas. Los cortes individuales EPH no son un panel longitudinal.</p><label>Método<select id="puMetodo"><option value="fe">Efectos fijos</option><option value="re">Efectos aleatorios (balanceado)</option></select></label><label>Origen<select id="puOrigen"><option value="eph">Aglomerados EPH</option><option value="propio">Tabla propia (tabulaciones)</option></select></label><div id="puEPH"><label>Dependiente<select id="puY"></select></label><div><b>Regresores</b><div class="chk" id="puX"></div></div><div class="exbar"><label>Desde<select id="puDesde"></select></label><label>Hasta<select id="puHasta"></select></label></div><p class="note">Indicadores en unidades originales. Los ingresos son nominales; advertencia: cambios de cuestionario y cobertura pueden afectar comparabilidad.</p></div><div id="puPropio" hidden><label>Tabla TSV: unidad, período, Y, X1… (encabezado obligatorio)<textarea id="puDatos" rows="6" placeholder="unidad&#9;periodo&#9;Y&#9;X1"></textarea></label><label>Fuente de identificación longitudinal<input id="puFuente" type="text" maxlength="200"></label><label><input type="checkbox" id="puIdentidad"> Confirmo que cada identificador representa la misma unidad en el tiempo.</label></div><label><input type="checkbox" id="puTiempo"> Efectos fijos de tiempo (requiere panel balanceado)</label><div id="puAcc"></div><p id="puEstado" role="status" class="note">Estimación pendiente.</p><div id="puSalida"></div>';
    host.prepend(card);
    const $=id=>document.getElementById(id),button=(t,f)=>{const b=document.createElement("button");b.type="button";b.className="btn alt";b.textContent=t;b.onclick=f;return b;};
    const add=(el,t)=>{const p=document.createElement("p");p.textContent=t;el.append(p);};
    let fit=null;
    const labels=N.EPH_INDICADORES;
    for(const [k,v] of Object.entries(labels)){
     $("puY").add(new Option(v[0],k));const l=document.createElement("label"),i=document.createElement("input");i.type="checkbox";i.value=k;i.checked=k==="act";l.append(i,document.createTextNode(" "+v[0]));$("puX").append(l);
    }
    $("puY").value="des";
    // v56: los trimestres salen del panel por aglomerado, que se carga a pedido
    ECO_DIFERIDO.alCargar("eph_aglo",()=>{const qs=[...new Set((window.EPH_AGLO||[]).map(r=>r.q))].sort();
    for(const q of qs)for(const id of ["puDesde","puHasta"])$(id).add(new Option(q,q));$("puHasta").value=qs.at(-1)||"";});
    function invalidate(){fit=null;$("puSalida").replaceChildren();$("puEstado").textContent="Estimación pendiente.";exportar.disabled=true;}
    function parse(s){
     if(s.length>8000000)throw Error("Tabla demasiado extensa");
     const lines=s.trim().split(/\r?\n/);const h=lines.shift().split("\t").map(x=>x.trim());if(h.length<4||h.length>15||h[0]!=="unidad"||h[1]!=="periodo"||h[2]!=="Y"||new Set(h).size!==h.length||h.some(x=>!x))throw Error("Encabezado requerido: unidad, periodo, Y y regresores separados por tabulaciones.");
     const rows=lines.map((line,i)=>{const c=line.split("\t").map(x=>x.trim());if(c.length!==h.length||!c[0]||!c[1]||c.slice(2).some(v=>!v||!Number.isFinite(Number(v))))throw Error("Fila inválida "+(i+2));return {id:c[0],periodo:c[1],y:Number(c[2]),x:c.slice(3).map(Number)};});
     return {rows,nombres:h.slice(3),op:{identidadVerificada:$("puIdentidad").checked,fuenteIdentidad:$("puFuente").value.trim(),tiempo:$("puTiempo").checked},excluidas:0};
    }
    function run(){if($("puOrigen").value==="eph"&&!ECO_DIFERIDO.listo("eph_aglo")){$("puEstado").textContent="Cargando el panel por aglomerado…";ECO_DIFERIDO.cargar("eph_aglo").then(run,e=>{$("puEstado").textContent=e.message;});return;}invalidate();try{let sample;
     if($("puOrigen").value==="eph"){const x=[...$("puX").querySelectorAll("input:checked")].map(i=>i.value),y=$("puY").value;
     sample=P.desdeEPH(window.EPH_AGLO,y,x,{desde:$("puDesde").value,hasta:$("puHasta").value,tiempo:$("puTiempo").checked});sample.nombres=x.map(k=>labels[k][0]);sample.y=labels[y][0];}
     else sample=parse($("puDatos").value);
     const re=$("puMetodo").value==="re";fit=re?P.estimarRE(E,sample.rows,sample.op):P.estimar(E,sample.rows,sample.op);fit.variables=re?["Constante",...sample.nombres]:sample.nombres;fit.dependiente=sample.y||"Y";fit.excluidas=sample.excluidas;fit.vintage=$("puOrigen").value==="eph"?window.ECO_MANIF?.id||null:null;
     const out=$("puSalida");add(out,fit.estructura.unidad+" · "+fit.n+" filas · "+fit.g+" unidades · "+fit.t+" períodos · "+(fit.estructura.balanceado?"balanceado":"no balanceado")+" · "+fit.excluidas+" filas excluidas");if(re)add(out,"Theta: "+fit.theta.toPrecision(5)+" · varianza idiosincrática: "+fit.sigma_e2.toPrecision(6)+" · varianza individual: "+fit.sigma_alpha2.toPrecision(6)+(fit.varianza_truncada?" (truncada a cero)":""));else add(out,"R² within: "+fit.r2_within.toFixed(5)+" · grados de libertad: "+fit.df);
     const table=document.createElement("table");table.className="stack";const head=table.createTHead().insertRow();for(const t of ["Regresor","Coeficiente","Error estándar cluster"]){const th=document.createElement("th");th.textContent=t;head.append(th);}const tb=table.createTBody();
     fit.b.forEach((v,j)=>{const row=tb.insertRow();for(const value of [fit.variables[j],v.toPrecision(7),fit.se?fit.se[j].toPrecision(7):"Omitido"]){row.insertCell().textContent=value;}});out.append(table);for(const a of fit.advertencias)add(out,a);if(!fit.se)add(out,"Inferencia omitida: menos de 20 unidades.");$("puEstado").textContent="Estimación completada · "+fit.efectos;exportar.disabled=false;
     }catch(e){$("puEstado").textContent=e.message;}}
    const exportar=button("Exportar resultado panel JSON",()=>{if(!fit)return;const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(fit,null,2)],{type:"application/json"}));a.href=u;a.download=fit.metodo.toLowerCase()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});exportar.disabled=true;
    $("puAcc").append(button("Estimar el panel",run),exportar);
    $("puOrigen").onchange=()=>{$("puEPH").hidden=$("puOrigen").value!=="eph";$("puPropio").hidden=$("puOrigen").value!=="propio";invalidate();};
    $("puMetodo").onchange=()=>{const re=$("puMetodo").value==="re";if(re)$("puTiempo").checked=false;$("puTiempo").disabled=re;invalidate();};
    for(const id of ["puY","puX","puDesde","puHasta","puTiempo","puDatos","puFuente","puIdentidad"])$(id).addEventListener("input",invalidate);

    // Separate 2x2 longitudinal design; no implicit treatment coding.
    const dc=document.createElement("div");dc.className="card";dc.style.gridColumn="1/-1";dc.innerHTML='<h3>Diferencias en diferencias · panel 2 × 2 propio</h3><p class="note">Una fila por unidad y período. Grupo tratado constante (0/1), dos períodos y resultado numérico. No es un estimador para cortes repetidos o adopción escalonada.</p><label>Tabla TSV<textarea id="duDatos" rows="6" placeholder="unidad&#9;periodo&#9;tratado&#9;Y"></textarea></label><div class="exbar"><label>Período previo<input id="duPre"></label><label>Período posterior<input id="duPost"></label></div><label>Fuente de identidad longitudinal<input id="duFuente" maxlength="200"></label><label><input type="checkbox" id="duIdentidad"> Confirmo identidad longitudinal.</label><label><input type="checkbox" id="duAsignacion"> La asignación y dependencia se evalúan a nivel de unidad; comprendo las condiciones de inferencia.</label><div id="duAcc"></div><p id="duEstado" role="status"></p><div id="duSalida"></div>';host.append(dc);
    let didFit=null;
    function clearDid(){didFit=null;$("duSalida").replaceChildren();$("duEstado").textContent="Estimación pendiente.";didExport.disabled=true;}
    function runDid(){clearDid();try{
     const raw=$("duDatos").value;if(raw.length>8000000)throw Error("Tabla demasiado extensa");
     const lines=raw.trim().split(/\r?\n/);if(lines.shift().split("\t").map(v=>v.trim()).join(",")!=="unidad,periodo,tratado,Y")throw Error("Encabezado requerido: unidad, periodo, tratado, Y.");
     const rows=lines.map((l,i)=>{const c=l.split("\t").map(v=>v.trim());if(c.length!==4||!c[0]||!c[1]||!["0","1"].includes(c[2])||!c[3]||!Number.isFinite(Number(c[3])))throw Error("Fila inválida "+(i+2));return {id:c[0],periodo:c[1],tratado:Number(c[2]),y:Number(c[3])};});
     didFit=P.estimarDiD(rows,{pre:$("duPre").value.trim(),post:$("duPost").value.trim(),identidadVerificada:$("duIdentidad").checked,fuenteIdentidad:$("duFuente").value.trim()});
     if(!$("duAsignacion").checked){didFit.se=null;didFit.inferencia="omitida_asignacion_no_declarada";}
     const o=$("duSalida");add(o,"Diferencia en diferencias: "+didFit.att.toPrecision(7));add(o,"Control: "+didFit.n_control+" unidades · cambio "+didFit.cambios[0].toPrecision(6));add(o,"Tratado: "+didFit.n_tratado+" unidades · cambio "+didFit.cambios[1].toPrecision(6));add(o,"Error estándar: "+(didFit.se===null?"Omitido":didFit.se.toPrecision(6)));for(const a of didFit.advertencias)add(o,a);$("duEstado").textContent="Estimación completada";didExport.disabled=false;
     }catch(e){$("duEstado").textContent=e.message;}}
    const didExport=button("Exportar resultado DiD JSON",()=>{if(!didFit)return;const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(didFit,null,2)],{type:"application/json"}));a.href=u;a.download="did_panel.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});didExport.disabled=true;$("duAcc").append(button("Estimar DiD de panel",runDid),didExport);for(const id of ["duDatos","duPre","duPost","duFuente","duIdentidad","duAsignacion"])$(id).addEventListener("input",clearDid);
    window.APP.panelUniversal={get resultado(){return fit;},get did(){return didFit;}};

    })();
  };

  /* ======================================================================================================================
     didCortes · DiD con cortes repetidos · antes did_cortes_ui.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.didCortes = function () {
    (function(){"use strict";
    const A=window.APP,D=window.ECO_DID_CORTES,host=document.getElementById("ecoDid");if(!A||!D||!host)return;
    const card=document.createElement("div");card.className="card";card.style.gridColumn="1/-1";card.innerHTML='<h3>DiD · cortes transversales repetidos EPH</h3><p class="note">Contraste ponderado entre dos cortes independientes; los individuos no se siguen longitudinalmente. Seleccioná grupos regionales estables y no solapados.</p><div class="exbar"><label>Previo<select id="dcPre"></select></label><label>Posterior<select id="dcPost"></select></label><label>Resultado<select id="dcY"></select></label></div><div id="dcGrupos" class="exbar"></div><div class="exbar"><label>Sexo<select id="dcSexo"><option value="0">Ambos</option><option value="1">Varones</option><option value="2">Mujeres</option></select></label><label>Edad mínima<input id="dcMin" type="number" min="14" max="120" value="14"></label><label>Edad máxima<input id="dcMax" type="number" min="14" max="120" value="120"></label></div><label><input type="checkbox" id="dcConfirm">Confirmo que los grupos y universos son comparables según mi diseño de investigación.</label><div id="dcAcc"></div><p id="dcEstado" role="status"></p><div id="dcSalida"></div>';host.prepend(card);
    const $=id=>document.getElementById(id),add=(el,t)=>{const p=document.createElement("p");p.textContent=t;el.append(p);},button=(t,f)=>{const b=document.createElement("button");b.type="button";b.className="btn alt";b.textContent=t;b.onclick=f;return b;};
    const qs=(window.EPH_SERIES?.q||[]).slice().sort();
    for(const k of qs)for(const id of ["dcPre","dcPost"])$(id).add(new Option(k,k));$("dcPost").value=qs.at(-1)||"";
    for(const [k,v] of Object.entries(D.outcomes))$("dcY").add(new Option(v.nombre,k));$("dcY").value="ocupado";
    for(const [k,v] of Object.entries(A.RGN)){const l=document.createElement("label"),sel=document.createElement("select");sel.id="dcGrupo"+k;l.textContent=v;for(const [a,b] of [["excluir","Excluir"],["control","Control"],["tratado","Tratado"]])sel.add(new Option(b,a));l.append(sel);$("dcGrupos").append(l);}
    let fit=null,ticket=0;
    function clear(){ticket++;fit=null;$("dcSalida").replaceChildren();$("dcEstado").textContent="Estimación pendiente.";exportar.disabled=true;}
    async function run(){clear();const t=ticket;try{const pre=$("dcPre").value,post=$("dcPost").value,tratadas=[],control=[];for(const k of Object.keys(A.RGN)){const v=$("dcGrupo"+k).value;if(v==="tratado")tratadas.push(+k);else if(v==="control")control.push(+k);}
    const op={pre,post,tratadas,control,resultado:$("dcY").value,sexo:+$("dcSexo").value,edadMin:+$("dcMin").value,edadMax:+$("dcMax").value,gruposComparables:$("dcConfirm").checked};
    if(!op.gruposComparables||pre>=post||!tratadas.length||!control.length)throw Error("Seleccioná dos períodos cronológicos, grupos disjuntos y confirmá comparabilidad.");
    $("dcEstado").textContent="Cargando cortes…";const a=await A.cargarEPHVerificada(pre);if(t!==ticket)return;const b=await A.cargarEPHVerificada(post);if(t!==ticket)return;fit=D.estimar({[pre]:a.base,[post]:b.base},op);fit.fuentes={[pre]:{vintage:a.vintage,sha256:a.sha256||null},[post]:{vintage:b.vintage,sha256:b.sha256||null}};
    const o=$("dcSalida");add(o,"DiD descriptivo: "+fit.att.toPrecision(7)+" · "+fit.unidad);const table=document.createElement("table");table.className="stack";const head=table.createTHead().insertRow();for(const v of ["Período","Grupo","Media ponderada","N","Kish"]){const th=document.createElement("th");th.textContent=v;head.append(th);}const tb=table.createTBody();for(const c of fit.celdas){const row=tb.insertRow();for(const v of [c.periodo,c.grupo?"Tratado":"Control",c.media.toPrecision(6),c.n,c.kish.toFixed(1)])row.insertCell().textContent=v;}o.append(table);add(o,"Inferencia omitida");for(const v of fit.advertencias)add(o,v);$("dcEstado").textContent="Estimación completada";exportar.disabled=false;
    }catch(e){if(t===ticket)$("dcEstado").textContent=e.message;}}
    const exportar=button("Exportar DiD cortes JSON",()=>{if(!fit)return;const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(fit,null,2)],{type:"application/json"}));a.href=u;a.download="did_cortes_eph.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});exportar.disabled=true;$("dcAcc").append(button("Estimar DiD de cortes repetidos",run),exportar);
    for(const id of ["dcPre","dcPost","dcY","dcSexo","dcMin","dcMax","dcConfirm","dcGrupos"])$(id).addEventListener("input",clear);
    A.didCortes={get resultado(){return fit;}};
    })();
  };

  /* ======================================================================================================================
     didEscalonado · DiD escalonado · antes did_escalonado_ui.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.didEscalonado = function () {
    (function(){"use strict";
    const D=window.ECO_DID_ESCALONADO,A=window.APP,host=document.getElementById("ecoStg");if(!D||!A||!host)return;
    const card=document.createElement("div");card.className="card";card.style.gridColumn="1/-1";card.innerHTML='<h3>DiD escalonado con datos propios · estudio de eventos</h3><p class="note">Panel propio balanceado. Una fila por unidad y período; adopción constante por unidad, nunca tratados con NA. Se estima por cohorte y período usando el último período previo como referencia.</p><label>Tabla TSV<textarea id="deDatos" rows="7" placeholder="unidad&#9;periodo&#9;adopcion&#9;Y"></textarea></label><label>Períodos en orden cronológico (separados por coma)<input id="dePeriodos" placeholder="2019,2020,2021,2022"></label><label>Controles<select id="deControl"><option value="no_tratado_aun">Nunca tratados o aún no tratados</option><option value="nunca">Solo nunca tratados</option></select></label><label>Fuente de identidad longitudinal<input id="deFuente" maxlength="200"></label><label><input type="checkbox" id="deIdentidad">Confirmo que cada identificador representa la misma unidad en todo el panel.</label><label><input type="checkbox" id="deConfirm">Confirmo adopción absorbente, calendario y comparabilidad del diseño.</label><div id="deAcc"></div><p id="deEstado" role="status"></p><div id="deSalida"></div>';host.prepend(card);
    const $=id=>document.getElementById(id),add=(o,s)=>{const p=document.createElement("p");p.textContent=s;o.append(p);},btn=(s,f)=>{const b=document.createElement("button");b.type="button";b.className="btn alt";b.textContent=s;b.onclick=f;return b;};
    let fit=null;
    function clear(){fit=null;$("deSalida").replaceChildren();$("deEstado").textContent="Estimación pendiente.";exp.disabled=true;}
    function table(o,head,rows){const t=document.createElement("table");t.className="stack";const h=t.createTHead().insertRow();for(const v of head){const th=document.createElement("th");th.textContent=v;h.append(th);}const b=t.createTBody();for(const r of rows){const tr=b.insertRow();for(const v of r)tr.insertCell().textContent=v;}const wrap=document.createElement("div");wrap.className="scroll";wrap.append(t);o.append(wrap);}
    const fmt=x=>x===null?"Sin soporte":x.toPrecision(6);
    function graph(o,events){const n=events.filter(x=>x.att!==null);if(!n.length)return;const lo=Math.min(0,...n.map(x=>x.att)),hi=Math.max(0,...n.map(x=>x.att)),span=hi-lo||1,first=events[0].evento,last=events.at(-1).evento;
     const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 600 240");svg.setAttribute("width","100%");svg.setAttribute("role","img");svg.setAttribute("aria-label","Contrastes grupo-tiempo por horizonte, sin intervalos de confianza");
     const elem=(tag,attrs)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));svg.append(el);return el;};
     const x=e=>48+(e-first)/Math.max(1,last-first)*530,y=v=>20+(hi-v)/span*180;
     elem("line",{x1:48,x2:578,y1:y(0),y2:y(0),stroke:"currentColor","stroke-opacity":".5"});for(const e of events){if(e.att!==null){elem("circle",{cx:x(e.evento),cy:y(e.att),r:4,fill:"currentColor"});const t=elem("text",{x:x(e.evento),y:y(e.att)-8,"font-size":11,"text-anchor":"middle",fill:"currentColor"});t.textContent=fmt(e.att);}const t=elem("text",{x:x(e.evento),y:225,"font-size":10,"text-anchor":"middle",fill:"currentColor"});if(events.length<=15||e.evento===-1||e.evento===0||e.evento===first||e.evento===last)t.textContent=e.evento;}
     o.append(svg);
    }
    function run(){clear();try{const raw=$("deDatos").value;if(raw.length>8000000)throw Error("Tabla demasiado extensa");const lines=raw.trim().split(/\r?\n/);if(lines.shift().split("\t").map(x=>x.trim()).join(",")!=="unidad,periodo,adopcion,Y")throw Error("Encabezado requerido: unidad, periodo, adopcion, Y.");
     const rows=lines.map((l,i)=>{const c=l.split("\t").map(v=>v.trim());if(c.length!==4||!c[0]||!c[1]||!c[2]||!c[3]||!Number.isFinite(Number(c[3])))throw Error("Fila inválida "+(i+2));return {id:c[0],periodo:c[1],adopcion:c[2]==="NA"?null:c[2],y:Number(c[3])};});
     fit=D.estimar(rows,{periodos:$("dePeriodos").value.split(",").map(v=>v.trim()),control:$("deControl").value,identidadVerificada:$("deIdentidad").checked,fuenteIdentidad:$("deFuente").value.trim(),disenoConfirmado:$("deConfirm").checked});
     const o=$("deSalida");add(o,fit.estructura.unidades+" unidades · "+fit.estructura.periodos+" períodos · "+fit.cohortes.length+" cohortes · inferencia omitida");graph(o,fit.eventos);table(o,["Horizonte","Contraste","Cohortes con soporte","Unidades"],fit.eventos.map(e=>[e.evento,fmt(e.att),e.cohortes.length+"/"+e.cohortes_posibles,e.unidades_tratadas]));
     const d=document.createElement("details"),summary=document.createElement("summary");summary.textContent="Resultados por cohorte y período";d.append(summary);table(d,["Cohorte","Período","Referencia","Contraste","Tratados","Controles","Estado"],fit.celdas.map(c=>[c.cohorte,c.periodo,c.base,fmt(c.att),c.n_tratado,c.n_control,c.estado]));o.append(d);for(const a of fit.advertencias)add(o,a);$("deEstado").textContent="Estimación completada";exp.disabled=false;
     }catch(e){$("deEstado").textContent=e.message;}}
    const exp=btn("Exportar estudio de eventos JSON",()=>{if(!fit)return;const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(fit,null,2)],{type:"application/json"}));a.href=u;a.download="did_escalonado.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});exp.disabled=true;$("deAcc").append(btn("Estimar DiD escalonado universal",run),exp);for(const id of ["deDatos","dePeriodos","deControl","deFuente","deIdentidad","deConfirm"])$(id).addEventListener("input",clear);A.didEscalonado={get resultado(){return fit;}};
    })();
  };

  /* ======================================================================================================================
     modo · una sola regresión de series de tiempo (especificaciones armadas o catálogo) · antes econometria_modo.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.modo = function () {
    /* v33 · Una sola Econometría de series de tiempo.
       La vista de regresión tenía dos estimadores completos uno debajo del otro: el de las especificaciones
       armadas (traspaso, Phillips…) y el que acepta cualquier serie del catálogo con su frecuencia original.
       Ahora se elige con qué series trabajar y se ve un solo estimador por vez. Los dos usan el mismo E.ols. */
    (function () {
      "use strict";
      const host = document.getElementById("ecoTs"), card = document.getElementById("masivoMco");
      if (!host || !card) return;
      const A = window.APP || (window.APP = {});
      const bar = document.createElement("div");
      bar.className = "ecoModo"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Series del modelo");
      bar.innerHTML = '<span class="small mute">Series del modelo</span>' +
        '<button type="button" data-modo="armadas" aria-pressed="true">Especificaciones armadas</button>' +
        '<button type="button" data-modo="catalogo" aria-pressed="false">Cualquier serie</button>' +
        '<p class="small mute" id="ecoModoNota" style="margin:4px 0 0;flex-basis:100%"></p>';
      host.prepend(bar);
      const NOTA = {
        armadas: "Modelos listos (traspaso, Phillips, salarios…) o una especificación propia con las series principales, con rezagos, diagnósticos y pronóstico.",
        catalogo: "Elegí la dependiente y hasta seis regresores entre todas las series, en su frecuencia original. También MCO con instrumentos, VAR, ARDL y FGLS."
      };
      function modo(m) {
        m = m === "catalogo" ? "catalogo" : "armadas";
        host.classList.toggle("modo-catalogo", m === "catalogo");
        bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.modo === m)));
        document.getElementById("ecoModoNota").textContent = NOTA[m];
        if (m === "armadas") requestAnimationFrame(() => A.CH?.tsChart?.resize?.());
        return m;
      }
      A.ecoModo = modo;
      bar.addEventListener("click", e => { const b = e.target.closest("button[data-modo]"); if (b) modo(b.dataset.modo); });
      // cualquier camino que lleve al estimador del catálogo (Explorador, constructor EPH, guías) abre ese modo
      card.addEventListener("focusin", () => modo("catalogo"));
      const st = document.createElement("style");
      st.textContent = ".ecoModo{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 4px}" +
        ".ecoModo button{min-height:40px;border:1px solid var(--line);background:var(--panel);color:inherit;border-radius:20px;padding:6px 14px;cursor:pointer;font:inherit;font-size:14px}" +
        ".ecoModo button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}" +
        "#ecoTs:not(.modo-catalogo)>#masivoMco{display:none}#ecoTs.modo-catalogo>:not(#masivoMco):not(.ecoModo){display:none}";
      document.head.appendChild(st);
      modo("armadas");
    })();
  };

  /* ======================================================================================================================
     constructor · constructor de modelos con series de tiempo · antes constructor.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.constructor = function () {
    /* constructor.js · v35 (Etapa 6): constructor de modelos de Econometría.
       Espacio de variables a la izquierda (hasta 12 series de la plataforma, del catálogo ampliado o propias en CSV, cada una con su
       transformación y su regla de frecuencia) y, a la derecha, un único desplegable «Modelo» que corre sobre esas mismas series:
       regresión (MCO, MCGF, MC2E, ARDL), integración, cointegración y causalidad, VAR e impulso-respuesta, y pronóstico con backtesting.
       Cada resultado trae su receta (de dónde sale cada serie y qué se le hizo) y la estadística descriptiva de la muestra.
       El modo «Microdatos EPH» arma modelos de corte transversal con los microdatos individuales.
       Las cuentas están en constructor_motor.js, series_pruebas.js, core.js y nucleo_series.js; acá solo se arma la vista. */
    (function () {
      "use strict";
      const A = window.APP, E = window.ECO, N = window.ECO_NATIVO, C = window.ECO_CONSTRUCTOR, ST = window.ECO_ST, NU = window.ECO_NUCLEO;
      const host = document.getElementById("ecoMod");
      if (!A || !E || !N || !C || !host) return;
      // los controles del constructor se arman y desarman según el modelo: los proyectos guardados no los registran uno por uno
      host.dataset.efimero = "1";
      const { $, esc, nf, SR, chart, ds } = A;
      const S = SR.S, api = () => (A.masivo && A.masivo.api) || null;
      const MAXV = 12;
      const pTxt = p => p == null || !isFinite(p) ? "–" : p < 0.001 ? "<0,001" : nf(p, 3);
      const num = (v, d = 3) => v == null || !isFinite(v) ? "–" : Math.abs(v) >= 1e5 ? v.toLocaleString("es-AR", { maximumSignificantDigits: 6 }) : nf(v, d);
      const estrellas = p => p == null ? "" : p < 0.01 ? "***" : p < 0.05 ? "**" : p < 0.1 ? "*" : "";
      const FRN = { D: "diaria", M: "mensual", T: "trimestral", S: "semestral", A: "anual" };
      // transformaciones del espacio: «etapa base|transformación»
      const TRS = [
        ["orig|niv", "Nivel (sin transformar)", ""], ["orig|log", "Logaritmo natural", "log "], ["orig|vp", "Var. % contra el período anterior", "var. % de "], ["orig|vi", "Var. % interanual", "var. % interanual de "],
        ["orig|dif", "Diferencia", "diferencia de "], ["orig|dlog", "Dif. logarítmica ×100", "dif. log. de "], ["orig|b100", "Índice base 100", "índice de "],
        ["real|niv", "Real (descontada la inflación)", "real de "], ["real|log", "Real, en logaritmo", "log real de "], ["real|dlog", "Real, dif. logarítmica ×100", "dif. log. real de "], ["real|vi", "Real, var. % interanual", "var. % interanual real de "],
        ["desest|niv", "Desestacionalizada", "desest. "], ["desest|log", "Desestacionalizada, en logaritmo", "log desest. "], ["desest|dlog", "Desestacionalizada, dif. log. ×100", "dif. log. desest. de "],
        ["realdesest|dlog", "Real desestacionalizada, dif. log. ×100", "dif. log. real desest. de "]
      ];
      const MODELOS = {
        mco: { g: "Regresión", n: "MCO", d: "La regresión lineal estándar. Con errores HAC, robusta a heterocedasticidad y autocorrelación." },
        mcgf: { g: "Regresión", n: "MCGF (heterocedasticidad)", d: "Mínimos cuadrados generalizados factibles: pondera cada observación según una varianza estimada que cambia en el tiempo." },
        mc2e: { g: "Regresión", n: "MC2E (variables instrumentales)", d: "Para una explicativa endógena: se instrumenta con variables que la afectan pero no a la dependiente de forma directa. Marcá el rol de cada explicativa." },
        ardl: { g: "Regresión", n: "ARDL (rezagos distribuidos)", d: "La dependiente con p rezagos propios y cada explicativa con q rezagos, más el efecto de largo plazo con su error estándar." },
        coi: { g: "Dinámica entre variables", n: "Integración, cointegración y causalidad", d: "Orden de integración, Engle-Granger y Johansen, causalidad de Toda-Yamamoto y Granger, VECM y correlograma de residuos." },
        var: { g: "Dinámica entre variables", n: "VAR e impulso-respuesta", d: "Vector autorregresivo con selección de rezagos, causalidad de Granger, estabilidad e impulso-respuesta ortogonalizado con bandas por remuestreo." },
        pro: { g: "Proyección", n: "Pronóstico y backtesting", d: "Pronóstico con un AR(p) y bandas del 80% y 95%, y backtesting de origen móvil contra el paseo aleatorio y la media." }
      };
      const EVENTOS = [
        { n: "Pandemia (2T2020–4T2020)", tipo: "pulso", inicio: "2020-04-01", fin: "2020-12-01" },
        { n: "Devaluación de diciembre de 2023", tipo: "pulso", inicio: "2023-12-01", fin: "" },
        { n: "Salida del cepo (abril de 2025)", tipo: "escalon", inicio: "2025-04-01", fin: "" },
        { n: "PASO 2019 y cepo (agosto–septiembre de 2019)", tipo: "pulso", inicio: "2019-08-01", fin: "2019-09-01" }
      ];
      const TIPOD = { pulso: "Pulso", escalon: "Escalón", quiebre: "Quiebre de tendencia", tendencia: "Tendencia lineal" };
      // Modelos típicos: cargan las variables del espacio y la especificación; el usuario los modifica
      // v: [clave, "base|tr", regla de agregación (opcional)]; y y x son posiciones en v
      const CASOS = [
        { k: "phc", tema: "Inflación y precios", n: "Curva de Phillips clásica (inflación y desocupación)", v: [["infm", "orig|niv", "compuesta_pct"], ["desoc", "orig|niv"]], m: "mco", y: 0, x: [[1, "0,1"]], yl: 1, d: "Inflación trimestral contra la tasa de desocupación de la EPH, con la inflación del trimestre anterior (inercia). Una curva de Phillips implica un coeficiente negativo de la desocupación." },
        { k: "phe", tema: "Inflación y precios", n: "Phillips con expectativas (REM)", v: [["infm", "orig|niv"], ["reme", "orig|niv"], ["emaea", "orig|niv"], ["dep", "orig|niv"]], m: "mco", y: 0, x: [[1, "0"], [2, "0"], [3, "0"]], yl: 1, d: "Inflación mensual contra la inflación esperada por el REM, la actividad y la depreciación del mes." },
        { k: "pt", tema: "Inflación y precios", n: "Traspaso del dólar a precios", v: [["infm", "orig|niv"], ["dep", "orig|niv"]], m: "mco", y: 0, x: [[1, "0-3"]], yl: 1, d: "Cuánto de una depreciación pasa a la inflación y en cuántos meses. El traspaso acumulado combina los coeficientes de la depreciación con la inercia." },
        { k: "ptt", tema: "Política monetaria, dinero y tasas", n: "Traspaso de tasas (política a plazo fijo)", v: [["pf30", "orig|niv"], ["tpm", "orig|niv"], ["badlar", "orig|niv"]], m: "mco", y: 0, x: [[1, "0-2"]], yl: 0, hasta: "2025-06-01", d: "Cuánto de un cambio en la tasa de política pasa a la tasa de plazo fijo. La tasa de política termina en junio de 2025: para extender la muestra, destildá la tasa de política y usá BADLAR (ya está en tus variables)." },
        { k: "okun", tema: "Actividad, empleo y sector externo", n: "Ley de Okun (desocupación y crecimiento)", v: [["desoc", "orig|dif"], ["pibra", "orig|niv"]], m: "mco", y: 0, x: [[1, "0"]], yl: 0, d: "Cambio trimestral de la desocupación contra el crecimiento interanual del PIB real. Okun implica un coeficiente negativo." },
        { k: "taylor", tema: "Política monetaria, dinero y tasas", n: "Regla de Taylor", v: [["badlar", "orig|niv"], ["infa", "orig|niv"], ["emaea", "orig|niv"]], m: "mco", y: 0, x: [[1, "0"], [2, "0"]], yl: 1, d: "La tasa de interés contra la inflación y la actividad, con la tasa rezagada (suavizamiento). Una regla activa tiene un efecto de largo plazo de la inflación mayor que 1." },
        { k: "dm", tema: "Política monetaria, dinero y tasas", n: "Demanda de dinero", v: [["m2pi", "orig|log"], ["emae", "orig|log"], ["treal", "orig|niv"]], m: "mco", y: 0, x: [[1, "0"], [2, "0"]], yl: 1, d: "M2 privado real (en logaritmo) contra la actividad (logaritmo) y la tasa real. El efecto de largo plazo de la actividad es la elasticidad ingreso." },
        { k: "emi", tema: "Inflación y precios", n: "Emisión e inflación", v: [["infa", "orig|niv"], ["basea", "orig|niv"]], m: "mco", y: 0, x: [[1, "0,3,6"]], yl: 1, d: "Inflación interanual contra el crecimiento interanual de la base monetaria, con rezagos de 3 y 6 meses. Para la causalidad, elegí el modelo de integración, cointegración y causalidad." },
        { k: "coi", tema: "Inflación y precios", n: "Precios y dinero: cointegración y causalidad", v: [["ipc", "orig|log"], ["base", "orig|log"]], m: "coi", d: "Logaritmo del IPC y de la base monetaria: orden de integración, cointegración, causalidad de Toda-Yamamoto y VECM." },
        { k: "varm", tema: "Política monetaria, dinero y tasas", n: "VAR: dólar, inflación y tasa", v: [["dep", "orig|niv"], ["infm", "orig|niv"], ["badlar", "orig|dif"]], m: "var", d: "Depreciación, inflación y cambio de la tasa BADLAR: cómo responde cada una a un shock de las otras. El orden de las variables define la identificación." },
        { k: "proi", tema: "Inflación y precios", n: "Pronóstico de la inflación mensual", v: [["infm", "orig|niv"]], m: "pro", d: "AR(p) sobre la inflación mensual con bandas, y su desempeño fuera de la muestra contra el paseo aleatorio." },
        { k: "tcx", tema: "Actividad, empleo y sector externo", n: "Tipo de cambio real y exportaciones", v: [["expo", "orig|vi"], ["tcr", "orig|vi"]], m: "mco", y: 0, x: [[1, "0,3,6"]], yl: 1, d: "Variación interanual de las exportaciones contra la del tipo de cambio real." },
        { k: "sr", tema: "Mercado de trabajo e ingresos", n: "Salarios reales e inflación", v: [["salra", "orig|niv"], ["infa", "orig|niv"]], m: "mco", y: 0, x: [[1, "0-2"]], yl: 1, d: "Variación interanual del salario real registrado contra la inflación." },
        { k: "rec", tema: "Actividad, empleo y sector externo", n: "Recaudación y actividad", v: [["recra", "orig|niv"], ["emaea", "orig|niv"]], m: "mco", y: 0, x: [[1, "0"]], yl: 1, d: "Recaudación real contra la actividad, ambas en variación interanual. El efecto de largo plazo se lee como la elasticidad de la recaudación." },
        { k: "brc", tema: "Inflación y precios", n: "Brecha cambiaria e inflación", v: [["infm", "orig|niv"], ["brccl", "orig|niv"]], m: "mco", y: 0, x: [[1, "0-3"]], yl: 1, d: "Inflación mensual contra la brecha entre el contado con liquidación y el mayorista." },
        { k: "adp", tema: "Inflación y precios", n: "¿Expectativas adaptativas? REM e inflación pasada", v: [["rem12", "orig|niv"], ["infa", "orig|niv"]], m: "mco", y: 0, x: [[1, "0,1"]], yl: 1, d: "La inflación esperada a 12 meses del REM contra la inflación observada." },
        { k: "emp", tema: "Actividad, empleo y sector externo", n: "Empleo registrado y actividad", v: [["sipaa", "orig|niv"], ["emaea", "orig|niv"]], m: "mco", y: 0, x: [[1, "0-3"]], yl: 1, d: "Variación interanual del empleo registrado contra la de la actividad." }
      ].filter(c => c.v.every(z => S[z[0]]));

      /* ---------- estado ---------- */
      let sec = 0;
      const st = {
        modo: "series", vars: [], frec: "auto", desde: "", hasta: "", modelo: "mco", caso: "", propias: [], res: null, panel: "",
        reg: { y: null, x: {}, ylags: 0, ardlP: 1, ardlQ: 1, dummies: [], estacionales: false, constante: true, se: "hac", hacLags: "" },
        coi: { sel: null, det: "co", crit: "aic", rez: 2 }, var: { sel: null, crit: "aic", p: 2, H: "" }, pro: { y: null, h: "", crit: "aic" }
      };

      /* ---------- armado de la vista ---------- */
      const opModelo = Object.entries(MODELOS).reduce((acc, [k, m]) => { (acc[m.g] = acc[m.g] || []).push(`<option value="${k}">${esc(m.n)}</option>`); return acc; }, {});
      host.innerHTML = `
      <div class="cmBar" role="group" aria-label="Tipo de datos"><button type="button" data-cmf="series" aria-pressed="true">Series de tiempo</button><button type="button" data-cmf="eph" aria-pressed="false">Microdatos EPH</button><button type="button" data-cmf="apl" aria-pressed="false">Aplicaciones empíricas</button></div>
      <div id="cmSeries" class="cmW">
        <aside class="card cmIzq" aria-label="Variables del análisis">
          <div class="cmVarsCab"><h3 class="cmH" id="cmVarsT" style="margin-top:0">Variables (0/${MAXV})</h3><button type="button" class="btn alt btn-chico" id="cmLimpiar" hidden>Limpiar</button></div>
          <p class="msg ok small" id="cmDesdeDatos" hidden></p>
          <div id="cmVars"></div>
          <div id="cmAdd"></div>
          <div class="cm-ejemplo" id="cmEjemplo" hidden><p class="small" style="margin:0"><b>Ejemplo con datos de la plataforma</b></p><p style="margin:2px 0 8px">Desocupación e inflación, por MCO</p><button type="button" class="btn" data-cm-ejemplo>Abrir y estimar el ejemplo</button></div>
          <div class="cmIn2"><label>Frecuencia común<select id="cmFrec"><option value="auto">Automática (la menor)</option><option value="M">Mensual</option><option value="T">Trimestral</option><option value="S">Semestral</option><option value="A">Anual</option></select></label></div>
          <div class="cmIn2"><label>Desde<select id="cmDesde"></select></label><label>Hasta<select id="cmHasta"></select></label></div>
          <p class="small mute" style="margin:6px 0 10px">Cada serie se transforma, se lleva a la frecuencia común con la regla indicada (nunca a una mayor) y se usan los períodos con datos en todas las que entran al modelo.</p>
          <div class="cmBotones"><button type="button" class="btn alt" data-panel="desc" aria-pressed="false">Estadística descriptiva</button><button type="button" class="btn alt" data-panel="graf" aria-pressed="false">Gráficos</button></div>
        </aside>
        <div class="cmDer">
          <div class="card" id="cmPanel" hidden></div>
          <div class="card cmMod">
            <label class="cmModSel"><span>Modelo</span><select id="cmModelo">${Object.entries(opModelo).map(([g, o]) => `<optgroup label="${esc(g)}">${o.join("")}</optgroup>`).join("")}</select></label>
            <p class="small mute" id="cmModeloTxt" style="margin:6px 0 0"></p>
            <p class="note" id="cmCasoTxt" hidden></p>
            <div id="cmCfg"></div>
            <p style="margin:12px 0 0"><button class="btn" type="button" id="cmRun">Estimar</button> <span class="small mute" id="cmEstado" role="status" aria-live="polite"></span></p>
          </div>
          <div id="cmRes" hidden></div>
        </div>
      </div>
      <div id="cmEph" hidden><div id="cmEphHost"></div></div>
      <div id="cmApl" hidden class="card">
        <h3 style="margin-top:0">Aplicaciones empíricas</h3>
        <div id="cmAplLista"><p class="small mute" style="margin:0 0 10px">Especificaciones conocidas de la literatura aplicada a la Argentina. «Abrir» las carga en Series de tiempo o en Microdatos EPH, con las variables y el modelo listos para modificar. Las estimaciones armadas con la EPH que tienen su propio método (estados laborales, brechas y descomposiciones, selección y censura, duración del desempleo) se abren con sus controles.</p>
        <div class="cmIn" style="margin-bottom:6px"><input type="search" id="cmAplQ" placeholder="Buscar por tema o autor (Phillips, Mincer, Taylor…)" aria-label="Buscar aplicaciones empíricas" style="flex:1;min-width:240px"><select id="cmAplF" aria-label="Tipo de datos"><option value="">Todos los datos</option><option value="series">Series de tiempo</option><option value="eph">Microdatos EPH</option></select></div>
        <div id="cmAplL"></div></div>
        <div id="cmAplVista" hidden></div>
      </div>`;
      const css = document.createElement("style");
      css.textContent = ".cmBar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}.cmBar>button{min-height:40px;border:1px solid var(--line);background:var(--panel);color:inherit;border-radius:20px;padding:6px 14px;cursor:pointer;font:inherit;font-size:14px}.cmBar>button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}" +
        ".cmW{display:grid;grid-template-columns:320px minmax(0,1fr);gap:14px;align-items:start}.cmIzq{position:sticky;top:72px}.cmIzq.cm-alta{position:static}.cmIzq h3,.cmMod h3{margin:12px 0 8px}.cmLab{display:grid;gap:4px;font-size:13px}.cmDer{display:grid;gap:14px;min-width:0}.cmDer>.card{margin:0}" +
        ".cmV{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:8px}.cmV .cmVh{display:flex;gap:6px;align-items:flex-start;justify-content:space-between}.cmV b{font-size:14px;font-weight:600}.cmV small{display:block;color:var(--mute);font-size:12px;margin:2px 0 6px}.cmV select{width:100%;margin-top:4px}.cmV .cmQ{border:0;background:none;cursor:pointer;color:var(--mute);font-size:16px;padding:0 4px;min-height:auto}" +
        ".cmIn2{display:flex;gap:8px;margin-top:8px}.cmIn2 label{display:grid;gap:4px;font-size:13px;flex:1}.cmBotones{display:grid;gap:6px}.cmBotones button[aria-pressed=true],.cmResB button[aria-pressed=true]{background:var(--ink);color:var(--bg)}" +
        ".cmModSel{display:flex;gap:10px;align-items:center;font-weight:600}.cmModSel select{flex:1;font-weight:400}" +
        ".cmFila{display:grid;grid-template-columns:150px minmax(0,1fr);gap:10px;align-items:start;padding:9px 0;border-top:1px solid var(--line)}.cmFila:first-child{border-top:0}.cmEt{font-weight:600;font-size:14px;padding-top:8px}" +
        "#ecoMod .cmIn select{width:auto;max-width:100%}.cmIn{display:flex;gap:10px;flex-wrap:wrap;align-items:end}.cmIn label{display:grid;gap:4px;font-size:13px}#ecoMod label.cmChk{display:inline-flex;gap:6px;align-items:center;font-size:14px;white-space:nowrap;margin-right:12px}#ecoMod .cmChk input{width:auto;min-height:auto;margin:0}#ecoMod input[data-k=hacLags]{width:130px!important}" +
        ".cmXr{display:grid;grid-template-columns:auto minmax(0,1fr) 110px auto;gap:8px;align-items:center;margin-bottom:6px;font-size:14px}.cmXr input[type=text]{width:100%}.cmDr{display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:6px}.cmDr b{font-size:13px;min-width:120px}" +
        ".cmPick{position:relative}.cmPick input{width:100%}.cmLista{position:absolute;z-index:20;left:0;right:0;top:100%;background:var(--bg);border:1px solid var(--line);border-radius:10px;max-height:360px;overflow:auto;box-shadow:0 6px 20px rgba(0,0,0,.12)}" +
        ".cmLista button{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:none;padding:8px 10px;cursor:pointer;font:inherit;color:inherit}.cmLista button:hover,.cmLista button:focus{background:var(--panel)}.cmLista small{display:block;color:var(--mute)}.cmLista .cmGrupo{padding:6px 10px;font-size:12px;color:var(--mute);background:var(--panel)}" +
        ".cmEcu{margin-top:10px;padding:10px 12px;border-radius:8px;background:var(--panel);font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.6;overflow-wrap:anywhere;white-space:pre-wrap}" +
        ".cmReceta{border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:0 0 10px}.cmReceta summary{cursor:pointer;font-size:14px}.cmReceta li{margin:6px 0;font-size:13px}.cmReceta code{display:block;font-size:12px;color:var(--mute);white-space:pre-wrap}" +
        ".cmApR{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;border-bottom:1px solid var(--line);padding:10px 0}.cmApR b{font-size:15px}.cmApR p{margin:3px 0 0;font-size:13px;color:var(--mute)}.cmTag{font-size:12px;border:1px solid var(--line);border-radius:10px;padding:1px 8px;margin-left:8px;color:var(--mute);white-space:nowrap}.cmApG{margin:16px 0 4px;font-size:14px;color:var(--mute);font-weight:600}" +
        ".cmResB{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 0}.cmSub{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}.cmGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}" +
        "@media(max-width:1000px){.cmW{grid-template-columns:minmax(0,1fr)}.cmIzq{position:static}}@media(max-width:700px){.cmFila{grid-template-columns:minmax(0,1fr)}.cmXr{grid-template-columns:auto minmax(0,1fr)}}";
      document.head.appendChild(css);

      /* ---------- series de la plataforma, del catálogo y propias ---------- */
      const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const frecS = s => ({ "R/P1D": "D", "R/P1M": "M", "R/P3M": "T", "R/P6M": "S", "R/P1Y": "A" })[s.meta.frecuencia];
      function deSR(k) { // serie de la malla (también las calculadas por la plataforma) en el calendario nativo
        if (window.ECO_DATA && window.ECO_DATA[k]) return N.desdeOriginal(k, window.ECO_DATA[k], window.ECO_CAT && window.ECO_CAT.series[k], window.ECO_META && window.ECO_META.series && window.ECO_META.series[k], window.ECO_MANIF && window.ECO_MANIF.id);
        const s = S[k], idx = SR.idx; if (!s) throw Error("Serie no disponible: " + k);
        const f = s.f === "T" ? "T" : "M", paso = f === "T" ? 3 : 1, pos = s.v.map((v, i) => v != null && isFinite(v) ? i : -1).filter(i => i >= 0); if (!pos.length) throw Error(s.n + ": sin datos.");
        let t0 = idx[pos[0]]; if (f === "T") t0 -= t0 % 3; const t1 = idx[pos.at(-1)], v = [];
        for (let t = t0; t <= t1; t += paso) { const i = idx.indexOf(f === "T" ? t + 2 : t); v.push(i >= 0 && s.v[i] != null && isFinite(s.v[i]) ? s.v[i] : null); }
        return N.desdeOriginal(k, { f, start: Math.floor(t0 / 12) + "-" + String(t0 % 12 + 1).padStart(2, "0"), v }, { f, nombre: s.n, unidad: s.u || "", categoria: s.cat || "" }, null, window.ECO_MANIF && window.ECO_MANIF.id);
      }
      let ipcN = null;
      const ipcNativo = () => { if (!ipcN) try { ipcN = deSR("ipc"); } catch (_) { ipcN = null; } return ipcN; };
      async function serieDe(it) {
        if (it.tipo === "sr") return { serie: deSR(it.key), nombre: S[it.key].n, origen: "plataforma", ref: it };
        if (it.tipo === "propia") { const p = st.propias.find(z => z.meta.id === it.id); return { serie: p, nombre: p.meta.titulo, origen: "tu archivo", ref: it }; }
        const a = api(); if (!a) throw Error("El catálogo ampliado no está disponible en este momento.");
        const s = await a.serieUniversal(it.id); return { serie: s, nombre: s.meta.titulo, origen: "catálogo ampliado", ref: it };
      }
      function picker(cont, placeholder, elegir) {
        cont.innerHTML = `<div class="cmPick"><input type="search" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" autocomplete="off"><div class="cmLista" hidden role="listbox"></div></div><p class="small" style="margin:4px 0 0"><label class="lnk" style="cursor:pointer">Subir mi serie (CSV)<input type="file" accept=".csv,text/csv" hidden></label> <span class="mute">Columnas: fecha (AAAA-MM o AAAA-MM-DD) y una o más columnas de valores. Se procesa en tu navegador.</span></p>`;
        const inp = cont.querySelector("input[type=search]"), lista = cont.querySelector(".cmLista"), file = cont.querySelector("input[type=file]");
        let seq = 0, tm = null;
        const cerrar = () => { lista.hidden = true; };
        const pintar = (locales, remotos, buscando) => {
          const fila = it => `<button type="button" role="option" data-it='${esc(JSON.stringify(it.ref))}'>${esc(it.t)}<small>${esc(it.d)}</small></button>`;
          lista.innerHTML = (st.propias.length && locales.propias.length ? `<div class="cmGrupo">Tus series</div>` + locales.propias.map(fila).join("") : "") +
            (locales.sr.length ? `<div class="cmGrupo">Series de la plataforma</div>` + locales.sr.map(fila).join("") : "") +
            (remotos.length ? `<div class="cmGrupo">Catálogo ampliado</div>` + remotos.map(fila).join("") : "") +
            (buscando ? `<div class="cmGrupo">Buscando en el catálogo ampliado…</div>` : "") + (!locales.sr.length && !remotos.length && !locales.propias.length && !buscando ? `<div class="cmGrupo">Sin coincidencias. Probá otro término.</div>` : "");
          lista.hidden = false;
        };
        const buscar = () => {
          const q = norm(inp.value).trim(), terms = q.split(/\s+/).filter(Boolean), my = ++seq; if (!terms.length) { cerrar(); return; }
          const ok = txt => terms.every(t => norm(txt).includes(t));
          const sr = Object.keys(S).filter(k => S[k] && !S[k].csv && (S[k].v || []).some(v => v != null) && ok(k + " " + S[k].n + " " + (S[k].u || "") + " " + (S[k].cat || ""))).sort((a, b) => (norm(S[b].n).startsWith(terms[0]) ? 1 : 0) - (norm(S[a].n).startsWith(terms[0]) ? 1 : 0)).slice(0, 12)
            .map(k => ({ t: S[k].n, d: [FRN[S[k].f || "M"] || "", S[k].u, S[k].src && S[k].src.fuente].filter(Boolean).join(" · "), ref: { tipo: "sr", key: k } }));
          const propias = st.propias.filter(p => ok(p.meta.titulo)).map(p => ({ t: p.meta.titulo, d: "Tu archivo · " + (FRN[{ "R/P1M": "M", "R/P3M": "T", "R/P6M": "S", "R/P1Y": "A" }[p.meta.frecuencia]] || ""), ref: { tipo: "propia", id: p.meta.id } }));
          pintar({ sr, propias }, [], !!api());
          clearTimeout(tm); tm = setTimeout(async () => {
            const a = api(); if (!a) { pintar({ sr, propias }, [], false); return; }
            try { const r = await a.buscarUniversal(inp.value, { agrupar: true, limit: 12 }); if (my !== seq) return;
              const vistos = new Set(sr.map(z => z.ref.key)), rem = (r.items || []).filter(m => !(m.clave_original && vistos.has(m.clave_original) && (m.origen === "original"))).slice(0, 12)
                .map(m => ({ t: m.titulo, d: [{ "R/P1D": "diaria", "R/P1M": "mensual", "R/P3M": "trimestral", "R/P6M": "semestral", "R/P1Y": "anual" }[m.frecuencia] || m.frecuencia, m.unidad, m.fuente, m.inicio && m.fin ? m.inicio.slice(0, 7) + " a " + m.fin.slice(0, 7) : ""].filter(Boolean).join(" · "), ref: { tipo: "uni", id: m.id } }));
              pintar({ sr, propias }, rem, false);
            } catch (e) { if (my === seq) pintar({ sr, propias }, [], false); }
          }, 250);
        };
        inp.addEventListener("input", buscar); inp.addEventListener("focus", () => inp.value && buscar());
        inp.addEventListener("keydown", e => { if (e.key === "Escape") cerrar(); if (e.key === "ArrowDown") { const b = lista.querySelector("button"); if (b) { e.preventDefault(); b.focus(); } } });
        lista.addEventListener("keydown", e => { const bs = [...lista.querySelectorAll("button")], i = bs.indexOf(document.activeElement); if (e.key === "ArrowDown" && i < bs.length - 1) { e.preventDefault(); bs[i + 1].focus(); } if (e.key === "ArrowUp") { e.preventDefault(); (i > 0 ? bs[i - 1] : inp).focus(); } if (e.key === "Escape") { cerrar(); inp.focus(); } });
        lista.addEventListener("click", async e => { const b = e.target.closest("button[data-it]"); if (!b) return; cerrar(); inp.value = ""; estado("Cargando la serie…"); try { elegir(await serieDe(JSON.parse(b.dataset.it))); estado(""); } catch (er) { estado(er.message, true); } });
        document.addEventListener("click", e => { if (!cont.contains(e.target)) cerrar(); });
        file.addEventListener("change", async () => { const f = file.files[0]; if (!f) return; try { const nuevas = leerCSV(await f.text(), f.name); st.propias.push(...nuevas); if (nuevas.length === 1) elegir({ serie: nuevas[0], nombre: nuevas[0].meta.titulo, origen: "tu archivo" }); else { estado(nuevas.length + " series cargadas desde " + f.name + ": buscalas por su nombre."); inp.value = f.name.replace(/\.csv$/i, ""); buscar(); } } catch (er) { estado("No se pudo leer el archivo: " + er.message, true); } file.value = ""; });
      }
      function leerCSV(texto, nombre) {
        const lineas = texto.replace(/\r/g, "").split("\n").filter(l => l.trim()); if (lineas.length < 3) throw Error("el archivo tiene menos de 3 filas");
        const sep = (lineas[0].match(/;/g) || []).length > (lineas[0].match(/,/g) || []).length ? ";" : ",", cab = lineas[0].split(sep).map(x => x.trim().replace(/^"|"$/g, ""));
        if (cab.length < 2) throw Error("hace falta una columna de fecha y al menos una de valores");
        const filas = lineas.slice(1).map(l => l.split(sep).map(x => x.trim().replace(/^"|"$/g, "")));
        const fecha = s => { const m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(s) || /^(\d{1,2})\/(\d{4})$/.exec(s); if (!m) throw Error("fecha no reconocida: «" + s + "» (usá AAAA-MM o AAAA-MM-DD)"); const y = m[0].includes("/") ? +m[2] : +m[1], mo = m[0].includes("/") ? +m[1] : +m[2]; if (mo < 1 || mo > 12) throw Error("mes inválido en «" + s + "»"); return y + "-" + String(mo).padStart(2, "0") + "-01"; };
        const fechas = filas.map(r => fecha(r[0])), ms = fechas.map(d => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1), dif = ms.slice(1).map((m, i) => m - ms[i]);
        if (dif.some(d => d <= 0)) throw Error("las fechas tienen que estar ordenadas y sin repetir");
        const paso = Math.min(...dif), f = paso === 1 ? "R/P1M" : paso === 3 ? "R/P3M" : paso === 6 ? "R/P6M" : paso === 12 ? "R/P1Y" : null; if (!f) throw Error("la frecuencia no es mensual, trimestral, semestral ni anual");
        if (f === "R/P3M" && ms.some(m => m % 3 !== 0)) { for (let i = 0; i < fechas.length; i++) { const m = ms[i] - ms[i] % 3; fechas[i] = Math.floor(m / 12) + "-" + String(m % 12 + 1).padStart(2, "0") + "-01"; } }
        const base = nombre.replace(/\.csv$/i, "");
        return cab.slice(1).map((c, j) => {
          const obs = []; let prev = null;
          fechas.forEach((d, i) => { const raw = (filas[i][j + 1] || "").replace(/\s/g, ""); const v = raw === "" ? null : Number(raw.includes(",") && !raw.includes(".") ? raw.replace(",", ".") : raw.replace(/,(?=\d{3}\b)/g, "")); if (v != null && !isFinite(v)) throw Error("valor no numérico «" + raw + "» en " + d); obs.push([d, v]); });
          const s = { meta: { id: "propia:" + base + ":" + c + ":" + Date.now() + ":" + j, titulo: c + " (" + base + ")", unidad: "", frecuencia: f, origen: "usuario" }, observaciones: obs };
          N.preparar(s); return s;
        });
      }

      /* ---------- espacio de variables ---------- */
      const porId = id => st.vars.find(v => v.id === id);
      const trInfo = v => TRS.find(t => t[0] === v.base + "|" + v.tr) || TRS[0];
      // nombre con la transformación; si la serie se lleva a otra frecuencia, el nombre lo dice («mensual» pasa a «trimestral»)
      let frecCtx = null;
      const etiquetaVar = (v, f) => { f = f || frecCtx; let n = v.nombre; const fo = frecS(v.serie); if (f && fo && fo !== f) n = /mensual|diaria/i.test(n) ? n.replace(/mensual|diaria/i, FRN[f]) : n + " (" + FRN[f] + ")"; return trInfo(v)[2] + n; };
      const aptaReal = v => NU && NU.deflactable(v.serie.meta.unidad, v.serie.meta.titulo).ok;
      const aptaDesest = v => ["M", "T"].includes(frecS(v.serie));
      const frecDe = vs => st.frec !== "auto" ? st.frec : (vs.length ? (C.frecMenor(vs) === "D" ? "M" : C.frecMenor(vs)) : "M");
      function nuevaVar(v, trv, regla) {
        if (st.vars.length >= MAXV) { estado("El espacio admite hasta " + MAXV + " variables: quitá alguna para agregar otra.", true); return null; }
        const [base, tr] = (trv || "orig|niv").split("|"), z = { id: ++sec, ...v, base, tr, regla: regla || C.reglaPorDefecto(v.serie, v.ref && v.ref.tipo === "sr" && window.ECO_CAT && window.ECO_CAT.series[v.ref.key]) };
        st.vars.push(z); return z;
      }
      const preparar = (v, f) => ({ ...v, etiqueta: etiquetaVar(v, f) });
      function espacio(vs, op = {}) { const f = op.frec || frecDe(vs); return C.espacio(E, N, vs.map(v => preparar(v, f)), { frec: f, desde: op.sinRango ? "" : st.desde, hasta: op.sinRango ? "" : st.hasta, ipc: ipcNativo(), NU }); }
      function pintarVars() {
        $("cmVarsT").textContent = `Variables (${st.vars.length}/${MAXV})`; $("cmLimpiar").hidden = !st.vars.length;
        const fc = frecDe(st.vars);
        $("cmVars").innerHTML = st.vars.map((v, i) => {
          const fo = frecS(v.serie), rs = fo !== fc && fo ? (N.reglas(v.serie.meta.frecuencia, C.FREC[fc]) || []) : [];
          // v84 (auditoría 06): una serie que llega ya transformada desde Datos dice cómo llegó, y su selector es de transformación adicional
          const rec = v.recibida || "", ops = TRS.map(([k, t]) => { const b = k.split("|")[0], no = (b.includes("real") && !aptaReal(v)) || (b.includes("desest") && !aptaDesest(v)) || (rec && b !== "orig"); return `<option value="${k}" ${k === v.base + "|" + v.tr ? "selected" : ""} ${no ? "disabled" : ""}>${rec && k === "orig|niv" ? "Ninguna (conservar la serie recibida)" : t}</option>`; }).join("");
          const rol = REG.includes(st.modelo) ? (st.reg.y === v.id ? "Y · dependiente" : st.reg.x[v.id] && st.reg.x[v.id].on ? "X · explicativa" : "") : "";
          return `<div class="cmV" data-id="${v.id}"><div class="cmVh"><b>${i + 1} · ${esc(v.nombre)}</b><button type="button" class="cmQ" data-q aria-label="Quitar ${esc(v.nombre)}">✕</button></div>` +
            (rol ? `<small class="cmRol">${rol}</small>` : "") +
            `<small>${esc([v.origen === "plataforma" ? (S[v.ref.key] && S[v.ref.key].src && S[v.ref.key].src.fuente) || "plataforma" : v.origen, FRN[fo], v.serie.meta.unidad].filter(Boolean).join(" · "))}</small>` +
            (rec ? `<small class="cmRec">Recibida de Datos en ${esc(rec)}</small><label class="cmTrAd">Transformación adicional<select data-tr aria-label="Transformación adicional de ${esc(v.nombre)}">${ops}</select></label>` : `<select data-tr aria-label="Transformación de ${esc(v.nombre)}">${ops}</select>`) +
            (fo && fo !== fc ? (rs.length ? `<select data-regla aria-label="Cómo pasar ${esc(v.nombre)} a ${FRN[fc]}">${rs.map(([k, t]) => `<option value="${k}" ${v.regla === k ? "selected" : ""}>${esc("A " + FRN[fc] + ": " + t)}</option>`).join("")}</select>` : `<small style="color:var(--bad,#b00)">No se puede pasar de ${FRN[fo]} a ${FRN[fc]}: es de menor frecuencia.</small>`) : "") + `</div>`;
        }).join("") || `<p class="small mute">Agregá series con el buscador, o abrí una especificación conocida en <button type="button" class="lnk" data-ir-apl>Aplicaciones empíricas</button>.</p>`;
        // calendario: períodos con dato en alguna variable, a la frecuencia común
        let fechas = [];
        try { if (st.vars.length) { const e = espacio(st.vars, { sinRango: true }); fechas = [...new Set(e.propias.flatMap(p => p.fechas))].sort(); } } catch (_) {}
        const op = (sel, first) => `<option value="">${first}</option>` + fechas.map(x => `<option value="${x}" ${x === sel ? "selected" : ""}>${esc(C.etiqueta(x, fc))}</option>`).join("");
        $("cmDesde").innerHTML = op(st.desde, "Desde el primer dato"); $("cmHasta").innerHTML = op(st.hasta, "Hasta el último dato");
        $("cmFrec").value = st.frec;
      }
      picker($("cmAdd"), "+ Agregar serie (buscá por nombre, fuente o tema)", v => { if (nuevaVar(v)) { sinCaso(); todo(); } });

      /* ---------- configuración de cada modelo ---------- */
      const REG = ["mco", "mcgf", "mc2e", "ardl"];
      const rezagos = txt => { const out = new Set(); for (const p of String(txt || "0").split(",")) { const z = p.trim(); if (!z) continue; const m = /^(\d+)\s*-\s*(\d+)$/.exec(z); if (m) { for (let i = +m[1]; i <= +m[2]; i++) out.add(i); } else if (/^\d+$/.test(z)) out.add(+z); else throw Error("Rezagos inválidos: «" + txt + "». Usá por ejemplo 0, 0-3 o 0,3,6."); } const a = [...out].sort((x, y) => x - y); if (a.some(v => v > 24)) throw Error("Máximo 24 rezagos."); return a.length ? a : [0]; };
      const usadasReg = () => { const y = porId(st.reg.y); return y ? [y].concat(st.vars.filter(v => v.id !== y.id && st.reg.x[v.id] && st.reg.x[v.id].on)) : []; };
      let fechasY = [];
      function calendarioY() { fechasY = []; const y = porId(st.reg.y); if (!y) return; try { fechasY = espacio([y], { frec: frecDe(usadasReg()), sinRango: true }).fechas; } catch (_) {} }
      const snap = d => { if (!d || !fechasY.length) return d; let r = fechasY[0]; for (const x of fechasY) if (x <= d) r = x; return r; };
      const opF = (v, vacia) => (vacia ? `<option value="">${vacia}</option>` : "") + fechasY.map(d => `<option value="${d}" ${d === v ? "selected" : ""}>${esc(C.etiqueta(d, frecDe(usadasReg())))}</option>`).join("");
      function pintarCfg() {
        frecCtx = null; const m = st.modelo; $("cmModelo").value = m; $("cmModeloTxt").textContent = MODELOS[m].d;
        // v77 · UX16: el método enlaza con su guía de la biblioteca metodológica
        { const GUIA = { mco: "Elegir errores estándar en MCO", mcgf: "Modelar la heterocedasticidad con FGLS", mc2e: "Evaluar instrumentos en 2SLS", ardl: "Leer los multiplicadores de largo plazo", var: "Interpretar impulsos y descomposición de varianza" };
          if (GUIA[m] && A.abrirGuia) { const a = document.createElement("button"); a.type = "button"; a.className = "lnk cm-guia"; a.textContent = "Guía: " + GUIA[m].charAt(0).toLowerCase() + GUIA[m].slice(1); a.addEventListener("click", () => A.abrirGuia(GUIA[m])); $("cmModeloTxt").append(" ", a); } }
        const ejIzq = $("cmEjemplo"); if (ejIzq) ejIzq.hidden = !!st.vars.length || !(S.eph_ag_des && S.infm);
        if (!st.vars.length) { $("cmCfg").innerHTML = `<p class="small mute" style="margin:10px 0 0">Agregá al menos dos series para armar el modelo. Cada serie puede tener su transformación, y la frecuencia común se ajusta sola.</p>`; return; }
        if (REG.includes(m)) return pintarReg();
        const sel = (lista, max) => st.vars.map((v, i) => `<label class="cmChk"><input type="checkbox" data-sel="${v.id}" ${lista.includes(v.id) ? "checked" : ""}> ${i + 1} · ${esc(etiquetaVar(v))}</label>`).join("") + `<p class="small mute" style="margin:4px 0 0">Elegí de 2 a ${max}. ${m === "var" ? "El orden de la lista define la identificación del impulso-respuesta (la primera no responde en el período a las demás)." : ""}</p>`;
        if (m === "coi") { const c = st.coi; c.sel = (c.sel || st.vars.slice(0, 4).map(v => v.id)).filter(porId);
          $("cmCfg").innerHTML = `<div class="cmFila"><span class="cmEt">Variables</span><div data-grupo="coi">${sel(c.sel, 4)}</div></div>` +
            `<div class="cmFila"><span class="cmEt">Términos determinísticos</span><div><select data-k="det"><option value="co">Constante (recomendado)</option><option value="n">Ninguno</option><option value="lo">Constante y tendencia lineal</option></select></div></div>` +
            `<div class="cmFila"><span class="cmEt">Rezagos</span><div class="cmIn"><select data-k="crit"><option value="aic">Automático por AIC (recomendado)</option><option value="bic">Automático por BIC</option><option value="hqic">Automático por HQ</option><option value="fijo">Fijos</option></select><label>Rezagos en diferencias<input data-k="rez" type="number" min="0" max="12" value="${c.rez}" style="width:90px"></label></div></div>`;
          $("cmCfg").querySelector("[data-k=det]").value = c.det; $("cmCfg").querySelector("[data-k=crit]").value = c.crit; return; }
        if (m === "var") { const c = st.var; c.sel = (c.sel || st.vars.slice(0, 4).map(v => v.id)).filter(porId);
          $("cmCfg").innerHTML = `<div class="cmFila"><span class="cmEt">Variables</span><div data-grupo="var">${sel(c.sel, 4)}</div></div>` +
            `<div class="cmFila"><span class="cmEt">Rezagos</span><div class="cmIn"><select data-k="crit"><option value="aic">Automático por AIC</option><option value="bic">Automático por BIC</option><option value="hqic">Automático por HQ</option><option value="fijo">Fijos</option></select><label>Rezagos (si son fijos)<input data-k="p" type="number" min="1" max="24" value="${c.p}" style="width:90px"></label><label>Horizonte del impulso-respuesta<input data-k="H" type="number" min="4" max="60" value="${c.H}" placeholder="automático" style="width:120px"></label></div></div>`;
          $("cmCfg").querySelector("[data-k=crit]").value = c.crit; return; }
        if (m === "pro") { const c = st.pro; if (!porId(c.y)) c.y = st.vars[0].id;
          $("cmCfg").innerHTML = `<div class="cmFila"><span class="cmEt">Variable</span><div><select data-k="y">${st.vars.map((v, i) => `<option value="${v.id}" ${v.id === c.y ? "selected" : ""}>${i + 1} · ${esc(etiquetaVar(v))}</option>`).join("")}</select></div></div>` +
            `<div class="cmFila"><span class="cmEt">Modelo y horizonte</span><div class="cmIn"><select data-k="crit"><option value="aic">AR(p) con p por AIC</option><option value="bic">AR(p) con p por BIC</option></select><label>Horizonte<input data-k="h" type="number" min="1" max="36" value="${c.h}" placeholder="automático" style="width:110px"></label></div></div>`;
          $("cmCfg").querySelector("[data-k=crit]").value = c.crit; }
      }
      function pintarReg() {
        const m = st.modelo, R = st.reg, ardl = m === "ardl", mc2e = m === "mc2e";
        if (!porId(R.y)) R.y = st.vars[0].id;
        frecCtx = frecDe(usadasReg());
        calendarioY();
        const otras = st.vars.filter(v => v.id !== R.y);
        $("cmCfg").innerHTML =
          `<div class="cmFila"><span class="cmEt">Dependiente (Y)</span><div><select data-k="y">${st.vars.map((v, i) => `<option value="${v.id}" ${v.id === R.y ? "selected" : ""}>${i + 1} · ${esc(etiquetaVar(v))}</option>`).join("")}</select></div></div>` +
          `<div class="cmFila"><span class="cmEt">Explicativas</span><div>${otras.length ? otras.map(v => { const x = R.x[v.id] || (R.x[v.id] = { on: false, rz: "0", rol: "ex" }); return `<div class="cmXr" data-x="${v.id}"><input type="checkbox" data-on ${x.on ? "checked" : ""} aria-label="Usar ${esc(v.nombre)}"><span>${st.vars.indexOf(v) + 1} · ${esc(etiquetaVar(v))}</span>` +
            (ardl ? `<span class="small mute">q rezagos</span>` : `<input type="text" data-rz value="${esc(x.rz)}" aria-label="Rezagos de ${esc(v.nombre)} (0, 0-3 o 0,3,6)" title="Rezagos: 0 es el período actual; «0-3» o «0,3,6»">`) +
            (mc2e ? `<select data-rol aria-label="Rol de ${esc(v.nombre)}"><option value="ex" ${x.rol === "ex" ? "selected" : ""}>Exógena</option><option value="en" ${x.rol === "en" ? "selected" : ""}>Endógena</option><option value="z" ${x.rol === "z" ? "selected" : ""}>Instrumento</option></select>` : `<span></span>`) + `</div>`; }).join("") + `<p class="small mute" style="margin:2px 0 0">Rezagos: 0 es el período actual; «0-3» o «0,3,6».</p>` : `<p class="small mute" style="margin:8px 0 0">Agregá más variables a la izquierda para usarlas como explicativas.</p>`}</div></div>` +
          (ardl ? `<div class="cmFila"><span class="cmEt">Órdenes del ARDL</span><div class="cmIn"><label>p (rezagos de Y)<input data-k="ardlP" type="number" min="1" max="12" value="${R.ardlP}" style="width:90px"></label><label>q (rezagos de cada X)<input data-k="ardlQ" type="number" min="0" max="12" value="${R.ardlQ}" style="width:90px"></label></div></div>`
            : `<div class="cmFila"><span class="cmEt">Rezagos de Y</span><div class="cmIn"><input data-k="ylags" type="number" min="0" max="12" value="${R.ylags}" style="width:90px"><span class="small mute">La dependiente rezagada como explicativa (inercia).</span></div></div>`) +
          `<div class="cmFila"><span class="cmEt">Dummies</span><div>${R.dummies.map((d, i) => `<div class="cmDr" data-d="${i}"><b>${esc(d.n || TIPOD[d.tipo])}</b><label class="small">Tipo<select data-dd="tipo">${Object.entries(TIPOD).map(([k, t]) => `<option value="${k}" ${k === d.tipo ? "selected" : ""}>${t}</option>`).join("")}</select></label>` +
            (d.tipo === "tendencia" ? `<span class="small mute">1, 2, 3… en cada período</span>` : `<label class="small">Desde<select data-dd="inicio">${opF(d.inicio)}</select></label>` + (d.tipo === "quiebre" ? "" : `<label class="small">Hasta<select data-dd="fin">${opF(d.fin, d.tipo === "pulso" ? "Solo ese período" : "Hasta el final")}</select></label>`)) +
            `<button type="button" class="btn alt" data-dq aria-label="Quitar la dummy">✕</button></div>`).join("")}
            <div class="cmIn"><select data-k="dnueva" aria-label="Agregar dummy"><option value="" disabled selected hidden>Agregar dummy…</option><optgroup label="Tipos"><option value="pulso">Pulso (un período o un tramo)</option><option value="escalon">Escalón (desde una fecha)</option><option value="quiebre">Quiebre de tendencia</option><option value="tendencia">Tendencia lineal</option></optgroup><optgroup label="Eventos">${EVENTOS.map((e, i) => `<option value="ev${i}">${esc(e.n)}</option>`).join("")}</optgroup></select>
            <label class="cmChk"><input type="checkbox" data-k="estacionales" ${R.estacionales ? "checked" : ""}> Estacionales</label></div></div></div>` +
          `<div class="cmFila"><span class="cmEt">Constante y errores</span><div class="cmIn"><label class="cmChk"><input type="checkbox" data-k="constante" ${R.constante || m !== "mco" ? "checked" : ""} ${m !== "mco" ? "disabled" : ""}> Constante</label>` +
            `<select data-k="se" aria-label="Errores estándar" ${m === "mcgf" ? "disabled" : ""}><option value="hac">HAC · Newey-West (recomendado)</option><option value="hc1">Robustos · HC1</option>${mc2e ? "" : `<option value="hc2">Robustos · HC2</option><option value="hc3">Robustos · HC3</option><option value="clasico">Clásicos</option>`}</select>` +
            (R.se === "hac" && m !== "mcgf" ? `<label>Rezagos HAC<input data-k="hacLags" type="number" min="0" max="48" value="${esc(R.hacLags)}" placeholder="automático" style="width:110px"></label>` : "") + `</div>` +
            (m !== "mco" ? `<p class="small mute" style="margin:4px 0 0">Este modelo siempre incluye constante${m === "mcgf" ? " y usa errores HC1 ponderados" : ""}.</p>` : !R.constante ? `<p class="small mute" style="margin:4px 0 0">Sin constante, el R² se calcula sin centrar.</p>` : "") + `</div>` +
          `<div class="cmEcu" id="cmEcu" aria-live="polite"></div>`;
        if (mc2e && !["hac", "hc1"].includes(R.se)) R.se = "hc1";
        const se = $("cmCfg").querySelector("[data-k=se]"); if (se) se.value = R.se;
        $("cmEcu").textContent = ecuacionTexto();
      }
      function ecuacionTexto() {
        const R = st.reg, y = porId(R.y); if (!y) return "";
        const t = [], ardl = st.modelo === "ardl", sub = l => l ? "t−" + l : "t", f = frecDe(usadasReg());
        if (R.constante || st.modelo !== "mco") t.push("c");
        const yl = ardl ? R.ardlP : R.ylags; for (let l = 1; l <= yl; l++) t.push("ρ" + (yl > 1 ? l : "") + "·Y(" + sub(l) + ")");
        const xs = usadasReg().slice(1);
        xs.filter(v => st.modelo !== "mc2e" || R.x[v.id].rol !== "z").forEach(v => { let rz; try { rz = ardl ? Array.from({ length: R.ardlQ + 1 }, (_, i) => i) : rezagos(R.x[v.id].rz); } catch (_) { rz = [0]; } rz.forEach(l => t.push("β·" + etiquetaVar(v) + "(" + sub(l) + ")")); });
        R.dummies.forEach(d => t.push("δ·" + (d.n || TIPOD[d.tipo].toLowerCase()) + (d.inicio && !d.n ? " " + C.etiqueta(d.inicio, f) : "")));
        if (R.estacionales) t.push("estacionales");
        const ins = st.modelo === "mc2e" ? xs.filter(v => R.x[v.id].rol === "z").map(etiquetaVar) : [];
        return "Y = " + etiquetaVar(y) + "\nY(t) = " + t.join(" + ") + " + ε(t)" + (ins.length ? "\nInstrumentos: " + ins.join(", ") : "") + "\nFrecuencia " + FRN[f] + " · " + MODELOS[st.modelo].n.split(" (")[0];
      }
      function estado(t, mal) { const e = $("cmEstado"); if (!e) return; e.textContent = t || ""; e.style.color = mal ? "var(--bad,#b00)" : ""; }
      function todo() { pintarVars(); pintarCfg(); if (st.panel) pintarPanel(); programar(); }

      /* ---------- eventos del panel de variables ---------- */
      host.querySelector(".cmBar").addEventListener("click", e => { const b = e.target.closest("button[data-cmf]"); if (b) modo(b.dataset.cmf); });
      $("cmVars").addEventListener("change", e => { const v = porId(+e.target.closest("[data-id]").dataset.id); if (!v) return; if (e.target.matches("[data-tr]")) { [v.base, v.tr] = e.target.value.split("|"); } if (e.target.matches("[data-regla]")) v.regla = e.target.value; sinCaso(); todo(); });
      $("cmVars").addEventListener("click", e => { if (e.target.closest("[data-ir-apl]")) { modo("apl"); return; } if (!e.target.closest("[data-q]")) return; const id = +e.target.closest("[data-id]").dataset.id; st.vars = st.vars.filter(v => v.id !== id); delete st.reg.x[id]; if (st.reg.y === id) st.reg.y = null; todo(); });
      $("cmFrec").addEventListener("change", () => { st.frec = $("cmFrec").value; st.desde = st.hasta = ""; st.reg.dummies.forEach(d => { if (d.inicio) d.inicio = d.inicio; }); todo(); });
      $("cmDesde").addEventListener("change", () => { st.desde = $("cmDesde").value; todo(); });
      $("cmHasta").addEventListener("change", () => { st.hasta = $("cmHasta").value; todo(); });
      $("cmModelo").addEventListener("change", () => { st.modelo = $("cmModelo").value; if (st.modelo === "mc2e") { const xs = usadasReg().slice(1); if (xs.length && !xs.some(v => st.reg.x[v.id].rol === "en")) st.reg.x[xs[0].id].rol = "en"; } $("cmRes").hidden = true; todo(); });
      host.querySelector(".cmBotones").addEventListener("click", e => { const b = e.target.closest("[data-panel]"); if (!b) return; st.panel = st.panel === b.dataset.panel ? "" : b.dataset.panel; host.querySelectorAll("[data-panel]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.panel === st.panel))); pintarPanel(); });
      $("cmCfg").addEventListener("change", e => {
        const t = e.target, m = st.modelo, k = t.dataset.k;
        if (REG.includes(m)) {
          const R = st.reg, xr = t.closest("[data-x]"), dr = t.closest("[data-d]");
          if (xr) { const x = R.x[+xr.dataset.x]; if (t.matches("[data-on]")) x.on = t.checked; if (t.matches("[data-rz]")) x.rz = t.value; if (t.matches("[data-rol]")) x.rol = t.value; }
          else if (dr) { const d = R.dummies[+dr.dataset.d]; d[t.dataset.dd] = t.value; if (t.dataset.dd === "tipo") d.n = ""; }
          else if (k === "dnueva") { const v = t.value; if (v.startsWith("ev")) { const ev = EVENTOS[+v.slice(2)]; R.dummies.push({ n: ev.n, tipo: ev.tipo, inicio: snap(ev.inicio), fin: ev.fin ? snap(ev.fin) : "" }); } else if (v) R.dummies.push({ tipo: v, inicio: v === "tendencia" ? "" : fechasY[Math.floor(fechasY.length / 2)] || "", fin: "" }); }
          else if (["ylags", "ardlP", "ardlQ"].includes(k)) R[k] = Math.max(k === "ardlP" ? 1 : 0, Math.min(12, Math.round(+t.value || 0)));
          else if (k === "y") R.y = +t.value;
          else if (k === "estacionales" || k === "constante") R[k] = t.checked;
          else if (k === "se" || k === "hacLags") R[k] = t.value;
        } else {
          const c = st[m]; if (t.dataset.sel) { const id = +t.dataset.sel; c.sel = t.checked ? st.vars.map(v => v.id).filter(x => x === id || c.sel.includes(x)) : c.sel.filter(x => x !== id); }
          else if (k) c[k] = ["rez", "p"].includes(k) ? Math.round(+t.value || 0) : k === "y" ? +t.value : t.value;
        }
        sinCaso(); pintarCfg(); programar();
      });
      $("cmCfg").addEventListener("click", e => { const b = e.target.closest("[data-dq]"); if (!b) return; st.reg.dummies.splice(+b.closest("[data-d]").dataset.d, 1); pintarCfg(); programar(); });
      $("cmRun").addEventListener("click", () => estimar(true));

      function sinCaso() { if (st.caso) { st.caso = ""; $("cmCasoTxt").hidden = true; } }
      function cargarCaso(k) {
        const c = CASOS.find(z => z.k === k); $("cmCasoTxt").hidden = !c; if (!c) { st.caso = ""; return; }
        st.caso = k; $("cmDesdeDatos").hidden = true; $("cmCasoTxt").innerHTML = "<b>" + esc(c.n) + ".</b> " + esc(c.d);
        try {
          st.vars = []; st.frec = "auto"; st.desde = ""; st.hasta = c.hasta || "";
          const ids = c.v.map(([key, trv, regla]) => nuevaVar({ serie: deSR(key), nombre: S[key].n, origen: "plataforma", ref: { tipo: "sr", key } }, trv, regla).id);
          st.modelo = c.m;
          if (REG.includes(c.m)) { st.reg = { y: ids[c.y], x: {}, ylags: c.yl || 0, ardlP: 1, ardlQ: 1, dummies: [], estacionales: false, constante: true, se: "hac", hacLags: "" }; (c.x || []).forEach(([i, rz]) => { st.reg.x[ids[i]] = { on: true, rz, rol: "ex" }; }); }
          if (c.m === "coi") st.coi.sel = ids.slice(0, 4); if (c.m === "var") st.var.sel = ids.slice(0, 4); if (c.m === "pro") st.pro.y = ids[0];
          pintarVars(); pintarCfg(); if (st.panel) pintarPanel(); estimar(true);
        } catch (e) { estado(e.message, true); }
      }

      /* ---------- estimación ---------- */
      let tm = null;
      function programar() { clearTimeout(tm); if (st.vars.length) tm = setTimeout(() => estimar(false), 400); }
      function specReg() {
        const R = st.reg, us = usadasReg(), y = us[0], f = frecDe(us), ipc = ipcNativo(); frecCtx = f;
        const b = v => C.etapaBase(N, NU, preparar(v, f), ipc).serie;
        return { metodo: st.modelo, frecuencia: f, y: { serie: b(y), tr: y.tr, nombre: etiquetaVar(y), regla: y.regla },
          x: us.slice(1).map(v => ({ serie: b(v), tr: v.tr, nombre: etiquetaVar(v), regla: v.regla, rezagos: st.modelo === "ardl" ? null : rezagos(R.x[v.id].rz), rol: R.x[v.id].rol })), ylags: R.ylags,
          dummies: R.dummies.filter(d => d.tipo === "tendencia" || d.inicio).map(d => ({ tipo: d.tipo, inicio: d.inicio || null, fin: d.fin || null, nombre: d.n || null })), estacionales: R.estacionales,
          constante: R.constante, desde: st.desde || null, hasta: st.hasta || null, se: R.se, hacLags: R.hacLags === "" ? undefined : Math.round(+R.hacLags), ardl: { p: R.ardlP, q: R.ardlQ } };
      }
      function estimar(explicito) {
        clearTimeout(tm); if (!st.vars.length) return;
        const m = st.modelo;
        try {
          if (REG.includes(m)) {
            const us = usadasReg(); if (!us.length) throw Error("Elegí la variable dependiente.");
            if (us.length < 2 && !st.reg.ylags && !st.reg.dummies.length && !st.reg.estacionales && m !== "ardl") { if (explicito) throw Error("Marcá al menos una explicativa, rezagos de Y o una dummy."); return; }
            const r = C.estimar(E, N, specReg()); st.res = { tipo: "reg", r, esp: espacio(us) }; estado(r.n + " observaciones · " + r.etiquetas[0] + " a " + r.etiquetas.at(-1)); pintarResReg(r);
          } else if (m === "coi") resCoi(); else if (m === "var") resVar(); else if (m === "pro") resPro();
        } catch (e) { estado(e.message, true); if (explicito) $("cmRes").hidden = true; E.invalidarComun && E.invalidarComun("ecoMod"); E.invalidarNativo && E.invalidarNativo("ecoMod"); st.res = null; }   // v52 (auditoría H01): un error no deja exportable la estimación anterior
      }
      const tiles = arr => `<div class="tiles">${arr.map(t => A.tile(t[0], t[1], t[2] || "")).join("")}</div>`;
      const tabla = (cab, filas) => `<div class="scroll"><table class="stack"><thead><tr>${cab.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas.map(f => `<tr>${f.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      // receta: de dónde sale cada serie y qué se le hizo
      let ultDatos = null;
      function receta(esp, n, etiq0, etiq1, extra) {
        ultDatos = { fechas: esp.fechas, nombres: esp.nombres, columnas: esp.columnas };
        return `<details class="cmReceta"><summary>Datos usados: <b>${nf(n, 0)} observaciones</b> ${esc(etiq0)} → ${esc(etiq1)} · receta y exportación</summary><ol>` +
          esp.receta.map(z => `<li><b>${esc(z.nombre)}</b> <span class="mute">(${esc(z.origen)}: ${esc(z.id)})</span>${z.pasos.map((p, i) => `<code>${i + 1}. ${esc(p)}</code>`).join("")}</li>`).join("") +
          `</ol>${extra ? `<p class="small">${extra}</p>` : ""}<p class="small mute">Frecuencia común: ${FRN[esp.f]}. Se usan solo los períodos con datos en todas las variables del modelo.</p><button type="button" class="btn alt" data-exp="esp">Descargar los datos transformados (CSV)</button></details>`;
      }
      const bot = (secs) => `<div class="cmResB">${secs.map(([k, t]) => `<button type="button" class="btn alt" data-sec="${k}" aria-pressed="false">${t}</button>`).join("")}</div>` + secs.map(([k]) => `<div class="cmSub" data-s="${k}" hidden></div>`).join("");
      const desdeMatriz = (nombres, cols) => ({ nombres, cols });
      let secciones = {};
      function abrirSec(k) {
        const s = $("cmRes").querySelector(`[data-s="${k}"]`), b = $("cmRes").querySelector(`[data-sec="${k}"]`); if (!s) return;
        const on = s.hidden; s.hidden = !on; b.setAttribute("aria-pressed", String(on)); if (on && secciones[k]) secciones[k](s);
      }
      function descriptivaHTML(nombres, cols, nota, corr) {
        corr = corr || cols; const D = cols.map(c => C.descriptiva(c)), R = corr.length > 1 && corr[0].length > 2 ? C.correlaciones(E, corr) : null;
        return tabla(["Variable", "n", "Media", "Mediana", "Desvío", "Mín.", "Máx.", "P25", "P75", "Asimetría", "Curtosis"], D.map((d, i) => [esc(nombres[i]), nf(d.n, 0), num(d.media), num(d.mediana), num(d.desvio), num(d.min), num(d.max), num(d.p25), num(d.p75), num(d.asimetria, 2), num(d.curtosis, 2)])) +
          `<p class="note">${nota || ""} Curtosis de una normal: 3.</p>` +
          (R ? `<h4>Correlaciones</h4>` + tabla([""].concat(nombres.map((n, i) => String(i + 1))), R.map((f, i) => [esc((i + 1) + " · " + nombres[i])].concat(f.map((z, j) => i === j ? "1" : num(z.r, 2) + (z.p != null ? estrellas(z.p) : ""))))) + `<p class="note">Correlación de Pearson en la muestra común. *** p < 0,01, ** p < 0,05, * p < 0,1.</p>` : "");
      }

      /* ---------- resultado de la regresión ---------- */
      function pintarResReg(r) {
        const esp = st.res.esp, el = $("cmRes"); el.hidden = false;
        const sig = r.coef.filter(c => c.nombre !== "Constante" && c.p != null && c.p < 0.05), raiz = (r.diag.raiz || []).filter(z => z.raiz), bg = r.diag.bg && !r.diag.bg.err ? r.diag.bg : null;
        let ex = "";
        if (r.extra.largoPlazo && r.extra.largoPlazo.length) ex += `<h4>Efecto de largo plazo</h4>` + tabla(["Variable", "Efecto", "E.E. (método delta)", "IC 95%"], r.extra.largoPlazo.map(z => [esc(z.nombre), num(z.valor, 4), num(z.ee, 4), z.valor == null || z.ee == null ? "–" : num(z.valor - 1.96 * z.ee, 3) + " a " + num(z.valor + 1.96 * z.ee, 3)])) + `<p class="note">Suma de los coeficientes de la explicativa dividida por 1 menos la suma de los coeficientes de los rezagos de Y (${num(r.extra.largoPlazo[0].inercia, 3)}). La estabilidad se juzga con todas las raíces de la parte autorregresiva: la de mayor módulo (radio de la matriz compañera) es ${num(r.extra.largoPlazo[0].radio, Math.abs(r.extra.largoPlazo[0].radio - 1) < 0.01 ? 5 : 3)}. ${r.extra.largoPlazo[0].estable ? "Como es menor que 1, la respuesta converge y el efecto de largo plazo existe." : r.extra.largoPlazo[0].estado === "raíz unitaria" ? "Hay una raíz unitaria: la respuesta no converge y el efecto de largo plazo no está definido. Esto no dice nada sobre cointegración, que se prueba aparte." : r.extra.largoPlazo[0].estado === "indeterminado" ? "El radio queda tan cerca de 1 que el cálculo numérico no alcanza para decidir si la respuesta converge: el efecto de largo plazo no se interpreta." : "El radio es mayor que 1: la respuesta es explosiva y el cociente no es un equilibrio, por eso no se muestra."} La estabilidad se decide con una prueba exacta (Schur–Cohn en aritmética racional), que no depende de buscar las raíces.</p>`;
        if (r.extra.primeraEtapa) ex += `<h4>Primera etapa</h4>` + tabla(["Endógena", "F de los instrumentos excluidos", "Valor p", "Lectura"], r.extra.primeraEtapa.map(z => [esc(z.nombre), num(z.F, 2), pTxt(z.p), z.F == null ? "–" : z.debil ? "Instrumentos débiles (F menor que 10): la estimación puede estar sesgada hacia MCO" : "Instrumentos relevantes"]));
        if (st.caso === "pt" && E.ptDyn) { const xs = r.coef.filter(c => /cambio|depreciaci/i.test(c.nombre)), iy = r.coef.find(c => /\(t−1\)$/.test(c.nombre) && c.nombre.startsWith(etiquetaVar(porId(st.reg.y)))); if (xs.length && iy) { const P = E.ptDyn(xs.map(c => c.b), iy.b); ex += `<h4>Traspaso acumulado</h4><p>Una depreciación de 10% sube los precios ${nf(P.c1 * 10, 1)}% en el mes, ${nf(P.c3 * 10, 1)}% acumulado a 3 meses, ${nf(P.c6 * 10, 1)}% a 6 meses y ${nf(P.c12 * 10, 1)}% a 12 meses${P.lr != null ? " (largo plazo: " + nf(P.lr * 10, 1) + "%)" : ""}. Es una respuesta condicional a esta especificación, no un efecto causal.</p>`; } }
        const avisos = r.avisos.slice(); avisos.unshift("Los coeficientes miden asociaciones condicionales en la muestra; no son efectos causales.");
        // v84 (auditoría 05): el aviso separa el hallazgo, lo que ya se aplicó y lo que queda por revisar; «usá HAC» solo si no está activo
        if (bg && bg.p < 0.05) avisos.push(/HAC/.test(r.tipoErrores || "")
          ? "Autocorrelación en los residuos (Breusch-Godfrey, p " + pTxt(bg.p) + "). Errores " + r.tipoErrores + " ya aplicados: la inferencia la tiene en cuenta. Queda por revisar si a la dinámica del modelo le faltan rezagos de la dependiente."
          : "Autocorrelación en los residuos (Breusch-Godfrey, p " + pTxt(bg.p) + "). Con errores " + (r.tipoErrores || "clásicos") + " los errores estándar pueden estar subestimados: elegí HAC (Newey-West) en «Constante y errores» o sumá rezagos de la dependiente.");
        if (raiz.length) avisos.push("Posible raíz unitaria en " + raiz.map(z => z.nombre).join(", ") + ": la regresión en niveles puede ser espuria. Probá variaciones o diferencias, o el modelo de integración, cointegración y causalidad.");
        // v75 · UX03: una línea de estado dice qué se estimó y con cuántas observaciones, y se anuncia sin leer toda la tabla
        el.innerHTML = `<div class="card"><h3 tabindex="-1">Resultado · ${esc(MODELOS[r.metodo].n)}</h3><p class="note cm-hecho" role="status">${esc(MODELOS[r.metodo].n)} estimado · ${r.n} observaciones, de ${esc(r.etiquetas[0])} a ${esc(r.etiquetas.at(-1))}. <button type="button" class="lnk" data-cm-vars>Editar variables</button></p>` + receta(esp, r.n, r.etiquetas[0], r.etiquetas.at(-1), r.n < esp.fechas.length ? `La regresión usa ${r.n} de los ${esp.fechas.length} períodos comunes: los rezagos consumen los primeros.` : "") +
          `<div class="msg warn">${avisos.map(esc).join("<br>")}</div>` +
          tiles([["R² ajustado", nf(r.r2aj, 3), "R² " + nf(r.r2, 3) + " · " + r.r2tipo], ["Observaciones", nf(r.n, 0), r.etiquetas[0] + " a " + r.etiquetas.at(-1)], ["F conjunta", r.F ? nf(r.F.F, 2) : "–", r.F ? "p " + pTxt(r.F.p) : "no calculable"], ["Error estándar de la regresión", num(r.sigma, 3), "AIC " + num(r.aic, 1) + " · BIC " + num(r.bic, 1)]]) +
          tabla(["Variable", "Coeficiente", "Error estándar", "t", "Valor p", "IC 95%"], r.coef.map(c => [esc(c.nombre), num(c.b, 4) + estrellas(c.p), num(c.ee, 4), num(c.t, 2), pTxt(c.p), c.li == null ? "–" : num(c.li, 3) + " a " + num(c.ls, 3)])) +
          `<p class="note">Errores ${esc(r.tipoErrores)}. *** p < 0,01, ** p < 0,05, * p < 0,1. Intervalo del 95% con la t de ${r.df} grados de libertad.${r.instrumentos ? " Instrumentos: " + esc(r.instrumentos.join(", ")) + "." : ""}</p>` + ex +
          `<p>${sig.length ? "Significativas al 5%: " + sig.map(c => esc(c.nombre) + " (" + (c.b > 0 ? "positiva" : "negativa") + ")").join("; ") + "." : "Ninguna explicativa es significativa al 5%."} El modelo explica ${nf(r.r2 * 100, 0)}% de la variación de la dependiente.</p>` +
          `<div data-cm-disp></div>` +
          bot([["diag", "Diagnósticos"], ["ajuste", "Observado y ajustado"], ["acf", "Correlograma de residuos"], ["desc", "Estadística descriptiva de la muestra"], ["exp", "Exportar: Python, Stata, CSV"]]) + `</div>`;
        try { window.ECO_DISPERSION({ cont: el.querySelector("[data-cm-disp]"), y: r.y, X: r.X, nombres: r.nombres, coef: r.coef.map(c => c.b), w: null, metodo: r.metodo, yNombre: r.yNombre || (r.nombres && esp && esp.nombres ? esp.nombres[0] : "Y"), fitted: r.fitted, r2: r.r2, id: "cmDisp" }); } catch (er) { /* el resultado se muestra igual sin el gráfico */ }
        secciones = {
          diag: s => { const D = r.diag, f = []; if (D.bg) f.push(D.bg.err ? ["Breusch-Godfrey (autocorrelación)", "–", "–", esc(D.bg.err)] : ["Breusch-Godfrey de orden " + D.bg.order + " (autocorrelación)", num(D.bg.LM, 2), pTxt(D.bg.p), D.bg.p < 0.05 ? "Hay autocorrelación en los residuos" : "Sin evidencia de autocorrelación"]);
            if (r.dw != null) f.push(["Durbin-Watson (orden 1)", num(r.dw, 2), "–", r.dw < 1.5 ? "Autocorrelación positiva" : r.dw > 2.5 ? "Autocorrelación negativa" : "Sin autocorrelación de orden 1 evidente"]);
            if (D.acf) { const k = Math.min(12, D.acf.q.length); f.push(["Ljung-Box Q(" + k + ")", num(D.acf.q[k - 1], 2), pTxt(D.acf.p[k - 1]), D.acf.p[k - 1] < 0.05 ? "Residuos autocorrelacionados" : "Sin evidencia de autocorrelación"]); }
            if (D.bp) f.push(["Breusch-Pagan (heterocedasticidad)", num(D.bp.LM, 2), pTxt(D.bp.p), D.bp.p < 0.05 ? "Heterocedasticidad: usá errores robustos o HAC" : "Sin evidencia de heterocedasticidad"]);
            if (D.white) f.push(["White (heterocedasticidad)", num(D.white.LM, 2), pTxt(D.white.p), D.white.p < 0.05 ? "Heterocedasticidad" : "Sin evidencia de heterocedasticidad"]);
            if (D.jb) f.push(["Jarque-Bera (normalidad)", num(D.jb.JB, 2), pTxt(D.jb.p), (D.jb.p < 0.05 ? "Residuos no normales" : "Compatible con normalidad") + " · asimetría " + num(D.jb.asimetria, 2) + ", curtosis " + num(D.jb.curtosis, 2)]);
            if (r.cond != null) f.push(["Número de condición (X normalizada)", num(r.cond, 1), "–", r.cond > 30 ? "Colinealidad alta" : "Aceptable"]);
            if (D.vif && D.vif.vif) D.vif.vif.forEach(z => f.push(["Factor de inflación de la varianza · " + esc(z.nombre), num(z.vif, 2), "–", z.vif > 10 ? "Colinealidad alta" : z.vif > 5 ? "Moderada" : "Baja"]));
            s.innerHTML = `<h4>Diagnósticos de los residuos</h4>` + tabla(["Prueba", "Estadístico", "Valor p", "Lectura"], f) + (D.raiz ? `<h4>Raíz unitaria de cada variable en la muestra</h4>` + tabla(["Variable", "ADF (p)", "KPSS (p)", "Lectura"], D.raiz.map(z => z.err ? [esc(z.nombre), "–", "–", esc(z.err)] : [esc(z.nombre), pTxt(z.adf), pTxt(z.kpss), z.estacionaria ? "Estacionaria" : z.raiz ? "Posible raíz unitaria" : "Las pruebas no coinciden"])) + `<p class="note">ADF con rezagos por AIC (nula: raíz unitaria) y KPSS (nula: estacionaria).</p>` : ""); },
          ajuste: s => { s.innerHTML = `<div class="cmGrid"><div><h4>Observado y ajustado</h4><div class="cv sm"><canvas id="cmC1"></canvas></div></div><div><h4>Residuos</h4><div class="cv sm"><canvas id="cmC2"></canvas></div></div></div>`;
            chart("cmC1", { type: "line", data: { labels: r.etiquetas, datasets: [ds("Observado", r.y, 0), ds("Ajustado", r.fitted, 1, { borderDash: [5, 4] })] }, options: { plugins: { legend: { position: "top" } }, scales: { x: { ticks: { maxTicksLimit: 8 } } } } });
            chart("cmC2", { type: "bar", data: { labels: r.etiquetas, datasets: [Object.assign(ds("Residuo", r.resid, 0), { type: "bar", borderWidth: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 8 } } } } }); },
          acf: s => { s.innerHTML = `<div class="cmGrid"><div><h4>Autocorrelación (ACF)</h4><div class="cv sm"><canvas id="cmC3"></canvas></div></div><div><h4>Autocorrelación parcial (PACF)</h4><div class="cv sm"><canvas id="cmC4"></canvas></div></div></div><p class="note">Los tallos que salen de la banda sombreada son autocorrelaciones significativas al 95%.</p>`; if (r.diag.acf) barras("cmC3", r.diag.acf.acf, r.diag.acf.banda); if (r.diag.pacf) barras("cmC4", r.diag.pacf.pacf, r.diag.pacf.banda); },
          desc: s => { s.innerHTML = `<h4>Estadística descriptiva de la muestra de la regresión</h4>` + descriptivaHTML(r.datos.nombres, r.datos.columnas, "Muestra de la regresión: " + r.n + " períodos, " + r.etiquetas[0] + " a " + r.etiquetas.at(-1) + ", con las variables ya transformadas y rezagadas."); },
          exp: s => { s.innerHTML = `<p class="rev18-actions"><button class="btn alt" type="button" data-exp="coef">Coeficientes (CSV)</button><button class="btn alt" type="button" data-exp="datos">Datos de la muestra (CSV)</button><button class="btn alt" type="button" data-exp="py">Script de Python</button><button class="btn alt" type="button" data-exp="stata">Do-file de Stata</button><button class="btn alt" type="button" data-exp="json">Resultado (JSON)</button></p><p class="note">Los scripts traen los datos de la muestra adentro y reproducen la estimación con statsmodels o con Stata.</p>`; }
        };
        captura(r);
      }
      function barras(id, vals, banda) { window.ECO_GRAF.correlograma(id, vals, banda, "Autocorrelación"); }

      /* ---------- integración, cointegración y causalidad ---------- */
      function muestraContinua(ids, minimo) {
        const vs = ids.map(porId).filter(Boolean); if (vs.length < 2) throw Error("Elegí al menos 2 variables.");
        const e0 = espacio(vs), e = C.continuo(e0); if (!["M", "T"].includes(e.f)) throw Error("Este modelo trabaja con series mensuales o trimestrales: cambiá la frecuencia común.");
        if (e.fechas.length < minimo) throw Error(`La muestra común continua tiene ${e.fechas.length} períodos y hacen falta al menos ${minimo}: ampliá el rango o quitá alguna variable con poca historia.`);
        return { e, e0 };
      }
      function resCoi() {
        if (!A.coiFlujo || !A.coiFlujo.plantilla) throw Error("La herramienta de cointegración no está disponible.");
        const c = st.coi, { e, e0 } = muestraContinua(c.sel, 40); if (c.sel.length > 4) throw Error("Elegí hasta 4 variables.");
        const D = { f: e.f, Y: e.fechas.map((_, i) => e.columnas.map(col => col[i])), t: e.fechas.map(d => (+d.slice(0, 4)) * 12 + (+d.slice(5, 7) - 1) + (e.f === "T" ? 2 : 0)), nombres: e.nombres, cortos: e.nombres, conDato: e0.fechas.length };
        const R = A.coiFlujo.analizar(D, { det: c.det, crit: c.crit, rez: c.rez }), el = $("cmRes"); el.hidden = false;
        el.innerHTML = `<div class="card"><h3>Resultado · Integración, cointegración y causalidad</h3>` + receta(e, e.fechas.length, e.etiquetas[0], e.etiquetas.at(-1), e.cortados ? `Se usa el tramo continuo más largo: quedan afuera ${e.cortados} períodos con datos sueltos.` : "") + `</div><div id="cmCoiHost">${A.coiFlujo.plantilla("cmk")}</div><div class="card">${bot([["desc", "Estadística descriptiva de la muestra"]])}</div>`;
        A.coiFlujo.pintar(R, "cmk");
        ["cmkResV", "cmkResL"].forEach(id => { const x = document.getElementById(id); if (x) x.addEventListener("change", () => A.coiFlujo.correlograma(R, "cmk")); });
        secciones = { desc: s => { s.innerHTML = descriptivaHTML(e.nombres, e.columnas, "Muestra común continua."); } };
        estado(e.fechas.length + " períodos · " + e.etiquetas[0] + " a " + e.etiquetas.at(-1));
      }

      /* ---------- VAR e impulso-respuesta ---------- */
      function resVar() {
        const c = st.var, { e } = muestraContinua(c.sel, 30); if (c.sel.length > 4) throw Error("El VAR usa hasta 4 variables.");
        const r = C.var(E, ST, e, { crit: c.crit, p: c.p, H: c.H ? +c.H : undefined }), el = $("cmRes"); el.hidden = false;
        const K = r.K, nn = e.nombres;
        el.innerHTML = `<div class="card"><h3>Resultado · VAR e impulso-respuesta</h3>` + receta(e, e.fechas.length, e.etiquetas[0], e.etiquetas.at(-1), e.cortados ? `Se usa el tramo continuo más largo (${e.cortados} períodos sueltos afuera).` : "") +
          `<div class="msg warn">El impulso-respuesta está identificado por el orden de las variables (descomposición de Cholesky): con otro orden, otros resultados. Mide respuestas dinámicas condicionales al modelo, no efectos causales estructurales.${r.estable ? "" : "<br>El VAR no es estable (raíz unitaria o explosiva): el impulso-respuesta no converge. Probá variables en variaciones o diferencias."}</div>` +
          tiles([["Rezagos", String(r.p), c.crit === "fijo" ? "fijados por vos" : "elegidos por " + c.crit.toUpperCase()], ["Períodos", nf(r.T, 0), e.etiquetas[0] + " a " + e.etiquetas.at(-1)], ["Estabilidad", r.estable ? "Estable" : "No estable", "radio espectral " + num(r.rho, 3)], ["Bandas", "90%", r.reps + " remuestreos"]]) +
          `<h4>Impulso-respuesta</h4><label class="cmLab" style="max-width:420px">Shock en<select id="cmImp">${nn.map((n, j) => `<option value="${j}">${esc(n)}</option>`).join("")}</select></label><div class="cmGrid" id="cmIrf"></div><p class="note">Respuesta a un shock de un desvío estándar, en las unidades de cada variable. Banda del 90% por remuestreo de residuos.</p>` +
          `<h4>Causalidad de Granger</h4>` + tabla(["Hipótesis nula", "F", "gl", "Valor p", "Lectura"], r.granger.map(g => [esc(nn[g.causa].charAt(0).toUpperCase() + nn[g.causa].slice(1)) + " no causa a " + esc(nn[g.efecto]), num(g.F, 2), g.gl.join(" y "), pTxt(g.p), g.p < 0.05 ? "Se rechaza: la primera ayuda a predecir a la segunda" : "No se rechaza"])) +
          bot([["lags", "Selección de rezagos"], ["desc", "Estadística descriptiva de la muestra"]]) + `</div>`;
        const pintaIrf = () => { const j = +$("cmImp").value; $("cmIrf").innerHTML = nn.map((n, i) => `<div><h5 style="margin:6px 0">Respuesta de ${esc(n)}</h5><div class="cv sm"><canvas id="cmIrf${i}"></canvas></div></div>`).join("");
          const labs = Array.from({ length: r.H + 1 }, (_, h) => String(h));
          nn.forEach((_, i) => chart("cmIrf" + i, { type: "line", data: { labels: labs, datasets: [ds("Respuesta", labs.map((_, h) => r.irf[h][i][j]), 0), ds("Banda 5%", labs.map((_, h) => r.banda(h, i, j, 0.05)), 3, { borderDash: [4, 4], pointRadius: 0 }), ds("Banda 95%", labs.map((_, h) => r.banda(h, i, j, 0.95)), 3, { borderDash: [4, 4], pointRadius: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "períodos después del shock" } } } } })); };
        $("cmImp").addEventListener("change", pintaIrf); pintaIrf();
        secciones = { lags: s => { const so = r.so, ps = so.ic.aic.map((_, i) => i + so.pmin); s.innerHTML = tabla(["Rezagos", "AIC", "BIC", "HQ"], ps.map((p, i) => [String(p), num(so.ic.aic[i], 3) + (so.sel.aic === p ? " ←" : ""), num(so.ic.bic[i], 3) + (so.sel.bic === p ? " ←" : ""), num(so.ic.hqic[i], 3) + (so.sel.hqic === p ? " ←" : "")])) + `<p class="note">Con la misma muestra para todos los órdenes, como statsmodels (select_order). La flecha marca el mínimo de cada criterio.</p>`; },
          desc: s => { s.innerHTML = descriptivaHTML(e.nombres, e.columnas, "Muestra común continua."); } };
        estado(r.T + " períodos · VAR(" + r.p + ")");
      }

      /* ---------- pronóstico y backtesting ---------- */
      function resPro() {
        const c = st.pro, v = porId(c.y); if (!v) throw Error("Elegí la variable a pronosticar.");
        const e = C.continuo(espacio([v])); if (e.fechas.length < 40) throw Error("Hacen falta al menos 40 períodos continuos para pronosticar con backtesting (hay " + e.fechas.length + ").");
        const y = e.columnas[0], h = c.h ? +c.h : ({ M: 12, T: 8, S: 4, A: 3 })[e.f], r = C.pronostico(E, y, { h, crit: c.crit }), el = $("cmRes"); el.hidden = false;
        const paso = C.PASO[e.f], m0 = (+e.fechas.at(-1).slice(0, 4)) * 12 + (+e.fechas.at(-1).slice(5, 7) - 1), fut = Array.from({ length: h }, (_, k) => { const m = m0 + paso * (k + 1); return C.etiqueta(Math.floor(m / 12) + "-" + String(m % 12 + 1).padStart(2, "0") + "-01", e.f); });
        const nh = Math.min(y.length, 4 * h + 12), hist = e.etiquetas.slice(-nh), labs = hist.concat(fut), pad = a => Array(nh).fill(null).concat(a), yh = y.slice(-nh).concat(Array(h).fill(null));
        const bt = r.backtest;
        el.innerHTML = `<div class="card"><h3>Resultado · Pronóstico de ${esc(e.nombres[0])}</h3>` + receta(e, y.length, e.etiquetas[0], e.etiquetas.at(-1), "El pronóstico está en las unidades de la variable transformada.") +
          tiles([["Modelo", "AR(" + r.p + ")", "orden por " + c.crit.toUpperCase()], ["Próximo período", num(r.pt[0], 2), fut[0] + " · banda 95%: " + num(r.lo95[0], 2) + " a " + num(r.hi95[0], 2)], ["Último pronóstico", num(r.pt.at(-1), 2), fut.at(-1)], ["Media de largo plazo", r.mean != null ? num(r.mean, 2) : "–", r.stable ? "el modelo es estable" : "el modelo no es estable"]]) +
          `<div class="cv"><canvas id="cmPro"></canvas></div><p class="note">Bandas del 80% y 95% por simulación de 2.000 trayectorias con errores normales. No incorporan la incertidumbre de los parámetros ni cambios de régimen.</p>` +
          (bt.tabla ? `<h4>Backtesting de origen móvil</h4>` + tabla(["Horizonte", "Pronósticos", "RMSE del AR", "MAE del AR", "RMSE paseo aleatorio", "RMSE media", "Lectura"], bt.tabla.map(z => [String(z.h), String(z.n), num(z.rmse, 3), num(z.mae, 3), num(z.rmseNaive, 3), num(z.rmseMedia, 3), z.rmse < z.rmseNaive && z.rmse < z.rmseMedia ? "El AR le gana a las dos referencias" : z.rmse < z.rmseNaive ? "Le gana al paseo aleatorio" : "No le gana al paseo aleatorio"])) + `<p class="note">${bt.origenes} orígenes: en cada uno se reestima el AR(${r.p}) solo con los datos hasta ese período y se pronostica hacia adelante, como si se hubiera hecho en ese momento.</p>` : "") +
          bot([["desc", "Estadística descriptiva de la muestra"]]) + `</div>`;
        chart("cmPro", { type: "line", data: { labels: labs, datasets: [ds("Observado", yh, 0), ds("Pronóstico", pad(r.pt), 1), ds("Banda 95% inf.", pad(r.lo95), 3, { borderDash: [4, 4], pointRadius: 0 }), ds("Banda 95% sup.", pad(r.hi95), 3, { borderDash: [4, 4], pointRadius: 0 }), ds("Banda 80% inf.", pad(r.lo80), 2, { borderDash: [2, 3], pointRadius: 0 }), ds("Banda 80% sup.", pad(r.hi80), 2, { borderDash: [2, 3], pointRadius: 0 })] }, options: { plugins: { legend: { position: "top" } }, scales: { x: { ticks: { maxTicksLimit: 10 } } } } });
        secciones = { desc: s => { s.innerHTML = descriptivaHTML(e.nombres, e.columnas, "Muestra continua de la variable."); } };
        estado(y.length + " períodos · AR(" + r.p + ")");
      }

      /* ---------- panel de estadística descriptiva y gráficos ---------- */
      let graf = { modo: "series", a: 0, b: 1, muestra: "comun" };
      function pintarPanel() {
        const p = $("cmPanel"); p.hidden = !st.panel; if (!st.panel) return;
        if (!st.vars.length) { p.innerHTML = `<p class="small mute" style="margin:0">Agregá variables para ver su estadística descriptiva y sus gráficos.</p>`; return; }
        let e; try { e = espacio(st.vars); } catch (er) { p.innerHTML = `<p class="msg warn">${esc(er.message)}</p>`; return; }
        if (st.panel === "desc") {
          const comun = graf.muestra === "comun", cols = comun ? e.columnas : e.propias.map(z => z.valores);
          p.innerHTML = `<div class="cmIn" style="justify-content:space-between"><h3 style="margin:0">Estadística descriptiva</h3><label>Muestra<select id="cmMu"><option value="comun">Común a todas (${e.fechas.length} períodos)</option><option value="propia">Cada serie con todos sus datos</option></select></label></div>` +
            (comun && !e.fechas.length ? `<p class="msg warn">Las variables no tienen períodos en común: elegí «Cada serie con todos sus datos».</p>` : descriptivaHTML(e.nombres, cols, comun ? "Muestra común: " + (e.etiquetas[0] || "") + " a " + (e.etiquetas.at(-1) || "") + ", frecuencia " + FRN[e.f] + "." : "Cada variable con todos sus períodos disponibles en el rango elegido; las correlaciones usan la muestra común.", e.columnas)) +
            `<p><button type="button" class="btn alt" data-exp="esp">Descargar los datos transformados (CSV)</button></p>`;
          $("cmMu").value = graf.muestra; $("cmMu").addEventListener("change", () => { graf.muestra = $("cmMu").value; pintarPanel(); });
          ultDatos = { fechas: e.fechas, nombres: e.nombres, columnas: e.columnas }; return;
        }
        const nn = e.nombres, opV = sel => nn.map((n, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${esc((i + 1) + " · " + n)}</option>`).join("");
        if (graf.a >= nn.length) graf.a = 0; if (graf.b >= nn.length) graf.b = Math.min(1, nn.length - 1);
        p.innerHTML = `<div class="cmIn"><h3 style="margin:0 auto 0 0">Gráficos</h3>${[["series", "Series"], ["est", "Estandarizadas"], ["hist", "Histograma"], ["disp", "Dispersión"]].map(([k, t]) => `<button type="button" class="btn alt" data-g="${k}" aria-pressed="${graf.modo === k}">${t}</button>`).join("")}</div>` +
          (graf.modo === "hist" ? `<label class="cmLab" style="max-width:420px;margin-top:8px">Variable<select id="cmGa">${opV(graf.a)}</select></label>` : graf.modo === "disp" ? `<div class="cmIn" style="margin-top:8px"><label>Eje horizontal (X)<select id="cmGa">${opV(graf.a)}</select></label><label>Eje vertical (Y)<select id="cmGb">${opV(graf.b)}</select></label></div>` : "") +
          `<div class="cv" style="margin-top:8px"><canvas id="cmG"></canvas></div><p class="note" id="cmGn"></p>`;
        p.querySelectorAll("[data-g]").forEach(b => b.addEventListener("click", () => { graf.modo = b.dataset.g; pintarPanel(); }));
        ["cmGa", "cmGb"].forEach(id => { const x = document.getElementById(id); if (x) x.addEventListener("change", () => { graf[id === "cmGa" ? "a" : "b"] = +x.value; pintarPanel(); }); });
        if (graf.modo === "series" || graf.modo === "est") {
          // series: cada una con todos sus datos sobre el calendario común de fechas
          const fechas = [...new Set(e.propias.flatMap(z => z.fechas))].sort(), labs = fechas.map(d => C.etiqueta(d, e.f));
          const dss = e.propias.map((z, j) => { const mp = new Map(z.fechas.map((d, i) => [d, z.valores[i]])); let vals = fechas.map(d => mp.has(d) ? mp.get(d) : null); if (graf.modo === "est") { const dd = C.descriptiva(vals); vals = vals.map(v => v == null || !dd.desvio ? null : (v - dd.media) / dd.desvio); } return ds(nn[j], vals, j, { pointRadius: 0, spanGaps: false }); });
          chart("cmG", { type: "line", data: { labels: labs, datasets: dss }, options: { plugins: { legend: { position: "top" } }, scales: { x: { ticks: { maxTicksLimit: 10 } } } } });
          $("cmGn").textContent = graf.modo === "est" ? "Cada serie estandarizada (media 0 y desvío 1) para compararlas en una misma escala." : "Cada serie en sus unidades, con la transformación elegida.";
        } else if (graf.modo === "hist") {
          const h = C.histograma(e.propias[graf.a].valores), labs = h.cuenta.map((_, i) => num(h.bordes[i], 2) + " a " + num(h.bordes[i + 1], 2));
          chart("cmG", { type: "bar", data: { labels: labs, datasets: [Object.assign(ds("Frecuencia", h.cuenta, 0), { type: "bar", borderWidth: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "períodos" } } } } });
          const d = C.descriptiva(e.propias[graf.a].valores); $("cmGn").textContent = d.n + " períodos · media " + num(d.media) + " · mediana " + num(d.mediana) + " · desvío " + num(d.desvio) + " · asimetría " + num(d.asimetria, 2) + ".";
        } else {
          const xa = e.columnas[graf.a], yb = e.columnas[graf.b]; if (!xa || xa.length < 3) { $("cmGn").textContent = "Las variables no tienen suficientes períodos en común."; return; }
          const r = E.ols(yb, xa.map(v => [1, v]), { se: "clasico" }), lo = Math.min(...xa), hi = Math.max(...xa), rr = C.correlaciones(E, [xa, yb])[0][1];
          chart("cmG", { type: "scatter", data: { datasets: [{ label: "Períodos", data: xa.map((v, i) => ({ x: v, y: yb[i] })), backgroundColor: "#2E6DA4" }, { label: "Recta de MCO", type: "line", data: [{ x: lo, y: r.b[0] + r.b[1] * lo }, { x: hi, y: r.b[0] + r.b[1] * hi }], borderColor: "#C0392B", pointRadius: 0, fill: false }] }, options: { plugins: { legend: { position: "top" } }, scales: { x: { type: "linear", title: { display: true, text: nn[graf.a] } }, y: { title: { display: true, text: nn[graf.b] } } } } });
          $("cmGn").textContent = xa.length + " períodos comunes · pendiente " + num(r.b[1], 3) + " · correlación " + num(rr.r, 2) + (rr.p != null ? " (p " + pTxt(rr.p) + ")" : "") + ". Es una asociación simple, sin controles.";
        }
      }

      /* ---------- exportación ---------- */
      function descargar(nombre, contenido, tipo) { const u = URL.createObjectURL(new Blob([contenido], { type: tipo })), a = document.createElement("a"); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 500); }
      const csvEsp = d => "fecha," + d.nombres.map(n => '"' + n.replace(/"/g, "'") + '"').join(",") + "\n" + d.fechas.map((f, i) => f + "," + d.columnas.map(c => c[i] == null ? "" : c[i]).join(",")).join("\n");
      host.addEventListener("click", e => {
        const s = e.target.closest("[data-sec]"); if (s && $("cmRes").contains(s)) { abrirSec(s.dataset.sec); return; }
        const b = e.target.closest("button[data-exp]"); if (!b) return;
        if (b.dataset.exp === "esp") { if (ultDatos) descargar("datos_transformados.csv", csvEsp(ultDatos), "text/csv;charset=utf-8"); return; }
        const r = st.res && st.res.r; if (!r) return; const sc = C.scripts(r), base = "modelo_" + r.metodo;
        if (b.dataset.exp === "coef") descargar(base + "_coeficientes.csv", "variable,coeficiente,ee,t,p,ic95_inf,ic95_sup\n" + r.coef.map(c => ['"' + c.nombre.replace(/"/g, "'") + '"', c.b, c.ee, c.t, c.p, c.li, c.ls].join(",")).join("\n") + "\n\nn," + r.n + "\nr2," + r.r2 + "\nr2_ajustado," + r.r2aj + "\nerrores," + r.tipoErrores, "text/csv;charset=utf-8");
        if (b.dataset.exp === "datos") descargar(base + "_datos.csv", "# " + r.datos.nombres.map((n, i) => "v" + i + " = " + n).join(" | ") + "\n" + sc.csv, "text/csv;charset=utf-8");
        if (b.dataset.exp === "py") descargar(base + ".py", sc.py, "text/x-python");
        if (b.dataset.exp === "stata") descargar(base + ".do", sc.stata, "text/plain");
        if (b.dataset.exp === "json") { const { X, ...resto } = r; descargar(base + ".json", JSON.stringify({ ...resto, especificacion: { metodo: r.metodo, columnas: r.cols } }, null, 1), "application/json"); }
      });
      function captura(r) {
        if (!E.capturarComun) return; const privado = usadasReg().some(v => v.origen === "tu archivo");
        try { E.capturarComun("ecoMod", { metodo: "Estimación de modelos · " + r.metodo.toUpperCase(), nombre: etiquetaVar(porId(st.reg.y)), especificacion: { metodo: r.metodo, frecuencia: r.frecuencia, columnas: r.cols, errores: r.tipoErrores, constante: r.nombres[0] === "Constante" }, muestra: { n: r.n, desde: r.fechas[0].slice(0, 7), hasta: r.fechas.at(-1).slice(0, 7), frecuencia: r.frecuencia }, bloques: [{ nombre: r.metodo.toUpperCase(), n: r.n, coeficientes: r.coef.map(c => ({ nombre: c.nombre, b: c.b, ee: c.ee, t: c.t, p: c.p, efectoMarginal: null })), metricas: { r2: r.r2, errores: r.tipoErrores }, avisos: [] }], insumos: [r.fechas, r.datos.columnas], privado, avisos: r.avisos, diagnosticos: { bg: r.diag.bg || null, jb: r.diag.jb || null } }); } catch (_) {}
      }

      /* ---------- modo: series de tiempo o microdatos EPH ---------- */
      function modo(f) {
        st.modo = ["eph", "apl"].includes(f) ? f : "series";
        host.querySelectorAll("[data-cmf]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cmf === st.modo)));
        $("cmSeries").hidden = st.modo !== "series"; $("cmEph").hidden = st.modo !== "eph"; $("cmApl").hidden = st.modo !== "apl";
        if (st.modo === "apl") pintarApl();
        A.__aplVista = null; $("cmAplVista").hidden = true; $("cmAplLista").hidden = false;  // la vista armada se abre después, desde A.abrirAplVista
        if (st.modo === "eph") { if (A.constructorEPH) A.constructorEPH.abrir($("cmEphHost")); else { const lab = document.getElementById("microLab"); if (lab && lab.parentElement !== $("cmEphHost")) { A.__microCasa = A.__microCasa || { padre: lab.parentElement, sig: lab.nextSibling }; $("cmEphHost").append(lab); } if (lab) { lab.hidden = false; lab.open = true; } } }
      }
      /* ---------- aplicaciones empíricas: series de tiempo y microdatos EPH ---------- */
      const aplicaciones = () => CASOS.map(c => ({ k: c.k, datos: "series", tema: c.tema || "Otras", n: c.n, d: c.d, tag: "Series · " + MODELOS[c.m].n.split(" (")[0] }))
        .concat(A.constructorEPH && A.constructorEPH.CASOS ? A.constructorEPH.CASOS.map(c => ({ k: c.k, datos: "eph", tema: c.tema, n: c.n, d: c.d, tag: "EPH · " + c.tag })) : [])
        // v36: estimaciones armadas con la EPH que conservan sus propios controles (app21: A.APL_VISTAS)
        .concat((A.APL_VISTAS || []).map(c => ({ k: c.k, datos: "vista", tema: c.tema, n: c.n, d: c.d, tag: "EPH · " + c.tag })));
      // v55 · trabajos de donde salen la técnica o la especificación (referencias_modelos.js): cita corta y, al desplegar, la completa
      const refsApl = a => ((window.REFERENCIAS_APLICACIONES || {})[(a.datos === "vista" ? "vista" : a.datos) + ":" + a.k]) || [];
      const refsAplHTML = a => { const r = refsApl(a); return r.length ? `<details class="cmApRef"><summary>${esc(r.map(x => x[0]).join("; "))}</summary><ul>${r.map(x => `<li>${esc(x[1])}</li>`).join("")}</ul></details>` : ""; };
      function pintarApl() {
        const q = norm($("cmAplQ").value).trim().split(/\s+/).filter(Boolean), f = $("cmAplF").value, temas = {};
        aplicaciones().filter(a => (!f || a.datos === f || (f === "eph" && a.datos === "vista")) && q.every(t => norm(a.n + " " + a.d + " " + a.tema + " " + a.tag + " " + refsApl(a).map(r => r[0]).join(" ")).includes(t))).forEach(a => (temas[a.tema] = temas[a.tema] || []).push(a));
        $("cmAplL").innerHTML = Object.entries(temas).map(([t, l]) => `<h4 class="cmApG">${esc(t)}</h4>` + l.map(a => `<div class="cmApR"><div><b>${esc(a.n)}</b><span class="cmTag">${esc(a.tag)}</span><p>${esc(a.d)}</p>${refsAplHTML(a)}</div><button type="button" class="btn alt" data-abrir="${a.datos}:${a.k}" aria-label="Abrir ${esc(a.n)}">Abrir</button></div>`).join("")).join("") || `<p class="small mute">Sin coincidencias. Probá otro término.</p>`;
      }
      $("cmAplQ").addEventListener("input", pintarApl); $("cmAplF").addEventListener("change", pintarApl);
      $("cmAplL").addEventListener("click", e => { const b = e.target.closest("[data-abrir]"); if (!b) return; const [d, k] = b.dataset.abrir.split(":"); if (d === "vista") { if (A.abrirAplVista) A.abrirAplVista(k); return; } if (d === "eph") { modo("eph"); A.constructorEPH.cargarCaso(k); } else { modo("series"); cargarCaso(k); } host.scrollIntoView({ block: "start" }); });
      if (A.MDR && A.MDR.micro) { const orig = A.MDR.micro; A.MDR.micro = (...a) => { const lab = document.getElementById("microLab"), c = A.__microCasa; if (lab && c && lab.parentElement !== c.padre) c.padre.insertBefore(lab, c.sig && c.sig.parentElement === c.padre ? c.sig : null); return orig(...a); }; }
      // otras vistas abren el constructor con variables ya cargadas: lista [[clave de la plataforma, "base|tr", regla]], la primera es Y
      // v76 · UX08: el ejemplo editable para empezar: desocupación de la EPH e inflación trimestral, por MCO
      document.addEventListener("click", e => { if (!e.target.closest("[data-cm-ejemplo]") || !A.constructor) return; A.constructor.cargarVariables([["eph_ag_des", "orig|niv"], ["infm", "orig|niv", "compuesta_pct"]], "mco", "0"); const r = $("cmRes"), t = r && !r.hidden && r.querySelector("h3"); if (t) { window.scrollTo({ top: r.getBoundingClientRect().top + scrollY - 76 }); t.focus({ preventScroll: true }); } });
      // v75 · UX03: «Editar variables» vuelve al panel de variables sin perder la estimación
      document.addEventListener("click", e => { if (!e.target.closest("[data-cm-vars]")) return; const v = $("ecoMod"); if (v) { window.scrollTo({ top: v.getBoundingClientRect().top + scrollY - 76 }); const f = v.querySelector("input[type=search], input, select"); f && f.focus({ preventScroll: true }); } });
      function cargarVariables(lista, modelo = "mco", rz = "0") {
        st.vars = []; st.frec = "auto"; st.desde = st.hasta = ""; sinCaso(); $("cmDesdeDatos").hidden = true;
        const ids = lista.filter(z => S[z[0]]).map(([key, trv, regla]) => nuevaVar({ serie: deSR(key), nombre: S[key].n, origen: "plataforma", ref: { tipo: "sr", key } }, trv, regla).id);
        st.modelo = modelo; st.reg = { y: ids[0], x: {}, ylags: 0, ardlP: 1, ardlQ: 1, dummies: [], estacionales: false, constante: true, se: "hac", hacLags: "" };
        ids.slice(1).forEach(id => { st.reg.x[id] = { on: true, rz, rol: "ex" }; });
        modo("series"); pintarVars(); pintarCfg(); estimar(true);
      }
      // v84: la columna de variables acompaña al resultado (sticky, debajo de la barra) solo si entra en la pantalla; si es más alta,
      // se desplaza con la página, así lo de abajo (buscador, botones) siempre se alcanza
      if (!A._cmAltaRO && window.ResizeObserver) { const chk = () => document.querySelectorAll(".cmIzq").forEach(a => a.classList.toggle("cm-alta", a.getBoundingClientRect().height > innerHeight - 84));
        A._cmAltaRO = new ResizeObserver(chk); const obs = () => document.querySelectorAll(".cmIzq").forEach(a => { if (!a._ro) { a._ro = 1; A._cmAltaRO.observe(a); } }); obs(); setTimeout(obs, 1500); addEventListener("resize", chk); addEventListener("hashchange", () => setTimeout(obs, 300)); document.addEventListener("click", () => setTimeout(obs, 300)); }
      // v83: vuelve a foja cero sin recargar la página (variables, frecuencia, período, modelo y resultado)
      function limpiar() {
        clearTimeout(tm); sinCaso();
        st.vars = []; st.frec = "auto"; st.desde = st.hasta = ""; st.modelo = "mco"; st.res = null; st.panel = "";
        st.reg = { y: null, x: {}, ylags: 0, ardlP: 1, ardlQ: 1, dummies: [], estacionales: false, constante: true, se: "hac", hacLags: "" };
        st.coi = { sel: null, det: "co", crit: "aic", rez: 2 }; st.var = { sel: null, crit: "aic", p: 2, H: "" }; st.pro = { y: null, h: "", crit: "aic" };
        $("cmRes").innerHTML = ""; $("cmRes").hidden = true; $("cmDesdeDatos").hidden = true; estado("");
        E.invalidarComun && E.invalidarComun("ecoMod"); E.invalidarNativo && E.invalidarNativo("ecoMod");
        if ($("cmModelo")) $("cmModelo").value = "mco";
        todo();
      }
      $("cmLimpiar").addEventListener("click", limpiar);
      /* v83: lo que se arma en Datos llega a la misma regresión con series que se usa desde Análisis. Cada serie entra con su
         transformación cuando Análisis la calcula igual que el comparador (se comprueba dato por dato en la muestra común); si no
         (índice 100, promedios móviles) entra ya calculada, con los valores del comparador. Frecuencia y período, los del comparador. */
      function desdeDatos(items, op = {}) {
        limpiar();
        const f = op.frec === "T" ? "T" : "M", ids = [], calculadas = [];
        const igual = (id, ref) => { try { const v = porId(id), e = espacio([v], { frec: f, sinRango: true }).propias[0], m = new Map(e.fechas.map((d, i) => [d, e.valores[i]]));
          return ref.length > 0 && ref.every(([d, x]) => { const y = m.get(d); return y != null && Math.abs(y - x) <= 1e-6 * Math.max(1, Math.abs(x)); }); } catch (_) { return false; } };
        for (const it of items) {
          let z = null;
          if (it.trv && S[it.key]) { try { z = nuevaVar({ serie: deSR(it.key), nombre: S[it.key].n, origen: "plataforma", ref: { tipo: "sr", key: it.key } }, it.trv); } catch (_) { z = null; }
            if (z && !igual(z.id, it.ref || [])) { st.vars = st.vars.filter(v => v.id !== z.id); z = null; } }
          if (!z && S[it.esp]) { z = nuevaVar({ serie: deSR(it.esp), nombre: it.nombre || S[it.esp].n, origen: "plataforma", ref: { tipo: "sr", key: it.esp } }, "orig|niv"); if (z) { z.recibida = it.trTxt || "la transformación del comparador"; calculadas.push(z.nombre); } }
          if (z) ids.push(z.id);
        }
        if (!ids.length) { estado("No se pudieron traer las series desde Datos.", true); return false; }
        st.frec = f; st.desde = op.desde || ""; st.hasta = op.hasta || ""; st.modelo = "mco";
        st.reg = { y: ids[0], x: {}, ylags: 0, ardlP: 1, ardlQ: 1, dummies: [], estacionales: false, constante: true, se: "hac", hacLags: "" };
        ids.slice(1).forEach(id => { st.reg.x[id] = { on: true, rz: "0", rol: "ex" }; });
        const nota = $("cmDesdeDatos"); nota.hidden = false;
        nota.innerHTML = "<b>Traído desde Datos.</b> " + esc(ids.length + " series, frecuencia " + (f === "T" ? "trimestral" : "mensual") + (op.periodo ? ", " + op.periodo : "") + "." + (op.recorte ? " " + op.recorte : "") + " Y es la primera; las demás, explicativas (se cambia abajo).")
          + (calculadas.length ? " " + esc((calculadas.length === ids.length ? "Todas llegan" : "Llegan") + " con la transformación del comparador ya aplicada" + (calculadas.length === ids.length ? "" : ": " + calculadas.join("; ")) + "; su selector es de transformación adicional.") : "");
        modo("series"); pintarVars(); pintarCfg(); estimar(true);
        return true;
      }
      A.constructor = { pintarApl, estado: () => st, cargarCaso, cargarVariables, limpiar, desdeDatos, modo, fuente: modo, estimar, CASOS, deSR, agregar: (v, trv, regla) => { const z = nuevaVar(v, trv, regla); todo(); return z; }, setModelo: m => { st.modelo = m; todo(); } };
      A.ECOR.mod = () => { if (st.modo === "series") estimar(true); };
      A.ECOB.mod = "ecoMod";
      // el constructor tiene su propio «Estimar»: el general de Econometría se oculta en esta vista
      const menu = document.getElementById("ecoMenu"), sync = () => { const b = document.getElementById("ecoEstimar"); if (b && menu) b.parentElement.hidden = menu.value === "mod"; };
      if (menu) { menu.addEventListener("change", sync); setTimeout(sync, 0); new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ["hidden"] }); }
      todo();
    })();
  };

  /* ======================================================================================================================
     constructorEph · modo «Microdatos EPH» del constructor · antes constructor_eph.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.constructorEph = function () {
    /* constructor_eph.js · v35 (Etapa 6): modo «Microdatos EPH» del constructor de modelos.
       Corte transversal con los microdatos individuales: variables continuas, con cuadrado o categóricas (con su categoría base),
       interacciones, constante, ponderador, errores HC1 o agrupados por hogar o aglomerado, uno o varios trimestres (con efectos fijos
       de trimestre e ingresos deflactados por el IPC). Modelos: MCO, logit, probit y regresión por cuantiles.
       Datos: las bases compactas certificadas (A.cargarEPHVerificada) y, si el sitio las publica, las bases ampliadas
       (eph-ampliada/: hogar, jefatura, años de educación, rama, calificación, tamaño, sector, cobertura), verificadas por huella y
       alineadas fila por fila con la base compacta. Los datos no salen del navegador. El cálculo está en constructor_motor.js. */
    (function () {
      "use strict";
      const A = window.APP, E = window.ECO, C = window.ECO_CONSTRUCTOR, NU = window.ECO_NUCLEO, N = window.ECO_NATIVO;
      if (!A || !E || !C || !C.ephModelo) return;
      const { $, esc, nf, SR, chart, ds } = A, V = C.VARS_EPH, MAXV = 12;
      const MICRO_Q = [...new Set([...(window.EPH_SERIES && window.EPH_SERIES.q || []), ...(A.MQ || [])])].sort();
      const qLab = k => A.qLab ? A.qLab(k) : k;
      const pTxt = p => p == null || !isFinite(p) ? "–" : p < 0.001 ? "<0,001" : nf(p, 3);
      const num = (v, d = 3) => v == null || !isFinite(v) ? "–" : nf(v, d);
      const estrellas = p => p == null ? "" : p < 0.01 ? "***" : p < 0.05 ? "**" : p < 0.1 ? "*" : "";
      // v78: hilo para la regresión por cuantiles. Carga core.js (el mismo cálculo que la página) desde un archivo de la misma dirección.
      if (!A.trabajadorCuantiles) { let wk = null; A.trabajadorCuantiles = () => { if (wk !== null || A._qSinHilo) return wk || null; try {
        const src = "importScripts(" + JSON.stringify(new URL("core.js", location.href).href) + ");onmessage=e=>{const d=e.data;try{const b=self.ECO.qreg(d.Y,d.X,d.tau,d.w);postMessage({id:d.id,i:d.i,b:b?Array.from(b):null,conv:!!(b&&b.conv)})}catch(er){postMessage({id:d.id,i:d.i,error:String(er&&er.message||er)})}}";
        wk = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" }))); } catch (er) { wk = false; } return wk || null; }; }
      const MODELOS = { mco: "MCO", logit: "Logit (dependiente 0/1)", probit: "Probit (dependiente 0/1)", cuantil: "Regresión por cuantiles" };
      const MDESC = { mco: "Mínimos cuadrados ordinarios ponderados. Con una dependiente 0/1 es un modelo lineal de probabilidad.", logit: "Probabilidad de un resultado 0/1 con la función logística. Se informan los efectos marginales promedio.", probit: "Probabilidad de un resultado 0/1 con la normal acumulada. Se informan los efectos marginales promedio.", cuantil: "Relación con un cuantil de la dependiente (por ejemplo, la mediana del ingreso) en lugar de la media." };
      // Aplicaciones empíricas con microdatos (se listan en la subsección del constructor)
      const CASOS = [
        { k: "mincer", tema: "Mercado de trabajo e ingresos", n: "Ecuación de Mincer (retornos a la educación)", tag: "MCO", d: "Log del ingreso de la ocupación principal contra los años de educación, la edad y la edad al cuadrado (experiencia), el sexo, la categoría ocupacional y las horas trabajadas. El coeficiente de educación aproxima el retorno de un año más de estudio. En los resultados, «Colinealidad (VIF)» muestra el diagnóstico de cada regresor.", metodo: "mco", y: "lny", x: [["ae"], ["edad", "cuadratica"], ["mujer"], ["co", "cat"], ["h"]], alt: { ae: ["ne"] }, filtro: { peso: "pondiio" } },
        { k: "genero", tema: "Mercado de trabajo e ingresos", n: "Brecha salarial de género", tag: "MCO", d: "Log del ingreso de las mujeres frente al de los varones, con controles de educación, edad, región y horas trabajadas. El coeficiente de «Mujer» es la brecha condicional (no identifica discriminación).", metodo: "mco", y: "lny", x: [["mujer"], ["ne", "cat"], ["edad", "cuadratica"], ["rg", "cat"], ["h"]] },
        { k: "retgen", tema: "Mercado de trabajo e ingresos", n: "Retornos a la educación por sexo (interacción)", tag: "MCO", d: "Mincer con una interacción entre años de educación y sexo: ¿el retorno de un año más de estudio es distinto para mujeres y varones?", metodo: "mco", y: "lny", x: [["ae"], ["mujer"], ["edad", "cuadratica"]], inter: [["ae", "mujer"]], alt: { ae: ["ne"] } },
        { k: "desoc", tema: "Mercado de trabajo e ingresos", n: "Probabilidad de estar desocupado", tag: "logit", d: "Entre los activos, la probabilidad de estar desocupado según edad, sexo, nivel educativo y región, con efectos marginales promedio.", metodo: "logit", y: "desocupado", x: [["edad", "cuadratica"], ["mujer"], ["ne", "cat"], ["rg", "cat"]] },
        { k: "informal", tema: "Mercado de trabajo e ingresos", n: "Informalidad asalariada", tag: "probit", d: "Probabilidad de que un asalariado no tenga descuento jubilatorio según edad, sexo, educación, rama de actividad y tamaño del establecimiento.", metodo: "probit", y: "informal", x: [["edad", "cuadratica"], ["mujer"], ["ne", "cat"], ["rm", "cat"], ["tm", "cat"]] },
        { k: "partic", tema: "Mercado de trabajo e ingresos", n: "Participación laboral femenina", tag: "probit", d: "Mujeres de 25 a 60 años: probabilidad de estar activas según edad, educación, menores en el hogar, jefatura y estado civil.", metodo: "probit", y: "activo", x: [["edad", "cuadratica"], ["ne", "cat"], ["mn"], ["jf"], ["ec", "cat"]], filtro: { sexo: 2, edadMin: 25, edadMax: 60 } },
        { k: "mediana", tema: "Mercado de trabajo e ingresos", n: "Regresión por cuantiles del ingreso", tag: "cuantiles", d: "Regresión por cuantiles del log del ingreso, empezando por la mediana: cómo cambia el ingreso típico con la educación, la edad y el sexo, menos sensible a los ingresos extremos que MCO. En los resultados, «Otros cuantiles» estima los cuantiles 10, 25, 50, 75 y 90 y grafica cómo cambia cada coeficiente a lo largo de la distribución.", metodo: "cuantil", y: "lny", x: [["ne", "cat"], ["edad", "cuadratica"], ["mujer"]] }
      ];
      const st = { host: null, vars: [], metodo: "mco", tau: 0.5, y: null, xOn: {}, inter: [], constante: true, peso: "auto", se: "hogar", efTrimestre: false, deflactor: "ipc", universo: "auto", edadMin: 14, edadMax: 120, sexo: 0, region: 0, q0: MICRO_Q.at(-1), q1: MICRO_Q.at(-1), caso: "", res: null, panel: "", amp: null, ampErr: "", macro: [] };
      // variables macro: series nacionales mensuales o trimestrales, llevadas a cada trimestre con su regla (N.macroEPH)
      const REGLAS_MACRO = { media: "promedio del trimestre", cierre: "último mes del trimestre", suma: "suma del trimestre", compuesta_pct: "variación compuesta del trimestre" };
      const norm = x => String(x ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

      /* ---------- bases: compactas certificadas y ampliadas verificadas ---------- */
      const sha = async buf => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", buf))).map(b => b.toString(16).padStart(2, "0")).join("");
      let manAmp = null;
      async function manifiestoAmp() {
        if (manAmp !== null) return manAmp;
        try { const r = await fetch("eph-ampliada/manifiesto.json", { cache: "no-cache" }); if (!r.ok) throw Error(); const m = await r.json(); if (m.version !== 1 || !m.archivos) throw Error(); manAmp = m; } catch (_) { manAmp = false; }
        return manAmp;
      }
      const cacheAmp = {};
      async function ampliada(k, base) {
        const m = await manifiestoAmp(); if (!m || !m.archivos[k]) return null;
        if (cacheAmp[k]) return cacheAmp[k];
        const a = m.archivos[k]; if (a.archivo !== "eph-ampliada/eph_" + k + ".json" || !/^[a-f0-9]{64}$/.test(a.sha256)) return null;
        const r = await fetch(a.archivo + "?v=" + a.sha256.slice(0, 20)); if (!r.ok) return null;
        const buf = await r.arrayBuffer(); if (buf.byteLength !== a.bytes || await sha(buf) !== a.sha256) throw Error("Huella inválida en la base ampliada de " + qLab(k));
        const cols = JSON.parse(new TextDecoder().decode(buf));
        if (!base.ed || cols.hg.length !== base.ed.length) return null;
        if (await sha(new TextEncoder().encode(JSON.stringify([base.ed, base.sx]))) !== a.control_sha256) return null; // no alineada con la base cargada
        return (cacheAmp[k] = cols);
      }
      async function cargar(k) { if (typeof A.cargarEPHVerificada !== "function") throw Error("El acceso a los microdatos no está disponible."); const z = await A.cargarEPHVerificada(k); return z.base; }
      // deflactor de ingresos: IPC promedio de los tres meses anteriores a los de entrevista (los ingresos se declaran por el mes anterior)
      function factores(qs) {
        const ipcV = SR.S.ipc && SR.S.ipc.v || [], pos = new Map(SR.idx.map((t, i) => [t, i])), ipcMes = t => { const i = pos.get(t); return i == null ? null : ipcV[i]; };
        const val = k => NU.nivelPeriodo(ipcMes, NU.mesesDelPeriodo(+k.slice(0, 4) * 12 + 3 * (+k.slice(-1)) - 3, 3, NU.REZAGO_INGRESOS_EPH)), b = val(qs.at(-1));
        if (!(b > 0)) throw Error("Falta el IPC del trimestre base para deflactar los ingresos.");
        return Object.fromEntries(qs.map(k => { const z = val(k); if (!(z > 0)) throw Error("Falta el IPC de " + qLab(k) + " para deflactar los ingresos."); return [k, b / z]; }));
      }

      /* ---------- vista ---------- */
      function abrir(host) {
        if (st.host === host) return; st.host = host;
        host.innerHTML = `<div class="cmW">
          <aside class="card cmIzq" aria-label="Datos y variables de la EPH">
            <h3 style="margin-top:0">Trimestres</h3>
            <div class="cmIn2"><label>Desde<select id="ceQ0">${MICRO_Q.map(k => `<option value="${k}">${esc(qLab(k))}</option>`).join("")}</select></label><label>Hasta<select id="ceQ1">${MICRO_Q.map(k => `<option value="${k}">${esc(qLab(k))}</option>`).join("")}</select></label></div>
            <p class="small mute" id="ceQn" style="margin:4px 0 0"></p>
            <h3>Población</h3>
            <label class="cmLab">Universo<select id="ceUniv">${Object.entries(C.UNIV_EPH).map(([k, u]) => `<option value="${k}">${esc(u.n)}</option>`).join("")}</select></label>
            <div class="cmIn2"><label>Edad desde<input id="ceE0" type="number" min="14" max="120" value="14"></label><label>hasta<input id="ceE1" type="number" min="14" max="120" value="120"></label></div>
            <div class="cmIn2"><label>Sexo<select id="ceSx"><option value="0">Todos</option><option value="1">Varones</option><option value="2">Mujeres</option></select></label><label>Región<select id="ceRg"><option value="0">Todas</option>${Object.entries(A.RGN || { 1: "GBA", 40: "NOA", 41: "NEA", 42: "Cuyo", 43: "Pampeana", 44: "Patagonia" }).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join("")}</select></label></div>
            <h3 id="ceVarsT">Variables (0/${MAXV})</h3>
            <div id="ceVars"></div>
            <select id="ceAdd" aria-label="Agregar variable de la EPH"></select>
            <p class="small mute" id="ceAmpN" style="margin:6px 0 10px"></p>
            <h3>Variable macroeconómica</h3>
            <div id="ceMacro"></div>
            <div class="cmPick"><input type="search" id="ceMq" placeholder="+ Agregar una serie nacional (inflación, tipo de cambio…)" aria-label="Buscar una variable macroeconómica" autocomplete="off"><div class="cmLista" id="ceMl" hidden></div></div>
            <p class="small mute" style="margin:6px 0 10px">Opcional, con 3 trimestres o más. Cada persona recibe el valor de su trimestre. No se combina con los efectos fijos de trimestre.</p>
            <div class="cmBotones"><button type="button" class="btn alt" data-epanel="desc" aria-pressed="false">Estadística descriptiva</button><button type="button" class="btn alt" data-epanel="graf" aria-pressed="false">Gráficos</button></div>
          </aside>
          <div class="cmDer">
            <div class="card" id="cePanel" hidden></div>
            <div class="card cmMod">
              <label class="cmModSel"><span>Modelo</span><select id="ceModelo">${Object.entries(MODELOS).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join("")}</select></label>
              <p class="small mute" id="ceModeloTxt" style="margin:6px 0 0"></p>
              <p class="note" id="ceCasoTxt" hidden></p>
              <div id="ceCfg"></div>
              <p style="margin:12px 0 0"><button class="btn" type="button" id="ceRun">Estimar</button> <span class="small mute" id="ceEstado" role="status" aria-live="polite"></span></p>
            </div>
            <div id="ceRes" hidden></div>
          </div></div>`;
        $("ceQ0").value = st.q0; $("ceQ1").value = st.q1;
        host.addEventListener("change", cambio); host.addEventListener("click", clic);
        $("ceMq").addEventListener("input", buscarMacro);
        manifiestoAmp().then(() => todo());
        todo();
      }
      const estado = (t, mal) => { const e = $("ceEstado"); if (!e) return; e.textContent = t || ""; e.style.color = mal ? "var(--bad,#b00)" : ""; };
      const trimestres = () => { const a = MICRO_Q.indexOf(st.q0), b = MICRO_Q.indexOf(st.q1); return MICRO_Q.slice(Math.min(a, b), Math.max(a, b) + 1); };
      const hayAmp = () => !!manAmp && Object.keys(manAmp.archivos || {}).length > 0;
      const ampCubre = qs => hayAmp() && qs.every(k => manAmp.archivos[k]);  // v36: el caso usa las ampliadas solo si cubren los trimestres elegidos
      const porK = k => st.vars.find(v => v.k === k);
      function nuevaVar(k, forma, base) { if (porK(k)) return porK(k); if (st.vars.length >= MAXV) { estado("Hasta " + MAXV + " variables.", true); return null; } const v = V[k]; const z = { k, forma: forma || (v.cat ? "cat" : "lineal"), base: base != null ? base : v.base }; st.vars.push(z); return z; }
      const nombreCat = (v, c) => v.cat === "ag" ? (A.AGN && A.AGN[c]) || "Aglomerado " + c : v.cat[c];
      const niveles = v => v.cat === "ag" ? Object.keys(A.AGN || {}).map(Number) : Object.keys(v.cat).map(Number);
      function pintarVars() {
        $("ceVarsT").textContent = `Variables (${st.vars.length}/${MAXV})`;
        $("ceVars").innerHTML = st.vars.map((z, i) => { const v = V[z.k];
          const forma = v.cat ? `<select data-base aria-label="Categoría base de ${esc(v.n)}">${niveles(v).map(c => `<option value="${c}" ${+z.base === c ? "selected" : ""}>Categórica · base: ${esc(nombreCat(v, c))}</option>`).join("")}</select>`
            : v.bin ? `<small>Variable 0/1</small>` : !v.x ? `<small>Solo como dependiente</small>` : `<select data-forma aria-label="Forma de ${esc(v.n)}"><option value="lineal" ${z.forma === "lineal" ? "selected" : ""}>Continua</option><option value="cuadratica" ${z.forma === "cuadratica" ? "selected" : ""}>Continua con cuadrado</option></select>`;
          return `<div class="cmV" data-k="${z.k}"><div class="cmVh"><b>${i + 1} · ${esc(v.n)}</b><button type="button" class="cmQ" data-q aria-label="Quitar ${esc(v.n)}">✕</button></div><small>${esc([v.u, v.amp ? "bases ampliadas" : "base compacta", ""].filter(Boolean).join(" · "))}</small>${forma}</div>`; }).join("") || `<p class="small mute">Agregá variables, o abrí una especificación conocida en Aplicaciones empíricas.</p>`;
        $("ceAdd").innerHTML = `<option value="" disabled selected hidden>+ Agregar variable…</option>` + [["Dependientes", k => V[k].y && !V[k].x], ["Personas y hogares", k => V[k].x && !V[k].univ && !V[k].y], ["Trabajo", k => V[k].x && (V[k].univ || V[k].y)]].map(([g, f]) => `<optgroup label="${g}">${Object.keys(V).filter(k => f(k) && !porK(k)).map(k => `<option value="${k}" ${V[k].amp && !hayAmp() ? "disabled" : ""}>${esc(V[k].n)}${V[k].amp && !hayAmp() ? " (bases ampliadas: en el sitio publicado)" : ""}</option>`).join("")}</optgroup>`).join("");
        $("ceAmpN").textContent = hayAmp() ? "Bases ampliadas disponibles: hogar, jefatura, años de educación, rama, calificación, tamaño del establecimiento, sector y cobertura de salud." : "Las variables de las bases ampliadas (años de educación, rama, calificación, hogar y otras) se habilitan cuando el sitio las publica.";
        $("ceMacro").innerHTML = st.macro.map((m, i) => `<div class="cmV" data-m="${i}"><div class="cmVh"><b>${esc(m.titulo)}</b><button type="button" class="cmQ" data-mq aria-label="Quitar ${esc(m.titulo)}">✕</button></div><small>${esc([m.origen, m.f === "T" ? "trimestral" : "mensual", m.unidad].filter(Boolean).join(" · "))}</small>${m.f === "M" ? `<select data-mr aria-label="Cómo llevar ${esc(m.titulo)} a cada trimestre">${Object.entries(REGLAS_MACRO).filter(([k]) => m.reglas.includes(k)).map(([k, t]) => `<option value="${k}" ${k === m.regla ? "selected" : ""}>${esc("Por trimestre: " + t)}</option>`).join("")}</select>` : ""}</div>`).join("");
        const qs = trimestres(); $("ceQn").textContent = qs.length === 1 ? "Un trimestre." : qs.length + " trimestres apilados (cortes repetidos, no un panel de personas).";
        $("ceUniv").value = st.universo; $("ceE0").value = st.edadMin; $("ceE1").value = st.edadMax; $("ceSx").value = st.sexo; $("ceRg").value = st.region;
      }
      function pintarCfg() {
        const m = st.metodo; $("ceModelo").value = m; $("ceModeloTxt").textContent = MDESC[m];
        const ys = st.vars.filter(z => V[z.k].y && (m === "mco" || (m === "cuantil" ? !V[z.k].bin : V[z.k].bin)));
        if (!ys.length) { $("ceCfg").innerHTML = `<p class="small mute" style="margin:10px 0 0">${st.vars.length ? "Agregá una variable que pueda ser dependiente para este modelo: " + (m === "mco" ? "ingreso, horas o un resultado 0/1" : m === "cuantil" ? "ingreso u horas" : "participación, ocupación, desocupación o informalidad") + "." : "Agregá variables a la izquierda para armar el modelo."}</p>`; return; }
        if (!ys.some(z => z.k === st.y)) st.y = ys[0].k;
        const xs = st.vars.filter(z => z.k !== st.y && V[z.k].x), pooled = trimestres().length > 1, ing = V[st.y].ing || xs.some(z => st.xOn[z.k] !== false && V[z.k].ing);
        xs.forEach(z => { if (st.xOn[z.k] == null) st.xOn[z.k] = true; });
        const eti = z => V[z.k].n + (z.forma === "cuadratica" ? " y su cuadrado" : V[z.k].cat ? " (dummies)" : "");
        $("ceCfg").innerHTML = (m === "cuantil" ? `<div class="cmFila"><span class="cmEt">Cuantil</span><div class="cmIn"><input data-c="tau" type="number" min="0.05" max="0.95" step="0.05" value="${st.tau}" style="width:100px"><span class="small mute">0,5 es la mediana.</span></div></div>` : "") +
          `<div class="cmFila"><span class="cmEt">Dependiente (Y)</span><div><select data-c="y">${ys.map(z => `<option value="${z.k}" ${z.k === st.y ? "selected" : ""}>${esc(V[z.k].n)}</option>`).join("")}</select></div></div>` +
          `<div class="cmFila"><span class="cmEt">Explicativas</span><div>${xs.length ? xs.map(z => `<label class="cmChk" style="display:flex;margin:4px 0"><input type="checkbox" data-x="${z.k}" ${st.xOn[z.k] ? "checked" : ""}> ${esc(eti(z))}</label>`).join("") : `<p class="small mute" style="margin:8px 0 0">Agregá variables a la izquierda.</p>`}${st.macro.map(m => `<p class="small" style="margin:4px 0">+ ${esc(m.titulo)} <span class="mute">(variable macro, un valor por trimestre)</span></p>`).join("")}</div></div>` +
          `<div class="cmFila"><span class="cmEt">Interacciones</span><div>${st.inter.map((p, i) => `<div class="cmIn" style="margin-bottom:4px"><span>${esc(V[p[0]].n)} × ${esc(V[p[1]].n)}</span><button type="button" class="btn alt" data-iq="${i}" aria-label="Quitar la interacción">✕</button></div>`).join("")}
            <div class="cmIn"><select data-c="i1" aria-label="Primera variable de la interacción">${xs.map(z => `<option value="${z.k}">${esc(V[z.k].n)}</option>`).join("")}</select><span>×</span><select data-c="i2" aria-label="Segunda variable de la interacción">${xs.map((z, i) => `<option value="${z.k}" ${i === 1 ? "selected" : ""}>${esc(V[z.k].n)}</option>`).join("")}</select><button type="button" class="btn alt" data-iadd ${xs.length < 2 ? "disabled" : ""}>Agregar</button></div></div></div>` +
          `<div class="cmFila"><span class="cmEt">Constante, ponderador y errores</span><div class="cmIn"><label class="cmChk"><input type="checkbox" data-c="constante" ${st.constante ? "checked" : ""}> Constante</label>` +
            `<label>Ponderador<select data-c="peso"><option value="auto">Automático (${ing ? "PONDIIO, ingresos" : "PONDERA"})</option><option value="pondera">PONDERA</option><option value="pondiio">PONDIIO (ingresos)</option><option value="none">Sin ponderar</option></select></label>` +
            (m === "cuantil" ? "" : `<label>Errores<select data-c="se"><option value="hogar">Agrupados por hogar (recomendado)</option><option value="aglomerado">Agrupados por aglomerado</option>${st.macro.length ? `<option value="trimestre">Agrupados por trimestre (variable macro)</option>` : ""}<option value="hc1">Robustos · HC1</option><option value="clasico">Clásicos</option></select></label>`) + `</div>` +
            (!st.constante ? `<p class="small mute" style="margin:4px 0 0">Sin constante, el R² se calcula sin centrar.</p>` : "") + `</div></div>` +
          (pooled ? `<div class="cmFila"><span class="cmEt">Trimestres apilados</span><div class="cmIn"><label class="cmChk"><input type="checkbox" data-c="efTrimestre" ${st.efTrimestre ? "checked" : ""}> Efectos fijos de trimestre</label>${ing ? `<label>Ingresos<select data-c="deflactor"><option value="ipc">A precios del último trimestre (IPC)</option><option value="nominal">Corrientes de cada trimestre</option></select></label>` : ""}</div></div>` : "") +
          `<div class="cmEcu" id="ceEcu"></div>`;
        const set = (c, v) => { const e = $("ceCfg").querySelector(`[data-c=${c}]`); if (e) e.value = v; }; set("peso", st.peso); set("se", st.se); set("deflactor", st.deflactor);
        const t = [st.constante ? "c" : null].concat(xs.filter(z => st.xOn[z.k]).map(z => z.forma === "cuadratica" ? "β·" + V[z.k].n + " + γ·" + V[z.k].n + "²" : V[z.k].cat ? "Σ δ·" + V[z.k].n + "ₖ" : "β·" + V[z.k].n), st.inter.map(p => "θ·" + V[p[0]].n + "×" + V[p[1]].n), st.macro.map(m => "μ·" + m.titulo + "(trimestre)")).filter(Boolean);
        $("ceEcu").textContent = (m === "logit" ? "P(Y = 1) = Λ(" : m === "probit" ? "P(Y = 1) = Φ(" : m === "cuantil" ? "Q" + String(st.tau).replace(".", ",") + "(Y) = " : "Y = ") + t.join(" + ") + (m === "logit" || m === "probit" ? ")" : m === "mco" ? " + ε" : "") + "\nY = " + V[st.y].n + " · " + trimestres().map(qLab).join(", ").replace(/^(.{60}).+$/, "$1…");
      }
      function todo() { if (!st.host) return; pintarVars(); pintarCfg(); if (st.panel) pintarPanel(); }
      function sinCaso() { if (st.caso) { st.caso = ""; $("ceCasoTxt").hidden = true; } }
      function cambio(e) {
        const t = e.target, id = t.id, c = t.dataset.c;
        if (id === "ceQ0" || id === "ceQ1") st[id === "ceQ0" ? "q0" : "q1"] = t.value;
        else if (id === "ceUniv") st.universo = t.value; else if (id === "ceE0") st.edadMin = Math.max(14, Math.round(+t.value || 14)); else if (id === "ceE1") st.edadMax = Math.min(120, Math.round(+t.value || 120));
        else if (id === "ceSx") st.sexo = +t.value; else if (id === "ceRg") st.region = +t.value;
        else if (id === "ceAdd") { if (t.value) nuevaVar(t.value); }
        else if (id === "ceModelo") st.metodo = t.value;
        else if (t.closest("#ceVars")) { const z = porK(t.closest("[data-k]").dataset.k); if (t.matches("[data-forma]")) z.forma = t.value; if (t.matches("[data-base]")) z.base = +t.value; }
        else if (t.dataset.x) st.xOn[t.dataset.x] = t.checked;
        else if (c === "y") st.y = t.value; else if (c === "tau") st.tau = Math.min(0.95, Math.max(0.05, +t.value || 0.5));
        else if (c === "constante" || c === "efTrimestre") st[c] = t.checked; else if (["peso", "se", "deflactor"].includes(c)) st[c] = t.value;
        else if (t.matches("[data-mr]")) st.macro[+t.closest("[data-m]").dataset.m].regla = t.value;
        else if (c === "i1" || c === "i2") return;
        else return;
        if (!["ceModelo"].includes(id)) sinCaso(); todo();
      }
      function clic(e) {
        const t = e.target;
        if (t.closest("[data-q]") && t.closest("#ceVars")) { const k = t.closest("[data-k]").dataset.k; st.vars = st.vars.filter(z => z.k !== k); st.inter = st.inter.filter(p => !p.includes(k)); delete st.xOn[k]; sinCaso(); todo(); }
        else if (t.closest("[data-mq]")) { st.macro.splice(+t.closest("[data-m]").dataset.m, 1); if (st.se === "trimestre" && !st.macro.length) st.se = "hogar"; sinCaso(); todo(); }
        else if (t.closest("#ceMl [data-mk]")) { agregarMacro(t.closest("[data-mk]").dataset.mk); }
        else if (t.closest("[data-iadd]")) { const a = $("ceCfg").querySelector("[data-c=i1]").value, b = $("ceCfg").querySelector("[data-c=i2]").value; if (a && b && a !== b && !st.inter.some(p => p.includes(a) && p.includes(b))) st.inter.push([a, b]); todo(); }
        else if (t.closest("[data-iq]")) { st.inter.splice(+t.closest("[data-iq]").dataset.iq, 1); todo(); }
        else if (t.id === "ceRun") estimar();
        else if (t.closest("[data-epanel]")) { const b = t.closest("[data-epanel]"); st.panel = st.panel === b.dataset.epanel ? "" : b.dataset.epanel; st.host.querySelectorAll("[data-epanel]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.epanel === st.panel))); pintarPanel(); }
        else if (t.closest("[data-esec]")) abrirSec(t.closest("[data-esec]").dataset.esec);
        else if (t.closest("[data-eexp]")) exportar(t.closest("[data-eexp]").dataset.eexp);
      }
      /* ---------- variable macro ---------- */
      function candidatosMacro(q) {
        const t = norm(q).trim().split(/\s+/).filter(Boolean); if (!t.length) return [];
        return Object.entries(SR.S).filter(([k, x]) => x && !x.propia && !x.csv && !x.virtual && ["M", "T"].includes(x.f || "M") && Array.isArray(x.v) && t.every(w => norm(x.n + " " + (x.cat || "") + " " + k).includes(w))).slice(0, 12).map(([k, x]) => ({ k: "sr:" + k, n: x.n, d: [x.f === "T" ? "trimestral" : "mensual", x.u, "plataforma"].filter(Boolean).join(" · ") }));
      }
      let tq = 0;
      async function buscarMacro() {
        const q = $("ceMq").value, l = $("ceMl"), my = ++tq, loc = candidatosMacro(q);
        const pinta = (u) => { const items = loc.concat(u || []); l.hidden = !q.trim(); l.innerHTML = items.length ? items.map(i => `<button type="button" data-mk="${esc(i.k)}">${esc(i.n)}<small>${esc(i.d)}</small></button>`).join("") : `<div class="cmGrupo">Sin coincidencias mensuales o trimestrales.</div>`; };
        pinta();
        const a = A.masivo && A.masivo.api; if (!a || q.trim().length < 3) return;
        try { const r = await a.buscarUniversal(q, { limit: 12 }); if (my !== tq) return; const lista = (Array.isArray(r) ? r : r.resultados || r.items || []).filter(x => x && x.id && !String(x.id).startsWith("eph:") && ["R/P1M", "R/P3M"].includes(x.frecuencia)).slice(0, 10).map(x => ({ k: "u:" + x.id, n: x.titulo || x.id, d: [x.frecuencia === "R/P3M" ? "trimestral" : "mensual", x.unidad, "catálogo ampliado"].filter(Boolean).join(" · ") })); pinta(lista); } catch (_) {}
      }
      async function agregarMacro(k) {
        $("ceMl").hidden = true; $("ceMq").value = "";
        try {
          if (st.macro.length >= 3) throw Error("Hasta 3 variables macro.");
          let serie, origen;
          if (k.startsWith("sr:")) { serie = A.constructor.deSR(k.slice(3)); origen = "plataforma"; } else { serie = await A.masivo.api.serieUniversal(k.slice(2)); origen = "catálogo ampliado"; if (serie.meta.ambito && serie.meta.ambito !== "nacional") throw Error("Solo indicadores nacionales: los microdatos cubren los 31 aglomerados."); }
          const fr = serie.meta.frecuencia === "R/P3M" ? "T" : serie.meta.frecuencia === "R/P1M" ? "M" : null; if (!fr) throw Error("La variable macro tiene que ser mensual o trimestral.");
          const reglas = fr === "M" ? (N.reglas(serie.meta.frecuencia, "R/P3M") || []).map(r => r[0]).filter(r => REGLAS_MACRO[r]) : ["nativa"];
          const def = C.reglaPorDefecto(serie, null), regla = fr === "T" ? "nativa" : reglas.includes(def) ? def : reglas[0];
          st.macro.push({ k, serie, titulo: serie.meta.titulo, unidad: serie.meta.unidad || "", origen, f: fr, reglas, regla });
          if (st.efTrimestre) st.efTrimestre = false;
          if (trimestres().length < 3) estado("Una variable macro necesita al menos 3 trimestres: ampliá el período.", true);
          sinCaso(); todo();
        } catch (er) { estado(er.message, true); }
      }

      async function cargarCaso(k, extra) {
        const c = CASOS.find(z => z.k === k); if (!c) return;
        await manifiestoAmp();
        Object.assign(st, { vars: [], xOn: {}, inter: [], macro: [], metodo: c.metodo, tau: 0.5, y: c.y, constante: true, peso: "auto", se: "hogar", efTrimestre: false, universo: "auto", edadMin: 14, edadMax: 120, sexo: 0, region: 0, caso: k, ...(c.filtro || {}), ...(extra || {}) });
        const cambios = [];
        nuevaVar(c.y);
        const cubre = ampCubre(trimestres());
        for (const [vk, forma] of c.x) { if (V[vk].amp && !cubre) { const alt = c.alt && c.alt[vk]; if (alt) { nuevaVar(alt[0], "cat"); cambios.push(V[vk].n + " se reemplazó por " + V[alt[0]].n); } else cambios.push(V[vk].n + " queda afuera"); continue; } nuevaVar(vk, forma); }
        for (const [a, b] of c.inter || []) { const a2 = porK(a) ? a : c.alt && c.alt[a] && porK(c.alt[a][0]) ? c.alt[a][0] : null; if (a2 && porK(b)) st.inter.push([a2, b]); }
        $("ceCasoTxt").hidden = false; $("ceCasoTxt").innerHTML = "<b>" + esc(c.n) + ".</b> " + esc(c.d) + (cambios.length ? " <span class='mute'>Sin las bases ampliadas: " + esc(cambios.join("; ")) + ".</span>" : "");
        todo(); estimar();
      }

      /* ---------- estimación ---------- */
      let ticket = 0;
      async function estimar() {
        const t = ++ticket;
        try {
          if (!st.y) throw Error("Elegí la variable dependiente.");
          const xs = st.vars.filter(z => z.k !== st.y && V[z.k].x && st.xOn[z.k]); if (!xs.length && !st.macro.length) throw Error("Marcá al menos una explicativa.");
          const qs = trimestres(), macro = st.macro.map(m => { try { return { ...N.macroEPH(m.serie, qs, m.regla), titulo: m.titulo }; } catch (er) { throw Error(m.titulo + ": " + er.message.replace(/^EPH: /, "")); } }), pooled = qs.length > 1, ing = V[st.y].ing || xs.some(z => V[z.k].ing), usaAmp = xs.some(z => V[z.k].amp) || st.se === "hogar";
          const fac = pooled && ing && st.deflactor === "ipc" ? factores(qs) : null, bases = [];
          for (const k of qs) {
            estado("Cargando " + qLab(k) + "…"); const q = await cargar(k); if (t !== ticket) return;
            let a = null; if (usaAmp && hayAmp()) { try { a = await ampliada(k, q); } catch (er) { a = null; } }
            bases.push({ k, q, a, factor: fac ? fac[k] : 1 });
          }
          estado("Estimando…"); await new Promise(r => setTimeout(r, 0)); if (t !== ticket) return;
          const spec = { y: st.y, metodo: st.metodo, tau: st.tau, x: xs.map(z => ({ k: z.k, forma: z.forma, base: z.base })), inter: st.inter.map(([a, b]) => [xs.findIndex(z => z.k === a), xs.findIndex(z => z.k === b)]).filter(p => p[0] >= 0 && p[1] >= 0), constante: st.constante, peso: st.peso, se: st.se, universo: st.universo, edadMin: st.edadMin, edadMax: st.edadMax, sexo: st.sexo, region: st.region, efTrimestre: st.efTrimestre, macro };
          const r = C.ephModelo(E, spec, bases, { nomCat: { ag: A.AGN || {} } });
          r.deflactado = !!fac; r.baseReal = fac ? qs.at(-1) : null; r.conAmp = bases.every(b => b.a); r.macro = st.macro.map(m => ({ titulo: m.titulo, origen: m.origen, regla: m.f === "T" ? "trimestral nativa" : REGLAS_MACRO[m.regla] }));
          st.res = r; estado(nf(r.n, 0) + " personas · " + (qs.length === 1 ? qLab(qs[0]) : qLab(qs[0]) + " a " + qLab(qs.at(-1)))); pintarRes(r); if (st.panel) pintarPanel();
          if (E.capturarComun) try { E.capturarComun("ecoMod", { metodo: "Estimación de modelos EPH · " + r.metodo.toUpperCase(), nombre: r.yNombre, especificacion: { ...spec, ponderador: r.peso, errores: r.tipoSE }, muestra: { n: r.n, desde: qs[0], hasta: qs.at(-1), frecuencia: "T" }, bloques: [{ nombre: r.metodo.toUpperCase(), n: r.n, coeficientes: r.coef.map(c => ({ nombre: c.nombre, b: c.b, ee: c.ee, t: c.ee ? c.b / c.ee : null, p: c.p, efectoMarginal: c.mg })), metricas: { r2: r.r2, errores: r.tipoSE }, avisos: [] }], insumos: [r.trimestres, [r.n]], privado: false, avisos: r.avisos }); } catch (_) {}
        } catch (er) { if (t === ticket) { estado(er.message, true); } }
      }
      const tabla = (cab, filas) => `<div class="scroll"><table class="stack"><thead><tr>${cab.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas.map(f => `<tr>${f.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      let secciones = {};
      function abrirSec(k) { const s = $("ceRes").querySelector(`[data-es="${k}"]`), b = $("ceRes").querySelector(`[data-esec="${k}"]`); if (!s) return; const on = s.hidden; s.hidden = !on; b.setAttribute("aria-pressed", String(on)); if (on && secciones[k]) secciones[k](s); }
      function pintarRes(r) {
        const el = $("ceRes"); el.hidden = false;
        const bin = r.metodo === "logit" || r.metodo === "probit", logY = /^log/i.test(r.yUnidad || ""), qs = r.trimestres;
        const cab = ["Variable", "Coeficiente", "Error estándar", "Valor p", "IC 95%"].concat(bin ? ["Efecto marginal promedio (p.p.)"] : logY ? ["Efecto aproximado (%)"] : []);
        el.innerHTML = `<div class="card"><h3>Resultado · ${esc(MODELOS[r.metodo].split(" (")[0])}${r.metodo === "cuantil" ? " (cuantil " + String(r.tau).replace(".", ",") + ")" : ""}</h3>` +
          `<details class="cmReceta"><summary>Datos usados: <b>${nf(r.n, 0)} personas</b> · ${qs.length === 1 ? esc(qLab(qs[0])) : esc(qLab(qs[0]) + " a " + qLab(qs.at(-1))) + " (" + qs.length + " trimestres)"} · receta y exportación</summary><ol>` +
            `<li><b>Fuente</b><code>Encuesta Permanente de Hogares (INDEC), bases individuales${r.conAmp ? " y bases ampliadas alineadas fila por fila" : ""}, verificadas por huella.</code></li>` +
            `<li><b>Población</b><code>${esc(C.UNIV_EPH[st.universo].n)}; edad ${st.edadMin} a ${st.edadMax}${st.sexo ? "; " + (st.sexo === 2 ? "mujeres" : "varones") : ""}${st.region ? "; región " + esc((A.RGN || {})[st.region] || st.region) : ""}. Se excluyen las personas sin dato en alguna variable del modelo.</code></li>` +
            `<li><b>Ponderación y errores</b><code>${r.peso === "pondiio" ? "PONDIIO (ponderador de ingresos)" : r.peso === "pondera" ? "PONDERA" : "Sin ponderar"} · errores ${esc(r.tipoSE)}</code></li>` +
            (r.deflactado ? `<li><b>Ingresos</b><code>A precios del ${esc(qLab(r.baseReal))}, con el IPC promedio de los tres meses anteriores a los de entrevista.</code></li>` : "") +
            (r.macro && r.macro.length ? `<li><b>Variables macro</b><code>${esc(r.macro.map(m => m.titulo + " (" + m.origen + "): " + m.regla + ", asignada a cada persona según su trimestre").join(" · "))}</code></li>` : "") +
            (r.bases.length ? `<li><b>Categorías base</b><code>${esc(r.bases.join(" · "))}</code></li>` : "") +
            `</ol><button type="button" class="btn alt" data-eexp="muestra">Descargar la muestra usada (CSV)</button></details>` +
          `<div class="msg warn">${r.avisos.map(esc).join("<br>")}</div>` +
          `<div class="tiles">${[["Personas", nf(r.n, 0), qs.length === 1 ? qLab(qs[0]) : qs.length + " trimestres"], [r.metrica, r.r2 != null ? nf(r.r2, 3) : "–", r.metodo === "cuantil" ? "sin medida de ajuste" : ""], ["Errores", r.tipoSE.startsWith("agrupados por hogar") ? "Por hogar" : r.tipoSE.startsWith("agrupados por trimestre") ? "Por trimestre" : r.tipoSE.startsWith("agrupados por aglomerado") ? "Por aglomerado" : r.tipoSE.startsWith("robustos") ? "Robustos" : r.tipoSE.charAt(0).toUpperCase() + r.tipoSE.slice(1), (r.peso === "none" ? "sin ponderar" : r.peso.toUpperCase()) + (r.tipoSE.includes("grupos") ? " · " + r.tipoSE.split("(")[1].replace(")", "") : "")]].concat(bin ? [["Proporción de 1", nf(r.extra.proporcion * 100, 1) + "%", "exactitud " + nf(r.extra.exactitud * 100, 1) + "%"]] : []).map(t => A.tile(esc(t[0]), esc(t[1]), esc(t[2] || ""))).join("")}</div>` +
          tabla(cab, r.coef.map(c => [esc(c.nombre), num(c.b, 4) + estrellas(c.p), num(c.ee, 4), pTxt(c.p), c.li == null ? "–" : num(c.li, 3) + " a " + num(c.ls, 3)].concat(bin ? [c.mg == null ? "–" : nf(c.mg * 100, 2)] : logY ? [c.pct == null ? "–" : nf(c.pct, 1)] : []))) +
          `<p class="note">*** p < 0,01, ** p < 0,05, * p < 0,1. Intervalos del 95% con la aproximación normal.${logY ? " Con la dependiente en logaritmo, el efecto aproximado es 100 × (e^β − 1)." : ""}${bin ? " Efecto marginal promedio: cambio en la probabilidad, en puntos porcentuales (diferencia discreta para las dummies)." : ""}</p>` +
          (r.metodo === "mco" ? `<div data-ce-disp></div>` : "") +
          (() => { const sec = [["trim", "Por trimestre"], ["desc", "Estadística descriptiva de la muestra"], ["graf", "Ajuste y residuos"]].concat(r.metodo === "mco" && r.nombres.length > (r.nombres[0] === "Constante" ? 2 : 1) ? [["vif", "Colinealidad (VIF)"]] : []).concat(r.metodo === "cuantil" ? [["cuant", "Otros cuantiles"]] : []).concat([["exp", "Exportar"]]);
            return `<div class="cmResB">${sec.map(([k, t]) => `<button type="button" class="btn alt" data-esec="${k}" aria-pressed="false">${t}</button>`).join("")}</div>` + sec.map(([k]) => `<div class="cmSub" data-es="${k}" hidden></div>`).join(""); })() + `</div>`;
        if (r.metodo === "mco") try { const d = r.datos, cte = r.nombres[0] === "Constante", X = d.columnas[0].map((_, i) => (cte ? [1] : []).concat(d.columnas.slice(1).map(c => c[i])));
          window.ECO_DISPERSION({ cont: el.querySelector("[data-ce-disp]"), y: d.columnas[0], X, nombres: r.nombres, coef: r.coef.map(c => c.b), w: r.peso === "none" ? null : d.w, metodo: "mco", yNombre: r.yNombre, fitted: r.fitted, r2: r.r2, id: "ceDisp" }); } catch (er) { /* el resultado se muestra igual sin el gráfico */ }
        secciones = {
          trim: s => { s.innerHTML = tabla(["Trimestre", "Personas en la población elegida", "Con todos los datos"], qs.map(k => [esc(qLab(k)), nf(r.porQ[k].filtrado, 0), nf(r.porQ[k].efectivo, 0)])); },
          desc: s => { s.innerHTML = descriptiva(r); },
          graf: s => { s.innerHTML = `<div class="cmGrid"><div><h4>Distribución de la dependiente</h4><div class="cv sm"><canvas id="ceG1"></canvas></div></div><div><h4>${bin ? "Probabilidad predicha" : "Residuos"}</h4><div class="cv sm"><canvas id="ceG2"></canvas></div></div></div>`;
            const y = r.datos.columnas[0], h1 = C.histograma(y), lab = h => h.cuenta.map((_, i) => num(h.bordes[i], 2));
            chart("ceG1", { type: "bar", data: { labels: lab(h1), datasets: [Object.assign(ds("Personas", h1.cuenta, 0), { type: "bar", borderWidth: 0 })] }, options: { plugins: { legend: { display: false } } } });
            const z = bin ? r.fitted : y.map((v, i) => v - r.fitted[i]), h2 = C.histograma(z);
            chart("ceG2", { type: "bar", data: { labels: lab(h2), datasets: [Object.assign(ds("Personas", h2.cuenta, 1), { type: "bar", borderWidth: 0 })] }, options: { plugins: { legend: { display: false } } } }); },
          vif: s => { const cte = r.nombres[0] === "Constante", d = r.datos, X = d.w.map((_, i) => (cte ? [1] : []).concat(d.columnas.slice(1).map(c => c[i]))); s.innerHTML = `<div id="ceVif"></div>`;
            try { E.mostrarDiagnosticosLineales("ceVif", { vif: E.vif(X, r.nombres, { w: r.peso === "none" ? null : d.w, intercept: cte ? 0 : -1 }) }, { eph: true }); $("ceVif").hidden = false; } catch (er) { s.innerHTML = `<p class="msg warn">${esc(er.message)}</p>`; } },
          cuant: s => { s.innerHTML = `<p class="small mute eco-cargando" id="ceQEst" role="status" aria-live="polite">Estimando los cuantiles 10, 25, 50, 75 y 90…</p><div class="cv"><canvas id="ceQp"></canvas></div><div id="ceQt"></div><p class="note">${logY ? "Efecto aproximado en %, 100 × (e^β − 1)." : "Coeficientes en las unidades de la dependiente."} Cada cuantil usa la misma muestra, los mismos ponderadores y la misma especificación; la regresión por cuantiles no informa errores estándar.</p>`;
            // v78: los cinco cuantiles se estiman en un hilo aparte (Web Worker), así la página sigue respondiendo; el avance se anuncia
            // cuantil por cuantil. Si el navegador no permite hilos, se estiman de a uno, cediendo el control entre cada uno.
            const T = [0.1, 0.25, 0.5, 0.75, 0.9], d = r.datos, cte = r.nombres[0] === "Constante", Y = d.columnas[0], X = Y.map((_, i) => (cte ? [1] : []).concat(d.columnas.slice(1).map(c => c[i]))), w = r.peso === "none" ? null : d.w;
            const W = w || Y.map(() => 1), sw = W.reduce((a, v) => a + v, 0), e = Math.max(1, Math.sqrt(Y.reduce((a, v, i) => a + W[i] * v * v, 0) / sw)), Ys = Y.map(z => z / e);
            const est = $("ceQEst"), R = Array(T.length).fill(null); let hechos = 0;
            const terminar = () => { try {
              est.classList.remove("eco-cargando");
              if (!R.some(Boolean)) throw Error("La regresión por cuantiles no se pudo calcular con esta especificación.");
              const ks = r.nombres.map((n, j) => j).filter(j => r.nombres[j] !== "Constante"), val = (x, j) => x ? (logY ? 100 * (Math.exp(x.b[j]) - 1) : x.b[j]) : null, lab = T.map((t, i) => "p" + Math.round(t * 100) + (R[i] && !R[i].conv ? " ≈" : ""));
              chart("ceQp", { type: "line", data: { labels: lab, datasets: ks.map((j, i) => ds(r.nombres[j], R.map(x => val(x, j)), i % 8)) }, options: { scales: { x: { title: { display: true, text: "Cuantil del ingreso" } }, y: { title: { display: true, text: logY ? "Efecto aproximado (%)" : "Coeficiente" } } } } });
              $("ceQt").innerHTML = tabla(["Variable"].concat(lab), ks.map(j => [esc(r.nombres[j])].concat(R.map(x => x ? num(val(x, j), logY ? 1 : 3) : "–"))));
              const aprox = T.filter((t, i) => R[i] && !R[i].conv).map(t => "p" + Math.round(t * 100));
              est.textContent = nf(Y.length, 0) + " personas en cada cuantil." + (aprox.length ? " En " + aprox.join(", ") + " (marcados con ≈) el método no llegó a la tolerancia en 200 iteraciones: los coeficientes son aproximados." : "");
            } catch (er) { est.textContent = er.message; } };
            const listo = (i, v) => { if (!est.isConnected || st.res !== r) return; R[i] = v && v.b && v.b.every(isFinite) ? { b: v.b.map(z => z * e), conv: !!v.conv } : null; hechos++;
              if (hechos < T.length) est.textContent = "Estimando los cuantiles 10, 25, 50, 75 y 90… (" + hechos + " de " + T.length + " listos)"; else terminar(); };
            const wk = A.trabajadorCuantiles ? A.trabajadorCuantiles() : null;
            if (wk) { const id = (A._qId = (A._qId || 0) + 1);
              wk.onmessage = m => { if (m.data.id === id) listo(m.data.i, m.data.error ? null : m.data); };
              wk.onerror = () => { wk.onmessage = null; A._qSinHilo = true; uno(0); };
              T.forEach((tau, i) => wk.postMessage({ id, i, Y: Ys, X, tau, w }));
            } else uno(0);
            function uno(i) { if (i >= T.length) return; setTimeout(() => { let v = null; try { const b = E.qreg(Ys, X, T[i], w); v = b ? { b: Array.from(b), conv: !!b.conv } : null; } catch (er) { v = null; } listo(i, v); uno(i + 1); }, 30); }
          },
          exp: s => { s.innerHTML = `<p class="rev18-actions"><button class="btn alt" type="button" data-eexp="coef">Coeficientes (CSV)</button><button class="btn alt" type="button" data-eexp="muestra">Muestra usada (CSV)</button><button class="btn alt" type="button" data-eexp="py">Script de Python (statsmodels)</button><button class="btn alt" type="button" data-eexp="json">Resultado (JSON)</button></p><p class="note">La muestra trae cada persona con sus variables, su ponderador, el trimestre, el aglomerado y el hogar, para reproducir la estimación en Stata, R o Python. El script de Python lee esa muestra y repite la estimación.</p>`; }
        };
      }
      function descriptiva(r) {
        const w = r.datos.w, sw = w.reduce((a, b) => a + b, 0);
        const filas = r.datos.nombres.map((n, j) => { const x = r.datos.columnas[j], d = C.descriptiva(x), mw = x.reduce((a, v, i) => a + v * w[i], 0) / sw; return [esc(n), nf(d.n, 0), num(mw), num(d.media), num(d.mediana), num(d.desvio), num(d.min), num(d.max)]; });
        return tabla(["Variable", "n", "Media ponderada", "Media sin ponderar", "Mediana", "Desvío", "Mín.", "Máx."], filas) + `<p class="note">Muestra de la estimación (personas con todos los datos). Las dummies muestran la proporción de cada categoría.</p>`;
      }
      function pintarPanel() {
        const p = $("cePanel"); if (!p) return; p.hidden = !st.panel; if (!st.panel) return;
        const r = st.res; if (!r) { p.innerHTML = `<p class="small mute" style="margin:0">Estimá un modelo: la estadística descriptiva y los gráficos usan la muestra de la estimación (personas con todos los datos).</p>`; return; }
        if (st.panel === "desc") { p.innerHTML = `<h3 style="margin-top:0">Estadística descriptiva</h3>` + descriptiva(r); return; }
        const nn = r.datos.nombres; p.innerHTML = `<div class="cmIn"><h3 style="margin:0 auto 0 0">Gráficos</h3><label>Variable<select id="ceGv">${nn.map((n, i) => `<option value="${i}">${esc(n)}</option>`).join("")}</select></label></div><div class="cv" style="margin-top:8px"><canvas id="ceGp"></canvas></div><p class="note" id="ceGpn"></p>`;
        const draw = () => { const j = +$("ceGv").value, x = r.datos.columnas[j], h = C.histograma(x), d = C.descriptiva(x); chart("ceGp", { type: "bar", data: { labels: h.cuenta.map((_, i) => num(h.bordes[i], 2) + " a " + num(h.bordes[i + 1], 2)), datasets: [Object.assign(ds("Personas", h.cuenta, 0), { type: "bar", borderWidth: 0 })] }, options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "personas (sin ponderar)" } } } } }); $("ceGpn").textContent = "Histograma · " + nf(d.n, 0) + " personas · media " + num(d.media) + " · mediana " + num(d.mediana) + " · desvío " + num(d.desvio) + "."; };
        $("ceGv").addEventListener("change", draw); draw();
      }
      function scriptPython(r, archivo) {
        const cte = r.nombres[0] === "Constante", pesos = r.peso !== "none", grupo = r.tipoSE.startsWith("agrupados por hogar") ? "hogar" : r.tipoSE.startsWith("agrupados por trimestre") ? "trimestre" : r.tipoSE.startsWith("agrupados por aglomerado") ? "aglomerado" : null;
        const L = ["# Repite en Python la estimación de Economía Argentina: " + r.yNombre + " (" + MODELOS[r.metodo] + ")", "# Requiere pandas y statsmodels. Primero descargá la muestra usada (CSV) con el nombre " + archivo, "import pandas as pd", "import statsmodels.api as sm", "", 'd = pd.read_csv("' + archivo + '")',
          "y = d.iloc[:, 4]  # " + r.yNombre, "X = d.iloc[:, 5:]  # " + r.nombres.filter(n => n !== "Constante").join(", ")];
        if (cte) L.push("X = sm.add_constant(X)");
        L.push(pesos ? 'w = d["ponderador"]' : "w = None");
        const cov = grupo ? 'cov_type="cluster", cov_kwds={"groups": pd.factorize(d["' + grupo + '"])[0]}' : r.tipoSE === "clásicos" ? 'cov_type="nonrobust"' : 'cov_type="HC1"';
        if (r.metodo === "mco") L.push("m = (sm.WLS(y, X, weights=w) if w is not None else sm.OLS(y, X)).fit(" + cov + ")");
        else if (r.metodo === "logit" || r.metodo === "probit") L.push("enlace = sm.families.links." + (r.metodo === "logit" ? "Logit" : "Probit") + "()", "m = sm.GLM(y, X, family=sm.families.Binomial(link=enlace), freq_weights=w).fit(cov_type=\"HC0\")", "# Los coeficientes coinciden; los errores pueden diferir levemente por la normalización de los ponderadores.");
        else L.push("m = sm.QuantReg(y, X).fit(q=" + r.tau + ")", "# QuantReg no admite ponderadores: " + (pesos ? "con ponderadores, la plataforma usa una aproximación ponderada y los coeficientes pueden diferir." : "sin ponderadores, el resultado es comparable."));
        L.push("print(m.summary())", "");
        return L.join("\n");
      }
      function bajar(nombre, contenido, tipo) { const u = URL.createObjectURL(new Blob([contenido], { type: tipo })), a = document.createElement("a"); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 500); }
      function exportar(k) {
        const r = st.res; if (!r) return; const base = "eph_" + r.metodo + "_" + r.y, q = s => '"' + String(s).replace(/"/g, "'") + '"';
        if (k === "coef") bajar(base + "_coeficientes.csv", "variable,coeficiente,ee,p,ic95_inf,ic95_sup,efecto_marginal,efecto_pct\n" + r.coef.map(c => [q(c.nombre), c.b, c.ee ?? "", c.p ?? "", c.li ?? "", c.ls ?? "", c.mg ?? "", c.pct ?? ""].join(",")).join("\n") + "\n\nn," + r.n + "\nponderador," + r.peso + "\nerrores," + q(r.tipoSE), "text/csv;charset=utf-8");
        if (k === "muestra") { const d = r.datos; bajar(base + "_muestra.csv", ["trimestre", "aglomerado", "hogar", "ponderador"].concat(d.nombres.map(q)).join(",") + "\n" + d.w.map((w, i) => [d.trimestre[i], d.aglomerado[i], d.hogar[i] ?? "", w].concat(d.columnas.map(c => c[i])).join(",")).join("\n"), "text/csv;charset=utf-8"); }
        if (k === "json") { const { datos, fitted, ...resto } = r; bajar(base + ".json", JSON.stringify(resto, null, 1), "application/json"); }
        if (k === "py") bajar(base + ".py", scriptPython(r, base + "_muestra.csv"), "text/x-python;charset=utf-8");
      }
      // otras vistas (Un trimestre en detalle) usan las columnas ampliadas verificadas: guardada() es sincrónica, cargar() las trae
      const guardada = (k, base) => cacheAmp[k] && base && base.ed && cacheAmp[k].hg.length === base.ed.length ? cacheAmp[k] : null;
      const cargarAmp = async (k, base) => { try { return await ampliada(k, base); } catch (_) { return null; } };
      A.constructorEPH = { abrir, cargarCaso, estimar, CASOS, estado: () => st, guardada, cargar: cargarAmp };
    })();
  };

  /* ======================================================================================================================
     arima · ARIMA en pestañas · antes app16.js (sección 7)
     ====================================================================================================================== */
  ETAPAS.arima = function (c) {
    const { $ } = c;
    /* ---------- 7. ARIMA en pestañas (UX-40): pronóstico primero; modelo, diagnósticos, evaluación y reproducibilidad aparte.
       Las advertencias quedan arriba de las pestañas, siempre visibles. Cambiar de pestaña no vuelve a estimar. ---------- */
    (() => {
      const T = $("arTabs"); if (!T) return;
      T.addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (!b) return; T.querySelectorAll("button").forEach(x => { const on = x === b; x.setAttribute("aria-pressed", String(on)); $("arT-" + x.dataset.t).hidden = !on; }); });
      const rep = () => { const m = $("arMeta").textContent, v = $("arVig").textContent; $("arRep").textContent = [m, v].filter(Boolean).join(" ") || "Elegí una serie para ver con qué motor, versiones y datos se estimó."; };
      new MutationObserver(rep).observe($("arVig"), { childList: true, characterData: true, subtree: true }); rep();
    })();
  };

  /* ======================================================================================================================
     ejerciciosGuiados · ejercicios guiados que se suman a la lista de Análisis · antes app3.js (Ejercicios guiados nuevos)
     ====================================================================================================================== */
  ETAPAS.ejerciciosGuiados = function (c) {
    const { $, A } = c;
    /* Ejercicios guiados nuevos */
    const ej = $("ejList"), add = [["Pobreza y transferencias", "Simulá un aumento de la AUH o un bono por hijo y mirá cuánto baja la pobreza y cuánto cuesta.", () => A.abrirModelo("tph")],
      ["¿Le gana un modelo al REM?", "Pronóstico fuera de muestra de la inflación mensual con prueba de Diebold-Mariano.", () => { location.hash = "#econometria"; setTimeout(() => document.querySelector('#ecoSub button[data-v="now"]').click(), 30); }]];
    const n0 = ej.children.length;
    ej.insertAdjacentHTML("beforeend", add.map(([t, d], i) => `<div class="tile"><div class="l">Ejercicio ${n0 + i + 1}</div><h3 style="margin:4px 0 6px">${t}</h3><p class="small" style="margin:0 0 10px">${d}</p><button class="btn alt" data-ej3="${i}">Abrir</button></div>`).join(""));
    ej.addEventListener("click", e => { const b = e.target.closest("button[data-ej3]"); if (b) add[+b.dataset.ej3][2](); });
  };

  /* ======================================================================================================================
     barra · cinco pestañas y selector de método de Análisis · antes app27.js (sección 1)
     ====================================================================================================================== */
  ETAPAS.barra = function (c) {
    "use strict";
    const { A, $, esc, barra, marcar, ocultarCompat } = c;
    /* ---------- 1. Análisis: cinco pestañas y un selector de método ---------- */
    const eco = $("econometria"), menu = $("ecoMenu");
    if (eco && menu) {
      const T = [
        { k: "regresion", t: "Regresión lineal", m: [["mod:series", "Regresión con series"], ["pan", "Datos de panel"], ["csv", "Datos propios (CSV)"], ["ts", "Especificaciones armadas y catálogo de series"]] },
        { k: "series", t: "Series de tiempo", m: [["coi", "Integración, cointegración y causalidad"], ["var", "VAR e impulso-respuesta"], ["fc", "Pronóstico autorregresivo AR(p)"], ["ari", "ARIMA y SARIMA"], ["now", "Nowcast contra el REM"], ["mc", "Monte Carlo de inflación"]] },
        { k: "eph", t: "Microdatos EPH", m: [["mod:eph", "Modelos con los microdatos de la EPH"], ["bin", "Probit y logit"]] },
        { k: "impacto", t: "Evaluación de impacto", m: [["did", "Diferencias en diferencias"], ["stg", "DiD escalonado"], ["rd", "Regresión discontinua"], ["iv", "Variables instrumentales"], ["exp", "Experimentos: potencia y balance"]] },
        { k: "aplicaciones", t: "Aplicaciones empíricas", m: [["mod:apl", "Especificaciones conocidas y estimaciones con la EPH"], ["ej", "Ejercicios guiados"]] }
      ];
      const HASH = v => "#econometria/" + (v === "mod:series" ? "mod" : v === "mod:eph" ? "eph" : v === "mod:apl" ? "apl" : v);
      const modoCm = () => { const b = document.querySelector("#ecoMod .cmBar button[aria-pressed=true]"); return b ? b.dataset.cmf : "series"; };
      const actual = () => menu.value === "mod" ? "mod:" + modoCm() : menu.value;
      const tabDe = val => (T.find(t => t.m.some(x => x[0] === val)) || T[0]).k;
      const ultimo = {};
      const bar = barra(eco, "ecoTabs", T.map(t => ({ k: t.k, t: t.t, h: HASH(t.m[0][0]) })));
      // fila del método, arriba de la descripción; el selector de siempre sigue funcionando por detrás
      const card = menu.closest(".card"), exbarMenu = menu.closest(".exbar") || menu.closest("label");
      const fila = document.createElement("div"); fila.className = "eco-metodo";
      fila.innerHTML = '<label>Método<select id="ecoMet" data-efimero></select></label><p class="small mute" id="ecoMetN"></p>';
      if (card) card.prepend(fila);
      ocultarCompat(exbarMenu, true);
      const sel = $("ecoMet");
      let pintado = null;
      function pintar() {
        const val = actual(), k = tabDe(val), t = T.find(x => x.k === k);
        ultimo[k] = val; marcar(bar, k);
        if (pintado !== k) { sel.innerHTML = t.m.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join(""); pintado = k; }
        sel.value = val;
        $("ecoMetN").textContent = "";  // v80 (V04): el método se lee en el selector; el recuento no aportaba
        eco.dataset.pestana = k;
      }
      function elegir(val) {
        const h = HASH(val);
        if (location.hash !== h) { location.hash = h; return; }
        if (val.startsWith("mod:")) A.abrirEstimacion ? A.abrirEstimacion(val.slice(4)) : null;
        else { menu.value = val; menu.dispatchEvent(new Event("change")); }
        setTimeout(pintar, 0);
      }
      A.analisisElegir = elegir;
      sel.addEventListener("change", () => elegir(sel.value));
      bar.addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (!b) return; const t = T.find(x => x.k === b.dataset.t); elegir(ultimo[t.k] || t.m[0][0]); });
      menu.addEventListener("change", () => setTimeout(pintar, 0));
      const ecoSub = $("ecoSub"); if (ecoSub) new MutationObserver(() => setTimeout(pintar, 0)).observe(ecoSub, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
      const cmBar = document.querySelector("#ecoMod .cmBar"); if (cmBar) new MutationObserver(() => setTimeout(pintar, 0)).observe(cmBar, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
      window.addEventListener("hashchange", () => setTimeout(pintar, 30));
      pintar(); window.addEventListener("load", () => setTimeout(pintar, 0));

      // el resultado anterior queda marcado hasta volver a estimar (regresión con series y con microdatos)
      const res = $("cmRes"), run = $("cmRun"), host = $("cmSeries");
      if (res && run && host) {
        const aviso = document.createElement("p"); aviso.className = "msg warn res-aviso"; aviso.id = "cmResViejo"; aviso.hidden = true; aviso.setAttribute("role", "status");
        aviso.textContent = "Cambiaste la especificación: el resultado de abajo corresponde a la anterior. Tocá «Estimar» para actualizarlo.";
        res.before(aviso);
        const hay = () => res.textContent.trim().length > 0;
        const viejo = v => { aviso.hidden = !v; res.classList.toggle("res-viejo", v); };
        const cambio = e => { if (e.target.closest("#cmRes") || !hay()) return; if (e.target.matches("input, select, textarea")) viejo(true); };
        host.addEventListener("change", cambio, true); host.addEventListener("input", cambio, true);
        host.addEventListener("click", e => { if (e.target.closest("[data-q], [data-quitar], .cmQuitar") && hay()) setTimeout(() => viejo(true), 0); }, true);
        run.addEventListener("click", () => viejo(false));
        new MutationObserver(() => viejo(false)).observe(res, { childList: true });
      }
    }
    return eco;
  };

  /* ======================================================================================================================
     registrar · «Registrar resultado» y «Descargar resultado» solo con un resultado a la vista · antes app27.js (sección 2.1)
     ====================================================================================================================== */
  ETAPAS.registrar = function (c) {
    "use strict";
    const { A, $, eco } = c;
    /* ---------- 2.1 Análisis: «Registrar resultado» y «Descargar resultado» solo cuando hay un resultado a la vista ---------- */
    if (eco) {
      const tb = eco.querySelector(":scope > .rev23-taskbar");
      const solo = tb ? [...tb.querySelectorAll("button")].filter(b => /^3 · Registrar|^Descargar resultado/.test(b.textContent.trim())) : [];
      // mismo criterio que usan los botones al guardar o descargar: hay un resultado capturado para la vista activa
      // v46 (etapa 5): la estimación de modelos comparte una sola captura entre sus modos (series, EPH y aplicaciones); se anota
      // el modo en que se estimó para no ofrecer registrar en un modo el resultado de otro
      const modoAct = () => { const b = document.querySelector("#ecoMod .cmBar button[aria-pressed=true]"); return b ? b.dataset.cmf : ""; };
      const modoCaptura = {};
      if (A.E) ["capturarComun", "capturarNativo"].forEach(f => { const o = A.E[f]; if (typeof o !== "function" || o._ux46) return;
        const w = function (id) { if (id === "ecoMod") modoCaptura[id] = modoAct(); return o.apply(this, arguments); }; w._ux46 = true; A.E[f] = w; });
      A.ecoModoCaptura = () => modoCaptura.ecoMod || null;
      const hayRes = () => { const E = A.E, m = $("ecoMenu"), id = m && A.ECOB ? A.ECOB[m.value] : null;
        if (id === "ecoMod" && modoCaptura.ecoMod && modoCaptura.ecoMod !== modoAct()) return false;
        return !!(id && E && E.nativoActual && (E.nativoActual(id) || E.comunActual(id))); };
      let tRes = 0;
      const revisar = () => { clearTimeout(tRes); tRes = setTimeout(() => { const h = hayRes(); solo.forEach(b => { b.hidden = !h; }); }, 120); };
      if (solo.length) { new MutationObserver(revisar).observe(eco, { childList: true, subtree: true }); eco.addEventListener("click", revisar); eco.addEventListener("change", revisar); window.addEventListener("hashchange", revisar); revisar(); }
      // en celular la descripción del método se resume en tres renglones y se despliega al tocarla
      const desc = $("ecoDesc");
      if (desc) { desc.classList.add("desc-resumible"); desc.setAttribute("tabindex", "0"); desc.title = "Tocá para ver la descripción completa";
        const alt = () => desc.classList.toggle("abierta"); desc.addEventListener("click", alt); desc.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alt(); } }); }
    }
  };
})();
