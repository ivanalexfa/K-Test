/**
 * Pulsación con peso para todo el sitio (DESIGN §9; skills `apple-design` §1, §3 y §4, y
 * `interrupt-ui`). Un solo controlador delegado en `document`: no hay que envolver cada botón.
 *
 * - Al bajar el puntero (o Espacio/Enter) el elemento se hunde al instante: `scale` y un poco más
 *   oscuro. Al soltar vuelve con un resorte que rebota, el de Key.
 * - Es un resorte propio, no un tween: cada cuadro parte del valor y la velocidad actuales, así
 *   que pulsar, soltar y volver a pulsar nunca salta (interrumpible).
 * - Si el puntero se aleja más de 10 px del elemento, la pulsación se cancela; si vuelve sin
 *   haber soltado, se retoma.
 * - Solo `scale` y `translate` (propiedades de transform individuales, no chocan con `transform`)
 *   y `filter`: no mueve nada del layout.
 * - Con «reducir movimiento» no hay escala ni elevación: solo el cambio de tono.
 * - Con ratón fino, `data-peso="tarjeta"` sube 2 px al pasar el cursor.
 *
 * Opciones por elemento: `data-peso="tarjeta|fila|celda"` elige la intensidad (si falta, sale del
 * tamaño) y `data-sin-peso` lo excluye.
 */

type Nivel = 'celda' | 'boton' | 'fila';

/** Cuánto se encoge cada tipo de elemento al pulsarlo. */
const ESCALA: Record<Nivel, number> = {
  celda: 0.92, // íconos y celdas chicas (cierres, mapa de preguntas, ✕ de descartar)
  boton: 0.96, // pastillas y botones
  fila: 0.985, // filas y tarjetas grandes
};

/** Cuánto se oscurece a pulsación completa (1 = sin cambio). */
const OSCURO = 0.06;
const ALZA_PX = 2;
/** El puntero puede salirse esto sin cancelar la pulsación. */
const HISTERESIS_PX = 10;
/** Aunque el toque sea instantáneo, el hundimiento se ve al menos esto. */
const MINIMO_MS = 70;

/** Hundir: casi crítico, sin rebote, para que se sienta pegado al dedo. */
const RESORTE_BAJA = { rigidez: 900, amort: 58 };
/** Soltar: con el rebote de Key (amortiguación ~0.37). */
const RESORTE_SUBE = { rigidez: 520, amort: 17 };
/** Elevación al pasar el cursor: suave, apenas rebota. */
const RESORTE_ALZA = { rigidez: 420, amort: 30 };

const OBJETIVO =
  'button, a[href], summary, [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="checkbox"], [role="menuitem"], [data-peso]';

interface Canal {
  x: number;
  v: number;
  meta: number;
  rigidez: number;
  amort: number;
}

interface Estado {
  el: HTMLElement;
  /** 0 = suelto, 1 = hundido del todo. Pasa de 0 al soltar: eso es el rebote. */
  press: Canal;
  /** 0 = en reposo, 1 = elevada (cursor encima). */
  alza: Canal;
  escala: number;
  /** Escala que ya tenía por CSS (p. ej. el hover de un botón): la pulsación se multiplica por ella. */
  base: number;
  /** Ya sin movimiento y sin estilos puestos. */
  libre: boolean;
}

const estados = new WeakMap<HTMLElement, Estado>();
const vivos = new Set<Estado>();
let cuadro = 0;
let ultimo = 0;

const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cursorFino = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function nivelDe(el: HTMLElement): Nivel | null {
  const dato = el.dataset.peso;
  if (dato === 'celda') return 'celda';
  if (dato === 'fila' || dato === 'tarjeta') return 'fila';
  if (dato === 'boton') return 'boton';
  const caja = el.getBoundingClientRect();
  if (caja.width === 0 || caja.height === 0) return null;
  // Algo alto (media pantalla) no se encoge: se vería como un temblor de la página.
  if (caja.height > 240) return null;
  if (caja.width <= 52 && caja.height <= 52) return 'celda';
  if (caja.width >= 220 && caja.height >= 56) return 'fila';
  return 'boton';
}

function estadoDe(el: HTMLElement): Estado {
  let e = estados.get(el);
  if (!e) {
    e = {
      el,
      press: { x: 0, v: 0, meta: 0, ...RESORTE_BAJA },
      alza: { x: 0, v: 0, meta: 0, ...RESORTE_ALZA },
      escala: ESCALA.boton,
      base: 1,
      libre: true,
    };
    estados.set(el, e);
  }
  return e;
}

/** Escala actual de un elemento: la usa `origen.ts` para medir su caja sin la pulsación. */
export function escalaActual(el: HTMLElement): number {
  const e = estados.get(el);
  return e && !e.libre ? 1 - (1 - e.escala) * e.press.x : 1;
}

function pintar(e: Estado): void {
  const { el } = e;
  const p = e.press.x;
  const s = reducido() ? 1 : 1 - (1 - e.escala) * p;
  el.style.scale = Math.abs(s - 1) < 0.0004 ? '' : String(s * e.base);
  const oscuro = Math.min(1, Math.max(0, p)) * OSCURO;
  el.style.filter = oscuro < 0.0015 ? '' : `brightness(${1 - oscuro})`;
  const h = reducido() ? 0 : e.alza.x;
  el.style.translate = Math.abs(h) < 0.02 ? '' : `0 ${-ALZA_PX * h}px`;
}

function reposo(c: Canal): boolean {
  return Math.abs(c.x - c.meta) < 0.0008 && Math.abs(c.v) < 0.01;
}

function avanzar(c: Canal, dt: number): void {
  // Pasos pequeños: el resorte del press es rígido y Euler se inestabiliza con pasos grandes.
  const pasos = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / pasos;
  for (let i = 0; i < pasos; i++) {
    const a = -c.rigidez * (c.x - c.meta) - c.amort * c.v;
    c.v += a * h;
    c.x += c.v * h;
  }
}

function bucle(ahora: number): void {
  const dt = Math.min((ahora - ultimo) / 1000, 1 / 20) || 1 / 60;
  ultimo = ahora;
  for (const e of vivos) {
    if (!e.el.isConnected) {
      vivos.delete(e);
      continue;
    }
    avanzar(e.press, dt);
    avanzar(e.alza, dt);
    if (reposo(e.press) && reposo(e.alza)) {
      e.press.x = e.press.meta;
      e.press.v = 0;
      e.alza.x = e.alza.meta;
      e.alza.v = 0;
      pintar(e);
      if (e.press.meta === 0 && e.alza.meta === 0) {
        e.libre = true;
        delete e.el.dataset.presionado;
        e.el.style.scale = '';
        e.el.style.filter = '';
        e.el.style.translate = '';
        e.el.style.transitionProperty = '';
        vivos.delete(e);
      }
      continue;
    }
    pintar(e);
  }
  cuadro = vivos.size ? requestAnimationFrame(bucle) : 0;
}

function despertar(e: Estado): void {
  e.libre = false;
  vivos.add(e);
  if (!cuadro) {
    ultimo = performance.now();
    cuadro = requestAnimationFrame(bucle);
  }
}

/**
 * Si el CSS del elemento anima `scale`, `translate`, `filter` o `all`, esa transición suavizaría
 * cada cuadro del resorte y lo frenaría: se le quitan esas propiedades mientras dura la pulsación.
 */
function quitarTransicion(el: HTMLElement, propiedades: string): void {
  if (!/(^|,\s*)(all|scale|translate|transform|filter)(\s*,|$)/.test(propiedades)) return;
  const resto = propiedades
    .split(',')
    .map((p) => p.trim())
    .flatMap((p) => (p === 'all' ? ['background-color', 'border-color', 'color', 'opacity', 'box-shadow'] : [p]))
    .filter((p) => !['scale', 'translate', 'transform', 'filter'].includes(p));
  el.style.transitionProperty = resto.length ? resto.join(', ') : 'none';
}

function hundir(el: HTMLElement, nivel: Nivel): Estado {
  const e = estadoDe(el);
  if (e.libre) {
    const css = getComputedStyle(el);
    e.base = parseFloat(css.scale) || 1;
    quitarTransicion(el, css.transitionProperty);
  }
  // En una fila muy ancha, 1.5 % serían decenas de píxeles: se limita a ~16 px por lado.
  e.escala = Math.max(ESCALA[nivel], 1 - 16 / Math.max(1, el.getBoundingClientRect().width));
  e.el.dataset.presionado = '';
  Object.assign(e.press, { meta: 1, ...RESORTE_BAJA });
  despertar(e);
  return e;
}

function soltar(e: Estado): void {
  delete e.el.dataset.presionado;
  Object.assign(e.press, { meta: 0, ...RESORTE_SUBE });
  despertar(e);
}

function pulsable(el: Element | null): HTMLElement | null {
  const objetivo = el?.closest?.<HTMLElement>(OBJETIVO) ?? null;
  if (!objetivo) return null;
  if ((objetivo as HTMLButtonElement).disabled || objetivo.getAttribute('aria-disabled') === 'true') return null;
  if (objetivo.closest('[data-sin-peso]')) return null;
  const visualizacion = getComputedStyle(objetivo).display;
  if (visualizacion === 'inline' || visualizacion === 'contents') return null;
  return objetivo;
}

interface Pulsacion {
  e: Estado;
  nivel: Nivel;
  desde: number;
  /** Puntero fuera de la zona (más allá de la histéresis): soltado sin haber terminado. */
  afuera: boolean;
  puntero: number | 'teclado';
  pendiente?: ReturnType<typeof setTimeout>;
}

let actual: Pulsacion | null = null;

function terminar(): void {
  const p = actual;
  if (!p) return;
  actual = null;
  const resto = MINIMO_MS - (performance.now() - p.desde);
  if (p.afuera) return;
  if (resto > 0) {
    p.pendiente = setTimeout(() => soltar(p.e), resto);
  } else {
    soltar(p.e);
  }
}

function dentro(p: Pulsacion, x: number, y: number): boolean {
  const c = p.e.el.getBoundingClientRect();
  return (
    x >= c.left - HISTERESIS_PX &&
    x <= c.right + HISTERESIS_PX &&
    y >= c.top - HISTERESIS_PX &&
    y <= c.bottom + HISTERESIS_PX
  );
}

function alBajar(ev: PointerEvent): void {
  if (!ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
  const el = pulsable(ev.target as Element | null);
  if (!el) return;
  const nivel = nivelDe(el);
  if (!nivel) return;
  if (actual) terminar();
  actual = { e: hundir(el, nivel), nivel, desde: performance.now(), afuera: false, puntero: ev.pointerId };
}

function alMover(ev: PointerEvent): void {
  const p = actual;
  if (!p || p.puntero !== ev.pointerId) return;
  const fuera = !dentro(p, ev.clientX, ev.clientY);
  if (fuera && !p.afuera) {
    p.afuera = true;
    soltar(p.e);
  } else if (!fuera && p.afuera) {
    p.afuera = false;
    hundir(p.e.el, p.nivel);
  }
}

function alSubir(ev: PointerEvent): void {
  if (actual && actual.puntero === ev.pointerId) terminar();
}

function alTeclear(ev: KeyboardEvent): void {
  if (ev.repeat || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  const enter = ev.key === 'Enter';
  if (!enter && ev.key !== ' ') return;
  const el = pulsable(ev.target as Element | null);
  if (!el || el !== document.activeElement) return;
  const esEnlace = el.tagName === 'A';
  // Enter activa enlaces, botones y summary; Espacio, todo menos los enlaces.
  if (enter && !(esEnlace || el.tagName === 'BUTTON' || el.tagName === 'SUMMARY' || el.getAttribute('role') === 'button')) return;
  if (!enter && esEnlace) return;
  const nivel = nivelDe(el);
  if (!nivel) return;
  if (actual) terminar();
  actual = { e: hundir(el, nivel), nivel, desde: performance.now(), afuera: false, puntero: 'teclado' };
}

function alSoltarTecla(ev: KeyboardEvent): void {
  if (actual?.puntero === 'teclado' && (ev.key === 'Enter' || ev.key === ' ')) terminar();
}

function alSalirDelFoco(): void {
  if (actual?.puntero === 'teclado') terminar();
}

function alEntrar(ev: PointerEvent): void {
  if (ev.pointerType !== 'mouse' || !cursorFino() || reducido()) return;
  const el = (ev.target as Element | null)?.closest?.<HTMLElement>('[data-peso="tarjeta"]');
  if (!el || pulsable(el) === null) return;
  const e = estadoDe(el);
  if (e.libre) quitarTransicion(el, getComputedStyle(el).transitionProperty);
  e.alza.meta = 1;
  despertar(e);
}

function alSalir(ev: PointerEvent): void {
  if (ev.pointerType !== 'mouse') return;
  const el = (ev.target as Element | null)?.closest?.<HTMLElement>('[data-peso="tarjeta"]');
  if (!el) return;
  const hacia = ev.relatedTarget as Node | null;
  if (hacia && el.contains(hacia)) return;
  const e = estados.get(el);
  if (!e) return;
  e.alza.meta = 0;
  despertar(e);
}

/** Activa el sistema en toda la app. Devuelve cómo apagarlo. */
export function iniciarPeso(): () => void {
  const c = { capture: true, passive: true } as const;
  document.addEventListener('pointerdown', alBajar, c);
  document.addEventListener('pointermove', alMover, c);
  document.addEventListener('pointerup', alSubir, c);
  document.addEventListener('pointercancel', alSubir, c);
  document.addEventListener('keydown', alTeclear, c);
  document.addEventListener('keyup', alSoltarTecla, c);
  document.addEventListener('focusout', alSalirDelFoco, c);
  document.addEventListener('pointerover', alEntrar, c);
  document.addEventListener('pointerout', alSalir, c);
  return () => {
    document.removeEventListener('pointerdown', alBajar, c);
    document.removeEventListener('pointermove', alMover, c);
    document.removeEventListener('pointerup', alSubir, c);
    document.removeEventListener('pointercancel', alSubir, c);
    document.removeEventListener('keydown', alTeclear, c);
    document.removeEventListener('keyup', alSoltarTecla, c);
    document.removeEventListener('focusout', alSalirDelFoco, c);
    document.removeEventListener('pointerover', alEntrar, c);
    document.removeEventListener('pointerout', alSalir, c);
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    vivos.clear();
  };
}
