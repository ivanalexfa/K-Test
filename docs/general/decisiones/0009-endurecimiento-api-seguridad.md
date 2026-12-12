# 0009 · Endurecimiento de la API: contraseñas, CORS, límite de peticiones y pruebas

- **Estado:** Aceptada
- **Fecha:** 2026-12-11
- **Módulo:** general
- **Autores:** Iván Figueroa, con Antigravity

## Contexto

Antes de abrir K-Test a los aspirantes, la auditoría inicial (#31, #32, #34, #36) detectó cuatro brechas en la superficie de la API (`server/apiPlugin.ts` y `server/database.ts`):

1. La tabla `users` guardaba contraseñas de muestra y marcadores en texto plano, y `POST /api/auth/login` seguía activo en desarrollo aceptando acceso solo por correo si la contraseña llegaba vacía.
2. Los encabezados CORS reflejaban cualquier `Origin` entrante con `Access-Control-Allow-Credentials: true`.
3. No había límite de peticiones en `/api/auth/*` ni en rutas de escritura (`POST /api/attempts`, `PUT /api/users/:id/cohort`, `/api/materials`).
4. `GET /api/materials` y `GET /api/uploads/:filename` no exigían sesión en producción, y faltaban pruebas automatizadas de IDOR, sesiones expiradas, CORS, `429` y escape de XSS.

Además, el equipo planea migrar la autenticación hacia AWS en una etapa posterior, por lo que mantener un sistema local de contraseñas no aporta valor.

## Decisión

- **#31 · Sin contraseñas ni login local:** Se eliminaron `loginUser`, `registerUser` y los helpers de cliente sin uso (`apiLoginUser`, `apiRegisterUser`). La migración `v2_clear_passwords` limpia `users.password` (`''`), el esquema deja `DEFAULT ''`, y `POST /api/auth/login` y `POST /api/auth/register` devuelven `403 LOCAL_AUTH_DISABLED` en todos los entornos (desarrollo y producción). El desarrollo local y las pruebas e2e siguen usando Google/Microsoft OAuth o el encabezado `X-KTest-Dev-User`.
- **#32 · Lista blanca de orígenes CORS (`ALLOWED_ORIGINS`):** Solo se emiten encabezados `Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials: true` y `Vary: Origin` cuando el `Origin` coincide con la lista construida desde `ALLOWED_ORIGINS`, `VITE_SITIO_URL`, `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` y, únicamente cuando `!isProdAuthEnforced()`, `http://localhost:5173` y `http://localhost:5174`. Los orígenes no permitidos no reciben encabezados CORS.
- **#34 · Límite de peticiones en SQLite / Turso:** Se agregó la tabla `rate_limits` y la operación atómica `consumeRateLimit` (`INSERT ... ON CONFLICT DO UPDATE ... RETURNING`) para funcionar tanto en SQLite local como entre invocaciones serverless de Vercel con Turso:
  - `POST /api/auth/google` y `POST /api/auth/microsoft`: 10 peticiones por minuto por IP (`x-forwarded-for`, `x-real-ip` o socket).
  - Escrituras autenticadas (`POST /api/attempts`, `PUT /api/users/:id/cohort`, `POST/PUT/DELETE /api/materials`): 30 peticiones por minuto por usuario (y 10 por minuto para subidas con adjunto `attachmentDataBase64`).
  - Al exceder el límite se responde `429 RATE_LIMIT_EXCEEDED` con el encabezado `Retry-After`.
- **#36 · Lectura protegida y cobertura de seguridad:** `GET /api/materials` y `GET /api/uploads/:filename` ahora pasan por `requireAuth()` cuando `isProdAuthEnforced()` es verdadero. `scripts/test-api.mjs` (Sección 6) y `src/components/LatexRenderer.test.tsx` verifican contraseñas vacías, CORS, `429`, IDOR, sesiones faltantes/expiradas en todas las rutas protegidas y escape de `<script>`.

## Alternativas consideradas

- **Conservar `POST /api/auth/login` con `crypto.scrypt`:** Se descartó porque ningún flujo de la aplicación usa login por contraseña y la autenticación migrará a AWS más adelante; apagar la ruta reduce la superficie sin afectar desarrollo ni pruebas.
- **Contadores en memoria o Vercel Firewall exclusivo para rate limiting:** Un `Map` en memoria no comparte estado entre funciones serverless de Vercel, y depender solo del firewall externo no se puede verificar en `scripts/test-api.mjs` ni en SQLite local. Usar Turso/SQLite mantiene paridad local–producción.

## Consecuencias

- La API queda protegida contra robo de sesión por CORS permisivo, abuso de endpoints y fugas de material o adjuntos sin sesión en producción.
- En producción se debe configurar `ALLOWED_ORIGINS` en Vercel con el dominio definitivo (y actualizarlo al cerrar #47).
- Las rutas de lectura `GET /api/materials` y `GET /api/uploads/:filename` ahora requieren cookie de sesión válida cuando `ENFORCE_PROD_AUTH` / Turso / Vercel está activo.
