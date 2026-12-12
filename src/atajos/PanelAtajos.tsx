import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Tecla } from './Tecla';
import { etiquetaMando } from './plataforma';
import { escribiendoEn, interpretarTecla } from './teclas';
import { EVENTO_ABRIR_PANEL } from './eventos';

interface Grupo {
  titulo: string;
  filas: { teclas: string[][]; texto: string }[];
}

/** Cada fila: una o varias alternativas («o»), cada una con sus teclas juntas. */
function grupos(mando: string): Grupo[] {
  return [
    {
      titulo: 'En el examen',
      filas: [
        { teclas: [['←'], ['→']], texto: 'Pregunta anterior o siguiente' },
        { teclas: [['A'], ['B'], ['C'], ['D']], texto: 'Marcar la respuesta' },
        { teclas: [['1'], ['2'], ['3'], ['4']], texto: 'Lo mismo, con números' },
        { teclas: [['R']], texto: 'Marcar la pregunta para revisar' },
        { teclas: [[mando, 'Enter']], texto: 'Terminar el examen' },
      ],
    },
    {
      titulo: 'En todo K-Test',
      filas: [{ teclas: [['?']], texto: 'Mostrar esta lista' }],
    },
  ];
}

/**
 * Panel de atajos: se abre con «?» en cualquier pantalla (no mientras se escribe en un campo).
 * Es una ventana nativa, así que atrapa el foco y se cierra con Escape.
 */
export const PanelAtajos: React.FC = () => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [abierto, setAbierto] = useState(false);
  const titulo = useId();
  const mando = etiquetaMando();

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (escribiendoEn(e.target) || document.querySelector('dialog[open]')) return;
      if (interpretarTecla(e)?.tipo === 'ayuda') {
        e.preventDefault();
        setAbierto(true);
      }
    };
    const alPedir = () => setAbierto(true);
    window.addEventListener('keydown', alPresionar);
    window.addEventListener(EVENTO_ABRIR_PANEL, alPedir);
    return () => {
      window.removeEventListener('keydown', alPresionar);
      window.removeEventListener(EVENTO_ABRIR_PANEL, alPedir);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (abierto && !dialog.open) dialog.showModal();
    else if (!abierto && dialog.open) dialog.close();
  }, [abierto]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titulo}
      onClose={() => setAbierto(false)}
      className="paa-dialog w-[92vw] max-w-lg overflow-hidden"
    >
      <div className="bg-key-blanco text-key-tinta border-[0.8px] border-key-negro p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titulo} className="text-xl font-semibold text-key-tinta">
            Atajos de teclado
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar"
            className="-mt-2 -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full pulsa hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:outline-key-azul"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>
        {grupos(mando).map((g) => (
          <section key={g.titulo} className="mt-5">
            <h3 className="text-sm font-semibold text-key-texto-suave">{g.titulo}</h3>
            <ul className="mt-2 border-t-[0.8px] border-key-negro">
              {g.filas.map((f) => (
                <li key={f.texto} className="flex items-center justify-between gap-4 py-2.5 border-b-[0.8px] border-key-gris">
                  <span className="text-sm text-key-texto">{f.texto}</span>
                  <span className="flex flex-wrap items-center justify-end gap-x-1.5 gap-y-1 shrink-0">
                    {f.teclas.map((alt, i) => (
                      <React.Fragment key={alt.join('+')}>
                        {i > 0 && <span className="text-xs text-key-texto-suave">o</span>}
                        <span className="inline-flex items-center gap-1">
                          {alt.map((t, j) => (
                            <React.Fragment key={t}>
                              {j > 0 && <span aria-hidden="true" className="text-xs text-key-texto-suave">+</span>}
                              <Tecla>{t}</Tecla>
                            </React.Fragment>
                          ))}
                        </span>
                      </React.Fragment>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
};
