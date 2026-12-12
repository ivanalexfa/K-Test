import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import { RESORTE_LAYOUT } from './transiciones';

/**
 * El fondo de la opción activa de un control segmentado (filtros, «Texto · Pregunta», «Editar ·
 * Vista previa»): un solo elemento con `layoutId` que se desliza de una opción a otra con el
 * resorte de Key. El botón que lo recibe va `relative isolate` y con fondo propio: este fondo
 * queda detrás del texto (z -10). `id` debe ser único en la pantalla.
 */
export const FondoActivo: React.FC<{ id: string; className?: string }> = ({ id, className = 'bg-key-azul' }) => {
  const reducir = useReducedMotion();
  return (
    <m.span
      layoutId={id}
      data-indicador={id}
      aria-hidden="true"
      transition={reducir ? { duration: 0.15, ease: 'linear' } : RESORTE_LAYOUT}
      className={`pointer-events-none absolute inset-0 -z-10 ${className}`}
    />
  );
};
