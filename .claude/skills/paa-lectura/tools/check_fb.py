#!/usr/bin/env python3
"""check_fb.py <proyecto> [--legacy-nombres]: reglas de la retroalimentación (SKILL sección 7). Sale con 1 si hay FALLAS.
--legacy-nombres acepta además los nombres de componente anteriores (ideas principales y secundarias, lenguaje literario,
razonamiento cuantitativo) para comparar con el verificador viejo."""
import sys, os, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paa_common import *

RNG = {'Vocab': (70, 110), 'Ideas': (90, 150), 'AII': (90, 150), 'Evid': (90, 150), 'Cuant': (90, 150), 'Lit': (130, 200)}
CIERRE = re.compile(r'(La respuesta correcta es la|la respuesta correcta es la|La mejor opción es la|la mejor opción es la) \(([A-D])\)')
LIBRES = {'semejante a', 'tal como'}  # términos de la definición de figuras, no citas del texto

def main(d, legacy=False):
    P = Proyecto(d)
    if P.items is None or P.fb is None: die('faltan items.json o feedback.json')
    it, fb = P.items, P.fb
    fails = 0
    def bad(m):
        nonlocal fails; fails += 1; print('  FALLA', m)
    if len(fb) != len(it): bad(f'feedback.json tiene {len(fb)} textos y hay {len(it)} ítems'); fb = fb[:len(it)]
    allsrc = norm(' '.join(' '.join(P.paras(r)) for r in P.lect) + ' ' + ' '.join(P.notas_texto()))
    closings = []
    for x, f in zip(it, fb):
        n, cat, key = x['n'], x['cat'], x['key']
        w = len(f.split()); lo, hi = RNG[cat]
        if cat == 'AII' and re.search(r'específicamente de (los )?tipos? de discurso', f): lo, hi = 130, 200  # SKILL 7.7: tipología
        if not lo <= w <= hi: bad(f'{n}: {w} palabras fuera de {lo}-{hi}')
        if cat == 'Evid':
            if not f.startswith(EVID): bad(f'{n}: no abre con la fórmula de evidencia')
        else:
            pre = 'Este ejercicio es de '
            if not f.startswith(pre): bad(f'{n}: no abre con clasificación (“{pre}…”)')
            else:
                resto = f[len(pre):].lower()
                oks = [NOMBRE_GUIA[cat]] + ([NOMBRE_LEGACY[cat]] if legacy and cat in NOMBRE_LEGACY else [])
                if not any(resto.startswith(o) for o in oks):
                    otros = [c for c, nm in NOMBRE_GUIA.items() if c != cat and c != 'Evid' and resto.startswith(nm)]
                    bad(f'{n}: componente “{f[len(pre):].split(",")[0].split(".")[0]}” no coincide con cat={cat} (“{NOMBRE_GUIA[cat]}”)' + (f'; corresponde a otra categoría ({otros[0]})' if otros else ''))
        m = CIERRE.search(f)
        if not m: bad(f'{n}: sin oración de clave')
        elif m.group(2) != key: bad(f'{n}: la explicación da {m.group(2)}, clave {key}')
        else:
            p = f[:m.start()].split('.')[-1].strip().split(',')[0]; closings.append(p or m.group(1).lower())
        if f.rfind(f'({key})') < len(f) * 0.6: bad(f'{n}: la clave no va al final')
        if 0 <= f.find(f'({key})') < len(f) * 0.5: bad(f'{n}: anticipa la clave ({key}) en la primera mitad')
        for Lt in 'ABCD':
            if Lt != key and f'({Lt})' not in f: bad(f'{n}: no descarta ({Lt})')
        if 'distractor' not in f: bad(f'{n}: no señala el distractor más fuerte (falta “distractor”)')
        for q in re.findall(r'“([^”]+)”', f):
            if len(q.split()) > 1 and norm(q) not in allsrc and q not in x['stem'] and not any(q in o for o in x['opts']) and q not in LIBRES:
                bad(f'{n}: cita no literal “{q}”')
        if re.search(r'\b(usted|ustedes|tú|tu|tus|tu respuesta|truco|la más larga)\b', re.sub(r'“[^”]+”', '', f), re.I): bad(f'{n}: segunda persona o truco')
    if closings:
        c = collections.Counter(closings); top = c.most_common(1)[0][1] / len(closings)
        print('cierres', dict(c), f'{top:.0%}')
        if top > 0.6 and len(closings) >= 5: bad('cierre repetido en más del 60 %')
    Wd = sorted(len(f.split()) for f in fb)
    print('palabras: min', Wd[0], 'max', Wd[-1], 'mediana', Wd[len(Wd) // 2])
    print('FALLAS FEEDBACK', fails)
    return 1 if fails else 0

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if len(a) != 1: sys.exit(__doc__)
    sys.exit(main(a[0], '--legacy-nombres' in sys.argv))
