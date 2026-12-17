#!/usr/bin/env python3
"""build_pdf.py <proyecto>: cuadernillo del estudiante (carta, dos columnas, Liberation Serif 10/12) -> <nombre>_estudiante.pdf"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pymupdf as fitz
from paa_common import *

def main(d):
    P = Proyecto(d)
    if P.items is None: die('falta items.json')
    L = P.lines(); off = P.offsets(L)
    R = font_path('LiberationSerif-Regular.ttf'); I = font_path('LiberationSerif-Italic.ttf'); SB = font_path('LiberationSans-Bold.ttf')
    SI = font_path('LiberationSans-Italic.ttf'); SR = font_path('LiberationSans-Regular.ttf'); RB = font_path('LiberationSerif-Bold.ttf')
    FR, FI, FSB, FSI, FSR = (fitz.Font(fontfile=f) for f in (R, I, SB, SI, SR))
    Wd, H = 612, 792; TOP = 60; BOT = 740; COLX = [45, 346.5]; CW = COL_W
    doc = fitz.open()
    def newpage():
        p = doc.new_page(width=Wd, height=H)
        for f, n in ((R,'R'),(I,'I'),(SB,'SB'),(SI,'SI'),(SR,'SR'),(RB,'RB')): p.insert_font(fontname=n, fontfile=f)
        p.draw_line((306, TOP-10), (306, BOT+10), width=0.5)
        p.insert_text((Wd/2-150, H-30), 'Prueba de Lectura (formato PAA). Uso interno KEY INSTITUTE.', fontname='SI', fontsize=7)
        p.insert_text((Wd-60, H-30), str(len(doc)), fontname='SR', fontsize=8)
    class Flow:
        def __init__(s): s.slot = 0; s.y = TOP
        def page(s):
            while len(doc) <= s.slot//2: newpage()
            return doc[s.slot//2]
        def x(s): return COLX[s.slot % 2]
        def need(s, h):
            if s.y+h > BOT+2: s.slot += 1; s.y = TOP
        def newpage(s):
            if s.slot % 2 == 1 or s.y > TOP: s.slot = (s.slot//2+1)*2; s.y = TOP
        def text(s, t, fname, size, dx=0, lead=12):
            s.need(lead); s.page().insert_text((s.x()+dx, s.y), t, fontname=fname, fontsize=size); s.y += lead
    fl = Flow()
    def wrap(text, font, size, width):
        out = []; cur = ''; toks = []
        for w in text.split():
            while font.text_length(w, size) > width:
                k = len(w)
                while font.text_length(w[:k], size) > width: k -= 1
                toks.append(w[:k]); w = w[k:]
            toks.append(w)
        for w in toks:
            c = (cur+' '+w) if cur else w
            if font.text_length(c, size) <= width: cur = c
            else: out.append(cur); cur = w
        out.append(cur); return out
    def header(g):
        a, b = P.rango(g)
        for l in wrap(encabezado(g, a, b), FSB, 10, CW): fl.text(l, 'SB', 10)
        fl.y += 4
    def intro(t):
        if t:
            for l in wrap(t, FSI, 9, CW): fl.text(l, 'SI', 9, lead=11)
            fl.y += 5
    def prose(r):
        starts = para_starts(P, r)
        lines, _ = marca_nota(P, r, L[r['id']], off[r['id']])
        n = off[r['id']] - 1
        for i, l in enumerate(lines):
            n += 1; fl.need(12)
            if n % 5 == 0: fl.page().insert_text((fl.x()-22, fl.y), f'({n})', fontname='I', fontsize=8)
            fl.text(l, 'R', 10, dx=(INDENT_PT if i in starts else 0))
    def poem(r):
        n = 0
        for v in L[r['id']]:
            if not v.strip(): fl.y += 8; continue
            n += 1; fl.need(12)
            if n % 5 == 0: fl.page().insert_text((fl.x()-22, fl.y), f'({n})', fontname='I', fontsize=8)
            fl.text(v, 'R', 10)
    def foot(t, size=8, font='I', F=FI, lead=10):
        for l in wrap(t, F, size, CW): fl.text(l, font, size, lead=lead)
    def fuente(r):
        fl.y += 4; foot(fuente_text(r), 7.5)
    def nota(r):
        fl.y += 3; fl.need(10); fl.page().draw_line((fl.x(), fl.y-8), (fl.x()+60, fl.y-8), width=0.4)
        foot('¹ '+r['nota']['nota'], 8.5, 'R', FR, 10.5)
    def items_block(g):
        fl.y += 12
        for it in P.items_de(g):
            blk = [(l, 0) for l in wrap(it['stem'], FR, 10, CW)]
            for Lt, o in zip('ABCD', it['opts']):
                for j, l in enumerate(wrap(f'{Lt}) {o}', FR, 10, CW-14)): blk.append((l, 14 if j else 0))
            fl.need(12*len(blk))
            fl.page().insert_text((fl.x()-18, fl.y), str(it['n']), fontname='SB', fontsize=10)
            for l, dx in blk: fl.text(l, 'R', 10, dx=dx)
            fl.y += 12
    def grafica(g):
        top, step = grafica_eje(g); h = 24*len(g['barras'])+48
        fl.y += 8; fl.need(h); p = fl.page(); x0 = fl.x(); y = fl.y
        for l in wrap(g['titulo'], FSB, 8.5, CW): p.insert_text((x0, y), l, fontname='SB', fontsize=8.5); y += 11
        y += 4; scale = (CW-40)/top
        for lab, v in g['barras']:
            p.insert_text((x0, y), lab, fontname='SR', fontsize=7.5); y += 3
            p.draw_rect(fitz.Rect(x0, y, x0+v*scale, y+9), color=(0,0,0), fill=(0.75,0.75,0.75), width=0.4)
            p.insert_text((x0+v*scale+4, y+7.5), f"{v} {g['unidad']}", fontname='SR', fontsize=7.5); y += 20
        p.draw_line((x0, y-4), (x0+top*scale, y-4), width=0.4)
        for t in range(0, top+1, step): p.insert_text((x0+t*scale-3, y+5), str(t), fontname='SR', fontsize=6.5)
        y += 14; p.insert_text((x0, y), g['fuente'], fontname='SI', fontsize=7); fl.y = y+12
    for g in P.grupos():
        fl.newpage(); header(g)
        for k, r in enumerate(g):
            if r['tipo'] in ('doble_A', 'doble_B'):
                fl.text('Lectura '+('A' if r['tipo'] == 'doble_A' else 'B'), 'RB', 10)
            intro(r.get('intro'))
            poem(r) if r['tipo'] == 'poema' else prose(r)
            if r.get('nota'): nota(r)
            if r.get('grafica'): grafica(r['grafica'])
            fuente(r)
            if k < len(g)-1: fl.y += 10
        items_block(g)
    fl.y += 16; fl.need(40); foot(DESCARGO_TEXTOS, 7.5); fl.y += 2; foot(DESCARGO_MARCA, 7.5)
    out = P.path(P.nombre+'_estudiante.pdf')
    doc.save(out); print(len(doc), 'páginas ->', os.path.basename(out))

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
