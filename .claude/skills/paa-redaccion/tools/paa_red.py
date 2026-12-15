#!/usr/bin/env python3
"""paa_red.py <proyecto> : verifica items.json contra examen.json y genera alumno.txt, <nombre>.md (clave + retro) y, con --pdf, <nombre>_estudiante.pdf.
items.json: [{n, seg, op (Gen|Eli|Adi|Part|Int), stem, opts:[fragmento | {t, e}] o titles:[...], key}]
feedback.json: lista de textos paralela a items.json (opcional)."""
import sys, os, json, re
d = sys.argv[1]; E = json.load(open(os.path.join(d, 'examen.json'))); I = json.load(open(os.path.join(d, 'items.json')))
FB = json.load(open(os.path.join(d, 'feedback.json'))) if os.path.exists(os.path.join(d, 'feedback.json')) else None
S = {s['id']: s for s in E['segmentos']}
for s in S.values(): s['en'] = [e.lstrip('¶') for e in s['enunciados']]
fails = []; warns = []
OPN = {'Gen': 'generalización', 'Eli': 'elisión', 'Adi': 'adición', 'Int': 'integración', 'Part': 'particularización'}
def render(seg, o):
    t, e = (o['t'], o['e']) if isinstance(o, dict) else (o, None)
    hits = [i+1 for i, x in enumerate(seg['en']) if t in x]
    if e is None:
        if len(hits) != 1: fails.append(f'fragmento "{t}" aparece en enunciados {hits}'); e = hits[0] if hits else 0
        else: e = hits[0]
    x = seg['en'][e-1]; k = x.find(t)
    if k < 0: fails.append(f'"{t}" no está en ({e})'); return t, e
    if x.count(t) > 1: warns.append(f'"{t}" repetido dentro de ({e})')
    pre = '' if (k == 0 and not x[:1].islower()) else '... '  # enunciado que continúa una oración: lleva ... como en el oficial
    end = k+len(t) == len(x)
    suf = '' if (end and x.rstrip()[-1:] in '.?!»') else '...'  # el oficial pone ... si el enunciado no cierra oración
    return f'{pre}{t}{suf} ({e})', e
out = []
for it in I:
    seg = S[it['seg']]; n = it['n']
    a, b = seg['items']
    if not a <= n <= b: fails.append(f'{n}: fuera del rango del segmento')
    m = re.search(r'del (\d+) al (\d+)', it['stem'])
    if 'opts' in it:
        R = [render(seg, o) for o in it['opts']]
        nums = [e for _, e in R]
        if nums != sorted(nums): fails.append(f'{n}: opciones no ordenadas por enunciado {nums}')
        if m and not all(int(m[1]) <= e <= int(m[2]) for e in nums): fails.append(f'{n}: opción fuera del tramo {m[1]}-{m[2]}: {nums}')
        if len({x for x, _ in R}) < 4: fails.append(f'{n}: opciones repetidas')
        opts = [x for x, _ in R]
    else:
        opts = it['titles']
        L = [len(x.split()) for x in opts]
        if max(L) - min(L) > 3: warns.append(f'{n}: títulos desparejos {L}')
    w = [len(x.split()) for x in opts]
    lens = len(it['stem'].split())
    if not 18 <= lens <= 34: warns.append(f'{n}: enunciado de {lens} palabras (CB 21-31)')
    if FB:
        f = FB[n-1]
        if f'Este ejercicio es de {OPN[it["op"]]}' not in f and f'Este es un ejercicio de {OPN[it["op"]]}' not in f: fails.append(f'{n}: retro no clasifica como {OPN[it["op"]]}')
        if f'opción ({it["key"]})' not in f: fails.append(f'{n}: retro no nombra la opción ({it["key"]})')
        for L_ in 'ABCD':
            if L_ != it['key'] and f'({L_})' not in f: fails.append(f'{n}: retro no descarta ({L_})')
    out.append((it, opts, w))
# solapes entre ítems: un fragmento contenido en otro o 4+ palabras seguidas en común
def toks(x): return re.findall(r'\w+', x.lower())
frs = [(it['n'], it['seg'], (o['t'] if isinstance(o, dict) else o)) for it in I if 'opts' in it for o in it['opts']]
for i in range(len(frs)):
    for j in range(i+1, len(frs)):
        (n1, s1, a), (n2, s2, b) = frs[i], frs[j]
        if n1 == n2 or s1 != s2: continue
        ta, tb = toks(a), toks(b)
        grams = lambda t: {tuple(t[k:k+4]) for k in range(len(t)-3)}
        if a in b or b in a or (grams(ta) & grams(tb)): warns.append(f'solape entre ítems {n1} y {n2}: "{a}" / "{b}"')
from collections import Counter
C_ = Counter(i['key'] for i in I)
for L_ in 'ABCD':
    if len(I) == 25 and not 4 <= C_.get(L_, 0) <= 9: warns.append(f'letra {L_} sale {C_.get(L_, 0)} veces (rango 4-9)')
print('Clave:', ''.join(i['key'] for i in I), dict(sorted(Counter(i['key'] for i in I).items())))
print('Operaciones:', dict(Counter(i['op'] for i in I)))
for it, opts, w in out: print(f"{it['n']:>2} {it['op']:<4} {it['key']} stem={len(it['stem'].split())} opts={w}")
for x in warns: print('AVISO', x)
for x in fails: print('FALLA', x)
if fails: sys.exit(1)
# ---------- salidas
def md_it(s): return re.sub(r'_([^_]+)_', r'*\1*', s)
def plain(s): return s.replace('_', '')
nombre = E['nombre']
alumno = []; md = [f"# {E['titulo']}", '', '> **Cómo mostrar este archivo en la web:** el bloque "Cuadernillo" es lo que ve el estudiante; "Clave" y "Retroalimentación" se muestran solo después de que responda. Los números entre paréntesis del texto son parte del formato (numeran los enunciados). Las letras cursivas del texto son del autor.', '',
      f"**Parte 2 · {E['tiempo_min']} minutos · {len(I)} ejercicios**", '',
      '**NOTA:** Los textos para esta prueba se tomaron de material impreso que presenta planteamientos para el análisis o evaluación. Las ideas contenidas en las lecturas son responsabilidad exclusiva de sus autores.', '',
      '**INSTRUCCIONES:** Seleccione la MEJOR respuesta para cada uno de los ejercicios; luego llene el espacio de la letra correspondiente en la hoja de respuestas. Lea cuidadosamente.', '', '## Cuadernillo', '']
for s in E['segmentos']:
    a, b = s['items']
    head = f"Utilice el siguiente texto (Segmento {s['id']}) para contestar los ejercicios del {a} al {b}."
    paras = [[]]
    for i, e in enumerate(s['enunciados']):
        if e.startswith('¶'): paras.append([])
        paras[-1].append(f"({i+1}) {e.lstrip('¶')}")
    md += [f"### Segmento {s['id']}", '', f"*{head}*", ''] + [' ' + md_it(' '.join(p)) + '\n' for p in paras]
    alumno += [head, s['id']] + [plain(' '.join(p)) for p in paras] + ['']
    for it, opts, w in out:
        if it['seg'] != s['id']: continue
        md += [f"**{it['n']}.** {it['stem']}", ''] + [f"{L}) {md_it(o)}  " for L, o in zip('ABCD', opts)] + ['']
        alumno += [f"{it['n']}. {it['stem']}"] + [f"{L}) {plain(o)}" for L, o in zip('ABCD', opts)] + ['']
md += ['**DETÉNGASE**', '', 'Si termina antes de que se le avise, repase esta sección únicamente. No trabaje en ninguna otra parte de la prueba.', '']
alumno += ['DETÉNGASE']
md += ['## Clave', '', ' · '.join(f"{i['n']} {i['key']}" for i in I), '', '## Retroalimentación', '']
if FB:
    for it, f in zip(I, FB):
        frs = [(o['t'] if isinstance(o, dict) else o) for o in it.get('opts', [])] + it.get('titles', [])
        for fr in ([] if '*' in f else sorted({x.replace('_', '').rstrip('.,;:') for x in frs}, key=len, reverse=True)):
            if fr and fr in f and f'*{fr}' not in f: f = f.replace(fr, f'*{fr}*', 1)
        md += [f"**{it['n']}. Respuesta correcta: ({it['key']})**", '', f, '']
md += ['## Fuentes de los textos', '', 'Textos reales copiados palabra por palabra de la edición indicada (se conserva su ortografía); solo se recortó por párrafos y se numeraron los enunciados.', '']
md += [f"- Segmento {s['id']}: {s['autor']}, {s['obra']}. {s['edicion']}." for s in E['segmentos']]
open(os.path.join(d, nombre + '.md'), 'w').write('\n'.join(md) + '\n')
open(os.path.join(d, 'alumno.txt'), 'w').write('\n'.join(alumno) + '\n')
# ---------- PDF (carta, 2 columnas), solo con --pdf
if '--pdf' not in sys.argv: print('OK md'); sys.exit(0)
import pymupdf as fitz
F = '/usr/share/fonts/truetype/liberation/'
css = f"""@font-face {{font-family: S; src: url({F}LiberationSerif-Regular.ttf);}}
@font-face {{font-family: S; font-style: italic; src: url({F}LiberationSerif-Italic.ttf);}}
@font-face {{font-family: S; font-weight: bold; src: url({F}LiberationSerif-Bold.ttf);}}
@font-face {{font-family: A; src: url({F}LiberationSans-Regular.ttf);}}
@font-face {{font-family: A; font-weight: bold; src: url({F}LiberationSans-Bold.ttf);}}
* {{font-family: S; font-size: 10pt; line-height: 1.2;}}
p {{margin: 0 0 4pt 0; text-align: justify;}} .t {{text-indent: 12pt; margin:0;}}
.h {{font-family: A; font-size: 9pt; margin: 6pt 0 6pt 0; text-align:left;}}
.seg {{text-align:center; font-weight:bold; margin: 2pt 0 4pt 0;}}
.n {{font-family: A; font-weight: bold; font-size: 11pt; margin: 10pt 0 2pt 0;}}
.o {{margin: 0 0 1pt 14pt; text-indent: -14pt; text-align:left;}}
.cab {{font-family: A; font-weight:bold; font-size: 14pt; text-align:center;}} .c2 {{font-family:A; text-align:center;}}"""
def h(s): return re.sub(r'_([^_]+)_', r'<i>\1</i>', s.replace('&', '&amp;').replace('<', '&lt;'))
html = [f'<p class="cab">Parte 2</p><p class="c2">{E["tiempo_min"]} minutos · {len(I)} ejercicios</p>',
        '<p class="h"><b>NOTA</b><br/>Los textos para esta prueba se tomaron de material impreso que presenta planteamientos para el análisis o evaluación. Las ideas contenidas en las lecturas son responsabilidad exclusiva de sus autores.</p>',
        '<p class="h"><b>INSTRUCCIONES</b><br/>Seleccione la MEJOR respuesta para cada uno de los ejercicios; luego llene el espacio de la letra correspondiente en la hoja de respuestas. Lea cuidadosamente.</p>']
for s in E['segmentos']:
    a, b = s['items']
    html.append(f'<p class="h">Utilice el siguiente texto (Segmento {s["id"]}) para contestar los ejercicios del {a} al {b}.</p><p class="seg">{s["id"]}</p>')
    paras = [[]]
    for i, e in enumerate(s['enunciados']):
        if e.startswith('¶'): paras.append([])
        paras[-1].append(f"({i+1}) {h(e.lstrip('¶'))}")
    html += [f'<p class="t">{" ".join(p)}</p>' for p in paras]
    for it, opts, w in out:
        if it['seg'] != s['id']: continue
        html.append(f'<p class="n">{it["n"]}</p><p style="text-align:left">{h(it["stem"])}</p>' + ''.join(f'<p class="o">{L})&#160;&#160;{h(o)}</p>' for L, o in zip('ABCD', opts)))
html.append('<p class="cab" style="margin-top:14pt">DETÉNGASE</p><p class="c2">Si termina antes de que se le avise, repase esta sección únicamente.</p>')
story = fitz.Story(html=''.join(html), user_css=css)
pdfp = os.path.join(d, nombre + '_estudiante.pdf')
wr = fitz.DocumentWriter(pdfp)
W, H = 612, 792; cols = [fitz.Rect(45, 55, 298, 745), fitz.Rect(314, 55, 567, 745)]
more = 1; pg = 0
while more:
    dev = wr.begin_page(fitz.Rect(0, 0, W, H))
    for r in cols:
        if not more: break
        more, _ = story.place(r); story.draw(dev)
    wr.end_page(); pg += 1
wr.close()
doc = fitz.open(pdfp)
for i, p in enumerate(doc):
    p.draw_line((306, 50), (306, 750), width=0.5)
    p.insert_text((W/2-110, H-25), 'Prueba de Redacción (formato PAA). Uso interno KEY INSTITUTE.', fontsize=7, fontname='helv')
    p.insert_text((W-60, H-25), str(i+1), fontsize=8, fontname='helv')
    p.insert_text((W-115, H-40) if i < len(doc)-1 else (0, 0), 'SIGA EN LA PRÓXIMA PÁGINA' if i < len(doc)-1 else '', fontsize=7, fontname='hebo')
doc.saveIncr()
print('OK', pdfp, pg, 'páginas')
