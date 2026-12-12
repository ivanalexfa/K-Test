import type { Origen } from './origen';

/**
 * Geometría de la ventana que se abre desde lo que se tocó. Una sola variable `p`
 * (0 = sobre la caja tocada, 1 = pantalla completa) lo mueve todo, en dos estilos:
 *
 * - `ios` (táctil o pantalla angosta): un marco redondeado (`clip-path`) cambia de la caja
 *   exacta del botón a la pantalla, cada borde por su lado; el contenido real solo escala
 *   de 0,86 a 1 y arranca tapado por una superficie con el aspecto del botón.
 * - `macos` (puntero fino y pantalla ancha): la pantalla entera escala desde el botón, como
 *   una ventana saliendo del Dock, con sombra solo durante el movimiento.
 */
export type Estilo = 'ios' | 'macos';

export function estiloActual(): Estilo {
  if (typeof window === 'undefined') return 'macos';
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768 ? 'ios' : 'macos';
}

export interface Geometria {
  origen: Origen;
  estilo: Estilo;
  /** Dónde está la pantalla en reposo (coordenadas de la ventana). */
  reposo: { left: number; top: number };
  ancho: number;
  alto: number;
  /** Lo que se ve de la pantalla en la ventana (coordenadas de la ventana). */
  marco: { left: number; top: number; right: number; bottom: number };
}

export interface Estado {
  x: number;
  y: number;
  escala: number;
  /** Origen del transform, en px locales. */
  origenX: number;
  origenY: number;
  recorte: string;
  opacidad: number;
  /** Opacidad de la superficie con el aspecto del botón (solo iOS). */
  superficie: number;
  /** Escala contraria a la de la pantalla, para que la etiqueta conserve su tamaño. */
  etiqueta: number;
  sombra: string;
  radio: string;
}

const mezclar = (a: number, b: number, p: number) => a + (b - a) * p;
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Mide la pantalla tal como está (sin contar su propio transform). */
export function medirGeometria(el: HTMLElement, origen: Origen, estilo: Estilo): Geometria {
  const padre = el.offsetParent as HTMLElement | null;
  const caja = padre?.getBoundingClientRect();
  const left = (caja?.left ?? 0) + (padre?.clientLeft ?? 0) + el.offsetLeft;
  const top = (caja?.top ?? 0) + (padre?.clientTop ?? 0) + el.offsetTop;
  const ancho = Math.max(1, el.offsetWidth);
  const alto = Math.max(1, el.offsetHeight);
  return {
    origen,
    estilo,
    reposo: { left, top },
    ancho,
    alto,
    marco: {
      left: Math.max(left, 0),
      top: Math.max(top, 0),
      right: Math.min(left + ancho, window.innerWidth),
      bottom: Math.min(top + alto, window.innerHeight),
    },
  };
}

const COMPLETO: Estado = {
  x: 0,
  y: 0,
  escala: 1,
  origenX: 0,
  origenY: 0,
  recorte: 'none',
  opacidad: 1,
  superficie: 0,
  etiqueta: 1,
  sombra: 'none',
  radio: '0px',
};

/** El estado de la pantalla para el avance `p`. */
export function estadoDe(g: Geometria, p: number): Estado {
  const { rect, radio } = g.origen;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const m = g.marco;
  if (g.estilo === 'macos') {
    if (p >= 1) return COMPLETO;
    const s = Math.max(0.05, mezclar(0.16, 1, p));
    const fcx = (m.left + m.right) / 2;
    const fcy = (m.top + m.bottom) / 2;
    return {
      ...COMPLETO,
      x: mezclar(cx - fcx, 0, p),
      y: mezclar(cy - fcy, 0, p),
      escala: s,
      origenX: fcx - g.reposo.left,
      origenY: fcy - g.reposo.top,
      opacidad: limitar(p / 0.4, 0, 1),
      sombra: `0px ${20 / s}px ${50 / s}px rgba(0, 0, 0, 0.35)`,
      radio: `${Math.max(0, 12 * (1 - p)) / s}px`,
    };
  }
  if (p >= 1) return COMPLETO;
  const s = mezclar(0.86, 1, p);
  // La página acompaña al marco: su centro va del botón al centro de la pantalla, así el marco
  // siempre enseña la parte central de la página y no un pedazo cualquiera.
  const fcx = (m.left + m.right) / 2;
  const fcy = (m.top + m.bottom) / 2;
  const tx = mezclar(cx, fcx, p) - fcx;
  const ty = mezclar(cy, fcy, p) - fcy;
  const ox = fcx - g.reposo.left;
  const oy = fcy - g.reposo.top;
  // El marco en la ventana va de la caja del botón a la pantalla; aquí se pasa a coordenadas locales.
  const izq = ox + (mezclar(rect.left, m.left, p) - fcx - tx) / s;
  const arr = oy + (mezclar(rect.top, m.top, p) - fcy - ty) / s;
  const der = ox + (mezclar(rect.left + rect.width, m.right, p) - fcx - tx) / s;
  const aba = oy + (mezclar(rect.top + rect.height, m.bottom, p) - fcy - ty) / s;
  const r = Math.max(0, mezclar(radio, 0, p)) / s;
  return {
    ...COMPLETO,
    x: tx,
    y: ty,
    escala: s,
    origenX: ox,
    origenY: oy,
    recorte: `inset(${Math.max(0, arr)}px ${Math.max(0, g.ancho - der)}px ${Math.max(0, g.alto - aba)}px ${Math.max(0, izq)}px round ${r}px)`,
    superficie: 1 - limitar(p / 0.35, 0, 1),
    etiqueta: 1 / s,
  };
}

/** Profundidad de la pantalla de debajo mientras la ventana está al avance `ap`. */
export function profundidadDe(estilo: Estilo, ap: number): { escala: number; velo: number } {
  const a = limitar(ap, 0, 1);
  return estilo === 'ios' ? { escala: 1 - 0.06 * a, velo: 0.15 * a } : { escala: 1, velo: 0.1 * a };
}
