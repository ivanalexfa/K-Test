#!/usr/bin/env python3
"""check_proceso.py <proyecto>: juez de proceso calibrado con la prueba oficial (SKILL sección 11; lectura-proceso.md 10.5).
Lee la ficha `proceso` de cada ítem y compara con los umbrales oficiales. Sale con 1 si hay FALLAS.
El estado de cada distractor lo declara quien escribe; un agente juez que no escribió los ítems lo revisa con el texto."""
import sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collections import Counter
from paa_common import *

# Orden oficial de los tipos (prueba de práctica, Parte 1), ítem por ítem
ORDEN = ('Vocab Vocab Vocab Ideas AII AII Evid Lit AII Ideas Ideas '      # 1-11
         'Vocab Vocab Vocab Vocab Ideas AII Evid '                           # 12-18
         'Ideas Vocab Vocab Ideas Cuant Cuant AII '                          # 19-25
         'Lit Vocab Lit Vocab Ideas Evid Lit '                               # 26-32
         'Vocab Vocab AII Evid Ideas Ideas Ideas AII Vocab Vocab AII AII AII').split()  # 33-45
BLOQUES = [(1, 11), (12, 18), (19, 25), (26, 32), (33, 45)]
PREF = {'Vocab': 'V', 'Ideas': 'X', 'AII': 'N', 'Evid': 'E', 'Cuant': 'Q', 'Lit': 'L'}
CODIGOS = set('V-frec V-otra V-casi V-vec V-ref V-aje X-par X-sec X-acto X-lit X-jui X-atr X-mun '
              'N-lit N-ela N-esp N-ext N-acep N-dis N-una E-par E-tema E-cons E-pal '
              'Q-par Q-inv Q-uni Q-suma Q-conv Q-cat L-vec L-sen L-gen L-comp'.split())
LIGADO = {'V-frec', 'V-otra', 'V-casi', 'V-vec'}
ESTADOS = {'sostenido', 'no sostenido', 'contradicho'}
SW = set('el la los las un una unos unas de del al a en y o que se su sus con por para es no lo le les como más muy ya era fue ser'.split())
UMBRAL = {'fuerte_sostenido': 38, 'sin_sostenido': 2, 'xmun': 1, 'limitador': 2, 'vfrec': 3}


def palabras(s): return [w.lower() for w in re.findall(r"[\wáéíóúüñÁÉÍÓÚÜÑ]+", s)]


def main(d):
    P = Proyecto(d)
    items = P.items
    fails = 0
    def bad(n, m):
        nonlocal fails; fails += 1; print(f'  FALLA {n}:', m)
    def aviso(n, m): print(f'  AVISO {n}:', m)

    textos = {r['id']: ' '.join(P.paras(r)) for r in P.lect}
    todo = ' '.join(textos.values()).lower()
    notas = ' '.join((r.get('nota') or {}).get('nota', '') for r in P.lect).lower()

    # --- orden de tipos ---
    # Desvíos del plano oficial decididos por Soham, declarados en examen.json («plano_desvios»: {"41": "Evid"}).
    # Solo se aceptan pares inferencia + evidencia: el ítem anterior tiene que ser de análisis (AII).
    desv = {int(k): v for k, v in (P.ex.get('plano_desvios') or {}).items()}
    if len(items) == 45:
        for it in items:
            n = it['n']; c = it['cat']
            if c == ORDEN[n - 1]: continue
            if desv.get(n) == c == 'Evid' and items[n - 2]['cat'] == 'AII':
                aviso(n, f'Evid en lugar de {ORDEN[n-1]}: desvío declarado (par con el {n-1})'); continue
            a, b = next(x for x in BLOQUES if x[0] <= n <= x[1])
            vec = [ORDEN[k - 1] for k in (n - 1, n + 1) if a <= k <= b]
            if c in vec: aviso(n, f'{c} desplazado una posición (oficial {ORDEN[n-1]})')
            else: bad(n, f'tipo {c}; el oficial en esta posición es {ORDEN[n-1]} (sección 1.1)')

    fuerte_sost = sin_sost = xmun = limit = vfrec = 0
    sin_ficha = []
    for it in items:
        n, cat, key = it['n'], it['cat'], it['key']
        pr = it.get('proceso')
        if not pr: sin_ficha.append(n); continue
        ds = pr.get('distractores') or {}
        otras = [l for l in 'ABCD' if l != key]
        if sorted(ds) != otras: bad(n, f'distractores codificados {sorted(ds)}; deben ser {otras}'); continue
        est = {}
        for l in otras:
            x = ds[l]
            cod, e = x.get('codigo'), x.get('estado')
            if cod not in CODIGOS: bad(n, f'{l}: código inválido {cod!r}')
            elif cod[0] != PREF[cat] and not ({cod[0], PREF[cat]} <= {'X', 'N'}): aviso(n, f'{l}: código {cod} de otra categoría ({cat})')
            if e not in ESTADOS: bad(n, f'{l}: estado inválido {e!r}')
            if not x.get('atrae_porque') or not x.get('falla_porque'): bad(n, f'{l}: faltan atrae_porque / falla_porque')
            est[l] = e
            if cod == 'X-mun': xmun += 1
            if cod == 'V-frec': vfrec += 1
        f = pr.get('fuerte')
        if f not in otras: bad(n, f'fuerte {f!r} no es un distractor')
        elif est.get(f) == 'sostenido': fuerte_sost += 1
        if 'sostenido' not in est.values(): sin_sost += 1; aviso(n, 'ningún distractor sostenido')
        if cat == 'Vocab' and not any(ds[l].get('codigo') in LIGADO and est[l] == 'sostenido' for l in otras):
            bad(n, 'vocabulario sin distractor ligado sostenido (regla 1)')
        if cat == 'Evid' and not any(ds[l].get('codigo') == 'E-par' for l in otras):
            bad(n, 'evidencia sin E-par (regla 4)')
        cl = pr.get('clave') or {}
        if (cl.get('limitador') or 'ninguno') != 'ninguno': limit += 1
        kt = it['opts']['ABCD'.index(key)]
        kt = kt['t'] if isinstance(kt, dict) else kt
        kw = palabras(kt)
        if cat not in ('Vocab', 'Evid'):
            for i in range(len(kw) - 3):
                g = ' '.join(kw[i:i + 4])
                if g in ' '.join(palabras(todo)): bad(n, f'la clave copia 4 palabras del texto: “{g}”'); break
        if notas and len(kw) >= 3 and ' '.join(kw[:3]) in ' '.join(palabras(notas)):
            bad(n, 'la clave copia la nota al pie (regla 2)')
        st = set(palabras(it['stem'])) - SW
        resto = set()
        for l in otras:
            o = it['opts']['ABCD'.index(l)]; resto |= set(palabras(o['t'] if isinstance(o, dict) else o))
        excl = {w for w in (set(kw) - SW) & st if w not in resto and len(w) > 3}
        if excl and cat not in ('Vocab', 'Evid'): aviso(n, f'la clave comparte en exclusiva con el enunciado: {sorted(excl)}')

    if sin_ficha: bad('-', f'ítems sin ficha de proceso: {sin_ficha}')
    tot = len(items)
    print(f'Proceso (oficial → umbral): fuerte sostenido {fuerte_sost}/{tot} (38 → ≥{UMBRAL["fuerte_sostenido"]}) · '
          f'sin sostenido {sin_sost} (1-2 → ≤{UMBRAL["sin_sostenido"]}) · X-mun {xmun} (1 → ≥1) · '
          f'clave con limitador {limit} (2 → ≥2) · V-frec {vfrec} (≥3)')
    if tot == 45:
        if fuerte_sost < UMBRAL['fuerte_sostenido']: bad('-', f'fuerte sostenido {fuerte_sost} < 38')
        if sin_sost > UMBRAL['sin_sostenido']: bad('-', f'ítems sin distractor sostenido {sin_sost} > 2')
        if xmun < 1: bad('-', 'ningún X-mun (regla 5)')
        if limit < 2: bad('-', f'claves con limitador respaldado {limit} < 2 (regla 5)')
        if vfrec < 3: bad('-', f'V-frec en {vfrec} ítems < 3')
    print('FALLAS', fails)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    if len(sys.argv) != 2: die(__doc__)
    main(sys.argv[1])
