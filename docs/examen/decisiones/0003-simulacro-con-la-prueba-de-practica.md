# 0003 · Simulacro con la Prueba de práctica de la PAA y sprints de 15 minutos

- **Estado:** Aceptada. Lectura, Redacción y sus sprints cambiaron con la ADR 0006, y Matemáticas y sus sprints con la ADR 0007: el simulacro ya no usa la Prueba de práctica. Su importador y sus figuras se quitaron del repo el 17/12/2026.
- **Fecha:** 2026-11-15
- **Módulo:** examen
- **Autores:** Soham, con Claude Code

## Contexto

El simulacro usaba 10 preguntas de ejemplo escritas para la maqueta. Para la prueba con los directivos de Key tenía que verse y sentirse como la PAA real. Key tiene permiso del College Board para usar la Prueba de práctica (folleto de 2018) con fines no comerciales, y Soham entregó su transcripción de las partes de Lectura, Redacción y Matemáticas (la parte de Inglés no se usa).

## Decisión

1. **El simulacro es la Prueba de práctica, en el orden del folleto:**

   | Parte | Ejercicios | Tiempo |
   | :--- | :---: | :---: |
   | 1 · Lectura (5 lecturas; la última es doble, A y B) | 45 | 50 min |
   | 2 · Redacción (4 segmentos) | 25 | 30 min |
   | 3 · Matemáticas (45 de selección múltiple y 10 de respuesta abierta) | 55 | 60 min |

2. **El texto entra tal cual con un importador**, no copiado a mano: `scripts/importar-simulacro.mjs` lee la transcripción en Markdown y genera `src/data/simulacroPaa.json` con partes, grupos (lecturas o segmentos), preguntas y claves. Así una corrección se hace en la transcripción y se vuelve a importar (ver `docs/examen/cargar-simulacro.md`).
3. **Integridad revisada:** las 125 preguntas tienen clave y las de opción múltiple tienen sus cuatro opciones (`src/estado/examenes.test.ts`). Además, se comparó palabra por palabra contra el texto del PDF: los enunciados, opciones, lecturas y segmentos coinciden al 100 %. Lo único que no está en el PDF son las descripciones de las figuras, que hizo quien transcribió.
4. **Las figuras son las del folleto:** 18 imágenes recortadas del PDF (las 15 de Matemáticas, la gráfica de las preguntas 16 y 17, la gráfica de pastel de la tercera lectura y la hoja de fórmulas), en `public/simulacro/figuras/`. La descripción de la transcripción pasa a ser el texto alternativo de cada imagen.
5. **Tipos de pregunta:** opción múltiple (A–D) y respuesta abierta. La abierta acepta formas equivalentes, como en la hoja de respuestas: `1/9` o `.111`, y `1.55` o `1,55`.
6. **Cada parte empieza con sus instrucciones**, como la portada de cada parte del folleto, y el reloj corre al pulsar «Empezar». Al cerrar una parte no se puede volver a ella, como en la PAA.
7. **«Terminar examen»** está siempre en el encabezado. Pide confirmación con cuántas preguntas faltan y cuántas están marcadas, y entrega aunque falten preguntas o partes. Facilita las pruebas y el uso real.
8. **Sin scroll de la página:** el examen ocupa exactamente la pantalla. En Matemáticas, «Marcar para revisar» siempre está a la vista y las marcadas se ven en el mapa de preguntas. Si un enunciado no cabe, se desplaza solo su panel.
9. **La prueba real no tiene pistas:** se quitan la pista y la etiqueta de tema de cada pregunta. «Fórmulas» abre la información de referencia de la parte de Matemáticas, la misma del folleto.
10. **Ocho sprints de 15 minutos** con los mismos ejercicios. Llevan una cantidad de preguntas proporcional al tiempo: la PAA da cerca de un minuto por pregunta. Las lecturas y los segmentos no se parten.
    - **Matemáticas, por tema:**
      - M-01 Números y operaciones: 14 ejercicios.
      - M-02 Datos, estadística y probabilidad: 10.
      - M-03 Álgebra y funciones: 16.
      - M-04 Geometría y medición: 15.
    - **Redacción:** R-01 Segmentos I y II (14) y R-02 Segmentos III y IV (11).
    - **Lectura:** L-01 Textos informativos (14) y L-02 Lecturas comparadas (13).

## Alternativas consideradas

- **Preguntas originales con la misma estructura:** sin depender del permiso, pero no es «la prueba real» que se quería mostrar.
- **Describir las figuras con texto o dibujarlas en SVG:** se pierde el aspecto del folleto; las imágenes recortadas son idénticas.

## Consecuencias

- El banco de ejemplo (`mockPaaExam.json`), sus vistas (`ReadingQuestionView`, `MathQuestionView`) y las fórmulas dibujadas a mano se eliminan. El examen usa `VistaPregunta`, `TextoPaa` y las piezas de `src/components/examen/`.
- Los intentos guardados con el banco anterior siguen en el historial con su puntaje, pero sin solucionario («es de la versión anterior del simulacro»).
- Pendiente: el material es del College Board; si la plataforma se abre fuera de Key o cambia su uso, hay que revisar el permiso.
