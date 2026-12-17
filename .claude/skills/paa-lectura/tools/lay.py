#!/usr/bin/env python3
"""lay.py <proyecto>: maqueta (Liberation Serif 10 pt, 232.5 pt, corte greedy) y escribe lines.json y alumno.txt."""
import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from paa_common import *

def main(d):
    P = Proyecto(d)
    F = font('LiberationSerif-Regular.ttf')
    L, starts = {}, {}
    for r in P.lect:
        L[r['id']], starts[r['id']] = layout(P, r)
        if r['tipo'] == 'poema':
            for v in L[r['id']]:
                if v and F.text_length(v, 10) > COL_W: print(f"AVISO: verso más ancho que la columna: {v[:40]}…")
    with open(P.lines_path(), 'w', encoding='utf-8', newline='\n') as fh: json.dump(L, fh, ensure_ascii=False, indent=1)
    off = P.offsets(L)
    A = [DESCARGO_TEXTOS, DESCARGO_MARCA, '']
    def texto(r):
        marked, _ = marca_nota(P, r, L[r['id']], off[r['id']])
        n = off[r['id']] - 1
        for i, l in enumerate(marked):
            if not l.strip(): A.append(''); continue
            n += 1
            num = f'({n})' if n % 5 == 0 else ''
            A.append(f"{num:>5}  {'    ' if i in starts[r['id']] else ''}{l}")
    for g in P.grupos():
        a, b = P.rango(g)
        if A: A.append('')
        A += [encabezado(g, a, b), '']
        for k, r in enumerate(g):
            if r['tipo'] in ('doble_A', 'doble_B'): A.append('Lectura ' + ('A' if r['tipo'] == 'doble_A' else 'B'))
            if r.get('intro'): A += [r['intro'], '']
            texto(r)
            if r.get('nota'): A += ['', '¹ ' + r['nota']['nota']]
            if r.get('grafica'):
                gr = r['grafica']
                A += ['', 'Gráfica: ' + gr['titulo']] + [f"  - {e}: {v} {gr['unidad']}" for e, v in gr['barras']] + ['  ' + gr['fuente']]
            A += ['', fuente_text(r)]
            if k < len(g) - 1: A.append('')
        if P.items:
            for x in P.items_de(g):
                A += ['', f"{x['n']}. {x['stem']}"] + [f'   {Lt}) {o}' for Lt, o in zip('ABCD', x['opts'])]
    with open(P.path('alumno.txt'), 'w', encoding='utf-8', newline='\n') as fh: fh.write('\n'.join(A) + '\n')
    print(f"lay: {len(P.lect)} lecturas, " + ', '.join(f"{k}={sum(1 for l in v if l.strip())}" for k, v in L.items()) + ' líneas -> lines.json, alumno.txt')

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
