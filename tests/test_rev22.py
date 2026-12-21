"""Pruebas unitarias nuevas; sin fuentes vivas."""
import sys, tempfile, datetime as dt, pathlib, urllib.parse
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from motor.calendario_ny import poscierre, habil
import verificar_servido as V
import actualizar_cotizaciones as C
n=0

def ck(c,s):
    global n
    assert c,s
    n+=1;print('ok',s)
ck(poscierre(dt.datetime(2026,7,6,17,29)) is None,'DST antes de cierre')
ck(poscierre(dt.datetime(2026,7,6,17,30))==dt.date(2026,7,6),'DST después de cierre')
ck(poscierre(dt.datetime(2026,12,15,18,29)) is None,'invierno NY antes de cierre')
ck(poscierre(dt.datetime(2026,12,15,18,30))==dt.date(2026,12,15),'invierno NY después de cierre')
ck(not habil(dt.date(2026,7,3)) and not habil(dt.date(2026,11,26)) and not habil(dt.date(2026,4,3)),'feriados propios NY')
ck(habil(dt.date(2026,7,9)),'feriado argentino no bloquea NY')
ck(C.acciones({'A':{dt.date(2099,1,1):1}}, {},dt.date(2026,12,16))[0] is None,'sin rueda futura')
with tempfile.TemporaryDirectory() as d:
    p=pathlib.Path(d);(p/'index.html').write_text('index');(p/'vendor').mkdir();(p/'vendor'/'a.js').write_text('script')
    def leer(u):return (p/urllib.parse.urlparse(u).path.lstrip('/')).read_bytes()
    ck(not V.comparar('http://local',p,leer),'todos los archivos publicados coinciden')
    ck(any('vendor/a.js' in x for x in V.comparar('http://local',p,lambda u:b'otro' if 'vendor' in u else b'index')),'detecta divergencia en subcarpeta')
    ck(bool(V.comparar('http://local',p/'falta',leer)),'carpeta ausente no aprueba')
print(f'{n} pasaron, 0 fallaron')
