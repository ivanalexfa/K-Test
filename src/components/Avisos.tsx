import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LazyMotion, animate, m, useMotionValue, useReducedMotion, type PanInfo } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import {
  AvisosContexto,
  type AvisosValor,
  type OpcionesAviso,
  type TipoAviso,
} from './avisosContexto';

// Motion se baja aparte de la primera carga (el mismo módulo que usan las transiciones).
const cargarCaracteristicas = () => import('../movimiento/caracteristicas').then((modulo) => modulo.default);

/**
 * Cuánto dura un aviso en pantalla antes de quitarse solo (WCAG 2.2.1: lo que hay que leer o actuar
 * dura más). Un éxito corto, 4 s; con segunda línea, 6 s; un aviso informativo, 8 s; un error se queda
 * hasta que se cierra.
 */
function duracionDe(item: { tipo: TipoAviso; detalle?: string }): number | null {
  if (item.tipo === 'error') return null;
  if (item.tipo === 'info') return 8000;
  return item.detalle ? 6000 : 4000;
}
/** Cuántos caben a la vez; el más viejo se va para dejar sitio. */
const MAXIMO = 3;
/** Resorte con el que baja (apple-design: respuesta corta y rebote suave). */
const RESORTE_AVISO = { type: 'spring', stiffness: 420, damping: 32, mass: 1 } as const;
/** Para llevarlo al sitio al soltar sin llegar al umbral. */
const RESORTE_VUELVE = { type: 'spring', stiffness: 520, damping: 34, mass: 1 } as const;
/** Se quita si el dedo lo sube más de esto, o lo lanza con esta velocidad (px/s). */
const UMBRAL_PX = 36;
const UMBRAL_VELOCIDAD = 400;

interface Item {
  id: number;
  texto: string;
  tipo: TipoAviso;
  detalle?: string;
}

const ICONOS: Record<TipoAviso, React.ElementType> = {
  exito: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

/**
 * Un aviso: pastilla negra que baja con resorte. Se pausa con el cursor encima, al tocarlo o con
 * el foco dentro, se arrastra hacia arriba 1:1 para quitarlo y, si se suelta antes del umbral, vuelve.
 */
const Aviso = React.forwardRef<HTMLDivElement, { item: Item; reducir: boolean; onCerrar: (id: number) => void }>(function Aviso(
  { item, reducir, onCerrar },
  ref,
) {
  const y = useMotionValue(0);
  const temporizador = useRef<number | null>(null);
  const restante = useRef(duracionDe(item) ?? 0);
  const desde = useRef(0);
  // Cuántas razones tiene ahora para estar en pausa (cursor, toque, foco, arrastre).
  const pausas = useRef(new Set<string>());
  const { id } = item;

  const detener = useCallback(() => {
    if (temporizador.current === null) return;
    window.clearTimeout(temporizador.current);
    temporizador.current = null;
    restante.current = Math.max(0, restante.current - (performance.now() - desde.current));
  }, []);

  const correr = useCallback(() => {
    if (duracionDe(item) === null || temporizador.current !== null || pausas.current.size > 0) return;
    desde.current = performance.now();
    temporizador.current = window.setTimeout(() => onCerrar(id), restante.current);
  }, [id, item, onCerrar]);

  useEffect(() => {
    correr();
    const pendientes = pausas.current;
    return () => {
      if (temporizador.current !== null) window.clearTimeout(temporizador.current);
      temporizador.current = null;
      pendientes.clear();
    };
  }, [correr]);

  const pausar = (motivo: string) => {
    pausas.current.add(motivo);
    detener();
  };
  const reanudar = (motivo: string) => {
    pausas.current.delete(motivo);
    correr();
  };

  const alSoltar = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    reanudar('arrastre');
    if (y.get() < -UMBRAL_PX || info.velocity.y < -UMBRAL_VELOCIDAD) {
      onCerrar(id);
    } else {
      animate(y, 0, RESORTE_VUELVE);
    }
  };

  const Icono = ICONOS[item.tipo];
  return (
    <m.div
      ref={ref}
      layout
      style={{ y, touchAction: 'pan-x' }}
      initial={reducir ? { opacity: 0 } : { opacity: 0, y: -72, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: reducir ? { duration: 0.15 } : RESORTE_AVISO }}
      exit={
        reducir
          ? { opacity: 0, transition: { duration: 0.15 } }
          : { opacity: 0, y: -48, scale: 0.96, transition: { duration: 0.18, ease: 'easeIn' } }
      }
      drag="y"
      dragConstraints={{ top: -240, bottom: 0 }}
      dragElastic={{ top: 0.02, bottom: 0.2 }}
      dragMomentum={false}
      onDragStart={() => pausar('arrastre')}
      onDragEnd={alSoltar}
      onPointerEnter={(e) => e.pointerType === 'mouse' && pausar('cursor')}
      onPointerLeave={(e) => e.pointerType === 'mouse' && reanudar('cursor')}
      onPointerDown={(e) => e.pointerType !== 'mouse' && pausar('toque')}
      onPointerUp={() => reanudar('toque')}
      onPointerCancel={() => reanudar('toque')}
      onFocus={() => pausar('foco')}
      onBlur={() => reanudar('foco')}
      className="pointer-events-auto flex w-full max-w-sm cursor-grab items-center gap-3 rounded-3xl bg-key-fijo-negro py-2.5 pl-4 pr-2 text-key-fijo-blanco oscuro:border oscuro:border-key-linea oscuro:bg-[#232428] shadow-[0_18px_36px_-12px_rgb(0_0_0/0.45)] oscuro:shadow-none active:cursor-grabbing"
      data-aviso={item.tipo}
    >
      <Icono aria-hidden="true" className="h-5 w-5 shrink-0 text-key-fijo-blanco" />
      <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">
        {item.texto}
        {item.detalle && <span className="mt-0.5 block text-sm font-normal text-key-fijo-blanco/70">{item.detalle}</span>}
      </p>
      <button
        type="button"
        onClick={() => onCerrar(id)}
        aria-label="Cerrar aviso"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full pulsa text-key-fijo-blanco/80 hover:bg-key-fijo-blanco/10 hover:text-key-fijo-blanco cursor-pointer focus-visible:outline-2 focus-visible:outline-key-fijo-blanco"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </m.div>
  );
});

/**
 * Avisos que bajan desde arriba (DESIGN §9). Se apilan (el nuevo arriba), se quitan solos a
 * los 4 s, se pausan al pasar el cursor, tocarlos o enfocarlos, y se deslizan hacia arriba para
 * quitarlos. El contenedor es un `role="status"` educado: los lectores de pantalla los anuncian.
 */
export const AvisosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<Item[]>([]);
  const contador = useRef(0);
  const reducir = useReducedMotion() ?? false;

  const cerrar = useCallback((id: number) => setItems((actuales) => actuales.filter((i) => i.id !== id)), []);
  const mostrar = useCallback((texto: string, opciones: OpcionesAviso = {}) => {
    const id = ++contador.current;
    setItems((actuales) =>
      [{ id, texto, tipo: opciones.tipo ?? 'exito', detalle: opciones.detalle }, ...actuales].slice(0, MAXIMO),
    );
    return id;
  }, []);
  const valor = useMemo<AvisosValor>(() => ({ mostrar, cerrar }), [mostrar, cerrar]);

  return (
    <AvisosContexto.Provider value={valor}>
      {children}
      <LazyMotion features={cargarCaracteristicas} strict>
        <div
          role="status"
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-3"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {items.map((item) => (
              <Aviso key={item.id} item={item} reducir={reducir} onCerrar={cerrar} />
            ))}
          </AnimatePresence>
        </div>
      </LazyMotion>
    </AvisosContexto.Provider>
  );
};
