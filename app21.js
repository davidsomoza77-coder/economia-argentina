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

  function pintarLab(Q) {
    const f = filtrosTr(), t = tasas(Q, f), q = $("mdQ").value, qc = qCmp(), edT = f.e0 === 14 && f.e1 >= 120 ? "14 años y más" : f.e0 + " a " + Math.min(f.e1, 99) + " años";
    const base = (c) => [["act", "Tasa de actividad", "Activos sobre la población · " + edT], ["emp", "Tasa de empleo", "Ocupados sobre la población"], ["des", "Tasa de desocupación", "Desocupados sobre los activos"], ["inf", "Informalidad asalariada", "Asalariados sin descuento jubilatorio"]]
      .map(([k, n, s], j) => tile(n, pp(t[k]), c ? "En el " + qLab(qc) + ": " + pp(c[k]) + (t[k] != null && c[k] != null ? " (" + sg(t[k] - c[k]) + " p.p.)" : "") : s, !j)).join("");
    const filas = (dim, lista, over) => [`<tr class="grp"><td colspan="6">${dim}</td></tr>`].concat(lista.map(([v, n]) => { const r = tasas(Q, over(v)); return `<tr><td>${esc(n)}</td><td>${pp(r.act)}</td><td>${pp(r.emp)}</td><td>${pp(r.des)}</td><td>${pp(r.inf)}</td><td>${nf(r.n, 0)}</td></tr>`; })).join("");
    const tabla = `<div class="card" style="margin-top:14px"><h3>Tasas por grupo, ${esc(qLab(q))}</h3><div class="scroll"><table class="stack lab-tabla"><thead><tr><th>Grupo</th><th>Actividad</th><th>Empleo</th><th>Desocupación</th><th>Informalidad asalariada</th><th>Personas en la muestra</th></tr></thead><tbody>` +
      filas("Sexo", [[1, "Varones"], [2, "Mujeres"]], v => ({ ...f, sx: v })) +
      filas("Edad", EDADES, v => { const [a, b] = v.split("-").map(Number); return { ...f, e0: a, e1: b }; }) +
      filas("Nivel educativo", ["pri", "3", "4", "5", "6"].map(k => [k, NE_N[k]]), v => ({ ...f, neG: NE_G(v) })) +
      filas("Región", RG, v => ({ ...f, rg: v })) +
      `</tbody></table></div><p class="note">Cada fila cambia una dimensión y conserva los demás filtros elegidos. Tasas con PONDERA; la desocupación se calcula sobre los activos y la informalidad sobre los asalariados.</p></div>`;
    const pie = `<p><button type="button" class="btn alt" id="mdLabEst">Estimar un modelo con estos datos</button></p><p class="note">Abre Análisis → Estimación de modelos con la probabilidad de estar desocupado (logit con efectos marginales) para el trimestre, la región, el sexo y la edad elegidos, lista para modificar.</p>`;
    $("mdLab").innerHTML = `<div class="tiles" id="mdLabT">${base(null)}</div>${tabla}${pie}`;
    $("mdLabEst").addEventListener("click", () => estimarCon("desoc"));
    const c = A.EPHCTX.tr || {};
    A.ctxEPH("lab", { trimestre: q, unidad: "personas", universo: c.universo, aglomerado: c.aglomerado, filtros: (c.filtros || []).filter(x => !/^distribución de ingresos/.test(x)), n_original: Q.ed.length, n_filtrado: c.n_filtrado, n_efectivo: t.n, ponderador: "PONDERA", poblacion: t.P, exclusiones: (c.exclusiones || []).filter(x => /estado laboral|PONDERA/.test(x)) });
    if (qc) cargarCmp(qc, Q2 => { if ($("mdTr").dataset.modo !== "lab" || qCmp() !== qc) return; $("mdLabT").innerHTML = base(tasas(Q2, f)); });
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
