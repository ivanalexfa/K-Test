import { useEffect, useState, type CSSProperties } from 'react';

/** Cuántas filas de una lista llegan escalonadas; el resto aparece sin animación. */
const FILAS_ANIMADAS = 6;
/** Pasada la entrada, las filas que aparezcan después (filtros, búsqueda) ya no se animan. */
const DURACION_ENTRADA_MS = 700;

/**
 * Entrada de las filas de una lista (lote B, B22): solo en la primera carga de la pantalla.
 * Devuelve `true` mientras dura la entrada y `false` después, así un filtro o una búsqueda no
 * vuelve a animar la lista. La animación es de opacity y transform: no bloquea los clics.
 */
export function useEntradaLista(): boolean {
  const [entrando, setEntrando] = useState(true);
  useEffect(() => {
    const temporizador = window.setTimeout(() => setEntrando(false), DURACION_ENTRADA_MS);
    return () => window.clearTimeout(temporizador);
  }, []);
  return entrando;
}

/**
 * Clase y retraso de la fila `indice`: `opcion-entra` de 200 ms con 40 ms entre filas; con
 * «reducir movimiento», solo fundido. Sin entrada (o pasadas las primeras filas), no añade nada.
 */
export function entradaFila(
  entrando: boolean,
  indice: number,
): { className: string; style?: CSSProperties } {
  if (!entrando || indice >= FILAS_ANIMADAS) return { className: '' };
  return {
    className:
      'motion-safe:animate-[opcion-entra_200ms_var(--ease-key-salida)_both] motion-reduce:animate-[aparece_200ms_both]',
    style: { animationDelay: `${indice * 40}ms` },
  };
}
