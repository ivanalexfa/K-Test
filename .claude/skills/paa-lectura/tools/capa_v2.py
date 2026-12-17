#!/usr/bin/env python3
"""capa_v2.py: chequeos de la capa v2 en Lectura, con la misma vara para el oficial y para la nuestra.

  python capa_v2.py <carpeta de la prueba> [--oficial ../referencia/lec_oficial.json] [--md salida.md]

Oficial: referencia/lec_oficial.json (transcripción de la Parte 1 de la prueba de práctica) y, para la
dispersión, la columna «N.º de datos» de Lectura/investigacion/lectura-proceso-anexo-items.md (1, 2+ o global).
Nuestra: items.json (proceso.datos.numero) y los textos de fuentes/.

Chequeos (el oficial es el techo; el umbral es su valor):
 1. Pistas: clave = única opción más larga (palabras, sin ítems de una palabra); clave con más palabras
    del enunciado que cada distractor; absolutos solo en distractores.
 2. Dispersión: datos que hay que reunir (1, 2, global o 3+), comparada como distribución.
 3. Independencia: la clave de un ítem aparece (3 palabras de contenido seguidas) en el enunciado de otro.
 4. Orden de dificultad: datos por posición dentro de cada lectura (Spearman) y promedio por mitad.
 5. Carga de tiempo: palabras de las lecturas + enunciados + opciones y tiempo modelado; umbral = oficial (sin 1,1).
"""
import sys, os, re, json
from collections import Counter
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ABS = re.compile(r'\b(siempre|nunca|jamás|solo|sólo|solamente|todo|todos|todas|únicamente|imposible|necesario|ningún|ninguno|ninguna|por completo)\b', re.I)
STOP = set('el la los las un una unos unas de del al a en y e o u que se su sus por para con sin es son era fue no lo le les como más muy ya este esta estos estas ese esa cual cuál mejor lectura línea líneas verso versos autor texto palabra según qué'.split())

def toks(x): return re.findall(r'\w+', x.lower())
def cont(x): return {t for t in toks(x) if t not in STOP and len(t) > 2 and not t.isdigit()}

def spearman(xs, ys):
    def rk(v):
        s = sorted(range(len(v)), key=lambda i: v[i]); R = [0] * len(v); i = 0
        while i < len(s):
            j = i
            while j + 1 < len(s) and v[s[j + 1]] == v[s[i]]: j += 1
            for t in range(i, j + 1): R[s[t]] = (i + j) / 2
            i = j + 1
        return R
    a, b = rk(xs), rk(ys); n = len(a)
    if n < 3: return 0.0
    ma, mb = sum(a) / n, sum(b) / n
    num = sum((a[i] - ma) * (b[i] - mb) for i in range(n))
    den = (sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** .5
    return num / den if den else 0.0

def datos_oficial():
    """1, 2 (2+) o 3 (global) por ítem, desde el anexo (primeras 45 filas: la prueba de práctica)."""
    out = {}
    for ln in open(os.path.join(ROOT, 'Lectura', 'investigacion', 'lectura-proceso-anexo-items.md'), encoding='utf-8'):
        m = re.match(r'\| (\d+) \|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|', ln)
        if not m: continue
        n = int(m[1])
        if n in out: break
        d = m[5].strip()
        out[n] = 3 if d.startswith('global') else 2 if d.startswith('2') or d.startswith('1-2') else 1
    return out

def cargar_oficial(p):
    D = json.load(open(p, encoding='utf-8'))
    textos = {l['id']: ' '.join(l['parrafos']) for l in D['lecturas']}
    dat = datos_oficial()
    items = [dict(n=i['n'], lect=i['lectura'].split('+')[0], cat=i['cat'], stem=i['stem'], opts=i['opts'], key=i['key'], datos=dat.get(i['n'])) for i in D['items']]
    return textos, items

def cargar_nuestra(d):
    E = json.load(open(os.path.join(d, 'examen.json'), encoding='utf-8'))
    I = json.load(open(os.path.join(d, 'items.json'), encoding='utf-8')); I = I if isinstance(I, list) else I['items']
    textos = {}
    for l in E['lecturas']:
        t = open(os.path.join(d, l['archivo']), encoding='utf-8').read()
        textos[l['id']] = t
    items = []
    for i in I:
        n = (i.get('proceso') or {}).get('datos', {}).get('numero')
        lect = i['lect']
        if lect.startswith('L5'): lect = 'L5A'
        items.append(dict(n=i['n'], lect=lect, cat=i['cat'], stem=i['stem'], opts=i['opts'], key=i['key'], datos=min(3, n) if n else None))
    return textos, items

def medir(textos, items):
    R = dict(n=len(items), larga=0, n_larga=0, lex=0, abs_dist=0, abs_key=0, det=[])
    for it in items:
        k = 'ABCD'.index(it['key']); O = it['opts']; W = [len(toks(o)) for o in O]
        if max(W) > 1:
            R['n_larga'] += 1
            if all(W[k] > W[i] for i in range(4) if i != k): R['larga'] += 1; R['det'].append(f"{it['n']} larga")
        st = cont(it['stem']); ov = [len(cont(o) & st) for o in O]
        if ov[k] > 0 and all(ov[k] > ov[i] for i in range(4) if i != k): R['lex'] += 1; R['det'].append(f"{it['n']} léxica")
        ab = [bool(ABS.search(o)) for o in O]
        if ab[k]: R['abs_key'] += 1
        elif any(ab): R['abs_dist'] += 1
    R['datos'] = dict(sorted(Counter(it['datos'] for it in items if it['datos']).items()))
    # 3. independencia
    def grams(t): t = [x for x in toks(t) if x not in STOP]; return {tuple(t[i:i + 3]) for i in range(len(t) - 2)}
    pares = []
    for a in items:
        ga = grams(a['opts']['ABCD'.index(a['key'])])
        for b in items:
            if b is a or b['lect'] != a['lect']: continue
            if ga & grams(b['stem']): pares.append((a['n'], b['n']))
    R['indep'] = pares
    # 4. orden: datos por posición dentro de cada lectura
    rho, mit = [], []
    for L in dict.fromkeys(it['lect'] for it in items):
        xs = [it for it in items if it['lect'] == L and it['datos']]
        if len(xs) >= 3:
            rho.append(spearman(list(range(len(xs))), [it['datos'] for it in xs]))
            h = len(xs) // 2
            mit.append((sum(i['datos'] for i in xs[:h]) / h, sum(i['datos'] for i in xs[h:]) / (len(xs) - h)))
    R['rho'] = round(sum(rho) / len(rho), 2)
    R['mitades'] = (round(sum(a for a, _ in mit) / len(mit), 2), round(sum(b for _, b in mit) / len(mit), 2))
    # 5. tiempo
    R['pal_text'] = sum(len(toks(re.sub(r'^\s*\d+\s', '', t, flags=re.M))) for t in textos.values())
    R['pal_items'] = sum(len(toks(it['stem'])) + sum(len(toks(o)) for o in it['opts']) for it in items)
    # modelo de tiempo simétrico (análisis complementario, 16/12/2026): lecturas a 150 ppm (0,4 s/palabra),
    # enunciados y opciones a 200 ppm (0,3 s/palabra), decisión 5 / 8 / 11 s según datos (1 / 2 / 3+ o global)
    R['t_total'] = round(0.4 * R['pal_text'] + 0.3 * R['pal_items'] + sum({1: 5, 2: 8, 3: 11}.get(it['datos'] or 1, 5) for it in items))
    return R

def tabla(O, N):
    L = ['| Chequeo | Medida | Oficial (techo) | Nuestra | ¿Pasa? |', '|---|---|---|---|---|']
    def f(c, m, o, n, ok): L.append(f'| {c} | {m} | {o} | {n} | {"sí" if ok else "NO"} |')
    f('1. Pistas', 'clave = única opción más larga', f"{O['larga']}/{O['n_larga']}", f"{N['larga']}/{N['n_larga']}", N['larga'] / N['n_larga'] <= O['larga'] / O['n_larga'] + 1e-9)
    f('1. Pistas', 'clave con más palabras del enunciado que cada distractor', f"{O['lex']}/{O['n']}", f"{N['lex']}/{N['n']}", N['lex'] <= O['lex'])
    f('1. Pistas', 'absolutos solo en distractores (ítems)', f"{O['abs_dist']} (en clave {O['abs_key']})", f"{N['abs_dist']} (en clave {N['abs_key']})", N['abs_dist'] - N['abs_key'] <= O['abs_dist'] - O['abs_key'])
    n1o, n1n = O['datos'].get(1, 0), N['datos'].get(1, 0)
    f('2. Dispersión', 'datos que hay que reunir (1 / 2 / global o 3+)', O['datos'], N['datos'], n1n <= n1o)
    f('3. Independencia', 'clave de un ítem en el enunciado de otro', f"{len(O['indep'])} {O['indep'] or ''}", f"{len(N['indep'])} {N['indep'] or ''}", len(N['indep']) <= len(O['indep']))
    f('4. Orden', 'datos por posición dentro de la lectura: Spearman medio; media 1.ª / 2.ª mitad', f"{O['rho']}; {O['mitades']}", f"{N['rho']}; {N['mitades']}", N['rho'] >= O['rho'])
    f('5. Tiempo', 'palabras de las lecturas', O['pal_text'], N['pal_text'], N['pal_text'] <= O['pal_text'])
    f('5. Tiempo', 'palabras de enunciados y opciones', O['pal_items'], N['pal_items'], N['pal_items'] <= O['pal_items'])
    f('5. Tiempo', 'tiempo modelado (s): lecturas 0,4 s/pal + ítems 0,3 s/pal + decisión 5/8/11 s', O['t_total'], N['t_total'], N['t_total'] <= O['t_total'])
    return '\n'.join(L)

if __name__ == '__main__':
    op = os.path.join(HERE, '..', 'referencia', 'lec_oficial.json')
    if '--oficial' in sys.argv: op = sys.argv[sys.argv.index('--oficial') + 1]
    tn, ni = cargar_nuestra(sys.argv[1]); to, oi = cargar_oficial(op)
    N, O = medir(tn, ni), medir(to, oi)
    t = tabla(O, N)
    print(t); print('\nNuestra:', ', '.join(N['det']) or '—'); print('Oficial:', ', '.join(O['det']) or '—')
    print('Fallos:', t.count('| NO |'))
    if '--md' in sys.argv: open(sys.argv[sys.argv.index('--md') + 1], 'w', encoding='utf-8').write(t + '\n')
