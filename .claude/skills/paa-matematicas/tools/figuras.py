#!/usr/bin/env python3
"""figuras.py <carpeta>: dibuja img/fig_NN.png para cada ítem con 'fig' en items.json, y img/referencia.png.
Las figuras salen de los mismos datos que la clave (campo fig = {"tipo": ..., parámetros}).
Estilo de la prueba oficial: línea negra fina, gris para lo sombreado, letras de puntos en cursiva serif."""
import sys, os, json, math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon, Circle, Wedge, Rectangle, Arc, Ellipse
plt.rcParams.update({'font.family': 'serif', 'font.serif': ['Times New Roman', 'DejaVu Serif'], 'mathtext.fontset': 'dejavuserif', 'font.size': 11})
GRIS = '#8c8c8c'; GRIS_C = '#d0d0d0'; LW = 1.1

def nueva(w=3.4, h=2.4):
    fig, ax = plt.subplots(figsize=(w, h), dpi=200); ax.set_aspect('equal'); ax.axis('off'); return fig, ax
def guardar(fig, p):
    fig.savefig(p, bbox_inches='tight', pad_inches=0.06, facecolor='white'); plt.close(fig)
def it(s): return f'$\\mathit{{{s}}}$' if s and s.isalpha() and len(s) == 1 else s
def angulo_recto(ax, P, u, v, s):
    u = (u[0]/math.hypot(*u), u[1]/math.hypot(*u)); v = (v[0]/math.hypot(*v), v[1]/math.hypot(*v))
    a = (P[0]+u[0]*s, P[1]+u[1]*s); b = (a[0]+v[0]*s, a[1]+v[1]*s); c = (P[0]+v[0]*s, P[1]+v[1]*s)
    ax.plot([a[0], b[0], c[0]], [a[1], b[1], c[1]], 'k', lw=0.8)
def arco(ax, P, r, t1, t2, lw=0.8):
    ax.add_patch(Arc(P, 2*r, 2*r, theta1=t1, theta2=t2, lw=lw))

# ---------------- tipos ----------------
def recta(f, p):
    lo, hi = f['min'], f['max']; fig, ax = plt.subplots(figsize=(3.4, 0.75), dpi=200); ax.axis('off')
    ax.annotate('', xy=(hi+0.7, 0), xytext=(lo-0.7, 0), arrowprops=dict(arrowstyle='<|-|>', lw=LW, color='k', mutation_scale=8))
    for k in range(lo, hi+1):
        ax.plot([k, k], [-0.12, 0.12], 'k', lw=LW)
        ax.text(k, -0.32, ('–' + str(-k)) if k < 0 else str(k), ha='center', va='top', fontsize=10)
    for m in f.get('marcas_medias', []):
        ax.plot([m, m], [-0.08, 0.08], 'k', lw=0.8)
    if 'punto' in f:
        x = f['punto']; ax.plot([x], [0], 'o', color='k', ms=4)
        if f.get('rotulo'): ax.text(x, 0.22, it(f['rotulo']), ha='center', va='bottom', fontsize=11)
    if 'rayo' in f:
        x = f['desde']; end = hi+0.6 if f['rayo'] == 'der' else lo-0.6
        ax.annotate('', xy=(end, 0), xytext=(x, 0), arrowprops=dict(arrowstyle='-|>', lw=3, color='k', mutation_scale=9))
        ax.plot([x], [0], 'o', ms=5.5, mfc='white' if f.get('abierto') else 'k', mec='k', mew=1.2, zorder=5)
    ax.set_xlim(lo-1, hi+1); ax.set_ylim(-0.7, 0.5); guardar(fig, p)

def digitos(f, p):
    fig, ax = plt.subplots(figsize=(1.6, 1.0), dpi=200); ax.axis('off')
    filas = f['filas']; W = max(len(r.replace(' ', '')) for r in filas)
    for i, r in enumerate(filas):
        toks = r.split(); y = -i
        for j, t in enumerate(reversed(toks)):
            x = W - j
            ax.text(x, y, it(t) if t.isalpha() else t, ha='center', va='center', fontsize=13)
    ax.plot([W - len(filas[-1].split()) + 0.4, W + 0.5], [-len(filas) + 1.5, -len(filas) + 1.5], 'k', lw=1)
    ax.set_xlim(0, W + 1); ax.set_ylim(-len(filas), 1); guardar(fig, p)

def puntos(f, p):
    cats, cn = f['categorias'], f['conteos']; eje = f.get('eje'); fig, ax = plt.subplots(figsize=(3.2, 1.6 + (0.25 if eje else 0)), dpi=200); ax.axis('off')
    n = len(cats); ax.plot([-0.6, n - 0.4], [0, 0], 'k', lw=LW)
    for x in [-0.6, n - 0.4]: ax.plot([x, x], [-0.12, 0.12], 'k', lw=LW)
    for i, (c, k) in enumerate(zip(cats, cn)):
        ax.plot([i, i], [-0.12, 0.12], 'k', lw=LW); ax.text(i, -0.3, c, ha='center', va='top', fontsize=10)
        for j in range(k): ax.text(i, 0.45 + 0.42*j, '×', ha='center', va='center', fontsize=12)
    if eje: ax.text((n - 1) / 2, -0.68, eje, ha='center', va='top', fontsize=9)  # rótulo opcional del eje
    ax.set_xlim(-0.8, n - 0.2); ax.set_ylim(-1.1 if eje else -0.8, 0.45 + 0.42*max(cn)); guardar(fig, p)

def barras(f, p):
    fig, ax = plt.subplots(figsize=(3.4, 2.3), dpi=200)
    x, v = f['cats'], f['vals']
    ax.bar(x, v, width=0.6, color=GRIS, edgecolor='k', lw=0.8, zorder=3)
    ax.set_ylim(0, f['ymax']); ax.set_yticks(range(0, f['ymax'] + 1)); ax.set_xticks(x)
    ax.yaxis.grid(True, ls=':', color='k', lw=0.5, zorder=0)
    for s in ['top', 'right']: ax.spines[s].set_visible(False)
    ax.set_xlabel(f['xlabel'], fontsize=9); ax.set_ylabel(f['ylabel'], fontsize=9)
    ax.set_title(f['titulo'], fontsize=10); ax.tick_params(labelsize=8)
    guardar(fig, p)

def tallo(f, p):
    filas = f['filas']; fig, ax = plt.subplots(figsize=(2.8, 0.32*len(filas) + 0.2), dpi=200); ax.axis('off')
    for i, (t, hs) in enumerate(filas):
        y = -i; ax.text(0, y, str(t), ha='right', va='center', fontsize=11)
        ax.text(0.5, y, '   '.join(str(h) for h in hs), ha='left', va='center', fontsize=11)
    ax.plot([0.25, 0.25], [0.5, -len(filas) + 0.5], 'k', lw=1)
    ax.set_xlim(-0.6, 6); ax.set_ylim(-len(filas) + 0.3, 0.6); guardar(fig, p)

def plano(f, p):
    a = f.get('lim', 5); fig, ax = plt.subplots(figsize=(2.6, 2.6), dpi=200); ax.set_aspect('equal'); ax.axis('off')
    for k in range(-a, a + 1):
        ax.plot([k, k], [-a, a], color='k', lw=0.3, ls=':'); ax.plot([-a, a], [k, k], color='k', lw=0.3, ls=':')
    ax.annotate('', xy=(a + 0.8, 0), xytext=(-a - 0.8, 0), arrowprops=dict(arrowstyle='<|-|>', lw=1, color='k', mutation_scale=7))
    ax.annotate('', xy=(0, a + 0.8), xytext=(0, -a - 0.8), arrowprops=dict(arrowstyle='<|-|>', lw=1, color='k', mutation_scale=7))
    ax.text(a + 0.9, 0, it('x'), va='center', fontsize=9); ax.text(0, a + 0.95, it('y'), ha='center', fontsize=9)
    for k in range(-a, a + 1):
        if k == 0: continue
        ax.plot([k, k], [-0.12, 0.12], 'k', lw=0.8); ax.plot([-0.12, 0.12], [k, k], 'k', lw=0.8)
        ax.text(k, -0.25, ('–' + str(-k)) if k < 0 else str(k), ha='center', va='top', fontsize=6)
        ax.text(-0.25, k, ('–' + str(-k)) if k < 0 else str(k), ha='right', va='center', fontsize=6)
    for x, y, lab in f.get('puntos', []):
        ax.plot([x], [y], 'ko', ms=3); ax.text(x + 0.15, y - 0.35, lab, ha='left', va='top', fontsize=7.5)
    guardar(fig, p)

def tri45(f, p):
    # triángulo rectángulo isósceles con la hipotenusa arriba (horizontal) y el ángulo recto abajo
    fig, ax = nueva(3.0, 1.7); A, B, C = (0, 1), (2, 1), (1, 0)
    ax.add_patch(Polygon([A, B, C], closed=True, fill=False, lw=LW))
    angulo_recto(ax, C, (A[0]-C[0], A[1]-C[1]), (B[0]-C[0], B[1]-C[1]), 0.09)
    ax.text(1, 1.06, it(f['hip']), ha='center', va='bottom', fontsize=11)
    ax.text(0.42, 0.42, f['cateto'], ha='right', va='center', fontsize=11)
    arco(ax, B, 0.22, 180, 225); ax.text(1.68, 0.93, '45°', ha='center', va='top', fontsize=9)
    ax.set_xlim(-0.1, 2.1); ax.set_ylim(-0.1, 1.25); guardar(fig, p)

def inscrito(f, p):
    # círculo inscrito en un cuadrado, con diámetros horizontal y vertical; se sombrean un sector y la esquina opuesta
    fig, ax = nueva(2.2, 2.2); r = 1
    ax.add_patch(Rectangle((-r, -r), 2*r, 2*r, fill=False, lw=LW))
    q = {'NE': (0, 90), 'NO': (90, 180), 'SO': (180, 270), 'SE': (270, 360)}
    esq = {'NE': (r, r), 'NO': (-r, r), 'SO': (-r, -r), 'SE': (r, -r)}
    s = f['sector']; t1, t2 = q[s]; ax.add_patch(Wedge((0, 0), r, t1, t2, color=GRIS, lw=0))
    e = f['esquina']; ex, ey = esq[e]; t1e, t2e = q[e]
    import numpy as np
    th = np.linspace(math.radians(t1e), math.radians(t2e), 60)
    arcpts = [(r*math.cos(t), r*math.sin(t)) for t in th]
    xs = [p_[0] for p_ in arcpts]; ys = [p_[1] for p_ in arcpts]
    # región de la esquina: entre el arco y el vértice del cuadrado
    poly = [(math.copysign(r, ex), 0)] + [(x, y) for x, y in zip(xs, ys)] if False else None
    pts = [(ex, ey)]
    a1 = (r*math.cos(math.radians(t1e)), r*math.sin(math.radians(t1e)))
    pts = [a1] + arcpts + [(r*math.cos(math.radians(t2e)), r*math.sin(math.radians(t2e))), (ex, ey)]
    ax.add_patch(Polygon(pts, closed=True, color=GRIS, lw=0))
    ax.add_patch(Circle((0, 0), r, fill=False, lw=LW))
    ax.plot([-r, r], [0, 0], 'k', lw=LW); ax.plot([0, 0], [-r, r], 'k', lw=LW)
    ax.plot([0], [0], 'ko', ms=3)  # centro: el rótulo marca el radio, no el lado
    lx = f.get('rotulo_en', 'E'); ax.text(0.5*r if lx == 'E' else -0.5*r, 0.04, f['r'], ha='center', va='bottom', fontsize=10)
    ax.set_xlim(-1.1, 1.1); ax.set_ylim(-1.1, 1.1); guardar(fig, p)

def cuadrado_poligono(f, p):
    # cuadrado de lado 4 (unidades de dibujo) con un polígono sombreado dado por puntos en ese sistema
    fig, ax = nueva(2.3, 2.3); s = 4
    ax.add_patch(Rectangle((0, 0), s, s, fill=False, lw=LW))
    for g in f.get('guias', []):  # segmentos punteados (diagonal para mostrar el centro)
        ax.plot([g[0], g[2]], [g[1], g[3]], 'k:', lw=0.8)
    pts = [tuple(x) for x in f['poligono']]
    ax.add_patch(Polygon(pts, closed=True, facecolor=GRIS, edgecolor='k', lw=LW))
    for g in f.get('iguales', []):  # [x1, y1, x2, y2, n]: n rayitas de congruencia en el punto medio
        x1, y1, x2, y2 = g[:4]; k = g[4] if len(g) > 4 else 1
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2; L = math.hypot(x2 - x1, y2 - y1); ux, uy = (x2 - x1) / L, (y2 - y1) / L
        for j in range(k):
            o = (j - (k - 1) / 2) * 0.12; cx, cy = mx + ux * o, my + uy * o
            ax.plot([cx - uy * 0.13, cx + uy * 0.13], [cy + ux * 0.13, cy - ux * 0.13], 'k', lw=0.9)
    for (x, y), lab, (dx, dy) in zip(pts, f['rotulos'], f.get('desp', [(0, 0)]*len(pts))):
        ax.plot([x], [y], 'ko', ms=2.5)
        if lab: ax.text(x + dx, y + dy, it(lab), ha='center', va='center', fontsize=10)
    ax.set_xlim(-0.4, s + 0.4); ax.set_ylim(-0.4, s + 0.4); guardar(fig, p)

def referencia(p):
    fig, ax = nueva(2.0, 1.3); A, B, C, D = (0, 0), (2.4, 0), (1.5, 1.4), (1.5, 0)
    ax.add_patch(Polygon([A, B, C], closed=True, fill=False, lw=LW)); ax.plot([C[0], D[0]], [C[1], D[1]], 'k--', lw=0.9)
    angulo_recto(ax, D, (-1, 0), (0, 1), 0.12)
    for P, lab, dx, dy in [(A, 'A', -0.1, -0.12), (B, 'B', 0.1, -0.12), (C, 'C', 0, 0.14), (D, 'D', 0, -0.15)]:
        ax.text(P[0] + dx, P[1] + dy, it(lab), ha='center', va='center', fontsize=10)
    ax.set_xlim(-0.3, 2.7); ax.set_ylim(-0.3, 1.6); guardar(fig, p)

def formulario(p):
    """Recuadro de fórmulas de la hoja de referencia (prueba de práctica, pág. 20)."""
    fig, ax = plt.subplots(figsize=(7.2, 1.45), dpi=200); ax.set_aspect('equal'); ax.axis('off')
    ax.add_patch(Rectangle((-0.2, -0.95), 16.0, 2.2, fill=False, lw=LW))
    fs = 7.5; y0 = -0.85
    # círculo
    ax.add_patch(Circle((0.6, 0.45), 0.45, fill=False, lw=0.9)); ax.plot([0.6], [0.45], 'ko', ms=1.8)
    ax.plot([0.6, 1.0], [0.45, 0.66], 'k', lw=0.8); ax.text(0.85, 0.66, it('r'), fontsize=fs)
    ax.text(0.6, -0.35, '$A=\\pi r^2$', ha='center', fontsize=fs); ax.text(0.6, -0.75, '$C=2\\pi r$', ha='center', fontsize=fs)
    # rectángulo
    ax.add_patch(Rectangle((1.5, 0.1), 1.1, 0.65, fill=False, lw=0.9)); ax.text(2.05, 0.82, it('l'), ha='center', fontsize=fs); ax.text(2.7, 0.38, it('a'), fontsize=fs)
    ax.text(2.05, y0+0.3, '$A=la$', ha='center', fontsize=fs)
    # triángulo
    ax.add_patch(Polygon([(3.1, 0.1), (4.4, 0.1), (3.6, 0.85)], closed=True, fill=False, lw=0.9)); ax.plot([3.6, 3.6], [0.1, 0.85], 'k--', lw=0.7)
    angulo_recto(ax, (3.6, 0.1), (1, 0), (0, 1), 0.08); ax.text(3.66, 0.42, it('h'), fontsize=fs); ax.text(3.75, -0.12, it('b'), ha='center', fontsize=fs)
    ax.text(3.75, y0+0.3, '$A=\\frac{1}{2}bh$', ha='center', fontsize=fs)
    # prisma
    ax.add_patch(Polygon([(4.8, 0.1), (5.9, 0.1), (5.9, 0.55), (4.8, 0.55)], closed=True, fill=False, lw=0.9))
    ax.add_patch(Polygon([(4.8, 0.55), (5.1, 0.8), (6.2, 0.8), (5.9, 0.55)], closed=True, fill=False, lw=0.9)); ax.plot([5.9, 6.2, 6.2], [0.1, 0.35, 0.8], 'k', lw=0.9)
    ax.text(5.35, -0.12, it('l'), ha='center', fontsize=fs); ax.text(6.25, 0.55, it('h'), fontsize=fs); ax.text(6.1, 0.12, it('a'), fontsize=fs)
    ax.text(5.5, y0+0.3, '$V=lah$', ha='center', fontsize=fs)
    # cilindro
    ax.add_patch(Ellipse((7.3, 0.85), 1.1, 0.3, fill=False, lw=0.9)); ax.add_patch(Arc((7.3, 0.1), 1.1, 0.3, theta1=180, theta2=360, lw=0.9))
    ax.plot([6.75, 6.75], [0.1, 0.85], 'k', lw=0.9); ax.plot([7.85, 7.85], [0.1, 0.85], 'k', lw=0.9)
    ax.plot([7.3, 7.85], [0.85, 0.85], 'k', lw=0.7); ax.plot([7.3], [0.85], 'ko', ms=1.5); ax.text(7.55, 0.9, it('r'), fontsize=fs); ax.text(7.92, 0.45, it('h'), fontsize=fs)
    ax.text(7.3, y0+0.3, '$V=\\pi r^2h$', ha='center', fontsize=fs)
    # pitágoras
    ax.add_patch(Polygon([(9.20, 0.1), (10.20, 0.1), (9.20, 0.85)], closed=True, fill=False, lw=0.9)); angulo_recto(ax, (9.20, 0.1), (1, 0), (0, 1), 0.08)
    ax.text(9.08, 0.45, it('a'), ha='right', fontsize=fs); ax.text(9.70, -0.12, it('b'), ha='center', fontsize=fs); ax.text(9.78, 0.55, it('c'), fontsize=fs)
    ax.text(9.70, y0+0.3, '$c^2=a^2+b^2$', ha='center', fontsize=fs)
    # 30-60-90
    ax.add_patch(Polygon([(11.30, 0.1), (12.90, 0.1), (12.90, 1.02)], closed=True, fill=False, lw=0.9)); angulo_recto(ax, (12.90, 0.1), (-1, 0), (0, 1), 0.08)
    ax.text(11.65, 0.16, '30°', fontsize=6.5); ax.text(12.55, 0.72, '60°', fontsize=6.5); ax.text(11.90, 0.72, '$2x$', fontsize=fs); ax.text(12.98, 0.5, it('x'), fontsize=fs)
    ax.text(12.10, -0.16, '$\\sqrt{3}x$', ha='center', fontsize=fs)
    # 45-45-90
    ax.add_patch(Polygon([(14.20, 0.1), (15.10, 0.1), (14.20, 1.0)], closed=True, fill=False, lw=0.9)); angulo_recto(ax, (14.20, 0.1), (1, 0), (0, 1), 0.08)
    ax.text(14.10, 0.5, it('s'), ha='right', fontsize=fs); ax.text(14.65, -0.12, it('s'), ha='center', fontsize=fs); ax.text(14.75, 0.6, '$\\sqrt{2}s$', fontsize=fs)
    ax.text(14.28, 0.78, '45°', fontsize=6.5); ax.text(14.75, 0.16, '45°', fontsize=6.5)
    ax.text(13.3, y0+0.3, 'Triángulos rectángulos', ha='center', fontsize=fs)
    ax.set_xlim(-0.3, 15.9); ax.set_ylim(-1.0, 1.3); guardar(fig, p)

TIPOS = {k: v for k, v in globals().items() if callable(v) and k in
         ['recta', 'digitos', 'puntos', 'barras', 'tallo', 'plano', 'tri45', 'inscrito', 'cuadrado_poligono']}

if __name__ == '__main__':
    d = sys.argv[1]; os.makedirs(os.path.join(d, 'img'), exist_ok=True)
    import glob, importlib
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    for m in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extra_figuras*.py'))):
        TIPOS.update(importlib.import_module(os.path.basename(m)[:-3]).TIPOS)  # tipos adicionales por bloque
    I = json.load(open(os.path.join(d, 'items.json'), encoding='utf-8'))
    referencia(os.path.join(d, 'img', 'referencia.png')); formulario(os.path.join(d, 'img', 'formulario.png'))
    for item in I:
        f = item.get('fig')
        if not f or item.get('fig_compartida'): continue
        t = f['tipo']
        if t not in TIPOS: print(f'Ítem {item["n"]}: tipo de figura desconocido {t}'); continue
        TIPOS[t](f, os.path.join(d, 'img', f'fig_{item["n"]:02d}.png')); print(f'fig_{item["n"]:02d}.png ({t})')
