"""Sexta pasada: última planilla trimestral de la deuda."""
from pathlib import Path
from urllib.request import Request, urlopen
OUT = Path("muestras3"); OUT.mkdir(exist_ok=True)
for u in [x.strip() for x in open("lista.txt") if x.strip()]:
    try:
        with urlopen(Request(u, headers={"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)"}), timeout=60) as r: (OUT / ("trim__" + u.rsplit("/", 1)[-1])).write_bytes(r.read())
    except Exception as e: print("error", u, e)
print("FIN")
