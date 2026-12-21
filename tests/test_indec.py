"""Lectura directa de los cuadros del INDEC con datos.gob.ar como respaldo (revisión 16, punto 193). No usa internet.

Cubre el lector del CSV del IPC y de las planillas del EMAE, la lectura independiente de la auditoría, la corrida del
actualizador con el INDEC como fuente principal, la caída al respaldo cuando el INDEC no responde, la reconstrucción sin
conexión desde los crudos y el empalme con un respaldo que no agrega meses. Uso: python tests/test_indec.py
"""
import hashlib, importlib, json, os, re, shutil, sys, tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Foto fija de los datos publicados (release del 21/12/2026): las pruebas del actualizador ejercitan la mecánica con un punto
# de partida estable. Con los datos vivos, cada actualización programada movería los períodos que las pruebas esperan.
import gzip as _gzip
FOTO_DATOS = os.path.join(tempfile.gettempdir(), "ecoarg_foto_data.js")
open(FOTO_DATOS, "wb").write(_gzip.open(os.path.join(HERE, "tests", "datos_actualizar", "data.js.gz")).read())
def copiar_foto(dest):
    shutil.copy(FOTO_DATOS, dest)
sys.path.insert(0, HERE)
import fuentes_indec as FI  # noqa: E402

OK, FAIL = [], []
AHORA = "2026-12-21T10:00:00"
DATOS = os.path.join(HERE, "tests", "datos_indec")


def check(nombre, cond, detalle=""):
    (OK if cond else FAIL).append(nombre)
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else f"  → {str(detalle)[:400]}"))


def publicado(clave):
    import datajs  # noqa: F401
    import actualizar_datos as ad
    return ad.leer_publicado(clave, FOTO_DATOS)[0]


def csv_ipc(series, extra=None):
    """CSV con el formato del INDEC (ISO-8859-1, separador ;, decimales con coma) a partir de {(codigo, region): {AAAA-MM: índice}}."""
    filas = ["Codigo;Descripcion;Clasificador;Periodo;Indice_IPC;v_m_IPC;v_i_a_IPC;Region"]
    for (cod, reg), s in series.items():
        clas = "Categorias" if cod in ("Núcleo", "Regulados", "Estacional") else "Nivel general y divisiones COICOP"
        for per in sorted(s):
            filas.append(f"{cod};{'NIVEL GENERAL' if cod == '0' else ''};{clas};{per.replace('-', '')};{str(s[per]).replace('.', ',')};NA;NA;{reg}")
    return ("\r\n".join(filas + (extra or [])) + "\r\n").encode("latin1")


def meses(start, n):
    t0 = int(start[:4]) * 12 + int(start[5:7]) - 1
    return [f"{(t0 + k) // 12}-{(t0 + k) % 12 + 1:02d}" for k in range(n)]


# ------------------------------------------------------------------------------------------------ lector del CSV del IPC
print("193 · lector del CSV del IPC")
ipc_pub = publicado("ipc")
hist = dict(zip(meses(ipc_pub["start"], len(ipc_pub["v"])), ipc_pub["v"]))
hist["2016-12"] = 100.0
nov = dict(hist); nov["2026-11"] = 12980.678
nuc = {"2026-08": 100.0, "2026-09": 101.5, "2026-10": 103.0, "2026-12": 106.0}
cuerpo = csv_ipc({("0", "Nacional"): nov, ("Núcleo", "Nacional"): nuc, ("0", "GBA"): {"2026-11": 50.0}})
tab = FI.leer_archivo("serie_ipc_divisiones.csv", cuerpo)
p = dict(FI.pares("serie_ipc_divisiones.csv#0#Nacional#indice", tab))
check("el índice del nivel general nacional se lee con su fecha mensual y decimales con coma", p.get("2026-11-01") == 12980.678 and p.get("2016-12-01") == 100.0, list(p.items())[-2:])
vm = dict(FI.pares("serie_ipc_divisiones.csv#Núcleo#Nacional#vm", tab))
check("la variación mensual del núcleo se calcula con el índice (sin redondeo) y respeta la «ú» del archivo en latin1",
      abs(vm["2026-09-01"] - 1.5) < 1e-12 and abs(vm["2026-10-01"] - (103 / 101.5 - 1) * 100) < 1e-12, vm)
check("un mes faltante no produce una variación sobre dos meses (diciembre sin noviembre queda afuera)", "2026-12-01" not in vm, vm)
try:
    FI.leer_archivo("serie_ipc_divisiones.csv", b"Codigo;Periodo;Region\r\n0;202611;Nacional\r\n"); r = None
except FI.FormatoIndec as e:
    r = str(e)
check("un CSV sin la columna del índice se rechaza como cambio de esquema", r and "Indice_IPC" in r, r)
try:
    FI.leer_archivo("serie_ipc_divisiones.csv", csv_ipc({("0", "Nacional"): {"2026-11": 1.0}}, ["0;;x;202611;1,0;NA;NA;Atlántida"])); r = None
except FI.FormatoIndec as e:
    r = str(e)
check("una región desconocida se rechaza (no se mezcla en silencio)", r and "Atlántida" in r, r)
try:
    FI.pares("serie_ipc_divisiones.csv#Regulados#Nacional#indice", tab); r = None
except FI.FormatoIndec as e:
    r = str(e)
check("una serie que el archivo no trae falla con un mensaje claro", r and "Regulados" in r, r)

# ------------------------------------------------------------------------------------------------ planillas del EMAE
print("193 · planillas del EMAE")
emae = FI.leer_archivo("sh_emae_mensual_base2004.xls", open(os.path.join(DATOS, "sh_emae_mensual_base2004.xls"), "rb").read())
d = dict(FI.pares("sh_emae_mensual_base2004.xls#desestacionalizada", emae))
check("EMAE desestacionalizado: septiembre de 2026 y el comienzo en enero de 2004 (el año se arrastra desde enero)",
      abs(d["2026-09-01"] - 152.174023) < 1e-5 and "2004-01-01" in d and len(d) == 2026 * 12 + 9 - (2004 * 12 + 1) + 1, (len(d), d.get("2026-09-01")))
act = FI.leer_archivo("sh_emae_actividad_base2004.xls", open(os.path.join(DATOS, "sh_emae_actividad_base2004.xls"), "rb").read())
f = dict(FI.pares("sh_emae_actividad_base2004.xls#F", act)); imp = dict(FI.pares("sh_emae_actividad_base2004.xls#impuestos", act))
check("EMAE por sector: construcción (letra F) y los impuestos netos de subsidios", abs(f["2026-09-01"] - 143.627173) < 1e-5 and len(imp) == len(f), (f.get("2026-09-01"), len(imp)))
try:
    FI.leer_archivo("sh_emae_mensual_base2004.xls", b"<html>no encontrado</html>"); r = None
except FI.FormatoIndec as e:
    r = str(e)
check("una página HTML en lugar de la planilla se rechaza", r and "no es una planilla" in r, r)

# ------------------------------------------------------------------------------------------------ auditoría independiente
print("193 · auditoría independiente")
import auditar_historia as AH  # noqa: E402
tmp = tempfile.mkdtemp(prefix="ecoarg_indec_aud_")
dd = os.path.join(tmp, "indec", "_archivos"); os.makedirs(dd)
for archivo, b in (("serie_ipc_divisiones.csv", cuerpo), ("sh_emae_mensual_base2004.xls", open(os.path.join(DATOS, "sh_emae_mensual_base2004.xls"), "rb").read()),
                   ("sh_emae_actividad_base2004.xls", open(os.path.join(DATOS, "sh_emae_actividad_base2004.xls"), "rb").read())):
    h = hashlib.sha256(b).hexdigest(); open(os.path.join(dd, h[:16] + "_" + archivo), "wb").write(b)
    globals()["ex_" + archivo.split(".")[0]] = {"crudo": h[:16] + "_" + archivo, "sha256_archivo": h}
iguales = True
for id_, t, ex in (("serie_ipc_divisiones.csv#0#Nacional#indice", tab, ex_serie_ipc_divisiones), ("serie_ipc_divisiones.csv#Núcleo#Nacional#vm", tab, ex_serie_ipc_divisiones),
                   ("sh_emae_mensual_base2004.xls#desestacionalizada", emae, ex_sh_emae_mensual_base2004), ("sh_emae_actividad_base2004.xls#F", act, ex_sh_emae_actividad_base2004),
                   ("sh_emae_actividad_base2004.xls#impuestos", act, ex_sh_emae_actividad_base2004)):
    a, b = dict(FI.pares(id_, t)), dict(AH.obs_indec(tmp, id_, ex))
    iguales &= set(a) == set(b) and all(abs(a[k] - b[k]) < 1e-9 for k in a)
check("la auditoría relee el archivo con pandas y llega a los mismos valores que el actualizador", iguales)
try:
    AH.obs_indec(tmp, "serie_ipc_divisiones.csv#0#Nacional#indice", {**ex_serie_ipc_divisiones, "sha256_archivo": "0" * 64}); r = None
except ValueError as e:
    r = str(e)
check("un archivo que no coincide con su huella no se audita", r and "huella" in r, r)
shutil.rmtree(tmp, ignore_errors=True)

# ------------------------------------------------------------------------------------------------ corrida del actualizador
print("193 · corrida con el INDEC como principal y datos.gob.ar como respaldo")


def entorno():
    d = tempfile.mkdtemp(prefix="ecoarg_indec_")
    pub = os.path.join(d, "pub"); os.makedirs(pub)
    copiar_foto(os.path.join(pub, "data.js"))
    shutil.copy(os.path.join(HERE, "catalogo_series.json"), os.path.join(d, "catalogo.json"))
    os.environ.update(ECOARG_PUB=pub, ECOARG_BASE=d, ECOARG_CRUDOS=os.path.join(d, "crudos"), ECOARG_CATALOGO=os.path.join(d, "catalogo.json"),
                      ECOARG_SIN_ESPERA="1", ECOARG_AHORA=AHORA, ECOARG_HOY="2026-12-21")
    import datajs; importlib.reload(datajs)
    import actualizar_datos as ad; importlib.reload(ad)
    ad._SIM_ESTADO.clear(); ad.INDEC_CACHE.clear()
    return d, pub, ad


def simular(d, nombre, respuestas):
    s = os.path.join(d, nombre); os.makedirs(s); mapa = {}
    for i, (url, b) in enumerate(respuestas):
        open(os.path.join(s, f"r{i}"), "wb").write(b); mapa[url] = f"r{i}"
    json.dump(mapa, open(os.path.join(s, "mapa.json"), "w"))
    return s


def api_ipc(ad, valores):
    cat = json.load(open(ad.CATALOGO, encoding="utf-8"))["series"]["ipc"]
    src = next(x for x in cat["fuentes"] if x["fuente"] == "datosgob")
    filas = [[m + "-01", v] for m, v in zip(meses(ipc_pub["start"], len(valores)), valores)]
    return ad.url_de(src, ipc_pub["start"], 0), json.dumps({"data": filas, "count": len(filas), "meta": [{"frequency": "month"}, {"field": {"units": cat.get("unidad_fuente")}}]}).encode()


def registro(d):
    return [json.loads(l) for l in open(os.path.join(d, "registro_actualizaciones.jsonl"), encoding="utf-8")]


URL_IPC = FI.URL.format(archivo="serie_ipc_divisiones.csv")
d, pub, ad = entorno()
r = ad.correr(simular=simular(d, "s1", [(URL_IPC, cuerpo), api_ipc(ad, ipc_pub["v"])]), solo={"ipc"})
p = ad.leer_publicado("ipc", os.path.join(pub, "data.js"))[0]
meta = json.load(open(os.path.join(d, "releases", ad.release_actual(), "datos_meta.json"), encoding="utf-8"))["series"]["ipc"]
check("con el archivo del INDEC, el IPC se publica hasta noviembre aunque la API siga en octubre", r["publicadas"] == ["ipc"] and p["v"][-1] == 12980.678 and meta["ultimo_periodo"] == "2026-11", (r, p["v"][-2:], meta.get("ultimo_periodo")))
check("el origen de los datos queda registrado como INDEC", "indec:" in json.dumps(meta.get("origen")), meta.get("origen"))
arch = os.listdir(os.path.join(d, "crudos", "indec", "_archivos"))
check("el archivo completo del INDEC se guarda una vez, con su huella en el nombre, junto a su metadato", len([a for a in arch if not a.endswith(".meta.json")]) == 1 and any(a.endswith(".meta.json") for a in arch), arch)
ex = [f for f in os.listdir(os.path.join(d, "crudos", "indec", "ipc")) if not f.endswith(".meta.json")]
check("cada serie guarda un extracto chico con la huella del archivo", len(ex) == 1 and json.load(open(os.path.join(d, "crudos", "indec", "ipc", ex[0]), encoding="utf-8"))["sha256_archivo"] == hashlib.sha256(cuerpo).hexdigest(), ex)
r2 = ad.correr(offline=True, solo={"ipc"})
check("la reconstrucción sin conexión desde los crudos da el mismo resultado", r2["publicadas"] + r2["sin_cambios"] == ["ipc"] and ad.leer_publicado("ipc", os.path.join(pub, "data.js"))[0]["v"][-1] == 12980.678, r2)
shutil.rmtree(d, ignore_errors=True)

d, pub, ad = entorno()
r = ad.correr(simular=simular(d, "s2", [api_ipc(ad, ipc_pub["v"])]), solo={"ipc"})
p = ad.leer_publicado("ipc", os.path.join(pub, "data.js"))[0]
lg = registro(d)[-1]
check("si el INDEC no responde, la serie sale de datos.gob.ar y no se pierde la corrida", r["fallidas"] == [] and len(p["v"]) == len(ipc_pub["v"]) and "datosgob:" in json.dumps(json.load(open(os.path.join(d, "releases", ad.release_actual(), "datos_meta.json"), encoding="utf-8"))["series"]["ipc"].get("origen")), (r, lg.get("detalle")))
check("la falla del INDEC queda anotada en las consultas de la corrida", any(q.get("fuente") == "indec" and "404" in q.get("error", "") for q in lg["consultas"]), lg["consultas"])
shutil.rmtree(d, ignore_errors=True)

d, pub, ad = entorno()
r = ad.correr(simular=simular(d, "s3", [(URL_IPC, b"<html>mantenimiento</html>")]), solo={"ipc"})
check("si fallan el INDEC y el respaldo, la serie queda como falla de la fuente con las dos causas", r["fallidas"] == ["ipc"] and "respaldos" in registro(d)[-1]["detalle"], registro(d)[-1].get("detalle"))
shutil.rmtree(d, ignore_errors=True)

# ------------------------------------------------------------------------------------------------ empalme con respaldo
print("193 · empalme con un respaldo")
import actualizar_datos as ad  # noqa: E402
cat = {"fuentes": [{"fuente": "indec", "id": "x"}, {"fuente": "datosgob", "id": "y", "respaldo": True}], "empalme": {"solapamiento_min": 3, "tolerancia": 0.01}}
base = {t: 100.0 for t in range(24300, 24312)}
api = dict(base); api[24301] = 150.0  # un error de la API en un mes del pasado (como el IPC de bienes de agosto de 2018)
per, origen = ad.combinar(cat, [("indec:x", base), ("datosgob:y", api)])
check("un respaldo que no agrega meses no se contrasta: un error viejo de la API no bloquea la serie del INDEC", per == base and set(origen.values()) == {"indec:x"}, per)
cat2 = {"fuentes": [{"fuente": "datosgob", "id": "a"}, {"fuente": "bcra", "id": "b"}], "empalme": {"solapamiento_min": 3, "tolerancia": 0.01}}
ext = dict(api); ext[24312] = 101.0
try:
    ad.combinar(cat2, [("datosgob:a", base), ("bcra:b", ext)]); r = None
except ValueError as e:
    r = str(e)
check("una fuente de empalme que sí agrega meses se sigue contrastando con la principal", r and "rechazado" in r, r)

# ------------------------------------------------------------------------------------------------ v32 · IPI manufacturero
print("v32 · IPI manufacturero leído del INDEC")
cuerpo_ipi = open(os.path.join(DATOS, "sh_ipi_manufacturero_2026.xls"), "rb").read()
tab = FI.leer_archivo("sh_ipi_manufacturero_2026.xls", cuerpo_ipi)
des = dict(FI.pares("sh_ipi_manufacturero_AAAA.xls#desestacionalizada", tab))
check("IPI desestacionalizado: octubre de 2026 (116,11) y los años provisorios marcados «2025*» se leen con su año", abs(des.get("2026-10-01", 0) - 116.112024) < 1e-5 and abs(des.get("2025-01-01", 0) - 120.622421) < 1e-5 and len(des) == 130, (len(des), des.get("2026-10-01")))
check("IPI: también la serie original y la tendencia-ciclo", abs(dict(FI.pares("sh_ipi_manufacturero_AAAA.xls#original", tab))["2026-10-01"] - 123.042604) < 1e-5 and len(tab["tendencia"]) == 130)
os.environ["ECOARG_HOY"] = "2027-01-05"
check("el nombre del archivo lleva el año de la corrida (el INDEC lo renueva cada año)", FI.nombre_real("sh_ipi_manufacturero_AAAA.xls") == "sh_ipi_manufacturero_2027.xls" and FI.nombre_real("sh_emae_mensual_base2004.xls") == "sh_emae_mensual_base2004.xls")
os.environ["ECOARG_HOY"] = "2026-12-21"
import tempfile as _tf
_d = _tf.mkdtemp(); os.makedirs(os.path.join(_d, "indec", "_archivos")); _h = hashlib.sha256(cuerpo_ipi).hexdigest(); _n = _h[:16] + "_sh_ipi_manufacturero_2026.xls"
open(os.path.join(_d, "indec", "_archivos", _n), "wb").write(cuerpo_ipi)
_o = AH.obs_indec(_d, "sh_ipi_manufacturero_AAAA.xls#desestacionalizada", {"archivo": "sh_ipi_manufacturero_2026.xls", "crudo": _n, "sha256_archivo": _h})
check("la auditoría independiente relee la planilla del IPI y llega a los mismos valores", _o == sorted(des.items()), (len(_o), len(des)))
_cat = json.load(open(os.path.join(HERE, "catalogo_series.json"), encoding="utf-8"))["series"]["ipi"]["fuentes"]
check("en el catálogo, el IPI se lee primero del INDEC y datos.gob.ar queda como respaldo", _cat[0]["fuente"] == "indec" and _cat[1].get("respaldo") is True, _cat)

print(f"\n{len(OK)} pasaron, {len(FAIL)} fallaron.")
sys.exit(1 if FAIL else 0)
