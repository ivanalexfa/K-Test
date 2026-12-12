import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { Moon, Sun, SunMoon } from 'lucide-react';
import { FondoActivo } from '../movimiento/FondoActivo';
import { EASE_KEY_SALIDA } from '../movimiento/transiciones';
import { Hoja } from '../components/Hoja';
import { useTema } from './useTema';
import type { Preferencia } from './tema';

/**
 * «Apariencia» como en los ajustes del iPhone: tres opciones con una miniatura de la pantalla
 * (clara, oscura y mitad y mitad) y su nombre. El fondo de la activa se desliza de una a otra con
 * el resorte de Key. Es un grupo de radios: Tab entra al elegido y las flechas cambian la opción.
 * `BotonApariencia` es la versión compacta para los encabezados: un ícono (sol, luna o ambos)
 * que abre el mismo control en un popover (computadora) o en una hoja (celular).
 * ADR general/0010 y DESIGN §9.
 */
const OPCIONES: readonly { valor: Preferencia; texto: string }[] = [
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
  { valor: 'automatico', texto: 'Automático' },
];

const TEXTO_PREFERENCIA: Record<Preferencia, string> = {
  claro: 'Claro',
  oscuro: 'Oscuro',
  automatico: 'Automático',
};

/** Colores de las miniaturas: son dibujos de la pantalla en cada tema, no cambian con el tema de la app. */
const PANTALLAS = {
  claro: { fondo: '#ffffff', borde: '#c9ced3', barra: '#d5d9dd', texto: '#aeb4ba' },
  oscuro: { fondo: '#0b0b0c', borde: '#3a3d42', barra: '#2a2d31', texto: '#4a4e55' },
} as const;

const Pantalla: React.FC<{ paleta: keyof typeof PANTALLAS }> = ({ paleta }) => {
  const p = PANTALLAS[paleta];
  return (
    <>
      <rect x="0.5" y="0.5" width="71" height="47" rx="6" fill={p.fondo} stroke={p.borde} />
      <rect x="6" y="6" width="22" height="5" rx="2.5" fill={p.barra} />
      <rect x="6" y="17" width="42" height="4" rx="2" fill={p.texto} />
      <rect x="6" y="25" width="34" height="4" rx="2" fill={p.texto} />
      <rect x="6" y="35" width="20" height="7" rx="3.5" fill="#006dff" />
    </>
  );
};

const Miniatura: React.FC<{ valor: Preferencia }> = ({ valor }) => (
  <svg viewBox="0 0 72 48" aria-hidden="true" focusable="false" className="block h-12 w-[72px]">
    {valor === 'automatico' ? (
      <>
        <Pantalla paleta="claro" />
        {/* La mitad derecha, oscura: un svg anidado recorta lo que se sale. */}
        <svg x="36" y="0" width="36" height="48" viewBox="36 0 36 48">
          <Pantalla paleta="oscuro" />
        </svg>
        <line x1="36" y1="1" x2="36" y2="47" stroke="#6e757d" strokeWidth="0.5" />
      </>
    ) : (
      <Pantalla paleta={valor} />
    )}
  </svg>
);

export const SelectorApariencia: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { preferencia, elegir } = useTema();
  const idFondo = `fondo-apariencia-${useId()}`;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const alTeclear = (e: React.KeyboardEvent, indice: number) => {
    let siguiente = indice;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') siguiente = (indice + 1) % OPCIONES.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') siguiente = (indice - 1 + OPCIONES.length) % OPCIONES.length;
    else if (e.key === 'Home') siguiente = 0;
    else if (e.key === 'End') siguiente = OPCIONES.length - 1;
    else return;
    e.preventDefault();
    const destino = OPCIONES[siguiente];
    elegir(destino.valor);
    refs.current[destino.valor]?.focus();
  };

  return (
    <div role="radiogroup" aria-label="Apariencia" className={`grid grid-cols-3 gap-2 ${className}`}>
      {OPCIONES.map((o, i) => {
        const activa = preferencia === o.valor;
        return (
          <button
            key={o.valor}
            ref={(el) => {
              refs.current[o.valor] = el;
            }}
            type="button"
            role="radio"
            aria-checked={activa}
            tabIndex={activa ? 0 : -1}
            data-apariencia={o.valor}
            onClick={() => elegir(o.valor)}
            onKeyDown={(e) => alTeclear(e, i)}
            className={`relative isolate flex min-h-11 cursor-pointer flex-col items-center gap-2 px-1 pb-2.5 pt-2.5 pulsa
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul
              ${activa ? 'text-key-tinta font-semibold' : 'text-key-texto-suave hover:text-key-tinta'}`}
          >
            {activa && <FondoActivo id={idFondo} className="bg-key-azul/10 border-[0.8px] border-key-azul" />}
            <Miniatura valor={o.valor} />
            <span className="text-nota min-[380px]:text-sm leading-5">{o.texto}</span>
          </button>
        );
      })}
    </div>
  );
};

const esCelular = () => window.matchMedia('(max-width: 767.98px)').matches;

/** Ícono del botón compacto: sol (claro), luna (oscuro) o sol y luna (automático). */
const ICONOS = { claro: Sun, oscuro: Moon, automatico: SunMoon } as const;

export const BotonApariencia: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { preferencia } = useTema();
  const reducir = useReducedMotion() ?? false;
  const [abierto, setAbierto] = useState(false);
  const [comoHoja, setComoHoja] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const idPopover = useId();
  const idTitulo = useId();
  const Icono = ICONOS[preferencia];

  const cerrarPopover = (devolverFoco: boolean) => {
    setAbierto(false);
    if (devolverFoco) boton.current?.focus();
  };

  useEffect(() => {
    if (!abierto || comoHoja) return;
    const fuera = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrarPopover(true);
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto, comoHoja]);

  // Al abrirse (popover u hoja), el foco pasa a la opción elegida.
  useEffect(() => {
    if (abierto) raiz.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus();
  }, [abierto, comoHoja]);

  const alternar = () => {
    if (abierto) {
      cerrarPopover(false);
      return;
    }
    setComoHoja(esCelular());
    setAbierto(true);
  };

  return (
    <div ref={raiz} className={`relative ${className}`}>
      <button
        ref={boton}
        type="button"
        onClick={alternar}
        aria-label={`Apariencia: ${TEXTO_PREFERENCIA[preferencia]}`}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-controls={abierto && !comoHoja ? idPopover : undefined}
        data-apariencia-boton
        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full pulsa border-[0.8px] border-key-linea text-key-tinta hover:bg-key-gris-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
      >
        <Icono aria-hidden="true" className="size-5" strokeWidth={1.75} />
      </button>

      <AnimatePresence>
        {abierto && !comoHoja && (
          <m.div
            id={idPopover}
            role="dialog"
            aria-label="Apariencia"
            initial={{ opacity: 0, scale: reducir ? 1 : 0.96 }}
            animate={{ opacity: 1, scale: 1, transition: { duration: 0.18, ease: EASE_KEY_SALIDA } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            style={{ transformOrigin: 'top right' }}
            className="absolute right-0 top-full z-50 mt-2 w-[312px] max-w-[calc(100vw-1.5rem)] border-[0.8px] border-key-linea bg-key-blanco p-3 text-key-tinta oscuro:bg-[#1b1c1f]"
          >
            <p className="px-2 pb-1 text-sm font-semibold">Apariencia</p>
            <SelectorApariencia />
          </m.div>
        )}
      </AnimatePresence>

      {comoHoja && (
        <Hoja abierta={abierto} onCerrar={() => setAbierto(false)} etiquetadaPor={idTitulo} ancho="md:max-w-sm">
          {() => (
            <div className="border-[0.8px] border-key-linea bg-key-blanco px-5 pb-6 pt-8 text-key-tinta md:pt-5">
              <h2 id={idTitulo} data-hoja-asa className="pb-3 text-xl font-semibold">
                Apariencia
              </h2>
              <SelectorApariencia />
            </div>
          )}
        </Hoja>
      )}
    </div>
  );
};
