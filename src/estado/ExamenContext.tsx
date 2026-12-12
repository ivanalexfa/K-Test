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
import { useAvisos } from '../hooks/useAvisos';
import { ExamenContexto } from './contextos';
import { rutas } from '../rutas';
import { claveDeExamen, examenDeClave, type ClaveExamen } from './examenes';
import { ORDEN_PARTES, esCorrecta, parteDe, preguntasDelExamen, preguntasDeParte } from './banco';
import { escalaArea } from './puntaje';
import {
  eliminarIntentoPendiente,
  encolarIntentoPendiente,
  guardarBorradorExamen,
  leerBorradorExamen,
  leerIntentosPendientes,
  limpiarBorradorExamen,
  type BorradorExamen,
  type PayloadIntento,
} from './persistenciaExamen';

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
  pendientesSincronizar: number;
  tieneBorrador: (clave: string) => BorradorExamen | null;
  reanudarBorrador: (clave: string) => boolean;
  sincronizarPendientes: () => Promise<void>;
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
  const avisos = useAvisos();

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
  const [pendientesSincronizar, setPendientesSincronizar] = useState(() =>
    leerIntentosPendientes(usuario?.id).length
  );
  // Se fija al iniciar; Date.now() no se llama durante el render.
  const inicioRef = useRef(0);
  const sincronizandoRef = useRef(false);

  const parteId = partes[parteIdx] ?? 'lectura';
  const parte = parteDe(parteId);
  const preguntas = useMemo(() => preguntasPara(parteId, sprint), [parteId, sprint]);
  const pregunta = preguntas[indice] ?? preguntas[0];

  const sincronizarPendientes = useCallback(async () => {
    const userId = usuario?.id;
    if (!userId || sincronizandoRef.current) return;
    const pendientes = leerIntentosPendientes(userId);
    if (pendientes.length === 0) {
      setPendientesSincronizar(0);
      return;
    }
    sincronizandoRef.current = true;
    try {
      for (const item of pendientes) {
        try {
          const guardado = await apiSaveTestAttempt(item.payload);
          eliminarIntentoPendiente(userId, item.idLocal);
          actualizarIntentos(guardado.attempts);
          avisos.mostrar('Intento sincronizado', { detalle: 'Ya está guardado en tu cuenta.' });
        } catch {
          // Si sigue sin conexión, conserva los restantes en orden para el próximo reintento.
          break;
        }
      }
    } finally {
      sincronizandoRef.current = false;
      setPendientesSincronizar(leerIntentosPendientes(userId).length);
    }
  }, [usuario?.id, actualizarIntentos, avisos]);

  // Autoguardado continuo en localStorage ante cambios de sección, pregunta, respuestas o reloj.
  useEffect(() => {
    if (!enCurso || !usuario?.id) return;
    guardarBorradorExamen({
      version: 1,
      userId: usuario.id,
      clave: enCurso,
      modo,
      sprintId: sprint?.id ?? null,
      partes,
      parteIdx,
      enIntro,
      indice,
      respuestas,
      marcadas,
      segundosRestantes,
      inicioMs: inicioRef.current || Date.now(),
      guardadoEnMs: Date.now(),
    });
  }, [
    enCurso,
    usuario?.id,
    modo,
    sprint,
    partes,
    parteIdx,
    enIntro,
    indice,
    respuestas,
    marcadas,
    segundosRestantes,
  ]);

  // Reintenta enviar intentos encolados al recuperar conexión o al iniciar sesión.
  useEffect(() => {
    if (!usuario?.id) return;
    const timer = window.setTimeout(() => {
      void sincronizarPendientes();
    }, 0);
    const alReconectar = () => {
      void sincronizarPendientes();
    };
    window.addEventListener('online', alReconectar);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', alReconectar);
    };
  }, [usuario?.id, sincronizarPendientes]);

  const tieneBorrador = useCallback(
    (clave: string) => leerBorradorExamen(usuario?.id, clave),
    [usuario?.id],
  );

  const reanudarBorrador = useCallback(
    (clave: string) => {
      const borrador = leerBorradorExamen(usuario?.id, clave);
      const definicion = examenDeClave(clave);
      if (!borrador || !definicion) return false;
      setModo(definicion.modo);
      setSprint(definicion.sprint);
      setPartes(borrador.partes);
      setParteIdx(borrador.parteIdx);
      setEnIntro(borrador.enIntro);
      setIndice(borrador.indice);
      setRespuestas(borrador.respuestas);
      setMarcadas(borrador.marcadas);
      setSegundosRestantes(borrador.segundosRestantes);
      inicioRef.current = borrador.inicioMs;
      setEnCurso(borrador.clave);
      return true;
    },
    [usuario?.id],
  );

  const iniciar = useCallback(
    (nuevoModo: TestMode, nuevoSprint: SprintConfig | null = null) => {
      const lista = nuevoSprint ? [nuevoSprint.parte] : ORDEN_PARTES;
      const clave = claveDeExamen(nuevoModo, nuevoSprint);
      limpiarBorradorExamen(usuario?.id, clave);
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
      setEnCurso(clave);
    },
    [usuario?.id],
  );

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
      const payload: PayloadIntento = {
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
      };

      try {
        const guardado = await apiSaveTestAttempt(payload);
        actualizarIntentos(guardado.attempts);
        return guardado.attempt;
      } catch (error) {
        console.error('Error guardando el intento; encolando para sincronización offline:', error);
        encolarIntentoPendiente(usuario.id, payload);
        setPendientesSincronizar(leerIntentosPendientes(usuario.id).length);
        return {
          id: 'ultimo',
          userId: usuario.id,
          userName: usuario.name,
          userEmail: usuario.email,
          userCohort: usuario.cohort,
          mode: modo,
          modeTitle,
          readingCorrect,
          readingTotal: lectura.length,
          mathCorrect,
          mathTotal: mate.length,
          totalCorrect,
          totalQuestions,
          percentage: payload.percentage,
          scaledScore,
          durationSeconds,
          answers: finales,
          completedAt: new Date().toISOString(),
        };
      }
    },
    [usuario, sprint, modo, actualizarIntentos],
  );

  const entregar = useCallback(async () => {
    const claveActual = enCurso;
    const intento = await guardarIntento(respuestas);
    // Sin conexión el intento queda en la cola local («ultimo»): se dice, para que no sorprenda.
    if (intento && intento.id !== 'ultimo') avisos.mostrar('Examen entregado', { detalle: 'Tu intento quedó guardado.' });
    else avisos.mostrar('Sin conexión', { tipo: 'info', detalle: 'Tu intento queda en este dispositivo y se envía solo.' });
    limpiarBorradorExamen(usuario?.id, claveActual);
    setUltimoResultado({ intentoId: intento?.id ?? null, modo, sprint, respuestas, intento });
    setEnCurso(null);
    navigate(rutas.resultados(intento?.id ?? 'ultimo'), { replace: true });
    window.scrollTo({ top: 0 });
  }, [enCurso, usuario?.id, guardarIntento, respuestas, modo, sprint, navigate, avisos]);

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
    pendientesSincronizar: usuario?.id ? pendientesSincronizar : 0,
    tieneBorrador,
    reanudarBorrador,
    sincronizarPendientes,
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
