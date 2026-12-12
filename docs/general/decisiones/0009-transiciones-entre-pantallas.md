# 0009 · Transiciones entre pantallas con Motion

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Módulo:** general
- **Autores:** Soham, con Claude Code

## Contexto

Soham quiere que K-Test se mueva como un iPhone o una Mac. El movimiento tiene que guiar la mirada hacia el lugar de donde viene cada cosa: lo que abres crece desde lo que tocaste y, al cerrar, vuelve a ese lugar.

Hasta el ADR 0008 solo había microinteracciones (presionar, modales, listas). Faltaba moverse **entre pantallas**. La primera prueba usó una capa de color que crecía desde el botón. Soham la rechazó: prefiere ver la pantalla real.

## Decisión

**Librería: Motion** (`motion`), no las View Transitions nativas del navegador. Las nativas no existen en iPhones con iOS viejo, y muchos estudiantes los usan. Motion funciona en todos los navegadores, y los resortes y las interrupciones salen del mismo código.

**Tipos de movimiento** (la tabla con tiempos está en `docs/marca/DESIGN.md` §9):

- **Entre pestañas del portal:** la pantalla se desliza de lado, hacia donde está la otra pestaña según su orden.
- **Jerarquía (entrar y salir de un detalle):** entra desde la derecha y sale hacia ella, con una salida más corta que la entrada.
- **La pantalla real crece desde el botón** (examen, sprints, material, fichas, solucionario) y se encoge hasta él al cerrar, como una app de iPhone. No hay capa de color. Si el botón ya no está, se encoge hacia donde estaba.
- **Pulsación con peso en todo lo interactivo:** responde al **bajar** el puntero, no al soltar. Se hunde de inmediato y vuelve con el rebote de Key. Si el puntero se aleja, se cancela.
- **Deslizar entre pestañas en el celular:** la pantalla sigue al dedo 1:1, con banda elástica en los bordes.
- **Detalle oculto hasta seleccionar:** en computadora sale al pasar el cursor o con el foco. En el celular, al mantener presionado, se abre una vista previa.
- **Pestañas con íconos:** la activa se ensancha y muestra su nombre; las demás quedan como ícono.

**Accesibilidad:** con «reducir movimiento» todo pasa a un fundido corto. El detalle oculto siempre está disponible para lectores de pantalla.

## Skills usadas

| Skill | Qué se tomó | Qué se descartó |
| :--- | :--- | :--- |
| `vercel-react-view-transitions` | Tiempos (salida 150 ms, entrada 210 ms, movimiento 400 ms), salidas más rápidas que entradas, solo `transform` y `opacity`, y mostrar el origen en lo que se abre | El fundido entre pestañas: Soham pidió que las pestañas se **deslicen de lado**, no que se desvanezcan. Tampoco se usa su API, porque es de las View Transitions nativas |
| `apple-design` | Responder al tocar, seguir al dedo 1:1, interrupciones que retoman la velocidad, abrir y cerrar por el mismo camino y banda elástica | Resortes sin rebote por defecto (Key tiene rebote), barras translúcidas con desenfoque (Key es plana) y la fuente del sistema (Key usa Albert Sans) |
| `gestures` | Deslizar con umbral de unos 10 px, cerrar por distancia o por velocidad, y mantener presionado | Nada |
| `mobile-native` | Sin retraso al tocar, sin resaltado de toque, y el hover solo con cursor | Nada |
| `interrupt-ui`, `choreograph`, `animate` | Cada animación se puede interrumpir sin saltos; el orden de lo que se mueve | Nada |

La marca de Key manda (`docs/marca/DESIGN.md`), así que el rebote se queda.

## Alternativas consideradas

- **View Transitions nativas:** menos código, pero no funcionan en iPhones viejos y no se pueden interrumpir con un resorte.
- **Capa de color que crece desde el botón:** funcionaba, pero Soham la rechazó. Se pierde la sensación de abrir la pantalla de verdad.
- **CSS puro:** sirve para el hover, no para animar una pantalla que se desmonta ni para seguir al dedo.
- **Solo un fundido entre pantallas:** el más simple, pero no guía la mirada.

## Consecuencias

- El bundle principal crece unos **19 KB gzip** por Motion.
- Con «reducir movimiento» solo hay fundidos, sin desplazamiento ni escala.
- Los navegadores viejos también tienen todas las transiciones, porque Motion no depende del navegador.
- Las pantallas que salen quedan congeladas en su sitio mientras se van (`popLayout` e `inert`), así que no reciben clics.
- El código vive en `src/movimiento/`. Cualquier pantalla nueva que se abra desde un botón debe guardar su origen (`origen.ts`) para poder volver a él.
- Los tiempos y los resortes salen de `src/movimiento/transiciones.ts`. Si cambia `--ease-key` en `index.css`, cambia también allí.
