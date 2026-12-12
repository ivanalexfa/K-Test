import { useContext } from 'react';
import { AvisosContexto, type AvisosValor } from '../components/avisosContexto';

/**
 * Avisos que bajan desde arriba para confirmar algo hecho («Material publicado») o dar una
 * mala noticia que no merece un banner. Fuera del proveedor no hace nada (así los componentes
 * se pueden probar solos).
 */
export function useAvisos(): AvisosValor {
  return useContext(AvisosContexto) ?? SIN_AVISOS;
}

const SIN_AVISOS: AvisosValor = { mostrar: () => 0, cerrar: () => undefined };
