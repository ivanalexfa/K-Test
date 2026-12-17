"""Utilidades compartidas por las herramientas de paa-lectura (formato de proyecto único)."""
import json, os, re, sys, math, hashlib
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

# Resolución de fuentes: PAA_FONT_DIR, Liberation en Linux, o Windows (mismo nombre / equivalente métrico).
_WIN_EQUIV = {
    'LiberationSerif-Regular.ttf': 'times.ttf', 'LiberationSerif-Italic.ttf': 'timesi.ttf',
    'LiberationSerif-Bold.ttf': 'timesbd.ttf', 'LiberationSerif-BoldItalic.ttf': 'timesbi.ttf',
    'LiberationSans-Regular.ttf': 'arial.ttf', 'LiberationSans-Bold.ttf': 'arialbd.ttf',
    'LiberationSans-Italic.ttf': 'ariali.ttf', 'LiberationSans-BoldItalic.ttf': 'arialbi.ttf',
}
def font_path(name):
    dirs = []
    if os.environ.get('PAA_FONT_DIR'): dirs.append(os.environ['PAA_FONT_DIR'])
    dirs.append('/usr/share/fonts/truetype/liberation/')
    dirs.append('C:/Windows/Fonts')
    if os.environ.get('LOCALAPPDATA'): dirs.append(os.path.join(os.environ['LOCALAPPDATA'], 'Microsoft', 'Windows', 'Fonts'))
    for n in (name, _WIN_EQUIV.get(name)):
        if not n: continue
        for dd in dirs:
            f = os.path.join(dd, n)
            if os.path.isfile(f): return f.replace('\\', '/')
    die(f'no se encontró la fuente {name}. Defina PAA_FONT_DIR con una carpeta que la contenga, instale '
        f'Liberation en /usr/share/fonts/truetype/liberation/, o en Windows use {_WIN_EQUIV.get(name)} en C:/Windows/Fonts.')
COL_W = 232.5
INDENT_PT = 18
TIPOS = ('prosa', 'poema', 'doble_A', 'doble_B')
CATS = ('Vocab', 'Ideas', 'AII', 'Evid', 'Lit', 'Cuant')

# Los cinco nombres de componente de la Guía (y el de evidencia, que es AII).
NOMBRE_GUIA = {
    'Vocab': 'vocabulario en contexto',
    'Ideas': 'ideas explícitas e implícitas',
    'AII': 'análisis, interpretación e inferencias',
    'Evid': 'análisis, interpretación e inferencias',
    'Cuant': 'análisis de información cuantitativa o de gráficos',
    'Lit': 'análisis literario',
}
NOMBRE_LEGACY = {  # nombres usados por prueba-completa-1 antes de este formato
    'Ideas': 'ideas principales y secundarias',
    'Cuant': 'razonamiento cuantitativo',
    'Lit': 'lenguaje literario',
}
def nombre_componente(cat):  # para tablas del md (capitalizado)
    n = NOMBRE_GUIA[cat]
    n = n[0].upper() + n[1:]
    return n + (' (evidencia)' if cat == 'Evid' else '')

EVID = ("En este ejercicio de análisis, interpretación e inferencias se evalúa la "
        "identificación de evidencias en el texto para validar las inferencias.")
WORD = re.compile(r"[\wáéíóúüñÁÉÍÓÚÑ%]+")
def W(s): return len(WORD.findall(s))
def norm(s): return re.sub(r'\s+', ' ', s)

def die(msg):
    print('ERROR:', msg); sys.exit(2)

class Proyecto:
    def __init__(self, d):
        self.dir = os.path.abspath(d)
        p = os.path.join(self.dir, 'examen.json')
        if not os.path.isfile(p): die(f'falta {p}')
        self.ex = json.load(open(p, encoding='utf-8'))
        self.nombre = self.ex.get('nombre') or re.sub(r'\W+', '_', os.path.basename(self.dir)).strip('_')
        self.lect = self.ex['lecturas']
        self.by_id = {r['id']: r for r in self.lect}
        if len(self.by_id) != len(self.lect): die('ids de lectura repetidos en examen.json')
        for r in self.lect:
            if r.get('tipo') not in TIPOS: die(f"lectura {r.get('id')}: tipo inválido {r.get('tipo')!r}")
        ip = os.path.join(self.dir, 'items.json')
        self.items = json.load(open(ip, encoding='utf-8')) if os.path.isfile(ip) else None
        fp = os.path.join(self.dir, 'feedback.json')
        self.fb = json.load(open(fp, encoding='utf-8')) if os.path.isfile(fp) else None

    def path(self, *a): return os.path.join(self.dir, *a)

    # ---- textos ----
    def paras(self, r):
        raw = open(self.path(r['archivo']), encoding='utf-8').read()
        return [p.strip() for p in raw.split('\n\n') if p.strip()]
    def texto_palabras(self, r):
        return [w for p in self.paras(r) for w in p.split()]
    def notas_texto(self):
        return [r['nota']['nota'] for r in self.lect if r.get('nota')]

    # ---- grupos (la lectura doble A+B comparte encabezado, ítems y numeración) ----
    def grupos(self):
        out, i = [], 0
        while i < len(self.lect):
            r = self.lect[i]
            if r['tipo'] == 'doble_A':
                if i + 1 >= len(self.lect) or self.lect[i + 1]['tipo'] != 'doble_B':
                    die(f"{r['id']}: doble_A debe ir seguida de doble_B")
                out.append([r, self.lect[i + 1]]); i += 2
            elif r['tipo'] == 'doble_B':
                die(f"{r['id']}: doble_B sin doble_A previa")
            else:
                out.append([r]); i += 1
        return out
    def par_id(self, rA):
        return rA.get('par') or rA['id'][:-1]
    def rango(self, g):
        return tuple(g[0]['items'])
    def items_de(self, g):
        a, b = self.rango(g)
        return [x for x in self.items if a <= x['n'] <= b]
    def etiqueta(self, g):  # número de lectura en la clave del md
        return self.grupos().index(g) + 1

    # ---- maquetación ----
    def lines_path(self): return self.path('lines.json')
    def lines(self):
        p = self.lines_path()
        if not os.path.isfile(p): die('falta lines.json: corre lay.py primero')
        L = json.load(open(p, encoding='utf-8'))
        for r in self.lect:
            lay, _ = layout(self, r)
            if L.get(r['id']) != lay:
                die(f"lines.json desactualizado para {r['id']}: corre lay.py de nuevo")
        return L
    def offsets(self, L):
        off, o = {}, {}
        for g in self.grupos():
            n = 1
            for r in g:
                off[r['id']] = n
                n += sum(1 for l in L[r['id']] if l.strip())
        return off
    def lines_of(self, L, lect):
        """Lista indexable por número de línea (índice 0 = None) para la referencia `lect` de un ítem."""
        if lect in self.by_id:
            r = self.by_id[lect]
            if r['tipo'] in ('doble_A', 'doble_B'):
                g = next(g for g in self.grupos() if r in g)
                return [None] + [l for x in g for l in L[x['id']] if l.strip()]
            return [None] + [l for l in L[lect] if l.strip()]
        for g in self.grupos():
            if len(g) == 2 and self.par_id(g[0]) == lect:
                return [None] + [l for x in g for l in L[x['id']] if l.strip()]
        return None

def fuente_text(r):
    if 'completo' in r['fragmento']:
        return f"Fuente: {r['autor']}, “{r['titulo']}” ({r['fragmento']}), sin modificaciones, verificable en: {r['url']}"
    ob = ', ' + r['obra'] if r.get('obra') else ''
    if r.get('tipo') == 'poema':
        # En poemas, el número de estrofas o versos del fragmento delataría el ítem de composición.
        return f"Fuente: {r['autor']}, “{r['titulo']}”{ob}. Fragmento, sin modificaciones, verificable en: {r['url']}"
    return f"Fuente: {r['autor']}, “{r['titulo']}”{ob}. Fragmento ({r['fragmento']}), sin modificaciones, verificable en: {r['url']}"

def encabezado(g, a, b):
    t = g[0]['tipo']
    if t == 'doble_A': fin = 'las siguientes lecturas y la relación entre ellas:'
    elif t == 'poema': fin = 'el siguiente texto:'
    else: fin = 'la siguiente lectura:'
    return f'Los ejercicios del {a} al {b} se basan en {fin}'

# ---- fuentes tipográficas / maquetación greedy ----
_FONTS = {}
def font(name):
    import pymupdf
    if name not in _FONTS:
        _FONTS[name] = pymupdf.Font(fontfile=font_path(name))
    return _FONTS[name]

def layout(proj, r):
    """-> (lines, starts). Prosa: corte greedy; poema: un verso por línea y '' entre estrofas (también al final)."""
    F = font('LiberationSerif-Regular.ttf')
    ps = proj.paras(r)
    out, starts = [], set()
    if r['tipo'] == 'poema':
        raw = open(proj.path(r['archivo']), encoding='utf-8').read()
        for st in [s for s in raw.split('\n\n') if s.strip()]:
            for v in st.strip().split('\n'):
                out.append(v.rstrip())
            out.append('')
        return out, starts
    for i, p in enumerate(ps):
        cur, first = '', True
        starts.add(len(out)) if i > 0 else None
        for t in p.split():
            wd = COL_W - (INDENT_PT if i > 0 and first else 0)
            c = (cur + ' ' + t) if cur else t
            if F.text_length(c, 10) <= wd: cur = c
            else:
                if cur: out.append(cur)
                cur = t; first = False
        out.append(cur)
    return out, starts

def para_starts(proj, r):
    return layout(proj, r)[1]

def marca_nota(proj, r, lines, off):
    """Devuelve (lines con ¹, número de línea global de la marca) o (lines, None)."""
    n = r.get('nota')
    if not n: return list(lines), None
    out, hit = list(lines), None
    pat = re.compile(r'(?<!\w)' + re.escape(n['palabra']) + r'(?!\w)')
    num = off - 1
    cand = []
    for i, l in enumerate(out):
        if l.strip(): num += 1
        cand.append((i, num))
    for i, num in cand:
        if n.get('linea') and num != n['linea']: continue
        m = pat.search(out[i])
        if m:
            out[i] = out[i][:m.end()] + '¹' + out[i][m.end():]
            hit = num; break
    return out, hit

def grafica_eje(g):
    mx = max(v for _, v in g['barras'])
    step = 10 if mx <= 70 else (20 if mx <= 140 else 50 if mx <= 350 else 100)
    top = math.ceil(mx / step) * step
    return top, step

def sha16_parrafos(proj, r):
    return [hashlib.sha256(p.encode()).hexdigest()[:16] for p in proj.paras(r)]


# Descargo en el cuadernillo (decisión de Soham, 17/12/2026; como hace el College Board)
DESCARGO_TEXTOS = 'Las ideas y opiniones expresadas en los textos pertenecen a sus autores y no representan necesariamente las de KEY INSTITUTE. Los textos son propiedad de sus autores y se citan con fines educativos.'
DESCARGO_MARCA = 'PAA es una marca del College Board, que no está afiliado a KEY INSTITUTE ni respalda este material.'
