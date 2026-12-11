import { useEffect } from 'react';

export const SUFIJO_TITULO = 'K-Test';

/**
 * Pone el título de la pestaña como «<titulo> · K-Test» mientras la pantalla está montada
 * y devuelve el anterior al salir. Sin título (null, undefined o vacío) no toca nada.
 */
export function useTituloPagina(titulo: string | null | undefined): void {
  useEffect(() => {
    if (!titulo) return;
    const anterior = document.title;
    const propio = `${titulo} · ${SUFIJO_TITULO}`;
    document.title = propio;
    return () => {
      // La pantalla que sale se desmonta después de que la nueva ya puso su título: no lo pisa.
      if (document.title === propio) document.title = anterior;
    };
  }, [titulo]);
}
