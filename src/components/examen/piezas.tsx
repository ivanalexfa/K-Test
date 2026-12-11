import React from 'react';
import { Flag, Strikethrough } from 'lucide-react';
import type { OptionId, PreguntaPaa } from '../../types/exam';
import { TextoPaa } from './TextoPaa';

/**
 * Piezas del examen con el estilo de líneas de Key (ADR examen/0002 y 0003): sin íconos
 * decorativos ni etiquetas de más. La prueba real no tiene pistas: solo el número y «Marcar».
 */

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul';

/** Número de la pregunta y «Marcar» para revisarla después. */
export const BarraPregunta: React.FC<{
  pregunta: PreguntaPaa;
  total: number;
  posicion: number;
  marcada: boolean;
  onMarcar: () => void;
}> = ({ pregunta, total, posicion, marcada, onMarcar }) => (
  <div className="flex items-center justify-between gap-4">
    <div className="flex items-center gap-3 min-w-0">
      {/* El h1 de la pantalla del examen: el foco programado cae aquí al llegar a cada pregunta. */}
      <h1 data-titulo-pregunta tabIndex={-1} className="m-0 shrink-0 focus:outline-none">
        <span className="sr-only">Pregunta </span>
        <span data-numero-pregunta={pregunta.id} className="w-10 h-10 shrink-0 bg-key-tinta text-key-blanco flex items-center justify-center font-mono-num font-semibold">
          {pregunta.numero}
        </span>
      </h1>
      <span className="text-sm text-key-texto-suave max-sm:hidden">
        Pregunta <span className="font-mono-num">{posicion}</span> de <span className="font-mono-num">{total}</span>
      </span>
    </div>
    <button
      type="button"
      onClick={onMarcar}
      aria-pressed={marcada}
      className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-full border-[0.8px] text-sm font-semibold transition-colors cursor-pointer shrink-0 ${foco} ${
        marcada
          ? 'bg-estado-alerta-fondo border-estado-alerta text-estado-alerta'
          : 'bg-key-blanco border-key-negro text-key-tinta hover:bg-key-gris-claro'
      }`}
    >
      <Flag aria-hidden="true" className={`w-4 h-4 ${marcada ? 'fill-estado-alerta' : ''}`} />
      {marcada ? 'Marcada para revisar' : 'Marcar para revisar'}
    </button>
  </div>
);

/**
 * Opciones A–D: celdas que se tocan, la letra en su propia celda. La elegida se pinta con la
 * letra en azul y una línea azul por dentro; descartar tacha el texto (sin mover nada).
 */
export const Opciones: React.FC<{
  pregunta: PreguntaPaa;
  seleccion?: string;
  tachadas: Record<string, boolean>;
  onSeleccionar: (id: OptionId) => void;
  onTachar: (id: OptionId) => void;
  columnas?: 1 | 2;
}> = ({ pregunta, seleccion, tachadas, onSeleccionar, onTachar, columnas = 1 }) => {
  // Patrón de radiogroup: solo una opción entra con Tab (la elegida o la primera); ↑ y ↓ mueven el
  // foco. No eligen: con el avance automático, elegir con la flecha saltaría de pregunta.
  const indiceTab = Math.max(0, pregunta.opciones.findIndex((o) => o.id === seleccion));
  const moverFoco = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const grupo = e.currentTarget.closest('[role="radiogroup"]');
    const radios = Array.from(grupo?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
    const actual = radios.indexOf(e.currentTarget);
    if (actual === -1) return;
    e.preventDefault();
    const paso = e.key === 'ArrowDown' ? 1 : -1;
    radios[(actual + paso + radios.length) % radios.length].focus();
  };
  return (
  <div
    role="radiogroup"
    aria-label={`Opciones de la pregunta ${pregunta.numero}`}
    className={`grid border-t-[0.8px] border-l-[0.8px] border-key-negro ${columnas === 2 ? 'sm:grid-cols-2' : ''}`}
  >
    {pregunta.opciones.map((opcion, i) => {
      const elegida = seleccion === opcion.id;
      const tachada = Boolean(tachadas[opcion.id]);
      return (
        <div
          key={opcion.id}
          // Entrada escalonada solo al montar la pregunta (opacity y transform: no bloquea clics).
          style={{ animationDelay: `${i * 40}ms` }}
          // El anillo azul va en un pseudoelemento para animar su opacidad sin repintar sombras.
          className={`relative flex items-stretch border-r-[0.8px] border-b-[0.8px] border-key-negro transition-colors duration-200 motion-safe:animate-[opcion-entra_220ms_var(--ease-key-salida)_both] motion-reduce:animate-[aparece_200ms_both] after:pointer-events-none after:absolute after:inset-0 after:ring-2 after:ring-inset after:ring-key-azul after:opacity-0 after:transition-opacity after:duration-200 ${
            elegida ? 'bg-key-gris-claro after:opacity-100' : 'bg-key-blanco hover:bg-key-gris-claro'
          }`}
        >
          <button
            type="button"
            role="radio"
            aria-checked={elegida}
            tabIndex={i === indiceTab ? 0 : -1}
            onKeyDown={moverFoco}
            onClick={() => onSeleccionar(opcion.id)}
            className="flex-1 min-w-0 flex items-center gap-4 px-4 py-3 lg:min-h-[72px] text-left cursor-pointer pulsa-celda focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul"
          >
            <span
              className={`w-9 h-9 shrink-0 flex items-center justify-center font-semibold border-[0.8px] transition-colors duration-200 ${
                elegida
                  ? 'bg-key-azul border-key-azul text-key-blanco motion-safe:animate-[pop_250ms_var(--ease-key)]'
                  : 'border-key-negro text-key-tinta'
              }`}
            >
              {opcion.id}
            </span>
            <span
              className={`flex-1 min-w-0 overflow-x-auto text-base leading-relaxed ${
                tachada ? 'opcion-tachada line-through text-key-texto-suave' : 'text-key-tinta'
              }`}
            >
              <TextoPaa texto={opcion.texto} enLinea />
            </span>
          </button>
          <button
            type="button"
            onClick={() => onTachar(opcion.id)}
            aria-label={tachada ? `Restaurar opción ${opcion.id}` : `Descartar opción ${opcion.id}`}
            title={tachada ? 'Restaurar' : 'Descartar'}
            aria-pressed={tachada}
            className={`w-12 shrink-0 flex items-center justify-center border-l-[0.8px] border-key-negro cursor-pointer pulsa-celda transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul ${
              tachada ? 'bg-key-tinta text-key-blanco' : 'text-key-texto-suave hover:text-key-tinta hover:bg-key-gris'
            }`}
          >
            <Strikethrough aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      );
    })}
  </div>
  );
};
