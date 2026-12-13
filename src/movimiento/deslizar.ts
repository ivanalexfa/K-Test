import { motionValue } from 'motion/react';
import { MENU_DOCENTE, MENU_ESTUDIANTE, rutas } from '../rutas';

/**
 * Piezas sueltas del gesto de deslizar entre pestañas (DeslizarPestanas.tsx). Viven aparte para
 * que el encabezado, el contenido y las pruebas compartan lo mismo sin importar el componente.
 */

/** Cuánto se mueve el dedo antes de decidir si el gesto es horizontal o vertical. */
export const UMBRAL_PX = 10;
/** Fracción del ancho a partir de la cual, al soltar, se cambia de pestaña. */
export const FRACCION_CAMBIO = 0.4;
/** Velocidad (px/s) a partir de la cual un gesto rápido cambia de pestaña aunque sea corto. */
export const VELOCIDAD_CAMBIO = 500;
/** Cuánto sigue el dedo la pantalla cuando no hay pestaña de ese lado (banda elástica). */
export const ELASTICIDAD = 0.2;

/**
 * El fondo azul de la pestaña activa del encabezado se mueve (en px) hacia la pestaña vecina
 * mientras el dedo arrastra. Al cambiar de ruta vuelve a 0 mientras el fondo compartido
 * (`layoutId`) viaja a la pestaña nueva, así que la suma de los dos no salta.
 */
export const fondoPestanaDeslizado = motionValue(0);

/** ¿Soltar aquí cambia de pestaña? `desplazamiento` y `velocidad` llevan signo (px y px/s). */
export function decidirCambio(desplazamiento: number, ancho: number, velocidad: number): boolean {
  if (ancho <= 0) return false;
  if (Math.abs(desplazamiento) > ancho * FRACCION_CAMBIO) return true;
  return (
    Math.abs(velocidad) > VELOCIDAD_CAMBIO &&
    Math.abs(desplazamiento) > UMBRAL_PX &&
    Math.sign(velocidad) === Math.sign(desplazamiento)
  );
}

/** Desplazamiento que se pinta: libre si hay pestaña de ese lado, con banda elástica si no. */
export function aplicarElasticidad(bruto: number, ancho: number, hayVecino: boolean): number {
  if (!hayVecino) return bruto * ELASTICIDAD;
  return Math.max(-ancho, Math.min(ancho, bruto));
}

/** Ruta a la que se acaba de llegar deslizando (`'*'` si fue «atrás» y no se sabe a cuál): su entrada no se anima (la pantalla ya llegó). */
let rutaDeslizada: string | null = null;
export function marcarRutaDeslizada(ruta: string | null): void {
  rutaDeslizada = ruta;
}
export function esRutaDeslizada(ruta: string): boolean {
  return rutaDeslizada !== null && (rutaDeslizada === '*' || rutaDeslizada === ruta);
}

/** Distancia horizontal entre los centros de la pestaña activa y la de ruta `ruta`, en el menú visible. */
export function distanciaEntrePestanas(rutaVecina: string): number {
  const enlaces = [...document.querySelectorAll<HTMLAnchorElement>('header nav a')].filter(
    (a) => a.getClientRects().length > 0,
  );
  const activa = enlaces.find((a) => a.getAttribute('aria-current') === 'page');
  const vecina = enlaces.find((a) => a.getAttribute('href') === rutaVecina);
  if (!activa || !vecina) return 0;
  const a = activa.getBoundingClientRect();
  const v = vecina.getBoundingClientRect();
  return v.left + v.width / 2 - (a.left + a.width / 2);
}

/** Velocidad en px/s a partir de las últimas muestras (ventana de ~100 ms). */
export function velocidadDe(muestras: readonly { t: number; x: number }[]): number {
  if (muestras.length < 2) return 0;
  const ultima = muestras[muestras.length - 1];
  const primera = muestras.find((s) => ultima.t - s.t <= 100) ?? muestras[0];
  const dt = ultima.t - primera.t;
  return dt > 0 ? ((ultima.x - primera.x) / dt) * 1000 : 0;
}

/** Ancho de la franja del borde izquierdo donde empieza el gesto de «atrás» (y que no usa deslizar entre pestañas). */
export const BORDE_ATRAS_PX = 20;

/**
 * A qué pantalla lleva «atrás» cuando no hay historial dentro de la app, o `null` si no hay a
 * dónde volver (la pestaña de inicio de cada portal: ahí el gesto no hace nada).
 */
export function rutaPadre(pathname: string): string | null {
  const ruta = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  for (const menu of [MENU_ESTUDIANTE, MENU_DOCENTE]) {
    const i = menu.findIndex((p) => p.ruta === ruta);
    if (i === 0) return null;
    if (i > 0) return menu[0].ruta;
  }
  if (ruta.startsWith('/docente/material/')) return rutas.materialDocente;
  if (ruta.startsWith('/docente/estudiantes/')) return rutas.docente;
  if (ruta.startsWith('/docente')) return rutas.docente;
  if (ruta.startsWith('/inicio')) return rutas.estudiante;
  return null;
}
