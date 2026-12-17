import React, { useId } from 'react';
import { X } from 'lucide-react';
import { parteDe } from '../estado/banco';
import { Hoja } from './Hoja';
import { TextoPaa } from './examen/TextoPaa';

interface FormulaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Información de referencia de Matemáticas: la hoja que trae la prueba de Key, copiada de la oficial
 * (fórmulas ilustradas, el triángulo con su altura, símbolos y notas). ADR examen/0003 y 0007.
 */
export const FormulaModal: React.FC<FormulaModalProps> = ({ isOpen, onClose }) => {
  const titleId = useId();
  const { referencia, figuraReferencia, descripcionFiguraReferencia, figuraTriangulo, descripcionFiguraTriangulo } =
    parteDe('matematicas');

  return (
    <Hoja abierta={isOpen} onCerrar={onClose} etiquetadaPor={titleId} ancho="md:max-w-3xl">
      {({ cerrar }) => (
      <div className="bg-key-blanco text-key-tinta flex flex-col md:max-h-[88dvh] border-[0.8px] border-key-linea overflow-hidden">
        <div data-hoja-asa className="px-5 sm:px-7 pt-6 md:pt-4 pb-4 border-b-[0.8px] border-key-linea flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id={titleId} className="text-xl font-semibold text-key-tinta">
              Información de referencia
            </h2>
          </div>
          <button
            type="button"
            onClick={() => cerrar()}
            aria-label="Cerrar información de referencia"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco hover:bg-key-gris-claro text-key-tinta cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar px-5 sm:px-7 py-5 text-key-texto">
          {figuraReferencia && (
            <img
              src={figuraReferencia}
              alt={
                descripcionFiguraReferencia ??
                'Fórmulas ilustradas: círculo, rectángulo, triángulo, prisma rectangular, cilindro circular recto, teorema de Pitágoras y triángulos rectángulos especiales.'
              }
              className="w-full max-w-2xl mx-auto mb-6 oscuro:bg-key-fijo-blanco oscuro:p-3"
            />
          )}
          {figuraTriangulo && (
            <img
              src={figuraTriangulo}
              alt={descripcionFiguraTriangulo ?? 'Triángulo ABC con la altura CD.'}
              className="w-full max-w-[14rem] mx-auto mb-6 oscuro:bg-key-fijo-blanco oscuro:p-3"
            />
          )}
          {referencia && <TextoPaa texto={referencia} />}
        </div>
      </div>
      )}
    </Hoja>
  );
};
