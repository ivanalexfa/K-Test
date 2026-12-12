import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, m, useMotionValue, type AnimationPlaybackControls } from 'motion/react';
import { useLocation, useNavigate } from 'react-router';
import {
  BORDE_ATRAS_PX,
  UMBRAL_PX,
  aplicarElasticidad,
  decidirCambio,
  distanciaEntrePestanas,
  fondoPestanaDeslizado,
  marcarRutaDeslizada,
  velocidadDe,
} from './deslizar';
import { RESORTE_LAYOUT } from './transiciones';

interface Pestana {
  texto: string;
  ruta: string;
}

/** Regreso al soltar sin cambiar: más rápido que el resorte de layout. */
const RESORTE_REGRESO = { type: 'spring', stiffness: 520, damping: 42, mass: 1 } as const;
/** Si por algo la ruta no cambia tras soltar, la pantalla no se queda a medio camino. */
const SEGURO_MS = 1200;

const NO_DESLIZAR = '[data-sin-deslizar], input, textarea, select, [contenteditable]:not([contenteditable="false"])';

function normalizar(ruta: string): string {
  return ruta.length > 1 ? ruta.replace(/\/+$/, '') : ruta;
}

/** ¿Hay entre el punto tocado y el marco un elemento que se desplaza en horizontal (una tabla)? */
function dentroDeScrollHorizontal(inicio: Element, raiz: Element): boolean {
  for (let el: Element | null = inicio; el && el !== raiz; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const overflow = getComputedStyle(el).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return true;
    }
  }
  return false;
}

/** Vista previa ligera de la pestaña vecina: su título y bloques de carga. */
const VistaPrevia: React.FC<{ texto: string }> = ({ texto }) => (
  <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-8 lg:py-10">
    <p className="font-display text-3xl font-bold text-key-tinta">{texto}</p>
    <div className="mt-8 space-y-4">
      <div className="h-24 bg-key-gris-claro" />
      <div className="h-24 bg-key-gris-claro" />
      <div className="h-24 bg-key-gris-claro" />
    </div>
  </div>
);

/**
 * En el celular, un gesto horizontal sobre el contenido del portal cambia a la pestaña de al
 * lado. La pantalla sigue al dedo 1:1 (un valor de Motion, sin estado de React por movimiento),
 * la vecina se asoma por ese lado y la pestaña activa del encabezado la acompaña. Al soltar se
 * cambia si pasó del 40 % del ancho o si el gesto fue rápido, conservando la velocidad en el
 * resorte; si no, regresa. En la primera y la última pestaña hay banda elástica.
 * Va por el router (historial), así que «Atrás» funciona. Skill `gestures` y apple-design.
 */
export const DeslizarPestanas: React.FC<{ menu: readonly Pestana[]; children: React.ReactNode }> = ({
  menu,
  children,
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const ruta = normalizar(pathname);
  const indice = menu.findIndex((p) => p.ruta === ruta);

  const marco = useRef<HTMLDivElement | null>(null);
  const desplazamiento = useMotionValue(0);
  const xVecina = useMotionValue(0);
  // La vecina que se asoma: solo se guarda cuando cambia el lado (no en cada movimiento).
  const [vecina, setVecina] = useState<{ desde: string; indice: number } | null>(null);

  const g = useRef({
    id: -1,
    fase: 'inactivo' as 'inactivo' | 'espera' | 'horizontal' | 'vertical',
    x0: 0,
    y0: 0,
    origenX: 0,
    base: 0,
    ancho: 0,
    lado: 0,
    distancia: 0,
    siguiendo: false,
    confirmando: false,
    muestras: [] as { t: number; x: number }[],
    anim: null as AnimationPlaybackControls | null,
    seguro: 0,
  });

  // Todo lo que depende del desplazamiento (la vecina y el fondo del encabezado) se calcula aquí.
  useEffect(() => {
    return desplazamiento.on('change', (o) => {
      const e = g.current;
      xVecina.set(o + e.lado * e.ancho);
      if (e.siguiendo) {
        const fraccion = e.ancho > 0 ? Math.max(-1, Math.min(1, -o / e.ancho)) : 0;
        fondoPestanaDeslizado.set(e.lado === 0 || Math.sign(fraccion) !== e.lado ? 0 : fraccion * e.distancia * e.lado);
      }
    });
  }, [desplazamiento, xVecina]);

  // Al llegar a la pestaña nueva, el contenido vuelve a su sitio sin animar y el fondo del encabezado se asienta.
  useLayoutEffect(() => {
    const e = g.current;
    if (!e.confirmando) return;
    window.clearTimeout(e.seguro);
    e.confirmando = false;
    e.anim = null;
    e.siguiendo = false;
    desplazamiento.set(0);
    animate(fondoPestanaDeslizado, 0, { ...RESORTE_LAYOUT, restDelta: 0.5 });
    const limpiar = window.setTimeout(() => marcarRutaDeslizada(null), 400);
    return () => window.clearTimeout(limpiar);
  }, [pathname, desplazamiento]);

  useEffect(
    () => () => {
      window.clearTimeout(g.current.seguro);
      g.current.anim?.stop();
    },
    [],
  );

  const soltar = (velocidad: number) => {
    const e = g.current;
    const o = desplazamiento.get();
    const lado = o < 0 ? 1 : -1;
    const destino = indice + lado;
    const hayVecino = destino >= 0 && destino < menu.length;
    e.fase = 'inactivo';
    e.anim?.stop();

    if (hayVecino && decidirCambio(o, e.ancho, velocidad)) {
      e.confirmando = true;
      const rutaDestino = menu[destino].ruta;
      const ir = () => {
        marcarRutaDeslizada(rutaDestino);
        navigate(rutaDestino);
        // Si la ruta no cambia (un bloqueo de navegación), se regresa.
        e.seguro = window.setTimeout(() => {
          e.confirmando = false;
          e.siguiendo = true;
          e.anim = animate(desplazamiento, 0, { ...RESORTE_REGRESO, restDelta: 0.5 });
        }, SEGURO_MS);
      };
      e.anim = animate(desplazamiento, -lado * e.ancho, {
        ...RESORTE_LAYOUT,
        velocity: velocidad,
        restDelta: 0.5,
        restSpeed: 5,
        onComplete: ir,
      });
    } else {
      e.anim = animate(desplazamiento, 0, {
        ...RESORTE_REGRESO,
        velocity: velocidad,
        restDelta: 0.5,
        restSpeed: 5,
        onComplete: () => {
          e.anim = null;
          e.siguiendo = false;
          fondoPestanaDeslizado.set(0);
        },
      });
    }
  };

  const alBajar = (ev: React.PointerEvent<HTMLDivElement>) => {
    const e = g.current;
    if (ev.pointerType !== 'touch' || !ev.isPrimary || indice < 0 || e.confirmando) return;
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (ev.clientX <= BORDE_ATRAS_PX) return; // la franja del borde es del gesto de «atrás»
    const objetivo = ev.target as Element;
    if (objetivo.closest(NO_DESLIZAR)) return;
    if (marco.current && dentroDeScrollHorizontal(objetivo, marco.current)) return;
    const seleccion = window.getSelection();
    if (seleccion && !seleccion.isCollapsed) return;

    // Si el regreso de un gesto anterior sigue en curso, se toma desde donde va.
    e.anim?.stop();
    e.anim = null;
    e.id = ev.pointerId;
    e.fase = 'espera';
    e.x0 = ev.clientX;
    e.y0 = ev.clientY;
    e.base = desplazamiento.get();
    e.muestras = [{ t: ev.timeStamp, x: ev.clientX }];
  };

  const alMover = (ev: React.PointerEvent<HTMLDivElement>) => {
    const e = g.current;
    if (ev.pointerId !== e.id) return;
    if (e.fase === 'espera') {
      const dx = ev.clientX - e.x0;
      const dy = ev.clientY - e.y0;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < UMBRAL_PX) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        e.fase = 'vertical'; // gana el scroll de la página
        return;
      }
      e.fase = 'horizontal';
      e.origenX = ev.clientX - Math.sign(dx) * UMBRAL_PX; // sin salto al empezar
      e.ancho = marco.current?.clientWidth ?? window.innerWidth;
      e.siguiendo = true;
      e.lado = 0;
      marco.current?.setPointerCapture(ev.pointerId);
    }
    if (e.fase !== 'horizontal') return;

    const bruto = e.base + ev.clientX - e.origenX;
    const lado = bruto < 0 ? 1 : -1;
    const destino = indice + lado;
    const hayVecino = destino >= 0 && destino < menu.length;
    if (lado !== e.lado) {
      e.lado = lado;
      e.distancia = hayVecino ? distanciaEntrePestanas(menu[destino].ruta) : 0;
      setVecina(hayVecino ? { desde: pathname, indice: destino } : null);
    }
    e.muestras.push({ t: ev.timeStamp, x: ev.clientX });
    if (e.muestras.length > 8) e.muestras.shift();
    desplazamiento.set(aplicarElasticidad(bruto, e.ancho, hayVecino));
  };

  const alSoltar = (ev: React.PointerEvent<HTMLDivElement>, cancelado: boolean) => {
    const e = g.current;
    if (ev.pointerId !== e.id) return;
    e.id = -1;
    if (e.fase !== 'horizontal') {
      e.fase = 'inactivo';
      return;
    }
    // El dedo que arrastró no debe «tocar» lo que quedó debajo al levantarse.
    const frenar = (c: Event) => c.stopPropagation();
    window.addEventListener('click', frenar, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener('click', frenar, { capture: true }), 80);
    soltar(cancelado ? 0 : velocidadDe(e.muestras));
  };

  if (indice < 0) return <>{children}</>;

  const verVecina = vecina !== null && vecina.desde === pathname ? menu[vecina.indice] : null;

  return (
    <div
      ref={marco}
      onPointerDown={alBajar}
      onPointerMove={alMover}
      onPointerUp={(ev) => alSoltar(ev, false)}
      onPointerCancel={(ev) => alSoltar(ev, true)}
      className="relative overflow-x-clip [touch-action:pan-y]"
    >
      <m.div style={{ x: desplazamiento }}>{children}</m.div>
      {verVecina && (
        <m.div
          aria-hidden
          {...{ inert: '' }}
          style={{ x: xVecina }}
          className="absolute inset-x-0 top-0 min-h-full bg-key-blanco pointer-events-none"
        >
          <VistaPrevia texto={verVecina.texto} />
        </m.div>
      )}
    </div>
  );
};
