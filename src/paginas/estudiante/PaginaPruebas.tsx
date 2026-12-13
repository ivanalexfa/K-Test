import React from 'react';
import { SPRINTS_CATALOG } from '../../data/sprintsCatalog';
import { useEmpezarExamen } from '../../estado/useEmpezarExamen';
import { CuadriculaTarjetas } from '../../components/estudiante/Tarjeta';
import { BloqueSimulacro, EncabezadoBloque, FilaSprint, TituloPagina } from '../../components/estudiante/piezas';
import { ORDEN_PARTES, parteDe } from '../../estado/banco';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { useEntradaLista } from '../../hooks/useEntradaLista';

/**
 * Pruebas (/inicio/pruebas): el simulacro completo arriba y los sprints de 15 minutos agrupados
 * por parte (Lectura, Redacción y Matemáticas), dentro del marco de líneas (ADR examen/0003).
 */

export const PaginaPruebas: React.FC = () => {
  useTituloPagina('Pruebas');
  const empezar = useEmpezarExamen();
  const entrando = useEntradaLista();

  return (
    <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-8 lg:py-10">
      <TituloPagina titulo="Pruebas" />

      <div className="mt-6 border-[0.8px] border-key-linea">
        <BloqueSimulacro onEmpezar={() => empezar('simulacro')} />

        <div className="grid grid-cols-1 lg:grid-cols-3">
          {ORDEN_PARTES.map((materia, i) => {
            const sprints = SPRINTS_CATALOG.filter((s) => s.parte === materia);
            return (
              <section
                key={materia}
                aria-labelledby={`sprints-${materia}`}
                className={`min-w-0 px-5 sm:px-9 lg:px-5 xl:px-7 py-6 ${i > 0 ? 'max-lg:border-t-[0.8px] lg:border-l-[0.8px] border-key-linea' : ''}`}
              >
                <EncabezadoBloque id={`sprints-${materia}`} titulo={`Sprints de ${parteDe(materia).titulo}`} />
                <p className="mt-1 text-sm text-key-texto-suave">
                  <span className="font-mono-num">{sprints.length}</span> sprints
                </p>
                <CuadriculaTarjetas className="mt-4 grid-cols-2 [&>li:last-child:nth-child(odd)]:col-span-2">
                  {sprints.map((sprint, n) => (
                    <FilaSprint
                      key={sprint.id}
                      sprint={sprint}
                      entrada={{ entrando, indice: n }}
                      onEmpezar={() => empezar(sprint.mode, sprint)}
                    />
                  ))}
                </CuadriculaTarjetas>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
