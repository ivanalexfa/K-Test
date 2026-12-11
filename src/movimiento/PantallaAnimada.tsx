import React from 'react';
import { m, useIsPresent } from 'motion/react';
import { useMovimiento } from './contexto';
import { entradaTerminada } from './foco';
import { variantesPantalla } from './variantes';

/**
 * Una pantalla que entra y sale. Va como hija directa de `AnimatePresence`. Mientras sale
 * queda `inert` y oculta a los lectores de pantalla: no puede recibir foco ni duplicar títulos.
 */
// `popLayout` mide la pantalla que sale con un ref, así que el componente lo reenvía.
export const PantallaAnimada = React.forwardRef<
  HTMLDivElement,
  { zona: string; children: React.ReactNode }
>(function PantallaAnimada({ zona, children }, ref) {
  const movimiento = useMovimiento();
  const presente = useIsPresent();
  const saliendo = presente ? {} : { inert: '', 'aria-hidden': true };

  return (
    <m.div
      ref={ref}
      data-pantalla={zona}
      custom={movimiento}
      variants={variantesPantalla}
      initial='entrar'
      animate='visible'
      exit='salir'
      onAnimationComplete={(definicion) => {
        if (definicion === 'visible') entradaTerminada();
      }}
      {...saliendo}
    >
      {children}
    </m.div>
  );
});
