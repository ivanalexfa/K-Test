# 0006 · Lectura y Redacción con las pruebas de Key, retroalimentación por pregunta y sprints por lectura

- **Estado:** Aceptada. La ADR 0007 la cambia: pruebas v4, ids `key2`, Segmento III de Martí y Matemáticas de Key.
- **Fecha:** 2026-12-14
- **Módulo:** examen
- **Autores:** Soham, con Claude Code
- **Cambia:** ADR 0003 en las partes de Lectura y Redacción y en sus sprints. Matemáticas sigue igual.

## Contexto

Las partes de Lectura y Redacción del simulacro venían de la Prueba de práctica del College Board (ADR 0003). Soham hizo dos skills, `paa-lectura` y `paa-redaccion`, que crean pruebas propias de Key con el formato, la voz y la dificultad de la PAA. Usan textos reales copiados palabra por palabra de su fuente y cada pregunta trae su retroalimentación al estilo de la Guía. Con esas skills ya están listas una prueba completa de Lectura (45 ejercicios) y una de Redacción (25 ejercicios, revisada en 11 rondas). La de Matemáticas sigue pendiente.

## Decisión

1. **El simulacro largo usa las pruebas de Key en Lectura y Redacción:**
   - **Lectura:** *Prueba completa 1*, con 5 lecturas y 45 ejercicios. Trae a Lillo, dos textos de NASA Ciencia (uno con gráfica), un poema de Nervo y una lectura doble de Martí y Rodó.
   - **Redacción:** *Prueba de redacción 2*, la versión de la ronda 11. Tiene 4 segmentos y 25 ejercicios, con textos de Blasco Ibáñez, Quiroga, Coll y Toste e Ingenieros.
   - **Matemáticas:** sigue siendo la del College Board.
   - Los tiempos y las cantidades no cambian: 50 min y 45 ejercicios en Lectura, 30 y 25 en Redacción, 60 y 55 en Matemáticas.
2. **Entran con un importador, sin copiarlas a mano.** `scripts/importar-simulacro-key.mjs` (`npm run importar-simulacro-key`) lee los `.md` que generan las skills, que viven en `docs/examen/simulacro-key/`. Reescribe solo Lectura y Redacción en `src/data/simulacroPaa.json`. Revisa que haya 45 y 25 preguntas con numeración continua, cuatro opciones por pregunta, su clave y su retroalimentación, y que la clave de la retroalimentación coincida con la tabla. Se comparó el resultado con los `fuentes/*.txt` verificados: los 10 textos coinciden palabra por palabra.
3. **Números de línea como en el folleto.** Las skills fijan los cortes de línea. Aquí, como en la transcripción del folleto, el texto corre y lleva un «(5)» donde empieza cada quinta línea. Así las referencias «línea n» siguen sirviendo en cualquier ancho de pantalla. El poema conserva sus versos y sus estrofas.
4. **Fuente de cada texto.** Debajo de la lectura va la línea de crédito en cursiva pequeña, con el enlace activo. En la lectura doble, cada texto lleva la suya y su propia introducción. Se agregaron `fuente` al grupo e `introduccion` y `fuente` a cada texto de la lectura doble.
5. **La gráfica de la lectura 3 se dibuja en SVG** (`public/simulacro/figuras/lectura-key1-g3.svg`) a partir del JSON del `.md`. Va en blanco y negro, sin marcas que regalen la respuesta, como pide la skill. Su descripción completa es el texto alternativo.
6. **Retroalimentación por pregunta.** Cada pregunta de Lectura y Redacción tiene `retroalimentacion`. Se muestra en el solucionario de resultados, debajo de las opciones, con el título «Explicación», y nunca mientras el estudiante responde. Matemáticas no tiene retroalimentación por ahora.
7. **Ids con versión.** Las preguntas nuevas son `lectura-key1-N` y `redaccion-key1-N`. Un intento guardado que tenga respuestas con ids que el banco ya no tiene (por ejemplo, `lectura-12` de la Prueba de práctica) se trata como versión anterior: conserva su puntaje en el historial, pero no muestra solucionario. Lo mismo pasa con un sprint viejo que comparte el código con uno nuevo (R-01 era «Segmentos I y II»).
8. **Un sprint por lectura y por segmento, con nombre nuevo.** Todos duran 15 minutos, como los demás, y las lecturas no se parten:
   - **Lectura:** L-01 *Los inválidos* (11 ejercicios), L-02 *Volcanes vistos desde el espacio* (7), L-03 *La ameba de fuego* (7), L-04 *En paz* (7) y L-05 *Martí y Rodó* (13).
   - **Redacción:** R-01 *La barraca* (9), R-02 *Nuestro primer cigarro* (5), R-03 *El casabe* (6) y R-04 *El clima del genio* (5).
   - **Matemáticas:** M-01 a M-04 no cambian.
   - El desglose por tema del portal docente agrupa por estos sprints, así que ya no hace falta el grupo aparte de «Lectura: narrativa y ensayo».
9. **Las skills viven en el repo** (`.claude/skills/paa-lectura` y `.claude/skills/paa-redaccion`), completas, con un `ORIGEN.md` que dice que son propias de Key y cómo actualizarlas.

## Alternativas consideradas

- **Dejar los sprints de Lectura y Redacción con la Prueba de práctica:** habría dos bancos en paralelo y los sprints no se parecerían al simulacro. Soham prefirió un sprint por lectura.
- **Mostrar las líneas fijas, como en el PDF de la skill:** en el celular las líneas se volverían a partir. Los marcadores «(5)» en el texto corrido ya funcionaban con el folleto.
- **Reusar los ids `lectura-N`:** los intentos viejos mostrarían respuestas a preguntas que el estudiante nunca vio.

## Consecuencias

- Para cambiar Lectura o Redacción, se regenera el `.md` con la skill, se reemplaza en `docs/examen/simulacro-key/` y se corre `npm run importar-simulacro-key`. Si se vuelve a importar la Prueba de práctica con `importar-simulacro`, después hay que correr también este importador.
- Pendiente: Matemáticas propia de Key (skill `paa-matematicas`), con su retroalimentación.
- Las figuras de Lectura de la Prueba de práctica (`lectura-g3.webp`) quedan en `public/` solo para el importador del folleto.
- El repo es público y las skills incluyen textos literales, entre ellos la Parte 2 oficial del College Board (`paa-redaccion/referencia/`). Soham decidió subirlas completas.
