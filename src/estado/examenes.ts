import { SPRINTS_CATALOG } from '../data/sprintsCatalog';
import type { SprintConfig, TestMode } from '../types/exam';

/** Identifica un examen en la URL: `simulacro` o el id de un sprint. */
export type ClaveExamen = string;

export function claveDeExamen(modo: TestMode, sprint?: SprintConfig | null): ClaveExamen {
  if (sprint) return sprint.id;
  return 'simulacro';
}

/** Traduce la clave de la URL a modo + sprint; null si no existe. */
export function examenDeClave(clave: string): { modo: TestMode; sprint: SprintConfig | null } | null {
  if (clave === 'simulacro') return { modo: 'simulacro', sprint: null };
  const sprint = SPRINTS_CATALOG.find((s) => s.id === clave);
  return sprint ? { modo: sprint.mode, sprint } : null;
}

/** Título legible de un examen, para la pantalla de «Empezar examen». */
export function tituloDeExamen(clave: string): string {
  const def = examenDeClave(clave);
  if (!def) return 'Examen';
  if (def.sprint) return `Sprint ${def.sprint.code} · ${def.sprint.title}`;
  return 'Simulacro completo PAA';
}
