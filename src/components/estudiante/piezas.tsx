import React from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { entradaFila } from '../../hooks/useEntradaLista';
import type { SprintConfig, TestAttemptRecord } from '../../types/exam';
import { duracion, formatoFecha } from './formato';
import { claseFilaDetalle, useDetalleFila } from '../detalle/DetalleFila';
import { BotonVista, EnlaceVista } from '../detalle/AccionesVista';
import { parteDe, simulacro } from '../../estado/banco';
import { contestadas, nombreNivelDeIntento, puntajeDeIntento } from '../../estado/puntaje';
import { rutas } from '../../rutas';

/**
 * Piezas del portal del estudiante con el estilo de Key para la plataforma interna
 * (ADR marca/0003): bordes negros finos de 0.8 px, formas rectas, botones en pastilla
 * y el azul Key solo para acciones. Las comparten Inicio, Pruebas, Material y Resultados.
 */

const anilloFoco =
  'focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-key-azul';

/** Botón en pastilla (acción en la misma pantalla). Para navegar, usar BotonPastilla de landing. */
export const Pastilla: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'azul' | 'blanca' | 'borde'; grande?: boolean }
> = ({ variante = 'azul', grande = false, className = '', children, ...resto }) => {
  const estilos = {
    azul: 'bg-key-azul text-key-fijo-blanco hover:bg-key-azul-hover',
    blanca: 'bg-key-blanco text-key-tinta hover:bg-key-gris-claro',
    borde: 'bg-key-blanco text-key-tinta border-[0.8px] border-key-linea hover:bg-key-gris-claro',
  }[variante];
  return (
    <button
      type="button"
      {...resto}
      className={`inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap cursor-pointer
        transition-[background-color] duration-200 ease-key 
        disabled:opacity-60 disabled:cursor-not-allowed ${grande ? 'h-[52px] px-8 text-boton-grande' : 'h-(--size-control) px-5 text-sm'}
        ${estilos} ${anilloFoco} ${className}`}
    >
      {children}
    </button>
  );
};

/** Título de página del portal: grande y sobrio, con una línea de apoyo opcional. */
export const TituloPagina: React.FC<{ titulo: string; apoyo?: string; accion?: React.ReactNode }> = ({
  titulo,
  apoyo,
  accion,
}) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-key-tinta font-semibold text-h1-movil sm:text-h1 tracking-[-0.01em]">
        {titulo}
      </h1>
      {apoyo && <p className="mt-1 text-key-texto text-base sm:text-lg">{apoyo}</p>}
    </div>
    {accion}
  </div>
);

/** Encabezado de un bloque dentro del marco: título y enlace «Ver …». */
export const EncabezadoBloque: React.FC<{
  id: string;
  titulo: string;
  enlace?: { texto: string; ruta: string };
  nivel?: 'h2' | 'h3';
}> = ({ id, titulo, enlace, nivel = 'h2' }) => {
  const Titulo = nivel;
  return (
    <div className="flex items-baseline justify-between gap-3">
      <Titulo id={id} className="text-xl font-semibold text-key-tinta">
        {titulo}
      </Titulo>
      {enlace && (
        <Link
          to={enlace.ruta}
          className={`inline-flex items-center gap-1 min-h-11 -my-3 text-sm font-semibold text-key-azul-texto hover:underline underline-offset-4 rounded-sm ${anilloFoco}`}
        >
          {enlace.texto}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
};

/**
 * La acción protagonista: el simulacro completo en un bloque azul plano, a sangre dentro
 * del marco (sin radio), como los bloques azules de keyinstitute.com.
 */
export const BloqueSimulacro: React.FC<{ onEmpezar: () => void; titulo?: 'h2' | 'h1' }> = ({
  onEmpezar,
  titulo = 'h2',
}) => {
  const minutos = simulacro.partes.reduce((s, p) => s + p.minutos, 0);
  const preguntas = Object.keys(simulacro.preguntas).length;
  const Titulo = titulo;
  return (
    <section aria-labelledby="bloque-simulacro" className="bg-key-azul text-key-fijo-blanco px-6 py-8 sm:px-9 sm:py-9">
      <p className="text-base">Simulacro completo</p>
      <Titulo
        id="bloque-simulacro"
        className="mt-2 font-bold tracking-[-0.02em] text-balance text-[30px] leading-[34px] sm:text-[40px] sm:leading-[44px]"
      >
        Haz la prueba como el día del examen
      </Titulo>
      <p className="mt-3 text-base">
        Lectura, Redacción y Matemáticas ·{' '}
        <span className="font-mono-num">
          {minutos}&nbsp;min · {preguntas} preguntas
        </span>
      </p>
      <Pastilla variante="blanca" grande className="mt-6" onClick={onEmpezar} data-origen>
        Empezar simulacro
      </Pastilla>
    </section>
  );
};

/**
 * Fila de un sprint: solo el nombre y «Empezar» a un clic. Materia, minutos, preguntas y la
 * descripción son el detalle (al pasar el cursor, o con la vista previa al mantener presionado).
 */
export const FilaSprint: React.FC<{
  sprint: SprintConfig;
  onEmpezar: () => void;
  /** Entrada escalonada de la primera carga (useEntradaLista); sin ella, la fila aparece quieta. */
  entrada?: { entrando: boolean; indice: number };
}> = ({ sprint, onEmpezar, entrada }) => {
  const anim = entrada ? entradaFila(entrada.entrando, entrada.indice) : { className: '' };
  const materia = parteDe(sprint.parte).titulo;
  const minutos = `${sprint.durationMinutes} min`;
  const preguntas = sprint.questionIds.length;
  const d = useDetalleFila({
    titulo: sprint.title,
    resumen: `${materia} · ${minutos} · ${preguntas} preguntas`,
    descripcion: sprint.description,
    datos: [
      ['Sprint', sprint.code],
      ['Materia', materia],
      ['Duración', minutos],
      ['Preguntas', String(preguntas)],
    ],
    acciones: ({ cerrar, cerrarYa }) => (
      <>
        <BotonVista
          data-origen
          onClick={() => {
            cerrarYa();
            onEmpezar();
          }}
        >
          Empezar
        </BotonVista>
        <BotonVista variante="borde" onClick={cerrar}>
          Cerrar
        </BotonVista>
      </>
    ),
  });
  return (
  <li
    style={anim.style}
    {...d.propsFila}
    className={`${anim.className} ${claseFilaDetalle} border-b-[0.8px] border-key-linea last:border-b-0`}
  >
    <button
      type="button"
      onClick={onEmpezar}
      data-origen
      aria-describedby={d.idDetalle}
      className="group w-full min-h-14 py-3.5 flex items-center gap-4 text-left cursor-pointer hover:bg-key-gris-claro focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul"
    >
      <span className="min-w-0 flex-1">
        <span title={sprint.title} className="block line-clamp-2 lg:line-clamp-1 text-base font-medium text-key-tinta">{sprint.title}</span>
        {d.linea}
      </span>
      <span className="shrink-0 text-sm font-semibold text-key-azul-texto group-hover:underline underline-offset-4">
        Empezar
      </span>
    </button>
    {d.elementos}
  </li>
  );
};

/**
 * Tres datos del estudiante en celdas con borde: pruebas hechas, puntaje del último simulacro y su
 * nivel. El progreso se mide solo con el simulacro (ADR examen/0004).
 */
export const DatosEstudiante: React.FC<{ pruebas: number; ultimoSimulacro: TestAttemptRecord | null }> = ({
  pruebas,
  ultimoSimulacro,
}) => {
  const sinNivel = ultimoSimulacro ? contestadas(ultimoSimulacro.answers) === 0 : false;
  // [etiqueta corta (celular), etiqueta completa, valor]: en celular las tres celdas no caben con las largas.
  const datos: [string, string, React.ReactNode][] = [
    ['Pruebas', 'Pruebas hechas', String(pruebas)],
    ['Simulacro', 'Último simulacro', ultimoSimulacro && !sinNivel ? String(ultimoSimulacro.scaledScore) : <SinDato />],
    ['Nivel', 'Nivel', ultimoSimulacro ? nombreNivelDeIntento(ultimoSimulacro) : <SinDato />],
  ];
  return (
  <dl className="grid grid-cols-[auto_auto_minmax(0,1fr)] sm:grid-cols-3 border-[0.8px] border-key-linea">
    {datos.map(([corto, termino, valor]) => (
      <div key={termino} className="px-2 min-[360px]:px-3 py-3 sm:p-4 border-l-[0.8px] border-key-linea first:border-l-0 min-w-0">
        <dt className="text-nota min-[360px]:text-sm leading-tight text-key-texto-suave">
          <span className="sm:hidden">{corto}</span>
          <span className="max-sm:hidden">{termino}</span>
        </dt>
        <dd className={`mt-0.5 font-semibold text-key-tinta ${termino === 'Nivel' ? 'text-base sm:text-lg leading-7 sm:leading-8 break-words' : 'text-xl sm:text-2xl font-mono-num'}`}>
          {valor}
        </dd>
      </div>
    ))}
  </dl>
  );
};

/**
 * Fila de un intento: el nombre y el nivel; abre su resultado y solucionario. La fecha, las
 * correctas y el tiempo son el detalle.
 */
export const FilaIntento: React.FC<{ intento: TestAttemptRecord }> = ({ intento }) => {
  const fecha = formatoFecha.format(new Date(intento.completedAt));
  const correctas = `${intento.totalCorrect}/${intento.totalQuestions} correctas`;
  const d = useDetalleFila({
    titulo: intento.modeTitle,
    resumen: `${fecha} · ${correctas}`,
    datos: [
      ['Fecha', fecha],
      ['Correctas', `${intento.totalCorrect}/${intento.totalQuestions}`],
      ['Puntaje', intento.mode === 'simulacro' ? String(intento.scaledScore) : 'Solo en el simulacro'],
      ['Nivel', nombreNivelDeIntento(intento)],
      ['Tiempo', duracion(intento.durationSeconds)],
    ],
    acciones: ({ cerrar, cerrarYa }) => (
      <>
        <EnlaceVista to={rutas.resultados(intento.id)} alIr={cerrarYa}>
          Ver resultado
        </EnlaceVista>
        <BotonVista variante="borde" onClick={cerrar}>
          Cerrar
        </BotonVista>
      </>
    ),
  });
  return (
  <li {...d.propsFila} className={`${claseFilaDetalle} border-b-[0.8px] border-key-linea last:border-b-0`}>
    <Link
      to={rutas.resultados(intento.id)}
      aria-describedby={d.idDetalle}
      className="group min-h-14 py-3 flex items-center gap-3 hover:bg-key-gris-claro focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-key-azul"
    >
      <span className="min-w-0 flex-1">
        <span className="block line-clamp-2 lg:line-clamp-1 text-base font-medium text-key-tinta group-hover:underline underline-offset-4">
          {intento.modeTitle}
        </span>
        {d.linea}
      </span>
      <NivelDeIntento intento={intento} />
    </Link>
    {d.elementos}
  </li>
  );
};

/** Celda sin dato: se ve «—», y el lector de pantalla dice «Sin dato» en vez de omitirla o leer «raya». */
export const SinDato: React.FC = () => (
  <>
    <span aria-hidden="true">—</span>
    <span className="sr-only">Sin dato</span>
  </>
);

/** Estado vacío dentro de un bloque: una invitación a actuar, no una disculpa. */
export const Vacio: React.FC<{ texto: string; accion?: React.ReactNode }> = ({ texto, accion }) => (
  <div className="bg-key-gris-claro p-5">
    <p className="text-base text-key-texto">{texto}</p>
    {accion && <div className="mt-4">{accion}</div>}
  </div>
);

/** Puntaje y nivel de un intento; en un sprint, el nivel es un estimado del tema. */
export const NivelDeIntento: React.FC<{ intento: TestAttemptRecord }> = ({ intento }) => {
  const { puntaje, estimado } = puntajeDeIntento(intento);
  const sinRespuestas = contestadas(intento.answers) === 0;
  return (
    <span className="shrink-0 text-right">
      {!estimado && !sinRespuestas && <span className="block text-lg font-semibold text-key-tinta font-mono-num">{puntaje}</span>}
      <span className={`block text-sm ${estimado ? 'font-semibold text-key-tinta' : 'text-key-texto-suave'}`}>
        {nombreNivelDeIntento(intento)}
      </span>
      {estimado && !sinRespuestas && <span className="block text-sm text-key-texto-suave">estimado del tema</span>}
    </span>
  );
};
