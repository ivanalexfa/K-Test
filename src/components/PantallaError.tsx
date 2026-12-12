import React from 'react';
import { LogoKey } from './brand/LogoKey';
import { Pastilla } from './estudiante/piezas';

/**
 * Pantalla de error a toda la ventana, con el marco de líneas de Key: dice qué pasó, qué
 * importa y qué hacer. La usan la carga inicial fallida (O2) y el ErrorBoundary (O19).
 * No depende de ningún contexto: tiene que poder pintarse aunque lo demás haya fallado.
 */
export const PantallaError: React.FC<{
  titulo: string;
  mensaje: string;
  accion: string;
  onAccion: () => void;
}> = ({ titulo, mensaje, accion, onAccion }) => (
  <main className="min-h-dvh flex items-center justify-center bg-key-blanco px-5">
    <div className="w-full max-w-md bg-key-blanco border-[0.8px] border-key-linea p-8 space-y-5">
      <LogoKey theme="light" variant="full" />
      <h1 className="text-h1-movil sm:text-h1 font-semibold text-key-tinta text-balance">{titulo}</h1>
      <p role="alert" className="text-key-texto">
        {mensaje}
      </p>
      <Pastilla grande onClick={onAccion}>
        {accion}
      </Pastilla>
    </div>
  </main>
);
