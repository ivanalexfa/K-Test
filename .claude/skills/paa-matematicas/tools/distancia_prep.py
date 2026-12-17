"""distancia_prep.py <R> <carpeta prueba> <salida.md>: para cada ítem, su enunciado y opciones frente a los enunciados de todas las fuentes de su patrón y del oficial de su posición."""
import json,sys,os
R,d,out=sys.argv[1:4]; S=os.path.dirname(os.path.abspath(__file__))
B={p['id']:p for p in json.load(open(R+'/Matematicas/investigacion/banco-patrones.json',encoding='utf-8'))['patrones']}
T={i['id']:i for i in json.load(open(R+'/Matematicas/skill/referencia/corpus_oficial.json',encoding='utf-8'))['items']}
for k in ('azul','violeta','amarilla','verde'): T.update({i['id']:i for i in json.load(open(f'{S}/al_mat/{k}.json',encoding='utf-8'))})
I=json.load(open(d+'/items.json',encoding='utf-8'))
def txt(i):
    x=T.get(i,{}); t=x.get('t') or ('(sin enunciado; cadena: '+' → '.join(x.get('cadena') or [])+')')
    return f"{t} | opciones: {x.get('opts')} | clave {x.get('key')}"
L=[]
for it in I:
    p=B[it['patron']]; fu=list(dict.fromkeys([it['origen']]+p['fuentes']+[f"P{it['n']}"]))
    L+=[f"## Ítem {it['n']} (patrón {p['id']}: {p['nombre']}; variación declarada: {it.get('variacion')})",'',f"**Nuestro:** {it['t']} | opciones: {it.get('opts')} | clave {it['key']}",'','**Fuentes:**']
    L+=[f"- {f}{' (origen)' if f==it['origen'] else ''}{' (oficial de la misma posición)' if f==f'P'+str(it['n']) else ''}: {txt(f)}" for f in fu]
    L.append('')
open(out,'w',encoding='utf-8').write('\n'.join(L)); print(out,len(I))
