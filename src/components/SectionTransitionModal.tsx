import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';

/**
 * Confirmación antes de cerrar una parte o terminar el examen (ADR examen/0003). Dice cuántas
 * preguntas quedan sin responder y cuántas están marcadas, y la acción principal nombra lo que pasa.
 */
interface Props {
  isOpen: boolean;
  onClose: () => void;
  titulo: string;
  mensaje: string;
  /** Texto del botón azul, por ejemplo «Pasar a Redacción» o «Guardar y Ver Resultados». */
  accion: string;
  respondidas: number;
  total: number;
  marcadas: number;
  onConfirmar: () => void;
}

export const SectionTransitionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  titulo,
  mensaje,
  accion,
  respondidas,
  total,
  marcadas,
  onConfirmar,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const sinResponder = total - respondidas;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="paa-dialog w-[92vw] max-w-md overflow-hidden"
    >
      <div className="bg-key-blanco text-key-tinta border-[0.8px] border-key-negro p-6">
        <h2 id={titleId} className="text-xl font-semibold text-key-tinta">
          {titulo}
        </h2>
        <p className="mt-2 text-key-texto leading-relaxed">{mensaje}</p>

        <dl className="mt-5 grid grid-cols-3 border-[0.8px] border-key-negro">
          {[
            ['Respondidas', `${respondidas} de ${total}`],
            ['Sin responder', String(sinResponder)],
            ['Marcadas', String(marcadas)],
          ].map(([termino, valor], i) => (
            <div key={termino} className={`p-3 ${i > 0 ? 'border-l-[0.8px] border-key-negro' : ''}`}>
              <dt className="text-xs text-key-texto-suave">{termino}</dt>
              <dd className="mt-0.5 font-mono-num font-semibold text-key-tinta">{valor}</dd>
            </div>
          ))}
        </dl>
        {sinResponder > 0 && (
          <p className="mt-3 flex items-start gap-2 text-sm text-estado-alerta">
            <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
            Las preguntas sin responder cuentan como incorrectas.
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="w-full sm:w-auto inline-flex items-center justify-center h-10 px-5 rounded-full border-[0.8px] border-key-negro bg-key-blanco hover:bg-key-gris-claro text-sm font-semibold text-key-tinta transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Volver al examen
          </button>
          <button
            type="button"
            onClick={() => {
              dialogRef.current?.close();
              onConfirmar();
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-key-azul hover:bg-key-azul-hover text-sm font-semibold text-key-blanco transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            {accion}
            <ArrowRight aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      </div>
    </dialog>
  );
};
