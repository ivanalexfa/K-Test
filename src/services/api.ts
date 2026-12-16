import { VERSION_LEGAL, type EdadDeclarada } from '../legal/version';
import {
  SectionType,
  StudyMaterial,
  TestAttemptRecord,
  TestMode,
  UserRecord,
  UserRole,
} from '../types/exam';

export interface BootstrapResponse {
  user?: UserRecord | null;
  users: UserRecord[];
  materials: StudyMaterial[];
  attempts: TestAttemptRecord[];
  authConfig?: {
    alwaysRequireTeacherPin: boolean;
    allowedDomains: string;
  };
}

async function safeFetchJson<T = any>(
  input: RequestInfo | URL,
  init?: RequestInit,
  fallbackError = 'Error de comunicación con el servidor'
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(input, { credentials: 'include', ...init });
  } catch (networkErr: any) {
    throw new Error(
      `No se pudo conectar con el servidor: ${networkErr?.message || 'Error de red'}`
    );
  }

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    const cleanPreview = text
      ? text
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .slice(0, 200)
          .trim()
      : '';
    const err: any = new Error(cleanPreview || fallbackError);
    err.statusCode = res.status;
    throw err;
  }

  if (!res.ok) {
    const err: any = new Error(data?.error || fallbackError);
    if (data?.code) err.code = data.code;
    err.statusCode = res.status;
    throw err;
  }

  return data as T;
}

export async function fetchBootstrapData(
  devUserId?: string | null
): Promise<BootstrapResponse> {
  const init: RequestInit | undefined = devUserId
    ? { headers: { 'X-KTest-Dev-User': devUserId } }
    : undefined;
  return safeFetchJson<BootstrapResponse>(
    '/api/bootstrap',
    init,
    'No se pudo conectar con la base de datos (/api/bootstrap)'
  );
}

export async function apiLogout(): Promise<void> {
  await safeFetchJson<{ ok: boolean }>(
    '/api/auth/logout',
    { method: 'POST' },
    'Error al cerrar sesión'
  );
}

export async function apiAuthenticateWithMicrosoft(payload: {
  name: string;
  email: string;
  microsoftOid?: string;
  idToken?: string;
  accessToken?: string;
  requestedRole: UserRole;
  teacherPin?: string;
  cohort?: string;
}): Promise<{ user: UserRecord; users: UserRecord[] }> {
  return safeFetchJson(
    '/api/auth/microsoft',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Error al autenticar con Microsoft'
  );
}

export async function apiAuthenticateWithGoogle(payload: {
  name: string;
  email: string;
  googleId?: string;
  idToken?: string;
  accessToken?: string;
  requestedRole: UserRole;
  teacherPin?: string;
  cohort?: string;
}): Promise<{ user: UserRecord; users: UserRecord[] }> {
  return safeFetchJson(
    '/api/auth/google',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Error al autenticar con Google'
  );
}

export async function apiUpdateUserCohort(
  userId: string,
  cohort: string,
  options?: {
    allowOverride?: boolean;
    updatedByRole?: string;
    name?: string;
  }
): Promise<{
  user: UserRecord;
  users: UserRecord[];
  attempts: TestAttemptRecord[];
}> {
  return safeFetchJson(
    `/api/users/${userId}/cohort`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cohort,
        allowOverride: options?.allowOverride,
        updatedByRole: options?.updatedByRole,
        name: options?.name,
      }),
    },
    'Error al actualizar la información del estudiante'
  );
}

export async function apiCreateStudyMaterial(payload: {
  title: string;
  section: SectionType;
  category: string;
  summary: string;
  content: string;
  readingTimeMinutes: number;
  authorId: string;
  authorName: string;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  attachmentDataBase64?: string | null;
  youtubeUrl?: string | null;
}): Promise<{ material: StudyMaterial; materials: StudyMaterial[] }> {
  return safeFetchJson(
    '/api/materials',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Error al guardar material de estudio'
  );
}

export async function apiUpdateStudyMaterial(
  id: string,
  payload: {
    title: string;
    section: SectionType;
    category: string;
    summary: string;
    content: string;
    readingTimeMinutes: number;
    attachmentName?: string | null;
    attachmentMime?: string | null;
    attachmentSize?: number | null;
    attachmentDataBase64?: string | null;
    removeAttachment?: boolean;
    youtubeUrl?: string | null;
  }
): Promise<{ material: StudyMaterial; materials: StudyMaterial[] }> {
  return safeFetchJson(
    `/api/materials/${id}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Error al actualizar material de estudio'
  );
}

export async function apiDeleteStudyMaterial(
  id: string
): Promise<{ materials: StudyMaterial[] }> {
  return safeFetchJson(
    `/api/materials/${id}`,
    {
      method: 'DELETE',
    },
    'Error al eliminar material'
  );
}

export async function apiSaveTestAttempt(payload: {
  userId: string;
  mode: TestMode;
  modeTitle: string;
  readingCorrect: number;
  readingTotal: number;
  mathCorrect: number;
  mathTotal: number;
  totalCorrect: number;
  totalQuestions: number;
  percentage: number;
  scaledScore: number;
  durationSeconds: number;
  answers: Record<string, string>;
}): Promise<{ attempt: TestAttemptRecord; attempts: TestAttemptRecord[] }> {
  return safeFetchJson(
    '/api/attempts',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Error al guardar resultado en la base de datos'
  );
}

export async function apiFetchAttemptById(
  attemptId: string
): Promise<TestAttemptRecord | null> {
  try {
    const data = await safeFetchJson<{ attempt?: TestAttemptRecord }>(
      `/api/attempts/${encodeURIComponent(attemptId)}`,
      undefined,
      'No se pudo cargar el detalle del intento'
    );
    return data.attempt ?? null;
  } catch (err: unknown) {
    const status = (err as { statusCode?: number } | null)?.statusCode;
    if (status === 404 || status === 403 || status === 401) return null;
    throw err;
  }
}

/** Guarda que el usuario de la sesión aceptó los términos y la privacidad. */
export async function apiAceptarTerminos(edad?: EdadDeclarada): Promise<{ user: UserRecord }> {
  return safeFetchJson<{ user: UserRecord }>(
    '/api/consent',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: VERSION_LEGAL, acepta: true, edad }),
    },
    'No se pudo guardar la aceptación'
  );
}

/** Todo lo que K-Test guarda del usuario de la sesión. */
export async function apiDescargarMisDatos(): Promise<unknown> {
  return safeFetchJson<unknown>('/api/me/export', undefined, 'No se pudieron descargar tus datos');
}

/** Borra la cuenta del estudiante de la sesión y todas sus pruebas. */
export async function apiBorrarMiCuenta(): Promise<void> {
  await safeFetchJson<{ ok: boolean }>('/api/me', { method: 'DELETE' }, 'No se pudo borrar la cuenta');
}

/** Un docente elimina a un estudiante y sus intentos. */
export async function apiEliminarEstudiante(
  id: string
): Promise<{ users: UserRecord[]; attempts: TestAttemptRecord[] }> {
  return safeFetchJson(
    `/api/users/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    'No se pudo eliminar al estudiante'
  );
}

async function downloadExcelEndpoint(
  endpoint: string,
  params: Record<string, string | undefined>,
  fallbackFilename: string,
  devUserId?: string | null
): Promise<void> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const clean = (value ?? '').trim();
    if (clean && clean !== 'all') {
      search.set(key, clean);
    }
  }
  const qs = search.toString();
  const url = qs ? `${endpoint}?${qs}` : endpoint;

  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'include',
      headers: devUserId ? { 'X-KTest-Dev-User': devUserId } : undefined,
    });
  } catch (networkErr: unknown) {
    const message = networkErr instanceof Error ? networkErr.message : 'Error de red';
    throw new Error(`No se pudo conectar con el servidor: ${message}`);
  }

  if (!res.ok) {
    let message = 'No se pudo descargar el archivo de Excel.';
    try {
      const data = (await res.json()) as { error?: string } | null;
      if (data?.error) message = data.error;
    } catch {
      // Mantiene mensaje por defecto si la respuesta no trae JSON
    }
    throw new Error(message);
  }

  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

/** Descarga un archivo .xlsx con los estudiantes que coinciden con los filtros activos. */
export async function apiDescargarEstudiantesExcel(
  filtros: { q?: string; ciclo?: string; nivel?: string },
  devUserId?: string | null
): Promise<void> {
  return downloadExcelEndpoint(
    '/api/export/students',
    filtros,
    'ktest-estudiantes.xlsx',
    devUserId
  );
}

/** Descarga un archivo .xlsx con los intentos que coinciden con los filtros activos. */
export async function apiDescargarIntentosExcel(
  filtros: { q?: string; prueba?: string; nivel?: string },
  devUserId?: string | null
): Promise<void> {
  return downloadExcelEndpoint(
    '/api/export/attempts',
    filtros,
    'ktest-intentos.xlsx',
    devUserId
  );
}
