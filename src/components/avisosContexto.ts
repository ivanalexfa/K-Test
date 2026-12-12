import { createContext } from 'react';

export type TipoAviso = 'exito' | 'error' | 'info';

export interface OpcionesAviso {
  tipo?: TipoAviso;
  /** Segunda línea, más suave. */
  detalle?: string;
}

export interface AvisosValor {
  /** Muestra un aviso que baja desde arriba. Devuelve su id. */
  mostrar: (texto: string, opciones?: OpcionesAviso) => number;
  cerrar: (id: number) => void;
}

/** Vive aparte de `Avisos.tsx` para que ese archivo solo exporte componentes (react-refresh). */
export const AvisosContexto = createContext<AvisosValor | null>(null);
