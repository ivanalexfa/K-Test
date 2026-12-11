import type { Transition } from 'motion/react';

/**
 * Tiempos y curvas de las transiciones entre pantallas. Vienen de la skill
 * `vercel-react-view-transitions` (salida 150 ms, entrada 210 ms, movimiento 400 ms),
 * traducidos a Motion, con la curva de Key. DESIGN §9.
 */
export const DURACION = {
  salida: 0.15,
  entrada: 0.21,
  mover: 0.4,
} as const;

/** `--ease-key` de index.css (hover con leve rebote). Si cambia allá, cambia aquí. */
export const EASE_KEY = [0.175, 0.885, 0.32, 1.275] as const;

/** `--ease-key-salida` de index.css (sin rebote). */
export const EASE_KEY_SALIDA = [0.22, 1, 0.36, 1] as const;

/** Salida: corta y que acelera, para que la pantalla vieja no estorbe. */
export const TRANSICION_SALIDA: Transition = {
  duration: DURACION.salida,
  ease: 'easeIn',
};

/** Entrada: espera a que termine la salida; el fundido va más corto que el desplazamiento. */
export const TRANSICION_ENTRADA: Transition = {
  opacity: { duration: DURACION.entrada, ease: 'easeOut', delay: DURACION.salida },
  x: { duration: DURACION.mover, ease: EASE_KEY },
};

/** Elemento compartido o que se mueve de lugar: los ~400 ms con la curva de Key. */
export const TRANSICION_MOVER: Transition = {
  duration: DURACION.mover,
  ease: EASE_KEY,
};

/** Alternativa con resorte para animaciones de layout (`layout`, `layoutId`). */
export const RESORTE_LAYOUT: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 34,
  mass: 1,
};

/** Con «reducir movimiento»: solo un fundido corto, sin desplazamiento ni escala. */
export const TRANSICION_REDUCIDA: Transition = {
  duration: DURACION.salida,
  ease: 'linear',
};

/**
 * Transformación de contenedor (abrir desde lo que se tocó y volver hacia ello). La pantalla
 * real crece o se encoge con `RESORTE_LAYOUT` (el rebote de Key); la de atrás solo se atenúa.
 */
export const ORIGEN = {
  /** Lo que tarda en atenuarse la pantalla de la que se sale al abrir. */
  mover: 0.44,
  /** La pantalla de la que se sale se atenúa un poco al abrir. */
  atenuada: 0.7,
  /** Al volver, la pantalla de debajo aparece mientras la otra se encoge. */
  aparece: 0.28,
  /** Opacidad con la que arranca el contenido de la pantalla que crece. */
  contenido: 0.6,
} as const;
