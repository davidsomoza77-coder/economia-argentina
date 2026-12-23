"""Novena pasada: balanza de pagos 3T2026 del INDEC (planilla de prueba)."""
from pathlib import Path
from urllib.request import Request, urlopen
import hashlib
OUT = Path("muestras3"); OUT.mkdir(exist_ok=True)
u = "https://www.indec.gob.ar/ftp/cuadros/economia/cin_III_2026.xls"
b = urlopen(Request(u, headers={"User-Agent": "EconomiaArgentina/1.0 (relevamiento de datos publicos)", "Accept": "*/*"}), timeout=90).read()
(OUT / "cin_III_2026.xls").write_bytes(b); print("sha256", hashlib.sha256(b).hexdigest(), len(b)); print("FIN")
