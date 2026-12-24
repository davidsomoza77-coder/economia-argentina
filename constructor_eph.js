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
    $("ceAdd").innerHTML = `<option value="">+ Agregar variable…</option>` + [["Dependientes", k => V[k].y && !V[k].x], ["Personas y hogares", k => V[k].x && !V[k].univ && !V[k].y], ["Trabajo", k => V[k].x && (V[k].univ || V[k].y)]].map(([g, f]) => `<optgroup label="${g}">${Object.keys(V).filter(k => f(k) && !porK(k)).map(k => `<option value="${k}" ${V[k].amp && !hayAmp() ? "disabled" : ""}>${esc(V[k].n)}${V[k].amp && !hayAmp() ? " (bases ampliadas: en el sitio publicado)" : ""}</option>`).join("")}</optgroup>`).join("");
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
      (() => { const sec = [["trim", "Por trimestre"], ["desc", "Estadística descriptiva de la muestra"], ["graf", "Ajuste y residuos"]].concat(r.metodo === "mco" && r.nombres.length > (r.nombres[0] === "Constante" ? 2 : 1) ? [["vif", "Colinealidad (VIF)"]] : []).concat(r.metodo === "cuantil" ? [["cuant", "Otros cuantiles"]] : []).concat([["exp", "Exportar"]]);
        return `<div class="cmResB">${sec.map(([k, t]) => `<button type="button" class="btn alt" data-esec="${k}" aria-pressed="false">${t}</button>`).join("")}</div>` + sec.map(([k]) => `<div class="cmSub" data-es="${k}" hidden></div>`).join(""); })() + `</div>`;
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
      cuant: s => { s.innerHTML = `<p class="small mute" id="ceQEst">Estimando los cuantiles 10, 25, 50, 75 y 90…</p><div class="cv"><canvas id="ceQp"></canvas></div><div id="ceQt"></div><p class="note">${logY ? "Efecto aproximado en %, 100 × (e^β − 1)." : "Coeficientes en las unidades de la dependiente."} Cada cuantil usa la misma muestra, los mismos ponderadores y la misma especificación; la regresión por cuantiles no informa errores estándar.</p>`;
        setTimeout(() => { try { const T = [0.1, 0.25, 0.5, 0.75, 0.9], d = r.datos, cte = r.nombres[0] === "Constante", Y = d.columnas[0], X = Y.map((_, i) => (cte ? [1] : []).concat(d.columnas.slice(1).map(c => c[i]))), w = r.peso === "none" ? null : d.w;
          const W = w || Y.map(() => 1), sw = W.reduce((a, v) => a + v, 0), e = Math.max(1, Math.sqrt(Y.reduce((a, v, i) => a + W[i] * v * v, 0) / sw)), Ys = Y.map(z => z / e);
          const R = T.map(tau => { const v = E.qreg(Ys, X, tau, w); return v && Array.from(v).every(isFinite) ? { b: Array.from(v, z => z * e), conv: !!v.conv } : null; }), ok = R.find(Boolean);
          if (!ok) throw Error("La regresión por cuantiles no se pudo calcular con esta especificación.");
          const ks = r.nombres.map((n, j) => j).filter(j => r.nombres[j] !== "Constante"), val = (x, j) => x ? (logY ? 100 * (Math.exp(x.b[j]) - 1) : x.b[j]) : null, lab = T.map((t, i) => "p" + Math.round(t * 100) + (R[i] && !R[i].conv ? " ≈" : ""));
          chart("ceQp", { type: "line", data: { labels: lab, datasets: ks.map((j, i) => ds(r.nombres[j], R.map(x => val(x, j)), i % 8)) }, options: { scales: { x: { title: { display: true, text: "Cuantil del ingreso" } }, y: { title: { display: true, text: logY ? "Efecto aproximado (%)" : "Coeficiente" } } } } });
          $("ceQt").innerHTML = tabla(["Variable"].concat(lab), ks.map(j => [esc(r.nombres[j])].concat(R.map(x => x ? num(val(x, j), logY ? 1 : 3) : "–"))));
          const aprox = T.filter((t, i) => R[i] && !R[i].conv).map(t => "p" + Math.round(t * 100));
          $("ceQEst").textContent = nf(Y.length, 0) + " personas en cada cuantil." + (aprox.length ? " En " + aprox.join(", ") + " (marcados con ≈) el método no llegó a la tolerancia en 200 iteraciones: los coeficientes son aproximados." : "");
        } catch (er) { $("ceQEst").textContent = er.message; } }, 0); },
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
