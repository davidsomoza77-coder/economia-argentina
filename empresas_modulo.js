// empresas_modulo.js · v70: el código de la pantalla de Empresas en un solo archivo.
// Antes estaba en app13.js (presupuesto bajo escenarios), app23.js (selector de herramientas y valuación) y app28.js (pestañas,
// inicio y vistas abiertas). El código es el mismo, copiado tal cual; cada parte corre exactamente donde corría antes: app28.js
// llama a la suya con ECO_EMPRESAS.correr(nombre, contexto), e index.html llama a las otras dos donde estaban sus archivos.
// Los motores de cálculo siguen aparte: empresas.js (presupuesto y escenarios) y valuacion.js (flujo de fondos descontados).
// Se llama empresas_modulo.js porque empresas.js es el nombre del motor.
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_EMPRESAS = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Empresas: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* ======================================================================================================================
     presupuesto · presupuesto mensual bajo escenarios: inicio, importador, editor, validación, exposición y resultados · antes app13.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.presupuesto = function () {
    // Empresas (revisión 13, puntos 141 y 142; v27, UX-34 a UX-37): presupuesto mensual bajo escenarios. Pantalla de inicio sin
    // cálculo automático, importador guiado, editor básico y flujo presupuesto → validación → exposición → escenarios → resultados.
    // Todo se calcula en este navegador; los presupuestos se guardan solo en el almacenamiento local y nunca se envían.
    const A = window.APP, { E, $, nf, esc, chart, ds } = A;
    const LS = "ecoarg.empresas.v2", LS1 = "ecoarg.empresa.v1";
    const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
    // Revisión 15 (177): la escritura informa por qué falló (cuota llena o almacenamiento denegado) y nada se da por guardado sin persistir
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return { ok: true }; } catch (e) { return { ok: false, error: /quota/i.test(String(e && (e.name + e.message))) ? "el almacenamiento de este navegador está lleno" : "el navegador no deja guardar (" + ((e && e.name) || "sin permiso") + ")" }; } };
    const lsCrudo = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const bajar = (nombre, datos, tipo) => { const url = URL.createObjectURL(new Blob([datos], { type: tipo })), a = document.createElement("a"); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000); };
    const msg = (t, warn) => { const el = $("emMsg"); el.hidden = !t; el.className = "msg" + (warn ? " aviso" : " ok"); el.textContent = t || ""; };
    const num = (v, d) => v == null || !Number.isFinite(v) ? "No disponible" : nf(v, d == null ? 1 : d);
    // Revisión 15 (171): el editor usa el mismo intérprete estricto que los importadores, con el formato que declara el usuario.
    let fmtNum = (() => { try { return localStorage.getItem("ecoarg.formatoNumeros") === "punto" ? "punto" : "es-AR"; } catch (e) { return "es-AR"; } })();
    const huellaDe = o => { const t = JSON.stringify(o); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };

    /* ---------- presupuestos guardados (lista local) ---------- */
    let lista = lsGet(LS), danado = null;
    // un JSON dañado no se pisa: se aparta para poder descargarlo y se sigue con una lista vacía en memoria
    if (!Array.isArray(lista) && lsCrudo(LS) != null) { danado = lsCrudo(LS); try { localStorage.setItem(LS + ".danado", danado); } catch (e) { /* sin espacio: queda en memoria para descargar */ } lista = []; }
    else if (!Array.isArray(lista)) { const v1 = lsGet(LS1); lista = v1 && v1.presupuesto ? [{ id: "p1", fecha: new Date().toISOString(), st: v1 }] : []; if (lista.length) lsSet(LS, lista); }
    let estadoGuardado = { ok: true, fecha: null, error: null };
    A.empresasGuardadas = () => lista.map(x => ({ id: x.id, nombre: x.st.presupuesto.nombre, fecha: x.fecha, meses: x.st.presupuesto.meses }));
    // Revisión 14 (162): cada cálculo trabaja sobre una copia inmutable de los insumos (presupuesto, escenarios, release y versión del
    // motor) con su huella calculada antes del primer await. Solo el último trabajo pedido puede publicarse; exportación, PDF y registro
    // usan esa copia, nunca los controles actuales.
    let st = null, resultados = [], sens = null, huellaCalc = null, abiertoId = null, calc = null, jobSeq = 0, calculando = false;
    // Revisión 15 (177): guardado transaccional. Se arma la lista nueva aparte (con hasta 5 revisiones anteriores de cada presupuesto),
    // se intenta persistir y solo si se pudo pasa a ser la lista vigente. No se descarta ningún presupuesto en forma automática.
    const guardar = () => {
      if (!st || st.demo) return estadoGuardado;
      if (!abiertoId) abiertoId = "p" + Date.now().toString(36);
      const nueva = lista.slice(), i = nueva.findIndex(x => x.id === abiertoId), ahora = new Date().toISOString();
      const copia = JSON.parse(JSON.stringify(st)), prev = i >= 0 ? nueva[i] : null;
      const revs = prev ? [{ fecha: prev.fecha, st: prev.st }].concat(prev.revs || []).filter((r, j, a) => j === 0 || JSON.stringify(r.st) !== JSON.stringify(a[j - 1].st)).slice(0, 5) : [];
      const reg = { id: abiertoId, fecha: ahora, st: copia, revs: prev && JSON.stringify(prev.st) === JSON.stringify(copia) ? prev.revs || [] : revs };
      if (i >= 0) nueva[i] = reg; else nueva.unshift(reg);
      let r = lsSet(LS, nueva);
      if (!r.ok) { const sinRevs = nueva.map(x => Object.assign({}, x, { revs: [] })); r = lsSet(LS, sinRevs); if (r.ok) { lista = sinRevs; estadoGuardado = { ok: true, fecha: ahora, error: null, aviso: "se guardó sin revisiones anteriores por falta de espacio" }; pintarGuardado(); return estadoGuardado; } }
      if (r.ok) { lista = nueva; estadoGuardado = { ok: true, fecha: ahora, error: null }; }
      else estadoGuardado = { ok: false, fecha: estadoGuardado.fecha, error: r.error };
      pintarGuardado(); return estadoGuardado;
    };
    function pintarGuardado() {
      const el = $("emGuard"); if (!el) return;
      if (!st || st.demo) { el.textContent = st && st.demo ? "Demostración: no se guarda." : ""; el.className = "small mute"; return; }
      if (!estadoGuardado.ok) { el.innerHTML = "<b>Cambios sin guardar:</b> " + esc(estadoGuardado.error) + '. <button class="btn alt" id="emGuardBajar">Descargar el presupuesto (JSON)</button>'; el.className = "small aviso"; return; }
      el.textContent = estadoGuardado.fecha ? "Guardado en este navegador a las " + new Date(estadoGuardado.fecha).toTimeString().slice(0, 5) + (estadoGuardado.aviso ? " (" + estadoGuardado.aviso + ")" : "") + "." : ""; el.className = "small mute";
    }
    document.addEventListener("click", e => { if (e.target.id === "emGuardBajar" && st) bajar((st.presupuesto.nombre || "presupuesto").replace(/[^\w-]+/g, "_") + ".json", JSON.stringify(st.presupuesto, null, 1), "application/json"); });
    /* respaldo integral versionado: presupuestos (con revisiones), proyectos y fórmulas propias de este navegador, con la identidad de
       los datos; se importa sin pisar nada (un identificador repetido entra con otro nombre) */
    const RESP = "ecoarg.respaldo";
    function respaldo() {
      const leer = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
      return { formato: RESP, version: 1, fecha: new Date().toISOString(), datos: (window.ECO_MANIF || {}).id || null, release: (window.ECO_META || {}).release || null,
        presupuestos: lista, proyectos: leer("ecoarg.proyectos.v1") || [], formulas: leer("ecoarg.formulas.v1") || [] };
    }
    A.empresasRespaldo = respaldo;
    function importarRespaldo(o) {
      if (!o || o.formato !== RESP || (o.version !== 1 && o.version !== 2) || !Array.isArray(o.presupuestos)) throw new Error("no es un respaldo de ECONOMÍA Argentina");
      const malos = o.presupuestos.filter(x => !x || !x.st || !x.st.presupuesto || E.validarPresupuesto(x.st.presupuesto).length);
      if (malos.length) throw new Error(malos.length + " presupuestos del respaldo no son válidos");
      const nueva = lista.slice(), ids = new Set(nueva.map(x => x.id)); let n = 0, ren = 0;
      for (const x of o.presupuestos) { const dup = nueva.find(y => JSON.stringify(y.st) === JSON.stringify(x.st)); if (dup) continue; const c = JSON.parse(JSON.stringify(x)); if (ids.has(c.id)) { c.id = "p" + Date.now().toString(36) + n; ren++; } ids.add(c.id); nueva.push(c); n++; }
      const r = lsSet(LS, nueva); if (!r.ok) throw new Error(r.error + "; no se importó nada");
      lista = nueva;
      const extra = []; try { if (Array.isArray(o.proyectos) && o.proyectos.length) { const P = JSON.parse(localStorage.getItem("ecoarg.proyectos.v1") || "[]"); const nuevos = o.proyectos.filter(p => !P.some(q => JSON.stringify(q) === JSON.stringify(p))); if (nuevos.length && lsSet("ecoarg.proyectos.v1", P.concat(nuevos)).ok) extra.push(nuevos.length + " proyectos"); } } catch (e) { /* proyectos dañados: se informan abajo */ }
      if (Array.isArray(o.formulas) && o.formulas.length && A.fxImportar) { try { const f = A.fxImportar(o.formulas); if (f.nuevas) extra.push(f.nuevas + " fórmulas"); } catch (e) { extra.push("fórmulas no importadas (" + e.message + ")"); } }
      return { presupuestos: n, renombrados: ren, extra, datos: o.datos };
    }

    /* ---------- pantalla de inicio (UX-34): no se calcula nada hasta que el usuario elige ---------- */
    function inicio() {
      $("emInicio").hidden = false; $("emTrabajo").hidden = true; $("emImpBox").hidden = true;
      if (danado) $("emRespNota").innerHTML = '<span class="aviso">La lista guardada de presupuestos estaba dañada y no se pudo leer: se apartó sin borrarla. <button class="btn alt" id="emDanBajar">Descargar la copia dañada</button></span>';
      if ($("emCuota") && navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(q => { if (q && q.quota) $("emCuota").textContent = "Este sitio usa " + nf((q.usage || 0) / 1048576, 1) + " MB de " + nf(q.quota / 1048576, 0) + " MB disponibles en este navegador."; }).catch(() => {});
      $("emMis").innerHTML = lista.length ? lista.map(x => `<li><span><b>${esc(x.st.presupuesto.nombre)}</b> <span class="small mute">${esc(E.periodo(x.st.presupuesto.meses[0]))} a ${esc(E.periodo(x.st.presupuesto.meses[x.st.presupuesto.meses.length - 1]))} · ${esc(String(x.fecha).slice(0, 10).split("-").reverse().join("/"))}</span></span><span><button class="btn alt" data-ab="${esc(x.id)}">Abrir</button> ${(x.revs || []).length ? ` <button class="btn alt" data-rev="${esc(x.id)}" title="Abre la versión guardada anterior como copia">Versión anterior</button>` : ""} <button class="btn alt" data-bo="${esc(x.id)}" aria-label="Borrar ${esc(x.st.presupuesto.nombre)}">Borrar</button></span></li>`).join("")
        : '<li class="small mute">Todavía no hay presupuestos guardados en este navegador.</li>';
    }
    $("emMis").addEventListener("click", e => {
      const a = e.target.closest("[data-ab]"), b = e.target.closest("[data-bo]");
      if (a) { const x = lista.find(z => z.id === a.dataset.ab); if (x) abrir(JSON.parse(JSON.stringify(x.st)), x.id); }
      const rv = e.target.closest("[data-rev]"); if (rv) { const x = lista.find(z => z.id === rv.dataset.rev); if (x && x.revs && x.revs[0]) { const c = JSON.parse(JSON.stringify(x.revs[0].st)); c.presupuesto.nombre += " (versión del " + String(x.revs[0].fecha).slice(0, 16).replace("T", " ") + ")"; abrir(c, null); msg("Se abrió la versión anterior como copia: al editarla se guarda como un presupuesto nuevo."); } }
      if (b && window.confirm("¿Borrar este presupuesto de este navegador? No se puede deshacer.")) { const nueva = lista.filter(z => z.id !== b.dataset.bo), r = lsSet(LS, nueva); if (r.ok) lista = nueva; else msg("No se pudo borrar: " + r.error + ".", true); inicio(); }
    });
    A.abrirPresupuesto = id => {const x=lista.find(z=>z.id===id);if(!x)return false;location.hash="#empresas";setTimeout(()=>abrir(JSON.parse(JSON.stringify(x.st)),x.id),0);return true;};
    function abrir(nuevo, id) {
      st = nuevo; abiertoId = id || null; if (!st.escenarios) st.escenarios = E.escenariosDePartida(st.presupuesto); if (!st.refs) st.refs = [];
      resultados = []; sens = null; huellaCalc = null; calc = null; jobSeq++; calculando = false; guardar();
      $("emInicio").hidden = true; $("emImpBox").hidden = true; $("emTrabajo").hidden = false; msg("");
      pintarEditor(); pintarEscenarios(); paso("pre"); estado();
      if (A.MODS.proyectos && document.querySelector("#proyectos.on")) A.MODS.proyectos();
    }
    $("emVolver").addEventListener("click", () => { jobSeq++; calculando = false; inicio(); msg(""); });
    // v33: la demostración abre con los escenarios ya calculados, para ver enseguida qué devuelve la herramienta
    $("emEj").addEventListener("click", () => { abrir({ presupuesto: E.presupuestoEjemplo(), escenarios: null, demo: true }); aplicarTray("rem", true); calcular({ auto: true }); });
    $("emNuevo").addEventListener("click", () => {
      const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 2, meses = Array.from({ length: 12 }, (_, i) => { const t = (y * 12 + m - 1) + i; return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); });
      const MK = window.ECO_MERC || {}, cero = () => Array(12).fill(0);
      const cu = (id, nombre, tipo) => Object.assign({ id, nombre, tipo, valores: cero(), rezago_ajuste: 0, cobro_pago: { contado: 1, rezago: 0 } }, tipo === "ingreso" ? { traspaso_fx: 0, elasticidad: 0, indexacion: 0 } : { exposicion_fx: 0, indexacion: 0 });
      abrir({ presupuesto: { version: E.PRESUPUESTO_VERSION || E.presupuestoEjemplo().version, nombre: "Presupuesto nuevo", moneda: "ARS", unidad: "millones de pesos", meses, caja_inicial: 0, cxc_inicial: 0, cxp_inicial: 0,
        tipo_cambio: Array(12).fill(Math.round(MK.spot || 1000)), inflacion: Array(12).fill(2), cuentas: [cu("ventas", "Ventas", "ingreso"), cu("costos", "Costos", "costo"), cu("gastos", "Gastos", "gasto")] }, escenarios: null });
      msg(aplicarTray("rem", true) ? "Presupuesto en blanco creado. El dólar y la inflación de cada mes salen de las expectativas del REM: podés cambiar la fuente o cargar los tuyos." : "Presupuesto en blanco creado. El tipo de cambio arranca en el mayorista del " + String(MK.spotFecha || "").split("-").reverse().join("/") + " y la inflación en 2% mensual: son supuestos para editar en la tabla.");
    });

    /* ---------- editor básico (paso 1) ---------- */
    const TIPO = { ingreso: "Ingreso", costo: "Costo", gasto: "Gasto" };
    const fmtIn = v => v == null ? "" : fmtNum === "punto" ? String(+(+v).toFixed(6)) : String(+(+v).toFixed(6)).replace(".", ",");
    function pintarEditor() {
      const P = st.presupuesto;
      $("emNom").value = P.nombre; $("emUnid").value = P.unidad; $("emCaja").value = P.caja_inicial || 0;
      $("emEd").tHead.innerHTML = "<tr><th style=\"text-align:left\">Cuenta</th><th>Tipo</th><th title=\"Proporción del monto que se mueve con el dólar: 0 = nada, 1 = todo\">Parte en dólares (0 a 1)</th><th title=\"Proporción del monto que se ajusta por inflación: 0 = nada, 1 = todo\">Parte indexada (0 a 1)</th>" + P.meses.map(m => `<th>${esc(E.periodo(m))}</th>`).join("") + "<th></th></tr>";
      const inp = (j, k, v, w) => `<input data-j="${j}" data-k="${k}" value="${esc(v)}" inputmode="decimal" style="width:${w || 74}px">`;
      const par = (k, t) => `<tr><td style="text-align:left"><b>${t}</b></td><td>Supuesto</td><td></td><td></td>${P[k].map((v, m) => `<td>${inp(k, m, fmtIn(v))}</td>`).join("")}<td></td></tr>`;
      $("emEd").tBodies[0].innerHTML = par("tipo_cambio", "Tipo de cambio (ARS por USD)") + par("inflacion", "Inflación mensual (%)")
        + P.cuentas.map((c, j) => `<tr><td style="text-align:left">${inp(j, "nombre", c.nombre || c.id, 170)}</td><td><select data-j="${j}" data-k="tipo">${Object.entries(TIPO).map(([k, t]) => `<option value="${k}"${c.tipo === k ? " selected" : ""}>${t}</option>`).join("")}</select></td>
          <td>${c.tipo === "ingreso" ? "–" : inp(j, "exposicion_fx", fmtIn(c.exposicion_fx || 0), 56)}</td><td>${inp(j, "indexacion", fmtIn(c.indexacion || 0), 56)}</td>${(c.valores || []).map((v, m) => `<td>${inp(j, m, fmtIn(v))}</td>`).join("")}<td><button class="btn alt" data-del="${j}" aria-label="Quitar ${esc(c.nombre || c.id)}">✕</button></td></tr>`).join("");
      pintarTray();
      $("emInfo").innerHTML = (st.demo ? '<span class="sello supuesto">Demostración: empresa ficticia</span> ' : "") + esc(`${P.nombre}: ${P.cuentas.length} cuentas, ${E.periodo(P.meses[0])} a ${E.periodo(P.meses[P.meses.length - 1])}, ${P.unidad}.`);
    }
    $("emEd").addEventListener("change", e => {
      const el = e.target, k = el.dataset.k, j = el.dataset.j; if (k == null) return;
      const P = st.presupuesto;
      const numero = () => { const r = E.leerNumero(el.value, fmtNum, { porcentaje: j === "inflacion" }); el.toggleAttribute("aria-invalid", !!r.error);
        if (r.error) { msg("No se tomó el valor: " + r.error + ". Corregilo o cambiá el formato de números.", true); throw r; } return r.v; };
      try {
      if (j === "tipo_cambio" || j === "inflacion") { const v = numero(); P[j][+k] = v; if (P.trayectoria && P.trayectoria.fuente !== "propia") { P.trayectoria = { fuente: "propia" }; pintarTray(); } }
      else {
        const c = P.cuentas[+j];
        if (k === "nombre") c.nombre = el.value.trim() || c.id;
        else if (k === "tipo") { c.tipo = el.value; if (c.tipo === "ingreso") { delete c.exposicion_fx; c.traspaso_fx = c.traspaso_fx || 0; c.elasticidad = c.elasticidad || 0; } else { c.exposicion_fx = c.exposicion_fx || 0; delete c.traspaso_fx; delete c.elasticidad; } pintarEditor(); }
        else if (k === "exposicion_fx" || k === "indexacion") c[k] = numero();
        else c.valores[+k] = numero();
      }
      } catch (err) { if (err && err.error) {estado();return;} throw err; }
      msg(""); cambio();
    });
    $("emEd").addEventListener("click", e => { const b = e.target.closest("[data-del]"); if (!b) return; if (st.presupuesto.cuentas.length < 2) { msg("El presupuesto necesita al menos una cuenta.", true); return; } st.presupuesto.cuentas.splice(+b.dataset.del, 1); pintarEditor(); cambio(); });
    $("emAdd").addEventListener("click", () => { const P = st.presupuesto; let n = P.cuentas.length + 1; while (P.cuentas.some(c => c.id === "cuenta_" + n)) n++; P.cuentas.push({ id: "cuenta_" + n, nombre: "Cuenta " + n, tipo: "gasto", valores: Array(P.meses.length).fill(0), exposicion_fx: 0, indexacion: 0, rezago_ajuste: 0, cobro_pago: { contado: 1, rezago: 0 } }); pintarEditor(); cambio(); });
    for (const [id, k] of [["emNom", "nombre"], ["emUnid", "unidad"], ["emCaja", "caja_inicial"]]) $(id).addEventListener("change", e => { if (k === "caja_inicial") { const t = e.target.value.trim(), v = t === "" ? 0 : Number(t); if (!Number.isFinite(v)) { msg("La caja inicial tiene que ser un número.", true); return; } st.presupuesto[k] = v; } else st.presupuesto[k] = e.target.value.trim(); cambio(); });
    $("emFmt").value = fmtNum;
    $("emFmt").addEventListener("change", e => { fmtNum = e.target.value === "punto" ? "punto" : "es-AR"; try { localStorage.setItem("ecoarg.formatoNumeros", fmtNum); } catch (x) { /* sin almacenamiento */ } if (st) pintarEditor(); });

    /* ---------- validación (paso 2) y exposición (paso 3) ---------- */
    function pintarValidacion() {
      const e = E.validarPresupuesto(st.presupuesto), P = st.presupuesto;
      $("emVal").innerHTML = e.length ? `<p class="msg aviso">Hay ${e.length} problemas que impiden calcular:</p><ul>${e.slice(0, 40).map(x => `<li class="small">${esc(x)}</li>`).join("")}</ul>`
        : `<p class="msg ok">El presupuesto pasa las validaciones: ${P.cuentas.length} cuentas, ${P.meses.length} meses consecutivos, tipo de cambio e inflación con un valor por mes, partes en dólares e indexadas entre 0 y 1 que no suman más de 1${P.deuda ? " y una deuda que no amortiza más que su saldo" : ""}.</p>`;
      return e;
    }
    function pintarExposicion() {
      const P = st.presupuesto, c = P.cuentas, pc = v => v == null ? "–" : nf(v * 100, 0) + "%";
      $("emCuN").textContent = P.nombre + " · " + E.periodo(P.meses[0]) + " a " + E.periodo(P.meses[P.meses.length - 1]) + " · " + P.unidad + " · caja inicial " + num(P.caja_inicial || 0) + (P.deuda ? " · deuda inicial " + num(P.deuda.saldo_inicial) + " al " + nf(P.deuda.tasa_mensual, 1) + "% mensual" : "");
      $("emCuT").tBodies[0].innerHTML = c.map(x => { const vals = x.valores || x.cantidades.map((q, i) => q * x.precios[i]), cp = x.cobro_pago || { contado: 1, rezago: 0 };
        return `<tr><td style="text-align:left">${esc(x.nombre || x.id)}</td><td>${TIPO[x.tipo]}</td><td>${num(vals.reduce((a, b) => a + (b || 0), 0))}</td><td>${x.tipo === "ingreso" ? "–" : pc(x.exposicion_fx || 0)}</td><td>${pc(x.indexacion || 0)}</td><td>${x.tipo === "ingreso" ? pc(x.traspaso_fx || 0) : "–"}</td><td>${pc(cp.contado)}${cp.rezago ? " (resto a " + cp.rezago + " meses)" : ""}</td></tr>`; }).join("");
    }

    /* ---------- escenarios (paso 4) ---------- */
    const manuales = () => st.escenarios.filter(e => e.clase !== "referencia de expectativas o mercado");
    function pintarEscenarios() {
      const P = st.presupuesto, opts = P.meses.map(m => `<option value="${m}">${E.periodo(m)}</option>`).join("");
      pintarRefs(); if ($("emRefs").innerHTML && st.refs.some(r => r.release && r.release !== (window.ECO_META || {}).release)) $("emRefs").insertAdjacentHTML("afterbegin", '<p class="msg info">Algún escenario de referencia se armó con un release de datos anterior: conserva sus datos de origen. Para usar los del release actual, quitalo y agregalo de nuevo.</p>');
      $("emEsc").tBodies[0].innerHTML = manuales().map((s, i) => {
        const tc = (s.shocks || []).find(h => h.variable === "tc"), inf = (s.shocks || []).find(h => h.variable === "inflacion"), desde = (tc || inf || {}).desde || P.meses[0], pa = s.parametros || {};
        return `<tr><td><input data-i="${i}" data-k="nombre" value="${esc(s.nombre)}" maxlength="60" style="width:100%;min-height:44px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg)"></td><td><input type="number" step="any" data-i="${i}" data-k="tc" value="${tc ? tc.magnitud : 0}"></td>
          <td><input type="number" step="any" data-i="${i}" data-k="inf" value="${inf ? inf.magnitud : 0}"></td><td><select data-i="${i}" data-k="desde" style="min-width:110px">${opts.replace(`value="${desde}"`, `value="${desde}" selected`)}</select></td>
          <td><input type="number" step="0.05" min="0" max="1" data-i="${i}" data-k="tras" value="${pa.traspaso_fx != null ? pa.traspaso_fx : ""}" placeholder="de cada cuenta"></td><td><input type="number" step="1" min="0" max="6" data-i="${i}" data-k="rez" value="${pa.rezago_ajuste != null ? pa.rezago_ajuste : ""}" placeholder="de cada cuenta"></td></tr>`;
      }).join("");
    }
    function leerEscenarios() {
      const P = st.presupuesto;
      st.escenarios = manuales().map((s, i) => {
        const v = k => { const el = document.querySelector(`#emEsc [data-i="${i}"][data-k="${k}"]`); return el ? el.value : ""; }, n = k => { const x = v(k).trim(); return x === "" ? null : Number(x); };
        const desde = v("desde") || P.meses[0], tc = n("tc") || 0, inf = n("inf") || 0, tras = n("tras"), rez = n("rez");
        const mec = (tc ? "Tipo de cambio " + (tc > 0 ? "+" : "") + tc + "% contra el presupuesto" : "Sin desvío del tipo de cambio") + (inf ? "; inflación " + (inf > 0 ? "+" : "") + inf + " puntos mensuales" : "") + " desde " + desde + "; se trasladan según la exposición declarada de cada cuenta";
        return { version: E.ESCENARIO_VERSION, nombre: v("nombre").trim() || "Escenario " + (i + 1), tipo: "escenario", clase: "supuesto de usuario", mecanismo: mec, fuente: "supuesto del usuario, editable", probabilidad: null,
                 shocks: [].concat(tc ? [{ variable: "tc", desde, magnitud: tc }] : [], inf ? [{ variable: "inflacion", desde, magnitud: inf }] : []),
                 parametros: Object.assign({}, tras != null ? { traspaso_fx: tras } : {}, rez != null ? { rezago_ajuste: rez } : {}) };
      }).concat((st.refs || []).map(r => r.escenario));
    }
    $("emEsc").addEventListener("change", () => { leerEscenarios(); cambio(); });
    /* escenarios de referencia (revisión 14, 141 y 142): REM y futuros con linaje; nunca se extrapola sin un supuesto del usuario */
    const MK = window.ECO_MERC || {};
    const refDatos = tipo => tipo === "rem"
      ? { enc: A.REMB.encuesta, encTexto: A.REMB.enc, m: A.REMB.m, e12: A.REMB.e12,
          // Revisión 15 (173): todos los nodos publicados del REM, sin años fijos en el código
          tc: Object.entries(MK.remTC || {}).map(([mes, v]) => ({ mes, v })).sort((a, b) => a.mes < b.mes ? -1 : 1), spot: { mes: (MK.spotFecha || MK.fechaFut).slice(0, 7), fecha: MK.spotFecha, v: MK.spot } }
      : { fecha: MK.fechaFut, spot: { mes: (MK.spotFecha || MK.fechaFut).slice(0, 7), fecha: MK.spotFecha, v: MK.spot }, fut: (MK.fut || []).map(f => ({ mes: f[1].slice(0, 7), v: f[2] })) };
    let pide = null;
    function agregarRef(tipo, opc, silencioso) {
      if (tipo === "mercado" && MK.spotFecha !== MK.fechaFut) { msg("No se arma el escenario de futuros: el spot y los futuros son de ruedas distintas.", true); return; }
      const datos = refDatos(tipo), r = E.escenarioReferencia(st.presupuesto, tipo, datos, opc || {});
      if (r.escenario == null) {
        const f = r.faltan[0]; if (silencioso) return; if (f.variable === "inicio") { msg(f.texto, true); return; }
        pide = { tipo, opc: opc || {}, variable: f.variable };
        $("emRefPide").hidden = false; $("emRefPide").innerHTML = `<p class="small" style="margin:0 0 6px">${esc(f.texto)}</p><label>${f.variable === "infDespues" ? "Inflación mensual supuesta (%)" : "Devaluación mensual supuesta (%)"}<input type="number" step="any" id="emRefVal"></label> <button class="btn" id="emRefOk">Agregar con este supuesto</button> <button class="btn alt" id="emRefNo">Cancelar</button>`;
        $("emRefVal").focus(); return;
      }
      pide = null; $("emRefPide").hidden = true;
      const e = E.validarEscenario(r.escenario, st.presupuesto); if (e.length) { if (!silencioso) msg("El escenario de referencia queda fuera de dominio: " + e.slice(0, 2).join("; "), true); return; }
      // se guardan los datos de la fuente usados: un release nuevo no cambia en forma retroactiva el escenario guardado
      st.refs = (st.refs || []).filter(x => x.tipo !== tipo).concat([{ tipo, opc: opc || {}, datos, release: (window.ECO_META || {}).release || null, escenario: r.escenario, linaje: r.linaje }]);
      leerEscenarios(); pintarEscenarios(); cambio(); if (!silencioso) msg("Se agregó el escenario «" + r.escenario.nombre + "». Revisá su linaje antes de calcular.");
    }
    $("emRefPide").addEventListener("click", e => {
      if (e.target.id === "emRefNo") { pide = null; $("emRefPide").hidden = true; return; }
      if (e.target.id !== "emRefOk" || !pide) return; const v = Number($("emRefVal").value); if ($("emRefVal").value.trim() === "" || !Number.isFinite(v)) { $("emRefVal").focus(); return; }
      agregarRef(pide.tipo, Object.assign({}, pide.opc, { [pide.variable]: v }));
    });
    $("emRefRem").addEventListener("click", () => agregarRef("rem"));
    $("emRefFut").addEventListener("click", () => agregarRef("mercado"));
    /* v38 (Etapa 8): trayectoria esperada del presupuesto (REM por defecto, futuros o proyección de la plataforma) */
    const ultSerie = k => { const S = A.SR && A.SR.S[k]; if (!S) return null; for (let i = S.v.length - 1; i >= 0; i--) if (S.v[i] != null) return { v: S.v[i], t: A.SR.idx[i] }; return null; };
    const trayDatos = () => { const r24 = ultSerie("rem24"), rem = refDatos("rem"); if (r24 && E.mi(A.REMB.encuesta) === r24.t) rem.e24 = r24.v; return { rem, fut: refDatos("mercado"), proy: ((window.ECO_LAB || {}).series || {}).infm ? window.ECO_LAB.series.infm.pronostico : null }; };
    const TRAY_TXT = { rem: "Expectativas del REM", futuros: "Dólar futuro e inflación del REM", proyeccion: "Proyección de la plataforma", propia: "Supuestos propios" };
    function aplicarTray(fuente, silencioso) {
      const P = st.presupuesto;
      if (fuente === "propia") { P.trayectoria = { fuente: "propia" }; pintarTray(); guardar(); return true; }
      const dv = $("emTrayD").value.trim(), D = trayDatos();
      let r = E.trayectoriaEsperada(fuente, P.meses, D, {}), opc = {};
      if (!r.error && r.faltan.length && r.faltan[0].variable === "infDespues" && dv !== "" && Number.isFinite(Number(dv))) { opc = { infDespues: Number(dv) }; r = E.trayectoriaEsperada(fuente, P.meses, D, opc); }
      if (r.error) { if (!silencioso) msg("No se pudo usar esa fuente: " + r.error + ".", true); pintarTray(); return false; }
      if (r.faltan.length) { $("emTrayDL").hidden = false; $("emTrayN").textContent = r.faltan[0].texto; if (!silencioso) $("emTrayD").focus(); return false; }
      P.tipo_cambio = r.tc.map(v => Math.round(v * 100) / 100); P.inflacion = r.inf.map(v => Math.round(v * 1000) / 1000);
      P.trayectoria = { fuente, infDespues: r.usaDespues ? opc.infDespues : null, notas: r.linaje.notas, release: (window.ECO_META || {}).release || null };
      pintarEditor(); cambio(); return true;
    }
    function pintarTray() {
      const T = st.presupuesto.trayectoria || { fuente: "propia" };
      $("emTray").value = T.fuente; $("emTrayDL").hidden = T.infDespues == null; if (T.infDespues != null) $("emTrayD").value = T.infDespues;
      $("emTrayN").textContent = T.fuente === "propia" ? "Se usan el dólar y la inflación de las dos primeras filas de la tabla." : "Fuente: " + (T.notas || []).join(" · ") + ". Si editás esas filas, la fuente pasa a «Propia».";
    }
    $("emTray").addEventListener("change", () => { $("emTrayDL").hidden = true; aplicarTray($("emTray").value); });
    $("emTrayD").addEventListener("change", () => aplicarTray($("emTray").value));

    function pintarRefs() {
      const L = (st && st.refs) || [];
      $("emRefRem").textContent = "Agregar escenario REM (encuesta de " + A.REMB.enc + ")"; $("emRefFut").textContent = "Agregar escenario de futuros (rueda del " + String(MK.fechaFut || "").split("-").reverse().join("/") + ")";
      $("emRefs").innerHTML = L.map((r, i) => `<div class="ficha" style="margin-top:10px"><p><span class="sello supuesto">Referencia</span> <b>${esc(r.escenario.nombre)}</b> <button class="btn alt" data-qref="${i}" style="float:right">Quitar</button></p><p class="small"><b>Fuente:</b> ${esc(r.linaje.fuente)} · <b>Horizonte:</b> ${esc(r.linaje.horizonte)}</p>${r.linaje.nodos ? `<p class="small"><b>Nodos de la fuente:</b> ${esc(r.linaje.nodos)}</p>` : ""}<p class="small"><b>Transformación:</b> ${esc(r.linaje.transformacion)}</p><p class="small"><b>Extensión supuesta:</b> ${esc(r.linaje.extension)}</p></div>`).join("");
    }
    $("emRefs").addEventListener("click", e => { const b = e.target.closest("[data-qref]"); if (!b) return; st.refs.splice(+b.dataset.qref, 1); leerEscenarios(); pintarEscenarios(); cambio(); });

    /* ---------- resultado vigente (UX-37): huella de los insumos y exportación bloqueada si cambiaron ---------- */
    const huellaActual = () => huellaDe([st.presupuesto, st.escenarios]);
    const edicionInvalida=()=>!!$("emEd").querySelector("[aria-invalid]");
    const vigente = () => !edicionInvalida() && resultados.length > 0 && !calculando && huellaCalc === huellaActual();
    function estado() {
      const ok = vigente();
      for (const id of ["emXls", "emPdf", "emReg"]) $(id).disabled = !ok;
      $("emCalc").disabled = edicionInvalida(); $("emCalc").textContent = calculando ? "Calculando… (volver a calcular)" : "Calcular escenarios";
      $("emEstado").className = "msg " + (ok ? "ok" : "aviso");
      $("emEstado").textContent = calculando ? "Calculando con los insumos del momento en que tocaste «Calcular». Si cambiás algo mientras tanto, ese resultado no se publica como vigente."
        : ok ? `Resultado vigente: calculado el ${new Date(calc.fecha).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} (hora de Buenos Aires) con el presupuesto y los escenarios actuales.`
        : resultados.length ? "Cambios pendientes: el presupuesto o los escenarios cambiaron después del cálculo. Los resultados de abajo corresponden al cálculo anterior; volvé a calcular para actualizarlos y poder exportar."
        : "Todavía no se calcularon los escenarios: andá al paso 4 y tocá «Calcular escenarios».";
    }
    // si cambia el presupuesto, los escenarios de referencia se rehacen con los MISMOS datos de la fuente que se guardaron
    function refrescarRefs() {
      if (!st || !st.refs || !st.refs.length) return;
      const quitados = [];
      st.refs = st.refs.filter(x => { const r = E.escenarioReferencia(st.presupuesto, x.tipo, x.datos, x.opc); if (!r.escenario || E.validarEscenario(r.escenario, st.presupuesto).length) { quitados.push(x.escenario.nombre); return false; } x.escenario = r.escenario; x.linaje = r.linaje; return true; });
      st.escenarios = manuales0().concat(st.refs.map(x => x.escenario));
      if (quitados.length) msg("Se quitaron escenarios de referencia que ya no cubren el presupuesto: " + quitados.join(", ") + ". Volvé a agregarlos y completá el supuesto que falta.", true);
    }
    const manuales0 = () => st.escenarios.filter(e => e.clase !== "referencia de expectativas o mercado");
    function cambio() { refrescarRefs(); guardar(); estado(); if (!$("emP-val").hidden) pintarValidacion(); if (!$("emP-exp").hidden) pintarExposicion(); }
    async function calcular(opts) {
      if(edicionInvalida()){msg("Corregí las celdas inválidas del presupuesto antes de calcular.",true);estado();return;}
      leerEscenarios();
      const e = E.validarPresupuesto(st.presupuesto); if (e.length) { paso("val"); msg("El presupuesto no pasa la validación: revisá el paso 2.", true); return; }
      // copia inmutable y huella ANTES del primer await
      const snap = Object.freeze({ presupuesto: JSON.parse(JSON.stringify(st.presupuesto)), escenarios: JSON.parse(JSON.stringify(st.escenarios)) });
      const job = ++jobSeq, huella = huellaDe([snap.presupuesto, snap.escenarios]), release = (window.ECO_META || {}).release || "sin release", motor = E.PRESUPUESTO_VERSION || "empresas";
      calculando = true; estado();
      try {
        const rs = []; for (const s of snap.escenarios) { rs.push(await E.calcularEscenario(snap.presupuesto, s)); if (job !== jobSeq) return; }
        const se = await E.sensibilidadEmpresa(snap.presupuesto, snap.escenarios[1] || snap.escenarios[0], {});
        if (job !== jobSeq) return;  // lo reemplazó un pedido posterior o se cambió de presupuesto: se descarta
        resultados = rs; sens = se; huellaCalc = huella; calc = { snap, huella, release, motor, fecha: Date.now(), job };
        calculando = false; guardar(); if (!opts?.auto || pasoAct === "pre") paso("res");
        msg(huellaCalc === huellaActual() ? "Escenarios calculados. Las identidades contables cierran en los " + rs.length + "." : "El cálculo terminó, pero los insumos cambiaron mientras tanto: el resultado queda como anterior y no se puede exportar.", huellaCalc !== huellaActual());
      } catch (err) {
        if (job !== jobSeq) return;
        calculando = false; msg("El cálculo falló y no se publicó: " + err.message + (resultados.length ? ". Se conservan los resultados anteriores, rotulados como tales." : ""), true);
      }
      estado();
    }
    $("emCalc").addEventListener("click", calcular);

    /* ---------- resultados (paso 5): resumen, resultados, caja, sensibilidad ---------- */
    function pintarResultados() {
      const P = calc ? calc.snap.presupuesto : st.presupuesto, R = resultados; if (!R.length) { $("emRes").tBodies[0].innerHTML = ""; return; }
      $("emRes").tBodies[0].innerHTML = R.map(r => { const c = r.filas.caja_final, mn = Math.min(...c), k = c.indexOf(mn);
        return `<tr><td style="text-align:left">${esc(r.nombre)}</td><td>${num(r.totales.ebitda)}</td><td>${r.totales.margen == null ? "No disponible" : nf(r.totales.margen * 100, 1) + "%"}</td><td>${num(mn)}</td><td>${esc(E.periodo(P.meses[k]))}</td><td>${mn < 0 ? num(-mn) : "No hace falta"}</td><td>${num(r.totales.caja_final)}</td></tr>`; }).join("");
      $("emCmp").tBodies[0].innerHTML = R.map(r => `<tr><td>${esc(r.nombre)}</td><td>${num(r.totales.ebitda)}</td><td>${r.totales.margen == null ? "–" : num(r.totales.margen * 100) + "%"}</td><td>${num(r.totales.caja_final)}</td><td>${num(r.dolares.caja_final[r.meses.length - 1] * (E.escalaARS(r.presupuesto.unidad) || NaN), 0)}</td><td>${num(r.totales.cxc_final)}</td><td>${num(r.totales.cxp_final)}</td><td>${num(r.reales.ebitda.reduce((a, b) => a + b, 0))}</td></tr>`).join("");
      chart("emC1", { type: "line", data: { labels: P.meses.map(m => E.periodo(m)), datasets: R.map((r, i) => ds(r.nombre, r.filas.caja_final, i)) } });
      chart("emC2", { type: "line", data: { labels: P.meses.map(m => E.periodo(m)), datasets: R.map((r, i) => ds(r.nombre, r.filas.ebitda, i)) } });
      if (sens) { $("emSen").tHead.innerHTML = "<tr><th>Traspaso</th>" + sens.rezago.map(r => `<th>Rezago ${r}</th>`).join("") + "</tr>"; $("emSen").tBodies[0].innerHTML = sens.filas.map((f, i) => `<tr><td>${nf(sens.traspaso[i], 2)}</td>${f.map(x => `<td>${num(x.ebitda)}</td>`).join("")}</tr>`).join(""); }
    }
    const sel = (barra, attr, pre, k) => { $(barra).querySelectorAll("button").forEach(b => { const on = b.dataset[attr] === k; b.setAttribute("aria-pressed", String(on)); $(pre + b.dataset[attr]).hidden = !on; }); };
    var pasoAct = "pre";
    function paso(k) {
      pasoAct = k; sel("emPasos", "p", "emP-", k);
      if (k === "val") pintarValidacion(); if (k === "exp") pintarExposicion(); if (k === "res") { pintarResultados(); estado(); }
    }
    $("emPasos").addEventListener("click", e => { const b = e.target.closest("button[data-p]"); if (b) paso(b.dataset.p); });
    $("emResT").addEventListener("click", e => { const b = e.target.closest("button[data-r]"); if (b) { sel("emResT", "r", "emR-", b.dataset.r); pintarResultados(); } });

    /* ---------- exportación: solo con resultados vigentes ---------- */
    const exigir = () => { if (vigente()) return true; estado(); msg("No se exporta: los resultados no corresponden al presupuesto y los escenarios actuales. Volvé a calcular.", true); return false; };
    $("emXls").addEventListener("click", () => { if (exigir()) bajar("escenarios_empresa.xlsx", E.xlsxEmpresa(calc.snap.presupuesto, resultados), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"); });
    $("emPdf").addEventListener("click", async () => { if (!exigir()) return; await E.cargarImagenesInforme(); bajar("informe_presupuesto_y_escenarios.pdf", E.pdfEmpresa(calc.snap.presupuesto, resultados, sens), "application/pdf"); });
    $("emReg").addEventListener("click", async () => {
      if (!exigir() || !E.registro) return;
      try { for (const r of resultados) await E.registro.guardar("escenario", r, { origen: "Empresas", etiqueta: calc.snap.presupuesto.nombre + " · " + r.nombre + " (verificación " + calc.huella + ")" }); if (A.pintarRegistro) A.pintarRegistro(); msg("Se guardaron " + resultados.length + " escenarios en Mis trabajos › Guardados › Estimaciones registradas (en este navegador)."); }
      catch (e) { msg("No se guardaron: " + e.message, true); }
    });
    $("emJson").addEventListener("click", () => bajar("presupuesto.json", JSON.stringify(st.presupuesto, null, 1), "application/json"));

    /* ---------- importador guiado (UX-35) ---------- */
    let imp = null;
    const CAMPO_TXT = { id: "Código de la cuenta", nombre: "Nombre de la cuenta", tipo: "Tipo (ingreso, costo, gasto)", exposicion_fx: "Parte en dólares", indexacion: "Parte indexada", traspaso_fx: "Traspaso al precio", elasticidad: "Elasticidad", rezago_ajuste: "Rezago de ajuste", contado: "Parte al contado", rezago_cobro_pago: "Rezago de cobro o pago" };
    function pintarImportacion() {
      const F = imp.todas.slice(imp.enc), cab = (F[0] || []).map(h => E.mesDeEncabezado(h) || h), m = imp.mapa; imp.filas = F;
      const opc = sel_ => '<option value="">(no está en el archivo)</option>' + cab.map((h, i) => `<option value="${i}"${sel_ === i ? " selected" : ""}>${esc(String(h === "" ? "columna " + (i + 1) : h))}</option>`).join("");
      $("emMap").tBodies[0].innerHTML = E.CAMPOS_IMPORTACION.map(k => `<tr><td style="text-align:left">${CAMPO_TXT[k]}</td><td style="text-align:left"><select data-mc="${k}">${opc(m.campos[k])}</select></td></tr>`).join("");
      $("emMeses").textContent = m.meses.length ? "Meses reconocidos: " + m.meses.length + " (" + m.meses[0].mes + " a " + m.meses[m.meses.length - 1].mes + ")." : "No se reconocieron columnas de mes: los encabezados tienen que ser meses, como 2027-01, ene-27 o una fecha de Excel.";
      const V = E.validarFilas(F, m, imp.sep, imp.enc, imp.fmt), tieneP = id => F.slice(1).some((f, j) => V[j] && V[j].estado === "parámetro" && String(f[m.campos.id != null ? m.campos.id : m.campos.nombre]).trim().toLowerCase() === id);
      const falta = { tc: !tieneP("tipo_cambio"), inf: !tieneP("inflacion"), caja: !tieneP("caja_inicial") };
      $("emSup").hidden = !falta.tc && !falta.inf && !falta.caja;
      $("emSupTc").closest("label").hidden = true; $("emSupInf").closest("label").hidden = true; $("emSupCaja").closest("label").hidden = !falta.caja; imp.falta = falta;
      const MK = window.ECO_MERC || {}, RB = A.REMB || {};
      if (falta.tc && $("emSupTc").value === "" && MK.spot) $("emSupTc").value = Math.round(MK.spot);
      if (falta.inf && $("emSupInf").value === "" && RB.m) $("emSupInf").value = RB.m[0];
      if (falta.tc || falta.inf) { $("emSupNota").textContent = "El dólar y la inflación que el archivo no trae se toman, mes a mes, de las expectativas del REM. Después podés cambiar la fuente en el paso 1." + (falta.caja ? " Revisá la caja inicial." : ""); }
      else $("emSupNota").textContent = "Valores sugeridos: " + (falta.tc ? "mayorista del " + String(MK.spotFecha || "").split("-").reverse().join("/") : "") + (falta.tc && falta.inf ? " e " : "") + (falta.inf ? "inflación mensual esperada por el REM para el mes próximo" : "") + ". Cambialos por los de tu presupuesto.";
      const MAX = 60, cols = cab.map((h, i) => i);
      $("emPrev").tHead.innerHTML = "<tr><th>Fila</th><th style=\"text-align:left\">Estado</th>" + cols.map(i => `<th>${esc(String(cab[i]))}</th>`).join("") + "</tr>";
      $("emPrev").tBodies[0].innerHTML = F.slice(1, MAX + 1).map((f, j) => { const r = V[j] || { estado: "error", errores: [] }, cls = r.estado === "error" ? ' style="background:var(--aviso)"' : "";
        return `<tr${cls}><td>${j + 2 + imp.enc}</td><td style="text-align:left">${r.estado === "error" ? "Error: " + esc(r.errores.join("; ")) : r.estado === "ok" ? "Cuenta" : r.estado === "parámetro" ? "Supuesto" : "Vacía (se ignora)"}</td>${cols.map(i => `<td>${esc(String(f[i] == null ? "" : typeof f[i] === "number" ? nf(f[i], Math.abs(f[i]) < 10 ? 2 : 0) : f[i]))}</td>`).join("")}</tr>`; }).join("");
      const nE = V.filter(r => r.estado === "error").length, nC = V.filter(r => r.estado === "ok").length;
      $("emPrevRes").textContent = `${nC} cuentas válidas, ${nE} filas con error${F.length - 1 > MAX ? " (se muestran las primeras " + MAX + " filas)" : ""}.`;
      $("emImpOk").disabled = nE > 0 || !nC || !m.meses.length;
    }
    $("emMap").addEventListener("change", e => { const k = e.target.dataset.mc; if (!k) return; if (e.target.value === "") delete imp.mapa.campos[k]; else imp.mapa.campos[k] = +e.target.value; pintarImportacion(); });
    $("emImp").addEventListener("change", async ev => {
      const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
      if (f.size > 5e6) { msg("El archivo supera 5 MB.", true); return; }
      try {
        if (/\.json$/i.test(f.name)) { const p = JSON.parse(await f.text()), e = E.validarPresupuesto(p); if (e.length) throw new Error(e.slice(0, 4).join("; ")); abrir({ presupuesto: p, escenarios: null }); msg("Presupuesto cargado desde " + f.name + "."); return; }
        const xlsx = /\.xlsx$/i.test(f.name), bytes = xlsx ? new Uint8Array(await f.arrayBuffer()) : null;
        let filas = xlsx ? await E.filasDeXlsx(bytes) : E.filasDeCsv(await f.text());
        // en un libro se propone la primera hoja visible que tenga encabezados de mes (portadas e instrucciones se saltean)
        if (xlsx) for (const h of filas.hojas) { const F = h === filas.hoja ? filas : await E.filasDeXlsx(bytes, h); if (F.length > 1 && (F[E.filaEncabezado(F)] || []).some(x => E.mesDeEncabezado(x))) { filas = F; break; } }
        if (filas.length < 2 && !xlsx) throw new Error("el archivo no tiene filas de datos");
        imp = { nombre: f.name.replace(/\.[^.]+$/, ""), archivo: f.name, bytes, todas: filas, sep: filas.sep, enc: E.filaEncabezado(filas), fmt: xlsx ? fmtNum : E.formatoDeSeparador(filas.sep) };
        $("emImpFmt").value = imp.fmt;
        imp.mapa = E.mapearColumnas(filas[imp.enc]);
        $("emHojaL").hidden = !xlsx; $("emHoja").innerHTML = xlsx ? filas.hojas.map(h => `<option${h === filas.hoja ? " selected" : ""}>${esc(h)}</option>`).join("") : "";
        $("emEnc").value = imp.enc + 1;
        $("emImpArch").textContent = f.name + (xlsx ? " (" + filas.hojas.length + " hojas visibles)" : "") + ". El archivo se lee en este navegador y no se envía; no se ejecutan fórmulas, macros ni vínculos.";
        $("emSupTc").value = ""; $("emSupInf").value = "";
        $("emInicio").hidden = true; $("emImpBox").hidden = false; msg(""); pintarImportacion();
      } catch (e) { msg("No se pudo leer el archivo: " + e.message, true); }
    });
    $("emImpCan").addEventListener("click", () => { imp = null; inicio(); });
    $("emImpFmt").addEventListener("change", e => { if (!imp) return; imp.fmt = e.target.value === "punto" ? "punto" : "es-AR"; pintarImportacion(); });
    $("emHoja").addEventListener("change", async () => {
      try { const filas = await E.filasDeXlsx(imp.bytes, $("emHoja").value); imp.todas = filas; imp.enc = E.filaEncabezado(filas); imp.mapa = E.mapearColumnas(filas[imp.enc] || []); $("emEnc").value = imp.enc + 1; pintarImportacion(); }
      catch (e) { msg("No se pudo leer la hoja: " + e.message, true); }
    });
    $("emEnc").addEventListener("change", () => { const n = Math.max(1, Math.min(imp.todas.length - 1, Math.round(+$("emEnc").value || 1))); imp.enc = n - 1; $("emEnc").value = n; imp.mapa = E.mapearColumnas(imp.todas[imp.enc] || []); pintarImportacion(); });
    $("emImpOk").addEventListener("click", () => {
      try {
        const n = id => { const v = $(id).value.trim(); return v === "" ? null : Number(v); };
        const F = imp.falta || {}, MK0 = window.ECO_MERC || {};
        const p = E.presupuestoDesdeFilas(imp.filas, imp.mapa, imp.nombre, { tipo_cambio: F.tc ? Math.round(MK0.spot || 1000) : null, inflacion: F.inf ? 2 : null, caja_inicial: n("emSupCaja") }, imp.sep, imp.enc, imp.fmt);
        const e = E.validarPresupuesto(p); if (e.length) throw new Error(e.slice(0, 4).join("; "));
        const nom = imp.nombre; imp = null; abrir({ presupuesto: p, escenarios: null });
        if (F.tc || F.inf) { const ok = aplicarTray("rem", true); msg("Presupuesto importado desde " + nom + "." + (ok ? " El dólar y la inflación salen de las expectativas del REM." : " El archivo no trae dólar ni inflación y el REM no cubre esos meses: completalos en el paso 1.") + " Revisalo en los pasos 1 a 3 antes de calcular."); }
        else { p.trayectoria = { fuente: "propia" }; pintarTray(); agregarRef("rem", {}, true); msg("Presupuesto importado desde " + nom + " con sus propios supuestos de dólar e inflación. Se agregó el escenario de las expectativas del REM para compararlos. Revisalo en los pasos 1 a 3 antes de calcular."); }
      } catch (e) { msg("No se cargó: " + e.message, true); }
    });
    $("emPlantX").addEventListener("click", () => bajar("plantilla_presupuesto.xlsx", E.plantillaXlsx(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
    $("emPlant").addEventListener("click", () => {
      const P = E.presupuestoEjemplo(), M = P.meses, fila = (a, vals) => a.concat(vals).join(";"), v = "parametro", g = ["", "", "", "", "", "", ""];
      const L = [["id", "nombre", "tipo", "exposicion_fx", "indexacion", "traspaso_fx", "elasticidad", "rezago_ajuste", "contado", "rezago_cobro_pago"].concat(M).join(";"),
        fila(["caja_inicial", "", v].concat(g), [P.caja_inicial]), fila(["tipo_cambio", "", v].concat(g), P.tipo_cambio), fila(["inflacion", "", v].concat(g), P.inflacion.map(x => String(x).replace(".", ","))),
        fila(["deuda_saldo", "", v].concat(g), [P.deuda.saldo_inicial]), fila(["deuda_tasa", "", v].concat(g), [String(P.deuda.tasa_mensual).replace(".", ",")]), fila(["deuda_amortizacion", "", v].concat(g), P.deuda.amortizacion), fila(["deuda_desembolsos", "", v].concat(g), P.deuda.desembolsos)]
        .concat(P.cuentas.map(c => fila([c.id, c.nombre, c.tipo, c.exposicion_fx || "", c.indexacion || "", c.traspaso_fx || "", c.elasticidad || "", c.rezago_ajuste || 0, String(c.cobro_pago.contado).replace(".", ","), c.cobro_pago.rezago], c.valores)));
      bajar("plantilla_presupuesto.csv", "﻿" + L.join("\r\n") + "\r\n", "text/csv");
    });

    let listo = false;
    A.MODS.empresas = () => { if (!listo) { listo = true; inicio(); } else if (st && !$("emP-res").hidden) pintarResultados(); };
    A.empresaActual = () => st && { st, resultados, vigente: vigente(), calc, calculando };
    /* v39 (Etapa 9): el respaldo completo vive en Mis trabajos (app24.js); acá se expone lo que le toca a Empresas */
    A.empresasRespaldo = respaldo; A.empresasImportarRespaldo = o => { const r = importarRespaldo(o); if (!$("emInicio").hidden) inicio(); return r; };
    A.borrarPresupuesto = id => { const nueva = lista.filter(z => z.id !== id), r = lsSet(LS, nueva); if (r.ok) { lista = nueva; if (!$("emInicio").hidden) inicio(); } return r; };
    document.addEventListener("click", e => { if (e.target.id === "emDanBajar" && danado) bajar("presupuestos_danados.json", danado, "application/json"); });
  };

  /* ======================================================================================================================
     valuacion · selector de herramientas y valuación por flujo de fondos descontados · antes app23.js (archivo entero)
     ====================================================================================================================== */
  ETAPAS.valuacion = function () {
    /* v38 (Etapa 8) · Empresas: selector de herramientas y valuación de empresas por flujo de fondos descontados.
       La valuación usa valuacion.js (metodología del modelo Amadeus con las decisiones de David). Todo queda en este navegador: el
       balance se lee localmente y las valuaciones guardadas viven en localStorage. La ayuda del WACC propone valores con las series
       de la plataforma (Tesoro de EE. UU. a 10 años, riesgo país y la devaluación esperada del REM) y cada uno dice de dónde sale. */
    (() => {
      "use strict";
      const A = window.APP; if (!A || !A.E || !A.E.valuacion) return;
      const { E, SR, $, nf, esc, tile } = A, V = E.valuacion, LS = "ecoarg.valuaciones.v1";
      const css = document.createElement("style");
      css.textContent = "#vaForm h4{margin:14px 0 6px;font-size:14px}#vaForm h4:first-child{margin-top:0}#vaForm label{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:4px 0;font-size:13px}" +
        "#vaForm input[type=number],#vaForm input[type=text],#vaForm input[type=date]{width:120px;text-align:right}#vaForm input[type=date]{width:150px}#vaForm input[type=text]{text-align:left;width:170px}#vaForm .va-f{margin:-2px 0 6px;font-size:12px;color:var(--mute)}" +
        "#vaWacc{margin:6px 0 10px;border:1px solid var(--line);border-radius:10px;padding:8px 10px}#vaWacc summary{cursor:pointer;font-size:13px}#vaWacc select{width:170px}" +
        "#vaTabla{font-size:12.5px}#vaTabla td,#vaTabla th{white-space:nowrap;padding-left:6px;padding-right:6px}#vaTabla td:first-child,#vaTabla th:first-child{text-align:left;white-space:normal;min-width:130px}#vaTabla tr.va-tot td{font-weight:700}#vaSens td.va-c{font-weight:700}.va-grid{grid-template-columns:minmax(0,0.72fr) minmax(0,1.75fr)}#vaForm input[type=number]{width:96px}" +
        "@media (max-width:900px){.va-grid{grid-template-columns:1fr}}";
      document.head.append(css);
      const bajar = (nombre, datos, tipo) => { const url = URL.createObjectURL(new Blob([datos], { type: tipo })), a = document.createElement("a"); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
      const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      const msg = (t, mal) => { const m = $("vaMsg"); m.hidden = !t; m.textContent = t || ""; m.className = "msg" + (mal ? " warn" : " info"); };
      const n1 = v => nf(v, 1), n2 = v => nf(v, 2);
      let va = null, abiertaId = null;

      /* ---------- selector de herramientas ---------- */
      function herramienta(v) {
        const val = v === "valuacion";
        $("emHerrPre").hidden = val; $("emHerrVal").hidden = !val;
        for (const b of $("emSub").querySelectorAll("button[data-v]")) b.setAttribute("aria-pressed", String(b.dataset.v === v));
        if (val && !va) inicio();
      }
      $("emSub").addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (!b) return; herramienta(b.dataset.v); const h = "#empresas" + (b.dataset.v === "valuacion" ? "/valuacion" : ""); if (location.hash !== h) history.replaceState(null, "", h); });
      A.empresasHerramienta = herramienta;

      /* ---------- valuaciones guardadas ---------- */
      const leer = () => { try { const x = JSON.parse(localStorage.getItem(LS) || "[]"); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
      function inicio() {
        $("vaInicio").hidden = false; $("vaTrabajo").hidden = true;
        const L = leer();
        $("vaMis").innerHTML = L.length ? L.map(x => `<li><span><b>${esc(x.va.nombre)}</b> <span class="small mute">${esc(x.va.unidad)} · guardada el ${esc(String(x.fecha).slice(0, 10).split("-").reverse().join("/"))}</span></span><span><button class="btn alt" data-vab="${esc(x.id)}">Abrir</button> <button class="btn alt" data-vbo="${esc(x.id)}">Borrar</button></span></li>`).join("")
          : '<li class="small mute">Todavía no hay valuaciones guardadas en este navegador.</li>';
      }
      $("vaMis").addEventListener("click", e => {
        const a = e.target.closest("[data-vab]"), b = e.target.closest("[data-vbo]"), L = leer();
        if (a) { const x = L.find(z => z.id === a.dataset.vab); if (x) abrir(JSON.parse(JSON.stringify(x.va)), x.id); }
        if (b && window.confirm("¿Borrar esta valuación de este navegador? No se puede deshacer.")) { try { localStorage.setItem(LS, JSON.stringify(L.filter(z => z.id !== b.dataset.vbo))); } catch (er) { msg("No se pudo borrar: " + er.message, true); } inicio(); }
      });
      $("vaGuardar").addEventListener("click", () => {
        if (!va) return; const L = leer(), id = abiertaId || "v" + Date.now().toString(36), x = { id, fecha: new Date().toISOString(), va: JSON.parse(JSON.stringify(va)) };
        const i = L.findIndex(z => z.id === id); if (i >= 0) L[i] = x; else L.unshift(x);
        try { localStorage.setItem(LS, JSON.stringify(L.slice(0, 50))); abiertaId = id; msg("Valuación guardada en este navegador. La encontrás también en Mis trabajos › Guardados."); } catch (er) { msg("No se pudo guardar: " + er.message, true); }
      });
      $("vaVolver").addEventListener("click", () => { va = null; abiertaId = null; msg(""); inicio(); });
      $("vaEj").addEventListener("click", () => { abrir(V.ejemplo(), null); msg(""); });
      $("vaPlant").addEventListener("click", () => bajar("plantilla_valuacion.xlsx", V.plantilla(), XLSX));
      $("vaImp").addEventListener("change", async e => {
        const f = e.target.files[0]; e.target.value = ""; if (!f) return;
        try {
          let filas, formato = "es-AR";
          if (/\.csv$/i.test(f.name)) { filas = E.filasDeCsv(await f.text()); formato = E.formatoDeSeparador(filas.sep); }
          else { const by = new Uint8Array(await f.arrayBuffer()), hojas = await E.hojasXlsx(by); filas = await E.filasDeXlsx(by, hojas.includes("Balance") ? "Balance" : hojas[0]); }
          const d = V.desdeFilas(filas, formato);
          if (d.errores.length) { msg("El archivo no se pudo usar: " + d.errores.slice(0, 4).join("; ") + (d.errores.length > 4 ? " (y " + (d.errores.length - 4) + " más)" : "") + ". Revisá la plantilla.", true); return; }
          abrir(d.valuacion, null); msg("Balance cargado desde «" + f.name + "». Las tasas arrancan con valores de partida: revisalas.");
        } catch (er) { msg("No se pudo leer el archivo: " + er.message, true); }
      });

      /* ---------- formulario ---------- */
      const CAMPOS_BASE = [["ventas", "Ventas"], ["costos", "Costos de operación (sin amortizaciones)"], ["amort", "Amortizaciones"], ["intereses", "Intereses"], ["impuesto", "Impuesto a las ganancias"],
        ["capex", "Inversiones en bienes de uso"], ["ct", "Capital de trabajo"], ["ct_anterior", "Capital de trabajo del año anterior"]];
      const SUP = [["g_ventas", "Ventas"], ["g_costos", "Costos de operación"], ["g_amort", "Amortizaciones"], ["g_intereses", "Intereses"], ["g_capex", "Inversiones en bienes de uso"]];
      const hoy = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
      const fDia = f => f ? f.split("-").reverse().join("/") : "";
      const inp = (id, v, extra) => `<input type="number" step="any" id="${id}" value="${v == null ? "" : v}"${extra || ""}>`;
      function pintarForm() {
        const b = va.base, s = va.supuestos;
        $("vaForm").innerHTML = `<h4>Empresa</h4>
          <label>Nombre<input type="text" id="vaNom" maxlength="80" value="${esc(va.nombre)}"></label>
          <label>Unidad de los montos<input type="text" id="vaUni" maxlength="40" value="${esc(va.unidad)}"></label>
          <label>Moneda de los montos<select id="vaMon">${[["ARS", "Pesos ($)"], ["USD", "Dólares (US$)"], ["EUR", "Euros (€)"], ["OTRA", "Otra moneda"]].map(([k, n]) => `<option value="${k}"${va.moneda === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
          <p class="va-f" id="vaMonAviso" hidden></p>
          <label>Año base${inp("vaAnio", va.anio_base, ' min="1900" max="2100" step="1"')}</label>
          <h4>Datos del año base</h4>
          ${CAMPOS_BASE.map(([k, n]) => `<label>${n}${inp("vaB_" + k, b[k])}</label>`).join("")}
          <p class="va-f">El capital de trabajo es el activo corriente operativo menos el pasivo corriente operativo. Si falta el del año anterior, su variación en el año base se toma como cero.</p>
          <label>Deuda financiera neta${inp("vaDeu", va.deuda_neta)}</label>
          <label>Cantidad de acciones${inp("vaAcc", va.acciones)}</label>
          <h4>Tasas de crecimiento de corto plazo (% anual, 3 años)</h4>
          ${SUP.map(([k, n]) => `<label>${n}${inp("vaS_" + k, s[k])}</label>`).join("")}
          <h4>Largo plazo y descuento</h4>
          <label>Tasa de crecimiento de largo plazo (%)${inp("vaS_g_lp", s.g_lp)}</label>
          <label><span id="vaWaccLab">WACC en ${esc(NOMMON[va.moneda] || "la moneda de los montos")} (%)</span>${inp("vaS_wacc", s.wacc)}</label>
          <p class="va-f">El WACC es la tasa con la que se descuentan los flujos: el costo promedio del capital propio y de la deuda, ponderado por su peso. Tiene que estar en la misma moneda que los flujos.</p>
          <details id="vaWacc"><summary>Ayuda para calcular el WACC</summary><div id="vaWaccC"></div></details>
          <h4>Impuestos y capital de trabajo</h4>
          <label>Ganancias del año base, para el escudo (%)${inp("vaS_t_base", s.t_base)}</label>
          <label>Ganancias del primer año proyectado (%)${inp("vaS_t1", s.t1)}</label>
          <label>Ganancias de los años siguientes (%)${inp("vaS_t", s.t)}</label>
          <label>Capital de trabajo (% de las ventas)${inp("vaS_ct_pct", s.ct_pct)}</label>
          <h4>Fechas</h4>
          <label>Cierre del balance<input type="date" id="vaS_fecha_balance" value="${esc(s.fecha_balance || (va.anio_base ? va.anio_base + "-12-31" : ""))}"></label>
          <label>Fecha de valuación<input type="date" id="vaS_fecha_valuacion" value="${esc(s.fecha_valuacion || hoy())}"></label>
          <label>Flujos ya devengados<select id="vaS_convencion_fechas"><option value="ex_flujo"${s.convencion_fechas === "acumulada" ? "" : " selected"}>Se descuentan solo los pendientes (ex flujo)</option><option value="acumulada"${s.convencion_fechas === "acumulada" ? " selected" : ""}>Se suman reinvertidos al WACC (riqueza acumulada)</option></select></label>
          <p class="va-f">Cada flujo ocurre al cierre de su año. A la fecha de valuación se descuentan los flujos pendientes desde esa fecha; los ya devengados no se cuentan, salvo que elijas sumarlos reinvertidos. Cada flujo se cobra en el aniversario del cierre (el mismo día y mes de cada año); el plazo cuenta los años completos y la fracción del año en curso en días. Por defecto, la valuación es a hoy.</p>`;
        pintarWacc();
      }
      const numDe = id => { const el = $(id); if (!el || el.value.trim() === "") return null; const v = Number(el.value); return Number.isFinite(v) ? v : NaN; };
      function leerForm() {
        va.nombre = $("vaNom").value.trim() || "Empresa"; va.unidad = $("vaUni").value.trim() || "millones de pesos";
        // v81 (auditoría técnica v80, N01): la moneda se elige en su propio campo; la unidad es una descripción libre (escala y nombre).
        // Si la unidad nombra otra moneda, se avisa pero no se cambia nada solo
        if ($("vaMon")) va.moneda = $("vaMon").value;
        { const dice = /d[oó]lar|usd|us\$/i.test(va.unidad) ? "USD" : /euro|\beur\b|€/i.test(va.unidad) ? "EUR" : /peso|\bars\b/i.test(va.unidad) ? "ARS" : null, av = $("vaMonAviso");
          if (av) { av.hidden = !dice || dice === va.moneda; av.textContent = av.hidden ? "" : "La unidad menciona " + NOMMON[dice] + " y la moneda elegida es " + (NOMMON[va.moneda] || "otra") + ": revisá cuál corresponde."; } }
        const an = numDe("vaAnio"); va.anio_base = Number.isFinite(an) ? Math.round(an) : null;
        for (const [k] of CAMPOS_BASE) { const v = numDe("vaB_" + k); va.base[k] = v == null ? (k === "capex" ? 0 : null) : v; }
        va.deuda_neta = numDe("vaDeu") ?? 0; va.acciones = numDe("vaAcc");
        for (const k of ["g_ventas", "g_costos", "g_amort", "g_intereses", "g_capex", "g_lp", "wacc", "t_base", "t1", "t", "ct_pct"]) va.supuestos[k] = numDe("vaS_" + k);
        for (const k of ["fecha_balance", "fecha_valuacion"]) va.supuestos[k] = $("vaS_" + k).value || null;
        delete va.supuestos.medio_anio;
        va.supuestos.convencion_fechas = $("vaS_convencion_fechas") ? $("vaS_convencion_fechas").value : "ex_flujo";
      }
      const NOMMON = { ARS: "pesos", USD: "dólares", EUR: "euros", OTRA: "otra moneda" };
      $("vaForm").addEventListener("input", e => { if (e.target.closest("#vaWacc")) { calcWacc(); return; }
        // escribir el WACC bajo el rótulo «WACC en <moneda>» es la confirmación de que la tasa está en esa moneda
        if (e.target.id === "vaS_wacc") { va.supuestos.wacc_moneda = va.moneda; }
        // v78 (auditoría técnica 09): el año base y el cierre del balance van juntos; si el cierre era del año anterior, se mueve con él
        if (e.target.id === "vaAnio") { const an = numDe("vaAnio"), fbI = $("vaS_fecha_balance"), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fbI.value || "");
          if (Number.isInteger(an) && an >= 1900 && an <= 2100 && m && +m[1] === va.anio_base && an !== va.anio_base) { const ult = new Date(Date.UTC(an, +m[2], 0)).getUTCDate(); fbI.value = an + "-" + m[2] + "-" + String(Math.min(+m[3], ult)).padStart(2, "0");
            // si la valuación quedaba antes del nuevo cierre (como en el ejemplo, valuado al mismo cierre), se mueve al cierre
            const fvI = $("vaS_fecha_valuacion"), movida = fvI && fvI.value && fvI.value < fbI.value; if (movida) fvI.value = fbI.value;
            msg("El cierre del balance" + (movida ? " y la fecha de valuación pasaron" : " pasó") + " al " + fbI.value.slice(8, 10) + "/" + m[2] + "/" + an + ", para que coincida" + (movida ? "n" : "") + " con el año base." + (movida ? "" : " Revisá también la fecha de valuación.")); } }
        leerForm(); pintarResultado(); });

      /* ---------- ayuda del WACC ---------- */
      const ult = k => { const s = SR.S[k]; if (!s) return null; for (let i = s.v.length - 1; i >= 0; i--) if (s.v[i] != null) return { v: s.v[i], t: E.lab(SR.idx[i]) }; return null; };
      function devREM() {
        const R = (window.ECO_MERC || {}).remTC || {}, ks = Object.keys(R).sort();
        if (ks.length >= 2) { const a = ks[0], b = ks[ks.length - 1], m = E.mi(b) - E.mi(a); if (m > 0) return { v: (Math.pow(R[b] / R[a], 12 / m) - 1) * 100, txt: "REM del BCRA (encuesta de " + (A.REMB ? A.REMB.enc : "último mes") + "): dólar esperado de " + E.lab(E.mi(a)) + " a " + E.lab(E.mi(b)) + ", anualizado" }; }
        return null;
      }
      function pintarWacc() {
        const rf = ult("ust10"), rp = ult("embi"), dv = devREM(), mon = va.moneda === "ARS" ? "ARS" : "USD";
        insumosWacc = { rf: rf && rf.t, rp: rp && rp.t };
        const f = (id, n, v, fuente, extra) => `<label>${n}${inp(id, v == null ? "" : Math.round(v * 100) / 100, extra)}</label>${fuente ? `<p class="va-f">${fuente}</p>` : ""}`;
        $("vaWaccC").innerHTML = `<p class="va-f" style="margin-top:6px">CAPM con riesgo país: costo del capital propio = tasa libre de riesgo + beta × prima de mercado + riesgo país. El costo de la deuda se toma después de impuestos.</p>
          <label>Moneda del WACC (tiene que ser la de los flujos)<select id="vwMon"><option value="USD"${mon === "USD" ? " selected" : ""}>Dólares (US$)</option><option value="ARS"${mon === "ARS" ? " selected" : ""}>Pesos corrientes ($)</option></select></label>
          ${f("vwRf", "Tasa libre de riesgo (%)", rf && rf.v, rf ? "Bono del Tesoro de EE. UU. a 10 años, " + rf.t + " (FRED)." : "")}
          ${f("vwB", "Beta", 1, "Sensibilidad de la acción al mercado. Supuesto: 1, la de una empresa promedio; buscá el de empresas comparables de tu sector.")}
          ${f("vwPm", "Prima de mercado (%)", 5, "Supuesto: 5%, un valor de referencia habitual para el mercado de EE. UU.")}
          ${f("vwRp", "Riesgo país (%)", rp && rp.v / 100, rp ? "EMBI Argentina, " + rp.t + " (" + nf(rp.v, 0) + " puntos básicos)." : "")}
          ${f("vwKd", "Costo de la deuda antes de impuestos (%)", rf && rp ? rf.v + rp.v / 100 : null, "Propuesta: tasa libre de riesgo + riesgo país. Si tenés préstamos, usá su tasa.")}
          ${f("vwT", "Tasa de Ganancias (%)", va.supuestos.t)}
          ${f("vwD", "Deuda (% del financiamiento)", 30, "Supuesto: 30% deuda y 70% capital propio. Usá la estructura de tu empresa.")}
          <div id="vwDevBox">${f("vwDev", "Devaluación esperada (% anual)", dv && dv.v, dv ? dv.txt + "." : "Cargá la devaluación anual que suponés.")}</div>
          <p class="small" id="vwRes" aria-live="polite" style="margin:8px 0 6px"></p><button class="btn alt" type="button" id="vwUsar">Usar este WACC</button>`;
        calcWacc();
      }
      let waccCalc = null, waccMoneda = null, insumosWacc = {};
      function calcWacc() {
        const mon = $("vwMon").value; $("vwDevBox").hidden = mon !== "ARS";
        const g = id => numDe(id), d = g("vwD");
        const r = V.wacc({ rf: g("vwRf"), beta: g("vwB"), prima: g("vwPm"), riesgo_pais: g("vwRp"), kd: g("vwKd"), t: g("vwT"), deuda: d, patrimonio: d == null ? null : 100 - d, moneda: mon, devaluacion: g("vwDev") });
        if (r.err || d < 0 || d > 100) { waccCalc = null; $("vwRes").textContent = d < 0 || d > 100 ? "La deuda va de 0 a 100% del financiamiento." : /^falta/.test(r.err || "") ? "Completá todos los datos." : "Revisá los datos: " + r.err + "."; return; }
        waccCalc = r.wacc;
        // v79 (auditoría técnica v78, R01): el WACC tiene que estar exactamente en la moneda de los flujos. La calculadora arma la tasa
        // en dólares (Tesoro de EE. UU.) o en pesos; euros u otra moneda no se asimilan a «moneda dura». Solo la diagonal se carga.
        const NOM = { ARS: "pesos", USD: "dólares", EUR: "euros", OTRA: "otra moneda" }, nomMon = NOM[va.moneda] || ("la moneda " + va.moneda), choca = mon !== va.moneda;
        $("vwUsar").disabled = choca; $("vwUsar").title = choca ? "La moneda del WACC no coincide con la de los flujos" : "";
        if (choca) { waccMoneda = null;
          const salida = va.moneda === "ARS" || va.moneda === "USD" ? "Elegí " + (va.moneda === "ARS" ? "pesos corrientes" : "dólares") + " en la moneda del WACC." : "La calculadora solo arma el WACC en dólares o en pesos: cargá a mano un WACC en " + nomMon + " (con la tasa libre de riesgo de bonos en esa moneda) o pasá toda la valuación a dólares.";
          $("vwRes").innerHTML = `WACC ${mon === "ARS" ? "en pesos corrientes" : "en dólares"} <b>${n2(r.wacc)}%</b>. <span class="msg warn" style="display:block;margin-top:6px">Los flujos de esta valuación están en ${esc(nomMon)}: una tasa en ${mon === "ARS" ? "pesos" : "dólares"} no se puede aplicar sin convertir todo el escenario (ventas, costos, deuda y crecimiento). ${salida}</span>`; return; }
        waccMoneda = mon;
        $("vwRes").innerHTML = `Costo del capital propio <b>${n2(r.ke)}%</b> · costo de la deuda después de impuestos <b>${n2(r.kd_neto)}%</b> · WACC en dólares <b>${n2(r.wacc_usd)}%</b>` + (mon === "ARS" ? ` · WACC en pesos corrientes <b>${n2(r.wacc)}%</b>` : "");
      }
      $("vaForm").addEventListener("change", e => {
        // v81 (N01): al cambiar la moneda de los montos, una tasa cargada en otra moneda se quita (calculada o escrita) y el precio,
        // el PDF y el Excel esperan una tasa nueva; un cambio de escala (la unidad) no toca la tasa
        if (e.target.id === "vaMon") { const antes = va.moneda, w = va.supuestos.wacc, wm = va.supuestos.wacc_moneda || antes; leerForm();
          if (Number.isFinite(w) && wm !== va.moneda) { $("vaS_wacc").value = ""; va.supuestos.wacc = null; va.supuestos.wacc_moneda = null; delete va.wacc_origen;
            msg("Se quitó el WACC de " + n2(w) + "%: estaba en " + (NOMMON[wm] || wm) + " y los montos ahora están en " + (NOMMON[va.moneda] || "otra moneda") + ". Cargá una tasa en esa moneda para ver el precio."); }
          $("vaWaccLab").textContent = "WACC en " + (NOMMON[va.moneda] || "la moneda de los montos") + " (%)"; if ($("vwMon")) pintarWacc(); pintarResultado(); return; }
        if (e.target.id === "vwMon" || e.target.id === "vaUni") { if (e.target.id === "vaUni") { leerForm(); pintarResultado(); } if ($("vwMon")) calcWacc(); } });
      $("vaForm").addEventListener("click", e => {
        if (e.target.id !== "vwUsar" || waccCalc == null || waccMoneda == null) return;
        $("vaS_wacc").value = Math.round(waccCalc * 100) / 100;   // la moneda de la valuación no cambia: el WACC ya está en la misma
        // se guarda de dónde salió la tasa (moneda y fecha de los insumos de mercado) para el PDF y el Excel
        va.wacc_origen = { moneda: waccMoneda, valor: Math.round(waccCalc * 100) / 100, insumos: insumosWacc, calculado: new Date().toISOString().slice(0, 10) }; va.supuestos.wacc_moneda = waccMoneda;
        leerForm(); pintarResultado(); msg("Se cargó un WACC de " + n2(waccCalc) + "%. Es un supuesto tuyo: revisá cada componente.");
      });

      /* ---------- resultado ---------- */
      function pintarResultado() {
        const r = V.calcular(va);
        $("vaInfo").innerHTML = `<b>${esc(va.nombre)}</b> · ${esc(va.unidad)} · año base ${esc(va.anio_base ?? "sin año")}`;
        if (r.err) {
          $("vaTiles").innerHTML = ""; $("vaTabla").tHead.innerHTML = ""; $("vaTabla").tBodies[0].innerHTML = ""; $("vaSens").tHead.innerHTML = ""; $("vaSens").tBodies[0].innerHTML = "";
          $("vaNotas").innerHTML = `<p class="msg warn">Falta corregir: ${esc(r.err.slice(0, 4).map(x => x.replace(/^[^:]+: /, "")).join("; "))}.</p>`; $("vaXls").disabled = true; if ($("vaPdf")) $("vaPdf").disabled = true; return;
        }
        $("vaXls").disabled = false; if ($("vaPdf")) $("vaPdf").disabled = false;
        const u = va.unidad, accion = va.moneda === "USD" ? "US$ " : va.moneda === "EUR" ? "€ " : va.moneda === "ARS" ? "$ " : "";
        $("vaTiles").innerHTML = [tile("Valor de la empresa", n1(r.valor), "Valor presente de los flujos" + (r.fecha_valuacion ? " al " + fDia(r.fecha_valuacion) : "") + ", en " + esc(u), true),
          tile("Valor del patrimonio", n1(r.patrimonio), r.deuda_neta ? "Restada la deuda financiera neta de " + n1(r.deuda_neta) : "Sin deuda financiera neta cargada"),
          tile("Valor por acción", accion + n2(r.por_accion), "Patrimonio dividido por " + nf(va.acciones, 1) + " acciones" + (/millon/i.test(u) ? " (en millones, igual que los montos)" : "")),
          tile("Peso del valor terminal", nf(r.peso_terminal * 100, 1) + "%", "Parte del valor que viene de " + esc(String(r.columnas[va.supuestos.anios + 1]).replace(/ \(.*/, "")) + " en adelante")].join("");
        $("vaUnid").textContent = "En " + u + ". Los años proyectados crecen a las tasas de corto plazo; la última columna es el año siguiente con todas las líneas creciendo a la tasa de largo plazo, y su flujo es la base del valor terminal.";
        $("vaTabla").tHead.innerHTML = "<tr><th>Concepto</th>" + r.columnas.map(c => `<th>${esc(c)}</th>`).join("") + "</tr>";
        const tot = new Set(["ebitda", "ebit", "ebt", "neto", "flujo"]);
        $("vaTabla").tBodies[0].innerHTML = r.lineas.map(([k, n]) => `<tr${tot.has(k) ? ' class="va-tot"' : ""}><td>${esc(n)}</td>${r.filas[k].map(v => `<td>${n1(v)}</td>`).join("")}</tr>`).join("");
        // v77 · UX11: si la tabla no entra, se avisa hasta qué año llega y el área se puede recorrer con el teclado
        { const sc = $("vaTabla").closest(".scroll"); if (sc) {
          sc.tabIndex = 0; sc.setAttribute("role", "region"); sc.setAttribute("aria-label", "Flujo de fondos proyectado, se desplaza a los costados");
          let h = sc.previousElementSibling && sc.previousElementSibling.classList.contains("va-desliza") ? sc.previousElementSibling : null;
          if (!h) { h = document.createElement("p"); h.className = "small mute va-desliza"; sc.before(h); }
          const ult = String(r.columnas[r.columnas.length - 1]).replace(/ \(.*/, "");
          sc.$marca = () => { const mas = sc.scrollWidth > sc.clientWidth + 2; h.hidden = !mas; h.textContent = "Deslizá la tabla para ver hasta " + ult + "."; sc.classList.toggle("va-hay-mas", mas && sc.scrollLeft + sc.clientWidth < sc.scrollWidth - 2); };
          if (!sc.dataset.vaDesl) { sc.dataset.vaDesl = "1"; sc.addEventListener("scroll", () => sc.$marca(), { passive: true }); window.addEventListener("resize", () => sc.$marca()); }
          requestAnimationFrame(() => sc.$marca());
        } }
        const N = va.supuestos.anios, fin_ = String(r.columnas[N]), mesesCap = r.anios_capitalizacion * 12;
        $("vaNotas").innerHTML = r.notas.map(t => `<p class="note">${esc(t)}</p>`).join("") +
          `<p class="note">Valor terminal al cierre de ${esc(fin_)} = flujo del año siguiente (${n1(r.filas.flujo[N + 1])}) / (WACC ${n2(va.supuestos.wacc)}% − largo plazo ${n2(va.supuestos.g_lp)}%) = ${n1(r.valor_terminal)}.</p>` +
          `<p class="note">Valor al cierre del balance${r.fecha_balance ? " (" + fDia(r.fecha_balance) + ")" : ""} = flujos de ${N === 1 ? esc(fin_) : esc(String(r.columnas[1])) + " a " + esc(fin_)} descontados (${n1(r.vp_explicitos_balance)}) + valor terminal descontado ${N} ${N === 1 ? "año" : "años"} (${n1(r.vp_terminal_balance)}) = ${n1(r.valor_balance)}. El flujo del año base ya ocurrió y no se suma.</p>` +
          (r.fecha_balance ? `<p class="note">${mesesCap > 0 ? (r.convencion === "acumulada" ? "Llevado a la fecha de valuación (" + fDia(r.fecha_valuacion) + "), " + nf(r.anios_capitalizacion, 3) + " años después (aniversarios y fracción del año en días), con el WACC: × " + nf(r.factor_fechas, 4) + " = " + n1(r.valor) + ", como si los flujos devengados se hubieran reinvertido a esa tasa." : "A la fecha de valuación (" + fDia(r.fecha_valuacion) + "), " + nf(r.anios_capitalizacion, 3) + " años después del cierre (aniversarios y fracción del año en días), se descuentan los flujos pendientes desde esa fecha y la perpetuidad: " + n1(r.valor) + ".") : "La fecha de valuación coincide con el cierre del balance."}</p>` : "");
        const W = va.supuestos.wacc, G = va.supuestos.g_lp, ws = [-4, -2, 0, 2, 4].map(d => Math.round((W + d) * 100) / 100), gs = [-2, -1, 0, 1, 2].map(d => Math.round((G + d) * 100) / 100);
        const S = V.sensibilidad(va, ws, gs);   // misma fecha de valuación que el caso cargado
        $("vaSens").tHead.innerHTML = "<tr><th>WACC \\ largo plazo</th>" + gs.map(g => `<th>${n2(g)}%</th>`).join("") + "</tr>";
        $("vaSens").tBodies[0].innerHTML = ws.map((w, i) => `<tr><td>${n2(w)}%</td>${S[i].map((v, j) => `<td${i === 2 && j === 2 ? ' class="va-c"' : ""}>${v == null ? "–" : n2(v)}</td>`).join("")}</tr>`).join("");
      }
      // v52: Informe de Valuación en PDF, con la misma sensibilidad que la pantalla
      $("vaPdf").addEventListener("click", async () => { const r = V.calcular(va); if (r.err) return; const W = va.supuestos.wacc, G = va.supuestos.g_lp, ws = [-4, -2, 0, 2, 4].map(d => Math.round((W + d) * 100) / 100), gs = [-2, -1, 0, 1, 2].map(d => Math.round((G + d) * 100) / 100);
        await E.cargarImagenesInforme(); bajar("informe_de_valuacion_" + (va.nombre || "empresa").toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, "_").slice(0, 40) + ".pdf", V.pdf(va, r, { ws, gs, S: V.sensibilidad(va, ws, gs) }), "application/pdf"); });
      $("vaXls").addEventListener("click", () => { const r = V.calcular(va); if (r.err) return; bajar("valuacion_" + (va.nombre || "empresa").toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, "_").slice(0, 40) + ".xlsx", V.xlsx(va, r), XLSX); });

      function abrir(x, id) {
        va = x; abiertaId = id; if (!va.moneda) va.moneda = /d[oó]lar|usd/i.test(va.unidad) ? "USD" : /euro/i.test(va.unidad) ? "EUR" : "ARS";
        // las valuaciones anteriores a la v81 no guardaban en qué moneda estaba el WACC: se toma la de los montos al abrir
        if (va.supuestos && Number.isFinite(va.supuestos.wacc) && !va.supuestos.wacc_moneda) va.supuestos.wacc_moneda = va.wacc_origen && va.wacc_origen.moneda || va.moneda;
        $("vaInicio").hidden = true; $("vaTrabajo").hidden = false; pintarForm(); pintarResultado();
      }
      /* v39 (Etapa 9): Mis trabajos lista, abre y borra las valuaciones guardadas */
      A.valuacionesGuardadas = () => leer().map(x => ({ id: x.id, fecha: x.fecha, nombre: x.va.nombre, unidad: x.va.unidad }));
      A.valuacionesTodas = () => leer();
      A.abrirValuacion = id => { const x = leer().find(z => z.id === id); if (!x) return false; location.hash = "#empresas/valuacion"; setTimeout(() => { herramienta("valuacion"); abrir(JSON.parse(JSON.stringify(x.va)), x.id); }, 0); return true; };
      A.borrarValuacion = id => { try { localStorage.setItem(LS, JSON.stringify(leer().filter(z => z.id !== id))); if (!$("vaInicio").hidden) inicio(); return true; } catch (e) { return false; } };
      A.importarValuaciones = L => { if (!Array.isArray(L)) return 0; const act = leer(), vistos = new Set(act.map(x => JSON.stringify(x.va))); let n = 0;
        for (const x of L) { if (!x || !x.va || V.validar(x.va).some(e => /^(base|acciones)/.test(e) && /falta/.test(e)) || vistos.has(JSON.stringify(x.va))) continue; const c = JSON.parse(JSON.stringify(x)); if (act.some(z => z.id === c.id)) c.id = "v" + Date.now().toString(36) + n; act.push(c); vistos.add(JSON.stringify(c.va)); n++; }
        localStorage.setItem(LS, JSON.stringify(act.slice(0, 200))); if (!$("vaInicio").hidden) inicio(); return n; };
      A.valuacionActual = () => va && { va: JSON.parse(JSON.stringify(va)), r: V.calcular(va) };

      // ruta directa #empresas/valuacion
      const deRuta = () => { const [h, sub] = location.hash.slice(1).split("/"); if (h === "empresas") herramienta(sub === "valuacion" ? "valuacion" : "presupuesto"); };
      window.addEventListener("hashchange", deRuta); deRuta();
    })();
  };

  /* ======================================================================================================================
     pantalla · pestañas, inicio (Crear, Importar, Probar con un ejemplo y Recientes), presupuesto y valuación abiertos · antes app28.js (secciones 1 a 4)
     ====================================================================================================================== */
  ETAPAS.pantalla = function (c) {
    "use strict";
    const { A, $, esc, lista, luego } = c;
    /* ---------- 1. Empresas: pestañas como las demás secciones (desplegable del menú principal y conmutador en celular) ---------- */
    // v58: las pestañas de Empresas vienen escritas en index.html antes del título y app25.js las monta como las demás

    /* ---------- 2. Empresas › inicio: Crear, Importar, Probar con un ejemplo y Recientes ---------- */
    const tarjeta = (raiz, re) => raiz ? [...raiz.querySelectorAll(":scope > .card")].find(c => re.test((c.querySelector("h3") || {}).textContent || "")) : null;
    const tilesPre = document.querySelector("#emInicio > .tiles");
    if (tilesPre) {
      const mis = tarjeta(tilesPre, /Mis presupuestos/), crear = tarjeta(tilesPre, /^Crear/), imp = tarjeta(tilesPre, /^Importar/), demo = tarjeta(tilesPre, /demostraci/i);
      if (demo) { demo.querySelector("h3").textContent = "Probar con un ejemplo"; const b = $("emEj"); if (b) b.textContent = "Abrir el ejemplo"; }
      if (mis) mis.querySelector("h3").textContent = "Recientes";
      // v80 (auditoría visual V06): en la primera visita el ejemplo va primero; con presupuestos guardados, «Continuar» encabeza
      // (el último guardado arriba) y el ejemplo pasa al final. Las plantillas y la explicación del formato siguen junto a Importar.
      if (demo) { demo.classList.add("em-ejemplo"); const p = demo.querySelector("p.small"); if (p) p.textContent = "Empresa ficticia con 12 meses de ventas, costos y gastos en tres escenarios de dólar e inflación. No se mezcla con tus presupuestos."; }
      const ordenar = () => { const lis = mis ? mis.querySelectorAll("#emMis li [data-ab]").length : 0;
        if (mis) { mis.hidden = !lis; mis.querySelector("h3").textContent = lis ? "Continuar" : "Recientes"; }
        (lis ? [mis, crear, imp, demo] : [demo, crear, imp, mis]).forEach(c => c && tilesPre.append(c)); };
      ordenar(); if ($("emMis")) new MutationObserver(ordenar).observe($("emMis"), { childList: true });
    }
    const tilesVal = document.querySelector("#vaInicio > .tiles");
    if (tilesVal) { const ej = tarjeta(tilesVal, /Ver un ejemplo/); if (ej) ej.querySelector("h3").textContent = "Probar con un ejemplo"; }

    /* ---------- 3. Presupuesto abierto: nombre, ejercicio, unidad, escenarios y «Editar supuestos» en la primera fila ---------- */
    const emTrab = $("emTrabajo"), emInfo = $("emInfo");
    if (emTrab && emInfo) {
      const barraVieja = emInfo.closest(".prevbar");
      const cab = document.createElement("div"); cab.className = "em-cab"; cab.id = "emCab";
      cab.innerHTML = `<div class="em-cab-id"><p class="em-cab-sello" id="emCabSello" hidden></p><h3 id="emCabNom"></h3><p class="em-cab-meta" id="emCabMeta"></p></div>
        <div class="em-cab-acc"><button type="button" class="btn" id="emCabEditar">Editar supuestos</button></div>`;
      emTrab.prepend(cab);
      const acc = cab.querySelector(".em-cab-acc");
      ["emJson", "emVolver"].forEach(id => { const b = $(id); if (b) acc.append(b); });
      const guard = $("emGuard"); if (guard) cab.querySelector(".em-cab-id").append(guard);   // estado del guardado automático, a la vista en todos los pasos
      if (barraVieja) barraVieja.hidden = true;
      $("emCabEditar").addEventListener("click", () => { const b = document.querySelector('#emPasos button[data-p="esc"]'); if (b) { b.click(); b.focus(); } });
      const per = m => (A.E && A.E.periodo) ? A.E.periodo(m) : m;
      const pintarCab = () => {
        const x = A.empresaActual && A.empresaActual(); if (!x || !x.st) return;
        const st = x.st, P = st.presupuesto || {}, M = P.meses || [];
        const esc0 = (st.escenarios || []).map(e => e && e.nombre).filter(Boolean);
        $("emCabNom").textContent = P.nombre || "Presupuesto sin nombre";
        $("emCabMeta").innerHTML = [M.length ? "Ejercicio " + esc(per(M[0])) + " a " + esc(per(M[M.length - 1])) : "", P.unidad ? "Montos en " + esc(P.unidad) : "",
          (P.cuentas || []).length + ((P.cuentas || []).length === 1 ? " cuenta" : " cuentas"), esc0.length ? "Escenarios: " + esc(lista(esc0)) : ""].filter(Boolean).join(" · ");
        const s = $("emCabSello"); s.hidden = !st.demo; s.innerHTML = st.demo ? '<span class="sello supuesto">Ejemplo: empresa ficticia</span>' : "";
      };
      const pc = luego(pintarCab, 40);
      new MutationObserver(pc).observe(emInfo, { childList: true, subtree: true, characterData: true });
      emTrab.addEventListener("change", pc); emTrab.addEventListener("click", pc);
      pintarCab();

      /* resumen y resultados por indicador en celular: los escenarios quedan en columnas y la unidad a la vista */
      const transponer = tab => {
        const sc = tab.closest(".scroll") || tab; let box = sc.nextElementSibling;
        if (!box || !box.matches(".em-tr")) { box = document.createElement("div"); box.className = "em-tr"; box.dataset.de = tab.id; sc.after(box); }
        const ths = [...tab.tHead.rows[0].cells].map(c => c.textContent.trim()), filas = [...tab.tBodies[0].rows].filter(r => r.cells.length === ths.length);
        if (!filas.length) { box.innerHTML = ""; return; }
        const x = A.empresaActual && A.empresaActual(), u = x && x.st && x.st.presupuesto ? x.st.presupuesto.unidad : "";
        const cab = filas.map(r => r.cells[0].textContent.trim());
        box.innerHTML = `<p class="small mute em-tr-u">Por indicador${u ? " · montos en " + esc(u) : ""}</p><div class="scroll"><table class="em-tr-t"><thead><tr><th>Indicador</th>${cab.map(t => `<th>${esc(t)}</th>`).join("")}</tr></thead><tbody>` +
          ths.slice(1).map((t, j) => `<tr><th scope="row">${esc(t)}</th>${filas.map(r => `<td>${esc(r.cells[j + 1].textContent.trim())}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>";
      };
      ["emRes", "emCmp"].forEach(id => { const t = $(id); if (!t || !t.tBodies[0]) return; const f = luego(() => transponer(t), 30); new MutationObserver(f).observe(t.tBodies[0], { childList: true, subtree: true, characterData: true }); f(); });
    }

    /* ---------- 4. Valuación abierta: resultado arriba, guardado explícito y «Editar supuestos» ---------- */
    const vaTrab = $("vaTrabajo"), vaTiles = $("vaTiles"), vaForm = $("vaForm");
    if (vaTrab && vaTiles && vaForm) {
      const barra = vaTrab.querySelector(":scope > .prevbar"), grid = vaTrab.querySelector(".va-grid");
      if (barra) barra.classList.add("va-cab");
      if (grid) grid.before(vaTiles);
      vaTiles.classList.add("va-tiles");
      // flujo y sensibilidad: en celular, tabla con desplazamiento y la primera columna fija (cada línea sigue en una fila, con sus años)
      ["vaTabla", "vaSens"].forEach(id => { const t = $(id); if (t) { t.classList.remove("stack"); t.classList.add("va-t"); } });
      const acc = barra && barra.querySelector("span");
      const ed = document.createElement("button"); ed.type = "button"; ed.className = "btn alt"; ed.id = "vaEditar"; ed.textContent = "Editar supuestos"; ed.setAttribute("aria-expanded", "false"); ed.setAttribute("aria-controls", "vaForm");
      const gu = $("vaGuardar"), xl = $("vaXls"), pdf = $("vaPdf"), vo = $("vaVolver");   // v84 (auditoría 08): Excel y PDF juntos, junto al resultado
      if (acc) { const pfila = pdf && pdf.closest("p.row"); acc.classList.add("va-acc"); acc.replaceChildren(...[ed, gu, xl, pdf, vo].filter(Boolean)); if (pfila && !pfila.querySelector("button")) pfila.remove(); }
      if (pdf) pdf.className = "btn alt";
      if (gu) gu.className = "btn";
      if (xl) xl.className = "btn alt";
      const est = document.createElement("p"); est.className = "small mute va-est"; est.id = "vaEstadoG"; est.setAttribute("role", "status");
      const base = "La valuación se guarda solo cuando tocás «Guardar en este navegador».";
      est.textContent = base; if (barra) barra.after(est);
      vaForm.addEventListener("input", () => { est.textContent = "Hay cambios sin guardar. " + base; });
      if (gu) gu.addEventListener("click", () => setTimeout(() => { const m = $("vaMsg"); if (m && !m.hidden && /guardada/i.test(m.textContent)) est.textContent = "Guardada en este navegador a las " + new Date().toTimeString().slice(0, 5) + "."; }, 0));
      const ej = $("vaEj"); if (ej) ej.addEventListener("click", () => { est.textContent = base; });
      // en celular los supuestos se pliegan debajo del resultado; en escritorio «Editar supuestos» lleva al formulario
      // v84 (auditoría 08): al abrir, el formulario queda debajo de la barra fija y el foco en su primer campo; «Volver a la valuación»
      // (al final del formulario) y «Ocultar supuestos» devuelven el foco al botón que lo abrió
      const bajoBarra = el => { const b = $("barra"), bh = b ? Math.max(0, b.getBoundingClientRect().bottom) : 0; window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - bh - 12) }); };
      const primer = () => vaForm.querySelector("input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea");
      const abrirForm = () => { bajoBarra(vaForm); const f = primer(); if (f) f.focus({ preventScroll: true }); };
      const cerrarForm = () => { grid && grid.classList.remove("form-abierto"); ed.setAttribute("aria-expanded", "false"); ed.textContent = "Editar supuestos"; bajoBarra(vaTrab); ed.focus({ preventScroll: true }); };
      ed.addEventListener("click", () => {
        const cel = window.matchMedia("(max-width:900px)").matches;
        if (cel && grid) { const v = !grid.classList.contains("form-abierto"); if (!v) { cerrarForm(); return; } grid.classList.add("form-abierto"); ed.setAttribute("aria-expanded", "true"); ed.textContent = "Ocultar supuestos"; setTimeout(abrirForm, 0); }
        else { ed.setAttribute("aria-expanded", "true"); abrirForm(); }
      });
      { const p = document.createElement("p"); p.className = "va-volver"; p.innerHTML = '<button type="button" class="btn alt" id="vaVolverRes">Volver a la valuación</button>';
        p.firstChild.addEventListener("click", cerrarForm);
        const poner = () => { if (!vaForm.contains(p)) vaForm.append(p); }; poner();   // el formulario se redibuja al abrir otra valuación
        new MutationObserver(poner).observe(vaForm, { childList: true }); }
    }
  };
})();
