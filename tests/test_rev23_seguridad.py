"""HTTP real loopback, sin proveedores externos ni token persistido."""
import sys, threading, urllib.request, urllib.error
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'motor'))
from servicio import arrancar
S,srv=arrancar(0,cache=False)
t=threading.Thread(target=srv.serve_forever,daemon=True);t.start()
base=f'http://127.0.0.1:{S.puerto}'; auth={'Authorization':'Bearer '+S.token}; n=0

def req(path,headers=None,method='GET',data=None):
    try: r=urllib.request.urlopen(urllib.request.Request(base+path,headers=headers or {},method=method,data=data),timeout=5)
    except urllib.error.HTTPError as e:r=e
    with r:return r.status,r.headers,r.read()
def check(name,val):
    global n
    assert val,name
    n+=1;print('ok',name,flush=True)
try:
    a,h,_=req('/v1/capacidades');check('capacidades públicas',a==200);check('no-store y nosniff',h['Cache-Control']=='no-store' and h['X-Content-Type-Options']=='nosniff')
    check('capacidades autenticadas',req('/v1/capacidades',auth)[0]==200)
    check('token obligatorio',req('/v1/trabajos/0000000000000000')[0]==401)
    check('token falso',req('/v1/trabajos/0000000000000000',{'Authorization':'Bearer falso'})[0]==401)
    check('origen ajeno rechazado',req('/v1/capacidades',{'Origin':'https://evil.invalid'})[0]==403)
    check('Host ajeno rechazado',req('/v1/capacidades',{'Host':'evil.invalid'})[0]==403)
    check('JSON inválido',req('/v1/trabajos',{**auth,'Content-Type':'application/json'},'POST',b'{')[0]==400)
    check('tipo de contenido inválido',req('/v1/trabajos',auth,'POST',b'{}')[0]==415)
    check('preflight de origen ajeno',req('/v1/capacidades',{'Origin':'https://evil.invalid'},'OPTIONS')[0]==403)
    print(f'{n} pasaron, 0 fallaron')
finally:srv.shutdown();srv.server_close()
