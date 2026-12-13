import React from 'react';

/** Tecla al estilo de Mac: tapa clara con borde fino y un filo abajo. Decorativa: el texto la acompaña. */
export const Tecla: React.FC<{ children: React.ReactNode; oscura?: boolean }> = ({ children, oscura = false }) => (
  <kbd
    className={`inline-flex min-w-8 h-8 items-center justify-center rounded-md px-2 font-sans text-sm font-semibold leading-none border-[0.8px] border-b-[2px] ${
      oscura
        ? 'border-key-blanco/40 bg-key-blanco/10 text-key-blanco'
        : 'border-key-linea/60 bg-key-gris-claro text-key-tinta'
    }`}
  >
    {children}
  </kbd>
);
