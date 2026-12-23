"""Séptima pasada: página de la encuesta de expectativas de inflación de la UTDT (para ver si publica una planilla descargable)."""
from pathlib import Path
from urllib.request import Request, urlopen
import re
OUT = Path("muestras3"); OUT.mkdir(exist_ok=True)
UA = {"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)"}
def bajar(u, nombre):
    try:
        with urlopen(Request(u, headers=UA), timeout=60) as r: b = r.read(); (OUT / nombre).write_bytes(b); return b
    except Exception as e: print("error", u, e); return b""
bajar("https://www.utdt.edu/robots.txt", "utdt_robots.txt")
h = bajar("https://www.utdt.edu/ver_contenido.php?id_contenido=2575&id_item_menu=4982", "utdt_expectativas.html")
for m in sorted(set(re.findall(rb'href="([^"]+\.(?:xlsx?|csv|pdf))"', h, re.I)))[:30]: print(m.decode(errors="ignore"))
print("FIN")
