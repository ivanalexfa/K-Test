import type { TestAttemptRecord, UserRecord } from '../../types/exam';
import { NIVELES as ESCALA, escalaArea, nivelDe, puntajeDeIntento } from '../../estado/puntaje';

/**
 * Resumen de un estudiante a partir de sus intentos (lista de estudiantes y ficha). Su nivel es el
 * de su último simulacro; los sprints no cuentan para el progreso (ADR examen/0004).
 */
export interface ResumenEstudiante {
  estudiante: UserRecord;
  intentos: TestAttemptRecord[];
  /** Puntaje del último simulacro (400 a 1600), o null si no ha hecho ninguno. */
  puntaje: number | null;
  /** Escala de 200 a 800 de cada área en el último simulacro. */
  lectura: number | null;
  matematicas: number | null;
  mejorSimulacro: number | null;
  ultimo: string | null;
}

export function resumirEstudiante(estudiante: UserRecord, todos: TestAttemptRecord[]): ResumenEstudiante {
  const intentos = todos
    .filter((a) => a.userId === estudiante.id)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const simulacros = intentos.filter((a) => a.mode === 'simulacro');
  const s = simulacros[0];
  return {
    estudiante,
    intentos,
    puntaje: s ? s.scaledScore : null,
    lectura: s && s.readingTotal ? escalaArea(s.readingCorrect, s.readingTotal) : null,
    matematicas: s && s.mathTotal ? escalaArea(s.mathCorrect, s.mathTotal) : null,
    mejorSimulacro: simulacros.length ? Math.max(...simulacros.map((x) => x.scaledScore)) : null,
    ultimo: intentos[0]?.completedAt ?? null,
  };
}

/** Filtro por nivel de la PAA (Emergente … Competente), o los que aún no hacen el simulacro. */
export type Nivel = 'all' | 'emergente' | 'desarrollo' | 'satisfactorio' | 'competente' | 'sin';

export const NIVELES: { id: Nivel; texto: string }[] = [
  { id: 'all', texto: 'Todos los niveles' },
  ...ESCALA.map((n) => ({ id: n.id as Nivel, texto: `${n.nombre} (${n.desde} a ${n.hasta})` })),
  { id: 'sin', texto: 'Sin simulacro' },
];

export function enNivel(puntaje: number | null, nivel: Nivel): boolean {
  if (nivel === 'all') return true;
  if (puntaje === null) return nivel === 'sin';
  return nivelDe(puntaje).id === nivel;
}

/** Nivel de un intento (en un sprint, estimado del tema). */
export const nivelDeIntento = (a: TestAttemptRecord) => nivelDe(puntajeDeIntento(a).puntaje);

/** Iniciales para el cuadro del estudiante («Sofía Martínez» → «SM»). */
export const iniciales = (nombre: string) =>
  nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

/** «Dr. Roberto Méndez» → «Dr. Roberto»; «Ana López» → «Ana». */
export const saludo = (nombre: string) => {
  const partes = nombre.split(' ');
  return partes[0].endsWith('.') ? partes.slice(0, 2).join(' ') : partes[0];
};

export function tamanoArchivo(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Clase común de campos del docente: rectos, línea fina y foco azul. */
export const claseCampo =
  'w-full h-11 px-3.5 border-[0.8px] border-key-negro bg-key-blanco text-base text-key-tinta placeholder:text-key-texto-suave focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul';
