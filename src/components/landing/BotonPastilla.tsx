import React from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';

/**
 * Botón en pastilla de Key (docs/marca/DESIGN.md#botones). Es un enlace: en la landing
 * todas las acciones llevan a otra pantalla.
 */
type Variante = 'principal' | 'secundario';
type Tamano = 'normal' | 'grande';

const VARIANTES: Record<Variante, string> = {
  principal: 'bg-key-azul text-key-blanco hover:bg-key-azul-hover',
  secundario: 'bg-key-negro text-key-blanco hover:bg-key-tinta',
};

const TAMANOS: Record<Tamano, string> = {
  normal: 'h-[49px] px-6 text-base',
  grande: 'h-14 sm:h-[72px] px-8 sm:px-10 text-lg sm:text-xl',
};

interface Props {
  to: string;
  children: React.ReactNode;
  variante?: Variante;
  tamano?: Tamano;
  className?: string;
  /** Al pasar el cursor o enfocar, crece con el rebote de Key y entra una flecha que empuja. */
  flecha?: boolean;
  /** La pantalla a la que lleva crece desde este botón (transformación de contenedor). */
  origen?: boolean;
}

export const BotonPastilla: React.FC<Props> = ({
  to,
  children,
  variante = 'principal',
  tamano = 'normal',
  className = '',
  flecha = false,
  origen = false,
}) => (
  <Link
    to={to}
    data-origen={origen || undefined}
    className={`inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap
      transition-[background-color,transform] duration-200 ease-key motion-safe:active:scale-[0.97]
      ${flecha ? 'group motion-safe:hover:scale-[1.06] motion-safe:focus-visible:scale-[1.06] motion-safe:active:hover:scale-[0.97]' : ''}
      focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-key-azul
      ${VARIANTES[variante]} ${TAMANOS[tamano]} ${className}`}
  >
    {children}
    {flecha && (
      <span
        aria-hidden="true"
        className="inline-flex w-0 overflow-hidden opacity-0 ml-0 motion-safe:-translate-x-3.5 transition-[width,margin,opacity,transform] duration-200 ease-key group-hover:w-[1.2em] group-hover:ml-2.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:w-[1.2em] group-focus-visible:ml-2.5 group-focus-visible:opacity-100 group-focus-visible:translate-x-0"
      >
        <ArrowRight className="h-[1.2em] w-[1.2em] flex-none motion-safe:group-hover:animate-[empujon_0.9s_ease-in-out_0.25s_infinite] motion-safe:group-focus-visible:animate-[empujon_0.9s_ease-in-out_0.25s_infinite]" />
      </span>
    )}
  </Link>
);
