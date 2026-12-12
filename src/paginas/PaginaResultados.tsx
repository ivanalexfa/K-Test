import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router';
import { ResultsView } from '../components/ResultsView';
import { Cargando } from './Cargando';
import { useSesion } from '../estado/useSesion';
import { useExamen } from '../estado/useExamen';
import { apiFetchAttemptById } from '../services/api';
import { preguntasDeIntento, preguntasDelExamen } from '../estado/banco';
import { rutas } from '../rutas';
import type { TestAttemptRecord } from '../types/exam';
import { useTituloPagina } from '../hooks/useTituloPagina';

/**
 * Resultados y solucionario de un intento: /resultados/<id>.
 * Justo después de entregar se usa lo que dejó el examen; al abrir un intento del historial
 * se arma desde lo guardado (el simulacro o las preguntas de su sprint). Si no está en memoria,
 * intenta cargarlo bajo demanda desde /api/attempts/:id.
 * `/resultados/ultimo` muestra el examen recién entregado si no se pudo guardar.
 */
export const PaginaResultados: React.FC = () => {
  useTituloPagina('Resultado');
  const { intentoId = '' } = useParams();
  const { usuario, intentos } = useSesion();
  const { ultimoResultado } = useExamen();
  const navigate = useNavigate();

  const { key } = useLocation();
  // El docente llega desde una ficha o desde Intentos: vuelve a donde estaba.
  const volver = () => {
    if (usuario?.role === 'teacher') {
      if (key !== 'default') navigate(-1);
      else navigate(rutas.docente);
    } else navigate(rutas.misResultados);
  };
  const etiquetaVolver = usuario?.role === 'teacher' ? 'Volver' : 'Volver a mis resultados';

  const esElUltimo =
    ultimoResultado &&
    (intentoId === 'ultimo' || (ultimoResultado.intentoId && ultimoResultado.intentoId === intentoId));

  const intentoEnMemoria = intentos.find((a) => a.id === intentoId);
  const debeBuscarRemoto = Boolean(
    !esElUltimo && !intentoEnMemoria && intentoId && intentoId !== 'ultimo' && usuario,
  );
  const [remoto, setRemoto] = useState<{ id: string; attempt: TestAttemptRecord | null } | null>(
    null,
  );

  useEffect(() => {
    if (!debeBuscarRemoto) return;
    let cancelado = false;
    apiFetchAttemptById(intentoId)
      .then((attempt) => {
        if (!cancelado) setRemoto({ id: intentoId, attempt });
      })
      .catch(() => {
        if (!cancelado) setRemoto({ id: intentoId, attempt: null });
      });
    return () => {
      cancelado = true;
    };
  }, [debeBuscarRemoto, intentoId]);

  if (esElUltimo && ultimoResultado) {
    return (
      <ResultsView
        testMode={ultimoResultado.modo}
        preguntas={preguntasDelExamen(ultimoResultado.modo, ultimoResultado.sprint)}
        answers={ultimoResultado.respuestas}
        attemptRecord={ultimoResultado.intento}
        onBackToPortal={volver}
        etiquetaVolver={etiquetaVolver}
      />
    );
  }

  if (debeBuscarRemoto && remoto?.id !== intentoId) {
    return <Cargando mensaje="Cargando tu resultado…" />;
  }

  const intento = intentoEnMemoria ?? (remoto?.id === intentoId ? remoto.attempt ?? undefined : undefined);
  const puedeVerlo =
    intento && usuario && (usuario.role === 'teacher' || intento.userId === usuario.id);

  if (!intento || !puedeVerlo) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-key-blanco px-5">
        <div className="w-full max-w-md bg-key-blanco border-[0.8px] border-key-linea p-8 space-y-5 text-center">
          <h1 className="text-2xl font-semibold text-key-tinta">No encontramos este resultado</h1>
          <p className="text-key-texto">Puede que el enlace sea viejo o que sea de otra cuenta.</p>
          <Link
            to={usuario?.role === 'teacher' ? rutas.docente : rutas.misResultados}
            className="h-12 inline-flex w-full items-center justify-center rounded-full pulsa bg-key-azul hover:bg-key-azul-hover text-key-fijo-blanco font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
          >
            {usuario?.role === 'teacher' ? 'Ir a estudiantes' : 'Ver mis resultados'}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <ResultsView
      testMode={intento.mode}
      preguntas={preguntasDeIntento(intento)}
      answers={intento.answers || {}}
      attemptRecord={intento}
      onBackToPortal={volver}
      etiquetaVolver={etiquetaVolver}
    />
  );
};
