# 0010 · Modo oscuro con apariencia Claro, Oscuro y Automático

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Módulo:** general
- **Autores:** Soham, con Claude Code

## Contexto

Soham quiere un modo oscuro que se adapte al dispositivo y que se pueda cambiar como en Apple. Muchos estudiantes practican de noche y desde el celular. Es el último cambio de la serie de diseño (#44).

## Decisión

**Tres opciones, como en Ajustes › Pantalla y brillo del iPhone:** «Claro», «Oscuro» y «Automático».
- «Automático» viene por defecto y sigue al sistema (`prefers-color-scheme`). Si el sistema cambia, K-Test cambia en vivo, sin recargar.
- La preferencia se guarda en el navegador (`localStorage`, clave `ktest_tema`).
- Un script pequeño en `index.html` pone `data-tema` en `<html>` antes del primer pintado, así no hay parpadeo de tema claro.

**Dónde se cambia:** un botón de sol y luna en el encabezado del portal (junto a «Salir»), de la landing, del acceso, del examen y de los resultados. Abre el selector «Apariencia» con miniaturas de cada opción: un panel en computadora y una hoja en el celular.

**Al cambiar:** un fundido corto con View Transitions donde existan; si no, el cambio es instantáneo. Con «reducir movimiento» no hay animación. `color-scheme` y `theme-color` cambian con el tema, así que la barra del celular, las barras de scroll y los controles del navegador combinan.

**Paleta:** Key es negro, blanco y azul, así que se invierten los neutros y el azul se queda.
- Los nombres de los tokens no cambian (`key-blanco`, `key-negro`, `key-texto`…). Solo cambia su valor bajo `html[data-tema="oscuro"]`, así que casi todas las pantallas funcionan sin tocarlas.
- El azul se separa en dos: `key-azul` como fondo (con blanco encima, igual en los dos temas) y `key-azul-texto` para enlaces y textos (`#005ce0` en claro y `#4d9bff` en oscuro, los dos AA).
- Los tokens `key-fijo-blanco` y `key-fijo-negro` no cambian con el tema. Se usan en lo que debe verse igual: texto sobre azul, la foto del inicio, las fichas de colores, el reloj tipo Dynamic Island y los velos.
- La profundidad sale de superficies un poco más claras y de bordes finos, no de sombras negras, como en el modo oscuro de Apple.
- Las figuras de las preguntas van sobre un panel claro en vez de invertirse, para no alterar gráficas ni diagramas.

## Skills usadas

| Skill | Lo que se tomó |
| :--- | :--- |
| `design-system` | Capa semántica de tokens: mismos nombres en los dos temas |
| `apple-design` | Apariencia de tres opciones, superficies elevadas más claras en oscuro, cambio sin parpadeo |
| `mobile-native` | `theme-color` y `color-scheme` para la barra del sistema y los controles |
| `ui-ux-pro-max` | Contraste AA de cada par de texto y fondo en oscuro |
| `impeccable`, `web-design-guidelines`, `design-taste-frontend` | Auditoría final del modo oscuro |
| `brand` | La marca manda: el azul de Key no cambia y Albert Sans se queda |

Se descartó solo lo que choca con la marca: barras translúcidas con desenfoque.

## Alternativas consideradas

- **Solo seguir al sistema, sin selector.** Más simple, pero Soham quiere poder cambiarlo como en Apple.
- **Invertir colores con un filtro CSS.** Rápido, pero altera fotos, figuras y el azul de Key.
- **Tokens nuevos con otros nombres para oscuro.** Obliga a tocar todas las pantallas; la capa semántica evita eso.

## Consecuencias

- Toda pantalla nueva debe usar tokens. Un color fijo (`#hex`, `bg-white`) se ve mal en oscuro.
- Para un ajuste solo de oscuro está la variante `oscuro:` de Tailwind.
- La revisión de accesibilidad (axe) corre en los dos temas (`e2e/accesibilidad.spec.ts`), y `e2e/tema.spec.ts` revisa el selector, la persistencia y el cambio en vivo.
