#!/usr/bin/env python3
"""check_items.py <proyecto>: reglas de forma de los ítems (SKILL secciones 3, 5 y 6). Sale con 1 si hay FALLAS."""
import sys, os, re, itertools
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collections import Counter
from paa_common import *

ABS = re.compile(r'\b(siempre|nunca|jamás|solo|solamente|todo|todos|todas|únicamente|imposible|necesario|ningún|ninguno|ninguna|ningunos|ningunas|por completo)\b', re.I)
SW = {'el','tiene','su','la','los','las','un','una','se','que','de','en','dos','a','no','es','muy','más'}
EV = re.compile(r'(Líneas?|Versos?) (\d+)(?:-(\d+))? \(“(.+?)(?:\.\.\.|…) ?(.+?)”\)', re.I)
RANGO_PALABRAS = {'poema': (80, 150), 'doble': (230, 340), 'narrativo': (450, 650), 'expositivo': (200, 360), 'prosa': (200, 650)}

def rango_texto(r):
    if r['tipo'] == 'poema': return RANGO_PALABRAS['poema']
    if r['tipo'] in ('doble_A', 'doble_B'): return RANGO_PALABRAS['doble']
    g = (r.get('genero') or '').lower()
    if 'narrativ' in g: return RANGO_PALABRAS['narrativo']
    if re.search(r'expositiv|ensayo|argument|científic|divulga', g): return RANGO_PALABRAS['expositivo']
    return RANGO_PALABRAS['prosa']

def main(d):
    P = Proyecto(d)
    if P.items is None: die('falta items.json')
    L = P.lines()
    fails = 0
    def bad(n, m):
        nonlocal fails; fails += 1; print(f'  FALLA {n}:', m)
    def aviso(m): print('  AVISO', m)
    items = P.items

    # --- textos: conteo de palabras por tipo ---
    for r in P.lect:
        w = len(P.texto_palabras(r)); lo, hi = rango_texto(r)
        print(f"texto {r['id']} ({r['tipo']}{', ' + r['genero'] if r.get('genero') else ''}): {w} palabras (rango {lo}-{hi})")
        if not lo <= w <= hi: bad(r['id'], f'texto de {w} palabras fuera de {lo}-{hi}')
        for a in ('autor', 'titulo', 'url', 'fragmento', 'archivo', 'items'):
            if not r.get(a): bad(r['id'], f'examen.json: falta {a}')
        if r.get('nota'):
            _, hit = marca_nota(P, r, L[r['id']], P.offsets(L)[r['id']])
            if hit is None: bad(r['id'], f"nota: la palabra “{r['nota']['palabra']}” no aparece en el texto" + (f" (línea {r['nota']['linea']})" if r['nota'].get('linea') else ''))
    ns = [x['n'] for x in items]
    if ns != list(range(ns[0], ns[0] + len(ns))): bad('-', f'numeración de ítems no consecutiva: {ns}')
    for g in P.grupos():
        a, b = P.rango(g)
        got = [x['n'] for x in P.items_de(g)]
        if got != list(range(a, b + 1)): bad(g[0]['id'], f'el rango {a}-{b} no coincide con los ítems presentes {got}')
    cubiertos = {x['n'] for g in P.grupos() for x in P.items_de(g)}
    for n in ns:
        if n not in cubiertos: bad(n, 'ítem fuera de todo rango de lectura')

    # --- ítems ---
    abs_clave = abs_dis = 0
    for it in items:
        n = it['n']; o = it['opts']
        if it.get('cat') not in CATS: bad(n, f"cat inválida {it.get('cat')!r}"); continue
        if not isinstance(o, list) or len(o) != 4: bad(n, 'opts debe tener 4 opciones'); continue
        if it.get('key') not in tuple('ABCD'): bad(n, 'key inválida'); continue
        ln = P.lines_of(L, it['lect'])
        if ln is None: bad(n, f"lect {it['lect']!r} no existe en examen.json"); continue
        rd = P.by_id.get(it['lect']) or next(g[0] for g in P.grupos() if len(g) == 2 and P.par_id(g[0]) == it['lect'])
        g = next(g for g in P.grupos() if rd in g)
        a0, b0 = P.rango(g)
        if not a0 <= n <= b0: bad(n, f"ítem fuera del rango {a0}-{b0} de su lectura")
        poema = g[0]['tipo'] == 'poema'
        Ls = [W(x) for x in o]; k = 'ABCD'.index(it['key']); cat = it['cat']; st = it['stem'].strip()
        if not 5 <= W(st) <= 28: bad(n, f'enunciado de {W(st)} palabras')
        if cat in ('Vocab', 'Lit') and max(Ls) > 4 and 'compuesto' not in st and 'expresión' not in st: bad(n, 'opciones largas en vocab/lit')
        if max(Ls) - min(Ls) > 3 and cat != 'Evid': bad(n, f'diferencia >3 palabras entre opciones {Ls}')
        if cat != 'Evid' and Ls[k] == max(Ls) and Ls.count(max(Ls)) == 1 and max(Ls) - sorted(Ls)[-2] >= 2: bad(n, 'clave notablemente más larga')
        if 'pregunta' in st.lower(): bad(n, 'usa "pregunta" (se dice "ejercicio")')
        if len(set(o)) < 4: bad(n, 'opciones repetidas')
        if cat != 'Evid':
            pregunta = st.endswith('?')
            if 'NO tiene' not in st:
                if pregunta:
                    # frases sin verbo van sin punto (P37); oraciones completas, con punto (P38): las cuatro igual
                    if len({x.endswith('.') for x in o}) > 1: bad(n, 'puntuación final mixta entre opciones')
                    if any(x[0].islower() for x in o): bad(n, 'opción en minúscula tras pregunta')
                else:
                    if not all(x.endswith('.') for x in o): bad(n, 'opción sin punto con enunciado abierto')
                    if any(x[0].isupper() for x in o): bad(n, 'opción en mayúscula con enunciado abierto')
            if len({x[0].isupper() for x in o}) > 1: bad(n, 'mayúsculas inconsistentes')
            # v7 (11.2.3): la clave puede llevar el limitador que el texto respalda (oficial P16 «solo»);
            # lo que se prohíbe es que los absolutos estén solo en los distractores (atajo A4).
            for k, x in enumerate(o):
                m = ABS.search(x)
                if not m: continue
                if 'ABCD'[k] == it['key']:
                    lim = ((it.get('proceso') or {}).get('clave') or {}).get('limitador') or 'ninguno'
                    if lim == 'ninguno': bad(n, f'absoluto “{m.group(0)}” en la clave sin limitador declarado en la ficha')
                    else: abs_clave += 1
                else: abs_dis += 1
            fw = [x.split()[0].lower() for x in o if x.split()[0].lower() not in SW]
            if len(set(fw)) < len(fw) and cat not in ('Lit',) and max(Ls) > 2: bad(n, 'opciones que empiezan con la misma palabra')
            # paralelismo: en ítems de propósito todas las opciones deben ser infinitivos (o ninguna)
            if 'propósito' in st.lower() and max(Ls) > 2:
                inf = [bool(re.match(r'\w{3,}(ar|er|ir)$', x.split()[0], re.I)) for x in o]
                if 0 < sum(inf) < 4: bad(n, 'no paralelas: mezcla infinitivos y otras formas')
            if any(re.search(r'todas las anteriores|ninguna de las anteriores|\b[A-D] y [A-D]\b', x) for x in o): bad(n, 'opción tipo “todas las anteriores”/combinación')
        for a, frag in it['refs']:
            if not 0 < a < len(ln): bad(n, f'ref: línea {a} fuera de rango (1-{len(ln)-1})')
            elif frag not in ln[a]: bad(n, f'"{frag}" no está en línea {a}: {ln[a]}')
        pal = 'verso' if poema else 'línea'
        m = re.search(r'\((líneas?|versos?) (\d+)(?:-(\d+))?\)', st)
        if m:
            if not m.group(1).startswith(pal): bad(n, f'dice “{m.group(1)}” pero la lectura {"es un poema (verso)" if poema else "es prosa (línea)"}')
            a = int(m.group(2)); b = int(m.group(3) or a)
            q = re.search(r'“(.+?)”', st)
            if not (0 < a <= b < len(ln)): bad(n, f'referencia de enunciado {a}-{b} fuera de rango')
            elif q:
                w = q.group(1).split()
                if w[0].strip('¡!¿') not in ln[a] or w[-1].strip('¡!¿.,;') not in ln[b]: bad(n, f'cita “{q.group(1)[:30]}…” no coincide con {a}-{b}')
        elif re.search(r'“.+?” \(', st): bad(n, 'cita sin referencia de línea/verso')
        if cat == 'Evid':
            spans = []
            for j, op in enumerate(o):
                ms = list(EV.finditer(op))
                resto = EV.sub('', op).strip().lower()
                if not ms or resto not in ('', 'y'): bad(n, 'formato de evidencia: ' + op); continue
                if len(ms) > 1 and g[0]['tipo'] != 'doble_A': bad(n, 'dos tramos solo en lectura doble: ' + op)
                for mm in ms:
                    a = int(mm.group(2)); b = int(mm.group(3) or a)
                    if not (0 < a <= b < len(ln)): bad(n, f'tramo {a}-{b} fuera de rango'); continue
                    if mm.group(4) not in ln[a]: bad(n, f'"{mm.group(4)}" no está en {a}')
                    if mm.group(5) not in ln[b]: bad(n, f'"{mm.group(5)}" no está en {b}: {ln[b]}')
                    spans.append((a, b, j))
            spans.sort()
            for (a1, b1, j1), (a2, b2, j2) in zip(spans, spans[1:]):
                if a2 < b1: bad(n, f'tramos solapados {a1}-{b1} y {a2}-{b2}')
            starts = [min(s[0] for s in spans if s[2] == j) for j in range(4) if any(s[2] == j for s in spans)]
            if starts != sorted(starts): bad(n, 'opciones de evidencia no están en orden ascendente')

    # --- reparto de claves ---
    keys = ''.join(i['key'] for i in items); c = Counter(keys)
    racha = max(len(list(g)) for _, g in itertools.groupby(keys))
    print('claves', keys, dict(sorted(c.items())), 'racha máx', racha)
    if racha > 4: bad('-', f'racha de {racha} claves iguales')
    if len(items) >= 8:
        for Lt in 'ABCD':
            if c[Lt] == 0: bad('-', f'falta la letra {Lt} en las claves')
        if max(c.values()) / len(items) > 0.5: bad('-', 'una letra concentra más de la mitad de las claves')
    elif set(keys) != set('ABCD'): aviso(f'con {len(items)} ítems no están las cuatro letras ({sorted(set("ABCD") - set(keys))} ausentes); no se cuenta como falla')
    multi = [i for i in items if max(W(x) for x in i['opts']) > 1 and i['cat'] != 'Evid']
    uniq = sum(1 for i in multi if (lambda Ls, k: Ls[k] == max(Ls) and Ls.count(max(Ls)) == 1)([W(x) for x in i['opts']], 'ABCD'.index(i['key'])))
    print(f'clave única más larga: {uniq}/{len(multi)} (oficial 9/27=0.33)')
    if len(multi) >= 9 and uniq / len(multi) > 1/3 + 1e-9: bad('-', f'la clave es la única más larga en {uniq}/{len(multi)} ítems (>1/3)')
    elif len(multi) < 9 and uniq / max(1, len(multi)) > 1/3: aviso(f'clave única más larga en {uniq}/{len(multi)} (con <9 ítems solo informativo)')
    print('categorías', dict(Counter(i['cat'] for i in items)))
    print(f'absolutos: en claves {abs_clave}, en distractores {abs_dis}')
    if abs_dis and not abs_clave:
        (bad if len(items) >= 45 else lambda n, m: aviso(m))('-', 'los absolutos aparecen solo en los distractores (atajo A4, SKILL 11.2.3)')
    ks = [x['key'] for x in items]
    vec = [items[k]['n'] for k in range(1, len(ks)) if ks[k] == ks[k - 1]]
    if vec: aviso(f'claves iguales en ítems vecinos: {vec} (se evitan; el oficial tiene rachas, pero el proyecto las evita)')
    print('FALLAS', fails)
    return 1 if fails else 0

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
