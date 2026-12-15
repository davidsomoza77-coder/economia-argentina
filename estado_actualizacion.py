"""Estado integral de una actualización (revisión 10, punto 108).

Cada componente de la actualización (datos, ARIMA, VECM, paquete y despliegue) termina con su propio código: 0 éxito,
1 degradado (se conserva el último resultado válido) y 2 fallo. Este programa los junta con sus causas, escribe
estado_actualizacion.json, agrega una entrada a la bitácora y devuelve el peor código, así el trabajo no muestra un éxito
integral cuando algún componente quedó degradado o falló.

Revisión 11, punto 117: el estado integral, la bitácora y el registro de despliegues son registros operativos: se escriben
después de sellar el artefacto y no forman parte de él (operacion.json, registros_operativos). Cada registro referencia el
artefacto por el identificador del paquete y el hash del manifiesto, y al final se vuelve a verificar que el artefacto sellado
no cambió (verificación posterior): si cambió, el estado integral es fallo.

Uso: python estado_actualizacion.py datos=0 arima=1 vecm=0 paquete=0 despliegue=0
     python estado_actualizacion.py --despliegue verificacion=0 push=0    registra el resultado del despliegue (fuera del artefacto)
"""
import hashlib, subprocess
import datetime as dt, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
COMPONENTES = ["datos", "arima", "vecm", "paquete", "despliegue"]
NOMBRE = {0: "éxito", 1: "degradado", 2: "fallo"}


def _lee(p):
    p = os.path.join(HERE, p)
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return None


def causas(comp, codigo):
    """Motivo legible de un componente degradado o fallido, tomado de su propio registro."""
    if codigo == 0:
        return None
    if comp == "datos":
        b = os.path.join(HERE, "bitacora_corridas.jsonl")
        ult = [json.loads(l) for l in open(b, encoding="utf-8") if '"tipo": "corrida"' in l][-1:] if os.path.exists(b) else []
        if ult:
            e = ult[0]
            return "; ".join(x for x in [("fuentes con falla: " + ", ".join(e.get("fuentes_fallidas") or [])) if e.get("fuentes_fallidas") else "",
                                          ("degradadas: " + ", ".join(e.get("degradadas") or [])) if e.get("degradadas") else "",
                                          "" if e.get("verificacion_ok") else "la verificación de los datos falló",
                                          ("bloqueantes de la auditoría: " + ", ".join((e.get("auditoria_historica") or {}).get("bloqueantes") or [])) if (e.get("auditoria_historica") or {}).get("bloqueantes") else ""] if x) or "ver la bitácora"
    if comp in ("arima", "vecm"):
        est = _lee(os.path.join("motor", "estado_laboratorio.json" if comp == "arima" else "estado_cointegracion.json")) or {}
        mal = {k: v for k, v in (est.get("especificaciones") or est.get("estados") or {}).items() if (v.get("estado") if isinstance(v, dict) else v) not in ("éxito",)}
        return est.get("motivo") or ("; ".join(f"{k}: {(v.get('motivos') or [v.get('estado')])[0] if isinstance(v, dict) else v}" for k, v in mal.items()) or "ver " + ("motor/estado_laboratorio.json" if comp == "arima" else "motor/estado_cointegracion.json"))
    if comp == "paquete":
        return "el contenido no coincide con el manifiesto"
    if comp == "despliegue":
        u = [json.loads(l) for l in open(os.path.join(HERE, "registro_despliegues.jsonl"), encoding="utf-8")][-1:] if os.path.exists(os.path.join(HERE, "registro_despliegues.jsonl")) else []
        return (u[0].get("causa") if u else None) or "la carpeta pública no coincide con el release o no se pudo guardar"
    return None


def artefacto():
    """Referencia al artefacto sellado: identificador del paquete y hash del manifiesto."""
    pm = os.path.join(HERE, "manifiesto.json")
    m = _lee("manifiesto.json") or {}
    return {"paquete_id": (m.get("paquete") or {}).get("id"), "sha256_manifiesto": hashlib.sha256(open(pm, "rb").read()).hexdigest() if os.path.exists(pm) else None}


def verificacion_posterior():
    sys.path.insert(0, HERE)
    import empaquetar
    return empaquetar.verificar(HERE)


def registrar_despliegue(codigos):
    """Revisión 11, punto 117: el resultado del despliegue se registra fuera del artefacto, referenciado por ID y hash."""
    commit = None
    try:
        commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=HERE, capture_output=True, text=True, timeout=10).stdout.strip() or None
    except Exception:  # noqa: BLE001
        pass
    v, p = codigos.get("verificacion", 2), codigos.get("push", 2)
    r = {"tipo": "despliegue", "inicio_utc": dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).isoformat(timespec="seconds"),
         "release": (open(os.path.join(HERE, "releases", "ACTUAL")).read().strip() if os.path.exists(os.path.join(HERE, "releases", "ACTUAL")) else None),
         **artefacto(), "commit": commit, "verificacion": v, "push": p, "codigo": 0 if v == 0 and p == 0 else 2,
         "causa": None if v == 0 and p == 0 else "; ".join(x for x in ["la carpeta pública no coincide con el release" if v else "", "no se pudo guardar en el repositorio (push)" if p else ""] if x)}
    with open(os.path.join(HERE, "registro_despliegues.jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"Despliegue: {'éxito' if r['codigo'] == 0 else 'fallo · ' + r['causa']} (paquete {r['paquete_id']}, manifiesto {str(r['sha256_manifiesto'])[:12]})")
    return r["codigo"]


def integrar(codigos):
    faltan = [c for c in COMPONENTES if c not in codigos]
    comps = {c: {"codigo": codigos.get(c, 2), "estado": NOMBRE[min(2, codigos.get(c, 2))], "causa": "no se registró el resultado del componente" if c in faltan else causas(c, codigos[c])} for c in COMPONENTES}
    post = verificacion_posterior()
    if post:  # el artefacto sellado cambió después de sellarlo: no hay éxito posible
        comps["paquete"] = {"codigo": 2, "estado": "fallo", "causa": "verificación posterior: el artefacto sellado cambió (" + "; ".join(post[:4]) + ")"}
    peor = max(v["codigo"] for v in comps.values())
    return {"tipo": "estado_integral", "artefacto": artefacto(), "verificacion_posterior": "sin divergencias" if not post else post[:10], "inicio_utc": dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).isoformat(timespec="seconds"),
            "release": (open(os.path.join(HERE, "releases", "ACTUAL")).read().strip() if os.path.exists(os.path.join(HERE, "releases", "ACTUAL")) else None),
            "componentes": comps, "codigo": peor, "estado": NOMBRE[min(2, peor)]}


def main(argv=None):
    a = sys.argv[1:] if argv is None else argv
    despliegue = "--despliegue" in a
    a = [x for x in a if x != "--despliegue"]
    cod = {}
    for x in a:
        k, _, v = x.partition("=")
        if v.strip() == "":  # el paso no llegó a correr: queda como no registrado
            continue
        try:
            cod[k] = max(0, min(2, int(v)))
        except ValueError:
            cod[k] = 2
    if despliegue:
        return registrar_despliegue(cod)
    r = integrar(cod)
    json.dump(r, open(os.path.join(HERE, "estado_actualizacion.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, "bitacora_corridas.jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
    lineas = [f"Actualización: {r['estado']} (release {r['release']})"] + [f"- {k}: {v['estado']}" + (f" · {v['causa']}" if v["causa"] else "") for k, v in r["componentes"].items()]
    print("\n".join(lineas))
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n".join(lineas) + "\n")
    return r["codigo"]


if __name__ == "__main__":
    sys.exit(main())
