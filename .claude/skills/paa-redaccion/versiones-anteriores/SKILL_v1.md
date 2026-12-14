---
name: paa-redaccion
description: Crea simulacros de Redacción (Parte 2) de la PAA del College Board con textos reales, clave y retroalimentación estilo Guía, en .md.
---

# paa-redaccion

Genera una Parte 2 (Redacción) de la PAA con la dificultad, la forma y la voz del College Board. Salida: un solo `.md` (cuadernillo + clave + retroalimentación + fuentes). No se hacen PDF.

Carpeta de trabajo: `/mnt/project-files/paa-redaccion/` (`analisis.md`, `tools/`, `pruebas/prueba-N/`). Ejemplo terminado: `pruebas/prueba-1/` (auditoría final 94 con la misma rúbrica con que la Parte 2 oficial sacó 91).

## 1. Plano (copiar exacto)
25 ejercicios, 30 minutos, 4 segmentos (I-IV) con enunciados numerados `(1)...(n)`.

| Seg. | Tipo de texto | ~Palabras | Enunciados | Ítems | Secuencia |
|---|---|---|---|---|---|
| I | descriptivo (lugar, paisaje) | 210-260 | ~15 | 1-9 | Gen, Eli, Adi, Int (primera mitad); Gen, Eli, Adi, Part (segunda mitad); Int (todo) |
| II | costumbrista o narrativo | ~200 | ~11-12 | 10-14 | Gen, Eli, Adi, Part, Int |
| III | divulgación (ciencia, pensamiento) | ~310 | ~17-22 | 15-20 | Gen, Eli, Eli, Adi, Part, Int |
| IV | ensayo | ~320 | ~14-16 | 21-25 | Eli, Eli, Part, Gen, Int |

Totales: Gen 5, Eli 7, Adi 4, Part 4, Int 5. No equilibrar letras (oficial: A5 B5 C7 D8).

## 2. Textos
- Reales, de autores humanos, copiados palabra por palabra de una edición publicada. Se conserva su ortografía (á, ó, sér). Solo se recorta por párrafos completos; se pueden quitar llamadas de nota `[n]` y rótulos de lista `d)`. La cursiva del autor se conserva.
- Fuente práctica con texto literal descargable: Project Gutenberg vía `https://raw.githubusercontent.com/GITenberg/<repo>/master/<id>-0.txt` (o `-8.txt`, latin1 → convertir con iconv). Buscar con `gh api -X GET search/repositories -f q="org:GITenberg <autor o tema>"`.
- Elegir textos con: lenguaje figurado (para Adi y Part), enumeraciones y aposiciones (para Eli), una oración temática por tramo (para Gen). Los textos de prosa modernista y del siglo XIX funcionan bien (Darío, Larra, Cajal, Hostos).
- Cortar enunciados en oraciones y también en cláusulas (`;`, `:`, `, y`), como el oficial. El primer enunciado de cada párrafo lleva `¶` en `examen.json`.
- Revisar en memoria la lista de textos usados; no repetir.

## 3. Plantillas de enunciado (literales; 21-31 palabras)
- Gen: "Los enunciados del X al Y del Segmento N describen / tratan sobre [tema]. ¿Cuál de ellos recoge MEJOR su contenido general?"
- Eli: "Los enunciados del X al Y del Segmento N tratan sobre / de [tema]. ¿Cuál de ellos puede omitirse sin perder información necesaria?"
- Adi: "¿Cuál de los siguientes enunciados le añade información y enriquece ESTILÍSTICAMENTE la secuencia de los enunciados del X al Y del Segmento N sin negar lo que en ellos se expresa?"
- Part: "¿Cuál de los siguientes enunciados del X al Y del Segmento N expresa (describe) INDIRECTAMENTE MEJOR [rasgo]?"
- Int: "¿Cuál de los siguientes enunciados combina o integra MEJOR la secuencia de los enunciados del X al Y del Segmento N?"
El [tema] o [rasgo] NUNCA usa palabras de la clave ni de la conclusión del texto.

## 4. Opciones
- Gen, Eli, Adi, Part: fragmentos literales, ordenados por número de enunciado, con `...` y `(n)`. El script los formatea: escribe solo el fragmento en `items.json`.
- Int: títulos de 2-6 palabras, paralelos en forma (no uno solo con dos puntos).
- Un mismo fragmento no aparece en dos ítems.

## 5. Diseño de cada tipo (lecciones de 6 auditorías)
- **Gen**: clave = oración temática o conclusión del tramo; distractores = detalles del mismo tramo. Si la oración temática real no está entre las opciones, el ítem cae.
- **Eli**: clave = repetición pura (sinónimo en enumeración, aposición, adjetivo que repite un verbo anterior, complemento ya dicho). Al quitarla, la oración debe seguir siendo gramatical. Nunca es la primera mención (la Guía: lo que se presupone después no se elide). Distractores = información nueva y necesaria; con autores redundantes (Hostos, Larra) comprobar que ningún distractor repita también algo.
- **Adi**: clave = figura (metáfora, símil, personificación); distractores literales, aunque descriptivos. Revisar que ningún distractor tenga lenguaje figurado.
- **Part**: clave = rasgo dicho de forma indirecta (metonimia, perífrasis, efecto por causa, hazaña por cualidad). Incluir un distractor fuerte que diga el rasgo directamente; los otros, ajenos al rasgo. Que la palabra del stem no descarte por sí sola al distractor fuerte.
- **Int**: clave cubre todo el tramo; un distractor cubre la mitad (el fuerte), otro un detalle, otro es demasiado amplio o contrario al texto. La clave del Int de la primera mitad no debe delatar la del Int total.

## 6. Retroalimentación (estilo Guía, 60-110 palabras)
"Este ejercicio es de [operación]. La respuesta correcta es la opción (X) porque *fragmento* ... Las opciones (A), (B) y (C) ..." Nombrar el distractor más fuerte y por qué falla. El script pone en cursiva los fragmentos citados.

## 7. Formato de proyecto y herramientas
`pruebas/prueba-N/`: `examen.json` (segmentos con `enunciados`, autor, obra, edición, url, rango de ítems), `items.json` (`n, seg, op, stem, opts | titles, key`; un fragmento ambiguo se da como `{"t": ..., "e": n}`), `feedback.json` (lista paralela).
1. `python3 tools/check_fuente.py <prueba> <libros.txt...>`: verifica que cada párrafo esté literal en la fuente y escribe `fuentes/`.
2. `python3 tools/paa_red.py <prueba>`: verifica orden de opciones, tramos, fragmentos únicos, retro (operación, clave, descarte de las tres), cuenta letras y longitudes; genera `alumno.txt` y `<nombre>.md`.

## 8. Auditoría (hasta 95)
1. Resolución a ciegas (Sonnet, solo `alumno.txt`): los ítems con dudas o dos respuestas son los que hay que revisar.
2. Auditor Opus con la rúbrica de `analisis.md` (100 puntos), penalizando solo problemas sostenibles. Pedirle que puntúe también la Parte 2 oficial con la misma vara (calibración: la oficial saca ~91). Cada auditor nuevo encuentra detalles nuevos; no deshacer un cambio que otra ronda pidió sin una razón clara.
3. Aplicar cambios, volver a correr `paa_red.py`, repetir.
