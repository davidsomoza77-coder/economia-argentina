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
      <label>WACC (%)${inp("vaS_wacc", s.wacc)}</label>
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
      <p class="va-f">Cada flujo ocurre al cierre de su año. A la fecha de valuación se descuentan los flujos pendientes desde esa fecha; los ya devengados no se cuentan, salvo que elijas sumarlos reinvertidos. El plazo se mide en días sobre 365 (ACT/365). Por defecto, la valuación es a hoy.</p>`;
    pintarWacc();
  }
  const numDe = id => { const el = $(id); if (!el || el.value.trim() === "") return null; const v = Number(el.value); return Number.isFinite(v) ? v : NaN; };
  function leerForm() {
    va.nombre = $("vaNom").value.trim() || "Empresa"; va.unidad = $("vaUni").value.trim() || "millones de pesos";
    const an = numDe("vaAnio"); va.anio_base = Number.isFinite(an) ? Math.round(an) : null;
    for (const [k] of CAMPOS_BASE) { const v = numDe("vaB_" + k); va.base[k] = v == null ? (k === "capex" ? 0 : null) : v; }
    va.deuda_neta = numDe("vaDeu") ?? 0; va.acciones = numDe("vaAcc");
    for (const k of ["g_ventas", "g_costos", "g_amort", "g_intereses", "g_capex", "g_lp", "wacc", "t_base", "t1", "t", "ct_pct"]) va.supuestos[k] = numDe("vaS_" + k);
    for (const k of ["fecha_balance", "fecha_valuacion"]) va.supuestos[k] = $("vaS_" + k).value || null;
    delete va.supuestos.medio_anio;
    va.supuestos.convencion_fechas = $("vaS_convencion_fechas") ? $("vaS_convencion_fechas").value : "ex_flujo";
  }
  $("vaForm").addEventListener("input", e => { if (e.target.closest("#vaWacc")) { calcWacc(); return; } leerForm(); pintarResultado(); });

  /* ---------- ayuda del WACC ---------- */
  const ult = k => { const s = SR.S[k]; if (!s) return null; for (let i = s.v.length - 1; i >= 0; i--) if (s.v[i] != null) return { v: s.v[i], t: E.lab(SR.idx[i]) }; return null; };
  function devREM() {
    const R = (window.ECO_MERC || {}).remTC || {}, ks = Object.keys(R).sort();
    if (ks.length >= 2) { const a = ks[0], b = ks[ks.length - 1], m = E.mi(b) - E.mi(a); if (m > 0) return { v: (Math.pow(R[b] / R[a], 12 / m) - 1) * 100, txt: "REM del BCRA (encuesta de " + (A.REMB ? A.REMB.enc : "último mes") + "): dólar esperado de " + E.lab(E.mi(a)) + " a " + E.lab(E.mi(b)) + ", anualizado" }; }
    return null;
  }
  function pintarWacc() {
    const rf = ult("ust10"), rp = ult("embi"), dv = devREM(), mon = va.moneda === "ARS" ? "ARS" : "USD";
    const f = (id, n, v, fuente, extra) => `<label>${n}${inp(id, v == null ? "" : Math.round(v * 100) / 100, extra)}</label>${fuente ? `<p class="va-f">${fuente}</p>` : ""}`;
    $("vaWaccC").innerHTML = `<p class="va-f" style="margin-top:6px">CAPM con riesgo país: costo del capital propio = tasa libre de riesgo + beta × prima de mercado + riesgo país. El costo de la deuda se toma después de impuestos.</p>
      <label>Moneda de los flujos<select id="vwMon"><option value="USD"${mon === "USD" ? " selected" : ""}>Dólares u otra moneda dura</option><option value="ARS"${mon === "ARS" ? " selected" : ""}>Pesos corrientes</option></select></label>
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
  let waccCalc = null;
  function calcWacc() {
    const mon = $("vwMon").value; $("vwDevBox").hidden = mon !== "ARS";
    const g = id => numDe(id), d = g("vwD");
    const r = V.wacc({ rf: g("vwRf"), beta: g("vwB"), prima: g("vwPm"), riesgo_pais: g("vwRp"), kd: g("vwKd"), t: g("vwT"), deuda: d, patrimonio: d == null ? null : 100 - d, moneda: mon, devaluacion: g("vwDev") });
    if (r.err || d < 0 || d > 100) { waccCalc = null; $("vwRes").textContent = d < 0 || d > 100 ? "La deuda va de 0 a 100% del financiamiento." : /^falta/.test(r.err || "") ? "Completá todos los datos." : "Revisá los datos: " + r.err + "."; return; }
    waccCalc = r.wacc;
    $("vwRes").innerHTML = `Costo del capital propio <b>${n2(r.ke)}%</b> · costo de la deuda después de impuestos <b>${n2(r.kd_neto)}%</b> · WACC en dólares <b>${n2(r.wacc_usd)}%</b>` + (mon === "ARS" ? ` · WACC en pesos corrientes <b>${n2(r.wacc)}%</b>` : "");
  }
  $("vaForm").addEventListener("change", e => { if (e.target.id === "vwMon") calcWacc(); });
  $("vaForm").addEventListener("click", e => {
    if (e.target.id !== "vwUsar" || waccCalc == null) return;
    $("vaS_wacc").value = Math.round(waccCalc * 100) / 100; va.moneda = $("vwMon").value === "ARS" ? "ARS" : va.moneda === "ARS" ? "USD" : va.moneda;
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
    const u = va.unidad, accion = va.moneda === "USD" ? "US$ " : va.moneda === "EUR" ? "€ " : "$ ";
    $("vaTiles").innerHTML = [tile("Valor de la empresa", n1(r.valor), "Valor presente de los flujos" + (r.fecha_valuacion ? " al " + fDia(r.fecha_valuacion) : "") + ", en " + esc(u), true),
      tile("Valor del patrimonio", n1(r.patrimonio), r.deuda_neta ? "Restada la deuda financiera neta de " + n1(r.deuda_neta) : "Sin deuda financiera neta cargada"),
      tile("Valor por acción", accion + n2(r.por_accion), "Patrimonio dividido por " + nf(va.acciones, 1) + " acciones" + (/millon/i.test(u) ? " (en millones, igual que los montos)" : "")),
      tile("Peso del valor terminal", nf(r.peso_terminal * 100, 1) + "%", "Parte del valor que viene de " + esc(String(r.columnas[va.supuestos.anios + 1]).replace(/ \(.*/, "")) + " en adelante")].join("");
    $("vaUnid").textContent = "En " + u + ". Los años proyectados crecen a las tasas de corto plazo; la última columna es el año siguiente con todas las líneas creciendo a la tasa de largo plazo, y su flujo es la base del valor terminal.";
    $("vaTabla").tHead.innerHTML = "<tr><th>Concepto</th>" + r.columnas.map(c => `<th>${esc(c)}</th>`).join("") + "</tr>";
    const tot = new Set(["ebitda", "ebit", "ebt", "neto", "flujo"]);
    $("vaTabla").tBodies[0].innerHTML = r.lineas.map(([k, n]) => `<tr${tot.has(k) ? ' class="va-tot"' : ""}><td>${esc(n)}</td>${r.filas[k].map(v => `<td>${n1(v)}</td>`).join("")}</tr>`).join("");
    const N = va.supuestos.anios, fin_ = String(r.columnas[N]), mesesCap = r.anios_capitalizacion * 12;
    $("vaNotas").innerHTML = r.notas.map(t => `<p class="note">${esc(t)}</p>`).join("") +
      `<p class="note">Valor terminal al cierre de ${esc(fin_)} = flujo del año siguiente (${n1(r.filas.flujo[N + 1])}) / (WACC ${n2(va.supuestos.wacc)}% − largo plazo ${n2(va.supuestos.g_lp)}%) = ${n1(r.valor_terminal)}.</p>` +
      `<p class="note">Valor al cierre del balance${r.fecha_balance ? " (" + fDia(r.fecha_balance) + ")" : ""} = flujos de ${N === 1 ? esc(fin_) : esc(String(r.columnas[1])) + " a " + esc(fin_)} descontados (${n1(r.vp_explicitos_balance)}) + valor terminal descontado ${N} ${N === 1 ? "año" : "años"} (${n1(r.vp_terminal_balance)}) = ${n1(r.valor_balance)}. El flujo del año base ya ocurrió y no se suma.</p>` +
      (r.fecha_balance ? `<p class="note">${mesesCap > 0 ? (r.convencion === "acumulada" ? "Llevado a la fecha de valuación (" + fDia(r.fecha_valuacion) + "), " + nf(r.anios_capitalizacion, 3) + " años después (ACT/365), con el WACC: × " + nf(r.factor_fechas, 4) + " = " + n1(r.valor) + ", como si los flujos devengados se hubieran reinvertido a esa tasa." : "A la fecha de valuación (" + fDia(r.fecha_valuacion) + "), " + nf(r.anios_capitalizacion, 3) + " años después del cierre (ACT/365), se descuentan los flujos pendientes desde esa fecha y la perpetuidad: " + n1(r.valor) + ".") : "La fecha de valuación coincide con el cierre del balance."}</p>` : "");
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
