import { profundidad } from './direccion';
import { escalaActual } from './peso';

/**
 * Registro de orígenes para la transformación de contenedor (como al abrir una app en iOS):
 * lo que se toca (`data-origen`) guarda su caja y su radio antes de navegar, y la pantalla
 * real crece desde ahí. Al terminar o volver, se encoge hacia esa misma caja.
 */
export type ModoOrigen = 'desde-origen' | 'hacia-origen';

export interface Origen {
  /** Caja del elemento tocado, en coordenadas de la ventana. */
  rect: { top: number; left: number; width: number; height: number };
  /** Radio de las esquinas en px. */
  radio: number;
  /** Cómo se ve lo tocado: la superficie con la que arranca la ventana («el botón se vuelve la pantalla»). */
  aspecto: {
    fondo: string;
    color: string;
    /** Etiqueta del botón; vacía si lo tocado no es un botón corto. */
    texto: string;
    tamano: string;
    peso: string;
    familia: string;
    espaciado: string;
  };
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

/** La caja del elemento sin el hundimiento de la pulsación (`peso.ts`), que sigue soltándose al hacer clic. */
function cajaSinPulsacion(el: HTMLElement): DOMRect {
  const c = el.getBoundingClientRect();
  const s = escalaActual(el);
  if (s === 1) return c;
  const ancho = c.width / s;
  const alto = c.height / s;
  return new DOMRect(c.left + (c.width - ancho) / 2, c.top + (c.height - alto) / 2, ancho, alto);
}

function alHacerClic(e: MouseEvent): void {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-origen]');
  if (!el) return;
  const caja = cajaSinPulsacion(el);
  if (caja.width === 0 || caja.height === 0) return;
  const radio = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, Math.min(caja.width, caja.height) / 2);
  const estilo = getComputedStyle(el);
  const texto = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const transparente = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
  const fondo = transparente(estilo.backgroundColor)
    ? transparente(getComputedStyle(document.body).backgroundColor)
      ? document.documentElement.dataset.tema === 'oscuro'
        ? '#0b0b0c'
        : '#ffffff'
      : getComputedStyle(document.body).backgroundColor
    : estilo.backgroundColor;
  pendiente = {
    origen: {
      rect: { top: caja.top, left: caja.left, width: caja.width, height: caja.height },
      radio,
      aspecto: {
        fondo,
        color: estilo.color,
        texto: texto.length <= 40 ? texto : '',
        tamano: estilo.fontSize,
        peso: estilo.fontWeight,
        familia: estilo.fontFamily,
        espaciado: estilo.letterSpacing,
      },
    },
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
