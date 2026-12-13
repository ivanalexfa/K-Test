import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import { RESORTE_GOLPE } from './transiciones';

/**
 * Da un golpe con peso cuando `activo` pasa a verdadero (la letra de la opción elegida, la
 * bandera, el tachado): arranca algo encogido (y torcido, si se pide) y llega con el rebote de Key.
 * Al desactivarse vuelve desde donde esté, sin saltar. Con «reducir movimiento» no se mueve.
 * Con `initial={false}`, lo que ya está activo al montarse no repite el golpe.
 */
export const Golpe: React.FC<{
  activo: boolean;
  /** Escala con la que arranca el golpe. */
  desde?: number;
  /** Grados de giro con los que arranca el golpe. */
  giro?: number;
  className?: string;
  children: React.ReactNode;
}> = ({ activo, desde = 0.8, giro = 0, className = '', children }) => {
  const reducir = useReducedMotion();
  const quieto = { scale: 1, rotate: 0 };
  return (
    <m.span
      initial={false}
      animate={
        activo && !reducir
          ? { scale: [desde, 1], rotate: [giro, 0] }
          : quieto
      }
      transition={reducir ? { duration: 0 } : RESORTE_GOLPE}
      className={`inline-flex ${className}`}
    >
      {children}
    </m.span>
  );
};
