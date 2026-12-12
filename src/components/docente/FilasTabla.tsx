import React from 'react';
import { Link } from 'react-router';
import type { CSSProperties } from 'react';
import type { TestAttemptRecord } from '../../types/exam';
import { rutas } from '../../rutas';
import { contestadas, nivelDe } from '../../estado/puntaje';
import { claseFilaDetalle, useDetalleFila } from '../detalle/DetalleFila';
import { BotonVista, EnlaceVista } from '../detalle/AccionesVista';
import { SinDato } from '../estudiante/piezas';
import { duracion, formatoFecha } from '../estudiante/formato';
import { nivelDeIntento, type ResumenEstudiante } from './datos';

/**
 * Filas de las tablas del docente con detalle progresivo (DESIGN §9): lo esencial a la vista
 * (quién, qué prueba, nivel y la acción) y el resto al pasar el cursor o con la vista previa.
 */

const claseFila =
  'border-b-[0.8px] border-key-linea last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-1 max-md:px-5 max-md:py-4';
const claseAccion =
  'inline-flex items-center justify-center h-11 px-5 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco text-sm font-semibold text-key-tinta hover:bg-key-gris-claro whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul';

/** Una fila de «Intentos»: estudiante, prueba, nivel y «Ver solucionario». */
export const FilaIntentoDocente: React.FC<{
  intento: TestAttemptRecord;
  className?: string;
  style?: CSSProperties;
}> = ({ intento: a, className = '', style }) => {
  const fecha = formatoFecha.format(new Date(a.completedAt));
  const tipo = a.mode === 'simulacro' ? 'Simulacro completo' : 'Sprint';
  const d = useDetalleFila({
    titulo: `${a.userName}: ${a.modeTitle}`,
    resumen: `${fecha} · ${a.mode !== 'simulacro' ? 'Sin puntaje (sprint)' : contestadas(a.answers) > 0 ? `Puntaje ${a.scaledScore}` : 'Sin respuestas'} · ${duracion(a.durationSeconds)}`,
    datos: [
      ['Estudiante', a.userName],
      ['Prueba', `${a.modeTitle} (${tipo})`],
      ['Fecha', fecha],
      ['Correctas', `${a.totalCorrect}/${a.totalQuestions}`],
      ['Puntaje', a.mode !== 'simulacro' ? 'Solo en el simulacro' : contestadas(a.answers) > 0 ? String(a.scaledScore) : 'Sin respuestas'],
      ['Nivel', nivelDeIntento(a).nombre],
      ['Tiempo', duracion(a.durationSeconds)],
    ],
    acciones: ({ cerrar, cerrarYa }) => (
      <>
        <EnlaceVista to={rutas.resultados(a.id)} alIr={cerrarYa}>
          Ver solucionario
        </EnlaceVista>
        <BotonVista variante="borde" onClick={cerrar}>
          Cerrar
        </BotonVista>
      </>
    ),
  });
  return (
    <tr style={style} {...d.propsFila} className={`${className} ${claseFilaDetalle} ${claseFila}`}>
      <th scope="row" className="relative md:px-6 md:py-4 font-normal max-md:col-span-2">
        <Link
          to={rutas.fichaEstudiante(a.userId)}
          data-origen
          className="inline-flex items-center min-h-11 -my-2.5 font-semibold text-key-tinta hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-key-azul"
        >
          {a.userName}
        </Link>
        {d.linea}
        {d.elementos}
      </th>
      <td className="md:px-4 md:py-4 text-key-texto max-md:col-span-2">
        <span className="block">{a.modeTitle}</span>
        <span className="block text-sm text-key-texto-suave">{tipo}</span>
      </td>
      <td className="md:px-4 md:py-4 font-semibold max-md:text-sm">
        <span className="md:hidden text-key-texto-suave font-normal">Nivel </span>
        {nivelDeIntento(a).nombre}
        {a.mode !== 'simulacro' && contestadas(a.answers) > 0 && (
          <span className="block text-sm font-normal text-key-texto-suave">estimado del tema</span>
        )}
      </td>
      <td className="md:px-6 md:py-4 md:text-right max-md:col-span-2 max-md:pt-2">
        <Link to={rutas.resultados(a.id)} data-origen aria-describedby={d.idDetalle} className={claseAccion}>
          Ver solucionario
        </Link>
      </td>
    </tr>
  );
};

/** Una fila de «Estudiantes»: nombre, simulacro, nivel y «Ver ficha». */
export const FilaEstudianteDocente: React.FC<{ resumen: ResumenEstudiante; desde: string }> = ({ resumen: r, desde }) => {
  const cifra = (v: number | null) => (v === null ? 'Sin dato' : String(v));
  const e = r.estudiante;
  const d = useDetalleFila({
    titulo: e.name,
    resumen: `${e.cohort || 'Sin ciclo'} · ${r.intentos.length} ${r.intentos.length === 1 ? 'prueba' : 'pruebas'}`,
    descripcion: `Lectura y Redacción: ${cifra(r.lectura)}. Matemáticas: ${cifra(r.matematicas)}. Última prueba: ${
      r.ultimo ? formatoFecha.format(new Date(r.ultimo)) : 'sin pruebas'
    }.`,
    datos: [
      ['Ciclo', e.cohort || 'Sin ciclo'],
      ['Pruebas', String(r.intentos.length)],
      ['Lectura y Redacción', cifra(r.lectura)],
      ['Matemáticas', cifra(r.matematicas)],
      ['Última prueba', r.ultimo ? formatoFecha.format(new Date(r.ultimo)) : 'Sin pruebas'],
    ],
    acciones: ({ cerrar, cerrarYa }) => (
      <>
        <EnlaceVista to={rutas.fichaEstudiante(e.id)} state={{ desde }} alIr={cerrarYa}>
          Ver ficha
        </EnlaceVista>
        <BotonVista variante="borde" onClick={cerrar}>
          Cerrar
        </BotonVista>
      </>
    ),
  });
  return (
    <tr {...d.propsFila} className={`${claseFilaDetalle} ${claseFila} hover:bg-key-gris-claro`}>
      <th scope="row" className="relative md:px-6 md:py-4 font-normal max-md:col-span-2 min-w-0">
        <Link
          to={rutas.fichaEstudiante(e.id)}
          state={{ desde }}
          data-origen
          className="flex items-center min-h-11 -my-2.5 font-semibold text-key-tinta hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-key-azul"
        >
          {e.name}
        </Link>
        {d.linea}
        {d.elementos}
      </th>
      <td className="md:px-4 md:py-4 md:text-right font-mono-num font-semibold max-md:text-sm">
        <span className="md:hidden text-key-texto-suave font-sans font-normal">Simulacro </span>
        {r.puntaje === null ? <SinDato /> : r.puntaje}
      </td>
      <td className="md:px-4 md:py-4 max-md:text-sm">
        <span className="md:hidden text-key-texto-suave">Nivel </span>
        {r.puntaje === null ? (
          <span className="text-key-texto-suave whitespace-nowrap">Sin simulacro</span>
        ) : (
          <span className="whitespace-nowrap">{nivelDe(r.puntaje).nombre}</span>
        )}
      </td>
      <td className="md:px-6 md:py-4 md:text-right max-md:col-span-2 max-md:pt-2">
        <Link
          to={rutas.fichaEstudiante(e.id)}
          state={{ desde }}
          data-origen
          aria-label={`Ver ficha de ${e.name}`}
          aria-describedby={d.idDetalle}
          className={claseAccion}
        >
          Ver ficha
        </Link>
      </td>
    </tr>
  );
};
