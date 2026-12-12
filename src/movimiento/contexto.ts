import { createContext, useContext } from 'react';
import { SIN_DIRECCION, type Direccion } from './direccion';
import type { ModoOrigen, Origen } from './origen';

/** Lo que las pantallas animadas necesitan saber del cambio de ruta en curso. */
export interface Movimiento extends Direccion {
  /** Quien usa «reducir movimiento»: solo fundido, sin desplazamiento. */
  reducir: boolean;
  /** «Atrás/Adelante» del navegador: no se reinicia el scroll. */
  pop: boolean;
  /** La pantalla se abre desde lo que se tocó (o vuelve hacia ello); sin x, sin deslizar. */
  origen: ModoOrigen | null;
  /** La caja tocada (con su radio) a la que se abre o se vuelve. */
  datosOrigen: Origen | null;
  /** Se llegó deslizando entre pestañas: la pantalla ya está en su sitio y no se vuelve a animar. */
  instantaneo?: boolean;
}

export const MOVIMIENTO_INICIAL: Movimiento = { ...SIN_DIRECCION, reducir: false, pop: false, origen: null, datosOrigen: null };

export const ContextoMovimiento = createContext<Movimiento>(MOVIMIENTO_INICIAL);

export function useMovimiento(): Movimiento {
  return useContext(ContextoMovimiento);
}
