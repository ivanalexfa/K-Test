import type { Variants } from 'motion/react';
import { desplazamientos } from './direccion';
import type { Movimiento } from './contexto';
import {
  EASE_KEY_SALIDA,
  ORIGEN,
  TRANSICION_ENTRADA,
  TRANSICION_REDUCIDA,
  TRANSICION_SALIDA,
} from './transiciones';

/** Cuánto se desplaza, o 0 con «reducir movimiento» (queda solo la opacidad). */
function origen(m: Movimiento, cual: 'entra' | 'sale'): number {
  return m.reducir ? 0 : desplazamientos(m)[cual];
}

/**
 * Variantes de una pantalla que entra y sale. La salida va primero y la entrada espera
 * a que termine, como en la skill de transiciones (`--duration-exit` antes de `--duration-enter`).
 */
export const variantesPantalla: Variants = {
  entrar: (m: Movimiento) => {
    if (m.instantaneo) return {};
    // Al abrir desde un origen, la propia pantalla se anima aparte (PantallaAnimada).
    if (m.origen === 'desde-origen') return {};
    return { opacity: 0, x: m.origen ? 0 : origen(m, 'entra') };
  },
  visible: (m: Movimiento) => {
    if (m.instantaneo) return { opacity: 1, x: 0, transition: { duration: 0 } };
    if (m.origen === 'desde-origen') return {};
    if (m.origen === 'hacia-origen') {
      // Aparece debajo de la pantalla que se encoge.
      return { opacity: 1, x: 0, transition: { opacity: { duration: ORIGEN.aparece, ease: 'easeOut' } } };
    }
    return { opacity: 1, x: 0, transition: m.reducir ? TRANSICION_REDUCIDA : TRANSICION_ENTRADA };
  },
  salir: (m: Movimiento) => {
    if (m.instantaneo) return { opacity: 0, x: 0, transition: { duration: 0 } };
    if (m.origen === 'desde-origen') {
      // Se queda quieta debajo mientras la nueva crece, apenas atenuada.
      return { opacity: ORIGEN.atenuada, x: 0, transition: { opacity: { duration: ORIGEN.mover, ease: EASE_KEY_SALIDA } } };
    }
    // Al volver hacia el origen, la pantalla que sale se encoge sola (PantallaAnimada).
    if (m.origen === 'hacia-origen') return {};
    return {
      opacity: 0,
      x: origen(m, 'sale'),
      transition: m.reducir ? TRANSICION_REDUCIDA : TRANSICION_SALIDA,
    };
  },
};
