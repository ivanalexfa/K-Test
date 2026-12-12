import type { TestAttemptRecord, UserRecord } from '../../types/exam';
import { SPRINTS_CATALOG } from '../../data/sprintsCatalog';
import { esCorrecta, parteDe, preguntaDe } from '../../estado/banco';
import { NIVELES as ESCALA, contestadas, escalaArea, nivelDe, nombreNivelDeIntento } from '../../estado/puntaje';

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
  const simulacros = intentos.filter((a) => a.mode === 'simulacro' && contestadas(a.answers) > 0);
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
export const nivelDeIntento = (a: TestAttemptRecord) => ({ nombre: nombreNivelDeIntento(a) });

export interface DesgloseTema {
  clave: string;
  tema: string;
  area: string;
  respondidas: number;
  correctas: number;
  porcentaje: number;
}

const TEMA_POR_PREGUNTA = (() => {
  const mapa = new Map<string, { clave: string; tema: string; area: string }>();
  for (const s of SPRINTS_CATALOG) {
    const area = parteDe(s.parte).titulo;
    for (const qId of s.questionIds) {
      mapa.set(qId, { clave: s.id, tema: s.title, area });
    }
  }
  return mapa;
})();

/**
 * Agrupa las preguntas respondidas en los intentos del estudiante por bloque temático del catálogo
 * (y «Lectura: narrativa y ensayo» para los pasajes literarios exclusivos del simulacro).
 */
export function desglosarPorTema(intentos: TestAttemptRecord[]): DesgloseTema[] {
  const acumulado = new Map<string, { clave: string; tema: string; area: string; respondidas: number; correctas: number }>();

  for (const intento of intentos) {
    for (const [qId, respuesta] of Object.entries(intento.answers ?? {})) {
      if (!respuesta || !respuesta.trim()) continue;
      const pregunta = preguntaDe(qId);
      if (!pregunta) continue;

      const meta =
        TEMA_POR_PREGUNTA.get(qId) ??
        (pregunta.parte === 'lectura'
          ? { clave: 'lectura-literaria', tema: 'Lectura: narrativa y ensayo', area: 'Lectura' }
          : { clave: pregunta.parte, tema: parteDe(pregunta.parte).titulo, area: parteDe(pregunta.parte).titulo });

      const actual = acumulado.get(meta.clave) ?? { ...meta, respondidas: 0, correctas: 0 };
      actual.respondidas += 1;
      if (esCorrecta(pregunta, respuesta)) {
        actual.correctas += 1;
      }
      acumulado.set(meta.clave, actual);
    }
  }

  return Array.from(acumulado.values())
    .map((item) => ({
      ...item,
      porcentaje: item.respondidas > 0 ? Math.round((item.correctas / item.respondidas) * 100) : 0,
    }))
    .sort((a, b) => a.porcentaje - b.porcentaje || a.area.localeCompare(b.area, 'es'));
}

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
