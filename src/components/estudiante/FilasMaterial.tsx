import React from 'react';
import { Link } from 'react-router';
import { FileText, Paperclip, Play } from 'lucide-react';
import type { StudyMaterial } from '../../types/exam';
import { rutas } from '../../rutas';
import { claseFilaDetalle, useDetalleFila } from '../detalle/DetalleFila';
import { BotonVista, EnlaceVista } from '../detalle/AccionesVista';
import { entradaFila } from '../../hooks/useEntradaLista';
import { MATERIA } from './formato';
import { ContenidoTarjeta, claseCeldaTarjeta, claseControlTarjeta } from './Tarjeta';

/**
 * Filas de material con detalle progresivo (DESIGN §9): el título es lo esencial; la materia,
 * los minutos y el resumen aparecen al pasar el cursor o con la vista previa.
 */

function extension(nombre: string): string {
  return (nombre.split('.').pop() || 'archivo').toUpperCase();
}

/** Línea de datos de la tarjeta: los minutos de lectura (la materia va en el detalle). */
function metaMaterial(m: StudyMaterial): React.ReactNode {
  return (
    <>
      <span className="font-mono-num">{m.readingTimeMinutes}</span> min de lectura
    </>
  );
}

function useDetalleMaterial(m: StudyMaterial, abrir: React.ReactNode | ((cerrarYa: () => void) => React.ReactNode)) {
  const minutos = `${m.readingTimeMinutes} min de lectura`;
  const video = m.youtubeUrl ? 'Video de YouTube' : null;
  const adjunto = m.attachmentName ? extension(m.attachmentName) : null;
  return useDetalleFila({
    titulo: m.title,
    resumen: [MATERIA[m.section], m.category, minutos, video, adjunto].filter(Boolean).join(' · '),
    descripcion: m.summary,
    datos: [
      ['Materia', MATERIA[m.section]],
      ['Categoría', m.category],
      ['Lectura', minutos],
      ...(video ? ([['Video', 'YouTube']] as [string, string][]) : []),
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
    <li style={anim.style} {...d.propsFila} className={`${anim.className} ${claseFilaDetalle} ${claseCeldaTarjeta}`}>
      <Link
        to={rutas.materialDe(m.id)}
        data-origen
        data-peso="fila"
        aria-describedby={d.idDetalle}
        className={claseControlTarjeta}
      >
        <ContenidoTarjeta
          abierto={d.abierto}
          icono={
            m.youtubeUrl ? (
              <Play aria-hidden="true" strokeWidth={1.5} className="size-6" />
            ) : (
              <FileText aria-hidden="true" strokeWidth={1.5} className="size-6" />
            )
          }
          titulo={m.title}
          meta={metaMaterial(m)}
          descripcion={m.summary}
        />
        {d.lineaSr}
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
    <li style={anim.style} {...d.propsFila} className={`${anim.className} ${claseFilaDetalle} ${claseCeldaTarjeta}`}>
      <button
        type="button"
        aria-current={activo ? 'true' : undefined}
        aria-describedby={d.idDetalle}
        onClick={onAbrir}
        data-peso="fila"
        className={`${claseControlTarjeta} ${activo ? 'bg-key-gris-claro' : ''}`}
      >
        <ContenidoTarjeta
          abierto={d.abierto}
          icono={
            m.youtubeUrl ? (
              <Play aria-hidden="true" strokeWidth={1.5} className="size-6" />
            ) : m.attachmentName ? (
              <Paperclip aria-hidden="true" strokeWidth={1.5} className="size-6" />
            ) : (
              <FileText aria-hidden="true" strokeWidth={1.5} className="size-6" />
            )
          }
          titulo={m.title}
          meta={metaMaterial(m)}
          descripcion={m.summary}
          activo={activo}
        />
        {d.lineaSr}
      </button>
      {d.elementos}
    </li>
  );
};
