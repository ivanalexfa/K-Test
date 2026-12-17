#!/usr/bin/env python3
"""paa_mat.py <carpeta> [--titulo T] [--version vN] [--fecha dd/mm/aaaa] [--piloto]
Verifica items.json (ficha de proceso, clave por cálculo, distractores por fórmula, plano, juez calibrado contra el oficial)
y genera alumno.txt y <nombre>.md (cuadernillo, clave, retroalimentación).

items.json: lista de {n, gemelo | (patron, origen, distancia), area, tema, cap, hab, estr, nr, t, fig, opts, vals, key, calc, cadena, ops, calculo_mental, dist, atajo}
  - opts: texto que se muestra (puede llevar $…$ de LaTeX); vals: expresiones Python del valor de cada opción (o null si no es numérica)
  - key: letra (SM) o respuesta (SR, p. ej. "12" o "1/9"); calc: expresión de la clave
feedback.json: {"n": {"solucion": "...", "caminos": ["..."], "distractores": {"A": "..."}}}
Con --piloto no exige 55 ítems ni corre el juez de prueba completa.
"""
import sys, os, json, re, itertools, datetime
from collections import Counter
from fractions import Fraction as F
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import medir as M

args = sys.argv[1:]
d = args[0]
def arg(k, default=None): return args[args.index(k)+1] if k in args else default
PILOTO = '--piloto' in args
TIT = arg('--titulo', 'Matemáticas, prueba 1'); VER = arg('--version', 'v1')
FECHA = arg('--fecha', datetime.date.today().strftime('%d/%m/%Y'))
I = json.load(open(os.path.join(d, 'items.json'), encoding='utf-8'))
FBp = os.path.join(d, 'feedback.json'); FB = json.load(open(FBp, encoding='utf-8')) if os.path.exists(FBp) else {}
OF = {i['id']: i for i in M.cargar(os.path.join(HERE, '..', 'referencia', 'corpus_oficial.json'))}
# v5 (banco de patrones): las fuentes incluyen Aprendo Libre; cada ítem declara patron (id del banco) y origen (ítem fuente)
_alp = os.path.join(HERE, '..', 'referencia', 'corpus_aprendo_libre.json')
FUENTES = dict(OF)
if os.path.exists(_alp): FUENTES.update({i['id']: i for i in M.cargar(_alp)})
_bp = os.path.join(HERE, '..', '..', 'investigacion', 'banco-patrones.json')
BANCO = {p['id']: p for p in json.load(open(_bp, encoding='utf-8'))['patrones']} if os.path.exists(_bp) else {}
def familia(i):  # P (incluye AM: Amarilla repite el patrón oficial en 52 de 55 posiciones), G (GE, GP), AZ, VI, VE
    f = re.sub(r'\d', '', i or ''); return {'AM': 'P', 'GE': 'G', 'GP': 'G'}.get(f, f)
fails, warns = [], []
PLANO = {**{n: ('AR', 'SM') for n in range(1, 12)}, **{n: ('DP', 'SM') for n in range(12, 21)},
         **{n: ('AL', 'SM') for n in range(21, 34)}, **{n: ('GE', 'SM') for n in range(34, 46)},
         46: ('AR', 'SR'), 47: ('AR', 'SR'), 48: ('DP', 'SR'), 49: ('DP', 'SR'),
         50: ('AL', 'SR'), 51: ('AL', 'SR'), 52: ('AL', 'SR'), 53: ('GE', 'SR'), 54: ('GE', 'SR'), 55: ('GE', 'SR')}
NR_POS = {3, 4, 5, 32, 33, 37, 41, 54}

def val(e):
    v = M.ev(e)
    return F(v) if isinstance(v, F) else v

def fmt_sr(e):
    v = val(e)
    if isinstance(v, F):
        return str(v.numerator) if v.denominator == 1 else f'{v.numerator}/{v.denominator}'
    return str(v)

def fmt_item(it):
    """Adapta un ítem nuestro al formato de medir.py (opts sin LaTeX para las marcas de π y √)."""
    x = dict(it); x['id'] = f"N{it['n']}"
    x['fmt'] = 'SR' if it.get('opts') is None else 'SM'
    if x['fmt'] == 'SM':
        x['opts'] = [re.sub(r'\\pi', 'π', re.sub(r'\\sqrt\{(\d+)\}', r'√\1', o)).replace('$', '') for o in it['opts']]
    return x

# ---------- comprobaciones por ítem ----------
ns = [it['n'] for it in I]
if not PILOTO and sorted(ns) != list(range(1, 56)): fails.append(f'faltan o sobran ítems: {sorted(set(range(1,56)) - set(ns))}')
for it in I:
    n = it['n']; tag = f'Ítem {n}'
    a, f = PLANO[n]
    if it['area'] != a: fails.append(f'{tag}: área {it["area"]}, el plano pide {a}')
    fmt = 'SR' if it.get('opts') is None else 'SM'
    if fmt != f: fails.append(f'{tag}: formato {fmt}, el plano pide {f}')
    for k in (['patron', 'origen'] if 'patron' in it else ['gemelo']) + ['tema', 'cap', 'hab', 'estr', 't', 'calc', 'cadena', 'ops', 'calculo_mental', 'atajo']:
        if k not in it or it[k] in (None, '', []):
            if k == 'ops' and it.get(k) == []: continue
            fails.append(f'{tag}: falta el campo {k}')
    if 'patron' in it:
        pt = BANCO.get(it['patron']); g = FUENTES.get(it.get('origen'))
        if not pt: fails.append(f'{tag}: patrón {it["patron"]} no está en el banco'); continue
        if not g: fails.append(f'{tag}: origen {it.get("origen")} no está en las fuentes'); continue
        if it['origen'] not in pt['fuentes']: fails.append(f'{tag}: el origen {it["origen"]} no es fuente del patrón {it["patron"]}')
        if it['cap'] != pt['cap']: warns.append(f'{tag}: cap {it["cap"]} distinta del patrón ({pt["cap"]})')
        if it['hab'][0] not in pt['hab']: fails.append(f'{tag}: habilidad {it["hab"][0]} fuera del patrón {pt["hab"]}')
        lo, hi = pt['pasos']
        if not lo - 1 <= len(it['cadena']) <= hi + 1: warns.append(f'{tag}: cadena de {len(it["cadena"])} pasos; el patrón tiene {lo}-{hi}')
        variante = True
    else:
        g = OF.get(it.get('gemelo'))
        if not g: fails.append(f'{tag}: gemelo {it.get("gemelo")} no está en el corpus'); continue
        variante = it.get('variante', False)
    if not variante:
        for k in ['tema', 'cap']:
            if it.get(k) != g.get(k): warns.append(f'{tag}: {k} {it.get(k)} distinto del gemelo {g["id"]} ({g.get(k)})')
        if it['hab'][0] != g['hab'][0]: fails.append(f'{tag}: habilidad principal {it["hab"][0]} distinta del gemelo ({g["hab"][0]})')
        if set(it['estr']) != set(g['estr']): warns.append(f'{tag}: estrategias {it["estr"]} distintas del gemelo {g["estr"]}')
        if len(it['cadena']) != len(g['cadena']): warns.append(f'{tag}: cadena de {len(it["cadena"])} pasos; el gemelo tiene {len(g["cadena"])}')
    if bool(it.get('nr')) != (n in NR_POS): fails.append(f'{tag}: nr={it.get("nr")} y el plano dice {n in NR_POS}')
    mi, mg = M.medir_item(fmt_item(it)), M.medir_item(OF[f'P{n}'] if 'patron' in it else g)
    if abs(mi['CC'] - mg['CC']) > 1: warns.append(f'{tag}: CC {mi["CC"]} frente a {mg["CC"]} del {"oficial en esa posición" if "patron" in it else "gemelo"} (±1)')
    if mi['CC'] > 7: fails.append(f'{tag}: CC {mi["CC"]} > 7 (máximo oficial 6, +1)')
    if mi['dig'] > 4: fails.append(f'{tag}: número de {mi["dig"]} cifras significativas')
    try: kv = val(it['calc'])
    except Exception as e: fails.append(f'{tag}: calc no se evalúa ({e})'); continue
    if fmt == 'SM':
        if len(it['opts']) != 4 or len(it.get('vals') or [None]*4) != 4: fails.append(f'{tag}: 4 opciones y 4 vals'); continue
        L = it['key']; vals = it.get('vals') or [None]*4
        if vals[ 'ABCD'.index(L)] is not None:
            vv = [val(v) if v is not None else None for v in vals]
            if abs(float(vv['ABCD'.index(L)]) - float(kv)) > 1e-9: fails.append(f'{tag}: la opción {L} ({vals["ABCD".index(L)]}) no es igual a calc ({kv})')
            for j, x in enumerate(vv):
                if 'ABCD'[j] != L and x is not None and abs(float(x) - float(kv)) < 1e-9: fails.append(f'{tag}: la opción {"ABCD"[j]} vale lo mismo que la clave')
            nums = [float(x) for x in vv if x is not None]
            if len(nums) == 4:
                asc = all(nums[i] < nums[i+1] for i in range(3)); desc = all(nums[i] > nums[i+1] for i in range(3))
                if not (asc or desc) and not it.get('orden_libre'): fails.append(f'{tag}: opciones sin orden {nums}')
                if len(set(nums)) < 4: fails.append(f'{tag}: opciones repetidas')
        dist = it.get('dist', {})
        if set(dist) != set('ABCD') - {L}: fails.append(f'{tag}: dist debe tener las 3 letras que no son la clave')
        coded = [c for c, fo in dist.values() if c != 'REL']
        if len(coded) < 2: fails.append(f'{tag}: menos de 2 distractores con error nombrado')
        for Lx, (c, fo) in dist.items():
            if c != 'REL' and not fo and vals['ABCD'.index(Lx)] is not None and (it.get('opts') and M.opt_val(it['opts']['ABCD'.index(Lx)].replace('\\', '').replace('$', ''), True) is not None):
                warns.append(f'{tag}: el distractor numérico {Lx} ({c}) no trae fórmula')
        for Lx, (c, fo) in dist.items():
            if c not in M.ERRORES: fails.append(f'{tag}: código {c} no está en el mapa')
            if fo and vals['ABCD'.index(Lx)] is not None:
                try:
                    if abs(float(val(fo)) - float(val(vals['ABCD'.index(Lx)]))) > 1e-9: fails.append(f'{tag}: la fórmula de {Lx} ({fo}) no da su valor')
                except Exception as e: fails.append(f'{tag}: fórmula de {Lx} no se evalúa ({e})')
    else:
        s = fmt_sr(it['calc']) if not isinstance(it['key'], str) or ',' not in it['key'] else it['key']
        keys = [k.strip() for k in str(it['key']).split(',')]
        if ',' not in str(it['key']) and abs(float(val(keys[0])) - float(kv)) > 1e-9: fails.append(f'{tag}: key {it["key"]} distinta de calc {kv}')
        for k in keys:
            if k.startswith('-') or float(val(k)) < 0: fails.append(f'{tag}: respuesta negativa')
            if len(k) > 4: fails.append(f'{tag}: la respuesta {k} no cabe en 4 espacios')
    if it.get('fig') and not it.get('fig_compartida'):
        p = os.path.join(d, 'img', f'fig_{n:02d}.png')
        if not os.path.exists(p): warns.append(f'{tag}: falta img/fig_{n:02d}.png (correr figuras.py)')
    if not FB.get(str(n)): warns.append(f'{tag}: sin retroalimentación')
    else:
        fb = FB[str(n)]
        if fmt == 'SM':
            for Lx in set('ABCD') - {it['key']}:
                if Lx not in fb.get('distractores', {}): fails.append(f'{tag}: la retro no explica la opción {Lx}')
        if len(fb.get('caminos', [])) < 1 and len(it['estr']) > 1: warns.append(f'{tag}: la retro no da otro camino y el ítem admite {len(it["estr"])} estrategias')

# ---------- letras ----------
SM = sorted([it for it in I if it.get('opts') is not None], key=lambda x: x['n'])
keys = ''.join(it['key'] for it in SM)
cnt = Counter(keys)
for a, b in zip(SM, SM[1:]):
    if b['n'] == a['n'] + 1 and a['key'] == b['key']: fails.append(f'Ítems {a["n"]} y {b["n"]}: misma clave {a["key"]} (regla del plan)')

# ---------- juez calibrado (prueba completa) ----------
juez = []
if not PILOTO:
    P = [OF[f'P{k}'] for k in range(1, 56)]; N = [fmt_item(it) for it in sorted(I, key=lambda x: x['n'])]
    def pct_coded(xs):
        ds = [c for x in xs if x['fmt'] == 'SM' for c, f in x['dist'].values()]; return sum(c != 'REL' for c in ds) / len(ds)
    def tot(xs, k): return sum(M.medir_item(x)[k] for x in xs)
    def habs(xs): return Counter(x['hab'][0] for x in xs)
    def te(xs): return sum('TE' in x['estr'] for x in xs)
    def orden(xs):
        r = []
        for x, it in zip(xs, sorted(I, key=lambda y: y['n'])) if xs is N else [(x, None) for x in xs]:
            if x['fmt'] != 'SM': continue
            if it is not None:
                vals = it.get('vals') or [None]*4
                if any(v is None for v in vals): continue
                nums = [float(val(v)) for v in vals]; o = 'asc' if all(nums[i] < nums[i+1] for i in range(3)) else 'desc' if all(nums[i] > nums[i+1] for i in range(3)) else 'no'
            else:
                o = M.orden_opts(x)[0]
                if o == 'texto': continue
            r.append(o != 'no')
        return sum(r) / len(r)
    def posiciones(xs, ours):
        c = Counter()
        for x, it in zip(xs, sorted(I, key=lambda y: y['n']) if ours else [None]*len(xs)):
            if x['fmt'] != 'SM': continue
            if ours:
                vals = it.get('vals') or [None]*4
                if any(v is None for v in vals): continue
                nums = [float(val(v)) for v in vals]; k = nums['ABCD'.index(it['key'])]; c[sorted(nums).index(k)+1] += 1
            else:
                o, p = M.orden_opts(x)
                if p: c[p] += 1
        return c
    of_cc, of_rz = tot(P, 'CC'), tot(P, 'RZ'); n_cc, n_rz = tot(N, 'CC'), tot(N, 'RZ')
    juez.append(('J1 Clave correcta y única (script)', '55/55', f'{55 - sum(1 for f in fails if "calc" in f or "clave" in f)}/55', not any('calc' in f or 'clave' in f for f in fails)))
    juez.append(('J2 Plano', 'exacto', 'exacto' if not any('plano' in f for f in fails) else 'no', not any('plano' in f for f in fails)))
    pc = pct_coded(N); juez.append(('J3 Distractores con error nombrado', f'{pct_coded(P):.0%}', f'{pc:.0%}', pc >= pct_coded(P) - 1e-9))
    nf = sum(1 for f in fails if 'no da su valor' in f); juez.append(('J4 Fórmulas con operación que reproducen el valor', '61/61', f'{"todas" if nf == 0 else str(nf)+" fallan"}', nf == 0))
    mx = max(M.medir_item(x)['CC'] for x in N)
    juez.append(('J5 Carga de cálculo CC total; máx.', f'{of_cc}; 6', f'{n_cc}; {mx}', abs(n_cc - of_cc) <= 0.1 * of_cc and mx <= 7))
    nnr = sum(1 for x in N if x.get('nr'))
    juez.append(('J6 Razonamiento RZ total; NR', f'{of_rz}; 8', f'{n_rz}; {nnr}', abs(n_rz - of_rz) <= 0.1 * of_rz and abs(nnr - 8) <= 1))
    hp, hn = habs(P), habs(N); okh = all(abs(hp[h] - hn[h]) <= 2 for h in ['H1', 'H2', 'H3', 'H4'])
    juez.append(('J7 Habilidad principal', dict(sorted(hp.items())), dict(sorted(hn.items())), okh))
    me = sum(len(x['estr']) for x in N) / 55
    juez.append(('J8 Estrategias por ítem; ítems con TE', f'{sum(len(x["estr"]) for x in P)/55:.2f}; {te(P)}', f'{me:.2f}; {te(N)}', 1.9 <= me <= 2.3 and abs(te(N) - te(P)) <= 2))
    on = orden(N); juez.append(('J9 Opciones numéricas en orden', f'{orden(P):.0%}', f'{on:.0%}', on >= orden(P) - 1e-9))
    runs = max(len(list(g)) for _, g in itertools.groupby(keys)) if keys else 0
    juez.append(('J10 Letras (8-15; racha ≤ 3)', 'A 8, B 10, C 14, D 13; racha 3', f'{dict(sorted(cnt.items()))}; racha {runs}', all(8 <= cnt[x] <= 15 for x in 'ABCD') and runs <= 3))
    pp_, pn_ = posiciones(P, False), posiciones(N, True)
    juez.append(('J11 Posición de la clave (1.ª a 4.ª)', dict(sorted(pp_.items())), dict(sorted(pn_.items())), all(5 <= pn_[k] <= 14 for k in [1, 2, 3, 4])))
    if all('patron' in x for x in I):
        fam = [familia(x['origen']) for x in sorted(I, key=lambda y: y['n'])]
        nP = fam.count('P'); seg = [i + 1 for i in range(54) if fam[i] == fam[i + 1]]
        ncc = len({w.split(':')[0] for w in warns if 'CC' in w or 'cadena' in w})
        juez.append(('J12 Fuentes: ≤ 1/3 del oficial, nunca dos seguidos de la misma fuente; CC ±1 de la posición oficial', '—', f'P {nP}/55; seguidos {seg or "ninguno"}; fuera de carga {ncc}', nP <= 18 and not seg and ncc == 0))
        if nP > 18: fails.append(f'{nP} ítems salen del oficial (máximo 18, 1/3)')
        for i in seg: fails.append(f'Ítems {i} y {i + 1}: misma fuente {fam[i - 1]}')
        dz = [x['n'] for x in I if x.get('distancia') != 'lejos']
        juez.append(('J13 Distancia a la fuente (juez: no es el mismo ítem con otros números o contexto)', '—', f'{55 - len(dz)}/55 lejos' + (f'; revisar {dz}' if dz else ''), not dz))
    else:
        ng = sum(1 for w in warns if 'gemelo' in w or 'CC' in w)
        juez.append(('J12 Gemelo (cadena, estrategias, CC ±1)', '55/55', f'{55 - len({w.split(":")[0] for w in warns if "gemelo" in w or "CC" in w or "cadena" in w})}/55', ng == 0))

# ---------- informe ----------
print(f'Ítems: {len(I)}  |  letras: {dict(sorted(cnt.items()))}')
for w in warns: print('AVISO:', w)
for f in fails: print('FALLA:', f)
if juez:
    print('\nJuez calibrado (oficial / nuestra / pasa):')
    for j in juez: print(f'  {j[0]}: {j[1]} / {j[2]} / {"sí" if j[3] else "NO"}')
print('\nResultado:', 'OK' if not fails else f'{len(fails)} fallas')

# ---------- salida ----------
DESCARGO_MARCA = 'PAA es una marca del College Board, que no está afiliado a KEY INSTITUTE ni respalda este material.'  # decisión de Soham, 17/12/2026
HOJA_REF = """INSTRUCCIONES
Resuelva cada problema de esta sección. Use cualquier espacio disponible de la página para hacer cálculos y anotaciones. Indique luego la única respuesta correcta en el espacio correspondiente de la hoja de respuestas. La siguiente información es para su conveniencia al resolver algunos de los problemas."""
REF_TXT = ["**Círculo:** En un círculo de radio *r*, el área es igual a π*r*². La circunferencia es igual a 2π*r*. El número de grados en la curva total de la circunferencia es igual a 360.",
           "**Triángulo:** La suma de las medidas en grados de los ángulos de un triángulo es 180.",
           "**Definición de símbolos:** ≤ es menor que o igual a · < es menor que · ≥ es mayor que o igual a · > es mayor que · m∠ medida del ángulo · ∥ es paralelo a · ≠ no es igual · ⊥ es perpendicular a · 15° significa 15 grados",
           "![Triángulo ABC con la altura CD](img/referencia.png)",
           "Si el ∠*CDA* es un ángulo recto, entonces (1) (*AC*)² = (*AD*)² + (*DC*)²  (2) el área del ∆*ABC* = (*AB* × *CD*)/2",
           "![Fórmulas: círculo A = πr², C = 2πr; rectángulo A = la; triángulo A = ½bh; prisma V = lah; cilindro V = πr²h; c² = a² + b²; triángulos rectángulos 30°-60°-90° (x, √3x, 2x) y 45°-45°-90° (s, s, √2s)](img/formulario.png)"]
NOTAS = ["Las figuras que acompañan a los ejercicios de esta prueba proveen información útil para resolverlos. Están dibujadas tan exactamente como ha sido posible, EXCEPTO cuando se dice en un problema específico que la figura no ha sido dibujada a escala. Todas las figuras son planas a menos que se indique lo contrario.",
         "Todos los números que se usan son números reales.",
         "El dominio de cualquier función *f*, que aparezca en esta prueba, es el conjunto de todos los números reales *x* para los cuales *f* (*x*) es un número real."]
SUPLIR = """**INSTRUCCIONES**

En esta parte los ejercicios tienen un formato diferente. No se tienen opciones para escoger. Es necesario que usted resuelva el ejercicio y escriba su respuesta en los encasillados que se proveen en la hoja de respuestas. Luego, debe oscurecer en la columna correspondiente los círculos con los números y símbolos que escribió arriba.

**OBSERVACIONES**

- Los ejercicios no producen respuestas que consistan de números con signos negativos, expresiones literales o radicales. Se excluyen también los problemas que requieran más de cuatro espacios para suplir la respuesta.
- Las respuestas que son números mixtos como 2½ deben registrarse como una expresión decimal (2.5) o como una fracción impropia (5/2); de lo contrario la interpretación podría resultar ambigua.
- Si se oscurece más de un círculo en la misma columna se invalida la respuesta.
- Solo se recibirá crédito por las respuestas registradas correctamente en los círculos de la hoja de respuestas.
- Debe registrarse una sola respuesta aunque haya otras (más de una) respuestas correctas.
- Registre las respuestas con precisión decimal, si opta por usar esa notación. Por ejemplo, si la respuesta es 2/3, serían aceptables las expresiones .666 y .667, pero .66 no sería aceptable ni tampoco .67.

**NOTA:** Recuerde que puede utilizar cualquier espacio del folleto para hacer cómputos o anotaciones."""

def item_md(it, alumno=False):
    n = it['n']; out = []
    if it.get('anuncio'): out.append(f"**{it['anuncio']}**\n")
    if it.get('fig') and not it.get('fig_compartida'):
        out.append(f"![Figura del ejercicio {n}](img/fig_{n:02d}.png)\n" if not alumno else f"[FIGURA: {os.path.abspath(os.path.join(d, 'img', f'fig_{n:02d}.png'))}]\n")
    out.append(f"**{n}.** {it['t']}\n")
    if it.get('opts') is not None:
        for L, o in zip('ABCD', it['opts']): out.append(f"{L}) {o}  ")
    out.append('')
    return '\n'.join(out)

name = os.path.basename(os.path.normpath(d))
with open(os.path.join(d, 'alumno.txt'), 'w', encoding='utf-8') as fh:
    fh.write(f'{TIT} ({VER})\nParte 3 · 60 minutos · {len(I)} ejercicios · sin calculadora\n\n{DESCARGO_MARCA}\n\n')
    for it in sorted(I, key=lambda x: x['n']):
        if it['n'] == 46: fh.write('\n--- Ejercicios 46 a 55: suplir la respuesta (sin opciones; respuesta positiva de hasta 4 espacios) ---\n\n')
        fh.write(item_md(it, alumno=True) + '\n')

if '--md' in args or not PILOTO:
    L = [f'# {TIT}, {VER} ({FECHA})', '',
         f'KEY INSTITUTE. Uso interno. Parte 3 de la PAA (Matemáticas): {len(I)} ejercicios, 60 minutos, sin calculadora.', '', '---', '',
         '## 0. Instrucciones para quien publique esta prueba (persona o IA)', '',
         '1. **No modifiques los enunciados, las opciones, las figuras ni el orden.** La clave depende de la letra y las figuras están dibujadas por script a partir de los mismos datos que la clave.',
         '2. **Las fórmulas van en LaTeX entre `$…$`.** Muéstralas con MathJax o KaTeX. No las conviertas a texto plano.',
         '3. **Las figuras están en `img/`** y se insertan donde aparecen, **encima** del enunciado, a un ancho de unos 8-9 cm (media columna).',
         '4. **La clave y la retroalimentación no se muestran mientras el estudiante responde.** Muéstralas al final, o después de cada ejercicio, según el modo de la plataforma.',
         '5. **Del 46 al 55 no hay opciones:** el estudiante escribe la respuesta (encasillado de 4 espacios). Se acepta cualquier forma equivalente que indique la clave: fracción, decimal exacto y, cuando la clave lista varias respuestas, cualquiera de ellas.',
         '6. **Maquetación impresa de referencia** (copia la prueba oficial): tamaño carta, dos columnas, cada número en un recuadro negro sobre una barra gris, mucho espacio en blanco para cálculos, «CONTINÚE» al pie de cada página y «DETÉNGASE» al final.',
         '7. **Puntuación:** cada ejercicio vale 1 punto, sin penalización. Al final se da el total y el subtotal por área (la tabla de la sección 2 dice el área de cada ejercicio).', '', '---', '',
         '## 1. Cuadernillo del estudiante', '', '**Parte 3**  ', '**60 minutos**  ', f'**{len(I)} ejercicios**', '', HOJA_REF.replace('INSTRUCCIONES\n', '**INSTRUCCIONES**\n\n'), '']
    L += [x + '\n' for x in REF_TXT[:-1]] + ['**NOTAS**', ''] + [f'{i+1}. {t}' for i, t in enumerate(NOTAS)] + ['', REF_TXT[-1], '', f'<small>{DESCARGO_MARCA}</small>', '', '---', '']
    for it in sorted(I, key=lambda x: x['n']):
        if it['n'] == 46: L += ['---', '', SUPLIR, '', '---', '']
        L.append(item_md(it))
    L += ['**DETÉNGASE**', '', 'Si termina antes de que se le avise, repase esta sección únicamente.  ', 'No trabaje en ninguna otra parte de la prueba.', '', '---', '',
          '## 2. Clave', '', '| Ejercicio | Clave | Área | Habilidad |', '|---|---|---|---|']
    for it in sorted(I, key=lambda x: x['n']):
        L.append(f"| {it['n']} | {it['key'] if it.get('opts') is not None else it['key'].replace(',', ' o ')} | {M.AREAS[it['area']]} | {M.HABS[it['hab'][0]]} |")
    L += ['', '---', '', '## 3. Retroalimentación por ejercicio', '']
    for it in sorted(I, key=lambda x: x['n']):
        fb = FB.get(str(it['n']), {}); n = it['n']
        k = it['key'] if it.get('opts') is not None else it['key'].replace(',', ' o ')
        L.append(f"### Ejercicio {n} (clave {k})\n")
        L.append(f"**Área:** {M.AREAS[it['area']]}{' (con conexión a ' + M.AREAS[it['area2']] + ')' if it.get('area2') else ''} · **Tema:** {M.TEMAS[it['tema']]} · **Capacidad que se mide:** {M.CAPS[it['cap']]} · **Habilidad:** {M.HABS[it['hab'][0]]}\n")
        L.append(f"**Solución.** {fb.get('solucion', '(pendiente)')}\n")
        for c in fb.get('caminos', []): L.append(f"**Otro camino.** {c}\n")
        if it.get('opts') is not None:
            L.append('**Por qué fallan las otras opciones.**\n')
            for Lx in 'ABCD':
                if Lx != it['key']:
                    op = str(it['opts']['ABCD'.index(Lx)]); tx = fb.get('distractores', {}).get(Lx, '(pendiente)')
                    if tx.startswith(op + ':'): tx = tx[len(op) + 1:].lstrip()
                    L.append(f"- ({Lx}) {op}: {tx}")
            L.append('')
        elif fb.get('errores'):
            L.append(f"**Errores frecuentes.** {fb['errores']}\n")
    if juez:
        L += ['---', '', '## 4. Ficha técnica (juez calibrado contra la prueba de práctica oficial)', '', '| Criterio | Oficial | Esta prueba | Pasa |', '|---|---|---|---|']
        for j in juez: L.append(f'| {j[0]} | {j[1]} | {j[2]} | {"sí" if j[3] else "no"} |')
        L += ['', ('Cada ejercicio sale de un patrón del banco (`Matematicas/investigacion/banco-patrones.json`): área, tema, capacidad, habilidad, estrategias, longitud de la cadena y mapa de errores, armado sobre el plano oficial (área por posición y carga de cálculo de esa posición), con otra incógnita, otro sentido u otra representación que la fuente. Como máximo un tercio sale del oficial y nunca dos seguidos de la misma fuente.' if all('patron' in x for x in I) else 'Cada ejercicio es gemelo de proceso del ejercicio oficial de la misma posición: copia su área, tema, capacidad, habilidad, cadena de operaciones, carga de cálculo y estrategias, con otro contexto y otros números.') + ' La carga de cálculo (CC) y el razonamiento (RZ) se miden por script (`Matematicas/skill/tools/medir.py`).', '']
    nm = arg('--nombre', name.split('-', 1)[-1].replace('-', '_'))
    with open(os.path.join(d, f'{nm}.md'), 'w', encoding='utf-8') as fh: fh.write('\n'.join(L))
    print(f'Generado {nm}.md y alumno.txt')
