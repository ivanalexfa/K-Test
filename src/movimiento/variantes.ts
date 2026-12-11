import type { Variants } from 'motion/react';
import { desplazamientos } from './direccion';
import type { Movimiento } from './contexto';
import { TRANSICION_ENTRADA, TRANSICION_REDUCIDA, TRANSICION_SALIDA } from './transiciones';

/** Cuánto se desplaza, o 0 con «reducir movimiento» (queda solo la opacidad). */
function origen(m: Movimiento, cual: 'entra' | 'sale'): number {
  return m.reducir ? 0 : desplazamientos(m)[cual];
}

/**
 * Variantes de una pantalla que entra y sale. La salida va primero y la entrada espera
 * a que termine, como en la skill de transiciones (`--duration-exit` antes de `--duration-enter`).
 */
export const variantesPantalla: Variants = {
  entrar: (m: Movimiento) => ({ opacity: 0, x: origen(m, 'entra') }),
  visible: (m: Movimiento) => ({
    opacity: 1,
    x: 0,
    transition: m.reducir ? TRANSICION_REDUCIDA : TRANSICION_ENTRADA,
  }),
  salir: (m: Movimiento) => ({
    opacity: 0,
    x: origen(m, 'sale'),
    transition: m.reducir ? TRANSICION_REDUCIDA : TRANSICION_SALIDA,
  }),
};
