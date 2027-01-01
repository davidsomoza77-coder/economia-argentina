/* constructor_motor.js · v35 (Etapa 6): motor del constructor de modelos con series de tiempo.
   Arma la muestra con el calendario del motor nativo (motor_nativo.js: alineación, transformaciones y conversiones explícitas)
   y estima MCO, MCGF (mínimos cuadrados generalizados factibles), MC2E (variables instrumentales) y ARDL con:
   rezagos elegidos por variable, dummies de calendario (pulso, escalón, quiebre de tendencia, tendencia y estacionales),
   constante opcional, errores clásicos, robustos o HAC, prueba F conjunta, intervalos del 95% y diagnósticos.
   No hace nada en el DOM: lo usa constructor.js y se prueba en Node (pruebas_metodos/constructor_reference.py). */
(function (root) {
  "use strict";
  const FREC = { M: "R/P1M", T: "R/P3M", S: "R/P6M", A: "R/P1Y" }, PASO = { M: 1, T: 3, S: 6, A: 12 };
  const fr = s => ({ "R/P1D": "D", "R/P1M": "M", "R/P3M": "T", "R/P6M": "S", "R/P1Y": "A" })[s.meta.frecuencia] || null;
  const mesDe = d => +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1);
  const ymd = m => Math.floor(m / 12) + "-" + String(m % 12 + 1).padStart(2, "0") + "-01";
  const etiqueta = (d, f) => { const y = d.slice(0, 4), m = +d.slice(5, 7); return f === "T" ? Math.ceil(m / 3) + "T" + y : f === "S" ? (m <= 6 ? "1S" : "2S") + y : f === "A" ? y : ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][m - 1] + " " + y; };

  // Regla de agregación por defecto al pasar una serie a una frecuencia menor (el usuario la puede cambiar)
  function reglaPorDefecto(s, cat) {
    const u = String(s.meta.unidad || "").toLowerCase(), tipo = cat && cat.tipo;
    if (tipo === "flujo") return "suma";
    if (tipo === "stock") return "cierre";
    if (/%|tasa|índice|indice|base|tna|tea/.test(u)) return "media";
    return "media";
  }

  // Dummies sobre el calendario de la dependiente
  function dummy(d, ref) {
    const f = fr(ref), obs = ref.observaciones.map(([x]) => x), ini = d.inicio ? mesDe(d.inicio) : null, fin = d.fin ? mesDe(d.fin) : null;
    const dentro = m => (ini == null || m >= ini) && (fin == null || m <= fin);
    let vals, nombre;
    if (d.tipo === "pulso") { vals = obs.map(x => dentro(mesDe(x)) ? 1 : 0); nombre = "Pulso " + etiqueta(d.inicio, f) + (d.fin && d.fin !== d.inicio ? "–" + etiqueta(d.fin, f) : ""); }
    else if (d.tipo === "escalon") { vals = obs.map(x => mesDe(x) >= ini && (fin == null || mesDe(x) <= fin) ? 1 : 0); nombre = "Escalón desde " + etiqueta(d.inicio, f) + (d.fin ? " hasta " + etiqueta(d.fin, f) : ""); }
    else if (d.tipo === "quiebre") { const p = PASO[f]; vals = obs.map(x => Math.max(0, (mesDe(x) - ini) / p + 1) * (mesDe(x) >= ini ? 1 : 0)); nombre = "Quiebre de tendencia desde " + etiqueta(d.inicio, f); }
    else if (d.tipo === "tendencia") { const p = PASO[f], m0 = mesDe(obs[0]); vals = obs.map(x => (mesDe(x) - m0) / p + 1); nombre = "Tendencia lineal"; }
    else if (d.tipo === "estacional") { const m = d.periodo; vals = obs.map(x => (f === "T" ? Math.floor((+x.slice(5, 7) - 1) / 3) + 1 : +x.slice(5, 7)) === m ? 1 : 0); nombre = f === "T" ? "Trimestre " + m : ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"][m - 1]; }
    else throw Error("Tipo de dummy desconocido: " + d.tipo);
    if (d.nombre) nombre = d.nombre; // eventos con nombre propio (por ejemplo, «Pandemia»)
    if ((d.tipo === "pulso" || d.tipo === "escalon" || d.tipo === "quiebre") && !d.inicio) throw Error("La dummy necesita una fecha de inicio.");
    return { meta: { id: "dummy:" + d.tipo + ":" + (d.inicio || "") + ":" + (d.fin || "") + ":" + (d.periodo || ""), titulo: nombre, unidad: d.tipo === "tendencia" || d.tipo === "quiebre" ? "períodos" : "0/1", frecuencia: ref.meta.frecuencia, derivacion: { tipo: "dummy", especificacion: d } }, observaciones: obs.map((x, i) => [x, vals[i]]) };
  }
  // Dummies estacionales: todas menos la del primer período (base)
  const estacionales = (f) => Array.from({ length: f === "T" ? 3 : f === "M" ? 11 : 0 }, (_, i) => ({ tipo: "estacional", periodo: i + 2 }));

  /* ---------- distribución t inversa (bisección sobre E.pT) ---------- */
  function tCrit(E, df, a = 0.05) { let lo = 0, hi = 60; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; E.pT(m, df) > a ? lo = m : hi = m; } return (lo + hi) / 2; }
  function invMat(A) { const n = A.length, M = A.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => +(i === j)))); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-300) return null; [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= d; for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c]; if (k) for (let j = 0; j < 2 * n; j++) M[r][j] -= k * M[c][j]; } } return M.map(r => r.slice(n)); }
  function wald(b, V, idx) { const bb = idx.map(i => b[i]), VV = idx.map(i => idx.map(j => V[i][j])), Vi = invMat(VV); if (!Vi) return null; let w = 0; for (let i = 0; i < bb.length; i++) for (let j = 0; j < bb.length; j++) w += bb[i] * Vi[i][j] * bb[j]; return w; }

  /* v78 (auditoría técnica 01): estabilidad dinámica de un ARDL. Con p > 1 no alcanza |Σφ| < 1: hay que mirar todas las raíces de
     z^p − φ1·z^(p−1) − … − φp, que son los autovalores de la matriz compañera. El modelo converge si el radio (la raíz de mayor módulo)
     es menor que 1 − 1e-6; con radio entre 1 − 1e-6 y 1 + 1e-6 se informa raíz unitaria. Raíces con Durand y Kerner. */
  function radioCompanera(phi) {
    let q = phi.slice(); while (q.length && Math.abs(q[q.length - 1]) < 1e-15) q.pop();
    const p = q.length; if (!p) return { radio: 0, raices: [] };
    if (p === 1) return { radio: Math.abs(q[0]), raices: [{ re: q[0], im: 0 }] };
    const c = [1, ...q.map(v => -v)], ev = x => c.reduce((a, ci) => ({ re: a.re * x.re - a.im * x.im + ci, im: a.re * x.im + a.im * x.re }), { re: 0, im: 0 });
    const R = 1 + Math.max(...q.map(Math.abs));
    let z = Array.from({ length: p }, (_, k) => ({ re: R * 0.9 * Math.cos(2 * Math.PI * k / p + 0.4), im: R * 0.9 * Math.sin(2 * Math.PI * k / p + 0.4) }));
    for (let it = 0; it < 2000; it++) { let mx = 0;
      z = z.map((zi, i) => { let d = { re: 1, im: 0 }; z.forEach((zj, j) => { if (i !== j) { const a = zi.re - zj.re, b = zi.im - zj.im; d = { re: d.re * a - d.im * b, im: d.re * b + d.im * a }; } });
        const f = ev(zi), d2 = d.re * d.re + d.im * d.im || 1e-300, w = { re: (f.re * d.re + f.im * d.im) / d2, im: (f.im * d.re - f.re * d.im) / d2 }; mx = Math.max(mx, Math.hypot(w.re, w.im)); return { re: zi.re - w.re, im: zi.im - w.im }; });
      if (mx < 1e-13) break; }
    return { radio: Math.max(...z.map(x => Math.hypot(x.re, x.im))), raices: z };
  }
  const TOL_RAIZ = 1e-6;
  /* v79 (auditoría técnica v78, R07): con raíces repetidas, como (z − 1)³ o (z − 0,984375)⁸, cualquier método de raíces en punto
     flotante pierde precisión (el error crece como ε^(1/m)) y podía declarar explosivo un modelo con raíz unitaria o estable. El
     estado ahora sale de una prueba exacta que no busca raíces: Schur–Cohn en aritmética racional (BigInt) sobre los coeficientes
     tal como están en memoria. Se pregunta si todas las raíces tienen módulo menor que 1 − δ y menor que 1 + δ, con δ = 2^−20
     (unos 0,95 millonésimos): sí → converge; no a 1 + δ → explosivo; en el medio → raíz unitaria. El radio informado se afina con
     la misma prueba (bisección) cuando las raíces numéricas no coinciden con el estado. Hasta 20 rezagos la prueba tarda menos de
     medio segundo; con más, se usa el cálculo numérico y, si queda en la franja de incertidumbre, el estado es «indeterminado» y no
     se interpreta el largo plazo. */
  const DELTA_EXP = 20n, P_EXACTO = 20;
  function fraccion(x) { // un double como entero por potencia de 2: x = m · 2^e
    if (x === 0) return [0n, 0]; const dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, x); const hi = dv.getUint32(0), lo = dv.getUint32(4);
    const sg = hi >>> 31 ? -1n : 1n, ex = (hi >>> 20) & 0x7ff; let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo), e;
    if (ex === 0) e = -1074; else { m |= 1n << 52n; e = ex - 1075; } return [sg * m, e]; }
  const mcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; }, absB = a => a < 0n ? -a : a;
  // ¿todas las raíces de z^p − φ1·z^(p−1) − … − φp tienen módulo menor que num/den? (Schur–Cohn–Jury exacto, sin divisiones)
  function todasDentro(phi, num, den) {
    const p = phi.length, fr = [1, ...phi.map(v => -v)].map(fraccion), emin = Math.min(...fr.map(f => f[1]));
    let a = new Array(p + 1);
    for (let i = 0; i <= p; i++) { const j = p - i; a[j] = (fr[i][0] << BigInt(fr[i][1] - emin)) * num ** BigInt(j) * den ** BigInt(p - j); }
    for (let m = p; m > 0; m--) {
      if (absB(a[0]) >= absB(a[m])) return false;
      const b = new Array(m); for (let j = 0; j < m; j++) b[j] = a[m] * a[j + 1] - a[0] * a[m - 1 - j];
      let g = 0n; for (const v of b) g = mcd(g, v); if (g > 1n) for (let j = 0; j < m; j++) b[j] /= g;
      a = b;
    }
    return true;
  }
  function radioExacto(phi, lo, hi) { // bisección del radio entre lo y hi con la prueba exacta (precisión 2^−30)
    const D = 1n << 30n; let L = BigInt(Math.floor(lo * 2 ** 30)), H = BigInt(Math.ceil(hi * 2 ** 30)) + 1n;
    if (todasDentro(phi, L, D)) L = 0n; if (!todasDentro(phi, H, D)) return null;
    for (let i = 0; i < 64 && H - L > 1n; i++) { const M = (L + H) / 2n; if (todasDentro(phi, M, D)) H = M; else L = M; }
    return Number(H) / 2 ** 30; }
  /* v81 (auditoría técnica v80, N08): el radio se verifica con la prueba exacta. Si el numérico queda dentro de ±eps (relativo) del
     verdadero se conserva; si no (raíces repetidas o agrupadas, donde Durand–Kerner pierde precisión), se acota por bisección exacta
     hasta ese margen. eps = 5·10⁻⁶ deja bien el quinto decimal, más de lo que se muestra. */
  function afinarRadio(q, r0, eps = 5e-6) {
    if (!(r0 > 1e-12) || !Number.isFinite(r0)) return r0;
    const D = 1n << 30n, S = 2 ** 30, dentro = x => todasDentro(q, BigInt(Math.max(1, Math.round(x * S))), D);
    let lo = r0 * (1 - eps), hi = r0 * (1 + eps) + 2 ** -30;
    const okHi = dentro(hi), okLo = dentro(lo);
    if (okHi && !okLo) return r0;
    if (!okHi) { let k = 0; lo = hi; hi = hi * 1.5 + 0.01; while (!dentro(hi) && k++ < 60) { lo = hi; hi *= 2; } }
    else { let k = 0; hi = lo; lo = lo / 1.5; while (lo > 1e-9 && dentro(lo) && k++ < 80) { hi = lo; lo /= 2; } if (lo <= 1e-9) return 0; }
    for (let k = 0; k < 80 && hi - lo > eps * hi; k++) { const m = (lo + hi) / 2; if (dentro(m)) hi = m; else lo = m; }
    return (lo + hi) / 2;
  }
  function estabilidadArdl(phi) {
    let q = phi.slice(); while (q.length && q[q.length - 1] === 0) q.pop();
    const { radio: rNum, raices } = radioCompanera(q);
    if (!q.length) return { radio: 0, raices: [], metodo: "exacto", estable: true, estado: "converge" };
    if (q.length <= P_EXACTO && q.every(Number.isFinite)) {
      const D = 1n << DELTA_EXP, bajo = todasDentro(q, D - 1n, D), alto = bajo || todasDentro(q, D + 1n, D);
      const estado = bajo ? "converge" : alto ? "raíz unitaria" : "explosivo", d = 2 ** -20;
      const coincide = estado === "converge" ? rNum < 1 - d : estado === "explosivo" ? rNum > 1 + d : Math.abs(rNum - 1) <= d;
      let radio = estado === "raíz unitaria" ? 1 : afinarRadio(q, rNum);
      const coincide2 = estado === "converge" ? radio < 1 - d : estado === "explosivo" ? radio > 1 + d : true;
      if (!coincide || !coincide2) { const r = estado === "converge" ? radioExacto(q, 0, 1 - d) : estado === "explosivo" ? radioExacto(q, 1 + d, Math.max(2, 2 * rNum)) : 1; if (r != null) radio = estado === "raíz unitaria" ? 1 : afinarRadio(q, r); }
      return { radio, raices, metodo: "exacto", estable: estado === "converge", estado };
    }
    // más de 20 rezagos: cálculo numérico con su incertidumbre (se repite con los coeficientes perturbados en 1e−12)
    const r2 = radioCompanera(q.map((v, i) => v * (1 + (i % 2 ? 1e-12 : -1e-12)))).radio, inc = Math.max(1e-9, 10 * Math.abs(r2 - rNum));
    const estado = rNum < 1 - TOL_RAIZ - inc ? "converge" : rNum > 1 + TOL_RAIZ + inc ? "explosivo" : inc < TOL_RAIZ && Math.abs(rNum - 1) <= TOL_RAIZ ? "raíz unitaria" : "indeterminado";
    return { radio: rNum, raices, metodo: "numérico", incertidumbre: inc, estable: estado === "converge", estado };
  }
  // autovalores de una matriz simétrica (Jacobi cíclico)
  function autovalores(M) { const n = M.length, A = M.map(r => r.slice()); for (let it = 0; it < 100; it++) { let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2; if (off < 1e-22) break; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { if (Math.abs(A[p][q]) < 1e-300) continue; const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s2 = t * c; for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s2 * aqk; A[q][k] = s2 * apk + c * aqk; } for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s2 * akq; A[k][q] = s2 * akp + c * akq; } } } return A.map((r, i) => r[i]); }

  /* ---------- preparación: convertir a la frecuencia del modelo ---------- */
  function aFrecuencia(N, s, dest, regla) {
    const f = fr(s); if (!f) throw Error(s.meta.titulo + ": frecuencia desconocida.");
    if (f === dest) return s;
    if (PASO[f] > PASO[dest] || f === "D" && false) throw Error(s.meta.titulo + " es " + ({ M: "mensual", T: "trimestral", S: "semestral", A: "anual" })[f] + ": elegí esa frecuencia (o una menor) para el modelo. Pasar una serie a una frecuencia mayor sería inventar datos.");
    return N.convertir(s, FREC[dest], regla);
  }

  /* ---------- estimación ---------- */
  // spec: {metodo, frecuencia, y:{serie,tr,nombre,regla}, x:[{serie,tr,nombre,regla,rezagos:[..],rol:"ex"|"en"|"z"}], ylags (n),
  //        dummies:[...], estacionales:bool, constante:bool, desde, hasta, se, hacLags, ardl:{p,q}, ordenBG}
  function estimar(E, N, spec) {
    const metodo = spec.metodo || "mco"; let zMat = null;
    if (!["mco", "mcgf", "mc2e", "ardl"].includes(metodo)) throw Error("Modelo no disponible en el constructor: " + metodo);
    if (!spec.y || !spec.y.serie) throw Error("Elegí la variable dependiente.");
    const fY = fr(spec.y.serie), dest = spec.frecuencia || fY;
    const yS = aFrecuencia(N, spec.y.serie, dest, spec.y.regla || "media");
    const xs = (spec.x || []).map(x => ({ ...x, s: aFrecuencia(N, x.serie, dest, x.regla || "media") }));
    if (!xs.length && !(spec.ylags > 0) && !(spec.dummies || []).length && !spec.estacionales && metodo !== "ardl") throw Error("Agregá al menos una variable explicativa, un rezago de la dependiente o una dummy.");
    const constante = spec.constante !== false || metodo !== "mco";
    // columnas de la muestra
    const cols = [{ serie: yS, rol: "Y", transformacion: spec.y.tr || "niv" }], nombres = [], tipos = [];
    const nomY = spec.y.nombre || yS.meta.titulo;
    let p = 0, q = 0;
    if (metodo === "ardl") { p = Number(spec.ardl && spec.ardl.p || 1); q = Number(spec.ardl && spec.ardl.q != null ? spec.ardl.q : 1); if (!(p >= 1 && p <= 12 && q >= 0 && q <= 12)) throw Error("ARDL: elegí p entre 1 y 12 y q entre 0 y 12."); }
    const ylags = metodo === "ardl" ? p : Math.max(0, Math.min(12, Math.round(spec.ylags || 0)));
    for (let l = 1; l <= ylags; l++) { cols.push({ serie: yS, rol: "YL" + l, transformacion: spec.y.tr || "niv", rezago: l }); nombres.push(nomY + " (t−" + l + ")"); tipos.push({ tipo: "ylag", l }); }
    xs.forEach((x, i) => {
      const rz = metodo === "ardl" ? Array.from({ length: q + 1 }, (_, l) => l) : (x.rezagos && x.rezagos.length ? x.rezagos : [0]);
      rz.forEach(l => { cols.push({ serie: x.s, rol: "X" + i + "L" + l, transformacion: x.tr || "niv", rezago: l }); nombres.push((x.nombre || x.s.meta.titulo) + (l ? " (t−" + l + ")" : " (t)")); tipos.push({ tipo: "x", i, l, rol: x.rol || "ex" }); });
    });
    const dums = (spec.dummies || []).concat(spec.estacionales ? estacionales(dest) : []);
    dums.forEach((d, j) => { const s = dummy(d, yS); cols.push({ serie: s, rol: "D" + j, transformacion: "niv" }); nombres.push(s.meta.titulo); tipos.push({ tipo: "dummy", d }); });
    if (cols.length > 40) throw Error("Demasiadas columnas: reducí rezagos o dummies.");
    const m = N.muestra(cols, { desde: spec.desde || null, hasta: spec.hasta || null, exploratorio: true, inferenciaConvencional: true });
    const n = m.filas.length, y = m.columnas[0], R = m.filas.map(r => r.slice(1));
    if (n < 8) throw Error("La muestra común tiene " + n + " observaciones: muy pocas para estimar.");
    // columnas constantes o repetidas
    for (let j = 0; j < R[0].length; j++) {
      const c = R.map(r => r[j]); if (new Set(c).size === 1) throw Error(nombres[j] + " es constante en la muestra: quitala o ampliá el período.");
      for (let k2 = 0; k2 < j; k2++) if (c.every((v, i) => v === R[i][k2])) throw Error(nombres[j] + " repite exactamente a " + nombres[k2] + ".");
    }
    const step = dest === "T" ? 3 : 1, time = m.time.map(t => dest === "T" ? t * 3 + 2 : t);
    const se = spec.se || "hac";
    let fit, X, names, inst = null, extra = {};
    if (metodo === "mc2e") {
      const en = tipos.map((t, j) => t.tipo === "x" && t.rol === "en" ? j : -1).filter(j => j >= 0), zz = tipos.map((t, j) => t.tipo === "x" && t.rol === "z" ? j : -1).filter(j => j >= 0);
      const ex = tipos.map((t, j) => t.tipo !== "x" || t.rol === "ex" ? j : -1).filter(j => j >= 0);
      if (!en.length) throw Error("MC2E: marcá al menos una explicativa como endógena.");
      if (zz.length < en.length) throw Error("MC2E: hacen falta al menos tantos instrumentos como endógenas (" + en.length + ").");
      X = R.map(r => [1, ...ex.map(j => r[j]), ...en.map(j => r[j])]); const Z = R.map(r => [1, ...ex.map(j => r[j]), ...zz.map(j => r[j])]); zMat = Z;
      names = ["Constante", ...ex.map(j => nombres[j]), ...en.map(j => nombres[j])];
      fit = E.tsls(y, X, Z, null, { se: se === "hac" ? "hac" : "hc1", time: m.time, lags: se === "hac" ? spec.hacLags : undefined });
      if (!fit || !fit.b) throw Error(E.olsErr || "MC2E no estimable con esta especificación.");
      // primera etapa: F de los instrumentos excluidos para cada endógena
      extra.primeraEtapa = en.map(j => { const yy = R.map(r => r[j]), full = E.ols(yy, Z, { se: "clasico" }), res = E.ols(yy, R.map(r => [1, ...ex.map(k => r[k])]), { se: "clasico" }); if (!full || !res) return { nombre: nombres[j], F: null }; const sr = res.resid.reduce((a, v) => a + v * v, 0), su = full.resid.reduce((a, v) => a + v * v, 0), l = zz.length; const F = ((sr - su) / l) / (su / (n - Z[0].length)); return { nombre: nombres[j], F, p: root.ECO_ST ? root.ECO_ST.pF(F, l, n - Z[0].length) : null, debil: F < 10 }; });
      inst = zz.map(j => nombres[j]);
    } else {
      X = R.map(r => constante ? [1, ...r] : r.slice()); names = (constante ? ["Constante"] : []).concat(nombres);
      fit = metodo === "mcgf" ? E.fgls(y, X) : E.ols(y, X, { se, time: m.time, lags: spec.hacLags, influence: true });
      if (!fit || !fit.b || !fit.b.every(Number.isFinite)) throw Error(E.olsErr || "El modelo no se puede estimar: revisá si hay variables colineales.");
    }
    const k = fit.b.length, df = fit.df != null ? fit.df : n - k, resid = fit.resid || y.map((v, i) => v - X[i].reduce((s2, x, j) => s2 + x * fit.b[j], 0)), fitted = y.map((v, i) => v - resid[i]);
    const sse = resid.reduce((a, v) => a + v * v, 0), ybar = y.reduce((a, v) => a + v, 0) / n, sst = y.reduce((a, v) => a + (v - ybar) ** 2, 0), syy = y.reduce((a, v) => a + v * v, 0);
    const hayC = names[0] === "Constante", r2 = hayC ? 1 - sse / sst : 1 - sse / syy, r2aj = 1 - (1 - r2) * (n - (hayC ? 1 : 0)) / (n - k);
    const tc = tCrit(E, df), V = fit.V || null, sev = fit.se || (V ? V.map((r, i) => Math.sqrt(r[i])) : null);
    const coef = names.map((nm, i) => ({ nombre: nm, b: fit.b[i], ee: sev ? sev[i] : null, t: sev ? fit.b[i] / sev[i] : null, p: sev ? E.pT(Math.abs(fit.b[i] / sev[i]), df) : null, li: sev ? fit.b[i] - tc * sev[i] : null, ls: sev ? fit.b[i] + tc * sev[i] : null }));
    const idxF = names.map((_, i) => i).filter(i => !(hayC && i === 0)), w = V && idxF.length ? wald(fit.b, V, idxF) : null;
    const F = w != null ? { F: w / idxF.length, gl: [idxF.length, df], p: root.ECO_ST ? root.ECO_ST.pF(w / idxF.length, idxF.length, df) : null } : null;
    const sigma = Math.sqrt(sse / df), ll = -n / 2 * (Math.log(2 * Math.PI) + Math.log(sse / n) + 1), aic = -2 * ll + 2 * k, bic = -2 * ll + Math.log(n) * k;
    // largo plazo: ARDL y cualquier modelo con la dependiente rezagada (método delta)
    const iY = names.map((nm, i) => tipos[i - (hayC ? 1 : 0)] && tipos[i - (hayC ? 1 : 0)].tipo === "ylag" ? i : -1).filter(i => i >= 0);
    if (iY.length && metodo !== "mc2e") {
      const sY = iY.reduce((a, i) => a + fit.b[i], 0), den = 1 - sY;
      const phi = []; iY.forEach(i => { const t = tipos[i - (hayC ? 1 : 0)]; phi[t.l - 1] = fit.b[i]; }); for (let l = 0; l < phi.length; l++) if (phi[l] == null) phi[l] = 0;
      const est = estabilidadArdl(phi); extra.dinamica = { radio: est.radio, estado: est.estado, estable: est.estable, metodo: est.metodo, sumaPhi: sY, rezagos: phi.length };
      extra.largoPlazo = xs.map((x, xi) => {
        const ix = names.map((nm, i) => { const t = tipos[i - (hayC ? 1 : 0)]; return t && t.tipo === "x" && t.i === xi ? i : -1; }).filter(i => i >= 0);
        const sX = ix.reduce((a, i) => a + fit.b[i], 0), val = sX / den; let ee = null;
        if (V) { const g = names.map((_, i) => ix.includes(i) ? 1 / den : iY.includes(i) ? sX / (den * den) : 0); let v = 0; for (let a = 0; a < g.length; a++) for (let c = 0; c < g.length; c++) v += g[a] * V[a][c] * g[c]; ee = Math.sqrt(Math.max(v, 0)); }
        // con un sistema que no converge, el cociente no es un equilibrio: no se informa ni el efecto ni su intervalo
        const ok = est.estable && Math.abs(den) > 1e-9;
        return { nombre: x.nombre || x.s.meta.titulo, valor: ok ? val : null, ee: ok ? ee : null, inercia: sY, estable: est.estable, radio: est.radio, estado: est.estado };
      });
    }
    // diagnósticos
    const diag = {};
    const Xd = metodo === "mc2e" ? X : X;
    try { if (metodo !== "mc2e" && E.bgTest) { const mo = E.bgMaxOrder(time, step, k), ord = Math.min(spec.ordenBG || (dest === "M" ? 12 : dest === "T" ? 4 : 1), mo || 0); diag.bg = ord ? E.bgTest({ ...fit, resid, n, k, w: null }, Xd, time, step, ord) : null; } } catch (e) { diag.bg = { err: e.message }; }
    try { if (hayC && E.bpTest) { const fc = E.ols(y, X, { se: "clasico" }); diag.bp = E.bpTest(fc, X); diag.white = E.whiteTest ? E.whiteTest(fc, X) : null; } } catch (_) {}
    try { const z = resid, mu = 0, s2 = z.reduce((a, v) => a + v * v, 0) / n, sk = z.reduce((a, v) => a + v ** 3, 0) / n / Math.pow(s2, 1.5), ku = z.reduce((a, v) => a + v ** 4, 0) / n / (s2 * s2), JB = n / 6 * (sk * sk + (ku - 3) ** 2 / 4); diag.jb = { JB, p: root.ECO_ST ? root.ECO_ST.pChi2(JB, 2) : null, asimetria: sk, curtosis: ku }; } catch (_) {}
    try { if (E.vif && X[0].length > (hayC ? 2 : 1)) diag.vif = E.vif(X, names, { intercept: hayC ? 0 : -1 }); } catch (_) {}
    try { if (root.ECO_ST) { const L = Math.max(4, Math.min(24, Math.floor(n / 2) - 1)); diag.acf = root.ECO_ST.acf(resid, L); diag.pacf = root.ECO_ST.pacf(resid, L); } } catch (_) {}
    // raíz unitaria de cada variable del modelo, en la muestra efectiva (ADF con AIC y KPSS)
    try { if (root.ECO_ST && n >= 20) { const vars = [{ nombre: nomY, v: y }].concat(xs.map((x, xi) => { const j = tipos.findIndex(t => t.tipo === "x" && t.i === xi); return { nombre: x.nombre || x.s.meta.titulo, v: R.map(r => r[j]) }; })); diag.raiz = vars.map(z => { try { const a = root.ECO_ST.adf(z.v), kp = root.ECO_ST.kpss(z.v); return { nombre: z.nombre, adf: a.p, kpss: kp.p, estacionaria: a.p <= 0.05 && kp.p >= 0.05, raiz: a.p > 0.05 && kp.p < 0.05 }; } catch (e) { return { nombre: z.nombre, err: e.message }; } }); } } catch (_) {}
    const avisos = [].concat(fit.warn || [], m.riesgo_metodologico ? [m.riesgo_metodologico.advertencia] : []);
    if (m.diagnostico && m.diagnostico.descartadas) avisos.push("Se descartaron " + m.diagnostico.descartadas + " períodos sin dato en todas las variables.");
    // Durbin-Watson y número de condición de X con columnas de norma 1 (Belsley): raíz del cociente entre el autovalor mayor y el menor de X'X
    const dw = resid.length > 2 ? resid.slice(1).reduce((s2, e, i) => s2 + (e - resid[i]) ** 2, 0) / resid.reduce((s2, e) => s2 + e * e, 0) : null;
    let cond = null; try { const kk = X[0].length, nr = Array.from({ length: kk }, (_, j) => Math.sqrt(X.reduce((s2, r) => s2 + r[j] * r[j], 0))); if (kk > 1 && nr.every(v => v > 0)) { const M = Array.from({ length: kk }, (_, a) => Array.from({ length: kk }, (_, b) => X.reduce((s2, r) => s2 + r[a] * r[b], 0) / (nr[a] * nr[b]))), ev = autovalores(M); cond = Math.sqrt(Math.max(...ev) / Math.max(1e-300, Math.min(...ev))); } } catch (_) { cond = null; }
    return { Z: zMat, dw, cond, metodo, frecuencia: dest, fechas: m.fechas, etiquetas: m.fechas.map(d => etiqueta(d, dest)), time, step, n, k, df, y, fitted, resid, X, nombres: names, coef, r2, r2aj, r2tipo: hayC ? "centrado" : "sin centrar (modelo sin constante)", F, sigma, aic, bic, tipoErrores: fit.tipo || (metodo === "mc2e" ? (se === "hac" ? "HAC (Newey-West)" : "robustos (HC1)") : metodo === "mcgf" ? "MCGF" : se), diag, extra, avisos, instrumentos: inst, ecuacion: ecuacion(spec, names.filter(x => x !== "Constante"), hayC, metodo), cols: cols.map(c => ({ id: c.serie.meta.id, titulo: c.serie.meta.titulo, tr: c.transformacion, rezago: c.rezago || 0 })), datos: { fechas: m.fechas, columnas: m.columnas, nombres: [nomY].concat(nombres) } };
  }

  function ecuacion(spec, nombres, hayC, metodo) {
    const tr = { niv: "", log: "ln ", vp: "Δ% ", vi: "Δ% interanual ", dif: "Δ ", b100: "" };
    const Y = (tr[spec.y.tr || "niv"] || "") + (spec.y.nombre || spec.y.serie.meta.titulo);
    const terms = (hayC ? ["c"] : []).concat(nombres.map((n, i) => "β" + (i + 1) + "·" + n));
    return Y + " = " + terms.join(" + ") + " + ε" + (metodo === "mc2e" ? "  (MC2E)" : "");
  }

  // Script de Python (statsmodels) y do-file de Stata que reproducen la estimación con los datos de la muestra
  function scripts(r) {
    const cols = r.datos.nombres.map((nm, i) => "v" + i), rows = r.datos.fechas.map((d, i) => [d].concat(r.datos.columnas.map(c => c[i])));
    const csv = ["fecha," + cols.join(",")].concat(rows.map(x => x.join(","))).join("\n");
    const leyenda = r.datos.nombres.map((nm, i) => "# v" + i + " = " + nm).join("\n");
    const hayC = r.nombres[0] === "Constante", cov = /HAC/.test(r.tipoErrores) ? "cov_type='HAC', cov_kwds={'maxlags': " + ((r.tipoErrores.match(/(\d+) rezagos/) || [0, 4])[1]) + "}" : /HC1/.test(r.tipoErrores) ? "cov_type='HC1'" : /HC2/.test(r.tipoErrores) ? "cov_type='HC2'" : /HC3/.test(r.tipoErrores) ? "cov_type='HC3'" : "";
    const py = "# Reproduce el modelo del constructor de Economía Argentina (" + r.metodo.toUpperCase() + ")\n" + leyenda + "\nimport io, pandas as pd, statsmodels.api as sm\ndatos = pd.read_csv(io.StringIO('''" + csv + "'''), parse_dates=['fecha'])\n" +
      "y = datos['v0']\nX = datos[[" + cols.slice(1).map(c => "'" + c + "'").join(", ") + "]]\n" + (hayC ? "X = sm.add_constant(X)\n" : "") + (r.metodo === "mc2e" ? "# MC2E: estimá con linearmodels.iv.IV2SLS indicando endógenas e instrumentos\n" : "") +
      "modelo = sm.OLS(y, X).fit(" + cov + ")\nprint(modelo.summary())\n";
    const st = "* Reproduce el modelo del constructor de Economía Argentina (" + r.metodo.toUpperCase() + ")\n" + r.datos.nombres.map((nm, i) => "* v" + i + " = " + nm).join("\n") + "\nclear\ninput str10 fecha " + cols.map(c => "double " + c).join(" ") + "\n" + rows.map(x => '"' + x[0] + '" ' + x.slice(1).join(" ")).join("\n") + "\nend\n" +
      "regress v0 " + cols.slice(1).join(" ") + (hayC ? "" : ", noconstant") + (/HC/.test(r.tipoErrores) ? (hayC ? ", vce(robust)" : " vce(robust)") : "") + "\n" + (/HAC/.test(r.tipoErrores) ? "* Para errores HAC: gen t = _n\ntsset t\nnewey v0 " + cols.slice(1).join(" ") + ", lag(" + ((r.tipoErrores.match(/(\d+) rezagos/) || [0, 4])[1]) + ")\n" : "");
    return { csv, py, stata: st };
  }

  /* ---------- espacio de variables (v35): las series del usuario, preparadas una sola vez para todos los modelos ----------
     Cada variable: {serie (nativa), nombre, origen, base: "orig"|"real"|"desest"|"realdesest", tr, regla}.
     Orden de cálculo, siempre el mismo: 1) descontar la inflación (en la frecuencia original), 2) desestacionalizar,
     3) pasar a la frecuencia común con la regla declarada, 4) transformar. Las cuentas están en nucleo_series.js y motor_nativo.js. */
  const TRF = { niv: "sin transformar", log: "logaritmo natural: ln x(t)", vp: "variación % contra el período anterior: 100 · [x(t) / x(t−1) − 1]", vi: "variación % interanual: 100 · [x(t) / x(t−s) − 1]", dif: "diferencia: x(t) − x(t−1)", dlog: "diferencia logarítmica ×100: 100 · [ln x(t) − ln x(t−1)]", b100: "índice base 100: 100 · x(t) / x(base)" };
  const FRN = { D: "diaria", M: "mensual", T: "trimestral", S: "semestral", A: "anual" };
  function etapaBase(N, NU, v, ipc) {
    let s = v.serie; const pasos = [];
    if (v.base === "real" || v.base === "realdesest") {
      if (!ipc) throw Error("No está disponible el IPC para descontar la inflación.");
      try { s = N.deflactar(s, ipc); } catch (e) { throw Error(v.nombre + ": no se puede descontar la inflación. " + e.message); }
      pasos.push("Descontada la inflación con el IPC (" + s.meta.deflactacion.regla + "), en pesos de " + s.meta.deflactacion.base);
    }
    if (v.base === "desest" || v.base === "realdesest") {
      const f = fr(s); if (f !== "M" && f !== "T") throw Error(v.nombre + ": la desestacionalización se aplica a series mensuales o trimestrales.");
      const obs = N.preparar(s).obs, d = NU.desestacionalizar(obs.map(o => o[1]), i => f === "T" ? Math.floor((+obs[i][0].slice(5, 7) - 1) / 3) : +obs[i][0].slice(5, 7) - 1, f === "T" ? 4 : 12);
      s = { ...s, meta: { ...s.meta, id: s.meta.id + ":desest", titulo: s.meta.titulo + " · desestacionalizada", derivacion: { tipo: "desestacionalizacion", metodo: "clásico " + d.tipo, factores: d.factores } }, observaciones: obs.map((o, i) => [o[0], d.valores[i]]) };
      pasos.push("Desestacionalizada por el método clásico " + d.tipo + " (razón a la media móvil centrada)");
    }
    return { serie: s, pasos };
  }
  const frecMenor = vars => vars.map(v => fr(v.serie)).reduce((a, f) => (PASO[f] || 1) > (PASO[a] || 1) ? f : a, "M");
  function espacio(E, N, vars, op = {}) {
    if (!vars.length) throw Error("Agregá al menos una variable.");
    const NU = op.NU || root.ECO_NUCLEO, f = !op.frec || op.frec === "auto" ? (frecMenor(vars) === "D" ? "M" : frecMenor(vars)) : op.frec;
    const prep = vars.map(v => {
      const b = etapaBase(N, NU, v, op.ipc), fo = fr(b.serie), pasos = b.pasos.slice();
      const s2 = aFrecuencia(N, b.serie, f, v.regla || "media");
      if (fo !== f) { const rs = N.reglas(b.serie.meta.frecuencia, FREC[f]) || [], t = (rs.find(r => r[0] === (v.regla || "media")) || [0, v.regla])[1]; pasos.push("Frecuencia: " + FRN[fo] + " → " + FRN[f] + " (" + t + ")"); }
      const tr = new Map(N.transformar(s2, v.tr || "niv").filter(o => o[1] != null && isFinite(o[1])));
      pasos.push("Transformación: " + TRF[v.tr || "niv"]);
      return { v, tr, pasos, fuente: v.serie.meta.id };
    });
    const desde = op.desde || "0000", hasta = op.hasta || "9999";
    const fechas = [...prep[0].tr.keys()].filter(d => d >= desde && d <= hasta && prep.every(p => p.tr.has(d))).sort();
    return { f, fechas, etiquetas: fechas.map(d => etiqueta(d, f)), columnas: prep.map(p => fechas.map(d => p.tr.get(d))), nombres: vars.map(v => v.etiqueta || v.nombre),
      propias: prep.map(p => { const ds = [...p.tr.keys()].filter(d => d >= desde && d <= hasta).sort(); return { fechas: ds, valores: ds.map(d => p.tr.get(d)) }; }),
      receta: prep.map(p => ({ nombre: p.v.etiqueta || p.v.nombre, origen: p.v.origen, id: p.fuente, pasos: p.pasos })) };
  }
  // tramo continuo más largo de la muestra común (para VAR, cointegración y pronóstico)
  function continuo(esp) {
    const m = esp.fechas.map(mesDe), p = PASO[esp.f]; let best = [0, -1], s0 = 0;
    for (let i = 1; i <= m.length; i++) if (i === m.length || m[i] - m[i - 1] !== p) { if (i - 1 - s0 > best[1] - best[0]) best = [s0, i - 1]; s0 = i; }
    const sl = a => a.slice(best[0], best[1] + 1);
    return { ...esp, fechas: sl(esp.fechas), etiquetas: sl(esp.etiquetas), columnas: esp.columnas.map(sl), cortados: esp.fechas.length - (best[1] - best[0] + 1) };
  }

  /* ---------- estadística descriptiva ---------- */
  function descriptiva(x) {
    const v = x.filter(z => z != null && isFinite(z)), n = v.length; if (!n) return { n: 0 };
    const m = v.reduce((a, b) => a + b, 0) / n, o = v.slice().sort((a, b) => a - b), q = p => { const h = (n - 1) * p, l = Math.floor(h); return o[l] + (h - l) * ((o[l + 1] ?? o[l]) - o[l]); };
    const m2 = v.reduce((a, b) => a + (b - m) ** 2, 0) / n, m3 = v.reduce((a, b) => a + (b - m) ** 3, 0) / n, m4 = v.reduce((a, b) => a + (b - m) ** 4, 0) / n;
    return { n, media: m, mediana: q(0.5), p25: q(0.25), p75: q(0.75), desvio: n > 1 ? Math.sqrt(m2 * n / (n - 1)) : null, min: o[0], max: o[n - 1], asimetria: m2 > 0 ? m3 / m2 ** 1.5 : null, curtosis: m2 > 0 ? m4 / m2 ** 2 : null };
  }
  function correlacion(a, b) { const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null; }
  function correlaciones(E, cols) { const n = cols[0] ? cols[0].length : 0; return cols.map(a => cols.map(b => { const r = correlacion(a, b); if (r == null || n < 3) return { r, p: null }; const t = Math.abs(r) >= 1 ? Infinity : r * Math.sqrt((n - 2) / (1 - r * r)); return { r, p: isFinite(t) ? E.pT(Math.abs(t), n - 2) : 0 }; })); }
  function histograma(x, k) { const v = x.filter(z => z != null && isFinite(z)), n = v.length; if (!n) return { bordes: [], cuenta: [] }; k = k || Math.max(5, Math.min(30, Math.ceil(Math.log2(n) + 1))); const lo = Math.min(...v), hi = Math.max(...v), w = (hi - lo) / k || 1, c = Array(k).fill(0); v.forEach(z => c[Math.min(k - 1, Math.floor((z - lo) / w))]++); return { bordes: Array.from({ length: k + 1 }, (_, i) => lo + i * w), cuenta: c }; }

  /* ---------- VAR con las variables del espacio ---------- */
  function var_(E, ST, esp, op = {}) {
    const K = esp.columnas.length, T = esp.fechas.length; if (K < 2 || K > 4) throw Error("El VAR usa de 2 a 4 variables.");
    const Y = esp.fechas.map((_, i) => esp.columnas.map(c => c[i])), maxl = Math.max(1, Math.min(op.maxlags || (esp.f === "T" ? 8 : 12), Math.floor((T - K - 1) / (1 + K)) - 1));
    if (T < 30) throw Error("La muestra continua tiene " + T + " períodos: hacen falta al menos 30 para un VAR.");
    const so = ST.selectOrder(Y, maxl), p = op.crit === "fijo" ? Math.max(1, Math.min(maxl, Math.round(op.p || 1))) : Math.max(1, so.sel[op.crit || "aic"]);
    const H = op.H || (esp.f === "T" ? 12 : 24), r = E.varRun(Y, p, H, op.reps || 300); if (!r) throw Error(E.olsErr || "El VAR no se puede estimar con esta muestra.");
    const gr = []; for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) if (i !== j) { const g = ST.granger(Y, p, i, j); gr.push({ causa: j, efecto: i, F: g.F, gl: g.gl, p: g.p }); }
    return { p, so, H, K, T, irf: r.irf, banda: r.band, reps: r.reps, estable: r.stable, rho: r.rho, granger: gr, nombres: esp.nombres };
  }

  /* ---------- pronóstico AR(p) y backtesting ---------- */
  function ajusteAR(E, y, p) { const rows = [], ys = []; for (let t = p; t < y.length; t++) { const x = [1]; for (let l = 1; l <= p; l++) x.push(y[t - l]); rows.push(x); ys.push(y[t]); } const r = E.ols(ys, rows, { se: "clasico" }); return r && r.b.every(Number.isFinite) ? r : null; }
  function puntoAR(b, y, h) { const z = y.slice(), out = []; for (let k = 0; k < h; k++) { let v = b[0]; for (let l = 1; l < b.length; l++) v += b[l] * z[z.length - l]; z.push(v); out.push(v); } return out; }
  function pronostico(E, y, op = {}) {
    const n = y.length, pmax = Math.max(1, Math.min(op.pmax || 12, Math.floor(n / 5)));
    let p = op.p; const ics = [];
    if (!p) { for (let q = 1; q <= pmax; q++) { const yy = y.slice(pmax - q), r = ajusteAR(E, yy, q); if (!r) { ics.push(null); continue; } const ssr = r.e.reduce((s, v) => s + v * v, 0), m = r.e.length; ics.push({ p: q, aic: m * Math.log(ssr / m) + 2 * (q + 1), bic: m * Math.log(ssr / m) + Math.log(m) * (q + 1) }); } const ok = ics.filter(Boolean); if (!ok.length) throw Error("No se pudo ajustar ningún AR con esta muestra."); p = ok.reduce((a, b) => b[op.crit || "aic"] < a[op.crit || "aic"] ? b : a).p; }
    const h = op.h || 12, fc = E.arForecast(y, p, h); if (fc.error) throw Error(fc.error);
    // backtesting de origen móvil: el modelo se reestima con los datos hasta cada origen y pronostica h pasos
    const nb = Math.min(op.origenes || 24, n - Math.max(30, 4 * p) - 1), bt = { h: Math.min(h, op.hBt || 6), origenes: 0, err: [], naive: [], media: [] };
    if (nb > 0) { for (let k = 0; k < bt.h; k++) { bt.err.push([]); bt.naive.push([]); bt.media.push([]); }
      for (let o = n - nb - bt.h + 1; o <= n - 1; o++) { if (o < 30) continue; const tr = y.slice(0, o), r = ajusteAR(E, tr, p); if (!r) continue; const pt = puntoAR(r.b, tr, bt.h), mu = tr.reduce((s, v) => s + v, 0) / tr.length; let uso = false;
        for (let k = 0; k < bt.h; k++) if (o + k < n) { bt.err[k].push(y[o + k] - pt[k]); bt.naive[k].push(y[o + k] - tr[tr.length - 1]); bt.media[k].push(y[o + k] - mu); uso = true; } if (uso) bt.origenes++; }
      const rmse = a => a.length ? Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length) : null, mae = a => a.length ? a.reduce((s, v) => s + Math.abs(v), 0) / a.length : null;
      bt.tabla = bt.err.map((a, k) => ({ h: k + 1, n: a.length, rmse: rmse(a), mae: mae(a), rmseNaive: rmse(bt.naive[k]), rmseMedia: rmse(bt.media[k]) })); }
    return { p, ics, ...fc, backtest: bt };
  }

  /* ---------- microdatos de la EPH: corte transversal (v35) ----------
     Bases: [{k: "AAAATq", q: base compacta certificada, a: columnas ampliadas alineadas (o null), factor: deflactor del ingreso}].
     Variables: las de la base compacta y, si están las ampliadas, hogar, jefatura, años de educación, rama, calificación, etc.
     Una variable categórica se convierte en dummies con la categoría base que elige el usuario; las interacciones multiplican
     las columnas de dos términos. Ponderación por PONDERA o PONDIIO (ingresos). Errores HC1, agrupados por hogar o por aglomerado. */
  const NE = { 1: "Primaria incompleta", 2: "Primaria completa", 3: "Secundaria incompleta", 4: "Secundaria completa", 5: "Superior incompleta", 6: "Superior completa", 7: "Sin instrucción" };
  const RGN = { 1: "GBA", 40: "NOA", 41: "NEA", 42: "Cuyo", 43: "Pampeana", 44: "Patagonia" };
  const CO = { 1: "Patrón o empleador", 2: "Cuenta propia", 3: "Asalariado", 4: "Trabajador familiar" };
  const EC = { 1: "Unido", 2: "Casado", 3: "Separado o divorciado", 4: "Viudo", 5: "Soltero" };
  const RM = "A Agro y pesca|B Minería|C Industria|D Electricidad y gas|E Agua y residuos|F Construcción|G Comercio|H Transporte|I Alojamiento y comidas|J Información y comunicación|K Finanzas|L Inmobiliarias|M Profesionales|N Servicios de apoyo|O Administración pública|P Enseñanza|Q Salud|R Arte y recreación|S Otros servicios|T Servicio doméstico|U Organismos extraterritoriales".split("|");
  const CL = { 1: "Profesional", 2: "Técnica", 3: "Operativa", 4: "No calificada" };
  const TM = { 1: "Hasta 5 personas", 2: "De 6 a 40", 3: "Más de 40" }, tmG = c => c >= 1 && c <= 5 ? 1 : c >= 6 && c <= 8 ? 2 : c >= 9 && c <= 12 ? 3 : null;
  const PE = { 1: "Estatal", 2: "Privado", 3: "Otro" };
  const ocup = (q, i) => q.es[i] === 1, asal = (q, i) => q.es[i] === 1 && q.co[i] === 3 && [1, 2].includes(q.fo[i]);
  const VARS_EPH = {
    lny: { n: "Log del ingreso de la ocupación principal", u: "log ARS", y: true, x: false, ing: true, univ: ocup, f: (q, i, a, fac) => q.es[i] === 1 && q.y[i] > 0 ? Math.log(q.y[i] * fac) : null },
    y: { n: "Ingreso de la ocupación principal", u: "ARS", y: true, x: false, ing: true, univ: ocup, f: (q, i, a, fac) => q.es[i] === 1 && q.y[i] > 0 ? q.y[i] * fac : null },
    lnyh: { n: "Log del ingreso por hora", u: "log ARS por hora", y: true, x: false, ing: true, univ: ocup, f: (q, i, a, fac) => q.es[i] === 1 && q.y[i] > 0 && q.h[i] > 0 ? Math.log(q.y[i] * fac / (q.h[i] * 4.33)) : null },
    h: { n: "Horas trabajadas por semana", u: "horas", y: true, x: true, univ: ocup, f: (q, i) => q.es[i] === 1 && q.h[i] > 0 && q.h[i] < 120 ? q.h[i] : null },
    activo: { n: "Participación laboral (activo)", u: "0/1", y: true, bin: true, x: false, f: (q, i) => [1, 2, 3].includes(q.es[i]) ? +(q.es[i] !== 3) : null },
    ocupado: { n: "Ocupación (ocupado)", u: "0/1", y: true, bin: true, x: false, f: (q, i) => [1, 2, 3].includes(q.es[i]) ? +(q.es[i] === 1) : null },
    desocupado: { n: "Desocupación (entre los activos)", u: "0/1", y: true, bin: true, x: false, f: (q, i) => [1, 2].includes(q.es[i]) ? +(q.es[i] === 2) : null },
    informal: { n: "Asalariado sin descuento jubilatorio", u: "0/1", y: true, bin: true, x: true, univ: asal, f: (q, i) => asal(q, i) ? +(q.fo[i] === 2) : null },
    edad: { n: "Edad", u: "años", x: true, f: (q, i) => q.ed[i] },
    mujer: { n: "Mujer", u: "0/1", x: true, bin: true, f: (q, i) => [1, 2].includes(q.sx[i]) ? +(q.sx[i] === 2) : null },
    ne: { n: "Nivel educativo", x: true, cat: NE, base: 4, f: (q, i) => NE[q.ne[i]] ? q.ne[i] : null },
    rg: { n: "Región", x: true, cat: RGN, base: 1, f: (q, i) => RGN[q.rg[i]] ? q.rg[i] : null },
    ag: { n: "Aglomerado", x: true, cat: "ag", base: 33, f: (q, i) => q.ag[i] || null },
    co: { n: "Categoría ocupacional", x: true, cat: CO, base: 3, univ: ocup, f: (q, i) => q.es[i] === 1 && CO[q.co[i]] ? q.co[i] : null },
    ae: { n: "Años de educación", u: "años", x: true, amp: true, f: (q, i, a) => a.ae[i] >= 0 ? a.ae[i] : null },
    jf: { n: "Jefe o jefa de hogar", u: "0/1", x: true, bin: true, amp: true, f: (q, i, a) => a.jf[i] },
    ec: { n: "Estado civil", x: true, cat: EC, base: 5, amp: true, f: (q, i, a) => EC[a.ec[i]] ? a.ec[i] : null },
    mn: { n: "Menores de 10 años en el hogar", u: "personas", x: true, amp: true, f: (q, i, a) => a.mn[i] },
    ix: { n: "Personas en el hogar", u: "personas", x: true, amp: true, f: (q, i, a) => a.ix[i] || null },
    rm: { n: "Rama de actividad", x: true, cat: Object.fromEntries(RM.map((t, j) => [j + 1, t])), base: 7, amp: true, univ: ocup, f: (q, i, a) => q.es[i] === 1 && a.rm[i] > 0 ? a.rm[i] : null },
    cl: { n: "Calificación de la tarea", x: true, cat: CL, base: 3, amp: true, univ: ocup, f: (q, i, a) => q.es[i] === 1 && CL[a.cl[i]] ? a.cl[i] : null },
    tm: { n: "Tamaño del establecimiento", x: true, cat: TM, base: 1, amp: true, univ: ocup, f: (q, i, a) => q.es[i] === 1 ? tmG(a.tm[i]) : null },
    pe: { n: "Sector (estatal o privado)", x: true, cat: PE, base: 2, amp: true, univ: ocup, f: (q, i, a) => q.es[i] === 1 && PE[a.pe[i]] ? a.pe[i] : null },
    cm: { n: "Tiene cobertura de salud", u: "0/1", x: true, bin: true, amp: true, f: (q, i, a) => [1, 2, 3, 12, 13, 23, 123].includes(a.cm[i]) ? 1 : a.cm[i] === 4 ? 0 : null }
  };
  const UNIV = { auto: { n: "El que define la dependiente", f: () => true }, p14: { n: "Población de 14 años o más", f: () => true }, activos: { n: "Activos (ocupados y desocupados)", f: (q, i) => [1, 2].includes(q.es[i]) }, ocupados: { n: "Ocupados", f: ocup }, asalariados: { n: "Asalariados", f: asal } };
  function ephModelo(E, spec, bases, op = {}) {
    const s = { metodo: "mco", tau: 0.5, x: [], inter: [], constante: true, peso: "auto", se: "hogar", universo: "auto", edadMin: 14, edadMax: 120, sexo: 0, region: 0, efTrimestre: false, ...spec };
    const nomCat = op.nomCat || {}, Y = [], W = [], HG = [], AG = [], QK = [], raw = [], yv = VARS_EPH[s.y], met = s.metodo, bin = met === "logit" || met === "probit";
    if (!yv || !yv.y) throw Error("Elegí la variable dependiente.");
    if (bin && !yv.bin) throw Error("Logit y probit necesitan una dependiente 0/1 (participación, ocupación, desocupación o informalidad).");
    if (met === "cuantil" && yv.bin) throw Error("La regresión por cuantiles necesita una dependiente continua (ingreso u horas).");
    const xs = s.x.filter(t => t.k !== s.y), macro = s.macro || []; if (!xs.length && !macro.length) throw Error("Elegí al menos una explicativa.");
    if (macro.length && bases.length < 3) throw Error("Una variable macro necesita al menos 3 trimestres apilados: con uno solo es constante.");
    if (macro.length && s.efTrimestre) throw Error("Una variable macro nacional es colineal con los efectos fijos de trimestre: usá una de las dos.");
    for (const t of xs) { const v = VARS_EPH[t.k]; if (!v || !v.x) throw Error("Variable no disponible como explicativa: " + t.k); if (v.amp && bases.some(b => !b.a)) throw Error(v.n + " viene de las bases ampliadas, que no están disponibles para todos los trimestres elegidos."); }
    const ing = yv.ing || xs.some(t => VARS_EPH[t.k].ing), peso = s.peso === "auto" ? (ing ? "pondiio" : "pondera") : s.peso, uf = (UNIV[s.universo] || UNIV.auto).f;
    const pooled = bases.length > 1, porQ = {};
    for (const b of bases) {
      const q = b.q, a = b.a, n = q.ed.length, fac = b.factor || 1; let ok = 0, fil = 0;
      for (let i = 0; i < n; i++) {
        const e = q.ed[i]; if (e < s.edadMin || e > s.edadMax || (s.sexo && q.sx[i] !== s.sexo) || (s.region && q.rg[i] !== s.region) || !uf(q, i)) continue; fil++;
        const yy = yv.f(q, i, a, fac); if (yy == null || !isFinite(yy)) continue;
        const vals = xs.map(t => VARS_EPH[t.k].f(q, i, a, fac)); if (vals.some(v => v == null || !isFinite(v))) continue;
        const w = peso === "none" ? 1 : peso === "pondiio" ? q.wi[i] : q.w[i]; if (!(w > 0)) continue;
        Y.push(yy); W.push(w); raw.push(vals); AG.push(q.ag[i]); HG.push(a ? a.hg[i] : null); QK.push(b.k); ok++;
      }
      porQ[b.k] = { filtrado: fil, efectivo: ok };
    }
    if (Y.length < 30) throw Error("Muestra efectiva insuficiente: " + Y.length + " personas con todos los datos. Revisá el universo y las variables.");
    // términos: cada explicativa da una o más columnas
    const terms = xs.map((t, j) => {
      const v = VARS_EPH[t.k], col = raw.map(r => r[j]);
      if (v.cat) { const lv = [...new Set(col)].sort((a, b) => a - b), base = lv.includes(+t.base) ? +t.base : lv.includes(v.base) ? v.base : lv[0], nm = c => v.cat === "ag" ? (nomCat.ag && nomCat.ag[c]) || "Aglomerado " + c : v.cat[c] || c;
        return { k: t.k, n: v.n, base: nm(base), cols: lv.filter(l => l !== base).map(l => ({ n: v.n + ": " + nm(l), v: col.map(x => +(x === l)), d: true })) }; }
      const out = [{ n: v.n, v: col, d: !!v.bin }]; if (t.forma === "cuadratica") out.push({ n: v.n + "² / 100", v: col.map(x => x * x / 100), cuad: true });
      return { k: t.k, n: v.n, cols: out };
    });
    // variables macro (v35.1): un valor por trimestre, el mismo para todas las personas del trimestre (N.macroEPH ya lo agregó)
    macro.forEach((m, j) => { const v = QK.map(k => m.valores[k]); if (v.some(z => z == null || !isFinite(z))) throw Error(m.titulo + ": falta el valor de algún trimestre."); terms.push({ k: "macro" + j, n: m.titulo, cols: [{ n: m.titulo, v, macro: true }] }); });
    const cols = terms.flatMap(t => t.cols);
    for (const [i1, i2] of s.inter || []) { const A1 = terms[i1], B1 = terms[i2]; if (!A1 || !B1 || i1 === i2) continue; for (const c1 of A1.cols.filter(c => !c.cuad)) for (const c2 of B1.cols.filter(c => !c.cuad)) cols.push({ n: c1.n + " × " + c2.n, v: c1.v.map((x, i) => x * c2.v[i]), inter: true }); }
    if (s.efTrimestre && pooled) { const lv = [...new Set(QK)].sort(); lv.slice(1).forEach(l => cols.push({ n: "Trimestre " + l, v: QK.map(k => +(k === l)), d: true, ef: true })); }
    const usar = cols.filter(c => new Set(c.v).size > 1), descartadas = cols.filter(c => new Set(c.v).size <= 1).map(c => c.n);
    const X = Y.map((_, i) => (s.constante ? [1] : []).concat(usar.map(c => c.v[i]))), nombres = (s.constante ? ["Constante"] : []).concat(usar.map(c => c.n));
    if (Y.length <= nombres.length + 10) throw Error("Hay demasiados coeficientes para esta muestra.");
    const w = peso === "none" ? null : W, avisos = ["Corte transversal: los coeficientes miden asociaciones condicionales, no efectos causales. Los errores no reconstruyen el diseño muestral complejo de la EPH."];
    if (descartadas.length) avisos.push("Se descartaron columnas sin variación en la muestra: " + descartadas.join(", ") + ".");
    let se = s.se, cl = null, tipoSE;
    if (se === "hogar") { if (HG.some(v => v == null)) { se = "hc1"; avisos.push("Sin las bases ampliadas no hay identificador de hogar: se usan errores HC1."); } else cl = HG; }
    if (se === "aglomerado") cl = AG;
    if (se === "trimestre") cl = QK;
    if (bin && cl) { avisos.push("Logit y probit usan errores robustos (HC1): el motor no agrupa por conglomerados en estos modelos."); cl = null; se = "hc1"; }
    if (macro.length) avisos.push(se === "trimestre" ? "Errores agrupados por trimestre porque la variable macro cambia solo entre trimestres; con " + bases.length + " trimestres hay " + bases.length + " grupos, y con menos de 20 la inferencia es poco confiable." : "La variable macro cambia solo entre trimestres: los errores " + (se === "hogar" ? "por hogar" : "elegidos") + " subestiman su incertidumbre. Para ella, agrupá los errores por trimestre.");
    if (pooled && !cl) avisos.push("Con trimestres apilados, un mismo hogar puede aparecer más de una vez (la EPH rota su muestra): conviene agrupar los errores por hogar.");
    let b, ee = null, p = null, metrica, r2 = null, extra = {}, fitted, df = Y.length - nombres.length;
    if (met === "mco") {
      const r = E.ols(Y, X, { w, se: cl ? "cluster" : se === "clasico" ? "clasico" : "hc1", ...(cl ? { cl } : {}) }); if (!r) throw Error(E.olsErr || "No se pudo estimar.");
      b = r.b; ee = r.se; p = r.p; r2 = r.r2; metrica = s.constante ? "R²" : "R² sin centrar"; fitted = r.fitted; tipoSE = cl ? (se === "hogar" ? "agrupados por hogar" : se === "trimestre" ? "agrupados por trimestre" : "agrupados por aglomerado") + (r.tipo ? " · " + r.tipo : "") : se === "clasico" ? "clásicos" : "robustos HC1"; if (r.df) df = r.df; (r.warn || []).forEach(x => avisos.push(x));
      if (yv.bin) avisos.push("Modelo lineal de probabilidad: cada coeficiente es un cambio en la probabilidad (multiplicá por 100 para puntos porcentuales).");
    } else if (bin) {
      const n1 = Y.reduce((a, v) => a + v, 0); if (Math.min(n1, Y.length - n1) < Math.max(10, nombres.length)) throw Error("Hay muy pocos casos de uno de los dos resultados.");
      const r = E.binary(Y, X, w, met); if (!r || !r.conv) throw Error(E.olsErr || "El modelo no convergió: simplificá la especificación.");
      b = r.b; ee = r.se; p = r.p; r2 = r.r2; metrica = "Pseudo-R² de McFadden"; tipoSE = "robustos (sándwich)"; (r.warn || []).forEach(x => avisos.push(x));
      fitted = X.map(row => r.F(row.reduce((t, v, j) => t + v * b[j], 0)));
      // efectos marginales promedio (ponderados): diferencia discreta para dummies, derivada para continuas
      const sw = (w || Y.map(() => 1)).reduce((a, v) => a + v, 0), off = s.constante ? 1 : 0;
      extra.marginales = usar.map((c, j) => { if (c.inter || c.cuad) return null; const jj = j + off; let tot = 0; for (let i = 0; i < X.length; i++) { const row = X[i], z = row.reduce((t, v, l) => t + v * b[l], 0); let dl; if (c.d) dl = r.F(z - row[jj] * b[jj] + b[jj]) - r.F(z - row[jj] * b[jj]); else { let sl = b[jj]; const cq = usar.findIndex(z2 => z2.cuad && z2.n === c.n + "² / 100"); if (cq >= 0) sl += b[cq + off] * 2 * row[jj] / 100; dl = (met === "logit" ? fitted[i] * (1 - fitted[i]) : E.phi(z)) * sl; } tot += (w ? w[i] : 1) * dl; } return tot / sw; });
      extra.exactitud = r.hit; extra.proporcion = r.ybar;
      avisos.push("Los coeficientes están en la escala del índice latente: para leer cambios de probabilidad, usá los efectos marginales promedio.");
    } else if (met === "cuantil") {
      if (!(s.tau >= 0.05 && s.tau <= 0.95)) throw Error("Elegí un cuantil entre 0,05 y 0,95.");
      const sw = W.reduce((a, v) => a + v, 0), esc = Math.max(1, Math.sqrt(Y.reduce((a, v, i) => a + W[i] * v * v, 0) / sw)), v = E.qreg(Y.map(z => z / esc), X, s.tau, w);
      if (!v || !v.conv) throw Error("La regresión por cuantiles no convergió: probá otra especificación o un cuantil más central.");
      b = Array.from(v, z => z * esc); metrica = "Cuantil " + String(s.tau).replace(".", ","); tipoSE = "sin inferencia"; fitted = X.map(row => row.reduce((t, z, j) => t + z * b[j], 0));
      avisos.push("Regresión por cuantiles ponderada (aproximación numérica por mínimos cuadrados reponderados): se informan los coeficientes sin errores estándar.");
    } else throw Error("Modelo desconocido: " + met);
    if (!b.every(isFinite)) throw Error("El resultado tiene valores no finitos.");
    const z = 1.959963984540054;
    const coef = nombres.map((n, j) => ({ nombre: n, b: b[j], ee: ee && isFinite(ee[j]) ? ee[j] : null, p: p && isFinite(p[j]) ? p[j] : null, li: ee && isFinite(ee[j]) ? b[j] - z * ee[j] : null, ls: ee && isFinite(ee[j]) ? b[j] + z * ee[j] : null, pct: /^log/i.test(yv.u || "") && n !== "Constante" ? 100 * (Math.exp(b[j]) - 1) : null, mg: extra.marginales ? extra.marginales[j - (s.constante ? 1 : 0)] ?? null : null }));
    const bases_ = terms.filter(t => t.base != null).map(t => t.n + ": " + t.base);
    return { metodo: met, tau: s.tau, y: s.y, yNombre: yv.n, yUnidad: yv.u, n: Y.length, peso, tipoSE, metrica, r2, coef, nombres, bases: bases_, avisos, extra, porQ, trimestres: bases.map(b => b.k), pooled, ingreso: ing,
      datos: { nombres: [yv.n].concat(usar.map(c => c.n)), columnas: [Y].concat(usar.map(c => c.v)), w: W, trimestre: QK, aglomerado: AG, hogar: HG }, fitted, df };
  }

  root.ECO_CONSTRUCTOR = { estabilidadArdl, ephModelo, VARS_EPH, UNIV_EPH: UNIV, espacio, continuo, etapaBase, descriptiva, correlaciones, histograma, var: var_, pronostico, frecMenor, TRF, estimar, dummy, estacionales, reglaPorDefecto, etiqueta, scripts, FREC, PASO };
  if (typeof module !== "undefined") module.exports = root.ECO_CONSTRUCTOR;
})(typeof window !== "undefined" ? window : globalThis);
