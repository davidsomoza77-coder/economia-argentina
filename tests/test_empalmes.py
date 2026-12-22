"""Pruebas del motor de empalmes (empalmes.py) con datos sintéticos y, si está la carpeta del catálogo ampliado, con datos reales."""
import json, math, os, sys, tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
import empalmes as EM  # noqa: E402

OK, FAIL = [], []


def check(nombre, cond, detalle=""):
    (OK if cond else FAIL).append(nombre)
    print(("  ok    " if cond else "  FALLA ") + nombre + ("" if cond else f"  → {str(detalle)[:300]}"))


def mensual(desde, valores):
    y, m = int(desde[:4]), int(desde[5:7])
    out = []
    for i, v in enumerate(valores):
        t = y * 12 + m - 1 + i
        out.append((f"{t // 12:04d}-{t % 12 + 1:02d}-01", v))
    return out


print("Empalme por coeficiente")
# Serie "verdadera" con crecimiento del 0,5% mensual y estacionalidad; base vieja = verdadera / 1,6 desde 1993; base nueva desde 2004
verdad = [100 * 1.005 ** i * (1 + 0.02 * math.sin(i * math.pi / 6)) for i in range(12 * 30)]
vieja = EM.agregar(mensual("1993-01", [v / 1.6 for v in verdad[:12 * 21]]), 12, 12, False)   # 1993-2013
nueva = EM.agregar(mensual("2004-01", verdad[12 * 11:]), 12, 12, False)                    # 2004-2022
r = EM.construir([{"id": "nueva", "titulo": "n", "serie": nueva, "preferido": 1}, {"id": "vieja", "titulo": "v", "serie": vieja}], 12, "indice")
check("une los dos tramos y la serie empieza en 1993", r and min(r["serie"]) == EM.periodo("1993-01-01", 12) and len(r["tramos"]) == 2, r and r["tramos"])
check("el coeficiente recupera el cambio de nivel entre bases (1,6)", r and abs(r["tramos"][1]["coeficiente"] - 1.6) < 1e-9, r and r["tramos"][1]["coeficiente"])
p0 = EM.periodo("1993-01-01", 12)
check("los valores empalmados reproducen la serie verdadera (se conservan las variaciones y el nivel es el del tramo nuevo)",
      r and max(abs(r["serie"][p0 + i] - verdad[i]) for i in range(len(verdad))) < 1e-8)
check("el tramo nuevo queda igual", r and all(r["serie"][p] == v for p, v in nueva.items()))

print("Controles en la unión")
mala = {p: v * (1.25 if (p - p0) % 2 else 1) for p, v in vieja.items()}  # serie que no mide lo mismo: oscila 25%
r2 = EM.construir([{"id": "nueva", "titulo": "n", "serie": nueva, "preferido": 1}, {"id": "mala", "titulo": "m", "serie": mala}], 12, "indice")
check("un tramo con variaciones distintas en la unión no se empalma", r2 is None)
sin = EM.agregar(mensual("1990-01", [1.0] * 120), 12, 12, False)  # 1990-1999: no se superpone con 2004
r3 = EM.construir([{"id": "nueva", "titulo": "n", "serie": nueva, "preferido": 1}, {"id": "sin", "titulo": "s", "serie": sin}], 12, "indice")
check("sin solapamiento no hay empalme", r3 is None)
res, motivo = EM.enlazar(nueva, sin, 12, "indice")
check("y el motivo queda explicado", res is None and "solapamiento" in motivo, motivo)

print("Tasas: concatenación sin reescalar")
t_n = EM.agregar(mensual("2016-01", [8.0 + 0.1 * i for i in range(60)]), 12, 12, False)
t_v = EM.agregar(mensual("2003-01", [15.0 - 0.05 * i for i in range(13 * 12)] + [8.0 + 0.1 * i for i in range(24)]), 12, 12, False)
r4 = EM.construir([{"id": "n", "titulo": "n", "serie": t_n, "preferido": 1}, {"id": "v", "titulo": "v", "serie": t_v}], 12, "tasa")
check("la tasa vieja se agrega con su valor (coeficiente 1)", r4 and r4["tramos"][1]["coeficiente"] == 1.0 and r4["serie"][EM.periodo("2003-01-01", 12)] == 15.0, r4 and r4["tramos"])

print("Frecuencias")
m = mensual("2020-01", [float(i + 1) for i in range(24)])
q = EM.agregar(m, 12, 4, False)
check("mensual a trimestral: promedio de los tres meses", q[EM.periodo("2020-01-01", 4)] == 2.0 and len(q) == 8, q)
a = EM.agregar(m, 12, 1, True)
check("mensual a anual para flujos: suma de los doce meses", a[2020] == sum(range(1, 13)), a)
incompleto = EM.agregar(mensual("2020-01", [1.0] * 14), 12, 1, False)
check("solo períodos completos (un año con dos meses no se agrega)", list(incompleto) == [2020], incompleto)
check("no se desagrega: de anual a mensual no hay conversión", EM.agregar([("2020-01-01", 1.0)], 1, 12, False) == {})

print("Conceptos")
c1 = EM.clave_concepto({"descripcion": "EMAE desestacionalizado. Base 2004", "unidad": "Índice 2004=100"})
c2 = EM.clave_concepto({"descripcion": "Serie desestacionalizada EMAE en Mensual (base 1993)", "unidad": "Índice 1993=100"})
check("el mismo concepto en dos bases se reconoce aunque cambie la redacción", c1 == c2, (c1, c2))
c3 = EM.clave_concepto({"descripcion": "PIB a precios de comprador, en millones de pesos corrientes", "unidad": "Millones de pesos"})
c4 = EM.clave_concepto({"descripcion": "PIB a precios de comprador, en millones de pesos de 2004", "unidad": "Millones de pesos a precios de 2004"})
check("precios corrientes y constantes son conceptos distintos", c3 != c4, (c3, c4))

print("Base única: depuración del catálogo ampliado")
import hashlib, shutil
import depurar_masivo as DM
with tempfile.TemporaryDirectory() as t:
    src, dst = os.path.join(t, "src"), os.path.join(t, "dst")
    os.makedirs(os.path.join(src, "bloques"))
    mens = mensual("2010-01", [100 * 1.01 ** i for i in range(120)])
    anual = sorted(EM.agregar(mens, 12, 1, False).items())
    def ser(i, obs, f="R/P1M", unidad="Índice", extra=None):
        return dict({"id": i, "titulo": i, "descripcion": i, "unidad": unidad, "frecuencia": f, "inicio": obs[0][0], "fin": obs[-1][0], "n": len(obs), "bloque": "aa",
                     "calidad": {"vigencia": "reciente"}}, **(extra or {}))
    datos = {"10.1_BASE_M": mens, "10.2_ANUAL_A": [(f"{y}-01-01", v) for y, v in anual], "11.1_REBASE_M": [(d, v * 3.5) for d, v in mens],
             "12.1_COPIA_M": list(mens), "13.1_CORTA_M": mens[:5], "14.1_ALIAS_M": [(d, 50 + (i % 7)) for i, (d, v) in enumerate(mens)]}
    cat = [ser("10.1_BASE_M", datos["10.1_BASE_M"], extra={"calidad": {"vigencia": "reciente", "coincidencia_valores": {"grupo": "g", "cantidad": 2}, "alertas": ["coincidencia_valores"]}}),
           ser("10.2_ANUAL_A", datos["10.2_ANUAL_A"], "R/P1Y"), ser("11.1_REBASE_M", datos["11.1_REBASE_M"]),
           ser("12.1_COPIA_M", datos["12.1_COPIA_M"], extra={"calidad": {"vigencia": "reciente", "coincidencia_valores": {"grupo": "g", "cantidad": 2}}}),
           ser("13.1_CORTA_M", datos["13.1_CORTA_M"]), ser("14.1_ALIAS_M", datos["14.1_ALIAS_M"])]
    json.dump({k: [[d, v] for d, v in o] for k, o in datos.items()}, open(os.path.join(src, "bloques", "aa.json"), "w"))
    json.dump(cat, open(os.path.join(src, "catalogo.json"), "w"))
    json.dump({"auditadas": len(cat), "fecha": "2026-12-21", "vigencia": {"reciente": len(cat)}}, open(os.path.join(src, "calidad.json"), "w"))
    json.dump({"emae": {"id": "14.1_ALIAS_M", "escala": 1.0}}, open(os.path.join(src, "alias.json"), "w"))
    json.dump({"version": 2, "id": "0" * 64, "series": len(cat), "archivos": {}, "fuentes": {}}, open(os.path.join(src, "manifiesto.json"), "w"))
    man = DM.depurar(src, dst, {"no_viables": {"13.1_CORTA_M": ["muy corta"]}, "absorbidas": {}})
    dep = json.load(open(os.path.join(dst, "depuracion.json"), encoding="utf-8"))["detalle"]
    quedan = {m["id"] for m in json.load(open(os.path.join(dst, "catalogo.json"), encoding="utf-8"))}
    check("se borra la serie que no sirve, la copia idéntica, la misma serie en otra base y la anual que es el promedio de la mensual",
          set(dep) == {"13.1_CORTA_M", "12.1_COPIA_M", "11.1_REBASE_M", "10.2_ANUAL_A"}, dep)
    check("queda una sola serie por concepto y la que es par de una serie principal no se toca", quedan == {"10.1_BASE_M", "14.1_ALIAS_M"}, quedan)
    check("cada borrado dice el motivo y la serie que la reemplaza", dep["12.1_COPIA_M"]["referencia"] == "10.1_BASE_M" and "agregando" in dep["10.2_ANUAL_A"]["motivo"])
    base = next(m for m in json.load(open(os.path.join(dst, "catalogo.json"), encoding="utf-8")) if m["id"] == "10.1_BASE_M")
    check("v33 · la ficha de la serie que queda ya no anuncia una copia que se borró (ni como dato ni como alerta)", "coincidencia_valores" not in base["calidad"] and "coincidencia_valores" not in (base["calidad"].get("alertas") or []), base["calidad"])
    arch = man["archivos"]
    check("la base depurada declara cada archivo con su huella y el perfil de calidad coincide con la cantidad de series",
          all(hashlib.sha256(open(os.path.join(dst, f), "rb").read()).hexdigest() == a["sha256"] for f, a in arch.items()) and json.load(open(os.path.join(dst, "calidad.json")))["auditadas"] == man["series"] == 2)

carpeta = os.path.join(HERE, "series-masivas")
if os.path.exists(os.path.join(carpeta, "catalogo.json")):
    print("Datos reales del catálogo ampliado")
    res, inf, nv = EM.calcular(carpeta, HERE)
    d = {x["clave_original"]: x for x in res if x["clave_original"] and not x.get("frecuencia_menor")}
    e = d.get("emae")
    check("EMAE: la serie principal se empalma con las bases 2004 y 1993 y arranca en 1993", e and len(e["tramos"]) == 3 and min(e["serie"]) == EM.periodo("1993-01-01", 12), e and e["tramos"])
    check("las uniones del EMAE pasan los controles (variaciones a menos de 3 puntos)", e and all(t.get("controles", {}).get("dif_variacion_pp", 0) < 3 for t in e["tramos"][1:]))
    pib = d.get("pibr")
    check("PIB real: empalma la base 1993 con la original (no con la desestacionalizada)", pib and pib["tramos"][-1]["id"] == "2.2_OGP_1993_T_17", pib and [t["id"] for t in pib["tramos"]])
    ipc = next((x for x in res if x.get("id_fijo") == "empalme:ipc_largo"), None)
    check("IPC largo con fuentes alternativas: INDEC, San Luis, CABA, IPC-GBA e IPC nacional, desde 1943", ipc and len(ipc["tramos"]) == 5 and min(ipc["serie"]) == EM.periodo("1943-01-01", 12), inf.get("curados"))
    dic = lambda y: ipc["serie"][EM.periodo(f"{y}-12-01", 12)]
    check("la inflación anual que resulta es la conocida (2002: 41%, 2016: 40,7%, 2017: 24,9%)", ipc and abs(100 * (dic(2002) / dic(2001) - 1) - 41.0) < 0.2 and abs(100 * (dic(2017) / dic(2016) - 1) - 24.9) < 0.2)
    check("hay series que no sirven para análisis y quedan marcadas con su motivo", inf["no_viables"] > 0 and all(isinstance(v, list) and v for v in nv.values()))
    with tempfile.TemporaryDirectory() as t:
        man = EM.exportar(res, inf, t, nv)
        cat = json.load(open(os.path.join(t, "catalogo.json"), encoding="utf-8"))
        check("la exportación declara cada archivo con su huella y cada serie trae sus tramos", man["series"] == len(cat) and all(x["tramos"] for x in cat) and "utilidad.json" in man["archivos"])
else:
    print("(sin la carpeta series-masivas: se omiten las pruebas con datos reales)")

print(f"\n{len(OK)} pasaron, {len(FAIL)} fallaron.")
sys.exit(1 if FAIL else 0)
