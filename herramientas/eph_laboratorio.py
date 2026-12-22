"""v33 · Bases del laboratorio de microdatos EPH para cada trimestre nuevo, solas y con las verificaciones de la BETA.

Encadena las herramientas heredadas de la BETA (que dejaban el candidato en cuarentena para aprobarlo a mano):
  1. vigencia_eph: consulta el índice oficial de bases del INDEC y baja a cuarentena los trimestres nuevos,
     contrastando el último certificado;
  2. canastas_eph: canastas básicas oficiales (CBA y CBT) contrastadas con toda la historia, para la pobreza;
  3. promover_eph_candidato: arma los agregados (series, aglomerados, transiciones, desocupación y pobreza) y
     los microdatos del trimestre nuevo sin cambiar los ya certificados, y los vuelve a verificar;
  4. integrar_eph: ensambla el conjunto en aislamiento y comprueba que la historia publicada no cambió.
Solo si todo pasa se copian al repositorio los agregados, los microdatos nuevos y el manifiesto de datos.
Si algo falla, el repositorio queda como estaba. Nunca borra trimestres.

Uso: python herramientas/eph_laboratorio.py [--trabajo DIR]   (código 0: incorporado o sin novedades; 1: falló y no cambió nada)"""
import argparse, hashlib, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent; REPO = HERE.parent
sys.path.insert(0, str(HERE)); sys.path.insert(0, str(REPO))
import promover_eph_candidato as PROM  # noqa: E402
import integrar_eph as INTEG  # noqa: E402
import vigencia_eph as VIG  # noqa: E402

PROCESADORES = ("procesar_eph.py", "eph_panel.py", "datos_extra.py")


def base_minima(repo, dest):
    """Copia sin enlaces de lo que la cadena de la BETA necesita: los archivos del manifiesto de datos y los procesadores."""
    man = PROM.read_js(repo / PROM.MANIFEST, "ECO_MANIF")
    (dest / "microdatos").mkdir(parents=True)
    for f in list(man["archivos"]) + [PROM.MANIFEST, *PROCESADORES]:
        shutil.copyfile(repo / f, dest / f)
    for j in (repo / "microdatos").glob("*.json"):
        shutil.copyfile(j, dest / "microdatos" / j.name)
    return man


def canastas(motor, cuarentena):
    """CBA y CBT oficiales contrastadas con la historia (canastas_eph). Devuelve (archivo, sha256)."""
    if os.environ.get("EPH_CANASTAS_ARCHIVO") and os.environ.get("EPH_CANASTAS_SHA256"):
        return os.environ["EPH_CANASTAS_ARCHIVO"], os.environ["EPH_CANASTAS_SHA256"]
    out = cuarentena / "canastas-oficiales.json"
    subprocess.run([sys.executable, str(HERE / "canastas_eph.py"), "--historico", str(motor / "datos_extra.py"),
                    "--vigencia", str(cuarentena / "vigencia.json"), "--out", str(out)], check=True, cwd=str(HERE))
    return str(out), hashlib.sha256(out.read_bytes()).hexdigest()


def actualizar(repo=REPO, trabajo=None, fetch=None, indice=None):
    trabajo = Path(trabajo or tempfile.mkdtemp(prefix="eph_lab_"))
    motor, cuarentena, candidato, integrado = (trabajo / k for k in ("motor", "cuarentena", "candidato", "integrado"))
    cuarentena.mkdir(parents=True)
    base_minima(repo, motor)
    ref = PROM.read_js(motor / "eph_series.js", "EPH_SERIES")
    html = indice if indice is not None else (fetch or VIG.download)(VIG.INDEX).decode("utf8", errors="replace")
    rep = VIG.audit(html, ref, cuarentena, **({"fetch": fetch} if fetch else {}))
    (cuarentena / "vigencia.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf8")
    if rep.get("estado") == "vigente" or not rep.get("nuevos"):
        return {"estado": "sin trimestres nuevos", "ultimo": rep.get("ultimo_oficial")}
    malos = [x for x in rep["nuevos"] if x.get("estado") != "candidato_en_cuarentena"]
    if malos or not (rep.get("ultimo_contraste") or {}).get("coincide"):
        raise ValueError("trimestres nuevos no aptos o último certificado sin coincidir: " + json.dumps(malos or rep.get("ultimo_contraste"), ensure_ascii=False)[:400])
    archivo, sha = canastas(motor, cuarentena)
    viejo = {k: os.environ.get(k) for k in ("EPH_CANASTAS_ARCHIVO", "EPH_CANASTAS_SHA256")}
    os.environ.update(EPH_CANASTAS_ARCHIVO=archivo, EPH_CANASTAS_SHA256=sha)
    try:
        if not PROM.stage(motor, cuarentena, candidato, **({"fetch": fetch} if fetch else {})):
            return {"estado": "sin trimestres nuevos"}
        PROM.verify_candidate(motor, cuarentena, candidato)
        prueba = INTEG.integrate(motor, cuarentena, candidato, integrado)
    finally:
        for k, v in viejo.items():
            os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)
    nuevos = [x["trimestre"] for x in rep["nuevos"]]
    copiar = sorted(PROM.AGGREGATES | PROM.micro_files(nuevos)) + [f"microdatos/eph_{q}.json" for q in nuevos]
    # nada se pisa sin control: los microdatos de trimestres ya publicados no pueden cambiar
    for f in copiar:
        if f.startswith("microdatos/") and (repo / f).exists() and (repo / f).read_bytes() != (integrado / f).read_bytes():
            raise ValueError(f"el candidato cambia un trimestre ya publicado: {f}")
    import reconstruir
    respaldo = {f: (repo / f).read_bytes() if (repo / f).exists() else None for f in copiar + [PROM.MANIFEST]}
    try:
        for f in copiar:
            shutil.copyfile(integrado / f, repo / f)
        ident = reconstruir.escribir_manifiesto_datos(str(repo))
        esperado = PROM.read_js(integrado / PROM.MANIFEST, "ECO_MANIF")
        if PROM.read_js(repo / PROM.MANIFEST, "ECO_MANIF")["archivos"] != esperado["archivos"]:
            raise ValueError("el manifiesto del repositorio no coincide con el candidato integrado")
    except Exception:
        for f, b in respaldo.items():  # todo o nada: se restaura lo que había
            if b is None:
                (repo / f).unlink(missing_ok=True)
            else:
                (repo / f).write_bytes(b)
        raise
    return {"estado": "incorporados", "trimestres": nuevos, "archivos": copiar, "manifiesto": ident, "prueba": prueba}


if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("--trabajo"); a = p.parse_args()
    try:
        r = actualizar(trabajo=a.trabajo)
        print("EPH_LABORATORIO " + json.dumps({k: v for k, v in r.items() if k != "prueba"}, ensure_ascii=False), flush=True)
    except Exception as e:  # noqa: BLE001
        print(f"EPH_LABORATORIO falló, no se cambió nada: {e}", flush=True); sys.exit(1)
