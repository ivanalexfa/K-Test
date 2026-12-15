import React, { useId, useState } from 'react';
import { Link } from 'react-router';
import { Paperclip, Play } from 'lucide-react';
import { useSesion } from '../../estado/useSesion';
import { rutas } from '../../rutas';
import { TituloPagina, Vacio } from '../../components/estudiante/piezas';
import { MATERIA } from '../../components/estudiante/formato';
import { BotonPastilla } from '../../components/landing/BotonPastilla';
import type { StudyMaterial } from '../../types/exam';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { Hoja } from '../../components/Hoja';
import { useAvisos } from '../../hooks/useAvisos';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul';

/**
 * Material (/docente/material): la lista con líneas finas y «Publicar material» como la acción
 * protagonista. Editar abre su propia página; eliminar pide confirmación. ADR docente/0002.
 */
export const PaginaMaterialDocente: React.FC = () => {
  useTituloPagina('Material');
  const { materiales, eliminarMaterial } = useSesion();
  const [porEliminar, setPorEliminar] = useState<StudyMaterial | null>(null);
  const avisos = useAvisos();

  return (
    <>
      <TituloPagina
        titulo="Material"
        accion={
          <BotonPastilla to={rutas.materialNuevo}>
            Publicar material
          </BotonPastilla>
        }
      />

      <div className="mt-8">
        {materiales.length === 0 ? (
          <Vacio
            texto="Todavía no has publicado material."
            accion={<BotonPastilla to={rutas.materialNuevo}>Publicar material</BotonPastilla>}
          />
        ) : (
          <ul aria-label="Material publicado" className="border-[0.8px] border-key-linea">
            {materiales.map((m) => (
              <li
                key={m.id}
                className="border-b-[0.8px] border-key-linea last:border-b-0 px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center gap-3 md:gap-6"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={rutas.editarMaterial(m.id)}
                    data-origen
                    className={`text-lg font-semibold text-key-tinta hover:underline underline-offset-4 ${foco}`}
                  >
                    {m.title}
                  </Link>
                  <p className="text-sm text-key-texto-suave">
                    {MATERIA[m.section]} · {m.category} · <span className="font-mono-num">{m.readingTimeMinutes}&nbsp;min</span>{' '}
                    · {m.authorName}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {m.youtubeUrl && (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-key-texto">
                        <Play aria-hidden="true" className="w-4 h-4 text-key-azul-texto" />
                        Video de YouTube
                      </p>
                    )}
                    {m.attachmentName && (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-key-texto">
                        <Paperclip aria-hidden="true" className="w-4 h-4 text-key-texto-suave" />
                        {m.attachmentName}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Link
                    to={rutas.editarMaterial(m.id)}
                    data-origen
                    className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro ${foco}`}
                  >
                    Editar
                  </Link>
                  <button
                    type="button"
                    onClick={() => setPorEliminar(m)}
                    aria-label={`Eliminar ${m.title}`}
                    className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-full pulsa border-[0.8px] border-estado-error text-sm font-semibold text-estado-error hover:bg-estado-error-fondo cursor-pointer ${foco}`}
                  >
                    Eliminar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmarEliminar
        material={porEliminar}
        onCancelar={() => setPorEliminar(null)}
        onConfirmar={async () => {
          if (porEliminar) {
            await eliminarMaterial(porEliminar.id);
            avisos.mostrar('Material eliminado');
          }
          setPorEliminar(null);
        }}
      />
    </>
  );
};

/** Confirmación antes de borrar: el borrado no se puede deshacer. */
const ConfirmarEliminar: React.FC<{
  material: StudyMaterial | null;
  onCancelar: () => void;
  onConfirmar: () => Promise<void>;
}> = ({ material, onCancelar, onConfirmar }) => {
  const titulo = useId();
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState(false);

  return (
    <Hoja
      abierta={material !== null}
      onCerrar={() => {
        setError(false);
        onCancelar();
      }}
      etiquetadaPor={titulo}
      ancho="md:max-w-md"
    >
      {({ cerrar }) => (
      <div className="bg-key-blanco border-[0.8px] border-key-linea p-6 pt-8 md:pt-6">
        <h2 id={titulo} className="text-xl font-semibold text-key-tinta">
          ¿Eliminar este material?
        </h2>
        <p className="mt-2 text-key-texto">
          «{material?.title}» dejará de verse para tus estudiantes. No se puede deshacer.
        </p>
        {error && (
          <p role="alert" className="mt-3 bg-estado-error-fondo text-estado-error px-3 py-2 text-sm">
            No se pudo eliminar. Inténtalo de nuevo.
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-2">
          <button
            type="button"
            onClick={() => cerrar()}
            className={`h-11 px-5 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer ${foco}`}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={borrando}
            onClick={async () => {
              setBorrando(true);
              setError(false);
              try {
                await onConfirmar();
              } catch (e) {
                console.error('Error eliminando el material:', e);
                setError(true);
              } finally {
                setBorrando(false);
              }
            }}
            className={`h-11 px-5 rounded-full pulsa bg-estado-error text-sm font-semibold text-key-blanco hover:opacity-90 cursor-pointer disabled:opacity-60 ${foco}`}
          >
            {borrando ? 'Eliminando…' : 'Eliminar material'}
          </button>
        </div>
      </div>
      )}
    </Hoja>
  );
};
