import React, { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { EASE_KEY_SALIDA, ORIGEN } from './transiciones';
import type { ModoOrigen, Origen } from './origen';

const BLANCO = 'rgb(255, 255, 255)';

/**
 * El «contenedor» de la transformación: una caja con el color de lo que se tocó que crece hasta
 * cubrir la ventana (o se encoge hasta ella al volver). La pantalla nueva se deja ver debajo al
 * final. Solo anima `clip-path`, color y opacidad; no recibe puntero ni lectores de pantalla.
 */
export const FantasmaOrigen: React.FC<{ modo: ModoOrigen; origen: Origen; alTerminar: () => void }> = ({
  modo,
  origen,
  alTerminar,
}) => {
  // La ventana se mide una vez, al montarse, para armar el recorte de la caja tocada.
  const [recortes] = useState(() => {
    const ancho = document.documentElement.clientWidth;
    const alto = window.innerHeight;
    const { top, left, width, height } = origen.rect;
    const caja = `inset(${top}px ${ancho - left - width}px ${alto - top - height}px ${left}px round ${origen.radio}px)`;
    return { caja, completo: 'inset(0px 0px 0px 0px round 0px)' };
  });

  // Si Motion no llegó a cargar, el fantasma no puede quedarse tapando la pantalla.
  useEffect(() => {
    const id = window.setTimeout(alTerminar, 1500);
    return () => window.clearTimeout(id);
  }, [alTerminar]);

  const desde = modo === 'desde-origen';
  return (
    <m.div
      aria-hidden="true"
      data-fantasma-origen={modo}
      initial={{
        clipPath: desde ? recortes.caja : recortes.completo,
        backgroundColor: desde ? origen.fondo : BLANCO,
        opacity: 1,
      }}
      animate={{
        clipPath: desde ? recortes.completo : recortes.caja,
        backgroundColor: desde ? [origen.fondo, origen.color, origen.color] : [BLANCO, origen.color, origen.color],
        opacity: [1, 1, 0],
      }}
      transition={{
        clipPath: { duration: ORIGEN.mover, ease: EASE_KEY_SALIDA },
        backgroundColor: { duration: ORIGEN.mover, times: desde ? [0, 0.25, 1] : [0, 0.7, 1], ease: 'easeOut' },
        opacity: { duration: ORIGEN.total, times: [0, 0.86, 1], ease: 'linear' },
      }}
      onAnimationComplete={alTerminar}
      style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: 90, pointerEvents: 'none' }}
    />
  );
};
