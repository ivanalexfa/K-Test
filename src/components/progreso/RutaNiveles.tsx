import React from 'react';
import { m, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { NIVELES } from '../../estado/puntaje';
import { textoRuta } from '../../estado/perfil';
import { RESORTE_LAYOUT } from '../../movimiento/transiciones';

/**
 * La ruta de los cuatro niveles de la PAA, en horizontal (ADR estudiante/0002). La parte recorrida
 * va en azul Key hasta tu nivel, que lleva un halo. Al entrar, la línea se llena con un resorte;
 * con «reducir movimiento» aparece ya llena. Es una lista ordenada y el nivel actual lleva
 * `aria-current="step"`. Sin rojo ni semáforo: la meta es Competente (ADR examen/0004).
 */
export const RutaNiveles: React.FC<{ indice: number | null; ultimo: number | null }> = ({ indice, ultimo }) => {
  const reducir = useReducedMotion() ?? false;
  const ultimoNodo = NIVELES.length - 1;
  const recorrido = indice === null ? 0 : indice / ultimoNodo;

  return (
    <div>
      {/* En celular la ruta usa todo el ancho de la sección: «Satisfactorio» no cabe en un cuarto de 280 px con el margen. */}
      <div className="relative -mx-3 sm:mx-0">
        {/* Pista: de centro a centro de los nodos (cada uno ocupa un cuarto del ancho). */}
        <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-[13px] h-[3px] bg-key-gris">
          <m.span
            initial={reducir ? false : { scaleX: 0 }}
            animate={{ scaleX: recorrido }}
            transition={reducir ? { duration: 0 } : { ...RESORTE_LAYOUT, delay: 0.15 }}
            // Escala ya puesta desde el primer pintado: antes de que cargue Motion la barra no sale llena.
            style={{ originX: 0, scaleX: reducir ? recorrido : 0 }}
            className="absolute inset-0 bg-key-azul"
          />
        </span>
        <ol aria-label="Ruta de niveles" className="relative grid grid-cols-4">
          {NIVELES.map((n, i) => {
            const actual = indice === i;
            const alcanzado = indice !== null && i < indice;
            return (
              <li
                key={n.id}
                aria-current={actual ? 'step' : undefined}
                className="flex min-w-0 flex-col items-center px-0.5 text-center"
              >
                <span
                  aria-hidden="true"
                  className={`grid size-7 place-items-center rounded-full border-[0.8px] ${
                    actual
                      ? 'border-key-azul bg-key-azul text-key-fijo-blanco ring-4 ring-key-azul/25'
                      : alcanzado
                        ? 'border-key-azul bg-key-azul text-key-fijo-blanco'
                        : 'border-key-linea bg-key-blanco'
                  }`}
                >
                  {(actual || alcanzado) && <Check className="size-4" strokeWidth={2.5} />}
                </span>
                <span
                  className={`mt-2 block max-w-full text-[0.625rem] leading-4 min-[360px]:text-[0.6875rem] min-[380px]:text-nota sm:text-sm sm:leading-5 [overflow-wrap:anywhere] ${
                    actual ? 'font-semibold text-key-tinta' : 'text-key-texto-suave'
                  }`}
                >
                  {n.nombre}
                </span>
                <span className="sr-only">
                  {actual ? ', tu nivel actual' : alcanzado ? ', nivel alcanzado' : ', nivel por alcanzar'}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="mt-4 text-base text-key-texto">{textoRuta(ultimo)}</p>
    </div>
  );
};
