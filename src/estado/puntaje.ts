import type { TestAttemptRecord } from '../types/exam';

/**
 * Puntaje y niveles de la PAA con enfoque por competencias (ADR examen/0004).
 *
 * - Cada área (Lectura y Redacción; Matemáticas) va de 200 a 800 y el total de 400 a 1600.
 * - La conversión de aciertos a la escala es lineal: no es la tabla oficial, porque el College Board
 *   ajusta cada versión con una equiparación estadística que no es pública. Por eso se avisa que el
 *   puntaje no es oficial (ADR general/0014), sin llamarlo «estimado».
 * - Los sprints no cuentan para el progreso; su nivel es un estimado del tema (su puntaje de área × 2).
 */

export interface Nivel {
  id: 'emergente' | 'desarrollo' | 'satisfactorio' | 'competente';
  nombre: string;
  desde: number;
  hasta: number;
}

export const NIVELES: Nivel[] = [
  { id: 'emergente', nombre: 'Emergente', desde: 400, hasta: 799 },
  { id: 'desarrollo', nombre: 'En desarrollo', desde: 800, hasta: 1099 },
  { id: 'satisfactorio', nombre: 'Satisfactorio', desde: 1100, hasta: 1299 },
  { id: 'competente', nombre: 'Competente', desde: 1300, hasta: 1600 },
];

export const PUNTAJE_MINIMO = 400;
export const PUNTAJE_MAXIMO = 1600;

/** Aciertos de un área → escala de 200 a 800. */
export function escalaArea(correctas: number, total: number): number {
  if (total <= 0) return 200;
  return Math.round(200 + (correctas / total) * 600);
}

export function nivelDe(puntaje: number): Nivel {
  return NIVELES.find((n) => puntaje <= n.hasta) ?? NIVELES[NIVELES.length - 1];
}

/** El nivel siguiente y cuántos puntos faltan; null si ya está en Competente. */
export function siguienteNivel(puntaje: number): { nivel: Nivel; faltan: number } | null {
  const actual = nivelDe(puntaje);
  const i = NIVELES.indexOf(actual);
  if (i === NIVELES.length - 1) return null;
  const nivel = NIVELES[i + 1];
  return { nivel, faltan: nivel.desde - puntaje };
}

/** Puntaje de un intento en la escala de 400 a 1600: real en el simulacro, estimado en un sprint. */
export function puntajeDeIntento(intento: TestAttemptRecord): { puntaje: number; estimado: boolean } {
  if (intento.mode === 'simulacro') return { puntaje: intento.scaledScore, estimado: false };
  return { puntaje: Math.min(PUNTAJE_MAXIMO, intento.scaledScore * 2), estimado: true };
}

/** Respuestas contestadas de un intento (las vacías no cuentan). */
export const contestadas = (respuestas: Record<string, string> | undefined): number =>
  Object.values(respuestas ?? {}).filter((r) => r !== undefined && r !== null && String(r).trim() !== '').length;

/** Un intento sin ninguna respuesta no da nivel: se muestra «Aún sin nivel». */
export const NIVEL_NINGUNO = 'Aún sin nivel';

/** Nombre del nivel de un intento, o «Aún sin nivel» si no contestó nada. */
export function nombreNivelDeIntento(intento: TestAttemptRecord): string {
  if (contestadas(intento.answers) === 0) return NIVEL_NINGUNO;
  return nivelDe(puntajeDeIntento(intento).puntaje).nombre;
}

/** El simulacro más reciente con al menos una respuesta: es el que marca el progreso. */
export function ultimoSimulacro(intentos: TestAttemptRecord[]): TestAttemptRecord | null {
  return (
    [...intentos]
      .filter((a) => a.mode === 'simulacro' && contestadas(a.answers) > 0)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0] ?? null
  );
}

/** «Te faltan 60 puntos para Satisfactorio» o «Llegaste al nivel más alto». */
export function textoMeta(puntaje: number): string {
  const s = siguienteNivel(puntaje);
  return s ? `Te faltan ${s.faltan} puntos para ${s.nivel.nombre}.` : 'Llegaste al nivel más alto: Competente.';
}
