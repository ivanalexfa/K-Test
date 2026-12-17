import json,sys,os,re,random
R=sys.argv[1]; sys.path.insert(0,R+'/Matematicas/skill/tools'); import medir as M
B=json.load(open(R+'/Matematicas/investigacion/banco-patrones.json',encoding='utf-8'))['patrones']
OF={i['id']:i for i in M.cargar(R+'/Matematicas/skill/referencia/corpus_oficial.json')}
AL={i['id']:i for i in M.cargar(R+'/Matematicas/skill/referencia/corpus_aprendo_libre.json')}
FU={**OF,**AL}; cc={k:M.medir_item(v)['CC'] for k,v in FU.items()}
def fam(i): f=re.sub(r'\d','',i); return {'AM':'P','GE':'G','GP':'G'}.get(f,f)
pat={f:p for p in B for f in p['fuentes']}
PLANO={**{n:('AR','SM') for n in range(1,12)},**{n:('DP','SM') for n in range(12,21)},**{n:('AL','SM') for n in range(21,34)},**{n:('GE','SM') for n in range(34,46)},46:('AR','SR'),47:('AR','SR'),48:('DP','SR'),49:('DP','SR'),50:('AL','SR'),51:('AL','SR'),52:('AL','SR'),53:('GE','SR'),54:('GE','SR'),55:('GE','SR')}
NR={3,4,5,32,33,37,41,54}
random.seed(5); usados=set(); prev=None; nP=0; out=[]
for n in range(1,56):
    a,f=PLANO[n]; P=OF[f'P{n}']; c=cc[f'P{n}']; nr=n in NR
    cands=[]
    for p in B:
        if p['area']!=a: continue
        if p['id'] in usados: continue
        if (p['nr'] is True)!=nr and p['nr']!='mixto': continue
        for s in p['fuentes']:
            if s not in FU: continue
            if f=='SR' and FU[s].get('fmt')!='SR' and 'SR' not in p['fmt']: pass
            if abs(cc[s]-c)>1: continue
            if fam(s)==prev: continue
            if fam(s)=='P' and nP>=18: continue
            sc=(0 if fam(s)!='P' else 3)+(0 if p['confirmado'] else 1)+(0 if p['tema']==P['tema'] else 1)+(0 if FU[s].get('fmt')==f else 1)+random.random()*0.5
            cands.append((sc,p['id'],s))
    cands.sort(); sc,pid,s=cands[0]
    usados.add(pid); prev=fam(s); nP+=fam(s)=='P'
    out.append(dict(n=n,area=a,fmt=f,nr=nr,CC_objetivo=c,tema_oficial=P['tema'],patron=pid,origen=s,familia=fam(s),CC_origen=cc[s],fmt_origen=FU[s].get('fmt'),alternativas=[x[1]+':'+x[2] for x in cands[1:4]]))
json.dump(out,open(sys.argv[2],'w',encoding='utf-8'),ensure_ascii=False,indent=1)
from collections import Counter
print('familias',Counter(o['familia'] for o in out),'patrones distintos',len({o['patron'] for o in out}))
for o in out: print(o['n'],o['area'],o['fmt'],'nr' if o['nr'] else '',o['CC_objetivo'],o['patron'],o['origen'],o['fmt_origen'],[p['nombre'] for p in B if p['id']==o['patron']][0][:60])
