import React, { useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import type { ParteId, PreguntaPaa, Respuesta, TestAttemptRecord, TestMode } from '../types/exam';
import { LogoKey } from './brand/LogoKey';
import { TextoPaa } from './examen/TextoPaa';
import { EscalaNiveles } from './progreso/EscalaNiveles';
import { esCorrecta, parteDe } from '../estado/banco';
import { formatoFechaHora } from './estudiante/formato';
import { NIVEL_NINGUNO, contestadas, escalaArea, nivelDe, textoMeta } from '../estado/puntaje';
import { AVISO_AFILIACION, AVISO_PUNTAJE } from '../legal/avisos';
import { LayoutGroup } from 'motion/react';
import { NumeroRodante } from '../movimiento/NumeroRodante';
import { FondoActivo } from '../movimiento/FondoActivo';

interface ResultsViewProps {
  testMode: TestMode;
  /** Preguntas del intento; null si el intento es de la versión anterior del banco. */
  preguntas: PreguntaPaa[] | null;
  answers: Record<string, Respuesta>;
  attemptRecord?: TestAttemptRecord | null;
  onBackToPortal: () => void;
  /** Texto del botón de volver: depende de quién mira y a dónde lo lleva. */
  etiquetaVolver?: string;
}

type Filtro = 'todas' | ParteId | 'reforzar';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul';

/**
 * Resultados y solucionario (ADR examen/0004). El simulacro da el puntaje de 400 a 1600 y
 * su nivel; un sprint da un nivel estimado del tema, que no cuenta para el progreso. Debajo, cada
 * pregunta con la respuesta del estudiante y la clave oficial.
 */
export const ResultsView: React.FC<ResultsViewProps> = ({ testMode, preguntas, answers, attemptRecord, onBackToPortal, etiquetaVolver = 'Volver' }) => {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const lista = preguntas ?? [];

  const lectura = lista.filter((q) => q.parte !== 'matematicas');
  const mate = lista.filter((q) => q.parte === 'matematicas');
  const aciertosLectura = preguntas ? lectura.filter((q) => esCorrecta(q, answers[q.id])).length : attemptRecord?.readingCorrect ?? 0;
  const aciertosMate = preguntas ? mate.filter((q) => esCorrecta(q, answers[q.id])).length : attemptRecord?.mathCorrect ?? 0;
  const totalLectura = preguntas ? lectura.length : attemptRecord?.readingTotal ?? 0;
  const totalMate = preguntas ? mate.length : attemptRecord?.mathTotal ?? 0;
  const escalaLectura = totalLectura ? escalaArea(aciertosLectura, totalLectura) : 0;
  const escalaMate = totalMate ? escalaArea(aciertosMate, totalMate) : 0;
  const esSimulacro = testMode === 'simulacro';
  // Simulacro: suma de las dos áreas. Sprint: su área × 2, como estimado del tema.
  const puntaje = esSimulacro ? escalaLectura + escalaMate : Math.min(1600, (escalaLectura || escalaMate) * 2);
  const sinRespuestas = contestadas(answers) === 0;
  const nivel = sinRespuestas ? { nombre: NIVEL_NINGUNO } : nivelDe(puntaje);
  const correctas = aciertosLectura + aciertosMate;
  const total = totalLectura + totalMate;

  const partes = Array.from(new Set(lista.map((q) => q.parte)));
  const visibles = lista.filter((q) =>
    filtro === 'todas' ? true : filtro === 'reforzar' ? !esCorrecta(q, answers[q.id]) : q.parte === filtro,
  );
  // El intento no llegó al servidor: se encoló en este dispositivo (ExamenContext).
  const sinGuardar = attemptRecord?.id === 'ultimo';
  const fecha = attemptRecord ? formatoFechaHora.format(new Date(attemptRecord.completedAt)) : null;

  return (
    <div className="min-h-dvh bg-key-blanco text-key-tinta pb-16">
      <header data-encabezado-fijo className="sticky top-0 z-30 bg-key-blanco border-b-[0.8px] border-key-linea">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 max-[379px]:[&_img]:h-7">
            <span className="hidden sm:inline-flex">
              <LogoKey theme="light" variant="full" />
            </span>
            <span className="sm:hidden inline-flex">
              <LogoKey theme="light" variant="mark-only" />
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToPortal}
            className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-full pulsa border-[0.8px] border-key-linea bg-key-blanco hover:bg-key-gris-claro text-sm font-semibold text-key-tinta whitespace-nowrap cursor-pointer shrink-0 ${foco}`}
          >
            <ArrowLeft aria-hidden="true" className="w-4 h-4" />
            <span>{etiquetaVolver}</span>
          </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {sinGuardar && (
          <p
            role="status"
            className="border-[0.8px] border-estado-alerta bg-estado-alerta-fondo text-estado-alerta px-5 py-3.5 text-base"
          >
            No pudimos guardar este resultado. Se enviará solo la próxima vez que entres con conexión.
          </p>
        )}
        <section aria-labelledby="resultado-titulo" className="border-[0.8px] border-key-linea">
          <div className="bg-key-azul text-key-fijo-blanco px-6 sm:px-9 py-7 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {fecha ? `${attemptRecord?.userName} · ${fecha}` : esSimulacro ? 'Simulacro completo' : 'Sprint'}
              </p>
              <h1 id="resultado-titulo" className="font-display text-h1-movil sm:text-h1 font-semibold mt-2 text-balance">
                {attemptRecord ? attemptRecord.modeTitle : 'Resultados'}
              </h1>
              <p className="mt-2 text-sm">
                {esSimulacro
                  ? sinRespuestas
                    ? 'Responde al menos una pregunta para conocer tu nivel.'
                    : textoMeta(puntaje)
                  : 'No cuenta para tu progreso.'}
              </p>
            </div>
            <div className="shrink-0 md:text-right">
              <p className="text-sm font-medium">{esSimulacro ? 'Tu puntaje' : 'Nivel estimado del tema'}</p>
              {esSimulacro && !sinRespuestas ? (
                <p className="font-mono-num text-5xl font-bold leading-none mt-1">
                  <NumeroRodante valor={puntaje} desde={0} />
                  <span className="text-xl font-semibold"> / 1600</span>
                </p>
              ) : null}
              <p className={`font-semibold ${esSimulacro && !sinRespuestas ? 'mt-2 text-lg' : 'mt-1 text-3xl'}`}>{nivel.nombre}</p>
              <p className="text-sm mt-1 font-mono-num">
                {correctas} de {total} correctas
              </p>
            </div>
          </div>

          <p className="px-6 sm:px-9 py-4 border-t-[0.8px] border-key-linea text-sm text-key-texto">
            {AVISO_PUNTAJE} {AVISO_AFILIACION}
          </p>

          <div className="px-6 sm:px-9 py-5 border-t-[0.8px] border-key-linea">
            <EscalaNiveles puntaje={sinRespuestas ? null : puntaje} compacta />
          </div>

          {esSimulacro && (
            <div className="grid grid-cols-1 sm:grid-cols-2 border-t-[0.8px] border-key-linea">
              {[
                ['Lectura y Redacción', escalaLectura, aciertosLectura, totalLectura],
                ['Matemáticas', escalaMate, aciertosMate, totalMate],
              ].map(([nombre, escala, a, t], i) => (
                <div
                  key={nombre}
                  className={`px-6 sm:px-9 py-5 flex items-center justify-between gap-4 border-key-linea ${
                    i === 1 ? 'max-sm:border-t-[0.8px] sm:border-l-[0.8px]' : ''
                  }`}
                >
                  <div>
                    <div className="font-semibold">{nombre}</div>
                    <div className="text-sm text-key-texto-suave font-mono-num">
                      {a} de {t} correctas
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-2xl font-bold"><NumeroRodante valor={Number(escala)} desde={0} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="solucionario" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 id="solucionario" className="font-display text-lg sm:text-xl font-bold text-key-tinta">
              Solucionario
            </h2>
            {preguntas && (
              <LayoutGroup id="filtro-solucionario">
              <div role="group" aria-label="Filtrar preguntas" className="flex flex-wrap">
                {(
                  [
                    ['todas', `Todas (${lista.length})`],
                    ...(partes.length > 1 ? partes.map((p) => [p, parteDe(p).titulo]) : []),
                    ['reforzar', `Por reforzar (${total - correctas})`],
                  ] as [Filtro, string][]
                ).map(([id, texto]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={filtro === id}
                    onClick={() => setFiltro(id)}
                    className={`relative isolate h-11 px-3.5 -ml-[0.8px] first:ml-0 border-[0.8px] text-sm pulsa-celda cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-key-azul ${
                      filtro === id
                        ? 'bg-key-blanco text-key-fijo-blanco border-key-azul'
                        : 'bg-key-blanco text-key-tinta border-key-linea hover:bg-key-gris-claro'
                    }`}
                  >
                    {filtro === id && <FondoActivo id="fondo-filtro-solucionario" />}
                    {texto}
                  </button>
                ))}
              </div>
              </LayoutGroup>
            )}
          </div>

          <p role="status" className="sr-only">
            {preguntas ? `${visibles.length} ${visibles.length === 1 ? 'pregunta' : 'preguntas'}` : ''}
          </p>

          {!preguntas ? (
            <p className="bg-key-gris-claro p-5 text-key-texto">
              Este intento es de la versión anterior del simulacro: no tiene solucionario.
            </p>
          ) : visibles.length === 0 ? (
            <p className="bg-key-gris-claro p-5 text-key-texto">No hay preguntas por reforzar en este filtro.</p>
          ) : (
            <div className="border-[0.8px] border-key-linea">
              {visibles.map((q) => (
                <PreguntaResuelta key={q.id} pregunta={q} respuesta={answers[q.id]} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

const PreguntaResuelta: React.FC<{ pregunta: PreguntaPaa; respuesta?: string }> = ({ pregunta: q, respuesta }) => {
  const bien = esCorrecta(q, respuesta);
  const clave = q.tipo === 'abierta' ? (q.aceptadas ?? [q.clave]).join(' o ') : q.clave;
  return (
    <article className="border-t-[0.8px] border-key-linea first:border-t-0">
      <div className="px-5 py-3.5 border-b-[0.8px] border-key-linea flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-num text-sm font-semibold text-key-tinta">
          {parteDe(q.parte).titulo} · {q.numero}
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 border-[0.8px] text-sm font-bold ${
            bien
              ? 'bg-estado-exito-fondo text-estado-exito border-estado-exito'
              : respuesta
                ? 'bg-estado-error-fondo text-estado-error border-estado-error'
                : 'bg-key-blanco text-key-texto-suave border-key-linea'
          }`}
        >
          {bien ? <Check aria-hidden="true" className="w-3.5 h-3.5" /> : !respuesta ? null : <X aria-hidden="true" className="w-3.5 h-3.5" />}
          {bien
            ? `Correcta (${respuesta})`
            : respuesta
              ? `Respondiste ${respuesta} · Correcta: ${clave}`
              : `Sin responder · Correcta: ${clave}`}
        </span>
      </div>
      <div className="p-5 sm:p-6 space-y-4">
        {q.figura && (
          <img src={q.figura} alt={q.descripcionFigura ?? 'Figura del ejercicio'} className="max-h-56 w-auto max-w-full mx-auto oscuro:bg-key-fijo-blanco oscuro:p-2" loading="lazy" />
        )}
        <TextoPaa texto={q.enunciado} className="text-base leading-relaxed text-key-tinta" />
        {q.tipo === 'opcion' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {q.opciones.map((opt) => {
              const esClave = opt.id === q.clave;
              const esSuya = opt.id === respuesta;
              return (
                <div
                  key={opt.id}
                  className={`p-3 border-[0.8px] text-sm flex items-start gap-2.5 ${
                    esClave
                      ? 'border-estado-exito bg-estado-exito-fondo text-estado-exito font-semibold'
                      : esSuya
                        ? 'border-estado-error bg-estado-error-fondo text-estado-error'
                        : 'border-key-linea bg-key-blanco text-key-texto'
                  }`}
                >
                  <span className="w-6 h-6 font-mono-num font-bold text-nota flex items-center justify-center shrink-0 border-[0.8px] border-current">
                    {opt.id}
                  </span>
                  <span className="flex-1 pt-0.5">
                    <TextoPaa texto={opt.texto} enLinea />
                  </span>
                  {(esClave || esSuya) && (
                    <span className="ml-auto shrink-0 pt-0.5 text-sm font-semibold">
                      {esClave && esSuya ? 'Tu respuesta · Correcta' : esClave ? 'Correcta' : 'Tu respuesta'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {q.retroalimentacion && (
          <div className="border-l-2 border-key-azul bg-key-gris-claro px-4 py-3.5">
            <p className="text-sm font-semibold text-key-tinta mb-1.5">Explicación</p>
            <TextoPaa texto={q.retroalimentacion} className="text-sm leading-relaxed text-key-texto" />
          </div>
        )}
      </div>
    </article>
  );
};
