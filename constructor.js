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
      <h3 class="cmH" id="cmVarsT" style="margin-top:0">Variables (0/${MAXV})</h3>
      <div id="cmVars"></div>
      <div id="cmAdd"></div>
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
    ".cmW{display:grid;grid-template-columns:320px minmax(0,1fr);gap:14px;align-items:start}.cmIzq{position:sticky;top:8px}.cmIzq h3,.cmMod h3{margin:12px 0 8px}.cmLab{display:grid;gap:4px;font-size:13px}.cmDer{display:grid;gap:14px;min-width:0}.cmDer>.card{margin:0}" +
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
    $("cmVarsT").textContent = `Variables (${st.vars.length}/${MAXV})`;
    const fc = frecDe(st.vars);
    $("cmVars").innerHTML = st.vars.map((v, i) => {
      const fo = frecS(v.serie), rs = fo !== fc && fo ? (N.reglas(v.serie.meta.frecuencia, C.FREC[fc]) || []) : [];
      const ops = TRS.map(([k, t]) => { const b = k.split("|")[0], no = (b.includes("real") && !aptaReal(v)) || (b.includes("desest") && !aptaDesest(v)); return `<option value="${k}" ${k === v.base + "|" + v.tr ? "selected" : ""} ${no ? "disabled" : ""}>${t}</option>`; }).join("");
      return `<div class="cmV" data-id="${v.id}"><div class="cmVh"><b>${i + 1} · ${esc(v.nombre)}</b><button type="button" class="cmQ" data-q aria-label="Quitar ${esc(v.nombre)}">✕</button></div>` +
        `<small>${esc([v.origen === "plataforma" ? (S[v.ref.key] && S[v.ref.key].src && S[v.ref.key].src.fuente) || "plataforma" : v.origen, FRN[fo], v.serie.meta.unidad].filter(Boolean).join(" · "))}</small>` +
        `<select data-tr aria-label="Transformación de ${esc(v.nombre)}">${ops}</select>` +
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
    if (!st.vars.length) { $("cmCfg").innerHTML = `<p class="small mute" style="margin:10px 0 0">Agregá variables a la izquierda para armar el modelo. Cada serie puede tener su transformación, y la frecuencia común se ajusta sola.</p>`; return; }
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
        <div class="cmIn"><select data-k="dnueva" aria-label="Agregar dummy"><option value="">Agregar dummy…</option><optgroup label="Tipos"><option value="pulso">Pulso (un período o un tramo)</option><option value="escalon">Escalón (desde una fecha)</option><option value="quiebre">Quiebre de tendencia</option><option value="tendencia">Tendencia lineal</option></optgroup><optgroup label="Eventos">${EVENTOS.map((e, i) => `<option value="ev${i}">${esc(e.n)}</option>`).join("")}</optgroup></select>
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
    st.caso = k; $("cmCasoTxt").innerHTML = "<b>" + esc(c.n) + ".</b> " + esc(c.d);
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
    if (r.extra.largoPlazo && r.extra.largoPlazo.length) ex += `<h4>Efecto de largo plazo</h4>` + tabla(["Variable", "Efecto", "E.E. (método delta)", "IC 95%"], r.extra.largoPlazo.map(z => [esc(z.nombre), num(z.valor, 4), num(z.ee, 4), z.valor == null || z.ee == null ? "–" : num(z.valor - 1.96 * z.ee, 3) + " a " + num(z.valor + 1.96 * z.ee, 3)])) + `<p class="note">Suma de los coeficientes de la explicativa dividida por 1 menos la suma de los coeficientes de los rezagos de Y (${num(r.extra.largoPlazo[0].inercia, 3)}). ${r.extra.largoPlazo[0].estable ? "La inercia es menor que 1, así que el efecto de largo plazo existe." : "La inercia no es menor que 1: el efecto de largo plazo no está definido."}</p>`;
    if (r.extra.primeraEtapa) ex += `<h4>Primera etapa</h4>` + tabla(["Endógena", "F de los instrumentos excluidos", "Valor p", "Lectura"], r.extra.primeraEtapa.map(z => [esc(z.nombre), num(z.F, 2), pTxt(z.p), z.F == null ? "–" : z.debil ? "Instrumentos débiles (F menor que 10): la estimación puede estar sesgada hacia MCO" : "Instrumentos relevantes"]));
    if (st.caso === "pt" && E.ptDyn) { const xs = r.coef.filter(c => /cambio|depreciaci/i.test(c.nombre)), iy = r.coef.find(c => /\(t−1\)$/.test(c.nombre) && c.nombre.startsWith(etiquetaVar(porId(st.reg.y)))); if (xs.length && iy) { const P = E.ptDyn(xs.map(c => c.b), iy.b); ex += `<h4>Traspaso acumulado</h4><p>Una depreciación de 10% sube los precios ${nf(P.c1 * 10, 1)}% en el mes, ${nf(P.c3 * 10, 1)}% acumulado a 3 meses, ${nf(P.c6 * 10, 1)}% a 6 meses y ${nf(P.c12 * 10, 1)}% a 12 meses${P.lr != null ? " (largo plazo: " + nf(P.lr * 10, 1) + "%)" : ""}. Es una respuesta condicional a esta especificación, no un efecto causal.</p>`; } }
    const avisos = r.avisos.slice(); avisos.unshift("Los coeficientes miden asociaciones condicionales en la muestra; no son efectos causales.");
    if (bg && bg.p < 0.05) avisos.push("Breusch-Godfrey detecta autocorrelación en los residuos (p " + pTxt(bg.p) + "): sumá rezagos de la dependiente o usá errores HAC.");
    if (raiz.length) avisos.push("Posible raíz unitaria en " + raiz.map(z => z.nombre).join(", ") + ": la regresión en niveles puede ser espuria. Probá variaciones o diferencias, o el modelo de integración, cointegración y causalidad.");
    el.innerHTML = `<div class="card"><h3>Resultado · ${esc(MODELOS[r.metodo].n)}</h3>` + receta(esp, r.n, r.etiquetas[0], r.etiquetas.at(-1), r.n < esp.fechas.length ? `La regresión usa ${r.n} de los ${esp.fechas.length} períodos comunes: los rezagos consumen los primeros.` : "") +
      `<div class="msg warn">${avisos.map(esc).join("<br>")}</div>` +
      tiles([["R² ajustado", nf(r.r2aj, 3), "R² " + nf(r.r2, 3) + " · " + r.r2tipo], ["Observaciones", nf(r.n, 0), r.etiquetas[0] + " a " + r.etiquetas.at(-1)], ["F conjunta", r.F ? nf(r.F.F, 2) : "–", r.F ? "p " + pTxt(r.F.p) : "no calculable"], ["Error estándar de la regresión", num(r.sigma, 3), "AIC " + num(r.aic, 1) + " · BIC " + num(r.bic, 1)]]) +
      tabla(["Variable", "Coeficiente", "Error estándar", "t", "Valor p", "IC 95%"], r.coef.map(c => [esc(c.nombre), num(c.b, 4) + estrellas(c.p), num(c.ee, 4), num(c.t, 2), pTxt(c.p), c.li == null ? "–" : num(c.li, 3) + " a " + num(c.ls, 3)])) +
      `<p class="note">Errores ${esc(r.tipoErrores)}. *** p < 0,01, ** p < 0,05, * p < 0,1. Intervalo del 95% con la t de ${r.df} grados de libertad.${r.instrumentos ? " Instrumentos: " + esc(r.instrumentos.join(", ")) + "." : ""}</p>` + ex +
      `<p>${sig.length ? "Significativas al 5%: " + sig.map(c => esc(c.nombre) + " (" + (c.b > 0 ? "positiva" : "negativa") + ")").join("; ") + "." : "Ninguna explicativa es significativa al 5%."} El modelo explica ${nf(r.r2 * 100, 0)}% de la variación de la dependiente.</p>` +
      bot([["diag", "Diagnósticos"], ["ajuste", "Observado y ajustado"], ["acf", "Correlograma de residuos"], ["desc", "Estadística descriptiva de la muestra"], ["exp", "Exportar: Python, Stata, CSV"]]) + `</div>`;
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
      acf: s => { s.innerHTML = `<div class="cmGrid"><div><h4>Autocorrelación (ACF)</h4><div class="cv sm"><canvas id="cmC3"></canvas></div></div><div><h4>Autocorrelación parcial (PACF)</h4><div class="cv sm"><canvas id="cmC4"></canvas></div></div></div><p class="note">Barras rojas: fuera de la banda del 95%.</p>`; if (r.diag.acf) barras("cmC3", r.diag.acf.acf, r.diag.acf.banda); if (r.diag.pacf) barras("cmC4", r.diag.pacf.pacf, r.diag.pacf.banda); },
      desc: s => { s.innerHTML = `<h4>Estadística descriptiva de la muestra de la regresión</h4>` + descriptivaHTML(r.datos.nombres, r.datos.columnas, "Muestra de la regresión: " + r.n + " períodos, " + r.etiquetas[0] + " a " + r.etiquetas.at(-1) + ", con las variables ya transformadas y rezagadas."); },
      exp: s => { s.innerHTML = `<p class="rev18-actions"><button class="btn alt" type="button" data-exp="coef">Coeficientes (CSV)</button><button class="btn alt" type="button" data-exp="datos">Datos de la muestra (CSV)</button><button class="btn alt" type="button" data-exp="py">Script de Python</button><button class="btn alt" type="button" data-exp="stata">Do-file de Stata</button><button class="btn alt" type="button" data-exp="json">Resultado (JSON)</button></p><p class="note">Los scripts traen los datos de la muestra adentro y reproducen la estimación con statsmodels o con Stata.</p>`; }
    };
    captura(r);
  }
  function barras(id, vals, banda) { const L = vals.length - 1, labs = Array.from({ length: L }, (_, i) => String(i + 1)), sup = Array.isArray(banda) ? banda.slice(1) : labs.map(() => banda); chart(id, { type: "bar", data: { labels: labs, datasets: [Object.assign(ds("Autocorrelación", vals.slice(1), 0), { type: "bar", backgroundColor: vals.slice(1).map((v, i) => Math.abs(v) > sup[i] ? "#C0392B" : "#2E6DA4"), borderWidth: 0 }), Object.assign(ds("Banda del 95%", sup, 3, { borderDash: [5, 4], pointRadius: 0 }), { type: "line", fill: false }), Object.assign(ds("", sup.map(v => -v), 3, { borderDash: [5, 4], pointRadius: 0 }), { type: "line", fill: false })] }, options: { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "rezago" } }, y: { suggestedMin: -1, suggestedMax: 1 } } } }); }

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
  function pintarApl() {
    const q = norm($("cmAplQ").value).trim().split(/\s+/).filter(Boolean), f = $("cmAplF").value, temas = {};
    aplicaciones().filter(a => (!f || a.datos === f || (f === "eph" && a.datos === "vista")) && q.every(t => norm(a.n + " " + a.d + " " + a.tema + " " + a.tag).includes(t))).forEach(a => (temas[a.tema] = temas[a.tema] || []).push(a));
    $("cmAplL").innerHTML = Object.entries(temas).map(([t, l]) => `<h4 class="cmApG">${esc(t)}</h4>` + l.map(a => `<div class="cmApR"><div><b>${esc(a.n)}</b><span class="cmTag">${esc(a.tag)}</span><p>${esc(a.d)}</p></div><button type="button" class="btn alt" data-abrir="${a.datos}:${a.k}" aria-label="Abrir ${esc(a.n)}">Abrir</button></div>`).join("")).join("") || `<p class="small mute">Sin coincidencias. Probá otro término.</p>`;
  }
  $("cmAplQ").addEventListener("input", pintarApl); $("cmAplF").addEventListener("change", pintarApl);
  $("cmAplL").addEventListener("click", e => { const b = e.target.closest("[data-abrir]"); if (!b) return; const [d, k] = b.dataset.abrir.split(":"); if (d === "vista") { if (A.abrirAplVista) A.abrirAplVista(k); return; } if (d === "eph") { modo("eph"); A.constructorEPH.cargarCaso(k); } else { modo("series"); cargarCaso(k); } host.scrollIntoView({ block: "start" }); });
  if (A.MDR && A.MDR.micro) { const orig = A.MDR.micro; A.MDR.micro = (...a) => { const lab = document.getElementById("microLab"), c = A.__microCasa; if (lab && c && lab.parentElement !== c.padre) c.padre.insertBefore(lab, c.sig && c.sig.parentElement === c.padre ? c.sig : null); return orig(...a); }; }
  // otras vistas abren el constructor con variables ya cargadas: lista [[clave de la plataforma, "base|tr", regla]], la primera es Y
  function cargarVariables(lista, modelo = "mco", rz = "0") {
    st.vars = []; st.frec = "auto"; st.desde = st.hasta = ""; sinCaso();
    const ids = lista.filter(z => S[z[0]]).map(([key, trv, regla]) => nuevaVar({ serie: deSR(key), nombre: S[key].n, origen: "plataforma", ref: { tipo: "sr", key } }, trv, regla).id);
    st.modelo = modelo; st.reg = { y: ids[0], x: {}, ylags: 0, ardlP: 1, ardlQ: 1, dummies: [], estacionales: false, constante: true, se: "hac", hacLags: "" };
    ids.slice(1).forEach(id => { st.reg.x[id] = { on: true, rz, rol: "ex" }; });
    modo("series"); pintarVars(); pintarCfg(); estimar(true);
  }
  A.constructor = { pintarApl, estado: () => st, cargarCaso, cargarVariables, modo, fuente: modo, estimar, CASOS, deSR, agregar: (v, trv, regla) => { const z = nuevaVar(v, trv, regla); todo(); return z; }, setModelo: m => { st.modelo = m; todo(); } };
  A.ECOR.mod = () => { if (st.modo === "series") estimar(true); };
  A.ECOB.mod = "ecoMod";
  // el constructor tiene su propio «Estimar»: el general de Econometría se oculta en esta vista
  const menu = document.getElementById("ecoMenu"), sync = () => { const b = document.getElementById("ecoEstimar"); if (b && menu) b.parentElement.hidden = menu.value === "mod"; };
  if (menu) { menu.addEventListener("change", sync); setTimeout(sync, 0); new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ["hidden"] }); }
  todo();
})();
