"""Corre todas las suites y guarda sus resultados en pruebas_resultado.json (revisión 09, punto 100): la guía y el inventario toman
los conteos de este archivo, no de un texto escrito a mano. Uso: python tests/correr_todo.py [--e2e]"""
import json, os, platform, re, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUITES = [("cálculo (JavaScript)", ["node", "tests/run_tests.js"]), ("un solo núcleo de cálculo (malla y frecuencia original)", ["node", "tests/test_paridad_motores.cjs"]), ("completado desde el organismo oficial", [sys.executable, "tests/test_completar_oficial.py"]), ("deuda de la Administración Central (planilla trimestral)", [sys.executable, "tests/test_deuda.py"]), ("actualizador", [sys.executable, "tests/test_actualizar.py"]),
          ("paquete y manifiesto", [sys.executable, "tests/test_paquete.py"]), ("contrastes con SciPy", [sys.executable, "tests/contraste_scipy.py"]),
          ("motor de series temporales", [sys.executable, "-W", "ignore", "tests/test_motor.py"]), ("cointegración y VECM", [sys.executable, "-W", "ignore", "tests/test_cointegracion.py"]),
          ("contratos de resultados", [sys.executable, "-W", "ignore", "tests/test_contrato.py"]), ("informes PDF y Excel", [sys.executable, "-W", "ignore", "tests/test_informes.py"]), ("servicio local y VECM configurable", [sys.executable, "-W", "ignore", "tests/test_servicio.py"]),
          ("asistente y evaluación de 60 casos", ["node", "tests/test_asistente.js"]), ("asistente de consulta rápida: batería de preguntas típicas", ["node", "tests/test_consulta.js"]), ("proveedor del asistente", [sys.executable, "-W", "ignore", "tests/test_asistente_proveedor.py"]),
          ("empresas, escenarios y contratos de dominio", ["node", "tests/test_empresas.js"]), ("vintages", [sys.executable, "tests/test_vintages.py"]), ("datos de mercado al cierre", [sys.executable, "tests/test_mercado.py"]),
          ("aprobación técnica y publicación", [sys.executable, "tests/test_operacion.py"]),
          ("cotizaciones: dólar, soberanos y acciones (JavaScript)", ["node", "tests/test_cotizaciones.js"]), ("cotizaciones: dólar, soberanos y acciones (actualizador)", [sys.executable, "tests/test_cotizaciones.py"]), ("métodos incorporados de la beta contra referencias independientes", [sys.executable, "tests/test_metodos.py"]), ("empalmes por concepto", [sys.executable, "tests/test_empalmes.py"]), ("INDEC directo con respaldo de datos.gob.ar", [sys.executable, "-W", "ignore", "tests/test_indec.py"]), ("Rev17 experimental: búsqueda, EPH, controles", ["node", "tests/test_rev17.js"]), ("Rev18 experimental: constructor EPH y asistente", ["node", "tests/test_rev18.js"]), ("Rev18 contraste NumPy EPH", [sys.executable, "tests/contraste_rev18.py"]), ("Rev19 constructor no lineal EPH", ["node", "tests/test_rev19.js"]), ("Rev19 contraste independiente EPH", [sys.executable, "tests/contraste_rev19.py"]), ("Rev21 aceptación científica y registro", ["node", "tests/test_rev21.js"]), ("Rev22 mercados y publicación", [sys.executable, "tests/test_rev22.py"]), ("Rev22 registro transaccional", ["node", "tests/test_rev22_registro.js"])]


def main():
    suites = list(SUITES) + [("Rev23 contrato común", ["node", "tests/test_rev23.js"]), ("Rev23 seguridad HTTP loopback", [sys.executable,"tests/test_rev23_seguridad.py"])] + ([("navegación (Chromium y WebKit)", [sys.executable, "-W", "ignore", "tests/e2e.py"])] if "--e2e" in sys.argv else [])
    suites += [("Rev24 validación adversaria", ["node","tests/test_rev24.js"]),("Rev24 conciliación EPH",[sys.executable,"tests/test_rev24_eph.py"])]
    if "--e2e" in sys.argv: suites += [("Rev22 interfaz inline", [sys.executable,"tests/test_rev22_inline.py"]),("Rev22 navegador con origen local", [sys.executable,"tests/test_rev22_ui.py"]),("Rev23 interfaz inline", [sys.executable,"tests/test_rev23_ui.py"]),("Rev24 interfaz dirigida",[sys.executable,"tests/test_rev24_ui.py"]),("Rev18 regresión, proyectos y asistente en navegador",[sys.executable,"tests/test_rev18_ui.py"]),("Rev21 registro en navegador",[sys.executable,"tests/test_rev21_ui.py"]),("v33 recorridos de investigación",[sys.executable,"tests/test_recorridos.py"]),("v46 Empresas, Mis trabajos e Informes",[sys.executable,"tests/test_v46_ui.py"]),("v48 gráficos y animaciones",[sys.executable,"tests/test_v48_visual.py"]),("v49 lectura más liviana",[sys.executable,"tests/test_v49_lectura.py"]),("v51 esquema común y contraste",[sys.executable,"tests/test_v51_esquema.py"]),("v52 informes por módulo, tipografía y auditoría v48",[sys.executable,"tests/test_v52_informes.py"]),("v54 ajustes de presentación",[sys.executable,"tests/test_v54_ajustes.py"]),("v56 carga a pedido de los datos pesados",[sys.executable,"tests/test_v56_diferida.py"]),("v57 HTML de base: barra, búsqueda, portada y firma",[sys.executable,"tests/test_v57_base.py"]),("v58 HTML de base: cabecera y pestañas",[sys.executable,"tests/test_v58_cabecera.py"]),("v59 arranque más liviano",[sys.executable,"tests/test_v59_arranque.py"]),("v61 guía visual: día y noche",[sys.executable,"tests/test_v61_temas.py"]),("v63 Simulación en un solo archivo",[sys.executable,"tests/test_v63_simulacion.py"]),("v64 Datos en un solo archivo",[sys.executable,"tests/test_v64_datos.py"]),("v65 Análisis en un solo archivo y listas ocultas livianas",[sys.executable,"tests/test_v65_analisis.py"]),("v66 Panorama en un solo archivo",[sys.executable,"tests/test_v66_panorama.py"]),("v68 Empleo e ingresos en un solo archivo",[sys.executable,"tests/test_v68_empleo.py"]),("v69 Mercados en un solo archivo",[sys.executable,"tests/test_v69_mercados.py"]),("v70 Empresas en un solo archivo",[sys.executable,"tests/test_v70_empresas.py"]),("v71 Mis trabajos en un solo archivo",[sys.executable,"tests/test_v71_trabajos.py"]),("v72 catálogo de series armado una vez",[sys.executable,"tests/test_v72_catalogo.py"]),("v73 gráficos con estilo y tarjetas breves",[sys.executable,"tests/test_v73_graficos.py"]),("v74 dirección de arte Editorial A",[sys.executable,"tests/test_v74_editorial.py"]),("v75 correcciones de uso de prioridad alta",[sys.executable,"tests/test_v75_ux.py"]),("v76 correcciones de uso de prioridad media",[sys.executable,"tests/test_v76_ux.py"]),("v77 correcciones de uso, segunda tanda",[sys.executable,"tests/test_v77_ux.py"]),("v78 auditoría técnica y pedidos de la dirección",[sys.executable,"tests/test_v78_auditoria.py"]),("v79 auditoría técnica de la v78",[sys.executable,"tests/test_v79_auditoria.py"]),("v80 auditoría visual y de uso de la v78",[sys.executable,"tests/test_v80_visual.py"]),("v81 auditoría técnica de la v80",[sys.executable,"tests/test_v81_auditoria.py"]),("v82 detalles antes de la tercera auditoría visual",[sys.executable,"tests/test_v82_detalles.py"]),("v83 Datos para graficar y pase a Análisis",[sys.executable,"tests/test_v83_datos_analisis.py"]),("v84 auditoría visual de la v83 y botones de ayuda",[sys.executable,"tests/test_v84_auditoria_visual.py"])]
    out = {"fecha": time.strftime("%Y-%m-%d %H:%M"), "python": platform.python_version(), "suites": []}
    try:
        import statsmodels
        out["statsmodels"] = statsmodels.__version__
    except ImportError:
        pass
    for nombre, cmd in suites:
        t0 = time.time()
        try:
            p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=int(os.environ.get("ECOARG_TIMEOUT_SUITE", "600")))
        except subprocess.TimeoutExpired:
            out["suites"].append({"suite":nombre,"pasaron":0,"fallaron":1,"codigo":124,"segundos":round(time.time()-t0,1),"estado":"timeout"})
            print(nombre+": interrumpida por timeout",flush=True); continue
        txt = p.stdout + p.stderr
        partes = re.findall(r"(\d+) pasaron, (\d+) fallaron(?: \(([^)]+)\))?", txt)
        if p.returncode and partes and not any(int(b)>0 for a,b,c in partes): partes.append(("0","1","ejecución no exitosa"))
        for ok, mal, etiqueta in partes or [("0", "1", "")]:
            out["suites"].append({"suite": nombre + (f" · {etiqueta}" if etiqueta else ""), "pasaron": int(ok), "fallaron": int(mal), "codigo": p.returncode, "segundos": round(time.time() - t0, 1)})
        print(f"{nombre}: " + "; ".join(f"{a} pasaron, {b} fallaron" + (f" ({c})" if c else "") for a, b, c in partes) + f" [{time.time() - t0:.0f} s]", flush=True)
    out["total_pasaron"] = sum(s["pasaron"] for s in out["suites"]); out["total_fallaron"] = sum(s["fallaron"] for s in out["suites"])
    out["completo"] = "--e2e" in sys.argv
    sys.path.insert(0, ROOT)
    import observar_corrida
    out["huellas"] = observar_corrida.huellas_software()  # revisión 10: la aprobación exige pruebas hechas con el código actual
    json.dump(out, open(os.path.join(ROOT, "pruebas_resultado.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Total: {out['total_pasaron']} pasaron, {out['total_fallaron']} fallaron.")
    return 1 if out["total_fallaron"] else 0


if __name__ == "__main__":
    sys.exit(main())
