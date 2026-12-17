# 0007 · Simulacro con las pruebas v4 de Key en las tres partes y sprints por área de Matemáticas

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Módulo:** examen
- **Autores:** Soham, con Claude Code
- **Cambia:** ADR 0003 en Matemáticas y en sus sprints, y ADR 0006 en las versiones de las pruebas, los ids y el Segmento III.

## Contexto

El ADR 0006 puso en el simulacro la Lectura y la Redacción de Key, pero Matemáticas seguía siendo la Prueba de práctica del College Board. Desde entonces, las tres pruebas de Key llegaron a su versión 4 (16/12/2026), en la carpeta del Proyecto PAA (Claude):

- **Lectura:** *Prueba completa 1*, v4. Tiene los mismos textos, pero se revisaron los ítems y su proceso frente al oficial. La lectura 1 trae ahora una nota al pie.
- **Redacción:** *Prueba de redacción 2*, v4. Cambió el Segmento III: el texto de Coll y Toste sobre el casabe no tenía ninguna figura viva, así que se reemplazó por «Historia de la cuchara y el tenedor», de José Martí (*La Edad de Oro*, 1889).
- **Matemáticas:** *Prueba de matemáticas 1*, v4, la primera de la skill `paa-matematicas`. Tiene 55 ejercicios en 60 minutos, sin calculadora. Cada uno es gemelo de proceso del ejercicio oficial de su posición, con las figuras dibujadas por script, la clave verificada por máquina y la retroalimentación con área, tema, capacidad y habilidad.

## Decisión

1. **El simulacro usa las tres pruebas v4 de Key.** Los `.md` se copiaron a `docs/examen/simulacro-key/`: `lectura-prueba-completa-1.md`, `redaccion-prueba-2.md` y `matematicas-prueba-1.md`. Los tiempos y las cantidades no cambian.
2. **Un solo importador para las tres partes.** `scripts/importar-simulacro-key.mjs` (`npm run importar-simulacro-key`) lee ahora también Matemáticas y reescribe las tres partes de `src/data/simulacroPaa.json`. En Matemáticas, revisa que haya 55 preguntas con numeración continua, cuatro opciones del 1 al 45, clave y retroalimentación en todas, y que la clave de cada «### Ejercicio N (clave X)» coincida con la tabla. La estructura es la misma que tenía la Prueba de práctica:
   - **Grupos:** g1 (1-15), g2 (16 y 17, con la figura compartida y el anuncio «Utilice la siguiente gráfica…»), g3 (18-45) y g4 (46-55, con las instrucciones, las observaciones y la nota de las preguntas abiertas). El importador saca del anuncio qué ejercicios comparten la figura.
   - **Respuestas abiertas:** `clave` es la primera respuesta aceptada y `aceptadas` las trae todas (en el 47, 2, 5 y 8). En una fracción que no da un decimal exacto se agrega el decimal truncado a tres cifras, como en la hoja de respuestas (1/12 y .083). El resto de las formas equivalentes (0.9, .9 y 9/10) ya las acepta `esCorrecta`.
   - **Retroalimentación:** el cuerpo de cada «### Ejercicio N», con su línea de área y tema, la solución, los otros caminos y por qué fallan las otras opciones. `TextoPaa` ya muestra sus negritas, listas, «\$» y fórmulas.
3. **Figuras de Matemáticas en .webp.** Las 17 figuras PNG de la prueba se convirtieron con sharp a `public/simulacro/figuras/matematicas-key2-<N>.webp`. La figura compartida es `matematicas-key2-g2.webp`, y la hoja de referencia queda en dos imágenes, `formulario-key2.webp` y `referencia-key2.webp` (el triángulo con la altura). La hoja de fórmulas muestra las dos. Para eso, `PartePaa` suma `figuraTriangulo` y el texto alternativo de cada imagen.
4. **Texto alternativo escrito a mano.** El `.md` solo dice «Figura del ejercicio N» y `items.json` guarda los datos de cada figura, no una descripción. Las descripciones están en `docs/examen/simulacro-key/matematicas-prueba-1-figuras.json`, en texto plano para los lectores de pantalla, y se escribieron mirando cada figura. Si falta una, el importador se detiene.
5. **Prefijo `key2`.** Todas las preguntas pasan a `lectura-key2-N`, `redaccion-key2-N` y `matematicas-key2-N`. Los intentos guardados con `key1` o con la Prueba de práctica quedan como versión anterior: conservan su puntaje, pero no muestran solucionario (como en el ADR 0006).
6. **Trece sprints: uno por lectura, uno por segmento y uno por área.** Todos duran 15 minutos:
   - **Lectura:** L-01 a L-05, con los mismos rangos.
   - **Redacción:** R-01 a R-04, con los mismos rangos. R-03 pasa a *Segmento III · Historia de la cuchara y el tenedor*.
   - **Matemáticas:** uno por área, según la columna Área de la clave, con las abiertas de esa área: M-01 *Aritmética* (1-11, 46 y 47; 13 preguntas), M-02 *Análisis de datos y probabilidad* (12-20, 48 y 49; 11), M-03 *Álgebra* (21-33 y 50-52; 16) y M-04 *Geometría* (34-45 y 53-55; 15). Las descripciones salen de los temas de la retroalimentación.
   - Con esto se cierra el #46 con 13 sprints, uno por lectura, segmento y área, y no con los 9 que decía el issue.
7. **Se comprobaron los textos.** Los 6 textos de Lectura y los 4 de Redacción del JSON coinciden palabra por palabra con los `fuentes/*.txt` de cada simulacro.

## Alternativas consideradas

- **Dejar Matemáticas con la Prueba de práctica hasta tener más pruebas propias:** el simulacro tendría dos orígenes y Matemáticas seguiría sin retroalimentación.
- **Sprints de Matemáticas por tema, como en el ADR 0003:** la prueba de Key trae el área de cada ejercicio en su clave, así que el sprint por área coincide con el subtotal que da la prueba.
- **Mantener el prefijo `key1`:** los intentos viejos de Redacción mostrarían el Segmento III nuevo a quien respondió el del casabe.
- **Sacar la descripción de cada figura de `items.json`:** solo trae los datos para dibujarla. Generar el texto con un script daría frases rígidas para cada tipo de figura.

## Consecuencias

- Para cambiar una parte, se regenera el `.md` con su skill, se reemplaza en `docs/examen/simulacro-key/` y se corre `npm run importar-simulacro-key`. Si cambian las figuras de Matemáticas, hay que convertirlas otra vez a .webp y revisar su texto alternativo.
- `scripts/importar-simulacro.mjs` (el del folleto) ya no hace falta, pero se queda en el repo. Si se vuelve a correr, después hay que correr `importar-simulacro-key`.
- Las figuras y los documentos de la Prueba de práctica (`matematicas-<N>.webp`, `matematicas-g2.webp`, `referencia-formulas.webp`, `lectura-g3.webp` y el ADR 0003) se quedan en el repo por decisión de Soham, pendiente del #48. Se borró solo `lectura-key1-g3.svg`, que generaba el importador y ya nadie usa.
- El título del intento de simulacro pasa de «Simulacro PAA (Prueba de práctica)» a «Simulacro PAA».
- Matemáticas ya tiene retroalimentación: el solucionario la muestra en las tres partes.

## Actualización del 17/12/2026: versión final (v5)

- Las tres pruebas se actualizaron a su versión final, la v5 de las skills. Lectura y Redacción conservan sus textos y sus rangos de sprints, con ítems y retroalimentación revisados.
- Matemáticas v5 ya no hace gemelos del oficial: arma cada ejercicio desde un banco de patrones. Las áreas y los rangos de M-01 a M-04 no cambian. Ahora tiene 7 figuras (15, 17, 19, 24, 28, 36 y 41) más la hoja de referencia; las figuras anteriores se borraron y su texto alternativo se reescribió mirando cada imagen.
- Los ids siguen siendo `key2`, porque esta versión todavía no llegó a `main`.
- Las skills `paa-lectura`, `paa-redaccion` y `paa-matematicas` quedan iguales a las vigentes. De `paa-matematicas` no se sube `referencia/corpus_aprendo_libre.json` (preguntas de Aprendo Libre), porque el repositorio es público.
