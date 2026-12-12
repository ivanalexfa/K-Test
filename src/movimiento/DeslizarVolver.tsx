import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { animate, m, useMotionValue, useTransform, type AnimationPlaybackControls } from 'motion/react';
import { useLocation, useNavigate } from 'react-router';
import { BORDE_ATRAS_PX, FRACCION_CAMBIO, UMBRAL_PX, VELOCIDAD_CAMBIO, marcarRutaDeslizada, rutaPadre, velocidadDe } from './deslizar';
import { RESORTE_LAYOUT } from './transiciones';

/** ¿Hay una pantalla anterior de la app en el historial? (React Router guarda el índice en `history.state`.) */
function hayHistorialInterno(): boolean {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === 'number' && idx > 0;
}

const RESORTE_REGRESO = { type: 'spring', stiffness: 520, damping: 42, mass: 1 } as const;
/** Si la ruta no cambia tras soltar (un aviso de «salir sin guardar»), la pantalla regresa sola. */
const SEGURO_MS = 700;
/** Cuánto de su ancho se corre hacia la izquierda la pantalla de atrás cuando está del todo escondida. */
const PARALAJE = 0.3;

const NO_DESLIZAR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/**
 * Deslizar desde el borde izquierdo = atrás (celular). Solo empieza si el dedo arranca a menos
 * de 20 px del borde (así no choca con deslizar entre pestañas); la pantalla sigue al dedo 1:1
 * y deja ver, atenuada, la de atrás. Se vuelve si pasa del 40 % del ancho o si el gesto fue
 * rápido; si no, regresa con resorte. Usa `navigate(-1)` si hay historial dentro de la app, y si
 * no, la pantalla padre. No se monta en el examen (ahí está el aviso de salida). Skills
 * `gestures` y `apple-design`.
 */
export const DeslizarVolver: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const x = useMotionValue(0);
  const ancho = useRef(0);
  const g = useRef({
    id: -1,
    fase: 'inactivo' as 'inactivo' | 'espera' | 'horizontal' | 'vertical',
    x0: 0,
    y0: 0,
    origenX: 0,
    confirmando: false,
    muestras: [] as { t: number; x: number }[],
    anim: null as AnimationPlaybackControls | null,
    seguro: 0,
    limpiar: 0,
  });

  const xAtras = useTransform(x, (v) => -Math.max(0, ancho.current - v) * PARALAJE);
  // Solo mientras se arrastra la pantalla se vuelve opaca y deja ver la de atrás.
  const fondo = useTransform(x, (v) => (v > 0 ? 'var(--color-key-blanco)' : 'transparent'));
  const visible = useTransform(x, (v) => (v > 0 ? 1 : 0));
  const velo = useTransform(x, (v) => (ancho.current > 0 ? 0.4 * Math.max(0, 1 - v / ancho.current) : 0));

  // Al llegar a la pantalla nueva el contenido vuelve a su sitio sin animar.
  useLayoutEffect(() => {
    const e = g.current;
    if (!e.confirmando) return;
    window.clearTimeout(e.seguro);
    e.confirmando = false;
    e.anim = null;
    x.set(0);
    e.limpiar = window.setTimeout(() => marcarRutaDeslizada(null), 400);
  }, [pathname, x]);

  useEffect(
    () => () => {
      window.clearTimeout(g.current.seguro);
      window.clearTimeout(g.current.limpiar);
      g.current.anim?.stop();
    },
    [],
  );

  const volver = () => {
    if (hayHistorialInterno()) navigate(-1);
    else {
      const padre = rutaPadre(pathname);
      if (padre) navigate(padre);
    }
  };

  const soltar = (velocidad: number) => {
    const e = g.current;
    const actual = x.get();
    e.fase = 'inactivo';
    e.anim?.stop();
    const cambia = actual > ancho.current * FRACCION_CAMBIO || (velocidad > VELOCIDAD_CAMBIO && actual > UMBRAL_PX);
    if (cambia) {
      e.confirmando = true;
      e.anim = animate(x, ancho.current, {
        ...RESORTE_LAYOUT,
        velocity: velocidad,
        restDelta: 0.5,
        restSpeed: 5,
        onComplete: () => {
          marcarRutaDeslizada('*');
          volver();
          const desde = window.location.pathname;
          e.seguro = window.setTimeout(() => {
            if (window.location.pathname !== desde) return;
            e.confirmando = false;
            marcarRutaDeslizada(null);
            e.anim = animate(x, 0, { ...RESORTE_REGRESO, restDelta: 0.5 });
          }, SEGURO_MS);
        },
      });
    } else {
      e.anim = animate(x, 0, {
        ...RESORTE_REGRESO,
        velocity: velocidad,
        restDelta: 0.5,
        restSpeed: 5,
        onComplete: () => {
          e.anim = null;
        },
      });
    }
  };

  const alBajar = (ev: React.PointerEvent<HTMLDivElement>) => {
    const e = g.current;
    if (ev.pointerType !== 'touch' || !ev.isPrimary || e.confirmando) return;
    if (ev.clientX > BORDE_ATRAS_PX) return;
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if ((ev.target as Element).closest(NO_DESLIZAR)) return;
    if (!hayHistorialInterno() && rutaPadre(pathname) === null) return;
    if (rutaPadre(pathname) === null) return; // la pestaña de inicio no tiene «atrás»
    e.anim?.stop();
    e.anim = null;
    e.id = ev.pointerId;
    e.fase = 'espera';
    e.x0 = ev.clientX;
    e.y0 = ev.clientY;
    e.muestras = [{ t: ev.timeStamp, x: ev.clientX }];
  };

  const alMover = (ev: React.PointerEvent<HTMLDivElement>) => {
    const e = g.current;
    if (ev.pointerId !== e.id) return;
    if (e.fase === 'espera') {
      const dx = ev.clientX - e.x0;
      const dy = ev.clientY - e.y0;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < UMBRAL_PX) return;
      if (dx <= 0 || Math.abs(dy) >= Math.abs(dx)) {
        e.fase = 'vertical'; // hacia la izquierda o vertical: no es «atrás»
        return;
      }
      e.fase = 'horizontal';
      e.origenX = ev.clientX - UMBRAL_PX; // sin salto al empezar
      ancho.current = window.innerWidth;
      (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    }
    if (e.fase !== 'horizontal') return;
    e.muestras.push({ t: ev.timeStamp, x: ev.clientX });
    if (e.muestras.length > 8) e.muestras.shift();
    x.set(Math.max(0, Math.min(ancho.current, ev.clientX - e.origenX)));
  };

  const alSoltar = (ev: React.PointerEvent<HTMLDivElement>, cancelado: boolean) => {
    const e = g.current;
    if (ev.pointerId !== e.id) return;
    e.id = -1;
    if (e.fase !== 'horizontal') {
      e.fase = 'inactivo';
      return;
    }
    const frenar = (c: Event) => c.stopPropagation();
    window.addEventListener('click', frenar, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener('click', frenar, { capture: true }), 80);
    soltar(cancelado ? 0 : velocidadDe(e.muestras));
  };

  return (
    <div
      onPointerDown={alBajar}
      onPointerMove={alMover}
      onPointerUp={(ev) => alSoltar(ev, false)}
      onPointerCancel={(ev) => alSoltar(ev, true)}
      className="relative overflow-x-clip [touch-action:pan-y]"
    >
      {/* La pantalla de atrás, atenuada, se asoma por la izquierda mientras la de encima se va. */}
      <m.div aria-hidden {...{ inert: '' }} style={{ x: xAtras, opacity: visible }} className="absolute inset-0 pointer-events-none bg-key-gris-claro">
        <m.div style={{ opacity: velo }} className="absolute inset-0 bg-key-fijo-negro" />
      </m.div>
      <m.div style={{ x, backgroundColor: fondo }} className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-full w-4 bg-gradient-to-r from-transparent to-key-fijo-negro/15 oscuro:to-key-fijo-negro/50"
        />
        {children}
      </m.div>
    </div>
  );
};
