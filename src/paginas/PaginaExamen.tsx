import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { Header } from '../components/Header';
import { VistaPregunta } from '../components/examen/VistaPregunta';
import { TextoPaa } from '../components/examen/TextoPaa';
import { FormulaModal } from '../components/FormulaModal';
import { QuestionNavigatorModal } from '../components/QuestionNavigatorModal';
import { SectionTransitionModal } from '../components/SectionTransitionModal';
import { LogoKey } from '../components/brand/LogoKey';
import type { SeccionReloj } from '../components/examen/RelojIsla';
import { useExamen } from '../estado/useExamen';
import type { BorradorExamen } from '../estado/persistenciaExamen';
import { examenDeClave, tituloDeExamen } from '../estado/examenes';
import { ORDEN_PARTES, parteDe, preguntasDelExamen } from '../estado/banco';
import { rutas } from '../rutas';
import { useTituloPagina } from '../hooks/useTituloPagina';
import { escribiendoEn, interpretarTecla } from '../atajos/teclas';
import { etiquetaMando } from '../atajos/plataforma';

/**
 * Examen en curso: /examen/simulacro o /examen/<id de sprint>. ADR examen/0003.
 *
 * Si se llega a la URL sin un examen activo en memoria (enlace directo o recarga a mitad del examen),
 * se ofrece continuar el borrador autoguardado localmente o empezar uno nuevo.
 */
export const PaginaExamen: React.FC = () => {
  const { clave = '' } = useParams();
  const examen = useExamen();
  const definicion = examenDeClave(clave);
  useTituloPagina(definicion ? tituloDeExamen(clave) : 'Examen');

  if (!definicion) return <Navigate to={rutas.pruebas} replace />;
  if (examen.enCurso !== clave) {
    const borrador = examen.tieneBorrador(clave);
    return (
      <EmpezarExamen
        titulo={tituloDeExamen(clave)}
        etiquetaEmpezar={definicion.sprint ? 'Empezar sprint' : 'Empezar simulacro'}
        borrador={borrador}
        onEmpezar={() => examen.iniciar(definicion.modo, definicion.sprint)}
        onContinuar={() => examen.reanudarBorrador(clave)}
      />
    );
  }
  return examen.enIntro ? <InstruccionesParte /> : <ExamenEnCurso />;
};

const EmpezarExamen: React.FC<{
  titulo: string;
  etiquetaEmpezar: string;
  borrador: BorradorExamen | null;
  onEmpezar: () => void;
  onContinuar: () => void;
}> = ({ titulo, etiquetaEmpezar, borrador, onEmpezar, onContinuar }) => {
  const hayProgreso = Boolean(
    borrador && (!borrador.enIntro || Object.keys(borrador.respuestas).length > 0 || borrador.parteIdx > 0),
  );
  const respondidas = borrador ? Object.keys(borrador.respuestas).length : 0;

  return (
    <main className="min-h-dvh flex items-center justify-center bg-key-blanco px-5">
      <div className="w-full max-w-md bg-key-blanco border-[0.8px] border-key-linea p-8 space-y-6 text-center">
        <h1 className="text-h1-movil sm:text-h1 font-semibold text-key-tinta text-balance">{titulo}</h1>
        {hayProgreso ? (
          <div className="border-[0.8px] border-key-linea bg-key-gris-claro px-4 py-3 text-sm text-key-tinta">
            <p className="font-semibold">Tienes un intento guardado</p>
            <p className="mt-1 text-key-texto">
              <span className="font-mono-num font-semibold text-key-tinta">{respondidas}</span>{' '}
              {respondidas === 1 ? 'pregunta respondida' : 'preguntas respondidas'}. Puedes continuar donde quedaste o empezar de nuevo.
            </p>
          </div>
        ) : (
          <p className="text-key-texto">
            Tus respuestas se guardan automáticamente en este dispositivo mientras avanzas.
          </p>
        )}
        <div className="flex flex-col gap-3">
          {hayProgreso && (
            <button
              type="button"
              onClick={onContinuar}
              className="h-12 rounded-full pulsa bg-key-azul hover:bg-key-azul-hover text-key-fijo-blanco font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              Continuar intento guardado
            </button>
          )}
          <button
            type="button"
            onClick={onEmpezar}
            className={
              hayProgreso
                ? 'h-12 rounded-full pulsa border-[0.8px] border-key-linea text-key-tinta font-semibold hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul'
                : 'h-12 rounded-full pulsa bg-key-azul hover:bg-key-azul-hover text-key-fijo-blanco font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul'
            }
          >
            {etiquetaEmpezar}
          </button>
          <Link
            to={rutas.pruebas}
            className="h-12 inline-flex items-center justify-center rounded-full pulsa border-[0.8px] border-key-linea text-key-tinta font-semibold hover:bg-key-gris-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Volver a mis pruebas
          </Link>
        </div>
      </div>
    </main>
  );
};

/**
 * Antes de cada parte: su nombre, tiempo, cantidad de ejercicios e instrucciones, como la portada
 * de cada parte del folleto. El reloj empieza con «Empezar».
 */
const InstruccionesParte: React.FC = () => {
  const { parte, numeroParte, totalPartes, preguntas, sprint, comenzarParte } = useExamen();
  const minutos = sprint ? sprint.durationMinutes : parte.minutos;
  return (
    <div className="min-h-dvh flex flex-col bg-key-blanco">
      <header className="h-16 px-5 sm:px-8 flex items-center border-b-[0.8px] border-key-linea">
        <LogoKey theme="light" variant="full" />
      </header>
      <main className="flex-1 px-5 sm:px-8 py-8 lg:py-12">
        <div className="max-w-3xl mx-auto">
          <p className="text-sm text-key-texto-suave">
            {sprint ? `Sprint ${sprint.code}` : `Parte ${numeroParte} de ${totalPartes}`}
          </p>
          <h1 className="mt-1 text-h1-movil sm:text-h1 font-semibold text-key-tinta">
            {sprint ? sprint.title : parte.titulo}
          </h1>
          <dl className="mt-6 grid grid-cols-2 max-w-sm border-[0.8px] border-key-linea">
            <div className="px-5 py-3">
              <dt className="text-sm text-key-texto-suave">Tiempo</dt>
              <dd className="font-mono-num text-2xl font-semibold text-key-tinta">{minutos}&nbsp;min</dd>
            </div>
            <div className="px-5 py-3 border-l-[0.8px] border-key-linea">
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
          <button
            type="button"
            onClick={comenzarParte}
            className="mt-8 h-[52px] px-8 rounded-full pulsa bg-key-azul hover:bg-key-azul-hover text-boton-grande font-semibold text-key-fijo-blanco cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Empezar {sprint ? 'sprint' : parte.titulo}
          </button>
          {/* Lo que el examen hace solo, dicho antes de que sorprenda (avance automático y atajos). */}
          <div className="mt-6 max-w-prose space-y-1 text-sm text-key-texto-suave">
            <p>Al responder pasas a la siguiente pregunta. Puedes apagarlo en el mapa de preguntas.</p>
            <p className="max-lg:hidden">
              Atajos: A a D responde, las flechas cambian de pregunta, R marca para revisar y {etiquetaMando()} + Enter termina.
              Con ? ves todos.
            </p>
          </div>
          <Link
            to={rutas.pruebas}
            className="mt-4 inline-flex items-center min-h-11 text-sm font-semibold text-key-tinta hover:underline underline-offset-4 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            Volver a mis pruebas
          </Link>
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

  /*
   * Avance automático (ADR examen/0005): al responder por primera vez una pregunta de opción
   * múltiple, pasa sola a la siguiente; en la última, abre la confirmación de cerrar la parte.
   * Si se vuelve a una pregunta para cambiar la respuesta, se queda ahí. Se apaga en el mapa.
   */
  const [autoAvance, setAutoAvance] = useState(() => {
    try {
      return localStorage.getItem('ktest_avance') !== 'no';
    } catch {
      return true;
    }
  });
  const cambiarAutoAvance = (valor: boolean) => {
    setAutoAvance(valor);
    try {
      localStorage.setItem('ktest_avance', valor ? 'si' : 'no');
    } catch {
      /* sin almacenamiento: solo dura esta sesión */
    }
  };
  // ¿La pregunta en pantalla llegó sin respuesta? (ajuste durante el render, no en un efecto)
  const [mostrada, setMostrada] = useState({ id: pregunta.id, vacia: !respuestas[pregunta.id] });
  if (mostrada.id !== pregunta.id) setMostrada({ id: pregunta.id, vacia: !respuestas[pregunta.id] });
  const temporizador = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (temporizador.current) window.clearTimeout(temporizador.current);
      temporizador.current = null;
    },
    [pregunta.id],
  );

  /*
   * Cambio de pregunta: con «Anterior» y «Siguiente» la nueva entra con fundido y un desplazamiento
   * corto hacia el lado del avance; con teclado, avance automático o mapa, solo fundido (Emil: lo que
   * se hace por teclado no debe moverse). `dir` lo lee la pregunta al montarse.
   */
  const [dir, setDir] = useState<-1 | 0 | 1>(0);
  const irFundido = useCallback(
    (i: number) => {
      setDir(0);
      irAPregunta(i);
    },
    [irAPregunta],
  );
  const irDeslizando = (i: number) => {
    setDir(i > indice ? 1 : i < indice ? -1 : 0);
    irAPregunta(i);
  };

  const avanzar = useCallback(() => {
    if (indice < preguntas.length - 1) irFundido(indice + 1);
    else setCierreParte(true);
  }, [indice, preguntas.length, irFundido]);

  const responderYAvanzar = useCallback(
    (respuesta: string) => {
      responder(respuesta);
      if (!autoAvance || pregunta.tipo !== 'opcion' || !mostrada.vacia) return;
      if (temporizador.current) window.clearTimeout(temporizador.current);
      temporizador.current = window.setTimeout(() => {
        temporizador.current = null;
        avanzar();
      }, 350);
    },
    [responder, autoAvance, pregunta.tipo, mostrada.vacia, avanzar],
  );

  // Teclado (src/atajos/teclas.ts): A–D o 1–4 responden, ← y → cambian de pregunta, R marca,
  // Cmd/Ctrl + Enter abre «Terminar» y Enter en la respuesta abierta sigue. Un solo escucha.
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (escribiendoEn(e.target)) {
        if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && (e.target as HTMLElement).tagName === 'INPUT') {
          e.preventDefault();
          avanzar();
        }
        return;
      }
      const accion = interpretarTecla(e);
      if (!accion) return;
      switch (accion.tipo) {
        case 'responder':
          if (pregunta.tipo !== 'opcion') return;
          e.preventDefault();
          responderYAvanzar(accion.letra);
          break;
        case 'siguiente':
          if (indice >= preguntas.length - 1) return;
          e.preventDefault();
          irFundido(indice + 1);
          break;
        case 'anterior':
          if (indice <= 0) return;
          e.preventDefault();
          irFundido(indice - 1);
          break;
        case 'marcar':
          e.preventDefault();
          alternarMarca();
          break;
        case 'entregar':
          e.preventDefault();
          setTerminarAbierto(true);
          break;
      }
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [pregunta.tipo, indice, preguntas.length, irFundido, responderYAvanzar, avanzar, alternarMarca]);

  const respondidas = preguntas.filter((q) => Boolean(respuestas[q.id])).length;
  const marcadasCount = preguntas.filter((q) => Boolean(marcadas[q.id])).length;
  const esUltima = indice === preguntas.length - 1;
  const esUltimaParte = numeroParte === totalPartes;
  const siguiente = !esUltimaParte && !sprint ? parteDe(ORDEN_PARTES[numeroParte]) : null;

  const todas = preguntasDelExamen(modo, sprint);
  const respondidasExamen = todas.filter((q) => Boolean(respuestas[q.id])).length;
  const marcadasExamen = todas.filter((q) => Boolean(marcadas[q.id])).length;

  const secciones: SeccionReloj[] = sprint
    ? [{ titulo: sprint.title, minutos: sprint.durationMinutes, estado: 'actual' }]
    : ORDEN_PARTES.map((id, i) => ({
        titulo: parteDe(id).titulo,
        minutos: parteDe(id).minutos,
        estado: i + 1 < numeroParte ? 'hecha' : i + 1 === numeroParte ? 'actual' : 'pendiente',
      }));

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
        secciones={secciones}
      />

      <main className="flex-1 min-h-0">
        <div
          key={pregunta.id}
          data-entrada-pregunta
          style={{ '--dx': `${dir * 16}px` } as React.CSSProperties}
          className={`h-full ${
            dir === 0
              ? 'animate-[aparece_200ms_both]'
              : 'motion-safe:animate-[pregunta-entra_220ms_var(--ease-key-salida)_both] motion-reduce:animate-[aparece_200ms_both]'
          }`}
        >
          <VistaPregunta
            pregunta={pregunta}
            posicion={indice + 1}
            total={preguntas.length}
            respuesta={respuestas[pregunta.id]}
            marcada={Boolean(marcadas[pregunta.id])}
            onResponder={responderYAvanzar}
            onMarcar={alternarMarca}
          />
        </div>
      </main>

      <footer className="shrink-0 bg-key-blanco border-t-[0.8px] border-key-linea">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={indice === 0}
            onClick={() => irDeslizando(Math.max(0, indice - 1))}
            title="Pregunta anterior (←)"
            aria-keyshortcuts="ArrowLeft"
            className="inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-full pulsa text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul border-[0.8px] border-key-linea bg-key-blanco hover:bg-key-gris-claro text-key-tinta disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronLeft aria-hidden="true" className="w-4 h-4" />
            <span className="max-[379px]:sr-only">Anterior</span>
          </button>

          <button
            type="button"
            onClick={() => setNavegadorAbierto(true)}
            className="inline-flex items-center justify-center gap-2 h-11 min-w-11 px-2 sm:px-4 text-sm text-key-tinta hover:underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-key-azul"
          >
            <LayoutGrid aria-hidden="true" className="w-4 h-4 text-key-azul-texto" />
            <span aria-live="polite" className="whitespace-nowrap max-sm:sr-only">
              Pregunta{' '}
              <strong className="font-mono-num">{indice + 1}</strong> de{' '}
              <strong className="font-mono-num">{preguntas.length}</strong>
            </span>
          </button>

          {!esUltima ? (
            <button
              type="button"
              onClick={() => irDeslizando(Math.min(preguntas.length - 1, indice + 1))}
              title="Pregunta siguiente (→)"
              aria-keyshortcuts="ArrowRight"
              className="inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-full pulsa text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul bg-key-azul hover:bg-key-azul-hover text-key-fijo-blanco"
            >
              <span>Siguiente</span>
              <ChevronRight aria-hidden="true" className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCierreParte(true)}
              className="inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-full pulsa text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul bg-key-azul hover:bg-key-azul-hover text-key-fijo-blanco"
            >
              <span>{siguiente ? `Terminar ${parte.titulo}` : 'Entregar y guardar'}</span>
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
        onSelectQuestionIndex={irFundido}
        onRequestFinishSection={() => setCierreParte(true)}
        autoAvance={autoAvance}
        onCambiarAutoAvance={cambiarAutoAvance}
      />

      <SectionTransitionModal
        isOpen={cierreParte}
        onClose={() => setCierreParte(false)}
        titulo={siguiente ? `¿Terminar ${parte.titulo}?` : '¿Entregar y guardar tus resultados?'}
        mensaje={
          siguiente
            ? `Después ya no podrás volver a ${parte.titulo}.`
            : 'Verás tu puntaje y el solucionario.'
        }
        accion={siguiente ? `Pasar a ${siguiente.titulo}` : 'Guardar y ver resultados'}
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
            ? 'Las preguntas sin responder cuentan como incorrectas.'
            : 'Las preguntas y partes sin responder cuentan como incorrectas.'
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
