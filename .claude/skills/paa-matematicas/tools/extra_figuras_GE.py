"""Figuras del bloque GE (Geometría): cuerdas, paralelas con transversales, círculo con radio, dos conos,
triángulo con ángulo exterior, triángulo isósceles con prolongaciones y prisma en perspectiva."""
import math
from matplotlib.patches import Polygon, Circle, Ellipse, Arc
from figuras import nueva, guardar, it, angulo_recto, arco, GRIS, LW


def _pol(a, r=1.0, c=(0, 0)):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


def ge_cuerdas(f, p):
    """Círculo con cuerdas congruentes (rayita en el punto medio) y rótulos de arco.
    pts: [[nombre, ángulo]], cuerdas: [[a, b]], rot: [[texto, ángulo]]"""
    fig, ax = nueva(3.0, 3.0)
    ax.add_patch(Circle((0, 0), 1, fill=False, lw=LW))
    pts = {n: a for n, a in f['pts']}
    for a, b in f['cuerdas']:
        A, B = _pol(pts[a]), _pol(pts[b])
        ax.plot([A[0], B[0]], [A[1], B[1]], 'k', lw=LW)
        mx, my = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2
        L = math.hypot(B[0] - A[0], B[1] - A[1]); ux, uy = (B[0] - A[0]) / L, (B[1] - A[1]) / L
        ax.plot([mx - uy * 0.07, mx + uy * 0.07], [my + ux * 0.07, my - ux * 0.07], 'k', lw=1.0)
    for n, a in f['pts']:
        x, y = _pol(a); ax.plot([x], [y], 'ko', ms=2.5)
        ax.text(1.13 * x, 1.13 * y, it(n), ha='center', va='center', fontsize=11)
    for txt, a in f['rot']:
        x, y = _pol(a, 1.1)
        ax.text(x, y, txt, ha='right' if math.cos(math.radians(a)) < 0 else 'left', va='center', fontsize=10)
    ax.set_xlim(-2.0, 2.0); ax.set_ylim(-1.35, 1.35); guardar(fig, p)


def ge_paralelas(f, p):
    """Rectas verticales paralelas cortadas por transversales, con ángulos a escala.
    xs: posiciones de las verticales; trans: [[y en x=xs[0], pendiente en grados]];
    ang: [[i, j, t1, t2, texto]]: arco en la vertical i con la transversal j, de t1 a t2 (grados)."""
    fig, ax = nueva(3.9, 2.9)
    xs = f['xs']; tr = f['trans']; y0, y1 = f.get('ylim', [-0.9, 6.0])
    for x in xs:
        ax.annotate('', xy=(x, y1), xytext=(x, y0), arrowprops=dict(arrowstyle='<|-|>', lw=LW, color='k', mutation_scale=8))
    def yt(j, x): return tr[j][0] + math.tan(math.radians(tr[j][1])) * (x - xs[0])
    xa, xb = xs[0] - 1.0, xs[-1] + 1.3
    for j in range(len(tr)):
        ax.annotate('', xy=(xb, yt(j, xb)), xytext=(xa, yt(j, xa)), arrowprops=dict(arrowstyle='<|-|>', lw=LW, color='k', mutation_scale=8))
    for i, j, t1, t2, txt, *of in f['ang']:
        P = (xs[i], yt(j, xs[i]))
        ax.add_patch(Arc(P, 0.9, 0.9, theta1=t1, theta2=t2, lw=0.8))
        m = (t1 + t2) / 2; x, y = _pol(m, 0.62, P)
        ox, oy = of if of else (0, 0)
        ax.text(x + ox, y + oy, txt, ha='left', va='center', fontsize=9)
    ax.set_xlim(xa - 0.1, xb + 1.4); ax.set_ylim(y0 - 0.1, y1 + 0.1); guardar(fig, p)


def ge_circulo_radio(f, p):
    """Círculo con su centro marcado y un radio rotulado."""
    fig, ax = nueva(2.2, 2.2); r = 1
    ax.add_patch(Circle((0, 0), r, fill=False, lw=LW)); ax.plot([0], [0], 'ko', ms=3)
    a = f.get('angulo', 40); x, y = _pol(a, r)
    ax.plot([0, x], [0, y], 'k', lw=LW)
    mx, my = _pol(a, 0.5)
    ax.text(mx - 0.1, my + 0.12, f['r'], ha='right', va='bottom', fontsize=11)
    ax.set_xlim(-1.1, 1.1); ax.set_ylim(-1.1, 1.1); guardar(fig, p)


def _cono(ax, cx, w, h, y_top, lab_d, lab_h, lado_h):
    """Cono con la base (elipse) arriba y el vértice abajo; cota del diámetro arriba y de la altura al lado."""
    e = 0.16 * w
    ax.add_patch(Polygon([(cx - w / 2, y_top), (cx + w / 2, y_top), (cx, y_top - h)], closed=True, fill=False, lw=LW))
    ax.add_patch(Ellipse((cx, y_top), w, 2 * e, facecolor=GRIS, edgecolor='k', lw=LW))
    yb = y_top + e + 0.18
    ax.plot([cx - w / 2, cx + w / 2], [yb, yb], 'k', lw=0.8)
    for x in (cx - w / 2, cx + w / 2): ax.plot([x, x], [yb - 0.07, yb + 0.07], 'k', lw=0.8)
    ax.text(cx, yb + 0.1, lab_d, ha='center', va='bottom', fontsize=10)
    xh = cx - w / 2 - 0.25 if lado_h == 'izq' else cx + w / 2 + 0.25
    ax.plot([xh, xh], [y_top, y_top - h], 'k', lw=0.8)
    for y in (y_top, y_top - h): ax.plot([xh - 0.07, xh + 0.07], [y, y], 'k', lw=0.8)
    ax.text(xh - 0.1 if lado_h == 'izq' else xh + 0.1, y_top - h / 2, lab_h, ha='right' if lado_h == 'izq' else 'left', va='center', fontsize=10)


def ge_conos(f, p):
    """Dos conos a escala (0.5 unidades de dibujo por cm): cada uno {d, h}; el mayor a la izquierda."""
    fig, ax = nueva(3.6, 2.6); s = 0.5
    G, C = f['grande'], f['chico']
    _cono(ax, 0, G['d'] * s, G['h'] * s, 0, f"{G['d']} cm", f"{G['h']} cm", 'izq')
    _cono(ax, G['d'] * s / 2 + 1.5, C['d'] * s, C['h'] * s, 0, f"{C['d']} cm", f"{C['h']} cm", 'der')
    ax.set_xlim(-2.4, 4.0); ax.set_ylim(-G['h'] * s - 0.15, 1.0); guardar(fig, p)


def ge_exterior(f, p):
    """Triángulo con un lado prolongado (flecha) y su ángulo exterior; ángulos interiores rotulados.
    angulos: [A, B, C] interiores en el vértice izquierdo L, derecho R y superior T; el lado LR se prolonga hacia la izquierda."""
    fig, ax = nueva(3.4, 2.0)
    aL, aR, aT = f['angulos']
    b = 2.4
    L = (0, 0); R = (b, 0)
    # T por la ley de los senos
    lt = b * math.sin(math.radians(aR)) / math.sin(math.radians(aT))
    T = (lt * math.cos(math.radians(aL)), lt * math.sin(math.radians(aL)))
    ax.add_patch(Polygon([L, R, T], closed=True, fill=False, lw=LW))
    ax.annotate('', xy=(-1.5, 0), xytext=(0, 0), arrowprops=dict(arrowstyle='-|>', lw=LW, color='k', mutation_scale=8))
    ax.add_patch(Arc(L, 0.5, 0.5, theta1=aL, theta2=180, lw=0.8))
    mx, my = _pol((aL + 180) / 2, 0.45, L); ax.text(mx - 0.04, my + 0.02, it(f['ext']), ha='right', va='center', fontsize=11)
    ax.text(R[0] - 0.62, 0.1, it(f['rotR']), ha='center', va='center', fontsize=11)
    ax.text(T[0] + 0.05, T[1] - 0.52, it(f['rotT']), ha='center', va='center', fontsize=11)
    ax.set_xlim(-1.65, b + 0.1); ax.set_ylim(-0.12, T[1] + 0.1); guardar(fig, p)


def ge_isosceles(f, p):
    """Triángulo PQR con PR = QR (vértice R a la derecha sobre la recta horizontal); las rectas QR, PQ y PR se prolongan.
    Se rotula el ángulo conocido (opuesto por el vértice en Q) y el ángulo x en P. base: ángulo en P y Q (grados)."""
    fig, ax = nueva(3.2, 2.6)
    a = f['base']; b = 2.0
    Q = (0, 0); P = _pol(-a, b, Q)
    qr = b / (2 * math.cos(math.radians(a))); R = (qr, 0)
    # prolongaciones
    ax.annotate('', xy=(-1.1, 0), xytext=(R[0] + 0.0, 0), arrowprops=dict(arrowstyle='-|>', lw=LW, color='k', mutation_scale=8))
    ax.annotate('', xy=(R[0] + 1.0, 0), xytext=(Q[0], 0), arrowprops=dict(arrowstyle='-|>', lw=LW, color='k', mutation_scale=8))
    dQ = (-math.cos(math.radians(a)), math.sin(math.radians(a)))   # prolongación de PQ más allá de Q
    ax.annotate('', xy=(Q[0] + 0.95 * dQ[0], 0.95 * dQ[1]), xytext=Q, arrowprops=dict(arrowstyle='-|>', lw=LW, color='k', mutation_scale=8))
    u = ((R[0] - P[0]), (R[1] - P[1])); n = math.hypot(*u); u = (u[0] / n, u[1] / n)   # PR más allá de R
    ax.annotate('', xy=(R[0] + 0.85 * u[0], 0.85 * u[1]), xytext=R, arrowprops=dict(arrowstyle='-|>', lw=LW, color='k', mutation_scale=8))
    ax.plot([P[0], Q[0]], [P[1], Q[1]], 'k', lw=LW); ax.plot([P[0], R[0]], [P[1], R[1]], 'k', lw=LW)
    # marcas de lados iguales PR y QR
    for A, B in ((P, R), (Q, R)):
        mx, my = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2; L = math.hypot(B[0] - A[0], B[1] - A[1]); ux, uy = (B[0] - A[0]) / L, (B[1] - A[1]) / L
        ax.plot([mx - uy * 0.08, mx + uy * 0.08], [my + ux * 0.08, my - ux * 0.08], 'k', lw=1.0)
    # ángulo conocido: entre la prolongación de PQ y el rayo hacia la izquierda
    ax.add_patch(Arc(Q, 0.5, 0.5, theta1=180 - a, theta2=180, lw=0.8))
    tx, ty = _pol(180 - a / 2, 0.55, Q); ax.text(tx, ty, f['conocido'], ha='right', va='center', fontsize=10)
    # ángulo x en P (interior)
    dq = math.degrees(math.atan2(Q[1] - P[1], Q[0] - P[0])); dr = math.degrees(math.atan2(R[1] - P[1], R[0] - P[0]))
    ax.add_patch(Arc(P, 0.45, 0.45, theta1=dr, theta2=dq, lw=0.8))
    xx, xy = _pol((dq + dr) / 2, 0.45, P); ax.text(xx, xy, it(f['x']), ha='center', va='center', fontsize=11)
    for pt, lab, dx, dy in ((P, 'P', 0.0, -0.2), (Q, 'Q', 0.0, -0.2), (R, 'R', 0.2, -0.2)):
        ax.text(pt[0] + dx, pt[1] + dy, it(lab), ha='center', va='center', fontsize=11)
    ax.set_xlim(-1.3, R[0] + 1.2); ax.set_ylim(P[1] - 0.85, 1.1); guardar(fig, p)


def ge_prisma(f, p):
    """Prisma rectangular en perspectiva caballera con las tres aristas a escala (largo AD, profundidad CD, alto BC).
    A y D adelante abajo; C atrás abajo a la derecha; B atrás arriba a la derecha. Solo se rotulan AD y CD."""
    fig, ax = nueva(3.6, 2.2)
    a, d, h = f['largo'], f['prof'], f['alto']; k = f.get('k', 0.5); th = math.radians(f.get('ang', 40))
    dx, dy = d * k * math.cos(th), d * k * math.sin(th)
    A = (0, 0); D = (a, 0); C = (a + dx, dy); B = (a + dx, dy + h)
    A2 = (0, h); D2 = (a, h); Ab = (dx, dy); Ab2 = (dx, dy + h)
    ax.plot([A[0], D[0], D2[0], A2[0], A[0]], [A[1], D[1], D2[1], A2[1], A[1]], 'k', lw=LW)           # cara frontal
    ax.plot([A2[0], Ab2[0], B[0], D2[0]], [A2[1], Ab2[1], B[1], D2[1]], 'k', lw=LW)                    # cara superior
    ax.plot([D[0], C[0], B[0]], [D[1], C[1], B[1]], 'k', lw=LW)                                         # cara lateral derecha
    for P, Q in ((A, Ab), (Ab, C), (Ab, Ab2)):                                                            # aristas ocultas
        ax.plot([P[0], Q[0]], [P[1], Q[1]], 'k--', lw=0.8)
    for pt, lab, ddx, ddy in ((A, 'A', -0.2, -0.2), (D, 'D', 0.12, -0.2), (C, 'C', 0.22, 0.0), (B, 'B', 0.2, 0.12)):
        ax.text(pt[0] + ddx, pt[1] + ddy, it(lab), ha='center', va='center', fontsize=11)
    ax.text(a / 2, -0.25, f['t_largo'], ha='center', va='center', fontsize=10)
    mx, my = (D[0] + C[0]) / 2, (D[1] + C[1]) / 2
    ax.text(mx + 0.28, my - 0.22, f['t_prof'], ha='left', va='center', fontsize=10)
    ax.set_xlim(-0.5, B[0] + 1.3); ax.set_ylim(-0.6, B[1] + 0.35); guardar(fig, p)


TIPOS = {'ge_cuerdas': ge_cuerdas, 'ge_paralelas': ge_paralelas, 'ge_circulo_radio': ge_circulo_radio, 'ge_conos': ge_conos,
         'ge_exterior': ge_exterior, 'ge_isosceles': ge_isosceles, 'ge_prisma': ge_prisma}
