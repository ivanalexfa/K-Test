import { useSyncExternalStore } from 'react';
import { elegirPreferencia, obtenerEstado, suscribir, type Preferencia, type Tema } from './tema';

/** Tema actual de la app: la preferencia elegida y el tema que resulta («automático» sigue al sistema). */
export function useTema(): { preferencia: Preferencia; tema: Tema; elegir: (p: Preferencia) => void } {
  const { preferencia, tema } = useSyncExternalStore(suscribir, obtenerEstado, obtenerEstado);
  return { preferencia, tema, elegir: elegirPreferencia };
}
