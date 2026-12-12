import React from 'react';
import { instantiateUserClass, StudentUser } from '../../models/UserClasses';
import { useSesion } from '../../estado/useSesion';
import { rutas } from '../../rutas';
import { BotonPastilla } from '../../components/landing/BotonPastilla';
import { SinDato, TituloPagina, Vacio } from '../../components/estudiante/piezas';
import { FilaResultado } from '../../components/estudiante/FilaResultado';
import { RutaNiveles } from '../../components/progreso/RutaNiveles';
import { LineaPuntajes } from '../../components/progreso/LineaPuntajes';
import { SelectorApariencia } from '../../tema/SelectorApariencia';
import { NumeroRodante } from '../../movimiento/NumeroRodante';
import { indiceNivel, lineaNivel, resumenPerfil } from '../../estado/perfil';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { TusDatos } from '../../components/estudiante/TusDatos';
import { AVISO_PUNTAJE } from '../../legal/avisos';

/**
 * Perfil (/inicio/perfil), ADR estudiante/0002: tu nombre y nivel, cuatro datos, la ruta de
 * niveles, la línea de puntajes, el historial (cada intento abre su resultado y solucionario) y la
 * apariencia de la app, que solo se elige aquí. Antes era «Mis resultados».
 */
const Dato: React.FC<{ etiqueta: string; children: React.ReactNode }> = ({ etiqueta, children }) => (
  <div className="min-w-0 border-b-[0.8px] border-r-[0.8px] border-key-linea px-3 py-4 min-[380px]:px-4 sm:px-6 max-lg:[&:nth-child(2n)]:border-r-0 lg:border-b-0 lg:[&:last-child]:border-r-0 max-lg:[&:nth-child(n+3)]:border-b-0">
    <dt className="text-sm leading-5 text-key-texto-suave">{etiqueta}</dt>
    <dd className="mt-1 break-words text-lg font-semibold leading-8 text-key-tinta min-[380px]:text-xl sm:text-2xl">{children}</dd>
  </div>
);

const Seccion: React.FC<{ id: string; titulo: string; children: React.ReactNode; className?: string }> = ({
  id,
  titulo,
  children,
  className = '',
}) => (
  <section aria-labelledby={id} className={`px-5 py-6 sm:px-9 ${className}`}>
    <h2 id={id} className="text-xl font-semibold text-key-tinta">
      {titulo}
    </h2>
    <div className="mt-4">{children}</div>
  </section>
);

export const PaginaPerfil: React.FC = () => {
  useTituloPagina('Perfil');
  const { usuario, intentos } = useSesion();
  const estudiante = usuario ? instantiateUserClass(usuario) : null;
  if (!(estudiante instanceof StudentUser)) return null;

  const mios = [...estudiante.getMyAttempts(intentos)].sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const r = resumenPerfil(mios);
  const inicial = estudiante.name.trim().charAt(0).toLocaleUpperCase('es') || '?';

  return (
    <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-8 lg:py-10">
      <TituloPagina titulo="Perfil" />

      <div className="mt-6 border-[0.8px] border-key-linea">
        <div className="flex items-center gap-4 px-5 py-6 sm:gap-5 sm:px-9">
          <span
            aria-hidden="true"
            className="grid size-[72px] shrink-0 place-items-center rounded-full bg-key-azul text-[1.875rem] font-semibold leading-none text-key-fijo-blanco"
          >
            {inicial}
          </span>
          <div className="min-w-0">
            <p className="break-words text-xl font-semibold leading-7 text-key-tinta sm:text-2xl sm:leading-8">{estudiante.name}</p>
            <p className="mt-0.5 text-base text-key-texto" data-nivel-perfil>
              {lineaNivel(r)}
            </p>
          </div>
        </div>

        <dl aria-label="Tus datos" className="grid grid-cols-2 border-t-[0.8px] border-key-linea lg:grid-cols-4">
          <Dato etiqueta="Puntaje máximo">
            {r.maximo === null ? <SinDato /> : <NumeroRodante valor={r.maximo} desde={0} className="font-mono-num" />}
          </Dato>
          <Dato etiqueta="Último puntaje">
            {r.ultimo === null ? <SinDato /> : <NumeroRodante valor={r.ultimo} desde={0} className="font-mono-num" />}
          </Dato>
          <Dato etiqueta="Nivel máximo">{r.nivelMaximo ? r.nivelMaximo.nombre : <SinDato />}</Dato>
          <Dato etiqueta="Pruebas hechas">
            <NumeroRodante valor={r.pruebas} desde={0} className="font-mono-num" />
          </Dato>
        </dl>

        <Seccion id="perfil-ruta" titulo="Tu ruta de niveles" className="border-t-[0.8px] border-key-linea">
          <RutaNiveles indice={indiceNivel(r.nivelActual)} ultimo={r.ultimo} />
        </Seccion>

        <Seccion id="perfil-puntajes" titulo="Tus puntajes" className="border-t-[0.8px] border-key-linea">
          <LineaPuntajes simulacros={r.simulacros} />
          <p className="mt-4 max-w-[75ch] text-sm text-key-texto-suave">{AVISO_PUNTAJE}</p>
        </Seccion>
      </div>

      <section aria-labelledby="perfil-historial" className="mt-6">
        <h2 id="perfil-historial" className="text-xl font-semibold text-key-tinta">
          Historial
        </h2>
        {mios.length === 0 ? (
          <div className="mt-3 max-w-[720px]">
            <Vacio
              texto="Todavía no tienes resultados."
              accion={<BotonPastilla to={rutas.pruebas}>Ir a pruebas</BotonPastilla>}
            />
          </div>
        ) : (
          <div className="mt-3 border-[0.8px] border-key-linea">
            <table className="w-full text-left text-base">
              <caption className="sr-only">Historial de intentos</caption>
              <thead className="max-md:hidden">
                <tr className="border-b-[0.8px] border-key-linea text-sm text-key-texto-suave">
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
      </section>

      <section aria-labelledby="perfil-apariencia" className="mt-6 max-w-[520px] border-[0.8px] border-key-linea px-3 py-6 min-[380px]:px-5 sm:px-6">
        <h2 id="perfil-apariencia" className="text-xl font-semibold text-key-tinta">
          Apariencia
        </h2>
        <p className="mt-1 text-sm text-key-texto-suave">Vale dentro de K-Test. La página de inicio y la de entrada siempre son claras.</p>
        <SelectorApariencia className="mt-4" />
      </section>

      <TusDatos />
    </div>
  );
};
