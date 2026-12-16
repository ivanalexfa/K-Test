#!/usr/bin/env python3
"""check_fuente.py <proyecto> <fuente_gutenberg.txt>... : verifica que los enunciados de cada segmento, unidos, aparezcan
literalmente en alguna fuente (se normalizan solo espacios, saltos de línea, '--'->'—', y se quitan llamadas de nota [n])."""
import sys, json, re, os
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass
def norm(s): return ' '.join(re.sub(r'\[\d+\]','',s.replace('--','—')).split())
d=sys.argv[1]
def rd(f):
    with open(f,encoding='utf-8') as fh: return fh.read()
srcs=[norm(rd(f)) for f in sys.argv[2:]]
E=json.loads(rd(os.path.join(d,'examen.json')))
ok=True
os.makedirs(os.path.join(d,'fuentes'),exist_ok=True)
for s in E['segmentos']:
    paras=[[]]
    for e in s['enunciados']:
        if e.startswith('¶'): paras.append([]); e=e[1:]
        paras[-1].append(e)
    for i,p in enumerate(paras):
        t=norm(' '.join(p))
        if not any(t in x for x in srcs):
            ok=False; print('FALLA', s['id'], 'párrafo', i+1)
            # localizar divergencia
            for x in srcs:
                k=x.find(t[:40])
                if k>=0:
                    for j,(a,b) in enumerate(zip(t,x[k:])):
                        if a!=b: print('   difiere en:', repr(t[max(0,j-30):j+30]), '\n   fuente   :', repr(x[k+max(0,j-30):k+j+30])); break
    with open(os.path.join(d,'fuentes',s['archivo']),'w',encoding='utf-8',newline='\n') as fh: fh.write('\n\n'.join(' '.join(p) for p in paras)+'\n')
    print(s['id'], 'palabras', sum(len(e.replace('¶','').split()) for e in s['enunciados']), 'enunciados', len(s['enunciados']))
print('OK fuentes' if ok else 'HAY FALLAS')
