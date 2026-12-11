# 0007 · SEO: vista previa al compartir, títulos por pantalla y robots.txt

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Módulo:** general
- **Autores:** Soham, con Claude Code

## Contexto

Admisiones y Atracción van a compartir K-Test por WhatsApp, redes y correo (issue #41). Hasta ahora el enlace salía sin vista previa, todas las pestañas tenían el mismo título y no había `robots.txt`. Además, la 404 respondía 200 (ADR [0006](0006-pagina-404-propia.md)), así que para Google era una «404 suave».

## Decisión

- **Imagen para compartir:** se usa la opción B, con la foto de estudiantes de Key, el titular «Practica y prepárate para tu prueba de admisión» y la pastilla «Gratis · a tu ritmo». Soham la eligió entre tres maquetas (A bloque azul, B foto, C con el puntaje).
  - Se guarda en `public/og/k-test.jpg`: 1200 × 630, JPG de 102 KB.
  - El logo, el titular y la pastilla van dentro del cuadrado central de 630 px, porque WhatsApp a veces recorta la vista previa en cuadrado.
  - La fuente es `docs/marca/og/k-test.html`. Para regenerarla: `node docs/marca/og/renderizar.mjs`.
- **Etiquetas en `index.html`:**
  - `og:*` (tipo, sitio, idioma `es_SV`, título, descripción, URL e imagen con medidas y texto alternativo).
  - `twitter:card` `summary_large_image`.
  - `link rel="canonical"`.
- **Dirección pública (`VITE_SITIO_URL`):** las etiquetas necesitan la dirección completa. `vite.config.ts` la toma en este orden:
  1. `VITE_SITIO_URL`.
  2. Si no existe, la dirección de producción que da Vercel al construir (`VERCEL_PROJECT_PRODUCTION_URL`).
  3. En local, `http://localhost:5173`.

  Cuando haya un dominio propio, basta con definir `VITE_SITIO_URL` en Vercel.
- **Títulos por pantalla («Pantalla · K-Test»):** los pone el hook `src/hooks/useTituloPagina.ts`, que al salir de la pantalla devuelve el título anterior. Cada título usa el encabezado visible de la pantalla, por ejemplo «Mis resultados», «Material» o «Publicar material». El inicio del estudiante y el del docente, cuyo encabezado es un saludo, quedan como «Inicio» y «Estudiantes». El examen usa su nombre («Simulacro completo PAA», «Sprint R1 · …»). La landing conserva «K-Test · Práctica PAA · Key Institute».
- **`public/robots.txt`:** permite `/` y `/entrar`, y bloquea `/inicio`, `/docente`, `/examen`, `/resultados` y `/api`. La línea `Sitemap:` se agrega cuando haya dominio público.
- **La 404 lleva `noindex`:** el `<meta name="robots" content="noindex">` se pone mientras está abierta, y así Google no la indexa aunque el servidor responda 200.

## Alternativas consideradas

- **A · Bloque azul:** se reconoce como Key al instante, pero la foto es más humana y llama más la atención en un chat.
- **C · Con el puntaje:** es distinta, pero en blanco se pierde en el chat.
- **Prerender o SSR para tener etiquetas por página:** las pantallas que se comparten son la landing y `/entrar`, que comparten la misma vista previa. No hace falta por ahora.
- **«Pantalla · K-Test · Key» en los títulos:** queda muy largo y se corta en la pestaña.

## Consecuencias

- **Pendiente para Iván:** el despliegue en Vercel tiene la protección de inicio de sesión. Mientras esté activa, WhatsApp no puede leer la vista previa. Hay que quitarla, o poner un dominio público, y probar el enlace con el depurador de Open Graph o mandándolo por WhatsApp.
- Los despliegues de vista previa usan la imagen de producción. Es lo correcto: los enlaces que se comparten son los de producción.
- Las pruebas que lo revisan:
  - `e2e/rutas.spec.ts` revisa los títulos y el `noindex` de la 404.
  - `e2e/seo.spec.ts` revisa `robots.txt` y que `og:image` sea una dirección completa.
  - `src/hooks/useTituloPagina.test.ts` prueba el hook.
