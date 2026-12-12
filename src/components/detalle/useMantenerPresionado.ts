import { useRef } from 'react';

/** Cuánto hay que mantener el dedo para abrir la vista previa. */
export const MANTENER_MS = 450;
/** Cuánto puede moverse el dedo sin que deje de ser «mantener» (un desplazamiento lo cancela). */
const TOLERANCIA_PX = 10;

/** Vibración corta al abrir la vista previa, si el aparato la tiene. */
export function vibrar(ms = 12): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Algunos navegadores la bloquean hasta que haya un toque; no es un error.
  }
}

/**
 * Mantener presionado en pantallas táctiles (lápiz y dedo; el ratón usa el cursor). Devuelve
 * los eventos para la fila. Al cumplirse el tiempo llama `alMantener` con la fila y se traga
 * el clic que llega al soltar, para que no ejecute también la acción de la fila. Si el dedo se
 * mueve más de 10 px o el navegador toma el gesto (desplazamiento), se cancela.
 */
export function useMantenerPresionado(alMantener: (fila: HTMLElement) => void, desactivado = false) {
  const temporizador = useRef<number | undefined>(undefined);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const cumplido = useRef(false);

  const cancelar = () => {
    window.clearTimeout(temporizador.current);
    temporizador.current = undefined;
    inicio.current = null;
  };

  return {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      // Los eventos de la vista previa (un portal) también suben por React: se ignoran.
      if (desactivado || e.pointerType === 'mouse' || !e.isPrimary) return;
      if (!e.currentTarget.contains(e.target as Node)) return;
      cancelar();
      cumplido.current = false;
      inicio.current = { x: e.clientX, y: e.clientY };
      const fila = e.currentTarget;
      temporizador.current = window.setTimeout(() => {
        temporizador.current = undefined;
        cumplido.current = true;
        vibrar();
        alMantener(fila);
      }, MANTENER_MS);
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      if (!inicio.current) return;
      if (Math.hypot(e.clientX - inicio.current.x, e.clientY - inicio.current.y) > TOLERANCIA_PX) cancelar();
    },
    onPointerUp: cancelar,
    onPointerCancel: cancelar,
    /** En captura: el clic que sigue a un «mantener» no llega a la acción de la fila. */
    onClickCapture(e: React.MouseEvent<HTMLElement>) {
      if (!cumplido.current || !e.currentTarget.contains(e.target as Node)) return;
      cumplido.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    /** Android abre el menú contextual al mantener: se evita mientras hay un «mantener» en curso. */
    onContextMenu(e: React.MouseEvent<HTMLElement>) {
      if (!e.currentTarget.contains(e.target as Node)) return;
      if (inicio.current || cumplido.current) e.preventDefault();
    },
  };
}
