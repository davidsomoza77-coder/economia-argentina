/* v37 (Etapa 7) · Calibración de modelos de Simulación con datos de la plataforma.
   Funciones puras: reciben las series (SR) y, para el portafolio, el histórico de cotizaciones (ECO_COT).
   Cada una devuelve los parámetros estimados, su fuente en palabras y el período usado, o { err } si faltan datos.
   Las usan simulacion.js (interfaz, parte «calibracion») y tests/run_tests.js (contraste con cálculos independientes). */
(function (root) {
  "use strict";
  const E = root.ECO;
  if (!E) return;
  const ult = (SR, k) => { const s = SR.S[k]; if (!s) return null; for (let i = s.v.length - 1; i >= 0; i--) if (s.v[i] != null) return { i, v: s.v[i], t: SR.idx[i] }; return null; };
  const lab = t => E.lab(t);
  const ols = (y, X) => { const r = E.ols(y, X); return r && !r.err ? r : null; };

  /* Señoreaje e inflación (Cagan): m/y = κ e^(−α π), con π en tasa continua anual.
     κ y α salen de la regresión ln(base/PIB) = ln κ − α π sobre los trimestres con dato; el señoreaje es la suba
     de la base en 12 meses sobre el PIB nominal anualizado; g es el crecimiento promedio del PIB real. */
  function cagan(SR, o = {}) {
    const S = SR.S; if (!S.base || !S.pibn || !S.infa || !S.pibr) return { err: "Faltan la base monetaria, el PIB o la inflación." };
    const desde = o.desde ? E.mi(o.desde) : -Infinity, x = [], y = [], ts = [];
    for (let i = 0; i < SR.idx.length; i++) {
      if (SR.idx[i] < desde) continue;
      const b = S.base.v[i], p = S.pibn.v[i], f = S.infa.v[i];
      if (b == null || p == null || f == null || !(b > 0) || !(p > 0)) continue;
      x.push(Math.log(1 + f / 100)); y.push(Math.log(b / p)); ts.push(SR.idx[i]);
    }
    if (x.length < 12) return { err: "Hay menos de 12 trimestres con base monetaria, PIB e inflación." };
    const r = ols(y, x.map(v => [1, v])); if (!r) return { err: "No se pudo estimar la demanda de dinero." };
    const alpha = -r.b[1], kap = Math.exp(r.b[0]) * 100;
    // v42 (auditoría M14): error estándar robusto a autocorrelación (Newey-West, 4 rezagos) y sensibilidad a la muestra: la misma
    // regresión sin los primeros 8 trimestres y sin los últimos 8
    const rh = E.ols(y, x.map(v => [1, v]), { se: "hac", lags: 4 }), alphaHac = rh && !rh.err ? rh.se[1] : null;
    const sub = (a, b) => { const q = ols(y.slice(a, b), x.slice(a, b).map(v => [1, v])); return q ? -q.b[1] : null; };
    const sens = x.length >= 24 ? [sub(8, x.length), sub(0, x.length - 8)] : [];
    const ub = ult(SR, "base"), up = ult(SR, "pibn"), ib = SR.idx.indexOf(ub.t - 12);
    if (ib < 0 || S.base.v[ib] == null) return { err: "Falta la base monetaria de hace 12 meses." };
    const d = (ub.v - S.base.v[ib]) / up.v * 100;
    const pr = S.pibr.v.map((v, i) => [v, SR.idx[i]]).filter(z => z[0] != null && z[1] >= Math.max(desde, E.mi("2017-01")));
    const g = (Math.pow(pr[pr.length - 1][0] / pr[0][0], 12 / (pr[pr.length - 1][1] - pr[0][1])) - 1) * 100;
    const uf = ult(SR, "infa");
    return { kap, alpha, alphaSe: r.se[1], alphaHac, sens, g, d, n: x.length, desde: lab(ts[0]), hasta: lab(ts[ts.length - 1]), tSen: lab(ub.t), gDesde: lab(pr[0][1]), infObs: uf.v, tInf: lab(uf.t), r2: r.r2 };
  }

  /* Comercio: elasticidades con variaciones interanuales (respuesta a un año, «largo plazo» del modelo) y trimestrales
     (variación de 3 meses, «corto plazo»). Importaciones en dólares contra tipo de cambio real multilateral y EMAE;
     exportaciones en dólares contra tipo de cambio real. Una elasticidad que no es significativa al 5% se informa como 0. */
  function comercio(SR) {
    const S = SR.S; for (const k of ["expo", "impo", "itcrm", "emae"]) if (!S[k]) return { err: "Falta la serie " + k + "." };
    const est = (h, kx = "expo", km = "impo") => {
      const fi = [], fx = [];
      for (let i = h; i < SR.idx.length; i++) {
        const g = k => S[k].v[i] != null && S[k].v[i - h] != null && S[k].v[i] > 0 && S[k].v[i - h] > 0 ? Math.log(S[k].v[i] / S[k].v[i - h]) : null;
        const m = g(km), x = g(kx), q = g("itcrm"), y = g("emae");
        if (m != null && q != null && y != null) fi.push([m, q, y, SR.idx[i]]);
        if (x != null && q != null) fx.push([x, q, SR.idx[i]]);
      }
      // las variaciones de h meses se solapan: errores de Newey-West con h rezagos contados en meses de calendario
      const ri = E.ols(fi.map(z => z[0]), fi.map(z => [1, z[1], z[2]]), { se: "hac", lags: h, time: fi.map(z => z[3]) }), rx = E.ols(fx.map(z => z[0]), fx.map(z => [1, z[1]]), { se: "hac", lags: h, time: fx.map(z => z[2]) });
      if (!ri || !rx || ri.err || rx.err) return null;
      return { m: { b: -ri.b[1], se: ri.se[1], ey: ri.b[2], eySe: ri.se[2], n: fi.length, desde: lab(fi[0][3]), hasta: lab(fi[fi.length - 1][3]) },
               x: { b: rx.b[1], se: rx.se[1], n: fx.length } };
    };
    const L = est(12), C = est(3); if (!L || !C) return { err: "No se pudieron estimar las elasticidades." };
    // v42 (auditoría M16): contraste con los índices de cantidades del INDEC (trimestrales), que separan volumen de precios
    const V = S.qx_expo && S.qx_impo ? est(12, "qx_expo", "qx_impo") : null;
    const sig = (b, se) => Math.abs(b / se) >= 1.96;
    const tot = (k, n) => { const u = ult(SR, k); let s = 0, c = 0; for (let j = 0; j < n; j++) { const v = S[k].v[u.i - j]; if (v != null) { s += v; c++; } } return c === n ? { s, t: u.t } : null; };
    const X12 = tot("expo", 12), M12 = tot("impo", 12);
    const ins = ["impo_bi", "impo_cyl", "impo_piezas", "impo_bk"].map(k => S[k] ? tot(k, 12) : null);
    const py = ult(SR, "pibusd");
    const escPib = py && /miles de millones/i.test(S.pibusd.u || "") ? 1000 : 1;  // importaciones en millones de dólares; PIB en miles de millones
    const mY = M12 && py ? M12.s / (py.v * escPib) * 100 : null, insY = py && ins.every(Boolean) ? ins.reduce((a, z) => a + z.s, 0) / (py.v * escPib) * 100 : null;
    return {
      emL: sig(L.m.b, L.m.se) ? Math.max(0, L.m.b) : 0, emLraw: L.m.b, emLse: L.m.se,
      exL: sig(L.x.b, L.x.se) && L.x.b > 0 ? L.x.b : 0, exLraw: L.x.b, exLse: L.x.se,
      emS: sig(C.m.b, C.m.se) ? Math.max(0, C.m.b) : 0, emSraw: C.m.b, emSse: C.m.se,
      exS: sig(C.x.b, C.x.se) && C.x.b > 0 ? C.x.b : 0, exSraw: C.x.b, exSse: C.x.se,
      ey: L.m.ey, eySe: L.m.eySe, xm: X12 && M12 ? X12.s / M12.s : null,
      // condición conjunta de Marshall-Lerner con el saldo inicial, (X/M)·εx + εm − 1 > 0, con los coeficientes brutos interanuales y un
      // intervalo de 95% que supone independencia entre las dos regresiones (no se estima su covarianza)
      ml: X12 && M12 ? (() => { const xm = X12.s / M12.s, c = xm * L.x.b + L.m.b - 1, se = Math.sqrt(xm * xm * L.x.se * L.x.se + L.m.se * L.m.se); return { c, se, lo: c - 1.96 * se, hi: c + 1.96 * se }; })() : null,
      vol: V ? { x: V.x.b, xSe: V.x.se, m: V.m.b, mSe: V.m.se, n: V.m.n, desde: V.m.desde, hasta: V.m.hasta } : null, tXM: X12 ? lab(X12.t) : null,
      mY, insY, tPib: py ? E.labQ ? E.labQ(py.t) : lab(py.t) : null, n: L.m.n, desde: L.m.desde, hasta: L.m.hasta
    };
  }

  /* Portafolio con activos argentinos: rendimientos mensuales en pesos descontada la inflación (IPC), anualizados
     (media × 12, desvío × √12), con la ventana común a los activos elegidos. */
  const ACTIVOS = { pf: "Plazo fijo a 30 días", mep: "Dólar MEP", ccl: "Dólar contado con liquidación", panel: "Acciones del panel líder (promedio)" };
  function seriesMensuales(SR, COT) {
    const base = COT && COT.base ? Date.parse(COT.base + "T00:00:00Z") : null, out = {};
    const mesDe = d => { const f = new Date(base + d * 864e5); return f.getUTCFullYear() * 12 + f.getUTCMonth(); };
    const cierre = (d, v) => { const m = {}; for (let j = 0; j < d.length; j++) if (v[j] != null && v[j] > 0) m[mesDe(d[j])] = v[j]; return m; };  // último dato de cada mes
    const C = COT && COT.dolar && COT.dolar.casas;
    if (C && C.bolsa) out.mep = cierre(C.bolsa.d, C.bolsa.v);
    if (C && C.contadoconliqui) out.ccl = cierre(C.contadoconliqui.d, C.contadoconliqui.v);
    const acc = COT && COT.acciones ? Object.keys(COT.acciones) : [];
    for (const t of acc) out["acc:" + t] = cierre(COT.acciones[t].d, COT.acciones[t].v);
    return out;
  }
  function rendimientos(SR, COT, k, M) {
    const S = SR.S, mesIdx = t => t;  // SR.idx ya está en meses (año × 12 + mes)
    const inf = {}; SR.idx.forEach((t, i) => { if (S.infm.v[i] != null) inf[mesIdx(t)] = S.infm.v[i] / 100; });
    const r = {};
    if (k === "pf") { SR.idx.forEach((t, i) => { const v = S.pf30 && S.pf30.v[i]; if (v != null && inf[t] != null) r[t] = (1 + v / 1200) / (1 + inf[t]) - 1; }); return r; }
    const precios = k === "panel" ? null : M[k.startsWith("acc:") ? k : k];
    if (k === "panel") {
      const ts = Object.keys(M).filter(z => z.startsWith("acc:")), meses = {};
      for (const z of ts) for (const m of Object.keys(M[z])) { const p = M[z][m], q = M[z][m - 1]; if (q) (meses[m] = meses[m] || []).push(p / q - 1); }
      for (const m of Object.keys(meses)) if (inf[m] != null && meses[m].length >= Math.min(10, ts.length)) r[m] = (1 + meses[m].reduce((a, b) => a + b, 0) / meses[m].length) / (1 + inf[m]) - 1;
      return r;
    }
    if (!precios) return r;
    for (const m of Object.keys(precios)) { const q = precios[m - 1]; if (q && inf[m] != null) r[m] = (precios[m] / q) / (1 + inf[m]) - 1; }
    return r;
  }
  function portafolio(SR, COT, claves, meses_ = 0) {
    if (!SR.S.infm) return { err: "Falta la inflación mensual." };
    const M = seriesMensuales(SR, COT), R = claves.map(k => rendimientos(SR, COT, k, M));
    let meses = Object.keys(R[0]).map(Number).filter(m => R.every(r => r[m] != null)).sort((a, b) => a - b);
    if (meses_ > 0) meses = meses.slice(-meses_);
    if (meses.length < 12) return { err: "Los activos elegidos tienen menos de 12 meses en común." };
    const X = R.map(r => meses.map(m => r[m])), n = meses.length, mu = X.map(x => x.reduce((a, b) => a + b, 0) / n);
    const cov = X.map((a, i) => X.map((b, j) => a.reduce((s, v, t) => s + (v - mu[i]) * (b[t] - mu[j]), 0) / (n - 1)));
    const sd = cov.map((c, i) => Math.sqrt(c[i])), cor = cov.map((c, i) => c.map((v, j) => v / (sd[i] * sd[j])));
    const nombre = k => k.startsWith("acc:") ? "Acción " + k.slice(4) : ACTIVOS[k];
    return { claves, nombres: claves.map(nombre), mu: mu.map(v => v * 1200), sd: sd.map(v => v * Math.sqrt(12) * 100), cor, n, desde: lab(meses[0]), hasta: lab(meses[n - 1]),
      rfPf: (() => { const r = rendimientos(SR, COT, "pf", M), v = meses.map(m => r[m]).filter(z => z != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length * 1200 : null; })() };
  }
  const activosDisponibles = COT => Object.keys(ACTIVOS).map(k => [k, ACTIVOS[k]]).concat((COT && COT.acciones ? Object.keys(COT.acciones) : []).map(t => ["acc:" + t, "Acción " + t]));

  /* Macro de 3 ecuaciones: inflación de partida (interanual del IPC) y tasa real ex ante (BADLAR descontada la inflación esperada del REM). */
  function tresEcuaciones(SR) {
    const f = ult(SR, "infa"), r = ult(SR, "trealx");
    if (!f) return { err: "Falta la inflación interanual." };
    return { pi0: f.v, tPi: lab(f.t), treal: r ? r.v : null, tR: r ? lab(r.t) : null };
  }

  /* Crisis de balanza de pagos: reservas brutas en pesos al tipo de cambio oficial, como % de la base monetaria. */
  function krugman(SR) {
    const r = ult(SR, "res"), b = ult(SR, "base"), tc = ult(SR, "tc");
    if (!r || !b || !tc) return { err: "Faltan reservas, base monetaria o tipo de cambio." };
    const t = Math.min(r.t, b.t, tc.t), at = k => { const i = SR.idx.indexOf(t); return SR.S[k].v[i]; };
    const R = at("res"), B = at("base"), T = at("tc");
    if (R == null || B == null || T == null) return { err: "Las reservas, la base y el tipo de cambio no tienen un mes en común." };
    return { cobertura: R * T / B * 100, t: lab(t), reservas: R, base: B, tc: T };
  }

  E.calib = { cagan, comercio, portafolio, activosDisponibles, tresEcuaciones, krugman, ACTIVOS };
})(typeof window !== "undefined" ? window : globalThis);
