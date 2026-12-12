import React, { useEffect, useId, useRef, useState } from 'react';
import { animate, m, useMotionValue, type AnimationPlaybackControls } from 'motion/react';
import { velocidadVertical } from '../movimiento/hoja';

/**
 * Diálogo de K-Test. En computadora es la ventana centrada de siempre; en el celular (menos de
 * 768 px) sale desde abajo como una hoja: tiene asa, sigue al dedo 1:1 hacia abajo, se cierra
 * por distancia (40 % de su alto) o por velocidad, se regresa si se suelta antes, ofrece
 * resistencia (banda elástica) al jalarla hacia arriba y respeta el área segura.
 *
 * Por debajo sigue siendo un `<dialog>` nativo con `showModal()`: trampa de foco, Escape y
 * regreso del foco al disparador los da el navegador. Se arrastra desde el asa o desde
 * cualquier elemento con `data-hoja-asa` (por ejemplo, el encabezado de la hoja).
 * Skills `gestures` y `apple-design`; DESIGN §9.
 */
interface Props {
  abierta: boolean;
  /** Se llama cuando la hoja se cerró (Escape, fuera, arrastre o un botón con `cerrar`). */
  onCerrar: () => void;
  /** `id` del título del diálogo (para `aria-labelledby`). Si falta se genera uno y se pasa a los hijos. */
  etiquetadaPor?: string;
  /** Ancho en escritorio, como clase de Tailwind con prefijo `md:` (por ejemplo `md:max-w-lg`). */
  ancho?: string;
  children: React.ReactNode | ((ayudas: { cerrar: () => void; idTitulo: string }) => React.ReactNode);
}

const DISTANCIA_CERRAR = 0.4;
const VELOCIDAD_CERRAR = 500;
const UMBRAL = 6;
const RESORTE_REGRESO = { type: 'spring', stiffness: 520, damping: 42, mass: 1 } as const;
const RESORTE_SALIDA = { type: 'spring', stiffness: 420, damping: 40, mass: 1 } as const;

/** Resistencia al jalar hacia arriba: crece cada vez más despacio. */
function bandaElastica(arriba: number): number {
  return -Math.min(48, Math.sqrt(arriba) * 4);
}

const esCelular = () => window.matchMedia('(max-width: 767.98px)').matches;

export const Hoja: React.FC<Props> = ({ abierta, onCerrar, etiquetadaPor, ancho = 'md:max-w-md', children }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const hojaRef = useRef<HTMLDivElement | null>(null);
  const idGenerado = useId();
  const idTitulo = etiquetadaPor ?? idGenerado;
  const y = useMotionValue(0);
  const g = useRef({
    id: -1,
    fase: 'inactivo' as 'inactivo' | 'espera' | 'arrastrando',
    y0: 0,
    x0: 0,
    origenY: 0,
    alto: 0,
    muestras: [] as { t: number; x: number }[],
    anim: null as AnimationPlaybackControls | null,
  });

  const [cerrar] = useState(() => () => dialogRef.current?.close());

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (abierta && !dialog.open) {
      g.current.anim?.stop();
      y.set(0);
      dialog.removeAttribute('data-arrastrando');
      dialog.style.removeProperty('--hoja-fondo');
      dialog.showModal();
    } else if (!abierta && dialog.open) {
      dialog.close();
    }
  }, [abierta, y]);

  // Sin soporte de `closedby`, tocar fuera de la hoja la cierra.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const alTocarFuera = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const dentro =
        r.top <= event.clientY && event.clientY <= r.bottom && r.left <= event.clientX && event.clientX <= r.right;
      if (!dentro) dialog.close();
    };
    dialog.addEventListener('click', alTocarFuera);
    return () => dialog.removeEventListener('click', alTocarFuera);
  }, []);

  // El velo de atrás se aclara a medida que la hoja baja.
  useEffect(
    () =>
      y.on('change', (v) => {
        const dialog = dialogRef.current;
        const e = g.current;
        if (!dialog || (e.fase === 'inactivo' && !e.anim)) return;
        const fraccion = e.alto > 0 ? Math.max(0, Math.min(1, v / e.alto)) : 0;
        dialog.style.setProperty('--hoja-fondo', String(1 - fraccion));
      }),
    [y],
  );

  useEffect(
    () => () => {
      g.current.anim?.stop();
    },
    [],
  );

  const alBajar = (ev: React.PointerEvent<HTMLDivElement>) => {
    const e = g.current;
    if (ev.pointerType !== 'touch' || !ev.isPrimary || !esCelular()) return;
    if (!(ev.target as Element).closest('[data-hoja-asa]')) return;
    e.anim?.stop();
    e.anim = null;
    e.id = ev.pointerId;
    e.fase = 'espera';
    e.x0 = ev.clientX;
    e.y0 = ev.clientY;
    e.muestras = [{ t: ev.timeStamp, x: ev.clientY }];
  };

  const alMover = (ev: React.PointerEvent<HTMLDivElement>) => {
    const e = g.current;
    if (ev.pointerId !== e.id) return;
    if (e.fase === 'espera') {
      const dx = ev.clientX - e.x0;
      const dy = ev.clientY - e.y0;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < UMBRAL) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        e.fase = 'inactivo';
        e.id = -1;
        return;
      }
      e.fase = 'arrastrando';
      e.origenY = ev.clientY - Math.sign(dy) * UMBRAL; // sin salto al empezar
      e.alto = hojaRef.current?.offsetHeight ?? 400;
      dialogRef.current?.setAttribute('data-arrastrando', '');
      hojaRef.current?.setPointerCapture(ev.pointerId);
    }
    if (e.fase !== 'arrastrando') return;
    const bruto = ev.clientY - e.origenY;
    e.muestras.push({ t: ev.timeStamp, x: ev.clientY });
    if (e.muestras.length > 8) e.muestras.shift();
    y.set(bruto >= 0 ? bruto : bandaElastica(-bruto));
  };

  const alSoltar = (ev: React.PointerEvent<HTMLDivElement>, cancelado: boolean) => {
    const e = g.current;
    if (ev.pointerId !== e.id) return;
    e.id = -1;
    if (e.fase !== 'arrastrando') {
      e.fase = 'inactivo';
      return;
    }
    e.fase = 'inactivo';
    // El dedo que arrastró no debe «tocar» lo que quedó debajo al levantarse.
    const frenar = (c: Event) => c.stopPropagation();
    window.addEventListener('click', frenar, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener('click', frenar, { capture: true }), 80);

    const velocidad = cancelado ? 0 : velocidadVertical(e.muestras);
    const actual = y.get();
    const cierra = !cancelado && (actual > e.alto * DISTANCIA_CERRAR || (velocidad > VELOCIDAD_CERRAR && actual > UMBRAL));
    if (cierra) {
      e.anim = animate(y, e.alto, {
        ...RESORTE_SALIDA,
        velocity: velocidad,
        restDelta: 1,
        restSpeed: 20,
        onComplete: () => {
          e.anim = null;
          dialogRef.current?.close();
        },
      });
    } else {
      e.anim = animate(y, 0, {
        ...RESORTE_REGRESO,
        velocity: velocidad,
        restDelta: 0.5,
        restSpeed: 5,
        onComplete: () => {
          e.anim = null;
          dialogRef.current?.removeAttribute('data-arrastrando');
          dialogRef.current?.style.removeProperty('--hoja-fondo');
        },
      });
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={idTitulo}
      onClose={onCerrar}
      className={`paa-dialog paa-hoja overflow-hidden md:w-[92vw] ${ancho}`}
    >
      <m.div
        ref={hojaRef}
        style={{ y }}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={(ev) => alSoltar(ev, false)}
        onPointerCancel={(ev) => alSoltar(ev, true)}
        className="paa-hoja-cuerpo relative"
      >
        {/* Asa: solo en el celular. Mide 44 px de alto para el dedo, pero se ve como una barra fina. */}
        <div aria-hidden data-hoja-asa className="paa-hoja-asa md:hidden">
          <span className="block h-1 w-10 rounded-full bg-key-negro/25" />
        </div>
        {typeof children === 'function' ? children({ cerrar, idTitulo }) : children}
      </m.div>
    </dialog>
  );
};
