import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

export type SqlArg = string | number | boolean | null | undefined;

export interface SqlStatement {
  sql: string;
  args?: SqlArg[];
}

export interface HttpError extends Error {
  statusCode?: number;
  code?: string;
}

function createHttpError(message: string, statusCode: number, code?: string): HttpError {
  const err: HttpError = new Error(message);
  err.statusCode = statusCode;
  if (code) err.code = code;
  return err;
}

// Load .env variables into process.env if present (for local dev)
export function loadEnvFile(): void {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return;
    const content = fs.readFileSync(envPath, 'utf-8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore in serverless environments without .env file
  }
}

loadEnvFile();

/**
 * Retrieves and sanitizes Turso credentials from canonical environment variables.
 */
export function getTursoConfig(): { url: string; token: string } {
  const rawUrl = process.env.TURSO_DATABASE_URL || '';
  const rawToken = process.env.TURSO_AUTH_TOKEN || '';

  const url = rawUrl.replace(/^['"]|['"]$/g, '').trim();
  const token = rawToken.replace(/^['"]|['"]$/g, '').trim().replace(/^EyJ/, 'eyJ');
  return { url, token };
}

/**
 * Returns true when Turso Cloud credentials (TURSO_DATABASE_URL & TURSO_AUTH_TOKEN) are configured.
 */
export function isTursoConfigured(): boolean {
  if (
    (process.env.SQLITE_DB_PATH && process.env.SQLITE_DB_PATH.trim() !== '') ||
    process.env.FORCE_LOCAL_SQLITE === 'true'
  ) {
    return false;
  }
  const { url, token } = getTursoConfig();
  return Boolean(url && token && !url.includes('xxxx'));
}

function getTursoPipelineUrl(): string {
  const { url } = getTursoConfig();
  const httpsUrl = url
    .replace(/^libsql:\/\//i, 'https://')
    .replace(/^wss:\/\//i, 'https://')
    .replace(/\/+$/, '');
  return `${httpsUrl}/v2/pipeline`;
}

type HranaArg =
  | { type: 'null' }
  | { type: 'integer'; value: string }
  | { type: 'float'; value: number }
  | { type: 'text'; value: string };

interface HranaCol {
  name: string;
}

interface HranaCell {
  type: 'null' | 'integer' | 'float' | 'text' | 'blob';
  value?: string | number | null;
}

interface HranaExecuteResult {
  cols?: HranaCol[];
  rows?: HranaCell[][];
  affected_row_count?: number;
}

interface HranaPipelineEntry {
  type: 'ok' | 'error';
  error?: { message?: string };
  response?: {
    type?: string;
    result?: HranaExecuteResult;
  };
}

interface HranaPipelineResponse {
  results?: HranaPipelineEntry[];
}

function toHranaArg(val: SqlArg): HranaArg {
  if (val === null || val === undefined) {
    return { type: 'null' };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { type: 'integer', value: String(val) };
    }
    return { type: 'float', value: val };
  }
  if (typeof val === 'boolean') {
    return { type: 'integer', value: val ? '1' : '0' };
  }
  return { type: 'text', value: String(val) };
}

function parseHranaResult(result?: HranaExecuteResult): Record<string, unknown>[] {
  if (!result || !Array.isArray(result.cols) || !Array.isArray(result.rows)) {
    return [];
  }
  const colNames = result.cols.map((c) => c.name);
  return result.rows.map((row) => {
    const obj: Record<string, unknown> = {};
    row.forEach((cell, idx) => {
      const key = colNames[idx];
      if (!cell || cell.type === 'null') {
        obj[key] = null;
      } else if (cell.type === 'integer' || cell.type === 'float') {
        obj[key] = Number(cell.value);
      } else {
        obj[key] = cell.value ?? null;
      }
    });
    return obj;
  });
}

async function executeTursoPipeline(statements: SqlStatement[]): Promise<HranaExecuteResult[]> {
  const pipelineUrl = getTursoPipelineUrl();
  const { token } = getTursoConfig();

  const requests: Record<string, unknown>[] = statements.map((s) => ({
    type: 'execute',
    stmt: {
      sql: s.sql,
      args: (s.args || []).map(toHranaArg),
    },
  }));
  requests.push({ type: 'close' });

  const response = await fetch(pipelineUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Turso Cloud DB Error (${response.status}): ${errText || response.statusText}`
    );
  }

  const data = (await response.json()) as HranaPipelineResponse;
  const results = data.results || [];
  const parsedResults: HranaExecuteResult[] = [];

  for (const res of results) {
    if (res.type === 'error') {
      throw new Error(
        `Turso SQL Error: ${res.error?.message || JSON.stringify(res.error)}`
      );
    }
    if (res.type === 'ok' && res.response?.type === 'execute' && res.response.result) {
      parsedResults.push(res.response.result);
    }
  }

  return parsedResults;
}

// ============================================================================
// Local SQLite Fallback (for local development or preview without Turso)
// ============================================================================

interface LocalSqliteStatement {
  all(...args: SqlArg[]): Record<string, unknown>[];
  get(...args: SqlArg[]): Record<string, unknown> | undefined;
  run(...args: SqlArg[]): { changes?: number | bigint };
}

interface LocalSqliteDatabase {
  prepare(sql: string): LocalSqliteStatement;
  exec(sql: string): void;
  close(): void;
}

type DatabaseSyncConstructor = new (path: string) => LocalSqliteDatabase;

let localDbInstance: LocalSqliteDatabase | null = null;
let writableUploadsDir: string | null = null;

export function getUploadsDir(): string {
  if (writableUploadsDir) return writableUploadsDir;

  const isVercel = Boolean(process.env.VERCEL);
  const baseDataDir = isVercel
    ? path.join('/tmp', 'ktest-data')
    : path.resolve(process.cwd(), 'data');

  try {
    const uploads = path.join(baseDataDir, 'uploads');
    if (!fs.existsSync(uploads)) {
      fs.mkdirSync(uploads, { recursive: true });
    }
    writableUploadsDir = uploads;
    return uploads;
  } catch {
    const fallbackUploads = path.join('/tmp', 'ktest-data', 'uploads');
    try {
      if (!fs.existsSync(fallbackUploads)) {
        fs.mkdirSync(fallbackUploads, { recursive: true });
      }
    } catch {
      // Ignore directory fallback creation failures in read-only environments
    }
    writableUploadsDir = fallbackUploads;
    return fallbackUploads;
  }
}

export function resetLocalDbInstance(): void {
  if (localDbInstance && typeof localDbInstance.close === 'function') {
    try {
      localDbInstance.close();
    } catch {
      // Ignore close failures during cleanup
    }
  }
  localDbInstance = null;
}

function getLocalSqliteDb(): LocalSqliteDatabase {
  if (localDbInstance) return localDbInstance;

  const isVercel = Boolean(process.env.VERCEL);
  if (isVercel && !isTursoConfigured()) {
    throw createHttpError(
      'Faltan las variables de entorno de Turso (TURSO_DATABASE_URL y TURSO_AUTH_TOKEN) en la configuración de Vercel. Agrégalas en Vercel -> Settings -> Environment Variables.',
      500,
      'TURSO_CREDENTIALS_MISSING'
    );
  }

  let DatabaseSync: DatabaseSyncConstructor;
  try {
    const requireFn = createRequire(import.meta.url);
    const sqliteMod = requireFn('node:sqlite') as { DatabaseSync?: DatabaseSyncConstructor };
    if (!sqliteMod.DatabaseSync) {
      throw new Error('DatabaseSync export missing');
    }
    DatabaseSync = sqliteMod.DatabaseSync;
  } catch {
    throw createHttpError(
      'El motor node:sqlite no está disponible en este entorno Node.js. En producción sobre Vercel debes configurar TURSO_DATABASE_URL y TURSO_AUTH_TOKEN.',
      500,
      'SQLITE_NOT_AVAILABLE'
    );
  }

  const repoDbPath =
    process.env.SQLITE_DB_PATH ||
    path.resolve(process.cwd(), 'data', 'paa_platform.sqlite');

  let activeDbPath = repoDbPath;
  if (isVercel) {
    const tmpDir = path.join('/tmp', 'ktest-data');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    const tmpDbPath = path.join(tmpDir, 'paa_platform.sqlite');
    if (!fs.existsSync(tmpDbPath) && fs.existsSync(repoDbPath)) {
      try {
        fs.copyFileSync(repoDbPath, tmpDbPath);
      } catch {
        // Ignore copy failure if repo DB is missing
      }
    }
    activeDbPath = tmpDbPath;
  } else {
    const dataDir = path.dirname(repoDbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  localDbInstance = new DatabaseSync(activeDbPath);
  return localDbInstance;
}

// ============================================================================
// Unified Async Database Operations (Turso Cloud OR Local SQLite)
// ============================================================================

export async function dbAll<T = Record<string, unknown>>(
  sql: string,
  args: SqlArg[] = []
): Promise<T[]> {
  if (isTursoConfigured()) {
    const [result] = await executeTursoPipeline([{ sql, args }]);
    return parseHranaResult(result) as T[];
  }
  const db = getLocalSqliteDb();
  return db.prepare(sql).all(...args) as T[];
}

export async function dbGet<T = Record<string, unknown>>(
  sql: string,
  args: SqlArg[] = []
): Promise<T | undefined> {
  if (isTursoConfigured()) {
    const [result] = await executeTursoPipeline([{ sql, args }]);
    const rows = parseHranaResult(result);
    return rows[0] as T | undefined;
  }
  const db = getLocalSqliteDb();
  return db.prepare(sql).get(...args) as T | undefined;
}

export async function dbRun(
  sql: string,
  args: SqlArg[] = []
): Promise<{ changes: number }> {
  if (isTursoConfigured()) {
    const [result] = await executeTursoPipeline([{ sql, args }]);
    return { changes: Number(result?.affected_row_count ?? 0) };
  }
  const db = getLocalSqliteDb();
  const info = db.prepare(sql).run(...args);
  return { changes: Number(info?.changes ?? 0) };
}

export async function dbBatch(statements: SqlStatement[]): Promise<void> {
  if (statements.length === 0) return;
  if (isTursoConfigured()) {
    await executeTursoPipeline(statements);
    return;
  }
  const db = getLocalSqliteDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const stmt of statements) {
      db.prepare(stmt.sql).run(...(stmt.args || []));
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction was already aborted
    }
    throw err;
  }
}
