#!/usr/bin/env python3
"""build_md.py <proyecto>: md completo para publicar en la web -> <nombre>.md (comprueba con assert que los textos == fuentes)."""
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paa_common import *

def main(d):
    P = Proyecto(d)
    if P.items is None or P.fb is None: die('faltan items.json o feedback.json')
    L = P.lines(); off = P.offsets(L); items, fb = P.items, P.fb
    assert len(fb) == len(items), 'feedback.json y items.json no tienen la misma longitud'
    N = len(items); grupos = P.grupos(); ntextos = len(P.lect)
    titulo = P.ex.get('titulo') or P.nombre
    inst = P.ex.get('institucion', 'KEY INSTITUTE')
    tiempo = f" Tiempo sugerido: {P.ex['tiempo_min']} minutos." if P.ex.get('tiempo_min') else ''
    hay_poema = any(r['tipo'] == 'poema' for r in P.lect); hay_doble = any(r['tipo'] == 'doble_A' for r in P.lect)
    hay_nota = any(r.get('nota') for r in P.lect); hay_graf = any(r.get('grafica') for r in P.lect)

    def texto(r):
        marked, hit = marca_nota(P, r, L[r['id']], off[r['id']])
        starts = para_starts(P, r); n = off[r['id']] - 1; out = []
        for i, l in enumerate(marked):
            if not l.strip(): out.append('    |'); continue
            n += 1
            pre = '' if r['tipo'] == 'poema' else ('¶ ' if i in starts else '  ')
            out.append(f"{n:>3} | {pre}{l}")
        while out and out[-1] == '    |': out.pop()
        return '\n'.join(out), hit
    def items_md(g):
        s = ''
        for x in P.items_de(g):
            s += f"**{x['n']}.** {x['stem']}\n\n" + ''.join(f"- {Lt}) {o}\n" for Lt, o in zip('ABCD', x['opts'])) + '\n'
        return s
    def etiqueta(r):
        g = next(g for g in grupos if r in g); i = grupos.index(g) + 1
        return f"{i}{'A' if r['tipo'] == 'doble_A' else 'B' if r['tipo'] == 'doble_B' else ''}"
    def lect_label(lect):
        if lect in P.by_id: return etiqueta(P.by_id[lect])
        g = next(g for g in grupos if len(g) == 2 and P.par_id(g[0]) == lect)
        return f"{etiqueta(g[0])} y {etiqueta(g[1])}"
    def tipo_desc(g):
        r = g[0]; t = {'prosa': r.get('genero') or 'prosa', 'poema': 'poema', 'doble_A': 'lectura doble'}[r['tipo']]
        nota = any(x.get('nota') for x in g); graf = any(x.get('grafica') for x in g) and 'gráfica' not in t
        ex = (' con nota al pie' if nota else '') + ((' y gráfica' if nota else ' con gráfica') if graf else '')
        return t + ex

    md = f"""# {titulo}

{inst}. Uso interno. {N} ítems, {len(grupos)} {'lectura' if len(grupos)==1 else 'lecturas'} ({ntextos} {'texto' if ntextos==1 else 'textos'}).{tiempo}

---

## 0. Instrucciones para quien publique esta prueba (persona o IA)

Este archivo tiene todo lo necesario para publicar la prueba: los textos, los ítems, la clave, la retroalimentación y las reglas de presentación. Sigue estas reglas al pie de la letra.

### 0.1 Reglas que no se pueden romper

1. **Los textos no se modifican.** Son de autores reales y están copiados palabra por palabra de la fuente publicada (verificado con un hash SHA-256 por párrafo, ver sección 1). No corrijas la ortografía ni la puntuación, no modernices nada (por ejemplo, se conservan “sólo” con tilde y las grafías antiguas) y no cambies comillas, rayas ni puntos suspensivos.
2. **Los cortes de línea de los textos son fijos.** Cada línea de las secciones 2.x se muestra tal como está, en una línea propia, sin unirla con la siguiente ni partirla. Los ítems citan “línea n” o “verso n”, así que, si el texto vuelve a fluir libremente, esas referencias dejan de servir.
   - Si la pantalla es angosta (celular), usa desplazamiento horizontal dentro del bloque del texto o reduce la letra, pero no vuelvas a cortar las líneas.
3. **No modifiques los enunciados ni las opciones**, ni cambies su orden: la clave depende de la letra.
4. **La clave y la retroalimentación no deben verse mientras el estudiante responde.** Muéstralas solo al final, o después de que responda cada ítem, según el modo de la plataforma.
5. Los ítems llevan una numeración continua del {items[0]['n']} al {items[-1]['n']}.

### 0.2 Cómo leer los bloques de texto de este archivo

Cada bloque `texto` tiene este formato por línea: `NNN | contenido`.

- `NNN` es el número de línea. **Solo se muestra al estudiante cuando es múltiplo de 5**, entre paréntesis, en el margen izquierdo y en cursiva más pequeña: (5), (10), (15)…
- `¶ ` al inicio del contenido indica que esa línea empieza un párrafo nuevo. Muéstrala con sangría de primera línea (aprox. 1.5 em) y **no** muestres el símbolo ¶. La primera línea de cada texto no lleva sangría.
"""
    if hay_nota: md += "- `¹` después de una palabra es la llamada de una nota al pie. Muéstrala en superíndice.\n"
    if hay_poema: md += "- En el poema, una línea vacía (`    |`) separa estrofas: déjala como espacio en blanco, sin número. Los números cuentan solo versos.\n"
    for g in grupos:
        if len(g) == 2: md += f"- En la lectura doble ({etiqueta(g[0])} y {etiqueta(g[1])}), la numeración es continua: la lectura B empieza en la línea {off[g[1]['id']]}.\n"
    md += """
### 0.3 Presentación de cada lectura (en este orden)

1. Encabezado en negrita sans serif: “Los ejercicios del X al Y se basan en la siguiente lectura:” (en el poema, “…el siguiente texto:”; en la lectura doble, “…las siguientes lecturas y la relación entre ellas:”).
2. En la lectura doble, el rótulo “Lectura A” o “Lectura B” en negrita serif antes de cada texto.
3. Frase introductoria en cursiva sans serif, más pequeña que el texto (≈ 90 %).
4. El texto en una fuente serif (en la prueba oficial es Minion Pro 10/12; vale Georgia, Times o Liberation Serif), con números de línea en el margen.
5. Nota al pie, si la hay: una raya corta horizontal y debajo “¹ Texto de la nota”, en letra un poco más pequeña.
6. La gráfica, si la hay (ver la sección 2 de la lectura que la lleva).
7. La línea de fuente en cursiva pequeña (≈ 75 %), con el enlace activo.
8. Los ítems de esa lectura: el número en negrita, el enunciado y las cuatro opciones A) B) C) D), una por línea con sangría colgante.

### 0.4 Maquetación de referencia (versión impresa / PDF)

""" + f"""Junto a este archivo va `{P.nombre}_estudiante.pdf`, que es la referencia visual. Sus reglas, que copian la prueba de práctica oficial de la PAA, son estas:

- Tamaño carta, a dos columnas, con una línea vertical fina entre ellas.
- El ancho de columna es de 232 pt (≈ 8.2 cm), de unos 50 caracteres por línea; los cortes de línea de este archivo se calcularon para ese ancho.
- El texto fluye de la columna izquierda a la derecha y después a la página siguiente. Los ítems empiezan justo donde termina el texto, en la misma columna.
- Cada lectura empieza en una página nueva.
- Pie de página: “Prueba de Lectura (formato PAA). Uso interno KEY INSTITUTE.” y el número de página.

En la web conviene la misma estructura: el texto a la izquierda y los ítems a la derecha (o el texto fijo arriba y los ítems abajo en celular), con el texto visible mientras se responde.

### 0.5 Puntuación

Cada ítem vale 1 punto y no hay penalización por respuesta incorrecta. Al final, muestra el puntaje total y el puntaje por componente (la tabla de la sección 3 indica el componente de cada ítem).

---

## 1. Fuentes

| Lectura | Autor | Título | Fragmento | Enlace de verificación | SHA-256 (16 car.) por párrafo |
|---|---|---|---|---|---|
"""
    for r in P.lect:
        ob = ', ' + r['obra'] if r.get('obra') else ''
        md += f"| {etiqueta(r)} | {r['autor']} | {r['titulo']}{ob} | {r['fragmento']} | {r['url']} | {' '.join(sha16_parrafos(P, r))} |\n"
    extra = []
    if hay_nota: extra.append('las notas al pie')
    if hay_graf: extra.append('la gráfica (con datos del mismo artículo)')
    uno = len(grupos) == 1
    partes = ['la frase introductoria' if uno else 'las frases introductorias'] + [e.replace('las notas al pie', 'la nota al pie') if uno else e for e in extra]
    md += "\nNo se cambió ninguna palabra " + ('del texto' if uno else 'de los textos') + ". Solo se recortó por párrafos y se añadieron " + (', '.join(partes[:-1]) + ' y ' + partes[-1] if len(partes) > 1 else partes[0]) + ".\n\n---\n\n## 2. Cuadernillo del estudiante\n\n" + f"<small>{DESCARGO_TEXTOS} {DESCARGO_MARCA}</small>\n\n"
    bloques = {}
    for gi, g in enumerate(grupos, 1):
        a, b = P.rango(g)
        md += f"### 2.{gi} Lectura {gi} (ítems {a}-{b}): {tipo_desc(g)}\n\n**{encabezado(g, a, b)}**\n\n"
        for r in g:
            if r['tipo'] in ('doble_A', 'doble_B'): md += f"**Lectura {'A' if r['tipo'] == 'doble_A' else 'B'}**\n\n"
            if r.get('intro'): md += f"*{r['intro']}*\n\n"
            if r['tipo'] == 'poema':
                vs = [l for l in L[r['id']]]; est = []; c = 0
                for l in vs:
                    if l.strip(): c += 1
                    else:
                        if c: est.append(c); c = 0
                if c: est.append(c)
                md += f"[Nota de maquetación, NO MOSTRAR al alumno: poema de {sum(est)} versos en {len(est)} estrofas ({', '.join(map(str, est[:-1]))} y {est[-1]} versos). Los versos van alineados a la izquierda, sin sangría.]\n\n" if len(est) > 1 else f"[Nota de maquetación, NO MOSTRAR al alumno: poema de {sum(est)} versos en una estrofa.]\n\n"
            t, hit = texto(r); bloques[r['id']] = t
            md += f"```texto\n{t}\n```\n\n"
            if r.get('nota'): md += f"Nota al pie (llamada en “{r['nota']['palabra']}”, línea {hit}):\n\n> ¹ {r['nota']['nota']}\n\n"
            if r.get('grafica'):
                gr = r['grafica']; top, step = grafica_eje(gr)
                cuant = [str(x['n']) for x in P.items_de(g) if x['cat'] == 'Cuant']
                gj = json.dumps({"tipo": "barras horizontales", "titulo": gr['titulo'], "unidad": gr['unidad'], "eje_x": {"min": 0, "max": top, "marcas_cada": step},
                                 "barras": [{"etiqueta": a_, "valor": v} for a_, v in gr['barras']], "nota_debajo": gr['fuente']}, ensure_ascii=False, indent=1)
                md += (f"**Gráfica.** Va después de la nota al pie (si la hay) y antes de la línea de fuente. Dibuja barras horizontales grises con borde negro fino, en blanco y negro como en la prueba oficial, sin colores. La etiqueta va encima de cada barra y el valor con “{gr['unidad']}” al final de la barra. Debajo va un eje de 0 a {top} con marcas cada {step}, el título en negrita arriba y la nota de datos en cursiva debajo. No añadas líneas de referencia, flechas, rótulos ni colores que destaquen una barra"
                       + (f": los ítems {' y '.join(cuant)} piden operar con los datos, y cualquier marca extra regala la respuesta" if cuant else '') + f".\n\n```json\n{gj}\n```\n\n")
            md += f"*{fuente_text(r)}*\n\n"
        md += items_md(g) + '---\n\n'
    md += "## 3. Clave\n\n**NO MOSTRAR AL ESTUDIANTE MIENTRAS RESPONDE.**\n\n| Ítem | Clave | Lectura | Componente |\n|---|---|---|---|\n"
    for x in items: md += f"| {x['n']} | {x['key']} | {lect_label(x['lect'])} | {nombre_componente(x['cat'])} |\n"
    md += f"\nCadena de la clave ({items[0]['n']}-{items[-1]['n']}): `" + ''.join(x['key'] for x in items) + "`\n\n---\n\n## 4. Retroalimentación por ítem\n\n**NO MOSTRAR AL ESTUDIANTE MIENTRAS RESPONDE.** Muestra cada retroalimentación completa, junto al ítem, con la opción correcta marcada.\n\n"
    for x, f in zip(items, fb):
        md += f"### Ítem {x['n']} (clave {x['key']})\n\n*Componente: {nombre_componente(x['cat'])}.*\n\n> {f}\n\n"
    data = [{"n": x['n'], "lectura": x['lect'], "componente": nombre_componente(x['cat']), "enunciado": x['stem'], "opciones": dict(zip('ABCD', x['opts'])), "clave": x['key'], "retroalimentacion": f} for x, f in zip(items, fb)]
    md += "---\n\n## 5. Anexo: los ítems en JSON\n\nEstos son los mismos ítems de las secciones 2 a 4, en formato estructurado para cargarlos a la plataforma. Si alguna vez no coincidieran, manda la sección 2.\n\n```json\n" + json.dumps(data, ensure_ascii=False, indent=1) + "\n```\n"

    # --- comprobación: los textos del md == fuentes, palabra por palabra ---
    blocks = re.findall(r'```texto\n(.*?)\n```', md, re.S)
    assert len(blocks) == len(P.lect), f'{len(blocks)} bloques de texto para {len(P.lect)} lecturas'
    for r, b in zip(P.lect, blocks):
        words = []
        for ln in b.split('\n'):
            m = re.match(r'\s*(\d+)? ?\| ?(.*)$', ln)
            assert m, f'línea de bloque mal formada en {r["id"]}: {ln!r}'
            words += m.group(2).replace('¶', '').replace('¹', '').split()
        assert words == P.texto_palabras(r), f"el texto de {r['id']} en el md no coincide palabra por palabra con {r['archivo']}"
    out = P.path(P.nombre + '.md')
    with open(out, 'w', encoding='utf-8', newline='\n') as fh: fh.write(md)
    print(f'md: {len(md.split())} palabras -> {os.path.basename(out)}; textos == fuentes (assert OK, {len(blocks)} lecturas)')

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
