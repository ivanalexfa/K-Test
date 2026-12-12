import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, m, useMotionValue, usePresence, type AnimationPlaybackControls } from 'motion/react';
import { useMovimiento } from './contexto';
import { entradaTerminada } from './foco';
import { estadoDe, medirGeometria, type Geometria } from './geometria';
import { ORIGEN, RESORTE_LAYOUT } from './transiciones';
import { variantesPantalla } from './variantes';

/** Si el resorte no llega a terminar (pestaña en segundo plano), la pantalla no se queda colgada. */
const SEGURO_MS = 1500;

/**
 * Espera a que se pinte el primer cuadro y entonces empieza. Si la pantalla nueva pesa y el
 * primer cuadro tarda, un resorte iniciado antes ya habría gastado su tiempo y saltaría al final.
 */
function despuesDelPrimerCuadro(accion: () => void): () => void {
  let segundo = 0;
  const primero = requestAnimationFrame(() => {
    segundo = requestAnimationFrame(accion);
  });
  return () => {
    cancelAnimationFrame(primero);
    cancelAnimationFrame(segundo);
  };
}

/**
 * Una pantalla que entra y sale. Va como hija directa de `AnimatePresence`. Mientras sale
 * queda `inert` y oculta a los lectores de pantalla: no puede recibir foco ni duplicar títulos.
 *
 * Si se abrió desde algo que se tocó (`data-origen`), la propia pantalla crece desde esa caja
 * hasta ocupar su sitio; al volver, la que sale se encoge hasta ella como una miniatura. Una
 * sola variable `p` (0 = sobre la caja, 1 = completa) con un resorte lo mueve todo, así que
 * si llega otra navegación a mitad, el resorte sigue desde el valor y la velocidad actuales.
 */
// `popLayout` mide la pantalla que sale con un ref, así que el componente lo reenvía.
export const PantallaAnimada = React.forwardRef<
  HTMLDivElement,
  { zona: string; children: React.ReactNode }
>(function PantallaAnimada({ zona, children }, refExterno) {
  const movimiento = useMovimiento();
  const [presente, quitar] = usePresence();
  // Cómo llegó esta pantalla: se fija al montarse y no cambia cuando llegan otros cambios de ruta.
  const [alEntrar] = useState(movimiento.origen);
  const [origenEntrada] = useState(movimiento.datosOrigen);
  const desde = alEntrar === 'desde-origen' && origenEntrada !== null;
  const [encima, setEncima] = useState(desde);
  // Señal estable para pruebas y lectores: la entrada ya terminó y la pantalla está en su sitio.
  const [lista, setLista] = useState(false);

  const el = useRef<HTMLDivElement | null>(null);
  const ponerRef = (nodo: HTMLDivElement | null) => {
    el.current = nodo;
    if (typeof refExterno === 'function') refExterno(nodo);
    else if (refExterno) refExterno.current = nodo;
  };

  const p = useMotionValue(desde ? 0 : 1);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const escala = useMotionValue(1);
  const recorte = useMotionValue('none');
  const opacidad = useMotionValue(desde ? 0 : 1);
  const geometria = useRef<Geometria | null>(null);
  const entrando = useRef(true);
  const controles = useRef<AnimationPlaybackControls | null>(null);

  // El avance `p` se traduce a transform, recorte y opacidad en cada cambio.
  useLayoutEffect(() => {
    const aplicar = (valor: number) => {
      if (!geometria.current) return;
      const e = estadoDe(geometria.current, valor, entrando.current, ORIGEN.contenido);
      x.set(e.x);
      y.set(e.y);
      escala.set(e.escala);
      recorte.set(e.recorte);
      opacidad.set(e.opacidad);
    };
    return p.on('change', aplicar);
  }, [p, x, y, escala, recorte, opacidad]);

  // Al abrir: mide, se pone sobre la caja tocada y crece hasta su sitio.
  useLayoutEffect(() => {
    if (!desde || !origenEntrada || !el.current) return;
    if (window.scrollY > 0) window.scrollTo(0, 0);
    geometria.current = medirGeometria(el.current, origenEntrada);
    entrando.current = true;
    p.set(0);
    const e = estadoDe(geometria.current, 0, true, ORIGEN.contenido);
    x.set(e.x);
    y.set(e.y);
    escala.set(e.escala);
    recorte.set(e.recorte);
    opacidad.set(e.opacidad);
    const seguro = window.setTimeout(() => {
      controles.current?.complete();
    }, SEGURO_MS);
    const cancelar = despuesDelPrimerCuadro(() => {
      controles.current = animate(p, 1, {
        ...RESORTE_LAYOUT,
        restDelta: 0.004,
        restSpeed: 0.05,
        onComplete: () => {
          window.clearTimeout(seguro);
          p.set(1);
          setEncima(false);
          setLista(true);
          entradaTerminada();
        },
      });
    });
    return () => {
      cancelar();
      window.clearTimeout(seguro);
      controles.current?.stop();
    };
    // Solo al montarse: lo que cambie después no reinicia la apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Al salir hacia el origen: la misma pantalla se encoge hasta la caja tocada.
  const volviendo = !presente && movimiento.origen === 'hacia-origen' && movimiento.datosOrigen !== null;
  useLayoutEffect(() => {
    if (!volviendo || !el.current || !movimiento.datosOrigen) return;
    // Si se interrumpe una apertura, se sigue desde donde va; si no, se mide ahora.
    if (!geometria.current || p.get() >= 1) {
      geometria.current = medirGeometria(el.current, movimiento.datosOrigen);
    }
    entrando.current = false;
    setEncima(true);
    const terminar = () => quitar?.();
    const seguro = window.setTimeout(terminar, SEGURO_MS);
    const empezar = () => {
      controles.current?.stop();
      controles.current = animate(p, 0, {
        ...RESORTE_LAYOUT,
        restDelta: 0.004,
        restSpeed: 0.05,
        onComplete: () => {
          window.clearTimeout(seguro);
          terminar();
        },
      });
    };
    // Una apertura en curso se retoma al instante (conserva la velocidad); si no, tras el primer cuadro.
    const cancelar = p.get() < 1 ? (empezar(), () => {}) : despuesDelPrimerCuadro(empezar);
    return () => {
      cancelar();
      window.clearTimeout(seguro);
    };
    // Se dispara una vez, cuando la pantalla empieza a salir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volviendo]);

  // Las demás salidas las anima la variante `salir`: aquí no hay nada más que esperar.
  useLayoutEffect(() => {
    if (!presente && !volviendo) quitar?.();
  }, [presente, volviendo, quitar]);

  // Si la variante no llega a animar (p. ej. un diseño que ya está en su sitio al cargar) no hay
  // `onAnimationComplete`: pasado el margen de seguridad la pantalla se da por lista.
  useEffect(() => {
    if (desde) return;
    const id = window.setTimeout(() => setLista(true), SEGURO_MS);
    return () => window.clearTimeout(id);
  }, [desde]);

  const saliendo = presente ? {} : { inert: '', 'aria-hidden': true };

  return (
    <m.div
      ref={ponerRef}
      data-pantalla={zona}
      data-transicion-estado={!presente ? 'saliendo' : lista ? 'listo' : 'entrando'}
      data-transicion={alEntrar ?? undefined}
      data-saliendo={!presente ? (movimiento.origen ?? undefined) : undefined}
      custom={movimiento}
      variants={variantesPantalla}
      initial="entrar"
      animate="visible"
      exit="salir"
      onAnimationComplete={(definicion) => {
        if (definicion === 'visible' && !desde) {
          setLista(true);
          entradaTerminada();
        }
      }}
      style={{
        originX: 0,
        originY: 0,
        x,
        y,
        scale: escala,
        clipPath: recorte,
        opacity: opacidad,
        position: encima ? 'relative' : undefined,
        zIndex: encima ? (volviendo ? 5 : 1) : undefined,
      }}
      {...saliendo}
    >
      {children}
    </m.div>
  );
});
