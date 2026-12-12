import React, { useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { EncabezadoPublico } from '../components/landing/EncabezadoPublico';
import { useSesion } from '../estado/useSesion';
import { rutaDeRol, rutas } from '../rutas';
import { useTituloPagina } from '../hooks/useTituloPagina';

/**
 * Página 404 propia (ADR general/0006): bloque azul con el «404» y la barra negra que
 * devuelve al inicio (el de su rol si hay sesión). Lo único que se mueve es la entrada,
 * en orden de lectura y solo si no se pidió reducir el movimiento.
 */
const ENTRADA =
  'motion-safe:animate-[entrada_700ms_var(--ease-key-salida)_both] motion-reduce:animate-[aparece_300ms_both]';

export const PaginaNoEncontrada: React.FC = () => {
  const { usuario } = useSesion();

  useTituloPagina('Página no encontrada');
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  const destino = usuario ? rutaDeRol(usuario.role) : rutas.inicio;
  const texto = usuario ? 'Volver a mi inicio' : 'Ir al inicio';

  return (
    <>
      <EncabezadoPublico accion={false} />
      <main>
        <div className="bg-key-azul">
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-16 sm:py-20 lg:py-28">
            <p
              aria-hidden="true"
              className="font-mono font-semibold text-key-fijo-blanco text-[88px] leading-none sm:text-[140px] lg:text-[200px] motion-safe:animate-[entrada-izquierda_700ms_var(--ease-key-salida)_both] motion-reduce:animate-[aparece_300ms_both]"
            >
              404
            </p>
            <h1
              className={`mt-6 sm:mt-8 max-w-[1000px] text-key-fijo-blanco font-semibold tracking-[-0.02em] text-balance text-[34px] leading-[40px] sm:text-[52px] sm:leading-[58px] lg:text-[72px] lg:leading-[76px] ${ENTRADA} motion-safe:[animation-delay:80ms]`}
            >
              Esta página no existe
            </h1>
            <p
              className={`mt-5 max-w-[640px] text-key-fijo-blanco text-lg sm:text-xl ${ENTRADA} motion-safe:[animation-delay:160ms]`}
            >
              Puede que el enlace sea viejo o que tenga un error al escribirlo.
            </p>
          </div>
        </div>

        <Link
          to={destino}
          className={`group block bg-key-fijo-negro text-key-fijo-blanco focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-fijo-blanco ${ENTRADA} motion-safe:[animation-delay:240ms]`}
        >
          <span className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 h-28 sm:h-[150px] flex items-center gap-6">
            <span className="text-2xl sm:text-[32px] font-bold">{texto}</span>
            <ArrowRight
              aria-hidden="true"
              strokeWidth={1.5}
              className="h-8 w-8 sm:h-10 sm:w-10 transition-transform duration-200 ease-key motion-safe:group-hover:translate-x-3"
            />
            <span className="ml-auto hidden md:block text-base text-key-fijo-blanco/80 group-hover:text-key-fijo-blanco transition-colors">
              {usuario?.role === 'teacher' ? 'Vuelve al portal docente' : 'Sigue practicando la PAA'}
            </span>
          </span>
          <span aria-hidden="true" className="block h-1.5 bg-[image:var(--key-degradado)]" />
        </Link>
      </main>
    </>
  );
};

export default PaginaNoEncontrada;
