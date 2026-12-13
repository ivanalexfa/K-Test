import React, { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { AlertCircle, Download, Search } from 'lucide-react';
import { useSesion } from '../../estado/useSesion';
import { apiDescargarEstudiantesExcel } from '../../services/api';
import { Pastilla, SinDato, TituloPagina, Vacio } from '../../components/estudiante/piezas';
import { FilaEstudianteDocente } from '../../components/docente/FilasTabla';
import {
  NIVELES,
  claseCampo,
  enNivel,
  resumirEstudiante,
  saludo,
  type Nivel,
} from '../../components/docente/datos';
import { KEY_ADMISSION_COHORTS } from '../../data/cohortsCatalog';
import { nivelDe } from '../../estado/puntaje';
import { useTituloPagina } from '../../hooks/useTituloPagina';

/**
 * Estudiantes (/docente): una fila por estudiante, con sus cifras y «Ver ficha».
 * Los filtros viven en la URL (?q, ?ciclo, ?nivel), así que volver desde una ficha
 * conserva la búsqueda. ADR docente/0002.
 */
export const PaginaEstudiantesDocente: React.FC = () => {
  useTituloPagina('Estudiantes');
  const { usuario, usuarios, intentos } = useSesion();
  const [parametros, setParametros] = useSearchParams();
  const { search } = useLocation();
  const q = parametros.get('q') ?? '';
  const ciclo = parametros.get('ciclo') ?? 'all';
  const nivel = (parametros.get('nivel') ?? 'all') as Nivel;

  const cambiar = (clave: string, valor: string) => {
    const nuevos = new URLSearchParams(parametros);
    if (!valor || valor === 'all') nuevos.delete(clave);
    else nuevos.set(clave, valor);
    setParametros(nuevos, { replace: true });
  };

  const resumenes = useMemo(
    () =>
      usuarios
        .filter((u) => u.role === 'student')
        .map((e) => resumirEstudiante(e, intentos))
        .sort((a, b) => a.estudiante.name.localeCompare(b.estudiante.name, 'es')),
    [usuarios, intentos],
  );

  const ciclos = useMemo(
    () =>
      Array.from(
        new Set([...KEY_ADMISSION_COHORTS, ...resumenes.map((r) => r.estudiante.cohort).filter(Boolean)]),
      ),
    [resumenes],
  );

  const texto = q.trim().toLowerCase();
  const visibles = resumenes.filter(
    (r) =>
      (!texto ||
        r.estudiante.name.toLowerCase().includes(texto) ||
        r.estudiante.email.toLowerCase().includes(texto)) &&
      (ciclo === 'all' ||
        (ciclo === 'sin-ciclo'
          ? !r.estudiante.cohort || r.estudiante.cohort.trim() === ''
          : r.estudiante.cohort === ciclo)) &&
      enNivel(r.puntaje, nivel),
  );
  const hayFiltros = Boolean(texto) || ciclo !== 'all' || nivel !== 'all';

  const conSimulacro = resumenes.filter((r) => r.puntaje !== null);
  const promedio = conSimulacro.length
    ? Math.round(conSimulacro.reduce((s, r) => s + (r.puntaje ?? 0), 0) / conSimulacro.length)
    : null;
  const emergentes = conSimulacro.filter((r) => nivelDe(r.puntaje ?? 0).id === 'emergente').length;

  const [descargando, setDescargando] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);

  const descargarExcel = async () => {
    setErrorDescarga(null);
    setDescargando(true);
    try {
      await apiDescargarEstudiantesExcel({ q, ciclo, nivel }, usuario?.id);
    } catch (err: unknown) {
      setErrorDescarga(
        err instanceof Error ? err.message : 'No se pudo descargar la lista de estudiantes.'
      );
    } finally {
      setDescargando(false);
    }
  };

  return (
    <>
      <TituloPagina
        titulo={`Hola, ${saludo(usuario?.name ?? '')}`}
        accion={
          <Pastilla
            variante="borde"
            disabled={descargando || visibles.length === 0}
            onClick={descargarExcel}
          >
            <Download aria-hidden="true" className="h-4 w-4 mr-2" />
            {descargando ? 'Descargando…' : 'Descargar en Excel'}
          </Pastilla>
        }
      />

      {errorDescarga && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 border-[0.8px] border-estado-error bg-estado-error-fondo p-3.5 text-sm text-estado-error"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1 font-medium">{errorDescarga}</p>
        </div>
      )}

      <dl className="mt-6 grid grid-cols-2 lg:grid-cols-4 border-[0.8px] border-key-linea">
        {(
          [
          ['Estudiantes', String(resumenes.length)],
          ['Intentos', String(intentos.length)],
          ['Puntaje promedio', promedio === null ? <SinDato /> : String(promedio), promedio === null ? 'Sin simulacros' : nivelDe(promedio).nombre],
          ['En nivel Emergente', String(emergentes)],
          ] as [string, React.ReactNode, string?][]
        ).map(([termino, valor, apoyo], i) => (
          <div
            key={termino}
            className={`px-5 py-4 border-key-linea ${i % 2 === 1 ? 'border-l-[0.8px]' : ''} ${
              i >= 2 ? 'max-lg:border-t-[0.8px]' : ''
            } ${i === 2 ? 'lg:border-l-[0.8px]' : ''}`}
          >
            <dt className="text-sm text-key-texto-suave">{termino}</dt>
            <dd className="mt-1 text-2xl font-semibold text-key-tinta font-mono-num">{valor}</dd>
            {apoyo && <dd className="text-sm text-key-tinta">{apoyo}</dd>}
          </div>
        ))}
      </dl>

      {/* Búsqueda y filtros: una sola fila de campos rectos */}
      <section role="search" aria-label="Buscar estudiantes" className="mt-8">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 items-end">
          <div>
            <label htmlFor="docente-buscar" className="block text-sm font-medium text-key-tinta mb-1.5">
              Buscar
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-key-texto-suave absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="docente-buscar"
                type="search"
                name="q"
                autoComplete="off"
                spellCheck={false}
                value={q}
                onChange={(e) => cambiar('q', e.target.value)}
                placeholder="Nombre o correo"
                className={`${claseCampo} pl-10`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="docente-ciclo" className="block text-sm font-medium text-key-tinta mb-1.5">
              Ciclo de admisión
            </label>
            <select id="docente-ciclo" value={ciclo} onChange={(e) => cambiar('ciclo', e.target.value)} className={claseCampo}>
              <option value="all">Todos los ciclos</option>
              <option value="sin-ciclo">Sin ciclo asignado</option>
              {ciclos.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="docente-nivel" className="block text-sm font-medium text-key-tinta mb-1.5">
              Desempeño
            </label>
            <select id="docente-nivel" value={nivel} onChange={(e) => cambiar('nivel', e.target.value)} className={claseCampo}>
              {NIVELES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.texto}
                </option>
              ))}
            </select>
          </div>
          {hayFiltros && (
            <button
              type="button"
              onClick={() => setParametros({}, { replace: true })}
              className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-full pulsa border-[0.8px] border-key-linea text-sm font-semibold text-key-tinta hover:bg-key-gris-claro cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key-azul"
            >
              Limpiar
            </button>
          )}
        </div>
      </section>

      <p className="mt-6 mb-2 text-sm text-key-texto-suave" aria-live="polite">
        {hayFiltros ? `${visibles.length} de ${resumenes.length} estudiantes` : `${resumenes.length} estudiantes`}
      </p>

      {/* Alto mínimo: al filtrar, la página no encoge de golpe. */}
      <div className="min-h-[24rem]">
      {visibles.length === 0 ? (
        <Vacio
          texto="Ningún estudiante coincide con la búsqueda. Prueba con otro nombre o quita los filtros."
          accion={
            <Pastilla variante="borde" onClick={() => setParametros({}, { replace: true })}>
              Limpiar filtros
            </Pastilla>
          }
        />
      ) : (
        <div className="border-[0.8px] border-key-linea">
          <table className="w-full text-left text-base">
            <caption className="sr-only">Estudiantes y su desempeño</caption>
            <thead className="max-md:hidden">
              <tr className="border-b-[0.8px] border-key-linea text-sm text-key-texto-suave">
                <th scope="col" className="px-6 py-3 font-medium">Estudiante</th>
                <th scope="col" className="px-4 py-3 font-medium text-right">Simulacro</th>
                <th scope="col" className="px-4 py-3 font-medium">Nivel</th>
                <th scope="col" className="px-6 py-3"><span className="sr-only">Ficha</span></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((r) => (
                <FilaEstudianteDocente key={r.estudiante.id} resumen={r} desde={search} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </>
  );
};
