import React from 'react';
import { Link } from 'react-router';

/**
 * Botones de la vista previa. Mismo aspecto que la pastilla del portal (`Pastilla` y
 * `BotonPastilla`), pero sin importar `piezas.tsx`, para que las filas de `piezas` puedan
 * usar la vista previa sin un ciclo de importaciones.
 */
const base =
  'inline-flex h-(--size-control) items-center justify-center rounded-full px-5 text-sm font-semibold whitespace-nowrap cursor-pointer ' +
  'pulsa focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-key-azul';
const azul = `${base} bg-key-azul text-key-fijo-blanco hover:bg-key-azul-hover`;
const borde = `${base} border-[0.8px] border-key-linea bg-key-blanco text-key-tinta hover:bg-key-gris-claro`;

export const BotonVista: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'azul' | 'borde' }
> = ({ variante = 'azul', className = '', ...resto }) => (
  <button type="button" {...resto} className={`${variante === 'azul' ? azul : borde} ${className}`} />
);

/** Enlace con forma de pastilla; `alIr` cierra la vista al instante antes de navegar. */
export const EnlaceVista: React.FC<{ to: string; alIr: () => void; children: React.ReactNode; state?: unknown }> = ({
  to,
  alIr,
  children,
  state,
}) => (
  <Link to={to} state={state} data-origen onClick={alIr} className={azul}>
    {children}
  </Link>
);
