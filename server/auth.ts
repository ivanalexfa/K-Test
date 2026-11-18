import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { isTursoConfigured, type HttpError } from './dbDriver.ts';

export const SESSION_COOKIE_NAME = 'ktest_session';
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface SessionPayload {
  userId: string;
  role: 'student' | 'teacher';
  email: string;
  exp: number;
}

export function isProdAuthEnforced(): boolean {
  return (
    process.env.ENFORCE_PROD_AUTH === 'true' ||
    isTursoConfigured() ||
    Boolean(process.env.VERCEL) ||
    process.env.NODE_ENV === 'production'
  );
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim() || '';
  if (configured) return configured;

  if (isProdAuthEnforced()) {
    const err: HttpError = new Error(
      'Falta la variable de entorno SESSION_SECRET en producción.'
    );
    err.statusCode = 500;
    err.code = 'SESSION_SECRET_MISSING';
    throw err;
  }

  return 'ktest-local-dev-secret-key-2026';
}

function signTokenBody(bodyBase64: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(bodyBase64).digest('hex');
}

export function createSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = DEFAULT_TTL_SECONDS
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + ttlSeconds * 1000,
  };
  const bodyBase64 = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const signature = signTokenBody(bodyBase64, getSessionSecret());
  return `${bodyBase64}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [bodyBase64, sigHex] = parts;
  if (!bodyBase64 || !sigHex) return null;

  let expectedHex: string;
  try {
    expectedHex = signTokenBody(bodyBase64, getSessionSecret());
  } catch {
    return null;
  }

  const providedBuf = Buffer.from(sigHex, 'utf-8');
  const expectedBuf = Buffer.from(expectedHex, 'utf-8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const json = Buffer.from(bodyBase64, 'base64url').toString('utf-8');
    const parsed = JSON.parse(json) as Partial<SessionPayload>;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      (parsed.role !== 'student' && parsed.role !== 'teacher') ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= Date.now()) return null;
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

export function createSessionCookieHeader(
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = DEFAULT_TTL_SECONDS
): string {
  const token = createSessionToken(payload, ttlSeconds);
  const isSecure = Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${ttlSeconds}`,
    ...(isSecure ? ['Secure'] : []),
  ].join('; ');
}

export function createLogoutCookieHeader(): string {
  const isSecure = Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';
  return [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
    ...(isSecure ? ['Secure'] : []),
  ].join('; ');
}

export function readSessionFromRequest(req: IncomingMessage): SessionPayload | null {
  const rawCookieHeader = req.headers?.cookie;
  const cookieHeader = Array.isArray(rawCookieHeader)
    ? rawCookieHeader.join('; ')
    : rawCookieHeader || '';
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!rawVal) return null;
    try {
      return verifySessionToken(decodeURIComponent(rawVal));
    } catch {
      return verifySessionToken(rawVal);
    }
  }

  return null;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function verifyTeacherPinConstantTime(candidatePin?: string): boolean {
  const candidate = (candidatePin || '').trim();
  if (!candidate) return false;

  const expectedHash = (process.env.TEACHER_ACCESS_PIN_HASH || '').trim().toLowerCase();
  const expectedPlain = (process.env.TEACHER_ACCESS_PIN || '').trim();

  const targetHash = expectedHash || (expectedPlain ? sha256Hex(expectedPlain) : '');
  if (!targetHash) return false;

  const candidateHash = sha256Hex(candidate);
  const candidateBuf = Buffer.from(candidateHash, 'utf-8');
  const targetBuf = Buffer.from(targetHash, 'utf-8');
  if (candidateBuf.length !== targetBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, targetBuf);
}
