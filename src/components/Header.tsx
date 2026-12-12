import React from 'react';
import { Keyboard, Sigma, LayoutGrid } from 'lucide-react';
import { LogoKey } from './brand/LogoKey';
import { RelojIsla, type SeccionReloj } from './examen/RelojIsla';
import { etiquetaMando, mandoAria } from '../atajos/plataforma';
import { abrirPanelAtajos } from '../atajos/eventos';
import { BotonApariencia } from '../tema/SelectorApariencia';

interface HeaderProps {
  /** En Matemáticas aparece «Fórmulas» (la hoja de referencia de la prueba). */
  esMatematicas: boolean;
  sectionTitle: string;
  currentQuestionIndex: number;
  totalQuestions: number;
  secondsRemaining: number;
  timerVisible: boolean;
  onToggleTimer: () => void;
  onOpenFormulaModal: () => void;
  onOpenNavigatorModal: () => void;
  answeredCount: number;
  flaggedCount: number;
  /** Abre la confirmación para entregar ya, aunque falten preguntas. */
  onTerminar: () => void;
  /** Las partes del examen con su estado, para el detalle del reloj. */
  secciones: SeccionReloj[];
}

export const Header: React.FC<HeaderProps> = ({
  esMatematicas,
  sectionTitle,
  currentQuestionIndex,
  totalQuestions,
  secondsRemaining,
  timerVisible,
  onToggleTimer,
  onOpenFormulaModal,
  onOpenNavigatorModal,
  answeredCount,
  flaggedCount,
  onTerminar,
  secciones,
}) => {
  // Aviso para lectores de pantalla: solo cambia al cruzar 5, 2 y 1 minuto (no cada segundo).
  const avisoTiempo =
    secondsRemaining <= 0
      ? ''
      : secondsRemaining <= 60
        ? 'Queda 1 minuto'
        : secondsRemaining <= 120
          ? 'Quedan 2 minutos'
          : secondsRemaining <= 300
            ? 'Quedan 5 minutos'
            : '';
  const progressPercentage = ((currentQuestionIndex + 1) / totalQuestions) * 100;

  return (
    <header className="shrink-0 z-30 bg-key-blanco text-key-tinta border-b-[0.8px] border-key-linea">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Logo y sección activa */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="shrink-0 max-sm:hidden">
            <div className="hidden lg:block">
              <LogoKey theme="light" variant="full" />
            </div>
            <div className="lg:hidden [&_img]:h-7">
              <LogoKey theme="light" variant="mark-only" conProducto={false} />
            </div>
          </div>

          <div className="max-sm:hidden flex items-center gap-2 min-w-0 pl-4 border-l-[0.8px] border-key-linea">
            <span className="text-sm font-semibold text-key-tinta truncate">{sectionTitle}</span>
          </div>
        </div>

        {/* Reloj tipo isla: pastilla negra arriba al centro; al tocarla muestra el detalle */}
        <RelojIsla
          segundosRestantes={secondsRemaining}
          visible={timerVisible}
          onAlternar={onToggleTimer}
          secciones={secciones}
          porResponder={totalQuestions - answeredCount}
          marcadas={flaggedCount}
        />

        {/* Fórmulas y mapa de preguntas */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={abrirPanelAtajos}
            title="Atajos de teclado (?)"
            aria-label="Atajos de teclado"
            aria-keyshortcuts="Shift+/"
            className="max-lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-full pulsa hover:bg-key-gris-claro text-key-texto-suave hover:text-key-tinta cursor-pointer focus-visible:outline-2 focus-visible:outline-key-azul"
          >
            <Keyboard aria-hidden="true" className="w-4 h-4" />
          </button>
          <BotonApariencia className="max-[479px]:hidden" />
          {esMatematicas && (
            <button
              type="button"
              onClick={onOpenFormulaModal}
              aria-label="Fórmulas"
              className="inline-flex items-center gap-1.5 h-11 px-3 sm:px-4 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco hover:bg-key-gris-claro text-sm font-semibold text-key-tinta cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              <Sigma aria-hidden="true" className="w-4 h-4 text-key-azul-texto" />
              <span className="hidden md:inline">Fórmulas</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenNavigatorModal}
            className="inline-flex items-center gap-1.5 h-11 px-3 sm:px-4 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco hover:bg-key-gris-claro text-sm font-semibold text-key-tinta cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            title="Abrir mapa de preguntas"
            aria-label={`Mapa de preguntas, ${currentQuestionIndex + 1}/${totalQuestions}`}
          >
            <LayoutGrid aria-hidden="true" className="w-4 h-4 text-key-azul-texto max-[379px]:hidden" />
            <span className="font-mono-num">
              {currentQuestionIndex + 1}/{totalQuestions}
            </span>
            {flaggedCount > 0 && (
              <span className="hidden sm:inline-flex items-center justify-center w-5 h-5 text-sm font-bold bg-estado-alerta text-key-blanco">
                {flaggedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onTerminar}
            title={`Terminar el examen (${etiquetaMando()} + Enter)`}
            aria-keyshortcuts={`${mandoAria()}+Enter`}
            className="inline-flex items-center h-11 px-3 sm:px-4 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco hover:bg-key-gris-claro text-sm font-semibold text-key-tinta cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Terminar
          </button>
        </div>
      </div>

      <p role="status" className="sr-only">
        {avisoTiempo}
      </p>

      {/* Avance continuo */}
      <div className="w-full h-1 bg-key-gris overflow-hidden">
        <div
          className="h-full w-full origin-left bg-key-azul transition-transform duration-300 ease-key-salida"
          style={{ transform: `scaleX(${progressPercentage / 100})` }}
          role="progressbar"
          aria-label="Avance de la sección"
          aria-valuenow={currentQuestionIndex + 1}
          aria-valuemin={1}
          aria-valuemax={totalQuestions}
        />
      </div>
    </header>
  );
};
