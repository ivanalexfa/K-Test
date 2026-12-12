# 0010 · Encabezados HTTP de seguridad, fuentes locales, CI y auditoría

- **Estado:** Aceptada
- **Fecha:** 2026-12-12
- **Módulo:** general
- **Autores:** Iván Figueroa, con Antigravity

## Contexto

Con el endurecimiento de la API ya integrado ([#31, #32, #34, #36](0009-endurecimiento-api-seguridad.md)), faltaba proteger la capa de entrega en Vercel (**#33**), automatizar la detección de vulnerabilidades y secretos en cada PR (**#35**), eliminar peticiones externas innecesarias de tipografía y cerrar la auditoría previa al lanzamiento (**#40**).

En concreto:
1. `vercel.json` no emitía `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy` ni `Permissions-Policy`.
2. `index.html` cargaba `Albert Sans` y `JetBrains Mono` desde `fonts.googleapis.com` y `fonts.gstatic.com`, exponiendo la IP y el `User-Agent` de cada aspirante a terceros y complicando la CSP.
3. `.github/workflows/verificar.yml` no corría `npm audit --audit-level=high` ni escaneo de secretos, y `npm audit` reportaba fallas críticas en dependencias de desarrollo (`vitest` / `tinypool` y `cross-spawn`).

## Decisión

- **#33 · Encabezados en `vercel.json` y en la API:**
  - `vercel.json` agrega dos reglas de `headers`: una general en `/(.*)` con CSP sin `'unsafe-inline'` en `script-src`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, HSTS (`max-age=63072000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: camera=(), microphone=(), geolocation=()`; y una regla específica en `/api/uploads/(.*)` con `frame-ancestors 'self'` y `X-Frame-Options: SAMEORIGIN` para conservar la vista previa de PDFs en `PaginaMaterial`.
  - No se envía `Cross-Origin-Opener-Policy: same-origin` porque rompe los popups de autenticación de Google Identity Services y MSAL.
  - `server/apiPlugin.ts` replica estos encabezados en `applyApiSecurityHeaders` para el servidor serverless y fuerza `Content-Disposition: attachment` cuando el adjunto es `image/svg+xml`.
- **#40 · Tipografías servidas desde K-Test y auditoría:**
  - Se instalaron `@fontsource/albert-sans` y `@fontsource/jetbrains-mono` importados desde `src/main.tsx` y se retiraron los `<link>` de Google Fonts en `index.html`.
  - Se actualizaron `vite` (`^6.4.6`) y `vitest` (`^5.1.2`) y se aplicó `npm audit fix` para dejar `npm audit --audit-level=high` en cero hallazgos altos o críticos.
  - El inventario completo de código, SDKs, dependencias y variables de Vercel queda documentado en [`docs/seguridad.md`](../../seguridad.md).
- **#35 · Automatización en CI y Dependabot:**
  - Se añadió el job paralelo `seguridad` en `.github/workflows/verificar.yml` con `npm audit --audit-level=high` y Gitleaks `v8.30.1` verificado por SHA-256 (`.gitleaks.toml`), más `.github/dependabot.yml` para `npm` y `github-actions`, y el recordatorio de revisión en `.github/pull_request_template.md`.

## Alternativas consideradas

- **Mantener Google Fonts añadiéndolo a la CSP:** Se descartó porque seguiría enviando metadatos de cada visitante a servidores externos y va contra el objetivo de #40.
- **Permitir `'unsafe-inline'` en `script-src` o bloquear `/api/uploads/*` con `DENY`:** `'unsafe-inline'` debilita la protección contra XSS de la CSP, y `DENY` en `/api/uploads/*` rompería la vista previa de PDFs en el visor de material.

## Consecuencias

- Cada respuesta en producción y cada respuesta de `/api/*` incluye encabezados de seguridad verificados automáticamente en `scripts/test-api.mjs` y `e2e/seguridad.spec.ts`.
- Cualquier `<script>` futuro en `index.html` (como el script anti-destello del modo oscuro en ramas abiertas) deberá servirse como archivo externo bajo `'self'` o declararse con su hash SHA-256 en `vercel.json`.
- Todo PR que falle `npm audit --audit-level=high` o contenga secretos detectados por Gitleaks quedará bloqueado antes de poder fusionarse.
