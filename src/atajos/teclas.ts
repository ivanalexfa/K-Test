/**
 * Atajos de teclado en computadora (DESIGN §9, Decisión K-test). Un solo lugar decide qué tecla
 * significa qué; quien la escucha (el examen, el panel «?») solo actúa sobre la acción.
 */
export type AccionTecla =
  | { tipo: 'responder'; letra: 'A' | 'B' | 'C' | 'D' }
  | { tipo: 'siguiente' }
  | { tipo: 'anterior' }
  | { tipo: 'marcar' }
  | { tipo: 'entregar' }
  | { tipo: 'ayuda' };

export interface EventoTecla {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat?: boolean;
}

const LETRAS: Record<string, 'A' | 'B' | 'C' | 'D'> = {
  a: 'A',
  b: 'B',
  c: 'C',
  d: 'D',
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'D',
};

/** Traduce una tecla a su acción, o `null` si no es un atajo. */
export function interpretarTecla(e: EventoTecla): AccionTecla | null {
  if (e.altKey) return null;
  if (e.ctrlKey || e.metaKey) {
    return e.key === 'Enter' && !e.repeat ? { tipo: 'entregar' } : null;
  }
  if (e.key === '?') return { tipo: 'ayuda' };
  const letra = LETRAS[e.key.toLowerCase()];
  if (letra) return { tipo: 'responder', letra };
  if (e.key === 'ArrowRight') return { tipo: 'siguiente' };
  if (e.key === 'ArrowLeft') return { tipo: 'anterior' };
  if (e.key.toLowerCase() === 'r' && !e.repeat) return { tipo: 'marcar' };
  return null;
}

/** ¿El foco está en un campo donde se escribe? Ahí los atajos no se activan. */
export function escribiendoEn(destino: EventTarget | null): boolean {
  return destino instanceof HTMLElement && Boolean(destino.closest('input, textarea, select, [contenteditable="true"]'));
}
