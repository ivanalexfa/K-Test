# 0002 · Preguntas frecuentes y una landing que reacciona al cursor

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Módulo:** landing
- **Autores:** Soham, con Claude Code

## Contexto

El issue #28 pide resolver las dudas que los aspirantes le hacen a Key antes de la PAA, como qué llevar, a qué hora llegar y cuántos puntos necesitan. Soham también quería una landing más viva, en la que las cosas reaccionen al acercar el cursor. Antes, los textos estaban siempre abiertos y los botones apenas cambiaban de color. Soham revisó un prototipo con capturas y video, y pidió los ajustes que se describen abajo.

## Decisión

### Preguntas frecuentes (`PreguntasFrecuentes.tsx`)

- La sección va arriba del bloque de admisiones, con filas de línea de 0.8 px como el sitio de Key. Solo lleva el título, sin frase de introducción.
- **Con cursor:** la respuesta se despliega al pasar por la pregunta, sin clic, después de 150 ms para no abrir filas de paso. Al salir se cierra.
- **Clic:** deja la respuesta fija, marcada con una × y una barra azul a la izquierda. Otro clic la suelta. En celular y con teclado, tocar o pulsar Enter abre y cierra.
- **Las 9 preguntas, en orden:**
  1. ¿Qué es la PAA?
  2. Qué llevar el día de la prueba. Solo el **documento de identificación**; el agua y algo de comer son opcionales. Ahí dan lápiz, borrador y sacapuntas.
  3. A qué hora estar: a las 7:00 a. m. en el Campus FEPADE.
  4. Preguntas y duración.
  5. Calculadora: no se permite.
  6. Si restan por respuesta mala: no.
  7. ¿Cuántos puntos necesito? Una sola pregunta con tres celdas: ser admitido 1000, aplicar a beca 1100 y máximo 1600. Los números cuentan hacia arriba al abrir. *Actualizado el 17/12/2026: Key bajó los puntajes (antes eran aprobar 1100 y beca 1300). Dentro de K-Test los niveles y la meta no cambian (ADR `examen/0004`): por ahora se mantiene la meta alta.*
  8. Si el puntaje de K-Test es oficial: no, es estimado.
  9. Cómo prepararse con K-Test.
- **Tabla de la prueba:** lectura 45 preguntas en 50 min, redacción 25 en 30 min, matemáticas 55 en 60 min, sección sorpresa 25 en 30 min e inglés 50 en 40 min. En total son 200 preguntas en 3 h 30 min, unas 3 h 50 min con los dos recesos de 10 minutos. Fuentes:
  - Los datos los dio Soham.
  - Coinciden con el folleto de la Prueba de práctica (2019) y con el manual del examinador (2024), que tiene 5 partes y dos recesos.
  - La sorpresa y el inglés no cuentan para el puntaje.
- **Mapa:** es una imagen fija de OpenStreetMap (`public/brand/mapa-fepade.webp`, 68 KB, con su crédito). El pin está en el edificio ISEADE-FEPADE, que Soham marcó. Toda la imagen enlaza a Google Maps en otra pestaña.
  - Se usa una imagen y no un mapa insertado para no cargar scripts ni cookies de Google en la landing, porque eso tocaría la política de privacidad (#37).
  - Si cambia el lugar, se vuelve a capturar.

### Interacción del resto de la landing

- **«Empezar a practicar»** (encabezado, hero y FAQ, con `BotonPastilla flecha`): crece con el rebote de Key y entra una flecha que sigue empujando a la derecha (keyframe `empujon`). Al presionar se encoge.
- **Beneficios:** van sin los íconos de dibujo, porque a Soham no le gustaron. En reposo se ve solo el título. Con el cursor:
  - la celda se levanta con sombra;
  - se llena de azul de abajo hacia arriba, con el texto en blanco (4.53:1, AA);
  - su texto se despliega y **se queda abierto**.

  En celular, que no tiene cursor, el texto está abierto desde el inicio.
- **Fichas de «¿Por qué estudiar en Key?»:** se levantan con sombra y muestran un marco negro fino a 6 px del borde. Conservan su color de carrera (Soham, 2026-12-11: ya no se llenan de negro). Además se inclinan siguiendo el cursor, hasta unos 6°.
- **Todo lo que se levanta lleva sombra.** Sin sombra, el bloque levantado deja un hueco que se ve raro.
- **Títulos de sección en peso 500**, como Key. El titular del hero sigue en 700.
- Con «reducir movimiento» nada se mueve ni se inclina: las respuestas y los rellenos aparecen sin animación. Sin cursor, la inclinación no se activa.

## Alternativas consideradas

- **Abrir las respuestas solo con clic** (acordeón clásico): Soham no quiere tener que hacer clic para leer.
- **Beneficios que se cierran al salir el cursor:** el texto se perdería apenas se mueve el cursor. Por eso se quedan abiertos.
- **Beneficios como las fichas, con inclinación:** demasiado movimiento junto. Se eligió el relleno azul sin inclinar.
- **Un mapa insertado de Google Maps:** más pesado, y con cookies de terceros.
- **Títulos en negrita (700) o en 600:** se compararon en el prototipo. Ganó el 500 de Key.

## Consecuencias

- Esto se aparta de DESIGN §9, que decía «un solo momento de movimiento por pantalla». Ahora la landing reacciona en cada sección, pero solo al acercarse el cursor o al enfocar, nunca sola al hacer scroll. DESIGN.md 1.5 lo recoge.
- `e2e/inicio.spec.ts` revisa la FAQ: pasar el cursor, fijar y soltar con clic, y el teclado. También revisa que un beneficio se quede abierto. La revisión de axe incluye la FAQ.
- Las respuestas de la FAQ se cambian en el arreglo `PREGUNTAS` de `PreguntasFrecuentes.tsx`.
