import React from 'react';
import { BotonPastilla } from '../../components/landing/BotonPastilla';
import { instantiateUserClass, StudentUser } from '../../models/UserClasses';
import { SPRINTS_CATALOG } from '../../data/sprintsCatalog';
import { useSesion } from '../../estado/useSesion';
import { useEmpezarExamen } from '../../estado/useEmpezarExamen';
import { rutas } from '../../rutas';
import {
  BloqueSimulacro,
  EncabezadoBloque,
  FilaIntento,
  FilaSprint,
  TituloPagina,
  Vacio,
} from '../../components/estudiante/piezas';
import { CuadriculaTarjetas } from '../../components/estudiante/Tarjeta';
import { FilaMaterialInicio } from '../../components/estudiante/FilasMaterial';
import { nombreNivelDeIntento, textoMeta, ultimoSimulacro } from '../../estado/puntaje';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { useEntradaLista } from '../../hooks/useEntradaLista';

/**
 * Inicio del estudiante (/inicio), versión A1 (ADR estudiante/0001):
 * el simulacro completo es la acción protagonista; los sprints, los resultados y el
 * material acompañan. Todo dentro de un marco con bordes negros finos (ADR marca/0003).
 * En escritorio cabe sin scroll en 1440×900; en celular se apila.
 */
export const PaginaInicioEstudiante: React.FC = () => {
  useTituloPagina('Inicio');
  const { usuario, materiales, intentos } = useSesion();
  const empezar = useEmpezarExamen();
  const entrando = useEntradaLista();

  const estudiante = usuario ? instantiateUserClass(usuario) : null;
  if (!(estudiante instanceof StudentUser)) return null;

  const mios = [...estudiante.getMyAttempts(intentos)].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt),
  );
  const simulacro = ultimoSimulacro(mios);

  return (
    <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-8 lg:pt-7 lg:pb-6">
      <TituloPagina titulo={`Hola, ${estudiante.name.split(' ')[0]}`} />

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] border-[0.8px] border-key-linea">
        {/* Izquierda: la acción protagonista y los sprints */}
        <div className="min-w-0 lg:border-r-[0.8px] border-key-linea">
          <BloqueSimulacro onEmpezar={() => empezar('simulacro')} />
          <section aria-labelledby="inicio-sprints" className="px-6 sm:px-9 py-5">
            <EncabezadoBloque
              id="inicio-sprints"
              titulo="Sprints por materia"
              enlace={{ texto: 'Ver todos', ruta: rutas.pruebas }}
            />
            <CuadriculaTarjetas className="mt-4 grid-cols-2 lg:grid-cols-4">
              {SPRINTS_CATALOG.slice(0, 4).map((sprint, i) => (
                <FilaSprint
                  key={sprint.id}
                  sprint={sprint}
                  entrada={{ entrando, indice: i }}
                  onEmpezar={() => empezar(sprint.mode, sprint)}
                />
              ))}
            </CuadriculaTarjetas>
          </section>
        </div>

        {/* Derecha: lo que acompaña */}
        <div className="min-w-0 max-lg:border-t-[0.8px] border-key-linea">
          <section aria-labelledby="inicio-resultados" className="px-6 sm:px-7 py-6 border-b-[0.8px] border-key-linea">
            <EncabezadoBloque
              id="inicio-resultados"
              titulo="Mis resultados"
              enlace={{ texto: 'Ver perfil', ruta: rutas.perfil }}
            />
            <div className="mt-4">
              <p className="text-2xl font-semibold leading-8 text-key-tinta" data-nivel-inicio>
                {simulacro ? nombreNivelDeIntento(simulacro) : 'Aún sin nivel'}
                {simulacro && (
                  <span className="ml-2 text-base font-normal text-key-texto-suave">
                    <span className="font-mono-num">{simulacro.scaledScore}</span> puntos
                  </span>
                )}
              </p>
              <p className="mt-1 text-sm text-key-texto">
                {simulacro ? textoMeta(simulacro.scaledScore) : 'Haz el simulacro para conocer tu nivel.'}
              </p>
            </div>
            {mios.length === 0 ? (
              <div className="mt-4">
                <Vacio
                  texto="Todavía no tienes resultados. Empieza con un sprint de 15 minutos."
                  accion={<BotonPastilla to={rutas.pruebas}>Ir a pruebas</BotonPastilla>}
                />
              </div>
            ) : (
              <ul className="mt-2">
                {mios.slice(0, 1).map((a) => (
                  <FilaIntento key={a.id} intento={a} />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="inicio-material" className="px-6 sm:px-7 py-6">
            <EncabezadoBloque id="inicio-material" titulo="Material" enlace={{ texto: 'Ver todo', ruta: rutas.material }} />
            {materiales.length === 0 ? (
              <div className="mt-4">
                <Vacio texto="Tus docentes todavía no han publicado material." />
              </div>
            ) : (
              <CuadriculaTarjetas className="mt-4 grid-cols-2">
                {materiales.slice(0, 2).map((m, i) => (
                  <FilaMaterialInicio key={m.id} material={m} entrada={{ entrando, indice: i }} />
                ))}
              </CuadriculaTarjetas>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
