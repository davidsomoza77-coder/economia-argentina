"""Arma la carpeta del sitio público de ECONOMÍA Argentina.

Copia solo lo que la página necesita para funcionar en el navegador: index.html, los scripts de la raíz y las carpetas
microdatos, nativas y vendor. Crudos, motores, pruebas, registros y bitácoras quedan en el repositorio pero no se publican
como parte del sitio. Antes de copiar verifica que cada script que carga index.html exista, para no publicar una página rota.

Uso: python armar_sitio.py [carpeta_destino]   (por defecto: _sitio)
"""
import pathlib
import re
import shutil
import sys

RAIZ = pathlib.Path(__file__).resolve().parent
CARPETAS = ["microdatos", "nativas", "vendor"]


def scripts_de_index(html):
    return re.findall(r'<script[^>]+src="([^"#?]+)', html)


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
    # Sin procesamiento de Jekyll: GitHub Pages sirve los archivos tal cual.
    (destino / ".nojekyll").write_text("", encoding="utf-8")
    print(f"Sitio armado en {destino}: {archivos} archivos.")
    return archivos


if __name__ == "__main__":
    armar(sys.argv[1] if len(sys.argv) > 1 else RAIZ / "_sitio")
