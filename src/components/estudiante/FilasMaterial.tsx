import React from 'react';
import { Link } from 'react-router';
import { FileText, Paperclip } from 'lucide-react';
import type { StudyMaterial } from '../../types/exam';
import { rutas } from '../../rutas';
import { claseFilaDetalle, useDetalleFila } from '../detalle/DetalleFila';
import { BotonVista, EnlaceVista } from '../detalle/AccionesVista';
import { entradaFila } from '../../hooks/useEntradaLista';
import { MATERIA } from './formato';

/**
 * Filas de material con detalle progresivo (DESIGN §9): el título es lo esencial; la materia,
 * los minutos y el resumen aparecen al pasar el cursor o con la vista previa.
 */

function extension(nombre: string): string {
  return (nombre.split('.').pop() || 'archivo').toUpperCase();
}

function useDetalleMaterial(m: StudyMaterial, abrir: React.ReactNode | ((cerrarYa: () => void) => React.ReactNode)) {
  const minutos = `${m.readingTimeMinutes} min de lectura`;
  const adjunto = m.attachmentName ? extension(m.attachmentName) : null;
  return useDetalleFila({
    titulo: m.title,
    resumen: [MATERIA[m.section], m.category, minutos, adjunto].filter(Boolean).join(' · '),
    descripcion: m.summary,
    datos: [
      ['Materia', MATERIA[m.section]],
      ['Categoría', m.category],
      ['Lectura', minutos],
      ...(adjunto ? ([['Archivo', adjunto]] as [string, string][]) : []),
    ],
    acciones: ({ cerrar, cerrarYa }) => (
      <>
        {typeof abrir === 'function' ? abrir(cerrarYa) : abrir}
        <BotonVista variante="borde" onClick={cerrar}>
          Cerrar
        </BotonVista>
      </>
    ),
  });
}

/** Material en el inicio: lleva directo al lector. */
export const FilaMaterialInicio: React.FC<{ material: StudyMaterial; entrada: { entrando: boolean; indice: number } }> = ({
  material: m,
  entrada,
}) => {
  const anim = entradaFila(entrada.entrando, entrada.indice);
  const d = useDetalleMaterial(m, (cerrarYa) => (
    <EnlaceVista to={rutas.materialDe(m.id)} alIr={cerrarYa}>
      Abrir material
    </EnlaceVista>
  ));
  return (
    <li
      style={anim.style}
      {...d.propsFila}
      className={`${anim.className} ${claseFilaDetalle} border-b-[0.8px] border-key-linea last:border-b-0`}
    >
      <Link
        to={rutas.materialDe(m.id)}
        data-origen
        aria-describedby={d.idDetalle}
        className="group min-h-14 py-3 flex items-start gap-3 hover:bg-key-gris-claro focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul"
      >
        <FileText aria-hidden="true" strokeWidth={1.5} className="mt-0.5 h-5 w-5 shrink-0 text-key-azul-texto" />
        <span className="min-w-0 flex-1">
          <span className="block line-clamp-2 lg:line-clamp-1 text-base font-medium text-key-tinta group-hover:underline underline-offset-4">
            {m.title}
          </span>
          {d.linea}
        </span>
      </Link>
      {d.elementos}
    </li>
  );
};

/** Material en la lista de Material: un toque lo abre en el lector. */
export const FilaMaterialLista: React.FC<{
  material: StudyMaterial;
  activo: boolean;
  onAbrir: () => void;
  entrada: { entrando: boolean; indice: number };
}> = ({ material: m, activo, onAbrir, entrada }) => {
  const anim = entradaFila(entrada.entrando, entrada.indice);
  const d = useDetalleMaterial(m, (cerrarYa) => (
    <BotonVista
      onClick={() => {
        cerrarYa();
        onAbrir();
      }}
    >
      Abrir en el lector
    </BotonVista>
  ));
  return (
    <li
      style={anim.style}
      {...d.propsFila}
      className={`${anim.className} ${claseFilaDetalle} border-b-[0.8px] border-key-linea last:border-b-0`}
    >
      <button
        type="button"
        aria-current={activo ? 'true' : undefined}
        aria-describedby={d.idDetalle}
        onClick={onAbrir}
        className={`w-full text-left px-5 sm:px-6 py-4 min-h-14 cursor-pointer pulsa-celda border-l-4
          focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul
          ${activo ? 'bg-key-gris-claro border-key-azul' : 'border-transparent hover:bg-key-gris-claro'}`}
      >
        <span className="flex items-start gap-2 text-base font-semibold text-key-tinta">
          <span className="min-w-0 flex-1">{m.title}</span>
          {m.attachmentName && <Paperclip aria-hidden="true" className="mt-1 h-3.5 w-3.5 shrink-0 text-key-texto-suave" />}
        </span>
        {d.linea}
      </button>
      {d.elementos}
    </li>
  );
};
