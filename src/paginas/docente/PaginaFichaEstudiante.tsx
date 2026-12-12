import React, { useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useSesion } from '../../estado/useSesion';
import { rutas } from '../../rutas';
import { SinDato, Vacio } from '../../components/estudiante/piezas';
import { formatoFecha } from '../../components/estudiante/formato';
import { desglosarPorTema, iniciales, nivelDeIntento, resumirEstudiante } from '../../components/docente/datos';
import { EscalaNiveles } from '../../components/progreso/EscalaNiveles';
import { nivelDe } from '../../estado/puntaje';
import { ModalEditarEstudiante } from '../../components/docente/ModalEditarEstudiante';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { ConfirmarBorrado } from '../../components/ConfirmarBorrado';

/**
 * Ficha de un estudiante (/docente/estudiantes/<id>): una pantalla propia, no un bloque sobre
 * la lista. Arriba, «Todos los estudiantes» para volver (con los filtros que había); el estudiante
 * en el bloque azul; sus cifras en celdas y solo sus intentos. ADR docente/0002.
 */
export const PaginaFichaEstudiante: React.FC = () => {
  const { id = '' } = useParams();
  const { state } = useLocation() as { state: { desde?: string } | null };
  const { usuarios, intentos, actualizarEstudiante, eliminarEstudiante } = useSesion();
  const [porEliminar, setPorEliminar] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const estudiante = usuarios.find((u) => u.id === id && u.role === 'student');
  useTituloPagina(estudiante ? `Ficha de ${estudiante.name}` : 'Ficha del estudiante');
  if (!estudiante) return <Navigate to={rutas.docente} replace />;

  const r = resumirEstudiante(estudiante, intentos);
  const simulacros = r.intentos.filter((a) => a.mode === 'simulacro').length;
  const desgloseTemas = desglosarPorTema(r.intentos);

  const handleGuardar = async (datos: { cohort: string; name?: string }) => {
    await actualizarEstudiante(estudiante.id, datos);
    setMensajeExito('Información actualizada');
    setTimeout(() => setMensajeExito(null), 3500);
  };

  return (
    <>
      <Link
        to={`${rutas.docente}${state?.desde ?? ''}`}
        className="inline-flex items-center gap-1.5 min-h-11 -my-2 text-sm font-semibold text-key-tinta hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
      >
        <ArrowLeft aria-hidden="true" className="w-4 h-4" />
        Todos los estudiantes
      </Link>

      <section aria-labelledby="ficha-nombre" className="mt-4 border-[0.8px] border-key-linea">
        <div className="bg-key-azul text-key-fijo-blanco px-6 sm:px-9 py-7 flex flex-col sm:flex-row sm:items-center gap-5">
          <span
            aria-hidden="true"
            className="w-16 h-16 shrink-0 border-[0.8px] border-key-fijo-blanco flex items-center justify-center text-2xl font-semibold"
          >
            {iniciales(estudiante.name)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 id="ficha-nombre" className="text-h1-movil sm:text-h1 font-semibold text-balance">
              {estudiante.name}
            </h1>
            <p className="mt-1 text-sm break-all">
              {estudiante.email}
              {estudiante.cohort ? ` · ${estudiante.cohort}` : ' · Sin ciclo asignado'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setModalAbierto(true)}
                className="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-full pulsa border-[0.8px] border-key-fijo-blanco text-sm font-semibold text-key-fijo-blanco hover:bg-key-fijo-blanco/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-fijo-blanco"
              >
                Editar información
              </button>
              <button
                type="button"
                onClick={() => setPorEliminar(true)}
                className="inline-flex items-center h-11 px-3.5 rounded-full pulsa text-sm font-semibold text-key-fijo-blanco underline underline-offset-4 cursor-pointer hover:bg-key-fijo-blanco/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-fijo-blanco"
              >
                Eliminar estudiante
              </button>
              {/* Hueco siempre presente: el aviso entra y sale con opacidad sin mover la fila. */}
              <div className="min-h-6 flex items-center" role="status" aria-live="polite">
                <span
                  className={`text-sm bg-key-fijo-blanco/20 text-key-fijo-blanco px-2.5 py-1 font-medium transition-opacity duration-200 ${mensajeExito ? 'opacity-100' : 'opacity-0'}`}
                >
                  {mensajeExito}
                </span>
              </div>
            </div>
          </div>
          <div className="shrink-0 sm:text-right">
            <p className="text-sm">Último simulacro</p>
            <p className="font-mono-num text-5xl font-bold leading-none mt-1">{r.puntaje ?? <SinDato />}</p>
            <p className="mt-1 font-semibold">{r.puntaje === null ? 'Sin simulacro' : nivelDe(r.puntaje).nombre}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 lg:grid-cols-4">
          {(
            [
              ['Pruebas', `${r.intentos.length}`, `${simulacros} ${simulacros === 1 ? 'simulacro' : 'simulacros'} · ${r.intentos.length - simulacros} ${r.intentos.length - simulacros === 1 ? 'sprint' : 'sprints'}`],
              ['Lectura y Redacción', r.lectura === null ? <SinDato /> : String(r.lectura), 'Último simulacro, de 200 a 800'],
              ['Matemáticas', r.matematicas === null ? <SinDato /> : String(r.matematicas), 'Último simulacro, de 200 a 800'],
              ['Mejor simulacro', r.mejorSimulacro ? `${r.mejorSimulacro}` : <SinDato />, 'Puntaje de 400 a 1600'],
            ] as [string, React.ReactNode, string][]
          ).map(([termino, valor, apoyo], i) => (
            <div
              key={termino}
              className={`px-6 py-4 border-t-[0.8px] border-key-linea ${i % 2 === 1 ? 'border-l-[0.8px]' : ''} ${
                i === 2 ? 'lg:border-l-[0.8px]' : ''
              }`}
            >
              <dt className="text-sm text-key-texto-suave">{termino}</dt>
              <dd className="mt-1 text-2xl font-semibold text-key-tinta font-mono-num">{valor}</dd>
              {apoyo && <dd className="mt-0.5 text-sm text-key-texto-suave">{apoyo}</dd>}
            </div>
          ))}
        </dl>
        <div className="px-6 py-4 border-t-[0.8px] border-key-linea">
          <EscalaNiveles puntaje={r.puntaje} compacta />
        </div>
      </section>

      <section aria-labelledby="ficha-intentos" className="mt-10">
        <h2 id="ficha-intentos" className="text-xl font-semibold text-key-tinta">
          Sus intentos
        </h2>
        <div className="mt-3">
          {r.intentos.length === 0 ? (
            <Vacio texto="Este estudiante todavía no ha hecho pruebas." />
          ) : (
            <div className="border-[0.8px] border-key-linea">
              <table className="w-full text-left text-base">
                <caption className="sr-only">Intentos de {estudiante.name}</caption>
                <thead className="max-md:hidden">
                  <tr className="border-b-[0.8px] border-key-linea text-sm text-key-texto-suave">
                    <th scope="col" className="px-6 py-3 font-medium">Prueba</th>
                    <th scope="col" className="px-4 py-3 font-medium">Fecha</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Lectura</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Matemáticas</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Puntaje</th>
                    <th scope="col" className="px-4 py-3 font-medium">Nivel</th>
                    <th scope="col" className="px-6 py-3"><span className="sr-only">Solucionario</span></th>
                  </tr>
                </thead>
                <tbody>
                  {r.intentos.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b-[0.8px] border-key-linea last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-1 max-md:px-5 max-md:py-4"
                    >
                      <th scope="row" className="md:px-6 md:py-4 font-medium text-key-tinta max-md:col-span-2">
                        {a.modeTitle}
                      </th>
                      <td className="md:px-4 md:py-4 text-key-texto max-md:text-sm max-md:col-span-2">
                        {formatoFecha.format(new Date(a.completedAt))}
                      </td>
                      <td className="md:px-4 md:py-4 md:text-right font-mono-num max-md:text-sm">
                        <span className="md:hidden text-key-texto-suave font-sans">Lectura </span>
                        {a.readingTotal ? `${a.readingCorrect}/${a.readingTotal}` : <SinDato />}
                      </td>
                      <td className="md:px-4 md:py-4 md:text-right font-mono-num max-md:text-sm">
                        <span className="md:hidden text-key-texto-suave font-sans">Matemáticas </span>
                        {a.mathTotal ? `${a.mathCorrect}/${a.mathTotal}` : <SinDato />}
                      </td>
                      <td className="md:px-4 md:py-4 md:text-right font-mono-num font-semibold max-md:text-sm">
                        <span className="md:hidden text-key-texto-suave font-sans font-normal">Puntaje </span>
                        {a.mode === 'simulacro' ? a.scaledScore : <SinDato />}
                      </td>
                      <td className="md:px-4 md:py-4 max-md:text-sm">
                        <span className="md:hidden text-key-texto-suave">Nivel </span>
                        {nivelDeIntento(a).nombre}
                        {a.mode !== 'simulacro' && <span className="block text-sm text-key-texto-suave">estimado del tema</span>}
                      </td>
                      <td className="md:px-6 md:py-4 md:text-right max-md:col-span-2 max-md:pt-2">
                        <Link
                          to={rutas.resultados(a.id)}
                      data-origen
                          className="inline-flex items-center justify-center h-11 px-5 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
                        >
                          Ver solucionario
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {r.intentos.length > 0 && (
        <section aria-labelledby="ficha-temas" className="mt-10">
          <h2 id="ficha-temas" className="text-xl font-semibold text-key-tinta">
            Desempeño por tema
          </h2>
          <div className="mt-3">
            {desgloseTemas.length === 0 ? (
              <Vacio texto="Estos intentos pertenecen a un formato anterior sin desglose por tema." />
            ) : (
              <div className="border-[0.8px] border-key-linea">
                <table className="w-full text-left text-base">
                  <caption className="sr-only">Desempeño por tema de {estudiante.name}</caption>
                  <thead className="max-md:hidden">
                    <tr className="border-b-[0.8px] border-key-linea text-sm text-key-texto-suave">
                      <th scope="col" className="px-6 py-3 font-medium">Tema</th>
                      <th scope="col" className="px-4 py-3 font-medium">Área</th>
                      <th scope="col" className="px-4 py-3 font-medium text-right">Respondidas</th>
                      <th scope="col" className="px-4 py-3 font-medium text-right">Correctas</th>
                      <th scope="col" className="px-6 py-3 font-medium text-right">Precisión</th>
                    </tr>
                  </thead>
                  <tbody>
                    {desgloseTemas.map((t) => (
                      <tr
                        key={t.clave}
                        className="border-b-[0.8px] border-key-linea last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-1 max-md:px-5 max-md:py-4"
                      >
                        <th scope="row" className="md:px-6 md:py-4 font-medium text-key-tinta max-md:col-span-2">
                          {t.tema}
                        </th>
                        <td className="md:px-4 md:py-4 text-key-texto max-md:text-sm max-md:col-span-2">
                          <span className="md:hidden text-key-texto-suave">Área </span>
                          {t.area}
                        </td>
                        <td className="md:px-4 md:py-4 md:text-right font-mono-num max-md:text-sm">
                          <span className="md:hidden text-key-texto-suave font-sans">Respondidas </span>
                          {t.respondidas}
                        </td>
                        <td className="md:px-4 md:py-4 md:text-right font-mono-num max-md:text-sm">
                          <span className="md:hidden text-key-texto-suave font-sans">Correctas </span>
                          {t.correctas}
                        </td>
                        <td className="md:px-6 md:py-4 md:text-right font-mono-num font-semibold max-md:text-sm">
                          <span className="md:hidden text-key-texto-suave font-sans font-normal">Precisión </span>
                          {t.porcentaje}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      <ConfirmarBorrado
        abierta={porEliminar}
        titulo={`¿Eliminar a ${estudiante.name}?`}
        texto="Se borran su cuenta y todas sus pruebas. No se puede deshacer."
        accion="Eliminar para siempre"
        onCerrar={() => setPorEliminar(false)}
        // Al salir de la lista, la ficha redirige sola a «Estudiantes».
        onConfirmar={() => eliminarEstudiante(estudiante.id)}
      />

      <ModalEditarEstudiante
        isOpen={modalAbierto}
        onClose={() => setModalAbierto(false)}
        estudiante={estudiante}
        onGuardar={handleGuardar}
      />
    </>
  );
};
