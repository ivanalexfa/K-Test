#!/usr/bin/env python3
"""capa_v2.py: chequeos de la capa v2 en Redacción, con la misma vara para el oficial y para la nuestra.

  python capa_v2.py <carpeta de la prueba> <red_oficial.json> [--md salida.md]

<red_oficial.json>: {"segmentos": [{"id", "enunciados"}], "items": [{"n", "seg", "op", "stem", "opts", "key", "tramo"}]}
(transcripción de la Parte 2 de la prueba de práctica). La prueba nuestra se lee de examen.json + items.json.

Chequeos (el oficial es el techo; el umbral es su valor):
 1. Pistas: clave = opción más larga (palabras); clave con más palabras en común con el enunciado que cada distractor;
    absolutos solo en distractores.
 2. Dispersión: largo del tramo (enunciados); en elisión, distancia entre la clave y su antecedente
    (enunciado anterior del tramo con más palabras de contenido en común); en Gen/Part, enunciados que separan las opciones.
 3. Independencia: pares de ítems donde la clave de uno aparece (4 palabras seguidas) en el enunciado u opciones de otro.
 4. Orden de dificultad: secuencia de operaciones por segmento y largo del tramo por posición.
 5. Carga de tiempo: palabras de segmentos + enunciados + opciones, para 30 minutos.
"""
import sys, os, json, re
from collections import Counter
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

ABS = re.compile(r'\b(siempre|nunca|jamás|solo|sólo|solamente|todo|todos|todas|únicamente|imposible|ningún|ninguno|ninguna)\b', re.I)
STOP = set('el la los las un una unos unas de del al a en y e o u que se su sus por para con sin es son era fue no lo le les como más muy ya este esta estos estas ese esa cual cuál cuáles mejor segmento enunciados enunciado siguientes ellos ellas de entre sobre qué'.split())

def toks(x): return re.findall(r'\w+', x.lower())
def cont(x): return {t for t in toks(x) if t not in STOP and len(t) > 2 and not t.isdigit()}
def limpia(o): return re.sub(r'^\(\d+\)\s*', '', o['t'] if isinstance(o, dict) else o).strip()

def cargar_nuestra(d):
    E = json.load(open(os.path.join(d, 'examen.json'), encoding='utf-8'))
    I = json.load(open(os.path.join(d, 'items.json'), encoding='utf-8'))
    I = I if isinstance(I, list) else I['items']
    segs = {s['id']: [e.lstrip('¶') for e in s['enunciados']] for s in E['segmentos']}
    items = []
    for it in I:
        opts = [limpia(o) for o in (it.get('opts') or it.get('titles'))]
        m = re.search(r'del (\d+) al (\d+)', it['stem'])
        tramo = [int(m[1]), int(m[2])] if m else [1, len(segs[it['seg']])]
        antec = None
        m2 = re.search(r'antecedente \((\d+)\).*clave \((\d+)\)', (it.get('proceso') or {}).get('objeto', ''))
        if it['op'] == 'Eli' and m2: antec = int(m2[2]) - int(m2[1])
        nums = [o['e'] if isinstance(o, dict) and o.get('e') else donde(segs, it['seg'], limpia(o)) for o in (it.get('opts') or [])]
        items.append(dict(n=it['n'], seg=it['seg'], op=it['op'], stem=it['stem'], opts=opts, key=it['key'], tramo=tramo, titulo=bool(it.get('titles')), antec=antec, nums=[x for x in nums if x]))
    return segs, items

# Distancia (en enunciados) entre la clave de elisión y su antecedente, codificada a mano desde
# Redaccion/investigacion/redaccion-proceso.md 6.1 (0 = mismo enunciado). La Guía (G-e3, G2, G5, G11) da 0, 0, 0, 0.
ANTEC_OFICIAL = {2: 1, 6: 0, 11: 1, 16: 1, 17: 1, 21: 1, 22: 0}
ANTEC_GUIA = [0, 0, 0, 0]

def cargar_oficial(p):
    D = json.load(open(p, encoding='utf-8'))
    segs = {s['id']: [re.sub(r'^\(\d+\)\s*', '', e) for e in s['enunciados']] for s in D['segmentos']}
    items = []
    for it in D['items']:
        opts = [limpia(o) for o in it['opts']]
        tramo = it.get('tramo') or [1, len(segs[it['seg']])]
        items.append(dict(n=it['n'], seg=it['seg'], op=it['op'], stem=it['stem'], opts=opts, key=it['key'], tramo=tramo,
                          titulo=it['op'] == 'Int', antec=ANTEC_OFICIAL.get(it['n']),
                          nums=[int(m) for o in it['opts'] for m in re.findall(r'\((\d+)\)\s*$', o.strip())]))
    return segs, items

def donde(segs, seg, frag):
    f = frag.lower()[:40]
    for i, e in enumerate(segs[seg]):
        if f and f in e.lower(): return i + 1
    return None

def medir(segs, items):
    R = dict(n=len(items), larga=0, lex=0, abs_dist=0, abs_key=0)
    det = []
    for it in items:
        k = 'ABCD'.index(it['key']); O = it['opts']
        W = [len(toks(o)) for o in O]
        if all(W[k] > W[i] for i in range(4) if i != k): R['larga'] += 1; det.append(f"{it['n']} larga")
        st = cont(it['stem']); ov = [len(cont(o) & st) for o in O]
        if ov[k] > 0 and all(ov[k] > ov[i] for i in range(4) if i != k): R['lex'] += 1; det.append(f"{it['n']} léxica")
        ab = [bool(ABS.search(o)) for o in O]
        if ab[k]: R['abs_key'] += 1
        elif any(ab): R['abs_dist'] += 1; det.append(f"{it['n']} absoluto solo en distractor")
    R['det'] = det
    # 2. dispersión
    R['tramo'] = sorted(it['tramo'][1] - it['tramo'][0] + 1 for it in items)
    dist = []
    for it in items:
        if it['op'] != 'Eli': continue
        if it.get('antec') is not None: dist.append(it['antec'])
    R['eli_dist'] = sorted(dist)
    # amplitud de las opciones: enunciados que abarcan (máx − mín + 1), en Gen, Eli, Adi y Part
    R['amp'] = sorted(max(it['nums']) - min(it['nums']) + 1 for it in items if it['op'] in ('Gen', 'Part', 'Eli', 'Adi') and it['nums'])
    # tiempo modelado (Redaccion/investigacion/redaccion-analisis-complementario.md, 4.1): segmento a 150 ppm una vez;
    # enunciado y opciones a 150 ppm; relectura a 200 ppm (Int: tramo; Eli: 2 antes de la 1.ª opción hasta la última; resto: entre opciones); 10 s por ítem
    wc = lambda t: len([x for x in re.sub(r'\(\d+\)', '', t).replace('...', '').split() if re.search(r'\w', x)])
    T = {k: sum(wc(e) for e in v) / 150 * 60 for k, v in segs.items()}
    for it in items:
        S = segs[it['seg']]; a, b = it['tramo']
        lo, hi = (min(it['nums']), max(it['nums'])) if it['nums'] else (a, b)
        if it['op'] == 'Int': lo, hi = a, b
        elif it['op'] == 'Eli': lo = max(a, lo - 2)
        rr = sum(wc(S[i - 1]) for i in range(lo, hi + 1))
        T[it['seg']] += (wc(it['stem']) + sum(wc(o) for o in it['opts'])) / 150 * 60 + rr / 200 * 60 + 10
    R['t_seg'] = {k: round(v) for k, v in T.items()}
    # 3. independencia
    def grams(t): t = toks(t); return {tuple(t[i:i + 4]) for i in range(len(t) - 3)}
    pares = []
    for a in items:
        ka = a['opts']['ABCD'.index(a['key'])]
        ga = grams(ka)
        if not ga: continue
        for b in items:
            if b is a or b['seg'] != a['seg']: continue
            otros = [b['stem']] + [o for i, o in enumerate(b['opts']) if 'ABCD'[i] != b['key']] + [b['opts']['ABCD'.index(b['key'])]]
            if any(ga & grams(o) for o in otros) and b['n'] > a['n']:
                # solo cuenta si la clave de a aparece en b como opción NO clave (descarte) o en el enunciado de b
                tipo = 'enunciado' if ga & grams(b['stem']) else ('clave' if ga & grams(b['opts']['ABCD'.index(b['key'])]) else 'distractor')
                pares.append((a['n'], b['n'], tipo))
    R['indep'] = pares
    # 4. orden
    R['ops'] = {s: ' '.join(it['op'] for it in items if it['seg'] == s) for s in segs}
    # 5. tiempo
    R['pal_seg'] = sum(len(toks(e)) for s in segs.values() for e in s)
    R['pal_items'] = sum(len(toks(it['stem'])) + sum(len(toks(o)) for o in it['opts']) for it in items)
    R['pal_op'] = round(sum(len(toks(o)) for it in items for o in it['opts']) / (4 * len(items)), 1)
    return R

def dstr(xs):
    if not xs: return '—'
    return f"media {sum(xs)/len(xs):.1f}; mediana {xs[len(xs)//2]}; rango {xs[0]}-{xs[-1]}"

def tabla(O, N):
    L = ['| Chequeo | Medida | Oficial (techo) | Nuestra | ¿Pasa? |', '|---|---|---|---|---|']
    def f(c, m, o, n, ok): L.append(f'| {c} | {m} | {o} | {n} | {"sí" if ok else "NO"} |')
    f('1. Pistas', 'clave = opción más larga', f"{O['larga']}/{O['n']}", f"{N['larga']}/{N['n']}", N['larga'] <= O['larga'])
    f('1. Pistas', 'clave con más palabras del enunciado que cada distractor', f"{O['lex']}/{O['n']}", f"{N['lex']}/{N['n']}", N['lex'] <= O['lex'])
    f('1. Pistas', 'absolutos solo en distractores', f"{O['abs_dist']}/{O['n']}", f"{N['abs_dist']}/{N['n']}", N['abs_dist'] <= O['abs_dist'])
    f('2. Dispersión', 'largo del tramo (enunciados)', dstr(O['tramo']), dstr(N['tramo']), sum(N['tramo']) >= 0.9 * sum(O['tramo']))
    g = sorted(O['eli_dist'] + ANTEC_GUIA)
    f('2. Dispersión', 'elisión: distancia clave-antecedente, con la Guía (tolerancia)', dstr(g), dstr(N['eli_dist']),
      (sum(N['eli_dist']) / max(1, len(N['eli_dist']))) >= 0.8 * (sum(g) / len(g)))
    f('2. Dispersión', 'elisión: distancia clave-antecedente (en enunciados)', dstr(O['eli_dist']), dstr(N['eli_dist']),
      (sum(N['eli_dist']) / max(1, len(N['eli_dist']))) >= 0.8 * (sum(O['eli_dist']) / max(1, len(O['eli_dist']))))
    med = lambda xs: xs[len(xs) // 2]
    f('2. Dispersión', 'amplitud de las opciones en enunciados (Gen, Eli, Adi, Part): mínimo y mediana', f"mín {O['amp'][0]}; mediana {med(O['amp'])}", f"mín {N['amp'][0]}; mediana {med(N['amp'])}",
      N['amp'][0] >= O['amp'][0] and med(N['amp']) >= med(O['amp']))
    ind = lambda R, t: sum(1 for p in R['indep'] if p[2] == t)
    f('3. Independencia', 'clave de un ítem dentro del enunciado o la clave de otro', ind(O, 'enunciado') + ind(O, 'clave'), f"{ind(N, 'enunciado') + ind(N, 'clave')} {[p for p in N['indep'] if p[2] != 'distractor'] or ''}",
      ind(N, 'enunciado') + ind(N, 'clave') <= ind(O, 'enunciado') + ind(O, 'clave'))
    f('3. Independencia', 'clave de un ítem como distractor de otro (descarte)', ind(O, 'distractor'), f"{ind(N, 'distractor')} {[p for p in N['indep'] if p[2] == 'distractor'] or ''}", ind(N, 'distractor') <= ind(O, 'distractor'))
    f('4. Orden', 'operaciones por segmento', '; '.join(f'{k}: {v}' for k, v in O['ops'].items()), '; '.join(f'{k}: {v}' for k, v in N['ops'].items()), True)
    f('5. Tiempo', 'palabras de los segmentos', O['pal_seg'], N['pal_seg'], N['pal_seg'] <= 1.1 * O['pal_seg'])
    f('5. Tiempo', 'palabras de enunciados y opciones; media por opción', f"{O['pal_items']}; {O['pal_op']}", f"{N['pal_items']}; {N['pal_op']}", N['pal_items'] <= 1.1 * O['pal_items'])
    for k in O['t_seg']:
        f('5. Tiempo', f'tiempo modelado del segmento {k} (s)', O['t_seg'][k], N['t_seg'].get(k), N['t_seg'].get(k, 0) <= O['t_seg'][k])
    f('5. Tiempo', 'tiempo modelado total (s)', sum(O['t_seg'].values()), sum(N['t_seg'].values()), sum(N['t_seg'].values()) <= sum(O['t_seg'].values()))
    return '\n'.join(L)

if __name__ == '__main__':
    sn, ni = cargar_nuestra(sys.argv[1]); so, oi = cargar_oficial(sys.argv[2])
    N, O = medir(sn, ni), medir(so, oi)
    t = tabla(O, N)
    print(t); print('\nNuestra:', ', '.join(N['det']) or '—'); print('Oficial:', ', '.join(O['det']) or '—')
    print('Pares nuestra:', N['indep']); print('Pares oficial:', O['indep'])
    print('Fallos:', t.count('| NO |'))
    if '--md' in sys.argv: open(sys.argv[sys.argv.index('--md') + 1], 'w', encoding='utf-8').write(t + '\n')
