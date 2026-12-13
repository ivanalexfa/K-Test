import React from 'react';
import { NIVELES, nivelDe } from '../../estado/puntaje';

/**
 * La escala de la PAA (400 a 1600) en cuatro celdas, con el nivel del estudiante en azul
 * (ADR examen/0004). Sin rojo ni semáforo: es una escala de competencias y la meta es Competente.
 */
export const EscalaNiveles: React.FC<{ puntaje: number | null; compacta?: boolean }> = ({ puntaje, compacta = false }) => {
  const actual = puntaje === null ? null : nivelDe(puntaje);
  return (
    <ol aria-label="Niveles de la PAA" className="grid grid-cols-2 sm:grid-cols-4 border-t-[0.8px] border-l-[0.8px] border-key-linea">
      {NIVELES.map((n) => {
        const activo = actual?.id === n.id;
        return (
          <li
            key={n.id}
            aria-current={activo ? 'step' : undefined}
            className={`border-r-[0.8px] border-b-[0.8px] border-key-linea min-w-0 ${compacta ? 'px-2.5 py-2' : 'px-4 py-3'} ${
              activo ? 'bg-key-azul text-key-fijo-blanco' : 'bg-key-blanco text-key-tinta'
            }`}
          >
            <span className={`block font-semibold ${compacta ? 'text-nota break-words' : ''}`}>{n.nombre}</span>
            <span className={`block font-mono-num ${compacta ? 'text-nota' : 'text-sm'} ${activo ? '' : 'text-key-texto-suave'}`}>
              {n.desde}–{n.hasta}
            </span>
          </li>
        );
      })}
    </ol>
  );
};
