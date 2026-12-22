"""v33 · laboratorio EPH automático (herramientas/eph_laboratorio.py) con trimestres artificiales.

Arma un repositorio mínimo con el 1T2026 artificial, publica en un índice simulado del INDEC los ZIP del 2T y el 3T
y comprueba que el orquestador los incorpora solo, sin tocar lo ya publicado; que una segunda corrida no hace
nada; y que si el candidato alterara un trimestre publicado, el repositorio queda exactamente como estaba.
Solo se reemplaza la descarga del INDEC."""
import io, json, os, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from unittest.mock import patch
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "herramientas")); sys.path.insert(0, str(ROOT / "pruebas_metodos")); sys.path.insert(0, str(ROOT))
import eph_sintetica as SIN  # noqa: E402
import eph_laboratorio as LAB  # noqa: E402
import promover_eph_candidato as PROM  # noqa: E402
import reconstruir  # noqa: E402

res = []
def T(n, ok, d=""):
    res.append(bool(ok)); print(("  ok    " if ok else "  FALLA ") + n + ("" if ok else " → " + str(d)[:300]), flush=True)

def huellas(d):
    return {p.relative_to(d).as_posix(): p.read_bytes() for p in sorted(d.rglob("*")) if p.is_file()}

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp); repo, raw = tmp / "repo", tmp / "raw"
    for d in (repo, raw, repo / "microdatos"):
        d.mkdir(parents=True, exist_ok=True)
    for f in LAB.PROCESADORES:
        shutil.copyfile(ROOT / f, repo / f)
    descargas = {}
    for i in (1, 2, 3):
        data = SIN.quarter(i)
        if i == 1:
            (raw / "individual_2026T1.txt").write_bytes(data)
        z = io.BytesIO()
        with zipfile.ZipFile(z, "w") as zf:
            zf.writestr("individual.txt", data)
        descargas[f"https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/EPH_usu_{i}_Trim_2026_txt.zip"] = z.getvalue()
    env = dict(os.environ, ECOARG_EPH=str(raw), ECOARG_OUT=str(repo), EPH_POB_QUARTERS='["2026T1"]', PYTHONPATH=str(repo))
    proc = ROOT / "herramientas" / "procesar_pobreza_actualizable.py"
    for args in ([repo / "procesar_eph.py"], [repo / "eph_panel.py", "2026T1"], [proc, raw, repo]):
        subprocess.run([sys.executable, "-B", *map(str, args)], check=True, env=env, capture_output=True)
    for name in PROM.FIXED:
        (repo / name).write_bytes(b"[]")
    with patch.object(reconstruir, "DATOS_PUBLICADOS", sorted(PROM.FIXED | PROM.AGGREGATES)):
        reconstruir.escribir_manifiesto_datos(str(repo))
        antes = huellas(repo)
        indice = "".join(f'<a href="{u}">TXT</a>' for u in descargas); descargas[SIN.INDEX] = indice.encode()
        # canastas artificiales ya contrastadas (en la corrida real las baja y contrasta canastas_eph)
        series = {k: {r: {f"2026-{m:02d}": v + 100 * m + int(r) for m in (4, 5, 6, 7, 8, 9)} for r in SIN.IDS[k]} for k, v in (("CBA", 200000), ("CBT", 500000))}
        cf = tmp / "canastas.json"; cf.write_text(json.dumps({"fixture": True, "fuente": SIN.SOURCE, "ids": SIN.IDS, "series": series, "contraste": {"aprobado": True}}))
        with patch.dict(os.environ, EPH_CANASTAS_ARCHIVO=str(cf), EPH_CANASTAS_SHA256=SIN.sha(cf.read_bytes())):
            r = LAB.actualizar(repo, tmp / "t1", fetch=descargas.__getitem__, indice=indice)
            despues = huellas(repo)
            man = PROM.read_js(repo / PROM.MANIFEST, "ECO_MANIF")
            q = sorted({m.split("_")[1][:6] for m in man["archivos"] if m.startswith("microdatos/eph_")})
            T("los trimestres nuevos del índice oficial se incorporan solos: 2T y 3T de 2026 con personas, hogares y agregados",
              r["estado"] == "incorporados" and r["trimestres"] == ["2026T2", "2026T3"] and q == ["2026T1", "2026T2", "2026T3"]
              and all((repo / f"microdatos/{k}_{t}.js").exists() for k in ("eph", "hog") for t in ("2026T2", "2026T3")), [r.get("estado"), r.get("trimestres"), q])
            T("lo ya publicado no cambia: el 1T2026 y los procesadores quedan idénticos",
              all(despues[f] == b for f, b in antes.items() if f.startswith("microdatos/") or f in LAB.PROCESADORES), "")
            serie = PROM.read_js(repo / "eph_series.js", "EPH_SERIES")
            T("los agregados del laboratorio llegan al 3T2026 y conservan el 1T2026",
              "2026T3" in json.dumps(serie) and "2026T1" in json.dumps(serie), "")
            r2 = LAB.actualizar(repo, tmp / "t2", fetch=descargas.__getitem__, indice=indice)
            T("una segunda corrida sin trimestres nuevos no cambia nada", r2["estado"] == "sin trimestres nuevos" and huellas(repo) == despues, r2)
            # si el candidato alterara un trimestre publicado, se rechaza y el repositorio queda como estaba
            (repo / "microdatos/eph_2026T2.js").write_bytes(b"window.EPH_Q=window.EPH_Q||{};")
            reconstruir.escribir_manifiesto_datos(str(repo)); alterado = huellas(repo)
            descargas2 = dict(descargas); descargas2["https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/EPH_usu_4_Trim_2026_txt.zip"] = descargas[
                "https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/EPH_usu_3_Trim_2026_txt.zip"]
            try:
                LAB.actualizar(repo, tmp / "t3", fetch=descargas2.__getitem__, indice=indice + '<a href="https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/EPH_usu_4_Trim_2026_txt.zip">TXT</a>')
                T("con la base publicada alterada, el orquestador se niega y no cambia nada", False, "no falló")
            except Exception as e:  # noqa: BLE001
                T("con la base publicada alterada, el orquestador se niega y no cambia nada", huellas(repo) == alterado, str(e)[:200])

print(f"{sum(res)} pasaron, {len(res) - sum(res)} fallaron")
sys.exit(0 if all(res) else 1)
