"""Descarga repetida y fixtures de revisión y falla sobre una copia descartable."""

import datetime as dt
import json
import os
from pathlib import Path
import struct
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cuentas_nacionales as cn


def xls_original(crudos, pares_crudo):
    """XLS íntegro que dio origen al archivo de pares, con su huella verificada."""
    import hashlib
    nombre = Path(str(pares_crudo.get("crudo") or "")).name
    if not nombre or nombre in (".", ".."):
        raise AssertionError("El archivo de pares no declara el XLS original.")
    ruta = Path(crudos) / "indec" / "_archivos" / nombre
    datos = ruta.read_bytes()
    if hashlib.sha256(datos).hexdigest() != pares_crudo.get("sha256_archivo"):
        raise AssertionError("La huella del XLS original no coincide con la del archivo de pares.")
    if not datos.startswith(bytes.fromhex("d0cf11e0a1b11ae1")):
        raise AssertionError("El archivo original no es un XLS.")
    return datos


def probar(raiz):
    catalogo = json.loads((raiz / "catalogo_series.json").read_text(encoding="utf-8"))
    claves = [k for k, c in catalogo["series"].items() if c.get("cuentas_nacionales")]
    y = "capital_fijo_real_indec"
    inicial = (raiz / "data.js").read_bytes()
    crudos = raiz / "crudos"
    fichas = sorted((crudos / "indec" / y).glob("*.meta.json"), reverse=True)
    ficha = next(f for f in fichas if json.loads(f.read_text(encoding="utf-8"))["estado_http"] == 200)
    revision = json.loads(ficha.read_text(encoding="utf-8"))
    # v42 (auditoría H16): el crudo de la serie es el archivo de pares con la referencia al XLS original; se resuelve ese XLS en
    # el archivo compartido y se verifica su huella antes de armar el caso (antes se pasaba el JSON de pares a xlrd)
    pares_crudo = json.loads(cn.ruta_crudo(ficha.parent, revision["archivo"], crudos).read_text(encoding="utf-8"))
    original = xls_original(crudos, pares_crudo)
    ahora = dt.datetime.now().replace(microsecond=0)
    base_url = cn.PAGINA_VIGENTE
    cuadro_url = revision["url"]
    ruta = cuadro_url.removeprefix(cn.INDEC)

    def actualizar(claves, paso, sim=None, codigo=0):
        fecha = ahora + dt.timedelta(seconds=paso)
        args = [sys.executable, "actualizar_datos.py", "--solo", ",".join(claves)]
        if sim is not None:
            args.extend(("--simular", str(sim)))
        run = subprocess.run(args, cwd=raiz, env={**os.environ, "ECOARG_AHORA": fecha.isoformat()},
                             text=True, capture_output=True)
        print(run.stdout.strip())
        assert run.returncode == codigo, run.stdout + run.stderr
        rid = (raiz / "releases/ACTUAL").read_text().strip()
        return json.loads((raiz / "releases" / rid / "release.json").read_text())["resultado"]

    repetida = actualizar(claves, 0)
    assert set(repetida["sin_cambios"]) == set(claves) and (raiz / "data.js").read_bytes() == inicial

    fixture = raiz / "staging" / "fixture-cuentas-nacionales"
    fixture.mkdir(parents=True, exist_ok=True)
    (fixture / "pagina.html").write_text(f'<a href="{ruta}">Cuadro</a>')
    # los pares son los que el lector de planillas del INDEC extrajo de ese mismo XLS (el lector de producción)
    datos = [tuple(x) for x in pares_crudo["pares"]]
    _, ultimo = datos[-1]
    cell = struct.pack("<d", ultimo)
    assert original.count(cell) == 1, "La fixture exige una celda XLS inequívoca."
    (fixture / "revision.xls").write_bytes(original.replace(cell, struct.pack("<d", ultimo * 1.0001)))
    (fixture / "mapa.json").write_text(json.dumps({base_url:"pagina.html", cuadro_url:"revision.xls"}))
    modificada = actualizar([y], 1, fixture)
    assert modificada["publicadas"] == [y]
    nuevo = (raiz / "data.js").read_bytes()
    assert nuevo != inicial
    registro = [json.loads(line) for line in (raiz / "revisiones.jsonl").read_text().splitlines()]
    assert registro[-1]["serie"] == y and registro[-1]["antes"] != registro[-1]["ahora"]
    assert registro[-1]["periodo"] == datos[-1][0][:7]

    (fixture / "fallo.txt").write_text("HTTP 404")
    (fixture / "mapa.json").write_text(json.dumps({base_url:"pagina.html", cuadro_url:"fallo.txt"}))
    fallida = actualizar([y], 2, fixture, codigo=2)
    assert fallida["fallidas"] == [y] and (raiz / "data.js").read_bytes() == nuevo
    subprocess.run([sys.executable, "actualizar_datos.py", "--verificar"], cwd=raiz, check=True)
    print("CUENTAS_NACIONALES_OK dos descargas reales, idempotencia, revisión registrada, falla y preservación")


if __name__ == "__main__":
    probar(Path(sys.argv[1]).resolve())
