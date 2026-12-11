import { createContext, useContext } from 'react';
import { SIN_DIRECCION, type Direccion } from './direccion';

/** Lo que las pantallas animadas necesitan saber del cambio de ruta en curso. */
export interface Movimiento extends Direccion {
  /** Quien usa «reducir movimiento»: solo fundido, sin desplazamiento. */
  reducir: boolean;
  /** «Atrás/Adelante» del navegador: no se reinicia el scroll. */
  pop: boolean;
}

export const MOVIMIENTO_INICIAL: Movimiento = { ...SIN_DIRECCION, reducir: false, pop: false };

export const ContextoMovimiento = createContext<Movimiento>(MOVIMIENTO_INICIAL);

export function useMovimiento(): Movimiento {
  return useContext(ContextoMovimiento);
}
