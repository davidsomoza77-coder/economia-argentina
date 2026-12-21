"""Contrastes independientes de la Rev.19: máxima verosimilitud, programación lineal y MCO ponderado.
Si se pasa un archivo, lee la salida JSON de test_rev19.js; de lo contrario vuelve a ejecutar esa suite.
"""
import json, subprocess, pathlib, numpy as np, sys
from scipy.optimize import minimize, linprog
from scipy.special import expit, log_ndtr, ndtr
R=pathlib.Path(__file__).resolve().parent.parent
text=pathlib.Path(sys.argv[1]).read_text() if len(sys.argv)>1 else subprocess.run(['node',str(R/'tests/test_rev19.js')],capture_output=True,text=True,check=True).stdout
res={l.split(' ',2)[1]:json.loads(l.split(' ',2)[2]) for l in text.splitlines() if l.startswith('CONTRASTE ')}
ed={1:3,2:7,3:9.5,4:12,5:14,6:17,7:0}
def sample(k,y):
 a={k:np.array(v) for k,v in json.loads((R/f'microdatos/eph_{k}.json').read_text()).items()}
 w=a['wi'] if y=='logIngreso' else a['w'];m=(a['ed']>=18)&(a['ed']<=65)&(w>0)&np.isin(a['ne'],list(ed))&np.isin(a['sx'],[1,2]);
 if y=='logIngreso':m&=(a['es']==1)&(a['y']>0)
 elif y=='desocupado':m&=np.isin(a['es'],[1,2])
 else:m&=np.isin(a['es'],[1,2,3])
 age=a['ed'][m];X=np.column_stack([np.ones(m.sum()),age,age**2/100,[ed[v] for v in a['ne'][m]],a['sx'][m]==2]);Y=np.log(a['y'][m]) if y=='logIngreso' else (a['es'][m]==2 if y=='desocupado' else a['es'][m]!=3).astype(float)
 return X,Y,w[m],a['rg'][m]
passed=0
for met,y in [('logit','desocupado'),('probit','activo')]:
 X,Y,w,_=sample('2026T2',y);w=w/w.sum();sgn=2*Y-1;sc=np.maximum(1,np.sqrt((X**2*w[:,None]).sum(0)));Z=X/sc
 def obj(b):
  z=sgn*(Z@b)
  if met=='logit':return np.dot(w,np.logaddexp(0,-z)), -Z.T@(w*sgn*expit(-z))
  l=log_ndtr(z);return -np.dot(w,l),-Z.T@(w*sgn*np.exp(-z*z/2-np.log(2*np.pi)/2-l))
 o=minimize(obj,np.zeros(X.shape[1]),method='BFGS',jac=True,options={'gtol':1e-11,'maxiter':1000});b=o.x/sc;r=res[met];bjs=np.array([c['b'] for c in r['coeficientes']]);diff=float(abs(b-bjs).max());assert len(Y)==r['n'] and diff<2e-5,(met,diff,o.message);print(met,'N',len(Y),'máxima diferencia coeficientes',diff,flush=True);passed+=1
 # contrast discrete female effect against the independently optimized model
 F=expit if met=='logit' else ndtr;z=X@b-X[:,4]*b[4];ame=float(100*np.dot(w,F(z+b[4])-F(z)));assert abs(ame-r['coeficientes'][4]['efectoMarginal'])<1e-4;print(met,'efecto discreto mujer pp',ame,flush=True);passed+=1
X,Y,w,_=sample('2026T2','logIngreso');w=w/w.sum()
for tau in [.25,.5,.75]:
 # Dual de la regresión cuantil ponderada. Cota óptima de la pérdida de check.
 o=linprog(-Y,A_eq=X.T,b_eq=np.zeros(X.shape[1]),bounds=list(zip((tau-1)*w,tau*w)),method='highs');assert o.success,o.message
 r=res['q'+str(tau)];bjs=np.array([c['b'] for c in r['coeficientes']]);e=Y-X@bjs;loss=float(np.dot(w,np.maximum(tau*e,(tau-1)*e)));opt=-o.fun;gap=(loss-opt)/opt;assert len(Y)==r['n'] and abs(gap)<1e-4,(tau,loss,opt,gap);print('cuantil',tau,'pérdida IRLS',loss,'óptima LP',opt,'brecha relativa',gap,flush=True);passed+=1
parts=[]
for k in ['2025T4','2026T1','2026T2']:
 X,Y,w,rg=sample(k,'logIngreso');X=np.column_stack([X,X[:,3]*X[:,4],*[rg==v for v in [40,41,42,43,44]],np.full(len(Y),k=='2026T1'),np.full(len(Y),k=='2026T2')]);parts.append((X,Y,w))
X,Y,w=(np.concatenate([p[i] for p in parts],axis=0) for i in range(3));b=np.linalg.lstsq(X*np.sqrt(w[:,None]),Y*np.sqrt(w),rcond=None)[0];r=res['fe'];diff=float(abs(b-np.array([c['b'] for c in r['coeficientes']])).max());assert len(Y)==r['n'] and diff<1e-9;print('efectos fijos e interacción N',len(Y),'máxima diferencia coeficientes',diff,flush=True);passed+=1
print(f'{passed} pasaron, 0 fallaron')
