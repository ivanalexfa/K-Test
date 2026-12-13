# Auditoría de seguridad de K-Test

Estado de seguridad previo a la apertura a aspirantes (**#40**), cubriendo los controles aplicados en los issues **#31** al **#36**, la revisión de `server/`, `api/` y `src/services/`, el inventario de SDKs de terceros y las verificaciones automáticas en CI.

## 1. Mapa de controles cerrados (#31 – #36, #40)

| Issue | Control | Implementación | Verificación |
| :--- | :--- | :--- | :--- |
| **#31** | Sin contraseñas en texto plano ni login local | Migración `v2_clear_passwords` en `server/database.ts`, `DEFAULT ''`, `POST /api/auth/login` y `/api/auth/register` responden `403 LOCAL_AUTH_DISABLED` en todos los entornos ([ADR 0011](general/decisiones/0011-endurecimiento-api-seguridad.md)) | `scripts/test-api.mjs` (5.2b, 6.1) |
| **#32** | Lista blanca CORS estricta | `getAllowedOrigins` en `server/apiPlugin.ts` (`ALLOWED_ORIGINS`, `VITE_SITIO_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL` y localhost solo sin producción forzada) | `scripts/test-api.mjs` (6.2) |
| **#33** | Encabezados HTTP de seguridad y CSP | `vercel.json` (`headers` en `/(.*)` y `/api/uploads/(.*)`) + `applyApiSecurityHeaders` en `server/apiPlugin.ts`; adjuntos `image/svg+xml` forzados a `Content-Disposition: attachment` | `scripts/test-api.mjs` (6.7) y `e2e/seguridad.spec.ts` |
| **#34** | Límite de peticiones (rate limiting) | Tabla `rate_limits` y `consumeRateLimit` atómico en SQLite/Turso (`10/min/IP` en auth, `30/min/usuario` en escrituras, `10/min/usuario` en adjuntos base64 → `429` + `Retry-After`) | `scripts/test-api.mjs` (6.3a, 6.3b) |
| **#35** | Seguridad en CI y dependencias | Job `seguridad` en `.github/workflows/verificar.yml` (`npm audit --audit-level=high` + Gitleaks `v8.30.1`), `.gitleaks.toml`, `.github/dependabot.yml` y checklist en `.github/pull_request_template.md` | Workflow `Verificar` en cada PR |
| **#36** | Lecturas protegidas, IDOR y XSS | `requireAuth()` en `GET /api/materials` y `GET /api/uploads/:filename` en producción; pruebas de IDOR, cookies expiradas/manipuladas y escape `<script>` en KaTeX | `scripts/test-api.mjs` (5.3–5.8, 6.4–6.6) y `LatexRenderer.test.tsx` |
| **#40** | Fuentes locales, dependencias y auditoría | Fuentes `Albert Sans` y `JetBrains Mono` servidas localmente vía `@fontsource/*` sin llamadas a Google Fonts; actualización de `vite` y `vitest` (`0` fallas altas/críticas); documentación en este archivo y [ADR 0012](general/decisiones/0012-encabezados-ci-y-auditoria-seguridad.md) | `e2e/seguridad.spec.ts`, `npm audit --audit-level=high` y `npm run build` |

## 2. Revisión de `server/`, `api/` y `src/services/`

- **Sesiones (`server/auth.ts`):** Cookies firmadas con HMAC-SHA256 (`createSessionToken` / `verifySessionToken` con `crypto.timingSafeEqual`), atributos `HttpOnly; Path=/; SameSite=Lax` y `Secure` en Vercel/producción. Sin `SESSION_SECRET` en producción falla explícitamente con `500 SESSION_SECRET_MISSING`. El encabezado `X-KTest-Dev-User` se ignora por completo cuando `isProdAuthEnforced()` es verdadero.
- **Autenticación OAuth y PIN docente (`server/database.ts`, `server/auth.ts`):** En producción (`isProdAuthEnforced()`), `authenticateGoogleUser` y `authenticateMicrosoftUser` exigen `accessToken` (`401 TOKEN_REQUIRED`) y lo validan directamente contra `https://www.googleapis.com/oauth2/v3/userinfo` y `https://graph.microsoft.com/v1.0/me`. `verifyTeacherPinConstantTime` compara hashes SHA-256 en tiempo constante (`TEACHER_ACCESS_PIN_HASH` recomendado en producción sobre `TEACHER_ACCESS_PIN`).
- **Control de acceso y entrada (`server/apiPlugin.ts`, `server/dbDriver.ts`, `server/vercelHandler.ts`):**
  - Rutas protegidas verifican `requireAuth()` o `requireTeacher()`, y `GET /api/attempts/:id` y `PUT /api/users/:id/cohort` bloquean acceso cruzado entre estudiantes (`403 FORBIDDEN_ROLE`).
  - Los puntajes de `POST /api/attempts` se recalculan en el servidor a partir de las respuestas y el `userId` proviene de la cookie de sesión.
  - Todas las consultas usan sentencias parametrizadas (`?` en `node:sqlite` y argumentos tipados en `toHranaArg` hacia Turso).
  - Subidas limitadas a `3 MB` (`413 ATTACHMENT_TOO_LARGE`, JSON del handler en `15mb`), nombres saneados con `path.basename` y archivos `image/svg+xml` servidos siempre como `attachment` (no `inline`) bajo `Content-Security-Policy: default-src 'none'; img-src 'self'; object-src 'self'; frame-ancestors 'self'`.
  - Los bundles `api/index.js` y `api/[...path].js` se regeneran con `node scripts/build-api.mjs` sin incluir secretos ni archivos `.env`.
- **Cliente HTTP (`src/services/api.ts`):** Usa `safeFetchJson` con `credentials: 'include'` para enviar la cookie `HttpOnly`, maneja errores de HTML/red sin ejecutar respuestas ni almacenar tokens de sesión en `localStorage`, y no realiza llamadas autenticadas directas a Turso.
- **Renderizado de fórmulas (`src/components/LatexRenderer.tsx`):** Usa KaTeX con `trust` por defecto (`false`, bloqueando macros inseguros) y deja el texto fuera de `$...$` / `$$...$$` en nodos JSX estándar de React.

### Nota de coordinación sobre la CSP y ramas abiertas (PR #62 / `entrega/diciembre`)

La política en `vercel.json` mantiene `script-src 'self' https://accounts.google.com` **sin `'unsafe-inline'`**. Si el PR #62 (`entrega/diciembre`, modo oscuro) llega a `main` con un `<script>` inline en `index.html` para evitar el destello de tema antes del pintado, al fusionarse con esta CSP deberá **extraerse a un archivo externo en `public/`** (cargado con `<script src="/tema-init.js"></script>` bajo `'self'`) o añadir su hash `'sha256-...'` exacto a `script-src` en `vercel.json` — nunca relajar `script-src` con `'unsafe-inline'`.

## 3. Auditoría de SDKs de terceros y flujo de datos

| Proveedor / librería | Propósito | Datos enviados y destino | Origen en CSP / control |
| :--- | :--- | :--- | :--- |
| **Google Identity Services** (`accounts.google.com/gsi/client`) | Inicio de sesión de estudiantes con Google | Token OAuth en navegador → `googleapis.com/oauth2/v3/userinfo` desde navegador y servidor para verificar correo y perfil | `script-src`, `style-src`, `connect-src`, `frame-src` (`accounts.google.com`, `googleapis.com`, `*.googleusercontent.com`) |
| **Microsoft Entra ID** (`@azure/msal-browser`) | Inicio de sesión de docentes (`@keyinstitute.edu.sv`) y estudiantes | Flujo OAuth PKCE con caché en `sessionStorage` hacia `login.microsoftonline.com` y `graph.microsoft.com` | `connect-src`, `frame-src` (`login.microsoftonline.com`, `graph.microsoft.com`) |
| **KaTeX** (`katex`) | Renderizado de fórmulas matemáticas | Ninguno; paquete CSS/JS/fuentes empaquetado localmente en `dist/` | `'self'` (`font-src 'self' data:`) |
| **Tipografías (`Albert Sans`, `JetBrains Mono`)** | Tipografía de marca Key y cifras | Ninguno; servidas desde K-Test vía `@fontsource/albert-sans` y `@fontsource/jetbrains-mono` (eliminadas las peticiones a `fonts.googleapis.com` y `fonts.gstatic.com`) | `'self'` + prueba automatizada en `e2e/seguridad.spec.ts` |
| **YouTube** (`youtube.com`, `youtube-nocookie.com`) | Miniaturas e incrustaciones de apoyo en material de estudio | Solo al cargar un video incrustado | `frame-src` e `img-src` (`i.ytimg.com`) |
| **Turso (LibSQL Cloud)** | Persistencia en producción | Solo desde las funciones serverless (`/api/*`) vía HTTPS con `TURSO_AUTH_TOKEN` | Exclusivo del backend (`server/dbDriver.ts`) |

## 4. Auditoría de dependencias (`npm audit`)

- Resultado de `npm audit --audit-level=high`: **0 vulnerabilidades críticas y 0 altas** (código de salida `0`).
- Vulnerabilidades resueltas en este ciclo: actualización de `vite` (`^6.4.6`), `vitest` (`^5.1.2`) y `npm audit fix`, eliminando las 3 alertas críticas de `cross-spawn` y `tinypool` y las alertas moderadas de `@vitest/mocker` / `minimatch`.
- Alerta restante observada: `katex` `<=0.18.1` reporta 1 vulnerabilidad de severidad **low** (`GHSA-238p-pmpm-9mq7`, bypass de `trust` si existe prototype pollution previo), mitigada porque `LatexRenderer.tsx` no habilita `trust: true` y su seguimiento semanal queda cubierto por Dependabot (`.github/dependabot.yml`).

## 5. Lista de verificación de variables de entorno en Vercel

Antes de abrir el registro público de aspirantes, confirmar en **Vercel → Settings → Environment Variables (Production)**:

- [ ] `SESSION_SECRET`: cadena aleatoria de al menos 64 caracteres hex (`crypto.randomBytes(32).toString('hex')`), marcada como **Sensitive**.
- [ ] `TEACHER_ACCESS_PIN_HASH` (si se activa `ALWAYS_REQUIRE_TEACHER_PIN=true`): usar el hash SHA-256 hex y no `TEACHER_ACCESS_PIN` en texto plano, marcada como **Sensitive**.
- [ ] `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`: credenciales de producción marcadas como **Sensitive**.
- [ ] `ALLOWED_ORIGINS` y `VITE_SITIO_URL`: apuntando al dominio definitivo de producción (actualizar al cerrar **#47**, por ahora `https://k-test-key.vercel.app`), sin barra final.
- [ ] `VITE_ENABLE_DEMO_ACCOUNTS`: `false` en producción y preview.
- [ ] `VITE_GOOGLE_CLIENT_ID`, `VITE_MSAL_CLIENT_ID`, `VITE_MSAL_TENANT_ID`, `VITE_TEACHER_EMAIL_DOMAINS`: valores públicos de cliente con **Sensitive desactivado** (requerido por Vite al compilar).
- [ ] `FORCE_LOCAL_SQLITE` y `VITE_MSAL_REDIRECT_URI`: ausentes en Vercel.
