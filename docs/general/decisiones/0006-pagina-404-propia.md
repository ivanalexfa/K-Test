# 0006 · Página 404 propia con el bloque azul de Key

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Módulo:** general
- **Autores:** Soham, con Claude Code

## Contexto

Una ruta que no existía redirigía sin aviso a la landing (`<Navigate to="/" replace />` en `App.tsx`, ADR [0005](0005-react-router-y-estado.md)). Quien llegaba con un enlace viejo o mal escrito, por ejemplo uno compartido por WhatsApp, terminaba en otra página sin saber qué había pasado. Issue #42.

## Decisión

La ruta `*` muestra `PaginaNoEncontrada` (`src/paginas/PaginaNoEncontrada.tsx`), fuera de `RequiereSesion`, así funciona con o sin sesión. La URL no cambia.

- **Diseño B, «bloque azul»,** como el cierre de la landing (`BloqueAdmisiones`): encabezado público solo con el logo (`EncabezadoPublico accion={false}`), un bloque azul con «404» y el titular «Esta página no existe», y la barra negra con la franja degradada como única acción.
- **A dónde lleva la barra:** con sesión, «Volver a mi inicio» al inicio de su rol (`rutaDeRol`: `/inicio` o `/docente`). Sin sesión, «Ir al inicio» a la landing.
- **Movimiento:** una sola entrada, en orden de lectura y en una dirección. El «404» llega desde la izquierda (keyframe `entrada-izquierda`), y después el titular, la línea y la barra (keyframe `entrada`). Solo con `motion-safe:`.
- **Título de la pestaña:** «Página no encontrada · K-Test». Desde #41 lo pone el hook común `useTituloPagina`, y la página agrega `noindex` (ADR [0007](0007-seo-y-vista-previa.md)).

## Alternativas consideradas

Soham eligió entre tres maquetas con capturas en escritorio y celular:

- **A · Sobria:** centrada como la pantalla de carga, con el «404» y una pastilla azul. Muy calmada, pero se siente ajena a la marca y no se ve como Key.
- **C · Con foto:** mitad foto de estudiantes de Key, mitad texto. Es más humana, pero la foto en blanco y negro choca con DESIGN §7 (K-Test usa fotos a color) y pesa más para una página de error.
- **Seguir redirigiendo a la landing:** no explica nada y rompe «Atrás».

## Consecuencias

- Un enlace roto ahora explica qué pasó y devuelve al lugar correcto en un clic.
- La revisan `e2e/rutas.spec.ts` (con y sin sesión) y `e2e/accesibilidad.spec.ts` (axe, WCAG AA).
- El servidor sigue respondiendo 200 a cualquier ruta, porque Vercel sirve `index.html`: para Google es una «404 suave». Si importa para el SEO (#41), se resuelve con `robots.txt` y, si hace falta, un `noindex` en esta página.
