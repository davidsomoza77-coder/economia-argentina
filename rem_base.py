"""v33 · Escenario base del REM a partir de la última encuesta publicada por el BCRA.

Lee la hoja «Base de Datos Completa» del archivo histórico del REM (el mismo que ya se descarga para las series
rem24 y remn12) y arma lo que usan el simulador de políticas, Empresas y Finanzas: inflación mensual esperada del
mes de la encuesta y el siguiente (y el tercero, si la encuesta lo trae: v78, auditoría técnica 08), inflación a 12 meses, y TAMAR y tipo de cambio al cierre del trimestre de la
encuesta y cuatro trimestres después. Todo con la mediana. Si algo no está, falla: el release conserva la base
anterior en lugar de inventar una."""
import io
import math

HOJA = "Base de Datos Completa"
IPC = "Precios minoristas (IPC nivel general; INDEC)"
TAMAR = "Tasa de interés (TAMAR)"
TC = "Tipo de cambio nominal"
MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]


class FormatoREM(ValueError):
    pass


def _mi(fecha):
    return fecha.year * 12 + fecha.month - 1


def _iso(t):
    return f"{t // 12}-{t % 12 + 1:02d}"


def desde_planilla(contenido: bytes) -> dict:
    import pandas as pd
    try:
        d = pd.read_excel(io.BytesIO(contenido), sheet_name=HOJA, header=1)
    except Exception as e:  # noqa: BLE001
        raise FormatoREM(f"no se pudo leer la hoja «{HOJA}»: {e}")
    falta = {"Fecha de pronóstico", "Variable", "Referencia", "Período", "Mediana"} - set(d.columns)
    if falta:
        raise FormatoREM(f"faltan columnas en «{HOJA}»: {sorted(falta)}")
    d = d[pd.to_datetime(d["Fecha de pronóstico"], errors="coerce").notna()].copy()
    d["Fecha de pronóstico"] = pd.to_datetime(d["Fecha de pronóstico"])
    if d.empty:
        raise FormatoREM("la planilla no tiene encuestas")
    u = d["Fecha de pronóstico"].max(); x = d[d["Fecha de pronóstico"] == u]
    s = _mi(u)                       # mes de la encuesta
    q0 = s - s % 3                   # primer mes del trimestre de la encuesta (trimestre 0 del simulador)
    q0fin = q0 + 2

    def mensual(variable, ref):
        y = x[(x["Variable"] == variable) & (x["Referencia"] == ref)]
        out = {}
        for p, v in zip(y["Período"], y["Mediana"]):
            p = pd.to_datetime(p, errors="coerce")
            if p is not pd.NaT and p is not None and not pd.isna(p) and v is not None and math.isfinite(float(v)):
                out[_mi(p)] = float(v)
        return out

    def anual(variable, prefijo, periodo=None, anio=None):
        y = x[(x["Variable"] == variable) & (x["Referencia"].astype(str).str.startswith(prefijo))]
        for ref, p, v in zip(y["Referencia"], y["Período"], y["Mediana"]):
            if periodo and str(p).strip().lower() == periodo and math.isfinite(float(v)):
                return float(v)
            if anio and str(ref).strip().endswith(f"dic-{anio % 100:02d}") and math.isfinite(float(v)):
                return float(v)
        return None

    ipc = mensual(IPC, "var. % mensual")
    if s not in ipc or s + 1 not in ipc:
        raise FormatoREM(f"la encuesta de {_iso(s)} no trae la inflación mensual esperada de {_iso(s)} y {_iso(s + 1)}")
    e12 = anual(IPC, "var. % i.a.", periodo="próx. 12 meses")
    if e12 is None:
        raise FormatoREM("la encuesta no trae la inflación esperada a 12 meses")

    def par(variable, ref_mensual, prefijo):
        m = mensual(variable, ref_mensual)
        ini = next((m[t] for t in range(q0fin, q0fin + 3) if t in m), None)  # cierre del trimestre 0 (o el mes siguiente disponible)
        # cuatro trimestres después: si el trimestre 0 es el cuarto, el cierre del año siguiente; si no, a 12 meses
        fin = anual(variable, prefijo, anio=q0fin // 12 + 1) if q0fin % 12 == 11 else anual(variable, prefijo, periodo="próx. 12 meses")
        if ini is None or fin is None:
            raise FormatoREM(f"la encuesta no trae {variable} para el cierre del trimestre y cuatro trimestres después")
        return [ini, fin]

    base = {"encuesta": _iso(s), "etiqueta": f"{MESES[s % 12]} {s // 12}", "fecha": u.date().isoformat(), "fuente": "REM del BCRA (mediana)",
            "trimestre0": _iso(q0), "m": [ipc[s], ipc[s + 1]] + ([ipc[s + 2]] if s + 2 in ipc else []), "e12": e12, "tamar": par(TAMAR, "TNA; %", "TNA; %"), "tc": par(TC, "$/USD", "$/USD")}
    for k in ("m", "tamar", "tc"):
        if not all(isinstance(v, float) and math.isfinite(v) for v in base[k]):
            raise FormatoREM(f"valor no numérico en {k}")
    return base


if __name__ == "__main__":
    import json, sys
    print(json.dumps(desde_planilla(open(sys.argv[1], "rb").read()), ensure_ascii=False, indent=1))
