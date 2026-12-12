import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import { RESORTE_TARJETA } from '../../movimiento/transiciones';

/**
 * Tarjetas centradas de sprints y material (ADR estudiante/0002). En reposo, el ícono, el título y
 * los datos van al centro de una celda de alto fijo. Con ratón (la intención de hover y el foco los
 * decide `useDetalleFila`), el bloque central sube unos píxeles con un resorte y la descripción
 * entra desde abajo con opacidad: la tarjeta no cambia de tamaño y nada alrededor se mueve.
 * En táctil el detalle sigue en la vista previa de mantener presionado.
 */

/** Cuánto sube el bloque central cuando aparece la descripción. */
const SUBE_PX = 24;

/** Rejilla de líneas finas: el contenedor pone arriba e izquierda; cada celda, derecha y abajo. */
export const CuadriculaTarjetas: React.FC<{
  children: React.ReactNode;
  className?: string;
  etiqueta?: string;
}> = ({ children, // Con dos columnas, una última celda suelta ocupa todo el ancho.
  className = 'grid-cols-2 [&>li:last-child:nth-child(odd)]:col-span-2', etiqueta }) => (
  <ul
    aria-label={etiqueta}
    className={`grid border-t-[0.8px] border-l-[0.8px] border-key-linea ${className}`}
  >
    {children}
  </ul>
);

/** Clase de la `li` de una tarjeta. */
export const claseCeldaTarjeta =
  'min-w-0 border-r-[0.8px] border-b-[0.8px] border-key-linea';

/** Clase del enlace o botón que ocupa toda la celda. */
export const claseControlTarjeta =
  'group relative block h-44 w-full cursor-pointer overflow-hidden text-center hover:bg-key-gris-claro focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul';

export const ContenidoTarjeta: React.FC<{
  abierto: boolean;
  icono: React.ReactNode;
  titulo: string;
  meta: React.ReactNode;
  descripcion?: string;
  /** Material que se está leyendo: barra azul abajo. */
  activo?: boolean;
}> = ({ abierto, icono, titulo, meta, descripcion, activo = false }) => {
  const reducir = useReducedMotion() ?? false;
  return (
    <>
      <m.span
        initial={false}
        animate={{ y: abierto && !reducir ? -SUBE_PX : 0 }}
        transition={RESORTE_TARJETA}
        className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3"
      >
        <span className="text-key-azul-texto">{icono}</span>
        <span
          title={titulo}
          className="w-full line-clamp-3 hyphens-auto [overflow-wrap:anywhere] text-[0.9375rem] font-medium leading-5 min-[380px]:text-base text-key-tinta text-balance group-hover:underline underline-offset-4"
        >
          {titulo}
        </span>
        <span aria-hidden="true" className="block w-full text-balance text-sm leading-5 text-key-texto-suave">
          {meta}
        </span>
      </m.span>
      {descripcion && (
        // Solo con ratón: en táctil la descripción vive en la vista previa y aquí no se pinta.
        <span className="pointer-events-none absolute inset-x-3 bottom-3 hidden raton:block">
          <m.span
            aria-hidden="true"
            initial={false}
            animate={{ opacity: abierto ? 1 : 0, y: abierto || reducir ? 0 : 14 }}
            transition={RESORTE_TARJETA}
            className="line-clamp-2 hyphens-auto [overflow-wrap:anywhere] text-balance text-sm leading-5 text-key-texto"
          >
            {descripcion}
          </m.span>
        </span>
      )}
      {activo && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-key-azul" />}
    </>
  );
};
