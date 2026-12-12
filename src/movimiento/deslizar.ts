import { motionValue } from 'motion/react';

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

/** Ruta a la que se acaba de llegar deslizando: su entrada no se anima (la pantalla ya llegó). */
let rutaDeslizada: string | null = null;
export function marcarRutaDeslizada(ruta: string | null): void {
  rutaDeslizada = ruta;
}
export function esRutaDeslizada(ruta: string): boolean {
  return rutaDeslizada === ruta;
}

/** Distancia horizontal entre los centros de la pestaña activa y la de ruta `ruta`, en el menú visible. */
export function distanciaEntrePestanas(rutaVecina: string): number {
  const enlaces = [...document.querySelectorAll<HTMLAnchorElement>('header nav a')].filter(
    (a) => a.offsetParent !== null,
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
