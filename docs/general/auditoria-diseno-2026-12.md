# Auditoría de diseño de K-Test · diciembre 2026 (#44)

- **Fecha:** 2026-12-11
- **Hecha por:** Claude Code con las skills del ADR [general/0008](decisiones/0008-skills-de-diseno-y-pruebas-en-navegador.md), revisada por Opus
- **Estado:** Soham eligió arreglar los 16. Todos están hechos en `feat/pulido-diseno`; abajo se anota lo que se hizo distinto a la propuesta.

Las capturas no van en el repo. Se generan de nuevo con el script de la auditoría y Soham las recibió en la sesión.

Se hizo sobre la rama `chore/skills-diseno`, con capturas a 1440×900 y 390×844 de página completa. Corrió en un servidor propio en el puerto 5174 con una copia de `origin/main:data/paa_platform.sqlite`.

**Medición.** 0 errores de consola o de red y CLS = 0 en las 28 cargas (14 pantallas × 2 tamaños). Sin desbordes horizontales (`scrollWidth` = viewport). El diseño ya es coherente con DESIGN.md (marcos de 0.8 px, radio 0, una acción protagonista). Los hallazgos son de pulido, no estructurales.

Lentes usadas: impeccable (`reference/audit.md`: touch targets < 44 px y WCAG 2.5.8; `typeset.md`/`layout.md`), improve-animations (`AUDIT.md` §1, §5, §6, §8), design-taste-frontend (solo criterios de revisión) y DESIGN.md §2, §11 como árbitro.

## Hallazgos (por impacto)

| Id | Impacto | Pantalla | Qué pasa | Regla / skill | Propuesta | Captura | Esf. |
|---|---|---|---|---|---|---|---|
| H1 | Alto | Inicio estudiante, móvil | En la tarjeta «Mis resultados» la celda «Nivel» desborda: «Competente» toca el borde derecho de la celda (`DatosEstudiante`, `src/components/estudiante/piezas.tsx:164-176`, `grid-cols-3` iguales con `text-base`). En la ficha del docente pasa lo mismo con los chips de nivel. | impeccable `audit.md` §4 (Responsive: contenido que desborda); `layout.md` | `grid-cols-[1fr_1fr_1.4fr]` en móvil, o `text-[15px] break-words` en el `dd` de «Nivel»; mantener `p-3`. | `10-inicio-mobile.png` | S |
| H2 | Alto | Inicio, listas, fichas y filas, móvil | Enlaces de acción de 19-20 px de alto: «Ver todos», «Ver historial», «Ver todo» (82×20, 97×20, 76×20) y los de pie de página (19 px). En `/docente` el nombre del estudiante mide 24 px de alto. Cae por debajo de 44 px y roza el mínimo de 24 px de WCAG 2.5.8 (medido en `medidas.json`). | impeccable `audit.md` §4 (touch targets 44×44, WCAG 2.5.8) | Mantener el texto, ampliar el área: `inline-flex items-center min-h-11 -my-2` en `EncabezadoBloque` y en los enlaces del pie (`py-2.5`). No cambia el aspecto, solo el área táctil. | `10-inicio-mobile.png`, `20-docente-mobile.png`, `01-landing-mobile.png` | S |
| H3 | Medio | Landing, móvil y táctil | Las 3 celdas de «Beneficios» arrancan con el texto cerrado y lo abren con transición de 300 ms al cargar: en la captura a 0.9 s el texto sale cortado a media línea; a los 2.5 s ya está completo (`05-beneficios-mobile-2s.png`). Causa: las clases base `grid-rows-[0fr] invisible` y las de `[@media(hover:none)]:` conviven (`Beneficios.tsx:77`). Hay un salto visible, aunque el CLS medido sea 0. | improve-animations `AUDIT.md` §1 (animar lo que ya debería estar abierto) y §6 (hover vs táctil) | Cambiar la base a `[@media(hover:hover)]:grid-rows-[0fr] [@media(hover:hover)]:invisible` y abierto por defecto. Así en táctil nunca hay estado cerrado ni transición. | `01-landing-mobile.png`, `05-beneficios-mobile-2s.png` | S |
| H4 | Medio | Landing, fichas de carrera (escritorio y móvil) | El texto del enlace («Descubre …») es `text-sm` (14 px) subrayado y, cuando ocupa 2 líneas («Descubre por qué la industria es nuestra aliada»), la flecha ↗ queda suelta a la derecha y fuera de línea con las demás fichas (`PorQueKey.tsx:93-99`). | design-taste `SKILL.md` (alineación y bordes iguales); `typeset.md` (jerarquía) | `items-start` en el `inline-flex`, `[&>svg]:mt-[3px]` y `text-pretty`. Acortar el texto o poner `min-h` de 2 líneas en el pie de las 4 fichas para que las flechas queden alineadas. | `01-landing-desktop.png` | S |
| H5 | Medio | Resultados `/resultados/<id>` | En un sprint con 0 de 14 respuestas, la cabecera azul dice «Nivel estimado del tema: Emergente» y en la lista los 13 reactivos llevan una pastilla roja «Sin responder · Correcta: X». Mucho rojo para algo que no es un error, y se dice un nivel con 0 datos. No se pudo ver con puntaje real: el script entrega 1 respuesta. | impeccable `critique-rubric.md` (estados y feedback); DESIGN.md §1 Estados (el error es para errores) | «Sin responder» con `text-key-texto-suave` y borde `border-key-negro` (sin `estado-error`); reservar el rojo para «Respondiste X». Con 0 respondidas, mostrar «Aún sin nivel» en lugar del nivel. | `19-resultados-desktop.png` | M |
| H6 | Medio | Examen, escritorio | Debajo de las 4 opciones quedan unos 380 px vacíos y el pie con «Anterior / Siguiente» pegado abajo. El contenido va en una columna de 700 px sobre 1440. Es válido por foco, pero las opciones quedan chicas (alto 61 px) y los íconos de «tachar» (≈ 18 px) lejos de la letra. | impeccable `layout.md` (ritmo vertical y escala); DESIGN.md §2 (texto grande 20/30 en intro) | Subir el enunciado a `text-xl leading-[30px]` y las opciones a `min-h-[72px]`. No tocar el layout del pie. | `16-examen-pregunta-desktop.png` | M |
| H7 | Medio | Examen, móvil | El pie duplica la posición: el botón «1/14» del encabezado y «Pregunta 1 de 14» centrado, que además parte en 2 líneas y hace el pie más alto que el de escritorio. | design-taste (redundancia), `layout.md` | Quitar el texto del pie en `max-sm` y dejar solo el botón del encabezado; o mostrar solo «1 de 14» en una línea (`whitespace-nowrap`). DESIGN §11 ya pide quitar lo que repite el texto de al lado. | `16-examen-pregunta-mobile.png` | S |
| H8 | Medio | Estudiante y docente, ambas | Texto de 12 px en etiquetas que se leen: rangos de nivel (`400–799…`), «estimado del tema» (`piezas.tsx:220`, `PaginaIntentosDocente.tsx:160`), rótulos de los datos (`piezas.tsx:170`) y el rol «Docente». DESIGN.md §2 fija 14/20 como el mínimo («Pequeño»). Medido en `medidas.json`. | impeccable `typeset.md` (tamaño mínimo); DESIGN.md §2 | `text-xs` → `text-sm` en esos 4 sitios; en las chips de nivel conservar `font-mono-num` pero a 13 px como mínimo (`text-[13px]`). | `10-inicio-desktop.png`, `22-docente-intentos-mobile.png` | S |
| H9 | Medio | Docente, intentos (móvil) | 16 tarjetas apiladas sin paginar ni agrupar: la captura mide 4154 px. Cada una repite «Sprint», «estimado del tema» y «Puntaje —» (un guion para sprints). | impeccable `critique.md` (carga cognitiva y densidad) | En sprints, no mostrar la línea «Puntaje —» (`a.mode !== 'simulacro'` ya existe en `:160`). Limitar a 10 y botón «Ver más» (pastilla con borde). Esfuerzo mayor por la paginación. | `22-docente-intentos-mobile.png` | M |
| H10 | Bajo | Landing, hero | La frase bajo el titular es de 16-17 px (`Hero.tsx:38`, `text-lg`/`sm:text-xl` a 560 px) y en la captura se lee pequeña frente al titular de 72 px. Sobre foto, con velo. | impeccable `typeset.md` (jerarquía por salto de escala); DESIGN.md §2 (texto grande 20/30) | `text-xl leading-[30px] sm:text-[22px]` con `max-w-[640px]`. Ya cumple contraste; solo es escala. | `01-landing-desktop.png` | S |
| H11 | Bajo | Docente, nuevo material | El panel «Así lo verá el estudiante» usa fondo `#F5F7FA` en todo el panel (≈ 1000 px de alto). DESIGN.md §11 reserva ese gris para el elemento activo y los estados vacíos. | DESIGN.md §11 (Gris claro) | Dejarlo `bg-key-blanco` con el borde fino, y el rótulo en una celda con borde. El gris solo en el estado vacío («El resumen aparece aquí»). | `24-docente-material-nuevo-desktop.png` | S |
| H12 | Bajo | Docente, nuevo material | La zona de carga usa borde punteado (`PaginaFormularioMaterial.tsx:424`, `border-dashed`). Key no usa punteados; es el único en toda la app. | DESIGN.md §3 (líneas finas continuas); design-taste (un solo sistema) | `border-solid` y un fondo `hover:bg-key-gris-claro`; el ícono Upload ya ayuda a reconocer la acción. | `24-docente-material-nuevo-desktop.png` | S |
| H13 | Bajo | Docente, lista de estudiantes | «Ver ficha» repite la misma pastilla en las 14 filas y la cabecera «Lectura y Redacción» parte en 2 líneas. Hay 2 filas idénticas («Ivan Figueroa», datos de prueba). | impeccable `critique.md` (repetición); DESIGN.md §11 (acción por fila siempre visible: se respeta) | Cabecera en `whitespace-nowrap` con «L. y Red.» solo si no cabe, o ensanchar la columna. Filas repetidas son del dato, no del diseño. | `20-docente-desktop.png` | S |
| H14 | Bajo | Inicio, títulos largos (móvil) | Los títulos de sprints y material se truncan con puntos suspensivos («Datos, estadística y probabili…»). Se pierde justo la parte que distingue un sprint de otro. | impeccable `layout.md` (no truncar lo identificador) | `line-clamp-2` en lugar de `truncate` en `piezas.tsx:131` y `:187`. | `10-inicio-mobile.png` | S |
| H15 | Bajo | Landing, FAQ y beneficios | El hover usa `transition-[translate,color,box-shadow]` y el relleno azul 300 ms; el cierre y apertura de respuestas se hace por alto medido (grid-rows). La FAQ responde al pasar el cursor tras 150 ms (decisión del dueño). Ver «Descartado». Solo queda: el `translate-y-[101%]` del relleno no usa `will-change`, (no verificado en dispositivo real) y el hover no está limitado a `@media (hover:hover)` en las fichas de `PorQueKey.tsx:73` (se dispara con el primer toque en táctil). | improve-animations `AUDIT.md` §6 (hover ungated en táctil) | Envolver `hover:-translate-y-1.5` y la sombra con `[@media(hover:hover)]:`. Sin cambios de duración. | `01-landing-mobile.png` | S |
| H16 | Bajo | `/entrar` | Fondo negro total con la tarjeta blanca centrada y, debajo, «Cuentas de prueba (solo desarrollo)» en el mismo bloque. El pie «¿Eres docente? …» está en `text-key-texto-suave` 14 px de poco peso, sobre la línea gris suave. Es la única pantalla sin encabezado ni barra de Key. | design-taste (consistencia del sistema); DESIGN.md §4 | Añadir la franja degradada de 6 px bajo el logo o encima de la tarjeta, y subir el pie a `text-key-texto`. El selector de cuentas de prueba, ocultarlo en producción (ya depende de `VITE_ENABLE_DEMO_ACCOUNTS`; confirmar que no sale en Vercel). | `03-entrar-desktop.png` | S |

## Cómo quedó

Los 16 están hechos. Esto es lo que salió distinto de la propuesta:

- **H1:** la rejilla quedó `grid-cols-[auto_auto_minmax(0,1fr)]` en celular, porque a 320 px «Simulacro» tampoco cabía con `1fr_1fr_1.4fr`.
- **H7:** «Pregunta N de M» no se borró. En celular queda solo para lectores de pantalla (`sr-only`), y en pantallas más grandes va en una línea.
- **H9:** «Ver más» suma 10 intentos cada vez, y la cuenta vuelve a 10 cuando cambia un filtro.
- **H14:** en escritorio (`lg`) los títulos vuelven a una línea, para que el inicio quepa en 1440×900 sin scroll; los dos renglones quedan para celular y tableta.
- **H8:** también subió a 14 px el crédito del mapa de la FAQ («© Colaboradores de OpenStreetMap»), que la segunda medición encontró en 12 px.
- **H16:** las cuentas de prueba solo aparecen con `VITE_ENABLE_DEMO_ACCOUNTS=true`. El repo no la activa para producción, pero queda por confirmar que Vercel no la tenga.

Las pruebas están en `e2e/pulido.spec.ts`:
- No hay desbordes de 1280 a 320 px.
- Los enlaces «Ver …» miden 44 px o más.
- En celular, los beneficios se ven abiertos.
- Un sprint sin respuestas dice «Aún sin nivel».
- El pie del examen en celular no repite la posición.
- Intentos muestra «Ver más».

## Segunda pasada: todo lo bueno de cada skill

La primera pasada descartó en bloque las skills de movimiento y solo usó lo que se veía en las capturas. Soham pidió aprovechar todo lo útil de cada skill y descartar solo el punto exacto que choca con la marca. De ahí salieron dos inventarios, implementados en `feat/movimiento-emil`:

- [Movimiento con las skills de Emil](auditoria-diseno-2026-12-movimiento.md): 39 puntos (lote A, piezas compartidas; lote B, páginas y examen).
- [Impeccable, Taste, Web Interface Guidelines, design-system, brand y ui-ux-pro-max](auditoria-diseno-2026-12-skills.md): 36 puntos (O1 a O36).

**Los dos pendientes también se hicieron:** A15, la fuente de reserva con las medidas de Albert Sans tomadas en el navegador (`src/index.css`), y O15, el aviso al salir con cambios desde cualquier enlace, «Salir» o «Atrás» (`src/hooks/useAvisoSalida.ts`).

## Tercera pasada: pantallas nuevas y detector

Revisión final de todo lo que llegó después de las dos auditorías grandes (#56 a #59): transiciones, peso al presionar, deslizar entre pestañas, barra inferior, título grande, volver desde el borde, hojas, vista previa, isla del reloj, avisos, atajos y modo oscuro.

**El detector corrió desde sus reglas, no desde su binario.** Las reglas de Impeccable se leyeron como texto de su fuente (no se compiló ni se ejecutó nada, ni `npx`) y se escribieron como un script propio de Node con Playwright: 25 pantallas y estados abiertos (hoja, vista previa, isla expandida, aviso, panel de atajos, selector de apariencia) en claro y oscuro, a 1280×800 y 390×844 (100 pantallas). Implementa franjas laterales, gris sobre color, contraste (con el margen de aviso), degradados morados, texto con degradado, brillo en oscuro, tarjetas anidadas, íconos en baldosa, kickers y etiquetas numeradas, jerarquía plana, tracking, rebote, rayas y relleno en los textos, más las reglas de la marca (14 px, 44 px, mayúsculas, sombras).

**Qué encontró.** 2 974 coincidencias en bruto; 2 770 se descartan con razón (rebote de `--ease-key`, franja de Key, KaTeX, pestaña activa, celdas «—»). Quedaron 204 reales, que son 9 problemas distintos:

| Qué | Arreglo |
| :--- | :--- |
| Texto de 12 px en teclas y separadores de atajos, en la segunda línea de los avisos y en los números de línea de la lectura | 14 px y 13 px |
| Avisos que desaparecían a los 4 s aunque dijeran «Sin conexión» o fueran un error | 4 s, 6 s con segunda línea, 8 s si informan, y los errores se quedan hasta cerrarlos |
| Botones de título de «Beneficios» de 28 px en celular, enlace del logo de 36 a 43 px, botón «π» de 35 px | Área de 44 px o más sin mover el diseño |
| Sombra negra de aviso e isla invisible en oscuro | Sin sombra en oscuro |
| Asa de la vista previa casi invisible | Mismo color que la de la hoja |

Después de arreglar, el detector da 6 coincidencias reales (0 fallos, 6 avisos de sombra en claro, descartados abajo). Cero huellas de IA, cero saltos de encabezados y cero desbordes. Las pruebas siguen verdes.

**Descartado y por qué:**
- Sombra suave de avisos, isla y hojas en claro: separa una capa flotante; DESIGN §9 ya pide sombra a lo que se levanta.
- Teclas con esquinas redondeadas: son una tecla, no un bloque (estilo Mac, decisión de Soham).
- Franja `--key-degradado` y su rosa atenuado en oscuro: es el degradado de Key (DESIGN §1), aunque el detector lo lea como morado.
- Curva con rebote `--ease-key` (aviso de rebote): es la curva de la marca.
- Enlace «Saltar al contenido» en acceso, 404 e instrucciones del examen: páginas de una sola acción.
- Pista visible para mantener presionado: decisión de producto, queda anotada para probar con estudiantes.
- Falsos positivos del script (KaTeX, pestaña activa sobre un azul hermano, botón deshabilitado, anillo `auto`).

## Descartado por la marca (DESIGN.md manda)

- **Solo el movimiento «sobrio, rápido y casi invisible» de Emil:** no se quitan animaciones de hover, no se bajan las duraciones a menos de 200 ms y no se quita el rebote. Todo lo demás de sus skills sí se aplicó (ver «Segunda pasada»).
- **Quitar la apertura de la FAQ al pasar el cursor** y los 150 ms de retardo (ADR landing/0002, decisión de Soham).
- **design-taste-frontend:** sombras suaves, tarjetas redondeadas, íconos en chips, degradados como fondo, secciones «un hero + shader». DESIGN §11 dice «Sin sombras, degradados, tarjetas flotantes» y radio 0.
- **impeccable (`typeset`/`critique`):** pedir otra fuente que no sea Albert Sans, o mayúsculas con espaciado en etiquetas. Albert Sans es la fuente de Key; las etiquetas van en frase normal.
- **«Un solo momento de movimiento por pantalla»** (DESIGN §9 antes de 1.5): ya no aplica a la landing.
- **Cambiar la página 404 o su movimiento** (ADR general/0006, diseño B elegido por Soham).
- **Más color en el portal interno** (acentos de carrera en el estudiante): DESIGN §1 los limita a la landing.
- **Contraste de «Competente» azul sobre gris claro:** ya cubierto por `e2e/accesibilidad.spec.ts`.

## Métodos de prueba en navegador (3 líneas)

1. **Script de Playwright** (usado): reproducible, medimos CLS y errores de consola, sesiones por `sessionStorage` (`ktest_usuario`), capturas a página completa en 2 tamaños y cero dependencias nuevas.
2. **Playwright MCP añadiría** exploración interactiva con el árbol de accesibilidad (útil para probar estados raros como hover, foco por teclado o respuestas del examen) y la posibilidad de iterar un arreglo sin reescribir el script.
3. **Costo del MCP:** cada paso es un viaje de ida y vuelta con tokens, no deja un artefacto repetible ni mide CLS por sí mismo. Recomendación: script para la auditoría y la regresión, MCP solo para depurar un caso puntual.
