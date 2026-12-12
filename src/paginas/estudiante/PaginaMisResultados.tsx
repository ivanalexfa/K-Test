import React from 'react';
import { instantiateUserClass, StudentUser } from '../../models/UserClasses';
import { useSesion } from '../../estado/useSesion';
import { rutas } from '../../rutas';
import { BotonPastilla } from '../../components/landing/BotonPastilla';
import { DatosEstudiante, TituloPagina, Vacio } from '../../components/estudiante/piezas';
import { FilaResultado } from '../../components/estudiante/FilaResultado';
import { EscalaNiveles } from '../../components/progreso/EscalaNiveles';
import { ultimoSimulacro } from '../../estado/puntaje';
import { useTituloPagina } from '../../hooks/useTituloPagina';

/**
 * Mis resultados (/inicio/resultados): tu nivel según el último simulacro y el historial en una tabla de líneas
 * finas (en celular, filas apiladas). Cada intento abre su resultado y solucionario.
 */
export const PaginaMisResultados: React.FC = () => {
  useTituloPagina('Mis resultados');
  const { usuario, intentos } = useSesion();
  const estudiante = usuario ? instantiateUserClass(usuario) : null;
  if (!(estudiante instanceof StudentUser)) return null;

  const mios = [...estudiante.getMyAttempts(intentos)].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt),
  );

  return (
    <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-8 lg:py-10">
      <TituloPagina titulo="Mis resultados" />

      <div className="mt-6 max-w-[720px]">
        <DatosEstudiante pruebas={mios.length} ultimoSimulacro={ultimoSimulacro(mios)} />
        <div className="mt-3">
          <EscalaNiveles puntaje={ultimoSimulacro(mios)?.scaledScore ?? null} compacta />
        </div>
      </div>

      {mios.length === 0 ? (
        <div className="mt-6 max-w-[720px]">
          <Vacio
            texto="Todavía no tienes resultados."
            accion={<BotonPastilla to={rutas.pruebas}>Ir a pruebas</BotonPastilla>}
          />
        </div>
      ) : (
        <div className="mt-6 border-[0.8px] border-key-negro">
          <table className="w-full text-left text-base">
            <caption className="sr-only">Historial de intentos</caption>
            <thead className="max-md:hidden">
              <tr className="border-b-[0.8px] border-key-negro text-sm text-key-texto-suave">
                <th scope="col" className="px-6 py-3 font-medium">Prueba</th>
                <th scope="col" className="px-4 py-3 font-medium text-right">Puntaje</th>
                <th scope="col" className="px-4 py-3 font-medium">Nivel</th>
                <th scope="col" className="px-6 py-3"><span className="sr-only">Solucionario</span></th>
              </tr>
            </thead>
            <tbody>
              {mios.map((a) => (
                <FilaResultado key={a.id} intento={a} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
