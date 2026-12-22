"""v33 · escenario base del REM desde la planilla histórica del BCRA (rem_base.py) y su paso en el actualizador."""
import io, os, sys, json, math, tempfile, shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT))
import rem_base as RB  # noqa: E402
import actualizar_datos as AD  # noqa: E402
import pandas as pd  # noqa: E402

FIX = ROOT / "tests" / "datos_indec" / "rem_encuestas_ago_nov_2026.xlsx"
res = []
def T(n, ok, d=""):
    res.append(bool(ok)); print(("  ok    " if ok else "  FALLA ") + n + ("" if ok else " → " + str(d)[:300]))

def solo_hasta(fecha):
    """La misma planilla sin las encuestas posteriores a la fecha (simula el archivo de ese momento)."""
    raw = pd.read_excel(FIX, sheet_name="Base de Datos Completa", header=None)
    f = pd.to_datetime(raw.iloc[2:, 0], errors="coerce")
    keep = pd.concat([raw.iloc[:2], raw.iloc[2:][f <= pd.Timestamp(fecha)]])
    b = io.BytesIO()
    with pd.ExcelWriter(b) as w:
        keep.to_excel(w, sheet_name="Base de Datos Completa", header=False, index=False)
    return b.getvalue()

nov = RB.desde_planilla(FIX.read_bytes())
T("encuesta de noviembre de 2026: inflación de nov y dic, a 12 meses, TAMAR y dólar al cierre de 2026 y de 2027 (los valores del simulador)",
  nov["encuesta"] == "2026-11" and nov["trimestre0"] == "2026-10" and nov["m"][0] == 1.8 and abs(nov["m"][1] - 1.9429) < 1e-3 and nov["e12"] == 23.5
  and nov["tamar"] == [24.0, 22.45] and nov["tc"][0] == 1616.0 and abs(nov["tc"][1] - 2028.415) < 1e-6 and nov["etiqueta"] == "nov 2026", nov)
ago = RB.desde_planilla(solo_hasta("2026-08-31"))
T("encuesta de agosto: el trimestre 0 es el tercero (julio a septiembre) y el dólar y la TAMAR finales son los esperados a 12 meses",
  ago["encuesta"] == "2026-08" and ago["trimestre0"] == "2026-07" and all(math.isfinite(v) for v in ago["m"] + ago["tamar"] + ago["tc"] + [ago["e12"]])
  and ago["tc"][1] != nov["tc"][1] and ago["tc"][0] < ago["tc"][1], ago)
malo = io.BytesIO()
with pd.ExcelWriter(malo) as w:
    pd.DataFrame([["x"], ["Fecha de pronóstico"]]).to_excel(w, sheet_name="Base de Datos Completa", header=False, index=False)
try:
    RB.desde_planilla(malo.getvalue()); T("una planilla sin las columnas esperadas falla (el release conserva la base anterior)", False)
except RB.FormatoREM:
    T("una planilla sin las columnas esperadas falla (el release conserva la base anterior)", True)
# el actualizador toma el archivo descargado más reciente
d = tempfile.mkdtemp(); a = os.path.join(d, "indec", "_archivos"); os.makedirs(a)
for nombre, consulta, contenido in [("aaaa_relevamiento-expectativas-mercado-historico.xlsx", "2026-09-05T10:00:00", solo_hasta("2026-08-31")),
                                    ("bbbb_relevamiento-expectativas-mercado-historico.xlsx", "2026-12-05T10:00:00", FIX.read_bytes())]:
    open(os.path.join(a, nombre), "wb").write(contenido)
    json.dump({"consulta": consulta}, open(os.path.join(a, nombre + ".meta.json"), "w"))
r = AD.rem_base_de_crudos(d)
T("el actualizador arma la base con la descarga más reciente del archivo del REM", r and r["encuesta"] == "2026-11" and r["archivo"].startswith("bbbb_"), r)
T("sin el archivo del REM entre los crudos no se inventa una base", AD.rem_base_de_crudos(tempfile.mkdtemp()) is None)
shutil.rmtree(d)
print(f"{sum(res)} pasaron, {len(res) - sum(res)} fallaron")
sys.exit(0 if all(res) else 1)
