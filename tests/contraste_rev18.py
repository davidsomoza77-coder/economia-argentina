"""Contraste independiente NumPy del ejemplo EPH 2T2026. Requiere numpy y Node."""
import json, subprocess, pathlib, numpy as np
R=pathlib.Path(__file__).resolve().parent.parent
s=subprocess.run(['node',str(R/'tests/test_rev18.js')],capture_output=True,text=True,check=True).stdout
r=json.loads(next(l.removeprefix('REAL EPH ') for l in s.splitlines() if l.startswith('REAL EPH ')))
a={k:np.array(v) for k,v in json.loads((R/'microdatos/eph_2026T2.json').read_text()).items()}
edu=np.array([0,3,7,9.5,12,14,17,0,0,0]);m=(a['ed']>=18)&(a['ed']<=65)&(a['es']==1)&(a['y']>0)&(a['wi']>0)&np.isin(a['ne'],[1,2,3,4,5,6,7])&np.isin(a['sx'],[1,2]);t=a['ed'][m]
X=np.column_stack([np.ones(m.sum()),t,t*t/100,edu[a['ne'][m]],a['sx'][m]==2]);Y=np.log(a['y'][m]);w=a['wi'][m];b=np.linalg.lstsq(X*np.sqrt(w[:,None]),Y*np.sqrt(w),rcond=None)[0]
d=float(np.max(np.abs(b-np.array([z['b'] for z in r['coef']]))));assert m.sum()==r['n'] and d<1e-9,(m.sum(),r['n'],d)
print('N:',m.sum(),'coeficientes:',b.tolist(),'diferencia máxima:',d)
print('1 pasaron, 0 fallaron')
