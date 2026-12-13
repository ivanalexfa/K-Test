# DESIGN.md · K-test, un producto de Key Institute

**Versión 1.0 · 10 de noviembre de 2026.** Sistema de diseño vivo: se actualiza en el mismo PR que cambia la interfaz.

K-test **no es una sub-marca**. Se ve y se siente como una extensión de [keyinstitute.com](https://www.keyinstitute.com/): mismo logo, misma fuente, mismos colores, mismas proporciones. «K-test» es solo el nombre del producto.

**De dónde sale.** Todo lo de este documento se midió en el sitio de Key (a 1440 px, con las herramientas del navegador), en su portal de admisiones (`admisiones.keyinstitute.com`), en su formulario de información (`info.keyinstitute.com/admisiones`) y en su Instagram ([@keyinstitute.sv](https://www.instagram.com/keyinstitute.sv/)), siguiendo la auditoría por canal de la skill `brand`. Las decisiones que tomó el equipo sobre esa base se marcan como **Decisión K-test**.

## Referencia rápida

| | |
| :--- | :--- |
| Color principal | Azul Key `#006DFF`, sobre blanco y negro |
| Fuente | Albert Sans (300–700) |
| Botón principal | Pastilla azul (`rounded-full`), texto blanco |
| Borde característico | Línea fina de 0.8 px en negro |
| Voz | Directa, segura, de ingeniería: «Aprende haciendo», «Ingenieros para la vida» |
| Tokens | `src/index.css` (`@theme`) |
| Manuales visuales | [Key](manuales/key/index.html) y [K-Test](manuales/k-test/index.html) (ADR [marca/0004](decisiones/0004-manuales-de-marca.md)). Este documento sigue siendo la fuente técnica |
| Imagen para compartir | `public/og/k-test.jpg` (1200 × 630, foto con el titular centrado). Fuente en `og/k-test.html` (ADR [general/0007](../general/decisiones/0007-seo-y-vista-previa.md)) |

## 1. Color

### Principales
| Nombre | Hex | Token | Uso |
| :--- | :--- | :--- | :--- |
| Negro | `#000000` | `key-negro` | Barras de anuncio, botones secundarios, bordes finos |
| Blanco | `#FFFFFF` | `key-blanco` | Fondo general |
| Azul Key | `#006DFF` | `key-azul` | Botón principal, bloques de llamado, enlaces, foco |
| Azul Key (hover) | `#0058D1` | `key-azul-hover` | Estado hover/activo del azul. **Decisión K-test** (Key no lo define) |

### Neutros
| Nombre | Hex | Token | Uso |
| :--- | :--- | :--- | :--- |
| Tinta | `#111111` | `key-tinta` | Titulares; fondo oscuro de los hero de carrera |
| Texto | `#333333` | `key-texto` | Texto corrido (12.6:1 sobre blanco) |
| Texto suave | `#5C6670` | `key-texto-suave` | Texto secundario (5.9:1). **Decisión K-test** |
| Gris | `#E3E7E8` | `key-gris` | Footer, divisores suaves |
| Gris claro | `#F5F7FA` | `key-gris-claro` | Fondos de sección (logos de aliados en Key) |

### Carreras: solo acentos
Cada carrera de Key tiene un color y un ícono (un trozo del isotipo). Nunca compiten con el azul.

| Carrera | Hex | Token | Ícono |
| :--- | :--- | :--- | :--- |
| Ingeniería y Ciencias de la Computación Integradas | `#31E083` | `carrera-computacion` | `public/brand/key/carreras/computacion.svg` |
| Ingeniería Industrial y Manufactura Avanzada | `#F5F500` | `carrera-industrial` | `…/industrial.svg` |
| Ingeniería Mecatrónica y Robótica | `#9746FF` | `carrera-mecatronica` | `…/mecatronica.svg` |
| Ingeniería Química y Procesos Digitales | `#FC8524` | `carrera-quimica` | `…/quimica.svg` |

- En Key, cada carrera es un bloque de color plano con su ícono y su nombre en negro, y el botón de su página va en su color con texto negro.
- **Decisión K-test:** los colores de carrera aparecen **en la landing**, en las fichas de «¿Por qué estudiar en Key?» y de carreras. En el resto de la app no se usan, para que nada compita con «Empezar a practicar».

### Degradado
`linear-gradient(90deg, #006DFF, #FBD2FF 63%, #F5F500)` (variable `--key-degradado`). Key lo usa **solo como franja fina** (unos 6 px) bajo las barras negras de «Admisiones». Nunca como fondo de un bloque.

### Estados (**Decisión K-test**)
Key no define colores de estado. Para resultados, pistas y descartes del examen:

| Estado | Texto | Fondo | Contraste del texto |
| :--- | :--- | :--- | :--- |
| Éxito | `#0B7A43` `estado-exito` | `#E8FBF1` `estado-exito-fondo` | 5.4:1 |
| Alerta | `#7A5A00` `estado-alerta` | `#FEFBD6` `estado-alerta-fondo` | 6.4:1 |
| Error | `#C2261E` `estado-error` | `#FDECEB` `estado-error-fondo` | 5.9:1 |

### Modo oscuro (**Decisión K-test**, ADR general/0010)
Mismos tokens, otro valor bajo `html[data-tema="oscuro"]`. Se invierten los neutros y el azul de Key se queda. La profundidad sale de superficies más claras y bordes, no de sombras.

| Token | Claro | Oscuro |
| :--- | :--- | :--- |
| `key-blanco` (fondo) | `#FFFFFF` | `#0B0B0C` |
| `key-gris-claro` (fondo de sección) | `#F5F7FA` | `#151618` |
| `key-gris` | `#E3E7E8` | `#2A2D31` |
| `key-negro` (líneas, botón secundario) | `#000000` | `#F2F2F2` |
| `key-tinta` (titulares) | `#111111` | `#F5F5F7` |
| `key-texto` | `#333333` | `#D9DCDF` (14.3:1) |
| `key-texto-suave` | `#5C6670` | `#9AA3AB` (7.7:1) |
| `key-azul` (fondo con blanco encima) | `#006DFF` | `#006DFF` |
| `key-azul-texto` (enlaces y texto azul) | `#005CE0` | `#4D9BFF` (7.0:1) |
| `key-linea` (bordes de campos) | — | `#6E757D` (≥ 3:1) |
| Éxito / alerta / error (texto) | ver arriba | `#5FD99A` / `#F0C24A` / `#FF8A82` sobre fondos tenues |
| Diálogos y hojas | `key-blanco` | `#1B1C1F` (superficie elevada) |

- `key-fijo-blanco` y `key-fijo-negro` no cambian con el tema: texto sobre azul, foto del inicio, fichas de colores, reloj tipo Dynamic Island y velos.
- Las figuras de las preguntas van sobre un panel claro; no se invierten.
- Ajustes solo de oscuro: variante `oscuro:` de Tailwind.

### Contraste (WCAG 2.1 AA)
| Combinación | Ratio | ¿Se puede? |
| :--- | :--- | :--- |
| Blanco sobre azul Key | 4.53:1 | Sí, cualquier tamaño (justo: no aclarar el azul) |
| Azul Key sobre blanco | 4.53:1 | Sí |
| Azul Key sobre gris claro `#F5F7FA` | 4.2:1 | **No** en texto chico: el texto azul usa `key-azul-texto` (`#005CE0`, 5.4:1). Lo revisa `e2e/accesibilidad.spec.ts` |
| Negro sobre verde / amarillo / naranja / morado | 12.1 / 17.9 / 8.5 / 4.6 | Sí |
| Blanco sobre verde o amarillo | 1.7 / 1.1 | **Nunca** |
| Blanco sobre morado | 4.53:1 | Sí, pero Key usa negro; seguimos a Key |
| Azul o morado sobre `#111` | 4.2:1 | Solo texto grande (≥ 24 px, o ≥ 18.7 px en negrita) |

## 2. Tipografía

**Albert Sans** en todo (Google Fonts, pesos 300–700). Key usa Montserrat solo en detalles sueltos; K-test no la carga. **JetBrains Mono** solo para cifras alineadas: cronómetro, puntajes, numeración de líneas (`font-mono-num`).

### Escala medida en keyinstitute.com (escritorio)
| Uso en Key | Tamaño / interlineado | Peso | Extra |
| :--- | :--- | :--- | :--- |
| Titular gigante | 85 / 89 px (1.05) | 700 | `letter-spacing: -0.48px` |
| Titular en mayúsculas | 60 / 80 px | 400 | mayúsculas, fino |
| Subtítulo grande | 45 / 51 px | 300 | fino |
| Título de sección | 42–45 / 55 px | 500 | |
| Botón de anuncio («Admisiones 2027») | 32 px | 700 | |
| Texto | 20 / 30 px (1.5) | 400 | |
| Texto de tarjeta | 20 / 25 px | 400 | |
| Menú | 16 px | 400 | |
| Etiqueta de sección («• Qué es Key») | 16 / 20 px | 700 | con viñeta, no en mayúsculas |

### Escala de K-test (**Decisión K-test**)
La misma lógica, reducida para una app que se usa más tiempo y en celular:

| Rol | Escritorio | Celular | Peso | Tailwind |
| :--- | :--- | :--- | :--- | :--- |
| Display (hero de la landing) | 72 / 76 px | 40 / 44 px | 700, `-0.02em` | `text-[72px]` / `text-[40px]` |
| H1 de pantalla | 44 / 52 px | 30 / 36 px | 600 | |
| H2 de sección | 30 / 38 px | 24 / 30 px | 600 (500 en la landing, como Key; ADR landing/0002) | |
| H3 de tarjeta | 20 / 28 px | 18 / 26 px | 600 (500 en la landing) | |
| Texto grande (intro) | 20 / 30 px | 18 / 28 px | 400 | |
| Texto | 16 / 26 px | 16 / 26 px | 400 | |
| Pequeño | 14 / 20 px | 14 / 20 px | 400–500 | |

- Titulares en frase normal (mayúscula inicial), como Key. Nada de etiquetas en MAYÚSCULAS con espaciado amplio.
- Líneas de texto de máximo ~70 caracteres (`max-w-prose`); Key limita sus párrafos a 940 px.
- `text-wrap: balance` en titulares.

## 3. Layout y proporciones

| Medida de Key (1440 px) | Valor | En K-test |
| :--- | :--- | :--- |
| Ancho del contenido | 1345 px, casi de borde a borde | `max-w-[1360px]` con `px-5 sm:px-8 lg:px-10` |
| Margen lateral | ~40 px | 20 / 32 / 40 px según ancho |
| Ancho de texto largo | 940 px | `max-w-[940px]` |
| Alto de sección | 460–1100 px (una idea por sección) | `py-16 lg:py-24` |
| Separaciones | 16, 30 y 40 px | Escala de Tailwind 4 / 8 / 10 |
| Encabezado de páginas internas | Blanco, fijo al bajar (`sticky`), con borde fino abajo | Igual |

- **Bloques que se tocan**, separados por bordes finos de 0.8 px, no por tarjetas flotantes con sombra. Las sombras casi no existen en Key.
- **Menú hecho de celdas:** cada opción es una celda con borde fino (49 px de alto, 20 px de relleno lateral). La celda de la sección activa se pinta del color de esa sección.
- **Radios:** 0 en bloques, campos y celdas; pastilla (`rounded-full`) solo en botones. **Decisión K-test (ADR marca/0003):** también dentro de la plataforma; no hay tarjetas redondeadas.

## 4. Componentes

### Botones
| Tipo | Fondo | Texto | Alto | Relleno | Radio |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Principal | `key-azul` → hover `key-azul-hover` | blanco | 49 px (72 px en hero) | 24 px lateral | pastilla |
| Secundario | `key-negro` | blanco | 49 / 72 px | 24 px | pastilla |
| Carrera (solo landing) | color de la carrera | negro | 49 px | 24 px | pastilla |
| Fantasma | transparente, borde 0.8 px negro | negro | 49 px | 20 px | pastilla |
| Flecha circular | `boton-flecha.svg`: círculo negro con flecha blanca | | 83 px | | círculo |

Hover: `transition: transform, background-color 0.2s var(--ease-key)` (leve rebote). Foco visible: anillo de 2 px en `key-azul` con 2 px de separación. Con `prefers-reduced-motion`, sin rebote.

### Campos de formulario
Cuadrados (radio 0), 40 px de alto, borde 0.8 px negro, texto 16 px, etiqueta arriba (como el formulario de Key).

### Barra de admisiones
Barra negra de lado a lado con «Admisiones 2027 →» en blanco (32 px, 700) y la franja degradada debajo. Lleva a `https://admisiones.keyinstitute.com/login`. Key la usa arriba de todo y al final de cada página, después de un bloque azul con un titular grande en blanco.

### Encabezado
Fondo blanco, logo horizontal de Key a la izquierda, celdas del menú y el botón principal en pastilla azul a la derecha; fijo al bajar. **Decisión K-test:** «Empezar a practicar» es el único botón destacado del encabezado de la landing.

## 5. Logo

Archivos (vector) en `public/brand/key/`, tomados del sitio de Key. Componente: `src/components/brand/LogoKey.tsx`.

| Variante | Archivo | Uso |
| :--- | :--- | :--- |
| Horizontal («key \| Instituto Kriete de Ingeniería y Ciencias») | `logo-key-horizontal-{negro,blanco}.svg` (409×69) | Encabezados de escritorio |
| Isotipo + «key» | `key-wordmark-{negro,blanco}.svg` (204×84) | Celular, espacios chicos |
| Isotipo en círculo azul | `public/favicon.svg` | Favicon (como el avatar de Instagram de Key) |

- **El nombre junto al logo:** «K-TEST» en mayúsculas, Albert Sans 600 con `letter-spacing: 0.04em`, separado del logo de Key por una línea vertical fina, en sintonía con «INSTITUTO KRIETE DE INGENIERÍA Y CIENCIAS». Nunca un logotipo propio. **Decisión K-test (10 nov):** se probaron «K-test», «K-Test» y «K-TEST» junto al logo; en minúsculas se veía débil y «K-TEST» acompaña mejor al logo de Key.
- **En el texto corrido** (títulos de página, frases) el producto se escribe **«K-Test»**: en mayúsculas dentro de una frase se lee como un grito.
- **Negro** sobre blanco o gris claro; **blanco** sobre negro, `#111`, azul Key o fotos oscuras.
- Alto mínimo: 32 px el horizontal, 24 px el isotipo. Espacio libre alrededor: el alto del isotipo.
- No se deforma, no se recolorea con colores de carrera, no se le ponen sombras ni degradados.

## 6. Íconos

- **De carrera:** los 4 SVG de `public/brand/key/carreras/`, en `currentColor`, para pintarlos con el color de su carrera o en negro.
- **De interfaz:** `lucide-react`, trazo de 1.5–2 px, en negro o `key-texto`. Sin contenedores de colores de fondo (los «chips» de íconos tipo SaaS no son de Key).
- **Del examen:** `src/components/brand/KTestIcons.tsx` (tachar opción, pista) se conservan y se recolorean con los tokens.

## 7. Fotografía

- **En el sitio:** blanco y negro, alternando con bloques de color plano; video en el hero.
- **En Instagram:** a color, en tonos fríos y naturales: estudiantes trabajando en grupo, laboratorios, proyectos reales (Fórmula SAE, Hopper Project, STEMLAB), eventos.
- **Decisión K-test:** fotos **a color** de estudiantes reales, en situaciones de aprendizaje (grupo, laboratorio, clase), porque K-test le habla a un aspirante que se imagina ahí. Sobre una foto, el texto va en blanco con un velo negro de 40–60 % para asegurar el contraste.
- Archivos en `public/brand/fotos/` (WebP de 800 y 1600 px, `npm run fotos`). Origen de cada una en `docs/marca/fotos-originales/FUENTES.md`. Las portadas de reel solo sirven para tarjetas o celular.
- Pendiente: fotos oficiales y visto bueno de Key.

## 8. Estilo gráfico de las publicaciones (referencia)

En Instagram, Key usa fondos azul Key o negros con titular blanco en negrita, el isotipo blanco, una cuadrícula tipo plano de ingeniería, bloques sueltos como píxeles en los colores de carrera y stickers del isotipo en collage. **Decisión K-test:** la cuadrícula fina y los bloques tipo píxel se pueden usar como textura puntual (un solo momento por pantalla, como el hero), nunca como fondo general.

## 9. Movimiento

- Hover de botones: 0.2 s, `cubic-bezier(0.175, 0.885, 0.32, 1.275)` (`--ease-key`), leve rebote.
- Cambios de fondo: 0.2–0.3 s.
- **Cambio de tema** (desde 2.0): fundido de ~250 ms con View Transitions donde existan, solo cuando la persona elige; si no, instantáneo. Con «reducir movimiento», sin animación. El indicador del selector «Apariencia» se desliza con el resorte de Key. Desde 2.2 el selector está solo en el perfil y la landing, la entrada y la 404 siempre son claras (el paso a ellas no tiene fundido).
- **Decisión K-test** (skills de Emil Kowalski, desde 1.8): el movimiento es vivo, pero cada movimiento tiene una razón.
  - **Al presionar:** todo lo que se toca se hunde un poco (utilidades `pulsa` y `pulsa-celda`) y vuelve con el rebote de Key.
  - **Ventanas:** los modales salen del centro con escala y opacidad. Entran en 260 ms y salen en 160 ms, más rápido de lo que entran.
  - **Causa y efecto:** la opción elegida hace un «pop», y al cambiar de pregunta el enunciado entra desde el lado hacia el que avanzas. Con el teclado o el mapa solo se desvanece.
  - **Listas:** entran en cascada corta, con 40 ms entre filas, solo las primeras filas y solo la primera vez. Nunca bloquean el clic.
  - **Se anima solo `transform` y `opacity`**, nunca `transition: all`. Las sombras van en un pseudoelemento con opacidad.
  - **Hover:** el efecto al pasar el cursor va solo con `(hover: hover)`, así que en celular no se dispara con el primer toque.
  - **Reducir movimiento:** todo lo que se desplaza pasa a un fundido. Nada desaparece sin reemplazo.
  - **Sin saltos de layout:** se reserva espacio para los avisos y los textos que se abren.
- **Decisión K-test, transiciones entre pantallas** (ADR general/0009, desde 1.9): la pantalla se mueve desde donde viene y vuelve a ese lugar. Se hace con Motion, no con View Transitions nativas, para que funcione en iPhones viejos. Nunca hay una capa de color.

  | Tipo | Cuándo | Cómo se mueve | Duración o resorte |
  | :--- | :--- | :--- | :--- |
  | Lateral | Cambiar de pestaña del portal | Se desliza hacia el lado de la pestaña, según su orden, y la otra sale al lado contrario | Salida 150 ms, entrada 210 ms, movimiento 400 ms con `--ease-key` |
  | Jerarquía | Entrar a un detalle y volver | Entra desde la derecha y sale hacia ella | Salida 150 ms, entrada 210 ms |
  | Crece desde el botón | Examen, sprints, material, fichas y solucionario | La pantalla real crece desde la caja del botón con las esquinas redondeadas que se enderezan; la de atrás se atenúa. Al cerrar vuelve por el mismo camino y se encoge hasta el botón | Resorte de layout (rigidez 380, amortiguación 34); la de atrás, 440 ms |
  | Pulsación con peso | Todo lo interactivo, al bajar el puntero | Se hunde (celdas 0,92, botones 0,96, filas 0,985) y se oscurece un poco. Vuelve con rebote al soltar y se cancela si el puntero se aleja más de 10 px | Resorte que baja sin rebote y sube con el de Key |
  | Deslizar entre pestañas | Celular, gesto horizontal | La pantalla sigue al dedo 1:1 desde unos 10 px. Cambia si pasas del 40 % o con un gesto rápido; si no, regresa. Banda elástica en los bordes | Resorte al soltar |
  | Detalle al seleccionar | Filas con mucha información | En computadora se despliega al pasar el cursor o con el foco. En el celular, al mantener presionado unos 450 ms, sale una vista previa con el fondo oscurecido | 150 ms de espera con cursor |
  | Pestañas con íconos | Navegación del portal | La activa se ensancha y muestra su nombre; las demás son solo ícono | Resorte de layout |
  | Tarjeta que sube (2.2) | Tarjetas de sprints y material, con ratón | Tras la intención de hover (150 ms; instantáneo entre tarjetas) o con el foco, el bloque central sube 24 px y la descripción entra desde abajo con opacidad. La tarjeta no cambia de tamaño. En táctil, la descripción queda en la vista previa | `RESORTE_TARJETA` (rigidez 420, amortiguación 32) |
  | Ruta de niveles (2.2) | Perfil, al entrar | La línea recorrida se llena de izquierda a derecha hasta tu nivel. Con «reducir movimiento» aparece llena | Resorte de layout |

  Con «reducir movimiento» todo pasa a un fundido de 150 ms. El detalle oculto siempre está disponible para lectores de pantalla.
- **Decisión K-Test, landing** (ADR landing/0002): la landing reacciona al cursor y al foco, nunca sola al hacer scroll.
  - «Empezar a practicar» crece con rebote y muestra una flecha que empuja a la derecha (`BotonPastilla flecha`, keyframe `empujon`).
  - Las celdas y fichas se levantan 6 px **siempre con sombra** (`0 18px 36px -12px rgb(0 0 0 / .35)`) y se llenan de color desde abajo. Las fichas de Key además se inclinan siguiendo el cursor, hasta unos 6°, solo con cursor y sin «reducir movimiento».
  - Las respuestas de la FAQ se despliegan al pasar el cursor, después de 150 ms.

## 10. Voz

- **Lemas:** «Ingenieros para la vida», «Impulsando ingenieros para la vida», «Somos los que sueñan y construyen», campaña «The Do Generation · Aprende haciendo».
- **Valores:** Integridad, Curiosidad, Innovación, Servicio, Respeto, Excelencia.
- **Tono:** directo, seguro, cercano; habla de tú al aspirante; frases cortas y verbos de acción.
- **Decisión K-test:** los textos de la interfaz en español con mayúscula inicial solamente, voz activa, botones que dicen lo que hacen («Empezar a practicar», no «Continuar»), errores que dicen cómo resolverlo.

| En K-test somos | No somos |
| :--- | :--- |
| Directos: «Practica la PAA a tu ritmo» | Corporativos: «Plataforma integral de preparación» |
| Prácticos: «Empieza con un sprint de 10 minutos» | Vagos: «Mejora tu desempeño» |
| Cercanos: «Así vas» | Fríos: «Reporte de rendimiento» |

## 11. Plataforma interna (**Decisión K-test**, ADR marca/0003)

Todo lo que ve un usuario con sesión (estudiante y, desde la Fase 6, docente, examen y resultados) usa el **estilo de líneas de Key**, el mismo de keyinstitute.com, ordenado por una acción protagonista. Se comparó con una versión suave (líneas grises, paneles redondeados) y se eligió esta.

| Regla | Cómo se aplica |
| :--- | :--- |
| Marco | Cada pantalla agrupa su contenido en un marco con borde negro de 0.8 px; los bloques internos se tocan y se separan con la misma línea |
| Formas | Radio 0 en marcos, celdas, campos, tablas y bloques; **solo los botones son pastillas** |
| Acción protagonista | Una por pantalla, en un bloque azul Key plano a sangre dentro del marco, con pastilla blanca (por ejemplo, «Empezar simulacro») |
| Acciones secundarias | Enlace azul con subrayado al pasar («Empezar», «Ver todo») o pastilla con borde negro («Ver solucionario», «Salir») |
| Menú y filtros | Celdas con borde fino; la activa en azul Key con texto blanco |
| Listas y tablas | Líneas negras finas entre filas; la acción de cada fila siempre visible; en celular, tablas como filas apiladas |
| Gris claro `#F5F7FA` | Solo para el elemento activo de una lista (con una barra azul de 4 px a la izquierda) y los estados vacíos |
| Cifras | JetBrains Mono |
| Íconos | Solo de `lucide-react` y solo si ayudan a reconocer una acción (reloj, fórmulas, marcar). Nada de íconos propios ni de íconos que repiten el texto de al lado (ADR examen/0002) |
| Páginas | Cada vista con su URL; el detalle de algo (la ficha de un estudiante, un formulario) es una página propia con «← Volver», no un bloque encima de la lista (ADR docente/0002) |
| Sin | Sombras, degradados, tarjetas flotantes ni etiquetas en mayúsculas |

**Perfil y tarjetas (2.2, ADR estudiante/0002).** `/inicio/perfil` agrupa en un marco la cabecera (círculo azul de 72 px con la inicial), cuatro datos en líneas finas, la ruta de niveles (`RutaNiveles`: nodos circulares, línea recorrida en azul y halo en tu nivel) y la línea de puntajes (`LineaPuntajes`, SVG propio con franjas suaves por nivel). Los sprints y el material son tarjetas centradas de 176 px en una cuadrícula de líneas finas (`Tarjeta.tsx`), con radio 0; los círculos y las pastillas son las únicas formas redondeadas.

Piezas compartidas en `src/components/estudiante/piezas.tsx`: `BloqueSimulacro`, `FilaSprint` (tarjeta), `FilaIntento`, `EncabezadoBloque`, `TituloPagina`, `Pastilla` y `Vacio`. El encabezado de los dos portales es `EncabezadoPortal`. El examen usa `src/components/examen/piezas.tsx` (`BarraPregunta`, `Pista`, `Opciones`).

## Historial

- **1.0 (2026-11-10):** primera versión a partir del análisis de Key (Fase 1, `feat/marca-key`).
- **1.1 (2026-11-10):** «K-TEST» junto al logo y «K-Test» en el texto (Fase 3, `feat/landing`).
- **1.2 (2026-11-11):** «Plataforma interna» con el estilo de líneas de Key y sin tarjetas redondeadas (Fase 5, `feat/dashboard-estudiante`).
- **1.3 (2026-11-11):** sin íconos decorativos y una página por vista (Fase 8, `feat/rediseno-docente-examen`).
- **1.4 (2026-12-10):** manuales visuales de Key y de K-Test en `manuales/`, que muestran este documento (#24, `docs/manuales-marca`).
- **1.5 (2026-12-11):** landing que reacciona al cursor (con sombra al levantarse) y títulos de sección de la landing en 500 (#28, `feat/landing-faq`, ADR landing/0002).
- **1.6 (2026-12-11):** imagen para compartir (Open Graph) con la foto de Key (#41, `feat/seo`).
- **1.7 (2026-12-11):** reglas de la auditoría de diseño (#44, `feat/pulido-diseno`):
  - El área táctil mínima es de 44 px de alto, aunque el texto se vea más chico.
  - Ningún texto baja de 14 px; la única excepción son las etiquetas de nivel con números, que van en 13 px.
  - El levantarse y la sombra al pasar el cursor van solo con `(hover: hover)`. En celular lo que se abre con el cursor ya arranca abierto.
  - «Sin responder» va en gris y no en rojo. Un intento sin respuestas dice «Aún sin nivel».
  - Nada de bordes punteados: la zona para subir archivos también lleva línea continua.
- **1.8 (2026-12-11):** movimiento con las skills de Emil (ver §9), mejoras de Impeccable, Taste y las demás skills (estados de error visibles, «Correcta» y «Tu respuesta» en texto, escala de texto y `--size-control` de 44 px en `@theme`, textos de la interfaz en frase) y fichas de «¿Por qué estudiar en Key?» que conservan su color al pasar el cursor (#44, `feat/movimiento-emil`). Fuente de reserva «Albert Sans Reserva» (Arial ajustada a las medidas de Albert Sans) para que el texto no brinque mientras carga.
- **1.9 (2026-12-11):** transiciones entre pantallas con Motion (ver §9 y ADR general/0009): pestañas que se deslizan de lado, la pantalla real que crece desde el botón y vuelve a él, pulsación con peso al bajar el puntero, deslizar entre pestañas en el celular, detalle al pasar el cursor o al mantener presionado, pestañas del portal con íconos, apertura como Mac en computadora y como iPhone en el celular, barra de pestañas abajo en el celular, título grande que se encoge, deslizar desde el borde para volver, hojas que se arrastran, reloj tipo Dynamic Island, avisos desde arriba y atajos de teclado (#44, `feat/transiciones`).
- **2.0 (2026-12-11):** modo oscuro con apariencia «Claro», «Oscuro» y «Automático» como en Apple (ver §1 «Modo oscuro», §9 y ADR general/0010): tokens semánticos, `key-azul-texto`, `key-fijo-*`, selector con miniaturas y cambio sin parpadeo (#44, `feat/modo-oscuro`).
- **2.1 (2026-12-11):** tercera pasada de la auditoría con el detector de Impeccable corrido desde sus reglas (#44, `feat/pendientes-diseno`): los números de línea de las lecturas, las teclas del panel de atajos y la segunda línea de los avisos pasan a 13 y 14 px; los avisos duran 4 s (6 con segunda línea, 8 los informativos) y los errores se quedan hasta cerrarlos; en oscuro el aviso y la isla no llevan sombra; áreas táctiles de 44 px en el logo, los títulos de «Beneficios» y «π».
- **2.2 (2026-12-12):** perfil del estudiante en `/inicio/perfil` (antes «Mis resultados»), con ruta de niveles y línea de puntajes; tarjetas centradas que suben al acercar el cursor en sprints y material; el selector de apariencia vive solo en el perfil y la landing, la entrada y la 404 siempre son claras (`feat/perfil-estudiante`, ADR estudiante/0002).
