/* Comparaciones frecuentes: el cálculo de los contrastes descriptivos mensuales sobre las series originales del paquete.
   La pantalla está en datos.js desde la v64; este archivo queda con el cálculo, que también usan las pruebas en Node. */
(function (root) {
  "use strict";
  const temas = {
    salarios: {
      titulo: "Salarios y precios", claves: ["sal", "ipc"],
      nombres: ["Salarios registrados", "IPC nacional"],
      resultado: "Variación del salario real registrado", unidad: "%",
      metodo: "Se divide el crecimiento bruto del índice salarial por el del IPC nacional. El resultado mide el cambio en el poder de compra del salario registrado.",
      formula: "100 × [(salario actual / salario base) / (IPC actual / IPC base) − 1]"
    },
    industria: {
      titulo: "Industria y actividad", claves: ["ipi", "emae"],
      nombres: ["IPI manufacturero", "EMAE"],
      resultado: "Diferencia de crecimiento entre IPI y EMAE", unidad: "p.p.",
      metodo: "Los dos índices están desestacionalizados. La industria forma parte de la actividad agregada. La diferencia entre sus tasas no mide el aporte industrial al crecimiento."
    },
    cambio: {
      titulo: "Dólar y precios", claves: ["tc", "ipc"],
      nombres: ["Dólar mayorista promedio", "IPC nacional"],
      resultado: "Variación del dólar menos inflación", unidad: "p.p.",
      metodo: "El dólar mayorista se mide en pesos por dólar y se promedia en el mes. La diferencia entre las tasas no estima el efecto causal del tipo de cambio en los precios."
    },
    comercio: {
      titulo: "Comercio exterior", claves: ["expo", "impo"],
      nombres: ["Exportaciones FOB", "Importaciones CIF"],
      resultado: "Crecimiento de exportaciones menos el de importaciones", unidad: "p.p.",
      metodo: "Se comparan los cambios de los valores corrientes en dólares. Intervienen cantidades y precios. Las importaciones incluyen seguro y flete. La comparación mensual puede reflejar estacionalidad."
    }
  };
  function preparar(entorno, tema, tr) {
    if (!Object.hasOwn(temas, tema) || !["vp", "vi"].includes(tr)) throw Error("Comparación desconocida.");
    const { ECO_NATIVO: motor, ECO_DATA, ECO_CAT, ECO_META, ECO_MANIF } = entorno;
    if (!motor || !ECO_MANIF?.id) throw Error("Falta el motor o la identificación de los datos.");
    const t = temas[tema];
    const series = t.claves.map(k => {
      const meta = ECO_META?.series?.[k], cat = ECO_CAT?.series?.[k], raw = ECO_DATA?.[k];
      if (!meta || raw?.f !== "M" || cat?.f !== "M") throw Error("Sin serie mensual documentada para " + k + ".");
      const s = motor.desdeOriginal(k, raw, cat, meta, ECO_MANIF.id);
      // Mantener los huecos en los meses señalados por cualquiera de los registros.
      const excluir = new Set([raw.pp, cat.parcial?.periodo, meta.parcial?.periodo,
        ...Object.keys(meta.imputados || {})].filter(Boolean).map(p => p.slice(0, 7)));
      s.observaciones = s.observaciones.map(([d,v]) => [d, excluir.has(d.slice(0,7)) ? null : v]);
      return s;
    });
    const meses = motor.alinear(series).fechas.map(d => d.slice(0, 7));
    if (!meses.length) throw Error("No hay meses completos en común para estas series.");
    const insumos = series.map(s => ({
      s, niveles: new Map(s.observaciones), origen: new Map(s.procedencia),
      cambios: new Map(motor.transformar(s, tr)),
      ultimo: s.observaciones.findLast(([,v]) => Number.isFinite(v))[0].slice(0,7)
    }));
    function evaluar(mes) {
      if (!meses.includes(mes)) throw Error("El mes elegido no está disponible en ambas series.");
      const fecha = mes + "-01", b = new Date(fecha + "T00:00:00Z");
      b.setUTCMonth(b.getUTCMonth() - (tr === "vi" ? 12 : 1));
      const base = b.toISOString().slice(0, 10);
      const filas = insumos.map(({s, niveles, origen, cambios, ultimo}, i) => {
        const dato = d => ({
          periodo: d.slice(0,7), valor: niveles.get(d) ?? null,
          origen: niveles.get(d) == null || origen.get(d) === s.meta.id ? null : origen.get(d) ?? null
        });
        return {
          clave: t.claves[i], indicador: t.nombres[i], titulo: s.meta.titulo, unidad: s.meta.unidad,
          fuente: s.meta.fuente, ultimo, base: dato(base), actual: dato(fecha), variacion_pct: cambios.get(fecha)
        };
      });
      const [a, c] = filas;
      let valor = null;
      if (filas.every(x => Number.isFinite(x.variacion_pct))) {
        if (tema !== "salarios") valor = a.variacion_pct - c.variacion_pct;
        else if (c.actual.valor > 0 && c.base.valor > 0 && a.base.valor > 0)
          valor = ((a.actual.valor / a.base.valor) / (c.actual.valor / c.base.valor) - 1) * 100;
      }
      return {
        version: 1, datos: ECO_MANIF.id, release: ECO_META.release || null, tema,
        frecuencia: "M", transformacion: tr, periodo: mes, base: base.slice(0, 7),
        ultimo_comun: meses.at(-1), series: filas, indicador: t.resultado,
        valor: Number.isFinite(valor) ? valor : null, unidad: t.unidad, metodo: t.metodo,
        formula: t.formula || "Variación porcentual de " + t.nombres[0] + " menos la de " + t.nombres[1]
      };
    }
    return { meses, evaluar };
  }
  if (typeof module === "object" && module.exports) {
    module.exports = { preparar, temas };
    return;
  }
  root.ECO_COMPARACIONES = { preparar, temas };   // v64: lo usa la pantalla, en datos.js
})(typeof window === "undefined" ? globalThis : window);
