import type { ParteId, Respuesta, TestMode } from '../types/exam';
import type { ClaveExamen } from './examenes';
import type { apiSaveTestAttempt } from '../services/api';

const BORRADOR_PREFIJO = 'ktest_borrador_';
const COLA_PREFIJO = 'ktest_intentos_pendientes_';
const EXPIRACION_BORRADOR_MS = 24 * 60 * 60 * 1000;

export interface BorradorExamen {
  version: 1;
  userId: string;
  clave: ClaveExamen;
  modo: TestMode;
  sprintId: string | null;
  partes: ParteId[];
  parteIdx: number;
  enIntro: boolean;
  indice: number;
  respuestas: Record<string, Respuesta>;
  marcadas: Record<string, boolean>;
  segundosRestantes: number;
  inicioMs: number;
  guardadoEnMs: number;
}

export type PayloadIntento = Parameters<typeof apiSaveTestAttempt>[0];

export interface IntentoPendienteEnvio {
  idLocal: string;
  creadoEnMs: number;
  payload: PayloadIntento;
}

function claveBorrador(userId: string, clave: string): string {
  return `${BORRADOR_PREFIJO}${userId}_${clave}`;
}

function claveCola(userId: string): string {
  return `${COLA_PREFIJO}${userId}`;
}

export function guardarBorradorExamen(borrador: BorradorExamen): void {
  try {
    localStorage.setItem(claveBorrador(borrador.userId, borrador.clave), JSON.stringify(borrador));
  } catch {
    // Sin almacenamiento o cuota agotada: el examen sigue en memoria.
  }
}

export function limpiarBorradorExamen(userId: string | undefined, clave: string | null): void {
  if (!userId || !clave) return;
  try {
    localStorage.removeItem(claveBorrador(userId, clave));
  } catch {
    // Ignorar fallo de almacenamiento.
  }
}

export function leerBorradorExamen(userId: string | undefined, clave: string): BorradorExamen | null {
  if (!userId || !clave) return null;
  try {
    const raw = localStorage.getItem(claveBorrador(userId, clave));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BorradorExamen> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      parsed.userId !== userId ||
      parsed.clave !== clave ||
      !Array.isArray(parsed.partes) ||
      parsed.partes.length === 0 ||
      typeof parsed.parteIdx !== 'number' ||
      parsed.parteIdx < 0 ||
      parsed.parteIdx >= parsed.partes.length ||
      typeof parsed.segundosRestantes !== 'number' ||
      typeof parsed.guardadoEnMs !== 'number'
    ) {
      limpiarBorradorExamen(userId, clave);
      return null;
    }
    const expirado = Date.now() - parsed.guardadoEnMs > EXPIRACION_BORRADOR_MS;
    if (expirado || parsed.segundosRestantes <= 0) {
      limpiarBorradorExamen(userId, clave);
      return null;
    }
    return {
      version: 1,
      userId: parsed.userId,
      clave: parsed.clave,
      modo: parsed.modo === 'sprint_math' || parsed.modo === 'sprint_reading' ? parsed.modo : 'simulacro',
      sprintId: typeof parsed.sprintId === 'string' ? parsed.sprintId : null,
      partes: parsed.partes,
      parteIdx: parsed.parteIdx,
      enIntro: Boolean(parsed.enIntro),
      indice: typeof parsed.indice === 'number' && parsed.indice >= 0 ? parsed.indice : 0,
      respuestas: parsed.respuestas && typeof parsed.respuestas === 'object' ? parsed.respuestas : {},
      marcadas: parsed.marcadas && typeof parsed.marcadas === 'object' ? parsed.marcadas : {},
      segundosRestantes: parsed.segundosRestantes,
      inicioMs: typeof parsed.inicioMs === 'number' && parsed.inicioMs > 0 ? parsed.inicioMs : parsed.guardadoEnMs,
      guardadoEnMs: parsed.guardadoEnMs,
    };
  } catch {
    return null;
  }
}

export function leerIntentosPendientes(userId: string | undefined): IntentoPendienteEnvio[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(claveCola(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is IntentoPendienteEnvio =>
        Boolean(item) &&
        typeof item.idLocal === 'string' &&
        typeof item.creadoEnMs === 'number' &&
        Boolean(item.payload) &&
        typeof item.payload === 'object'
    );
  } catch {
    return [];
  }
}

export function encolarIntentoPendiente(
  userId: string,
  payload: PayloadIntento
): IntentoPendienteEnvio {
  const actual = leerIntentosPendientes(userId);
  const nuevo: IntentoPendienteEnvio = {
    idLocal: `pend-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    creadoEnMs: Date.now(),
    payload,
  };
  try {
    localStorage.setItem(claveCola(userId), JSON.stringify([...actual, nuevo]));
  } catch {
    // Sin almacenamiento disponible.
  }
  return nuevo;
}

export function eliminarIntentoPendiente(userId: string, idLocal: string): void {
  const restantes = leerIntentosPendientes(userId).filter((item) => item.idLocal !== idLocal);
  try {
    if (restantes.length === 0) {
      localStorage.removeItem(claveCola(userId));
    } else {
      localStorage.setItem(claveCola(userId), JSON.stringify(restantes));
    }
  } catch {
    // Ignorar fallo de almacenamiento.
  }
}

/** Quita de este dispositivo los borradores y envíos pendientes de un usuario que borró su cuenta. */
export function olvidarUsuario(userId: string): void {
  try {
    Object.keys(localStorage)
      .filter((k) => k === claveCola(userId) || k.startsWith(claveBorrador(userId, '')))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // Sin almacenamiento: no hay nada que borrar.
  }
}

