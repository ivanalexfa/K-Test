import React, { useId, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Paperclip, Upload, X } from 'lucide-react';
import { useSesion } from '../../estado/useSesion';
import { rutas } from '../../rutas';
import { LatexRenderer } from '../../components/LatexRenderer';
import { VideoYoutube } from '../../components/material/VideoYoutube';
import { normalizarUrlYoutube } from '../../utils/youtube';
import { MATERIA } from '../../components/estudiante/formato';
import { claseCampo, tamanoArchivo } from '../../components/docente/datos';
import type { SectionType } from '../../types/exam';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { useAvisoSalida } from '../../hooks/useAvisoSalida';
import { Hoja } from '../../components/Hoja';
import { useAvisos } from '../../hooks/useAvisos';
import { LayoutGroup } from 'motion/react';
import { FondoActivo } from '../../movimiento/FondoActivo';

const EXTENSIONES = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.gif,.svg,.csv,.txt';
const LIMITE = 3 * 1024 * 1024;
const MAX_RESUMEN = 200;
const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul';

/** Atajos para escribir fórmulas sin saber LaTeX: se insertan donde está el cursor. */
const ATAJOS = [
  { texto: 'Fórmula', fragmento: '$ $', cursor: 2 },
  { texto: 'Fracción', fragmento: '\\frac{a}{b}', cursor: 6 },
  { texto: 'Raíz', fragmento: '\\sqrt{x}', cursor: 6 },
  { texto: 'Potencia', fragmento: '^{2}', cursor: 2 },
  { texto: 'π', fragmento: '\\pi', cursor: 3 },
];

type Errores = Partial<Record<'titulo' | 'tema' | 'resumen' | 'contenido' | 'youtube', string>>;

/**
 * Publicar o editar material (/docente/material/nuevo y /docente/material/<id>): una página
 * propia con los campos en tres secciones (lo básico, contenido y archivo) y, al lado, la vista
 * previa como la verá el estudiante. «Publicar» es la única acción azul. ADR docente/0002.
 */
export const PaginaFormularioMaterial: React.FC = () => {
  const { id } = useParams();
  const { usuario, materiales, crearMaterial, editarMaterial } = useSesion();
  const navigate = useNavigate();
  const avisos = useAvisos();
  const existente = id ? materiales.find((m) => m.id === id) : undefined;
  useTituloPagina(existente ? 'Editar material' : 'Publicar material');

  const [titulo, setTitulo] = useState(existente?.title ?? '');
  const [materia, setMateria] = useState<SectionType>(existente?.section ?? 'math');
  const [tema, setTema] = useState(existente?.category ?? '');
  // Texto mientras se escribe (se puede borrar y teclear «20»); se limita a 1–120 al salir del campo.
  const [minutosTxt, setMinutosTxt] = useState(String(existente?.readingTimeMinutes ?? 6));
  const minutos = Math.min(120, Math.max(1, Math.round(Number(minutosTxt)) || 1));
  const [resumen, setResumen] = useState(existente?.summary ?? '');
  const [contenido, setContenido] = useState(existente?.content ?? '');
  const [youtubeUrl, setYoutubeUrl] = useState(existente?.youtubeUrl ?? '');
  const [archivo, setArchivo] = useState<{ nombre: string; tipo: string; tamano: number; datos: string | null } | null>(
    existente?.attachmentName
      ? {
          nombre: existente.attachmentName,
          tipo: existente.attachmentMime ?? '',
          tamano: existente.attachmentSize ?? 0,
          datos: null,
        }
      : null,
  );
  const [quitarArchivo, setQuitarArchivo] = useState(false);
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [arrastrando, setArrastrando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState(false);
  const [vista, setVista] = useState<'editar' | 'previa'>('editar');
  const [cambios, setCambios] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);

  // Con cambios: aviso al cerrar la pestaña, al usar cualquier enlace, «Salir» o Atrás.
  const aviso = useAvisoSalida(cambios && !guardando);

  if (id && !existente) return <Navigate to={rutas.materialDocente} replace />;
  if (!usuario) return null;

  const marcar = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setCambios(true);
  };

  const leerArchivo = (file: File | undefined) => {
    setErrorArchivo(null);
    if (!file) return;
    if (file.size > LIMITE) {
      setErrorArchivo('El archivo pesa más de 3 MB. Comprímelo o súbelo en partes.');
      return;
    }
    const lector = new FileReader();
    lector.onload = () => {
      setArchivo({
        nombre: file.name,
        tipo: file.type || 'application/octet-stream',
        tamano: file.size,
        datos: typeof lector.result === 'string' ? lector.result : null,
      });
      setQuitarArchivo(false);
      setCambios(true);
    };
    lector.onerror = () => setErrorArchivo('No se pudo leer el archivo. Intenta con otro.');
    lector.readAsDataURL(file);
  };

  const insertar = (fragmento: string, cursor: number) => {
    const area = areaRef.current;
    const inicio = area?.selectionStart ?? contenido.length;
    const fin = area?.selectionEnd ?? contenido.length;
    const nuevo = contenido.slice(0, inicio) + fragmento + contenido.slice(fin);
    setContenido(nuevo);
    setCambios(true);
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(inicio + cursor, inicio + cursor);
    });
  };

  const validar = (): Errores => {
    const e: Errores = {};
    const ytLimpio = youtubeUrl.trim();
    const ytNormalizado = ytLimpio ? normalizarUrlYoutube(ytLimpio) : null;
    if (!titulo.trim()) e.titulo = 'Escribe un título.';
    if (!tema.trim()) e.tema = 'Escribe el tema, por ejemplo «Geometría».';
    if (!resumen.trim()) e.resumen = 'Escribe en una línea qué aprenderá el estudiante.';
    if (ytLimpio && !ytNormalizado) {
      e.youtube = 'Pega un enlace válido de YouTube (youtube.com o youtu.be).';
    }
    if (!contenido.trim() && !ytNormalizado) {
      e.contenido = 'Escribe el contenido de la guía o agrega un video de YouTube.';
    }
    return e;
  };

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validar();
    setErrores(e);
    const primero = (['titulo', 'tema', 'resumen', 'contenido', 'youtube'] as const).find((k) => e[k]);
    if (primero) {
      setVista('editar');
      requestAnimationFrame(() => document.getElementById(`material-${primero}`)?.focus());
      return;
    }
    setErrorGuardado(false);
    setGuardando(true);
    try {
      const adjunto = {
        attachmentName: archivo?.nombre ?? null,
        attachmentMime: archivo?.tipo ?? null,
        attachmentSize: archivo?.tamano ?? null,
        attachmentDataBase64: archivo?.datos ?? null,
      };
      const base = {
        title: titulo.trim(),
        section: materia,
        category: tema.trim(),
        summary: resumen.trim(),
        content: contenido,
        readingTimeMinutes: minutos,
        youtubeUrl: normalizarUrlYoutube(youtubeUrl) ?? null,
      };
      if (existente) {
        await editarMaterial(existente.id, { ...base, ...adjunto, removeAttachment: quitarArchivo });
      } else {
        await crearMaterial({ ...base, ...adjunto, authorId: usuario.id, authorName: usuario.name });
      }
      setCambios(false);
      avisos.mostrar(existente ? 'Cambios guardados' : 'Material publicado');
      navigate(rutas.materialDocente);
    } catch (error) {
      console.error('Error guardando el material:', error);
      setErrorGuardado(true);
    } finally {
      setGuardando(false);
    }
  };

  const cancelar = () => {
    if (cambios) aviso.pedir(() => navigate(rutas.materialDocente));
    else navigate(rutas.materialDocente);
  };

  const errorDe = (k: keyof Errores) =>
    errores[k] ? (
      <p id={`error-${k}`} className="mt-1.5 text-sm text-estado-error">
        {errores[k]}
      </p>
    ) : null;
  const campo = (k: keyof Errores) =>
    `${claseCampo} ${errores[k] ? 'border-estado-error' : ''}`;

  const etiqueta = 'block text-sm font-medium text-key-tinta mb-1.5';

  return (
    <form onSubmit={guardar} noValidate>
      <Link
        to={rutas.materialDocente}
        className={`inline-flex items-center gap-1.5 min-h-11 -my-2 text-sm font-semibold text-key-tinta hover:underline underline-offset-4 ${foco}`}
      >
        <ArrowLeft aria-hidden="true" className="w-4 h-4" />
        Material
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1
          ref={tituloRef}
          className="text-key-tinta font-semibold text-h1-movil sm:text-h1 tracking-[-0.01em]"
        >
          {existente ? 'Editar material' : 'Publicar material'}
        </h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={cancelar}
            className={`h-[49px] px-6 rounded-full pulsa border-[0.8px] border-key-linea text-base font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer ${foco}`}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className={`h-[49px] px-7 rounded-full pulsa bg-key-azul hover:bg-key-azul-hover text-base font-semibold text-key-fijo-blanco cursor-pointer disabled:opacity-60 ${foco}`}
          >
            {guardando ? 'Guardando…' : existente ? 'Guardar cambios' : 'Publicar'}
          </button>
        </div>
      </div>

      {Object.keys(errores).length > 0 && (
        <p role="alert" className="mt-4 bg-estado-error-fondo text-estado-error px-4 py-3 text-sm">
          Revisa los campos marcados antes de {existente ? 'guardar' : 'publicar'}.
        </p>
      )}
      {errorGuardado && (
        <p role="alert" className="mt-4 bg-estado-error-fondo text-estado-error px-4 py-3 text-sm">
          No se pudo {existente ? 'guardar' : 'publicar'}. Tus cambios siguen aquí; revisa la conexión e inténtalo otra vez.
        </p>
      )}

      {/* Celular: Editar · Vista previa en dos celdas */}
      <LayoutGroup id="vista-material">
      <div role="group" aria-label="Vista" className="mt-6 lg:hidden grid grid-cols-2">
        {(['editar', 'previa'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={vista === v}
            onClick={() => setVista(v)}
            className={`relative isolate h-11 border-[0.8px] border-key-linea -ml-[0.8px] first:ml-0 text-sm cursor-pointer pulsa-celda focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul ${
              vista === v ? 'bg-key-blanco text-key-fijo-blanco font-semibold' : 'bg-key-blanco text-key-tinta hover:bg-key-gris-claro'
            }`}
          >
            {vista === v && <FondoActivo id="fondo-vista-material" />}
            {v === 'editar' ? 'Editar' : 'Vista previa'}
          </button>
        ))}
      </div>
      </LayoutGroup>

      <div className="mt-6 max-lg:mt-0 max-lg:border-t-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] border-[0.8px] border-key-linea">
        {/* Campos */}
        <div className={`min-w-0 lg:border-r-[0.8px] border-key-linea ${vista === 'previa' ? 'max-lg:hidden' : ''}`}>
          <fieldset className="px-5 sm:px-7 py-6">
            <legend className="sr-only">Lo básico</legend>
            <h2 aria-hidden="true" className="text-lg font-semibold text-key-tinta mb-4">
              1 · Lo básico
            </h2>
            <label htmlFor="material-titulo" className={etiqueta}>
              Título
            </label>
            <input
              id="material-titulo"
              name="titulo"
              autoComplete="off"
              value={titulo}
              onChange={(e) => marcar(setTitulo)(e.target.value)}
              placeholder="Fórmulas de volumen: cilindro y cono"
              aria-invalid={Boolean(errores.titulo)}
              aria-describedby={errores.titulo ? 'error-titulo' : undefined}
              className={campo('titulo')}
            />
            {errorDe('titulo')}

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span id="material-materia" className={etiqueta}>
                  Materia
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="material-materia"
                  className="grid grid-cols-2"
                >
                  {(['math', 'reading'] as const).map((m) => (
                    <button
                      key={m}
                      id={`material-materia-${m}`}
                      type="button"
                      role="radio"
                      tabIndex={materia === m ? 0 : -1}
                      onKeyDown={(e) => {
                        if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
                        e.preventDefault();
                        const otra = m === 'math' ? 'reading' : 'math';
                        marcar(setMateria)(otra);
                        requestAnimationFrame(() => document.getElementById(`material-materia-${otra}`)?.focus());
                      }}
                      aria-checked={materia === m}
                      onClick={() => marcar(setMateria)(m)}
                      className={`h-11 px-2 border-[0.8px] border-key-linea -ml-[0.8px] first:ml-0 text-sm cursor-pointer pulsa-celda focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul ${
                        materia === m ? 'bg-key-azul text-key-fijo-blanco font-semibold' : 'bg-key-blanco text-key-tinta hover:bg-key-gris-claro'
                      }`}
                    >
                      {m === 'math' ? 'Matemáticas' : 'Lectura'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="material-tema" className={etiqueta}>
                  Tema
                </label>
                <input
                  id="material-tema"
                  name="tema"
                  autoComplete="off"
                  value={tema}
                  onChange={(e) => marcar(setTema)(e.target.value)}
                  placeholder={materia === 'math' ? 'Geometría' : 'Comprensión de lectura'}
                  list="temas-usados"
                  aria-invalid={Boolean(errores.tema)}
                  aria-describedby={errores.tema ? 'error-tema' : undefined}
                  className={campo('tema')}
                />
                <datalist id="temas-usados">
                  {Array.from(new Set(materiales.map((m) => m.category))).map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
                {errorDe('tema')}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-[8rem_minmax(0,1fr)] gap-4">
              <div>
                <label htmlFor="material-minutos" className={etiqueta}>
                  Minutos de lectura
                </label>
                <input
                  id="material-minutos"
                  name="minutos"
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  min={1}
                  max={120}
                  value={minutosTxt}
                  aria-describedby="ayuda-minutos"
                  onChange={(e) => marcar(setMinutosTxt)(e.target.value)}
                  onBlur={() => setMinutosTxt(String(minutos))}
                  className={`${claseCampo} font-mono-num`}
                />
                <p id="ayuda-minutos" className="mt-1.5 text-sm text-key-texto-suave">
                  Entre 1 y 120
                </p>
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="material-resumen" className={etiqueta}>
                    Resumen
                  </label>
                  <span className="text-sm text-key-texto-suave font-mono-num" aria-hidden="true">
                    {resumen.length}/{MAX_RESUMEN}
                  </span>
                </div>
                <input
                  id="material-resumen"
                  name="resumen"
                  autoComplete="off"
                  value={resumen}
                  maxLength={MAX_RESUMEN}
                  onChange={(e) => marcar(setResumen)(e.target.value)}
                  placeholder="Qué aprenderá el estudiante con esta guía"
                  aria-invalid={Boolean(errores.resumen)}
                  aria-describedby={errores.resumen ? 'error-resumen' : undefined}
                  className={campo('resumen')}
                />
                {errorDe('resumen')}
              </div>
            </div>
          </fieldset>

          <fieldset className="px-5 sm:px-7 py-6 border-t-[0.8px] border-key-linea">
            <legend className="sr-only">Contenido</legend>
            <h2 aria-hidden="true" className="text-lg font-semibold text-key-tinta mb-4">
              2 · Contenido
            </h2>
            <label htmlFor="material-contenido" className={etiqueta}>
              Guía para el estudiante
            </label>
            <div role="toolbar" aria-label="Insertar en la guía" className="flex flex-wrap border-[0.8px] border-b-0 border-key-linea">
              {ATAJOS.map((a) => (
                <button
                  key={a.texto}
                  type="button"
                  onClick={() => insertar(a.fragmento, a.cursor)}
                  className="h-11 min-w-11 px-3 border-r-[0.8px] border-key-linea text-sm text-key-tinta hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul"
                >
                  {a.texto}
                </button>
              ))}
            </div>
            <textarea
              id="material-contenido"
              ref={areaRef}
              name="contenido"
              autoComplete="off"
              rows={10}
              value={contenido}
              onChange={(e) => marcar(setContenido)(e.target.value)}
              placeholder={'Explica el tema paso a paso. Las fórmulas van entre signos de dólar: $A = \\pi r^2$'}
              aria-invalid={Boolean(errores.contenido)}
              aria-describedby={errores.contenido ? 'error-contenido' : undefined}
              className={`${campo('contenido')} h-auto py-3 font-mono text-sm leading-relaxed`}
            />
            {errorDe('contenido')}
          </fieldset>

          <fieldset className="px-5 sm:px-7 py-6 border-t-[0.8px] border-key-linea">
            <legend className="sr-only">Video o archivo</legend>
            <h2 aria-hidden="true" className="text-lg font-semibold text-key-tinta mb-4">
              3 · Video o archivo <span className="font-normal text-key-texto-suave">(opcional)</span>
            </h2>
            <div className="mb-5">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <label htmlFor="material-youtube" className="block text-sm font-medium text-key-tinta">
                  Enlace de YouTube
                </label>
                {youtubeUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setYoutubeUrl('');
                      setErrores((prev) => ({ ...prev, youtube: undefined }));
                      setCambios(true);
                    }}
                    className={`inline-flex items-center gap-1 min-h-11 px-2 text-sm font-semibold text-key-tinta hover:underline underline-offset-4 cursor-pointer ${foco}`}
                  >
                    <X aria-hidden="true" className="w-3.5 h-3.5" />
                    Quitar enlace
                  </button>
                )}
              </div>
              <input
                id="material-youtube"
                name="youtube"
                type="url"
                autoComplete="off"
                value={youtubeUrl}
                onChange={(e) => {
                  marcar(setYoutubeUrl)(e.target.value);
                  if (errores.youtube) setErrores((prev) => ({ ...prev, youtube: undefined }));
                }}
                placeholder="https://www.youtube.com/watch?v=... o https://youtu.be/..."
                aria-invalid={Boolean(errores.youtube)}
                aria-describedby={errores.youtube ? 'error-youtube ayuda-youtube' : 'ayuda-youtube'}
                className={campo('youtube')}
              />
              <p id="ayuda-youtube" className="mt-1.5 text-sm text-key-texto-suave">
                Opcional. Si agregas un video de YouTube, puedes publicar sin escribir una guía.
              </p>
              {errorDe('youtube')}
            </div>
            {archivo && !quitarArchivo ? (
              <div className="flex items-center justify-between gap-3 border-[0.8px] border-key-linea px-4 py-3">
                <span className="flex items-center gap-2 min-w-0">
                  <Paperclip aria-hidden="true" className="w-4 h-4 text-key-texto-suave shrink-0" />
                  <span className="truncate text-key-tinta">{archivo.nombre}</span>
                  {archivo.tamano > 0 && (
                    <span className="text-sm text-key-texto-suave font-mono-num shrink-0">
                      {tamanoArchivo(archivo.tamano)}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setQuitarArchivo(true);
                    setArchivo(null);
                    setCambios(true);
                  }}
                  className={`inline-flex items-center gap-1 h-11 px-3.5 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer shrink-0 ${foco}`}
                >
                  <X aria-hidden="true" className="w-4 h-4" />
                  Quitar
                </button>
              </div>
            ) : (
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastrando(true);
                }}
                onDragLeave={() => setArrastrando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastrando(false);
                  leerArchivo(e.dataTransfer.files?.[0]);
                }}
                className={`flex flex-col items-center justify-center gap-1 px-4 py-8 border-[0.8px] border-solid border-key-linea text-center cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-key-azul ${
                  arrastrando ? 'bg-key-gris-claro' : 'hover:bg-key-gris-claro'
                }`}
              >
                <Upload aria-hidden="true" className="w-5 h-5 text-key-azul-texto" />
                <span className="font-semibold text-key-tinta">Arrastra un archivo o elígelo</span>
                <span className="text-sm text-key-texto-suave">PDF, Word, PowerPoint, Excel o imagen, hasta 3 MB</span>
                <input type="file" accept={EXTENSIONES} onChange={(e) => leerArchivo(e.target.files?.[0])} className="sr-only" />
              </label>
            )}
            {errorArchivo && (
              <p role="alert" className="mt-1.5 text-sm text-estado-error">
                {errorArchivo}
              </p>
            )}
          </fieldset>
        </div>

        {/* Vista previa: como la verá el estudiante en Material */}
        <aside
          aria-label="Vista previa"
          className={`min-w-0 bg-key-blanco border-[0.8px] border-key-linea ${vista === 'editar' ? 'max-lg:hidden' : ''}`}
        >
          <div className="lg:sticky lg:top-24">
            <p className="px-5 sm:px-7 py-4 border-b-[0.8px] border-key-linea font-semibold text-key-tinta">
              Así lo verá el estudiante
            </p>
            <article className="px-5 sm:px-7 py-6">
              <p className="text-sm text-key-texto-suave">
                {MATERIA[materia]}
                {tema ? ` · ${tema}` : ''} · <span className="font-mono-num">{minutos}&nbsp;min</span>
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-key-tinta text-balance">
                {titulo || 'Título del material'}
              </h2>
              {resumen ? (
                <p className="mt-2 text-key-texto">{resumen}</p>
              ) : (
                <p className="mt-2 bg-key-gris-claro px-3 py-2 text-key-texto-suave">El resumen aparece aquí.</p>
              )}
              {normalizarUrlYoutube(youtubeUrl) && (
                <VideoYoutube
                  url={youtubeUrl}
                  titulo={titulo || 'Video del material'}
                  className="mt-4"
                />
              )}
              {(contenido.trim() || !normalizarUrlYoutube(youtubeUrl)) && (
                <div className="mt-5 text-key-tinta leading-relaxed">
                  {contenido.trim() ? (
                    <LatexRenderer content={contenido} />
                  ) : (
                    <p className="bg-key-gris-claro px-3 py-2 text-key-texto-suave">El contenido aparece aquí mientras escribes.</p>
                  )}
                </div>
              )}
              {archivo && !quitarArchivo && (
                <p className="mt-5 inline-flex items-center gap-1.5 text-sm text-key-tinta">
                  <Paperclip aria-hidden="true" className="w-4 h-4" />
                  {archivo.nombre}
                </p>
              )}
            </article>
          </div>
        </aside>
      </div>
      <ConfirmarSalida abierto={aviso.abierto} onSeguir={aviso.seguir} onSalir={aviso.salir} />
    </form>
  );
};

/** Confirmación al salir con cambios sin guardar: los dos botones nombran lo que hacen. */
const ConfirmarSalida: React.FC<{ abierto: boolean; onSeguir: () => void; onSalir: () => void }> = ({
  abierto,
  onSeguir,
  onSalir,
}) => {
  const titulo = useId();

  return (
    <Hoja abierta={abierto} onCerrar={onSeguir} etiquetadaPor={titulo} ancho="md:max-w-md">
      {({ cerrar }) => (
      <div className="bg-key-blanco border-[0.8px] border-key-linea p-6 pt-8 md:pt-6">
        <h2 id={titulo} className="text-xl font-semibold text-key-tinta">
          ¿Salir sin guardar?
        </h2>
        <p className="mt-2 text-key-texto">Perderás los cambios que hiciste.</p>
        <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-2">
          <button
            type="button"
            onClick={() => cerrar()}
            className={`h-11 px-5 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer ${foco}`}
          >
            Seguir editando
          </button>
          <button
            type="button"
            onClick={onSalir}
            className={`h-11 px-5 rounded-full pulsa bg-estado-error text-sm font-semibold text-key-blanco hover:opacity-90 cursor-pointer ${foco}`}
          >
            Salir sin guardar
          </button>
        </div>
      </div>
      )}
    </Hoja>
  );
};
