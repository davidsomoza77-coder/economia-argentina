// v30 · cotizaciones: dólar diario y en vivo, soberanos en dólares y acciones. Funciones puras (sin DOM), probadas en
// tests/test_cotizaciones.js. La página las usa en Mercados y finanzas y en el Panorama.
(function (C) {
  "use strict";
  C.COT_CASAS = [
    { k: "oficial", n: "Oficial (Banco Nación)", c: "Cotización minorista del Banco Nación, que informa Ámbito" },
    { k: "mayorista", n: "Mayorista", c: "Mercado de cambios mayorista" },
    { k: "bolsa", n: "MEP (bolsa)", c: "Dólar implícito en bonos que se compran en pesos y se venden en dólares en el país" },
    { k: "contadoconliqui", n: "Contado con liquidación", c: "Dólar implícito en títulos que se venden en dólares en el exterior" },
    { k: "blue", n: "Blue", c: "Mercado informal" }];
  C.COT_NOMBRE = k => (C.COT_CASAS.find(x => x.k === k) || { n: k }).n;
  const DIA = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);

  // Serie diaria de una casa a partir del formato compacto {base, casas: {k: {d: días desde base, v}}}
  C.serieDolar = function (cot, casa) {
    const D = cot && cot.dolar, s = D && D.casas && D.casas[casa];
    if (!s) return { f: [], v: [] };
    const b = Date.parse(D.base + "T00:00:00Z");
    return { f: s.d.map(d => iso(b + d * DIA)), v: s.v.slice() };
  };

  // Serie compacta {d: días desde la base, v} → {f: fechas AAAA-MM-DD, v}
  C.serieCompacta = function (base, s) {
    if (!s || !s.d) return { f: [], v: [] };
    const b = Date.parse((base || "2017-01-01") + "T00:00:00Z");
    return { f: s.d.map(d => iso(b + d * DIA)), v: s.v.slice() };
  };

  // Une varias series en un eje de fechas común (desde «desde» inclusive); donde una casa no cotizó queda null
  C.alinearDolar = function (cot, casas, desde) {
    const S = {}, fechas = new Set();
    for (const k of casas) { const s = C.serieDolar(cot, k); S[k] = new Map(s.f.map((f, i) => [f, s.v[i]])); s.f.forEach(f => { if (!desde || f >= desde) fechas.add(f); }); }
    const F = [...fechas].sort();
    return { fechas: F, valores: Object.fromEntries(casas.map(k => [k, F.map(f => S[k].has(f) ? S[k].get(f) : null)])) };
  };

  // Brecha porcentual de a sobre b, fecha por fecha; solo si las dos cotizaron ese día
  C.brechaSerie = (a, b) => a.map((x, i) => x != null && b[i] != null && b[i] > 0 ? (x / b[i] - 1) * 100 : null);

  // Índice base 100 en el primer valor disponible del rango
  C.indiceBase100 = a => { const i0 = a.findIndex(x => x != null && x > 0); return i0 < 0 ? a.map(() => null) : a.map(x => x == null ? null : x / a[i0] * 100); };

  // Fecha de inicio para un rango («1M», «3M», «6M», «1A», «2A», «5A», «MAX») contado desde la última fecha
  C.rangoDesde = function (ultima, cod) {
    if (!ultima || cod === "MAX") return null;
    const m = { "1M": 1, "3M": 3, "6M": 6, "1A": 12, "2A": 24, "5A": 60 }[cod]; if (!m) return null;
    const d = new Date(ultima + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - m); return iso(d.getTime());
  };

  // Fecha y hora de Argentina (UTC−3, sin horario de verano) de un instante ISO; sin zona explícita se toma como UTC
  C.horaAR = function (s, conFecha) {
    if (!s) return null;
    const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z"); if (!isFinite(t)) return null;
    const d = new Date(t - 3 * 36e5), p = n => String(n).padStart(2, "0");
    const h = p(d.getUTCHours()) + ":" + p(d.getUTCMinutes());
    return conFecha === false ? h : p(d.getUTCDate()) + "/" + p(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() + " " + h;
  };
  C.fechaAR = s => { const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z"); return isFinite(t) ? iso(t - 3 * 36e5) : null; };

  // Respuesta de DolarApi → {casa: {compra, venta, hora (ISO), fecha (AAAA-MM-DD en Argentina)}}; descarta valores no válidos
  C.vivoDolar = function (lista) {
    const out = {};
    for (const r of Array.isArray(lista) ? lista : []) {
      const casa = Array.isArray(r) ? r[0] : r && r.casa, compra = Array.isArray(r) ? r[2] : r && r.compra, venta = Array.isArray(r) ? r[3] : r && r.venta, hora = Array.isArray(r) ? r[4] : r && r.fechaActualizacion;
      if (casa && typeof venta === "number" && isFinite(venta) && venta > 0) out[casa] = { compra: typeof compra === "number" && compra > 0 ? compra : null, venta, hora: hora || null, fecha: hora ? C.fechaAR(hora) : null };
    }
    return out;
  };

  // Variación de la cotización en vivo contra el último cierre anterior a su fecha (en Argentina)
  C.variacionDia = function (cot, casa, vivo) {
    if (!vivo || !vivo.venta) return null;
    const s = C.serieDolar(cot, casa); if (!s.f.length) return null;
    let i = s.f.length - 1; while (i >= 0 && vivo.fecha && s.f[i] >= vivo.fecha) i--;
    if (i < 0) return null;
    return { previo: s.v[i], fechaPrevio: s.f[i], var: (vivo.venta / s.v[i] - 1) * 100 };
  };

  // Último valor de cada casa: la cotización en vivo si es más nueva que la serie diaria; si no, el último cierre
  C.ultimoDolar = function (cot, casa, vivo) {
    const s = C.serieDolar(cot, casa), n = s.f.length;
    const hist = n ? { venta: s.v[n - 1], fecha: s.f[n - 1], origen: "cierre" } : null;
    if (vivo && vivo.venta && (!hist || !vivo.fecha || vivo.fecha >= hist.fecha)) return { venta: vivo.venta, compra: vivo.compra, fecha: vivo.fecha, hora: vivo.hora, origen: "vivo" };
    return hist;
  };

  // Agrega a la serie diaria el valor en vivo de una fecha posterior (no reemplaza cierres)
  C.conVivo = function (s, vivo) {
    if (!vivo || !vivo.venta || !vivo.fecha || (s.f.length && vivo.fecha <= s.f[s.f.length - 1])) return { f: s.f.slice(), v: s.v.slice(), vivo: false };
    return { f: s.f.concat([vivo.fecha]), v: s.v.concat([vivo.venta]), vivo: true };
  };

  // Cierres de una acción {f, v} desde una fecha; en dólares si se pasa la serie del CCL (mismo día, sin rellenar huecos)
  C.serieAccion = function (s, desde, ccl) {
    const m = ccl ? new Map(ccl.f.map((f, i) => [f, ccl.v[i]])) : null, f = [], v = [];
    (s.f || []).forEach((d, i) => { if (desde && d < desde) return; const p = s.v[i]; f.push(d); v.push(m ? (m.has(d) ? p / m.get(d) : null) : p); });
    return { f, v };
  };

  // Resumen del panel: cantidad que sube, baja y queda igual; mayor suba y mayor baja del día
  C.resumenPanel = function (filas) {
    const ok = (filas || []).filter(r => r[2] != null);
    if (!ok.length) return null;
    const s = ok.slice().sort((a, b) => b[2] - a[2]);
    return { suben: ok.filter(r => r[2] > 0).length, bajan: ok.filter(r => r[2] < 0).length, iguales: ok.filter(r => r[2] === 0).length, mejor: s[0], peor: s[s.length - 1], mediana: s[Math.floor(s.length / 2)][2] };
  };
})(window.ECO);
