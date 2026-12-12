import React from 'react';
import { Link } from 'react-router';
import type { TestAttemptRecord } from '../../types/exam';
import { rutas } from '../../rutas';
import { contestadas, nombreNivelDeIntento } from '../../estado/puntaje';
import { claseFilaDetalle, useDetalleFila } from '../detalle/DetalleFila';
import { BotonVista, EnlaceVista } from '../detalle/AccionesVista';
import { SinDato } from './piezas';
import { duracion, formatoFecha } from './formato';

/**
 * Fila del historial (Mis resultados): la prueba, el puntaje, el nivel y «Ver solucionario»
 * son lo esencial; la fecha, las correctas y el tiempo son el detalle (DESIGN §9).
 */
export const FilaResultado: React.FC<{ intento: TestAttemptRecord }> = ({ intento: a }) => {
  const fecha = formatoFecha.format(new Date(a.completedAt));
  const correctas = `${a.totalCorrect}/${a.totalQuestions}`;
  const d = useDetalleFila({
    titulo: a.modeTitle,
    resumen: `${fecha} · ${correctas} correctas · ${duracion(a.durationSeconds)}`,
    datos: [
      ['Fecha', fecha],
      ['Correctas', correctas],
      ['Puntaje', a.mode !== 'simulacro' ? 'Solo en el simulacro' : contestadas(a.answers) > 0 ? String(a.scaledScore) : 'Sin respuestas'],
      ['Nivel', nombreNivelDeIntento(a)],
      ['Tiempo', duracion(a.durationSeconds)],
    ],
    acciones: ({ cerrar, cerrarYa }) => (
      <>
        <EnlaceVista to={rutas.resultados(a.id)} alIr={cerrarYa}>
          Ver resultado
        </EnlaceVista>
        <BotonVista variante="borde" onClick={cerrar}>
          Cerrar
        </BotonVista>
      </>
    ),
  });
  return (
    <tr
      {...d.propsFila}
      className={`${claseFilaDetalle} border-b-[0.8px] border-key-linea last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-1 max-md:px-5 max-md:py-4`}
    >
      <th scope="row" className="relative md:px-6 md:py-4 font-medium text-key-tinta max-md:col-span-2">
        {a.modeTitle}
        {d.linea}
        {d.elementos}
      </th>
      <td className="md:px-4 md:py-4 md:text-right font-mono-num max-md:text-sm">
        <span className="md:hidden text-key-texto-suave font-sans">Puntaje </span>
        {a.mode === 'simulacro' && contestadas(a.answers) > 0 ? a.scaledScore : <SinDato />}
      </td>
      <td className="md:px-4 md:py-4 font-semibold max-md:text-sm">
        <span className="md:hidden text-key-texto-suave font-normal">Nivel </span>
        {nombreNivelDeIntento(a)}
        {a.mode !== 'simulacro' && contestadas(a.answers) > 0 && (
          <span className="block text-sm font-normal text-key-texto-suave">estimado del tema</span>
        )}
      </td>
      <td className="md:px-6 md:py-4 md:text-right max-md:col-span-2 max-md:pt-2">
        <Link
          to={rutas.resultados(a.id)}
          data-origen
          aria-describedby={d.idDetalle}
          className="inline-flex items-center justify-center h-11 px-5 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
        >
          Ver solucionario
        </Link>
      </td>
    </tr>
  );
};
