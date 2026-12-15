import React, { useEffect, useId, useRef, useState } from 'react';
import { LayoutGroup } from 'motion/react';
import { FondoActivo } from '../../movimiento/FondoActivo';
import type { GrupoPaa, PreguntaPaa } from '../../types/exam';
import { grupoDe } from '../../estado/banco';
import { respuestaAbiertaValida } from '../../estado/banco';
import { BarraPregunta, Opciones } from './piezas';
import { TextoPaa } from './TextoPaa';
import { useEstadoPregunta } from './useEstadoPregunta';

interface Props {
  pregunta: PreguntaPaa;
  posicion: number;
  total: number;
  respuesta?: string;
  marcada: boolean;
  onResponder: (respuesta: string) => void;
  onMarcar: () => void;
}

const tieneTexto = (g?: GrupoPaa) => Boolean(g && (g.cuerpo || g.textos.length));

/** Una figura del folleto, con su descripción como texto alternativo. */
const Figura: React.FC<{ src: string; descripcion?: string }> = ({ src, descripcion }) => (
  <figure className="my-2 flex justify-center">
    <img
      src={src}
      alt={descripcion ?? 'Figura del ejercicio'}
      className="max-h-[38vh] w-auto max-w-full object-contain oscuro:bg-key-fijo-blanco oscuro:p-2"
      loading="lazy"
    />
  </figure>
);

/** La fuente del texto, como la línea de crédito del folleto: chica, en cursiva y con el enlace activo. */
const Fuente: React.FC<{ texto: string }> = ({ texto }) => {
  const partes = texto.split(/(https?:\/\/\S+)/);
  return (
    <p className="mt-4 text-sm italic leading-snug text-key-texto-suave break-words">
      {partes.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-key-tinta">
            {p}
          </a>
        ) : (
          p
        ),
      )}
    </p>
  );
};

/** El texto de un grupo: la lectura (o las lecturas A y B), el segmento de Redacción o la gráfica. */
const TextoGrupo: React.FC<{ grupo: GrupoPaa; parte: PreguntaPaa['parte'] }> = ({ grupo, parte }) => {
  const marcadores = parte === 'redaccion' ? 'enunciados' : parte === 'lectura' ? 'lineas' : undefined;
  return (
    <div className="text-base leading-[1.8] text-key-texto">
      {grupo.encabezado && <p className="text-sm font-semibold text-key-tinta mb-2">{grupo.encabezado}</p>}
      {grupo.introduccion && <p className="italic text-key-texto-suave mb-5">{grupo.introduccion}</p>}
      {grupo.cuerpo && <TextoPaa texto={grupo.cuerpo} marcadores={marcadores} />}
      {grupo.textos.map((t) => (
        <section key={t.titulo} className="mt-6 first:mt-0">
          <h3 className="text-base font-semibold text-key-tinta mb-2">{t.titulo}</h3>
          {t.introduccion && <p className="italic text-key-texto-suave mb-5">{t.introduccion}</p>}
          <TextoPaa texto={t.cuerpo} marcadores={marcadores} />
          {t.fuente && <Fuente texto={t.fuente} />}
        </section>
      ))}
      {grupo.figura && <Figura src={grupo.figura} descripcion={grupo.descripcionFigura} />}
      {grupo.notas.length > 0 && (
        <div className="mt-6 pt-3 border-t-[0.8px] border-key-gris text-sm text-key-texto-suave space-y-1">
          {grupo.notas.map((n) => (
            <TextoPaa key={n} texto={n} />
          ))}
        </div>
      )}
      {grupo.fuente && <Fuente texto={grupo.fuente} />}
    </div>
  );
};

/** Respuesta abierta (ejercicios 46 al 55): un campo y las reglas para escribir el número. */
const RespuestaAbierta: React.FC<{
  pregunta: PreguntaPaa;
  respuesta?: string;
  instrucciones?: string;
  onResponder: (r: string) => void;
}> = ({ pregunta, respuesta = '', instrucciones, onResponder }) => {
  const id = useId();
  const invalida = respuesta !== '' && !respuestaAbiertaValida(respuesta);
  const casillas = Array.from({ length: 4 }, (_, i) => respuesta[i] ?? '');
  return (
    <div className="border-[0.8px] border-key-linea p-5">
      <label htmlFor={id} className="block font-semibold text-key-tinta">
        Tu respuesta a la pregunta {pregunta.numero}
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          id={id}
          value={respuesta}
          onChange={(e) =>
            onResponder(e.target.value.replace(/,/g, '.').replace(/[^0-9./]/g, '').slice(0, 4))
          }
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={invalida}
          placeholder="7/12"
          aria-describedby={invalida ? `${id}-error` : undefined}
          className={`w-40 h-14 px-4 border-[0.8px] font-mono-num text-2xl text-key-tinta text-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul ${
            invalida ? 'border-estado-error' : 'border-key-linea'
          }`}
        />
        <div
          aria-hidden="true"
          className="grid grid-cols-4 border-[0.8px] border-key-linea h-14 w-36 shrink-0"
        >
          {casillas.map((ch, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-center font-mono-num text-lg transition-colors duration-200 ${
                idx > 0 ? 'border-l-[0.8px] border-key-linea' : ''
              } ${ch ? 'bg-key-azul text-key-fijo-blanco font-semibold' : 'bg-key-blanco text-key-texto-suave'}`}
            >
              {ch || '·'}
            </div>
          ))}
        </div>
      </div>
      {/* El espacio del aviso está siempre reservado: al escribir, lo de abajo no se mueve. */}
      <p
        id={`${id}-error`}
        aria-live="polite"
        className="mt-2 min-h-[4.25rem] text-sm leading-[22px] text-estado-error sm:min-h-[2.75rem]"
      >
        {invalida
          ? 'Usa hasta 4 caracteres: números, punto decimal o una fracción como 7/12.'
          : ''}
      </p>
      {instrucciones && (
        <details className="mt-4 text-sm text-key-texto">
          <summary className="cursor-pointer font-semibold text-key-tinta">Reglas para escribir la respuesta</summary>
          <div className="mt-3">
            <TextoPaa texto={instrucciones} />
          </div>
        </details>
      )}
    </div>
  );
};

/**
 * Una pregunta de la Prueba de práctica (ADR examen/0003). Con lectura o segmento, el texto y la
 * pregunta van lado a lado en un marco (en celular, «Texto · Pregunta» en dos celdas). En
 * Matemáticas, una columna. Cada panel se desplaza por dentro: la pantalla no hace scroll.
 */
export const VistaPregunta: React.FC<Props> = ({ pregunta, posicion, total, respuesta, marcada, onResponder, onMarcar }) => {
  const grupo = grupoDe(pregunta.grupo);
  const conTexto = tieneTexto(grupo);
  const { tachadas, tachar } = useEstadoPregunta(pregunta.id);
  const [vista, setVista] = useState<'texto' | 'pregunta'>('pregunta');
  const raiz = useRef<HTMLDivElement>(null);
  // Al llegar a una pregunta (por avance automático, teclado o «Siguiente»), el foco va a ella.
  useEffect(() => {
    raiz.current?.querySelector<HTMLElement>('[data-titulo-pregunta]')?.focus({ preventScroll: true });
  }, []);

  const columnaPregunta = (
    <div className="space-y-5">
      <BarraPregunta pregunta={pregunta} posicion={posicion} total={total} marcada={marcada} onMarcar={onMarcar} />
      {!conTexto && grupo?.encabezado && !grupo.instrucciones && (
        <p className="text-sm font-semibold text-key-tinta">{grupo.encabezado}</p>
      )}
      {!conTexto && grupo?.figura && <Figura src={grupo.figura} descripcion={grupo.descripcionFigura} />}
      {pregunta.figura && <Figura src={pregunta.figura} descripcion={pregunta.descripcionFigura} />}
      <TextoPaa texto={pregunta.enunciado} className="text-lg leading-relaxed lg:text-xl lg:leading-[30px] text-key-tinta" />
      {pregunta.tipo === 'opcion' ? (
        <Opciones
          pregunta={pregunta}
          seleccion={respuesta}
          tachadas={tachadas}
          onSeleccionar={onResponder}
          onTachar={tachar}
          columnas={pregunta.parte === 'matematicas' ? 2 : 1}
        />
      ) : (
        <RespuestaAbierta
          pregunta={pregunta}
          respuesta={respuesta}
          instrucciones={grupo?.instrucciones}
          onResponder={onResponder}
        />
      )}
    </div>
  );

  if (!conTexto || !grupo) {
    return (
      <div ref={raiz} className="h-full overflow-y-auto custom-scrollbar">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-6">{columnaPregunta}</div>
      </div>
    );
  }

  const celda = (activa: boolean) =>
    `relative isolate h-11 border-[0.8px] border-key-linea -ml-[0.8px] first:ml-0 text-sm cursor-pointer pulsa-celda focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul ${
      activa ? 'bg-key-blanco text-key-fijo-blanco font-semibold' : 'bg-key-blanco text-key-tinta hover:bg-key-gris-claro'
    }`;
  const etiquetaTexto = pregunta.parte === 'redaccion' ? 'Texto' : 'Lectura';

  return (
    <div ref={raiz} className="h-full flex flex-col max-w-7xl mx-auto w-full lg:px-6 lg:py-5">
      <LayoutGroup id="vista-pregunta">
      <div role="group" aria-label="Ver" className="lg:hidden grid grid-cols-2 px-5 py-3 shrink-0">
        <button type="button" aria-pressed={vista === 'texto'} onClick={() => setVista('texto')} className={celda(vista === 'texto')}>
          {vista === 'texto' && <FondoActivo id="fondo-vista-pregunta" />}
          {etiquetaTexto}
        </button>
        <button type="button" aria-pressed={vista === 'pregunta'} onClick={() => setVista('pregunta')} className={celda(vista === 'pregunta')}>
          {vista === 'pregunta' && <FondoActivo id="fondo-vista-pregunta" />}
          Pregunta {pregunta.numero}
        </button>
      </div>
      </LayoutGroup>
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:border-[0.8px] border-key-linea">
        <section
          // El texto se desplaza: con Tab se puede recorrer con el teclado (axe).
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          aria-label={etiquetaTexto}
          className={`min-h-0 overflow-y-auto custom-scrollbar px-5 sm:px-7 py-6 lg:border-r-[0.8px] border-key-linea focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul ${
            vista === 'texto' ? 'block max-lg:animate-[aparece_200ms_both]' : 'hidden lg:block'
          }`}
        >
          <TextoGrupo grupo={grupo} parte={pregunta.parte} />
        </section>
        <section
          aria-label={`Pregunta ${pregunta.numero}`}
          className={`min-h-0 overflow-y-auto custom-scrollbar px-5 sm:px-7 py-6 ${vista === 'pregunta' ? 'block max-lg:animate-[aparece_200ms_both]' : 'hidden lg:block'}`}
        >
          {columnaPregunta}
        </section>
      </div>
    </div>
  );
};
