// Pruebas de series de tiempo de ECONOMÍA Argentina (etapa 5): orden de integración, correlograma, cointegración de Engle y Granger
// y de Johansen, causalidad de Granger y de Toda y Yamamoto, y modelo de corrección de error (VECM).
// Replica los procedimientos de statsmodels 0.15 (adfuller, kpss, acf, pacf, coint, coint_johansen, VAR.test_causality, VECM),
// contrastados en pruebas_metodos/series_pruebas_reference.py. Tablas: MacKinnon (1994, 2010) y Osterwald-Lenum (1992),
// tomadas de statsmodels (licencia BSD de 3 cláusulas).
(function (G) {
  "use strict";
  const TAB = {"mk":{"max":{"n":[null,1.51,0.86,0.88,1.05,1.24],"c":[2.74,0.92,0.55,0.61,0.79,1],"ct":[0.7,0.63,0.71,0.93,1.19,1.42]},"min":{"n":[-19.04,-19.62,-21.21,-23.25,-21.63,-25.74],"c":[-18.83,-18.86,-23.48,-28.07,-25.96,-23.27],"ct":[-16.18,-21.15,-25.37,-26.63,-26.53,-26.18]},"star":{"n":[-1.04,-1.53,-2.68,-3.09,-3.07,-3.77],"c":[-1.61,-2.62,-3.13,-3.47,-3.78,-3.93],"ct":[-2.89,-3.19,-3.5,-3.65,-3.8,-4.36]},"small":{"n":[[0.6344,1.2378,0.032496],[1.9129,1.3857,0.035322],[2.7648,1.4502,0.034186],[3.4336,1.4835,0.0319],[4.0999,1.5533,0.0359],[4.5388,1.5344,0.029807]],"c":[[2.1659,1.4412,0.038269],[2.92,1.5012,0.039796],[3.4699,1.4856,0.03164],[3.9673,1.4777,0.026315],[4.5509,1.5338,0.029545],[5.1399,1.6036,0.034445]],"ct":[[3.2512,1.6047,0.049588],[3.6646,1.5419,0.036448],[4.0983,1.5173,0.029898],[4.5844,1.5338,0.028796],[5.0722,1.5634,0.029472],[5.53,1.5914,0.030392]]},"large":{"n":[[0.4797,0.93557,-0.06999,0.033066],[1.5578,0.8558,-0.2083,-0.033549],[2.2268,0.68093,-0.32362,-0.054448],[2.7654,0.64502,-0.30811,-0.044946],[3.2684,0.68051,-0.26778,-0.034972],[3.7268,0.7167,-0.23648,-0.028288]],"c":[[1.7339,0.93202,-0.12745,-0.010368],[2.1945,0.64695,-0.29198,-0.042377],[2.5893,0.45168,-0.36529,-0.050074],[3.0387,0.45452,-0.33666,-0.041921],[3.5049,0.52098,-0.29158,-0.033468],[3.9489,0.58933,-0.25359,-0.02721]],"ct":[[2.5261,0.61654,-0.37956,-0.060285],[2.85,0.5272,-0.36622,-0.051695],[3.221,0.5255,-0.32685,-0.041501],[3.652,0.59758,-0.27483,-0.032081],[4.0712,0.66428,-0.23464,-0.02546],[4.4735,0.71757,-0.20681,-0.021196]]},"crit2010":{"n":[[[-2.56574,-2.2358,-3.627,0.0],[-1.941,-0.2686,-3.365,31.223],[-1.61682,0.2656,-2.714,25.364]]],"c":[[[-3.43035,-6.5393,-16.786,-79.433],[-2.86154,-2.8903,-4.234,-40.04],[-2.56677,-1.5384,-2.809,0.0]],[[-3.89644,-10.9519,-33.527,0.0],[-3.33613,-6.1101,-6.823,0.0],[-3.04445,-4.2412,-2.72,0.0]],[[-4.29374,-14.4354,-33.195,47.433],[-3.74066,-8.5632,-10.852,27.982],[-3.45218,-6.2143,-3.718,0.0]],[[-4.64332,-18.1031,-37.972,0.0],[-4.096,-11.2349,-11.175,0.0],[-3.8102,-8.3931,-4.137,0.0]],[[-4.95756,-21.8883,-45.142,0.0],[-4.41519,-14.0405,-12.575,0.0],[-4.13157,-10.7417,-3.784,0.0]],[[-5.24568,-25.6688,-57.737,88.639],[-4.70693,-16.9178,-17.492,60.007],[-4.42501,-13.1875,-5.104,27.877]],[[-5.51233,-29.576,-69.398,164.295],[-4.97684,-19.9021,-22.045,110.761],[-4.69648,-15.7315,-5.104,27.877]],[[-5.76202,-33.5258,-82.189,256.289],[-5.22924,-23.0023,-24.646,144.479],[-4.95007,-18.3959,-7.344,94.872]],[[-5.99742,-37.6572,-87.365,248.316],[-5.46697,-26.2057,-26.627,176.382],[-5.18897,-21.1377,-9.484,172.704]],[[-6.22103,-41.7154,-102.68,389.33],[-5.69244,-29.4521,-30.994,251.016],[-5.41533,-24.0006,-7.514,163.049]],[[-6.43377,-46.0084,-106.809,352.752],[-5.90714,-32.8336,-30.275,249.994],[-5.63086,-26.9693,-4.083,151.427]],[[-6.6379,-50.2095,-124.156,579.622],[-6.11279,-36.2681,-32.505,314.802],[-5.83724,-29.9864,-2.686,184.116]]],"ct":[[[-3.95877,-9.0531,-28.428,-134.155],[-3.41049,-4.3904,-9.036,-45.374],[-3.12705,-2.5856,-3.925,-22.38]],[[-4.32762,-15.4387,-35.679,0.0],[-3.78057,-9.5106,-12.074,0.0],[-3.49631,-7.0815,-7.538,21.892]],[[-4.66305,-18.7688,-49.793,104.244],[-4.1189,-11.8922,-19.031,77.332],[-3.83511,-9.0723,-8.504,35.403]],[[-4.9694,-22.4694,-52.599,51.314],[-4.42871,-14.5876,-18.228,39.647],[-4.14633,-11.25,-9.873,54.109]],[[-5.25276,-26.2183,-59.631,50.646],[-4.71537,-17.3569,-22.66,91.359],[-4.43422,-13.6078,-10.238,76.781]],[[-5.51727,-29.976,-75.222,202.253],[-4.98228,-20.305,-25.224,132.03],[-4.70233,-16.1253,-9.836,94.272]],[[-5.76537,-33.9165,-84.312,245.394],[-5.23299,-23.3328,-28.955,182.342],[-4.95405,-18.7352,-10.168,120.575]],[[-6.00003,-37.8892,-96.428,335.92],[-5.46971,-26.4771,-31.034,220.165],[-5.19183,-21.4328,-10.726,157.955]],[[-6.22288,-41.9496,-109.881,466.068],[-5.69447,-29.7152,-33.784,273.002],[-5.41738,-24.2882,-8.584,169.891]],[[-6.43551,-46.1151,-120.814,566.823],[-5.90887,-33.0251,-37.208,346.189],[-5.63255,-27.2042,-6.792,177.666]],[[-6.63894,-50.4287,-128.997,642.781],[-6.11404,-36.461,-36.246,348.554],[-5.8385,-30.1995,-5.163,210.338]],[[-6.83488,-54.7119,-139.8,736.376],[-6.31127,-39.9676,-37.021,406.051],[-6.0365,-33.2381,-6.606,317.776]]]}},"jo":{"sjt":{"-1":[[2.9762,4.1296,6.9406],[10.4741,12.3212,16.364],[21.7781,24.2761,29.5147],[37.0339,40.1749,46.5716],[56.2839,60.0627,67.6367],[79.5329,83.9383,92.7136],[106.7351,111.7797,121.7375],[137.9954,143.6691,154.7977],[173.2292,179.5199,191.8122],[212.4721,219.4051,232.8291],[255.6732,263.2603,277.9962],[302.9054,311.1288,326.9716]],"0":[[2.7055,3.8415,6.6349],[13.4294,15.4943,19.9349],[27.0669,29.7961,35.4628],[44.4929,47.8545,54.6815],[65.8202,69.8189,77.8202],[91.109,95.7542,104.9637],[120.3673,125.6185,135.9825],[153.6341,159.529,171.0905],[190.8714,197.3772,210.0366],[232.103,239.2468,253.2526],[277.374,285.1402,300.2821],[326.5354,334.9795,351.215]],"1":[[2.7055,3.8415,6.6349],[16.1619,18.3985,23.1485],[32.0645,35.0116,41.0815],[51.6492,55.2459,62.5202],[75.1027,79.3422,87.7748],[102.4674,107.3429,116.9829],[133.7852,139.278,150.0778],[169.0618,175.1584,187.1891],[208.3582,215.1268,228.2226],[251.6293,259.0267,273.3838],[298.8836,306.8988,322.4264],[350.1125,358.719,375.3203]]},"sja":{"-1":[[2.9762,4.1296,6.9406],[9.4748,11.2246,15.0923],[15.7175,17.7961,22.2519],[21.837,24.1592,29.0609],[27.916,30.4428,35.7359],[33.9271,36.6301,42.2333],[39.9085,42.7679,48.6606],[45.893,48.8795,55.0335],[51.8528,54.9629,61.3449],[57.7954,61.0404,67.6415],[63.7248,67.0756,73.8856],[69.6513,73.0946,80.0937]],"0":[[2.7055,3.8415,6.6349],[12.2971,14.2639,18.52],[18.8928,21.1314,25.865],[25.1236,27.5858,32.7172],[31.2379,33.8777,39.3693],[37.2786,40.0763,45.8662],[43.2947,46.2299,52.3069],[49.2855,52.3622,58.6634],[55.2412,58.4332,64.996],[61.2041,64.504,71.2525],[67.1307,70.5392,77.4877],[73.0563,76.5734,83.7105]],"1":[[2.7055,3.8415,6.6349],[15.0006,17.1481,21.7465],[21.8731,24.2522,29.2631],[28.2398,30.8151,36.193],[34.4202,37.1646,42.8612],[40.5244,43.4183,49.4095],[46.5583,49.5875,55.8171],[52.5858,55.7302,62.1741],[58.5316,61.8051,68.503],[64.5292,67.904,74.7434],[70.463,73.9355,81.0678],[76.4081,79.9878,87.2395]]}}};

  /* ---------- Álgebra lineal ---------- */
  const zeros = (n, m) => Array.from({ length: n }, () => Array(m).fill(0));
  const eye = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
  const T_ = A => A[0].map((_, j) => A.map(r => r[j]));
  const mm = (A, B) => { const n = A.length, m = B[0].length, k = B.length, C = zeros(n, m); for (let i = 0; i < n; i++) for (let l = 0; l < k; l++) { const a = A[i][l]; if (a) for (let j = 0; j < m; j++) C[i][j] += a * B[l][j]; } return C; };
  function inv(A) {
    const n = A.length, M = A.map((r, i) => r.concat(eye(n)[i]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-300) throw Error("Matriz singular: hay series que son combinación exacta de otras.");
      [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; if (f) for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map(r => r.slice(n));
  }
  function chol(A) { const n = A.length, L = zeros(n, n); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; if (i === j) { if (s <= 0) throw Error("Matriz no definida positiva."); L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j]; } return L; }
  // Autovalores y autovectores de una matriz simétrica (Jacobi cíclico); columnas de V = autovectores, orden decreciente
  function eigSym(S) {
    const n = S.length, A = S.map(r => r.slice()), V = eye(n);
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
      if (off < 1e-30) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
        for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
        for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
      }
    }
    const ord = A.map((r, i) => i).sort((a, b) => A[b][b] - A[a][a]);
    return { val: ord.map(i => A[i][i]), vec: V.map(r => ord.map(i => r[i])) };
  }
  // Mínimos cuadrados con varias dependientes: Y (T×m) sobre X (T×k), por QR del núcleo (E.lsq) o por ecuaciones normales
  function mco(X, Y) {
    const E = G.ECO, k = X[0].length, m = Y[0].length;
    if (E && E.lsq) { const q = E.lsq(X, null); if (q.err) throw Error(q.err); const cols = Array.from({ length: m }, (_, j) => q.solve(Y.map(r => r[j]))); const B = zeros(k, m); cols.forEach((c, j) => c.forEach((v, i) => B[i][j] = v)); const R = Y.map((r, t) => r.map((v, j) => v - X[t].reduce((s, x, i) => s + x * B[i][j], 0))); return { B, R, XtXi: q.B }; }
    const XtXi = inv(mm(T_(X), X)), B = mm(XtXi, mm(T_(X), Y)), F = mm(X, B); return { B, R: Y.map((r, t) => r.map((v, j) => v - F[t][j])), XtXi };
  }
  const resid = (Y, X) => (!X.length || !X[0].length) ? Y.map(r => r.slice()) : mco(X, Y).R;
  const logdet = S => 2 * chol(S).reduce((s, r, i) => s + Math.log(r[i]), 0);

  /* ---------- Distribuciones ---------- */
  function lgamma(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const v of c) s += v / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
  function betacf(a, b, x) { const qab = a + b, qap = a + 1, qam = a - 1; let c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d; for (let m = 1; m <= 300; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c; aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-14) break; } return h; }
  function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
  function gammaQ(a, x) { if (x <= 0) return 1; const f = Math.exp(-x + a * Math.log(x) - lgamma(a)); if (x < a + 1) { let ap = a, s = 1 / a, d = s; for (let n = 0; n < 500; n++) { d *= x / ++ap; s += d; if (Math.abs(d) < Math.abs(s) * 1e-15) break; } return Math.max(0, 1 - s * f); } let b = x + 1 - a, c = 1e300, d = 1 / b, h = d; for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-15) break; } return f * h; }
  const pChi2 = (x, k) => gammaQ(k / 2, x / 2);
  const pF = (F, d1, d2) => F <= 0 ? 1 : ibeta(d2 / 2, d1 / 2, d2 / (d2 + d1 * F));
  // normal estándar con precisión de doble: erfc por serie (|x| < 2) o fracción continua de Lentz
  const ncdf = z => 0.5 * erfcPrec(-z / Math.SQRT2);
  function erfcPrec(x) {
    if (x < 0) return 2 - erfcPrec(-x);
    if (x < 2) { let sum = x, tt = x; for (let n = 1; n < 300; n++) { tt *= -x * x / n; const add = tt / (2 * n + 1); sum += add; if (Math.abs(add) < 1e-17) break; } return 1 - 2 / Math.sqrt(Math.PI) * sum; }
    let f = x, C = x, D = 0; for (let n = 1; n < 500; n++) { const an = n / 2; D = x + an * D; D = 1 / D; C = x + an / C; const del = C * D; f *= del; if (Math.abs(del - 1) < 1e-16) break; }
    return Math.exp(-x * x) / (f * Math.sqrt(Math.PI));
  }
  const polyval = (c, x) => c.reduce((s, v, i) => s + v * Math.pow(x, i), 0); // c en orden creciente de potencia

  /* ---------- Valores p y críticos de MacKinnon ---------- */
  function mackinnonp(t, reg = "c", N = 1) {
    const mx = TAB.mk.max[reg][N - 1], mn = TAB.mk.min[reg][N - 1], st = TAB.mk.star[reg][N - 1];
    if (mx != null && t > mx) return 1; if (t < mn) return 0;
    const c = t <= st ? TAB.mk.small[reg][N - 1] : TAB.mk.large[reg][N - 1];
    return ncdf(polyval(c, t));
  }
  function mackinnoncrit(N = 1, reg = "c", nobs = Infinity) {
    const tau = TAB.mk.crit2010[reg][N - 1]; if (!tau) return [NaN, NaN, NaN];
    return tau.map(c => nobs === Infinity ? c[0] : polyval(c, 1 / nobs));
  }

  /* ---------- Dickey-Fuller aumentada (adfuller) ---------- */
  const regRHS = (rows, reg, prepend) => rows.map(r => reg === "n" ? r : prepend ? (reg === "ct" ? [1, 0] : [1]).concat(r) : r.concat(reg === "ct" ? [1, 0] : [1]));
  function olsSimple(y, X) { const q = mco(X, y.map(v => [v])), e = q.R.map(r => r[0]), n = y.length, k = X[0].length, ssr = e.reduce((s, v) => s + v * v, 0), s2 = ssr / (n - k);
    return { b: q.B.map(r => r[0]), se: q.XtXi.map((r, i) => Math.sqrt(s2 * r[i])), e, ssr, n, k, aic: n * (Math.log(2 * Math.PI) + Math.log(ssr / n) + 1) + 2 * k, bic: n * (Math.log(2 * Math.PI) + Math.log(ssr / n) + 1) + Math.log(n) * k }; }
  function adf(x, o = {}) {
    const reg = o.reg || "c", nt = reg === "n" ? 0 : reg.length; let nobs = x.length;
    if (x.some(v => !Number.isFinite(v))) throw Error("La serie tiene valores faltantes en el tramo elegido.");
    if (Math.max(...x) === Math.min(...x)) throw Error("La serie es constante.");
    let maxlag = o.maxlag; if (maxlag == null) { maxlag = Math.ceil(12 * Math.pow(nobs / 100, 0.25)); maxlag = Math.min(Math.floor(nobs / 2) - nt - 1, maxlag); if (maxlag < 0) throw Error("Muestra demasiado corta para la prueba ADF."); }
    const xd = x.slice(1).map((v, i) => v - x[i]);
    const armar = L => { const n = xd.length - L, rows = [], ys = []; for (let i = 0; i < n; i++) { const t = i + L; const r = [x[t]]; for (let l = 1; l <= L; l++) r.push(xd[t - l]); rows.push(r); ys.push(xd[t]); } return { rows, ys }; };
    const trend = (rows, prepend) => rows.map((r, i) => reg === "n" ? r : reg === "ct" ? (prepend ? [1, i + 1].concat(r) : r.concat([1, i + 1])) : prepend ? [1].concat(r) : r.concat([1]));
    let used = maxlag, icbest = null;
    if (o.autolag !== null) {
      const A = armar(maxlag), full = trend(A.rows, true), start = nt + 1, crit = (o.autolag || "aic").toLowerCase();
      let best = null;
      for (let lag = start; lag <= start + maxlag; lag++) { const r = olsSimple(A.ys, full.map(z => z.slice(0, lag))), v = crit === "bic" ? r.bic : r.aic; if (!best || v < best[0] || (v === best[0] && lag < best[1])) best = [v, lag]; }
      icbest = best[0]; used = best[1] - start;
    }
    const F = armar(used), r = olsSimple(F.ys, trend(F.rows, false).map(z => z.slice(0, used + 1 + nt)));
    const stat = r.b[0] / r.se[0], cv = mackinnoncrit(1, reg, F.ys.length);
    return { stat, p: mackinnonp(stat, reg, 1), lags: used, nobs: F.ys.length, crit: { "1%": cv[0], "5%": cv[1], "10%": cv[2] }, icbest, reg };
  }

  /* ---------- KPSS ---------- */
  function kpss(x, o = {}) {
    const reg = o.reg || "c", n = x.length; if (x.some(v => !Number.isFinite(v))) throw Error("La serie tiene valores faltantes en el tramo elegido.");
    let e, crit;
    if (reg === "ct") { e = olsSimple(x, x.map((_, i) => [1, i + 1])).e; crit = [0.119, 0.146, 0.176, 0.216]; }
    else { const m = x.reduce((s, v) => s + v, 0) / n; e = x.map(v => v - m); crit = [0.347, 0.463, 0.574, 0.739]; }
    const dot = (i) => { let s = 0; for (let t = i; t < n; t++) s += e[t] * e[t - i]; return s; };
    let L = o.nlags;
    if (L == null || L === "auto") { const cl = Math.floor(Math.pow(n, 2 / 9)); let s0 = e.reduce((s, v) => s + v * v, 0) / n, s1 = 0; for (let i = 1; i <= cl; i++) { const pr = dot(i) / (n / 2); s0 += pr; s1 += i * pr; } const sh = s1 / s0; L = Math.min(Math.floor(1.1447 * Math.pow(sh * sh, 1 / 3) * Math.pow(n, 1 / 3)), n - 1); }
    let cum = 0, eta = 0; for (let t = 0; t < n; t++) { cum += e[t]; eta += cum * cum; } eta /= n * n;
    let sh = e.reduce((s, v) => s + v * v, 0); for (let i = 1; i <= L; i++) sh += 2 * dot(i) * (1 - i / (L + 1)); sh /= n;
    const stat = eta / sh, pv = [0.10, 0.05, 0.025, 0.01];
    let p; if (stat <= crit[0]) p = pv[0]; else if (stat >= crit[3]) p = pv[3]; else { let j = 0; while (stat > crit[j + 1]) j++; p = pv[j] + (pv[j + 1] - pv[j]) * (stat - crit[j]) / (crit[j + 1] - crit[j]); }
    return { stat, p, lags: L, nobs: n, crit: { "10%": crit[0], "5%": crit[1], "2.5%": crit[2], "1%": crit[3] }, fueraDeTabla: p === pv[0] ? "mayor" : p === pv[3] ? "menor" : null, reg };
  }

  /* ---------- Orden de integración: mismas reglas que motor/cointegracion.py ---------- */
  const dif = x => x.slice(1).map((v, i) => v - x[i]);
  function integracion(x) {
    const par = z => { const a = adf(z), k = kpss(z); return { adf_p: a.p, kpss_p: k.p, adf: a, kpss: k }; };
    const niv = par(x), d1 = par(dif(x)), a2 = adf(dif(dif(x)));
    const est = t => t.adf_p <= 0.05 && t.kpss_p >= 0.05, noest = t => t.adf_p > 0.05 && t.kpss_p < 0.05;
    let clase, lectura;
    if (est(niv)) { clase = "I(0)"; lectura = "I(0): ADF rechaza la raíz unitaria y KPSS no rechaza la estacionariedad en niveles"; }
    else if (noest(niv) && est(d1)) { clase = "I(1)"; lectura = "I(1): raíz unitaria en niveles y estacionaria en primeras diferencias"; }
    else if (d1.adf_p > 0.05 && a2.p <= 0.05) { clase = "posible I(2)"; lectura = "posible I(2): las primeras diferencias no parecen estacionarias y las segundas sí (también puede deberse a rupturas)"; }
    else { clase = "contradictorio"; lectura = "contradictorio: ADF y KPSS no coinciden (posibles rupturas o raíz cercana a 1); el orden de integración no es defendible con estas pruebas"; }
    return { niveles: niv, diferencias: d1, segundas: { adf_p: a2.p, adf: a2 }, adf_p_segundas_diferencias: a2.p, clase, lectura, d: clase === "I(0)" ? 0 : clase === "I(1)" ? 1 : clase === "posible I(2)" ? 2 : null };
  }

  /* ---------- Correlograma: ACF con bandas de Bartlett, PACF de Yule-Walker y Ljung-Box ---------- */
  function acf(x, nlags) {
    const n = x.length, m = x.reduce((s, v) => s + v, 0) / n, z = x.map(v => v - m); if (nlags == null) nlags = Math.min(Math.floor(10 * Math.log10(n)), n - 1);
    const c = k => { let s = 0; for (let t = k; t < n; t++) s += z[t] * z[t - k]; return s / n; }, c0 = c(0), r = [1]; for (let k = 1; k <= nlags; k++) r.push(c(k) / c0);
    const banda = r.map((_, k) => { if (k === 0) return 0; let v = 1; for (let j = 1; j < k; j++) v += 2 * r[j] * r[j]; return 1.959963984540054 * Math.sqrt(v / n); });
    let acc = 0; const q = [], p = []; for (let k = 1; k <= nlags; k++) { acc += r[k] * r[k] / (n - k); const Q = n * (n + 2) * acc; q.push(Q); p.push(pChi2(Q, k)); }
    return { acf: r, banda, q, p, n, nlags };
  }
  function pacf(x, nlags) {
    const n = x.length, m = x.reduce((s, v) => s + v, 0) / n, z = x.map(v => v - m); if (nlags == null) nlags = Math.max(1, Math.min(Math.floor(10 * Math.log10(n)), Math.floor(n / 2) - 1));
    const r = [z.reduce((s, v) => s + v * v, 0) / n]; for (let k = 1; k <= nlags; k++) { let s = 0; for (let t = 0; t < n - k; t++) s += z[t] * z[t + k]; r.push(s / (n - k)); }
    const out = [1]; for (let k = 1; k <= nlags; k++) { const R = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => r[Math.abs(i - j)])), rhs = r.slice(1, k + 1).map(v => [v]); out.push(mm(inv(R), rhs)[k - 1][0]); }
    return { pacf: out, banda: 1.959963984540054 / Math.sqrt(n), n, nlags };
  }

  /* ---------- VAR por MCO (statsmodels VAR._estimate_var) ---------- */
  // Y: T×K sin faltantes. Columnas de Z: [constante, (tendencia), rezago 1 de las K, rezago 2, ...]; kExog cuenta los términos determinísticos
  function varFit(Y, p, o = {}) {
    const offset = o.offset || 0, trend = o.trend == null ? "c" : o.trend, K = Y[0].length, Yo = Y.slice(offset), n = Yo.length - p;
    const Z = [], Ys = []; for (let t = p; t < Yo.length; t++) { const r = trend === "n" ? [] : trend === "ct" ? [1, t - p + 1 + p] : [1]; for (let l = 1; l <= p; l++) r.push(...Yo[t - l]); Z.push(r); Ys.push(Yo[t]); }
    const kExog = (trend === "n" ? 0 : trend.length) + (o.kExogExtra || 0), kz = Z[0] ? Z[0].length : 0;
    let B = [], R = Ys.map(r => r.slice()), XtXi = [];
    if (kz) { const q = mco(Z, Ys); B = q.B; R = q.R; XtXi = q.XtXi; }
    const sse = mm(T_(R), R), dfResid = n - (K * p + kExog), sigma = sse.map(r => r.map(v => v / dfResid)), sigmaMle = sse.map(r => r.map(v => v / n));
    const fp = p * K * K + K * kExog, ld = logdet(sigmaMle);
    return { B, R, Z, XtXi, sigma, sigmaMle, nobs: n, dfResid, K, p, kExog, trend, ic: { aic: ld + 2 / n * fp, bic: ld + Math.log(n) / n * fp, hqic: ld + 2 * Math.log(Math.log(n)) / n * fp } };
  }
  // Selección de rezagos del VAR (VAR.select_order): misma muestra para cada orden
  function selectOrder(Y, maxlags, trend = "c") {
    const K = Y[0].length, nt = trend === "n" ? 0 : trend.length, maxEst = Math.floor((Y.length - K - nt) / (1 + K));
    if (maxlags == null) maxlags = Math.min(Math.round(12 * Math.pow(Y.length / 100, 0.25)), maxEst); if (maxlags > maxEst) maxlags = maxEst;
    const pmin = trend !== "n" ? 0 : 1, ic = { aic: [], bic: [], hqic: [] };
    for (let p = pmin; p <= maxlags; p++) { const v = varFit(Y, p, { offset: maxlags - p, trend }); for (const k in ic) ic[k].push(v.ic[k]); }
    const sel = {}; for (const k in ic) sel[k] = ic[k].indexOf(Math.min(...ic[k])) + pmin;
    return { ic, sel, maxlags, pmin };
  }
  // Rezagos del VECM (vecm.select_order): VAR en niveles de orden p+1, constante dentro (y la del modelo, que statsmodels cuenta aparte)
  function vecmSelectOrder(Y, maxlags, det = "co") {
    const ic = { aic: [], bic: [], hqic: [] };
    for (let p = 1; p <= maxlags + 1; p++) { const v = varFit(Y, p, { offset: maxlags + 1 - p, trend: det === "lo" ? "ct" : "c", kExogExtra: det === "n" ? 0 : 1 }); for (const k in ic) ic[k].push(v.ic[k]); }
    const sel = {}; for (const k in ic) sel[k] = ic[k].indexOf(Math.min(...ic[k])); return { ic, sel, maxlags };
  }
  // Wald sobre los rezagos de «causing» en las ecuaciones de «caused» (VARResults.test_causality); lags = rezagos a restringir
  function waldVar(v, caused, causing, lags) {
    const K = v.K, kd = v.Z[0].length - K * v.p, idx = []; // posición del coeficiente en vec(B): ecuación ed, regresor fila
    for (let l = 0; l < lags; l++) for (const g of causing) for (const ed of caused) idx.push({ fila: kd + l * K + g, ed });
    const b = idx.map(z => v.B[z.fila][z.ed]), V = idx.map(a => idx.map(c => v.XtXi[a.fila][c.fila] * v.sigma[a.ed][c.ed]));
    const Vi = inv(V); let w = 0; for (let i = 0; i < b.length; i++) for (let j = 0; j < b.length; j++) w += b[i] * Vi[i][j] * b[j];
    return { wald: w, q: b.length };
  }
  function granger(Y, p, caused, causing, trend = "c") {
    const v = varFit(Y, p, { trend }), w = waldVar(v, [caused], [causing], p), F = w.wald / w.q, d2 = v.K * v.dfResid;
    return { F, gl: [w.q, d2], p: pF(F, w.q, d2), wald: w.wald, nobs: v.nobs, rezagos: p };
  }
  // Toda y Yamamoto (1995): VAR en niveles con p + dmax rezagos; se restringen solo los primeros p (chi cuadrado con p g.l.)
  function todaYamamoto(Y, p, dmax, caused, causing, trend = "c") {
    const v = varFit(Y, p + dmax, { trend }), w = waldVar(v, [caused], [causing], p);
    return { wald: w.wald, gl: w.q, p: pChi2(w.wald, w.q), nobs: v.nobs, rezagos: p, dmax };
  }

  /* ---------- Engle y Granger (coint) ---------- */
  function coint(y0, X1, o = {}) {
    const trend = o.trend || "c", n = y0.length, kv = X1[0].length + 1;
    const XX = X1.map((r, i) => trend === "n" ? r : trend === "ct" ? r.concat([1, i + 1]) : r.concat([1])), r = olsSimple(y0, XX);
    const ybar = y0.reduce((s, v) => s + v, 0) / n, sst = y0.reduce((s, v) => s + (v - ybar) ** 2, 0), r2 = 1 - r.ssr / sst;
    const a = r2 < 1 - 100 * 1.4901161193847656e-8 ? adf(r.e, { reg: "n", maxlag: o.maxlag, autolag: o.autolag === undefined ? "aic" : o.autolag }) : { stat: -Infinity, lags: 0 };
    const cv = trend === "n" ? [NaN, NaN, NaN] : mackinnoncrit(kv, trend, n - 1);
    return { stat: a.stat, p: mackinnonp(a.stat, trend, Math.min(kv, 6)), crit: { "1%": cv[0], "5%": cv[1], "10%": cv[2] }, lags: a.lags, coef: r.b, residuos: r.e, nobs: n, N: kv };
  }

  /* ---------- Johansen (coint_johansen) ---------- */
  function detrend(Y, order) {
    if (order === -1) return Y.map(r => r.slice()); const n = Y.length;
    const X = Y.map((_, i) => { const s = n === 1 ? 0 : -1 + 2 * i / (n - 1); return Array.from({ length: order + 1 }, (_, j) => Math.pow(s, order - j)); });
    return resid(Y, X);
  }
  function johansen(Yin, detOrder = 0, kArDiff = 1) {
    const K = Yin[0].length, f = detOrder > -1 ? 0 : detOrder, endog = detrend(Yin, detOrder);
    const dx = endog.slice(1).map((r, t) => r.map((v, j) => v - endog[t][j]));
    let z = dx.map((_, t) => { const row = []; for (let l = 1; l <= kArDiff; l++) row.push(...(t - l >= 0 ? dx[t - l] : Array(K).fill(0))); return row; }).slice(kArDiff);
    z = kArDiff ? detrend(z, f) : [];
    const dxx = detrend(dx.slice(kArDiff), f), r0t = kArDiff ? resid(dxx, z) : dxx;
    const lx = detrend(endog.slice(0, endog.length - kArDiff).slice(1), f), rkt = kArDiff ? resid(lx, z) : lx, T = rkt.length;
    const cross = (A, B) => mm(T_(A), B).map(r => r.map(v => v / T));
    const skk = cross(rkt, rkt), sk0 = cross(rkt, r0t), s00 = cross(r0t, r0t), sig = mm(sk0, mm(inv(s00), T_(sk0)));
    const L = chol(skk), Li = inv(L), M = mm(mm(Li, sig), T_(Li)), e = eigSym(M.map((r, i) => r.map((v, j) => (v + M[j][i]) / 2)));
    let d = mm(T_(Li), e.vec); const s0 = Math.sign(d[0][0]) || 1; d = d.map(r => r.map(v => v * s0));
    const a = e.val, tr = a.map((_, i) => -T * a.slice(i).reduce((s, v) => s + Math.log(1 - v), 0)), mx = a.map(v => -T * Math.log(1 - v));
    const cv = (tab, i) => (TAB.jo[tab][detOrder] || [])[K - i - 1] || [NaN, NaN, NaN];
    return { eig: a, evec: d, trace: tr, maxEig: mx, cvt: a.map((_, i) => cv("sjt", i)), cvm: a.map((_, i) => cv("sja", i)), T, K, detOrder, kArDiff };
  }
  // Rango al 5% como motor/cointegracion.py: primer r cuyo estadístico no supera el crítico
  function rango(j) { const K = j.K, rt = j.trace.findIndex((v, r) => v < j.cvt[r][1]), rm = j.maxEig.findIndex((v, r) => v < j.cvm[r][1]); return { traza: rt < 0 ? K : rt, maxEig: rm < 0 ? K : rm }; }

  /* ---------- VECM por máxima verosimilitud (VECM._estimate_vecm_ml, determinísticos fuera de la relación) ---------- */
  function vecm(Yin, kArDiff, r, det = "co") {
    const K = Yin[0].length, p = kArDiff + 1, Ttot = Yin.length, y = T_(Yin); // K × Ttot
    const dy = y.map(row => row.slice(1).map((v, i) => v - row[i])), T = Ttot - p;
    const dY = dy.map(row => row.slice(p - 1)), yl = y.map(row => row.slice(p - 1, Ttot - 1));
    const dX = []; for (let l = 1; l <= kArDiff; l++) for (let k = 0; k < K; k++) dX.push(Array.from({ length: T }, (_, j) => dy[k][j + p - 1 - l]));
    if (det.includes("co")) dX.push(Array(T).fill(1)); if (det.includes("lo")) dX.push(Array.from({ length: T }, (_, j) => j + p + 1));
    const resRow = Mt => { if (!dX.length) return Mt.map(r => r.slice()); const q = mco(T_(dX), T_(Mt)); return T_(q.R); };
    const r0 = resRow(dY), r1 = resRow(yl), S = (A, B) => mm(A, T_(B)).map(rr => rr.map(v => v / T));
    const s00 = S(r0, r0), s01 = S(r0, r1), s11 = S(r1, r1), e11 = eigSym(s11);
    const s11h = mm(mm(e11.vec, e11.val.map((v, i) => e11.val.map((_, j) => i === j ? 1 / Math.sqrt(v) : 0))), T_(e11.vec)); // inv(raíz de s11)
    const A0 = mm(s01, s11h), Mx = mm(mm(T_(A0), inv(s00)), A0), e = eigSym(Mx.map((rr, i) => rr.map((v, j) => (v + Mx[j][i]) / 2)));
    let beta = mm(s11h, e.vec.map(rr => rr.slice(0, r))); beta = mm(beta, inv(beta.slice(0, r)));
    const alpha = mm(mm(s01, beta), inv(mm(mm(T_(beta), s11), beta))), Pi = mm(alpha, T_(beta)), PiY = mm(Pi, yl);
    const U0 = dY.map((rr, i) => rr.map((v, t) => v - PiY[i][t])), XXt = dX.length ? mm(dX, T_(dX)) : [];
    const gamma = dX.length ? mm(mm(U0, T_(dX)), inv(XXt)) : y.map(() => []), GX = dX.length ? mm(gamma, dX) : U0.map(rr => rr.map(() => 0));
    const U = U0.map((rr, i) => rr.map((v, t) => v - GX[i][t])), sigma = S(U, U);
    // errores estándar como VECMResults (cov_params_default y stderr_coint)
    const by = mm(T_(beta), yl), Om = [...by, ...dX], OmM = inv(mm(Om, T_(Om))), nd = dX.length, bid = zeros(K + nd, r + nd);
    for (let i = 0; i < K; i++) for (let j = 0; j < r; j++) bid[i][j] = beta[i][j]; for (let i = 0; i < nd; i++) bid[K + i][r + i] = 1;
    const mat1 = mm(mm(bid, OmM), T_(bid)), seA = alpha.map((rr, i) => rr.map((_, j) => Math.sqrt(mat1[j][j] * sigma[i][i])));
    const seG = gamma.map((rr, i) => rr.map((_, c) => Math.sqrt(mat1[K + c][K + c] * sigma[i][i])));
    const seB = zeros(K, r);
    if (K > r) { const r12 = r1.slice(r), A = inv(mm(r12, T_(r12))), Bi = inv(mm(mm(T_(alpha), inv(sigma)), alpha)), q = K - r;
      for (let k = 0; k < q * r; k++) { const v = Math.sqrt(A[Math.floor(k / r)][Math.floor(k / r)] * Bi[k % r][k % r]); seB[r + (k % q)][Math.floor(k / q)] = v; } }
    return { alpha, beta, gamma, sigma, seAlpha: seA, seBeta: seB, seGamma: seG, residuos: T_(U), nobs: T, K, r, kArDiff, det, Pi };
  }

  const ST = { mackinnonp, mackinnoncrit, adf, kpss, integracion, acf, pacf, varFit, selectOrder, vecmSelectOrder, granger, todaYamamoto, coint, johansen, rango, vecm, pChi2, pF, ncdf, dif, _lin: { inv, mm, chol, eigSym, T: T_ } };
  G.ECO_ST = ST; if (G.ECO) G.ECO.st = ST;
  if (typeof module !== "undefined") module.exports = ST;
})(typeof window !== "undefined" ? window : globalThis);
