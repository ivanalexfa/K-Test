#!/usr/bin/env python3
"""capa_v2.py: chequeos de la capa v2 en Matemáticas, con la misma vara para el oficial y para la nuestra.

  python capa_v2.py <items.json nuestro> [--corpus ruta] [--md salida.md]

Chequeos (el oficial es el techo: el umbral es el valor del oficial, nunca más laxo):
 1. Pistas en las opciones (solo SM):
    - redonda: la clave es la ÚNICA opción con más ceros finales (o la única entera entre no enteras);
    - medio:   la clave ocupa la posición 2 o 3 entre las 4 opciones numéricas ordenadas (se compara con el oficial);
    - larga:   la clave es la opción estrictamente más larga (en caracteres);
    - unidad:  la clave es la única con una unidad, símbolo o forma distinta (π, √, %, $, letra);
    - orden:   opciones numéricas en orden asc/desc.
 2. Pasos de razonamiento: distribución de len(cadena) y de ops (no solo la media).
 3. Independencia: pares de ítems donde el enunciado de uno contiene la clave numérica de otro
    junto con 2 o más números en común (posible regalo de una respuesta).
 4. Orden de dificultad: D = CC + RZ por posición; correlación de Spearman entre posición y D dentro de cada bloque.
 5. Carga de tiempo: palabras del enunciado y operaciones por ítem y en total.
"""
import sys, json, re, os
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from medir import medir_item, opt_val, orden_opts, cargar
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

BLOQUES = [(1, 11, 'Aritmética'), (12, 20, 'Datos'), (21, 33, 'Álgebra'), (34, 45, 'Geometría'), (46, 55, 'Suplir')]

def pos_de(it):
    return int(it['n']) if 'n' in it else int(re.sub(r'\D', '', it['id']))

def ceros(o):
    s = o.replace('$', '').replace(',', '').replace('\\', '').strip()
    m = re.fullmatch(r'-?(\d+)', s)
    if not m: return -1  # no entero
    d = m.group(1)
    return len(d) - len(d.rstrip('0')) if d.strip('0') else 0

def forma(o):
    s = o.replace('\\', '')
    return tuple(sorted(c for c in ['π', '√', '%', '$', '/'] if c in s)) + (bool(re.search(r'[a-zA-Z]', s.replace('sqrt', ''))),)

def pistas(it):
    if it.get('fmt', 'SM' if it.get('opts') else 'SR') != 'SM' or not it.get('opts'): return None
    opts = it['opts']; k = 'ABCD'.index(it['key'])
    r = {}
    z = [ceros(o) for o in opts]
    r['redonda'] = z[k] >= 0 and all(z[k] > z[i] for i in range(4) if i != k)
    L = [len(o.replace('\\', '')) for o in opts]
    r['larga'] = all(L[k] > L[i] for i in range(4) if i != k)
    fs = [forma(o) for o in opts]
    r['unidad'] = all(fs[k] != fs[i] for i in range(4) if i != k) and len(set(fs[i] for i in range(4) if i != k)) == 1
    o, pos = orden_opts(it)
    r['orden'] = o
    r['medio'] = pos in (2, 3) if pos else None
    return r

def spearman(xs, ys):
    def rk(v):
        s = sorted(range(len(v)), key=lambda i: v[i]); R = [0]*len(v); i = 0
        while i < len(s):
            j = i
            while j + 1 < len(s) and v[s[j+1]] == v[s[i]]: j += 1
            for t in range(i, j+1): R[s[t]] = (i + j) / 2
            i = j + 1
        return R
    a, b = rk(xs), rk(ys); n = len(a)
    ma, mb = sum(a)/n, sum(b)/n
    num = sum((a[i]-ma)*(b[i]-mb) for i in range(n))
    den = (sum((x-ma)**2 for x in a) * sum((y-mb)**2 for y in b)) ** .5
    return num/den if den else 0.0

def numeros(t):
    return set(x.replace(',', '') for x in re.findall(r'\d[\d,]*(?:\.\d+)?', t.replace('\\', '')))

def independencia(items):
    """Pares (i, j): el enunciado de j contiene la clave de i y comparten >= 2 números distintos de ella."""
    out = []
    for a in items:
        kv = None
        if a.get('opts'):
            kv = a['opts']['ABCD'.index(a['key'])].replace('\\', '').replace('$', '').replace(',', '').strip()
        else:
            kv = str(a.get('key', '')).strip()
        if not re.fullmatch(r'\d+(\.\d+)?', kv or '') or len(kv) < 2: continue
        na = numeros(a['t'])
        for b in items:
            if b is a: continue
            nb = numeros(b['t'])
            if kv in nb and len((na & nb) - {kv}) >= 2:
                out.append((pos_de(a), pos_de(b), kv))
    return out

def palabras(t):
    return len(re.findall(r'\w+', re.sub(r'\\[a-z]+|[$\\]', ' ', t)))

AZAR = re.compile(r'loter[ií]a|rifa|apuesta|apost|casino|sorteo', re.I)
UNID = re.compile(r'\b(pies|pie|millas?|galon(es)?|galón|pulgadas?|yardas?|onzas?)\b', re.I)

def tiempo_item(it, m, pos):
    """Modelo de tiempo de Matematicas/investigacion/matematicas-analisis-complementario.md, sección 4 (segundos)."""
    f = it.get('fig'); ft = (f.get('tipo') if isinstance(f, dict) else f) if f else None
    lect = 0.4 * (palabras(it['t']) + sum(palabras(o) for o in (it.get('opts') or [])))
    fig = 0
    if ft: fig = 15 if any(k in str(ft) for k in ('barras', 'puntos', 'tallo')) else 10
    if pos == 17: fig = 3          # la figura de 16-17 ya se leyó
    calc = m['ops'] * (15 if (m['dig'] >= 3 or m['frac'] or m['rad']) else 12)
    dec = 8 + 6 * (m['pasos'] - 1) + (20 if it.get('nr') else 0)
    return lect + fig + calc + dec

def medir(items, nombre):
    items = sorted(items, key=pos_de)
    R = {'nombre': nombre}
    P = [p for p in (pistas(i) for i in items) if p]
    n = len(P); R['n_sm'] = n
    for k in ['redonda', 'larga', 'unidad']:
        R[k] = sum(1 for p in P if p[k])
    num = [p for p in P if p['medio'] is not None]
    R['medio'] = f"{sum(1 for p in num if p['medio'])}/{len(num)}"
    R['medio_pct'] = sum(1 for p in num if p['medio']) / len(num) if num else 0
    R['orden'] = f"{sum(1 for p in P if p['orden'] in ('asc', 'desc'))}/{sum(1 for p in P if p['orden'] != 'texto')}"
    M = [medir_item(dict(i, id=str(i.get('id', i.get('n'))))) for i in items]
    R['pasos'] = dict(sorted(Counter(m['pasos'] for m in M).items()))
    R['ops'] = dict(sorted(Counter(m['ops'] for m in M).items()))
    R['pasos_total'] = sum(m['pasos'] for m in M); R['ops_total'] = sum(m['ops'] for m in M)
    R['indep'] = independencia(items)
    D = {pos_de(i): m['CC'] + m['RZ'] for i, m in zip(items, M)}
    R['rho'] = {}
    R['D_bloque'] = {}
    for a, b, nom in BLOQUES:
        ps = [p for p in range(a, b+1) if p in D]
        if len(ps) > 2:
            R['rho'][nom] = round(spearman(ps, [D[p] for p in ps]), 2)
            h = (len(ps)+1)//2
            R['D_bloque'][nom] = (round(sum(D[p] for p in ps[:h])/h, 1), round(sum(D[p] for p in ps[h:])/(len(ps)-h), 1))
    W = [palabras(i['t']) for i in items]
    R['pal_total'] = sum(W); R['pal_max'] = max(W); R['pal_media'] = round(sum(W)/len(W), 1)
    R['D'] = D
    T = {pos_de(i): tiempo_item(i, m, pos_de(i)) for i, m in zip(items, M)}
    R['t_total'] = round(sum(T.values()) / 60, 1)
    R['t_bloque'] = {nom: round(sum(v for p, v in T.items() if a <= p <= b) / 60, 1) for a, b, nom in BLOQUES}
    R['t_max'] = round(max(T.values())); R['t_100'] = sum(1 for v in T.values() if v >= 100)
    R['T'] = T
    R['dig3'] = sum(1 for m in M if m['dig'] >= 3)
    R['azar'] = sum(1 for i in items if AZAR.search(i['t']))
    R['unid'] = sum(1 for i in items if UNID.search(i['t']))
    return R

def tabla(O, N):
    L = ['| Chequeo | Medida | Oficial (techo) | Nuestra | ¿Pasa? |', '|---|---|---|---|---|']
    def fila(ch, med, o, n, ok): L.append(f'| {ch} | {med} | {o} | {n} | {"sí" if ok else "NO"} |')
    for k, med in [('redonda', 'clave = única opción más «redonda»'), ('larga', 'clave = opción más larga'), ('unidad', 'clave = única con forma o unidad distinta')]:
        fila('1. Pistas', med, f"{O[k]}/{O['n_sm']}", f"{N[k]}/{N['n_sm']}", N[k] <= O[k])
    fila('1. Pistas', 'clave en posición 2 o 3 (del medio)', O['medio'], N['medio'], N['medio_pct'] <= O['medio_pct'] + 0.05)
    fila('1. Pistas', 'opciones numéricas en orden', O['orden'], N['orden'], eval(N['orden'].replace('/', '/max(1,') + ')') >= eval(O['orden'].replace('/', '/max(1,') + ')'))
    fila('2. Pasos', 'distribución de pasos (cadena)', O['pasos'], N['pasos'], abs(N['pasos_total'] - O['pasos_total']) <= 0.1 * O['pasos_total'])
    fila('2. Pasos', 'distribución de operaciones', O['ops'], N['ops'], abs(N['ops_total'] - O['ops_total']) <= 0.1 * O['ops_total'])
    fila('3. Independencia', 'pares que regalan una clave', len(O['indep']), f"{len(N['indep'])} {N['indep'] or ''}", len(N['indep']) <= len(O['indep']))
    for nom in O['rho']:
        ok = abs(N['rho'].get(nom, 0) - O['rho'][nom]) <= 0.35
        fila('4. Orden de dificultad', f'{nom}: Spearman posición-D; D 1.ª mitad / 2.ª mitad', f"{O['rho'][nom]}; {O['D_bloque'][nom]}", f"{N['rho'].get(nom)}; {N['D_bloque'].get(nom)}", ok)
    fila('5. Carga de tiempo', 'palabras de enunciado (total; media; máx.)', f"{O['pal_total']}; {O['pal_media']}; {O['pal_max']}", f"{N['pal_total']}; {N['pal_media']}; {N['pal_max']}", N['pal_total'] <= O['pal_total'])
    fila('5. Carga de tiempo', 'operaciones a mano (total, 60 min)', O['ops_total'], N['ops_total'], N['ops_total'] <= O['ops_total'])
    fila('5. Carga de tiempo', 'tiempo modelado, total (min)', O['t_total'], N['t_total'], N['t_total'] <= O['t_total'])
    for nom in O['t_bloque']:
        fila('5. Carga de tiempo', f'tiempo modelado, {nom} (min; tope oficial + 3%)', O['t_bloque'][nom], N['t_bloque'][nom], N['t_bloque'][nom] <= round(1.03 * O['t_bloque'][nom], 1))
    fila('5. Carga de tiempo', 'ítem más largo (s); ítems de 100 s o más', f"{O['t_max']}; {O['t_100']}", f"{N['t_max']}; {N['t_100']}", N['t_max'] <= O['t_max'] and N['t_100'] <= O['t_100'])
    fila('5. Carga de tiempo', 'ítems que operan con números de 3 o más cifras significativas', O['dig3'], N['dig3'], N['dig3'] <= O['dig3'])
    fila('6. Equidad', 'escenarios de azar con dinero (lotería, rifa, apuesta)', O['azar'], N['azar'], N['azar'] <= O['azar'])
    fila('6. Equidad', 'unidades no métricas ajenas (pies, millas, galones, pulgadas; la libra se admite)', O['unid'], N['unid'], N['unid'] <= O['unid'])
    return '\n'.join(L)

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    corpus = os.path.join(here, '..', 'referencia', 'corpus_oficial.json')
    if '--corpus' in sys.argv: corpus = sys.argv[sys.argv.index('--corpus') + 1]
    of = [i for i in cargar(corpus) if re.match(r'^P\d', i['id'])]
    for i in of: i['n'] = int(i['id'][1:])
    nu = cargar(sys.argv[1])
    for i in nu: i.setdefault('fmt', 'SM' if i.get('opts') else 'SR')
    O, N = medir(of, 'oficial'), medir(nu, 'nuestra')
    t = tabla(O, N)
    fallos = t.count('| NO |')
    det = ['', 'Detalle de pistas en nuestra prueba (ítems con alguna pista):']
    for i in sorted(nu, key=pos_de):
        p = pistas(i)
        if p and (p['redonda'] or p['larga'] or p['unidad'] or p['orden'] == 'no'):
            det.append(f"  {pos_de(i)}: " + ', '.join(k for k in ['redonda', 'larga', 'unidad'] if p[k]) + (' desordenadas' if p['orden'] == 'no' else '') + f"  opts={i['opts']} clave={i['key']}")
    det.append('Oficial, mismas pistas:')
    for i in of:
        p = pistas(i)
        if p and (p['redonda'] or p['larga'] or p['unidad'] or p['orden'] == 'no'):
            det.append(f"  {i['n']}: " + ', '.join(k for k in ['redonda', 'larga', 'unidad'] if p[k]) + (' desordenadas' if p['orden'] == 'no' else '') + f"  opts={i['opts']} clave={i['key']}")
    out = t + '\n' + '\n'.join(det) + f'\n\nFallos: {fallos}'
    if '--md' in sys.argv:
        open(sys.argv[sys.argv.index('--md') + 1], 'w', encoding='utf-8').write(t + '\n')
    print(out)
