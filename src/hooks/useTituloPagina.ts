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
    document.title = `${titulo} · ${SUFIJO_TITULO}`;
    return () => {
      document.title = anterior;
    };
  }, [titulo]);
}
