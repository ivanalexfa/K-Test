import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  UPLOADS_DIR,
  getUploadedFileFromDb,
  getUserById,
  getAllUsers,
  updateUserCohort,
  authenticateMicrosoftUser,
  authenticateGoogleUser,
  getAllStudyMaterials,
  createStudyMaterial,
  updateStudyMaterial,
  deleteStudyMaterial,
  getAllTestAttempts,
  getTestAttemptById,
  createTestAttempt,
  consumeRateLimit,
  acceptTerms,
  deleteStudentAccount,
  exportUserData,
  purgeExpiredStudents,
} from './database.ts';
import { EDADES_DECLARADAS, VERSION_LEGAL, type EdadDeclarada } from '../src/legal/version.ts';
import { normalizarUrlYoutube } from '../src/utils/youtube.ts';
import { isTursoConfigured, type HttpError } from './dbDriver.ts';
import {
  createLogoutCookieHeader,
  createSessionCookieHeader,
  isProdAuthEnforced,
  readSessionFromRequest,
  type SessionPayload,
} from './auth.ts';
import {
  buildAttemptsWorkbook,
  buildStudentsWorkbook,
  exportDateStamp,
} from './exportExcel.ts';

export interface ApiRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  originalUrl?: string;
}

export interface ApiResponse extends ServerResponse {
  setHeader(name: string, value: string | number | readonly string[]): void;
  end(chunk?: string | Uint8Array): void;
}

function createApiError(message: string, statusCode: number, code?: string): HttpError {
  const err: HttpError = new Error(message);
  err.statusCode = statusCode;
  if (code) err.code = code;
  return err;
}

function matchesBearerSecret(authHeader: string, secret: string): boolean {
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader, 'utf-8');
  const b = Buffer.from(expected, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readJsonBody<T = Record<string, unknown>>(req: ApiRequest): Promise<T> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body as T);
    }
    if (typeof req.body === 'string') {
      try {
        return Promise.resolve((req.body.trim() ? JSON.parse(req.body) : {}) as T);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        return Promise.reject(
          createApiError(`Formato JSON inválido en el cuerpo de la petición: ${msg}`, 400, 'INVALID_JSON_BODY')
        );
      }
    }
    if (Buffer.isBuffer(req.body)) {
      try {
        return Promise.resolve(JSON.parse(req.body.toString('utf-8')) as T);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        return Promise.reject(
          createApiError(`Formato JSON inválido en el cuerpo de la petición: ${msg}`, 400, 'INVALID_JSON_BODY')
        );
      }
    }
  }

  if (req.readableEnded) {
    return Promise.resolve({} as T);
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on?.('data', (chunk: unknown) => {
      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      } else if (chunk instanceof Uint8Array) {
        chunks.push(Buffer.from(chunk));
      } else if (typeof chunk === 'string') {
        chunks.push(Buffer.from(chunk, 'utf-8'));
      }
    });
    req.on?.('end', () => {
      if (chunks.length === 0) return resolve({} as T);
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve((raw.trim() ? JSON.parse(raw) : {}) as T);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        reject(
          createApiError(`Formato JSON inválido en el cuerpo de la petición: ${msg}`, 400, 'INVALID_JSON_BODY')
        );
      }
    });
    req.on?.('error', (err: unknown) => {
      reject(err instanceof Error ? err : new Error(String(err)));
    });
  });
}

function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function sendExcelBuffer(res: ApiResponse, filename: string, buffer: Buffer): void {
  if (res.writableEnded) return;
  res.statusCode = 200;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  res.setHeader('Cache-Control', 'no-store');
  res.end(buffer);
}

function getQueryParam(req: ApiRequest, urlObj: URL, key: string): string {
  const raw = req.query?.[key];
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0];
  return urlObj.searchParams.get(key) || '';
}

function getHeaderString(req: ApiRequest, key: string): string {
  const val = req.headers?.[key];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  return '';
}

function getClientIp(req: ApiRequest): string {
  const forwarded = getHeaderString(req, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeaderString(req, 'x-real-ip').trim();
  if (realIp) return realIp;
  const remote = req.socket?.remoteAddress?.trim();
  return remote || 'unknown';
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

function getAllowedOrigins(prodEnforced: boolean): Set<string> {
  const allowed = new Set<string>();
  const rawList = process.env.ALLOWED_ORIGINS || '';
  for (const item of rawList.split(',')) {
    const clean = normalizeOrigin(item);
    if (clean) allowed.add(clean);
  }
  const siteUrl = process.env.VITE_SITIO_URL ? normalizeOrigin(process.env.VITE_SITIO_URL) : '';
  if (siteUrl) allowed.add(siteUrl);
  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodUrl) allowed.add(normalizeOrigin(`https://${prodUrl}`));
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) allowed.add(normalizeOrigin(`https://${vercelUrl}`));

  if (!prodEnforced) {
    allowed.add('http://localhost:5173');
    allowed.add('http://localhost:5174');
  }
  return allowed;
}

function getMimeTypeByExtension(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx':
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx':
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx':
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.csv': 'text/csv; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
  };
  return map[ext] || 'application/octet-stream';
}

function isInlinePreviewableMime(mime: string): boolean {
  const normalized = mime.split(';')[0].trim().toLowerCase();
  return (
    normalized === 'application/pdf' ||
    (normalized.startsWith('image/') && normalized !== 'image/svg+xml')
  );
}

function applyApiSecurityHeaders(
  res: ApiResponse,
  pathname: string,
  prodEnforced: boolean
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (prodEnforced) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  }
  if (pathname.startsWith('/api/uploads/')) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; img-src 'self'; object-src 'self'; frame-ancestors 'self'"
    );
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  } else {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('X-Frame-Options', 'DENY');
  }
}

interface AuthRequestBody {
  name?: string;
  email?: string;
  microsoftOid?: string;
  googleId?: string;
  idToken?: string;
  accessToken?: string;
  requestedRole?: string;
  teacherPin?: string;
  cohort?: string;
}

interface CohortRequestBody {
  cohort?: string;
  allowOverride?: boolean;
  updatedByRole?: string;
  name?: string;
}

interface MaterialRequestBody {
  title?: string;
  section?: string;
  category?: string;
  summary?: string;
  content?: string;
  readingTimeMinutes?: number;
  authorId?: string;
  authorName?: string;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  attachmentDataBase64?: string | null;
  attachmentUrl?: string | null;
  removeAttachment?: boolean;
  youtubeUrl?: string | null;
}

function parseOptionalYoutubeUrl(raw: unknown): {
  provided: boolean;
  value?: string | null;
  error?: boolean;
} {
  if (raw === undefined) return { provided: false, value: undefined };
  if (raw === null) return { provided: true, value: null };
  if (typeof raw !== 'string') return { provided: true, error: true };
  const trimmed = raw.trim();
  if (!trimmed) return { provided: true, value: null };
  const normalized = normalizarUrlYoutube(trimmed);
  if (!normalized) return { provided: true, error: true };
  return { provided: true, value: normalized };
}

interface AttemptRequestBody {
  userId?: string;
  mode?: string;
  modeTitle?: string;
  readingCorrect?: number;
  readingTotal?: number;
  mathCorrect?: number;
  mathTotal?: number;
  totalCorrect?: number;
  totalQuestions?: number;
  percentage?: number;
  scaledScore?: number;
  durationSeconds?: number;
  answers?: Record<string, string>;
}

const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
const MAX_ATTACHMENT_BASE64_CHARS = 4_300_000;

function isAttachmentTooLarge(body: MaterialRequestBody): boolean {
  const size = Number(body.attachmentSize) || 0;
  const base64Len =
    typeof body.attachmentDataBase64 === 'string' ? body.attachmentDataBase64.length : 0;
  return size > MAX_ATTACHMENT_BYTES || base64Len > MAX_ATTACHMENT_BASE64_CHARS;
}

let ultimaRevisionPurga = 0;

export async function handleApiRequest(req: ApiRequest, res: ApiResponse): Promise<boolean> {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const queryParam = req.query?.__pathname;
  const queryPathname =
    (typeof queryParam === 'string' && queryParam) ||
    (Array.isArray(queryParam) && typeof queryParam[0] === 'string' && queryParam[0]) ||
    urlObj.searchParams.get('__pathname');

  const catchAllParam = req.query?.path;
  const catchAllPath = Array.isArray(catchAllParam)
    ? catchAllParam.join('/')
    : typeof catchAllParam === 'string'
      ? catchAllParam
      : '';
  const catchAllPathname = catchAllPath
    ? (catchAllPath.startsWith('/api')
        ? catchAllPath
        : '/api/' + (catchAllPath.startsWith('/') ? catchAllPath.slice(1) : catchAllPath))
    : '';

  const rawCandidate =
    queryPathname ||
    catchAllPathname ||
    getHeaderString(req, 'x-forwarded-uri') ||
    getHeaderString(req, 'x-matched-path') ||
    (typeof req.originalUrl === 'string' ? req.originalUrl : '') ||
    urlObj.pathname ||
    '/';

  // Strip query parameters and hash fragments to prevent route-matching pollution
  let pathname = rawCandidate.split('?')[0].split('#')[0].trim() || '/';

  // Collapse consecutive slashes into single slashes (e.g. /api//health -> /api/health)
  pathname = pathname.replace(/\/+/g, '/');

  // Ensure path starts with /api
  if (pathname === '/' || pathname === '') {
    pathname = '/api';
  } else if (!pathname.startsWith('/api')) {
    pathname = '/api' + (pathname.startsWith('/') ? pathname : '/' + pathname);
  }

  // Strip trailing slashes on sub-routes (e.g. /api/health/ -> /api/health, /api/ -> /api)
  while (pathname.length > 4 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }

  // Canonicalize function-name aliases to /api
  if (
    pathname === '/api/index' ||
    pathname === '/api/index.js' ||
    pathname === '/api/[...path]' ||
    pathname === '/api/[...path].js'
  ) {
    pathname = '/api';
  }

  const method = (req.method || 'GET').toUpperCase();
  const prodEnforced = isProdAuthEnforced();

  // Inject API security headers and strict CORS headers only for allowlisted origins
  if (typeof res.setHeader === 'function') {
    applyApiSecurityHeaders(res, pathname, prodEnforced);
    const requestOrigin = normalizeOrigin(getHeaderString(req, 'origin'));
    if (requestOrigin) {
      res.setHeader('Vary', 'Origin');
      if (getAllowedOrigins(prodEnforced).has(requestOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', requestOrigin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader(
          'Access-Control-Allow-Methods',
          'GET, POST, PUT, DELETE, OPTIONS'
        );
        res.setHeader(
          'Access-Control-Allow-Headers',
          getHeaderString(req, 'access-control-request-headers') ||
            'Content-Type, Authorization, X-Requested-With, Accept, X-KTest-Dev-User'
        );
        res.setHeader('Access-Control-Max-Age', '86400');
      }
    }
  }

  // Handle CORS pre-flight OPTIONS request immediately
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }

  try {
    // GET /api/health or GET /api (Diagnostic endpoint)
    if (method === 'GET' && (pathname === '/api/health' || pathname === '/api')) {
      const turso = isTursoConfigured();
      sendJson(res, 200, {
        status: 'ok',
        databaseMode: turso ? 'turso' : 'local-sqlite',
        tursoConfigured: turso,
        environment: process.env.NODE_ENV || 'production',
        timestamp: new Date().toISOString(),
      });
      return true;
    }

    let session: SessionPayload | null = readSessionFromRequest(req);
    if (!session && !prodEnforced) {
      const devUserId = getHeaderString(req, 'x-ktest-dev-user').trim();
      if (devUserId) {
        const devUser = await getUserById(devUserId);
        if (devUser) {
          session = {
            userId: devUser.id,
            role: devUser.role,
            email: devUser.email,
            exp: Date.now() + 86_400_000,
          };
          res.setHeader(
            'Set-Cookie',
            createSessionCookieHeader({
              userId: devUser.id,
              role: devUser.role,
              email: devUser.email,
            })
          );
        }
      }
    }

    const requireAuth = (): boolean => {
      if (prodEnforced && !session) {
        sendJson(res, 401, { error: 'Sesión requerida.', code: 'UNAUTHENTICATED' });
        return true;
      }
      return false;
    };

    const requireTeacher = (): boolean => {
      if (requireAuth()) return true;
      if (session && session.role !== 'teacher') {
        sendJson(res, 403, {
          error: 'Solo los docentes pueden modificar el material de estudio.',
          code: 'FORBIDDEN_ROLE',
        });
        return true;
      }
      return false;
    };

    const enforceRateLimit = async (
      bucket: string,
      identifier: string,
      limit: number,
      windowMs: number
    ): Promise<boolean> => {
      const result = await consumeRateLimit(`${bucket}:${identifier}`, limit, windowMs);
      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSeconds));
        sendJson(res, 429, {
          error: 'Demasiadas solicitudes. Intenta de nuevo en un momento.',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfterSeconds: result.retryAfterSeconds,
        });
        return true;
      }
      return false;
    };

    // Borrado de respaldo (ADR general/0013), por si falta la tarea diaria: cada instancia lo revisa
    // como mucho una vez por hora, y entre todas solo una vez al día llega a borrar.
    if (isTursoConfigured() && Date.now() - ultimaRevisionPurga > 3_600_000) {
      ultimaRevisionPurga = Date.now();
      try {
        if ((await consumeRateLimit('purga:diaria', 1, 86_400_000)).allowed) await purgeExpiredStudents();
      } catch (err) {
        console.error('No se pudo borrar las cuentas vencidas:', err);
      }
    }

    // GET /api/cron/purge: lo mismo, llamado por la tarea programada de Vercel con CRON_SECRET.
    if (method === 'GET' && pathname === '/api/cron/purge') {
      const secreto = process.env.CRON_SECRET?.trim();
      if (!secreto || !matchesBearerSecret(getHeaderString(req, 'authorization'), secreto)) {
        sendJson(res, 401, { error: 'No autorizado.', code: 'UNAUTHENTICATED' });
        return true;
      }
      sendJson(res, 200, { borrados: await purgeExpiredStudents() });
      return true;
    }

    // Derechos sobre los datos propios: descargarlos o borrar la cuenta. No exigen aceptar antes.
    if (pathname === '/api/me/export' && method === 'GET') {
      if (!session) {
        sendJson(res, 401, { error: 'Sesión requerida.', code: 'UNAUTHENTICATED' });
        return true;
      }
      if (await enforceRateLimit('read:export', session.userId, 10, 60_000)) return true;
      const datos = await exportUserData(session.userId);
      if (datos) res.setHeader('Cache-Control', 'no-store');
      sendJson(res, datos ? 200 : 404, datos ?? { error: 'Usuario no encontrado.' });
      return true;
    }

    // Exportación a Excel (.xlsx) solo para docentes (#45)
    if (
      method === 'GET' &&
      (pathname === '/api/export/students' || pathname === '/api/export/attempts')
    ) {
      if (!session) {
        sendJson(res, 401, { error: 'Sesión requerida.', code: 'UNAUTHENTICATED' });
        return true;
      }
      if (session.role !== 'teacher') {
        sendJson(res, 403, {
          error: 'Solo los docentes pueden exportar datos de estudiantes e intentos.',
          code: 'FORBIDDEN_ROLE',
        });
        return true;
      }
      if (await enforceRateLimit('read:export', session.userId, 20, 60_000)) return true;

      const stamp = exportDateStamp();
      if (pathname === '/api/export/students') {
        const [users, attempts] = await Promise.all([getAllUsers(), getAllTestAttempts()]);
        const buffer = buildStudentsWorkbook(users, attempts, {
          q: getQueryParam(req, urlObj, 'q'),
          ciclo: getQueryParam(req, urlObj, 'ciclo'),
          nivel: getQueryParam(req, urlObj, 'nivel'),
        });
        sendExcelBuffer(res, `ktest-estudiantes-${stamp}.xlsx`, buffer);
        return true;
      }

      const attempts = await getAllTestAttempts();
      const buffer = buildAttemptsWorkbook(attempts, {
        q: getQueryParam(req, urlObj, 'q'),
        prueba: getQueryParam(req, urlObj, 'prueba'),
        nivel: getQueryParam(req, urlObj, 'nivel'),
      });
      sendExcelBuffer(res, `ktest-intentos-${stamp}.xlsx`, buffer);
      return true;
    }
    if (pathname === '/api/me' && method === 'DELETE') {
      if (!session) {
        sendJson(res, 401, { error: 'Sesión requerida.', code: 'UNAUTHENTICATED' });
        return true;
      }
      if (await enforceRateLimit('write:users', session.userId, 30, 60_000)) return true;
      if (!(await deleteStudentAccount(session.userId))) {
        sendJson(res, 403, {
          error: 'Solo las cuentas de estudiante se borran desde aquí.',
          code: 'FORBIDDEN_ROLE',
        });
        return true;
      }
      res.setHeader('Set-Cookie', createLogoutCookieHeader());
      sendJson(res, 200, { ok: true });
      return true;
    }

    // DELETE /api/users/:id — un docente elimina a un estudiante y sus intentos.
    if (method === 'DELETE' && pathname.startsWith('/api/users/')) {
      if (!session || session.role !== 'teacher') {
        sendJson(res, session ? 403 : 401, {
          error: 'Solo un docente puede eliminar estudiantes.',
          code: session ? 'FORBIDDEN_ROLE' : 'UNAUTHENTICATED',
        });
        return true;
      }
      if (await enforceRateLimit('write:users', session.userId, 30, 60_000)) return true;
      const rawUserId = pathname.replace('/api/users/', '');
      let userId = '';
      try {
        userId = decodeURIComponent(rawUserId).trim();
      } catch {
        userId = rawUserId.trim();
      }
      if (!userId || !(await deleteStudentAccount(userId))) {
        sendJson(res, 404, { error: 'Estudiante no encontrado.' });
        return true;
      }
      const [users, attempts] = await Promise.all([getAllUsers(), getAllTestAttempts()]);
      sendJson(res, 200, { users, attempts });
      return true;
    }

    // Un estudiante que no ha aceptado los términos no puede usar la plataforma (ADR general/0012).
    const requireTerms = async (): Promise<boolean> => {
      if (session?.role !== 'student') return false;
      const user = await getUserById(session.userId);
      if (user?.termsVersion === VERSION_LEGAL) return false;
      sendJson(res, 403, {
        error: 'Acepta los términos y la política de privacidad para continuar.',
        code: 'TERMS_REQUIRED',
      });
      return true;
    };

    // Serve uploaded study material files: GET /api/uploads/:filename
    if (method === 'GET' && pathname.startsWith('/api/uploads/')) {
      if (requireAuth() || (await requireTerms())) return true;
      const encodedName = pathname.replace('/api/uploads/', '').trim();
      if (!encodedName) {
        sendJson(res, 400, { error: 'Nombre de archivo requerido' });
        return true;
      }
      let decodedName: string;
      try {
        decodedName = decodeURIComponent(encodedName);
      } catch {
        decodedName = encodedName;
      }
      const fileName = path.basename(decodedName).trim();
      if (!fileName || fileName === '.' || fileName === '..') {
        sendJson(res, 400, { error: 'Nombre de archivo inválido' });
        return true;
      }
      const filePath = path.join(UPLOADS_DIR, fileName);

      if (fs.existsSync(filePath)) {
        const mime = getMimeTypeByExtension(fileName);
        const stat = fs.statSync(filePath);
        res.statusCode = 200;
        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Length', stat.size);
        const isInlinePreviewable = isInlinePreviewableMime(mime);
        res.setHeader(
          'Content-Disposition',
          `${isInlinePreviewable ? 'inline' : 'attachment'}; filename="${encodeURIComponent(
            fileName
          )}"`
        );

        const stream = fs.createReadStream(filePath);
        stream.pipe(res);
        return true;
      }

      // Fallback: Read from Turso / SQLite persistent table (essential on Vercel Serverless)
      const dbFile = await getUploadedFileFromDb(fileName);
      if (!dbFile) {
        sendJson(res, 404, { error: 'Archivo adjunto no encontrado' });
        return true;
      }

      const mime = dbFile.mimeType || getMimeTypeByExtension(fileName);
      res.statusCode = 200;
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Length', dbFile.buffer.length);
      const isInlinePreviewable = isInlinePreviewableMime(mime);
      res.setHeader(
        'Content-Disposition',
        `${isInlinePreviewable ? 'inline' : 'attachment'}; filename="${encodeURIComponent(
          fileName
        )}"`
      );
      res.end(dbFile.buffer);
      return true;
    }

    // GET /api/bootstrap
    if (method === 'GET' && pathname === '/api/bootstrap') {
      const authConfig = {
        alwaysRequireTeacherPin:
          (process.env.ALWAYS_REQUIRE_TEACHER_PIN || 'false')
            .trim()
            .toLowerCase() === 'true',
        allowedDomains: process.env.ALLOWED_EMAIL_DOMAINS || '*',
      };

      if (session) {
        const currentUser = await getUserById(session.userId);
        if (!currentUser) {
          sendJson(res, 200, {
            user: null,
            users: [],
            materials: [],
            attempts: [],
            authConfig,
          });
          return true;
        }
        const [users, materials, attempts] = await Promise.all([
          currentUser.role === 'teacher' ? getAllUsers() : Promise.resolve([currentUser]),
          getAllStudyMaterials(),
          currentUser.role === 'teacher'
            ? getAllTestAttempts()
            : getAllTestAttempts(currentUser.id),
        ]);
        const pendiente = currentUser.role === 'student' && currentUser.termsVersion !== VERSION_LEGAL;
        sendJson(res, 200, {
          user: currentUser,
          users,
          materials: pendiente ? [] : materials,
          attempts,
          authConfig,
        });
        return true;
      }

      if (prodEnforced) {
        sendJson(res, 200, {
          user: null,
          users: [],
          materials: [],
          attempts: [],
          authConfig,
        });
        return true;
      }

      const [users, materials, attempts] = await Promise.all([
        getAllUsers(),
        getAllStudyMaterials(),
        getAllTestAttempts(),
      ]);
      sendJson(res, 200, {
        user: null,
        users,
        materials,
        attempts,
        authConfig,
      });
      return true;
    }

    // POST /api/auth/logout
    if (method === 'POST' && pathname === '/api/auth/logout') {
      res.setHeader('Set-Cookie', createLogoutCookieHeader());
      sendJson(res, 200, { ok: true });
      return true;
    }

    // POST /api/auth/microsoft (Microsoft Entra ID / MSAL + Option 1 Teacher PIN)
    if (method === 'POST' && pathname === '/api/auth/microsoft') {
      if (await enforceRateLimit('auth', getClientIp(req), 10, 60_000)) return true;
      const body = await readJsonBody<AuthRequestBody>(req);
      const user = await authenticateMicrosoftUser({
        name: body.name || '',
        email: body.email || '',
        microsoftOid: body.microsoftOid,
        idToken: body.idToken,
        accessToken: body.accessToken,
        requestedRole: body.requestedRole === 'teacher' ? 'teacher' : 'student',
        teacherPin: body.teacherPin,
        cohort: body.cohort,
      });
      if (user) {
        res.setHeader(
          'Set-Cookie',
          createSessionCookieHeader({ userId: user.id, role: user.role, email: user.email })
        );
      }
      const users =
        prodEnforced && user?.role === 'student'
          ? [user]
          : user
            ? await getAllUsers()
            : [];
      sendJson(res, 200, { user, users });
      return true;
    }

    // POST /api/auth/google (Google Identity Services + Option 1 Teacher PIN)
    if (method === 'POST' && pathname === '/api/auth/google') {
      if (await enforceRateLimit('auth', getClientIp(req), 10, 60_000)) return true;
      const body = await readJsonBody<AuthRequestBody>(req);
      const user = await authenticateGoogleUser({
        name: body.name || '',
        email: body.email || '',
        googleId: body.googleId,
        idToken: body.idToken,
        accessToken: body.accessToken,
        requestedRole: body.requestedRole === 'teacher' ? 'teacher' : 'student',
        teacherPin: body.teacherPin,
        cohort: body.cohort,
      });
      if (user) {
        res.setHeader(
          'Set-Cookie',
          createSessionCookieHeader({ userId: user.id, role: user.role, email: user.email })
        );
      }
      const users =
        prodEnforced && user?.role === 'student'
          ? [user]
          : user
            ? await getAllUsers()
            : [];
      sendJson(res, 200, { user, users });
      return true;
    }

    // POST /api/auth/login & POST /api/auth/register (deshabilitados en todos los entornos)
    if (method === 'POST' && (pathname === '/api/auth/login' || pathname === '/api/auth/register')) {
      sendJson(res, 403, {
        error: 'El acceso por contraseña local está deshabilitado. Usa Google o Microsoft.',
        code: 'LOCAL_AUTH_DISABLED',
      });
      return true;
    }

    // POST /api/consent
    if (method === 'POST' && pathname === '/api/consent') {
      if (!session) {
        sendJson(res, 401, { error: 'Sesión requerida.', code: 'UNAUTHENTICATED' });
        return true;
      }
      if (await enforceRateLimit('write:consent', session.userId, 10, 60_000)) return true;
      const body = await readJsonBody<{ version?: string; acepta?: boolean; edad?: EdadDeclarada }>(req);
      if (
        body.acepta !== true ||
        body.version !== VERSION_LEGAL ||
        (session.role === 'student' && !EDADES_DECLARADAS.includes(body.edad as EdadDeclarada))
      ) {
        sendJson(res, 400, { error: 'Falta aceptar los términos vigentes.', code: 'INVALID_CONSENT' });
        return true;
      }
      const user = await acceptTerms(session.userId, VERSION_LEGAL, session.role === 'student' ? body.edad ?? null : null);
      if (!user) {
        sendJson(res, 404, { error: 'Usuario no encontrado.' });
        return true;
      }
      sendJson(res, 200, { user });
      return true;
    }

    // PUT /api/users/:id/cohort
    if (
      method === 'PUT' &&
      pathname.startsWith('/api/users/') &&
      pathname.endsWith('/cohort')
    ) {
      if (requireAuth() || (await requireTerms())) return true;
      if (await enforceRateLimit('write:users', session?.userId || getClientIp(req), 30, 60_000)) {
        return true;
      }
      const match = pathname.match(/^\/api\/users\/(.+)\/cohort$/);
      let userId = '';
      if (match && match[1]) {
        try {
          userId = decodeURIComponent(match[1]).trim();
        } catch {
          userId = match[1].trim();
        }
      }
      if (!userId) {
        sendJson(res, 400, { error: 'Identificador de usuario obligatorio' });
        return true;
      }
      if (session && session.role === 'student' && session.userId !== userId) {
        sendJson(res, 403, {
          error: 'No autorizado para modificar otro usuario.',
          code: 'FORBIDDEN_ROLE',
        });
        return true;
      }
      const body = await readJsonBody<CohortRequestBody>(req);
      if (body.cohort === undefined || body.cohort === null) {
        sendJson(res, 400, { error: 'La cohorte es obligatoria' });
        return true;
      }
      const updatedUser = await updateUserCohort(userId, body.cohort, {
        allowOverride: session ? session.role === 'teacher' : body.allowOverride === true,
        updatedByRole: session ? session.role : body.updatedByRole,
        name: body.name,
      });
      const isStudentSession = session?.role === 'student';
      const [users, attempts] = await Promise.all([
        isStudentSession ? Promise.resolve(updatedUser ? [updatedUser] : []) : getAllUsers(),
        isStudentSession ? getAllTestAttempts(userId) : getAllTestAttempts(),
      ]);
      sendJson(res, 200, {
        user: updatedUser,
        users,
        attempts,
      });
      return true;
    }

    // GET /api/materials
    if (method === 'GET' && pathname === '/api/materials') {
      if (requireAuth() || (await requireTerms())) return true;
      const materials = await getAllStudyMaterials();
      sendJson(res, 200, { materials });
      return true;
    }

    // POST /api/materials
    if (method === 'POST' && pathname === '/api/materials') {
      if (requireTeacher()) return true;
      if (await enforceRateLimit('write:materials', session?.userId || getClientIp(req), 30, 60_000)) {
        return true;
      }
      const body = await readJsonBody<MaterialRequestBody>(req);
      if (
        body.attachmentDataBase64 &&
        (await enforceRateLimit('write:uploads', session?.userId || getClientIp(req), 10, 60_000))
      ) {
        return true;
      }
      if (isAttachmentTooLarge(body)) {
        sendJson(res, 413, {
          error: 'El archivo adjunto supera el límite permitido de 3 MB.',
          code: 'ATTACHMENT_TOO_LARGE',
        });
        return true;
      }
      const yt = parseOptionalYoutubeUrl(body.youtubeUrl);
      if (yt.error) {
        sendJson(res, 400, {
          error: 'El enlace debe ser un video válido de YouTube (youtube.com o youtu.be).',
          code: 'INVALID_YOUTUBE_URL',
        });
        return true;
      }
      const created = await createStudyMaterial({
        title: body.title || '',
        section: body.section === 'reading' ? 'reading' : 'math',
        category: body.category || '',
        summary: body.summary || '',
        content: body.content || '',
        readingTimeMinutes: Number(body.readingTimeMinutes) || 5,
        authorId: session ? session.userId : body.authorId || '',
        authorName: body.authorName || '',
        attachmentName: body.attachmentName,
        attachmentMime: body.attachmentMime,
        attachmentSize: body.attachmentSize,
        attachmentDataBase64: body.attachmentDataBase64,
        youtubeUrl: yt.value ?? null,
      });
      const materials = await getAllStudyMaterials();
      sendJson(res, 201, {
        material: created,
        materials,
      });
      return true;
    }

    // PUT /api/materials/:id
    if (method === 'PUT' && pathname.startsWith('/api/materials/')) {
      if (requireTeacher()) return true;
      if (await enforceRateLimit('write:materials', session?.userId || getClientIp(req), 30, 60_000)) {
        return true;
      }
      let id = '';
      try {
        id = decodeURIComponent(pathname.replace('/api/materials/', '')).trim();
      } catch {
        id = pathname.replace('/api/materials/', '').trim();
      }
      if (!id) {
        sendJson(res, 400, { error: 'Identificador de material obligatorio' });
        return true;
      }
      const body = await readJsonBody<MaterialRequestBody>(req);
      if (
        body.attachmentDataBase64 &&
        (await enforceRateLimit('write:uploads', session?.userId || getClientIp(req), 10, 60_000))
      ) {
        return true;
      }
      if (isAttachmentTooLarge(body)) {
        sendJson(res, 413, {
          error: 'El archivo adjunto supera el límite permitido de 3 MB.',
          code: 'ATTACHMENT_TOO_LARGE',
        });
        return true;
      }
      const yt = parseOptionalYoutubeUrl(body.youtubeUrl);
      if (yt.error) {
        sendJson(res, 400, {
          error: 'El enlace debe ser un video válido de YouTube (youtube.com o youtu.be).',
          code: 'INVALID_YOUTUBE_URL',
        });
        return true;
      }
      const updated = await updateStudyMaterial(id, {
        title: body.title || '',
        section: body.section === 'reading' ? 'reading' : 'math',
        category: body.category || '',
        summary: body.summary || '',
        content: body.content || '',
        readingTimeMinutes: Number(body.readingTimeMinutes) || 5,
        attachmentName: body.attachmentName,
        attachmentMime: body.attachmentMime,
        attachmentSize: body.attachmentSize,
        attachmentDataBase64: body.attachmentDataBase64,
        attachmentUrl: body.attachmentUrl,
        removeAttachment: body.removeAttachment,
        youtubeUrl: yt.provided ? yt.value : undefined,
      });
      const materials = await getAllStudyMaterials();
      sendJson(res, 200, {
        material: updated,
        materials,
      });
      return true;
    }

    // DELETE /api/materials/:id
    if (method === 'DELETE' && pathname.startsWith('/api/materials/')) {
      if (requireTeacher()) return true;
      if (await enforceRateLimit('write:materials', session?.userId || getClientIp(req), 30, 60_000)) {
        return true;
      }
      let id = '';
      try {
        id = decodeURIComponent(pathname.replace('/api/materials/', '')).trim();
      } catch {
        id = pathname.replace('/api/materials/', '').trim();
      }
      if (!id) {
        sendJson(res, 400, { error: 'Identificador de material obligatorio' });
        return true;
      }
      await deleteStudyMaterial(id);
      const materials = await getAllStudyMaterials();
      sendJson(res, 200, { materials });
      return true;
    }

    // GET /api/attempts/:id
    if (method === 'GET' && pathname.startsWith('/api/attempts/')) {
      if (requireAuth()) return true;
      let attemptId = '';
      try {
        attemptId = decodeURIComponent(pathname.replace('/api/attempts/', '')).trim();
      } catch {
        attemptId = pathname.replace('/api/attempts/', '').trim();
      }
      if (!attemptId) {
        sendJson(res, 400, { error: 'Identificador de intento obligatorio' });
        return true;
      }
      const attempt = await getTestAttemptById(attemptId);
      if (!attempt) {
        sendJson(res, 404, { error: 'Intento no encontrado.', code: 'ATTEMPT_NOT_FOUND' });
        return true;
      }
      if (session && session.role === 'student' && session.userId !== attempt.userId) {
        sendJson(res, 403, {
          error: 'No autorizado para consultar intentos de otro estudiante.',
          code: 'FORBIDDEN_ROLE',
        });
        return true;
      }
      sendJson(res, 200, { attempt });
      return true;
    }

    // GET /api/attempts
    if (method === 'GET' && pathname === '/api/attempts') {
      if (requireAuth()) return true;
      const queryUserId = req.query?.userId;
      const rawUserId =
        (typeof queryUserId === 'string' && queryUserId) ||
        (Array.isArray(queryUserId) && typeof queryUserId[0] === 'string' && queryUserId[0]) ||
        urlObj.searchParams.get('userId') ||
        undefined;
      let userId: string | undefined = undefined;
      if (rawUserId) {
        try {
          userId = decodeURIComponent(rawUserId).trim() || undefined;
        } catch {
          userId = rawUserId.trim() || undefined;
        }
      }
      if (session && session.role === 'student') {
        userId = session.userId;
      }
      const attempts = await getAllTestAttempts(userId);
      sendJson(res, 200, { attempts });
      return true;
    }

    // POST /api/attempts
    if (method === 'POST' && pathname === '/api/attempts') {
      if (requireAuth() || (await requireTerms())) return true;
      if (await enforceRateLimit('write:attempts', session?.userId || getClientIp(req), 30, 60_000)) {
        return true;
      }
      const body = await readJsonBody<AttemptRequestBody>(req);
      const mode: 'simulacro' | 'sprint_reading' | 'sprint_math' =
        body.mode === 'sprint_reading' || body.mode === 'sprint_math'
          ? body.mode
          : 'simulacro';
      const targetUserId =
        session && session.role === 'student'
          ? session.userId
          : body.userId || session?.userId || '';
      const attempt = await createTestAttempt({
        userId: targetUserId,
        mode,
        modeTitle: body.modeTitle || '',
        readingCorrect: Number(body.readingCorrect) || 0,
        readingTotal: Number(body.readingTotal) || 0,
        mathCorrect: Number(body.mathCorrect) || 0,
        mathTotal: Number(body.mathTotal) || 0,
        totalCorrect: Number(body.totalCorrect) || 0,
        totalQuestions: Number(body.totalQuestions) || 0,
        percentage: Number(body.percentage) || 0,
        scaledScore: Number(body.scaledScore) || 0,
        durationSeconds: Number(body.durationSeconds) || 0,
        answers: body.answers || {},
      });
      const attempts =
        session && session.role === 'student'
          ? await getAllTestAttempts(session.userId)
          : await getAllTestAttempts();
      sendJson(res, 201, {
        attempt,
        attempts,
      });
      return true;
    }

    sendJson(res, 404, {
      error: `Ruta API no encontrada (${method} ${pathname})`,
    });
    return true;
  } catch (err: unknown) {
    const httpErr = err as HttpError | null;
    const status = httpErr?.statusCode || 500;
    sendJson(res, status, {
      error: httpErr?.message || 'Error interno en el servidor de base de datos',
      code: httpErr?.code,
    });
    return true;
  }
}

interface ConnectMiddlewareHost {
  use(
    fn: (req: ApiRequest, res: ApiResponse, next: (err?: unknown) => void) => void
  ): void;
}

interface ViteServerLike {
  middlewares: ConnectMiddlewareHost;
}

export function paaSqliteApiPlugin() {
  const attachMiddleware = (middlewares: ConnectMiddlewareHost) => {
    middlewares.use(async (req: ApiRequest, res: ApiResponse, next: (err?: unknown) => void) => {
      const reqUrl = req.url || '';
      if (!reqUrl.startsWith('/api/') && reqUrl !== '/api' && !reqUrl.startsWith('/api?')) {
        return next();
      }
      const handled = await handleApiRequest(req, res);
      if (!handled && !res.writableEnded) {
        return next();
      }
    });
  };

  return {
    name: 'paa-sqlite-api-plugin',
    configureServer(server: ViteServerLike) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server: ViteServerLike) {
      attachMiddleware(server.middlewares);
    },
  };
}
