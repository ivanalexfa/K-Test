import { MENU_DOCENTE, MENU_ESTUDIANTE, rutas } from '../rutas';

/**
 * Qué tipo de transición lleva un cambio de pantalla:
 * - lateral: entre pestañas hermanas; la pantalla se desliza hacia el lado de la pestaña nueva.
 * - adentro: se baja en la jerarquía (lista → detalle, inicio → examen); la nueva entra por la derecha.
 * - afuera: se sube o se vuelve (también «Atrás» del navegador); es el espejo de «adentro».
 * - fundido: mismo nivel sin relación de espacio; solo opacidad.
 */
export type TipoTransicion = 'lateral' | 'adentro' | 'afuera' | 'fundido';

export interface Direccion {
  tipo: TipoTransicion;
  /** Solo en «lateral»: 1 si la pestaña nueva está a la derecha, -1 si está a la izquierda. */
  lado: 1 | -1;
}

export const SIN_DIRECCION: Direccion = { tipo: 'fundido', lado: 1 };

/** Pestañas de cada portal, en el orden del menú del encabezado. */
const GRUPOS_DE_PESTANAS: readonly (readonly string[])[] = [
  MENU_ESTUDIANTE.map((m) => m.ruta),
  MENU_DOCENTE.map((m) => m.ruta),
];

function normalizar(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/** Grupo (portal) y posición de una pestaña, o null si la ruta no es una pestaña. */
function pestana(pathname: string): { grupo: number; posicion: number } | null {
  const ruta = normalizar(pathname);
  for (let grupo = 0; grupo < GRUPOS_DE_PESTANAS.length; grupo += 1) {
    const posicion = GRUPOS_DE_PESTANAS[grupo].indexOf(ruta);
    if (posicion >= 0) return { grupo, posicion };
  }
  return null;
}

/**
 * Profundidad de una ruta en la jerarquía:
 * 0 landing · 1 entrar y 404 · 2 portales (inicio y pestañas) · 3 detalle (examen, resultado, ficha, formulario).
 */
export function profundidad(pathname: string): number {
  const ruta = normalizar(pathname);
  if (ruta === rutas.inicio) return 0;
  if (ruta === rutas.entrar) return 1;
  if (pestana(ruta)) return 2;
  if (
    ruta.startsWith('/examen/') ||
    ruta.startsWith('/resultados/') ||
    ruta.startsWith('/docente/estudiantes/') ||
    ruta.startsWith('/docente/material/')
  ) {
    return 3;
  }
  return 1;
}

/** Calcula el tipo de transición entre dos rutas. `esPop` es «Atrás/Adelante» del navegador. */
export function calcularDireccion(desde: string, hasta: string, esPop: boolean): Direccion {
  const a = pestana(desde);
  const b = pestana(hasta);
  if (a && b && a.grupo === b.grupo && a.posicion !== b.posicion) {
    return { tipo: 'lateral', lado: b.posicion > a.posicion ? 1 : -1 };
  }
  const antes = profundidad(desde);
  const despues = profundidad(hasta);
  if (despues > antes) return { tipo: 'adentro', lado: 1 };
  if (despues < antes) return { tipo: 'afuera', lado: -1 };
  if (esPop) return { tipo: 'afuera', lado: -1 };
  return SIN_DIRECCION;
}

/** Distancias en px del desplazamiento: la entrada llega de más lejos que lo que la salida se aparta. */
const LATERAL = 48;
const ENTRA = 40;
const SALE = 24;

/** Dónde empieza la pantalla que entra y a dónde se va la que sale (eje x, en px). */
export function desplazamientos(d: Direccion): { entra: number; sale: number } {
  switch (d.tipo) {
    case 'lateral':
      return { entra: LATERAL * d.lado, sale: -LATERAL * d.lado };
    case 'adentro':
      return { entra: ENTRA, sale: -SALE };
    case 'afuera':
      return { entra: -SALE, sale: ENTRA };
    default:
      return { entra: 0, sale: 0 };
  }
}

/** Zona de la app a la que pertenece una ruta: solo al cambiar de zona se anima todo el marco. */
export function claveDeZona(pathname: string): string {
  const ruta = normalizar(pathname);
  if (ruta === rutas.inicio) return 'landing';
  if (ruta === rutas.entrar) return 'entrar';
  if (ruta === rutas.estudiante || ruta.startsWith(`${rutas.estudiante}/`)) return 'estudiante';
  if (ruta === rutas.docente || ruta.startsWith(`${rutas.docente}/`)) return 'docente';
  if (ruta.startsWith('/examen/')) return 'examen';
  if (ruta.startsWith('/resultados/')) return 'resultados';
  return 'no-encontrada';
}
