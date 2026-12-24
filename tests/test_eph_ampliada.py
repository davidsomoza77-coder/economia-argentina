"""Bases ampliadas de la EPH (v35): alineación con la base compacta, años de educación, rama y hogar, con un ZIP sintético."""
import io, json, random, sys, tempfile, zipfile
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(RAIZ / "herramientas"))
import eph_ampliada as A  # noqa: E402

def zip_sintetico(n_hog=420, seed=3):
    random.seed(seed); cab = ["CODUSU", "ANO4", "TRIMESTRE", "NRO_HOGAR", "COMPONENTE", "REGION", "AGLOMERADO", "PONDERA", "CH03", "CH04", "CH06", "CH07", "CH08", "CH10", "CH12", "CH13", "CH14", "NIVEL_ED", "ESTADO", "CAT_OCUP", "PP04A", "PP04B_COD", "PP04C", "PP04D_COD", "PP07H", "P21", "PONDIIO", "PP3E_TOT", "PP3F_TOT"]
    filas = []
    for h in range(n_hog):
        miembros = random.randint(1, 5)
        for c in range(miembros):
            edad = random.choice([5, 9, 12, 16, 25, 40, 67]) if c else random.randint(20, 80)
            est = 1 if edad >= 14 and random.random() < .6 else (3 if edad >= 10 else 4)
            filas.append({"CODUSU": f"TQRMNO{h:06d}", "ANO4": "2025", "TRIMESTRE": "3", "NRO_HOGAR": "1", "COMPONENTE": str(c + 1), "REGION": random.choice(["1", "40", "43"]), "AGLOMERADO": random.choice(["32", "33", "13"]),
                "PONDERA": str(random.randint(50, 500)), "CH03": "1" if c == 0 else "3", "CH04": random.choice(["1", "2"]), "CH06": str(edad), "CH07": random.choice(["1", "2", "5"]), "CH08": "1", "CH10": random.choice(["1", "2", "3"]),
                "CH12": random.choice(["2", "4", "6", "7"]), "CH13": random.choice(["1", "2"]), "CH14": random.choice(["2", "3", "99", ""]), "NIVEL_ED": "4", "ESTADO": str(est), "CAT_OCUP": "3" if est == 1 else "0",
                "PP04A": "2", "PP04B_COD": random.choice(["4", "101", "4800", "8501", "9999", ""]), "PP04C": random.choice(["3", "7", "99"]), "PP04D_COD": random.choice(["10111", "30332", "", "99999"]), "PP07H": "1", "P21": str(random.randint(1000, 900000)) if est == 1 else "0", "PONDIIO": "100", "PP3E_TOT": "40", "PP3F_TOT": "0"})
    txt = ";".join(cab) + "\n" + "\n".join(";".join(f[c] for c in cab) for f in filas)
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z: z.writestr("usu_individual_T325.txt", txt.encode("latin1"))
    return b.getvalue(), filas

ok = 0
def chk(cond, msg):
    global ok
    if not cond: raise SystemExit("FALLA " + msg)
    ok += 1; print("  ok   ", msg)

raw, filas = zip_sintetico()
cols, n, ctl = A.ampliar(raw, 2025, 3)
adultos = [f for f in filas if int(f["CH06"]) >= 14]
chk(n == len(adultos) and all(len(v) == n for v in cols.values()), "una fila por persona de 14 años o más, con el largo de la base compacta")
chk(cols["jf"] == [1 if f["CH03"] == "1" else 0 for f in adultos], "jefatura de hogar en el mismo orden que la base compacta")
chk(A.anios_educacion(None, 7, 1, None) == 17 and A.anios_educacion(None, 4, 2, 3) == 10 and A.anios_educacion(3, None, None, None) == 0 and A.anios_educacion(None, 6, 2, 99) == 12, "años de educación por nivel y años aprobados")
chk(A.seccion(4) == 0 and A.seccion(101) == 1 and A.seccion(4800) == 7 and A.seccion(8501) == 16 and A.seccion(9999) == 0, "sección de la CAES desde códigos de 2 y 4 dígitos")
hog = {}
for f in filas: hog.setdefault(f["CODUSU"], []).append(int(f["CH06"]))
chk(cols["ix"] == [len(hog[f["CODUSU"]]) for f in adultos] and cols["mn"] == [sum(1 for e in hog[f["CODUSU"]] if e < 10) for f in adultos], "tamaño del hogar y menores de 10 cuentan a todas las personas")
base = A.convert(raw, 2025, 3)[0]
chk(ctl == A.control_sha(base), "huella de control igual a la de la base compacta (edad y sexo)")
chk(len(set(cols["hg"])) == len({f["CODUSU"] for f in adultos}), "un identificador por hogar")
chk(set(cols["cl"]) <= {0, 1, 2, 3, 4} and 1 in cols["cl"] and 2 in cols["cl"], "calificación desde el 5.º dígito del CNO")
# desalineación detectada: si una columna de control no coincide, el trimestre no se publica
orig = A.convert
A.convert = lambda r, y, q: (lambda rc: ({**rc[0], "sx": rc[0]["sx"][::-1]}, rc[1]))(orig(r, y, q))
try: A.ampliar(raw, 2025, 3); chk(False, "desalineación detectada")
except ValueError as e: chk("no coincide" in str(e), "una columna de control distinta frena el trimestre")
A.convert = orig
# preparar con caché: no descarga si el archivo ampliado ya está en caché
with tempfile.TemporaryDirectory() as t:
    t = Path(t); fu = t / "f.json"; sha = "a" * 64
    fu.write_text(json.dumps({"version": 1, "archivos": {"2025T3": {"url": "https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/x.zip", "sha256_zip": sha}}}))
    (t / "c").mkdir(); (t / "c" / (sha + ".ampliada1.json")).write_bytes(json.dumps({"columnas": cols, "control": ctl}, separators=(",", ":")).encode())
    pub = A.preparar(fu, t / "c", t / "d")
    chk(pub["archivos"]["2025T3"]["n"] == n and (t / "d" / "eph_2025T3.json").is_file() and (t / "d" / "manifiesto.json").is_file(), "manifiesto y archivo publicados desde la caché")
print(f"{ok} pasaron, 0 fallaron.")
