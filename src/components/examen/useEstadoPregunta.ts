import React from 'react';
import type { OptionId } from '../../types/exam';

/** Opciones tachadas de la pregunta en pantalla; se limpian al cambiar de pregunta. */
export function useEstadoPregunta(preguntaId: string) {
  const [tachadas, setTachadas] = React.useState<Record<string, boolean>>({});
  const [mostrada, setMostrada] = React.useState(preguntaId);
  if (mostrada !== preguntaId) {
    // Ajuste durante el render, no en un efecto: https://react.dev/learn/you-might-not-need-an-effect
    setMostrada(preguntaId);
    setTachadas({});
  }
  return {
    tachadas,
    tachar: (id: OptionId) => setTachadas((t) => ({ ...t, [id]: !t[id] })),
  };
}
