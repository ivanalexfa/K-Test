import type { Origen } from './origen';

/**
 * Geometría de la transformación de contenedor: dónde está la pantalla en reposo y cómo se
 * ve cuando es solo una miniatura sobre la caja tocada. Todo con `transform` (escala uniforme
 * con origen arriba a la izquierda) y un `clip-path` que recorta la pantalla a la forma de la
 * caja, con las esquinas del botón enderezándose. Una sola variable `p` lo mueve todo:
 * 0 = sobre la caja tocada, 1 = pantalla completa en su sitio.
 */
export interface Geometria {
  /** Caja tocada y radio de sus esquinas. */
  origen: Origen;
  /** Dónde está la pantalla en reposo (coordenadas de la ventana). */
  reposo: { left: number; top: number };
  /** Tamaño de la pantalla. */
  ancho: number;
  alto: number;
  /** Escala con la que la pantalla cubre la caja tocada. */
  escala: number;
  /** Lo que se ve de la pantalla en la ventana, arriba (px locales ocultos) y de alto. */
  cortado: number;
  /** Tamaño local de la región de la pantalla que cabe en la caja tocada. */
  region: { ancho: number; alto: number };
}

export interface Estado {
  x: number;
  y: number;
  escala: number;
  recorte: string;
  /** Opacidad del contenido, de 0 a 1. */
  opacidad: number;
}

const mezclar = (a: number, b: number, p: number) => a + (b - a) * p;
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Mide la pantalla tal como está (sin contar su propio transform) frente a la caja tocada. */
export function medirGeometria(el: HTMLElement, origen: Origen): Geometria {
  const padre = el.offsetParent as HTMLElement | null;
  const caja = padre?.getBoundingClientRect();
  const left = (caja?.left ?? 0) + (padre?.clientLeft ?? 0) + el.offsetLeft;
  const top = (caja?.top ?? 0) + (padre?.clientTop ?? 0) + el.offsetTop;
  const ancho = Math.max(1, el.offsetWidth);
  const alto = Math.max(1, el.offsetHeight);
  const cortado = limitar(-top, 0, alto - 1);
  const visible = Math.max(1, Math.min(alto - cortado, window.innerHeight - Math.max(top, 0)));
  const { width, height } = origen.rect;
  const escala = Math.min(1, Math.max(width / ancho, height / visible));
  return {
    origen,
    reposo: { left, top },
    ancho,
    alto,
    escala,
    cortado,
    region: { ancho: Math.min(ancho, width / escala), alto: Math.min(visible, height / escala) },
  };
}

/**
 * El estado de la pantalla para el avance `p`. En `entrando` el contenido arranca algo atenuado;
 * al encogerse, además se apaga al llegar a la caja para no quedar tapando el botón.
 */
export function estadoDe(g: Geometria, p: number, entrando: boolean, contenido: number): Estado {
  const completo = p >= 1;
  const escala = mezclar(g.escala, 1, p);
  const oculto = g.cortado * (1 - p);
  const x = mezclar(g.origen.rect.left, g.reposo.left, p) - g.reposo.left;
  const y = mezclar(g.origen.rect.top, g.reposo.top, p) - g.reposo.top - escala * oculto;
  const derecha = g.ancho - mezclar(g.region.ancho, g.ancho, p);
  const abajo = g.alto - oculto - mezclar(g.region.alto, g.alto, p);
  const radio = Math.max(0, mezclar(g.origen.radio, 0, p)) / escala;
  const atenuado = mezclar(contenido, 1, limitar(p / 0.35, 0, 1));
  return {
    x: completo ? 0 : x,
    y: completo ? 0 : y,
    escala: completo ? 1 : escala,
    recorte: completo
      ? 'none'
      : `inset(${oculto}px ${Math.max(0, derecha)}px ${Math.max(0, abajo)}px 0px round ${radio}px)`,
    opacidad: completo ? 1 : entrando ? atenuado : atenuado * limitar(p / 0.15, 0, 1),
  };
}
