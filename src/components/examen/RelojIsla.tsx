import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { Check, Clock, Eye, EyeOff } from 'lucide-react';
import { RESORTE_LAYOUT } from '../../movimiento/transiciones';

export interface SeccionReloj {
  titulo: string;
  minutos: number;
  estado: 'hecha' | 'actual' | 'pendiente';
}

interface Props {
  segundosRestantes: number;
  visible: boolean;
  onAlternar: () => void;
  secciones: SeccionReloj[];
  porResponder: number;
  marcadas: number;
}

const formatear = (segundos: number) =>
  `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;

/**
 * Reloj del examen como la isla de un iPhone: una pastilla negra arriba al centro. Al tocarla (o
 * con Enter) crece con un resorte de layout y muestra el tiempo de cada sección, cuántas
 * preguntas faltan y cuántas marcaste. Se cierra tocando fuera o con Escape. En el último minuto
 * late con suavidad (sin «reducir movimiento»; con él solo cambia de color). DESIGN §9.
 */
export const RelojIsla: React.FC<Props> = ({ segundosRestantes, visible, onAlternar, secciones, porResponder, marcadas }) => {
  const [abierta, setAbierta] = useState(false);
  const reducir = useReducedMotion() ?? false;
  const raiz = useRef<HTMLDivElement | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const panel = useId();

  const poco = segundosRestantes <= 120;
  const ultimoMinuto = segundosRestantes > 0 && segundosRestantes <= 60;

  // Tocar fuera cierra; Escape cierra y devuelve el foco a la pastilla.
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierta(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setAbierta(false);
      boton.current?.focus();
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [abierta]);

  const transicion = reducir ? { duration: 0.15 } : RESORTE_LAYOUT;

  return (
    <div className="relative flex items-center gap-1 shrink-0 sm:absolute sm:left-1/2 sm:-translate-x-1/2">
      {/* Hueco de la pastilla cerrada: el resto del encabezado no se mueve cuando se abre. */}
      <div ref={raiz} className="relative h-11 w-[4.5rem] max-[379px]:w-[3.75rem] sm:w-28 flex justify-start sm:justify-center items-start">
        {ultimoMinuto && !reducir && (
          <m.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-estado-alerta"
            animate={{ opacity: [0, 0.9, 0], scale: [1, 1.12, 1.24] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
          />
        )}
        <m.div
          layout
          transition={{ layout: transicion }}
          style={{ borderRadius: abierta ? 26 : 22 }}
          className={`relative z-40 shrink-0 overflow-hidden bg-key-fijo-negro text-key-fijo-blanco oscuro:ring-1 oscuro:ring-key-linea ${
            abierta ? 'w-[min(20rem,calc(100vw-1.5rem))] shadow-[0_18px_36px_-12px_rgb(0_0_0/0.45)] oscuro:shadow-none' : 'w-full'
          }`}
        >
          <m.button
            ref={boton}
            layout="position"
            type="button"
            onClick={() => setAbierta((v) => !v)}
            aria-expanded={abierta}
            aria-controls={panel}
            aria-label={`Detalle del tiempo: ${visible ? formatear(segundosRestantes) : 'oculto'}`}
            className="flex h-11 w-full items-center justify-center gap-2 px-2 sm:px-3 cursor-pointer pulsa focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-fijo-blanco"
          >
            <span
              role="timer"
              aria-label="Tiempo restante"
              aria-live="off"
              className="flex items-center gap-1.5"
            >
              {poco ? (
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-estado-alerta-fondo" />
              ) : (
                <Clock aria-hidden="true" className="h-4 w-4 shrink-0 max-[379px]:hidden" />
              )}
              {visible ? (
                <span className="font-mono-num text-sm font-semibold">{formatear(segundosRestantes)}</span>
              ) : (
                <span className="text-sm font-medium text-key-fijo-blanco/70">Oculto</span>
              )}
              {poco && <span className="sr-only">Poco tiempo</span>}
            </span>
          </m.button>

          <AnimatePresence initial={false}>
            {abierta && (
              <m.div
                id={panel}
                layout="position"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.2, delay: reducir ? 0 : 0.08 } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                className="px-4 pb-4 pt-1"
              >
                <ul className="divide-y divide-key-fijo-blanco/15 border-y border-key-fijo-blanco/15">
                  {secciones.map((s) => (
                    <li key={s.titulo} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className={s.estado === 'pendiente' ? 'text-key-fijo-blanco/60' : 'font-semibold'}>{s.titulo}</span>
                      <span className="font-mono-num inline-flex items-center gap-1.5">
                        {s.estado === 'hecha' && (
                          <>
                            <Check aria-hidden="true" className="h-3.5 w-3.5" />
                            Terminada
                          </>
                        )}
                        {s.estado === 'actual' && (visible ? formatear(segundosRestantes) : 'Oculto')}
                        {s.estado === 'pendiente' && <span className="text-key-fijo-blanco/60">{s.minutos}&nbsp;min</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                {/* En pantallas muy angostas no cabe fuera de la pastilla: se oculta aquí dentro. */}
                <button
                  type="button"
                  onClick={onAlternar}
                  className="min-[380px]:hidden mt-3 inline-flex h-11 items-center gap-2 rounded-full border border-key-fijo-blanco/30 px-4 text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-key-fijo-blanco"
                >
                  {visible ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                  {visible ? 'Ocultar reloj' : 'Mostrar reloj'}
                </button>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-key-fijo-blanco/60">Por responder</dt>
                    <dd className="font-mono-num text-lg font-semibold">{porResponder}</dd>
                  </div>
                  <div>
                    <dt className="text-key-fijo-blanco/60">Marcadas</dt>
                    <dd className="font-mono-num text-lg font-semibold">{marcadas}</dd>
                  </div>
                </dl>
              </m.div>
            )}
          </AnimatePresence>
        </m.div>
      </div>

      <button
        type="button"
        onClick={onAlternar}
        title={visible ? 'Ocultar reloj' : 'Mostrar reloj'}
        aria-label={visible ? 'Ocultar reloj' : 'Mostrar reloj'}
        className="inline-flex max-[379px]:hidden h-11 w-11 shrink-0 items-center justify-center rounded-full sm:absolute sm:left-full sm:ml-1 pulsa hover:bg-key-gris-claro text-key-texto-suave hover:text-key-tinta cursor-pointer focus-visible:outline-2 focus-visible:outline-key-azul"
      >
        {visible ? <EyeOff aria-hidden="true" className="w-4 h-4" /> : <Eye aria-hidden="true" className="w-4 h-4" />}
      </button>
    </div>
  );
};
