import { useEffect, useRef, useState } from 'react';
import { useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import { useLocation } from 'react-router';

/** Alto de la barra de arriba en el celular (h-16). */
const ALTO_BARRA = 64;
/** Cuántos px antes de llegar a la barra empieza el título grande a encogerse. */
const RECORRIDO = 44;

const esCelular = () => window.matchMedia('(max-width: 767.98px)').matches;

/** El título de la pantalla que está (o está entrando) en el contenido del portal. */
function tituloActual(): HTMLElement | null {
  const todos = document.querySelectorAll<HTMLElement>('#contenido h1');
  return todos.length ? todos[todos.length - 1] : null;
}

/**
 * Título grande que se encoge hacia la barra de arriba (celular). El `h1` de la página sigue
 * siendo el único para los lectores de pantalla; mientras la página sube, él se achica y se
 * desvanece (solo `transform` y `opacity`, sin saltos de layout) y la barra muestra el mismo
 * texto (copia con `aria-hidden`). Devuelve el texto y los valores de Motion de la copia.
 * Skill `apple-design` (títulos grandes) y DESIGN §9.
 */
export function useTituloGrande() {
  const { pathname } = useLocation();
  const [texto, setTexto] = useState('');
  const { scrollY } = useScroll();
  // Dónde termina el título (en coordenadas de la página, sin transformaciones).
  const fondo = useRef<number | null>(null);
  const objetivo = useRef<HTMLElement | null>(null);

  const progreso = useMotionValue(0);
  const calcular = (scroll: number) => {
    if (!esCelular()) return 0;
    if (fondo.current === null) medir();
    if (fondo.current === null) return 0;
    const restante = fondo.current - scroll - ALTO_BARRA; // px que le faltan al título para tocar la barra
    return Math.max(0, Math.min(1, 1 - restante / RECORRIDO));
  };
  const opacidad = progreso;
  const y = useTransform(progreso, [0, 1], [10, 0]);

  function medir() {
    const h1 = tituloActual();
    if (!h1) {
      fondo.current = null;
      return;
    }
    const previo = { t: h1.style.transform, o: h1.style.opacity };
    h1.style.transform = '';
    h1.style.opacity = '';
    fondo.current = h1.getBoundingClientRect().bottom + window.scrollY;
    h1.style.transform = previo.t;
    h1.style.opacity = previo.o;
  }

  function aplicar(p: number) {
    const h1 = tituloActual();
    if (objetivo.current && objetivo.current !== h1) {
      objetivo.current.style.transform = '';
      objetivo.current.style.opacity = '';
    }
    objetivo.current = h1;
    if (!h1) return;
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (p <= 0) {
      h1.style.transform = '';
      h1.style.opacity = '';
      return;
    }
    h1.style.transformOrigin = 'left center';
    h1.style.transform = reducir ? '' : `translateY(${(-p * 4).toFixed(2)}px) scale(${(1 - 0.14 * p).toFixed(3)})`;
    h1.style.opacity = String(1 - p);
  }

  useMotionValueEvent(scrollY, 'change', (scroll) => progreso.set(calcular(scroll)));
  useMotionValueEvent(progreso, 'change', aplicar);

  // Al cambiar de pantalla, o cuando el contenido cambia (llega el nombre, termina la entrada), se vuelve a leer.
  useEffect(() => {
    let espera = 0;
    const leer = () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(() => {
        const h1 = tituloActual();
        setTexto(h1?.textContent?.trim() ?? '');
        medir();
        progreso.set(calcular(window.scrollY));
        aplicar(progreso.get());
      }, 60);
    };
    leer();
    const contenido = document.getElementById('contenido');
    const observador = new MutationObserver(leer);
    if (contenido) observador.observe(contenido, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', leer);
    const tarde = window.setTimeout(leer, 600);
    return () => {
      window.clearTimeout(espera);
      window.clearTimeout(tarde);
      observador.disconnect();
      window.removeEventListener('resize', leer);
    };
    // medir, calcular y aplicar solo usan refs y `progreso`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return { texto, opacidad, y };
}
