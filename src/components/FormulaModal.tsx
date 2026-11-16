import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { parteDe } from '../estado/banco';
import { TextoPaa } from './examen/TextoPaa';

interface FormulaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Información de referencia de Matemáticas: la misma hoja que trae la Prueba de práctica
 * (fórmulas ilustradas, símbolos y notas). ADR examen/0003.
 */
export const FormulaModal: React.FC<FormulaModalProps> = ({ isOpen, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const { referencia, figuraReferencia } = parteDe('matematicas');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onClose={onClose} className="paa-dialog w-[95vw] max-w-3xl overflow-hidden">
      <div className="bg-key-blanco text-key-tinta flex flex-col max-h-[88dvh] border-[0.8px] border-key-negro overflow-hidden">
        <div className="px-5 sm:px-7 py-4 border-b-[0.8px] border-key-negro flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id={titleId} className="text-xl font-semibold text-key-tinta">
              Información de referencia
            </h2>
            <p className="text-sm text-key-texto-suave">La misma que trae la parte de Matemáticas de la prueba.</p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar información de referencia"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full border-[0.8px] border-key-negro bg-key-blanco hover:bg-key-gris-claro text-key-tinta transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar px-5 sm:px-7 py-5 text-key-texto">
          {figuraReferencia && (
            <img
              src={figuraReferencia}
              alt="Fórmulas ilustradas: círculo, rectángulo, triángulo, prisma rectangular, cilindro circular recto, teorema de Pitágoras y triángulos rectángulos especiales."
              className="w-full max-w-2xl mx-auto mb-6"
            />
          )}
          {referencia && <TextoPaa texto={referencia} />}
        </div>
      </div>
    </dialog>
  );
};
