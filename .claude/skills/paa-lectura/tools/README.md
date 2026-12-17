# tools: herramientas genéricas de paa-lectura

Uso: `bash run_all.sh <proyecto> [--legacy-nombres]` (corre `lay.py`, `check_items.py`, `check_fb.py`, `build_pdf.py`, `build_md.py` en ese orden y resume). Cada script acepta solo la carpeta del proyecto. Requiere `pymupdf` y las fuentes Liberation (se buscan en `$PAA_FONT_DIR`, `/usr/share/fonts/truetype/liberation/`, `C:/Windows/Fonts`; en Windows se usan Times New Roman/Arial, métricamente equivalentes). Variable opcional `PYTHON` para elegir el intérprete. Ejemplos listos en `ejemplos/`.

## Formato de proyecto (una carpeta)

```
<proyecto>/
  examen.json     lecturas en orden
  items.json      ítems
  feedback.json   lista de textos, paralela a items.json
  fuentes/*.txt   texto literal verificado, párrafos separados por línea en blanco (poema: estrofas separadas por línea en blanco)
```
Salidas: `lines.json`, `alumno.txt`, `<nombre>_estudiante.pdf`, `<nombre>.md`.

**examen.json**: `{"nombre", "titulo", "institucion", "tiempo_min"?, "lecturas": [...]}`; cada lectura:
`id` (p. ej. "L1"), `tipo` (`prosa|poema|doble_A|doble_B`), `genero` (libre; "narrativo" fija el rango de palabras en 450-650, "expositivo/ensayo" en 200-360), `archivo`, `autor`, `titulo`, `obra`, `url`, `fragmento` ("párrafos 1-3", "poema completo"), `intro`, `items` `[primero, último]`, y opcionales `nota` `{palabra, linea?, nota}` y `grafica` `{titulo, unidad, barras: [[etiqueta, valor], …], fuente}`.
Lectura doble: `doble_A` seguida de `doble_B`, mismo `items`; opcional `par` (por defecto el id sin la última letra) para los ítems que usan `lect` = el par. La numeración de líneas continúa de A a B.

**items.json**: lista de `{n, lect, cat, stem, opts[4], key, refs}`. `lect` = id de lectura (o el `par` de una doble); `cat` ∈ `Vocab|Ideas|AII|Evid|Lit|Cuant`; `opts` ya en el orden final; `key` ∈ A-D; `refs` = `[[línea, "fragmento literal"], …]` (versos en el poema; numeración continua en la doble). Los ítems de evidencia usan `Líneas a-b (“inicio... fin”)` (vale `...` o `…`; en doble, dos tramos unidos por " y ").

**feedback.json**: lista de textos, uno por ítem, en el mismo orden.

## Reglas especiales

- Rangos de palabras (solo texto): narrativo 450-650, expositivo/ensayo 200-360, otra prosa 200-650, poema 80-150, cada lectura doble 230-340.
- Componentes (`check_fb`, la frase tras "Este ejercicio es de"): vocabulario en contexto; ideas explícitas e implícitas; análisis, interpretación e inferencias (también para Evid, que abre con la fórmula literal); análisis de información cuantitativa; análisis literario. `--legacy-nombres` acepta además "ideas principales y secundarias", "razonamiento cuantitativo" y "lenguaje literario" (nombres de prueba-completa-1).
- Con menos de 8 ítems, letras ausentes en la clave y "clave única más larga" solo avisan; con 9 o más ítems comparables, más de 1/3 es FALLA.
- `lines.json` se recalcula siempre con `lay.py`; los demás scripts se niegan a correr si está desactualizado.

## check_proceso.py (versión 7 de la skill)

Juez de proceso calibrado con la prueba oficial (SKILL sección 11.4; `Lectura/investigacion/lectura-proceso.md` 10.5). Exige en cada ítem una ficha `proceso` con un código, un estado (`sostenido|no sostenido|contradicho`), `atrae_porque` y `falla_porque` para cada distractor, y el campo `fuerte`.

Comprueba:
- el orden de tipos por ítem frente al oficial (±1 posición dentro del bloque);
- el vocabulario con un distractor ligado sostenido;
- un E-par por cada evidencia;
- que la clave no copie 4 palabras del texto ni la nota;
- que la clave no comparta palabras en exclusiva con el enunciado (solo aviso).

Totales con 45 ítems:
- distractor fuerte sostenido en ≥ 38 ítems;
- sin ningún sostenido en ≤ 2;
- X-mun ≥ 1;
- clave con limitador ≥ 2;
- V-frec ≥ 3.
