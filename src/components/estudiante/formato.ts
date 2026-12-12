import type { SectionType } from '../../types/exam';

/** Nombre de cada materia de la PAA tal como se muestra en la interfaz. */
export const MATERIA: Record<SectionType, string> = {
  reading: 'Lectura y Redacción',
  math: 'Matemáticas',
};

/** Fecha corta para el historial: «10 nov 2026». */
export const formatoFecha = new Intl.DateTimeFormat('es-SV', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** Fecha y hora del resultado: «10 nov 2026, 3:45 p. m.». */
export const formatoFechaHora = new Intl.DateTimeFormat('es-SV', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Tiempo de un intento: «12 min 05 s» o «45 s». */
export function duracion(segundos: number): string {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return m ? `${m} min ${s.toString().padStart(2, '0')} s` : `${s} s`;
}

/** Día y mes sin año, para los ejes de una gráfica: «10 nov». */
export const formatoDiaMes = new Intl.DateTimeFormat('es-SV', { day: 'numeric', month: 'short' });
