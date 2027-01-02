// datos.js · v64: el código del módulo Datos en un solo archivo.
// Antes estaba repartido en app8.js (fórmulas propias y Explorador de series), variables_ui.js (Crear variables),
// comparador_ui.js (Frecuencias), observatorio_beta.js (la pantalla de Comparaciones frecuentes; el cálculo queda allí porque
// también lo usan las pruebas de métodos en Node), explorador_seccion.js (el Explorador como sección propia) y app26.js
// (pestañas de Datos y Empalmes). El código es el mismo, copiado tal cual; cada parte corre
// exactamente donde corría antes: app8.js y app26.js la llaman con ECO_DATOS.correr(nombre, contexto) pasándole sus propias
// variables, e index.html llama a las demás donde estaban sus archivos. Desde la v65 también está el catálogo ampliado
// (antes masivo_ui.js hasta su línea 306); el modelo con cualquier serie, que venía en el mismo archivo, está en analisis.js.
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_DATOS = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Datos: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* ======================================================================================================================
     explorador · fórmulas propias y Explorador de series (catálogo, fichas, favoritos, comparador, transformaciones,
     exportación) · antes app8.js, dentro de su bloque principal
     ====================================================================================================================== */
  ETAPAS.explorador = function (c) {
    const { A, E, SR, $, nf, sg, esc, PAL, chart, ds, tile, S, idx } = c;
    const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* el navegador no deja guardar: queda en memoria */ } };
    const download = (name, text, type) => { const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" })), a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500); };

    /* Revisión 15 (168): registro central del catálogo. Las altas, cambios y bajas de series (fórmulas propias) se notifican a quien
       mantiene un índice (buscador global, listas y selectores), que lo reconstruye en el momento. */
    A.catalogo = A.catalogo || (() => { const subs = []; let version = 0; return { suscribir: fn => subs.push(fn), notificar: (tipo, clave) => { version++; subs.forEach(fn => { try { fn(tipo, clave, version); } catch (e) { /* un suscriptor con error no frena a los demás */ } }); }, version: () => version }; })();
    /* ================= Fórmulas propias (motor común de core6.js: frecuencia, unidad, linaje y dominio) ================= */
    const CATP = () => window.ECO_CAT;
    const FXK = "ecoarg.formulas.v1";
    // Registra (o actualiza) una serie en todos los selectores (Observatorio y Econometría) sin rehacer la página.
    function registrar(k, grupo = "Mis fórmulas") {
      const o = `<option value="${k}">${esc(S[k].n)}</option>`;
      ["fS"].forEach(id => { const el = $(id); if (!el) return; const op = el.querySelector(`option[value="${k}"]`); if (op) op.textContent = S[k].n; else el.insertAdjacentHTML("beforeend", o); });
      const y = $("tsY");
      if (y) { const op = y.querySelector(`option[value="${k}"]`); if (op) op.textContent = S[k].n; else { let g = y.querySelector(`optgroup[label="${grupo}"]`); if (!g) { y.insertAdjacentHTML("beforeend", `<optgroup label="${grupo}"></optgroup>`); g = y.querySelector(`optgroup[label="${grupo}"]`); } g.insertAdjacentHTML("beforeend", o); } }
      const x = $("tsX"); if (x) { const inp = x.querySelector(`input[value="${k}"]`); if (inp) inp.parentElement.lastChild.textContent = S[k].n; else x.insertAdjacentHTML("beforeend", `<label><input type="checkbox" value="${k}">${esc(S[k].n)}</label>`); }
      ["TSV"].forEach(L => { if (A[L] && !A[L].includes(k)) A[L].push(k); }); if (A.TSALL && !A.TSALL.includes(k)) A.TSALL.push(k);
    }
    function crearFormula(f, persist = true) {
      const existia = !!S[f.key];
      const r = E.formula.crear(f.expr, S, idx.length, { idx, SR, CAT: CATP() });
      const k = f.key;
      S[k] = Object.assign({ n: f.nombre, deriv: true, formula: f.expr, fx: true, invalidos: r.invalidos, motor: r.motor, reglaFx: r.regla, avisos: r.avisos }, E.formula.serie(r));
      if (f.unidad) S[k].u = f.unidad;
      if (f.regla && f.regla !== "auto" && r.f !== "T") { S[k].agg = f.regla; delete S[k].recBase; delete S[k].coc; }
      registrar(k);
      if (persist) { const L = lsGet(FXK, []).filter(z => z.key !== k); L.push({ key: f.key, nombre: f.nombre, expr: f.expr, unidad: f.unidad || "", regla: f.regla || "auto" }); lsSet(FXK, L); }
      A.catalogo.notificar(existia ? "cambio" : "alta", k);
      return r;
    }
    // quita una serie de todos los selectores (la operación inversa de registrar)
    function desregistrar(k) {
      ["fS", "tsY"].forEach(id => { const el = $(id); const op = el && el.querySelector(`option[value="${CSS.escape(k)}"]`); if (op) op.remove(); });
      const inp = $("tsX") && $("tsX").querySelector(`input[value="${CSS.escape(k)}"]`); if (inp) inp.parentElement.remove();
      ["TSV", "TSALL"].forEach(L => { if (A[L]) { const i = A[L].indexOf(k); if (i >= 0) A[L].splice(i, 1); } });
    }
    // dependientes directos e indirectos de una serie: otras fórmulas y proyectos guardados que la usan
    A.fxDependientes = k => {
      const L = lsGet(FXK, []), usa = d => E.formula.tokens(d.expr).filter(z => z.t === "id").map(z => z.v), out = new Set(), pend = [k];
      while (pend.length) { const x = pend.pop(); L.forEach(d => { if (!out.has(d.key) && d.key !== k && usa(d).includes(x)) { out.add(d.key); pend.push(d.key); } }); }
      let proyectos = []; try { proyectos = (JSON.parse(localStorage.getItem("ecoarg.proyectos.v1") || "[]") || []).filter(p => JSON.stringify(p).includes('"' + k + '"')).map(p => p.nombre || p.id); } catch (e) { /* sin almacenamiento */ }
      return { formulas: [...out], proyectos };
    };
    // baja segura: no se borra una fórmula de la que dependen otras (no quedan resultados huérfanos); los proyectos que la usan se avisan
    A.fxBorrar = k => {
      const dep = A.fxDependientes(k);
      if (dep.formulas.length) return { ok: false, motivo: "otras fórmulas dependen de ella: " + dep.formulas.join(", ") + ". Borrá primero esas fórmulas." };
      lsSet(FXK, lsGet(FXK, []).filter(z => z.key !== k)); delete S[k]; desregistrar(k); A.catalogo.notificar("baja", k);
      return { ok: true, proyectos: dep.proyectos };
    };
    // Definiciones de fórmulas que usa un proyecto, con sus dependencias transitivas (revisión 07, punto 77)
    A.fxDefs = usados => {
      const L = lsGet(FXK, []), K = new Map(L.map(d => [d.key, d])), out = new Map();
      const agrega = k => { if (out.has(k) || !K.has(k)) return; const d = K.get(k); E.formula.tokens(d.expr).filter(z => z.t === "id").forEach(z => agrega(z.v)); out.set(k, { key: d.key, nombre: d.nombre, expr: d.expr, unidad: d.unidad || "", regla: d.regla || "auto", motor: 1, huella: E.formula.huella(d), deps: E.formula.tokens(d.expr).filter(z => z.t === "id" && S[z.v]).map(z => z.v) }); };
      usados.forEach(agrega);
      return [...out.values()];
    };
    // Importa las fórmulas de un proyecto: orden topológico, conflicto de identificador sin sobrescribir, referencias válidas
    A.fxImportar = defs => {
      if (!Array.isArray(defs) || !defs.length) return { ok: true, nuevas: 0 };
      const orden = E.formula.ordenar(defs); let nuevas = 0;
      for (const d of orden) {
        if (d.huella && E.formula.huella(d) !== d.huella) throw new Error("la fórmula «" + d.key + "» no coincide con su huella");
        const loc = lsGet(FXK, []).find(z => z.key === d.key);
        if (S[d.key] && !S[d.key].fx) throw new Error("el identificador «" + d.key + "» ya es una serie de la plataforma");
        if (loc || S[d.key]) { if (loc && E.formula.huella(loc) === E.formula.huella(d)) continue; throw new Error("conflicto: la fórmula «" + d.key + "» ya existe en este navegador con otra definición; renombrala o borrala para importar el proyecto (no se sobrescribe)"); }
        crearFormula(d, true); nuevas++;
      }
      REG = regs(); fxLista();
      return { ok: true, nuevas };
    };

    lsGet(FXK, []).forEach(f => { try { crearFormula(f, false); } catch (e) { /* una fórmula guardada que ya no vale se ignora */ } });

    /* ================= Explorador ================= */
    const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const FAVK = "ecoarg.favoritas.v1";
    let fav = new Set(lsGet(FAVK, [])), sel = [], ficha = null, rango = 0, desdeP = null, hastaP = null;  // v44: período personalizado (índices de mes de SR.idx)
    // v33: las series trimestrales se fechan por trimestre (1T2017) y los meses llevan el año completo (nov 2026)
    const labF = r => ((S[r.key] || {}).f || r.f || (r.frecuencia === "R/P3M" ? "T" : "M")) === "T" ? E.labQ : E.lab;
    const perTexto = p => /^\d{4}-\d{2}$/.test(p || "") ? E.lab(E.mi(p)) : String(p || "");
    // Revisión 14 (UX-29 y UX-30): transformación y eje por serie; «Aplicar a todas» solo es un atajo
    const trSel = {}, ejeSel = {}, tipoSel = {};   // v83: tipo de gráfico por serie (automático, línea, barras o área)
    const TIPOS = [["auto", "Gráfico automático"], ["line", "Línea"], ["bar", "Barras"], ["area", "Área"]];
    const trDe = k => trSel[k] || "niv";
    const regs = () => {
      const R = E.catalogoSeries(SR, window.ECO_DATA, window.ECO_CAT);
      Object.keys(S).filter(k => S[k].fx).forEach(k => { const r = R.find(z => z.key === k); if (r) Object.assign(r, { categoria: "Mis fórmulas", id: "formula:" + k, fx: true, nota: "Fórmula: " + S[k].formula }); });
      R.forEach(r => { r._q = norm([r.nombre, r.key, r.catKey, r.id, r.fuente, r.categoria, (r.etiquetas || []).join(" "), r.unidad, sinonimos(r), fuenteDe(r)].join(" ")); });
      return R;
    };
    const FREQ = { M: "Mensual", T: "Trimestral", D: "Diaria" };
    const ORG = { indec: "INDEC", datosgob: "datos.gob.ar", bcra: "BCRA", bcracamb: "BCRA", bcraplanilla: "BCRA", trabajo: "Secretaría de Trabajo", argdatos: "ArgentinaDatos", fred: "FRED (Reserva Federal de St. Louis)" };
    // v33 · una sola lista: cada serie muestra quién la publica. ✓ = leída directo del organismo y verificada en cada actualización.
    const VERIF = new Set(["indec", "bcra", "bcracamb", "bcraplanilla", "trabajo", "fred"]);
    // sinónimos de uso habitual para el buscador (revisión 14): se buscan por nombre, sinónimo o fuente
    const SIN = [[/\bmep\b/i, "dolar bolsa mep"], [/contado con liqui|\bccl\b/i, "ccl cable contado con liquidacion"], [/mayorista|a3500/i, "dolar oficial tipo de cambio mayorista a3500"], [/\bipc\b|precios al consumidor/i, "inflacion precios ipc"],
      [/\bemae\b/i, "actividad economica pbi mensual"], [/badlar/i, "tasa plazo fijo mayorista"], [/reservas/i, "reservas bcra dolares"], [/riesgo pa|embi/i, "riesgo pais embi spread"], [/salario/i, "sueldos remuneraciones"], [/desocup/i, "desempleo"], [/\bblue\b|informal/i, "dolar blue paralelo"]];
    function sinonimos(r) { const t = (r.nombre || "") + " " + (r.key || ""); return SIN.filter(([re]) => re.test(t)).map(z => z[1]).join(" "); }
    // Estado de una serie (revisión 07, punto 79): un dato viejo nunca se presenta como vigente. Se informan la discontinuidad en la
    // fuente, el error de la última consulta y la demora respecto del mes en curso.
    const metaCat = r => (((window.ECO_CAT || {}).series || {})[r.raw || r.catKey || r.key]) || {};
    const estado = r => {
      if (r.sinDatos) return r.error ? "Sin datos: " + r.error.detalle : "Catalogada; llega con la primera actualización";
      if (r.historica) return "Historia anterior a " + E.lab(SR.idx[0]).split(" ")[1] + ": se abre en su frecuencia original";
      const m = metaCat(r), hoy = new Date().getFullYear() * 12 + new Date().getMonth();
      const e = E.estadoSerie(m, r.hasta - (r.f === "T" ? 2 : 0), r.f, hoy);
      return "Último dato " + (r.f === "T" ? E.labQ(r.hasta) : E.lab(r.hasta)) + ". " + e.texto;
    };
    // v64: el índice del Explorador se arma la primera vez que hace falta (al abrir Datos, buscar o ver una ficha) y no al cargar la
    // página; las altas y bajas lo siguen reconstruyendo como antes.
    let REG = null; const reg = () => REG || (REG = regs());
    function initFiltros() {
      const cats = [...new Set(reg().map(r => r.categoria))].sort((a, b) => a.localeCompare(b, "es"));
      $("xpCat").innerHTML = '<option value="">Todas</option>' + cats.map(c => `<option>${esc(c)}</option>`).join("");
    }
    // Paginación e índice de búsqueda (revisión 06, punto 69): cada registro guarda su texto normalizado y la tabla muestra una página.
    const PAG = 50; let pagina = 0, ultimoFiltro = "";
    let catalogoPrueba = null; // solo para medir la escala con catálogos sintéticos
    function lista() {
      const q = norm($("xpQ").value).split(/\s+/).filter(Boolean), c = $("xpCat").value, f = $("xpF").value, o = $("xpO").value, sf = $("xpFav").checked;
      const firma = [q.join(" "), c, f, o, sf].join("|"); if (firma !== ultimoFiltro) { pagina = 0; ultimoFiltro = firma; }
      const R = E.buscar(reg().filter(r => (!c || r.categoria === c) && (!f || r.f === f) && (!o || (o === "pub" ? !r.derivada && !r.sinDatos : o === "der" ? r.derivada && !r.fx : o === "fx" ? r.fx : r.sinDatos)) && (!sf || fav.has(r.key || r.catKey))), $("xpQ").value);
      const np = Math.max(1, Math.ceil(R.length / PAG)); pagina = Math.min(pagina, np - 1);
      $("xpN").textContent = textoCuenta(R.length, 0, 0);
      $("xpTab").tBodies[0].innerHTML = R.slice(pagina * PAG, (pagina + 1) * PAG).map(r => { const k = r.key || r.catKey, on = sel.includes(r.key); return `<tr data-k="${esc(k)}" class="${ficha === k ? "on" : ""}"><td><button class="star${fav.has(k) ? " on" : ""}" data-fav="${esc(k)}" aria-label="Favorita">${fav.has(k) ? "★" : "☆"}</button></td><td style="text-align:left;cursor:pointer" ${r.historica ? `data-amp-fi="original:${esc(r.catKey)}" title="Historia anterior a la malla: se abre en su frecuencia original"` : `data-fi="${esc(k)}"`} tabindex="0"><b>${esc(r.nombre)}</b><br><span class="small mute">${esc(r.unidad || "")}${r.sinDatos ? "" : " · " + labF(r)(r.desde) + " a " + labF(r)(r.hasta)}${r.parcial ? " · " + esc(perTexto(r.parcial.per)) + " parcial" : ""}${HIST[k] ? ` · <button type="button" class="lnk" data-amp-fi="${esc(HIST[k].id)}" title="Abrir la serie larga empalmada">historia desde ${esc(HIST[k].inicio.slice(0, 4))}</button>` : ""}${metaCat(r).discontinuada ? ' · <b class="dn">discontinuada</b>' : metaCat(r).error ? ' · <b class="dn">falló la última consulta</b>' : ""}</span></td><td style="text-align:left" class="small">${esc(fuenteDe(r))}</td><td>${(FREQ[r.f] || "").slice(0, 3)}.</td><td>${r.key ? `<input type="checkbox" data-cmp="${esc(r.key)}"${on ? " checked" : ""}${!on && sel.length >= 8 ? " disabled" : ""} aria-label="Comparar ${esc(r.nombre)}">` : ""}</td></tr>`; }).join("");
      ampliado(R.length, pagina === np - 1, c, f, o, sf);
      $("xpPag").innerHTML = np > 1 ? `<button class="btn alt" data-pg="0"${pagina ? "" : " disabled"}>« Primera</button><button class="btn alt" data-pg="${pagina - 1}"${pagina ? "" : " disabled"}>‹ Anterior</button><span class="small">Página ${pagina + 1} de ${np} · filas ${pagina * PAG + 1} a ${Math.min(R.length, (pagina + 1) * PAG)} de ${R.length}</span><button class="btn alt" data-pg="${pagina + 1}"${pagina < np - 1 ? "" : " disabled"}>Siguiente ›</button><button class="btn alt" data-pg="${np - 1}"${pagina < np - 1 ? "" : " disabled"}>Última »</button>` : "";
      return { total: R.length, paginas: np, pagina };
    }
    // v32 · catálogo único: la misma búsqueda del Explorador sigue en el catálogo ampliado (fuentes oficiales). Se consulta recién al
    // escribir 3 letras o al elegir ese origen; las copias idénticas se agrupan y las series ya presentes en la plataforma no se repiten.
    // v32 · una sola entrada por concepto: si la serie principal tiene una versión larga empalmada, la fila muestra el enlace a su
    // historia en lugar de repetirla como otra serie.
    const HIST = {}; A.HIST = HIST;
    /* v32 · etapa 4: una fila, una serie completa. Si una serie de la plataforma tiene serie empalmada, al usarla en el
       análisis se le agregan los meses anteriores a su primer dato (la malla se extiende hacia atrás; ningún dato publicado
       cambia). Se puede apagar con la casilla «Con historia empalmada». */
    const HPEND = {};
    A.historiaLarga = k => {
      // trimestres anteriores a la malla que ya vienen con la serie (indicadores EPH desde 2T2016)
      if (S[k] && S[k].previas && !S[k].hist) { const p = S[k].previas; window.ECO_MALLA.extender(SR, Math.min(...p.map(x => x[0])) - 2); let n = 0; p.forEach(([t, x]) => { const i = SR.idx.indexOf(t); if (i >= 0 && S[k].v[i] == null) { S[k].v[i] = x; n++; } });
        S[k].hist = { id: k, desde: Math.min(...p.map(x => x[0])), hasta: Math.max(...p.map(x => x[0])), agregados: n, nota: "Incluye los trimestres desde " + E.labQ(Math.min(...p.map(x => x[0]))) + "." }; return Promise.resolve(S[k].hist); }
      if (!HIST[k] || !S[k] || S[k].hist) return Promise.resolve(S[k] && S[k].hist || null);
      if (!HPEND[k]) HPEND[k] = A.masivo.api.serie(HIST[k].id).then(z => { const r = window.ECO_MALLA.completarHistoria(SR, k, z); delete S[k].histError; return r; })
        .catch(e => { S[k].histError = e.message; return null; });
      return HPEND[k];
    };
    // Econometría: la historia empalmada de Y y de las X elegidas, a pedido; el rango se abre hasta el primer mes común
    if ($("tsHist")) $("tsHist").addEventListener("click", async () => {
      const ks = [$("tsY").value, ...[...$("tsX").querySelectorAll("input:checked")].map(i => i.value)].filter(k => S[k]), nota = $("tsHistNota");
      const con = ks.filter(k => HIST[k] || S[k].previas); if (!con.length) { nota.textContent = "Ninguna de las series elegidas tiene serie empalmada."; return; }
      nota.textContent = "Cargando…"; await Promise.all(con.map(A.historiaLarga));
      const ok = con.filter(k => S[k].hist), mal = con.filter(k => !S[k].hist);
      const ini = ks.map(k => SR.idx[S[k].v.findIndex(v => v != null)]).filter(Number.isFinite), t0 = Math.max(...ini);
      if (ok.length && Number.isFinite(t0) && [...$("tsFrom").options].some(o => +o.value === t0)) $("tsFrom").value = t0;
      nota.textContent = (ok.length ? ok.map(k => S[k].n + " desde " + E.lab(S[k].hist.desde)).join("; ") + ". " : "") + (mal.length ? "Sin historia: " + mal.map(k => S[k].n + " (" + (S[k].histError || "no disponible") + ")").join("; ") + ". " : "") + "La muestra usa el período común.";
      $("tsFrom").dispatchEvent(new Event("change"));
    });
    A.quitarHistoria = k => { const h = S[k] && S[k].hist; if (!h) return; SR.idx.forEach((t, i) => { if (t >= h.desde && t <= h.hasta) S[k].v[i] = null; }); delete S[k].hist; delete HPEND[k]; };
    window.addEventListener("eco:malla", e => {
      const pad = e.detail.pad, t0 = e.detail.desde;
      if (Array.isArray(A.MON)) A.MON.unshift(...Array.from({ length: pad }, (_, i) => t0 + i).filter(t => t > SR.idx[0]));
      // selectores de período: se agregan los meses nuevos al principio, sin cambiar lo elegido
      ["tsFrom", "tsTo", "vFrom", "vTo", "fFrom", "caFrom", "caTo", "mcFrom", "mcTo"].forEach(id => { const el = $(id); if (!el || !el.options.length) return; const v = el.value, primero = +el.options[0].value;
        el.insertAdjacentHTML("afterbegin", SR.idx.filter(t => t < primero && t > SR.idx[0]).map(t => `<option value="${t}">${E.lab(t)}</option>`).join("")); el.value = v; });
      // las fórmulas se recalculan sobre la malla extendida
      lsGet(FXK, []).forEach(f => { if (S[f.key] && S[f.key].fx) try { crearFormula(f, false); } catch (_) {} });
    });
    window.addEventListener("load", () => A.masivo?.api?.empalmes?.().then(e => { if (!e) return; for (const m of e.lista) if (m.clave_original && (!HIST[m.clave_original] || m.inicio < HIST[m.clave_original].inicio) && S[m.clave_original] && m.frecuencia === ({ M: "R/P1M", T: "R/P3M" })[S[m.clave_original].f || "M"]) HIST[m.clave_original] = m; lista(); }).catch(() => {}), { once: true });
    const FREC_AMP = { "R/P1D": "Dia.", "R/P1W": "Sem.", "R/P1M": "Men.", "R/P3M": "Tri.", "R/P6M": "Sem.", "R/P1Y": "Anu." }, AMP_MAX = 30;
    let ampTicket = 0;
    function fechaAmp(d, fr) { if (!/^\d{4}-\d{2}/.test(d || "")) return ""; const y = d.slice(0, 4), m = +d.slice(5, 7); return fr === "R/P1Y" ? y : fr === "R/P3M" ? Math.ceil(m / 3) + "T" + y : fr === "R/P6M" ? (m <= 6 ? "1S" : "2S") + y : E.lab(E.mi(d.slice(0, 7))); }
    function textoCuenta(n, mas, mostradas) {
      const tot = n + mas, q = $("xpQ").value.trim();
      if (!q) return `${reg().length.toLocaleString("es-AR")} series a mano; escribí al menos 3 letras para buscar en todas. ✓ = leída del organismo y verificada en cada actualización.`;
      return `${tot.toLocaleString("es-AR")} series para «${q}»${mas > mostradas ? ` (se muestran las ${(n + mostradas).toLocaleString("es-AR")} más relevantes; afiná la búsqueda o usá los filtros de calidad)` : ""}. ✓ = leída del organismo y verificada en cada actualización.`;
    }
    async function verAmpliada(id) {
      try { const z = A.masivo.preparar(await A.masivo.api.serieUniversal(id)), k = A.registrarMasiva(z); lista(); verFicha(k); }
      catch (e) { $("xpN").textContent = "No se pudo abrir la serie: " + e.message; }
    }
    function ampliado(nPlataforma, ultimaPagina, c, f, o, sf) {
      const t = ++ampTicket, q = $("xpQ").value.trim(), tb = $("xpTab").tBodies[0];
      if (!A.masivo?.api || c || sf || (o && o !== "pub") || q.length < 3) return;
      const fr = { M: "R/P1M", T: "R/P3M" }[f] || "";
      A.masivo.api.buscarUniversal(q, { limit: 200, agrupar: true, frecuencia: fr || undefined }).then(r => {
        if (t !== ampTicket) return;
        // Relevancia: primero las series cuyo título contiene todas las palabras buscadas, después las más recientes y largas.
        const terms = norm(q).split(/\s+/).filter(Boolean), hoy = new Date().getFullYear();
        const puntaje = x => { const tt = norm(x.titulo || ""); return 6 * terms.filter(w => tt.includes(w)).length + (terms.length && tt.startsWith(terms[0]) ? 3 : 0) + (x.origen === "armonizada" ? 4 : 0) + (x.origen === "empalmada" ? 8 : 0)
          + (+String(x.fin || "").slice(0, 4) >= hoy - 1 ? 3 : 0) + (x.frecuencia === "R/P1M" || x.frecuencia === "R/P3M" ? 1 : 0) + Math.min(2, (x.n || 0) / 120); };
        const claveMasiva = id => "mas_" + Array.from(new TextEncoder().encode(id)).map(b => b.toString(16).padStart(2, "0")).join("");
        const candidatos = r.items.filter(x => !["original", "historia", "eph"].includes(x.origen) && !(x.clave_original && S[x.clave_original]) && !S[claveMasiva(x.id)]);
        const items = candidatos.map(x => [puntaje(x), x]).sort((a, b) => b[0] - a[0]).slice(0, AMP_MAX).map(z => z[1]);
        const total = Math.max(0, r.total - (r.items.length - candidatos.length));
        $("xpN").textContent = textoCuenta(nPlataforma, total, items.length);
        if (!items.length || (!ultimaPagina && nPlataforma)) return;
        tb.insertAdjacentHTML("beforeend", items.map(x => {
          const mt = x.frecuencia === "R/P1M" || x.frecuencia === "R/P3M", per = [fechaAmp(x.inicio, x.frecuencia), fechaAmp(x.fin, x.frecuencia)].filter(Boolean).join(" a ");
          const extra = (x.origen === "empalmada" ? ` · une ${x.tramos} tramos oficiales${x.clave_original && S[x.clave_original] ? " · historia completa de «" + S[x.clave_original].n + "»" : ""}` : "") + (x.variantes?.length ? ` · también publicada como ${x.variantes.length === 1 ? "otra serie idéntica" : x.variantes.length + " series idénticas"}` : "");
          return `<tr data-amp="${esc(x.id)}"><td></td><td style="text-align:left;cursor:pointer" ${mt ? `data-amp-ver="${esc(x.id)}"` : `data-amp-fi="${esc(x.id)}"`} tabindex="0"><b>${esc(x.titulo)}</b><br><span class="small mute">${esc([x.unidad, per].filter(Boolean).join(" · "))}${esc(extra)}</span></td><td style="text-align:left" class="small" title="${x.oficial ? `Leída del ${esc(x.oficial)} en cada actualización` : `Publicada por ${esc(x.fuente || "el organismo")} en datos.gob.ar`}">${x.oficial ? esc(x.oficial) + " ✓" : esc(E.fuenteCorta(x.fuente)) + " · datos.gob.ar"}</td><td>${FREC_AMP[x.frecuencia] || ""}</td><td>${mt ? `<input type="checkbox" data-amp-add="${esc(x.id)}" aria-label="Comparar ${esc(x.titulo)}"${sel.length >= 8 ? " disabled" : ""}>` : `<button type="button" class="lnk" data-amp-fi="${esc(x.id)}" aria-label="Ver ficha de ${esc(x.titulo)}">Ficha</button>`}</td></tr>`;
        }).join(""));
      }).catch(() => {});
    }
    async function agregarAmpliada(id, boton) {
      boton.disabled = true;
      try { const z = A.masivo.preparar(await A.masivo.api.serieUniversal(id)), k = A.registrarMasiva(z); if (z.serie.f === "T") $("xpFq").value = "T"; if (!A.xpAgregar(k)) lista(); }
      catch (e) { boton.disabled = false; if ("checked" in boton) boton.checked = false; $("xpN").textContent = "No se pudo agregar la serie: " + e.message; }
    }
    // Prueba de escala: reemplaza el catálogo por uno sintético y mide (solo la usan las pruebas automáticas)
    A.xpEscala = n => { const t0 = performance.now(), cat = { series: {} }; for (let i = 0; i < n; i++) cat.series["syn" + i] = { nombre: "Serie sintética " + i, fuente: "prueba", id: "syn:" + i, unidad: "x", f: i % 3 ? "M" : "T", tipo: "indice", categoria: "Sintética " + (i % 20), etiquetas: ["prueba", "lote" + (i % 50)] };
      const R = E.catalogoSeries(SR, window.ECO_DATA, cat); R.forEach(r => { r._q = norm([r.nombre, r.key, r.catKey, r.id, r.fuente, r.categoria, (r.etiquetas || []).join(" "), r.unidad].join(" ")); });
      const real = reg(); REG = R.concat(real.filter(r => !r.sinDatos)); const t1 = performance.now(); $("xpQ").value = ""; const a = lista(); const filasDom = $("xpTab").tBodies[0].rows.length; const t2 = performance.now(); $("xpQ").value = "sintética " + (n - 1); const b = lista(); const t3 = performance.now();
      const out = { registros: reg().length, total: a.total, paginas: a.paginas, filasDom, hallada: b.total >= 1 && $("xpTab").tBodies[0].textContent.includes("Serie sintética " + (n - 1)), msIndice: t1 - t0, msLista: t2 - t1, msBusqueda: t3 - t2, bytesCatalogo: JSON.stringify(cat).length };
      REG = real; $("xpQ").value = ""; lista(); return out; };
    function verFicha(k) {
      ficha = k; const r = reg().find(z => (z.key || z.catKey) === k); if (!r) return;
      const x = r.key ? S[r.key] : null, ult = [];
      if (x) for (let i = x.v.length - 1; i >= 0 && ult.length < 12; i--) if (x.v[i] != null) ult.push([idx[i], x.v[i]]);
      const meta = (window.ECO_CAT && window.ECO_CAT.series && window.ECO_CAT.series[r.raw || r.dep || r.catKey]) || {};
      const fila = (a, b) => b ? `<tr><td style="text-align:left">${a}</td><td style="text-align:left">${b}</td></tr>` : "";
      const ulv = ult.length ? ult[0] : null, fi = A.fichaIndicador && r.key ? A.fichaIndicador(r.key) : null;
      $("xpFicha").innerHTML = `<h3>${esc(r.nombre)}</h3><p><span class="et">${esc(fi ? fi.estado : r.derivada ? "Calculado" : "Publicado")}</span> ${esc(fuenteDe(r))} · ${esc(r.unidad || "sin unidad")} · ${esc((FREQ[r.f] || "").toLowerCase())}${r.sinDatos ? "" : " · " + E.lab(r.desde) + " a " + (r.f === "T" ? E.labQ(r.hasta) : E.lab(r.hasta))}</p>`
        + (ulv ? `<p>Último valor: <b>${nf(ulv[1], Math.abs(ulv[1]) < 100 ? 2 : 0)}</b> (${x.f === "T" ? E.labQ(ulv[0]) : E.lab(ulv[0])})</p>` : "")
        + `<p class="small mute">${esc(estado(r))}</p><details class="meto"><summary>Ficha completa y metodología</summary><table class="stack"><tbody>${fila("Identificador", esc(r.id))}${fila("Fuente", esc(r.fuente || meta.fuente || ""))}${S[r.key] && S[r.key].hist ? fila("Historia", esc(S[r.key].hist.nota)) : ""}${fila("Identificador en la fuente", esc(r.id_original || meta.id_original || ""))}${fila("Unidad", esc(r.unidad || ""))}${fila("Frecuencia", (FREQ[r.f] || "") + (r.fn && r.fn !== r.f ? ", nativa " + (FREQ[r.fn] || r.fn).toLowerCase() : ""))}${fila("Tipo", esc(r.tipo || ""))}${fila("Categoría", esc(r.categoria))}${fila("Etiquetas", esc((r.etiquetas || []).join(", ")))}${fila("Cobertura", r.sinDatos ? "" : E.lab(r.desde) + " a " + E.lab(r.hasta) + " (" + r.n + " observaciones)")}${fila("Estado", esc(estado(r)))}${fila("Dato parcial", r.parcial ? esc(r.parcial.per + ": " + nf(r.parcial.v, 2) + " con datos hasta " + r.parcial.corte + " (no entra en las estimaciones)") : "")}${fila("Imputaciones", r.imp ? esc(r.imp.join(", ") + " (solo las usa la derivada que lo declara)") : "")}${fila("Regla para pasar a trimestral", r.key && S[r.key] ? esc(E.reglaAgreg(r.key, SR, window.ECO_CAT).etiqueta) : "")}${fila("Se calcula a partir de", r.derivada ? esc(x && x.formula ? x.formula : (r.dep || "")) : "")}${fila("Notas de auditoría", (metaCat(r).notas_auditoria || []).map(esc).join("<br>"))}${fila("Procedencia por tramo", meta.origen ? esc(meta.origen.map(o => o.fuente + " " + o.desde + " a " + o.hasta).join("; ")) : "")}${fila("Última consulta a la fuente", esc(meta.ultima_consulta || ""))}${fila("Licencia", esc(r.licencia || meta.licencia || ""))}${fila("Nota", esc(r.nota || ""))}</tbody></table></details>`
        + (ult.length ? `<details class="meto"><summary>Últimos 12 datos</summary><table class="stack"><tbody>${ult.map(([t, v]) => `<tr><td>${x.f === "T" ? E.labQ(t) : E.lab(t)}</td><td>${nf(v, Math.abs(v) < 100 ? 2 : 0)}</td></tr>`).join("")}</tbody></table></details>` : "")
        + (NATIVAS.has(r.raw || r.catKey) ? `<p style="margin:10px 0 0"><button class="btn alt" data-nat="${esc(r.raw || r.catKey)}">Ver los datos diarios</button></p><div id="xpNat"></div>` : "")
        + (r.key ? `<p style="margin:10px 0 0"><button class="btn alt" data-add="${esc(r.key)}">${sel.includes(r.key) ? "Quitar del comparador" : "Agregar al comparador"}</button>${r.fx ? ` <button class="btn alt" data-delfx="${esc(r.key)}">Borrar fórmula</button>` : ""}</p>` : "");
      lista();
    }
    // v83: cómo se dibuja (no cambia los datos): tipo por serie, escalas y logaritmo; solo se anota si no es el de siempre
    function grafico() {
      const tipos = {}; sel.forEach(k => { if (tipoSel[k] && tipoSel[k] !== "auto") tipos[k] = tipoSel[k]; });
      const esc2 = $("xpEsc").value, log = !!($("xpLog") && $("xpLog").checked);
      return Object.keys(tipos).length || esc2 !== "un" || log ? { tipos, escalas: esc2, log } : null;
    }
    // Especificación del análisis (revisión 06, punto 68): el gráfico, el CSV y la regresión salen del mismo objeto y del mismo motor.
    function espec() {
      const trs = sel.map(trDe), comunTr = trs.every(t => t === trs[0]) ? trs[0] : null;
      return { version: E.ESPEC_VERSION, motor: "core6", series: sel.map(k => ({ k, tr: trDe(k), eje: ejeSel[k] || "auto" })), transformacion: comunTr || "mixta", frecuencia: $("xpFq").value, meses: desdeP != null || hastaP != null ? null : rango || null, desde: desdeP, hasta: hastaP,
               ...(grafico() ? { grafico: grafico() } : {}), faltantes: "se excluyen; la muestra común usa solo períodos con todas las series", datos: (id => id.canon || id.id)(E.dataId()), release: (window.ECO_META || {}).release || null, creado: new Date().toISOString() };
    }
    const TRN = { niv: "nivel", vp: "variación % contra el período anterior", vi: "variación % interanual", b100: "índice, primer período común = 100", log: "logaritmo", dif: "diferencia contra el período anterior",
      real: "real, descontada la inflación", realvi: "variación % interanual real", sa: "desestacionalizada (método clásico de la plataforma)", savp: "variación % contra el período anterior, desestacionalizada", realsa: "real y desestacionalizada" };
    /* Organismo que publica la serie; las calculadas por la plataforma nombran el organismo de la serie de origen. */
    A.fuenteDe = r => fuenteDe(r);
    function fuenteDe(r) {
      if (r.fx) return "Mi fórmula";
      const cod = metaCat(r).fuente || "", disp = String(r.fuente || "");
      if (disp.startsWith("datos.gob.ar / ")) return E.fuenteCorta(disp.slice(15)) + " · datos.gob.ar";
      if (disp.startsWith("oficial / ")) return disp.slice(10) + " ✓";
      const org = E.fuenteCorta(ORG[disp] || disp) || ORG[cod] || "";
      if (r.derivada) return "Cálculo propio" + (org ? " sobre " + org : "");
      if (cod === "datosgob") return (org && org !== "datos.gob.ar" ? org + " · " : "") + "datos.gob.ar";
      return (org || "–") + (VERIF.has(cod) && !r.sinDatos ? " ✓" : "");
    }
    const TRCORTO = { niv: "Nivel", vp: "Var. % período", vi: "Var. % interanual", real: "Real (descontada la inflación)", realvi: "Var. % interanual real", sa: "Desestacionalizada", savp: "Var. % período desestacionalizada", realsa: "Real desestacionalizada", b100: "Índice = 100", log: "Logaritmo", dif: "Diferencia", pm3: "Prom. móvil 3", pm12: "Prom. móvil 12", sm12: "Suma móvil 12" };
    // Revisión 15 (165): la unidad resultante distingue el horizonte de las variaciones (contra el período anterior o interanual), así
    // dos porcentajes de distinta naturaleza no comparten eje.
    // una serie en «%» declara su horizonte (mensual, interanual o anual) según su definición, para no mezclar tasas de distinta naturaleza
    const uBase = k => { const u = S[k].u || "", n = S[k].n || ""; if (u !== "%") return u; return "%" + (/interanual/i.test(n) ? " interanual" : /mensual/i.test(n) ? " mensual" : /trimestral|trimestre/i.test(n) ? " trimestral" : /anual|TNA|TEA/i.test(n) ? " anual" : ""); };
    const unidadTr = (k, tr) => tr === "sa" ? uBase(k) + ", sin estacionalidad" : tr === "savp" ? "% contra el período anterior, sin estacionalidad" : tr === "realsa" ? uBase(k).replace(/corrientes?/i, "").replace(/\s+/g, " ").trim() + ", pesos constantes, sin estacionalidad" : tr === "real" ? uBase(k).replace(/corrientes?/i, "").replace(/\s+/g, " ").trim() + ", pesos constantes" : tr === "realvi" ? "% interanual real" : tr === "vp" ? "% contra el período anterior" : tr === "vi" ? "% interanual" : tr === "b100" ? "índice" : tr === "log" ? "logaritmo" : tr === "sm12" ? uBase(k) + ", suma de 12 meses" : tr === "dif" ? uBase(k) + ", diferencia" : uBase(k);
    const esTasa = (k, tr) => tr === "vp" || tr === "vi" || tr === "realvi" || tr === "savp" || (tr !== "b100" && tr !== "log" && /%|pp|pb/.test(S[k].u || ""));
    function pintarSel() {
      // v84 (auditoría 07): al rehacer las filas se conserva el foco en el mismo control de la misma serie
      const ae = document.activeElement, fila = ae && $("xpSel").contains(ae) ? ae.closest(".xr") : null;
      const foco = fila ? { k: fila.dataset.k, a: ["data-tr", "data-eje", "data-tipo", "data-up", "data-down", "data-quitar"].find(x => ae.hasAttribute(x)) } : null;
      try { pintarSel0(); } finally { if (foco && foco.a) { const r = [...$("xpSel").querySelectorAll(".xr")].find(x => x.dataset.k === foco.k), el = r && r.querySelector("[" + foco.a + "]"); if (el && !el.disabled) el.focus({ preventScroll: true }); } }
    }
    function pintarSel0() {
      if ($("xpLimpiar")) $("xpLimpiar").hidden = !sel.length;
      if (A.xpPintarComb) A.xpPintarComb();
      $("xpSel").innerHTML = sel.length ? sel.map((k, i) => `<div class="xr" data-k="${esc(k)}"><span class="sw" style="background:${PAL[i % PAL.length]}"></span><b title="${esc(S[k].n)}">${esc(S[k].n)}</b>
        <select data-tr aria-label="Transformación de ${esc(S[k].n)}">${Object.entries(TRCORTO).map(([v, t]) => { const yaSA = /desestacionalizad|sin estacionalidad|tendencia.ciclo/i.test(S[k].n + " " + (S[k].u || "")), no = ((v === "real" || v === "realvi" || v === "realsa") && !E.deflactable(S[k].u, S[k].n).ok) || ((v === "sa" || v === "savp" || v === "realsa") && yaSA); return `<option value="${v}"${trDe(k) === v ? " selected" : ""}${no ? ` disabled title="${esc((v === "sa" || v === "savp" || v === "realsa") && yaSA ? "La serie ya es desestacionalizada" : E.deflactable(S[k].u, S[k].n).motivo)}"` : ""}>${t}${no ? " · no aplica" : ""}</option>`; }).join("")}</select>
        <select data-eje aria-label="Eje de ${esc(S[k].n)}"><option value="auto"${(ejeSel[k] || "auto") === "auto" ? " selected" : ""}>Eje automático</option><option value="izq"${ejeSel[k] === "izq" ? " selected" : ""}>Eje izquierdo</option><option value="der"${ejeSel[k] === "der" ? " selected" : ""}>Eje derecho</option></select>
        <select data-tipo aria-label="Tipo de gráfico de ${esc(S[k].n)}">${TIPOS.map(([v, t]) => `<option value="${v}"${(tipoSel[k] || "auto") === v ? " selected" : ""}>${t}</option>`).join("")}</select>
        <span class="mv"><button data-up aria-label="Subir"${i ? "" : " disabled"}>↑</button><button data-down aria-label="Bajar"${i < sel.length - 1 ? "" : " disabled"}>↓</button><button data-quitar="${esc(k)}" aria-label="Quitar ${esc(S[k].n)}">✕</button></span></div>`).join("")
        : '<p class="note" style="margin:0">Agregá hasta 8 series desde la lista o con el buscador global.</p>';
    }
    let paneles = [];
    function comparar() {
      const fqSel = $("xpFq").value; pintarSel(); if (A.xpPintarReal) A.xpPintarReal();
      if (!$("xpHist") || $("xpHist").checked) { const pend = [...new Set(sel.concat(sel.some(k => /^real/.test(trDe(k))) ? ["ipc"] : []))].filter(k => (HIST[k] || (S[k] && S[k].previas)) && S[k] && !S[k].hist && !S[k].histError); if (pend.length) Promise.all(pend.map(A.historiaLarga)).then(r => { if (r.some(Boolean)) comparar(); }); }
      const borrar = id => { if (A.CH[id]) { A.CH[id].destroy(); delete A.CH[id]; } };
      const borrarExtra = () => { Object.keys(A.CH).filter(id => /^xpChart\d+$/.test(id)).forEach(borrar); $("xpPaneles").innerHTML = ""; };
      if (!sel.length) { if ($("xpAvisoFrec")) $("xpAvisoFrec").hidden = true; borrar("xpChart"); borrarExtra(); paneles = []; $("xpNota").textContent = ""; $("xpCor").innerHTML = '<p class="note">Elegí al menos dos series con período común.</p>'; $("xpDatos").tHead.innerHTML = ""; $("xpDatos").tBodies[0].innerHTML = ""; $("xpMet").innerHTML = ""; return null; }
      const sp = espec(), z = E.aplicarEspec(sp, SR, window.ECO_CAT), { fq, V: M, I, comun } = z, trs = z.trs;
      if (trs.includes("b100")) sp.base = z.base;
      const lab = i => fq === "T" ? E.labQ(idx[i]) : E.lab(idx[i]);
      /* Revisión 15 (165): las series se agrupan por unidad resultante (dimensión, escala, transformación y horizonte). Cada eje lleva
         una sola unidad; cada panel, hasta dos unidades; si hay más grupos se agregan paneles. Tasas y niveles van en paneles
         distintos. «Un solo eje» solo se aplica si todas las series tienen la misma unidad (por ejemplo, todas en base 100). */
      const unid = sel.map((k, j) => unidadTr(k, trs[j])), grupos = [...new Set(unid)], tasaG = g => sel.some((k, j) => unid[j] === g && esTasa(k, trs[j]));
      const modoEsc = $("xpEsc").value, pedirUno = modoEsc === "uno", unoValido = pedirUno && grupos.length === 1, combinar = modoEsc === "comb", conLog = !!($("xpLog") && $("xpLog").checked), sinLog = [], sinLogBar = [], conLogEjes = [], barrasLog = new Set();
      const lado = g => { const v = sel.map((k, j) => unid[j] === g ? ejeSel[k] : null).filter(x => x && x !== "auto"); return v[0] || "auto"; };
      const armar = gs => { const out = []; for (let i = 0; i < gs.length; i += 2) out.push(gs.slice(i, i + 2)); return out; };
      // v83: «Todo en un gráfico» junta un nivel con una tasa en el mismo panel (cada uno en su eje); con más de dos unidades, de a pares
      const emparejar = () => { const nv = grupos.filter(g => !tasaG(g)), ta = grupos.filter(tasaG), out = []; while (nv.length && ta.length) out.push([nv.shift(), ta.shift()]); return out.concat(armar(nv), armar(ta)); };
      const pgs = unoValido ? [grupos] : combinar ? (grupos.length <= 2 ? [grupos] : emparejar()) : armar(grupos.filter(g => !tasaG(g))).concat(armar(grupos.filter(tasaG)));
      const separar = pgs.length > 1;
      const titulo = gs => gs.map(g => g || "sin unidad").join(" · ");
      const dibujar = (cv, gs) => {
        let izq = gs[0], der = gs[1] || null; if (der && (lado(izq) === "der" || lado(der) === "izq")) [izq, der] = [der, izq];
        const js = sel.map((_, j) => j).filter(j => gs.includes(unid[j])), eje = j => unid[j] === izq ? "y0" : "y1", scales = { x: { ticks: { maxTicksLimit: 10 } } };
        scales.y0 = { position: "left", title: { display: true, text: izq || "" } };
        if (der) scales.y1 = { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: der } };
        // v83: tipo por serie. En automático, al juntar niveles y tasas en un panel las tasas van en barras y los niveles en línea.
        const mezcla = gs.some(tasaG) && gs.some(g => !tasaG(g));
        const tipoDe = j => { const t = tipoSel[sel[j]] || "auto"; return t !== "auto" ? t : mezcla && esTasa(sel[j], trs[j]) ? "bar" : "line"; };
        const alfa = (c, a) => /^#[0-9a-f]{6}$/i.test(c) ? c + a : c;
        const sets = js.map(j => { const t = tipoDe(j), c = PAL[j % PAL.length], base = ds(S[sel[j]].n + (trs[j] === "niv" ? "" : " (" + TRCORTO[trs[j]].toLowerCase() + ")"), I.map(i => M[j][i]), j, { yAxisID: eje(j), spanGaps: false, pointRadius: fq === "T" ? 2 : 0, tension: 0, order: 1 });
          if (t === "bar") return Object.assign(base, { type: "bar", backgroundColor: alfa(c, "B3"), borderColor: c, borderWidth: 0, order: 2, barPercentage: 0.9, categoryPercentage: 0.9, pointRadius: 0 });
          if (t === "area") return Object.assign(base, { fill: "origin", backgroundColor: alfa(c, "33") });
          return base; });
        if (sets.some(d => d.type === "bar")) scales.x.offset = true;
        if (conLog) ["y0", "y1"].forEach(a => { if (!scales[a]) return; const vs = sets.filter(d => d.yAxisID === a).flatMap(d => d.data).filter(v => v != null && isFinite(v));
          if (sets.some(d => d.yAxisID === a && d.type === "bar")) { sinLogBar.push(scales[a].title.text || "sin unidad"); js.forEach(j => { if (eje(j) === a && tipoDe(j) === "bar") barrasLog.add(sel[j]); }); return; }
          if (vs.length && vs.every(v => v > 0)) { conLogEjes.push(scales[a].title.text || "sin unidad"); scales[a].title.text = (scales[a].title.text || "") + " · escala logarítmica"; scales[a].type = "logarithmic"; scales[a].ticks = { callback: v => { const e = Math.floor(Math.log10(v)), m = v / 10 ** e; return [1, 2, 5].some(x => Math.abs(m - x) < 1e-9) ? nf(v, v < 1 ? 2 : 0) : ""; } }; }
          else sinLog.push(scales[a].title.text || "sin unidad"); });
        chart(cv, { type: "line", data: { labels: I.map(lab), datasets: sets }, options: { scales } });
      };
      const rangoTxt = I.length ? lab(I[0]) + " a " + lab(I[I.length - 1]) : "sin datos";
      $("xpTit1").textContent = titulo(pgs[0]) + " · " + rangoTxt;
      dibujar("xpChart", pgs[0]);
      borrarExtra();
      $("xpPaneles").innerHTML = pgs.slice(1).map((gs, i) => `<div id="xpPanel${i + 2}" class="xpPanel"><p class="small" style="margin:10px 0 4px"><b>${esc(titulo(gs))}</b> · ${esc(rangoTxt)}${gs.some(tasaG) && !pgs[0].some(tasaG) ? " (tasas y variaciones, panel separado de los niveles)" : ""}</p><div class="cv sm"><canvas id="xpChart${i + 2}"></canvas></div></div>`).join("");
      pgs.slice(1).forEach((gs, i) => dibujar("xpChart" + (i + 2), gs));
      // v84 (auditoría 04): la escala que se dibuja se dice debajo de la casilla, por eje, con el motivo y un atajo si hay barras
      { const est = $("xpLogEst"); if (est) { if (!conLog) { est.hidden = true; est.innerHTML = ""; } else { const lin = [...new Set(sinLog.concat(sinLogBar))], lg = [...new Set(conLogEjes)];
          est.hidden = false; est.innerHTML = "Escala aplicada: " + (lin.length ? (lg.length ? "logarítmica en " + esc(lg.join(" y ")) + "; lineal en " : "lineal en ") + esc(lin.join(" y ")) + (sinLogBar.length ? " (tiene barras)" : " (valores negativos o cero)") : "logarítmica") + "."
            + (barrasLog.size ? ` <button type="button" class="lnk" data-log-linea>Pasar ${barrasLog.size > 1 ? "las barras" : "las barras de ese eje"} a línea</button>` : ""); est.dataset.barras = [...barrasLog].join("|"); } } }
      paneles = pgs.map((gs, i) => ({ canvas: i ? "xpChart" + (i + 1) : "xpChart", unidades: gs, titulo: titulo(gs), series: sel.filter((k, j) => gs.includes(unid[j])) }));
      const reglas = fq === "T" ? sel.map((k, j) => `${j + 1}. ${S[k].n}: ${z.reglas[j]}`).join("; ") + ". " : "";
      // v32: aviso breve, a la vista, cuando alguna serie elegida fue convertida de frecuencia
      { const av = sel.filter(k => S[k] && S[k].nota && /^Frecuencia convertida/.test(S[k].nota)).map(k => S[k].n + ": " + S[k].nota)
          .concat((() => { // v84: las notas de historia empalmada se reúnen en una sola, agrupadas por fecha de empalme
            const hs = sel.filter(k => S[k] && S[k].hist && S[k].hist.agregados && !S[k].previas), g = {}, otras = [];
            hs.forEach(k => { const m = /^Antes de (\S+) la serie sigue con fuentes anteriores empalmadas/.exec(S[k].hist.nota || ""); if (m) (g[m[1]] = g[m[1]] || []).push(S[k].n); else otras.push(S[k].n + ": " + S[k].hist.nota); });
            return Object.entries(g).map(([f, ns]) => "Historia empalmada antes de " + f + ": " + ns.join(" y ") + " siguen con fuentes anteriores (los tramos están en la ficha de cada serie).").concat(otras); })())
          .concat(z.deflactor != null ? ["Series reales: descontada la inflación con el IPC, en pesos de " + (fq === "T" ? E.labQ(z.deflactor) : E.lab(z.deflactor)) + (S.ipc && S.ipc.hist ? " (IPC con historia empalmada)." : ".") + (z.rezagoEPH ? " Los ingresos de la EPH se declaran por el mes anterior a la entrevista: su deflactor es el IPC de ese mes." : "")] : [])
          .concat((z.noDeflactables || []).map(t => "Sin deflactar · " + t))
          .concat(z.desest && z.desest.length ? ["Sin estacionalidad: " + z.desest.map(d => d.nombre + " (" + d.tipo + ")").join(", ") + ". La desestacionaliza la plataforma con el método clásico de razón a la media móvil (factores fijos por mes o trimestre, estimados con todo el tramo); no es la serie desestacionalizada oficial (X-13 ARIMA del INDEC) y puede cambiar un poco al llegar datos nuevos."] : [])
          .concat((z.noDesest || []).map(t => "Sin desestacionalizar · " + t))
          .concat(sel.filter(k => S[k] && S[k].ephN && S[k].ephN.some(n => n > 0 && n < 200)).map(k => S[k].n + ": algún trimestre tiene menos de 200 casos en la muestra; el dato es poco preciso.")), e = $("xpAvisoFrec"); if (e) { e.hidden = !av.length; e.textContent = av.join(" "); } }
      $("xpNota").textContent = (fq === "T" && fqSel === "M" ? "Hay series trimestrales: todo se muestra trimestral (las trimestrales no se desagregan ni se inventan meses intermedios). " : "") + (fq === "T" ? "Cómo se pasa cada serie a trimestral: " + reglas + "Un trimestre con algún mes faltante queda vacío. " : "")
        + "Cada serie se lleva primero a la frecuencia común y después se transforma, una sola vez. "
        + (fq === "T" && trs.some(t => t === "vp" || t === "dif") ? "La variación se calcula contra el trimestre anterior. " : "")
        + (sel.some((k, j) => (trs[j] === "vp" || trs[j] === "vi") && /%|pp|puntos/.test(S[k].u || "")) ? "Para series que ya son tasas o porcentajes conviene la diferencia (en puntos) antes que la variación porcentual. " : "")
        + (z.sinBase ? "No hay un período común con valores válidos y distintos de cero dentro del rango elegido: no se puede calcular la base 100. " : z.base != null ? "Base 100 en " + lab(idx.indexOf(z.base)) + " (primer período común visible). " : "")
        + (pedirUno && !unoValido ? "No se usa un solo eje: las series tienen unidades distintas (" + grupos.join("; ") + "); para compararlas en un eje común llevalas a base 100. " : "")
        + (separar ? (combinar ? "Hay más de dos unidades: se arman paneles de a dos, cada uno con su eje. " : "Cada eje tiene una sola unidad y cada panel hasta dos; las tasas y variaciones van en un panel aparte de los niveles. ") : "")
        + (sinLog.length ? "Escala logarítmica: no se aplica al eje de " + [...new Set(sinLog)].join(" y ") + " porque tiene valores negativos o cero. " : conLog ? "Escala logarítmica: la misma distancia vertical es la misma variación porcentual. " : "") + (z.sinComun ? "Sin muestra común: " + z.sinComun + "." : comun.length ? "Muestra común: " + lab(comun[0]) + " a " + lab(comun[comun.length - 1]) + " (" + comun.length + " períodos)." : "");
      $("xpMet").innerHTML = `<table class="stack"><thead><tr><th style="text-align:left">Serie</th><th style="text-align:left">Transformación</th><th style="text-align:left">Unidad resultante</th><th style="text-align:left">Fuente</th></tr></thead><tbody>${sel.map((k, j) => { const r = reg().find(x => x.key === k) || {}; return `<tr><td style="text-align:left">${esc(S[k].n)}</td><td style="text-align:left">${esc(TRN[trs[j]] || trs[j])}</td><td style="text-align:left">${esc(unidadTr(k, trs[j]))}</td><td style="text-align:left">${esc(fuenteDe(r))}</td></tr>`; }).join("")}</tbody></table><p class="small mute">Especificación versión ${sp.version} · datos ${esc(sp.datos)} · release ${esc(sp.release || "")}</p>`;
      const vis = I.slice(-240);
      $("xpDatos").tHead.innerHTML = `<tr><th>Período</th>${sel.map((k, j) => `<th>${esc(S[k].n)}<br><span class="small mute">${esc(unidadTr(k, trs[j]))}</span></th>`).join("")}</tr>`;
      $("xpDatos").tBodies[0].innerHTML = vis.slice().reverse().map(i => `<tr><td>${lab(i)}</td>${M.map(a => `<td>${a[i] == null ? "–" : nf(a[i], Math.abs(a[i]) < 100 ? 2 : 0)}</td>`).join("")}</tr>`).join("");
      if (sel.length > 1 && comun.length > 5) {
        const cor = (a, b) => { const xs = comun.map(i => a[i]), ys = comun.map(i => b[i]), mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length; let sxy = 0, sxx = 0, syy = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; }); return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; };
        $("xpCor").innerHTML = `<h3 style="margin-top:4px">Correlaciones en la muestra común</h3><p class="note">Con las transformaciones elegidas, ${comun.length} períodos. Una correlación alta entre niveles con tendencia puede ser espuria.</p><div class="scroll"><table class="stack"><thead><tr><th></th>${sel.map((k, j) => `<th>${j + 1}</th>`).join("")}</tr></thead><tbody>${sel.map((k, i) => `<tr><td style="text-align:left">${i + 1}. ${esc(S[k].n)}</td>${sel.map((_, j) => { const c = cor(M[i], M[j]); return `<td>${c == null ? "–" : nf(c, 2)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
      } else $("xpCor").innerHTML = '<p class="note">' + (sel.length < 2 ? "Elegí al menos dos series." : "Hay menos de 6 períodos comunes: no se calculan correlaciones.") + "</p>";
      return { ...z, M, tr: z.tr, trs, spec: sp };
    }
    A.xpEstado = () => sel.length ? espec() : null;
    // v44: la ficha acompaña al comparador (guía de UX, Datos): se puede mostrar la de la serie activa sin pasar por la lista
    A.xpVerFicha = k => verFicha(k); A.xpFichaActual = () => ficha;
    A.xpRestaurar = sp => { const n = E.normalizarEspec(sp); if (!n || !n.series.every(z => S[z.k])) return false; sel = n.claves.slice(0, 8); n.series.forEach(z => { trSel[z.k] = z.tr; ejeSel[z.k] = z.eje || "auto"; tipoSel[z.k] = (sp.grafico && sp.grafico.tipos && sp.grafico.tipos[z.k]) || "auto"; }); $("xpEsc").value = sp.grafico && ["un", "comb", "uno"].includes(sp.grafico.escalas) ? sp.grafico.escalas : "un"; $("xpLog").checked = !!(sp.grafico && sp.grafico.log); if (sp.frecuencia) $("xpFq").value = sp.frecuencia; rango = sp.meses || 0; desdeP = sp.desde != null ? sp.desde : null; hastaP = sp.hasta != null ? sp.hasta : null; if (desdeP != null || hastaP != null) { rango = 0; opcionesRango(); rangoFila.hidden = false; marcarRango("p"); } else { rangoFila.hidden = true; marcarRango(rango); } lista(); comparar(); return true; };
    // Alta bajo demanda: sólo se registra la serie solicitada, no las miles del catálogo remoto.
    A.registrarMasiva = z => {
      const {key:k,serie:s,meta:m}=z;
      if(S[k] && S[k].src?.id!==s.src.id)throw Error("Identificador ocupado");
      S[k]=s;
      const c=window.ECO_CAT.series;
      c[k]={nombre:s.n,unidad:s.u,id:"datosgob:"+m.id,fuente:m.catalogo?"datos.gob.ar / "+(m.fuente||m.catalogo):(s.src&&s.src.fuente)||m.fuente||"",f:s.f,fn:s.f,tipo:"sin clasificar",categoria:s.categoria||"Otras series oficiales",licencia:"Ver fuente original",descripcion:s.nota};
      registrar(k,s.categoria||"Otras series oficiales");
      REG=regs();const filtro=$("xpCat").value;initFiltros();$("xpCat").value=filtro;
      A.catalogo.notificar("alta",k);lista();
      return k;
    };
    A.xpAgregar = k => { if (!S[k] || sel.includes(k) || sel.length >= 8) return false; sel = sel.concat(k); lista(); comparar(); return true; };
    function exportarCSV() {
      const z = comparar(); if (!z) return;
      const id = E.dataId(), cab = ["# ECONOMÍA Argentina · exportado el " + new Date().toISOString().slice(0, 19).replace("T", " "), "# Datos: " + (id.canon || id.id) + (window.ECO_META && window.ECO_META.release ? " · release " + window.ECO_META.release : ""), "# Transformación: " + (z.tr === "mixta" ? "una por serie" : TRN[z.tr]) + " · frecuencia " + (z.fq === "T" ? "trimestral" : "mensual")]
        .concat(sel.map((k, j) => `# ${j + 1}. ${k}: ${S[k].n} [${unidadTr(k, z.trs[j])}] · ${TRN[z.trs[j]] || z.trs[j]}` + (z.fq === "T" ? " · a trimestral: " + z.reglas[j] : "") + (S[k].formula ? " = " + S[k].formula : "")))
        .concat(["# Especificación: " + JSON.stringify(z.spec)]);
      const filas = ["periodo," + sel.join(",")].concat(z.I.map(i => (z.fq === "T" ? E.labQ(idx[i]) : E.lab(idx[i])) + "," + z.M.map(a => a[i] == null ? "" : +a[i].toPrecision(10)).join(",")));
      download("series_" + sel.join("_").slice(0, 60) + ".csv", cab.concat(filas).join("\n"), "text/csv");
    }
    /* Revisión 15 (166): la imagen incluye todos los paneles visibles, con título, unidades, período, fuentes, estado de los datos y
       la identificación del release, a partir de la especificación vigente (se vuelve a dibujar antes de exportar). */
    A.xpPaneles = () => paneles.map(p => ({ canvas: p.canvas, titulo: p.titulo, series: p.series.slice() }));
    function imagenComparador() {
      const z = comparar(); if (!z || !paneles.length) return null;
      const cvs = paneles.map(p => $(p.canvas)).filter(Boolean), esc2 = window.devicePixelRatio || 1, ancho = Math.max(...cvs.map(c => c.width)), pad = 24 * esc2, lin = 18 * esc2;
      const lab = i => z.fq === "T" ? E.labQ(idx[i]) : E.lab(idx[i]), rangoTxt = z.I.length ? lab(z.I[0]) + " a " + lab(z.I[z.I.length - 1]) : "";
      const pie = sel.map((k, j) => { const r = reg().find(x => x.key === k) || {}; return (j + 1) + ". " + S[k].n + " [" + unidadTr(k, z.trs[j]) + "; " + (TRN[z.trs[j]] || z.trs[j]) + "] · " + fuenteDe(r) + (S[k].estado ? " · " + S[k].estado : ""); });
      const id = E.dataId(), meta = "Economía Argentina · " + (z.fq === "T" ? "trimestral" : "mensual") + " · " + rangoTxt + " · datos " + (id.canon || id.id) + (window.ECO_META && window.ECO_META.release ? " · release " + window.ECO_META.release : "");
      // v49: el marco sigue la identidad de la descarga de cada gráfico (franja dorada, títulos en Faustina, textos en Manrope y la firma con el sol)
      const alto = pad + lin * 1.5 + cvs.reduce((a, c) => a + c.height + lin * 1.6, 0) + lin * (pie.length + 2) + pad + lin * 1.4;
      const out = document.createElement("canvas"); out.width = ancho + 2 * pad; out.height = Math.ceil(alto);
      const g = out.getContext("2d"), tinta = "#0F2742", gris = "#5B6573", oro = "#D4A85A";
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, out.width, out.height); g.fillStyle = oro; g.fillRect(0, 0, out.width, 6 * esc2); g.fillStyle = tinta;
      let y = pad + lin; g.font = `700 ${17 * esc2}px Faustina, Georgia, serif`; g.fillText("Comparador de series · " + rangoTxt, pad, y); y += lin * 0.6;
      paneles.forEach((p, i) => { const c = cvs[i]; if (!c) return; y += lin; g.fillStyle = tinta; g.font = `600 ${13 * esc2}px Faustina, Georgia, serif`; g.fillText(p.titulo, pad, y); y += lin * 0.6; g.drawImage(c, pad, y); y += c.height; });
      y += lin; g.font = `${11 * esc2}px Manrope, system-ui, sans-serif`; g.fillStyle = gris; pie.forEach(t => { g.fillText(t.slice(0, 180), pad, y); y += lin; }); g.fillText(meta, pad, y);
      y += lin * 0.8; g.fillStyle = "#E3E8EF"; g.fillRect(pad, y, out.width - 2 * pad, esc2); y += lin;
      const sol = window.ECO_GRAFICOS && window.ECO_GRAFICOS.SOL; if (sol) sol(g, pad + 8 * esc2, y - 5 * esc2, 7 * esc2, oro);
      g.fillStyle = tinta; g.font = `600 ${13 * esc2}px Faustina, Georgia, serif`; g.fillText("Economía Argentina", pad + 22 * esc2, y);
      return out;
    }
    A.xpImagen = imagenComparador;
    function exportarPNG() { const c = imagenComparador(); if (!c) return; const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "comparador.png"; document.body.appendChild(a); a.click(); a.remove(); }
    // Lleva la especificación completa a la regresión de series de tiempo: cada serie entra ya transformada y en la frecuencia común,
    // con el período de la muestra común. Todo se hace en el mismo paso, sin esperar temporizadores.
    let especActiva = null;
    function registrarEspec(sp) {
      const z = E.aplicarEspec(sp, SR, window.ECO_CAT), suf = j => (z.fq === "T" ? "trimestral" : "mensual") + (z.trs[j] === "niv" ? "" : ", " + TRN[z.trs[j]]);
      const keys = z.claves.map((k, j) => {
        const kk = "esp" + (j + 1);
        S[kk] = { n: S[k].n + " (" + suf(j) + ")", u: unidadTr(k, z.trs[j]), v: z.V[j], f: z.fq === "T" ? "T" : undefined, deriv: true, espec: true, dep: k };
        registrar(kk, "Desde el explorador"); return kk;
      });
      for (let j = z.claves.length + 1; S["esp" + j]; j++) { const o = document.querySelector(`#tsY option[value="esp${j}"]`); if (o) o.remove(); const c = document.querySelector(`#tsX input[value="esp${j}"]`); if (c) c.parentElement.remove(); delete S["esp" + j]; }
      especActiva = { spec: E.normalizarEspec(sp), keys, z };
      return especActiva;
    }
    A.especActiva = () => especActiva && especActiva.spec;
    A.aplicarEspecUI = sp => { const n = sp && E.normalizarEspec(sp); if (!n || !n.claves.length || !n.claves.every(k => S[k])) return false; registrarEspec(n); return true; };
    A.tsNota = (r, yk, x) => {
      if (!especActiva || !S[yk] || !S[yk].espec) return "";
      const sp = especActiva.spec, z = especActiva.z, fq = z.fq === "T";
      const lab = t => fq ? E.labQ(t) : E.lab(t), ef = r.lab && r.lab.length ? lab(r.lab[0]) + " a " + lab(r.lab[r.lab.length - 1]) : "–";
      const igual = z.desde != null && r.lab && r.lab[0] === z.desde && r.lab[r.lab.length - 1] === z.hasta;
      return `<p class="msg ok">Especificación traída del explorador: ${esc(sp.claves.map((k, j) => S[k].n + " (" + (TRN[sp.trs[j]] || sp.trs[j]) + ")").join(", "))}; frecuencia ${fq ? "trimestral" : "mensual"}${fq ? " (" + esc(z.reglas.join("; ")) + ")" : ""}${sp.meses ? "; últimos " + sp.meses / 12 + " años" : ""}. Muestra común del comparador: ${z.comun.length} períodos${z.desde != null ? " (" + lab(z.desde) + " a " + lab(z.hasta) + ")" : ""}. Muestra efectiva de la regresión: ${r.n} observaciones (${ef})${igual ? ", la misma del comparador" : ", distinta de la del comparador por los rezagos o los controles elegidos"}.</p>`;
    };
    function aEconometria() {
      if (!sel.length) return;
      const e = registrarEspec(espec()), z = e.z;
      location.hash = "#econometria"; if (A.route) A.route();
      const b = document.querySelector('#ecoSub button[data-v="ts"]'); if (b && b.getAttribute("aria-pressed") !== "true") b.click();
      // Revisión 15 (167): transferencia atómica. Se reinician todos los controles y la especificación por regresor (#tsXspec), las
      // series llegan ya transformadas desde el explorador (nivel en econometría: no se transforman otra vez), la muestra es la común
      // del comparador o, si no hay, la completa, y se borra el resultado anterior antes de estimar con el contrato nuevo.
      $("tsPreset").value = "custom"; if ($("tsXspec")) $("tsXspec").value = "{}"; if($("tsFq")) $("tsFq").value="auto";
      $("tsY").value = e.keys[0];
      $("tsX").querySelectorAll("input").forEach(i => { i.checked = e.keys.slice(1).includes(i.value); });
      $("tsYt").value = "niv"; $("tsXt").value = "niv"; $("tsL").value = 0; $("tsYlag").checked = false; if ($("tsSe")) $("tsSe").value = "hac";
      const opF = $("tsFrom").options, opT = $("tsTo").options;
      if (z.desde != null) { $("tsFrom").value = z.desde; $("tsTo").value = z.hasta; } else if (opF.length && opT.length) { $("tsFrom").value = opF[0].value; $("tsTo").value = opT[opT.length - 1].value; }
      if ($("tsMsg")) $("tsMsg").innerHTML = "";
      A.transferencia = { huella: E.huellaEspec ? E.huellaEspec(e.spec) : JSON.stringify(e.spec), claves: e.keys.slice(), origen: e.spec.claves.slice(), transformadas: true };
      $("tsY").dispatchEvent(new Event("change", { bubbles: true }));
    }
    /* v83: «Abrir en Análisis» lleva a la regresión con series (la misma que se arma desde Análisis), con las series, su
       transformación, la frecuencia y el período del comparador. La transferencia a las especificaciones armadas sigue disponible
       para los proyectos guardados (A.xpAEspecificaciones). */
    const TRV = { niv: "orig|niv", log: "orig|log", vp: "orig|vp", vi: "orig|vi", dif: "orig|dif", real: "real|niv", realvi: "real|vi", sa: "desest|niv" };
    function aAnalisis() {
      if (!sel.length || !A.constructor || !A.constructor.desdeDatos) { aEconometria(); return; }
      const e = registrarEspec(espec()), z = e.z, T = z.fq === "T";
      const fecha = t => { const u = T ? t - (t % 3) : t; return Math.floor(u / 12) + "-" + String(u % 12 + 1).padStart(2, "0") + "-01"; };
      const items = z.claves.map((k, j) => ({ key: k, trv: TRV[z.trs[j]] || null, esp: e.keys[j], nombre: S[k].n, trTxt: TRN[z.trs[j]] || z.trs[j], ref: (z.comun || []).map(i => [fecha(idx[i]), z.V[j][i]]).filter(p => p[1] != null && isFinite(p[1])) }));
      const lab = t => T ? E.labQ(t) : E.lab(t), acotado = true;   // la muestra es la común que se ve en el comparador; en Análisis se puede ampliar
      const op = { frec: T ? "T" : "M", desde: acotado && z.desde != null ? fecha(z.desde) : "", hasta: acotado && z.hasta != null ? fecha(z.hasta) : "", periodo: acotado && z.desde != null ? "de " + lab(z.desde) + " a " + lab(z.hasta) : "" };
      // v84 (auditoría 06): si el gráfico llegaba más lejos que la muestra común, se dice qué serie corta el último período
      const Iv = z.I || [], ult = Iv.length ? Iv[Iv.length - 1] : null, cu = z.comun || [];
      if (ult != null && cu.length && cu[cu.length - 1] !== ult) { const falta = z.claves.filter((k, j) => z.V[j][ult] == null).map(k => S[k].n); if (falta.length) op.recorte = "El gráfico llegaba a " + lab(idx[ult]) + "; la muestra común termina en " + lab(idx[cu[cu.length - 1]]) + " porque " + (falta.length === 1 ? "a " + falta[0] + " le falta" : "a " + falta.join(" y ") + " les falta") + " ese período."; }
      A.transferencia = { huella: JSON.stringify(e.spec), claves: e.keys.slice(), origen: e.spec.claves.slice(), transformadas: true, destino: "regresion" };
      if (A.abrirEstimacion) A.abrirEstimacion("series"); else location.hash = "#econometria/mod";
      const ir = (n = 0) => { if (($("ecoMenu") || {}).value !== "mod" && n < 20) { setTimeout(() => ir(n + 1), 50); return; } A.constructor.desdeDatos(items, op); if (location.hash !== "#econometria/mod") history.replaceState(null, "", "#econometria/mod"); };
      ir();
    }
    A.xpAEspecificaciones = aEconometria; A.xpAAnalisis = aAnalisis;
    function cdRun() { REG = regs(); initFiltrosOnce(); lista(); if (ficha) verFicha(ficha); comparar(); }
    let filtrosListos = false; const initFiltrosOnce = () => { if (!filtrosListos) { initFiltros(); filtrosListos = true; } };
    $("xpTab").addEventListener("click", e => {
      const f = e.target.closest("[data-fav]"); if (f) { const k = f.dataset.fav; fav.has(k) ? fav.delete(k) : fav.add(k); lsSet(FAVK, [...fav]); lista(); return; }
      const af = e.target.closest("[data-amp-fi]"); if (af) { A.masivo.abrir(af.dataset.ampFi); return; }
      const ad = e.target.closest("[data-amp-add]"); if (ad) { agregarAmpliada(ad.dataset.ampAdd, ad); return; }
      const av = e.target.closest("[data-amp-ver]"); if (av) { verAmpliada(av.dataset.ampVer); return; }
      const fi = e.target.closest("[data-fi]"); if (fi) { verFicha(fi.dataset.fi); return; }
    });
    $("xpTab").addEventListener("keydown", e => { const af = e.target.closest("td[data-amp-fi]"); if (af && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); A.masivo.abrir(af.dataset.ampFi); return; } const fi = e.target.closest("[data-fi]"); if (fi && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); verFicha(fi.dataset.fi); } });
    $("xpTab").addEventListener("change", e => { const c = e.target.closest("[data-cmp]"); if (!c) return; const k = c.dataset.cmp; sel = c.checked ? sel.concat(k).slice(0, 8) : sel.filter(x => x !== k); lista(); comparar(); });
    // Datos diarios nativos: se cargan solo cuando se piden (un archivo por serie, generado por el actualizador)
    const NATIVAS = new Set(Object.entries((window.ECO_CAT || {}).series || {}).filter(([k, c]) => c && c.nativa_diaria && c.ultimo_periodo).map(([k]) => k));
    function verNativa(k) {
      const pintar = () => { const n = (window.ECO_NAT || {})[k]; if (!n) { $("xpNat").innerHTML = '<p class="msg warn">No se pudo cargar el archivo de datos diarios.</p>'; return; } const o = n.obs.filter(z => z[1] != null).slice(-15).reverse(); $("xpNat").innerHTML = `<p class="note">${n.obs.length} observaciones diarias (${esc(n.fuente)}). Últimas 15:</p><table class="stack"><tbody>${o.map(([f, v]) => `<tr><td>${f.split("-").reverse().join("/")}</td><td>${nf(v, Math.abs(v) < 100 ? 4 : 2)}</td></tr>`).join("")}</tbody></table>`; };
      if (window.ECO_NAT && window.ECO_NAT[k]) return pintar();
      const s = document.createElement("script"); s.src = "nativas/" + encodeURIComponent(k) + ".js"; s.onload = pintar; s.onerror = pintar; document.head.appendChild(s);
    }
    $("xpFicha").addEventListener("click", e => {
      const nt = e.target.closest("[data-nat]"); if (nt) { verNativa(nt.dataset.nat); return; }
      const b = e.target.closest("[data-add]"); if (b) { const k = b.dataset.add; sel = sel.includes(k) ? sel.filter(x => x !== k) : sel.concat(k).slice(0, 8); verFicha(ficha); comparar(); return; }
      const d = e.target.closest("[data-delfx]"); if (d) { const k = d.dataset.delfx, r = A.fxBorrar(k);
        if (!r.ok) { $("xpFicha").insertAdjacentHTML("beforeend", `<p class="msg warn">No se borró: ${esc(r.motivo)}</p>`); return; }
        sel = sel.filter(x => x !== k); ficha = null; $("xpFicha").innerHTML = "<h3>Ficha de la serie</h3><p class=\"note\">Fórmula borrada y quitada de todos los selectores y del buscador." + (r.proyectos.length ? " Ojo: la usan los proyectos guardados " + esc(r.proyectos.join(", ")) + "; al abrirlos se va a avisar que falta." : "") + "</p>"; REG = regs(); fxLista(); lista(); comparar(); }
    });
    $("xpPag").addEventListener("click", e => { const b = e.target.closest("[data-pg]"); if (!b || b.disabled) return; pagina = +b.dataset.pg; lista(); });
    $("xpSel").addEventListener("click", e => {
      const b = e.target.closest("[data-quitar]"); if (b) { sel = sel.filter(x => x !== b.dataset.quitar); lista(); comparar(); return; }
      const r = e.target.closest(".xr"), up = e.target.closest("[data-up]"), dn = e.target.closest("[data-down]"); if (!r || (!up && !dn)) return;
      const i = sel.indexOf(r.dataset.k), j = up ? i - 1 : i + 1; if (j < 0 || j >= sel.length) return; [sel[i], sel[j]] = [sel[j], sel[i]]; comparar();
    });
    ["xpQ", "xpCat", "xpF", "xpO", "xpFav"].forEach(id => $(id).addEventListener(id === "xpQ" ? "input" : "change", lista));
    ["xpFq", "xpEsc", "xpLog"].forEach(id => $(id).addEventListener("change", comparar));
    { const est = document.createElement("span"); est.id = "xpLogEst"; est.className = "small xp-logest"; est.hidden = true; est.setAttribute("role", "status"); $("xpLog").closest("label").after(est);
      est.addEventListener("click", e => { if (!e.target.closest("[data-log-linea]")) return; (est.dataset.barras || "").split("|").filter(Boolean).forEach(k => { tipoSel[k] = "line"; }); comparar(); $("xpLog").focus(); }); }
    // v83: «Limpiar» vuelve el comparador a foja cero (series, transformaciones, ejes, tipos, período y escalas)
    function limpiarComparador() {
      sel = []; [trSel, ejeSel, tipoSel].forEach(o => Object.keys(o).forEach(k => delete o[k]));
      $("xpTr").value = ""; $("xpEsc").value = "un"; $("xpLog").checked = false; $("xpFq").value = "M";
      rango = 0; desdeP = hastaP = null; rangoFila.hidden = true; marcarRango(0); if (A.xpPlegar) A.xpPlegar(false); lista(); comparar();
    }
    A.xpLimpiar = limpiarComparador;
    /* v83: armar una variable sin escribir la fórmula: dos de las series elegidas y una operación. Usa el mismo motor de fórmulas
       (controla unidades y frecuencias) y la nueva serie queda en «Mis fórmulas» y en el comparador. */
    const OPS = [["div", "dividida por", (a, b) => `${a} / ${b}`, (x, y) => `${x} / ${y}`, ""], ["brecha", "brecha % contra", (a, b) => `(${a} / ${b} - 1) * 100`, (x, y) => `Brecha de ${x} contra ${y}`, "%"],
      ["resta", "menos", (a, b) => `${a} - ${b}`, (x, y) => `${x} menos ${y}`, ""], ["suma", "más", (a, b) => `${a} + ${b}`, (x, y) => `${x} más ${y}`, ""], ["prod", "por", (a, b) => `${a} * ${b}`, (x, y) => `${x} por ${y}`, ""]];
    const comb = document.createElement("div"); comb.className = "xp-combinar"; comb.id = "xpComb"; comb.hidden = true;
    comb.innerHTML = '<span class="small"><b>Nueva serie con las elegidas</b></span><select id="xpCombA" aria-label="Primera serie"></select><select id="xpCombOp" aria-label="Operación">' + OPS.map(o => `<option value="${o[0]}">${o[1]}</option>`).join("") + '</select><select id="xpCombB" aria-label="Segunda serie"></select><button type="button" class="btn alt" id="xpCombOk">Crear y agregar</button><span class="small" id="xpCombMsg" role="status"></span>';
    ($("xpSel").parentElement.querySelector(".xpRealFila") || $("xpSel")).after(comb);
    A.xpPintarComb = () => {
      comb.hidden = sel.length < 2 || sel.length >= 8; if (comb.hidden) return;
      const firma = sel.join("|"), nuevo = comb.dataset.firma !== firma; comb.dataset.firma = firma;   // con otras series, vuelve a las dos primeras
      const op = (id, def) => { const el = $(id), v = !nuevo && sel.includes(el.value) ? el.value : def; el.innerHTML = sel.map(k => `<option value="${esc(k)}">${esc(S[k].n)}</option>`).join(""); el.value = v; };
      op("xpCombA", sel[0]); op("xpCombB", sel[1]);
      if ($("xpCombA").value === $("xpCombB").value) $("xpCombB").value = sel.find(k => k !== $("xpCombA").value);
    };
    $("xpCombOk").addEventListener("click", () => {
      const a = $("xpCombA").value, b = $("xpCombB").value, o = OPS.find(x => x[0] === $("xpCombOp").value), msg = $("xpCombMsg");
      if (!a || !b || a === b) { msg.textContent = "Elegí dos series distintas."; return; }
      const nombre = o[3](S[a].n, S[b].n), slug = "fx_" + (o[0] + "_" + a + "_" + b).toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40);
      let key = slug; for (let i = 2; S[key] && !(S[key].fx && S[key].formula === o[2](a, b)); i++) key = slug + "_" + i;
      try { const r = crearFormula({ key, nombre, expr: o[2](a, b), unidad: o[4], regla: "auto" });
        REG = regs(); fxLista(); if (!sel.includes(key)) sel = sel.concat(key).slice(0, 8);
        msg.textContent = "Creada: " + nombre + " (" + (S[key].u || "sin unidad") + (r.f === "T" ? ", trimestral" : ", mensual") + "). Queda en «Mis fórmulas»."; lista(); comparar();
      } catch (err) { msg.textContent = "No se pudo crear: " + err.message + "."; }
    });
    $("xpLimpiar").addEventListener("click", limpiarComparador);
    $("xpHist").addEventListener("change", () => { if (!$("xpHist").checked) Object.keys(S).forEach(A.quitarHistoria); comparar(); });
    $("xpTr").addEventListener("change", () => { const v = $("xpTr").value; if (v) sel.forEach(k => { trSel[k] = v; }); comparar(); });
    // v34.4 (Etapa 3): descontar la inflación queda a la vista. Pasa cada serie en pesos a su versión real (nivel → real,
    // variación interanual → interanual real) y la vuelve atrás al destildar; las que no son montos en pesos quedan como están.
    const aptaReal = k => S[k] && E.deflactable(S[k].u, S[k].n).ok;
    const pintarReal = () => { const c = $("xpReal"); if (!c) return; const ap = sel.filter(aptaReal); c.disabled = !ap.length; c.checked = ap.length > 0 && ap.every(k => /^real/.test(trDe(k)));   // real, realvi y realsa
      $("xpRealNota").textContent = !sel.length ? "Agregá una serie en pesos para usarlo." : !ap.length ? "Ninguna de las series elegidas es un monto en pesos: las tasas, los índices y los valores en dólares no se deflactan." : ap.length < sel.length ? "Se aplica a " + ap.length + " de " + sel.length + " series; las demás no son montos en pesos." : "Con el IPC del INDEC, en pesos del último mes con dato."; };
    $("xpReal").addEventListener("change", () => { const on = $("xpReal").checked;
      sel.filter(aptaReal).forEach(k => { const t = trDe(k); trSel[k] = on ? (t === "vi" || t === "realvi" ? "realvi" : t === "sa" || t === "realsa" ? "realsa" : "real") : (t === "realvi" ? "vi" : t === "real" ? "niv" : t === "realsa" ? "sa" : t); });
      $("xpTr").value = ""; comparar(); });
    A.xpPintarReal = pintarReal;
    $("xpSel").addEventListener("change", e => { const r = e.target.closest(".xr"); if (!r) return; const k = r.dataset.k;
      if (e.target.matches("[data-tr]")) { trSel[k] = e.target.value; $("xpTr").value = ""; } if (e.target.matches("[data-eje]")) ejeSel[k] = e.target.value; if (e.target.matches("[data-tipo]")) tipoSel[k] = e.target.value; comparar(); });
    $("xpTabs").addEventListener("click", e => { const b = e.target.closest("button[data-x]"); if (!b) return; $("xpTabs").querySelectorAll("button").forEach(x => { const on = x === b; x.setAttribute("aria-pressed", String(on)); $("xpV-" + x.dataset.x).hidden = !on; }); if (b.dataset.x === "gra") comparar(); });
    $("xpGuardar").addEventListener("click", () => { if ($("pjOpen")) $("pjOpen").click(); });
    $("xpXls").addEventListener("click", () => {
      const z = comparar(); if (!z || !E.libroXlsx) return;
      const x = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), col = n => { let s = ""; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
      const fila = (r, cs) => `<row r="${r}">` + cs.map((c, j) => c == null || c === "" ? "" : typeof c === "number" ? `<c r="${col(j)}${r}"><v>${c}</v></c>` : `<c r="${col(j)}${r}" t="inlineStr"><is><t>${x(c)}</t></is></c>`).join("") + "</row>";
      const L = [["ECONOMÍA Argentina · " + new Date().toISOString().slice(0, 10) + " · release " + ((window.ECO_META || {}).release || "")], ["Período"].concat(sel.map((k, j) => S[k].n + " · " + (TRN[z.trs[j]] || z.trs[j]) + " [" + unidadTr(k, z.trs[j]) + "]"))]
        .concat(z.I.map(i => [z.fq === "T" ? E.labQ(idx[i]) : E.lab(idx[i])].concat(z.M.map(a => a[i] == null ? null : +a[i].toPrecision(12)))));
      const hoja = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + L.map((r, i) => fila(i + 1, r)).join("") + "</sheetData></worksheet>";
      // hoja de metadatos (recomendación de la revisión 15): unidad, transformación, frecuencia, período, linaje, regla de agregación y release
      const lab2 = i => z.fq === "T" ? E.labQ(idx[i]) : E.lab(idx[i]), per = z.I.length ? lab2(z.I[0]) + " a " + lab2(z.I[z.I.length - 1]) : "";
      const MD = [["Clave", "Serie", "Unidad resultante", "Transformación", "Frecuencia", "Período", "Fuente", "Regla de agregación", "Fórmula", "Release"]].concat(sel.map((k, j) => { const r = reg().find(q => q.key === k) || {};
        return [k, S[k].n, unidadTr(k, z.trs[j]), TRN[z.trs[j]] || z.trs[j], z.fq === "T" ? "trimestral" : "mensual", per, fuenteDe(r), z.fq === "T" ? z.reglas[j] : "sin agregación", S[k].formula || "", (window.ECO_META || {}).release || ""]; })).concat([[], ["Especificación", JSON.stringify(z.spec)]]);
      const hojaMD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + MD.map((r, i) => fila(i + 1, r)).join("") + "</sheetData></worksheet>";
      const b = E.libroXlsx([["Datos", hoja], ["Metadatos", hojaMD]]), url = URL.createObjectURL(new Blob([b], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })), a = document.createElement("a");
      a.href = url; a.download = "series_" + sel.join("_").slice(0, 60) + ".xlsx"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
    });
    /* v44 · período: ventanas (1A a Máx) o «Personalizado», con Desde y Hasta. El motor ya filtra por spec.desde y spec.hasta; la
       especificación los lleva a Análisis, Informes y los proyectos guardados. */
    const rangoFila = document.createElement("div"); rangoFila.className = "xp-rango"; rangoFila.id = "xpRango"; rangoFila.hidden = true;
    rangoFila.innerHTML = '<label>Desde<select id="xpDesde"></select></label><label>Hasta<select id="xpHasta"></select></label><button type="button" class="btn" id="xpRangoOk">Aplicar</button><span class="small mute" id="xpRangoMsg" role="status"></span>';
    { const bp = document.createElement("button"); bp.dataset.r = "p"; bp.setAttribute("aria-pressed", "false"); bp.textContent = "Personalizado"; const h = $("xpHist") && $("xpHist").closest("label"); $("xpR").insertBefore(bp, h || null); $("xpR").after(rangoFila); }
    const mesesRango = () => { const fq = $("xpFq").value; return SR.idx.filter(t => fq !== "T" || t % 3 === 2); };
    const labR = t => $("xpFq").value === "T" ? E.labQ(t) : E.lab(t);
    function opcionesRango() {
      const L = mesesRango(), ops = L.map(t => `<option value="${t}">${esc(labR(t))}</option>`).join("");
      for (const [id, v, def] of [["xpDesde", desdeP, L[Math.max(0, L.length - 60)]], ["xpHasta", hastaP, L[L.length - 1]]]) { const el = $(id); el.innerHTML = ops; el.value = String(v != null ? (L.includes(v) ? v : L.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, L[0])) : def); }
    }
    function marcarRango(r) { $("xpR").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.r === String(r)))); }
    $("xpR").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.r === "p") { opcionesRango(); rangoFila.hidden = false; marcarRango("p"); $("xpRangoMsg").textContent = desdeP == null ? "Elegí el período y tocá Aplicar." : ""; $("xpDesde").focus(); return; }
      rango = +b.dataset.r; desdeP = hastaP = null; rangoFila.hidden = true; marcarRango(b.dataset.r); comparar();
    });
    $("xpRangoOk").addEventListener("click", () => {
      const d = +$("xpDesde").value, h = +$("xpHasta").value;
      if (!(d <= h)) { $("xpRangoMsg").textContent = "«Desde» tiene que ser anterior o igual a «Hasta»."; return; }
      // en trimestral, el período va del primer mes del trimestre «Desde» al último del trimestre «Hasta»
      desdeP = $("xpFq").value === "T" ? d - 2 : d; hastaP = h; rango = 0; $("xpRangoMsg").textContent = ""; marcarRango("p"); comparar();
    });
    $("xpFq").addEventListener("change", () => { if (!rangoFila.hidden) opcionesRango(); });
    $("xpCsv").addEventListener("click", exportarCSV); $("xpPng").addEventListener("click", exportarPNG); $("xpEco").addEventListener("click", aAnalisis);
    // Revisión 11, punto 112: las series del comparador, con su transformación, frecuencia y rango, pasan a un informe personalizado
    $("xpInf").addEventListener("click", () => { if (!sel.length || !A.prepararInforme) return; A.prepararInforme(espec()); });  // el AnalysisSpec completo (revisión 12, punto 123)
    function fxLista() { const L = lsGet(FXK, []); $("xpFxList").innerHTML = L.length ? L.map(f => `<li><b>${esc(f.nombre)}</b> = <code>${esc(f.expr)}</code> <span class="mute">(${esc(f.key)})</span></li>`).join("") : "<li class=\"mute\">Todavía no creaste series con fórmulas. Se guardan en este navegador.</li>"; }
    $("xpFxAdd").addEventListener("click", () => {
      const expr = $("xpFx").value.trim(), nombre = $("xpFxN").value.trim() || expr, msg = $("xpFxMsg");
      msg.hidden = false; msg.className = "msg";
      try {
        if (!expr) throw new Error("escribí una fórmula");
        const key = "fx_" + (nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "serie");
        const r = crearFormula({ key, nombre, expr, unidad: $("xpFxU").value.trim(), regla: $("xpFxR").value });
        msg.textContent = `Serie «${nombre}» creada (${key}): frecuencia ${r.f === "T" ? "trimestral" : "mensual"}, unidad ${S[key].u || "sin unidad"}, calculada con ${r.deps.join(", ") || "constantes"}${r.regla ? " (" + r.regla + ")" : ""}. Para pasar a trimestral: ${E.reglaAgreg(key, SR, CATP()).etiqueta}. ${(r.avisos || []).map(x => x.charAt(0).toUpperCase() + x.slice(1) + ". ").join("")}${r.invalidos ? r.invalidos + " períodos quedaron sin valor porque la operación no está definida ahí (logaritmo de un número no positivo, división por cero, potencia no real o desborde). " : ""}Ya está en el comparador, en el Observatorio y entre las variables de Econometría.`;
        if (r.invalidos || (r.avisos || []).length || S[key].agg === "sinregla") msg.className = "msg warn";
        REG = regs(); fxLista(); sel = sel.includes(key) ? sel : sel.concat(key).slice(0, 8); verFicha(key); comparar();
      } catch (err) { msg.className = "msg warn"; msg.textContent = "No se pudo crear: " + err.message + "."; }
    });
    fxLista();
    Object.assign(A.OBR, { cat: cdRun }); Object.assign(A.OBB, { cat: "obsCat" });
  };

  /* ======================================================================================================================
     variables · Crear variables y «Mis variables» · antes variables_ui.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.variables = function () {
    (function(root){
    "use strict";
    const V=root.ECO_VARIABLES,N=root.ECO_NATIVO;
    const $=id=>document.getElementById("var"+id);
    const el=(tag,text,css)=>{
     const d=document.createElement(tag);if(text!=null)d.textContent=text;if(css)d.className=css;return d;
    };
    const opciones=(s,a)=>{s.replaceChildren();for(const [id,t] of Object.entries(a))s.add(new Option(t,id));};
    const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
    const digest=x=>sha(new TextEncoder().encode(JSON.stringify(x)));
    const proyectos="ecoarg.proyectos.temporales.v1";
    let ctx,calculo=0;
    function mensaje(t){$("Estado").textContent=t;}
    function guardarFila(row,e,destino,button){
     const box=el("div"),line=el("div",null,"freqFila"),name=el("input"),info=el("span");
     const abrir=button("Guardar con esta regla",()=>{
      line.hidden=!line.hidden;abrir.setAttribute("aria-expanded",String(!line.hidden));
      if(!line.hidden)name.focus();
     });
     line.hidden=true;abrir.setAttribute("aria-expanded","false");box.append(abrir);
     name.setAttribute("aria-label","Nombre de la copia");name.maxLength=120;name.value=(e.origen.meta.titulo||e.origen.meta.id).slice(0,120);
     info.setAttribute("role","status");
     line.append(name,button("Guardar en mis variables",async()=>{
      try{
       if(e.ajustada)throw Error("Los ajustes con auxiliares se conservan al guardar el proyecto MCO.");
       const z=await ctx.api.registrarDerivada(V.preparar(e.origen,name.value,destino(),e.regla,e.tr));
       info.textContent="Guardada · "+z.meta.titulo;await listar();
      }catch(err){info.textContent=err.message;}
     }));
     box.append(line,info);row.append(box);
    }
    async function cargarLaboral(spec){
     const {A}=ctx;
     return V.asalariados(root.EPH_SERIES.q,async t=>{
      mensaje("Leyendo EPH · "+t+" …");
      if(!A.MQ.includes(t))return A.cargarEPHVerificada(t);
      const path="microdatos/eph_"+t+".js",hash=root.ECO_MANIF.archivos[path];
      if(!hash)throw Error("Falta huella de la base "+t);
      const r=await fetch(path+"?v="+hash.slice(0,16));
      if(!r.ok)throw Error("No se pudo cargar "+t);
      const bytes=await r.arrayBuffer();
      if(await sha(bytes)!==hash)throw Error("La base "+t+" no coincide con esta versión. Recargá la página.");
      const body=new TextDecoder().decode(bytes),pos=body.indexOf("]=");
      if(pos<0||!body.slice(0,pos).includes(t))throw Error("Formato de base incompatible en "+t);
      return {base:JSON.parse(body.slice(pos+2).trim().replace(/;$/,"")),vintage:root.ECO_MANIF.id,sha256:hash};
     },spec);
    }
    const itcrm=async()=>{
     const z=await ctx.api.canonica("116.3_TCRMA_0_M_36");
     if(!z?.meta.canonico||z.meta.clave_original!=="itcrm")throw Error("La historia del ITCRM no está verificada en esta edición.");
     return {...z,meta:{...z.meta,fuente:"BCRA · ITCRM armonizado"}};
    };
    const receta=async(z,t,f,r,tr)=>ctx.api.registrarDerivada(V.preparar(z,t,f,r,tr));
    async function calcular(){
     const tipo=$("Tipo").value,titulo=$("Nombre").value,tr=$("Tr").value,T="R/P3M";
     if(tipo==="dummy")return receta(V.dummy($("Inicio").value,$("Fin").value,$("Evento").value),titulo,T,"","niv");
     if(tipo==="laboral")return receta(await cargarLaboral({comun:$("Cobertura").value==="comun",tasa:$("Medida").value==="tasa"}),titulo,T,"",tr);
     if(tipo==="itcrm")return receta(await itcrm(),titulo,T,"media",tr);
     if(tipo==="formula"){
      const s=V.formula(ctx.A.SR,$("Expresion").value,root.ECO_MANIF.id,root.ECO);
      return receta(s,titulo,s.meta.frecuencia,"",tr);
     }
     const f=$("Archivo").files[0],unidad=$("Unidad").value.trim(),fq=$("Frecuencia").value,dec=$("Decimal").value;
     if(!f||f.size>8*1024*1024||!unidad)throw Error("Elegí un CSV de hasta 8 MiB e indicá su unidad.");
     const bytes=await f.arrayBuffer(),datos=root.ECO.parseCSV(new TextDecoder().decode(bytes),{dec});
     return receta(V.csv(datos,f.name,await sha(bytes),fq,unidad),titulo,fq,"",tr);
    }
    async function renovar(z){
     const m=z.meta,d=m.derivacion,u=m.uso,id=m.registro.id_origen;
     let fuente;
     if(d?.tipo==="asalariados")fuente=await cargarLaboral(d.especificacion);
     else if(d?.tipo==="formula"){
      fuente=V.formula(ctx.A.SR,d.especificacion.clave,root.ECO_MANIF.id,root.ECO);
      if(fuente.meta.derivacion.definicion!==d.definicion)throw Error("Cambió la fórmula. Guardala por separado.");
     }else fuente=id==="116.3_TCRMA_0_M_36"?await itcrm():await ctx.api.serieUniversal(id);
     if(fuente.meta.frecuencia!==m.frecuencia||fuente.meta.unidad!==m.unidad)throw Error("Cambió la unidad o frecuencia. Revisá la definición.");
     const copia=await receta(fuente,m.titulo,u.destino,u.regla,u.tr);
     mensaje(copia.meta.id===m.id?"La edición ya estaba guardada.":"Nueva versión guardada. La anterior sigue disponible.");
    }
    async function ejemplo(){
     if(ctx.comparador.haySeries()&&!confirm("¿Reemplazar la selección del gráfico por el ejemplo? Se conservan las variables guardadas."))return;
     const T="R/P3M",q=root.EPH_SERIES.q;
     const [base,x]=await Promise.all([cargarLaboral({}),itcrm()]);
     const y=await receta(base,"Asalariados EPH",T,"","vi");
     const cambio=await receta(x,"ITCRM trimestral",T,"media","vi");
     const d=await receta(V.dummy(q[0],q.at(-1),"2020T2"),"Dummy 2020T2",T,"","niv");
     ctx.comparador.desdeModelo([y,cambio,d].map(V.aplicar),"","");
     mensaje("Ejemplo listo. Las dos variaciones interanuales y la dummy se pueden buscar por nombre. Revisá el gráfico y elegí Preparar MCO.");
    }
    function leerProyectos(){
     const a=JSON.parse(localStorage.getItem(proyectos)||"[]");
     if(!Array.isArray(a)||a.some(x=>!x?.datos||typeof x.huella!=="string"))throw Error("No se pudo leer la lista de proyectos locales.");
     return a;
    }
    async function listar(){
     const seq=++calculo,{api,button,comparador}=ctx,{series,problema}=await api.estadoDerivadas();
     if(seq!==calculo)return;
     const host=$("Lista"),pr=$("Proyectos");
     host.replaceChildren();pr.replaceChildren();
     $("Contador").textContent=series.length+" guardadas";
     if(problema)host.append(el("p",problema+" Podés revisar las copias en Econometría."));
     for(const z of series){
      const m=z.meta,u=m.uso,d=m.derivacion;
      const row=el("div",null,"freqFila"),desc=el("div",null,"freqAncho");
      desc.append(el("b",m.titulo),el("div",[root.ECO_COMPARADOR.nombre(u?.destino||m.frecuencia),u?.regla,root.ECO_COMPARADOR.transformaciones[u?.tr||"niv"],m.fin,"Versión "+m.id.slice(9,17)].filter(Boolean).join(" · "),"small"));
      if(d?.definicion)desc.append(el("div",d.definicion,"small"));
      row.append(desc,button("Comparar",()=>comparador.agregar(z)));
      if(u&&!["dummy","csv"].includes(d?.tipo))row.append(button("Actualizar",()=>operar(()=>renovar(z))));
      row.append(button("Eliminar",async()=>{
       if(!confirm("¿Quitar esta edición de tus variables? Los proyectos guardados conservan su copia."))return;
       try{api.eliminarDerivada(m.id);await listar();}catch(e){mensaje(e.message);}
      }));
      host.append(row);
     }
     try{
      const list=leerProyectos();
      pr.append(el("b","Proyectos locales de MCO"));
      if(!list.length)pr.append(el("p","Los proyectos que guardes desde una estimación MCO aparecen aquí."));
      for(const {datos,huella} of list){
       const row=el("div",null,"freqFila"),fechas=datos.fit?.fechas;
       row.append(el("span",[datos.nombre||"Proyecto sin nombre",Array.isArray(fechas)?fechas.length+" filas":null,huella.slice(0,8)].filter(Boolean).join(" · "),"freqAncho"),
        button("Reabrir proyecto",()=>operar(async()=>{
         const anterior=" Se conservó el análisis actual.";
         if(await digest(datos)!==huella)throw Error("Proyecto alterado."+anterior);
         const {vars,op,fit}=datos,coeficientes=fit?.resultado?.b;
         if(!Array.isArray(vars)||vars.length<2||!vars.every(v=>typeof v?.s?.meta?.titulo==="string")||
            !op||!Array.isArray(fit?.fechas)||!Array.isArray(coeficientes)||!coeficientes.every(Number.isFinite))
          throw Error("Proyecto incompatible o con variables faltantes."+anterior);
         let replay;
         try{replay=N.estimar(root.ECO,vars.map(v=>v.s),vars.map(v=>v.tr),op);}
         catch(e){throw Error("No se pudo reestimar el proyecto. "+e.message+anterior);}
         if(JSON.stringify(replay.fechas)!==JSON.stringify(fit.fechas)||replay.resultado.b.length!==coeficientes.length||replay.resultado.b.some((x,i)=>Math.abs(x-coeficientes[i])>1e-9))
          throw Error("Los datos o el motor cambiaron."+anterior);
         ctx.abrir(vars,op,replay.fechas);
         mensaje("Proyecto abierto con sus datos originales.");
        },error=>{
         mensaje(error);
         $("Estado").focus();
        })),
        button("Quitar proyecto",async()=>{
         if(!confirm("¿Eliminar el proyecto guardado de este navegador?"))return;
         try{localStorage.setItem(proyectos,JSON.stringify(leerProyectos().filter(x=>x.huella!==huella)));await listar();}catch(e){mensaje(e.message);}
        }));
       pr.append(row);
      }
     }catch(e){pr.append(el("p",e.message));}
     root.dispatchEvent(new Event("ecoarg-registro"));
    }
    let trabajando=false;
    async function operar(fn,mostrarError=mensaje){
     if(trabajando)return;
     trabajando=true;
     const controles=[...$("Panel").querySelectorAll("button,input,select")].filter(e=>!e.disabled);
     controles.forEach(e=>e.disabled=true);
     try{mensaje("Preparando…");await fn();}catch(e){mostrarError(e.message);}
     finally{trabajando=false;controles.forEach(e=>e.disabled=false);await listar();}
    }
    function montar(config){
     ctx=config;const C=root.ECO_COMPARADOR;
     $("ProyectosAbrir").onclick=()=>{
      $("Panel").open=true;
      ctx.comparador.abrirPanel($("Proyectos"));
     };
     const q=root.EPH_SERIES.q;
     $("Inicio").value=q[0];$("Fin").value=q.at(-1);
     opciones($("Frecuencia"),C.frecuencias);
     opciones($("Tr"),{niv:"Niveles",vi:"Variación interanual (%)",vp:"Variación por período (%)",dif:"Diferencia",log:"Logaritmo"});
     function sugerir(){
      const k=$("Tipo").value;
      for(const c of ["Dummy","Itcrm","Laboral","Csv","Formula"])$(c).hidden=c.toLowerCase()!==k;
      $("TrLabel").hidden=k==="dummy";$("Tr").value=["laboral","itcrm"].includes(k)?"vi":"niv";
      const formulas=Object.entries(ctx.A.SR.S).filter(([,s])=>s.fx);
      if(k==="formula")opciones($("Expresion"),Object.fromEntries(formulas.map(([id,s])=>[id,s.n])));
      $("Nombre").value={dummy:"Dummy "+$("Evento").value,itcrm:"ITCRM trimestral",laboral:($("Medida").value==="tasa"?"Tasa de asalarización":"Asalariados EPH")+($("Cobertura").value==="comun"?" · cobertura común":""),csv:"",formula:formulas[0]?.[1].n||""}[k];
     }
     $("Tipo").onchange=sugerir;
     $("Medida").onchange=$("Cobertura").onchange=()=>{const tr=$("Tr").value;sugerir();$("Tr").value=tr;};
     $("Evento").onchange=()=>{if($("Nombre").value.startsWith("Dummy "))$("Nombre").value="Dummy "+$("Evento").value;};
     $("Expresion").onchange=()=>{$("Nombre").value=ctx.A.SR.S[$("Expresion").value].n;};
     $("Panel").addEventListener("toggle",()=>{if($("Panel").open)listar();});
     $("Guardar").onclick=()=>operar(async()=>{const z=await calcular();mensaje("Guardada · "+z.meta.titulo+". Buscala por nombre o elegí Comparar.");});
     $("Ejemplo").onclick=()=>operar(ejemplo);
     root.addEventListener("storage",()=>listar());
     sugerir();listar();
    }
    function resultado({out,vars,op,fit,button,line}){
     const C=root.ECO_COMPARADOR;
     const cols=vars.map(v=>{
      const c=v.s.meta.conversion;
      return {origen:v.origen||v.s,tr:v.tr,regla:c&&!c.indicadores?c.regla:"",ajustada:c?.indicadores?v.s:null};
     });
     const fq=vars[0].s.meta.frecuencia;
     // El comparador no convierte series diarias a una grilla diaria.
     if(!C.frecuencias[fq]||cols.some(c=>c.origen.meta.conversion)){
      line(out,"Proyecto","Para guardar el recorrido completo usá series mensuales, trimestrales, semestrales o anuales desde el comparador.");
      return;
     }
     let informe;
     try{
      informe=C.comparar(cols,{frecuencia:fq,desde:op.desde,hasta:op.hasta}).informe;
      if(JSON.stringify(informe.comunes)!==JSON.stringify(fit.fechas))throw Error("Fechas de gráfico y estimación distintas.");
      const valores=vars.map(v=>new Map(N.transformar(v.s,v.tr)));
      const calendario=new Set(fit.fechas);
      const filas=[],exclusiones=[];
      informe.fechas.forEach((f,i)=>{
       if(!calendario.has(f)){
        exclusiones.push({fecha:f,faltantes:informe.series.filter(s=>s.valores[i]===null).map(s=>s.titulo)});return;
       }
       const fila=valores.map(m=>m.get(f));
       if(fila.some((x,j)=>x!==informe.series[j].valores[i]))throw Error("Revisá la escala y la base del gráfico.");
       filas.push(fila);
      });
      const datosY=vars[0].s.observaciones;
      for(const [fecha] of datosY){
       if(op.desde&&fecha<op.desde||op.hasta&&fecha>op.hasta||fecha>=informe.desde&&fecha<=informe.hasta)continue;
       exclusiones.push({fecha,faltantes:vars.filter((v,i)=>valores[i].get(fecha)==null).map(v=>v.s.meta.titulo)});
      }
      exclusiones.sort((a,b)=>a.fecha.localeCompare(b.fecha));
      fit.muestra={filas,exclusiones,detalle:informe};
      fit.opciones=op;
      for(const alerta of informe.advertencias)line(out,"Muestra",alerta);
      for(const [j,col] of informe.series.entries()){
       line(out,j?"X"+j:"Y",[col.titulo,C.transformaciones[col.transformacion],col.regla&&col.regla!=="nativa"?col.regla:null,col.unidad].filter(Boolean).join(" · "));
      }
      const tabla=el("details"),scroll=el("div",null,"scroll"),t=el("table");
      tabla.append(el("summary","Ver las "+filas.length+" filas del modelo y las exclusiones"));
      t.id="masivoMuestra";t.setAttribute("aria-label","Observaciones usadas en MCO");
      const head=t.createTHead().insertRow();
      for(const s of ["Fecha",...informe.series.map(z=>z.titulo+" · "+z.unidad)])head.append(el("th",s));
      const body=t.createTBody();
      for(const [i,r] of filas.slice(0,500).entries()){
       const row=body.insertRow();for(const x of [fit.fechas[i],...r])row.insertCell().textContent=String(x);
      }
      scroll.append(t);tabla.append(scroll);
      if(filas.length>500)tabla.append(el("p","Vista de las primeras 500 filas. El CSV contiene la muestra completa."));
      for(const e of exclusiones)line(tabla,e.fecha,"Sin dato o base válida en "+e.faltantes.join(", "));
      out.append(tabla);
     }catch(e){line(out,"Detalle no disponible",e.message);return;}
     const guardar=button("Guardar proyecto MCO",async()=>{
      try{
       const nombre=input.value.trim();if(!nombre)throw Error("Ingresá un nombre para el proyecto.");
       const datos=JSON.parse(JSON.stringify({nombre,vars,fit,op})),huella=await digest(datos);
       const list=leerProyectos();
       if(!list.some(x=>x.huella===huella))localStorage.setItem(proyectos,JSON.stringify([...list,{huella,datos}]));
       info.textContent="Proyecto guardado · "+huella.slice(0,8)+". Reabrilo en Mis variables y proyectos.";await listar();
      }catch(e){info.textContent="No se guardó el proyecto. "+e.message;}
     });
     const input=el("input"),info=el("p");
     info.setAttribute("role","status");info.id="varProyectoEstado";
     input.id="varProyectoNombre";input.setAttribute("aria-label","Nombre del proyecto MCO");input.maxLength=100;input.value="MCO · "+vars[0].s.meta.titulo.slice(0,80);
     out.append(button("Exportar muestra CSV",()=>{
      const url=URL.createObjectURL(new Blob(["\ufeff",C.csv(informe,true)],{type:"text/csv;charset=utf-8"}));
      const link=el("a");link.download="muestra_mco.csv";link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
     }),input,guardar,info,el("p","El proyecto se guarda solo en este navegador e incluye los valores y las fuentes de las variables usadas.","small"));
    }
    root.ECO_VARIABLES_UI={montar,resultado,guardarFila};
    })(window);
  };

  /* ======================================================================================================================
     frecuencias · comparar series de distintas frecuencias · antes comparador_ui.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.frecuencias = function () {
    /* Comparaciones locales. El catálogo sólo se consulta al buscar. */
    (function(root){
    "use strict";
    const C=root.ECO_COMPARADOR, N=root.ECO_NATIVO, V=root.ECO_VARIABLES;
    const $=key=>document.getElementById("freq"+key);
    const num=x=>x===null?"Sin dato":x.toLocaleString("es-AR",{maximumSignificantDigits:8});
    const el=(tipo,texto,clase)=>{
     const z=document.createElement(tipo);
     if(texto!=null)z.textContent=texto;
     if(clase)z.className=clase;
     return z;
    };
    const opciones=(control,items)=>{
     for(const [key,label] of Object.entries(items))control.add(new Option(label,key));
    };
    function montar({A,api,button,auxiliares,descargarJSON,hayModelo,cargarModelo}){
     const panel=$("Panel"),q=$("Buscar"),filtro=$("Origen"),busqueda=$("BusquedaEstado"),lista=$("Resultados");
     const historia=$("Historia"),conApi=$("Api");
     const fq=$("Destino"),tr=$("Escala"),desde=$("Desde"),hasta=$("Hasta"),seleccion=$("Series"),estado=$("Estado");
     const resultado=$("Salida"),tabla=$("Tabla"),abrirModelo=$("Modelo");
     const colores=["#005872","#AC5434","#15704E","#C68113","#83449D","#B4610C","#617183"];  // v48: paleta del catálogo de gráficos
     const rol=i=>i?"X"+i:"Y";
     let entradas=[],vista=null,ticket=0,timer,carga=0;
     opciones(fq,C.frecuencias);opciones(filtro,C.frecuencias);opciones(tr,C.transformaciones);tr.add(new Option("Individual por serie","individual"));
     const inicial="Buscá por nombre o código, filtrá por frecuencia o probá el ejemplo.";
     busqueda.textContent=inicial;
     function verPanel(objetivo=panel.querySelector("summary")){
      const enfocar=()=>requestAnimationFrame(()=>{
       if(!panel.getClientRects().length)return;
       A.CH.freqGrafico?.resize();
       const destino=objetivo===panel.querySelector("summary")?panel:objetivo;
       destino.scrollIntoView({block:"start"});
       objetivo.focus({preventScroll:true});
      });
      panel.open=true;
      // v44: Datos tiene pestañas; el comparador de frecuencias y «Mis variables» tienen la suya
      const pestana=objetivo&&objetivo.closest&&objetivo.closest("#varPanel")?"variables":"frecuencias",destino="#observatorio/cat/"+pestana;
      if(location.hash!==destino){
       root.addEventListener("hashchange",()=>setTimeout(enfocar,40),{once:true});
       location.hash=destino;
      }else{
       if(document.getElementById("obsCat").hidden)document.querySelector('#obsSub [data-v="cat"]')?.click();
       A.datosPestana?.(pestana);
       enfocar();
      }
     }
     function cerrarBusqueda(vaciar=false){
      clearTimeout(timer);ticket++;$("Menu").hidden=true;
      lista.replaceChildren();$("Paginador").replaceChildren();
      if(vaciar){q.value="";filtro.value="";}
      busqueda.textContent=inicial;
     }
     function pagina(host,pag,n,limite,fn){
      const paginas=Math.ceil(n/limite);
      host.replaceChildren();
      if(paginas<2)return;
      const ant=button("Anterior",()=>fn(pag-1)),sig=button("Siguiente",()=>fn(pag+1));
      ant.disabled=pag===0;sig.disabled=pag+1>=paginas;
      host.append(ant,el("span",(pag+1)+" de "+paginas),sig);
     }
     async function buscar(pag=0){
      const seq=++ticket,limite=10;
      if(!q.value.trim()&&!filtro.value&&!historia.checked&&!conApi.checked){cerrarBusqueda();return;}
      busqueda.textContent="Buscando…";
      try{
       const r=await api.buscarUniversal(q.value.trim(),{origen:historia.checked?"historia":conApi.checked?"api":"",frecuencia:filtro.value,offset:pag*limite,limit:limite});
       if(seq!==ticket)return;
       lista.replaceChildren();$("Menu").hidden=r.total===0;
       busqueda.textContent=r.total?r.total.toLocaleString("es-AR")+" coincidencias. Usá las flechas para recorrerlas y Enter para elegir.":"Sin coincidencias. Probá otro nombre o frecuencia.";
       for(const m of r.items){
        const b=button(m.titulo||m.id,async()=>{
         if(seq!==ticket)return;
         const turno=++carga;
         b.disabled=true;busqueda.textContent="Leyendo "+m.id+"…";
         try{
          const s=await api.serieUniversal(m.id);
          if(seq!==ticket||turno!==carga)return;
          incluir(s);cerrarBusqueda(true);q.focus({preventScroll:true});
         }catch(e){if(seq===ticket&&turno===carga)busqueda.textContent=e.message;}
         finally{b.disabled=false;}
        });
        b.append(el("span",[C.nombre(m.frecuencia),m.origen,m.id,m.unidad,m.inicio,m.fin].filter(Boolean).join(" · "),"small"));
        if(m.perfil){
         const p=m.perfil;
         b.append(el("span",[p.tema,p.prioridad,p.naturaleza,p.calidad,p.grupo_candidato?"Coincidencia en revisión · "+p.grupo_candidato:""].filter(Boolean).join(" · "),"small"));
        }
        if(m.uso)b.append(el("span","Guardada · "+C.nombre(m.uso.destino)+" · "+C.transformaciones[m.uso.tr],"small"));
        root.ECO_VIGENCIA.aviso(b,m);
        lista.append(b);
       }
       lista.scrollTop=0;pagina($("Paginador"),pag,r.total,limite,buscar);
       if(pag)lista.firstElementChild?.focus();
      }catch(e){if(seq===ticket){cerrarBusqueda();busqueda.textContent=e.message;}}
     }
     q.addEventListener("input",()=>{cerrarBusqueda();timer=setTimeout(()=>buscar(),180)});
     historia.onchange=conApi.onchange=filtro.onchange=e=>{
      if(e.target===historia&&historia.checked)conApi.checked=false;
      if(e.target===conApi&&conApi.checked)historia.checked=false;
      cerrarBusqueda();buscar();
     };
     panel.addEventListener("keydown",e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.target!==q&&!lista.contains(e.target))return;
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();cerrarBusqueda(true);q.focus();return;}
      if(!["ArrowDown","ArrowUp"].includes(e.key)||!lista.childElementCount)return;
      e.preventDefault();e.stopPropagation();
      const i=[...lista.children].indexOf(e.target),step=e.key==="ArrowDown"?1:-1;
      if(i===0&&step<0)q.focus();
      else lista.children[i<0?(step>0?0:lista.children.length-1):Math.min(i+step,lista.children.length-1)].focus();
     });
     function armar(origen,s,destino=fq.value){
      N.preparar(origen);
      if(origen.meta.conversion)throw Error("Volvé a seleccionar la serie de origen.");
      const c=s?.meta.conversion,aplica=c?.hasta===destino;
      return {origen,regla:aplica&&!c.indicadores?c.regla:"",ajustada:aplica&&c.indicadores?s:null};
     }
     function incluir(origen,s){
      const uso=origen.meta.uso;
      if(uso)s=V.aplicar(origen).s;
      s??=origen;
      const identidad=x=>x.meta.id.replace(/^historia:/,"original:").replace(/^api:/,"");
      const index=entradas.findIndex(v=>identidad(v.origen)===identidad(origen));
      if(index!==-1)throw Error("Esta serie ya figura como "+rol(index)+".");
      if(entradas.length>=7)throw Error("Ya elegiste siete series. Quitá una para seguir.");
      if(!entradas.length)fq.value=C.frecuencias[s.meta.frecuencia]?s.meta.frecuencia:"R/P1M";
      const e=armar(origen,s);
      const previa=tr.value==="individual"?"niv":tr.value;
      e.tr=uso?.tr||previa;
      entradas.push(e);sincronizar();pintar();
     }
     function agregar(origen,s=origen){
      cerrarBusqueda(true);verPanel();
      try{incluir(origen,s);}catch(e){busqueda.textContent=e.message;}
     }
     function sincronizar(){
      tr.value=entradas.every(e=>(e.tr||"niv")===(entradas[0]?.tr||"niv"))?entradas[0]?.tr||"niv":"individual";
     }
     function invalidarRestauracion(mensaje){
      carga++;
      cerrarBusqueda(true);
      entradas=[];
      desde.value=hasta.value="";
      sincronizar();
      pintar();
      busqueda.textContent=mensaje;
     }
     function desdeModelo(vars,d,h,{abrir=true,muestra=null}={}){
      carga++;
      cerrarBusqueda(true);
      try{
       if(vars.length<2)throw Error("Elegí al menos dos series en Econometría para compararlas.");
       const frecuencia=vars[0].s.meta.frecuencia;
       if(!C.frecuencias[frecuencia])throw Error("El comparador admite frecuencias mensuales, trimestrales, semestrales y anuales.");
       if(vars.some(z=>z.s.meta.frecuencia!==frecuencia))throw Error("Elegí la misma frecuencia para todas las series en Econometría.");
       const lista=vars.map(z=>({...armar(z.origen||z.s,z.s,frecuencia),tr:z.tr||"niv"}));
       const comparacion=C.comparar(lista,{frecuencia,desde:d,hasta:h});
       const {base_comun,comunes}=comparacion.informe;
       const cambioBase=vars.some(z=>z.tr==="b100"&&z.s.meta.base_comparacion&&z.s.meta.base_comparacion!==base_comun);
       if(muestra&&(cambioBase||comunes.length!==muestra.length||comunes.some((f,i)=>f!==muestra[i])))
        throw Error("La comparación tiene otra base 100 o muestra efectiva.");
       fq.value=frecuencia;desde.value=d;hasta.value=h;entradas=lista;sincronizar();pintar(null,comparacion);
       if(!vista)throw Error(estado.textContent||"No se pudo preparar la comparación.");
       if(abrir)verPanel();
       busqueda.textContent=cambioBase
        ?"El intervalo cambió la base 100 a "+base_comun+". Prepará MCO desde esta comparación para estimar con esa base."
        :"Comparación del modelo. Se conservan las transformaciones y el intervalo.";
       return true;
      }catch(e){
       if(muestra)throw Error("No se pudo restaurar la comparación del proyecto. "+e.message+" Se conservó el análisis actual.");
       invalidarRestauracion(e.message);
       if(abrir)verPanel();
       return false;
      }
     }
     $("Ejemplo").onclick=async()=>{
      const boton=$("Ejemplo"),turno=++carga;
      cerrarBusqueda(true);boton.disabled=true;busqueda.textContent="Cargando ingresos de ocupados e IPC…";
      try{
       const [y,x]=await Promise.all(["eph:y_oc:total","original:ipc"].map(id=>api.serieUniversal(id)));
       if(turno!==carga||entradas.length)return;
       fq.value="R/P3M";tr.value="b100";
       entradas=[{...armar(y,y),tr:"b100"},{...armar(x,x),tr:"b100",regla:"media"}];pintar();
       busqueda.textContent="Ingreso medio nominal de ocupados en aglomerados EPH e IPC nacional. El IPC usa tres niveles mensuales completos por trimestre.";
      }catch(e){if(turno===carga)busqueda.textContent=e.message;}
      finally{boton.disabled=false;}
     };
     function pintar(foco,comparacion){
      seleccion.replaceChildren();
      const n=entradas.length;
      $("Config").hidden=!n;$("Ejemplo").hidden=!!n;
      $("Contador").textContent=n?n+" de 7 · "+C.nombre(fq.value):"Mensual · Trimestral · Semestral · Anual";
      entradas.forEach((e,i)=>{
       const m=e.origen.meta,alias=rol(i),row=el("div",null,"freqSerie"),line=el("div",null,"freqFila");
       const info=el("div",null,"freqAncho");
       row.setAttribute("role","group");row.setAttribute("aria-label","Serie "+alias);
       info.append(el("b",alias+" · "+(m.titulo||m.id)),el("div",[m.registro?"Versión "+m.id.slice(9,17):m.id,C.nombre(m.frecuencia),m.unidad,m.inicio,m.fin].filter(Boolean).join(" · "),"small mute"));
       if(m.cuentas_nacionales){
        info.append(el("div",[m.fuente,m.cuentas_nacionales.variante,m.cuentas_nacionales.ajuste].join(" · "),"small"));
        info.append(button("Ver ficha y gráfico",()=>A.masivo.abrir(m.id)));
       }
       root.ECO_VIGENCIA.aviso(info,m,api.cobertura(m.id));
       line.append(info);row.append(line);
       const dummy=m.derivacion?.tipo==="dummy";
       const opcionesRegla=dummy?[]:N.reglas(m.frecuencia,fq.value,m);
       const escala=el("select"),lab=el("label","Escala de "+alias);
       opciones(escala,dummy?{niv:"Niveles · dummy"}:C.transformaciones);
       escala.id="freqTr"+i;escala.value=e.tr||"niv";escala.disabled=dummy;
       escala.onchange=()=>{e.tr=escala.value;sincronizar();calcular();};
       lab.append(escala);line.append(lab);
       if(opcionesRegla.length){
        const label=el("label","Regla de "+alias,"freqMetodo"),regla=el("select");
        regla.setAttribute("aria-label","Regla de "+alias);regla.id="freqRegla"+i;
        regla.add(new Option("Elegí una regla",""));
        for(const [key,desc] of opcionesRegla)regla.add(new Option(desc,key));
        if(e.ajustada)regla.add(new Option("Ajuste con indicador aplicado","aux"));
        regla.value=e.ajustada?"aux":e.regla;
        regla.onchange=()=>{
         e.regla=regla.value;e.ajustada=null;
         pintar("freqRegla"+i);
        };
        label.append(regla);line.append(label);
        if(opcionesRegla.some(([k])=>k==="reparto_uniforme")&&!m.revision_frecuencia){
         auxiliares({row,origin:e.origen,fq:{value:fq.value},role:"serie "+alias,serie:e.ajustada,
          aplicar:s=>{e.regla="";e.ajustada=s;pintar("freqRegla"+i);}});
        }
        if(e.ajustada){
         const c=e.ajustada.meta.conversion;
         row.append(el("p",c.regla+" · "+c.indicadores.map(x=>x.id).join(", ")+" · Error de restricción "+c.error_restriccion.toExponential(2),"small"));
        }
       }else line.append(el("span","Sin conversión","small mute"));
       if(i)line.append(button("Hacer Y",()=>{entradas.splice(i,1);entradas.unshift(e);pintar("freqDestino");}));
       const quitar=button("Quitar",()=>{entradas.splice(i,1);sincronizar();if(!entradas.length)limpiar();else pintar("freqDestino");});
       quitar.setAttribute("aria-label","Quitar serie "+alias);line.append(quitar);if(!m.registro)root.ECO_VARIABLES_UI?.guardarFila(row,e,()=>fq.value,button);
       seleccion.append(row);
      });
      calcular(comparacion);
      if(foco)document.getElementById(foco)?.focus({preventScroll:true});
     }
     function limpiar(){
      carga++;cerrarBusqueda(true);historia.checked=conApi.checked=false;entradas=[];desde.value=hasta.value="";tr.value="niv";fq.value="R/P1M";pintar();q.focus();
     }
     $("Reset").onclick=limpiar;
     fq.onchange=()=>{for(const e of entradas){e.regla="";e.ajustada=null;}pintar();};
     tr.onchange=()=>{
      if(tr.value!=="individual"){
       for(const e of entradas)e.tr=e.origen.meta.derivacion?.tipo==="dummy"?"niv":tr.value;
       sincronizar();
      }
      pintar("freqEscala");
     };
     for(const fecha of [desde,hasta])fecha.oninput=()=>calcular();
     function borrar(){
      if(A.CH.freqGrafico){A.CH.freqGrafico.destroy();delete A.CH.freqGrafico;}
      vista=null;resultado.hidden=true;
      $("Alertas").replaceChildren();$("Leyenda").replaceChildren();tabla.replaceChildren();$("PagTabla").replaceChildren();
     }
     function etiquetaModelo(){
      abrirModelo.textContent=hayModelo()?"Reemplazar modelo con esta comparación":"Preparar MCO";
     }
     function calcular(comparacion){
      borrar();
      if(!entradas.length){estado.textContent="";return;}
      if(entradas.length<2){estado.textContent="Agregá otra serie para comparar.";return;}
      if(entradas.some(e=>e.origen.meta.derivacion?.tipo==="dummy"&&fq.value!==e.origen.meta.frecuencia)){
       estado.textContent="La dummy puntual requiere el calendario trimestral. Cambiá la frecuencia común o quitá la dummy.";return;
      }
      try{
       if(!desde.validity.valid||!hasta.validity.valid)throw Error("Revisá las fechas del intervalo.");
       const r=comparacion||C.comparar(entradas,{frecuencia:fq.value,tr:tr.value==="individual"?"niv":tr.value,desde:desde.value,hasta:hasta.value});
       const m=r.informe;
       estado.textContent=m.comunes.length+" de "+m.fechas.length+" períodos con datos simultáneos · "+m.desde+" a "+m.hasta+(m.base_comun?" · Base 100 en "+m.base_comun:"");
       for(const t of m.advertencias)$("Alertas").append(el("p",t));
       resultado.hidden=false;
       const esDummy=s=>s.derivacion?.tipo==="dummy";
       const continuas=m.series.filter(s=>!esDummy(s)),bandas=continuas.length>0&&continuas.length<m.series.length;
       const datasets=m.series.map((s,i)=>{
        const estimada=s.naturaleza==="estimado",color=colores[i];
        const legend=el("div"),mark=el("i");
        mark.style.borderTop="3px "+(estimada?"dashed":"solid")+" "+color;
        const simple=N.reglas(s.frecuencia_origen,m.frecuencia).find(([key])=>key===s.regla);
        const desc=bandas&&esDummy(s)?"Franja en el trimestre marcado":simple?simple[1]:estimada?"Estimada · "+s.regla:"Frecuencia de origen";
        const fuente=s.fuente||s.armonizacion?.clave||s.id;
        legend.append(mark,el("b",rol(i)+" · "+s.titulo+" · "+C.transformaciones[s.transformacion]+" · "+s.unidad),el("span"," · "+desc+" · "+s.validos+" valores"));
        const ficha=el("details");
        ficha.append(el("summary","Fuente y método de "+rol(i)),el("div",[fuente,s.id,C.nombre(s.frecuencia_origen),s.unidad_origen,s.vintage].filter(Boolean).join(" · ")));
        const h=s.armonizacion?.historia_api;
        if(h)ficha.append(el("div","Historia directa de "+h.id+" · "+h.anteriores+" datos anteriores y "+h.nulos+" faltantes conservados. Desde "+h.inicio_comun+" se usa la serie original."));
        if(s.derivacion?.definicion)ficha.append(el("p",s.derivacion.definicion));
        if(s.conversion)ficha.append(el("p",s.conversion.supuesto));
        if(estimada)legend.append(el("div",s.periodos_origen_comunes+" períodos de origen representados en las "+m.comunes.length+" fechas comunes.","small"));
        if(s.revision_frecuencia?.nota)ficha.append(el("p",s.revision_frecuencia.nota));
        if(s.correccion_frecuencia?.nota)ficha.append(el("p",s.correccion_frecuencia.nota));
        if(s.derivacion?.advertencia)ficha.append(el("p",s.derivacion.advertencia));
        legend.append(ficha);$("Leyenda").append(legend);
        if(bandas&&esDummy(s))return A.ds(rol(i)+" · "+s.titulo,s.valores,i,{
         type:"bar",yAxisID:"evento",order:5,grouped:false,barPercentage:1,categoryPercentage:1,
         backgroundColor:color+"38",borderWidth:0,clip:0
        });
        return A.ds(rol(i)+" · "+s.unidad,s.valores,i,{spanGaps:false,tension:0,borderColor:color,backgroundColor:color,
         borderDash:estimada?[6,4]:[],pointRadius:ctx=>s.valores.length<=30||
          (s.valores[ctx.dataIndex-1]==null&&s.valores[ctx.dataIndex+1]==null)?2:0});
       });
       const unidades=new Set((bandas?continuas:m.series).map(s=>s.unidad));
       A.chart("freqGrafico",{type:"line",data:{labels:m.fechas,datasets},options:{
        plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>c.dataset.label+" · "+num(c.parsed.y)}}},
        scales:{x:{offset:bandas,ticks:{maxTicksLimit:8,maxRotation:35}},y:{title:{display:unidades.size===1,text:[...unidades][0]}},
         ...(bandas?{evento:{axis:"y",type:"linear",min:0,max:1,display:false,grid:{display:false}}}:{})}
       }});
       if(!A.CH.freqGrafico)throw Error("No se pudo abrir el gráfico.");
       vista=r;pintarTabla(0);
       etiquetaModelo();
       $("ModeloNota").textContent="La primera serie es Y. Se conservan las reglas, la escala y el intervalo. "+(m.series.some(s=>s.requiere_advertencia)?"Estimar requiere aceptación expresa. La inferencia queda desactivada por defecto.":"La estimación usa los períodos con datos completos.");
      }catch(e){borrar();estado.textContent=e.message;}
     }
     function pintarTabla(pag){
      const m=vista.informe,limite=10;
      tabla.replaceChildren();
      const tit=tabla.createTHead().insertRow();
      for(const label of ["Período",...m.series.map((s,i)=>rol(i)+" · "+s.unidad)]){
       const th=el("th",label);th.scope="col";tit.append(th);
      }
      const tbody=tabla.createTBody();
      for(let j=pag*limite;j<Math.min(m.fechas.length,(pag+1)*limite);j++){
       const i=m.fechas.length-1-j,row=tbody.insertRow(),h=el("th",m.fechas[i]);h.scope="row";row.append(h);
       for(const s of m.series){
        const cell=row.insertCell(),r=s.referencias[i],g=r.periodos;
        cell.textContent=num(s.valores[i]);
        if(r.avisos)cell.append(el("small",r.avisos.join(" · ")));
        const txt=g.length>1?g[0]+" a "+g.at(-1):g[0]||"Sin registro";
        cell.append(el("small",txt+(r.referencia?" · Ref. "+r.referencia:""),"mute"));
       }
      }
      pagina($("PagTabla"),pag,m.fechas.length,limite,pintarTabla);
     }
     $("Csv").onclick=()=>{
      if(!vista)return;
      const url=URL.createObjectURL(new Blob(["\ufeff",C.csv(vista.informe)],{type:"text/csv;charset=utf-8"}));
      const a=el("a");a.href=url;a.download="comparacion_frecuencias.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
     };
     $("Json").onclick=()=>{if(vista)descargarJSON(vista.informe,"comparacion_frecuencias.json");};
     abrirModelo.onclick=()=>{if(vista)cargarModelo(vista,{desde:desde.value,hasta:hasta.value});};
     panel.addEventListener("toggle",()=>{if(panel.open&&vista){A.CH.freqGrafico?.resize();etiquetaModelo();}});
     root.addEventListener("hashchange",()=>{if(vista)etiquetaModelo();});
     return {agregar,desdeModelo,invalidarRestauracion,abrirPanel:verPanel,haySeries:()=>!!entradas.length};
    }
    root.ECO_COMPARAR_UI={montar};
    })(window);
  };

  /* ======================================================================================================================
     comparaciones · pantalla de Comparaciones frecuentes · antes observatorio_beta.js desde su línea 90 (el cálculo sigue allí)
     ====================================================================================================================== */
  ETAPAS.comparaciones = function () {
    "use strict";
    const root = window, { preparar, temas } = window.ECO_COMPARACIONES;
    const referencia = document.getElementById("obsCat");  // v34.3: el panel vive en Datos, arriba del explorador
    if (!referencia || document.getElementById("obsCorte")) return;
    const crear = (tag, texto, clase) => {
      const e = document.createElement(tag);
      if (texto != null) e.textContent = texto;
      if (clase) e.className = clase;
      return e;
    };
    const estilo = crear("style", `
      #obsCorte{margin:0 0 16px;padding:0;background:var(--bg);overflow-wrap:anywhere;font-size:14px}
      #obsCorte summary{cursor:pointer;padding:12px 16px;font-weight:750;min-height:44px}
      #obsCorte summary:focus-visible{outline:3px solid var(--skyd);outline-offset:2px}
      #obsCorte>summary span{font-weight:500;margin-left:8px}
      #obsCorte .obs-bloque{border-top:1px solid var(--line);padding:16px;display:grid;gap:14px}
      #obsCorte .obs-filtros{display:grid;gap:10px;grid-template-columns:1.4fr 1fr 1fr}
      #obsCorte label{font-weight:700;font-size:13px;display:grid;gap:4px}
      #obsCorte select{font-size:16px;font-weight:500}
      #obsCorte .obs-res{background:var(--info);border-radius:8px;padding:12px 14px;font-variant-numeric:tabular-nums}
      #obsCorte .obs-res strong{font-size:22px;line-height:1.25;display:block;margin:3px 0}
      #obsCorte .obs-fila{display:grid;align-items:center;gap:8px;grid-template-columns:1.35fr 1fr 1fr .7fr;padding:10px 0;border-bottom:1px solid var(--line)}
      #obsCorte .obs-fila span{font-variant-numeric:tabular-nums;text-align:right}
      #obsCorte small{font-size:12px;font-weight:500;display:block;color:var(--mute)}
      #obsCorte .obs-acciones{display:flex;flex-wrap:wrap;gap:8px}
      #obsCorte .obs-acciones .btn{font-size:14px}
      #obsCorte details summary{padding:10px 0}
      #obsCorte p{margin:4px 0}
      @media(max-width:840px){
        #obsCorte .obs-filtros{grid-template-columns:1fr}
        #obsCorte .obs-fila{grid-template-columns:1fr 1fr}
        #obsCorte .obs-fila span:nth-child(2){grid-row:2;grid-column:1;text-align:left}
        #obsCorte .obs-fila span:last-child{grid-row:1;grid-column:2}
        #obsCorte>summary span{display:block;margin:4px 0 0}
      }
    `);
    document.head.append(estilo);
    const panel = crear("details", null, "card");
    panel.id = "obsCorte";
    const resumen = crear("summary", "Comparaciones frecuentes");
    const vista = crear("span", "Salarios, precios, actividad y comercio en un mismo mes", "mute");
    resumen.append(vista);
    const cuerpo = crear("div", null, "obs-bloque"), filtros = crear("div", null, "obs-filtros");
    function selector(id, texto, opciones) {
      const etiqueta = crear("label", texto), select = crear("select");
      select.id = id;
      for (const [k,n] of Object.entries(opciones)) select.add(new Option(n,k));
      etiqueta.append(select); filtros.append(etiqueta);
      return select;
    }
    const tema = selector("obsTema", "Indicadores", Object.fromEntries(Object.entries(temas).map(([k,v]) => [k,v.titulo])));
    const cambio = selector("obsCambio", "Variación", { vi: "Interanual", vp: "Mensual" });
    const mes = selector("obsMes", "Mes en común", {});
    const resultado = crear("div"), filas = crear("div"), metodos = crear("details"), acciones = crear("div", null, "obs-acciones");
    resultado.id = "obsResultado";
    resultado.setAttribute("role", "status");
    resultado.setAttribute("aria-atomic","true");
    const explorar = crear("button", "Ver series en el explorador", "btn");
    const exportar = crear("button", "Descargar cálculo JSON", "btn alt");
    explorar.type = exportar.type = "button";
    acciones.append(explorar, exportar);
    cuerpo.append(filtros, resultado, filas, metodos, acciones);
    panel.append(resumen, cuerpo);
    referencia.prepend(panel);
    const fecha = new Intl.DateTimeFormat("es-AR", {month:"short",year:"numeric",timeZone:"UTC"});
    const etiquetaMes = d => fecha.format(new Date(d + "-01T00:00:00Z"));
    const formato = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });
    const signo = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay:"exceptZero" });
    const variacion = (v, unidad) => v == null ? "Sin base válida" : signo.format(v) + " " + unidad;
    let modelo, ficha;
    function pintar() {
      ficha = modelo.evaluar(mes.value);
      vista.textContent = temas[ficha.tema].titulo + " · " + etiquetaMes(ficha.periodo);
      resultado.className = "obs-res";
      resultado.replaceChildren(crear("b",ficha.indicador), crear("strong",variacion(ficha.valor, ficha.unidad)),
        crear("span",etiquetaMes(ficha.periodo) + " frente a " + etiquetaMes(ficha.base) +
        (ficha.periodo === ficha.ultimo_comun ? " · Último mes en común" : " · Último mes en común en " + etiquetaMes(ficha.ultimo_comun))));
      if (ficha.valor == null) resultado.append(crear("p","Falta una referencia válida. El cálculo no toma otro mes como reemplazo."));
      filas.replaceChildren();
      metodos.replaceChildren(crear("summary","Cómo se calcula y de dónde sale cada dato"),
        crear("p",ficha.metodo),crear("p",ficha.formula),
        crear("p","Las comparaciones usan meses de referencia exactos y excluyen períodos parciales o imputados. Cada serie puede tener datos posteriores al último mes en común."));
      for (const s of ficha.series) {
        const fila = crear("div", null, "obs-fila"), titulo = crear("b", s.indicador);
        titulo.append(crear("small",s.unidad)); fila.append(titulo);
        for (const d of [s.base,s.actual]) {
          const celda = crear("span");
          celda.append(crear("small",etiquetaMes(d.periodo)),document.createTextNode(d.valor == null ? "Sin dato" : formato.format(d.valor)));
          fila.append(celda);
        }
        const tasa = crear("span");
        tasa.append(crear("small",cambio.selectedOptions[0].textContent),crear("b",variacion(s.variacion_pct,"%")));
        fila.append(tasa); filas.append(fila);
        const p = crear("p");
        p.append(crear("b",s.titulo + " · " + s.clave), crear("small", (s.fuente || "Sin organismo indicado") + " · Datos hasta " + etiquetaMes(s.ultimo)));
        for (const d of [s.base,s.actual])
          p.append(crear("small",d.periodo + " · " + (d.valor == null ? "Sin dato" : d.origen || "Sin origen detallado")));
        metodos.append(p);
      }
      metodos.append(crear("p","Identificador de datos " + ficha.datos + (ficha.release ? " · Versión " + ficha.release : ""), "note"));
      acciones.hidden = metodos.hidden = false;
    }
    function cargar(mantener) {
      const anterior = mes.value;
      try {
        modelo = preparar(root,tema.value,cambio.value);
        mes.replaceChildren(...modelo.meses.slice().reverse().map((d,i) => new Option(etiquetaMes(d) + (i ? "" : " · Último"),d)));
        mes.disabled = false;
        if (mantener && modelo.meses.includes(anterior)) mes.value = anterior;
        pintar();
      } catch(e) {
        modelo = ficha = null;
        mes.replaceChildren(); mes.disabled = true;
        filas.replaceChildren(); acciones.hidden = metodos.hidden = true;
        vista.textContent = temas[tema.value].titulo;
        resultado.className = "msg warn"; resultado.textContent = e.message;
      }
    }
    panel.addEventListener("toggle", () => { if (panel.open && !modelo) cargar(false); });
    tema.onchange = () => cargar(false);
    cambio.onchange = () => cargar(true);
    // v46: un mes que no está en ambas series (por ejemplo, el de un análisis guardado que se restaura) se informa en pantalla
    mes.onchange = () => { try { pintar(); } catch (e) { ficha = null; filas.replaceChildren(); acciones.hidden = metodos.hidden = true; resultado.className = "msg warn"; resultado.textContent = e.message; } };
    exportar.onclick = () => {
      if (!ficha) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(ficha,null,2)],{type:"application/json"}));
      const enlace = crear("a");
      enlace.href = url;
      enlace.download = "coyuntura_" + ficha.tema + "_" + ficha.periodo + "_" + ficha.transformacion + ".json";
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    };
    explorar.onclick = () => {
      if (!ficha) return;
      const sp = { version:2, frecuencia:"M", meses:120, transformacion:ficha.transformacion,   // v83: abre en 10 años; «Máx» trae toda la historia
        series:ficha.series.map(s => ({k:s.clave,tr:ficha.transformacion})) };
      if (!root.APP?.xpRestaurar?.(sp)) {
        resultado.textContent = "No se pudo abrir esta combinación en el explorador.";
        return;
      }
      const destino = "#observatorio/cat";
      const mostrar = () => {
        if (location.hash !== destino) return;
        document.getElementById("xpTr").value = sp.transformacion;
        const grafico = document.querySelector('#xpTabs [data-x="gra"]');
        grafico.click(); grafico.focus({preventScroll:true});
        document.getElementById("xpSel").scrollIntoView({block:"center"});
      };
      if (location.hash === destino) mostrar();
      else {
        root.addEventListener("hashchange", mostrar, {once:true});
        location.hash = destino;
      }
    };
  };

  /* ======================================================================================================================
     seccion · el Explorador como sección propia del menú · antes explorador_seccion.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.seccion = function () {
    /* v33 · El Explorador de series como sección propia del menú.
       Sigue viviendo en #observatorio/cat (los enlaces, proyectos guardados y pruebas no cambian),
       pero se presenta como una sección aparte: entrada propia en el menú, título propio y sin la
       barra de vistas de Coyuntura. El enlace «Coyuntura» siempre abre el tablero. */
    (function () {
      "use strict";
      const $ = id => document.getElementById(id);
      const sub = $("obsSub"), titulo = $("obsTitle"), lead = $("obsLead"), sec = $("observatorio");
      if (!sub || !titulo || !lead || !sec) return;
      const btn = v => sub.querySelector(`button[data-v="${v}"]`);
      const LEAD = "Buscá cualquier serie por nombre, fuente o sinónimo; combiná hasta 8, cambiá su frecuencia o descontá la inflación, y descargalas en CSV, Excel o PNG. Cada serie tiene su ficha con fuente, unidad y período.";
      let leadCoyuntura = null;

      const enExplorador = () => btn("cat")?.getAttribute("aria-pressed") === "true";

      function marcarMenu() {
        const h = location.hash.split("/")[0] || "#observatorio", xp = h === "#observatorio" && enExplorador();
        document.querySelectorAll("#nav a").forEach(a => {
          const href = a.getAttribute("href");
          const actual = href === "#observatorio/cat" ? xp : href === "#observatorio" ? (h === "#observatorio" && !xp) : href === h || (a.dataset.incluye || "").split(" ").includes(h);
          a.setAttribute("aria-current", actual ? "page" : "false");
        });
      }

      function aplicar() {
        const xp = enExplorador();
        sec.classList.toggle("modo-explorador", xp);
        if (xp) {
          if (titulo.textContent !== "Explorador de series") { leadCoyuntura = lead.textContent; titulo.textContent = "Explorador de series"; }
          if (lead.textContent !== LEAD) lead.textContent = LEAD;
          // la ruta canónica del Explorador, sin agregar otra entrada al historial
          if (location.hash.split("/")[0] === "#observatorio" && !/^#observatorio\/cat(\/|$)/.test(location.hash)) history.replaceState(history.state, "", "#observatorio/cat");  // v44: conserva la pestaña de Datos (#observatorio/cat/…)
        } else if (titulo.textContent === "Explorador de series") {
          titulo.textContent = "Coyuntura";
          if (leadCoyuntura != null) lead.textContent = leadCoyuntura;
        }
        marcarMenu();
      }

      new MutationObserver(aplicar).observe(sub, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
      // el resumen de Coyuntura se recalcula al cargar datos: si llega estando en el Explorador, se guarda para la vuelta
      new MutationObserver(() => { if (enExplorador() && lead.textContent !== LEAD) { leadCoyuntura = lead.textContent; lead.textContent = LEAD; } }).observe(lead, { childList: true, characterData: true, subtree: true });

      window.addEventListener("hashchange", () => {
        // «#observatorio» a secas es el tablero de Coyuntura: si el Explorador estaba abierto, se vuelve al tablero
        if (location.hash === "#observatorio" && enExplorador()) btn("coy")?.click();
        aplicar();
      });
      document.addEventListener("click", e => {
        const a = e.target.closest?.('#nav a[href="#observatorio"]');
        if (a && location.hash === "#observatorio" && enExplorador()) btn("coy")?.click();
      });

      const st = document.createElement("style");
      st.textContent = "#observatorio.modo-explorador #obsSub{display:none}#obsSub button[data-v=cat]{display:none}";
      document.head.appendChild(st);
      aplicar();
    })();
  };

  /* ======================================================================================================================
     catalogoAmpliado · catálogo ampliado de datos.gob.ar integrado al Explorador · antes masivo_ui.js hasta su línea 306
     (desde la 307, el modelo con cualquier serie, está en analisis.js). Devuelve lo que ese modelo usa del catálogo y
     «enlazar», que recibe lo que el catálogo usa del modelo y publica APP.masivo como antes.
     ====================================================================================================================== */
  ETAPAS.catalogoAmpliado = function () {
    "use strict";
  const A=window.APP, E=window.ECO, $=id=>document.getElementById(id),panel=$("masivoPanel");
  if(!panel||!window.ECO_MASIVO)return;
  const api=window.ECO_MASIVO.crear(), q=$("masivoQ"), status=$("masivoEstado"), results=$("masivoResultados"), pag=$("masivoPag"), ficha=$("masivoFicha");
  let page=0,seq=0,selSeq=0,selected=null,frequencySource=null,limit=12,timer;
  const model={y:null,x:[],fit:null};
  const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.className="btn alt";b.textContent=label;b.addEventListener("click",fn);return b;};
  const line=(parent,label,value)=>{const p=document.createElement("p");p.className="small";const b=document.createElement("b");b.textContent=label+": ";p.append(b,document.createTextNode(value??"No disponible"));parent.append(p);};
  // v32: frecuencias y fechas en castellano (la fuente usa ISO 8601: R/P1M, 2026-01-01).
  const FREC={"R/P1D":"diaria","R/P1W":"semanal","R/P1M":"mensual","R/P3M":"trimestral","R/P6M":"semestral","R/P1Y":"anual"};
  const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  const fecha=(d,f)=>{if(!/^\d{4}-\d{2}/.test(d||""))return d||"";const y=d.slice(0,4),m=+d.slice(5,7);if(f==="R/P1Y")return y;if(f==="R/P3M")return Math.ceil(m/3)+"T"+y;if(f==="R/P6M")return (m<=6?"1S":"2S")+y;if(f==="R/P1D"||f==="R/P1W")return d.slice(8,10)+"/"+d.slice(5,7)+"/"+y;return MES[m-1]+"-"+y.slice(2);};
  const VIG={historica:"histórica",terminada:"terminada",reciente:"vigente",revision:"en revisión",discontinuada:"discontinuada"};
  async function buscar(){const n=++seq;status.textContent="Consultando catálogo…";try{
   const filtros={alerta:$("masivoAlerta")?.value,catalogo:$("masivoCat")?.value,frecuencia:$("masivoF")?.value,vigencia:$("masivoV")?.value,minObs:Math.max(0,+($("masivoMin")?.value||0)),maxFaltantes:$("masivoMax")?.value===""||!$("masivoMax")?null:+$("masivoMax").value,sinConstantes:!!$("masivoNC")?.checked,calendarioValido:!!$("masivoCV")?.checked};
   const [r]=await Promise.all([api.buscar(q.value,{offset:page*limit,limit,...filtros}),api.armonizacion()]);if(n!==seq)return;
   status.textContent=r.total.toLocaleString("es-AR")+" resultados · datos de fuente, validación estructural";results.replaceChildren();pag.replaceChildren();
   for(const m of r.items){const box=document.createElement("div");box.style.cssText="border-bottom:1px solid var(--line);padding:6px 0";
   const b=button(m.titulo||m.id,()=>detalle(m.id));b.style.cssText="text-align:left;white-space:normal;width:100%";box.append(b);line(box,"Datos",[m.unidad,FREC[m.frecuencia]||m.frecuencia,m.inicio&&m.fin?fecha(m.inicio,m.frecuencia)+" a "+fecha(m.fin,m.frecuencia):m.fin&&("hasta "+fecha(m.fin,m.frecuencia))].filter(Boolean).join(" · "));if(m.calidad)line(box,"Perfil de fuente",m.n.toLocaleString("es-AR")+" observaciones · "+(m.calidad.vigencia==="no_evaluable"?"calendario por validar":(VIG[m.calidad.vigencia]||m.calidad.vigencia)+" según su último dato")+" · "+(m.calidad.faltantes_pct==null?"faltantes no evaluables":String(m.calidad.faltantes_pct).replace(".",",")+"% faltantes"));const c=api.cobertura(m.id);if(!c?.fin||c.fin===m.fin)window.ECO_VIGENCIA?.aviso(box,m,c);else line(box,"Serie armonizada","Disponible hasta "+c.fin);results.append(box);}
   const prev=button("Anterior",()=>{page--;buscar()});prev.disabled=page===0;
   const next=button("Siguiente",()=>{page++;buscar()});next.disabled=(page+1)*limit>=r.total;
   const p=document.createElement("span");p.textContent=" "+(page+1)+" / "+Math.max(1,Math.ceil(r.total/limit))+" ";pag.append(prev,p,next);
  }catch(e){if(n===seq){status.textContent="Búsqueda no disponible: "+e.message;results.replaceChildren();pag.replaceChildren();}}}
  function fichaUtilidad(s,host){
   const d=document.createElement("details"),summary=document.createElement("summary"),body=document.createElement("div");summary.textContent="Utilizabilidad econométrica · diagnóstico por serie";d.append(summary,body);host.append(d);
   d.addEventListener("toggle",()=>{if(!d.open||body.dataset.loaded)return;body.dataset.loaded="1";try{
   const p=window.ECO_UTILIZABILIDAD.profile(s);line(body,"Calendario",p.frecuencia+(p.fase?" · fase propia "+p.fase:" · alineado"));line(body,"Versión",p.vintage||"Sin versión declarada");
   const table=(headers,rows)=>{const wrap=document.createElement("div"),t=document.createElement("table");wrap.style.overflowX="auto";t.className="stack";const h=t.createTHead().insertRow();for(const v of headers){const th=document.createElement("th");th.textContent=v;h.append(th);}const b=t.createTBody();for(const row of rows){const tr=b.insertRow();for(const v of row)tr.insertCell().textContent=String(v??"—");}wrap.append(t);body.append(wrap);};
   table(["Transformación","N","Valores distintos","Tramo continuo","Constante","Incidencia"],Object.entries(p.transformaciones).map(([k,v])=>[k,v.n,v.distintos,v.racha,v.error?"—":v.n===0?"Sin datos":v.constante?"Sí":v.casi_constante?"Casi":"No",v.error]));
   table(["Método","Resultado","Transformación","N","Motivo"],Object.entries(p.metodos).map(([k,v])=>[k,v.estado,v.tr,v.n,v.motivo]));
   line(body,"Alcance","Pruebas con regresores sintéticos sobre observaciones reales; no certifican estacionariedad, identificación causal, cointegración ni pertinencia de la especificación. ARIMA/VECM: preparación de solicitud, no ejecución de Python.");
   for(const a of p.advertencias)line(body,"Advertencia",a);body.append(button("Exportar diagnóstico JSON",()=>descargarJSON(p,"utilizabilidad_"+s.meta.id.replace(/[^a-z0-9_-]/gi,"_")+".json")));
   }catch(e){line(body,"Diagnóstico rechazado",e.message);}});return d;
  }
  function vincularReglas(fq,rule,origen,actual="",meta){
   const refresh=()=>{
    rule.replaceChildren();
    const lista=window.ECO_NATIVO.reglas(origen,fq.value,meta);
    rule.add(new Option(lista.length?"Elegí una regla":"Frecuencia de origen",""));
    for(const [k,label] of lista)rule.add(new Option(label,k));
    rule.disabled=!lista.length;
   };
   refresh();
   if(actual&&[...rule.options].some(o=>o.value===actual))rule.value=actual;
   fq.addEventListener("change",refresh);
  }
  async function detalle(id){const n=++selSeq;ficha.replaceChildren();line(ficha,"Serie","Cargando…");try{const original=id.startsWith("original:");
   const [s,ar]=await Promise.all(original?[api.serieUniversal(id),null]:[api.serie(id),api.armonizacion()]);if(n!==selSeq)return;selected=s;frequencySource=s;ficha.replaceChildren();
   const h=document.createElement("h4");h.textContent=s.meta.titulo||id;ficha.append(h);{const co=s.meta.canal_oficial;if(co?.estado==="completada")line(ficha,"Fuente","Leída directamente del "+co.organismo+" en cada actualización"+(co.periodos_nuevos?" ("+co.periodos_nuevos+" períodos más recientes que datos.gob.ar)":"")+".");else if(co?.estado)line(ficha,"Fuente","El "+co.organismo+" no respondió en la última consulta; se conservan los últimos datos leídos.");if(s.meta.calidad?.vigencia==="terminada")line(ficha,"Vigencia","Terminada: "+(s.meta.calidad.motivo_terminada||"la serie concluyó por diseño")+".");}if(s.meta.tramos){const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"],fr=s.meta.frecuencia,fe=d=>fr==="R/P1Y"?d.slice(0,4):fr==="R/P3M"?Math.ceil(+d.slice(5,7)/3)+"T"+d.slice(0,4):MES[+d.slice(5,7)-1]+"-"+d.slice(2,4),nf=x=>new Intl.NumberFormat("es-AR",{maximumSignificantDigits:5}).format(x);
   line(ficha,"Serie empalmada",s.meta.n+" períodos, de "+fe(s.meta.inicio)+" a "+fe(s.meta.fin)+". Los tramos más viejos se reescalan al nivel del más reciente con el coeficiente del primer año de solapamiento; se conservan sus variaciones.");
   const wrap=document.createElement("div");wrap.className="scroll";const tb=document.createElement("table");tb.className="stack";tb.style.fontSize="13px";tb.innerHTML="<thead><tr><th>Tramo</th><th>Período</th><th>Coeficiente</th><th>Control en la unión</th></tr></thead>";const body=document.createElement("tbody");
   for(const t of s.meta.tramos){const tr=document.createElement("tr"),c=t.controles||{};const a=document.createElement("td");const b=t.id.startsWith("original:")?document.createTextNode(t.titulo):button(t.titulo,()=>detalle(t.id));if(b.className!==undefined)b.className="lnk";a.append(b);
    const cells=[fe(t.desde)+" a "+fe(t.hasta),Math.abs(t.coeficiente-1)<1e-9?"—":nf(t.coeficiente),c.dif_variacion_pp!=null?"variaciones interanuales: diferencia media "+String(c.dif_variacion_pp).replace(".",",")+" pp":c.dif_media_puntos!=null?"diferencia media "+String(c.dif_media_puntos).replace(".",",")+" puntos":t.papel];
    tr.append(a,...cells.map(v=>{const td=document.createElement("td");td.textContent=v;return td;}));body.append(tr);}
   tb.append(body);wrap.append(tb);ficha.append(wrap);
   if(s.meta.nota)line(ficha,"Fuentes",s.meta.nota);
   if(s.meta.descartes?.length)line(ficha,"Tramos no usados",s.meta.descartes.map(d=>d.titulo+": "+d.motivo).join(" · "));}
  else api.utilidadDe?.(id).then(u=>{if(n!==selSeq||!u)return;if(u.empalme){const p=document.createElement("p");p.className="small";const b=document.createElement("b");b.textContent="Forma parte de una serie empalmada: ";const x=button("ver la serie larga",()=>detalle(u.empalme));x.className="lnk";p.append(b,x);h.after(p);}if(u.no_viable)line(ficha,"Utilidad","No recomendada para análisis: "+u.no_viable.join(", ")+".");}).catch(()=>{});api.copiasDe?.(id).then(c=>{if(n!==selSeq||!c.variantes.length)return;const box=document.createElement("p");box.className="small";const b=document.createElement("b");b.textContent="Copias idénticas: ";box.append(b,document.createTextNode("la fuente publica esta misma serie (mismas fechas, valores y unidad) con "+(c.variantes.length===1?"otro identificador":c.variantes.length+" identificadores")+". "));for(const v of c.variantes){const x=button(v,()=>detalle(v));x.className="lnk";box.append(x," ");}h.after(box);}).catch(()=>{});
   const cuenta=s.meta.cuentas_nacionales;
   if(cuenta){
    line(ficha,"ID oficial",s.meta.identidad_fuente);
    line(ficha,"Fuente",s.meta.fuente+" · "+cuenta.variante+" · "+cuenta.estado);
    line(ficha,"Ajuste estacional",cuenta.ajuste);
    if(cuenta.anualizado)line(ficha,"Agregación anual","Promedio de los cuatro niveles trimestrales anualizados.");
   }else{
   if(s.meta.tramos){line(ficha,"Identificador",id);line(ficha,"Fuente","Empalme de series oficiales ("+(s.meta.fuente||"datos.gob.ar")+"), recalculado en cada actualización");}else{line(ficha,"ID oficial",id);}if(s.meta.dataset_titulo)line(ficha,"Conjunto de datos",s.meta.dataset_titulo);if(s.meta.distribucion_titulo)line(ficha,"Distribución",s.meta.distribucion_titulo);if(s.meta.responsable)line(ficha,"Responsable",s.meta.responsable);if(!s.meta.tramos)line(ficha,"Fuente",["datos.gob.ar",s.meta.fuente,s.meta.catalogo,s.meta.dataset].filter(Boolean).join(" · "));
   const fichaCierre=api.cobertura(id);
   if(fichaCierre&&!ar?.canonicas[id]){
    window.ECO_VIGENCIA?.aviso(ficha,s.meta,fichaCierre);
    const opcion=(label,key)=>ficha.append(button(label,async()=>{
     try{const opcion=await api.serieUniversal(key);if(n===selSeq)comparador.agregar(opcion)}
     catch(e){if(n===selSeq)line(ficha,"No se pudo cargar",e.message)}
    }));
    if(fichaCierre.par?.fin>s.meta.fin)opcion("Comparar la versión que llega a "+window.ECO_VIGENCIA?.periodo(fichaCierre.par.fin,s.meta.frecuencia),fichaCierre.par.id);
    if(fichaCierre.api?.nuevos)opcion("Comparar con los nuevos períodos de la API","api:"+id);
   }
   }
   const enlace=(url,nombre)=>{const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=nombre;ficha.append(a);};
   if(cuenta){
    enlace(cuenta.archivo||cuenta.fuente,"Descargar cuadro oficial del INDEC");
    if(cuenta.metodologia){ficha.append(document.createElement("br"));enlace(cuenta.metodologia,"Consultar metodología del empalme del INDEC");}
   }else if(!s.meta.tramos)enlace("https://apis.datos.gob.ar/series/api/series/?ids="+encodeURIComponent(id)+"&metadata=full","Consultar serie en la API oficial");
   line(ficha,"Versión del catálogo",s.meta.vintage);line(ficha,"Unidad",s.meta.unidad);line(ficha,"Frecuencia",FREC[s.meta.frecuencia]||s.meta.frecuencia);line(ficha,"Cobertura",fecha(s.meta.inicio,s.meta.frecuencia)+" a "+fecha(s.meta.fin,s.meta.frecuencia)+" · "+Number(s.meta.n).toLocaleString("es-AR")+" observaciones");
   if(s.meta.descripcion)line(ficha,"Descripción",s.meta.descripcion);if(s.meta.revision_frecuencia)line(ficha,"Frecuencia en revisión",s.meta.revision_frecuencia.nota);if(s.meta.correccion_frecuencia)line(ficha,"Frecuencia corregida",s.meta.frecuencia_declarada+" → "+s.meta.frecuencia+" · "+s.meta.correccion_frecuencia.observaciones+" valores reconciliados contra "+s.meta.correccion_frecuencia.referencia);fichaUtilidad(s,ficha);
   if(!original&&window.ECO_ESTADO?.armonizacion){
    const d=document.createElement("details");d.className="meto";const sum=document.createElement("summary");sum.textContent="Armonización con catálogo original";d.append(sum);
    const body=document.createElement("div");d.append(body);ficha.append(d);
    d.addEventListener("toggle",async()=>{if(!d.open||body.dataset.loaded)return;body.replaceChildren();try{
     const r=await api.armonizacion();if(!r){line(body,"Estado","Sin auditoría disponible");return;}
     const matches=r.detalle.filter(x=>x.id===id);if(!matches.length){line(body,"Estado","Sin correspondencia original registrada.");body.dataset.loaded="1";return;}
     for(const z of matches){line(body,"Correspondencia",z.nombre+" · "+z.estado.replaceAll("_"," "));line(body,"Escala",String(z.escala));
     if(z.dictamen)mostrarDictamen(body,z);
     else if(z.revision)line(body,"Revisión pendiente",z.revision);
     if(z.extension){
      const x=z.extension,reasons={canal_no_activo:"canal discontinuado o sin actividad verificada",sin_permiso_explicito:"política limitada al pasado",extremo_sin_contraste:"sin coincidencia en el último período original",indicador_no_vigente:"indicador discontinuado"};
      line(body,"Observaciones incorporadas",x.anteriores+" anteriores · "+x.posteriores+" posteriores");
      line(body,"Extensión posterior",x.permitida?"Sólo períodos cerrados al "+x.fecha_perfil:"Bloqueada por "+x.motivos.map(m=>reasons[m]||m).join(", "));
     }
     if(z.estadisticas){const e=z.estadisticas;line(body,"Solapamiento",e.comunes+" períodos · "+e.coinciden+" coincidencias a precisión 1e-6");if(e.diferencias>0)line(body,"Períodos con diferencias",e.diferencias+" · de "+e.primera_diferencia+" a "+e.ultima_diferencia+" · mayor diferencia relativa en "+e.fecha_max_rel);line(body,"Diferencia máxima relativa escalada",e.max_rel==null?"No evaluable":(100*e.max_rel).toPrecision(5)+"%");}}
     const z=r.canonicas[id];if(z){
      line(body,"Serie armonizada",z.meta.titulo+" · "+z.meta.inicio+" a "+z.meta.fin+" · "+z.meta.n+" observaciones · "+z.meta.unidad);
      line(body,"Regla","La serie armonizada conserva los datos y faltantes originales. datos.gob.ar solo aporta períodos autorizados fuera de esa ventana.");if(!matches.some(x=>x.dictamen)&&z.meta.armonizacion?.nota)line(body,"Nota de política",z.meta.armonizacion.nota);
      body.append(button("Graficar serie armonizada",()=>{selected=z;frequencySource=z;$("masivoNativoTitulo").textContent=z.meta.titulo+" · piloto armonizado";dibujarNativo()}),button("Volver al gráfico de fuente",()=>{selected=s;frequencySource=s;$("masivoNativoTitulo").textContent=s.meta.titulo;dibujarNativo()}));
      if(window.ECO_NATIVO)body.append(button("Usar armonizada como Y",()=>elegirModelo("y",z)),button("Añadir armonizada como X",()=>elegirModelo("x",z)));
      body.append(button("CSV armonizado con procedencia",()=>{const src=new Map(z.procedencia),cell=x=>'"'+String(x??"").replaceAll('"','""')+'"';const rows=[["fecha","valor","unidad","fuente","vintage"],...z.observaciones.map(([d,v])=>[d,v,z.meta.unidad,src.get(d),z.meta.vintage])];const blob=new Blob([rows.map(row=>row.map(cell).join(",")).join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="armonizada_"+z.meta.clave_original+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
     }else line(body,"Empalme","No habilitado; se conservan ambas series.");
     body.dataset.loaded="1";
    }catch(e){line(body,"Error",e.message);}});
   }
   const c=s.meta.calidad;if(c){const d=document.createElement("details");d.className="meto";const sum=document.createElement("summary");sum.textContent="Perfil estadístico y alertas";d.append(sum);
   line(d,"Vigencia orientativa",c.vigencia+" · "+c.dias_desde_ultimo+" días desde último dato");
   line(d,"Cobertura",c.n+" observaciones · "+c.dias_historia+" días de historia");line(d,"Faltantes",c.faltantes_pct==null?"No evaluables con calendario hábil desconocido o desalineado":c.faltantes_pct+"%");
   line(d,"Nulos explícitos",String(c.nulos_explicitos));line(d,"Calendario",c.calendario_valido?"Alineación estructural válida":"No validado");if(c.patron_fechas)line(d,"Patrones mes-día de la fuente",c.patron_fechas.join(", "));
   line(d,"Saltos atípicos",c.saltos_atipicos==null?"Muestra insuficiente":c.saltos_atipicos+" de "+c.cambios_evaluados+" cambios consecutivos");
   line(d,"Coincidencias", [c.coincidencia_valores?c.coincidencia_valores.cantidad+" series con valores iguales":null,c.coincidencia_titulo?c.coincidencia_titulo.cantidad+" títulos iguales":null].filter(Boolean).join(" · ")||"Sin coincidencias según reglas actuales");
   for(const [tipo,label] of [["coincidencia_valores","Ver series con valores coincidentes"],["coincidencia_titulo","Ver series con títulos coincidentes"]])if(c[tipo]){
    const cont=document.createElement("div");let off=0;
    const mostrar=async()=>{try{const r=await api.coincidencias(id,tipo,off,12);cont.replaceChildren();line(cont,"Coincidencias",r.total+" otras series; no implican equivalencia metodológica.");for(const m of r.items){cont.append(button(m.titulo||m.id,()=>detalle(m.id)));line(cont,"Identidad",[m.id,m.dataset_titulo,m.unidad].filter(Boolean).join(" · "));}const prev=button("Anterior",()=>{off-=12;mostrar()});prev.disabled=off===0;const next=button("Siguiente",()=>{off+=12;mostrar()});next.disabled=off+12>=r.total;cont.append(prev,next);}catch(e){line(cont,"Error",e.message);}};
    d.append(button(label,()=>{off=0;mostrar()}),cont);
   }
   const cambios=document.createElement("div");d.append(button("Consultar revisiones de la última descarga",async()=>{cambios.replaceChildren();try{const r=await api.revisiones();if(!r){line(cambios,"Revisiones","Sin comparación entre descargas publicada.");return;}const z=r.detalle.find(x=>x.id===id);line(cambios,"Descarga anterior",r.anterior);if(r.series_nuevas.includes(id))line(cambios,"Estado","Serie nueva respecto de la descarga anterior.");else if(!z)line(cambios,"Estado","Sin cambios detectados en observaciones ni metadatos comparados.");else for(const [k,n] of Object.entries(z.cambios))line(cambios,k.replaceAll("_"," "),String(n));if(z?.metadatos?.length)line(cambios,"Campos modificados",z.metadatos.join(", "));}catch(e){line(cambios,"Error",e.message);}}),cambios);
   line(d,"Alertas",c.alertas.join(" · ")||"Sin alertas de este perfil");line(d,"Alcance","Indicadores exploratorios, no certificación económica ni prueba de duplicación semántica.");ficha.append(d);}
   if(comparador)ficha.append(button("Comparar esta serie",()=>comparador.agregar(frequencySource,selected)));
   if(!cuenta||cuenta.anualizado){
    const d=document.createElement("details");d.className="meto";const h=document.createElement("summary");h.textContent="Cambiar periodicidad";d.append(h);
    line(d,"Alcance","Elegí una regla acorde al concepto económico. Los períodos incompletos quedan sin dato. Desagregación estimada, no observada. Diarias: calendario civil completo o media/último dato observado con cobertura no verificada.");
    const controls=document.createElement("div");controls.className="exbar";
    const fq=document.createElement("select"),rule=document.createElement("select");fq.id="masivoConvertF";rule.id="masivoConvertRegla";fq.setAttribute("aria-label","Periodicidad deseada");rule.setAttribute("aria-label","Regla de conversión");
    for(const [k,label] of [["R/P1M","Mensual"],["R/P3M","Trimestral"],["R/P6M","Semestral"],["R/P1Y","Anual"]])fq.add(new Option(label,k));
    if(s.meta.frecuencia==="R/P1D")fq.add(new Option("Diaria (origen)","R/P1D"));fq.value=s.meta.frecuencia;vincularReglas(fq,rule,s.meta.frecuencia,"",s.meta);controls.append(fq,rule);d.append(controls);
    const result=document.createElement("div");result.id="masivoConvertEstado";d.append(result);
    const view=()=>{const z=window.ECO_NATIVO.convertir(frequencySource,fq.value,rule.value);if(z===frequencySource)throw Error("Elegí una frecuencia distinta de la fuente");return z;};
    const run=fn=>{result.replaceChildren();try{const z=view();line(result,"Nota",window.ECO_NATIVO.notaConversion(z.meta.conversion));line(result,"Períodos",z.meta.n+" con dato");line(result,"Origen",z.meta.conversion.observaciones_origen+" observaciones disponibles; no cambia la identidad.");if(z.meta.conversion.cobertura_no_verificada)line(result,"Advertencia",z.meta.conversion.supuesto);fn(z);}catch(e){line(result,"Error",e.message);}};
    d.append(button("Graficar periodicidad elegida",()=>run(z=>{selected=z;$("masivoNativoTitulo").textContent=z.meta.titulo+" · "+z.meta.conversion.naturaleza;dibujarNativo()})),
     button("Usar conversión como Y",()=>run(z=>elegirModelo("y",z,ficha,frequencySource))),button("Añadir conversión como X",()=>run(z=>elegirModelo("x",z,ficha,frequencySource))),
     button("Comparar conversión",()=>run(z=>comparador.agregar(frequencySource,z))),
     button("Agregar conversión al análisis",()=>run(z=>{try{const p=prepararCompleta({...z,meta:{...z.meta,id:z.meta.id+"@"+z.meta.frecuencia+"@"+z.meta.conversion.regla,titulo:z.meta.titulo+" · "+({"R/P1M":"mensual","R/P3M":"trimestral"}[z.meta.frecuencia]||"")+(z.meta.conversion.naturaleza==="estimado"?" estimada":"")}},A.SR.idx);p.serie.nota=window.ECO_NATIVO.notaConversion(z.meta.conversion);const k=A.registrarMasiva(p);if(p.serie.f==="T")$("xpFq").value="T";A.xpAgregar(k);line(result,"Análisis","Serie convertida incorporada al Explorador, con su nota.");}catch(e){line(result,"No se pudo agregar",e.message);}})),
     button("CSV de periodicidad elegida",()=>run(z=>{const periods=new Map(z.periodos_origen),cell=x=>'"'+String(x??"").replaceAll('"','""')+'"';const nota=window.ECO_NATIVO.notaConversion(z.meta.conversion),rows=[["serie_id","fecha","valor","unidad","naturaleza","regla","periodos_origen","vintage","nota"],...z.observaciones.map(([d,v],i)=>[z.meta.id,d,v,z.meta.unidad,z.meta.conversion.naturaleza,z.meta.conversion.regla,periods.get(d).join(";"),z.meta.vintage,i?"":nota])];const blob=new Blob([rows.map(r=>r.map(cell).join(",")).join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="periodicidad_"+z.meta.id.replace(/[^a-z0-9_-]/gi,"_")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})),
     button("Restaurar frecuencia original",()=>{selected=frequencySource;$("masivoNativoTitulo").textContent=selected.meta.titulo;result.replaceChildren();dibujarNativo()}));ficha.append(d);
   }
   const csv=button("CSV histórico completo",()=>{const cell=x=>'"'+String(x??"").replaceAll('"','""')+'"';const m=s.meta;
   const body=[["serie_id","fecha","valor","unidad","frecuencia","fuente"],...s.observaciones.map(([d,v])=>[m.id,d,v,m.unidad,m.frecuencia,m.fuente||m.catalogo])].map(r=>r.map(cell).join(",")).join("\n");
   const u=URL.createObjectURL(new Blob([body],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="serie_"+m.id.replace(/[^a-z0-9_-]/gi,"_")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});ficha.append(csv);if(window.ECO_NATIVO){ficha.append(button("Usar como Y en Econometría",()=>elegirModelo("y",s)),button("Añadir como X en Econometría",()=>elegirModelo("x",s)),button("Abrir el modelo en Econometría",abrirModelo));}
   if(!cuenta)try{const fr=String(s.meta.frecuencia||"");if(fr!=="R/P1M"&&fr!=="R/P3M")window.ECO_MASIVO_PUENTE.preparar(s,A.SR.idx);line(ficha,"Ventana de análisis","Se incorpora con toda su historia, en su frecuencia original. Sin agregación implícita.");ficha.append(button("Agregar al análisis",()=>{try{const z=prepararCompleta(s),k=A.registrarMasiva(z);if(z.serie.f==="T")$("xpFq").value="T";if(!A.xpAgregar(k))line(ficha,"Análisis","La serie ya está seleccionada o se alcanzó el máximo de ocho.");else line(ficha,"Análisis","Serie incorporada al comparador.");}catch(e){line(ficha,"No se pudo agregar",e.message);}}));}catch(e){line(ficha,"Análisis",e.message);}
   const native=$("masivoNativo");if(native){native.hidden=false;$("masivoNativoTitulo").textContent=s.meta.titulo||id;$("masivoNativoTr").value="niv";$("masivoNativoInfo").textContent="Historia completa, sin convertir la frecuencia.";dibujarNativo();}
   const table=document.createElement("table");table.className="stack";const tbody=document.createElement("tbody");for(const [d,v] of s.observaciones.slice(-8).reverse()){const tr=document.createElement("tr");for(const val of [d,v==null?"Sin dato":String(v)]){const td=document.createElement("td");td.textContent=val;tr.append(td);}tbody.append(tr);}table.append(tbody);ficha.append(table);
  }catch(e){if(n===selSeq){ficha.replaceChildren();line(ficha,"Error",e.message);}}}
  function mostrarDictamen(host,par){
   const d=par.dictamen;if(!d)return;
   const fmt=n=>n==null?"sin dato":n.toLocaleString("es-AR",{maximumSignificantDigits:12});
   line(host,"Decisión",d.decision==="unir"?"Serie armonizada · "+d.familia:"Conservar por separado · "+d.familia);
   line(host,d.criterio,d.motivo);
   if(d.control_externo){const c=d.control_externo;line(host,"Contraste del "+c.fecha,"datos.gob.ar "+fmt(c.archivo)+" · Referencia "+fmt(c.referencia))}
   if(d.maximo&&par.estadisticas.diferencias){
    const m=d.maximo;
    line(host,"Mayor brecha · "+m.fecha,"Original "+fmt(m.original)+" · datos.gob.ar a escala "+fmt(m.masivo));
    line(host,"Coincidencias en los extremos",d.inicial+" al inicio y "+d.final+" al cierre de la ventana común");
    const tramos=document.createElement("details"),t=document.createElement("summary");
    t.textContent="Períodos con diferencias ("+d.tramos.length+" tramos)";tramos.append(t);
    for(const p of d.tramos)line(tramos,p.desde,p.n===1?"Un período":"Hasta "+p.hasta+" · "+p.n+" períodos");
    host.append(tramos);
   }
   if(d.pruebas?.length){
    const box=document.createElement("details"),t=document.createElement("summary");
    t.textContent="Contrastes con publicaciones oficiales";box.append(t);
    for(const p of d.pruebas)line(box,p.concepto,fmt(p.calculado)+" · Referencia "+fmt(p.publicado)+" ± "+fmt(p.margen)+(p.pasa?" · Verificado":" · Revisar"));
    host.append(box);
   }
   line(host,d.decision==="unir"?"Política":"Criterio de revisión",d.accion);
   if(d.relectura){
    const a=d.relectura;
    line(host,"Consulta directa del "+a.fecha.slice(0,10),"La API difiere del original en "+a.distintas_o+" de "+a.original+" fechas comunes y de datos.gob.ar en "+a.distintas_m+" de "+a.masiva+".");
   }
   if(d.historia_suspendida)line(host,"Historia no disponible",d.historia_suspendida);
   if(d.historia_api){
    const h=d.historia_api;
    line(host,"Historia opcional de la API",fmt(h.anteriores)+" observaciones desde "+h.desde+" hasta "+h.hasta+" · "+h.nulos+" faltantes conservados. Se conserva el original desde "+h.inicio_comun+". Sin incorporar datos de datos.gob.ar.");
    const usar=fn=>async()=>{try{const s=await api.serieUniversal("historia:"+par.clave);if(host.isConnected)fn(s)}catch(e){line(host,"Historia no disponible",e.message)}};
    if(comparador)host.append(button("Comparar con historia",usar(s=>comparador.agregar(s))));
    host.append(button("Descargar serie con historia",usar(s=>descargarJSON(s,"historia_"+par.clave+".json"))));
   }

   for(const [nombre,url] of d.referencias||[]){
    if(!/^https:\/\/(?:www\.)?(?:argentina|datos|bcra|indec|mecon)\.gob\.ar\//.test(url)&&!url.startsWith("https://www.mecon.gov.ar/"))continue;
    const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=nombre;a.style.cssText="display:block;margin:6px 0";host.append(a);
   }
  }
  function revisionEmpalmes(host,informe){
   const area=document.createElement("div");
   area.id="revisionEmpalmes";
   area.style.cssText="margin:12px 0;padding:12px;border:1px solid var(--line);border-radius:10px;overflow-wrap:anywhere";
   area.innerHTML=`
    <h4>Decisiones de empalme</h4>
    <p class="note">Por defecto se muestran los pares que siguen separados. Elegí «Series armonizadas» para consultar qué historia se incorporó. Las diferencias por sí solas no prueban su causa.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px">
     <label>Buscar pares<input type="search" placeholder="Nombre, código o fuente" id="revisionTexto"></label>
     <label>Estado y diferencia máxima<select id="revisionGrupo">
      <option value="todos">Pares separados</option><option value="unidos">Series armonizadas</option><option value="ambos">Todas las decisiones</option><option value="coincidencia">Coincidencia sin integrar</option>
      <option value="diferencias">Todas las diferencias</option><option value="minima">Hasta 0,1 % con diferencias</option>
      <option value="baja">Más de 0,1 % y hasta 1 %</option><option value="media">Más de 1 % y hasta 10 %</option>
      <option value="alta">Más de 10 %</option></select></label>
     <label>Familia<select id="revisionFamilia"><option value="">Todas las familias</option></select></label>
     <label>Diagnóstico<select id="revisionPatron"><option value="">Todos los diagnósticos</option>
      <option value="directa">Historia verificada en la API</option><option value="desfase">Posible desfase de fechas</option><option value="puntual">Una diferencia</option>
      <option value="total">Toda la ventana</option><option value="reciente">Últimos doce meses comunes</option>
      <option value="interior">Cierre coincidente</option><option value="dispersa">Diferencias repartidas</option>
      <option value="documental">Coincidencia sin integrar</option><option value="extendida">Historia incorporada</option></select></label>
     <label>Ordenar por<select id="revisionOrden"><option value="brecha">Mayor diferencia</option>
      <option value="historia">Más datos anteriores</option><option value="nombre">Nombre</option></select></label>
    </div>
    <p id="revisionTotales" role="status" tabindex="-1"></p>
    <div id="revisionAcciones" style="display:flex;gap:8px;flex-wrap:wrap"></div>
    <div id="revisionLista"></div>
    <div id="revisionPaginas" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"></div>
    <details><summary>Cómo se calcula la diferencia</summary>
     <p>En cada fecha con ambos valores se divide su diferencia absoluta por el máximo entre 1 y los dos valores absolutos. Se informa el máximo por par en porcentaje, después de aplicar la escala declarada. Hay coincidencia numérica si ese máximo no supera 0,0001 %.</p>
     <p>Un posible desfase requiere al menos tres fechas consecutivas con valores diferentes que coincidan con otra ventana del original a una distancia de hasta 24 períodos. Es una alerta y nunca cambia las fechas. Se prioriza esta alerta, luego las diferencias únicas, las que abarcan toda la ventana, las de los últimos doce meses y las restantes según su cierre.</p>
     <p>Los datos anteriores son observaciones de datos.gob.ar previas al primer dato válido del original. Los ejemplos muestran hasta cinco diferencias en orden de fecha. El archivo incluye todos los pares filtrados, sus fuentes, estadísticas y versiones.</p>
    </details>`;
   host.append(area);
   const texto=$("revisionTexto"),grupo=$("revisionGrupo"),orden=$("revisionOrden"),totales=$("revisionTotales");
   const familia=$("revisionFamilia"),patron=$("revisionPatron");
   const nombres=[...new Set(informe.detalle.map(x=>x.dictamen?.familia).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"));
   for(const nombre of nombres)familia.add(new Option(nombre,nombre));
   const lista=$("revisionLista"),paginas=$("revisionPaginas"),tam=6;
   const fmt=n=>n.toLocaleString("es-AR",{maximumSignificantDigits:12});
   let vista,indice=0;
   const bajar=button("Descargar selección JSON",()=>descargarJSON({...vista,sha256_informe:window.ECO_ESTADO.armonizacion.sha256},"decisiones_empalmes.json"));
   const limpiar=button("Limpiar selección",()=>{texto.value="";familia.value="";patron.value="";grupo.value="todos";orden.value="brecha";filtrar();texto.focus()});
   $("revisionAcciones").append(bajar,limpiar);
   function dibujar(){
    lista.replaceChildren();paginas.replaceChildren();
    const r=vista.resumen,total=Math.ceil(r.pares/tam);
    bajar.disabled=!r.pares;
    const sumados=vista.items.reduce((n,p)=>n+(p.extension?.anteriores||0),0);
    const directos=vista.items.reduce((n,p)=>n+(p.dictamen?.historia_api?.anteriores||0),0);
    totales.textContent=r.pares?fmt(r.pares)+" pares · "+fmt(r.comunes)+" observaciones comunes · "+fmt(r.anteriores)+" anteriores en datos.gob.ar · "+fmt(sumados)+" incorporados por empalme · "+fmt(directos)+" opcionales desde la API · Página "+(indice+1)+" de "+total:"Sin coincidencias. Probá otra búsqueda o limpiá la selección.";
    for(const par of vista.items.slice(indice*tam,(indice+1)*tam)){
     const s=par.estadisticas,h=par.evidencia,d=document.createElement("details"),titulo=document.createElement("summary");
     d.style.cssText="padding:10px 0;border-bottom:1px solid var(--line)";titulo.style.cssText="cursor:pointer;white-space:normal;overflow-wrap:anywhere";
     titulo.textContent=(par.dictamen?.titulo||par.nombre)+" · "+(par.extension?"Armonizada · "+fmt(par.extension.anteriores)+" incorporados":(par.dictamen?.criterio||"Separada")+(s.diferencias?" · "+fmt(100*s.max_rel)+" %":"")+" · "+fmt(h.extra_anteriores)+" anteriores");
     if(par.dictamen?.historia_api)titulo.textContent+=" · API desde "+par.dictamen.historia_api.desde.slice(0,4);
     d.append(titulo);
     mostrarDictamen(d,par);
     line(d,"Original",par.clave+" · "+par.unidad_original+" · "+par.frecuencia_original);
     line(d,"Serie en datos.gob.ar",par.id+" · "+par.unidad_masiva+" · "+par.frecuencia_masiva+" · Escala aplicada × "+par.escala);
     line(d,"Fuente",par.fuente);line(d,"Descripción de origen",h.descripcion_masiva);
     line(d,"Ventana común",s.inicio_comun+" a "+s.fin_comun+" · "+s.diferencias+" diferencias en "+s.comunes+" fechas");
     if(par.revision&&par.revision!==par.dictamen?.accion)line(d,"Qué revisar",par.revision);
     if(s.diferencias){
      line(d,"Máxima diferencia normalizada",fmt(100*s.max_rel)+" % el "+s.fecha_max_rel);
      for(const ej of s.ejemplos)line(d,ej.fecha,"Original "+fmt(ej.original)+" · datos.gob.ar a escala "+fmt(ej.masivo));
     }
     const abrir=button("Consultar ficha de fuente",async()=>{
      const request=detalle(par.id),ticket=selSeq;await request;
      if(ticket!==selSeq||!abrir.isConnected)return;
      const volver=button("Volver al par en revisión",()=>{abrir.focus();abrir.scrollIntoView({block:"center"});});
      ficha.prepend(volver);volver.focus();ficha.scrollIntoView({block:"start"});
     });
     d.append(abrir);lista.append(d);
    }
    if(total>1){
     const mover=paso=>{indice+=paso;dibujar();totales.focus();totales.scrollIntoView({block:"center"})};
     const ant=button("Pares anteriores",()=>mover(-1)),sig=button("Más pares",()=>mover(1));
     ant.disabled=indice===0;sig.disabled=indice+1===total;paginas.append(ant,sig);
    }
   }
   function filtrar(){
    indice=0;
    vista=window.ECO_MASIVO.revisarEmpalmes(informe,{texto:texto.value,grupo:grupo.value,orden:orden.value,familia:familia.value,patron:patron.value});
    dibujar();
   }
   texto.oninput=familia.onchange=orden.onchange=filtrar;
   grupo.onchange=()=>{patron.value="";filtrar()};
   patron.onchange=()=>{if(patron.value==="extendida")grupo.value="unidos";else if(patron.value)grupo.value="todos";filtrar()};
   filtrar();
  }
  if(window.ECO_ESTADO?.armonizacion){const audit=document.createElement("div");const summary=button("Auditoría de compatibilidad de catálogos",async()=>{audit.replaceChildren();try{const r=await api.armonizacion();line(audit,"Correspondencias",r.alias_registrados+" de "+r.universo_original+" claves originales");for(const [k,n] of Object.entries(r.conteos))line(audit,k.replaceAll("_"," "),String(n));if(r.extensiones){const x=r.extensiones;
   line(audit,"Historia recuperada",x.anteriores.toLocaleString("es-AR")+" observaciones anteriores a las series originales");
   line(audit,"Períodos posteriores",x.posteriores+" observaciones incorporadas · "+x.autorizadas+" series con extensión habilitada al "+x.fecha_perfil);
  }if(r.balance_api){
   const b=r.balance_api;
   line(audit,"Historia directa opcional",b.verificadas+" series originales con "+b.anteriores.toLocaleString("es-AR")+" datos anteriores de su propia API. Elegí «Historia verificada en la API» en Diagnóstico para consultarlas.");
  }line(audit,"Alcance",r.nota);const a=document.createElement("a");a.href="armonizacion.json?v="+window.ECO_ESTADO.armonizacion.sha256.slice(0,20);a.download="auditoria_armonizacion.json";a.textContent="Descargar auditoría completa";audit.append(a);revisionEmpalmes(audit,r);}catch(e){line(audit,"Error",e.message);}});status.before(summary,audit);}
  panel.addEventListener("toggle",()=>{if(panel.open&&!results.childNodes.length)buscar();});
  let resumenCargado=false;
  $("masivoFiltros")?.addEventListener("toggle",async()=>{if(resumenCargado||!$("masivoFiltros").open)return;try{const v=await api.calidad();$("masivoResumen").textContent=v.auditadas.toLocaleString("es-AR")+" series auditadas al "+v.fecha+" · "+(v.vigencia.reciente||0).toLocaleString("es-AR")+" recientes · "+(v.vigencia.historica||0).toLocaleString("es-AR")+" históricas";const cat=$("masivoCat");if(cat&&v.catalogos){for(const [k,z] of Object.entries(v.catalogos).sort())cat.add(new Option(k+" ("+z.total.toLocaleString("es-AR")+")",k));}resumenCargado=true;}catch(e){$("masivoResumen").textContent="Perfil agregado no disponible: "+e.message;}});
  const filterIds=["masivoAlerta","masivoCat","masivoF","masivoV","masivoMin","masivoMax","masivoNC","masivoCV"];
  for(const id of filterIds)$(id)?.addEventListener("change",()=>{page=0;buscar();});
  function resetFiltros(){for(const id of filterIds){const el=$(id);if(!el)continue;if(el.type==="checkbox")el.checked=false;else el.value=id==="masivoMin"?"0":"";}page=0;}
  $("masivoReset")?.addEventListener("click",()=>{resetFiltros();buscar();});
  $("masivoPreset")?.addEventListener("click",()=>{resetFiltros();$("masivoF").value="R/P1M";$("masivoV").value="reciente";$("masivoMin").value="120";$("masivoMax").value="5";$("masivoNC").checked=true;$("masivoCV").checked=true;buscar();});
  q.addEventListener("input",()=>{clearTimeout(timer);seq++;page=0;timer=setTimeout(buscar,180);});
  function dibujarNativo(){
   if(!selected||!window.ECO_NATIVO)return;
   const note=$("masivoNativoInfo"),tr=$("masivoNativoTr").value;
   try{const data=window.ECO_NATIVO.malla(selected,tr),windowN=+$("masivoNativoRango").value,visible=windowN?data.slice(-windowN):data;
   const unit=["vp","vi"].includes(tr)?"%":tr==="b100"?"índice base 100":tr==="log"?"logaritmo":selected.meta.unidad;
   A.chart("masivoNativoCanvas",{type:"line",data:{labels:visible.map(z=>fecha(z[0],selected.meta.frecuencia)),datasets:[A.ds(unit,visible.map(z=>z[1]),0,{spanGaps:false,pointRadius:0})]},options:{scales:{x:{ticks:{maxTicksLimit:10}},y:{title:{display:true,text:unit}}}}});
   note.textContent=visible.length+" de "+data.length+" períodos · "+(FREC[selected.meta.frecuencia]||selected.meta.frecuencia)+" · "+unit+" · "+(selected.meta.conversion?window.ECO_NATIVO.notaConversion(selected.meta.conversion):"Datos en su frecuencia de origen.");
   }catch(e){note.textContent=e.message;if(A.CH.masivoNativoCanvas){A.CH.masivoNativoCanvas.destroy();delete A.CH.masivoNativoCanvas;}}
  }
  $("masivoNativoTr")?.addEventListener("change",dibujarNativo);$("masivoNativoRango")?.addEventListener("change",dibujarNativo);
  async function abrir(id){location.hash="#observatorio";document.querySelector('#obsSub [data-v="cat"]').click();panel.open=true;resetFiltros();q.value=id;page=0;if(!id.startsWith("original:")&&!id.startsWith("empalme:"))await buscar();else{status.textContent="";results.replaceChildren();pag.replaceChildren();}await detalle(id);$("masivoNativo")?.scrollIntoView({block:"nearest"});}
    let abrirModelo, comparador, descargarJSON, elegirModelo, host, prepararCompleta;   // los pone «enlazar», con lo del modelo
    return {
      contexto: { A, E, $, api, model, panel, line, button, vincularReglas, q, status, ficha, pag, fichaUtilidad, buscar, detalle, abrir },
      enlazar(m) {
        ({ abrirModelo, comparador, descargarJSON, elegirModelo, host, prepararCompleta } = m);
        const { originalNativo } = m;
        A.masivo={buscar,detalle,api,abrir,modelo:model,originalNativo,preparar:prepararCompleta};
      }
    };
  };

  /* ======================================================================================================================
     pestanas · las cinco pestañas de Datos, el Explorador en su grilla y el catálogo de Empalmes · antes app26.js (sección 4)
     ====================================================================================================================== */
  ETAPAS.pestanas = function (c) {
    "use strict";
    const { A, $, esc, S, elegidas, obsSub, DATOS_TABS } = c;
    /* ---------- 4. Datos: cinco pestañas propias (Explorador, Comparaciones frecuentes, Crear variables, Frecuencias, Empalmes) ----------
       Siguen en #observatorio/cat; cada pestaña tiene su dirección (#observatorio/cat/frecuencias…) y su entrada en el historial. */
    const sec = $("observatorio"), cat = $("obsCat");
    if (sec && cat && obsSub) {
      const xpw = cat.querySelector(":scope > .xpw"), freq = $("freqPanel"), vars = $("varPanel");
      const panel = (p, ...els) => { const d = document.createElement("div"); d.className = "datos-panel"; d.dataset.p = p; els.filter(Boolean).forEach(e => d.append(e)); return d; };
      const lead = (t) => { const x = document.createElement("p"); x.className = "datos-lead"; x.textContent = t; return x; };
      const P = {
        explorador: panel("explorador", xpw),
        comparaciones: panel("comparaciones", lead("Pares y temas habituales medidos en un mismo mes: elegí la comparación, el mes y la medida. «Ver series en el explorador» las lleva al comparador con su transformación.")),
        variables: panel("variables", lead("Armá una variable nueva a partir de una serie, una fórmula o un grupo de la EPH. Queda guardada en «Mis variables» y se puede usar en el explorador y en Análisis.")),
        frecuencias: panel("frecuencias", lead("Compará series publicadas en distintas frecuencias: elegí la frecuencia de destino y la regla de cada serie; antes de aplicar se ven la cobertura y los faltantes.")),
        empalmes: panel("empalmes", lead("Series largas que unen tramos oficiales con distinta base o frecuencia. Cada una muestra sus tramos, las fechas de enlace, la fuente y el criterio del empalme."))
      };
      if (vars) P.variables.append(vars);
      if (freq) { P.frecuencias.append(freq); const sm = freq.querySelector(":scope > summary"); if (sm && sm.firstChild && sm.firstChild.nodeType === 3) sm.firstChild.textContent = "Comparar series de distintas frecuencias "; }
      if (vars) { const sv = vars.querySelector(":scope > summary"); if (sv && sv.firstChild && sv.firstChild.nodeType === 3) sv.firstChild.textContent = "Crear variables y ver «Mis variables» "; }
      const emp = document.createElement("div"); emp.id = "datosEmpalmes"; emp.className = "card emp-card"; P.empalmes.append(emp);
      const moverCorte = () => { const c = $("obsCorte"); if (c && c.parentElement !== P.comparaciones) P.comparaciones.append(c); return !!c; };
      if (!moverCorte()) new MutationObserver((_, o) => { if (moverCorte()) o.disconnect(); }).observe(cat, { childList: true, subtree: true });
      cat.prepend(...Object.values(P));
      cat.classList.add("datos-tabs");
      // los desplegables pasan a ser el contenido de su pestaña: quedan abiertos y su título funciona como encabezado
      const fijos = () => [$("obsCorte"), freq, vars].filter(Boolean);
      const fijar = d => { if (!d.open) d.open = true; };
      document.addEventListener("click", e => { const s = e.target.closest("summary"); if (s && fijos().includes(s.parentElement) && cat.classList.contains("datos-tabs")) e.preventDefault(); }, true);
      fijos().forEach(fijar);
      window.addEventListener("load", () => fijos().forEach(d => { fijar(d); d.addEventListener("toggle", () => fijar(d)); }));

      // la barra de pestañas, con el mismo comportamiento que las de los demás módulos (en celular, «Ver pestañas»)
      const tabs = document.createElement("div"); tabs.className = "sub"; tabs.id = "datosSub";
      DATOS_TABS.forEach(([v, t]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.v = v || "explorador"; b.textContent = t; b.setAttribute("aria-pressed", "false"); tabs.append(b); });
      sec.insertBefore(tabs, obsSub.nextSibling);
      if (A.uxMontarPestanas) A.uxMontarPestanas(tabs, sec);
      const toggleDatos = tabs.previousElementSibling && tabs.previousElementSibling.matches(".pest-toggle") ? tabs.previousElementSibling : null;
      if (toggleDatos) toggleDatos.classList.add("datos-toggle");

      let actual = "explorador";
      const desdeHash = () => { const m = location.hash.match(/^#observatorio\/cat(?:\/([a-z]+))?/); return m ? (P[m[1]] ? m[1] : "explorador") : null; };
      function mostrar(p, empujar) {
        if (!P[p]) p = "explorador";
        actual = p;
        Object.entries(P).forEach(([k, d]) => { d.hidden = k !== p; });
        tabs.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === p)));
        if (p === "empalmes") pintarEmpalmes();
        if (p !== "explorador") fijos().forEach(fijar);
        const h = "#observatorio/cat" + (p === "explorador" ? "" : "/" + p);
        if (empujar && location.hash !== h) location.hash = h;
      }
      A.datosPestana = p => mostrar(p, true);
      tabs.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) mostrar(b.dataset.v, true); });
      const sincronizar = () => { const p = desdeHash(); if (p) mostrar(p, false); };
      window.addEventListener("hashchange", () => setTimeout(sincronizar, 0));
      setTimeout(sincronizar, 0);   // después de definir el resto del bloque (Empalmes)
      // una acción de otra pestaña que carga series en el comparador lleva al Explorador para ver el resultado
      let ultimoClic = 0;
      cat.addEventListener("click", e => { if (!e.target.closest('.datos-panel[data-p="explorador"]')) ultimoClic = Date.now(); }, true);
      const xpSel = $("xpSel"), nativo = $("masivoNativo");
      const alExplorador = () => { if (actual !== "explorador" && Date.now() - ultimoClic < 2500) mostrar("explorador", true); };
      if (xpSel) new MutationObserver(alExplorador).observe(xpSel, { childList: true, subtree: true });
      if (nativo) new MutationObserver(() => { if (!nativo.hidden) alExplorador(); }).observe(nativo, { attributes: true, attributeFilter: ["hidden"] });

      /* ---------- 4.1 Explorador: selector arriba, comparador y ficha 2 a 1, salida al pie ---------- */
      const aside = xpw && xpw.querySelector(":scope > aside.xpl"), xpm = xpw && xpw.querySelector(":scope > .xpm");
      if (aside && xpm) {
        aside.classList.add("xp-selector");
        const cab = document.createElement("div"); cab.className = "xp-selcab";
        cab.innerHTML = '<h3>Elegí las series</h3><button type="button" class="btn alt" id="xpLista" aria-expanded="true" aria-controls="xpTab">Ocultar la lista</button>';
        aside.prepend(cab);
        const fila = document.createElement("div"); fila.className = "xp-filtros";
        const buscar = $("xpQ") && $("xpQ").closest("label"), xpf = aside.querySelector(":scope > .xpf"), mas = $("masivoPanel");
        if (buscar) { buscar.classList.add("xp-buscar"); fila.append(buscar); }
        if (xpf) fila.append(xpf);
        cab.after(fila);
        if (mas) { const sm = mas.querySelector(":scope > summary"); if (sm) sm.textContent = "Más filtros: calidad, cobertura y vigencia"; fila.after(mas); }
        const listaBtn = $("xpLista"), lista = aside.querySelector(".xplist"), pag = $("xpPag");
        let listaAbierta = null;   // null: automática (abierta sin series elegidas o con una búsqueda escrita)
        const pintarLista = () => {
          // v51: la lista se abre desde el buscador (al escribir) o con «Ver el catálogo»; cerrada, la vista abre directo en el comparador
          const ver = listaAbierta != null ? listaAbierta : !!($("xpQ") && $("xpQ").value.trim());
          if (lista) lista.hidden = !ver; if (pag) pag.hidden = !ver;
          listaBtn.textContent = ver ? "Ocultar la lista" : "Ver el catálogo de series"; listaBtn.setAttribute("aria-expanded", String(ver));
        };
        listaBtn.addEventListener("click", () => { listaAbierta = !(lista && !lista.hidden); pintarLista(); });
        if ($("xpQ")) $("xpQ").addEventListener("input", () => { listaAbierta = null; pintarLista(); });

        // tarjeta del comparador: título según la selección, «Agregar serie» y «Guardar comparación» arriba
        const card = [...xpm.children].find(c => c.matches(".card") && c.querySelector("#xpSel"));
        const ficha = $("xpFicha");
        xpm.classList.add("xp-trabajo");
        if (card) {
          card.classList.add("xp-comparador");
          const barraT = card.querySelector(".prevbar"), h3 = barraT && barraT.querySelector("h3"), acc = barraT && barraT.querySelector(".xpacc");
          if (h3) h3.id = "xpTitulo";
          const agregar = document.createElement("button"); agregar.type = "button"; agregar.className = "btn alt"; agregar.id = "xpAgregar"; agregar.textContent = "+ Agregar serie";
          agregar.addEventListener("click", () => { listaAbierta = true; pintarLista(); aside.scrollIntoView({ block: "start", behavior: "smooth" }); setTimeout(() => $("xpQ") && $("xpQ").focus({ preventScroll: true }), 250); });
          const g = $("xpGuardar"); if (g) g.textContent = "Guardar comparación";
          const arriba = document.createElement("span"); arriba.className = "xpacc xp-arriba"; arriba.append(agregar); if (g) arriba.append(g); if ($("xpLimpiar")) arriba.append($("xpLimpiar"));
          if (acc) acc.after(arriba); else if (barraT) barraT.append(arriba);
          const salida = document.createElement("div"); salida.className = "xp-salida";
          salida.innerHTML = '<p class="xp-vacio" id="xpVacio">Agregá una serie para continuar.</p><span class="xp-desc"><span class="small mute">Descargar</span></span><span class="xp-fin"></span>';
          const desc = salida.querySelector(".xp-desc"), fin = salida.querySelector(".xp-fin");
          ["xpCsv", "xpXls", "xpPng"].forEach(id => $(id) && desc.append($(id)));
          const inf = $("xpInf"), eco = $("xpEco");
          if (inf) { inf.classList.add("xp-link"); fin.append(inf); }
          if (eco) { eco.textContent = "Abrir en Análisis"; eco.classList.remove("alt"); eco.classList.add("xp-prim"); fin.append(eco); }
          card.append(salida);
          if (acc && !acc.children.length) acc.remove();
          // v80 (V03): tras un ejemplo, los controles de edición quedan plegados y el gráfico aparece debajo de los nombres de las series
          const editar = document.createElement("button"); editar.type = "button"; editar.className = "btn alt"; editar.id = "xpEditar"; editar.textContent = "Editar series"; editar.hidden = true; editar.setAttribute("aria-controls", "xpSel");
          const nombres = document.createElement("p"); nombres.className = "xp-nombres small"; nombres.id = "xpNombres"; nombres.hidden = true;
          if (barraT) barraT.after(nombres);
          arriba.prepend(editar);
          A.xpPlegar = on => { card.classList.toggle("xp-plegado", !!on); editar.hidden = !on; editar.setAttribute("aria-expanded", String(!on)); nombres.hidden = !on;
            if (on) nombres.textContent = elegidas().map(k => (S()[k] || {}).n || k).join(" · "); };
          editar.addEventListener("click", () => { A.xpPlegar(false); const c = xpSel.querySelector("select, button, input"); if (c) c.focus(); });
          agregar.addEventListener("click", () => A.xpPlegar(false));
          if (g) g.title = "Guarda en Mis trabajos las series de esta comparación, con sus transformaciones, frecuencia y período. Es lo mismo que «Guardar análisis», arriba.";
          const titular = () => {
            const ks = elegidas();
            if (h3) h3.textContent = ks.length === 1 ? ((S()[ks[0]] || {}).n || "Serie elegida") : "Comparador de series";
            salida.classList.toggle("sin-series", !ks.length); card.classList.toggle("sin-series", !ks.length);
            // la ficha muestra la serie activa: si la que estaba a la vista ya no está en el comparador, pasa a la primera elegida
            if (ks.length && A.xpVerFicha && A.xpFichaActual && !ks.includes(A.xpFichaActual())) A.xpVerFicha(ks[0]);
            pintarLista();
          };
          if (xpSel) new MutationObserver(titular).observe(xpSel, { childList: true, subtree: true, characterData: true });
          titular(); window.addEventListener("load", titular);
        }
        if (ficha) ficha.classList.add("xp-ficha");
        pintarLista();
      }

      /* ---------- 4.2 Empalmes: catálogo de series largas con sus tramos, fechas de enlace, fuente y criterio ---------- */
      const FREC = { "R/P1D": "Diaria", "R/P1W": "Semanal", "R/P1M": "Mensual", "R/P3M": "Trimestral", "R/P6M": "Semestral", "R/P1Y": "Anual" };
      const fecha = (d, fr) => { if (!/^\d{4}-\d{2}/.test(d || "")) return d || ""; const y = d.slice(0, 4), m = +d.slice(5, 7);
        if (fr === "R/P1Y") return y; if (fr === "R/P3M") return Math.ceil(m / 3) + "T" + y; if (fr === "R/P6M") return (m <= 6 ? "1S" : "2S") + y;
        return ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][m - 1] + " " + y; };
      const nfmt = (x, d) => x == null || !isFinite(x) ? "—" : Number(x).toLocaleString("es-AR", { maximumFractionDigits: d == null ? 4 : d });
      const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      let EMP = null, empSel = null, empPag = 0, empMontado = false;
      function pintarEmpalmes() {
        if (!empMontado) {
          empMontado = true;
          emp.innerHTML = `<div class="emp-filtros"><label class="emp-q">Buscar<input type="search" id="empQ" placeholder="Nombre, fuente o tema (IPC, salarios, exportaciones…)"></label>
            <label>Frecuencia<select id="empF"><option value="">Todas</option><option value="R/P1M">Mensual</option><option value="R/P3M">Trimestral</option><option value="R/P6M">Semestral</option><option value="R/P1Y">Anual</option></select></label>
            <label>Uso<select id="empO"><option value="">Todas</option><option value="amplia">Amplían una serie de la plataforma</option><option value="larga">Series largas del catálogo ampliado</option></select></label></div>
            <p class="small mute" id="empN" role="status">Cargando el catálogo de series empalmadas…</p>
            <div class="emp-cuerpo"><div class="emp-lista"><ul id="empLista"></ul><div class="xppag" id="empPag"></div></div><div class="emp-detalle" id="empDetalle"><p class="note">Elegí una serie de la lista para ver sus tramos y el criterio del empalme.</p></div></div>`;
          ["empQ", "empF", "empO"].forEach(id => $(id).addEventListener(id === "empQ" ? "input" : "change", () => { empPag = 0; listarEmp(); }));
          $("empLista").addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if (b) detalleEmp(b.dataset.id); });
          $("empPag").addEventListener("click", e => { const b = e.target.closest("button[data-pg]"); if (b) { empPag = +b.dataset.pg; listarEmp(); } });
          const api = A.masivo && A.masivo.api && A.masivo.api.empalmes;
          (api ? api() : Promise.resolve(null)).then(e => {
            EMP = e;
            if (!e) { $("empN").textContent = "El catálogo de series empalmadas se publica junto con el sitio y no está disponible en esta copia."; return; }
            listarEmp();
          });
        }
      }
      function filtradas() {
        if (!EMP) return [];
        const q = norm($("empQ").value).split(/\s+/).filter(Boolean), f = $("empF").value, o = $("empO").value;
        return EMP.lista.filter(m => (!f || m.frecuencia === f) && (!o || (o === "amplia" ? !!(m.clave_original && S()[m.clave_original]) : !(m.clave_original && S()[m.clave_original])))
          && q.every(w => norm(m.titulo + " " + (m.fuente || "") + " " + (m.descripcion || "") + " " + (m.clave_original || "")).includes(w)))
          .sort((a, b) => (b.clave_original && S()[b.clave_original] ? 1 : 0) - (a.clave_original && S()[a.clave_original] ? 1 : 0) || a.titulo.localeCompare(b.titulo, "es"));
      }
      const PAG = 25;
      function listarEmp() {
        const L = filtradas(), n = L.length, pags = Math.max(1, Math.ceil(n / PAG)); if (empPag >= pags) empPag = pags - 1;
        $("empN").textContent = n ? `${nfmt(n, 0)} series empalmadas${n !== EMP.lista.length ? " de " + nfmt(EMP.lista.length, 0) : ""}. Primero las que amplían la historia de una serie de la plataforma.` : "No hay series empalmadas con esos filtros. Probá con otro nombre o quitá un filtro.";
        $("empLista").innerHTML = L.slice(empPag * PAG, (empPag + 1) * PAG).map(m => {
          const amp = m.clave_original && S()[m.clave_original];
          return `<li><button type="button" data-id="${esc(m.id)}" aria-pressed="${m.id === empSel}"><b>${esc(m.titulo.replace(/ · serie larga empalmada$/, ""))}</b><small>${esc(FREC[m.frecuencia] || m.frecuencia)} · ${esc(fecha(m.inicio, m.frecuencia))} a ${esc(fecha(m.fin, m.frecuencia))} · ${(m.tramos || []).length} tramos${amp ? " · amplía «" + esc(S()[m.clave_original].n) + "»" : ""}</small><small class="mute">${esc(m.fuente || "")}</small></button></li>`;
        }).join("");
        $("empPag").innerHTML = pags > 1 ? `<button type="button" class="btn alt" data-pg="${Math.max(0, empPag - 1)}"${empPag ? "" : " disabled"}>‹ Anterior</button><span class="small mute">Página ${empPag + 1} de ${pags}</span><button type="button" class="btn alt" data-pg="${Math.min(pags - 1, empPag + 1)}"${empPag < pags - 1 ? "" : " disabled"}>Siguiente ›</button>` : "";
      }
      function detalleEmp(id) {
        const m = EMP && EMP.porId.get(id); if (!m) return;
        empSel = id; $("empLista").querySelectorAll("button[data-id]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.id === id)));
        const tr = (m.tramos || []).slice(), reciente = tr.find(t => /reciente/.test(t.papel || "")) || tr[0], amp = m.clave_original && S()[m.clave_original];
        const orig = reciente ? reciente.desde : m.inicio;
        const fila = t => { const c = t.controles; return `<tr><td>${esc(t.titulo || t.id)}<small class="mute">${esc(t.papel || "")}</small></td><td>${esc(t.base || "—")}</td><td>${esc(fecha(t.desde, m.frecuencia))}</td><td>${esc(fecha(t.hasta, m.frecuencia))}</td><td class="num">${nfmt(t.coeficiente, 4)}</td><td>${c ? esc(nfmt(c.solapamiento, 0) + " períodos en común; diferencia de variación " + nfmt(c.dif_variacion_pp, 2) + " p.p.") : "Tramo de referencia"}</td></tr>`; };
        const met = m.metodo || {};
        $("empDetalle").innerHTML = `<h3>${esc(m.titulo.replace(/ · serie larga empalmada$/, ""))}</h3>
          <p class="small">${esc(m.descripcion || "")}</p>
          <dl class="emp-datos"><div><dt>Fuente</dt><dd>${esc(m.fuente || "—")}</dd></div><div><dt>Unidad</dt><dd>${esc(m.unidad || "—")}</dd></div><div><dt>Frecuencia</dt><dd>${esc(FREC[m.frecuencia] || m.frecuencia)}</dd></div>
          <div><dt>Historia original</dt><dd>${esc(fecha(orig, m.frecuencia))} a ${esc(fecha(m.fin, m.frecuencia))}</dd></div><div><dt>Historia extendida</dt><dd>${esc(fecha(m.inicio, m.frecuencia))} a ${esc(fecha(m.fin, m.frecuencia))} · ${nfmt(m.n, 0)} datos</dd></div>
          ${amp ? `<div><dt>Serie de la plataforma</dt><dd>${esc(S()[m.clave_original].n)}</dd></div>` : ""}</dl>
          <div class="cv sm"><canvas id="empGrafico" aria-label="Serie empalmada: historia original y extendida"></canvas></div>
          <p class="small mute" id="empGrafNota"></p>
          <div class="scroll"><table class="stack emp-tramos"><thead><tr><th>Tramo</th><th>Base</th><th>Desde</th><th>Hasta</th><th>Coeficiente</th><th>Control del enlace</th></tr></thead><tbody>${tr.map(fila).join("")}</tbody></table></div>
          <details class="meto"><summary>Criterio del empalme</summary><p class="small">${esc(met.descripcion || "Encadenamiento de tramos oficiales.")}</p>${met.tolerancias ? `<p class="small mute">Tolerancias: cociente ${nfmt(met.tolerancias.cociente * 100, 1)}%, variación ${nfmt(met.tolerancias.variacion_pp, 1)} p.p.${met.tolerancias.tasa_puntos != null ? ", tasas " + nfmt(met.tolerancias.tasa_puntos, 1) + " puntos" : ""}. Método ${esc(met.version || "")}.</p>` : ""}${(m.descartes || []).length ? `<p class="small mute">${m.descartes.length} tramos descartados por no cumplir las tolerancias.</p>` : ""}<p class="small"><a href="#ayuda">Ver las guías de métodos</a></p></details>
          <p class="emp-acciones"><button type="button" class="btn xp-prim" id="empUsar">Usar esta versión</button><span class="small mute">${amp ? "Se agrega «" + esc(S()[m.clave_original].n) + "» al comparador con su historia empalmada." : "Se abre su ficha en el Explorador, desde donde se agrega al análisis."}</span></p>`;
        $("empUsar").addEventListener("click", () => {
          if (amp) { const h = $("xpHist"); if (h && !h.checked) { h.checked = true; h.dispatchEvent(new Event("change")); } mostrar("explorador", true); if (!elegidas().includes(m.clave_original) && A.xpAgregar) A.xpAgregar(m.clave_original); }
          else if (A.masivo && A.masivo.abrir) { mostrar("explorador", true); A.masivo.abrir(id); }
        });
        graficoEmp(m, orig);
      }
      function graficoEmp(m, orig) {
        const nota = $("empGrafNota"); if (!A.masivo || !A.masivo.api || !A.masivo.api.serie || !A.chart) return;
        nota.textContent = "Cargando la serie…";
        A.masivo.api.serie(m.id).then(z => {
          if (empSel !== m.id) return;
          const obs = (z.observaciones || []).filter(o => o && o[1] != null), L = obs.map(o => fecha(o[0], m.frecuencia));
          const ext = obs.map(o => o[0] < orig ? o[1] : null), ori = obs.map(o => o[0] >= orig ? o[1] : null);
          const i0 = ori.findIndex(v => v != null); if (i0 > 0) ext[i0] = ori[i0];   // la línea extendida llega hasta el primer dato original
          A.chart("empGrafico", { type: "line", data: { labels: L, datasets: [A.ds("Historia extendida (tramos anteriores encadenados)", ext, 1, { pointRadius: 0, borderDash: [5, 4] }), A.ds("Historia original (tramo más reciente)", ori, 0, { pointRadius: 0 })] }, options: { scales: { x: { ticks: { maxTicksLimit: 9 } } } } });
          nota.textContent = "La línea punteada es la historia agregada con los tramos anteriores; la continua, el tramo oficial más reciente.";
        }).catch(e => { if (empSel === m.id) nota.textContent = "No se pudo cargar la serie: " + e.message; });
      }
    }
  };
})();
