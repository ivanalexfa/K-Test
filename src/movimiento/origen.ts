import { profundidad } from './direccion';

/**
 * Registro de orígenes para la transformación de contenedor (como al abrir una app en iOS):
 * lo que se toca (`data-origen`) guarda su caja y su color antes de navegar, y la pantalla
 * nueva crece desde ahí. Al terminar o volver, se hace al revés hacia esa misma caja.
 */
export type ModoOrigen = 'desde-origen' | 'hacia-origen';

export interface Origen {
  /** Caja del elemento tocado, en coordenadas de la ventana. */
  rect: { top: number; left: number; width: number; height: number };
  /** Color de lo que se tocó. */
  fondo: string;
  /** Color del fantasma que crece (por defecto el mismo que `fondo`). */
  color: string;
  /** Radio de las esquinas en px. */
  radio: number;
}

export interface DecisionOrigen {
  modo: ModoOrigen;
  origen: Origen;
}

/** Cuánto tiempo vale un toque: la navegación tiene que llegar enseguida. */
const VIGENCIA_MS = 1200;

let pendiente: { origen: Origen; usado: boolean } | null = null;
let temporizador: ReturnType<typeof setTimeout> | undefined;
/** Lo que se abrió desde un origen: la ruta, la ruta de la que se salió y la caja tocada. */
let activo: { origen: Origen; abre: string; desde: string } | null = null;
/** La decisión por ubicación, para que repetir el render (StrictMode) dé el mismo resultado. */
const decisiones = new Map<string, DecisionOrigen | null>();

let lienzo: CanvasRenderingContext2D | null | undefined;

/** Convierte cualquier color CSS (rgb, oklab, color-mix…) a `rgba()` con alfa. */
function aRgba(css: string): { texto: string; alfa: number } {
  if (lienzo === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    lienzo = canvas.getContext('2d', { willReadFrequently: true });
  }
  if (!lienzo) return { texto: '#ffffff', alfa: 1 };
  lienzo.clearRect(0, 0, 1, 1);
  lienzo.fillStyle = '#000';
  lienzo.fillStyle = css;
  lienzo.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = lienzo.getImageData(0, 0, 1, 1).data;
  return { texto: `rgb(${r}, ${g}, ${b})`, alfa: a / 255 };
}

/** El primer fondo con color que se ve detrás del elemento. */
function fondoVisible(el: Element): string {
  let actual: Element | null = el;
  while (actual) {
    const { texto, alfa } = aRgba(getComputedStyle(actual).backgroundColor);
    if (alfa > 0.5) return texto;
    actual = actual.parentElement;
  }
  return 'rgb(255, 255, 255)';
}

function alHacerClic(e: MouseEvent): void {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-origen]');
  if (!el) return;
  const caja = el.getBoundingClientRect();
  if (caja.width === 0 || caja.height === 0) return;
  const fondo = fondoVisible(el);
  const color = el.dataset.origenColor ? aRgba(el.dataset.origenColor).texto : fondo;
  const radio = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, Math.min(caja.width, caja.height) / 2);
  pendiente = {
    origen: { rect: { top: caja.top, left: caja.left, width: caja.width, height: caja.height }, fondo, color, radio },
    usado: false,
  };
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    if (pendiente && !pendiente.usado) pendiente = null;
  }, VIGENCIA_MS);
}

/** Escucha los toques sobre elementos con `data-origen`. Devuelve cómo dejar de escuchar. */
export function registrarOrigenes(): () => void {
  document.addEventListener('click', alHacerClic, true);
  return () => document.removeEventListener('click', alHacerClic, true);
}

function sinBarra(ruta: string): string {
  return ruta.length > 1 ? ruta.replace(/\/+$/, '') : ruta;
}

/**
 * Decide si un cambio de ubicación abre una pantalla desde lo que se tocó, vuelve hacia
 * ello o no tiene origen (carga directa, recarga): entonces valen las transiciones de siempre.
 */
export function decidirOrigen(clave: string, desde: string, hasta: string): DecisionOrigen | null {
  if (decisiones.has(clave)) return decisiones.get(clave) ?? null;
  const de = sinBarra(desde);
  const a = sinBarra(hasta);
  let decision: DecisionOrigen | null = null;

  if (pendiente && !pendiente.usado && de !== a) {
    pendiente.usado = true;
    activo = { origen: pendiente.origen, abre: a, desde: de };
    decision = { modo: 'desde-origen', origen: pendiente.origen };
  } else if (activo && de === activo.abre) {
    // Vuelve al sitio del que salió, o termina un examen y pasa a sus resultados.
    const vuelve = a === activo.desde || (profundidad(activo.abre) === 3 && profundidad(a) === 3 && a !== de);
    if (vuelve) decision = { modo: 'hacia-origen', origen: activo.origen };
    activo = null;
  }

  decisiones.set(clave, decision);
  if (decisiones.size > 20) decisiones.delete(decisiones.keys().next().value as string);
  return decision;
}
