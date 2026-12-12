import React from 'react';
import { Link } from 'react-router';
import { rutas } from '../rutas';

/** Los dos documentos legales, para el pie de la landing, la pantalla de entrar y el perfil. */
export const EnlacesLegales: React.FC<{ className?: string; claseEnlace?: string }> = ({
  className = '',
  claseEnlace = 'text-key-tinta focus-visible:outline-key-azul',
}) => (
  <nav aria-label="Legal" className={`flex flex-wrap gap-x-5 text-sm ${className}`}>
    {[
      ['Política de privacidad', rutas.privacidad],
      ['Términos del servicio', rutas.terminos],
    ].map(([texto, ruta]) => (
      <Link
        key={ruta}
        to={ruta}
        className={`inline-flex min-h-11 items-center rounded-sm hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 ${claseEnlace}`}
      >
        {texto}
      </Link>
    ))}
  </nav>
);
