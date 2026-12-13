import type { TestAttemptRecord } from '../types/exam';
import { NIVELES, contestadas, nivelDe, siguienteNivel, type Nivel } from './puntaje';

/**
 * Cálculos del perfil del estudiante (ADR estudiante/0002). Solo cuentan los simulacros con al
 * menos una respuesta: los sprints dan un estimado del tema, no un puntaje de la escala (ADR examen/0004).
 */

export interface ResumenPerfil {
  /** Simulacros con respuestas, del más antiguo al más reciente. */
  simulacros: TestAttemptRecord[];
  /** Mayor puntaje entre los simulacros, o null sin simulacros. */
  maximo: number | null;
  /** Puntaje del simulacro más reciente, o null. */
  ultimo: number | null;
  /** Nivel del último simulacro (donde estás hoy). */
  nivelActual: Nivel | null;
  /** Nivel del mayor puntaje (el más alto que alcanzaste). */
  nivelMaximo: Nivel | null;
  /** Todas las pruebas hechas: simulacros y sprints. */
  pruebas: number;
}

export function simulacrosContestados(intentos: TestAttemptRecord[]): TestAttemptRecord[] {
  return intentos
    .filter((a) => a.mode === 'simulacro' && contestadas(a.answers) > 0)
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
}

export function resumenPerfil(intentos: TestAttemptRecord[]): ResumenPerfil {
  const simulacros = simulacrosContestados(intentos);
  const puntajes = simulacros.map((a) => a.scaledScore);
  const maximo = puntajes.length ? Math.max(...puntajes) : null;
  const ultimo = puntajes.length ? puntajes[puntajes.length - 1] : null;
  return {
    simulacros,
    maximo,
    ultimo,
    nivelActual: ultimo === null ? null : nivelDe(ultimo),
    nivelMaximo: maximo === null ? null : nivelDe(maximo),
    pruebas: intentos.length,
  };
}

/** Posición (0 a 3) del nivel en la ruta, o null sin nivel. */
export function indiceNivel(nivel: Nivel | null): number | null {
  return nivel ? NIVELES.findIndex((n) => n.id === nivel.id) : null;
}

/** Cuántos puntos faltan para el siguiente nivel, y cuál es; null si no hay puntaje o ya llegó a la meta. */
export function faltanParaSiguiente(ultimo: number | null): { faltan: number; nivel: Nivel } | null {
  if (ultimo === null) return null;
  return siguienteNivel(ultimo);
}

/** Texto bajo la ruta de niveles. */
export function textoRuta(ultimo: number | null): string {
  if (ultimo === null) return 'Haz un simulacro para ver tu nivel.';
  const falta = faltanParaSiguiente(ultimo);
  if (!falta) return 'Llegaste a la meta: Competente.';
  return `Te faltan ${falta.faltan} ${falta.faltan === 1 ? 'punto' : 'puntos'} para ${falta.nivel.nombre}.`;
}

/** Línea bajo el nombre: «Satisfactorio · 1180 puntos» o «Aún sin nivel». */
export function lineaNivel(resumen: ResumenPerfil): string {
  if (!resumen.nivelActual || resumen.ultimo === null) return 'Aún sin nivel';
  return `${resumen.nivelActual.nombre} · ${resumen.ultimo} puntos`;
}
