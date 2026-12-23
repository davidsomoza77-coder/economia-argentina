"""v34 · Deuda de la Administración Central: lector de la planilla trimestral de la Secretaría de Finanzas (sin red)."""
import json, os, pathlib, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT))
import deuda_publica as D
res = []
def check(n, ok, det=None):
    res.append(ok); print(("  ok    " if ok else "  FALLA ") + n + ("" if ok else f" → {det}"))
X = ROOT / "tests" / "datos_deuda" / "deuda_publica_30-06-2026_0.xlsx"
d = D.leer_planilla(X.read_bytes(), X.name)
p = d["perfil"]
check("perfil anual: once tramos, de 2026 a 2036/2089, en millones de US$", p["anios"][0] == "2026" and p["anios"][-1] == "2036/2089" and len(p["anios"]) == 11, p["anios"])
check("perfil anual: capital e interés del total coinciden con la planilla (2027: 90.128 y 10.439)", abs(p["capital"][1] - 90128.3) < 0.2 and abs(p["interes"][1] - 10438.6) < 0.2, (p["capital"][:2], p["interes"][:2]))
check("perfil anual: tipo de cambio de referencia del corte", p["tc"] == "30/06/2026", p["tc"])
s = d["sostenibilidad"]
check("sostenibilidad: períodos anuales desde 2000 y los trimestres de 2026", s["periodos"][0] == "2000" and s["periodos"][-2:] == ["2026T1", "2026T2"], s["periodos"][-4:])
check("sostenibilidad: deuda bruta (sin la elegible pendiente) en % del PIB, 71,0% al 2T2026", abs(s["deuda_pib"][-1] - 71.02) < 0.05, s["deuda_pib"][-3:])
check("sostenibilidad: intereses pagados 1,39% del PIB y vida promedio de 4,6 años", abs(s["intereses_pib"][-1] - 1.39) < 0.05 and abs(s["vida_promedio"][-1] - 4.57) < 0.05, (s["intereses_pib"][-1], s["vida_promedio"][-1]))
sa = d["saldos"]
check("saldos trimestrales de la deuda bruta: cinco cortes, el último 474.198 millones de US$ al 30/06/2026", sa["fechas"][-1] == "2026-06-30" and abs(sa["deuda_bruta"][-1] - 474198.0) < 0.2, sa)
check("fecha de corte tomada del nombre del archivo", d["corte"] == "2026-06-30", d["corte"])
html = (ROOT / "tests" / "datos_deuda" / "pagina.html").read_text(encoding="utf-8")
check("de la página se elige la planilla con la fecha de corte más reciente", D.ultima_planilla(html).endswith("deuda_publica_30-06-2026_0.xlsx"), D.ultima_planilla(html))
with tempfile.TemporaryDirectory() as t:
    sal = os.path.join(t, "deuda.js")
    check("una planilla rota no genera archivo nuevo (código 2 si no había uno anterior)", D.main(["--archivo", str(ROOT / "tests" / "datos_deuda" / "pagina.html"), "--salida", sal]) == 2 and not os.path.exists(sal))
    check("con la planilla válida escribe deuda.js (código 0)", D.main(["--archivo", str(X), "--salida", sal]) == 0 and "window.ECO_DEUDA_TRIM" in open(sal, encoding="utf-8").read())
    open(sal, "a").write("\n")
    check("si después falla, conserva el archivo anterior (código 1)", D.main(["--archivo", str(ROOT / "tests" / "datos_deuda" / "pagina.html"), "--salida", sal]) == 1 and os.path.exists(sal))
print(f"\n{sum(res)} pasaron, {len(res) - sum(res)} fallaron"); sys.exit(0 if all(res) else 1)
