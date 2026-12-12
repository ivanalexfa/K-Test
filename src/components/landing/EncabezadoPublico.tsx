import React from 'react';
import { Link } from 'react-router';
import { LogoKey } from '../brand/LogoKey';
import { BotonPastilla } from './BotonPastilla';
import { BotonApariencia } from '../../tema/SelectorApariencia';
import { rutas } from '../../rutas';

/**
 * Encabezado de la landing: blanco, fijo al bajar, con borde fino abajo, como las páginas
 * internas de keyinstitute.com. Una sola acción destacada: «Empezar a practicar».
 */
export const EncabezadoPublico: React.FC<{ accion?: boolean }> = ({ accion = true }) => (
  <header className="sticky top-0 z-40 bg-key-blanco border-b-[0.8px] border-key-linea">
    <div className="mx-auto max-w-[1360px] h-16 sm:h-20 px-5 max-[379px]:px-3 sm:px-8 lg:px-10 flex items-center justify-between gap-3 sm:gap-4">
      <Link
        to={rutas.inicio}
        aria-label="K-Test, inicio"
        className="inline-flex min-h-11 shrink-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-key-azul"
      >
        <span className="hidden md:inline-flex">
          <LogoKey theme="light" variant="full" />
        </span>
        {/* En teléfonos chicos (320 px) el isotipo baja a 28 px para que quepan logo, nombre y botón. */}
        <span className="md:hidden inline-flex max-[379px]:[&_img]:h-7 max-[379px]:[&>span]:gap-2.5">
          <LogoKey theme="light" variant="mark-only" />
        </span>
      </Link>
      <div className="flex items-center gap-2 max-[379px]:gap-1.5 sm:gap-3">
        {/* Bajo 380 px no cabe junto al logo y «Empezar»: ahí vive en el pie, como en los sitios de Apple. */}
        <BotonApariencia className="max-[379px]:hidden" />
        {accion && (
          <BotonPastilla to={rutas.entrar} origen flecha className="max-[379px]:px-3">
            <span className="sm:hidden">Empezar</span>
            <span className="hidden sm:inline">Empezar a practicar</span>
          </BotonPastilla>
        )}
      </div>
    </div>
  </header>
);
