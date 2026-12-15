import datos from '../data/simulacroPaa.json';
import { SPRINTS_CATALOG } from '../data/sprintsCatalog';
import type {
  GrupoPaa,
  ParteId,
  PartePaa,
  PreguntaPaa,
  SimulacroPaa,
  SprintConfig,
  TestAttemptRecord,
  TestMode,
} from '../types/exam';

/**
 * Banco del simulacro. Lectura y Redacción: las pruebas de Key con su retroalimentación
 * (`scripts/importar-simulacro-key.mjs`, ADR examen/0006). Matemáticas: la Prueba de práctica de la
 * PAA (`scripts/importar-simulacro.mjs`, ADR examen/0003).
 */
export const simulacro = datos as unknown as SimulacroPaa;

const grupos = new Map<string, GrupoPaa>();
simulacro.partes.forEach((p) => p.grupos.forEach((g) => grupos.set(g.id, g)));

export const ORDEN_PARTES: ParteId[] = ['lectura', 'redaccion', 'matematicas'];

export function parteDe(id: ParteId): PartePaa {
  const parte = simulacro.partes.find((p) => p.id === id);
  if (!parte) throw new Error(`No existe la parte ${id}`);
  return parte;
}

export function grupoDe(id: string): GrupoPaa | undefined {
  return grupos.get(id);
}

export function preguntaDe(id: string): PreguntaPaa | undefined {
  return simulacro.preguntas[id];
}

/** Preguntas de una parte en el orden del folleto. */
export function preguntasDeParte(id: ParteId): PreguntaPaa[] {
  return parteDe(id).grupos.flatMap((g) => g.preguntas.map((pid) => simulacro.preguntas[pid]));
}

/** Preguntas de todo el examen (todas las partes), para calificar. */
export function preguntasDelExamen(modo: TestMode, sprint: SprintConfig | null): PreguntaPaa[] {
  if (sprint) return sprint.questionIds.map((id) => preguntaDe(id)).filter((q): q is PreguntaPaa => Boolean(q));
  return modo === 'simulacro' ? ORDEN_PARTES.flatMap((p) => preguntasDeParte(p)) : [];
}

/** Minutos que da la PAA por pregunta en cada parte (Lectura 50/45, Redacción 30/25, Matemáticas 60/55). */
export function minutosPorPregunta(id: ParteId): number {
  const p = parteDe(id);
  return p.minutos / p.ejercicios;
}

/** Normaliza una respuesta abierta: sin espacios, coma decimal como punto. */
function normalizar(texto: string): string {
  return texto.trim().replace(/\s+/g, '').replace(',', '.');
}

/** Valor numérico de «7/12», «.111» o «2.5» según reglas de hoja óptica PAA (4 casillas positivas); null si no es válido. */
function valor(texto: string): number | null {
  const t = normalizar(texto);
  if (!t || t.length > 4 || t.startsWith('/') || t.startsWith('-')) return null;
  if (!/^[0-9./]+$/.test(t)) return null;
  const fraccion = t.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (fraccion) {
    const d = Number(fraccion[2]);
    return d === 0 ? null : Number(fraccion[1]) / d;
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

/**
 * ¿Es correcta la respuesta? En opción múltiple, la letra. En respuesta abierta, cualquiera de las
 * aceptadas o un número equivalente (1/9 y .111 valen igual, como en la hoja de respuestas).
 */
export function esCorrecta(pregunta: PreguntaPaa, respuesta: string | undefined): boolean {
  if (!respuesta) return false;
  if (pregunta.tipo === 'opcion') return respuesta === pregunta.clave;
  const aceptadas = pregunta.aceptadas?.length ? pregunta.aceptadas : [pregunta.clave];
  const r = normalizar(respuesta);
  if (aceptadas.some((a) => normalizar(a) === r)) return true;
  const v = valor(respuesta);
  return v !== null && aceptadas.some((a) => {
    const va = valor(a);
    return va !== null && Math.abs(va - v) < 0.001;
  });
}

/** ¿El texto tiene forma de respuesta abierta válida? (números, punto decimal o fracción). */
export function respuestaAbiertaValida(texto: string): boolean {
  return valor(texto) !== null;
}

/**
 * Preguntas de un intento guardado: el simulacro completo, o las de su sprint (se reconoce por el
 * código en el título, «Sprint M-01: …»). Null si el intento es de la versión anterior del banco.
 */
export function preguntasDeIntento(intento: TestAttemptRecord): PreguntaPaa[] | null {
  // Un intento de una versión anterior tiene respuestas con ids que el banco ya no tiene: las de la
  // Prueba de práctica en Lectura y Redacción (lectura-12) o las del banco de ejemplo (ADR examen/0006).
  const ids = Object.keys(intento.answers ?? {});
  if (ids.some((id) => !simulacro.preguntas[id])) return null;
  if (intento.mode === 'simulacro') return preguntasDelExamen('simulacro', null);
  const codigo = intento.modeTitle.match(/^Sprint ([A-Z]-\d{2}):/)?.[1];
  const sprint = SPRINTS_CATALOG.find((s) => s.code === codigo);
  if (!sprint) return null;
  // Un sprint anterior con el mismo código (R-01 era «Segmentos I y II») tampoco es este.
  return ids.every((id) => sprint.questionIds.includes(id)) ? preguntasDelExamen(intento.mode, sprint) : null;
}
