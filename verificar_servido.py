"""Revisión 15 (170): verificación posterior al despliegue. Compara los archivos que sirve el sitio publicado con los de la carpeta
que se acaba de publicar (huella SHA-256). Si no coinciden después de unos reintentos (la red de distribución tarda en
actualizarse), el despliegue se marca como fallido. Uso: python verificar_servido.py URL_DEL_SITIO [carpeta_del_sitio]"""
import hashlib, os, sys, time, urllib.request, urllib.parse
from pathlib import Path

CLAVE = ["index.html", "manifiesto_datos.js", "data.js", "mercado.js", "app.js", "empresas.js"]


def sha(b):
    return hashlib.sha256(b).hexdigest()


def archivos_publicos(raiz):
    return sorted(p.relative_to(raiz).as_posix() for p in Path(raiz).rglob("*") if p.is_file() and p.name != ".nojekyll")


def a_verificar(raiz):
    """v32: el catálogo ampliado (unos 260 bloques) y la EPH histórica (41 bases) pesan cientos de MB. De esas carpetas se
    comparan los manifiestos, que llevan la huella de cada archivo, y una muestra fija de bloques; el resto, completo."""
    todos = archivos_publicos(raiz)
    pesados = [f for f in todos if f.startswith("series-masivas/bloques/") or (f.startswith("eph-historica/") and f != "eph-historica/manifiesto.json")]
    muestra = pesados[::max(1, len(pesados) // 6)][:6]
    return [f for f in todos if f not in pesados] + muestra


def comparar(url, carpeta, leer=None):
    leer = leer or (lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"Cache-Control": "no-cache"}), timeout=30).read())
    dif = []
    raiz=Path(carpeta)
    if not raiz.is_dir() or not (raiz / "index.html").is_file():
        return ["carpeta publicable ausente o sin index.html"]
    for f in a_verificar(raiz):
        local = raiz / f
        try:
            servido = leer(url.rstrip("/") + "/" + urllib.parse.quote(f) + "?v=" + str(int(time.time())))
        except Exception as e:  # noqa: BLE001
            dif.append(f"{f}: no se pudo leer ({e})")
            continue
        if sha(servido) != sha(local.read_bytes()):
            dif.append(f"{f}: lo servido no coincide con lo publicado")
    return dif


def main(argv):
    url, carpeta = argv[0], argv[1] if len(argv) > 1 else "_sitio"
    for intento in range(6):
        dif = comparar(url, carpeta)
        if not dif:
            print(f"Sitio servido verificado: {len(a_verificar(carpeta))} de {len(archivos_publicos(carpeta))} archivos publicables comparados; coinciden con lo publicado ({url}).")
            return 0
        time.sleep(20)
    print("El sitio servido no coincide con lo publicado: " + "; ".join(dif))
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
