import React, { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import {
  extraerIdYoutube,
  normalizarUrlYoutube,
  urlEmbedYoutube,
  urlMiniaturaYoutube,
} from '../../utils/youtube';

interface VideoYoutubeProps {
  url: string;
  titulo: string;
  className?: string;
}

/**
 * Reproductor de YouTube respetuoso con la marca (líneas finas, sin redondeo en el marco) y con
 * la privacidad: muestra la miniatura y solo carga el iframe de youtube-nocookie.com al pulsar.
 */
export const VideoYoutube: React.FC<VideoYoutubeProps> = ({ url, titulo, className = '' }) => {
  const id = extraerIdYoutube(url);
  const [reproduciendoId, setReproduciendoId] = useState<string | null>(null);

  if (!id) return null;

  const watchUrl = normalizarUrlYoutube(url);
  const embedUrl = urlEmbedYoutube(url, true);
  const miniaturaUrl = urlMiniaturaYoutube(url);
  if (!watchUrl || !embedUrl || !miniaturaUrl) return null;

  const reproduciendo = reproduciendoId === id;

  return (
    <div className={className}>
      <div className="relative aspect-video w-full overflow-hidden border-[0.8px] border-key-linea bg-key-fijo-negro">
        {reproduciendo ? (
          <iframe
            src={embedUrl}
            title={`Video de YouTube: ${titulo}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
        ) : (
          <>
            <img
              src={miniaturaUrl}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover opacity-85"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-key-fijo-negro/25">
              <button
                type="button"
                aria-label={`Reproducir video: ${titulo}`}
                onClick={() => setReproduciendoId(id)}
                className="inline-flex h-12 min-w-11 items-center gap-2 rounded-full bg-key-azul px-6 text-sm font-semibold text-key-fijo-blanco pulsa cursor-pointer hover:bg-key-azul-hover focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-key-fijo-blanco"
              >
                <Play aria-hidden="true" className="h-4 w-4 fill-current" />
                Ver video
              </button>
            </div>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-x-[0.8px] border-b-[0.8px] border-key-linea bg-key-blanco px-4 py-1.5 text-sm">
        <span className="inline-flex items-center gap-2 text-key-texto-suave">
          <Play aria-hidden="true" className="h-4 w-4" />
          Video de YouTube
        </span>
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-key-azul-texto hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
        >
          Abrir en YouTube
          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};
