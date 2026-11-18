import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type {
  ParteId,
  PartePaa,
  PreguntaPaa,
  Respuesta,
  SprintConfig,
  TestAttemptRecord,
  TestMode,
} from '../types/exam';
import { apiSaveTestAttempt } from '../services/api';
import { useSesion } from './useSesion';
import { ExamenContexto } from './contextos';
import { rutas } from '../rutas';
import { claveDeExamen, type ClaveExamen } from './examenes';
import { ORDEN_PARTES, esCorrecta, parteDe, preguntasDelExamen, preguntasDeParte } from './banco';
import { escalaArea } from './puntaje';

export interface UltimoResultado {
  intentoId: string | null;
  modo: TestMode;
  sprint: SprintConfig | null;
  respuestas: Record<string, Respuesta>;
  intento: TestAttemptRecord | null;
}

export interface ExamenValor {
  /** Clave del examen en curso, o null si no hay ninguno. */
  enCurso: ClaveExamen | null;
  modo: TestMode;
  sprint: SprintConfig | null;
  /** Parte en curso (Lectura, Redacción o Matemáticas) y su lugar en el examen. */
  parte: PartePaa;
  numeroParte: number;
  totalPartes: number;
  /** Antes de cada parte se muestran sus instrucciones; el reloj corre al empezarla. */
  enIntro: boolean;
  preguntas: PreguntaPaa[];
  indice: number;
  pregunta: PreguntaPaa;
  respuestas: Record<string, Respuesta>;
  marcadas: Record<string, boolean>;
  segundosRestantes: number;
  /** Lo que ve el solucionario justo después de entregar. */
  ultimoResultado: UltimoResultado | null;
  iniciar: (modo: TestMode, sprint?: SprintConfig | null) => void;
  comenzarParte: () => void;
  irAPregunta: (indice: number) => void;
  responder: (respuesta: Respuesta) => void;
  alternarMarca: () => void;
  /** Pasa a la parte siguiente o, en la última, entrega y abre los resultados. */
  avanzarSeccion: () => Promise<void>;
  /** Entrega ya, aunque falten preguntas o partes (con confirmación en la pantalla). */
  terminar: () => Promise<void>;
}

/** Preguntas de una parte para el examen en curso: todas en el simulacro, las del sprint en un sprint (sin exponer claves en el estado activo). */
function preguntasPara(parte: ParteId, sprint: SprintConfig | null): PreguntaPaa[] {
  const todas = preguntasDeParte(parte);
  const filtradas = sprint
    ? todas.filter((q) => new Set(sprint.questionIds).has(q.id))
    : todas;
  return filtradas.map((q) => ({ ...q, clave: '', aceptadas: undefined }));
}

/**
 * Estado del examen en curso (simulacro o sprint): parte, pregunta, respuestas, marcas,
 * cronómetro por parte y entrega. ADR examen/0003 y general/0005.
 */
export const ExamenProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const { usuario, actualizarIntentos } = useSesion();

  const [enCurso, setEnCurso] = useState<ClaveExamen | null>(null);
  const [modo, setModo] = useState<TestMode>('simulacro');
  const [sprint, setSprint] = useState<SprintConfig | null>(null);
  const [partes, setPartes] = useState<ParteId[]>(ORDEN_PARTES);
  const [parteIdx, setParteIdx] = useState(0);
  const [enIntro, setEnIntro] = useState(true);
  const [indice, setIndice] = useState(0);
  const [respuestas, setRespuestas] = useState<Record<string, Respuesta>>({});
  const [marcadas, setMarcadas] = useState<Record<string, boolean>>({});
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const [ultimoResultado, setUltimoResultado] = useState<UltimoResultado | null>(null);
  // Se fija al iniciar; Date.now() no se llama durante el render.
  const inicioRef = useRef(0);

  const parteId = partes[parteIdx] ?? 'lectura';
  const parte = parteDe(parteId);
  const preguntas = useMemo(() => preguntasPara(parteId, sprint), [parteId, sprint]);
  const pregunta = preguntas[indice] ?? preguntas[0];

  const iniciar = useCallback((nuevoModo: TestMode, nuevoSprint: SprintConfig | null = null) => {
    const lista = nuevoSprint ? [nuevoSprint.parte] : ORDEN_PARTES;
    setModo(nuevoModo);
    setSprint(nuevoSprint);
    setPartes(lista);
    setParteIdx(0);
    setEnIntro(true);
    setRespuestas({});
    setMarcadas({});
    setIndice(0);
    setSegundosRestantes(nuevoSprint ? nuevoSprint.durationMinutes * 60 : parteDe(lista[0]).minutos * 60);
    inicioRef.current = Date.now();
    setEnCurso(claveDeExamen(nuevoModo, nuevoSprint));
  }, []);

  const guardarIntento = useCallback(
    async (finales: Record<string, Respuesta>): Promise<TestAttemptRecord | null> => {
      if (!usuario) return null;
      const todas = preguntasDelExamen(modo, sprint);
      const lectura = todas.filter((q) => q.parte !== 'matematicas');
      const mate = todas.filter((q) => q.parte === 'matematicas');
      const readingCorrect = lectura.filter((q) => esCorrecta(q, finales[q.id])).length;
      const mathCorrect = mate.filter((q) => esCorrecta(q, finales[q.id])).length;
      const totalCorrect = readingCorrect + mathCorrect;
      const totalQuestions = todas.length;
      const lecturaEscala = lectura.length ? escalaArea(readingCorrect, lectura.length) : 0;
      const mateEscala = mate.length ? escalaArea(mathCorrect, mate.length) : 0;
      const scaledScore = modo === 'simulacro' ? lecturaEscala + mateEscala : lecturaEscala || mateEscala;
      const modeTitle = sprint ? `Sprint ${sprint.code}: ${sprint.title}` : 'Simulacro PAA (Prueba de práctica)';
      const durationSeconds = Math.max(10, Math.round((Date.now() - inicioRef.current) / 1000));

      try {
        const guardado = await apiSaveTestAttempt({
          userId: usuario.id,
          mode: modo,
          modeTitle,
          readingCorrect,
          readingTotal: lectura.length,
          mathCorrect,
          mathTotal: mate.length,
          totalCorrect,
          totalQuestions,
          percentage: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
          scaledScore,
          durationSeconds,
          answers: finales,
        });
        actualizarIntentos(guardado.attempts);
        return guardado.attempt;
      } catch (error) {
        console.error('Error guardando el intento:', error);
        return null;
      }
    },
    [usuario, sprint, modo, actualizarIntentos],
  );

  const entregar = useCallback(async () => {
    const intento = await guardarIntento(respuestas);
    setUltimoResultado({ intentoId: intento?.id ?? null, modo, sprint, respuestas, intento });
    setEnCurso(null);
    navigate(rutas.resultados(intento?.id ?? 'ultimo'), { replace: true });
    window.scrollTo({ top: 0 });
  }, [guardarIntento, respuestas, modo, sprint, navigate]);

  const avanzarSeccion = useCallback(async () => {
    if (parteIdx < partes.length - 1) {
      const siguiente = parteIdx + 1;
      setParteIdx(siguiente);
      setIndice(0);
      setEnIntro(true);
      setSegundosRestantes(parteDe(partes[siguiente]).minutos * 60);
      return;
    }
    await entregar();
  }, [parteIdx, partes, entregar]);

  // Cronómetro de la parte mientras se responde (no corre en la pantalla de instrucciones).
  useEffect(() => {
    if (!enCurso || enIntro) return;
    const intervalo = setInterval(() => {
      setSegundosRestantes((prev) => {
        if (prev <= 1) {
          clearInterval(intervalo);
          void avanzarSeccion();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalo);
  }, [enCurso, enIntro, parteIdx, avanzarSeccion]);

  const valor: ExamenValor = {
    enCurso,
    modo,
    sprint,
    parte,
    numeroParte: parteIdx + 1,
    totalPartes: partes.length,
    enIntro,
    preguntas,
    indice,
    pregunta,
    respuestas,
    marcadas,
    segundosRestantes,
    ultimoResultado,
    iniciar,
    comenzarParte: () => setEnIntro(false),
    irAPregunta: setIndice,
    responder: (respuesta) => {
      if (!pregunta) return;
      setRespuestas((prev) => {
        const nuevas = { ...prev };
        if (respuesta) nuevas[pregunta.id] = respuesta;
        else delete nuevas[pregunta.id];
        return nuevas;
      });
    },
    alternarMarca: () => {
      if (!pregunta) return;
      setMarcadas((prev) => ({ ...prev, [pregunta.id]: !prev[pregunta.id] }));
    },
    avanzarSeccion,
    terminar: entregar,
  };

  return <ExamenContexto.Provider value={valor}>{children}</ExamenContexto.Provider>;
};
