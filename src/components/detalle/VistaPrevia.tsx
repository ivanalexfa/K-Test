import React, { useCallback, useEffect, useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { animate, m, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { EASE_KEY_SALIDA, RESORTE_LAYOUT, TRANSICION_REDUCIDA } from '../../movimiento/transiciones';

/** Caja de la fila de la que sale la vista previa, en coordenadas de la ventana. */
export interface Caja {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ControlesVista {
  /** Cierra encogiéndose hasta la fila. */
  cerrar: () => void;
  /** Cierra al instante, para cuando la acción navega a otra pantalla. */
  cerrarYa: () => void;
}

interface Props {
  caja: Caja;
  titulo: string;
  /** Quién recibe el foco al cerrar (la fila o el botón «Ver detalle»). */
  devolverFoco: HTMLElement | null;
  onCerrar: () => void;
  /** Se abrió mientras el dedo seguía en la pantalla: el clic al soltarlo no debe activar nada de la tarjeta. */
  soltarPrimero?: boolean;
  children: React.ReactNode;
  acciones: (controles: ControlesVista) => React.ReactNode;
}

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Arrastre hacia abajo que cierra, y velocidad (px/ms) que lo cierra aunque sea corto. */
const DISTANCIA_CIERRE = 110;
const VELOCIDAD_CIERRE = 0.6;
/** Tiempo tras abrir en que un toque sobre el fondo se ignora (es el mismo dedo que mantenía). */
const GRACIA_MS = 250;

const ENFOCABLES = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';

/** Pasa los controles a las acciones de la fila (como componente, para no leer refs al renderizar). */
const Acciones: React.FC<{
  render: Props['acciones'];
  alCerrar: (modo: 'origen' | 'abajo' | 'ya') => void;
}> = ({ render, alCerrar }) => <>{render({ cerrar: () => alCerrar('origen'), cerrarYa: () => alCerrar('ya') })}</>;

/**
 * Vista previa flotante de una fila: una tarjeta que crece desde la fila con el resorte de Key,
 * el fondo oscurecido y el detalle con sus acciones. Se cierra tocando afuera, con Escape o
 * deslizándola hacia abajo (el dedo la mueve 1:1; se cierra por distancia o por velocidad).
 * Es un diálogo modal: el resto de la página queda inerte y el foco vuelve a quien la abrió.
 * Con «reducir movimiento» solo hay fundidos.
 */
export const VistaPrevia: React.FC<Props> = ({ caja, titulo, devolverFoco, onCerrar, soltarPrimero = false, children, acciones }) => {
  const idTitulo = useId();
  const reducir = useReducedMotion() ?? false;
  const tarjeta = useRef<HTMLDivElement>(null);
  const abiertaEn = useRef(0);
  const cerrando = useRef(false);
  const terminado = useRef(false);
  const bloquearClics = useRef(soltarPrimero);
  // De dónde sale: desplazamiento y escala de la tarjeta cuando solo es la fila.
  const salto = useRef({ dx: 0, dy: 0, sx: 1, sy: 1 });

  const p = useMotionValue(0); // 0 = sobre la fila, 1 = en su sitio
  const salida = useMotionValue(1); // 1 = visible; baja al cerrar deslizando o con fundido
  const arrastre = useMotionValue(0);

  const x = useTransform(() => (1 - p.get()) * salto.current.dx);
  const y = useTransform(() => (1 - p.get()) * salto.current.dy + arrastre.get());
  const escalaX = useTransform(() => 1 - (1 - p.get()) * (1 - salto.current.sx));
  const escalaY = useTransform(() => 1 - (1 - p.get()) * (1 - salto.current.sy));
  const opacidadTarjeta = useTransform(
    () => limitar(reducir ? p.get() : p.get() / 0.5, 0, 1) * salida.get(),
  );
  const opacidadFondo = useTransform(
    () => limitar(p.get(), 0, 1) * salida.get() * (1 - limitar(arrastre.get() / 700, 0, 0.5)),
  );

  const terminar = useCallback(() => {
    if (terminado.current) return;
    terminado.current = true;
    onCerrar();
  }, [onCerrar]);

  const cerrar = useCallback(
    (modo: 'origen' | 'abajo' | 'ya' = 'origen') => {
      if (cerrando.current) return;
      cerrando.current = true;
      if (modo === 'ya') {
        terminar();
        return;
      }
      window.setTimeout(terminar, 600); // seguro: si la animación no corre, se cierra igual
      if (reducir) {
        animate(salida, 0, TRANSICION_REDUCIDA).then(terminar);
      } else if (modo === 'abajo') {
        animate(arrastre, window.innerHeight, { duration: 0.24, ease: EASE_KEY_SALIDA });
        animate(salida, 0, { duration: 0.24, ease: 'easeIn' }).then(terminar);
      } else {
        animate(p, 0, { duration: 0.22, ease: EASE_KEY_SALIDA }).then(terminar);
      }
    },
    [arrastre, p, reducir, salida, terminar],
  );

  // Al abrir: mide dónde quedará la tarjeta y la hace crecer desde la fila.
  useLayoutEffect(() => {
    const el = tarjeta.current;
    if (!el) return;
    if (!reducir) {
      const r = el.getBoundingClientRect();
      salto.current = {
        dx: caja.left + caja.width / 2 - (r.left + r.width / 2),
        dy: caja.top + caja.height / 2 - (r.top + r.height / 2),
        sx: limitar(caja.width / r.width, 0.3, 1),
        sy: limitar(caja.height / r.height, 0.15, 1),
      };
    }
    abiertaEn.current = performance.now();
    el.focus({ preventScroll: true });
    const control = animate(p, 1, reducir ? TRANSICION_REDUCIDA : RESORTE_LAYOUT);
    return () => control.stop();
    // Solo al montarse: la caja y el movimiento reducido se fijan al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El dedo que mantenía puede quedar sobre un botón de la tarjeta: su clic al soltar se ignora.
  useEffect(() => {
    if (!soltarPrimero) return;
    let espera: number | undefined;
    const alSoltar = () => {
      espera = window.setTimeout(() => (bloquearClics.current = false), 350);
    };
    document.addEventListener('pointerup', alSoltar, { capture: true, once: true });
    document.addEventListener('pointercancel', alSoltar, { capture: true, once: true });
    return () => {
      document.removeEventListener('pointerup', alSoltar, { capture: true });
      document.removeEventListener('pointercancel', alSoltar, { capture: true });
      window.clearTimeout(espera);
    };
  }, [soltarPrimero]);

  // Modal: lo de atrás queda inerte; al cerrar se devuelve el foco.
  useEffect(() => {
    const raiz = document.getElementById('root');
    raiz?.setAttribute('inert', '');
    return () => {
      raiz?.removeAttribute('inert');
      devolverFoco?.focus({ preventScroll: true });
    };
  }, [devolverFoco]);

  // Escape cierra; Tab se queda dentro de la tarjeta.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrar();
        return;
      }
      if (e.key !== 'Tab' || !tarjeta.current) return;
      const dentro = Array.from(tarjeta.current.querySelectorAll<HTMLElement>(ENFOCABLES));
      if (dentro.length === 0) {
        e.preventDefault();
        return;
      }
      const primero = dentro[0];
      const ultimo = dentro[dentro.length - 1];
      const activo = document.activeElement;
      if (e.shiftKey && (activo === primero || activo === tarjeta.current)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && activo === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [cerrar]);

  // Deslizar hacia abajo: la tarjeta sigue al dedo 1:1 (hacia arriba cuesta más).
  const gesto = useRef<{ y0: number; ultimoY: number; ultimoT: number; velocidad: number; activo: boolean } | null>(null);
  const alBajar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cerrando.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    gesto.current = { y0: e.clientY, ultimoY: e.clientY, ultimoT: e.timeStamp, velocidad: 0, activo: false };
  };
  const alMover = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesto.current;
    if (!g || cerrando.current) return;
    const dy = e.clientY - g.y0;
    if (!g.activo) {
      if (Math.abs(dy) < 6) return;
      g.activo = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const dt = Math.max(1, e.timeStamp - g.ultimoT);
    g.velocidad = (e.clientY - g.ultimoY) / dt;
    g.ultimoY = e.clientY;
    g.ultimoT = e.timeStamp;
    arrastre.set(dy > 0 ? dy : dy * 0.15);
  };
  const alSoltar = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesto.current;
    gesto.current = null;
    if (!g?.activo || cerrando.current) return;
    // Si el dedo se quedó quieto antes de soltar, ya no lleva velocidad.
    if (e.timeStamp - g.ultimoT > 100) g.velocidad = 0;
    if (arrastre.get() > DISTANCIA_CIERRE || g.velocidad > VELOCIDAD_CIERRE) cerrar('abajo');
    else animate(arrastre, 0, RESORTE_LAYOUT);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClickCapture={(e) => {
        if (!bloquearClics.current) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <m.div
        aria-hidden="true"
        className="absolute inset-0 touch-none bg-key-fijo-negro/55 oscuro:bg-key-fijo-negro/75"
        style={{ opacity: opacidadFondo }}
        onPointerDown={() => {
          if (performance.now() - abiertaEn.current > GRACIA_MS) cerrar();
        }}
      />
      <m.div
        ref={tarjeta}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        style={{ x, y, scaleX: escalaX, scaleY: escalaY, opacity: opacidadTarjeta }}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        className="relative w-full max-w-[26rem] touch-none border-[0.8px] border-key-linea bg-key-blanco oscuro:bg-[#1b1c1f] outline-none"
      >
        <div aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-key-negro/25" />
        <div className="px-6 pb-6 pt-3">
          <h2 id={idTitulo} className="text-xl font-semibold leading-7 text-key-tinta text-balance">
            {titulo}
          </h2>
          {children}
          <div className="mt-6 flex flex-wrap gap-3">
            <Acciones render={acciones} alCerrar={cerrar} />
          </div>
        </div>
      </m.div>
    </div>,
    document.body,
  );
};
