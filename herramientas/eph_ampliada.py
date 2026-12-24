"""Bases ampliadas de la EPH para el constructor de modelos de corte transversal (v35).

Agrega columnas a los microdatos individuales SIN tocar las bases certificadas (eph-historica y microdatos/eph_*.js):
cada archivo ampliado se arma desde el ZIP oficial del INDEC (huella sha256 verificada contra herramientas/eph_fuentes.json),
con el mismo filtro y el mismo orden de filas que recuperar_eph.convert (personas de 14 años o más, en el orden del archivo).
Antes de escribir se comprueba que las columnas de control (edad, sexo, estado, región, aglomerado) coincidan fila por fila
con la base compacta que produce convert sobre el mismo ZIP: si no coinciden, el trimestre se descarta.

Columnas (claves cortas, una por persona):
  hg  hogar: los primeros 48 bits del sha256 de CODUSU + NRO_HOGAR. Es el mismo número en todos los trimestres en que la EPH
      entrevista al hogar (la muestra rota), así los errores agrupados por hogar cubren también las repeticiones al apilar trimestres
  jf  jefe o jefa de hogar (CH03 = 1)            ec  estado civil (CH07: 1 unido, 2 casado, 3 separado o divorciado, 4 viudo, 5 soltero)
  ae  años de educación aprobados (aproximación a partir de CH10, CH12, CH13 y CH14; −1 si no se puede calcular)
  rm  rama de actividad: sección de la CAES-MERCOSUR (1 = A agro … 21 = U organismos extraterritoriales; 0 sin dato)
  cl  calificación de la tarea (5.º dígito del CNO, PP04D_COD: 1 profesional, 2 técnica, 3 operativa, 4 no calificada; 0 sin dato)
  tm  tamaño del establecimiento (PP04C, código del INDEC; 0 sin dato)   pe  sector (PP04A: 1 estatal, 2 privado, 3 otro; 0 sin dato)
  cm  cobertura de salud (CH08, código del INDEC)    ix  personas en el hogar    mn  menores de 10 años en el hogar
Uso:  python herramientas/eph_ampliada.py --fuentes herramientas/eph_fuentes.json --cache DIR --dest eph-ampliada
"""
import argparse, csv, hashlib, io, json, math, re, sys, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
from recuperar_eph import download, convert, LIMIT  # noqa: E402

VERSION = 1
COLUMNAS = ["hg", "jf", "ec", "ae", "rm", "cl", "tm", "pe", "cm", "ix", "mn"]
CONTROL = {"ed": "CH06", "sx": "CH04", "es": "ESTADO", "rg": "REGION", "ag": "AGLOMERADO"}
# divisiones de la CAES-MERCOSUR 1.0 (2 dígitos) → sección A..U
SECCIONES = [(1, 3), (5, 9), (10, 33), (35, 35), (36, 39), (40, 43), (45, 48), (49, 53), (55, 56), (58, 63), (64, 66), (68, 68), (69, 75), (77, 82), (83, 84), (85, 85), (86, 88), (90, 93), (94, 96), (97, 98), (99, 99)]


def num(x):
    if x is None or not str(x).strip(): return None
    try: v = float(str(x).strip().replace(",", "."))
    except ValueError: return None
    return v if math.isfinite(v) else None


def seccion(cod):
    if cod is None or cod <= 0 or cod >= 9999: return 0
    d = int(cod // 100) if cod >= 100 else int(cod)
    for i, (a, b) in enumerate(SECCIONES):
        if a <= d <= b: return i + 1
    return 0


def anios_educacion(asiste_nunca, nivel, finalizo, ultimo):
    """Aproximación usual con la EPH: años completos según el nivel más alto cursado y si lo terminó.
    Primario 7 años, EGB 9, secundario 5 después del primario, polimodal 3 después de la EGB, terciario 3, universitario 5,
    posgrado 2 después del universitario. Si no terminó, se suman los años aprobados del nivel (CH14), acotados a su duración."""
    if asiste_nunca == 3: return 0
    if nivel is None or nivel in (1, 9, 99): return 0 if nivel in (1, 9) else -1
    base, dur, comp = {2: (0, 7, 7), 3: (0, 9, 9), 4: (7, 5, 12), 5: (9, 3, 12), 6: (12, 3, 15), 7: (12, 5, 17), 8: (17, 2, 19)}.get(int(nivel), (None, None, None))
    if base is None: return -1
    if finalizo == 1: return comp
    u = 0 if ultimo is None or ultimo >= 98 else max(0, min(int(ultimo), dur))
    return base + u


def ampliar(raw, year, quarter):
    rows_c, metr = convert(raw, year, quarter)  # base compacta de referencia (mismo filtro y orden)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        cand = [i for i in z.infolist() if not i.is_dir() and re.search(r"(individual|personas).*\.(txt|csv)$", Path(i.filename).name, re.I)]
        if len(cand) != 1: raise ValueError("Archivo individual no identificado inequívocamente")
        if cand[0].file_size > LIMIT: raise ValueError("Archivo individual excede límite")
        rd = csv.DictReader(io.TextIOWrapper(z.open(cand[0]), encoding="latin1", newline=""), delimiter=";")
        rd.fieldnames = [v.strip().upper().lstrip("\ufeff") for v in (rd.fieldnames or [])]
        todas = list(rd)
    falt = {"CODUSU", "NRO_HOGAR", "CH03", "CH06"} - set(rd.fieldnames)
    if falt: raise ValueError("Columnas faltantes: " + ", ".join(sorted(falt)))
    g = lambda r, c: num(r.get(c))
    # tamaño del hogar y menores de 10, con todas las personas (también las menores de 14)
    clave = lambda r: (r["CODUSU"].strip(), str(r.get("NRO_HOGAR", "")).strip())
    ix, mn, ids = {}, {}, {}
    for r in todas:
        k = clave(r); ix[k] = ix.get(k, 0) + 1; e = g(r, "CH06")
        if e is not None and 0 <= e < 10: mn[k] = mn.get(k, 0) + 1
        if k not in ids: ids[k] = int(hashlib.sha256((k[0] + "|" + k[1]).encode()).hexdigest()[:12], 16)
    out = {c: [] for c in COLUMNAS}; ctl = {c: [] for c in CONTROL}
    for r in todas:
        e = g(r, "CH06")
        if e is None or e < 14: continue
        k = clave(r)
        for c, col in CONTROL.items():
            v = g(r, col); ctl[c].append(round(v) if v is not None else 0)
        d4 = g(r, "PP04D_COD")
        out["hg"].append(ids[k]); out["jf"].append(1 if g(r, "CH03") == 1 else 0); out["ec"].append(int(g(r, "CH07") or 0))
        out["ae"].append(anios_educacion(g(r, "CH10"), g(r, "CH12"), g(r, "CH13"), g(r, "CH14")))
        out["rm"].append(seccion(g(r, "PP04B_COD"))); out["cl"].append(int(d4 % 10) if d4 and d4 > 0 and int(d4 % 10) in (1, 2, 3, 4) else 0)
        tm = g(r, "PP04C"); out["tm"].append(int(tm) if tm and 0 < tm < 99 else 0)
        pe = g(r, "PP04A"); out["pe"].append(int(pe) if pe in (1, 2, 3) else 0)
        out["cm"].append(int(g(r, "CH08") or 0)); out["ix"].append(ix[k]); out["mn"].append(mn.get(k, 0))
    for c in CONTROL:
        if ctl[c] != rows_c[c]: raise ValueError("La columna de control «" + c + "» no coincide con la base compacta: no se publica el trimestre")
    if any(len(v) != metr["n_compacto"] for v in out.values()): raise ValueError("Largo incompatible con la base compacta")
    return out, metr["n_compacto"], control_sha(ctl)


def control_sha(c):
    """Huella de las columnas de control (edad y sexo) con la misma serialización que JSON.stringify en el navegador:
    la página la compara con la base que cargó antes de unir las columnas ampliadas."""
    return hashlib.sha256(json.dumps([c["ed"], c["sx"]], separators=(",", ":")).encode()).hexdigest()


def preparar(fuentes, cache, dest, solo=None):
    m = json.loads(fuentes.read_text(encoding="utf8"))
    cache.mkdir(parents=True, exist_ok=True); dest.mkdir(parents=True, exist_ok=True)
    items = sorted((k, a) for k, a in m["archivos"].items() if not solo or k in solo)
    def uno(item):
        k, a = item
        if not re.fullmatch(r"20\d{2}T[1-4]", k) or not re.fullmatch(r"[a-f0-9]{64}", a.get("sha256_zip", "")): raise ValueError(k + ": entrada inválida")
        u = urlsplit(a["url"])
        if u.scheme != "https" or u.hostname != "www.indec.gob.ar" or not u.path.startswith("/ftp/cuadros/menusuperior/eph/"): raise ValueError(k + ": origen no permitido")
        f = cache / (a["sha256_zip"] + f".ampliada{VERSION}.json")
        if f.is_file(): guardado = json.loads(f.read_bytes())
        else:
            zraw = download(a["url"])
            if hashlib.sha256(zraw).hexdigest() != a["sha256_zip"]: raise ValueError(k + ": cambió el ZIP oficial; hace falta una nueva auditoría")
            cols, n, ctl = ampliar(zraw, int(k[:4]), int(k[-1]))
            guardado = {"columnas": cols, "control": ctl}; f.write_bytes(json.dumps(guardado, separators=(",", ":"), allow_nan=False).encode())
        cols = guardado["columnas"]; n = len(cols["hg"]); raw = json.dumps(cols, separators=(",", ":"), allow_nan=False).encode()
        if set(cols) != set(COLUMNAS) or any(len(v) != n for v in cols.values()): raise ValueError(k + ": columnas incompatibles")
        (dest / f"eph_{k}.json").write_bytes(raw)
        return k, {"archivo": f"eph-ampliada/eph_{k}.json", "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw), "n": n, "control_sha256": guardado["control"], "sha256_zip": a["sha256_zip"], "fuente": a["url"]}
    ok, fallas = {}, {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        for item, res in zip(items, pool.map(lambda it: _seguro(uno, it), items)):
            (ok if res[0] else fallas)[item[0]] = res[1]
    publico = {"version": VERSION, "columnas": COLUMNAS, "archivos": dict(sorted(ok.items())), "fallas": fallas, "nota": "Columnas agregadas a las bases compactas, alineadas fila por fila con ellas (mismo filtro y orden)."}
    (dest / "manifiesto.json").write_text(json.dumps(publico, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print("EPH_AMPLIADA", len(ok), "trimestres", sum(x["n"] for x in ok.values()), "personas", "fallas:", fallas or "ninguna", flush=True)
    return publico


def _seguro(f, it):
    try: return True, f(it)[1]
    except Exception as e: return False, str(e)[:300]


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--fuentes", type=Path, required=True); p.add_argument("--cache", type=Path, required=True); p.add_argument("--dest", type=Path, required=True)
    p.add_argument("--solo", default="", help="trimestres separados por coma (por omisión, todos)")
    a = p.parse_args(); preparar(a.fuentes, a.cache, a.dest, set(x for x in a.solo.split(",") if x))
