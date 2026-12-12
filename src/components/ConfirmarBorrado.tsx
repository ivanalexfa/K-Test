import React, { useState } from 'react';
import { Hoja } from './Hoja';

interface Props {
  abierta: boolean;
  titulo: string;
  texto: string;
  accion: string;
  onConfirmar: () => Promise<void>;
  onCerrar: () => void;
}

/** Confirmación de un borrado definitivo (ADR general/0013). El foco empieza en «Cancelar», el primer botón. */
export const ConfirmarBorrado: React.FC<Props> = ({ abierta, titulo, texto, accion, onConfirmar, onCerrar }) => {
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState('');

  const confirmar = async () => {
    setBorrando(true);
    setError('');
    try {
      await onConfirmar();
    } catch {
      setError('No se pudo borrar. Revisa tu conexión e inténtalo de nuevo.');
    }
    setBorrando(false);
  };

  return (
    <Hoja
      abierta={abierta}
      onCerrar={() => {
        setError('');
        onCerrar();
      }}
    >
      {({ cerrar, idTitulo }) => (
        <div className="bg-key-blanco px-6 py-6 text-key-tinta">
          <h2 id={idTitulo} className="text-xl font-semibold">
            {titulo}
          </h2>
          <p className="mt-2 text-base text-key-texto">{texto}</p>
          <p role="alert" className="mt-2 min-h-6 text-sm font-semibold">
            {error}
          </p>
          <div className="mt-2 flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              onClick={cerrar}
              className="h-11 px-5 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold cursor-pointer hover:bg-key-gris-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={borrando}
              onClick={confirmar}
              className="h-11 px-5 rounded-full pulsa bg-key-negro text-key-blanco text-sm font-semibold cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              {borrando ? 'Borrando…' : accion}
            </button>
          </div>
        </div>
      )}
    </Hoja>
  );
};
