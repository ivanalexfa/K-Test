/**
 * Tema de K-Test (claro, oscuro o automático). La preferencia vive en localStorage; «automático»
 * sigue al sistema (`prefers-color-scheme`) y reacciona en vivo. El resultado se pone en
 * `<html data-tema>`, que es lo que cambia los tokens de `src/index.css`.
 * El script de `index.html` hace lo mismo antes del primer pintado (sin parpadeo); mantén los
 * dos en sincronía (clave, valores y colores de la barra). ADR general/0010.
 */
export type Preferencia = 'claro' | 'oscuro' | 'automatico';
export type Tema = 'claro' | 'oscuro';

export const CLAVE_TEMA = 'ktest_tema';

/** Color de la barra del sistema (`<meta name="theme-color">`): el fondo de la página en cada tema. */
export const COLOR_BARRA: Record<Tema, string> = { claro: '#ffffff', oscuro: '#0b0b0c' };

const CONSULTA_OSCURO = '(prefers-color-scheme: dark)';
const CONSULTA_REDUCIR = '(prefers-reduced-motion: reduce)';

export function esPreferencia(valor: unknown): valor is Preferencia {
  return valor === 'claro' || valor === 'oscuro' || valor === 'automatico';
}

export function leerPreferencia(almacen: Pick<Storage, 'getItem'> | null = guardado()): Preferencia {
  try {
    const valor = almacen?.getItem(CLAVE_TEMA);
    return esPreferencia(valor) ? valor : 'automatico';
  } catch {
    return 'automatico';
  }
}

export function guardarPreferencia(
  preferencia: Preferencia,
  almacen: Pick<Storage, 'setItem' | 'removeItem'> | null = guardado(),
): void {
  try {
    if (preferencia === 'automatico') almacen?.removeItem(CLAVE_TEMA);
    else almacen?.setItem(CLAVE_TEMA, preferencia);
  } catch {
    /* sin almacenamiento (modo privado): la preferencia vale solo en esta visita */
  }
}

/**
 * Las pantallas públicas (landing, entrada y la 404) siempre van en claro, sin importar lo
 * guardado: la apariencia solo se elige en el perfil y rige dentro del portal y el examen.
 * El script de `index.html` repite esta regla (rutas públicas = `/`, `/entrar` y cualquier URL
 * que no sea del portal, del examen ni de resultados). ADR general/0010.
 */
const PREFIJOS_CON_TEMA = ['/inicio', '/docente', '/examen', '/resultados'];

export function rutaSiempreClara(pathname: string): boolean {
  const ruta = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return !PREFIJOS_CON_TEMA.some((p) => ruta === p || ruta.startsWith(`${p}/`));
}

export function resolverTema(preferencia: Preferencia, sistemaOscuro: boolean): Tema {
  if (preferencia === 'claro') return 'claro';
  if (preferencia === 'oscuro') return 'oscuro';
  return sistemaOscuro ? 'oscuro' : 'claro';
}

function guardado(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function consulta(q: string): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(q) : null;
}

export function sistemaPrefiereOscuro(): boolean {
  return consulta(CONSULTA_OSCURO)?.matches ?? false;
}

function reducirMovimiento(): boolean {
  return consulta(CONSULTA_REDUCIR)?.matches ?? false;
}

/** Pone el tema en la página: `data-tema`, `color-scheme` y la barra del sistema. */
function pintar(tema: Tema): void {
  const raiz = document.documentElement;
  raiz.setAttribute('data-tema', tema === 'oscuro' ? 'oscuro' : 'claro');
  raiz.style.colorScheme = tema === 'oscuro' ? 'dark' : 'light';
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute('content', COLOR_BARRA[tema]));
}

/**
 * Aplica el tema. Con View Transitions disponibles y sin «reducir movimiento», la pantalla se
 * funde en ~250 ms (la duración está en index.css); si no, cambia al instante.
 */
export function aplicarTema(tema: Tema, animar = true): void {
  if (typeof document === 'undefined') return;
  if (document.documentElement.getAttribute('data-tema') === tema) {
    pintar(tema);
    return;
  }
  const conTransicion = animar && !reducirMovimiento() && typeof document.startViewTransition === 'function';
  if (conTransicion) document.startViewTransition(() => pintar(tema));
  else pintar(tema);
}

/* Estado compartido (lo lee useTema con useSyncExternalStore). */
export interface EstadoTema {
  preferencia: Preferencia;
  tema: Tema;
}

let estado: EstadoTema = { preferencia: 'automatico', tema: 'claro' };
const oyentes = new Set<() => void>();
let iniciado = false;

function rutaActual(): string {
  return typeof window === 'undefined' ? '/inicio' : window.location.pathname;
}

function calcular(preferencia: Preferencia): EstadoTema {
  const tema = rutaSiempreClara(rutaActual()) ? 'claro' : resolverTema(preferencia, sistemaPrefiereOscuro());
  return { preferencia, tema };
}

function publicar(siguiente: EstadoTema, animar: boolean): void {
  const cambioTema = siguiente.tema !== estado.tema;
  estado = siguiente;
  aplicarTema(estado.tema, animar && cambioTema);
  oyentes.forEach((o) => o());
}

/**
 * Al navegar: en las rutas públicas queda claro y en el resto vuelve la preferencia guardada.
 * El cambio por ruta es instantáneo (sin fundido); el fundido es solo para cuando la persona elige.
 */
export function aplicarTemaDeRuta(): void {
  if (!iniciado) return;
  const siguiente = calcular(estado.preferencia);
  if (siguiente.tema === estado.tema) return;
  publicar(siguiente, false);
}

export function obtenerEstado(): EstadoTema {
  return estado;
}

export function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function elegirPreferencia(preferencia: Preferencia): void {
  guardarPreferencia(preferencia);
  publicar(calcular(preferencia), true);
}

/** Arranca el tema al montar la app: lee la preferencia y escucha al sistema y a otras pestañas. */
export function iniciarTema(): void {
  if (iniciado || typeof window === 'undefined') return;
  iniciado = true;
  estado = calcular(leerPreferencia());
  aplicarTema(estado.tema, false);
  const sistema = consulta(CONSULTA_OSCURO);
  sistema?.addEventListener?.('change', () => {
    if (estado.preferencia === 'automatico') publicar(calcular('automatico'), true);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === CLAVE_TEMA || e.key === null) publicar(calcular(leerPreferencia()), true);
  });
  oyentes.forEach((o) => o());
}

/** Solo para pruebas: vuelve al estado de fábrica. */
export function reiniciarTemaParaPruebas(): void {
  iniciado = false;
  estado = { preferencia: 'automatico', tema: 'claro' };
  oyentes.clear();
}
