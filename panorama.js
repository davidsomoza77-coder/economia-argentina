// panorama.js · v66: el código del módulo Panorama en un solo archivo.
// Antes estaba repartido en app.js (series de Coyuntura y la vista de series que quedó oculta), app2.js (carry trade, deuda y
// expectativas), app3.js (fiscal y monetario, PIB y provincias), app5.js (Resumen), app16.js (Coyuntura por temas),
// coyuntura_temas.js (contenido de cada vista) y app26.js (nombres de las pestañas). El código es el mismo, copiado tal cual;
// cada parte corre exactamente donde corría antes: los archivos de origen la llaman con ECO_PANORAMA.correr(nombre, contexto)
// pasándole sus propias variables, e index.html llama a «contenido» donde estaba coyuntura_temas.js. La ficha de cada indicador
// y la fecha del release (app16.js, sección 6) siguen aparte porque las usan todos los módulos.
(function () {
  const ETAPAS = {}, corridas = [];
  window.ECO_PANORAMA = {
    correr(nombre, ctx) { const f = ETAPAS[nombre]; if (!f) throw new Error("Panorama: no existe la parte «" + nombre + "»"); corridas.push(nombre); return f(ctx || {}); },
    corridas: () => corridas.slice(),
    partes: () => Object.keys(ETAPAS)
  };

  /* ======================================================================================================================
     series · lista de series de Coyuntura, notas, transformaciones y la vista de series que quedó oculta en la v26 · antes app.js, dentro de su bloque principal (01 OBSERVATORIO)
     ====================================================================================================================== */
  ETAPAS.series = function (c) {
    const { $, D, E, SR, atLag, chart, ds, esc, lastOf, nf, sg, tile } = c;
    const OBS = ["pib", "pibusd", "pibpc", "pibpcp", "pibpcr", "pibra", "rprimp", "rfinp", "intp", "cuasip", "recp", "ivap", "ganp", "dexp", "aporp", "infm", "infa", "tc", "dep", "ccl", "mep", "blue", "cclm", "mepm", "brccl", "brmep", "brblue", "tcr", "itcrm", "emae", "emaea", "ipi", "ipia", "sal", "salr", "salra", "salnrr", "salnra", "salpra", "salpua", "brecha", "sipa", "sipaa", "desoc", "tpm", "pf30", "pfreal", "badlar", "treal", "trealx", "embi", "bandsup", "bandinf", "bandpos", "infnuc", "infreg", "infest", "infnuca", "infrega", "infesta", "smvm", "smvmr", "smvmusd", "hmin", "hminr", "isac", "isaca", "iti", "fed", "usinf", "fedreal", "ustpend", "rem12", "rem24", "remn12", "remm1", "reme", "remerr", "rem12err", "utdt", "basea", "basera", "res", "resd", "recra", "expo", "impo", "saldo", "expoa", "impoa", "rprim12", "rfin12", "int12", "ivar", "ganr", "dexr", "aporr", "m2pr", "prestr", "deppr", "circr", "m2pi", "presti", "deppi", "depu", "prdep"].filter(k => SR.S[k]);
    const NOTAS = {
      tpm: "El BCRA dejó de fijar una tasa de política en julio de 2025, al pasar a un esquema de control de agregados monetarios con pases referenciados en las tasas de las LECAP. La serie termina en junio de 2025; para el período posterior conviene usar la tasa de plazo fijo o la BADLAR.",
      pfreal: "Tasa efectiva anual del plazo fijo a 30 días renovado 12 veces, descontada la inflación esperada a 12 meses del REM.",
      embi: "Valor del último día hábil de cada mes. El salto de 2020 refleja el default y la reestructuración de la deuda en dólares.",
      bandsup: "Reconstruida con la regla oficial. Coincide con los valores publicados por el BCRA (techo de $1.989,12 y piso de $698,44 a fines de noviembre de 2026).",
      bandinf: "Reconstruida con la regla oficial. Coincide con los valores publicados por el BCRA (techo de $1.989,12 y piso de $698,44 a fines de noviembre de 2026).",
      bandpos: "Ubicación del tipo de cambio mayorista entre el piso (0) y el techo (100) de la banda. Por encima de 100 el BCRA vende dólares; por debajo de 0, compra.",
      iti: "Serie trimestral; cada valor se ubica en el último mes del trimestre.",
      smvmusd: "Convertido al tipo de cambio mayorista promedio del mes.",
      usinf: "El IPC de EE. UU. de octubre de 2025 no se publicó por el cierre del gobierno federal; se completó con la media geométrica de septiembre y noviembre.",
      infreg: "Bienes y servicios con precios regulados o con alto componente impositivo (combustibles, electricidad, gas, agua, transporte público, prepagas, educación formal, cigarrillos).",
      infest: "Bienes y servicios con comportamiento estacional (frutas, verduras, ropa exterior, turismo).",
      sipa: "En diciembre de 2024 la serie cae de golpe unos 395 mil trabajadores, un salto que parece de registro y conviene tratar como quiebre en cualquier regresión.",
      sipaa: "Las variaciones interanuales entre diciembre de 2024 y noviembre de 2025 están afectadas por el quiebre de diciembre de 2024.",
      salnrr: "El INDEC publica el componente no registrado con 5 meses de rezago, así que sus movimientos recientes reflejan salarios de meses anteriores.",
      salnra: "El INDEC publica el componente no registrado con 5 meses de rezago, así que sus movimientos recientes reflejan salarios de meses anteriores.",
      brecha: "El INDEC publica el componente no registrado con 5 meses de rezago, lo que distorsiona la brecha en los meses de inflación alta.",
      basea: "Falta el dato de diciembre de 2025 en la fuente.", basera: "Falta el dato de diciembre de 2025 en la fuente.",
      ccl: "Cotizaciones de mercado relevadas por ArgentinaDatos a partir de fuentes privadas; promedio mensual del precio de venta.", mep: "Cotizaciones de mercado relevadas por ArgentinaDatos; la serie empieza en noviembre de 2018.", blue: "Cotización informal relevada por ArgentinaDatos.",
      brccl: "La brecha llega hasta septiembre de 2026 porque ahí termina la serie del mayorista del BCRA.", brmep: "La brecha llega hasta septiembre de 2026 porque ahí termina la serie del mayorista del BCRA.", brblue: "La brecha llega hasta septiembre de 2026 porque ahí termina la serie del mayorista del BCRA.",
      itcrm: "La serie mensual publicada en datos.gob.ar termina en diciembre de 2024.",
      rem12: "Mediana del REM del BCRA. Hasta diciembre de 2025 es la serie oficial de datos.gob.ar; los meses de 2026 se tomaron de los informes mensuales del REM.", remm1: "Mediana del REM del BCRA. Hasta diciembre de 2025 es la serie oficial de datos.gob.ar; los meses de 2026 se tomaron de los informes mensuales del REM.",
      reme: "Es la inflación que el REM del mes anterior esperaba para cada mes, la comparación correcta con la inflación efectiva.", remerr: "Valores positivos indican que la inflación fue mayor que la esperada por el mercado.",
      rem12err: "Compara lo que el REM esperaba en cada mes con la inflación interanual efectiva 12 meses después; por eso termina en octubre de 2025.",
      rem24: "La publicación en datos.gob.ar llega hasta diciembre de 2025.", remn12: "La publicación en datos.gob.ar llega hasta diciembre de 2025.",
      utdt: "Encuesta de hogares de la Universidad Torcuato Di Tella. Las respuestas se concentran en números redondos, por eso la serie se mueve de a saltos.",
      pib: "Serie trimestral: un dato en el mes de cierre de cada trimestre. INDEC publica el PIB trimestral en valores anualizados; el anual es el promedio de los últimos 4 trimestres. El 3T2026 se estima con la inflación y el EMAE interanuales de los mismos meses hasta que salga el dato oficial.", pibusd: "Cada trimestre se convierte al tipo de cambio mayorista promedio del trimestre. El 3T2026 es estimado.", pibpc: "Población: proyecciones del INDEC 2010-2040, interpoladas entre el 1 de julio de cada año. El censo 2022 contó una población menor, lo que subiría el PIB per cápita cerca de 4%.", pibpcp: "Población: proyecciones del INDEC 2010-2040.", pibpcr: "PIB a precios de 2004 dividido por la población proyectada.",
      rprimp: "Serie trimestral: suma de los 12 meses que terminan en el cierre del trimestre, dividida por el PIB de esos mismos 4 trimestres. El 3T2026 usa PIB estimado.", rfinp: "Serie trimestral: suma de los 12 meses que terminan en el cierre del trimestre, dividida por el PIB de esos mismos 4 trimestres. El 3T2026 usa PIB estimado.", intp: "Primario menos financiero, en % del PIB.", recp: "Recaudación de ARCA, que incluye impuestos coparticipados con las provincias.",
      rprim12: "Base caja. Suma los últimos 12 meses llevando cada mes a pesos del último dato de inflación.", rfin12: "Base caja. Suma los últimos 12 meses llevando cada mes a pesos del último dato de inflación.", int12: "Se calcula como resultado primario menos financiero.",
      dexr: "Muy volátil: depende del calendario de liquidación de la cosecha y de los cambios de alícuotas.", ganr: "En mayo se concentra el pago del impuesto anual, por eso conviene mirarla en variación interanual.",
      trealx: "Usa la tasa efectiva anual de la BADLAR y la inflación esperada a 12 meses del REM, que es como se calcula la tasa real que decide un ahorrista."
    };
    const UNIT = (k, t) => t === "log" ? "logaritmo" : t === "dm" || t === "da" || t === "realda" ? "%" : t === "b100" ? "índice" : t === "real" ? String(SR.S[k].u || "").replace(/corrientes?/i, "").trim() + ", pesos constantes" : SR.S[k].u;
    const TFN = t => t === "niv" ? "" : ", " + E.TF[t].toLowerCase();
    Object.keys(SR.S).filter(k => SR.S[k].auto && !OBS.includes(k)).forEach(k => OBS.push(k));
    // v66: obsA y obsB son de la vista de series que quedó oculta en la v26 (#obsSer) y tienen 1.270 opciones cada uno: abren con
    // la opción elegida y la lista completa se arma después de cargar o cuando algún código la consulta (llenado_diferido.js)
    { const html = OBS.map(k => `<option value="${k}">${esc(SR.S[k].n)}</option>`).join(""), op = k => `<option value="${k}">${esc(SR.S[k].n)}</option>`, admite = k => OBS.includes(k) && !!SR.S[k], texto = k => SR.S[k].n;
      ECO_LLENADO.seleccion($("obsA"), html, { inicial: op(OBS[0]), admite, texto });
      ECO_LLENADO.seleccion($("obsB"), '<option value="">Ninguna</option>' + html, { inicial: '<option value="">Ninguna</option>', admite, texto }); }
    $("obsA").value = "infa"; $("obsB").value = "salra";
    const YRS = Array.from({ length: 10 }, (_, k) => 2017 + k);
    $("obsFrom").innerHTML = YRS.map(y => `<option>${y}</option>`).join(""); $("obsTo").innerHTML = $("obsFrom").innerHTML;
    $("obsFrom").value = "2017"; $("obsTo").value = "2026";
    function obsTiles() {
      const im = lastOf("infm"), ia = lastOf("infa"), ea = lastOf("emaea"), sr = lastOf("salra"), de = lastOf("desoc"), tc = lastOf("tc"), tr = lastOf("treal");
      const tcA = atLag("tc", tc, 12), deA = atLag("desoc", de, 12);
      const qlab = t => E.labQ(t - 1);
      $("obsTiles").innerHTML = [
        tile("Inflación mensual, " + E.lab(im.t), nf(im.v) + "%", "Interanual " + nf(ia.v) + "%", true),
        tile("Actividad, " + E.lab(ea.t), sg(ea.v) + "%", "Variación interanual del EMAE"),
        tile("Salario real registrado, " + E.lab(sr.t), sg(sr.v) + "%", "Variación interanual, descontada la inflación"),
        tile("Desocupación, " + qlab(de.t), nf(de.v) + "%", "Un año antes " + nf(deA) + "%"),
        tile("Dólar mayorista, " + E.lab(tc.t), "$" + nf(tc.v, 0), sg((tc.v / tcA - 1) * 100) + "% interanual"),
        tile("Tasa BADLAR real, " + E.lab(tr.t), sg(tr.v) + "%", "Anualizada, ex post"),
        E.tarjetaRiesgoDiario(),
        ...(SR.S.res ? (() => { const rs = lastOf("res"), sa = lastOf("saldo"), ip = lastOf("ipia"), sp = lastOf("sipaa"); return [
          tile("Reservas del BCRA, " + E.lab(rs.t), "US$" + nf(rs.v / 1000) + " mil M", sg((rs.v - atLag("res", rs, 12)) / 1000) + " mil M en un año"),
          tile("Saldo comercial, " + E.lab(sa.t), "US$" + nf(sa.v, 0) + " M", "Exportaciones " + sg(lastOf("expoa").v) + "% interanual"),
          tile("Industria, " + E.lab(ip.t), sg(ip.v) + "%", "IPI manufacturero, variación interanual"),
          tile("Empleo registrado, " + E.lab(sp.t), sg(sp.v) + "%", "Trabajadores SIPA, variación interanual")]; })() : [])
      ].join("");
      E.actualizarRiesgoDiario();
      const iaA = atLag("infa", ia, 12);
      $("obsLead").textContent = `La inflación interanual fue ${nf(ia.v)}% en ${E.lab(ia.t)}, frente a ${nf(iaA)}% un año antes. La actividad ${ea.v < 0 ? "cae" : "crece"} ${nf(Math.abs(ea.v))}% interanual y el salario real registrado ${sr.v < 0 ? "retrocede" : "avanza"} ${nf(Math.abs(sr.v))}% (${E.lab(ea.t)}).`;
      $("obsFuentes").tBodies[0].innerHTML = Object.values(D).map(s => {
        const st = E.mi(s.start), endT = st + (s.v.length - 1) * (s.f === "T" ? 3 : 1);
        return `<tr><td>${esc(s.nombre)}</td><td>${esc(s.fuente)}</td><td><code>${esc(s.id)}</code></td><td>${s.f === "T" ? E.labQ(endT) : E.lab(endT)}</td></tr>`;
      }).join("");
    }
    function obsDraw() {
      const a = $("obsA").value, b = $("obsB").value, f = E.mi($("obsFrom").value + "-01"), t = E.mi($("obsTo").value + "-12");
      if (f > t) { $("obsTo").value = $("obsFrom").value; return obsDraw(); }
      const keep = SR.idx.map((x, k) => x >= f && x <= t ? k : -1).filter(k => k >= 0);
      const at = $("obsAt").value, bt = $("obsBt").value, same = $("obsSame").checked;
      const va = E.tfSerie(SR.S[a], at, keep[0]), vb = b ? E.tfSerie(SR.S[b], bt, keep[0]) : null;
      const sets = [ds(SR.S[a].n + TFN(at) + " (" + UNIT(a, at) + ")", keep.map(k => va[k]), 0, { yAxisID: "y" })];
      const scales = { x: { title: { display: true, text: "Mes" }, ticks: { maxTicksLimit: 10, autoSkip: true } }, y: { position: "left", title: { display: true, text: same && b ? UNIT(a, at) + " / " + UNIT(b, bt) : UNIT(a, at) } } };
      if (b) { sets.push(ds(SR.S[b].n + TFN(bt) + " (" + UNIT(b, bt) + ")", keep.map(k => vb[k]), 1, { yAxisID: same ? "y" : "y1" })); if (!same) scales.y1 = { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: UNIT(b, bt) } }; }
      if (b) {
        const A = keep.map(k => va[k]), B = keep.map(k => vb[k]), c0 = E.corr(A, B), xc = E.xcorr(A, B, 12).filter(z => z.r != null);
        const best = xc.reduce((m, z) => Math.abs(z.r) > Math.abs(m.r) ? z : m, { r: 0, l: 0 });
        const lead = best.l === 0 ? "en el mismo mes" : best.l > 0 ? "cuando la serie comparada se adelanta " + best.l + (best.l > 1 ? " meses" : " mes") : "cuando la serie comparada se atrasa " + (-best.l) + (best.l < -1 ? " meses" : " mes");
        const trend = ["niv", "log", "b100", "sm12", "pm12"].includes(at) && ["niv", "log", "b100", "sm12", "pm12"].includes(bt);
        $("obsCorr").innerHTML = c0.r == null ? "" : `<p class="msg">Correlación en el mismo mes: <b>${nf(c0.r, 2)}</b> (${c0.n} meses). La correlación más fuerte es ${nf(best.r, 2)}, ${lead}.${trend ? " Con las dos series en niveles la correlación puede ser espuria por la tendencia; conviene compararlas en variaciones." : ""}</p>`;
      } else $("obsCorr").innerHTML = "";
      chart("obsChart", { type: "line", data: { labels: keep.map(k => E.lab(SR.idx[k])), datasets: sets }, options: { scales } });
      const src = [...new Set([a, b].filter(Boolean).map(k => SR.S[k].src))];
      $("obsNote").textContent = [a, b].filter(k => k && NOTAS[k]).map(k => NOTAS[k]).join(" ");
      $("obsSrc").textContent = "Fuente: " + src.map(s => s.fuente + ", serie " + s.id).join(" y ") + ", vía datos.gob.ar.";
    }
    ["obsA", "obsB", "obsFrom", "obsTo", "obsAt", "obsBt", "obsSame"].forEach(id => $(id).addEventListener("change", obsDraw));
    return { OBS, UNIT, TFN, obsTiles, obsDraw };
  };

  /* ======================================================================================================================
     carryDeuda · carry trade, deuda y expectativas · antes app2.js (OBSERVATORIO: carry trade y deuda)
     ====================================================================================================================== */
  ETAPAS.carryDeuda = function (c) {
    const { $, A, E, MON, PAL, SR, chart, ds, lastOf, nf, outs, sg, sub, tile, val } = c;
    $("caFrom").innerHTML = $("caTo").innerHTML = MON.map(t => `<option value="${t}">${E.lab(t)}</option>`).join("");
    $("caFrom").value = MON.includes(E.mi("2017-01")) ? E.mi("2017-01") : MON[0];  // v33: la lista empieza en feb 2017 (el carry necesita el mes anterior); antes quedaba vacío
    // v49: esta asignación había quedado adentro del comentario de arriba y nunca corría, así que «hasta» quedaba en feb 2017 y el
    // carry mostraba «Pocos meses con datos» sin gráficos. Ahora arranca en el último mes con datos (o en el último de la lista).
    $("caTo").value = String(Math.max(E.mi("2026-09"), E.finDatos(SR, [$("caFx").value || "tc", "infm"])));
    if (!$("caTo").value) $("caTo").value = String(MON[MON.length - 1]);
    function carRun() {
      outs([["caRs", 2]]);
      const fx = $("caFx").value, lv = SR.S[fx].v, dep = lv.map((v, k) => k && v != null && lv[k - 1] != null ? (v / lv[k - 1] - 1) * 100 : null);
      const f = +$("caFrom").value, t = +$("caTo").value, ks = SR.idx.map((x, k) => x >= f && x <= t ? k : -1).filter(k => k >= 0);
      const rate = ks.map(k => SR.S.badlar.v[k]), dd = ks.map(k => dep[k]), c = E.carry(rate, dd, val("caRs")), ok = c.map((z, i) => z ? i : -1).filter(i => i >= 0);
      if (ok.length < 6) { $("caTiles").innerHTML = '<p class="msg warn">Pocos meses con datos en ese período.</p>'; return; }
      let idx = 100; const cum = c.map(z => { if (z) idx *= 1 + z.ret / 100; return z ? idx : null; });
      const rets = ok.map(i => c[i].ret), n = rets.length, ann = (Math.pow(idx / 100, 12 / n) - 1) * 100, worst = Math.min(...rets), pos = rets.filter(v => v > 0).length / n;
      const labs = ks.slice(0, -1).map(k => E.lab(SR.idx[k + 1]));
      $("caTiles").innerHTML = [tile("Carry teórico bruto acumulado, en dólares", sg(idx - 100, 1) + "%", n + " meses, antes de impuestos y costos", true), tile("Rendimiento anualizado", sg(ann, 1) + "%", "Contra " + nf(val("caRs"), 2) + "% de referencia en dólares"), tile("Meses con ganancia en dólares", nf(pos * 100, 0) + "%", ""), tile("Peor mes", sg(worst, 1) + "%", labs[ok[rets.indexOf(worst)]] || "")].join("");
      chart("caC1", { type: "bar", data: { labels: labs, datasets: [{ label: "Carry teórico bruto en dólares", data: c.map(z => z ? z.ret : null), backgroundColor: c.map(z => z && z.ret < 0 ? PAL[3] : PAL[0]) }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "% mensual" } } } } });
      chart("caC2", { type: "line", data: { labels: labs, datasets: [ds("Pesos a BADLAR, en dólares", cum, 0), ds("Referencia en dólares", labs.map((_, i) => 100 * Math.pow(1 + val("caRs") / 100, (i + 1) / 12)), 3, { borderDash: [5, 4] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "índice, inicio = 100" } } } } });
      const usK = k => SR.S.usinf && SR.S.usinf.v[k] != null ? SR.S.usinf.v[k] : 3, tcy = SR.S.tc.v.map((v, k) => k > 11 && v && SR.S.tc.v[k - 12] ? (v / SR.S.tc.v[k - 12] - 1) * 100 : null);
      const L3 = ks.map(k => E.lab(SR.idx[k])), nom = ks.map(k => tcy[k]), dif = ks.map(k => SR.S.infa.v[k] == null ? null : ((1 + SR.S.infa.v[k] / 100) / (1 + usK(k) / 100) - 1) * 100), real = ks.map((k, i) => nom[i] == null || dif[i] == null ? null : ((1 + nom[i] / 100) / (1 + dif[i] / 100) - 1) * 100);
      chart("caC3", { type: "line", data: { labels: L3, datasets: [ds("Tipo de cambio real", real, 0), ds("Depreciación nominal", nom, 3, { borderDash: [5, 4] }), ds("Diferencial de inflación", dif, 1, { borderDash: [2, 3] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: "% interanual" } } } } });
      $("caMsg").innerHTML = `<p class="msg">Si la paridad descubierta de tasas se cumpliera, el rendimiento en dólares de quedarse en pesos sería en promedio igual a la tasa en dólares. Los períodos largos de ganancia son la "bicicleta financiera" y suelen terminar con un salto del tipo de cambio que se lleva buena parte de lo acumulado. La tasa en pesos usa la BADLAR de depósitos a 30 días y no descuenta impuestos ni costos. El tipo de cambio real usa la inflación interanual efectiva de Estados Unidos (IPC del BLS); antes de diciembre de 2017 se supone 3% anual.</p>`;
    }
    ["caFx", "caFrom", "caTo"].forEach(id => $(id).addEventListener("change", carRun)); $("caRs").addEventListener("input", carRun);
    function debtRun() {
      outs([["dbD", 1], ["dbS", 2], ["dbR", 2], ["dbRs", 2], ["dbG", 2], ["dbPb", 2], ["dbE", 1], ["dbF", 1], ["dbSg", 2], ["dbSr", 2], ["dbSe", 0], ["dbSp", 1]]);
      const o = { d0: val("dbD"), s: val("dbS"), r: val("dbR"), rstar: val("dbRs"), g: val("dbG"), pb: val("dbPb"), dep: val("dbE"), sfa: val("dbF"), H: 10, sd: { g: val("dbSg"), r: val("dbSr"), dep: val("dbSe"), pb: val("dbSp") }, reps: 2000 };
      const r = E.debt(o), L = r.base.map((_, t) => String(2026 + t));
      $("dbTiles").innerHTML = [tile("Deuda en 2036, escenario base", nf(r.base[10], 1) + "%", "Desde " + nf(o.d0, 1) + "% del PIB", true), tile("Superávit primario que estabiliza la deuda", nf(r.pbStar, 2) + "% del PIB", "Con un resultado primario de " + nf(o.pb, 2) + "%"), tile("Tasa efectiva contra crecimiento", nf(r.reff, 2) + "% / " + nf(o.g, 2) + "%", "r − g = " + sg(r.reff - o.g, 2) + " pp"), tile("Probabilidad de terminar más endeudado", nf(r.pAbove(o.d0) * 100, 0) + "%", "Deuda en 2036 mayor que la actual")].join("");
      const band = (lo, hi, a) => [ds("lo", lo, 0, { borderWidth: 0, pointRadius: 0 }), ds("hi", hi, 0, { borderWidth: 0, pointRadius: 0, fill: "-1", backgroundColor: `rgba(45,121,192,${a})` })];
      chart("dbC", { type: "line", data: { labels: L, datasets: [...band(r.p05, r.p95, 0.12), ...band(r.p10, r.p90, 0.18), ...band(r.p25, r.p75, 0.26), ds("Escenario base", r.base, 1, { borderWidth: 3 })] }, options: { plugins: { legend: { labels: { filter: i => i.text === "Escenario base" } } }, scales: { x: { title: { display: true, text: "Año" } }, y: { title: { display: true, text: "% del PIB" } } } } });
      $("dbMsg").innerHTML = `<p class="msg">La deuda baja cuando el resultado primario supera al estabilizador. Con ${nf(o.s * 100, 0)}% en moneda extranjera, una depreciación real aumenta la deuda medida en pesos: es el canal que explica los saltos de 2018 y 2019. El abanico solo refleja los shocks supuestos y no incluye reestructuraciones ni cambios de régimen.</p>`;
    }
    document.querySelectorAll("#obsDeu input").forEach(i => i.addEventListener("input", debtRun));
    function expRun2() {
      const H = +$("exH").value, S = SR.S, idx = SR.idx;
      const ks = idx.map((_, k) => k).filter(k => idx[k] >= E.mi("2017-01"));
      const L = ks.map(k => E.lab(idx[k]));
      let expv, real, err, tit, sub;
      if (H === 12) { expv = ks.map(k => S.rem12.v[k]); real = ks.map(k => S.infa.v[k + 12] ?? null); err = ks.map(k => S.rem12err.v[k]); tit = "Inflación esperada para los próximos 12 meses y la que efectivamente ocurrió"; sub = "Cada punto se ubica en el mes de la encuesta. La línea efectiva es la inflación interanual 12 meses después, por eso termina antes."; }
      else { expv = ks.map(k => S.reme.v[k]); real = ks.map(k => S.infm.v[k]); err = ks.map(k => S.remerr.v[k]); tit = "Inflación esperada para cada mes y la efectiva"; sub = "La esperada es la que el REM del mes anterior proyectaba para ese mes."; }
      $("exT1").textContent = tit; $("exS1").textContent = sub;
      const dsets = [ds("Esperada (REM)", expv, 0, { tension: 0.2 }), ds("Efectiva", real, 1, { tension: 0.2 })];
      chart("exC1", { type: "line", data: { labels: L, datasets: dsets }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: H === 12 ? "% en 12 meses" : "% mensual" } } } } });
      chart("exC2", { type: "bar", data: { labels: L, datasets: [{ label: "Error", data: err, backgroundColor: err.map(v => v > 0 ? PAL[1] : PAL[0]) }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "puntos porcentuales" } } } } });
      const stat = (a, b) => { const e = ks.map((k, i) => idx[k] >= E.mi(a) && idx[k] <= E.mi(b) ? err[i] : null).filter(v => v != null); if (!e.length) return null; return { n: e.length, me: e.reduce((x, y) => x + y, 0) / e.length, mae: e.reduce((x, y) => x + Math.abs(y), 0) / e.length, sh: e.filter(v => v > 0).length / e.length }; };
      const P = [["2017 a 2019", "2017-01", "2019-12"], ["2020 a 2023", "2020-01", "2023-12"], ["2024 en adelante", "2024-01", null], ["Todo el período", "2017-01", null]].map(([n, a, b]) => [n, a, b || ((t => Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"))(SR.idx[SR.idx.length - 1]))]);
      $("exTab2").tBodies[0].innerHTML = P.map(([n, a, b]) => { const z = stat(a, b); return z ? `<tr><td>${n}</td><td>${z.n}</td><td>${sg(z.me, 2)}</td><td>${nf(z.mae, 2)}</td><td>${nf(z.sh * 100, 0)}%</td></tr>` : ""; }).join("");
      const all = stat("2017-01", "2026-12"), rec = stat(H === 12 ? "2024-01" : "2025-11", "2026-12");
      const kE = lastOf(H === 12 ? "rem12" : "remm1");
      $("exTiles2").innerHTML = [tile(H === 12 ? "Último REM a 12 meses" : "Último REM para el mes siguiente", nf(S[H === 12 ? "rem12" : "remm1"].v[kE], 1) + "%", "Encuesta de " + E.lab(idx[kE]), true), tile("Error medio", sg(all.me, 2) + " pp", all.n + " meses desde 2017"), tile("Meses con inflación mayor a la esperada", nf(all.sh * 100, 0) + "%", "La inflación superó lo esperado"), tile("Últimos 12 meses", sg(rec.me, 2) + " pp", "Error medio desde " + E.lab(E.mi("2025-11")))].join("");
      $("exMsg2").innerHTML = `<p class="msg">${H === 12 ? "A 12 meses, el REM subestimó la inflación de forma sistemática en los episodios de aceleración (2018, 2019, 2022 y 2023) y la sobreestimó durante la desinflación de 2024, porque las expectativas se mueven más lento que la inflación." : "Un error medio distinto de cero indica sesgo: si las expectativas fueran racionales, las sorpresas deberían promediar cero y no ser predecibles. Probalo en Econometría con la especificación \"Sorpresas inflacionarias y tipo de cambio\"."} Hasta diciembre de 2025 los datos son la serie oficial publicada en datos.gob.ar; los meses de 2026 se tomaron de los informes mensuales del REM, porque esa serie todavía no está actualizada. La mediana a 24 meses y la de inflación núcleo llegan hasta diciembre de 2025.</p>`;
    }
    $("exH").addEventListener("change", expRun2);
    let obsCur = "coy";
    const OBR = { ser: () => { A.obsTiles(); A.obsDraw(); }, car: carRun, deu: debtRun, exp: expRun2 }, OBB = { ser: "obsSer", car: "obsCar", deu: "obsDeu", exp: "obsExp" };
    sub("obsSub", OBB, OBR, () => obsCur, v => obsCur = v);
    A.MODS.observatorio = () => { if (OBR[obsCur]) OBR[obsCur](); };  // al cargar con #observatorio, las vistas de módulos posteriores todavía no se registraron
    A.OBR = OBR; A.OBB = OBB;
  };

  /* ======================================================================================================================
     fiscal · fiscal y monetario, PIB y PIB per cápita, provincias · antes app3.js (OBSERVATORIO)
     ====================================================================================================================== */
  ETAPAS.fiscal = function (c) {
    const { $, A, E, PAL, SR, chart, ds, esc, lastK, ma3, nf, qLab, qNext, sg, tile } = c;
    function fmRun() {
      const S = SR.S, k0 = SR.idx.indexOf(E.mi("2017-12")), ks = SR.idx.map((_, k) => k).filter(k => k >= k0), L = ks.map(k => E.lab(SR.idx[k]));
      const g = (key, kk) => S[key].v[kk], kp = lastK("rprim12"), km = lastK("m2pr"), kd = lastK("depuusd");
      const estQ = Object.values(E.PIB_INFO || {}).map(z => z.q);
      $("fmN1").textContent = "Base caja. Un punto por trimestre: la suma de los 12 meses que terminan en el cierre del trimestre, dividida por el PIB de esos mismos 4 trimestres. Los intereses son la diferencia entre ambos resultados." + (estQ.length ? " PIB estimado en: " + estQ.join(", ") + "." : "");
      const kpp = lastK("rprimp"), est = E.PIB_EST[kpp];
      $("fmTiles").innerHTML = [tile("Resultado primario, últimos 12 meses", sg(g("rprimp", kpp), 2) + "% del PIB", nf(g("rprim12", kp), 0) + " miles de millones de $ de " + E.lab(SR.idx[lastK("ipc")]) + (est ? " · PIB estimado" : ""), true), tile("Resultado financiero, últimos 12 meses", sg(g("rfinp", kpp), 2) + "% del PIB", "Intereses: " + nf(g("intp", kpp), 2) + "% del PIB"),
        tile("Recaudación total de ARCA", nf(g("recp", kpp), 1) + "% del PIB", "Últimos 12 meses, a " + E.lab(SR.idx[kpp])), tile("M2 privado descontada la inflación", sg(g("m2pr", km), 1) + "%", "Interanual, " + E.lab(SR.idx[km])), tile("Préstamos en pesos descontada la inflación", sg(g("prestr", km), 1) + "%", "Interanual"), tile("Depósitos privados en dólares", "US$ " + nf(g("depuusd", kd) / 1000, 1) + " mil millones", E.lab(SR.idx[kd]))].join("");
      const c1 = (k) => ks.map(kk => S[k].v[kk]);
      chart("fmC1", { type: "line", data: { labels: L, datasets: [ds("Resultado primario", c1("rprimp"), 0), ds("Resultado financiero", c1("rfinp"), 1), ds("Intereses", c1("intp"), 3, { borderDash: [5, 4] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "% del PIB" } } } } });
      chart("fmC5", { type: "line", data: { labels: L, datasets: [ds("IVA", c1("ivap"), 0), ds("Ganancias", c1("ganp"), 1), ds("Derechos de exportación", c1("dexp"), 2), ds("Seguridad social", c1("aporp"), 3), ds("Total ARCA (eje derecho)", c1("recp"), 7, { yAxisID: "y1", borderColor: "#5b6573", backgroundColor: "#5b6573", borderDash: [5, 4] })] }, options: { scales: { x: { ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "% del PIB" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "% del PIB, total" } } } } });
      chart("fmC2", { type: "line", data: { labels: L, datasets: [["IVA", "ivar", 0], ["Ganancias", "ganr", 1], ["Derechos de exportación", "dexr", 2], ["Seguridad social", "aporr", 3]].map(([n, k, c]) => ds(n, ma3(S[k].v).filter((_, i) => i >= k0), c)) }, options: { scales: { x: { ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "% interanual real" } } } } });
      chart("fmC3", { type: "line", data: { labels: L, datasets: [ds("M2 privado", c1("m2pi"), 0), ds("Depósitos en pesos", c1("deppi"), 2), ds("Préstamos en pesos", c1("presti"), 1)] }, options: { scales: { x: { ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "índice ene-17 = 100" } } } } });
      chart("fmC4", { type: "line", data: { labels: L, datasets: [ds("Depósitos privados en dólares", c1("depuusd"), 4, { fill: true, backgroundColor: "rgba(45,121,192,.12)" })] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 9 } }, y: { title: { display: true, text: "US$ millones" } } } } });
      $("fmMsg").innerHTML = `<p class="msg">Todo está en términos reales: los montos fiscales se llevan a pesos de ${E.lab(SR.idx[lastK("ipc")])} y los agregados se deflactan con el IPC. Los derechos de exportación son muy volátiles por el calendario de la cosecha y los cambios de alícuotas; los diciembres concentran pagos de aguinaldo y caen fuerte en el resultado mensual, por eso se muestra el acumulado de 12 meses. Las series también están disponibles en la pestaña Series y como variables de las regresiones.</p>`;
    }

    /* ================= OBSERVATORIO: PIB Y PIB PER CÁPITA ================= */
    function pibRun() {
      const S = SR.S, k0 = SR.idx.indexOf(E.mi("2017-12")), ks = SR.idx.map((_, k) => k).filter(k => k >= k0 && (SR.idx[k] % 3) === 2), L = ks.map(k => E.qlab ? E.qlab(SR.idx[k]) : (Math.floor((SR.idx[k] % 12) / 3) + 1) + "T" + Math.floor(SR.idx[k] / 12));
      const g = (key, k) => S[key].v[k], kL = ks.filter(k => g("pibusd", k) != null).pop(), kO = ks.filter(k => !E.PIB_EST[k] && g("pib", k) != null).pop();
      const lab = k => (Math.floor((SR.idx[k] % 12) / 3) + 1) + "T" + Math.floor(SR.idx[k] / 12), estL = E.PIB_EST[kL];
      $("pbiTiles").innerHTML = [tile("PIB nominal (a precios corrientes), últimos 4 trimestres", "$" + nf(g("pib", kO), 0) + " billones", "Valor en pesos de lo producido, a los precios de cada trimestre. Hasta el " + lab(kO) + " (último dato oficial)", true), tile("PIB en dólares, últimos 4 trimestres", "US$ " + nf(g("pibusd", kL), 0) + " mil millones", "El PIB nominal al dólar mayorista promedio de cada trimestre. Hasta el " + lab(kL) + (estL ? " (estimado)" : "")), tile("PIB per cápita en dólares", "US$ " + nf(g("pibpc", kL), 0), "PIB en dólares dividido por la población. En pesos: $" + nf(g("pibpcp", kL), 0) + " mil por habitante"), tile("Crecimiento económico (PIB real), " + lab(kO), `<span class="vv${(g("pibra", kO) || 0) > 0 ? " bueno" : (g("pibra", kO) || 0) < 0 ? " malo" : ""}">${sg(g("pibra", kO), 1)}%</span>`, "Variación interanual del PIB a precios constantes de 2004: cuánto más o menos se produjo frente al mismo trimestre del año anterior")].join("");
      chart("pbiC1", { type: "bar", data: { labels: L, datasets: [{ type: "line", label: "PIB per cápita (US$, eje derecho)", data: ks.map(k => g("pibpc", k)), borderColor: PAL[1], backgroundColor: PAL[1], yAxisID: "y1", pointRadius: 2, borderWidth: 2 }, { label: "PIB (US$ miles de millones)", data: ks.map(k => g("pibusd", k)), backgroundColor: ks.map(k => E.PIB_EST[k] ? "rgba(45,121,192,.3)" : "rgba(45,121,192,.7)") }] }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "US$ miles de millones" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "US$ por habitante" } } } } });
      chart("pbiC2", { type: "bar", data: { labels: L, datasets: [{ type: "line", label: "PIB per cápita real (índice, eje derecho)", data: ks.map(k => g("pibpcr", k)), borderColor: PAL[0], backgroundColor: PAL[0], yAxisID: "y1", pointRadius: 2, borderWidth: 2 }, { label: "Crecimiento real interanual (%)", data: ks.map(k => g("pibra", k)), backgroundColor: ks.map(k => (g("pibra", k) || 0) < 0 ? PAL[1] : "rgba(42,157,143,.7)") }] }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "% interanual" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "1T2017 = 100" } } } } });
      // Año cerrado: diciembre (4 trimestres del año calendario). Año en curso: últimos 4 trimestres disponibles, rotulados como tales.
      const rows = [], kLast = ks.filter(k => g("pib", k) != null).pop();
      for (let y = 2017; y <= Math.floor(SR.idx[kLast] / 12); y++) {
        let kk = SR.idx.indexOf(E.mi(y + "-12")), partial = false; if (kk < 0 || g("pib", kk) == null) { kk = kLast; partial = true; if (Math.floor(SR.idx[kk] / 12) !== y) continue; }
        const kPrev = SR.idx.indexOf(SR.idx[kk] - 12);
        const real = kPrev >= 0 && S.pibpcr.v[kPrev] ? ((S.pibpcr.v[kk] * E.PIB_POP(SR.idx[kk])) / (S.pibpcr.v[kPrev] * E.PIB_POP(SR.idx[kPrev])) - 1) * 100 : null;
        const nm = partial ? `${y}: 4 trimestres hasta el ${lab(kk)}${E.PIB_EST[kk] ? ", estimado" : ""}` : String(y);
        rows.push(`<tr><td>${nm}</td><td>${nf(g("pib", kk), 1)}</td><td>${nf(g("pibusd", kk), 1)}</td><td>${nf(g("pibpc", kk), 0)}</td><td>${nf(g("pibpcp", kk), 0)}</td><td>${real != null ? sg(real, 1) : "–"}</td><td>${nf(E.PIB_POP(SR.idx[kk]) / 1e6, 2)}</td></tr>`); }
      $("pbiTab").tBodies[0].innerHTML = rows.reverse().join("");
      // v33: la nota del trimestre estimado aparece solo si ese trimestre está en la tabla, y con el año que corresponde
      const inf = (estL ? Object.values(E.PIB_INFO || {}).filter(z => z.q === lab(kL)) : []).map(z => `El ${z.q} es estimado: se aplica al mismo trimestre de ${+String(z.q).slice(-4) - 1} la variación interanual del IPC (meses usados: ${z.ipc.join(", ")}) y del EMAE (${z.emae.join(", ")}), comparando siempre los mismos meses de cada año.${z.partial ? ` Falta algún mes del trimestre; si el EMAE faltante quedara igual al último disponible, el PIB estimado cambiaría ${sg(z.sens, 2)}%.` : ""}`).join(" ");
      $("pbiMsg").innerHTML = `<p class="msg">INDEC publica el PIB de cada trimestre en valores anualizados. Cada dato trimestral se ubica en el mes de cierre de su trimestre, sin repetirse en los otros meses, y el PIB de un año es el promedio de sus 4 trimestres. El último dato oficial es el ${lab(kO)}. La tarjeta compara ese trimestre con el mismo del año anterior; la tabla compara el promedio de 4 trimestres con el de los 4 anteriores. ${inf} El PIB en dólares usa el tipo de cambio mayorista oficial promedio de cada trimestre, que en los años de cepo (2019-2023) sobreestima el valor a tipo de cambio libre. La población sale de las proyecciones del INDEC 2010-2040 (anteriores al Censo 2022); las proyecciones basadas en el censo darían una población menor y un PIB per cápita algo más alto.</p>`;
    }

    /* ================= OBSERVATORIO: PROVINCIAS ================= */
    const PV = window.ECO_PROV, PN = Object.keys(PV.v), NQ = PV.v[PN[0]].length, PQ = Array.from({ length: NQ }, (_, i) => qNext(PV.q0, i));
    const TOT = PQ.map((_, i) => PN.reduce((s, p) => s + PV.v[p][i], 0));
    $("pvSel").innerHTML = PN.map(p => `<label><input type="checkbox" value="${esc(p)}" ${["CABA", "Buenos Aires", "Córdoba", "Neuquén", "Santa Cruz", "Catamarca"].includes(p) ? "checked" : ""}>${esc(p)}</label>`).join("");
    function pvRun() {
      const b = $("pvBase").value, iL = NQ - 1, iB = b === "yoy" ? iL - 4 : PQ.indexOf(b);
      const ch = p => (PV.v[p][iL] / PV.v[p][iB] - 1) * 100, rows = PN.map(p => ({ p, c: ch(p), n: PV.v[p][iL] })).sort((a, z) => z.c - a.c);
      const tot = (TOT[iL] / TOT[iB] - 1) * 100, up = rows.filter(r => r.c > 0).length;
      $("pvT1").textContent = `Variación del empleo registrado privado, ${qLab(PQ[iL])} contra ${qLab(PQ[iB])}`;
      $("pvTiles").innerHTML = [tile("Total de las 24 jurisdicciones", sg(tot, 1) + "%", nf(TOT[iL], 0) + " mil asalariados en " + qLab(PQ[iL]) + " (promedio del trimestre, sin estacionalidad)", true), tile("Provincias donde creció el empleo", up + " de 24", "Contra " + qLab(PQ[iB])), tile("La que más creció", esc(rows[0].p), sg(rows[0].c, 1) + "%"), tile("La que más cayó", esc(rows[23].p), sg(rows[23].c, 1) + "%")].join("");
      chart("pvC1", { type: "bar", data: { labels: rows.map(r => r.p), datasets: [{ label: "Variación %", data: rows.map(r => r.c), backgroundColor: rows.map(r => r.c >= 0 ? PAL[0] : PAL[3]) }] }, options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "%" } }, y: { ticks: { autoSkip: false } } } } });
      const sel = [...$("pvSel").querySelectorAll("input:checked")].map(i => i.value);
      chart("pvC2", { type: "line", data: { labels: PQ.map(qLab), datasets: sel.map((p, j) => ds(p, PV.v[p].map(v => v / PV.v[p][0] * 100), j)).concat([ds("Total", TOT.map(v => v / TOT[0] * 100), 7, { borderDash: [5, 4], borderColor: "#5b6573", backgroundColor: "#5b6573" })]) }, options: { scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: "1T2016 = 100" } } } } });
      // v33: el comentario se arma con los datos (antes era un texto fijo que iba a quedar viejo)
      const larga = PN.map(p => ({ p, c: (PV.v[p][iL] / PV.v[p][0] - 1) * 100 })).sort((a, z) => z.c - a.c)[0];
      $("pvMsg").innerHTML = `<p class="msg">Desde el ${qLab(PQ[0])}, la provincia donde más creció el empleo privado registrado es ${esc(larga.p)} (${sg(larga.c, 1)}%); el total de las 24 jurisdicciones varió ${sg((TOT[iL] / TOT[0] - 1) * 100, 1)}%. La serie cubre solo asalariados privados registrados: no incluye empleo público, monotributistas ni informales, que en el norte del país pesan mucho más. Para la informalidad por región, ver Microdatos.</p>`;
    }
    $("pvBase").addEventListener("change", pvRun); $("pvSel").addEventListener("change", pvRun);

    let obsCur2 = null;
    Object.assign(A.OBR, { pib: pibRun, fm: fmRun, prov: pvRun }); Object.assign(A.OBB, { pib: "obsPib", fm: "obsFm", prov: "obsProv" });
  };

  /* ======================================================================================================================
     resumen · tablero de coyuntura (Resumen) y coordinación con otros módulos · antes app5.js (OBSERVATORIO: tablero de coyuntura)
     ====================================================================================================================== */
  ETAPAS.resumen = function (c) {
    const { $, A, E, NOW, PAL, S, SR, XL, chart, ds, esc, hoy, idx, labT, last, nf, prevObs, sg, since, tile } = c;
    // [clave, nombre, formato, tipo de variación, meses de rezago habitual de publicación]
    // Tipos: "lvl" variación % contra el dato anterior; "pp" diferencia en puntos; "pb" diferencia en puntos básicos.
    const COY = [
      ["Cambiario", [["tc", "Dólar mayorista (promedio mensual)", "$0", "lvl", 1], ["bandsup", "Techo de la banda cambiaria", "$0", "lvl", 1], ["bandinf", "Piso de la banda cambiaria", "$0", "lvl", 1], ["bandpos", "Ubicación del mayorista en la banda", "%0", "pp", 1], ["ccl", "Dólar contado con liquidación", "$0", "lvl", 1], ["mep", "Dólar MEP", "$0", "lvl", 1], ["blue", "Dólar blue", "$0", "lvl", 1], ["brccl", "Brecha con el contado con liquidación", "%1", "pp", 1], ["tcr", "Tipo de cambio real (ene 2017 = 100)", "1", "lvl", 2]]],
      ["Precios", [["infm", "Inflación mensual", "%1", "pp", 2], ["infnuc", "Inflación núcleo, mensual", "%1", "pp", 2], ["infreg", "Inflación de regulados, mensual", "%1", "pp", 2], ["infest", "Inflación de estacionales, mensual", "%1", "pp", 2], ["infa", "Inflación interanual", "%1", "pp", 2], ["rem12", "Inflación esperada a 12 meses (REM)", "%1", "pp", 1]]],
      ["Tasas y mercado", [["badlar", "Tasa BADLAR de bancos privados (TNA)", "%2", "pp", 1], ["pf30", "Tasa de plazo fijo de 30 a 59 días (TNA)", "%2", "pp", 1], ["trealx", "Tasa real ex ante (BADLAR menos REM)", "%1", "pp", 1], ["tpm", "Tasa de política monetaria del BCRA", "%2", "pp", null], ["embi", "Riesgo país", "pb", "pb", 1], ["fed", "Tasa de la Reserva Federal", "%2", "pp", 1], ["usinf", "Inflación de EE. UU., interanual", "%1", "pp", 1]]],
      ["Actividad y empleo", [["emaea", "Actividad (EMAE), variación interanual", "%1", "pp", 3], ["ipia", "Industria (IPI), variación interanual", "%1", "pp", 2], ["isaca", "Construcción (ISAC), variación interanual", "%1", "pp", 2], ["pibra", "PIB real, variación interanual", "%1", "pp", 6], ["desoc", "Desocupación", "%1", "pp", 5], ["sipaa", "Empleo registrado, variación interanual", "%1", "pp", 4]]],
      ["Ingresos", [["salra", "Salario real registrado, variación interanual", "%1", "pp", 3], ["smvm", "Salario mínimo, vital y móvil", "$0", "lvl", 1], ["smvmr", "Salario mínimo real (ene 2017 = 100)", "1", "lvl", 2], ["smvmusd", "Salario mínimo en dólares", "US$0", "lvl", 1], ["hminr", "Haber mínimo jubilatorio real (ene 2017 = 100)", "1", "lvl", 2]]],
      ["Fiscal, monetario y externo", [["rprimp", "Resultado primario, 12 meses, % del PIB", "%2", "pp", 3], ["rfinp", "Resultado financiero, 12 meses, % del PIB", "%2", "pp", 3], ["res", "Reservas internacionales brutas", "US$M", "lvl", 1], ["basera", "Base monetaria real, variación interanual", "%1", "pp", 2], ["saldo", "Saldo comercial", "US$M", "dif", 2], ["iti", "Términos del intercambio (2004 = 100)", "1", "lvl", 6], ["pibpc", "PIB per cápita en dólares", "US$0", "lvl", 6]]]
    ];
    const fmtV = (f, v) => {
      if (v == null) return "–";
      if (f === "pb") return nf(v, 0) + " pb";
      if (f === "US$M") return "US$" + nf(v, 0) + " M";
      const m = f.match(/^(\$|%|US\$)?(\d)$/); const d = m ? +m[2] : 1, pre = m && m[1];
      return pre === "$" ? "$" + nf(v, d) : pre === "US$" ? "US$" + nf(v, d) : pre === "%" ? nf(v, d) + "%" : nf(v, d);
    };
    const varTxt = (kind, a, b) => a == null || b == null ? "–" : kind === "lvl" ? sg((a / b - 1) * 100, 1) + "%" : kind === "pb" ? sg(a - b, 0) + " pb" : kind === "dif" ? sg(a - b, 0) : sg(a - b, kind === "pp" ? 2 : 1) + " pp";
    const spark = (k, L) => {
      const v = S[k].v, pts = []; for (let i = L.i; i >= 0 && pts.length < 24; i--) if (v[i] != null) pts.unshift(v[i]);
      if (pts.length < 3) return "";
      const lo = Math.min(...pts), hi = Math.max(...pts), w = 96, h = 24, sx = w / (pts.length - 1), sy = hi > lo ? (h - 4) / (hi - lo) : 0;
      return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${PAL[0]}" stroke-width="1.6" points="${pts.map((y, j) => (j * sx).toFixed(1) + "," + (h - 2 - (y - lo) * sy).toFixed(1)).join(" ")}"/></svg>`;
    };
    const estado = (k, L, lag) => {
      if (lag == null) return { t: "Discontinuada", c: "mute" };
      const mc = (((window.ECO_CAT || {}).series || {})[(S[k] && S[k].raw) || k]) || {};
      const ev = E.estadoSerie(mc, L.t - (S[k].f === "T" ? 2 : 0), S[k].f, NOW, lag);
      if (ev.indicador === "indicador discontinuado") return { t: "Indicador discontinuado", c: "mute" };
      if (ev.conector === "falla temporal") return { t: "Falló la última consulta a la fuente", c: "dn", d: 99 };
      if ((ev.conector === "canal discontinuado" || ev.conector === "sin conector") && ev.frescura === "demorada") return { t: "Demorada: sin canal de descarga activo", c: "dn", d: 99 };
      const per = S[k].f === "T" ? 3 : 1, dem = Math.max(0, NOW - L.t - lag - (per - 1));
      return dem <= 0 ? { t: "Al día", c: "up", d: 0 } : dem <= 2 ? { t: "Demora de " + dem + (dem > 1 ? " meses" : " mes"), c: "", d: dem } : { t: "Desactualizada (" + dem + " meses)", c: "dn", d: dem };
    };
    // v34.3: en la tarjeta del tipo de cambio real la cifra grande es la variación en un año (el valor del índice dice poco a quien no
    // es especialista); la variación mensual y el índice van en el texto. Sin color: un peso más caro o más barato no es bueno ni malo en sí.
    E.textoTcr = L => {
      const a = S.itcrm.v[L.i - 12], m = S.itcrm.v[L.i - 1]; if (!a) return null;
      const vy = (L.v / a - 1) * 100, vm = m ? (L.v / m - 1) * 100 : null;
      return { l: "Tipo de cambio real multilateral, variación en un año a " + E.lab(L.t), v: sg(vy, 1) + "%",
        d: (vm != null ? "Frente a " + E.lab(SR.idx[L.i - 1]) + ": " + sg(vm, 1) + "%. " : "") + "Una caída indica que el peso se encareció frente a los países con los que se comercia; una suba, que se abarató. Índice: " + nf(L.v, 1) + " (17/12/2015 = 100)" };
    };
    function coyRun() {
      const tc = last("tc"), bp = last("bandpos"), im = last("infm"), inu = last("infnuc"), ia = last("infa"), r12 = last("rem12"), bd = last("badlar"), tr = last("trealx"), em = last("embi"), rs = last("res"), ea = last("emaea"), de = last("desoc"), sr = last("salra"), rp = last("rprimp"), rf = last("rfinp");
      const D = E.DEUDA;
      // Las comparaciones de IPC usan el mismo mes que el nivel general.
      const ipcComparacion = (k, nombre) => {
        const v = S[k]?.v[im.i];
        if (v != null && Number.isFinite(v)) return nombre + " " + nf(v) + "%";
        const anterior = last(k);
        return nombre + " sin dato para " + E.lab(im.t) + (anterior ? " (último: " + E.lab(anterior.t) + ")" : "");
      };
      // v27 (UX-28 y UX-48): ocho indicadores esenciales, cifra con su formato, período y una línea de lectura
      // v34: el Panorama muestra ocho indicadores de la economía (la cotización del día ya está en la franja de arriba, así que sale el
      // dólar mayorista mensual y la BADLAR pasa a Monetario y externo). Entran el tipo de cambio real multilateral y la pobreza.
      // Cada tarjeta suma su variación; cuando la cifra principal es en sí una variación (EMAE), también va coloreada.
      const cv = (v, pol) => v == null || !isFinite(v) || v === 0 ? "" : ((v > 0) === (pol > 0) ? " bueno" : " malo");
      const em1 = last("emaem"), tcr = last("itcrm"), POB = window.EPH_POB, nP = POB && POB.q ? POB.q.length : 0;
      const pob = nP ? { v: POB.nat[nP - 1].p, q: POB.q[nP - 1], a: nP > 4 ? POB.nat[nP - 5].p : null, qa: nP > 4 ? POB.q[nP - 5] : null } : null;
      const qTxt = q => q ? q.replace(/^(\d{4})T(\d)$/, "$2T$1") : "";
      // v34.3: el MSCI MERVAL entra al tablero (el tipo de cambio real pasa a Monetario y externo). Si todavía no hay un cierre
      // guardado, la tarjeta vuelve a ser la del tipo de cambio real para que el tablero no quede con un hueco.
      const IB = (window.ECO_MERC || {}).indicesBolsa, mvF = IB && (IB.filas || []).find(f => f.simbolo === "MMSCI" && isFinite(f.cierre));
      const mvT = mvF ? Object.assign({ fecha: IB.rueda.slice(8, 10) + "/" + IB.rueda.slice(5, 7) + "/" + IB.rueda.slice(0, 4) }, mvF) : null;
      $("coyTiles").innerHTML = [
        tile("Inflación mensual, " + E.lab(im.t), nf(im.v) + "%", (S.infm.v[im.i - 1] != null ? sg(im.v - S.infm.v[im.i - 1]) + " p.p. frente a " + E.lab(SR.idx[im.i - 1]) + ". " : "") + ipcComparacion("infa", "Interanual") + ". Esperada a 12 meses: " + nf(r12.v) + "% (REM)"),
        tile("Actividad (EMAE), " + E.lab(ea.t), `<span class="vv${cv(ea.v, 1)}">${sg(ea.v)}%</span>`, "Variación interanual, sin estacionalidad." + (em1 && em1.t === ea.t ? (Math.abs(em1.v) < 0.05 ? " Sin cambios frente al mes anterior" : " Frente al mes anterior: " + sg(em1.v) + "%") : "")),
        tile("Desocupación, " + E.labQ(de.t - 1), nf(de.v) + "%", S.desoc.v[de.i - 12] != null ? sg(de.v - S.desoc.v[de.i - 12]) + " p.p. en un año (" + nf(S.desoc.v[de.i - 12]) + "% un año antes)" : "Sin dato del año anterior"),
        pob ? tile("Pobreza, " + qTxt(pob.q), nf(pob.v) + "%", (pob.a != null ? sg(pob.v - pob.a) + " p.p. en un año. " : "") + "Personas bajo la línea de pobreza, 31 aglomerados urbanos (EPH)") : "",
        tile("Reservas brutas del BCRA (USD millones), " + E.lab(rs.t), nf(rs.v, 0), sg(rs.v - S.res.v[rs.i - 12], 0) + " millones en un año; incluyen swap, encajes y repos"),
        E.tarjetaRiesgoDiario(),
        mvT ? tile("MSCI MERVAL, cierre del " + mvT.fecha, nf(mvT.cierre, 0), (mvT.variacion != null ? sg(mvT.variacion) + "% en la rueda. " : "") + "Índice de las acciones líderes de BYMA, en pesos. Reemplazó al S&P Merval desde el 19/10/2026") :
        tcr && E.textoTcr(tcr) ? tile(E.textoTcr(tcr).l, E.textoTcr(tcr).v, E.textoTcr(tcr).d) : "",
        tile("Resultado primario (% del PIB), 12 meses a " + E.labQ(rp.t), sg(rp.v, 2) + "%", (S.rprimp.v[rp.i - 12] != null ? sg(rp.v - S.rprimp.v[rp.i - 12], 2) + " p.p. en un año. " : "") + "Resultado financiero: " + sg(rf.v, 2) + "% del PIB. Sector Público Nacional, base caja")
      ].join("");
      // v51: datos del titular del Panorama (la inflación del último mes frente al anterior); lo arma simplificar.js
      A.coyTitular = { lab: E.lab(im.t), v: im.v, prev: S.infm.v[im.i - 1], prevLab: S.infm.v[im.i - 1] != null ? E.lab(SR.idx[im.i - 1]) : "", ia: ia && ia.v };
      document.dispatchEvent(new CustomEvent("eco:coy"));
      let nAl = 0, nTot = 0;
      $("coyTab").tBodies[0].innerHTML = COY.map(([g, rows]) => `<tr><th colspan="7" style="text-align:left;padding-top:16px">${esc(g)}</th></tr>` + rows.filter(r => S[r[0]]).map(([k, n, f, kind, lag]) => {
        const L = last(k); if (!L) return ""; const P = prevObs(k, L), Y = S[k].v[L.i - 12], st = estado(k, L, lag);
        if (lag != null) { nTot++; if (st.d === 0) nAl++; }
        return `<tr><td style="text-align:left">${esc(n)}</td><td>${fmtV(f, L.v)}</td><td>${labT(k, L.t)}</td><td>${varTxt(kind, L.v, P && P.v)}</td><td>${fmtV(f, Y)}</td><td>${spark(k, L)}</td><td class="${st.c}">${st.t}</td></tr>`;
      }).join("")).join("");
      const META = window.ECO_META || {}, idD = E.dataId();
      const act = META.generado ? `La última actualización automática corrió el ${(window.ECO.horaAR && window.ECO.horaAR(META.generado)) || META.generado} (hora de Argentina).` : "Todavía no hubo una actualización automática: los datos vienen de la carga del 11 y 12/12/2026.";
      $("coyNota").innerHTML = `<span>Al día: <b>${nAl} de ${nTot} variables</b></span><span>Fecha de consulta local: <b>${hoy.toLocaleDateString("es-AR")}</b></span><span>${esc(act)}</span>`;
      $("coyNotaL").textContent = `Las variables con demora son las que el organismo publicó y todavía no se incorporaron, o que dejó de publicar en la API. Identificador de los datos: ${idD.canon || idD.id}.`;
      const lead = `El dólar mayorista promedió ARS ${nf(tc.v, 0)} en ${E.lab(tc.t)} y la inflación mensual fue ${nf(im.v)}% en ${E.lab(im.t)} (${nf(ia.v)}% interanual).`;
      $("obsLead").textContent = lead;
      E.actualizarRiesgoDiario().then(()=>{const x=E.riesgoDiarioEstado();if(x&&$("obsLead").textContent===lead)$("obsLead").textContent=lead+` Último riesgo país disponible: ${nf(x.valor,0)} puntos básicos (${x.fecha.slice(8,10)}/${x.fecha.slice(5,7)}/${x.fecha.slice(0,4)}).`;});
      const kb = since("2025-01");
      chart("coyBanda", { type: "line", data: { labels: kb.map(k => E.lab(idx[k])), datasets: [ds("Mayorista", kb.map(k => S.tc.v[k]), 0, { borderWidth: 3 }), ds("Techo de la banda", kb.map(k => S.bandsup.v[k]), 1, { borderDash: [5, 4], spanGaps: false }), ds("Piso de la banda", kb.map(k => S.bandinf.v[k]), 2, { borderDash: [5, 4], spanGaps: false }), ds("Contado con liquidación", kb.map(k => S.ccl.v[k]), 3, { borderWidth: 1.5 })] }, options: { scales: { ...XL, y: { title: { display: true, text: "$ por US$" } } } } });
      const ki = []; for (let k = Math.max(0, im.i - 23); k <= im.i; k++) ki.push(k);
      chart("coyInf", { type: "line", data: { labels: ki.map(k => E.lab(idx[k])), datasets: [ds("Nivel general", ki.map(k => S.infm.v[k]), 0, { borderWidth: 3 }), ds("Núcleo", ki.map(k => S.infnuc.v[k]), 1), ds("Regulados", ki.map(k => S.infreg.v[k]), 2), ds("Estacionales", ki.map(k => S.infest.v[k]), 3, { borderDash: [3, 3] })] }, options: { scales: { ...XL, y: { title: { display: true, text: "% mensual" } } } } });
      const kt = since("2024-01");
      chart("coyTasas", { type: "line", data: { labels: kt.map(k => E.lab(idx[k])), datasets: [ds("BADLAR", kt.map(k => S.badlar.v[k]), 0), ds("Plazo fijo 30 a 59 días", kt.map(k => S.pf30.v[k]), 1), ds("Tasa de política (hasta jun 2025)", kt.map(k => S.tpm.v[k]), 2, { spanGaps: false, borderDash: [5, 4] }), ds("Inflación esperada a 12 meses", kt.map(k => S.rem12.v[k]), 3, { borderDash: [2, 3] })] }, options: { scales: { ...XL, y: { title: { display: true, text: "% anual" } } } } });
      const kr = since("2023-01");
      chart("coyRies", { type: "line", data: { labels: kr.map(k => E.lab(idx[k])), datasets: [ds("Riesgo país (pb)", kr.map(k => S.embi.v[k]), 1, { yAxisID: "y" }), ds("Reservas (miles de millones de US$)", kr.map(k => S.res.v[k] == null ? null : S.res.v[k] / 1000), 0, { yAxisID: "y1" })] }, options: { scales: { ...XL, y: { position: "left", title: { display: true, text: "puntos básicos" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "miles de millones de US$" } } } } });
    }
    Object.assign(A.OBR, { coy: () => coyRun() }); Object.assign(A.OBB, { coy: "obsCoy" });

    /* ---------- coordinación con otros módulos ---------- */
    // Carry trade: la tasa de referencia en dólares arranca en la tasa de la Fed del último mes.
    { const f = last("fed"); if (f && $("caRs")) { $("caRs").step = "0.01"; $("caRs").value = String(Math.round(f.v * 100) / 100); $("caRs").defaultValue = $("caRs").value; const n = $("caRs").closest("label"); if (n && !$("caRsN")) n.insertAdjacentHTML("afterend", `<p class="note" id="caRsN" style="margin:0">Valor inicial: tasa de la Reserva Federal de ${E.lab(f.t)} (${nf(f.v, 2)}%), sin redondear (v52, auditoría H07). El tipo de cambio real usa la inflación efectiva de EE. UU.</p>`); } }
    // Deuda: referencia con el último dato oficial.
    { const D = E.DEUDA, el = $("dbD"); if (D && el && !$("dbDN")) el.closest("label").insertAdjacentHTML("afterend", `<p class="note" id="dbDN" style="margin:0">Último dato: deuda bruta de la Administración Central de US$${nf(D.usd / 1000, 1)} mil millones a ${E.lab(D.t)} (${D.fuente}), cerca de ${nf(D.pct, 0)}% del PIB de los últimos 4 trimestres en dólares. La deuda consolidada del Tesoro y el BCRA, que descuenta la que está en manos del sector público, era ${nf(D.cons, 1)}% del PIB.</p>`); }
    return { coyRun };
  };

  /* ======================================================================================================================
     temas · Coyuntura por temas: Actividad, Precios y expectativas, Fiscal, Monetario y externo, Regiones · antes app16.js (sección 4)
     ====================================================================================================================== */
  ETAPAS.temas = function (c) {
    const { $, A, E, SR, nf } = c;
    /* ---------- 4. Coyuntura por temas (UX-31): Panorama, Explorador, Actividad e ingresos, Precios y expectativas, Fiscal,
       Monetario y externo, Economía regional. El PIB nominal, real y por habitante vive en Actividad e ingresos. ---------- */
    (() => {
      const os = $("obsSub"), b = v => os.querySelector(`button[data-v="${v}"]`), S = SR.S, idx = SR.idx;
      const nuevo = (v, t) => { const x = document.createElement("button"); x.dataset.v = v; x.setAttribute("aria-pressed", "false"); x.textContent = t; return x; };
      const ROT = { coy: "Panorama", cat: "Explorador", exp: "Precios y expectativas", fm: "Fiscal", prov: "Economía regional" };
      for (const [v, t] of Object.entries(ROT)) if (b(v)) b(v).textContent = t;
      const orden = ["coy", "cat", "act", "exp", "fm", "mon", "prov"], extra = { act: nuevo("act", "Actividad e ingresos"), mon: nuevo("mon", "Monetario y externo") };
      const bs = orden.map(v => b(v) || extra[v]).filter(Boolean), resto = [...os.querySelectorAll("button[data-v]")].filter(x => !orden.includes(x.dataset.v));
      os.innerHTML = ""; bs.concat(resto).forEach(x => os.appendChild(x));
      const last = k => { const v = S[k] && S[k].v; if (!v) return null; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
      const pibRun = A.OBR.pib; delete A.OBR.pib;
      const since = m => idx.map((t, k) => t >= E.mi(m) ? k : -1).filter(k => k >= 0);
      function actRun() {
        $("obsAct").hidden = false;
        const ea = last("emaea"), de = last("desoc"), sr = last("salra"), sp = last("sipa_asal_priv");
        $("actTiles").innerHTML = [ea && A.tile("Actividad (EMAE), " + E.lab(ea.t), A.sg(ea.v) + "%", "Variación interanual", true), de && A.tile("Desocupación, " + E.labQ(de.t - 1), nf(de.v) + "%", "Un año antes " + nf(S.desoc.v[de.i - 12]) + "%"),
          sr && A.tile("Salario real registrado, " + E.lab(sr.t), A.sg(sr.v) + "%", "Variación interanual"), sp && A.tile("Asalariados privados registrados, " + E.lab(sp.t), nf(sp.v, 0) + " mil", "SIPA, total del país, mensual; " + A.sg((sp.v / S.sipa_asal_priv.v[sp.i - 12] - 1) * 100) + "% en un año")].filter(Boolean).join("");
        const k = since("2019-01"), L = k.map(i => E.lab(idx[i]));
        if (S.emae) A.chart("actC1", { type: "bar", data: { labels: L, datasets: [A.ds("EMAE desestacionalizado", k.map(i => S.emae.v[i]), 0, { type: "line", yAxisID: "y", pointRadius: 0 }), A.ds("Variación interanual (%)", k.map(i => S.emaea ? S.emaea.v[i] : null), 1, { yAxisID: "y1" })] }, options: { scales: { y: { title: { display: true, text: "índice" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "%" } } } } });
        const b0 = S.sipa_asal_priv ? S.sipa_asal_priv.v[idx.indexOf(E.mi("2017-01"))] : null;
        A.chart("actC2", { type: "line", data: { labels: L, datasets: [A.ds("Asalariados privados (índice)", k.map(i => S.sipa_asal_priv && b0 ? (S.sipa_asal_priv.v[i] == null ? null : S.sipa_asal_priv.v[i] / b0 * 100) : null), 0, { yAxisID: "y" }), A.ds("Salario real, variación interanual (%)", k.map(i => S.salra ? S.salra.v[i] : null), 3, { yAxisID: "y1", borderDash: [5, 4] })] }, options: { scales: { y: { title: { display: true, text: "ene-2017 = 100" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "%" } } } } });
        if (pibRun) pibRun();
      }
      const fmRun = A.OBR.fm, D = E.DEUDA;
      const fis = () => { $("obsFm").dataset.modo = "fis"; $("obsFm").hidden = false; fmRun(); if (D) $("fmTiles").insertAdjacentHTML("beforeend", A.tile("Deuda bruta de la Administración Central, " + E.lab(D.t), "USD " + nf(D.usd, 0) + " millones", "≈ " + nf(D.pct, 0) + "% del PIB en dólares; consolidada con el BCRA, " + nf(D.cons, 1) + "% (oficial)").replace('class="tile', 'class="tile extra')); };
      const mon = () => {
        $("obsFm").dataset.modo = "mon"; $("obsFm").hidden = false; fmRun();
        const rs = last("res"), em = last("embi"), kr = since("2023-01");
        $("fmTiles").insertAdjacentHTML("beforeend", [E.tarjetaRiesgoDiario(), rs && A.tile("Reservas brutas del BCRA, " + E.lab(rs.t), "USD " + nf(rs.v, 0) + " millones", A.sg(rs.v - S.res.v[rs.i - 12], 0) + " millones en un año")].filter(Boolean).join("").replace(/class="tile/g, 'class="tile extra'));
        E.actualizarRiesgoDiario();
        A.chart("monC1", { type: "line", data: { labels: kr.map(k => E.lab(idx[k])), datasets: [A.ds("Riesgo país (pb)", kr.map(k => S.embi.v[k]), 1, { yAxisID: "y" }), A.ds("Reservas brutas (miles de millones de USD)", kr.map(k => S.res.v[k] == null ? null : S.res.v[k] / 1000), 0, { yAxisID: "y1" })] }, options: { scales: { y: { title: { display: true, text: "puntos básicos" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "miles de millones de USD" } } } } });
      };
      Object.assign(A.OBR, { act: actRun, fm: fis, mon }); Object.assign(A.OBB, { act: "obsAct", mon: "obsFm" });
    })();
  };

  /* ======================================================================================================================
     contenido · contenido de las vistas de Coyuntura (sectores, inflación, fiscal, monetario y externo, regional) · antes coyuntura_temas.js (archivo entero, en su bloque)
     ====================================================================================================================== */
  ETAPAS.contenido = function () {
    // coyuntura_temas.js · v34.3 · Etapa 2 de la revisión general: contenido de las vistas de Coyuntura.
    // Actividad económica (PIB, sectores y guía de lectura), Inflación y expectativas (categorías, regiones y rubros), Fiscal
    // (vencimientos, sostenibilidad y déficit cuasifiscal), Monetario y externo (tipo de cambio real, comercio exterior,
    // balanza de pagos y términos del intercambio) y Economía regional (desocupación, inflación y pobreza por región, y
    // ventas en supermercados por provincia descontada la inflación).
    // Usa las series que ya carga la página; si una serie todavía no llegó, su tarjeta o su gráfico no se muestran.
    const A = window.APP, { E, $, esc, SR, nf, sg, tile, chart, ds, PAL } = A, S = SR.S, idx = SR.idx;
    const VERDE = "rgba(42,157,143,.78)", ROJO = "rgba(200,62,77,.78)";
    const last = k => { const v = S[k] && S[k].v; if (!v) return null; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i], t: idx[i] }; return null; };
    const at = (k, i) => S[k] && i >= 0 ? S[k].v[i] : null;
    const ia = (k, i) => { const a = at(k, i), b = at(k, i - 12); return a != null && b ? (a / b - 1) * 100 : null; };
    const desde = m => idx.map((t, k) => t >= E.mi(m) ? k : -1).filter(k => k >= 0);
    const conDato = (k, ks) => ks.filter(i => at(k, i) != null);
    const lab = t => E.lab(t), labQ = t => E.labQ(t - 1);
    const color = (v, pol = 1) => v == null || v === 0 ? "" : (v > 0) === (pol > 0) ? " bueno" : " malo";
    const vv = (v, txt, pol = 1) => `<span class="vv${color(v, pol)}">${txt}</span>`;
    const extra = html => html.replace(/class="tile( key)?"/g, 'class="tile$1 extra"');

    // Minigráfico y pie para las tarjetas que no salen de una serie del catálogo (mismo armado que el resto).
    const sparkArr = v => {
      v = (v || []).filter(x => x != null && isFinite(x)).slice(-24); if (v.length < 3) return "";
      const lo = Math.min(...v), hi = Math.max(...v), w = 88, h = 30, sx = w / (v.length - 1), sy = hi > lo ? (h - 6) / (hi - lo) : 0;
      const pts = v.map((y, j) => (j * sx).toFixed(1) + "," + (h - 3 - (y - lo) * sy).toFixed(1));
      return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="0,${h} ${pts.join(" ")} ${w},${h}" class="area"/><polyline points="${pts.join(" ")}" class="linea"/><circle cx="${w}" cy="${pts[pts.length - 1].split(",")[1]}" r="2.6" class="punto"/></svg>`;
    };
    const pieTxt = (estado, periodo, fuente, boton) => `<div class="pie"><b>${esc(estado)}</b> · ${esc(periodo)}<details><summary>Fuente y frecuencia</summary>${esc(fuente)}</details>${boton || ""}</div>`;
    // tarjeta con serie del catálogo (k) o con un arreglo propio (arr + pie)
    const tarjeta = (l, v, d, o = {}) => {
      const sp = o.k ? (A.sparkIndicador ? A.sparkIndicador(o.k) : "") : sparkArr(o.arr);
      const pie = o.k ? (A.pieIndicador ? A.pieIndicador(o.k) : "") : (o.pie || "");
      return `<div class="tile${o.key ? " key" : ""}"><div class="l">${l}</div><div class="vfila"><div class="v">${v}</div>${sp}</div><div class="d">${d || ""}</div>${pie}</div>`;
    };
    const enlazar = el => el && el.querySelectorAll(".pie [data-indicador]").forEach(b => { const k = b.dataset.indicador; b.onclick = () => k === "pob" ? (location.hash = "#microdatos/pob") : A.abrirSerie && A.abrirSerie(k); });
    window.ECO_TARJETAS = { tarjeta, sparkArr, pieTxt, vv, color, enlazar };  // v34.5: las mismas piezas para el Monitor de Mercados
    const opt = (yt, extraOpt = {}) => Object.assign({ scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { title: { display: true, text: yt } } } }, extraOpt);

    // nombres de las vistas
    const os = $("obsSub"), btn = v => os.querySelector(`button[data-v="${v}"]`);
    if (btn("act")) btn("act").textContent = "Actividad económica";
    if (btn("exp")) btn("exp").textContent = "Inflación y expectativas";

    /* ---------- Actividad económica: sectores (últimos 3 meses contra los mismos del año anterior) ---------- */
    const SECT = [["emae_agricultura_ganaderia_caza_y_silvicultur", "Agro"], ["emae_pesca", "Pesca"], ["emae_explotacion_de_minas_y_canteras", "Minería"], ["emae_industria_manufacturera", "Industria"],
      ["emae_electricidad_gas_y_agua", "Electricidad, gas y agua"], ["emae_construccion", "Construcción"], ["emae_comercio_mayorista_y_minorista_y_reparac", "Comercio"], ["emae_hoteles_y_restaurantes", "Hoteles y restaurantes"],
      ["emae_transporte_almacenamiento_y_comunicacion", "Transporte y comunicaciones"], ["emae_intermediacion_financiera", "Intermediación financiera"], ["emae_inmobiliarias_empresariales_y_alquiler", "Inmobiliarias y servicios a empresas"],
      ["emae_administracion_publica_defensa_y_segurid", "Administración pública"], ["emae_ensenanza", "Enseñanza"], ["emae_servicios_sociales_salud", "Salud"], ["emae_servicios_comunitarios", "Otros servicios comunitarios"]];
    function sectores() {
      const disp = SECT.filter(([k]) => S[k]); if (!disp.length) return;
      const iL = Math.min(...disp.map(([k]) => last(k).i)), t = idx[iL];
      // v34.4: un solo mes de una rama muy estacional (pesca) aplastaba la escala; se compara el trimestre móvil
      const N = window.ECO_NUCLEO, ant = (i, anual) => i - (anual ? 12 : 1), ven = (i, m) => i - m + 1 < 0 ? null : Array.from({ length: m }, (_, j) => i - m + 1 + j);
      const ia3 = (k, i) => N.transformar(N.transformar(S[k].v, "pm3", ant, { ventana: ven }), "vi", ant)[i];
      // selector: interanual del último mes o de los últimos 3 meses (las ramas del EMAE no tienen serie desestacionalizada oficial,
      // así que una variación contra el mes anterior mediría sobre todo estacionalidad y no se ofrece)
      const modo = (($("actModo") || {}).querySelector ? $("actModo").querySelector('[aria-pressed="true"]') : null)?.dataset.m === "1" ? 1 : 3;
      const ia1 = (k, i) => N.transformar(S[k].v, "vi", ant)[i];
      const filas = disp.map(([k, n]) => ({ k, n, v: modo === 1 ? ia1(k, iL) : ia3(k, iL) })).filter(f => f.v != null).sort((a, b) => b.v - a.v);
      $("actT3").textContent = "Variación interanual por sector, " + (modo === 1 ? lab(t) : lab(idx[iL - 2]) + " a " + lab(t));
      $("actN3").textContent = modo === 1 ? "EMAE por rama de actividad, serie original: el último mes contra el mismo mes del año anterior. Las ramas muy estacionales, como la pesca, pueden saltar mucho de un mes a otro." : "EMAE por rama de actividad, serie original. Suma de los últimos 3 meses contra los mismos meses del año anterior, para que un mes atípico (la pesca es muy estacional) no domine la lectura.";
      const ip = last("ipia"), is = last("isaca");
      const per3 = lab(idx[iL - 2]) + " a " + lab(t);
      const sec = (k, n) => { const v = ia3(k, iL); return v == null ? "" : tarjeta(n + ", " + per3, vv(v, sg(v, 1) + "%"), "Últimos 3 meses contra los mismos del año anterior, EMAE por rama (serie original)", { arr: conDato(k, desde("2023-01")).map(i => ia3(k, i)), pie: pieTxt("Calculado", per3, "mensual · calculado con el EMAE por rama de actividad (INDEC)") }); };
      $("actSecTiles").innerHTML = [
        ip && tarjeta("Industria manufacturera (IPI), " + lab(ip.t), vv(ip.v, sg(ip.v, 1) + "%"), "Variación interanual del índice de producción industrial", { k: "ipia" }),
        is && tarjeta("Construcción (ISAC), " + lab(is.t), vv(is.v, sg(is.v, 1) + "%"), "Variación interanual del indicador de la actividad de la construcción", { k: "isaca" }),
        sec("emae_comercio_mayorista_y_minorista_y_reparac", "Comercio"), sec("emae_agricultura_ganaderia_caza_y_silvicultur", "Agro"), sec("emae_explotacion_de_minas_y_canteras", "Minería")
      ].filter(Boolean).join("");
      enlazar($("actSecTiles"));
      chart("actC3", { type: "bar", data: { labels: filas.map(f => f.n), datasets: [{ label: "Variación interanual (%)", data: filas.map(f => f.v), backgroundColor: filas.map(f => f.v < 0 ? ROJO : VERDE) }] },
        options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "% interanual" } }, y: { ticks: { autoSkip: false } } } } });
      const ks = desde("2017-01"), b0 = k => at(k, ks[0]);
      const ind = k => ks.map(i => at(k, i) == null || !b0(k) ? null : at(k, i) / b0(k) * 100);
      chart("actC4", { type: "line", data: { labels: ks.map(i => lab(idx[i])), datasets: [ds("Industria (IPI)", ind("ipi"), 0, { pointRadius: 0 }), ds("Construcción (ISAC)", ind("isac"), 2, { pointRadius: 0 }), ds("Actividad general (EMAE)", ind("emae"), 5, { pointRadius: 0, borderDash: [5, 4] })] }, options: opt("ene-2017 = 100") });
    }
    const actRun = A.OBR.act;
    if ($("actModo")) $("actModo").addEventListener("click", e => { const b = e.target.closest("button[data-m]"); if (!b) return; $("actModo").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); try { sectores(); } catch (er) { console.error(er); } });
    A.OBR.act = () => { actRun(); try { sectores(); } catch (e) { console.error(e); } };

    /* ---------- Inflación y expectativas ---------- */
    const REG = [["Gran Buenos Aires", "gba", "desoc_gba", 1], ["Pampeana", "ana", "desoc_pampeana", 43], ["Noreste", "nea", "desoc_nea", 41], ["Noroeste", "noa", "desoc_noa", 40], ["Cuyo", "uyo", "desoc_cuyo", 42], ["Patagonia", "nia", "desoc_patagonia", 44]];
    const DIV = [["ipc_div_alim", "Alimentos y bebidas"], ["ipc_div_bebi", "Bebidas alcohólicas y tabaco"], ["ipc_div_pren", "Prendas y calzado"], ["ipc_div_viv", "Vivienda, agua, electricidad y gas"], ["ipc_div_equi", "Equipamiento del hogar"],
      ["ipc_div_salud", "Salud"], ["ipc_div_transp", "Transporte"], ["ipc_div_comun", "Comunicación"], ["ipc_div_recre", "Recreación y cultura"], ["ipc_div_educ", "Educación"], ["ipc_div_rest", "Restaurantes y hoteles"], ["ipc_div_varios", "Bienes y servicios varios"]];
    function inflacion() {
      const im = last("infm"), ya = last("infa"), nu = last("infnuca"), rg = last("infrega"), es = last("infesta");
      const pp = (k, L) => at(k, L.i - 1) != null ? sg(L.v - at(k, L.i - 1), 1) + " p.p. frente a " + lab(idx[L.i - 1]) : "";
      $("infTiles").innerHTML = [
        im && tarjeta("Inflación mensual, " + lab(im.t), nf(im.v, 1) + "%", "Nivel general del IPC nacional. " + pp("infm", im), { k: "infm", key: true }),
        ya && tarjeta("Inflación interanual, " + lab(ya.t), nf(ya.v, 1) + "%", "Suba de precios de los últimos 12 meses. " + pp("infa", ya), { k: "infa" }),
        nu && tarjeta("Inflación núcleo interanual, " + lab(nu.t), nf(nu.v, 1) + "%", "Sin precios regulados ni estacionales. " + pp("infnuca", nu), { k: "infnuca" }),
        rg && tarjeta("Precios regulados, interanual, " + lab(rg.t), nf(rg.v, 1) + "%", "Tarifas, combustibles, transporte, prepagas y otros precios con intervención oficial. " + pp("infrega", rg), { k: "infrega" }),
        es && tarjeta("Precios estacionales, interanual, " + lab(es.t), nf(es.v, 1) + "%", "Frutas, verduras, ropa exterior, turismo y otros bienes con estacionalidad. " + pp("infesta", es), { k: "infesta" })
      ].filter(Boolean).join("");
      enlazar($("infTiles"));
      const ks = desde("2021-01"), L = ks.map(i => lab(idx[i])), c = k => ks.map(i => at(k, i));
      chart("infC1", { type: "line", data: { labels: L, datasets: [ds("Nivel general", c("infa"), 0, { pointRadius: 0, borderWidth: 3 }), ds("Núcleo", c("infnuca"), 1, { pointRadius: 0 }), ds("Regulados", c("infrega"), 2, { pointRadius: 0 }), ds("Estacionales", c("infesta"), 3, { pointRadius: 0 })] }, options: opt("% interanual") });
      const km = desde("2023-01");
      chart("infC4", { type: "bar", data: { labels: km.map(i => lab(idx[i])), datasets: [ds("Nivel general", km.map(i => at("infm", i)), 0), ds("Núcleo", km.map(i => at("infnuc", i)), 1, { type: "line", pointRadius: 0 })] }, options: opt("% mensual") });
      const ir = Math.min(...REG.map(r => (last("ipc_ng_" + r[1]) || { i: -1 }).i).filter(i => i >= 0));
      if (isFinite(ir)) {
        const rr = REG.map(r => ({ n: r[0], v: ia("ipc_ng_" + r[1], ir) })).filter(r => r.v != null).concat([{ n: "Total del país", v: at("infa", ir), tot: true }]).filter(r => r.v != null);
        $("infT2").textContent = "Inflación por región, " + lab(idx[ir]);
        chart("infC2", { type: "bar", data: { labels: rr.map(r => r.n), datasets: [{ label: "Variación interanual (%)", data: rr.map(r => r.v), backgroundColor: rr.map(r => r.tot ? "#5b6573" : PAL[0]) }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { autoSkip: false, maxRotation: 40 } }, y: { title: { display: true, text: "% interanual" } } } } });
      }
      const dv = DIV.filter(([k]) => S[k]), id = dv.length ? Math.min(...dv.map(([k]) => last(k).i)) : -1;
      if (id >= 0) {
        const ff = dv.map(([k, n]) => ({ n, v: ia(k, id) })).filter(f => f.v != null).sort((a, b) => b.v - a.v);
        $("infT3").textContent = "Inflación por rubro, " + lab(idx[id]);
        chart("infC3", { type: "bar", data: { labels: ff.map(f => f.n), datasets: [{ label: "Variación interanual (%)", data: ff.map(f => f.v), backgroundColor: ff.map(f => f.v > (at("infa", id) || 0) ? ROJO : PAL[0]) }] },
          options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "% interanual (en rojo, los rubros que subieron más que el nivel general)" } }, y: { ticks: { autoSkip: false } } } } });
      }
    }
    const expRun = A.OBR.exp;
    A.OBR.exp = () => { expRun(); try { inflacion(); } catch (e) { console.error(e); } };

    /* ---------- Fiscal: vencimientos, sostenibilidad y déficit cuasifiscal ---------- */
    const DT = window.ECO_DEUDA_TRIM;
    const fechaDMA = f => f ? f.slice(8, 10) + "/" + f.slice(5, 7) + "/" + f.slice(0, 4) : "";
    function fiscalExtra() {
      const T = [], cu = last("cuasip");
      if (cu) { const cv = Math.abs(cu.v) < 0.005 ? 0 : cu.v, ci = last("cuasi_int");
        T.push(tarjeta("Déficit cuasifiscal del BCRA (% del PIB), 12 meses a " + labQ(cu.t), nf(cv, 2) + "%", (at("cuasip", cu.i - 12) != null ? sg(cv - at("cuasip", cu.i - 12), 2) + " p.p. en un año. " : "") + "Intereses del BCRA por pases, primas y cuentas corrientes remuneradas" + (ci ? ". Último mes publicado por el BCRA: " + lab(ci.t) : ""), { k: "cuasip" })); }
      const vidaTxt = () => { const Sx = DT.sostenibilidad || {}, n = (Sx.periodos || []).length - 1, vp = n >= 0 && Sx.vida_promedio ? Sx.vida_promedio[n] : null; return vp != null ? ". Vida promedio de la deuda: " + nf(vp, 1) + " años" : ""; };
      if (DT && DT.perfil) {
        const P = DT.perfil, j = P.anios.findIndex(a => +a === +DT.corte.slice(0, 4) + 1);
        if (j >= 0) T.push(tarjeta("Vencimientos de deuda en " + P.anios[j] + " (USD millones)", nf(P.capital[j] + P.interes[j], 0), "Capital " + nf(P.capital[j], 0) + " e intereses " + nf(P.interes[j], 0) + ". Administración Central, perfil al " + fechaDMA(DT.corte) + vidaTxt(),
          { arr: P.capital.slice(0, 10).map((c, k) => c + P.interes[k]), pie: pieTxt("Vigente", "corte al " + fechaDMA(DT.corte), "trimestral · Secretaría de Finanzas (Ministerio de Economía), datos trimestrales de la deuda", `<a class="lnk" href="https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda" target="_blank" rel="noopener">Ver planilla oficial</a>`) }));
      }
      $("fmTiles").insertAdjacentHTML("beforeend", extra(T.join("")));
      // v34.4: la deuda bruta sale de la planilla trimestral de Finanzas (se actualiza sola), con su % del PIB oficial
      const sa = DT && DT.saldos, viejo = [...$("fmTiles").querySelectorAll(".tile")].find(t => /^Deuda bruta/.test((t.querySelector(".l") || {}).textContent || ""));
      if (sa && sa.deuda_bruta && sa.deuda_bruta.length) {
        const n = sa.deuda_bruta.length - 1, v = sa.deuda_bruta[n], a = n >= 4 ? sa.deuda_bruta[n - 4] : null, Sx = DT.sostenibilidad || {}, dp = Sx.deuda_pib ? Sx.deuda_pib[Sx.deuda_pib.length - 1] : null;
        const html = extra(tarjeta("Deuda bruta de la Administración Central (USD millones), " + fechaDMA(sa.fechas[n]), nf(v, 0), (a != null ? sg(v - a, 0) + " millones en un año. " : "") + (dp != null ? nf(dp, 1) + "% del PIB según la Secretaría de Finanzas (sin la deuda elegible pendiente de reestructuración)" : ""),
          { arr: sa.deuda_bruta, pie: pieTxt("Vigente", "corte al " + fechaDMA(sa.fechas[n]), "trimestral · Secretaría de Finanzas (Ministerio de Economía), datos trimestrales de la deuda", `<a class="lnk" href="https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda" target="_blank" rel="noopener">Ver planilla oficial</a>`) }));
        if (viejo) viejo.outerHTML = html; else $("fmTiles").insertAdjacentHTML("beforeend", html);
      }
      enlazar($("fmTiles"));
      // vencimientos por año
      const c6 = $("fmC6").closest(".card"), c7 = $("fmC7").closest(".card"), c8 = $("fmC8").closest(".card");
      c6.hidden = c7.hidden = !(DT && DT.perfil);
      if (DT && DT.perfil) {
        const P = DT.perfil, cy = DT.corte.slice(0, 4), labs = P.anios.map(a => a === cy ? "Resto de " + a : /\//.test(a) ? a.split("/")[0] + " en adelante" : a);
        $("fmN6").textContent = `Capital e intereses de la deuda de la Administración Central en situación de pago normal, millones de US$, al tipo de cambio del ${P.tc || fechaDMA(DT.corte)}. Incluye títulos, letras, préstamos de organismos internacionales y adelantos transitorios del BCRA; no incluye el pago eventual de los valores vinculados al PIB. Perfil al ${fechaDMA(DT.corte)} (Secretaría de Finanzas).`;
        chart("fmC6", { type: "bar", data: { labels: labs, datasets: [ds("Capital", P.capital, 0, { stack: "s" }), ds("Intereses", P.interes, 3, { stack: "s" })] }, options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: "US$ millones" } } } } });
        const Sx = DT.sostenibilidad, k0 = Math.max(0, Sx.periodos.indexOf("2017")), cut = a => a.slice(k0), pl = cut(Sx.periodos).map(p => p.replace(/^(\d{4})T(\d)$/, "$2T$1"));
        chart("fmC7", { type: "line", data: { labels: pl, datasets: [ds("Deuda bruta (% del PIB)", cut(Sx.deuda_pib), 0, { yAxisID: "y" }), ds("Intereses pagados (% del PIB, eje derecho)", cut(Sx.intereses_pib), 3, { yAxisID: "y1" })] },
          options: { scales: { y: { title: { display: true, text: "deuda, % del PIB" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "intereses, % del PIB" } } } } });
      }
      c8.hidden = !cu;
      if (cu) { const ks = conDato("cuasip", desde("2017-12")); chart("fmC8", { type: "bar", data: { labels: ks.map(i => labQ(idx[i])), datasets: [ds("Déficit cuasifiscal, 12 meses (% del PIB)", ks.map(i => at("cuasip", i)), 1)] }, options: Object.assign(opt("% del PIB"), { plugins: { legend: { display: false } } }) }); }
    }
    const fisRun = A.OBR.fm;
    A.OBR.fm = () => { fisRun(); try { fiscalExtra(); } catch (e) { console.error(e); } };

    /* ---------- Monetario y externo ---------- */
    const sumaQ = (k, i, n = 4) => { let s = 0, c = 0; for (let j = i; j >= 0 && c < n; j--) { const x = at(k, j); if (x != null) { s += x; c++; } } return c === n ? s : null; };
    function monExtra() {
      const T = [], tc = last("itcrm"), sa = last("saldo"), cc = last("bp_cuenta_corriente"), rv = last("bp_reservas"), ti = last("iti"), bd = last("badlar");
      if (tc) { const x = E.textoTcr(tc); if (x) T.push(tarjeta(x.l, x.v, x.d, { k: "itcrm" })); }
      if (sa) { let s12 = 0; for (let j = sa.i - 11; j <= sa.i; j++) s12 += at("saldo", j) || 0;
        T.push(tarjeta("Balanza comercial (USD millones), " + lab(sa.t), nf(sa.v, 0), "Exportaciones: " + nf(at("expo", sa.i), 0) + " (" + sg(ia("expo", sa.i), 1) + "% interanual). Importaciones: " + nf(at("impo", sa.i), 0) + ". Saldo de 12 meses: " + nf(s12, 0), { k: "saldo" })); }
      if (cc) T.push(tarjeta("Cuenta corriente (USD millones), " + labQ(cc.t), nf(cc.v, 0), "Bienes " + nf(at("bp_bienes", cc.i), 0) + ", servicios " + nf(at("bp_servicios", cc.i), 0) + ". Últimos 4 trimestres: " + nf(sumaQ("bp_cuenta_corriente", cc.i), 0), { k: "bp_cuenta_corriente" }));
      if (rv) T.push(tarjeta("Resultado del balance de pagos (USD millones), " + labQ(rv.t), nf(rv.v, 0), "Variación de los activos de reserva en el trimestre. Últimos 4 trimestres: " + nf(sumaQ("bp_reservas", rv.i), 0), { k: "bp_reservas" }));
      if (ti) T.push(tarjeta("Términos del intercambio, " + labQ(ti.t), nf(ti.v, 1), (at("iti", ti.i - 12) ? sg((ti.v / at("iti", ti.i - 12) - 1) * 100, 1) + "% en un año. " : "") + "Precios de exportación sobre precios de importación, 2004 = 100", { k: "iti" }));
      if (bd) T.push(tarjeta("Tasa BADLAR de bancos privados (TNA), " + lab(bd.t), nf(bd.v, 1) + "%", (at("treal", bd.i) != null ? "Descontada la inflación: " + nf(at("treal", bd.i), 1) + "% anual. " : "") + "Tasa de los plazos fijos de más de $1.000 millones", { k: "badlar" }));
      $("fmTiles").insertAdjacentHTML("beforeend", extra(T.join("")));
      enlazar($("fmTiles"));
      $("fmMsg").innerHTML = '<p class="msg">El dinero, los préstamos y los depósitos en pesos se descuentan con el IPC. El comercio exterior y el balance de pagos están en dólares corrientes del INDEC, y el tipo de cambio real es el índice multilateral del BCRA. Las series también están disponibles en el explorador y como variables de las regresiones.</p>';
      const ks = desde("2017-01"), L = ks.map(i => lab(idx[i]));
      if (S.itcrm) { const v = ks.map(i => at("itcrm", i)), ok = v.filter(x => x != null), m = ok.reduce((a, b) => a + b, 0) / ok.length;
        chart("monC2", { type: "line", data: { labels: L, datasets: [ds("Tipo de cambio real multilateral", v, 0, { pointRadius: 0 }), ds("Promedio desde 2017", v.map(() => m), 5, { pointRadius: 0, borderDash: [6, 4], borderWidth: 1.5 })] }, options: opt("índice 17/12/2015 = 100") }); }
      const k3 = desde("2023-01").filter(i => at("expo", i) != null || at("impo", i) != null);
      chart("monC3", { type: "bar", data: { labels: k3.map(i => lab(idx[i])), datasets: [ds("Exportaciones", k3.map(i => at("expo", i)), 0, { order: 2 }), ds("Importaciones", k3.map(i => at("impo", i)), 3, { order: 2 }), ds("Saldo comercial", k3.map(i => at("saldo", i)), 0, { type: "line", order: 0, pointRadius: 0, borderWidth: 2.5, borderColor: "#0f2b4c", backgroundColor: "#0f2b4c" })] }, options: opt("US$ millones") });
      const kq = conDato("bp_cuenta_corriente", desde("2017-01")), qL = kq.map(i => labQ(idx[i]));
      chart("monC4", { type: "bar", data: { labels: qL, datasets: [ds("Cuenta corriente", kq.map(i => at("bp_cuenta_corriente", i)), 0, { order: 2, backgroundColor: kq.map(i => (at("bp_cuenta_corriente", i) || 0) < 0 ? ROJO : VERDE) }), ds("Resultado del balance de pagos (variación de reservas)", kq.map(i => at("bp_reservas", i)), 0, { type: "line", order: 0, pointRadius: 2, borderColor: "#0f2b4c", backgroundColor: "#0f2b4c" })] }, options: opt("US$ millones por trimestre") });
      const kt = conDato("iti", desde("2016-01"));
      chart("monC5", { type: "line", data: { labels: kt.map(i => labQ(idx[i])), datasets: [ds("Términos del intercambio", kt.map(i => at("iti", i)), 0)] }, options: Object.assign(opt("2004 = 100"), { plugins: { legend: { display: false } } }) });
    }
    const monRun = A.OBR.mon;
    A.OBR.mon = () => { monRun(); try { monExtra(); } catch (e) { console.error(e); } };

    /* ---------- Economía regional ---------- */
    function regional() {
      const P = window.EPH_POB, nP = P && P.q ? P.q.length : 0, qTxt = q => q ? q.replace(/^(\d{4})T(\d)$/, "$2T$1") : "";
      const ir = Math.min(...REG.map(r => (last("ipc_ng_" + r[1]) || { i: 1e9 }).i)), dq = last("desoc");
      const fila = r => {
        const d = S[r[2]] && dq ? at(r[2], dq.i) : null, d1 = S[r[2]] && dq ? at(r[2], dq.i - 12) : null, inf = isFinite(ir) && ir < 1e9 ? ia("ipc_ng_" + r[1], ir) : null;
        const pb = nP && P.reg[nP - 1] && P.reg[nP - 1][r[3]] ? P.reg[nP - 1][r[3]].p : null, pb1 = nP > 4 && P.reg[nP - 5] && P.reg[nP - 5][r[3]] ? P.reg[nP - 5][r[3]].p : null;
        return { n: r[0], d, d1, inf, pb, pb1, r };
      };
      const F = REG.map(fila), tot = { n: "Total del país", d: dq ? dq.v : null, d1: dq ? at("desoc", dq.i - 12) : null, inf: isFinite(ir) && ir < 1e9 ? at("infa", ir) : null, pb: nP ? P.nat[nP - 1].p : null, pb1: nP > 4 ? P.nat[nP - 5].p : null };
      const c = (x, d = 1) => x == null ? "–" : nf(x, d) + "%";
      $("regTab").tBodies[0].innerHTML = F.concat([tot]).map(f => `<tr${f === tot ? ' style="font-weight:700"' : ""}><td>${esc(f.n)}</td><td>${c(f.d)}</td><td>${c(f.d1)}</td><td>${c(f.inf)}</td><td>${c(f.pb)}</td><td>${c(f.pb1)}</td></tr>`).join("");
      $("regTab").tHead.rows[0].cells[1].textContent = "Desocupación" + (dq ? ", " + labQ(dq.t) : "");
      $("regTab").tHead.rows[0].cells[3].textContent = "Inflación interanual" + (isFinite(ir) && ir < 1e9 ? ", " + lab(idx[ir]) : "");
      $("regTab").tHead.rows[0].cells[4].textContent = "Pobreza (personas)" + (nP ? ", " + qTxt(P.q[nP - 1]) : "");
      const faltan = F.filter(f => f.d == null).map(f => f.n);
      $("regNota").textContent = "Desocupación: tasas de la EPH que publica el INDEC por región. Inflación: IPC del INDEC por región. Pobreza: porcentaje de personas bajo la línea de pobreza, calculado por la plataforma con los microdatos trimestrales de la EPH (el INDEC publica la cifra oficial por semestre)." + (faltan.length ? " Todavía sin la desocupación de: " + faltan.join(", ") + "." : "");
      // tarjetas: la región más alejada del total en cada indicador
      const max = key => F.filter(f => f[key] != null).sort((a, b) => b[key] - a[key])[0];
      const mD = max("d"), mP = max("pb"), mI = max("inf"), T = [];
      if (mD) T.push(tarjeta("Desocupación más alta: " + mD.n + ", " + labQ(dq.t), nf(mD.d, 1) + "%", (mD.d1 != null ? sg(mD.d - mD.d1, 1) + " p.p. en un año. " : "") + "Total del país: " + c(tot.d), { k: mD.r[2] }));
      if (mP) T.push(tarjeta("Pobreza más alta: " + mP.n + ", " + qTxt(P.q[nP - 1]), nf(mP.pb, 1) + "%", (mP.pb1 != null ? sg(mP.pb - mP.pb1, 1) + " p.p. en un año. " : "") + "Total del país: " + c(tot.pb),
        { arr: P.reg.map(o => o && o[mP.r[3]] ? o[mP.r[3]].p : null), pie: pieTxt("Calculado", qTxt(P.q[nP - 1]), "trimestral · calculado con los microdatos de la EPH (INDEC)", `<button type="button" class="lnk" data-indicador="pob">Ver en Empleo e ingresos</button>`) }));
      if (mI) T.push(tarjeta("Inflación interanual más alta: " + mI.n + ", " + lab(idx[ir]), nf(mI.inf, 1) + "%", "Total del país: " + c(tot.inf), { k: "ipc_ng_" + mI.r[1], arr: null }));
      $("regTiles").innerHTML = T.join(""); enlazar($("regTiles"));
      const qp = (($("pvT1") || {}).textContent || "").match(/\d T\d{4}|\dT\d{4}/);
      $("pvTiles").querySelectorAll(".tile").forEach(t => { if (!t.querySelector(".pie")) t.insertAdjacentHTML("beforeend", pieTxt("Publicado", qp ? qp[0] : "último trimestre", "trimestral · SIPA, asalariados registrados del sector privado por provincia, desestacionalizados (Secretaría de Trabajo)")); });
      if (mI) { const t = $("regTiles").lastElementChild, sp = t.querySelector(".spark"); if (sp) sp.outerHTML = sparkArr(conDato("ipc_ng_" + mI.r[1], desde("2023-01")).map(i => ia("ipc_ng_" + mI.r[1], i))); }
      if (nP) chart("regC1", { type: "bar", data: { labels: F.map(f => f.n), datasets: [ds(qTxt(P.q[nP - 1]), F.map(f => f.pb), 0), ds(nP > 4 ? qTxt(P.q[nP - 5]) : "Un año antes", F.map(f => f.pb1), 7)] }, options: { scales: { x: { ticks: { autoSkip: false, maxRotation: 40 } }, y: { title: { display: true, text: "% de personas" } } } } });
      const kq = dq ? conDato("desoc", desde("2017-01")) : [];
      chart("regC2", { type: "line", data: { labels: kq.map(i => labQ(idx[i])), datasets: REG.filter(r => S[r[2]]).map((r, j) => ds(r[0], kq.map(i => at(r[2], i)), j, { pointRadius: 0 })).concat([ds("Total del país", kq.map(i => at("desoc", i)), 7, { pointRadius: 0, borderDash: [5, 4], borderWidth: 2.5, borderColor: "#0f2b4c", backgroundColor: "#0f2b4c" })]) }, options: opt("% de la población activa") });
    }
    /* Actividad por provincia: ventas en supermercados del INDEC por jurisdicción, descontada la inflación de bienes de su región
       (IPC de bienes: con el nivel general, que incluye servicios, la caída nacional salía unos 3,5 puntos mayor que la que publica
       el INDEC a precios constantes; con el de bienes la diferencia queda en alrededor de 1 punto).
       Se comparan los últimos 3 meses contra los mismos 3 meses del año anterior, para que un mes atípico no domine la lectura. */
    const JUR = [["caba", "Ciudad de Buenos Aires", "gba"], ["gba24", "24 partidos del GBA", "gba"], ["resto_ba", "Resto de Buenos Aires", "ana"], ["catamarca", "Catamarca", "noa"], ["chaco", "Chaco", "nea"], ["chubut", "Chubut", "nia"],
      ["cordoba", "Córdoba", "ana"], ["corrientes", "Corrientes", "nea"], ["entre_rios", "Entre Ríos", "ana"], ["formosa", "Formosa", "nea"], ["jujuy", "Jujuy", "noa"], ["la_pampa", "La Pampa", "ana"], ["la_rioja", "La Rioja", "noa"],
      ["mendoza", "Mendoza", "uyo"], ["misiones", "Misiones", "nea"], ["neuquen", "Neuquén", "nia"], ["rio_negro", "Río Negro", "nia"], ["salta", "Salta", "noa"], ["san_juan", "San Juan", "uyo"], ["san_luis", "San Luis", "uyo"],
      ["santa_cruz", "Santa Cruz", "nia"], ["santa_fe", "Santa Fe", "ana"], ["santiago", "Santiago del Estero", "noa"], ["tierra_del_fuego", "Tierra del Fuego", "nia"], ["tucuman", "Tucumán", "noa"]];
    const ventasReales = (k, reg) => {
      const N = window.ECO_NUCLEO, v = S[k] && S[k].v, p = S["ipc_bien_" + reg] && S["ipc_bien_" + reg].v; if (!N || !v || !p) return null;
      const real = N.deflactar(v, p, p.length - 1), ant = (i, anual) => i - (anual ? 12 : 1), ven = (i, m) => i - m + 1 < 0 ? null : Array.from({ length: m }, (_, j) => i - m + 1 + j);
      return N.transformar(N.transformar(real, "pm3", ant, { ventana: ven }), "vi", ant);
    };
    function actividadProvincial() {
      const caja = $("provAct"), F = JUR.map(([s, n, r]) => ({ n, r, ser: ventasReales("super_prov_" + s, r) })).filter(f => f.ser);
      caja.hidden = F.length < 20; if (caja.hidden) return;
      let iL = Math.min(...F.map(f => { let i = f.ser.length - 1; while (i >= 0 && f.ser[i] == null) i--; return i; }));
      const filas = F.map(f => ({ n: f.n, v: f.ser[iL] })).filter(f => f.v != null).sort((a, b) => b.v - a.v), t = idx[iL], per = lab(idx[iL - 2]) + " a " + lab(t);
      $("provActT").textContent = "Ventas en supermercados por provincia, descontada la inflación, " + per;
      $("provActN").textContent = `Variación de los últimos 3 meses (${per}) contra los mismos meses del año anterior. Ventas a precios corrientes de la Encuesta de supermercados del INDEC por jurisdicción, descontadas con el IPC de bienes de la región de cada provincia. Es un indicador del consumo en grandes cadenas, no de toda la actividad provincial. En verde, las jurisdicciones donde las ventas crecieron; en rojo, donde cayeron.`;
      const sube = filas.filter(f => f.v > 0).length, nac = last("super_const"), ianac = nac ? ia("super_const", nac.i) : null;
      const pie = pieTxt("Calculado", per, "mensual · calculado con la Encuesta de supermercados (INDEC, cuadro 6) y el IPC de bienes regional del INDEC");
      const arrJ = nombre => { const f = F.find(x => x.n === nombre); return f ? f.ser.slice(-24) : []; };
      $("provActTiles").innerHTML = [
        nac && ianac != null && tarjeta("Ventas en supermercados, total del país, " + lab(nac.t), vv(ianac, sg(ianac, 1) + "%"), "Variación interanual a precios constantes (INDEC)", { arr: conDato("super_const", desde("2024-01")).map(i => ia("super_const", i)), pie: pieTxt("Publicado", lab(nac.t), "mensual · INDEC, Encuesta de supermercados") }),
        tarjeta("Provincias con más ventas que un año antes", sube + " de " + filas.length, "Últimos 3 meses contra el mismo período del año anterior, descontada la inflación", { arr: [], pie }),
        tarjeta("Mayor suba: " + filas[0].n, vv(filas[0].v, sg(filas[0].v, 1) + "%"), "Ventas en supermercados, descontada la inflación", { arr: arrJ(filas[0].n), pie }),
        tarjeta("Mayor caída: " + filas[filas.length - 1].n, vv(filas[filas.length - 1].v, sg(filas[filas.length - 1].v, 1) + "%"), "Ventas en supermercados, descontada la inflación", { arr: arrJ(filas[filas.length - 1].n), pie })
      ].filter(Boolean).join("");
      chart("provActC1", { type: "bar", data: { labels: filas.map(f => f.n), datasets: [{ label: "Variación interanual real (%)", data: filas.map(f => f.v), backgroundColor: filas.map(f => f.v < 0 ? ROJO : VERDE) }] },
        options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "% interanual, descontada la inflación" } }, y: { ticks: { autoSkip: false } } } } });
    }
    const provRun = A.OBR.prov;
    A.OBR.prov = () => { provRun(); try { regional(); } catch (e) { console.error(e); } try { actividadProvincial(); } catch (e) { console.error(e); } };
  };

  /* ======================================================================================================================
     pestanas · nombres de las pestañas de Panorama y «Ver pestañas» en celular · antes app26.js (sección 3)
     ====================================================================================================================== */
  ETAPAS.pestanas = function (c) {
    "use strict";
    const { A, $ } = c;
    const obsSub = $("obsSub");
    const ROT = { coy: "Resumen", act: "Actividad", exp: "Inflación y expectativas", fm: "Fiscal", mon: "Monetario y externo", prov: "Regiones" };
    // en celular, «Ver pestañas» muestra el nombre de la pestaña actual: se actualiza si cambia el rótulo
    const refrescarToggle = barraP => { const t = barraP && barraP.previousElementSibling; if (!t || !t.matches(".pest-toggle")) return; const a = barraP.querySelector("button[aria-pressed=true]"), b = t.querySelector("b"); if (a && b && b.textContent !== a.textContent.trim()) b.textContent = a.textContent.trim(); };
    A.uxRefrescarToggle = refrescarToggle;
    const rotular = () => { if (!obsSub) return; for (const [v, t] of Object.entries(ROT)) { const b = obsSub.querySelector(`button[data-v="${v}"]`); if (b && b.textContent !== t) b.textContent = t; } refrescarToggle(obsSub); };
    rotular(); window.addEventListener("load", rotular);
    return { obsSub, refrescarToggle };
  };
})();
