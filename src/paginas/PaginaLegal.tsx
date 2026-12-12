import React, { useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import privacidad from '../../docs/legal/privacidad.md?raw';
import terminos from '../../docs/legal/terminos.md?raw';
import { LogoKey } from '../components/brand/LogoKey';
import { Documento } from '../legal/Documento';
import { EnlacesLegales } from '../legal/EnlacesLegales';
import { useTituloPagina } from '../hooks/useTituloPagina';
import { rutas } from '../rutas';

const DOCUMENTOS = {
  privacidad: { titulo: 'Política de privacidad', markdown: privacidad },
  terminos: { titulo: 'Términos del servicio', markdown: terminos },
};

/** /privacidad y /terminos: públicas, siempre en claro. */
export const PaginaLegal: React.FC<{ documento: keyof typeof DOCUMENTOS }> = ({ documento }) => {
  const { titulo, markdown } = DOCUMENTOS[documento];
  useTituloPagina(titulo);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [documento]);

  return (
    <div className="min-h-dvh bg-key-blanco">
      <header className="border-b-[0.8px] border-key-linea">
        <div className="mx-auto flex max-w-[760px] items-center justify-between gap-4 px-5 py-4">
          <Link
            to={rutas.inicio}
            className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-key-azul"
          >
            <LogoKey theme="light" variant="full" className="[&_img]:h-7" />
            <span className="sr-only">Inicio de K-Test</span>
          </Link>
          <Link
            to={rutas.entrar}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-semibold text-key-azul-texto hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Ir a K-Test
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[760px] px-5 py-10">
        <Documento markdown={markdown} />
        <EnlacesLegales className="mt-10 border-t-[0.8px] border-key-linea pt-4" />
      </main>
    </div>
  );
};
