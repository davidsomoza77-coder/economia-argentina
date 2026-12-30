"""Arma el paquete publicable de ECONOMÍA Argentina y lo verifica contra su manifiesto (revisión 06, punto 67).

El manifiesto se genera al final, cuando ya no queda nada por cambiar, y declara cada archivo del paquete con su tamaño y su
SHA-256 (código, datos, metadatos, pruebas, flujos de GitHub, dependencias y, si existen, crudos y releases del actualizador).
Después se arma el ZIP y se vuelve a abrir para comprobar byte por byte que coincide: cero divergencias, ningún archivo sin
declarar y ninguno declarado que falte. Cualquier modificación posterior invalida el paquete.

Revisión 11, punto 117: el artefacto sellado y los registros operativos están separados. Primero se congela la evidencia de la
corrida (evidencia_corrida.json) y se genera el inventario de contenido; después se sella el manifiesto, al final. Los registros
que se escriben después de sellar (bitácora, estado integral, atestación y registro de despliegues; operacion.json,
registros_operativos) no entran en el manifiesto: se nombran sin huella, así escribirlos no altera el artefacto sellado. La
decisión técnica se publica aparte, en la atestación (observar_corrida.py --atestar), vinculada al hash de este manifiesto.

Uso:
  python empaquetar.py [destino.zip]        sella (evidencia, inventario y manifiesto), arma el ZIP y lo verifica (por defecto ../ECONOMIA_Argentina_prototipo.zip)
  python empaquetar.py --verificar RUTA     verifica una carpeta o un ZIP contra el manifiesto que trae adentro
  python empaquetar.py --sellar             congela la evidencia, genera el inventario de contenido y sella el manifiesto, sin armar el ZIP
  python empaquetar.py --registros R.zip    copia aparte de los registros operativos (bitácora, estado integral, atestación, despliegues)
Sale con código 1 si la verificación falla. No regenera huellas para tapar un cambio: si algo no coincide, lo informa.
"""
import fnmatch, hashlib, json, os, sys, time, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
RAIZ = "ecoarg"
REGISTROS = json.load(open(os.path.join(HERE, "operacion.json"), encoding="utf-8")).get("registros_operativos", {}).get("archivos", [])
EXCLUIR = REGISTROS + ["series-masivas/*", "eph-historica/*", "crudos/*", "releases/2*", "ramas/*", "motor/.servicio_token", "motor/asistente_uso.jsonl", "motor/asistente.json", "evidencia_corrida.json.tmp", "__pycache__/*", "motor/cache/*", "*.staging", ".tmp_lab_*", "*/.tmp_lab_*", "*/__pycache__/*", "*.pyc", ".actualizar.lock", "staging/*", "*.zip", "eph_aglo.json", "eph_series.json", ".DS_Store", "eph_raw/*", "manifiesto.json", ".git/*", "_sitio/*", ".venv/*", "docs/identidad/*.pdf"]  # v61: las guías en PDF quedan en el repositorio; el paquete lleva su versión en texto (docs/IDENTIDAD_VISUAL.md)
REQUERIDOS = ["index.html", "data.js", "catalogo.js", "manifiesto_datos.js", "catalogo_series.json", "actualizar_datos.py", "reconstruir.py", "empaquetar.py",
              "requirements.txt", "auditar_historia.py", "observar_corrida.py", "auditar_sincronizacion.py", ".github/workflows/actualizar_datos.yml", ".github/workflows/pruebas.yml", ".github/workflows/publicar_sitio.yml", "armar_sitio.py", "verificar_servido.py", "motor/iniciar_motor_windows.bat", "estado_publico.js", "tests/run_tests.js", "tests/test_actualizar.py",
              "tests/test_motor.py", "operacion.json", "laboratorio_series.js", "motor/series_temporales.py", "motor/exportar_series.js", "motor/laboratorio.json",
              "motor/compat.py", "motor/estimar.py", "motor/cointegracion.py", "motor/cointegracion.json", "cointegracion_resultados.js", "requirements.lock",
              "tests/test_cointegracion.py", "tests/test_operacion.py", "tests/correr_todo.py", "inventario.py", "estado_actualizacion.py", "motor/montecarlo_johansen.py", "motor/montecarlo_johansen.json",
              "motor/contrato.py", "motor/esquemas.json", "contrato.js", "esquemas.js", "tests/test_contrato.py", "tests/paridad_contrato.js", "informes.js", "tests/test_informes.py", "tests/generar_informe.js", "servicio.js", "motor/servicio.py", "motor/trabajo.py", "motor/estimar_vecm.py", "tests/test_servicio.py", "registro.js", "asistente.js", "app12.js", "motor/asistente.py", "tests/test_asistente.js", "tests/eval_asistente.json", "tests/test_asistente_proveedor.py", "inventario_guia.md", "vintages.py", "empresas.js", "app13.js", "tests/test_empresas.js", "tests/test_vintages.py", "tests/benchmark_series.js", "actualizar_mercado.py", "motor/instrumentos_mercado.json", "tests/test_mercado.py", "app14.js", "motor/calendario_mercado.json", "navegacion.json", "mapa_navegacion.md"] + \
    [f"core{s}.js" for s in ("", "2", "3", "4", "5", "6", "7")] + [f"app{s}.js" for s in ("", "2", "3", "4", "5", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17")]  # v63: app6 y app7 pasaron a simulacion.js + ["actualizar_cotizaciones.py", "motor/flujos_soberanos.json", "motor/eventos_societarios.json", "cotizaciones.js", "tests/test_cotizaciones.py", "tests/test_cotizaciones.js", "busqueda.js", "app18.js", "tests/test_rev17.js", "micro_laboratorio.js", "app19.js", "tests/test_rev18.js", "tests/test_rev19.js", "tests/contraste_rev19.py", "LEEME_Rev19_experimental.md"]

REQUERIDOS += ["resultados_comunes.js", "app20.js", "app21.js", "calibracion.js", "simulacion.js", "valuacion.js", "app23.js", "app24.js", "consulta.js", "tests/test_consulta.js", "tests/test_rev23.js", "tests/test_rev23_seguridad.py", "tests/test_rev23_ui.py", "LEEME_Rev23_experimental.md"]

REQUERIDOS += ["app25.js", "app26.js", "app27.js", "app28.js"] + [f"img/cabecera_{i}.jpg" for i in range(1, 9)] + [f"img/cabecera_{i}_2x.jpg" for i in range(1, 9)] + ["img/portada.jpg", "img/portada_780.jpg"]

REQUERIDOS += ["fuentes_indec.py", "tests/test_indec.py", "tests/datos_indec/sh_emae_mensual_base2004.xls", "tests/datos_indec/sh_emae_actividad_base2004.xls"]

REQUERIDOS += ["eph_indicadores.js", "herramientas/eph_fuentes.json", "motor/eph_indicadores.py", "herramientas/eph_nuevo.py", "pruebas_metodos/eph_indicadores_prueba.py", "pruebas_metodos/eph_constructor.cjs", "planillas.py", "herramientas/migrar_fuentes.py", "pruebas_metodos/planillas_prueba.py", "tests/datos_indec/serie_supermercados.xlsx", "tests/datos_indec/serie_autoservicios_mayoristas.xlsx", "tests/datos_indec/sh_compras_11_26.xls", "tests/datos_indec/sh_compras_12_26.xls", "tests/datos_indec/sh_capacidad_12_26.xls", "tests/datos_indec/indice_salarios.csv", "tests/datos_indec/sh_issp_2026.xls", "tests/datos_indec/sh_oferta_demanda_12_26.xls", "tests/datos_indec/trabajoregistrado_2609_estadisticas.xlsx", "tests/datos_indec/relevamiento-expectativas-mercado-historico.xlsx", "tests/datos_indec/cuadros_tasas_indicadores_eph_12_26.xls", "tests/datos_indec/cin_II_2026.xls", "tests/datos_indec/cin_III_2026.xls", "tests/datos_indec/ripte.html", "tests/datos_indec/cuadros_eph_informe_12_26.xls"]

REQUERIDOS += ["nucleo_series.js", "motor_nativo.js", "acceso_masivo.js", "masivo_puente.js", "malla.js", "masivo_ui.js", "variables.js", "variables_ui.js", "comparador_frecuencias.js", "comparador_ui.js",
               "chow_lin.js", "denton.js", "lineal_ui.js", "panel_universal.js", "panel_universal_ui.js", "did_cortes.js", "did_cortes_ui.js", "did_escalonado.js",
               "did_escalonado_ui.js", "riesgo_diario.js", "estructura_datos.js", "clasificacion_variables.js", "utilizabilidad.js", "vigencia_ui.js", "observatorio_beta.js",
               "biblioteca_beta.js", "explorador_seccion.js", "identidad.js", "vendor/faustina-latin-wght-normal.woff2", "vendor/faustina-latin-ext-wght-normal.woff2", "vendor/LICENSE-Faustina.txt", "vendor/archivo-latin-wght-normal.woff2", "vendor/archivo-latin-ext-wght-normal.woff2", "vendor/LICENSE-Archivo.txt", "econometria_modo.js", "cuentas_nacionales.py", "tests/test_metodos.py", "tests/test_recorridos.py", "rem_base.py", "herramientas/eph_laboratorio.py", "pruebas_metodos/eph_laboratorio_prueba.py", "pruebas_metodos/rem_base_prueba.py", "tests/datos_indec/rem_encuestas_ago_nov_2026.xlsx", "tests/datos_indec/pbi_80-05_cuadro1.xls", "herramientas/cuentas_nacionales/archivo.json", "tests/datos_indec/ica_cuadros_18_12_26.xls", "tests/datos_indec/serie_cba_cbt.xls", "tests/datos_indec/serie_ipi_minero.xlsx", "tests/datos_indec/sh_isac_2026.xls", "tests/datos_indec/sh_ipi_manufacturero_2026.xls",
               ".github/workflows/actualizar_masivo.yml", "herramientas/armonizar.cjs", "herramientas/preparar_eph_historica.py", "herramientas/eph_historica_aprobada.json", "empalmes.py", "depurar_masivo.py", "tests/test_empalmes.py"]

REQUERIDOS += ["tests/test_rev24.js", "tests/test_rev24_eph.py", "tests/test_rev24_ui.py", "LEEME_Rev24_experimental.md"]
REQUERIDOS += ["series_pruebas.js", "econometria_flujo.js", "pruebas_metodos/series_pruebas_reference.py", "pruebas_metodos/modelos_etapa5_reference.py"]
REQUERIDOS += ["constructor_motor.js", "constructor.js", "constructor_eph.js", "herramientas/eph_ampliada.py", "pruebas_metodos/constructor_reference.py", "tests/test_eph_ampliada.py"]
REQUERIDOS += ["monitor.js", "graficos.js", "graficos_estilo.js", "animaciones.js", "breves.js", "simplificar.js", "informes_modulos.js", "referencias_modelos.js", "carga_diferida.js", "tema.js", "noche.css", "herramientas/generar_noche.py", "herramientas/noche_ajustes.css", "docs/IDENTIDAD_VISUAL.md", "herramientas/auditar_contraste.py", "vendor/source-serif-4-latin-wght-normal.woff2", "vendor/ibm-plex-sans-latin-500-normal.woff2", "vendor/ibm-plex-sans-latin-600-normal.woff2", "herramientas/foto_referencia.py", "img/informe_portada.jpg", "img/informe_cabecera.jpg", "vendor/informe_manrope_400.ttf", "vendor/informe_manrope_700.ttf", "vendor/informe_faustina_700.ttf", "coyuntura_temas.js", "deuda_publica.py", "deuda.js", "tests/test_deuda.py", "tests/datos_deuda/deuda_publica_30-06-2026_0.xlsx", "tests/datos_deuda/pagina.html"]
REQUERIDOS += ["motor/completar_oficial.py", "herramientas/canal_oficial_masivo.json", "herramientas/terminadas_masivo.json", "tests/test_completar_oficial.py"]

def sha_bytes(b):
    return hashlib.sha256(b).hexdigest()


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def excluido(rel):
    return any(fnmatch.fnmatch(rel, p) or rel.startswith(p.rstrip("*")) and p.endswith("/*") for p in EXCLUIR)


def archivos(base=HERE):
    out = []
    # v32: releases puede ser un enlace a la rama datos-crudos (ramas/auditoria): se sigue el enlace, pero sin bajar a las
    # carpetas de cada release ni a crudos/ramas, que no entran en el sello
    for d, sub, fs in os.walk(base, followlinks=True):
        sub[:] = sorted(s for s in sub if s not in ("__pycache__", "staging", "eph_raw", ".git", "_sitio", ".venv"))
        if os.path.samefile(d, base):
            sub[:] = [s for s in sub if s not in ("ramas", "crudos", "series-masivas", "eph-historica", "node_modules")]
        elif os.path.relpath(d, base).replace(os.sep, "/") == "releases":
            sub[:] = []
        for f in sorted(fs):
            rel = os.path.relpath(os.path.join(d, f), base).replace(os.sep, "/")
            if not excluido(rel):
                out.append(rel)
    return out


def congelar_evidencia():
    """Copia, dentro del artefacto, la entrada de la bitácora de la corrida que produjo el release vigente (la bitácora sigue
    creciendo después de sellar y por eso no forma parte del artefacto)."""
    b = os.path.join(HERE, "bitacora_corridas.jsonl")
    rel = open(os.path.join(HERE, "releases", "ACTUAL"), encoding="utf-8").read().strip() if os.path.exists(os.path.join(HERE, "releases", "ACTUAL")) else None
    E = [json.loads(l) for l in open(b, encoding="utf-8")] if os.path.exists(b) else []
    u = [e for e in E if e.get("tipo") == "corrida" and e.get("release_vigente") == rel]
    dest = os.path.join(HERE, "evidencia_corrida.json")
    if u:
        tmp = dest + ".tmp"
        json.dump({"_doc": "Copia congelada al sellar: la entrada de bitacora_corridas.jsonl de la última corrida del release vigente.", "release": rel, "corrida": u[-1]},
                  open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        os.replace(tmp, dest)


def manifiesto():
    sys.path.insert(0, HERE)
    import reconstruir
    congelar_evidencia()
    reconstruir.escribir_manifiesto_datos()  # primero la identidad de los datos, que también entra en el paquete
    import subprocess
    r = subprocess.run([sys.executable, os.path.join(HERE, "inventario.py")], cwd=HERE, capture_output=True, text=True)  # inventario de contenido, antes del sello
    if r.returncode:
        sys.exit("No se pudo generar el inventario de contenido: " + (r.stderr or r.stdout)[-400:])
    reconstruir.manifiesto(os.environ.get("ECOARG_EPH", os.path.join(HERE, "eph_raw")))  # secciones históricas (entradas, código, salidas)
    m = json.load(open(os.path.join(HERE, "manifiesto.json"), encoding="utf-8"))
    lista = archivos()
    falt = [r for r in REQUERIDOS if r not in lista]
    if falt:
        sys.exit("Faltan archivos requeridos para el paquete: " + ", ".join(falt))
    actual = open(os.path.join(HERE, "releases", "ACTUAL"), encoding="utf-8").read().strip() if os.path.exists(os.path.join(HERE, "releases", "ACTUAL")) else None
    m["paquete"] = {"raiz": RAIZ, "generado": time.strftime("%Y-%m-%d %H:%M:%S"), "release_datos": actual,
                    "id_datos": json.loads(open(os.path.join(HERE, "manifiesto_datos.js"), encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))["id"],
                    "archivos": {r: {"bytes": os.path.getsize(os.path.join(HERE, r)), "sha256": sha(os.path.join(HERE, r))} for r in lista}}
    m["paquete"]["id"] = sha_bytes(json.dumps(m["paquete"]["archivos"], sort_keys=True).encode())[:20]
    m["paquete"]["registros_operativos"] = {"archivos": REGISTROS, "nota": "registros mutables que se escriben después de sellar: no tienen huella en este manifiesto y no forman parte del artefacto"}
    json.dump(m, open(os.path.join(HERE, "manifiesto.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    return m


def verificar(ruta):
    """Compara una carpeta o un ZIP con el manifiesto que contiene. Devuelve la lista de problemas (vacía si está íntegro)."""
    if zipfile.is_zipfile(ruta):
        z = zipfile.ZipFile(ruta)
        nombres = [n for n in z.namelist() if not n.endswith("/")]
        pref = RAIZ + "/" if all(n.startswith(RAIZ + "/") for n in nombres) else ""
        leer = lambda r: z.read(pref + r)
        presentes = [n[len(pref):] for n in nombres]
    else:
        leer = lambda r: open(os.path.join(ruta, r), "rb").read()
        presentes = archivos(ruta) + (["manifiesto.json"] if os.path.exists(os.path.join(ruta, "manifiesto.json")) else [])
    if "manifiesto.json" not in presentes:
        return ["no hay manifiesto.json"]
    m = json.loads(leer("manifiesto.json"))
    dec = (m.get("paquete") or {}).get("archivos")
    if not dec:
        return ["el manifiesto no declara el contenido del paquete"]
    prob = []
    for r, info in dec.items():
        if r not in presentes:
            prob.append(f"falta {r}")
            continue
        b = leer(r)
        if len(b) != info["bytes"] or sha_bytes(b) != info["sha256"]:
            prob.append(f"no coincide {r}")
    for r in presentes:
        if r != "manifiesto.json" and r not in dec and not excluido(r):
            prob.append(f"sin declarar {r}")
    for r in REGISTROS:
        if r in dec:
            prob.append(f"un registro operativo quedó sellado: {r}")
    for r in REQUERIDOS:
        if r not in dec:
            prob.append(f"requerido no declarado {r}")
    if sha_bytes(json.dumps(dec, sort_keys=True).encode())[:20] != m["paquete"].get("id"):
        prob.append("el identificador del paquete no corresponde a su lista de archivos")
    return prob


def empaquetar(destino):
    m = manifiesto()
    tmp = destino + ".tmp"
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
        for r in sorted(m["paquete"]["archivos"]) + ["manifiesto.json"]:
            info = zipfile.ZipInfo(f"{RAIZ}/{r}", date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, open(os.path.join(HERE, r), "rb").read())
    prob = verificar(tmp)
    if prob:
        os.remove(tmp)
        sys.exit("El paquete no pasa la verificación: " + "; ".join(prob[:20]))
    os.replace(tmp, destino)
    print(f"Paquete {os.path.basename(destino)}: {len(m['paquete']['archivos'])} archivos declarados, identificador {m['paquete']['id']}, "
          f"datos {m['paquete']['id_datos']}, release de datos {m['paquete']['release_datos'] or 'ninguno'}. Verificación: sin divergencias.")


def registros(destino):
    """Copia aparte de los registros operativos (no forman parte del artefacto sellado)."""
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
        for r in REGISTROS:
            if os.path.exists(os.path.join(HERE, r)):
                z.write(os.path.join(HERE, r), f"{RAIZ}/{r}")
    print(f"{os.path.basename(destino)}: " + ", ".join(r for r in REGISTROS if os.path.exists(os.path.join(HERE, r))))


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--registros" in a:
        registros(a[a.index("--registros") + 1]); sys.exit(0)
    if "--verificar" in a:
        ruta = a[a.index("--verificar") + 1] if len(a) > a.index("--verificar") + 1 else HERE
        p = verificar(ruta)
        print("Sin divergencias." if not p else "\n".join(p))
        sys.exit(1 if p else 0)
    if "--solo-manifiesto" in a or "--sellar" in a:
        m = manifiesto(); print(f"manifiesto.json: {len(m['paquete']['archivos'])} archivos, identificador {m['paquete']['id']}")
        sys.exit(0)
    destino = a[0] if a else os.path.join(os.path.dirname(HERE), "ECONOMIA_Argentina_prototipo.zip")
    empaquetar(destino)
