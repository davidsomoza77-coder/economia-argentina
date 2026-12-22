"""Pasa familias de series a lectura directa del organismo, verificando por valores (v32).

Uso: python herramientas/migrar_fuentes.py ARCHIVO_ID MUESTRA PREFIJO[,PREFIJO...] [--escribir]
  ARCHIVO_ID  nombre para el catálogo: serie_supermercados.xlsx, sociedad/indice_salarios.csv, sh_capacidad_MM_AA.xls@3-6-15
  MUESTRA     archivo descargado del organismo con el que se empareja
  PREFIJO     claves del catálogo candidatas (las que empiezan así)
Solo se migra una serie si una columna de la planilla reproduce sus valores publicados en al menos 6 períodos con error
relativo máximo de 0,5%. La fuente anterior queda como respaldo. Sin --escribir, solo informa.
"""
import json, os, re, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
os.chdir(RAIZ)
import planillas as P  # noqa: E402
import actualizar_datos as AD  # noqa: E402


def publicadas(prefijos):
    t = open("data.js", encoding="utf-8").read(); out = {}
    for k in re.findall(r"\n\s*([A-Za-z0-9_]+): \{", t):
        if not k.startswith(tuple(prefijos)):
            continue
        o, cuerpo = AD.leer_publicado(k, "data.js")
        if not o:
            continue
        paso = 3 if re.search(r'\bf: "T"', cuerpo) else 1
        y, m = map(int, o["start"][:7].split("-")); s = {}
        for i, v in enumerate(o["v"]):
            if v is not None:
                tt = y * 12 + m - 1 + i * paso; s[f"{tt // 12}-{tt % 12 + 1:02d}"] = v
        out[k] = s
    return out


def etiqueta(enc):
    """El tramo más específico del encabezado (el último), recortado: es lo que se verifica en cada corrida."""
    partes = [p for p in enc.split(" | ") if p and not re.fullmatch(r"[\d\s().,%*-]+", p) and not re.search(r"(miles|millones) de (pesos|dolares)|^porcentaje$|^numeros? indice|^en %$", p)]
    return (partes[-1] if partes else "")[:60]


def main():
    a = sys.argv[1:]
    escribir = "--escribir" in a; a = [x for x in a if x != "--escribir"]
    prov = int(next((x.split("=", 1)[1] for x in a if x.startswith("--provisorios=")), "0")); a = [x for x in a if not x.startswith("--provisorios=")]
    tol = float(next((x.split("=", 1)[1] for x in a if x.startswith("--tol=")), "0.005")); a = [x for x in a if not x.startswith("--tol=")]
    exc = int(next((x.split("=", 1)[1] for x in a if x.startswith("--excepciones=")), "0")); a = [x for x in a if not x.startswith("--excepciones=")]
    extension = "--extension" in a; a = [x for x in a if x != "--extension"]
    fuente = next((x.split("=", 1)[1] for x in a if x.startswith("--fuente=")), "indec"); a = [x for x in a if not x.startswith("--fuente=")]
    archivo, muestra, prefijos = a[0], a[1], a[2].split(",")
    cols = P.columnas(Path(muestra).read_bytes(), Path(muestra).name.split("__")[-1])
    act = publicadas(prefijos)
    E = P.emparejar(cols, act, tol=tol, excepciones=exc, provisorios=prov)
    C = json.loads(Path("catalogo_series.json").read_text(encoding="utf-8"))
    hechas = []
    for k, r in sorted(E.items()):
        c = C["series"].get(k)
        if not c or c["fuentes"][0]["fuente"] in ("indec", "trabajo", "bcraplanilla"):
            continue
        if r["ultimo_fuente"] < r["ultimo_actual"] or (extension and r["ultimo_fuente"] == r["ultimo_actual"]):  # una hoja vieja o discontinuada no reemplaza a la fuente vigente
            print(f"{k}: se descarta {r['hoja']}#{r['col']} porque termina en {r['ultimo_fuente']} (publicada hasta {r['ultimo_actual']})" + (f"; difieren más de {tol:.1%} en: {', '.join(r['excepciones'])}" if r["excepciones"] else "") + (f"; provisorios revisados: {', '.join(r['revisados'])}" if r["revisados"] else "")); continue
        nueva = {"fuente": fuente, "id": f"{archivo}#{r['hoja']}#{r['col']}#{etiqueta(r['encabezado'])}"}
        if r.get("primero_fuente", "") > min(act[k]):  # la fuente arranca después de lo publicado: manda en lo que cubre, la historia sale del respaldo
            nueva["historia_corta"] = True
        if extension:  # fuente con historia corta: la principal sigue igual y esta solo agrega los períodos recientes (con control de empalme)
            c["fuentes"] = [f for f in c["fuentes"] if f.get("id") != nueva["id"]] + [nueva]
        else:
            c["fuentes"] = [nueva] + [dict(f, respaldo=True) for f in c["fuentes"] if f.get("fuente") not in ("indec", "trabajo", "bcraplanilla")]
        hechas.append(k)
        print(f"{k}: {nueva['id']}  ({r['comunes']} períodos, error {r['error']:.3%}; fuente hasta {r['ultimo_fuente']}, publicada hasta {r['ultimo_actual']})")
    print("sin pareja:", [k for k in act if k not in E])
    if escribir and hechas:
        Path("catalogo_series.json").write_text(json.dumps(C, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"catálogo actualizado: {len(hechas)} series")


if __name__ == "__main__":
    main()
