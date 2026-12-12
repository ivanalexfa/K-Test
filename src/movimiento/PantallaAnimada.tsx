import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, m, motionValue, useMotionValue, usePresence, type AnimationPlaybackControls } from 'motion/react';
import { useMovimiento } from './contexto';
import { entradaTerminada } from './foco';
import { estadoDe, estiloActual, medirGeometria, profundidadDe, type Geometria } from './geometria';
import { RESORTE_VENTANA_IOS, RESORTE_VENTANA_MACOS } from './transiciones';
import { variantesPantalla } from './variantes';

/** Si el resorte no llega a terminar (pestaña en segundo plano), la pantalla no se queda colgada. */
const SEGURO_MS = 1500;

/** Avance de la ventana que se abre o se cierra: la pantalla de debajo lo sigue para dar profundidad. */
const apertura = motionValue(1);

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
  const [estilo] = useState(estiloActual);
  const desde = alEntrar === 'desde-origen' && origenEntrada !== null;
  const [encima, setEncima] = useState(desde);
  // Pantalla de debajo: la que se queda atrás mientras la ventana se abre, o la que reaparece al cerrarse.
  const [bajoEntrando, setBajoEntrando] = useState(alEntrar === 'hacia-origen' && origenEntrada !== null);
  const bajoSaliendo = !presente && movimiento.origen === 'desde-origen' && movimiento.datosOrigen !== null;
  const [fondo] = useState(() => {
    const c = typeof document === 'undefined' ? '' : getComputedStyle(document.body).backgroundColor;
    return !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c) ? (document.documentElement.dataset.tema === 'oscuro' ? '#0b0b0c' : '#ffffff') : c;
  });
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
  const origenX = useMotionValue('0px');
  const origenY = useMotionValue('0px');
  const recorte = useMotionValue('none');
  const opacidad = useMotionValue(1);
  const superficie = useMotionValue(desde ? 1 : 0);
  const etiqueta = useMotionValue(1);
  const sombra = useMotionValue('none');
  const radio = useMotionValue('0px');
  const velo = useMotionValue(0);
  const centro = useMotionValue('0px');
  const centroY = useMotionValue('0px');
  const geometria = useRef<Geometria | null>(null);
  const controles = useRef<AnimationPlaybackControls | null>(null);

  const resorte = estilo === 'ios' ? RESORTE_VENTANA_IOS : RESORTE_VENTANA_MACOS;

  const poner = (e: ReturnType<typeof estadoDe>) => {
    x.set(e.x);
    y.set(e.y);
    escala.set(e.escala);
    origenX.set(`${e.origenX}px`);
    origenY.set(`${e.origenY}px`);
    recorte.set(e.recorte);
    opacidad.set(e.opacidad);
    superficie.set(e.superficie);
    etiqueta.set(e.etiqueta);
    sombra.set(e.sombra);
    radio.set(e.radio);
  };

  // El avance `p` se traduce a transform, recorte, opacidad y sombra en cada cambio.
  useLayoutEffect(() => {
    return p.on('change', (valor) => {
      if (!geometria.current) return;
      poner(estadoDe(geometria.current, valor));
      apertura.set(valor);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  // Al abrir: mide, se pone sobre la caja tocada y crece hasta su sitio.
  useLayoutEffect(() => {
    if (!desde || !origenEntrada || !el.current) return;
    if (window.scrollY > 0) window.scrollTo(0, 0);
    geometria.current = medirGeometria(el.current, origenEntrada, estilo);
    const g = geometria.current;
    centro.set(`${(g.marco.left + g.marco.right) / 2 - g.reposo.left}px`);
    centroY.set(`${(g.marco.top + g.marco.bottom) / 2 - g.reposo.top}px`);
    p.set(0);
    apertura.set(0);
    poner(estadoDe(g, 0));
    const seguro = window.setTimeout(() => {
      controles.current?.complete();
    }, SEGURO_MS);
    const cancelar = despuesDelPrimerCuadro(() => {
      controles.current = animate(p, 1, {
        ...resorte,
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
    const o = movimiento.datosOrigen;
    // Si se interrumpe una apertura, se sigue desde donde va; si no, se mide ahora.
    if (!geometria.current || p.get() >= 1) {
      geometria.current = medirGeometria(el.current, o, estilo);
    }
    const g = geometria.current;
    centro.set(`${(g.marco.left + g.marco.right) / 2 - g.reposo.left}px`);
    centroY.set(`${(g.marco.top + g.marco.bottom) / 2 - g.reposo.top}px`);
    setEncima(true);
    const terminar = () => quitar?.();
    const seguro = window.setTimeout(terminar, SEGURO_MS);
    const empezar = () => {
      controles.current?.stop();
      controles.current = animate(p, 0, {
        ...resorte,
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

  // Profundidad: la pantalla de debajo se achica un poco (iOS) y se oscurece mientras la ventana está abierta.
  const siguiendo = bajoSaliendo || (bajoEntrando && alEntrar === 'hacia-origen');
  useLayoutEffect(() => {
    const o = bajoSaliendo ? movimiento.datosOrigen : origenEntrada;
    if (!siguiendo || !o || !el.current) return;
    const caja = el.current.getBoundingClientRect();
    origenX.set(`${o.rect.left + o.rect.width / 2 - caja.left}px`);
    origenY.set(`${o.rect.top + o.rect.height / 2 - caja.top}px`);
    const aplicar = (v: number) => {
      const d = profundidadDe(estilo, v);
      escala.set(d.escala);
      velo.set(d.velo);
    };
    aplicar(apertura.get());
    const parar = apertura.on('change', (v) => {
      aplicar(v);
      if (bajoSaliendo && v >= 0.995) quitar?.();
      if (!bajoSaliendo && v <= 0.001) {
        escala.set(1);
        velo.set(0);
        setBajoEntrando(false);
      }
    });
    const seguro = bajoSaliendo ? window.setTimeout(() => quitar?.(), SEGURO_MS) : undefined;
    return () => {
      parar();
      window.clearTimeout(seguro);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siguiendo]);

  // Las demás salidas las anima la variante `salir`: aquí no hay nada más que esperar.
  useLayoutEffect(() => {
    if (!presente && !volviendo && !bajoSaliendo) quitar?.();
  }, [presente, volviendo, bajoSaliendo, quitar]);

  // Si la variante no llega a animar (p. ej. un diseño que ya está en su sitio al cargar) no hay
  // `onAnimationComplete`: pasado el margen de seguridad la pantalla se da por lista.
  useEffect(() => {
    if (desde) return;
    const id = window.setTimeout(() => setLista(true), SEGURO_MS);
    return () => window.clearTimeout(id);
  }, [desde]);

  const saliendo = presente ? {} : { inert: '', 'aria-hidden': true };
  const conEstilo = alEntrar !== null || (!presente && movimiento.origen !== null);
  const ventanaIos = encima && estilo === 'ios';
  const aspecto = (origenEntrada ?? movimiento.datosOrigen)?.aspecto;

  return (
    <m.div
      ref={ponerRef}
      data-pantalla={zona}
      data-transicion-estado={!presente ? 'saliendo' : lista ? 'listo' : 'entrando'}
      data-transicion={alEntrar ?? undefined}
      data-estilo={conEstilo ? estilo : undefined}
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
        originX: origenX,
        originY: origenY,
        x,
        y,
        scale: escala,
        clipPath: recorte,
        opacity: opacidad,
        boxShadow: encima ? sombra : undefined,
        borderRadius: encima && estilo === 'macos' ? radio : undefined,
        overflow: encima && estilo === 'macos' ? 'clip' : undefined,
        backgroundColor: encima ? fondo : undefined,
        position: encima || (bajoEntrando && alEntrar === 'hacia-origen') ? 'relative' : undefined,
        zIndex: encima ? (volviendo ? 5 : 1) : undefined,
      }}
      {...saliendo}
    >
      {children}
      {ventanaIos && aspecto && (
        <m.div
          aria-hidden="true"
          data-superficie-origen=""
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 70,
            pointerEvents: 'none',
            backgroundColor: aspecto.fondo,
            opacity: superficie,
          }}
        >
          {aspecto.texto && (
            <m.span
              style={{
                position: 'absolute',
                left: centro,
                top: centroY,
                x: '-50%',
                y: '-50%',
                scale: etiqueta,
                whiteSpace: 'nowrap',
                color: aspecto.color,
                fontSize: aspecto.tamano,
                fontWeight: aspecto.peso,
                fontFamily: aspecto.familia,
                letterSpacing: aspecto.espaciado,
              }}
            >
              {aspecto.texto}
            </m.span>
          )}
        </m.div>
      )}
      {(bajoSaliendo || bajoEntrando) && (
        <m.div
          aria-hidden="true"
          data-velo-profundidad=""
          style={{ position: 'absolute', inset: 0, zIndex: 60, pointerEvents: 'none', backgroundColor: '#000', opacity: velo }}
        />
      )}
    </m.div>
  );
});
