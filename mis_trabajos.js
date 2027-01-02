// mis_trabajos.js · v71: el código de Mis trabajos (Guardados e Informes) en un solo archivo.
// Antes estaba en app4.js («Guardar análisis», proyectos y exportación reproducible), app11.js (informes), app24.js (Guardados),
// app28.js (tabla de Guardados y elección de informe) e informes_modulos.js (informes de cada módulo). El código es el mismo,
// copiado tal cual; cada parte corre exactamente donde corría antes: app28.js llama a la suya con ECO_TRABAJOS.correr(nombre,
// contexto), e index.html llama a las demás donde estaban sus archivos. El motor de los informes sigue aparte, en informes.js.
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_TRABAJOS = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Mis trabajos: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* ======================================================================================================================
     proyectos · «Guardar análisis», proyectos guardados en el navegador y exportación reproducible en Python · antes app4.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.proyectos = function () {
    // Exportación reproducible (script de Python que replica la regresión) y proyectos guardados en el navegador.
    const A = window.APP, { E, SR, $, esc } = A;
    const VERSION = "alfa 0.1 (v32)";
    const DATOS = () => "series hasta " + E.lab(SR.idx[SR.idx.length - 1]) + "; EPH hasta " + window.EPH_POB.q[window.EPH_POB.q.length - 1] + "; mercado del " + window.ECO_MERC.fechaFut;

    function download(name, text, type = "text/plain") {
      const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" })), a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
    }
    const pyNum = v => v == null || !isFinite(v) ? "nan" : (Math.abs(v) < 1e-300 ? "0" : String(+v.toPrecision(15)));
    const pyStr = s => JSON.stringify(String(s));

    /* ---------- Script de Python que replica una regresión lineal (el generador está en core2.js) ---------- */
    A.reproScript = spec => E.reproScript(Object.assign({ version: VERSION, datos: DATOS(), fecha: new Date().toISOString().slice(0, 10) }, spec));
    // Agrega (o actualiza) un botón de exportación debajo del elemento indicado
    A.reproBtn = function (afterId, file, specFn) {
      const host = $(afterId); if (!host) return; let b = $(afterId + "Repro");
      if (!b) { host.insertAdjacentHTML("afterend", `<p style="margin:10px 0"><button class="btn alt" id="${afterId}Repro">Exportar script de Python que replica esta regresión</button></p>`); b = $(afterId + "Repro"); }
      b.onclick = () => { const s = specFn(); if (!s) return; download(file, A.reproScript(s), "text/x-python"); };
    };

    /* ---------- Proyectos: guardar y recuperar la configuración de la plataforma ---------- */
    // Esquema versionado. Se guardan la vista, las subpestañas y todos los controles de la vista (también los que se crean
    // dinámicamente, como las listas de regresores), más un resumen de los resultados para verificar la restauración.
    // No se guardan los datos del usuario: de un CSV se registran solo el nombre y una huella para pedir que se vuelva a cargar.
    const KEY = "ecoarg.proyectos.v1", SCHEMA = 2;
    const lsGet = () => { try { const x=JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(x)?x:null; } catch (e) { return null; } };
    const lsSet = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; } };
    // Revisión 15 (177): una lista de proyectos dañada no se pisa al guardar: se aparta una copia para poder recuperarla
    try { const crudo = localStorage.getItem(KEY); if (crudo != null && lsGet() == null) { localStorage.setItem(KEY + ".danado." + Date.now(), crudo); localStorage.removeItem(KEY); } } catch (e) { /* sin almacenamiento */ }
    let memo = []; // si el navegador no permite guardar, los proyectos viven mientras la página esté abierta
    const ctlKey = el => el.id ? el.id : (() => { const c = el.parentElement && el.parentElement.closest("[id]"); return c ? c.id + "::" + (el.name || el.value) : null; })();
    const ctlsIn = root => [...root.querySelectorAll("input, select, textarea")].filter(el => el.type !== "file" && el.type !== "password" && !el.closest("[data-efimero]") && ctlKey(el));
    const section = () => document.querySelector("main section.on") || document.querySelector("main section");
    const resumen = () => { const sec = section(); if (!sec) return ""; const vis = [...sec.querySelectorAll(".tiles, table")].filter(el => el.offsetParent !== null && !el.closest("[data-privado]")); return vis.map(el => el.innerText.replace(/\s+/g, " ").trim()).join(" | ").slice(0, 4000); };
    function snapshot(nombre) {
      const sec = section(), ctl = {};
      if (window.ECO_LLENADO) ECO_LLENADO.completarEn(sec);   // v65: las listas ocultas, completas antes de guardar
      ctlsIn(sec).forEach(el => { if (el.type === "checkbox" && /^fx_/.test(el.value) && !el.checked) return; ctl[ctlKey(el)] = el.type === "checkbox" || el.type === "radio" ? el.checked : el.value; });
      const subs = {}; sec.querySelectorAll(".sub[id]").forEach(nv => { const b = nv.querySelector('button[aria-pressed="true"]'); if (b) subs[nv.id] = b.dataset.v; });
      const csv = A.csvInfo ? A.csvInfo() : null;
      // La versión del código y la de los datos se guardan por separado; la de los datos es una huella de todas las observaciones.
      const espec = sec.id === "econometria" && A.especActiva && ctl.tsY && /^esp\d+$/.test(ctl.tsY) ? A.especActiva() : null;
      // fórmulas propias que usa el proyecto, con sus dependencias (las del explorador quedan dentro del archivo)
      const usados = new Set(); Object.entries(ctl).forEach(([k, v]) => { if (typeof v === "string" && /^fx_/.test(v)) usados.add(v); const m = /::(fx_[A-Za-z0-9_]+)$/.exec(k); if (m && v === true) usados.add(m[1]); });
      if (espec) espec.series.forEach(z => { const k = typeof z === "string" ? z : z.k; if (/^fx_/.test(k)) usados.add(k); });
      const expl = sec.id === "observatorio" && A.xpEstado ? A.xpEstado() : null;  // revisión 14: el análisis del explorador, con su transformación por serie
      if (expl) expl.series.forEach(z => { if (/^fx_/.test(z.k)) usados.add(z.k); });
      const formulas = A.fxDefs && usados.size ? A.fxDefs([...usados]) : [];
      const resultado=sec.id==="econometria"&&ctl.ecoMenu==="ts"?A.tsResultado:sec.id==="microdatos"&&subs.mdSub==="micro"?A.microResultado:null;
      // v75 · UX04: además de la sección se guarda la ruta completa (#observatorio/cat es Datos, no Panorama)
      return { resultado:resultado?JSON.parse(JSON.stringify(resultado)):null, schema: SCHEMA, nombre, fecha: new Date().toISOString(), version: VERSION, datos: DATOS(), idDatos: E.dataId(), hash: "#" + sec.id, ruta: location.hash, subs, ctl, csv, espec, expl, formulas, res: resumen() };
    }
    const wait = ms => new Promise(r => setTimeout(r, ms));
    // v75 · UX04: una sola forma de mostrar la fecha (hora de la Argentina) y el lugar de un trabajo guardado, para el diálogo,
    // la lista de Guardados y la confirmación
    const FMT_AR = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
    A.fechaTrabajo = f => { const s = String(f || ""), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) return m[3] + "/" + m[2] + "/" + m[1]; const d = new Date(s); if (!s || isNaN(d)) return ""; return FMT_AR.format(d).replace(",", ""); };
    const LUGAR = { "#observatorio": "Panorama", "#finanzas": "Mercados", "#econometria": "Análisis", "#microdatos": "Empleo e ingresos", "#modelos": "Simulación", "#empresas": "Empresas" };
    const DATOS_LUGAR = { "": "Comparación", comparaciones: "Comparaciones frecuentes", variables: "Crear variables", frecuencias: "Frecuencias", empalmes: "Empalmes" };
    A.lugarTrabajo = p => { const r = String(p.ruta || ""), datos = /^#observatorio\/cat(\/|$)/.test(r) || (!p.ruta && p.hash === "#observatorio" && p.subs && p.subs.obsSub === "cat");
      return datos ? "Datos · " + (DATOS_LUGAR[r.split("/")[2] || ""] || "Comparación") : (LUGAR[p.hash] || p.hash || ""); };
    const loading = () => [...document.querySelectorAll('main section.on [id$="Load"]')].some(el => !el.hidden && el.offsetParent !== null && /Cargando/.test(el.textContent));
    // v67: controles de la vista de series de Panorama, retirada; un trabajo guardado antes que los traiga no cuenta como faltante
    const RETIRADOS = new Set(["obsA", "obsB", "obsFrom", "obsTo", "obsAt", "obsBt", "obsSame"]);
    function apply(p, kinds) {
      if (window.ECO_LLENADO) ECO_LLENADO.completarTodo();   // v65: las listas ocultas, completas antes de restaurar
      let n = 0, miss = 0;
      // v32: un índice por contenedor (con más de mil series, buscar casilla por casilla volvía lenta la restauración)
      const idxC = {}, enC = (c, nombre) => { if (!idxC[c]) { idxC[c] = new Map(); for (const x of document.querySelectorAll("#" + CSS.escape(c) + " input, #" + CSS.escape(c) + " select")) { const q = x.name || x.value; if (!idxC[c].has(q)) idxC[c].set(q, x); } } return idxC[c].get(nombre); };
      for (const [key, v] of Object.entries(p.ctl)) {
        const el = key.includes("::") ? enC(key.split("::")[0], key.split("::").slice(1).join("::")) : $(key);
        // v31: una casilla desmarcada o un campo vacío que no existe en este navegador (serie de otra sesión, columna de un CSV propio, conversión cambiaria) no cambia el análisis
        if (!el) { if (RETIRADOS.has(key) || v === false || v === "" || key.includes("::fx_") || (p.csv && /^(cvX|cvZ)::/.test(key))) continue; miss++; continue; }
        const kind = el.tagName === "SELECT" ? "select" : el.type === "checkbox" || el.type === "radio" ? "check" : "input";
        if (!kinds.includes(kind)) continue;
        if (kind === "check") { if (el.checked !== v) { el.checked = !!v; el.dispatchEvent(new Event("change", { bubbles: true })); n++; } }
        else if (el.value !== String(v)) {
          // v26: una serie transformada desde el selector (serie__vi, etc.) se vuelve a crear antes de elegirla
          if (kind === "select" && /__(vp|vi|log|dif)$/.test(String(v)) && A.serieVirtual && ![...el.options].some(o => o.value === String(v))) { const [b, t] = String(v).split("__"); if (A.SR.S[b]) el.add(new Option("", A.serieVirtual(b, t))); }
          el.value = String(v); el.dispatchEvent(new Event(kind === "select" ? "change" : "input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); n++; }
      }
      return { n, miss };
    }
    async function restore(p) {
      $("pjMsg").textContent = "Restaurando…";
      if (location.hash !== p.hash) { location.hash = p.hash; await wait(150); }
      // Las fórmulas propias del proyecto se importan primero (en orden de dependencias y sin sobrescribir las locales)
      let importadas = 0;
      if (p.formulas && p.formulas.length) { try { importadas = A.fxImportar(p.formulas).nuevas; } catch (e) { $("pjMsg").textContent = "No se pudo restaurar el proyecto: " + e.message + "."; return { same: false, miss: 1, error: e.message }; } }
      // Una especificación del explorador se vuelve a armar antes de aplicar los controles, para que existan sus variables
      if (p.espec && A.aplicarEspecUI && !A.aplicarEspecUI(p.espec)) $("pjMsg").textContent = "La especificación del explorador usa series que no existen en esta versión.";
      for (const [nv, v] of Object.entries(p.subs || {})) { const b = document.querySelector(`#${CSS.escape(nv)} button[data-v="${CSS.escape(v)}"]`); if (b && b.getAttribute("aria-pressed") !== "true") { b.click(); await wait(120); } }
      // Las casillas de fórmulas no usadas pueden existir solo en el perfil destino.
      for (const el of ctlsIn(section())) if (el.type === "checkbox" && /^fx_/.test(el.value) && !(ctlKey(el) in p.ctl) && el.checked) { el.checked = false; el.dispatchEvent(new Event("change", {bubbles:true})); }
      // Orden determinista: primero los desplegables (que pueden rehacer listas), después los campos y al final las casillas.
      // Se repite cuando terminan las cargas asíncronas de microdatos, porque algunas listas se arman después de cargar.
      let last = { miss: 0 };
      const microGuardado = /^eph-(mco|logit|probit|cuantil)-v1$/.test(p.resultado?.tipo||"") && A.microRestaurar;
      for (let pass = 0; !microGuardado && pass < 3; pass++) {
        apply(p, ["select"]); await wait(80); apply(p, ["input"]); await wait(80); last = apply(p, ["check"]);
        for (let i = 0; i < 80 && loading(); i++) await wait(100);
        await wait(250);
      }
      if (p.expl && A.xpRestaurar && !A.xpRestaurar(p.expl)) $("pjMsg").textContent = "El análisis del explorador usa series que no existen en esta versión.";
      const msgs = [];
      if (importadas) msgs.push(`Se importaron ${importadas} fórmula${importadas > 1 ? "s" : ""} propia${importadas > 1 ? "s" : ""} del proyecto.`);
      if (p.csv && p.csv.hash) { const cur = A.csvInfo ? A.csvInfo() : null; if (!cur || cur.hash !== p.csv.hash) msgs.push(`Este proyecto usa el archivo «${p.csv.nombre}»: volvé a cargarlo en Tus datos para recuperar la estimación (los datos propios no se guardan en el proyecto).`); }
      if (p.datos !== DATOS()) msgs.push(`Se guardó con otros datos (${p.datos}).`);
      if (p.idDatos) {
        const cur = E.dataId(), dif = Object.keys(p.idDatos.partes || {}).filter(k => k in cur.partes && cur.partes[k] !== p.idDatos.partes[k]);  // v56: los bloques que se cargan a pedido y todavía no llegaron no cuentan como cambio
        // 1) manifiesto canónico: compara los archivos publicados aunque no estén cargados
        if (p.idDatos.canon && cur.canon && p.idDatos.canon !== cur.canon) {
          const fa = p.idDatos.archivos || {}, fb = cur.archivos || {}, cambios = Object.keys({ ...fa, ...fb }).filter(f => fa[f] !== fb[f]);
          msgs.push(`Los datos publicados cambiaron desde que se guardó el proyecto (${cambios.length} archivos: ${cambios.slice(0, 6).join(", ")}${cambios.length > 6 ? "…" : ""}).`);
        }
        // 2) bloques cargados en memoria (también detecta datos modificados sin volver a publicar)
        const qDif = ["eph", "hog"].flatMap(b => Object.keys(p.idDatos[b] || {}).filter(q => cur[b] && cur[b][q] && cur[b][q] !== p.idDatos[b][q]).map(q => (b === "hog" ? "hogares " : "personas ") + q));
        const qFalta = ["eph", "hog"].flatMap(b => Object.keys(p.idDatos[b] || {}).filter(q => !(cur[b] && cur[b][q])).map(q => (b === "hog" ? "hogares " : "personas ") + q));
        if (dif.length) msgs.push(`Los datos cambiaron desde que se guardó el proyecto aunque la cobertura sea la misma (bloques: ${dif.join(", ")}; identificador ${p.idDatos.id} → ${cur.id}).`);
        if (qDif.length) msgs.push(`Cambiaron los microdatos de ${qDif.join(", ")}.`);
        if (qFalta.length) msgs.push(`El proyecto usaba microdatos de ${qFalta.join(", ")}, que no están cargados ahora.`);
      } else msgs.push("El proyecto es de una versión anterior y no tiene identificador de datos: no se puede comprobar si cambiaron las observaciones.");
      if (p.version && p.version !== VERSION) msgs.push(`Se guardó con la versión ${p.version} del código; esta es la ${VERSION}.`);
      if (last.miss) msgs.push(`${last.miss} controles del proyecto no existen en esta versión: la restauración es parcial.`);
      if(microGuardado) { await A.microRestaurar(p.resultado.spec); if(!A.microResultado) { last.miss++; msgs.push("No se completó la reestimación de este análisis EPH guardado; revisá su mensaje."); } }
      const now = resumen(), same = !last.miss && p.res && now === p.res;
      if (!same && p.res) msgs.push("Resumen guardado: " + p.res.slice(0, 300) + (p.res.length > 300 ? "…" : ""));
      msgs.unshift(same ? "Proyecto restaurado: los resultados coinciden con los guardados." : last.miss || (p.csv && p.csv.hash) ? "Restauración parcial." : "Configuración restaurada, pero los resultados no coinciden con los guardados (cambiaron los datos o la versión).");
      $("pjMsg").textContent = msgs.join(" ");
      return { same, miss: last.miss };
    }
    A.pjSnapshot = snapshot; A.pjRestore = restore;
    function valid(p) {
      if (!p || typeof p !== "object" || typeof p.hash !== "string" || !/^#[a-z]+$/.test(p.hash) || !p.ctl || typeof p.ctl !== "object") return false;
      for (const [k, v] of Object.entries(p.ctl)) if (typeof k !== "string" || k.length > 200 || !(typeof v === "string" || typeof v === "boolean") || (typeof v === "string" && v.length > 2000)) return false;
      if (p.subs && (typeof p.subs !== "object" || Object.values(p.subs).some(v => typeof v !== "string"))) return false;
      if (p.formulas != null && (!Array.isArray(p.formulas) || p.formulas.length > 50 || p.formulas.some(d => !d || typeof d.key !== "string" || !/^fx_[A-Za-z0-9_]{1,60}$/.test(d.key) || typeof d.expr !== "string" || d.expr.length > 4000 || typeof d.nombre !== "string"))) return false;
      if(p.resultado!=null){const r=p.resultado;if(!r||typeof r!=="object"||!Number.isInteger(r.n)||r.n<1||!(r.r2===null||Number.isFinite(r.r2))||typeof r.nombre!=="string"||r.nombre.length>400||!Array.isArray(r.coeficientes)||r.coeficientes.length>100||r.coeficientes.some(c=>!c||typeof c.nombre!=="string"||!Number.isFinite(c.b)))return false;
        if(r.tipo==="series-mco-v1"){if(!Array.isArray(r.muestra)||r.muestra.length>10000||!r.muestra.every(Number.isInteger)||!Array.isArray(r.regresores)||r.regresores.length>30||r.regresores.some(z=>!z||typeof z.id!=="string"||typeof z.tr!=="string"||!Number.isInteger(z.L))||![r.dependiente,r.transformacion,r.frecuencia,r.unidad,r.errores].every(v=>typeof v==="string"))return false;}
        else if(/^eph-(mco|logit|probit|cuantil)-v1$/.test(r.tipo)){const s=r.spec;if(!s||!Array.isArray(s.x)||!s.x.length||s.x.length>7||!s.x.every(k=>typeof k==="string")||!Array.isArray(s.q)||!s.q.length||s.q.length>9||!s.q.every(k=>/^202[4-6]T[1-4]$/.test(k))||r.tipo!=="eph-"+(s.metodo||"mco")+"-v1")return false;}
        else return false;
      }
      const serieOk = z => typeof z === "string" ? z.length <= 60 : z && typeof z === "object" && typeof z.k === "string" && z.k.length <= 60 && typeof z.tr === "string" && z.tr.length <= 10;
      if (p.espec != null && (typeof p.espec !== "object" || !Array.isArray(p.espec.series) || p.espec.series.length > 8 || !p.espec.series.every(serieOk) || typeof p.espec.transformacion !== "string")) return false;
      if (p.expl != null && (typeof p.expl !== "object" || !Array.isArray(p.expl.series) || p.expl.series.length > 8 || !p.expl.series.every(serieOk))) return false;
      return true;
    }
    function list() {
      const L = lsGet() ?? memo, ok = lsGet() != null;
      $("pjList").innerHTML = L.length ? L.map((p, i) => `<li><b>${esc(p.nombre)}</b> <span class="small mute">${esc(A.fechaTrabajo(p.fecha))} · ${esc(A.lugarTrabajo(p))}</span> <button class="btn alt" data-pj="${i}" data-a="abrir">Abrir</button> <button class="btn alt" data-pj="${i}" data-a="bajar">Exportar</button> <button class="btn alt" data-pj="${i}" data-a="borrar">Borrar</button></li>`).join("") : '<li class="small mute">Todavía no hay proyectos guardados.</li>';
      $("pjNote").innerHTML = ok ? 'Se guardan en este navegador y los encontrás en <a href="#proyectos" data-pjcerrar>Mis trabajos › Guardados</a>. Para pasarlos a otra computadora, descargá el respaldo completo desde ahí. No incluyen tus datos propios.' : "Este navegador no permite guardar datos de la página: los proyectos duran mientras esté abierta. Exportalos como archivo para conservarlos.";
    }
    const save = L => { const ok = lsSet(L); if (ok || lsGet()==null) memo = L; list(); return ok; };
    A.pjList = () => list();
    A.pjTrabajos=()=>lsGet()??memo;
    A.pjRenombrar=(i,n)=>{const L=A.pjTrabajos();if(!L[i]||!n.trim())return false;L[i].nombre=n.trim().slice(0,120);return save(L);};
    A.pjExportar=i=>{const p=A.pjTrabajos()[i];if(p)download("analisis_"+(i+1)+".json",JSON.stringify(p,null,2),"application/json");};
    document.body.insertAdjacentHTML("beforeend", `<dialog id="pjDlg" style="max-width:640px;width:92vw;border:1px solid var(--line);border-radius:14px;background:var(--card,var(--bg));color:var(--ink);padding:18px">
      <h3 style="margin:0 0 6px">Guardar análisis</h3><p class="small mute" style="margin:0 0 12px" id="pjInfo">Guarda la pestaña abierta, todos sus controles (variables, regresores, períodos, parámetros) y un resumen de los resultados. Al abrirlo se recalcula con los datos cargados y se avisa si los resultados no coinciden. No guarda tus archivos: de un CSV solo registra el nombre y una huella.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input id="pjName" placeholder="Nombre del análisis" style="flex:1;min-width:200px;min-height:40px"><button class="btn" id="pjSave">Guardar</button><label class="btn alt" style="cursor:pointer">Importar archivo<input type="file" id="pjFile" accept=".json" hidden></label></div>
      <ul id="pjList" style="padding-left:18px;margin:14px 0;display:grid;gap:8px"></ul><p class="note" id="pjNote"></p><p class="msg" id="pjMsg" style="min-height:1em"></p>
      <p style="text-align:right;margin:0"><button class="btn alt" id="pjClose">Cerrar</button></p></dialog>`);
    const top = document.querySelector("header .top");
    if (top) top.insertAdjacentHTML("beforeend", `<div style="display:flex;gap:10px;align-items:center"><p class="small" style="margin:0">Alfa 0.1 · datos hasta ${esc(E.lab(SR.idx[SR.idx.length - 1]))}</p><button class="btn alt" id="pjOpen">Proyectos</button></div>`);
    const old = top && [...top.querySelectorAll("p.small")].find(p => /Prototipo/.test(p.textContent)); if (old) old.remove();
    $("pjOpen").onclick = () => { const enMT = ["proyectos", "informes"].includes(section()?.id); $("pjSave").disabled = enMT; $("pjName").disabled = enMT; $("pjMsg").dataset.mt = enMT ? "1" : ""; list(); $("pjMsg").textContent = enMT ? "Desde Mis trabajos no hay un análisis para guardar: abrí una herramienta (Panorama, Datos, Análisis, Simulación…), armá el análisis y volvé a tocar «Guardar análisis»." : ""; $("pjDlg").showModal ? $("pjDlg").showModal() : $("pjDlg").setAttribute("open", ""); };
    $("pjDlg").addEventListener("click", e => { if (e.target.closest("[data-pjcerrar]")) $("pjDlg").close ? $("pjDlg").close() : $("pjDlg").removeAttribute("open"); });
    // v84 (auditoría 13): en Mis trabajos (Guardados e Informes) no hay una herramienta abierta que guardar: la acción global no se
    // ofrece; crear, recuperar e importar siguen en la pantalla, y cada herramienta conserva su guardado
    const syncPj = () => { const b = $("pjOpen"); if (b) b.hidden = ["proyectos", "informes"].includes(section()?.id); };
    window.addEventListener("hashchange", () => { setTimeout(syncPj, 60); setTimeout(syncPj, 400); }); window.addEventListener("load", syncPj); setTimeout(syncPj, 60);
    /* v39 (Etapa 9): Mis trabajos importa y borra análisis con las mismas validaciones */
    A.pjImportar = (p, nombre) => { if (!valid(p)) return false; p.nombre = String(p.nombre || nombre || "Análisis importado").slice(0, 120); return save((lsGet() ?? memo).concat([p])); };
    A.pjBorrar = i => { const L = (lsGet() ?? memo).slice(); if (!L[i]) return false; L.splice(i, 1); return save(L); };
    A.pjValido = p => valid(p);
    $("pjClose").onclick = () => $("pjDlg").close ? $("pjDlg").close() : $("pjDlg").removeAttribute("open");
    $("pjSave").onclick = () => { const n = $("pjName").value.trim() || "Proyecto " + new Date().toLocaleString("es-AR"); const L = (lsGet() ?? memo).concat([snapshot(n)]); const ok = save(L); $("pjName").value = ""; $("pjMsg").textContent = ok ? "Guardado en este navegador." : "No se pudo guardar de forma persistente (sin espacio o sin permiso). Verificá la lista y liberá espacio antes de reintentar."; };
    $("pjList").addEventListener("click", e => { const b = e.target.closest("button[data-pj]"); if (!b) return; const L = lsGet() ?? memo, p = L[+b.dataset.pj]; if (!p) return;
      if (b.dataset.a === "abrir") { restore(p); } else if (b.dataset.a === "bajar") download(p.nombre.replace(/[^\p{L}\p{N} ._-]/gu, "").trim() + ".json", JSON.stringify(p, null, 1), "application/json"); else { L.splice(+b.dataset.pj, 1); save(L); } });
    $("pjFile").addEventListener("change", e => { const f = e.target.files[0]; if (!f) return; if(f.size>20*1024*1024){$("pjMsg").textContent="Archivo demasiado grande (máximo 20 MB).";e.target.value="";return;} const rd = new FileReader(); rd.onload = () => { try { const p = JSON.parse(String(rd.result)); if (!valid(p)) throw new Error("formato"); p.nombre = String(p.nombre || f.name).slice(0, 120); const ok=save((lsGet() ?? memo).concat([p])); $("pjMsg").textContent = ok ? "Proyecto importado." : "No se importó: no se pudo escribir en el navegador. El archivo original y los proyectos previos se conservan."; } catch (err) { $("pjMsg").textContent = "El archivo no es un proyecto de ECONOMÍA Argentina."; } }; rd.readAsText(f); e.target.value = ""; });
  };

  /* ======================================================================================================================
     informes · informe de coyuntura con un clic e informes personalizados · antes app11.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.informes = function () {
    // Informes (revisiones 11 y 12): informe de coyuntura con un clic e informes personalizados armados desde el explorador.
    // Revisión 12: ReportSpec v2 con la transformación exacta del comparador (AnalysisSpec), gráficos por unidad y resumen ejecutivo.
    // El modelo del informe lo arma informes.js con las mismas series que muestra la página (A.SR); el PDF y el Excel dibujan ese
    // mismo modelo, así las cifras coinciden. La especificación (ReportSpec) se guarda en este navegador y se puede descargar.
    const A = window.APP, { E, $, nf, esc, chart, ds } = A;
    const LS = "ecoarg.informe.v1";  // misma clave: una especificación v1 guardada se convierte a v2 al cargarla
    const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) { return null; } };
    const lsSet = v => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: queda en memoria */ } };
    const bajar = (nombre, datos, tipo) => { const url = URL.createObjectURL(new Blob([datos], { type: tipo })), a = document.createElement("a"); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500); };
    const ctx = () => ({ SR: A.SR, META: window.ECO_META, CAT: window.ECO_CAT, MANIF: window.ECO_MANIF, LAB: window.ECO_LAB, COINT: window.ECO_COINT, PIB_EST: E.PIB_EST, DATA: window.ECO_DATA,
      // v79 (auditoría técnica v78, R08): la emisión se guarda en hora de Argentina con su zona, como el corte de los datos
      ahora: new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 19) + "-03:00" });
    let propia = lsGet() || null, ultimo = null;
    const msg = (id, t, warn) => { const el = $(id); el.hidden = !t; el.className = "msg" + (warn ? " warn" : ""); el.textContent = t || ""; };
    const nombreArchivo = (sp, ext) => (sp.tipo === "coyuntura" ? "informe_coyuntura" : E.tituloInforme(sp).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\w]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "").slice(0, 48)) + "_" + ((window.ECO_META || {}).release || "datos") + "." + ext;

    async function generar(sp, formato, msgId) {
      try {
        msg(msgId, "Armando el informe con los datos publicados…");
        const regs = E.registro ? await E.registro.listar() : [];
        const m = await E.armarInforme(sp, Object.assign(ctx(), { REGISTROS: new Map(regs.map(r => [r.id, r])) })); ultimo = m;
        if (formato === "pdf") { await E.cargarImagenesInforme(); bajar(nombreArchivo(sp, "pdf"), E.pdfInforme(m), "application/pdf"); }
        else if (formato === "xlsx") bajar(nombreArchivo(sp, "xlsx"), E.xlsxInforme(m), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        else vista(m);
        msg(msgId, (formato === "vista" ? "Informe armado" : "Informe descargado") + ": " + m.secciones.length + " secciones, datos al " + (m.corte || "").replace("T", " ") + " (release " + m.release + ")." + (m.avisos.length ? " Sin dato: " + m.avisos.join("; ") + "." : ""), m.avisos.length > 0);
        return m;
      } catch (e) { msg(msgId, "No se pudo armar el informe: " + e.message, true); return null; }
    }

    let prevOrigen = null;
    function vista(m) {
      // v84 (auditoría 01): la vista previa se abre debajo de la barra fija (su altura real + 12 px), con el foco en el título y el
      // cierre a la vista; al cerrar, el foco vuelve al botón que la abrió
      const box = $("infVista"); box.hidden = false;
      if ($("infPrev")) { const pv = $("infPrev"), ae = document.activeElement; if (ae && ae !== document.body && !pv.contains(ae)) prevOrigen = ae; pv.hidden = false;
        setTimeout(() => { const b = $("barra"), bh = b ? Math.max(0, b.getBoundingClientRect().bottom) : 0; window.scrollTo({ top: Math.max(0, pv.getBoundingClientRect().top + window.scrollY - bh - 12), behavior: "auto" });
          const t = pv.querySelector(".prevbar h3"); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }, 0); }
      const fila = r => r.falta ? `<tr><td style="text-align:left">${esc(r.nombre)}</td><td colspan="5" class="mute">sin dato (${esc(r.motivo)})</td></tr>`
        : `<tr><td style="text-align:left">${esc(r.nombre)} <span class="mute">(${esc(r.unidad || "")})</span></td><td>${esc(E.periodoInforme(E.mi(r.periodo), r.f))}</td><td>${esc(E.fmtInforme(r.valor, r.unidad))}</td><td>${r.anterior == null ? "–" : esc(E.fmtInforme(r.anterior, r.unidad))}</td><td>${r.hace_un_anio == null ? "–" : esc(E.fmtInforme(r.hace_un_anio, r.unidad))}</td><td>${esc(r.estado)}</td></tr>`;
      const res = (m.resumen || []).filter(b => b.hechos.length || b.tension || b.alertas.length).map(b => `<p class="small" style="margin:6px 0 2px"><b>${esc(b.titulo)}</b></p>` + b.hechos.map(h => `<p class="small" style="margin:1px 0">• ${esc(h.texto)}</p>`).join("") + (b.tension ? `<p class="small" style="margin:1px 0">• ${esc(b.tension.texto)}</p>` : "") + b.alertas.map(a => `<p class="note" style="margin:1px 0">${esc(a.texto)}</p>`).join("")).join("");
      const graf = [];
      box.innerHTML = `<h3>${esc(m.titulo)}</h3><p class="note">Período ${esc(m.periodo.desde)} a ${esc(m.periodo.hasta)} · datos al ${esc((m.corte || "").replace("T", " "))}.${m.ventana.retrospectivo ? " " + esc(m.ventana.nota_retrospectiva) : ""}</p><details class="inf-huella small"><summary>Versión y huella de los datos</summary>Release ${esc(m.release || "")} · identidad de los datos ${esc(m.id_datos || "")}.</details>` +
        // v84 (auditoría 12): el mismo resumen ejecutivo que la página 2 del PDF; el detalle, como «Resumen por tema»
        `<div class="card"><h3>Resumen ejecutivo</h3>${(E.resumenEjecutivo ? E.resumenEjecutivo(m) : []).map(t => `<p style="margin:3px 0">• ${esc(t)}</p>`).join("")}</div>` +
        (res ? `<div class="card"><h3>Resumen por tema</h3>${res}</div>` : "") +
        m.secciones.map(s => `<div class="card"><h3>${esc(s.titulo)}</h3>${s.texto.map(t => `<p class="small" style="margin:2px 0">${esc(t)}</p>`).join("")}
          <div class="scroll"><table class="stack inf-tab"><thead><tr><th style="text-align:left">Indicador</th><th>Período</th><th>Valor</th><th>Anterior</th><th>Hace un año</th><th>Estado</th></tr></thead><tbody>${s.filas.map(fila).join("")}</tbody></table></div>
          ${s.graficos.map(g => `<p class="small" style="margin:10px 0 2px"><b>${esc(g.titulo)}</b>${g.aviso ? ' <span class="mute">(' + esc(g.aviso) + ")</span>" : ""}</p>` + g.paneles.map(p => { const id = "infC" + graf.length; graf.push([g, p]); return `<p class="note" style="margin:2px 0">${esc(p.unidad)}${p.unidad2 ? " (eje izquierdo) · " + esc(p.unidad2) + " (eje derecho)" : ""}</p><div class="cv sm"><canvas id="${id}"></canvas></div>`; }).join("") + `<p class="note">Fuente: ${esc(g.fuente)}</p>`).join("")}</div>`).join("") +
        (m.econometria.length ? `<div class="card"><h3>Resultados econométricos</h3>${m.econometria.map(x => `<p class="small"><b>${esc(x.nombre || x.id)}</b>: ${x.incluido ? esc(x.tipo === "arima" ? x.orden + ", muestra " + x.muestra + ". Próximo período: " + E.fmtInforme(x.pronostico[0].media, x.unidad) + " (" + x.pronostico_tipo + "; 95%: " + E.fmtInforme(x.pronostico[0].inf95, x.unidad) + " a " + E.fmtInforme(x.pronostico[0].sup95, x.unidad) + "). " + x.evaluacion.metricas.filter(z => !z.no_calculable).map(z => "RMSE en escala " + z.escala + ": " + E.fmtInforme(z.rmse_modelo, "") + " contra " + E.fmtInforme(z.rmse_ingenuo, "") + " del ingenuo").join("; ") + ". " + x.nota : (x.tipo==="estimacion"?"Muestra "+x.muestra+". "+x.nota+" Parámetros: "+x.coeficientes.map(c=>c.nombre+" = "+E.fmtInforme(c.b,"coeficiente")).join("; "):x.tipo==="eph"||x.tipo==="mco"?"Muestra "+x.muestra+"; "+(x.metrica||"R²")+" "+E.fmtInforme(x.r2,"")+". "+x.nota:x.orientacion + ". " + x.nota)) : "no se incluye: " + esc(x.motivo)}</p>`).join("")}</div>` : "");
      graf.forEach(([g, p], n) => {
        const porId = id => g.series.find(x => x.columna === id), ss = p.series.map(porId).filter(Boolean), ss2 = (p.series2 || []).map(porId).filter(Boolean);
        const per = Array.from(new Set(ss.concat(ss2).flatMap(x => x.puntos.map(q => q[0])))).sort();
        const dsets = ss.map((x, i) => { const mp = new Map(x.puntos.map(q => [q[0], q[1]])); return ds(x.nombre, per.map(q => mp.has(q) ? mp.get(q) : null), i, x.f === "T" ? { pointRadius: 3 } : {}); })
          .concat(ss2.map((x, i) => { const mp = new Map(x.puntos.map(q => [q[0], q[1]])); return ds(x.nombre + " (eje derecho)", per.map(q => mp.has(q) ? mp.get(q) : null), i + ss.length, Object.assign({ yAxisID: "y2", borderDash: [5, 3] }, x.f === "T" ? { pointRadius: 3 } : {})); }));
        chart("infC" + n, { type: "line", data: { labels: per.map(q => E.periodoInforme(E.mi(q), "M")), datasets: dsets }, options: ss2.length ? { scales: { y2: { position: "right", grid: { drawOnChartArea: false } } } } : {} });
      });
    }

    /* ---------- informe personalizado ---------- */
    const MEDIDAS = E.TRANSF_INFORME;
    function espec() {
      const s = propia || {}, inds = (s.indicadores || []).map(x => Object.assign({}, x));
      return { version: E.INFORME_VERSION, tipo: "personalizado", titulo: $("ipTit").value.trim() || E.TITULO_SEGUIMIENTO, notas: $("ipNotas").value.trim() || null,
        periodo: { desde: $("ipDesde").value || null, hasta: $("ipHasta").value || null, meses: $("ipDesde").value ? null : 36 }, frecuencia: $("ipFq").value || null,
        incluir_datos_propios: $("ipPropios").checked,
        secciones: [{ id: "series", titulo: "Series seleccionadas", notas: null, indicadores: inds,
          graficos: inds.length ? [{ titulo: $("ipTit").value.trim() || "Series seleccionadas", indicadores: inds.slice(0, 6).map(({ destacado, ...x }) => x), ejes: $("ipEjes").value || "paneles" }] : [] }],
        modelos: Array.from(document.querySelectorAll("#ipModelos input:checked")).map(i => ({ tipo: i.dataset.tipo, id: i.value })).concat(Array.from(document.querySelectorAll("#rgTab input[data-reg]:checked")).map(i => ({ tipo: "registro", id: i.dataset.reg }))).slice(0, 10),
        creado: new Date().toISOString().slice(0, 16), id_datos: (window.ECO_MANIF || {}).id || null, motor_informe: E.INFORME_MOTOR, plantilla: E.INFORME_PLANTILLA };
    }
    function pintarLista() {
      const L = (propia && propia.indicadores) || [];
      $("ipLista").innerHTML = L.length ? L.map((x, i) => `<li>${esc((A.SR.S[x.serie] || {}).n || x.serie || x.formula)} · <span class="mute">${esc(MEDIDAS[x.transformacion || "niv"] + (x.base ? " (base " + x.base + ")" : ""))}</span> <button class="btn alt" data-subir="${i}" style="padding:0 6px" aria-label="Subir"${i ? "" : " disabled"}>↑</button> <button class="btn alt" data-bajar="${i}" style="padding:0 6px" aria-label="Bajar"${i < L.length - 1 ? "" : " disabled"}>↓</button> <button class="btn alt" data-quitar="${i}" style="padding:0 6px">Quitar</button></li>`).join("") : '<li class="mute">Todavía no hay series. Agregalas acá o desde el explorador («Preparar informe»).</li>';
    }
    function guardar() { propia = Object.assign({}, propia || {}, { indicadores: (propia && propia.indicadores) || [] }); const sp = espec(); lsSet(Object.assign({ indicadores: propia.indicadores }, { espec: sp })); return sp; }
    function cargarEspec(sp0) {
      const mg = E.migrarInforme(sp0, A.SR), sp = mg.sp, err = E.validarEspecInforme(sp);
      if (err.length) throw new Error(err.slice(0, 3).join("; "));
      propia = { indicadores: sp.secciones.flatMap(s => s.indicadores || []) };
      $("ipTit").value = sp.titulo || ""; $("ipNotas").value = sp.notas || ""; $("ipDesde").value = (sp.periodo && sp.periodo.desde) || ""; $("ipHasta").value = (sp.periodo && sp.periodo.hasta) || "";
      $("ipFq").value = sp.frecuencia || ""; $("ipPropios").checked = !!sp.incluir_datos_propios;
      const g0 = sp.secciones.flatMap(s => s.graficos || [])[0]; $("ipEjes").value = (g0 && g0.ejes) || "paneles";
      document.querySelectorAll("#ipModelos input").forEach(i => { i.checked = (sp.modelos || []).some(m => m.id === i.value && m.tipo === i.dataset.tipo); });
      document.querySelectorAll("#rgTab input[data-reg]").forEach(i=>i.checked=(sp.modelos||[]).some(m=>m.tipo==="registro"&&m.id===i.dataset.reg));
      pintarLista(); lsSet({indicadores:propia.indicadores,espec:sp});
      if(E.registro)pintarRegistro();
      return mg.avisos;
    }
    function infInit() {
      if (!$("ipSerie").options.length) {
        const S = A.SR.S, ks = Object.keys(S).filter(k => S[k].v && S[k].v.some(v => v != null)).sort((a, b) => String(S[a].n).localeCompare(String(S[b].n), "es"));
        $("ipSerie").innerHTML = ks.map(k => `<option value="${esc(k)}">${esc(S[k].n)}${S[k].fx ? " (fórmula propia)" : ""}</option>`).join("");
        const lab = (window.ECO_LAB || {}).series || {}, co = (window.ECO_COINT || {}).modelos || {};
        $("ipModelos").innerHTML = Object.keys(lab).filter(k => lab[k].modelo).map(k => `<label class="chkl"><input type="checkbox" data-tipo="arima" value="${esc(k)}">ARIMA: ${esc(lab[k].nombre)}</label>`).join("") +
          Object.keys(co).map(k => `<label class="chkl"><input type="checkbox" data-tipo="vecm" value="${esc(k)}">Cointegración: ${esc(co[k].nombre)}</label>`).join("");
        const g = lsGet(); if (g && g.espec) { try { cargarEspec(g.espec); } catch (e) { propia = { indicadores: [] }; } }
      }
      pintarLista();
    }
    function infRun() { infInit(); }  // v27 (UX-45): el informe no se arma al abrir; la vista previa se pide con «Ver en pantalla»
    $("infCoyVer").addEventListener("click", () => generar(E.ESPEC_COYUNTURA, "vista", "infCoyMsg"));
    $("infCoyPdf").addEventListener("click", () => generar(E.ESPEC_COYUNTURA, "pdf", "infCoyMsg"));
    $("infCoyXls").addEventListener("click", () => generar(E.ESPEC_COYUNTURA, "xlsx", "infCoyMsg"));
    $("ipAdd").addEventListener("click", () => { propia = propia || { indicadores: [] }; propia.indicadores = (propia.indicadores || []).concat([{ serie: $("ipSerie").value, transformacion: $("ipMed").value }]).slice(0, 40); pintarLista(); guardar(); });
    $("ipLista").addEventListener("click", e => { const b = e.target.closest("[data-quitar]"); if (!b) return; propia.indicadores.splice(+b.dataset.quitar, 1); pintarLista(); guardar(); });
    // v46: reordenar las series del informe (la guía pide poder reordenar o quitar)
    $("ipLista").addEventListener("click", e => { const b = e.target.closest("[data-subir],[data-bajar]"); if (!b || b.disabled) return; const L = propia.indicadores, i = +(b.dataset.subir ?? b.dataset.bajar), j = b.dataset.subir != null ? i - 1 : i + 1; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; pintarLista(); guardar(); });
    ["ipTit", "ipNotas", "ipDesde", "ipHasta", "ipFq", "ipPropios", "ipEjes"].forEach(id => $(id).addEventListener("change", guardar));
    $("ipModelos").addEventListener("change", guardar);
    const conSeries = f => () => { const sp = guardar(); if (!sp.secciones[0].indicadores.length) { msg("ipMsg", "Agregá al menos una serie.", true); return; } f(sp); };
    $("ipVer").addEventListener("click", conSeries(sp => generar(sp, "vista", "ipMsg")));
    $("ipPdf").addEventListener("click", conSeries(sp => generar(sp, "pdf", "ipMsg")));
    $("ipXls").addEventListener("click", conSeries(sp => generar(sp, "xlsx", "ipMsg")));
    $("ipJson").addEventListener("click", conSeries(sp => bajar(nombreArchivo(sp, "json").replace(/\.json$/, "_especificacion.json"), JSON.stringify(sp, null, 1), "application/json")));
    /* v39 (Etapa 9): varios informes personalizados guardados en este navegador; se listan y abren desde Mis trabajos */
    const LSL = "ecoarg.informes.v1";
    const infLeer = () => { try { const x = JSON.parse(localStorage.getItem(LSL) || "[]"); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
    const infEscribir = L => { try { localStorage.setItem(LSL, JSON.stringify(L.slice(0, 100))); return true; } catch (e) { return false; } };
    $("ipGuardar").addEventListener("click", conSeries(sp => {
      const L = infLeer(), tit = E.tituloInforme(sp), i = L.findIndex(x => E.tituloInforme(x.sp) === tit);
      const x = { id: i >= 0 ? L[i].id : "i" + Date.now().toString(36), fecha: new Date().toISOString(), sp };
      if (i >= 0) L[i] = x; else L.unshift(x);
      const ok = infEscribir(L);
      msg("ipMsg", ok ? (i >= 0 ? "Se actualizó el informe «" + tit + "»" : "Informe «" + tit + "» guardado") + " en este navegador. Lo encontrás en Mis trabajos › Guardados." : "No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado.", !ok);
    }));
    A.informesGuardados = () => infLeer().map(x => ({ id: x.id, fecha: x.fecha, titulo: E.tituloInforme(x.sp), series: (x.sp.secciones || []).flatMap(s => s.indicadores || []).length }));
    A.informesTodos = () => infLeer();
    A.abrirInforme = id => { const x = infLeer().find(z => z.id === id); if (!x) return false; location.hash = "#informes"; setTimeout(() => { infInit(); try { const av = cargarEspec(x.sp); msg("ipMsg", "Se abrió el informe «" + E.tituloInforme(x.sp) + "»." + (av.length ? " " + av.join("; ") + "." : "")); } catch (e) { msg("ipMsg", "No se pudo abrir el informe: " + e.message, true); } document.getElementById("ipTit").scrollIntoView({ block: "center" }); }, 0); return true; };
    A.borrarInforme = id => infEscribir(infLeer().filter(z => z.id !== id));
    A.importarInformes = L => { if (!Array.isArray(L)) return 0; const act = infLeer(), vistos = new Set(act.map(x => JSON.stringify(x.sp))); let n = 0;
      for (const x of L) { if (!x || !x.sp || vistos.has(JSON.stringify(x.sp))) continue; try { if (E.validarEspecInforme(E.migrarInforme(x.sp, A.SR).sp).length) continue; } catch (e) { continue; } const c = JSON.parse(JSON.stringify(x)); if (act.some(z => z.id === c.id)) c.id = "i" + Date.now().toString(36) + n; act.push(c); vistos.add(JSON.stringify(c.sp)); n++; }
      infEscribir(act); return n; };
    $("ipCargar").addEventListener("change", async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try { const av = cargarEspec(E.revisarJSON(await f.text())); msg("ipMsg", "Especificación cargada." + (av.length ? " Convertida a la versión 2: " + av.join("; ") + "." : "")); } catch (e) { msg("ipMsg", "No se pudo cargar la especificación: " + e.message, true); }
      ev.target.value = "";
    });
    // desde el explorador: el AnalysisSpec del comparador completo (series, transformación exacta, frecuencia, ventana y base común)
    A.prepararInforme = function (an0) {
      const an = E.normalizarEspec(an0), z = E.aplicarEspec(an, A.SR, window.ECO_CAT), base = an.trs.includes("b100") && z.base != null ? z.base : null;
      const iso = t => Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0");
      // revisión 14: cada serie entra con su propia transformación, sin reconfigurar nada
      propia = { indicadores: an.series.map(s => Object.assign({ serie: s.k, transformacion: s.tr }, s.tr === "b100" && base != null ? { base: iso(base) } : {})), analisis: an };
      location.hash = "#informes"; if (A.route) A.route();
      infInit();
      const ult = A.SR.idx[z.I.length ? Math.max(...z.I) : A.SR.idx.length - 1], t0 = an.desde != null ? an.desde : an.meses ? ult - an.meses + 1 : null;
      // v44: el período personalizado del explorador (desde y hasta) pasa tal cual al informe
      $("ipFq").value = z.fq === "T" ? "T" : ""; $("ipDesde").value = t0 == null ? "" : iso(t0); $("ipHasta").value = an.hasta != null ? iso(an.hasta) : an.meses ? iso(ult) : "";
      $("ipEjes").value = an.trs.every(t => t === "b100") ? "base100" : "paneles";
      pintarLista(); guardar();
      msg("ipMsg", "Se cargaron " + an.series.length + " series del comparador, cada una con su transformación (" + an.series.map(s => E.TRANSF_INFORME[s.tr] || s.tr).join("; ") + (base != null ? "; base " + iso(base) : "") + "), frecuencia y período. Revisá título y modelos, y descargá el informe.");
    };
    /* ---------- revisión 13, punto 131: registro de resultados y proyectos ---------- */
    const TIPOS_REG = { estimacion:"Estimación · contrato común", eph:"EPH · microeconometría", arima: "ARIMA", vecm: "VECM", mco: "MCO" };
    async function pintarRegistro() {
      let direct=$("ipRegistro23"); if(!direct){direct=document.createElement("div");direct.id="ipRegistro23";$("ipModelos").after(direct);}
      if (!E.registro) { $("rgCard").hidden = true; direct.textContent="Registro no disponible: requiere almacenamiento y origen seguro."; return; }
      let regs; try { regs=await E.registro.listar(); } catch(e) { direct.textContent="No se pudo leer el registro: "+e.message; msg("rgMsg","No se pudo leer el registro: "+e.message,true); return; } const sel = new Set(Array.from(document.querySelectorAll("#rgTab input[data-reg]:checked")).map(i => i.dataset.reg));
      const g = lsGet(); const enEspec = new Set(((g && g.espec && g.espec.modelos) || []).filter(m => m.tipo === "registro").map(m => m.id));
      $("rgTab").tBodies[0].innerHTML = regs.length ? regs.map(r => `<tr><td><input type="checkbox" data-reg="${esc(r.id)}"${sel.has(r.id) || enEspec.has(r.id) ? " checked" : ""} aria-label="Incluir en el informe"></td><td style="text-align:left"><input type="text" data-etq="${esc(r.id)}" value="${esc(r.meta.etiqueta)}" style="width:100%"></td><td>${esc(TIPOS_REG[r.tipo] || r.tipo)}</td><td>${esc(r.creado.replace("T", " ").slice(0, 16))}</td><td data-vig="${esc(r.id)}" class="mute">verificando…</td><td><button class="btn alt" data-borrar="${esc(r.id)}" style="padding:0 6px">Borrar</button></td></tr>`).join("")
        : '<tr><td colspan="6" class="mute">Todavía no hay resultados guardados. Se guardan solos al estimar con Python en tu computadora o al cargar un resultado en ARIMA o VECM.</td></tr>';
      direct.innerHTML='<h4>Resultados registrados</h4>'+ (regs.length?regs.map(r=>`<label class="chkl"><input type="checkbox" data-reg-direct="${esc(r.id)}"${sel.has(r.id)||enEspec.has(r.id)?" checked":""}>${esc(r.meta.etiqueta)} · ${esc(TIPOS_REG[r.tipo]||r.tipo)}</label>`).join(""):'<p class="mute">Sin resultados registrados.</p>');
      direct.onchange=e=>{const t=e.target;if(!t.dataset.regDirect)return;const i=[...$("rgTab").querySelectorAll("input[data-reg]")].find(i=>i.dataset.reg===t.dataset.regDirect);if(i){i.checked=t.checked;i.dispatchEvent(new Event("change",{bubbles:true}));}};
      for (const r of regs) E.verificarRegistro(r, A.SR, window.ECO_CAT, { LAB: window.ECO_LAB, COINT: window.ECO_COINT }).then(v => {
        const td = document.querySelector(`#rgTab [data-vig="${CSS.escape(r.id)}"]`); if (!td) return;
        td.textContent = !v.integro ? "alterado" : v.contrato.length ? "no cumple el contrato" : v.vigencia.estado === "vigente" ? "vigente" : v.vigencia.estado === "obsoleto" ? "desactualizado (se conserva)" : "no verificable";
        td.className = v.integro && !v.contrato.length && v.vigencia.estado === "vigente" ? "" : "mute";
      });
    }
    A.guardarEnRegistro = async function (tipo, r, origen) {
      if (!E.registro) return null;
      try { const rec = await E.registro.guardar(tipo, r, { origen }); pintarRegistro(); return rec; } catch (e) { return null; }
    };
    $("rgTab").addEventListener("change", async e => {
      const t = e.target;
      if (t.dataset.etq) { await E.registro.editar(t.dataset.etq, { etiqueta: t.value.trim() || "Sin etiqueta" }); msg("rgMsg", "Etiqueta actualizada (el contenido del resultado no cambia)."); }
      if (t.dataset.reg) {const i=[...document.querySelectorAll("#ipRegistro23 input")].find(i=>i.dataset.regDirect===t.dataset.reg);if(i)i.checked=t.checked;guardar();}
    });
    $("rgTab").addEventListener("click", async e => {
      const b = e.target.closest("[data-borrar]"); if (!b) return;
      if (!window.confirm("¿Borrar este resultado del registro de este navegador? No se puede deshacer.")) return;
      await E.registro.borrar(b.dataset.borrar); pintarRegistro(); msg("rgMsg", "Resultado borrado.");
    });
    $("rgExp").addEventListener("click", async () => {
      try {
        const sel = Array.from(document.querySelectorAll("#rgTab input[data-reg]:checked")).map(i => i.dataset.reg);
        const ids = sel.length ? sel : (await E.registro.listar()).map(r => r.id);
        const p = await E.registro.crearProyecto($("ipTit").value.trim() || "Proyecto de ECONOMÍA Argentina", $("ipNotas").value.trim());
        for (const id of ids) await E.registro.agregarAProyecto(p.id, { registro: id });
        await E.registro.agregarAProyecto(p.id, { informe: guardar() });
        const paq = await E.registro.exportarProyecto(p.id, { SR: A.SR, incluirPrivados: $("rgPriv").checked });
        bajar("proyecto_" + p.id.slice(0, 8) + ".json", JSON.stringify(paq), "application/json");
        msg("rgMsg", "Proyecto exportado con " + paq.registros.length + " resultados y la especificación del informe." + (paq.omitidos_por_datos_propios.length ? " Quedaron afuera " + paq.omitidos_por_datos_propios.length + " que usan datos propios (marcá «Incluir análisis con datos propios» para sumarlos)." : ""), paq.omitidos_por_datos_propios.length > 0);
      } catch (e) { msg("rgMsg", "No se pudo exportar: " + e.message, true); }
    });
    $("rgImp").addEventListener("change", async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const paq = E.revisarJSON(await f.text()), r = await E.registro.importarProyecto(paq);
        const p = await E.registro.obtenerProyecto(r.proyecto), inf = (p.informes || []).slice(-1)[0];
        if (inf) { try { cargarEspec(inf); } catch (e) { /* el informe del proyecto no es válido para estos datos */ } }
        await pintarRegistro();
        msg("rgMsg", "Proyecto importado: " + r.importados.length + " resultados nuevos" + (r.repetidos.length ? ", " + r.repetidos.length + " ya estaban" : "") + (r.rechazados.length ? ", " + r.rechazados.length + " rechazados por no ser íntegros" : "") + (r.conflictos.length ? ", " + r.conflictos.length + " en conflicto (no se sobrescribieron)" : "") + ".", r.rechazados.length + r.conflictos.length > 0);
      } catch (e) { msg("rgMsg", "No se pudo importar: " + e.message, true); }
      ev.target.value = "";
    });
    // v52: los informes temáticos de cada módulo se arman con el mismo motor; «Personalizar» pasa sus series al informe de seguimiento
    A.generarInforme = generar;
    A.personalizarInforme = sp => { location.hash = "#informes"; setTimeout(() => { infInit(); try { const base = JSON.parse(JSON.stringify(sp)); base.tipo = "personalizado"; delete base.tema; base.titulo = E.TITULO_SEGUIMIENTO + " · " + sp.titulo.replace(/^Informe (de |del )?/i, "").replace(/^./, c => c.toUpperCase());
      base.secciones = [{ id: "series", titulo: "Series seleccionadas", notas: null, indicadores: sp.secciones.flatMap(x => x.indicadores || []).slice(0, 40), graficos: [] }];
      cargarEspec(base); A.informeElegir && A.informeElegir("per"); msg("ipMsg", "Se cargaron las " + base.secciones[0].indicadores.length + " series del " + sp.titulo + ". Agregá, quitá o reordená las que quieras y descargalo."); } catch (e) { msg("ipMsg", "No se pudo cargar: " + e.message, true); } }, 120); };
    A.informeCtx = ctx; A.bajarInforme = (m, sp, formato) => formato === "pdf" ? bajar(nombreArchivo(sp, "pdf"), E.pdfInforme(m), "application/pdf") : formato === "xlsx" ? bajar(nombreArchivo(sp, "xlsx"), E.xlsxInforme(m), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") : vista(m);
    A.pintarRegistro = pintarRegistro;
    // v27: Informes es una sección propia y el registro de resultados vive en Proyectos
    A.MODS.informes = () => { infRun(); pintarRegistro(); };
    A.MODS.proyectos = () => pintarRegistro();
    if ($("infPrevCerrar")) {
      const cerrarPrev = () => { $("infPrev").hidden = true; $("infVista").hidden = true; const o = prevOrigen; prevOrigen = null; if (o && o.isConnected && !o.closest("[hidden]")) o.focus(); };
      $("infPrevCerrar").addEventListener("click", cerrarPrev);
      const fin = document.createElement("div"); fin.className = "prevfin"; fin.innerHTML = '<button type="button" class="btn alt" id="infPrevCerrar2">Cerrar vista previa</button>'; $("infPrev").append(fin);
      $("infPrevCerrar2").addEventListener("click", cerrarPrev);
      $("infPrev").addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); cerrarPrev(); } });
    }
    if (A.route) A.route();
  };

  /* ======================================================================================================================
     guardados · Mis trabajos › Guardados: tarjetas por tipo y respaldo completo del navegador · antes app24.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.guardados = function () {
    /* v39 (Etapa 9) · Mis trabajos › Guardados.
       Una tarjeta por tipo de trabajo (análisis, presupuestos, valuaciones e informes) con su lista y las acciones de cada uno, más
       el respaldo completo del navegador. Todo vive en este navegador (localStorage e IndexedDB): no hay cuenta ni servidor, y el
       respaldo es la única forma de pasarlo a otra computadora. El respaldo (formato «ecoarg.respaldo», versión 2) suma a lo que ya
       tenía la versión 1 (presupuestos, análisis y fórmulas) las valuaciones, los informes guardados, el borrador del informe, las
       series favoritas y las estimaciones registradas sin datos propios; al importarlo se agrega sin pisar nada. */
    (() => {
      "use strict";
      const A = window.APP; if (!A) return;
      const { E, $, nf, esc } = A;
      const css = document.createElement("style");
      css.textContent = ".ws-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:16px}@media (max-width:900px){.ws-grid{grid-template-columns:1fr}}" +
        ".ws-grid .prevbar h3,.ws-donde .prevbar h3{margin:0}.ws-acc{display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.ws-acc .btn{padding:4px 10px;font-size:13px}#wsBuscar{width:100%}";
      document.head.append(css);
      const bajar = (nombre, datos, tipo) => { const url = URL.createObjectURL(new Blob([datos], { type: tipo })), a = document.createElement("a"); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
      const msg = (t, mal) => { const m = $("wsMsg"); m.hidden = !t; m.textContent = t || ""; m.className = "msg" + (mal ? " warn" : " ok"); };
      const fecha = f => A.fechaTrabajo(f);  // v75 · UX04: la misma fecha, en hora de la Argentina, en todas las listas
      const leerLS = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
      const SECC = { "#observatorio": "Panorama", "#finanzas": "Mercados", "#econometria": "Análisis", "#microdatos": "Empleo e ingresos", "#modelos": "Simulación", "#empresas": "Empresas" };
      const vacio = t => `<li class="mute small">${t}</li>`;
      const item = (nom, det, acc) => `<li><span><b>${esc(nom)}</b> <span class="small mute">${esc(det)}</span></span><span class="ws-acc">${acc}</span></li>`;
      const b = (txt, attrs) => `<button type="button" class="btn alt" ${attrs}>${txt}</button>`;

      function pintar() {
        const P = A.pjTrabajos ? A.pjTrabajos() : [];
        $("wsPj").innerHTML = P.length ? P.map((p, i) => item(p.nombre, A.lugarTrabajo(p) + " · " + fecha(p.fecha), b("Abrir", `data-pj-ab="${i}"`) + b("Renombrar", `data-pj-re="${i}"`) + b("Descargar", `data-pj-ba="${i}"`) + b("Borrar", `data-pj-bo="${i}"`))).join("")
          : vacio("Todavía no guardaste análisis. Abrí una herramienta, armá el análisis y tocá «Guardar análisis» arriba.");
        const Em = A.empresasGuardadas ? A.empresasGuardadas() : [];
        $("wsEmp").innerHTML = Em.length ? Em.map(x => item(x.nombre, E.periodo(x.meses[0]) + " a " + E.periodo(x.meses[x.meses.length - 1]), b("Abrir", `data-em-ab="${esc(x.id)}"`) + b("Borrar", `data-em-bo="${esc(x.id)}"`))).join("")
          : vacio("Todavía no hay presupuestos. Se crean en Empresas › Presupuesto y escenarios.");
        const Va = A.valuacionesGuardadas ? A.valuacionesGuardadas() : [];
        $("wsVal").innerHTML = Va.length ? Va.map(x => item(x.nombre, x.unidad + " · " + fecha(x.fecha), b("Abrir", `data-va-ab="${esc(x.id)}"`) + b("Borrar", `data-va-bo="${esc(x.id)}"`))).join("")
          : vacio("Todavía no guardaste valuaciones. Se arman en Empresas › Valuación de empresas.");
        const In = A.informesGuardados ? A.informesGuardados() : [];
        $("wsInf").innerHTML = In.length ? In.map(x => item(x.titulo, x.series + (x.series === 1 ? " serie" : " series") + " · " + fecha(x.fecha), b("Abrir", `data-in-ab="${esc(x.id)}"`) + b("Borrar", `data-in-bo="${esc(x.id)}"`))).join("")
          : vacio("Todavía no guardaste informes. Se arman en la pestaña Informes y se guardan con «Guardar informe».");
        const mco = leerLS("ecoarg.proyectos.temporales.v1") || [];
        $("wsMco").textContent = (mco.length ? "Tenés " + mco.length + (mco.length === 1 ? " regresión guardada" : " regresiones guardadas") : "Todavía no guardaste regresiones") + " desde Datos › Comparar series de distintas frecuencias. Se reabren allí con sus variables, transformaciones e intervalo.";
        if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(q => { if (q && q.quota) $("wsCuota").textContent = "Este sitio usa " + nf((q.usage || 0) / 1048576, 1) + " MB de " + nf(q.quota / 1048576, 0) + " MB disponibles en este navegador."; }).catch(() => {});
        filtrar();
      }
      function filtrar() {
        const q = $("wsBuscar").value.trim();
        for (const id of ["wsPj", "wsEmp", "wsVal", "wsInf"]) {
          const L = [...$(id).querySelectorAll("li")].filter(li => !li.classList.contains("mute"));
          const ok = q && E.buscar ? new Set(E.buscar(L.map(el => ({ el, nombre: el.textContent })), q).map(x => x.el)) : null;
          for (const li of L) li.hidden = !!ok && !ok.has(li);
        }
      }
      $("wsBuscar").addEventListener("input", filtrar);

      const confirmar = t => window.confirm(t + " No se puede deshacer.");
      document.getElementById("proyectos").addEventListener("click", e => {
        const t = e.target.closest("button"); if (!t) return; const d = t.dataset;
        if (d.pjAb != null) { const p = A.pjTrabajos()[+d.pjAb]; if (p && A.pjRestore) A.pjRestore(p).then(() => { const aviso = document.createElement("p"); aviso.className = "msg aviso-restauracion"; aviso.setAttribute("role", "status"); aviso.textContent = $("pjMsg").textContent; const sec = document.querySelector("main section:not([hidden])") || document.getElementById(location.hash.slice(1)); if (sec) { sec.querySelector(".aviso-restauracion")?.remove(); sec.prepend(aviso); } }).catch(er => msg("No se pudo abrir el análisis: " + er.message, true)); }
        else if (d.pjRe != null) { const p = A.pjTrabajos()[+d.pjRe]; const n = p && window.prompt("Nuevo nombre del análisis", p.nombre); if (n && n.trim()) { if (!A.pjRenombrar(+d.pjRe, n)) msg("No se pudo guardar el nombre.", true); pintar(); } }
        else if (d.pjBa != null) A.pjExportar(+d.pjBa);
        else if (d.pjBo != null) { const p = A.pjTrabajos()[+d.pjBo]; if (p && confirmar("¿Borrar el análisis «" + p.nombre + "» de este navegador?")) { A.pjBorrar(+d.pjBo); pintar(); msg("Análisis borrado."); } }
        else if (d.emAb != null) A.abrirPresupuesto(d.emAb);
        else if (d.emBo != null) { const x = (A.empresasGuardadas() || []).find(z => z.id === d.emBo); if (x && confirmar("¿Borrar el presupuesto «" + x.nombre + "» de este navegador?")) { const r = A.borrarPresupuesto(d.emBo); pintar(); msg(r.ok ? "Presupuesto borrado." : "No se pudo borrar: " + r.error + ".", !r.ok); } }
        else if (d.vaAb != null) A.abrirValuacion(d.vaAb);
        else if (d.vaBo != null) { const x = A.valuacionesGuardadas().find(z => z.id === d.vaBo); if (x && confirmar("¿Borrar la valuación «" + x.nombre + "» de este navegador?")) { A.borrarValuacion(d.vaBo); pintar(); msg("Valuación borrada."); } }
        else if (d.inAb != null) A.abrirInforme(d.inAb);
        else if (d.inBo != null) { const x = A.informesGuardados().find(z => z.id === d.inBo); if (x && confirmar("¿Borrar el informe «" + x.titulo + "» de este navegador?")) { A.borrarInforme(d.inBo); pintar(); msg("Informe borrado."); } }
      });
      $("wsPjImp").addEventListener("change", async ev => {
        const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
        if (f.size > 20 * 1024 * 1024) { msg("El archivo supera 20 MB.", true); return; }
        try { const p = JSON.parse(await f.text()); if (!A.pjImportar(p, f.name.replace(/\.json$/i, ""))) throw new Error("no es un análisis guardado de ECONOMÍA Argentina"); pintar(); msg("Análisis importado."); }
        catch (er) { msg("No se pudo importar: " + er.message + ".", true); }
      });

      /* ---------- respaldo completo ---------- */
      async function respaldo() {
        const base = A.empresasRespaldo ? A.empresasRespaldo() : { formato: "ecoarg.respaldo", presupuestos: [], proyectos: leerLS("ecoarg.proyectos.v1") || [], formulas: leerLS("ecoarg.formulas.v1") || [] };
        const o = Object.assign({}, base, { version: 2, fecha: new Date().toISOString(), valuaciones: A.valuacionesTodas ? A.valuacionesTodas() : [], informes: A.informesTodos ? A.informesTodos() : [],
          informe_borrador: leerLS("ecoarg.informe.v1"), favoritas: leerLS("ecoarg.favoritas.v1") || [], regresiones_comparador: leerLS("ecoarg.proyectos.temporales.v1") || [], estimaciones: null });
        try {
          if (E.registro) { const regs = await E.registro.listar(); if (regs.length) { const p = await E.registro.crearProyecto("Respaldo completo " + fecha(o.fecha), ""); for (const r of regs) await E.registro.agregarAProyecto(p.id, { registro: r.id }); o.estimaciones = await E.registro.exportarProyecto(p.id, { SR: A.SR, incluirPrivados: false }); } }
        } catch (er) { o.aviso_estimaciones = "no se pudieron incluir las estimaciones: " + er.message; }
        return o;
      }
      $("wsRespBajar").addEventListener("click", async () => {
        const o = await respaldo();
        bajar("respaldo_economia_argentina_" + o.fecha.slice(0, 10) + ".json", JSON.stringify(o, null, 1), "application/json");
        const n = (o.presupuestos || []).length, est = o.estimaciones ? o.estimaciones.registros.length : 0, om = o.estimaciones ? o.estimaciones.omitidos_por_datos_propios.length : 0;
        msg("Respaldo descargado: " + (o.proyectos || []).length + " análisis, " + n + " presupuestos, " + o.valuaciones.length + " valuaciones, " + o.informes.length + " informes y " + est + " estimaciones" + (om ? " (quedaron afuera " + om + " que usan datos propios)" : "") + ". Guardalo en un lugar seguro.");
      });
      $("wsRespCargar").addEventListener("change", async ev => {
        const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
        try {
          const o = JSON.parse(await f.text());
          const r = A.empresasImportarRespaldo ? A.empresasImportarRespaldo(o) : { presupuestos: 0, extra: [] };
          const partes = [r.presupuestos + " presupuestos" + (r.renombrados ? " (" + r.renombrados + " con otro identificador)" : "")].concat(r.extra || []);
          if (o.version === 2) {
            if (A.importarValuaciones) partes.push(A.importarValuaciones(o.valuaciones) + " valuaciones");
            if (A.importarInformes) partes.push(A.importarInformes(o.informes) + " informes");
            if (Array.isArray(o.favoritas) && o.favoritas.length) { const act = leerLS("ecoarg.favoritas.v1") || [], nu = o.favoritas.filter(x => typeof x === "string" && !act.includes(x)); if (nu.length) { try { localStorage.setItem("ecoarg.favoritas.v1", JSON.stringify(act.concat(nu))); partes.push(nu.length + " series favoritas"); } catch (er) { /* sin espacio */ } } }
            if (Array.isArray(o.regresiones_comparador) && o.regresiones_comparador.length) { const act = leerLS("ecoarg.proyectos.temporales.v1") || [], h = new Set(act.map(x => x.huella)), nu = o.regresiones_comparador.filter(x => x && x.datos && typeof x.huella === "string" && !h.has(x.huella)); if (nu.length) { try { localStorage.setItem("ecoarg.proyectos.temporales.v1", JSON.stringify(act.concat(nu))); partes.push(nu.length + " regresiones del comparador"); } catch (er) { /* sin espacio */ } } }
            if (o.estimaciones && E.registro) { try { const q = await E.registro.importarProyecto(E.revisarJSON ? E.revisarJSON(JSON.stringify(o.estimaciones)) : o.estimaciones); partes.push(q.importados.length + " estimaciones" + (q.rechazados.length ? " (" + q.rechazados.length + " rechazadas por no ser íntegras)" : "")); if (A.pintarRegistro) A.pintarRegistro(); } catch (er) { partes.push("estimaciones no importadas (" + er.message + ")"); } }
          }
          pintar(); msg("Respaldo importado, sin pisar nada de lo que ya tenías: " + partes.join(", ") + "." + (r.datos && r.datos !== ((window.ECO_MANIF || {}).id || null) ? " Se hizo con otra versión de los datos: al abrir cada trabajo se recalcula con los datos del día." : ""));
        } catch (er) { msg("No se importó el respaldo: " + er.message + ".", true); }
      });

      const pm = A.MODS.proyectos; A.MODS.proyectos = () => { if (pm) pm(); pintar(); };
      A.guardadosPintar = pintar;
      if (location.hash.split("/")[0] === "#proyectos") pintar();
    })();
  };

  /* ======================================================================================================================
     pantalla · tabla única de Guardados, Enter en «Guardar análisis» y elección entre Coyuntura y Personalizado · antes app28.js (secciones 5, 5b y 6)
     ====================================================================================================================== */
  ETAPAS.pantalla = function (c) {
    "use strict";
    const { A, $, esc, norm, luego } = c;
    /* ---------- 5. Mis trabajos › Guardados: una sola tabla con buscador, tipo y orden; el respaldo al pie ---------- */
    const pj = $("proyectos");
    if (pj && $("wsPj")) {
      const donde = pj.querySelector(".ws-donde"), grid = pj.querySelector(".ws-grid"), mco = $("wsCardMco"), rg = $("rgCard"), buscar = $("wsBuscar"), wsMsg = $("wsMsg");
      const caja = document.createElement("div"); caja.className = "ws-tabla-box"; caja.id = "wsTablaBox";
      caja.innerHTML = `<div class="ws-ult" id="wsUlt" hidden></div>
        <div class="ws-filtros"><label class="grow" id="wsBuscarLab">Buscar entre tus trabajos</label>
          <label>Tipo<select id="wsTipo"><option value="">Todos los tipos</option><option value="pj">Análisis</option><option value="em">Presupuesto</option><option value="va">Valuación</option><option value="in">Informe</option><option value="rf">Regresión de frecuencias</option></select></label>
          <label>Orden<select id="wsOrden"><option value="rec">Más recientes</option><option value="ant">Más antiguos</option><option value="nom">Nombre</option></select></label>
          <span class="ws-imp" id="wsImpHost"></span></div>
        <h3 class="ws-tit">Trabajos guardados</h3>
        <div class="scroll"><table class="ws-tabla" id="wsTabla"><thead><tr><th>Nombre</th><th>Tipo</th><th>Última modificación</th><th>Acciones</th></tr></thead><tbody></tbody></table></div>
        <p class="ws-nuevo small">Crear un trabajo nuevo: <a href="#econometria">Análisis</a> · <a href="#empresas">Presupuesto</a> · <a href="#empresas/valuacion">Valuación</a> · <a href="#informes">Informe</a></p>
        <p class="ws-links small"><a href="#rgCard" data-ir="rgTab">Estimaciones registradas</a> · <a href="#rgCard" data-ir="rgCompararSalida23">Comparar resultados</a> · <a href="#rgCard" data-ir="rgExp">Importar o exportar paquete</a> · <span id="wsMcoHost"></span></p>`;
      const h = pj.querySelector(":scope > .head");
      (h || pj.firstElementChild).after(caja);
      if (wsMsg) caja.prepend(wsMsg);
      if (buscar) { const vieja = buscar.closest("label"); $("wsBuscarLab").append(buscar); if (vieja && !vieja.querySelector("input, select")) vieja.remove(); }
      const impLab = $("wsPjImp") && $("wsPjImp").closest("label"); if (impLab) { impLab.className = "btn"; impLab.firstChild.textContent = "Importar análisis"; $("wsImpHost").append(impLab); }
      const vpa = $("varProyectosAbrir"); if (vpa) { vpa.className = "lnk"; vpa.textContent = "Regresiones del comparador de frecuencias (en Datos)"; $("wsMcoHost").append(vpa); }
      const cmp = $("wsCmpHost"); if (cmp) caja.append(cmp);
      if (grid) grid.hidden = true;
      if (mco) mco.hidden = true;
      if (rg) caja.after(rg);
      // respaldo al pie: texto breve y la explicación completa en un desplegable
      if (donde) {
        pj.append(donde); donde.classList.add("ws-pie");
        const t = donde.querySelector(".prevbar h3"); if (t) t.textContent = "Guardado local en este navegador";
        const largo = donde.querySelector("p.note");
        if (largo) { const d = document.createElement("details"); d.className = "ws-resp-det"; d.innerHTML = "<summary>Cómo funciona el respaldo</summary>"; largo.before(d); d.append(largo);
          const corto = document.createElement("p"); corto.className = "small"; corto.textContent = "No hay cuenta ni servidor: lo guardado queda en esta computadora y en este navegador. El respaldo completo es un archivo con todo lo de esta página; el análisis individual se descarga desde su fila."; d.before(corto); }
      }
      pj.querySelectorAll('.ws-links a[data-ir]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); if (rg) rg.open = true; const el = $(a.dataset.ir) || rg; el.scrollIntoView({ block: "center" }); if (el.matches("button, input, select")) el.focus({ preventScroll: true }); }));

      const SECC = { "#observatorio": "Panorama", "#finanzas": "Mercados", "#econometria": "Análisis", "#microdatos": "Empleo e ingresos", "#modelos": "Simulación", "#empresas": "Empresas" };
      const TIPO = { pj: "Análisis", em: "Presupuesto", va: "Valuación", in: "Informe", rf: "Regresión de frecuencias" };
      const fecha = f => A.fechaTrabajo(f);  // v75 · UX04: la misma fecha, en hora de la Argentina, en todas las listas
      const leer = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
      const b = (t, attrs, cls) => `<button type="button" class="${cls || "lnk"}" ${attrs}>${t}</button>`;
      const mas = items => `<details class="ws-mas"><summary>Más</summary><div class="ws-mas-m">${items.join("")}</div></details>`;
      function filas() {
        const out = [];
        (A.pjTrabajos ? A.pjTrabajos() : []).forEach((p, i) => out.push({ k: "pj", nom: p.nombre, det: A.lugarTrabajo(p), f: p.fecha,
          acc: b("Abrir", `data-pj-ab="${i}"`) + b("Descargar", `data-pj-ba="${i}"`) + mas([b("Renombrar", `data-pj-re="${i}"`), b("Borrar", `data-pj-bo="${i}"`, "lnk peligro")]) }));
        (A.empresasGuardadas ? A.empresasGuardadas() : []).forEach(x => out.push({ k: "em", nom: x.nombre, det: x.meses && x.meses.length && A.E ? A.E.periodo(x.meses[0]) + " a " + A.E.periodo(x.meses[x.meses.length - 1]) : "", f: x.fecha,
          acc: b("Abrir", `data-em-ab="${esc(x.id)}"`) + mas([b("Borrar", `data-em-bo="${esc(x.id)}"`, "lnk peligro")]) }));
        (A.valuacionesGuardadas ? A.valuacionesGuardadas() : []).forEach(x => out.push({ k: "va", nom: x.nombre, det: x.unidad, f: x.fecha,
          acc: b("Abrir", `data-va-ab="${esc(x.id)}"`) + mas([b("Borrar", `data-va-bo="${esc(x.id)}"`, "lnk peligro")]) }));
        (A.informesGuardados ? A.informesGuardados() : []).forEach(x => out.push({ k: "in", nom: x.titulo, det: x.series + (x.series === 1 ? " serie" : " series"), f: x.fecha,
          acc: b("Abrir", `data-in-ab="${esc(x.id)}"`) + mas([b("Borrar", `data-in-bo="${esc(x.id)}"`, "lnk peligro")]) }));
        (leer("ecoarg.proyectos.temporales.v1") || []).forEach(x => x && x.datos && out.push({ k: "rf", nom: x.datos.nombre || "Proyecto sin nombre", det: "se reabre en Datos", f: "",
          acc: b("Abrir en Datos", 'data-ws-rf="1"') }));
        return out;
      }
      // v80 (auditoría visual V07): sin trabajos, dos tareas separadas (crear y recuperar) y un solo camino a cada destino
      const VACIO = `<div class="ws-vacio"><div class="ws-bloque"><h3>Crear un trabajo</h3><div class="ws-filas">
          <a class="ws-fila" href="#econometria"><span>Análisis de datos</span><small>Estimar un modelo con series o con la EPH</small></a>
          <a class="ws-fila" href="#empresas"><span>Presupuesto o valuación</span><small>Escenarios de dólar e inflación, o flujo de fondos descontados</small></a>
          <a class="ws-fila" href="#informes"><span>Informe</span><small>De coyuntura o de seguimiento, en PDF o Excel</small></a></div>
          <p class="small ws-ej">Para conocer las herramientas: <button type="button" class="lnk" data-ws-ej="em">presupuesto de ejemplo</button> · <button type="button" class="lnk" data-ws-ej="va">valuación de ejemplo</button></p></div>
        <div class="ws-bloque"><h3>Recuperar un trabajo</h3><p class="small">Elegí un archivo que hayas descargado antes desde la plataforma: un análisis suelto o la copia completa de esta página.</p>
          <p class="ws-vacio-acc"><button type="button" class="btn alt" data-ws-imp="1">Importar análisis</button><button type="button" class="btn alt" data-ws-resp="1">Restaurar copia completa</button></p></div></div>`;
      function pintar() {
        const F = filas(), tb = $("wsTabla").tBodies[0], q = (buscar && buscar.value.trim()) || "", tipo = $("wsTipo").value, orden = $("wsOrden").value;
        let L = F.filter(x => !tipo || x.k === tipo);
        if (q) { const nq = norm(q); L = A.E && A.E.buscar ? A.E.buscar(L.map(x => Object.assign({ nombre: x.nom + " " + TIPO[x.k] + " " + x.det + " " + fecha(x.f) }, x)), q) : L.filter(x => norm(x.nom + " " + TIPO[x.k] + " " + fecha(x.f)).includes(nq)); }
        const t = x => { const d = new Date(x.f); return isNaN(d) ? 0 : d.getTime(); };
        L = L.slice().sort(orden === "nom" ? (a, c) => norm(a.nom).localeCompare(norm(c.nom)) : orden === "ant" ? (a, c) => (t(a) || Infinity) - (t(c) || Infinity) : (a, c) => t(c) - t(a));
        // v75 · UX14: sin trabajos guardados no se muestran filtros ni encabezados: lo primero son los caminos para empezar
        { const fl = document.querySelector("#proyectos .ws-filtros"); if (fl) fl.hidden = !F.length; if ($("wsTabla").tHead) $("wsTabla").tHead.hidden = !F.length;
          // v80 (V07): sin trabajos no se repiten títulos ni accesos; el encabezado dice qué pasa y el pie vuelve cuando hay algo guardado
          pj.classList.toggle("ws-sin", !F.length); caja.querySelectorAll(".ws-tit, .ws-nuevo, .ws-links").forEach(x => { x.hidden = !F.length; });
          const h2 = pj.querySelector(":scope > .head h2"), hp = pj.querySelector(":scope > .head p");
          if (h2) { if (!h2.dataset.orig) { h2.dataset.orig = h2.textContent; if (hp) hp.dataset.orig = hp.textContent; }
            h2.textContent = F.length ? h2.dataset.orig : "Todavía no guardaste trabajos"; if (hp) hp.textContent = F.length ? hp.dataset.orig : "Cuando guardes un análisis, un presupuesto, una valuación o un informe, lo vas a encontrar acá. Se guarda en este navegador."; } }
        tb.innerHTML = !F.length ? `<tr class="ws-fila-vacia"><td colspan="4">${VACIO}</td></tr>`
          : !L.length ? `<tr class="ws-fila-vacia"><td colspan="4" class="mute">Ningún trabajo coincide con la búsqueda o el tipo elegido.</td></tr>`
          : L.map(x => `<tr data-tipo="${x.k}"><td data-l="Nombre"><b>${esc(x.nom)}</b>${x.det ? ` <span class="small mute">${esc(x.det)}</span>` : ""}</td><td data-l="Tipo">${TIPO[x.k]}</td><td data-l="Última modificación">${x.f ? fecha(x.f) : '<span class="mute">sin fecha</span>'}</td><td data-l="Acciones" class="ws-acc2">${x.acc}</td></tr>`).join("");
        // el trabajo más reciente, primero
        const ult = F.filter(x => x.f).sort((a, c) => t(c) - t(a))[0], u = $("wsUlt");
        u.hidden = !ult;
        if (ult) u.innerHTML = `<span><span class="small mute">Seguir con el último trabajo</span> <b>${esc(ult.nom)}</b> <span class="small mute">${TIPO[ult.k]} · ${fecha(ult.f)}</span></span>` + ult.acc.replace(/<button type="button" class="lnk"([^>]*)>Abrir<\/button>.*/s, '<button type="button" class="btn"$1>Abrir</button>');
      }
      const pl = luego(pintar, 40);
      ["wsPj", "wsEmp", "wsVal", "wsInf", "wsMco"].forEach(id => { const el = $(id); if (el) new MutationObserver(pl).observe(el, { childList: true, subtree: true, characterData: true }); });
      if (buscar) buscar.addEventListener("input", pl);
      $("wsTipo").addEventListener("change", pl); $("wsOrden").addEventListener("change", pl);
      pj.addEventListener("click", e => {
        const t = e.target.closest("button"); if (!t) return;
        if (t.dataset.wsRf && vpa) vpa.click();
        else if (t.dataset.wsImp) $("wsPjImp").click();
        else if (t.dataset.wsResp) $("wsRespCargar").click();
        else if (t.dataset.wsEj === "em") { location.hash = "#empresas"; setTimeout(() => { const x = $("emEj"); if (x) x.click(); }, 120); }
        else if (t.dataset.wsEj === "va") { location.hash = "#empresas/valuacion"; setTimeout(() => { const x = $("vaEj"); if (x) x.click(); }, 160); }
        const d = t.closest(".ws-mas"); if (d && t.closest(".ws-mas-m")) d.open = false;
      });
      document.addEventListener("click", e => { pj.querySelectorAll(".ws-mas[open]").forEach(d => { if (!d.contains(e.target)) d.open = false; }); });
      window.addEventListener("hashchange", pl);
      pintar(); A.uxGuardadosTabla = pintar;
    }

    /* ---------- 5b. «Guardar análisis»: Enter en el nombre guarda igual que el botón (prueba de aceptación de la guía) ---------- */
    const pjName = $("pjName"), pjSave = $("pjSave");
    if (pjName && pjSave) pjName.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && !pjSave.disabled) { e.preventDefault(); pjSave.click(); } });

    /* ---------- 6. Informes: Coyuntura o Personalizado, con el resultado y la siguiente acción a la vista ---------- */
    const inf = $("obsInf");
    if (inf && $("infCoyPdf") && $("ipTit")) {
      const cCoy = $("infCoyPdf").closest(".card"), cPer = $("ipTit").closest(".card");
      const sel = document.createElement("div"); sel.className = "inf-elegir"; sel.id = "infElegir"; sel.setAttribute("role", "group"); sel.setAttribute("aria-label", "Tipo de informe");
      sel.innerHTML = `<button type="button" data-inf="coy" aria-pressed="true"><b>Informe de Coyuntura</b><span>Listo para descargar: precios, actividad, empleo, dinero, sector externo y fiscal.</span></button>
        <button type="button" data-inf="per" aria-pressed="false"><b>Informe de seguimiento</b><span>Elegís hasta 12 series, el período, los gráficos y los resultados a sumar.</span></button>`;
      cCoy.before(sel);
      const tb = inf.querySelector(":scope > .rev23-taskbar");
      if (tb) tb.querySelectorAll("button").forEach(x => { if (/^Informe de coyuntura|^Personalizar informe/.test(x.textContent.trim())) x.hidden = true; });   // el selector hace lo mismo
      // v80 (auditoría visual V08): primero se elige el informe (con la elección escrita en la opción) y después la salida;
      // «Vista previa» y «Resultados guardados» quedan debajo del informe elegido
      const tit = document.createElement("h3"); tit.className = "inf-elegir-t"; tit.textContent = "Elegí un informe"; sel.before(tit);
      if (tb && $("infPrev")) { $("infPrev").before(tb); tb.classList.add("inf-otras"); }
      const elegir = k => {
        sel.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.inf === k)));
        cCoy.classList.toggle("inf-oculto", k !== "coy"); cPer.classList.toggle("inf-oculto", k !== "per");
        if (k === "coy") cifras();
      };
      sel.addEventListener("click", e => { const x = e.target.closest("button[data-inf]"); if (x) elegir(x.dataset.inf); });
      A.informeElegir = elegir;
      // Coyuntura: período y tres cifras principales (las mismas del Resumen del Panorama) e identificador de la publicación al final
      const cif = document.createElement("div"); cif.className = "inf-cifras"; cif.id = "infCifras"; cif.hidden = true;
      const acciones = $("infCoyPdf").parentElement; acciones.before(cif);
      const pie = document.createElement("p"); pie.className = "small mute inf-pub"; pie.id = "infPub"; cCoy.append(pie);
      function cifras() {
        // las mismas tres cifras del Resumen del Panorama (último dato de inflación mensual, EMAE interanual y desocupación),
        // leídas de las series ya cargadas: no se vuelve a armar el Panorama ni se consulta nada afuera
        const SR = A.SR, E = A.E, nf = A.nf, sg = A.sg, T = [];
        if (SR && SR.S && E && nf && sg) {
          const S = SR.S, idx = SR.idx, last = k => { if (!S[k]) return null; const v = S[k].v; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
          const im = last("infm"), ea = last("emaea"), de = last("desoc");
          if (im) T.push(["Inflación mensual, " + E.lab(im.t), nf(im.v) + "%", S.infm.v[im.i - 1] != null ? sg(im.v - S.infm.v[im.i - 1]) + " p.p. frente a " + E.lab(idx[im.i - 1]) : ""]);
          if (ea) T.push(["Actividad (EMAE), " + E.lab(ea.t), sg(ea.v) + "%", "Variación interanual, sin estacionalidad"]);
          if (de) T.push(["Desocupación, " + E.labQ(de.t - 1), nf(de.v) + "%", S.desoc.v[de.i - 12] != null ? sg(de.v - S.desoc.v[de.i - 12]) + " p.p. en un año" : ""]);
        }
        cif.hidden = !T.length;
        cif.innerHTML = T.length ? '<p class="small mute">Lo que muestra hoy</p><div class="inf-cifras-g">' + T.map(([l, v, d]) => `<div><span class="small">${esc(l)}</span><b>${esc(v)}</b><span class="small mute">${esc(d)}</span></div>`).join("") + "</div>" : "";
        const id = (window.ECO_MANIF || {}).id || "";
        pie.textContent = id ? "Identificador de la publicación de datos: " + id + ". Las notas de cada cifra van al final del PDF y del Excel." : "";
      }
      // Personalizado, paso 5: guardar primero; la especificación queda como acción secundaria
      const gu = $("ipGuardar"), pdf = $("ipPdf"), xls = $("ipXls"), ver = $("ipVer"), js = $("ipJson"), car = $("ipCargar") && $("ipCargar").closest("label");
      if (gu && pdf) {
        const fila = pdf.parentElement; fila.classList.add("inf-acc");
        gu.className = "btn"; pdf.className = "btn alt";
        fila.prepend(gu);
        const sec = document.createElement("p"); sec.className = "inf-sec small"; sec.append("Especificación del informe: ");
        if (js) { js.className = "lnk"; sec.append(js); }
        if (car) { sec.append(" · "); car.className = "lnk"; sec.append(car); }
        fila.after(sec);
        const t5 = fila.previousElementSibling; if (t5 && /Paso 5/.test(t5.textContent)) t5.innerHTML = "<b>Paso 5 · Guardar o descargar</b> <span class=\"mute\">Al abrir un informe guardado se arma con los datos del día; el PDF y el Excel son una copia con los datos de hoy.</span>";
        // después de guardar: abrir en Guardados
        const m = $("ipMsg");
        if (m) new MutationObserver(() => { if (!m.hidden && /guardado|Se actualizó/i.test(m.textContent) && !m.querySelector(".inf-abrir")) { const a = document.createElement("a"); a.href = "#proyectos"; a.className = "inf-abrir"; a.textContent = "Abrir en Guardados"; m.append(" ", a); } }).observe(m, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
      }
      // sin resultados registrados: abrir Análisis o seguir sin ellos
      const pintarSinRes = () => { inf.querySelectorAll("h4").forEach(h => { if (!/Resultados registrados/.test(h.textContent)) return; const p = h.nextElementSibling;
        if (p && /Sin resultados registrados/.test(p.textContent) && !p.querySelector("a")) p.innerHTML = 'Sin resultados registrados. Para sumar una estimación, <a href="#econometria">abrí Análisis</a> y registrala; también podés seguir sin resultados.'; }); };
      new MutationObserver(luego(pintarSinRes, 40)).observe(cPer, { childList: true, subtree: true }); pintarSinRes();
      // si llegan series nuevas (desde Datos, «Preparar informe») se abre el personalizado con lo recibido
      const nSeries = () => $("ipLista") ? $("ipLista").querySelectorAll("li:not(.mute)").length : 0;
      let nAntes = nSeries();
      const actual = () => (sel.querySelector('[aria-pressed="true"]') || { dataset: { inf: "coy" } }).dataset.inf;
      const alEntrar = () => { if (location.hash.split("/")[0] !== "#informes") return; const n = nSeries(); elegir(n > nAntes || /personaliz/.test(location.hash) ? "per" : actual()); nAntes = n; };
      window.addEventListener("hashchange", () => setTimeout(alEntrar, 80));
      if ($("ipLista")) new MutationObserver(() => { if (location.hash.split("/")[0] !== "#informes") return; const n = nSeries(); if (n > nAntes && actual() !== "per") elegir("per"); nAntes = n; }).observe($("ipLista"), { childList: true });
      elegir("coy"); setTimeout(alEntrar, 0);
    }
  };

  /* ======================================================================================================================
     informesModulos · informes automáticos de cada módulo y su versión personalizable · antes informes_modulos.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.informesModulos = function () {
    // informes_modulos.js · v52: informes automáticos en cada módulo, con título fijo, y su versión personalizable.
    // · Panorama: Informe de Coyuntura (Resumen), de Actividad, de Precios e Inflación, Fiscal y Monetario y del Sector Externo.
    // · Mercados: Informe de Mercados. Empleo e ingresos: Informe de Empleo e Ingresos. Empresas ya tiene sus dos informes
    //   (Presupuesto y Escenarios, y Valuación). Datos manda las series del comparador al informe de seguimiento.
    // · «Personalizar» pasa las series del informe al informe de seguimiento, donde se agregan, quitan o reordenan.
    // Todos usan el mismo motor de informes.js (mismas cifras que la página) y salen con la carátula y la cabecera de la marca.
    (() => {
      const A = window.APP, E = A && A.E, $ = id => document.getElementById(id);
      if (!A || !E || !E.INFORMES_TEMATICOS) return;
      const T = E.INFORMES_TEMATICOS;
      const espec = k => k === "coyuntura" ? E.ESPEC_COYUNTURA : T[k];
      const titulo = k => E.tituloInforme(espec(k));
      // pestaña de Panorama → informe (Regiones y Datos no tienen uno propio)
      const POR_PESTANA = { coy: "coyuntura", act: "actividad", exp: "precios", fm: "fiscal", mon: "externo" };

      function franja(k, extra) {
        const d = document.createElement("div"); d.className = "inf-mod"; d.dataset.informe = k; d.dataset.extra = extra || "";
        const id = "infMod_" + k + (extra || "");
        d.innerHTML = `<p class="inf-mod-t"><b></b><span>En PDF, con carátula, cifras clave, gráficos, lectura y fuentes; o en Excel con los datos.</span></p>
          <div class="inf-mod-b"><button type="button" class="btn" data-f="pdf">Descargar PDF</button><button type="button" class="btn alt" data-f="xlsx">Excel</button><button type="button" class="btn alt" data-f="per">Personalizar</button></div>
          <p class="msg" id="${id}" hidden role="status"></p>`;
        d.querySelector("b").textContent = titulo(k);
        d.addEventListener("click", e => { const b = e.target.closest("button[data-f]"); if (!b) return; const kk = d.dataset.informe;
          if (b.dataset.f === "per") { A.personalizarInforme && A.personalizarInforme(espec(kk)); return; }
          A.generarInforme && A.generarInforme(espec(kk), b.dataset.f, id); });
        return d;
      }
      // Panorama: una franja al pie que sigue a la pestaña activa
      function panorama() {
        const obs = $("observatorio"); if (!obs) return;
        let d = $("infModObs"); if (!d) { d = franja("coyuntura", "_obs"); d.id = "infModObs"; obs.append(d); }
        const b = document.querySelector("#obsSub button[aria-pressed=true]"), k = b && POR_PESTANA[b.dataset.v], enDatos = $("obsCat") && !$("obsCat").hidden && !!$("obsCat").offsetParent;
        d.hidden = !k || enDatos;
        if (k && d.dataset.informe !== k) { d.dataset.informe = k; d.querySelector("b").textContent = titulo(k); const m = d.querySelector(".msg"); if (m) m.hidden = true; }
      }
      function montar() {
        panorama();
        const fin = $("finanzas"); if (fin && !fin.querySelector(":scope > .inf-mod")) fin.append(franja("mercados"));
        const md = $("microdatos"); if (md && !md.querySelector(".inf-mod")) { const tb = md.querySelector(":scope > .rev23-taskbar"); (tb ? tb.before.bind(tb) : md.append.bind(md))(franja("empleo")); }
        // Mis trabajos › Informes: los temáticos, junto al de Coyuntura y al de seguimiento
        const sel = $("infElegir");
        if (sel && !sel.querySelector("[data-inf=tem]")) {
          const coy = sel.querySelector("[data-inf=coy]"), per = sel.querySelector("[data-inf=per]");   // v53: sus textos ya vienen de app28
          const b = document.createElement("button"); b.type = "button"; b.dataset.inf = "tem"; b.setAttribute("aria-pressed", "false");
          b.innerHTML = "<b>Informes por tema</b><span>Actividad, precios, fiscal, sector externo, mercados y empleo: listos para descargar o personalizar.</span>";
          (per || coy).after(b);
          const card = document.createElement("div"); card.className = "card inf-oculto"; card.id = "infTemas";
          card.innerHTML = "<h3>Informes por tema</h3><p class=\"note\">Cada uno también se descarga desde su módulo. «Personalizar» pasa sus series al informe de seguimiento.</p>";
          const L = document.createElement("div"); L.className = "inf-temas";
          for (const k of Object.keys(T)) { const f = franja(k, "_t"); const m = document.createElement("small"); m.className = "inf-mod-donde"; m.textContent = E.MODULO_INFORME[k] || ""; f.querySelector(".inf-mod-t").append(m); L.append(f); }
          card.append(L);
          const cPer = $("ipTit") && $("ipTit").closest(".card"); (cPer || sel).after(card);
          sel.addEventListener("click", e => { const x = e.target.closest("button[data-inf]"); if (!x) return; const tem = x.dataset.inf === "tem";
            card.classList.toggle("inf-oculto", !tem);
            if (tem) { sel.querySelectorAll("button[data-inf]").forEach(z => z.setAttribute("aria-pressed", String(z === x))); const cc = $("infCoyPdf") && $("infCoyPdf").closest(".card"); if (cc) cc.classList.add("inf-oculto"); if (cPer) cPer.classList.add("inf-oculto"); } });
        }
      }
      window.addEventListener("load", () => setTimeout(montar, 50));
      window.addEventListener("hashchange", () => setTimeout(montar, 120));
      document.addEventListener("click", e => { if (e.target.closest("#obsSub, #datosSub, #nav")) setTimeout(panorama, 80); });
      setTimeout(montar, 0);
      // las imágenes de la carátula y la cabecera se piden una vez, sin apuro, para que el primer PDF salga completo
      window.addEventListener("load", () => setTimeout(() => E.cargarImagenesInforme && E.cargarImagenesInforme(), 2500));
    })();
  };
})();
