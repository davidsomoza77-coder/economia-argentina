"""Compara cálculo JS puro con sumas independientes de bases compactas. No certifica originales INDEC."""
from pathlib import Path
import json,subprocess,math
r=Path(__file__).resolve().parent.parent
files=sorted((r/'microdatos').glob('eph_*.js'))
code="""const fs=require('fs'),vm=require('vm');let c={ECO:{}};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync('core7.js','utf8'),c);for(let f of process.argv.slice(1)){vm.runInContext(fs.readFileSync(f,'utf8'),c);let q=f.match(/eph_(\\d{4}T\\d)/)[1];console.log(JSON.stringify([q,c.ECO.ephTasas14(c.EPH_Q[q])]))}"""
vals=dict(json.loads(s) for s in subprocess.check_output(['node','-e',code,*map(str,files)],cwd=r,text=True).splitlines());out=[];ok=0
for f in files:
 q=f.stem[4:];d=json.loads(f.read_text().split('=',2)[2].rstrip().rstrip(';'));rows=list(zip(d['ed'],d['es'],d['w']));valid=[(e,w) for age,e,w in rows if age>=14 and e in (1,2,3,4) and w>0];P=sum(w for e,w in valid);A=sum(w for e,w in valid if e in (1,2));O=sum(w for e,w in valid if e==1);D=sum(w for e,w in valid if e==2);a=vals[q];good=all(a[k]==v for k,v in dict(P=P,A=A,O=O,D=D,sinEstado=sum(age>=14 and e not in (1,2,3,4) for age,e,w in rows)).items()) and all(math.isclose(a[k],v) for k,v in dict(act=100*A/P,emp=100*O/P,des=100*D/A).items());ok+=good;out.append(dict(q=q,**a));print(q,'OK' if good else 'FAIL',a)
(r/'pruebas_rev24'/'eph_14_contraste.json').write_text(json.dumps(out,indent=2));print(f'{ok} pasaron, {len(files)-ok} fallaron');raise SystemExit(0 if ok==len(files)==9 else 1)
