"""Métodos incorporados desde la beta: cada prueba contrasta el cálculo de la plataforma con una implementación
independiente (NumPy, SciPy, statsmodels o Node sin la plataforma). Cuenta como pasada la prueba que termina con código 0."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = sys.executable
PRUEBAS = [
    ("escenario base del REM desde la última encuesta", [PY, "pruebas_metodos/rem_base_prueba.py"]),
    ("laboratorio EPH: trimestres nuevos incorporados solos, sin tocar lo publicado", [PY, "-W", "ignore", "pruebas_metodos/eph_laboratorio_prueba.py"]),
    # v33 · punto 3: pruebas de la BETA que estaban copiadas pero no se ejecutaban y pasan sobre la plataforma
    ("EPH: canastas de pobreza e indigencia por región (beta)", [PY, "pruebas_metodos/canastas_eph.py"]),
    ("EPH: deciles con acumulación entera y fracciones (beta)", [PY, "pruebas_metodos/orden_deciles.py"]),
    ("EPH: recuperación de archivos individuales y rechazo de ambigüedad (beta)", [PY, "pruebas_metodos/recuperar_eph.py"]),
    ("EPH: vigencia de los trimestres publicados (beta)", [PY, "pruebas_metodos/vigencia_eph.py"]),
    ("EPH: manifiesto de bases históricas (beta)", [PY, "pruebas_metodos/manifiesto_eph.py", "--motor", "."]),
    ("EPH: trimestre sintético de punta a punta (beta)", [PY, "pruebas_metodos/eph_sintetica.py", "--motor", "."]),
    ("mercado: cierre de la rueda (beta)", [PY, "pruebas_metodos/cierre_mercado.py"]),
    ("series: continuidad entre versiones (beta)", [PY, "pruebas_metodos/continuidad.py"]),
    ("series: contraste con el CSV del portal (beta)", [PY, "pruebas_metodos/contraste_csv.py"]),
    ("series: relectura de historia, frecuencia, cobertura y escala (beta)", ["node", "pruebas_metodos/contrastar_historia.cjs"]),
    ("paquete y despliegue (beta)", [PY, "pruebas_metodos/paquete.py"]),
    ("despliegue: verificación de lo servido (beta)", [PY, "pruebas_metodos/despliegue.py"]),
    ("frecuencias M, T, S y A", ["node", "pruebas_metodos/frecuencias.cjs"]),
    ("comparador de frecuencias sobre datos reales", ["node", "pruebas_metodos/comparador.cjs", "."]),
    ("Denton (fixtures)", ["node", "denton.js"]),
    ("Denton contra SVD", [PY, "pruebas_metodos/denton_reference.py"]),
    ("Chow-Lin contra GLS de SciPy", [PY, "pruebas_metodos/chow_lin_reference.py"]),
    ("variables instrumentales (2SLS)", [PY, "pruebas_metodos/iv_reference.py"]),
    ("variables instrumentales: primera etapa", [PY, "pruebas_metodos/iv_primera_etapa.py"]),
    ("variables instrumentales con HAC", [PY, "pruebas_metodos/iv_hac_reference.py"]),
    ("registro de series derivadas de la EPH", ["node", "pruebas_metodos/registro_eph.cjs"]),
    ("modelos estructurales", ["node", "pruebas_metodos/modelos_estructurales.cjs"]),
    ("FGLS", [PY, "pruebas_metodos/fgls_reference.py"]),
    ("VAR y ARDL", [PY, "pruebas_metodos/var_ardl_reference.py"]),
    ("VAR: impulso-respuesta y descomposición de varianza", [PY, "pruebas_metodos/var_irf_reference.py"]),
    ("ARDL de largo plazo", [PY, "pruebas_metodos/ardl_largo_reference.py"]),
    ("panel con efectos fijos", [PY, "pruebas_metodos/panel_reference.py"]),
    ("diferencias en diferencias longitudinal", [PY, "pruebas_metodos/re_did_reference.py"]),
    ("diferencias en diferencias con cortes repetidos", [PY, "pruebas_metodos/did_cortes_reference.py"]),
    ("diferencias en diferencias escalonado", [PY, "pruebas_metodos/did_escalonado_reference.py"]),
    ("Python reproducible para cualquier serie", [PY, "pruebas_metodos/python_universal.py"]),
    ("diagnósticos lineales: HC2/HC3, VIF, Breusch-Godfrey e influencia", [PY, "pruebas_metodos/mat_001_reference.py"]),
    ("armonización (fixtures)", ["node", "herramientas/armonizar.cjs", "--test"]),
    ("contrato de resultados", ["node", "pruebas_metodos/contrato.cjs"]),
    ("riesgo país diario", ["node", "pruebas_metodos/riesgo.cjs"]),
    ("calendario nativo de frecuencias", ["node", "tests/test_motor_nativo.cjs"]),
    ("catálogo único: copias idénticas agrupadas y títulos legibles", ["node", "pruebas_metodos/catalogo_unico.cjs"]),
    ("cambio de frecuencia: interpolación suave, agregación exacta y nota", ["node", "pruebas_metodos/conversion_frecuencias.cjs"]),
    ("malla única: extensión hacia atrás e historia empalmada sin pisar datos", ["node", "pruebas_metodos/malla_larga.cjs"]),
    ("indicadores trimestrales de la EPH: estimadores, estructura y contraste independiente", [sys.executable, "pruebas_metodos/eph_indicadores_prueba.py"]),
    ("constructor EPH del navegador contra el catálogo en Python", ["node", "pruebas_metodos/eph_constructor.cjs"]),
    ("etapa 5: orden de integración, correlograma, Engle y Granger, Johansen, Granger, Toda-Yamamoto y VECM contra statsmodels", [PY, "pruebas_metodos/series_pruebas_reference.py"]),
    ("etapa 5: AR(p), regresión discontinua, potencia y efectos aleatorios contra statsmodels y linearmodels", [PY, "-W", "ignore", "pruebas_metodos/modelos_etapa5_reference.py"]),
    ("etapa 6: constructor de modelos (series y microdatos) contra statsmodels, NumPy y SciPy", [PY, "-W", "ignore", "pruebas_metodos/constructor_reference.py"]),
    ("etapa 6: bases ampliadas de la EPH alineadas con las bases certificadas", [PY, "tests/test_eph_ampliada.py"]),
    ("lectura directa de planillas del INDEC: lector, emparejamiento, auditoría independiente y nombres por informe", [sys.executable, "pruebas_metodos/planillas_prueba.py"]),
]

ok = mal = 0
for nombre, cmd in PRUEBAS:
    try:
        p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=600)
        bien = p.returncode == 0
        resumen = (p.stdout + p.stderr).strip().splitlines()[-1:] or [""]
    except subprocess.TimeoutExpired:
        bien, resumen = False, ["tiempo agotado"]
    ok += bien; mal += not bien
    print(("  ok    " if bien else "  FALLA ") + nombre + " · " + re.sub(r"(\d+) pasaron, (\d+) fallaron", r"\1 bien, \2 mal", resumen[0][:160]))
print(f"{ok} pasaron, {mal} fallaron")
sys.exit(1 if mal else 0)
