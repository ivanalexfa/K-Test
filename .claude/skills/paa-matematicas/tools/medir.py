#!/usr/bin/env python3
"""medir.py: mide por script la carga de cálculo y la forma de ítems de Matemáticas PAA.
Se usa igual para el corpus oficial y para nuestras pruebas, para comparar con la misma vara.

  python medir.py <items.json> [--md salida.md] [--anatomia]

<items.json> es una lista de ítems o un objeto {"items": [...]}, con el formato de
referencia/corpus_oficial.json (campos: id, fmt, area, tema, cap, hab, estr, cadena, ops,
opts, key, dist, nr, fig, t).

Qué mide (sin preguntar a ningún modelo):
  pasos   = número de pasos de la cadena
  ops     = operaciones escritas a mano (+ − × ÷ potencia raíz) en 'ops'
  dig     = máximo de cifras significativas de un número que se opera
  dec/frac/neg/rad/pi = aparecen decimales, fracciones no enteras, negativos, raíces, π
  CC      = carga de cálculo = ops + dec + frac + neg + rad + (dig>=4) + (dig>=6)
  RZ      = exigencia de razonamiento = pasos + 2·nr + (nº de habilidades − 1)
  orden   = opciones numéricas en orden ascendente (asc), descendente (desc) o sin orden (no)
  pos     = rango de la clave entre las opciones numéricas ordenadas (1 = menor, 4 = mayor)
  dist_ok = cada distractor con fórmula reproduce su valor
"""
import sys, json, re, math, os
from fractions import Fraction as F
from collections import Counter, defaultdict
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

TEMAS = {
 'AR.t1': 'Propiedades y operaciones de los números reales', 'AR.t2': 'Razón, proporción y porcentaje',
 'AR.t3': 'Patrones numéricos', 'AR.t4': 'Conceptos simples de teoría de números: divisibilidad, factorización prima, múltiplos, máximo común divisor y mínimo común múltiplo',
 'AL.t1': 'Expresiones algebraicas: simplificación, evaluación, factorización', 'AL.t2': 'Ecuaciones lineales en una variable',
 'AL.t3': 'Inecuaciones lineales en una variable', 'AL.t4': 'Exponentes racionales y radicales', 'AL.t5': 'Polinomios',
 'AL.t6': 'Ecuaciones cuadráticas, racionales y con radicales', 'AL.t7': 'Variación', 'AL.t8': 'Patrones algebraicos',
 'AL.t9': 'Rectas y sus propiedades', 'AL.t10': 'Funciones: dominio, campo de valores, evaluación, gráficas',
 'AL.t11': 'Funciones lineales, cuadráticas y exponenciales', 'AL.t12': 'Operaciones con funciones', 'AL.t13': 'Relaciones de cambio',
 'AL.t14': 'Sistemas de ecuaciones',
 'GE.t1': 'Coordenadas cartesianas', 'GE.t2': 'Transformaciones: traslaciones y reflexiones', 'GE.t3': 'Distancia y punto medio',
 'GE.t4': 'Rectas y ángulos', 'GE.t5': 'Semejanza y congruencia', 'GE.t6': 'Teorema de Pitágoras',
 'GE.t7': 'Triángulos y cuadriláteros: perímetro y área', 'GE.t8': 'Círculos y polígonos', 'GE.t9': 'Volumen y área de superficie de sólidos',
 'DP.t1': 'Medidas de tendencia central: media, mediana y moda', 'DP.t2': 'Medidas de dispersión',
 'DP.t3': 'Interpretación de tablas, gráficas y figuras', 'DP.t4': 'Técnicas de conteo: combinaciones y permutaciones',
 'DP.t5': 'Probabilidad de un evento', 'DP.t6': 'Población y muestra', 'DP.t7': 'Probabilidad condicional'}
CAPS = {
 'AR.c1': 'aplicar los conceptos de contar, agrupar, notación científica y valor posicional',
 'AR.c2': 'efectuar operaciones con números reales e identificar sus propiedades', 'AR.c3': 'hacer estimados',
 'AR.c4': 'aplicar los conceptos de razón, proporción y por cientos', 'AR.c5': 'reconocer representaciones diferentes de un mismo número',
 'AR.c6': 'hallar factores, múltiplos y factorización prima', 'AR.c7': 'simplificar expresiones con exponentes enteros',
 'AL.c1': 'aplicar las propiedades de los números reales', 'AL.c2': 'evaluar y simplificar expresiones algebraicas',
 'AL.c3': 'efectuar operaciones con polinomios', 'AL.c4': 'resolver ecuaciones y desigualdades de primer grado en una variable',
 'AL.c5': 'resolver ecuaciones cuadráticas, con radicales, y con valor absoluto',
 'AL.c6': 'resolver sistemas de dos ecuaciones lineales en dos variables y reconocer la representación gráfica de su conjunto solución',
 'AL.c7': 'identificar gráficamente las propiedades de las funciones', 'AL.c8': 'calcular razones trigonométricas',
 'AL.c9': 'hallar el término que falta en una sucesión',
 'GE.c1': 'clasificar figuras geométricas del plano', 'GE.c2': 'comparar figuras geométricas (simetría, congruencia y semejanza)',
 'GE.c3': 'identificar características de figuras tridimensionales',
 'GE.c4': 'identificar transformaciones geométricas (traslación, ampliación, reducción, reflexión y rotación)',
 'GE.c5': 'aplicar el Teorema de Pitágoras', 'GE.c6': 'determinar longitud, medida de ángulos, capacidad, perímetro, área y volumen',
 'GE.c7': 'determinar la distancia entre dos puntos de la recta numérica y entre dos puntos del plano',
 'GE.c8': 'determinar volumen y área de superficie de figuras tridimensionales',
 'DP.c1': 'identificar la población y la muestra en un problema estadístico', 'DP.c2': 'distinguir entre variables discretas y continuas',
 'DP.c3': 'leer e interpretar tablas y gráficas de datos',
 'DP.c4': 'determinar medidas de tendencia central (media aritmética o promedio, mediana y moda)',
 'DP.c5': 'determinar la probabilidad de un evento simple'}
AREAS = {'AR': 'Aritmética', 'AL': 'Álgebra', 'GE': 'Geometría', 'DP': 'Análisis de datos y probabilidad'}
HABS = {'H1': 'Razonamiento inductivo y deductivo en problemas no rutinarios', 'H2': 'Identificación de relaciones',
        'H3': 'Uso de diferentes representaciones', 'H4': 'Sentido espacial'}
ESTR = {'AT': 'trabajar de atrás hacia delante', 'MO': 'usar un modelo', 'SM': 'identificar submetas', 'SI': 'usar simetría',
        'PN': 'usar las propiedades de los números y de las operaciones', 'CO': 'usar sistemas de coordenadas',
        'PA': 'reconocer un patrón', 'FD': 'hacer una figura o un diagrama', 'LT': 'hacer una lista o tabla',
        'EF': 'usar ecuaciones o fórmulas', 'TE': 'usar tanteo y error (incluye probar las opciones)',
        'PS': 'resolver un problema similar más simple', 'PE': 'resolver un problema equivalente',
        'ES': 'estimar (no está en la lista de estrategias; la Guía lo nombra como capacidad de aritmética)'}
ERRORES = {
 'PAR': 'operación parcial: se detiene en un resultado intermedio', 'OTRO': 'responde otra cantidad del problema (la otra incógnita, la otra persona)',
 'DATO': 'copia un número del enunciado o de la figura', 'INV': 'operación equivocada o invertida (suma por producto, divide al revés)',
 'JER': 'orden de las operaciones', 'SIG': 'signo, sentido o dirección de la desigualdad', 'PCT': 'porcentajes: los suma, toma la base equivocada o da el complemento',
 'EXP': 'reglas de exponentes (2³ = 6, a⁰ = 0 o a⁰ = a)', 'RAD': 'radicales (suma radicandos, raíz de un factor, raíz como mitad)',
 'FRAC': 'fracciones (suma numeradores y denominadores, invierte)', 'ESC': 'escala lineal donde es cuadrática o cúbica',
 'RD': 'radio por diámetro', 'FORM': 'fórmula incompleta o equivocada (olvida 2, π, ½, ⅓ o el cuadrado)',
 'CONC': 'confunde conceptos vecinos (media/mediana, perímetro/área, múltiplo/factor, población/muestra, dominio/campo de valores)',
 'GRAF': 'lectura de la gráfica o tabla (toma la categoría por la frecuencia o al revés)', 'CONT': 'conteo: uno de más o de menos, incluye lo excluido',
 'UMB': 'no aplica el umbral o el corte que pide el enunciado', 'TRAD': 'traducción del lenguaje verbal al algebraico',
 'UNID': 'unidades o conversión (4 h 15 min = 4.15 h)', 'DIR': 'intercambia ejes o direcciones en coordenadas',
 'INC': 'inclusión y exclusión: no resta la intersección', 'REP': 'representación mal formada del mismo número',
 'REL': 'relleno: no se reproduce con un error identificable'}

def num_tokens(e):
    return re.findall(r'\d+(?:\.\d+)?', e)

def sig_digits(tok):
    s = tok.replace('.', '').lstrip('0').rstrip('0') if '.' in tok else tok.lstrip('0').rstrip('0')
    return max(1, len(s))

def ev(e):
    """Evalúa con fracciones exactas; sqrt exacta si es cuadrado perfecto."""
    e2 = e.replace('^', '**').replace('×', '*').replace('–', '-').replace('−', '-')
    e2 = re.sub(r'(\d+\.\d+)', r'F("\1")', e2)
    e2 = re.sub(r'(?<![\w".])(\d+)(?![\w".])', r'F(\1)', e2)
    def sqrt(x):
        x = F(x)
        if x >= 0:
            n, d = x.numerator, x.denominator
            rn, rd = math.isqrt(n), math.isqrt(d)
            if rn * rn == n and rd * rd == d: return F(rn, rd)
        return math.sqrt(float(x))
    return eval(e2, {'F': F, 'sqrt': sqrt, 'pi': math.pi})

def medir_item(it):
    ops = it.get('ops', [])
    n_ops = 0; dig = 0; dec = frac = neg = rad = 0
    for e in ops:
        n_ops += len(re.findall(r'(?<=[\d\)])\s*[-+*/]\s*(?=[\d(\-])', e.replace('**', '^').replace('//', '/'))) + e.count('sqrt') + e.count('**') + e.count('^')
        for t in num_tokens(e):
            dig = max(dig, sig_digits(t))
            if '.' in t: dec = 1
        if 'sqrt' in e: rad = 1
        if re.search(r'(^|[(*/+\-])\s*-\d', e): neg = 1
        try:
            v = ev(e)
            if isinstance(v, F):
                if v.denominator != 1: frac = 1
                if v < 0: neg = 1
            else: rad = 1
        except Exception as ex:
            print(f'  aviso: no se evalúa "{e}" en {it["id"]}: {ex}')
    if not ops: n_ops = 0
    txt = ' '.join(it.get('opts', []) or []) + ' ' + ' '.join(it.get('cadena', []))
    pi = 1 if 'π' in txt else 0
    if '√' in ' '.join(it.get('opts', []) or []): rad = 1
    cc = n_ops + dec + frac + neg + rad + (dig >= 4) + (dig >= 6)
    rz = len(it.get('cadena', [])) + 2 * bool(it.get('nr')) + max(0, len(it.get('hab', [])) - 1)
    return dict(pasos=len(it.get('cadena', [])), ops=n_ops, dig=dig, dec=dec, frac=frac, neg=neg, rad=rad, pi=pi, CC=cc, RZ=rz)

def opt_val(o, sin_pi=False):
    """Valor numérico de una opción: '2√30', '24π', '1+1/4', '$13,500'. None si no es numérica."""
    s = o.replace('$', '').replace(',', '').replace('–', '-').replace('−', '-').strip()
    if sin_pi: s = s.replace('π', '')
    s = re.sub(r'(\d)\s*√\s*(\d+)', r'\1*sqrt(\2)', s)
    s = re.sub(r'√\s*(\d+)', r'sqrt(\1)', s)
    s = re.sub(r'(\d)\s*π', r'\1*pi', s).replace('π', 'pi')
    if s.endswith('*'): s = s[:-1]
    if re.search(r'[a-zA-Z]', s.replace('sqrt', '').replace('pi', '')): return None
    try:
        return float(ev(s))
    except Exception:
        return None

def orden_opts(it):
    vals = [opt_val(o) for o in it.get('opts', [])]
    if not vals or any(v is None for v in vals): return 'texto', None
    asc = all(vals[i] < vals[i+1] for i in range(3)); desc = all(vals[i] > vals[i+1] for i in range(3))
    ks = sorted(vals); kv = vals['ABCD'.index(it['key'])]
    return ('asc' if asc else 'desc' if desc else 'no'), ks.index(kv) + 1

def con_operacion(f):
    """True si la fórmula opera sobre datos (no es una constante escrita)."""
    return bool(f) and bool(re.search(r'(?<=[\d\)])\s*(\*\*|//|[-+*/])|sqrt', f))

def verificar_dist(it):
    res = {}
    for L, (code, f) in (it.get('dist') or {}).items():
        if not f: res[L] = None; continue
        o = it['opts']['ABCD'.index(L)]
        ov = opt_val(o, sin_pi=True)
        if ov is None: res[L] = None; continue
        try:
            fv = float(ev(f))
            res[L] = abs(ov - fv) <= max(1e-6, 0.001 * abs(fv))
        except Exception:
            res[L] = False
    return res

def cargar(p):
    with open(p, encoding='utf-8') as fh: D = json.load(fh)
    return D['items'] if isinstance(D, dict) else D

def fuente(it):
    i = it['id']
    return 'P' if re.match(r'^P\d', i) else 'GE' if i.startswith('GE') else 'GP' if i.startswith('GP') else 'N'

def tabla_anatomia(items):
    L = ['| Ítem | Fmt | Área | Tema | Capacidad | Hab. | Estrategias | Cadena | ops | dig | CC | RZ | Orden | Pos. clave | Clave | Distractores (código; ✓ = la fórmula reproduce el valor) |',
         '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|']
    for it in items:
        m = medir_item(it); o, pos = orden_opts(it) if it['fmt'] == 'SM' else ('—', None)
        vd = verificar_dist(it)
        ds = '; '.join(f"{L} {c}{' ✓' if vd.get(L) else (' ✗' if vd.get(L) is False else '')}" for L, (c, f) in sorted((it.get('dist') or {}).items()))
        area = it['area'] + ('+' + it['area2'] if it.get('area2') else '')
        L.append(f"| {it['id']} | {it['fmt']} | {area} | {it['tema']} | {it['cap']} | {'+'.join(it['hab'])} | {', '.join(it['estr'])} | "
                 f"{' → '.join(it['cadena'])} | {m['ops']} | {m['dig']} | {m['CC']} | {m['RZ']}{' NR' if it.get('nr') else ''} | {o} | {pos or '—'} | {it['key']} | {ds or '—'} |")
    return '\n'.join(L)

def resumen(items, titulo):
    out = [f'### {titulo} ({len(items)} ítems)', '']
    M = [medir_item(it) for it in items]
    def st(xs): xs = sorted(xs); n = len(xs); return f'media {sum(xs)/n:.2f}, mediana {xs[n//2] if n%2 else (xs[n//2-1]+xs[n//2])/2}, rango {xs[0]}-{xs[-1]}' if n else '—'
    out.append(f"- Pasos: {st([m['pasos'] for m in M])}")
    out.append(f"- Operaciones a mano: {st([m['ops'] for m in M])}")
    out.append(f"- Cifras máximas: {st([m['dig'] for m in M])}")
    out.append(f"- Carga de cálculo CC: {st([m['CC'] for m in M])}; distribución {dict(sorted(Counter(m['CC'] for m in M).items()))}")
    out.append(f"- Exigencia de razonamiento RZ: {st([m['RZ'] for m in M])}; distribución {dict(sorted(Counter(m['RZ'] for m in M).items()))}")
    for k, nom in [('dec', 'decimales'), ('frac', 'fracciones'), ('neg', 'negativos'), ('rad', 'raíces'), ('pi', 'π')]:
        out.append(f"- Ítems con {nom}: {sum(m[k] for m in M)}")
    out.append(f"- No rutinarios: {sum(1 for it in items if it.get('nr'))} ({', '.join(it['id'] for it in items if it.get('nr'))})")
    out.append(f"- Con figura: {sum(1 for it in items if it.get('fig'))}")
    out.append(f"- Habilidad principal: {dict(Counter(it['hab'][0] for it in items))}; presente: {dict(Counter(h for it in items for h in it['hab']))}")
    out.append(f"- Estrategia esperada: {dict(Counter(it['estr'][0] for it in items).most_common())}")
    out.append(f"- Estrategias admitidas (todas): {dict(Counter(e for it in items for e in it['estr']).most_common())}")
    out.append(f"- Nº de estrategias por ítem: {st([len(it['estr']) for it in items])}")
    sm = [it for it in items if it['fmt'] == 'SM']
    if sm:
        od = Counter(orden_opts(it)[0] for it in sm); ps = Counter(orden_opts(it)[1] for it in sm if orden_opts(it)[1])
        out.append(f"- Orden de las opciones (SM): {dict(od)}; posición de la clave entre las numéricas ordenadas: {dict(sorted(ps.items()))}")
        out.append(f"- Letras de la clave: {dict(sorted(Counter(it['key'] for it in sm).items()))}")
        codes = Counter(c for it in sm for (c, f) in (it.get('dist') or {}).values())
        out.append(f"- Códigos de distractor: {dict(codes.most_common())}")
        ver = [v for it in sm for v in verificar_dist(it).values() if v is not None]
        nop = [v for it in sm for L, v in verificar_dist(it).items() if v is not None and con_operacion(it['dist'][L][1])]
        out.append(f"- Distractores con fórmula: {len(ver)}; reproducidos por script: {sum(ver)}; con operación sobre datos (cuentan para J4): {len(nop)}, reproducidos {sum(nop)}")
    out.append('')
    return '\n'.join(out)

def por_area(items):
    out = ['| Área | Ítems | Pasos (media) | ops (media) | CC (media) | RZ (media) | NR | Figura |', '|---|---|---|---|---|---|---|---|']
    g = defaultdict(list)
    for it in items: g[it['area']].append(it)
    for a in ['AR', 'DP', 'AL', 'GE']:
        xs = g.get(a, [])
        if not xs: continue
        M = [medir_item(i) for i in xs]; n = len(xs)
        out.append(f"| {AREAS[a]} | {n} | {sum(m['pasos'] for m in M)/n:.1f} | {sum(m['ops'] for m in M)/n:.1f} | {sum(m['CC'] for m in M)/n:.1f} | {sum(m['RZ'] for m in M)/n:.1f} | {sum(1 for i in xs if i.get('nr'))} | {sum(1 for i in xs if i.get('fig'))} |")
    return '\n'.join(out)

def curva(items):
    """Dificultad estimada D = CC + RZ por posición, en tramos (solo para la prueba de 55)."""
    out = ['| Tramo | Ítems | D = CC + RZ (media) | NR en el tramo |', '|---|---|---|---|']
    tramos = [(1, 11, 'Aritmética'), (12, 20, 'Datos'), (21, 33, 'Álgebra'), (34, 45, 'Geometría'), (46, 55, 'Suplir')]
    byn = {int(re.sub(r'\D', '', it['id'])): it for it in items}
    for a, b, nom in tramos:
        for lo, hi in [(a, (a+b)//2), ((a+b)//2+1, b)]:
            xs = [byn[n] for n in range(lo, hi+1) if n in byn]
            if not xs: continue
            D = [medir_item(i)['CC'] + medir_item(i)['RZ'] for i in xs]
            out.append(f"| {nom} {lo}-{hi} | {len(xs)} | {sum(D)/len(D):.1f} | {sum(1 for i in xs if i.get('nr'))} |")
    return '\n'.join(out)

if __name__ == '__main__':
    p = sys.argv[1]; items = cargar(p)
    md = []
    groups = defaultdict(list)
    for it in items: groups[fuente(it)].append(it)
    nombres = {'P': 'Prueba de práctica, Parte 3', 'GE': 'Guía, ejemplos explicados', 'GP': 'Guía, ejercicios de práctica', 'N': 'Nuestra prueba'}
    for k in ['P', 'GE', 'GP', 'N']:
        if groups.get(k): md.append(resumen(groups[k], nombres[k]))
    if len(groups) > 1: md.append(resumen(items, 'Todo el corpus'))
    main = groups.get('P') or groups.get('N') or items
    md.append('### Carga por área\n\n' + por_area(main) + '\n')
    md.append('### Curva por posición\n\n' + curva(main) + '\n')
    if '--anatomia' in sys.argv:
        md.append('### Anatomía ítem por ítem\n\n' + tabla_anatomia(items) + '\n')
    txt = '\n'.join(md)
    if '--md' in sys.argv:
        with open(sys.argv[sys.argv.index('--md') + 1], 'w', encoding='utf-8') as fh: fh.write(txt)
    print(txt if '--anatomia' not in sys.argv else '\n'.join(md[:-1]))
