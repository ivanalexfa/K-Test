import React, { useEffect } from 'react';
import { m, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { RESORTE_NUMERO } from './transiciones';

/**
 * Un entero que, al cambiar, rueda hasta el valor nuevo con un resorte corto en vez de saltar
 * (puntaje, «N de M»). Con «reducir movimiento» cambia de golpe. Usar con `font-mono-num` para
 * que las cifras no cambien de ancho al rodar.
 */
export const NumeroRodante: React.FC<{
  valor: number;
  /** Desde dónde rueda al montarse (por ejemplo 0 en un puntaje que se acaba de calcular). */
  desde?: number;
  className?: string;
}> = ({ valor, desde, className }) => {
  const reducir = useReducedMotion();
  const resorte = useSpring(reducir ? valor : (desde ?? valor), RESORTE_NUMERO);
  const texto = useTransform(resorte, (v) => String(Math.round(v)));
  useEffect(() => {
    if (reducir) resorte.jump(valor);
    else resorte.set(valor);
  }, [valor, reducir, resorte]);
  return <m.span className={className}>{texto}</m.span>;
};
