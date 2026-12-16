# 0004 · Videos y enlaces de YouTube en Material de estudio

- **Estado:** Aceptada
- **Fecha:** 2026-12-15
- **Módulo:** docente
- **Autores:** Iván Figueroa, con Antigravity

## Contexto

Los docentes solicitaron poder agregar videos de YouTube directamente como material de estudio (**#23**) sin depender de archivos adjuntos ni obligar a redactar una guía escrita extensa cuando el recurso principal es un video. La política de seguridad (`vercel.json`) ya autorizaba `https://www.youtube-nocookie.com`, `https://www.youtube.com` e `https://i.ytimg.com` en `frame-src` e `img-src`.

## Decisión

1. **Validación compartida y normalización (`src/utils/youtube.ts`):** se acepta únicamente `http:`/`https:` sobre dominios oficiales (`youtube.com`, `m.youtube.com`, `music.youtube.com`, `youtu.be`, `youtube-nocookie.com`) en formatos `/watch?v=`, `youtu.be/`, `/shorts/`, `/embed/` y `/live/`, verificando que el identificador cumpla `[A-Za-z0-9_-]{11}`. Toda URL válida se normaliza a `https://www.youtube.com/watch?v=<id>` para guardarla en base de datos y se embebe siempre vía `https://www.youtube-nocookie.com/embed/<id>?rel=0`.
2. **Base de datos (`study_materials.youtube_url`, migración `v5_material_youtube`):** `server/database.ts` añade la columna opcional `youtube_url TEXT` tanto en el esquema inicial como en la migración idempotente `v5_material_youtube` para bases existentes (SQLite local y Turso).
3. **API (`POST /api/materials` y `PUT /api/materials/:id`):** valida `youtubeUrl` en el servidor y devuelve `400 INVALID_YOUTUBE_URL` si se envía una URL que no corresponda a un video válido de YouTube.
4. **Formulario docente y lector del estudiante:**
   - En `PaginaFormularioMaterial`, el bloque 3 pasa a «Video o archivo (opcional)». Si hay un enlace válido de YouTube, se puede publicar aunque la guía escrita esté vacía; la vista previa muestra el reproductor en vivo.
   - `VideoYoutube` muestra la miniatura (`i.ytimg.com`) con un botón «Ver video» (enfoque de fachada para no cargar iframes ni cookies de terceros hasta que el estudiante pulse reproducir) junto al enlace directo «Abrir en YouTube».

## Alternativas consideradas

- **Guardar cualquier URL o HTML `<iframe>` libre:** aumenta el riesgo de XSS, enlaces rotos o contenido fuera de la política CSP.
- **Embeber el `<iframe>` de inmediato al cargar el material:** genera múltiples peticiones y carga de reproductores de terceros incluso si el estudiante solo consulta el texto.

## Consecuencias

- Las bases existentes migran automáticamente al arrancar con `v5_material_youtube` sin perder materiales previos (`youtubeUrl: null`).
- La cobertura automatizada vive en `src/utils/youtube.test.ts`, `scripts/test-api.mjs` (Sección 10) y `e2e/material-youtube.spec.ts`.
