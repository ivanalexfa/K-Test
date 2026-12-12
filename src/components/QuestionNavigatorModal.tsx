import React, { useEffect, useId, useRef } from 'react';
import { m, useReducedMotion } from 'motion/react';
import { Flag, X } from 'lucide-react';
import { NumeroRodante } from '../movimiento/NumeroRodante';
import { RESORTE_INTERRUPTOR } from '../movimiento/transiciones';
import type { PreguntaPaa, Respuesta } from '../types/exam';

interface QuestionNavigatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  sectionTitle: string;
  questions: PreguntaPaa[];
  currentQuestionIndex: number;
  answers: Record<string, Respuesta>;
  flaggedQuestions: Record<string, boolean>;
  onSelectQuestionIndex: (index: number) => void;
  onRequestFinishSection: () => void;
  autoAvance: boolean;
  onCambiarAutoAvance: (valor: boolean) => void;
}

export const QuestionNavigatorModal: React.FC<QuestionNavigatorModalProps> = ({
  isOpen,
  onClose,
  sectionTitle,
  questions,
  currentQuestionIndex,
  answers,
  flaggedQuestions,
  onSelectQuestionIndex,
  onRequestFinishSection,
  autoAvance,
  onCambiarAutoAvance,
}) => {
  const reducir = useReducedMotion();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (isDialogContent) return;
        dialog.close();
      };

      dialog.addEventListener('click', handleBackdropClick);
      return () => dialog.removeEventListener('click', handleBackdropClick);
    }
  }, []);

  const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length;
  const flaggedCount = questions.filter((q) => Boolean(flaggedQuestions[q.id])).length;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as any)}
      aria-labelledby={titleId}
      onClose={onClose}
      className="paa-dialog w-[92vw] max-w-lg overflow-hidden"
    >
      <div className="bg-key-blanco text-key-tinta border-[0.8px] border-key-negro overflow-hidden">
        {/* Header */}
        <div className="bg-key-blanco text-key-tinta px-5 py-4 border-b-[0.8px] border-key-negro flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-semibold text-key-tinta">
              Mapa de preguntas
            </h2>
            <p className="text-sm text-key-texto-suave truncate">{sectionTitle}</p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar mapa de preguntas"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full pulsa border-[0.8px] border-key-negro bg-key-blanco hover:bg-key-gris-claro text-key-tinta cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        <p className="px-5 py-3 border-b-[0.8px] border-key-negro text-sm text-key-texto">
          <NumeroRodante valor={answeredCount} className="font-mono-num" /> de <span className="font-mono-num">{questions.length}</span>{' '}
          respondidas
          {flaggedCount > 0 && (
            <>
              {' '}· <NumeroRodante valor={flaggedCount} className="font-mono-num" /> {flaggedCount === 1 ? 'marcada' : 'marcadas'} para revisar
            </>
          )}
        </p>

        <div className="px-5 py-3 border-b-[0.8px] border-key-negro flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <button
            type="button"
            role="switch"
            aria-checked={autoAvance}
            onClick={() => onCambiarAutoAvance(!autoAvance)}
            className="inline-flex items-center gap-3 min-h-11 text-sm text-key-tinta cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            <span
              aria-hidden="true"
              className={`relative w-10 h-6 rounded-full border-[0.8px] transition-colors ${
                autoAvance ? 'bg-key-azul border-key-azul' : 'bg-key-blanco border-key-negro'
              }`}
            >
              <m.span
                initial={false}
                animate={{ x: autoAvance ? 17 : 0 }}
                transition={reducir ? { duration: 0 } : RESORTE_INTERRUPTOR}
                className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 left-[3px] rounded-full transition-[background-color] duration-200 ${
                  autoAvance ? 'bg-key-blanco' : 'bg-key-tinta'
                }`}
              />
            </span>
            Avanzar al responder
          </button>
          <p className="text-sm text-key-texto-suave max-sm:hidden">
            Teclado: <kbd className="font-mono">A</kbd>–<kbd className="font-mono">D</kbd> responde ·{' '}
            <kbd className="font-mono">←</kbd> <kbd className="font-mono">→</kbd> cambia de pregunta
          </p>
        </div>

        {/* Grid of Questions */}
        <div className="p-5">
          <div className="grid grid-cols-5 pt-[0.8px] pl-[0.8px]">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentQuestionIndex;
              const selectedOpt = answers[q.id];
              const isFlagged = Boolean(flaggedQuestions[q.id]);

              return (
                <button
                  key={q.id}
                  type="button"
                  aria-current={isCurrent ? 'true' : undefined}
                  data-peso="celda"
                  onClick={() => {
                    onSelectQuestionIndex(idx);
                    dialogRef.current?.close();
                  }}
                  className={`relative h-16 -mt-[0.8px] -ml-[0.8px] border-[0.8px] border-key-negro flex flex-col items-center justify-center cursor-pointer pulsa-celda focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul ${
                    isCurrent
                      ? 'bg-key-azul text-key-blanco'
                      : selectedOpt
                      ? 'bg-key-gris-claro text-key-tinta'
                      : 'bg-key-blanco text-key-tinta hover:bg-key-gris-claro'
                  }`}
                >
                  {isFlagged && (
                    <Flag
                      aria-hidden="true"
                      className={`absolute top-1.5 right-1.5 w-3.5 h-3.5 ${isCurrent ? 'fill-key-blanco text-key-blanco' : 'fill-estado-alerta text-estado-alerta'}`}
                    />
                  )}
                  <span className="font-mono-num font-semibold">{q.numero}</span>
                  <span className={`text-nota ${isCurrent ? 'text-key-blanco' : 'text-key-texto-suave'}`}>
                    {selectedOpt ?? 'Sin responder'}
                  </span>
                  {isFlagged && <span className="sr-only">, marcada</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-key-blanco border-t-[0.8px] border-key-negro flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full pulsa border-[0.8px] border-key-negro bg-key-blanco hover:bg-key-gris-claro text-sm font-semibold text-key-tinta cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Seguir respondiendo
          </button>

          <button
            type="button"
            onClick={() => {
              dialogRef.current?.close();
              onRequestFinishSection();
            }}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full pulsa bg-key-azul hover:bg-key-azul-hover text-sm font-semibold text-key-blanco cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Terminar esta parte
          </button>
        </div>
      </div>
    </dialog>
  );
};
