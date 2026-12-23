"""Busca en www.indec.gob.ar el trimestre de la EPH siguiente al último del manifiesto y, si ya está publicado, lo agrega.

Uso: python herramientas/eph_nuevo.py [--manifiesto herramientas/eph_fuentes.json] [--cache DIR]
Salida: 0 sin novedades o trimestre agregado; 2 si el archivo existe pero no pasa los controles (no se agrega nada).
El zip se valida antes de entrar al manifiesto: archivo individual identificable, columnas requeridas y todas las
filas del año y trimestre esperados. La huella sha256 queda registrada; las corridas siguientes la exigen.
"""
import argparse, hashlib, io, json, sys, zipfile
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "motor"))
import eph_indicadores as EI  # noqa: E402

LIMITE = 100 * 1024 * 1024


def siguiente(q):
    y, t = int(q[:4]), int(q[-1])
    return f"{y + (t == 4)}T{1 if t == 4 else t + 1}"


def candidatos(q):
    y, t = q[:4], q[-1]
    suf = {"1": "er", "2": "do", "3": "er", "4": "to"}[t]
    return [f"EPH_usu_{t}_Trim_{y}_txt.zip", f"EPH_usu_{t}{suf}_Trim_{y}_txt.zip", f"EPH_usu_{t}{suf}Trim_{y}_txt.zip"]


def bajar(url):
    with urlopen(Request(url, headers={"User-Agent": "EconomiaArgentina/1.0 (datos publicos INDEC)"}), timeout=60) as r:
        if urlsplit(r.geturl()).hostname not in ("indec.gob.ar", "www.indec.gob.ar"):
            raise ValueError("Redirección no oficial")
        raw = r.read(LIMITE + 1)
    if len(raw) > LIMITE:
        raise ValueError("Descarga excede el límite")
    return raw


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--manifiesto", default=str(RAIZ / "herramientas/eph_fuentes.json"))
    p.add_argument("--cache", default=None)
    a = p.parse_args()
    M = json.loads(Path(a.manifiesto).read_text(encoding="utf8"))
    ultimo = max(M["archivos"], key=lambda k: (int(k[:4]), int(k[-1])))
    q = siguiente(ultimo)
    for nombre in candidatos(q):
        url = EI.BASE + nombre
        try:
            raw = bajar(url)
        except HTTPError as e:
            if e.code in (403, 404):
                continue
            print(f"EPH_NUEVO {q}: error HTTP {e.code} en {nombre}; se reintenta en la próxima corrida")
            return 0
        except (URLError, TimeoutError, ValueError) as e:
            print(f"EPH_NUEVO {q}: sin conexión con el INDEC ({str(e)[:80]}); se reintenta en la próxima corrida")
            return 0
        # El INDEC responde con una página HTML (estado 200) cuando el archivo todavía no existe: publica las bases
        # de microdatos semanas después del informe del trimestre. Eso no es una falla, se reintenta en la próxima corrida.
        if not zipfile.is_zipfile(io.BytesIO(raw)) and raw[:512].lstrip().lower().startswith((b"<!doctype", b"<html")):
            continue
        try:
            if not zipfile.is_zipfile(io.BytesIO(raw)):
                raise ValueError("no es un zip")
            d = EI.leer(raw)
            y, t = int(q[:4]), int(q[-1])
            if len(d) < 10000 or not ((d.ANO4 == y) & (d.TRIMESTRE == t)).all():
                raise ValueError("filas de otro período o base demasiado chica")
        except Exception as e:  # noqa: BLE001
            print(f"EPH_NUEVO {q}: {nombre} no pasa los controles ({str(e)[:120]}); no se agrega")
            return 2
        M["archivos"][q] = {"url": url, "sha256_zip": hashlib.sha256(raw).hexdigest()}
        Path(a.manifiesto).write_text(json.dumps(M, ensure_ascii=False, indent=1), encoding="utf8")
        if a.cache:
            Path(a.cache).mkdir(parents=True, exist_ok=True); (Path(a.cache) / nombre).write_bytes(raw)
        print(f"EPH_NUEVO {q}: agregado ({len(d)} personas, {nombre})")
        return 0
    print(f"EPH_NUEVO {q}: todavía no publicado")
    return 0


if __name__ == "__main__":
    sys.exit(main())
