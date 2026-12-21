"""Arma la carpeta del sitio público de ECONOMÍA Argentina.

Copia solo lo que la página necesita para funcionar en el navegador: index.html, los scripts de la raíz y las carpetas
microdatos, nativas y vendor. Crudos, motores, pruebas, registros y bitácoras quedan en el repositorio pero no se publican
como parte del sitio. Antes de copiar verifica que cada script que carga index.html exista, para no publicar una página rota.

v32: si existe la carpeta series-masivas (la rama datos-masivos, que la publicación descarga ahí), verifica cada archivo
contra su manifiesto, lo copia al sitio y corre la armonización entre el catálogo ampliado y las series principales
(herramientas/armonizar.cjs). Si existe eph-historica (bases históricas de la EPH preparadas por la publicación a partir de
los archivos oficiales del INDEC, con huellas aprobadas), también la copia. Sin esas carpetas el sitio funciona con las
series principales.

Uso: python armar_sitio.py [carpeta_destino]   (por defecto: _sitio)
"""
import hashlib
import subprocess
import datetime as dt
import json
import pathlib
import re
import shutil
import sys

RAIZ = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(RAIZ))
CARPETAS = ["microdatos", "nativas", "vendor"]


def scripts_de_index(html):
    return re.findall(r'<script[^>]+src="([^"#?]+)', html)


def _json(nombre):
    try:
        return json.loads((RAIZ / nombre).read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return None


def _lineas(nombre):
    try:
        return [json.loads(l) for l in (RAIZ / nombre).read_text(encoding="utf-8").splitlines() if l.strip()]
    except Exception:  # noqa: BLE001
        return []


def estado_publico():
    """Resumen versionado del estado de cada componente: release macro, mercado por parte, modelos, EPH, publicación e incidentes."""
    inv, est, ate, man = _json("inventario.json") or {}, _json("estado_actualizacion.json") or {}, _json("atestacion.json") or {}, _json("manifiesto.json") or {}
    despliegues = _lineas("registro_despliegues.jsonl")
    dep = (despliegues or [{}])[-1]
    ultimo_ok = ([d for d in despliegues if d.get("codigo")==0] or [{}])[-1]
    bit = [x for x in _lineas("bitacora_corridas.jsonl") if x.get("tipo") == "estado_integral"]
    inc = [x for x in bit if x.get("codigo")][-1:] or [None]
    eph = sorted(p.stem.replace("eph_", "") for p in (RAIZ / "microdatos").glob("eph_*.js"))
    mods = inv.get("modelos") or {}
    return {"version": 1, "generado": dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).isoformat(timespec="seconds") + "Z",
            "release": inv.get("release_datos"), "datos": inv.get("id_datos"), "paquete": (man.get("paquete") or {}).get("id"),
            "macro": {"series": inv.get("series"), "auditoria": inv.get("auditoria"), "ultima_corrida": est.get("inicio_utc"), "estado": ((est.get("componentes") or {}).get("datos") or {})},
            "modelos": {k: {"motor": v.get("motor") or v.get("version"), "clasificacion": v.get("clasificacion"), "datos": v.get("datos")} for k, v in mods.items() if isinstance(v, dict)},
            "eph": {"bases": eph, "nota": "31 aglomerados urbanos; no equivale a la población nacional"},
            "publicacion": {"paquete": (man.get("paquete") or {}).get("id"), "candidato": (man.get("paquete") or {}).get("id"), "paquete_desplegado": ultimo_ok.get("paquete_id"), "ultimo_exito": ultimo_ok.get("inicio_utc"), "despliegue": dep.get("inicio_utc"), "commit": dep.get("commit"), "codigo_despliegue": dep.get("codigo"),
                            "verificacion_posterior": est.get("verificacion_posterior"), "atestacion": ate.get("estado"), "atestacion_flujos": ate.get("flujos")},
            "estado_integral": {"estado": est.get("estado"), "componentes": {k: {"estado": v.get("estado"), "causa": v.get("causa")} for k, v in (est.get("componentes") or {}).items()}},
            "incidente": None if inc[0] is None else {"fecha": inc[0].get("inicio_utc"), "estado": inc[0].get("estado"), "causas": {k: v.get("causa") for k, v in (inc[0].get("componentes") or {}).items() if v.get("codigo")}},
            "pruebas": {"fecha": (inv.get("pruebas") or {}).get("fecha"), "total": sum(x.get("pasaron", 0) for x in (inv.get("pruebas") or {}).get("suites", [])), "fallas": sum(x.get("fallaron", 0) for x in (inv.get("pruebas") or {}).get("suites", []))}}


def _sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def masivos(destino):
    """v32: catálogo ampliado y EPH histórica. Devuelve la cantidad de archivos copiados."""
    n = 0
    raiz_m = RAIZ / "series-masivas"
    if (raiz_m / "manifiesto.json").is_file():
        man = json.loads((raiz_m / "manifiesto.json").read_text(encoding="utf-8"))
        if man.get("version") != 2 or not man.get("series") or not man.get("archivos"):
            raise SystemExit("Manifiesto del catálogo ampliado inválido")
        for nombre, info in man["archivos"].items():
            p = (raiz_m / nombre).resolve()
            if not p.is_relative_to(raiz_m.resolve()) or not p.is_file() or p.stat().st_size != info["bytes"] or _sha(p) != info["sha256"]:
                raise SystemExit("El catálogo ampliado no coincide con su manifiesto: " + nombre)
            (destino / "series-masivas" / nombre).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, destino / "series-masivas" / nombre)
            n += 1
        shutil.copy2(raiz_m / "manifiesto.json", destino / "series-masivas" / "manifiesto.json")
        n += 1
        ep = destino / "estado_publico.js"
        estado = json.loads(re.search(r"window\.ECO_ESTADO = (.*);\s*$", ep.read_text(encoding="utf-8"), re.S).group(1))
        estado["catalogo_ampliado"] = {"id": man["id"], "series": man["series"], "estado": man.get("estado")}
        q = raiz_m / "calidad.json"
        if q.is_file():
            perfil = json.loads(q.read_text(encoding="utf-8"))
            if perfil.get("auditadas") != man["series"]:
                raise SystemExit("Perfil de calidad del catálogo ampliado incompleto")
            estado["catalogo_ampliado"]["calidad"] = {"fecha": perfil["fecha"], "auditadas": perfil["auditadas"], "vigencia": perfil["vigencia"]}
        ep.write_text("// Estado público generado por armar_sitio.py al publicar; no forma parte del artefacto sellado.\nwindow.ECO_ESTADO = "
                      + json.dumps(estado, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
        # v32: series empalmadas por concepto y utilidad de cada serie del catálogo ampliado (empalmes.py).
        import empalmes
        res, inf, nv = empalmes.calcular(str(raiz_m), str(RAIZ))
        me = empalmes.exportar(res, inf, str(destino / "series-empalmadas"), nv)
        estado["empalmes"] = {"id": me["id"], "series": me["series"], "metodo": me["metodo"], "no_viables": inf["no_viables"], "descartes": inf["descartes"]}
        ep.write_text("// Estado público generado por armar_sitio.py al publicar; no forma parte del artefacto sellado.\nwindow.ECO_ESTADO = "
                      + json.dumps(estado, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
        n += sum(1 for p in (destino / "series-empalmadas").rglob("*") if p.is_file())
        print("Series empalmadas:", me["series"], "· no recomendadas para análisis:", inf["no_viables"], "· tramos descartados:", inf["descartes"])
        # Armonización: relaciona cada serie principal con su par del catálogo ampliado, decide empalmes y vigencia, y deja el
        # informe en armonizacion.json (con su huella en el estado público).
        r = subprocess.run(["node", str(RAIZ / "herramientas" / "armonizar.cjs"), str(RAIZ), str(destino)], capture_output=True, text=True)
        if r.returncode:
            raise SystemExit("Falló la armonización del catálogo ampliado: " + (r.stderr or r.stdout)[-600:])
        n += 1
        print("Catálogo ampliado:", man["series"], "series ·", [l[:160] for l in r.stdout.splitlines() if l.startswith("VIGENCIA_INTEGRADA")][:1])
    eph = RAIZ / "eph-historica"
    if (eph / "manifiesto.json").is_file():
        shutil.copytree(eph, destino / "eph-historica")
        n += sum(1 for p in (destino / "eph-historica").rglob("*") if p.is_file())
    return n


def armar(destino):
    destino = pathlib.Path(destino)
    if destino.exists():
        shutil.rmtree(destino)
    destino.mkdir(parents=True)
    html = (RAIZ / "index.html").read_text(encoding="utf-8")
    faltan = [s for s in scripts_de_index(html) if not s.startswith("http") and not (RAIZ / s).exists()]
    if faltan:
        raise SystemExit("Faltan scripts que carga index.html: " + ", ".join(faltan))
    archivos = 0
    shutil.copy2(RAIZ / "index.html", destino / "index.html")
    archivos += 1
    for js in sorted(RAIZ.glob("*.js")):
        shutil.copy2(js, destino / js.name)
        archivos += 1
    for c in CARPETAS:
        if (RAIZ / c).is_dir():
            shutil.copytree(RAIZ / c, destino / c)
            archivos += sum(1 for p in (destino / c).rglob("*") if p.is_file())
    # Revisión 15 (178): estado público de datos y publicación, generado desde los registros operativos (no forma parte del sello)
    (destino / "estado_publico.js").write_text("// Estado público generado por armar_sitio.py al publicar; no forma parte del artefacto sellado.\nwindow.ECO_ESTADO = "
                                                + json.dumps(estado_publico(), ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    archivos += 1
    archivos += masivos(destino)
    # Sin procesamiento de Jekyll: GitHub Pages sirve los archivos tal cual.
    (destino / ".nojekyll").write_text("", encoding="utf-8")
    print(f"Sitio armado en {destino}: {archivos} archivos.")
    return archivos


if __name__ == "__main__":
    armar(sys.argv[1] if len(sys.argv) > 1 else RAIZ / "_sitio")
