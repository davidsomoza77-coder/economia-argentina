/* v37 (Etapa 7) · Modelos de Simulación con parámetros de Argentina.
   Cada modelo calibrado muestra un selector «De manual / Argentina». En «Argentina» los parámetros salen de las
   estimaciones de calibracion.js y cada uno indica de dónde viene; si la persona mueve uno, pasa a figurar como
   supuesto propio. «De manual» devuelve los valores, rangos y pasos originales. */
(() => {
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
})();
