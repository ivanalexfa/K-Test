import React, { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ChevronLeft, ChevronRight, LayoutGrid, CheckCircle2 } from 'lucide-react';
import { Header } from '../components/Header';
import { VistaPregunta } from '../components/examen/VistaPregunta';
import { TextoPaa } from '../components/examen/TextoPaa';
import { FormulaModal } from '../components/FormulaModal';
import { QuestionNavigatorModal } from '../components/QuestionNavigatorModal';
import { SectionTransitionModal } from '../components/SectionTransitionModal';
import { LogoKey } from '../components/brand/LogoKey';
import { useExamen } from '../estado/useExamen';
import { examenDeClave, tituloDeExamen } from '../estado/examenes';
import { ORDEN_PARTES, parteDe, preguntasDelExamen } from '../estado/banco';
import { rutas } from '../rutas';

/**
 * Examen en curso: /examen/simulacro o /examen/<id de sprint>. ADR examen/0003.
 *
 * Si se llega a la URL sin un examen en curso (enlace directo o recarga a mitad del examen),
 * se muestra una pantalla para empezarlo: nunca se reinicia solo ni se pierden respuestas
 * sin avisar.
 */
export const PaginaExamen: React.FC = () => {
  const { clave = '' } = useParams();
  const examen = useExamen();
  const definicion = examenDeClave(clave);

  if (!definicion) return <Navigate to={rutas.pruebas} replace />;
  if (examen.enCurso !== clave) {
    return <EmpezarExamen titulo={tituloDeExamen(clave)} onEmpezar={() => examen.iniciar(definicion.modo, definicion.sprint)} />;
  }
  return examen.enIntro ? <InstruccionesParte /> : <ExamenEnCurso />;
};

const EmpezarExamen: React.FC<{ titulo: string; onEmpezar: () => void }> = ({ titulo, onEmpezar }) => (
  <main className="min-h-dvh flex items-center justify-center bg-key-blanco px-5">
    <div className="w-full max-w-md bg-key-blanco border-[0.8px] border-key-negro p-8 space-y-6 text-center">
      <h1 className="text-2xl font-semibold text-key-tinta text-balance">{titulo}</h1>
      <p className="text-key-texto">
        Este examen no está en curso. Si recargaste la página a mitad del examen, tus respuestas
        no se guardaron: puedes empezarlo de nuevo.
      </p>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onEmpezar}
          className="h-12 rounded-full bg-key-azul hover:bg-key-azul-hover text-key-blanco font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
        >
          Empezar examen
        </button>
        <Link
          to={rutas.pruebas}
          className="h-12 inline-flex items-center justify-center rounded-full border-[0.8px] border-key-negro text-key-tinta font-semibold hover:bg-key-gris-claro transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
        >
          Volver a mis pruebas
        </Link>
      </div>
    </div>
  </main>
);

/**
 * Antes de cada parte: su nombre, tiempo, cantidad de ejercicios e instrucciones, como la portada
 * de cada parte del folleto. El reloj empieza con «Empezar».
 */
const InstruccionesParte: React.FC = () => {
  const { parte, numeroParte, totalPartes, preguntas, sprint, comenzarParte } = useExamen();
  const minutos = sprint ? sprint.durationMinutes : parte.minutos;
  return (
    <div className="min-h-dvh flex flex-col bg-key-blanco">
      <header className="h-16 px-5 sm:px-8 flex items-center border-b-[0.8px] border-key-negro">
        <LogoKey theme="light" variant="full" />
      </header>
      <main className="flex-1 px-5 sm:px-8 py-8 lg:py-12">
        <div className="max-w-3xl mx-auto">
          <p className="text-sm text-key-texto-suave">
            {sprint ? `Sprint ${sprint.code}` : `Parte ${numeroParte} de ${totalPartes}`}
          </p>
          <h1 className="mt-1 text-[32px] leading-10 font-semibold text-key-tinta">
            {sprint ? sprint.title : parte.titulo}
          </h1>
          <dl className="mt-6 grid grid-cols-2 max-w-sm border-[0.8px] border-key-negro">
            <div className="px-5 py-3">
              <dt className="text-sm text-key-texto-suave">Tiempo</dt>
              <dd className="font-mono-num text-2xl font-semibold text-key-tinta">{minutos} min</dd>
            </div>
            <div className="px-5 py-3 border-l-[0.8px] border-key-negro">
              <dt className="text-sm text-key-texto-suave">Ejercicios</dt>
              <dd className="font-mono-num text-2xl font-semibold text-key-tinta">{preguntas.length}</dd>
            </div>
          </dl>
          {parte.instrucciones && (
            <section aria-labelledby="instrucciones" className="mt-8">
              <h2 id="instrucciones" className="sr-only">
                Instrucciones
              </h2>
              <TextoPaa texto={parte.instrucciones} marcadores={parte.id === 'redaccion' ? 'enunciados' : undefined} className="text-key-texto leading-relaxed [&_strong]:text-key-tinta" />
            </section>
          )}
          {parte.id === 'matematicas' && (
            <p className="mt-6 bg-key-gris-claro border-l-2 border-key-azul px-4 py-3 text-key-texto">
              Durante esta parte puedes abrir la información de referencia con el botón «Fórmulas».
            </p>
          )}
          <button
            type="button"
            onClick={comenzarParte}
            className="mt-8 h-[52px] px-8 rounded-full bg-key-azul hover:bg-key-azul-hover text-[17px] font-semibold text-key-blanco transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Empezar {sprint ? 'sprint' : parte.titulo}
          </button>
        </div>
      </main>
    </div>
  );
};

const ExamenEnCurso: React.FC = () => {
  const {
    modo,
    sprint,
    parte,
    numeroParte,
    totalPartes,
    preguntas,
    indice,
    pregunta,
    respuestas,
    marcadas,
    segundosRestantes,
    irAPregunta,
    responder,
    alternarMarca,
    avanzarSeccion,
    terminar,
  } = useExamen();

  const [cronometroVisible, setCronometroVisible] = useState(true);
  const [formulasAbierto, setFormulasAbierto] = useState(false);
  const [navegadorAbierto, setNavegadorAbierto] = useState(false);
  const [cierreParte, setCierreParte] = useState(false);
  const [terminarAbierto, setTerminarAbierto] = useState(false);

  const respondidas = preguntas.filter((q) => Boolean(respuestas[q.id])).length;
  const marcadasCount = preguntas.filter((q) => Boolean(marcadas[q.id])).length;
  const esUltima = indice === preguntas.length - 1;
  const esUltimaParte = numeroParte === totalPartes;
  const siguiente = !esUltimaParte && !sprint ? parteDe(ORDEN_PARTES[numeroParte]) : null;

  const todas = preguntasDelExamen(modo, sprint);
  const respondidasExamen = todas.filter((q) => Boolean(respuestas[q.id])).length;
  const marcadasExamen = todas.filter((q) => Boolean(marcadas[q.id])).length;

  const titulo = sprint ? `Sprint ${sprint.code} · ${sprint.title}` : `Parte ${numeroParte} · ${parte.titulo}`;

  return (
    <div className="h-dvh flex flex-col bg-key-blanco text-key-tinta overflow-hidden">
      <Header
        esMatematicas={parte.id === 'matematicas'}
        sectionTitle={titulo}
        currentQuestionIndex={indice}
        totalQuestions={preguntas.length}
        secondsRemaining={segundosRestantes}
        timerVisible={cronometroVisible}
        onToggleTimer={() => setCronometroVisible((v) => !v)}
        onOpenFormulaModal={() => setFormulasAbierto(true)}
        onOpenNavigatorModal={() => setNavegadorAbierto(true)}
        answeredCount={respondidas}
        flaggedCount={marcadasCount}
        onTerminar={() => setTerminarAbierto(true)}
      />

      <main className="flex-1 min-h-0">
        <VistaPregunta
          key={pregunta.id}
          pregunta={pregunta}
          posicion={indice + 1}
          total={preguntas.length}
          respuesta={respuestas[pregunta.id]}
          marcada={Boolean(marcadas[pregunta.id])}
          onResponder={responder}
          onMarcar={alternarMarca}
        />
      </main>

      <footer className="shrink-0 bg-key-blanco border-t-[0.8px] border-key-negro">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={indice === 0}
            onClick={() => irAPregunta(Math.max(0, indice - 1))}
            className="inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-full text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul border-[0.8px] border-key-negro bg-key-blanco hover:bg-key-gris-claro text-key-tinta disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronLeft aria-hidden="true" className="w-4 h-4" />
            <span className="max-[379px]:sr-only">Anterior</span>
          </button>

          <button
            type="button"
            onClick={() => setNavegadorAbierto(true)}
            className="inline-flex items-center gap-2 h-11 px-2 sm:px-4 text-sm text-key-tinta hover:underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-key-azul"
          >
            <LayoutGrid aria-hidden="true" className="w-4 h-4 text-key-azul" />
            <span>
              <span className="max-[379px]:hidden">Pregunta </span>
              <strong className="font-mono-num">{indice + 1}</strong> de{' '}
              <strong className="font-mono-num">{preguntas.length}</strong>
            </span>
          </button>

          {!esUltima ? (
            <button
              type="button"
              onClick={() => irAPregunta(Math.min(preguntas.length - 1, indice + 1))}
              className="inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-full text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul bg-key-azul hover:bg-key-azul-hover text-key-blanco"
            >
              <span>Siguiente</span>
              <ChevronRight aria-hidden="true" className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCierreParte(true)}
              className="inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-full text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul bg-key-azul hover:bg-key-azul-hover text-key-blanco"
            >
              <CheckCircle2 aria-hidden="true" className="w-4 h-4" />
              <span>{siguiente ? `Terminar ${parte.titulo}` : 'Entregar y Guardar'}</span>
            </button>
          )}
        </div>
      </footer>

      <FormulaModal isOpen={formulasAbierto} onClose={() => setFormulasAbierto(false)} />

      <QuestionNavigatorModal
        isOpen={navegadorAbierto}
        onClose={() => setNavegadorAbierto(false)}
        sectionTitle={titulo}
        questions={preguntas}
        currentQuestionIndex={indice}
        answers={respuestas}
        flaggedQuestions={marcadas}
        onSelectQuestionIndex={irAPregunta}
        onRequestFinishSection={() => setCierreParte(true)}
      />

      <SectionTransitionModal
        isOpen={cierreParte}
        onClose={() => setCierreParte(false)}
        titulo={siguiente ? `¿Terminar ${parte.titulo}?` : '¿Entregar y guardar tus resultados?'}
        mensaje={
          siguiente
            ? `Como en la PAA, al pasar a ${siguiente.titulo} ya no podrás volver a cambiar tus respuestas de ${parte.titulo}.`
            : 'Tus respuestas y tu puntaje se guardan en tu historial para que veas el solucionario.'
        }
        accion={siguiente ? `Pasar a ${siguiente.titulo}` : 'Guardar y Ver Resultados'}
        respondidas={respondidas}
        total={preguntas.length}
        marcadas={marcadasCount}
        onConfirmar={avanzarSeccion}
      />

      <SectionTransitionModal
        isOpen={terminarAbierto}
        onClose={() => setTerminarAbierto(false)}
        titulo="¿Terminar el examen ahora?"
        mensaje={
          esUltimaParte
            ? 'Se califica lo que respondiste hasta ahora y verás tus resultados.'
            : 'Se califica lo que respondiste hasta ahora; las partes que faltan cuentan como sin responder.'
        }
        accion="Terminar y ver resultados"
        respondidas={respondidasExamen}
        total={todas.length}
        marcadas={marcadasExamen}
        onConfirmar={terminar}
      />
    </div>
  );
};
